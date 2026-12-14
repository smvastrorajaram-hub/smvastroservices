package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.Spinner;
import android.widget.TableLayout;
import android.widget.TableRow;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Native rendering of the existing Advanced Analysis payload.
 * This class is presentation-only: all astrology values are read from the
 * calculation engine result and are never re-derived in the UI.
 */
final class HoroscopeAdvancedReport {
    private final Context context;
    private final LinearLayout host;
    private LinearLayout navigationHost;
    private LinearLayout renderTarget;
    private boolean captureSections;
    private final List<ReportSection> capturedSections = new ArrayList<>();
    private String activeCategoryKey = "";
    private JSONObject currentAdvanced;
    private JSONObject currentChart;
    private JSONObject currentPhase4;
    private boolean en;
    private boolean pdfLayout;
    private HoroscopeChartView.Style chartStyle;

    private static final class ReportSubSection {
        final String title;
        final LinearLayout content;
        ReportSubSection(String title, LinearLayout content) {
            this.title = title;
            this.content = content;
        }
    }

    private static final class ReportSection {
        final String title;
        final LinearLayout card;
        List<ReportSubSection> subSections = new ArrayList<>();
        ReportSection(String title, LinearLayout card) {
            this.title = title;
            this.card = card;
        }
    }

    HoroscopeAdvancedReport(Context context, LinearLayout host) {
        this.context = context;
        this.host = host;
        this.renderTarget = host;
    }

    void render(JSONObject result, HoroscopeChartView.Style style, boolean english, boolean pdf) {
        en = english;
        pdfLayout = pdf;
        chartStyle = style == null ? HoroscopeChartView.Style.SOUTH : style;
        if (result == null) return;
        currentAdvanced = result.optJSONObject("advanced");
        currentChart = result.optJSONObject("chart");
        currentPhase4 = result.optJSONObject("phase4");
        if (currentAdvanced == null || currentChart == null) {
            renderTarget = host;
            unavailable(title("மேம்பட்ட பகுப்பாய்வு", "Advanced Analysis"));
            return;
        }

        if (pdfLayout) {
            renderTarget = host;
            captureSections = false;
            renderAllSections();
            return;
        }

        // Keep the Basic report already rendered by HoroscopeReport. Only the
        // Advanced Analysis area below it is replaced during menu navigation.
        navigationHost = new LinearLayout(context);
        navigationHost.setOrientation(LinearLayout.VERTICAL);
        host.addView(navigationHost, matchWrap());
        showMainMenu();
    }

    private void renderAllSections() {
        heading(title("மேம்பட்ட ஜோதிடப் பகுப்பாய்வு", "Advanced Astrology Analysis"));
        chartAnalysis(currentAdvanced, currentChart, currentPhase4);
        dasaAnalysis(currentPhase4);
        tajakaAnalysis(currentAdvanced);
        transitAnalysis(currentAdvanced);
    }

    /** First navigation layer: the four main Advanced Analysis headings. */
    private void showMainMenu() {
        navigationHost.removeAllViews();
        NativeUi.addCreamTitleBox(navigationHost, context,
                "மேம்பட்ட ஜோதிடப் பகுப்பாய்வு", "Advanced Astrology Analysis");
        addMenuItem(navigationHost,
                title("I. ஜாதகப் பகுப்பாய்வு", "I. Chart Analysis"),
                title("14 பிரிவுகள்", "14 sections"),
                () -> showCategory("chart"));
        addMenuItem(navigationHost,
                title("II. தசா பகுப்பாய்வு", "II. Dasa Analysis"),
                title("கிடைக்கும் தசா முறைகள்", "Available Dasa systems"),
                () -> showCategory("dasa"));
        addMenuItem(navigationHost,
                title("III. தாஜகப் பகுப்பாய்வு", "III. Tajaka Analysis"),
                title("வருடாந்திர ஜாதகம், யோகங்கள், சஹம்கள்", "Solar return, Yogas and Sahams"),
                () -> showCategory("tajaka"));
        addMenuItem(navigationHost,
                title("IV. கோச்சாரப் பகுப்பாய்வு", "IV. Transit Analysis"),
                title("கோட்டா, சுதர்சன, சர்வதோபத்ர சக்கரங்கள்", "Kota, Sudarshana and Sarvatobhadra Chakras"),
                () -> showCategory("transit"));
    }

    /** Second layer: render one main heading and expose only its section headings. */
    private void showCategory(String key) {
        activeCategoryKey = key;
        navigationHost.removeAllViews();
        capturedSections.clear();
        LinearLayout bucket = new LinearLayout(context);
        bucket.setOrientation(LinearLayout.VERTICAL);
        renderTarget = bucket;
        captureSections = true;
        try {
            if ("chart".equals(key)) chartAnalysis(currentAdvanced, currentChart, currentPhase4);
            else if ("dasa".equals(key)) dasaAnalysis(currentPhase4);
            else if ("tajaka".equals(key)) tajakaAnalysis(currentAdvanced);
            else if ("transit".equals(key)) transitAnalysis(currentAdvanced);
        } finally {
            captureSections = false;
            renderTarget = navigationHost;
        }

        NativeUi.addCreamTitleBox(navigationHost, context,
                categoryTamil(key), categoryEnglish(key));
        addBackButton(navigationHost, title("‹ முதன்மைப் பட்டியல்", "‹ Main headings"),
                this::showMainMenu);
        for (ReportSection section : capturedSections) {
            section.subSections = extractSubSections(section.card);
            addMenuItem(navigationHost, section.title,
                    section.subSections.isEmpty()
                            ? title("விவரங்களைத் திறக்கவும்", "Tap to view details")
                            : title(section.subSections.size() + " துணைப் பிரிவுகள்", section.subSections.size() + " subheadings"),
                    () -> showSection(section));
        }
        if (capturedSections.isEmpty()) {
            unavailable(title("இந்தப் பிரிவிற்கான கணக்கீட்டுத் தரவு கிடைக்கவில்லை.",
                    "No calculation sections are available for this heading."));
        }
    }

    /** Third layer: list the subheadings inside a selected report heading. */
    private void showSection(ReportSection section) {
        if (section.subSections == null || section.subSections.isEmpty()) {
            showSectionDetail(section);
            return;
        }
        showSubSectionMenu(section);
    }

    private void showSubSectionMenu(ReportSection section) {
        navigationHost.removeAllViews();
        NativeUi.addCreamTitleBox(navigationHost, context, section.title,
                title("துணைப் பிரிவுகள்", "Subheadings"));
        addBackButton(navigationHost, title("‹ தலைப்புகள்", "‹ Headings"),
                () -> showCategory(activeCategoryKey));
        for (ReportSubSection sub : section.subSections) {
            addMenuItem(navigationHost, sub.title,
                    title("விவரங்களைத் திறக்கவும்", "Tap to view details"),
                    () -> showSubSectionDetail(section, sub));
        }
    }

    /** Detail page reached after tapping a subheading. */
    private void showSubSectionDetail(ReportSection section, ReportSubSection sub) {
        navigationHost.removeAllViews();
        NativeUi.addCreamTitleBox(navigationHost, context, sub.title,
                title("விரிவான கணக்கீடு", "Calculation details"));
        addBackButton(navigationHost, title("‹ துணைப் பிரிவுகள்", "‹ Subheadings"),
                () -> showSubSectionMenu(section));
        if (sub.content.getParent() instanceof ViewGroup) {
            ((ViewGroup) sub.content.getParent()).removeView(sub.content);
        }
        navigationHost.addView(sub.content, matchWrap());
    }

    private void showSectionDetail(ReportSection section) {
        navigationHost.removeAllViews();
        NativeUi.addCreamTitleBox(navigationHost, context, section.title,
                title("விரிவான கணக்கீடு", "Calculation details"));
        addBackButton(navigationHost, title("‹ தலைப்புகள்", "‹ Headings"),
                () -> showCategory(activeCategoryKey));
        if (section.card.getParent() instanceof ViewGroup) {
            ((ViewGroup) section.card.getParent()).removeView(section.card);
        }
        navigationHost.addView(section.card, matchWrap());
    }

    private List<ReportSubSection> extractSubSections(LinearLayout card) {
        List<ReportSubSection> result = new ArrayList<>();
        int firstMarker = -1;
        for (int i = 2; i < card.getChildCount(); i++) {
            Object tag = card.getChildAt(i).getTag();
            if ("SMV_ADV_SUBTITLE".equals(tag)) { firstMarker = i; break; }
        }
        if (firstMarker < 0) return result;

        List<View> bodyViews = new ArrayList<>();
        for (int i = 2; i < card.getChildCount(); i++) bodyViews.add(card.getChildAt(i));
        for (int i = card.getChildCount() - 1; i >= 2; i--) card.removeViewAt(i);

        String currentTitle = null;
        LinearLayout currentContent = null;
        LinearLayout intro = new LinearLayout(context);
        intro.setOrientation(LinearLayout.VERTICAL);
        for (View child : bodyViews) {
            if ("SMV_ADV_SUBTITLE".equals(child.getTag())) {
                if (currentContent != null && currentContent.getChildCount() > 0) {
                    result.add(new ReportSubSection(currentTitle, currentContent));
                }
                TextView label = (TextView) child;
                currentTitle = label.getText().toString();
                currentContent = new LinearLayout(context);
                currentContent.setOrientation(LinearLayout.VERTICAL);
            } else if (currentContent == null) {
                intro.addView(child);
            } else {
                currentContent.addView(child);
            }
        }
        if (intro.getChildCount() > 0) {
            result.add(0, new ReportSubSection(title("முன்னுரை", "Overview"), intro));
        }
        if (currentContent != null && currentContent.getChildCount() > 0) {
            result.add(new ReportSubSection(currentTitle, currentContent));
        }
        return result;
    }

