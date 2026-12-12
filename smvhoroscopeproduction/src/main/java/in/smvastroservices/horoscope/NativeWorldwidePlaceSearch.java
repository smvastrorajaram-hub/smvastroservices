package in.smvastroservices.horoscope;

import android.content.Context;
import android.util.JsonReader;
import android.util.JsonToken;

import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStreamReader;
import java.text.Normalizer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.PriorityQueue;
import java.util.Set;

/**
 * Compact worldwide offline birthplace lookup for the standalone HOROSCOPE APK.
 * The build expands generated gzip shards to plain JSON. This reader streams
 * the selected shard once, caches compact records and only ranks the best
 * requested results for each typed prefix.
 */
final class NativeWorldwidePlaceSearch {
    private static final String ASSET_ROOT = "native/places/worldwide/";
    private static final Object CACHE_LOCK = new Object();
    private static volatile IndexedShard cachedShard;

    private static final Comparator<Match> MATCH_ORDER =
            Comparator.comparingInt((Match item) -> item.score)
                    .thenComparing(Comparator.comparingLong(
                            (Match item) -> item.place.population).reversed())
                    .thenComparing(item -> item.place.name);

    private NativeWorldwidePlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String normalizedQuery = normalize(query);
        if (normalizedQuery.isEmpty()) return new ArrayList<>();

        int limit = Math.max(1, Math.min(70, requestedLimit));
        IndexedShard shard = loadShard(context, shardKey(normalizedQuery));
        Set<String> seenIds = new HashSet<>();
        PriorityQueue<Match> best = new PriorityQueue<>(limit, MATCH_ORDER.reversed());

        int scanned = 0;
        for (IndexedPlace place : shard.places) {
            if ((scanned++ & 255) == 0 && Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("Worldwide location search superseded.");
            }
            String uniqueKey = place.id.isEmpty()
                    ? String.format(Locale.ROOT, "%.6f|%.6f", place.latitude, place.longitude)
                    : place.id;
            if (!seenIds.add(uniqueKey)) continue;

            int score = prefixScore(place.name, normalizedQuery, 0);
            int asciiScore = prefixScore(place.asciiName, normalizedQuery, 1);
            if (asciiScore >= 0 && (score < 0 || asciiScore < score)) score = asciiScore;
            for (String alias : place.aliases) {
                int aliasScore = prefixScore(alias, normalizedQuery, 2);
                if (aliasScore >= 0 && (score < 0 || aliasScore < score)) score = aliasScore;
            }
            if (score < 0) continue;

            Match candidate = new Match(place, score);
            if (best.size() < limit) {
                best.add(candidate);
            } else if (MATCH_ORDER.compare(candidate, best.peek()) < 0) {
                best.poll();
                best.add(candidate);
            }
        }

