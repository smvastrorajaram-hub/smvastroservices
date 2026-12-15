package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TableLayout;
import android.widget.TableRow;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Native Marriage Matching report. It only draws the JSON produced by the offline JavaScript engine:
 * Basic Nakshatra Porutham, the Deep Marriage Matching Analysis (with its 15-year couple forecast) and the
 * marriage-relevant life results of both partners. No Horoscope analysis, remedies or mantras are drawn here.
 * Switching தமிழ் / English re-renders the result of the same engine in the other language.
 */
final class MarriageReport {
    private static final int GREEN = Color.parseColor("#2E7D32");
    private static final int AMBER = Color.parseColor("#B8860B");
    private static final int RED = Color.parseColor("#A80000");
    private static final String[] MONTHS_EN = {"Jan", "Feb", "Mar", "Apr", "May", "Jun",
            "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
    private static final String[] MONTHS_TA = {"ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்",
            "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"};

    private final Context context;
    private final LinearLayout host;
    private boolean en;
    private boolean pdfLayout;
    private String pdfPartner;
    private LinearLayout brideLifeHost;
    private LinearLayout groomLifeHost;
    private final String[] partnerNames = {"", ""};
    private static final java.util.regex.Pattern YEAR_HEADING = java.util.regex.Pattern.compile(
            "^((?:Year\\s+\\d+|\\d+-ஆம் ஆண்டு)\\s*\\([^)]*\\))\\s*[:—-]?\\s*(.*)$", java.util.regex.Pattern.DOTALL);

    MarriageReport(Context context, LinearLayout host) {
        this.context = context;
        this.host = host;
    }

    private String t(String ta, String english) { return en ? english : ta; }

    private int dp(float value) { return NativeUi.dpValue(context, value); }

    /** Compatibility overload: the Predictions flow includes both partners' life results. */
    void render(JSONObject result, boolean english, boolean expandAll) {
        render(result, english, expandAll, true, null);
    }

    /** Draws the matching report; pdfPartner limits a PDF to one partner's life-results section. */
    void render(JSONObject result, boolean english, boolean expandAll, boolean includeLifeResults) {
        render(result, english, expandAll, includeLifeResults, null);
    }

    void render(JSONObject result, boolean english, boolean expandAll,
                boolean includeLifeResults, String pdfPartner) {
        en = english;
        pdfLayout = expandAll;
        this.pdfPartner = pdfPartner;
        host.removeAllViews();
        brideLifeHost = null;
        groomLifeHost = null;
        if (result == null || !result.optBoolean("ok")) {
            note(host, t("பொருத்த விவரம் கிடைக்கவில்லை.", "Matching result is unavailable."));
            return;
        }
        JSONObject porutham = result.optJSONObject("porutham");
        if ("star".equals(result.optString("mode"))) {
            LinearLayout card = NativeUi.addSectionCard(host, context,
                    t("நட்சத்திரப் பொருத்தங்கள்", "Nakshatra Poruthams"));
            note(card, t("இது தேர்ந்தெடுத்த ராசி + நட்சத்திரத்தை மட்டும் கொண்ட பொருத்தம். பிறந்த விவரங்களுடன் கணக்கிட்டால் ஆழ்ந்த திருமணப் பொருத்த ஆய்வும் 15 ஆண்டுக் கணிப்பும் கிடைக்கும்.",
                    "This match uses only the selected Rasi and Nakshatra. Enter both birth details to get the Deep Marriage Matching Analysis and the 15-year forecast."));
            if (porutham != null) poruthamBlock(card, porutham, null, null);
            return;
        }
        if ("basicBirth".equals(result.optString("mode"))) {
            JSONObject bride = result.optJSONObject("bride");
            JSONObject groom = result.optJSONObject("groom");
            partnerNames[0] = bride == null ? "" : bride.optString("name");
            partnerNames[1] = groom == null ? "" : groom.optString("name");
            couple(bride, groom);
            LinearLayout basic = NativeUi.addSectionCard(host, context,
                    t("நட்சத்திரப் பொருத்தங்கள்", "Nakshatra Poruthams"));
            if (porutham != null) poruthamBlock(basic, porutham, bride, groom);
            basicSummaryBlock(result.optJSONObject("deepSummary"));
            return;
        }
        JSONObject bride = result.optJSONObject("bride");
        JSONObject groom = result.optJSONObject("groom");
        partnerNames[0] = bride == null ? "" : bride.optString("name");
        partnerNames[1] = groom == null ? "" : groom.optString("name");
        couple(bride, groom);
        LinearLayout basic = NativeUi.addSectionCard(host, context,
                t("நட்சத்திரப் பொருத்தம் (அடிப்படை)", "Basic Nakshatra Porutham"));
        if (porutham != null) poruthamBlock(basic, porutham, bride, groom);
        JSONObject deep = result.optJSONObject("deep");
        if (deep != null) deepBlock(deep);
        if (includeLifeResults) lifeContainers(bride, groom);
    }

    // ---------------------------------------------------------------- couple summary

    private void couple(JSONObject bride, JSONObject groom) {
        LinearLayout card = NativeUi.addSectionCard(host, context, t("மணமக்கள் விவரம்", "Couple Details"));
        if (bride == null || groom == null) return;
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{"", t("மணமகள்", "Bride"), t("மணமகன்", "Groom")});
        rows.add(new String[]{t("பெயர்", "Name"), bride.optString("name"), groom.optString("name")});
        rows.add(new String[]{t("பிறந்த தேதி", "Birth date"), shownDate(bride.optString("date")), shownDate(groom.optString("date"))});
        rows.add(new String[]{t("பிறந்த நேரம்", "Birth time"), bride.optString("time"), groom.optString("time")});
        rows.add(new String[]{t("பிறந்த இடம்", "Birth place"), bride.optString("place"), groom.optString("place")});
        rows.add(new String[]{t("லக்னம்", "Lagna"), bride.optString("lagna"), groom.optString("lagna")});
        rows.add(new String[]{t("சந்திர ராசி", "Moon sign"), bride.optString("moonRasi"), groom.optString("moonRasi")});
        rows.add(new String[]{t("நட்சத்திரம் / பாதம்", "Nakshatra / Pada"),
                bride.optString("nakshatra") + " / " + bride.optInt("pada"),
                groom.optString("nakshatra") + " / " + groom.optInt("pada")});
        table(card, rows, null, -1);
    }

