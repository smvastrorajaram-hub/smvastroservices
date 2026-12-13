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
    private static final int REQUEST_POST_NOTIFICATIONS = 7412;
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
    private boolean incomingRequestPending = false;
    private String incomingType = "", incomingMode = "", incomingSessionId = "", incomingBookingId = "";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        captureIncomingRequest(getIntent());
        api = new SmvApi(this, BuildConfig.SMV_FIREBASE_API_KEY);
        events = new SmvEvents(this, api);
        kit = new Kit(this, new NativeLiveUi(), "SMV ASTRO");
        showHome("");
        requestNotificationPermissionIfNeeded();
        if (api.hasStoredLogin()) {
            setMessage("Restoring your session...");
            worker.execute(() -> {
                try {
                    if (!api.restore()) { ui(() -> setMessage("")); return; }
                    authorize(new JSONObject().put("idToken", api.token()).put("localId", api.uid()));
                } catch (Exception error) { ui(() -> setMessage("")); }
            });
        }
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureIncomingRequest(intent);
        if (astrologerDash != null) routePendingIncomingRequest();
        else if (!incomingRequestPending) setMessage("");
    }

    private void captureIncomingRequest(Intent intent) {
        if (intent == null) return;
        String type = safeIntentValue(intent, NativeCallNotifications.EXTRA_TYPE);
        String session = safeIntentValue(intent, NativeCallNotifications.EXTRA_SESSION_ID);
        String booking = safeIntentValue(intent, NativeCallNotifications.EXTRA_BOOKING_ID);
        if (type.isEmpty() && session.isEmpty() && booking.isEmpty()) return;
        incomingType = type;
        incomingMode = safeIntentValue(intent, NativeCallNotifications.EXTRA_MODE);
        incomingSessionId = session;
        incomingBookingId = booking;
        incomingRequestPending = true;
    }

    private void routePendingIncomingRequest() {
        if (!incomingRequestPending) return;
        if (astrologerDash == null || !"astrologer".equals(sessionRole)) {
            if (!sessionRole.isEmpty()) {
                incomingRequestPending = false;
                incomingType = incomingMode = incomingSessionId = incomingBookingId = "";
                setMessage("Sign in with an Astrologer account to review this incoming request.");
            }
            return;
        }
        String type = incomingType, mode = incomingMode, session = incomingSessionId, booking = incomingBookingId;
        incomingRequestPending = false;
        incomingType = incomingMode = incomingSessionId = incomingBookingId = "";
        astrologerDash.openIncomingRequest(type, mode, session, booking);
    }

    private static String safeIntentValue(Intent intent, String key) {
        String value = intent.getStringExtra(key);
        return value == null ? "" : value.trim();
    }

    private void requestNotificationPermissionIfNeeded() {
        if (android.os.Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, REQUEST_POST_NOTIFICATIONS);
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
            else kit.say("Microphone permission is required to use Live Call.");
        } else if (request == REQUEST_POST_NOTIFICATIONS) {
            if (results.length > 0 && results[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                setMessage("");
            } else {
                setMessage("Enable Notifications in Android Settings to receive incoming Call / Chat alerts.");
            }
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
        if (astrologerDash != null) astrologerDash.setPushRegistrationStatus("Requesting FCM token...");
        try {
            com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken()
                .addOnSuccessListener(token -> {
                    if (token == null || token.length() < 30) {
                        if (astrologerDash != null) astrologerDash.setPushRegistrationStatus("FAILED: FCM returned an empty token.");
                        return;
                    }
                    try {
                        worker.execute(() -> {
                            try {
                                api.post("/live/push/register", new JSONObject()
                                        .put("token", token).put("platform", "android-native"));
                                runOnUiThread(() -> {
                                    if (!activityDestroyed && astrologerDash != null)
                                        astrologerDash.setPushRegistrationStatus("REGISTERED");
                                });
                            } catch (Exception error) {
                                String detail = String.valueOf(error.getMessage() == null ? "Server registration failed." : error.getMessage());
                                runOnUiThread(() -> {
                                    if (!activityDestroyed && astrologerDash != null)
                                        astrologerDash.setPushRegistrationStatus("FAILED: " + detail);
                                });
                            }
                        });
                    } catch (RejectedExecutionException error) {
                        if (astrologerDash != null) astrologerDash.setPushRegistrationStatus("FAILED: App background worker is unavailable.");
                    }
                })
                .addOnFailureListener(error -> {
                    if (astrologerDash != null) astrologerDash.setPushRegistrationStatus(
                            "FAILED: " + String.valueOf(error == null ? "FCM token request failed." : error.getMessage()));
                });
        } catch (Exception error) {
            if (astrologerDash != null) astrologerDash.setPushRegistrationStatus(
                    "FAILED: " + String.valueOf(error.getMessage() == null ? "FCM is unavailable." : error.getMessage()));
        }
    }

    private void startEventStream() {
        if (events == null) return;
        events.start(new SmvEvents.Listener() {
            @Override public void onEvent(JSONObject event) { routeEvent(event); }
            @Override public void onState(boolean connected) {
                if (astrologerDash != null) astrologerDash.setEventConnectionState(connected);
            }
        });
    }

    @Override protected void onResume() {
        super.onResume();
        if (events != null && api != null && api.signedIn() && !sessionRole.isEmpty()) startEventStream();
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
        base("Your astrology account");
        heading("Login");
        email = field("Email", "name@example.com", false);
        password = field("Password", "Password", true);
        button("Login", () -> login());
        googleButton("Continue with Google", () -> googleLogin());
        button("Forgot Password", () -> sendPasswordReset());
        registrationCard("Customer Registration", 0xFF1769AA, () -> showCustomerForm());
        registrationCard("Astrologer Registration", 0xFF8E244D, () -> showAstrologerForm());
        note("Secure account sign-in");
        if (status != null && !status.isEmpty()) setMessage(status);
    }

    private void showCustomerForm() {
        base("Customer Registration");
        heading("Customer Details");
        name = field("Full Name", "Your full name", false);
        phone = field("Mobile Number", "+91", false);
        email = field("Email", "name@example.com", false);
        password = field("Password", "At least 6 characters", true);
        button("Submit Customer Registration", () -> registerCustomer());
        button("Back to Home", () -> showHome(""));
    }

    private void showAstrologerForm() {
        photoData = "";
        base("Astrologer Registration");
        heading("Account Details");
        name = field("Full Name", "Your full name", false);
        phone = field("Mobile Number", "+91", false);
        email = field("Email", "name@example.com", false);
        password = field("Password", "At least 6 characters", true);
        heading("Professional Details");
        specialization = field("Specialization", "Vedic astrology", false);
        experience = field("Experience (Years)", "0", false);
        bio = field("Professional Bio", "Describe your experience", false);
        bio.setSingleLine(false);
        bio.setMinLines(5);
        bio.setGravity(android.view.Gravity.TOP | android.view.Gravity.START);
        bio.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE
                | android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        bio.setMinHeight(dp(124));
        languages = field("Languages", "Tamil, English", false);
        callRate = field("Live Call rate ₹/minute (1–30)", "5", false);
        chatRate = field("Live Chat rate ₹/minute (1–30)", "5", false);
        heading("Payout Details");
        bank = field("Bank Name", "Bank name", false);
        account = field("Account Holder Name", "Name as per bank", false);
        accountNo = field("Account Number", "Account number", false);
        ifsc = field("IFSC code", "IFSC", false);
        upi = field("UPI ID (optional)", "name@bank", false);
        heading("Profile Photo");
        photoStatus = new TextView(this);
        NativeUi.styleCard(photoStatus);
        photoStatus.setText("No photo selected");
        page.addView(photoStatus, params());
        button("Choose Photo", () -> pickPhoto());
        button("Submit Astrologer Registration", () -> registerAstrologer());
        button("Back to Home", () -> showHome(""));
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
        if (e.isEmpty() || p.isEmpty()) { setMessage("Enter your email and password."); return; }
        task("Signing in...", () -> {
            JSONObject auth = post(FIREBASE + "signInWithPassword?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                    new JSONObject().put("email", e).put("password", p).put("returnSecureToken", true), null);
            authorize(auth);
        });
    }

    private void googleLogin() {
        setMessage("Choose a Google account...");
        AstroNativeGoogleSignIn.start(this, BuildConfig.SMV_GOOGLE_WEB_CLIENT_ID,
                new AstroNativeGoogleSignIn.Callback() {
                    @Override public void onSuccess(String googleIdToken) {
                        task("Signing in with Google...", () -> {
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
                                    if (needsLink) throw new Exception("An account already exists for this email. Enter its email and password, then try Google sign-in again to link the account.");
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
            setMessage("Enter your email address to reset your password.");
            return;
        }
        task("Password reset request...", () -> {
            post(FIREBASE + "sendOobCode?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                    new JSONObject().put("requestType", "PASSWORD_RESET").put("email", address), null);
            ui(() -> showHome("A password reset link has been sent. Check your inbox and spam folder."));
        });
    }

    private void registerCustomer() {
        String e = val(email), p = val(password), n = val(name), m = val(phone);
        if (e.isEmpty() || p.length() < 6 || n.isEmpty() || m.isEmpty()) {
            setMessage("Enter your name, mobile number, email and a password with at least 6 characters."); return;
        }
        task("Customer account creation...", () -> {
            JSONObject auth = registerOrSignInFirebaseUser(e, p);
            String token = auth.getString("idToken");
            JSONObject profile = post(BACKEND + "/register-customer-profile",
                    new JSONObject().put("name", n).put("phone", m).put("language", "ta"), token);
            if (!profile.optBoolean("ok")) throw new Exception("Customer profile creation failed.");
            try { post(BACKEND + "/auth/send-verification-email", new JSONObject(), token); } catch (Exception ignored) { }
            ui(() -> showHome("Registration successful. Customer ID: " + profile.optString("publicId") +
                    ". Verify your email before signing in."));
        });
    }

    private void registerAstrologer() {
        double exp = num(experience), call = num(callRate), chat = num(chatRate);
        if (val(email).isEmpty() || val(password).length() < 6 || val(name).isEmpty() ||
                val(phone).isEmpty() || val(specialization).isEmpty() || val(bio).isEmpty() ||
                val(languages).isEmpty() || val(bank).isEmpty() || val(account).isEmpty() ||
                val(accountNo).isEmpty() || val(ifsc).isEmpty() || photoData.isEmpty() ||
                exp < 0 || call < 1 || call > 30 || chat < 1 || chat > 30) {
            setMessage("Complete all required fields, select a profile photo, and set Call/Chat rates between ₹1 and ₹30.");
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
            ui(() -> showHome("Astrologer application received. ID: " + result.optString("publicId") +
                    ". You can sign in after Admin approval."));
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
            ui(() -> showHome("Your Astrologer application is awaiting Admin approval."));
        else throw new Exception("The account role could not be verified. Please check your account profile.");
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
                startEventStream();
                routePendingIncomingRequest();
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
            setMessage("Astrologer profile ID is required.");
            return;
        }
        if (!approve && reason.isEmpty()) {
            setMessage("Enter a reason.");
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
            setMessage("Appointment document ID is required.");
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
        base("Customer Dashboard");
        heading("Customer Dashboard");
        note("Account verified • Customer role authorized");

        dashboardSection("01", "Bookings & Consultations",
                "View your bookings, consultations and private questions.");
        dashboardAction("My Appointments", "Scheduled and completed appointments", "/customer/appointments");
        dashboardAction("My Consultations", "Your submitted questions and astrologer answers", "/customer/consultations");
        dashboardAction("Private Consultations", "Private question and answer status", "/customer/private-consultations");
        dashboardAction("Live Bookings", "Your live call and chat booking requests", "/live/bookings/mine");

        dashboardSection("02", "Wallet & Payments",
                "View your available balance, transaction history and current recharge offers.");
        dashboardAction("My Wallet", "Current wallet balance and account summary", "/wallet");
        dashboardAction("Wallet Transactions", "Credits, debits, reservations and refunds", "/wallet/transactions");
        dashboardAction("Recharge Offers", "Available wallet recharge offers", "/wallet/recharge-offers");

        dashboardSection("03", "Reviews & Feedback",
                "View the reviews and feedback you have submitted.");
        dashboardAction("My Reviews", "Your submitted customer reviews", "/customer/reviews");
        dashboardFooter();
    }

    private void showAstrologerDashboard() {
        base("Astrologer Dashboard");
        heading("Astrologer Dashboard");
        note("Account verified • Approved Astrologer role authorized");
        heading("Scheduled Booking Response");
        astrologerBookingId = field("Appointment document ID", "Enter the ID shown in Appointments", false);
        button("Accept Scheduled Booking", () -> respondToScheduledBooking("accept"));
        button("Reject Scheduled Booking", () -> respondToScheduledBooking("reject"));

        dashboardSection("01", "Appointments & Live Bookings",
                "Customer appointments, Live Call and Live Chat requests.");
        dashboardAction("Appointments", "Scheduled appointments and responses", "/astrologer/appointments");
        dashboardAction("Pending Live Requests", "Live booking requests awaiting your response", "/live/bookings/pending");
        dashboardAction("My Live Bookings", "Accepted and current live bookings", "/live/bookings/mine");

        dashboardSection("02", "Questions & Consultations",
                "Public questions, private consultations and your submitted answers.");
        dashboardAction("Open Questions", "Questions available for astrologer response", "/astrologer/open-questions");
        dashboardAction("Private Consultations", "Paid private questions assigned to you", "/astrologer/private-consultations");

        dashboardSection("03", "Earnings & Payouts",
                "View earnings, available balance and withdrawal requests.");
        dashboardAction("Earnings", "Earnings history and available payout details", "/astrologer/earnings");

        dashboardSection("04", "Profile & Qualification",
                "Review your Astrologer qualification and approval status.");
        dashboardAction("Qualification & Approval Status", "Current astrologer qualification and approval status", "/astrologer/qualification-config");
        dashboardFooter();
    }

    private void showAdminDashboard() {
        base("Admin Dashboard");
        heading("Admin Dashboard");
        note("Admin authorization verified");
        heading("Astrologer Application Review");
        adminAstrologerId = field("Astrologer profile ID", "Enter the document ID from Applications", false);
        adminRejectionReason = field("Rejection Reason", "Enter a reason", false);
        button("Approve Astrologer", () -> reviewAstrologerApplication(true));
        button("Reject Astrologer", () -> reviewAstrologerApplication(false));

        dashboardSection("01", "Overview & Astrologer Management",
                "Customer counts, Astrologer registrations, applications and profiles.");
        dashboardAction("Admin Overview", "Platform summary, customers, astrologers and activity", "/admin-data");
        dashboardAction("Astrologers & Applications", "Astrologer profiles, approval and registration status", "/admin/astrologers-data");

        dashboardSection("02", "Appointments & Question Management",
                "Appointments, public questions and private consultation workflows.");
        dashboardAction("Appointments", "Customer and astrologer appointment records", "/admin/appointments");
        dashboardAction("Questions", "Question queues, review and workflow status", "/admin/questions-data");
        dashboardAction("Private Consultations", "Private questions, answers and approval workflow", "/admin/private-consultations-data");

        dashboardSection("03", "Service Settings & Pricing",
                "Service access, commission, approval and platform settings.");
        dashboardAction("Settings & Commission", "Current platform settings and commission rules", "/admin/settings-data");

        dashboardSection("04", "Payments & Payouts",
                "Withdrawal requests and Wallet transaction audit details.");
        dashboardAction("Withdrawals", "Astrologer withdrawal requests and payout status", "/admin/withdrawals-data");
        dashboardAction("Wallet Transaction Audit", "Platform wallet credits, debits and refunds", "/admin/wallet/transactions");

        dashboardSection("05", "Reviews, Content & App Releases",
                "Customer feedback, website content and Android app release management.");
        dashboardAction("Customer Reviews", "Review moderation and customer feedback", "/admin/reviews-data");
        dashboardAction("Website Content & Media", "Published content, blogs and downloadable media", "/admin/content");
        dashboardAction("Android App Release Management", "Current Android app release and upload status", "/admin/android-app");
        dashboardFooter();
    }

    private void dashboardSection(String number, String title, String description) {
        heading(number + " · " + title);
        note(description);
    }

    private void dashboardAction(String title, String endpoint) {
        dashboardAction(title, "Load account data securely", endpoint);
    }

    private void dashboardAction(String title, String description, String endpoint) {
        card(title, description, () -> loadDashboardData(title, endpoint));
    }

    private void loadDashboardData(String title, String endpoint) {
        if (sessionToken.isEmpty()) { showHome("Please sign in again."); return; }
        task(title + " loading...", () -> {
            JSONObject data = get(BACKEND + endpoint, sessionToken);
            ui(() -> {
                base(sessionRole.toUpperCase() + " Dashboard");
                heading(title);
                if ("customer".equals(sessionRole) && "/live/bookings/mine".equals(endpoint)) {
                    renderCustomerLiveBookings(data);
                    button("Back to Dashboard", () -> showCustomerDashboard());
                    button("Logout", () -> logout());
                    return;
                }
                dashboardRenderedItems = 0;
                renderDashboardValue(title, data, 0);
                if (dashboardRenderedItems >= 45) note("More records are available. Refresh to load the latest details.");
                button("Back to Dashboard", () -> {
                    if ("admin".equals(sessionRole)) showAdminDashboard();
                    else if ("customer".equals(sessionRole)) showCustomerDashboard();
                    else showAstrologerDashboard();
                });
                button("Logout", () -> logout());
            });
        });
    }

    private void renderCustomerLiveBookings(JSONObject data) {
        JSONArray bookings = data.optJSONArray("bookings");
        if (bookings == null || bookings.length() == 0) {
            note("No Live bookings found.");
            return;
        }
        note("Your recent Live Call / Live Chat booking requests.");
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
                button("Cancel Booking", () -> cancelCustomerLiveBooking(id));
            }
        }
    }

    private void cancelCustomerLiveBooking(String bookingId) {
        if (sessionToken.isEmpty() || !"customer".equals(sessionRole)) {
            showHome("Please sign in with a Customer account again.");
            return;
        }
        task("Cancelling Live booking...", () -> {
            JSONObject result = post(BACKEND + "/live/bookings/" + Uri.encode(bookingId) + "/cancel",
                    new JSONObject(), sessionToken);
            if (!result.optBoolean("success")) {
                throw new Exception(result.optString("error", "Unable to cancel this booking."));
            }
            ui(() -> loadDashboardData("Live Bookings", "/live/bookings/mine"));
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
            if (!found && dashboardRenderedItems == 0) note("No records found.");
            return;
        }
        if (value instanceof org.json.JSONArray) {
            org.json.JSONArray array = (org.json.JSONArray) value;
            if (array.length() == 0) {
                note("No records found.");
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
            if (array.length() > limit) note((array.length() - limit) + " additional records are available.");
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
        button("Refresh Dashboard", () -> {
            if ("admin".equals(sessionRole)) showAdminDashboard();
            else if ("customer".equals(sessionRole)) showCustomerDashboard();
            else showAstrologerDashboard();
        });
        button("Logout", () -> logout());
    }

    private void logout() { logout("You have been securely signed out."); }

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
            if (mime == null || !mime.startsWith("image/")) throw new Exception("The selected file is not an image.");
            try (InputStream in = getContentResolver().openInputStream(uri); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                if (in == null) throw new Exception("Photo could not be read.");
                byte[] buffer = new byte[8192]; int count;
                while ((count = in.read(buffer)) > 0) {
                    out.write(buffer, 0, count);
                    if (out.size() > 5 * 1024 * 1024) throw new Exception("Photo must be smaller than 5 MB.");
                }
                photoData = "data:" + mime + ";base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                ui(() -> {
                    if (photoStatus != null) photoStatus.setText("✓ Photo selected");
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
                    if (safeMessage.toLowerCase(java.util.Locale.US).contains("firebase")) {
                        safeMessage = "Sign-in or registration could not be completed. Please check your details and try again.";
                    }
                    final String displayMessage = safeMessage;
                    ui(() -> setMessage(displayMessage));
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