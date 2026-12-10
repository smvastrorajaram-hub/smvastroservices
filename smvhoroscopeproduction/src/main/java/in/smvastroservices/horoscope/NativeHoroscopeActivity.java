package in.smvastroservices.horoscope;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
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
    private SmvNativeCalculationRuntime runtime;
    private LinearLayout page;
    private EditText name, date, time, latitude, longitude, timezone;
    private EditText accountName, accountPhone, accountEmail, accountPassword, locationSearch;
    private LinearLayout registrationFields;
    private Button registerAction, registerSubmit, locationSearchButton;
    private TextView locationStatus, utcStatus;
    private Button utcPreviewButton;
    private Button calculate, authLogout;
    private TextView status, authStatus;
    private LinearLayout output;
    private String sessionToken = "", sessionUid = "", sessionRole = "";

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
        page.setBackgroundColor(Color.rgb(255, 246, 229));
        scroll.setBackgroundColor(Color.rgb(255, 246, 229));
        scroll.addView(page);
        addHoroscopeHeader(page);
        heading("Firebase கணக்கு / Firebase Account");
        accountEmail = field(page, "Email / மின்னஞ்சல்", "");
        accountPassword = field(page, "Password / கடவுச்சொல்", "");
        accountPassword.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
        authStatus = text("Login செய்யாமல் Offline ஜாதகக் கணக்கீட்டைத் தொடரலாம். Saved reports மற்றும் கணக்கு அம்சங்களுக்கு Login செய்யவும்.", 13, false);
        styleHoroscopeStatus(authStatus);
        page.addView(authStatus);
        addActionButton(page, "Login / உள்நுழை", this::loginAccount);
        registerAction = new Button(this);
        registerAction.setText("Register / புதிய கணக்கு");
        styleHoroscopeButton(registerAction);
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
        styleHoroscopeButton(registerSubmit);
        registerSubmit.setOnClickListener(view -> registerAccount());
        registrationFields.addView(registerSubmit, params());
        page.addView(registrationFields, params());
        addActionButton(page, "Forgot Password / கடவுச்சொல் மறந்துவிட்டதா?", this::requestPasswordReset);
        authLogout = new Button(this);
        authLogout.setText("Logout / வெளியேறு");
        styleHoroscopeButton(authLogout);
        authLogout.setVisibility(android.view.View.GONE);
        authLogout.setOnClickListener(view -> logoutAccount());
        page.addView(authLogout, params());
        NativeUi.addGap(page, this, 16);
        heading("ஜாதகக் கணிப்பு / Create Horoscope");
        name = field(page, "ஜாதகப் பெயர் / Native Name", "");
        date = field(page, "பிறந்த தேதி / Birth date (DD/MM/YYYY)", "31/07/1992");
        time = field(page, "பிறந்த நேரம் / Birth time", "10:05:25 PM");
        NativeInputParser.attachDateMask(date);
        NativeInputParser.attachTimeMask(time);
        locationSearch = field(page, "பிறந்த இடம் / Search Birth Location", "");
        locationSearch.setHint("Type city, town or village");
        locationSearchButton = new Button(this);
        locationSearchButton.setText("Search Location / இடத்தைத் தேடு");
        styleHoroscopeButton(locationSearchButton);
        locationSearchButton.setOnClickListener(view -> searchBirthLocation());
        page.addView(locationSearchButton, params());
        locationStatus = text("பிறந்த இடத்தைத் தேடி தேர்வு செய்யவும்.", 13, false);
        styleHoroscopeStatus(locationStatus);
        page.addView(locationStatus, params());
        heading("UTC நேர மாற்றம் / UTC Time");
        utcStatus = text("பிறந்த இடம் தேர்வு செய்த பிறகு, பிறந்த தேதி மற்றும் நேரத்திற்கான UTC விவரம் இங்கே காட்டப்படும்.", 14, false);
        styleHoroscopePanel(utcStatus);
        page.addView(utcStatus, params());
        utcPreviewButton = new Button(this);
        utcPreviewButton.setText("Show UTC Time / UTC நேரத்தைக் காட்டு");
        styleHoroscopeButton(utcPreviewButton);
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
        calculate = new Button(this);
        calculate.setText("ஜாதகம் கணக்கிடு  •  Calculate");
        styleHoroscopeButton(calculate);
        calculate.setEnabled(false);
        page.addView(calculate, params());
        status = text("கணக்கீட்டு இயந்திரம் தயாராகிறது…", 14, false);
        styleHoroscopeStatus(status);
        NativeUi.addGap(page, this, 12);
        page.addView(status);
        output = new LinearLayout(this);
        output.setOrientation(LinearLayout.VERTICAL);
        output.setVisibility(View.GONE);
        page.addView(output, params());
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
        status.setText("அடிப்படை ஜாதகம் • நான்கு கட்டங்கள், அட்டவணைகள், விம்சோத்தரி தசை கணக்கிடப்படுகிறது…");
        try {
            JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                    time.getText().toString(), latitude.getText().toString(),
                    longitude.getText().toString(), timezone.getText().toString(), "ta",
                    name.getText().toString());
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                calculate.setEnabled(true);
                if (error != null) {
                    status.setText("கணக்கீடு தோல்வியடைந்தது");
                    output.removeAllViews();
                    output.setVisibility(View.VISIBLE);
                    addResultSection("கணக்கீட்டில் பிழை / Calculation Error", rootMessage(error));
                    return;
                }
                status.setText("அடிப்படை ஜாதகம் முடிந்தது • முழுமையாக Offline");
                JSONObject utc = result.optJSONObject("utcContext");
                if (utc != null) {
                    utcStatus.setText("பிறந்த இட Timezone: " + utc.optString("timezone") +
                            "\nUTC Offset: " + utc.optString("utcOffsetLabel") +
                            "\nUTC Date & Time: " + utc.optString("utcDateTime"));
                }
                renderBasicResult(result);
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
            status.setText("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும்.");
        }
    }

    private void renderBasicResult(JSONObject result) {
        output.removeAllViews();
        output.setVisibility(View.VISIBLE);
        JSONObject chart = result.optJSONObject("chart");
        if (chart == null) {
            addResultSection("அடிப்படை ஜாதகம்", "கணக்கீட்டு முடிவில் D1 chart கிடைக்கவில்லை.");
            return;
        }

        JSONObject lagna = chart.optJSONObject("lagna");
        JSONObject birth = chart.optJSONObject("birth");
        String nativeName = chart.optString("nativeName", name.getText().toString().trim());
        String birthDate = birth == null ? date.getText().toString() : birth.optString("date", "");
        String birthTime = birth == null ? time.getText().toString() : birth.optString("time", "");
        String placeName = locationSearch.getText().toString().trim();
        StringBuilder identity = new StringBuilder();
        if (!nativeName.isEmpty()) identity.append("பெயர் / Name: ").append(nativeName).append("\n");
        identity.append("பிறந்த தேதி / Date: ").append(birthDate)
                .append("\nபிறந்த நேரம் / Time: ").append(birthTime);
        if (!placeName.isEmpty()) identity.append("\nபிறந்த இடம் / Place: ").append(placeName);
        JSONObject utc = result.optJSONObject("utcContext");
        if (utc != null) identity.append("\nUTC Offset: ").append(utc.optString("utcOffsetLabel"))
                .append("\nUTC Date & Time: ").append(utc.optString("utcDateTime"));
        addResultSection("SMV HOROSCOPE • அடிப்படை ஜாதகம்", identity.toString());

        String moonRasi = chart.optString("moonRasi", "");
        String moonNakshatra = chart.optString("moonNakshatra", "");
        String moonPada = chart.optString("moonPada", "");
        StringBuilder summary = new StringBuilder();
        if (lagna != null) {
            summary.append("லக்னம்: ").append(lagna.optString("rasi"))
                    .append("  ").append(lagna.optString("degree"))
                    .append("\nநட்சத்திரம்: ").append(lagna.optString("nakshatra"))
                    .append(" • பாதம் ").append(lagna.optString("pada"))
                    .append("\nநவாம்ச லக்னம்: ").append(lagna.optString("navamsa"));
        }
        if (!moonRasi.isEmpty()) summary.append("\n\nசந்திர ராசி: ").append(moonRasi);
        if (!moonNakshatra.isEmpty()) summary.append("\nசந்திர நட்சத்திரம்: ").append(moonNakshatra)
                .append(" • பாதம் ").append(moonPada);
        summary.append("\nஅயனாம்சம்: ").append(chart.optString("ayanamsa"))
                .append("° • ").append(chart.optString("ayanamsaName", "Lahiri"))
                .append("\nராசி முறை: நிராயணம் • பாவ முறை: ஸ்ரீபதி");
        addResultSection("லக்னம் & சந்திரன் / Lagna & Moon", summary.toString());

        addPanchangSection("பிறப்பு பஞ்சாங்கம் / Birth Panchang", result.optJSONObject("birthPanchang"));
        addSouthIndianChart("ராசிக் கட்டம் (D-1) / Rasi Chart", chart, false);
        addSouthIndianChart("நவாம்சக் கட்டம் (D-9) / Navamsa Chart", chart, true);
        addBhavaChart(chart);
        addSouthIndianChart("தற்போதைய கோச்சாரக் கட்டம் / Current Transit Chart",
                result.optJSONObject("transit"), false);
        addPlanetPositions(chart);
        addBhavaTable(chart.optJSONArray("bhavas"), chart.optJSONArray("planets"));
        addPlanetStrength(chart.optJSONArray("planets"));
        addShadbala(chart.optJSONArray("planets"));
        addBhavaBala(chart.optJSONObject("bhavaBala"));
        addTransitSummary(result.optJSONObject("transit"));
        addVimshottariDasa(chart.optJSONObject("dashas"));
        addResultSection("கணக்கீட்டு முறை / Calculation Engine",
                "Local Swiss Ephemeris WASM + bundled ephemeris files\n" +
                "Internet is not used for horoscope calculation.\n" +
                "Basic Calculation: D1 / D9 / Graha / Sripati Bhava / Shadbala / Bhava Bala / Panchang / Vimshottari Dasa.\n" +
                "Advanced Analysis and Special Dasa / prediction reports are excluded.");
    }

    private void addVimshottariDasa(JSONObject dashas) {
        LinearLayout card = newResultCard("விம்சோத்தரி தசா / Vimshottari Dasha");
        if (dashas == null) {
            addResultRow(card, "நிலை / Status", "விம்சோத்தரி தசா தரவு கிடைக்கவில்லை / Dasha data is unavailable.");
            return;
        }

        JSONObject current = dashas.optJSONObject("current");
        JSONObject currentMaha = current == null ? null : current.optJSONObject("mahadasha");
        JSONObject currentAntar = current == null ? null : current.optJSONObject("antardasha");
        JSONObject currentPratyantar = current == null ? null : current.optJSONObject("pratyantardasha");

        addResultRow(card, "பிறப்பு தசை இருப்பு / Balance at birth",
                dashas.optString("balanceYears", "—") + " years");
        addResultRow(card, "ஆண்டு கணக்கீடு / Year convention", dashas.optString("yearConvention", "—"));
        addResultRow(card, "▶ நடப்பு மகாதசை / CURRENT MAHADASHA",
                dasaCurrentLabel(currentMaha), currentMaha != null);
        addResultRow(card, "▶ நடப்பு புக்தி / CURRENT ANTARDASHA",
                dasaCurrentLabel(currentAntar), currentAntar != null);
        addResultRow(card, "▶ நடப்பு அந்தரம் / CURRENT PRATYANTARDASHA",
                dasaCurrentLabel(currentPratyantar), currentPratyantar != null);
        addResultRow(card, "கணக்கீட்டு தேதி / Reference date",
                current == null ? "—" : current.optString("referenceDate", "—"));

        JSONArray periods = dashas.optJSONArray("periods");
        if (periods == null || periods.length() == 0) {
            addResultRow(card, "மகாதசைகள் / Mahadashas", "தசைக் கால அட்டவணை கிடைக்கவில்லை / No periods available.");
            return;
        }

        TextView hint = text("நடப்பு மகாதசை தானாகத் திறக்கும். ஒவ்வொரு மகாதசையையும் தொட்டால் புக்திகள்; புக்தியைத் தொட்டால் அந்தரங்கள் தெரியும்.",
                12, false);
        hint.setTextColor(Color.rgb(105, 65, 35));
        hint.setPadding(0, dp(5), 0, dp(10));
        card.addView(hint, params());

        for (int i = 0; i < periods.length(); i++) {
            final int mahadashaNumber = i + 1;
            JSONObject period = periods.optJSONObject(i);
            if (period == null) continue;
            boolean activeMaha = isCurrentDasa(period, currentMaha);
            String lord = displayDasaLord(period.optString("lord"));
            String start = period.optString("start", "—");
            String end = period.optString("end", "—");
            String activeTag = activeMaha ? "  ▶ நடப்பு / CURRENT" : "";
            TextView mahadashaHeader = text((activeMaha ? "▼  " : "＋  ") +
                    mahadashaNumber + ". " + lord + activeTag + "\n" + start + " – " + end, 14, true);
            styleDasaHeader(mahadashaHeader, activeMaha, false);

            LinearLayout mahadashaDetails = new LinearLayout(this);
            mahadashaDetails.setOrientation(LinearLayout.VERTICAL);
            mahadashaDetails.setPadding(dp(9), dp(7), dp(5), dp(8));
            mahadashaDetails.setVisibility(activeMaha ? View.VISIBLE : View.GONE);

            JSONArray antardashas = period.optJSONArray("antardashas");
            if (antardashas == null || antardashas.length() == 0) {
                addResultRow(mahadashaDetails, "புக்தி / Antardasha", "தரவு இல்லை / Unavailable");
            } else {
                for (int j = 0; j < antardashas.length(); j++) {
                    JSONObject antar = antardashas.optJSONObject(j);
                    if (antar == null) continue;
                    boolean activeAntar = isCurrentDasa(antar, currentAntar);
                    String antarLord = displayDasaLord(antar.optString("lord"));
                    String antarStart = antar.optString("start", "—");
                    String antarEnd = antar.optString("end", "—");
                    String antarTag = activeAntar ? "  ▶ நடப்பு புக்தி / CURRENT" : "";
                    TextView antarHeader = text((activeAntar ? "▼  " : "＋  ") +
                            antarLord + antarTag + "\n" + antarStart + " – " + antarEnd, 13, true);
                    styleDasaHeader(antarHeader, activeAntar, true);

                    LinearLayout pratyantarDetails = new LinearLayout(this);
                    pratyantarDetails.setOrientation(LinearLayout.VERTICAL);
                    pratyantarDetails.setPadding(dp(10), dp(3), dp(4), dp(7));
                    pratyantarDetails.setVisibility(activeAntar ? View.VISIBLE : View.GONE);
                    JSONArray pratyantars = antar.optJSONArray("pratyantars");
                    if (pratyantars == null || pratyantars.length() == 0) {
                        addResultRow(pratyantarDetails, "பிரத்யந்தரம் / Pratyantardasha", "தரவு இல்லை / Unavailable");
                    } else {
                        for (int k = 0; k < pratyantars.length(); k++) {
                            JSONObject sub = pratyantars.optJSONObject(k);
                            if (sub == null) continue;
                            boolean activePratyantar = isCurrentDasa(sub, currentPratyantar);
                            addResultRow(pratyantarDetails, displayDasaLord(sub.optString("lord")),
                                    sub.optString("start", "—") + " – " + sub.optString("end", "—") +
                                            (activePratyantar ? "\n▶ நடப்பு அந்தரம் / CURRENT PRATYANTARDASHA" : ""),
                                    activePratyantar);
                        }
                    }
                    antarHeader.setOnClickListener(view -> {
                        boolean show = pratyantarDetails.getVisibility() != View.VISIBLE;
                        pratyantarDetails.setVisibility(show ? View.VISIBLE : View.GONE);
                        antarHeader.setText((show ? "▼  " : "＋  ") + antarLord +
                                (activeAntar ? "  ▶ நடப்பு புக்தி / CURRENT" : "") +
                                "\n" + antarStart + " – " + antarEnd);
                    });
                    mahadashaDetails.addView(antarHeader, params());
                    mahadashaDetails.addView(pratyantarDetails, params());
                }
            }

            mahadashaHeader.setOnClickListener(view -> {
                boolean show = mahadashaDetails.getVisibility() != View.VISIBLE;
                mahadashaDetails.setVisibility(show ? View.VISIBLE : View.GONE);
                mahadashaHeader.setText((show ? "▼  " : "＋  ") + mahadashaNumber + ". " + lord +
                        (activeMaha ? "  ▶ நடப்பு / CURRENT" : "") + "\n" + start + " – " + end);
            });
            LinearLayout.LayoutParams headerLp = params();
            headerLp.bottomMargin = dp(5);
            card.addView(mahadashaHeader, headerLp);
            card.addView(mahadashaDetails, params());
        }
    }

    private boolean isCurrentDasa(JSONObject period, JSONObject currentPeriod) {
        if (period == null || currentPeriod == null) return false;
        return period.optString("lord").equals(currentPeriod.optString("lord")) &&
                period.optString("start").equals(currentPeriod.optString("start")) &&
                period.optString("end").equals(currentPeriod.optString("end"));
    }

    private void styleDasaHeader(TextView view, boolean active, boolean antardasha) {
        GradientDrawable background;
        if (active) {
            background = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                    new int[]{Color.rgb(112, 13, 37), Color.rgb(163, 25, 53)});
            background.setStroke(dp(2), Color.rgb(222, 175, 72));
            view.setTextColor(Color.rgb(255, 235, 178));
        } else if (antardasha) {
            background = new GradientDrawable();
            background.setColor(Color.rgb(255, 239, 196));
            background.setStroke(dp(1), Color.rgb(211, 169, 84));
            view.setTextColor(Color.rgb(111, 35, 40));
        } else {
            background = new GradientDrawable();
            background.setColor(Color.rgb(255, 251, 240));
            background.setStroke(dp(1), Color.rgb(204, 174, 119));
            view.setTextColor(Color.rgb(92, 39, 35));
        }
        background.setCornerRadius(dp(10));
        view.setBackground(background);
        view.setPadding(dp(12), dp(10), dp(10), dp(10));
        view.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        view.setClickable(true);
        view.setFocusable(true);
    }

    private String dasaCurrentLabel(JSONObject period) {
        if (period == null) return "—";
        return displayDasaLord(period.optString("lord")) + "  •  " +
                period.optString("start", "—") + " – " + period.optString("end", "—");
    }

    private String displayDasaLord(String lord) {
        if (lord == null) return "—";
        switch (lord.trim()) {
            case "சூரியன்": case "Sun": return "சூரியன் / Sun";
            case "சந்திரன்": case "Moon": return "சந்திரன் / Moon";
            case "செவ்வாய்": case "Mars": return "செவ்வாய் / Mars";
            case "புதன்": case "Mercury": return "புதன் / Mercury";
            case "குரு": case "Jupiter": return "குரு / Jupiter";
            case "சுக்கிரன்": case "Venus": return "சுக்கிரன் / Venus";
            case "சனி": case "Saturn": return "சனி / Saturn";
            case "ராகு": case "Rahu": return "ராகு / Rahu";
            case "கேது": case "Ketu": return "கேது / Ketu";
            default: return lord;
        }
    }

    private LinearLayout newResultCard(String heading) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(13), dp(14), dp(14));
        GradientDrawable background = new GradientDrawable();
        background.setColor(Color.rgb(255, 253, 247));
        background.setCornerRadius(dp(17));
        background.setStroke(dp(1), Color.rgb(218, 181, 111));
        card.setBackground(background);
        TextView title = text(heading, 17, true);
        title.setTextColor(Color.rgb(111, 20, 43));
        title.setTypeface(Typeface.SERIF, Typeface.BOLD);
        title.setPadding(0, 0, 0, dp(9));
        card.addView(title, params());
        LinearLayout.LayoutParams lp = params();
        lp.bottomMargin = dp(13);
        output.addView(card, lp);
        return card;
    }

    private void addResultSection(String heading, String body) {
        LinearLayout card = newResultCard(heading);
        TextView value = text(body == null || body.isEmpty() ? "—" : body, 14, false);
        value.setTextColor(Color.rgb(68, 48, 38));
        value.setLineSpacing(dp(3), 1.05f);
        card.addView(value, params());
    }

    private void addResultRow(LinearLayout card, String label, String value) {
        addResultRow(card, label, value, false);
    }

    private void addResultRow(LinearLayout card, String label, String value, boolean highlighted) {
        if (value == null || value.trim().isEmpty() || "null".equals(value)) value = "—";
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setPadding(dp(10), dp(7), dp(10), dp(7));
        if (highlighted) {
            GradientDrawable active = new GradientDrawable();
            active.setColor(Color.rgb(255, 238, 190));
            active.setCornerRadius(dp(8));
            active.setStroke(dp(1), Color.rgb(204, 155, 48));
            row.setBackground(active);
        }

        TextView left = text(label, 13, true);
        left.setTextColor(highlighted ? Color.rgb(119, 22, 40) : Color.rgb(107, 54, 39));
        left.setGravity(Gravity.START);
        left.setPadding(0, dp(2), 0, dp(4));
        TextView right = text(value, 14, false);
        right.setTextColor(Color.rgb(68, 48, 38));
        right.setGravity(Gravity.START);
        right.setLineSpacing(dp(3), 1.04f);
        right.setPadding(0, dp(1), 0, dp(3));
        row.addView(left, params());
        row.addView(right, params());
        LinearLayout.LayoutParams rowLp = params();
        rowLp.bottomMargin = dp(3);
        card.addView(row, rowLp);

        View divider = new View(this);
        divider.setBackgroundColor(Color.rgb(229, 207, 165));
        LinearLayout.LayoutParams dividerLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(1));
        dividerLp.topMargin = dp(2);
        dividerLp.bottomMargin = dp(3);
        card.addView(divider, dividerLp);
    }

    private String valueText(JSONObject object, String key) {
        if (object == null || object.isNull(key)) return "—";
        Object value = object.opt(key);
        if (value instanceof JSONObject) {
            JSONObject nested = (JSONObject) value;
            return nested.optString("name", nested.optString("rasi", nested.optString("sign",
                    nested.optString("label", nested.optString("value", "—")))));
        }
        return String.valueOf(value);
    }

    private void addPanchangSection(String heading, JSONObject panchang) {
        if (panchang == null) return;
        LinearLayout card = newResultCard(heading);
        addResultRow(card, "கிழமை / Vara", valueText(panchang, "vara"));
        JSONObject tithi = panchang.optJSONObject("tithi");
        if (tithi != null) {
            addResultRow(card, "திதி / Tithi", valueText(tithi, "name") + " • " + valueText(tithi, "half"));
            addResultRow(card, "திதி காலம்", valueText(tithi, "start") + " – " + valueText(tithi, "end"));
        }
        JSONObject nakshatra = panchang.optJSONObject("nakshatra");
        if (nakshatra != null) {
            addResultRow(card, "நட்சத்திரம்", valueText(nakshatra, "name") + " • பாதம் " + valueText(nakshatra, "pada"));
            addResultRow(card, "நட்சத்திர காலம்", valueText(nakshatra, "start") + " – " + valueText(nakshatra, "end"));
        }
        JSONObject yoga = panchang.optJSONObject("yoga");
        if (yoga != null) {
            addResultRow(card, "யோகம் / Yoga", valueText(yoga, "name"));
            addResultRow(card, "யோக காலம்", valueText(yoga, "start") + " – " + valueText(yoga, "end"));
        }
        JSONObject karana = panchang.optJSONObject("karana");
        if (karana != null) addResultRow(card, "கரணம் / Karana", valueText(karana, "name"));
        addResultRow(card, "சூரிய ராசி", valueText(panchang, "solarSign"));
        addResultRow(card, "சந்திர ராசி", valueText(panchang, "moonSign"));
        addResultRow(card, "சூரிய உதயம்", valueText(panchang, "sunrise"));
        addResultRow(card, "சூரிய அஸ்தமனம்", valueText(panchang, "sunset"));
        addResultRow(card, "ராகு காலம்", valueText(panchang, "rahuKalam"));
        addResultRow(card, "எமகண்டம்", valueText(panchang, "yamagandam"));
        addResultRow(card, "குளிகை", valueText(panchang, "gulikai"));
        Object nalla = panchang.opt("nallaNeram");
        if (nalla instanceof JSONArray) {
            JSONArray ranges = (JSONArray) nalla;
            StringBuilder value = new StringBuilder();
            for (int i = 0; i < ranges.length(); i++) {
                if (i > 0) value.append(", ");
                value.append(ranges.optString(i));
            }
            addResultRow(card, "நல்ல நேரம்", value.toString());
        }
        JSONObject solar = panchang.optJSONObject("tamilSolar");
        if (solar != null) addResultRow(card, "தமிழ் மாதம் / நாள்",
                valueText(solar, "monthTa") + " – " + valueText(solar, "day"));
    }

    private void addSouthIndianChart(String heading, JSONObject chart, boolean navamsa) {
        if (chart == null) return;
        LinearLayout card = newResultCard(heading);
        JSONObject lagna = chart.optJSONObject("lagna");
        String lagnaSign;
        if (navamsa) {
            JSONObject navamsaData = chart.optJSONObject("navamsa");
            lagnaSign = valueText(navamsaData, "lagna");
            if ("—".equals(lagnaSign)) lagnaSign = valueText(lagna, "navamsa");
        } else {
            lagnaSign = valueText(lagna, "rasi");
        }
        int lagnaIndex = rasiIndex(lagnaSign);
        JSONArray planets = chart.optJSONArray("planets");
        int[][] layout = {
                {11, 0, 1, 2},
                {10, -1, -1, 3},
                {9, -1, -1, 4},
                {8, 7, 6, 5}
        };
        for (int rowIndex = 0; rowIndex < 4; rowIndex++) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            if (rowIndex == 1 || rowIndex == 2) {
                addRasiChartCell(row, layout[rowIndex][0], lagnaIndex, planets, navamsa, chart, 1f);
                addChartCentreCell(row, navamsa ? "SMV HOROSCOPE\nNAVAMSA D-9" : "SMV HOROSCOPE\nRASI D-1",
                        rowIndex == 1, 2f);
                addRasiChartCell(row, layout[rowIndex][3], lagnaIndex, planets, navamsa, chart, 1f);
            } else {
                for (int column = 0; column < 4; column++) {
                    addRasiChartCell(row, layout[rowIndex][column], lagnaIndex, planets, navamsa, chart, 1f);
                }
            }
            LinearLayout.LayoutParams rowLp = params();
            rowLp.bottomMargin = dp(2);
            card.addView(row, rowLp);
        }
    }

    private void addRasiChartCell(LinearLayout row, int signIndex, int lagnaIndex,
                                  JSONArray planets, boolean navamsa, JSONObject chart, float weight) {
        String[] signs = {"மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
                "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"};
        LinearLayout cell = new LinearLayout(this);
        cell.setOrientation(LinearLayout.VERTICAL);
        cell.setGravity(Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        cell.setPadding(dp(3), dp(7), dp(3), dp(5));
        cell.setBackground(chartCellBackground(false));
        cell.setMinimumHeight(dp(90));

        TextView signLabel = text(signs[signIndex], 11, true);
        signLabel.setTextColor(Color.rgb(100, 49, 34));
        signLabel.setGravity(Gravity.CENTER);
        signLabel.setPadding(0, 0, 0, dp(3));
        cell.addView(signLabel, params());

        String house = lagnaIndex < 0 ? "" :
                (signIndex == lagnaIndex ? "லக்னம் / ASC" :
                        String.valueOf((signIndex - lagnaIndex + 12) % 12 + 1));
        TextView houseLabel = text(house, 10, true);
        houseLabel.setTextColor(signIndex == lagnaIndex ? Color.rgb(163, 22, 54) : Color.rgb(130, 98, 65));
        houseLabel.setGravity(Gravity.CENTER);
        houseLabel.setPadding(0, 0, 0, dp(2));
        cell.addView(houseLabel, params());

        StringBuilder names = new StringBuilder();
        if (planets != null) {
            for (int i = 0; i < planets.length(); i++) {
                JSONObject planet = planets.optJSONObject(i);
                if (planet == null || "லக்னம்".equals(planet.optString("name"))) continue;
                String planetSign = navamsa ? valueText(planet, "navamsa") : valueText(planet, "rasi");
                if (rasiIndex(planetSign) != signIndex) continue;
                if (names.length() > 0) names.append("  ");
                names.append(shortPlanetName(planet.optString("name")));
                if (planet.optBoolean("retrograde")) names.append("(வ)");
            }
        }
        if (!navamsa) {
            JSONObject upagrahas = chart.optJSONObject("upagrahas");
            JSONObject maandi = upagrahas == null ? null : upagrahas.optJSONObject("maandi");
            if (maandi != null && rasiIndex(valueText(maandi, "rasi")) == signIndex) {
                if (names.length() > 0) names.append("  ");
                names.append("மா");
            }
        }
        TextView grahas = text(names.length() == 0 ? " " : names.toString(), 12, true);
        grahas.setTextColor(Color.rgb(158, 30, 43));
        grahas.setGravity(Gravity.CENTER);
        grahas.setPadding(0, dp(1), 0, 0);
        cell.addView(grahas, params());

        LinearLayout.LayoutParams cellLp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, weight);
        cellLp.setMargins(dp(1), dp(1), dp(1), dp(1));
        row.addView(cell, cellLp);
    }

    private void addChartCentreCell(LinearLayout row, String caption, boolean showCaption, float weight) {
        LinearLayout cell = new LinearLayout(this);
        cell.setOrientation(LinearLayout.VERTICAL);
        cell.setGravity(Gravity.CENTER);
        cell.setPadding(dp(4), dp(6), dp(4), dp(6));
        cell.setMinimumHeight(dp(90));
        cell.setBackground(chartCellBackground(true));
        if (showCaption) {
            TextView title = text(caption, 13, true);
            title.setTextColor(Color.rgb(119, 26, 43));
            title.setGravity(Gravity.CENTER);
            cell.addView(title, params());
        }
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, weight);
        lp.setMargins(dp(1), dp(1), dp(1), dp(1));
        row.addView(cell, lp);
    }

    private void addBhavaChart(JSONObject chart) {
        JSONArray bhavas = chart.optJSONArray("bhavas");
        JSONArray planets = chart.optJSONArray("planets");
        if (bhavas == null) return;
        int[] signByHouse = new int[13];
        java.util.Arrays.fill(signByHouse, -1);
        String[] housesBySign = new String[12];
        String[] planetsBySign = new String[12];
        for (int i = 0; i < 12; i++) {
            housesBySign[i] = "";
            planetsBySign[i] = "";
        }
        for (int i = 0; i < bhavas.length(); i++) {
            JSONObject bhava = bhavas.optJSONObject(i);
            if (bhava == null) continue;
            int house = bhava.optInt("house", i + 1);
            int sign = bhava.has("rasiIndex") ? bhava.optInt("rasiIndex", -1) : rasiIndex(bhava.optString("rasi"));
            if (house < 1 || house > 12 || sign < 0 || sign > 11) continue;
            signByHouse[house] = sign;
            if (!housesBySign[sign].isEmpty()) housesBySign[sign] += " / ";
            housesBySign[sign] += romanHouse(house);
        }
        if (planets != null) {
            for (int i = 0; i < planets.length(); i++) {
                JSONObject planet = planets.optJSONObject(i);
                if (planet == null) continue;
                int house = planet.optInt("bhava", -1);
                int sign = house >= 1 && house <= 12 ? signByHouse[house] : -1;
                if (sign < 0) continue;
                if (!planetsBySign[sign].isEmpty()) planetsBySign[sign] += "  ";
                planetsBySign[sign] += shortPlanetName(planet.optString("name"));
                if (planet.optBoolean("retrograde")) planetsBySign[sign] += "(வ)";
            }
        }
        JSONObject lagna = chart.optJSONObject("lagna");
        int lagnaHouseSign = signByHouse[1] >= 0 ? signByHouse[1] :
                rasiIndex(lagna == null ? "" : lagna.optString("rasi"));

        LinearLayout card = newResultCard("பாவகக் கட்டம் / Sripati Bhava Chalit Chart");
        int[][] layout = {
                {11, 0, 1, 2},
                {10, -1, -1, 3},
                {9, -1, -1, 4},
                {8, 7, 6, 5}
        };
        String[] signs = {"மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
                "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"};
        for (int rowIndex = 0; rowIndex < 4; rowIndex++) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            int[] positions = layout[rowIndex];
            if (rowIndex == 1 || rowIndex == 2) {
                addBhavaChartCell(row, positions[0], signs, housesBySign, planetsBySign,
                        lagnaHouseSign, 1f);
                addChartCentreCell(row, "SMV HOROSCOPE\nSRIPATI BHAVA", rowIndex == 1, 2f);
                addBhavaChartCell(row, positions[3], signs, housesBySign, planetsBySign,
                        lagnaHouseSign, 1f);
            } else {
                for (int sign : positions) {
                    addBhavaChartCell(row, sign, signs, housesBySign, planetsBySign,
                            lagnaHouseSign, 1f);
                }
            }
            LinearLayout.LayoutParams rowLp = params();
            rowLp.bottomMargin = dp(2);
            card.addView(row, rowLp);
        }
    }

    private void addBhavaChartCell(LinearLayout row, int sign, String[] signs,
                                   String[] housesBySign, String[] planetsBySign,
                                   int lagnaHouseSign, float weight) {
        LinearLayout cell = new LinearLayout(this);
        cell.setOrientation(LinearLayout.VERTICAL);
        cell.setGravity(Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        cell.setPadding(dp(3), dp(7), dp(3), dp(5));
        cell.setMinimumHeight(dp(90));
        cell.setBackground(chartCellBackground(false));

        TextView signLabel = text(signs[sign], 11, true);
        signLabel.setTextColor(Color.rgb(100, 49, 34));
        signLabel.setGravity(Gravity.CENTER);
        cell.addView(signLabel, params());
        TextView houses = text(housesBySign[sign].isEmpty() ? "—" : housesBySign[sign], 10, true);
        houses.setTextColor(sign == lagnaHouseSign ? Color.rgb(163, 22, 54) : Color.rgb(130, 98, 65));
        houses.setGravity(Gravity.CENTER);
        cell.addView(houses, params());
        if (!planetsBySign[sign].isEmpty()) {
            TextView grahas = text(planetsBySign[sign], 12, true);
            grahas.setTextColor(Color.rgb(158, 30, 43));
            grahas.setGravity(Gravity.CENTER);
            cell.addView(grahas, params());
        }
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, weight);
        lp.setMargins(dp(1), dp(1), dp(1), dp(1));
        row.addView(cell, lp);
    }

    private String romanHouse(int house) {
        String[] romans = {"I", "II", "III", "IV", "V", "VI",
                "VII", "VIII", "IX", "X", "XI", "XII"};
        return house >= 1 && house <= 12 ? romans[house - 1] : "—";
    }

    private GradientDrawable chartCellBackground(boolean centre) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(centre ? Color.rgb(255, 247, 226) : Color.rgb(255, 252, 243));
        drawable.setCornerRadius(dp(5));
        drawable.setStroke(dp(1), Color.rgb(170, 141, 104));
        return drawable;
    }

    private int rasiIndex(String value) {
        String[] tamil = {"மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
                "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"};
        String[] english = {"Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
                "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"};
        String name = value == null ? "" : value.trim();
        for (int i = 0; i < tamil.length; i++) {
            if (tamil[i].equals(name) || english[i].equalsIgnoreCase(name)) return i;
        }
        return -1;
    }

    private String shortPlanetName(String name) {
        if (name == null) return "—";
        switch (name) {
            case "சூரியன்": case "Sun": return "சூ";
            case "சந்திரன்": case "Moon": return "சந்";
            case "செவ்வாய்": case "Mars": return "செ";
            case "புதன்": case "Mercury": return "பு";
            case "குரு": case "Jupiter": return "கு";
            case "சுக்கிரன்": case "Venus": return "சு";
            case "சனி": case "Saturn": return "ச";
            case "ராகு": case "Rahu": return "ரா";
            case "கேது": case "Ketu": return "கே";
            case "மாந்தி": case "Maandi": return "மா";
            default: return name.length() > 4 ? name.substring(0, 4) : name;
        }
    }

    private void addPlanetPositions(JSONObject chart) {
        JSONArray planets = chart.optJSONArray("planets");
        LinearLayout card = newResultCard("கிரக நிலைகள் / Planetary Positions");
        JSONObject lagna = chart.optJSONObject("lagna");
        if (lagna != null) {
            addResultRow(card, "லக்னம் / Ascendant",
                    lagna.optString("rasi") + " • " + lagna.optString("degree") +
                    "\n" + lagna.optString("nakshatra") + " • பாதம் " + lagna.optString("pada"));
        }
        if (planets != null) {
            for (int i = 0; i < planets.length(); i++) {
                JSONObject planet = planets.optJSONObject(i);
                if (planet == null) continue;
                String title = planet.optString("name");
                if (planet.optBoolean("retrograde")) title += "  •  வக்கிரம்";
                String details = planet.optString("rasi") + "  " + planet.optString("degree") +
                        "\nநட்சத்திரம்: " + planet.optString("nakshatra") +
                        " • பாதம் " + planet.optString("pada") +
                        "\nநவாம்சம்: " + valueText(planet, "navamsa") +
                        " • பாவம்: " + planet.optString("bhava");
                addResultRow(card, title, details);
            }
        }
        JSONObject upagrahas = chart.optJSONObject("upagrahas");
        JSONObject maandi = upagrahas == null ? null : upagrahas.optJSONObject("maandi");
        if (maandi != null) {
            addResultRow(card, "மாந்தி / Maandi",
                    valueText(maandi, "rasi") + " • " + valueText(maandi, "degree") +
                    "\n" + valueText(maandi, "nakshatra") + " • பாதம் " + valueText(maandi, "pada"));
        }
    }

    private void addPlanetStrength(JSONArray planets) {
        if (planets == null) return;
        LinearLayout card = newResultCard("கிரக வலிமை & நிலை / Planetary Strength & State");
        for (int i = 0; i < planets.length(); i++) {
            JSONObject planet = planets.optJSONObject(i);
            if (planet == null) continue;
            JSONObject strength = planet.optJSONObject("strength");
            if (strength == null) strength = new JSONObject();
            String retrograde = planet.optBoolean("retrograde") ||
                    strength.optBoolean("retrograde") ? "ஆம்" : "இல்லை";
            String combustion = strength.optBoolean("combustion") ? "ஆம்" : "இல்லை";
            String distance = strength.has("sunDistance") ? strength.optString("sunDistance") + "°" : "—";
            String dignity = dignityText(planet, strength);
            String detail = "வக்கிரம்: " + retrograde +
                    " • அஸ்தமனம்: " + combustion +
                    "\nசூரிய தூரம்: " + distance +
                    " • ராசி நிலை: " + dignity;
            addResultRow(card, planet.optString("name"), detail);
        }
    }

    private String dignityText(JSONObject planet, JSONObject strength) {
        double longitude = planet.optDouble("longitude", Double.NaN);
        if (Double.isFinite(longitude)) {
            int sign = (int) Math.floor((((longitude % 360) + 360) % 360) / 30);
            double degree = ((longitude % 30) + 30) % 30;
            String name = planet.optString("name");
            int exalted = -1;
            int[] own = new int[0];
            int mulaSign = -1;
            double mulaEnd = 0;
            switch (name) {
                case "சூரியன்": exalted = 0; own = new int[]{4}; mulaSign = 4; mulaEnd = 20; break;
                case "சந்திரன்": exalted = 1; own = new int[]{3}; mulaSign = 1; mulaEnd = 4.5; break;
                case "செவ்வாய்": exalted = 9; own = new int[]{0, 7}; mulaSign = 0; mulaEnd = 12; break;
                case "புதன்": exalted = 5; own = new int[]{2, 5}; mulaSign = 5; mulaEnd = 20; break;
                case "குரு": exalted = 3; own = new int[]{8, 11}; mulaSign = 8; mulaEnd = 10; break;
                case "சுக்கிரன்": exalted = 11; own = new int[]{1, 6}; mulaSign = 6; mulaEnd = 15; break;
                case "சனி": exalted = 6; own = new int[]{9, 10}; mulaSign = 10; mulaEnd = 20; break;
                default: break;
            }
            if (sign == mulaSign && degree < mulaEnd) return "மூலத்திரிகோணம்";
            if (sign == exalted) return "உச்சம்";
            if (exalted >= 0 && sign == (exalted + 6) % 12) return "நீசம்";
            for (int owned : own) if (sign == owned) return "ஆட்சி";
        }
        if (strength.optBoolean("exalted")) return "உச்சம்";
        if (strength.optBoolean("debilitated")) return "நீசம்";
        if (strength.optBoolean("moolatrikona")) return "மூலத்திரிகோணம்";
        if (strength.optBoolean("ownSign")) return "ஆட்சி";
        return strength.optString("relationship", "—");
    }

    private void addBhavaTable(JSONArray bhavas, JSONArray planets) {
        if (bhavas == null) return;
        LinearLayout card = newResultCard("பாவ அட்டவணை / Sripati Bhava Table");
        for (int i = 0; i < bhavas.length(); i++) {
            JSONObject bhava = bhavas.optJSONObject(i);
            if (bhava == null) continue;
            int house = bhava.optInt("house", i + 1);
            String occupants = "";
            if (planets != null) {
                StringBuilder found = new StringBuilder();
                for (int p = 0; p < planets.length(); p++) {
                    JSONObject planet = planets.optJSONObject(p);
                    if (planet != null && planet.optInt("bhava", -1) == house) {
                        if (found.length() > 0) found.append(", ");
                        found.append(planet.optString("name"));
                    }
                }
                occupants = found.toString();
            }
            String detail = "ஆரம்பம்: " + cuspValue(bhava, "arambhaLongitude") +
                    "\nமத்தியம்: " + cuspValue(bhava, "madhyaLongitude") +
                    "\nமுடிவு: " + cuspValue(bhava, "antyaLongitude") +
                    "\nகிரகங்கள்: " + (occupants.isEmpty() ? "—" : occupants);
            addResultRow(card, "பாவம் " + house + " • " + bhava.optString("rasi"), detail);
        }
    }

    private String cuspValue(JSONObject bhava, String key) {
        double longitude = bhava.optDouble(key, Double.NaN);
        if (!Double.isFinite(longitude)) return "—";
        double normalized = ((longitude % 360) + 360) % 360;
        int sign = (int) Math.floor(normalized / 30);
        double degree = normalized - sign * 30;
        String[] signs = {"மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி",
                "துலாம்", "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"};
        return signs[sign] + " " + String.format(Locale.US, "%.4f°", degree);
    }

    private void addShadbala(JSONArray planets) {
        if (planets == null) return;
        LinearLayout card = newResultCard("ஷட்பலம் / Six-component Shadbala");
        boolean found = false;
        String[] sthanaKeys = {"uccha", "saptavargaja", "ojayugma", "kendradi", "drekkana"};
        String[] sthanaLabels = {"உச்சம்", "சப்தவர்க்கஜம்", "ஓஜ-யுக்மம்", "கேந்திராதி", "த்ரேக்காணம்"};
        String[] kalaKeys = {"natonnatha", "paksha", "tribhaga", "abda", "masa", "vara", "hora", "ayana"};
        String[] kalaLabels = {"நதோன்னதம்", "பக்ஷம்", "த்ரிபாகம்", "அப்தம்", "மாஸம்", "வாரம்", "ஹோரா", "அயனம்"};
        for (int i = 0; i < planets.length(); i++) {
            JSONObject planet = planets.optJSONObject(i);
            JSONObject strength = planet == null ? null : planet.optJSONObject("strength6");
            if (strength == null || !strength.optBoolean("available")) continue;
            found = true;
            JSONObject components = strength.optJSONObject("components");
            JSONObject sthana = components == null ? null : components.optJSONObject("sthana");
            JSONObject kala = components == null ? null : components.optJSONObject("kala");
            StringBuilder detail = new StringBuilder();
            detail.append("மொத்த ஷட்பலம்: ").append(valueText(strength, "totalVirupa"))
                    .append(" விரூபம் • ").append(valueText(strength, "totalRupa")).append(" ரூபா")
                    .append("\nதேவையான விரூபம்: ").append(valueText(strength, "requiredVirupa"))
                    .append(" • விகிதம்: ").append(valueText(strength, "ratio"))
                    .append(" • தரவரிசை: ").append(valueText(strength, "rankText"));
            StringBuilder sthanaDetail = new StringBuilder("ஸ்தான பலம்: ");
            for (int k = 0; k < sthanaKeys.length; k++) {
                if (k > 0) sthanaDetail.append(" • ");
                sthanaDetail.append(sthanaLabels[k]).append(" ").append(valueText(sthana, sthanaKeys[k]));
            }
            sthanaDetail.append("\nமொத்தம்: ").append(valueText(sthana, "total"));
            StringBuilder kalaDetail = new StringBuilder("கால பலம்: ");
            for (int k = 0; k < kalaKeys.length; k++) {
                if (k > 0) kalaDetail.append(" • ");
                kalaDetail.append(kalaLabels[k]).append(" ").append(valueText(kala, kalaKeys[k]));
            }
            kalaDetail.append("\nமொத்தம்: ").append(valueText(kala, "total"));
            detail.append("\n").append(sthanaDetail).append("\n").append("திக் பலம்: ")
                    .append(valueText(components, "dig"))
                    .append("\n").append(kalaDetail)
                    .append("\nசேஷ்டா பலம்: ").append(valueText(components, "cheshta"))
                    .append(" • நைசர்கிக பலம்: ").append(valueText(components, "naisargika"))
                    .append(" • த்ரிக் பலம்: ").append(valueText(components, "drik"));
            addResultRow(card, planet.optString("name"), detail.toString());
        }
        if (!found) addResultRow(card, "Shadbala", "இந்த chart-இல் தனித்த Shadbala தரவு கிடைக்கவில்லை.");
    }

    private void addBhavaBala(JSONObject bhavaBala) {
        if (bhavaBala == null) return;
        LinearLayout card = newResultCard("பாவ பலம் / Bhava Bala");
        JSONArray rows = bhavaBala.optJSONArray("rows");
        if (rows == null || rows.length() == 0) {
            addResultRow(card, "நிலை", bhavaBala.optString("reason", "தரவு கிடைக்கவில்லை."));
            return;
        }
        addResultRow(card, "பிறப்பு நேர வகை", valueText(bhavaBala.optJSONObject("birthPeriod"), "kind"));
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            String value = "பாவ மத்தியம்: " + row.optString("signName") +
                    " • அதிபதி: " + row.optString("lord") +
                    "\nதிக் பலம்: " + row.optString("digBalaVirupa") +
                    " • பார்வை காலாண்டு மாற்றம்: " + row.optString("aspectQuarterAdjustmentVirupa") +
                    "\nகுரு/புதன் த்ரிக் பலம்: " + row.optString("jupiterMercuryDrikBalaVirupa") +
                    " • பாவாதிபதி ஷட்பலம்: " + row.optString("lordShadbalaVirupa") +
                    "\nகிரக இருப்பு மாற்றம்: " + row.optString("occupantAdjustmentVirupa") +
                    " • நேரச் சேர்க்கை: " + row.optString("timeBonusVirupa") +
                    "\nமொத்த விரூபம்: " + row.optString("totalVirupa") +
                    " • ரூபம்: " + row.optString("totalRupa");
            JSONArray aspects = row.optJSONArray("aspects");
            if (aspects != null && aspects.length() > 0) {
                StringBuilder evidence = new StringBuilder("\nபார்வை கிரகங்கள்: ");
                for (int j = 0; j < aspects.length(); j++) {
                    JSONObject aspect = aspects.optJSONObject(j);
                    if (aspect == null) continue;
                    if (j > 0) evidence.append(", ");
                    evidence.append(aspect.optString("planet")).append(" ")
                            .append(aspect.optString("virupa"))
                            .append(aspect.optBoolean("benefic") ? " (சுப)" : " (பாப)");
                }
                value += evidence.toString();
            }
            addResultRow(card, "பாவம் " + row.optString("house"), value);
        }
    }

    private void addTransitSummary(JSONObject transit) {
        if (transit == null) return;
        LinearLayout card = newResultCard("தற்போதைய கிரக நிலை / Current Transit");
        addResultRow(card, "தற்போதைய லக்னம் / Transit Lagna", valueText(transit.optJSONObject("lagna"), "rasi"));
        JSONArray planets = transit.optJSONArray("planets");
        if (planets == null) return;
        for (int i = 0; i < planets.length(); i++) {
            JSONObject planet = planets.optJSONObject(i);
            if (planet == null) continue;
            String detail = planet.optString("rasi") + " • " + planet.optString("degree") +
                    "\n" + planet.optString("nakshatra") + " • பாதம் " + planet.optString("pada");
            if (planet.optBoolean("retrograde")) detail += " • வக்கிரம்";
            addResultRow(card, planet.optString("name"), detail);
        }
    }

    private EditText hiddenValue(String value) {
        EditText input = new EditText(this);
        input.setText(value);
        input.setVisibility(android.view.View.GONE);
        page.addView(input, params());
        return input;
    }

    private void searchBirthLocation() {
        String query = locationSearch.getText().toString().trim();
        if (query.length() < 2) {
            locationStatus.setText("குறைந்தது 2 எழுத்துகள் உள்ளிடவும்.");
            return;
        }
        locationStatus.setText("இடங்கள் தேடப்படுகின்றன…");
        locationSearchButton.setEnabled(false);
        locationWorker.execute(() -> {
            try {
                String address = LOCATION_BACKEND + "/api/locations/search?q="
                        + URLEncoder.encode(query, "UTF-8") + "&limit=30&lang=en";
                JSONObject response = get(address, null);
                JSONArray rows = response.optJSONArray("rows");
                if (!response.optBoolean("ok") || rows == null || rows.length() == 0) {
                    throw new Exception("இந்த இடத்திற்கு முடிவுகள் இல்லை. வேறு பெயரைத் தேடவும்.");
                }
                String[] labels = new String[rows.length()];
                for (int i = 0; i < rows.length(); i++) {
                    JSONObject row = rows.optJSONObject(i);
                    labels[i] = row == null ? "" : row.optString("place", "");
                }
                runOnUiThread(() -> {
                    locationSearchButton.setEnabled(true);
                    new AlertDialog.Builder(this)
                            .setTitle("Select Birth Location / பிறந்த இடத்தைத் தேர்வு செய்க")
                            .setItems(labels, (dialog, which) -> {
                                JSONObject selected = rows.optJSONObject(which);
                                if (selected != null) resolveBirthLocation(selected);
                            })
                            .setNegativeButton("Cancel", null)
                            .show();
                    locationStatus.setText("பட்டியலில் சரியான நகரம் / ஊரைத் தேர்வு செய்யவும்.");
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    locationSearchButton.setEnabled(true);
                    locationStatus.setText(error.getMessage() == null ? "இடத்தைத் தேட முடியவில்லை." : error.getMessage());
                });
            }
        });
    }

    private void resolveBirthLocation(JSONObject place) {
        double lat = place.optDouble("latitude", Double.NaN);
        double lon = place.optDouble("longitude", Double.NaN);
        if (Double.isNaN(lat) || Double.isInfinite(lat) || Double.isNaN(lon) || Double.isInfinite(lon)) {
            locationStatus.setText("தேர்ந்தெடுத்த இடத்தின் coordinates சரியாக இல்லை.");
            return;
        }
        locationStatus.setText("இடத்தின் Time Zone உறுதிப்படுத்தப்படுகிறது…");
        locationWorker.execute(() -> {
            try {
                String address = LOCATION_BACKEND + "/api/locations/timezone?lat="
                        + URLEncoder.encode(String.valueOf(lat), "UTF-8") + "&lng="
                        + URLEncoder.encode(String.valueOf(lon), "UTF-8");
                JSONObject zone = get(address, null);
                String zoneId = zone.optString("timezoneId", zone.optString("timezone", "")).trim();
                if (!zone.optBoolean("ok") || zoneId.isEmpty()) {
                    throw new Exception("இந்த இடத்திற்கான Time Zone கிடைக்கவில்லை. மீண்டும் தேடவும்.");
                }
                runOnUiThread(() -> {
                    latitude.setText(String.valueOf(lat));
                    longitude.setText(String.valueOf(lon));
                    timezone.setText(zoneId);
                    locationStatus.setText("தேர்வு செய்த இடம்: " + place.optString("place", "")
                            + "\\nTime Zone: " + zoneId);
                    previewUtcBirthTime();
                });
            } catch (Exception error) {
                runOnUiThread(() -> locationStatus.setText(error.getMessage() == null
                        ? "Time Zone பெற முடியவில்லை." : error.getMessage()));
            }
        });
    }

    private void addHoroscopeHeader(LinearLayout parent) {
        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.VERTICAL);
        header.setGravity(Gravity.CENTER_HORIZONTAL);
        header.setPadding(dp(18), dp(20), dp(18), dp(20));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{Color.rgb(111, 12, 35), Color.rgb(166, 24, 52)});
        bg.setCornerRadius(dp(22));
        bg.setStroke(dp(2), Color.rgb(224, 177, 71));
        header.setBackground(bg);

        TextView brand = text("✦  SMV • ஜாதகம்", 14, true);
        brand.setTextColor(Color.rgb(255, 219, 130));
        brand.setTypeface(Typeface.SERIF, Typeface.BOLD);
        brand.setGravity(Gravity.CENTER);
        header.addView(brand, params());

        TextView title = text("SMV HOROSCOPE", 27, true);
        title.setTextColor(Color.WHITE);
        title.setTypeface(Typeface.SERIF, Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, dp(7), 0, dp(5));
        header.addView(title, params());

        TextView subtitle = text("அடிப்படை ஜாதகம் • Website Basic Calculation • Native Offline", 14, false);
        subtitle.setTextColor(Color.rgb(255, 231, 181));
        subtitle.setGravity(Gravity.CENTER);
        subtitle.setLineSpacing(dp(2), 1.02f);
        header.addView(subtitle, params());

        View accent = new View(this);
        accent.setBackgroundColor(Color.rgb(224, 177, 71));
        LinearLayout.LayoutParams accentLp = new LinearLayout.LayoutParams(dp(50), dp(3));
        accentLp.topMargin = dp(13);
        header.addView(accent, accentLp);

        LinearLayout.LayoutParams headerLp = params();
        headerLp.bottomMargin = dp(17);
        parent.addView(header, headerLp);
    }

    private void styleHoroscopeButton(Button button) {
        button.setAllCaps(false);
        button.setTextColor(Color.rgb(255, 238, 196));
        button.setTextSize(16);
        button.setTypeface(Typeface.SERIF, Typeface.BOLD);
        button.setMinHeight(dp(52));
        button.setPadding(dp(15), dp(10), dp(15), dp(10));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{Color.rgb(119, 16, 39), Color.rgb(171, 26, 55)});
        bg.setCornerRadius(dp(15));
        bg.setStroke(dp(2), Color.rgb(220, 173, 69));
        button.setBackground(bg);
        button.setElevation(dp(2));
    }

    private void styleHoroscopeStatus(TextView view) {
        view.setTextColor(Color.rgb(101, 47, 34));
        view.setTextSize(14);
        view.setTypeface(Typeface.SERIF, Typeface.BOLD);
        view.setPadding(dp(13), dp(11), dp(13), dp(11));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.rgb(255, 239, 197));
        bg.setCornerRadius(dp(12));
        bg.setStroke(dp(1), Color.rgb(216, 174, 89));
        view.setBackground(bg);
    }

    private void styleHoroscopePanel(TextView view) {
        view.setTextColor(Color.rgb(76, 49, 37));
        view.setTextSize(14);
        view.setLineSpacing(dp(3), 1.04f);
        view.setPadding(dp(14), dp(13), dp(14), dp(13));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.rgb(255, 253, 247));
        bg.setCornerRadius(dp(14));
        bg.setStroke(dp(1), Color.rgb(216, 181, 118));
        view.setBackground(bg);
    }

    private EditText field(LinearLayout page, String label, String initial) {
        TextView caption = text(label, 13, true);
        caption.setTextColor(Color.rgb(92, 42, 34));
        caption.setTypeface(Typeface.SERIF, Typeface.BOLD);
        page.addView(caption);
        EditText input = new EditText(this);
        input.setTextColor(Color.rgb(62, 43, 34));
        input.setHintTextColor(Color.rgb(147, 121, 95));
        input.setTextSize(15);
        input.setPadding(dp(14), dp(11), dp(14), dp(11));
        input.setSingleLine(true);
        input.setMinHeight(dp(49));
        GradientDrawable inputBg = new GradientDrawable();
        inputBg.setColor(Color.rgb(255, 253, 247));
        inputBg.setCornerRadius(dp(14));
        inputBg.setStroke(dp(1), Color.rgb(211, 174, 99));
        input.setBackground(inputBg);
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
        TextView label = text(value, 18, true);
        label.setTextColor(Color.rgb(105, 29, 39));
        label.setTypeface(Typeface.SERIF, Typeface.BOLD);
        label.setPadding(0, dp(13), 0, dp(7));
        NativeUi.addGap(page, this, 8);
        page.addView(label);
    }

    private void addActionButton(LinearLayout parent, String label, Runnable action) {
        Button button = new Button(this);
        button.setText(label);
        styleHoroscopeButton(button);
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
        locationWorker.shutdownNow();
        if (runtime != null) runtime.close();
        super.onDestroy();
    }
}
