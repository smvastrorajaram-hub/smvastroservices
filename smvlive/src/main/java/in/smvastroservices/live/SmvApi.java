package in.smvastroservices.live;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

/**
 * Single network + session layer for the SMV ASTRO standalone app.
 *
 * It mirrors the website's smvApiBackend() routing: wallet, Live Call/Chat, bookings,
 * private chat, earnings and admin settings live on the Cloudflare Worker, while login
 * helpers, registration and the public astrologer list stay on the Render backend.
 * Calling the wrong backend returns 404, which is why routing is centralised here.
 */
public final class SmvApi {
    public static final String RENDER = "https://smvastroservices.onrender.com";
    public static final String CLOUDFLARE = "https://smvastroservices.astroservices.workers.dev";
    private static final String FIREBASE_AUTH = "https://identitytoolkit.googleapis.com/v1/accounts:";
    private static final String FIREBASE_REFRESH = "https://securetoken.googleapis.com/v1/token?key=";
    private static final String PREFS = "smv_native_session";

    // Same route table as smvastro.mjs (cloudflareRoute) plus the Private Chat routes,
    // which the website always sends to the Worker (smvPrivateChatApi).
    private static final Pattern CLOUDFLARE_ROUTE = Pattern.compile(
        "^/(?:wallet(?:/|$)"
        + "|live/(?:requests|sessions|bookings|pricing|ice-config|events|scheduled-appointments|push)(?:/|$)"
        + "|appointment-booking(?:/|$)|test-razorpay(?:/|$)|admin-data(?:/|$)"
        + "|admin/(?:appointments|astrologers-data|settings-data|questions-data|reviews-data|dashboard-touch"
        + "|wallet/transactions|withdrawals-data|withdrawal-payout|withdrawal-mark-processing|withdrawal-reject"
        + "|withdrawal-mark-paid|offers|content|android-app|approve-astrologer|reject-astrologer"
        + "|payout-change-status|appointment-status|set-open-workflow|approve-question|reallocate-question"
        + "|edit-question|takeover-answer|astrologer-languages|astrologer-pricing|astrologer-profile-permission"
        + "|astrologer-profile-description|astrologer-auto-approval/settings"
        + "|astrologer-quiz/(?:questions(?:/delete)?|load-defaults|sync-google-form)"
        + "|live/(?:pricing|commission)|private-chat)(?:/|$)"
        + "|astrologer/(?:appointments|availability|change-payout|earnings|open-questions|qualification-config"
        + "|sync-approval|withdrawal-request|edit-answer|claim-question|private-chat)(?:/|$)"
        + "|customer/(?:appointments|reviews|submit-review|consultations|mark-answer-viewed|private-chat)(?:/|$)"
        + "|public/(?:astrologers(?:/[A-Za-z0-9_-]+/reviews)?|content|android-app)(?:/|$)"
        + "|private-chat(?:/|$)|google-form/astrologer-quiz-config(?:/|$)"
        + "|webhooks/google-form/astrologer-qualification(?:/|$)|submit-answer(?:/|$))");

    public static final class ApiException extends Exception {
        public final int status;
        public final String code;
        public ApiException(String message, int status, String code) { super(message); this.status = status; this.code = code == null ? "" : code; }
    }

    private final Context app;
    private final SharedPreferences prefs;
    private volatile String idToken = "", refreshToken = "", uid = "", role = "", email = "";
    private volatile long expiresAtMs = 0L;
    private volatile boolean astrologerApproved = false;

    private final String apiKey;