        List<Match> matches = new ArrayList<>(best);
        matches.sort(MATCH_ORDER);
        List<JSONObject> result = new ArrayList<>(matches.size());
        for (Match match : matches) {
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

    private static int prefixScore(String value, String query, int baseScore) {
        if (value == null || value.isEmpty() || !value.startsWith(query)) return -1;
        return baseScore + (value.equals(query) ? 0 : 1);
    }

    private static IndexedShard loadShard(Context context, String key) throws Exception {
        IndexedShard current = cachedShard;
        if (current != null && current.key.equals(key)) return current;
        synchronized (CACHE_LOCK) {
            current = cachedShard;
            if (current != null && current.key.equals(key)) return current;

            List<IndexedPlace> places = new ArrayList<>();
            String asset = ASSET_ROOT + key + ".json";
            try (JsonReader reader = new JsonReader(new InputStreamReader(
                    context.getAssets().open(asset), StandardCharsets.UTF_8))) {
                reader.beginArray();
                int rowNumber = 0;
                while (reader.hasNext()) {
                    if ((rowNumber++ & 255) == 0 && Thread.currentThread().isInterrupted()) {
                        throw new InterruptedException("Worldwide location shard load superseded.");
                    }
                    IndexedPlace place = readPlace(reader);
                    if (place != null) places.add(place);
                }
                reader.endArray();
            }

            current = new IndexedShard(key, places);
            cachedShard = current;
            return current;
        }
    }

    private static IndexedPlace readPlace(JsonReader reader) throws IOException {
        reader.beginArray();
        String id = "";
        String name = "";
        String asciiName = "";
        String rawCountry = "";
        String rawAdmin1 = "";
        String timezone = "";
        String countryCode = "";
        double latitude = Double.NaN;
        double longitude = Double.NaN;
        long population = 0L;
        List<String> aliases = new ArrayList<>();
        int column = 0;

        while (reader.hasNext()) {
            switch (column) {
                case 0: id = readText(reader).trim(); break;
                case 1: name = readText(reader).trim(); break;
                case 2: asciiName = readText(reader).trim(); break;
                case 3: aliases = readAliases(reader); break;
                case 4: rawCountry = readText(reader).trim(); break;
                case 5: rawAdmin1 = readText(reader).trim(); break;
                case 6: latitude = readDouble(reader); break;
                case 7: longitude = readDouble(reader); break;
                case 8: timezone = readText(reader).trim(); break;
                case 9: population = readLong(reader); break;
                case 10: countryCode = readText(reader).trim(); break;
                default: reader.skipValue(); break;
            }
            column++;
        }
        reader.endArray();

        if (column < 11 || name.isEmpty() || rawCountry.isEmpty() || timezone.isEmpty()
                || !Double.isFinite(latitude) || Math.abs(latitude) > 90
                || !Double.isFinite(longitude) || Math.abs(longitude) > 180) {
            return null;
        }

        List<String> normalizedAliases = new ArrayList<>(aliases.size());
        for (String alias : aliases) {
            String normalized = normalize(alias);
            if (!normalized.isEmpty() && !normalizedAliases.contains(normalized)) {
                normalizedAliases.add(normalized);
            }
        }
        return new IndexedPlace(id, normalize(name), normalize(asciiName), normalizedAliases,
                joinUnique(name, rawAdmin1, rawCountry), latitude, longitude, timezone,
                Math.max(0L, population), countryCode);
    }

    private static List<String> readAliases(JsonReader reader) throws IOException {
        List<String> aliases = new ArrayList<>();
        if (reader.peek() != JsonToken.BEGIN_ARRAY) {
            reader.skipValue();
            return aliases;
        }
        reader.beginArray();
        while (reader.hasNext()) aliases.add(readText(reader));
        reader.endArray();
        return aliases;
    }

    private static String readText(JsonReader reader) throws IOException {
        JsonToken token = reader.peek();
        if (token == JsonToken.NULL) {
            reader.nextNull();
            return "";
        }
        if (token == JsonToken.BEGIN_ARRAY || token == JsonToken.BEGIN_OBJECT) {
            reader.skipValue();
            return "";
        }
        return reader.nextString();
    }

    private static double readDouble(JsonReader reader) throws IOException {
        String value = readText(reader);
        try {
            return value.isEmpty() ? Double.NaN : Double.parseDouble(value);
        } catch (NumberFormatException ignored) {
            return Double.NaN;
        }
    }

    private static long readLong(JsonReader reader) throws IOException {
        String value = readText(reader);
        try {
            return value.isEmpty() ? 0L : Long.parseLong(value);
        } catch (NumberFormatException ignored) {
            return 0L;
        }
    }

    private static String shardKey(String value) {
        int first = value.codePointAt(0);
        return first >= 'a' && first <= 'z'
                ? new String(Character.toChars(first)) : "other";
    }

    private static String normalize(String value) {
        String decomposed = Normalizer.normalize(value == null ? "" : value,
                Normalizer.Form.NFKD).toLowerCase(Locale.ROOT);
        StringBuilder normalized = new StringBuilder(decomposed.length());
        boolean pendingSpace = false;
        for (int offset = 0; offset < decomposed.length();) {
            int codePoint = decomposed.codePointAt(offset);
            offset += Character.charCount(codePoint);
            int type = Character.getType(codePoint);
            if (type == Character.NON_SPACING_MARK
                    || type == Character.COMBINING_SPACING_MARK
                    || type == Character.ENCLOSING_MARK) {
                continue;
            }
            if (Character.isLetterOrDigit(codePoint)) {
                if (pendingSpace && normalized.length() > 0) normalized.append(' ');
                normalized.appendCodePoint(codePoint);
                pendingSpace = false;
            } else {
                pendingSpace = true;
            }
        }
        return normalized.toString();
    }

    private static String joinUnique(String... parts) {
        StringBuilder joined = new StringBuilder();
        Set<String> seen = new HashSet<>();
        for (String part : parts) {
            String clean = part == null ? "" : part.trim();
            if (clean.isEmpty() || !seen.add(clean.toLowerCase(Locale.ROOT))) continue;
            if (joined.length() > 0) joined.append(", ");
            joined.append(clean);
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
        final String displayName;
        final double latitude;
        final double longitude;
        final String timezone;
        final long population;
        final String countryCode;

        IndexedPlace(String id, String name, String asciiName, List<String> aliases,
                     String displayName, double latitude, double longitude,
                     String timezone, long population, String countryCode) {
            this.id = id;
            this.name = name;
            this.asciiName = asciiName;
            this.aliases = aliases;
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
