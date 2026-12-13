package in.smvastroservices.astrologer;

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
import android.widget.TextView;

/**
 * SMV ASTROLOGER design "Midnight Mystic": dark indigo night theme with amber accents and a centred header.
 * Same screens and behaviour as the other SMV apps; only the visual design differs.
 */
public final class NativeUi {
    public static final int INK = Color.parseColor("#F1ECFF");
    public static final int MUTED = Color.parseColor("#A79FD0");
    public static final int ACCENT = Color.parseColor("#FFC857");

    private static final String FONT = "sans-serif";
    private static final int PAGE_BG = Color.parseColor("#120E2B");
    private static final int SURFACE = Color.parseColor("#1E1745");
    private static final int SURFACE_STROKE = Color.parseColor("#3B3180");
    private static final int FIELD_FILL = Color.parseColor("#2A2158");
    private static final int FIELD_STROKE = Color.parseColor("#5547B5");
    private static final int HINT = Color.parseColor("#8F86C0");
    private static final int HEADER_START = Color.parseColor("#3A2A86");
    private static final int HEADER_END = Color.parseColor("#1B1442");
    private static final int HEADER_STROKE = Color.parseColor("#99FFC857");
    private static final int HEADER_BRAND = Color.parseColor("#FFC857");
    private static final int HEADER_DETAIL = Color.parseColor("#CFC6F5");
    private static final int HEADER_BAR = Color.parseColor("#FFC857");
    private static final int BUTTON_START = Color.parseColor("#FFB300");
    private static final int BUTTON_END = Color.parseColor("#FFD54F");
    private static final int BUTTON_TEXT = Color.parseColor("#2B1B00");
    private static final int BUTTON_STROKE = Color.parseColor("#00000000");
    private static final int STATUS_FILL = Color.parseColor("#2D2360");
    private static final int STATUS_STROKE = Color.parseColor("#5547B5");
    private static final int STATUS_TEXT = Color.parseColor("#FFD98A");

    private static final String BRAND_TEXT = "■  SMV ASTROLOGER";
    private static final boolean HEADER_CENTERED = true;
    private static final boolean HEADER_HAS_BAR = true;
    private static final boolean BUTTON_CAPS = false;
    private static final int HEADER_RADIUS_DP = 22;
    private static final int HEADER_STROKE_DP = 1;
    private static final int HEADER_PAD_V_DP = 24;
    private static final int BUTTON_RADIUS_DP = 14;
    private static final int BUTTON_STROKE_DP = 0;
    private static final int BUTTON_ELEVATION_DP = 4;
    private static final int FIELD_RADIUS_DP = 12;
    private static final int CARD_RADIUS_DP = 16;
    private static final int CARD_STROKE_DP = 1;
    private static final int PAGE_PAD_DP = 18;
    private static final int TITLE_SP = 25;
    private static final int LABEL_SP = 13;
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
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{HEADER_START, HEADER_END});
        bg.setCornerRadius(dp(header, HEADER_RADIUS_DP));
        if (HEADER_STROKE_DP > 0) bg.setStroke(dp(header, HEADER_STROKE_DP), HEADER_STROKE);
        header.setBackground(bg);

        TextView brand = new TextView(context);
        brand.setText(BRAND_TEXT);
        brand.setTextColor(HEADER_BRAND);
        brand.setTextSize(12);
        brand.setTypeface(bold());
        brand.setLetterSpacing(0.08f);
        brand.setGravity(gravity);
        header.addView(brand);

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
        button.setBackground(bg);
        button.setElevation(dp(button, BUTTON_ELEVATION_DP));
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

    private static GradientDrawable surface(View view, int fill, int stroke, int radiusDp, int strokeDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(view, radiusDp));
        d.setStroke(dp(view, strokeDp), stroke);
        return d;
    }

    public static int surfaceColor() { return SURFACE; }
    public static int radiusDp() { return CARD_RADIUS_DP; }

    public static int surfaceColor() { return SURFACE; }
    public static int radiusDp() { return CARD_RADIUS_DP; }

    private static int dp(View view, float value) {
        return Math.round(value * view.getResources().getDisplayMetrics().density);
    }

    private static int dp(Context context, float value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }
}