    private void addMenuItem(LinearLayout parent, String heading, String detail, Runnable action) {
        LinearLayout item = new LinearLayout(context);
        item.setOrientation(LinearLayout.VERTICAL);
        NativeUi.styleActionBox(item);
        TextView titleView = new TextView(context);
        titleView.setText(heading);
        titleView.setTextColor(Color.parseColor("#FFF1C9"));
        titleView.setTextSize(15);
        titleView.setTypeface(android.graphics.Typeface.create("serif", android.graphics.Typeface.BOLD));
        titleView.setGravity(Gravity.CENTER);
        item.addView(titleView, matchWrap());
        TextView detailView = new TextView(context);
        detailView.setText(detail);
        detailView.setTextColor(Color.parseColor("#FBE9C0"));
        detailView.setTextSize(12);
        detailView.setGravity(Gravity.CENTER);
        item.addView(detailView, matchWrap());
        LinearLayout.LayoutParams lp = matchWrap();
        lp.bottomMargin = NativeUi.dpValue(context, 10);
        parent.addView(item, lp);
        item.setOnClickListener(v -> action.run());
    }

    private void addBackButton(LinearLayout parent, String label, Runnable action) {
        android.widget.Button back = new android.widget.Button(context);
        back.setText(label);
        NativeUi.styleCompactButton(back);
        LinearLayout.LayoutParams lp = matchWrap();
        lp.bottomMargin = NativeUi.dpValue(context, 8);
        parent.addView(back, lp);
        back.setOnClickListener(v -> action.run());
    }

    private String categoryTamil(String key) {
        if ("chart".equals(key)) return "I. ஜாதகப் பகுப்பாய்வு";
        if ("dasa".equals(key)) return "II. தசா பகுப்பாய்வு";
        if ("tajaka".equals(key)) return "III. தாஜகப் பகுப்பாய்வு";
        return "IV. கோச்சாரப் பகுப்பாய்வு";
    }

    private String categoryEnglish(String key) {
        if ("chart".equals(key)) return "I. Chart Analysis";
        if ("dasa".equals(key)) return "II. Dasa Analysis";
        if ("tajaka".equals(key)) return "III. Tajaka Analysis";
        return "IV. Transit Analysis";
    }

    // ---------------------------------------------------------------------
    // I. Chart Analysis
    // ---------------------------------------------------------------------

