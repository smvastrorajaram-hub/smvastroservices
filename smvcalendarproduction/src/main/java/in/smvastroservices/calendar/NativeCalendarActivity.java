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

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.GregorianCalendar;
import java.util.Locale;
import java.util.TimeZone;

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
                output.setText(formatResult(result, input));
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
            status.setText("Check the input fields.");
        }
    }

    private String formatResult(JSONObject result, JSONObject input) throws Exception {
        JSONObject p = result.optJSONObject("panchang");
        JSONObject pakshi = result.optJSONObject("panchaPakshi");
        StringBuilder text = new StringBuilder("தினசரி பஞ்சாங்கம்\\n");
        if (p != null) {
            JSONObject tithi = p.optJSONObject("tithi");
            JSONObject nakshatra = p.optJSONObject("nakshatra");
            JSONObject yoga = p.optJSONObject("yoga");
            JSONObject karana = p.optJSONObject("karana");
            text.append("வாரம்: ").append(p.optString("vara")).append("\\n")
                    .append("திதி: ").append(tithi == null ? "—" : tithi.optString("name")).append("\\n")
                    .append("நட்சத்திரம்: ").append(nakshatra == null ? "—" : nakshatra.optString("name"))
                    .append("  பாதம்: ").append(nakshatra == null ? "—" : nakshatra.optString("pada")).append("\\n")
                    .append("யோகம்: ").append(yoga == null ? "—" : yoga.optString("name")).append("\\n")
                    .append("கரணம்: ").append(karana == null ? "—" : karana.optString("name")).append("\\n")
                    .append("சூரிய உதயம்: ").append(result.optString("sunrise")).append("\\n")
                    .append("சூரிய அஸ்தமனம்: ").append(result.optString("sunset")).append("\\n");
        }

        text.append("\\nபஞ்சபட்சி நிலை\\n");
        if (pakshi == null) {
            text.append("பஞ்சபட்சி விவரம் கிடைக்கவில்லை.\\n");
            return text.toString();
        }
        text.append("பக்ஷம்: ").append("valar".equals(pakshi.optString("paksha")) ? "வளர்பிறை" : "தேய்பிறை").append("\\n");
        JSONObject model = pakshi.optJSONObject("model");
        if (model == null) {
            text.append("பஞ்சபட்சி அட்டவணை கிடைக்கவில்லை.\\n");
            return text.toString();
        }
        int padu = model.optInt("paduPakshi", -1);
        text.append("படுபட்சி: ").append(birdName(padu)).append("\\n");
        long selectedTs = selectedTimestamp(input);
        text.append("தேர்ந்தெடுத்த நேரம்: ").append(formatLocalTime(selectedTs, input.optInt("utcOffsetMinutes", 330))).append("\\n");
        text.append("\\nதற்போதைய பறவைத் தொழில்கள்\\n");
        JSONArray birds = model.optJSONArray("birds");
        if (birds != null) {
            for (int i = 0; i < birds.length(); i++) {
                JSONObject bird = birds.optJSONObject(i);
                if (bird == null) continue;
                int birdIndex = bird.optInt("bird", -1);
                JSONObject current = currentPeriod(bird.optJSONArray("periods"), selectedTs);
                if (current == null) continue;
                JSONObject sub = current.optJSONObject("currentSub");
                text.append(birdName(birdIndex)).append(": ")
                        .append(activityName(current.optInt("activity", -1)));
                if (sub != null) {
                    text.append(" / ").append(activityName(sub.optInt("activity", -1)));
                }
                text.append("  (")
                        .append(formatLocalTime((long) current.optDouble("startTs"), input.optInt("utcOffsetMinutes", 330)))
                        .append(" – ")
                        .append(formatLocalTime((long) current.optDouble("endTs"), input.optInt("utcOffsetMinutes", 330)))
                        .append(")\\n");
            }
        }
        text.append("\\nகுறிப்பு: முக்கியத் தொழில் / சூட்சுமத் தொழில் வரிசை மட்டும் காட்டப்படுகிறது; மூல பஞ்சபட்சி கணக்கீடு மாற்றப்படவில்லை.");
        return text.toString();
    }

    private JSONObject currentPeriod(JSONArray periods, long timestamp) {
        if (periods == null) return null;
        for (int i = 0; i < periods.length(); i++) {
            JSONObject period = periods.optJSONObject(i);
            if (period == null) continue;
            long start = (long) period.optDouble("startTs", Long.MAX_VALUE);
            long end = (long) period.optDouble("endTs", Long.MIN_VALUE);
            if (timestamp >= start && timestamp < end) {
                JSONArray subs = period.optJSONArray("sub");
                if (subs != null) {
                    for (int j = 0; j < subs.length(); j++) {
                        JSONObject candidate = subs.optJSONObject(j);
                        if (candidate == null) continue;
                        long subStart = (long) candidate.optDouble("startTs", Long.MAX_VALUE);
                        long subEnd = (long) candidate.optDouble("endTs", Long.MIN_VALUE);
                        if (timestamp >= subStart && timestamp < subEnd) {
                            JSONObject copy = new JSONObject(period.toString());
                            copy.put("currentSub", candidate);
                            return copy;
                        }
                    }
                }
                return period;
            }
        }
        return null;
    }

    private long selectedTimestamp(JSONObject input) throws Exception {
        String[] dateParts = input.getString("date").split("-");
        String[] timeParts = input.getString("time").split(":");
        GregorianCalendar utc = new GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US);
        utc.setGregorianChange(new Date(Long.MIN_VALUE));
        utc.setLenient(false);
        utc.clear();
        utc.set(Integer.parseInt(dateParts[0]), Integer.parseInt(dateParts[1]) - 1,
                Integer.parseInt(dateParts[2]), Integer.parseInt(timeParts[0]),
                Integer.parseInt(timeParts[1]), Integer.parseInt(timeParts[2]));
        return utc.getTimeInMillis() - input.optInt("utcOffsetMinutes", 330) * 60000L;
    }

    private String formatLocalTime(long timestamp, int offsetMinutes) {
        SimpleDateFormat format = new SimpleDateFormat("HH:mm:ss", Locale.US);
        format.setTimeZone(TimeZone.getTimeZone("UTC"));
        return format.format(new Date(timestamp + offsetMinutes * 60000L));
    }

    private String birdName(int bird) {
        String[] names = {"வல்லூறு", "ஆந்தை", "காகம்", "கோழி", "மயில்"};
        return bird >= 0 && bird < names.length ? names[bird] : "—";
    }

    private String activityName(int activity) {
        String[] names = {"ஊண்", "நடை", "அரசு", "துயில்", "சாவு"};
        return activity >= 0 && activity < names.length ? names[activity] : "—";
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
