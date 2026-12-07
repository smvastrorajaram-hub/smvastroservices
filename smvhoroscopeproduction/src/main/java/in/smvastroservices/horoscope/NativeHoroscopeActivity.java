package in.smvastroservices.horoscope;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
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

import in.smvastroservices.nativeengine.NativeInputParser;
import in.smvastroservices.nativeengine.NativeUi;
import in.smvastroservices.nativeengine.RasiChartView;
import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public final class NativeHoroscopeActivity extends Activity {
    private SmvNativeCalculationRuntime runtime;
    private EditText name, date, time, latitude, longitude, timezone;
    private Button calculate;
    private TextView status, output;
    private LinearLayout results;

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
        NativeUi.styleScroll(scroll);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);
        NativeUi.addHeader(page, this, "SMV HOROSCOPE", "ஜாதகக் கணிப்பு • Horoscope calculation  |  முழுமையான Offline Engine");

        LinearLayout form = NativeUi.newCard(this);
        NativeUi.addCardTitle(form, "பிறப்பு விவரங்கள்", "Birth details");
        name = NativeUi.field(this, form, "பெயர் / Name", "");
        LinearLayout[] when = NativeUi.addColumns(form, this);
        date = NativeUi.field(this, when[0], "பிறந்த தேதி / Date", "31/07/1992");
        time = NativeUi.field(this, when[1], "பிறந்த நேரம் / Time", "10:05:25 PM");
        NativeInputParser.attachDateMask(date);
        NativeInputParser.attachTimeMask(time);
        date.setInputType(InputType.TYPE_CLASS_NUMBER);
        LinearLayout[] where = NativeUi.addColumns(form, this);
        latitude = NativeUi.field(this, where[0], "அட்சரேகை / Lat", "11.23");
        longitude = NativeUi.field(this, where[1], "தீர்க்கரேகை / Long", "78.88");
        int decimal = InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL | InputType.TYPE_NUMBER_FLAG_SIGNED;
        latitude.setInputType(decimal);
        longitude.setInputType(decimal);
        timezone = NativeUi.field(this, form, "நேர மண்டலம் / Time zone", "Asia/Kolkata");
        NativeUi.addCard(page, form);

        calculate = new Button(this);
        calculate.setText("ஜாதகம் கணக்கிடு  •  Calculate");
        NativeUi.styleButton(calculate);
        calculate.setEnabled(false);
        page.addView(calculate, params());
        status = text("கணக்கீட்டு இயந்திரம் தயாராகிறது…", 14, false);
        NativeUi.styleStatus(status);
        NativeUi.addGap(page, this, 14);
        page.addView(status);
        NativeUi.addGap(page, this, 14);
        output = text("ஜாதகக் கணக்கீடு செய்த பிறகு விவரங்கள் இங்கே காட்டப்படும்.", 14, false);
        NativeUi.styleOutput(output);
        output.setTextIsSelectable(true);
        page.addView(output);
        results = new LinearLayout(this);
        results.setOrientation(LinearLayout.VERTICAL);
        page.addView(results, params());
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
                    results.removeAllViews();
                    output.setVisibility(View.VISIBLE);
                    output.setText(rootMessage(error));
                    return;
                }
                status.setText("ஜாதகக் கணக்கீடு முடிந்தது • Offline");
                renderResult(result);
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
            status.setText("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும்.");
        }
    }

    // ------------------------------------------------------------------
    // Native card presentation of the calculated chart (no WebView, no HTML)
    // ------------------------------------------------------------------

    private void renderResult(JSONObject result) {
        results.removeAllViews();
        JSONObject chart = result.optJSONObject("chart");
        if (chart == null) {
            output.setVisibility(View.VISIBLE);
            output.setText(formatResult(result));
            return;
        }
        output.setVisibility(View.GONE);
        addSummaryCard(chart);
        addChartCard(chart);
        addPlanetCard(chart);
        addStrengthCard(chart);
        addFullDetailsCard(result);
    }

    private void addSummaryCard(JSONObject chart) {
        String nativeName = chart.optString("nativeName");
        JSONObject lagna = chart.optJSONObject("lagna");
        JSONObject moon = findPlanet(chart, "சந்திரன்");
        LinearLayout card = NativeUi.newCard(this);
        NativeUi.addCardTitle(card, nativeName.isEmpty() ? "ஜாதக சுருக்கம்" : nativeName,
                "ஜாதக சுருக்கம் • Horoscope summary");
        if (lagna != null) {
            NativeUi.addTileRow(card,
                    NativeUi.tile(this, "லக்னம்", lagna.optString("rasi"), NativeUi.GOLD_SOFT),
                    NativeUi.tile(this, "லக்ன பாகை", lagna.optString("degree"), NativeUi.GOLD_SOFT));
            NativeUi.addTileRow(card,
                    NativeUi.tile(this, "நட்சத்திரம் • பாதம்",
                            lagna.optString("nakshatra") + " • " + lagna.optString("pada"), NativeUi.SLATE_SOFT),
                    NativeUi.tile(this, "நவாம்சம்", lagna.optString("navamsa"), NativeUi.SLATE_SOFT));
        }
        if (moon != null) {
            NativeUi.addTileRow(card,
                    NativeUi.tile(this, "சந்திர ராசி", moon.optString("rasi"), NativeUi.INFO_SOFT),
                    NativeUi.tile(this, "ஜன்ம நட்சத்திரம்",
                            moon.optString("nakshatra") + " • " + moon.optString("pada"), NativeUi.INFO_SOFT));
        }
        NativeUi.addCard(results, card);
    }

    private void addChartCard(JSONObject chart) {
        JSONObject lagna = chart.optJSONObject("lagna");
        JSONArray planets = chart.optJSONArray("planets");
        if (lagna == null || planets == null) return;
        int lagnaSign = signOf(lagna.optDouble("longitude", Double.NaN));
        if (lagnaSign < 0) return;
        List<List<String>> bySign = new ArrayList<>();
        for (int i = 0; i < 12; i++) bySign.add(new ArrayList<String>());
        bySign.get(lagnaSign).add("லக்");
        for (int i = 0; i < planets.length(); i++) {
            JSONObject planet = planets.optJSONObject(i);
            if (planet == null) continue;
            int sign = signOf(planet.optDouble("longitude", Double.NaN));
            if (sign < 0) continue;
            String label = shortName(planet.optString("name"));
            if (planet.optBoolean("retrograde")) label += "(வ)";
            bySign.get(sign).add(label);
        }
        LinearLayout card = NativeUi.newCard(this);
        NativeUi.addCardTitle(card, "ராசி கட்டம்", "Rasi chart • தென்னிந்திய முறை");
        RasiChartView view = new RasiChartView(this);
        String nativeName = chart.optString("nativeName");
        view.setChart(lagnaSign, bySign, "ராசி", nativeName);
        card.addView(view, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        TextView legend = NativeUi.text(this, "லக் = லக்னம்   •   (வ) = வக்ரம்", 12, NativeUi.MUTED, false);
        legend.setGravity(Gravity.CENTER);
        legend.setPadding(0, dp(10), 0, 0);
        card.addView(legend);
        NativeUi.addCard(results, card);
    }

    private void addPlanetCard(JSONObject chart) {
        JSONArray planets = chart.optJSONArray("planets");
        if (planets == null || planets.length() == 0) return;
        LinearLayout card = NativeUi.newCard(this);
        NativeUi.addCardTitle(card, "கிரக நிலைகள்", "Planetary positions");
        addPlanetRow(card, "கிரகம்", "ராசி", "பாகை", "நட்சத்திரம்", "பாவம்", true, false, false);
        int shown = 0;
        for (int i = 0; i < planets.length(); i++) {
            JSONObject planet = planets.optJSONObject(i);
            if (planet == null) continue;
            addPlanetRow(card, planet.optString("name"), planet.optString("rasi"),
                    planet.optString("degree"),
                    planet.optString("nakshatra") + " " + planet.optString("pada"),
                    planet.optString("bhava"), false, shown % 2 == 1, planet.optBoolean("retrograde"));
            shown++;
        }
        NativeUi.addCard(results, card);
    }

    private void addPlanetRow(LinearLayout card, String a, String b, String c, String d, String e,
                              boolean header, boolean shaded, boolean retrograde) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(dp(6), dp(8), dp(6), dp(8));
        if (shaded) row.setBackground(NativeUi.shape(this, NativeUi.CREAM, Color.TRANSPARENT, 10));
        float size = header ? 11.5f : 12.5f;
        int color = header ? NativeUi.MUTED : NativeUi.INK;
        String[] cells = {retrograde ? a + " (வ)" : a, b, c, d, e};
        float[] weights = {1.25f, 1.2f, 1.0f, 1.7f, 0.6f};
        for (int i = 0; i < cells.length; i++) {
            TextView cell = NativeUi.text(this, cells[i], size, color, header || i == 0);
            if (!header && i == 0 && retrograde) cell.setTextColor(NativeUi.BAD);
            row.addView(cell, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, weights[i]));
        }
        card.addView(row, params());
    }

    private void addStrengthCard(JSONObject chart) {
        JSONArray planets = chart.optJSONArray("planets");
        if (planets == null) return;
        List<String> names = new ArrayList<>();
        List<Double> ratios = new ArrayList<>();
        List<String> details = new ArrayList<>();
        double max = 0;
        for (int i = 0; i < planets.length(); i++) {
            JSONObject planet = planets.optJSONObject(i);
            if (planet == null) continue;
            JSONObject strength = planet.optJSONObject("strength6");
            if (strength == null || !strength.optBoolean("available")) continue;
            double ratio = strength.optDouble("ratio", Double.NaN);
            if (Double.isNaN(ratio)) continue;
            names.add(planet.optString("name"));
            ratios.add(ratio);
            details.add("ரூபம் " + strength.optString("totalRupa") + "  •  விகிதம் " + strength.optString("ratio"));
            max = Math.max(max, ratio);
        }
        if (names.isEmpty()) return;
        double scale = Math.max(max, 1.0);
        LinearLayout card = NativeUi.newCard(this);
        NativeUi.addCardTitle(card, "சட்பலம்", "Shadbala strength • விகித அடிப்படையில்");
        for (int i = 0; i < names.size(); i++) {
            boolean strongest = ratios.get(i) >= max;
            TextView label = NativeUi.text(this, names.get(i), 13.5f, NativeUi.INK, true);
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            TextView value = NativeUi.text(this, details.get(i), 12, NativeUi.MUTED, false);
            row.addView(value, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 2f));
            card.addView(row, params());
            LinearLayout track = new LinearLayout(this);
            track.setOrientation(LinearLayout.HORIZONTAL);
            track.setBackground(NativeUi.shape(this, NativeUi.SLATE_SOFT, Color.TRANSPARENT, 6));
            float fill = (float) Math.max(0.04, Math.min(1.0, ratios.get(i) / scale));
            View bar = new View(this);
            bar.setBackground(NativeUi.shape(this, strongest ? NativeUi.GOLD : NativeUi.NAVY_SOFT, Color.TRANSPARENT, 6));
            track.addView(bar, new LinearLayout.LayoutParams(0, dp(10), fill));
            track.addView(new View(this), new LinearLayout.LayoutParams(0, dp(10), 1f - fill));
            LinearLayout.LayoutParams trackParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(10));
            trackParams.topMargin = dp(5);
            trackParams.bottomMargin = dp(12);
            card.addView(track, trackParams);
        }
        NativeUi.addCard(results, card);
    }

    private void addFullDetailsCard(final JSONObject result) {
        LinearLayout card = NativeUi.newCard(this);
        NativeUi.addCardTitle(card, "முழு கணக்கீட்டு விவரங்கள்", "Full report • பாவ பலம், பஞ்சாங்கம், தசை");
        final TextView body = NativeUi.text(this, "", 13, NativeUi.INK, false);
        body.setTextIsSelectable(true);
        body.setLineSpacing(dp(2), 1.05f);
        body.setVisibility(View.GONE);
        final Button toggle = new Button(this);
        toggle.setText("முழு விவரங்களைக் காட்டு ▾");
        NativeUi.styleGhostButton(toggle);
        final boolean[] loaded = {false};
        toggle.setOnClickListener(view -> {
            boolean open = body.getVisibility() == View.VISIBLE;
            if (!open && !loaded[0]) {
                body.setText(formatResult(result));
                loaded[0] = true;
            }
            body.setVisibility(open ? View.GONE : View.VISIBLE);
            toggle.setText(open ? "முழு விவரங்களைக் காட்டு ▾" : "மறை ▴");
        });
        card.addView(toggle, params());
        card.addView(body, params());
        NativeUi.addCard(results, card);
    }

    private JSONObject findPlanet(JSONObject chart, String tamilName) {
        JSONArray planets = chart.optJSONArray("planets");
        if (planets == null) return null;
        for (int i = 0; i < planets.length(); i++) {
            JSONObject planet = planets.optJSONObject(i);
            if (planet != null && tamilName.equals(planet.optString("name"))) return planet;
        }
        return null;
    }

    private int signOf(double longitude) {
        if (Double.isNaN(longitude) || Double.isInfinite(longitude)) return -1;
        int sign = (int) Math.floor(longitude / 30.0);
        return ((sign % 12) + 12) % 12;
    }

    private String shortName(String name) {
        switch (name) {
            case "சூரியன்": return "சூ";
            case "சந்திரன்": return "சந்";
            case "செவ்வாய்": return "செ";
            case "புதன்": return "பு";
            case "குரு": return "குரு";
            case "சுக்கிரன்": return "சுக்";
            case "சனி": return "சனி";
            case "ராகு": return "ராகு";
            case "கேது": return "கேது";
            default: return name.length() > 3 ? name.substring(0, 3) : name;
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

// Horoscope presentation is rendered with native Android views and the local Canvas Rasi chart.
// Horoscope result cards include the Rasi chart and expandable detailed analysis.
