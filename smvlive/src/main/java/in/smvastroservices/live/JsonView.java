package in.smvastroservices.live;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Iterator;

/** Renders arbitrary backend JSON as readable native cards (used for read-only dashboard data). */
public final class JsonView {
    private JsonView() { }

    public static void records(Kit kit, JSONArray array, String emptyText, int limit) {
        if (array == null || array.length() == 0) { kit.note(emptyText); return; }
        int n = Math.min(array.length(), limit);
        for (int i = 0; i < n; i++) {
            Object item = array.opt(i);
            kit.note(item instanceof JSONObject ? flat((JSONObject) item) : String.valueOf(item));
        }
        if (array.length() > n) kit.small((array.length() - n) + " கூடுதல் பதிவுகள் உள்ளன.");
    }

    /** "Key: value" lines for primitive fields, compact JSON for nested ones; secrets and photo blobs are skipped. */
    public static String flat(JSONObject o) {
        StringBuilder b = new StringBuilder();
        Iterator<String> keys = o.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            String lower = key.toLowerCase();
            if (lower.contains("photo") || lower.contains("token") || lower.contains("secret") || lower.contains("signature")) continue;
            Object v = o.opt(key);
            if (v == null || v == JSONObject.NULL) continue;
            String text = v instanceof JSONObject || v instanceof JSONArray ? v.toString() : String.valueOf(v);
            if (text.isEmpty()) continue;
            if (text.length() > 300) text = text.substring(0, 300) + "…";
            if (b.length() > 0) b.append('\n');
            b.append(Kit.readable(key)).append(": ").append(text);
        }
        return b.length() == 0 ? "—" : b.toString();
    }

    public static void object(Kit kit, JSONObject data, int depth) {
        Iterator<String> keys = data.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            Object v = data.opt(key);
            if (v == null || v == JSONObject.NULL || "success".equals(key) || "ok".equals(key)) continue;
            if (v instanceof JSONArray) { kit.heading(Kit.readable(key)); records(kit, (JSONArray) v, "பதிவுகள் எதுவும் இல்லை.", 25); }
            else if (v instanceof JSONObject && depth < 2) { kit.heading(Kit.readable(key)); kit.note(flat((JSONObject) v)); }
            else kit.small(Kit.readable(key) + ": " + v);
        }
    }
}
