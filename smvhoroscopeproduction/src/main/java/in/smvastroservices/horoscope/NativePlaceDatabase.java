package in.smvastroservices.horoscope;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.zip.DataFormatException;
import java.util.zip.Inflater;

/**
 * Reader and search engine for the single SMV offline place database
 * (assets/native/places/smv-places.smvdb, built by
 * scripts/build-native-worldwide-places.mjs).
 *
 * <p>The file holds every bundled India place plus the worldwide GeoNames
 * cities500 places in one sorted, chunk-compressed index. A search is a binary
 * search over chunk fences followed by a short sequential scan, so each
 * keystroke needs only a few hundred microseconds and a couple of small chunk
 * inflations instead of parsing multi-megabyte JSON shards.
 *
 * <p>{@link #strictKey} and {@link #looseKey} must stay behaviourally identical
 * to strictPlaceKey()/loosePlaceKey() in the Node builder.
 */
public final class NativePlaceDatabase {
    public static final String ASSET_PATH = "native/places/smv-places.smvdb";
    private static final int FORMAT_VERSION = 2;
    private static final int HEADER_BYTES = 64;
    private static final int INDIA_RANK_BOOST = 8;
    // Lower tier = better. Exact and prefix name hits share tier 1 and are ordered by
    // population (an exact name only gets a bonus), so "sal" lists Salem before tiny "Sal" villages.
    private static final int TIER_NAME = 1;
    private static final int TIER_ALIAS_PREFIX = 2;
    private static final int TIER_REGION = 3;
    private static final int TIER_NAME_LOOSE = 4;
    private static final int TIER_ALIAS_LOOSE = 5;
    private static final int TIER_REGION_LOOSE = 6;
    private static final int EXACT_RANK_BONUS = 20;
    private static final int REGION_BASE_RANK = 70;
    private static final int MAX_REGIONS_PER_QUERY = 4;
    private static final int PLACE_CACHE_CHUNKS = 24;
    private static final int ALIAS_CACHE_CHUNKS = 8;
    private static final int KEY_BUFFER = 512;

    /** One offline search hit. */
    public static final class Place {
        public final String name;
        public final String display;
        public final double latitude;
        public final double longitude;
        public final String timezone;
        public final String countryCode;
        public final boolean india;
        public final int populationBucket;
        public final int score;

        Place(String name, String display, double latitude, double longitude, String timezone,
              String countryCode, boolean india, int populationBucket, int score) {
            this.name = name;
            this.display = display;
            this.latitude = latitude;
            this.longitude = longitude;
            this.timezone = timezone;
            this.countryCode = countryCode;
            this.india = india;
            this.populationBucket = populationBucket;
            this.score = score;
        }

        /** Approximate population recovered from the logarithmic bucket. */
        public long approximatePopulation() {
            if (populationBucket <= 0) return 0L;
            return Math.max(0L, Math.round(Math.pow(10d, populationBucket / 14d)) - 1L);
        }
    }

    private static final class Region {
        String name;
        int level;
        String strict;
        String loose;
        String spaceless;
        boolean matchedStrict;
        int[] places;
    }

    private static final class Chunk {
        byte[] raw;
        int count;
        int sharedOffset;
        int suffixOffset;
        int[] suffixStart;
        int[] suffixLength;
        int columnsOffset;
    }

    private static final class Table {
        final boolean places;
        int entryCount;
        int chunkCount;
        int[] offset;
        int[] compressedLength;
        int[] rawLength;
        int[] firstEntry;
        byte[][] fence;
        final Map<Integer, Chunk> cache;

        Table(boolean places, final int cacheSize) {
            this.places = places;
            this.cache = new LinkedHashMap<Integer, Chunk>(cacheSize + 2, 0.75f, true) {
                @Override protected boolean removeEldestEntry(Map.Entry<Integer, Chunk> eldest) {
                    return size() > cacheSize;
                }
            };
        }
    }

    private static final class Candidate {
        final int id;
        int score;
        int order;

        Candidate(int id, int score, int order) {
            this.id = id;
            this.score = score;
            this.order = order;
        }
    }

    /** Keeps the best candidates, one per place id. */
    private static final class Collector {
        final int capacity;
        final HashMap<Integer, Candidate> byId = new HashMap<>();
        final PriorityQueue<Candidate> worstFirst = new PriorityQueue<>(
                (left, right) -> left.order != right.order
                        ? Integer.compare(right.order, left.order)
                        : Integer.compare(right.id, left.id));
        int worstOrder = Integer.MAX_VALUE;

        Collector(int capacity) {
            this.capacity = capacity;
        }

        void offer(int id, int score, int rank) {
            int order = score * 1000 - rank;
            if (worstFirst.size() >= capacity && order > worstOrder) return;
            Candidate existing = byId.get(id);
            if (existing != null) {
                if (order < existing.order) {
                    worstFirst.remove(existing);
                    existing.order = order;
                    existing.score = score;
                    worstFirst.add(existing);
                    refreshWorst();
                }
                return;
            }
            if (worstFirst.size() >= capacity) {
                Candidate worst = worstFirst.peek();
                if (order > worst.order || (order == worst.order && id > worst.id)) return;
                worstFirst.poll();
                byId.remove(worst.id);
            }
            Candidate created = new Candidate(id, score, order);
            byId.put(id, created);
            worstFirst.add(created);
            refreshWorst();
        }

