package in.smvastroservices.horoscope;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import in.smvastroservices.nativeengine.NativeInputParser;
import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class NativeHoroscopeActivity extends Activity {
    private static final String FIREBASE = "https://identitytoolkit.googleapis.com/v1/accounts:";
    private static final String SECURE_TOKEN = "https://securetoken.googleapis.com/v1/token";
    private static final String BACKEND = "https://smvastroservices.onrender.com";
    private static final String LOCATION_BACKEND = "https://smvastroservices.astroservices.workers.dev";
    private static final String AUTH_PREFS = "smv-horoscope-native-auth";
    private final ExecutorService authWorker = Executors.newSingleThreadExecutor();
    private final ExecutorService locationWorker = Executors.newSingleThreadExecutor();
    private final ExecutorService locationOnlineWorker = Executors.newSingleThreadExecutor();
    private final ExecutorService locationTimezoneWorker = Executors.newSingleThreadExecutor();
    private volatile HttpURLConnection activeOnlineLocationConnection;
    private final Handler locationHandler = new Handler(Looper.getMainLooper());
    private SmvNativeCalculationRuntime runtime;
    private LinearLayout page;
    private EditText name, date, time, latitude, longitude, timezone;
    private EditText accountName, accountPhone, accountEmail, accountPassword, locationSearch;
    private LinearLayout registrationFields;
    private Button registerAction, registerSubmit;
    private TextView locationStatus, utcStatus;
    private ScrollView locationResultsScroll;
    private LinearLayout locationResults;
    private final List<JSONObject> offlineLocationResults = new ArrayList<>();
    private final List<JSONObject> onlineLocationResults = new ArrayList<>();
    private Runnable pendingLocationSearch;
    private long locationSearchGeneration;
    private boolean suppressLocationWatcher;
    private Button utcPreviewButton;
    private Button calculate, authLogout;
    private TextView status, output, authStatus;
    private LinearLayout resultHost;
    private HoroscopeReport report;
    private boolean englishResult;
    private HoroscopeChartView.Style chartStyle = HoroscopeChartView.Style.SOUTH;
    private Button languageTamil, languageEnglish, styleSouth, styleNorth, styleEast;
    private JSONObject lastResult, lastGochara;
    private String selectedPlace = "";
    private String sessionToken = "", sessionUid = "", sessionRole = "";

    /**
     * Handles vertical gestures before result TextViews receive them. This is
     * important because the results list is itself inside the form's outer
     * ScrollView: putting an OnTouchListener on this ScrollView is too late
     * when a clickable suggestion row is the initial touch target.
     */
    private static final class LocationResultsScrollView extends ScrollView {
        private float lastTouchY;

        LocationResultsScrollView(android.content.Context context) {
            super(context);
            setFillViewport(false);
            setVerticalScrollBarEnabled(true);
            setOverScrollMode(android.view.View.OVER_SCROLL_IF_CONTENT_SCROLLS);
            setSmoothScrollingEnabled(true);
        }

        @Override public boolean onInterceptTouchEvent(android.view.MotionEvent event) {
            android.view.ViewParent parent = getParent();
            int action = event.getActionMasked();

            if (action == android.view.MotionEvent.ACTION_DOWN) {
                lastTouchY = event.getY();
                requestParentIntercept(parent,
                        canScrollVertically(-1) || canScrollVertically(1));
            } else if (action == android.view.MotionEvent.ACTION_MOVE) {
                float deltaY = event.getY() - lastTouchY;
                if (deltaY != 0f) {
                    // Finger down means the list would scroll toward its top;
                    // finger up means the list would scroll toward its bottom.
                    int direction = deltaY > 0f ? -1 : 1;
                    boolean listCanScroll = canScrollVertically(direction);
                    requestParentIntercept(parent, listCanScroll);
                    lastTouchY = event.getY();
                    if (!listCanScroll) {
                        // At this edge, do not consume the drag. The outer form
                        // ScrollView may take over on the next MOVE event.
                        return false;
                    }
                }
            } else if (action == android.view.MotionEvent.ACTION_UP
                    || action == android.view.MotionEvent.ACTION_CANCEL) {
                requestParentIntercept(parent, false);
            }

            return super.onInterceptTouchEvent(event);
        }

        private void requestParentIntercept(android.view.ViewParent parent, boolean disallow) {
            if (parent != null) parent.requestDisallowInterceptTouchEvent(disallow);
        }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        buildUi();
        restoreSession();
        status.setText("Swiss Ephemeris கணக்கீட்டு இயந்திரம் தொடங்குகிறது…");
        calculate.setEnabled(false);
        SmvNativeCalculationRuntime.create(this, SmvNativeCalculationRuntime.Engine.HOROSCOPE)
                .whenComplete((value, error) -> runOnUiThread(() -> {
                    if (isFinishing() || isDestroyed()) { if (value != null) value.close(); return; }
                    if (error != null) {
                        status.setText("கணக்கீட்டு இயந்திரம் கிடைக்கவில்லை: " + rootMessage(error));
                        return;
                    }
                    runtime = value;
                    status.setText("தயார் • இணையமில்லா Swiss Ephemeris • ஆண்டுகள் 600–2999");
                    calculate.setEnabled(true);
                }));
    }

    private void buildUi() {
        ScrollView scroll = new ScrollView(this);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);
        NativeUi.addHeader(page, this, "SMV HOROSCOPE", "ஜாதகம் • Website Horoscope • Native Offline Engine");
        heading("Firebase கணக்கு / Firebase Account");
        accountEmail = field(page, "Email / மின்னஞ்சல்", "");
        accountPassword = field(page, "Password / கடவுச்சொல்", "");
        accountPassword.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
        authStatus = text("Login செய்யாமல் Offline ஜாதகக் கணக்கீட்டைத் தொடரலாம். Saved reports மற்றும் கணக்கு அம்சங்களுக்கு Login செய்யவும்.", 13, false);
        NativeUi.styleStatus(authStatus);
        page.addView(authStatus);
        addActionButton(page, "Login / உள்நுழை", this::loginAccount);
        registerAction = new Button(this);
        registerAction.setText("Register / புதிய கணக்கு");
        NativeUi.styleButton(registerAction);
        registerAction.setOnClickListener(view -> {
            registrationFields.setVisibility(android.view.View.VISIBLE);
            registerAction.setVisibility(android.view.View.GONE);
        });
        page.addView(registerAction, params());
        registrationFields = new LinearLayout(this);
        registrationFields.setOrientation(LinearLayout.VERTICAL);
        registrationFields.setVisibility(android.view.View.GONE);
        accountName = field(registrationFields, "பெயர் / Name", "");
        accountPhone = field(registrationFields, "மொபைல் எண் / Mobile", "");
        registerSubmit = new Button(this);
        registerSubmit.setText("Submit Registration / பதிவு செய்க");
        NativeUi.styleButton(registerSubmit);
        registerSubmit.setOnClickListener(view -> registerAccount());
        registrationFields.addView(registerSubmit, params());
        page.addView(registrationFields, params());
        addActionButton(page, "Forgot Password / கடவுச்சொல் மறந்துவிட்டதா?", this::requestPasswordReset);
        authLogout = new Button(this);
        authLogout.setText("Logout / வெளியேறு");
        NativeUi.styleButton(authLogout);
        authLogout.setVisibility(android.view.View.GONE);
        authLogout.setOnClickListener(view -> logoutAccount());
        page.addView(authLogout, params());
        NativeUi.addGap(page, this, 16);
        heading("ஜாதகக் கணிப்பு / Create Horoscope");
        TextView languageCaption = text("பலன் மொழி / Result Language", 13, true);
        NativeUi.styleLabel(languageCaption);
        page.addView(languageCaption);
        LinearLayout languageRow = choiceRow();
        languageTamil = choice(languageRow, "தமிழ்", () -> setResultLanguage(false));
        languageEnglish = choice(languageRow, "English", () -> setResultLanguage(true));
        TextView styleCaption = text("ஜாதகக் கட்ட அமைப்பு / Chart Style", 13, true);
        NativeUi.styleLabel(styleCaption);
        page.addView(styleCaption);
        LinearLayout styleRow = choiceRow();
        styleRow.setWeightSum(3f);
        styleNorth = choice(styleRow, "வட\nNorth", () -> setChartStyle(HoroscopeChartView.Style.NORTH));
        styleSouth = choice(styleRow, "தென்\nSouth", () -> setChartStyle(HoroscopeChartView.Style.SOUTH));
        styleEast = choice(styleRow, "கிழக்கு\nEast", () -> setChartStyle(HoroscopeChartView.Style.EAST));
        refreshChoices();
        name = field(page, "ஜாதகப் பெயர் / Native Name", "");
        date = field(page, "பிறந்த தேதி / Birth date (DD/MM/YYYY)", "31/07/1992");
        time = field(page, "பிறந்த நேரம் / Birth time", "10:05:25 PM");
        NativeInputParser.attachDateMask(date);
        NativeInputParser.attachTimeMask(time);
        locationSearch = field(page, "பிறந்த இடம் / Birth Place", "");
        locationSearch.setHint("Type city, town or village");

        locationResultsScroll = new LocationResultsScrollView(this);
        locationResults = new LinearLayout(this);
        locationResults.setOrientation(LinearLayout.VERTICAL);
        locationResultsScroll.setFillViewport(false);
        locationResultsScroll.setVerticalScrollBarEnabled(true);
        locationResultsScroll.setOverScrollMode(android.view.View.OVER_SCROLL_IF_CONTENT_SCROLLS);
        locationResultsScroll.addView(locationResults,
                new ScrollView.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT));
        locationResultsScroll.setVisibility(android.view.View.GONE);
        LinearLayout.LayoutParams locationResultsParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(230));
        locationResultsParams.bottomMargin = dp(6);
        page.addView(locationResultsScroll, locationResultsParams);

        locationStatus = text("இரண்டு எழுத்துகள் உள்ளிட்டவுடன் ஊர்ப் பெயர்கள் இங்கே தோன்றும்.", 13, false);
        NativeUi.styleStatus(locationStatus);
        page.addView(locationStatus, params());
        heading("UTC நேர மாற்றம் / UTC Time");
        utcStatus = text("பிறந்த இடம் தேர்வு செய்த பிறகு, பிறந்த தேதி மற்றும் நேரத்திற்கான UTC விவரம் இங்கே காட்டப்படும்.", 14, false);
        NativeUi.styleOutput(utcStatus);
        page.addView(utcStatus, params());
        utcPreviewButton = new Button(this);
        utcPreviewButton.setText("Show UTC Time / UTC நேரத்தைக் காட்டு");
        NativeUi.styleButton(utcPreviewButton);
        utcPreviewButton.setOnClickListener(view -> previewUtcBirthTime());
        page.addView(utcPreviewButton, params());
        TextWatcher utcInputWatcher = new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable value) {
                if (utcStatus != null && timezone != null && !timezone.getText().toString().trim().isEmpty()) {
                    utcStatus.setText("பிறந்த தேதி / நேரம் மாற்றப்பட்டது. புதிய UTC நேரத்தைக் காண Show UTC Time அழுத்தவும்.");
                }
            }
        };
        date.addTextChangedListener(utcInputWatcher);
        time.addTextChangedListener(utcInputWatcher);
        latitude = hiddenValue("");
        longitude = hiddenValue("");
        timezone = hiddenValue("");
        attachBirthLocationAutocomplete();
        calculate = new Button(this);
        calculate.setText("ஜாதகம் கணக்கிடு  •  Calculate");
        NativeUi.styleButton(calculate);
        calculate.setEnabled(false);
        page.addView(calculate, params());
        status = text("கணக்கீட்டு இயந்திரம் தயாராகிறது…", 14, false);
        NativeUi.styleStatus(status);
        NativeUi.addGap(page, this, 12);
        page.addView(status);
        output = text("ஜாதகக் கணக்கீடு செய்த பிறகு விவரங்கள் இங்கே காட்டப்படும்.", 14, false);
        NativeUi.styleOutput(output);
        output.setTextIsSelectable(true);
        page.addView(output);
        resultHost = new LinearLayout(this);
        resultHost.setOrientation(LinearLayout.VERTICAL);
        page.addView(resultHost, params());
        report = new HoroscopeReport(this, resultHost);
        calculate.setOnClickListener(view -> calculate());
        setContentView(scroll);
    }

    private void previewUtcBirthTime() {
        if (runtime == null) {
            utcStatus.setText("UTC கணக்கீட்டு இயந்திரம் தயாராகிறது. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.");
            return;
        }
        if (timezone == null || timezone.getText().toString().trim().isEmpty()) {
            utcStatus.setText("முதலில் Search Location மூலம் பிறந்த இடத்தைத் தேர்வு செய்யவும்.");
            return;
        }
        try {
            JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                    time.getText().toString(), latitude.getText().toString(),
                    longitude.getText().toString(), timezone.getText().toString(), "ta",
                    name.getText().toString());
            utcPreviewButton.setEnabled(false);
            utcStatus.setText("IANA Timezone மற்றும் வரலாற்று DST அடிப்படையில் UTC கணக்கிடப்படுகிறது…");
            runtime.resolveBirthTime(input).whenComplete((resolved, error) -> runOnUiThread(() -> {
                utcPreviewButton.setEnabled(true);
                if (error != null) {
                    utcStatus.setText("UTC நேரத்தைக் கணக்கிட முடியவில்லை: " + rootMessage(error));
                    return;
                }
                utcStatus.setText("பிறந்த இட Timezone: " + resolved.optString("timezone") +
                        "\nUTC Offset: " + resolved.optString("utcOffsetLabel") +
                        "\nUTC Date & Time: " + resolved.optString("utcDateTime"));
            }));
        } catch (Exception error) {
            utcStatus.setText("பிறந்த தேதி / நேரத்தைச் சரிபார்க்கவும்: " + error.getMessage());
        }
    }

    private void calculate() {
        if (runtime == null) return;
        if (latitude.getText().toString().trim().isEmpty()
                || longitude.getText().toString().trim().isEmpty()
                || timezone.getText().toString().trim().isEmpty()) {
            status.setText("ஜாதகம் கணக்கிடுவதற்கு முன் Search Location மூலம் பிறந்த இடத்தைத் தேர்வு செய்யவும்.");
            return;
        }
        calculate.setEnabled(false);
        status.setText(englishResult ? "Calculating the complete horoscope…" : "முழுமையான ஜாதகக் கணக்கீடு நடைபெறுகிறது…");
        try {
            JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                    time.getText().toString(), latitude.getText().toString(),
                    longitude.getText().toString(), timezone.getText().toString(), resultLanguage(),
                    name.getText().toString());
            // Transit chart uses the device's present date/time; birth data is unchanged.
            Date now = new Date();
            input.put("dailyDate", new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now));
            input.put("dailyTime", new SimpleDateFormat("HH:mm:ss", Locale.US).format(now));
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                if (error != null) {
                    calculate.setEnabled(true);
                    status.setText(englishResult ? "Calculation failed" : "கணக்கீடு தோல்வியடைந்தது");
                    output.setVisibility(android.view.View.VISIBLE);
                    output.setText(rootMessage(error));
                    return;
                }
                JSONObject utc = result.optJSONObject("utcContext");
                if (utc != null) {
                    utcStatus.setText("பிறந்த இட Timezone: " + utc.optString("timezone") +
                            "\nUTC Offset: " + utc.optString("utcOffsetLabel") +
                            "\nUTC Date & Time: " + utc.optString("utcDateTime"));
                }
                lastResult = result;
                lastGochara = null;
                loadGochara(input, result);
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
            status.setText("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும்.");
        }
    }

    /** Special Saturn periods and Jupiter favourable window from the natal Moon Rasi. */
    private void loadGochara(JSONObject input, JSONObject result) {
        JSONObject chart = result.optJSONObject("chart");
        int moonRasi = chart == null ? -1 : HoroscopeText.rasiIndex(chart.optString("moonRasi"));
        if (moonRasi < 0) { finishCalculation(); return; }
        try {
            JSONObject gocharaInput = new JSONObject()
                    .put("date", input.optString("dailyDate"))
                    .put("time", input.optString("dailyTime"))
                    .put("timezone", input.optString("timezone"))
                    .put("janmaRasiIndex", moonRasi)
                    .put("nowTimestamp", System.currentTimeMillis());
            runtime.gochara(gocharaInput).whenComplete((value, error) -> runOnUiThread(() -> {
                lastGochara = error == null ? value : null;
                finishCalculation();
            }));
        } catch (Exception error) {
            finishCalculation();
        }
    }

    private void finishCalculation() {
        calculate.setEnabled(true);
        status.setText(englishResult ? "Horoscope calculation complete • Offline" : "ஜாதகக் கணக்கீடு முடிந்தது • Offline");
        renderReport();
    }

    private void renderReport() {
        if (lastResult == null || report == null) return;
        output.setVisibility(android.view.View.GONE);
        report.render(lastResult, lastGochara, englishResult, chartStyle, selectedPlace, name.getText().toString());
    }

    private String resultLanguage() { return englishResult ? "en" : "ta"; }

    private void setResultLanguage(boolean english) {
        englishResult = english;
        refreshChoices();
        renderReport();
    }

    private void setChartStyle(HoroscopeChartView.Style style) {
        chartStyle = style;
        refreshChoices();
        renderReport();
    }

    private void refreshChoices() {
        NativeUi.styleChoice(languageTamil, !englishResult);
        NativeUi.styleChoice(languageEnglish, englishResult);
        NativeUi.styleChoice(styleSouth, chartStyle == HoroscopeChartView.Style.SOUTH);
        NativeUi.styleChoice(styleNorth, chartStyle == HoroscopeChartView.Style.NORTH);
        NativeUi.styleChoice(styleEast, chartStyle == HoroscopeChartView.Style.EAST);
        // Re-apply compact sizing after NativeUi styles the selected/unselected state.
        compactChartStyleChoice(styleSouth);
        compactChartStyleChoice(styleNorth);
        compactChartStyleChoice(styleEast);
    }

    private LinearLayout choiceRow() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(android.view.Gravity.CENTER_VERTICAL);
        page.addView(row, params());
        return row;
    }

    private void compactChartStyleChoice(Button button) {
        // Three equal-width choices must remain on one horizontal row on narrow phones.
        button.setMinWidth(0);
        button.setMinimumWidth(0);
        button.setTextSize(12);
        button.setMaxLines(2);
        button.setGravity(android.view.Gravity.CENTER);
        button.setPadding(dp(2), dp(5), dp(2), dp(5));
    }

    private Button choice(LinearLayout row, String label, Runnable action) {
        Button button = new Button(this);
        button.setText(label);
        button.setOnClickListener(view -> action.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        int gap = dp(4);
        lp.setMargins(gap, gap, gap, gap);
        row.addView(button, lp);
        return button;
    }

    private EditText hiddenValue(String value) {
        EditText input = new EditText(this);
        input.setText(value);
        input.setVisibility(android.view.View.GONE);
        page.addView(input, params());
        return input;
    }

    private void attachBirthLocationAutocomplete() {
        locationSearch.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}

            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}

            @Override public void afterTextChanged(Editable value) {
                if (suppressLocationWatcher) return;

                locationSearchGeneration++;
                long generation = locationSearchGeneration;
                String query = value == null ? "" : value.toString().trim();
                selectedPlace = "";
                latitude.setText("");
                longitude.setText("");
                timezone.setText("");
                offlineLocationResults.clear();
                onlineLocationResults.clear();
                locationResults.removeAllViews();
                locationResultsScroll.setVisibility(android.view.View.GONE);

                if (pendingLocationSearch != null) locationHandler.removeCallbacks(pendingLocationSearch);
                HttpURLConnection onlineConnection = activeOnlineLocationConnection;
                activeOnlineLocationConnection = null;
                if (onlineConnection != null) onlineConnection.disconnect();
                if (query.length() < 2) {
                    locationStatus.setText("குறைந்தது இரண்டு எழுத்துகள் உள்ளிடவும்.");
                    return;
                }

                locationStatus.setText("Offline இடங்கள் தேடப்படுகின்றன…");
                pendingLocationSearch = () -> searchBirthLocation(query, generation);
                // Wait briefly for the user to finish the current word; each new
                // query then uses the already-normalized offline shard cache.
                locationHandler.postDelayed(pendingLocationSearch, 240L);
            }
        });
    }

    private void searchBirthLocation(String query, long generation) {
        locationWorker.execute(() -> {
            List<JSONObject> offlineRows;
            String offlineError = null;
            try {
                offlineRows = NativeIndiaPlaceSearch.search(
                        getApplicationContext(), query, 70);
            } catch (Exception error) {
                offlineRows = new ArrayList<>();
                offlineError = error.getClass().getSimpleName() + ": " +
                        (error.getMessage() == null ? "Offline India data could not be opened." : error.getMessage());
            }
            List<JSONObject> result = offlineRows;
            String failure = offlineError;
            runOnUiThread(() -> updateBirthLocationSuggestions(query, generation, true, result, failure));
        });

        // The online worldwide request runs independently. A slow or unavailable
        // network can never delay the bundled offline suggestions.
        locationOnlineWorker.execute(() -> {
            List<JSONObject> onlineRows;
            try {
                onlineRows = searchOnlineBirthLocations(query);
            } catch (Exception error) {
                onlineRows = new ArrayList<>();
            }
            if (onlineRows.isEmpty()) return;
            List<JSONObject> result = onlineRows;
            runOnUiThread(() -> updateBirthLocationSuggestions(query, generation, false, result, null));
        });
    }

    private List<JSONObject> searchOnlineBirthLocations(String query) throws Exception {
        String address = LOCATION_BACKEND + "/api/locations/search?q="
                + URLEncoder.encode(query, "UTF-8") + "&limit=70&lang=en";
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        activeOnlineLocationConnection = connection;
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
                if (!Double.isFinite(lat) || !Double.isFinite(lon)
                        || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
                places.add(row);
            }
            return places;
        } finally {
            connection.disconnect();
            if (activeOnlineLocationConnection == connection) activeOnlineLocationConnection = null;
        }
    }

    private void updateBirthLocationSuggestions(String query, long generation,
                                                boolean offline, List<JSONObject> rows, String offlineError) {
        if (generation != locationSearchGeneration
                || !locationSearch.getText().toString().trim().equals(query)) return;

        List<JSONObject> target = offline ? offlineLocationResults : onlineLocationResults;
        target.clear();
        if (rows != null) target.addAll(rows);

        Map<String, JSONObject> merged = new LinkedHashMap<>();
        addUniqueLocationRows(merged, offlineLocationResults);
        addUniqueLocationRows(merged, onlineLocationResults);

        locationResults.removeAllViews();
        int shown = 0;
        for (JSONObject place : merged.values()) {
            if (shown >= 70) break;
            TextView item = new TextView(this);
            item.setText(place.optString("place", query));
            item.setTextColor(NativeUi.INK);
            item.setTextSize(14);
            item.setTypeface(Typeface.create("serif", Typeface.NORMAL));
            item.setGravity(android.view.Gravity.CENTER_VERTICAL);
            item.setPadding(dp(14), dp(10), dp(14), dp(10));
            item.setMinHeight(dp(42));
            item.setBackground(NativeUi.inputBackground(this));
            item.setClickable(true);
            item.setFocusable(true);
            item.setOnClickListener(view -> selectBirthLocation(place));
            LinearLayout.LayoutParams itemParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            itemParams.bottomMargin = dp(4);
            locationResults.addView(item, itemParams);
            shown++;
        }

        if (shown == 0) {
            locationResultsScroll.setVisibility(android.view.View.GONE);
            if (offline && offlineError != null) {
                locationStatus.setText("Offline இடத் தரவைத் திறக்க முடியவில்லை: " + offlineError);
            } else {
                locationStatus.setText("Offline-ல் பொருத்தமான இடம் கிடைக்கவில்லை. வேறு பெயரை முயற்சிக்கவும்.");
            }
        } else {
            locationResultsScroll.setVisibility(android.view.View.VISIBLE);
            locationResultsScroll.post(() -> locationResultsScroll.scrollTo(0, 0));
            locationStatus.setText(shown + " இடங்கள் கிடைத்துள்ளன. சரியான ஊரைத் தேர்வு செய்யவும்.");
        }
    }

    private void addUniqueLocationRows(Map<String, JSONObject> target, List<JSONObject> rows) {
        for (JSONObject place : rows) {
            if (place == null || target.size() >= 70) break;
            String key = locationResultKey(place);
            if (!key.isEmpty()) target.putIfAbsent(key, place);
        }
    }

    private String locationResultKey(JSONObject place) {
        String latitudeValue = place.optString("latitude", place.optString("lat", "")).trim();
        String longitudeValue = place.optString("longitude", place.optString("lon", "")).trim();
        if (!latitudeValue.isEmpty() && !longitudeValue.isEmpty()) {
            try {
                double lat = Double.parseDouble(latitudeValue);
                double lon = Double.parseDouble(longitudeValue);
                return String.format(Locale.ROOT, "%.6f|%.6f", lat, lon);
            } catch (NumberFormatException ignored) {
                // Use the displayed place name when a provider returns invalid coordinates.
            }
        }
        return place.optString("place", "").trim().toLowerCase(Locale.ROOT);
    }

    private void selectBirthLocation(JSONObject place) {
        locationSearchGeneration++;
        if (pendingLocationSearch != null) locationHandler.removeCallbacks(pendingLocationSearch);
        HttpURLConnection onlineConnection = activeOnlineLocationConnection;
        activeOnlineLocationConnection = null;
        if (onlineConnection != null) onlineConnection.disconnect();
        suppressLocationWatcher = true;
        locationSearch.setText(place.optString("place", ""));
        suppressLocationWatcher = false;
        offlineLocationResults.clear();
        onlineLocationResults.clear();
        locationResults.removeAllViews();
        locationResultsScroll.setVisibility(android.view.View.GONE);
        resolveBirthLocation(place);
    }

    private void resolveBirthLocation(JSONObject place) {
        double lat = place.optDouble("latitude", Double.NaN);
        double lon = place.optDouble("longitude", Double.NaN);
        if (Double.isNaN(lat) || Double.isInfinite(lat) || Double.isNaN(lon) || Double.isInfinite(lon)) {
            locationStatus.setText("தேர்ந்தெடுத்த இடத்தின் coordinates சரியாக இல்லை.");
            return;
        }

        // Bundled India rows already carry their IANA timezone; never call a server
        // to resolve the timezone of an offline-selected Indian place.
        String bundledZone = place.optString("timezone", "").trim();
        if (!bundledZone.isEmpty()) {
            applyBirthLocation(place, lat, lon, bundledZone);
            return;
        }

        final long selectedGeneration = locationSearchGeneration;
        final String selectedName = place.optString("place", "");
        locationStatus.setText("இடத்தின் Time Zone உறுதிப்படுத்தப்படுகிறது…");
        // Keep timezone lookups separate from the offline search executor. A slow
        // worldwide provider can therefore never block the next offline keystroke.
        locationTimezoneWorker.execute(() -> {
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
                String zoneId = zone.optString("timezoneId", zone.optString("timezone", "")).trim();
                if (!zone.optBoolean("ok") || zoneId.isEmpty()) {
                    throw new Exception("Selected-place timezone unavailable.");
                }
                runOnUiThread(() -> {
                    if (selectedGeneration != locationSearchGeneration
                            || !locationSearch.getText().toString().trim().equals(selectedName)) return;
                    applyBirthLocation(place, lat, lon, zoneId);
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    if (selectedGeneration != locationSearchGeneration
                            || !locationSearch.getText().toString().trim().equals(selectedName)) return;
                    locationStatus.setText("இந்த இடத்திற்கான Time Zone பெற இணைய இணைப்பு தேவைப்படுகிறது.");
                });
            }
        });
    }

    private void applyBirthLocation(JSONObject place, double lat, double lon, String zoneId) {
        latitude.setText(String.valueOf(lat));
        longitude.setText(String.valueOf(lon));
        timezone.setText(zoneId);
        selectedPlace = place.optString("place", "");
        locationStatus.setText("தேர்வு செய்த இடம்: " + selectedPlace + "\nTime Zone: " + zoneId);
        previewUtcBirthTime();
    }

    private EditText field(LinearLayout page, String label, String initial) {
        TextView caption = text(label, 13, true);
        NativeUi.styleLabel(caption);
        page.addView(caption);
        EditText input = new EditText(this);
        NativeUi.styleField(input);
        input.setText(initial);
        page.addView(input, params());
        return input;
    }

    private TextView text(String value, int size, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        if (bold) view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        view.setPadding(0, dp(8), 0, dp(8));
        return view;
    }

    private LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private String rootMessage(Throwable error) {
        Throwable value = error;
        while (value.getCause() != null) value = value.getCause();
        return String.valueOf(value.getMessage());
    }

    private void heading(String value) {
        TextView label = text(value, 17, true);
        NativeUi.styleLabel(label);
        NativeUi.addGap(page, this, 10);
        page.addView(label);
    }

    private void addActionButton(LinearLayout parent, String label, Runnable action) {
        Button button = new Button(this);
        button.setText(label);
        NativeUi.styleButton(button);
        button.setOnClickListener(view -> action.run());
        parent.addView(button, params());
    }

    private void loginAccount() {
        String email = accountEmail.getText().toString().trim();
        String password = accountPassword.getText().toString();
        if (email.isEmpty() || password.isEmpty()) {
            authStatus.setText("Email மற்றும் Password தேவை.");
            return;
        }
        runAuthTask("Firebase Login...", () -> {
            JSONObject auth = post(FIREBASE + "signInWithPassword?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                    new JSONObject().put("email", email).put("password", password).put("returnSecureToken", true), null);
            if (!auth.optBoolean("emailVerified")) {
                throw new Exception("மின்னஞ்சல் சரிபார்ப்பு முடிந்த பிறகு Login செய்யவும். Verify your email before login.");
            }
            completeLogin(auth.getString("idToken"), auth.optString("localId"),
                    auth.optString("refreshToken"), auth.optString("email"));
        });
    }

    private void registerAccount() {
        String nameValue = accountName.getText().toString().trim();
        String phoneValue = accountPhone.getText().toString().trim();
        String email = accountEmail.getText().toString().trim();
        String password = accountPassword.getText().toString();
        if (nameValue.isEmpty() || phoneValue.isEmpty() || email.isEmpty() || password.length() < 6) {
            authStatus.setText("பெயர், மொபைல், Email மற்றும் குறைந்தது 6 எழுத்து Password தேவை.");
            return;
        }
        runAuthTask("Firebase Customer Registration...", () -> {
            JSONObject auth = post(FIREBASE + "signUp?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                    new JSONObject().put("email", email).put("password", password).put("returnSecureToken", true), null);
            String token = auth.getString("idToken");
            JSONObject profile = post(BACKEND + "/register-customer-profile",
                    new JSONObject().put("name", nameValue).put("phone", phoneValue).put("language", "ta"), token);
            if (!profile.optBoolean("ok")) throw new Exception("Customer profile registration failed.");
            post(BACKEND + "/auth/send-verification-email", new JSONObject(), token);
            clearSession();
            runOnUiThread(() -> authStatus.setText("பதிவு பெறப்பட்டது. Email verification செய்து பின்னர் Login செய்யவும்."));
        });
    }

    private void requestPasswordReset() {
        String email = accountEmail.getText().toString().trim();
        if (email.isEmpty()) {
            authStatus.setText("Password Reset-க்கு Email உள்ளிடவும்.");
            return;
        }
        runAuthTask("Password Reset...", () -> {
            JSONObject response = post(BACKEND + "/auth/send-password-reset-email",
                    new JSONObject().put("email", email), null);
            if (!response.optBoolean("success")) throw new Exception(response.optString("error", "Password reset request failed."));
            runOnUiThread(() -> authStatus.setText("கணக்கு இருந்தால் Password Reset வழிமுறை அனுப்பப்படும். Email-ஐச் சரிபார்க்கவும்."));
        });
    }

    private void completeLogin(String idToken, String uid, String refreshToken, String email) throws Exception {
        JSONObject authorization = get(BACKEND + "/account/role", idToken);
        if (!authorization.optBoolean("success")) {
            throw new Exception(authorization.optString("error", "Unable to verify the Firebase account role."));
        }
        String role = authorization.optString("role", "unknown").trim().toLowerCase(Locale.US);
        if (!"customer".equals(role) && !"admin".equals(role)) {
            throw new Exception("SMV HOROSCOPE-க்கு Customer அல்லது Admin account தேவை. Server role: " + role);
        }
        sessionToken = idToken;
        sessionUid = uid;
        sessionRole = role;
        if (refreshToken != null && !refreshToken.isEmpty()) {
            getSharedPreferences(AUTH_PREFS, MODE_PRIVATE).edit()
                    .putString("refreshToken", refreshToken)
                    .putString("email", email == null ? "" : email)
                    .apply();
        }
        runOnUiThread(() -> {
            authStatus.setText("Firebase Login வெற்றி • " + role.toUpperCase(Locale.US) + " • " + email);
            authLogout.setVisibility(android.view.View.VISIBLE);
        });
    }

    private void restoreSession() {
        String refreshToken = getSharedPreferences(AUTH_PREFS, MODE_PRIVATE).getString("refreshToken", "");
        if (refreshToken.isEmpty()) return;
        authWorker.execute(() -> {
            try {
                JSONObject refreshed = postForm(SECURE_TOKEN + "?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                        "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refreshToken, "UTF-8"));
                String idToken = refreshed.getString("id_token");
                String rotatedRefreshToken = refreshed.optString("refresh_token", refreshToken);
                JSONObject lookup = post(FIREBASE + "lookup?key=" + BuildConfig.SMV_FIREBASE_API_KEY,
                        new JSONObject().put("idToken", idToken), null);
                JSONArray users = lookup.optJSONArray("users");
                JSONObject user = users == null ? null : users.optJSONObject(0);
                if (user == null || !user.optBoolean("emailVerified")) {
                    throw new Exception("Email verification is required. Please login again.");
                }
                completeLogin(idToken, refreshed.optString("user_id"), rotatedRefreshToken,
                        user.optString("email"));
            } catch (Exception error) {
                clearSession();
                runOnUiThread(() -> authStatus.setText("Saved Login மீண்டும் உறுதிப்படுத்தப்படவில்லை. கைமுறையாக Login செய்யவும்."));
            }
        });
    }

    private void logoutAccount() {
        clearSession();
        authStatus.setText("Logout செய்யப்பட்டது.");
        authLogout.setVisibility(android.view.View.GONE);
    }

    private void clearSession() {
        sessionToken = "";
        sessionUid = "";
        sessionRole = "";
        getSharedPreferences(AUTH_PREFS, MODE_PRIVATE).edit().clear().apply();
    }

    private void runAuthTask(String label, Work work) {
        authStatus.setText(label);
        authWorker.execute(() -> {
            try { work.run(); }
            catch (Exception error) {
                String message = error.getMessage() == null ? "Firebase request failed." : error.getMessage();
                runOnUiThread(() -> authStatus.setText(message));
            }
        });
    }

    private JSONObject get(String address, String token) throws Exception {
        return request(address, "GET", null, token, false);
    }

    private JSONObject post(String address, JSONObject body, String token) throws Exception {
        return request(address, "POST", body, token, false);
    }

    private JSONObject postForm(String address, String body) throws Exception {
        return request(address, "POST", null, null, true, body);
    }

    private JSONObject request(String address, String method, JSONObject body, String token, boolean form) throws Exception {
        return request(address, method, body, token, form, null);
    }

    private JSONObject request(String address, String method, JSONObject body, String token,
                               boolean form, String formBody) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(20000);
        connection.setRequestProperty("Accept", "application/json");
        if (token != null && !token.isEmpty()) connection.setRequestProperty("Authorization", "Bearer " + token);
        if (body != null || form) {
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", form
                    ? "application/x-www-form-urlencoded; charset=UTF-8"
                    : "application/json; charset=UTF-8");
            byte[] bytes = form ? formBody.getBytes(StandardCharsets.UTF_8)
                    : body.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream output = connection.getOutputStream()) { output.write(bytes); }
        }
        int code = connection.getResponseCode();
        InputStream stream = code >= 200 && code < 300 ? connection.getInputStream() : connection.getErrorStream();
        StringBuilder raw = new StringBuilder();
        if (stream != null) try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) raw.append(line);
        }
        connection.disconnect();
        JSONObject json;
        try { json = raw.length() == 0 ? new JSONObject() : new JSONObject(raw.toString()); }
        catch (Exception error) { throw new Exception("Server response invalid (HTTP " + code + ")."); }
        if (code < 200 || code >= 300) {
            JSONObject firebaseError = json.optJSONObject("error");
            String message = firebaseError == null
                    ? json.optString("error", json.optString("message", "Request failed (HTTP " + code + ")."))
                    : firebaseError.optString("message", "Firebase request failed.");
            throw new Exception(message);
        }
        return json;
    }

    private interface Work { void run() throws Exception; }

    @Override protected void onDestroy() {
        authWorker.shutdownNow();
        locationHandler.removeCallbacksAndMessages(null);
        locationWorker.shutdownNow();
        locationOnlineWorker.shutdownNow();
        locationTimezoneWorker.shutdownNow();
        HttpURLConnection activeConnection = activeOnlineLocationConnection;
        activeOnlineLocationConnection = null;
        if (activeConnection != null) activeConnection.disconnect();
        if (runtime != null) runtime.close();
        super.onDestroy();
    }
}
