package in.smvastroservices.smvastro;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class NativeAstroDashboardActivity extends Activity {
    private static final String HOROSCOPE_PACKAGE = "in.smvastroservices.horoscope";
    private static final String CALENDAR_PACKAGE = "in.smvastroservices.calendar";
    private static final String BACKEND = "https://smvastroservices.onrender.com";
    private static final int PICK_PROFILE_IMAGE = 4107;
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private FirebaseAuth auth;
    private LinearLayout page;
    private EditText imageField;
    private String astrologerPhotoData = "";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        auth = FirebaseAuth.getInstance();
        showHome();
    }

    @Override protected void onDestroy() {
        network.shutdown();
        super.onDestroy();
    }

    private void beginPage(String title, String subtitle) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);
        NativeUi.addHeader(page, this, title, subtitle);
        setContentView(scroll);
    }

    private void showHome() {
        beginPage("SMV ASTRO", "உங்கள் ஜோதிடக் கணக்கீடுகள் • Your astrology workspace");
        addCard(page, "SMV HOROSCOPE",
                "ஜாதகம், கிரக நிலைகள் மற்றும் சட்பலம்\nBirth chart, planetary positions and strengths",
                "ஜாதகம் திறக்க / Open Horoscope", () -> launchNativeProduct(HOROSCOPE_PACKAGE,
                        "in.smvastroservices.horoscope.OPEN_NATIVE_OFFLINE"));
        addCard(page, "SMV CALENDAR", "தினசரி பஞ்சாங்கம் மற்றும் பஞ்சபட்சி\nDaily Panchangam and Pancha Pakshi",
                "நாள்காட்டி திறக்க / Open Calendar", () -> launchNativeProduct(CALENDAR_PACKAGE,
                        "in.smvastroservices.calendar.OPEN_NATIVE_OFFLINE"));

        NativeUi.addGap(page, this, 8);
        addAction("Login", "உள்நுழைய / Login", this::showLogin);
        addAction("Register", "பதிவு செய்ய / Register", this::showRegistrationChoices);
        TextView footer = new TextView(this);
        footer.setText("Customer, Astrologer மற்றும் Admin Dashboard-கள் முகப்பில் காட்டப்படாது.\nRole அனுமதி சரிபார்க்கப்பட்ட பிறகே கணக்கு அணுகல் வழங்கப்படும்.");
        footer.setTextSize(12);
        footer.setTextColor(NativeUi.MUTED);
        footer.setPadding(dp(4), dp(14), dp(4), dp(8));
        page.addView(footer, params());
    }

    private void showLogin() {
        beginPage("Login / உள்நுழைவு", "Firebase Authentication • Secure account access");
        EditText email = field("Email / மின்னஞ்சல்", "name@example.com", 33);
        EditText password = field("Password / கடவுச்சொல்", "Password", 129);
        Button login = button("Login / உள்நுழை");
        login.setOnClickListener(v -> {
            String mail = value(email), pass = value(password);
            if (mail.isEmpty() || pass.isEmpty()) { toast("Email மற்றும் Password உள்ளிடவும்."); return; }
            login.setEnabled(false);
            auth.signInWithEmailAndPassword(mail, pass).addOnCompleteListener(this, task -> {
                if (!task.isSuccessful() || auth.getCurrentUser() == null) {
                    login.setEnabled(true);
                    toast(authMessage(task.getException()));
                    return;
                }
                FirebaseUser user = auth.getCurrentUser();
                user.getIdToken(true).addOnCompleteListener(this, tokenTask -> {
                    if (!tokenTask.isSuccessful() || tokenTask.getResult() == null) {
                        login.setEnabled(true);
                        toast("Firebase token பெற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
                        return;
                    }
                    String token = tokenTask.getResult().getToken();
                    network.execute(() -> {
                        try {
                            JSONObject role = request("GET", "/api/auth/authorization", null, token);
                            String accountRole = role.optBoolean("isAdmin") ? "admin" : role.optString("role", "");
                            if (!"customer".equals(accountRole) && !"astrologer".equals(accountRole) && !"admin".equals(accountRole)) {
                                throw new Exception("இந்த Firebase கணக்கிற்கு SMV ASTRO Role பதிவு செய்யப்படவில்லை.");
                            }
                            runOnUiThread(() -> showLoginSuccess(accountRole, user.getEmail()));
                        } catch (Exception error) {
                            runOnUiThread(() -> {
                                login.setEnabled(true);
                                toast(error.getMessage() == null ? "Role சரிபார்ப்பு தோல்வியடைந்தது." : error.getMessage());
                            });
                        }
                    });
                });
            });
        });
        page.addView(login, paramsWithGap(10));
        addAction("Back", "முகப்பிற்குத் திரும்ப / Back", this::showHome);
    }

    private void showLoginSuccess(String role, String email) {
        beginPage("Login successful", "Firebase account verified • SMV ASTRO");
        TextView status = new TextView(this);
        status.setText("Role: " + role + "\nEmail: " + (email == null ? "" : email) +
                "\n\nஉங்கள் கணக்கு சரிபார்க்கப்பட்டது. Role அடிப்படையிலான Dashboard அடுத்த கட்டத்தில் இணைக்கப்படும்.");
        NativeUi.styleOutput(status);
        page.addView(status, params());
        addAction("Logout", "வெளியேறு / Logout", () -> {
            auth.signOut();
            showHome();
        });
    }

    private void showRegistrationChoices() {
        new AlertDialog.Builder(this)
                .setTitle("Registration / பதிவு வகை")
                .setItems(new String[]{"Customer Registration / வாடிக்கையாளர் பதிவு",
                        "Astrologer Registration / ஜோதிடர் பதிவு"}, (dialog, which) -> {
                    if (which == 0) showCustomerRegistration();
                    else showAstrologerRegistration();
                }).setNegativeButton("Cancel", null).show();
    }

    private void showCustomerRegistration() {
        beginPage("Customer Registration", "வாடிக்கையாளர் கணக்கு உருவாக்கம்");
        EditText name = field("Name / பெயர்", "முழுப் பெயர்", 1);
        EditText email = field("Email / மின்னஞ்சல்", "name@example.com", 33);
        EditText phone = field("Mobile / கைபேசி எண்", "10 இலக்க கைபேசி எண்", 3);
        EditText password = field("Password / கடவுச்சொல்", "குறைந்தது 6 எழுத்துகள்", 129);
        EditText language = field("Language", "ta அல்லது en", 1);
        language.setText("ta");
        Button submit = button("Create Customer Account / பதிவு செய்");
        submit.setOnClickListener(v -> {
            JSONObject profile = new JSONObject();
            try {
                profile.put("name", value(name));
                profile.put("phone", value(phone));
                profile.put("language", value(language).isEmpty() ? "ta" : value(language));
            } catch (Exception ignored) {}
            registerAccount(email, password, profile, "/register-customer-profile", submit, "customer");
        });
        page.addView(submit, paramsWithGap(12));
        addAction("Back", "முகப்பிற்குத் திரும்ப / Back", this::showHome);
    }

    private void showAstrologerRegistration() {
        astrologerPhotoData = "";
        beginPage("Astrologer Registration", "ஜோதிடர் விண்ணப்பம் • Admin approval required");
        EditText name = field("Name / பெயர்", "முழுப் பெயர்", 1);
        EditText email = field("Email / மின்னஞ்சல்", "name@example.com", 33);
        EditText mobile = field("Mobile / கைபேசி", "கைபேசி எண்", 3);
        EditText password = field("Password / கடவுச்சொல்", "குறைந்தது 6 எழுத்துகள்", 129);
        EditText specialization = field("Specialization / நிபுணத்துவம்", "உதா: ஜோதிடம்", 1);
        EditText experience = field("Experience (years) / அனுபவம்", "ஆண்டுகள்", 2);
        EditText bio = multiField("Bio / அறிமுகம்", "உங்கள் அனுபவம் மற்றும் சேவைகள்");
        EditText languages = field("Languages / மொழிகள்", "தமிழ், English", 1);
        EditText bank = field("Bank Name / வங்கி", "வங்கி பெயர்", 1);
        EditText accountName = field("Account Name / கணக்கு பெயர்", "கணக்கு வைத்திருப்பவர்", 1);
        EditText accountNumber = field("Account Number / கணக்கு எண்", "வங்கி கணக்கு எண்", 2);
        EditText ifsc = field("IFSC", "IFSC code", 1);
        EditText upi = field("UPI (optional)", "name@upi", 1);
        Button choosePhoto = button("Choose Profile Photo / புகைப்படம் தேர்வு");
        TextView photoStatus = new TextView(this);
        photoStatus.setText("புகைப்படம் தேர்வு செய்யப்படவில்லை");
        photoStatus.setTextColor(NativeUi.MUTED);
        page.addView(choosePhoto, paramsWithGap(8));
        page.addView(photoStatus, params());
        choosePhoto.setOnClickListener(v -> {
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
            pick.setType("image/*");
            startActivityForResult(Intent.createChooser(pick, "Profile photo"), PICK_PROFILE_IMAGE);
        });
        Button submit = button("Submit Astrologer Application / விண்ணப்பிக்க");
        submit.setOnClickListener(v -> {
            JSONObject profile = new JSONObject();
            try {
                profile.put("name", value(name));
                profile.put("mobile", value(mobile));
                profile.put("specialization", value(specialization));
                profile.put("experience", value(experience).isEmpty() ? 0 : Integer.parseInt(value(experience)));
                profile.put("bio", value(bio));
                profile.put("languages", value(languages));
                profile.put("bankName", value(bank));
                profile.put("accountName", value(accountName));
                profile.put("accountNumber", value(accountNumber));
                profile.put("ifsc", value(ifsc));
                profile.put("upi", value(upi));
                profile.put("photoData", astrologerPhotoData);
                profile.put("language", "ta");
            } catch (Exception error) { toast("அனுபவ ஆண்டுகளை சரியாக உள்ளிடவும்."); return; }
            if (astrologerPhotoData.isEmpty()) { toast("புகைப்படத்தைத் தேர்வு செய்யவும்."); return; }
            registerAccount(email, password, profile, "/register-astrologer-profile", submit, "astrologer");
        });
        page.addView(submit, paramsWithGap(12));
        addAction("Back", "முகப்பிற்குத் திரும்ப / Back", this::showHome);
    }

    private void registerAccount(EditText email, EditText password, JSONObject profile, String endpoint,
                                 Button submit, String role) {
        String mail = value(email), pass = value(password);
        if (mail.isEmpty() || pass.length() < 6) { toast("சரியான Email மற்றும் குறைந்தது 6 எழுத்துகள் கொண்ட Password தேவை."); return; }
        if (valueFrom(profile, role.equals("customer") ? "name" : "name").isEmpty()) { toast("பெயர் உள்ளிடவும்."); return; }
        submit.setEnabled(false);
        auth.createUserWithEmailAndPassword(mail, pass).addOnCompleteListener(this, createTask -> {
            if (!createTask.isSuccessful() || auth.getCurrentUser() == null) {
                submit.setEnabled(true);
                toast(authMessage(createTask.getException()));
                return;
            }
            FirebaseUser user = auth.getCurrentUser();
            user.getIdToken(true).addOnCompleteListener(this, tokenTask -> {
                if (!tokenTask.isSuccessful() || tokenTask.getResult() == null) {
                    submit.setEnabled(true);
                    toast("Firebase token பெற முடியவில்லை.");
                    return;
                }
                String token = tokenTask.getResult().getToken();
                network.execute(() -> {
                    try {
                        JSONObject result = request("POST", endpoint, profile, token);
                        user.sendEmailVerification();
                        String publicId = result.optString("publicId", "");
                        runOnUiThread(() -> {
                            submit.setEnabled(true);
                            auth.signOut();
                            beginPage("Registration submitted", "Firebase + SMV ASTRO profile");
                            TextView status = new TextView(this);
                            status.setText((role.equals("customer") ? "Customer" : "Astrologer") +
                                    " பதிவு வெற்றிகரமாக சமர்ப்பிக்கப்பட்டது.\nSMV ID: " + publicId +
                                    (role.equals("astrologer") ? "\nAdmin ஒப்புதலுக்குப் பிறகு Astrologer கணக்கு செயல்படும்." : "") +
                                    "\nEmail verification link அனுப்பப்பட்டுள்ளது. மின்னஞ்சலைச் சரிபார்த்து Login செய்யவும்.");
                            NativeUi.styleOutput(status);
                            page.addView(status, params());
                            addAction("Login", "Login செய்ய / Continue", this::showLogin);
                            addAction("Home", "முகப்பிற்குத் திரும்ப / Home", this::showHome);
                        });
                    } catch (Exception error) {
                        runOnUiThread(() -> {
                            submit.setEnabled(true);
                            toast(error.getMessage() == null ? "பதிவு தோல்வியடைந்தது." : error.getMessage());
                        });
                    }
                });
            });
        });
    }

    private String valueFrom(JSONObject object, String key) { return object.optString(key, "").trim(); }

    private JSONObject request(String method, String path, JSONObject body, String token) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(BACKEND + path).openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(20000);
        connection.setRequestProperty("Accept", "application/json");
        connection.setRequestProperty("Authorization", "Bearer " + token);
        if (body != null) {
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
            connection.getOutputStream().write(bytes);
        }
        int status = connection.getResponseCode();
        InputStream stream = status >= 200 && status < 300 ? connection.getInputStream() : connection.getErrorStream();
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        if (stream != null) {
            byte[] buffer = new byte[4096]; int count;
            while ((count = stream.read(buffer)) != -1) output.write(buffer, 0, count);
            stream.close();
        }
        connection.disconnect();
        JSONObject response = new JSONObject(output.toString(StandardCharsets.UTF_8.name()));
        if (status < 200 || status >= 300 || !(response.optBoolean("ok") || response.optBoolean("success"))) {
            throw new Exception(response.optString("error", response.optString("code", "Server request failed (" + status + ")")));
        }
        return response;
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_PROFILE_IMAGE || resultCode != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try (InputStream input = getContentResolver().openInputStream(uri)) {
            Bitmap bitmap = BitmapFactory.decodeStream(input);
            if (bitmap == null) throw new Exception("படத்தை வாசிக்க முடியவில்லை.");
            int max = 700;
            float scale = Math.min(1f, max / (float) Math.max(bitmap.getWidth(), bitmap.getHeight()));
            Bitmap resized = Bitmap.createScaledBitmap(bitmap, Math.max(1, (int)(bitmap.getWidth() * scale)),
                    Math.max(1, (int)(bitmap.getHeight() * scale)), true);
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            resized.compress(Bitmap.CompressFormat.JPEG, 72, bytes);
            astrologerPhotoData = "data:image/jpeg;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
            toast("புகைப்படம் தேர்வு செய்யப்பட்டது.");
            if (resized != bitmap) resized.recycle();
            bitmap.recycle();
        } catch (Exception error) { toast("புகைப்படத்தைப் பயன்படுத்த முடியவில்லை."); }
    }

    private EditText field(String label, String hint, int inputType) {
        TextView caption = new TextView(this);
        caption.setText(label); NativeUi.styleLabel(caption); page.addView(caption, params());
        EditText edit = new EditText(this); NativeUi.styleField(edit);
        edit.setHint(hint); edit.setInputType(inputType);
        page.addView(edit, paramsWithGap(3)); return edit;
    }

    private EditText multiField(String label, String hint) {
        EditText edit = field(label, hint, 1);
        edit.setSingleLine(false); edit.setMinLines(3); edit.setGravity(android.view.Gravity.TOP);
        return edit;
    }

    private void addAction(String label, String text, Runnable action) {
        Button button = button(text);
        button.setContentDescription(label);
        button.setOnClickListener(v -> action.run());
        page.addView(button, paramsWithGap(10));
    }

    private Button button(String text) {
        Button button = new Button(this); button.setText(text); NativeUi.styleButton(button); return button;
    }

    private void addCard(LinearLayout parent, String heading, String detail, String action, Runnable click) {
        TextView title = new TextView(this); title.setText(heading); NativeUi.styleCard(title);
        title.setTextSize(17); title.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        LinearLayout.LayoutParams titleParams = params(); titleParams.bottomMargin = dp(7); parent.addView(title, titleParams);
        TextView description = new TextView(this); description.setText(detail); NativeUi.styleCard(description);
        description.setTextSize(14); LinearLayout.LayoutParams detailParams = params(); detailParams.bottomMargin = dp(9);
        parent.addView(description, detailParams);
        Button button = button(action); button.setOnClickListener(view -> click.run());
        parent.addView(button, paramsWithGap(18));
    }

    private void launchNativeProduct(String packageName, String action) {
        Intent nativeScreen = new Intent(action).setPackage(packageName);
        if (nativeScreen.resolveActivity(getPackageManager()) != null) {
            try { startActivity(nativeScreen); return; }
            catch (RuntimeException launchError) { toast("Native App திறக்க முடியவில்லை."); return; }
        }
        toast("தொடர்புடைய SMV App-ஐ முதலில் நிறுவவும்.");
    }

    private JSONObject emptyObject() { return new JSONObject(); }
    private String value(EditText field) { return field.getText().toString().trim(); }
    private void toast(String message) { Toast.makeText(this, message, Toast.LENGTH_LONG).show(); }
    private String authMessage(Exception error) {
        String message = error == null ? "" : error.getMessage();
        if (message == null) return "Firebase Authentication தோல்வியடைந்தது.";
        if (message.contains("password")) return "Password தவறாக உள்ளது அல்லது குறைந்தது 6 எழுத்துகள் தேவை.";
        if (message.contains("already in use")) return "இந்த Email ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது. Login செய்யவும்.";
        if (message.contains("badly formatted")) return "Email முகவரி சரியாக இல்லை.";
        return "Firebase Authentication: " + message;
    }
    private LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
    private LinearLayout.LayoutParams paramsWithGap(int top) {
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(top); return lp;
    }
    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}
