package in.smvastroservices.smvastro;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import in.smvastroservices.nativeengine.NativeUi;

public final class NativeAstroDashboardActivity extends Activity {
    private static final String HOROSCOPE_PACKAGE = "in.smvastroservices.horoscope";
    private static final String CALENDAR_PACKAGE = "in.smvastroservices.calendar";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);

        NativeUi.addHeader(page, this, "SMV ASTRO", "உங்கள் ஜோதிடக் கணக்கீடுகள் • Your astrology workspace");
        addCard(page, "SMV HOROSCOPE", "ஜாதகம், கிரக நிலைகள் மற்றும் சட்பலம்\nBirth chart, planetary positions and strengths",
                "ஜாதகம் திறக்க / Open Horoscope", () -> launchNativeProduct(HOROSCOPE_PACKAGE,
                        "in.smvastroservices.horoscope.OPEN_NATIVE_OFFLINE"));
        addCard(page, "SMV CALENDAR", "தினசரி பஞ்சாங்கம் மற்றும் பஞ்சபட்சி\nDaily Panchangam and Pancha Pakshi",
                "நாள்காட்டி திறக்க / Open Calendar", () -> launchNativeProduct(CALENDAR_PACKAGE,
                        "in.smvastroservices.calendar.OPEN_NATIVE_OFFLINE"));

        TextView footer = new TextView(this);
        footer.setText("இணைய இணைப்பு இல்லாமலும் உள்ளூர் கணக்கீட்டு இயந்திரம் செயல்படும்.\nOffline calculation engines are included on this device.");
        footer.setTextSize(12);
        footer.setTextColor(NativeUi.MUTED);
        footer.setPadding(dp(4), dp(16), dp(4), dp(8));
        page.addView(footer, params());
        setContentView(scroll);
    }

    private void addCard(LinearLayout page, String heading, String detail, String action, Runnable click) {
        TextView title = new TextView(this);
        title.setText(heading);
        NativeUi.styleCard(title);
        title.setTextSize(17);
        title.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        LinearLayout.LayoutParams titleParams = params();
        titleParams.bottomMargin = dp(7);
        page.addView(title, titleParams);

        TextView description = new TextView(this);
        description.setText(detail);
        NativeUi.styleCard(description);
        description.setTextSize(14);
        LinearLayout.LayoutParams detailParams = params();
        detailParams.bottomMargin = dp(9);
        page.addView(description, detailParams);

        Button button = new Button(this);
        button.setText(action);
        NativeUi.styleButton(button);
        button.setOnClickListener(view -> click.run());
        LinearLayout.LayoutParams buttonParams = params();
        buttonParams.bottomMargin = dp(18);
        page.addView(button, buttonParams);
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
