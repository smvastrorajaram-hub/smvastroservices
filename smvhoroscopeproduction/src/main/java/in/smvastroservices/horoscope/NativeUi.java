package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Spinner;
import android.widget.TextView;

/**
 * SMV HOROSCOPE design "Temple Parchment": maroon and turmeric gold on parchment, serif type, framed cards.
 * Same screens and behaviour as the other SMV apps; only the visual design differs.
 */
public final class NativeUi {
    public static final int INK = Color.parseColor("#4A1620");
    public static final int MUTED = Color.parseColor("#8A6A55");
    public static final int ACCENT = Color.parseColor("#B8860B");
    public static final int BORDER_GOLD = Color.parseColor("#E8B64C");
    public static final int BRIGHT_BOLD_GOLD = Color.parseColor("#996100");

    private static final String FONT = "serif";
    private static final int PAGE_BG = Color.parseColor("#FFF6E3");
    private static final int SURFACE = Color.parseColor("#FFFDF7");
    private static final int SURFACE_STROKE = Color.parseColor("#D9B26A");
    private static final int FIELD_FILL = Color.parseColor("#FFFFFF");
    private static final int FIELD_STROKE = Color.parseColor("#D9B26A");
    private static final int HINT = Color.parseColor("#A38A6A");
    private static final int HEADER_START = Color.parseColor("#6D1020");
    private static final int HEADER_END = Color.parseColor("#9B1B30");
    private static final int HEADER_STROKE = Color.parseColor("#E8B64C");
    private static final int HEADER_BRAND = Color.parseColor("#F5D78E");
    private static final int HEADER_DETAIL = Color.parseColor("#FBE9C0");
    private static final int HEADER_BAR = Color.parseColor("#E8B64C");
    private static final int BUTTON_START = Color.parseColor("#8E1B2E");
    private static final int BUTTON_END = Color.parseColor("#B3263D");
    private static final int BUTTON_TEXT = Color.parseColor("#FFF1C9");
    private static final int BUTTON_STROKE = Color.parseColor("#E8B64C");
    private static final int STATUS_FILL = Color.parseColor("#FFEFC2");
    private static final int STATUS_STROKE = Color.parseColor("#E0B652");
    private static final int STATUS_TEXT = Color.parseColor("#6B3F00");

    private static final boolean HEADER_CENTERED = true;
    private static final boolean HEADER_HAS_BAR = true;
    private static final boolean BUTTON_CAPS = false;
    private static final int HEADER_RADIUS_DP = 16;
    private static final int HEADER_STROKE_DP = 2;
    private static final int HEADER_PAD_V_DP = 24;
    private static final int BUTTON_RADIUS_DP = 10;
    private static final int BUTTON_STROKE_DP = 2;
    private static final int BUTTON_ELEVATION_DP = 2;
    private static final int FIELD_RADIUS_DP = 10;
    private static final int CARD_RADIUS_DP = 12;
    private static final int CARD_STROKE_DP = 2;
    private static final int PAGE_PAD_DP = 18;
    private static final int TITLE_SP = 25;
    private static final int LABEL_SP = 14;
    private static final int BODY_SP = 15;
    private static final int BUTTON_SP = 15;

    private NativeUi() {}

    private static Typeface bold() { return Typeface.create(FONT, Typeface.BOLD); }

    public static void stylePage(LinearLayout page) {
        page.setBackgroundColor(PAGE_BG);
        page.setPadding(dp(page, PAGE_PAD_DP), dp(page, PAGE_PAD_DP), dp(page, PAGE_PAD_DP), dp(page, 30));
    }

    public static void addHeader(LinearLayout page, Context context, String title, String subtitle) {
        int gravity = HEADER_CENTERED ? Gravity.CENTER_HORIZONTAL : Gravity.START;
        LinearLayout header = new LinearLayout(context);
        header.setOrientation(LinearLayout.VERTICAL);
        header.setPadding(dp(header, 20), dp(header, HEADER_PAD_V_DP), dp(header, 20), dp(header, HEADER_PAD_V_DP));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{HEADER_START, HEADER_END});
        bg.setCornerRadius(dp(header, HEADER_RADIUS_DP));
        if (HEADER_STROKE_DP > 0) bg.setStroke(dp(header, HEADER_STROKE_DP), HEADER_STROKE);
        header.setBackground(bg);

        TextView heading = new TextView(context);
        heading.setText(title);
        heading.setTextColor(Color.WHITE);
        heading.setTextSize(TITLE_SP);
        heading.setTypeface(bold());
        heading.setPadding(0, dp(header, 8), 0, dp(header, 5));
        heading.setGravity(gravity);
        header.addView(heading);

