package in.smvastroservices.astrologer;

import org.json.JSONObject;
import java.util.Iterator;

/** Normalizes public astrologer profile aliases so each detail appears only once on Native ASTRO screens. */
final class AstroNativeProfileView {
    private AstroNativeProfileView() { }

    static JSONObject singleBiography(JSONObject source) {
        if (source == null) return new JSONObject();
        String biography = first(source, "profileDescription", "bio", "about", "description");
        String expertise = first(source, "expertise", "specialization", "speciality", "specialty");
        Object experience = firstValue(source, "experience", "experienceYears", "yearsOfExperience", "yearsExperience");
        JSONObject result = new JSONObject();
        try {
            Iterator<String> keys = source.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                if (isBiographyAlias(key) || isExpertiseAlias(key) || isExperienceAlias(key)) continue;
                result.put(key, source.opt(key));
            }
            if (!biography.isEmpty()) result.put("profileDescription", biography);
            if (!expertise.isEmpty()) result.put("expertise", expertise);
            if (experience != null) result.put("experience", experience);
        } catch (Exception ignored) { }
        return result;
    }

    private static boolean isBiographyAlias(String key) {
        return "profileDescription".equals(key) || "bio".equals(key)
                || "about".equals(key) || "description".equals(key);
    }

    private static boolean isExpertiseAlias(String key) {
        return "expertise".equals(key) || "specialization".equals(key)
                || "speciality".equals(key) || "specialty".equals(key);
    }

    private static boolean isExperienceAlias(String key) {
        return "experience".equals(key) || "experienceYears".equals(key)
                || "yearsOfExperience".equals(key) || "yearsExperience".equals(key);
    }

    private static String first(JSONObject source, String... keys) {
        for (String key : keys) {
            String value = source.optString(key, "").trim();
            if (!value.isEmpty() && !"null".equalsIgnoreCase(value)) return value;
        }
        return "";
    }

    private static Object firstValue(JSONObject source, String... keys) {
        for (String key : keys) {
            Object value = source.opt(key);
            if (value == null || value == JSONObject.NULL) continue;
            String text = String.valueOf(value).trim();
            if (!text.isEmpty() && !"null".equalsIgnoreCase(text)) return value;
        }
        return null;
    }
}
