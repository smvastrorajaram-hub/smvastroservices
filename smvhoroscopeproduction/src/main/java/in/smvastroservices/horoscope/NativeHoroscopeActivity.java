package in.smvastroservices.horoscope;

import android.app.Activity;
remove alert dialog importimport android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.view.View;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TableLayout;
import android.widget.TableRow;
import android.widget.ArrayAdapter;
import android.widget.AdapterView;
import android.widget.TextView;
import android.widget.Toast;

import in.smvastroservices.nativeengine.NativeInputParser;
import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Arrays;
import java.util.UUID;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.TreeSet;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public final class NativeHoroscopeActivity extends Activity {
    private static final String LOCATION_BACKEND = "https://smvastroservices.astroservices.workers.dev";
    private final ExecutorService locationWorker = Executors.newSingleThreadExecutor();
    private final ExecutorService locationOnlineWorker = Executors.newSingleThreadExecutor();
    private final ExecutorService locationTimezoneWorker = Executors.newSingleThreadExecutor();
    private volatile HttpURLConnection activeOnlineLocationConnection;
    private final Handler locationHandler = new Handler(Looper.getMainLooper());
    private SmvNativeCalculationRuntime runtime;
    private LinearLayout page;
    private ScrollView rootScroll;
    private LinearLayout savedReportsHost;
    private LinearLayout reportActions;
    private LinearLayout saveReportButton;
    private Button downloadPdfButton;
    private EditText name, date, time, latitude, longitude, timezone;
    private EditText locationSearch;
    private TextView locationStatus, utcStatus;
    private ScrollView locationResultsScroll;
    private LinearLayout locationResults;
    private final List<JSONObject> offlineLocationResults = new ArrayList<>();
    private final List<JSONObject> onlineLocationResults = new ArrayList<>();
    private String offlineLocationError;
    private Runnable pendingLocationSearch;
    private Runnable pendingOnlineLocationSearch;
    private Future<?> offlineSearchTask;
    private Future<?> onlineLocationSearchTask;
    private boolean offlineSearchComplete;
    private Runnable pendingUtcDisplayUpdate;
    private long utcDisplayGeneration;
    private volatile long locationSearchGeneration;
    private boolean suppressLocationWatcher;
    private Button calculate;
    private TextView status, output;
    private LinearLayout resultHost;
    private HoroscopeReport report;
    private boolean englishResult;
    private HoroscopeChartView.Style chartStyle = HoroscopeChartView.Style.SOUTH;
    private Button languageTamil, languageEnglish, styleSouth, styleNorth, styleEast;
    private Button genderMale, genderFemale;
    private String selectedGender = "";
    private JSONObject lastResult, lastGochara, lastInput;
    private static final int REQUEST_CREATE_HOROSCOPE_PDF = 7421;
    private static final int PDF_PAGE_WIDTH = 595;
    private static final int PDF_PAGE_HEIGHT = 842;
    private static final int PDF_MARGIN = 30;
    // One bitmap page is rendered at a time, so larger reports remain exportable
    // without holding every raster page in memory simultaneously.
    private static final int MAX_NATIVE_PDF_PAGES = 500;
    private String selectedPlace = "";

    private ScrollView homeScreen;
    private ScrollView horoscopeFormScreen;
    private ScrollView marriageMethodScreen;
    private ScrollView marriageRasiScreen;
    private ScrollView marriageBirthScreen;
    private final Deque<Integer> navigationStack = new ArrayDeque<>();
    private int currentScreen = SCREEN_HOME;
    // Persisted across saved reports: 0 Basic, 1 Advanced, 2 Predictions.
    private int selectedHoroscopeTier;
    private boolean advancedMarriageMode;
    private boolean predictionMarriageMode;

    private static final class MarriageBirthPerson {
        EditText nativeName;
        EditText birthDate;
        EditText birthTime;
        EditText birthPlace;
        TextView placeStatus;
        LinearLayout placeResults;
        JSONObject selectedPlace;
    }

    private MarriageBirthPerson marriageBrideBirth;
    private MarriageBirthPerson marriageGroomBirth;
    private Button marriageCalculateButton;
    private TextView marriageStatus;
    private LinearLayout marriageResultHost;

    private Spinner marriageBrideRasi;
    private Spinner marriageBrideNakshatra;
    private Spinner marriageGroomRasi;
    private Spinner marriageGroomNakshatra;
    private Button marriageRasiCalculateButton;
    private TextView marriageRasiStatus;
    private LinearLayout marriageRasiResultHost;

    private static final int SCREEN_HOME = 0;
    private static final int SCREEN_HOROSCOPE = 1;
    private static final int SCREEN_MARRIAGE_METHODS = 2;
    private static final int SCREEN_MARRIAGE_RASI = 3;
    private static final int SCREEN_MARRIAGE_BIRTH = 4;

    private static final String[] RASI_TA = {
            "மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
            "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"
    };
    private static final String[] RASI_EN = {
            "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
            "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"
    };
    private static final String[][] NAKSHATRA_BY_RASI = {
            {"அசுவினி / Ashwini", "பரணி / Bharani", "கார்த்திகை / Krittika"},
            {"கார்த்திகை / Krittika", "ரோகிணி / Rohini", "மிருகசீரிடம் / Mrigashira"},
            {"மிருகசீரிடம் / Mrigashira", "திருவாதிரை / Ardra", "புனர்பூசம் / Punarvasu"},
            {"புனர்பூசம் / Punarvasu", "பூசம் / Pushya", "ஆயில்யம் / Ashlesha"},
            {"மகம் / Magha", "பூரம் / Purva Phalguni", "உத்திரம் / Uttara Phalguni"},
            {"உத்திரம் / Uttara Phalguni", "ஹஸ்தம் / Hasta", "சித்திரை / Chitra"},
            {"சித்திரை / Chitra", "சுவாதி / Swati", "விசாகம் / Vishakha"},
            {"விசாகம் / Vishakha", "அனுஷம் / Anuradha", "கேட்டை / Jyeshtha"},
            {"மூலம் / Mula", "பூராடம் / Purva Ashadha", "உத்திராடம் / Uttara Ashadha"},
            {"உத்திராடம் / Uttara Ashadha", "திருவோணம் / Shravana", "அவிட்டம் / Dhanishta"},
            {"அவிட்டம் / Dhanishta", "சதயம் / Shatabhisha", "பூரட்டாதி / Purva Bhadrapada"},
            {"பூரட்டாதி / Purva Bhadrapada", "உத்திரட்டாதி / Uttara Bhadrapada", "ரேவதி / Revati"}
    };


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
        deleteSharedPreferences("smv-horoscope-native-auth");
        buildUi();
        homeScreen = buildHomeScreen();
        displayScreen(SCREEN_HOME);
        // Map the single India + worldwide offline place index in the background so the
        // very first location keystroke is answered immediately.
        locationWorker.execute(() -> NativeOfflinePlaceSearch.warm(getApplicationContext()));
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
                    if (marriageCalculateButton != null) marriageCalculateButton.setEnabled(true);
                    updateUtcTimeDisplay();
                }));
    }

    private void buildUi() {
        ScrollView scroll = new ScrollView(this);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);
        NativeUi.addHeader(page, this, "SMV HOROSCOPE", "ஜாதகம் / Horoscope");
        NativeUi.addGap(page, this, 4);
        NativeUi.addCreamTitleBox(page, this, "ஜாதகக் கணிப்பு", "Create Horoscope");

        name = field(page, "ஜாதகப் பெயர் / Native Name", "");

        TextView genderCaption = text("பாலினம் / Gender", 13, true);
        NativeUi.styleLabel(genderCaption);
        page.addView(genderCaption);
        LinearLayout genderRow = choiceRow();
        genderRow.setWeightSum(2f);
        genderMale = choice(genderRow, "ஆண்\nMale", () -> setGender("M"));
        genderFemale = choice(genderRow, "பெண்\nFemale", () -> setGender("F"));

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

        date = field(page, "பிறந்த தேதி / Birth date (DD/MM/YYYY)", "");
        date.setHint("DD/MM/YYYY or DD/MM/YYY");
        time = field(page, "பிறந்த நேரம் / Birth time", "");
        time.setHint("HH:MM:SS");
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

        LinearLayout coordinatesRow = new LinearLayout(this);
        coordinatesRow.setOrientation(LinearLayout.HORIZONTAL);
        coordinatesRow.setGravity(android.view.Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams coordinatesRowParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        coordinatesRowParams.bottomMargin = dp(4);
        page.addView(coordinatesRow, coordinatesRowParams);

        LinearLayout latitudeColumn = new LinearLayout(this);
        latitudeColumn.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams latitudeColumnParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        latitudeColumnParams.rightMargin = dp(6);
        coordinatesRow.addView(latitudeColumn, latitudeColumnParams);
        latitude = field(latitudeColumn, "Latitude", "");
        latitude.setFocusable(false);
        latitude.setClickable(false);
        latitude.setLongClickable(false);
        latitude.setCursorVisible(false);

        LinearLayout longitudeColumn = new LinearLayout(this);
        longitudeColumn.setOrientation(LinearLayout.VERTICAL);
        coordinatesRow.addView(longitudeColumn, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        longitude = field(longitudeColumn, "Longitude", "");
        longitude.setFocusable(false);
        longitude.setClickable(false);
        longitude.setLongClickable(false);
        longitude.setCursorVisible(false);



        heading("UTC நேர மாற்றம் / UTC Time", NativeUi.INK, 14);
        utcStatus = text("பிறந்த இடம் தேர்வு செய்த பிறகு, பிறந்த தேதி மற்றும் நேரத்திற்கான UTC விவரம் இங்கே காட்டப்படும்.", 14, false);
        NativeUi.styleOutput(utcStatus);
        page.addView(utcStatus, params());

        timezone = hiddenValue("");
        TextWatcher utcInputWatcher = new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable value) {
                scheduleUtcTimeDisplayUpdate();
            }
        };
        date.addTextChangedListener(utcInputWatcher);
        time.addTextChangedListener(utcInputWatcher);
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

        // Equal-sized actions at the end of the report: Tamil label first, English second.
        reportActions = new LinearLayout(this);
        reportActions.setOrientation(LinearLayout.HORIZONTAL);
        reportActions.setGravity(android.view.Gravity.CENTER_VERTICAL);
        // One Save action box: the Tamil instruction is above the English action label.
        saveReportButton = new LinearLayout(this);
        saveReportButton.setOrientation(LinearLayout.VERTICAL);
        saveReportButton.setGravity(android.view.Gravity.CENTER);
        saveReportButton.setClickable(true);
        saveReportButton.setFocusable(true);
        saveReportButton.setContentDescription("சேமிக்க / Save");
        NativeUi.styleActionBox(saveReportButton);
        TextView saveTitle = text("சேமிக்க", 14, true);
        saveTitle.setTextColor(Color.parseColor("#FFF1C9"));
        saveTitle.setTypeface(Typeface.create("serif", Typeface.BOLD));
        saveTitle.setGravity(android.view.Gravity.CENTER);
        saveTitle.setIncludeFontPadding(false);
        // text() adds 8dp top/bottom padding by default. Remove it on the two
        // stacked Save labels so the lower "Save" line is never clipped in 60dp.
        saveTitle.setPadding(0, 0, 0, 0);
        TextView saveLabel = text("Save", 14, true);
        saveLabel.setTextColor(Color.parseColor("#FFF1C9"));
        saveLabel.setTypeface(Typeface.create("serif", Typeface.BOLD));
        saveLabel.setGravity(android.view.Gravity.CENTER);
        saveLabel.setIncludeFontPadding(false);
        saveLabel.setPadding(0, 0, 0, 0);
        saveReportButton.addView(saveTitle, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        saveReportButton.addView(saveLabel, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        saveReportButton.setEnabled(false);
        saveReportButton.setAlpha(0.55f);
        downloadPdfButton = new Button(this);
        downloadPdfButton.setText("பதிவிறக்கு\nDownload");
        NativeUi.styleButton(downloadPdfButton);
        downloadPdfButton.setTextSize(14);
        downloadPdfButton.setTypeface(Typeface.create("serif", Typeface.BOLD));
        downloadPdfButton.setMaxLines(2);
        downloadPdfButton.setGravity(android.view.Gravity.CENTER);
        downloadPdfButton.setPadding(dp(6), dp(4), dp(6), dp(4));
        downloadPdfButton.setEnabled(false);
        LinearLayout.LayoutParams saveActionParams =
                new LinearLayout.LayoutParams(0, dp(60), 1f);
        saveActionParams.setMargins(dp(4), dp(4), dp(4), dp(4));
        LinearLayout.LayoutParams pdfActionParams =
                new LinearLayout.LayoutParams(0, dp(60), 1f);
        pdfActionParams.setMargins(dp(4), dp(4), dp(4), dp(4));
        reportActions.addView(saveReportButton, saveActionParams);
        reportActions.addView(downloadPdfButton, pdfActionParams);
        reportActions.setVisibility(View.GONE);
        page.addView(reportActions, params());

        NativeUi.addGap(page, this, 10);
        heading("சேமித்த ஜாதகங்கள் / Saved Horoscopes", NativeUi.BRIGHT_BOLD_GOLD, 18);
        savedReportsHost = new LinearLayout(this);
        savedReportsHost.setOrientation(LinearLayout.VERTICAL);
        page.addView(savedReportsHost, params());
        renderSavedHoroscopes();

        calculate.setOnClickListener(view -> calculate());
        saveReportButton.setOnClickListener(view -> saveCurrentHoroscope());
        downloadPdfButton.setOnClickListener(view -> requestHoroscopePdfDownload());
        rootScroll = scroll;
        horoscopeFormScreen = scroll;
    }


    private ScrollView buildHomeScreen() {
        ScrollView scroll = new ScrollView(this);
        LinearLayout home = new LinearLayout(this);
        home.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(home);
        scroll.addView(home);
        NativeUi.addHeader(home, this, "SMV HOROSCOPE", "ஜாதகம் / Horoscope");

        NativeUi.addCreamTitleBox(home, this, "ஜாதகக் கணிப்பு", "Create Horoscope");
        addHomeAction(home, "அடிப்படை ஜாதகம்\nBasic Horoscope", () -> openHoroscopeTier(0));
        addHomeAction(home, "மேம்பட்ட ஜாதகம்\nAdvanced Horoscope", () -> openHoroscopeTier(1));
        addHomeAction(home, "ஜாதக பலன்கள்\nHoroscope Results", () -> openHoroscopeTier(2));

        NativeUi.addGap(home, this, 14);
        NativeUi.addCreamTitleBox(home, this, "திருமணப் பொருத்தம்", "Marriage Compatibility");
        addHomeAction(home, "அடிப்படை திருமணப் பொருத்தம்\nBasic Marriage Compatibility",
                () -> openMarriageMethods(false));
        addHomeAction(home, "மேம்பட்ட திருமணப் பொருத்தம்\nAdvanced Marriage Compatibility",
                () -> openMarriageAdvancedBirthInput(false));

        NativeUi.addGap(home, this, 5);
        TextView marriagePredictionsSubheading = text(
                "திருமணப் பொருத்த பலன்கள்\nMarriage Compatibility Predictions", 16, true);
        NativeUi.styleLabel(marriagePredictionsSubheading);
        marriagePredictionsSubheading.setGravity(android.view.Gravity.CENTER);
        marriagePredictionsSubheading.setTextSize(17);
        marriagePredictionsSubheading.setPadding(0, dp(8), 0, dp(8));
        home.addView(marriagePredictionsSubheading, params());
        addHomeAction(home, "திருமணப் பொருத்த பலன்கள்\nMarriage Compatibility Predictions",
                () -> openMarriageAdvancedBirthInput(true));
        return scroll;
    }

    private void openHoroscopeTier(int tier) {
        selectedHoroscopeTier = Math.max(0, Math.min(2, tier));
        navigateTo(SCREEN_HOROSCOPE);
    }

    private void addHomeAction(LinearLayout parent, String label, Runnable action) {
        Button button = new Button(this);
        button.setText(label);
        NativeUi.styleCompactButton(button);
        button.setOnClickListener(view -> action.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(dp(3), dp(3), dp(3), dp(3));
        parent.addView(button, lp);
    }

    private ScrollView createScrollPage() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(body);
        scroll.addView(body);
        return scroll;
    }

    private LinearLayout scrollContent(ScrollView scroll) {
        return (LinearLayout) scroll.getChildAt(0);
    }

    private void openMarriageMethods(boolean advanced) {
        advancedMarriageMode = advanced;
        predictionMarriageMode = false;
        marriageMethodScreen = buildMarriageMethodsScreen();
        navigateTo(SCREEN_MARRIAGE_METHODS);
    }

    /**
     * Advanced and Prediction use the existing birth-detail form directly.
     * The Basic flow deliberately retains its Rasi/Nakshatra or Birth Details chooser.
     */
    private void openMarriageAdvancedBirthInput(boolean prediction) {
        advancedMarriageMode = !prediction;
        predictionMarriageMode = prediction;
        openMarriageBirthInput();
    }

    private ScrollView buildMarriageMethodsScreen() {
        ScrollView scroll = createScrollPage();
        LinearLayout body = scrollContent(scroll);
        NativeUi.addHeader(body, this, "SMV HOROSCOPE", "ஜாதகம் / Horoscope");
        NativeUi.addCreamTitleBox(body, this, "திருமணப் பொருத்தம்", "Marriage Compatibility");
        TextView mode = text(advancedMarriageMode
                ? "மேம்பட்ட திருமணப் பொருத்தம் / Advanced Marriage Compatibility"
                : "அடிப்படை திருமணப் பொருத்தம் / Basic Marriage Compatibility", 15, true);
        NativeUi.styleLabel(mode);
        body.addView(mode);
        NativeUi.addGap(body, this, 8);
        addHomeAction(body, "ராசி மற்றும் நட்சத்திரம்\nRasi & Nakshatra",
                () -> openMarriageRasiInput());
        addHomeAction(body, "பிறந்த தேதி, நேரம், இடம்\nBirth Date, Time & Place",
                () -> openMarriageBirthInput());
        return scroll;
    }

    private void openMarriageRasiInput() {
        marriageRasiScreen = buildMarriageRasiScreen();
        navigateTo(SCREEN_MARRIAGE_RASI);
    }

    private ScrollView buildMarriageRasiScreen() {
        ScrollView scroll = createScrollPage();
        LinearLayout body = scrollContent(scroll);
        NativeUi.addCreamTitleBox(body, this,
                advancedMarriageMode ? "மேம்பட்ட திருமணப் பொருத்தம்" : "அடிப்படை திருமணப் பொருத்தம்",
                advancedMarriageMode ? "Advanced Marriage Compatibility" : "Basic Marriage Compatibility");
        TextView note = text("ராசியைத் தேர்வு செய்தால் அதற்குரிய நட்சத்திரங்கள் மட்டும் காட்டப்படும்.\\n"
                + "Select a Rasi to see its matching Nakshatras.", 13, false);
        NativeUi.styleStatus(note);
        body.addView(note, params());

        marriageBrideRasi = null;
        marriageBrideNakshatra = null;
        marriageGroomRasi = null;
        marriageGroomNakshatra = null;
        addRasiNakshatraPerson(body, "பெண் / Bride");
        addRasiNakshatraPerson(body, "ஆண் / Groom");

        marriageRasiCalculateButton = new Button(this);
        marriageRasiCalculateButton.setText("திருமணப் பொருத்தம் கணக்கிடு  •  Calculate");
        NativeUi.styleButton(marriageRasiCalculateButton);
        body.addView(marriageRasiCalculateButton, params());
        marriageRasiCalculateButton.setOnClickListener(view -> calculateManualMarriage());

        marriageRasiStatus = text("இருவரின் ராசி மற்றும் நட்சத்திரத்தைத் தேர்வு செய்யவும்.\\nSelect both Rasi and Nakshatra.", 13, false);
        NativeUi.styleStatus(marriageRasiStatus);
        body.addView(marriageRasiStatus, params());
        marriageRasiResultHost = new LinearLayout(this);
        marriageRasiResultHost.setOrientation(LinearLayout.VERTICAL);
        body.addView(marriageRasiResultHost, params());
        return scroll;
    }

    private void addRasiNakshatraPerson(LinearLayout parent, String headingText) {
        TextView person = text(headingText, 16, true);
        NativeUi.styleLabel(person);
        parent.addView(person);
        addSpinnerLabel(parent, "ராசி / Rasi");
        Spinner rasi = new Spinner(this);
        String[] labels = new String[RASI_TA.length];
        for (int i = 0; i < labels.length; i++) labels[i] = RASI_TA[i] + " / " + RASI_EN[i];
        ArrayAdapter<String> rasiAdapter = new ArrayAdapter<>(this,
                android.R.layout.simple_spinner_item, labels);
        rasiAdapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        rasi.setAdapter(rasiAdapter);
        NativeUi.styleSpinner(rasi);
        parent.addView(rasi, params());

        addSpinnerLabel(parent, "நட்சத்திரம் / Nakshatra");
        Spinner nakshatra = new Spinner(this);
        NativeUi.styleSpinner(nakshatra);
        parent.addView(nakshatra, params());
        rasi.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> adapter, View view, int position, long id) {
                String[] matching = NAKSHATRA_BY_RASI[position];
                ArrayAdapter<String> nakshatraAdapter = new ArrayAdapter<>(NativeHoroscopeActivity.this,
                        android.R.layout.simple_spinner_item, matching);
                nakshatraAdapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
                nakshatra.setAdapter(nakshatraAdapter);
            }
            @Override public void onNothingSelected(AdapterView<?> adapter) {}
        });
        if (headingText.contains("Bride") || headingText.contains("பெண்")) {
            marriageBrideRasi = rasi;
            marriageBrideNakshatra = nakshatra;
        } else {
            marriageGroomRasi = rasi;
            marriageGroomNakshatra = nakshatra;
        }
        NativeUi.addGap(parent, this, 10);
    }

    private void calculateManualMarriage() {
        if (marriageBrideRasi == null || marriageBrideNakshatra == null
                || marriageGroomRasi == null || marriageGroomNakshatra == null
                || marriageBrideRasi.getSelectedItem() == null || marriageBrideNakshatra.getSelectedItem() == null
                || marriageGroomRasi.getSelectedItem() == null || marriageGroomNakshatra.getSelectedItem() == null) {
            if (marriageRasiStatus != null) marriageRasiStatus.setText(
                    "பெண், ஆண் இருவருக்கும் ராசி மற்றும் நட்சத்திரத்தைத் தேர்வு செய்யவும்.\\nChoose both values for Bride and Groom.");
            return;
        }
        try {
            int brideRasi = marriageBrideRasi.getSelectedItemPosition();
            int groomRasi = marriageGroomRasi.getSelectedItemPosition();
            int brideStar = NativeMarriageCompatibility.starIndex(String.valueOf(marriageBrideNakshatra.getSelectedItem()));
            int groomStar = NativeMarriageCompatibility.starIndex(String.valueOf(marriageGroomNakshatra.getSelectedItem()));
            NativeMarriageCompatibility.Report result = NativeMarriageCompatibility.fromRasiNakshatra(
                    brideRasi, brideStar, groomRasi, groomStar);
            marriageRasiStatus.setText("பொருத்தம் கணக்கீடு முடிந்தது.\\nPorutham calculation complete.");
            showMarriageCompatibilityResult(result, marriageRasiResultHost, false);
        } catch (Exception error) {
            marriageRasiStatus.setText("கணக்கீடு செய்ய முடியவில்லை: " + rootMessage(error));
        }
    }

    private void addSpinnerLabel(LinearLayout parent, String value) {
        TextView label = text(value, 13, true);
        NativeUi.styleLabel(label);
        parent.addView(label);
    }

    private void openMarriageBirthInput() {
        marriageBirthScreen = buildMarriageBirthScreen();
        navigateTo(SCREEN_MARRIAGE_BIRTH);
    }

    private ScrollView buildMarriageBirthScreen() {
        ScrollView scroll = createScrollPage();
        LinearLayout body = scrollContent(scroll);
        String marriageTamilTitle = predictionMarriageMode ? "திருமணப் பொருத்த பலன்கள்"
                : advancedMarriageMode ? "மேம்பட்ட திருமணப் பொருத்தம்" : "அடிப்படை திருமணப் பொருத்தம்";
        String marriageEnglishTitle = predictionMarriageMode ? "Marriage Compatibility Predictions"
                : advancedMarriageMode ? "Advanced Marriage Compatibility" : "Basic Marriage Compatibility";
        NativeUi.addCreamTitleBox(body, this, marriageTamilTitle, marriageEnglishTitle);
        TextView note = text("இருவரின் பிறந்த விவரங்களையும் தனித்தனியாக உள்ளிடவும்.\\n"
                + "Enter birth details separately for both people.", 13, false);
        NativeUi.styleStatus(note);
        body.addView(note, params());

        marriageBrideBirth = addMarriageBirthPerson(body, "பெண் விவரங்கள் / Bride Details");
        marriageGroomBirth = addMarriageBirthPerson(body, "ஆண் விவரங்கள் / Groom Details");

        marriageCalculateButton = new Button(this);
        marriageCalculateButton.setText("திருமணப் பொருத்தம் கணக்கிடு  •  Calculate");
        NativeUi.styleButton(marriageCalculateButton);
        marriageCalculateButton.setEnabled(runtime != null);
        body.addView(marriageCalculateButton, params());
        marriageCalculateButton.setOnClickListener(view -> calculateMarriageBirthDetails());

        marriageStatus = text("இருவரின் பிறந்த இடங்களையும் தேர்வு செய்து கணக்கிடவும்.\\nSelect both birthplaces, then calculate.", 13, false);
        NativeUi.styleStatus(marriageStatus);
        body.addView(marriageStatus, params());
        marriageResultHost = new LinearLayout(this);
        marriageResultHost.setOrientation(LinearLayout.VERTICAL);
        body.addView(marriageResultHost, params());
        return scroll;
    }

    private MarriageBirthPerson addMarriageBirthPerson(LinearLayout parent, String title) {
        TextView heading = text(title, 16, true);
        NativeUi.styleLabel(heading);
        parent.addView(heading);
        MarriageBirthPerson person = new MarriageBirthPerson();
        person.nativeName = fieldFor(parent, "ஜாதகப் பெயர் / Native Name", "");
        person.birthDate = fieldFor(parent, "பிறந்த தேதி / Birth Date (DD/MM/YYYY)", "");
        person.birthDate.setHint("DD/MM/YYYY or DD/MM/YYY");
        NativeInputParser.attachDateMask(person.birthDate);
        person.birthTime = fieldFor(parent, "பிறந்த நேரம் / Birth Time", "");
        person.birthTime.setHint("HH:MM:SS");
        NativeInputParser.attachTimeMask(person.birthTime);
        person.birthPlace = fieldFor(parent, "பிறந்த இடம் / Birth Place", "");
        person.birthPlace.setHint("City, Town or Village");

        Button search = new Button(this);
        search.setText("இடத்தைத் தேடு  •  Search Place");
        NativeUi.styleCompactButton(search);
        parent.addView(search, params());
        person.placeStatus = text("பிறந்த இடத்தைத் தேர்வு செய்யவில்லை. / No birthplace selected.", 12, false);
        NativeUi.styleStatus(person.placeStatus);
        parent.addView(person.placeStatus, params());
        person.placeResults = new LinearLayout(this);
        person.placeResults.setOrientation(LinearLayout.VERTICAL);
        parent.addView(person.placeResults, params());
        search.setOnClickListener(view -> searchMarriageBirthPlace(person));
        person.birthPlace.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence value, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence value, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable value) {
                person.selectedPlace = null;
                person.placeStatus.setText("இடத்தை மீண்டும் தேர்வு செய்யவும். / Search and select the place again.");
                person.placeResults.removeAllViews();
            }
        });
        NativeUi.addGap(parent, this, 10);
        return person;
    }

    private void searchMarriageBirthPlace(MarriageBirthPerson person) {
        String query = person.birthPlace.getText().toString().trim();
        if (query.length() < 2) {
            person.placeStatus.setText("குறைந்தது இரண்டு எழுத்துகள் உள்ளிடவும். / Enter at least two characters.");
            return;
        }
        person.placeResults.removeAllViews();
        person.placeStatus.setText("இடங்கள் தேடப்படுகின்றன… / Searching places…");
        locationWorker.execute(() -> {
            try {
                List<JSONObject> matches = NativeOfflinePlaceSearch.search(
                        getApplicationContext(), query, 12);
                runOnUiThread(() -> {
                    person.placeResults.removeAllViews();
                    if (matches.isEmpty()) {
                        person.placeStatus.setText("இடம் கிடைக்கவில்லை. பெயரை மாற்றி முயற்சிக்கவும். / No place found; try another spelling.");
                        return;
                    }
                    person.placeStatus.setText("கீழே உள்ள சரியான இடத்தைத் தேர்வு செய்யவும். / Select the correct place below.");
                    for (JSONObject item : matches) {
                        String country = item.optString("countryCode");
                        String label = item.optString("place")
                                + (country.isEmpty() ? "" : " · " + country)
                                + " · " + item.optString("timezone");
                        Button option = new Button(NativeHoroscopeActivity.this);
                        option.setText(label);
                        NativeUi.styleCompactButton(option);
                        LinearLayout.LayoutParams optionParams = params();
                        optionParams.bottomMargin = dp(5);
                        person.placeResults.addView(option, optionParams);
                        option.setOnClickListener(selectedView -> {
                            // Set text first: the watcher invalidates an old selection.
                            person.birthPlace.setText(item.optString("place"));
                            person.selectedPlace = item;
                            person.placeStatus.setText("✓ " + item.optString("place")
                                    + " · " + item.optString("timezone"));
                            person.placeResults.removeAllViews();
                        });
                    }
                });
            } catch (Exception error) {
                runOnUiThread(() -> person.placeStatus.setText(
                        "இடத் தேடல் தோல்வியடைந்தது: " + rootMessage(error)));
            }
        });
    }

    private void calculateMarriageBirthDetails() {
        if (runtime == null) {
            marriageStatus.setText("கணக்கீட்டு இயந்திரம் இன்னும் தயாராகவில்லை. / Calculation engine is not ready.");
            return;
        }
        try {
            JSONObject brideInput = marriageBirthInput(marriageBrideBirth, "F");
            JSONObject groomInput = marriageBirthInput(marriageGroomBirth, "M");
            marriageCalculateButton.setEnabled(false);
            marriageResultHost.removeAllViews();
            marriageStatus.setText("இருவரின் ஜாதகங்களும் கணக்கிடப்படுகின்றன…\\nCalculating both birth charts…");
            CompletableFuture<JSONObject> brideTask = runtime.calculate(brideInput);
            CompletableFuture<JSONObject> groomTask = runtime.calculate(groomInput);
            CompletableFuture.allOf(brideTask, groomTask).whenComplete((ignored, error) ->
                    runOnUiThread(() -> {
                        marriageCalculateButton.setEnabled(true);
                        if (error != null) {
                            marriageStatus.setText("திருமணப் பொருத்தக் கணக்கீடு தோல்வியடைந்தது. / Matching calculation failed.");
                            showMarriageError(marriageResultHost, rootMessage(error));
                            return;
                        }
                        try {
                            NativeMarriageCompatibility.Report result = NativeMarriageCompatibility.fromHoroscopeResults(
                                    brideTask.join(), groomTask.join());
                            marriageStatus.setText("திருமணப் பொருத்தம் கணக்கீடு முடிந்தது. / Marriage calculation complete.");
                            showMarriageCompatibilityResult(result, marriageResultHost,
                                    advancedMarriageMode || predictionMarriageMode);
                        } catch (Exception failure) {
                            marriageStatus.setText("பொருத்தம் கணக்கிடப்படவில்லை. / Matching was not calculated.");
                            showMarriageError(marriageResultHost, rootMessage(failure));
                        }
                    }));
        } catch (Exception error) {
            marriageCalculateButton.setEnabled(true);
            marriageStatus.setText("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும். / Check both birth details.");
            showMarriageError(marriageResultHost, rootMessage(error));
        }
    }

    private JSONObject marriageBirthInput(MarriageBirthPerson person, String gender) throws Exception {
        if (person == null || person.selectedPlace == null) {
            throw new IllegalArgumentException("Bride and Groom: search and select each birthplace.");
        }
        JSONObject place = person.selectedPlace;
        JSONObject input = NativeInputParser.createInput(
                person.birthDate.getText().toString(),
                person.birthTime.getText().toString(),
                String.valueOf(place.optDouble("latitude")),
                String.valueOf(place.optDouble("longitude")),
                place.optString("timezone"),
                calculationDataLanguage(),
                person.nativeName.getText().toString());
        input.put("gender", gender);
        Date now = new Date();
        input.put("dailyDate", new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now));
        input.put("dailyTime", new SimpleDateFormat("HH:mm:ss", Locale.US).format(now));
        return input;
    }

    private void showMarriageCompatibilityResult(NativeMarriageCompatibility.Report result,
                                                   LinearLayout host, boolean advancedNotice) {
        host.removeAllViews();
        LinearLayout card = NativeUi.addSectionCard(host, this,
                "திருமணப் பொருத்தக் கணக்கீடு / Marriage Compatibility Calculation");
        TextView names = text(
                "பெண்: " + result.brideRasi(false) + " · " + result.brideStar(false)
                        + "\\nஆண்: " + result.groomRasi(false) + " · " + result.groomStar(false)
                        + "\\n\\nபத்து பொருத்தங்கள்: " + result.score + " / 10",
                14, true);
        NativeUi.styleOutput(names);
        card.addView(names, params());

        TableLayout table = new TableLayout(this);
        TableRow header = new TableRow(this);
        header.addView(NativeUi.tableCell(this, "பொருத்தம் / Porutham", true));
        header.addView(NativeUi.tableCell(this, "முடிவு / Result", true));
        header.addView(NativeUi.tableCell(this, "ஆதாரம் / Evidence", true));
        table.addView(header);
        for (NativeMarriageCompatibility.PoruthamRow item : result.rows) {
            TableRow row = new TableRow(this);
            row.addView(NativeUi.tableCell(this, item.label(false) + " / " + item.label(true), false));
            row.addView(NativeUi.tableCell(this,
                    item.matches ? "✓ பொருந்துகிறது / Match" : "✕ பொருந்தவில்லை / No match", false));
            row.addView(NativeUi.tableCell(this, item.evidence.isEmpty() ? "—" : item.evidence, false));
            table.addView(row);
        }
        HorizontalScrollView tableScroll = new HorizontalScrollView(this);
        tableScroll.setHorizontalScrollBarEnabled(true);
        tableScroll.addView(table);
        card.addView(tableScroll, params());

        TextView nadi = text((result.nadiMatches
                ? "நாடி: பொருந்துகிறது / Nadi: Match"
                : "நாடி: பொருந்தவில்லை / Nadi: No match")
                + " · " + result.nadiEvidence, 14, true);
        NativeUi.styleStatus(nadi);
        card.addView(nadi, params());
        if (result.criticalNotes.length > 0) {
            TextView notes = text("கவனிக்க வேண்டியவை / Points requiring review:\\n"
                    + android.text.TextUtils.join(", ", Arrays.asList(result.criticalNotes)), 13, false);
            NativeUi.styleStatus(notes);
            card.addView(notes, params());
        }
        if (advancedNotice) {
            TextView limitation = text(
                    "குறிப்பு: இப்போது Native கணக்கீட்டில் 10 நட்சத்திரப் பொருத்தங்கள் மற்றும் நாடி மட்டும் இணைக்கப்பட்டுள்ளன. முழு Advanced Marriage Compatibility / 43-பிரிவு Predictions கணக்கீடு தனியாக இன்னும் இணைக்கப்படவில்லை.\\n"
                            + "Note: The native calculation currently provides the ten Nakshatra Porutham checks and Nadi. The full Advanced Marriage Compatibility and 43-domain prediction calculations are not yet connected.",
                    12, false);
            NativeUi.styleStatus(limitation);
            card.addView(limitation, params());
        }
    }

    private void showMarriageError(LinearLayout host, String message) {
        host.removeAllViews();
        TextView error = text(message == null ? "Calculation failed." : message, 13, false);
        NativeUi.styleStatus(error);
        host.addView(error, params());
    }

    private EditText fieldFor(LinearLayout parent, String label, String initial) {
        TextView caption = text(label, 13, true);
        NativeUi.styleLabel(caption);
        parent.addView(caption);
        EditText input = new EditText(this);
        NativeUi.styleField(input);
        input.setText(initial);
        parent.addView(input, params());
        return input;
    }

    private void navigateTo(int target) {
        navigationStack.push(currentScreen);
        displayScreen(target);
    }

    private void displayScreen(int screen) {
        View target;
        switch (screen) {
            case SCREEN_HOME: target = homeScreen; break;
            case SCREEN_HOROSCOPE: target = horoscopeFormScreen; break;
            case SCREEN_MARRIAGE_METHODS: target = marriageMethodScreen; break;
            case SCREEN_MARRIAGE_RASI: target = marriageRasiScreen; break;
            case SCREEN_MARRIAGE_BIRTH: target = marriageBirthScreen; break;
            default: target = homeScreen; screen = SCREEN_HOME; break;
        }
        if (target == null) return;
        currentScreen = screen;
        setContentView(target);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (!navigationStack.isEmpty()) {
            displayScreen(navigationStack.pop());
            return;
        }
        super.onBackPressed();
    }

    private void calculate() {
        if (runtime == null) return;
        if (latitude.getText().toString().trim().isEmpty()
                || longitude.getText().toString().trim().isEmpty()
                || timezone.getText().toString().trim().isEmpty()) {
            status.setText("ஜாதகம் கணக்கிடுவதற்கு முன் பிறந்த இடத்தைத் தேர்வு செய்யவும்.");
            return;
        }
        calculate.setEnabled(false);
        lastInput = null;
        lastResult = null;
        lastGochara = null;
        if (resultHost != null) resultHost.removeAllViews();
        showReportActions();
        output.setVisibility(View.GONE);
        status.setText(englishResult ? "Calculating the complete horoscope…" : "முழுமையான ஜாதகக் கணக்கீடு நடைபெறுகிறது…");
        try {
            JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                    time.getText().toString(), latitude.getText().toString(),
                    longitude.getText().toString(), timezone.getText().toString(), calculationDataLanguage(),
                    name.getText().toString());
            input.put("gender", selectedGender);
            // Transit chart uses the device's present date/time; birth data is unchanged.
            Date now = new Date();
            input.put("dailyDate", new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now));
            input.put("dailyTime", new SimpleDateFormat("HH:mm:ss", Locale.US).format(now));
            final JSONObject inputSnapshot = new JSONObject(input.toString());
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                if (error != null) {
                    calculate.setEnabled(true);
                    status.setText(englishResult ? "Calculation failed" : "கணக்கீடு தோல்வியடைந்தது");
                    output.setVisibility(android.view.View.VISIBLE);
                    output.setText(rootMessage(error));
                    return;
                }
                lastInput = inputSnapshot;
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
        showReportActions();
        renderReport();
    }

    private void renderReport() {
        if (lastResult == null || report == null) return;
        output.setVisibility(android.view.View.GONE);
        report.setReportTier(selectedHoroscopeTier);
        report.render(lastResult, lastGochara, englishResult, chartStyle, selectedPlace, name.getText().toString());
    }

    private void showReportActions() {
        boolean available = lastResult != null && lastInput != null;
        if (reportActions != null) reportActions.setVisibility(available ? View.VISIBLE : View.GONE);
        if (saveReportButton != null) {
            saveReportButton.setEnabled(available);
            saveReportButton.setAlpha(available ? 1f : 0.55f);
        }
        if (downloadPdfButton != null) downloadPdfButton.setEnabled(available);
    }

    private File savedHoroscopeDirectory() {
        return new File(getFilesDir(), "saved-horoscopes");
    }

    private JSONObject readSavedHoroscope(File file) throws IOException, org.json.JSONException {
        StringBuilder raw = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) raw.append(line);
        }
        return new JSONObject(raw.toString());
    }

    private void renderSavedHoroscopes() {
        if (savedReportsHost == null) return;
        savedReportsHost.removeAllViews();
        File directory = savedHoroscopeDirectory();
        File[] files = directory.listFiles(file ->
                file.isFile() && file.getName().endsWith(".json"));
        if (files == null || files.length == 0) {
            TextView empty = text("இன்னும் ஜாதகம் சேமிக்கப்படவில்லை. கணக்கீட்டிற்குப் பிறகு சேமிக்கக்கலாம்.",
                    13, false);
            NativeUi.styleStatus(empty);
            savedReportsHost.addView(empty, params());
            return;
        }
        Arrays.sort(files, (left, right) -> Long.compare(right.lastModified(), left.lastModified()));
        int shown = 0;
        for (File savedFile : files) {
            try {
                JSONObject record = readSavedHoroscope(savedFile);
                String savedName = record.optString("nativeName", "").trim();
                if (savedName.isEmpty()) continue;
                String detail = record.optString("birthDateText", "") + "  •  "
                        + record.optString("birthTimeText", "") + "  •  "
                        + record.optString("place", "");
                LinearLayout row = new LinearLayout(this);
                row.setOrientation(LinearLayout.VERTICAL);
                row.setPadding(dp(12), dp(8), dp(12), dp(8));
                row.setBackground(NativeUi.inputBackground(this));
                row.setClickable(true);
                row.setFocusable(true);
                TextView title = text(savedName, 16, true);
                title.setTextColor(NativeUi.INK);
                TextView subtitle = text(detail, 12, false);
                subtitle.setTextColor(NativeUi.MUTED);
                LinearLayout titleRow = new LinearLayout(this);
                titleRow.setOrientation(LinearLayout.HORIZONTAL);
                titleRow.setGravity(android.view.Gravity.CENTER_VERTICAL);
                titleRow.addView(title, new LinearLayout.LayoutParams(
                        0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                Button deleteButton = new Button(this);
                deleteButton.setText("நீக்கு\nDelete");
                NativeUi.styleButton(deleteButton);
                deleteButton.setTextSize(10);
                deleteButton.setMaxLines(2);
                deleteButton.setGravity(android.view.Gravity.CENTER);
                deleteButton.setMinHeight(dp(38));
                deleteButton.setPadding(dp(3), dp(2), dp(3), dp(2));
                deleteButton.setContentDescription("Delete saved Horoscope " + savedName);
                titleRow.addView(deleteButton, new LinearLayout.LayoutParams(dp(78), dp(42)));
                row.addView(titleRow, params());
                row.addView(subtitle, params());
                row.setContentDescription(savedName + ", " + detail + ". Tap to open.");
                row.setOnClickListener(view -> openSavedHoroscope(savedFile));
                deleteButton.setOnClickListener(view -> confirmDeleteSavedHoroscope(savedFile, savedName));
                LinearLayout.LayoutParams rowParams = params();
                rowParams.bottomMargin = dp(6);
                savedReportsHost.addView(row, rowParams);
                shown++;
            } catch (Exception ignored) {
                // A damaged individual file must not prevent other saved charts opening.
            }
        }
        if (shown == 0) {
            TextView empty = text("சேமித்த ஜாதகங்களைத் திறக்க முடியவில்லை.", 13, false);
            NativeUi.styleStatus(empty);
            savedReportsHost.addView(empty, params());
        }
    }

    private void confirmDeleteSavedHoroscope(File savedFile, String savedName) {
        new android.app.AlertDialog.Builder(this)
                .setTitle("சேமித்த ஜாதகத்தை நீக்கவா? / Delete saved Horoscope?")
                .setMessage(savedName + " — இந்தச் சேமித்த ஜாதகத்தை நிரந்தரமாக நீக்க வேண்டுமா?")
                .setNegativeButton("Cancel", (dialog, which) -> dialog.dismiss())
                .setPositiveButton("நீக்கு / Delete", (dialog, which) ->
                        deleteSavedHoroscope(savedFile, savedName))
                .show();
    }

    private void deleteSavedHoroscope(File savedFile, String savedName) {
        try {
            File directory = savedHoroscopeDirectory().getCanonicalFile();
            File target = savedFile.getCanonicalFile();
            if (!target.isFile() || !target.getName().endsWith(".json")
                    || !directory.equals(target.getParentFile())) {
                throw new IOException("Saved Horoscope file is invalid.");
            }
            if (!target.delete()) throw new IOException("Saved Horoscope could not be deleted.");
            renderSavedHoroscopes();
            Toast.makeText(this, savedName + " — ஜாதகம் நீக்கப்பட்டது.", Toast.LENGTH_LONG).show();
        } catch (Exception error) {
            Toast.makeText(this, "ஜாதகத்தை நீக்க முடியவில்லை: " + rootMessage(error),
                    Toast.LENGTH_LONG).show();
        }
    }

    private void saveCurrentHoroscope() {
        if (lastResult == null || lastInput == null) {
            Toast.makeText(this, "முதலில் ஜாதகக் கணக்கீட்டை முடிக்கவும்.", Toast.LENGTH_LONG).show();
            return;
        }
        String nativeName = name.getText().toString().trim();
        if (nativeName.isEmpty()) {
            name.setError("ஜாதகர் பெயரை உள்ளிடவும் / Enter native name");
            name.requestFocus();
            return;
        }
        String birthPlace = selectedPlace == null || selectedPlace.trim().isEmpty()
                ? locationSearch.getText().toString().trim() : selectedPlace.trim();
        try {
            File directory = savedHoroscopeDirectory();
            if (!directory.exists() && !directory.mkdirs()) {
                throw new IOException("Saved Horoscope folder could not be created.");
            }
            JSONObject record = new JSONObject();
            record.put("schemaVersion", 1);
            record.put("id", UUID.randomUUID().toString());
            record.put("nativeName", nativeName);
            record.put("birthDateText", date.getText().toString().trim());
            record.put("birthTimeText", time.getText().toString().trim());
            record.put("place", birthPlace);
            record.put("latitude", latitude.getText().toString().trim());
            record.put("longitude", longitude.getText().toString().trim());
            record.put("timezone", timezone.getText().toString().trim());
            record.put("gender", selectedGender);
            record.put("chartStyle", chartStyle.name());
            record.put("horoscopeTier", selectedHoroscopeTier);
            record.put("englishResult", englishResult);
            record.put("savedAt", System.currentTimeMillis());
            record.put("input", new JSONObject(lastInput.toString()));
            record.put("result", new JSONObject(lastResult.toString()));
            record.put("gochara", lastGochara == null
                    ? JSONObject.NULL : new JSONObject(lastGochara.toString()));

            String id = record.optString("id");
            File temporary = new File(directory, id + ".tmp");
            File destination = new File(directory, id + ".json");
            try (FileOutputStream outputStream = new FileOutputStream(temporary)) {
                outputStream.write(record.toString().getBytes(StandardCharsets.UTF_8));
                outputStream.getFD().sync();
            }
            if (!temporary.renameTo(destination)) {
                temporary.delete();
                throw new IOException("Saved Horoscope record could not be committed.");
            }
            renderSavedHoroscopes();
            Toast.makeText(this, nativeName + " — ஜாதகம் சேமிக்கப்பட்டது.", Toast.LENGTH_LONG).show();
        } catch (Exception error) {
            Toast.makeText(this, "ஜாதகத்தைச் சேமிக்க முடியவில்லை: " + rootMessage(error),
                    Toast.LENGTH_LONG).show();
        }
    }

    private void openSavedHoroscope(File savedFile) {
        try {
            JSONObject record = readSavedHoroscope(savedFile);
            JSONObject savedResult = record.optJSONObject("result");
            JSONObject savedInput = record.optJSONObject("input");
            if (savedResult == null || savedInput == null || savedResult.optJSONObject("chart") == null) {
                throw new IOException("Saved Horoscope data is incomplete.");
            }
            lastResult = new JSONObject(savedResult.toString());
            lastInput = new JSONObject(savedInput.toString());
            JSONObject gochara = record.optJSONObject("gochara");
            lastGochara = gochara == null ? null : new JSONObject(gochara.toString());

            name.setText(record.optString("nativeName", ""));
            date.setText(record.optString("birthDateText", ""));
            time.setText(record.optString("birthTimeText", ""));
            suppressLocationWatcher = true;
            locationSearch.setText(record.optString("place", ""));
            suppressLocationWatcher = false;
            selectedPlace = record.optString("place", "");
            latitude.setText(record.optString("latitude", ""));
            longitude.setText(record.optString("longitude", ""));
            timezone.setText(record.optString("timezone", ""));
            selectedGender = record.optString("gender", "");
            selectedHoroscopeTier = Math.max(0, Math.min(2, record.optInt("horoscopeTier", 0)));
            try {
                chartStyle = HoroscopeChartView.Style.valueOf(
                        record.optString("chartStyle", HoroscopeChartView.Style.SOUTH.name()));
            } catch (IllegalArgumentException ignored) {
                chartStyle = HoroscopeChartView.Style.SOUTH;
            }
            englishResult = record.optBoolean("englishResult", false);
            refreshChoices();
            output.setVisibility(View.GONE);
            showReportActions();
            status.setText(englishResult
                    ? "Saved Horoscope opened • Native report"
                    : "சேமித்த ஜாதகம் திறக்கப்பட்டது • Native report");
            renderReport();
            if (rootScroll != null) {
                rootScroll.post(() -> rootScroll.smoothScrollTo(0,
                        Math.max(0, reportActions.getTop() - dp(12))));
            }
        } catch (Exception error) {
            Toast.makeText(this, "சேமித்த ஜாதகத்தைத் திறக்க முடியவில்லை: " + rootMessage(error),
                    Toast.LENGTH_LONG).show();
        }
    }

    private String horoscopePdfFilename() {
        String value = name == null ? "" : name.getText().toString().trim();
        if (value.isEmpty()) value = "SMV-Horoscope";
        value = value.replaceAll("[^\\p{L}\\p{N}._-]+", "_");
        value = value.replaceAll("^_+|_+$", "");
        if (value.isEmpty()) value = "SMV-Horoscope";
        return value + "-Horoscope.pdf";
    }

    private void requestHoroscopePdfDownload() {
        if (lastResult == null || resultHost == null || resultHost.getChildCount() == 0) {
            Toast.makeText(this, "முதலில் ஒரு ஜாதகத்தை உருவாக்கவும் அல்லது சேமித்த ஜாதகத்தைத் திறக்கவும்.",
                    Toast.LENGTH_LONG).show();
            return;
        }
        Intent createPdf = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        createPdf.addCategory(Intent.CATEGORY_OPENABLE);
        createPdf.setType("application/pdf");
        createPdf.putExtra(Intent.EXTRA_TITLE, horoscopePdfFilename());
        try {
            startActivityForResult(createPdf, REQUEST_CREATE_HOROSCOPE_PDF);
        } catch (Exception error) {
            Toast.makeText(this, "PDF சேமிப்பு இடத்தைத் திறக்க முடியவில்லை: " + rootMessage(error),
                    Toast.LENGTH_LONG).show();
        }
    }

    private LinearLayout createCompletePdfReportView(int sourceWidth) throws IOException {
        LinearLayout exportHost = new LinearLayout(this);
        exportHost.setOrientation(LinearLayout.VERTICAL);
        exportHost.setBackgroundColor(Color.parseColor("#FFF6E3"));
        HoroscopeReport exportReport = new HoroscopeReport(this, exportHost);
        exportReport.setReportTier(selectedHoroscopeTier);
        // Export mode opens every Mahadasha, Bhukti and Antaram level.
        exportReport.render(lastResult, lastGochara, englishResult, chartStyle,
                selectedPlace, name.getText().toString(), true, true);
        exportHost.measure(
                View.MeasureSpec.makeMeasureSpec(sourceWidth, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
        int measuredHeight = exportHost.getMeasuredHeight();
        if (measuredHeight <= 0) throw new IOException("Horoscope report content could not be measured.");
        exportHost.layout(0, 0, sourceWidth, measuredHeight);
        return exportHost;
    }

    /** Collect safe boundaries without permitting a break through a horizontal row of cells. */
    private void collectPdfSafeBoundaries(View view, int absoluteTop, TreeSet<Integer> boundaries) {
        collectPdfSafeBoundaries(view, absoluteTop, boundaries, false);
    }

    private void collectPdfSafeBoundaries(View view, int absoluteTop,
                                          TreeSet<Integer> boundaries, boolean insideHorizontalRow) {
        if (!(view instanceof ViewGroup)) return;
        ViewGroup group = (ViewGroup) view;
        boolean horizontal = view instanceof LinearLayout
                && ((LinearLayout) view).getOrientation() == LinearLayout.HORIZONTAL;
        for (int i = 0; i < group.getChildCount(); i++) {
            View child = group.getChildAt(i);
            int childTop = absoluteTop + child.getTop();
            if (child instanceof ViewGroup) {
                collectPdfSafeBoundaries(child, childTop, boundaries,
                        insideHorizontalRow || horizontal);
                // Do not page-break after a standalone heading TextView or decorative line.
                // Only complete child containers (tables, grid rows and sections) are safe.
                if (!insideHorizontalRow && !horizontal) {
                    int childBottom = childTop + child.getHeight();
                    if (childBottom > 0) boundaries.add(childBottom);
                }
            }
        }
        // A horizontal row is one indivisible block: break only after all of its cells finish.
        int bottom = absoluteTop + view.getHeight();
        if (!insideHorizontalRow && bottom > 0) boundaries.add(bottom);
    }

    /**
     * Pack the report into A4 slices at real layout boundaries. A page ends after a complete
     * table row, grid row or section whenever possible, never halfway through a row or heading.
     */
    private List<int[]> buildPdfPageSlices(View report, int sourceHeight, float sourcePageHeight) throws IOException {
        TreeSet<Integer> boundaries = new TreeSet<>();
        boundaries.add(0);
        boundaries.add(sourceHeight);
        collectPdfSafeBoundaries(report, 0, boundaries);

        List<int[]> slices = new ArrayList<>();
        int sourceTop = 0;
        while (sourceTop < sourceHeight) {
            int maxBottom = (int) Math.min(sourceHeight,
                    Math.floor(sourceTop + sourcePageHeight));
            Integer sourceBottom = boundaries.floor(maxBottom);
            if (sourceBottom == null || sourceBottom <= sourceTop) {
                sourceBottom = boundaries.higher(sourceTop);
            }
            if (sourceBottom == null || sourceBottom <= sourceTop || sourceBottom > sourceHeight) {
                sourceBottom = Math.min(sourceHeight, Math.max(sourceTop + 1, maxBottom));
            }
            if (sourceBottom <= sourceTop) {
                throw new IOException("PDF page layout could not advance past source pixel " + sourceTop + ".");
            }
            slices.add(new int[]{sourceTop, sourceBottom});
            sourceTop = sourceBottom;
            if (slices.size() > MAX_NATIVE_PDF_PAGES) break;
        }
        return slices;
    }

    private void writeNativeHoroscopePdf(File outputFile) throws IOException {
        int sourceWidth = page == null ? 0
                : page.getWidth() - page.getPaddingLeft() - page.getPaddingRight();
        if (sourceWidth <= 0 && rootScroll != null) {
            sourceWidth = rootScroll.getWidth() - rootScroll.getPaddingLeft() - rootScroll.getPaddingRight();
        }
        if (sourceWidth <= 0) sourceWidth = getResources().getDisplayMetrics().widthPixels - dp(36);
        if (sourceWidth <= 0) throw new IOException("Horoscope report width is unavailable.");

        // Use a dedicated off-screen report so PDF layout never re-measures the visible screen.
        LinearLayout exportHost = createCompletePdfReportView(sourceWidth);
        int sourceHeight = exportHost.getMeasuredHeight();

        float contentWidth = PDF_PAGE_WIDTH - (PDF_MARGIN * 2f);
        float contentHeight = PDF_PAGE_HEIGHT - (PDF_MARGIN * 2f);
        float scale = contentWidth / sourceWidth;
        float sourcePageHeight = contentHeight / scale;
        List<int[]> pageSlices = buildPdfPageSlices(exportHost, sourceHeight, sourcePageHeight);
        int pageCount = pageSlices.size();
        if (pageCount < 1 || pageCount > MAX_NATIVE_PDF_PAGES) {
            throw new IOException("Horoscope PDF contains " + pageCount
                    + " pages. The safety limit is " + MAX_NATIVE_PDF_PAGES + " pages.");
        }

        PdfDocument document = new PdfDocument();
        Paint footer = new Paint(Paint.ANTI_ALIAS_FLAG);
        footer.setColor(Color.DKGRAY);
        footer.setTextSize(9f);
        try {
            for (int index = 0; index < pageCount; index++) {
                PdfDocument.PageInfo info = new PdfDocument.PageInfo.Builder(
                        PDF_PAGE_WIDTH, PDF_PAGE_HEIGHT, index + 1).create();
                PdfDocument.Page pdfPage = document.startPage(info);
                try {
                    // Draw the native View tree directly onto Android's PDF canvas.
                    // Text, table borders, horoscope-chart lines and labels stay vector-based
                    // and remain sharp when zoomed; no page-sized bitmap is embedded.
                    Canvas pdfCanvas = pdfPage.getCanvas();
                    pdfCanvas.drawColor(Color.WHITE);
                    int sourceTop = pageSlices.get(index)[0];
                    int sourceBottom = pageSlices.get(index)[1];
                    float sliceHeight = sourceBottom - sourceTop;
                    int canvasSave = pdfCanvas.save();
                    pdfCanvas.translate(PDF_MARGIN, PDF_MARGIN);
                    pdfCanvas.scale(scale, scale);
                    // Keep the page window fixed, then translate the selected report slice into it.
                    pdfCanvas.clipRect(0f, 0f, sourceWidth, sliceHeight);
                    pdfCanvas.translate(0f, -sourceTop);
                    exportHost.draw(pdfCanvas);
                    pdfCanvas.restoreToCount(canvasSave);

                    pdfCanvas.drawText("SMV HOROSCOPE  •  " + (index + 1) + " / " + pageCount,
                            PDF_MARGIN, PDF_PAGE_HEIGHT - 14f, footer);
                } finally {
                    document.finishPage(pdfPage);
                }
            }
            try (FileOutputStream outputStream = new FileOutputStream(outputFile)) {
                document.writeTo(outputStream);
                outputStream.getFD().sync();
            }
            if (!outputFile.isFile() || outputFile.length() < 1024) {
                throw new IOException("The generated Horoscope PDF is unexpectedly small.");
            }
            byte[] pdfSignature = new byte[5];
            try (InputStream verificationStream = new FileInputStream(outputFile)) {
                if (verificationStream.read(pdfSignature) != pdfSignature.length
                        || !"%PDF-".equals(new String(pdfSignature, StandardCharsets.US_ASCII))) {
                    throw new IOException("The generated file does not have a valid PDF signature.");
                }
            }
        } finally {
            document.close();
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQUEST_CREATE_HOROSCOPE_PDF || resultCode != RESULT_OK
                || data == null || data.getData() == null) return;
        Uri destination = data.getData();
        File temporaryPdf = new File(getCacheDir(),
                "smv-horoscope-" + UUID.randomUUID() + ".pdf");
        try {
            writeNativeHoroscopePdf(temporaryPdf);
            OutputStream destinationStream = getContentResolver().openOutputStream(destination, "w");
            if (destinationStream == null) throw new IOException("PDF destination is not writable.");
            try (InputStream source = new FileInputStream(temporaryPdf);
                 OutputStream outputStream = destinationStream) {
                byte[] buffer = new byte[8192];
                int count;
                while ((count = source.read(buffer)) != -1) outputStream.write(buffer, 0, count);
                outputStream.flush();
            }
            temporaryPdf.delete();
            Toast.makeText(this, "PDF சேமிக்கப்பட்டது / PDF downloaded successfully.",
                    Toast.LENGTH_LONG).show();
        } catch (Exception error) {
            temporaryPdf.delete();
            Toast.makeText(this, "PDF உருவாக்க முடியவில்லை: " + rootMessage(error),
                    Toast.LENGTH_LONG).show();
        }
    }

    /**
     * Store calculation output in one canonical language. HoroscopeReport
     * translates the stored result on every render without recalculation.
     */
    private String calculationDataLanguage() { return "ta"; }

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

    private void setGender(String gender) {
        selectedGender = gender;
        refreshChoices();
    }

    private void refreshChoices() {
        NativeUi.styleChoice(languageTamil, !englishResult);
        NativeUi.styleChoice(languageEnglish, englishResult);
        NativeUi.styleChoice(styleSouth, chartStyle == HoroscopeChartView.Style.SOUTH);
        NativeUi.styleChoice(styleNorth, chartStyle == HoroscopeChartView.Style.NORTH);
        NativeUi.styleChoice(styleEast, chartStyle == HoroscopeChartView.Style.EAST);
        NativeUi.styleChoice(genderMale, "M".equals(selectedGender));
        NativeUi.styleChoice(genderFemale, "F".equals(selectedGender));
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
                if (pendingLocationSearch != null) locationHandler.removeCallbacks(pendingLocationSearch);
                if (pendingOnlineLocationSearch != null) locationHandler.removeCallbacks(pendingOnlineLocationSearch);
                cancelPendingLocationSearches();
                offlineLocationResults.clear();
                onlineLocationResults.clear();
                offlineLocationError = null;
                offlineSearchComplete = false;
                locationResults.removeAllViews();
                locationResultsScroll.setVisibility(android.view.View.GONE);
                if (query.length() < 2) {
                    locationStatus.setText("குறைந்தது இரண்டு எழுத்துகள் உள்ளிடவும்.");
                    return;
                }
                locationStatus.setText("Offline இடங்களில் உடனடியாகத் தேடுகிறது…");
                // The indexed offline place database answers from the second character.
                pendingLocationSearch = () -> {
                    pendingLocationSearch = null;
                    searchOfflineBirthLocations(query, generation);
                };
                locationHandler.post(pendingLocationSearch);
                // Online worldwide results are an optional, debounced fallback.
                pendingOnlineLocationSearch = () -> {
                    pendingOnlineLocationSearch = null;
                    searchOnlineBirthLocation(query, generation);
                };
                locationHandler.postDelayed(pendingOnlineLocationSearch, 240L);
            }
        });
    }

    /**
     * Cancel queued offline work. A search that is already running is never
     * interrupted; it only takes a few milliseconds and the newest query follows it.
     */
    private void cancelPendingLocationSearches() {
        if (offlineSearchTask != null) {
            offlineSearchTask.cancel(false);
            offlineSearchTask = null;
        }
        if (onlineLocationSearchTask != null) {
            onlineLocationSearchTask.cancel(true);
            onlineLocationSearchTask = null;
        }
        HttpURLConnection onlineConnection = activeOnlineLocationConnection;
        activeOnlineLocationConnection = null;
        if (onlineConnection != null) onlineConnection.disconnect();
    }

    private void searchOfflineBirthLocations(String query, long generation) {
        offlineSearchTask = locationWorker.submit(() -> {
            // A newer keystroke already replaced this query; skip the work entirely.
            if (generation != locationSearchGeneration) return;
            List<JSONObject> rows;
            String failure = null;
            try {
                rows = NativeOfflinePlaceSearch.search(getApplicationContext(), query, 70);
            } catch (Exception error) {
                rows = new ArrayList<>();
                failure = error.getClass().getSimpleName() + ": " +
                        (error.getMessage() == null ? "Offline place data could not be opened." : error.getMessage());
            }
            List<JSONObject> result = rows;
            String errorText = failure;
            runOnUiThread(() -> updateBirthLocationSuggestions(query, generation, true, result, errorText));
        });
    }

    private void searchOnlineBirthLocation(String query, long generation) {
        onlineLocationSearchTask = locationOnlineWorker.submit(() -> {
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

        if (offline) {
            offlineLocationResults.clear();
            if (rows != null) offlineLocationResults.addAll(rows);
            offlineLocationError = offlineError;
            offlineSearchComplete = true;
        } else {
            onlineLocationResults.clear();
            if (rows != null) onlineLocationResults.addAll(rows);
        }
        renderBirthLocationSuggestions(query, generation);
    }

    private void renderBirthLocationSuggestions(String query, long generation) {
        if (generation != locationSearchGeneration
                || !locationSearch.getText().toString().trim().equals(query)) return;

        // The place database returns India and worldwide places already ranked
        // (best name match first, then population), so keep its order as is.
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
            if (!offlineSearchComplete) {
                locationStatus.setText("Offline இடத் தரவு தேடப்படுகிறது…");
                return;
            }
            if (offlineLocationError != null) {
                locationStatus.setText("Offline இடத் தரவைத் திறக்க முடியவில்லை: " + offlineLocationError);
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
        if (pendingOnlineLocationSearch != null) locationHandler.removeCallbacks(pendingOnlineLocationSearch);
        cancelPendingLocationSearches();
        suppressLocationWatcher = true;
        locationSearch.setText(place.optString("place", ""));
        suppressLocationWatcher = false;
        offlineLocationResults.clear();
        onlineLocationResults.clear();
        offlineLocationError = null;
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
        // network provider can therefore never block the next offline keystroke.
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
        updateUtcTimeDisplay();
    }

    private void scheduleUtcTimeDisplayUpdate() {
        if (pendingUtcDisplayUpdate != null) {
            locationHandler.removeCallbacks(pendingUtcDisplayUpdate);
        }
        pendingUtcDisplayUpdate = this::updateUtcTimeDisplay;
        locationHandler.postDelayed(pendingUtcDisplayUpdate, 350);
    }

    private void updateUtcTimeDisplay() {
        if (runtime == null || timezone == null || timezone.getText().toString().trim().isEmpty()
                || date == null || time == null || utcStatus == null) return;
        final long generation = ++utcDisplayGeneration;
        final String dateValue = date.getText().toString();
        final String timeValue = time.getText().toString();
        final String zoneValue = timezone.getText().toString().trim();
        try {
            JSONObject input = NativeInputParser.createInput(dateValue, timeValue,
                    latitude.getText().toString(), longitude.getText().toString(),
                    zoneValue, calculationDataLanguage(), name.getText().toString());
            runtime.resolveBirthTime(input).whenComplete((resolved, error) -> runOnUiThread(() -> {
                if (generation != utcDisplayGeneration || error != null
                        || !dateValue.equals(date.getText().toString())
                        || !timeValue.equals(time.getText().toString())
                        || !zoneValue.equals(timezone.getText().toString().trim())) return;
                renderUtcTimeDisplay(resolved);
            }));
        } catch (Exception ignored) {
            // Keep the last valid UTC display while the user is editing a date or time.
        }
    }

    private void renderUtcTimeDisplay(JSONObject utc) {
        if (utcStatus == null || utc == null) return;
        utcStatus.setText("பிறந்த இட Timezone: " + utc.optString("timezone") +
                "\nUTC Offset: " + utc.optString("utcOffsetLabel") +
                "\nUTC Date & Time: " + utc.optString("utcDateTime"));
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
        heading(value, NativeUi.INK, 17);
    }

    private void heading(String value, int textColor, int textSize) {
        TextView label = text(value, textSize, true);
        NativeUi.styleLabel(label);
        label.setTextSize(textSize);
        label.setTextColor(textColor);
        NativeUi.addGap(page, this, 8);
        page.addView(label);
    }

    @Override protected void onDestroy() {
        locationHandler.removeCallbacksAndMessages(null);
        utcDisplayGeneration++;
        pendingUtcDisplayUpdate = null;
        pendingLocationSearch = null;
        pendingOnlineLocationSearch = null;
        cancelPendingLocationSearches();
        locationWorker.shutdownNow();
        locationOnlineWorker.shutdownNow();
        locationTimezoneWorker.shutdownNow();
        if (runtime != null) runtime.close();
        super.onDestroy();
    }
}