        TextView detail = new TextView(context);
        detail.setText(subtitle);
        detail.setTextColor(HEADER_DETAIL);
        detail.setTextSize(13);
        detail.setGravity(gravity);
        header.addView(detail);

        if (HEADER_HAS_BAR) {
            View bar = new View(context);
            bar.setBackgroundColor(HEADER_BAR);
            LinearLayout.LayoutParams barParams = new LinearLayout.LayoutParams(dp(header, 46), dp(header, 3));
            barParams.topMargin = dp(header, 12);
            if (HEADER_CENTERED) barParams.gravity = Gravity.CENTER_HORIZONTAL;
            header.addView(bar, barParams);
        }

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(page, 16);
        page.addView(header, lp);
    }

    /** Bilingual cream title card used for the Horoscope and Marriage home sections. */
    public static void addCreamTitleBox(LinearLayout page, Context context, String tamil, String english) {
        LinearLayout box = new LinearLayout(context);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(box, 12), dp(box, 10), dp(box, 12), dp(box, 10));
        GradientDrawable background = new GradientDrawable();
        background.setColor(Color.parseColor("#FFF0CC"));
        background.setCornerRadius(dp(box, CARD_RADIUS_DP));
        background.setStroke(dp(box, 1), BORDER_GOLD);
        box.setBackground(background);

        TextView tamilTitle = new TextView(context);
        tamilTitle.setText(tamil);
        tamilTitle.setTextColor(BRIGHT_BOLD_GOLD);
        tamilTitle.setTextSize(19);
        tamilTitle.setTypeface(bold());
        tamilTitle.setGravity(Gravity.CENTER);
        tamilTitle.setIncludeFontPadding(false);
        tamilTitle.setPadding(0, 0, 0, dp(box, 3));
        box.addView(tamilTitle, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView englishTitle = new TextView(context);
        englishTitle.setText(english);
        englishTitle.setTextColor(INK);
        englishTitle.setTextSize(16);
        englishTitle.setTypeface(bold());
        englishTitle.setGravity(Gravity.CENTER);
        englishTitle.setIncludeFontPadding(false);
        box.addView(englishTitle, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = dp(page, 10);
        page.addView(box, params);
    }

    public static void styleLabel(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(LABEL_SP);
        view.setTypeface(bold());
        view.setPadding(0, dp(view, 9), 0, dp(view, 3));
    }

    public static void styleField(EditText field) {
        field.setTextColor(INK);
        field.setHintTextColor(HINT);
        field.setTextSize(BODY_SP);
        field.setTypeface(Typeface.create(FONT, Typeface.NORMAL));
        field.setPadding(dp(field, 14), dp(field, 11), dp(field, 14), dp(field, 11));
        field.setBackground(inputBackground(field.getContext()));
        field.setSingleLine(true);
        field.setMinHeight(dp(field, 48));
    }

    public static GradientDrawable inputBackground(Context context) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(FIELD_FILL);
        d.setCornerRadius(dp(context, FIELD_RADIUS_DP));
        d.setStroke(dp(context, 1), FIELD_STROKE);
        return d;
    }

    /** Parchment-style selector used by the Rasi/Nakshatra marriage inputs. */
    public static void styleSpinner(Spinner spinner) {
        spinner.setTextAlignment(View.TEXT_ALIGNMENT_VIEW_START);
        spinner.setPadding(dp(spinner, 12), dp(spinner, 10), dp(spinner, 12), dp(spinner, 10));
        spinner.setBackgroundTintList(android.content.res.ColorStateList.valueOf(FIELD_STROKE));
        spinner.setPopupBackgroundDrawable(inputBackground(spinner.getContext()));
        spinner.setMinimumHeight(dp(spinner, 48));
    }

    public static void styleButton(Button button) {
        button.setAllCaps(BUTTON_CAPS);
        if (BUTTON_CAPS) button.setLetterSpacing(0.04f);
        button.setTextColor(BUTTON_TEXT);
        button.setTextSize(BUTTON_SP);
        button.setTypeface(bold());
        button.setMinHeight(dp(button, 52));
        button.setPadding(dp(button, 16), dp(button, 10), dp(button, 16), dp(button, 10));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{BUTTON_START, BUTTON_END});
        bg.setCornerRadius(dp(button, BUTTON_RADIUS_DP));
        if (BUTTON_STROKE_DP > 0) bg.setStroke(dp(button, BUTTON_STROKE_DP), BUTTON_STROKE);
        button.setBackground(bg);
        button.setElevation(dp(button, BUTTON_ELEVATION_DP));
    }

    /** Compact bilingual maroon action used on the HOME and Marriage method screens. */
    public static void styleCompactButton(Button button) {
        button.setAllCaps(false);
        button.setTextColor(BUTTON_TEXT);
        button.setTextSize(13);
        button.setTypeface(bold());
        button.setGravity(Gravity.CENTER);
        button.setMaxLines(2);
        button.setIncludeFontPadding(false);
        button.setMinWidth(0);
        button.setMinimumWidth(0);
        button.setMinHeight(dp(button, 42));
        button.setMinimumHeight(dp(button, 42));
        button.setPadding(dp(button, 8), dp(button, 4), dp(button, 8), dp(button, 4));
        GradientDrawable background = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{BUTTON_START, BUTTON_END});
        background.setCornerRadius(dp(button, 9));
        background.setStroke(dp(button, 1), BUTTON_STROKE);
        button.setBackground(background);
        button.setElevation(dp(button, 1));
    }

    /** One accessible button surface that can hold a Tamil title and an English action label. */
    public static void styleActionBox(LinearLayout box) {
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{BUTTON_START, BUTTON_END});
        bg.setCornerRadius(dp(box, BUTTON_RADIUS_DP));
        if (BUTTON_STROKE_DP > 0) bg.setStroke(dp(box, BUTTON_STROKE_DP), BUTTON_STROKE);
        box.setBackground(bg);
        box.setGravity(Gravity.CENTER);
        box.setMinimumHeight(dp(box, 52));
        box.setPadding(dp(box, 5), dp(box, 3), dp(box, 5), dp(box, 3));
        box.setElevation(dp(box, BUTTON_ELEVATION_DP));
    }

    public static void styleStatus(TextView view) {
        view.setTextColor(STATUS_TEXT);
        view.setTextSize(13);
        view.setTypeface(bold());
        view.setPadding(dp(view, 13), dp(view, 11), dp(view, 13), dp(view, 11));
        view.setBackground(surface(view, STATUS_FILL, STATUS_STROKE, FIELD_RADIUS_DP, 1));
    }

    public static void styleOutput(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(BODY_SP);
        view.setTypeface(Typeface.create(FONT, Typeface.NORMAL));
        view.setLineSpacing(dp(view, 3), 1.05f);
        view.setPadding(dp(view, 16), dp(view, 16), dp(view, 16), dp(view, 18));
        view.setBackground(surface(view, SURFACE, SURFACE_STROKE, CARD_RADIUS_DP, CARD_STROKE_DP));
    }

    public static void styleCard(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(BODY_SP);
        view.setTypeface(Typeface.create(FONT, Typeface.NORMAL));
        view.setPadding(dp(view, 16), dp(view, 15), dp(view, 16), dp(view, 15));
        view.setBackground(surface(view, SURFACE, SURFACE_STROKE, CARD_RADIUS_DP, CARD_STROKE_DP));
    }

    public static void addGap(LinearLayout page, Context context, int heightDp) {
        View gap = new View(context);
        page.addView(gap, new LinearLayout.LayoutParams(1, dp(gap, heightDp)));
    }


    /** Segmented selector button (language / chart style) in the Temple Parchment palette. */
    public static void styleChoice(Button button, boolean selected) {
        button.setAllCaps(false);
        button.setTextSize(14);
        button.setTypeface(bold());
        button.setMinHeight(dp(button, 46));
        button.setMinimumHeight(dp(button, 46));
        button.setPadding(dp(button, 8), dp(button, 6), dp(button, 8), dp(button, 6));
        if (selected) {
            GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                    new int[]{BUTTON_START, BUTTON_END});
            bg.setCornerRadius(dp(button, 23));
            bg.setStroke(dp(button, 2), BUTTON_STROKE);
            button.setBackground(bg);
            button.setTextColor(BUTTON_TEXT);
        } else {
            button.setBackground(surface(button, STATUS_FILL, SURFACE_STROKE, 23, 1));
            button.setTextColor(INK);
        }
        button.setElevation(0);
    }

    /** Unframed result section that holds a section title and its native content. */
    public static LinearLayout addSectionCard(LinearLayout parent, Context context, String title) {
        LinearLayout card = new LinearLayout(context);
        card.setOrientation(LinearLayout.VERTICAL);
        // Report sections flow directly on the page; only the section heading
        // and its contents remain, without a rounded outer card or border.
        card.setPadding(0, dp(context, 8), 0, dp(context, 6));
        if (title != null && !title.isEmpty()) {
            TextView heading = new TextView(context);
            heading.setText(title);
            heading.setTextColor(Color.parseColor("#8E1B2E"));
            heading.setTextSize(17);
            heading.setTypeface(bold());
            heading.setGravity(Gravity.CENTER_HORIZONTAL);
            heading.setPadding(0, 0, 0, dp(context, 4));
            card.addView(heading);
            View bar = new View(context);
            bar.setBackgroundColor(HEADER_BAR);
            LinearLayout.LayoutParams barParams = new LinearLayout.LayoutParams(dp(context, 46), dp(context, 3));
            barParams.gravity = Gravity.CENTER_HORIZONTAL;
            barParams.bottomMargin = dp(context, 10);
            card.addView(bar, barParams);
        }
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(context, 10);
        parent.addView(card, lp);
        return card;
    }

    /** Table cell; header cells use the maroon band like the website tables. */
    public static TextView tableCell(Context context, String value, boolean header) {
        TextView cell = new TextView(context);
        cell.setText(value == null ? "—" : value);
        cell.setTextSize(header ? 13 : 14);
        cell.setTypeface(header ? bold() : Typeface.create(FONT, Typeface.NORMAL));
        cell.setTextColor(header ? BUTTON_TEXT : INK);
        cell.setPadding(dp(context, 8), dp(context, 7), dp(context, 8), dp(context, 7));
        GradientDrawable d = new GradientDrawable();
        d.setColor(header ? HEADER_START : FIELD_FILL);
        d.setStroke(dp(context, 1), FIELD_STROKE);
        cell.setBackground(d);
        return cell;
    }

    /** Borderless content cell for shared-grid Android report tables. */
    public static TextView tableGridCell(Context context, String value, boolean header) {
        TextView cell = new TextView(context);
        cell.setText(value == null ? "—" : value);
        cell.setTextSize(header ? 13 : 14);
        cell.setTypeface(header ? bold() : Typeface.create(FONT, Typeface.NORMAL));
        cell.setTextColor(header ? BUTTON_TEXT : INK);
        cell.setPadding(dp(context, 8), dp(context, 7), dp(context, 8), dp(context, 7));
        cell.setBackgroundColor(header ? HEADER_START : FIELD_FILL);
        return cell;
    }

    /** Compact bordered table cell used only by PDF export to keep wide report tables inside A4. */
    public static TextView compactTableCell(Context context, String value, boolean header, float textSize) {
        TextView cell = new TextView(context);
        cell.setText(value == null ? "—" : value);
        cell.setTextSize(textSize);
        cell.setTypeface(header ? bold() : Typeface.create(FONT, Typeface.NORMAL));
        cell.setTextColor(header ? BUTTON_TEXT : INK);
        cell.setGravity(Gravity.CENTER_VERTICAL | Gravity.CENTER_HORIZONTAL);
        cell.setIncludeFontPadding(false);
        cell.setLineSpacing(0f, 0.92f);
        cell.setPadding(dp(context, 1), dp(context, 1), dp(context, 1), dp(context, 1));
        GradientDrawable d = new GradientDrawable();
        d.setColor(header ? HEADER_START : FIELD_FILL);
        d.setStroke(dp(context, 1), FIELD_STROKE);
        cell.setBackground(d);
        return cell;
    }

    /** Dasha period bar (maroon with gold text), mirrors the website Mahadasha buttons. */
    public static void styleDashaBar(TextView view, boolean level2) {
        view.setTextColor(level2 ? INK : HEADER_BRAND);
        view.setTextSize(level2 ? 14 : 15);
        view.setTypeface(bold());
        view.setGravity(Gravity.CENTER);
        view.setPadding(dp(view, 12), dp(view, 12), dp(view, 12), dp(view, 12));
        if (level2) {
            view.setBackground(surface(view, STATUS_FILL, STATUS_STROKE, 8, 1));
        } else {
            GradientDrawable bg = new GradientDrawable();
            bg.setColor(Color.parseColor("#A80000"));
            bg.setCornerRadius(dp(view, 8));
            view.setBackground(bg);
        }
    }

    public static int dpValue(Context context, float value) { return dp(context, value); }

    private static GradientDrawable surface(View view, int fill, int stroke, int radiusDp, int strokeDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(view, radiusDp));
        d.setStroke(dp(view, strokeDp), stroke);
        return d;
    }

    private static int dp(View view, float value) {
        return Math.round(value * view.getResources().getDisplayMetrics().density);
    }

    private static int dp(Context context, float value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }
}
