package in.smvastroservices.horoscope;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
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

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Marriage Matching (திருமணப் பொருத்தம்) screen. It lives next to the Horoscope form and shares its offline
 * calculation runtime. It contains only the Basic Nakshatra Porutham and the Deep Marriage Matching Analysis
 * (15-year forecast and the life results of both partners); no Horoscope analysis is shown here.
 */
final class MarriageMatchingScreen {
    static final int REQUEST_CREATE_BRIDE_MARRIAGE_PDF = 7422;
    static final int REQUEST_CREATE_GROOM_MARRIAGE_PDF = 7423;
    static final int REQUEST_CREATE_MARRIAGE_PDF = 7424;
    private static final Pattern DATE_TEXT = Pattern.compile("^(\\d{1,2})/(\\d{1,2})/(\\d{4})$");
    private static final int LIFE_CHUNK = 5;

    private static final String[] STAR_TA = {"அசுவினி", "பரணி", "கார்த்திகை", "ரோகிணி", "மிருகசீரிடம்", "திருவாதிரை",
            "புனர்பூசம்", "பூசம்", "ஆயில்யம்", "மகம்", "பூரம்", "உத்திரம்", "ஹஸ்தம்", "சித்திரை", "சுவாதி", "விசாகம்",
            "அனுஷம்", "கேட்டை", "மூலம்", "பூராடம்", "உத்திராடம்", "திருவோணம்", "அவிட்டம்", "சதயம்", "பூரட்டாதி",
            "உத்திரட்டாதி", "ரேவதி"};
    private static final String[] STAR_EN = {"Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
            "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati",
            "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta",
            "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"};
    private static final String[] RASI_TA = {"மேஷம்", "ரிஷபம்", "மிதுனம்", "கடகம்", "சிம்மம்", "கன்னி", "துலாம்",
            "விருச்சிகம்", "தனுசு", "மகரம்", "கும்பம்", "மீனம்"};
    private static final String[] RASI_EN = {"Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra",
            "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"};

    private final Activity activity;
    private final ScrollView scroll;
    private final LinearLayout host;
    private final MarriageReport report;
    private final LinearLayout resultHost;
    private SmvNativeCalculationRuntime runtime;

    private boolean english;
    private boolean includeLifeResults;
    private final boolean basicOnly;
    private boolean starMode;
    private Button languageTamil, languageEnglish, modeFull, modeStar, matchButton;
    private Button bridePdfButton, groomPdfButton, singlePdfButton;
    private LinearLayout pdfActions, singlePdfActions;
    private LinearLayout fullForm, starForm;
    private EditText brideName, brideDate, brideTime, groomName, groomDate, groomTime, forecastStart;
    private BirthPlacePicker bridePlace, groomPlace;
    private Spinner brideStar, brideRasi, groomStar, groomRasi;
    private final List<Integer> brideRasiValues = new ArrayList<>();
    private final List<Integer> groomRasiValues = new ArrayList<>();
    private TextView status;

    private JSONObject lastInput, lastResult, lastBrideLife, lastGroomLife;
    private long generation;

    MarriageMatchingScreen(Activity activity, ScrollView scroll, LinearLayout host,
                            boolean english, boolean includeLifeResults) {
        this(activity, scroll, host, english, includeLifeResults, false, false);
    }

    MarriageMatchingScreen(Activity activity, ScrollView scroll, LinearLayout host,
                            boolean english, boolean includeLifeResults,
                            boolean basicOnly, boolean initialStarMode) {
        this.activity = activity;
        this.scroll = scroll;
        this.host = host;
        this.english = english;
        this.includeLifeResults = includeLifeResults;
        this.basicOnly = basicOnly;
        this.starMode = initialStarMode;
        build();
        resultHost = new LinearLayout(activity);
        resultHost.setOrientation(LinearLayout.VERTICAL);
        resultHost.setVisibility(View.GONE);
        host.addView(resultHost, matchWrap());
        report = new MarriageReport(activity, resultHost);
        buildPdfButton();
        refreshChoices();
    }

    // ------------------------------------------------------------------ public hooks used by the Activity

    void setRuntime(SmvNativeCalculationRuntime value) {
        runtime = value;
        if (matchButton != null) matchButton.setEnabled(value != null);
        if (status != null && value != null && lastResult == null) {
            status.setText(t("தயார் • இணையமில்லா Swiss Ephemeris", "Ready • Offline Swiss Ephemeris"));
        }
    }

    void close() {
        generation++;
        if (bridePlace != null) bridePlace.close();
        if (groomPlace != null) groomPlace.close();
    }

    /** Android system Back returns from the result page to the existing input page. */
    boolean handleBackPressed() {
        if (resultHost == null || resultHost.getVisibility() != View.VISIBLE) return false;
        generation++;
        resultHost.setVisibility(View.GONE);
        setPdfButtonsVisibility(View.GONE);
        scroll.post(() -> scroll.smoothScrollTo(0, 0));
        return true;
    }

