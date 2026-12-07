package in.smvastroservices.smvastro;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.graphics.drawable.StateListDrawable;
import android.os.Build;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Shared native design system for the SMV offline apps.
 * Pure Android framework views: no WebView, no HTML, no external libraries.
 * Theme: deep indigo + temple gold on a warm cream page.
 */
public final class NativeUi {
    public static final int NAVY = Color.rgb(20, 33, 61);
    public static final int NAVY_SOFT = Color.rgb(38, 64, 112);
    public static final int GOLD = Color.rgb(232, 169, 53);
    public static final int GOLD_SOFT = Color.rgb(255, 244, 214);
    public static final int GOLD_DARK = Color.rgb(146, 95, 0);
    public static final int CREAM = Color.rgb(250, 247, 241);
    public static final int LINE = Color.rgb(232, 226, 214);
    public static final int INK = Color.rgb(27, 37, 64);
    public static final int MUTED = Color.rgb(107, 116, 136);
    public static final int ACCENT = Color.rgb(14, 116, 144);
    public static final int INFO_SOFT = Color.rgb(224, 244, 247);
    public static final int GOOD = Color.rgb(47, 133, 90);
    public static final int GOOD_SOFT = Color.rgb(226, 244, 233);
    public static final int BAD = Color.rgb(155, 44, 44);
    public static final int BAD_SOFT = Color.rgb(252, 232, 232);
    public static final int SLATE_SOFT = Color.rgb(236, 239, 246);

    private NativeUi() {}

    // ---------------------------------------------------------------- page

    public static void stylePage(LinearLayout page) {
        page.setBackgroundColor(CREAM);
        page.setPadding(dp(page, 16), dp(page, 14), dp(page, 16), dp(page, 32));
    }

    /** Cream background, full-height fill and edge-to-edge safe padding. */
    public static void styleScroll(ScrollView scroll) {
        scroll.setBackgroundColor(CREAM);
        scroll.setFillViewport(true);
        scroll.setClipToPadding(false);
        scroll.setVerticalScrollBarEnabled(false);
        applySystemBarInsets(scroll);
    }

