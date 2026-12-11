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
import java.util.zip.GZIPInputStream;

/**
 * Offline India birthplace lookup backed by a record-once native data pack.
 *
 * Each GeoNames ID appears once in a compressed master shard. Canonical names,
 * aliases and state/district indexes store small references to those master
 * rows. The public browser shards are not changed by this native-only format.
 */
final class NativeIndiaPlaceSearch {
    private static final String ASSET_ROOT = "native/places/india/";
    private static final Object CACHE_LOCK = new Object();
    private static final int MASTER_CACHE_LIMIT = 8;
    private static final int MAX_ADMIN_REFERENCES_PER_TERM = 300;

    private static volatile IndexedShard cachedIndexShard;
    private static volatile CachedSearch cachedSearch;
    private static volatile AdminShard cachedAdminShard;
    private static final LinkedHashMap<String, JSONArray> MASTER_SHARD_CACHE =
            new LinkedHashMap<>(16, 0.75f, true);

    private NativeIndiaPlaceSearch() {}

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
                throw new InterruptedException("India location search superseded.");
            }
            int score = entry.score(needle);
            if (score < 99) {
                putBestMatch(bestByPlace, entry.masterShardKey, entry.masterRowIndex,
                        entry.population, entry.sortName, score);
                matchingEntries.add(entry);
            }
        }
        cachedSearch = new CachedSearch(shard.key, needle, matchingEntries);

        // State and district matches retain their lower ranking than place names.
        loadAdminMatches(context, needle, bestByPlace);

        List<Match> matches = new ArrayList<>(bestByPlace.values());
        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong((Match item) -> item.population).reversed())
                .thenComparing(item -> item.sortName)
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
            JSONArray rows = loadedMasterShards.get(match.masterShardKey);
            JSONArray row = rows == null ? null : rows.optJSONArray(match.masterRowIndex);
            if (row == null || row.length() < 8) continue;

            IndexedPlace place = IndexedPlace.fromRow(row);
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

    private static void putBestMatch(Map<String, Match> bestByPlace, String masterKey,
                                     int masterRowIndex, long population,
                                     String sortName, int score) {
        String key = masterKey + ":" + masterRowIndex;
        Match previous = bestByPlace.get(key);
        if (previous == null || score < previous.score) {
            bestByPlace.put(key, new Match(masterKey, masterRowIndex,
                    population, sortName, score));
        }
    }

    private static void loadAdminMatches(Context context, String needle,
                                         Map<String, Match> bestByPlace) throws Exception {
        AdminShard shard = loadAdminShard(context, shardKey(needle));
        for (int i = 0; i < shard.groups.length(); i++) {
            if ((i & 255) == 0 && Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("India district/state search superseded.");
            }
            JSONArray group = shard.groups.optJSONArray(i);
            if (group == null || group.length() < 4) continue;
            String term = group.optString(0, "").trim();
            int weight = Math.max(3, Math.min(4, group.optInt(1, 4)));
            boolean wordStart = group.optBoolean(2, false);
            int termScore = score(term, needle);
            if (termScore > 3) continue;
            if (wordStart) termScore = Math.max(2, termScore);
            JSONArray references = group.optJSONArray(3);
            if (references == null) continue;

            // References are pre-sorted by population; only the highest-ranked
            // prefix is needed for a picker capped at 70 results.
            int referenceLimit = Math.min(references.length(), MAX_ADMIN_REFERENCES_PER_TERM);
            int finalScore = termScore + weight;
            for (int j = 0; j < referenceLimit; j++) {
                JSONArray reference = references.optJSONArray(j);
                if (reference == null || reference.length() < 4) continue;
                String masterKey = reference.optString(0, "").trim();
                int rowIndex = reference.optInt(1, -1);
                long population = Math.max(0L, reference.optLong(2, 0L));
                String sortName = reference.optString(3, "").trim();
                if (masterKey.isEmpty() || rowIndex < 0) continue;
                putBestMatch(bestByPlace, masterKey, rowIndex,
                        population, sortName, finalScore);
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
                    throw new InterruptedException("India location search superseded.");
                }
                JSONArray row = rows.optJSONArray(i);
                if (row == null || row.length() < 5) continue;

                String masterKey = row.optString(0, "").trim();
                int masterRowIndex = row.optInt(1, -1);
                if (masterKey.isEmpty() || masterRowIndex < 0) continue;
                long population = Math.max(0L, row.optLong(2, 0L));
                String sortName = row.optString(3, "").trim();
                JSONArray termsArray = row.optJSONArray(4);
                if (termsArray == null || termsArray.length() == 0) continue;

                List<String> terms = new ArrayList<>(termsArray.length());
                for (int j = 0; j < termsArray.length(); j++) {
                    String term = termsArray.optString(j, "").trim();
                    if (!term.isEmpty()) terms.add(term);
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

    private static AdminShard loadAdminShard(Context context, String key) throws Exception {
        AdminShard current = cachedAdminShard;
        if (current != null && current.key.equals(key)) return current;
        synchronized (CACHE_LOCK) {
            current = cachedAdminShard;
            if (current != null && current.key.equals(key)) return current;
            JSONArray groups = readGzipJsonArray(context, ASSET_ROOT + "admin/" + key + ".json.gz");
            current = new AdminShard(key, groups);
            cachedAdminShard = current;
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
            return new JSONArray(output.toString(StandardCharsets.UTF_8.name()));
        }
    }

    private static String shardKey(String value) {
        if (value == null || value.isEmpty()) return "other";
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
        String decomposed = Normalizer.normalize(value == null ? "" : value, Normalizer.Form.NFKD)
                .toLowerCase(Locale.ROOT);
        // Fold Latin accents only; preserve Tamil and other Indic vowel signs.
        return decomposed.replaceAll("(\\p{IsLatin})\\p{M}+", "$1")
                .replaceAll("[^\\p{L}\\p{N}\\p{M}]+", " ")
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
        final List<IndexedSearchEntry> entries;
        IndexedShard(String key, List<IndexedSearchEntry> entries) {
            this.key = key;
            this.entries = entries;
        }
    }

    private static final class AdminShard {
        final String key;
        final JSONArray groups;
        AdminShard(String key, JSONArray groups) {
            this.key = key;
            this.groups = groups;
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
        final String sortName;
        final List<String> terms;
        IndexedSearchEntry(String masterShardKey, int masterRowIndex, long population,
                           String sortName, List<String> terms) {
            this.masterShardKey = masterShardKey;
            this.masterRowIndex = masterRowIndex;
            this.population = population;
            this.sortName = sortName;
            this.terms = terms;
        }
        int score(String query) {
            int best = 99;
            for (String term : terms) {
                best = Math.min(best, NativeIndiaPlaceSearch.score(term, query));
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

        IndexedPlace(String displayName, double latitude, double longitude,
                     String timezone, long population) {
            this.displayName = displayName;
            this.latitude = latitude;
            this.longitude = longitude;
            this.timezone = timezone;
            this.population = population;
        }

        static IndexedPlace fromRow(JSONArray row) {
            String name = row.optString(1, "").trim();
            String state = row.optString(2, "").trim();
            String district = row.optString(3, "").trim();
            return new IndexedPlace(
                    joinUnique(name, cleanAdmin(district), cleanAdmin(state), "India"),
                    row.optDouble(4, Double.NaN),
                    row.optDouble(5, Double.NaN),
                    row.optString(6, "").trim(),
                    Math.max(0L, row.optLong(7, 0L)));
        }
    }

    private static final class Match {
        final String masterShardKey;
        final int masterRowIndex;
        final long population;
        final String sortName;
        final int score;
        Match(String masterShardKey, int masterRowIndex, long population,
              String sortName, int score) {
            this.masterShardKey = masterShardKey;
            this.masterRowIndex = masterRowIndex;
            this.population = population;
            this.sortName = sortName;
            this.score = score;
        }
    }
}
