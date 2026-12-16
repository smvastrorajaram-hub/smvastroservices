package in.smvastroservices.calendar;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.drawable.RippleDrawable;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * SMV CALENDAR design "Panchangam Almanac": forest green and paper white with a gold date-bar, tidy rounded rectangles.
 * Same screens and behaviour as the other SMV apps; only the visual design differs.
 */
public final class NativeUi {
    public static final int INK = Color.parseColor("#14301C");
    public static final int MUTED = Color.parseColor("#5F7261");
    public static final int ACCENT = Color.parseColor("#1F7A3F");

    private static final String FONT = "sans-serif-medium";
    private static final int PAGE_BG = Color.parseColor("#F6F3EA");
    private static final int SURFACE = Color.parseColor("#FFFDF8");
    private static final int SURFACE_STROKE = Color.parseColor("#E4DCC4");
    private static final int FIELD_FILL = Color.parseColor("#FFFFFF");
    private static final int FIELD_STROKE = Color.parseColor("#D8D2B8");
    private static final int HINT = Color.parseColor("#536B55");
    private static final int HEADER_START = Color.parseColor("#0F4D27");
    private static final int HEADER_END = Color.parseColor("#2F8F4E");
    private static final int HEADER_STROKE = Color.parseColor("#00000000");
    private static final int HEADER_BAR = Color.parseColor("#C9962B");
    private static final int BUTTON_START = Color.parseColor("#14612F");
    private static final int BUTTON_END = Color.parseColor("#2F8F4E");
    private static final int BUTTON_TEXT = Color.parseColor("#FFFFFF");
    private static final int BUTTON_STROKE = Color.parseColor("#00000000");
    private static final int STATUS_FILL = Color.parseColor("#FBF3DC");
    private static final int STATUS_STROKE = Color.parseColor("#E8D49A");
    private static final int STATUS_TEXT = Color.parseColor("#5B4A1E");

    private static final boolean HEADER_CENTERED = true;
    private static final boolean HEADER_HAS_BAR = true;
    private static final boolean BUTTON_CAPS = false;
    private static final int HEADER_RADIUS_DP = 22;
    private static final int HEADER_STROKE_DP = 0;
    private static final int HEADER_PAD_V_DP = 18;
    private static final int BUTTON_RADIUS_DP = 14;
    private static final int BUTTON_STROKE_DP = 0;
    private static final int BUTTON_ELEVATION_DP = 2;
    private static final int FIELD_RADIUS_DP = 12;
    private static final int CARD_RADIUS_DP = 18;
    private static final int CARD_STROKE_DP = 1;
    private static final int PAGE_PAD_DP = 10;
    private static final int TITLE_SP = 24;
    private static final int LABEL_SP = 13;
    private static final int BODY_SP = 15;
    private static final int BUTTON_SP = 15;

    private NativeUi() {}

    private static Typeface bold() { return Typeface.create(FONT, Typeface.BOLD); }

    public static void stylePage(LinearLayout page) {
        page.setBackgroundColor(PAGE_BG);
        page.setPadding(dp(page, PAGE_PAD_DP), dp(page, 8), dp(page, PAGE_PAD_DP), dp(page, 20));
    }

    /**
     * Hero card at the top of the page: app title, a gold rule and one live line (today's date)
     * that the Activity fills instantly at start-up. Returns that line so it can be updated.
     */
    public static TextView addHeader(LinearLayout page, Context context, String title, String subtitle) {
        LinearLayout header = new LinearLayout(context);
        header.setOrientation(LinearLayout.VERTICAL);
        header.setGravity(Gravity.CENTER_HORIZONTAL);
        header.setPadding(dp(header, 20), dp(header, HEADER_PAD_V_DP), dp(header, 20), dp(header, HEADER_PAD_V_DP));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{HEADER_START, HEADER_END});
        bg.setCornerRadius(dp(header, HEADER_RADIUS_DP));
        header.setBackground(bg);
        header.setElevation(dp(header, 4));