    /** Android 15+ draws apps edge-to-edge, so keep content clear of the system bars. */
    public static void applySystemBarInsets(final View root) {
        if (Build.VERSION.SDK_INT < 35) return;
        final int baseLeft = root.getPaddingLeft();
        final int baseTop = root.getPaddingTop();
        final int baseRight = root.getPaddingRight();
        final int baseBottom = root.getPaddingBottom();
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            android.graphics.Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            view.setPadding(baseLeft + bars.left, baseTop + bars.top,
                    baseRight + bars.right, baseBottom + bars.bottom);
            return insets;
        });
        root.requestApplyInsets();
    }

    public static void addHeader(LinearLayout page, Context context, String title, String subtitle) {
        LinearLayout header = new LinearLayout(context);
        header.setOrientation(LinearLayout.VERTICAL);
        header.setPadding(dp(context, 22), dp(context, 24), dp(context, 22), dp(context, 24));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{NAVY, NAVY_SOFT});
        bg.setCornerRadius(dp(context, 26));
        header.setBackground(bg);
        header.setElevation(dp(context, 4));

        TextView brand = new TextView(context);
        brand.setText("✦  SMV • OFFLINE");
        brand.setTextColor(GOLD);
        brand.setTextSize(11);
        brand.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        brand.setLetterSpacing(0.12f);
        header.addView(brand);

        TextView heading = new TextView(context);
        heading.setText(title);
        heading.setTextColor(Color.WHITE);
        heading.setTextSize(27);
        heading.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        heading.setPadding(0, dp(context, 8), 0, dp(context, 6));
        header.addView(heading);

        View bar = new View(context);
        bar.setBackground(shape(context, GOLD, Color.TRANSPARENT, 2));
        LinearLayout.LayoutParams barParams = new LinearLayout.LayoutParams(dp(context, 44), dp(context, 3));
        barParams.bottomMargin = dp(context, 10);
        header.addView(bar, barParams);

        TextView detail = new TextView(context);
        detail.setText(subtitle);
        detail.setTextColor(Color.rgb(214, 222, 240));
        detail.setTextSize(13);
        detail.setLineSpacing(dp(context, 2), 1f);
        header.addView(detail);

        page.addView(header, matchWrap(context, 16));
    }

    // ---------------------------------------------------------- form styling

    public static void styleLabel(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(12.5f);
        view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        view.setPadding(dp(view, 2), dp(view, 10), 0, dp(view, 4));
        view.setSingleLine(true);
        view.setEllipsize(TextUtils.TruncateAt.END);
    }

    public static void styleField(EditText field) {
        field.setTextColor(INK);
        field.setHintTextColor(Color.rgb(148, 163, 184));
        field.setTextSize(16);
        field.setPadding(dp(field, 14), dp(field, 11), dp(field, 14), dp(field, 11));
        StateListDrawable states = new StateListDrawable();
        states.addState(new int[]{android.R.attr.state_focused},
                surface(field, Color.WHITE, GOLD, 13, 2));
        states.addState(new int[]{}, surface(field, Color.WHITE, LINE, 13, 1));
        field.setBackground(states);
        field.setSingleLine(true);
        field.setMinHeight(dp(field, 50));
    }

    public static void styleButton(Button button) {
        button.setAllCaps(false);
        button.setTextSize(15.5f);
        button.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        button.setMinHeight(dp(button, 54));
        button.setPadding(dp(button, 16), dp(button, 10), dp(button, 16), dp(button, 10));
        button.setTextColor(new ColorStateList(
                new int[][]{new int[]{-android.R.attr.state_enabled}, new int[]{}},
                new int[]{MUTED, NAVY}));
        GradientDrawable enabled = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{Color.rgb(240, 186, 74), GOLD});
        enabled.setCornerRadius(dp(button, 16));
        GradientDrawable disabled = new GradientDrawable();
        disabled.setColor(Color.rgb(226, 228, 234));
        disabled.setCornerRadius(dp(button, 16));
        StateListDrawable states = new StateListDrawable();
        states.addState(new int[]{-android.R.attr.state_enabled}, disabled);
        states.addState(new int[]{}, enabled);
        button.setBackground(new RippleDrawable(
                ColorStateList.valueOf(Color.argb(70, 20, 33, 61)), states, null));
        button.setStateListAnimator(null);
        button.setElevation(dp(button, 3));
    }

    /** Secondary (outlined) button used for expanders and minor actions. */
    public static void styleGhostButton(Button button) {
        button.setAllCaps(false);
        button.setTextSize(14);
        button.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        button.setTextColor(NAVY);
        button.setMinHeight(dp(button, 46));
        button.setBackground(new RippleDrawable(
                ColorStateList.valueOf(Color.argb(40, 20, 33, 61)),
                surface(button, GOLD_SOFT, GOLD, 14, 1), null));
        button.setStateListAnimator(null);
    }

    public static void styleStatus(TextView view) {
        view.setTextColor(Color.rgb(13, 93, 112));
        view.setTextSize(13);
        view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        view.setPadding(dp(view, 14), dp(view, 11), dp(view, 14), dp(view, 11));
        view.setBackground(surface(view, INFO_SOFT, Color.rgb(190, 225, 232), 14, 1));
    }

    public static void styleOutput(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(14.5f);
        view.setLineSpacing(dp(view, 3), 1.05f);
        view.setPadding(dp(view, 16), dp(view, 16), dp(view, 16), dp(view, 18));
        view.setBackground(surface(view, Color.WHITE, LINE, 18, 1));
    }

    public static void styleCard(TextView view) {
        view.setTextColor(INK);
        view.setTextSize(15);
        view.setPadding(dp(view, 16), dp(view, 15), dp(view, 16), dp(view, 15));
        view.setBackground(surface(view, Color.WHITE, LINE, 18, 1));
        view.setElevation(dp(view, 1));
    }

    // ------------------------------------------------------ building blocks

    public static LinearLayout newCard(Context context) {
        LinearLayout card = new LinearLayout(context);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(context, 16), dp(context, 16), dp(context, 16), dp(context, 16));
        card.setBackground(shape(context, Color.WHITE, LINE, 20));
        card.setElevation(dp(context, 2));
        return card;
    }

    public static void addCard(LinearLayout parent, LinearLayout card) {
        parent.addView(card, matchWrap(parent.getContext(), 14));
    }

    public static void addCardTitle(LinearLayout card, String title, String subtitle) {
        Context c = card.getContext();
        LinearLayout row = new LinearLayout(c);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        View marker = new View(c);
        marker.setBackground(shape(c, GOLD, Color.TRANSPARENT, 2));
        row.addView(marker, new LinearLayout.LayoutParams(dp(c, 4), dp(c, 22)));
        TextView heading = text(c, title, 17, INK, true);
        heading.setPadding(dp(c, 10), 0, 0, 0);
        row.addView(heading);
        card.addView(row, matchWrap(c, 0));
        if (subtitle != null && !subtitle.isEmpty()) {
            TextView sub = text(c, subtitle, 12.5f, MUTED, false);
            sub.setPadding(dp(c, 14), dp(c, 3), 0, 0);
            card.addView(sub, matchWrap(c, 0));
        }
        addGap(card, c, 12);
    }

    public static void addKeyValue(LinearLayout card, String key, String value) {
        Context c = card.getContext();
        LinearLayout row = new LinearLayout(c);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(c, 9), 0, dp(c, 9));
        TextView k = text(c, key, 13.5f, MUTED, false);
        TextView v = text(c, value, 14.5f, INK, true);
        v.setGravity(Gravity.END);
        row.addView(k, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        row.addView(v, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.4f));
        card.addView(row, matchWrap(c, 0));
        addDivider(card);
    }

    public static void addDivider(LinearLayout parent) {
        Context c = parent.getContext();
        View line = new View(c);
        line.setBackgroundColor(LINE);
        parent.addView(line, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
    }

    /** Small rounded label/value block used for Panchangam and chart summaries. */
    public static LinearLayout tile(Context c, String label, String value, int fill) {
        LinearLayout tile = new LinearLayout(c);
        tile.setOrientation(LinearLayout.VERTICAL);
        tile.setPadding(dp(c, 12), dp(c, 10), dp(c, 12), dp(c, 11));
        tile.setBackground(shape(c, fill, Color.TRANSPARENT, 14));
        TextView caption = text(c, label, 11.5f, MUTED, true);
        TextView content = text(c, value == null || value.isEmpty() ? "—" : value, 15, INK, true);
        content.setPadding(0, dp(c, 3), 0, 0);
        tile.addView(caption);
        tile.addView(content);
        return tile;
    }

    public static void addTileRow(LinearLayout card, View... tiles) {
        Context c = card.getContext();
        LinearLayout row = new LinearLayout(c);
        row.setOrientation(LinearLayout.HORIZONTAL);
        for (int i = 0; i < tiles.length; i++) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f);
            if (i > 0) lp.leftMargin = dp(c, 8);
            row.addView(tiles[i], lp);
        }
        card.addView(row, matchWrap(c, 8));
    }

    public static TextView chip(Context c, String value, int foreground, int background) {
        TextView chip = text(c, value, 12, foreground, true);
        chip.setPadding(dp(c, 10), dp(c, 5), dp(c, 10), dp(c, 5));
        chip.setBackground(shape(c, background, Color.TRANSPARENT, 12));
        return chip;
    }

    public static TextView text(Context c, String value, float sizeSp, int color, boolean bold) {
        TextView view = new TextView(c);
        view.setText(value);
        view.setTextSize(sizeSp);
        view.setTextColor(color);
        if (bold) view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        return view;
    }

    /** Adds a caption and a styled input to {@code parent} and returns the input. */
    public static EditText field(Context context, LinearLayout parent, String label, String initial) {
        TextView caption = new TextView(context);
        caption.setText(label);
        styleLabel(caption);
        parent.addView(caption, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        EditText input = new EditText(context);
        styleField(input);
        input.setText(initial);
        parent.addView(input, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return input;
    }

    /** Two equal columns in one row; each column is a vertical layout for {@link #field}. */
    public static LinearLayout[] addColumns(LinearLayout parent, Context context) {
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout left = new LinearLayout(context);
        left.setOrientation(LinearLayout.VERTICAL);
        LinearLayout right = new LinearLayout(context);
        right.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams leftParams = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        leftParams.rightMargin = dp(context, 6);
        LinearLayout.LayoutParams rightParams = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        rightParams.leftMargin = dp(context, 6);
        row.addView(left, leftParams);
        row.addView(right, rightParams);
        parent.addView(row, matchWrap(context, 0));
        return new LinearLayout[]{left, right};
    }

    public static void addGap(LinearLayout page, Context context, int heightDp) {
        View gap = new View(context);
        page.addView(gap, new LinearLayout.LayoutParams(1, dp(gap, heightDp)));
    }

    public static LinearLayout.LayoutParams matchWrap(Context context, int bottomMarginDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(context, bottomMarginDp);
        return lp;
    }

    // -------------------------------------------------------------- drawing

    public static GradientDrawable shape(Context context, int fill, int stroke, int radiusDp) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(fill);
        drawable.setCornerRadius(dp(context, radiusDp));
        if (stroke != Color.TRANSPARENT) drawable.setStroke(dp(context, 1), stroke);
        return drawable;
    }

    private static GradientDrawable surface(View view, int fill, int stroke, int radius, int strokeDp) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(fill);
        drawable.setCornerRadius(dp(view, radius));
        drawable.setStroke(dp(view, strokeDp), stroke);
        return drawable;
    }

    public static int dp(Context context, float value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }

    private static int dp(View view, float value) {
        return dp(view.getContext(), value);
    }
}

// UI design tokens and native component styling are shared by the SMV ASTRO screens.
