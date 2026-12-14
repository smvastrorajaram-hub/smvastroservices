package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TableLayout;
import android.widget.TableRow;
import android.widget.TextView;
import android.widget.EditText;
import android.widget.Toast;

import in.smvastroservices.nativeengine.NativeInputParser;
import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Iterator;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Standalone Native Marriage Matching.
 * Basic Ten Porutham supports full birth details or Rasi/Nakshatra selection.
 * Advanced Marriage Matching accepts both partner birth details once and exposes
 * the existing Basic + Deep Analysis categories.
 */
final class NativeMarriageMatchingView {
    private static final String LOCATION_BACKEND = "https://smvastroservices.astroservices.workers.dev";
    private static final int HOME = 0;
    private static final int METHOD_MENU = 1;
    private static final int INPUT = 2;
    private static final int RASI_INPUT = 3;
    private static final int RESULTS = 4;
    private static final int BASIC = 5;
    private static final int DEEP_MENU = 6;
    private static final int DEEP_DETAIL = 7;
    private static final int YEAR_MENU = 8;
    private static final int YEAR_DETAIL = 9;
    private static final int PERSON_MENU = 10;
    private static final int PERSON_DETAIL = 11;
    static final int ENTRY_HOME = 0;
    static final int ENTRY_TEN_PORUTHAM = 1;
    static final int ENTRY_ADVANCED = 2;
    private static final int MODE_BASIC = 1;
    private static final int MODE_ADVANCED = 2;

    private static final String[] RASI_TA = {
            "மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
            "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"
    };
    private static final String[] RASI_EN = {
            "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
            "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"
    };
    private static final String[] STAR_TA = {
            "அசுவினி", "பரணி", "கார்த்திகை", "ரோகிணி", "மிருகசீரிடம்", "திருவாதிரை",
            "புனர்பூசம்", "பூசம்", "ஆயில்யம்", "மகம்", "பூரம்", "உத்திரம்",
            "ஹஸ்தம்", "சித்திரை", "சுவாதி", "விசாகம்", "அனுஷம்", "கேட்டை",
            "மூலம்", "பூராடம்", "உத்திராடம்", "திருவோணம்", "அவிட்டம்", "சதயம்",
            "பூரட்டாதி", "உத்திரட்டாதி", "ரேவதி"
    };
    private static final String[] STAR_EN = {
            "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
            "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
            "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
            "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
            "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"
    };

    private static final class Page {
        final int kind;
        final String key;
        Page(int kind, String key) {
            this.kind = kind;
            this.key = key == null ? "" : key;
        }
    }

    private static final class PersonFields {
        final String role;
        EditText date;
        EditText time;
        EditText place;
        EditText latitude;
        EditText longitude;
        EditText timezone;
        TextView placeStatus;
        LinearLayout suggestions;
        ScrollView suggestionsScroll;
        boolean suppressPlaceWatcher;
        long generation;

        PersonFields(String role) { this.role = role; }
    }

    private static final class RasiStarFields {
        final String role;
        Spinner rasiSpinner;
        Spinner starSpinner;
        int rasiIndex;
        int starIndex;
        int pada = 1;
        RasiStarFields(String role) { this.role = role; }
        JSONObject toJson() throws JSONException {
            return new JSONObject().put("rasiIndex", rasiIndex)
                    .put("starIndex", starIndex).put("pada", pada);
        }
    }

    private final Context context;
    private final FrameLayout root;
    private final SmvNativeCalculationRuntime runtime;
    private final Runnable onClose;
    private final int entryPoint;
    private final JSONObject currentInput;
    private final JSONObject currentResult;
    private final FrameLayout overlay;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService placeWorker = Executors.newSingleThreadExecutor();
    private final ExecutorService timezoneWorker = Executors.newSingleThreadExecutor();
    private final List<Page> history = new ArrayList<>();

    private boolean english;
    private boolean closed;
    private boolean suppressRasiCallbacks;
    private boolean useCurrentChart;
    private boolean currentChartIsBride;
    private int matchMode = MODE_BASIC;
    private JSONObject matchingResult;
    private TextView pageTitle, status;
    private LinearLayout body;
    private ScrollView bodyScroll;
    private ProgressBar progress;
    private Button calculateButton;
    private PersonFields brideFields, groomFields, partnerFields;
    private RasiStarFields brideRasi, groomRasi;

    NativeMarriageMatchingView(Context context, FrameLayout root,
                               SmvNativeCalculationRuntime runtime,
                               JSONObject currentInput, JSONObject currentResult,
                               boolean english, int entryPoint, Runnable onClose) {
        this.context = context;
        this.root = root;
        this.runtime = runtime;
        this.currentInput = currentInput;
        this.currentResult = currentResult;
        this.english = english;
        this.entryPoint = entryPoint;
        this.onClose = onClose;
        this.overlay = new FrameLayout(context);
        overlay.setBackgroundColor(Color.parseColor("#FFF6E3"));
    }

