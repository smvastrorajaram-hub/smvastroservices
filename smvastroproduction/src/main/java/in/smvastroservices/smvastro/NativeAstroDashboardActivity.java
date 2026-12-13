package in.smvastroservices.smvastro;

import android.app.Activity;
import com.razorpay.Checkout;
import com.razorpay.PaymentData;
import com.razorpay.PaymentResultWithDataListener;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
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
import in.smvastroservices.live.*;
import org.json.JSONArray;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

public final class NativeAstroDashboardActivity extends Activity implements Host, PaymentResultWithDataListener {
    private static final String FIREBASE = "https://identitytoolkit.googleapis.com/v1/accounts:";
    private static final String BACKEND = "https://smvastroservices.onrender.com";
    private static final String AUTHZ = "https://smvastroservices.onrender.com/account/role";
    private static final int PICK_PHOTO = 41;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private volatile boolean activityDestroyed = false;
    private LinearLayout page;
    private TextView message, photoStatus;
    private EditText email, password, name, phone, specialization, experience, bio, languages,
            callRate, chatRate, bank, account, accountNo, ifsc, upi;
    private EditText adminAstrologerId, adminRejectionReason, astrologerBookingId;
    private SmvApi api;
    private SmvEvents events;
    private Kit kit;
    private AstroCustomerDashboard customerDash;
    private AstroAstrologerDashboard astrologerDash;
    private AstroAdminDashboard adminDash;
    private Runnable micGranted;
    private Host.PaymentCallback paymentCallback;
    private String photoData = "", sessionToken = "", sessionUid = "", sessionRole = "";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        api = new SmvApi(this, BuildConfig.SMV_FIREBASE_API_KEY);
        events = new SmvEvents(this, api);
        kit = new Kit(this, new NativeLiveUi(), "SMV ASTRO");
        showHome("");
        if (api.hasStoredLogin()) {
            setMessage("Session மீட்கப்படுகிறது…");
            worker.execute(() -> {
                try {
                    if (!api.restore()) { ui(() -> setMessage("")); return; }
                    authorize(new JSONObject().put("idToken", api.token()).put("localId", api.uid()));
                } catch (Exception error) { ui(() -> setMessage("")); }
            });
        }
    }
    @Override protected void onDestroy() {
        activityDestroyed = true;
        leaveDashboards();
        if (events != null) events.stop();
        if (kit != null) kit.destroy();
        worker.shutdownNow();
        micGranted = null;
        paymentCallback = null;
        super.onDestroy();
    }

    // ---- Host: services the shared online dashboards (smvlive) need from this app
    @Override public Kit kit() { return kit; }
    @Override public SmvApi api() { return api; }
    @Override public SmvEvents events() { return events; }
    @Override public String brand() { return "SMV ASTRO"; }
    @Override public void logout(String message) { leaveDashboards(); events.stop(); api.signOutLocal(); sessionToken = ""; sessionUid = ""; sessionRole = ""; showHome(message); }
    @Override public void requireMicrophone(Runnable whenGranted) {
        if (android.os.Build.VERSION.SDK_INT < 23 || checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) { whenGranted.run(); return; }
        micGranted = whenGranted;
        requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, 7301);
    }
    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == 7301) {
            Runnable next = micGranted; micGranted = null;
            if (results.length > 0 && results[0] == android.content.pm.PackageManager.PERMISSION_GRANTED && next != null) next.run();
            else kit.say("Microphone அனுமதி இல்லாமல் Live Call இயங்காது.");
        }
    }
    @Override public void openCheckout(JSONObject options, Host.PaymentCallback callback) {
        paymentCallback = callback;
        try {
            Checkout checkout = new Checkout();
            checkout.setKeyID(options.getString("key"));
            options.remove("key");
            checkout.open(this, options);
        } catch (Exception error) { paymentCallback = null; callback.onFailure(UserMessages.payment(error.getMessage(), 0)); }
    }
    @Override public void onPaymentSuccess(String paymentId, PaymentData data) {
        Host.PaymentCallback cb = paymentCallback; paymentCallback = null;
        if (cb != null) cb.onSuccess(paymentId, data == null ? "" : data.getOrderId(), data == null ? "" : data.getSignature());
    }
    @Override public void onPaymentError(int code, String description, PaymentData data) {
        Host.PaymentCallback cb = paymentCallback; paymentCallback = null;
        if (cb != null) cb.onFailure(UserMessages.payment(description, code));
    }
    private void leaveDashboards() {
        if (customerDash != null) { customerDash.leave(); customerDash = null; }
        if (astrologerDash != null) { astrologerDash.leave(); astrologerDash = null; }
        if (adminDash != null) { adminDash.leave(); adminDash = null; }
    }
    private void routeEvent(JSONObject event) {
        if (customerDash != null) customerDash.onEvent(event);
        if (astrologerDash != null) astrologerDash.onEvent(event);
    }
    /** Background Live-request alerts (FCM) are for Astrologers only, exactly like the website. */
    private void registerPush() {
        try {
            com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token -> {
                if (token == null || token.length() < 30) return;
                kit.quiet(() -> api.post("/live/push/register", new JSONObject().put("token", token).put("platform", "android-native")));
            });
        } catch (Exception ignored) { }
    }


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
        message.setVisibility(android.view.View.GONE);
        page.addView(message, params());
        setContentView(scroll);
    }

    private void showHome(String status) {
        base("உங்கள் ஜோதிட சேவைகள் • Your astrology account");
        heading("Login / உள்நுழைவு");
        email = field("Email / மின்னஞ்சல்", "name@example.com", false);
        password = field("Password / கடவுச்சொல்", "Password", true);
        button("Login / உள்நுழை", () -> login());
        googleButton("Continue with Google / Google மூலம் உள்நுழை", () -> googleLogin());
        button("Forgot Password / கடவுச்சொல் மறந்துவிட்டதா?", () -> sendPasswordReset());
        registrationCard("Customer Registration", 0xFF1769AA, () -> showCustomerForm());
        registrationCard("Astrologer Registration", 0xFF8E244D, () -> showAstrologerForm());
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

    private void googleLogin() {
        setMessage("Google கணக்கைத் தேர்வு செய்க...");
        AstroNativeGoogleSignIn.start(this, BuildConfig.SMV_GOOGLE_WEB_CLIENT_ID,
                new AstroNativeGoogleSignIn.Callback() {
                    @Override public void onSuccess(String googleIdToken) {
                        task("Google மூலம் உள்நுழைகிறது...", () -> {
                            String postBody = "id_token=" + Uri.encode(googleIdToken) + "&providerId=google.com";
                            JSONObject requestBody = new JSONObject()
                                    .put("postBody", postBody)
                                    .put("requestUri", "http://localhost")
                                    .put("returnSecureToken", true)
                                    .put("returnIdpCredential", true);
                            JSONObject auth;
                            try {
                                auth = post(FIREBASE + "signInWithIdp?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                                        requestBody, null);
                            } catch (Exception signInError) {
                                String detail = String.valueOf(signInError.getMessage());
                                boolean needsLink = detail.contains("EMAIL_EXISTS")
                                        || detail.contains("FEDERATED_USER_ID_ALREADY_LINKED");
                                String existingEmail = val(email);
                                String existingPassword = val(password);
                                if (!needsLink || existingEmail.isEmpty() || existingPassword.isEmpty()) {
                                    if (needsLink) throw new Exception("இந்த Email-க்கு ஏற்கனவே account உள்ளது. Email மற்றும் Password உள்ளிட்டு Google மூலம் மீண்டும் உள்நுழைந்து link செய்யவும்.");
                                    throw signInError;
                                }
                                JSONObject existing = post(FIREBASE + "signInWithPassword?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                                        new JSONObject().put("email", existingEmail).put("password", existingPassword).put("returnSecureToken", true), null);
                                requestBody.put("idToken", existing.getString("idToken"));
                                auth = post(FIREBASE + "signInWithIdp?key=" + BuildConfig.SMV_FIREBASE_API_KEY, requestBody, null);
                            }
                            authorize(auth);
                        });
                    }
                    @Override public void onError(String errorMessage) { setMessage(errorMessage); }
                });
    }

    private void sendPasswordReset() {
        String address = val(email).trim();
        if (address.isEmpty()) {
            setMessage("Password reset செய்ய Email முகவரியை உள்ளிடவும்.");
            return;
        }
        task("Password reset request...", () -> {
            post(FIREBASE + "sendOobCode?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                    new JSONObject().put("requestType", "PASSWORD_RESET").put("email", address), null);
            ui(() -> showHome("Password reset link உங்கள் Email முகவரிக்கு அனுப்பப்பட்டுள்ளது. Inbox / Spam சரிபார்க்கவும்."));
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
        String authenticatedEmail = auth.optString("email", "").trim();
        if (authenticatedEmail.isEmpty()) authenticatedEmail = val(email);
        api.adoptAuth(auth, authenticatedEmail);
        // Use the same Admin-SDK-backed role resolver as the SMV ASTRO website.
        // It also recognises existing legacy astrologer profiles without moving accounts.
        JSONObject result = get(AUTHZ, token);
        if (!result.optBoolean("success") && !result.optBoolean("ok"))
            throw new Exception("Server authorization failed.");
        String role = result.optString("role", "unknown").trim().toLowerCase();
        if ("admin".equals(role)) openDashboard("admin", token, auth.optString("localId"));
        else if ("customer".equals(role)) openDashboard("customer", token, auth.optString("localId"));
        else if ("astrologer".equals(role) && result.optBoolean("astrologerApproved"))
            openDashboard("astrologer", token, auth.optString("localId"));
        else if ("astrologer".equals(role))
            ui(() -> showHome("உங்கள் Astrologer பதிவு Admin Approval நிலுவையில் உள்ளது."));
        else throw new Exception("இந்த Firebase account-ன் role-ஐ server சரிபார்க்க முடியவில்லை. Account profile-ஐச் சரிபார்க்கவும்.");
    }

    private void openDashboard(String role, String token, String uid) {
        sessionRole = role; sessionToken = token; sessionUid = uid;
        api.setRole(role, true);
        ui(() -> {
            try {
                leaveDashboards();
                if ("admin".equals(role)) {
                    adminDash = new AstroAdminDashboard(this);
                    adminDash.show();
                    return;
                }
                if ("customer".equals(role)) {
                    customerDash = new AstroCustomerDashboard(this);
                    customerDash.show();
                } else {
                    astrologerDash = new AstroAstrologerDashboard(this);
                    astrologerDash.show();
                    registerPush();
                }
                events.start(new SmvEvents.Listener() {
                    @Override public void onEvent(JSONObject e) { routeEvent(e); }
                    @Override public void onState(boolean c) { }
                });
            } catch (RuntimeException | LinkageError error) {
                android.util.Log.e("SMVNativeDashboard", "Native screen initialization failed.", error);
                try { leaveDashboards(); } catch (RuntimeException | LinkageError cleanupError) {
                    android.util.Log.w("SMVNativeDashboard", "Dashboard cleanup failed.", cleanupError);
                }
                try { if (events != null) events.stop(); } catch (RuntimeException | LinkageError stopError) {
                    android.util.Log.w("SMVNativeDashboard", "Live event shutdown failed.", stopError);
                }
                showDashboardRecovery(role);
            }
        });
    }

    private void showDashboardRecovery(String role) {
        final String messageText = "SMV ASTRO\\n\\nThe dashboard could not be initialized.\\nPlease tap Refresh Dashboard or reopen the app.";
        try {
            LinearLayout content = new LinearLayout(this);
            content.setOrientation(LinearLayout.VERTICAL);
            content.setPadding(dp(24), dp(28), dp(24), dp(28));
            content.setBackgroundColor(Color.rgb(249, 246, 237));

            TextView messageView = new TextView(this);
            messageView.setText(messageText);
            messageView.setTextColor(NativeUi.INK);
            messageView.setTextSize(16);
            messageView.setPadding(dp(16), dp(18), dp(16), dp(18));
            content.addView(messageView, params());

            Button refreshButton = new Button(this);
            refreshButton.setText("Refresh Dashboard");
            NativeUi.styleButton(refreshButton);
            refreshButton.setOnClickListener(view -> openDashboard(role, sessionToken, sessionUid));
            LinearLayout.LayoutParams refreshParams = params();
            refreshParams.topMargin = dp(12);
            content.addView(refreshButton, refreshParams);

            Button logoutButton = new Button(this);
            logoutButton.setText("Logout");
            NativeUi.styleButton(logoutButton);
            logoutButton.setOnClickListener(view -> logout(""));
            LinearLayout.LayoutParams logoutParams = params();
            logoutParams.topMargin = dp(8);
            content.addView(logoutButton, logoutParams);

            ScrollView scroll = new ScrollView(this);
            scroll.addView(content);
            setContentView(scroll);
        } catch (RuntimeException | LinkageError recoveryError) {
            android.util.Log.e("SMVNativeDashboard", "Dashboard recovery screen could not be rendered.", recoveryError);
            TextView fallback = new TextView(this);
            fallback.setText(messageText);
            fallback.setTextColor(Color.BLACK);
            fallback.setTextSize(16);
            fallback.setPadding(dp(24), dp(24), dp(24), dp(24));
            setContentView(fallback);
        }
    }

    private void reviewAstrologerApplication(boolean approve) {
        String id = val(adminAstrologerId).trim();
        String reason = val(adminRejectionReason).trim();
        if (id.isEmpty()) {
            setMessage("Astrologer profile ID தேவை.");
            return;
        }
        if (!approve && reason.isEmpty()) {
            setMessage("நிராகரிப்பதற்கான காரணத்தை உள்ளிடவும்.");
            return;
        }
        task(approve ? "Approving Astrologer..." : "Rejecting Astrologer...", () -> {
            JSONObject payload = new JSONObject().put("astrologerId", id);
            if (!approve) payload.put("reason", reason);
            JSONObject result = post(BACKEND + (approve ? "/admin/approve-astrologer" : "/admin/reject-astrologer"),
                    payload, sessionToken);
            if (!result.optBoolean("success")) throw new Exception(result.optString("error", "Astrologer review failed."));
            ui(() -> showAdminDashboard());
        });
    }

    private void respondToScheduledBooking(String action) {
        String id = val(astrologerBookingId).trim();
        if (id.isEmpty()) {
            setMessage("Appointment document ID தேவை.");
            return;
        }
        task(action.equals("accept") ? "Accepting booking..." : "Rejecting booking...", () -> {
            JSONObject result = post(BACKEND + "/astrologer/appointments/" + Uri.encode(id) + "/respond",
                    new JSONObject().put("action", action), sessionToken);
            if (!result.optBoolean("success")) throw new Exception(result.optString("error", "Appointment response failed."));
            ui(() -> showAstrologerDashboard());
        });
    }

    private void showCustomerDashboard() {
        base("Customer Dashboard • வாடிக்கையாளர்");
        heading("வணக்கம் • Customer Dashboard");
        note("Firebase account verified • Customer role authorized");

        dashboardSection("01", "Bookings & Consultations / முன்பதிவுகள் மற்றும் ஆலோசனைகள்",
                "உங்கள் முன்பதிவுகள், ஜோதிட ஆலோசனைகள் மற்றும் தனிப்பட்ட கேள்விகளைக் காண்க.");
        dashboardAction("My Appointments / முன்பதிவுகள்", "Scheduled and completed appointments", "/customer/appointments");
        dashboardAction("My Consultations / ஆலோசனைகள்", "Your submitted questions and astrologer answers", "/customer/consultations");
        dashboardAction("Private Consultations / தனிப்பட்ட ஆலோசனைகள்", "Private question and answer status", "/customer/private-consultations");
        dashboardAction("Live Bookings / நேரடி முன்பதிவுகள்", "Your live call and chat booking requests", "/live/bookings/mine");

        dashboardSection("02", "Wallet & Payments / பணப்பை மற்றும் பணப்பரிவர்த்தனை",
                "கிடைக்கும் இருப்பு, பரிவர்த்தனை வரலாறு மற்றும் தற்போதைய Recharge Offers.");
        dashboardAction("My Wallet / பணப்பை", "Current wallet balance and account summary", "/wallet");
        dashboardAction("Wallet Transactions / பரிவர்த்தனை வரலாறு", "Credits, debits, reservations and refunds", "/wallet/transactions");
        dashboardAction("Recharge Offers / Recharge சலுகைகள்", "Available wallet recharge offers", "/wallet/recharge-offers");

        dashboardSection("03", "Reviews & Feedback / மதிப்புரைகள்",
                "நீங்கள் அளித்த மதிப்புரைகளையும் கருத்துகளையும் பார்வையிடவும்.");
        dashboardAction("My Reviews / மதிப்புரைகள்", "Your submitted customer reviews", "/customer/reviews");
        dashboardFooter();
    }

    private void showAstrologerDashboard() {
        base("Astrologer Dashboard • ஜோதிடர்");
        heading("வணக்கம் • Astrologer Dashboard");
        note("Firebase account verified • Approved Astrologer role authorized");
        heading("Scheduled booking response / முன்பதிவு பதில்");
        astrologerBookingId = field("Appointment document ID", "Appointments பட்டியலில் உள்ள ID", false);
        button("Accept scheduled booking / ஏற்கவும்", () -> respondToScheduledBooking("accept"));
        button("Reject scheduled booking / நிராகரிக்கவும்", () -> respondToScheduledBooking("reject"));

        dashboardSection("01", "Appointments & Live Bookings / முன்பதிவுகள்",
                "வாடிக்கையாளர் முன்பதிவுகள், Live Call மற்றும் Live Chat கோரிக்கைகள்.");
        dashboardAction("Appointments / முன்பதிவுகள்", "Scheduled appointments and responses", "/astrologer/appointments");
        dashboardAction("Pending Live Requests / நிலுவை நேரடி கோரிக்கைகள்", "Live booking requests awaiting your response", "/live/bookings/pending");
        dashboardAction("My Live Bookings / எனது நேரடி முன்பதிவுகள்", "Accepted and current live bookings", "/live/bookings/mine");

        dashboardSection("02", "Questions & Consultations / கேள்விகள் மற்றும் ஆலோசனைகள்",
                "பொது கேள்விகள், தனிப்பட்ட ஆலோசனைகள் மற்றும் உங்கள் பதில்கள்.");
        dashboardAction("Open Questions / திறந்த கேள்விகள்", "Questions available for astrologer response", "/astrologer/open-questions");
        dashboardAction("Private Consultations / தனிப்பட்ட ஆலோசனைகள்", "Paid private questions assigned to you", "/astrologer/private-consultations");

        dashboardSection("03", "Earnings & Payouts / வருமானம் மற்றும் பணம் பெறுதல்",
                "வருமான விவரங்கள், கிடைக்கும் தொகை மற்றும் Withdrawals.");
        dashboardAction("Earnings / வருமானம்", "Earnings history and available payout details", "/astrologer/earnings");

        dashboardSection("04", "Profile & Qualification / சுயவிவரம் மற்றும் தகுதி",
                "உங்கள் ஜோதிடர் கணக்கின் தகுதி மற்றும் approval நிலையைச் சரிபார்க்கவும்.");
        dashboardAction("Qualification & Approval Status / தகுதி நிலை", "Current astrologer qualification and approval status", "/astrologer/qualification-config");
        dashboardFooter();
    }

    private void showAdminDashboard() {
        base("Admin Dashboard • நிர்வாகம்");
        heading("வணக்கம் • Admin Dashboard");
        note("Firebase server-side Admin authorization verified");
        heading("Astrologer application review / ஜோதிடர் விண்ணப்ப முடிவு");
        adminAstrologerId = field("Astrologer profile ID", "Applications பட்டியலில் உள்ள document ID", false);
        adminRejectionReason = field("Rejection reason / நிராகரிப்பு காரணம்", "காரணத்தை உள்ளிடவும்", false);
        button("Approve Astrologer / அங்கீகரிக்கவும்", () -> reviewAstrologerApplication(true));
        button("Reject Astrologer / நிராகரிக்கவும்", () -> reviewAstrologerApplication(false));

        dashboardSection("01", "Overview & Astrologer Management / மொத்த நிலை மற்றும் ஜோதிடர் நிர்வாகம்",
                "Customer எண்ணிக்கை, ஜோதிடர் பதிவுகள், விண்ணப்பங்கள் மற்றும் சுயவிவரங்கள்.");
        dashboardAction("Admin Overview / மொத்த விவரங்கள்", "Platform summary, customers, astrologers and activity", "/admin-data");
        dashboardAction("Astrologers & Applications / ஜோதிடர்கள் மற்றும் விண்ணப்பங்கள்", "Astrologer profiles, approval and registration status", "/admin/astrologers-data");

        dashboardSection("02", "Appointments & Question Management / முன்பதிவுகள் மற்றும் கேள்விகள்",
                "முன்பதிவுகள், பொது கேள்விகள் மற்றும் தனிப்பட்ட ஆலோசனைப் பணிச்சூழல்.");
        dashboardAction("Appointments / முன்பதிவுகள்", "Customer and astrologer appointment records", "/admin/appointments");
        dashboardAction("Questions / கேள்விகள்", "Question queues, review and workflow status", "/admin/questions-data");
        dashboardAction("Private Consultations / தனிப்பட்ட ஆலோசனைகள்", "Private questions, answers and approval workflow", "/admin/private-consultations-data");

        dashboardSection("03", "Service Settings & Pricing / சேவை அமைப்புகள் மற்றும் கட்டணம்",
                "சேவை அணுகல், commission, approval மற்றும் தற்போதைய platform அமைப்புகள்.");
        dashboardAction("Settings & Commission / அமைப்புகள் மற்றும் கமிஷன்", "Current platform settings and commission rules", "/admin/settings-data");

        dashboardSection("04", "Payments & Payouts / பணப்பரிவர்த்தனை மற்றும் பணம் வழங்குதல்",
                "Withdrawals மற்றும் Wallet transaction audit விவரங்கள்.");
        dashboardAction("Withdrawals / பணம் பெறுதல்", "Astrologer withdrawal requests and payout status", "/admin/withdrawals-data");
        dashboardAction("Wallet Transaction Audit / Wallet பரிவர்த்தனை ஆய்வு", "Platform wallet credits, debits and refunds", "/admin/wallet/transactions");

        dashboardSection("05", "Reviews, Content & App Releases / மதிப்புரைகள், உள்ளடக்கம் மற்றும் App வெளியீடுகள்",
                "Customer feedback, website content மற்றும் Android app release management.");
        dashboardAction("Customer Reviews / வாடிக்கையாளர் மதிப்புரைகள்", "Review moderation and customer feedback", "/admin/reviews-data");
        dashboardAction("Website Content & Media / இணையதள உள்ளடக்கம்", "Published content, blogs and downloadable media", "/admin/content");
        dashboardAction("Android App Release Management / Android App நிர்வாகம்", "Current Android app release and upload status", "/admin/android-app");
        dashboardFooter();
    }

    private void dashboardSection(String number, String title, String description) {
        heading(number + " · " + title);
        note(description);
    }

    private void dashboardAction(String title, String endpoint) {
        dashboardAction(title, "Firebase பாதுகாப்புடன் தரவைப் பார்க்க / Load account data", endpoint);
    }

    private void dashboardAction(String title, String description, String endpoint) {
        card(title, description, () -> loadDashboardData(title, endpoint));
    }

    private void loadDashboardData(String title, String endpoint) {
        if (sessionToken.isEmpty()) { showHome("மீண்டும் Login செய்யவும்."); return; }
        task(title + " loading...", () -> {
            JSONObject data = get(BACKEND + endpoint, sessionToken);
            ui(() -> {
                base(sessionRole.toUpperCase() + " Dashboard");
                heading(title);
                if ("customer".equals(sessionRole) && "/live/bookings/mine".equals(endpoint)) {
                    renderCustomerLiveBookings(data);
                    button("Back to Dashboard / திரும்பு", () -> showCustomerDashboard());
                    button("Logout / வெளியேறு", () -> logout());
                    return;
                }
                dashboardRenderedItems = 0;
                renderDashboardValue(title, data, 0);
                if (dashboardRenderedItems >= 45) note("மேலும் பதிவுகள் உள்ளன. முழு விவரங்களுக்கு Refresh செய்யவும்.");
                button("Back to Dashboard / திரும்பு", () -> {
                    if ("admin".equals(sessionRole)) showAdminDashboard();
                    else if ("customer".equals(sessionRole)) showCustomerDashboard();
                    else showAstrologerDashboard();
                });
                button("Logout / வெளியேறு", () -> logout());
            });
        });
    }

    private void renderCustomerLiveBookings(JSONObject data) {
        JSONArray bookings = data.optJSONArray("bookings");
        if (bookings == null || bookings.length() == 0) {
            note("தற்போது Live Booking எதுவும் இல்லை. / No Live bookings found.");
            return;
        }
        note("உங்கள் சமீபத்திய Live Call / Live Chat booking கோரிக்கைகள்.");
        for (int i = 0; i < bookings.length(); i++) {
            JSONObject booking = bookings.optJSONObject(i);
            if (booking == null) continue;
            String id = booking.optString("id", "").trim();
            String mode = booking.optString("mode", "Live consultation");
            String status = booking.optString("status", "unknown");
            String astrologer = booking.optString("astrologerName", "Astrologer");
            String created = booking.optString("createdAt", "");
            String minutes = booking.optString("minutes", "");
            String details = "Astrologer: " + astrologer + "\nMode: " + mode +
                    "\nDuration: " + minutes + " minutes\nStatus: " + status +
                    (created.isEmpty() ? "" : "\nRequested: " + created) +
                    (id.isEmpty() ? "" : "\nBooking ID: " + id);
            TextView item = new TextView(this);
            NativeUi.styleOutput(item);
            item.setText(details);
            page.addView(item, params());
            if ("pending".equalsIgnoreCase(status) && !id.isEmpty()) {
                button("Cancel Booking / முன்பதிவை ரத்து செய்", () -> cancelCustomerLiveBooking(id));
            }
        }
    }

    private void cancelCustomerLiveBooking(String bookingId) {
        if (sessionToken.isEmpty() || !"customer".equals(sessionRole)) {
            showHome("மீண்டும் Customer Login செய்யவும்.");
            return;
        }
        task("Cancelling Live booking...", () -> {
            JSONObject result = post(BACKEND + "/live/bookings/" + Uri.encode(bookingId) + "/cancel",
                    new JSONObject(), sessionToken);
            if (!result.optBoolean("success")) {
                throw new Exception(result.optString("error", "Unable to cancel this booking."));
            }
            ui(() -> loadDashboardData("Live Bookings / நேரடி முன்பதிவுகள்", "/live/bookings/mine"));
        });
    }

    private int dashboardRenderedItems = 0;

    private void renderDashboardValue(String label, Object value, int depth) {
        if (dashboardRenderedItems >= 45 || value == null || value == JSONObject.NULL) return;
        if (value instanceof JSONObject) {
            JSONObject object = (JSONObject) value;
            java.util.Iterator<String> keys = object.keys();
            boolean found = false;
            while (keys.hasNext() && dashboardRenderedItems < 45) {
                String key = keys.next();
                Object child = object.opt(key);
                if (child == null || child == JSONObject.NULL) continue;
                found = true;
                String readable = dashboardReadableLabel(key);
                if (child instanceof JSONObject || child instanceof org.json.JSONArray) {
                    if (depth >= 2) {
                        dashboardDataItem(readable, child.toString());
                    } else {
                        heading(readable);
                        renderDashboardValue(readable, child, depth + 1);
                    }
                } else {
                    dashboardDataItem(readable, String.valueOf(child));
                }
            }
            if (!found && dashboardRenderedItems == 0) note("தற்போது பதிவுகள் எதுவும் இல்லை. / No records found.");
            return;
        }
        if (value instanceof org.json.JSONArray) {
            org.json.JSONArray array = (org.json.JSONArray) value;
            if (array.length() == 0) {
                note("தற்போது பதிவுகள் எதுவும் இல்லை. / No records found.");
                return;
            }
            int limit = Math.min(array.length(), 20);
            for (int i = 0; i < limit && dashboardRenderedItems < 45; i++) {
                Object item = array.opt(i);
                if (item instanceof JSONObject || item instanceof org.json.JSONArray) {
                    heading(label + " · " + (i + 1));
                    renderDashboardValue(label, item, depth + 1);
                } else {
                    dashboardDataItem(label + " · " + (i + 1), String.valueOf(item));
                }
            }
            if (array.length() > limit) note((array.length() - limit) + " கூடுதல் பதிவுகள் உள்ளன.");
            return;
        }
        dashboardDataItem(label, String.valueOf(value));
    }

    private String dashboardReadableLabel(String value) {
        String text = String.valueOf(value == null ? "" : value).replace('_', ' ').replace('-', ' ');
        text = text.replaceAll("([a-z0-9])([A-Z])", "$1 $2").trim();
        if (text.isEmpty()) return "Details";
        return text.substring(0, 1).toUpperCase() + text.substring(1);
    }

    private void dashboardDataItem(String label, String value) {
        if (dashboardRenderedItems >= 45) return;
        String display = value == null ? "" : value;
        if (display.length() > 700) display = display.substring(0, 700) + "…";
        TextView item = new TextView(this);
        NativeUi.styleOutput(item);
        item.setText(dashboardReadableLabel(label) + "\n" + display);
        page.addView(item, params());
        dashboardRenderedItems++;
    }

    private void dashboardFooter() {
        button("Refresh Dashboard / புதுப்பிக்க", () -> {
            if ("admin".equals(sessionRole)) showAdminDashboard();
            else if ("customer".equals(sessionRole)) showCustomerDashboard();
            else showAstrologerDashboard();
        });
        button("Logout / வெளியேறு", () -> logout());
    }

    private void logout() { logout("நீங்கள் பாதுகாப்பாக வெளியேறிவிட்டீர்கள்."); }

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
        int code;
        String raw;
        try {
            connection.setRequestMethod(method);
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(30000);
            connection.setRequestProperty("Accept", "application/json");
            if (token != null) connection.setRequestProperty("Authorization", "Bearer " + token);
            if (body != null) {
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json");
                try (java.io.OutputStream output = connection.getOutputStream()) {
                    output.write(body.toString().getBytes(StandardCharsets.UTF_8));
                }
            }
            code = connection.getResponseCode();
            InputStream input = code >= 200 && code < 300 ? connection.getInputStream() : connection.getErrorStream();
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            if (input != null) {
                try (InputStream stream = input) {
                    byte[] buffer = new byte[8192];
                    int count;
                    while ((count = stream.read(buffer)) > 0) output.write(buffer, 0, count);
                }
            }
            raw = new String(output.toByteArray(), StandardCharsets.UTF_8);
        } finally {
            connection.disconnect();
        }
        JSONObject json;
        try { json = new JSONObject(raw); }
        catch (Exception error) { throw new Exception("Server response invalid (HTTP " + code + ")."); }
        if (code < 200 || code >= 300) {
            Object errorValue = json.opt("error");
            String rawMessage = errorValue == null || errorValue == JSONObject.NULL
                    ? json.optString("message", "")
                    : (errorValue instanceof JSONObject || errorValue instanceof JSONArray
                        ? errorValue.toString() : String.valueOf(errorValue));
            if (json.has("message")) rawMessage = rawMessage + " " + json.optString("message", "");
            String safeMessage = UserMessages.friendly(rawMessage, code, json.optString("code", ""));
            android.util.Log.w("SMVNativeApi", "Native request failed with HTTP " + code
                    + " (" + json.optString("code", "no-code") + ").");
            throw new Exception(safeMessage);
        }
        return json;
    }

    private void task(String label, Work work) {
        setMessage(label);
        try {
            worker.execute(() -> {
                try { work.run(); }
                catch (Exception error) {
                    android.util.Log.e("SMVNativeDashboard", "Native task failed.", error);
                    String safeMessage = UserMessages.fromException(error);
                    ui(() -> setMessage(safeMessage));
                }
            });
        } catch (RejectedExecutionException ignored) { }
    }
    private interface Work { void run() throws Exception; }
    private void ui(Runnable action) {
        if (activityDestroyed || action == null) return;
        runOnUiThread(() -> {
            if (!activityDestroyed && !isFinishing() && !isDestroyed()) action.run();
        });
    }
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
    private void registrationCard(String title, int fillColor, Runnable action) {
        Button view = new Button(this);
        view.setAllCaps(false);
        view.setText(title);
        view.setTextColor(Color.WHITE);
        view.setTextSize(14);
        view.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        view.setGravity(android.view.Gravity.CENTER);
        view.setMinHeight(dp(48));
        view.setPadding(dp(14), dp(8), dp(14), dp(8));
        GradientDrawable background = new GradientDrawable();
        background.setColor(fillColor);
        background.setCornerRadius(dp(12));
        background.setStroke(dp(1), 0xFFE7D7C4);
        view.setBackground(background);
        view.setElevation(dp(1));
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params();
        lp.topMargin = dp(10);
        page.addView(view, lp);
    }

    private void googleButton(String label, Runnable action) {
        Button view = new Button(this);
        view.setText(label);
        NativeUi.styleGoogleButton(view);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params();
        lp.topMargin = dp(6);
        page.addView(view, lp);
    }

    private void card(String title, String detail, Runnable action) {
        Button view = new Button(this); view.setAllCaps(false); view.setText(title + "\n" + detail);
        NativeUi.styleCard((TextView) view); view.setGravity(android.view.Gravity.CENTER_VERTICAL);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(7); page.addView(view, lp);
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
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(6); page.addView(view, lp);
    }
    private void setMessage(String text) {
        if (message == null) return;
        String value = text == null ? "" : text.trim();
        message.setText(value);
        message.setVisibility(value.isEmpty() ? android.view.View.GONE : android.view.View.VISIBLE);
    }
    private LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}