package in.smvastroservices.horoscope;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.GZIPInputStream;

/**
 * Compact worldwide offline birthplace lookup for the standalone HOROSCOPE APK.
 *
 * Complete place records are stored once in canonical-name master shards.
 * First-letter search shards hold only normalized terms and references to
 * those master rows, so alternate names do not duplicate coordinates,
 * timezone, country, population and other full-record fields.
 */
final class NativeWorldwidePlaceSearch {
    private static final String ASSET_ROOT = "native/places/worldwide/";
    private static final Object CACHE_LOCK = new Object();
    private static final int MASTER_CACHE_LIMIT = 8;
    private static final int MAX_ADMIN_REFERENCES_PER_TERM = 300;
    private static volatile IndexedShard cachedIndexShard;
    private static volatile CachedSearch cachedSearch;
    private static final LinkedHashMap<String, JSONArray> MASTER_SHARD_CACHE =
            new LinkedHashMap<>(16, 0.75f, true);

    private NativeWorldwidePlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String needle = normalize(query);
        if (needle.length() < 2) return new ArrayList<>();

        IndexedShard shard = loadIndexShard(context, shardKey(needle));
        int limit = Math.max(1, Math.min(70, requestedLimit));
        List<IndexedSearchEntry> candidates = shard.entries;
        CachedSearch previous = cachedSearch;
        if (previous != null && previous.shardKey.equals(shard.key)
                && needle.length() > previous.query.length()
                && needle.startsWith(previous.query)) {
            candidates = previous.matches;
        }

        Map<String, Match> bestByPlace = new HashMap<>();
        List<IndexedSearchEntry> matchingEntries = new ArrayList<>();
        for (IndexedSearchEntry entry : candidates) {
            if (Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("Worldwide location search superseded.");
            }
            int score = entry.score(needle);
            if (score < 99) {
                putBestMatch(bestByPlace, entry.masterShardKey, entry.masterRowIndex,
                        entry.population, score);
                matchingEntries.add(entry);
            }
        }
        cachedSearch = new CachedSearch(shard.key, needle, matchingEntries);

        // Preserve the old lower-priority state/country fallback without copying
        // those full labels and location records into every city-name index shard.
        loadAdminMatches(context, needle, bestByPlace);

