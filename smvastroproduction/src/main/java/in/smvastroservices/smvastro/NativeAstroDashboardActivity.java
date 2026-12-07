package in.smvastroservices.smvastro;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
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
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * SMV ASTRO standalone native home and account UI.
 * This screen deliberately has no dependency on SMV HOROSCOPE or SMV CALENDAR.
 * Authentication/backend actions are kept separate from this visual first phase.
 */
public final class NativeAstroDashboardActivity extends Activity {
    private static final int WHITE = Color.WHITE;
    private LinearLayout page;
    private EditText loginEmail;
    private EditText loginPassword;
    private LinearLayout registrationHost;
    private static final String BACKEND = "https://smvastroservices.onrender.com";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(NativeUi.NAVY);
        getWindow().setNavigationBarColor(NativeUi.CREAM);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        ScrollView scroll = new ScrollView(this);
        NativeUi.styleScroll(scroll);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);

        addHero();
        addAccountSection();
        addFooter();
        setContentView(scroll);
    }

    private void addHero() {
        LinearLayout hero = new LinearLayout(this);
        hero.setOrientation(LinearLayout.VERTICAL);
        hero.setPadding(dp(22), dp(24), dp(22), dp(24));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{NativeUi.NAVY, Color.rgb(35, 58, 101), Color.rgb(17, 89, 105)});
        bg.setCornerRadius(dp(26));
        hero.setBackground(bg);
        hero.setElevation(dp(4));

        TextView brand = NativeUi.text(this, "✦  SMV ASTRO SERVICES", 12, NativeUi.GOLD, true);
        brand.setLetterSpacing(0.12f);
        hero.addView(brand);

        TextView title = NativeUi.text(this, "வணக்கம்! Welcome", 27, WHITE, true);
        title.setPadding(0, dp(14), 0, dp(5));
        hero.addView(title);

        TextView subtitle = NativeUi.text(this,
                "உங்கள் ஜோதிட ஆலோசனை மற்றும் சேவைகளுக்கான ஒரே தளம்",
                15, Color.rgb(245, 238, 222), true);
        subtitle.setPadding(0, 0, 0, dp(5));
        hero.addView(subtitle);

        TextView english = NativeUi.text(this,
                "Your trusted space for astrology guidance and consultations",
                12.5f, Color.rgb(214, 222, 240), false);
        hero.addView(english);

        TextView ornament = NativeUi.text(this, "✧  ✦  ✧", 20, NativeUi.GOLD, true);
        ornament.setGravity(Gravity.END);
        ornament.setPadding(0, dp(14), 0, 0);
        hero.addView(ornament);
        page.addView(hero, NativeUi.matchWrap(this, 18));
    }

    private void addAccountSection() {
        addSectionHeading("கணக்கு அணுகல்", "Account access");
        LinearLayout card = newCard();
        NativeUi.addCardTitle(card, "Login", "ஏற்கெனவே கணக்கு உள்ளவர்கள் / Existing members");
        loginEmail = addField(card, "Email address / மின்னஞ்சல்", "உங்கள் மின்னஞ்சல்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        loginPassword = addField(card, "Password / கடவுச்சொல்", "கடவுச்சொல்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        Button loginButton = primaryButton("உள்நுழைய / Login");
        card.addView(loginButton, NativeUi.matchWrap(this, 7));
        loginButton.setOnClickListener(v -> loginButton.setEnabled(false));
        loginButton.setOnClickListener(v -> signIn(loginButton));
        Button registerButton = ghostButton("பதிவு செய்ய / Register");
        card.addView(registerButton, NativeUi.matchWrap(this, 0));
        registerButton.setOnClickListener(v -> showRegistrationChoices());
        NativeUi.addCard(page, card);
        registrationHost = new LinearLayout(this);
        registrationHost.setOrientation(LinearLayout.VERTICAL);
        page.addView(registrationHost, NativeUi.matchWrap(this, 0));
    }

    private void signIn(Button button) {
        String email = loginEmail.getText().toString().trim();
        String password = loginPassword.getText().toString();
        if (email.isEmpty() || password.isEmpty()) {
            Toast.makeText(this, "Email மற்றும் Password உள்ளிடவும்.", Toast.LENGTH_LONG).show();
            return;
        }
        button.setEnabled(false);
        FirebaseAuth.getInstance().signInWithEmailAndPassword(email, password)
            .addOnCompleteListener(this, task -> {
                button.setEnabled(true);
                if (!task.isSuccessful() || task.getResult() == null) {
                    Toast.makeText(this, "Login தோல்வியடைந்தது: " +
                        (task.getException() == null ? "மீண்டும் முயற்சிக்கவும்." : task.getException().getLocalizedMessage()),
                        Toast.LENGTH_LONG).show();
                    return;
                }
                FirebaseUser user = task.getResult().getUser();
                if (user == null) {
                    Toast.makeText(this, "Firebase account கிடைக்கவில்லை.", Toast.LENGTH_LONG).show();
                    return;
                }
                user.getIdToken(false).addOnCompleteListener(tokenTask -> {
                    if (!tokenTask.isSuccessful() || tokenTask.getResult() == null) {
                        Toast.makeText(this, "Account token சரிபார்க்க முடியவில்லை.", Toast.LENGTH_LONG).show();
                        return;
                    }
                    new Thread(() -> {
                        String role = fetchAccountRole(tokenTask.getResult().getToken());
                        runOnUiThread(() -> {
                            if (role == null) {
                                Toast.makeText(this, "SMV ASTRO Role சரிபார்க்க முடியவில்லை. இணைய இணைப்பைச் சரிபார்க்கவும்.", Toast.LENGTH_LONG).show();
                            } else {
                                Toast.makeText(this, "Firebase Login வெற்றி. Account Role: " + role, Toast.LENGTH_LONG).show();
                            }
                        });
                    }).start();
                });
            });
    }

    private String fetchAccountRole(String token) {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(BACKEND + "/account/role").openConnection();
            connection.setRequestMethod("GET");
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(15000);
            connection.setRequestProperty("Authorization", "Bearer " + token);
            connection.setRequestProperty("Accept", "application/json");
            int status = connection.getResponseCode();
            InputStream stream = status >= 200 && status < 300 ? connection.getInputStream() : connection.getErrorStream();
            StringBuilder body = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) body.append(line);
            }
            if (status < 200 || status >= 300) return null;
            JSONObject result = new JSONObject(body.toString());
            if (!result.optBoolean("success", false)) return null;
            String role = result.optString("role", "");
            return ("customer".equals(role) || "astrologer".equals(role) || "admin".equals(role)) ? role : null;
        } catch (Exception error) {
            return null;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private void showRegistrationChoices() {
        new AlertDialog.Builder(this)
            .setTitle("Register / பதிவு செய்ய")
            .setItems(new String[]{"Customer Registration", "Astrologer Registration"}, (dialog, which) ->
                showRegistrationForm(which == 0))
            .setNegativeButton("Cancel", null)
            .show();
    }

    private void showRegistrationForm(boolean customer) {
        registrationHost.removeAllViews();
        LinearLayout form = newCard();
        NativeUi.addCardTitle(form, customer ? "Customer Registration" : "Astrologer Registration",
            customer ? "புதிய வாடிக்கையாளர் கணக்கு" : "ஜோதிடராகப் பதிவு செய்யுங்கள்");
        EditText name = addField(form, "Full name / முழுப் பெயர்", "உங்கள் பெயர்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        EditText email = addField(form, "Email address / மின்னஞ்சல்", "மின்னஞ்சல்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText phone = addField(form, "Mobile number / கைபேசி எண்", "கைபேசி எண்", InputType.TYPE_CLASS_PHONE);
        EditText specialization = null;
        EditText experience = null;
        if (!customer) {
            specialization = addField(form, "Specialization / ஜோதிடப் பிரிவு", "ஜாதகம், பிரசன்னம்...", InputType.TYPE_CLASS_TEXT);
            experience = addField(form, "Experience / அனுபவம்", "அனுபவ ஆண்டுகள்", InputType.TYPE_CLASS_NUMBER);
            addField(form, "Professional details / தொழில்முறை விவரம்", "உங்கள் ஜோதிட அனுபவம் மற்றும் சேவைகள்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
            TextView approval = NativeUi.text(this, "Astrologer பதிவு Admin ஒப்புதலுக்குப் பிறகே செயல்படுத்தப்படும்.", 12.5f, NativeUi.GOLD_DARK, true);
            approval.setPadding(0, dp(8), 0, dp(8));
            form.addView(approval);
        }
        EditText password = addField(form, "Create password / கடவுச்சொல்", "குறைந்தது 6 எழுத்துகள்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        Button submit = primaryButton(customer ? "Customer Register" : "Astrologer Register");
        form.addView(submit, NativeUi.matchWrap(this, 8));
        Button back = ghostButton("Back");
        form.addView(back, NativeUi.matchWrap(this, 0));
        back.setOnClickListener(v -> registrationHost.removeAllViews());
        submit.setOnClickListener(v -> {
            String n = name.getText().toString().trim();
            String e = email.getText().toString().trim();
            String p = phone.getText().toString().trim();
            String pw = password.getText().toString();
            if (n.isEmpty() || e.isEmpty() || p.isEmpty() || pw.length() < 6) {
                Toast.makeText(this, "அனைத்து விவரங்களையும் சரியாக உள்ளிடவும். Password குறைந்தது 6 எழுத்துகள்.", Toast.LENGTH_LONG).show();
                return;
            }
            if (!customer) {
                Toast.makeText(this, "Astrologer profile-க்கு கூடுதல் ஆவணங்கள் மற்றும் payout விவரங்கள் backend விதிப்படி தேவை. இந்தப் படிவத்தின் Firebase profile submission அடுத்த கட்டத்தில் இணைக்கப்படும்.", Toast.LENGTH_LONG).show();
                return;
            }
            submit.setEnabled(false);
            FirebaseAuth.getInstance().createUserWithEmailAndPassword(e, pw)
                .addOnCompleteListener(this, task -> {
                    if (!task.isSuccessful() || task.getResult() == null || task.getResult().getUser() == null) {
                        submit.setEnabled(true);
                        Toast.makeText(this, "Firebase Registration தோல்வியடைந்தது: " +
                            (task.getException() == null ? "மீண்டும் முயற்சிக்கவும்." : task.getException().getLocalizedMessage()),
                            Toast.LENGTH_LONG).show();
                        return;
                    }
                    FirebaseUser created = task.getResult().getUser();
                    created.updateProfile(new com.google.firebase.auth.UserProfileChangeRequest.Builder().setDisplayName(n).build())
                        .addOnCompleteListener(profileTask -> created.getIdToken(true).addOnCompleteListener(tokenTask -> {
                            if (!tokenTask.isSuccessful() || tokenTask.getResult() == null) {
                                submit.setEnabled(true);
                                Toast.makeText(this, "Firebase token பெற முடியவில்லை.", Toast.LENGTH_LONG).show();
                                return;
                            }
                            new Thread(() -> {
                                boolean saved = createCustomerProfile(tokenTask.getResult().getToken(), n, p);
                                runOnUiThread(() -> {
                                    if (!saved) {
                                        created.delete();
                                        submit.setEnabled(true);
                                        Toast.makeText(this, "Customer profile சேமிக்கப்படவில்லை. மீண்டும் முயற்சிக்கவும்.", Toast.LENGTH_LONG).show();
                                        return;
                                    }
                                    created.sendEmailVerification().addOnCompleteListener(verifyTask -> {
                                        FirebaseAuth.getInstance().signOut();
                                        submit.setEnabled(true);
                                        registrationHost.removeAllViews();
                                        Toast.makeText(this, "Customer பதிவு முடிந்தது. Email verification செய்து Login செய்யவும்.", Toast.LENGTH_LONG).show();
                                    });
                                });
                            }).start();
                        }));
                });
        });
        registrationHost.addView(form);
        form.setFocusableInTouchMode(true);
        form.requestFocus();
    }

    private boolean createCustomerProfile(String token, String name, String phone) {
        HttpURLConnection connection = null;
        try {
            JSONObject payload = new JSONObject();
            payload.put("name", name);
            payload.put("phone", phone);
            payload.put("language", "en");
            connection = (HttpURLConnection) new URL(BACKEND + "/register-customer-profile").openConnection();
            connection.setRequestMethod("POST");
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(20000);
            connection.setDoOutput(true);
            connection.setRequestProperty("Authorization", "Bearer " + token);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            connection.setRequestProperty("Accept", "application/json");
            try (OutputStream out = connection.getOutputStream()) {
                out.write(payload.toString().getBytes(StandardCharsets.UTF_8));
            }
            int status = connection.getResponseCode();
            return status >= 200 && status < 300;
        } catch (Exception error) {
            return false;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private void addDashboardSection() {
        addSectionHeading("மூன்று Dashboard பிரிவுகள்", "Three role-based dashboards");
        addRoleCard("♙", "Customer Dashboard",
                "ஜோதிடர்களைப் பார்வையிடுதல், ஆலோசனை கோருதல், பதில்கள் மற்றும் கணக்கு விவரங்கள்.",
                "Browse astrologers, request consultations and view answers.");
        addRoleCard("✦", "Astrologer Dashboard",
                "கேள்விகளைப் பார்வையிடுதல், பதிலளித்தல் மற்றும் உங்கள் ஜோதிடர் சுயவிவரத்தை நிர்வகித்தல்.",
                "View questions, submit answers and manage your astrologer profile.");
        addRoleCard("◆", "Admin Dashboard",
                "Astrologer approval, கேள்வி மற்றும் பதில் ஒப்புதல், நிர்வாகக் கட்டுப்பாடுகள்.",
                "Manage astrologer, question and answer approvals.");
        TextView access = NativeUi.text(this,
                "பாதுகாப்பு: Login செய்த கணக்கின் Role மற்றும் அனுமதிகள் சரிபார்க்கப்பட்ட பிறகே அதற்குரிய Dashboard திறக்கும்.",
                12, NativeUi.MUTED, false);
        access.setPadding(dp(4), dp(2), dp(4), dp(12));
        page.addView(access, NativeUi.matchWrap(this, 0));
    }

    private void addRoleCard(String icon, String title, String tamil, String english) {
        LinearLayout card = newCard();
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        TextView symbol = NativeUi.text(this, icon, 23, NativeUi.GOLD_DARK, true);
        symbol.setGravity(Gravity.CENTER);
        symbol.setBackground(NativeUi.shape(this, NativeUi.GOLD_SOFT, Color.TRANSPARENT, 16));
        row.addView(symbol, new LinearLayout.LayoutParams(dp(52), dp(52)));

        LinearLayout labels = new LinearLayout(this);
        labels.setOrientation(LinearLayout.VERTICAL);
        labels.setPadding(dp(13), 0, 0, 0);
        labels.addView(NativeUi.text(this, title, 17, NativeUi.INK, true));
        TextView state = NativeUi.chip(this, "ROLE-BASED ACCESS", NativeUi.NAVY_SOFT, NativeUi.SLATE_SOFT);
        LinearLayout.LayoutParams chipLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        chipLp.topMargin = dp(5);
        labels.addView(state, chipLp);
        row.addView(labels, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        card.addView(row);

        TextView ta = NativeUi.text(this, tamil, 13.5f, NativeUi.INK, true);
        ta.setPadding(0, dp(13), 0, dp(4));
        card.addView(ta);
        card.addView(NativeUi.text(this, english, 12.5f, NativeUi.MUTED, false));
        NativeUi.addCard(page, card);
    }

    private void addSectionHeading(String tamil, String english) {
        TextView heading = NativeUi.text(this, tamil, 19, NativeUi.NAVY, true);
        heading.setPadding(dp(3), dp(7), dp(3), dp(2));
        page.addView(heading, NativeUi.matchWrap(this, 1));
        TextView sub = NativeUi.text(this, english, 12.5f, NativeUi.MUTED, false);
        sub.setPadding(dp(4), 0, dp(4), dp(9));
        page.addView(sub, NativeUi.matchWrap(this, 0));
    }

    private LinearLayout newCard() {
        return NativeUi.newCard(this);
    }

    private EditText addField(LinearLayout card, String label, String hint, int inputType) {
        TextView caption = NativeUi.text(this, label, 12.5f, NativeUi.INK, true);
        caption.setPadding(dp(2), dp(9), 0, dp(4));
        card.addView(caption);
        EditText field = new EditText(this);
        NativeUi.styleField(field);
        field.setHint(hint);
        field.setInputType(inputType);
        card.addView(field, NativeUi.matchWrap(this, 2));
        return field;
    }

    private Button primaryButton(String label) {
        Button button = new Button(this);
        button.setText(label);
        NativeUi.styleButton(button);
        return button;
    }

    private Button ghostButton(String label) {
        Button button = new Button(this);
        button.setText(label);
        NativeUi.styleGhostButton(button);
        return button;
    }

    private void showBackendNotice(String action) {
        new AlertDialog.Builder(this)
                .setTitle(action)
                .setMessage("இந்தக் கட்டத்தில் Native UI வடிவமைப்பு அமைக்கப்படுகிறது. Firebase Authentication மற்றும் ஏற்கெனவே உள்ள பதிவு/Role சரிபார்ப்பு இணைப்பை அடுத்த கட்டத்தில் இணைத்து சோதித்த பிறகே இந்தச் செயல் செயல்படுத்தப்படும்.")
                .setPositiveButton("சரி", (dialog, which) -> dialog.dismiss())
                .show();
    }

    private void addFooter() {
        View divider = new View(this);
        divider.setBackgroundColor(NativeUi.LINE);
        page.addView(divider, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(1)));
        TextView footer = NativeUi.text(this,
                "SMV ASTRO SERVICES  •  Secure account access",
                11.5f, NativeUi.MUTED, true);
        footer.setGravity(Gravity.CENTER);
        footer.setPadding(0, dp(16), 0, dp(10));
        page.addView(footer, NativeUi.matchWrap(this, 0));
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
