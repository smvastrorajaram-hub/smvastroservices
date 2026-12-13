package in.smvastroservices.live;

import android.widget.LinearLayout;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;
import java.util.Locale;

/**
 * Renders backend JSON as readable native record cards: a title (with photo), status chips,
 * star ratings, quoted review text and tidy label / value rows. Secrets and raw photo data are never printed.
 */
public final class JsonView {
    private JsonView() { }

    private static final String[] TITLE_KEYS = {"title", "name", "customerName", "astrologerName", "displayName", "offerName", "label", "bankName", "question", "topic"};
    private static final String[] SUBTITLE_KEYS = {"expertise", "specialization", "email", "mobile", "phone"};
    private static final String[] CHIP_KEYS = {"status", "paymentStatus", "commissionStatus", "state", "mode", "type", "availabilityStatus", "quizStatus"};
    private static final String[] PARAGRAPH_KEYS = {"review", "comment", "feedback", "answer", "message", "reason", "bio", "about", "description", "profileDescription"};
    private static final int MAX_ROWS = 16;

    // ------------------------------------------------------------------ lists
    public static void records(Kit kit, JSONArray array, String emptyText, int limit) {
        if (array == null || array.length() == 0) { kit.note(emptyText == null || emptyText.isEmpty() ? "No records found." : emptyText); return; }
        batch(kit, array, 0, Math.max(1, limit));
    }

    private static void batch(final Kit kit, final JSONArray array, int start, final int size) {
        int end = Math.min(array.length(), start + size);
        for (int i = start; i < end; i++) {
            Object item = structured(array.opt(i));
            if (item instanceof JSONObject) card(kit, (JSONObject) item);
            else if (item instanceof JSONArray) {
                kit.note(((JSONArray) item).length() + " items");
            } else if (item != null && item != JSONObject.NULL) {
                String text = display("item", item);
                if (!text.isEmpty()) kit.note(text);
            }
        }
        if (end < array.length()) {
            final int next = end;
            kit.buttonOnce("Show more (" + (array.length() - end) + ")", () -> batch(kit, array, next, size));
        }
    }

    /** Whole response: plain values become one summary card, lists and objects get a heading and cards. */
    public static void object(Kit kit, JSONObject data, int depth) {
        LinearLayout summary = null;
        Iterator<String> keys = data.keys();
        List<String> complex = new ArrayList<>();
        Map<String, Object> structuredValues = new LinkedHashMap<>();
        while (keys.hasNext()) {
            String key = keys.next();
            Object raw = data.opt(key);
            if (raw == null || raw == JSONObject.NULL || "success".equals(key) || "ok".equals(key) || hidden(key)) continue;
            Object value = structured(raw);
            if (value instanceof JSONArray || value instanceof JSONObject) {
                complex.add(key);
                structuredValues.put(key, value);
                continue;
            }
            String text = display(key, value);
            if (text.isEmpty()) continue;
            if (summary == null) summary = kit.recordBox();
            kit.addRow(summary, label(key), text, null);
        }
        if (summary == null && complex.isEmpty()) kit.note("No records found.");
        for (String key : complex) {
            Object value = structuredValues.get(key);
            if (value instanceof JSONArray) {
                kit.heading(Kit.readable(key));
                records(kit, (JSONArray) value, "No records found.", 20);
            } else if (value instanceof JSONObject && depth < 3) {
                kit.heading(Kit.readable(key));
                card(kit, (JSONObject) value);
            }
        }
    }