    private void chartAnalysis(JSONObject advanced, JSONObject chart, JSONObject phase4) {
        JSONObject v5 = advanced.optJSONObject("v5");
        JSONObject phase1 = v5 == null ? null : v5.optJSONObject("phase1");
        JSONObject phase2 = advanced.optJSONObject("phase2");
        heading(title("I. ஜாதகப் பகுப்பாய்வு", "I. Chart Analysis"));

        // 1. Bhava special features + Pushkara Navamsa.
        LinearLayout card = section(title("1. பாவ சிறப்பு அம்சங்கள்", "1. Bhava Special Features"));
        JSONObject specialLagnas = phase1 == null ? null : phase1.optJSONObject("specialLagnas");
        JSONObject bhavaFeatures = advanced.optJSONObject("bhavaSpecialFeatures");
        if (bhavaFeatures == null && phase1 != null) bhavaFeatures = phase1.optJSONObject("bhavaSpecialFeatures");
        addItemsTable(card, bhavaFeatures == null ? null : bhavaFeatures.optJSONArray("items"),
                new String[]{title("சிறப்பு அம்சம்", "Special Feature"), title("பாவம்", "House"),
                        title("கிரகம்", "Planet"), title("விளக்கம்", "Description")},
                new String[]{"name", "house", "planet", "description"});
        if (bhavaFeatures == null || bhavaFeatures.optJSONArray("items") == null) {
            unavailableInside(card, title("வர்கோத்தமம், யோகி, சகயோகி, அவயோகி, முடக்கு ராசி / நட்சத்திரம் ஆகிய பாவச் சிறப்பு தரவுகள் இந்த native payload-ல் வழங்கப்படவில்லை.",
                    "Vargottama, Yogi, Saha Yogi, Ava Yogi and Mudakku feature rows are not present in this native payload."));
        }
        JSONObject pushkara = v5 == null ? null : v5.optJSONObject("pushkaraNavamsa");
        addSubTitle(card, title("புஷ்கர நவாம்சம்", "Pushkara Navamsa"));
        addItemsTable(card, pushkara == null ? null : pushkara.optJSONArray("items"),
                new String[]{title("கிரகம் / லக்னம்", "Planet / Ascendant"), title("ராசி", "Rasi"),
                        title("பாகை", "Degree"), title("நவாம்சப் பகுதி", "Navamsa Part")},
                new String[]{"planet", "rasi", "degree", "navamsaNumber"});

        // 2. Ashtakavarga: BAV, SAV, Prastara, Kakshya and Sodhya Pinda.
        card = section(title("2. அஷ்டகவர்க்க ஆய்வு", "2. Ashtakavarga Analysis"));
        JSONObject av = advanced.optJSONObject("ashtakavarga");
        addSubTitle(card, title("பின்னாஷ்டகவர்க்கம் (BAV)", "Bhinna Ashtakavarga (BAV)"));
        addBhinnaTable(card, av == null ? null : av.optJSONArray("bhinna"));
        addSubTitle(card, title("சர்வாஷ்டகவர்க்கம் (SAV)", "Sarva Ashtakavarga (SAV)"));
        addSarvaTable(card, av == null ? null : av.optJSONArray("sarva"), chart);
        addSubTitle(card, title("பிரஸ்தார அஷ்டகவர்க்கம் (PAV)", "Prastaara Ashtakavarga (PAV)"));
        addPrastaraTables(card, av == null ? null : av.optJSONArray("bhinna"));
        JSONObject kakshya = av == null ? null : av.optJSONObject("kakshya");
        addSubTitle(card, title("கக்ஷயா அட்டவணை", "Kakshya Chart"));
        addItemsTable(card, kakshya == null ? null : kakshya.optJSONArray("items"),
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"), title("பாகை", "Degree"),
                        title("கக்ஷயா", "Kakshya"), title("அதிபதி", "Lord"), title("ரேகை", "Rekha")},
                new String[]{"planet", "rasi", "degree", "kakshyaIndex", "lord", "hasRekha"});
        JSONObject sodhya = v5 == null ? null : v5.optJSONObject("sodhyaPinda");
        addSubTitle(card, title("சோத்ய பிண்டம்", "Sodhya Pinda"));
        addItemsTable(card, sodhya == null ? null : sodhya.optJSONArray("planetPindas"),
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"),
                        title("பிந்து", "Bindus"), title("ராசி பிண்டம்", "Rasi Pinda"),
                        title("கிரக பிண்டம்", "Graha Pinda"), title("சோத்ய பிண்டம்", "Sodhya Pinda")},
                new String[]{"planet", "rasi", "bindus", "rasiPinda", "grahaPinda", "sodyaPinda"});

        // 3. Special Lagnas.
        card = section(title("3. சிறப்பு லக்னங்கள்", "3. Special Lagnas"));
        addItemsTable(card, specialLagnas == null ? null : specialLagnas.optJSONArray("items"),
                new String[]{title("லக்னம்", "Lagna"), title("ராசி", "Rasi"),
                        title("பாகை", "Degree"), title("நட்சத்திரம்", "Nakshatra"),
                        title("பாதம்", "Pada"), title("வாழ்க்கைக் குறிப்பு", "Reference")},
                new String[]{"name", "rasi", "degree", "nakshatra", "pada", "purpose"});

        // 4. Three relationship tables are consolidated in one category.
        card = section(title("4. கிரக உறவுகள்", "4. Planetary Relationships"));
        addRelationshipMatrix(card, advanced.optJSONObject("planetRelations"), chart);

        // 5. Select one of the 16 Varga charts and show its chart + planetary table.
        card = section(title("5. வர்க்கக் கட்டங்கள் — 16 வர்க்கங்கள்", "5. Divisional Charts — 16 Vargas"));
        addVargaSelector(card, advanced.optJSONArray("vargas"));

        // 6. Avastha tables.
        card = section(title("6. கிரக அவஸ்தைகள்", "6. Planetary Avasthas"));
        addItemsTable(card, advanced.optJSONArray("avastha"),
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"),
                        title("பாகை", "Degree"), title("அவஸ்தை", "Age Avastha"),
                        title("கௌரவ நிலை", "Dignity"), title("நட்சத்திரம்", "Nakshatra"),
                        title("பாதம்", "Pada")},
                new String[]{"planet", "rasi", "degree", "balaAvastha", "dignity", "nakshatra", "pada"});
        JSONObject avasthaExtra = advanced.optJSONObject("avastha154");
        addSubTitle(card, title("விழிப்பு & மனநிலை", "Alertness & Mood"));
        addItemsTable(card, avasthaExtra == null ? null : avasthaExtra.optJSONArray("alertness"),
                new String[]{title("கிரகம்", "Planet"), title("விழிப்பு நிலை", "Alertness"),
                        title("மனநிலை", "Mood")},
                new String[]{"planet", "alertState", "moodState"});
        if (avasthaExtra != null && avasthaExtra.has("activity")) {
            addSubTitle(card, title("கிரக செயல் நிலை", "Planetary Activity State"));
            addActivityStateTable(card, avasthaExtra.optJSONArray("activity"));
        }

        // 7. Arudhas and Jaimini.
        card = section(title("7. ஆருடங்கள் & ஜைமினி ஆய்வு", "7. Arudhas & Jaimini Analysis"));
        JSONObject arudhas = phase1 == null ? null : phase1.optJSONObject("arudhas");
        addSubTitle(card, title("ராசி ஆருடங்கள்", "Rasi Arudhas"));
        addItemsTable(card, arudhas == null ? null : arudhas.optJSONArray("items"),
                new String[]{title("ஆருடம்", "Arudha"), title("பாவம்", "House"),
                        title("மூல ராசி", "Source Sign"), title("அதிபதி", "Lord"),
                        title("அதிபதி ராசி", "Lord Sign"), title("ஆருட ராசி", "Arudha Sign")},
                new String[]{"name", "house", "sourceSign", "lord", "lordSign", "rasi"});
        JSONObject grahaArudhas = phase1 == null ? null : phase1.optJSONObject("grahaArudhas");
        addSubTitle(card, title("கிரக ஆருடங்கள்", "Graha Arudhas"));
        addItemsTable(card, grahaArudhas == null ? null : grahaArudhas.optJSONArray("items"),
                new String[]{title("கிரகம்", "Planet"), title("மூல ராசி", "Source Sign"),
                        title("அதிபதி", "Lord"), title("ஆருடம்", "Arudha")},
                new String[]{"planet", "sourceSign", "lord", "arudha"});
        JSONObject jaimini = advanced.optJSONObject("phase2");
        JSONObject v5Jaimini = v5 == null ? null : v5.optJSONObject("jaimini");
        addSubTitle(card, title("ஜைமினி சர காரகங்கள் & காரகாம்சம்", "Jaimini Chara Karakas & Karakamsha"));
        addItemsTable(card, jaimini == null ? null : jaimini.optJSONArray("charaKarakas"),
                new String[]{title("காரகம்", "Karaka"), title("கிரகம்", "Planet"),
                        title("ராசி", "Rasi"), title("பாகை", "Degree")},
                new String[]{"karaka", "planet", "rasi", "degreeInSignDms"});
        if (jaimini != null) addKeyValue(card, title("காரகாம்சம்", "Karakamsha"),
                jaimini.optString("karakamsha", v5Jaimini == null ? "—" : v5Jaimini.optString("karakamsha", "—")));

        // 8. Graha, Rasi and (when supplied by engine) Nakshatra aspects.
        card = section(title("8. கிரக, ராசி & நட்சத்திரப் பார்வைகள்", "8. Graha, Rasi & Nakshatra Drishti"));
        JSONObject grahaDrishti = phase1 == null ? null : phase1.optJSONObject("grahaDrishti");
        addSubTitle(card, title("கிரகப் பார்வை", "Graha Drishti"));
        addDrishtiTable(card, grahaDrishti == null ? null : grahaDrishti.optJSONArray("items"), true);
        JSONObject rasiDrishti = phase1 == null ? null : phase1.optJSONObject("rasiDrishti");
        addSubTitle(card, title("ராசிப் பார்வை", "Rasi Drishti"));
        addDrishtiTable(card, rasiDrishti == null ? null : rasiDrishti.optJSONArray("items"), false);
        JSONObject nakshatraDrishti = phase1 == null ? null : phase1.optJSONObject("nakshatraDrishti");
        addSubTitle(card, title("நட்சத்திரப் பார்வை", "Nakshatra-Based Aspects"));
        if (nakshatraDrishti != null) {
            addItemsTable(card, nakshatraDrishti.optJSONArray("items"),
                    new String[]{title("கிரகம்", "Planet"), title("மூல நட்சத்திரம்", "From Nakshatra"),
                            title("இலக்கு நட்சத்திரம்", "Aspected Nakshatra"), title("தன்மை", "Nature")},
                    new String[]{"planet", "from", "aspectedNakshatra", "nature"});
        } else {
            unavailableInside(card, title("இந்த native calculation payload-ல் நட்சத்திரப் பார்வைத் தரவு இல்லை.",
                    "Nakshatra-aspect data is not present in this native calculation payload."));
        }

        // 9. Argala / Virodhargala.
        card = section(title("9. ஆர்கலா & விரோதார்கலா", "9. Argala & Virodhargala"));
        JSONObject argala = phase1 == null ? null : phase1.optJSONObject("argala");
        addArgalaTable(card, argala == null ? null : argala.optJSONArray("items"));

        // 10. Upagrahas.
        card = section(title("10. உபகிரகங்கள்", "10. Upagrahas"));
        JSONObject upagrahas = v5 == null ? null : v5.optJSONObject("upagrahas");
        addItemsTable(card, upagrahas == null ? null : upagrahas.optJSONArray("items"),
                new String[]{title("உபகிரகம்", "Upagraha"), title("ராசி", "Rasi"),
                        title("பாகை", "Degree"), title("நட்சத்திரம்", "Nakshatra"),
                        title("பாதம்", "Pada")},
                new String[]{"name", "rasi", "degree", "nakshatra", "pada"});

        // 11. Yogas.
        card = section(title("11. யோகங்கள்", "11. Yogas"));
        JSONObject yogas = phase2 == null ? null : phase2.optJSONObject("yogas");
        addItemsTable(card, yogas == null ? null : yogas.optJSONArray("items"),
                new String[]{title("யோகம்", "Yoga"), title("வகை", "Category"),
                        title("காரணம்", "Reason"), title("விளக்கம்", "Meaning")},
                new String[]{"name", "category", "reason", "meaning"});

        // 12. Shadbala / Ishta-Kashta / Bhava Bala.
        card = section(title("12. கிரக & பாவக பலங்கள்", "12. Planetary & Bhava Strength"));
        addSubTitle(card, title("ஷட்பலம்", "Shadbala"));
        addShadbala(card, chart.optJSONArray("planets"));
        addSubTitle(card, title("இஷ்ட பலம் & கஷ்ட பலம்", "Ishta Bala & Kashta Bala"));
        addIshtaKashta(card, chart.optJSONArray("planets"));
        addSubTitle(card, title("பாவ பலம்", "Bhava Bala"));
        addBhavaBala(card, chart.optJSONObject("bhavaBala"));

        // 13. Ayurdaya references and timing windows. Do not print an overall life category.
        card = section(title("13. ஆயுள் கணக்கீடுகள் & தசா காலச் சாளரங்கள்",
                "13. Ayurdaya & Dasa Timing Windows"));
        addItemsTable(card, sodhya == null ? null : sodhya.optJSONArray("planetPindas"),
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"),
                        title("ராசி பிண்டம்", "Rasi Pinda"), title("கிரக பிண்டம்", "Graha Pinda"),
                        title("சோத்ய பிண்டம்", "Sodhya Pinda")},
                new String[]{"planet", "rasi", "rasiPinda", "grahaPinda", "sodyaPinda"});
        addAyurdayaWindows(card, phase4);

        // 14. Additional calculations & guidance (only outputs actually in payload are shown).
        card = section(title("14. துணைக் கணக்கீடுகள் & வழிகாட்டுதல்",
                "14. Additional Calculations & Guidance"));
        JSONObject remedies = advanced.optJSONObject("remedies");
        if (remedies == null && v5 != null) remedies = v5.optJSONObject("remedies");
        addSubTitle(card, title("பரிகார நடவடிக்கைகள்", "Remedial Measures"));
        addItemsTable(card, remedies == null ? null : remedies.optJSONArray("rows"),
                new String[]{title("கிரகம்", "Planet"), title("ரத்தினம்", "Gemstone"),
                        title("உலோகம்", "Metal"), title("நற்செயல்", "Good Deed"),
                        title("தானியம்", "Grain"), title("தெய்வம்", "Deity")},
                new String[]{"planet", "gemstone", "metal", "goodDeed", "grain", "deity"});
        addMissingAdditionalNotes(card, advanced);
    }

    private void dasaAnalysis(JSONObject phase4) {
        if (phase4 == null) return;
        heading(title("II. தசா பகுப்பாய்வு", "II. Dasa Analysis"));
        String[][] dasas = {
                {"ashtottari", "அஷ்டோத்தரி தசை", "Ashtottari Dasa"},
                {"narayana", "நாராயண தசை", "Narayana Dasa"},
                {"lagnaKendradi", "லக்ன கேந்திராதி தசை", "Lagna Kendradi Dasa"},
                {"sudasa", "சுத தசை", "Suda Dasa"},
                {"drigdasa", "திருக் தசை", "Drik Dasa"},
                {"niryaanaShoola", "நிர்யாண சூல தசை", "Niryaana Shoola Dasa"},
                {"shoola", "சூல தசை", "Shoola Dasa"},
                {"kalachakra", "காலசக்கர தசை", "Kalachakra Dasa"}
        };
        for (String[] item : dasas) {
            JSONObject data = phase4.optJSONObject(item[0]);
            if (data == null || !data.optBoolean("available", false)) continue;
            LinearLayout card = section(title(item[1], item[2]));
            addDasaSequence(card, data.optJSONArray("sequence"));
            JSONArray groups = data.optJSONArray("groups");
            if (groups != null) addGenericRows(card, groups, title("குழு விவரங்கள்", "Group Details"));
        }
    }

    private void tajakaAnalysis(JSONObject advanced) {
        JSONObject tajaka = advanced.optJSONObject("tajaka");
        JSONObject v5 = advanced.optJSONObject("v5");
        JSONObject sahams = v5 == null ? null : v5.optJSONObject("sahams");
        if (tajaka == null && sahams == null) return;
        heading(title("III. தாஜகப் பகுப்பாய்வு", "III. Tajaka Analysis"));
        if (tajaka != null) {
            LinearLayout card = section(title("வருடாந்திர ஜாதகம் & முன்தா", "Solar Return & Muntha"));
            JSONObject ret = tajaka.optJSONObject("returnInfo");
            if (ret != null) {
                addKeyValue(card, title("வருடாந்திர திரும்பும் தேதி", "Solar Return Date"),
                        ret.optString("returnDate") + " " + ret.optString("returnTime"));
            }
            JSONObject muntha = tajaka.optJSONObject("muntha");
            if (muntha != null) addKeyValue(card, "Muntha",
                    muntha.optString("rasi") + " · " + title("பாவம் ", "House ") + muntha.optString("house"));
            addKeyValue(card, title("ஆண்டு அதிபதி", "Year Lord"), tajaka.optString("yearLord", "—"));

            card = section(title("தாஜகப் பார்வைகள்", "Tajaka Aspects"));
            addItemsTable(card, tajaka.optJSONArray("aspects"),
                    new String[]{title("கிரகம் 1", "Planet 1"), title("கிரகம் 2", "Planet 2"),
                            title("பார்வை", "Aspect"), title("நெருங்கும் நிலை", "Applying")},
                    new String[]{"a", "b", "aspect", "ithasala"});
            card = section(title("தாஜக யோகங்கள்", "Tajaka Yogas"));
            addItemsTable(card, tajaka.optJSONArray("yogas"),
                    new String[]{title("யோகம்", "Yoga"), title("காரணம்", "Reason"),
                            title("விளக்கம்", "Meaning")},
                    new String[]{"name", "reason", "meaning"});
            card = section(title("ஹர்ஷ பலம்", "Harsha Bala"));
            addItemsTable(card, tajaka.optJSONArray("harshaBala"),
                    new String[]{title("கிரகம்", "Planet"), title("அலகுகள்", "Units")},
                    new String[]{"planet", "units"});
            JSONObject annual = tajaka.optJSONObject("annualDasas");
            JSONArray patyayini = annual == null ? null : annual.optJSONArray("patyayini");
            card = section(title("பட்யாயினி தசை", "Patyayini Dasa"));
            addItemsTable(card, patyayini,
                    new String[]{title("கிரகம்", "Planet"), title("கிரிசாம்சம்", "Krisamsa"),
                            title("பட்யாம்சம்", "Patyamsa"), title("நாட்கள்", "Days"),
                            title("தொடக்கம்", "Start"), title("முடிவு", "End")},
                    new String[]{"name", "krisamsa", "patyamsa", "days", "start", "end"});
        }
        LinearLayout card = section(title("சஹம்கள்", "Sahams"));
        addItemsTable(card, sahams == null ? null : sahams.optJSONArray("items"),
                new String[]{title("சஹம்", "Saham"), title("ராசி", "Rasi"),
                        title("பாகை", "Degree"), title("நீளவியல்", "Longitude")},
                new String[]{"name", "rasi", "degreeDms", "longitudeDms"});
    }

    private void transitAnalysis(JSONObject advanced) {
        JSONObject kota = advanced.optJSONObject("kota");
        JSONObject sudarshana = advanced.optJSONObject("sudarshana");
        JSONObject sbc = advanced.optJSONObject("sarvatobhadra");
        if (kota == null && sudarshana == null && sbc == null) return;
        heading(title("IV. கோச்சாரப் பகுப்பாய்வு", "IV. Transit Analysis"));

        LinearLayout card = section(title("கோட்டா சக்கரம்", "Kota Chakra"));
        if (kota != null) {
            KotaChakraView kotaView = new KotaChakraView(context);
            kotaView.setData(kota);
            card.addView(kotaView, matchWrap());
            addSubTitle(card, title("கோட்டா மண்டல விளக்கம்", "Kota Zone Legend"));
            List<String[]> zoneRows = new ArrayList<>();
            zoneRows.add(new String[]{title("மண்டலம்", "Zone"), title("நிறம் / பொருள்", "Color / Meaning")});
            zoneRows.add(new String[]{title("ஸ்தம்பம்", "Stambha"), title("தங்க நிறம்", "Gold")});
            zoneRows.add(new String[]{title("துர்காந்தர / மத்தியம்", "Durgantara / Madhya"), title("ஊதா நிறம்", "Purple")});
            zoneRows.add(new String[]{title("பிரகாரம்", "Prakaara"), title("பச்சை நிறம்", "Green")});
            zoneRows.add(new String[]{title("பாஹ்யம்", "Bahya"), title("பழுப்பு நிறம்", "Brown")});
            addTable(card, zoneRows);
            addKeyValue(card, title("கோட்டா ஸ்வாமி", "Kota Swami"),
                    value(kota.optJSONObject("kotaSwami"), "planet"));
            addKeyValue(card, title("கோட்டா பாலன்", "Kota Pala"),
                    value(kota.optJSONObject("kotaPala"), "planet"));
            addSubTitle(card, title("கோச்சார கிரக நிலைகள்", "Transit Planet Positions"));
            addItemsTable(card, kota.optJSONArray("planets"),
                    new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"),
                            title("பாகை", "Degree"), title("நட்சத்திரம்", "Nakshatra"),
                            title("பாதம்", "Pada"), title("நட்சத்திர எண்", "Star No."),
                            title("கோட்டா பகுதி", "Kota Zone"), title("வக்கிரம்", "Retrograde")},
                    new String[]{"planet", "rasi", "degree", "nakshatra", "pada",
                            "relativeNakshatra", "zone", "retrograde"});
        }

        card = section(title("சுதர்சன சக்கரம்", "Sudarshana Chakra"));
        if (sudarshana != null) {
            SudarshanaChakraView view = new SudarshanaChakraView(context);
            JSONArray rings = sudarshana.optJSONArray("rings");
            view.setData(rings, en);
            card.addView(view, matchWrap());
            for (int r = 0; rings != null && r < rings.length(); r++) {
                JSONObject ring = rings.optJSONObject(r);
                if (ring == null) continue;
                String ringTitle = r == 0
                        ? title("வெளி வட்டம் — லக்னம்", "Outer Ring — Lagna")
                        : r == 1 ? title("நடு வட்டம் — சந்திரன்", "Middle Ring — Chandra")
                        : title("உள் வட்டம் — சூரியன்", "Inner Ring — Surya");
                addSubTitle(card, ringTitle + " · " + ring.optString("center", ""));
                addItemsTable(card, ring.optJSONArray("houses"),
                        new String[]{title("பாவம்", "House"), title("ராசி", "Rasi"),
                                title("கிரகங்கள்", "Planets")},
                        new String[]{"house", "rasi", "planets"});
            }
        }

        card = section(title("சர்வதோபத்ர சக்கரம்", "Sarvatobhadra Chakra"));
        if (sbc != null) addSarvatobhadraGrid(card, sbc);
    }

    // ---------------------------------------------------------------------
    // Table and chart helpers
    // ---------------------------------------------------------------------

    private void addVargaSelector(LinearLayout card, JSONArray vargas) {
        if (vargas == null || vargas.length() == 0) {
            unavailableInside(card, title("வர்க்கக் கட்டத் தரவு இல்லை.", "Divisional chart data is unavailable."));
            return;
        }
        LinearLayout selectedHost = new LinearLayout(context);
        selectedHost.setOrientation(LinearLayout.VERTICAL);
        if (pdfLayout) {
            int index = findVarga(vargas, "D-9");
            renderVarga(selectedHost, vargas.optJSONObject(index < 0 ? 0 : index));
            card.addView(selectedHost, matchWrap());
            return;
        }
        Spinner chooser = new Spinner(context);
        String[] labels = new String[vargas.length()];
        for (int i = 0; i < vargas.length(); i++) {
            JSONObject v = vargas.optJSONObject(i);
            labels[i] = v == null ? "D-" + (i + 1) : vargaLabel(v);
        }
        ArrayAdapter<String> adapter = new ArrayAdapter<>(context,
                android.R.layout.simple_spinner_item, labels);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        chooser.setAdapter(adapter);
        int d9 = findVarga(vargas, "D-9");
        chooser.setSelection(d9 < 0 ? 0 : d9);
        card.addView(chooser, matchWrap());
        card.addView(selectedHost, matchWrap());
        chooser.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                selectedHost.removeAllViews();
                renderVarga(selectedHost, vargas.optJSONObject(position));
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });
    }

    private void renderVarga(LinearLayout target, JSONObject varga) {
        if (varga == null) return;
        JSONObject lagna = varga.optJSONObject("lagna");
        int lagnaSign = lagna == null ? -1 : HoroscopeText.rasiIndex(lagna.optString("rasi"));
        @SuppressWarnings("unchecked")
        List<String>[] signs = new List[12];
        for (int i = 0; i < 12; i++) signs[i] = new ArrayList<>();
        if (lagnaSign >= 0) {
            String asc = HoroscopeText.planetShort("லக்னம்", en);
            signs[lagnaSign].add(asc + (lagna.optString("degree").isEmpty() ? "" : " " + shortDegree(lagna.optString("degree"))));
        }
        JSONArray planets = varga.optJSONArray("planets");
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            if (p == null) continue;
            int sign = HoroscopeText.rasiIndex(p.optString("rasi"));
            if (sign >= 0) signs[sign].add(HoroscopeText.planetShort(p.optString("planet"), en)
                    + (p.optString("degree").isEmpty() ? "" : " " + shortDegree(p.optString("degree"))));
        }
        HoroscopeChartView chart = new HoroscopeChartView(context);
        chart.setChart(chartStyle, lagnaSign, vargaLabel(varga), en, signs);
        target.addView(chart, matchWrap());

        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"),
                title("பாகை", "Degree"), title("நட்சத்திரம்", "Nakshatra"),
                title("பாதம்", "Pada")});
        if (lagna != null) rows.add(new String[]{title("லக்னம்", "Ascendant"),
                lagna.optString("rasi"), lagna.optString("degree"),
                lagna.optString("nakshatra"), lagna.optString("pada")});
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            if (p == null) continue;
            rows.add(new String[]{HoroscopeText.word(p.optString("planet"), en), p.optString("rasi"),
                    p.optString("degree"), p.optString("nakshatra"), p.optString("pada")});
        }
        addTable(target, rows);
    }

    private String vargaLabel(JSONObject v) {
        String d = v.optString("division");
        String name = v.optString("name");
        if (en) return d + " · " + name;
        String taName = name;
        if ("Rasi".equals(name)) taName = "ராசி";
        else if ("Hora".equals(name)) taName = "ஹோரா";
        else if ("Drekkana".equals(name)) taName = "திரேக்காணம்";
        else if ("Chaturthamsa".equals(name)) taName = "சதுர்த்தாம்சம்";
        else if ("Saptamsa".equals(name)) taName = "சப்தாம்சம்";
        else if ("Navamsa".equals(name)) taName = "நவாம்சம்";
        else if ("Dasamsa".equals(name)) taName = "தசாம்சம்";
        else if ("Dwadasamsa".equals(name)) taName = "துவாதசாம்சம்";
        else if ("Shodasamsa".equals(name)) taName = "ஷோடசாம்சம்";
        else if ("Vimsamsa".equals(name)) taName = "விம்சாம்சம்";
        else if ("Chaturvimsamsa".equals(name)) taName = "சதுர்விம்சாம்சம்";
        else if ("Bhamsa".equals(name)) taName = "பாம்சம்";
        else if ("Trimsamsa".equals(name)) taName = "திரிம்சாம்சம்";
        else if ("Khavedamsa".equals(name)) taName = "கவேதாம்சம்";
        else if ("Akshavedamsa".equals(name)) taName = "அக்ஷவேதாம்சம்";
        else if ("Shashtiamsa".equals(name)) taName = "ஷஷ்டியாம்சம்";
        return d + " · " + taName;
    }

    private int findVarga(JSONArray vargas, String division) {
        for (int i = 0; vargas != null && i < vargas.length(); i++) {
            JSONObject v = vargas.optJSONObject(i);
            if (v != null && division.equals(v.optString("division"))) return i;
        }
        return -1;
    }

    private void addBhinnaTable(LinearLayout card, JSONArray rows) {
        if (rows == null) return;
        List<String[]> table = new ArrayList<>();
        String[] header = new String[14];
        header[0] = title("கிரகம்", "Planet");
        for (int i = 0; i < 12; i++) header[i + 1] = HoroscopeText.rasi(i, en);
        header[13] = title("மொத்தம்", "Total");
        table.add(header);
        for (int i = 0; i < rows.length(); i++) {
            JSONObject item = rows.optJSONObject(i);
            if (item == null) continue;
            JSONArray bindus = item.optJSONArray("bindus");
            String[] line = new String[14];
            line[0] = HoroscopeText.word(item.optString("planet"), en);
            for (int j = 0; j < 12; j++) line[j + 1] = bindus == null ? "—" : String.valueOf(bindus.optInt(j));
            line[13] = String.valueOf(item.optInt("total"));
            table.add(line);
        }
        addTable(card, table);
    }

    private void addSarvaTable(LinearLayout card, JSONArray values, JSONObject chartData) {
        if (values == null || values.length() < 12) return;
        List<String>[] entries = emptySigns();
        for (int i = 0; i < 12; i++) {
            entries[i].add(String.valueOf(values.optInt(i)));
            entries[i].add(title("SAV பிந்து", "SAV Bindus"));
        }
        JSONObject lagna = chartData == null ? null : chartData.optJSONObject("lagna");
        int lagnaSign = lagna == null ? -1
                : Math.floorMod((int) Math.floor(lagna.optDouble("longitude", 0.0) / 30.0), 12);
        HoroscopeChartView savChart = new HoroscopeChartView(context);
        savChart.setChart(chartStyle, lagnaSign,
                title("சர்வாஷ்டகவர்க்கம்", "Sarvashtakavarga"), en, entries);
        card.addView(savChart, matchWrap());

        addKeyValue(card, title("மொத்த பிந்துக்கள்", "Total Bindus"),
                String.valueOf(sum(values)));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("ராசி", "Rasi"), title("சர்வாஷ்டக பிந்து", "Sarva Bindus")});
        for (int i = 0; i < 12; i++) {
            rows.add(new String[]{HoroscopeText.rasi(i, en), String.valueOf(values.optInt(i))});
        }
        addTable(card, rows);
    }

    private int sum(JSONArray values) {
        int total = 0;
        for (int i = 0; values != null && i < values.length() && i < 12; i++) total += values.optInt(i);
        return total;
    }

    @SuppressWarnings("unchecked")
    private List<String>[] emptySigns() {
        List<String>[] signs = new List[12];
        for (int i = 0; i < 12; i++) signs[i] = new ArrayList<>();
        return signs;
    }

    private void addPrastaraTables(LinearLayout card, JSONArray rows) {
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject item = rows.optJSONObject(i);
            if (item == null) continue;
            JSONArray prastara = item.optJSONArray("prastara");
            if (prastara == null) continue;
            addSubTitle(card, HoroscopeText.word(item.optString("planet"), en));
            List<String[]> table = new ArrayList<>();
            table.add(new String[]{title("ராசி", "Rasi"), "Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "As"});
            for (int sign = 0; sign < Math.min(12, prastara.length()); sign++) {
                JSONArray row = prastara.optJSONArray(sign);
                String[] cells = new String[9];
                cells[0] = HoroscopeText.rasi(sign, en);
                for (int j = 0; j < 8; j++) cells[j + 1] = row == null ? "—" : String.valueOf(row.optInt(j));
                table.add(cells);
            }
            addTable(card, table);
        }
    }

    private void addRelationshipMatrix(LinearLayout card, JSONObject relations, JSONObject chart) {
        JSONArray relationRows = relations == null ? null : relations.optJSONArray("rows");
        JSONArray chartPlanets = chart == null ? null : chart.optJSONArray("planets");
        String[] planets = {
                "சூரியன்", "சந்திரன்", "செவ்வாய்", "புதன்", "குரு",
                "சுக்கிரன்", "சனி", "ராகு", "கேது"
        };
        Map<String, Integer> signs = new HashMap<>();
        for (int i = 0; chartPlanets != null && i < chartPlanets.length(); i++) {
            JSONObject item = chartPlanets.optJSONObject(i);
            if (item == null) continue;
            String name = HoroscopeText.word(item.optString("name"), false);
            if (item.has("longitude")) {
                signs.put(name, Math.floorMod((int) Math.floor(item.optDouble("longitude") / 30.0), 12));
            }
        }

        Map<String, JSONObject> matrix = new HashMap<>();
        for (int i = 0; relationRows != null && i < relationRows.length(); i++) {
            JSONObject item = relationRows.optJSONObject(i);
            if (item == null) continue;
            matrix.put(item.optString("from") + "|" + item.optString("to"), item);
        }

        addSubTitle(card, title("ஒன்பது கிரகங்களின் நட்பு–பகை அட்டவணை",
                "Nine-Planet Friendship & Enmity Matrix"));
        addKeyValue(card, title("அட்டவணை வாசிக்கும் முறை", "Matrix legend"),
                title("இ = இயற்கை · த = தற்காலிக · ப = பஞ்சதா உறவு",
                        "N = Natural · T = Temporary · P = Panchadha relationship"));

        TableLayout table = new TableLayout(context);
        table.setStretchAllColumns(false);
        TableRow header = new TableRow(context);
        addMatrixCell(header, title("கிரகம்", "Planet"), true, true);
        for (String planet : planets) {
            addMatrixCell(header, HoroscopeText.planetShort(planet, en), true, false);
        }
        table.addView(header);

        for (String from : planets) {
            TableRow row = new TableRow(context);
            addMatrixCell(row, HoroscopeText.planetShort(from, en), true, true);
            for (String to : planets) {
                String cell;
                if (from.equals(to)) {
                    cell = title("சுயம்", "Self");
                } else {
                    JSONObject data = matrix.get(from + "|" + to);
                    String natural = data == null ? null : data.optString("natural", null);
                    String temporary = data == null ? null : data.optString("temporary", null);
                    String compound = data == null ? null : data.optString("compound", null);

                    // All nine-graha temporary and available Panchadha values are
                    // provided by the shared website calculation function. Null natural
                    // values are intentional where BPHS/Santhanam gives no directional
                    // relationship; never turn an unspecified value into Neutral.
                    cell = relationCell(natural, temporary, compound);
                }
                addMatrixCell(row, cell, false, false);
            }
            table.addView(row);
        }

        HorizontalScrollView scroll = new HorizontalScrollView(context);
        scroll.setHorizontalScrollBarEnabled(true);
        scroll.setFillViewport(false);
        scroll.addView(table, new HorizontalScrollView.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        card.addView(scroll, matchWrap());

        addSubTitle(card, title("ஆதார நூல்கள் மற்றும் பயன்படுத்திய முறை", "Sources & selected method"));
        List<String[]> sourceRows = new ArrayList<>();
        sourceRows.add(new String[]{title("BPHS அத்தியாயம் 3, சுலோகம் 55", "BPHS Ch.3, v.55"),
                title("ஏழு பாரம்பரிய கிரகங்களின் இயற்கை உறவுகள்", "Natural relations of the seven classical grahas")});
        sourceRows.add(new String[]{title("BPHS அத்தியாயம் 3, சுலோகங்கள் 56–58", "BPHS Ch.3, vv.56–58"),
                title("தற்காலிக மற்றும் பஞ்சதா உறவுக் கணக்கீடு", "Temporary and Panchadha calculation rules")});
        sourceRows.add(new String[]{title("R. Santhanam — BPHS Ch.3 குறிப்பு", "R. Santhanam — BPHS Ch.3 note"),
                title("ராகு, கேதுவுக்கான தனித்தனி இயற்கை உறவுகள்", "Separate natural-relationship rows for Rahu and Ketu")});
        sourceRows.add(new String[]{title("Om Swami — Astrology Camp, பக்கம் 24", "Om Swami — Astrology Camp, p.24"),
                title("ஏழு கிரகங்கள் ராகு/கேதுவை நோக்கும் திசை உறவுகள்", "Directional classical-graha-to-node relationships")});
        sourceRows.add(new String[]{title("Phaladeepika II.35", "Phaladeepika II.35"),
                title("ராகு–கேது பரஸ்பர உறவுக்கு பயன்படுத்திய 'மீதியவை பகை' விதி", "The 'remaining grahas are enemies' rule used for Rahu–Ketu")});
        addTable(card, sourceRows);
        unavailableInside(card, title(
                "குறிப்பு: இயற்கை உறவு எப்போதும் இருதிசையிலும் ஒன்றாக இருக்க வேண்டியதில்லை. Phaladeepika II.35-ல் இரு நிழல் கிரகங்களுக்கும் ஒரே மாற்று வரிசை கூறப்பட்டுள்ளது: புதன், சனி, சுக்கிரன் நட்பு; செவ்வாய் சமம்; சூரியன், சந்திரன், குரு மற்றும் மற்ற நிழல் கிரகம் பகை. Frawley விளக்கத்தில் சில மரபுகள் ராகுவுக்கு சனி போன்ற, கேதுவுக்கு செவ்வாய் போன்ற உறவுகளைப் பயன்படுத்துகின்றன. இம்மாற்று முறைகள் கலக்கப்படாமல், மேலே பட்டியலிட்ட ஆதாரங்களின் அடிப்படையில் தேர்ந்தெடுக்கப்பட்ட திசைமுறை அட்டவணை காட்டப்படுகிறது. தற்காலிக உறவும் பஞ்சதா உறவும் ஒவ்வொரு ஜாதகத்தின் உண்மையான கிரக இருப்பிடத்திலிருந்து ஒன்பது கிரகங்களுக்கும் கணக்கிடப்படுகின்றன.",
                "Note: Natural friendship is not necessarily reciprocal. Phaladeepika II.35 gives an alternative common node scheme: Mercury, Saturn and Venus are friends of both nodes; Mars is neutral; Sun, Moon, Jupiter and the other node are enemies. Frawley's discussion also records the alternative of assigning Saturn-like relations to Rahu and Mars-like relations to Ketu. These alternatives are kept separate; the displayed directional matrix follows the source-combination listed above. Temporary and Panchadha relations are calculated from the actual positions of all nine grahas."));
    }

    private void addMatrixCell(TableRow row, String value, boolean header, boolean rowHeader) {
        float size = pdfLayout ? 5.8f : 7.2f;
        TextView cell = NativeUi.compactTableCell(context, value, header, size);
        cell.setGravity(Gravity.CENTER);
        cell.setMaxLines(4);
        cell.setMinHeight(NativeUi.dpValue(context, pdfLayout ? 32 : 44));
        int width = rowHeader ? (pdfLayout ? 42 : 58) : (pdfLayout ? 38 : 54);
        row.addView(cell, new TableRow.LayoutParams(
                NativeUi.dpValue(context, width), ViewGroup.LayoutParams.WRAP_CONTENT));
    }

    private String relationCell(String natural, String temporary, String compound) {
        String n = relationShort(natural);
        String t = relationShort(temporary);
        String p = relationShort(compound);
        if (en) return "N:" + n + "\\nT:" + t + "\\nP:" + p;
        return "இ:" + n + "\\nத:" + t + "\\nப:" + p;
    }

    private String relationShort(String raw) {
        if (raw == null || raw.isEmpty() || "null".equals(raw)) return "—";
        if (en) {
            switch (raw) {
                case "friend": return "Fr";
                case "enemy": return "En";
                case "neutral": return "Ne";
                case "adhimitra": return "AdMi";
                case "mitra": return "Mi";
                case "sama": return "Sam";
                case "satru": return "En";
                case "adhisatru": return "AdEn";
                default: return raw;
            }
        }
        switch (raw) {
            case "friend": return "நட்";
            case "enemy": return "பகை";
            case "neutral": return "சம";
            case "adhimitra": return "அதி-நட்";
            case "mitra": return "நட்";
            case "sama": return "சம";
            case "satru": return "பகை";
            case "adhisatru": return "அதி-பகை";
            default: return raw;
        }
    }

    private String relation(String raw) {
        if (en) return raw;
        switch (raw) {
            case "friend": return "நட்பு";
            case "neutral": return "சமம்";
            case "enemy": return "பகை";
            case "adhimitra": return "அதிமித்திரம்";
            case "mitra": return "மித்திரம்";
            case "sama": return "சமம்";
            case "satru": return "சத்ரு";
            case "adhisatru": return "அதிசத்ரு";
            default: return raw;
        }
    }

    private void addDrishtiTable(LinearLayout card, JSONArray items, boolean graha) {
        if (items == null) return;
        List<String[]> rows = new ArrayList<>();
        rows.add(graha
                ? new String[]{title("கிரகம்", "Planet"), title("இருக்கும் ராசி", "From Rasi"), title("பார்க்கும் பாவம் / ராசி", "Aspected House / Rasi")}
                : new String[]{title("கிரகம்", "Planet"), title("இருக்கும் ராசி", "From Rasi"), title("ராசி வகை", "Rasi Type"), title("பார்க்கும் ராசிகள்", "Aspected Rasis")});
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            JSONArray aspects = item.optJSONArray("aspects");
            List<String> targets = new ArrayList<>();
            for (int j = 0; aspects != null && j < aspects.length(); j++) {
                Object a = aspects.opt(j);
                if (a instanceof JSONObject) {
                    JSONObject x = (JSONObject) a;
                    targets.add(title("பாவம் ", "House ") + x.optString("house") + " · " + x.optString("rasi"));
                } else targets.add(String.valueOf(a));
            }
            rows.add(graha
                    ? new String[]{HoroscopeText.word(item.optString("planet"), en),
                        item.optString("from"), join(targets)}
                    : new String[]{HoroscopeText.word(item.optString("planet"), en),
                        item.optString("from"), item.optString("type"), join(targets)});
        }
        addTable(card, rows);
    }

    private void addArgalaTable(LinearLayout card, JSONArray items) {
        if (items == null) return;
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("இலக்கு ராசி", "Target Rasi"), title("ஆர்கலா", "Argala"),
                title("விரோதார்கலா", "Virodhargala")});
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            rows.add(new String[]{item.optString("targetSign"),
                    argalaText(item.optJSONArray("argala"), false),
                    argalaText(item.optJSONArray("virodhargala"), true)});
        }
        addTable(card, rows);
    }

    private String argalaText(JSONArray items, boolean opposite) {
        List<String> lines = new ArrayList<>();
        for (int i = 0; items != null && i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            JSONArray planets = item.optJSONArray("planets");
            List<String> names = new ArrayList<>();
            for (int j = 0; planets != null && j < planets.length(); j++) {
                names.add(HoroscopeText.word(planets.optString(j), en));
            }
            lines.add((opposite ? item.optString("blocksPosition") : item.optString("position"))
                    + " · " + item.optString("sourceSign") + " · " + join(names));
        }
        return join(lines);
    }

    private void addShadbala(LinearLayout card, JSONArray planets) {
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("கிரகம்", "Planet"), title("ஸ்தானம்", "Sthana"),
                title("திக்", "Dig"), title("காலம்", "Kala"), title("சேஷ்டா", "Cheshta"),
                title("நைசர்கிகம்", "Naisargika"), title("திருக்", "Drig"),
                title("மொத்த விரூபம்", "Total Virupa"), title("ரூபம்", "Rupa"),
                title("தரம்", "Rank")});
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject planet = planets.optJSONObject(i);
            JSONObject strength = planet == null ? null : planet.optJSONObject("strength6");
            if (strength == null || !strength.optBoolean("available")) continue;
            JSONObject components = strength.optJSONObject("components");
            if (components == null) continue;
            JSONObject sthana = components.optJSONObject("sthana");
            JSONObject kala = components.optJSONObject("kala");
            rows.add(new String[]{
                    HoroscopeText.word(planet.optString("name"), en),
                    number(sthana == null ? components : sthana, sthana == null ? "sthana" : "total"),
                    number(components, "dig"),
                    number(kala == null ? components : kala, kala == null ? "kala" : "total"),
                    number(components, "cheshta"),
                    number(components, "naisargika"),
                    number(components, "drik"),
                    number(strength, "totalVirupa"),
                    number(strength, "totalRupa"),
                    strength.optString("rankText", "—")
            });
        }
        if (rows.size() > 1) addTable(card, rows);
        else unavailableInside(card, title("ஷட்பலத் தரவு கிடைக்கவில்லை.", "Shadbala data is unavailable."));
    }

    private void addBhavaBala(LinearLayout card, JSONObject bhavaBala) {
        JSONArray list = bhavaBala == null ? null : bhavaBala.optJSONArray("rows");
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("பாவம்", "House"), title("பாவ மத்தியம்", "Bhava Madhya"),
                title("அதிபதி", "Lord"), title("திக் பலம்", "Dig Bala"),
                title("பார்வை கூடுதல்", "Aspect Adjustment"), title("குரு/புதன் திருக்", "Jup/Merc Drik"),
                title("அதிபதி ஷட்பலம்", "Lord Shadbala"), title("கிரக சேர்க்கை", "Occupant Adjustment"),
                title("கால கூடுதல்", "Time Addition"), title("மொத்த விரூபம்", "Total Virupa"),
                title("ரூபம்", "Rupa")});
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject row = list.optJSONObject(i);
            if (row == null) continue;
            rows.add(new String[]{row.optString("house"),
                    HoroscopeText.word(row.optString("signName"), en) + " · " + number(row, "longitude") + "°",
                    HoroscopeText.word(row.optString("lord"), en),
                    number(row, "digBalaVirupa"), number(row, "aspectQuarterAdjustmentVirupa"),
                    number(row, "jupiterMercuryDrikBalaVirupa"), number(row, "lordShadbalaVirupa"),
                    number(row, "occupantAdjustmentVirupa"), number(row, "timeBonusVirupa"),
                    number(row, "totalVirupa"), number(row, "totalRupa")});
        }
        if (rows.size() > 1) addTable(card, rows);
        else unavailableInside(card, title("பாவ பலத் தரவு கிடைக்கவில்லை.", "Bhava Bala data is unavailable."));
    }

    private void addIshtaKashta(LinearLayout card, JSONArray planets) {
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("கிரகம்", "Planet"), title("இஷ்ட பலம்", "Ishta Bala"),
                title("கஷ்ட பலம்", "Kashta Bala")});
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            JSONObject s = p == null ? null : p.optJSONObject("strength6");
            JSONObject ik = s == null ? null : s.optJSONObject("ishtaKashta");
            if (ik == null || !ik.optBoolean("available", false)) continue;
            rows.add(new String[]{HoroscopeText.word(p.optString("name"), en),
                    number(ik, "ishtaPhala"), number(ik, "kashtaPhala")});
        }
        if (rows.size() == 1) {
            unavailableInside(card, title("இஷ்ட/கஷ்ட பலத் தரவு கிடைக்கவில்லை.",
                    "Ishta/Kashta values are unavailable in this result."));
        } else addTable(card, rows);
    }

    private void addAyurdayaWindows(LinearLayout card, JSONObject phase4) {
        JSONObject research = phase4 == null ? null : phase4.optJSONObject("pvrResearch");
        JSONObject longevity = research == null ? null : research.optJSONObject("longevity");
        JSONObject timing = longevity == null ? null : longevity.optJSONObject("dasaTiming");
        if (timing == null) {
            unavailableInside(card, title("காலச் சாளரத் தரவு கிடைக்கவில்லை.",
                    "Dasa timing-window data is unavailable in this result."));
            return;
        }
        JSONObject nir = timing.optJSONObject("niryaanaShoola");
        JSONObject shoola = timing.optJSONObject("shoola");
        addSubTitle(card, title("நிர்யாண சூல காலச் சாளரங்கள்", "Niryaana Shoola Timing Windows"));
        addTimingRows(card, nir == null ? null : nir.optJSONArray("periods"));
        addSubTitle(card, title("சூல தசைக் காலச் சாளரங்கள்", "Shoola Dasa Timing Windows"));
        addTimingRows(card, shoola == null ? null : shoola.optJSONArray("periods"));
        JSONObject special = longevity.optJSONObject("specialIndicators");
        if (special != null) {
            addSubTitle(card, title("ருத்ரன் / திரிசூல தொடர்புடைய குறிப்புகள்",
                    "Rudra / Trishoola References"));
            addKeyValue(card, title("ருத்ரன்", "Rudra"), special.optString("rudra", "—"));
            addKeyValue(card, title("மகேஷ்வரன்", "Maheshwara"), special.optString("maheshwara", "—"));
            JSONArray matches = special.optJSONArray("niryaanaShoolaMatches");
            addTimingRows(card, matches);
        }
    }

    private void addTimingRows(LinearLayout card, JSONArray periods) {
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("ராசி", "Rasi"), title("கால அளவு", "Years"),
                title("தொடக்கம்", "Start"), title("முடிவு", "End")});
        for (int i = 0; periods != null && i < periods.length(); i++) {
            JSONObject p = periods.optJSONObject(i);
            if (p == null) continue;
            rows.add(new String[]{rasiValue(p.opt("rasi")), p.optString("years"),
                    p.optString("start"), p.optString("end")});
        }
        if (rows.size() > 1) addTable(card, rows);
    }

    private void addDasaSequence(LinearLayout card, JSONArray sequence) {
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("ராசி / தசை", "Rasi / Dasa"), title("ஆண்டுகள்", "Years"),
                title("தொடக்கம்", "Start"), title("முடிவு", "End")});
        for (int i = 0; sequence != null && i < sequence.length(); i++) {
            JSONObject p = sequence.optJSONObject(i);
            if (p == null) continue;
            rows.add(new String[]{rasiValue(p.has("rasi") ? p.opt("rasi") : p.opt("lord")),
                    p.optString("years"), p.optString("start"), p.optString("end")});
        }
        if (rows.size() > 1) addTable(card, rows);
    }

    private void addSarvatobhadraGrid(LinearLayout card, JSONObject sbc) {
        JSONArray grid = sbc == null ? null : sbc.optJSONArray("grid");
        if (grid == null || grid.length() != 9) {
            unavailableInside(card, title("சர்வதோபத்ர 9×9 கட்டத் தரவு கிடைக்கவில்லை.",
                    "Sarvatobhadra 9×9 grid data is unavailable."));
            return;
        }

        addKeyValue(card, title("ஜன்ம நட்சத்திரம்", "Janma Nakshatra"),
                sbc.optString("centerNakshatra", "—"));
        TableLayout table = new TableLayout(context);
        table.setStretchAllColumns(false);
        for (int r = 0; r < 9; r++) {
            JSONArray cells = grid.optJSONArray(r);
            if (cells == null || cells.length() != 9) continue;
            TableRow row = new TableRow(context);
            for (int c = 0; c < 9; c++) {
                JSONObject cell = cells.optJSONObject(c);
                String value = cell == null ? "" : cell.optString("label", "");
                JSONArray marks = cell == null ? null : cell.optJSONArray("planets");
                JSONArray vedha = cell == null ? null : cell.optJSONArray("vedha");
                String planetMarks = shortPlanetNames(marks);
                if (!planetMarks.isEmpty()) value += "\\n" + planetMarks;
                if (vedha != null && vedha.length() > 0) value += "\\n•";
                TextView v = new TextView(context);
                v.setText(value);
                v.setTextColor(Color.parseColor("#4A1620"));
                v.setTextSize(pdfLayout ? 6.5f : 8f);
                v.setGravity(Gravity.CENTER);
                v.setIncludeFontPadding(false);
                v.setMaxLines(3);
                v.setPadding(NativeUi.dpValue(context, 1), NativeUi.dpValue(context, 2),
                        NativeUi.dpValue(context, 1), NativeUi.dpValue(context, 2));
                GradientDrawable background = new GradientDrawable();
                background.setColor(sarvatobhadraCellColor(cell == null ? "" : cell.optString("type"),
                        marks != null && marks.length() > 0));
                background.setStroke(NativeUi.dpValue(context, 1), Color.parseColor("#D9B26A"));
                v.setBackground(background);
                row.addView(v, new TableRow.LayoutParams(
                        NativeUi.dpValue(context, pdfLayout ? 30 : 36),
                        NativeUi.dpValue(context, pdfLayout ? 34 : 42)));
            }
            table.addView(row);
        }
        HorizontalScrollView scroll = new HorizontalScrollView(context);
        scroll.setHorizontalScrollBarEnabled(true);
        scroll.setFillViewport(false);
        scroll.addView(table, new HorizontalScrollView.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        card.addView(scroll, matchWrap());

        addSubTitle(card, title("நட்சத்திரம் மற்றும் கிரக இருப்பிடங்கள்", "Nakshatra & Planet Positions"));
        addItemsTable(card, sbc.optJSONArray("planetMarks"),
                new String[]{title("கிரகம்", "Planet"), title("நட்சத்திரம்", "Nakshatra"),
                        title("பாதம்", "Pada"), title("ராசி", "Rasi"),
                        title("பாகை", "Degree"), title("வக்கிரம்", "Retrograde")},
                new String[]{"planet", "nakshatra", "pada", "rasi", "degree", "retrograde"});
        addSubTitle(card, title("திதி — கிழமை வகைகள்", "Tithi & Weekday Groups"));
        addItemsTable(card, sbc.optJSONArray("tithiGroups"),
                new String[]{title("வகை", "Group"), title("திதிகள்", "Tithis"),
                        title("கிழமைகள்", "Weekdays")},
                new String[]{"name", "tithis", "weekdays"});
    }

    private int sarvatobhadraCellColor(String type, boolean occupied) {
        if (occupied) return Color.parseColor("#F6DDA2");
        if ("nakshatra".equals(type)) return Color.parseColor("#FFF0CC");
        if ("rasi".equals(type)) return Color.parseColor("#E8E3F3");
        if ("tithi".equals(type)) return Color.parseColor("#F3DEDA");
        if ("vowel".equals(type)) return Color.parseColor("#E6EFD9");
        return Color.parseColor("#FFFDF7");
    }

    private String shortPlanetNames(JSONArray planets) {
        List<String> names = new ArrayList<>();
        for (int i = 0; planets != null && i < planets.length(); i++) {
            String raw = planets.optString(i, "");
            String shortName;
            if (en) {
                if ("Sun".equals(raw)) shortName = "Su";
                else if ("Moon".equals(raw)) shortName = "Mo";
                else if ("Mars".equals(raw)) shortName = "Ma";
                else if ("Mercury".equals(raw)) shortName = "Me";
                else if ("Jupiter".equals(raw)) shortName = "Ju";
                else if ("Venus".equals(raw)) shortName = "Ve";
                else if ("Saturn".equals(raw)) shortName = "Sa";
                else if ("Rahu".equals(raw)) shortName = "Ra";
                else if ("Ketu".equals(raw)) shortName = "Ke";
                else shortName = raw;
            } else {
                if ("சூரியன்".equals(raw)) shortName = "சூ";
                else if ("சந்திரன்".equals(raw)) shortName = "சந்";
                else if ("செவ்வாய்".equals(raw)) shortName = "செ";
                else if ("புதன்".equals(raw)) shortName = "பு";
                else if ("குரு".equals(raw)) shortName = "கு";
                else if ("சுக்கிரன்".equals(raw)) shortName = "சுக்";
                else if ("சனி".equals(raw)) shortName = "ச";
                else if ("ராகு".equals(raw)) shortName = "ரா";
                else if ("கேது".equals(raw)) shortName = "கே";
                else shortName = raw;
            }
            names.add(shortName);
        }
        return join(names);
    }

    private void addActivityStateTable(LinearLayout card, JSONArray activity) {
        if (activity == null || activity.length() == 0) {
            unavailableInside(card, title("கிரக செயல் நிலைத் தரவு இல்லை.",
                    "Planetary activity-state data is unavailable."));
            return;
        }
        addItemsTable(card, activity,
                new String[]{title("கிரகம்", "Planet"), title("பாவம்", "House"),
                        title("குறியீடு", "Index"), title("நிலை", "State"),
                        title("வலிமை", "Strength"), title("மட்டம்", "Level")},
                new String[]{"planet", "house", "index", "state", "activityStrength", "resultLevel"});
        addSubTitle(card, title("செயல்நிலை கணக்கீட்டு சூத்திரம்", "Activity Calculation Formula"));
        addItemsTable(card, activity,
                new String[]{title("கிரகம்", "Planet"), title("கணக்கீடு", "Formula"),
                        title("ஒலி எண்", "Sound No."), title("தொடக்க எழுத்து", "Initial")},
                new String[]{"planet", "formula", "sound", "initial"});
        addSubTitle(card, title("விளக்கம் மற்றும் பலன்", "Meaning & Prediction"));
        addItemsTable(card, activity,
                new String[]{title("கிரகம்", "Planet"), title("விளக்கம்", "Meaning"),
                        title("பலன்", "Prediction")},
                new String[]{"planet", "meaning", "prediction"});
    }

    private void addItemsTable(LinearLayout card, JSONArray items, String[] headers, String[] fields) {
        if (items == null || items.length() == 0) return;
        List<String[]> rows = new ArrayList<>();
        rows.add(headers);
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            String[] row = new String[fields.length];
            for (int j = 0; j < fields.length; j++) row[j] = display(item, fields[j]);
            rows.add(row);
        }
        if (rows.size() > 1) addTable(card, rows);
    }

    private String display(JSONObject item, String field) {
        Object value = item.opt(field);
        if (value == null || value == JSONObject.NULL) return "—";
        if (value instanceof JSONArray) return jsonStrings((JSONArray) value);
        if (value instanceof JSONObject) return value.toString();
        if (value instanceof Boolean) return ((Boolean) value) ? title("ஆம்", "Yes") : title("இல்லை", "No");
        String text = String.valueOf(value);
        if (("planet".equals(field) || "from".equals(field) || "to".equals(field))
                && !en) return HoroscopeText.word(text, false);
        return text;
    }

    private void addGenericRows(LinearLayout card, JSONArray values, String subtitle) {
        if (values == null || values.length() == 0) return;
        addSubTitle(card, subtitle);
        for (int i = 0; i < values.length(); i++) {
            Object value = values.opt(i);
            if (value != null) addKeyValue(card, String.valueOf(i + 1), value.toString());
        }
    }

    private void addMissingAdditionalNotes(LinearLayout card, JSONObject advanced) {
        addSubTitle(card, title("கிடைக்கும் கூடுதல் கணக்கீடுகள்", "Additional Available Calculations"));
        if (advanced.optJSONObject("numerology") == null) {
            unavailableInside(card, title("எண் கணிதக் கணக்கீடு இந்த native result-ல் இன்னும் இணைக்கப்படவில்லை.",
                    "Numerology is not yet included in this native result payload."));
        }
        if (advanced.optJSONArray("dailyMantras") == null) {
            unavailableInside(card, title("தினசரி மந்திரங்களுக்கான தரவு இந்த native result-ல் இல்லை.",
                    "Daily mantra content is not present in this native result payload."));
        }
        if (advanced.optJSONArray("adhidevatas") == null) {
            unavailableInside(card, title("நட்சத்திரம் / திதி / யோகம் அதிதேவதைத் தரவு இந்த native result-ல் இல்லை.",
                    "Nakshatra / Tithi / Yoga Adhidevata data is not present in this native result payload."));
        }
    }

    // ---------------------------------------------------------------------
    // Shared view helpers
    // ---------------------------------------------------------------------

    private LinearLayout section(String name) {
        LinearLayout card = NativeUi.addSectionCard(renderTarget, context, name);
        if (captureSections) capturedSections.add(new ReportSection(name, card));
        return card;
    }

    private void heading(String value) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(17);
        view.setTypeface(android.graphics.Typeface.create("serif", android.graphics.Typeface.BOLD));
        view.setTextColor(NativeUi.INK);
        view.setGravity(Gravity.CENTER_VERTICAL);
        view.setPadding(0, NativeUi.dpValue(context, 16), 0, NativeUi.dpValue(context, 7));
        renderTarget.addView(view, matchWrap());
    }

    private void addSubTitle(LinearLayout parent, String value) {
        TextView view = new TextView(context);
        view.setText(value);
        NativeUi.styleLabel(view);
        view.setTag("SMV_ADV_SUBTITLE");
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        view.setPadding(0, NativeUi.dpValue(context, 10), 0, NativeUi.dpValue(context, 5));
        parent.addView(view, matchWrap());
    }

    private void addKeyValue(LinearLayout parent, String key, String value) {
        TextView view = new TextView(context);
        view.setText(key + " : " + (value == null || value.isEmpty() ? "—" : value));
        view.setTextSize(12);
        view.setTextColor(NativeUi.INK);
        view.setPadding(0, NativeUi.dpValue(context, 3), 0, NativeUi.dpValue(context, 3));
        parent.addView(view, matchWrap());
    }

    private void unavailable( String message) {
        TextView view = new TextView(context);
        view.setText(message);
        NativeUi.styleStatus(view);
        renderTarget.addView(view, matchWrap());
    }

    private void unavailableInside(LinearLayout parent, String message) {
        TextView view = new TextView(context);
        view.setText(message);
        NativeUi.styleStatus(view);
        parent.addView(view, matchWrap());
    }

    private void addTable(LinearLayout parent, List<String[]> rows) {
        if (rows == null || rows.isEmpty()) return;
        TableLayout table = new TableLayout(context);
        for (int r = 0; r < rows.size(); r++) {
            TableRow row = new TableRow(context);
            String[] values = rows.get(r);
            for (String value : values) {
                TextView cell = pdfLayout
                        ? NativeUi.compactTableCell(context, value == null ? "—" : value, r == 0, 7.4f)
                        : NativeUi.tableCell(context, value == null ? "—" : value, r == 0);
                row.addView(cell, new TableRow.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            }
            table.addView(row);
        }
        HorizontalScrollView scroll = new HorizontalScrollView(context);
        scroll.setHorizontalScrollBarEnabled(true);
        scroll.addView(table);
        parent.addView(scroll, matchWrap());
    }

    private String value(JSONObject item, String field) {
        return item == null ? "—" : item.optString(field, "—");
    }

    private String number(JSONObject item, String field) {
        if (item == null || !item.has(field)) return "—";
        Object v = item.opt(field);
        return v == JSONObject.NULL ? "—" : String.valueOf(v);
    }

    private String rasiValue(Object value) {
        if (value == null || value == JSONObject.NULL) return "—";
        if (value instanceof Number) {
            int n = ((Number) value).intValue();
            return n >= 0 && n < 12 ? HoroscopeText.rasi(n, en) : String.valueOf(n);
        }
        return String.valueOf(value);
    }

    private String jsonStrings(JSONArray values) {
        List<String> out = new ArrayList<>();
        for (int i = 0; values != null && i < values.length(); i++) out.add(String.valueOf(values.opt(i)));
        return join(out);
    }

    private String join(List<String> values) {
        StringBuilder b = new StringBuilder();
        for (String value : values) {
            if (value == null || value.isEmpty() || "null".equals(value)) continue;
            if (b.length() > 0) b.append(" · ");
            b.append(value);
        }
        return b.length() == 0 ? "—" : b.toString();
    }

    private String shortDegree(String value) {
        int at = value.indexOf('°');
        return at > 0 ? value.substring(0, at + 1) : value;
    }

    private String title(String tamil, String english) { return en ? english : tamil; }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
}
