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
import java.util.Calendar;
import java.util.GregorianCalendar;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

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

    /**
     * Draw the target month immediately while its Panchang details are being
     * calculated. The real monthGrid result replaces these date-only cells.
     */
    void renderPlaceholder(LinearLayout card, int year, int month, String selectedDate,
                           String today, boolean english, Listener listener) {
        try {
            String[] months = english
                    ? new String[]{"January", "February", "March", "April", "May", "June",
                        "July", "August", "September", "October", "November", "December"}
                    : new String[]{"ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்",
                        "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"};
            String[] weekdays = english
                    ? new String[]{"SU", "MO", "TU", "WE", "TH", "FR", "SA"}
                    : new String[]{"ஞா", "தி", "செ", "பு", "வி", "வெ", "ச"};
            GregorianCalendar calendar = new GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US);
        calendar.setGregorianChange(new java.util.Date(Long.MIN_VALUE));
            calendar.clear();
            calendar.set(year, month - 1, 1);
            int firstWeekday = calendar.get(Calendar.DAY_OF_WEEK) - 1;
            int totalDays = calendar.getActualMaximum(Calendar.DAY_OF_MONTH);

            JSONObject placeholder = new JSONObject();
            placeholder.put("title", months[month - 1] + " " + year);
            placeholder.put("subtitle", "");
            JSONArray weekdayRows = new JSONArray();
            for (String weekday : weekdays) weekdayRows.put(weekday);
            placeholder.put("weekdays", weekdayRows);
            placeholder.put("firstWeekday", firstWeekday);

            JSONArray days = new JSONArray();
            for (int day = 1; day <= totalDays; day++) {
                String iso = String.format(Locale.US, "%04d-%02d-%02d", year, month, day);
                JSONObject item = new JSONObject();
                item.put("date", iso);
                item.put("day", day);
                item.put("tamilDay", "");
                item.put("tithis", new JSONArray());
                item.put("events", new JSONArray());
                item.put("holiday", false);
                item.put("sunday", (firstWeekday + day - 1) % 7 == 0);
                days.put(item);
            }
            placeholder.put("days", days);
            render(card, placeholder, selectedDate, today, listener);
        } catch (Exception error) {
            card.removeAllViews();
            TextView fallback = new TextView(context);
            fallback.setText(month + "/" + year);
            fallback.setTextColor(NativeUi.INK);
            fallback.setTextSize(16);
            card.addView(fallback, CalendarReportView.matchWrap());
        }
    }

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
        title.setTextSize(20);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(android.graphics.Color.parseColor("#1B5E20"));
        title.setGravity(Gravity.CENTER);
        TextView subtitle = new TextView(context);
        subtitle.setText(month.optString("subtitle"));
        subtitle.setTextSize(12);
        subtitle.setTextColor(NativeUi.GOLD);
        subtitle.setTypeface(Typeface.DEFAULT_BOLD);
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
        box.setPadding(dp(2), dp(2), dp(2), dp(2));
        box.setMinimumHeight(dp(68));
        box.setElevation(selected ? dp(3) : 0);
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(14));
        boolean sundayCell = day.optBoolean("sunday");
        bg.setColor(selected ? NativeUi.SELECTED_DAY_FILL
                : isToday ? android.graphics.Color.parseColor("#E6F3EA")
                : sundayCell ? android.graphics.Color.parseColor("#FFF5F3")
                : android.graphics.Color.WHITE);
        bg.setStroke(dp(selected || isToday ? 2 : 1), selected ? NativeUi.SELECTED_DAY_STROKE
                : isToday ? NativeUi.ACCENT : android.graphics.Color.parseColor("#ECE6D2"));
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
        number.setTextSize(16);
        number.setTypeface(Typeface.DEFAULT_BOLD);
        number.setGravity(Gravity.CENTER);
        number.setIncludeFontPadding(false);
        number.setTextColor(day.optBoolean("sunday") || day.optBoolean("holiday") ? NativeUi.SUNDAY_TEXT : NativeUi.INK);
        box.addView(number);

        TextView tamil = new TextView(context);
        tamil.setText(day.optString("tamilDay", ""));
        tamil.setTextSize(10);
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
            t.setTextSize(10);
            t.setIncludeFontPadding(false);
            t.setTextColor(n >= 16 ? NativeUi.KRISHNA_TEXT : NativeUi.SHUKLA_TEXT);
            tithiRow.addView(t);
        }
        box.addView(tithiRow);

        JSONArray events = day.optJSONArray("events");
        if (events != null && events.length() > 0) {
            TextView ev = new TextView(context);
            ev.setText(events.optString(0) + (events.length() > 1 ? " +" + (events.length() - 1) : ""));
            ev.setTextSize(9);
            ev.setIncludeFontPadding(false);
            ev.setMaxLines(1);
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
