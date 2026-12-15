package in.smvastroservices.horoscope;

import android.app.Activity;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/**
 * Birth-place search used by the Marriage Matching screen (one picker for the bride, one for the groom).
 * It follows exactly the same rules as the Horoscope screen: the bundled offline India + worldwide place
 * database answers first; the online search is only an optional, debounced extra; a bundled place already
 * carries its IANA timezone, so no server is needed for it.
 */
final class BirthPlacePicker {
    private static final String LOCATION_BACKEND = "https://smvastroservices.astroservices.workers.dev";

    interface Listener {
        /** Called on the UI thread whenever the selected place (or its absence) changes. */
        void onPlaceChanged(BirthPlacePicker picker);
    }

    private final Activity activity;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService offlineWorker = Executors.newSingleThreadExecutor();
    private final ExecutorService onlineWorker = Executors.newSingleThreadExecutor();
    private final ExecutorService timezoneWorker = Executors.newSingleThreadExecutor();
    private final EditText search;
    private final TextView status;
    private final ScrollView resultsScroll;
    private final LinearLayout results;
    private final List<JSONObject> offlineRows = new ArrayList<>();
    private final List<JSONObject> onlineRows = new ArrayList<>();
    private Listener listener;
    private Runnable pendingOffline;
    private Runnable pendingOnline;
    private Future<?> offlineTask;
    private Future<?> onlineTask;
    private volatile HttpURLConnection onlineConnection;
    private volatile long generation;
    private boolean suppressWatcher;
    private boolean offlineComplete;
    private String offlineError;
    private boolean english;

    private String selectedPlace = "";
    private String latitude = "";
    private String longitude = "";
    private String timezone = "";

    /** Vertical gestures inside the suggestion list scroll the list first, then the page. */
    private static final class ResultsScrollView extends ScrollView {
        private float lastTouchY;

        ResultsScrollView(android.content.Context context) {
            super(context);
            setFillViewport(false);
            setVerticalScrollBarEnabled(true);
            setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);
        }

