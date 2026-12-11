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
    private static final int MAX_QUERY_WORDS = 4;
    private static final Object CACHE_LOCK = new Object();
    private static volatile IndexedShard cachedShard;
    private static volatile CachedSearch cachedSearch;

    private NativeWorldwidePlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String normalizedQuery = normalize(query);
        if (normalizedQuery.length() < 2) return new ArrayList<>();
        List<String> queryWords = queryWords(normalizedQuery);
        if (queryWords.isEmpty()) return new ArrayList<>();

        // Route by the first meaningful word. The build step indexes up to
        // every searchable word in its own initial-letter shard.
        String needle = joinWords(queryWords);
        IndexedShard shard = loadShard(context, shardKey(queryWords.get(0)));
        int limit = Math.max(1, Math.min(70, requestedLimit));
        List<IndexedPlace> candidates = shard.places;
        CachedSearch previous = cachedSearch;
        if (previous != null && previous.shardKey.equals(shard.key)
                && needle.length() > previous.query.length()
                && needle.startsWith(previous.query)) {
            candidates = previous.matches;
        }

        List<Match> matches = new ArrayList<>();
        List<IndexedPlace> matchingPlaces = new ArrayList<>();
        for (IndexedPlace place : candidates) {
            if (Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("Worldwide location search superseded.");
            }
            int score = scorePlace(place, queryWords);
            if (score < 99) {
                matches.add(new Match(place, score));
                matchingPlaces.add(place);
            }
        }
        cachedSearch = new CachedSearch(shard.key, needle, matchingPlaces);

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
                        normalize(name), normalize(asciiName), aliases,
                        normalize(row.optString(5, "")), normalize(country),
                        joinUnique(name, row.optString(5, ""), country),
                        latitude, longitude, timezone,
                        Math.max(0L, row.optLong(9, 0L)), row.optString(10, "").trim()));
            }

            current = new IndexedShard(key, places);
            cachedShard = current;
            cachedSearch = null;
            return current;
        }
    }

    private static String shardKey(String value) {
        int first = value.codePointAt(0);
        return first >= 'a' && first <= 'z' ? new String(Character.toChars(first)) : "other";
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
                || "state".equals(word) || "province".equals(word)
                || "territory".equals(word);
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
     * Every meaningful query word (up to four) must match. Words can match
     * across the place name, ASCII spelling, aliases, admin area and country.
     * Keep scores in the existing 0-8 range so India/Worldwide ranking remains
     * comparable in the shared suggestion list.
     */
    private static int scorePlace(IndexedPlace place, List<String> words) {
        int worstWordScore = 0;
        for (String word : words) {
            int wordScore = Math.min(score(place.name, word), score(place.asciiName, word));
            for (String alias : place.aliases) {
                wordScore = Math.min(wordScore, score(alias, word));
                if (wordScore == 0) break;
            }
            if (wordScore > 2) {
                int adminScore = score(place.admin1, word);
                int countryScore = score(place.country, word);
                int countryCodeScore = score(place.countryCode, word);
                if (adminScore < 99) wordScore = Math.min(wordScore, adminScore + 4);
                if (countryScore < 99) wordScore = Math.min(wordScore, countryScore + 5);
                if (countryCodeScore < 99) wordScore = Math.min(wordScore, countryCodeScore + 6);
            }
            if (wordScore >= 99) return 99;
            worstWordScore = Math.max(worstWordScore, wordScore);
        }
        return worstWordScore;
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

        IndexedPlace(String name, String asciiName, List<String> aliases,
                     String admin1, String country, String displayName,
                     double latitude, double longitude, String timezone,
                     long population, String countryCode) {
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