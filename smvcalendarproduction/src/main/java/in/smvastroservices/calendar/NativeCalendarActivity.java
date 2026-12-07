package in.smvastroservices.calendar;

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
    private LinearLayout results;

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
        NativeUi.styleScroll(scroll);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);
        NativeUi.addHeader(page, this, "SMV CALENDAR", "தினசரி பஞ்சாங்கம் • Daily Panchangam  |  முழுமையான Offline கணக்கீடு");

        LinearLayout form = NativeUi.newCard(this);
        NativeUi.addCardTitle(form, "நாள் & இடம்", "Date, time and place");
        String today = new SimpleDateFormat("dd/MM/yyyy", Locale.US).format(new Date());
        String currentTime = new SimpleDateFormat("hh:mm:ss a", Locale.US).format(new Date()).toUpperCase(Locale.US);
        LinearLayout[] when = NativeUi.addColumns(form, this);
        date = NativeUi.field(this, when[0], "தேதி / Date", today);
        time = NativeUi.field(this, when[1], "உள்ளூர் நேரம் / Time", currentTime);
        NativeInputParser.attachDateMask(date);
        NativeInputParser.attachTimeMask(time);
        date.setInputType(InputType.TYPE_CLASS_NUMBER);
        LinearLayout[] where = NativeUi.addColumns(form, this);
        latitude = NativeUi.field(this, where[0], "அட்சரேகை / Latitude", "11.23");
        longitude = NativeUi.field(this, where[1], "தீர்க்கரேகை / Longitude", "78.88");
        int decimal = InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL | InputType.TYPE_NUMBER_FLAG_SIGNED;
        latitude.setInputType(decimal);
        longitude.setInputType(decimal);
        timezone = NativeUi.field(this, form, "நேர மண்டலம் / Time zone", TimeZone.getDefault().getID());
        NativeUi.addCard(page, form);

        calculate = new Button(this);
        calculate.setText("பஞ்சாங்கம் கணக்கிடு  •  Calculate");
        NativeUi.styleButton(calculate);
        calculate.setEnabled(false);
        page.addView(calculate, params());
        status = text("கணக்கீட்டு இயந்திரம் தயாராகிறது…", 14, false);
        NativeUi.styleStatus(status);
        NativeUi.addGap(page, this, 14);
        page.addView(status);
        NativeUi.addGap(page, this, 14);
        output = text("கணக்கீடு செய்த பிறகு பஞ்சாங்க விவரங்கள் இங்கே காட்டப்படும்.", 14, false);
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
        status.setText("பஞ்சாங்கம் மற்றும் பஞ்சபட்சி கணக்கிடப்படுகிறது…");
        try {
            JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                    time.getText().toString(), latitude.getText().toString(),
                    longitude.getText().toString(), timezone.getText().toString(), "ta", "");
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                calculate.setEnabled(true);
                if (error != null) {
                    status.setText("கணக்கீடு தோல்வியடைந்தது");
                    results.removeAllViews();
                    output.setVisibility(View.VISIBLE);
                    output.setText(rootMessage(error));
                    return;
                }
                status.setText("கணக்கீடு முடிந்தது • Offline");
                try {
                    renderResult(result, input);
                } catch (RuntimeException renderError) {
                    results.removeAllViews();
                    output.setVisibility(View.VISIBLE);
                    output.setText(rootMessage(renderError));
                }
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
            status.setText("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும்.");
        }
    }

    // ------------------------------------------------------------------
    // Native card presentation (no WebView, no HTML)
    // ------------------------------------------------------------------

    private void renderResult(JSONObject result, JSONObject input) {
        results.removeAllViews();
        output.setVisibility(View.GONE);
        int offset = input.optInt("utcOffsetMinutes", 330);
        addPanchangCard(result);
        addPakshiCard(result, input, offset);
    }

    private void addPanchangCard(JSONObject result) {
        JSONObject p = result.optJSONObject("panchang");
        LinearLayout card = NativeUi.newCard(this);
        NativeUi.addCardTitle(card, "தினசரி பஞ்சாங்கம்",
                "Daily Panchangam • " + date.getText() + "  " + time.getText());
        if (p == null) {
            card.addView(NativeUi.text(this, "பஞ்சாங்க விவரம் கிடைக்கவில்லை.", 14, NativeUi.MUTED, false));
            NativeUi.addCard(results, card);
            return;
        }
        JSONObject tithi = p.optJSONObject("tithi");
        JSONObject nakshatra = p.optJSONObject("nakshatra");
        JSONObject yoga = p.optJSONObject("yoga");
        JSONObject karana = p.optJSONObject("karana");
        NativeUi.addTileRow(card,
                NativeUi.tile(this, "வாரம்", p.optString("vara"), NativeUi.GOLD_SOFT),
                NativeUi.tile(this, "திதி", tithi == null ? "—" : tithi.optString("name"), NativeUi.GOLD_SOFT));
        NativeUi.addTileRow(card,
                NativeUi.tile(this, "நட்சத்திரம்", nakshatra == null ? "—"
                        : nakshatra.optString("name") + " • பாதம் " + nakshatra.optString("pada"), NativeUi.SLATE_SOFT),
                NativeUi.tile(this, "யோகம்", yoga == null ? "—" : yoga.optString("name"), NativeUi.SLATE_SOFT));
        NativeUi.addTileRow(card,
                NativeUi.tile(this, "கரணம்", karana == null ? "—" : karana.optString("name"), NativeUi.INFO_SOFT),
                NativeUi.tile(this, "🌅 உதயம்", result.optString("sunrise"), NativeUi.INFO_SOFT),
                NativeUi.tile(this, "🌇 அஸ்தமனம்", result.optString("sunset"), NativeUi.INFO_SOFT));
        NativeUi.addCard(results, card);
    }

    private void addPakshiCard(JSONObject result, JSONObject input, int offset) {
        JSONObject pakshi = result.optJSONObject("panchaPakshi");
        LinearLayout card = NativeUi.newCard(this);
        NativeUi.addCardTitle(card, "பஞ்சபட்சி நிலை", "Pancha Pakshi");
        if (pakshi == null) {
            card.addView(NativeUi.text(this, "பஞ்சபட்சி விவரம் கிடைக்கவில்லை.", 14, NativeUi.MUTED, false));
            NativeUi.addCard(results, card);
            return;
        }
        JSONObject model = pakshi.optJSONObject("model");
        if (model == null) {
            card.addView(NativeUi.text(this, "பஞ்சபட்சி அட்டவணை கிடைக்கவில்லை.", 14, NativeUi.MUTED, false));
            NativeUi.addCard(results, card);
            return;
        }
        int padu = model.optInt("paduPakshi", -1);
        long selectedTs = selectedTimestamp(input);

        LinearLayout chips = new LinearLayout(this);
        chips.setOrientation(LinearLayout.HORIZONTAL);
        boolean waxing = "valar".equals(pakshi.optString("paksha"));
        TextView paksha = NativeUi.chip(this, "பக்ஷம்: " + (waxing ? "வளர்பிறை" : "தேய்பிறை"),
                waxing ? NativeUi.GOOD : NativeUi.GOLD_DARK, waxing ? NativeUi.GOOD_SOFT : NativeUi.GOLD_SOFT);
        TextView paduChip = NativeUi.chip(this, "படுபட்சி: " + birdName(padu), NativeUi.BAD, NativeUi.BAD_SOFT);
        chips.addView(paksha);
        LinearLayout.LayoutParams gap = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        gap.leftMargin = dp(8);
        chips.addView(paduChip, gap);
        card.addView(chips, params());

        TextView selected = NativeUi.text(this, "தேர்ந்தெடுத்த நேரம்: " + formatLocalTime(selectedTs, offset),
                12.5f, NativeUi.MUTED, false);
        selected.setPadding(dp(2), dp(10), 0, dp(4));
        card.addView(selected);
        TextView heading = NativeUi.text(this, "தற்போதைய பறவைத் தொழில்கள்", 14.5f, NativeUi.INK, true);
        heading.setPadding(dp(2), dp(8), 0, dp(8));
        card.addView(heading);

        JSONArray birds = model.optJSONArray("birds");
        if (birds != null) {
            for (int i = 0; i < birds.length(); i++) {
                JSONObject bird = birds.optJSONObject(i);
                if (bird == null) continue;
                int birdIndex = bird.optInt("bird", -1);
                JSONObject current = currentPeriod(bird.optJSONArray("periods"), selectedTs);
                if (current == null) continue;
                JSONObject sub = currentSub(current.optJSONArray("sub"), selectedTs);
                addBirdRow(card, birdIndex, birdIndex == padu, current, sub, offset);
            }
        }
        TextView note = NativeUi.text(this,
                "குறிப்பு: முக்கியத் தொழில் / சூட்சுமத் தொழில் வரிசை மட்டும் காட்டப்படுகிறது; மூல பஞ்சபட்சி கணக்கீடு மாற்றப்படவில்லை.",
                11.5f, NativeUi.MUTED, false);
        note.setPadding(dp(2), dp(6), 0, 0);
        card.addView(note);
        NativeUi.addCard(results, card);
    }

    private void addBirdRow(LinearLayout card, int birdIndex, boolean padu, JSONObject current, JSONObject sub, int offset) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setPadding(dp(12), dp(10), dp(12), dp(11));
        row.setBackground(NativeUi.shape(this, padu ? NativeUi.BAD_SOFT : NativeUi.CREAM, Color.TRANSPARENT, 14));

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView name = NativeUi.text(this, birdName(birdIndex), 15.5f, padu ? NativeUi.BAD : NativeUi.INK, true);
        top.addView(name, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        int main = current.optInt("activity", -1);
        top.addView(NativeUi.chip(this, activityName(main), activityColor(main), activityFill(main)));
        if (sub != null) {
            int subActivity = sub.optInt("activity", -1);
            TextView subChip = NativeUi.chip(this, "/ " + activityName(subActivity),
                    activityColor(subActivity), activityFill(subActivity));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.leftMargin = dp(6);
            top.addView(subChip, lp);
        }
        row.addView(top);
        TextView range = NativeUi.text(this,
                formatLocalTime((long) current.optDouble("startTs"), offset) + " – "
                        + formatLocalTime((long) current.optDouble("endTs"), offset),
                12, NativeUi.MUTED, false);
        range.setPadding(0, dp(4), 0, 0);
        row.addView(range);
        LinearLayout.LayoutParams rowParams = params();
        rowParams.bottomMargin = dp(8);
        card.addView(row, rowParams);
    }

    private int activityColor(int activity) {
        int[] colors = {NativeUi.GOOD, NativeUi.ACCENT, NativeUi.GOLD_DARK, Color.rgb(71, 85, 105), NativeUi.BAD};
        return activity >= 0 && activity < colors.length ? colors[activity] : NativeUi.MUTED;
    }

    private int activityFill(int activity) {
        int[] fills = {NativeUi.GOOD_SOFT, NativeUi.INFO_SOFT, NativeUi.GOLD_SOFT, NativeUi.SLATE_SOFT, NativeUi.BAD_SOFT};
        return activity >= 0 && activity < fills.length ? fills[activity] : NativeUi.SLATE_SOFT;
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

// Calendar presentation uses native Android views; calculation output remains provided by the offline runtime.