        @Override public boolean onInterceptTouchEvent(MotionEvent event) {
            ViewParent parent = getParent();
            int action = event.getActionMasked();
            if (action == MotionEvent.ACTION_DOWN) {
                lastTouchY = event.getY();
                disallow(parent, canScrollVertically(-1) || canScrollVertically(1));
            } else if (action == MotionEvent.ACTION_MOVE) {
                float delta = event.getY() - lastTouchY;
                if (delta != 0f) {
                    boolean canScroll = canScrollVertically(delta > 0f ? -1 : 1);
                    disallow(parent, canScroll);
                    lastTouchY = event.getY();
                    if (!canScroll) return false;
                }
            } else if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
                disallow(parent, false);
            }
            return super.onInterceptTouchEvent(event);
        }

        private void disallow(ViewParent parent, boolean value) {
            if (parent != null) parent.requestDisallowInterceptTouchEvent(value);
        }
    }

    BirthPlacePicker(Activity activity, LinearLayout parent, String caption, boolean english) {
        this.activity = activity;
        this.english = english;

        TextView label = new TextView(activity);
        label.setText(caption);
        label.setTextSize(13);
        label.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        NativeUi.styleLabel(label);
        parent.addView(label);

        search = new EditText(activity);
        NativeUi.styleField(search);
        search.setHint("Type city, town or village");
        parent.addView(search, matchWrap());

        results = new LinearLayout(activity);
        results.setOrientation(LinearLayout.VERTICAL);
        resultsScroll = new ResultsScrollView(activity);
        resultsScroll.addView(results, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        resultsScroll.setVisibility(View.GONE);
        LinearLayout.LayoutParams resultsParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, NativeUi.dpValue(activity, 230));
        resultsParams.bottomMargin = NativeUi.dpValue(activity, 6);
        parent.addView(resultsScroll, resultsParams);

        status = new TextView(activity);
        status.setTextSize(13);
        NativeUi.styleStatus(status);
        status.setText(t("இரண்டு எழுத்துகள் உள்ளிட்டவுடன் ஊர்ப் பெயர்கள் இங்கே தோன்றும்.",
                "Place names appear here after two letters."));
        parent.addView(status, matchWrap());

        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable value) { onTyped(value == null ? "" : value.toString().trim()); }
        });
    }

    void setListener(Listener value) { listener = value; }

    void setEnglish(boolean value) {
        english = value;
        if (isReady()) status.setText(readyText());
    }

    boolean isReady() {
        return !latitude.isEmpty() && !longitude.isEmpty() && !timezone.isEmpty();
    }

    String latitude() { return latitude; }
    String longitude() { return longitude; }
    String timezone() { return timezone; }
    String placeName() { return selectedPlace.isEmpty() ? search.getText().toString().trim() : selectedPlace; }

    /** Restores a previously chosen place without running a search. */
    void setPlace(String name, String lat, String lon, String zone) {
        suppressWatcher = true;
        search.setText(name);
        suppressWatcher = false;
        selectedPlace = name;
        latitude = lat;
        longitude = lon;
        timezone = zone;
        status.setText(readyText());
        notifyChanged();
    }

    void close() {
        handler.removeCallbacksAndMessages(null);
        cancelSearches();
        offlineWorker.shutdownNow();
        onlineWorker.shutdownNow();
        timezoneWorker.shutdownNow();
    }

    private String t(String ta, String en) { return english ? en : ta; }

    private String readyText() {
        return t("தேர்வு செய்த இடம்: ", "Selected place: ") + selectedPlace + "\nTime Zone: " + timezone;
    }

    private void notifyChanged() {
        if (listener != null) listener.onPlaceChanged(this);
    }

    private void onTyped(String query) {
        if (suppressWatcher) return;
        generation++;
        final long current = generation;
        selectedPlace = "";
        latitude = "";
        longitude = "";
        timezone = "";
        notifyChanged();
        if (pendingOffline != null) handler.removeCallbacks(pendingOffline);
        if (pendingOnline != null) handler.removeCallbacks(pendingOnline);
        cancelSearches();
        offlineRows.clear();
        onlineRows.clear();
        offlineError = null;
        offlineComplete = false;
        results.removeAllViews();
        resultsScroll.setVisibility(View.GONE);
        if (query.length() < 2) {
            status.setText(t("குறைந்தது இரண்டு எழுத்துகள் உள்ளிடவும்.", "Type at least two letters."));
            return;
        }
        status.setText(t("Offline இடங்களில் உடனடியாகத் தேடுகிறது…", "Searching offline places…"));
        pendingOffline = () -> { pendingOffline = null; searchOffline(query, current); };
        handler.post(pendingOffline);
        pendingOnline = () -> { pendingOnline = null; searchOnline(query, current); };
        handler.postDelayed(pendingOnline, 240L);
    }

    private void cancelSearches() {
        if (offlineTask != null) { offlineTask.cancel(false); offlineTask = null; }
        if (onlineTask != null) { onlineTask.cancel(true); onlineTask = null; }
        HttpURLConnection connection = onlineConnection;
        onlineConnection = null;
        if (connection != null) connection.disconnect();
    }

    private void searchOffline(String query, long current) {
        offlineTask = offlineWorker.submit(() -> {
            if (current != generation) return;
            List<JSONObject> rows;
            String failure = null;
            try {
                rows = NativeOfflinePlaceSearch.search(activity.getApplicationContext(), query, 70);
            } catch (Exception error) {
                rows = new ArrayList<>();
                failure = error.getClass().getSimpleName() + ": "
                        + (error.getMessage() == null ? "Offline place data could not be opened." : error.getMessage());
            }
            final List<JSONObject> found = rows;
            final String errorText = failure;
            activity.runOnUiThread(() -> update(query, current, true, found, errorText));
        });
    }

    private void searchOnline(String query, long current) {
        onlineTask = onlineWorker.submit(() -> {
            List<JSONObject> rows;
            try {
                rows = fetchOnline(query);
            } catch (Exception error) {
                rows = new ArrayList<>();
            }
            if (rows.isEmpty()) return;
            final List<JSONObject> found = rows;
            activity.runOnUiThread(() -> update(query, current, false, found, null));
        });
    }

    private List<JSONObject> fetchOnline(String query) throws Exception {
        String address = LOCATION_BACKEND + "/api/locations/search?q="
                + URLEncoder.encode(query, "UTF-8") + "&limit=70&lang=en";
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        onlineConnection = connection;
        connection.setRequestMethod("GET");
        connection.setConnectTimeout(2500);
        connection.setReadTimeout(3500);
        connection.setRequestProperty("Accept", "application/json");
        try {
            int code = connection.getResponseCode();
            if (code < 200 || code >= 300) return new ArrayList<>();
            StringBuilder raw = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) raw.append(line);
            }
            JSONObject response = new JSONObject(raw.toString());
            JSONArray rows = response.optJSONArray("rows");
            if (!response.optBoolean("ok") || rows == null) return new ArrayList<>();
            List<JSONObject> places = new ArrayList<>();
            for (int i = 0; i < rows.length() && places.size() < 70; i++) {
                JSONObject row = rows.optJSONObject(i);
                if (row == null) continue;
                double lat = row.optDouble("latitude", row.optDouble("lat", Double.NaN));
                double lon = row.optDouble("longitude", row.optDouble("lon", Double.NaN));
                if (Double.isNaN(lat) || Double.isInfinite(lat) || Double.isNaN(lon) || Double.isInfinite(lon)
                        || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
                places.add(row);
            }
            return places;
        } finally {
            connection.disconnect();
            if (onlineConnection == connection) onlineConnection = null;
        }
    }

    private void update(String query, long current, boolean offline, List<JSONObject> rows, String error) {
        if (current != generation || !search.getText().toString().trim().equals(query)) return;
        if (offline) {
            offlineRows.clear();
            if (rows != null) offlineRows.addAll(rows);
            offlineError = error;
            offlineComplete = true;
        } else {
            onlineRows.clear();
            if (rows != null) onlineRows.addAll(rows);
        }
        render(query, current);
    }

    private void render(String query, long current) {
        if (current != generation || !search.getText().toString().trim().equals(query)) return;
        Map<String, JSONObject> merged = new LinkedHashMap<>();
        addUnique(merged, offlineRows);
        addUnique(merged, onlineRows);
        results.removeAllViews();
        int shown = 0;
        for (JSONObject place : merged.values()) {
            if (shown >= 70) break;
            TextView item = new TextView(activity);
            item.setText(place.optString("place", query));
            item.setTextColor(NativeUi.INK);
            item.setTextSize(14);
            item.setTypeface(Typeface.create("serif", Typeface.NORMAL));
            item.setGravity(Gravity.CENTER_VERTICAL);
            int pad = NativeUi.dpValue(activity, 10);
            item.setPadding(NativeUi.dpValue(activity, 14), pad, NativeUi.dpValue(activity, 14), pad);
            item.setMinHeight(NativeUi.dpValue(activity, 42));
            item.setBackground(NativeUi.inputBackground(activity));
            item.setClickable(true);
            item.setFocusable(true);
            item.setOnClickListener(view -> select(place));
            LinearLayout.LayoutParams itemParams = matchWrap();
            itemParams.bottomMargin = NativeUi.dpValue(activity, 4);
            results.addView(item, itemParams);
            shown++;
        }
        if (shown == 0) {
            resultsScroll.setVisibility(View.GONE);
            if (!offlineComplete) {
                status.setText(t("Offline இடத் தரவு தேடப்படுகிறது…", "Searching offline places…"));
            } else if (offlineError != null) {
                status.setText(t("Offline இடத் தரவைத் திறக்க முடியவில்லை: ", "Offline place data could not be opened: ") + offlineError);
            } else {
                status.setText(t("Offline-ல் பொருத்தமான இடம் கிடைக்கவில்லை. வேறு பெயரை முயற்சிக்கவும்.",
                        "No matching offline place. Try another name."));
            }
        } else {
            resultsScroll.setVisibility(View.VISIBLE);
            resultsScroll.post(() -> resultsScroll.scrollTo(0, 0));
            status.setText(english ? shown + " places found. Choose the correct one."
                    : shown + " இடங்கள் கிடைத்துள்ளன. சரியான ஊரைத் தேர்வு செய்யவும்.");
        }
    }

    private void addUnique(Map<String, JSONObject> target, List<JSONObject> rows) {
        for (JSONObject place : rows) {
            if (place == null || target.size() >= 70) break;
            String key = keyOf(place);
            if (!key.isEmpty() && !target.containsKey(key)) target.put(key, place);
        }
    }

    private String keyOf(JSONObject place) {
        String lat = place.optString("latitude", place.optString("lat", "")).trim();
        String lon = place.optString("longitude", place.optString("lon", "")).trim();
        if (!lat.isEmpty() && !lon.isEmpty()) {
            try {
                return String.format(Locale.ROOT, "%.6f|%.6f", Double.parseDouble(lat), Double.parseDouble(lon));
            } catch (NumberFormatException ignored) {
                // Fall through to the displayed place name.
            }
        }
        return place.optString("place", "").trim().toLowerCase(Locale.ROOT);
    }

    private void select(JSONObject place) {
        generation++;
        if (pendingOffline != null) handler.removeCallbacks(pendingOffline);
        if (pendingOnline != null) handler.removeCallbacks(pendingOnline);
        cancelSearches();
        suppressWatcher = true;
        search.setText(place.optString("place", ""));
        suppressWatcher = false;
        offlineRows.clear();
        onlineRows.clear();
        offlineError = null;
        results.removeAllViews();
        resultsScroll.setVisibility(View.GONE);
        resolve(place);
    }

    private void resolve(JSONObject place) {
        final double lat = place.optDouble("latitude", Double.NaN);
        final double lon = place.optDouble("longitude", Double.NaN);
        if (Double.isNaN(lat) || Double.isInfinite(lat) || Double.isNaN(lon) || Double.isInfinite(lon)) {
            status.setText(t("தேர்ந்தெடுத்த இடத்தின் coordinates சரியாக இல்லை.", "The selected place has invalid coordinates."));
            return;
        }
        String bundledZone = place.optString("timezone", "").trim();
        if (!bundledZone.isEmpty()) {
            apply(place, lat, lon, bundledZone);
            return;
        }
        final long selected = generation;
        final String selectedName = place.optString("place", "");
        status.setText(t("இடத்தின் Time Zone உறுதிப்படுத்தப்படுகிறது…", "Confirming the place Time Zone…"));
        timezoneWorker.execute(() -> {
            try {
                String address = LOCATION_BACKEND + "/api/locations/timezone?lat="
                        + URLEncoder.encode(String.valueOf(lat), "UTF-8") + "&lng="
                        + URLEncoder.encode(String.valueOf(lon), "UTF-8");
                HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
                connection.setRequestMethod("GET");
                connection.setConnectTimeout(2500);
                connection.setReadTimeout(3500);
                connection.setRequestProperty("Accept", "application/json");
                JSONObject zone;
                try {
                    int code = connection.getResponseCode();
                    if (code < 200 || code >= 300) throw new Exception("Timezone HTTP " + code);
                    StringBuilder raw = new StringBuilder();
                    try (BufferedReader reader = new BufferedReader(
                            new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = reader.readLine()) != null) raw.append(line);
                    }
                    zone = new JSONObject(raw.toString());
                } finally {
                    connection.disconnect();
                }
                final String zoneId = zone.optString("timezoneId", zone.optString("timezone", "")).trim();
                if (!zone.optBoolean("ok") || zoneId.isEmpty()) throw new Exception("Selected-place timezone unavailable.");
                activity.runOnUiThread(() -> {
                    if (selected != generation || !search.getText().toString().trim().equals(selectedName)) return;
                    apply(place, lat, lon, zoneId);
                });
            } catch (Exception error) {
                activity.runOnUiThread(() -> {
                    if (selected != generation || !search.getText().toString().trim().equals(selectedName)) return;
                    status.setText(t("இந்த இடத்திற்கான Time Zone பெற இணைய இணைப்பு தேவைப்படுகிறது.",
                            "An internet connection is needed to get this place's Time Zone."));
                });
            }
        });
    }

    private void apply(JSONObject place, double lat, double lon, String zoneId) {
        latitude = String.valueOf(lat);
        longitude = String.valueOf(lon);
        timezone = zoneId;
        selectedPlace = place.optString("place", "");
        status.setText(readyText());
        notifyChanged();
    }

    private static LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
}
