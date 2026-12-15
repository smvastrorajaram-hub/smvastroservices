package in.smvastroservices.horoscope;

import android.content.Context;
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

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

/**
 * Native rendering of the existing Advanced Analysis payload.
 * This class is presentation-only: all astrology values are read from the
 * calculation engine result and are never re-derived in the UI.
 */
final class HoroscopeAdvancedReport {
    private final Context context;
    private final LinearLayout host;
    private final Runnable onNavigation;
    private LinearLayout renderTarget;
    private LinearLayout navigationHost;
    private boolean captureSections;
    private final List<ReportSection> capturedSections = new ArrayList<>();
    private final Deque<Runnable> backStack = new ArrayDeque<>();
    private String activeCategoryKey = "";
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
        LinearLayout unheadedContent;
        ReportSection(String title, LinearLayout card) {
            this.title = title;
            this.card = card;
        }
    }

    HoroscopeAdvancedReport(Context context, LinearLayout host) {
        this(context, host, () -> { });
    }

    HoroscopeAdvancedReport(Context context, LinearLayout host, Runnable onNavigation) {
        this.context = context;
        this.host = host;
        this.onNavigation = onNavigation == null ? () -> { } : onNavigation;
        this.renderTarget = host;
    }

    void render(JSONObject result, HoroscopeChartView.Style style, boolean english, boolean pdf) {
        en = english;
        pdfLayout = pdf;
        backStack.clear();
        chartStyle = style == null ? HoroscopeChartView.Style.SOUTH : style;
        if (result == null) return;
        JSONObject advanced = result.optJSONObject("advanced");
        JSONObject chart = result.optJSONObject("chart");
        if (advanced == null || chart == null) {
            renderTarget = host;
            unavailable(title("மேம்பட்ட பகுப்பாய்வு", "Advanced Analysis"));
            return;
        }

        if (pdfLayout) {
            renderTarget = host;
            captureSections = false;
            renderAllSections(advanced, chart, result.optJSONObject("phase4"));
            return;
        }

        navigationHost = new LinearLayout(context);
        navigationHost.setOrientation(LinearLayout.VERTICAL);
        host.addView(navigationHost, matchWrap());
        // The displayed Advanced Analysis uses PR #865's report typography
        // with a tap-through hierarchy. PDF retains the full continuous report.
        renderTarget = navigationHost;
        showMainMenu(advanced, chart, result.optJSONObject("phase4"));
    }

    /** Called by Activity.onBackPressed() to unwind nested report lists without visible Back buttons. */
    boolean handleBackPressed() {
        if (pdfLayout || backStack.isEmpty()) return false;
        Runnable previous = backStack.pop();
        previous.run();
        return true;
    }

    private void renderAllSections(JSONObject advanced, JSONObject chart, JSONObject phase4) {
        NativeUi.addCreamTitleBox(renderTarget, context,
                "மேம்பட்ட ஜோதிட பகுப்பாய்வு", "Advanced Astrology Analysis");
        chartAnalysis(advanced, chart, phase4);
        dasaAnalysis(phase4);
        tajakaAnalysis(advanced);
        transitAnalysis(advanced);
        additionalAnalysis(advanced, chart);
    }

    /** First layer: the five main Advanced Analysis headings. */
    private void showMainMenu(JSONObject advanced, JSONObject chart, JSONObject phase4) {
        navigationHost.removeAllViews();
        renderTarget = navigationHost;
        NativeUi.addCreamTitleBox(renderTarget, context,
                "மேம்பட்ட ஜோதிட பகுப்பாய்வு", "Advanced Astrology Analysis");
        addNavigationSection(navigationHost,
                title("I. ஜாதகப் பகுப்பாய்வு", "I. Chart Analysis"),
                title("13 பிரிவுகள்", "13 sections"),
                () -> showCategory("chart", advanced, chart, phase4));
        addNavigationSection(navigationHost,
                title("II. தசா பகுப்பாய்வு", "II. Dasa Analysis"),
                title("கிடைக்கும் தசா முறைகள்", "Available Dasa systems"),
                () -> showCategory("dasa", advanced, chart, phase4));
        addNavigationSection(navigationHost,
                title("III. தாஜகப் பகுப்பாய்வு", "III. Tajaka Analysis"),
                title("வருடாந்திர ஜாதகம், யோகங்கள், சஹம்கள்", "Solar return, Yogas and Sahams"),
                () -> showCategory("tajaka", advanced, chart, phase4));
        addNavigationSection(navigationHost,
                title("IV. கோச்சாரப் பகுப்பாய்வு", "IV. Transit Analysis"),
                title("கோட்டா, சுதர்சன, சர்வதோபத்ர சக்கரங்கள்", "Kota, Sudarshana and Sarvatobhadra Chakras"),
                () -> showCategory("transit", advanced, chart, phase4));
        addNavigationSection(navigationHost,
                title("V. பரிகாரம், எண் கணிதம் & வழிபாட்டு குறிப்புகள்", "V. Remedies, Numerology & Worship References"),
                title("பரிகாரம், எண் கணிதம், மந்திரம், அதிதேவதை, தெய்வங்கள்", "Remedies, Numerology, Mantras, Adhidevatas and Deities"),
                () -> showCategory("additional", advanced, chart, phase4));
    }

    /** Second layer: the section headings under the chosen main heading. */
    private void showCategory(String key, JSONObject advanced, JSONObject chart, JSONObject phase4) {
        onNavigation.run();
        backStack.push(() -> showMainMenu(advanced, chart, phase4));
        activeCategoryKey = key;
        navigationHost.removeAllViews();
        capturedSections.clear();
        LinearLayout bucket = new LinearLayout(context);
        bucket.setOrientation(LinearLayout.VERTICAL);
        renderTarget = bucket;
        captureSections = true;
        try {
            if ("chart".equals(key)) chartAnalysis(advanced, chart, phase4);
            else if ("dasa".equals(key)) dasaAnalysis(phase4);
            else if ("tajaka".equals(key)) tajakaAnalysis(advanced);
            else if ("transit".equals(key)) transitAnalysis(advanced);
            else if ("additional".equals(key)) additionalAnalysis(advanced, chart);
        } finally {
            captureSections = false;
            renderTarget = navigationHost;
        }
        heading(title(categoryTamil(key), categoryEnglish(key)));
        for (ReportSection section : capturedSections) {
            section.subSections = extractSubSections(section);
            String detail = section.subSections.isEmpty() ? ""
                    : title(section.subSections.size() + " துணைப் பிரிவுகள்",
                            section.subSections.size() + " subheadings");
            addNavigationSection(navigationHost, section.title, detail,
                    () -> showSection(section, advanced, chart, phase4));
        }
        if (capturedSections.isEmpty()) {
            unavailable(title("இந்தப் பிரிவிற்கான கணக்கீட்டுத் தரவு கிடைக்கவில்லை.",
                    "No calculation sections are available for this heading."));
        }
    }

    /** Third layer: the subheadings from the selected PR #865 report section. */
    private void showSubSectionMenu(ReportSection section, JSONObject advanced,
                                    JSONObject chart, JSONObject phase4) {
        navigationHost.removeAllViews();
        heading(section.title);
        // Keep real results that have no subheading. Never invent an "Overview" title.
        if (section.unheadedContent != null && section.unheadedContent.getChildCount() > 0) {
            navigationHost.addView(section.unheadedContent, matchWrap());
        }
        for (ReportSubSection sub : section.subSections) {
            addClickableSubHeading(navigationHost, sub.title,
                    () -> showSubSectionDetail(section, sub, advanced, chart, phase4));
        }
    }

    private void showSection(ReportSection section, JSONObject advanced,
                             JSONObject chart, JSONObject phase4) {
        onNavigation.run();
        String previousCategory = activeCategoryKey;
        backStack.push(() -> showCategory(previousCategory, advanced, chart, phase4));
        if (section.subSections == null || section.subSections.isEmpty()) {
            showSectionDetail(section, advanced, chart, phase4);
        } else {
            showSubSectionMenu(section, advanced, chart, phase4);
        }
    }

    /** Detail page opened only after a subheading is touched. */
    private void showSubSectionDetail(ReportSection section, ReportSubSection sub,
                                      JSONObject advanced, JSONObject chart, JSONObject phase4) {
        onNavigation.run();
        backStack.push(() -> showSubSectionMenu(section, advanced, chart, phase4));
        navigationHost.removeAllViews();
        heading(sub.title);
        if (sub.content.getParent() instanceof ViewGroup) {
            ((ViewGroup) sub.content.getParent()).removeView(sub.content);
        }
        navigationHost.addView(sub.content, matchWrap());
    }

    private void showSectionDetail(ReportSection section, JSONObject advanced,
                                   JSONObject chart, JSONObject phase4) {
        navigationHost.removeAllViews();
        heading(section.title);
        if (section.unheadedContent != null && section.subSections.isEmpty()
                && section.unheadedContent.getParent() == null) {
            section.card.addView(section.unheadedContent, matchWrap());
        }
        if (section.card.getParent() instanceof ViewGroup) {
            ((ViewGroup) section.card.getParent()).removeView(section.card);
        }
        navigationHost.addView(section.card, matchWrap());
    }

    private List<ReportSubSection> extractSubSections(ReportSection section) {
        LinearLayout card = section.card;
        List<ReportSubSection> result = new ArrayList<>();
        List<View> bodyViews = new ArrayList<>();
        for (int i = 2; i < card.getChildCount(); i++) bodyViews.add(card.getChildAt(i));
        for (int i = card.getChildCount() - 1; i >= 2; i--) card.removeViewAt(i);

        String currentTitle = null;
        LinearLayout currentContent = null;
        LinearLayout unheaded = new LinearLayout(context);
        unheaded.setOrientation(LinearLayout.VERTICAL);
        for (View child : bodyViews) {
            if ("SMV_ADV_SUBTITLE".equals(child.getTag())) {
                if (currentContent != null && currentContent.getChildCount() > 0) {
                    result.add(new ReportSubSection(currentTitle, currentContent));
                }
                currentTitle = ((TextView) child).getText().toString();
                currentContent = new LinearLayout(context);
                currentContent.setOrientation(LinearLayout.VERTICAL);
            } else if (currentContent == null) {
                unheaded.addView(child);
            } else {
                currentContent.addView(child);
            }
        }
        section.unheadedContent = unheaded.getChildCount() == 0 ? null : unheaded;
        if (currentContent != null && currentContent.getChildCount() > 0) {
            result.add(new ReportSubSection(currentTitle, currentContent));
        }
        return result;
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
        addItemsTable(card, bhavaFeatures == null ? null : bhavaFeatures.optJSONArray("rows"),
                new String[]{title("சிறப்பு அம்சம்", "Special Feature"),
                        title("கிரகங்கள் / முடிவு", "Planets / Result")},
                new String[]{"feature", "result"});
        if (bhavaFeatures == null || bhavaFeatures.optJSONArray("rows") == null) {
            unavailableInside(card, title("பாவச் சிறப்பு கணக்கீட்டுத் தரவு கிடைக்கவில்லை.",
                    "Bhava Special Features calculation data is unavailable."));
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
        addSarvaChart(card, av == null ? null : av.optJSONArray("sarva"));
        addSubTitle(card, title("பிராஸ்தர அஷ்டக வர்க்கம் (PAV)", "Prastara Ashtakavarga (PAV)"));
        addPrastaraTables(card, av == null ? null : av.optJSONArray("bhinna"));
        JSONObject kakshya = av == null ? null : av.optJSONObject("kakshya");
        addSubTitle(card, title("கக்ஷயா அட்டவணை", "Kakshya Chart"));
        addKakshyaTable(card, kakshya == null ? null : kakshya.optJSONArray("items"));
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
        addRelationshipTable(card, advanced.optJSONObject("planetRelations"));

        // 5. Select one of the 16 Varga charts and show its chart + planetary table.
        card = section(title("5. வர்க்கக் கட்டங்கள்", "5. Divisional Charts"));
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
        JSONArray activityRows = avasthaExtra == null ? null : avasthaExtra.optJSONArray("activity");
        addSubTitle(card, title("செயல் நிலை — கிரக வாரியான அட்டவணை",
                "Activity State — Planet-wise Table"));
        String activityStateField = en ? "state" : "stateTa";
        addItemsTable(card, activityRows,
                new String[]{title("கிரகம்", "Planet"), title("செயல் நிலை", "Activity"),
                        title("பொருள்", "Meaning"), title("செயல் வலிமை", "Activity Strength"),
                        title("பலன் நிலை", "Result Level"), title("பாவம்", "House")},
                new String[]{"planet", activityStateField, "meaning", "activityStrength", "resultLevel", "house"});
        addSubTitle(card, title("செயல் நிலை — கணக்கீட்டு விவரங்கள்",
                "Activity State — Calculation Details"));
        addItemsTable(card, activityRows,
                new String[]{title("கிரகம்", "Planet"), "C", "P", "A", "M", "G", "L",
                        title("ஒலி எண்", "Sound No."), title("குறியீடு", "Index"),
                        title("சூத்திரம்", "Formula")},
                new String[]{"planet", "C", "P", "A", "M", "G", "L", "sound", "index", "formula"});
        addSubTitle(card, title("செயல் நிலை — பாரம்பரிய பலன் குறிப்பு",
                "Activity State — Traditional Result Notes"));
        if (en) {
            addItemsTable(card, activityRows,
                    new String[]{title("கிரகம்", "Planet"), title("பலன்", "Prediction")},
                    new String[]{"planet", "prediction"});
        } else {
            unavailableInside(card, "இந்தப் பாரம்பரிய பலன் விளக்கங்கள் தமிழாக்கத்திற்கான ஆய்வில் உள்ளன; ஆங்கில உரை தமிழ்ப் பகுதியில் கலக்காமல் தனியாக வைக்கப்பட்டுள்ளது.");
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
                HoroscopeText.word(jaimini.optString("karakamsha",
                        v5Jaimini == null ? "—" : v5Jaimini.optString("karakamsha", "—")), en));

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

        // 13. Ayurdaya research references. Sodhya Pinda totals remain only in section 2;
        // the complete Niryaana Shoola Dasa sequence remains only in section II.
        card = section(title("13. ஆயுள் கணக்கீடுகள் & காலச் சாளரங்கள்",
                "13. Ayurdaya & Timing References"));
        addAyurdayaResearch(card, phase4, advanced);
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
            if (muntha != null) addKeyValue(card, title("முன்தா", "Muntha"),
                    HoroscopeText.word(muntha.optString("rasi"), en) + " · "
                            + title("பாவம் ", "House ") + muntha.optString("house"));
            addKeyValue(card, title("ஆண்டு அதிபதி", "Year Lord"),
                    HoroscopeText.word(tajaka.optString("yearLord", "—"), en));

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
        if (kota == null && sudarshana == null && sbc == null
                && advanced.optJSONObject("transitDetails") == null) return;
        heading(title("IV. கோச்சாரப் பகுப்பாய்வு", "IV. Transit Analysis"));

        LinearLayout card = section(title("கோட்டா சக்கரம்", "Kota Chakra"));
        if (kota != null) {
            KotaChakraView kotaView = new KotaChakraView(context);
            kotaView.setData(kota, en);
            card.addView(kotaView, matchWrap());
            addKeyValue(card, title("கோட்டா நிறங்களின் விளக்கம்", "Kota zone colour guide"),
                    title("ஸ்தம்பம் · துர்காந்தரம் / மத்தியம் · பிராகாரம் · பாஹ்யம்",
                            "Stambha · Durgantara / Madhya · Prakaara · Bahya"));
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
            view.setData(sudarshana.optJSONArray("rings"), en);
            card.addView(view, matchWrap());
            addKeyValue(card, title("மூன்று வளையங்களின் விளக்கம்", "Three-ring guide"),
                    title("வெளி: லக்னம் · நடு: சந்திரன் · உள்: சூரியன்",
                            "Outer: Lagna · Middle: Chandra · Inner: Surya"));
            JSONArray rings = sudarshana.optJSONArray("rings");
            for (int r = 0; rings != null && r < rings.length(); r++) {
                JSONObject ring = rings.optJSONObject(r);
                if (ring == null) continue;
                addSubTitle(card, title(
                        r == 0 ? "லக்ன வளையம்" : (r == 1 ? "சந்திர வளையம்" : "சூரிய வளையம்"),
                        r == 0 ? "Lagna Ring" : (r == 1 ? "Chandra Ring" : "Surya Ring")));
                addItemsTable(card, ring.optJSONArray("houses"),
                        new String[]{title("பாவம்", "House"), title("ராசி எண்", "Rasi No."),
                                title("கிரகங்கள்", "Planets")},
                        new String[]{"house", "rasiNumber", "planets"});
            }
        }

        card = section(title("சர்வதோபத்ர சக்கரம்", "Sarvatobhadra Chakra"));
        JSONArray sbcGrid = sbc == null ? null : sbc.optJSONArray("grid");
        if (sbcGrid == null || sbcGrid.length() != 9) {
            unavailableInside(card, title("சர்வதோபத்ர 81 கட்டத் தரவு கிடைக்கவில்லை.",
                    "Sarvatobhadra 81-cell grid data is unavailable."));
        } else {
            SarvatobhadraChakraView sbcView = new SarvatobhadraChakraView(context);
            sbcView.setData(sbc, en);
            card.addView(sbcView, matchWrap());
            addSubTitle(card, title("கிரகங்களின் நட்சத்திர அமைப்பு", "Planet Nakshatra Placements"));
            addItemsTable(card, sbc.optJSONArray("planetMarks"),
                    new String[]{title("கிரகம்", "Planet"), title("நட்சத்திரம்", "Nakshatra"),
                            title("பாதம்", "Pada"), title("ராசி", "Rasi"), title("பாகை", "Degree"),
                            title("வக்கிரம்", "Retrograde")},
                    new String[]{"planet", "nakshatra", "pada", "rasi", "degree", "retrograde"});
            addSubTitle(card, title("திதி / கிழமை குழுக்கள்", "Tithi / Weekday Groups"));
            addItemsTable(card, sbc.optJSONArray("tithiGroups"),
                    new String[]{title("குழு", "Group"), title("திதிகள்", "Tithis"),
                            title("கிழமைகள்", "Weekdays")},
                    new String[]{"name", "tithis", "weekdays"});
        }
        addAdvancedTransitDetails(advanced.optJSONObject("transitDetails"));
    }

    private void addAdvancedTransitDetails(JSONObject details) {
        if (details == null) {
            unavailable(title("விரிவான கோச்சாரத் தரவு கிடைக்கவில்லை.",
                    "Detailed transit data is not present in this result."));
            return;
        }
        LinearLayout card = section(title("விரிவான கோச்சார ஆய்வு", "Detailed Transit Analysis"));
        addKeyValue(card, title("ஜன்ம நட்சத்திரம்", "Janma Nakshatra"),
                HoroscopeText.word(details.optString("janmaNakshatra", "—"), en));
        addKeyValue(card, title("லக்ன நட்சத்திரம்", "Lagna Nakshatra"),
                HoroscopeText.word(details.optString("lagnaNakshatra", "—"), en));

        addSubTitle(card, title("ஜன்ம ராசியிலிருந்து கோச்சாரம்", "Transits from Janma Rasi"));
        addItemsTable(card, details.optJSONArray("transitsFromJanmaRasi"),
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"),
                        title("சந்திரனிலிருந்து பாவம்", "House from Moon"),
                        title("நிலை", "Status"), title("பொதுப் பலன்", "General Result")},
                new String[]{"planet", "rasi", "houseFromMoon", "status", "meaning"});

        addSubTitle(card, title("லக்னத்திலிருந்து கோச்சாரம்", "Transits from Natal Lagna"));
        addItemsTable(card, details.optJSONArray("transitsFromNatalLagna"),
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"),
                        title("லக்னத்திலிருந்து பாவம்", "House from Lagna"), title("நீளவியல்", "Longitude")},
                new String[]{"planet", "rasi", "houseFromLagna", "longitude"});

        addSubTitle(card, title("நடப்பு – பிறப்பு கிரகத் தொடர்புகள்", "Transit – Natal Planet Contacts"));
        addItemsTable(card, details.optJSONArray("transitNatalContacts"),
                new String[]{title("கோச்சார கிரகம்", "Transit Planet"),
                        title("பிறப்பு கிரகம்", "Natal Planet"), title("தூரம்", "Orb"),
                        title("இயக்கம்", "Motion")},
                new String[]{"transitPlanet", "natalPlanet", "orb", "motion"});

        addSubTitle(card, title("நவாம்ச (D9) செயல்படுத்தல்", "Navamsa (D9) Activation"));
        addItemsTable(card, details.optJSONArray("d9Activations"),
                new String[]{title("கோச்சார கிரகம்", "Transit Planet"),
                        title("D9 ராசி", "D9 Sign"), title("செயல்படும் பிறப்பு கிரகங்கள்", "Activated Natal Planets")},
                new String[]{"planet", "d9Rasi", "activatedPlanets"});

        addSubTitle(card, title("பிறப்பு சஹம் அருகாமை", "Transit Near Natal Sahams"));
        addItemsTable(card, details.optJSONArray("sahamContacts"),
                new String[]{title("கிரகம்", "Planet"), title("சஹம்", "Saham"),
                        title("தூரம்", "Orb"), title("ராசி", "Rasi")},
                new String[]{"planet", "saham", "orb", "rasi"});

        addSubTitle(card, title("மூர்த்தி பலன்", "Murthi Results"));
        addItemsTable(card, details.optJSONArray("murthis"),
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"),
                        title("சந்திரனிலிருந்து பாவம்", "House from Moon"),
                        title("மூர்த்தி", "Murthi"), title("பலன்", "Result")},
                new String[]{"planet", "rasi", "houseFromMoon", "murthi", "result"});

        addSubTitle(card, title("ராசி கோச்சார வேதை", "Rasi Gochara Vedha"));
        addItemsTable(card, details.optJSONArray("vedha"),
                new String[]{title("கிரகம்", "Planet"), title("கோச்சார ராசி", "Transit Rasi"),
                        title("பாவம்", "House"), title("வேதை பாவம்", "Vedha House"),
                        title("தடுக்கும் கிரகங்கள்", "Obstructors")},
                new String[]{"planet", "transitRasi", "house", "vedhaHouse", "obstructors"});

        addSubTitle(card, title("தாரா பலன் மற்றும் சிறப்பு நட்சத்திரங்கள்", "Tara Results & Special Nakshatras"));
        addItemsTable(card, details.optJSONArray("taras"),
                new String[]{title("கிரகம்", "Planet"), title("நட்சத்திரம்", "Nakshatra"),
                        title("ஜன்மத்திலிருந்து எண்ணிக்கை", "Count from Janma"),
                        title("தாரை", "Tara"), title("நிலை", "Result"),
                        title("சிறப்பு நட்சத்திரம்", "Special Star")},
                new String[]{"planet", "nakshatra", "count", "tara", "result", "special"});

        addSubTitle(card, title("சிறப்பு நட்சத்திர வரையறைகள்", "Special Nakshatra Definitions"));
        addItemsTable(card, details.optJSONArray("specialNakshatras"),
                new String[]{title("வகை", "Name"), title("எண்ணிக்கை", "Count"),
                        title("நட்சத்திரம்", "Nakshatra"), title("குறிக்கும் துறை", "Indication")},
                new String[]{"name", "count", "nakshatra", "area"});

        addSubTitle(card, title("நட்சத்திர அடிப்படையிலான பார்வைகள்", "Nakshatra-based Aspects"));
        addItemsTable(card, details.optJSONArray("nakshatraAspects"),
                new String[]{title("கிரகம்", "Planet"), title("மூல நட்சத்திரம்", "From Star"),
                        title("இடைவெளி", "Offset"), title("பார்வை பெறும் நட்சத்திரம்", "Aspected Star"),
                        title("தன்மை", "Nature")},
                new String[]{"planet", "fromNakshatra", "offset", "toNakshatra", "nature"});

        addSubTitle(card, title("நட்சத்திரம் – உடல் பகுதிகள்", "Nakshatra & Body Parts"));
        addItemsTable(card, details.optJSONArray("bodyParts"),
                new String[]{title("கிரகக் குழு", "Planet Group"), title("நட்சத்திர எண்ணிக்கை", "Star Count"),
                        title("உடல் பகுதி", "Body Part"), title("பொதுப் பலன்", "General Result")},
                new String[]{"planet", "starCount", "bodyPart", "result"});

        addSubTitle(card, title("லட்டா", "Latta"));
        addItemsTable(card, details.optJSONArray("latta"),
                new String[]{title("கிரகம்", "Planet"), title("நடப்பு நட்சத்திரம்", "Transit Star"),
                        title("எண்ணிக்கை", "Count"), title("திசை", "Direction"),
                        title("லட்டா நட்சத்திரம்", "Latta Star"),
                        title("ஜன்ம / லக்னத் தொடர்பு", "Janma / Lagna Hit")},
                new String[]{"planet", "transitNakshatra", "count", "direction", "lattaNakshatra", "janmaLagnaHit"});
        addKeyValue(card, title("ஆய்வு முறை", "Method"),
                en ? details.optString("method", "—") : "ஜன்ம ராசி, லக்னம், நடப்பு கோச்சார கிரகங்கள் மற்றும் நட்சத்திரத் தொடர்புகளின் அடிப்படையிலான கணக்கீடு.");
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
        chooser.setPrompt(title("வர்க்கத்தைத் தேர்ந்தெடுக்கவும்", "Select Varga"));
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
        LinearLayout.LayoutParams chooserParams = matchWrap();
        chooserParams.bottomMargin = NativeUi.dpValue(context, 8);
        card.addView(chooser, chooserParams);
        LinearLayout.LayoutParams selectedParams = matchWrap();
        selectedParams.topMargin = NativeUi.dpValue(context, 8);
        card.addView(selectedHost, selectedParams);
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
                HoroscopeText.word(lagna.optString("rasi"), en), lagna.optString("degree"),
                HoroscopeText.word(lagna.optString("nakshatra"), en), lagna.optString("pada")});
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            if (p == null) continue;
            rows.add(new String[]{HoroscopeText.word(p.optString("planet"), en),
                    HoroscopeText.word(p.optString("rasi"), en), p.optString("degree"),
                    HoroscopeText.word(p.optString("nakshatra"), en), p.optString("pada")});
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
        int[] signTotals = new int[12];
        int grandTotal = 0;
        int planetRows = 0;
        for (int i = 0; i < rows.length(); i++) {
            JSONObject item = rows.optJSONObject(i);
            if (item == null) continue;
            JSONArray bindus = item.optJSONArray("bindus");
            String[] line = new String[14];
            line[0] = HoroscopeText.word(item.optString("planet"), en);
            int rowTotal = item.optInt("total");
            for (int j = 0; j < 12; j++) {
                boolean present = bindus != null && j < bindus.length();
                int bindu = present ? bindus.optInt(j) : 0;
                line[j + 1] = present ? String.valueOf(bindu) : "—";
                signTotals[j] += bindu;
            }
            line[13] = String.valueOf(rowTotal);
            grandTotal += rowTotal;
            planetRows++;
            table.add(line);
        }
        if (planetRows == 7) {
            String[] totals = new String[14];
            totals[0] = title("மொத்தம் (7 கிரகங்கள்)", "Total (7 planets)");
            for (int j = 0; j < 12; j++) totals[j + 1] = String.valueOf(signTotals[j]);
            totals[13] = String.valueOf(grandTotal);
            table.add(totals);
        }
        addTable(card, table);
    }

    private void addSarvaChart(LinearLayout card, JSONArray values) {
        if (values == null || values.length() < 12) {
            unavailableInside(card, title("சர்வாஷ்டக வர்க்கத்தின் 12 ராசி மொத்தங்கள் கிடைக்கவில்லை.",
                    "The 12 Sarvashtakavarga sign totals are unavailable."));
            return;
        }
        @SuppressWarnings("unchecked")
        List<String>[] signs = new List[12];
        for (int i = 0; i < 12; i++) {
            signs[i] = new ArrayList<>();
            // One value per Rasi box: the SAV total only.
            signs[i].add(String.valueOf(values.optInt(i)));
        }
        HoroscopeChartView chart = new HoroscopeChartView(context);
        chart.setChart(chartStyle, -1, title("சர்வாஷ்டக வர்க்கம்", "Sarvashtakavarga"),
                en, signs);
        card.addView(chart, matchWrap());
    }

    private void addPrastaraTables(LinearLayout card, JSONArray rows) {
        List<JSONObject> available = new ArrayList<>();
        List<String> labels = new ArrayList<>();
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject item = rows.optJSONObject(i);
            if (item == null) continue;
            JSONArray prastara = item.optJSONArray("prastara");
            if (prastara == null || prastara.length() == 0) continue;
            available.add(item);
            labels.add(HoroscopeText.word(item.optString("planet"), en));
        }
        if (available.isEmpty()) {
            unavailableInside(card, title("பிரஸ்தார அஷ்டகவர்க்கத் தரவு கிடைக்கவில்லை.",
                    "Prastara Ashtakavarga data is unavailable."));
            return;
        }
        Spinner selector = new Spinner(context);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(context,
                android.R.layout.simple_spinner_item, labels);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        selector.setAdapter(adapter);
        LinearLayout.LayoutParams selectorParams = matchWrap();
        selectorParams.bottomMargin = NativeUi.dpValue(context, 8);
        card.addView(selector, selectorParams);
        LinearLayout selectedTable = new LinearLayout(context);
        selectedTable.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams selectedTableParams = matchWrap();
        selectedTableParams.topMargin = NativeUi.dpValue(context, 8);
        card.addView(selectedTable, selectedTableParams);
        selector.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                JSONObject item = available.get(Math.max(0, Math.min(position, available.size() - 1)));
                renderPrastaraPlanetTable(selectedTable, item);
            }
            @Override public void onNothingSelected(AdapterView<?> parent) { selectedTable.removeAllViews(); }
        });
        selector.setSelection(0);
        renderPrastaraPlanetTable(selectedTable, available.get(0));
    }

    private void renderPrastaraPlanetTable(LinearLayout selectedTable, JSONObject item) {
        selectedTable.removeAllViews();
        JSONArray prastara = item == null ? null : item.optJSONArray("prastara");
        if (prastara == null || prastara.length() == 0) return;
        List<String[]> table = new ArrayList<>();
        table.add(en
                ? new String[]{title("ராசி", "Rasi"), "Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "As"}
                : new String[]{"ராசி", "சூ", "சந்", "செ", "பு", "கு", "சு", "ச", "ல"});
        for (int sign = 0; sign < Math.min(12, prastara.length()); sign++) {
            JSONArray row = prastara.optJSONArray(sign);
            String[] cells = new String[9];
            cells[0] = HoroscopeText.rasi(sign, en);
            for (int j = 0; j < 8; j++) cells[j + 1] = row == null ? "—" : String.valueOf(row.optInt(j));
            table.add(cells);
        }
        addTable(selectedTable, table);
    }

    private void addRelationshipTable(LinearLayout card, JSONObject relations) {
        JSONArray rows = relations == null ? null : relations.optJSONArray("rows");
        JSONArray planets = relations == null ? null : relations.optJSONArray("planets");
        if (rows == null || planets == null || planets.length() == 0) return;

        addSubTitle(card, title("தற்காலிக நட்பு", "Temporary Friendship"));
        addRelationshipMatrix(card, planets, rows, "temporary");

        addSubTitle(card, title("நிரந்தர நட்பு", "Permanent Friendship"));
        addRelationshipMatrix(card, planets, rows, "natural");

        addSubTitle(card, title("பஞ்சாத நட்பு", "Panchadha Friendship"));
        addRelationshipMatrix(card, planets, rows, "compound");

        String nodeConvention = relations.optString(en ? "nodeConvention" : "nodeConventionTa");
        if (!nodeConvention.isEmpty()) {
            addKeyValue(card, title("ராகு / கேது மரபுக் குறிப்பு", "Rahu / Ketu convention"),
                    nodeConvention);
        }
    }

    private void addRelationshipMatrix(LinearLayout card, JSONArray planets,
                                       JSONArray relationships, String field) {
        List<String[]> table = new ArrayList<>();
        String[] header = new String[planets.length() + 1];
        header[0] = title("கிரகம்", "Planet");
        for (int column = 0; column < planets.length(); column++) {
            header[column + 1] = HoroscopeText.word(planets.optString(column), en);
        }
        table.add(header);

        for (int row = 0; row < planets.length(); row++) {
            String from = planets.optString(row);
            String[] cells = new String[planets.length() + 1];
            cells[0] = HoroscopeText.word(from, en);
            for (int column = 0; column < planets.length(); column++) {
                String to = planets.optString(column);
                String value = "—";
                if (!from.equals(to)) {
                    for (int i = 0; i < relationships.length(); i++) {
                        JSONObject relationRow = relationships.optJSONObject(i);
                        if (relationRow != null && from.equals(relationRow.optString("from"))
                                && to.equals(relationRow.optString("to"))) {
                            value = relation(relationRow.optString(field));
                            break;
                        }
                    }
                }
                cells[column + 1] = value;
            }
            table.add(cells);
        }
        addTable(card, table);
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
                    targets.add(title("பாவம் ", "House ") + x.optString("house") + " · "
                            + HoroscopeText.word(x.optString("rasi"), en));
                } else targets.add(String.valueOf(a));
            }
            rows.add(graha
                    ? new String[]{HoroscopeText.word(item.optString("planet"), en),
                        HoroscopeText.word(item.optString("from"), en), join(targets)}
                    : new String[]{HoroscopeText.word(item.optString("planet"), en),
                        HoroscopeText.word(item.optString("from"), en),
                        HoroscopeText.word(item.optString("type"), en), join(targets)});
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
            rows.add(new String[]{HoroscopeText.word(item.optString("targetSign"), en),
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
                    + " · " + HoroscopeText.word(item.optString("sourceSign"), en) + " · " + join(names));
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

    /**
     * Renders only the already-calculated research references. It deliberately omits
     * an overall lifespan category and age/death-date verdict. The Mahadasha table
     * for Niryaana Shoola is rendered once, under II. Dasa Analysis.
     */
    private void addAyurdayaResearch(LinearLayout card, JSONObject phase4, JSONObject advanced) {
        JSONObject research = advanced == null ? null : advanced.optJSONObject("ayurdayaResearch");
        JSONObject cgRajan = research == null ? null : research.optJSONObject("cgRajan");
        JSONObject bvRaman = research == null ? null : research.optJSONObject("bvRaman");
        addCGRajanAyurdaya(card, cgRajan);
        addBVRamanAyurdaya(card, bvRaman);
        addPvrAyurdayaResearch(card, phase4);
    }

    private void addCGRajanAyurdaya(LinearLayout card, JSONObject data) {
        addSubTitle(card, title("சி.ஜி. ராஜன் ஆயுர்த்தாயக் கணக்கீடு", "C.G. Rajan Ayurdaya Calculation"));
        JSONObject comparison = data == null ? null : data.optJSONObject("comparison");
        JSONObject selection = data == null ? null : data.optJSONObject("selection");
        if (comparison == null || selection == null) {
            unavailableInside(card, title("ஷட்பலத் தேர்வு/ஆயுள் கணக்கீட்டுத் தரவு கிடைக்கவில்லை.",
                    "Shadbala selection or Ayurdaya calculation data is unavailable."));
            return;
        }

        boolean selected = selection.optBoolean("available", false);
        boolean tied = "shadbala-tie".equals(selection.optString("reasonCode"));
        List<String> methods = new ArrayList<>();
        JSONArray tiedCandidates = selection.optJSONArray("tiedCandidates");
        if (selected) {
            String method = selection.optString("selectedMethod", "");
            if ("pinda".equals(method) || "natural".equals(method) || "amsa".equals(method)) {
                methods.add(method);
            }
        } else if (tied) {
            for (int i = 0; tiedCandidates != null && i < tiedCandidates.length(); i++) {
                JSONObject candidate = tiedCandidates.optJSONObject(i);
                String method = candidate == null ? "" : candidate.optString("method", "");
                if (("pinda".equals(method) || "natural".equals(method) || "amsa".equals(method))
                        && !methods.contains(method)) methods.add(method);
            }
        }
        if (methods.isEmpty()) {
            String reason = selection.optString("reasonCode", "");
            String message;
            if ("lagna-unavailable".equals(reason)) {
                message = title("கணக்கிடப்பட்ட லக்ன நீளம் கிடைக்கவில்லை; லக்னாதிபதியை நிர்ணயிக்க முடியாததால் முறை தேர்வு செய்யப்படவில்லை.",
                        "Calculated Lagna longitude is unavailable, so the Lagna lord and method cannot be selected.");
            } else {
                message = title("சூரியன், சந்திரன், லக்னாதிபதியின் ஷட்பல மதிப்புகள் முழுமையாகக் கிடைக்கவில்லை; ஆயுள் முறைத் தேர்வு செய்யப்படவில்லை.",
                        "The required Sun, Moon and Lagna-lord Shadbala values are incomplete; no Ayurdaya method was selected.");
            }
            unavailableInside(card, message);
            return;
        }

        String[] headers = new String[methods.size() + 1];
        headers[0] = title("கிரகம்", "Planet");
        for (int i = 0; i < methods.size(); i++) headers[i + 1] = ayurdayaMethodName(methods.get(i));
        List<String[]> rows = new ArrayList<>();
        rows.add(headers);
        JSONArray entries = comparison.optJSONArray("entries");
        for (int i = 0; entries != null && i < entries.length(); i++) {
            JSONObject entry = entries.optJSONObject(i);
            if (entry == null) continue;
            String[] row = new String[methods.size() + 1];
            row[0] = HoroscopeText.word(entry.optString("name"), en);
            for (int m = 0; m < methods.size(); m++) {
                row[m + 1] = cgRajanGrahaValue(entry, methods.get(m));
            }
            rows.add(row);
        }
        JSONObject totals = comparison.optJSONObject("totals");
        String[] totalRow = new String[methods.size() + 1];
        totalRow[0] = title("மொத்தம் (7 கிரகங்கள்)", "Total (7 grahas)");
        for (int m = 0; m < methods.size(); m++) {
            totalRow[m + 1] = cgRajanTotalValue(totals, methods.get(m));
        }
        rows.add(totalRow);
        if (rows.size() > 1) addTable(card, rows);

        if (selected) {
            String ref = selection.optString("referenceRole");
            String refLabel = "sun".equals(ref) ? title("சூரியன்", "Sun")
                    : "moon".equals(ref) ? title("சந்திரன்", "Moon")
                    : HoroscopeText.word(selection.optString("referencePlanet"), en);
            String score = selection.has("scoreVirupa")
                    ? selection.optString("scoreVirupa") + " " + title("விரூபம்", "Virupa") : "—";
            addKeyValue(card, title("ஷட்பல அடிப்படையிலான முறைத் தேர்வு",
                    "Method selected from Shadbala"), refLabel + " · " + score
                    + " · " + ayurdayaMethodName(methods.get(0)));
        } else {
            List<String> tieLabels = new ArrayList<>();
            for (int i = 0; i < tiedCandidates.length(); i++) {
                JSONObject candidate = tiedCandidates.optJSONObject(i);
                if (candidate == null) continue;
                String method = candidate.optString("method", "");
                if (!methods.contains(method)) continue;
                String role = candidate.optString("referenceRole", "");
                String graha = "sun".equals(role) ? title("சூரியன்", "Sun")
                        : "moon".equals(role) ? title("சந்திரன்", "Moon")
                        : HoroscopeText.word(candidate.optString("referencePlanet"), en);
                tieLabels.add(ayurdayaMethodName(method) + " · " + graha + " · "
                        + candidate.optString("scoreVirupa", "—") + " "
                        + title("விரூபம்", "Virupa"));
            }
            addKeyValue(card, title("ஷட்பலத்தில் சமநிலை", "Shadbala tie"),
                    join(tieLabels));
            addKeyValue(card, title("தேர்வு குறிப்பு", "Selection note"),
                    title("ஷட்பல மதிப்புகள் சமமாக உள்ளதால் ஒரே முறையைத் தேர்ந்தெடுக்கவில்லை; சமநிலையில் உள்ள முறைகள் மட்டும் தனித்தனியாகக் காட்டப்பட்டுள்ளன.",
                            "Shadbala scores are tied. No single method is selected; only the tied methods are displayed separately."));
        }
        addKeyValue(card, title("ஆய்வு வரம்பு", "Research limitation"),
                title("ஹரணத் திருத்தம் முடியாத இடங்களில் மூலக் கணக்கீடு என்று குறிக்கப்பட்டுள்ளது. இவை இறுதி ஆயுள் முடிவுகள் அல்ல.",
                        "Where Harana is unresolved, the raw term is explicitly marked. These are not final lifespan results."));
    }

    private String cgRajanGrahaValue(JSONObject entry, String method) {
        JSONObject adjustment = entry.optJSONObject("amsa".equals(method) ? "amsaHarana" : method + "Harana");
        JSONObject candidate = adjustment == null ? null : adjustment.optJSONObject("traditionalUnitsCandidate");
        if (adjustment != null && adjustment.optBoolean("resolved", false) && candidate != null) {
            return formatTraditionalAyurdayaUnits(candidate);
        }
        JSONObject rawMethod = entry.optJSONObject(method);
        JSONObject raw = rawMethod == null ? null : rawMethod.optJSONObject("traditionalUnits");
        if (raw == null) return "—";
        return title("மூலம்: ", "Raw: ") + formatTraditionalAyurdayaUnits(raw);
    }

    private String cgRajanTotalValue(JSONObject totals, String method) {
        if (totals == null) return "—";
        JSONObject total = totals.optJSONObject(method);
        if (total != null && total.optBoolean("available", false)) {
            JSONObject candidate = total.optJSONObject("traditionalUnits");
            if (candidate != null) return formatTraditionalAyurdayaUnits(candidate);
        }
        String rawKey = "pinda".equals(method) ? "pindaRaw"
                : "natural".equals(method) ? "naturalRaw" : "amsaTableARaw";
        JSONObject rawTotal = totals.optJSONObject(rawKey);
        JSONObject raw = rawTotal == null ? null : rawTotal.optJSONObject("traditionalUnits");
        return raw == null ? title("கிடைக்கவில்லை", "Unavailable")
                : title("மூல மொத்தம்: ", "Raw total: ") + formatTraditionalAyurdayaUnits(raw);
    }

    private String formatTraditionalAyurdayaUnits(JSONObject units) {
        if (units == null) return "—";
        String years = units.optString("years", "—");
        String months = units.optString("months", "—");
        String days = units.optString("days", "—");
        String nazhi = units.optString("nazhigai", "—");
        return en ? years + " y " + months + " mo " + days + " d " + nazhi + " nazhi"
                : years + " வருடம் " + months + " மாதம் " + days + " நாள் " + nazhi + " நாழிகை";
    }

    private String ayurdayaMethodName(String method) {
        if ("pinda".equals(method)) return title("பிண்ட ஆயுள்", "Pinda Ayurdaya");
        if ("natural".equals(method)) return title("நைசர்க்கிக ஆயுள்", "Naisargika Ayurdaya");
        if ("amsa".equals(method)) return title("அம்ச ஆயுர்த்தாயம்", "Amsa Ayurdaya");
        return method;
    }

    private void addBVRamanAyurdaya(LinearLayout card, JSONObject data) {
        addSubTitle(card, title("அஷ்டகவர்க்க ஆயுர்த்தாயம்", "Ashtakavarga Ayurdaya"));
        addKeyValue(card, title("முக்கிய குறிப்பு", "Important note"),
                title("இவை பாரம்பரிய ஆயுர்த்தாய முறையின் கணக்கீட்டு மதிப்பீடுகள் மட்டுமே; உண்மையான ஆயுளையோ மரண நேரத்தையோ உறுதியாகக் கூறுபவை அல்ல.",
                        "This is a traditional Ayurdaya calculation only; it does not establish actual lifespan or predict the time of death."));

        JSONObject chapter = data == null ? null : data.optJSONObject("chapterXXVI");
        List<String[]> numericRows = new ArrayList<>();
        numericRows.add(new String[]{
                title("கிரகம்", "Planet"), title("ராசி பிண்டம்", "Rasi Pinda"),
                title("கிரக பிண்டம்", "Graha Pinda"), title("சோத்ய பிண்டம்", "Sodhya Pinda"),
                title("ஆயுர்த்தாயம் (சந்திர ஆண்டு: வருடம்/மாதம்/நாள்/நாழிகை)",
                        "Ayurdaya (lunar-year units: y/mo/d/nazhi)")
        });
        String[] grahas = {"Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"};
        JSONObject planets = chapter == null ? null : chapter.optJSONObject("planets");
        String[] tamilGrahas = {"சூரியன்", "சந்திரன்", "செவ்வாய்", "புதன்", "குரு", "சுக்கிரன்", "சனி"};
        if (chapter == null) {
            numericRows.add(new String[]{title("கணக்கீடு கிடைக்கவில்லை", "Calculation unavailable"),
                    "", "", "", "—"});
        } else {
            for (int i = 0; i < grahas.length; i++) {
                JSONObject item = planets == null ? null : planets.optJSONObject(grahas[i]);
                JSONObject harana = item == null ? null : item.optJSONObject("harana");
                numericRows.add(new String[]{
                        title(tamilGrahas[i], grahas[i]),
                        item == null ? "—" : item.optString("rasiPinda", "—"),
                        item == null ? "—" : item.optString("grahaPinda", "—"),
                        item == null ? "—" : item.optString("sodyaPinda", "—"),
                        formatAyurdayaYears(harana == null ? null : harana.opt("unroundedNetLunarYears"))
                });
            }
        }
        numericRows.add(new String[]{
                title("மொத்த சந்திர ஆண்டு", "Total lunar years"), "", "", "",
                formatAyurdayaYears(chapter == null ? null : chapter.opt("netLunarYears"))
        });
        numericRows.add(new String[]{
                title("ஆயுர்த்தாய மொத்தம் — சூரிய ஆண்டு (334/365 மாற்றம்)",
                        "Ayurdaya total — solar years (334/365 conversion)"), "", "", "",
                formatAyurdayaYears(chapter == null ? null : chapter.opt("solarYearsCandidate"))
        });
        addTable(card, numericRows);

        JSONObject chapterXIV = data == null ? null : data.optJSONObject("chapterXIV");
        JSONArray rules = chapterXIV == null ? null : chapterXIV.optJSONArray("rules");
        String[] categories = {"Balarishta", "Antidote", "Alpayu", "Madhyayu", "Purnayu"};
        String[] tamilCategories = {
                "பாலாரிஷ்டம் — பொருந்திய விதிகள்",
                "பாலாரிஷ்டம் தொடர்பான நிவர்த்தி விதிகள்",
                "அல்பாயுள் விதிகள்",
                "மத்தியாயுள் விதிகள்",
                "பூர்ணாயுள் விதிகள்"
        };
        addSubTitle(card, title("ஆயுள் வகைக்கான பொருந்திய ஜோதிட விதிகள்",
                "Matched Horoscope Rules for Longevity Categories"));
        List<String[]> ruleRows = new ArrayList<>();
        ruleRows.add(new String[]{title("வகை", "Category"),
                title("ஜாதகத்தில் பொருந்திய ஜோதிட விதி", "Astrological rule matched in the horoscope")});
        int matchedCount = 0;
        for (int categoryIndex = 0; categoryIndex < categories.length; categoryIndex++) {
            for (int i = 0; rules != null && i < rules.length(); i++) {
                JSONObject rule = rules.optJSONObject(i);
                if (rule == null || !"MATCHED".equals(rule.optString("status"))
                        || !categories[categoryIndex].equals(rule.optString("category"))) continue;
                String category = en ? categories[categoryIndex] : tamilCategories[categoryIndex];
                String description = en
                        ? rule.optString("title", rule.optString("sourceDescription", "Matched horoscope rule"))
                        : rule.optString("titleTamil", "ஜாதகத்தில் பொருந்திய விதி");
                ruleRows.add(new String[]{category, description});
                matchedCount++;
            }
        }
        if (matchedCount == 0) {
            ruleRows.add(new String[]{"—", title(
                    "கிடைத்த ஜாதகத் தரவிலிருந்து எந்த விதியையும் உறுதியாகப் பொருத்த முடியவில்லை.",
                    "No rule could be confirmed from the available horoscope inputs")});
        }
        addTable(card, ruleRows);
    }

    private String formatAyurdayaYears(Object raw) {
        if (!(raw instanceof Number)) return title("கிடைக்கவில்லை", "Unavailable");
        double value = ((Number) raw).doubleValue();
        if (Double.isNaN(value) || Double.isInfinite(value) || value < 0) {
            return title("கிடைக்கவில்லை", "Unavailable");
        }
        long totalNazhi = Math.round(value * 12.0 * 30.0 * 60.0);
        long years = totalNazhi / (12L * 30L * 60L);
        long remYear = totalNazhi % (12L * 30L * 60L);
        long months = remYear / (30L * 60L);
        long remMonth = remYear % (30L * 60L);
        long days = remMonth / 60L;
        long nazhi = remMonth % 60L;
        return en ? years + " y " + months + " mo " + days + " d " + nazhi + " nazhi"
                : years + " வருடம் " + months + " மாதம் " + days + " நாள் " + nazhi + " நாழிகை";
    }

    private String ayurdayaBand(String raw) {
        if (en) return raw == null || raw.isEmpty() || "null".equals(raw) ? "—" : raw;
        switch (raw) {
            case "Balarishta": return "பாலாரிஷ்டம்";
            case "Alpayu": return "அல்பாயுள்";
            case "Madhyayu": return "மத்தியாயுள்";
            case "Purnayu": return "பூர்ணாயுள்";
            case "OUTSIDE_0_TO_120": return "0–120 வரம்பிற்கு வெளியே";
            default: return "கிடைக்கவில்லை";
        }
    }

    private String ayurdayaCrossCheck(String raw) {
        if (en) return raw;
        switch (raw) {
            case "CANDIDATE_OVERLAP_NOT_VALIDATION": return "வேட்பாளர் ஒற்றுமை; சரிபார்ப்பு அல்ல";
            case "CANDIDATE_DISAGREEMENT_REQUIRES_REVIEW": return "வேட்பாளர் முரண்பாடு; மறுஆய்வு தேவை";
            case "CHAPTER_XIV_PARTIAL_OR_MULTIPLE_CANDIDATES_NOT_COMPARABLE":
                return "விதி ஆய்வு முழுமையில்லை; நேரடி ஒப்பீடு செய்ய முடியாது";
            case "NO_CONFIRMED_CHAPTER_XIV_CATEGORY_RULE_EVIDENCE":
                return "உறுதிப்படுத்தப்பட்ட விதி பொருத்தம் இல்லை; சில விதிகள் அறியப்படாதவை";
            case "NO_CHAPTER_XIV_RULE_MATCH_IN_PARTIAL_SUBSET":
                return "முழுமையற்ற விதித் தொகுப்பில் பொருத்தம் இல்லை";
            case "NUMERIC_CANDIDATE_UNAVAILABLE_HARANA_INCOMPLETE":
                return "ஹரணத் தரவு முழுமையில்லாததால் எண்ணியல் வேட்பாளர் இல்லை";
            case "NUMERIC_CANDIDATE_UNAVAILABLE_CALCULATION_BLOCKED":
                return "கணக்கீடு தடைப்பட்டதால் வேட்பாளர் இல்லை";
            default: return "இறுதி முடிவு ஒத்திவைக்கப்பட்டுள்ளது";
        }
    }

    private void addPvrAyurdayaResearch(LinearLayout card, JSONObject phase4) {
        JSONObject research = phase4 == null ? null : phase4.optJSONObject("pvrResearch");
        JSONObject longevity = research == null ? null : research.optJSONObject("longevity");
        if (longevity == null) {
            unavailableInside(card, title("PVR ஆயுர்தாயத் தரவு கிடைக்கவில்லை.",
                    "PVR Ayurdaya data is unavailable in this native calculation result."));
            return;
        }

        JSONObject source = research.optJSONObject("source");
        if (source != null) {
            String book = source.optString("book", "P.V.R. Narasimha Rao, Vedic Astrology: An Integrated Approach");
            addKeyValue(card, title("ஆதார நூல்", "Source"),
                    book + " · " + title("ஆயுள் பக். ", "Longevity pp. ")
                            + source.optString("longevityPages", "180–185")
                            + " · " + title("சோத்ய பிண்டப் பக். ", "Sodhya Pinda pp. ")
                            + source.optString("sodhyaPindaPages", "337–341"));
        }

        addSubTitle(card, title("ஜாதக அடிப்படையிலான ஆயுள் கணக்கீடு",
                "Chart-based Longevity Calculation"));

        String selectedCategory = longevity.optString("combinedCategory", "");
        addKeyValue(card, title("தேர்ந்தெடுக்கப்பட்ட ஆயுள் வகை", "Selected longevity category"),
                ayurdayaCategoryLabel(selectedCategory));
        addKeyValue(card, title("பரமாயுள் அட்டவணை மதிப்பு", "Paramaayush table value"),
                fixedResearchNumber(longevity, "paramaayushYears")
                        + (en ? " years" : " ஆண்டுகள்"));
        String selectionRule = longevity.optString("selectionRule", "");
        if (!selectionRule.isEmpty()) {
            addKeyValue(card, title("மூன்று ஜோடி தேர்வு விதி", "Three-pair selection rule"),
                    en ? selectionRule : "மூன்று ஜோடிகளின் ஒத்த முடிவு அல்லது பெரும்பான்மை/சமநிலை விதிப்படி ஆயுள் வகை தேர்வு செய்யப்படுகிறது.");
        }

        addSubTitle(card, title("மூன்று ஜோடி முறை — ஆயுள் வகை",
                "Method of Three Pairs — Longevity Category"));
        JSONArray pairs = longevity.optJSONArray("pairs");
        List<String[]> pairRows = new ArrayList<>();
        pairRows.add(new String[]{title("ஜோடி விதி", "Pair rule"),
                title("முதல் ராசி", "First sign"), title("இரண்டாம் ராசி", "Second sign"),
                title("வகை", "Category")});
        for (int i = 0; pairs != null && i < pairs.length(); i++) {
            JSONObject pair = pairs.optJSONObject(i);
            if (pair == null) continue;
            JSONArray signs = pair.optJSONArray("signs");
            String first = signs == null || signs.length() < 1 ? "—" : rasiValue(signs.opt(0));
            String second = signs == null || signs.length() < 2 ? "—" : rasiValue(signs.opt(1));
            String key = pair.optString("key");
            String label;
            switch (key) {
                case "lagnaLordEighthLord":
                    label = title("லக்னாதிபதி + எட்டாம் அதிபதி", "Lagna Lord + 8th Lord");
                    break;
                case "moonSaturn":
                    label = title("சந்திரன் + சனி", "Moon + Saturn");
                    break;
                case "lagnaHoraLagna":
                    label = title("லக்னம் + ஹோரா லக்னம்", "Lagna + Hora Lagna");
                    break;
                default:
                    label = pair.optString("label", key.isEmpty() ? "—" : key);
                    break;
            }
            pairRows.add(new String[]{label, first, second,
                    ayurdayaCategoryLabel(pair.optString("category", ""))});
        }
        if (pairRows.size() > 1) addTable(card, pairRows);
        else unavailableInside(card, title("மூன்று ஜோடிகளுக்கான முழுமையான உள்ளீடுகள் கிடைக்கவில்லை.",
                "All three pair-method inputs are not available."));

        JSONObject eighthLord = longevity.optJSONObject("eighthLordMethod");
        addSubTitle(card, title("எட்டாம் அதிபதி முறை — ஒப்பீட்டு ஆய்வு",
                "Eighth Lord Method — Cross-check"));
        if (eighthLord == null) {
            unavailableInside(card, title("எட்டாம் அதிபதி ஒப்பீட்டிற்குத் தேவையான கிரகத் தரவு கிடைக்கவில்லை.",
                    "Inputs for the Eighth Lord cross-check are unavailable."));
        } else {
            String reference = HoroscopeText.word(eighthLord.optString("referenceSignTamil",
                    eighthLord.optString("referenceSign", "—")), en);
            String eighthSign = HoroscopeText.word(eighthLord.optString("eighthSign", "—"), en);
            String lord = HoroscopeText.word(eighthLord.optString("eighthLord", "—"), en);
            String lordSign = HoroscopeText.word(eighthLord.optString("eighthLordSign", "—"), en);
            addKeyValue(card, title("வலிமை ஒப்பீட்டு அடிப்படை", "Stronger reference sign"),
                    reference);
            addKeyValue(card, title("எட்டாம் ராசி / அதிபதி", "Eighth sign / lord"),
                    eighthSign + " · " + lord + " · " + lordSign);
            addKeyValue(card, title("அதிபதியின் இடம் / ஆயுள் வகை", "Lord position / category"),
                    eighthLord.optString("relativeHouse", "—") + " · "
                            + ayurdayaCategoryLabel(eighthLord.optString("category", "")));
            addKeyValue(card, title("விதி வரம்பு", "Method limitation"),
                    en ? eighthLord.optString("strengthBasis", "SMV sign-strength heuristic; not book-certified.")
                            : "இது SMV ராசி-வலிமை heuristic அடிப்படையிலான ஒப்பீடு மட்டுமே; முழுமையான நூல்-சான்றளிக்கப்பட்ட வலிமை ஆய்வு அல்ல.");
        }

        JSONObject dasaTiming = longevity.optJSONObject("dasaTiming");
        addSubTitle(card, title("ஆயுள் வகைக்கு ஏற்ப தசா காலச் சாளரங்கள்",
                "Dasa Timing Windows by Longevity Category"));
        if (dasaTiming == null) {
            unavailableInside(card, title("ஆயுள் வகை உறுதியாகத் தேர்ந்தெடுக்கப்படாததால் வயது-வரம்பு தசா சாளரங்கள் கணக்கிடப்படவில்லை.",
                    "Age-band Dasa windows are unavailable because no longevity category was selected."));
        } else {
            JSONObject ageBand = dasaTiming.optJSONObject("ageBandYears");
            addKeyValue(card, title("ஆய்வு வயது வரம்பு", "Reference age band"),
                    fixedResearchNumber(ageBand, "start") + " – "
                            + fixedResearchNumber(ageBand, "end") + (en ? " years" : " ஆண்டுகள்"));
            List<String[]> dasaRows = new ArrayList<>();
            dasaRows.add(new String[]{title("தசா முறை", "Dasa system"), title("ராசி", "Rasi"),
                    title("வயது இடைவெளி", "Age interval"), title("ஆண்டுகள்", "Years"),
                    title("தொடக்கம்", "Start"), title("முடிவு", "End")});
            addAyurdayaDasaRows(dasaRows, dasaTiming.optJSONObject("niryaanaShoola"),
                    title("நிர்யாண சூல தசை", "Niryaana Shoola Dasa"));
            addAyurdayaDasaRows(dasaRows, dasaTiming.optJSONObject("shoola"),
                    title("சூல தசை", "Shoola Dasa"));
            if (dasaRows.size() > 1) addTable(card, dasaRows);
            else unavailableInside(card, title("தேர்ந்தெடுக்கப்பட்ட வயது வரம்பில் தசா காலங்கள் இல்லை.",
                    "No Dasa periods overlap the selected age band."));
            addKeyValue(card, title("தசா காலக் குறிப்பு", "Dasa timing note"),
                    en ? dasaTiming.optString("caution", "Research-only Dasa timing references.")
                            : "இவை தேர்ந்தெடுக்கப்பட்ட ஆயுள் வகை வயது வரம்புடன் ஒப்பிட்ட தசா காலக் குறிப்புகள் மட்டுமே; உறுதியான ஆயுள் முடிவைக் குறிக்காது.");
        }

        JSONObject special = longevity.optJSONObject("specialIndicators");
        addSubTitle(card, title("ருத்ரன், திரிசூல ராசிகள் & மகேஷ்வரன்",
                "Rudra, Trishoola Signs & Maheshwara"));
        if (special == null || !special.optBoolean("available", false)) {
            unavailableInside(card, title("ருத்ரன் / திரிசூல / மகேஷ்வரன் கணக்கீட்டிற்குத் தேவையான கிரகத் தரவு முழுமையாக இல்லை.",
                    "The complete planetary inputs required for Rudra, Trishoola and Maheshwara are unavailable."));
        } else {
            JSONArray rudra = special.optJSONArray("rudra");
            JSONArray trishoola = special.optJSONArray("trishoola");
            List<String[]> specialRows = new ArrayList<>();
            specialRows.add(new String[]{title("ருத்ர கிரகம்", "Rudra planet"),
                    title("ருத்ர ராசி", "Rudra sign"), title("திரிசூல ராசிகள்", "Trishoola signs")});
            for (int i = 0; i < Math.max(rudra == null ? 0 : rudra.length(),
                    trishoola == null ? 0 : trishoola.length()); i++) {
                JSONObject r = rudra == null ? null : rudra.optJSONObject(i);
                JSONObject tr = trishoola == null ? null : trishoola.optJSONObject(i);
                String planet = r == null
                        ? (tr == null ? "—" : HoroscopeText.word(tr.optString("rudraPlanet", "—"), en))
                        : HoroscopeText.word(r.optString("planet"), en);
                String sign = r == null ? "—" : HoroscopeText.word(
                        r.optString(en ? "sign" : "signTamil", r.optString("sign", "—")), en);
                JSONArray signs = tr == null ? null : tr.optJSONArray(en ? "signs" : "signsTamil");
                if (signs == null && tr != null) signs = tr.optJSONArray("signs");
                if (signs == null && tr != null) signs = tr.optJSONArray("signIndices");
                specialRows.add(new String[]{planet, sign, displayArray(signs, "signs")});
            }
            if (specialRows.size() > 1) addTable(card, specialRows);
            else unavailableInside(card, title("ருத்ரன் / திரிசூல விவரம் இல்லை.",
                    "Rudra / Trishoola details are unavailable."));

            JSONObject maheswara = special.optJSONObject("maheswara");
            if (maheswara != null) {
                String planet = HoroscopeText.word(maheswara.optString("planet"), en);
                String sign = HoroscopeText.word(maheswara.optString(en ? "sign" : "signTamil",
                        maheswara.optString("sign", "—")), en);
                addKeyValue(card, title("மகேஷ்வரன்", "Maheshwara"), planet + " · " + sign);
            }
            JSONObject atmakaraka = special.optJSONObject("atmakaraka");
            if (atmakaraka != null) {
                String planet = HoroscopeText.word(atmakaraka.optString("planet"), en);
                String sign = HoroscopeText.word(atmakaraka.optString(en ? "sign" : "signTamil",
                        atmakaraka.optString("sign", "—")), en);
                addKeyValue(card, title("ஆத்மகாரகன்", "Atmakaraka"), planet + " · " + sign);
            }

            JSONArray matching = special.optJSONArray("niryaanaShoolaMatches");
            if (matching != null) {
                addSubTitle(card, title("திரிசூல ராசியுடன் பொருந்தும் நிர்யாண சூல தசைக் காலங்கள்",
                        "Niryaana Shoola Periods Matching Trishoola Signs"));
                List<String[]> matchingRows = new ArrayList<>();
                matchingRows.add(new String[]{title("ராசி", "Rasi"), title("வயது வரம்பு", "Age range"),
                        title("தொடக்கம்", "Start"), title("முடிவு", "End")});
                for (int i = 0; i < matching.length(); i++) {
                    JSONObject item = matching.optJSONObject(i);
                    if (item == null) continue;
                    String age = fixedResearchNumber(item, "ageStartYears") + " – "
                            + fixedResearchNumber(item, "ageEndYears");
                    matchingRows.add(new String[]{rasiValue(item.opt("rasi")), age,
                            item.optString("start", "—"), item.optString("end", "—")});
                }
                if (matchingRows.size() > 1) addTable(card, matchingRows);
                else unavailableInside(card, title("தேர்ந்தெடுக்கப்பட்ட ஆயுள் வகை வரம்பில் பொருந்தும் நிர்யாண சூல காலம் இல்லை.",
                        "No matching Niryaana Shoola period exists in the selected age band."));
            }
        }

        JSONObject eventTiming = research.optJSONObject("sodhyaPindaEventTiming");
        addSubTitle(card, title("அஷ்டகவர்க்க ஆயுர்த்தாயம் — சோத்ய பிண்ட நிகழ்வு காலக் குறிப்புகள்",
                "Ashtakavarga Ayurdaya — Sodhya Pinda Event-Timing References"));
        JSONArray eventRows = eventTiming == null ? null : eventTiming.optJSONArray("rows");
        JSONObject transitCalendar = eventTiming == null ? null : eventTiming.optJSONObject("transitCalendar");
        JSONArray transitRows = transitCalendar == null ? null : transitCalendar.optJSONArray("rows");
        List<String[]> timingRows = new ArrayList<>();
        timingRows.add(new String[]{title("கிரகம்", "Planet"), title("தொடர்புடைய பொருள்", "Topic"),
                title("பாவம்", "House"), title("BAV ரேகை", "BAV Rekhas"),
                title("சோத்ய பிண்டம்", "Sodhya Pinda"), title("பெருக்கல்", "Product"),
                title("இலக்கு நட்சத்திரம்", "Target Nakshatra"), title("இலக்கு ராசி", "Target Rasi"),
                title("விம்சோத்தரி குறிப்பு", "Vimshottari reference"),
                title("சனி சஞ்சார காலங்கள் (IST)", "Saturn transit windows (IST)"),
                title("குரு சஞ்சார காலங்கள் (IST)", "Jupiter transit windows (IST)")});
        for (int i = 0; eventRows != null && i < eventRows.length(); i++) {
            JSONObject item = eventRows.optJSONObject(i);
            if (item == null) continue;
            String topic = item.optString(en ? "topic" : "topicTamil", item.optString("topic", "—"));
            if (!en && topic.equals(item.optString("topic", "—"))) {
                topic = "ஜாதகத்தில் சோத்ய பிண்டம் மற்றும் தொடர்புடைய தசா-நட்சத்திரக் குறிப்பு";
            }
            String nakshatra = HoroscopeText.word(item.optString(en ? "targetNakshatra" : "targetNakshatraTamil",
                    item.optString("targetNakshatra", "—")), en);
            String rasi = HoroscopeText.word(item.optString(en ? "targetRasi" : "targetRasiTamil",
                    item.optString("targetRasi", "—")), en);
            JSONObject transitRow = findTransitRow(transitRows, item.optString("planet"));
            JSONObject transits = transitRow == null ? null : transitRow.optJSONObject("transits");
            timingRows.add(new String[]{
                    HoroscopeText.word(item.optString("planet"), en), topic,
                    item.optString("houseFromPlanet", "—"), item.optString("rawBavRekhas", "—"),
                    item.optString("sodhyaPinda", "—"), item.optString("product", "—"),
                    nakshatra, rasi, displayArray(item.optJSONArray("relatedVimshottariNakshatras"),
                            "relatedVimshottariNakshatras"),
                    transitWindowText(transits == null ? null : transits.optJSONObject("Saturn")),
                    transitWindowText(transits == null ? null : transits.optJSONObject("Jupiter"))
            });
        }
        if (timingRows.size() > 1) addTable(card, timingRows);
        else unavailableInside(card, title("சோத்ய பிண்ட நிகழ்வு காலத் தரவு கிடைக்கவில்லை.",
                "Sodhya Pinda event-timing references are unavailable."));

        if (transitCalendar != null) {
            JSONObject horizon = transitCalendar.optJSONObject("horizon");
            if (horizon != null) {
                addKeyValue(card, title("சஞ்சார ஆய்வு வரம்பு", "Transit horizon"),
                        horizon.optString("startDate", "—") + " – " + horizon.optString("endDate", "—")
                                + " · " + horizon.optString("timezoneLabel", "IST"));
            }
            addKeyValue(card, title("சஞ்சார கணக்கீட்டு ஆதாரம்", "Transit ephemeris"),
                    transitCalendar.optString("ephemeris",
                            "Bundled local Swiss Ephemeris WASM, Lahiri sidereal longitude"));
            addKeyValue(card, title("சஞ்சார முறை", "Transit method"),
                    title("இலக்கு நட்சத்திரம்/ராசிக்குள் நுழைவு மற்றும் வெளியேறும் நேரங்கள்; தினசரி கண்காணிப்பு, பின்னர் துல்லியமான நேரத் திருத்தம்.",
                            "Actual target nakshatra/rasi entry and exit windows; daily bracketing with ingress-time refinement."));
        } else if (eventTiming != null) {
            String status = eventTiming.optString("transitCalendarStatus", "");
            if ("failed".equals(status)) {
                addKeyValue(card, title("சஞ்சாரக் கணக்கீட்டு நிலை", "Transit calculation status"),
                        en ? eventTiming.optString("transitCalendarError", "Transit calculation failed.")
                                : "சனி / குரு சஞ்சாரக் காலங்களைக் கணக்கிட முடியவில்லை; " + "பிற ஆயுள் ஆய்வு முடிவுகள் பாதிக்கப்படவில்லை.");
            } else {
                unavailableInside(card, title("சனி / குரு சஞ்சாரக் காலங்கள் கணக்கிடப்படவில்லை.",
                        "Saturn / Jupiter Sodhya transit windows have not been calculated."));
            }
        }

        addSubTitle(card, title("கணக்கீட்டு வரம்பு", "Calculation Scope"));
        addKeyValue(card, title("நிர்யாண சூல தசை", "Niryaana Shoola Dasa"),
                title("முழுத் தசை அட்டவணை II. தசா பகுப்பாய்வில் ஒரே இடத்தில் காட்டப்படுகிறது; இங்கு ஆயுள் வகை வயது-வரம்பில் பொருந்தும் காலங்கள் மட்டுமே காட்டப்படுகின்றன.",
                        "The complete Dasa sequence remains in section II. This panel shows only age-band overlaps for longevity research."));
        String caution = longevity.optString("caution",
                "These classical research methods are not infallible and do not produce a certain lifespan or death date.");
        addKeyValue(card, title("ஆய்வு எச்சரிக்கை", "Research Caution"),
                en ? caution : "இவை பாரம்பரிய ஆய்வு முறைகள் மட்டுமே; உறுதியான ஆயுள் அல்லது மரணத் தேதியை நிர்ணயிப்பவை அல்ல.");
        if (eventTiming != null && eventTiming.has("caution")) {
            addKeyValue(card, title("சோத்ய பிண்ட வரம்பு", "Sodhya Pinda limitation"),
                    en ? eventTiming.optString("caution")
                            : "இந்தச் சோத்ய பிண்ட நிகழ்வு-காலத் தொடர்புகள் ஆய்வு குறிப்புகள் மட்டுமே; உறுதியான நிகழ்வு தேதிகளாகக் கருத வேண்டாம்.");
        }
        if (transitCalendar != null && transitCalendar.has("caution")) {
            addKeyValue(card, title("சனி / குரு சஞ்சார வரம்பு", "Saturn / Jupiter transit limitation"),
                    en ? transitCalendar.optString("caution")
                            : "இவை சோத்ய பிண்ட இலக்கு நட்சத்திரம்/ராசிக்கான சஞ்சார நேரக் குறிப்புகள் மட்டுமே; உறுதியான நிகழ்வு தேதிகள் அல்ல.");
        }
    }

    private String ayurdayaCategoryLabel(String category) {
        switch (category) {
            case "short": return title("குறுகிய ஆயுள் வகை", "Short");
            case "middle": return title("மத்திய ஆயுள் வகை", "Middle");
            case "long": return title("நீண்ட ஆயுள் வகை", "Long");
            default: return "—";
        }
    }

    private String fixedResearchNumber(JSONObject object, String key) {
        if (object == null || !object.has(key) || object.isNull(key)) return "—";
        double value = object.optDouble(key, Double.NaN);
        return Double.isFinite(value)
                ? String.format(java.util.Locale.US, "%.2f", value) : "—";
    }

    private void addAyurdayaDasaRows(List<String[]> rows, JSONObject block, String system) {
        JSONArray periods = block == null ? null : block.optJSONArray("periods");
        for (int i = 0; periods != null && i < periods.length(); i++) {
            JSONObject period = periods.optJSONObject(i);
            if (period == null) continue;
            String age = fixedResearchNumber(period, "ageStartYears") + " – "
                    + fixedResearchNumber(period, "ageEndYears");
            rows.add(new String[]{system,
                    rasiValue(period.has("rasi") ? period.opt("rasi") : period.opt("lord")),
                    age, fixedResearchNumber(period, "years"),
                    period.optString("start", "—"), period.optString("end", "—")});
        }
    }

    private JSONObject findTransitRow(JSONArray rows, String planet) {
        for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row != null && planet.equalsIgnoreCase(row.optString("planet", ""))) return row;
        }
        return null;
    }

    private String transitWindowText(JSONObject transitBody) {
        if (transitBody == null) {
            return title("சஞ்சாரத் தரவு கிடைக்கவில்லை", "Transit data unavailable");
        }
        StringBuilder text = new StringBuilder();
        JSONArray stars = transitBody.optJSONArray("nakshatras");
        for (int i = 0; stars != null && i < stars.length(); i++) {
            JSONObject star = stars.optJSONObject(i);
            if (star == null) continue;
            String key = star.optString("key", "");
            String label;
            switch (key) {
                case "primary": label = title("முதன்மை நட்சத்திரம்", "Primary star"); break;
                case "10th": label = title("10-ஆம் நட்சத்திர மாற்று", "10th-star alternative"); break;
                case "19th": label = title("19-ஆம் நட்சத்திர மாற்று", "19th-star alternative"); break;
                default: label = title("நட்சத்திரம்", "Nakshatra");
            }
            String name = star.optString(en ? "name" : "nameTamil",
                    star.optString("name", star.optString("nameTamil", "—")));
            appendTransitText(text, label + " (" + name + "): "
                    + formatTransitWindowList(star.optJSONArray("windows")));
        }
        JSONObject rasi = transitBody.optJSONObject("rasi");
        if (rasi != null) {
            String name = rasi.optString(en ? "name" : "nameTamil",
                    rasi.optString("name", rasi.optString("nameTamil", "—")));
            appendTransitText(text, title("இலக்கு ராசி", "Target Rasi") + " (" + name + "): "
                    + formatTransitWindowList(rasi.optJSONArray("windows")));
        }
        return text.length() == 0 ? "—" : text.toString();
    }

    private String formatTransitWindowList(JSONArray windows) {
        if (windows == null || windows.length() == 0) {
            return title("இந்த 15 ஆண்டு வரம்பில் சஞ்சார நுழைவு இல்லை",
                    "No crossing in this 15-year horizon");
        }
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < windows.length(); i++) {
            JSONObject window = windows.optJSONObject(i);
            if (window == null) continue;
            if (text.length() > 0) text.append("; ");
            text.append(window.optString("startLocal", window.optString("startUtc", "—")))
                    .append(" → ")
                    .append(window.optString("endLocal", window.optString("endUtc", "—")));
            if (window.optBoolean("startClipped", false)) {
                text.append(title(" (வரம்பு தொடக்கம்)", " (range start)"));
            }
            if (window.optBoolean("endClipped", false)) {
                text.append(title(" (வரம்பு முடிவு)", " (range end)"));
            }
        }
        return text.length() == 0 ? "—" : text.toString();
    }

    private void appendTransitText(StringBuilder text, String value) {
        if (text.length() > 0) text.append("\n");
        text.append(value);
    }

    private void addDasaSequence(LinearLayout card, JSONArray sequence) {
        if (sequence == null || sequence.length() == 0) return;
        String today = utcToday();
        JSONObject current = null;
        JSONObject next = null;
        String nextStart = null;
        for (int i = 0; i < sequence.length(); i++) {
            JSONObject period = sequence.optJSONObject(i);
            if (period == null) continue;
            String start = period.optString("start");
            String end = period.optString("end");
            if (isCurrentPeriod(start, end, today)) {
                current = period;
            } else if (!start.isEmpty() && start.compareTo(today) > 0
                    && (nextStart == null || start.compareTo(nextStart) < 0)) {
                next = period;
                nextStart = start;
            }
        }

        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("ராசி / தசை", "Rasi / Dasa"), title("ஆண்டுகள்", "Years"),
                title("தொடக்கம்", "Start"), title("முடிவு", "End"),
                title("தற்போதைய நிலை", "Period Status")});
        for (int i = 0; i < sequence.length(); i++) {
            JSONObject period = sequence.optJSONObject(i);
            if (period == null) continue;
            String status = period == current ? title("தற்போது", "Current")
                    : period == next ? title("அடுத்து", "Next") : "—";
            rows.add(new String[]{rasiValue(period.has("rasi") ? period.opt("rasi") : period.opt("lord")),
                    period.optString("years"), period.optString("start"), period.optString("end"), status});
        }
        if (rows.size() > 1) addTable(card, rows);

        JSONObject subperiodParent = current != null ? current : next;
        JSONArray subperiods = subperiodParent == null ? null : subperiodParent.optJSONArray("antardasas");
        if (subperiods == null || subperiods.length() == 0) return;

        JSONObject currentSubperiod = null;
        JSONObject nextSubperiod = null;
        String nextSubperiodStart = null;
        for (int i = 0; i < subperiods.length(); i++) {
            JSONObject sub = subperiods.optJSONObject(i);
            if (sub == null) continue;
            String start = sub.optString("start");
            String end = sub.optString("end");
            if (isCurrentPeriod(start, end, today)) {
                currentSubperiod = sub;
            } else if (!start.isEmpty() && start.compareTo(today) > 0
                    && (nextSubperiodStart == null || start.compareTo(nextSubperiodStart) < 0)) {
                nextSubperiod = sub;
                nextSubperiodStart = start;
            }
        }

        addSubTitle(card, title("தற்போதைய / அடுத்த புக்தி – அந்தரம்",
                "Current / Next Bhukti – Antaram"));
        List<String[]> subRows = new ArrayList<>();
        subRows.add(new String[]{title("மகாதசை", "Mahadasha"),
                title("புக்தி / அந்தரம்", "Bhukti / Antaram"),
                title("தொடக்கம்", "Start"), title("முடிவு", "End"),
                title("நிலை", "Status")});
        String parentName = rasiValue(subperiodParent.has("rasi")
                ? subperiodParent.opt("rasi") : subperiodParent.opt("lord"));
        if (currentSubperiod != null) {
            subRows.add(new String[]{parentName,
                    rasiValue(currentSubperiod.has("rasi") ? currentSubperiod.opt("rasi")
                            : currentSubperiod.opt("lord")),
                    currentSubperiod.optString("start"), currentSubperiod.optString("end"),
                    title("தற்போது", "Current")});
        }
        if (nextSubperiod != null) {
            subRows.add(new String[]{parentName,
                    rasiValue(nextSubperiod.has("rasi") ? nextSubperiod.opt("rasi")
                            : nextSubperiod.opt("lord")),
                    nextSubperiod.optString("start"), nextSubperiod.optString("end"),
                    title("அடுத்து", "Next")});
        }
        if (subRows.size() == 1) {
            JSONObject first = subperiods.optJSONObject(0);
            if (first != null && current == null) {
                subRows.add(new String[]{parentName,
                        rasiValue(first.has("rasi") ? first.opt("rasi") : first.opt("lord")),
                        first.optString("start"), first.optString("end"),
                        title("அடுத்த தசையின் தொடக்க புக்தி", "First Bhukti of next Dasa")});
            }
        }
        if (subRows.size() > 1) addTable(card, subRows);
    }

    private String utcToday() {
        java.text.SimpleDateFormat format =
                new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US);
        format.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
        return format.format(new java.util.Date());
    }

    private boolean isCurrentPeriod(String start, String end, String today) {
        return start != null && end != null && !start.isEmpty() && !end.isEmpty()
                && start.compareTo(today) <= 0 && today.compareTo(end) < 0;
    }

    private void addKakshyaTable(LinearLayout card, JSONArray items) {
        if (items == null || items.length() == 0) {
            unavailableInside(card, title("கக்ஷயா தரவு கிடைக்கவில்லை.", "Kakshya data is unavailable."));
            return;
        }
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("கிரகம்", "Planet"), title("ராசி", "Rasi"),
                title("பாகை (°:′:″)", "Degree (°:′:″)"), title("கக்ஷயா", "Kakshya"),
                title("அதிபதி", "Lord"), title("ரேகை", "Rekha")});
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            rows.add(new String[]{
                    HoroscopeText.word(item.optString("planet"), en),
                    HoroscopeText.word(item.optString("rasi"), en),
                    formatKakshyaDms(item.opt("degree")),
                    item.optString("kakshyaIndex", "—"),
                    HoroscopeText.word(item.optString("lord"), en),
                    item.optBoolean("hasRekha") ? title("ஆம்", "Yes") : title("இல்லை", "No")
            });
        }
        if (rows.size() > 1) addTable(card, rows);
    }

    private String formatKakshyaDms(Object raw) {
        if (!(raw instanceof Number)) return raw == null ? "—" : String.valueOf(raw);
        double value = ((Number) raw).doubleValue();
        if (Double.isNaN(value) || Double.isInfinite(value)) return "—";
        double withinSign = ((value % 30.0) + 30.0) % 30.0;
        int totalSeconds = (int) Math.round(withinSign * 3600.0);
        if (totalSeconds >= 30 * 3600) totalSeconds = 30 * 3600 - 1;
        int degrees = totalSeconds / 3600;
        int minutes = (totalSeconds % 3600) / 60;
        int seconds = totalSeconds % 60;
        return String.format(java.util.Locale.US, "%02d:%02d:%02d", degrees, minutes, seconds);
    }

    private String localizedAvasthaValue(String field, String raw) {
        if ("balaAvastha".equals(field)) {
            switch (raw) {
                case "Bala": return en ? "Bala (infant)" : "பால";
                case "Kumara": return en ? "Kumara (child)" : "குமார";
                case "Yuva": return en ? "Yuva (youth)" : "யுவ";
                case "Vriddha": return en ? "Vriddha (old age)" : "விருத்த";
                case "Mrita": return en ? "Mrita (inert)" : "மிருத";
                default: return raw;
            }
        }
        if ("dignity".equals(field)) {
            switch (raw) {
                case "Exalted": return en ? "Exalted" : "உச்சம்";
                case "Own sign": return en ? "Own sign" : "சுய ராசி";
                case "Other sign": return en ? "Other sign" : "பிற ராசி";
                default: return raw;
            }
        }
        if ("alertState".equals(field)) {
            switch (raw) {
                case "Jaagrita": return en ? "Awake — full results" : "ஜாக்ரித — விழிப்பு; முழுப் பலன்";
                case "Swapna": return en ? "Dreaming — medium results" : "ஸ்வப்ன — கனவு நிலை; மிதமான பலன்";
                case "Sushupta": return en ? "Sleeping — negligible results" : "சுஷுப்த — உறக்க நிலை; மிகக் குறைந்த பலன்";
                default: return raw;
            }
        }
        if ("moodState".equals(field)) {
            switch (raw) {
                case "Deepta": return en ? "Radiant" : "தீப்த — ஒளிமை";
                case "Svastha": return en ? "Comfortable" : "ஸ்வஸ்த — சுயநிலை";
                case "Saanta": return en ? "Peaceful" : "சாந்த — அமைதி";
                case "Duhkhita": return en ? "Distressed" : "துக்கித — துயரம்";
                case "Lajjita": return en ? "Ashamed" : "லஜ்ஜித — நாணம்";
                case "Vikala": return en ? "Afflicted" : "விகல — கலக்கம்";
                case "Kopita": return en ? "Angry" : "கோபித — கோபம்";
                case "Deena": return en ? "Dejected" : "தீன — தளர்வு";
                default: return raw;
            }
        }
        if ("state".equals(field)) {
            switch (raw) {
                case "Sayana": return en ? "Sayana — Lying down / resting" : "சயன";
                case "Upavesana": return en ? "Upavesana — Sitting" : "உபவேசன";
                case "Netrapaani": return en ? "Netrapaani — Eyes and hands" : "நேத்ரபாணி";
                case "Prakaasana": return en ? "Prakaasana — Shining" : "பிரகாசன";
                case "Gamana": return en ? "Gamana — Going / movement" : "கமன";
                case "Aagamana": return en ? "Aagamana — Coming / returning" : "ஆகமன";
                case "Sabhaa": return en ? "Sabhaa — Assembly" : "சபா";
                case "Aagama": return en ? "Aagama — Coming / acquiring" : "ஆகம";
                case "Bhojana": return en ? "Bhojana — Eating" : "போஜன";
                case "Nrityalipsaa": return en ? "Nrityalipsaa — Longing to dance" : "ந்ருத்யலிப்ஸா";
                case "Kautuka": return en ? "Kautuka — Eagerness" : "கௌதுக";
                case "Nidraa": return en ? "Nidraa — Sleeping" : "நித்ரா";
                default: return raw;
            }
        }
        if ("activityStrength".equals(field)) {
            switch (raw) {
                case "Cheshta": return "சேஷ்டை";
                case "Drishti": return "திருஷ்டி";
                case "Vicheshta": return "விசேஷ்டை";
                default: return raw;
            }
        }
        if ("resultLevel".equals(field)) {
            switch (raw) {
                case "Full": return en ? "Full" : "முழுமையானது";
                case "Medium": return en ? "Medium" : "மிதமானது";
                case "Very little": return en ? "Very little" : "மிகக் குறைவு";
                default: return raw;
            }
        }
        return null;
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
        if (value instanceof JSONArray) return displayArray((JSONArray) value, field);
        if (value instanceof JSONObject) return value.toString();
        if (value instanceof Boolean) return ((Boolean) value) ? title("ஆம்", "Yes") : title("இல்லை", "No");
        String text = String.valueOf(value);
        String localized = localizedAvasthaValue(field, text);
        if (localized != null) return localized;
        if (isHoroscopeWordField(field)) return HoroscopeText.word(text, en);
        return text;
    }

    private boolean isHoroscopeWordField(String field) {
        return "planet".equals(field) || "from".equals(field) || "to".equals(field)
                || "a".equals(field) || "b".equals(field) || "lord".equals(field)
                || "yearLord".equals(field) || "rasi".equals(field) || "name".equals(field)
                || "sourceSign".equals(field) || "lordSign".equals(field) || "targetSign".equals(field)
                || "arudha".equals(field) || "sign".equals(field) || "transitRasi".equals(field)
                || "d9Rasi".equals(field) || "nakshatra".equals(field)
                || "fromNakshatra".equals(field) || "toNakshatra".equals(field)
                || "aspectedNakshatra".equals(field) || "targetNakshatra".equals(field)
                || "transitPlanet".equals(field) || "natalPlanet".equals(field)
                || "rudraPlanet".equals(field);
    }

    private String displayArray(JSONArray values, String field) {
        if (values == null) return "—";
        boolean wordList = "planets".equals(field) || "activatedPlanets".equals(field)
                || "obstructors".equals(field) || "signs".equals(field)
                || "tithis".equals(field) || "weekdays".equals(field)
                || "relatedVimshottariNakshatras".equals(field);
        List<String> parts = new ArrayList<>();
        for (int i = 0; i < values.length(); i++) {
            Object value = values.opt(i);
            if (value == null || value == JSONObject.NULL) continue;
            String part = String.valueOf(value);
            if (wordList) part = HoroscopeText.word(part, en);
            else if (value instanceof Boolean) part = ((Boolean) value)
                    ? title("ஆம்", "Yes") : title("இல்லை", "No");
            parts.add(part);
        }
        return parts.isEmpty() ? "—" : join(parts);
    }

    private void addGenericRows(LinearLayout card, JSONArray values, String subtitle) {
        if (values == null || values.length() == 0) return;
        addSubTitle(card, subtitle);
        for (int i = 0; i < values.length(); i++) {
            Object value = values.opt(i);
            if (value != null) addKeyValue(card, String.valueOf(i + 1), value.toString());
        }
    }

    // ---------------------------------------------------------------------
    // V. Website Advanced Analysis reference modules (existing payload only).
    // ---------------------------------------------------------------------

    private void additionalAnalysis(JSONObject advanced, JSONObject chart) {
        heading(title("V. பரிகாரம், எண் கணிதம் & வழிபாட்டு குறிப்புகள்",
                "V. Remedies, Numerology & Worship References"));

        JSONObject remedies = advanced.optJSONObject("remedies");
        LinearLayout card = section(title("14. பரிகார வழிகாட்டல்", "14. Remedial Guidance"));
        JSONArray remedyRows = remedies == null ? null : remedies.optJSONArray("rows");
        if (remedyRows == null || remedyRows.length() == 0) {
            unavailableInside(card, title("பரிகாரத் தரவு கிடைக்கவில்லை.", "Remedial guidance data is unavailable."));
        } else {
            List<String[]> table = new ArrayList<>();
            table.add(new String[]{title("கிரகம்", "Planet"), title("ரத்தினம்", "Gemstone"),
                    title("உலோகம்", "Metal"), title("நற்செயல்", "Suggested Good Deed"),
                    title("தானிய வகை", "Grain"), title("தெய்வம்", "Deity")});
            for (int i = 0; i < remedyRows.length(); i++) {
                JSONObject item = remedyRows.optJSONObject(i);
                if (item == null) continue;
                table.add(new String[]{
                        HoroscopeText.word(item.optString("planet"), en),
                        remedyText(item.optString("gemstone"), "gemstone"),
                        remedyText(item.optString("metal"), "metal"),
                        remedyText(item.optString("goodDeed"), "goodDeed"),
                        remedyText(item.optString("grain"), "grain"),
                        remedyText(item.optString("deity"), "deity")
                });
            }
            addTable(card, table);
            addSubTitle(card, title("பொதுக் குறிப்பு", "General Note"));
            unavailableInside(card, title(
                    "இவை Website-ல் உள்ள பொதுவான கிரகப் பரிகாரக் குறிப்புகள் மட்டுமே; தனிப்பட்ட ஜாதகத் தீர்ப்பு அல்லது ரத்தினம் அணிய வேண்டிய கட்டாய ஆலோசனை அல்ல.",
                    "These are general planet-wise reference suggestions from the Website, not a personalised prescription or a requirement to wear a gemstone."));
        }

        card = section(title("15. எண் கணிதப் பகுப்பாய்வு", "15. Numerology Analysis"));
        JSONObject numerology = advanced.optJSONObject("numerology");
        if (numerology == null || !numerology.optBoolean("available", false)) {
            unavailableInside(card, title("பிறந்த தேதி / பெயர் அடிப்படையிலான எண் கணிதத் தரவு கிடைக்கவில்லை.",
                    "Birth-date and name-based Numerology data is unavailable."));
        } else {
            List<String[]> numberRows = new ArrayList<>();
            numberRows.add(new String[]{title("விவரம்", "Details"), title("முடிவு", "Result")});
            numberRows.add(new String[]{title("உடல் எண்", "Body Number"), numerology.optString("body", "—")});
            numberRows.add(new String[]{title("உயிர் எண்", "Life Number"), numerology.optString("life", "—")});
            numberRows.add(new String[]{title("பெயர் எண்", "Name Number"), numerology.optString("nameNumber", "—")});
            numberRows.add(new String[]{title("பெயர் எழுத்து மதிப்பு", "Name Letter Total"), numerology.optString("nameTotal", "—")});
            JSONArray profile = numerology.optJSONArray("profile");
            if (profile != null) {
                numberRows.add(new String[]{title("யோகமான தேதிகள்", "Lucky Dates"),
                        profile.length() > 0 ? jsonStrings(profile.optJSONArray(0)) : "—"});
                numberRows.add(new String[]{title("யோகமான நிறங்கள்", "Lucky Colours"),
                        profile.length() > 1 ? jsonStrings(profile.optJSONArray(1)) : "—"});
                numberRows.add(new String[]{title("யோகமான ரத்தினங்கள்", "Lucky Gemstones"),
                        profile.length() > 2 ? jsonStrings(profile.optJSONArray(2)) : "—"});
                numberRows.add(new String[]{title("ஒத்துவராத நிறங்கள்", "Unfavourable Colours"),
                        profile.length() > 3 ? jsonStrings(profile.optJSONArray(3)) : "—"});
                numberRows.add(new String[]{title("ஒத்துவராத தேதிகள்", "Unfavourable Dates"),
                        profile.length() > 4 ? jsonStrings(profile.optJSONArray(4)) : "—"});
            }
            numberRows.add(new String[]{title("மூல ஆதாரம்", "Source"), en
                    ? numerology.optString("source", "SMV V8 Numerology")
                    : "SMV எண் கணித மூல அட்டவணை (பயனர் வழங்கிய எண் கணித நூல், பக். 1–8)"});
            addTable(card, numberRows);
        }

        card = section(title("16. தினசரி மந்திரங்கள்", "16. Daily Mantras"));
        JSONArray mantras = advanced.optJSONArray("dailyMantras");
        addItemsTable(card, mantras,
                new String[]{title("மந்திரம் / பயன்பாடு", "Mantra / Purpose"),
                        title("சமஸ்கிருத மந்திர உரை", "Sanskrit Mantra Text")},
                new String[]{"title", "mantra"});
        addKeyValue(card, title("மந்திர உரை குறிப்பு", "Mantra Text Note"),
                title("இவை சமஸ்கிருத மந்திரங்களின் உச்சரிப்பு வடிவம்; ஆங்கிலப் பொருள் அல்ல.",
                        "These are phonetic transliterations of Sanskrit mantras, not English translations."));
        if (mantras == null || mantras.length() == 0) {
            unavailableInside(card, title("மந்திரத் தரவு கிடைக்கவில்லை.", "Mantra data is unavailable."));
        }

        card = section(title("17. அதிதேவதைகள்", "17. Adhidevatas"));
        JSONObject adhidevatas = advanced.optJSONObject("adhidevatas");
        if (adhidevatas == null) {
            unavailableInside(card, title("அதிதேவதைத் தரவு கிடைக்கவில்லை.", "Adhidevata reference data is unavailable."));
        } else {
            addSubTitle(card, title("27 நட்சத்திரங்கள்", "27 Nakshatras"));
            addItemsTable(card, adhidevatas.optJSONArray("nakshatras"),
                    new String[]{title("நட்சத்திரம்", "Nakshatra"), title("அதிதேவதை", "Adhidevata")},
                    new String[]{"name", "deity"});
            addSubTitle(card, title("சுக்ல பக்ஷ திதிகள்", "Shukla Paksha Tithis"));
            addItemsTable(card, adhidevatas.optJSONArray("shuklaTithis"),
                    new String[]{title("திதி", "Tithi"), title("அதிதேவதை", "Adhidevata")},
                    new String[]{"name", "deity"});
            addSubTitle(card, title("கிருஷ்ண பக்ஷ திதிகள்", "Krishna Paksha Tithis"));
            addItemsTable(card, adhidevatas.optJSONArray("krishnaTithis"),
                    new String[]{title("திதி", "Tithi"), title("அதிதேவதை", "Adhidevata")},
                    new String[]{"name", "deity"});
            addSubTitle(card, title("27 யோகங்கள்", "27 Yogas"));
            addItemsTable(card, adhidevatas.optJSONArray("yogas"),
                    new String[]{title("யோகம்", "Yoga"), title("அதிதேவதை", "Adhidevata")},
                    new String[]{"name", "deity"});
            addSubTitle(card, title("11 கரணங்கள்", "11 Karanas"));
            addItemsTable(card, adhidevatas.optJSONArray("karanas"),
                    new String[]{title("கரணம்", "Karana"), title("கிரக / கரண அதிபதி", "Planet / Karana Lord"),
                            title("விலங்கு", "Animal"), title("அதிதேவதை", "Adhidevata"),
                            title("வழிபாட்டுத் தலம்", "Worship Temple")},
                    new String[]{"name", "lord", "animal", "deity", "temple"});
        }

        card = section(title("18. தெய்வச் சுட்டுகள் — D20 / D9 / ஜைமினி", "18. Deity Indications — D20 / D9 / Jaimini"));
        JSONArray deities = advanced.optJSONArray("deities");
        addItemsTable(card, deities,
                new String[]{title("தெய்வ வகை", "Deity Type"), title("கணக்கீட்டு அடிப்படை", "Calculation Basis"),
                        title("கிரகம் / ராசி", "Planet / Sign"), title("முதன்மைத் தெய்வம்", "Primary Deity"),
                        title("அவதாரச் சுட்டு", "Avatar Indication"), title("விளக்கம்", "Explanation")},
                new String[]{"type", "basis", "indicator", "primaryDeity", "avatar", "explanation"});
        if (deities == null || deities.length() == 0) {
            unavailableInside(card, title("D20 / D9 / ஜைமினி தெய்வச் சுட்டுத் தரவு கிடைக்கவில்லை.",
                    "D20 / D9 / Jaimini deity-indication data is unavailable."));
        }

        card = section(title("19. அவகஹடா நட்சத்திர விவரங்கள்", "19. Avakhada Nakshatra Details"));
        JSONObject avakhada = advanced.optJSONObject("avakhada");
        addItemsTable(card, avakhada == null ? null : avakhada.optJSONArray("rows"),
                new String[]{title("கிரகம்", "Planet"), title("நட்சத்திரம்", "Nakshatra"),
                        title("பாதம்", "Pada"), title("நட்சத்திர எண்", "Star Number"),
                        title("ராசி", "Rasi"), title("பாகை", "Degree"),
                        title("வக்கிரம்", "Retrograde")},
                new String[]{"planet", "nakshatra", "pada", "starIndex", "rasi", "degree", "retrograde"});
    }

    private String remedyText(String raw, String field) {
        if (en || raw == null || raw.isEmpty()) return raw == null || raw.isEmpty() ? "—" : raw;
        if ("gemstone".equals(field)) {
            if ("Ruby".equals(raw)) return "மாணிக்கம்";
            if ("White pearl".equals(raw)) return "முத்து";
            if ("Red coral".equals(raw)) return "பவளம்";
            if ("Emerald".equals(raw)) return "மரகதம்";
            if ("Yellow sapphire".equals(raw)) return "மஞ்சள் புஷ்பராகம்";
            if ("Diamond".equals(raw)) return "வைரம்";
            if ("Blue sapphire".equals(raw)) return "நீலக்கல்";
            if (raw.startsWith("Hessonite")) return "கோமேதகம்";
            if ("Cat’s eye".equals(raw) || "Cat's eye".equals(raw)) return "வைடூரியம்";
        }
        if ("metal".equals(field)) {
            if ("Gold".equals(raw)) return "தங்கம்";
            if ("Silver / Platinum".equals(raw)) return "வெள்ளி / பிளாட்டினம்";
            if ("Copper".equals(raw)) return "செம்பு";
            if ("Iron / Silver".equals(raw)) return "இரும்பு / வெள்ளி";
            if ("Silver".equals(raw)) return "வெள்ளி";
        }
        if ("grain".equals(field)) {
            if ("Wheat".equals(raw)) return "கோதுமை";
            if ("Rice".equals(raw)) return "அரிசி";
            if ("Toor daal".equals(raw)) return "துவரம் பருப்பு";
            if ("Moong daal".equals(raw)) return "பாசிப்பருப்பு";
            if ("Chick peas".equals(raw)) return "கொண்டைக்கடலை";
            if ("Whitish grain".equals(raw)) return "வெள்ளைத் தானியம்";
            if ("Sesame seeds".equals(raw)) return "எள்";
            if ("Black gram daal".equals(raw)) return "உளுந்து";
        }
        if ("goodDeed".equals(field)) {
            if (raw.startsWith("Temple service")) return "கோயில் சேவை / கோயிலுக்குத் தானம்";
            if (raw.startsWith("Music institute")) return "இசைக் கல்வி நிலையத்திற்கு உதவி";
            if (raw.startsWith("Physical exercise")) return "உடற்பயிற்சி / பள்ளி உடற்பயிற்சிக் கூடத்திற்கு உதவி";
            if (raw.startsWith("Support scholars")) return "அறிஞர்களுக்கு ஆதரவு / அறிஞரின் ஆசி பெறுதல்";
            if (raw.startsWith("Respect/support")) return "அறிஞர் அல்லது குருவை மதித்து ஆதரித்தல்";
            if (raw.startsWith("Read poetry")) return "கவிதை வாசித்தல் / கவிஞருக்கு உதவி";
            if (raw.startsWith("Physical labour")) return "உழைப்புப் பணி / தொழிலாளர்களுக்கு உதவி";
            if (raw.startsWith("Support research")) return "ஆராய்ச்சிக்கு ஆதரவு / புனித யாத்திரை";
            if (raw.equals("Meditation")) return "தியானம்";
        }
        if ("deity".equals(field)) {
            if (raw.startsWith("Shiva / Rama")) return "சிவன் / ராமர்";
            if (raw.startsWith("Gauri /")) return "கௌரி / லலிதா / சரஸ்வதி / கிருஷ்ணர்";
            if (raw.startsWith("Hanuman /")) return "ஆஞ்சநேயர் / ருத்ரர் / கார்த்திகேயர் / நரசிம்மர்";
            if (raw.startsWith("Vishnu /")) return "விஷ்ணு / நாராயணர் / புத்தர்";
            if (raw.startsWith("Hayagreeva /")) return "ஹயக்ரீவர் / விஷ்ணு / பரமேஸ்வரர் / தத்தாத்ரேயர் / குரு";
            if (raw.startsWith("Lakshmi /")) return "லட்சுமி / பார்வதி";
            if (raw.startsWith("Durga /")) return "துர்க்கை / நரசிம்மர்";
            if ("Ganesha".equals(raw)) return "விநாயகர்";
            if (raw.startsWith("Vishnu / Brahma")) return "விஷ்ணு / பிரம்மா";
        }
        return raw;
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
        String displayName = name == null ? "" : name;
        if (!pdfLayout && ("chart".equals(activeCategoryKey) || "additional".equals(activeCategoryKey))) {
            displayName = displayName.replaceFirst("^\\s*\\d{1,2}\\.\\s*", "");
        }
        LinearLayout card = NativeUi.addSectionCard(renderTarget, context, displayName);
        card.setBackground(boxBackground(0xFFFFFCF5, 0xFFD5BC93, 12));
        card.setPadding(NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 9),
                NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 10));
        View sectionHeading = card.getChildAt(0);
        if (sectionHeading instanceof TextView) {
            styleHeadingBox((TextView) sectionHeading, 2);
        }
        if (captureSections) capturedSections.add(new ReportSection(displayName, card));
        return card;
    }

    private void heading(String value) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(17);
        view.setTypeface(android.graphics.Typeface.create("serif", android.graphics.Typeface.BOLD));
        view.setTextColor(NativeUi.INK);
        view.setGravity(Gravity.CENTER_VERTICAL);
        view.setPadding(NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 11),
                NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 11));
        styleHeadingBox(view, 1);
        renderTarget.addView(view, matchWrap());
    }

    private void addSubTitle(LinearLayout parent, String value) {
        TextView view = new TextView(context);
        view.setText(value);
        NativeUi.styleLabel(view);
        view.setTag("SMV_ADV_SUBTITLE");
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        view.setPadding(NativeUi.dpValue(context, 9), NativeUi.dpValue(context, 8),
                NativeUi.dpValue(context, 9), NativeUi.dpValue(context, 8));
        view.setBackground(boxBackground(0xFFFFF8E9, 0xFFE1CFAE, 8));
        parent.addView(view, matchWrap());
    }

    private GradientDrawable boxBackground(int fill, int stroke, int radiusDp) {
        GradientDrawable background = new GradientDrawable();
        background.setColor(fill);
        background.setCornerRadius(NativeUi.dpValue(context, radiusDp));
        background.setStroke(NativeUi.dpValue(context, 1), stroke);
        return background;
    }

    private void styleHeadingBox(TextView view, int level) {
        int fill = level == 1 ? 0xFFFFF5E4 : 0xFFFFFBF2;
        int stroke = level == 1 ? 0xFFB58B54 : 0xFFD8C4A3;
        view.setBackground(boxBackground(fill, stroke, level == 1 ? 10 : 8));
        view.setPadding(NativeUi.dpValue(context, level == 1 ? 12 : 9),
                NativeUi.dpValue(context, level == 1 ? 10 : 8),
                NativeUi.dpValue(context, level == 1 ? 12 : 9),
                NativeUi.dpValue(context, level == 1 ? 10 : 8));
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

    /** PR #865 section look: maroon heading, gold underline, unframed report spacing. */
    private void addNavigationSection(LinearLayout parent, String headingText,
                                      String detail, Runnable action) {
        LinearLayout item = NativeUi.addSectionCard(parent, context, headingText);
        item.setBackground(boxBackground(0xFFFFFCF5, 0xFFD5BC93, 12));
        item.setPadding(NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 9),
                NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 10));
        if (item.getChildAt(0) instanceof TextView) {
            styleHeadingBox((TextView) item.getChildAt(0), 2);
        }
        if (detail != null && !detail.trim().isEmpty()) {
            TextView detailView = new TextView(context);
            detailView.setText(detail);
            detailView.setTextColor(NativeUi.MUTED);
            detailView.setTextSize(12);
            detailView.setGravity(Gravity.CENTER_HORIZONTAL);
            detailView.setPadding(0, 0, 0, NativeUi.dpValue(context, 5));
            item.addView(detailView, matchWrap());
        }
        item.setClickable(true);
        item.setFocusable(true);
        item.setOnClickListener(v -> action.run());
    }

    /** PR #865 subheading typography, made tappable for the third layer. */
    private void addClickableSubHeading(LinearLayout parent, String value, Runnable action) {
        TextView view = new TextView(context);
        view.setText(value);
        NativeUi.styleLabel(view);
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        view.setPadding(NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 9),
                NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 9));
        view.setBackground(boxBackground(0xFFFFF8E9, 0xFFE1CFAE, 8));
        view.setClickable(true);
        view.setFocusable(true);
        view.setOnClickListener(v -> action.run());
        parent.addView(view, matchWrap());
    }

    private String categoryTamil(String key) {
        if ("chart".equals(key)) return "I. ஜாதகப் பகுப்பாய்வு";
        if ("dasa".equals(key)) return "II. தசா பகுப்பாய்வு";
        if ("tajaka".equals(key)) return "III. தாஜகப் பகுப்பாய்வு";
        if ("additional".equals(key)) return "V. பரிகாரம், எண் கணிதம் & வழிபாட்டு குறிப்புகள்";
        return "IV. கோச்சாரப் பகுப்பாய்வு";
    }

    private String categoryEnglish(String key) {
        if ("chart".equals(key)) return "I. Chart Analysis";
        if ("dasa".equals(key)) return "II. Dasa Analysis";
        if ("tajaka".equals(key)) return "III. Tajaka Analysis";
        if ("additional".equals(key)) return "V. Remedies, Numerology & Worship References";
        return "IV. Transit Analysis";
    }

    private String value(JSONObject item, String field) {
        if (item == null) return "—";
        String raw = item.optString(field, "—");
        return isHoroscopeWordField(field) ? HoroscopeText.word(raw, en) : raw;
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
        String raw = String.valueOf(value);
        return HoroscopeText.word(raw, en);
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
