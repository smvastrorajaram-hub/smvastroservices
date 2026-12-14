package in.smvastroservices.horoscope;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Native version of the established ten-factor Nakshatra Porutham calculation.
 * This deliberately reports the ten Porutham checks and Nadi separately; it
 * does not claim to replace the full advanced couple-chart analysis.
 */
final class NativeMarriageCompatibility {
    private static final String[] STARS_TA = {
            "அசுவினி", "பரணி", "கார்த்திகை", "ரோகிணி", "மிருகசீரிடம்",
            "திருவாதிரை", "புனர்பூசம்", "பூசம்", "ஆயில்யம்", "மகம்",
            "பூரம்", "உத்திரம்", "ஹஸ்தம்", "சித்திரை", "சுவாதி",
            "விசாகம்", "அனுஷம்", "கேட்டை", "மூலம்", "பூராடம்",
            "உத்திராடம்", "திருவோணம்", "அவிட்டம்", "சதயம்",
            "பூரட்டாதி", "உத்திரட்டாதி", "ரேவதி"
    };
    private static final String[] STARS_EN = {
            "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira",
            "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha",
            "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra",
            "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula",
            "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishtha",
            "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"
    };
    private static final String[] SIGNS_TA = {
            "மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
            "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"
    };
    private static final String[] SIGNS_EN = {
            "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
            "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"
    };

    private static final String[] GANA = {
            "D", "M", "R", "M", "D", "M", "D", "D", "R",
            "R", "M", "M", "D", "R", "D", "R", "D", "R",
            "R", "M", "M", "D", "R", "R", "M", "M", "D"
    };
    private static final String[] NADI = {
            "Adi", "Madhya", "Antya", "Antya", "Madhya", "Adi", "Adi", "Madhya", "Antya",
            "Antya", "Madhya", "Adi", "Adi", "Madhya", "Antya", "Antya", "Madhya", "Adi",
            "Adi", "Madhya", "Antya", "Antya", "Madhya", "Adi", "Adi", "Madhya", "Antya"
    };
    private static final String[] RAJJU = {
            "P", "O", "N", "K", "S", "K", "N", "O", "P",
            "P", "O", "N", "K", "S", "K", "N", "O", "P",
            "P", "O", "N", "K", "S", "K", "N", "O", "P"
    };
    private static final String[] RAJJU_DIRECTION = {
            "A", "A", "A", "A", "S", "V", "V", "V", "V",
            "A", "A", "A", "A", "S", "V", "V", "V", "V",
            "A", "A", "A", "A", "S", "V", "V", "V", "V"
    };
    private static final String[] YONI = {
            "Horse", "Elephant", "Sheep", "Serpent", "Serpent", "Dog", "Cat", "Sheep", "Cat",
            "Rat", "Rat", "Cow", "Buffalo", "Tiger", "Buffalo", "Tiger", "Deer", "Deer",
            "Dog", "Monkey", "Mongoose", "Monkey", "Lion", "Horse", "Lion", "Cow", "Elephant"
    };
    private static final Set<String> YONI_ENEMIES = new HashSet<>(Arrays.asList(
            "Buffalo|Horse", "Elephant|Lion", "Monkey|Sheep", "Dog|Sheep",
            "Mongoose|Serpent", "Cat|Rat", "Cow|Tiger", "Deer|Dog"
    ));
    private static final Set<String> VEDHA = new HashSet<>(Arrays.asList(
            "0-17", "1-16", "2-15", "3-14", "4-13", "4-22", "13-22",
            "5-21", "6-20", "7-19", "8-18", "9-26", "10-25", "11-24", "12-23"
    ));
    private static final int[][] VASYA = {
            {4, 7}, {3, 6}, {5}, {7, 8}, {6}, {2, 11},
            {9}, {3, 5}, {11}, {10, 0}, {0}, {9}
    };
    private static final String[] SIGN_LORDS = {
            "செவ்வாய்", "சுக்கிரன்", "புதன்", "சந்திரன்", "சூரியன்", "புதன்",
            "சுக்கிரன்", "செவ்வாய்", "குரு", "சனி", "சனி", "குரு"
    };

    static final class PoruthamRow {
        final String tamilName;
        final String englishName;
        final boolean matches;
        final String evidence;

        PoruthamRow(String tamilName, String englishName, boolean matches, String evidence) {
            this.tamilName = tamilName;
            this.englishName = englishName;
            this.matches = matches;
            this.evidence = evidence == null ? "" : evidence;
        }

        String label(boolean english) { return english ? englishName : tamilName; }
    }

    static final class Report {
        final int brideStar;
        final int groomStar;
        final int brideRasi;
        final int groomRasi;
        final List<PoruthamRow> rows;
        final int score;
        final boolean nadiMatches;
        final String nadiEvidence;
        final String[] criticalNotes;

        Report(int brideStar, int groomStar, int brideRasi, int groomRasi,
               List<PoruthamRow> rows, int score, boolean nadiMatches,
               String nadiEvidence, String[] criticalNotes) {
            this.brideStar = brideStar;
            this.groomStar = groomStar;
            this.brideRasi = brideRasi;
            this.groomRasi = groomRasi;
            this.rows = rows;
            this.score = score;
            this.nadiMatches = nadiMatches;
            this.nadiEvidence = nadiEvidence;
            this.criticalNotes = criticalNotes;
        }

