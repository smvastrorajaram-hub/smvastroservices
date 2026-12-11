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
 * Offline worldwide birthplace search for the standalone HOROSCOPE APK.
 * The build creates first-letter shards for each searchable word. Android
 * packages the generated gzip inputs as plain .json assets, so this reader
 * opens the packaged .json path directly. India remains in its own reader
 * and dataset.
 */
final class NativeWorldwidePlaceSearch {
    private static final String ASSET_ROOT = "native/places/worldwide/";
    private static final Object CACHE_LOCK = new Object();
    private static final int MAX_QUERY_WORDS = 4;
    private static final int MAX_CACHED_SHARDS = 4;
    private static final LinkedHashMap<String, IndexedShard> SHARD_CACHE =
            new LinkedHashMap<>(8, 0.75f, true);

    private NativeWorldwidePlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String needle = normalize(query);
        if (needle.length() < 2) return new ArrayList<>();

        List<String> words = queryWords(needle);
        if (words.isEmpty()) return new ArrayList<>();

        // A multi-word query can start with different letters (for example
        // "Los Angeles California"). Intersect the matching place IDs from
        // each token shard so every entered word must belong to the same place.
        Map<String, IndexedPlace> candidates = null;
        List<String> shardKeys = new ArrayList<>();
        for (String word : words) {
            String key = shardKey(word);
            if (!shardKeys.contains(key)) shardKeys.add(key);
        }
        for (String key : shardKeys) {
            IndexedShard shard = loadShard(context, key);
            Map<String, IndexedPlace> inShard = new LinkedHashMap<>();
            for (IndexedPlace place : shard.places) {
                inShard.putIfAbsent(place.id, place);
            }
            if (candidates == null) {
                candidates = inShard;
            } else {
                candidates.keySet().retainAll(inShard.keySet());
            }
            if (candidates.isEmpty()) return new ArrayList<>();
        }

        int limit = Math.max(1, Math.min(70, requestedLimit));
        List<Match> matches = new ArrayList<>();
        if (candidates != null) {
            for (IndexedPlace place : candidates.values()) {
                if (Thread.currentThread().isInterrupted()) {
                    throw new InterruptedException("Worldwide location search superseded.");
                }
                int score = scorePlace(place, needle, words);
                if (score < 99) matches.add(new Match(place, score));
            }
        }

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

    private static List<String> queryWords(String needle) {
        List<String> words = new ArrayList<>();
        for (String word : needle.split("\\s+")) {
            if (word.isEmpty() || words.contains(word)) continue;
            words.add(word);
            if (words.size() >= MAX_QUERY_WORDS) break;
        }
        return words;
    }

    private static IndexedShard loadShard(Context context, String key) throws Exception {
        synchronized (CACHE_LOCK) {
            IndexedShard cached = SHARD_CACHE.get(key);
            if (cached != null) return cached;

            JSONArray rows;
            // The signed APK contains plain .json assets: Android packaging
            // expands the generated .json.gz input and strips the .gz suffix.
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

                String id = row.optString(0, "").trim();
                String name = row.optString(1, "").trim();
                String asciiName = row.optString(2, "").trim();
                String country = row.optString(4, "").trim();
                if (id.isEmpty() || name.isEmpty() || country.isEmpty()) continue;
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
                String admin1 = normalize(row.optString(5, ""));
                places.add(new IndexedPlace(
                        id, normalize(name), normalize(asciiName), aliases,
                        admin1, normalize(country),
                        joinUnique(name, row.optString(5, ""), country),
                        latitude, longitude, timezone,
                        Math.max(0L, row.optLong(9, 0L)), row.optString(10, "").trim()));
            }

            IndexedShard loaded = new IndexedShard(key, places);
            SHARD_CACHE.put(key, loaded);
            while (SHARD_CACHE.size() > MAX_CACHED_SHARDS) {
                String eldest = SHARD_CACHE.keySet().iterator().next();
                SHARD_CACHE.remove(eldest);
            }
            return loaded;
        }
    }

    private static int scorePlace(IndexedPlace place, String phrase, List<String> words) {
        int phraseScore = Math.min(score(place.name, phrase), score(place.asciiName, phrase));
        for (String alias : place.aliases) {
            phraseScore = Math.min(phraseScore, score(alias, phrase));
            if (phraseScore == 0) break;
        }
        if (phraseScore > 2) {
            phraseScore = Math.min(phraseScore, score(place.admin1, phrase) + 4);
            phraseScore = Math.min(phraseScore, score(place.country, phrase) + 5);
        }
        if (phraseScore < 99) return phraseScore;

        // If the complete phrase is not in one field, require every word to
        // match the same location across its city name, aliases, admin area
        // or country. Up to four words are considered by queryWords().
        int total = 10;
        for (String word : words) {
            int wordScore = Math.min(score(place.name, word), score(place.asciiName, word));
            for (String alias : place.aliases) {
                wordScore = Math.min(wordScore, score(alias, word));
            }
            if (wordScore > 2) {
                wordScore = Math.min(wordScore, score(place.admin1, word) + 4);
                wordScore = Math.min(wordScore, score(place.country, word) + 5);
            }
            if (wordScore >= 99) return 99;
            total += wordScore;
        }
        return total;
    }

    private static String shardKey(String value) {
        if (value == null || value.isEmpty()) return "other";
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
        final List<IndexedPlace> places;
        IndexedShard(String key, List<IndexedPlace> places) {
            this.key = key;
            this.places = places;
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
