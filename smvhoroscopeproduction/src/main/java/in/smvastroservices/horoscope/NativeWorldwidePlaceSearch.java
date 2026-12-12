package in.smvastroservices.horoscope;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Compact worldwide offline birthplace lookup for the standalone HOROSCOPE APK.
 * The build generator emits gzip first-letter shards. During APK packaging,
 * Android expands those inputs and stores them as plain .json assets, so this
 * reader opens the packaged .json path directly. India is deliberately excluded
 * because its larger,
 * existing 557,995-record offline database remains the primary India source.
 */
final class NativeWorldwidePlaceSearch {
    private static final String ASSET_ROOT = "native/places/worldwide/";
    private static final Object CACHE_LOCK = new Object();
    private static volatile IndexedShard cachedShard;

    private NativeWorldwidePlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String normalizedQuery = normalize(query);
        if (normalizedQuery.isEmpty()) return new ArrayList<>();

        int limit = Math.max(1, Math.min(70, requestedLimit));
        IndexedShard shard = loadShard(context, shardKey(normalizedQuery));
        Map<String, Match> byId = new LinkedHashMap<>();
        int first = lowerBound(shard.prefixEntries, normalizedQuery);
        for (int i = first; i < shard.prefixEntries.size(); i++) {
            SearchEntry entry = shard.prefixEntries.get(i);
            if (!entry.value.startsWith(normalizedQuery)) break;
            if (Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("Worldwide location search superseded.");
            }
            int score = entry.value.equals(normalizedQuery)
                    ? entry.scoreOffset : entry.scoreOffset + 1;
            IndexedPlace place = entry.place;
            String uniqueKey = place.id.isEmpty()
                    ? String.format(Locale.ROOT, "%.6f|%.6f", place.latitude, place.longitude)
                    : place.id;
            Match previous = byId.get(uniqueKey);
            if (previous == null || score < previous.score) {
                byId.put(uniqueKey, new Match(place, score));
            }
        }

        List<Match> matches = new ArrayList<>(byId.values());
        matches.sort(Comparator.comparingInt((Match item) -> item.score)
                .thenComparing(Comparator.comparingLong((Match item) -> item.place.population).reversed())
                .thenComparing(item -> item.place.name));

        List<JSONObject> result = new ArrayList<>(Math.min(limit, matches.size()));
        for (int i = 0; i < Math.min(limit, matches.size()); i++) {
            Match match = matches.get(i);
            IndexedPlace place = match.place;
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

    private static int lowerBound(List<SearchEntry> entries, String query) {
        int low = 0;
        int high = entries.size();
        while (low < high) {
            int middle = (low + high) >>> 1;
            if (entries.get(middle).value.compareTo(query) < 0) low = middle + 1;
            else high = middle;
        }
        return low;
    }

    private static IndexedShard loadShard(Context context, String key) throws Exception {
        IndexedShard current = cachedShard;
        if (current != null && current.key.equals(key)) return current;
        synchronized (CACHE_LOCK) {
            current = cachedShard;
            if (current != null && current.key.equals(key)) return current;

            JSONArray rows;
            // The signed APK contains plain .json assets: its Android asset
            // packaging step expands the generated .json.gz files and removes
            // the .gz suffix. Read the exact path present in the installed APK.
            try (InputStream input = context.getAssets().open(ASSET_ROOT + key + ".json");
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[32 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                rows = new JSONArray(output.toString("UTF-8"));
            }

            List<IndexedPlace> places = new ArrayList<>(rows.length());
            for (int i = 0; i < rows.length(); i++) {
                if ((i & 1023) == 0 && Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("Worldwide location search superseded.");
                }
                JSONArray row = rows.optJSONArray(i);
                if (row == null || row.length() < 11) continue;

                String name = row.optString(1, "").trim();
                String asciiName = row.optString(2, "").trim();
                String country = row.optString(4, "").trim();
                if (name.isEmpty() || country.isEmpty()) continue;
                double latitude = row.optDouble(6, Double.NaN);
                double longitude = row.optDouble(7, Double.NaN);
                if (!Double.isFinite(latitude) || Math.abs(latitude) > 90
                        || !Double.isFinite(longitude) || Math.abs(longitude) > 180) continue;
                String timezone = row.optString(8, "").trim();
                if (timezone.isEmpty()) continue;

                List<String> aliases = new ArrayList<>();
                JSONArray aliasRows = row.optJSONArray(3);
                if (aliasRows != null) {
                    for (int j = 0; j < aliasRows.length(); j++) {
                        String alias = normalize(aliasRows.optString(j, ""));
                        if (!alias.isEmpty() && !aliases.contains(alias)) aliases.add(alias);
                    }
                }
                places.add(new IndexedPlace(
                        row.optString(0, "").trim(), normalize(name), normalize(asciiName), aliases,
                        normalize(row.optString(5, "")), normalize(country),
                        joinUnique(name, row.optString(5, ""), country),
                        latitude, longitude, timezone,
                        Math.max(0L, row.optLong(9, 0L)), row.optString(10, "").trim()));
            }

            current = new IndexedShard(key, places);
            cachedShard = current;
            return current;
        }
    }

    private static String shardKey(String value) {
        int first = value.codePointAt(0);
        return first >= 'a' && first <= 'z' ? new String(Character.toChars(first)) : "other";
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
        final List<SearchEntry> prefixEntries;

        IndexedShard(String key, List<IndexedPlace> places) {
            this.key = key;
            this.prefixEntries = new ArrayList<>();
            for (IndexedPlace place : places) {
                if (!place.name.isEmpty()) prefixEntries.add(new SearchEntry(place.name, place, 0));
                if (!place.asciiName.isEmpty()) prefixEntries.add(new SearchEntry(place.asciiName, place, 1));
                for (String alias : place.aliases) {
                    if (!alias.isEmpty()) prefixEntries.add(new SearchEntry(alias, place, 2));
                }
            }
            prefixEntries.sort(Comparator.comparing((SearchEntry entry) -> entry.value)
                    .thenComparingInt(entry -> entry.scoreOffset));
        }
    }

    private static final class SearchEntry {
        final String value;
        final IndexedPlace place;
        final int scoreOffset;

        SearchEntry(String value, IndexedPlace place, int scoreOffset) {
            this.value = value;
            this.place = place;
            this.scoreOffset = scoreOffset;
        }
    }

    private static final class IndexedPlace {
        final String id;
        final String name;
        final String asciiName;
        final List<String> aliases;
        final String admin1;
        final String country;
        final String displayName;
        final double latitude;
        final double longitude;
        final String timezone;
        final long population;
        final String countryCode;

        IndexedPlace(String id, String name, String asciiName, List<String> aliases,
                     String admin1, String country, String displayName,
                     double latitude, double longitude, String timezone,
                     long population, String countryCode) {
            this.id = id;
            this.name = name;
            this.asciiName = asciiName;
            this.aliases = aliases;
            this.admin1 = admin1;
            this.country = country;
            this.displayName = displayName;
            this.latitude = latitude;
            this.longitude = longitude;
            this.timezone = timezone;
            this.population = population;
            this.countryCode = countryCode;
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