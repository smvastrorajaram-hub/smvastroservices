package in.smvastroservices.horoscope;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * On-device India birthplace lookup for the standalone Horoscope APK.
 * It reads only the first-letter GeoNames shard needed by the current query;
 * the complete 557,995-record database is packaged as app assets at build time.
 */
final class NativeIndiaPlaceSearch {
    private static final String ASSET_ROOT = "native/places/india/";
    private static final Map<String, JSONArray> SHARDS = new ConcurrentHashMap<>();

    private NativeIndiaPlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String needle = normalize(query);
        if (needle.length() < 2) return new ArrayList<>();

        String shardKey = shardKey(needle);
        JSONArray rows = loadShard(context, shardKey);
        int limit = Math.max(1, Math.min(70, requestedLimit));
        List<Match> matches = new ArrayList<>();

        for (int i = 0; i < rows.length(); i++) {
            JSONArray row = rows.optJSONArray(i);
            if (row == null || row.length() < 8) continue;
            String name = row.optString(1, "").trim();
            if (name.isEmpty()) continue;

            int score = score(normalize(name), needle);
            JSONArray aliases = row.optJSONArray(8);
            if (aliases != null) {
                for (int j = 0; j < aliases.length() && score > 0; j++) {
                    score = Math.min(score, score(normalize(aliases.optString(j, "")), needle));
                }
            }
            // District/state searches are useful too, but remain below exact locality matches.
            if (score > 2) {
                score = Math.min(score, score(normalize(row.optString(3, "")), needle) + 3);
                score = Math.min(score, score(normalize(row.optString(2, "")), needle) + 4);
            }
            if (score >= 99) continue;

            double latitude = row.optDouble(4, Double.NaN);
            double longitude = row.optDouble(5, Double.NaN);
            if (!Double.isFinite(latitude) || !Double.isFinite(longitude)
                    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue;

            String timezone = row.optString(6, "").trim();
            if (timezone.isEmpty()) continue;

            String state = cleanAdmin(row.optString(2, ""));
            String district = cleanAdmin(row.optString(3, ""));
            String place = joinUnique(name, district, state, "India");
            JSONObject value = new JSONObject()
                    .put("place", place)
                    .put("latitude", latitude)
                    .put("longitude", longitude)
                    .put("timezone", timezone)
                    .put("timezoneSource", "bundled-india-place-data")
                    .put("locationSource", "offline-india");
            matches.add(new Match(value, score, row.optLong(7, 0L), name));
        }

        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong((Match item) -> item.population).reversed())
                .thenComparing(item -> item.name.toLowerCase(Locale.ROOT)));
        List<JSONObject> result = new ArrayList<>();
        for (int i = 0; i < Math.min(limit, matches.size()); i++) {
            result.add(matches.get(i).value);
        }
        return result;
    }

    private static JSONArray loadShard(Context context, String key) throws Exception {
        JSONArray cached = SHARDS.get(key);
        if (cached != null) return cached;
        synchronized (SHARDS) {
            cached = SHARDS.get(key);
            if (cached != null) return cached;
            String asset = ASSET_ROOT + key + ".json";
            try (InputStream input = context.getAssets().open(asset);
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[32 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                JSONArray loaded = new JSONArray(output.toString(StandardCharsets.UTF_8.name()));
                SHARDS.put(key, loaded);
                return loaded;
            }
        }
    }

    private static String shardKey(String value) {
        int first = value.codePointAt(0);
        if (first >= 'a' && first <= 'z') return new String(Character.toChars(first));
        if (first >= 0x0B80 && first <= 0x0BFF) return "ta";
        return "other";
    }

    private static int score(String candidate, String query) {
        if (candidate.isEmpty()) return 99;
        if (candidate.equals(query)) return 0;
        if (candidate.startsWith(query)) return 1;
        if (candidate.contains(" " + query)) return 2;
        if (candidate.contains(query)) return 3;
        return 99;
    }

    private static String normalize(String value) {
        return Normalizer.normalize(value == null ? "" : value, Normalizer.Form.NFKD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^\\p{L}\\p{N}]+", " ")
                .trim();
    }

    private static String cleanAdmin(String value) {
        return (value == null ? "" : value.trim())
                .replaceFirst("(?i)^(?:State of|Union Territory of)\\s+", "")
                .replaceFirst("(?i)\\s+district$", "")
                .trim();
    }

    private static String joinUnique(String... parts) {
        Map<String, String> unique = new LinkedHashMap<>();
        for (String part : parts) {
            String clean = part == null ? "" : part.trim();
            String key = normalize(clean);
            if (!clean.isEmpty() && !key.isEmpty()) unique.putIfAbsent(key, clean);
        }
        StringBuilder joined = new StringBuilder();
        for (String value : unique.values()) {
            if (joined.length() > 0) joined.append(", ");
            joined.append(value);
        }
        return joined.toString();
    }

    private static final class Match {
        final JSONObject value;
        final int score;
        final long population;
        final String name;

        Match(JSONObject value, int score, long population, String name) {
            this.value = value;
            this.score = score;
            this.population = population;
            this.name = name;
        }
    }
}
