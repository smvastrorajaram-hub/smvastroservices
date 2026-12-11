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
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * On-device India birthplace lookup for the standalone HOROSCOPE APK.
 *
 * The original 557,995-record GeoNames source shards remain packaged unchanged.
 * A separate native-only token index maps each word to a source-shard/row
 * reference. Each index shard stores only words beginning with its own initial
 * character, not repeated full location records or repeated full name strings.
 */
final class NativeIndiaPlaceSearch {
    private static final String ASSET_ROOT = "native/places/india/";
    private static final String INDEX_ROOT = "native/places/india-search/";
    private static final Object CACHE_LOCK = new Object();
    private static final int MAX_QUERY_WORDS = 4;
    private static final int INDEX_CACHE_LIMIT = 4;
    private static final int MASTER_CACHE_LIMIT = 6;

    private static final LinkedHashMap<String, IndexedShard> INDEX_SHARD_CACHE =
            new LinkedHashMap<>(8, 0.75f, true);
    private static final LinkedHashMap<String, JSONArray> MASTER_SHARD_CACHE =
            new LinkedHashMap<>(8, 0.75f, true);

    private NativeIndiaPlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String normalizedQuery = normalize(query);
        if (normalizedQuery.length() < 2) return new ArrayList<>();

        List<String> queryWords = queryWords(normalizedQuery);
        if (queryWords.isEmpty()) return new ArrayList<>();

        // Intersect candidates from each token's own first-letter index shard.
        // This ensures every query word belongs to the same GeoNames place.
        Map<String, Match> commonMatches = null;
        for (String word : queryWords) {
            if (Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("India location search superseded.");
            }
            IndexedShard shard = loadSearchShard(context, shardKey(word));
            Map<String, Match> matchesForWord = new HashMap<>();
            for (IndexedPlace place : shard.places) {
                if (Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("India location search superseded.");
                }
                int score = scorePlaceWord(place, word);
                if (score < 99) {
                    matchesForWord.put(place.referenceKey(),
                            new Match(place, score));
                }
            }

            if (commonMatches == null) {
                commonMatches = matchesForWord;
            } else {
                Iterator<Map.Entry<String, Match>> iterator =
                        commonMatches.entrySet().iterator();
                while (iterator.hasNext()) {
                    Map.Entry<String, Match> candidate = iterator.next();
                    Match tokenMatch = matchesForWord.get(candidate.getKey());
                    if (tokenMatch == null) {
                        iterator.remove();
                    } else {
                        candidate.getValue().score =
                                Math.max(candidate.getValue().score, tokenMatch.score);
                    }
                }
            }
            if (commonMatches.isEmpty()) return new ArrayList<>();
        }

        List<Match> matches = commonMatches == null
                ? new ArrayList<>()
                : new ArrayList<>(commonMatches.values());
        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong(
                        (Match item) -> item.place.population).reversed())
                .thenComparing(item -> item.place.masterShardKey)
                .thenComparingInt(item -> item.place.masterRowIndex));

        int resultCount = Math.min(Math.max(1, Math.min(70, requestedLimit)), matches.size());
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
        synchronized (CACHE_LOCK) {
            IndexedShard cached = INDEX_SHARD_CACHE.get(key);
            if (cached != null) return cached;

            JSONArray rows = readJsonArray(context, INDEX_ROOT + key + ".json");
            List<IndexedPlace> places = new ArrayList<>(rows.length());
            for (int i = 0; i < rows.length(); i++) {
                if ((i & 1023) == 0 && Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("India location search superseded.");
                }
                JSONArray row = rows.optJSONArray(i);
                if (row == null || row.length() < 7) continue;

                String masterShardKey = row.optString(0, "").trim();
                int masterRowIndex = row.optInt(1, -1);
                if (masterShardKey.isEmpty() || masterRowIndex < 0) continue;

                places.add(new IndexedPlace(
                        masterShardKey,
                        masterRowIndex,
                        Math.max(0L, row.optLong(2, 0L)),
                        readTerms(row.optJSONArray(3)),
                        readTerms(row.optJSONArray(4)),
                        readTerms(row.optJSONArray(5)),
                        readTerms(row.optJSONArray(6))));
            }

            IndexedShard result = new IndexedShard(key, places);
            INDEX_SHARD_CACHE.put(key, result);
            while (INDEX_SHARD_CACHE.size() > INDEX_CACHE_LIMIT) {
                Iterator<Map.Entry<String, IndexedShard>> iterator =
                        INDEX_SHARD_CACHE.entrySet().iterator();
                if (!iterator.hasNext()) break;
                iterator.next();
                iterator.remove();
            }
            return result;
        }
    }

    private static List<String> readTerms(JSONArray rows) {
        List<String> terms = new ArrayList<>();
        if (rows == null) return terms;
        for (int i = 0; i < rows.length(); i++) {
            String term = rows.optString(i, "").trim();
            if (!term.isEmpty()) terms.add(term);
        }
        return terms;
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
            if (word.isEmpty() || isIgnoredSearchWord(word) || words.contains(word)) continue;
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

    /** Name and alias terms retain priority over district and state terms. */
    private static int scorePlaceWord(IndexedPlace place, String query) {
        int score = scoreTerms(place.nameTerms, query);
        if (score > 1) score = Math.min(score, scoreTerms(place.aliasTerms, query));
        if (score > 2) {
            int districtScore = scoreTerms(place.districtTerms, query);
            int stateScore = scoreTerms(place.stateTerms, query);
            if (districtScore < 99) score = Math.min(score, districtScore + 3);
            if (stateScore < 99) score = Math.min(score, stateScore + 4);
        }
        return score;
    }

    private static int scoreTerms(List<String> terms, String query) {
        int best = 99;
        for (String term : terms) {
            if (term.equals(query)) return 0;
            if (term.startsWith(query)) best = Math.min(best, 1);
            else if (term.contains(query)) best = Math.min(best, 3);
        }
        return best;
    }

    private static String shardKey(String value) {
        int first = value.codePointAt(0);
        if (first >= 'a' && first <= 'z') return new String(Character.toChars(first));
        if (first >= 0x0B80 && first <= 0x0BFF) return "ta";
        return "other";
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
        final String masterShardKey;
        final int masterRowIndex;
        final long population;
        final List<String> nameTerms;
        final List<String> aliasTerms;
        final List<String> districtTerms;
        final List<String> stateTerms;

        IndexedPlace(String masterShardKey, int masterRowIndex, long population,
                     List<String> nameTerms, List<String> aliasTerms,
                     List<String> districtTerms, List<String> stateTerms) {
            this.masterShardKey = masterShardKey;
            this.masterRowIndex = masterRowIndex;
            this.population = population;
            this.nameTerms = nameTerms;
            this.aliasTerms = aliasTerms;
            this.districtTerms = districtTerms;
            this.stateTerms = stateTerms;
        }

        String referenceKey() {
            return masterShardKey + ":" + masterRowIndex;
        }
    }

    private static final class Match {
        final IndexedPlace place;
        int score;
        Match(IndexedPlace place, int score) {
            this.place = place;
            this.score = score;
        }
    }
}
