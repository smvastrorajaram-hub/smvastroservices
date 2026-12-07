package in.smvastroservices.nativeengine;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

public final class NativeUi {
    public static final int INK = Color.rgb(25, 42, 74);
    public static final int MUTED = Color.rgb(100, 116, 139);
    public static final int ACCENT = Color.rgb(14, 116, 144);
    private NativeUi() {}

    public static void stylePage(LinearLayout page) {
        page.setBackgroundColor(Color.rgb(244, 247, 251));
        page.setPadding(dp(page, 18), dp(page, 18), dp(page, 18), dp(page, 30));
    }

    public static void addHeader(LinearLayout page, Context context, String title, String subtitle) {
        LinearLayout header = new LinearLayout(context);
        header.setOrientation(LinearLayout.VERTICAL);
        header.setPadding(dp(header, 20), dp(header, 22), dp(header, 20), dp(header, 22));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{Color.rgb(18, 52, 92), Color.rgb(14, 116, 144)});
        bg.setCornerRadius(dp(header, 22));
        header.setBackground(bg);
        TextView brand = new TextView(context);
        brand.setText("✦  SMV • OFFLINE");
        brand.setTextColor(Color.rgb(185, 230, 240));
        brand.setTextSize(11);
        brand.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        brand.setLetterSpacing(0.08f);
        header.addView(brand);
        TextView heading = new TextView(context);
        heading.setText(title);
        heading.setTextColor(Color.WHITE);
        heading.setTextSize(25);
        heading.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        heading.setPadding(0, dp(header, 8), 0, dp(header, 5));
        header.addView(heading);
        TextView detail = new TextView(context);
        detail.setText(subtitle);
        detail.setTextColor(Color.rgb(225, 240, 248));
        detail.setTextSize(13);
        header.addView(detail);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(page, 18);
        page.addView(header, lp);
    }

    public static void styleLabel(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(13);
        view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        view.setPadding(0, dp(view, 9), 0, dp(view, 3));
    }

    public static void styleField(EditText field) {
        field.setTextColor(INK);
        field.setHintTextColor(Color.rgb(148, 163, 184));
        field.setTextSize(15);
        field.setPadding(dp(field, 14), dp(field, 11), dp(field, 14), dp(field, 11));
        field.setBackground(surface(field, Color.WHITE, Color.rgb(220, 228, 238), 13));
        field.setSingleLine(true);
        field.setMinHeight(dp(field, 48));
    }

    public static void styleButton(Button button) {
        button.setAllCaps(false);
        button.setTextColor(Color.WHITE);
        button.setTextSize(15);
        button.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        button.setMinHeight(dp(button, 52));
        button.setPadding(dp(button, 16), dp(button, 10), dp(button, 16), dp(button, 10));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{Color.rgb(15, 91, 137), Color.rgb(14, 116, 144)});
        bg.setCornerRadius(dp(button, 15));
        button.setBackground(bg);
        button.setElevation(dp(button, 2));
    }

    public static void styleStatus(TextView view) {
        view.setTextColor(Color.rgb(13, 93, 112));
        view.setTextSize(13);
        view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        view.setPadding(dp(view, 13), dp(view, 11), dp(view, 13), dp(view, 11));
        view.setBackground(surface(view, Color.rgb(224, 244, 247), Color.rgb(190, 225, 232), 12));
    }

    public static void styleOutput(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(15);
        view.setLineSpacing(dp(view, 3), 1.05f);
        view.setPadding(dp(view, 16), dp(view, 16), dp(view, 16), dp(view, 18));
        view.setBackground(surface(view, Color.WHITE, Color.rgb(226, 232, 240), 16));
    }

    public static void styleCard(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(15);
        view.setPadding(dp(view, 16), dp(view, 15), dp(view, 16), dp(view, 15));
        view.setBackground(surface(view, Color.WHITE, Color.rgb(226, 232, 240), 16));
        view.setElevation(dp(view, 1));
    }

    public static void addGap(LinearLayout page, Context context, int heightDp) {
        View gap = new View(context);
        page.addView(gap, new LinearLayout.LayoutParams(1, dp(gap, heightDp)));
    }

    private static GradientDrawable surface(View view, int fill, int stroke, int radius) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(fill);
        drawable.setCornerRadius(dp(view, radius));
        drawable.setStroke(dp(view, 1), stroke);
        return drawable;
    }

    private static int dp(View view, float value) {
        return Math.round(value * view.getResources().getDisplayMetrics().density);
    }
}
