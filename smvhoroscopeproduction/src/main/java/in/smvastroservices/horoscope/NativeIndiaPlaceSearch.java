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
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * On-device India birthplace lookup for the standalone Horoscope APK.
 * The complete 557,995-record GeoNames dataset remains packaged. Only the
 * relevant first-letter shard is parsed. The parsed rows are cached, and
 * ordinary English searches use lowercase comparisons (without running
 * Unicode normalization and regular expressions over every row).
 */
final class NativeIndiaPlaceSearch {
    private static final String ASSET_ROOT = "native/places/india/";
    private static final Object CACHE_LOCK = new Object();
    private static volatile IndexedShard cachedShard;

    private NativeIndiaPlaceSearch() {}

    private static final int MAX_QUERY_WORDS = 4;

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String[] tokens = queryTokens(query);
        if (tokens.length == 0) return new ArrayList<>();

        int limit = Math.max(1, Math.min(70, requestedLimit));
        Map<String, Match> byId = new LinkedHashMap<>();
        for (String key : shardKeys(tokens)) {
            IndexedShard shard = loadShard(context, key);
            for (IndexedPlace place : shard.places) {
                if (Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("Location search superseded.");
                }
                int score = scoreQuery(place, tokens);
                if (score >= 99) continue;
                String uniqueKey = place.id.isEmpty()
                        ? String.format(Locale.ROOT, "%.6f|%.6f", place.latitude, place.longitude)
                        : place.id;
                Match previous = byId.get(uniqueKey);
                if (previous == null || score < previous.score) {
                    byId.put(uniqueKey, new Match(place, score));
                }
            }
        }

