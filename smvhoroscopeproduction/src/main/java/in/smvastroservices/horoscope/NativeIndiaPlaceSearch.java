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
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * On-device India birthplace lookup for the standalone HOROSCOPE APK.
 *
 * The original 557,995-record GeoNames source shards remain packaged unchanged.
 * A separate native-only token index lets each of up to four meaningful query
 * words address the appropriate first-letter shard. Index rows point back to
 * the original source rows; coordinates and timezone data are not duplicated.
 */
final class NativeIndiaPlaceSearch {
    private static final String ASSET_ROOT = "native/places/india/";
    private static final String INDEX_ROOT = "native/places/india-search/";
    private static final Object CACHE_LOCK = new Object();
    private static final int MAX_QUERY_WORDS = 4;
    private static final int MASTER_CACHE_LIMIT = 6;

    private static volatile IndexedShard cachedShard;
    private static volatile CachedSearch cachedSearch;
    private static final LinkedHashMap<String, JSONArray> MASTER_SHARD_CACHE =
            new LinkedHashMap<>(8, 0.75f, true);

    private NativeIndiaPlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String normalizedQuery = normalize(query);
        if (normalizedQuery.length() < 2) return new ArrayList<>();

        List<String> queryWords = queryWords(normalizedQuery);
        if (queryWords.isEmpty()) return new ArrayList<>();
        boolean accentFallback = !isAsciiSearch(normalizedQuery);
        String needle = joinWords(queryWords);

