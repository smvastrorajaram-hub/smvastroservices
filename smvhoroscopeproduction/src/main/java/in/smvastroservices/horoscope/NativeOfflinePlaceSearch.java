package in.smvastroservices.horoscope;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.util.ArrayList;
import java.util.List;

/**
 * One offline place search for the whole HOROSCOPE APK: every bundled India
 * place plus the worldwide GeoNames places, served from a single indexed
 * database asset ({@link NativePlaceDatabase#ASSET_PATH}).
 *
 * <p>The asset is stored uncompressed in the APK (it is already chunk-compressed)
 * and memory-mapped, so opening it costs almost nothing and uses no Java heap.
 * If a device or build tool returns it compressed, it is read into memory once.
 */
final class NativeOfflinePlaceSearch {
    private static final Object LOCK = new Object();
    private static volatile NativePlaceDatabase database;

    private NativeOfflinePlaceSearch() {}

    /** Opens the database (and touches the first chunks) so the first keystroke is instant. */
    static void warm(Context context) {
        try {
            NativePlaceDatabase opened = open(context);
            opened.search("sa", 5);
        } catch (Exception ignored) {
            // The real search reports the error when the person actually searches.
        }
    }

    static List<JSONObject> search(Context context, String query, int limit) throws IOException, JSONException {
        NativePlaceDatabase opened = open(context);
        List<NativePlaceDatabase.Place> places = opened.search(query, limit);
        List<JSONObject> rows = new ArrayList<>(places.size());
        for (NativePlaceDatabase.Place place : places) {
            rows.add(new JSONObject()
                    .put("id", Long.toString(place.sourceId))
                    .put("place", place.display)
                    .put("latitude", place.latitude)
                    .put("longitude", place.longitude)
                    .put("timezone", place.timezone)
                    .put("timezoneSource", "bundled-offline-places")
                    .put("locationSource", place.india ? "offline-india" : "offline-world")
                    .put("countryCode", place.countryCode)
                    .put("_searchScore", place.score)
                    .put("_population", place.approximatePopulation()));
        }
        return rows;
    }

    private static NativePlaceDatabase open(Context context) throws IOException {
        NativePlaceDatabase current = database;
        if (current != null) return current;
        synchronized (LOCK) {
            if (database == null) database = load(context.getApplicationContext().getAssets());
            return database;
        }
    }

    private static NativePlaceDatabase load(AssetManager assets) throws IOException {
        try (AssetFileDescriptor descriptor = assets.openFd(NativePlaceDatabase.ASSET_PATH);
             FileInputStream stream = descriptor.createInputStream();
             FileChannel channel = stream.getChannel()) {
            ByteBuffer mapped = channel.map(FileChannel.MapMode.READ_ONLY,
                    descriptor.getStartOffset(), descriptor.getDeclaredLength());
            return new NativePlaceDatabase(mapped);
        } catch (IOException compressedOrUnmappable) {
            // openFd() fails for compressed assets; read the (already compact) file instead.
            try (InputStream input = assets.open(NativePlaceDatabase.ASSET_PATH)) {
                ByteArrayOutputStream output = new ByteArrayOutputStream(8 * 1024 * 1024);
                byte[] buffer = new byte[64 * 1024];
                int read;
                while ((read = input.read(buffer)) >= 0) output.write(buffer, 0, read);
                return new NativePlaceDatabase(ByteBuffer.wrap(output.toByteArray()));
            }
        }
    }
}