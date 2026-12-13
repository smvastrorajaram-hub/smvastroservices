package in.smvastroservices.customer;

import android.app.Activity;
import com.razorpay.Checkout;
import com.razorpay.PaymentData;
import com.razorpay.PaymentResultWithDataListener;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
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

public final class NativeRoleActivity extends Activity implements Host, PaymentResultWithDataListener {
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
    private Runnable micGranted;
    private Host.PaymentCallback paymentCallback;
    private String photoData = "", sessionToken = "", sessionUid = "", sessionRole = "";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        api = new SmvApi(this, BuildConfig.SMV_FIREBASE_API_KEY);
        events = new SmvEvents(this, api);
        kit = new Kit(this, new NativeLiveUi(), "SMV CUSTOMER");
        showHome("");
        if (api.hasStoredLogin()) {
            setMessage("Restoring session...");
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
    @Override public String brand() { return "SMV CUSTOMER"; }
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
            else kit.say("Microphone permission is required for Live Calls.");
        }
    }
    private void leaveDashboards() {
        if (customerDash != null) { customerDash.leave(); customerDash = null; }
    }
    private void routeEvent(JSONObject event) {
        if (customerDash != null) customerDash.onEvent(event);
    }
    @Override public void openCheckout(JSONObject options, Host.PaymentCallback callback) {
        paymentCallback = callback;
        try {
            Checkout checkout = new Checkout();
            checkout.setKeyID(options.getString("key"));
            options.remove("key");
            checkout.open(this, options);
        } catch (Exception error) {
            paymentCallback = null;
            Log.w("SMVCustomerPayment", "Could not launch the payment checkout.", error);
            callback.onFailure(UserMessages.payment(error.getMessage(), 0));
        }
    }
    @Override public void onPaymentSuccess(String paymentId, PaymentData data) {
        Host.PaymentCallback cb = paymentCallback; paymentCallback = null;
        if (cb != null) cb.onSuccess(paymentId, data == null ? "" : data.getOrderId(), data == null ? "" : data.getSignature());
    }
    @Override public void onPaymentError(int code, String description, PaymentData data) {
        Host.PaymentCallback cb = paymentCallback; paymentCallback = null;
        if (cb != null) {
            Log.i("SMVCustomerPayment", "Checkout did not complete (SDK code " + code + ").");
            cb.onFailure(UserMessages.payment(description, code));
        }
    }


    private void base(String subtitle) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);
        NativeUi.addHeader(page, this, "SMV CUSTOMER", subtitle);
        message = new TextView(this);
        NativeUi.styleStatus(message);
        message.setVisibility(android.view.View.GONE);
        page.addView(message, params());
        setContentView(scroll);
    }

    private void showHome(String status) {
        base("SMV CUSTOMER");
        heading("Sign in");
        email = field("Email", "name@example.com", false);
        password = field("Password", "Password", true);
        button("Sign in with Email", () -> login());
        button("Sign in with Google", () -> googleLogin());
        button("Forgot Password?", () -> sendPasswordReset());
        registrationCard("Register", () -> showCustomerForm());
        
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
        experience = field("Experience in Years", "0", false);
        bio = field("Professional Bio", "Describe your experience", false);
        languages = field("Languages", "Tamil, English", false);
        callRate = field("Live Call rate ₹/minute (1–30)", "5", false);
        chatRate = field("Live Chat rate ₹/minute (1–30)", "5", false);
        heading("Payout Details");
        bank = field("Bank name ", "Bank name", false);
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
        button("Submit Astrologer Application", () -> registerAstrologer());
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
            // Reuse the existing Auth identity. The existing server profile
            // endpoints enforce role ownership and return a conflict for another role.
            return post(FIREBASE + "signInWithPassword?key=" + BuildConfig.SMV_FIREBASE_API_KEY, credentials, null);
        }
    }

    private void googleLogin() {
        setMessage("Choose your Google account...");
        GoogleSignIn.start(this, BuildConfig.SMV_GOOGLE_WEB_CLIENT_ID, new GoogleSignIn.Callback() {
            @Override public void onSuccess(String googleIdToken) {
                task("Signing in...", () -> {
                    String postBody = "id_token=" + Uri.encode(googleIdToken) + "&providerId=google.com";
                    JSONObject requestBody = new JSONObject()
                            .put("postBody", postBody)
                            .put("requestUri", "http://localhost")
                            .put("returnSecureToken", true)
                            .put("returnIdpCredential", true);
                    JSONObject auth;
                    try {
                        auth = post(FIREBASE + "signInWithIdp?key=" + BuildConfig.SMV_FIREBASE_API_KEY, requestBody, null);
                    } catch (Exception signInError) {
                        String detail = String.valueOf(signInError.getMessage());
                        boolean needsLink = detail.contains("EMAIL_EXISTS") || detail.contains("FEDERATED_USER_ID_ALREADY_LINKED");
                        String existingEmail = val(email);
                        String existingPassword = val(password);
                        if (!needsLink || existingEmail.isEmpty() || existingPassword.isEmpty()) {
                            if (needsLink) throw new Exception("This email already has an account. Enter its Email and Password, then tap Sign in with Google again to link it.");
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
            @Override public void onError(String message) { setMessage(message); }
        });
    }

    private void login() {
        String e = val(email), p = val(password);
        if (e.isEmpty() || p.isEmpty()) { setMessage("Enter your Email and Password."); return; }
        task("Signing in...", () -> {
            JSONObject auth = post(FIREBASE + "signInWithPassword?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                    new JSONObject().put("email", e).put("password", p).put("returnSecureToken", true), null);
            authorize(auth);
        });
    }

    private void sendPasswordReset() {
        String address = val(email).trim();
        if (address.isEmpty()) {
            setMessage("Enter the Email address associated with your account.");
            return;
        }
        task("Password reset request...", () -> {
            post(FIREBASE + "sendOobCode?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                    new JSONObject().put("requestType", "PASSWORD_RESET").put("email", address), null);
            ui(() -> showHome("Password reset link sent. Check your inbox and spam folder."));
        });
    }

    private void registerCustomer() {
        String e = val(email), p = val(password), n = val(name), m = val(phone);
        if (e.isEmpty() || p.length() < 6 || n.isEmpty() || m.isEmpty()) {
            setMessage("Enter your name, mobile number, Email and a password of at least 6 characters."); return;
        }
        task("Customer account creation...", () -> {
            JSONObject auth = registerOrSignInFirebaseUser(e, p);
            String token = auth.getString("idToken");
            JSONObject profile = post(BACKEND + "/register-customer-profile",
                    new JSONObject().put("name", n).put("phone", m).put("language", "ta"), token);
            if (!profile.optBoolean("ok")) throw new Exception("Customer profile creation failed.");
            try { post(BACKEND + "/auth/send-verification-email", new JSONObject(), token); } catch (Exception ignored) { }
            ui(() -> showHome("Customer registration successful. ID: " + profile.optString("publicId") + ". Verify your Email before signing in."));
        });
    }

    private void registerAstrologer() {
        double exp = num(experience), call = num(callRate), chat = num(chatRate);
        if (val(email).isEmpty() || val(password).length() < 6 || val(name).isEmpty() ||
                val(phone).isEmpty() || val(specialization).isEmpty() || val(bio).isEmpty() ||
                val(languages).isEmpty() || val(bank).isEmpty() || val(account).isEmpty() ||
                val(accountNo).isEmpty() || val(ifsc).isEmpty() || photoData.isEmpty() ||
                exp < 0 || call < 1 || call > 30 || chat < 1 || chat > 30) {
            setMessage("Select a profile photo and set Live Call and Live Chat rates between ₹1 and ₹30 per minute.");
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
            ui(() -> showHome("Astrologer application submitted. ID: " + result.optString("publicId") + ". Your profile is pending Admin approval."));
        });
    }

    private void authorize(JSONObject auth) throws Exception {
        String token = auth.getString("idToken");
        api.adoptAuth(auth, auth.optString("email", val(email)));
        JSONObject result = get(AUTHZ, token);
        if (!result.optBoolean("success") && !result.optBoolean("ok"))
            throw new Exception("Server authorization failed.");
        String role = result.optString("role", "unknown").trim().toLowerCase(java.util.Locale.US);
        if ("customer".equals(role)) openDashboard("customer", token, auth.optString("localId"));
        else if ("astrologer".equals(role))
            throw new Exception("This is an Astrologer account. Use the SMV ASTROLOGER app.");
        else if ("admin".equals(role))
            throw new Exception("This is an Admin account. Use the SMV ADMIN app.");
        else throw new Exception("This account is not authorised for the SMV CUSTOMER app.");
    }

    private void openDashboard(String role, String token, String uid) {
        if (!"customer".equals(role)) {
            logout(" SMV CUSTOMER app   .");
            return;
        }
        sessionRole = role; sessionToken = token; sessionUid = uid;
        api.setRole(role, true);
        ui(() -> {
            leaveDashboards();
            customerDash = new AstroCustomerDashboard(this);
            customerDash.show();
            events.start(new SmvEvents.Listener() {
                @Override public void onEvent(JSONObject event) { routeEvent(event); }
                @Override public void onState(boolean connected) { }
            });
        });
    }

    private void reviewAstrologerApplication(boolean approve) {
        String id = val(adminAstrologerId).trim();
        String reason = val(adminRejectionReason).trim();
        if (id.isEmpty()) {
            setMessage("Enter the Astrologer profile ID.");
            return;
        }
        if (!approve && reason.isEmpty()) {
            setMessage("Enter a rejection reason.");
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
            setMessage("Enter a valid appointment ID.");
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
        base("Customer Dashboard • ");
        heading("Customer Dashboard");

        dashboardSection("01", "Bookings & Consultations   ",
                " ,      .");
        dashboardAction("My Appointments ", "Scheduled and completed appointments", "/customer/appointments");
        dashboardAction("My Consultations ", "Your submitted questions and astrologer answers", "/customer/consultations");
        dashboardAction("Private Consultations  ", "Private question and answer status", "/customer/private-consultations");
        dashboardAction("Live Bookings  ", "Your live call and chat booking requests", "/live/bookings/mine");
        dashboardAction("Pending Live Requests   ", "Requests that still need an update", "/live/bookings/pending");

        dashboardSection("02", "Wallet & Payments   ",
                " ,     Recharge Offers.");
        dashboardAction("My Wallet ", "Current wallet balance and account summary", "/wallet");
        dashboardAction("Wallet Transactions  ", "Credits, debits, reservations and refunds", "/wallet/transactions");
        dashboardAction("Recharge Offers", "Available wallet recharge offers", "/wallet/recharge-offers");

        dashboardSection("03", "Reviews & Feedback ",
                "    .");
        dashboardAction("My Reviews ", "Your submitted customer reviews", "/customer/reviews");
        dashboardFooter();
    }

    private void showAstrologerDashboard() {
        base("Astrologer Dashboard • ");
        heading("Astrologer Dashboard");
        heading("Scheduled booking response  ");
        astrologerBookingId = field("Appointment document ID", "Appointments   ID", false);
        button("Accept scheduled booking ", () -> respondToScheduledBooking("accept"));
        button("Reject scheduled booking ", () -> respondToScheduledBooking("reject"));

        dashboardSection("01", "Appointments & Live Bookings ",
                " , Live Call  Live Chat .");
        dashboardAction("Appointments ", "Scheduled appointments and responses", "/astrologer/appointments");
        dashboardAction("Pending Live Requests   ", "Live booking requests awaiting your response", "/live/bookings/pending");
        dashboardAction("My Live Bookings   ", "Accepted and current live bookings", "/live/bookings/mine");

        dashboardSection("02", "Questions & Consultations   ",
                " ,     .");
        dashboardAction("Open Questions  ", "Questions available for astrologer response", "/astrologer/open-questions");
        dashboardAction("Private Consultations  ", "Paid private questions assigned to you", "/astrologer/private-consultations");

        dashboardSection("03", "Earnings & Payouts    ",
                " ,    Withdrawals.");
        dashboardAction("Earnings ", "Earnings history and available payout details", "/astrologer/earnings");

        dashboardSection("04", "Profile & Qualification   ",
                "     approval  .");
        dashboardAction("Qualification & Approval Status  ", "Current astrologer qualification and approval status", "/astrologer/qualification-config");
        dashboardFooter();
    }

    private void showAdminDashboard() {
        base("Admin Dashboard • ");
        heading("Admin Dashboard");
        heading("Astrologer application review   ");
        adminAstrologerId = field("Astrologer profile ID", "Applications   document ID", false);
        adminRejectionReason = field("Rejection reason  ", " ", false);
        button("Approve Astrologer ", () -> reviewAstrologerApplication(true));
        button("Reject Astrologer ", () -> reviewAstrologerApplication(false));

        dashboardSection("01", "Overview & Astrologer Management     ",
                "Customer ,  ,   .");
        dashboardAction("Admin Overview  ", "Platform summary, customers, astrologers and activity", "/admin-data");
        dashboardAction("Astrologers & Applications   ", "Astrologer profiles, approval and registration status", "/admin/astrologers-data");

        dashboardSection("02", "Appointments & Question Management   ",
                ",      .");
        dashboardAction("Appointments ", "Customer and astrologer appointment records", "/admin/appointments");
        dashboardAction("Questions ", "Question queues, review and workflow status", "/admin/questions-data");
        dashboardAction("Private Consultations  ", "Private questions, answers and approval workflow", "/admin/private-consultations-data");

        dashboardSection("03", "Service Settings & Pricing    ",
                " , commission, approval   platform .");
        dashboardAction("Settings & Commission   ", "Current platform settings and commission rules", "/admin/settings-data");

        dashboardSection("04", "Payments & Payouts    ",
                "Withdrawals  Wallet transaction audit .");
        dashboardAction("Withdrawals  ", "Astrologer withdrawal requests and payout status", "/admin/withdrawals-data");
        dashboardAction("Wallet Transaction Audit", "Platform wallet credits, debits and refunds", "/admin/wallet/transactions");

        dashboardSection("05", "Reviews, Content & App Releases ,   App ",
                "Customer feedback, website content  Android app release management.");
        dashboardAction("Customer Reviews  ", "Review moderation and customer feedback", "/admin/reviews-data");
        dashboardAction("Website Content & Media  ", "Published content, blogs and downloadable media", "/admin/content");
        dashboardAction("Android App Release Management", "Current Android app release and upload status", "/admin/android-app");
        dashboardFooter();
    }

    private void dashboardSection(String number, String title, String description) {
        heading(number + " · " + title);
        note(description);
    }

    private void dashboardAction(String title, String endpoint) {
        dashboardAction(title, "Load account data", endpoint);
    }

    private void dashboardAction(String title, String description, String endpoint) {
        card(title, description, () -> loadDashboardData(title, endpoint));
    }

    private void loadDashboardData(String title, String endpoint) {
        if (sessionToken.isEmpty()) { showHome("Please sign in first."); return; }
        task(title + " loading...", () -> {
            JSONObject data = get(BACKEND + endpoint, sessionToken);
            ui(() -> {
                base(sessionRole.toUpperCase() + " Dashboard");
                heading(title);
                dashboardRenderedItems = 0;
                renderDashboardValue(title, data, 0);
                if (dashboardRenderedItems >= 45) note("  .   Refresh .");
                button("Back to Dashboard", () -> {
                    if ("admin".equals(sessionRole)) showAdminDashboard();
                    else if ("customer".equals(sessionRole)) showCustomerDashboard();
                    else showAstrologerDashboard();
                });
                button("Logout", () -> logout());
            });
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
            if (!found && dashboardRenderedItems == 0) note("   . No records found.");
            return;
        }
        if (value instanceof org.json.JSONArray) {
            org.json.JSONArray array = (org.json.JSONArray) value;
            if (array.length() == 0) {
                note("   . No records found.");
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
            if (array.length() > limit) note((array.length() - limit) + "   .");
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

    private void logout() { logout("  ."); }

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
            if (mime == null || !mime.startsWith("image/")) throw new Exception("   .");
            try (InputStream in = getContentResolver().openInputStream(uri); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                if (in == null) throw new Exception("Photo could not be read.");
                byte[] buffer = new byte[8192]; int count;
                while ((count = in.read(buffer)) > 0) {
                    out.write(buffer, 0, count);
                    if (out.size() > 5 * 1024 * 1024) throw new Exception("Photo must be smaller than 5 MB.");
                }
                photoData = "data:" + mime + ";base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                ui(() -> {
                    if (photoStatus != null) photoStatus.setText("✓ Photo selected   ");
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
        if (code < 200 || code >= 300)
            throw new Exception(friendlyHttpError(json, code));
        return json;
    }

    private String friendlyHttpError(JSONObject payload, int httpCode) {
        JSONObject detail = payload.optJSONObject("error");
        String errorCode = detail != null
                ? detail.optString("message", detail.optString("status", ""))
                : payload.optString("code", payload.optString("error", payload.optString("message", "")));
        errorCode = errorCode == null ? "" : errorCode.trim().toUpperCase(java.util.Locale.US);
        switch (errorCode) {
            case "INVALID_LOGIN_CREDENTIALS":
            case "EMAIL_NOT_FOUND":
            case "INVALID_PASSWORD":
            case "INVALID_EMAIL":
                return "Email or password is incorrect. Check your details and try again.";
            case "USER_DISABLED":
                return "This account is disabled. Contact SMV support.";
            case "TOO_MANY_ATTEMPTS_TRY_LATER":
                return "Too many sign-in attempts. Please try again later.";
            case "OPERATION_NOT_ALLOWED":
                return "This sign-in method is not enabled for the account. Contact SMV support.";
            case "EMAIL_EXISTS":
                return "An account with this Email already exists. Sign in using the existing account.";
            case "AUTH_TOKEN_INVALID":
            case "INVALID_ID_TOKEN":
                return "Your sign-in session has expired. Please sign in again.";
            default:
                String messageText = detail == null
                        ? payload.optString("message", payload.optString("error", ""))
                        : detail.optString("message", "");
                if (messageText != null && !messageText.trim().isEmpty()
                        && !messageText.trim().startsWith("{")
                        && !messageText.trim().startsWith("[")) {
                    return messageText.trim();
                }
                return httpCode == 429
                        ? "Too many requests. Please wait a moment and try again."
                        : "Unable to sign in right now. Please check your connection and try again.";
        }
    }

    private void task(String label, Work work) {
        if (activityDestroyed || isFinishing() || isDestroyed()) return;
        setMessage(label);
        try {
            worker.execute(() -> {
                try { work.run(); }
                catch (Exception error) {
                    Log.e("SMVCUSTOMERNative", "Background action failed.", error);
                    String messageText = UserMessages.fromException(error);
                    ui(() -> setMessage(messageText));
                }
            });
        } catch (java.util.concurrent.RejectedExecutionException ignored) {
            // The Activity has already shut down its worker. Ignore late auth callbacks.
        }
    }
    private interface Work { void run() throws Exception; }
    private void ui(Runnable action) {
        if (activityDestroyed || action == null) return;
        runOnUiThread(() -> {
            if (!activityDestroyed && !isFinishing() && !isDestroyed()) {
            try {
                action.run();
            } catch (RuntimeException | LinkageError error) {
                Log.e("SMVCUSTOMERNative", "Native screen initialization failed.", error);
                String safeMessage = "This screen could not be opened. Please tap Refresh Dashboard or reopen the app.";
                try {
                    if (kit != null) kit.say(safeMessage);
                    else setMessage(safeMessage);
                } catch (RuntimeException ignored) {
                    try { setMessage(safeMessage); } catch (RuntimeException ignoredAgain) { }
                }
            }
            }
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
    private void registrationCard(String title, Runnable action) {
        Button view = new Button(this);
        view.setAllCaps(false);
        view.setText(title);
        view.setTextColor(Color.WHITE);
        view.setTextSize(16);
        view.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        view.setGravity(android.view.Gravity.CENTER);
        view.setMinHeight(dp(66));
        view.setPadding(dp(16), dp(14), dp(16), dp(14));
        GradientDrawable background = new GradientDrawable();
        background.setColor(0xFF1769AA);
        background.setCornerRadius(dp(14));
        background.setStroke(dp(2), 0xFFE7D7C4);
        view.setBackground(background);
        view.setElevation(dp(3));
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params();
        lp.topMargin = dp(10);
        page.addView(view, lp);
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
    private void setMessage(String text) { if (message != null) { String value = text == null ? "" : text; message.setText(value); message.setVisibility(value.isEmpty() ? android.view.View.GONE : android.view.View.VISIBLE); } }
    private LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}