    /** Kept for screens that still want a plain text summary of one record. */
    public static String flat(JSONObject o) {
        StringBuilder b = new StringBuilder();
        Iterator<String> keys = o.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            if (hidden(key)) continue;
            Object v = o.opt(key);
            if (v == null || v == JSONObject.NULL || v instanceof JSONObject || v instanceof JSONArray) continue;
            String text = display(key, v);
            if (text.isEmpty()) continue;
            if (b.length() > 0) b.append('\n');
            b.append(label(key)).append(": ").append(text);
        }
        return b.length() == 0 ? "\u2014" : b.toString();
    }

    // ------------------------------------------------------------------ one record
    public static LinearLayout card(Kit kit, JSONObject o) {
        LinearLayout box = kit.recordBox();
        fill(kit, box, o);
        return box;
    }

    /** Fills an existing record box so a screen can add its own buttons afterwards. */
    public static void fill(Kit kit, LinearLayout box, JSONObject o) {
        String titleKey = firstKey(o, TITLE_KEYS);
        String title = titleKey == null ? "" : clean(o.optString(titleKey));
        String photo = photoOf(o);
        List<String> used = new ArrayList<>();
        if (titleKey != null) used.add(titleKey);
        StringBuilder subtitle = new StringBuilder();
        for (String key : SUBTITLE_KEYS) {
            String value = clean(o.optString(key));
            if (value.isEmpty() || key.equals(titleKey)) continue;
            if (subtitle.length() > 0) subtitle.append(" \u2022 ");
            subtitle.append(value);
            used.add(key);
            if (subtitle.length() > 60) break;
        }
        String experience = clean(o.optString("experience"));
        if (!experience.isEmpty()) {
            if (subtitle.length() > 0) subtitle.append(" \u2022 ");
            subtitle.append(experience).append(" yrs");
            used.add("experience");
        }
        if (title.isEmpty()) title = fallbackTitle(o);
        if (title.length() > 90) title = title.substring(0, 90) + "\u2026";
        kit.addTitleRow(box, title, subtitle.toString(), photo, !photo.isEmpty() || looksLikePerson(o));

        List<String> chips = new ArrayList<>();
        List<Integer> tones = new ArrayList<>();
        for (String key : CHIP_KEYS) {
            if (key.equals(titleKey)) continue;
            String value = clean(o.optString(key));
            if (value.isEmpty() || value.length() > 28) continue;
            used.add(key);
            String pretty = Kit.readable(value);
            if (chips.contains(pretty)) continue;
            chips.add(pretty);
            tones.add(tone(value));
        }
        kit.addChips(box, chips, tones);

        String rating = clean(o.optString("rating"));
        if (rating.isEmpty()) rating = clean(o.optString("averageRating"));
        if (!rating.isEmpty()) {
            String reviews = clean(o.optString("reviewCount"));
            if (reviews.isEmpty()) reviews = clean(o.optString("reviewsCount"));
            kit.addStars(box, rating, reviews);
            used.add("rating"); used.add("averageRating"); used.add("reviewCount"); used.add("reviewsCount");
        }

        for (String key : PARAGRAPH_KEYS) {
            if (used.contains(key) || key.equals(titleKey)) continue;
            Object rawValue = structured(o.opt(key));
            String value;
            if (rawValue instanceof JSONObject) value = summarize((JSONObject) rawValue);
            else if (rawValue instanceof JSONArray) value = ((JSONArray) rawValue).length() + " items";
            else value = clean(rawValue == null || rawValue == JSONObject.NULL ? "" : String.valueOf(rawValue));
            if (value.isEmpty()) continue;
            kit.addParagraph(box, value.length() > 400 ? value.substring(0, 400) + "\u2026" : value);
            used.add(key);
        }
        if (titleKey != null && "question".equals(titleKey) && clean(o.optString("question")).length() > 90) {
            kit.addParagraph(box, clean(o.optString("question")));
        }

        int rows = 0, skipped = 0;
        String ref = "";
        Iterator<String> keys = o.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            if (used.contains(key) || hidden(key) || isPhotoKey(key)) continue;
            Object v = o.opt(key);
            if (v == null || v == JSONObject.NULL) continue;
            if (isReferenceKey(key)) {
                String id = clean(String.valueOf(v));
                if (ref.isEmpty() && ("id".equals(key) || key.endsWith("Id"))) ref = id;
                continue;
            }
            if (key.endsWith("Paise") && o.has(key.substring(0, key.length() - 5))) continue;
            String text = key.endsWith("Paise") ? moneyFromPaise(v) : display(key, v);
            if (text.isEmpty()) continue;
            if (rows >= MAX_ROWS) { skipped++; continue; }
            String full = String.valueOf(v);
            kit.addRow(box, key.endsWith("Paise") ? label(key.substring(0, key.length() - 5)) : label(key), text, text.length() > 60 ? full : null);
            rows++;
        }
        if (skipped > 0) kit.addRow(box, "More", skipped + " more details", null);
        if (!ref.isEmpty()) kit.addRow(box, "Reference", shorten(ref), ref);
    }

    // ------------------------------------------------------------------ helpers
    private static String firstKey(JSONObject o, String[] keys) {
        for (String key : keys) {
            if (o.has(key) && !o.isNull(key) && !clean(o.optString(key)).isEmpty()) return key;
        }
        return null;
    }

    private static String fallbackTitle(JSONObject o) {
        for (String key : new String[]{"type", "source", "mode", "sourceType"}) {
            String value = clean(o.optString(key));
            if (!value.isEmpty()) return Kit.readable(value);
        }
        return "Details";
    }

    private static boolean looksLikePerson(JSONObject o) {
        return o.has("name") || o.has("customerName") || o.has("astrologerName") || o.has("expertise") || o.has("specialization");
    }

    static String photoOf(JSONObject o) {
        Iterator<String> keys = o.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            if (!isPhotoKey(key)) continue;
            String value = o.optString(key, "");
            if (value.startsWith("data:image") || value.startsWith("https://") || value.startsWith("http://")) return value;
        }
        return "";
    }

    private static boolean isPhotoKey(String key) {
        String lower = key.toLowerCase(Locale.US);
        return lower.contains("photo") || lower.contains("avatar") || lower.equals("image") || lower.contains("imageurl");
    }

    private static boolean hidden(String key) {
        String lower = key.toLowerCase(Locale.US);
        return isPhotoKey(key) || lower.contains("token") || lower.contains("secret") || lower.contains("signature")
                || lower.contains("password") || lower.contains("webhook") || lower.equals("uid")
                || lower.equals("updatedby") || lower.equals("createdby") || lower.equals("actoruid")
                || lower.equals("owneruid") || lower.equals("firebaseuid") || lower.equals("internaluid")
                || lower.equals("debug") || lower.equals("stacktrace") || lower.equals("rawresponse")
                || lower.contains("firebase") || lower.contains("error") || lower.equals("metadata")
                || lower.equals("payload") || lower.equals("raw");
    }

    private static boolean isReferenceKey(String key) {
        return "id".equals(key) || key.endsWith("Id") || key.endsWith("Uid") || key.endsWith("uid");
    }

    private static String label(String key) {
        String readable = Kit.readable(key);
        return readable.replace(" Paise", "");
    }

    private static String clean(String value) {
        if (value == null) return "";
        String v = value.trim();
        return "null".equals(v) ? "" : v;
    }

    private static String shorten(String id) {
        return id.length() <= 22 ? id : id.substring(0, 10) + "\u2026" + id.substring(id.length() - 8);
    }

    private static int tone(String raw) {
        String v = raw.toLowerCase(Locale.US);
        if (v.contains("pending") || v.contains("ringing") || v.contains("busy") || v.contains("processing")
                || v.contains("scheduled") || v.contains("preparing") || v.contains("connecting") || v.contains("awaiting")
                || v.contains("not_attempted") || v.contains("new")) return Kit.TONE_WARN;
        if (v.contains("reject") || v.contains("fail") || v.contains("cancel") || v.contains("expire") || v.contains("offline")
                || v.contains("declin") || v.contains("disabled") || v.contains("suspend") || v.contains("error")) return Kit.TONE_BAD;
        if (v.contains("approved") || v.contains("active") || v.contains("online") || v.contains("complete") || v.contains("paid")
                || v.contains("credited") || v.contains("success") || v.contains("verified") || v.contains("accepted")
                || v.contains("enabled") || v.contains("passed") || v.contains("answered") || v.contains("resolved")) return Kit.TONE_GOOD;
        return Kit.TONE_NEUTRAL;
    }

    private static boolean looksMoney(String key) {
        String k = key.toLowerCase(Locale.US);
        if (k.contains("percent") || k.contains("count") || k.contains("status") || k.contains("minute") || k.contains("words")
                || k.contains("limit") || k.contains("rating") || k.contains("year") || k.contains("experience")) return false;
        return k.contains("amount") || k.contains("price") || k.contains("balance") || k.contains("earning") || k.contains("fee")
                || k.contains("credit") || k.contains("gross") || k.contains("payout") || k.contains("total") || k.contains("rate")
                || k.contains("reserved") || k.contains("available") || k.contains("cost");
    }

    private static String money(double value) {
        return Math.abs(value - Math.rint(value)) < 0.005 ? String.format(Locale.US, "\u20B9%.0f", value) : String.format(Locale.US, "\u20B9%.2f", value);
    }

    private static String moneyFromPaise(Object v) {
        try { return money(Double.parseDouble(String.valueOf(v)) / 100d); } catch (Exception e) { return String.valueOf(v); }
    }

    /** One readable line for a value: dates, money, percentages, yes/no and small nested data. */
    private static String display(String key, Object v) {
        if (v == null || v == JSONObject.NULL) return "";
        Object parsed = structured(v);
        if (parsed instanceof JSONObject) return summarize((JSONObject) parsed);
        if (parsed instanceof JSONArray) return ((JSONArray) parsed).length() + " items";
        if (v instanceof Boolean) return ((Boolean) v) ? "Yes" : "No";
        if (v instanceof JSONArray) {
            JSONArray array = (JSONArray) v;
            if (array.length() == 0) return "";
            boolean simple = true;
            for (int i = 0; i < array.length(); i++) if (array.opt(i) instanceof JSONObject || array.opt(i) instanceof JSONArray) simple = false;
            if (!simple) return array.length() + " items";
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < array.length() && i < 8; i++) { if (b.length() > 0) b.append(", "); b.append(String.valueOf(array.opt(i))); }
            return b.toString();
        }
        if (v instanceof JSONObject) {
            JSONObject nested = (JSONObject) v;
            StringBuilder b = new StringBuilder();
            Iterator<String> keys = nested.keys();
            int n = 0;
            while (keys.hasNext() && n < 4) {
                String k = keys.next();
                Object child = nested.opt(k);
                if (hidden(k) || child == null || child == JSONObject.NULL || child instanceof JSONObject || child instanceof JSONArray) continue;
                String t = display(k, child);
                if (t.isEmpty()) continue;
                if (b.length() > 0) b.append(", ");
                b.append(Kit.readable(k)).append(' ').append(t);
                n++;
            }
            return b.toString();
        }
        String text = clean(String.valueOf(v));
        if (text.isEmpty()) return "";
        String lower = key.toLowerCase(Locale.US);
        if (text.matches("^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}.*")) return prettyDate(text);
        if ("true".equalsIgnoreCase(text)) return "Yes";
        if ("false".equalsIgnoreCase(text)) return "No";
        if ((v instanceof Number || text.matches("^-?\\d+(\\.\\d+)?$"))) {
            if (lower.contains("percent")) return text + "%";
            if (looksMoney(key)) { try { return money(Double.parseDouble(text)); } catch (Exception ignored) { } }
        }
        if (text.length() > 220) text = text.substring(0, 220) + "\u2026";
        return text;
    }

    private static Object structured(Object value) {
        if (value instanceof JSONObject || value instanceof JSONArray) return value;
        if (!(value instanceof String)) return value;
        String text = ((String) value).trim();
        if (text.length() < 2 || !((text.startsWith("{") && text.endsWith("}"))
                || (text.startsWith("[") && text.endsWith("]")))) return value;
        try {
            if (text.startsWith("{")) return new JSONObject(text);
            return new JSONArray(text);
        } catch (Exception ignored) { return value; }
    }

    private static String summarize(JSONObject object) {
        StringBuilder out = new StringBuilder();
        Iterator<String> keys = object.keys();
        int count = 0;
        while (keys.hasNext() && count < 6) {
            String key = keys.next();
            if (hidden(key) || isReferenceKey(key)) continue;
            Object value = object.opt(key);
            if (value == null || value == JSONObject.NULL || value instanceof JSONObject || value instanceof JSONArray) continue;
            String text = display(key, value);
            if (text.isEmpty()) continue;
            if (out.length() > 0) out.append(" · ");
            out.append(label(key)).append(": ").append(text);
            count++;
        }
        if (out.length() > 220) return out.substring(0, 217) + "...";
        return out.length() == 0 ? "Details available" : out.toString();
    }

    private static String prettyDate(String value) {
        try {
            String s = value.replaceAll("\\.\\d+", "");
            Date date;
            if (s.matches(".*(Z|[+-]\\d\\d:\\d\\d)$")) date = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.US).parse(s);
            else date = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).parse(s.length() > 19 ? s.substring(0, 19) : s);
            return new SimpleDateFormat("d MMM yyyy, h:mm a", Locale.getDefault()).format(date);
        } catch (Exception error) {
            return value;
        }
    }
}