        String brideStar(boolean english) { return (english ? STARS_EN : STARS_TA)[brideStar]; }
        String groomStar(boolean english) { return (english ? STARS_EN : STARS_TA)[groomStar]; }
        String brideRasi(boolean english) { return (english ? SIGNS_EN : SIGNS_TA)[brideRasi]; }
        String groomRasi(boolean english) { return (english ? SIGNS_EN : SIGNS_TA)[groomRasi]; }
    }

    private NativeMarriageCompatibility() {}

    static Report fromHoroscopeResults(JSONObject brideResult, JSONObject groomResult) {
        double brideMoon = moonLongitude(brideResult);
        double groomMoon = moonLongitude(groomResult);
        return calculate(brideMoon, groomMoon);
    }

    static Report fromRasiNakshatra(int brideRasi, int brideStar, int groomRasi, int groomStar) {
        if (brideRasi < 0 || brideRasi > 11 || groomRasi < 0 || groomRasi > 11
                || brideStar < 0 || brideStar > 26 || groomStar < 0 || groomStar > 26) {
            throw new IllegalArgumentException("Choose a Rasi and Nakshatra for both people.");
        }
        return calculate(representativeMoonLongitude(brideRasi, brideStar),
                representativeMoonLongitude(groomRasi, groomStar));
    }

    static int starIndex(String displayedLabel) {
        if (displayedLabel == null) return -1;
        String value = displayedLabel.trim();
        int slash = value.lastIndexOf('/');
        if (slash >= 0) value = value.substring(slash + 1).trim();
        for (int i = 0; i < STARS_EN.length; i++) {
            if (STARS_EN[i].equalsIgnoreCase(value) || STARS_TA[i].equals(value)) return i;
        }
        if ("அஷ்வினி".equals(value) || "அஸ்வினி".equals(value)) return 0;
        if ("மிருகசீரிஷம்".equals(value)) return 4;
        return -1;
    }

    private static double moonLongitude(JSONObject fullResult) {
        JSONObject chart = fullResult == null ? null : fullResult.optJSONObject("chart");
        JSONArray planets = chart == null ? null : chart.optJSONArray("planets");
        for (int i = 0; planets != null && i < planets.length(); i++) {
            JSONObject planet = planets.optJSONObject(i);
            if (planet == null) continue;
            String name = planet.optString("name");
            if ("சந்திரன்".equals(name) || "Moon".equalsIgnoreCase(name)) {
                if (!planet.has("longitude") || !Double.isFinite(planet.optDouble("longitude", Double.NaN))) break;
                return norm(planet.optDouble("longitude"));
            }
        }
        throw new IllegalArgumentException("Moon longitude is missing for one or both horoscopes; matching was not calculated.");
    }

    private static double representativeMoonLongitude(int rasi, int star) {
        double starWidth = 360.0 / 27.0;
        double lower = Math.max(rasi * 30.0, star * starWidth);
        double upper = Math.min((rasi + 1) * 30.0, (star + 1) * starWidth);
        if (!(upper > lower)) {
            throw new IllegalArgumentException("The selected Rasi and Nakshatra cannot occur together.");
        }
        // Midpoint is used only to reuse the established Rasi/Nakshatra Porutham
        // rules. It is not represented as a calculated birth-chart longitude.
        return (lower + upper) / 2.0;
    }

