package in.smvastroservices.calendar;

import android.app.Activity;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.View;
import android.view.WindowInsets;
import android.graphics.Insets;
import android.text.InputType;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.widget.HorizontalScrollView;
import android.view.Gravity;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import in.smvastroservices.nativeengine.NativeInputParser;
import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Date;
import java.util.GregorianCalendar;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/**
 * SMV CALENDAR — standalone native Android app.
 * Shows every SMV CALENDAR website result section (month calendar, festivals, Panchang,
 * day timings, Lagna times, activities, Muhurtham selection, Chandrashtama, Tara Bala,
 * Pancha Pakshi, Hora, transit chart, Saturn transit, planetary periods and Rasi Palan)
 * with native views. Results come from the bundled offline Calendar engine
 * (operations "report", "monthGrid", "muhurthamCatalog", "muhurthamSelect", "rasiPalan").
 */
public final class NativeCalendarActivity extends Activity {
    private static final String[] RASI_EN = {"Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio",
            "Sagittarius", "Capricorn", "Aquarius", "Pisces"};
    private static final String[] RASI_TA = {"மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி", "துலாம்", "விருச்சிகம்",
            "தனுசு", "மகரம்", "கும்பம்", "மீனம்"};
    private static final String[] STAR_EN = {"Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya",
            "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
            "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"};
    private static final String[] STAR_TA = {"அசுவினி", "பரணி", "கார்த்திகை", "ரோகிணி", "மிருகசீரிடம்", "திருவாதிரை", "புனர்பூசம்", "பூசம்",
            "ஆயில்யம்", "மகம்", "பூரம்", "உத்திரம்", "ஹஸ்தம்", "சித்திரை", "சுவாதி", "விசாகம்", "அனுஷம்", "கேட்டை",
            "மூலம்", "பூராடம்", "உத்திராடம்", "திருவோணம்", "அவிட்டம்", "சதயம்", "பூரட்டாதி", "உத்திரட்டாதி", "ரேவதி"};
    private static final String[] PALAN_PERIODS = {"daily", "weekly", "monthlyTamil", "monthlyEnglish", "tamilNewYear", "englishNewYear", "ingress"};

    private static final String DEFAULT_TIMEZONE = "Asia/Kolkata";
    private static final String LOCATION_BACKEND = "https://smvastroservices.astroservices.workers.dev";
    private final ExecutorService locationWorker = Executors.newSingleThreadExecutor();
    private final ExecutorService onlineLocationWorker = Executors.newSingleThreadExecutor();
    private final Handler locationHandler = new Handler(Looper.getMainLooper());
    private volatile HttpURLConnection activeLocationConnection;
    private Future<?> locationTask;
    private Future<?> offlinePlaceSearchTask, onlinePlaceSearchTask;
    private Runnable pendingPlaceSearch, pendingOnlinePlaceSearch;
    private final List<JSONObject> indiaPlaceResults = new ArrayList<>();
    private final List<JSONObject> worldwidePlaceResults = new ArrayList<>();
    private final List<JSONObject> onlinePlaceResults = new ArrayList<>();
    private String indiaPlaceSearchError = "", worldwidePlaceSearchError = "", onlinePlaceSearchError = "";
    private boolean indiaPlaceSearchComplete, worldwidePlaceSearchComplete, onlinePlaceSearchComplete;
    private int locationRequest;
    private boolean suppressPlaceWatcher, suppressLocationFields, suppressLiveInputWatcher;
    private String selectedPlace = "Perambalur";

    private SmvNativeCalculationRuntime runtime;
    private ScrollView scrollView;
    private EditText date, time, place, latitude, longitude, timezone;
    private Spinner rasiSpinner, starSpinner, padaSpinner;
    private Button calculate, languageTamil, languageEnglish, styleSouth, styleNorth, styleEast;
    private TextView status, output, janmaCaption, locationStatus;
    private LinearLayout page, monthCard, festivalHost, reportHost, locationSuggestions;
    private CalendarReportView reportView;
    private CalendarMonthView monthView;

    private boolean englishResult;
    private CalendarChartView.Style chartStyle = CalendarChartView.Style.SOUTH;
    private boolean liveMode = true, autoJanma = true, useSunrise, suppressSpinners;
    private int janmaRasi, janmaStar, janmaPada;
    private JSONObject reportModel, monthModel, catalog, muhurthamModel, palanModel;
    private final Map<String, JSONObject> monthCache = new LinkedHashMap<>();
    private String monthKey = "", selectedIso = "";
    private int reportRequest, monthRequest, muhurthamRequest, palanRequest, catalogRequest;
    private boolean destroyed;
    private boolean catalogLoading, muhurthamLoading, palanLoading;
    private String catalogError = "", muhurthamError = "", palanError = "";
    private int restoredScrollY = -1;
    private Runnable pendingReportRefresh;
    private TextView heroLine;
    private HorizontalScrollView navScroll;
    private LinearLayout navRow, inputsCard;
    private final List<View> navTargets = new ArrayList<>();
    private final List<TextView> navChips = new ArrayList<>();
    private int activeNav = -1;
    private View statusSpacer;
    private int topInset;
    private MonthDiskCache monthDiskCache;
    private boolean secondaryWorkStarted;

