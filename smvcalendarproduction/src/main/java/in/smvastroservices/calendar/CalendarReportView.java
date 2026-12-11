package in.smvastroservices.calendar;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TableLayout;
import android.widget.TableRow;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Draws the SMV CALENDAR report model (built by native-calendar-report.mjs) with native views.
 * Block types: kv, cards, table, text, subtitle, tags, chart, plus the interactive
 * Muhurtham and Rasi Palan slots that the Activity supplies.
 */
final class CalendarReportView {
    interface Slots {
        View muhurtham();
        View rasiPalan();
    }

    private final Context context;
    private final List<CalendarChartView> chartViews = new ArrayList<>();
    private final List<LazySection> lazySections = new ArrayList<>();
    private LinearLayout activeHost;
    private ScrollView activeViewport;
    private CalendarChartView.Style activeStyle = CalendarChartView.Style.SOUTH;
    private boolean activeEnglish;
    private Slots activeSlots;

    private static final class LazySection {
        final LinearLayout card;
        final LinearLayout body;
        final JSONObject data;
        boolean rendered;

        LazySection(LinearLayout card, LinearLayout body, JSONObject data) {
            this.card = card;
            this.body = body;
            this.data = data;
        }
    }

    CalendarReportView(Context context) { this.context = context; }

    void updateChartStyle(CalendarChartView.Style style) {
        activeStyle = style;
        for (java.util.Iterator<CalendarChartView> it = chartViews.iterator(); it.hasNext();) {
            CalendarChartView chart = it.next();
            if (chart.getParent() == null) it.remove();
            else chart.setStyle(style);
        }
    }

    void render(LinearLayout host, JSONArray sections, CalendarChartView.Style style,
                boolean english, Slots slots, ScrollView viewport) {
        host.removeAllViews();
        chartViews.clear();
        lazySections.clear();
        activeHost = host;
        activeViewport = viewport;
        activeStyle = style;
        activeEnglish = english;
        activeSlots = slots;
        if (sections == null) return;

        for (int i = 0; i < sections.length(); i++) {
            JSONObject section = sections.optJSONObject(i);
            if (section == null) continue;
            LinearLayout card = NativeUi.addSectionCard(host, context, section.optString("title"));
            LinearLayout body = new LinearLayout(context);
            body.setOrientation(LinearLayout.VERTICAL);
            card.addView(body, matchWrap());
            lazySections.add(new LazySection(card, body, section));
        }

        if (activeViewport != null) {
            activeViewport.setOnScrollChangeListener((view, scrollX, scrollY, oldScrollX, oldScrollY) ->
                    renderVisibleSections(scrollY));
        }
        host.post(() -> renderVisibleSections(activeViewport == null ? 0 : activeViewport.getScrollY()));
    }

    /** Only materialize report blocks near the visible part of the outer ScrollView. */
    void renderVisibleSections(int scrollY) {
        if (activeHost == null) return;
        if (activeViewport == null) {
            for (LazySection section : lazySections) renderSection(section);
            return;
        }
        int viewportHeight = Math.max(activeViewport.getHeight(), dp(420));
        int visibleTop = Math.max(0, scrollY - dp(72));
        int visibleBottom = scrollY + viewportHeight + dp(144);
        int[] hostWindowPosition = new int[2];
        int[] viewportWindowPosition = new int[2];
        activeHost.getLocationInWindow(hostWindowPosition);
        activeViewport.getLocationInWindow(viewportWindowPosition);
        int hostTop = hostWindowPosition[1] - viewportWindowPosition[1] + scrollY;
        boolean changed = false;
        for (LazySection section : lazySections) {
            if (section.rendered) continue;
            int top = hostTop + section.card.getTop();
            int bottom = top + Math.max(section.card.getHeight(), dp(54));
            if (top <= visibleBottom && bottom >= visibleTop) {
                renderSection(section);
                changed = true;
            }
        }
        if (changed) {
            LinearLayout host = activeHost;
            ScrollView viewport = activeViewport;
            host.post(() -> {
                if (host == activeHost && viewport == activeViewport) {
                    renderVisibleSections(viewport.getScrollY());
                }
            });
        }
    }

