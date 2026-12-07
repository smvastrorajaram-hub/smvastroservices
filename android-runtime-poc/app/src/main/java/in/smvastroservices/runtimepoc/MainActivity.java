package in.smvastroservices.runtimepoc;

import android.app.Activity;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private TextView output;
    private Button runButton;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(20), dp(24), dp(20), dp(20));

        TextView title = new TextView(this);
        title.setText("SMV Native JavaScript Runtime");
        title.setTextSize(22);
        title.setGravity(Gravity.CENTER_VERTICAL);
        page.addView(title, new LinearLayout.LayoutParams(-1, -2));

        TextView subtitle = new TextView(this);
        subtitle.setText("Standalone Android UI • No WebView screen • Offline Swiss Ephemeris WASM test");
        subtitle.setTextSize(14);
        LinearLayout.LayoutParams subtitleParams = new LinearLayout.LayoutParams(-1, -2);
        subtitleParams.topMargin = dp(8);
        page.addView(subtitle, subtitleParams);

        runButton = new Button(this);
        runButton.setText("Run SMV Swiss Ephemeris test");
        LinearLayout.LayoutParams buttonParams = new LinearLayout.LayoutParams(-1, -2);
        buttonParams.topMargin = dp(20);
        page.addView(runButton, buttonParams);

        output = new TextView(this);
        output.setTextSize(14);
        output.setTextIsSelectable(true);
        output.setText("Ready. The test uses only packaged WASM and local .se1 files.");
        LinearLayout.LayoutParams outputParams = new LinearLayout.LayoutParams(-1, -2);
        outputParams.topMargin = dp(20);

        ScrollView scroll = new ScrollView(this);
        scroll.addView(output);
        page.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1f));

        setContentView(page);
        runButton.setOnClickListener(this::runProbe);
    }

    private void runProbe(View ignored) {
        runButton.setEnabled(false);
        output.setText("Checking Android JavaScript sandbox and loading local Swiss Ephemeris files…");

        worker.execute(() -> {
            String result;
            try {
                result = SwissEphemerisWasmProbe.run(getApplicationContext());
            } catch (Exception error) {
                result = "FAILED\n" + error.getClass().getSimpleName() + ": " +
                        String.valueOf(error.getMessage());
                android.util.Log.e("SMVRuntimePoc", "Swiss Ephemeris runtime proof failed", error);
            }

            final String display = result;
            runOnUiThread(() -> {
                output.setText(display);
                runButton.setEnabled(true);
            });
        });
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onDestroy() {
        worker.shutdownNow();
        super.onDestroy();
    }
}