        List<Match> matches = new ArrayList<>(bestByPlace.values());
        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong((Match item) -> item.population).reversed())
                .thenComparing(item -> item.masterShardKey)
                .thenComparingInt(item -> item.masterRowIndex));

        int resultCount = Math.min(limit, matches.size());
        Map<String, JSONArray> loadedMasterShards = new HashMap<>();
        for (int i = 0; i < resultCount; i++) {
            Match match = matches.get(i);
            if (!loadedMasterShards.containsKey(match.masterShardKey)) {
                loadedMasterShards.put(match.masterShardKey,
                        loadMasterShard(context, match.masterShardKey));
            }
        }

        List<JSONObject> result = new ArrayList<>(resultCount);
        for (int i = 0; i < resultCount; i++) {
            Match match = matches.get(i);
            JSONArray masterRows = loadedMasterShards.get(match.masterShardKey);
            JSONArray row = masterRows == null ? null : masterRows.optJSONArray(match.masterRowIndex);
            if (row == null || row.length() < 11) continue;

            IndexedPlace place = IndexedPlace.fromRow(row);
            result.add(new JSONObject()
                    .put("place", place.displayName)
                    .put("latitude", place.latitude)
                    .put("longitude", place.longitude)
                    .put("timezone", place.timezone)
                    .put("timezoneSource", "bundled-world-geonames")
                    .put("locationSource", "offline-world")
                    .put("countryCode", place.countryCode)
                    .put("_searchScore", match.score)
                    .put("_population", place.population));
        }
        return result;
    }

    private static void putBestMatch(Map<String, Match> bestByPlace, String masterKey,
                                     int masterRowIndex, long population, int score) {
        String key = masterKey + ":" + masterRowIndex;
        Match previous = bestByPlace.get(key);
        if (previous == null || score < previous.score) {
            bestByPlace.put(key, new Match(masterKey, masterRowIndex, population, score));
        }
    }

    private static void loadAdminMatches(Context context, String needle,
                                         Map<String, Match> bestByPlace) throws Exception {
        String key = shardKey(needle);
        JSONArray groups = readGzipJsonArray(context, ASSET_ROOT + "admin/" + key + ".json.gz");
        for (int i = 0; i < groups.length(); i++) {
            if ((i & 255) == 0 && Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("Worldwide state/country search superseded.");
            }
            JSONArray group = groups.optJSONArray(i);
            if (group == null || group.length() < 4) continue;
            String term = group.optString(0, "").trim();
            int weight = Math.max(4, Math.min(5, group.optInt(1, 5)));
            boolean wordStart = group.optBoolean(2, false);
            int termScore = score(term, needle);
            if (termScore > 3) continue;
            if (wordStart) termScore = Math.max(2, termScore);
            JSONArray references = group.optJSONArray(3);
            if (references == null) continue;
            int finalScore = termScore + weight;
            // Each grouped admin term can refer to many towns. Its references
            // are build-sorted by population, so a bounded prefix preserves the
            // most useful suggestions without materializing an entire country.
            int referenceLimit = Math.min(references.length(), MAX_ADMIN_REFERENCES_PER_TERM);
            for (int j = 0; j < referenceLimit; j++) {
                JSONArray reference = references.optJSONArray(j);
                if (reference == null || reference.length() < 3) continue;
                String masterKey = reference.optString(0, "").trim();
                int rowIndex = reference.optInt(1, -1);
                long population = Math.max(0L, reference.optLong(2, 0L));
                if (masterKey.isEmpty() || rowIndex < 0) continue;
                putBestMatch(bestByPlace, masterKey, rowIndex, population, finalScore);
            }
        }
    }


    private static IndexedShard loadIndexShard(Context context, String key) throws Exception {
        IndexedShard current = cachedIndexShard;
        if (current != null && current.key.equals(key)) return current;
        synchronized (CACHE_LOCK) {
            current = cachedIndexShard;
            if (current != null && current.key.equals(key)) return current;

            JSONArray rows = readGzipJsonArray(context, ASSET_ROOT + "index/" + key + ".json.gz");
            List<IndexedSearchEntry> entries = new ArrayList<>(rows.length());
            for (int i = 0; i < rows.length(); i++) {
                if ((i & 1023) == 0 && Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("Worldwide location search superseded.");
                }
                JSONArray row = rows.optJSONArray(i);
                if (row == null || row.length() < 4) continue;

                String masterKey = row.optString(0, "").trim();
                int masterRowIndex = row.optInt(1, -1);
                if (masterKey.isEmpty() || masterRowIndex < 0) continue;
                long population = Math.max(0L, row.optLong(2, 0L));
                JSONArray termRows = row.optJSONArray(3);
                if (termRows == null || termRows.length() == 0) continue;

                List<String> terms = new ArrayList<>(termRows.length());
                for (int j = 0; j < termRows.length(); j++) {
                    String term = termRows.optString(j, "").trim();
                    if (!term.isEmpty()) terms.add(term);
                }
                if (!terms.isEmpty()) {
                    entries.add(new IndexedSearchEntry(masterKey, masterRowIndex,
                            population, terms));
                }
            }

            current = new IndexedShard(key, entries);
            cachedIndexShard = current;
            cachedSearch = null;
            return current;
        }
    }

    private static JSONArray loadMasterShard(Context context, String key) throws Exception {
        synchronized (CACHE_LOCK) {
            JSONArray cached = MASTER_SHARD_CACHE.get(key);
            if (cached != null) return cached;

            JSONArray rows = readGzipJsonArray(context, ASSET_ROOT + "records/" + key + ".json.gz");
            MASTER_SHARD_CACHE.put(key, rows);
            while (MASTER_SHARD_CACHE.size() > MASTER_CACHE_LIMIT) {
                Iterator<Map.Entry<String, JSONArray>> iterator = MASTER_SHARD_CACHE.entrySet().iterator();
                if (!iterator.hasNext()) break;
                iterator.next();
                iterator.remove();
            }
            return rows;
        }
    }

    private static JSONArray readGzipJsonArray(Context context, String assetPath) throws Exception {
        try (InputStream raw = context.getAssets().open(assetPath);
             GZIPInputStream input = new GZIPInputStream(raw);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[32 * 1024];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return new JSONArray(output.toString("UTF-8"));
        }
    }


    private static String shardKey(String value) {
        int first = value.codePointAt(0);
        return first >= 'a' && first <= 'z' ? new String(Character.toChars(first)) : "other";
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
        String decomposed = java.text.Normalizer.normalize(value == null ? "" : value,
                        java.text.Normalizer.Form.NFKD).toLowerCase(Locale.ROOT);
        // Preserve non-Latin combining marks, including Indic vowel signs.
        return decomposed.replaceAll("(\\p{IsLatin})\\p{M}+", "$1")
                .replaceAll("[^\\p{L}\\p{N}\\p{M}]+", " ")
                .trim();
    }

    private static String joinUnique(String... parts) {
        Map<String, String> unique = new LinkedHashMap<>();
        for (String part : parts) {
            String clean = part == null ? "" : part.trim();
            String key = clean.toLowerCase(Locale.ROOT);
            if (!clean.isEmpty()) unique.putIfAbsent(key, clean);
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
        final List<IndexedSearchEntry> entries;
        IndexedShard(String key, List<IndexedSearchEntry> entries) {
            this.key = key;
            this.entries = entries;
        }
    }

    private static final class CachedSearch {
        final String shardKey;
        final String query;
        final List<IndexedSearchEntry> matches;
        CachedSearch(String shardKey, String query, List<IndexedSearchEntry> matches) {
            this.shardKey = shardKey;
            this.query = query;
            this.matches = matches;
        }
    }

    private static final class IndexedSearchEntry {
        final String masterShardKey;
        final int masterRowIndex;
        final long population;
        final List<String> terms;

        IndexedSearchEntry(String masterShardKey, int masterRowIndex, long population,
                           List<String> terms) {
            this.masterShardKey = masterShardKey;
            this.masterRowIndex = masterRowIndex;
            this.population = population;
            this.terms = terms;
        }

        int score(String query) {
            int best = 99;
            for (String term : terms) {
                best = Math.min(best, NativeWorldwidePlaceSearch.score(term, query));
                if (best == 0) break;
            }
            return best;
        }
    }

    private static final class IndexedPlace {
        final String displayName;
        final double latitude;
        final double longitude;
        final String timezone;
        final long population;
        final String countryCode;

        IndexedPlace(String displayName, double latitude, double longitude,
                     String timezone, long population, String countryCode) {
            this.displayName = displayName;
            this.latitude = latitude;
            this.longitude = longitude;
            this.timezone = timezone;
            this.population = population;
            this.countryCode = countryCode;
        }

        static IndexedPlace fromRow(JSONArray row) {
            String name = row.optString(1, "").trim();
            String admin1 = row.optString(5, "").trim();
            String country = row.optString(4, "").trim();
            return new IndexedPlace(
                    joinUnique(name, admin1, country),
                    row.optDouble(6, Double.NaN),
                    row.optDouble(7, Double.NaN),
                    row.optString(8, "").trim(),
                    Math.max(0L, row.optLong(9, 0L)),
                    row.optString(10, "").trim());
        }
    }

    private static final class Match {
        final String masterShardKey;
        final int masterRowIndex;
        final long population;
        final int score;
        Match(String masterShardKey, int masterRowIndex, long population, int score) {
            this.masterShardKey = masterShardKey;
            this.masterRowIndex = masterRowIndex;
            this.population = population;
            this.score = score;
        }
    }
}
