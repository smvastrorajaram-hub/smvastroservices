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
 * On-device India birthplace lookup for the standalone Horoscope APK.
 *
 * The GeoNames shard is streamed once and cached as compact place records.
 * Each keystroke then scans those records and keeps only the best requested
 * matches. It deliberately avoids constructing and sorting a second, much
 * larger list of every name/alias in a shard.
 */
final class NativeIndiaPlaceSearch {
    private static final String ASSET_ROOT = "native/places/india/";
    private static final Object CACHE_LOCK = new Object();
    private static volatile IndexedShard cachedShard;

    private static final Comparator<Match> MATCH_ORDER =
            Comparator.comparingInt((Match item) -> item.score)
                    .thenComparing(Comparator.comparingLong(
                            (Match item) -> item.place.population).reversed())
                    .thenComparing(item -> item.place.name);

    private NativeIndiaPlaceSearch() {}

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
                throw new InterruptedException("India location search superseded.");
            }
            String uniqueKey = place.id.isEmpty()
                    ? String.format(Locale.ROOT, "%.6f|%.6f", place.latitude, place.longitude)
                    : place.id;
            if (!seenIds.add(uniqueKey)) continue;

            int score = prefixScore(place.name, normalizedQuery, 0);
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
                    .put("timezoneSource", "bundled-india-place-data")
                    .put("locationSource", "offline-india")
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
                        throw new InterruptedException("India location shard load superseded.");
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
        String rawState = "";
        String rawDistrict = "";
        String timezone = "";
        double latitude = Double.NaN;
        double longitude = Double.NaN;
        long population = 0L;
        List<String> aliases = new ArrayList<>();
        int column = 0;

        while (reader.hasNext()) {
            switch (column) {
                case 0: id = readText(reader).trim(); break;
                case 1: name = readText(reader).trim(); break;
                case 2: rawState = readText(reader); break;
                case 3: rawDistrict = readText(reader); break;
                case 4: latitude = readDouble(reader); break;
                case 5: longitude = readDouble(reader); break;
                case 6: timezone = readText(reader).trim(); break;
                case 7: population = readLong(reader); break;
                case 8: aliases = readAliases(reader); break;
                default: reader.skipValue(); break;
            }
            column++;
        }
        reader.endArray();

        if (column < 8 || name.isEmpty() || timezone.isEmpty()
                || !Double.isFinite(latitude) || Math.abs(latitude) > 90
                || !Double.isFinite(longitude) || Math.abs(longitude) > 180) {
            return null;
        }

        String displayName = joinUnique(name, cleanAdmin(rawDistrict),
                cleanAdmin(rawState), "India");
        return new IndexedPlace(id, normalize(name), aliases, displayName,
                latitude, longitude, timezone, Math.max(0L, population));
    }

    private static List<String> readAliases(JsonReader reader) throws IOException {
        List<String> aliases = new ArrayList<>();
        if (reader.peek() != JsonToken.BEGIN_ARRAY) {
            reader.skipValue();
            return aliases;
        }
        Set<String> seen = new HashSet<>();
        reader.beginArray();
        while (reader.hasNext()) {
            String alias = normalize(readText(reader));
            if (!alias.isEmpty() && seen.add(alias)) aliases.add(alias);
        }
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
        if (first >= 'a' && first <= 'z') return new String(Character.toChars(first));
        if (first >= 0x0B80 && first <= 0x0BFF) return "ta";
        return "other";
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

    private static String cleanAdmin(String value) {
        return (value == null ? "" : value.trim())
                .replaceFirst("(?i)^(?:State of|Union Territory of)\\s+", "")
                .replaceFirst("(?i)\\s+district$", "")
                .trim();
    }

    private static String joinUnique(String... parts) {
        StringBuilder joined = new StringBuilder();
        Set<String> seen = new HashSet<>();
        for (String part : parts) {
            String clean = part == null ? "" : part.trim();
            String key = clean.toLowerCase(Locale.ROOT);
            if (clean.isEmpty() || !seen.add(key)) continue;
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
        final List<String> aliases;
        final String displayName;
        final double latitude;
        final double longitude;
        final String timezone;
        final long population;

        IndexedPlace(String id, String name, List<String> aliases, String displayName,
                     double latitude, double longitude, String timezone, long population) {
            this.id = id;
            this.name = name;
            this.aliases = aliases;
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
