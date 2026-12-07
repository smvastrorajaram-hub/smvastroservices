package in.smvastroservices.smvastro;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

public final class NativeAstroDashboardActivity extends Activity {
    private static final String HOROSCOPE_PACKAGE = "in.smvastroservices.horoscope";
    private static final String CALENDAR_PACKAGE = "in.smvastroservices.calendar";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(22), dp(24), dp(22), dp(30));
        scroll.addView(page);

        TextView title = new TextView(this);
        title.setText("SMV ASTRO");
        title.setTextSize(28);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        page.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Offline Native Dashboard • No WebView • Local calculation apps");
        subtitle.setTextSize(14);
        page.addView(subtitle, params());

        addCard(page, "SMV HOROSCOPE", "Open the fully offline native Horoscope calculation app.",
                "Open Horoscope", () -> launchNativeProduct(HOROSCOPE_PACKAGE,
                        "in.smvastroservices.horoscope.OPEN_NATIVE_OFFLINE"));
        addCard(page, "SMV CALENDAR", "Open the fully offline native Panchangam and Pancha Pakshi app.",
                "Open Calendar", () -> launchNativeProduct(CALENDAR_PACKAGE,
                        "in.smvastroservices.calendar.OPEN_NATIVE_OFFLINE"));

        TextView footer = new TextView(this);
        footer.setText("Calculation data and engines are bundled locally in the installed apps.");
        footer.setTextSize(12);
        page.addView(footer, params());
        setContentView(scroll);
    }

    private void addCard(LinearLayout page, String heading, String detail, String action, Runnable click) {
        TextView title = new TextView(this);
        title.setText(heading);
        title.setTextSize(18);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        title.setPadding(0, dp(18), 0, dp(4));
        page.addView(title);
        TextView description = new TextView(this);
        description.setText(detail);
        description.setTextSize(14);
        page.addView(description);
        Button button = new Button(this);
        button.setText(action);
        button.setAllCaps(false);
        button.setOnClickListener(view -> click.run());
        page.addView(button, params());
    }

    private void launchNativeProduct(String packageName, String action) {
        Intent nativeScreen = new Intent(action).setPackage(packageName);
        if (nativeScreen.resolveActivity(getPackageManager()) != null) {
            try {
                startActivity(nativeScreen);
                return;
            } catch (RuntimeException launchError) {
                Toast.makeText(this, "The native app could not be opened.", Toast.LENGTH_LONG).show();
                return;
            }
        }
        Toast.makeText(this, "Install the matching SMV app to open this offline feature.", Toast.LENGTH_LONG).show();
    }

    private LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}
