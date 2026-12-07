package in.smvastroservices.horoscope;

import android.app.Activity;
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
import in.smvastroservices.nativeengine.NativeUi;
import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

import org.json.JSONArray;
import org.json.JSONObject;

public final class NativeHoroscopeActivity extends Activity {
    private SmvNativeCalculationRuntime runtime;
    private EditText name, date, time, latitude, longitude, timezone;
    private Button calculate;
    private TextView status, output;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        buildUi();
        status.setText("Swiss Ephemeris கணக்கீட்டு இயந்திரம் தொடங்குகிறது…");
        calculate.setEnabled(false);
        SmvNativeCalculationRuntime.create(this, SmvNativeCalculationRuntime.Engine.HOROSCOPE)
                .whenComplete((value, error) -> runOnUiThread(() -> {
                    if (isFinishing() || isDestroyed()) { if (value != null) value.close(); return; }
                    if (error != null) {
                        status.setText("கணக்கீட்டு இயந்திரம் கிடைக்கவில்லை: " + rootMessage(error));
                        return;
                    }
                    runtime = value;
                    status.setText("தயார் • இணையமில்லா Swiss Ephemeris • ஆண்டுகள் 600–2999");
                    calculate.setEnabled(true);
                }));
    }

    private void buildUi() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);
        NativeUi.addHeader(page, this, "SMV HOROSCOPE", "ஜாதகக் கணிப்பு • Horoscope calculation  |  முழுமையான Offline Engine");
        name = field(page, "பெயர் / Name", "");
        date = field(page, "பிறந்த தேதி / Birth date (DD/MM/YYYY)", "31/07/1992");
        time = field(page, "பிறந்த நேரம் / Birth time", "10:05:25 PM");
        NativeInputParser.attachDateMask(date);
        NativeInputParser.attachTimeMask(time);
        latitude = field(page, "அட்சரேகை / Latitude", "11.23");
        longitude = field(page, "தீர்க்கரேகை / Longitude", "78.88");
        timezone = field(page, "நேர மண்டலம் / Time zone", "Asia/Kolkata");
        calculate = new Button(this);
        calculate.setText("ஜாதகம் கணக்கிடு  •  Calculate");
        NativeUi.styleButton(calculate);
        calculate.setEnabled(false);
        page.addView(calculate, params());
        status = text("கணக்கீட்டு இயந்திரம் தயாராகிறது…", 14, false);
        NativeUi.styleStatus(status);
        NativeUi.addGap(page, this, 12);
        page.addView(status);
        output = text("ஜாதகக் கணக்கீடு செய்த பிறகு விவரங்கள் இங்கே காட்டப்படும்.", 14, false);
        NativeUi.styleOutput(output);
        output.setTextIsSelectable(true);
        page.addView(output);
        calculate.setOnClickListener(view -> calculate());
        setContentView(scroll);
    }

    private void calculate() {
        if (runtime == null) return;
        calculate.setEnabled(false);
        status.setText("முழுமையான ஜாதகக் கணக்கீடு நடைபெறுகிறது…");
        try {
            JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                    time.getText().toString(), latitude.getText().toString(),
                    longitude.getText().toString(), timezone.getText().toString(), "ta",
                    name.getText().toString());
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                calculate.setEnabled(true);
                if (error != null) {
                    status.setText("கணக்கீடு தோல்வியடைந்தது");
                    output.setText(rootMessage(error));
                    return;
                }
                status.setText("ஜாதகக் கணக்கீடு முடிந்தது • Offline");
                output.setText(formatResult(result));
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
            status.setText("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும்.");
        }
    }

    private String formatResult(JSONObject result) {
        JSONObject chart = result.optJSONObject("chart");
        StringBuilder text = new StringBuilder("SMV HOROSCOPE REPORT\n");
        if (chart == null) {
            text.append("Complete horoscope chart is unavailable.\n");
            appendJsonValue(result, text, 0);
            return text.toString();
        }

        String nativeName = chart.optString("nativeName");
        if (!nativeName.isEmpty()) text.append("பெயர்: ").append(nativeName).append("\n");
        JSONObject lagna = chart.optJSONObject("lagna");
        text.append("\nலக்னம்\n");
        if (lagna != null) {
            text.append("ராசி: ").append(lagna.optString("rasi")).append("\n")
                    .append("பாகை: ").append(lagna.optString("degree")).append("\n")
                    .append("நட்சத்திரம்: ").append(lagna.optString("nakshatra"))
                    .append("  பாதம்: ").append(lagna.optString("pada")).append("\n")
                    .append("நவாம்சம்: ").append(lagna.optString("navamsa")).append("\n");
        }

        text.append("\nகிரக நிலைகள்\n");
        JSONArray planets = chart.optJSONArray("planets");
        if (planets != null) {
            for (int i = 0; i < planets.length(); i++) {
                JSONObject planet = planets.optJSONObject(i);
                if (planet == null) continue;
                text.append(planet.optString("name")).append("  ")
                        .append(planet.optString("rasi")).append("  ")
                        .append(planet.optString("degree")).append("  ")
                        .append(planet.optString("nakshatra")).append(" ")
                        .append(planet.optString("pada")).append("  ")
                        .append("பாவம் ").append(planet.optString("bhava"));
                if (planet.optBoolean("retrograde")) text.append("  (வ) ");
                text.append("\n");
            }
        }

        text.append("\nசட்பலம்\n");
        if (planets != null) {
            for (int i = 0; i < planets.length(); i++) {
                JSONObject planet = planets.optJSONObject(i);
                if (planet == null) continue;
                JSONObject strength = planet.optJSONObject("strength6");
                if (strength == null || !strength.optBoolean("available")) continue;
                text.append(planet.optString("name")).append(": ")
                        .append("விரூபம் ").append(strength.optString("totalVirupa"))
                        .append("  ரூபம் ").append(strength.optString("totalRupa"))
                        .append("  விகிதம் ").append(strength.optString("ratio"));
                if (!strength.isNull("rankText")) text.append("  ").append(strength.optString("rankText"));
                text.append("\n");
                JSONObject components = strength.optJSONObject("components");
                if (components != null) appendJsonValue(components, text, 1);
            }
        }

        JSONObject bhavaBala = chart.optJSONObject("bhavaBala");
        if (bhavaBala != null) {
            text.append("\nபாவ பலம் (ஸ்ரீபதி)\n");
            appendJsonValue(bhavaBala, text, 0);
        }

        JSONObject birthPanchang = result.optJSONObject("birthPanchang");
        if (birthPanchang != null) {
            text.append("\nபிறப்பு பஞ்சாங்கம்\n");
            appendJsonValue(birthPanchang, text, 0);
        }

        JSONObject phase4 = result.optJSONObject("phase4");
        if (phase4 != null) {
            text.append("\nவிம்சோத்தரி தசை விவரங்கள்\n");
            appendJsonValue(phase4, text, 0);
        }

        text.append("\nமுழு கணக்கீட்டு விவரங்கள்\n");
        appendJsonValue(result, text, 0);
        return text.toString();
    }

    // Render every field returned by the existing full calculation engine as
    // readable native text; do not dump a single opaque JSON string.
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
        TextView caption = text(label, 13, true);
        NativeUi.styleLabel(caption);
        page.addView(caption);
        EditText input = new EditText(this);
        NativeUi.styleField(input);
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