    private void renderSection(LazySection section) {
        if (section.rendered) return;
        section.body.removeAllViews();
        String sectionId = section.data.optString("id");
        boolean fullWidthTables = "hora".equals(sectionId) || "saturn".equals(sectionId);
        boolean plainSaturnKeyValues = "saturn".equals(sectionId);
        renderBlocks(section.body, section.data.optJSONArray("blocks"),
                activeStyle, activeEnglish, activeSlots, fullWidthTables, plainSaturnKeyValues);
        section.rendered = true;
    }

    void renderBlocks(LinearLayout card, JSONArray blocks, CalendarChartView.Style style, boolean english, Slots slots) {
        renderBlocks(card, blocks, style, english, slots, false);
    }

    private void renderBlocks(LinearLayout card, JSONArray blocks, CalendarChartView.Style style,
                              boolean english, Slots slots, boolean fullWidthTables) {
        renderBlocks(card, blocks, style, english, slots, fullWidthTables, false);
    }

    private void renderBlocks(LinearLayout card, JSONArray blocks, CalendarChartView.Style style,
                              boolean english, Slots slots, boolean fullWidthTables,
                              boolean plainKeyValues) {
        if (blocks == null) return;
        for (int j = 0; j < blocks.length(); j++) {
            JSONObject block = blocks.optJSONObject(j);
            if (block == null) continue;
            switch (block.optString("type")) {
                case "kv": keyValue(card, block.optJSONArray("rows"), fullWidthTables, plainKeyValues); break;
                case "cards": tiles(card, block.optJSONArray("items")); break;
                case "table": table(card, block.optJSONArray("head"), block.optJSONArray("rows"),
                        block.optJSONArray("rowTones"), fullWidthTables); break;
                case "subtitle": subtitle(card, block.optString("text")); break;
                case "tags": tags(card, block.optJSONArray("items")); break;
                case "chart": chart(card, block, style, english); break;
                case "muhurtham": if (slots != null) addFull(card, slots.muhurtham()); break;
                case "rasiPalan": if (slots != null) addFull(card, slots.rasiPalan()); break;
                default: text(card, block.optString("text"), block.optString("tone")); break;
            }
        }
    }

