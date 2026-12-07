package in.smvastroservices.horoscope;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.os.Bundle;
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
    private TextView status, output, authStatus;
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
        name = field(page, "ஜாதகப் பெயர் / Native Name", "");
        date = field(page, "பிறந்த தேதி / Birth date (DD/MM/YYYY)", "31/07/1992");
        time = field(page, "பிறந்த நேரம் / Birth time", "10:05:25 PM");
        NativeInputParser.attachDateMask(date);
        NativeInputParser.attachTimeMask(time);
        locationSearch = field(page, "பிறந்த இடம் / Search Birth Location", "");
        locationSearch.setHint("Type city, town or village");
        locationSearchButton = new Button(this);
        locationSearchButton.setText("Search Location / இடத்தைத் தேடு");
        NativeUi.styleButton(locationSearchButton);
        locationSearchButton.setOnClickListener(view -> searchBirthLocation());
        page.addView(locationSearchButton, params());
        locationStatus = text("பிறந்த இடத்தைத் தேடி தேர்வு செய்யவும்.", 13, false);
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
        status.setText("முழுமையான ஜாதகக் கணக்கீடு நடைபெறுகிறது…");
        try {
            JSONObject input = NativeInputParser.createInput(date.getText().toString(),
                    time.getText().toString(), latitude.getText().toString(),
                    longitude.getText().toString(), timezone.getText().toString(), "ta",
                    name.getText().toString());
            runtime.calculate(input).whenComplete((result, error) -> runOnUiThread(() -> {
                calculate.setEnabled(true);
                if (error != null) {
                    status.setText("கணக்கீடு தோல்வியடைந்தது");
                    output.setText(rootMessage(error));
                    return;
                }
                status.setText("ஜாதகக் கணக்கீடு முடிந்தது • Offline");
                JSONObject utc = result.optJSONObject("utcContext");
                if (utc != null) {
                    utcStatus.setText("பிறந்த இட Timezone: " + utc.optString("timezone") +
                            "\nUTC Offset: " + utc.optString("utcOffsetLabel") +
                            "\nUTC Date & Time: " + utc.optString("utcDateTime"));
                }
                output.setText(formatResult(result));
            }));
        } catch (Exception error) {
            calculate.setEnabled(true);
            Toast.makeText(this, error.getMessage(), Toast.LENGTH_LONG).show();
            status.setText("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும்.");
        }
    }

    private String formatResult(JSONObject result) {
        JSONObject chart = result.optJSONObject("chart");
        StringBuilder text = new StringBuilder("SMV HOROSCOPE REPORT\n");
        if (chart == null) {
            text.append("Complete horoscope chart is unavailable.\n");
            appendJsonValue(result, text, 0);
            return text.toString();
        }

        String nativeName = chart.optString("nativeName");
        if (!nativeName.isEmpty()) text.append("பெயர்: ").append(nativeName).append("\n");
        JSONObject lagna = chart.optJSONObject("lagna");
        text.append("\nலக்னம்\n");
        if (lagna != null) {
            text.append("ராசி: ").append(lagna.optString("rasi")).append("\n")
                    .append("பாகை: ").append(lagna.optString("degree")).append("\n")
                    .append("நட்சத்திரம்: ").append(lagna.optString("nakshatra"))
                    .append("  பாதம்: ").append(lagna.optString("pada")).append("\n")
                    .append("நவாம்சம்: ").append(lagna.optString("navamsa")).append("\n");
        }

        text.append("\nகிரக நிலைகள்\n");
        JSONArray planets = chart.optJSONArray("planets");
        if (planets != null) {
            for (int i = 0; i < planets.length(); i++) {
                JSONObject planet = planets.optJSONObject(i);
                if (planet == null) continue;
                text.append(planet.optString("name")).append("  ")
                        .append(planet.optString("rasi")).append("  ")
                        .append(planet.optString("degree")).append("  ")
                        .append(planet.optString("nakshatra")).append(" ")
                        .append(planet.optString("pada")).append("  ")
                        .append("பாவம் ").append(planet.optString("bhava"));
                if (planet.optBoolean("retrograde")) text.append("  (வ) ");
                text.append("\n");
            }
        }

        text.append("\nசட்பலம்\n");
        if (planets != null) {
            for (int i = 0; i < planets.length(); i++) {
                JSONObject planet = planets.optJSONObject(i);
                if (planet == null) continue;
                JSONObject strength = planet.optJSONObject("strength6");
                if (strength == null || !strength.optBoolean("available")) continue;
                text.append(planet.optString("name")).append(": ")
                        .append("விரூபம் ").append(strength.optString("totalVirupa"))
                        .append("  ரூபம் ").append(strength.optString("totalRupa"))
                        .append("  விகிதம் ").append(strength.optString("ratio"));
                if (!strength.isNull("rankText")) text.append("  ").append(strength.optString("rankText"));
                text.append("\n");
                JSONObject components = strength.optJSONObject("components");
                if (components != null) appendJsonValue(components, text, 1);
            }
        }

        JSONObject bhavaBala = chart.optJSONObject("bhavaBala");
        if (bhavaBala != null) {
            text.append("\nபாவ பலம் (ஸ்ரீபதி)\n");
            appendJsonValue(bhavaBala, text, 0);
        }

        JSONObject birthPanchang = result.optJSONObject("birthPanchang");
        if (birthPanchang != null) {
            text.append("\nபிறப்பு பஞ்சாங்கம்\n");
            appendJsonValue(birthPanchang, text, 0);
        }

        JSONObject phase4 = result.optJSONObject("phase4");
        if (phase4 != null) {
            text.append("\nவிம்சோத்தரி தசை விவரங்கள்\n");
            appendJsonValue(phase4, text, 0);
        }

        text.append("\nமுழு கணக்கீட்டு விவரங்கள்\n");
        appendJsonValue(result, text, 0);
        return text.toString();
    }

    // Render every field returned by the existing full calculation engine as
    // readable native text; do not dump a single opaque JSON string.
    private void appendJsonValue(Object value, StringBuilder out, int depth) {
        String indent = new String(new char[Math.min(depth, 8)]).replace('\0', ' ');
        if (value instanceof JSONObject) {
            JSONObject object = (JSONObject) value;
            java.util.Iterator<String> keys = object.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                Object child = object.opt(key);
                if (child == null || child == JSONObject.NULL) continue;
                String label = key.replaceAll("([a-z])([A-Z])", "$1 $2");
                if (child instanceof JSONObject || child instanceof JSONArray) {
                    out.append("\n").append(indent).append(label).append("\n");
                    appendJsonValue(child, out, depth + 1);
                } else {
                    out.append(indent).append(label).append(": ").append(String.valueOf(child)).append("\n");
                }
            }
        } else if (value instanceof JSONArray) {
            JSONArray array = (JSONArray) value;
            for (int i = 0; i < array.length(); i++) {
                Object child = array.opt(i);
                if (child == null || child == JSONObject.NULL) continue;
                if (child instanceof JSONObject || child instanceof JSONArray) {
                    out.append(indent).append("• ").append(i + 1).append("\n");
                    appendJsonValue(child, out, depth + 1);
                } else {
                    out.append(indent).append("• ").append(String.valueOf(child)).append("\n");
                }
            }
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
        locationWorker.shutdownNow();
        if (runtime != null) runtime.close();
        super.onDestroy();
    }
}
