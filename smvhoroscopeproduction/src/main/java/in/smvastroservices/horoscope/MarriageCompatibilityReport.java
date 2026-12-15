package in.smvastroservices.horoscope;

import android.content.Context;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TableLayout;
import android.widget.TableRow;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.List;

/**
 * Native, evidence-led Bride/Groom compatibility report.
 *
 * The report consumes the two completed native calculation payloads. It does
 * not recalculate planetary positions or infer missing astrology values.
 */
final class MarriageCompatibilityReport {
    private static final String[] SIGNS_EN = {
            "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
            "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"
    };
    private static final String[] SIGNS_TA = {
            "மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
            "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"
    };
    private static final String[] PORUTHAM_EN = {
            "Dina", "Gana", "Mahendra", "Sthree Deergha", "Yoni",
            "Rasi", "Rasi Athipathi", "Vasya", "Rajju", "Vedha"
    };
    private static final String[] PORUTHAM_TA = {
            "தினம்", "கணம்", "மகேந்திரம்", "ஸ்திரீ தீர்க்கம்", "யோனி",
            "ராசி", "ராசி அதிபதி", "வசியம்", "ரஜ்ஜு", "வேதை"
    };
    private static final String[] GANA = {
            "D","M","R","M","D","M","D","D","R","R","M","M","D","R","D","R","D","R","R","M","M","D","R","R","M","M","D"
    };
    private static final String[] NADI = {
            "Adi","Madhya","Antya","Antya","Madhya","Adi","Adi","Madhya","Antya","Antya","Madhya","Adi","Adi","Madhya","Antya","Antya","Madhya","Adi","Adi","Madhya","Antya","Antya","Madhya","Adi","Adi","Madhya","Antya"
    };
    private static final String[] RAJJU = {
            "P","O","N","K","S","K","N","O","P","P","O","N","K","S","K","N","O","P","P","O","N","K","S","K","N","O","P"
    };
    private static final String[] RAJJU_DIRECTION = {
            "A","A","A","A","S","V","V","V","V","A","A","A","A","S","V","V","V","V","A","A","A","A","S","V","V","V","V"
    };
    private static final String[] YONI_EN = {
            "Horse","Elephant","Sheep","Serpent","Serpent","Dog","Cat","Sheep","Cat","Rat","Rat","Cow","Buffalo","Tiger","Buffalo","Tiger","Deer","Deer","Dog","Monkey","Mongoose","Monkey","Lion","Horse","Lion","Cow","Elephant"
    };
    private static final String[] YONI_TA = {
            "குதிரை","யானை","ஆடு","பாம்பு","பாம்பு","நாய்","பூனை","ஆடு","பூனை","எலி","எலி","பசு","எருமை","புலி","எருமை","புலி","மான்","மான்","நாய்","குரங்கு","கீரி","குரங்கு","சிங்கம்","குதிரை","சிங்கம்","பசு","யானை"
    };
    private static final Set<String> YONI_ENEMIES = new HashSet<>(Arrays.asList(
            "Buffalo|Horse", "Elephant|Lion", "Monkey|Sheep", "Dog|Sheep",
            "Mongoose|Serpent", "Cat|Rat", "Cow|Tiger", "Deer|Dog"));
    private static final Set<String> VEDHA_PAIRS = new HashSet<>(Arrays.asList(
            "0-17","1-16","2-15","3-14","4-13","4-22","13-22",
            "5-21","6-20","7-19","8-18","9-26","10-25","11-24","12-23"));
    private static final int[][] VASYA = {
            {4,7},{3,6},{5},{7,8},{6},{2,11},{9},{3,5},{11},{10,0},{0},{9}
    };
    private static final String[] SIGN_LORDS = {
            "செவ்வாய்","சுக்கிரன்","புதன்","சந்திரன்","சூரியன்","புதன்",
            "சுக்கிரன்","செவ்வாய்","குரு","சனி","சனி","குரு"
    };
    private static final String[] FRIENDS_SUN = {"சந்திரன்","செவ்வாய்","குரு"};
    private static final String[] FRIENDS_MOON = {"சூரியன்","புதன்"};
    private static final String[] FRIENDS_MARS = {"சூரியன்","சந்திரன்","குரு"};
    private static final String[] FRIENDS_MERCURY = {"சூரியன்","சுக்கிரன்"};
    private static final String[] FRIENDS_JUPITER = {"சூரியன்","சந்திரன்","செவ்வாய்"};
    private static final String[] FRIENDS_VENUS = {"புதன்","சனி"};
    private static final String[] FRIENDS_SATURN = {"புதன்","சுக்கிரன்"};

    private final Context context;
    private final LinearLayout host;
    private boolean en;
    private boolean pdfLayout;
    private HoroscopeChartView.Style chartStyle;

    MarriageCompatibilityReport(Context context, LinearLayout host) {
        this.context = context;
        this.host = host;
    }

    void render(JSONObject bundle, boolean english, boolean prediction,
                 HoroscopeChartView.Style style, boolean pdf) {
        en = english;
        pdfLayout = pdf;
        chartStyle = style == null ? HoroscopeChartView.Style.SOUTH : style;
        host.removeAllViews();
        JSONObject bride = bundle == null ? null : bundle.optJSONObject("bride");
        JSONObject groom = bundle == null ? null : bundle.optJSONObject("groom");
        if (bride == null || groom == null
                || bride.optJSONObject("chart") == null || groom.optJSONObject("chart") == null) {
            unavailable(title("இருவரின் முழுமையான கணக்கீட்டுத் தரவும் கிடைக்கவில்லை.",
                    "Both completed native chart results are required."));
            return;
        }

        NativeUi.addCreamTitleBox(host, context,
                prediction ? "முழுமையான திருமண வாழ்க்கைப் பலன்கள்" : "முழுமையான திருமணப் பொருத்த ஆய்வு",
                prediction ? "Complete Marriage Life Predictions" : "Complete Marriage Compatibility");
        note(host, title(
                "பெண் மற்றும் ஆண் ஜாதகங்கள் தனித்தனியாக கணக்கிடப்பட்டு, கீழே ஒரே அறிக்கையில் ஒப்பிடப்பட்டுள்ளன.",
                "Bride and groom are calculated independently; their source data is compared in this report."));
        birthDetails(bundle);
        basicCharts(bride, groom);
        poruthamStatus(bundle);

        if (prediction) {
            advancedAnalysis(bundle);
            combinedOutlook(bundle);
            predictionCategories(bundle);
        } else if (bundle.optBoolean("advanced", false)) {
            advancedAnalysis(bundle);
        }
        finalLimitations(bundle);
    }

