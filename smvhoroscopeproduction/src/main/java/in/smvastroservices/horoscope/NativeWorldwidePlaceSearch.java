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

        List<Match> matches = new ArrayList<>();
        List<IndexedSearchEntry> matchingEntries = new ArrayList<>();
        for (IndexedSearchEntry entry : candidates) {
            if (Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("Worldwide location search superseded.");
            }
            int score = entry.score(needle);
            if (score < 99) {
                matches.add(new Match(entry, score));
                matchingEntries.add(entry);
            }
        }
        cachedSearch = new CachedSearch(shard.key, needle, matchingEntries);

        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong((Match item) -> item.entry.population).reversed())
                .thenComparing(item -> item.entry.sortName));

        int resultCount = Math.min(limit, matches.size());
        Map<String, JSONArray> loadedMasterShards = new HashMap<>();
        for (int i = 0; i < resultCount; i++) {
            Match match = matches.get(i);
            String masterKey = match.entry.masterShardKey;
            if (!loadedMasterShards.containsKey(masterKey)) {
                loadedMasterShards.put(masterKey, loadMasterShard(context, masterKey));
            }
        }

        List<JSONObject> result = new ArrayList<>(resultCount);
        for (int i = 0; i < resultCount; i++) {
            Match match = matches.get(i);
            JSONArray masterRows = loadedMasterShards.get(match.entry.masterShardKey);
            JSONArray row = masterRows == null ? null : masterRows.optJSONArray(match.entry.masterRowIndex);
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
                if (row == null || row.length() < 5) continue;

                String masterKey = row.optString(0, "").trim();
                int masterRowIndex = row.optInt(1, -1);
                if (masterKey.isEmpty() || masterRowIndex < 0) continue;
                long population = Math.max(0L, row.optLong(2, 0L));
                String sortName = row.optString(3, "").trim();
                JSONArray termRows = row.optJSONArray(4);
                if (termRows == null || termRows.length() == 0) continue;

                List<SearchTerm> terms = new ArrayList<>(termRows.length());
                for (int j = 0; j < termRows.length(); j++) {
                    JSONArray termRow = termRows.optJSONArray(j);
                    if (termRow == null || termRow.length() < 2) continue;
                    String term = termRow.optString(0, "").trim();
                    int weight = Math.max(0, Math.min(5, termRow.optInt(1, 0)));
                    if (!term.isEmpty()) terms.add(new SearchTerm(term, weight));
                }
                if (!terms.isEmpty()) {
                    entries.add(new IndexedSearchEntry(masterKey, masterRowIndex,
                            population, sortName, terms));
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
        return java.text.Normalizer.normalize(value == null ? "" : value,
                        java.text.Normalizer.Form.NFKD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^\\p{L}\\p{N}]+", " ")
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

    private static final class SearchTerm {
        final String value;
        final int weight;
        SearchTerm(String value, int weight) {
            this.value = value;
            this.weight = weight;
        }
    }

    private static final class IndexedSearchEntry {
        final String masterShardKey;
        final int masterRowIndex;
        final long population;
        final String sortName;
        final List<SearchTerm> terms;

        IndexedSearchEntry(String masterShardKey, int masterRowIndex, long population,
                           String sortName, List<SearchTerm> terms) {
            this.masterShardKey = masterShardKey;
            this.masterRowIndex = masterRowIndex;
            this.population = population;
            this.sortName = sortName;
            this.terms = terms;
        }

        int score(String query) {
            int best = 99;
            for (SearchTerm term : terms) {
                int termScore = NativeWorldwidePlaceSearch.score(term.value, query);
                if (termScore < 99) best = Math.min(best, termScore + term.weight);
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
        final IndexedSearchEntry entry;
        final int score;
        Match(IndexedSearchEntry entry, int score) {
            this.entry = entry;
            this.score = score;
        }
    }
}
