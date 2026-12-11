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

/**
 * On-device India birthplace lookup for the standalone Horoscope APK.
 * The complete 557,995-record GeoNames dataset remains packaged. Only the
 * relevant first-letter shard is parsed. The parsed rows are cached, and
 * ordinary English searches use lowercase comparisons (without running
 * Unicode normalization and regular expressions over every row).
 */
final class NativeIndiaPlaceSearch {
    private static final String ASSET_ROOT = "native/places/india/";
    private static final int MAX_QUERY_WORDS = 4;
    private static final Object CACHE_LOCK = new Object();
    private static volatile IndexedShard cachedShard;
    private static volatile CachedSearch cachedSearch;

    private NativeIndiaPlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String needle = normalize(query);
        if (needle.length() < 2) return new ArrayList<>();

        List<String> queryWords = queryWords(needle);
        if (queryWords.size() > 1) {
            return searchMultipleWords(context, needle, queryWords, requestedLimit);
        }

        IndexedShard shard = loadShard(context, shardKey(needle));
        int limit = Math.max(1, Math.min(70, requestedLimit));
        boolean accentFallback = !isAsciiSearch(needle);

        List<IndexedPlace> candidates = shard.places;
        CachedSearch previous = cachedSearch;
        if (previous != null && previous.shardKey.equals(shard.key)
                && needle.length() > previous.query.length()
                && needle.startsWith(previous.query)) {
            candidates = previous.matches;
        }

        List<IndexedPlace> matchingPlaces = new ArrayList<>();
        List<Match> matches = new ArrayList<>();
        for (IndexedPlace place : candidates) {
            if (Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("Location search superseded.");
            }
            int score = score(place.name, needle, accentFallback);
            if (score > 1) {
                for (String alias : place.aliases) {
                    score = Math.min(score, score(alias, needle, accentFallback));
                    if (score == 0) break;
                }
            }
            // District/state names are searchable but are ranked below locality names.
            if (score > 2) {
                score = Math.min(score, score(place.district, needle, accentFallback) + 3);
                score = Math.min(score, score(place.state, needle, accentFallback) + 4);
            }
            if (score < 99) {
                matchingPlaces.add(place);
                matches.add(new Match(place, score));
            }
        }
        cachedSearch = new CachedSearch(shard.key, needle, matchingPlaces);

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

    private static List<String> queryWords(String needle) {
        List<String> words = new ArrayList<>();
        for (String word : needle.split("\\s+")) {
            if (word.isEmpty() || words.contains(word)) continue;
            words.add(word);
            if (words.size() >= MAX_QUERY_WORDS) break;
        }
        return words;
    }