    /** Returns true when the request code belonged to this screen. */
    boolean handleActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQUEST_CREATE_BRIDE_MARRIAGE_PDF
                && requestCode != REQUEST_CREATE_GROOM_MARRIAGE_PDF
                && requestCode != REQUEST_CREATE_MARRIAGE_PDF) return false;
        if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) return true;
        if (requestCode == REQUEST_CREATE_MARRIAGE_PDF) {
            writePdf(data.getData(), (Boolean) null);
        } else {
            writePdf(data.getData(), requestCode == REQUEST_CREATE_BRIDE_MARRIAGE_PDF);
        }
        return true;
    }

    // ------------------------------------------------------------------ form

    private String t(String ta, String en) { return english ? en : ta; }

    private int dp(float value) { return NativeUi.dpValue(activity, value); }

    private void build() {
        NativeUi.addGap(host, activity, 4);
        TextView intro = new TextView(activity);
        intro.setText(basicOnly
                ? "அடிப்படை நட்சத்திரப் பொருத்தம். தேர்ந்தெடுத்த உள்ளீட்டு முறையில் இருவரின் விவரங்களையும் உள்ளிட்டு கணக்கிடவும்.\n"
                    + "Basic Nakshatra Porutham. Enter both partners' details using the selected input method and calculate."
                : "அடிப்படை நட்சத்திரப் பொருத்தம் + ஆழ்ந்த திருமணப் பொருத்த ஆய்வு (15 ஆண்டுக் கணிப்பு மற்றும் இருவரின் வாழ்க்கைப் பலன்கள்).\n"
                    + "Basic Nakshatra Porutham + Deep Marriage Matching Analysis (15-year forecast and life results of both partners).");
        intro.setTextSize(13);
        intro.setTextColor(NativeUi.MUTED);
        intro.setPadding(0, dp(2), 0, dp(6));
        host.addView(intro, matchWrap());

        TextView languageCaption = caption("பலன் மொழி / Result Language");
        host.addView(languageCaption);
        LinearLayout languageRow = choiceRow();
        languageTamil = choice(languageRow, "தமிழ்", () -> setLanguage(false));
        languageEnglish = choice(languageRow, "English", () -> setLanguage(true));

        TextView modeCaption = caption("பொருத்த முறை / Matching Method");
        host.addView(modeCaption);
        LinearLayout modeRow = choiceRow();
        modeFull = choice(modeRow, "பிறந்த விவரங்கள்\nBirth Details", () -> setStarMode(false));
        modeStar = choice(modeRow, "நட்சத்திரம் மட்டும்\nStar Only", () -> setStarMode(true));
        if (basicOnly) {
            modeCaption.setVisibility(View.GONE);
            modeRow.setVisibility(View.GONE);
        }

        fullForm = vertical();
        host.addView(fullForm, matchWrap());
        partnerHeading(fullForm, "மணமகள் / Bride");
        brideName = field(fullForm, "பெயர் / Name", "");
        brideDate = field(fullForm, "பிறந்த தேதி / Birth date (DD/MM/YYYY)", "DD/MM/YYYY");
        brideTime = field(fullForm, "பிறந்த நேரம் / Birth time", "HH:MM:SS");
        NativeInputParser.attachDateMask(brideDate);
        NativeInputParser.attachTimeMask(brideTime);
        bridePlace = new BirthPlacePicker(activity, fullForm, "பிறந்த இடம் / Birth Place", english);

        partnerHeading(fullForm, "மணமகன் / Groom");
        groomName = field(fullForm, "பெயர் / Name", "");
        groomDate = field(fullForm, "பிறந்த தேதி / Birth date (DD/MM/YYYY)", "DD/MM/YYYY");
        groomTime = field(fullForm, "பிறந்த நேரம் / Birth time", "HH:MM:SS");
        NativeInputParser.attachDateMask(groomDate);
        NativeInputParser.attachTimeMask(groomTime);
        groomPlace = new BirthPlacePicker(activity, fullForm, "பிறந்த இடம் / Birth Place", english);

        if (!basicOnly) {
            forecastStart = field(fullForm,
                    "15 ஆண்டுக் கணிப்பு தொடக்கம் (விருப்பம்) / Forecast start (optional, DD/MM/YYYY)", "DD/MM/YYYY");
            NativeInputParser.attachDateMask(forecastStart);
            TextView startNote = new TextView(activity);
            startNote.setText("காலியாக விட்டால் இன்றைய தேதியிலிருந்து 15 ஆண்டுகள் கணக்கிடப்படும். திருமணத் தேதி தெரிந்தால் அதை உள்ளிடலாம்.\n"
                    + "Left empty, the 15 years start today. Enter the wedding date if it is known.");
            startNote.setTextSize(12);
            startNote.setTextColor(NativeUi.MUTED);
            startNote.setPadding(0, dp(2), 0, dp(4));
            fullForm.addView(startNote, matchWrap());
        }

        starForm = vertical();
        starForm.setVisibility(View.GONE);
        host.addView(starForm, matchWrap());
        TextView starNote = new TextView(activity);
        starNote.setText(basicOnly
                ? "தேர்ந்தெடுத்த ராசி மற்றும் நட்சத்திரத்தின் அடிப்படையில் அடிப்படைப் பொருத்தம் மட்டும் கணக்கிடப்படும்.\n"
                    + "Only Basic Porutham is calculated from the selected Rasi and Nakshatra."
                : "நட்சத்திரம் மட்டும் முறையில் அடிப்படைப் பொருத்தம் மட்டுமே கிடைக்கும். ஆழ்ந்த ஆய்வுக்கும் 15 ஆண்டுக் கணிப்புக்கும் பிறந்த விவரங்களைப் பயன்படுத்தவும்.\n"
                    + "Star Only gives the basic Porutham only. Use Birth Details for the deep analysis and the 15-year forecast.");
        starNote.setTextSize(12);
        starNote.setTextColor(NativeUi.MUTED);
        starNote.setPadding(0, dp(4), 0, dp(4));
        starForm.addView(starNote, matchWrap());
        partnerHeading(starForm, "மணமகள் / Bride");
        brideStar = spinner(starForm, "நட்சத்திரம் / Nakshatra");
        brideRasi = spinner(starForm, "சந்திர ராசி / Moon sign");
        partnerHeading(starForm, "மணமகன் / Groom");
        groomStar = spinner(starForm, "நட்சத்திரம் / Nakshatra");
        groomRasi = spinner(starForm, "சந்திர ராசி / Moon sign");
        fillStarSpinner(brideStar);
        fillStarSpinner(groomStar);
        refreshRasi(brideStar, brideRasi, brideRasiValues);
        refreshRasi(groomStar, groomRasi, groomRasiValues);
        brideStar.setOnItemSelectedListener(new StarListener(brideStar, brideRasi, brideRasiValues));
        groomStar.setOnItemSelectedListener(new StarListener(groomStar, groomRasi, groomRasiValues));
        fullForm.setVisibility(starMode ? View.GONE : View.VISIBLE);
        starForm.setVisibility(starMode ? View.VISIBLE : View.GONE);

        matchButton = new Button(activity);
        matchButton.setText("பொருத்தம் பார்  •  Match");
        NativeUi.styleButton(matchButton);
        matchButton.setEnabled(false);
        LinearLayout.LayoutParams buttonParams = matchWrap();
        buttonParams.topMargin = dp(10);
        host.addView(matchButton, buttonParams);
        matchButton.setOnClickListener(view -> match());

        status = new TextView(activity);
        status.setText("கணக்கீட்டு இயந்திரம் தயாராகிறது…");
        NativeUi.styleStatus(status);
        LinearLayout.LayoutParams statusParams = matchWrap();
        statusParams.topMargin = dp(12);
        host.addView(status, statusParams);
    }

    private void buildPdfButton() {
        // Partner-specific PDFs are reserved for Marriage Predictions / Life Results.
        pdfActions = new LinearLayout(activity);
        pdfActions.setOrientation(LinearLayout.HORIZONTAL);
        pdfActions.setGravity(Gravity.CENTER);
        pdfActions.setVisibility(View.GONE);

        bridePdfButton = new Button(activity);
        bridePdfButton.setText("மணமகள் PDF\nBride PDF");
        NativeUi.styleButton(bridePdfButton);
        bridePdfButton.setTextSize(13);
        bridePdfButton.setMaxLines(2);
        bridePdfButton.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams brideParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        brideParams.setMargins(dp(2), dp(10), dp(4), dp(4));
        pdfActions.addView(bridePdfButton, brideParams);
        bridePdfButton.setOnClickListener(view -> requestPdf(true));

        groomPdfButton = new Button(activity);
        groomPdfButton.setText("மணமகன் PDF\nGroom PDF");
        NativeUi.styleButton(groomPdfButton);
        groomPdfButton.setTextSize(13);
        groomPdfButton.setMaxLines(2);
        groomPdfButton.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams groomParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        groomParams.setMargins(dp(4), dp(10), dp(2), dp(4));
        pdfActions.addView(groomPdfButton, groomParams);
        groomPdfButton.setOnClickListener(view -> requestPdf(false));
        host.addView(pdfActions, matchWrap());

        // Basic and Advanced Matching keep one combined PDF action, as before.
        singlePdfActions = new LinearLayout(activity);
        singlePdfActions.setOrientation(LinearLayout.VERTICAL);
        singlePdfActions.setVisibility(View.GONE);
        singlePdfButton = new Button(activity);
        singlePdfButton.setText("திருமணப் பொருத்த PDF\nMarriage Matching PDF");
        NativeUi.styleButton(singlePdfButton);
        singlePdfButton.setOnClickListener(view -> requestSinglePdf());
        LinearLayout.LayoutParams singleParams = matchWrap();
        singleParams.topMargin = dp(10);
        singlePdfActions.addView(singlePdfButton, singleParams);
        host.addView(singlePdfActions, matchWrap());
    }

    private void setPdfButtonsVisibility(int visibility) {
        if (visibility != View.VISIBLE) {
            if (pdfActions != null) pdfActions.setVisibility(visibility);
            if (singlePdfActions != null) singlePdfActions.setVisibility(visibility);
            return;
        }
        boolean partnerReports = includeLifeResults && lastResult != null
                && "full".equals(lastResult.optString("mode"));
        if (pdfActions != null) pdfActions.setVisibility(partnerReports ? View.VISIBLE : View.GONE);
        if (singlePdfActions != null) singlePdfActions.setVisibility(partnerReports ? View.GONE : View.VISIBLE);
    }

    private final class StarListener implements AdapterView.OnItemSelectedListener {
        private final Spinner star;
        private final Spinner rasi;
        private final List<Integer> values;

        StarListener(Spinner star, Spinner rasi, List<Integer> values) {
            this.star = star;
            this.rasi = rasi;
            this.values = values;
        }

        @Override public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
            refreshRasi(star, rasi, values);
        }

        @Override public void onNothingSelected(AdapterView<?> parent) {}
    }

    /** A Nakshatra spans 13°20'; it lies in one or two Rasis. Only those Rasis can be chosen for it. */
    private static List<Integer> validRasis(int star) {
        List<Integer> list = new ArrayList<>();
        for (int rasi = 0; rasi < 12; rasi++) {
            double overlap = Math.min((rasi + 1) * 30.0, (star + 1) * 360.0 / 27.0)
                    - Math.max(rasi * 30.0, star * 360.0 / 27.0);
            if (overlap > 1e-7) list.add(rasi);
        }
        return list;
    }

    private void refreshRasi(Spinner star, Spinner rasi, List<Integer> values) {
        int starIndex = Math.max(0, star.getSelectedItemPosition());
        int previous = values.isEmpty() || rasi.getSelectedItemPosition() < 0
                || rasi.getSelectedItemPosition() >= values.size() ? -1 : values.get(rasi.getSelectedItemPosition());
        values.clear();
        values.addAll(validRasis(starIndex));
        List<String> labels = new ArrayList<>();
        for (int value : values) labels.add(RASI_TA[value] + " / " + RASI_EN[value]);
        rasi.setAdapter(styledAdapter(labels));
        int keep = values.indexOf(previous);
        rasi.setSelection(keep >= 0 ? keep : 0);
    }

    private void fillStarSpinner(Spinner star) {
        List<String> labels = new ArrayList<>();
        for (int i = 0; i < STAR_TA.length; i++) labels.add(STAR_TA[i] + " / " + STAR_EN[i]);
        star.setAdapter(styledAdapter(labels));
    }

    private ArrayAdapter<String> styledAdapter(List<String> labels) {
        ArrayAdapter<String> adapter = new ArrayAdapter<String>(activity, android.R.layout.simple_spinner_item, labels) {
            @Override public View getView(int position, View convertView, ViewGroup parent) {
                TextView view = (TextView) super.getView(position, convertView, parent);
                styleSpinnerText(view, false);
                return view;
            }

            @Override public View getDropDownView(int position, View convertView, ViewGroup parent) {
                TextView view = (TextView) super.getDropDownView(position, convertView, parent);
                styleSpinnerText(view, true);
                return view;
            }
        };
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        return adapter;
    }

    private void styleSpinnerText(TextView view, boolean dropdown) {
        view.setTextColor(NativeUi.INK);
        view.setTextSize(15);
        view.setTypeface(Typeface.create("serif", Typeface.NORMAL));
        view.setPadding(dp(14), dp(dropdown ? 12 : 11), dp(14), dp(dropdown ? 12 : 11));
    }

    private Spinner spinner(LinearLayout parent, String label) {
        parent.addView(caption(label));
        Spinner spinner = new Spinner(activity);
        spinner.setBackground(NativeUi.inputBackground(activity));
        spinner.setMinimumHeight(dp(48));
        parent.addView(spinner, matchWrap());
        return spinner;
    }

    private TextView caption(String value) {
        TextView view = new TextView(activity);
        view.setText(value);
        view.setTextSize(13);
        view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        NativeUi.styleLabel(view);
        return view;
    }

    private void partnerHeading(LinearLayout parent, String value) {
        NativeUi.addGap(parent, activity, 10);
        TextView view = new TextView(activity);
        view.setText(value);
        view.setTextSize(18);
        view.setTextColor(Color.parseColor("#8E1B2E"));
        view.setTypeface(Typeface.create("serif", Typeface.BOLD));
        view.setGravity(Gravity.CENTER_HORIZONTAL);
        view.setPadding(0, dp(6), 0, dp(4));
        parent.addView(view, matchWrap());
    }

    private EditText field(LinearLayout parent, String label, String hint) {
        parent.addView(caption(label));
        EditText input = new EditText(activity);
        NativeUi.styleField(input);
        input.setHint(hint);
        parent.addView(input, matchWrap());
        return input;
    }

    private LinearLayout vertical() {
        LinearLayout box = new LinearLayout(activity);
        box.setOrientation(LinearLayout.VERTICAL);
        return box;
    }

    private LinearLayout choiceRow() {
        LinearLayout row = new LinearLayout(activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        host.addView(row, matchWrap());
        return row;
    }

    private Button choice(LinearLayout row, String label, Runnable action) {
        Button button = new Button(activity);
        button.setText(label);
        button.setMaxLines(2);
        button.setOnClickListener(view -> action.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        int gap = dp(4);
        lp.setMargins(gap, gap, gap, gap);
        row.addView(button, lp);
        return button;
    }

    private void refreshChoices() {
        NativeUi.styleChoice(languageTamil, !english);
        NativeUi.styleChoice(languageEnglish, english);
        NativeUi.styleChoice(modeFull, !starMode);
        NativeUi.styleChoice(modeStar, starMode);
        modeFull.setMaxLines(2);
        modeStar.setMaxLines(2);
        modeFull.setGravity(Gravity.CENTER);
        modeStar.setGravity(Gravity.CENTER);
    }

    private void setStarMode(boolean value) {
        if (starMode == value) return;
        starMode = value;
        fullForm.setVisibility(value ? View.GONE : View.VISIBLE);
        starForm.setVisibility(value ? View.VISIBLE : View.GONE);
        refreshChoices();
    }

    private void setLanguage(boolean value) {
        if (english == value) return;
        english = value;
        refreshChoices();
        bridePlace.setEnglish(value);
        groomPlace.setEnglish(value);
        if (lastInput != null && runtime != null) {
            // Same people, same moment: only the report language changes.
            try {
                lastInput.put("language", english ? "en" : "ta");
            } catch (Exception ignored) {
                // The key is a plain string; nothing can fail here.
            }
            run(lastInput, false);
        }
    }

    // ------------------------------------------------------------------ calculation

    private void match() {
        if (runtime == null) return;
        try {
            JSONObject input = starMode ? starInput() : fullInput();
            run(input, true);
        } catch (Exception error) {
            // A rejected date must never leave an earlier forecast visible as though it
            // belonged to the current input. Also invalidate any pending asynchronous result.
            generation++;
            lastResult = null;
            lastBrideLife = null;
            lastGroomLife = null;
            lastInput = null;
            resultHost.removeAllViews();
            resultHost.setVisibility(View.GONE);
            setPdfButtonsVisibility(View.GONE);
            matchButton.setEnabled(runtime != null);
            Toast.makeText(activity, String.valueOf(error.getMessage()), Toast.LENGTH_LONG).show();
            status.setText(error.getMessage() == null
                    ? t("உள்ளீட்டு விவரங்களைச் சரிபார்க்கவும்.", "Please check the entered details.")
                    : error.getMessage());
        }
    }

    private JSONObject starInput() throws Exception {
        if (brideRasiValues.isEmpty() || groomRasiValues.isEmpty()) {
            throw new IllegalArgumentException(t("நட்சத்திரத்தையும் ராசியையும் தேர்வு செய்யவும்.", "Choose the Nakshatra and Rasi."));
        }
        JSONObject bride = new JSONObject()
                .put("star", brideStar.getSelectedItemPosition())
                .put("rasi", brideRasiValues.get(Math.max(0, brideRasi.getSelectedItemPosition())));
        JSONObject groom = new JSONObject()
                .put("star", groomStar.getSelectedItemPosition())
                .put("rasi", groomRasiValues.get(Math.max(0, groomRasi.getSelectedItemPosition())));
        return new JSONObject().put("mode", "star").put("language", english ? "en" : "ta")
                .put("bride", bride).put("groom", groom);
    }

    private JSONObject fullInput() throws Exception {
        JSONObject bride = person(brideName, brideDate, brideTime, bridePlace, t("மணமகள்", "Bride"));
        JSONObject groom = person(groomName, groomDate, groomTime, groomPlace, t("மணமகன்", "Groom"));
        JSONObject input = new JSONObject().put("mode", basicOnly ? "basicBirth" : "full")
                .put("language", english ? "en" : "ta")
                .put("bride", bride).put("groom", groom)
                .put("refMs", localNoonUtc(System.currentTimeMillis()))
                .put("includeDeepSummary", basicOnly);
        if (!basicOnly && forecastStart != null) {
            String start = forecastStart.getText().toString().trim();
            if (!start.isEmpty()) input.put("startMs", parseStart(start));
        }
        return input;
    }

    private JSONObject person(EditText name, EditText date, EditText time, BirthPlacePicker place, String who) throws Exception {
        if (!place.isReady()) {
            throw new IllegalArgumentException(who + ": " + t("முதலில் பிறந்த இடத்தைத் தேர்வு செய்யவும்.", "choose the birth place first."));
        }
        JSONObject value = NativeInputParser.createInput(date.getText().toString(), time.getText().toString(),
                place.latitude(), place.longitude(), place.timezone(), "ta", name.getText().toString());
        value.put("latitude", value.optDouble("lat"));
        value.put("longitude", value.optDouble("lon"));
        value.put("place", place.placeName());
        return value;
    }

    private long parseStart(String text) {
        Matcher match = DATE_TEXT.matcher(text);
        if (!match.matches()) {
            throw new IllegalArgumentException(t("தொடக்கத் தேதி DD/MM/YYYY வடிவில் இருக்க வேண்டும்.",
                    "The forecast start must be DD/MM/YYYY."));
        }
        int day = Integer.parseInt(match.group(1));
        int month = Integer.parseInt(match.group(2));
        int year = Integer.parseInt(match.group(3));
        if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
            throw new IllegalArgumentException(t("தொடக்கத் தேதி சரியில்லை.", "The forecast start date is not valid."));
        }
        Calendar utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        utc.clear();
        utc.setLenient(false);
        utc.set(year, month - 1, day, 12, 0, 0);
        final long startMs;
        try {
            startMs = utc.getTimeInMillis();
        } catch (IllegalArgumentException error) {
            throw new IllegalArgumentException(t("தொடக்கத் தேதி சரியில்லை.", "The forecast start date is not valid."));
        }
        long todayMs = localNoonUtc(System.currentTimeMillis());
        if (startMs < todayMs) {
            throw new IllegalArgumentException(t(
                    "15 ஆண்டு கணிப்புத் தொடக்கத் தேதி இன்று அல்லது எதிர்காலத் தேதியாக இருக்க வேண்டும். கடந்த தேதியை உள்ளிட்டதால் கணிப்பு உருவாக்கப்படவில்லை.",
                    "The 15-year forecast must start today or in the future. No forecast was generated for a past date."));
        }
        return startMs;
    }

    /** The reference instant is noon UTC of the person's own calendar day, so printed dates never shift. */
    private static long localNoonUtc(long nowMillis) {
        Calendar local = Calendar.getInstance();
        local.setTimeInMillis(nowMillis);
        Calendar utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        utc.clear();
        utc.set(local.get(Calendar.YEAR), local.get(Calendar.MONTH), local.get(Calendar.DAY_OF_MONTH), 12, 0, 0);
        return utc.getTimeInMillis();
    }

    private void run(JSONObject input, boolean fresh) {
        final long mine = ++generation;
        final JSONObject snapshot;
        try {
            snapshot = new JSONObject(input.toString());
        } catch (Exception error) {
            return;
        }
        matchButton.setEnabled(false);
        if (fresh) {
            lastResult = null;
            lastBrideLife = null;
            lastGroomLife = null;
            lastInput = null;
            resultHost.removeAllViews();
            resultHost.setVisibility(View.GONE);
            setPdfButtonsVisibility(View.GONE);
        }
        status.setText(t("பொருத்தம் கணக்கிடப்படுகிறது…", "Calculating the match…"));
        runtime.marriage(snapshot).whenComplete((result, error) -> activity.runOnUiThread(() -> {
            if (mine != generation) return;
            matchButton.setEnabled(runtime != null);
            if (error != null) {
                status.setText(t("பொருத்தக் கணக்கீடு தோல்வியடைந்தது: ", "Matching failed: ") + rootMessage(error));
                return;
            }
            lastInput = snapshot;
            lastResult = result;
            lastBrideLife = null;
            lastGroomLife = null;
            status.setText(t("பொருத்தக் கணக்கீடு முடிந்தது • Offline", "Matching complete • Offline"));
            resultHost.setVisibility(View.VISIBLE);
            report.render(result, english, false, includeLifeResults);
            setPdfButtonsVisibility(View.VISIBLE);
            if (includeLifeResults && "full".equals(result.optString("mode"))) {
                loadLife(true, mine);
            }
            if (fresh) {
                scroll.post(() -> scroll.smoothScrollTo(0, Math.max(0, host.getTop() + resultHost.getTop() - dp(8))));
            }
        }));
    }

    // ------------------------------------------------------------------ life results (loaded in small parts)

    private void loadLife(boolean bride, long mine) {
        JSONArray ids = lastResult == null ? null : lastResult.optJSONArray("lifeAreaIds");
        if (ids == null || ids.length() == 0 || lastInput == null) {
            report.fillLife(bride, null, t("பகுதிப் பட்டியல் கிடைக்கவில்லை.", "The area list is unavailable."));
            if (bride) loadLife(false, mine);
            return;
        }
        loadLifeChunk(bride, mine, ids, 0, new JSONArray());
    }

    private void loadLifeChunk(boolean bride, long mine, JSONArray ids, int from, JSONArray collected) {
        if (mine != generation || runtime == null) return;
        if (from >= ids.length()) {
            JSONObject life = new JSONObject();
            try {
                life.put("areas", collected);
            } catch (Exception ignored) {
                // A plain put on a new object cannot fail.
            }
            if (bride) lastBrideLife = life; else lastGroomLife = life;
            report.fillLife(bride, life, null);
            if (bride) loadLife(false, mine);
            else status.setText(t("பொருத்தக் கணக்கீடு முடிந்தது • இருவரின் வாழ்க்கைப் பலன்களும் தயார்",
                    "Matching complete • Life results of both partners are ready"));
            return;
        }
        try {
            JSONArray part = new JSONArray();
            for (int i = from; i < Math.min(ids.length(), from + LIFE_CHUNK); i++) part.put(ids.getString(i));
            String side = bride ? "bride" : "groom";
            JSONObject input = new JSONObject()
                    .put("side", side)
                    .put("language", english ? "en" : "ta")
                    .put("refMs", lastInput.optLong("refMs"))
                    .put(side, lastInput.getJSONObject(side))
                    .put("areas", part);
            status.setText(t("வாழ்க்கைப் பலன்கள் கணக்கிடப்படுகின்றன… ", "Calculating life results… ")
                    + (bride ? t("மணமகள்", "Bride") : t("மணமகன்", "Groom"))
                    + " " + Math.min(ids.length(), from + LIFE_CHUNK) + "/" + ids.length());
            final int next = from + LIFE_CHUNK;
            runtime.marriageLife(input).whenComplete((result, error) -> activity.runOnUiThread(() -> {
                if (mine != generation) return;
                if (error != null) {
                    report.fillLife(bride, null, rootMessage(error));
                    if (bride) loadLife(false, mine);
                    return;
                }
                JSONArray areas = result.optJSONArray("areas");
                for (int i = 0; areas != null && i < areas.length(); i++) collected.put(areas.optJSONObject(i));
                loadLifeChunk(bride, mine, ids, next, collected);
            }));
        } catch (Exception error) {
            report.fillLife(bride, null, rootMessage(error));
            if (bride) loadLife(false, mine);
        }
    }

    // ------------------------------------------------------------------ PDF

    private String safePdfName(String value) {
        String safe = value == null ? "" : value.replaceAll("[^\\p{L}\\p{N}._-]+", "_")
                .replaceAll("^_+|_+$", "");
        return safe.isEmpty() ? "SMV-Marriage-Matching" : safe;
    }

    private String pdfName(boolean brideSide) {
        String name = "";
        if (lastResult != null) {
            JSONObject person = lastResult.optJSONObject(brideSide ? "bride" : "groom");
            if (person != null) name = person.optString("name");
        }
        String side = brideSide ? "Bride" : "Groom";
        return safePdfName("SMVMM-" + side + "-" + (name.isEmpty() ? side : name)) + ".pdf";
    }

    private String combinedPdfName() {
        String bride = "";
        String groom = "";
        if (lastResult != null) {
            JSONObject bridePerson = lastResult.optJSONObject("bride");
            JSONObject groomPerson = lastResult.optJSONObject("groom");
            if (bridePerson != null) bride = bridePerson.optString("name");
            if (groomPerson != null) groom = groomPerson.optString("name");
        }
        String names = (bride.isEmpty() ? "Bride" : bride) + "-" + (groom.isEmpty() ? "Groom" : groom);
        return safePdfName("SMVMM-Matching-" + names) + ".pdf";
    }

    private void requestSinglePdf() {
        if (lastResult == null) {
            Toast.makeText(activity, t("முதலில் பொருத்தம் பார்க்கவும்.", "Run the match first."),
                    Toast.LENGTH_LONG).show();
            return;
        }
        Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        create.addCategory(Intent.CATEGORY_OPENABLE);
        create.setType("application/pdf");
        create.putExtra(Intent.EXTRA_TITLE, combinedPdfName());
        try {
            activity.startActivityForResult(create, REQUEST_CREATE_MARRIAGE_PDF);
        } catch (Exception error) {
            Toast.makeText(activity, t("PDF சேமிப்பு இடத்தைத் திறக்க முடியவில்லை: ",
                    "Could not open the PDF save location: ") + rootMessage(error), Toast.LENGTH_LONG).show();
        }
    }

    private void requestPdf(boolean brideSide) {
        if (lastResult == null) {
            Toast.makeText(activity, t("முதலில் பொருத்தம் பார்க்கவும்.", "Run the match first."), Toast.LENGTH_LONG).show();
            return;
        }
        if (!includeLifeResults || !"full".equals(lastResult.optString("mode"))) {
            Toast.makeText(activity, t("தனிப்பட்ட PDF வசதி திருமணப் பலன்கள் பகுதியில் மட்டுமே உள்ளது.",
                    "Partner-specific PDFs are available only in Marriage Predictions."),
                    Toast.LENGTH_LONG).show();
            return;
        }
        JSONObject selectedLife = brideSide ? lastBrideLife : lastGroomLife;
        if (selectedLife == null) {
            Toast.makeText(activity, t("தேர்ந்தெடுத்த நபரின் வாழ்க்கைப் பலன்கள் இன்னும் கணக்கிடப்படுகின்றன.",
                    "The selected partner's life results are still being calculated."), Toast.LENGTH_LONG).show();
            return;
        }
        Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        create.addCategory(Intent.CATEGORY_OPENABLE);
        create.setType("application/pdf");
        create.putExtra(Intent.EXTRA_TITLE, pdfName(brideSide));
        try {
            activity.startActivityForResult(create,
                    brideSide ? REQUEST_CREATE_BRIDE_MARRIAGE_PDF : REQUEST_CREATE_GROOM_MARRIAGE_PDF);
        } catch (Exception error) {
            Toast.makeText(activity, t("PDF சேமிப்பு இடத்தைத் திறக்க முடியவில்லை: ",
                    "Could not open the PDF save location: ") + rootMessage(error), Toast.LENGTH_LONG).show();
        }
    }

    private void writePdf(Uri destination, boolean brideSide) {
        writePdf(destination, Boolean.valueOf(brideSide));
    }

    private void writePdf(Uri destination, Boolean brideSide) {
        File temporary = new File(activity.getCacheDir(), "smv-marriage-" + UUID.randomUUID() + ".pdf");
        try {
            int width = host.getWidth() - host.getPaddingLeft() - host.getPaddingRight();
            if (width <= 0) width = activity.getResources().getDisplayMetrics().widthPixels - dp(36);
            LinearLayout exportHost = new LinearLayout(activity);
            exportHost.setOrientation(LinearLayout.VERTICAL);
            exportHost.setBackgroundColor(Color.parseColor("#FFF6E3"));
            MarriageReport exportReport = new MarriageReport(activity, exportHost);
            String partner = brideSide == null ? null : (brideSide.booleanValue() ? "bride" : "groom");
            boolean includeSelectedLife = includeLifeResults && partner != null;
            exportReport.render(lastResult, english, true, includeSelectedLife, partner);
            if (Boolean.TRUE.equals(brideSide) && lastBrideLife != null) {
                exportReport.fillLife(true, lastBrideLife, null);
            }
            if (Boolean.FALSE.equals(brideSide) && lastGroomLife != null) {
                exportReport.fillLife(false, lastGroomLife, null);
            }
            String side = brideSide == null ? "Marriage Matching"
                    : (brideSide.booleanValue() ? "Bride" : "Groom");
            NativePdfExport.write(activity, exportHost, width, temporary,
                    "SMV HOROSCOPE • Marriage Matching • " + side);
            OutputStream out = activity.getContentResolver().openOutputStream(destination, "w");
            if (out == null) throw new IOException("PDF destination is not writable.");
            try (InputStream source = new FileInputStream(temporary); OutputStream stream = out) {
                byte[] buffer = new byte[8192];
                int count;
                while ((count = source.read(buffer)) != -1) stream.write(buffer, 0, count);
                stream.flush();
            }
            temporary.delete();
            Toast.makeText(activity, brideSide == null
                    ? t("திருமணப் பொருத்த PDF சேமிக்கப்பட்டது.", "Marriage Matching PDF downloaded successfully.")
                    : t("தனிப்பட்ட PDF சேமிக்கப்பட்டது.", "Partner PDF downloaded successfully."),
                    Toast.LENGTH_LONG).show();
        } catch (Exception error) {
            temporary.delete();
            Toast.makeText(activity, t("PDF உருவாக்க முடியவில்லை: ", "Could not create the PDF: ") + rootMessage(error),
                    Toast.LENGTH_LONG).show();
        }
    }

    // ------------------------------------------------------------------ helpers    // ------------------------------------------------------------------ helpers

    private static String rootMessage(Throwable error) {
        Throwable value = error;
        while (value.getCause() != null) value = value.getCause();
        return String.valueOf(value.getMessage());
    }

    private static LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
}