    void open() {
        if (root == null || runtime == null) return;
        root.addView(overlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        history.clear();
        if (entryPoint == ENTRY_TEN_PORUTHAM) matchMode = MODE_BASIC;
        else if (entryPoint == ENTRY_ADVANCED) matchMode = MODE_ADVANCED;
        if (currentInput != null && currentResult != null) {
            history.add(new Page(HOME, ""));
        } else if (entryPoint == ENTRY_TEN_PORUTHAM) {
            history.add(new Page(METHOD_MENU, ""));
        } else if (entryPoint == ENTRY_ADVANCED) {
            history.add(new Page(INPUT, ""));
        } else {
            history.add(new Page(HOME, ""));
        }
        renderPage();
    }

    boolean handleBack() {
        if (closed) return false;
        if (history.size() > 1) {
            Page leaving = history.remove(history.size() - 1);
            if (leaving.kind == INPUT || leaving.kind == RASI_INPUT) invalidatePlaceSearches();
            renderPage();
            return true;
        }
        close();
        return true;
    }

    void setLanguage(boolean value) {
        english = value;
        if (!closed) renderPage();
    }

    void close() {
        if (closed) return;
        closed = true;
        invalidatePlaceSearches();
        placeWorker.shutdownNow();
        timezoneWorker.shutdownNow();
        mainHandler.removeCallbacksAndMessages(null);
        if (root != null) root.removeView(overlay);
        if (onClose != null) onClose.run();
    }

    private void invalidatePlaceSearches() {
        if (brideFields != null) brideFields.generation++;
        if (groomFields != null) groomFields.generation++;
        if (partnerFields != null) partnerFields.generation++;
    }

    private String t(String ta, String en) { return english ? en : ta; }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private void renderPage() {
        overlay.removeAllViews();
        LinearLayout shell = new LinearLayout(context);
        shell.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(shell);
        overlay.addView(shell, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        Page page = history.get(history.size() - 1);
        LinearLayout toolbar = new LinearLayout(context);
        toolbar.setOrientation(LinearLayout.HORIZONTAL);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        // Keep the title visually centered without adding a Back/Close UI control.
        View titleBalance = new View(context);
        toolbar.addView(titleBalance, new LinearLayout.LayoutParams(
                NativeUi.dpValue(context, 34), ViewGroup.LayoutParams.WRAP_CONTENT));
        pageTitle = new TextView(context);
        pageTitle.setTextSize(18);
        pageTitle.setTextColor(NativeUi.INK);
        pageTitle.setGravity(Gravity.CENTER);
        pageTitle.setTypeface(Typeface.create("serif", Typeface.BOLD));
        toolbar.addView(pageTitle, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView mark = label("SMV", 12, true);
        mark.setTextColor(NativeUi.BRIGHT_BOLD_GOLD);
        mark.setGravity(Gravity.CENTER);
        toolbar.addView(mark, new LinearLayout.LayoutParams(
                NativeUi.dpValue(context, 34), ViewGroup.LayoutParams.WRAP_CONTENT));
        shell.addView(toolbar, matchWrap());
        View divider = new View(context);
        divider.setBackgroundColor(NativeUi.BORDER_GOLD);
        LinearLayout.LayoutParams dividerParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, NativeUi.dpValue(context, 2));
        dividerParams.topMargin = NativeUi.dpValue(context, 8);
        dividerParams.bottomMargin = NativeUi.dpValue(context, 8);
        shell.addView(divider, dividerParams);

        bodyScroll = new ScrollView(context);
        bodyScroll.setFillViewport(true);
        body = new LinearLayout(context);
        body.setOrientation(LinearLayout.VERTICAL);
        bodyScroll.addView(body, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        shell.addView(bodyScroll, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        status = label("", 12, false);
        shell.addView(status, matchWrap());

        if (page.kind == HOME) renderHome();
        else if (page.kind == METHOD_MENU) renderMethodMenu();
        else if (page.kind == INPUT) renderBirthInput();
        else if (page.kind == RASI_INPUT) renderRasiInput();
        else if (page.kind == RESULTS) renderResultsMenu();
        else if (page.kind == BASIC) renderBasic();
        else if (page.kind == DEEP_MENU) renderDeepMenu();
        else if (page.kind == DEEP_DETAIL) renderDeepDetail(page.key);
        else if (page.kind == YEAR_MENU) renderYearMenu();
        else if (page.kind == YEAR_DETAIL) renderYearDetail(page.key);
        else if (page.kind == PERSON_MENU) renderPersonMenu(page.key);
        else if (page.kind == PERSON_DETAIL) renderPersonDetail(page.key);
    }

    private void setTitle(String ta, String en) { pageTitle.setText(t(ta, en)); }

    private void renderHome() {
        setTitle("திருமணப் பொருத்தம்", "Marriage Matching");
        JSONObject chart = currentResult == null ? null : currentResult.optJSONObject("chart");
        String moon = chart == null ? "—" : chart.optString("moonNakshatra", "—")
                + " • " + chart.optString("moonRasi", "—");
        String currentName = currentInput == null ? "—"
                : currentInput.optString("name", currentInput.optString("nativeName", "—"));
        addMessage(t("ஏற்கெனவே கணக்கிட்ட ஜாதகத்தை மணமகள் அல்லது மணமகன் எனத் தேர்ந்தெடுக்கவும். மற்றவரின் பிறப்பு விவரங்களை மட்டும் உள்ளிடவும்.",
                "Use the already calculated Horoscope as Bride or Groom, then enter only the other partner’s birth details."));
        addKeyValue(currentName, t("தற்போதைய ஜாதகம்", "Current Horoscope"));
        addKeyValue(moon, t("தற்போதைய ஜாதகத்தின் சந்திர நிலை", "Current chart Moon details"));
        addSelector(t("இந்த ஜாதகம் மணமகள்", "Current chart is Bride"),
                t("அடுத்து மணமகன் பிறப்பு விவரங்களை உள்ளிடவும்", "Next enter the Groom’s birth details"),
                () -> { useCurrentChart = true; currentChartIsBride = true; push(INPUT, ""); });
        addSelector(t("இந்த ஜாதகம் மணமகன்", "Current chart is Groom"),
                t("அடுத்து மணமகள் பிறப்பு விவரங்களை உள்ளிடவும்", "Next enter the Bride’s birth details"),
                () -> { useCurrentChart = true; currentChartIsBride = false; push(INPUT, ""); });
        if (matchMode == MODE_BASIC) {
            addSelector(t("ராசி / நட்சத்திரம் மட்டும்", "Rasi / Nakshatra only"),
                    t("இருவருக்கும் ராசி மற்றும் நட்சத்திரப் பாதத்தைத் தேர்ந்தெடுக்கவும்.",
                            "Choose Rasi and Nakshatra Pada for both partners."),
                    () -> push(RASI_INPUT, ""));
        }
    }

    
    private void renderMethodMenu() {
        setTitle("பத்து பொருத்தம்", "Ten Porutham");
        addSelector("பிறந்த விவரங்கள் மூலம்\nBy Birth Details",
                t("மணமகன் மற்றும் மணமகளின் பிறந்த தேதி, நேரம், இடம்.",
                        "Enter the birth date, time and place for both partners."),
                () -> {
                    matchMode = MODE_BASIC;
                    push(INPUT, "");
                });
        addSelector("ராசி / நட்சத்திரம் மூலம்\nBy Rasi / Nakshatra",
                t("ஒவ்வொருவருக்கும் ராசியைத் தேர்ந்தெடுத்தால் அதற்குப் பொருந்தும் நட்சத்திரப் பாதங்கள் மட்டும் காட்டப்படும்.",
                        "Choose each Rasi; only Nakshatra padas that fall within that Rasi are offered."),
                () -> push(RASI_INPUT, ""));
    }

    private void renderBirthInput() {
        setTitle(matchMode == MODE_ADVANCED ? "மேம்பட்ட திருமணப் பொருத்த ஆய்வு" : "பத்து பொருத்தம்",
                matchMode == MODE_ADVANCED ? "Advanced Marriage Matching Analysis" : "Ten Porutham");
        addMessage(useCurrentChart
                ? t("ஏற்கெனவே கணக்கிட்ட ஜாதகத்துடன், மற்றவரின் பிறந்த தேதி, நேரம் மற்றும் இடத்தை மட்டும் உள்ளிடவும்.",
                        "Enter only the other partner’s birth date, time and place; the calculated Horoscope is reused.")
                : t("மணமகள் மற்றும் மணமகன் இருவரின் பிறப்பு விவரங்களையும் ஒரே திரையில் உள்ளிடவும்.",
                        "Enter Bride and Groom birth details on one screen."));
        brideFields = null;
        groomFields = null;
        partnerFields = null;
        if (useCurrentChart && currentInput != null && currentResult != null) {
            String role = currentChartIsBride ? "groom" : "bride";
            partnerFields = new PersonFields(role);
            renderPersonBirthForm(partnerFields, currentChartIsBride
                    ? t("மணமகன் பிறப்பு விவரம்", "Groom Birth Details")
                    : t("மணமகள் பிறப்பு விவரம்", "Bride Birth Details"));
        } else {
            useCurrentChart = false;
            brideFields = new PersonFields("bride");
            groomFields = new PersonFields("groom");
            renderPersonBirthForm(brideFields, t("மணமகள் பிறப்பு விவரம்", "Bride Birth Details"));
            renderPersonBirthForm(groomFields, t("மணமகன் பிறப்பு விவரம்", "Groom Birth Details"));
        }

        calculateButton = new Button(context);
        calculateButton.setText(t("இருவரின் ஜாதகத்தையும் கணக்கிடு\nCalculate Both Charts",
                "Calculate Both Charts"));
        NativeUi.styleButton(calculateButton);
        calculateButton.setOnClickListener(v -> calculateBirthMatching());
        LinearLayout.LayoutParams buttonParams = matchWrap();
        buttonParams.topMargin = NativeUi.dpValue(context, 12);
        body.addView(calculateButton, buttonParams);
        progress = new ProgressBar(context);
        progress.setVisibility(View.GONE);
        body.addView(progress, matchWrap());
    }

    private void renderPersonBirthForm(PersonFields person, String title) {
        LinearLayout card = new LinearLayout(context);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 8),
                NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 10));
        card.setBackground(NativeUi.inputBackground(context));
        TextView roleHeading = label(title, 16, true);
        roleHeading.setTextColor(Color.parseColor("#8E1B2E"));
        card.addView(roleHeading, matchWrap());

        person.date = field(t("பிறந்த தேதி (DD/MM/YYYY)", "Birth Date (DD/MM/YYYY)"));
        person.date.setHint("DD/MM/YYYY");
        NativeInputParser.attachDateMask(person.date);
        card.addView(person.date, matchWrap());

        person.time = field(t("பிறந்த நேரம் (HH:MM:SS)", "Birth Time (HH:MM:SS)"));
        person.time.setHint("HH:MM:SS");
        NativeInputParser.attachTimeMask(person.time);
        LinearLayout.LayoutParams fieldParams = matchWrap();
        fieldParams.topMargin = NativeUi.dpValue(context, 5);
        card.addView(person.time, fieldParams);

        person.place = field(t("பிறந்த இடம் / Birth Place", "Birth Place"));
        person.place.setHint(t("ஊர் / நகரம் பெயரைத் தட்டச்சு செய்யவும்", "Type town or city"));
        fieldParams = matchWrap();
        fieldParams.topMargin = NativeUi.dpValue(context, 5);
        card.addView(person.place, fieldParams);

        person.suggestionsScroll = new ScrollView(context);
        person.suggestions = new LinearLayout(context);
        person.suggestions.setOrientation(LinearLayout.VERTICAL);
        person.suggestionsScroll.addView(person.suggestions, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        person.suggestionsScroll.setVisibility(View.GONE);
        LinearLayout.LayoutParams suggestionParams = matchWrap();
        suggestionParams.height = NativeUi.dpValue(context, 150);
        card.addView(person.suggestionsScroll, suggestionParams);

        person.placeStatus = label(t("பிறந்த இடத்தைத் தேர்ந்தெடுக்கவும்.", "Select the birth place."), 12, false);
        NativeUi.styleStatus(person.placeStatus);
        card.addView(person.placeStatus, matchWrap());

        person.latitude = field("Latitude");
        person.longitude = field("Longitude");
        person.timezone = field("Timezone");
        person.latitude.setVisibility(View.GONE);
        person.longitude.setVisibility(View.GONE);
        person.timezone.setVisibility(View.GONE);
        card.addView(person.latitude, matchWrap());
        card.addView(person.longitude, matchWrap());
        card.addView(person.timezone, matchWrap());
        attachPlaceSearch(person);

        LinearLayout.LayoutParams cardParams = matchWrap();
        cardParams.bottomMargin = NativeUi.dpValue(context, 10);
        body.addView(card, cardParams);
    }

    private void attachPlaceSearch(PersonFields person) {
        person.place.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable value) {
                if (person.suppressPlaceWatcher) return;
                long generation = ++person.generation;
                person.latitude.setText("");
                person.longitude.setText("");
                person.timezone.setText("");
                person.placeStatus.setText(t("இடத் தரவு தேடப்படுகிறது…", "Searching birth places…"));
                person.suggestions.removeAllViews();
                person.suggestionsScroll.setVisibility(View.GONE);
                String query = value == null ? "" : value.toString().trim();
                if (query.length() < 2) {
                    person.placeStatus.setText(t("குறைந்தது இரண்டு எழுத்துகள் உள்ளிடவும்.",
                            "Enter at least two characters."));
                    return;
                }
                placeWorker.submit(() -> {
                    List<JSONObject> rows;
                    try { rows = NativeOfflinePlaceSearch.search(context, query, 45); }
                    catch (Exception error) { rows = new ArrayList<>(); }
                    List<JSONObject> found = rows;
                    mainHandler.post(() -> renderPlaceSuggestions(person, query, generation, found));
                });
            }
        });
    }

    private void renderPlaceSuggestions(PersonFields person, String query, long generation,
                                        List<JSONObject> rows) {
        Page current = history.isEmpty() ? null : history.get(history.size() - 1);
        if (closed || current == null || current.kind != INPUT
                || generation != person.generation || person.place == null
                || !person.place.getText().toString().trim().equals(query)) return;
        person.suggestions.removeAllViews();
        if (rows == null || rows.isEmpty()) {
            person.placeStatus.setText(t("இடம் கிடைக்கவில்லை. வேறு பெயரை முயற்சிக்கவும்.",
                    "No place found. Try another spelling."));
            person.suggestionsScroll.setVisibility(View.GONE);
            return;
        }
        for (JSONObject place : rows) {
            TextView item = label(place.optString("place", query), 14, true);
            item.setBackground(NativeUi.inputBackground(context));
            item.setPadding(NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 8),
                    NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 8));
            item.setOnClickListener(v -> selectPlace(person, place));
            LinearLayout.LayoutParams lp = matchWrap();
            lp.bottomMargin = NativeUi.dpValue(context, 4);
            person.suggestions.addView(item, lp);
        }
        person.suggestionsScroll.setVisibility(View.VISIBLE);
        person.placeStatus.setText(t(rows.size() + " இடங்கள் கிடைத்தன. ஒன்றைத் தேர்ந்தெடுக்கவும்.",
                rows.size() + " places found. Select one."));
    }

    private void selectPlace(PersonFields person, JSONObject place) {
        person.generation++;
        String placeName = place.optString("place", "");
        double lat = place.optDouble("latitude", Double.NaN);
        double lon = place.optDouble("longitude", Double.NaN);
        if (!Double.isFinite(lat) || !Double.isFinite(lon)) {
            person.placeStatus.setText(t("இந்த இடத்திற்கான coordinates கிடைக்கவில்லை.",
                    "Coordinates are unavailable for this place."));
            return;
        }
        person.suppressPlaceWatcher = true;
        person.place.setText(placeName);
        person.suppressPlaceWatcher = false;
        person.latitude.setText(String.valueOf(lat));
        person.longitude.setText(String.valueOf(lon));
        person.suggestionsScroll.setVisibility(View.GONE);
        String zone = place.optString("timezone", "").trim();
        if (!zone.isEmpty()) {
            person.timezone.setText(zone);
            person.placeStatus.setText(t("தேர்ந்தெடுத்த இடம்: ", "Selected place: ") + placeName + " • " + zone);
            return;
        }
        person.placeStatus.setText(t("Time Zone உறுதிப்படுத்தப்படுகிறது…", "Resolving timezone…"));
        timezoneWorker.submit(() -> {
            try {
                String url = LOCATION_BACKEND + "/api/locations/timezone?lat="
                        + URLEncoder.encode(String.valueOf(lat), "UTF-8") + "&lng="
                        + URLEncoder.encode(String.valueOf(lon), "UTF-8");
                HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setRequestMethod("GET");
                connection.setConnectTimeout(3500);
                connection.setReadTimeout(4500);
                connection.setRequestProperty("Accept", "application/json");
                JSONObject data;
                try {
                    int code = connection.getResponseCode();
                    if (code < 200 || code >= 300) throw new Exception("Timezone HTTP " + code);
                    StringBuilder raw = new StringBuilder();
                    try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                            connection.getInputStream(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = reader.readLine()) != null) raw.append(line);
                    }
                    data = new JSONObject(raw.toString());
                } finally {
                    connection.disconnect();
                }
                String zoneId = data.optString("timezoneId", data.optString("timezone", "")).trim();
                if (!data.optBoolean("ok") || zoneId.isEmpty()) throw new Exception("Timezone unavailable");
                mainHandler.post(() -> {
                    if (closed || person.place == null
                            || !person.place.getText().toString().trim().equals(placeName)) return;
                    person.timezone.setText(zoneId);
                    person.placeStatus.setText(t("தேர்ந்தெடுத்த இடம்: ", "Selected place: ")
                            + placeName + " • " + zoneId);
                });
            } catch (Exception error) {
                mainHandler.post(() -> {
                    if (closed || person.place == null
                            || !person.place.getText().toString().trim().equals(placeName)) return;
                    person.placeStatus.setText(t("இந்த இடத்தின் Time Zone பெற இணைய இணைப்பு தேவை.",
                            "Internet is required to resolve this place's timezone."));
                });
            }
        });
    }

    private JSONObject buildPersonInput(PersonFields person, String gender) throws Exception {
        String date = person.date.getText().toString().trim();
        String time = person.time.getText().toString().trim();
        String latitude = person.latitude.getText().toString().trim();
        String longitude = person.longitude.getText().toString().trim();
        String timezone = person.timezone.getText().toString().trim();
        if (person.place.getText().toString().trim().isEmpty()
                || latitude.isEmpty() || longitude.isEmpty() || timezone.isEmpty()) {
            person.placeStatus.setText(t("பிறந்த இடத்தைப் பட்டியலிலிருந்து தேர்ந்தெடுக்கவும்.",
                    "Select the birth place from the suggestions."));
            person.place.requestFocus();
            return null;
        }
        JSONObject input = NativeInputParser.createInput(date, time, latitude, longitude,
                timezone, "ta", person.role);
        input.put("gender", gender);
        return input;
    }

    private void calculateBirthMatching() {
        if (runtime == null) return;
        try {
            JSONObject bride;
            JSONObject groom;
            if (useCurrentChart && currentInput != null && currentResult != null) {
                if (partnerFields == null) return;
                JSONObject other = buildPersonInput(partnerFields, currentChartIsBride ? "M" : "F");
                if (other == null) return;
                JSONObject current = new JSONObject(currentInput.toString());
                current.put("gender", currentChartIsBride ? "F" : "M");
                bride = currentChartIsBride ? current : other;
                groom = currentChartIsBride ? other : current;
            } else {
                if (brideFields == null || groomFields == null) return;
                bride = buildPersonInput(brideFields, "F");
                if (bride == null) return;
                groom = buildPersonInput(groomFields, "M");
                if (groom == null) return;
            }
            JSONObject request = new JSONObject();
            request.put("bride", bride);
            request.put("groom", groom);
            request.put("language", english ? "en" : "ta");
            Date now = new Date();
            request.put("referenceDate", new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now));
            request.put("referenceTimestamp", System.currentTimeMillis());
            calculateButton.setEnabled(false);
            progress.setVisibility(View.VISIBLE);
            status.setText(t("இரு ஜாதகங்களும் கணக்கிடப்படுகின்றன…",
                    "Calculating both birth charts…"));
            runtime.matching(request).whenComplete((value, error) -> mainHandler.post(() -> {
                if (closed) return;
                calculateButton.setEnabled(true);
                progress.setVisibility(View.GONE);
                if (error != null || value == null || !value.optBoolean("ok")) {
                    status.setText(t("திருமணப் பொருத்தக் கணக்கீடு முடியவில்லை.",
                            "Marriage Matching calculation failed."));
                    addMessage(rootMessage(error));
                    return;
                }
                matchingResult = value;
                push(matchMode == MODE_ADVANCED ? RESULTS : BASIC, "");
            }));
        } catch (Exception error) {
            status.setText(t("பிறப்பு விவரங்களைச் சரிபார்க்கவும்.",
                    "Please verify the birth details."));
            Toast.makeText(context, String.valueOf(error.getMessage()), Toast.LENGTH_LONG).show();
        }
    }

    private void renderRasiInput() {
        setTitle("ராசி / நட்சத்திரம் மூலம் பத்து பொருத்தம்",
                "Ten Porutham by Rasi / Nakshatra");
        addMessage(t("முதலில் ராசியைத் தேர்ந்தெடுக்கவும். தேர்ந்தெடுத்த ராசியில் வரும் நட்சத்திரப் பாதங்கள் மட்டுமே அடுத்த பட்டியலில் காட்டப்படும்.",
                "Choose a Rasi first. The Nakshatra padas that actually fall in that Rasi are shown in the next selector."));
        brideRasi = new RasiStarFields("bride");
        groomRasi = new RasiStarFields("groom");
        renderRasiStarForm(brideRasi, t("மணமகள்", "Bride"));
        renderRasiStarForm(groomRasi, t("மணமகன்", "Groom"));
        calculateButton = new Button(context);
        calculateButton.setText(t("பத்து பொருத்தம் கணக்கிடு\nCalculate Ten Porutham",
                "Calculate Ten Porutham"));
        NativeUi.styleButton(calculateButton);
        calculateButton.setOnClickListener(v -> calculateRasiMatching());
        LinearLayout.LayoutParams lp = matchWrap();
        lp.topMargin = NativeUi.dpValue(context, 12);
        body.addView(calculateButton, lp);
        progress = new ProgressBar(context);
        progress.setVisibility(View.GONE);
        body.addView(progress, matchWrap());
    }

    private void renderRasiStarForm(RasiStarFields selection, String role) {
        LinearLayout card = new LinearLayout(context);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 8),
                NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 10));
        card.setBackground(NativeUi.inputBackground(context));
        TextView heading = label(role, 16, true);
        heading.setTextColor(Color.parseColor("#8E1B2E"));
        card.addView(heading, matchWrap());

        card.addView(label(t("ராசி / Rasi", "Rasi"), 13, true), matchWrap());
        selection.rasiSpinner = new Spinner(context);
        List<String> rasiNames = new ArrayList<>();
        for (int i = 0; i < 12; i++) rasiNames.add(RASI_TA[i] + " / " + RASI_EN[i]);
        selection.rasiSpinner.setAdapter(createSelectionBoxAdapter(rasiNames));
        styleSelectionSpinner(selection.rasiSpinner);
        card.addView(selection.rasiSpinner, matchWrap());

        card.addView(label(t("நட்சத்திரம் மற்றும் பாதம் / Nakshatra & Pada",
                "Nakshatra & Pada"), 13, true), matchWrap());
        selection.starSpinner = new Spinner(context);
        styleSelectionSpinner(selection.starSpinner);
        card.addView(selection.starSpinner, matchWrap());
        selection.rasiSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                if (suppressRasiCallbacks) return;
                selection.rasiIndex = position;
                updateStarPadaOptions(selection);
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });
        selection.starSpinner.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                List<int[]> options = starPadaOptions(selection.rasiIndex);
                if (position >= 0 && position < options.size()) {
                    selection.starIndex = options.get(position)[0];
                    selection.pada = options.get(position)[1];
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) {}
        });
        updateStarPadaOptions(selection);
        LinearLayout.LayoutParams lp = matchWrap();
        lp.bottomMargin = NativeUi.dpValue(context, 10);
        body.addView(card, lp);
    }

    private ArrayAdapter<String> createSelectionBoxAdapter(List<String> values) {
        return new ArrayAdapter<String>(context, android.R.layout.simple_spinner_item, values) {
            {
                setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
            }

            @Override public View getView(int position, View convertView, ViewGroup parent) {
                TextView item = (TextView) super.getView(position, convertView, parent);
                styleSelectionText(item, false);
                return item;
            }

            @Override public View getDropDownView(int position, View convertView, ViewGroup parent) {
                TextView item = (TextView) super.getDropDownView(position, convertView, parent);
                styleSelectionText(item, true);
                return item;
            }
        };
    }

    private void styleSelectionSpinner(Spinner spinner) {
        spinner.setBackground(NativeUi.inputBackground(context));
        spinner.setPadding(NativeUi.dpValue(context, 10), NativeUi.dpValue(context, 3),
                NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 3));
        spinner.setMinimumHeight(NativeUi.dpValue(context, 52));
        spinner.setDropDownVerticalOffset(NativeUi.dpValue(context, 4));
    }

    private void styleSelectionText(TextView item, boolean dropdown) {
        item.setTextColor(NativeUi.INK);
        item.setTextSize(14);
        item.setTypeface(Typeface.create("serif", Typeface.NORMAL));
        item.setGravity(Gravity.CENTER_VERTICAL);
        item.setPadding(NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 10),
                NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 10));
        item.setMinHeight(NativeUi.dpValue(context, 48));
        item.setBackground(dropdown ? NativeUi.inputBackground(context) : null);
    }

    private List<int[]> starPadaOptions(int rasiIndex) {
        List<int[]> options = new ArrayList<>();
        for (int offset = 0; offset < 9; offset++) {
            int padaIndex = rasiIndex * 9 + offset;
            options.add(new int[]{padaIndex / 4, (padaIndex % 4) + 1});
        }
        return options;
    }

    private void updateStarPadaOptions(RasiStarFields selection) {
        List<int[]> options = starPadaOptions(selection.rasiIndex);
        List<String> labels = new ArrayList<>();
        for (int[] item : options) {
            String star = english ? STAR_EN[item[0]] : STAR_TA[item[0]];
            labels.add(star + " • " + t("பாதம் ", "Pada ") + item[1]);
        }
        selection.starSpinner.setAdapter(createSelectionBoxAdapter(labels));
        styleSelectionSpinner(selection.starSpinner);
        selection.starIndex = options.get(0)[0];
        selection.pada = options.get(0)[1];
    }

    private void calculateRasiMatching() {
        if (runtime == null || brideRasi == null || groomRasi == null) return;
        try {
            JSONObject request = new JSONObject();
            request.put("bride", brideRasi.toJson());
            request.put("groom", groomRasi.toJson());
            request.put("language", english ? "en" : "ta");
            calculateButton.setEnabled(false);
            progress.setVisibility(View.VISIBLE);
            status.setText(t("பத்து பொருத்தங்கள் கணக்கிடப்படுகின்றன…",
                    "Calculating Ten Poruthams…"));
            runtime.matchingBasic(request).whenComplete((value, error) -> mainHandler.post(() -> {
                if (closed) return;
                calculateButton.setEnabled(true);
                progress.setVisibility(View.GONE);
                if (error != null || value == null || !value.optBoolean("ok")) {
                    status.setText(t("பொருத்தக் கணக்கீடு முடியவில்லை.",
                            "Porutham calculation failed."));
                    addMessage(rootMessage(error));
                    return;
                }
                matchingResult = value;
                push(BASIC, "");
            }));
        } catch (Exception error) {
            Toast.makeText(context, String.valueOf(error.getMessage()), Toast.LENGTH_LONG).show();
        }
    }

    private String rootMessage(Throwable error) {
        if (error == null) return t("முழுமையான கணக்கீட்டு முடிவு கிடைக்கவில்லை.",
                "A complete calculation result was not returned.");
        Throwable e = error;
        while (e.getCause() != null) e = e.getCause();
        return String.valueOf(e.getMessage());
    }

    /**
     * Advanced matching results stay on one continuous scroll screen:
     * the complete Ten Porutham report first, followed by the deep analysis
     * section and its detailed drill-down choices.
     */
    private void renderResultsMenu() {
        setTitle("மேம்பட்ட திருமணப் பொருத்த ஆய்வு", "Advanced Marriage Matching Analysis");
        addSectionHeading(t("I. பத்து பொருத்தம்", "I. Ten Porutham"));
        renderBasicContent(false);
        addSectionHeading(t("II. மேம்பட்ட திருமணப் பொருத்த ஆய்வு",
                "II. Advanced Marriage Matching"));
        renderDeepMenuContent();
        addMessage(t("இங்கு தனிநபர் ஜாதகப் பலன் தனியாக வழங்கப்படாது; இருவருக்கிடையிலான பொருத்தம் மட்டுமே ஆய்வு செய்யப்படும்.",
                "This report evaluates compatibility between the two partners, not individual horoscope predictions."));
    }

    private void renderBasic() {
        setTitle("அடிப்படை நட்சத்திரப் பொருத்தம்", "Basic Nakshatra Porutham");
        renderBasicContent(true);
    }

    private void renderBasicContent(boolean includeDeepReminder) {
        JSONObject basic = matchingResult == null ? null : matchingResult.optJSONObject("basic");
        if (basic == null) {
            addMessage(t("அடிப்படை பொருத்தத் தரவு கிடைக்கவில்லை.",
                    "Basic matching data is unavailable."));
            return;
        }
        addMessage(basic.optInt("score") + "/" + basic.optInt("maxScore") + " "
                + t("பொருத்தங்கள்", "Poruthams"));
        JSONObject stars = basic.optJSONObject("stars");
        if (stars != null) {
            addKeyValue(stars.optString("bride") + " • " + t("பாதம்", "Pada") + " "
                            + stars.optString("bridePada"),
                    t("மணமகள் ஜன்ம நட்சத்திரம்", "Bride Birth Star"));
            addKeyValue(stars.optString("groom") + " • " + t("பாதம்", "Pada") + " "
                            + stars.optString("groomPada"),
                    t("மணமகன் ஜன்ம நட்சத்திரம்", "Groom Birth Star"));
        }
        renderTable(basic.optJSONArray("rows"));
        JSONObject nadi = basic.optJSONObject("nadi");
        if (nadi != null) {
            addKeyValue(nadi.optString("detail") + " • "
                            + (nadi.optBoolean("ok") ? t("பொருந்துகிறது", "Compatible")
                            : t("மீளாய்வு தேவை", "Needs review")),
                    t("நாடி பொருத்தம்", "Nadi Porutham"));
        }
        JSONObject signs = basic.optJSONObject("moonSigns");
        if (signs != null) {
            addKeyValue(signs.optString("bride") + " / " + signs.optString("groom")
                            + " • " + signs.optInt("distance"),
                    t("சந்திர ராசி ஒப்பீடு", "Moon Sign Comparison"));
        }
        JSONArray critical = basic.optJSONArray("critical");
        for (int i = 0; critical != null && i < critical.length(); i++) {
            addMessage(critical.optString(i));
        }
        if (includeDeepReminder) {
            addMessage(t("பொருத்த மதிப்பெண் மட்டும் வைத்து இறுதி முடிவு செய்ய வேண்டாம்; "
                            + "மேம்பட்ட திருமண ஆய்வில் இரு ஜாதகங்களின் கூடுதல் ஆதாரங்களையும் பார்க்கவும்.",
                    "Do not use the score alone as a final decision; review the additional "
                            + "evidence in Advanced Marriage Matching."));
        }
    }

    private void renderDeepMenu() {
        setTitle("மேம்பட்ட திருமணப் பொருத்த ஆய்வு", "Advanced Marriage Matching Analysis");
        renderDeepMenuContent();
    }

    private void renderDeepMenuContent() {
        JSONObject deep = matchingResult == null ? null : matchingResult.optJSONObject("deep");
        if (deep != null) addMessage(deep.optString("summary"));
        addSelector(t("மணமகள் – ஆழமான ஆய்வு", "Bride – Deep Analysis"),
                t("ஜாதக ஆதாரங்கள் மற்றும் வாழ்க்கைப் பலன்களைத் தேர்ந்தெடுக்கவும்",
                        "Choose natal chart evidence and life-prediction domains"),
                () -> push(PERSON_MENU, "bride"));
        addSelector(t("மணமகன் – ஆழமான ஆய்வு", "Groom – Deep Analysis"),
                t("ஜாதக ஆதாரங்கள் மற்றும் வாழ்க்கைப் பலன்களைத் தேர்ந்தெடுக்கவும்",
                        "Choose natal chart evidence and life-prediction domains"),
                () -> push(PERSON_MENU, "groom"));
        addSelector(t("இரு ஜாதகங்களின் கூட்டு உறவு ஆய்வு", "Combined Relationship Analysis"),
                t("முக்கிய உறவு காரணிகள் மற்றும் பரஸ்பர ஒத்திசைவு",
                        "Key relationship factors and mutual compatibility"),
                () -> push(DEEP_DETAIL, "overview"));
        addSelector(t("15 ஆண்டு திருமண வாழ்க்கை ஒப்பீடு", "15-Year Married-Life Comparison"),
                t("ஒவ்வொரு ஆண்டின் தசா–புக்தி, கோச்சாரம், கூட்டு காலங்கள்",
                        "Annual Dasha–Bhukti, transits and shared periods"),
                () -> push(YEAR_MENU, ""));
    }

    private void addSectionHeading(String value) {
        TextView heading = label(value, 16, true);
        heading.setTextColor(Color.parseColor("#8E1B2E"));
        heading.setGravity(Gravity.CENTER_VERTICAL);
        heading.setBackground(NativeUi.inputBackground(context));
        heading.setPadding(NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 10),
                NativeUi.dpValue(context, 12), NativeUi.dpValue(context, 10));
        LinearLayout.LayoutParams params = matchWrap();
        params.topMargin = NativeUi.dpValue(context, 8);
        params.bottomMargin = NativeUi.dpValue(context, 8);
        body.addView(heading, params);
    }

    private void renderDeepDetail(String key) {
        setTitle("கூட்டு உறவு ஆய்வு","Combined Relationship Analysis");
        JSONObject deep=matchingResult.optJSONObject("deep");
        if(deep!=null) {
            addMessage(deep.optString("summary"));
            renderTable(deep.optJSONArray("overview"));
        }
    }

    private void renderPersonMenu(String person) {
        boolean bride="bride".equals(person);
        setTitle(bride?"மணமகள் ஆழமான ஆய்வு":"மணமகன் ஆழமான ஆய்வு",
                bride?"Bride – Deep Analysis":"Groom – Deep Analysis");
        JSONObject deep=matchingResult.optJSONObject("deep");
        JSONObject chartEvidence=deep==null?null:deep.optJSONObject(person);
        if(chartEvidence!=null) {
            addKeyValue(chartEvidence.optString("star")+" • "+chartEvidence.optString("moonSign"),
                    t("ஜன்ம நட்சத்திரம் / சந்திர ராசி","Birth Star / Moon Sign"));
        }
        addSelector(t("ஜாதக ஆதாரங்கள்","Natal Chart Evidence"),
                t("ஏழாம் பாவம், நவாம்சம், செவ்வாய், கிரக பலம் மற்றும் உறவு காரணிகள்",
                        "Seventh house, Navamsa, Mars, planetary strength and relationship factors"),
                ()->push(PERSON_DETAIL,person+"|evidence"));

        JSONObject predictions=matchingResult.optJSONObject("predictions");
        JSONObject domains=predictions==null?null:predictions.optJSONObject(person);
        if(domains==null||domains.length()==0) {
            addMessage(t("தொடர்புடைய 15 ஆண்டு வாழ்க்கைப் பலன் தரவு கிடைக்கவில்லை.",
                    "No related 15-year life-prediction data is available."));
            return;
        }
        Iterator<String> keys=domains.keys();
        while(keys.hasNext()) {
            String area=keys.next();
            JSONObject report=domains.optJSONObject(area);
            if(report==null)continue;
            String title=report.optString("title",area);
            addSelector(title,t("இந்த ஒரு பகுதியின் 15 ஆண்டு பலன் விவரம்",
                            "View the 15-year reading for this domain only"),
                    ()->push(PERSON_DETAIL,person+"|"+area));
        }
    }

    private void renderPersonDetail(String key) {
        int separator=key.indexOf('|');
        if(separator<0) {
            addMessage(t("தேர்ந்தெடுத்த பகுதி அடையாளம் செல்லாது.","The selected section key is invalid."));
            return;
        }
        String person=key.substring(0,separator);
        String section=key.substring(separator+1);
        boolean bride="bride".equals(person);
        if("evidence".equals(section)) {
            setTitle(bride?"மணமகள் ஜாதக ஆதாரம்":"மணமகன் ஜாதக ஆதாரம்",
                    bride?"Bride – Natal Evidence":"Groom – Natal Evidence");
            JSONObject deep=matchingResult.optJSONObject("deep");
            JSONObject chartEvidence=deep==null?null:deep.optJSONObject(person);
            if(chartEvidence==null) {
                addMessage(t("ஜாதக ஆதாரம் கிடைக்கவில்லை.","Natal chart evidence is unavailable."));
                return;
            }
            addKeyValue(chartEvidence.optString("star")+" • "+chartEvidence.optString("moonSign"),
                    t("ஜன்ம நட்சத்திரம் / சந்திர ராசி","Birth Star / Moon Sign"));
            renderTable(chartEvidence.optJSONArray("items"));
            return;
        }
        JSONObject predictions=matchingResult.optJSONObject("predictions");
        JSONObject domains=predictions==null?null:predictions.optJSONObject(person);
        JSONObject report=domains==null?null:domains.optJSONObject(section);
        if(report==null) {
            addMessage(t("இந்த வாழ்க்கைப் பகுதியின் கணக்கீட்டு விவரம் கிடைக்கவில்லை.",
                    "The selected life-domain report is unavailable."));
            return;
        }
        String title=report.optString("title",section);
        setTitle(title,title);
        addKeyValue(report.optString("band"),t("பலன் வலிமை","Support level"));
        JSONArray sections=report.optJSONArray("sections");
        for(int i=0;sections!=null&&i<sections.length();i++) {
            JSONObject item=sections.optJSONObject(i);
            if(item==null)continue;
            TextView heading=label(item.optString("title"),15,true);
            heading.setTextColor(Color.parseColor("#8E1B2E"));
            LinearLayout.LayoutParams lp=matchWrap();
            lp.topMargin=NativeUi.dpValue(context,9);
            body.addView(heading,lp);
            JSONArray paragraphs=item.optJSONArray("paragraphs");
            for(int j=0;paragraphs!=null&&j<paragraphs.length();j++) {
                TextView paragraph=label(paragraphs.optString(j),13,false);
                paragraph.setLineSpacing(NativeUi.dpValue(context,2),1.08f);
                body.addView(paragraph,matchWrap());
            }
        }
    }

    private void renderYearMenu() {
        setTitle("15 ஆண்டு கால அட்டவணை","15-Year Timeline");
        JSONObject timeline=matchingResult.optJSONObject("timeline");
        if(timeline==null) {
            addMessage(t("கால அட்டவணை உருவாகவில்லை: ","Timeline was not generated: ")+matchingResult.optString("timelineError"));
            return;
        }
        addKeyValue(timeline.optString("referenceDate")+" → "+timeline.optString("end"),
                t("ஆய்வு வரம்பு","Review Window"),"");
        JSONArray years=timeline.optJSONArray("transitYears");
        for(int i=0;years!=null&&i<years.length();i++) {
            JSONObject y=years.optJSONObject(i);if(y==null)continue;
            String title=t("ஆண்டு ","Year ")+y.optInt("year")+" • "+y.optString("from")+" → "+y.optString("to");
            addSelector(title,t("இருவரின் தசா–புக்தி மற்றும் கோச்சார விவரம்","Both partners' Dasha–Bhukti and transit details"),
                    ()->push(YEAR_DETAIL,String.valueOf(y.optInt("year"))));
        }
        addSelector(t("முழு 15 ஆண்டு தசா ஒத்திசைவு","Full 15-Year Dasha Synchronisation"),
                t("இருவரின் ஒரே நேர காலப்பகுதிகள்","Overlapping Dasha periods for both"),
                ()->push(YEAR_DETAIL,"shared"));
    }

    private void renderYearDetail(String key) {
        JSONObject timeline=matchingResult.optJSONObject("timeline");
        if(timeline==null){addMessage(t("கால அட்டவணை கிடைக்கவில்லை.","Timeline unavailable."));return;}
        if("shared".equals(key)) {
            setTitle("இருவரின் தசா ஒத்திசைவு","Shared Dasha Periods");
            renderTable(timeline.optJSONArray("sharedPeriods"));
            return;
        }
        int year;
        try{year=Integer.parseInt(key);}catch(Exception error){year=-1;}
        JSONArray years=timeline.optJSONArray("transitYears");
        JSONObject selected=null;
        for(int i=0;years!=null&&i<years.length();i++) {
            JSONObject x=years.optJSONObject(i);
            if(x!=null&&x.optInt("year")==year){selected=x;break;}
        }
        if(selected==null){addMessage(t("தேர்ந்தெடுத்த ஆண்டு கிடைக்கவில்லை.","Selected year is unavailable."));return;}
        setTitle(t("ஆண்டு ","Year ")+year+" • "+selected.optString("from")+" → "+selected.optString("to"),
                "Year "+year+" • "+selected.optString("from")+" → "+selected.optString("to"));
        JSONObject periods=selected.optJSONObject("periods");
        if(periods!=null) {
            TextView brideHeading=label(t("மணமகள் தசா–புக்தி","Bride Dasha–Bhukti"),15,true);
            body.addView(brideHeading,matchWrap());
            renderTable(periods.optJSONArray("bride"));
            TextView groomHeading=label(t("மணமகன் தசா–புக்தி","Groom Dasha–Bhukti"),15,true);
            body.addView(groomHeading,matchWrap());
            renderTable(periods.optJSONArray("groom"));
            TextView overlapHeading=label(t("இருவரின் ஒரே நேர காலங்கள்","Overlapping Periods"),15,true);
            body.addView(overlapHeading,matchWrap());
            renderTable(periods.optJSONArray("overlap"));
        }
        JSONObject narrative=selected.optJSONObject("narrative");
        if(narrative!=null) {
            renderNarrativeRows(t("மணமகள் – தசா–புக்தி வாழ்க்கைப் பலன்","Bride – Dasha–Bhukti Reading"),
                    narrative.optJSONArray("bride"));
            renderNarrativeRows(t("மணமகன் – தசா–புக்தி வாழ்க்கைப் பலன்","Groom – Dasha–Bhukti Reading"),
                    narrative.optJSONArray("groom"));
            JSONObject transitNarrative=narrative.optJSONObject("transit");
            if(transitNarrative!=null) {
                renderNarrativeRows(t("மணமகள் – கோச்சாரப் பலன்","Bride – Transit Reading"),
                        transitNarrative.optJSONArray("bride"));
                renderNarrativeRows(t("மணமகன் – கோச்சாரப் பலன்","Groom – Transit Reading"),
                        transitNarrative.optJSONArray("groom"));
            }
            renderNarrativeRows(t("இருவரும் இணைந்து கவனிக்க வேண்டிய நிகழ்வுகள்","Shared Relationship Considerations"),
                    narrative.optJSONArray("shared"));
        }
        TextView transitHeading=label(t("இருவரின் கோச்சார நிலைகள்","Both Partners' Transit Positions"),15,true);
        body.addView(transitHeading,matchWrap());
        renderTable(selected.optJSONArray("transits"));
        TextView eventsHeading=label(t("பெயர்ச்சி நிகழ்வுகள்","Ingress Events"),15,true);
        body.addView(eventsHeading,matchWrap());
        renderTable(selected.optJSONArray("events"));
        addMessage(t("இவை கணக்கிடப்பட்ட தசா–புக்தி மற்றும் கோச்சார நிலைகளின் பாரம்பரிய ஜோதிட விளக்கங்கள். நிகழ்வுகள் உறுதி செய்யப்பட்ட தேதிகள் அல்ல.",
                "These are traditional astrological interpretations of calculated Dasha–Bhukti and transit positions, not guaranteed event dates."));
    }

    private void renderNarrativeRows(String title,JSONArray rows) {
        if(rows==null||rows.length()==0)return;
        TextView heading=label(title,15,true);
        heading.setTextColor(Color.parseColor("#8E1B2E"));
        LinearLayout.LayoutParams headingParams=matchWrap();
        headingParams.topMargin=NativeUi.dpValue(context,9);
        body.addView(heading,headingParams);
        for(int i=0;i<rows.length();i++) {
            Object item=rows.opt(i);
            String text="";
            if(item instanceof JSONObject) {
                JSONObject row=(JSONObject)item;
                String from=row.optString("from","");
                String to=row.optString("to","");
                String range=from.isEmpty()?"":from+(to.isEmpty()?"":" → "+to)+" • ";
                text=range+row.optString("text","");
            } else if(item!=null&&item!=JSONObject.NULL) {
                text=String.valueOf(item);
            }
            if(text.trim().isEmpty())continue;
            TextView paragraph=label(text,13,false);
            paragraph.setLineSpacing(NativeUi.dpValue(context,2),1.08f);
            paragraph.setBackground(NativeUi.inputBackground(context));
            paragraph.setPadding(NativeUi.dpValue(context,9),NativeUi.dpValue(context,7),
                    NativeUi.dpValue(context,9),NativeUi.dpValue(context,7));
            LinearLayout.LayoutParams lp=matchWrap();
            lp.bottomMargin=NativeUi.dpValue(context,5);
            body.addView(paragraph,lp);
        }
    }

    private void push(int kind,String key) {
        history.add(new Page(kind,key));
        renderPage();
    }

    private void addSelector(String title,String subtitle,Runnable action) {
        LinearLayout row=new LinearLayout(context);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setBackground(NativeUi.inputBackground(context));
        row.setPadding(NativeUi.dpValue(context,13),NativeUi.dpValue(context,10),
                NativeUi.dpValue(context,13),NativeUi.dpValue(context,10));
        row.setClickable(true);row.setFocusable(true);
        TextView heading=label(title,15,true);
        TextView detail=label(subtitle,12,false);
        detail.setTextColor(NativeUi.MUTED);
        row.addView(heading,matchWrap());row.addView(detail,matchWrap());
        row.setOnClickListener(v->action.run());
        LinearLayout.LayoutParams lp=matchWrap();lp.bottomMargin=NativeUi.dpValue(context,8);
        body.addView(row,lp);
    }

    private void addMessage(String value) {
        TextView v=label(value,13,false);
        v.setBackground(NativeUi.inputBackground(context));
        v.setPadding(NativeUi.dpValue(context,10),NativeUi.dpValue(context,9),
                NativeUi.dpValue(context,10),NativeUi.dpValue(context,9));
        LinearLayout.LayoutParams lp=matchWrap();lp.bottomMargin=NativeUi.dpValue(context,7);
        body.addView(v,lp);
    }

    private void addKeyValue(String value,String title,String unused) { addKeyValue(value,title); }
    private void addKeyValue(String value,String title) {
        LinearLayout row=new LinearLayout(context);row.setOrientation(LinearLayout.VERTICAL);
        row.setBackground(NativeUi.inputBackground(context));
        row.setPadding(NativeUi.dpValue(context,10),NativeUi.dpValue(context,7),
                NativeUi.dpValue(context,10),NativeUi.dpValue(context,7));
        TextView heading=label(title,12,true);heading.setTextColor(NativeUi.BRIGHT_BOLD_GOLD);
        row.addView(heading,matchWrap());row.addView(label(value,14,false),matchWrap());
        LinearLayout.LayoutParams lp=matchWrap();lp.bottomMargin=NativeUi.dpValue(context,6);
        body.addView(row,lp);
    }

    private void renderTable(JSONArray rows) {
        if(rows==null||rows.length()==0)return;
        JSONObject first=null;
        for(int i=0;i<rows.length();i++)if(rows.optJSONObject(i)!=null){first=rows.optJSONObject(i);break;}
        if(first==null) {
            for(int i=0;i<rows.length();i++)addMessage(String.valueOf(rows.opt(i)));
            return;
        }
        List<String> keys=new ArrayList<>();
        java.util.Iterator<String> iterator=first.keys();while(iterator.hasNext())keys.add(iterator.next());
        HorizontalScrollView scroll=new HorizontalScrollView(context);
        TableLayout table=new TableLayout(context);
        TableRow header=new TableRow(context);
        for(String key:keys)header.addView(NativeUi.tableCell(context,key,true));
        table.addView(header);
        for(int i=0;i<rows.length();i++) {
            JSONObject row=rows.optJSONObject(i);if(row==null)continue;
            TableRow tr=new TableRow(context);
            for(String key:keys) {
                Object value=row.opt(key);
                String text=value==null||value==JSONObject.NULL?"—":value instanceof JSONObject||value instanceof JSONArray?value.toString():String.valueOf(value);
                TextView cell=NativeUi.tableCell(context,text,false);
                if("ok".equals(key)) {
                    cell.setText(text.equalsIgnoreCase("true")||text.equals("1")?t("✓ பொருந்தும்","✓ Pass"):t("✕ பொருந்தாது","✕ Review"));
                    cell.setTextColor(text.equalsIgnoreCase("true")?Color.rgb(26,112,52):Color.rgb(174,45,45));
                }
                tr.addView(cell);
            }
            table.addView(tr);
        }
        scroll.addView(table);
        LinearLayout.LayoutParams lp=matchWrap();lp.bottomMargin=NativeUi.dpValue(context,8);
        body.addView(scroll,lp);
    }

    private EditText field(String hint) {
        EditText field=new EditText(context);
        NativeUi.styleField(field);
        field.setHint(hint);
        return field;
    }

    private TextView label(String value,int size,boolean bold) {
        TextView v=new TextView(context);
        v.setText(value==null?"":value);v.setTextSize(size);v.setTextColor(NativeUi.INK);
        if(bold)v.setTypeface(Typeface.create("serif",Typeface.BOLD));
        v.setPadding(0,NativeUi.dpValue(context,4),0,NativeUi.dpValue(context,4));
        return v;
    }
}