package in.smvastroservices.calendar;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Month grid: Gregorian day, Tamil solar day, sunrise Tithi number(s) (green waxing,
 * pink waning) and the first listed festival / vrat — the same cells as the website.
 */
final class CalendarMonthView {
    interface Listener {
        void onDate(String isoDate);
        void onShift(int months);
    }

    private final Context context;

    CalendarMonthView(Context context) { this.context = context; }

    void render(LinearLayout card, JSONObject month, String selectedDate, String today, Listener listener) {
        card.removeAllViews();
        if (month == null) return;
        LinearLayout titleRow = new LinearLayout(context);
        titleRow.setOrientation(LinearLayout.HORIZONTAL);
        titleRow.setGravity(Gravity.CENTER_VERTICAL);
        Button prev = new Button(context);
        prev.setText("‹");
        NativeUi.styleSmallButton(prev);
        prev.setOnClickListener(v -> listener.onShift(-1));
        Button next = new Button(context);
        next.setText("›");
        NativeUi.styleSmallButton(next);
        next.setOnClickListener(v -> listener.onShift(1));
        LinearLayout titles = new LinearLayout(context);
        titles.setOrientation(LinearLayout.VERTICAL);
        titles.setGravity(Gravity.CENTER_HORIZONTAL);
        TextView title = new TextView(context);
        title.setText(month.optString("title"));
        title.setTextSize(19);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(android.graphics.Color.parseColor("#1B5E20"));
        title.setGravity(Gravity.CENTER);
        TextView subtitle = new TextView(context);
        subtitle.setText(month.optString("subtitle"));
        subtitle.setTextSize(12);
        subtitle.setTextColor(NativeUi.MUTED);
        subtitle.setGravity(Gravity.CENTER);
        titles.addView(title);
        titles.addView(subtitle);
        titleRow.addView(prev);
        titleRow.addView(titles, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        titleRow.addView(next);
        card.addView(titleRow, CalendarReportView.matchWrap());

        LinearLayout weekRow = row();
        JSONArray weekdays = month.optJSONArray("weekdays");
        for (int i = 0; i < 7; i++) {
            TextView w = new TextView(context);
            w.setText(weekdays == null ? "" : weekdays.optString(i));
            w.setTextSize(12);
            w.setTypeface(Typeface.DEFAULT_BOLD);
            w.setGravity(Gravity.CENTER);
            w.setTextColor(i == 0 ? NativeUi.SUNDAY_TEXT : NativeUi.MUTED);
            w.setPadding(0, dp(10), 0, dp(6));
            weekRow.addView(w, weight());
        }
        card.addView(weekRow, CalendarReportView.matchWrap());

        JSONArray days = month.optJSONArray("days");
        int first = month.optInt("firstWeekday", 0);
        int total = days == null ? 0 : days.length();
        int cells = ((first + total + 6) / 7) * 7;
        LinearLayout week = null;
        for (int index = 0; index < cells; index++) {
            if (index % 7 == 0) {
                week = row();
                card.addView(week, CalendarReportView.matchWrap());
            }
            int dayIndex = index - first;
            if (dayIndex < 0 || dayIndex >= total) {
                week.addView(new TextView(context), weight());
                continue;
            }
            JSONObject day = days.optJSONObject(dayIndex);
            week.addView(cell(day, selectedDate, today, listener), weight());
        }
    }

    private LinearLayout cell(JSONObject day, String selectedDate, String today, Listener listener) {
        String iso = day.optString("date");
        boolean selected = iso.equals(selectedDate);
        boolean isToday = iso.equals(today);
        LinearLayout box = new LinearLayout(context);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(2), dp(3), dp(2), dp(3));
        box.setMinimumHeight(dp(82));
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(8));
        bg.setColor(selected ? NativeUi.SELECTED_DAY_FILL : android.graphics.Color.WHITE);
        bg.setStroke(dp(selected || isToday ? 2 : 1), selected ? NativeUi.SELECTED_DAY_STROKE
                : isToday ? NativeUi.ACCENT : android.graphics.Color.parseColor("#C5E1A5"));
        box.setBackground(bg);
        box.setFocusable(true);
        StringBuilder accessibilityLabel = new StringBuilder("Date ").append(day.optInt("day"));
        String tamilDayForA11y = day.optString("tamilDay");
        if (!tamilDayForA11y.isEmpty()) accessibilityLabel.append(", Tamil day ").append(tamilDayForA11y);
        JSONArray a11yTithis = day.optJSONArray("tithis");
        if (a11yTithis != null && a11yTithis.length() > 0) accessibilityLabel.append(", Tithi ").append(TextUtils.join(", ", toStringList(a11yTithis)));
        JSONArray a11yEvents = day.optJSONArray("events");
        if (a11yEvents != null && a11yEvents.length() > 0) accessibilityLabel.append(", ").append(TextUtils.join(", ", toStringList(a11yEvents)));
        if (selected) accessibilityLabel.append(", selected");
        if (isToday) accessibilityLabel.append(", today");
        box.setContentDescription(accessibilityLabel.toString());
        box.setOnClickListener(v -> listener.onDate(iso));