        private void refreshWorst() {
            worstOrder = worstFirst.size() >= capacity ? worstFirst.peek().order : Integer.MAX_VALUE;
        }

        List<Candidate> best(int limit) {
            List<Candidate> list = new ArrayList<>(byId.values());
            Collections.sort(list, (left, right) -> left.order != right.order
                    ? Integer.compare(left.order, right.order)
                    : Integer.compare(left.id, right.id));
            return list.size() > limit ? new ArrayList<>(list.subList(0, limit)) : list;
        }
    }

    private final ByteBuffer data;
    private final int placeCount;
    private final int indiaCount;
    private String[] strings;
    private int tupleCount;
    private int[] tupleAdmin2;
    private int[] tupleAdmin1;
    private int[] tupleCountry;
    private int[] tupleCountryCode;
    private int[] tupleZone;
    private int[] tupleMinLat;
    private int[] tupleMinLon;
    private int[] tupleLatStep;
    private int[] tupleLonStep;
    private boolean[] tupleIndia;
    private String[][] tupleWords;
    private String[][] tupleStrictWords;
    private Region[] regions;
    private final Table placeTable = new Table(true, PLACE_CACHE_CHUNKS);
    private final Table aliasTable = new Table(false, ALIAS_CACHE_CHUNKS);
    private final byte[] keyBuffer = new byte[KEY_BUFFER];
    private final byte[] looseBuffer = new byte[KEY_BUFFER * 2];

    public NativePlaceDatabase(ByteBuffer buffer) throws IOException {
        this.data = buffer.duplicate().order(ByteOrder.LITTLE_ENDIAN);
        if (data.capacity() < HEADER_BYTES) throw new IOException("Place database is too small.");
        byte[] magic = new byte[8];
        ByteBuffer header = data.duplicate().order(ByteOrder.LITTLE_ENDIAN);
        header.position(0);
        header.get(magic);
        if (!"SMVPLDB1".equals(new String(magic, StandardCharsets.ISO_8859_1))) {
            throw new IOException("Unsupported place database signature.");
        }
        if (data.getInt(8) != FORMAT_VERSION) throw new IOException("Unsupported place database version.");
        placeCount = data.getInt(12);
        placeTable.entryCount = placeCount;
        aliasTable.entryCount = data.getInt(16);
        placeTable.chunkCount = data.getInt(20);
        aliasTable.chunkCount = data.getInt(24);
        int metaOffset = data.getInt(28);
        int metaCompressed = data.getInt(32);
        int metaRaw = data.getInt(36);
        readDirectory(placeTable, data.getInt(40));
        readDirectory(aliasTable, data.getInt(48));
        indiaCount = data.getInt(56);
        readMeta(inflate(metaOffset, metaCompressed, metaRaw));
    }

    public int placeCount() {
        return placeCount;
    }

    public int indiaPlaceCount() {
        return indiaCount;
    }

    public int worldPlaceCount() {
        return placeCount - indiaCount;
    }

    // ------------------------------------------------------------ loading

    private void readDirectory(Table table, int directoryOffset) {
        int count = table.chunkCount;
        table.offset = new int[count];
        table.compressedLength = new int[count];
        table.rawLength = new int[count];
        table.firstEntry = new int[count];
        table.fence = new byte[count][];
        int cursor = directoryOffset;
        for (int i = 0; i < count; i++) {
            table.offset[i] = data.getInt(cursor);
            table.compressedLength[i] = data.getInt(cursor + 4);
            table.rawLength[i] = data.getInt(cursor + 8);
            table.firstEntry[i] = data.getInt(cursor + 12);
            int fenceLength = data.getShort(cursor + 16) & 0xFFFF;
            byte[] fence = new byte[fenceLength];
            ByteBuffer copy = data.duplicate();
            copy.position(cursor + 18);
            copy.get(fence);
            table.fence[i] = fence;
            cursor += 18 + fenceLength;
        }
    }

    private byte[] inflate(int offset, int compressedLength, int rawLength) throws IOException {
        byte[] input = new byte[compressedLength];
        ByteBuffer copy = data.duplicate();
        copy.position(offset);
        copy.get(input);
        byte[] output = new byte[rawLength];
        Inflater inflater = new Inflater(true);
        try {
            inflater.setInput(input);
            int produced = 0;
            while (produced < rawLength) {
                int count = inflater.inflate(output, produced, rawLength - produced);
                if (count == 0 && (inflater.finished() || inflater.needsInput() || inflater.needsDictionary())) break;
                produced += count;
            }
            if (produced != rawLength) throw new IOException("Place database chunk is truncated.");
        } catch (DataFormatException error) {
            throw new IOException("Place database chunk is corrupt: " + error.getMessage());
        } finally {
            inflater.end();
        }
        return output;
    }