    public SmvApi(Context context, String firebaseApiKey) {
        this.apiKey = firebaseApiKey;
        this.app = context.getApplicationContext();
        this.prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static String backendFor(String path) {
        String pathname = path == null ? "" : path.split("\\?")[0].toLowerCase();
        return CLOUDFLARE_ROUTE.matcher(pathname).find() ? CLOUDFLARE : RENDER;
    }

    public String uid() { return uid; }
    public String role() { return role; }
    public String email() { return email; }
    public boolean signedIn() { return !refreshToken.isEmpty() && !uid.isEmpty(); }
    public boolean hasStoredLogin() { return !prefs.getString("refresh", "").isEmpty(); }

    // ---------------------------------------------------------------- Firebase auth
    public JSONObject firebaseCall(String action, JSONObject body) throws Exception {
        return rawRequest(FIREBASE_AUTH + action + "?key=" + apiKey, "POST", body, null, 20000);
    }

    public JSONObject signIn(String emailAddress, String password) throws Exception {
        JSONObject auth = firebaseCall("signInWithPassword", new JSONObject()
            .put("email", emailAddress).put("password", password).put("returnSecureToken", true));
        adopt(auth.getString("idToken"), auth.optString("refreshToken"), auth.optString("localId"),
            auth.optString("expiresIn", "3600"), emailAddress);
        return auth;
    }

    public JSONObject signUpOrSignIn(String emailAddress, String password) throws Exception {
        JSONObject credentials = new JSONObject().put("email", emailAddress).put("password", password).put("returnSecureToken", true);
        JSONObject auth;
        try { auth = firebaseCall("signUp", credentials); }
        catch (Exception createError) {
            if (!String.valueOf(createError.getMessage()).contains("EMAIL_EXISTS")) throw createError;
            auth = firebaseCall("signInWithPassword", credentials);
        }
        adopt(auth.getString("idToken"), auth.optString("refreshToken"), auth.optString("localId"),
            auth.optString("expiresIn", "3600"), emailAddress);
        return auth;
    }

    /** Take over a Firebase auth response (idToken/refreshToken/localId/expiresIn) obtained by the app's own login or registration code. */
    public void adoptAuth(JSONObject auth, String emailAddress) {
        adopt(auth.optString("idToken"), auth.optString("refreshToken"), auth.optString("localId"), auth.optString("expiresIn", "3600"), emailAddress);
    }

    private void adopt(String token, String refresh, String localId, String expiresInSeconds, String emailAddress) {
        idToken = token;
        if (refresh != null && !refresh.isEmpty()) refreshToken = refresh;
        if (localId != null && !localId.isEmpty()) uid = localId;
        if (emailAddress != null && !emailAddress.isEmpty()) email = emailAddress;
        long seconds = 3600;
        try { seconds = Long.parseLong(expiresInSeconds); } catch (Exception ignored) { }
        expiresAtMs = System.currentTimeMillis() + seconds * 1000L;
        prefs.edit().putString("refresh", refreshToken).putString("uid", uid).putString("email", email).apply();
    }

    /** Silent restore after the app is reopened: refresh the stored token, no password needed. */
    public boolean restore() {
        String stored = prefs.getString("refresh", "");
        if (stored.isEmpty()) return false;
        refreshToken = stored; uid = prefs.getString("uid", ""); email = prefs.getString("email", "");
        try { refresh(); return true; } catch (Exception error) { return false; }
    }

    private synchronized void refresh() throws Exception {
        if (refreshToken.isEmpty()) throw new ApiException("மீண்டும் Login செய்யவும்.", 401, "NO_REFRESH");
        String form = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refreshToken, "UTF-8");
        HttpURLConnection c = (HttpURLConnection) new URL(FIREBASE_REFRESH + apiKey).openConnection();
        int code;
        String raw;
        try {
            c.setRequestMethod("POST"); c.setDoOutput(true); c.setConnectTimeout(20000); c.setReadTimeout(20000);
            c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
            try (java.io.OutputStream output = c.getOutputStream()) { output.write(form.getBytes(StandardCharsets.UTF_8)); }
            code = c.getResponseCode();
            raw = readAll(code >= 200 && code < 300 ? c.getInputStream() : c.getErrorStream());
        } finally { c.disconnect(); }
        JSONObject json = new JSONObject(raw);
        if (code < 200 || code >= 300) { signOutLocal(); throw new ApiException("Session காலாவதியானது. மீண்டும் Login செய்யவும்.", 401, "REFRESH_FAILED"); }
        adopt(json.getString("id_token"), json.optString("refresh_token"), json.optString("user_id"), json.optString("expires_in", "3600"), email);
    }

    /** Always returns a token that is valid for at least another minute. */
    public String token() throws Exception {
        if (idToken.isEmpty() || System.currentTimeMillis() > expiresAtMs - 60000L) refresh();
        return idToken;
    }

    public void setRole(String resolvedRole, boolean approved) { role = resolvedRole; astrologerApproved = approved; }
    public boolean astrologerApproved() { return astrologerApproved; }

    public void signOutLocal() {
        idToken = ""; refreshToken = ""; uid = ""; role = ""; astrologerApproved = false; expiresAtMs = 0L;
        prefs.edit().clear().apply();
    }

