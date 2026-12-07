package in.smvastroservices.smvastro;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class NativeAstroDashboardActivity extends Activity {
    private static final String FIREBASE = "https://identitytoolkit.googleapis.com/v1/accounts:";
    private static final String BACKEND = "https://smvastroservices.onrender.com";
    private static final String AUTHZ = "https://smvastroservices.astroservices.workers.dev/api/auth/authorization";
    private static final int PICK_PHOTO = 41;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private LinearLayout page;
    private TextView message, photoStatus;
    private EditText email, password, name, phone, specialization, experience, bio, languages,
            callRate, chatRate, bank, account, accountNo, ifsc, upi;
    private String photoData = "", sessionToken = "", sessionUid = "", sessionRole = "";

    @Override protected void onCreate(Bundle state) { super.onCreate(state); showHome(""); }
    @Override protected void onDestroy() { worker.shutdownNow(); super.onDestroy(); }

    private void base(String subtitle) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);
        NativeUi.addHeader(page, this, "SMV ASTRO", subtitle);
        message = new TextView(this);
        NativeUi.styleStatus(message);
        page.addView(message, params());
        setContentView(scroll);
    }

    private void showHome(String status) {
        base("உங்கள் ஜோதிட சேவைகள் • Your astrology account");
        heading("Login / உள்நுழைவு");
        email = field("Email / மின்னஞ்சல்", "name@example.com", false);
        password = field("Password / கடவுச்சொல்", "Password", true);
        button("Login / உள்நுழை", () -> login());
        heading("புதிய கணக்கு / Create an account");
        card("Customer Registration", "வாடிக்கையாளர் பதிவுப் படிவத்தைத் திறக்க", () -> showCustomerForm());
        card("Astrologer Registration", "ஜோதிடர் பதிவுப் படிவத்தைத் திறக்க", () -> showAstrologerForm());
        note("Secure sign-in • Firebase Authentication • smv-astro");
        if (status != null && !status.isEmpty()) setMessage(status);
    }

    private void showCustomerForm() {
        base("வாடிக்கையாளர் பதிவு • Customer Registration");
        heading("Customer details / வாடிக்கையாளர் விவரங்கள்");
        name = field("முழுப் பெயர் / Full name", "Your full name", false);
        phone = field("மொபைல் எண் / Mobile number", "+91", false);
        email = field("Email / மின்னஞ்சல்", "name@example.com", false);
        password = field("Password / கடவுச்சொல்", "At least 6 characters", true);
        button("Submit Customer Registration / பதிவு செய்க", () -> registerCustomer());
        button("Back to Home / முகப்புக்குத் திரும்பு", () -> showHome(""));
    }

    private void showAstrologerForm() {
        photoData = "";
        base("ஜோதிடர் பதிவு • Astrologer Registration");
        heading("Account details / கணக்கு விவரங்கள்");
        name = field("முழுப் பெயர் / Full name", "Your full name", false);
        phone = field("மொபைல் எண் / Mobile number", "+91", false);
        email = field("Email / மின்னஞ்சல்", "name@example.com", false);
        password = field("Password / கடவுச்சொல்", "At least 6 characters", true);
        heading("Professional details / தொழில்முறை விவரங்கள்");
        specialization = field("Specialization / நிபுணத்துவம்", "Vedic astrology", false);
        experience = field("Experience in years / அனுபவம்", "0", false);
        bio = field("Professional bio / அறிமுகம்", "Describe your experience", false);
        languages = field("Languages / மொழிகள்", "Tamil, English", false);
        callRate = field("Live Call rate ₹/minute (1–30)", "5", false);
        chatRate = field("Live Chat rate ₹/minute (1–30)", "5", false);
        heading("Payout details / பணப் பரிவர்த்தனை விவரங்கள்");
        bank = field("Bank name / வங்கி", "Bank name", false);
        account = field("Account holder name / கணக்கு உரிமையாளர்", "Name as per bank", false);
        accountNo = field("Account number / கணக்கு எண்", "Account number", false);
        ifsc = field("IFSC code", "IFSC", false);
        upi = field("UPI ID (optional)", "name@bank", false);
        heading("Profile photo / சுயவிவரப் புகைப்படம்");
        photoStatus = new TextView(this);
        NativeUi.styleCard(photoStatus);
        photoStatus.setText("புகைப்படம் தேர்வு செய்யப்படவில்லை / No photo selected");
        page.addView(photoStatus, params());
        button("Choose Photo / புகைப்படத்தைத் தேர்வு செய்க", () -> pickPhoto());
        button("Submit Astrologer Registration / பதிவு செய்க", () -> registerAstrologer());
        button("Back to Home / முகப்புக்குத் திரும்பு", () -> showHome(""));
    }

    private JSONObject registerOrSignInFirebaseUser(String emailAddress, String passwordValue) throws Exception {
        JSONObject credentials = new JSONObject()
                .put("email", emailAddress)
                .put("password", passwordValue)
                .put("returnSecureToken", true);
        try {
            return post(FIREBASE + "signUp?key=" + BuildConfig.SMV_FIREBASE_API_KEY, credentials, null);
        } catch (Exception createError) {
            String detail = String.valueOf(createError.getMessage());
            if (!detail.contains("EMAIL_EXISTS")) throw createError;
            // Reuse the existing Firebase Auth identity. The existing server profile
            // endpoints enforce role ownership and return a conflict for another role.
            return post(FIREBASE + "signInWithPassword?key=" + BuildConfig.SMV_FIREBASE_API_KEY, credentials, null);
        }
    }

    private void login() {
        String e = val(email), p = val(password);
        if (e.isEmpty() || p.isEmpty()) { setMessage("Email மற்றும் Password உள்ளிடவும்."); return; }
        task("Firebase Login...", () -> {
            JSONObject auth = post(FIREBASE + "signInWithPassword?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                    new JSONObject().put("email", e).put("password", p).put("returnSecureToken", true), null);
            authorize(auth);
        });
    }

    private void registerCustomer() {
        String e = val(email), p = val(password), n = val(name), m = val(phone);
        if (e.isEmpty() || p.length() < 6 || n.isEmpty() || m.isEmpty()) {
            setMessage("பெயர், மொபைல், Email மற்றும் குறைந்தது 6 எழுத்து Password தேவை."); return;
        }
        task("Customer account creation...", () -> {
            JSONObject auth = registerOrSignInFirebaseUser(e, p);
            String token = auth.getString("idToken");
            JSONObject profile = post(BACKEND + "/register-customer-profile",
                    new JSONObject().put("name", n).put("phone", m).put("language", "ta"), token);
            if (!profile.optBoolean("ok")) throw new Exception("Customer profile creation failed.");
            try { post(BACKEND + "/auth/send-verification-email", new JSONObject(), token); } catch (Exception ignored) { }
            ui(() -> showHome("பதிவு வெற்றி. Customer ID: " + profile.optString("publicId") +
                    ". Email verification செய்து பின்னர் Login செய்யவும்."));
        });
    }

    private void registerAstrologer() {
        double exp = num(experience), call = num(callRate), chat = num(chatRate);
        if (val(email).isEmpty() || val(password).length() < 6 || val(name).isEmpty() ||
                val(phone).isEmpty() || val(specialization).isEmpty() || val(bio).isEmpty() ||
                val(languages).isEmpty() || val(bank).isEmpty() || val(account).isEmpty() ||
                val(accountNo).isEmpty() || val(ifsc).isEmpty() || photoData.isEmpty() ||
                exp < 0 || call < 1 || call > 30 || chat < 1 || chat > 30) {
            setMessage("அனைத்து கட்டாய விவரங்களையும் நிரப்பி Photo தேர்வு செய்யவும். Call/Chat rate ₹1–₹30 ஆக இருக்க வேண்டும்.");
            return;
        }
        task("Astrologer registration...", () -> {
            JSONObject auth = registerOrSignInFirebaseUser(val(email), val(password));
            String token = auth.getString("idToken");
            JSONObject payload = new JSONObject().put("name", val(name)).put("mobile", val(phone))
                    .put("specialization", val(specialization)).put("experience", exp).put("bio", val(bio))
                    .put("languages", val(languages)).put("callPricePerMinute", call).put("chatPricePerMinute", chat)
                    .put("bankName", val(bank)).put("accountName", val(account)).put("accountNumber", val(accountNo))
                    .put("ifsc", val(ifsc)).put("upi", val(upi)).put("photoData", photoData).put("language", "ta");
            JSONObject result = post(BACKEND + "/register-astrologer-profile", payload, token);
            if (!result.optBoolean("ok")) throw new Exception("Astrologer application was not accepted.");
            try { post(BACKEND + "/auth/send-verification-email", new JSONObject(), token); } catch (Exception ignored) { }
            ui(() -> showHome("ஜோதிடர் பதிவு பெறப்பட்டது. ID: " + result.optString("publicId") +
                    ". Admin Approval முடிந்ததும் Login செய்யலாம்."));
        });
    }

    private void authorize(JSONObject auth) throws Exception {
        String token = auth.getString("idToken");
        JSONObject result = get(AUTHZ, token);
        if (!result.optBoolean("ok")) throw new Exception("Server authorization failed.");
        String role = result.optString("role", "unknown").trim().toLowerCase();
        boolean admin = result.optBoolean("isAdmin") || "admin".equals(role);
        if (admin) openDashboard("admin", token, auth.optString("localId"));
        else if ("customer".equals(role)) openDashboard("customer", token, auth.optString("localId"));
        else if ("astrologer".equals(role) && result.optBoolean("astrologerApproved"))
            openDashboard("astrologer", token, auth.optString("localId"));
        else if ("astrologer".equals(role))
            ui(() -> showHome("உங்கள் Astrologer பதிவு Admin Approval நிலுவையில் உள்ளது."));
        else throw new Exception("இந்த Firebase account-க்கு SMV ASTRO role இன்னும் இணைக்கப்படவில்லை. சரியான பதிவு செய்த கணக்கைப் பயன்படுத்தவும்.");
    }

    private void openDashboard(String role, String token, String uid) {
        sessionRole = role; sessionToken = token; sessionUid = uid;
        ui(() -> {
            if ("admin".equals(role)) showAdminDashboard();
            else if ("customer".equals(role)) showCustomerDashboard();
            else showAstrologerDashboard();
        });
    }

    private void showCustomerDashboard() {
        base("Customer Dashboard • வாடிக்கையாளர்");
        heading("வணக்கம் • Customer Dashboard");
        note("Firebase account verified • Customer role authorized");
        dashboardAction("My Appointments / முன்பதிவுகள்", "/customer/appointments");
        dashboardAction("My Consultations / ஆலோசனைகள்", "/customer/consultations");
        dashboardAction("Private Consultations", "/customer/private-consultations");
        dashboardAction("My Wallet / பணப்பை", "/wallet");
        dashboardAction("My Reviews / மதிப்புரைகள்", "/customer/reviews");
        dashboardFooter();
    }

    private void showAstrologerDashboard() {
        base("Astrologer Dashboard • ஜோதிடர்");
        heading("வணக்கம் • Astrologer Dashboard");
        note("Firebase account verified • Approved Astrologer role authorized");
        dashboardAction("Appointments / முன்பதிவுகள்", "/astrologer/appointments");
        dashboardAction("Open Questions / கேள்விகள்", "/astrologer/open-questions");
        dashboardAction("Private Consultations", "/astrologer/private-consultations");
        dashboardAction("Earnings / வருமானம்", "/astrologer/earnings");
        dashboardAction("Live Bookings", "/live/bookings/mine");
        dashboardFooter();
    }

    private void showAdminDashboard() {
        base("Admin Dashboard • நிர்வாகம்");
        heading("வணக்கம் • Admin Dashboard");
        note("Firebase server-side Admin authorization verified");
        dashboardAction("Admin Overview / மொத்த விவரங்கள்", "/admin-data");
        dashboardAction("Appointments / முன்பதிவுகள்", "/admin/appointments");
        dashboardAction("Astrologers / ஜோதிடர்கள்", "/admin/astrologers-data");
        dashboardAction("Questions / கேள்விகள்", "/admin/questions-data");
        dashboardAction("Settings / அமைப்புகள்", "/admin/settings-data");
        dashboardAction("Withdrawals / பணம் பெறுதல்", "/admin/withdrawals-data");
        dashboardFooter();
    }

    private void dashboardAction(String title, String endpoint) {
        card(title, "Firebase பாதுகாப்புடன் தரவைப் பார்க்க / Load account data", () -> loadDashboardData(title, endpoint));
    }

    private void loadDashboardData(String title, String endpoint) {
        if (sessionToken.isEmpty()) { showHome("மீண்டும் Login செய்யவும்."); return; }
        task(title + " loading...", () -> {
            JSONObject data = get(BACKEND + endpoint, sessionToken);
            String rendered = data.toString(2);
            if (rendered.length() > 9000) rendered = rendered.substring(0, 9000) + "\n…";
            final String output = rendered;
            ui(() -> {
                base(sessionRole.toUpperCase() + " Dashboard");
                heading(title);
                note(output);
                button("Back to Dashboard / திரும்பு", () -> {
                    if ("admin".equals(sessionRole)) showAdminDashboard();
                    else if ("customer".equals(sessionRole)) showCustomerDashboard();
                    else showAstrologerDashboard();
                });
                button("Logout / வெளியேறு", () -> logout());
            });
        });
    }

    private void dashboardFooter() {
        button("Refresh Dashboard / புதுப்பிக்க", () -> {
            if ("admin".equals(sessionRole)) showAdminDashboard();
            else if ("customer".equals(sessionRole)) showCustomerDashboard();
            else showAstrologerDashboard();
        });
        button("Logout / வெளியேறு", () -> logout());
    }

    private void logout() {
        sessionToken = ""; sessionUid = ""; sessionRole = "";
        showHome("நீங்கள் பாதுகாப்பாக வெளியேறிவிட்டீர்கள்.");
    }

    private void pickPhoto() {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*");
        startActivityForResult(intent, PICK_PHOTO);
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_PHOTO || result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        task("Reading profile photo...", () -> {
            String mime = getContentResolver().getType(uri);
            if (mime == null || !mime.startsWith("image/")) throw new Exception("தேர்ந்தெடுத்த கோப்பு புகைப்படம் அல்ல.");
            try (InputStream in = getContentResolver().openInputStream(uri); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                if (in == null) throw new Exception("Photo could not be read.");
                byte[] buffer = new byte[8192]; int count;
                while ((count = in.read(buffer)) > 0) {
                    out.write(buffer, 0, count);
                    if (out.size() > 5 * 1024 * 1024) throw new Exception("Photo must be smaller than 5 MB.");
                }
                photoData = "data:" + mime + ";base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                ui(() -> {
                    if (photoStatus != null) photoStatus.setText("✓ Photo selected / புகைப்படம் தேர்வு செய்யப்பட்டது");
                    setMessage("Profile photo ready.");
                });
            }
        });
    }

    private JSONObject post(String url, JSONObject body, String token) throws Exception { return request(url, "POST", body, token); }
    private JSONObject get(String url, String token) throws Exception { return request(url, "GET", null, token); }

    private JSONObject request(String address, String method, JSONObject body, String token) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(20000); connection.setReadTimeout(30000);
        connection.setRequestProperty("Accept", "application/json");
        if (token != null) connection.setRequestProperty("Authorization", "Bearer " + token);
        if (body != null) {
            connection.setDoOutput(true); connection.setRequestProperty("Content-Type", "application/json");
            connection.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8));
        }
        int code = connection.getResponseCode();
        InputStream input = code >= 200 && code < 300 ? connection.getInputStream() : connection.getErrorStream();
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        if (input != null) {
            byte[] buffer = new byte[8192]; int count;
            while ((count = input.read(buffer)) > 0) output.write(buffer, 0, count);
            input.close();
        }
        String raw = new String(output.toByteArray(), StandardCharsets.UTF_8);
        connection.disconnect();
        JSONObject json;
        try { json = new JSONObject(raw); }
        catch (Exception error) { throw new Exception("Server response invalid (HTTP " + code + ")."); }
        if (code < 200 || code >= 300)
            throw new Exception(json.optString("error", json.optString("message", "Request failed (HTTP " + code + ").")));
        return json;
    }

    private void task(String label, Work work) {
        setMessage(label);
        worker.execute(() -> {
            try { work.run(); }
            catch (Exception error) { ui(() -> setMessage(error.getMessage() == null ? "செயல்பாடு தோல்வியடைந்தது." : error.getMessage())); }
        });
    }
    private interface Work { void run() throws Exception; }
    private void ui(Runnable action) { runOnUiThread(action); }
    private String val(EditText field) { return field == null ? "" : field.getText().toString().trim(); }
    private double num(EditText field) { try { return Double.parseDouble(val(field)); } catch (Exception ignored) { return 0; } }

    private void heading(String text) {
        TextView view = new TextView(this); NativeUi.styleLabel(view); view.setTextSize(18);
        view.setText(text); page.addView(view, params());
    }
    private void note(String text) {
        TextView view = new TextView(this); NativeUi.styleOutput(view); view.setText(text);
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8); page.addView(view, lp);
    }
    private void card(String title, String detail, Runnable action) {
        Button view = new Button(this); view.setAllCaps(false); view.setText(title + "\n" + detail);
        NativeUi.styleCard((TextView) view); view.setGravity(android.view.Gravity.CENTER_VERTICAL);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(9); page.addView(view, lp);
    }
    private EditText field(String label, String hint, boolean secret) {
        TextView caption = new TextView(this); NativeUi.styleLabel(caption); caption.setText(label); page.addView(caption, params());
        EditText edit = new EditText(this); NativeUi.styleField(edit); edit.setHint(hint);
        if (secret) edit.setInputType(129);
        LinearLayout.LayoutParams lp = params(); lp.bottomMargin = dp(4); page.addView(edit, lp);
        return edit;
    }
    private void button(String label, Runnable action) {
        Button view = new Button(this); view.setText(label); NativeUi.styleButton(view);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8); page.addView(view, lp);
    }
    private void setMessage(String text) { if (message != null) message.setText(text); }
    private LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}