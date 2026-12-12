package in.smvastroservices.horoscope;

import android.content.Context;
import android.util.JsonReader;
import android.util.JsonToken;

import org.json.JSONObject;

import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStreamReader;
import java.text.Normalizer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Worldwide A-Z birthplace search using build-time prefix buckets.
 * India is handled by its own index. A-Z queries open only the required
 * one-, two-, or three-character index; longer prefixes reuse the 3-char file.
 */
final class NativeWorldwidePlaceSearch {
    private static final String INDEX_ROOT = "native/places/prefix/worldwide/";
    private static final String FALLBACK_ROOT = "native/places/worldwide/";
    private static final int MAX_RESULTS = 35;
    private static final Object CACHE_LOCK = new Object();
    private static volatile IndexedShard cachedIndex;
    private static volatile FallbackShard cachedFallback;

    private static final Comparator<Match> MATCH_ORDER =
            Comparator.comparingInt((Match item) -> item.score)
                    .thenComparing(Comparator.comparingLong(
                            (Match item) -> item.place.population).reversed())
                    .thenComparing(item -> item.place.displayName);

    private NativeWorldwidePlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        String normalizedQuery = normalize(query);
        if (normalizedQuery.isEmpty()) return new ArrayList<>();
        int limit = Math.max(1, Math.min(MAX_RESULTS, requestedLimit));
        int first = normalizedQuery.codePointAt(0);
        if (first >= 'a' && first <= 'z') {
            return searchPrefixIndex(context, normalizedQuery, limit);
        }
        return searchLegacyFallback(context, normalizedQuery, limit);
    }

    private static List<JSONObject> searchPrefixIndex(
            Context context, String query, int limit) throws Exception {
        String tier = query.length() == 1 ? "one" : query.length() == 2 ? "two" : "three";
        String prefix = query.length() < 3 ? query : query.substring(0, 3);
        IndexedShard shard = loadIndex(context, tier + "/" + prefix + ".json");
        int first = tier.equals("three") ? lowerBound(shard.entries, query) : 0;

        Map<String, Match> bestById = new LinkedHashMap<>();
        for (int i = first; i < shard.entries.size(); i++) {
            SearchEntry entry = shard.entries.get(i);
            if (tier.equals("three") && !entry.searchName.startsWith(query)) break;
            if (Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("Worldwide prefix search superseded.");
            }
            int score = entry.scoreOffset + (entry.searchName.equals(query) ? 0 : 1);
            Match candidate = new Match(entry.place, score);
            Match previous = bestById.get(entry.place.id);
            if (previous == null || MATCH_ORDER.compare(candidate, previous) < 0) {
                bestById.put(entry.place.id, candidate);
            }
        }

        List<Match> matches = new ArrayList<>(bestById.values());
        matches.sort(MATCH_ORDER);
        List<JSONObject> result = new ArrayList<>(Math.min(limit, matches.size()));
        for (int i = 0; i < Math.min(limit, matches.size()); i++) {
            result.add(toJson(matches.get(i)));
        }
        return result;
    }

    private static int lowerBound(List<SearchEntry> entries, String query) {
        int low = 0, high = entries.size();
        while (low < high) {
            int middle = (low + high) >>> 1;
            if (entries.get(middle).searchName.compareTo(query) < 0) low = middle + 1;
            else high = middle;
        }
        return low;
    }

    private static IndexedShard loadIndex(Context context, String relativePath) throws Exception {
        String cacheKey = INDEX_ROOT + relativePath;
        IndexedShard current = cachedIndex;
        if (current != null && current.key.equals(cacheKey)) return current;
        synchronized (CACHE_LOCK) {
            current = cachedIndex;
            if (current != null && current.key.equals(cacheKey)) return current;
            List<SearchEntry> entries = new ArrayList<>();
            try (JsonReader reader = new JsonReader(new InputStreamReader(
                    context.getAssets().open(cacheKey), StandardCharsets.UTF_8))) {
                reader.beginArray();
                int count = 0;
                while (reader.hasNext()) {
                    if ((count++ & 127) == 0 && Thread.currentThread().isInterrupted()) {
                        throw new InterruptedException("Worldwide prefix index load superseded.");
                    }
                    SearchEntry entry = readIndexEntry(reader);
                    if (entry != null) entries.add(entry);
                }
                reader.endArray();
            } catch (FileNotFoundException missingPrefix) {
                // Missing prefix bucket means there are no offline matches.
            }
            current = new IndexedShard(cacheKey, entries);
            cachedIndex = current;
            return current;
        }
    }

    private static SearchEntry readIndexEntry(JsonReader reader) throws IOException {
        reader.beginArray();
        String searchName = "", id = "", displayName = "", timezone = "";
        int scoreOffset = 0;
        double latitude = Double.NaN, longitude = Double.NaN;
        long population = 0L;
        int column = 0;
        while (reader.hasNext()) {
            switch (column) {
                case 0: searchName = readText(reader); break;
                case 1: scoreOffset = (int) readLong(reader); break;
                case 2: id = readText(reader); break;
                case 3: displayName = readText(reader); break;
                case 4: latitude = readDouble(reader); break;
                case 5: longitude = readDouble(reader); break;
                case 6: timezone = readText(reader); break;
                case 7: population = readLong(reader); break;
                default: reader.skipValue(); break;
            }
            column++;
        }
        reader.endArray();
        if (column < 8 || searchName.isEmpty() || id.isEmpty() || displayName.isEmpty()
                || timezone.isEmpty() || !Double.isFinite(latitude) || Math.abs(latitude) > 90
                || !Double.isFinite(longitude) || Math.abs(longitude) > 180) return null;
        return new SearchEntry(searchName, scoreOffset,
                new Place(id, displayName, latitude, longitude, timezone, population));
    }

    private static List<JSONObject> searchLegacyFallback(
            Context context, String query, int limit) throws Exception {
        FallbackShard shard = loadFallback(context);
        Map<String, Match> bestById = new LinkedHashMap<>();
        for (Place place : shard.places) {
            if (Thread.currentThread().isInterrupted()) {
                throw new InterruptedException("Worldwide fallback search superseded.");
            }
            int score = place.name.startsWith(query) ? 0 : -1;
            if (score < 0) {
                for (String alias : place.aliases) {
                    if (alias.startsWith(query)) { score = 2; break; }
                }
            }
            if (score >= 0) {
                Match candidate = new Match(place, score + (score == 0
                        ? (place.name.equals(query) ? 0 : 1) : 1));
                Match previous = bestById.get(place.id);
                if (previous == null || MATCH_ORDER.compare(candidate, previous) < 0) {
                    bestById.put(place.id, candidate);
                }
            }
        }
        List<Match> matches = new ArrayList<>(bestById.values());
        if (Character.isDigit(query.codePointAt(0))) {
            // Non-A-Z names use a separate fallback. Numeric-leading entries
            // are presented in natural 0-9 order rather than population order.
            matches.sort(Comparator.comparingLong((Match item) -> leadingNumber(item.place.name))
                    .thenComparing(item -> item.place.name)
                    .thenComparing(item -> item.place.displayName));
        } else {
            matches.sort(MATCH_ORDER);
        }
        List<JSONObject> result = new ArrayList<>(Math.min(limit, matches.size()));
        for (int i = 0; i < Math.min(limit, matches.size()); i++) result.add(toJson(matches.get(i)));
        return result;
    }

    private static FallbackShard loadFallback(Context context) throws Exception {
        String cacheKey = FALLBACK_ROOT + "other.json";
        FallbackShard current = cachedFallback;
        if (current != null && current.key.equals(cacheKey)) return current;
        synchronized (CACHE_LOCK) {
            current = cachedFallback;
            if (current != null && current.key.equals(cacheKey)) return current;
            List<Place> places = new ArrayList<>();
            try (JsonReader reader = new JsonReader(new InputStreamReader(
                    context.getAssets().open(cacheKey), StandardCharsets.UTF_8))) {
                reader.beginArray();
                while (reader.hasNext()) {
                    Place place = readFallbackPlace(reader);
                    if (place != null) places.add(place);
                }
                reader.endArray();
            } catch (FileNotFoundException missingShard) {
                // No non-Latin world fallback bucket.
            }
            current = new FallbackShard(cacheKey, places);
            cachedFallback = current;
            return current;
        }
    }

    private static Place readFallbackPlace(JsonReader reader) throws IOException {
        reader.beginArray();
        String id = "", name = "", asciiName = "", aliasesCountry = "", country = "";
        String admin1 = "", timezone = "", countryCode = "";
        double latitude = Double.NaN, longitude = Double.NaN;
        long population = 0L;
        List<String> aliases = new ArrayList<>();
        int column = 0;
        while (reader.hasNext()) {
            switch (column) {
                case 0: id = readText(reader); break;
                case 1: name = readText(reader); break;
                case 2: asciiName = readText(reader); break;
                case 3: aliases = readAliases(reader); break;
                case 4: country = readText(reader); break;
                case 5: admin1 = readText(reader); break;
                case 6: latitude = readDouble(reader); break;
                case 7: longitude = readDouble(reader); break;
                case 8: timezone = readText(reader); break;
                case 9: population = readLong(reader); break;
                case 10: countryCode = readText(reader); break;
                default: reader.skipValue(); break;
            }
            column++;
        }
        reader.endArray();
        if (column < 11 || id.isEmpty() || name.isEmpty() || country.isEmpty()
                || timezone.isEmpty() || !Double.isFinite(latitude) || !Double.isFinite(longitude)) return null;
        List<String> normalizedAliases = new ArrayList<>();
        for (String alias : aliases) {
            String normalized = normalize(alias);
            if (!normalized.isEmpty()) normalizedAliases.add(normalized);
        }
        return new Place(id, joinUnique(name, admin1, country), normalize(name),
                normalizedAliases, latitude, longitude, timezone, population, countryCode);
    }

    private static long leadingNumber(String value) {
        int end = 0;
        while (end < value.length() && value.charAt(end) >= '0' && value.charAt(end) <= '9') {
            end++;
        }
        if (end == 0) return Long.MAX_VALUE;
        try {
            return Long.parseLong(value.substring(0, end));
        } catch (NumberFormatException ignored) {
            return Long.MAX_VALUE;
        }
    }

    private static JSONObject toJson(Match match) throws Exception {
        Place place = match.place;
        return new JSONObject()
                .put("place", place.displayName)
                .put("latitude", place.latitude)
                .put("longitude", place.longitude)
                .put("timezone", place.timezone)
                .put("timezoneSource", "bundled-world-geonames")
                .put("locationSource", "offline-world")
                .put("countryCode", place.countryCode)
                .put("_searchScore", match.score)
                .put("_population", place.population);
    }

    private static String readText(JsonReader reader) throws IOException {
        JsonToken token = reader.peek();
        if (token == JsonToken.NULL) { reader.nextNull(); return ""; }
        if (token == JsonToken.BEGIN_ARRAY || token == JsonToken.BEGIN_OBJECT) {
            reader.skipValue(); return "";
        }
        return reader.nextString();
    }

    private static double readDouble(JsonReader reader) throws IOException {
        String value = readText(reader);
        try { return value.isEmpty() ? Double.NaN : Double.parseDouble(value); }
        catch (NumberFormatException ignored) { return Double.NaN; }
    }

    private static long readLong(JsonReader reader) throws IOException {
        String value = readText(reader);
        try { return value.isEmpty() ? 0L : Long.parseLong(value); }
        catch (NumberFormatException ignored) { return 0L; }
    }

    private static List<String> readAliases(JsonReader reader) throws IOException {
        List<String> aliases = new ArrayList<>();
        if (reader.peek() != JsonToken.BEGIN_ARRAY) { reader.skipValue(); return aliases; }
        reader.beginArray();
        while (reader.hasNext()) aliases.add(readText(reader));
        reader.endArray();
        return aliases;
    }

    private static String normalize(String value) {
        String decomposed = Normalizer.normalize(value == null ? "" : value,
                Normalizer.Form.NFKD).toLowerCase(Locale.ROOT);
        StringBuilder normalized = new StringBuilder(decomposed.length());
        boolean pendingSpace = false;
        for (int offset = 0; offset < decomposed.length();) {
            int cp = decomposed.codePointAt(offset);
            offset += Character.charCount(cp);
            int type = Character.getType(cp);
            if (type == Character.NON_SPACING_MARK || type == Character.COMBINING_SPACING_MARK
                    || type == Character.ENCLOSING_MARK) continue;
            if (Character.isLetterOrDigit(cp)) {
                if (pendingSpace && normalized.length() > 0) normalized.append(' ');
                normalized.appendCodePoint(cp);
                pendingSpace = false;
            } else pendingSpace = true;
        }
        return normalized.toString();
    }

    private static String joinUnique(String... values) {
        Set<String> seen = new HashSet<>();
        StringBuilder result = new StringBuilder();
        for (String raw : values) {
            String value = raw == null ? "" : raw.trim();
            if (value.isEmpty() || !seen.add(value.toLowerCase(Locale.ROOT))) continue;
            if (result.length() > 0) result.append(", ");
            result.append(value);
        }
        return result.toString();
    }

    private static final class IndexedShard {
        final String key;
        final List<SearchEntry> entries;
        IndexedShard(String key, List<SearchEntry> entries) { this.key = key; this.entries = entries; }
    }
    private static final class SearchEntry {
        final String searchName; final int scoreOffset; final Place place;
        SearchEntry(String searchName, int scoreOffset, Place place) {
            this.searchName = searchName; this.scoreOffset = scoreOffset; this.place = place;
        }
    }
    private static final class FallbackShard {
        final String key; final List<Place> places;
        FallbackShard(String key, List<Place> places) { this.key = key; this.places = places; }
    }
    private static final class Place {
        final String id, displayName, name, countryCode;
        final List<String> aliases;
        final double latitude, longitude;
        final String timezone;
        final long population;
        Place(String id, String displayName, double latitude, double longitude,
              String timezone, long population) {
            this(id, displayName, "", new ArrayList<>(), latitude, longitude, timezone, population, "");
        }
        Place(String id, String displayName, String name, List<String> aliases,
              double latitude, double longitude, String timezone, long population, String countryCode) {
            this.id = id; this.displayName = displayName; this.name = name; this.aliases = aliases;
            this.latitude = latitude; this.longitude = longitude; this.timezone = timezone;
            this.population = population; this.countryCode = countryCode;
        }
    }
    private static final class Match {
        final Place place; final int score;
        Match(Place place, int score) { this.place = place; this.score = score; }
    }
}
