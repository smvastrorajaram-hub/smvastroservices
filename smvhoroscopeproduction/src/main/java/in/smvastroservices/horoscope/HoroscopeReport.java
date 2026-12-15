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
import android.widget.ScrollView;
import android.widget.TableLayout;
import android.widget.TableRow;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Native Basic Calculation report: Birth Panchang through Vimshottari Dasha.
 * Rendering is language- and chart-style aware and can be repeated from the same
 * calculation result, so switching தமிழ் / English or the chart style never recalculates.
 * Prayer blocks, the birth statement paragraph and the day-of-use Panchang are intentionally not part of this report.
 */
final class HoroscopeReport {
    private final Context context;
    private final LinearLayout host;
    private final Runnable enterFullScreenReport;
    private final Runnable exitFullScreenReport;
    private HoroscopeAdvancedReport advancedReport;
    private HoroscopePredictionReport predictionReport;
    private LinearLayout reportNavigationHost;
    private ScrollView standaloneReportScreen;
    private LinearLayout standaloneReportContent;
    private boolean reportIsFullScreen;
    private int originalReportMenuIndex = -1;
    private JSONObject navigationResult;
    private HoroscopeChartView.Style navigationStyle;
    private JSONObject navigationPredictions;
    private String navigationPredictionError;
    private boolean navigationPredictionPending;
    private int activeReportNavigation;
    private boolean en;
    private boolean pdfLayout;
    // 0 = Basic, 1 = Advanced, 2 = Prediction.
    private int reportTier = 2;

    HoroscopeReport(Context context, LinearLayout host) {
        this(context, host, () -> { }, () -> { });
    }

    HoroscopeReport(Context context, LinearLayout host, Runnable enterFullScreenReport,
                    Runnable exitFullScreenReport) {
        this.context = context;
        this.host = host;
        this.enterFullScreenReport = enterFullScreenReport == null ? () -> { } : enterFullScreenReport;
        this.exitFullScreenReport = exitFullScreenReport == null ? () -> { } : exitFullScreenReport;
    }

    /** Separate scrollable root shown by NativeHoroscopeActivity while a report is open. */
    View getStandaloneReportScreen() {
        return standaloneReportScreen;
    }

    void setReportTier(int tier) { reportTier = Math.max(0, Math.min(2, tier)); }

    private String t(String ta, String english) { return en ? english : ta; }
    private String w(String raw) { return HoroscopeText.word(raw, en); }

    void render(JSONObject result, JSONObject gochara, boolean english, HoroscopeChartView.Style style,
                String place, String nativeName) {
        render(result, gochara, english, style, place, nativeName, false, false);
    }

    void render(JSONObject result, JSONObject gochara, boolean english, HoroscopeChartView.Style style,
                String place, String nativeName, boolean expandAllDashaLevels) {
        render(result, gochara, english, style, place, nativeName, expandAllDashaLevels, false);
    }

    void render(JSONObject result, JSONObject gochara, boolean english, HoroscopeChartView.Style style,
                String place, String nativeName, boolean expandAllDashaLevels, boolean pdfLayout) {
        en = english;
        this.pdfLayout = pdfLayout;
        host.removeAllViews();
        activeReportNavigation = 0;
        predictionReport = null;
        advancedReport = null;
        JSONObject chart = result == null ? null : result.optJSONObject("chart");
        if (chart == null) {
            note(host, t("முழுமையான ஜாதக விவரம் கிடைக்கவில்லை.", "Complete horoscope chart is unavailable."));
            return;
        }
        JSONObject birth = chart.optJSONObject("birth");
        String date = birth == null ? chart.optString("birthDate") : birth.optString("date");
        String time = birth == null ? chart.optString("birthTime") : birth.optString("time");
        JSONObject panchang = result.optJSONObject("birthPanchang");

        summary(chart, nativeName, date, time, place);
        yearReckoning(date);
        if (panchang != null) birthPanchang(panchang, date, time);
        rasiChart(chart, style);
        navamsaChart(chart, style);
        planetTable(chart);
        bhavaChart(chart, style);
        bhavaTable(chart);
        strengthTable(chart);
        // Shadbala and Bhava Bala are displayed inside Advanced Analysis only.
        // The Basic Horoscope result intentionally contains neither section.
        transit(result.optJSONObject("transit"), style);
        gochara(gochara, birth == null ? "" : birth.optString("timezone"));
        vimshottari(chart.optJSONObject("dashas"), expandAllDashaLevels);
        advancedReport = null;
        predictionReport = null;
        if (reportTier >= 1) {
            navigationResult = result;
            navigationStyle = style;
            navigationPredictions = result.optJSONObject("predictions");
            navigationPredictionError = result.has("predictionsError")
                    ? result.optString("predictionsError", "") : null;
            navigationPredictionPending = result.optBoolean("predictionsPending");
            if (pdfLayout) {
                advancedReport = new HoroscopeAdvancedReport(context, host,
                        () -> activeReportNavigation = 1);
                advancedReport.render(result, style, english, true);
                if (reportTier >= 2) {
                    predictionReport = new HoroscopePredictionReport(context, host, english, true,
                            () -> activeReportNavigation = 2);
                    predictionReport.render(navigationPredictions, navigationPredictionError,
                            navigationPredictionPending);
                }
            } else {
                reportNavigationHost = new LinearLayout(context);
                reportNavigationHost.setOrientation(LinearLayout.VERTICAL);
                host.addView(reportNavigationHost, matchWrap());

                standaloneReportScreen = new ScrollView(context);
                standaloneReportScreen.setFillViewport(true);
                standaloneReportContent = new LinearLayout(context);
                standaloneReportContent.setOrientation(LinearLayout.VERTICAL);
                NativeUi.stylePage(standaloneReportContent);
                standaloneReportScreen.addView(standaloneReportContent, matchWrap());
                showReportNavigation();
            }
        }
        note(host, t("குறிப்பு: இது வானியல் Ephemeris அடிப்படையிலான கணக்கீடு. பாரம்பரிய ஜோதிட விளக்கங்கள் நம்பிக்கை சார்ந்தவை; முக்கிய வாழ்க்கை முடிவுகளுக்கு இதை மட்டும் அடிப்படையாகக் கொள்ள வேண்டாம்.",
                "Note: This is an astronomical ephemeris-based calculation. Traditional astrology interpretations are belief-based; do not use them as the sole basis for important life decisions."));
    }

    /** Android Back first unwinds a report's own levels, then returns to the two-heading screen. */
    boolean handleBackPressed() {
        if (activeReportNavigation == 2 && predictionReport != null
                && predictionReport.handleBackPressed()) return true;
        if (activeReportNavigation == 1 && advancedReport != null
                && advancedReport.handleBackPressed()) return true;
        if (activeReportNavigation != 0 && reportNavigationHost != null) {
            if (reportIsFullScreen) {
                exitStandaloneReportScreen();
                return true;
            }
            showReportNavigation();
            return true;
        }
        if (activeReportNavigation == 0 && reportIsFullScreen) {
            exitStandaloneReportScreen();
            return true;
        }
        return false;
    }

    /** Move the selected report out of the form into a dedicated full-screen root. */
    private void enterStandaloneReportScreen() {
        if (reportIsFullScreen || reportNavigationHost == null
                || standaloneReportContent == null) return;
        if (reportNavigationHost.getParent() instanceof ViewGroup) {
            ViewGroup parent = (ViewGroup) reportNavigationHost.getParent();
            originalReportMenuIndex = parent.indexOfChild(reportNavigationHost);
            parent.removeView(reportNavigationHost);
        }
        standaloneReportContent.removeAllViews();
        standaloneReportContent.addView(reportNavigationHost, matchWrap());
        reportIsFullScreen = true;
        enterFullScreenReport.run();
    }

