package in.smvastroservices.calendar;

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
 * SMV CALENDAR design "Panchangam Almanac": forest green and paper white with a gold date-bar, tidy rounded rectangles.
 * Same screens and behaviour as the other SMV apps; only the visual design differs.
 */
public final class NativeUi {
    public static final int INK = Color.parseColor("#1B3A1F");
    public static final int MUTED = Color.parseColor("#4F6F52");
    public static final int ACCENT = Color.parseColor("#2E7D32");

    private static final String FONT = "sans-serif-medium";
    private static final int PAGE_BG = Color.parseColor("#F1F8E9");
    private static final int SURFACE = Color.parseColor("#FFFFFF");
    private static final int SURFACE_STROKE = Color.parseColor("#C5E1A5");
    private static final int FIELD_FILL = Color.parseColor("#FFFFFF");
    private static final int FIELD_STROKE = Color.parseColor("#A5D6A7");
    private static final int HINT = Color.parseColor("#7C9A7E");
    private static final int HEADER_START = Color.parseColor("#1B5E20");
    private static final int HEADER_END = Color.parseColor("#388E3C");
    private static final int HEADER_STROKE = Color.parseColor("#00000000");
    private static final int HEADER_BRAND = Color.parseColor("#C8E6C9");
    private static final int HEADER_DETAIL = Color.parseColor("#E8F5E9");
    private static final int HEADER_BAR = Color.parseColor("#FFD54F");
    private static final int BUTTON_START = Color.parseColor("#2E7D32");
    private static final int BUTTON_END = Color.parseColor("#43A047");
    private static final int BUTTON_TEXT = Color.parseColor("#FFFFFF");
    private static final int BUTTON_STROKE = Color.parseColor("#00000000");
    private static final int STATUS_FILL = Color.parseColor("#FFF8E1");
    private static final int STATUS_STROKE = Color.parseColor("#FFE082");
    private static final int STATUS_TEXT = Color.parseColor("#5D4037");

    private static final String BRAND_TEXT = "▦  SMV • பஞ்சாங்கம்";
    private static final boolean HEADER_CENTERED = false;
    private static final boolean HEADER_HAS_BAR = true;
    private static final boolean BUTTON_CAPS = false;
    private static final int HEADER_RADIUS_DP = 12;
    private static final int HEADER_STROKE_DP = 0;
    private static final int HEADER_PAD_V_DP = 20;
    private static final int BUTTON_RADIUS_DP = 10;
    private static final int BUTTON_STROKE_DP = 0;
    private static final int BUTTON_ELEVATION_DP = 2;
    private static final int FIELD_RADIUS_DP = 8;
    private static final int CARD_RADIUS_DP = 10;
    private static final int CARD_STROKE_DP = 1;
    private static final int PAGE_PAD_DP = 16;
    private static final int TITLE_SP = 24;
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

    private static int dp(View view, float value) {
        return Math.round(value * view.getResources().getDisplayMetrics().density);
    }

    private static int dp(Context context, float value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }
}