        TextView heading = new TextView(context);
        heading.setText(title);
        heading.setTextColor(Color.WHITE);
        heading.setTextSize(TITLE_SP);
        heading.setTypeface(bold());
        heading.setGravity(Gravity.CENTER);
        heading.setTextAlignment(View.TEXT_ALIGNMENT_CENTER);
        header.addView(heading, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        View bar = new View(context);
        GradientDrawable barBg = new GradientDrawable();
        barBg.setColor(HEADER_BAR);
        barBg.setCornerRadius(dp(header, 2));
        bar.setBackground(barBg);
        LinearLayout.LayoutParams barParams = new LinearLayout.LayoutParams(dp(header, 54), dp(header, 3));
        barParams.topMargin = dp(header, 10);
        barParams.gravity = Gravity.CENTER_HORIZONTAL;
        header.addView(bar, barParams);

        TextView line = new TextView(context);
        line.setText(subtitle == null ? "" : subtitle);
        line.setTextColor(Color.parseColor("#F5E6B8"));
        line.setTextSize(14);
        line.setTypeface(Typeface.create(FONT, Typeface.NORMAL));
        line.setGravity(Gravity.CENTER);
        line.setPadding(0, dp(header, 10), 0, 0);
        header.addView(line, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(page, 8);
        page.addView(header, lp);
        return line;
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
        button.setBackground(ripple(bg, Color.WHITE));
        button.setElevation(dp(button, BUTTON_ELEVATION_DP));
    }

    public static void styleStatus(TextView view) {
        view.setTextColor(STATUS_TEXT);
        view.setTextSize(13);
        view.setTypeface(bold());
        view.setPadding(0, dp(view, 2), 0, dp(view, 2));
        view.setBackgroundColor(Color.TRANSPARENT);
    }

    public static void styleOutput(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(BODY_SP);
        view.setTypeface(Typeface.create(FONT, Typeface.NORMAL));
        view.setLineSpacing(dp(view, 3), 1.05f);
        view.setPadding(0, dp(view, 4), 0, dp(view, 4));
        view.setBackgroundColor(Color.TRANSPARENT);
    }

    public static void styleCard(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(BODY_SP);
        view.setTypeface(Typeface.create(FONT, Typeface.NORMAL));
        view.setPadding(0, dp(view, 4), 0, dp(view, 4));
        view.setBackgroundColor(Color.TRANSPARENT);
    }

    public static void addGap(LinearLayout page, Context context, int heightDp) {
        View gap = new View(context);
        page.addView(gap, new LinearLayout.LayoutParams(1, dp(gap, heightDp)));
    }


    // ---- SMV CALENDAR full-report helpers (same Panchangam Almanac palette) ----
    public static final int TONE_GOOD_TEXT = Color.parseColor("#1B5E20");
    public static final int TONE_GOOD_FILL = Color.parseColor("#E6F3EA");
    public static final int TONE_BAD_TEXT = Color.parseColor("#B71C1C");
    public static final int TONE_BAD_FILL = Color.parseColor("#FFEBEE");
    public static final int TONE_INFO_TEXT = Color.parseColor("#0D47A1");
    public static final int TONE_INFO_FILL = Color.parseColor("#E3F2FD");
    public static final int TONE_CURRENT_FILL = Color.parseColor("#FFF59D");
    public static final int SELECTED_DAY_FILL = Color.parseColor("#F3C96B");
    public static final int SELECTED_DAY_STROKE = Color.parseColor("#B8860B");
    public static final int CARD_FILL = SURFACE;
    public static final int CARD_STROKE = SURFACE_STROKE;
    public static final int GOLD = HEADER_BAR;
    public static final int HERO_START = HEADER_START;
    public static final int NAV_BG = Color.parseColor("#FFFDF8");
    public static final int SUNDAY_TEXT = Color.parseColor("#C62828");
    public static final int SHUKLA_TEXT = Color.parseColor("#007A3D");
    public static final int KRISHNA_TEXT = Color.parseColor("#B0004B");

    public static int toneText(String tone) {
        if ("good".equals(tone)) return TONE_GOOD_TEXT;
        if ("bad".equals(tone)) return TONE_BAD_TEXT;
        if ("info".equals(tone)) return TONE_INFO_TEXT;
        return INK;
    }

    public static int toneFill(String tone) {
        if ("good".equals(tone)) return TONE_GOOD_FILL;
        if ("bad".equals(tone)) return TONE_BAD_FILL;
        if ("info".equals(tone)) return TONE_INFO_FILL;
        if ("current".equals(tone)) return TONE_CURRENT_FILL;
        return FIELD_FILL;
    }

    /** Segmented selector (language / chart style). */
    public static void styleChoice(Button button, boolean selected) {
        button.setAllCaps(false);
        button.setTextSize(14);
        button.setTypeface(bold());
        button.setMinHeight(dp(button, 46));
        button.setMinimumHeight(dp(button, 46));
        button.setPadding(dp(button, 6), dp(button, 6), dp(button, 6), dp(button, 6));
        if (selected) {
            GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{BUTTON_START, BUTTON_END});
            bg.setCornerRadius(dp(button, BUTTON_RADIUS_DP));
            button.setBackground(ripple(bg, Color.WHITE));
            button.setTextColor(BUTTON_TEXT);
        } else {
            button.setBackground(ripple(surface(button, STATUS_FILL, STATUS_STROKE, BUTTON_RADIUS_DP, 1), ACCENT));
            button.setTextColor(INK);
        }
        button.setElevation(0);
    }