    private void keyValue(LinearLayout card, JSONArray rows, boolean fullWidth, boolean plainRows) {
        if (rows == null) return;
        if (plainRows) {
            plainKeyValue(card, rows);
            return;
        }
        TableLayout table = new TableLayout(context);
        table.setColumnStretchable(1, true);
        table.setColumnShrinkable(1, true);
        if (fullWidth) {
            table.setStretchAllColumns(true);
            table.setShrinkAllColumns(true);
            table.setColumnStretchable(0, true);
            table.setColumnShrinkable(0, true);
        }
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            TableRow tr = new TableRow(context);
            TextView key = NativeUi.tableCell(context, row.optString("label"), false, "");
            key.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD));
            if (fullWidth) {
                key.setMinWidth(0);
                key.setMaxWidth(Integer.MAX_VALUE);
                key.setMaxLines(4);
                key.setEllipsize(null);
                tr.addView(key, weightedCell(2, 0));
            } else {
                key.setMinWidth(dp(78));
                key.setMaxWidth(dp(132));
                key.setMaxLines(3);
                key.setEllipsize(TextUtils.TruncateAt.END);
                tr.addView(key, cell());
            }

            LinearLayout value = new LinearLayout(context);
            value.setOrientation(LinearLayout.VERTICAL);
            value.setPadding(dp(8), dp(7), dp(8), dp(7));
            GradientDrawable bg = new GradientDrawable();
            bg.setColor(NativeUi.toneFill(row.optString("tone")));
            bg.setStroke(dp(1), android.graphics.Color.parseColor("#A5D6A7"));
            value.setBackground(bg);
            TextView main = new TextView(context);
            main.setText(row.optString("value", "—"));
            main.setTextSize(14);
            if (fullWidth) {
                main.setMaxWidth(Integer.MAX_VALUE);
                main.setMaxLines(Integer.MAX_VALUE);
                main.setEllipsize(null);
            } else {
                main.setMaxWidth(dp(220));
                main.setMaxLines(5);
                main.setEllipsize(TextUtils.TruncateAt.END);
            }
            main.setTextColor(NativeUi.toneText(row.optString("tone")));
            value.addView(main);
            String tag = row.optString("tag");
            if (!tag.isEmpty()) {
                TextView badge = new TextView(context);
                badge.setText(tag);
                badge.setTextSize(11);
                badge.setTypeface(Typeface.DEFAULT_BOLD);
                badge.setTextColor(NativeUi.toneText(row.optString("tagTone")));
                badge.setPadding(dp(6), dp(1), dp(6), dp(1));
                GradientDrawable chip = new GradientDrawable();
                chip.setColor(NativeUi.toneFill(row.optString("tagTone")));
                chip.setCornerRadius(dp(10));
                badge.setBackground(chip);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(3);
                value.addView(badge, lp);
            }
            String sub = row.optString("sub");
            if (!sub.isEmpty()) {
                TextView detail = new TextView(context);
                detail.setText(sub);
                detail.setTextSize(12);
                if (fullWidth) {
                    detail.setMaxWidth(Integer.MAX_VALUE);
                    detail.setMaxLines(Integer.MAX_VALUE);
                    detail.setEllipsize(null);
                } else {
                    detail.setMaxWidth(dp(220));
                    detail.setMaxLines(4);
                    detail.setEllipsize(TextUtils.TruncateAt.END);
                }
                detail.setTextColor(NativeUi.MUTED);
                detail.setPadding(0, dp(3), 0, 0);
                value.addView(detail);
            }
            if (fullWidth) tr.addView(value, weightedCell(2, 1));
            else tr.addView(value, cell());
            table.addView(tr);
        }
        card.addView(table, matchWrap());
    }

    /** Saturn transit's four summary values stay in the same order without bordered boxes. */
    private void plainKeyValue(LinearLayout card, JSONArray rows) {
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            LinearLayout line = new LinearLayout(context);
            line.setOrientation(LinearLayout.HORIZONTAL);
            line.setGravity(Gravity.CENTER_VERTICAL);

            TextView label = new TextView(context);
            label.setText(row.optString("label"));
            label.setTextSize(14);
            label.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD));
            label.setTextColor(NativeUi.INK);
            label.setPadding(0, dp(5), dp(8), dp(5));
            label.setMaxLines(3);
            line.addView(label, new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.42f));

            TextView value = new TextView(context);
            value.setText(row.optString("value", "—"));
            value.setTextSize(14);
            value.setTextColor(NativeUi.INK);
            value.setPadding(dp(4), dp(5), 0, dp(5));
            value.setMaxLines(4);
            line.addView(value, new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.58f));

            card.addView(line, matchWrap());
        }
    }

    private void tiles(LinearLayout card, JSONArray items) {
        if (items == null) return;
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            LinearLayout tile = NativeUi.tile(context, item.optString("label"), item.optString("value"), item.optString("sub"), item.optString("tone"));
            LinearLayout.LayoutParams lp = matchWrap();
            lp.topMargin = dp(6);
            card.addView(tile, lp);
        }
    }

    void table(LinearLayout card, JSONArray head, JSONArray rows, JSONArray tones) {
        table(card, head, rows, tones, false);
    }

    private void table(LinearLayout card, JSONArray head, JSONArray rows, JSONArray tones, boolean fullWidth) {
        TableLayout table = new TableLayout(context);
        table.setShrinkAllColumns(false);
        if (fullWidth) {
            table.setStretchAllColumns(true);
            table.setShrinkAllColumns(true);
            int columns = head == null ? 0 : head.length();
            for (int c = 0; c < columns; c++) {
                table.setColumnStretchable(c, true);
                table.setColumnShrinkable(c, true);
            }
        }

        if (head != null) {
            TableRow tr = new TableRow(context);
            for (int c = 0; c < head.length(); c++) {
                TextView cellView = NativeUi.tableCell(context, head.optString(c), true, "", fullWidth);
                tr.addView(cellView, fullWidth ? weightedCell(head.length(), c) : cell());
            }
            table.addView(tr);
        }
        for (int r = 0; rows != null && r < rows.length(); r++) {
            JSONArray row = rows.optJSONArray(r);
            if (row == null) continue;
            String tone = tones == null ? "" : tones.optString(r, "");
            TableRow tr = new TableRow(context);
            for (int c = 0; c < row.length(); c++) {
                TextView cellView = NativeUi.tableCell(context, row.optString(c), false, tone, fullWidth);
                if ("current".equals(tone)) cellView.setTypeface(Typeface.DEFAULT_BOLD);
                tr.addView(cellView, fullWidth ? weightedCell(row.length(), c) : cell());
            }
            table.addView(tr);
        }

        if (fullWidth) {
            LinearLayout.LayoutParams lp = matchWrap();
            lp.topMargin = dp(4);
            card.addView(table, lp);
        } else {
            HorizontalScrollView scroll = new HorizontalScrollView(context);
            scroll.setFillViewport(true);
            scroll.setClipToPadding(false);
            scroll.setHorizontalScrollBarEnabled(true);
            scroll.setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);
            scroll.addView(table, new HorizontalScrollView.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            LinearLayout.LayoutParams lp = matchWrap();
            lp.topMargin = dp(4);
            card.addView(scroll, lp);
        }
    }

    private TableRow.LayoutParams weightedCell(int columns, int column) {
        float weight;
        if (columns == 2) {
            weight = column == 0 ? 0.42f : 0.58f;
        } else if (columns == 3) {
            // The Tamil "எண்" Hora header needs enough width to remain on one line.
            weight = column == 0 ? 0.18f : (column == 1 ? 0.34f : 0.48f);
        } else {
            weight = columns <= 0 ? 1f : 1f / columns;
        }
        return new TableRow.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, weight);
    }

    private void tags(LinearLayout card, JSONArray items) {
        if (items == null) return;
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            boolean holiday = "holiday".equals(item.optString("kind"));
            TextView chip = new TextView(context);
            chip.setText(item.optString("label"));
            chip.setTextSize(14);
            chip.setTypeface(Typeface.DEFAULT_BOLD);
            chip.setTextColor(holiday ? NativeUi.TONE_BAD_TEXT : NativeUi.TONE_GOOD_TEXT);
            chip.setPadding(dp(12), dp(6), dp(12), dp(6));
            GradientDrawable bg = new GradientDrawable();
            bg.setColor(holiday ? NativeUi.TONE_BAD_FILL : NativeUi.TONE_GOOD_FILL);
            bg.setCornerRadius(dp(16));
            chip.setBackground(bg);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(4);
            card.addView(chip, lp);
        }
    }

    @SuppressWarnings("unchecked")
    private void chart(LinearLayout card, JSONObject block, CalendarChartView.Style style, boolean english) {
        JSONArray bySign = block.optJSONArray("signs");
        List<String>[] signs = new List[12];
        for (int i = 0; i < 12; i++) {
            signs[i] = new ArrayList<>();
            JSONArray list = bySign == null ? null : bySign.optJSONArray(i);
            for (int k = 0; list != null && k < list.length(); k++) signs[i].add(list.optString(k));
        }
        CalendarChartView view = new CalendarChartView(context);
        view.setChart(style, block.optInt("lagna", -1), block.optString("title"), english, signs);
        chartViews.add(view);
        card.addView(view, matchWrap());
    }

    void subtitle(LinearLayout card, String value) {
        TextView view = new TextView(context);
        view.setText(value);
        NativeUi.styleLabel(view);
        view.setTextSize(15);
        view.setPadding(0, dp(12), 0, dp(4));
        card.addView(view, matchWrap());
    }

    void text(LinearLayout card, String value, String tone) {
        if (TextUtils.isEmpty(value)) return;
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(14);
        boolean emphasised = "good".equals(tone) || "bad".equals(tone);
        view.setTypeface(emphasised ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        view.setTextColor("info".equals(tone) ? NativeUi.MUTED : NativeUi.toneText(tone));
        view.setGravity(Gravity.START);
        view.setPadding(0, dp(4), 0, dp(4));
        card.addView(view, matchWrap());
    }

    private void addFull(LinearLayout card, View view) {
        if (view == null) return;
        if (view.getParent() instanceof ViewGroup) ((ViewGroup) view.getParent()).removeView(view);
        card.addView(view, matchWrap());
    }

    private TableRow.LayoutParams cell() {
        return new TableRow.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    static LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private int dp(float value) { return NativeUi.dpValue(context, value); }
}