        IndexedShard shard = loadSearchShard(context, shardKey(queryWords.get(0)));
        int limit = Math.max(1, Math.min(70, requestedLimit));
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
                throw new InterruptedException("India location search superseded.");
            }
            int score = scorePlace(place, queryWords, accentFallback);
            if (score < 99) {
                matchingPlaces.add(place);
                matches.add(new Match(place, score));
            }
        }
        cachedSearch = new CachedSearch(shard.key, needle, matchingPlaces);

        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong((Match item) -> item.place.population).reversed())
                .thenComparing(item -> item.place.name));

        int resultCount = Math.min(limit, matches.size());
        Map<String, JSONArray> loadedMasterShards = new LinkedHashMap<>();
        List<JSONObject> result = new ArrayList<>(resultCount);
        for (int i = 0; i < resultCount; i++) {
            Match match = matches.get(i);
            IndexedPlace place = match.place;
            JSONArray sourceRows = loadedMasterShards.get(place.masterShardKey);
            if (sourceRows == null) {
                sourceRows = loadMasterShard(context, place.masterShardKey);
                loadedMasterShards.put(place.masterShardKey, sourceRows);
            }
            JSONArray row = sourceRows.optJSONArray(place.masterRowIndex);
            if (row == null || row.length() < 8) continue;

            String name = row.optString(1, "").trim();
            String rawState = row.optString(2, "");
            String rawDistrict = row.optString(3, "");
            double latitude = row.optDouble(4, Double.NaN);
            double longitude = row.optDouble(5, Double.NaN);
            String timezone = row.optString(6, "").trim();
            if (name.isEmpty() || !Double.isFinite(latitude) || !Double.isFinite(longitude)
                    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || timezone.isEmpty()) {
                continue;
            }
            String displayName = joinUnique(name, cleanAdmin(rawDistrict),
                    cleanAdmin(rawState), "India");
            result.add(new JSONObject()
                    .put("place", displayName)
                    .put("latitude", latitude)
                    .put("longitude", longitude)
                    .put("timezone", timezone)
                    .put("timezoneSource", "bundled-india-place-data")
                    .put("locationSource", "offline-india")
                    .put("_searchScore", match.score)
                    .put("_population", Math.max(0L, row.optLong(7, 0L))));
        }
        return result;
    }

    private static IndexedShard loadSearchShard(Context context, String key) throws Exception {
        IndexedShard current = cachedShard;
        if (current != null && current.key.equals(key)) return current;
        synchronized (CACHE_LOCK) {
            current = cachedShard;
            if (current != null && current.key.equals(key)) return current;

            JSONArray rows = readJsonArray(context, INDEX_ROOT + key + ".json");
            List<IndexedPlace> places = new ArrayList<>(rows.length());
            for (int i = 0; i < rows.length(); i++) {
                if ((i & 1023) == 0 && Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("India location search superseded.");
                }
                JSONArray row = rows.optJSONArray(i);
                if (row == null || row.length() < 8) continue;

                String masterShardKey = row.optString(0, "").trim();
                int masterRowIndex = row.optInt(1, -1);
                if (masterShardKey.isEmpty() || masterRowIndex < 0) continue;

                List<String> aliases = new ArrayList<>();
                JSONArray aliasRows = row.optJSONArray(4);
                if (aliasRows != null) {
                    for (int j = 0; j < aliasRows.length(); j++) {
                        String alias = aliasRows.optString(j, "").trim();
                        if (!alias.isEmpty() && !aliases.contains(alias)) aliases.add(alias);
                    }
                }
                places.add(new IndexedPlace(
                        masterShardKey,
                        masterRowIndex,
                        row.optString(3, "").trim(),
                        aliases,
                        row.optString(5, "").trim(),
                        row.optString(6, "").trim(),
                        Math.max(0L, row.optLong(2, 0L))));
            }

            current = new IndexedShard(key, places);
            cachedShard = current;
            cachedSearch = null;
            return current;
        }
    }

    private static JSONArray loadMasterShard(Context context, String key) throws Exception {
        synchronized (CACHE_LOCK) {
            JSONArray cached = MASTER_SHARD_CACHE.get(key);
            if (cached != null) return cached;

            JSONArray rows = readJsonArray(context, ASSET_ROOT + key + ".json");
            MASTER_SHARD_CACHE.put(key, rows);
            while (MASTER_SHARD_CACHE.size() > MASTER_CACHE_LIMIT) {
                Iterator<Map.Entry<String, JSONArray>> iterator =
                        MASTER_SHARD_CACHE.entrySet().iterator();
                if (!iterator.hasNext()) break;
                iterator.next();
                iterator.remove();
            }
            return rows;
        }
    }

    private static JSONArray readJsonArray(Context context, String assetPath) throws Exception {
        try (InputStream input = context.getAssets().open(assetPath);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[32 * 1024];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return new JSONArray(output.toString(StandardCharsets.UTF_8.name()));
        }
    }

    private static List<String> queryWords(String normalizedQuery) {
        List<String> words = new ArrayList<>(MAX_QUERY_WORDS);
        for (String word : normalizedQuery.split("\\s+")) {
            if (word.isEmpty() || isIgnoredSearchWord(word)) continue;
            words.add(word);
            if (words.size() == MAX_QUERY_WORDS) break;
        }
        return words;
    }

    private static boolean isIgnoredSearchWord(String word) {
        return "of".equals(word) || "the".equals(word)
                || "state".equals(word) || "union".equals(word)
                || "territory".equals(word) || "district".equals(word)
                || "india".equals(word);
    }

    private static String joinWords(List<String> words) {
        StringBuilder value = new StringBuilder();
        for (String word : words) {
            if (value.length() > 0) value.append(' ');
            value.append(word);
        }
        return value.toString();
    }

    /**
     * Every meaningful query word (up to four) must match the same place.
     * Locality/name and aliases keep the existing priority over district/state.
     */
    private static int scorePlace(IndexedPlace place, List<String> words,
                                  boolean accentFallback) {
        int worstWordScore = 0;
        for (String word : words) {
            int wordScore = score(place.name, word, accentFallback);
            if (wordScore > 1) {
                for (String alias : place.aliases) {
                    wordScore = Math.min(wordScore, score(alias, word, accentFallback));
                    if (wordScore == 0) break;
                }
            }
            if (wordScore > 2) {
                wordScore = Math.min(wordScore,
                        score(place.district, word, accentFallback) + 3);
                wordScore = Math.min(wordScore,
                        score(place.state, word, accentFallback) + 4);
            }
            if (wordScore >= 99) return 99;
            worstWordScore = Math.max(worstWordScore, wordScore);
        }
        return worstWordScore;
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
        final String masterShardKey;
        final int masterRowIndex;
        final String name;
        final List<String> aliases;
        final String district;
        final String state;
        final long population;

        IndexedPlace(String masterShardKey, int masterRowIndex, String name,
                     List<String> aliases, String district, String state, long population) {
            this.masterShardKey = masterShardKey;
            this.masterRowIndex = masterRowIndex;
            this.name = name;
            this.aliases = aliases;
            this.district = district;
            this.state = state;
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
