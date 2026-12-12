package in.smvastroservices.horoscope;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteException;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.zip.GZIPInputStream;

/**
 * Shared compact offline birthplace database.
 *
 * Each India/Worldwide place is stored once in SQLite. Search terms retain only
 * the normalized name, score and place ID. One-character queries use the small
 * pre-ranked quick table; queries of two or more codepoints use
 * the indexed full-prefix term table.
 */
final class NativePlaceDatabase {
    static final int INDIA = 0;
    static final int WORLDWIDE = 1;
    private static final int SCHEMA_VERSION = 2;
    private static final int MAX_RESULTS = 35;
    private static final String ASSET_PATH = "native/places/places.sqlite.gz";
    private static final String MANIFEST_ASSET_PATH = "native/places/manifest.json";
    private static final String DATABASE_FILE_PREFIX = "smv-place-search-v2-";
    private static final Object DATABASE_LOCK = new Object();
    private static volatile SQLiteDatabase cachedDatabase;
    private static volatile String cachedDatabaseId;

    private NativePlaceDatabase() {}

    static void prepare(Context context) throws Exception {
        database(context.getApplicationContext());
    }

    static List<JSONObject> search(
            Context context, int dataset, String query, int requestedLimit) throws Exception {
        String normalizedQuery = normalize(query);
        if (normalizedQuery.isEmpty()) return new ArrayList<>();
        if (dataset != INDIA && dataset != WORLDWIDE) {
            throw new IllegalArgumentException("Unknown offline place dataset: " + dataset);
        }

        int limit = Math.max(1, Math.min(MAX_RESULTS, requestedLimit));
        SQLiteDatabase db = database(context.getApplicationContext());
        int codepoints = normalizedQuery.codePointCount(0, normalizedQuery.length());
        boolean numericPrefix = Character.isDigit(normalizedQuery.codePointAt(0));

        String sql;
        String[] args;
        String displayName = "(p.name || p.display_suffix)";
        String countryCode = "CASE WHEN p.dataset=0 THEN 'IN' ELSE cc.value END";
        String metadataJoins =
                "JOIN timezone_dictionary tz ON tz.id=p.timezone_id " +
                "LEFT JOIN country_dictionary cc ON cc.id=p.country_id ";

        if (codepoints <= 1) {
            sql = "SELECT p.id,p.name," + displayName + " AS display_name," +
                    "p.latitude,p.longitude,tz.value AS timezone,p.population," +
                    countryCode + " AS country_code,q.score " +
                    "FROM quick_suggestions q " +
                    "CROSS JOIN places p ON p.dataset=q.dataset AND p.id=q.place_id " +
                    metadataJoins +
                    "WHERE q.dataset=? AND q.prefix=? " +
                    "ORDER BY q.rank LIMIT ?";
            args = new String[]{String.valueOf(dataset), normalizedQuery, String.valueOf(limit)};
        } else {
            String order = numericPrefix
                    ? "CAST(p.name AS INTEGER) ASC, p.name COLLATE NOCASE ASC, " +
                            displayName + " COLLATE NOCASE ASC"
                    : "MIN(t.score) ASC, p.population DESC, " +
                            displayName + " COLLATE NOCASE ASC";
            sql = "SELECT p.id,p.name," + displayName + " AS display_name," +
                    "p.latitude,p.longitude,tz.value AS timezone,p.population," +
                    countryCode + " AS country_code,MIN(t.score) AS match_score " +
                    "FROM search_terms t " +
                    "CROSS JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id " +
                    metadataJoins +
                    "WHERE t.dataset=? AND t.term GLOB ? " +
                    "GROUP BY p.id ORDER BY " + order + " LIMIT ?";
            // normalize() removes GLOB metacharacters, so the appended wildcard is safe.
            args = new String[]{String.valueOf(dataset), normalizedQuery + "*", String.valueOf(limit)};
        }

        List<JSONObject> results = new ArrayList<>(limit);
        try (Cursor cursor = db.rawQuery(sql, args)) {
            while (cursor.moveToNext()) {
                JSONObject place = new JSONObject()
                        .put("placeId", cursor.getLong(0))
                        .put("place", cursor.getString(2))
                        .put("latitude", cursor.getDouble(3))
                        .put("longitude", cursor.getDouble(4))
                        .put("timezone", cursor.getString(5))
                        .put("timezoneSource", dataset == INDIA
                                ? "bundled-india-place-data" : "bundled-world-geonames")
                        .put("locationSource", dataset == INDIA ? "offline-india" : "offline-world")
                        .put("_searchScore", cursor.getInt(8))
                        .put("_population", cursor.getLong(6));
                if (dataset == WORLDWIDE) {
                    place.put("countryCode", cursor.getString(7));
                } else {
                    place.put("countryCode", "IN");
                }
                results.add(place);
            }
        }
        return results;
    }