    /**
     * Additive multi-word path: leave the proven single-word India search intact.
     * Each query word opens its existing first-letter/alias shard; the union of
     * those rows is then filtered so every entered word matches the same place
     * name, alias, district or state. This avoids rewriting or regenerating the
     * 557,995-record India source database.
     */
    private static List<JSONObject> searchMultipleWords(Context context, String phrase,
                                                         List<String> words, int requestedLimit)
            throws Exception {
        List<String> shardKeys = new ArrayList<>();
        for (String word : words) {
            String key = shardKey(word);
            if (!shardKeys.contains(key)) shardKeys.add(key);
        }

        boolean accentFallback = !isAsciiSearch(phrase);
        // Evaluate one source shard at a time and retain only matching places.
        // This bounds peak memory on lower-end Android devices even when four
        // distinct initials select several large India shards.
        Map<String, Match> matchesById = new LinkedHashMap<>();
        for (String key : shardKeys) {
            IndexedShard shard = loadShard(context, key);
            for (IndexedPlace place : shard.places) {
                if (Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("India multi-word location search superseded.");
                }
                int score = scoreMultipleWords(place, phrase, words, accentFallback);
                if (score >= 99) continue;
                Match previous = matchesById.get(place.id);
                if (previous == null || score < previous.score) {
                    matchesById.put(place.id, new Match(place, score));
                }
            }
        }

        List<Match> matches = new ArrayList<>(matchesById.values());
        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong((Match item) -> item.place.population).reversed())
                .thenComparing(item -> item.place.name));

        int limit = Math.max(1, Math.min(70, requestedLimit));
        List<JSONObject> result = new ArrayList<>(Math.min(limit, matches.size()));
        for (int i = 0; i < Math.min(limit, matches.size()); i++) {
            Match match = matches.get(i);
            IndexedPlace place = match.place;
            result.add(new JSONObject()
                    .put("place", place.displayName)
                    .put("latitude", place.latitude)
                    .put("longitude", place.longitude)
                    .put("timezone", place.timezone)
                    .put("timezoneSource", "bundled-india-place-data")
                    .put("locationSource", "offline-india")
                    .put("_searchScore", match.score)
                    .put("_population", place.population));
        }
        return result;
    }

    private static int scoreMultipleWords(IndexedPlace place, String phrase,
                                           List<String> words, boolean accentFallback) {
        int phraseScore = score(place.name, phrase, accentFallback);
        for (String alias : place.aliases) {
            phraseScore = Math.min(phraseScore, score(alias, phrase, accentFallback));
        }
        if (phraseScore > 2) {
            phraseScore = Math.min(phraseScore, score(place.district, phrase, accentFallback) + 3);
            phraseScore = Math.min(phraseScore, score(place.state, phrase, accentFallback) + 4);
        }
        if (phraseScore < 99) return phraseScore;

        int total = 10;
        for (String word : words) {
            int wordScore = score(place.name, word, accentFallback);
            for (String alias : place.aliases) {
                wordScore = Math.min(wordScore, score(alias, word, accentFallback));
            }
            if (wordScore > 2) {
                wordScore = Math.min(wordScore, score(place.district, word, accentFallback) + 3);
                wordScore = Math.min(wordScore, score(place.state, word, accentFallback) + 4);
            }
            // Every record in this offline dataset is in India. Treat the
            // country word as a low-priority match without requiring a new shard.
            if ("india".equals(word)) wordScore = Math.min(wordScore, 5);
            if (wordScore >= 99) return 99;
            total += wordScore;
        }
        return total;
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

                String id = row.optString(0, "").trim();
                String name = row.optString(1, "").trim();
                if (id.isEmpty() || name.isEmpty()) continue;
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
                String state = rawState.toLowerCase(Locale.ROOT);
                String district = rawDistrict.toLowerCase(Locale.ROOT);
                String displayName = joinUnique(name, cleanAdmin(rawDistrict), cleanAdmin(rawState), "India");

                places.add(new IndexedPlace(
                        id, name.toLowerCase(Locale.ROOT), aliases, district, state, displayName,
                        latitude, longitude, timezone, row.optLong(7, 0L)));
            }

            current = new IndexedShard(key, places);
            cachedShard = current;
            cachedSearch = null;
            return current;
        }
    }

    private static boolean isAsciiSearch(String value) {
        for (int i = 0; i < value.length(); i++) {
            if (value.charAt(i) > 0x7f) return false;
        }
        return true;
    }

    private static String shardKey(String value) {
        int first = value.codePointAt(0);
        if (first >= 'a' && first <= 'z') return new String(Character.toChars(first));
        if (first >= 0x0B80 && first <= 0x0BFF) return "ta";
        return "other";
    }

    private static int score(String candidate, String query, boolean accentFallback) {
        if (candidate == null || candidate.isEmpty()) return 99;
        int direct = scoreNormalized(candidate, query);
        if (direct < 99 || !accentFallback) return direct;
        return scoreNormalized(normalize(candidate), query);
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

    private static final class CachedSearch {
        final String shardKey;
        final String query;
        final List<IndexedPlace> matches;

        CachedSearch(String shardKey, String query, List<IndexedPlace> matches) {
            this.shardKey = shardKey;
            this.query = query;
            this.matches = matches;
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
