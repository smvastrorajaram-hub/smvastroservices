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
    private static final String ACCOUNT_URL = "https://smvastroservices.in/";
    private static final String HOROSCOPE_URL = "https://horoscope.smvastroservices.in/";
    private static final String CALENDAR_URL = "https://calendar.smvastroservices.in/";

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
        subtitle.setText("Native dashboard • Your existing Firebase account, Google Sign-In and FCM services are retained.");
        subtitle.setTextSize(14);
        page.addView(subtitle, params());

        addCard(page, "MY ACCOUNT", "Firebase login, registration, profile and dashboard",
                "Open Account", () -> openExistingSite(ACCOUNT_URL));
        addCard(page, "SMV HOROSCOPE", "Open the Horoscope app directly in its native offline calculation screen.",
                "Open Horoscope", () -> launchNativeProduct(
                        "in.smvastroservices.horoscope",
                        "in.smvastroservices.horoscope.OPEN_NATIVE_OFFLINE",
                        HOROSCOPE_URL));
        addCard(page, "SMV CALENDAR", "Open the Calendar app directly in its native offline Panchangam screen.",
                "Open Calendar", () -> launchNativeProduct(
                        "in.smvastroservices.calendar",
                        "in.smvastroservices.calendar.OPEN_NATIVE_OFFLINE",
                        CALENDAR_URL));
        addCard(page, "CONSULTATION", "Continue to existing consultation, live session and booking services.",
                "Open Consultation", () -> openExistingSite(ACCOUNT_URL + "consultation.html"));

        TextView footer = new TextView(this);
        footer.setText("Incoming-call notifications and Firebase Cloud Messaging continue to be handled by the existing native services.");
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

    private void launchNativeProduct(String packageName, String action, String fallbackUrl) {
        Intent nativeScreen = new Intent(action).setPackage(packageName);
        if (nativeScreen.resolveActivity(getPackageManager()) != null) {
            try {
                startActivity(nativeScreen);
                return;
            } catch (RuntimeException launchError) {
                Toast.makeText(this, "Native screen could not start. Opening the product website.", Toast.LENGTH_LONG).show();
            }
        }
        openExistingSite(fallbackUrl);
        Toast.makeText(this, "The native app is not installed or is an older version; opening its official site.", Toast.LENGTH_LONG).show();
    }

    private void openExistingSite(String url) {
        Intent intent = new Intent(this, MainActivity.class);
        intent.putExtra("smv_open_url", url);
        startActivity(intent);
    }

    private LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
}
