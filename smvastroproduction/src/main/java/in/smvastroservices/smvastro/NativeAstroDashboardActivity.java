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

/**
 * SMV ASTRO standalone native home and account UI.
 * This screen deliberately has no dependency on SMV HOROSCOPE or SMV CALENDAR.
 * Authentication/backend actions are kept separate from this visual first phase.
 */
public final class NativeAstroDashboardActivity extends Activity {
    private static final int WHITE = Color.WHITE;
    private LinearLayout page;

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
        addDashboardSection();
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
        LinearLayout login = newCard();
        NativeUi.addCardTitle(login, "Login", "ஏற்கெனவே கணக்கு உள்ளவர்கள் / Existing members");
        EditText email = addField(login, "Email address / மின்னஞ்சல்", "உங்கள் மின்னஞ்சல்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText password = addField(login, "Password / கடவுச்சொல்", "கடவுச்சொல்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        Button loginButton = primaryButton("உள்நுழைய / Login");
        login.addView(loginButton, NativeUi.matchWrap(this, 7));
        loginButton.setOnClickListener(v -> showBackendNotice("Login"));
        Button googleButton = ghostButton("Continue with Google");
        login.addView(googleButton, NativeUi.matchWrap(this, 0));
        googleButton.setOnClickListener(v -> showBackendNotice("Google Sign-In"));
        NativeUi.addCard(page, login);

        LinearLayout customer = newCard();
        NativeUi.addCardTitle(customer, "Customer Registration", "புதிய வாடிக்கையாளர் கணக்கு");
        addField(customer, "Full name / முழுப் பெயர்", "உங்கள் பெயர்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        addField(customer, "Email address / மின்னஞ்சல்", "உங்கள் மின்னஞ்சல்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        addField(customer, "Mobile number / கைபேசி எண்", "10 இலக்க கைபேசி எண்", InputType.TYPE_CLASS_PHONE);
        addField(customer, "Create password / கடவுச்சொல்", "புதிய கடவுச்சொல்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        Button customerButton = primaryButton("Customer கணக்கை உருவாக்கு / Register");
        customer.addView(customerButton, NativeUi.matchWrap(this, 0));
        customerButton.setOnClickListener(v -> showBackendNotice("Customer Registration"));
        NativeUi.addCard(page, customer);

        LinearLayout astrologer = newCard();
        NativeUi.addCardTitle(astrologer, "Astrologer Registration", "ஜோதிடராகப் பதிவு செய்யுங்கள்");
        addField(astrologer, "Full name / முழுப் பெயர்", "ஜோதிடரின் பெயர்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        addField(astrologer, "Email address / மின்னஞ்சல்", "மின்னஞ்சல்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        addField(astrologer, "Mobile number / கைபேசி எண்", "கைபேசி எண்", InputType.TYPE_CLASS_PHONE);
        addField(astrologer, "Specialization / ஜோதிடப் பிரிவு", "எ.கா. ஜாதகம், பிரசன்னம்", InputType.TYPE_CLASS_TEXT);
        addField(astrologer, "Experience / அனுபவம்", "அனுபவ ஆண்டுகள்", InputType.TYPE_CLASS_NUMBER);
        addField(astrologer, "Languages / மொழிகள்", "தமிழ், English...", InputType.TYPE_CLASS_TEXT);
        addField(astrologer, "Create password / கடவுச்சொல்", "புதிய கடவுச்சொல்", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        TextView approval = NativeUi.text(this,
                "குறிப்பு: Astrologer கணக்கு, Admin ஒப்புதல் கிடைத்த பிறகே செயல்படும்.\nAstrologer access is enabled only after Admin approval.",
                12.5f, NativeUi.GOLD_DARK, true);
        approval.setPadding(dp(2), dp(10), dp(2), dp(12));
        astrologer.addView(approval);
        Button astrologerButton = primaryButton("Astrologer ஆகப் பதிவு செய் / Apply");
        astrologer.addView(astrologerButton, NativeUi.matchWrap(this, 0));
        astrologerButton.setOnClickListener(v -> showBackendNotice("Astrologer Registration"));
        NativeUi.addCard(page, astrologer);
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
