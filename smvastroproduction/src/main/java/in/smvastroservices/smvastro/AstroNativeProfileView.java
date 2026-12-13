package in.smvastroservices.smvastro;

import org.json.JSONObject;
import java.util.Iterator;

/** Normalizes public astrologer biography aliases for Native ASTRO screens. */
final class AstroNativeProfileView {
    private AstroNativeProfileView() { }

    static JSONObject singleBiography(JSONObject source) {
        if (source == null) return new JSONObject();
        String biography = first(source, "profileDescription", "bio", "about", "description");
        JSONObject result = new JSONObject();
        try {
            Iterator<String> keys = source.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                if ("profileDescription".equals(key) || "bio".equals(key)
                        || "about".equals(key) || "description".equals(key)) continue;
                result.put(key, source.opt(key));
            }
            if (!biography.isEmpty()) result.put("profileDescription", biography);
        } catch (Exception ignored) { }
        return result;
    }

    private static String first(JSONObject source, String... keys) {
        for (String key : keys) {
            String value = source.optString(key, "").trim();
            if (!value.isEmpty() && !"null".equalsIgnoreCase(value)) return value;
        }
        return "";
    }
}