    private void readMeta(byte[] meta) {
        ByteBuffer buffer = ByteBuffer.wrap(meta).order(ByteOrder.LITTLE_ENDIAN);
        int stringCount = buffer.getInt();
        strings = new String[stringCount];
        for (int i = 0; i < stringCount; i++) {
            int length = buffer.getShort() & 0xFFFF;
            strings[i] = new String(meta, buffer.position(), length, StandardCharsets.UTF_8);
            buffer.position(buffer.position() + length);
        }
        tupleCount = buffer.getInt();
        tupleAdmin2 = new int[tupleCount];
        tupleAdmin1 = new int[tupleCount];
        tupleCountry = new int[tupleCount];
        tupleCountryCode = new int[tupleCount];
        tupleZone = new int[tupleCount];
        tupleMinLat = new int[tupleCount];
        tupleMinLon = new int[tupleCount];
        tupleLatStep = new int[tupleCount];
        tupleLonStep = new int[tupleCount];
        tupleIndia = new boolean[tupleCount];
        tupleWords = new String[tupleCount][];
        tupleStrictWords = new String[tupleCount][];
        for (int i = 0; i < tupleCount; i++) {
            tupleAdmin2[i] = buffer.getInt();
            tupleAdmin1[i] = buffer.getInt();
            tupleCountry[i] = buffer.getInt();
            tupleCountryCode[i] = buffer.getInt();
            tupleZone[i] = buffer.getInt();
            tupleMinLat[i] = buffer.getInt();
            tupleMinLon[i] = buffer.getInt();
            tupleLatStep[i] = buffer.getInt();
            tupleLonStep[i] = buffer.getInt();
            tupleIndia[i] = "IN".equals(string(tupleCountryCode[i]));
            List<String> words = new ArrayList<>();
            addLooseWords(words, string(tupleAdmin2[i]));
            addLooseWords(words, string(tupleAdmin1[i]));
            addLooseWords(words, string(tupleCountry[i]));
            tupleWords[i] = words.toArray(new String[0]);
            List<String> strictWords = new ArrayList<>();
            addStrictWords(strictWords, string(tupleAdmin2[i]));
            addStrictWords(strictWords, string(tupleAdmin1[i]));
            addStrictWords(strictWords, string(tupleCountry[i]));
            tupleStrictWords[i] = strictWords.toArray(new String[0]);
        }
        int regionCount = buffer.getInt();
        regions = new Region[regionCount];
        for (int i = 0; i < regionCount; i++) {
            Region region = new Region();
            region.name = string(buffer.getInt());
            region.level = buffer.get() & 0xFF;
            buffer.getInt(); // parent string index (not needed for matching)
            int count = buffer.get() & 0xFF;
            region.places = new int[count];
            for (int j = 0; j < count; j++) region.places[j] = buffer.getInt();
            region.strict = strictKey(region.name);
            region.loose = looseKey(region.strict, false);
            region.spaceless = region.loose.replace(" ", "");
            regions[i] = region;
        }
    }

    private String string(int index) {
        return index < 0 || index >= strings.length ? "" : strings[index];
    }

    private static void addStrictWords(List<String> target, String name) {
        if (name == null || name.isEmpty()) return;
        String strict = strictKey(name);
        if (strict.isEmpty()) return;
        for (String word : strict.split(" ")) if (!word.isEmpty()) target.add(word);
        if (strict.indexOf(' ') >= 0) target.add(strict.replace(" ", ""));
    }

    private static void addLooseWords(List<String> target, String name) {
        if (name == null || name.isEmpty()) return;
        String loose = looseKey(strictKey(name), false);
        if (loose.isEmpty()) return;
        for (String word : loose.split(" ")) if (!word.isEmpty()) target.add(word);
        if (loose.indexOf(' ') >= 0) target.add(loose.replace(" ", ""));
    }

    // ------------------------------------------------------------ chunks