    // ---------------------------------------------------------------- Backend calls
    public JSONObject get(String path) throws Exception { return call(path, "GET", null, 30000); }
    public JSONObject post(String path, JSONObject body) throws Exception { return call(path, "POST", body == null ? new JSONObject() : body, 60000); }
    public JSONObject post(String path, JSONObject body, int timeoutMs) throws Exception { return call(path, "POST", body == null ? new JSONObject() : body, timeoutMs); }
    /** Public endpoint: no Authorization header. */
    public JSONObject getPublic(String path) throws Exception {
        if (path != null && path.startsWith("/api/locations/")) {
            Exception cloudflareError;
            try { return rawRequest(CLOUDFLARE + path, "GET", null, null, 30000); }
            catch (Exception error) { cloudflareError = error; }
            try { return rawRequest(RENDER + path, "GET", null, null, 30000); }
            catch (Exception renderError) {
                String first = cloudflareError == null ? "unavailable" : String.valueOf(cloudflareError.getMessage());
                String second = String.valueOf(renderError.getMessage());
                int status = renderError instanceof ApiException ? ((ApiException) renderError).status : 503;
                throw new ApiException("Online Location search failed on both providers. Cloudflare: "
                        + first + " Render: " + second, status, "LOCATION_PROVIDER_UNAVAILABLE");
            }
        }
        return rawRequest(backendFor(path) + path, "GET", null, null, 30000);
    }

    public JSONObject call(String path, String method, JSONObject body, int timeoutMs) throws Exception {
        if (path == null || !path.startsWith("/") || path.startsWith("//")) throw new ApiException("Invalid API path.", 400, "BAD_PATH");
        try {
            return rawRequest(backendFor(path) + path, method, body, token(), timeoutMs);
        } catch (ApiException first) {
            if (first.status != 401) throw first;
            // A 401 means the cached token was rejected: refresh once and retry.
            expiresAtMs = 0L;
            return rawRequest(backendFor(path) + path, method, body, token(), timeoutMs);
        }
    }

    public HttpURLConnection openStream(String path) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(backendFor(path) + path).openConnection();
        try {
            c.setRequestMethod("GET"); c.setConnectTimeout(20000); c.setReadTimeout(60000);
            c.setUseCaches(false);
            c.setRequestProperty("Authorization", "Bearer " + token());
            c.setRequestProperty("Accept", "text/event-stream");
            c.setRequestProperty("Cache-Control", "no-cache");
            return c;
        } catch (Exception error) { c.disconnect(); throw error; }
    }

    private static JSONObject rawRequest(String address, String method, JSONObject body, String bearer, int timeoutMs) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
        int code;
        String raw;
        try {
            c.setRequestMethod(method);
            c.setConnectTimeout(20000); c.setReadTimeout(timeoutMs);
            c.setRequestProperty("Accept", "application/json");
            if (bearer != null) c.setRequestProperty("Authorization", "Bearer " + bearer);
            if (body != null) {
                c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json");
                try (java.io.OutputStream output = c.getOutputStream()) { output.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            }
            code = c.getResponseCode();
            raw = readAll(code >= 200 && code < 300 ? c.getInputStream() : c.getErrorStream());
        } finally { c.disconnect(); }
        JSONObject json;
        try { json = new JSONObject(raw.isEmpty() ? "{}" : raw); }
        catch (Exception invalid) { throw new ApiException("Server response invalid (HTTP " + code + ").", code, "BAD_JSON"); }
        if (code < 200 || code >= 300 || json.optBoolean("success", true) == false && json.has("success")) {
            Object errorValue = json.opt("error");
            String rawMessage = errorValue == null || errorValue == JSONObject.NULL
                    ? json.optString("message", "")
                    : (errorValue instanceof JSONObject || errorValue instanceof org.json.JSONArray
                        ? errorValue.toString() : String.valueOf(errorValue));
            if (json.has("message")) rawMessage = rawMessage + " " + json.optString("message", "");
            String safeMessage = UserMessages.friendly(rawMessage, code, json.optString("code", ""));
            android.util.Log.w("SMVNativeApi", "API request failed with HTTP " + code + " (" + json.optString("code", "no-code") + ").");
            throw new ApiException(safeMessage, code, json.optString("code", ""));
        }
        return json;
    }


    private static String readAll(InputStream input) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        if (input != null) {
            try (InputStream stream = input) {
                byte[] buffer = new byte[8192]; int n;
                while ((n = stream.read(buffer)) > 0) out.write(buffer, 0, n);
            }
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }
}