    /** Return from the two-heading report hub to the original horoscope result screen. */
    private void exitStandaloneReportScreen() {
        if (!reportIsFullScreen) return;
        if (reportNavigationHost.getParent() instanceof ViewGroup) {
            ((ViewGroup) reportNavigationHost.getParent()).removeView(reportNavigationHost);
        }
        int index = originalReportMenuIndex;
        if (index < 0 || index > host.getChildCount()) index = host.getChildCount();
        host.addView(reportNavigationHost, index, matchWrap());
        reportIsFullScreen = false;
        originalReportMenuIndex = -1;
        exitFullScreenReport.run();
    }

    /** The only two first-level destinations in the Advanced / Predictions result area. */
    private void showReportNavigation() {
        if (reportNavigationHost == null) return;
        activeReportNavigation = 0;
        advancedReport = null;
        predictionReport = null;
        reportNavigationHost.removeAllViews();
        addReportMainHeading(t("மேம்பட்ட ஜோதிட பகுப்பாய்வு", "Advanced Astrology Analysis"),
                this::openAdvancedReport);
        if (reportTier >= 2) {
            addReportMainHeading(t("விரிவான ஜாதக பலன்கள்", "Detailed Horoscope Predictions"),
                    this::openPredictionReport);
        }
    }

    private void addReportMainHeading(String heading, Runnable action) {
        LinearLayout item = NativeUi.addSectionCard(reportNavigationHost, context, heading);
        GradientDrawable cream = new GradientDrawable();
        cream.setColor(Color.parseColor("#FFF0CC"));
        cream.setCornerRadius(NativeUi.dpValue(context, 12));
        cream.setStroke(NativeUi.dpValue(context, 1), Color.parseColor("#B58B54"));
        item.setBackground(cream);
        item.setPadding(NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 9),
                NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 10));
        item.setClickable(true);
        item.setFocusable(true);
        item.setContentDescription(heading);
        if (item.getChildAt(0) instanceof TextView) {
            TextView titleView = (TextView) item.getChildAt(0);
            titleView.setMinHeight(NativeUi.dpValue(context, 48));
            titleView.setGravity(Gravity.CENTER);
            titleView.setTextColor(Color.parseColor("#8E1B2E"));
        }
        item.setOnClickListener(view -> action.run());
    }

    /** Open Advanced Analysis in place of the two-heading screen. */
    private void openAdvancedReport() {
        if (reportNavigationHost == null || navigationResult == null) return;
        enterStandaloneReportScreen();
        reportNavigationHost.removeAllViews();
        activeReportNavigation = 1;
        advancedReport = new HoroscopeAdvancedReport(context, reportNavigationHost,
                () -> activeReportNavigation = 1);
        advancedReport.render(navigationResult, navigationStyle, en, false);
    }

    /** Open the 43-area Detailed Horoscope Predictions as its own report screen. */
    private void openPredictionReport() {
        if (reportNavigationHost == null) return;
        enterStandaloneReportScreen();
        reportNavigationHost.removeAllViews();
        activeReportNavigation = 2;
        predictionReport = new HoroscopePredictionReport(context, reportNavigationHost, en, false,
                () -> activeReportNavigation = 2);
        predictionReport.render(navigationPredictions, navigationPredictionError,
                navigationPredictionPending);
    }

    // ---------------------------------------------------------------- sections

    private void summary(JSONObject chart, String nativeName, String date, String time, String place) {
        LinearLayout card = NativeUi.addSectionCard(host, context, t("ஜாதகக் கணிப்பு", "Horoscope Calculation"));
        String name = nativeName == null || nativeName.trim().isEmpty() ? chart.optString("nativeName") : nativeName.trim();
        if (!name.isEmpty()) centered(card, name, 20, true);
        StringBuilder line = new StringBuilder(t("பிறந்த தேதி: ", "Date of Birth: ")).append(longDate(date))
                .append(" · ").append(t("நேரம்: ", "Time: ")).append(time);
        if (place != null && !place.trim().isEmpty()) line.append(" · ").append(t("பிறந்த இடம்: ", "Birth Place: ")).append(place.trim());
        centered(card, line.toString(), 13, false);
        JSONObject lagna = chart.optJSONObject("lagna");
        List<String[]> rows = new ArrayList<>();
        if (lagna != null) {
            rows.add(new String[]{t("லக்னம்", "Ascendant"), w(lagna.optString("rasi")) + " · " + lagna.optString("degree")});
            rows.add(new String[]{t("லக்ன நட்சத்திரம்", "Lagna Nakshatra"), w(lagna.optString("nakshatra")) + " · " + t("பாதம் ", "Pada ") + lagna.optString("pada")});
            rows.add(new String[]{t("தீர்க்கம்", "Longitude"), HoroscopeText.number(lagna.optDouble("longitude"), 4) + "°"});
        }
        rows.add(new String[]{t("சந்திர ராசி", "Moon Rasi"), w(chart.optString("moonRasi"))});
        rows.add(new String[]{t("ஜென்ம நட்சத்திரம்", "Birth Nakshatra"), w(chart.optString("moonNakshatra")) + " · " + t("பாதம் ", "Pada ") + chart.optString("moonPada")});
        keyValue(card, rows);
    }

    private void yearReckoning(String isoDate) {
        int[] ymd = ymd(isoDate);
        if (ymd == null) return;
        int gy = ymd[0], gm = ymd[1], gd = ymd[2];
        int start = (gm > 4 || (gm == 4 && gd >= 14)) ? gy : gy - 1;
        int delta = start - 2026;
        int south = Math.floorMod(start - 1987, 60);
        int north = Math.floorMod(50 + delta, 60);
        LinearLayout card = NativeUi.addSectionCard(host, context, t("📜 பாரம்பரிய ஆண்டுக் கணக்கு", "📜 Traditional Year Reckoning"));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("கலியுகாதி", "Kali Yuga"), String.valueOf(5128 + delta)});
        rows.add(new String[]{t("சாலிவாகன", "Salivahana (Shaka)"), String.valueOf(1948 + delta)});
        rows.add(new String[]{t("கொல்லமாண்டு", "Kollam Era"), range(1201 + delta)});
        rows.add(new String[]{t("திருவள்ளுவர்", "Thiruvalluvar Year"), range(2057 + delta)});
        rows.add(new String[]{t("விக்கிரம சகாப்தம்", "Vikrama Sakabda"), range(2083 + delta)});
        rows.add(new String[]{t("தென்னிந்திய ஆண்டு", "South Indian Year"), en ? HoroscopeText.CYCLE_EN[south] : HoroscopeText.CYCLE_TA[south]});
        rows.add(new String[]{t("சௌராஷ்டிர விஜயம்", "Saurashtra Vijaya"), String.valueOf(714 + delta)});
        rows.add(new String[]{t("ஸ்ரீராமானுஜப்தம்", "Sri Ramanujabdam"), String.valueOf(1010 + delta)});
        rows.add(new String[]{t("ஆங்கில ஆண்டு", "English Year"), range(2026 + delta)});
        rows.add(new String[]{t("பசலி", "Fasli"), range(1435 + delta)});
        rows.add(new String[]{t("பிரபவாதி", "Prabhavadi"), (south + 1) + t("வது", "th")});
        rows.add(new String[]{t("வட இந்திய ஆண்டு", "North Indian Year"), en ? HoroscopeText.CYCLE_EN[north] : HoroscopeText.CYCLE_TA[north]});
        keyValue(card, rows);
    }

    private void birthPanchang(JSONObject p, String isoDate, String birthTime) {
        LinearLayout card = NativeUi.addSectionCard(host, context, t("📅 பிறப்பு பஞ்சாங்கம்", "📅 Birth Panchang"));
        centered(card, t("திருக்கணித பஞ்சாங்கக் கணக்கீடு", "Thirukanitha Panchang calculation"), 13, false);
        int[] ymd = ymd(isoDate);
        JSONObject ts = p.optJSONObject("tamilSolar");
        String dateText = ymd == null ? isoDate : HoroscopeText.month(ymd[1], en) + " " + ymd[2] + ", " + ymd[0];
        if (ts != null && ts.has("day")) dateText = (en ? ts.optString("monthEn") : ts.optString("monthTa")) + " - " + ts.optInt("day") + ", " + dateText;
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("தேதி", "Date"), dateText});
        rows.add(new String[]{t("பிறந்த நேரம்", "Birth Time"), birthTime});
        rows.add(new String[]{t("கிழமை", "Vara"), w(p.optString("vara"))});
        rows.add(new String[]{t("சூரிய ராசி", "Sun Sign"), w(p.optString("solarSign"))});
        rows.add(new String[]{t("சந்திர ராசி", "Moon Sign"), w(p.optString("moonSign"))});
        JSONObject tithi = p.optJSONObject("tithi");
        if (tithi != null) {
            int n = tithi.optInt("number");
            rows.add(new String[]{t("திதி", "Tithi"), HoroscopeText.tithi(n, en) + " · " + HoroscopeText.paksha(n, en) + span(tithi)});
        }
        JSONObject nak = p.optJSONObject("nakshatra");
        if (nak != null) rows.add(new String[]{t("நட்சத்திரம்", "Nakshatra"), HoroscopeText.nakshatra(nak.optInt("number"), en) + " · " + nak.optString("pada") + span(nak)});
        JSONObject yoga = p.optJSONObject("yoga");
        if (yoga != null) rows.add(new String[]{t("யோகம்", "Yoga"), HoroscopeText.yoga(yoga.optInt("number"), en) + span(yoga)});
        JSONObject karana = p.optJSONObject("karana");
        if (karana != null) rows.add(new String[]{t("கரணம்", "Karana"), HoroscopeText.karana(karana.optInt("number"), en) + span(karana)});
        rows.add(new String[]{t("சூரிய உதயம்", "Sunrise"), p.optString("sunrise", "—")});
        rows.add(new String[]{t("சூரிய அஸ்தமனம்", "Sunset"), p.optString("sunset", "—")});
        rows.add(new String[]{t("அயனாம்சம்", "Ayanamsa"), HoroscopeText.number(p.optDouble("ayanamsa"), 6)});
        rows.add(new String[]{t("ராகு காலம்", "Rahu Kalam"), p.optString("rahuKalam", "—")});
        rows.add(new String[]{t("எமகண்டம்", "Yamagandam"), p.optString("yamagandam", "—")});
        rows.add(new String[]{t("குளிகை", "Gulikai"), p.optString("gulikai", "—")});
        JSONArray nalla = p.optJSONArray("nallaNeram");
        if (nalla != null && nalla.length() > 0) {
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < nalla.length(); i++) { if (i > 0) b.append(" · "); b.append(nalla.optString(i)); }
            rows.add(new String[]{t("நல்ல நேரம்", "Nalla Neram"), b.toString()});
        }
        String hora = birthHora(p.optJSONArray("hora"), birthTime);
        if (hora != null) rows.add(new String[]{t("ஹோரை", "Hora"), w(hora)});
        keyValue(card, rows);
    }

    private void rasiChart(JSONObject chart, HoroscopeChartView.Style style) {
        LinearLayout card = NativeUi.addSectionCard(host, context, t("ராசிக் கட்டம் (D-1)", "Rasi Chart (D-1)"));
        List<String>[] signs = emptySigns();
        JSONObject lagna = chart.optJSONObject("lagna");
        int lagnaSign = lagna == null ? -1 : HoroscopeText.rasiIndex(lagna.optString("rasi"));
        if (lagnaSign >= 0) signs[lagnaSign].add(HoroscopeText.planetShort("லக்னம்", en) + shortDeg(lagna.optDouble("longitude")));
        JSONArray planets = chart.optJSONArray("planets");
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject pl = planets.optJSONObject(i);
            if (pl == null) continue;
            int sign = HoroscopeText.rasiIndex(pl.optString("rasi"));
            if (sign >= 0) signs[sign].add(planetLabel(pl) + shortDeg(pl.optDouble("longitude")));
        }
        JSONObject maandi = maandi(chart);
        if (maandi != null) {
            int sign = HoroscopeText.rasiIndex(maandi.optString("rasi"));
            if (sign >= 0) signs[sign].add(HoroscopeText.planetShort("Maandi", en) + shortDeg(maandi.optDouble("longitude")));
        }
        chartView(card, style, lagnaSign, t("ராசி", "Rasi"), signs);
    }

    private void navamsaChart(JSONObject chart, HoroscopeChartView.Style style) {
        LinearLayout card = NativeUi.addSectionCard(host, context, t("நவாம்சக் கட்டம் (D-9)", "Navamsa Chart (D-9)"));
        List<String>[] signs = emptySigns();
        JSONObject lagna = chart.optJSONObject("lagna");
        JSONObject lagnaNav = lagna == null ? null : lagna.optJSONObject("navamsa");
        int lagnaSign = lagnaNav == null ? -1 : HoroscopeText.rasiIndex(lagnaNav.optString("rasi"));
        if (lagnaSign >= 0) signs[lagnaSign].add(HoroscopeText.planetShort("லக்னம்", en));
        JSONArray planets = chart.optJSONArray("planets");
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject pl = planets.optJSONObject(i);
            JSONObject nav = pl == null ? null : pl.optJSONObject("navamsa");
            if (nav == null) continue;
            int sign = HoroscopeText.rasiIndex(nav.optString("rasi"));
            if (sign >= 0) signs[sign].add(HoroscopeText.planetShort(pl.optString("name"), en));
        }
        chartView(card, style, lagnaSign, t("நவாம்சம்", "Navamsa"), signs);
    }

    private void planetTable(JSONObject chart) {
        LinearLayout card = NativeUi.addSectionCard(host, context, t("🪐 கிரக நிலைகள்", "🪐 Planetary Positions"));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("கிரகம்", "Planet"), t("ராசி", "Rasi"), t("பாகை", "Degree"), t("நட்சத்திரம்", "Nakshatra"), t("பாதம்", "Pada")});
        JSONObject lagna = chart.optJSONObject("lagna");
        if (lagna != null) rows.add(new String[]{t("லக்னம்", "Ascendant"), w(lagna.optString("rasi")), HoroscopeText.dms(lagna.optDouble("longitude")), w(lagna.optString("nakshatra")), lagna.optString("pada")});
        JSONArray planets = chart.optJSONArray("planets");
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject pl = planets.optJSONObject(i);
            if (pl == null) continue;
            rows.add(new String[]{w(pl.optString("name")) + markers(pl), w(pl.optString("rasi")), HoroscopeText.dms(pl.optDouble("longitude")), w(pl.optString("nakshatra")), pl.optString("pada")});
        }
        JSONObject maandi = maandi(chart);
        if (maandi != null) rows.add(new String[]{t("மாந்தி", "Maandi"), w(maandi.optString("rasi")), HoroscopeText.dms(maandi.optDouble("longitude")), w(maandi.optString("nakshatra")), maandi.optString("pada")});
        table(card, rows);
    }

    private void bhavaChart(JSONObject chart, HoroscopeChartView.Style style) {
        LinearLayout card = NativeUi.addSectionCard(host, context, t("பாவக் கட்டம்", "Bhava Chart"));
        JSONObject lagna = chart.optJSONObject("lagna");
        int lagnaSign = lagna == null ? -1 : HoroscopeText.rasiIndex(lagna.optString("rasi"));
        List<String>[] signs = emptySigns();
        if (lagnaSign >= 0) signs[lagnaSign].add(HoroscopeText.planetShort("லக்னம்", en));
        JSONArray planets = chart.optJSONArray("planets");
        for (int i = 0; lagnaSign >= 0 && planets != null && i < planets.length(); i++) {
            JSONObject pl = planets.optJSONObject(i);
            if (pl == null || pl.optInt("bhava") < 1) continue;
            signs[(lagnaSign + pl.optInt("bhava") - 1) % 12].add(planetLabel(pl));
        }
        chartView(card, style, lagnaSign, t("பாவம்", "Bhava"), signs);
    }

    private void bhavaTable(JSONObject chart) {
        JSONArray bhavas = chart.optJSONArray("bhavas");
        if (bhavas == null || bhavas.length() == 0) return;
        LinearLayout card = NativeUi.addSectionCard(host, context, t("📋 பாவ அட்டவணை", "📋 Bhava Table"));
        List<String>[] occupants = new List[13];
        for (int i = 0; i < 13; i++) occupants[i] = new ArrayList<>();
        JSONArray planets = chart.optJSONArray("planets");
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject pl = planets.optJSONObject(i);
            int house = pl == null ? 0 : pl.optInt("bhava");
            if (house >= 1 && house <= 12) occupants[house].add(w(pl.optString("name")));
        }
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("பாவம்", "House"), t("ஆரம்பம்", "Start"), t("மத்தியம்", "Middle"), t("முடிவு", "End"), t("கிரகங்கள்", "Planets")});
        for (int i = 0; i < bhavas.length(); i++) {
            JSONObject b = bhavas.optJSONObject(i);
            if (b == null) continue;
            int house = b.optInt("house", i + 1);
            rows.add(new String[]{String.valueOf(house), HoroscopeText.signDms(b.optDouble("arambhaLongitude")),
                    HoroscopeText.signDms(b.optDouble("madhyaLongitude")), HoroscopeText.signDms(b.optDouble("antyaLongitude")),
                    house >= 1 && house <= 12 && !occupants[house].isEmpty() ? join(occupants[house]) : "—"});
        }
        table(card, rows);
    }

    private void strengthTable(JSONObject chart) {
        LinearLayout card = NativeUi.addSectionCard(host, context, t("💪 கிரக பலம் & நிலை", "💪 Planetary Strength & Status"));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("கிரகம்", "Planet"), t("வக்கிரம்", "Retrograde"), t("அஸ்தங்கம்", "Combustion"), t("சூரிய தூரம்", "Sun Distance"), t("ராசி நிலை", "Rasi Status")});
        JSONArray planets = chart.optJSONArray("planets");
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject pl = planets.optJSONObject(i);
            if (pl == null) continue;
            JSONObject s = pl.optJSONObject("strength");
            if (s == null) s = new JSONObject();
            String status = s.optString("primaryStatus", "");
            if (status.isEmpty()) {
                String dignity = s.optString("dignity", "சமம்");
                String relationship = s.optString("relationship", dignity);
                if ("நடுநிலை".equals(dignity)) dignity = "சமம்";
                if ("சுய ராசி".equals(dignity)) dignity = "ஆட்சி";
                if ("நடுநிலை".equals(relationship)) relationship = "சமம்";
                if ("சுய ராசி".equals(relationship)) relationship = "ஆட்சி";
                status = "சமம்".equals(dignity) ? relationship : dignity;
            }
            rows.add(new String[]{w(pl.optString("name")), yes(retro(pl)), yes(s.optBoolean("combustion")),
                    HoroscopeText.number(s.optDouble("sunDistance"), 2) + "°", w(status)});
        }
        table(card, rows);
    }

    private void shadbala(JSONObject chart) {
        JSONArray planets = chart.optJSONArray("planets");
        if (planets == null) return;
        LinearLayout card = NativeUi.addSectionCard(host, context, t("💪 சட்பலம்", "💪 Shadbala"));
        List<String[]> main = new ArrayList<>();
        main.add(new String[]{t("கிரகம்", "Planet"), t("ஸ்தான", "Sthana"), t("திக்", "Dig"), t("கால", "Kala"), t("சேஷ்டா", "Cheshta"),
                t("நைசர்கிக", "Naisargika"), t("திருக்", "Drig"), t("மொத்தம் (விரூபம்)", "Total (Virupa)"), t("ரூபம்", "Rupa"), t("தரம்", "Rank")});
        List<String[]> sub = new ArrayList<>();
        sub.add(new String[]{t("கிரகம்", "Planet"), t("உச்ச", "Uchcha"), t("சப்தவர்கஜ", "Saptavargaja"), t("ஓஜ-யுக்ம", "Oja-Yugma"),
                t("கேந்திராதி", "Kendradi"), t("திரேக்காண", "Drekkana"), t("மொத்த ஸ்தான", "Total Sthana")});
        for (int i = 0; i < planets.length(); i++) {
            JSONObject pl = planets.optJSONObject(i);
            JSONObject s6 = pl == null ? null : pl.optJSONObject("strength6");
            if (s6 == null || !s6.optBoolean("available")) continue;
            JSONObject c = s6.optJSONObject("components");
            if (c == null) continue;
            JSONObject sthana = c.optJSONObject("sthana");
            JSONObject kala = c.optJSONObject("kala");
            String name = w(pl.optString("name"));
            main.add(new String[]{name, one(sthana == null ? c.optDouble("sthana") : sthana.optDouble("total")), one(c.optDouble("dig")),
                    one(kala == null ? c.optDouble("kala") : kala.optDouble("total")), one(c.optDouble("cheshta")),
                    one(c.optDouble("naisargika")), one(c.optDouble("drik")), one(s6.optDouble("totalVirupa")),
                    HoroscopeText.number(s6.optDouble("totalRupa"), 3), s6.optString("rankText", "—")});
            if (sthana != null) sub.add(new String[]{name, one(sthana.optDouble("uccha")), one(sthana.optDouble("saptavargaja")),
                    one(sthana.optDouble("ojayugma")), one(sthana.optDouble("kendradi")), one(sthana.optDouble("drekkana")), one(sthana.optDouble("total"))});
        }
        table(card, main);
        subTitle(card, t("ஸ்தான பல உட்கூறுகள்", "Sthana Bala Sub-components"));
        table(card, sub);
    }

    private void bhavaBala(JSONObject chart) {
        JSONObject bb = chart.optJSONObject("bhavaBala");
        JSONArray list = bb == null ? null : bb.optJSONArray("rows");
        if (list == null || list.length() == 0) return;
        LinearLayout card = NativeUi.addSectionCard(host, context, t("🏠 பாவ பலம் (ஸ்ரீபதி)", "🏠 Bhava Bala (Sripati)"));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("பாவம்", "House"), t("பாவ மத்தியம்", "Bhava Madhya"), t("அதிபதி", "Lord"), t("திக் பலம்", "Dig Bala"),
                t("திருஷ்டி கால்", "Aspect Quarter"), t("குரு/புதன் திருக்", "Jup/Merc Drik"), t("அதிபதி சட்பலம்", "Lord Shadbala"),
                t("கிரக சேர்க்கை", "Occupant Adj."), t("கால கூடுதல்", "Time Addition"), t("மொத்த விரூபம்", "Total Virupa"), t("ரூபம்", "Rupa")});
        for (int i = 0; i < list.length(); i++) {
            JSONObject r = list.optJSONObject(i);
            if (r == null) continue;
            rows.add(new String[]{r.optString("house"), w(r.optString("signName")) + " · " + HoroscopeText.number(r.optDouble("longitude"), 3) + "°",
                    w(r.optString("lord")), two(r.optDouble("digBalaVirupa")), two(r.optDouble("aspectQuarterAdjustmentVirupa")),
                    two(r.optDouble("jupiterMercuryDrikBalaVirupa")), two(r.optDouble("lordShadbalaVirupa")), two(r.optDouble("occupantAdjustmentVirupa")),
                    two(r.optDouble("timeBonusVirupa")), two(r.optDouble("totalVirupa")), HoroscopeText.number(r.optDouble("totalRupa"), 3)});
        }
        table(card, rows);
    }

    private void transit(JSONObject tr, HoroscopeChartView.Style style) {
        if (tr == null) return;
        LinearLayout card = NativeUi.addSectionCard(host, context, t("🪐 கோச்சாரக் கட்டம்", "🪐 Transit Chart"));
        JSONObject req = tr.optJSONObject("requested");
        if (req != null) centered(card, t("கோச்சார தேதி/நேரம்: ", "Transit date/time: ") + req.optString("date") + " " + req.optString("time"), 13, false);
        List<String>[] signs = emptySigns();
        JSONObject lagna = tr.optJSONObject("lagna");
        int lagnaSign = lagna == null ? -1 : HoroscopeText.rasiIndex(lagna.optString("rasi"));
        if (lagnaSign >= 0) signs[lagnaSign].add(HoroscopeText.planetShort("லக்னம்", en));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("கிரகம்", "Planet"), t("ராசி", "Rasi"), t("பாகை", "Degree"), t("நட்சத்திரம்", "Nakshatra"), t("பாதம்", "Pada"), t("நிலை", "Status")});
        if (lagna != null) rows.add(new String[]{t("லக்னம்", "Ascendant"), w(lagna.optString("rasi")), HoroscopeText.dms(lagna.optDouble("longitude")), w(lagna.optString("nakshatra")), lagna.optString("pada"), "—"});
        JSONArray planets = tr.optJSONArray("planets");
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject pl = planets.optJSONObject(i);
            if (pl == null) continue;
            int sign = HoroscopeText.rasiIndex(pl.optString("rasi"));
            if (sign >= 0) signs[sign].add(planetLabel(pl) + shortDeg(pl.optDouble("longitude")));
            rows.add(new String[]{w(pl.optString("name")) + markers(pl), w(pl.optString("rasi")), HoroscopeText.dms(pl.optDouble("longitude")),
                    w(pl.optString("nakshatra")), pl.optString("pada"), retro(pl) ? t("வக்கிரம்", "Retrograde") : t("நேர்", "Direct")});
        }
        JSONObject md = tr.optJSONObject("maandi");
        if (md != null) {
            int sign = HoroscopeText.rasiIndex(md.optString("rasi"));
            if (sign >= 0) signs[sign].add(HoroscopeText.planetShort("Maandi", en) + shortDeg(md.optDouble("longitude")));
            rows.add(new String[]{t("மாந்தி", "Maandi"), w(md.optString("rasi")), HoroscopeText.dms(md.optDouble("longitude")), w(md.optString("nakshatra")), md.optString("pada"), t("நேர்", "Direct")});
        }
        chartView(card, style, lagnaSign, t("கோச்சாரம்", "Transit"), signs);
        subTitle(card, t("🪐 கோச்சார கிரக நிலைகள்", "🪐 Transit Planetary Positions"));
        table(card, rows);
    }

    private void gochara(JSONObject g, String timezone) {
        if (g == null) return;
        JSONObject sat = g.optJSONObject("saturn");
        LinearLayout card = NativeUi.addSectionCard(host, context, t("🪐 சிறப்பு சனி கோச்சாரக் காலங்கள்", "🪐 Special Saturn Transit Periods"));
        if (sat != null) {
            JSONObject current = sat.optJSONObject("current");
            subTitle(card, t("தற்போதைய சிறப்பு சனி காலம்", "Current special Saturn period"));
            if (current == null) note(card, t("தற்போது சிறப்பு சனி காலம் இல்லை.", "No special Saturn period is active currently."));
            else saturnRows(card, singleton(current));
            JSONArray previous = sat.optJSONArray("previous");
            if (previous != null && previous.length() > 0) {
                subTitle(card, t("முந்தைய " + previous.length() + " சிறப்பு சனி காலங்கள்", "Previous " + previous.length() + " special Saturn periods"));
                saturnRows(card, previous);
            }
            JSONArray next = sat.optJSONArray("next");
            if (next != null && next.length() > 0) {
                subTitle(card, t("அடுத்த " + next.length() + " சிறப்பு சனி காலங்கள்", "Next " + next.length() + " special Saturn periods"));
                saturnRows(card, next);
            }
        }
        JSONObject jup = g.optJSONObject("jupiter");
        if (jup != null && jup.optBoolean("available")) {
            subTitle(card, t("குரு சாதகமான கோச்சாரக் காலம்", "Jupiter Favourable Transit Periods"));
            JSONObject cur = jup.optJSONObject("current");
            JSONObject nxt = jup.optJSONObject("next");
            List<String[]> rows = new ArrayList<>();
            if (cur != null) rows.add(jupiterRow(t("தற்போதைய காலம்", "Current period"), cur, timezone));
            else rows.add(new String[]{t("தற்போது", "Currently"), t("சாதகமான குரு கோச்சாரம் இல்லை", "No favourable Jupiter transit active")});
            if (nxt != null) rows.add(jupiterRow(t("அடுத்த காலம்", "Next period"), nxt, timezone));
            keyValue(card, rows);
        }
    }

    private void vimshottari(JSONObject dashas, boolean expandAllLevels) {
        JSONArray periods = dashas == null ? null : dashas.optJSONArray("periods");
        if (periods == null || periods.length() == 0) return;
        if (pdfLayout) {
            vimshottariPdf(dashas, periods);
            return;
        }
        LinearLayout card = NativeUi.addSectionCard(host, context, t("📅 விம்சோத்தரி தசை", "📅 Vimshottari Dasha"));
        note(card, t("ஜென்ம நட்சத்திர அடிப்படையிலான தொடக்க மகா தசை இருப்பு: ", "Initial Mahadasha balance based on the Moon’s birth Nakshatra: ")
                + HoroscopeText.number(dashas.optDouble("balanceYears"), 5) + t(" ஆண்டுகள்", " years"));
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        // Current / next chain.
        JSONObject[] md = current(periods, today);
        if (md[0] != null) {
            JSONArray bhuktis = md[0].optJSONArray("antardashas");
            JSONObject[] bh = current(bhuktis, today);
            JSONObject[] an = bh[0] == null ? new JSONObject[2] : current(bh[0].optJSONArray("pratyantars"), today);
            List<String[]> rows = new ArrayList<>();
            rows.add(new String[]{t("மகா தசை", "Mahadasha"), period(md[0])});
            if (bh[0] != null) rows.add(new String[]{t("புக்தி", "Bhukti"), period(bh[0]) + (bh[1] != null ? "\n→ " + t("அடுத்து: ", "Next: ") + period(bh[1]) : "")});
            if (an[0] != null) rows.add(new String[]{t("அந்தரம்", "Antara"), period(an[0]) + (an[1] != null ? "\n→ " + t("அடுத்து: ", "Next: ") + period(an[1]) : "")});
            subTitle(card, t("தற்போதைய / அடுத்த தசை", "Current / Next Dasha"));
            keyValue(card, rows);
        }
        note(card, t("மகா தசையைத் தொட்டால் புக்திகள் திறக்கும்; புக்தியைத் தொட்டால் அந்தரங்கள் திறக்கும்.",
                "Tap a Mahadasha to open its Bhuktis. Tap a Bhukti to open its Antaras."));
        for (int i = 0; i < periods.length(); i++) {
            JSONObject p = periods.optJSONObject(i);
            if (p == null) continue;
            boolean active = isActive(p, today);
            TextView bar = new TextView(context);
            bar.setText(w(p.optString("lord")) + "  " + p.optString("start") + " → " + p.optString("end") + "  ▶");
            NativeUi.styleDashaBar(bar, false);
            LinearLayout.LayoutParams lp = matchWrap();
            lp.topMargin = NativeUi.dpValue(context, 8);
            card.addView(bar, lp);
            LinearLayout children = new LinearLayout(context);
            children.setOrientation(LinearLayout.VERTICAL);
            children.setVisibility(expandAllLevels || active ? View.VISIBLE : View.GONE);
            card.addView(children, matchWrap());
            bar.setOnClickListener(v -> children.setVisibility(children.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE));
            fillBhuktis(children, p, today, expandAllLevels);
        }
    }

    /** PDF-only Dasha layout: one Mahadasha per section with its nine Bhukti tables in a 3 x 3 grid. */
    private void vimshottariPdf(JSONObject dashas, JSONArray periods) {
        LinearLayout intro = NativeUi.addSectionCard(host, context,
                t("📅 விம்சோத்தரி தசை", "📅 Vimshottari Dasha"));
        note(intro, t("ஜென்ம நட்சத்திர அடிப்படையிலான தொடக்க மகா தசை இருப்பு: ",
                "Initial Mahadasha balance based on the Moon’s birth Nakshatra: ")
                + HoroscopeText.number(dashas.optDouble("balanceYears"), 5)
                + t(" ஆண்டுகள்", " years"));

        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        JSONObject[] md = current(periods, today);
        if (md[0] != null) {
            JSONArray bhuktis = md[0].optJSONArray("antardashas");
            JSONObject[] bh = current(bhuktis, today);
            JSONObject[] an = bh[0] == null ? new JSONObject[2]
                    : current(bh[0].optJSONArray("pratyantars"), today);
            List<String[]> rows = new ArrayList<>();
            rows.add(new String[]{t("மகா தசை", "Mahadasha"), period(md[0])});
            if (bh[0] != null) rows.add(new String[]{t("புக்தி", "Bhukti"),
                    period(bh[0]) + (bh[1] != null ? "\n→ " + t("அடுத்து: ", "Next: ") + period(bh[1]) : "")});
            if (an[0] != null) rows.add(new String[]{t("அந்தரம்", "Antara"),
                    period(an[0]) + (an[1] != null ? "\n→ " + t("அடுத்து: ", "Next: ") + period(an[1]) : "")});
            subTitle(intro, t("தற்போதைய / அடுத்த தசை", "Current / Next Dasha"));
            keyValue(intro, rows);
        }
        note(intro, t("ஒவ்வொரு மகா தசையிலும் 9 புக்தி அட்டவணைகள்; ஒவ்வொரு புக்தியிலும் அந்தரங்களின் தொடக்கம் மற்றும் முடிவு தேதிகள் கொடுக்கப்பட்டுள்ளன.",
                "Each Mahadasha contains its Bhukti tables; every Antaram start and end date is listed."));

        for (int i = 0; i < periods.length(); i++) {
            JSONObject mahadasha = periods.optJSONObject(i);
            if (mahadasha == null) continue;
            String mahaTitle = w(mahadasha.optString("lord")) + "  "
                    + fullDate(mahadasha.optString("start")) + " → "
                    + fullDate(mahadasha.optString("end"));
            LinearLayout mahaCard = NativeUi.addSectionCard(host, context, "");
            centered(mahaCard, mahaTitle, 13, true);

            JSONArray bhuktis = mahadasha.optJSONArray("antardashas");
            LinearLayout grid = new LinearLayout(context);
            grid.setOrientation(LinearLayout.VERTICAL);
            for (int j = 0; bhuktis != null && j < bhuktis.length(); j += 3) {
                LinearLayout gridRow = new LinearLayout(context);
                gridRow.setOrientation(LinearLayout.HORIZONTAL);
                for (int col = 0; col < 3; col++) {
                    int index = j + col;
                    if (bhuktis != null && index < bhuktis.length()) {
                        JSONObject bhukti = bhuktis.optJSONObject(index);
                        View tile = bhuktiPdfTile(bhukti, today);
                        LinearLayout.LayoutParams tileParams = new LinearLayout.LayoutParams(
                                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                        int margin = NativeUi.dpValue(context, 2);
                        tileParams.setMargins(margin, margin, margin, margin);
                        gridRow.addView(tile, tileParams);
                    } else {
                        View empty = new View(context);
                        gridRow.addView(empty, new LinearLayout.LayoutParams(
                                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                    }
                }
                grid.addView(gridRow, matchWrap());
            }
            mahaCard.addView(grid, matchWrap());
        }
    }

    private View bhuktiPdfTile(JSONObject bhukti, String today) {
        if (bhukti == null) return new View(context);
        LinearLayout tile = new LinearLayout(context);
        tile.setOrientation(LinearLayout.VERTICAL);
        tile.setPadding(NativeUi.dpValue(context, 2), NativeUi.dpValue(context, 2),
                NativeUi.dpValue(context, 2), NativeUi.dpValue(context, 2));
        tile.setBackground(NativeUi.inputBackground(context));

        TextView title = new TextView(context);
        title.setText(w(bhukti.optString("lord")) + "\n"
                + shortDate(bhukti.optString("start")) + " – " + shortDate(bhukti.optString("end")));
        title.setTextColor(NativeUi.INK);
        title.setTextSize(7.3f);
        title.setTypeface(Typeface.create("serif", Typeface.BOLD));
        title.setGravity(Gravity.CENTER);
        title.setIncludeFontPadding(false);
        title.setPadding(0, NativeUi.dpValue(context, 1), 0, NativeUi.dpValue(context, 2));
        tile.addView(title, matchWrap());

        JSONArray antaras = bhukti.optJSONArray("pratyantars");
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("அந்தரம்", "Antaram"), t("தொடக்கம்", "Start"), t("முடிவு", "End")});
        for (int i = 0; antaras != null && i < antaras.length(); i++) {
            JSONObject antara = antaras.optJSONObject(i);
            if (antara == null) continue;
            rows.add(new String[]{
                    w(antara.optString("lord")) + (isActive(antara, today) ? " ●" : ""),
                    shortDate(antara.optString("start")),
                    shortDate(antara.optString("end"))
            });
        }
        TableLayout table = new TableLayout(context);
        table.setStretchAllColumns(true);
        for (int c = 0; c < 3; c++) {
            table.setColumnStretchable(c, true);
            table.setColumnShrinkable(c, true);
        }
        for (int r = 0; r < rows.size(); r++) {
            TableRow tableRow = new TableRow(context);
            for (String value : rows.get(r)) {
                TextView cell = NativeUi.compactTableCell(context, value, r == 0, 5.4f);
                tableRow.addView(cell, new TableRow.LayoutParams(
                        0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
            table.addView(tableRow);
        }
        tile.addView(table, matchWrap());
        return tile;
    }

    private String fullDate(String iso) {
        int[] d = ymd(iso);
        return d == null ? iso : String.format(Locale.US, "%02d/%02d/%04d", d[2], d[1], d[0]);
    }

    private String shortDate(String iso) {
        int[] d = ymd(iso);
        return d == null ? iso : String.format(Locale.US, "%02d/%02d/%04d", d[2], d[1], d[0]);
    }

    private void fillBhuktis(LinearLayout container, JSONObject md, String today, boolean expandAllLevels) {
        JSONArray bhuktis = md.optJSONArray("antardashas");
        if (bhuktis == null) return;
        TextView head = new TextView(context);
        head.setText(w(md.optString("lord")) + t(" தசை — புக்திகள் ", " Dasa — Bhukthi ") + "(" + bhuktis.length() + ")");
        NativeUi.styleLabel(head);
        head.setGravity(Gravity.CENTER_HORIZONTAL);
        container.addView(head);
        for (int j = 0; j < bhuktis.length(); j++) {
            JSONObject b = bhuktis.optJSONObject(j);
            if (b == null) continue;
            TextView bar = new TextView(context);
            bar.setText(w(b.optString("lord")) + "  " + b.optString("start") + " → " + b.optString("end") + "  ▶");
            NativeUi.styleDashaBar(bar, true);
            LinearLayout.LayoutParams lp = matchWrap();
            lp.topMargin = NativeUi.dpValue(context, 6);
            lp.leftMargin = NativeUi.dpValue(context, 12);
            lp.rightMargin = NativeUi.dpValue(context, 12);
            container.addView(bar, lp);
            LinearLayout antara = new LinearLayout(context);
            antara.setOrientation(LinearLayout.VERTICAL);
            antara.setVisibility(expandAllLevels || isActive(b, today) ? View.VISIBLE : View.GONE);
            LinearLayout.LayoutParams alp = matchWrap();
            alp.leftMargin = NativeUi.dpValue(context, 12);
            alp.rightMargin = NativeUi.dpValue(context, 12);
            container.addView(antara, alp);
            JSONArray list = b.optJSONArray("pratyantars");
            List<String[]> rows = new ArrayList<>();
            rows.add(new String[]{t("அந்தரம்", "Antharam"), t("தொடக்கம்", "Start"), t("முடிவு", "End")});
            for (int k = 0; list != null && k < list.length(); k++) {
                JSONObject a = list.optJSONObject(k);
                if (a != null) rows.add(new String[]{w(a.optString("lord")) + (isActive(a, today) ? " ●" : ""), a.optString("start"), a.optString("end")});
            }
            centeredTable(antara, rows);
            bar.setOnClickListener(v -> antara.setVisibility(antara.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE));
        }
    }

    // ---------------------------------------------------------------- helpers

    private void saturnRows(LinearLayout card, JSONArray list) {
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{t("காலம்", "Period"), t("பாவம்", "House"), t("தொடக்கம்", "Start"), t("முடிவு", "End")});
        for (int i = 0; i < list.length(); i++) {
            JSONObject p = list.optJSONObject(i);
            if (p == null) continue;
            JSONObject c = p.optJSONObject("classification");
            String label = HoroscopeText.rasi(p.optInt("rasiIndex", -1), en) + " " + (c == null ? "" : en ? c.optString("english") : c.optString("tamil"));
            rows.add(new String[]{label, String.valueOf(p.optInt("houseFromMoon")), localPoint(p.optJSONObject("start")), localPoint(p.optJSONObject("end"))});
        }
        table(card, rows);
    }

    private String[] jupiterRow(String label, JSONObject p, String timezone) {
        SimpleDateFormat f = new SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.US);
        if (timezone != null && !timezone.isEmpty()) f.setTimeZone(TimeZone.getTimeZone(timezone));
        String text = t("சந்திரனிலிருந்து பாவம் ", "House ") + p.optInt("house") + t("", " from natal Moon") + "\n"
                + f.format(new Date(p.optLong("startTimestamp"))) + " → " + f.format(new Date(p.optLong("endTimestamp")));
        return new String[]{label, text};
    }

    private static String localPoint(JSONObject point) {
        if (point == null) return "—";
        int[] d = ymd(point.optString("date"));
        String date = d == null ? point.optString("date") : String.format(Locale.US, "%02d/%02d/%04d", d[2], d[1], d[0]);
        return date + " " + point.optString("time");
    }

    private static JSONArray singleton(JSONObject value) {
        JSONArray array = new JSONArray();
        array.put(value);
        return array;
    }

    private static JSONObject[] current(JSONArray list, String today) {
        JSONObject[] out = new JSONObject[2];
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            if (item != null && isActive(item, today)) {
                out[0] = item;
                out[1] = i + 1 < list.length() ? list.optJSONObject(i + 1) : null;
                break;
            }
        }
        return out;
    }

    private static boolean isActive(JSONObject p, String today) {
        String start = p.optString("start"), end = p.optString("end");
        return !start.isEmpty() && !end.isEmpty() && start.compareTo(today) <= 0 && end.compareTo(today) > 0;
    }

    private String period(JSONObject p) {
        return w(p.optString("lord")) + " (" + p.optString("start") + " → " + p.optString("end") + ")";
    }

    private JSONObject maandi(JSONObject chart) {
        JSONObject up = chart.optJSONObject("upagrahas");
        return up == null ? null : up.optJSONObject("maandi");
    }

    private static boolean retro(JSONObject planet) {
        int index = HoroscopeText.planetIndex(planet.optString("name"));
        if (index == 7 || index == 8) return true;
        JSONObject s = planet.optJSONObject("strength");
        return planet.optBoolean("retrograde") || (s != null && s.optBoolean("retrograde"));
    }

    private static boolean combust(JSONObject planet) {
        JSONObject s = planet.optJSONObject("strength");
        return planet.optBoolean("combustion") || (s != null && s.optBoolean("combustion"));
    }

    private String markers(JSONObject planet) {
        return (combust(planet) ? (en ? "(C)" : "(அ)") : "") + (retro(planet) ? (en ? "(R)" : "(வ)") : "");
    }

    private String planetLabel(JSONObject planet) {
        return HoroscopeText.planetShort(planet.optString("name"), en) + markers(planet);
    }

    private static String shortDeg(double longitude) {
        if (Double.isNaN(longitude)) return "";
        return (int) Math.floor(((longitude % 30) + 30) % 30) + "°";
    }

    private String yes(boolean value) { return value ? t("ஆம்", "Yes") : t("இல்லை", "No"); }

    private static String one(double v) { return HoroscopeText.number(v, 1); }
    private static String two(double v) { return HoroscopeText.number(v, 2); }

    private String span(JSONObject element) {
        String start = element.optString("start"), end = element.optString("end");
        if (start.isEmpty() && end.isEmpty()) return "";
        return "\n" + t("தொடக்கம்: ", "Start: ") + start + "\n" + t("முடிவு: ", "End: ") + end;
    }

    private String birthHora(JSONArray hora, String birthTime) {
        if (hora == null) return null;
        int[] hms = hms(birthTime);
        if (hms == null) return null;
        double minutes = hms[0] * 60 + hms[1] + hms[2] / 60.0;
        for (int i = 0; i < hora.length(); i++) {
            JSONObject h = hora.optJSONObject(i);
            if (h == null) continue;
            double start = h.optDouble("start"), end = h.optDouble("end");
            boolean inside = start <= end ? minutes >= start && minutes < end
                    : minutes >= start || minutes < end;
            if (inside || (minutes + 1440 >= start && minutes + 1440 < end)) return h.optString("planetEn", h.optString("planet"));
        }
        return null;
    }

    private String longDate(String iso) {
        int[] d = ymd(iso);
        return d == null ? iso : d[2] + " " + HoroscopeText.month(d[1], en) + " " + d[0];
    }

    private static int[] ymd(String iso) {
        if (iso == null || !iso.matches("\\d{4}-\\d{2}-\\d{2}")) return null;
        return new int[]{Integer.parseInt(iso.substring(0, 4)), Integer.parseInt(iso.substring(5, 7)), Integer.parseInt(iso.substring(8, 10))};
    }

    private static int[] hms(String time) {
        if (time == null || !time.matches("\\d{2}:\\d{2}(:\\d{2})?")) return null;
        return new int[]{Integer.parseInt(time.substring(0, 2)), Integer.parseInt(time.substring(3, 5)),
                time.length() >= 8 ? Integer.parseInt(time.substring(6, 8)) : 0};
    }

    private static String range(int n) { return n + "–" + (n + 1); }

    private static String join(List<String> items) {
        StringBuilder b = new StringBuilder();
        for (String item : items) { if (b.length() > 0) b.append(", "); b.append(item); }
        return b.toString();
    }

    @SuppressWarnings("unchecked")
    private static List<String>[] emptySigns() {
        List<String>[] signs = new List[12];
        for (int i = 0; i < 12; i++) signs[i] = new ArrayList<>();
        return signs;
    }

    private void chartView(LinearLayout card, HoroscopeChartView.Style style, int lagnaSign, String title, List<String>[] signs) {
        HoroscopeChartView view = new HoroscopeChartView(context);
        view.setChart(style, lagnaSign, title, en, signs);
        card.addView(view, matchWrap());
    }

    private void keyValue(LinearLayout card, List<String[]> rows) {
        TableLayout table = new TableLayout(context);
        table.setStretchAllColumns(pdfLayout);
        table.setColumnStretchable(1, true);
        table.setColumnShrinkable(1, true);
        if (pdfLayout) {
            table.setColumnStretchable(0, true);
            table.setColumnShrinkable(0, true);
        }
        for (String[] row : rows) {
            TableRow tr = new TableRow(context);
            if (pdfLayout) {
                tr.addView(NativeUi.compactTableCell(context, row[0], false, 8.1f),
                        new TableRow.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.42f));
                tr.addView(NativeUi.compactTableCell(context, row[1], false, 8.1f),
                        new TableRow.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.58f));
            } else {
                TextView key = NativeUi.tableCell(context, row[0], false);
                key.setTypeface(Typeface.create("serif", Typeface.BOLD));
                tr.addView(key, cellParams());
                tr.addView(NativeUi.tableCell(context, row[1], false), cellParams());
            }
            table.addView(tr);
        }
        card.addView(table, matchWrap());
    }

    private TableLayout compactPdfTable(List<String[]> rows, float textSize) {
        TableLayout table = new TableLayout(context);
        table.setStretchAllColumns(true);
        int columns = rows.isEmpty() ? 0 : rows.get(0).length;
        for (int c = 0; c < columns; c++) {
            table.setColumnStretchable(c, true);
            table.setColumnShrinkable(c, true);
        }
        for (int r = 0; r < rows.size(); r++) {
            TableRow tr = new TableRow(context);
            for (String value : rows.get(r)) {
                tr.addView(NativeUi.compactTableCell(context, value, r == 0, textSize),
                        new TableRow.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
            table.addView(tr);
        }
        return table;
    }

    private List<String[]> projectPdfColumns(List<String[]> rows, int[] columns) {
        List<String[]> projected = new ArrayList<>();
        for (String[] row : rows) {
            String[] values = new String[columns.length];
            for (int i = 0; i < columns.length; i++) {
                int column = columns[i];
                values[i] = column < row.length ? row[column] : "—";
            }
            projected.add(values);
        }
        return projected;
    }

    private void table(LinearLayout card, List<String[]> rows) {
        if (pdfLayout) {
            int columns = rows.isEmpty() ? 0 : rows.get(0).length;
            // Very wide numeric tables become two readable stacked tables, repeating
            // the planet/house key column instead of shrinking every header to tiny text.
            if (columns >= 7) {
                int firstCount = Math.min(6, Math.max(4, (columns + 2) / 2));
                int[] firstColumns = new int[firstCount];
                for (int i = 0; i < firstCount; i++) firstColumns[i] = i;
                int[] secondColumns = new int[columns - firstCount + 1];
                secondColumns[0] = 0;
                for (int i = firstCount; i < columns; i++) secondColumns[i - firstCount + 1] = i;

                subTitle(card, t("அட்டவணை - பகுதி 1", "Table - Part 1"));
                card.addView(compactPdfTable(projectPdfColumns(rows, firstColumns), 8.0f), matchWrap());
                subTitle(card, t("அட்டவணை - பகுதி 2", "Table - Part 2"));
                card.addView(compactPdfTable(projectPdfColumns(rows, secondColumns), 8.0f), matchWrap());
            } else {
                float textSize = columns >= 6 ? 8.0f : 8.4f;
                card.addView(compactPdfTable(rows, textSize), matchWrap());
            }
            return;
        }
        HorizontalScrollView scroll = new HorizontalScrollView(context);
        scroll.setHorizontalScrollBarEnabled(true);
        TableLayout table = new TableLayout(context);
        for (int r = 0; r < rows.size(); r++) {
            TableRow tr = new TableRow(context);
            for (String value : rows.get(r)) tr.addView(NativeUi.tableCell(context, value, r == 0), cellParams());
            table.addView(tr);
        }
        scroll.addView(table);
        card.addView(scroll, matchWrap());
    }

    /**
     * Centres the compact Antaram grid inside the available screen width.
     * The fill-viewport wrapper gives the child a full-width area; its gravity
     * centres the wrap-content table without stretching the columns.
     */
    private void centeredTable(LinearLayout card, List<String[]> rows) {
        if (pdfLayout) {
            card.addView(compactPdfTable(rows, 6.5f), matchWrap());
            return;
        }
        HorizontalScrollView scroll = new HorizontalScrollView(context);
        scroll.setHorizontalScrollBarEnabled(true);
        scroll.setFillViewport(true);

        LinearLayout viewport = new LinearLayout(context);
        viewport.setOrientation(LinearLayout.VERTICAL);
        viewport.setGravity(Gravity.CENTER_HORIZONTAL);

        TableLayout table = new TableLayout(context);
        for (int r = 0; r < rows.size(); r++) {
            TableRow tr = new TableRow(context);
            for (String value : rows.get(r)) {
                tr.addView(NativeUi.tableCell(context, value, r == 0), cellParams());
            }
            table.addView(tr);
        }

        viewport.addView(table, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        scroll.addView(viewport, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        card.addView(scroll, matchWrap());
    }

    private void subTitle(LinearLayout card, String value) {
        TextView view = new TextView(context);
        view.setText(value);
        NativeUi.styleLabel(view);
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        view.setPadding(0, NativeUi.dpValue(context, 12), 0, NativeUi.dpValue(context, 6));
        card.addView(view, matchWrap());
    }

    private void centered(LinearLayout card, String value, int size, boolean bold) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(bold ? android.graphics.Color.parseColor("#C2185B") : NativeUi.MUTED);
        view.setTypeface(Typeface.create("serif", bold ? Typeface.BOLD : Typeface.NORMAL));
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        view.setPadding(0, 0, 0, NativeUi.dpValue(context, 6));
        card.addView(view, matchWrap());
    }

    private void note(LinearLayout card, String value) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(12);
        view.setTextColor(NativeUi.MUTED);
        view.setPadding(0, NativeUi.dpValue(context, 6), 0, NativeUi.dpValue(context, 6));
        card.addView(view, matchWrap());
    }

    private static TableRow.LayoutParams cellParams() {
        return new TableRow.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    private static LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
}
