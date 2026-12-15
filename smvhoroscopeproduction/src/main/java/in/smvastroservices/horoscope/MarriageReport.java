package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.HorizontalScrollView;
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

    /** Draws the full report. Life-result blocks start with a "loading" note; see {@link #fillLife}. */
    void render(JSONObject result, boolean english, boolean expandAll) {
        en = english;
        pdfLayout = expandAll;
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
                    t("நட்சத்திரப் பொருத்தம் (அடிப்படை)", "Basic Nakshatra Porutham"));
            note(card, t("தேர்ந்தெடுத்த ராசி மற்றும் நட்சத்திரத்தின் அடிப்படையில் 11 அம்சங்களின் முடிவுகளும் விளக்கங்களும் கீழே காட்டப்படுகின்றன. ஏழு அம்ச மதிப்பெண்கள், ஆழ்ந்த ஆய்வு மற்றும் 15 ஆண்டுக் கணிப்புக்கு இருவரின் பிறந்த விவரங்களும் தேவை.",
                    "The 11 factor results and explanations below use only the selected Rasi and Nakshatra. Seven-pillar scores, deep analysis and the 15-year forecast require both birth details."));
            if (porutham != null) poruthamBlock(card, porutham, null, null, null);
            return;
        }
        JSONObject bride = result.optJSONObject("bride");
        JSONObject groom = result.optJSONObject("groom");
        JSONObject deep = result.optJSONObject("deep");
        partnerNames[0] = bride == null ? "" : bride.optString("name");
        partnerNames[1] = groom == null ? "" : groom.optString("name");
        couple(bride, groom);
        LinearLayout basic = NativeUi.addSectionCard(host, context,
                t("நட்சத்திரப் பொருத்தம் (அடிப்படை)", "Basic Nakshatra Porutham"));
        if (porutham != null) poruthamBlock(basic, porutham, bride, groom, deep);
        if (deep != null) deepBlock(deep);
        lifeContainers(bride, groom);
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
        table(card, rows, null, -1, new int[]{145, 235, 235}, true);
    }

    private static String shownDate(String iso) {
        if (iso == null || iso.length() < 10) return iso == null ? "" : iso;
        return iso.substring(8, 10) + "/" + iso.substring(5, 7) + "/" + iso.substring(0, 4);
    }

    // ---------------------------------------------------------------- basic porutham

    private void poruthamBlock(LinearLayout card, JSONObject p, JSONObject bride, JSONObject groom, JSONObject deep) {
        // Basic score is strictly the 10 Poruthams. Nadi is shown as a separate review row.
        int total = p.optInt("total", 10);
        int score = p.optInt("score", 0);
        verdictLine(card, t("பொருத்தங்கள்: ", "Poruthams: ") + score + " / " + total,
                score >= 7 ? GREEN : (score >= 5 ? AMBER : RED));

        overallSummary(card, p, deep);
        subTitle(card, t("நட்சத்திரப் பொருத்தங்கள் - 11 அம்சங்கள்", "Nakshatra Compatibility — 11 Factors"));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("பொருத்தம்", "Porutham"), t("முடிவு", "Result")});
        List<Boolean> flags = new ArrayList<>();
        flags.add(null);
        JSONArray list = p.optJSONArray("rows");
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject row = list.optJSONObject(i);
            if (row == null) continue;
            boolean ok = row.optBoolean("ok");
            rows.add(new String[]{row.optString("name"),
                    ok ? t("பொருத்தம்", "MATCH") : t("பொருத்தமில்லை", "NO MATCH")});
            flags.add(ok);
        }
        JSONObject nadi = p.optJSONObject("nadi");
        if (nadi != null) {
            rows.add(new String[]{nadi.optString("label", t("நாடி", "Nadi")),
                    nadi.optBoolean("ok") ? t("பொருத்தம்", "MATCH") : t("ஆய்வு தேவை", "REVIEW")});
            flags.add(nadi.optBoolean("ok"));
        }
        table(card, rows, flags, 1, new int[]{220, 155}, true);
        poruthamExplanations(card, p);
    }

    /**
     * Renders the ten traditional Porutham explanations and Nadi as the separately-reviewed
     * eleventh item. The ten-factor score remains unchanged; Nadi is never added to that score.
     */
    private void poruthamExplanations(LinearLayout card, JSONObject porutham) {
        JSONArray notes = porutham.optJSONArray("notes");
        int rendered = 0;
        for (int i = 0; notes != null && i < notes.length(); i++) {
            JSONObject item = notes.optJSONObject(i);
            if (item == null) continue;
            factorExplanation(card, item.optString("name"),
                    item.optBoolean("ok") ? t("பொருத்தம்", "MATCH") : t("பொருத்தமில்லை", "NO MATCH"),
                    item.optString("text"), item.optString("detail"));
            rendered++;
        }

        JSONObject nadi = porutham.optJSONObject("nadi");
        if (nadi != null) {
            String explanation = nadi.optBoolean("ok")
                    ? t("இருவரின் நாடி வேறுபடுகிறது. நாடி அம்சம் ஆதரவாக உள்ளது; இது 10 பொருத்த மதிப்பெண்ணில் சேர்க்கப்படாமல் தனியாகக் காட்டப்படுகிறது.",
                        "The partners have different Nadis, which is supportive under this check. Nadi is shown separately and is not counted in the 10-Porutham score.")
                    : t("இருவருக்கும் ஒரே நாடி வருகிறது. நாடி தோஷ விலக்கு விதிகளையும் முழு ஜாதக அமைப்புகளையும் சேர்த்து தனியாக ஆய்வு செய்ய வேண்டும். இது 10 பொருத்த மதிப்பெண்ணில் சேர்க்கப்படுவதில்லை.",
                        "Both partners have the same Nadi. Review applicable Nadi cancellation rules alongside the complete charts. This item is separate from the 10-Porutham score.");
            factorExplanation(card, nadi.optString("label", t("நாடி", "Nadi")),
                    nadi.optBoolean("ok") ? t("பொருத்தம்", "MATCH") : t("ஆய்வு தேவை", "REVIEW"),
                    explanation, nadi.optString("detail"));
            rendered++;
        }
        if (rendered == 0) {
            note(card, t("11 அம்ச விளக்கங்கள் கிடைக்கவில்லை.", "The 11 factor explanations are unavailable."));
        }
    }

    private void factorExplanation(LinearLayout card, String name, String result,
                                   String explanation, String detail) {
        LinearLayout item = new LinearLayout(context);
        item.setOrientation(LinearLayout.VERTICAL);
        item.setPadding(dp(10), dp(8), dp(10), dp(8));
        GradientDrawable background = new GradientDrawable();
        background.setColor(Color.parseColor("#FFFDF7"));
        background.setCornerRadius(dp(8));
        background.setStroke(dp(1), Color.parseColor("#D9B26A"));
        item.setBackground(background);

        LinearLayout heading = new LinearLayout(context);
        heading.setOrientation(LinearLayout.HORIZONTAL);
        heading.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = new TextView(context);
        title.setText(name);
        title.setTextColor(NativeUi.INK);
        title.setTextSize(14);
        title.setTypeface(Typeface.create("serif", Typeface.BOLD));
        heading.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView status = new TextView(context);
        status.setText(result);
        status.setTextColor(t("ஆய்வு தேவை", "REVIEW").equals(result) ? AMBER
                : (t("பொருத்தம்", "MATCH").equals(result) ? GREEN : RED));
        status.setTextSize(12);
        status.setTypeface(Typeface.create("serif", Typeface.BOLD));
        status.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
        heading.addView(status, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        item.addView(heading, matchWrap());

        if (explanation != null && !explanation.trim().isEmpty()) {
            TextView body = new TextView(context);
            body.setText(explanation);
            body.setTextColor(NativeUi.INK);
            body.setTextSize(14);
            body.setLineSpacing(dp(2), 1.05f);
            body.setPadding(0, dp(5), 0, 0);
            item.addView(body, matchWrap());
        }
        if (detail != null && !detail.trim().isEmpty()) {
            TextView detailView = new TextView(context);
            detailView.setText(detail);
            detailView.setTextColor(NativeUi.MUTED);
            detailView.setTextSize(12);
            detailView.setPadding(0, dp(3), 0, 0);
            item.addView(detailView, matchWrap());
        }
        LinearLayout.LayoutParams lp = matchWrap();
        lp.bottomMargin = dp(7);
        card.addView(item, lp);
    }

    /** Uses Deep Matching's overall summary when birth details exist; otherwise gives a factual
     *  Rasi/Nakshatra-only summary. */
    private void overallSummary(LinearLayout card, JSONObject porutham, JSONObject deep) {
        subTitle(card, t("ஒட்டுமொத்தச் சுருக்கம்", "Overall Summary"));
        JSONArray paragraphs = null;
        JSONArray sections = deep == null ? null : deep.optJSONArray("sections");
        for (int i = 0; sections != null && i < sections.length(); i++) {
            JSONObject section = sections.optJSONObject(i);
            if (section != null && "summary".equals(section.optString("id"))) {
                paragraphs = section.optJSONArray("paragraphs");
                break;
            }
        }
        boolean hasSummaryText = false;
        for (int i = 0; paragraphs != null && i < paragraphs.length(); i++) {
            String value = paragraphs.optString(i);
            if (value != null && !value.trim().isEmpty()) {
                paragraph(card, value);
                hasSummaryText = true;
            }
        }
        if (hasSummaryText) return;

        int score = porutham == null ? 0 : porutham.optInt("score", 0);
        int total = porutham == null ? 10 : porutham.optInt("total", 10);
        JSONObject nadi = porutham == null ? null : porutham.optJSONObject("nadi");
        String nadiText = nadi == null ? "" : (nadi.optBoolean("ok")
                ? t(" நாடி தனியாகக் காட்டப்படும் கூடுதல் ஆய்வாகும்.",
                    " Nadi is shown separately as an additional review.")
                : t(" நாடி நிலை கூடுதல் ஆய்வுக்குரியது.",
                    " Nadi requires separate review."));
        paragraph(card, t(
                "தேர்ந்தெடுத்த ராசி மற்றும் நட்சத்திரங்களின் அடிப்படையில் " + total + " பாரம்பரியப் பொருத்தங்களில் " + score
                        + " பொருந்துகின்றன." + nadiText
                        + " இது ராசி–நட்சத்திர அடிப்படையிலான அடிப்படை ஒப்பீடு மட்டுமே; முழு ஜாதக ஆய்வுக்குப் பிறகே விரிவான முடிவை மதிப்பிட வேண்டும்.",
                "Based on the selected Rasi and Nakshatras, " + score + " of " + total
                        + " traditional Poruthams match." + nadiText
                        + " This is a basic Rasi–Nakshatra comparison only; a full-chart review is needed for a broader assessment."));
    }

    // ---------------------------------------------------------------- deep analysis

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
            if ("porutham".equals(id)) continue;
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
        table(body, rows, flags, 3, new int[]{76, 225, 120, 165});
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
        brideLifeHost = collapsible(card, t("மணமகள் — ", "Bride — ") + (bride == null ? "" : bride.optString("name")), false, false);
        groomLifeHost = collapsible(card, t("மணமகன் — ", "Groom — ") + (groom == null ? "" : groom.optString("name")), false, false);
        note(brideLifeHost, t("வாழ்க்கைப் பலன்கள் கணக்கிடப்படுகின்றன…", "Calculating life results…"));
        note(groomLifeHost, t("வாழ்க்கைப் பலன்கள் கணக்கிடப்படுகின்றன…", "Calculating life results…"));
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
     * PDF keeps its weighted TableLayout. On the phone, every row is a real fixed-width
     * LinearLayout grid inside one HorizontalScrollView; this guarantees that each column
     * starts at exactly the same x-position in every row and is not re-measured per row.
     */
    private void table(LinearLayout card, List<String[]> rows, List<Boolean> resultFlags,
                      int flagColumn, int[] columnWidthsDp) {
        table(card, rows, resultFlags, flagColumn, columnWidthsDp, false);
    }

    /**
     * Screen tables can fit the available portrait width when requested; the 15-year table
     * intentionally keeps its wider, independently verified scroll layout.
     */
    private void table(LinearLayout card, List<String[]> rows, List<Boolean> resultFlags,
                      int flagColumn, int[] columnWidthsDp, boolean fitToViewport) {
        LinearLayout.LayoutParams lp = matchWrap();
        lp.topMargin = dp(6);
        lp.bottomMargin = dp(6);

        if (pdfLayout) {
            TableLayout table = new TableLayout(context);
            table.setStretchAllColumns(true);
            table.setShrinkAllColumns(true);
            for (int r = 0; r < rows.size(); r++) {
                TableRow tableRow = new TableRow(context);
                tableRow.setGravity(Gravity.TOP);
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
                    cell.setGravity(Gravity.CENTER_VERTICAL
                            | (r == 0 || c > 0 ? Gravity.CENTER_HORIZONTAL : Gravity.START));
                    tableRow.addView(cell, new TableRow.LayoutParams(
                            0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                }
                table.addView(tableRow, new TableLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            }
            card.addView(table, lp);
            return;
        }

        int columns = columnWidthsDp == null || columnWidthsDp.length == 0
                ? (rows.isEmpty() ? 0 : rows.get(0).length) : columnWidthsDp.length;
        if (columns == 0) return;

        int[] columnWidthsPx = new int[columns];
        int[] resolvedWidthsDp = new int[columns];
        int preferredWidthDp = 0;
        for (int c = 0; c < columns; c++) {
            resolvedWidthsDp[c] = columnWidthsDp == null || c >= columnWidthsDp.length
                    ? 150 : Math.max(48, columnWidthsDp[c]);
            preferredWidthDp += resolvedWidthsDp[c];
        }
        if (fitToViewport && preferredWidthDp > 0) {
            float density = context.getResources().getDisplayMetrics().density;
            int screenWidthDp = Math.round(context.getResources().getDisplayMetrics().widthPixels / density);
            int availableWidthDp = Math.max(columns * 64, screenWidthDp - 36);
            int remainingWidthDp = availableWidthDp;
            for (int c = 0; c < columns; c++) {
                int minimumForRemaining = (columns - c - 1) * 64;
                if (c == columns - 1) {
                    resolvedWidthsDp[c] = remainingWidthDp;
                } else {
                    int proportionalWidth = Math.round((float) availableWidthDp
                            * resolvedWidthsDp[c] / preferredWidthDp);
                    resolvedWidthsDp[c] = Math.max(64,
                            Math.min(proportionalWidth, remainingWidthDp - minimumForRemaining));
                    remainingWidthDp -= resolvedWidthsDp[c];
                }
            }
        }

        int tableWidthPx = 0;
        for (int c = 0; c < columns; c++) {
            columnWidthsPx[c] = dp(resolvedWidthsDp[c]);
            tableWidthPx += columnWidthsPx[c];
        }

        LinearLayout grid = new LinearLayout(context);
        grid.setOrientation(LinearLayout.VERTICAL);
        grid.setBaselineAligned(false);

        for (int r = 0; r < rows.size(); r++) {
            String[] values = rows.get(r);
            LinearLayout row = new LinearLayout(context);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.TOP);
            row.setBaselineAligned(false);

            for (int c = 0; c < columns; c++) {
                String value = c < values.length ? values[c] : "";
                TextView cell = NativeUi.tableCell(context, value, r == 0);
                cell.setGravity(Gravity.CENTER_VERTICAL
                        | (r == 0 || c > 0 ? Gravity.CENTER_HORIZONTAL : Gravity.START));
                cell.setMinHeight(dp(42));

                if (r > 0 && resultFlags != null && c == flagColumn && r < resultFlags.size()) {
                    Boolean flag = resultFlags.get(r);
                    if (flag != null) {
                        cell.setTextColor(flag.booleanValue() ? GREEN : RED);
                        cell.setTypeface(Typeface.create("serif", Typeface.BOLD));
                    }
                }

                row.addView(cell, new LinearLayout.LayoutParams(
                        columnWidthsPx[c], ViewGroup.LayoutParams.WRAP_CONTENT));
            }
            grid.addView(row, new LinearLayout.LayoutParams(
                    tableWidthPx, ViewGroup.LayoutParams.WRAP_CONTENT));
        }

        HorizontalScrollView horizontal = new HorizontalScrollView(context);
        horizontal.setFillViewport(true);
        horizontal.setHorizontalScrollBarEnabled(true);
        horizontal.setSmoothScrollingEnabled(true);
        horizontal.setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);
        horizontal.addView(grid, new HorizontalScrollView.LayoutParams(
                tableWidthPx, ViewGroup.LayoutParams.WRAP_CONTENT));
        card.addView(horizontal, lp);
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