        List<Match> matches = new ArrayList<>(byId.values());
        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong((Match item) -> item.place.population).reversed())
                .thenComparing(item -> item.place.name));

        List<JSONObject> result = new ArrayList<>(Math.min(limit, matches.size()));
        for (int i = 0; i < Math.min(limit, matches.size()); i++) {
            IndexedPlace place = matches.get(i).place;
            result.add(new JSONObject()
                    .put("place", place.displayName)
                    .put("latitude", place.latitude)
                    .put("longitude", place.longitude)
                    .put("timezone", place.timezone)
                    .put("timezoneSource", "bundled-india-place-data")
                    .put("locationSource", "offline-india")
                    .put("_searchScore", matches.get(i).score)
                    .put("_population", place.population));
        }
        return result;
    }

    private static String[] queryTokens(String query) {
        String normalized = normalize(query);
        if (normalized.isEmpty()) return new String[0];
        String[] tokens = normalized.split("\\s+");
        return tokens.length <= MAX_QUERY_WORDS ? tokens : new String[0];
    }

    private static Set<String> shardKeys(String[] tokens) {
        Set<String> keys = new LinkedHashSet<>();
        for (String token : tokens) {
            // "India" is implicit for every record in this India-only dataset.
            if (!"india".equals(token)) keys.add(shardKey(token));
        }
        return keys;
    }

    private static int scoreQuery(IndexedPlace place, String[] tokens) {
        int total = 0;
        for (String token : tokens) {
            int best = "india".equals(token) ? 0 : scoreNormalized(place.name, token);
            for (String alias : place.aliases) best = Math.min(best, scoreNormalized(alias, token));
            best = Math.min(best, scoreNormalized(place.district, token) + 3);
            best = Math.min(best, scoreNormalized(place.state, token) + 4);
            if (best >= 99) return 99;
            total += best;
        }
        return total;
    }

    private static int scoreNormalized(String candidate, String query) {
        if (candidate == null || candidate.isEmpty()) return 99;
        if (candidate.equals(query)) return 0;
        if (candidate.startsWith(query)) return 1;
        if (candidate.contains(" " + query)) return 2;
        if (candidate.contains(query)) return 3;
        return 99;
    }

    private static IndexedShard loadShard(Context context, String key) throws Exception {
        IndexedShard current = cachedShard;
        if (current != null && current.key.equals(key)) return current;
        synchronized (CACHE_LOCK) {
            current = cachedShard;
            if (current != null && current.key.equals(key)) return current;

            String asset = ASSET_ROOT + key + ".json";
            JSONArray rows;
            try (InputStream input = context.getAssets().open(asset);
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[32 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                rows = new JSONArray(output.toString(StandardCharsets.UTF_8.name()));
            }

            List<IndexedPlace> places = new ArrayList<>(rows.length());
            for (int i = 0; i < rows.length(); i++) {
                if ((i & 1023) == 0 && Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("Location search superseded.");
                }
                JSONArray row = rows.optJSONArray(i);
                if (row == null || row.length() < 8) continue;

                String name = row.optString(1, "").trim();
                if (name.isEmpty()) continue;
                double latitude = row.optDouble(4, Double.NaN);
                double longitude = row.optDouble(5, Double.NaN);
                if (!Double.isFinite(latitude) || !Double.isFinite(longitude)
                        || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue;
                String timezone = row.optString(6, "").trim();
                if (timezone.isEmpty()) continue;

                List<String> aliases = new ArrayList<>();
                JSONArray aliasRows = row.optJSONArray(8);
                if (aliasRows != null) {
                    for (int j = 0; j < aliasRows.length(); j++) {
                        String alias = aliasRows.optString(j, "").trim().toLowerCase(Locale.ROOT);
                        if (!alias.isEmpty() && !aliases.contains(alias)) aliases.add(alias);
                    }
                }

                String rawState = row.optString(2, "");
                String rawDistrict = row.optString(3, "");
                String state = normalize(rawState);
                String district = normalize(rawDistrict);
                String displayName = joinUnique(name, cleanAdmin(rawDistrict), cleanAdmin(rawState), "India");

                places.add(new IndexedPlace(
                        row.optString(0, "").trim(), normalize(name), aliases, district, state, displayName,
                        latitude, longitude, timezone, row.optLong(7, 0L)));
            }

            current = new IndexedShard(key, places);
            cachedShard = current;
            cachedSearch = null;
            return current;
        }
    }

    private static String shardKey(String value) {
        int first = value.codePointAt(0);
        if (first >= 'a' && first <= 'z') return new String(Character.toChars(first));
        if (first >= 0x0B80 && first <= 0x0BFF) return "ta";
        return "other";
    }

    private static int scoreNormalized(String candidate, String query) {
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
            String key = clean.toLowerCase(Locale.ROOT);
            if (!clean.isEmpty() && !key.isEmpty()) unique.putIfAbsent(key, clean);
        }
        StringBuilder joined = new StringBuilder();
        for (String value : unique.values()) {
            if (joined.length() > 0) joined.append(", ");
            joined.append(value);
        }
        return joined.toString();
    }

    private static final class IndexedShard {
        final String key;
        final List<IndexedPlace> places;

        IndexedShard(String key, List<IndexedPlace> places) {
            this.key = key;
            this.places = places;
        }
    }

    private static final class IndexedPlace {
        final String id;
        final String name;
        final List<String> aliases;
        final String district;
        final String state;
        final String displayName;
        final double latitude;
        final double longitude;
        final String timezone;
        final long population;

        IndexedPlace(String id, String name, List<String> aliases, String district, String state,
                     String displayName, double latitude, double longitude,
                     String timezone, long population) {
            this.id = id;
            this.name = name;
            this.aliases = aliases;
            this.district = district;
            this.state = state;
            this.displayName = displayName;
            this.latitude = latitude;
            this.longitude = longitude;
            this.timezone = timezone;
            this.population = population;
        }
    }

    private static final class Match {
        final IndexedPlace place;
        final int score;

        Match(IndexedPlace place, int score) {
            this.place = place;
            this.score = score;
        }
    }
}