    private synchronized Chunk chunk(Table table, int index) throws IOException {
        Chunk cached = table.cache.get(index);
        if (cached != null) return cached;
        byte[] raw = inflate(table.offset[index], table.compressedLength[index], table.rawLength[index]);
        Chunk chunk = new Chunk();
        chunk.raw = raw;
        ByteBuffer header = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN);
        chunk.count = header.getShort(0) & 0xFFFF;
        int suffixBytes = header.getInt(2);
        chunk.sharedOffset = 6;
        chunk.suffixOffset = 6 + chunk.count;
        chunk.columnsOffset = chunk.suffixOffset + suffixBytes;
        chunk.suffixStart = new int[chunk.count];
        chunk.suffixLength = new int[chunk.count];
        int cursor = chunk.suffixOffset;
        for (int i = 0; i < chunk.count; i++) {
            chunk.suffixStart[i] = cursor;
            int end = cursor;
            while (raw[end] != 0) end++;
            chunk.suffixLength[i] = end - cursor;
            cursor = end + 1;
        }
        table.cache.put(index, chunk);
        return chunk;
    }

    private static int findChunk(Table table, byte[] looseQuery) {
        int low = 0;
        int high = table.chunkCount - 1;
        int found = 0;
        while (low <= high) {
            int middle = (low + high) >>> 1;
            if (compareBytes(table.fence[middle], looseQuery) < 0) {
                found = middle;
                low = middle + 1;
            } else {
                high = middle - 1;
            }
        }
        return found;
    }

    private static int findChunkByEntry(Table table, int entry) {
        int low = 0;
        int high = table.chunkCount - 1;
        int found = 0;
        while (low <= high) {
            int middle = (low + high) >>> 1;
            if (table.firstEntry[middle] <= entry) {
                found = middle;
                low = middle + 1;
            } else {
                high = middle - 1;
            }
        }
        return found;
    }

    private static int compareBytes(byte[] left, byte[] right) {
        int count = Math.min(left.length, right.length);
        for (int i = 0; i < count; i++) {
            int difference = (left[i] & 0xFF) - (right[i] & 0xFF);
            if (difference != 0) return difference;
        }
        return left.length - right.length;
    }

    // ------------------------------------------------------------ search

    public List<Place> search(String query, int limit) throws IOException {
        int wanted = Math.max(1, Math.min(limit, 200));
        String strictQuery = strictKey(query);
        if (strictQuery.isEmpty()) return new ArrayList<>();
        String looseQuery = looseKey(strictQuery, true);
        Collector collector = new Collector(Math.max(wanted * 3, 150));

        scan(placeTable, strictQuery, looseQuery, null, collector);
        scan(aliasTable, strictQuery, looseQuery, null, collector);

        String[] tokens = strictQuery.split(" ");
        if (tokens.length >= 2) {
            for (int split = tokens.length - 1; split >= 1; split--) {
                String namePart = join(tokens, 0, split);
                if (namePart.length() < 2) continue;
                String[] filters = new String[tokens.length - split];
                for (int i = split; i < tokens.length; i++) {
                    String expanded = expandCountryAlias(tokens[i]);
                    // strict form, NUL, loose form (loose is only trusted for longer tokens)
                    filters[i - split] = expanded + '\u0000' + looseKey(expanded, true);
                }
                scan(placeTable, namePart, looseKey(namePart, true), filters, collector);
            }
        }
        if (strictQuery.length() >= 3) addRegionMatches(strictQuery, looseQuery, collector);

        List<Candidate> best = collector.best(wanted);
        return fetchPlaces(best);
    }

    private static String expandCountryAlias(String token) {
        switch (token) {
            case "usa":
            case "us":
                return "united states";
            case "uk":
                return "united kingdom";
            case "uae":
                return "united arab emirates";
            case "nz":
                return "new zealand";
            default:
                return token;
        }
    }

    private static String join(String[] tokens, int from, int to) {
        StringBuilder out = new StringBuilder();
        for (int i = from; i < to; i++) {
            if (i > from) out.append(' ');
            out.append(tokens[i]);
        }
        return out.toString();
    }

    private void scan(Table table, String strictQuery, String looseQuery, String[] filters,
                      Collector collector) throws IOException {
        byte[] strictBytes = strictQuery.getBytes(StandardCharsets.UTF_8);
        byte[] looseBytes = looseQuery.getBytes(StandardCharsets.UTF_8);
        if (looseBytes.length == 0 || table.chunkCount == 0) return;
        if (!table.places && filters != null) return;
        synchronized (this) {
            for (int index = findChunk(table, looseBytes); index < table.chunkCount; index++) {
                Chunk chunk = chunk(table, index);
                // When a chunk's first key and the next chunk's first key both start with the
                // query, every key in between does too, so the per-key loose check is skipped.
                boolean inside = index + 1 < table.chunkCount
                        && fenceRelation(table.fence[index], looseBytes) == 0
                        && fenceRelation(table.fence[index + 1], looseBytes) == 0;
                if (!scanChunk(table, index, chunk, strictBytes, looseBytes, filters, collector, inside)) return;
            }
        }
    }

    /** Returns false once the loose key range has been passed. */
    private boolean scanChunk(Table table, int chunkIndex, Chunk chunk, byte[] strictQuery,
                              byte[] looseQuery, String[] filters, Collector collector, boolean inside) {
        byte[] raw = chunk.raw;
        int count = chunk.count;
        int base = table.firstEntry[chunkIndex];
        int bucketColumn = chunk.columnsOffset;
        int tupleHigh = bucketColumn + count;
        int tupleLow = tupleHigh + count;
        int idHigh = bucketColumn + count;
        int idMiddle = idHigh + count;
        int idLow = idMiddle + count;
        for (int i = 0; i < count; i++) {
            int shared = raw[chunk.sharedOffset + i] & 0xFF;
            int suffixLength = chunk.suffixLength[i];
            System.arraycopy(raw, chunk.suffixStart[i], keyBuffer, shared, suffixLength);
            int keyLength = shared + suffixLength;
            if (!inside) {
                int relation = compareLoosePrefix(keyBuffer, keyLength, looseQuery);
                if (relation < 0) continue;
                if (relation > 0) return false;
            }

            int tuple;
            int placeId;
            int bucket;
            boolean aliasIndia = false;
            if (table.places) {
                tuple = ((raw[tupleHigh + i] & 0xFF) << 8) | (raw[tupleLow + i] & 0xFF);
                placeId = base + i;
                bucket = raw[bucketColumn + i] & 0x7F;
                if (filters != null && !tupleMatches(tuple, filters)) continue;
            } else {
                placeId = ((raw[idHigh + i] & 0xFF) << 16) | ((raw[idMiddle + i] & 0xFF) << 8)
                        | (raw[idLow + i] & 0xFF);
                bucket = raw[bucketColumn + i] & 0x7F;
                aliasIndia = (raw[bucketColumn + i] & 0x80) != 0;
                tuple = -1;
            }
            int relationToStrict = compareStrict(keyBuffer, keyLength, strictQuery);
            int score;
            int rank = bucket;
            if (relationToStrict == 0) {
                score = TIER_NAME;
                rank += EXACT_RANK_BONUS;
            } else if (relationToStrict == 1) {
                score = table.places ? TIER_NAME : TIER_ALIAS_PREFIX;
            } else {
                score = table.places ? TIER_NAME_LOOSE : TIER_ALIAS_LOOSE;
            }
            boolean india = tuple >= 0 ? tupleIndia[tuple] : aliasIndia;
            if (india) rank += INDIA_RANK_BOOST;
            collector.offer(placeId, score, rank);
        }
        return true;
    }

    private boolean tupleMatches(int tuple, String[] filters) {
        if (tuple < 0 || tuple >= tupleCount) return false;
        String[] strictWords = tupleStrictWords[tuple];
        String[] looseWords = tupleWords[tuple];
        for (String filter : filters) {
            int split = filter.indexOf('\u0000');
            String strictFilter = filter.substring(0, split);
            String looseFilter = filter.substring(split + 1);
            if (strictFilter.isEmpty()) continue;
            boolean found = false;
            for (String word : strictWords) {
                if (word.startsWith(strictFilter)) {
                    found = true;
                    break;
                }
            }
            // Spelling-variant matching for admin names only for tokens of 4+ characters;
            // "fra" must not match "Pradesh".
            if (!found && strictFilter.length() >= 4 && !looseFilter.isEmpty()) {
                for (String word : looseWords) {
                    if (word.startsWith(looseFilter)) {
                        found = true;
                        break;
                    }
                }
            }
            if (!found) return false;
        }
        return true;
    }

    /** 0 = exact, 1 = strict prefix, 2 = loose-only match. */
    private static int compareStrict(byte[] key, int keyLength, byte[] query) {
        if (keyLength < query.length) return 2;
        for (int i = 0; i < query.length; i++) if (key[i] != query[i]) return 2;
        return keyLength == query.length ? 0 : 1;
    }

    /**
     * Compares loose(key) with the loose query: -1 when loose(key) sorts before
     * every key that starts with the query, 0 when it starts with the query, +1 after.
     */
    private int compareLoosePrefix(byte[] key, int keyLength, byte[] looseQuery) {
        int length = looseBytes(key, keyLength, looseBuffer);
        int count = Math.min(length, looseQuery.length);
        for (int i = 0; i < count; i++) {
            int difference = (looseBuffer[i] & 0xFF) - (looseQuery[i] & 0xFF);
            if (difference != 0) return difference < 0 ? -1 : 1;
        }
        return length >= looseQuery.length ? 0 : -1;
    }

    /** Same as compareLoosePrefix for a stored loose fence key. */
    private static int fenceRelation(byte[] fence, byte[] looseQuery) {
        int count = Math.min(fence.length, looseQuery.length);
        for (int i = 0; i < count; i++) {
            int difference = (fence[i] & 0xFF) - (looseQuery[i] & 0xFF);
            if (difference != 0) return difference < 0 ? -1 : 1;
        }
        return fence.length >= looseQuery.length ? 0 : -1;
    }

    private void addRegionMatches(String strictQuery, String looseQuery, Collector collector) {
        String spacelessQuery = looseQuery.replace(" ", "");
        List<Region> matched = new ArrayList<>();
        for (Region region : regions) {
            boolean strict = region.strict.startsWith(strictQuery);
            boolean loose = region.loose.startsWith(looseQuery)
                    || (!spacelessQuery.isEmpty() && region.spaceless.startsWith(spacelessQuery));
            if (!strict && !loose) continue;
            region.matchedStrict = strict;
            matched.add(region);
        }
        if (matched.isEmpty()) return;
        Collections.sort(matched, (left, right) -> {
            boolean leftExact = left.strict.equals(strictQuery);
            boolean rightExact = right.strict.equals(strictQuery);
            if (leftExact != rightExact) return leftExact ? -1 : 1;
            if (left.matchedStrict != right.matchedStrict) return left.matchedStrict ? -1 : 1;
            if (left.level != right.level) return Integer.compare(left.level, right.level);
            return Integer.compare(right.places.length, left.places.length);
        });
        int used = Math.min(MAX_REGIONS_PER_QUERY, matched.size());
        for (int r = 0; r < used; r++) {
            Region region = matched.get(r);
            int tier = region.strict.equals(strictQuery) ? TIER_NAME
                    : region.matchedStrict ? TIER_REGION : TIER_REGION_LOOSE;
            int[] ids = region.places;
            for (int i = 0; i < ids.length; i++) collector.offer(ids[i], tier, REGION_BASE_RANK - i);
        }
    }

    // ------------------------------------------------------------ result details

    private List<Place> fetchPlaces(List<Candidate> ranked) throws IOException {
        int size = ranked.size();
        Place[] result = new Place[size];
        Integer[] byId = new Integer[size];
        for (int i = 0; i < size; i++) byId[i] = i;
        Arrays.sort(byId, (left, right) -> Integer.compare(ranked.get(left).id, ranked.get(right).id));
        synchronized (this) {
            int cursor = 0;
            while (cursor < size) {
                int chunkIndex = findChunkByEntry(placeTable, ranked.get(byId[cursor]).id);
                Chunk chunk = chunk(placeTable, chunkIndex);
                int base = placeTable.firstEntry[chunkIndex];
                int displayCursor = displayOffset(chunk);
                int count = chunk.count;
                int bucketColumn = chunk.columnsOffset;
                int tupleHigh = bucketColumn + count;
                int tupleLow = tupleHigh + count;
                int latHigh = tupleLow + count;
                int latLow = latHigh + count;
                int lonHigh = latLow + count;
                int lonLow = lonHigh + count;
                byte[] raw = chunk.raw;
                int lastWanted = base + count;
                int wantedIndex = cursor;
                for (int i = 0; i < count && wantedIndex < size
                        && ranked.get(byId[wantedIndex]).id < lastWanted; i++) {
                    int shared = raw[chunk.sharedOffset + i] & 0xFF;
                    int suffixLength = chunk.suffixLength[i];
                    System.arraycopy(raw, chunk.suffixStart[i], keyBuffer, shared, suffixLength);
                    int keyLength = shared + suffixLength;
                    int flags = raw[bucketColumn + i] & 0xFF;
                    String explicit = null;
                    if ((flags & 0x80) != 0) {
                        int length = raw[displayCursor] & 0xFF;
                        explicit = new String(raw, displayCursor + 1, length, StandardCharsets.UTF_8);
                        displayCursor += 1 + length;
                    }
                    while (wantedIndex < size && ranked.get(byId[wantedIndex]).id == base + i) {
                        Candidate candidate = ranked.get(byId[wantedIndex]);
                        int tuple = ((raw[tupleHigh + i] & 0xFF) << 8) | (raw[tupleLow + i] & 0xFF);
                        int latQuantum = ((raw[latHigh + i] & 0xFF) << 8) | (raw[latLow + i] & 0xFF);
                        int lonQuantum = ((raw[lonHigh + i] & 0xFF) << 8) | (raw[lonLow + i] & 0xFF);
                        String name = explicit != null ? explicit
                                : titleCaseKey(new String(keyBuffer, 0, keyLength, StandardCharsets.UTF_8));
                        long latMicro = (long) tupleMinLat[tuple] + (long) latQuantum * (tupleLatStep[tuple] & 0xFFFFFFFFL);
                        long lonMicro = (long) tupleMinLon[tuple] + (long) lonQuantum * (tupleLonStep[tuple] & 0xFFFFFFFFL);
                        String country = string(tupleCountry[tuple]);
                        String display = joinUnique(name, string(tupleAdmin2[tuple]),
                                string(tupleAdmin1[tuple]), country);
                        String code = string(tupleCountryCode[tuple]);
                        result[byId[wantedIndex]] = new Place(name, display,
                                latMicro / 1_000_000d, lonMicro / 1_000_000d,
                                string(tupleZone[tuple]), code, tupleIndia[tuple],
                                flags & 0x7F, candidate.score);
                        wantedIndex++;
                    }
                    // Duplicate ids (same place twice) are handled by the while loop above.
                }
                if (wantedIndex == cursor) throw new IOException("Place index entry was not found.");
                cursor = wantedIndex;
            }
        }
        List<Place> list = new ArrayList<>(size);
        for (Place place : result) if (place != null) list.add(place);
        return list;
    }

    /** Offset of the explicit-display block inside a place chunk. */
    private static int displayOffset(Chunk chunk) {
        return chunk.columnsOffset + chunk.count * 7;
    }

    static String joinUnique(String... parts) {
        List<String> seen = new ArrayList<>();
        StringBuilder out = new StringBuilder();
        for (String part : parts) {
            if (part == null) continue;
            String clean = part.trim();
            if (clean.isEmpty()) continue;
            String lower = clean.toLowerCase(Locale.ROOT);
            if (seen.contains(lower)) continue;
            seen.add(lower);
            if (out.length() > 0) out.append(", ");
            out.append(clean);
        }
        return out.toString();
    }

    // ------------------------------------------------------------ keys

    static String titleCaseKey(String key) {
        StringBuilder out = new StringBuilder(key.length());
        boolean startOfWord = true;
        for (int i = 0; i < key.length(); ) {
            int cp = key.codePointAt(i);
            i += Character.charCount(cp);
            if (cp == ' ') {
                out.append(' ');
                startOfWord = true;
            } else if (startOfWord) {
                out.append(new String(Character.toChars(cp)).toUpperCase(Locale.ROOT));
                startOfWord = false;
            } else {
                out.appendCodePoint(cp);
            }
        }
        return out.toString();
    }

    private static boolean isRemovedMark(int cp) {
        return (cp >= 0x0300 && cp <= 0x036F) || (cp >= 0x1AB0 && cp <= 0x1AFF)
                || (cp >= 0x1DC0 && cp <= 0x1DFF) || (cp >= 0x20D0 && cp <= 0x20FF)
                || (cp >= 0xFE20 && cp <= 0xFE2F) || (cp >= 0x02B0 && cp <= 0x02FF);
    }

    private static boolean isWordChar(int cp) {
        switch (Character.getType(cp)) {
            case Character.UPPERCASE_LETTER:
            case Character.LOWERCASE_LETTER:
            case Character.TITLECASE_LETTER:
            case Character.MODIFIER_LETTER:
            case Character.OTHER_LETTER:
            case Character.NON_SPACING_MARK:
            case Character.ENCLOSING_MARK:
            case Character.COMBINING_SPACING_MARK:
            case Character.DECIMAL_DIGIT_NUMBER:
            case Character.LETTER_NUMBER:
            case Character.OTHER_NUMBER:
                return true;
            default:
                return false;
        }
    }

    private static String specialLatin(int cp) {
        switch (cp) {
            case '\u00DF': return "ss";
            case '\u00E6': return "ae";
            case '\u0153': return "oe";
            case '\u00F8': return "o";
            case '\u0142': return "l";
            case '\u0111': return "d";
            case '\u00F0': return "d";
            case '\u00FE': return "th";
            case '\u0131': return "i";
            case '\u0140': return "l";
            case '\u0127': return "h";
            case '\u0167': return "t";
            case '\u014B': return "ng";
            case '\u0138': return "k";
            default: return null;
        }
    }

    /** Strict search key (see strictPlaceKey in the Node builder). */
    public static String strictKey(String value) {
        if (value == null) return "";
        String text = Normalizer.normalize(value, Normalizer.Form.NFKD).toLowerCase(Locale.ROOT);
        StringBuilder out = new StringBuilder(text.length());
        boolean pendingSpace = false;
        for (int i = 0; i < text.length(); ) {
            int cp = text.codePointAt(i);
            i += Character.charCount(cp);
            if (isRemovedMark(cp)) continue;
            String mapped = specialLatin(cp);
            if (mapped != null || isWordChar(cp)) {
                if (pendingSpace && out.length() > 0) out.append(' ');
                pendingSpace = false;
                if (mapped != null) out.append(mapped);
                else out.appendCodePoint(cp);
            } else {
                pendingSpace = true;
            }
        }
        return out.toString();
    }

    private static String tamilIndependent(int cp) {
        switch (cp) {
            case 0x0B85: return "a";
            case 0x0B86: return "aa";
            case 0x0B87: return "i";
            case 0x0B88: return "ii";
            case 0x0B89: return "u";
            case 0x0B8A: return "uu";
            case 0x0B8E: return "e";
            case 0x0B8F: return "ee";
            case 0x0B90: return "ai";
            case 0x0B92: return "o";
            case 0x0B93: return "oo";
            case 0x0B94: return "au";
            default: return null;
        }
    }

    private static String tamilConsonant(int cp) {
        switch (cp) {
            case 0x0B95: return "k";
            case 0x0B99: return "n";
            case 0x0B9A: return "s";
            case 0x0B9C: return "j";
            case 0x0B9E: return "n";
            case 0x0B9F: return "t";
            case 0x0BA3: return "n";
            case 0x0BA4: return "t";
            case 0x0BA8: return "n";
            case 0x0BA9: return "n";
            case 0x0BAA: return "p";
            case 0x0BAE: return "m";
            case 0x0BAF: return "y";
            case 0x0BB0: return "r";
            case 0x0BB1: return "r";
            case 0x0BB2: return "l";
            case 0x0BB3: return "l";
            case 0x0BB4: return "z";
            case 0x0BB5: return "v";
            case 0x0BB6: return "s";
            case 0x0BB7: return "s";
            case 0x0BB8: return "s";
            case 0x0BB9: return "h";
            default: return null;
        }
    }

    private static String tamilSign(int cp) {
        switch (cp) {
            case 0x0BBE: return "aa";
            case 0x0BBF: return "i";
            case 0x0BC0: return "ii";
            case 0x0BC1: return "u";
            case 0x0BC2: return "uu";
            case 0x0BC6: return "e";
            case 0x0BC7: return "ee";
            case 0x0BC8: return "ai";
            case 0x0BCA: return "o";
            case 0x0BCB: return "oo";
            case 0x0BCC: return "au";
            default: return null;
        }
    }

    static String tamilToSearchLatin(String value, boolean partialQuery) {
        int[] cps = value.codePoints().toArray();
        StringBuilder out = new StringBuilder(value.length() + 8);
        for (int i = 0; i < cps.length; i++) {
            int cp = cps[i];
            if (cp < 0x0B80 || cp > 0x0BFF) {
                out.appendCodePoint(cp);
                continue;
            }
            String independent = tamilIndependent(cp);
            if (independent != null) {
                if (cp == 0x0B92 && i + 1 < cps.length && cps[i + 1] == 0x0BD7) {
                    out.append("au");
                    i++;
                    continue;
                }
                out.append(independent);
                continue;
            }
            String consonant = tamilConsonant(cp);
            if (consonant != null) {
                out.append(consonant);
                int next = i + 1 < cps.length ? cps[i + 1] : -1;
                if (next == 0x0BCD) {
                    i++;
                    continue;
                }
                if (next == 0x0BC6 || next == 0x0BC7) {
                    int after = i + 2 < cps.length ? cps[i + 2] : -1;
                    if (after == 0x0BBE) {
                        out.append('o');
                        i += 2;
                        continue;
                    }
                    if (after == 0x0BD7) {
                        out.append("au");
                        i += 2;
                        continue;
                    }
                }
                String sign = next < 0 ? null : tamilSign(next);
                if (sign != null) {
                    out.append(sign);
                    i++;
                    continue;
                }
                if (next < 0 && partialQuery) continue;
                out.append('a');
                continue;
            }
            String sign = tamilSign(cp);
            if (sign != null) out.append(sign);
            // Virama, length mark, aytham and Tamil digits have no Latin sound.
        }
        return out.toString();
    }

    private static boolean isLooseVowel(int ch) {
        return ch == 'a' || ch == 'e' || ch == 'i' || ch == 'o' || ch == 'u';
    }

    private static String looseMap(int ch) {
        switch (ch) {
            case 'b': return "p";
            case 'c': return "k";
            case 'd': return "t";
            case 'e': return "i";
            case 'f': return "p";
            case 'g': return "k";
            case 'j': return "s";
            case 'o': return "u";
            case 'q': return "k";
            case 'w': return "v";
            case 'x': return "ks";
            default: return null;
        }
    }

    /** Loose key: folds Indian-English spelling variants (see loosePlaceKey in the Node builder). */
    public static String looseKey(String strict, boolean partialQuery) {
        String latin = tamilToSearchLatin(strict == null ? "" : strict, partialQuery);
        StringBuilder out = new StringBuilder(latin.length() + 2);
        int previousInput = 0;
        for (int i = 0; i < latin.length(); ) {
            int ch = latin.codePointAt(i);
            i += Character.charCount(ch);
            if (ch == 'h' && previousInput >= 'a' && previousInput <= 'z' && !isLooseVowel(previousInput)) {
                previousInput = ch;
                continue;
            }
            String mapped = looseMap(ch);
            if (mapped == null) mapped = new String(Character.toChars(ch));
            for (int j = 0; j < mapped.length(); ) {
                int piece = mapped.codePointAt(j);
                j += Character.charCount(piece);
                int last = 0;
                if (out.length() > 0) last = out.codePointBefore(out.length());
                if (piece == last && (piece == ' ' || Character.isLetter(piece))) continue;
                out.appendCodePoint(piece);
            }
            previousInput = ch;
        }
        return out.toString();
    }

    /**
     * Allocation-free loose key for UTF-8 strict keys. ASCII keys use a direct
     * byte loop; keys with Tamil or other non-ASCII text use the String path.
     */
    private static int looseBytes(byte[] key, int length, byte[] out) {
        boolean ascii = true;
        for (int i = 0; i < length; i++) {
            if (key[i] < 0) {
                ascii = false;
                break;
            }
        }
        if (!ascii) {
            byte[] bytes = looseKey(new String(key, 0, length, StandardCharsets.UTF_8), false)
                    .getBytes(StandardCharsets.UTF_8);
            int count = Math.min(bytes.length, out.length);
            System.arraycopy(bytes, 0, out, 0, count);
            return count;
        }
        int written = 0;
        int previousInput = 0;
        for (int i = 0; i < length; i++) {
            int ch = key[i];
            if (ch == 'h' && previousInput >= 'a' && previousInput <= 'z' && !isLooseVowel(previousInput)) {
                previousInput = ch;
                continue;
            }
            int first;
            int second = 0;
            switch (ch) {
                case 'b': first = 'p'; break;
                case 'c': first = 'k'; break;
                case 'd': first = 't'; break;
                case 'e': first = 'i'; break;
                case 'f': first = 'p'; break;
                case 'g': first = 'k'; break;
                case 'j': first = 's'; break;
                case 'o': first = 'u'; break;
                case 'q': first = 'k'; break;
                case 'w': first = 'v'; break;
                case 'x': first = 'k'; second = 's'; break;
                default: first = ch; break;
            }
            if (written == 0 || !sameCollapsible(out[written - 1], first)) out[written++] = (byte) first;
            if (second != 0 && !sameCollapsible(out[written - 1], second)) out[written++] = (byte) second;
            previousInput = ch;
        }
        return written;
    }

    private static boolean sameCollapsible(int last, int piece) {
        return last == piece && (piece == ' ' || (piece >= 'a' && piece <= 'z'));
    }
}
