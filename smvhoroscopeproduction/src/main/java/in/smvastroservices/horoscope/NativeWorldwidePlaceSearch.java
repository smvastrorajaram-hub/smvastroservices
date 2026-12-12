package in.smvastroservices.horoscope;

import android.content.Context;

import org.json.JSONObject;

import java.util.List;

/** Worldwide adapter for the shared compact offline place database. */
final class NativeWorldwidePlaceSearch {
    private NativeWorldwidePlaceSearch() {}

    static List<JSONObject> search(Context context, String query, int requestedLimit) throws Exception {
        return NativePlaceDatabase.search(context, NativePlaceDatabase.WORLDWIDE, query, requestedLimit);
    }
}
