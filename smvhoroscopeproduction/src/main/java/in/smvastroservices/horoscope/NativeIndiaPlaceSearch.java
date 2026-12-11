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
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Fast on-device India birthplace lookup for the standalone Horoscope APK.
 * The packaged GeoNames data remains complete (557,995 records). Only the
 * first-letter shard needed by the query is read, normalized and indexed once.
 * Subsequent keystrokes use a two-character inverted index rather than
 * normalizing and scanning every JSON row again.
 */
final class NativeIndiaPlaceSearch {
    private static final String ASSET_ROOT = "native/places/india/";
    private static final Object CACHE_LOCK = new Object();
    private static volatile IndexedShard cachedShard;

    private NativeIndiaPlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String needle = normalize(query);
        if (needle.length() < 2) return new ArrayList<>();

        IndexedShard shard = loadShard(context, shardKey(needle));
        int limit = Math.max(1, Math.min(70, requestedLimit));
        List<IndexedPlace> candidates = shard.byBigram.get(needle.substring(0, 2));
        if (candidates == null || candidates.isEmpty()) return new ArrayList<>();

        List<Match> matches = new ArrayList<>();
        for (IndexedPlace place : candidates) {
            int score = score(place.name, needle);
            for (String alias : place.aliases) {
                if (score == 0) break;
                score = Math.min(score, score(alias, needle));
            }
            // Keep district/state matches, but rank them below locality-name matches.
            if (score > 2) {
                score = Math.min(score, score(place.district, needle) + 3);
                score = Math.min(score, score(place.state, needle) + 4);
            }
            if (score < 99) matches.add(new Match(place, score));
        }

        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong((Match item) -> item.place.population).reversed())
                .thenComparing(item -> item.place.name.toLowerCase(Locale.ROOT)));

        List<JSONObject> result = new ArrayList<>(Math.min(limit, matches.size()));
        for (int i = 0; i < Math.min(limit, matches.size()); i++) {
            IndexedPlace place = matches.get(i).place;
            result.add(new JSONObject()
                    .put("place", place.displayName)
                    .put("latitude", place.latitude)
                    .put("longitude", place.longitude)
                    .put("timezone", place.timezone)
                    .put("timezoneSource", "bundled-india-place-data")
                    .put("locationSource", "offline-india"));
        }
        return result;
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

            Map<String, List<IndexedPlace>> byBigram = new HashMap<>();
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

                String normalizedName = normalize(name);
                List<String> aliases = new ArrayList<>();
                JSONArray aliasRows = row.optJSONArray(8);
                if (aliasRows != null) {
                    for (int j = 0; j < aliasRows.length(); j++) {
                        String alias = normalize(aliasRows.optString(j, ""));
                        if (!alias.isEmpty() && !aliases.contains(alias)) aliases.add(alias);
                    }
                }
                String rawState = row.optString(2, "");
                String rawDistrict = row.optString(3, "");
                String state = normalize(rawState);
                String district = normalize(rawDistrict);
                String displayName = joinUnique(name, cleanAdmin(rawDistrict), cleanAdmin(rawState), "India");

                IndexedPlace place = new IndexedPlace(
                        normalizedName, aliases, district, state, displayName,
                        latitude, longitude, timezone, row.optLong(7, 0L));

                // A query can match anywhere in a place name/alias/admin field.
                // Index each distinct bigram once per place to retrieve only candidates.
                Set<String> grams = new LinkedHashSet<>();
                addBigrams(grams, normalizedName);
                for (String alias : aliases) addBigrams(grams, alias);
                addBigrams(grams, district);
                addBigrams(grams, state);
                for (String gram : grams) {
                    List<IndexedPlace> bucket = byBigram.get(gram);
                    if (bucket == null) {
                        bucket = new ArrayList<>();
                        byBigram.put(gram, bucket);
                    }
                    bucket.add(place);
                }
            }

            current = new IndexedShard(key, byBigram);
            cachedShard = current;
            return current;
        }
    }

    private static void addBigrams(Set<String> target, String value) {
        if (value == null || value.length() < 2) return;
        for (int i = 0; i < value.length() - 1; i++) {
            target.add(value.substring(i, i + 2));
        }
    }

    private static String shardKey(String value) {
        int first = value.codePointAt(0);
        if (first >= 'a' && first <= 'z') return new String(Character.toChars(first));
        if (first >= 0x0B80 && first <= 0x0BFF) return "ta";
        return "other";
    }

    private static int score(String candidate, String query) {
        if (candidate == null || candidate.isEmpty()) return 99;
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

    private static final class IndexedShard {
        final String key;
        final Map<String, List<IndexedPlace>> byBigram;

        IndexedShard(String key, Map<String, List<IndexedPlace>> byBigram) {
            this.key = key;
            this.byBigram = byBigram;
        }
    }

    private static final class IndexedPlace {
        final String name;
        final List<String> aliases;
        final String district;
        final String state;
        final String displayName;
        final double latitude;
        final double longitude;
        final String timezone;
        final long population;

        IndexedPlace(String name, List<String> aliases, String district, String state,
                     String displayName, double latitude, double longitude,
                     String timezone, long population) {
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