    private static SQLiteDatabase database(Context context) throws Exception {
        SQLiteDatabase current = cachedDatabase;
        String currentId = cachedDatabaseId;
        if (current != null && current.isOpen() && currentId != null) return current;

        String databaseId = readDatabaseId(context);
        synchronized (DATABASE_LOCK) {
            current = cachedDatabase;
            if (current != null && current.isOpen()) {
                if (databaseId.equals(cachedDatabaseId)) return current;
                current.close();
                cachedDatabase = null;
                cachedDatabaseId = null;
            }

            File directory = context.getNoBackupFilesDir();
            File target = new File(directory, DATABASE_FILE_PREFIX + databaseId + ".sqlite");
            if (target.isFile() && target.length() > 0L) {
                try {
                    current = openAndVerify(target);
                    cachedDatabase = current;
                    cachedDatabaseId = databaseId;
                    removeOlderDatabaseFiles(directory, target.getName());
                    return current;
                } catch (Exception invalidCache) {
                    target.delete();
                }
            }

            File temporary = new File(directory, target.getName() + ".tmp");
            if (temporary.exists()) temporary.delete();
            try {
                extractDatabase(context, temporary);
                if (!temporary.isFile() || temporary.length() == 0L) {
                    throw new IOException("The compact offline place database extracted as an empty file.");
                }
                if (target.exists() && !target.delete()) {
                    throw new IOException("Could not replace the previous offline place database.");
                }
                if (!temporary.renameTo(target)) {
                    throw new IOException("Could not activate the extracted offline place database.");
                }
                current = openAndVerify(target);
                cachedDatabase = current;
                cachedDatabaseId = databaseId;
                removeOlderDatabaseFiles(directory, target.getName());
                return current;
            } catch (Exception error) {
                temporary.delete();
                target.delete();
                throw error;
            }
        }
    }

    /**
     * A content fingerprint changes whenever the packaged database changes.
     * This prevents an app update from silently reusing an older extracted DB.
     */
    private static String readDatabaseId(Context context) throws Exception {
        try (InputStream input = context.getAssets().open(MANIFEST_ASSET_PATH);
             BufferedInputStream buffered = new BufferedInputStream(input);
             ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] block = new byte[4096];
            int count;
            while ((count = buffered.read(block)) != -1) bytes.write(block, 0, count);
            JSONObject manifest = new JSONObject(bytes.toString(StandardCharsets.UTF_8.name()));
            if (manifest.optInt("schemaVersion", -1) != SCHEMA_VERSION) {
                throw new IOException("The compact place database schema version is not supported.");
            }
            String value = manifest.optString("databaseId", "");
            if (!value.matches("[0-9a-f]{16}")) {
                throw new IOException("The compact place database fingerprint is missing or invalid.");
            }
            return value;
        }
    }

    private static void removeOlderDatabaseFiles(File directory, String currentName) {
        File[] files = directory.listFiles((dir, name) ->
                name.startsWith(DATABASE_FILE_PREFIX) && name.endsWith(".sqlite")
                        && !name.equals(currentName));
        if (files == null) return;
        for (File file : files) {
            // Older fingerprints are not needed after the current asset is verified.
            file.delete();
        }
    }

    private static void extractDatabase(Context context, File output) throws IOException {
        File parent = output.getParentFile();
        if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
            throw new IOException("Could not create the offline place database directory.");
        }
        try (InputStream raw = context.getAssets().open(ASSET_PATH);
             GZIPInputStream gzip = new GZIPInputStream(new BufferedInputStream(raw, 64 * 1024));
             FileOutputStream file = new FileOutputStream(output);
             BufferedOutputStream buffered = new BufferedOutputStream(file, 64 * 1024)) {
            byte[] block = new byte[64 * 1024];
            int count;
            while ((count = gzip.read(block)) != -1) {
                buffered.write(block, 0, count);
            }
            buffered.flush();
            file.getFD().sync();
        }
    }

    private static SQLiteDatabase openAndVerify(File file) throws Exception {
        SQLiteDatabase db = SQLiteDatabase.openDatabase(
                file.getAbsolutePath(), null,
                SQLiteDatabase.OPEN_READONLY | SQLiteDatabase.NO_LOCALIZED_COLLATORS);
        try (Cursor cursor = db.rawQuery("PRAGMA user_version", null)) {
            if (!cursor.moveToFirst() || cursor.getInt(0) != SCHEMA_VERSION) {
                throw new SQLiteException("Offline place database schema version is not supported.");
            }
        } catch (Exception error) {
            db.close();
            throw error;
        }
        return db;
    }

    private static String normalize(String value) {
        String source = java.text.Normalizer.normalize(
                value == null ? "" : value, java.text.Normalizer.Form.NFKD)
                .toLowerCase(Locale.ROOT);
        StringBuilder result = new StringBuilder(source.length());
        boolean pendingSpace = false;
        for (int offset = 0; offset < source.length();) {
            int codepoint = source.codePointAt(offset);
            offset += Character.charCount(codepoint);
            int type = Character.getType(codepoint);
            if (type == Character.NON_SPACING_MARK
                    || type == Character.COMBINING_SPACING_MARK
                    || type == Character.ENCLOSING_MARK) {
                continue;
            }
            if (Character.isLetterOrDigit(codepoint)) {
                if (pendingSpace && result.length() > 0) result.append(' ');
                result.appendCodePoint(codepoint);
                pendingSpace = false;
            } else {
                pendingSpace = true;
            }
        }
        return result.toString();
    }
}