    private static String shownDate(String iso) {
        if (iso == null || iso.length() < 10) return iso == null ? "" : iso;
        return iso.substring(8, 10) + "/" + iso.substring(5, 7) + "/" + iso.substring(0, 4);
    }

    // ---------------------------------------------------------------- basic porutham

    private void poruthamBlock(LinearLayout card, JSONObject p, JSONObject bride, JSONObject groom) {
        int total = p.optInt("total", 10);
        int score = p.optInt("score", 0);
        verdictLine(card, t("பொருத்தங்கள்: ", "Poruthams: ") + score + " / " + total,
                score >= 7 ? GREEN : (score >= 5 ? AMBER : RED));

        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("பொருத்தம்", "Porutham"), t("முடிவு", "Result"), t("விவரம்", "Detail")});
        List<Boolean> flags = new ArrayList<>();
        flags.add(null);
        JSONArray list = p.optJSONArray("rows");
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject row = list.optJSONObject(i);
            if (row == null) continue;
            boolean ok = row.optBoolean("ok");
            rows.add(new String[]{row.optString("name"),
                    ok ? t("பொருத்தம்", "MATCH") : t("பொருத்தமில்லை", "NO MATCH"),
                    row.optString("detail")});
            flags.add(ok);
        }
        JSONObject nadi = p.optJSONObject("nadi");
        if (nadi != null) {
            rows.add(new String[]{nadi.optString("label", t("நாடி", "Nadi")),
                    nadi.optBoolean("ok") ? t("பொருத்தம்", "MATCH") : t("ஆய்வு தேவை", "REVIEW"),
                    nadi.optString("detail") + (nadi.optString("verdict").isEmpty() ? "" : "\n" + nadi.optString("verdict"))});
            flags.add(nadi.optBoolean("ok"));
        }
        table(card, rows, flags, 1);

        JSONObject reading = p.optJSONObject("reading");
        if (reading != null) {
            subTitle(card, reading.optString("title",
                    t("நட்சத்திரப் பொருத்தத்தின் பலன்கள்", "Implications for married life")));
            JSONArray lines = reading.optJSONArray("lines");
            for (int i = 0; lines != null && i < lines.length(); i++) {
                paragraph(card, lines.optString(i));
            }
        }
        JSONArray notes = p.optJSONArray("notes");
        if (notes != null && notes.length() > 0) {
            LinearLayout body = collapsible(card,
                    t("ஒவ்வொரு பொருத்தத்தின் விளக்கம்", "Explanation of each Porutham"), true, false);
            for (int i = 0; i < notes.length(); i++) {
                JSONObject n = notes.optJSONObject(i);
                if (n == null) continue;
                TextView name = new TextView(context);
                name.setText((n.optBoolean("ok") ? "✔ " : "✖ ") + n.optString("name"));
                name.setTextColor(n.optBoolean("ok") ? GREEN : RED);
                name.setTextSize(15);
                name.setTypeface(Typeface.create("serif", Typeface.BOLD));
                name.setPadding(0, dp(10), 0, dp(2));
                body.addView(name, matchWrap());
                paragraph(body, n.optString("text"));
                if (!n.optString("detail").isEmpty()) note(body, n.optString("detail"));
            }
        }
    }

    // ---------------------------------------------------------------- deep analysis

    private void basicSummaryBlock(JSONObject summary) {
        if (summary == null) return;
        LinearLayout card = NativeUi.addSectionCard(host, context,
                t("திருமணப் பொருத்த மதிப்பீடு", "Marriage Compatibility Assessment"));
        JSONObject verdict = summary.optJSONObject("verdict");
        if (verdict != null) {
            double score = verdict.optDouble("score", 0);
            verdictLine(card, verdict.optString("name") + "  (" + oneDecimal(score) + " / 10)",
                    score >= 7 ? GREEN : (score >= 5 ? AMBER : RED));
        }
        JSONArray pillars = summary.optJSONArray("pillars");
        if (pillars != null && pillars.length() > 0) {
            subTitle(card, t("ஏழு அம்ச மதிப்பெண்கள்", "Seven Aspect Scores"));
            for (int i = 0; i < pillars.length(); i++) {
                JSONObject pillar = pillars.optJSONObject(i);
                if (pillar != null) pillarBar(card, pillar.optString("name"), pillar.optDouble("score", 0));
            }
        }
        JSONArray sections = summary.optJSONArray("sections");
        boolean foundSummary = false;
        for (int i = 0; sections != null && i < sections.length(); i++) {
            JSONObject section = sections.optJSONObject(i);
            if (section == null || !"summary".equals(section.optString("id"))) continue;
            foundSummary = true;
            LinearLayout body = collapsible(card,
                    section.optString("title", t("ஒட்டுமொத்த சுருக்கம்", "Overall Summary")),
                    false, true);
            JSONArray paragraphs = section.optJSONArray("paragraphs");
            for (int k = 0; paragraphs != null && k < paragraphs.length(); k++) {
                paragraph(body, paragraphs.optString(k));
            }
        }
        if (!foundSummary) note(card, t("ஒட்டுமொத்த சுருக்கத் தகவல் கிடைக்கவில்லை.",
                "The overall summary is not available for this chart pair."));
    }

    private void deepBlock(JSONObject deep) {
        LinearLayout card = NativeUi.addSectionCard(host, context,
                t("ஆழ்ந்த திருமணப் பொருத்த ஆய்வு", "Deep Marriage Matching Analysis"));
        JSONObject verdict = deep.optJSONObject("verdict");
        if (verdict != null) {
            double score = verdict.optDouble("score", 0);
            verdictLine(card, verdict.optString("name") + "  (" + oneDecimal(score) + " / 10)",
                    score >= 7 ? GREEN : (score >= 5 ? AMBER : RED));
        }
        JSONArray pillars = deep.optJSONArray("pillars");
        if (pillars != null && pillars.length() > 0) {
            subTitle(card, t("ஏழு அம்ச மதிப்பெண்கள்", "Seven-pillar scores"));
            for (int i = 0; i < pillars.length(); i++) {
                JSONObject pillar = pillars.optJSONObject(i);
                if (pillar != null) pillarBar(card, pillar.optString("name"), pillar.optDouble("score", 0));
            }
        }
        JSONArray sections = deep.optJSONArray("sections");
        for (int i = 0; sections != null && i < sections.length(); i++) {
            JSONObject section = sections.optJSONObject(i);
            if (section == null) continue;
            String id = section.optString("id");
            LinearLayout body = collapsible(card, section.optString("title"), false, "summary".equals(id));
            JSONArray paragraphs = section.optJSONArray("paragraphs");
            boolean yearsSection = "f15_years".equals(id);
            if (yearsSection) yearsTable(body, deep.optJSONArray("years15"));
            for (int k = 0; paragraphs != null && k < paragraphs.length(); k++) {
                String text = paragraphs.optString(k);
                if (yearsSection) {
                    java.util.regex.Matcher m = YEAR_HEADING.matcher(text);
                    if (m.matches()) {
                        paragraphBold(body, m.group(1));
                        paragraph(body, splitPartners(m.group(2)));
                        continue;
                    }
                }
                paragraph(body, text);
            }
        }
    }

    /** English year paragraphs run both partners together; put each partner on its own line. */
    private String splitPartners(String text) {
        String value = text == null ? "" : text;
        for (String name : partnerNames) {
            if (name == null || name.isEmpty()) continue;
            value = value.replace(" " + name + " (age", "\n" + name + " (age");
        }
        return value;
    }

    private void yearsTable(LinearLayout body, JSONArray years) {
        if (years == null || years.length() == 0) return;
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("ஆண்டு", "Year"), t("காலம்", "Period"), t("மதிப்பெண்", "Score"), t("ஆதரவு", "Support")});
        List<Boolean> flags = new ArrayList<>();
        flags.add(null);
        for (int i = 0; i < years.length(); i++) {
            JSONObject y = years.optJSONObject(i);
            if (y == null) continue;
            String level = y.optString("lvl");
            String label = "hi".equals(level) ? t("அதிக ஆதரவு", "High support")
                    : ("lo".equals(level) ? t("கவனம் தேவை", "Needs care") : t("சமநிலை", "Balanced"));
            rows.add(new String[]{String.valueOf(y.optInt("i") + 1),
                    shortDate(y.optLong("start")) + " – " + shortDate(y.optLong("end")),
                    twoDecimals(y.optDouble("O", 0)), label});
            flags.add("hi".equals(level) ? Boolean.TRUE : ("lo".equals(level) ? Boolean.FALSE : null));
        }
        subTitle(body, t("15 ஆண்டுக் கண்ணோட்டம்", "15-year overview"));
        table(body, rows, flags, 3);
        subTitle(body, t("ஆண்டு வாரிப் பலன்கள்", "Year-by-year readings"));
    }

    private String shortDate(long millis) {
        java.util.Calendar c = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC"));
        c.setTimeInMillis(millis);
        String[] months = en ? MONTHS_EN : MONTHS_TA;
        return c.get(java.util.Calendar.DAY_OF_MONTH) + " " + months[c.get(java.util.Calendar.MONTH)]
                + " " + c.get(java.util.Calendar.YEAR);
    }

    // ---------------------------------------------------------------- life results

    private void lifeContainers(JSONObject bride, JSONObject groom) {
        LinearLayout card = NativeUi.addSectionCard(host, context, t("வாழ்க்கைப் பலன்கள்", "Life Results"));
        note(card, t("திருமண வாழ்வுடன் தொடர்புடைய பகுதிகளுக்கு இருவரின் ஜாதகத்திலிருந்து தனித்தனியாகக் கணக்கிடப்பட்ட பலன்கள்.",
                "Results for the life areas related to married life, calculated separately from each partner's own chart."));
        boolean showBride = pdfPartner == null || "bride".equalsIgnoreCase(pdfPartner);
        boolean showGroom = pdfPartner == null || "groom".equalsIgnoreCase(pdfPartner);
        if (showBride) {
            brideLifeHost = collapsible(card, t("மணமகள் — ", "Bride — ")
                    + (bride == null ? "" : bride.optString("name")), false, false);
            note(brideLifeHost, t("வாழ்க்கைப் பலன்கள் கணக்கிடப்படுகின்றன…", "Calculating life results…"));
        }
        if (showGroom) {
            groomLifeHost = collapsible(card, t("மணமகன் — ", "Groom — ")
                    + (groom == null ? "" : groom.optString("name")), false, false);
            note(groomLifeHost, t("வாழ்க்கைப் பலன்கள் கணக்கிடப்படுகின்றன…", "Calculating life results…"));
        }
    }

    /** Fills one partner's life-result block. {@code life} holds {areas:[...]}; {@code error} replaces it on failure. */
    void fillLife(boolean bride, JSONObject life, String error) {
        LinearLayout target = bride ? brideLifeHost : groomLifeHost;
        if (target == null) return;
        target.removeAllViews();
        if (error != null || life == null) {
            note(target, t("வாழ்க்கைப் பலன்களை உருவாக்க முடியவில்லை: ", "Life results could not be produced: ")
                    + (error == null ? "" : error));
            return;
        }
        JSONArray areas = life.optJSONArray("areas");
        for (int i = 0; areas != null && i < areas.length(); i++) {
            JSONObject area = areas.optJSONObject(i);
            if (area == null) continue;
            String head = area.optString("title");
            if (!area.optString("band").isEmpty()) head += "  •  " + area.optString("band");
            LinearLayout body = collapsible(target, head, true, false);
            JSONArray sections = area.optJSONArray("sections");
            for (int s = 0; sections != null && s < sections.length(); s++) {
                JSONObject section = sections.optJSONObject(s);
                if (section == null) continue;
                subTitle(body, section.optString("title"));
                JSONArray paragraphs = section.optJSONArray("paragraphs");
                for (int k = 0; paragraphs != null && k < paragraphs.length(); k++) paragraph(body, paragraphs.optString(k));
            }
        }
    }

    // ---------------------------------------------------------------- building blocks

    private LinearLayout collapsible(LinearLayout parent, String title, boolean level2, boolean open) {
        final boolean shown = open || pdfLayout;
        final TextView bar = new TextView(context);
        NativeUi.styleDashaBar(bar, level2);
        final String base = title == null ? "" : title;
        bar.setText((shown ? "▾  " : "▸  ") + base);
        final LinearLayout body = new LinearLayout(context);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(4), dp(2), dp(4), dp(8));
        body.setVisibility(shown ? View.VISIBLE : View.GONE);
        if (!pdfLayout) {
            bar.setClickable(true);
            bar.setFocusable(true);
            bar.setOnClickListener(view -> {
                boolean next = body.getVisibility() != View.VISIBLE;
                body.setVisibility(next ? View.VISIBLE : View.GONE);
                bar.setText((next ? "▾  " : "▸  ") + base);
            });
        }
        LinearLayout.LayoutParams barParams = matchWrap();
        barParams.topMargin = dp(8);
        parent.addView(bar, barParams);
        parent.addView(body, matchWrap());
        return body;
    }

    private void pillarBar(LinearLayout card, String name, double score) {
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setPadding(0, dp(5), 0, dp(5));
        LinearLayout head = new LinearLayout(context);
        head.setOrientation(LinearLayout.HORIZONTAL);
        TextView label = new TextView(context);
        label.setText(name);
        label.setTextColor(NativeUi.INK);
        label.setTextSize(14);
        label.setTypeface(Typeface.create("serif", Typeface.BOLD));
        head.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView value = new TextView(context);
        value.setText(oneDecimal(score) + " / 10");
        value.setTextColor(NativeUi.INK);
        value.setTextSize(14);
        value.setTypeface(Typeface.create("serif", Typeface.BOLD));
        head.addView(value, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        row.addView(head, matchWrap());

        double clipped = Math.max(0, Math.min(10, score));
        LinearLayout track = new LinearLayout(context);
        track.setOrientation(LinearLayout.HORIZONTAL);
        track.setWeightSum(10f);
        GradientDrawable trackBg = new GradientDrawable();
        trackBg.setColor(Color.parseColor("#F3E3BC"));
        trackBg.setCornerRadius(dp(5));
        track.setBackground(trackBg);
        View fill = new View(context);
        GradientDrawable fillBg = new GradientDrawable();
        fillBg.setColor(score >= 7 ? GREEN : (score >= 5 ? AMBER : RED));
        fillBg.setCornerRadius(dp(5));
        fill.setBackground(fillBg);
        track.addView(fill, new LinearLayout.LayoutParams(0, dp(10), (float) clipped));
        LinearLayout.LayoutParams trackParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(10));
        trackParams.topMargin = dp(3);
        row.addView(track, trackParams);
        card.addView(row, matchWrap());
    }

    private void verdictLine(LinearLayout card, String value, int color) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextColor(Color.WHITE);
        view.setTextSize(16);
        view.setTypeface(Typeface.create("serif", Typeface.BOLD));
        view.setGravity(Gravity.CENTER);
        view.setPadding(dp(12), dp(10), dp(12), dp(10));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(color);
        bg.setCornerRadius(dp(10));
        view.setBackground(bg);
        LinearLayout.LayoutParams lp = matchWrap();
        lp.topMargin = dp(4);
        lp.bottomMargin = dp(8);
        card.addView(view, lp);
    }

    /**
     * Table that wraps inside the screen width (no sideways scrolling), used on screen and in the PDF.
     * {@code resultFlags} (optional) colours the cells of column {@code flagColumn}: true = green, false = red.
     */
    private void table(LinearLayout card, List<String[]> rows, List<Boolean> resultFlags, int flagColumn) {
        if (rows == null || rows.isEmpty()) return;
        TableLayout table = new TableLayout(context);
        table.setStretchAllColumns(false);
        table.setShrinkAllColumns(false);
        float[] weights = tableWeights(rows.get(0));
        for (int r = 0; r < rows.size(); r++) {
            TableRow tr = new TableRow(context);
            String[] values = rows.get(r);
            for (int c = 0; c < values.length; c++) {
                TextView cell = NativeUi.tableCell(context, values[c], r == 0);
                if (r > 0 && resultFlags != null && c == flagColumn && r < resultFlags.size()) {
                    Boolean flag = resultFlags.get(r);
                    if (flag != null) {
                        cell.setTextColor(flag.booleanValue() ? GREEN : RED);
                        cell.setTypeface(Typeface.create("serif", Typeface.BOLD));
                    }
                }
                float weight = c < weights.length ? weights[c] : 1f;
                tr.addView(cell, new TableRow.LayoutParams(0,
                        ViewGroup.LayoutParams.WRAP_CONTENT, weight));
            }
            table.addView(tr, new TableLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }
        LinearLayout.LayoutParams lp = matchWrap();
        lp.topMargin = dp(6);
        lp.bottomMargin = dp(6);
        card.addView(table, lp);
    }

    private float[] tableWeights(String[] header) {
        int columns = header == null ? 0 : header.length;
        if (columns == 3) {
            if (header[0] == null || header[0].trim().isEmpty()) return new float[]{0.22f, 0.39f, 0.39f};
            return new float[]{0.25f, 0.23f, 0.52f};
        }
        if (columns == 4) return new float[]{0.11f, 0.43f, 0.16f, 0.30f};
        if (columns == 2) return new float[]{0.30f, 0.70f};
        float[] equal = new float[Math.max(1, columns)];
        for (int i = 0; i < equal.length; i++) equal[i] = 1f;
        return equal;
    }

    private void subTitle(LinearLayout card, String value) {
        TextView view = new TextView(context);
        view.setText(value);
        NativeUi.styleLabel(view);
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        view.setPadding(0, dp(12), 0, dp(6));
        card.addView(view, matchWrap());
    }

    private void paragraph(LinearLayout card, String value) {
        if (value == null || value.trim().isEmpty()) return;
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(15);
        view.setTextColor(NativeUi.INK);
        view.setTypeface(Typeface.create("serif", Typeface.NORMAL));
        view.setLineSpacing(dp(2), 1.05f);
        view.setPadding(0, dp(5), 0, dp(5));
        card.addView(view, matchWrap());
    }

    private void paragraphBold(LinearLayout card, String value) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(15);
        view.setTextColor(Color.parseColor("#8E1B2E"));
        view.setTypeface(Typeface.create("serif", Typeface.BOLD));
        view.setLineSpacing(dp(2), 1.05f);
        view.setPadding(0, dp(10), 0, dp(4));
        card.addView(view, matchWrap());
    }

    private void note(LinearLayout card, String value) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(12);
        view.setTextColor(NativeUi.MUTED);
        view.setPadding(0, dp(6), 0, dp(6));
        card.addView(view, matchWrap());
    }

    private static String oneDecimal(double value) { return String.format(java.util.Locale.US, "%.1f", value); }

    private static String twoDecimals(double value) { return String.format(java.util.Locale.US, "%.2f", value); }

    private static LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
}
