package in.smvastroservices.calendar;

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
        status.setText("பஞ்சாங்கக் கணக்கீட்டு இயந்திரம் தொடங்குகிறது…");
        calculate.setEnabled(false);
        SmvNativeCalculationRuntime.create(this, SmvNativeCalculationRuntime.Engine.CALENDAR)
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
        NativeUi.addHeader(page, this, "SMV CALENDAR", "தினசரி பஞ்சாங்கம் • Daily Panchangam  |  முழுமையான Offline கணக்கீடு");
        String today = new SimpleDateFormat("dd/MM/yyyy", Locale.US).format(new Date());
        String currentTime = new SimpleDateFormat("hh:mm:ss a", Locale.US).format(new Date()).toUpperCase(Locale.US);
        date = field(page, "தேதி / Date (DD/MM/YYYY)", today);
        time = field(page, "உள்ளூர் நேரம் / Local time", currentTime);
        NativeInputParser.attachDateMask(date);
        NativeInputParser.attachTimeMask(time);
        latitude = field(page, "அட்சரேகை / Latitude", "11.23");
        longitude = field(page, "தீர்க்கரேகை / Longitude", "78.88");
        timezone = field(page, "நேர மண்டலம் / Time zone", TimeZone.getDefault().getID());
        calculate = new Button(this);
        calculate.setText("பஞ்சாங்கம் கணக்கிடு  •  Calculate");
        NativeUi.styleButton(calculate);
        calculate.setEnabled(false);
        page.addView(calculate, params());
        status = text("கணக்கீட்டு இயந்திரம் தயாராகிறது…", 14, false);
        NativeUi.styleStatus(status);
        NativeUi.addGap(page, this, 12);
        page.addView(status);
        output = text("கணக்கீடு செய்த பிறகு பஞ்சாங்க விவரங்கள் இங்கே காட்டப்படும்.", 14, false);
        NativeUi.styleOutput(output);
        output.setTextIsSelectable(true);
        page.addView(output);
        calculate.setOnClickListener(view -> calculate());
        setContentView(scroll);
    }

    private void calculate() {
        if (runtime == null) return;
        calculate.setEnabled(false);
        status.setText("பஞ்சாங்கம் மற்றும் பஞ்சபட்சி கணக்கிடப்படுகிறது…");
        try {
            JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                    time.getText().toString(), latitude.getText().toString(),
                    longitude.getText().toString(), timezone.getText().toString(), "ta", "");
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                calculate.setEnabled(true);
                if (error != null) {
                    status.setText("கணக்கீடு தோல்வியடைந்தது");
                    output.setText(rootMessage(error));
                    return;
                }
                status.setText("கணக்கீடு முடிந்தது • Offline");
                output.setText(formatResult(result, input));
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
            status.setText("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும்.");
        }
    }

    private String formatResult(JSONObject result, JSONObject input) {
        JSONObject p = result.optJSONObject("panchang");
        JSONObject pakshi = result.optJSONObject("panchaPakshi");
        StringBuilder text = new StringBuilder("தினசரி பஞ்சாங்கம்\n");
        if (p != null) {
            JSONObject tithi = p.optJSONObject("tithi");
            JSONObject nakshatra = p.optJSONObject("nakshatra");
            JSONObject yoga = p.optJSONObject("yoga");
            JSONObject karana = p.optJSONObject("karana");
            text.append("வாரம்: ").append(p.optString("vara")).append("\n")
                    .append("திதி: ").append(tithi == null ? "—" : tithi.optString("name")).append("\n")
                    .append("நட்சத்திரம்: ").append(nakshatra == null ? "—" : nakshatra.optString("name"))
                    .append("  பாதம்: ").append(nakshatra == null ? "—" : nakshatra.optString("pada")).append("\n")
                    .append("யோகம்: ").append(yoga == null ? "—" : yoga.optString("name")).append("\n")
                    .append("கரணம்: ").append(karana == null ? "—" : karana.optString("name")).append("\n")
                    .append("சூரிய உதயம்: ").append(result.optString("sunrise")).append("\n")
                    .append("சூரிய அஸ்தமனம்: ").append(result.optString("sunset")).append("\n");
        }

        text.append("\nபஞ்சபட்சி நிலை\n");
        if (pakshi == null) {
            text.append("பஞ்சபட்சி விவரம் கிடைக்கவில்லை.\n");
            return text.toString();
        }
        text.append("பக்ஷம்: ").append("valar".equals(pakshi.optString("paksha")) ? "வளர்பிறை" : "தேய்பிறை").append("\n");
        JSONObject model = pakshi.optJSONObject("model");
        if (model == null) {
            text.append("பஞ்சபட்சி அட்டவணை கிடைக்கவில்லை.\n");
            return text.toString();
        }
        int padu = model.optInt("paduPakshi", -1);
        text.append("படுபட்சி: ").append(birdName(padu)).append("\n");
        long selectedTs = selectedTimestamp(input);
        text.append("தேர்ந்தெடுத்த நேரம்: ").append(formatLocalTime(selectedTs, input.optInt("utcOffsetMinutes", 330))).append("\n");
        text.append("\nதற்போதைய பறவைத் தொழில்கள்\n");
        JSONArray birds = model.optJSONArray("birds");
        if (birds != null) {
            for (int i = 0; i < birds.length(); i++) {
                JSONObject bird = birds.optJSONObject(i);
                if (bird == null) continue;
                int birdIndex = bird.optInt("bird", -1);
                JSONObject current = currentPeriod(bird.optJSONArray("periods"), selectedTs);
                if (current == null) continue;
                JSONObject sub = currentSub(current.optJSONArray("sub"), selectedTs);
                text.append(birdName(birdIndex)).append(": ")
                        .append(activityName(current.optInt("activity", -1)));
                if (sub != null) {
                    text.append(" / ").append(activityName(sub.optInt("activity", -1)));
                }
                text.append("  (")
                        .append(formatLocalTime((long) current.optDouble("startTs"), input.optInt("utcOffsetMinutes", 330)))
                        .append(" – ")
                        .append(formatLocalTime((long) current.optDouble("endTs"), input.optInt("utcOffsetMinutes", 330)))
                        .append(")\n");
            }
        }
        text.append("\nகுறிப்பு: முக்கியத் தொழில் / சூட்சுமத் தொழில் வரிசை மட்டும் காட்டப்படுகிறது; மூல பஞ்சபட்சி கணக்கீடு மாற்றப்படவில்லை.");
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
                return period;
            }
        }
        return null;
    }

    private JSONObject currentSub(JSONArray subs, long timestamp) {
        if (subs == null) return null;
        for (int i = 0; i < subs.length(); i++) {
            JSONObject candidate = subs.optJSONObject(i);
            if (candidate == null) continue;
            long start = (long) candidate.optDouble("startTs", Long.MAX_VALUE);
            long end = (long) candidate.optDouble("endTs", Long.MIN_VALUE);
            if (timestamp >= start && timestamp < end) return candidate;
        }
        return null;
    }

    private long selectedTimestamp(JSONObject input) {
        String[] dateParts = input.optString("date").split("-");
        String[] timeParts = input.optString("time").split(":");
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