    /** Single-line compact selector; Tamil and English stay inside one box. */
    public static void styleCompactChoice(Button button, boolean selected) {
        styleChoice(button, selected);
        button.setTextSize(10);
        button.setSingleLine(false);
        button.setMaxLines(2);
        button.setEllipsize(null);
        button.setGravity(Gravity.CENTER);
        button.setIncludeFontPadding(false);
        button.setMinHeight(dp(button, 42));
        button.setMinimumHeight(dp(button, 42));
        button.setMinWidth(0);
        button.setMinimumWidth(0);
        button.setPadding(0, dp(button, 3), 0, dp(button, 3));
    }

    /** Small outlined action button (month navigation, Now). */
    public static void styleSmallButton(Button button) {
        button.setAllCaps(false);
        button.setTextSize(15);
        button.setTypeface(bold());
        button.setTextColor(HEADER_START);
        button.setMinHeight(dp(button, 44));
        button.setMinimumHeight(dp(button, 44));
        button.setMinWidth(dp(button, 44));
        button.setMinimumWidth(dp(button, 44));
        button.setPadding(dp(button, 10), dp(button, 4), dp(button, 10), dp(button, 4));
        button.setBackground(ripple(surface(button, SURFACE, FIELD_STROKE, 22, 1), ACCENT));
        button.setElevation(0);
    }

    /**
     * Section card: ivory surface, soft border and shadow, and a header with a gold marker so each
     * part of the page is clearly separated. The title is stored as the view tag, which the
     * section navigator reads.
     */
    public static LinearLayout addSectionCard(LinearLayout parent, Context context, String title) {
        LinearLayout card = new LinearLayout(context);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(context, 14), dp(context, 14), dp(context, 14), dp(context, 14));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(CARD_FILL);
        bg.setCornerRadius(dp(context, CARD_RADIUS_DP));
        bg.setStroke(dp(context, CARD_STROKE_DP), CARD_STROKE);
        card.setBackground(bg);
        card.setElevation(dp(context, 2));
        card.setTag(title == null ? "" : title);
        if (title != null && !title.isEmpty()) {
            LinearLayout headRow = new LinearLayout(context);
            headRow.setOrientation(LinearLayout.HORIZONTAL);
            headRow.setGravity(Gravity.CENTER_VERTICAL);
            View marker = new View(context);
            GradientDrawable markerBg = new GradientDrawable();
            markerBg.setColor(GOLD);
            markerBg.setCornerRadius(dp(context, 3));
            marker.setBackground(markerBg);
            headRow.addView(marker, new LinearLayout.LayoutParams(dp(context, 5), dp(context, 22)));
            TextView heading = new TextView(context);
            heading.setText(title);
            heading.setTextColor(HEADER_START);
            heading.setTextSize(18);
            heading.setTypeface(bold());
            heading.setPadding(dp(context, 10), 0, 0, 0);
            headRow.addView(heading, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            LinearLayout.LayoutParams headLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            headLp.bottomMargin = dp(context, 10);
            card.addView(headRow, headLp);
        }
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(context, 12);
        parent.addView(card, lp);
        return card;
    }

    /** Section navigator chip: separate outlined pill; the active one is filled green. */
    public static TextView navChip(Context context, String label, boolean active) {
        TextView chip = new TextView(context);
        chip.setText(label);
        chip.setTextSize(13.5f);
        chip.setSingleLine(true);
        chip.setGravity(Gravity.CENTER);
        chip.setMinHeight(dp(context, 38));
        chip.setPadding(dp(context, 16), dp(context, 7), dp(context, 16), dp(context, 7));
        setNavChipActive(chip, active);
        return chip;
    }