    private static Report calculate(double brideMoon, double groomMoon) {
        int brideStar = Math.min(26, (int) Math.floor(norm(brideMoon) / (360.0 / 27.0)));
        int groomStar = Math.min(26, (int) Math.floor(norm(groomMoon) / (360.0 / 27.0)));
        int brideRasi = signIndex(brideMoon);
        int groomRasi = signIndex(groomMoon);
        int distance = ((groomStar - brideStar + 27) % 27) + 1;
        int rasiDistance = ((groomRasi - brideRasi + 12) % 12) + 1;
        int low = Math.min(brideStar, groomStar);
        int high = Math.max(brideStar, groomStar);
        String pairKey = low + "-" + high;
        String yoniKey = yoniKey(YONI[brideStar], YONI[groomStar]);
        boolean sameRajju = RAJJU[brideStar].equals(RAJJU[groomStar]);
        boolean rajjuOpposite = sameRajju
                && !RAJJU_DIRECTION[brideStar].equals(RAJJU_DIRECTION[groomStar])
                && !"S".equals(RAJJU_DIRECTION[brideStar])
                && !"S".equals(RAJJU_DIRECTION[groomStar]);
        boolean rajjuOk = !sameRajju || rajjuOpposite;
        boolean lordOk = naturalFriend(SIGN_LORDS[brideRasi], SIGN_LORDS[groomRasi])
                || naturalFriend(SIGN_LORDS[groomRasi], SIGN_LORDS[brideRasi]);

        List<PoruthamRow> rows = new ArrayList<>();
        add(rows, "தினம்", "Dina", new int[]{0, 2, 4, 6, 8}, distance % 9, "");
        boolean ganaOk = GANA[brideStar].equals(GANA[groomStar])
                || (("D".equals(GANA[brideStar]) && "M".equals(GANA[groomStar]))
                || ("M".equals(GANA[brideStar]) && "D".equals(GANA[groomStar])));
        rows.add(new PoruthamRow("கணம்", "Gana", ganaOk, ganaName(GANA[brideStar]) + " / " + ganaName(GANA[groomStar])));
        add(rows, "மகேந்திரம்", "Mahendra", new int[]{4, 7, 10, 13, 16, 19, 22, 25}, distance, "");
        rows.add(new PoruthamRow("ஸ்திரீ தீர்க்கம்", "Sthree Deergha",
                distance >= 13, "Count: " + distance + " · Threshold: 13"));
        rows.add(new PoruthamRow("யோனி", "Yoni", !YONI_ENEMIES.contains(yoniKey),
                YONI[brideStar] + " / " + YONI[groomStar]));
        rows.add(new PoruthamRow("ராசி", "Rasi",
                !contains(new int[]{2, 6, 8, 12}, rasiDistance),
                "Moon-sign distance: " + rasiDistance + " / 12"));
        rows.add(new PoruthamRow("ராசி அதிபதி", "Rasi Lord", lordOk,
                SIGN_LORDS[brideRasi] + " / " + SIGN_LORDS[groomRasi]));
        rows.add(new PoruthamRow("வசியம்", "Vasya",
                contains(VASYA[brideRasi], groomRasi) || contains(VASYA[groomRasi], brideRasi),
                SIGNS_EN[brideRasi] + " / " + SIGNS_EN[groomRasi]));
        rows.add(new PoruthamRow("ரஜ்ஜு", "Rajju", rajjuOk,
                rajjuName(RAJJU[brideStar]) + " / " + rajjuName(RAJJU[groomStar])
                        + (rajjuOpposite ? " · Aroha/Avaroha exception" : "")));
        rows.add(new PoruthamRow("வேதை", "Vedha", !VEDHA.contains(pairKey), ""));

        boolean nadiOk = !NADI[brideStar].equals(NADI[groomStar]);
        String nadiEvidence = NADI[brideStar] + " / " + NADI[groomStar];
        List<String> critical = new ArrayList<>();
        if (sameRajju && !rajjuOpposite) critical.add("Rajju Dosha requires full-chart review.");
        if (VEDHA.contains(pairKey)) critical.add("Vedha mismatch is present.");
        if (rasiDistance == 6 || rasiDistance == 8) critical.add("Moon-sign 6/8 relationship is present.");
        return new Report(brideStar, groomStar, brideRasi, groomRasi,
                rows, countMatches(rows), nadiOk, nadiEvidence, critical.toArray(new String[0]));
    }

    private static void add(List<PoruthamRow> rows, String tamil, String english,
                            int[] accepted, int value, String evidence) {
        rows.add(new PoruthamRow(tamil, english, contains(accepted, value), evidence));
    }

    private static boolean naturalFriend(String a, String b) {
        if (a.equals(b)) return true;
        if ("சூரியன்".equals(a)) return oneOf(b, "சந்திரன்", "செவ்வாய்", "குரு");
        if ("சந்திரன்".equals(a)) return oneOf(b, "சூரியன்", "புதன்");
        if ("செவ்வாய்".equals(a)) return oneOf(b, "சூரியன்", "சந்திரன்", "குரு");
        if ("புதன்".equals(a)) return oneOf(b, "சூரியன்", "சுக்கிரன்");
        if ("குரு".equals(a)) return oneOf(b, "சூரியன்", "சந்திரன்", "செவ்வாய்");
        if ("சுக்கிரன்".equals(a)) return oneOf(b, "புதன்", "சனி");
        if ("சனி".equals(a)) return oneOf(b, "புதன்", "சுக்கிரன்");
        return false;
    }

    private static boolean oneOf(String value, String... values) {
        for (String item : values) if (item.equals(value)) return true;
        return false;
    }

    private static boolean contains(int[] values, int target) {
        for (int value : values) if (value == target) return true;
        return false;
    }

    private static int countMatches(List<PoruthamRow> rows) {
        int count = 0;
        for (PoruthamRow row : rows) if (row.matches) count++;
        return count;
    }

    private static int signIndex(double longitude) {
        return Math.min(11, (int) Math.floor(norm(longitude) / 30.0));
    }

    private static double norm(double value) {
        return ((value % 360.0) + 360.0) % 360.0;
    }

    private static String yoniKey(String a, String b) {
        return a.compareTo(b) <= 0 ? a + "|" + b : b + "|" + a;
    }

    private static String ganaName(String value) {
        if ("D".equals(value)) return "Deva";
        if ("M".equals(value)) return "Manushya";
        return "Rakshasa";
    }

    private static String rajjuName(String value) {
        switch (value) {
            case "P": return "Pada";
            case "O": return "Ooru";
            case "N": return "Nabhi";
            case "K": return "Kanta";
            case "S": return "Siro";
            default: return value;
        }
    }
}
