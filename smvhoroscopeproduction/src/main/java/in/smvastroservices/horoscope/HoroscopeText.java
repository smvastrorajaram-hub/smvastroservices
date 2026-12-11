package in.smvastroservices.horoscope;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Tamil / English vocabulary for the native Basic Calculation report.
 * The calculation engine returns chart names in Tamil; every value shown in
 * the report passes through {@link #word(String, boolean)} so the selected
 * result language is honoured without recalculating.
 */
final class HoroscopeText {
    static final String[] RASI_TA = {"மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
            "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"};
    static final String[] RASI_EN = {"Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
            "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"};
    static final String[] NAK_TA = {"அஸ்வினி", "பரணி", "கார்த்திகை", "ரோகிணி", "மிருகசீரிடம்", "திருவாதிரை",
            "புனர்பூசம்", "பூசம்", "ஆயில்யம்", "மகம்", "பூரம்", "உத்திரம்", "ஹஸ்தம்", "சித்திரை", "சுவாதி",
            "விசாகம்", "அனுஷம்", "கேட்டை", "மூலம்", "பூராடம்", "உத்திராடம்", "திருவோணம்", "அவிட்டம்",
            "சதயம்", "பூரட்டாதி", "உத்திரட்டாதி", "ரேவதி"};
    static final String[] NAK_EN = {"Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
            "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra",
            "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana",
            "Dhanishtha", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"};
    static final String[] PLANET_TA = {"சூரியன்", "சந்திரன்", "செவ்வாய்", "புதன்", "குரு", "சுக்கிரன்", "சனி", "ராகு", "கேது", "மாந்தி", "லக்னம்"};
    static final String[] PLANET_EN = {"Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu", "Maandi", "Ascendant"};
    static final String[] SHORT_TA = {"சூ", "சந்", "செ", "பு", "கு", "சு", "ச", "ரா", "கே", "மா", "ல"};
    static final String[] SHORT_EN = {"Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke", "Md", "As"};
    static final String[] TITHI_TA = {"பிரதமை", "துவிதியை", "திரிதியை", "சதுர்த்தி", "பஞ்சமி", "ஷஷ்டி", "சப்தமி", "அஷ்டமி",
            "நவமி", "தசமி", "ஏகாதசி", "துவாதசி", "திரயோதசி", "சதுர்த்தசி", "பௌர்ணமி"};
    static final String[] TITHI_EN = {"Pratipada", "Dvitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami",
            "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima"};
    static final String[] YOGA_TA = {"விஷ்கம்பம்", "ப்ரீதி", "ஆயுஷ்மான்", "சௌபாக்யம்", "சோபனம்", "அதிகண்டம்", "சுகர்மம்",
            "திருதி", "சூலம்", "கண்டம்", "விருத்தி", "துருவம்", "வியாகாதம்", "ஹர்ஷணம்", "வஜ்ரம்", "சித்தி", "வ்யதீபாதம்",
            "வரீயான்", "பரிகம்", "சிவம்", "சித்தம்", "சாத்யம்", "சுபம்", "சுப்பிரம்", "பிராம்யம்", "ஐந்திரம்", "வைதிருதி"};
    static final String[] YOGA_EN = {"Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarma",
            "Dhruti", "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata",
            "Variyan", "Parigha", "Shiva", "Siddha", "Sadhya", "Shubha", "Shukra", "Brahmya", "Aindra", "Vaidhriti"};
    static final String[] KARANA_TA = {"கிம்ஸ்துக்னம்", "பவம்", "பாலவம்", "கௌலவம்", "தைதுலை", "கரசை", "வணிசை", "பத்திரை",
            "சகுனி", "சதுஷ்பாதம்", "நாகவம்"};
    static final String[] KARANA_EN = {"Kimstughna", "Bava", "Balava", "Kaulava", "Taitula", "Karasai", "Vanisai", "Bhadra",
            "Shakuni", "Chatushpada", "Naga"};
    static final String[] VARA_TA = {"ஞாயிறு", "திங்கள்", "செவ்வாய்", "புதன்", "வியாழன்", "வெள்ளி", "சனி"};
    static final String[] VARA_EN = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"};
    static final String[] VARA_SKT = {"Ravivara", "Somavara", "Mangalavara", "Budhavara", "Guruvara", "Shukravara", "Shanivara"};
    static final String[] GREG_TA = {"ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்", "ஜூலை", "ஆகஸ்ட்",
            "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"};
    static final String[] GREG_EN = {"January", "February", "March", "April", "May", "June", "July", "August",
            "September", "October", "November", "December"};
    static final String[] CYCLE_EN = {"Prabhava", "Vibhava", "Shukla", "Pramodoota", "Prajotpatti", "Angirasa", "Srimukha", "Bhava", "Yuva", "Dhata",
            "Ishvara", "Bahudhanya", "Pramadi", "Vikrama", "Vrisha", "Chitrabhanu", "Svabhanu", "Tarana", "Parthiva", "Vyaya",
            "Sarvajit", "Sarvadhari", "Virodhi", "Vikruti", "Khara", "Nandana", "Vijaya", "Jaya", "Manmatha", "Durmukhi",
            "Hevilambi", "Vilambi", "Vikari", "Sharvari", "Plava", "Shubhakrit", "Shobhakrit", "Krodhi", "Vishvavasu", "Parabhava",
            "Plavanga", "Kilaka", "Saumya", "Sadharana", "Virodhikrit", "Paridhavi", "Pramadicha", "Ananda", "Rakshasa", "Nala",
            "Pingala", "Kalayukti", "Siddharthi", "Raudri", "Durmati", "Dundubhi", "Rudhirodgari", "Raktakshi", "Krodhana", "Akshaya"};
    static final String[] CYCLE_TA = {"பிரபவ", "விபவ", "சுக்ல", "பிரமோதூத", "பிரசோற்பத்தி", "ஆங்கீரச", "ஸ்ரீமுக", "பவ", "யுவ", "தாது",
            "ஈஸ்வர", "வெகுதானிய", "பிரமாதி", "விக்கிரம", "விஷு", "சித்திரபானு", "சுபானு", "தாரண", "பார்த்திப", "விய",
            "சர்வஜித்", "சர்வதாரி", "விரோதி", "விகிருதி", "கர", "நந்தன", "விஜய", "ஜய", "மன்மத", "துன்முகி",
            "ஹேவிளம்பி", "விளம்பி", "விகாரி", "சார்வரி", "பிலவ", "சுபகிருது", "சோபகிருது", "குரோதி", "விசுவாவசு", "பராபவ",
            "பிலவங்க", "கீலக", "சௌமிய", "சாதாரண", "விரோதிகிருது", "பரிதாபி", "பிரமாதீச", "ஆனந்த", "ராட்சச", "நள",
            "பிங்கள", "காளயுக்தி", "சித்தார்த்தி", "ரௌத்திரி", "துன்மதி", "துந்துபி", "ருத்ரோத்காரி", "ரக்தாட்சி", "குரோதன", "அட்சய"};

    private static final Map<String, String[]> WORDS = new HashMap<>();

    static {
        pair(RASI_TA, RASI_EN);
        pair(NAK_TA, NAK_EN);
        pair(PLANET_TA, PLANET_EN);
        pair(TITHI_TA, TITHI_EN);
        pair(YOGA_TA, YOGA_EN);
        pair(KARANA_TA, KARANA_EN);
        pair(VARA_TA, VARA_EN);
        put("மிருகசீரிஷம்", "Mrigashira");
        put("வியாழன்", "Thursday");
        put("அமாவாசை", "Amavasya");
        put("சுக்ல பக்ஷம்", "Shukla Paksha");
        put("கிருஷ்ண பக்ஷம்", "Krishna Paksha");
        // Primary status labels from the Swiss Vedic engine.
        // Keep Website and Native Android English terminology identical.
        put("உச்சம்", "Exaltation");
        put("நீசம்", "Debilitation");
        put("சமம்", "Neutral");
        put("நட்பு", "Friend");
        put("பகை", "Enemy");
        put("ஆட்சி", "Own Sign");
        put("மூலத்திரிகோணம்", "Moolatrikona");
        // Detailed dignity values and legacy aliases remain supported.
        put("உச்ச ராசி", "Exalted Sign");
        put("நீச ராசி", "Debilitated Sign");
        put("நடுநிலை", "Neutral");
        put("சுய ராசி", "Own Sign");
        put("Maandi", "Maandi");
        // Engine Hora names arrive in English.
        for (int i = 0; i < PLANET_EN.length; i++) {
            String[] pair = new String[]{PLANET_TA[i], PLANET_EN[i]};
            WORDS.put(PLANET_EN[i], pair);
            WORDS.put(PLANET_EN[i].toLowerCase(Locale.ROOT), pair);
        }
        WORDS.put("Thursday", new String[]{"வியாழன்", "Thursday"});
    }

    private HoroscopeText() {}

    private static void pair(String[] ta, String[] en) {
        for (int i = 0; i < ta.length; i++) put(ta[i], en[i]);
    }

    private static void put(String ta, String en) {
        // Preserve an existing canonical pair when adding a Tamil spelling alias.
        String[] pair = WORDS.get(ta);
        if (pair == null) {
            pair = new String[]{ta, en};
            WORDS.put(ta, pair);
        }
        // Engine output may already be English when an older result is re-rendered.
        // Index both spellings so every language switch works on the same result.
        WORDS.putIfAbsent(en, pair);
        WORDS.putIfAbsent(en.toLowerCase(Locale.ROOT), pair);
    }

    /** Returns a data word (rasi, nakshatra, planet, panchang element) in the selected language. */
    static String word(String raw, boolean english) {
        if (raw == null) return "—";
        String value = raw.trim();
        String[] pairValue = WORDS.get(value);
        if (pairValue == null) pairValue = WORDS.get(value.toLowerCase(Locale.ROOT));
        if (pairValue == null) return value.isEmpty() ? "—" : value;
        return english ? pairValue[1] : pairValue[0];
    }

    static int rasiIndex(String raw) {
        if (raw == null) return -1;
        String value = raw.trim();
        for (int i = 0; i < 12; i++) if (RASI_TA[i].equals(value) || RASI_EN[i].equalsIgnoreCase(value)) return i;
        return -1;
    }

    static int planetIndex(String raw) {
        if (raw == null) return -1;
        String value = raw.trim();
        for (int i = 0; i < PLANET_TA.length; i++) {
            if (PLANET_TA[i].equals(value) || PLANET_EN[i].equalsIgnoreCase(value)) return i;
        }
        if ("Lagna".equalsIgnoreCase(value) || "As".equalsIgnoreCase(value)) return 10;
        return -1;
    }

    static String planetShort(String raw, boolean english) {
        int index = planetIndex(raw);
        if (index < 0) return raw == null ? "" : raw;
        return english ? SHORT_EN[index] : SHORT_TA[index];
    }

    static String rasi(int index, boolean english) {
        if (index < 0 || index > 11) return "—";
        return english ? RASI_EN[index] : RASI_TA[index];
    }

    static String tithi(int number, boolean english) {
        if (number < 1 || number > 30) return "—";
        if (number == 30) return english ? "Amavasya" : "அமாவாசை";
        int i = (number - 1) % 15;
        return english ? TITHI_EN[i] : TITHI_TA[i];
    }

    static String paksha(int tithiNumber, boolean english) {
        boolean shukla = tithiNumber >= 1 && tithiNumber <= 15;
        if (english) return shukla ? "Shukla Paksha" : "Krishna Paksha";
        return shukla ? "சுக்ல பக்ஷம்" : "கிருஷ்ண பக்ஷம்";
    }

    static String yoga(int number, boolean english) {
        if (number < 1 || number > 27) return "—";
        return english ? YOGA_EN[number - 1] : YOGA_TA[number - 1];
    }

    /** Karana number 1–60 in the classical 60-half-tithi sequence. */
    static String karana(int number, boolean english) {
        if (number < 1 || number > 60) return "—";
        int index;
        if (number == 1) index = 0;
        else if (number >= 58) index = number - 50;
        else index = ((number - 2) % 7) + 1;
        return english ? KARANA_EN[index] : KARANA_TA[index];
    }

    static String nakshatra(int number, boolean english) {
        if (number < 1 || number > 27) return "—";
        return english ? NAK_EN[number - 1] : NAK_TA[number - 1];
    }

    static String month(int month1, boolean english) {
        if (month1 < 1 || month1 > 12) return "—";
        return english ? GREG_EN[month1 - 1] : GREG_TA[month1 - 1];
    }

    /** Degrees within a sign as DD°MM′SS″. */
    static String dms(double longitude) {
        if (Double.isNaN(longitude) || Double.isInfinite(longitude)) return "—";
        double inSign = ((longitude % 30) + 30) % 30;
        int totalSeconds = (int) Math.round(inSign * 3600.0);
        if (totalSeconds >= 30 * 3600) totalSeconds = 30 * 3600 - 1;
        int d = totalSeconds / 3600, m = (totalSeconds % 3600) / 60, s = totalSeconds % 60;
        return String.format(Locale.US, "%02d°%02d′%02d″", d, m, s);
    }

    /** Sign count plus degrees, e.g. 4s 26°48′56″ (as on the website Bhava table). */
    static String signDms(double longitude) {
        if (Double.isNaN(longitude) || Double.isInfinite(longitude)) return "—";
        double value = ((longitude % 360) + 360) % 360;
        return ((int) Math.floor(value / 30)) + "s " + dms(value);
    }

    static String number(double value, int decimals) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return "—";
        return String.format(Locale.US, "%." + decimals + "f", value);
    }
}
