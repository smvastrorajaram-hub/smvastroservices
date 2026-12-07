package in.smvastroservices.smvastro;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

public final class NativeAstroDashboardActivity extends Activity {
    private static final String HOROSCOPE_PACKAGE = "in.smvastroservices.horoscope";
    private static final String CALENDAR_PACKAGE = "in.smvastroservices.calendar";
    private TextView horoscopeState;
    private TextView calendarState;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        NativeUi.styleScroll(scroll);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);

        NativeUi.addHeader(page, this, "SMV ASTRO", "உங்கள் ஜோதிடக் கணக்கீடுகள் • Your astrology workspace");
        horoscopeState = addFeature(page, "ஜா", "SMV HOROSCOPE",
                "ஜாதகம், கிரக நிலைகள் மற்றும் சட்பலம்",
                "Birth chart, planetary positions and strengths",
                "ஜாதகம் திறக்க / Open Horoscope", () -> launchNativeProduct(HOROSCOPE_PACKAGE,
                        "in.smvastroservices.horoscope.OPEN_NATIVE_OFFLINE"));
        calendarState = addFeature(page, "பஞ்", "SMV CALENDAR",
                "தினசரி பஞ்சாங்கம் மற்றும் பஞ்சபட்சி",
                "Daily Panchangam and Pancha Pakshi",
                "நாள்காட்டி திறக்க / Open Calendar", () -> launchNativeProduct(CALENDAR_PACKAGE,
                        "in.smvastroservices.calendar.OPEN_NATIVE_OFFLINE"));

        TextView trust = NativeUi.text(this, "✦  இணையமில்லா • Offline   ✦   Swiss Ephemeris   ✦   600–2999",
                12, NativeUi.GOLD_DARK, true);
        trust.setGravity(Gravity.CENTER);
        trust.setPadding(dp(4), dp(6), dp(4), dp(10));
        page.addView(trust, params());

        TextView footer = new TextView(this);
        footer.setText("இணைய இணைப்பு இல்லாமலும் உள்ளூர் கணக்கீட்டு இயந்திரம் செயல்படும்.\nOffline calculation engines are included on this device.");
        footer.setTextSize(12);
        footer.setTextColor(NativeUi.MUTED);
        footer.setGravity(Gravity.CENTER);
        footer.setLineSpacing(dp(2), 1f);
        footer.setPadding(dp(4), dp(4), dp(4), dp(8));
        page.addView(footer, params());
        setContentView(scroll);
    }

    @Override protected void onResume() {
        super.onResume();
        showState(horoscopeState, isInstalled(HOROSCOPE_PACKAGE));
        showState(calendarState, isInstalled(CALENDAR_PACKAGE));
    }

    private TextView addFeature(LinearLayout page, String glyph, String heading, String tamil, String english,
                                String action, Runnable click) {
        LinearLayout card = NativeUi.newCard(this);

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView badge = new TextView(this);
        badge.setText(glyph);
        badge.setGravity(Gravity.CENTER);
        badge.setTextSize(19);
        badge.setTextColor(NativeUi.NAVY);
        badge.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        GradientDrawable oval = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{NativeUi.GOLD, Color.rgb(246, 204, 108)});
        oval.setShape(GradientDrawable.OVAL);
        badge.setBackground(oval);
        top.addView(badge, new LinearLayout.LayoutParams(dp(56), dp(56)));

        LinearLayout titles = new LinearLayout(this);
        titles.setOrientation(LinearLayout.VERTICAL);
        titles.setPadding(dp(14), 0, 0, 0);
        titles.addView(NativeUi.text(this, heading, 18, NativeUi.INK, true));
        TextView stateChip = NativeUi.chip(this, "…", NativeUi.MUTED, NativeUi.SLATE_SOFT);
        LinearLayout.LayoutParams chipParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        chipParams.topMargin = dp(6);
        titles.addView(stateChip, chipParams);
        top.addView(titles, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        card.addView(top, params());

        TextView tamilText = NativeUi.text(this, tamil, 14.5f, NativeUi.INK, true);
        tamilText.setPadding(0, dp(14), 0, dp(2));
        card.addView(tamilText);
        TextView englishText = NativeUi.text(this, english, 13, NativeUi.MUTED, false);
        englishText.setPadding(0, 0, 0, dp(14));
        card.addView(englishText);

        Button button = new Button(this);
        button.setText(action);
        NativeUi.styleButton(button);
        button.setOnClickListener(view -> click.run());
        card.addView(button, params());
        NativeUi.addCard(page, card);
        return stateChip;
    }

    private void showState(TextView chip, boolean installed) {
        if (chip == null) return;
        chip.setText(installed ? "✓ நிறுவப்பட்டது" : "நிறுவப்படவில்லை");
        chip.setTextColor(installed ? NativeUi.GOOD : NativeUi.BAD);
        chip.setBackground(NativeUi.shape(this, installed ? NativeUi.GOOD_SOFT : NativeUi.BAD_SOFT,
                Color.TRANSPARENT, 12));
    }

    private boolean isInstalled(String packageName) {
        try {
            getPackageManager().getPackageInfo(packageName, 0);
            return true;
        } catch (Exception notInstalled) {
            return false;
        }
    }

    private void launchNativeProduct(String packageName, String action) {
        Intent nativeScreen = new Intent(action).setPackage(packageName);
        if (nativeScreen.resolveActivity(getPackageManager()) != null) {
            try {
                startActivity(nativeScreen);
                return;
            } catch (RuntimeException launchError) {
                Toast.makeText(this, "Native App திறக்க முடியவில்லை.", Toast.LENGTH_LONG).show();
                return;
            }
        }
        Toast.makeText(this, "தொடர்புடைய SMV App-ஐ முதலில் நிறுவவும்.", Toast.LENGTH_LONG).show();
    }

    private LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}
