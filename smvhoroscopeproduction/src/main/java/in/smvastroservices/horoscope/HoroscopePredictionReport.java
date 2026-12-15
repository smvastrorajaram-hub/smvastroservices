package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Native renderer for the shared 43-area Horoscope Prediction Engine.
 * Interactive reports expand one of the eleven life categories on demand.
 * PDF mode opens every category so the saved report remains complete.
 */
final class HoroscopePredictionReport {
    private static final class Category {
        final String tamil;
        final String english;
        final String[] ids;

        Category(String tamil, String english, String... ids) {
            this.tamil = tamil;
            this.english = english;
            this.ids = ids;
        }

        String title(boolean en) { return en ? english : tamil; }
    }

    private static final Category[] CATEGORIES = {
            new Category("தொழில் & வேலைவாய்ப்பு", "Career & Employment",
                    "career", "jobchange", "govjob", "business", "tech",
                    "medprof", "teaching", "arts", "skills"),
            new Category("நிதி & பொருளாதாரம்", "Finance & Wealth",
                    "finance", "invest", "expense", "debt"),
            new Category("நிலம் & சொத்துக்கள்", "Property & Assets",
                    "agri", "property", "vehicle", "inherit"),
            new Category("திருமணம் & உறவுகள்", "Marriage & Relationships",
                    "marriage", "spouse", "love"),
            new Category("குடும்பம் & உறவினர்கள்", "Family & Relatives",
                    "family", "parents", "father", "mother", "siblings", "friends"),
            new Category("குழந்தைகள் & கல்வி", "Children & Education",
                    "children", "education", "highered", "exams"),
            new Category("ஆரோக்கியம் & மனநலம்", "Health & Mental Well-being",
                    "health", "mind"),
            new Category("தனித்தன்மை & குணநலன்", "Personality & Character",
                    "personality"),
            new Category("பயணம் & வெளிநாடு", "Travel & Foreign Residence",
                    "travel", "foreign"),
            new Category("சமூக வாழ்க்கை & அதிர்ஷ்டம்", "Social Life & Fortune",
                    "status", "fortune", "spiritual", "politics"),
            new Category("வாழ்க்கை மாற்றங்கள் & எதிர்காலம்", "Life Events & Future",
                    "turning", "legal", "doshas", "later")
    };

    private final Context context;
    private final LinearLayout host;
    private final boolean english;
    private final boolean pdfLayout;

    HoroscopePredictionReport(Context context, LinearLayout host, boolean english, boolean pdfLayout) {
        this.context = context;
        this.host = host;
        this.english = english;
        this.pdfLayout = pdfLayout;
    }