    public static void setNavChipActive(TextView chip, boolean active) {
        Context context = chip.getContext();
        GradientDrawable bg;
        if (active) {
            bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{BUTTON_START, BUTTON_END});
            bg.setStroke(dp(context, 1), HEADER_BAR);
        } else {
            bg = new GradientDrawable();
            bg.setColor(Color.WHITE);
            bg.setStroke(dp(context, 1), FIELD_STROKE);
        }
        bg.setCornerRadius(dp(context, 19));
        chip.setBackground(bg);
        chip.setTextColor(active ? Color.WHITE : INK);
        chip.setTypeface(active ? bold() : Typeface.create(FONT, Typeface.NORMAL));
        chip.setElevation(active ? dp(context, 2) : 0);
    }

    public static TextView tableCell(Context context, String value, boolean header, String tone) {
        return tableCell(context, value, header, tone, false);
    }

    /** Responsive variant used by the Hora and Saturn tables that must fit the phone width. */
    public static TextView tableCell(Context context, String value, boolean header, String tone, boolean fullWidth) {
        TextView cell = new TextView(context);
        cell.setText(value == null ? "—" : value);
        cell.setTextSize(header ? 13 : 14);
        cell.setTypeface(header ? bold() : Typeface.create(FONT, Typeface.NORMAL));
        cell.setTextColor(header ? BUTTON_TEXT : toneText(tone));
        cell.setPadding(dp(context, fullWidth ? 5 : 8), dp(context, 7),
                dp(context, fullWidth ? 5 : 8), dp(context, 7));
        if (fullWidth) {
            cell.setMinWidth(0);
            cell.setMaxWidth(Integer.MAX_VALUE);
            cell.setMaxLines(Integer.MAX_VALUE);
            cell.setEllipsize(null);
        } else {
            cell.setMinWidth(dp(context, 82));
            cell.setMaxWidth(dp(context, 220));
            cell.setMaxLines(5);
            cell.setEllipsize(TextUtils.TruncateAt.END);
        }
        cell.setIncludeFontPadding(false);
        cell.setContentDescription(value == null ? "—" : value);
        GradientDrawable d = new GradientDrawable();
        d.setColor(header ? HEADER_START : toneFill(tone));
        d.setStroke(dp(context, 1), FIELD_STROKE);
        cell.setBackground(d);
        return cell;
    }

    /** Bordered result tile: small label, bold value and an optional detail line. */
    public static LinearLayout tile(Context context, String label, String value, String sub, String tone) {
        LinearLayout box = new LinearLayout(context);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(context, 12), dp(context, 10), dp(context, 12), dp(context, 10));
        GradientDrawable d = new GradientDrawable();
        d.setColor(toneFill(tone));
        d.setCornerRadius(dp(context, FIELD_RADIUS_DP));
        d.setStroke(dp(context, 1), FIELD_STROKE);
        box.setBackground(d);
        if (label != null && !label.isEmpty()) {
            TextView l = new TextView(context);
            l.setText(label);
            l.setTextSize(12);
            l.setTypeface(bold());
            l.setTextColor(MUTED);
            box.addView(l);
        }
        if (value != null && !value.isEmpty()) {
            TextView v = new TextView(context);
            v.setText(value);
            v.setTextSize(15);
            v.setTypeface(bold());
            v.setTextColor(toneText(tone));
            v.setPadding(0, dp(context, 2), 0, 0);
            box.addView(v);
        }
        if (sub != null && !sub.isEmpty()) {
            TextView s = new TextView(context);
            s.setText(sub);
            s.setTextSize(12);
            s.setTextColor(MUTED);
            s.setPadding(0, dp(context, 3), 0, 0);
            box.addView(s);
        }
        return box;
    }

    public static void styleSpinnerBox(View spinner) {
        spinner.setBackground(inputBackground(spinner.getContext()));
        spinner.setPadding(dp(spinner, 8), dp(spinner, 6), dp(spinner, 8), dp(spinner, 6));
        spinner.setMinimumHeight(dp(spinner, 48));
    }

    public static int dpValue(Context context, float value) { return dp(context, value); }

    private static RippleDrawable ripple(GradientDrawable content, int color) {
        int rippleColor = Color.argb(42, Color.red(color), Color.green(color), Color.blue(color));
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), content, null);
    }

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