        TextView number = new TextView(context);
        number.setText(String.valueOf(day.optInt("day")));
        number.setTextSize(17);
        number.setTypeface(Typeface.DEFAULT_BOLD);
        number.setGravity(Gravity.CENTER);
        number.setIncludeFontPadding(false);
        number.setTextColor(day.optBoolean("sunday") || day.optBoolean("holiday") ? NativeUi.SUNDAY_TEXT : NativeUi.INK);
        box.addView(number);

        TextView tamil = new TextView(context);
        tamil.setText(day.optString("tamilDay", "—"));
        tamil.setTextSize(12);
        tamil.setGravity(Gravity.CENTER);
        tamil.setMaxLines(1);
        tamil.setEllipsize(TextUtils.TruncateAt.END);
        tamil.setIncludeFontPadding(false);
        tamil.setTextColor(NativeUi.INK);
        box.addView(tamil);

        JSONArray tithis = day.optJSONArray("tithis");
        LinearLayout tithiRow = new LinearLayout(context);
        tithiRow.setGravity(Gravity.CENTER);
        for (int i = 0; tithis != null && i < tithis.length(); i++) {
            int n = tithis.optInt(i);
            TextView t = new TextView(context);
            t.setText((i > 0 ? "·" : "") + n);
            t.setTextSize(11);
            t.setIncludeFontPadding(false);
            t.setTextColor(n >= 16 ? NativeUi.KRISHNA_TEXT : NativeUi.SHUKLA_TEXT);
            tithiRow.addView(t);
        }
        box.addView(tithiRow);

        JSONArray events = day.optJSONArray("events");
        if (events != null && events.length() > 0) {
            TextView ev = new TextView(context);
            ev.setText(events.optString(0) + (events.length() > 1 ? " +" + (events.length() - 1) : ""));
            ev.setTextSize(10);
            ev.setIncludeFontPadding(false);
            ev.setMaxLines(2);
            ev.setEllipsize(TextUtils.TruncateAt.END);
            ev.setGravity(Gravity.CENTER);
            ev.setTextColor(NativeUi.MUTED);
            box.addView(ev);
        }
        return box;
    }

    private List<String> toStringList(JSONArray values) {
        List<String> result = new ArrayList<>();
        for (int i = 0; i < values.length(); i++) result.add(values.optString(i));
        return result;
    }

    private LinearLayout row() {
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        return row;
    }

    private LinearLayout.LayoutParams weight() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lp.setMargins(dp(2), dp(2), dp(2), dp(2));
        return lp;
    }

    private int dp(float value) { return NativeUi.dpValue(context, value); }
}