    private void birthDetails(JSONObject bundle) {
        LinearLayout card = section(title("பிறப்பு விவரங்கள்", "Birth Details"));
        personDetails(card, bundle.optJSONObject("brideInput"),
                bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        personDetails(card, bundle.optJSONObject("groomInput"),
                bundle.optJSONObject("groom"), title("ஆண்", "Groom"));
    }

    private void personDetails(LinearLayout card, JSONObject input, JSONObject result, String who) {
        JSONObject source = input == null ? new JSONObject() : input;
        JSONObject chart = result == null ? new JSONObject() : result.optJSONObject("chart");
        addSubTitle(card, who);
        addKeyValue(card, title("பெயர்", "Name"), source.optString("name", "—"));
        addKeyValue(card, title("பிறந்த தேதி / நேரம்", "Birth Date / Time"),
                source.optString("date", "—") + " · " + source.optString("time", "—"));
        addKeyValue(card, title("பிறந்த இடம்", "Birth Place"), source.optString("birthPlace", source.optString("place", "—")));
        addKeyValue(card, "IANA Timezone", source.optString("timezone", "—"));
        if (source.has("utcOffsetMinutes")) {
            int offset = source.optInt("utcOffsetMinutes", 0);
            String sign = offset < 0 ? "-" : "+";
            int absolute = Math.abs(offset);
            addKeyValue(card, "UTC Offset", "UTC" + sign
                    + String.format(java.util.Locale.US, "%02d:%02d", absolute / 60, absolute % 60));
        }
        JSONObject utc = result == null ? null : result.optJSONObject("utcContext");
        if (utc != null) addKeyValue(card, "UTC", utc.optString("utcDateTime", "—")
                + " · " + utc.optString("utcOffsetLabel", "—"));
        if (chart != null) {
            addKeyValue(card, title("லக்னம்", "Ascendant"), signFromLongitude(
                    chart.optJSONObject("lagna") == null ? Double.NaN
                            : chart.optJSONObject("lagna").optDouble("longitude", Double.NaN)));
            addKeyValue(card, title("ஜென்ம ராசி", "Janma Rasi"), chart.optString("moonRasi", "—"));
        }
    }

    private void basicCharts(JSONObject bride, JSONObject groom) {
        heading(title("அடிப்படை இரட்டை ஜாதக ஆய்வு", "Basic Dual Horoscope Analysis"));
        renderD1D9(bride, title("பெண் ஜாதகம்", "Bride's Horoscope"));
        renderD1D9(groom, title("ஆண் ஜாதகம்", "Groom's Horoscope"));
        LinearLayout card = section(title("பிறப்புக் கிரக நிலைகள் — ஒப்பீடு", "Natal Planetary Positions — Comparison"));
        planetTable(card, bride.optJSONObject("chart"), title("பெண்", "Bride"));
        planetTable(card, groom.optJSONObject("chart"), title("ஆண்", "Groom"));
    }

    private void renderD1D9(JSONObject result, String who) {
        JSONObject chart = result.optJSONObject("chart");
        JSONObject advanced = result.optJSONObject("advanced");
        addSubHeading(who);
        addChart(chart, chart == null ? null : chart.optJSONArray("planets"),
                chart == null ? null : chart.optJSONObject("lagna"),
                title("D1 ராசிக் கட்டம்", "D1 Rasi Chart"));
        JSONObject d9 = findVarga(advanced, 9);
        if (d9 != null) {
            addChart(d9, d9.optJSONArray("planets"), d9.optJSONObject("lagna"),
                    title("D9 நவாம்சக் கட்டம்", "D9 Navamsa Chart"));
            vargaPlanetTable(host, d9, title("D9 கிரக நிலைகள்", "D9 Planetary Positions"));
        } else {
            note(host, title("D9 நவாம்சத் தரவு இந்தக் கணக்கீட்டில் கிடைக்கவில்லை.",
                    "D9 Navamsa data is absent from this calculation payload."));
        }
    }

    private void addChart(JSONObject chart, JSONArray planets, JSONObject lagna, String caption) {
        if (chart == null || planets == null) return;
        int lagnaSign = signIndex(lagna);
        @SuppressWarnings("unchecked")
        List<String>[] bySign = new List[12];
        for (int i = 0; i < bySign.length; i++) bySign[i] = new ArrayList<>();
        for (int i = 0; i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            if (p == null) continue;
            int sign = signIndex(p);
            if (sign < 0 || sign > 11) continue;
            String name = HoroscopeText.word(p.optString("planet", p.optString("name", "")), en);
            String degree = p.optString("degree", "");
            bySign[sign].add(name + (degree.isEmpty() ? "" : " " + degree));
        }
        TextView label = text(caption, 14, true);
        label.setGravity(Gravity.CENTER_HORIZONTAL);
        host.addView(label, matchWrap());
        HoroscopeChartView view = new HoroscopeChartView(context);
        view.setChart(chartStyle, lagnaSign, caption, en, bySign);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(10);
        host.addView(view, lp);
    }

    private void poruthamStatus(JSONObject bundle) {
        LinearLayout card = section(title("நட்சத்திரப் பத்து பொருத்தங்கள்", "Ten Nakshatra Porutham"));
        JSONObject brideResult = bundle == null ? null : bundle.optJSONObject("bride");
        JSONObject groomResult = bundle == null ? null : bundle.optJSONObject("groom");
        JSONObject brideChart = brideResult == null ? null : brideResult.optJSONObject("chart");
        JSONObject groomChart = groomResult == null ? null : groomResult.optJSONObject("chart");
        JSONObject brideMoon = moonPlanet(brideChart);
        JSONObject groomMoon = moonPlanet(groomChart);
        double bLon = brideMoon == null ? Double.NaN : brideMoon.optDouble("longitude", Double.NaN);
        double gLon = groomMoon == null ? Double.NaN : groomMoon.optDouble("longitude", Double.NaN);
        if (!Double.isFinite(bLon) || !Double.isFinite(gLon)) {
            unavailableInside(card, title(
                    "பெண் அல்லது ஆண் ஜாதகத்தில் சந்திர ஸ்புடம் இல்லை. பத்து பொருத்தங்களும் கணக்கிடப்படவில்லை.",
                    "Bride or groom Moon longitude is unavailable. The ten Porutham calculations were not produced."));
            return;
        }

        int bi = Math.min(26, (int) Math.floor(normalizeLongitude(bLon) / (360.0 / 27.0)));
        int gi = Math.min(26, (int) Math.floor(normalizeLongitude(gLon) / (360.0 / 27.0)));
        int distance = ((gi - bi + 27) % 27) + 1;
        int brideRasi = signIndex(brideMoon);
        int groomRasi = signIndex(groomMoon);
        if (brideRasi < 0 || groomRasi < 0) {
            unavailableInside(card, title(
                    "இருவரின் ஜென்ம ராசி உறுதியாகக் கிடைக்கவில்லை. பத்து பொருத்தங்கள் கணக்கிடப்படவில்லை.",
                    "Both Janma Rasi values could not be established. Porutham was not calculated."));
            return;
        }

        int rasiDistance = ((groomRasi - brideRasi + 12) % 12) + 1;
        String vedhaKey = pairKey(bi, gi);
        boolean sameRajju = RAJJU[bi].equals(RAJJU[gi]);
        boolean rajjuOpposite = sameRajju
                && !RAJJU_DIRECTION[bi].equals(RAJJU_DIRECTION[gi])
                && !"S".equals(RAJJU_DIRECTION[bi]) && !"S".equals(RAJJU_DIRECTION[gi]);
        boolean rajjuOkay = !sameRajju || rajjuOpposite;
        String brideLord = SIGN_LORDS[brideRasi];
        String groomLord = SIGN_LORDS[groomRasi];
        boolean lordOkay = naturalFriend(brideLord, groomLord) || naturalFriend(groomLord, brideLord);
        String yoniPair = pairKey(YONI_EN[bi], YONI_EN[gi]);

        boolean[] results = {
                contains(new int[]{0,2,4,6,8}, distance % 9),
                GANA[bi].equals(GANA[gi]) || ("D".equals(GANA[bi]) && "M".equals(GANA[gi]))
                        || ("D".equals(GANA[gi]) && "M".equals(GANA[bi])),
                contains(new int[]{4,7,10,13,16,19,22,25}, distance),
                distance >= 13,
                !YONI_ENEMIES.contains(yoniPair),
                rasiDistance != 2 && rasiDistance != 6 && rasiDistance != 8 && rasiDistance != 12,
                lordOkay,
                contains(VASYA[brideRasi], groomRasi) || contains(VASYA[groomRasi], brideRasi),
                rajjuOkay,
                !VEDHA_PAIRS.contains(vedhaKey)
        };

        String[] evidences = {
                title("நட்சத்திர இடைவெளி", "Star distance") + " " + distance
                        + " · " + title("மீதி", "remainder") + " " + (distance % 9),
                ganaName(GANA[bi]) + " / " + ganaName(GANA[gi]),
                title("பெண் முதல் ஆண் வரை", "Bride-to-groom count") + " " + distance,
                title("பெண் முதல் ஆண் வரை", "Bride-to-groom count") + " " + distance
                        + " · " + title("தேவையானது 13", "threshold 13"),
                yoniName(bi) + " / " + yoniName(gi),
                HoroscopeText.rasi(brideRasi, en) + " / " + HoroscopeText.rasi(groomRasi, en)
                        + " · " + title("இடைவெளி", "distance") + " " + rasiDistance,
                HoroscopeText.word(brideLord, en) + " / " + HoroscopeText.word(groomLord, en),
                HoroscopeText.rasi(brideRasi, en) + " / " + HoroscopeText.rasi(groomRasi, en),
                rajjuName(RAJJU[bi]) + " / " + rajjuName(RAJJU[gi])
                        + (rajjuOpposite ? " · " + title("ஆரோகண/அவரோகண விதிவிலக்கு", "Aroha/Avaroha exception") : ""),
                HoroscopeText.word(HoroscopeText.NAK_TA[bi], en) + " / "
                        + HoroscopeText.word(HoroscopeText.NAK_TA[gi], en)
        };

        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("பொருத்தம்", "Porutham"),
                title("முடிவு", "Result"), title("கணக்கீட்டு ஆதாரம்", "Calculation Evidence")});
        int score = 0;
        for (int i = 0; i < PORUTHAM_EN.length; i++) {
            if (results[i]) score++;
            rows.add(new String[]{
                    en ? PORUTHAM_EN[i] : PORUTHAM_TA[i],
                    results[i] ? title("பொருந்துகிறது", "Matches") : title("பொருந்தவில்லை", "Does not match"),
                    evidences[i]
            });
        }
        addTable(card, rows);
        TextView scoreView = text(title("மொத்தப் பொருத்தம்", "Total Porutham")
                + " : " + score + " / 10", 15, true);
        scoreView.setGravity(Gravity.CENTER_HORIZONTAL);
        card.addView(scoreView, matchWrap());