    private String muhurthamCategory = "subha", muhurthamEvent = "";
    private JSONObject profileValues = new JSONObject();
    private View muhurthamPanel;
    private int palanRasi = -1, palanPeriod, palanOffset;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        buildUi();
        if (state != null) restoreUiState(state);
        monthDiskCache = new MonthDiskCache(getApplicationContext());
        showInstantHero();
        showCachedMonth();
        status.setText("பஞ்சாங்கக் கணக்கீட்டு இயந்திரம் தொடங்குகிறது…");
        calculate.setEnabled(false);
        // The engine was already started by SmvCalendarApp; this returns the same runtime.
        SmvNativeCalculationRuntime.shared(this, SmvNativeCalculationRuntime.Engine.CALENDAR)
                .whenComplete((value, error) -> runOnUiThread(() -> {
                    if (!isActivityActive()) return; // the shared runtime stays alive for the next launch
                    if (error != null) {
                        status.setText("கணக்கீட்டு இயந்திரம் கிடைக்கவில்லை: " + rootMessage(error));
                        return;
                    }
                    runtime = value;
                    status.setText("தயார் • இணையமில்லா Swiss Ephemeris • ஆண்டுகள் 1–3599");
                    refreshCalculateEnabled();
                    // A saved live-mode session must refresh the date/time to the current moment.
                    // Explicitly selected historical dates remain untouched when liveMode is false.
                    // Catalog and place-index warm-up are started only after the first report,
                    // so they never compete with the first month grid and daily report.
                    if (state == null || liveMode) goLive(); else loadAll();
                }));
    }

    /** Runs once, after the first daily report is on screen. */
    private void startSecondaryWork() {
        if (secondaryWorkStarted) return;
        secondaryWorkStarted = true;
        loadCatalog();
        locationWorker.execute(() -> NativeOfflinePlaceSearch.warm(getApplicationContext()));
    }

    private static final String[] WEEKDAY_TA = {"ஞாயிறு", "திங்கள்", "செவ்வாய்", "புதன்", "வியாழன்", "வெள்ளி", "சனி"};
    private static final String[] MONTH_TA = {"ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்",
            "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"};
    private static final String[] WEEKDAY_EN = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"};
    private static final String[] MONTH_EN = {"January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December"};

    /** Today's date needs no engine, so the hero shows it on the very first frame. */
    private void showInstantHero() {
        if (heroLine == null) return;
        try {
            TimeZone zone = TimeZone.getTimeZone(DEFAULT_TIMEZONE);
            Calendar c = Calendar.getInstance(zone, Locale.US);
            String weekday = englishResult ? WEEKDAY_EN[c.get(Calendar.DAY_OF_WEEK) - 1]
                    : WEEKDAY_TA[c.get(Calendar.DAY_OF_WEEK) - 1];
            String month = englishResult ? MONTH_EN[c.get(Calendar.MONTH)] : MONTH_TA[c.get(Calendar.MONTH)];
            heroLine.setText(weekday + " · " + c.get(Calendar.DAY_OF_MONTH) + " "
                    + month + " " + c.get(Calendar.YEAR));
        } catch (Exception ignored) {}
    }

    /** Draws the last stored result of the identical month request before the engine is ready. */
    private void showCachedMonth() {
        try {
            JSONObject input = baseInput();
            String selectedDate = input.optString("date");
            String key = monthCacheKey(selectedDate);
            JSONObject cached = monthDiskCache.get(key);
            if (cached == null) return;
            monthModel = cached;
            monthKey = selectedDate.substring(0, 7) + "|" + latitude.getText() + "|" + longitude.getText() + "|" + timezone.getText();
            monthCache.put(monthKey, cached);
            selectedIso = selectedDate;
            renderMonth();
        } catch (Exception ignored) {}
    }

    private String monthCacheKey(String selectedDate) {
        return selectedDate + "|" + latitude.getText() + "|" + longitude.getText() + "|" + timezone.getText()
                + "|" + (englishResult ? "en" : "ta");
    }

    // ------------------------------------------------------------------ layout

    private void buildUi() {
        scrollView = new ScrollView(this);
        ScrollView scroll = scrollView;
        scroll.setFillViewport(true);
        scroll.setClipToPadding(false);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(page);
        scroll.addView(page);
        heroLine = NativeUi.addHeader(page, this, "SMV CALENDAR", "");

        // Settings live in one card so language / chart style are not scattered between sections.
        LinearLayout settingsCard = NativeUi.addSectionCard(page, this, "அமைப்புகள் / Settings");
        panelCaption(settingsCard, "பலன் மொழி / Result Language");
        LinearLayout languageRow = choiceRow(settingsCard);
        languageTamil = choice(languageRow, "தமிழ்", () -> setLanguage(false));
        languageEnglish = choice(languageRow, "English", () -> setLanguage(true));
        panelCaption(settingsCard, "கோச்சாரக் கட்ட அமைப்பு / Chart Style");
        LinearLayout styleRow = choiceRow(settingsCard);
        styleEast = choice(styleRow, "கிழக்கு\nEast", () -> setStyle(CalendarChartView.Style.EAST));
        styleSouth = choice(styleRow, "தெற்கு\nSouth", () -> setStyle(CalendarChartView.Style.SOUTH));
        styleNorth = choice(styleRow, "வடக்கு\nNorth", () -> setStyle(CalendarChartView.Style.NORTH));
        refreshChoices();

        monthCard = NativeUi.addSectionCard(page, this, "");
        monthCard.setTag("நாட்காட்டி / Calendar");
        monthView = new CalendarMonthView(this);
        selectedIso = formatNow("yyyy-MM-dd", DEFAULT_TIMEZONE);
        renderMonthPlaceholder(selectedIso);

        festivalHost = new LinearLayout(this);
        festivalHost.setOrientation(LinearLayout.VERTICAL);
        page.addView(festivalHost, CalendarReportView.matchWrap());

        LinearLayout inputs = NativeUi.addSectionCard(page, this, "உள்ளீடுகள் / Inputs");
        inputsCard = inputs;
        String today = formatNow("dd/MM/yyyy", DEFAULT_TIMEZONE);
        String currentTime = formatNow("HH:mm:ss", DEFAULT_TIMEZONE);
        date = field(inputs, "தேதி / Date (DD/MM/YYYY)", today);
        time = field(inputs, "நேரம் / Time (HH:MM:SS, 24 hrs)", currentTime);
        date.setInputType(InputType.TYPE_CLASS_NUMBER);
        time.setInputType(InputType.TYPE_CLASS_DATETIME | InputType.TYPE_DATETIME_VARIATION_TIME);
        NativeInputParser.attachDateMask(date);
        NativeInputParser.attachTimeMask(time);
        place = field(inputs, "இடம் தேடல் / Search Place", "Perambalur");
        place.setHint("Type city, town or village");
        locationStatus = text("இரண்டு எழுத்துகளுக்கு மேல் உள்ளிட்டு இடத்தைத் தேடவும். இணையம் இல்லாவிட்டால் கீழே coordinates / timezone-ஐ கைமுறையாக உள்ளிடலாம்.", 11, false);
        locationStatus.setTextColor(NativeUi.MUTED);
        locationSuggestions = new LinearLayout(this);
        locationSuggestions.setOrientation(LinearLayout.VERTICAL);
        locationSuggestions.setVisibility(View.GONE);
        inputs.addView(locationSuggestions, CalendarReportView.matchWrap());
        inputs.addView(locationStatus, CalendarReportView.matchWrap());

        latitude = field(inputs, "அட்சரேகை / Latitude", "11.2342");
        longitude = field(inputs, "தீர்க்கரேகை / Longitude", "78.8808");
        latitude.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL | InputType.TYPE_NUMBER_FLAG_SIGNED);
        longitude.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL | InputType.TYPE_NUMBER_FLAG_SIGNED);
        timezone = field(inputs, "நேர மண்டலம் / Time zone (IANA)", DEFAULT_TIMEZONE);
        attachPlaceSearch();
        attachManualLocationWatchers();
        attachLiveInputWatchers();

        janmaCaption = text("ஜென்ம ராசி / நட்சத்திரம் / பாதம் — Moon Sign / Nakshatra / Pada", 13, true);
        NativeUi.styleLabel(janmaCaption);
        inputs.addView(janmaCaption);
        rasiSpinner = spinner(inputs);
        starSpinner = spinner(inputs);
        padaSpinner = spinner(inputs);
        refreshJanmaSpinners();
        rasiSpinner.setOnItemSelectedListener(listener(position -> {
            if (position == janmaRasi) return;
            janmaRasi = position; janmaPada = 0; autoJanma = false;
            List<Integer> stars = starsInRasi(janmaRasi);
            if (!stars.contains(janmaStar)) janmaStar = stars.get(0);
            refreshJanmaSpinners();
            scheduleReportRefresh();
        }));
        starSpinner.setOnItemSelectedListener(listener(position -> {
            List<Integer> stars = starsInRasi(janmaRasi);
            if (position < 0 || position >= stars.size() || stars.get(position) == janmaStar) return;
            janmaStar = stars.get(position); janmaPada = 0; autoJanma = false;
            refreshJanmaSpinners();
            scheduleReportRefresh();
        }));
        padaSpinner.setOnItemSelectedListener(listener(position -> {
            List<Integer> padas = padasInRasi(janmaStar, janmaRasi);
            int pada = position == 0 || position > padas.size() ? 0 : padas.get(position - 1);
            if (pada == janmaPada) return;
            janmaPada = pada;
            autoJanma = false;
            scheduleReportRefresh();
        }));

        calculate = new Button(this);
        calculate.setText("கணக்கிடு  •  Calculate");
        NativeUi.styleButton(calculate);
        calculate.setOnClickListener(view -> { liveMode = false; useSunrise = false; loadAll(); });
        LinearLayout.LayoutParams cp = CalendarReportView.matchWrap();
        cp.topMargin = dp(12);
        inputs.addView(calculate, cp);

        LinearLayout nowRow = new LinearLayout(this);
        nowRow.setOrientation(LinearLayout.HORIZONTAL);
        nowRow.setGravity(Gravity.CENTER);
        nowRow.setMinimumHeight(dp(60));
        nowRow.setClipChildren(false);
        nowRow.setClipToPadding(false);
        Button now = new Button(this);
        now.setText("இன்று / Today • Now");
        NativeUi.styleSmallButton(now);
        now.setMinHeight(dp(50));
        now.setMinimumHeight(dp(50));
        now.setGravity(Gravity.CENTER);
        now.setMaxLines(1);
        now.setOnClickListener(v -> goLive());
        nowRow.addView(now, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout.LayoutParams nowRowParams = CalendarReportView.matchWrap();
        nowRowParams.topMargin = dp(10);
        nowRowParams.bottomMargin = dp(8);
        inputs.addView(nowRow, nowRowParams);

        status = text("கணக்கீட்டு இயந்திரம் தயாராகிறது…", 14, false);
        NativeUi.styleStatus(status);
        NativeUi.addGap(page, this, 12);
        page.addView(status);
        output = text("", 14, false);
        NativeUi.styleOutput(output);
        output.setTextIsSelectable(true);
        output.setVisibility(View.GONE);
        page.addView(output);
        reportHost = new LinearLayout(this);
        reportHost.setOrientation(LinearLayout.VERTICAL);
        page.addView(reportHost, CalendarReportView.matchWrap());
        reportView = new CalendarReportView(this);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(android.graphics.Color.parseColor("#F6F3EA"));
        statusSpacer = new View(this);
        statusSpacer.setBackgroundColor(android.graphics.Color.parseColor("#0F4D27"));
        root.addView(statusSpacer, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        navScroll = new HorizontalScrollView(this);
        navScroll.setHorizontalScrollBarEnabled(false);
        navScroll.setBackgroundColor(NativeUi.NAV_BG);
        navScroll.setElevation(dp(3));
        navScroll.setPadding(dp(12), dp(8), dp(12), dp(8));
        navScroll.setClipToPadding(false);
        navRow = new LinearLayout(this);
        navRow.setOrientation(LinearLayout.HORIZONTAL);
        navScroll.addView(navRow);
        root.addView(navScroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        root.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        scroll.getViewTreeObserver().addOnScrollChangedListener(this::updateActiveNav);
        applyWindowInsets(root);
        setContentView(root);
        rebuildNav();
    }

    // ------------------------------------------------------------ section navigator

    private int topInPage(View view) {
        int y = 0;
        View current = view;
        while (current != null && current != page) {
            y += current.getTop();
            ViewParent parent = current.getParent();
            if (!(parent instanceof View)) break;
            current = (View) parent;
        }
        return y;
    }

    /** Rebuilds the chip bar from the section cards that currently exist (title = view tag). */
    private void rebuildNav() {
        if (navRow == null) return;
        List<View> targets = new ArrayList<>();
        List<String> titles = new ArrayList<>();
        collectNav(monthCard, targets, titles);
        if (festivalHost != null) for (int i = 0; i < festivalHost.getChildCount(); i++) collectNav(festivalHost.getChildAt(i), targets, titles);
        collectNav(inputsCard, targets, titles);
        if (reportHost != null) for (int i = 0; i < reportHost.getChildCount(); i++) collectNav(reportHost.getChildAt(i), targets, titles);
        boolean same = targets.size() == navTargets.size();
        for (int i = 0; same && i < targets.size(); i++) same = targets.get(i) == navTargets.get(i);
        if (same) return;
        navTargets.clear();
        navTargets.addAll(targets);
        navChips.clear();
        navRow.removeAllViews();
        for (int i = 0; i < targets.size(); i++) {
            final View target = targets.get(i);
            String label = titles.get(i);
            int slash = label.indexOf(" / ");
            if (slash > 0) label = englishResult ? label.substring(slash + 3) : label.substring(0, slash);
            label = label.replaceFirst("^[^\\p{L}\\p{N}]+", "").trim();
            TextView chip = NativeUi.navChip(this, label, false);
            chip.setOnClickListener(v -> scrollToSection(target));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = dp(8);
            navRow.addView(chip, lp);
            navChips.add(chip);
        }
        activeNav = -1;
        updateActiveNav();
    }

    private void collectNav(View view, List<View> targets, List<String> titles) {
        if (view == null || !(view.getTag() instanceof String)) return;
        String title = (String) view.getTag();
        if (title.isEmpty() || view.getVisibility() == View.GONE) return;
        targets.add(view);
        titles.add(title);
    }

    private void scrollToSection(View target) {
        if (scrollView == null) return;
        scrollView.smoothScrollTo(0, Math.max(0, topInPage(target) - dp(6)));
        // Lazy sections above the target grow while they are being drawn; settle once more.
        scrollView.postDelayed(() -> {
            if (isActivityActive()) scrollView.smoothScrollTo(0, Math.max(0, topInPage(target) - dp(6)));
        }, 420);
    }

    private void updateActiveNav() {
        if (scrollView == null || navTargets.isEmpty()) return;
        int probe = scrollView.getScrollY() + dp(40);
        int found = 0, bestTop = Integer.MIN_VALUE;
        for (int i = 0; i < navTargets.size(); i++) {
            int top = topInPage(navTargets.get(i));
            if (top <= probe && top >= bestTop) { bestTop = top; found = i; }
        }
        if (found == activeNav) return;
        if (activeNav >= 0 && activeNav < navChips.size()) NativeUi.setNavChipActive(navChips.get(activeNav), false);
        activeNav = found;
        TextView chip = navChips.get(found);
        NativeUi.setNavChipActive(chip, true);
        navScroll.smoothScrollTo(Math.max(0, chip.getLeft() - dp(24)), 0);
    }

    private void applyWindowInsets(View root) {
        if (Build.VERSION.SDK_INT < 30) return;
        getWindow().setDecorFitsSystemWindows(false);
        // Header is dark green: use light (white) status-bar icons.
        android.view.WindowInsetsController controller = getWindow().getInsetsController();
        if (controller != null) controller.setSystemBarsAppearance(0, android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
        root.setOnApplyWindowInsetsListener((view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets ime = windowInsets.getInsets(WindowInsets.Type.ime());
            view.setPadding(bars.left, 0, bars.right, Math.max(bars.bottom, ime.bottom));
            topInset = bars.top;
            ViewGroup.LayoutParams lp = statusSpacer.getLayoutParams();
            lp.height = bars.top;
            statusSpacer.setLayoutParams(lp);
            return windowInsets;
        });
        root.requestApplyInsets();
    }

    // ------------------------------------------------------------------ loading

    private void goLive() {
        String zoneId = timezone == null ? DEFAULT_TIMEZONE : timezone.getText().toString().trim();
        date.setText(formatNow("dd/MM/yyyy", zoneId));
        time.setText(formatNow("HH:mm:ss", zoneId));
        liveMode = true;
        autoJanma = true;
        useSunrise = false;
        loadAll();
    }

    private void loadAll() {
        // Queue monthGrid before the heavier daily report so the calendar changes first.
        loadMonth(false);
        loadReport();
    }

    private void scheduleReportRefresh() {
        reportRequest++;
        if (pendingReportRefresh != null && scrollView != null) scrollView.removeCallbacks(pendingReportRefresh);
        pendingReportRefresh = () -> {
            pendingReportRefresh = null;
            if (isActivityActive()) loadReport();
        };
        scrollView.postDelayed(pendingReportRefresh, 160);
    }

    private void attachPlaceSearch() {
        place.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable value) {
                if (suppressPlaceWatcher) return;
                int request = ++locationRequest;
                cancelPlaceSearchTask();
                selectedPlace = "";
                suppressLocationFields = true;
                latitude.setText("");
                longitude.setText("");
                timezone.setText("");
                suppressLocationFields = false;
                refreshCalculateEnabled();

                indiaPlaceResults.clear();
                worldwidePlaceResults.clear();
                onlinePlaceResults.clear();
                indiaPlaceSearchError = "";
                worldwidePlaceSearchError = "";
                onlinePlaceSearchError = "";
                indiaPlaceSearchComplete = false;
                worldwidePlaceSearchComplete = false;
                onlinePlaceSearchComplete = false;
                locationSuggestions.removeAllViews();
                locationSuggestions.setVisibility(View.GONE);

                String query = value == null ? "" : value.toString().trim();
                if (query.length() < 2) {
                    locationStatus.setText("குறைந்தது 2 எழுத்துகள் உள்ளிடவும். / Enter at least 2 characters.");
                    return;
                }
                locationStatus.setText("Offline இந்தியா மற்றும் உலக இடங்களில் தேடுகிறது… / Searching offline India and worldwide places…");
                pendingPlaceSearch = () -> {
                    pendingPlaceSearch = null;
                    searchOfflinePlaceSuggestions(query, request);
                };
                locationHandler.post(pendingPlaceSearch);
                pendingOnlinePlaceSearch = () -> {
                    pendingOnlinePlaceSearch = null;
                    searchPlaceSuggestions(query, request);
                };
                locationHandler.postDelayed(pendingOnlinePlaceSearch, 280L);
            }
        });
    }

    private void attachManualLocationWatchers() {
        TextWatcher watcher = new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable value) {
                if (suppressLocationFields) return;
                selectedPlace = "";
                refreshCalculateEnabled();
                locationStatus.setText("கைமுறை location override. Place, coordinates மற்றும் IANA timezone ஒன்றுக்கொன்று பொருந்துகிறதா சரிபார்க்கவும். / Manual location values — verify they match.");
            }
        };
        latitude.addTextChangedListener(watcher);
        longitude.addTextChangedListener(watcher);
        timezone.addTextChangedListener(watcher);
    }

    private void attachLiveInputWatchers() {
        TextWatcher watcher = new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                if (!suppressLiveInputWatcher) liveMode = false;
            }
            @Override public void afterTextChanged(Editable value) {}
        };
        date.addTextChangedListener(watcher);
        time.addTextChangedListener(watcher);
    }

    private void searchOfflinePlaceSuggestions(String query, int request) {
        offlinePlaceSearchTask = locationWorker.submit(() -> {
            List<JSONObject> indiaRows = new ArrayList<>();
            List<JSONObject> worldwideRows = new ArrayList<>();
            String errorMessage = "";
            try {
                List<JSONObject> rows = NativeOfflinePlaceSearch.search(
                        getApplicationContext(), query, 70);
                for (JSONObject row : rows) {
                    if ("offline-india".equals(row.optString("locationSource"))) {
                        indiaRows.add(row);
                    } else if ("offline-world".equals(row.optString("locationSource"))) {
                        worldwideRows.add(row);
                    }
                }
            } catch (Exception error) {
                errorMessage = error.getClass().getSimpleName() + ": "
                        + (error.getMessage() == null
                        ? "Combined offline India and worldwide place data could not be opened."
                        : error.getMessage());
            }
            String failure = errorMessage;
            runOnUiThread(() -> updateOfflinePlaceSuggestions(
                    query, request, indiaRows, worldwideRows, failure));
        });
    }

    /** Online worldwide search is only an enrichment path; bundled results work without it. */
    private void searchPlaceSuggestions(String query, int request) {
        onlinePlaceSearchTask = onlineLocationWorker.submit(() -> {
            List<JSONObject> matches = new ArrayList<>();
            String errorMessage = "";
            try {
                String address = LOCATION_BACKEND + "/api/locations/search?q="
                        + URLEncoder.encode(query, StandardCharsets.UTF_8.name())
                        + "&limit=30&lang=en";
                JSONObject response = getLocationJson(address);
                JSONArray rows = response.optJSONArray("rows");
                if (response.optBoolean("ok") && rows != null) {
                    for (int i = 0; i < rows.length() && matches.size() < 30; i++) {
                        JSONObject row = rows.optJSONObject(i);
                        if (row == null) continue;
                        double lat = row.optDouble("latitude", row.optDouble("lat", Double.NaN));
                        double lon = row.optDouble("longitude", row.optDouble("lon", Double.NaN));
                        String name = row.optString("place", row.optString("name", "")).trim();
                        if (name.isEmpty() || !Double.isFinite(lat) || !Double.isFinite(lon)
                                || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
                        matches.add(row);
                    }
                }
            } catch (Exception error) {
                errorMessage = error.getMessage() == null ? "Network unavailable." : error.getMessage();
            }
            List<JSONObject> result = matches;
            String failure = errorMessage;
            runOnUiThread(() -> {
                if (!isActivityActive() || request != locationRequest
                        || !query.equals(place.getText().toString().trim())) return;
                onlinePlaceResults.clear();
                onlinePlaceResults.addAll(result);
                onlinePlaceSearchError = failure;
                onlinePlaceSearchComplete = true;
                renderPlaceSuggestions(query, request);
            });
        });
    }

    private void updateOfflinePlaceSuggestions(String query, int request,
                                                List<JSONObject> indiaRows,
                                                List<JSONObject> worldwideRows, String error) {
        if (!isActivityActive() || request != locationRequest
                || !query.equals(place.getText().toString().trim())) return;
        indiaPlaceResults.clear();
        worldwidePlaceResults.clear();
        if (indiaRows != null) indiaPlaceResults.addAll(indiaRows);
        if (worldwideRows != null) worldwidePlaceResults.addAll(worldwideRows);
        // The single indexed database returned both categories in one completed search.
        indiaPlaceSearchError = error == null ? "" : error;
        worldwidePlaceSearchError = error == null ? "" : error;
        indiaPlaceSearchComplete = true;
        worldwidePlaceSearchComplete = true;
        renderPlaceSuggestions(query, request);
    }

    private void renderPlaceSuggestions(String query, int request) {
        if (!isActivityActive() || request != locationRequest
                || !query.equals(place.getText().toString().trim())) return;

        List<JSONObject> all = new ArrayList<>();
        all.addAll(indiaPlaceResults);
        all.addAll(worldwidePlaceResults);
        all.addAll(onlinePlaceResults);
        all.sort(Comparator
                .comparingInt((JSONObject row) -> row.optInt("_searchScore", 99))
                .thenComparing(Comparator.comparingLong((JSONObject row) -> row.optLong("_population", 0L)).reversed())
                .thenComparing(row -> row.optString("place", ""), String.CASE_INSENSITIVE_ORDER));

        Map<String, JSONObject> unique = new LinkedHashMap<>();
        for (JSONObject row : all) {
            if (row == null || unique.size() >= 70) break;
            double lat = row.optDouble("latitude", row.optDouble("lat", Double.NaN));
            double lon = row.optDouble("longitude", row.optDouble("lon", Double.NaN));
            String name = row.optString("place", row.optString("name", "")).trim();
            if (name.isEmpty() || !Double.isFinite(lat) || !Double.isFinite(lon)
                    || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
            String key = String.format(Locale.ROOT, "%.6f|%.6f", lat, lon);
            unique.putIfAbsent(key, row);
        }

        locationSuggestions.removeAllViews();
        int shown = 0;
        for (JSONObject row : unique.values()) {
            String name = row.optString("place", row.optString("name", "")).trim();
            TextView item = text(name, 13, true);
            item.setTextColor(NativeUi.INK);
            item.setPadding(dp(12), dp(8), dp(12), dp(8));
            item.setMinHeight(dp(42));
            item.setBackground(NativeUi.inputBackground(this));
            item.setClickable(true);
            item.setFocusable(true);
            item.setOnClickListener(view -> selectSearchedPlace(row, request));
            LinearLayout.LayoutParams itemParams = CalendarReportView.matchWrap();
            itemParams.bottomMargin = dp(4);
            locationSuggestions.addView(item, itemParams);
            shown++;
        }

        if (shown > 0) {
            locationSuggestions.setVisibility(View.VISIBLE);
            locationStatus.setText(shown + " இடங்கள். Offline இந்தியா/உலகத் தரவிலிருந்து முடிவுகள் முதலில் காட்டப்படுகின்றன. / Select a place; offline India and worldwide results are prioritised.");
            return;
        }

        locationSuggestions.setVisibility(View.GONE);
        if (!indiaPlaceSearchComplete || !worldwidePlaceSearchComplete) {
            locationStatus.setText("Offline இந்தியா மற்றும் உலக இடத் தரவுகளில் தேடுகிறது… / Searching offline place datasets…");
        } else if (!onlinePlaceSearchComplete) {
            locationStatus.setText("Offline-ல் பொருத்தமான இடம் இல்லை. Online worldwide search தொடர்கிறது… / No offline match; online search is continuing…");
        } else if (!indiaPlaceSearchError.isEmpty() || !worldwidePlaceSearchError.isEmpty()) {
            locationStatus.setText("Offline இடத் தரவைத் திறக்க முடியவில்லை. / Offline data error: "
                    + indiaPlaceSearchError + " " + worldwidePlaceSearchError + " " + onlinePlaceSearchError);
        } else if (!onlinePlaceSearchError.isEmpty()) {
            locationStatus.setText("பொருத்தமான இடம் கிடைக்கவில்லை; இணையத் தேடலும் கிடைக்கவில்லை. / No matching place; online search unavailable. "
                    + onlinePlaceSearchError);
        } else {
            locationStatus.setText("பொருத்தமான இடம் கிடைக்கவில்லை. வேறு பெயரை முயற்சிக்கவும். / No matching places found; try another name.");
        }
    }

    private void selectSearchedPlace(JSONObject row, int previousRequest) {
        if (previousRequest != locationRequest) return;
        double lat = row.optDouble("latitude", row.optDouble("lat", Double.NaN));
        double lon = row.optDouble("longitude", row.optDouble("lon", Double.NaN));
        String name = row.optString("place", row.optString("name", "")).trim();
        if (name.isEmpty() || !Double.isFinite(lat) || !Double.isFinite(lon)
                || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
            locationStatus.setText("தேர்ந்தெடுத்த இடத்தின் coordinates தவறானவை. / Invalid location coordinates.");
            return;
        }
        int request = ++locationRequest;
        cancelPlaceSearchTask();
        locationSuggestions.removeAllViews();
        locationSuggestions.setVisibility(View.GONE);
        suppressPlaceWatcher = true;
        suppressLocationFields = true;
        place.setText(name);
        latitude.setText(String.format(Locale.US, "%.6f", lat));
        longitude.setText(String.format(Locale.US, "%.6f", lon));
        String bundledZone = row.optString("timezoneId", row.optString("timezone", "")).trim();
        timezone.setText(isValidIanaTimezone(bundledZone) ? bundledZone : "");
        suppressLocationFields = false;
        suppressPlaceWatcher = false;
        selectedPlace = name;
        calculate.setEnabled(false);

        if (isValidIanaTimezone(bundledZone)) {
            finishPlaceSelection(request, name, bundledZone);
            return;
        }
        locationStatus.setText("தேர்ந்தெடுத்த இடத்தின் IANA timezone பெறப்படுகிறது… / Resolving IANA timezone…");
        locationTask = locationWorker.submit(() -> {
            try {
                String address = LOCATION_BACKEND + "/api/locations/timezone?lat="
                        + URLEncoder.encode(String.valueOf(lat), StandardCharsets.UTF_8.name())
                        + "&lng=" + URLEncoder.encode(String.valueOf(lon), StandardCharsets.UTF_8.name());
                JSONObject response = getLocationJson(address);
                String zone = response.optString("timezoneId", response.optString("timezone", "")).trim();
                if (!response.optBoolean("ok") || !isValidIanaTimezone(zone)) {
                    throw new IllegalStateException("The selected place has no valid IANA timezone.");
                }
                runOnUiThread(() -> {
                    if (!isActivityActive() || request != locationRequest
                            || !name.equals(place.getText().toString().trim())) return;
                    suppressLocationFields = true;
                    timezone.setText(zone);
                    suppressLocationFields = false;
                    finishPlaceSelection(request, name, zone);
                });
            } catch (Exception error) {
                String message = error.getMessage() == null ? "Timezone lookup failed." : error.getMessage();
                runOnUiThread(() -> {
                    if (!isActivityActive() || request != locationRequest
                            || !name.equals(place.getText().toString().trim())) return;
                    refreshCalculateEnabled();
                    locationStatus.setText("IANA timezone பெற முடியவில்லை. கைமுறையாக timezone உள்ளிடவும். / " + message);
                });
            }
        });
    }

    private void finishPlaceSelection(int request, String name, String zone) {
        if (request != locationRequest || !isActivityActive()) return;
        selectedPlace = name;
        locationStatus.setText("தேர்ந்தெடுத்த இடம்: " + name + "\nCoordinates + IANA timezone இணைக்கப்பட்டன: " + zone);
        if (liveMode) {
            suppressLiveInputWatcher = true;
            date.setText(formatNow("dd/MM/yyyy", zone));
            time.setText(formatNow("HH:mm:ss", zone));
            suppressLiveInputWatcher = false;
        }
        refreshCalculateEnabled();
    }

    private void refreshCalculateEnabled() {
        if (calculate == null) return;
        boolean validCoordinates = false;
        try {
            double lat = Double.parseDouble(latitude.getText().toString().trim());
            double lon = Double.parseDouble(longitude.getText().toString().trim());
            validCoordinates = Double.isFinite(lat) && lat >= -90 && lat <= 90
                    && Double.isFinite(lon) && lon >= -180 && lon <= 180;
        } catch (NumberFormatException ignored) {}
        calculate.setEnabled(runtime != null && validCoordinates
                && isValidIanaTimezone(timezone.getText().toString()));
    }

    private boolean isValidIanaTimezone(String value) {
        if (value == null || value.trim().isEmpty()) return false;
        String zone = value.trim();
        for (String id : TimeZone.getAvailableIDs()) if (id.equals(zone)) return true;
        return false;
    }

    private JSONObject getLocationJson(String address) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        activeLocationConnection = connection;
        connection.setRequestMethod("GET");
        connection.setConnectTimeout(3000);
        connection.setReadTimeout(4000);
        connection.setRequestProperty("Accept", "application/json");
        try {
            int code = connection.getResponseCode();
            if (code < 200 || code >= 300) throw new IllegalStateException("Location service HTTP " + code);
            StringBuilder raw = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) raw.append(line);
            }
            return new JSONObject(raw.toString());
        } finally {
            if (activeLocationConnection == connection) activeLocationConnection = null;
            connection.disconnect();
        }
    }

    private void cancelPlaceSearchTask() {
        if (pendingPlaceSearch != null) {
            locationHandler.removeCallbacks(pendingPlaceSearch);
            pendingPlaceSearch = null;
        }
        if (pendingOnlinePlaceSearch != null) {
            locationHandler.removeCallbacks(pendingOnlinePlaceSearch);
            pendingOnlinePlaceSearch = null;
        }
        if (offlinePlaceSearchTask != null) { offlinePlaceSearchTask.cancel(true); offlinePlaceSearchTask = null; }
        if (onlinePlaceSearchTask != null) { onlinePlaceSearchTask.cancel(true); onlinePlaceSearchTask = null; }
        if (locationTask != null) {
            locationTask.cancel(true);
            locationTask = null;
        }
        HttpURLConnection connection = activeLocationConnection;
        activeLocationConnection = null;
        if (connection != null) connection.disconnect();
    }

    private JSONObject baseInput() throws Exception {
        JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                useSunrise ? "12:00:00" : time.getText().toString(), latitude.getText().toString(),
                longitude.getText().toString(), timezone.getText().toString(), englishResult ? "en" : "ta", "");
        if (useSunrise) input.remove("time");
        input.put("place", place.getText().toString().trim());
        input.put("nowTimestamp", System.currentTimeMillis());
        return input;
    }

    private void loadReport() {
        if (runtime == null) return;
        final int request = ++reportRequest;
        calculate.setEnabled(false);
        status.setText(englishResult ? "Calculating Panchang, Hora and transits…" : "பஞ்சாங்கம், ஹோரை மற்றும் கோச்சாரக் கணக்கீடு நடைபெறுகிறது…");
        try {
            JSONObject input = baseInput();
            input.put("operation", "report");
            input.put("autoJanma", autoJanma);
            input.put("rasi", janmaRasi);
            input.put("star", janmaStar);
            input.put("starPada", janmaPada);
            selectedIso = input.optString("date");
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                if (!isActivityActive() || request != reportRequest) return;
                calculate.setEnabled(true);
                if (error != null) {
                    clearStaleReportResults();
                    status.setText(englishResult ? "Unable to calculate. Check the date, time, location and timezone, then retry." : "கணக்கிட முடியவில்லை. தேதி, நேரம், இடம் மற்றும் நேர மண்டலத்தைச் சரிபார்த்து மீண்டும் முயலவும்.");
                    output.setVisibility(View.VISIBLE);
                    output.setText(rootMessage(error));
                    return;
                }
                output.setVisibility(View.GONE);
                output.setText("");
                muhurthamModel = null;
                muhurthamError = "";
                muhurthamLoading = false;
                muhurthamRequest++;
                palanModel = null;
                palanError = "";
                palanLoading = false;
                palanRequest++;
                reportModel = result;
                applyReportState(result);
                status.setText(place.getText().toString().trim() + " · " + date.getText().toString() + " · " +
                        result.optString("time") + " · UTC " + (result.optInt("utcOffsetMinutes", 330) / 60.0) + " • Offline");
                renderReport();
                loadMuhurtham();
                if (monthModel != null) renderMonth();
                rebuildNav();
                startSecondaryWork();
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            clearStaleReportResults();
            output.setVisibility(View.VISIBLE);
            output.setText(rootMessage(error));
            status.setText("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும் / Check the inputs.");
        }
    }

    private void clearStaleReportResults() {
        reportModel = null;
        if (festivalHost != null) festivalHost.removeAllViews();
        muhurthamModel = null;
        palanModel = null;
        muhurthamLoading = false;
        palanLoading = false;
        muhurthamError = "";
        palanError = "";
        muhurthamRequest++;
        palanRequest++;
        monthRequest++;
        monthModel = null;
        monthKey = "";
        if (reportHost != null) reportHost.removeAllViews();
        if (monthCard != null) {
            monthCard.removeAllViews();
            monthCard.addView(text(englishResult ? "Calendar is unavailable for these inputs." : "இந்த உள்ளீடுகளுக்கு நாட்காட்டி கிடைக்கவில்லை.", 13, false));
        }
    }

    private void applyReportState(JSONObject result) {
        String resolvedTime = result.optString("time");
        if (useSunrise && resolvedTime.matches("\\d{2}:\\d{2}(:\\d{2})?")) time.setText(resolvedTime.length() == 5 ? resolvedTime + ":00" : resolvedTime);
        JSONObject janma = result.optJSONObject("janma");
        if (janma != null) {
            janmaRasi = janma.optInt("rasi", janmaRasi);
            janmaStar = janma.optInt("star", janmaStar);
            janmaPada = janma.optInt("pada", janmaPada);
            refreshJanmaSpinners();
        }
    }

    private void loadMonth(boolean force) {
        if (runtime == null) return;
        try {
            JSONObject input = baseInput();
            String selectedDate = input.optString("date");
            selectedIso = selectedDate;
            String key = selectedDate.substring(0, 7) + "|" + latitude.getText() + "|" + longitude.getText() + "|" + timezone.getText();
            if (!force && key.equals(monthKey) && monthModel != null) { renderMonth(); return; }
            monthKey = key;
            if (!force) {
                JSONObject cached = monthCache.get(key);
                if (cached != null) {
                    monthModel = cached;
                    renderMonth();
                    return;
                }
            }
            // Show the new month's date grid synchronously; replace placeholders with
            // Tamil day, Tithi and festival details when the offline monthGrid is ready.
            renderMonthPlaceholder(selectedDate);
            final int request = ++monthRequest;
            final String diskKey = monthCacheKey(selectedDate);
            input.put("operation", "monthGrid");
            input.put("selectedDate", selectedDate);
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                if (!isActivityActive() || request != monthRequest) return;
                if (error != null) {
                    monthCard.removeAllViews();
                    monthCard.addView(text((englishResult ? "Unable to load the monthly calendar: " : "மாத நாட்காட்டியை ஏற்ற முடியவில்லை: ") + rootMessage(error), 13, false));
                    monthKey = "";
                    return;
                }
                monthModel = result;
                if (result != null) {
                    monthCache.put(key, result);
                    final JSONObject toStore = result;
                    locationWorker.execute(() -> monthDiskCache.put(diskKey, toStore));
                    while (monthCache.size() > 6) {
                        String oldest = monthCache.keySet().iterator().next();
                        monthCache.remove(oldest);
                    }
                }
                renderMonth();
            }));
        } catch (Exception error) {
            monthKey = "";
            monthModel = null;
            monthCard.removeAllViews();
            monthCard.addView(text(rootMessage(error), 13, false));
        }
    }

    private void loadCatalog() {
        if (runtime == null) return;
        final int request = ++catalogRequest;
        catalogLoading = true;
        catalogError = "";
        try {
            JSONObject input = baseInput();
            input.put("operation", "muhurthamCatalog");
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                if (!isActivityActive() || request != catalogRequest) return;
                catalogLoading = false;
                if (error != null || result == null || result.optJSONObject("catalog") == null) {
                    catalog = null;
                    catalogError = error == null ? "Muhurtham catalogue is empty." : rootMessage(error);
                } else {
                    catalog = result.optJSONObject("catalog");
                    catalogError = "";
                }
                if (reportModel != null) refreshMuhurthamPanel();
            }));
        } catch (Exception error) {
            catalogLoading = false;
            catalog = null;
            catalogError = rootMessage(error);
            if (reportModel != null) refreshMuhurthamPanel();
        }
    }

    private void loadMuhurtham() {
        if (runtime == null || reportModel == null) return;
        final int request = ++muhurthamRequest;
        muhurthamModel = null;
        muhurthamError = "";
        muhurthamLoading = true;
        renderMuhurthamResult();
        try {
            JSONObject input = baseInput();
            input.put("time", reportModel.optString("time", input.optString("time")));
            input.put("operation", "muhurthamSelect");
            input.put("category", muhurthamCategory);
            input.put("eventId", muhurthamEvent);
            input.put("profileValues", profileValues);
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                if (!isActivityActive() || request != muhurthamRequest) return;
                muhurthamLoading = false;
                muhurthamModel = error == null ? result : null;
                muhurthamError = error == null ? "" : rootMessage(error);
                renderMuhurthamResult();
            }));
        } catch (Exception error) {
            muhurthamLoading = false;
            muhurthamModel = null;
            muhurthamError = rootMessage(error);
            renderMuhurthamResult();
        }
    }

    private void loadPalan() {
        if (runtime == null) return;
        final int request = ++palanRequest;
        try {
            JSONObject input = baseInput();
            input.put("operation", "rasiPalan");
            input.put("rasiIndex", palanRasi < 0 ? janmaRasi : palanRasi);
            input.put("period", PALAN_PERIODS[palanPeriod]);
            input.put("offset", palanOffset);
            input.put("today", formatNow("yyyy-MM-dd", timezone.getText().toString()));
            palanModel = null;
            palanError = "";
            palanLoading = true;
            renderPalanResult();
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                if (!isActivityActive() || request != palanRequest) return;
                palanLoading = false;
                if (error != null) {
                    palanModel = null;
                    palanError = rootMessage(error);
                } else {
                    palanModel = result;
                    palanError = "";
                }
                renderPalanResult();
            }));
        } catch (Exception error) {
            palanLoading = false;
            palanModel = null;
            palanError = rootMessage(error);
            renderPalanResult();
        }
    }

    // ------------------------------------------------------------------ rendering

    private LinearLayout muhurthamResultBox, palanResultBox;

    private void renderReport() {
        if (reportModel == null) return;
        int previousScrollY = restoredScrollY >= 0 ? restoredScrollY : (scrollView == null ? 0 : scrollView.getScrollY());
        muhurthamPanel = null;
        muhurthamResultBox = null;
        JSONArray sourceSections = reportModel.optJSONArray(englishResult ? "en" : "ta");
        JSONArray sections = new JSONArray();
        JSONObject festivalSection = null;
        for (int i = 0; sourceSections != null && i < sourceSections.length(); i++) {
            JSONObject section = sourceSections.optJSONObject(i);
            if (section == null) continue;
            String id = section.optString("id");
            if ("festivals".equals(id)) {
                festivalSection = section;
            } else if (!"status".equals(id)) {
                // The separate "இன்று / Today" report card is intentionally hidden.
                sections.put(section);
            }
        }
        renderFestivalSection(festivalSection);
        reportView.render(reportHost, sections, chartStyle, englishResult, new CalendarReportView.Slots() {
            @Override public View muhurtham() { return buildMuhurthamPanel(); }
            @Override public View rasiPalan() { return buildPalanPanel(); }
        }, scrollView);
        if (scrollView != null) {
            final int restoreY = previousScrollY;
            scrollView.post(() -> {
                if (isActivityActive()) scrollView.scrollTo(0, restoreY);
                restoredScrollY = -1;
            });
        }
    }

    private CalendarMonthView.Listener monthListener() {
        return new CalendarMonthView.Listener() {
            @Override public void onDate(String iso) { selectDate(iso); }
            @Override public void onShift(int months) { shiftMonth(months); }
        };
    }

    private void renderMonth() {
        if (monthModel == null) return;
        showInstantHero();
        String today = formatNow("yyyy-MM-dd", timezone.getText().toString());
        JSONObject monthLang = monthModel.optJSONObject(englishResult ? "en" : "ta");
        monthView.render(monthCard, monthLang, selectedIso, today, monthListener());
        if (monthLang != null && heroLine != null && selectedIso.equals(today)) {
            String sub = monthLang.optString("subtitle");
            String solarDay = "";
            JSONArray days = monthLang.optJSONArray("days");
            for (int i = 0; days != null && i < days.length(); i++) {
                JSONObject day = days.optJSONObject(i);
                if (day != null && today.equals(day.optString("date"))) {
                    solarDay = day.optString("tamilDay", "");
                    break;
                }
            }
            int yearSeparator = sub.indexOf(" · ");
            if (!solarDay.isEmpty() && !"—".equals(solarDay) && yearSeparator > 0) {
                sub = sub.substring(0, yearSeparator) + " " + solarDay + " · " + sub.substring(yearSeparator + 3);
            }
            if (!sub.isEmpty()) heroLine.setText(heroLine.getText().toString() + " · " + sub);
        }
    }

    private void renderMonthPlaceholder(String isoDate) {
        if (monthView == null || monthCard == null || isoDate == null || isoDate.length() < 10) return;
        try {
            int year = Integer.parseInt(isoDate.substring(0, 4));
            int month = Integer.parseInt(isoDate.substring(5, 7));
            String today = timezone == null ? formatNow("yyyy-MM-dd", DEFAULT_TIMEZONE)
                    : formatNow("yyyy-MM-dd", timezone.getText().toString());
            monthView.renderPlaceholder(monthCard, year, month, isoDate, today,
                    englishResult, monthListener());
        } catch (NumberFormatException ignored) {}
    }

    private void renderFestivalSection(JSONObject section) {
        if (festivalHost == null) return;
        festivalHost.removeAllViews();
        if (section == null) return;
        LinearLayout card = NativeUi.addSectionCard(festivalHost, this, section.optString("title"));
        reportView.renderBlocks(card, section.optJSONArray("blocks"), chartStyle, englishResult, null);
        rebuildNav();
    }

    private void selectDate(String iso) {
        if (iso == null || iso.length() != 10) return;
        selectedIso = iso;
        date.setText(iso.substring(8, 10) + "/" + iso.substring(5, 7) + "/" + Integer.parseInt(iso.substring(0, 4)));
        liveMode = false;
        useSunrise = true;
        loadAll();
    }

    private void shiftMonth(int delta) {
        String iso = selectedIso.isEmpty() ? formatNow("yyyy-MM-dd", timezone.getText().toString()) : selectedIso;
        int y = Integer.parseInt(iso.substring(0, 4)), m = Integer.parseInt(iso.substring(5, 7)), d = Integer.parseInt(iso.substring(8, 10));
        int total = y * 12 + (m - 1) + delta;
        int ny = Math.floorDiv(total, 12), nm = Math.floorMod(total, 12) + 1;
        if (ny < 1 || ny > 3599) return;
        GregorianCalendar cal = new GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US);
        cal.setGregorianChange(new Date(Long.MIN_VALUE));
        cal.clear();
        cal.set(ny, nm - 1, 1);
        int last = cal.getActualMaximum(Calendar.DAY_OF_MONTH);
        selectDate(String.format(Locale.US, "%04d-%02d-%02d", ny, nm, Math.min(d, last)));
    }

    /**
     * Replace only the Muhurtham controls inside their existing lazy section.
     * Rebuilding the entire report resets the outer ScrollView while sections
     * are being materialised and was the cause of the selection-time jump.
     */
    private void refreshMuhurthamPanel() {
        View current = muhurthamPanel;
        if (current == null || !(current.getParent() instanceof ViewGroup)) return;
        ViewGroup parent = (ViewGroup) current.getParent();
        int index = parent.indexOfChild(current);
        if (index < 0) return;
        int[] previousLocation = new int[2];
        current.getLocationOnScreen(previousLocation);
        parent.removeView(current);
        muhurthamPanel = null;
        muhurthamResultBox = null;
        View replacement = buildMuhurthamPanel();
        parent.addView(replacement, index, CalendarReportView.matchWrap());
        if (scrollView != null) {
            // Wait for the replacement's first layout. A plain post can run
            // before ScrollView clamps/re-measures its viewport.
            replacement.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
                @Override public void onLayoutChange(View view, int left, int top, int right, int bottom,
                                                     int oldLeft, int oldTop, int oldRight, int oldBottom) {
                    replacement.removeOnLayoutChangeListener(this);
                    scrollView.post(() -> {
                        if (!isActivityActive() || scrollView == null) return;
                        int[] nextLocation = new int[2];
                        replacement.getLocationOnScreen(nextLocation);
                        scrollView.scrollBy(0, nextLocation[1] - previousLocation[1]);
                    });
                }
            });
        }
    }

    private View buildMuhurthamPanel() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        muhurthamPanel = panel;
        JSONObject cat = catalog == null ? null : catalog.optJSONObject(englishResult ? "en" : "ta");
        if (cat == null) {
            String message = catalogLoading
                    ? (englishResult ? "Loading Muhurtham catalogue…" : "முகூர்த்தப் பட்டியல் ஏற்றப்படுகிறது…")
                    : (catalogError.isEmpty() ? (englishResult ? "Muhurtham catalogue is unavailable." : "முகூர்த்தப் பட்டியல் கிடைக்கவில்லை.") : catalogError);
            panel.addView(text(message, 13, false));
            if (!catalogLoading) addRetryButton(panel, englishResult ? "Retry catalogue" : "முகூர்த்தப் பட்டியலை மீண்டும் ஏற்று", this::loadCatalog);
            muhurthamResultBox = null;
            return panel;
        }
        JSONArray categories = cat.optJSONArray("categories");
        List<String> categoryIds = new ArrayList<>(), categoryLabels = new ArrayList<>();
        for (int i = 0; categories != null && i < categories.length(); i++) {
            categoryIds.add(categories.optJSONObject(i).optString("id"));
            categoryLabels.add(categories.optJSONObject(i).optString("label"));
        }
        panelCaption(panel, englishResult ? "Event category" : "நிகழ்ச்சி வகை");
        Spinner category = spinner(panel);
        setItems(category, categoryLabels, Math.max(0, categoryIds.indexOf(muhurthamCategory)));

        JSONArray events = cat.optJSONArray("events");
        List<String> eventIds = new ArrayList<>(), eventLabels = new ArrayList<>();
        eventIds.add("");
        eventLabels.add(englishResult ? "Select a sub-category" : "துணை நிகழ்ச்சியைத் தேர்ந்தெடுக்கவும்");
        String profileKind = "";
        for (int i = 0; events != null && i < events.length(); i++) {
            JSONObject e = events.optJSONObject(i);
            if (!muhurthamCategory.equals(e.optString("category"))) continue;
            eventIds.add(e.optString("id"));
            eventLabels.add(e.optString("label"));
            if (e.optString("id").equals(muhurthamEvent)) profileKind = e.optString("profile");
        }
        if (!eventIds.contains(muhurthamEvent)) muhurthamEvent = "";
        panelCaption(panel, englishResult ? "Sub-category" : "துணை நிகழ்ச்சி");
        Spinner event = spinner(panel);
        setItems(event, eventLabels, Math.max(0, eventIds.indexOf(muhurthamEvent)));

        if ("wedding".equals(profileKind)) weddingFields(panel, cat);
        else if ("event".equals(profileKind)) eventFields(panel, cat.optJSONObject("profiles").optJSONObject(muhurthamEvent));

        muhurthamResultBox = new LinearLayout(this);
        muhurthamResultBox.setOrientation(LinearLayout.VERTICAL);
        panel.addView(muhurthamResultBox, CalendarReportView.matchWrap());
        renderMuhurthamResult();

        category.setOnItemSelectedListener(listener(position -> {
            String id = categoryIds.get(position);
            if (id.equals(muhurthamCategory)) return;
            muhurthamCategory = id;
            muhurthamEvent = "";
            profileValues = new JSONObject();
            refreshMuhurthamPanel();
            loadMuhurtham();
        }));
        event.setOnItemSelectedListener(listener(position -> {
            String id = eventIds.get(position);
            if (id.equals(muhurthamEvent)) return;
            muhurthamEvent = id;
            profileValues = new JSONObject();
            refreshMuhurthamPanel();
            loadMuhurtham();
        }));
        return panel;
    }

    private void weddingFields(LinearLayout panel, JSONObject cat) {
        List<String> signs = list(cat.optJSONArray("signs")), stars = list(cat.optJSONArray("stars"));
        String[][] fields = {
                {"brideRasi", englishResult ? "Bride · Birth Rasi" : "மணமகள் · ஜன்ம ராசி", "signs"},
                {"brideLagna", englishResult ? "Bride · Birth Lagna" : "மணமகள் · ஜன்ம லக்னம்", "signs"},
                {"brideStar", englishResult ? "Bride · Birth Nakshatra" : "மணமகள் · ஜன்ம நட்சத்திரம்", "stars"},
                {"groomRasi", englishResult ? "Groom · Birth Rasi" : "மணமகன் · ஜன்ம ராசி", "signs"},
                {"groomLagna", englishResult ? "Groom · Birth Lagna" : "மணமகன் · ஜன்ம லக்னம்", "signs"},
                {"groomStar", englishResult ? "Groom · Birth Nakshatra" : "மணமகன் · ஜன்ம நட்சத்திரம்", "stars"}};
        panelCaption(panel, englishResult ? "Bride / groom birth details" : "மணமகன் / மணமகள் ஜாதக விவரங்கள்");
        for (String[] f : fields) {
            List<String> values = new ArrayList<>(), labels = new ArrayList<>();
            values.add("");
            labels.add(englishResult ? "Select" : "தேர்ந்தெடுக்கவும்");
            List<String> source = "signs".equals(f[2]) ? signs : stars;
            for (int i = 0; i < source.size(); i++) {
                values.add(String.valueOf(i));
                labels.add(source.get(i));
            }
            profileSpinner(panel, f[0], f[1], values, labels);
        }
        profileCheck(panel, "brideEldest", englishResult ? "Eldest daughter" : "மூத்த புத்திரி");
        profileCheck(panel, "groomEldest", englishResult ? "Eldest son" : "மூத்த புத்திரன்");
    }

    private void eventFields(LinearLayout panel, JSONObject spec) {
        if (spec == null) return;
        panelCaption(panel, spec.optString("title"));
        JSONArray fields = spec.optJSONArray("fields");
        for (int i = 0; fields != null && i < fields.length(); i++) {
            JSONObject f = fields.optJSONObject(i);
            if ("checkbox".equals(f.optString("type"))) { profileCheck(panel, f.optString("id"), f.optString("label")); continue; }
            boolean starField = "star".equals(f.optString("type"));
            List<String> values = new ArrayList<>(), labels = new ArrayList<>();
            values.add("");
            labels.add(starField
                    ? (englishResult ? "Select Nakshatra" : "நட்சத்திரத்தைத் தேர்ந்தெடுக்கவும்")
                    : (englishResult ? "Select" : "தேர்ந்தெடுக்கவும்"));
            JSONArray options = f.optJSONArray("options");
            for (int k = 0; options != null && k < options.length(); k++) {
                values.add(options.optJSONObject(k).optString("value"));
                labels.add(options.optJSONObject(k).optString("label"));
            }
            profileSpinner(panel, f.optString("id"), f.optString("label"), values, labels);
        }
        TextView note = text(spec.optString("note"), 12, false);
        note.setTextColor(NativeUi.MUTED);
        panel.addView(note);
    }

    private void profileSpinner(LinearLayout panel, String key, String label,
                                List<String> values, List<String> labels) {
        if (label != null && !label.trim().isEmpty()) panelCaption(panel, label);
        Spinner s = spinner(panel);
        setItems(s, labels, Math.max(0, values.indexOf(profileValues.optString(key, ""))));
        s.setOnItemSelectedListener(listener(position -> {
            String value = values.get(position);
            if (value.equals(profileValues.optString(key, ""))) return;
            try { if (value.isEmpty()) profileValues.remove(key); else profileValues.put(key, value); } catch (Exception ignored) { }
            loadMuhurtham();
        }));
    }

    private void profileCheck(LinearLayout panel, String key, String label) {
        CheckBox box = new CheckBox(this);
        box.setText(label);
        box.setTextColor(NativeUi.INK);
        box.setChecked(profileValues.optBoolean(key, false));
        box.setOnCheckedChangeListener((view, checked) -> {
            try { profileValues.put(key, checked); } catch (Exception ignored) { }
            loadMuhurtham();
        });
        panel.addView(box);
    }

    private void renderMuhurthamResult() {
        if (muhurthamResultBox == null) return;
        muhurthamResultBox.removeAllViews();
        if (muhurthamLoading) {
            muhurthamResultBox.addView(text(englishResult ? "Calculating Muhurtham times for the selected date…"
                    : "தேர்ந்தெடுத்த நாளுக்கான முகூர்த்த நேரங்கள் கணக்கிடப்படுகின்றன…", 13, false));
            return;
        }
        if (!muhurthamError.isEmpty()) {
            muhurthamResultBox.addView(text(muhurthamError, 13, false));
            addRetryButton(muhurthamResultBox, englishResult ? "Retry Muhurtham" : "மீண்டும் கணக்கிடு", this::loadMuhurtham);
            return;
        }
        if (muhurthamModel == null) {
            muhurthamResultBox.addView(text(englishResult ? "Choose an event to calculate Muhurtham times." : "முகூர்த்த நேரங்களைக் கணக்கிட நிகழ்ச்சியைத் தேர்ந்தெடுக்கவும்.", 13, false));
            return;
        }
        reportView.renderBlocks(muhurthamResultBox, muhurthamModel.optJSONArray(englishResult ? "en" : "ta"), chartStyle, englishResult, null);
    }

    private View buildPalanPanel() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panelCaption(panel, englishResult ? "Your Moon Rasi" : "உங்கள் சந்திர ராசி");
        Spinner rasi = spinner(panel);
        List<String> rasiLabels = new ArrayList<>();
        for (int i = 0; i < 12; i++) rasiLabels.add(englishResult ? RASI_EN[i] : RASI_TA[i]);
        setItems(rasi, rasiLabels, palanRasi < 0 ? janmaRasi : palanRasi);
        panelCaption(panel, englishResult ? "Period" : "காலம்");
        Spinner period = spinner(panel);
        setItems(period, englishResult
                ? list("Daily", "Weekly", "Tamil month", "English month", "Tamil New Year", "English New Year", "Jupiter / Saturn / Rahu–Ketu")
                : list("தினசரி", "வாராந்திரம்", "தமிழ் மாதம்", "ஆங்கில மாதம்", "தமிழ் வருடப் பிறப்பு", "ஆங்கில வருடப் பிறப்பு", "குரு / சனி / ராகு–கேது"), palanPeriod);
        panelCaption(panel, englishResult ? "Which one" : "எது");
        Spinner offset = spinner(panel);
        setItems(offset, englishResult ? list("Previous", "Current", "Next") : list("முந்தையது", "தற்போதையது", "அடுத்தது"), palanOffset + 1);
        rasi.setOnItemSelectedListener(listener(position -> palanRasi = position));
        period.setOnItemSelectedListener(listener(position -> palanPeriod = position));
        offset.setOnItemSelectedListener(listener(position -> palanOffset = position - 1));
        Button show = new Button(this);
        show.setText(englishResult ? "Show predictions" : "பலன்களைக் காட்டு");
        NativeUi.styleButton(show);
        show.setOnClickListener(v -> loadPalan());
        LinearLayout.LayoutParams lp = CalendarReportView.matchWrap();
        lp.topMargin = dp(10);
        panel.addView(show, lp);
        palanResultBox = new LinearLayout(this);
        palanResultBox.setOrientation(LinearLayout.VERTICAL);
        panel.addView(palanResultBox, CalendarReportView.matchWrap());
        renderPalanResult();
        return panel;
    }

    private void renderPalanResult() {
        if (palanResultBox == null) return;
        palanResultBox.removeAllViews();
        if (palanLoading) {
            palanResultBox.addView(text(englishResult ? "Calculating predictions…" : "பலன்கள் கணக்கிடப்படுகின்றன…", 13, false));
        } else if (!palanError.isEmpty()) {
            palanResultBox.addView(text(palanError, 13, false));
            addRetryButton(palanResultBox, englishResult ? "Retry predictions" : "மீண்டும் கணக்கிடு", this::loadPalan);
        } else if (palanModel != null) {
            reportView.renderBlocks(palanResultBox, palanModel.optJSONArray(englishResult ? "en" : "ta"), chartStyle, englishResult, null);
        } else {
            palanResultBox.addView(text(englishResult ? "Choose the Rasi and period, then show predictions." : "ராசி மற்றும் காலத்தைத் தேர்ந்தெடுத்து பலன்களைக் காண்க.", 13, false));
        }
    }

    private void addRetryButton(LinearLayout parent, String label, Runnable action) {
        Button retry = new Button(this);
        retry.setText(label);
        NativeUi.styleSmallButton(retry);
        retry.setOnClickListener(view -> action.run());
        parent.addView(retry, CalendarReportView.matchWrap());
    }

    // ------------------------------------------------------------------ selectors

    private void setLanguage(boolean english) {
        englishResult = english;
        showInstantHero();
        refreshChoices();
        refreshJanmaSpinners();
        renderReport();
        renderMonth();
        if (inputsCard != null && inputsCard.getChildCount() > 0
                && inputsCard.getChildAt(0) instanceof LinearLayout) {
            LinearLayout head = (LinearLayout) inputsCard.getChildAt(0);
            if (head.getChildCount() > 1 && head.getChildAt(1) instanceof TextView) {
                ((TextView) head.getChildAt(1)).setText(english ? "Inputs" : "உள்ளீடுகள்");
            }
        }
        navTargets.clear(); // force the chips to be rebuilt in the new language
        rebuildNav();
    }

    private void setStyle(CalendarChartView.Style style) {
        chartStyle = style;
        refreshChoices();
        reportView.updateChartStyle(chartStyle);
    }

    private void refreshChoices() {
        NativeUi.styleChoice(languageTamil, !englishResult);
        NativeUi.styleChoice(languageEnglish, englishResult);
        NativeUi.styleCompactChoice(styleSouth, chartStyle == CalendarChartView.Style.SOUTH);
        NativeUi.styleCompactChoice(styleNorth, chartStyle == CalendarChartView.Style.NORTH);
        NativeUi.styleCompactChoice(styleEast, chartStyle == CalendarChartView.Style.EAST);
    }

    private void refreshJanmaSpinners() {
        suppressSpinners = true;
        List<String> rasis = new ArrayList<>();
        for (int i = 0; i < 12; i++) rasis.add(englishResult ? RASI_EN[i] : RASI_TA[i]);
        setItems(rasiSpinner, rasis, janmaRasi);
        List<Integer> stars = starsInRasi(janmaRasi);
        List<String> starLabels = new ArrayList<>();
        for (int s : stars) starLabels.add(englishResult ? STAR_EN[s] : STAR_TA[s]);
        setItems(starSpinner, starLabels, Math.max(0, stars.indexOf(janmaStar)));
        List<Integer> padas = padasInRasi(janmaStar, janmaRasi);
        List<String> padaLabels = new ArrayList<>();
        padaLabels.add(englishResult ? "All padas" : "அனைத்து பாதங்களும்");
        for (int p : padas) padaLabels.add((englishResult ? "Pada " : "பாதம் ") + p);
        setItems(padaSpinner, padaLabels, janmaPada == 0 ? 0 : Math.max(0, padas.indexOf(janmaPada) + 1));
        rasiSpinner.post(() -> suppressSpinners = false);
    }

    /** Nakshatras that have at least one pada inside the Rasi (each pada is 3°20′). */
    private static List<Integer> starsInRasi(int rasi) {
        List<Integer> out = new ArrayList<>();
        for (int star = 0; star < 27; star++) if (!padasInRasi(star, rasi).isEmpty()) out.add(star);
        return out;
    }

    private static List<Integer> padasInRasi(int star, int rasi) {
        List<Integer> out = new ArrayList<>();
        for (int pada = 1; pada <= 4; pada++) {
            int startUnits = star * 4 + (pada - 1); // units of 3°20′; one Rasi = 9 units
            if (startUnits / 9 == rasi) out.add(pada);
        }
        return out;
    }

    // ------------------------------------------------------------------ widgets

    private interface Pick { void on(int position); }

    private AdapterView.OnItemSelectedListener listener(Pick pick) {
        return new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                // Programmatic adapter refreshes are ignored; every handler also ignores an unchanged value.
                if (suppressSpinners) return;
                pick.on(position);
            }
            @Override public void onNothingSelected(AdapterView<?> parent) { }
        };
    }

    private Spinner spinner(LinearLayout parent) {
        Spinner s = new Spinner(this);
        NativeUi.styleSpinnerBox(s);
        LinearLayout.LayoutParams lp = CalendarReportView.matchWrap();
        lp.topMargin = dp(4);
        parent.addView(s, lp);
        return s;
    }

    private void setItems(Spinner s, List<String> items, int selection) {
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, items);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        s.setAdapter(adapter);
        if (selection >= 0 && selection < items.size()) s.setSelection(selection, false);
    }

    private static List<String> list(JSONArray array) {
        List<String> out = new ArrayList<>();
        for (int i = 0; array != null && i < array.length(); i++) out.add(array.optString(i));
        return out;
    }

    private static List<String> list(String... values) {
        List<String> out = new ArrayList<>();
        for (String v : values) out.add(v);
        return out;
    }

    private void caption(String value) {
        TextView c = text(value, 13, true);
        NativeUi.styleLabel(c);
        page.addView(c);
    }

    private void panelCaption(LinearLayout panel, String value) {
        TextView c = text(value, 13, true);
        NativeUi.styleLabel(c);
        panel.addView(c);
    }

    private LinearLayout choiceRow(LinearLayout parent) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        parent.addView(row, CalendarReportView.matchWrap());
        return row;
    }

    private Button choice(LinearLayout row, String label, Runnable action) {
        Button button = new Button(this);
        button.setText(label);
        button.setOnClickListener(view -> action.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lp.setMargins(dp(4), dp(4), dp(4), dp(4));
        row.addView(button, lp);
        return button;
    }

    private EditText field(LinearLayout parent, String label, String initial) {
        TextView caption = text(label, 13, true);
        NativeUi.styleLabel(caption);
        parent.addView(caption);
        EditText input = new EditText(this);
        NativeUi.styleField(input);
        input.setText(initial);
        parent.addView(input, CalendarReportView.matchWrap());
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

    private LinearLayout.LayoutParams wrap() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
        return lp;
    }

    private String formatNow(String pattern, String zoneId) {
        String id = zoneId == null || zoneId.trim().isEmpty() ? DEFAULT_TIMEZONE : zoneId.trim();
        TimeZone selectedZone = TimeZone.getTimeZone(id);
        if ("GMT".equals(selectedZone.getID()) && !"GMT".equalsIgnoreCase(id)) selectedZone = TimeZone.getTimeZone(DEFAULT_TIMEZONE);
        SimpleDateFormat formatter = new SimpleDateFormat(pattern, Locale.US);
        formatter.setTimeZone(selectedZone);
        return formatter.format(new Date());
    }

    private boolean isActivityActive() {
        return !destroyed && !isFinishing() && !isDestroyed();
    }

    private int dp(float value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private String rootMessage(Throwable error) {
        Throwable value = error;
        while (value.getCause() != null) value = value.getCause();
        String message = String.valueOf(value.getMessage());
        int newline = message.indexOf('\n');
        return (newline < 0 ? message : message.substring(0, newline)).replace("Uncaught Error: ", "");
    }

    private void restoreUiState(Bundle state) {
        suppressPlaceWatcher = true;
        suppressLocationFields = true;
        suppressLiveInputWatcher = true;
        date.setText(state.getString("calendar.date", date.getText().toString()));
        time.setText(state.getString("calendar.time", time.getText().toString()));
        place.setText(state.getString("calendar.place", place.getText().toString()));
        latitude.setText(state.getString("calendar.latitude", latitude.getText().toString()));
        longitude.setText(state.getString("calendar.longitude", longitude.getText().toString()));
        timezone.setText(state.getString("calendar.timezone", timezone.getText().toString()));
        suppressPlaceWatcher = false;
        suppressLocationFields = false;
        suppressLiveInputWatcher = false;
        englishResult = state.getBoolean("calendar.english", false);
        String savedStyle = state.getString("calendar.chartStyle", CalendarChartView.Style.SOUTH.name());
        try { chartStyle = CalendarChartView.Style.valueOf(savedStyle); } catch (IllegalArgumentException ignored) { chartStyle = CalendarChartView.Style.SOUTH; }
        liveMode = state.getBoolean("calendar.liveMode", true);
        autoJanma = state.getBoolean("calendar.autoJanma", true);
        useSunrise = state.getBoolean("calendar.useSunrise", false);
        janmaRasi = state.getInt("calendar.janmaRasi", janmaRasi);
        janmaStar = state.getInt("calendar.janmaStar", janmaStar);
        janmaPada = state.getInt("calendar.janmaPada", janmaPada);
        muhurthamCategory = state.getString("calendar.muhurthamCategory", muhurthamCategory);
        muhurthamEvent = state.getString("calendar.muhurthamEvent", muhurthamEvent);
        palanRasi = state.getInt("calendar.palanRasi", palanRasi);
        palanPeriod = Math.max(0, Math.min(PALAN_PERIODS.length - 1, state.getInt("calendar.palanPeriod", palanPeriod)));
        palanOffset = Math.max(-1, Math.min(1, state.getInt("calendar.palanOffset", palanOffset)));
        try { profileValues = new JSONObject(state.getString("calendar.profileValues", "{}")); } catch (Exception ignored) { profileValues = new JSONObject(); }
        selectedPlace = state.getString("calendar.selectedPlace", "");
        restoredScrollY = state.getInt("calendar.scrollY", 0);
        refreshChoices();
        refreshJanmaSpinners();
        refreshCalculateEnabled();
    }

    @Override protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (date != null) outState.putString("calendar.date", date.getText().toString());
        if (time != null) outState.putString("calendar.time", time.getText().toString());
        if (place != null) outState.putString("calendar.place", place.getText().toString());
        if (latitude != null) outState.putString("calendar.latitude", latitude.getText().toString());
        if (longitude != null) outState.putString("calendar.longitude", longitude.getText().toString());
        if (timezone != null) outState.putString("calendar.timezone", timezone.getText().toString());
        outState.putBoolean("calendar.english", englishResult);
        outState.putString("calendar.chartStyle", chartStyle.name());
        outState.putBoolean("calendar.liveMode", liveMode);
        outState.putBoolean("calendar.autoJanma", autoJanma);
        outState.putBoolean("calendar.useSunrise", useSunrise);
        outState.putInt("calendar.janmaRasi", janmaRasi);
        outState.putInt("calendar.janmaStar", janmaStar);
        outState.putInt("calendar.janmaPada", janmaPada);
        outState.putString("calendar.muhurthamCategory", muhurthamCategory);
        outState.putString("calendar.muhurthamEvent", muhurthamEvent);
        outState.putString("calendar.profileValues", profileValues.toString());
        outState.putString("calendar.selectedPlace", selectedPlace);
        outState.putInt("calendar.palanRasi", palanRasi);
        outState.putInt("calendar.palanPeriod", palanPeriod);
        outState.putInt("calendar.palanOffset", palanOffset);
        outState.putInt("calendar.scrollY", scrollView == null ? 0 : scrollView.getScrollY());
    }

    @Override protected void onDestroy() {
        destroyed = true;
        reportRequest++;
        monthRequest++;
        catalogRequest++;
        muhurthamRequest++;
        palanRequest++;
        if (pendingReportRefresh != null && scrollView != null) scrollView.removeCallbacks(pendingReportRefresh);
        cancelPlaceSearchTask();
        locationWorker.shutdownNow();
        onlineLocationWorker.shutdownNow();
        // The calculation runtime is process-wide (SmvCalendarApp) and stays warm for the next
        // launch, so it is deliberately not closed here.
        runtime = null;
        super.onDestroy();
    }
}
