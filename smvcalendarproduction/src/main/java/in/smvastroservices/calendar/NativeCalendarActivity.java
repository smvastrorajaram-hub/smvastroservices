package in.smvastroservices.calendar;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import in.smvastroservices.nativeengine.NativeInputParser;
import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

import org.json.JSONArray;
import org.json.JSONObject;

public final class NativeCalendarActivity extends Activity {
    private SmvNativeCalculationRuntime runtime;
    private EditText date, time, latitude, longitude, timezone;
    private Button calculate;
    private TextView status, output;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        buildUi();
        status.setText("Starting local Panchangam runtime…");
        calculate.setEnabled(false);
        SmvNativeCalculationRuntime.create(this, SmvNativeCalculationRuntime.Engine.CALENDAR)
                .whenComplete((value, error) -> runOnUiThread(() -> {
                    if (isFinishing() || isDestroyed()) { if (value != null) value.close(); return; }
                    if (error != null) {
                        status.setText("Native runtime unavailable: " + rootMessage(error));
                        return;
                    }
                    runtime = value;
                    status.setText("Ready • Offline Swiss Ephemeris • Years 600–2999");
                    calculate.setEnabled(true);
                }));
    }

    private void buildUi() {
        ScrollView scroll = new ScrollView(this);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(20), dp(20), dp(20), dp(28));
        scroll.addView(page);
        page.addView(text("SMV CALENDAR", 24, true));
        page.addView(text("Native Panchangam • Local Swiss Ephemeris • Pancha Pakshi source preserved", 13, false));
        Button online = new Button(this);
        online.setText("Open online CALENDAR version");
        online.setAllCaps(false);
        online.setOnClickListener(view -> {
            Intent intent = new Intent(this, MainActivity.class);
            intent.putExtra("smv_open_url", "https://calendar.smvastroservices.in/?lang=ta&source=android-production");
            startActivity(intent);
        });
        page.addView(online, params());
        date = field(page, "Date (DD/MM/YYYY or DD/MM/YYY)", "06/12/2026");
        time = field(page, "Local time (hh:mm:ss AM/PM)", "11:00:00 AM");
        NativeInputParser.attachDateMask(date);
        NativeInputParser.attachTimeMask(time);
        latitude = field(page, "Latitude", "11.23");
        longitude = field(page, "Longitude", "78.88");
        timezone = field(page, "IANA timezone", "Asia/Kolkata");
        calculate = new Button(this);
        calculate.setText("Calculate Panchangam Offline");
        calculate.setEnabled(false);
        page.addView(calculate, params());
        status = text("Preparing native engine…", 14, false);
        page.addView(status);
        output = text("Daily Panchangam will appear here.", 14, false);
        output.setTextIsSelectable(true);
        page.addView(output);
        calculate.setOnClickListener(view -> calculate());
        setContentView(scroll);
    }

    private void calculate() {
        if (runtime == null) return;
        calculate.setEnabled(false);
        status.setText("Calculating Panchangam and Pancha Pakshi locally…");
        try {
            JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                    time.getText().toString(), latitude.getText().toString(),
                    longitude.getText().toString(), timezone.getText().toString(), "ta", "");
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                calculate.setEnabled(true);
                if (error != null) {
                    status.setText("Calculation failed");
                    output.setText(rootMessage(error));
                    return;
                }
                status.setText("Calculation complete • " + result.optString("engine"));
                output.setText(formatResult(result));
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
            status.setText("Check the input fields.");
        }
    }

    private String formatResult(JSONObject result) {
        JSONObject p = result.optJSONObject("panchang");
        JSONObject pakshi = result.optJSONObject("panchaPakshi");
        StringBuilder text = new StringBuilder("DAILY PANCHANGAM\n");
        if (p != null) {
            text.append("வாரம்: ").append(p.optString("vara")).append("\n")
                    .append("திதி: ").append(p.optJSONObject("tithi") == null ? "" : p.optJSONObject("tithi").optString("name")).append("\n")
                    .append("நட்சத்திரம்: ").append(p.optJSONObject("nakshatra") == null ? "" : p.optJSONObject("nakshatra").optString("name"))
                    .append("  பாதம்: ").append(p.optJSONObject("nakshatra") == null ? "" : p.optJSONObject("nakshatra").optString("pada")).append("\n")
                    .append("யோகம்: ").append(p.optJSONObject("yoga") == null ? "" : p.optJSONObject("yoga").optString("name")).append("\n")
                    .append("கரணம்: ").append(p.optJSONObject("karana") == null ? "" : p.optJSONObject("karana").optString("name")).append("\n")
                    .append("சூரிய உதயம்: ").append(result.optString("sunrise")).append("\n")
                    .append("சூரிய அஸ்தமனம்: ").append(result.optString("sunset")).append("\n");
        }
        text.append("\nபஞ்சபட்சி பக்ஷம்: ").append(pakshi == null ? "" : pakshi.optString("paksha"));
        text.append("\n\nபஞ்சாங்கம் – முழு விவரங்கள்\n");
        appendJsonValue(p, text, 0);
        text.append("\nபஞ்சபட்சி – முழு கால அட்டவணை\n");
        appendJsonValue(pakshi, text, 0);
        return text.toString();
    }

    // Show the full worker and Pancha Pakshi payload in a readable native
    // hierarchy rather than exposing raw JSON to the user.
    private void appendJsonValue(Object value, StringBuilder out, int depth) {
        String indent = new String(new char[Math.min(depth, 8)]).replace('\0', ' ');
        if (value instanceof JSONObject) {
            JSONObject object = (JSONObject) value;
            java.util.Iterator<String> keys = object.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                Object child = object.opt(key);
                if (child == null || child == JSONObject.NULL) continue;
                String label = key.replaceAll("([a-z])([A-Z])", "$1 $2");
                if (child instanceof JSONObject || child instanceof JSONArray) {
                    out.append("\n").append(indent).append(label).append("\n");
                    appendJsonValue(child, out, depth + 1);
                } else {
                    out.append(indent).append(label).append(": ").append(String.valueOf(child)).append("\n");
                }
            }
        } else if (value instanceof JSONArray) {
            JSONArray array = (JSONArray) value;
            for (int i = 0; i < array.length(); i++) {
                Object child = array.opt(i);
                if (child == null || child == JSONObject.NULL) continue;
                if (child instanceof JSONObject || child instanceof JSONArray) {
                    out.append(indent).append("• ").append(i + 1).append("\n");
                    appendJsonValue(child, out, depth + 1);
                } else {
                    out.append(indent).append("• ").append(String.valueOf(child)).append("\n");
                }
            }
        }
    }

    private EditText field(LinearLayout page, String label, String initial) {
        page.addView(text(label, 13, true));
        EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setText(initial);
        page.addView(input, params());
        return input;
    }

    private TextView text(String value, int size, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        if (bold) view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        view.setPadding(0, dp(8), 0, dp(8));
        return view;
    }

    private LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private String rootMessage(Throwable error) {
        Throwable value = error;
        while (value.getCause() != null) value = value.getCause();
        return String.valueOf(value.getMessage());
    }

    @Override protected void onDestroy() {
        if (runtime != null) runtime.close();
        super.onDestroy();
    }
}