        boolean nadiOkay = !NADI[bi].equals(NADI[gi]);
        addSubTitle(card, title("நாடி பொருத்தம் (தனி துணைக் குறிப்பு)", "Nadi Porutham (separate supplementary check)"));
        addKeyValue(card, title("நாடி நிலை", "Nadi Result"),
                (nadiOkay ? title("பொருந்துகிறது", "Matches") : title("பொருந்தவில்லை", "Does not match"))
                        + " · " + nadiName(NADI[bi]) + " / " + nadiName(NADI[gi]));
        if (sameRajju && !rajjuOpposite) {
            note(card, title("ரஜ்ஜு ஒரே பிரிவில் உள்ளது; இந்த விதித் தொகுப்பில் ஆரோகண/அவரோகண விதிவிலக்கு இல்லை.",
                    "Both stars share the same Rajju group; the Aroha/Avaroha exception does not apply under this rule set."));
        }
        if (VEDHA_PAIRS.contains(vedhaKey)) {
            note(card, title("வேதை நட்சத்திர இணைவு கண்டறியப்பட்டது.",
                    "A Vedha Nakshatra pair was identified."));
        }
        note(card, title(
                "இந்தப் பத்து பொருத்தங்கள் SMV ASTRO website-ல் உள்ள அதே நட்சத்திர விதித் தொகுப்பைப் பயன்படுத்துகின்றன. மதிப்பெண் மட்டும் திருமண முடிவுக்கான ஆதாரம் அல்ல.",
                "These ten checks reuse the same Nakshatra rule set as the SMV ASTRO website. The score alone is not a basis for a marriage decision."));
    }

    private JSONObject moonPlanet(JSONObject chart) {
        JSONArray planets = chart == null ? null : chart.optJSONArray("planets");
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            if (p == null) continue;
            String name = p.optString("name", p.optString("planet", ""));
            if (HoroscopeText.planetIndex(name) == 1) return p;
        }
        return null;
    }

    private static double normalizeLongitude(double value) {
        return ((value % 360.0) + 360.0) % 360.0;
    }

    private static String pairKey(int a, int b) {
        return Math.min(a, b) + "-" + Math.max(a, b);
    }

    private static String pairKey(String a, String b) {
        return a.compareTo(b) <= 0 ? a + "|" + b : b + "|" + a;
    }

    private static boolean contains(int[] values, int wanted) {
        for (int value : values) if (value == wanted) return true;
        return false;
    }

    private static boolean naturalFriend(String a, String b) {
        if (a == null || b == null) return false;
        if (a.equals(b)) return true;
        String[] friends;
        switch (a) {
            case "சூரியன்": friends = FRIENDS_SUN; break;
            case "சந்திரன்": friends = FRIENDS_MOON; break;
            case "செவ்வாய்": friends = FRIENDS_MARS; break;
            case "புதன்": friends = FRIENDS_MERCURY; break;
            case "குரு": friends = FRIENDS_JUPITER; break;
            case "சுக்கிரன்": friends = FRIENDS_VENUS; break;
            case "சனி": friends = FRIENDS_SATURN; break;
            default: return false;
        }
        for (String friend : friends) if (friend.equals(b)) return true;
        return false;
    }

    private String ganaName(String raw) {
        if ("D".equals(raw)) return title("Deva", "தேவ");
        if ("M".equals(raw)) return title("Manushya", "மனுஷ்ய");
        return title("Rakshasa", "ராக்ஷச");
    }

    private String yoniName(int index) { return en ? YONI_EN[index] : YONI_TA[index]; }

    private String rajjuName(String code) {
        String[] names = {"P", "O", "N", "K", "S"};
        String[] tamil = {"பாதம்", "ஊரு", "நாபி", "கண்டம்", "சிரசு"};
        String[] english = {"Pada", "Ooru", "Nabhi", "Kanta", "Siro"};
        for (int i = 0; i < names.length; i++) if (names[i].equals(code)) return en ? english[i] : tamil[i];
        return code;
    }

    private String nadiName(String raw) {
        if ("Adi".equals(raw)) return title("Adi", "ஆதி");
        if ("Madhya".equals(raw)) return title("Madhya", "மத்திய");
        return title("Antya", "அந்த்ய");
    }

    private void advancedAnalysis(JSONObject bundle) {
        heading(title("மேம்பட்ட இரட்டை ஜாதக ஒப்பீடு", "Advanced Comparative Chart Analysis"));

        LinearLayout card = section(title("1. திருமண அடிப்படை ஜாதக ஆய்வு", "1. Marriage Chart Foundation"));
        seventhHouseComparison(card, bundle.optJSONObject("bride"), bundle.optJSONObject("groom"));
        marriageKarakaEvidence(card, bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        marriageKarakaEvidence(card, bundle.optJSONObject("groom"), title("ஆண்", "Groom"));
        specialLagnaEvidence(card, bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        specialLagnaEvidence(card, bundle.optJSONObject("groom"), title("ஆண்", "Groom"));
        jaiminiEvidence(card, bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        jaiminiEvidence(card, bundle.optJSONObject("groom"), title("ஆண்", "Groom"));

        card = section(title("2. கிரக & பாவ பல ஒப்பீடு", "2. Comparative Planetary & Bhava Strength"));
        strengthEvidence(card, bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        strengthEvidence(card, bundle.optJSONObject("groom"), title("ஆண்", "Groom"));

        card = section(title("3. அஷ்டகவர்க்க ஒப்பீடு", "3. Comparative Ashtakavarga"));
        ashtakavargaEvidence(card, bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        ashtakavargaEvidence(card, bundle.optJSONObject("groom"), title("ஆண்", "Groom"));

        card = section(title("4. வர்க்கக் கட்ட ஒப்பீடு", "4. Divisional Chart Compatibility"));
        for (int d : new int[]{2, 4, 7, 9, 10, 12}) {
            vargaEvidence(card, bundle.optJSONObject("bride"), d, title("பெண்", "Bride"));
            vargaEvidence(card, bundle.optJSONObject("groom"), d, title("ஆண்", "Groom"));
        }

        card = section(title("5. அவஸ்தைகள், கிரக உறவுகள் & பார்வைகள்",
                "5. Avasthas, Planetary Relationships & Aspects"));
        relationEvidence(card, bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        relationEvidence(card, bundle.optJSONObject("groom"), title("ஆண்", "Groom"));

        card = section(title("6. தோஷங்கள் & தோஷ விலக்கு ஆய்வு", "6. Dosha & Cancellation Analysis"));
        doshaEvidence(card, bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        doshaEvidence(card, bundle.optJSONObject("groom"), title("ஆண்", "Groom"));

        card = section(title("7. திருமண வாழ்க்கை ஒத்திசைவு", "7. Marital Life Compatibility"));
        houseEvidence(card, bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        houseEvidence(card, bundle.optJSONObject("groom"), title("ஆண்", "Groom"));

        card = section(title("8. தசா ஒத்திசைவு", "8. Dasha Synchronisation"));
        dashaEvidence(card, bundle.optJSONObject("bride"), title("பெண்", "Bride"));
        dashaEvidence(card, bundle.optJSONObject("groom"), title("ஆண்", "Groom"));

        card = section(title("9. கோச்சார ஒத்திசைவு", "9. Transit Synchronisation"));
        transitEvidence(card, bundle.optJSONObject("brideTransit"), bundle.optJSONObject("brideGochara"),
                title("பெண்", "Bride"));
        transitEvidence(card, bundle.optJSONObject("groomTransit"), bundle.optJSONObject("groomGochara"),
                title("ஆண்", "Groom"));
    }

    private void seventhHouseComparison(LinearLayout card, JSONObject bride, JSONObject groom) {
        addSubTitle(card, title("ஏழாம் பாவம் — D1 / D9 ஆதாரம்", "Seventh House — D1 / D9 Evidence"));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("ஜாதகம்", "Chart"), title("நபர்", "Person"),
                title("ஏழாம் ராசி", "7th Sign"), title("ஏழாம் அதிபதி", "7th Lord"),
                title("அதிபதியின் நிலை", "7th Lord Position"),
                title("அங்குள்ள கிரகங்கள்", "Planets in 7th Sign")});
        addSeventhRow(rows, bride, title("பெண்", "Bride"), false);
        addSeventhRow(rows, groom, title("ஆண்", "Groom"), false);
        addSeventhRow(rows, bride, title("பெண்", "Bride"), true);
        addSeventhRow(rows, groom, title("ஆண்", "Groom"), true);
        addTable(card, rows);
    }

    private void addSeventhRow(List<String[]> rows, JSONObject result, String person, boolean navamsa) {
        JSONObject chart = result == null ? null : result.optJSONObject("chart");
        JSONObject source = chart;
        if (navamsa) source = findVarga(result == null ? null : result.optJSONObject("advanced"), 9);
        if (source == null) return;
        JSONObject lagna = source.optJSONObject("lagna");
        int asc = signIndex(lagna);
        int seventh = asc < 0 ? -1 : (asc + 6) % 12;
        String sign = seventh < 0 ? "—" : (en ? SIGNS_EN[seventh] : SIGNS_TA[seventh]);
        String seventhLord = signLord(seventh);
        JSONArray planets = source.optJSONArray("planets");
        JSONObject lordPlanet = findPlanet(planets, seventhLord);
        String lordPosition = lordPlanet == null ? "—"
                : HoroscopeText.word(lordPlanet.optString("rasi", ""), en) + " · "
                    + lordPlanet.optString("degree", "—");
        List<String> occupants = new ArrayList<>();
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            if (p != null && signIndex(p) == seventh) occupants.add(HoroscopeText.word(p.optString("planet", p.optString("name", "—")), en));
        }
        rows.add(new String[]{navamsa ? "D9" : "D1", person, sign,
                HoroscopeText.word(seventhLord, en), lordPosition,
                occupants.isEmpty() ? title("கிரகங்கள் இல்லை", "No planets") : join(occupants)});
    }

    private void specialLagnaEvidence(LinearLayout card, JSONObject result, String person) {
        JSONObject advanced = result == null ? null : result.optJSONObject("advanced");
        JSONObject v5 = advanced == null ? null : advanced.optJSONObject("v5");
        JSONObject phase1 = v5 == null ? null : v5.optJSONObject("phase1");
        JSONObject special = phase1 == null ? null : phase1.optJSONObject("specialLagnas");
        JSONArray items = special == null ? null : special.optJSONArray("items");
        if (items == null || items.length() == 0) {
            unavailableInside(card, person + " — " + title("சிறப்பு லக்னத் தரவு இல்லை.", "special-lagna data unavailable."));
            return;
        }
        addSubTitle(card, person + " · " + title("சிறப்பு லக்னங்கள்", "Special Lagnas"));
        addObjectTable(card, items, new String[]{"name", "rasi", "degree", "nakshatra", "pada", "purpose"},
                new String[]{title("லக்னம்", "Lagna"), title("ராசி", "Sign"), title("பாகை", "Degree"),
                        title("நட்சத்திரம்", "Nakshatra"), title("பாதம்", "Pada"), title("குறிப்பு", "Reference")});
    }

    private void marriageKarakaEvidence(LinearLayout card, JSONObject result, String person) {
        JSONObject chart = result == null ? null : result.optJSONObject("chart");
        JSONArray planets = chart == null ? null : chart.optJSONArray("planets");
        JSONObject venus = findPlanet(planets, "சுக்கிரன்");
        JSONObject jupiter = findPlanet(planets, "குரு");
        JSONObject d9 = findVarga(result == null ? null : result.optJSONObject("advanced"), 9);
        JSONArray d9Planets = d9 == null ? null : d9.optJSONArray("planets");
        JSONObject venusD9 = findPlanet(d9Planets, "சுக்கிரன்");
        JSONObject jupiterD9 = findPlanet(d9Planets, "குரு");
        addSubTitle(card, person + " · " + title("திருமணக் காரகர்கள் — சுக்கிரன் & குரு",
                "Marriage Karakas — Venus & Jupiter"));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("கிரகம்", "Planet"), title("D1 ராசி", "D1 Sign"),
                title("D1 பாகை", "D1 Degree"), title("D9 ராசி", "D9 Sign"),
                title("D9 பாகை", "D9 Degree")});
        rows.add(karakaRow("சுக்கிரன்", venus, venusD9));
        rows.add(karakaRow("குரு", jupiter, jupiterD9));
        addTable(card, rows);
    }

    private String[] karakaRow(String name, JSONObject natal, JSONObject navamsa) {
        return new String[]{
                HoroscopeText.word(name, en),
                natal == null ? "—" : display(natal, "rasi"),
                natal == null ? "—" : display(natal, "degree"),
                navamsa == null ? "—" : display(navamsa, "rasi"),
                navamsa == null ? "—" : display(navamsa, "degree")
        };
    }

    private void jaiminiEvidence(LinearLayout card, JSONObject result, String person) {
        JSONObject advanced = result == null ? null : result.optJSONObject("advanced");
        JSONObject phase2 = advanced == null ? null : advanced.optJSONObject("phase2");
        if (phase2 == null) return;
        addSubTitle(card, person + " · " + title("ஜைமினி சர காரகங்கள் & காரகாம்சம்",
                "Jaimini Chara Karakas & Karakamsha"));
        addObjectTable(card, phase2.optJSONArray("charaKarakas"),
                new String[]{"karaka", "planet", "rasi", "degreeInSignDms"},
                new String[]{title("காரகம்", "Karaka"), title("கிரகம்", "Planet"),
                        title("ராசி", "Sign"), title("பாகை", "Degree")});
        if (phase2.has("karakamsha")) {
            addKeyValue(card, title("காரகாம்சம்", "Karakamsha"),
                    HoroscopeText.word(phase2.optString("karakamsha", "—"), en));
        }
    }

    private void strengthEvidence(LinearLayout card, JSONObject result, String person) {
        JSONObject chart = result == null ? null : result.optJSONObject("chart");
        JSONArray planets = chart == null ? null : chart.optJSONArray("planets");
        addSubTitle(card, person + " · " + title("ஷட்பலம்", "Shadbala"));
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("கிரகம்", "Planet"), title("மொத்த விரூபம்", "Total Virupa"), title("ரூபம்", "Rupa"), title("தரம்", "Rank")});
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            JSONObject s = p == null ? null : p.optJSONObject("strength6");
            if (s == null || !s.optBoolean("available", false)) continue;
            rows.add(new String[]{p.optString("name"), s.optString("totalVirupa", "—"),
                    s.optString("totalRupa", "—"), s.optString("rankText", "—")});
        }
        if (rows.size() > 1) addTable(card, rows);
        else unavailableInside(card, title("ஷட்பலத் தரவு கிடைக்கவில்லை.", "Shadbala data unavailable."));
        addSubTitle(card, person + " · " + title("இஷ்ட / கஷ்ட பலம்", "Ishta / Kashta Bala"));
        rows = new ArrayList<>();
        rows.add(new String[]{title("கிரகம்", "Planet"), title("இஷ்டம்", "Ishta"), title("கஷ்டம்", "Kashta")});
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            JSONObject s = p == null ? null : p.optJSONObject("strength6");
            JSONObject ik = s == null ? null : s.optJSONObject("ishtaKashta");
            if (ik != null && ik.optBoolean("available", false)) {
                rows.add(new String[]{p.optString("name"), ik.optString("ishtaPhala", "—"), ik.optString("kashtaPhala", "—")});
            }
        }
        if (rows.size() > 1) addTable(card, rows);
        else unavailableInside(card, title("இஷ்ட / கஷ்ட பலம் கிடைக்கவில்லை.", "Ishta / Kashta values unavailable."));
        JSONObject bhava = chart == null ? null : chart.optJSONObject("bhavaBala");
        JSONArray bhavaRows = bhava == null ? null : bhava.optJSONArray("rows");
        addSubTitle(card, person + " · " + title("பாவ பலம்", "Bhava Bala"));
        addObjectTable(card, bhavaRows, new String[]{"house", "lord", "totalVirupa", "totalRupa"},
                new String[]{title("பாவம்", "House"), title("அதிபதி", "Lord"), "Virupa", "Rupa"});
    }

    private void ashtakavargaEvidence(LinearLayout card, JSONObject result, String person) {
        JSONObject advanced = result == null ? null : result.optJSONObject("advanced");
        JSONObject av = advanced == null ? null : advanced.optJSONObject("ashtakavarga");
        addSubTitle(card, person + " · BAV / SAV");
        JSONArray bav = av == null ? null : av.optJSONArray("bhinna");
        addObjectTable(card, bav, new String[]{"planet", "sign", "total"},
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Sign"), title("மொத்த புள்ளி", "Total Bindus")});
        JSONArray sav = av == null ? null : av.optJSONArray("sarva");
        if (sav != null && sav.length() > 0) {
            List<String[]> rows = new ArrayList<>();
            rows.add(new String[]{title("ராசி", "Sign"), title("SAV புள்ளிகள்", "SAV Bindus")});
            for (int i = 0; i < Math.min(12, sav.length()); i++) {
                rows.add(new String[]{en ? SIGNS_EN[i] : SIGNS_TA[i], String.valueOf(sav.opt(i))});
            }
            addTable(card, rows);
        } else unavailableInside(card, title("SAV தரவு கிடைக்கவில்லை.", "SAV data unavailable."));
        JSONObject v5 = advanced == null ? null : advanced.optJSONObject("v5");
        JSONObject pinda = v5 == null ? null : v5.optJSONObject("sodhyaPinda");
        addObjectTable(card, pinda == null ? null : pinda.optJSONArray("planetPindas"),
                new String[]{"planet", "rasiPinda", "grahaPinda", "sodyaPinda"},
                new String[]{title("கிரகம்", "Planet"), title("ராசி பிண்டம்", "Rasi Pinda"),
                        title("கிரக பிண்டம்", "Graha Pinda"), title("சோத்ய பிண்டம்", "Sodhya Pinda")});
    }

    private void vargaEvidence(LinearLayout card, JSONObject result, int division, String person) {
        JSONObject data = findVarga(result == null ? null : result.optJSONObject("advanced"), division);
        if (data == null) return;
        addSubTitle(card, person + " · D" + division);
        addKeyValue(card, title("வர்க்க லக்னம்", "Varga Ascendant"),
                data.optJSONObject("lagna") == null ? "—" : data.optJSONObject("lagna").optString("rasi", "—"));
        vargaPlanetTable(card, data, title("கிரக நிலைகள்", "Planetary Positions"));
    }

    private void relationEvidence(LinearLayout card, JSONObject result, String person) {
        JSONObject advanced = result == null ? null : result.optJSONObject("advanced");
        if (advanced == null) return;
        addSubTitle(card, person + " · " + title("கிரக அவஸ்தைகள்", "Planetary Avasthas"));
        addObjectTable(card, advanced.optJSONArray("avastha"),
                new String[]{"planet", "rasi", "degree", "balaAvastha", "dignity", "nakshatra", "pada"},
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Sign"), title("பாகை", "Degree"),
                        title("அவஸ்தை", "Avastha"), title("நிலை", "Dignity"),
                        title("நட்சத்திரம்", "Nakshatra"), title("பாதம்", "Pada")});
        JSONObject relations = advanced.optJSONObject("planetRelations");
        JSONArray relationRows = relations == null ? null : relations.optJSONArray("rows");
        addSubTitle(card, person + " · " + title("இயற்கை / தற்காலிக / பஞ்சதா கிரக உறவுகள்",
                "Natural / Temporary / Panchadha Planetary Relationships"));
        addObjectTable(card, relationRows,
                new String[]{"from", "to", "temporary", "natural", "compound"},
                new String[]{title("கிரகம்", "Planet"), title("ஒப்பிடும் கிரகம்", "Compared Planet"),
                        title("தற்காலிகம்", "Temporary"), title("இயற்கை", "Natural"), title("பஞ்சதா", "Panchadha")});

        JSONObject phase1 = phase1(result);
        if (phase1 != null) {
            addSubTitle(card, person + " · " + title("கிரக மற்றும் ராசிப் பார்வைகள்", "Graha and Rasi Drishti"));
            JSONObject graha = phase1.optJSONObject("grahaDrishti");
            JSONArray grahaItems = graha == null ? null : graha.optJSONArray("items");
            addDrishtiEvidence(card, grahaItems, true);
            JSONObject rasi = phase1.optJSONObject("rasiDrishti");
            JSONArray rasiItems = rasi == null ? null : rasi.optJSONArray("items");
            addDrishtiEvidence(card, rasiItems, false);

            JSONObject argala = phase1.optJSONObject("argala");
            JSONArray argalaItems = argala == null ? null : argala.optJSONArray("items");
            if (argalaItems != null) {
                addSubTitle(card, person + " · " + title("ஆர்கலா & விரோதார்கலா", "Argala & Virodhargala"));
                List<String[]> rows = new ArrayList<>();
                rows.add(new String[]{title("இலக்கு ராசி", "Target Rasi"),
                        title("ஆர்கலா", "Argala"), title("விரோதார்கலா", "Virodhargala")});
                for (int i = 0; i < argalaItems.length(); i++) {
                    JSONObject item = argalaItems.optJSONObject(i);
                    if (item == null) continue;
                    rows.add(new String[]{HoroscopeText.word(item.optString("targetSign"), en),
                            argalaEvidence(item.optJSONArray("argala")),
                            argalaEvidence(item.optJSONArray("virodhargala"))});
                }
                addTable(card, rows);
            }

            JSONObject nakDrishti = phase1.optJSONObject("nakshatraDrishti");
            JSONArray nakItems = nakDrishti == null ? null : nakDrishti.optJSONArray("items");
            if (nakItems != null) {
                addSubTitle(card, person + " · " + title("நட்சத்திரப் பார்வைகள்", "Nakshatra Drishti"));
                addObjectTable(card, nakItems,
                        new String[]{"planet", "from", "aspectedNakshatra", "nature"},
                        new String[]{title("கிரகம்", "Planet"), title("மூல நட்சத்திரம்", "From Nakshatra"),
                                title("பார்க்கப்படும் நட்சத்திரம்", "Aspected Nakshatra"), title("தன்மை", "Nature")});
            }
        }

        JSONObject v5 = advanced.optJSONObject("v5");
        JSONObject upagrahas = v5 == null ? null : v5.optJSONObject("upagrahas");
        JSONArray upagrahaItems = upagrahas == null ? null : upagrahas.optJSONArray("items");
        if (upagrahaItems != null) {
            addSubTitle(card, person + " · " + title("உபகிரகங்கள்", "Upagrahas"));
            addObjectTable(card, upagrahaItems,
                    new String[]{"name", "rasi", "degree", "nakshatra", "pada"},
                    new String[]{title("உபகிரகம்", "Upagraha"), title("ராசி", "Sign"),
                            title("பாகை", "Degree"), title("நட்சத்திரம்", "Nakshatra"), title("பாதம்", "Pada")});
        }
        JSONObject avastha154 = advanced.optJSONObject("avastha154");
        if (avastha154 != null) {
            addSubTitle(card, person + " · " + title("விழிப்பு & மனநிலை அவஸ்தைகள்", "Alertness & Mood Avasthas"));
            addObjectTable(card, avastha154.optJSONArray("alertness"),
                    new String[]{"planet", "alertState", "moodState"},
                    new String[]{title("கிரகம்", "Planet"), title("விழிப்பு நிலை", "Alertness"),
                            title("மனநிலை", "Mood")});
            addSubTitle(card, person + " · " + title("செயல் நிலை", "Activity State"));
            addObjectTable(card, avastha154.optJSONArray("activity"),
                    new String[]{"planet", "state", "meaning", "resultLevel", "house"},
                    new String[]{title("கிரகம்", "Planet"), title("செயல்", "Activity"),
                            title("விளக்கம்", "Meaning"), title("பலன் நிலை", "Result Level"),
                            title("பாவம்", "House")});
        }

        JSONObject phase2 = advanced.optJSONObject("phase2");
        JSONObject yogas = phase2 == null ? null : phase2.optJSONObject("yogas");
        JSONArray yogaItems = yogas == null ? null : yogas.optJSONArray("items");
        if (yogaItems != null) {
            addSubTitle(card, person + " · " + title("யோகங்கள்", "Yogas"));
            addObjectTable(card, yogaItems,
                    new String[]{"name", "category", "reason", "meaning"},
                    new String[]{title("யோகம்", "Yoga"), title("வகை", "Category"),
                            title("காரணம்", "Reason"), title("விளக்கம்", "Meaning")});
        }
    }

    private String signLord(int sign) {
        String[] lords = {"செவ்வாய்","சுக்கிரன்","புதன்","சந்திரன்","சூரியன்","புதன்",
                "சுக்கிரன்","செவ்வாய்","குரு","சனி","சனி","குரு"};
        return sign >= 0 && sign < lords.length ? lords[sign] : "—";
    }

    private JSONObject findPlanet(JSONArray planets, String rawName) {
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject p = planets.optJSONObject(i);
            if (p == null) continue;
            String name = p.optString("name", p.optString("planet", ""));
            if (HoroscopeText.planetIndex(name) == HoroscopeText.planetIndex(rawName)) return p;
        }
        return null;
    }

    private String argalaEvidence(JSONArray items) {
        if (items == null || items.length() == 0) return "—";
        List<String> lines = new ArrayList<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            JSONArray planets = item.optJSONArray("planets");
            List<String> names = new ArrayList<>();
            for (int j = 0; planets != null && j < planets.length(); j++) {
                names.add(HoroscopeText.word(planets.optString(j), en));
            }
            String position = item.optString("position", item.optString("blocksPosition", "—"));
            lines.add(position + (names.isEmpty() ? "" : " · " + join(names)));
        }
        return lines.isEmpty() ? "—" : String.join("\n", lines);
    }

    private void addDrishtiEvidence(LinearLayout card, JSONArray items, boolean graha) {
        if (items == null) return;
        List<String[]> rows = new ArrayList<>();
        rows.add(graha
                ? new String[]{title("கிரகம்", "Planet"), title("இருக்கும் ராசி", "From Rasi"),
                        title("பார்க்கப்படும் பாவம் / ராசி", "Aspected House / Rasi")}
                : new String[]{title("கிரகம்", "Planet"), title("இருக்கும் ராசி", "From Rasi"),
                        title("ராசி வகை", "Rasi Type"), title("பார்க்கப்படும் ராசிகள்", "Aspected Rasis")});
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            JSONArray aspects = item.optJSONArray("aspects");
            List<String> targets = new ArrayList<>();
            for (int j = 0; aspects != null && j < aspects.length(); j++) {
                Object aspect = aspects.opt(j);
                if (aspect instanceof JSONObject) {
                    JSONObject value = (JSONObject) aspect;
                    String house = value.optString("house", "");
                    String rasi = HoroscopeText.word(value.optString("rasi", ""), en);
                    targets.add((house.isEmpty() ? "" : title("பாவம் ", "House ") + house + " · ")
                            + rasi);
                } else targets.add(String.valueOf(aspect));
            }
            if (graha) {
                rows.add(new String[]{HoroscopeText.word(item.optString("planet"), en),
                        HoroscopeText.word(item.optString("from"), en), join(targets)});
            } else {
                rows.add(new String[]{HoroscopeText.word(item.optString("planet"), en),
                        HoroscopeText.word(item.optString("from"), en),
                        HoroscopeText.word(item.optString("type"), en), join(targets)});
            }
        }
        if (rows.size() > 1) addTable(card, rows);
    }

    private void doshaEvidence(LinearLayout card, JSONObject result, String person) {
        JSONObject advanced = result == null ? null : result.optJSONObject("advanced");
        JSONObject doshas = advanced == null ? null : firstObject(advanced,
                "doshaAnalysis", "doshas", "dosha", "marriageDoshas");
        addSubTitle(card, person);
        if (doshas == null) {
            unavailableInside(card, title(
                    "இந்த native payload-ல் தோஷம் மற்றும் தோஷ விலக்கு முடிவுகள் வழங்கப்படவில்லை. ஆதாரமின்றி தோஷம் அறிவிக்கப்படவில்லை.",
                    "Dosha and cancellation results are not present in this native payload; no dosha verdict is inferred."));
        } else shallowJson(card, doshas);
    }

    private void houseEvidence(LinearLayout card, JSONObject result, String person) {
        JSONObject chart = result == null ? null : result.optJSONObject("chart");
        if (chart == null) return;
        JSONArray bhavas = chart.optJSONArray("bhavas");
        addSubTitle(card, person + " · " + title("2, 4, 5, 7, 8, 11, 12ஆம் பாவங்கள்", "Houses 2, 4, 5, 7, 8, 11, 12"));
        if (bhavas == null) {
            unavailableInside(card, title("பாவ அட்டவணை இந்தக் கணக்கீட்டில் இல்லை.", "Bhava table is absent from this calculation."));
            return;
        }
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("பாவம்", "House"), title("ராசி", "Sign"), title("அதிபதி", "Lord"),
                title("பாவ மத்தியம்", "Madhya")});
        int[] wanted = {2, 4, 5, 7, 8, 11, 12};
        for (int h : wanted) {
            JSONObject b = bhavas.optJSONObject(h - 1);
            if (b == null) continue;
            rows.add(new String[]{String.valueOf(h), b.optString("rasi", "—"),
                    b.optString("lord", "—"), b.optString("madhya", b.optString("madhyaLongitude", "—"))});
        }
        if (rows.size() > 1) addTable(card, rows);
    }

    private void dashaEvidence(LinearLayout card, JSONObject result, String person) {
        JSONArray periods = dashaPeriods(result);
        addSubTitle(card, person + " · " + title("விம்சோத்தரி தசை / புக்தி", "Vimshottari Dasa / Bhukti"));
        addPeriodTable(card, periods);
    }

    private void transitEvidence(LinearLayout card, JSONObject transit, JSONObject gochara, String person) {
        addSubTitle(card, person + " · " + title("தேர்ந்தெடுக்கப்பட்ட தற்போதைய கோச்சாரம்", "Selected-Date Transit Positions"));
        JSONArray planets = transit == null ? null : transit.optJSONArray("planets");
        addObjectTable(card, planets,
                new String[]{"name", "rasi", "degree", "nakshatra", "pada"},
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Sign"), title("பாகை", "Degree"),
                        title("நட்சத்திரம்", "Nakshatra"), title("பாதம்", "Pada")});
        if (gochara != null) {
            addSubTitle(card, title("சனி மற்றும் குரு காலச் சாளரங்கள்", "Saturn and Jupiter Timing Windows"));
            JSONObject saturn = gochara.optJSONObject("saturn");
            JSONObject current = saturn == null ? null : saturn.optJSONObject("current");
            if (current != null) addKeyValue(card, title("தற்போதைய சனி காலம்", "Current Saturn Window"),
                    current.optString("name", current.optString("classification", "—"))
                            + " · " + current.optString("start", "—") + " – " + current.optString("end", "—"));
            JSONObject jupiter = gochara.optJSONObject("jupiter");
            if (jupiter != null) shallowJson(card, jupiter);
        }
        if (planets == null) unavailableInside(card, title("கோச்சாரத் தரவு கிடைக்கவில்லை.", "Transit data unavailable."));
    }

    private void combinedOutlook(JSONObject bundle) {
        LinearLayout card = section(title("15 ஆண்டு இணை வாழ்க்கைக் காலக்கண்ணோட்டம்",
                "15-Year Combined Marriage Life Outlook"));
        JSONArray bride = dashaPeriods(bundle.optJSONObject("bride"));
        JSONArray groom = dashaPeriods(bundle.optJSONObject("groom"));
        addSubTitle(card, title("ஒரே காலத்தில் செயல்படும் இருவரின் மகாதசைகள்",
                "Overlapping Mahadasha Periods for Both Partners"));
        if (bride == null || groom == null) {
            unavailableInside(card, title("இருவருக்கும் ஒப்பிடக்கூடிய மகாதசை தொடக்கம்/முடிவு தேதிகள் கிடைக்கவில்லை.",
                    "Comparable start/end dates for both Vimshottari Dasa sequences are unavailable."));
            return;
        }
        String today = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US)
                .format(new java.util.Date());
        String limit;
        try {
            int year = Integer.parseInt(today.substring(0, 4)) + 15;
            limit = String.format(java.util.Locale.US, "%04d%s", year, today.substring(4));
        } catch (Exception error) {
            unavailableInside(card, title("15 ஆண்டு காலவரம்பை உருவாக்க முடியவில்லை.",
                    "Could not determine the 15-year outlook boundary."));
            return;
        }

        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("பெண் மகாதசை", "Bride Mahadasha"),
                title("ஆண் மகாதசை", "Groom Mahadasha"),
                title("ஒத்திசையும் தொடக்கம்", "Overlap Start"),
                title("ஒத்திசையும் முடிவு", "Overlap End")});
        for (int i = 0; i < bride.length(); i++) {
            JSONObject b = bride.optJSONObject(i);
            if (b == null) continue;
            String bStart = b.optString("start", b.optString("startDate", ""));
            String bEnd = b.optString("end", b.optString("endDate", ""));
            if (bStart.isEmpty() || bEnd.isEmpty()) continue;
            for (int j = 0; j < groom.length(); j++) {
                JSONObject g = groom.optJSONObject(j);
                if (g == null) continue;
                String gStart = g.optString("start", g.optString("startDate", ""));
                String gEnd = g.optString("end", g.optString("endDate", ""));
                if (gStart.isEmpty() || gEnd.isEmpty()) continue;
                String overlapStart = bStart.compareTo(gStart) >= 0 ? bStart : gStart;
                String overlapEnd = bEnd.compareTo(gEnd) <= 0 ? bEnd : gEnd;
                if (overlapStart.compareTo(today) < 0) overlapStart = today;
                if (overlapEnd.compareTo(limit) > 0) overlapEnd = limit;
                if (overlapStart.compareTo(overlapEnd) < 0) {
                    rows.add(new String[]{
                            b.optString("lord", b.optString("rasi", "—")),
                            g.optString("lord", g.optString("rasi", "—")),
                            overlapStart, overlapEnd
                    });
                }
            }
        }
        if (rows.size() > 1) addTable(card, rows);
        else unavailableInside(card, title("அடுத்த 15 ஆண்டுகளில் ஒப்பிடக்கூடிய தசைக் கால ஒட்டுமொத்த அட்டவணை கிடைக்கவில்லை.",
                "No overlapping Dasa periods could be assembled for the next 15 years."));

        addSubTitle(card, title("இருவரின் புக்தி கால ஒத்திசைவு",
                "Overlapping Bhukti Periods for Both Partners"));
        List<String[]> bhuktiRows = new ArrayList<>();
        bhuktiRows.add(new String[]{title("பெண் மகாதசை / புக்தி", "Bride MD / Bhukti"),
                title("ஆண் மகாதசை / புக்தி", "Groom MD / Bhukti"),
                title("தொடக்கம்", "Overlap Start"), title("முடிவு", "Overlap End")});
        for (int i = 0; i < bride.length(); i++) {
            JSONObject b = bride.optJSONObject(i);
            JSONArray bSubs = dashaSubPeriods(b);
            if (b == null || bSubs == null) continue;
            for (int j = 0; j < groom.length(); j++) {
                JSONObject g = groom.optJSONObject(j);
                JSONArray gSubs = dashaSubPeriods(g);
                if (g == null || gSubs == null) continue;
                for (int bi = 0; bi < bSubs.length(); bi++) {
                    JSONObject ba = bSubs.optJSONObject(bi);
                    if (ba == null) continue;
                    String bs = ba.optString("start", ba.optString("startDate", ""));
                    String be = ba.optString("end", ba.optString("endDate", ""));
                    if (bs.isEmpty() || be.isEmpty()) continue;
                    for (int gi = 0; gi < gSubs.length(); gi++) {
                        JSONObject ga = gSubs.optJSONObject(gi);
                        if (ga == null) continue;
                        String gs = ga.optString("start", ga.optString("startDate", ""));
                        String ge = ga.optString("end", ga.optString("endDate", ""));
                        if (gs.isEmpty() || ge.isEmpty()) continue;
                        String overlapStart = bs.compareTo(gs) >= 0 ? bs : gs;
                        String overlapEnd = be.compareTo(ge) <= 0 ? be : ge;
                        if (overlapStart.compareTo(today) < 0) overlapStart = today;
                        if (overlapEnd.compareTo(limit) > 0) overlapEnd = limit;
                        if (overlapStart.compareTo(overlapEnd) < 0) {
                            bhuktiRows.add(new String[]{
                                    b.optString("lord", b.optString("name", "—")) + " / "
                                            + ba.optString("lord", ba.optString("name", "—")),
                                    g.optString("lord", g.optString("name", "—")) + " / "
                                            + ga.optString("lord", ga.optString("name", "—")),
                                    overlapStart, overlapEnd
                            });
                        }
                    }
                }
            }
        }
        if (bhuktiRows.size() > 1) addTable(card, bhuktiRows);
        else unavailableInside(card, title("இருவரின் புக்தி துணைக் காலங்கள் ஒன்றாக ஒப்பிடக்கூடிய வடிவில் இல்லை.",
                "Bhukti sub-period dates are not available in a comparable structure for both charts."));
        note(card, title(
                "இந்த அட்டவணைகள் கணக்கிடப்பட்ட விம்சோத்தரி மகாதசை மற்றும் கிடைக்கக்கூடிய புக்தி தேதிகளின் ஒட்டுமொத்தத்தை மட்டும் காட்டுகின்றன. எதிர்கால நிகழ்வுகளுக்கான உறுதி அல்ல.",
                "These tables show overlaps in the calculated Vimshottari Mahadasha and available Bhukti dates only. They are not guarantees of future events."));
    }

    private void predictionCategories(JSONObject bundle) {
        heading(title("விரிவான திருமண வாழ்க்கைப் பலன்கள்", "Detailed Marriage Life Predictions"));
        String[][] categories = {
                {"திருமண உறவு & துணைவர்", "Marriage & Spouse",
                        "D1, D9, 7th house, Venus, Jupiter"},
                {"குடும்பம் & உறவினர் ஒத்திசைவு", "Family & Relatives",
                        "2nd / 4th houses, family and parent indicators"},
                {"குழந்தைகள் & குடும்பத் திட்டம்", "Children & Family Planning",
                        "D1, D7 and 5th house evidence"},
                {"தொழில் & குடும்ப நேர ஒத்திசைவு", "Career & Work-Life Balance",
                        "D1, D10 and both Dasa sequences"},
                {"பொருளாதாரம் & கூட்டு சொத்துக்கள்", "Finance & Joint Assets",
                        "D2, D4, 2nd / 4th / 11th houses"},
                {"ஆரோக்கியம் & மனநலம்", "Health & Mental Well-being",
                        "General chart indicators only; not a medical assessment"},
                {"பயணம் & வசிப்பிடம்", "Travel & Residence",
                        "4th / 9th / 12th houses and timing evidence"},
                {"சமூக வாழ்க்கை & ஆன்மிக ஒத்திசைவு", "Social & Spiritual Compatibility",
                        "11th / 9th / 12th houses and relevant planetary links"},
                {"வாழ்க்கையின் முக்கிய திருப்பங்கள்", "Major Life Turning Points",
                        "Dasa overlap and selected-date transit evidence"},
                {"பிற்கால வாழ்க்கை & நீண்டகால உறவு", "Later Life & Long-Term Relationship",
                        "Long-range Dasa sequence and family-support indicators"}
        };
        for (String[] item : categories) {
            LinearLayout card = section(title(item[0], item[1]));
            addKeyValue(card, title("ஆய்வு ஆதாரங்கள்", "Evidence Areas"), item[2]);
            String message = title(
                    "தனிப்பட்ட மனித ஜோதிடர் உரை உருவாக்கும் Prediction Engine இந்த Native Report-ல் இன்னும் இணைக்கப்படவில்லை. மேலுள்ள கணக்கீட்டு ஆதாரங்களைத் தாண்டி நிகழ்வுகளை உருவாக்கிக் காட்டவில்லை.",
                    "The individualized narrative Prediction Engine is not yet connected to this native report. No events are invented beyond the calculation evidence shown above.");
            String[] headings = {
                    title("பலனின் சுருக்கம்", "Prediction Summary"),
                    title("பெண் ஜாதக ஆதாரம்", "Bride's Chart Evidence"),
                    title("ஆண் ஜாதக ஆதாரம்", "Groom's Chart Evidence"),
                    title("இருவரின் ஒப்பீட்டு விளக்கம்", "Combined Interpretation"),
                    title("சாதகமான & சவாலான ஆதாரங்கள்", "Supporting & Challenging Factors"),
                    title("தசா–கோச்சார கால ஆய்வு", "Dasha & Transit Timing"),
                    title("நடைமுறை வாழ்க்கை வழிகாட்டுதல்", "Practical Life Guidance")
            };
            for (String heading : headings) addKeyValue(card, heading, message);
        }
    }

    private void finalLimitations(JSONObject bundle) {
        LinearLayout card = section(title("இறுதி ஒருங்கிணைந்த முடிவு & கணிப்பின் வரம்புகள்",
                "Final Combined Assessment & Calculation Limitations"));
        note(card, title(
                "இது இரண்டு தனித்தனி Swiss Ephemeris கணக்கீடுகளிலிருந்து கிடைத்த ஆதாரங்களை ஒருங்கிணைக்கிறது. கணக்கீடு இல்லாத பொருத்த மதிப்பெண், தோஷ முடிவு அல்லது உறுதியான வாழ்க்கை நிகழ்வு சேர்க்கப்படவில்லை. மருத்துவம், கருத்தரிப்பு, உறவு அல்லது திருமண முடிவுகளுக்கான ஒரே ஆதாரமாக ஜோதிடத்தைப் பயன்படுத்த வேண்டாம்.",
                "This combines evidence from two separate Swiss Ephemeris calculations. No missing porutham score, dosha verdict or certain life event is invented. Astrology should not be the sole basis for medical, fertility, relationship or marriage decisions."));
    }

    private void planetTable(LinearLayout card, JSONObject chart, String person) {
        if (chart == null) return;
        addSubTitle(card, person);
        JSONArray planets = chart.optJSONArray("planets");
        addObjectTable(card, planets,
                new String[]{"name", "rasi", "degree", "nakshatra", "pada", "bhava"},
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Sign"), title("பாகை", "Degree"),
                        title("நட்சத்திரம்", "Nakshatra"), title("பாதம்", "Pada"), title("பாவம்", "House")});
    }

    private void vargaPlanetTable(LinearLayout parent, JSONObject varga, String heading) {
        addSubTitle(parent, heading);
        JSONArray planets = varga == null ? null : varga.optJSONArray("planets");
        addObjectTable(parent, planets,
                new String[]{"planet", "rasi", "degree", "nakshatra", "pada"},
                new String[]{title("கிரகம்", "Planet"), title("ராசி", "Sign"), title("பாகை", "Degree"),
                        title("நட்சத்திரம்", "Nakshatra"), title("பாதம்", "Pada")});
    }

    private void addObjectTable(LinearLayout parent, JSONArray items, String[] fields, String[] headers) {
        if (items == null || items.length() == 0) {
            unavailableInside(parent, title("இந்த கணக்கீட்டில் தரவு இல்லை.", "No data in this calculation payload."));
            return;
        }
        List<String[]> rows = new ArrayList<>();
        rows.add(headers);
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            String[] row = new String[fields.length];
            for (int j = 0; j < fields.length; j++) row[j] = display(item, fields[j]);
            rows.add(row);
        }
        if (rows.size() > 1) addTable(parent, rows);
    }

    private void addTable(LinearLayout parent, List<String[]> rows) {
        TableLayout table = new TableLayout(context);
        table.setStretchAllColumns(true);
        for (int i = 0; i < rows.size(); i++) {
            TableRow row = new TableRow(context);
            String[] values = rows.get(i);
            for (String value : values) {
                TextView cell = NativeUi.tableCell(context, value, i == 0);
                cell.setTextSize(pdfLayout ? (i == 0 ? 8 : 8) : (i == 0 ? 12 : 13));
                row.addView(cell, new TableRow.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
            table.addView(row);
        }
        HorizontalScrollView scroll = new HorizontalScrollView(context);
        scroll.setFillViewport(true);
        scroll.addView(table);
        parent.addView(scroll, matchWrap());
    }

    private void addPeriodTable(LinearLayout parent, JSONArray periods) {
        if (periods == null || periods.length() == 0) {
            unavailableInside(parent, title("விம்சோத்தரி தசை அட்டவணை கிடைக்கவில்லை.",
                    "Vimshottari Dasa periods are unavailable."));
            return;
        }
        List<String[]> rows = new ArrayList<>();
        rows.add(new String[]{title("மகாதசை", "Mahadasha"), title("தொடக்கம்", "Start"), title("முடிவு", "End")});
        for (int i = 0; i < periods.length(); i++) {
            JSONObject p = periods.optJSONObject(i);
            if (p != null) rows.add(new String[]{p.optString("lord", p.optString("rasi", "—")),
                    p.optString("start", p.optString("startDate", "—")),
                    p.optString("end", p.optString("endDate", "—"))});
        }
        if (rows.size() > 1) addTable(parent, rows);
    }

    private JSONArray dashaPeriods(JSONObject result) {
        if (result == null) return null;
        JSONObject chart = result.optJSONObject("chart");
        JSONObject dashas = chart == null ? null : chart.optJSONObject("dashas");
        JSONArray periods = dashas == null ? null : dashas.optJSONArray("periods");
        if (periods == null && dashas != null) periods = dashas.optJSONArray("mahadashas");
        if (isPeriodArray(periods)) return periods;
        List<JSONArray> candidates = new ArrayList<>();
        collectDashaArrays(chart, candidates, 0);
        collectDashaArrays(result.optJSONObject("phase4"), candidates, 0);
        JSONArray best = null;
        for (JSONArray candidate : candidates) {
            if (best == null || candidate.length() > best.length()) best = candidate;
        }
        return best;
    }

    private JSONArray dashaSubPeriods(JSONObject mahadasha) {
        if (mahadasha == null) return null;
        JSONArray result = mahadasha.optJSONArray("antardashas");
        if (result == null) result = mahadasha.optJSONArray("bhuktis");
        if (result == null) result = mahadasha.optJSONArray("subPeriods");
        return result;
    }

    private void collectDashaArrays(Object value, List<JSONArray> output, int depth) {
        if (value == null || depth > 7) return;
        if (value instanceof JSONObject) {
            JSONObject object = (JSONObject) value;
            java.util.Iterator<String> keys = object.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                Object child = object.opt(key);
                if ("periods".equalsIgnoreCase(key) && child instanceof JSONArray
                        && isPeriodArray((JSONArray) child)) output.add((JSONArray) child);
                collectDashaArrays(child, output, depth + 1);
            }
        } else if (value instanceof JSONArray) {
            JSONArray array = (JSONArray) value;
            for (int i = 0; i < array.length(); i++) collectDashaArrays(array.opt(i), output, depth + 1);
        }
    }

    private boolean isPeriodArray(JSONArray array) {
        if (array.length() == 0) return false;
        JSONObject first = array.optJSONObject(0);
        if (first == null) return false;
        return (first.has("lord") || first.has("rasi"))
                && (first.has("start") || first.has("startDate"))
                && (first.has("end") || first.has("endDate"));
    }

    private JSONObject findVarga(JSONObject advanced, int division) {
        JSONArray vargas = advanced == null ? null : advanced.optJSONArray("vargas");
        String expected = "D-" + division;
        for (int i = 0; vargas != null && i < vargas.length(); i++) {
            JSONObject value = vargas.optJSONObject(i);
            if (value != null && expected.equalsIgnoreCase(value.optString("division"))) return value;
        }
        return null;
    }

    private JSONObject phase1(JSONObject result) {
        JSONObject advanced = result == null ? null : result.optJSONObject("advanced");
        JSONObject v5 = advanced == null ? null : advanced.optJSONObject("v5");
        return v5 == null ? null : v5.optJSONObject("phase1");
    }

    private JSONObject firstObject(JSONObject object, String... names) {
        if (object == null) return null;
        for (String name : names) {
            JSONObject value = object.optJSONObject(name);
            if (value != null) return value;
        }
        return null;
    }

    private void shallowJson(LinearLayout parent, JSONObject object) {
        if (object == null || object.length() == 0) return;
        int shown = 0;
        java.util.Iterator<String> keys = object.keys();
        while (keys.hasNext() && shown < 24) {
            String key = keys.next();
            Object value = object.opt(key);
            if (value == null || value == JSONObject.NULL || value instanceof JSONObject || value instanceof JSONArray) continue;
            addKeyValue(parent, key, String.valueOf(value));
            shown++;
        }
    }

    private int signIndex(JSONObject item) {
        if (item == null) return -1;
        String sign = item.optString("rasi", item.optString("sign", ""));
        for (int i = 0; i < 12; i++) {
            if (SIGNS_EN[i].equalsIgnoreCase(sign) || SIGNS_TA[i].equals(sign)) return i;
        }
        double longitude = item.optDouble("longitude", Double.NaN);
        if (!Double.isFinite(longitude)) return -1;
        double normal = ((longitude % 360.0) + 360.0) % 360.0;
        return Math.min(11, (int) Math.floor(normal / 30.0));
    }

    private String signFromLongitude(double longitude) {
        if (!Double.isFinite(longitude)) return "—";
        double normal = ((longitude % 360.0) + 360.0) % 360.0;
        int index = Math.min(11, (int) Math.floor(normal / 30.0));
        return en ? SIGNS_EN[index] : SIGNS_TA[index];
    }

    private String display(JSONObject item, String field) {
        if (item == null) return "—";
        Object value = item.opt(field);
        if (value == null || value == JSONObject.NULL) return "—";
        if (value instanceof JSONArray) return ((JSONArray) value).toString();
        if (value instanceof JSONObject) return ((JSONObject) value).toString();
        String text = String.valueOf(value);
        if (Arrays.asList("planet", "name", "lord", "rasi", "sign", "nakshatra",
                "from", "to", "aspectedNakshatra", "sourceSign", "lordSign", "arudha")
                .contains(field)) return HoroscopeText.word(text, en);
        return text;
    }

    private void addSubHeading(String value) {
        TextView view = text(value, 16, true);
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        host.addView(view, matchWrap());
    }

    private LinearLayout section(String title) {
        return NativeUi.addSectionCard(host, context, title);
    }

    private void heading(String value) {
        TextView view = text(value, 17, true);
        view.setTextColor(NativeUi.INK);
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        host.addView(view, matchWrap());
    }

    private void addSubTitle(LinearLayout parent, String value) {
        TextView view = text(value, 13, true);
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        parent.addView(view, matchWrap());
    }

    private void addKeyValue(LinearLayout parent, String key, String value) {
        TextView view = text(key + " : " + (value == null || value.isEmpty() ? "—" : value), 12, false);
        view.setTextColor(NativeUi.INK);
        parent.addView(view, matchWrap());
    }

    private void note(LinearLayout parent, String value) {
        TextView view = text(value, 12, false);
        NativeUi.styleOutput(view);
        parent.addView(view, matchWrap());
    }

    private void unavailable( String value) {
        TextView view = text(value, 13, true);
        NativeUi.styleStatus(view);
        host.addView(view, matchWrap());
    }

    private void unavailableInside(LinearLayout parent, String value) {
        TextView view = text(value, 12, false);
        NativeUi.styleStatus(view);
        parent.addView(view, matchWrap());
    }

    private TextView text(String value, int size, boolean bold) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(NativeUi.INK);
        if (bold) view.setTypeface(android.graphics.Typeface.create("serif", android.graphics.Typeface.BOLD));
        else view.setTypeface(android.graphics.Typeface.create("serif", android.graphics.Typeface.NORMAL));
        view.setPadding(0, dp(5), 0, dp(5));
        return view;
    }

    private String title(String tamil, String english) { return en ? english : tamil; }
    private int dp(float value) { return NativeUi.dpValue(context, value); }
    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
    private static String join(List<String> values) {
        StringBuilder text = new StringBuilder();
        for (String value : values) {
            if (text.length() > 0) text.append(", ");
            text.append(value);
        }
        return text.toString();
    }
}