    void render(JSONObject predictions, String error, boolean pending) {
        LinearLayout root = NativeUi.addSectionCard(host, context,
                t("V. விரிவான ஜாதகப் பலன்கள்", "V. Detailed Horoscope Predictions"));
        if (predictions == null || !predictions.optBoolean("available", false)) {
            String message = pending
                    ? t("43 வாழ்க்கைப் பலன்களும் கணக்கீட்டு ஆதாரத்துடன் உருவாக்கப்படுகின்றன…",
                            "Generating all 43 evidence-based life-area predictions…")
                    : error == null || error.trim().isEmpty()
                    ? t("43 வாழ்க்கைப் பலன்கள் இன்னும் கணக்கிடப்படவில்லை.",
                            "The 43 life-area predictions have not been calculated yet.")
                    : t("பலன்களைக் கணக்கிட முடியவில்லை: ", "Prediction calculation failed: ") + error;
            note(root, message, !pending);
            return;
        }

        JSONObject areas = predictions.optJSONObject("areas");
        JSONArray order = predictions.optJSONArray("order");
        int rendered = 0;
        for (Category category : CATEGORIES) {
            int available = 0;
            for (String id : category.ids) {
                if (areas != null && areas.optJSONObject(id) != null) available++;
            }
            if (available == 0) continue;

            TextView trigger = new TextView(context);
            String baseTitle = category.title(english) + "  (" + available + "/" + category.ids.length + ")";
            trigger.setText((pdfLayout ? "▼  " : "▶  ") + baseTitle);
            NativeUi.styleDashaBar(trigger, false);
            trigger.setTextSize(14);
            trigger.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
            trigger.setMinHeight(NativeUi.dpValue(context, 46));
            LinearLayout.LayoutParams triggerParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            triggerParams.topMargin = NativeUi.dpValue(context, 7);
            root.addView(trigger, triggerParams);

            LinearLayout body = new LinearLayout(context);
            body.setOrientation(LinearLayout.VERTICAL);
            body.setPadding(NativeUi.dpValue(context, 7), NativeUi.dpValue(context, 3),
                    NativeUi.dpValue(context, 7), NativeUi.dpValue(context, 8));
            body.setVisibility(pdfLayout ? View.VISIBLE : View.GONE);
            root.addView(body, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

            if (!pdfLayout) {
                trigger.setClickable(true);
                trigger.setFocusable(true);
                trigger.setOnClickListener(view -> {
                    boolean open = body.getVisibility() != View.VISIBLE;
                    body.setVisibility(open ? View.VISIBLE : View.GONE);
                    trigger.setText((open ? "▼  " : "▶  ") + baseTitle);
                });
            }

            for (String id : category.ids) {
                JSONObject area = areas == null ? null : areas.optJSONObject(id);
                if (area == null) continue;
                addArea(body, id, area);
                rendered++;
            }
        }

        if (rendered != 43 || order == null || order.length() != 43) {
            note(root, t("முழுமையான அறிக்கை உருவாகவில்லை: ", "The prediction report is incomplete: ")
                    + rendered + "/43 " + t("தலைப்புகள் கிடைத்தன.", "areas are available."), true);
        } else {
            note(root, t("43 பலன் தலைப்புகள் 11 வாழ்க்கைப் பிரிவுகளாக ஒழுங்குபடுத்தப்பட்டுள்ளன. "
                            + "பலன்கள் ஜாதக ஆதாரங்களும் தேர்ந்தெடுக்கப்பட்ட கால ஆய்வும் சார்ந்தவை; உறுதியான நிகழ்வு வாக்குறுதிகள் அல்ல.",
                    "All 43 prediction topics are organised into 11 life categories. Readings are based on chart evidence and selected timing windows; they are not guarantees of events."), false);
        }
    }

    private void addArea(LinearLayout parent, String id, JSONObject area) {
        String title = area.optString("title", id);
        LinearLayout block = NativeUi.addSectionCard(parent, context, title);
        String band = area.optString("band", "");
        if (!band.isEmpty()) {
            TextView assessment = text(t("ஜாதக ஆதரவு நிலை: ", "Chart support: ") + band, true);
            assessment.setTextColor(NativeUi.BRIGHT_BOLD_GOLD);
            assessment.setTypeface(Typeface.create("serif", Typeface.BOLD));
            block.addView(assessment, matchWrap());
        }

        JSONArray sections = area.optJSONArray("sections");
        if (sections == null || sections.length() == 0) {
            note(block, t("இந்தப் பகுதிக்கான விரிவான விளக்கம் கிடைக்கவில்லை.",
                    "Detailed interpretation is unavailable for this area."), false);
            return;
        }

        for (int i = 0; i < sections.length(); i++) {
            JSONObject section = sections.optJSONObject(i);
            if (section == null) continue;
            String sectionTitle = section.optString("title", "");
            if (!sectionTitle.isEmpty()) {
                TextView heading = text(sectionTitle, true);
                heading.setTextColor(Color.parseColor("#8E1B2E"));
                heading.setTypeface(Typeface.create("serif", Typeface.BOLD));
                heading.setTextSize(13.5f);
                heading.setPadding(0, NativeUi.dpValue(context, 6), 0,
                        NativeUi.dpValue(context, 2));
                block.addView(heading, matchWrap());
            }
            JSONArray paragraphs = section.optJSONArray("paragraphs");
            for (int j = 0; paragraphs != null && j < paragraphs.length(); j++) {
                String paragraph = paragraphs.optString(j, "").trim();
                if (!paragraph.isEmpty()) {
                    TextView body = text(paragraph, false);
                    body.setTextSize(12.5f);
                    body.setLineSpacing(NativeUi.dpValue(context, 2), 1.04f);
                    body.setPadding(0, NativeUi.dpValue(context, 2), 0,
                            NativeUi.dpValue(context, 4));
                    block.addView(body, matchWrap());
                }
            }
        }

        JSONArray evidence = area.optJSONArray("evidence");
        if (evidence != null && evidence.length() > 0) {
            TextView evidenceTitle = text(t("கணக்கீட்டு ஆதாரக் காரணிகள்", "Calculation Evidence"), true);
            evidenceTitle.setTextColor(Color.parseColor("#8E1B2E"));
            evidenceTitle.setTypeface(Typeface.create("serif", Typeface.BOLD));
            evidenceTitle.setTextSize(13.5f);
            evidenceTitle.setPadding(0, NativeUi.dpValue(context, 7), 0, NativeUi.dpValue(context, 2));
            block.addView(evidenceTitle, matchWrap());
            for (int i = 0; i < evidence.length(); i++) {
                JSONObject row = evidence.optJSONObject(i);
                if (row == null) continue;
                String label = row.optString("label", "");
                String detail = row.optString("text", "");
                if (label.isEmpty() && detail.isEmpty()) continue;
                boolean positive = row.optBoolean("pos", false);
                String kind = positive
                        ? t("ஆதரவு", "Supporting")
                        : t("கவனிக்க வேண்டிய காரணி", "Challenging factor");
                String line = kind + (label.isEmpty() ? "" : " · " + label)
                        + (detail.isEmpty() ? "" : " — " + detail);
                TextView evidenceLine = text(line, false);
                evidenceLine.setTextSize(11.5f);
                evidenceLine.setPadding(NativeUi.dpValue(context, 5), NativeUi.dpValue(context, 2),
                        0, NativeUi.dpValue(context, 3));
                block.addView(evidenceLine, matchWrap());
            }
        }
    }

    private TextView text(String value, boolean bold) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextColor(NativeUi.INK);
        view.setTextSize(13);
        view.setTypeface(Typeface.create("serif",
                bold ? Typeface.BOLD : Typeface.NORMAL));
        return view;
    }

    private void note(LinearLayout parent, String value, boolean warning) {
        TextView view = text(value, warning);
        view.setTextSize(12.5f);
        view.setPadding(NativeUi.dpValue(context, 8), NativeUi.dpValue(context, 6),
                NativeUi.dpValue(context, 8), NativeUi.dpValue(context, 8));
        if (warning) NativeUi.styleStatus(view);
        parent.addView(view, matchWrap());
    }

    private String t(String tamil, String englishText) { return english ? englishText : tamil; }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT);
    }
}
