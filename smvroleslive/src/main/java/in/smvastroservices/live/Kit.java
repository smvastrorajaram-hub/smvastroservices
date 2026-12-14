package in.smvastroservices.live;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.text.InputType;
import android.text.SpannableString;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.TextUtils;
import android.text.style.ForegroundColorSpan;
import android.text.style.RelativeSizeSpan;
import android.text.style.StyleSpan;
import android.util.Base64;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/** Small view builder used by every shared dashboard screen; all styling is delegated to {@link LiveUi}. */
public final class Kit {
    public interface Work { void run() throws Exception; }

    /** Tone of a status chip. */
    public static final int TONE_NEUTRAL = 0, TONE_GOOD = 1, TONE_WARN = 2, TONE_BAD = 3;

    /** A tappable 1-5 star rating control. */
    public static final class StarPicker {
        private int value;
        private final TextView[] stars = new TextView[5];
        private final int on, off;
        StarPicker(int initial, int on, int off) { this.value = Math.max(1, Math.min(5, initial)); this.on = on; this.off = off; }
        public int value() { return value; }
        void paint() {
            for (int i = 0; i < stars.length; i++) {
                if (stars[i] == null) continue;
                stars[i].setText(i < value ? "\u2605" : "\u2606");
                stars[i].setTextColor(i < value ? on : off);
            }
        }
    }

    public final Activity activity;
    public final LiveUi ui;
    private final String brand;
    private final ExecutorService worker = Executors.newFixedThreadPool(3);
    private final ExecutorService imageWorker = Executors.newFixedThreadPool(2);
    private volatile boolean destroyed = false;
    private volatile long screenGeneration = 0L;
    private final ThreadLocal<Long> workGeneration = new ThreadLocal<>();
    public LinearLayout page;
    private TextView message;
    private ScrollView scroll;

    public Kit(Activity activity, LiveUi ui, String brand) { this.activity = activity; this.ui = ui; this.brand = brand; }

    public void destroy() {
        destroyed = true;
        screenGeneration++;
        worker.shutdownNow();
        imageWorker.shutdownNow();
    }

    private long currentGeneration() {
        Long inherited = workGeneration.get();
        return inherited == null ? screenGeneration : inherited;
    }

    private void runWork(long generation, Work work) throws Exception {
        Long previous = workGeneration.get();
        workGeneration.set(generation);
        try { work.run(); }
        finally {
            if (previous == null) workGeneration.remove();
            else workGeneration.set(previous);
        }
    }

    /** Start a fresh screen. */
    public void begin(String subtitle) {
        if (destroyed) return;
        screenGeneration++;
        scroll = new ScrollView(activity);
        scroll.setFillViewport(true);
        page = new LinearLayout(activity);
        page.setOrientation(LinearLayout.VERTICAL);
        ui.stylePage(page);
        scroll.addView(page);
        ui.addHeader(page, activity, brand, subtitle);
        message = new TextView(activity);
        ui.styleStatus(message);
        message.setVisibility(View.GONE);
        page.addView(message, params());
        activity.setContentView(scroll);
    }

    public void ui(Runnable action) {
        long generation = currentGeneration();
        if (destroyed || action == null || generation != screenGeneration) return;
        activity.runOnUiThread(() -> {
            if (!destroyed && generation == screenGeneration && !activity.isFinishing() && !activity.isDestroyed()) action.run();
        });
    }

    /** Shows a status line; an empty text hides the status box completely. */
    public void say(String text) {
        if (!destroyed && currentGeneration() == screenGeneration && message != null) {
            String value = text == null ? "" : text;
            message.setText(value);
            message.setVisibility(value.isEmpty() ? View.GONE : View.VISIBLE);
        }
    }

    public void task(String label, Work work) {
        if (destroyed || work == null) return;
        long generation = currentGeneration();
        if (generation != screenGeneration) return;
        say(label);
        try {
            worker.execute(() -> {
                if (destroyed || generation != screenGeneration) return;
                try { runWork(generation, work); }
                catch (Exception error) {
                    Log.e("SMVNativeKit", "Dashboard request failed.", error);
                    String message = UserMessages.fromException(error);
                    ui(() -> say(message));
                }
            });
        } catch (RejectedExecutionException ignored) { }
    }

    /** Run background work without changing the status line (used by pollers). */
    public void quiet(Work work) {
        if (destroyed || work == null) return;
        long generation = currentGeneration();
        if (generation != screenGeneration) return;
        try {
            worker.execute(() -> {
                if (destroyed || generation != screenGeneration) return;
                try { runWork(generation, work); }
                catch (Exception error) { Log.w("SMVNativeKit", "Background refresh failed.", error); }
            });
        } catch (RejectedExecutionException ignored) { }
    }

    public LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    public int dp(float value) { return Math.round(value * activity.getResources().getDisplayMetrics().density); }

    // ------------------------------------------------------------------ colour helpers
    private boolean darkTheme() {
        int c = ui.surface();
        double luminance = (0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c)) / 255d;
        return luminance < 0.5d;
    }

    private static int blend(int top, int bottom, float amount) {
        float inv = 1f - amount;
        return Color.rgb(Math.round(Color.red(top) * amount + Color.red(bottom) * inv),
                Math.round(Color.green(top) * amount + Color.green(bottom) * inv),
                Math.round(Color.blue(top) * amount + Color.blue(bottom) * inv));
    }

    private int lineColor() { return blend(ui.ink(), ui.surface(), 0.16f); }

    private int toneColor(int tone) {
        boolean dark = darkTheme();
        switch (tone) {
            case TONE_GOOD: return dark ? Color.parseColor("#81C784") : Color.parseColor("#2E7D32");
            case TONE_WARN: return dark ? Color.parseColor("#FFB74D") : Color.parseColor("#B45309");
            case TONE_BAD: return dark ? Color.parseColor("#FF8A80") : Color.parseColor("#C62828");
            default: return ui.muted();
        }
    }

    public int starColor() { return Color.parseColor("#FFB300"); }

    private GradientDrawable box(int fill, int stroke, int strokeDp, float radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(radiusDp));
        if (strokeDp > 0) d.setStroke(dp(strokeDp), stroke);
        return d;
    }

    // ------------------------------------------------------------------ simple blocks
    public TextView heading(String text) {
        TextView view = new TextView(activity); ui.styleLabel(view); view.setTextSize(18); view.setText(text);
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(14); page.addView(view, lp); return view;
    }

    public TextView note(String text) {
        TextView view = new TextView(activity); ui.styleOutput(view); view.setText(text);
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8); page.addView(view, lp); return view;
    }

    public TextView small(String text) {
        TextView view = new TextView(activity); ui.styleLabel(view); view.setText(text); view.setTextSize(12);
        view.setTextColor(ui.muted()); page.addView(view, params()); return view;
    }

    public EditText field(String label, String hint, boolean secret) { return input(label, hint, secret ? 1 : 0); }
    public EditText numberField(String label, String hint) { return input(label, hint, 2); }
    public EditText multiline(String label, String hint) { return input(label, hint, 3); }

    private EditText input(String label, String hint, int kind) {
        TextView caption = new TextView(activity); ui.styleLabel(caption); caption.setText(label); page.addView(caption, params());
        EditText edit = new EditText(activity); ui.styleField(edit); edit.setHint(hint);
        if (kind == 1) edit.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        else if (kind == 2) edit.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        else if (kind == 3) { edit.setSingleLine(false); edit.setMinLines(4); edit.setGravity(Gravity.TOP | Gravity.START);
            edit.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES); }
        LinearLayout.LayoutParams lp = params(); lp.bottomMargin = dp(4); page.addView(edit, lp);
        return edit;
    }

    /** Drop-down with readable text on every theme (light or dark). */
    public Spinner choice(String label, String... options) {
        TextView caption = new TextView(activity); ui.styleLabel(caption); caption.setText(label); page.addView(caption, params());
        FrameLayout holder = new FrameLayout(activity);
        holder.setBackground(box(ui.surface(), blend(ui.ink(), ui.surface(), 0.35f), 1, Math.max(8, ui.radius())));
        Spinner spinner = new Spinner(activity);
        ArrayAdapter<String> adapter = new ArrayAdapter<String>(activity, android.R.layout.simple_spinner_item, options) {
            @Override public View getView(int position, View convert, ViewGroup parent) {
                TextView t = (TextView) super.getView(position, convert, parent);
                t.setTextColor(ui.ink()); t.setTextSize(15); t.setPadding(dp(14), dp(12), dp(34), dp(12));
                return t;
            }
            @Override public View getDropDownView(int position, View convert, ViewGroup parent) {
                TextView t = (TextView) super.getDropDownView(position, convert, parent);
                t.setTextColor(ui.ink()); t.setBackgroundColor(ui.surface()); t.setTextSize(15); t.setPadding(dp(16), dp(14), dp(16), dp(14));
                return t;
            }
        };
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinner.setAdapter(adapter);
        spinner.setBackground(null);
        spinner.setPopupBackgroundDrawable(new ColorDrawable(ui.surface()));
        holder.addView(spinner, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        TextView arrow = new TextView(activity);
        arrow.setText("\u25BE"); arrow.setTextSize(16); arrow.setTextColor(ui.muted());
        FrameLayout.LayoutParams alp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.END | Gravity.CENTER_VERTICAL);
        alp.rightMargin = dp(14);
        arrow.setClickable(false);
        holder.addView(arrow, alp);
        LinearLayout.LayoutParams lp = params(); lp.bottomMargin = dp(4); page.addView(holder, lp);
        return spinner;
    }

    /** A tappable five-star control; read the choice with {@link StarPicker#value()}. */
    public StarPicker starPicker(String label, int initial) {
        TextView caption = new TextView(activity); ui.styleLabel(caption); caption.setText(label); page.addView(caption, params());
        final StarPicker picker = new StarPicker(initial, starColor(), blend(ui.ink(), ui.surface(), 0.4f));
        LinearLayout row = new LinearLayout(activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(2), 0, dp(6));
        for (int i = 0; i < 5; i++) {
            final int index = i + 1;
            TextView star = new TextView(activity);
            star.setTextSize(34);
            star.setPadding(0, 0, dp(10), 0);
            star.setOnClickListener(v -> { picker.value = index; picker.paint(); });
            picker.stars[i] = star;
            row.addView(star);
        }
        picker.paint();
        page.addView(row, params());
        return picker;
    }

    public Button button(String label, Runnable action) {
        Button view = new Button(activity); view.setText(label); ui.styleButton(view);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8); page.addView(view, lp); return view;
    }

    /** Secondary action: outlined, used for Back / Logout / Refresh. */
    public Button ghost(String label, Runnable action) {
        Button view = new Button(activity); view.setText(label); ui.styleButton(view);
        view.setTextColor(ui.ink());
        view.setBackground(box(Color.TRANSPARENT, ui.accent(), 2, Math.max(8, ui.radius())));
        view.setElevation(0f);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8); page.addView(view, lp); return view;
    }

    /** Destructive action: red outline (Reject, Delete, Cancel). */
    public Button danger(String label, Runnable action) {
        Button view = new Button(activity); view.setText(label); ui.styleButton(view);
        int red = toneColor(TONE_BAD);
        view.setTextColor(red);
        view.setBackground(box(Color.TRANSPARENT, red, 2, Math.max(8, ui.radius())));
        view.setElevation(0f);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8); page.addView(view, lp); return view;
    }

    /** A one-shot action button for pagination / Load more controls. */
    public Button buttonOnce(String label, Runnable action) {
        Button view = new Button(activity); view.setText(label); ui.styleButton(view);
        view.setOnClickListener(v -> {
            if (!view.isEnabled() || destroyed) return;
            view.setEnabled(false);
            view.setVisibility(View.GONE);
            action.run();
        });
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8); page.addView(view, lp); return view;
    }

    /** Navigation card: bold title with a muted description underneath. */
    public Button card(String title, String detail, Runnable action) {
        Button view = new Button(activity); view.setAllCaps(false);
        SpannableStringBuilder text = new SpannableStringBuilder(title == null ? "" : title);
        text.setSpan(new StyleSpan(Typeface.BOLD), 0, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        if (detail != null && !detail.isEmpty()) {
            int start = text.length() + 1;
            text.append("\n").append(detail);
            text.setSpan(new ForegroundColorSpan(ui.muted()), start, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            text.setSpan(new RelativeSizeSpan(0.86f), start, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        view.setText(text);
        ui.styleCard(view); view.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(9); page.addView(view, lp); return view;
    }

    // ------------------------------------------------------------------ record cards (replace raw JSON text)
    /** An empty bordered box that a screen fills with title, chips, rows and buttons. */
    public LinearLayout recordBox() {
        LinearLayout box = new LinearLayout(activity);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(14), dp(13), dp(14), dp(13));
        box.setBackground(box(ui.surface(), lineColor(), 1, Math.max(6, ui.radius())));
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(10); page.addView(box, lp);
        return box;
    }

    /** Title row with an optional round photo (data: URL, http(s) URL or nothing) and a muted subtitle. */
    public void addTitleRow(LinearLayout box, String title, String subtitle, String photoSource, boolean showAvatar) {
        LinearLayout row = new LinearLayout(activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        if (showAvatar) {
            View avatar = avatar(title, photoSource, 56);
            LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(dp(56), dp(56));
            alp.rightMargin = dp(12);
            row.addView(avatar, alp);
        }
        LinearLayout texts = new LinearLayout(activity);
        texts.setOrientation(LinearLayout.VERTICAL);
        TextView t = new TextView(activity);
        t.setText(title); t.setTextColor(ui.ink()); t.setTextSize(17); t.setTypeface(Typeface.DEFAULT_BOLD);
        texts.addView(t, params());
        if (subtitle != null && !subtitle.isEmpty()) {
            TextView s = new TextView(activity);
            s.setText(subtitle); s.setTextColor(ui.muted()); s.setTextSize(13);
            texts.addView(s, params());
        }
        row.addView(texts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        box.addView(row, params());
    }

    /** Round avatar: initial letter on a tinted circle, replaced by the photo once it has been decoded. */
    public View avatar(String name, String photoSource, int sizeDp) {
        FrameLayout frame = new FrameLayout(activity);
        GradientDrawable oval = new GradientDrawable();
        oval.setShape(GradientDrawable.OVAL);
        oval.setColor(blend(ui.accent(), ui.surface(), 0.28f));
        frame.setBackground(oval);
        frame.setClipToOutline(true);
        frame.setOutlineProvider(ViewOutlineProvider.BACKGROUND);
        final TextView initial = new TextView(activity);
        String letter = name == null || name.trim().isEmpty() ? "?" : name.trim().substring(0, 1).toUpperCase(java.util.Locale.getDefault());
        initial.setText(letter); initial.setTextSize(Math.max(14, sizeDp / 2.4f)); initial.setTypeface(Typeface.DEFAULT_BOLD);
        initial.setTextColor(ui.ink()); initial.setGravity(Gravity.CENTER);
        frame.addView(initial, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        if (photoSource != null && !photoSource.isEmpty()) {
            ImageView image = new ImageView(activity);
            image.setScaleType(ImageView.ScaleType.CENTER_CROP);
            frame.addView(image, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            loadPhoto(image, initial, photoSource, dp(sizeDp) * 2);
        }
        return frame;
    }

    private void loadPhoto(final ImageView target, final View placeholder, final String source, final int sizePx) {
        if (destroyed) return;
        final long generation = currentGeneration();
        try {
            imageWorker.execute(() -> {
                Bitmap bitmap = null;
                try { bitmap = decodeSource(source, sizePx); } catch (Throwable ignored) { }
                final Bitmap result = bitmap;
                if (result == null || destroyed) return;
                activity.runOnUiThread(() -> {
                    if (destroyed || generation != screenGeneration || activity.isFinishing() || activity.isDestroyed()) return;
                    target.setImageBitmap(result);
                    placeholder.setVisibility(View.GONE);
                });
            });
        } catch (RejectedExecutionException ignored) { }
    }

    private static Bitmap decodeSource(String source, int sizePx) throws Exception {
        byte[] bytes;
        if (source.startsWith("data:")) {
            int comma = source.indexOf(',');
            if (comma < 0) return null;
            bytes = Base64.decode(source.substring(comma + 1), Base64.DEFAULT);
        } else if (source.startsWith("https://") || source.startsWith("http://")) {
            HttpURLConnection c = (HttpURLConnection) new URL(source).openConnection();
            try {
                c.setConnectTimeout(15000); c.setReadTimeout(20000);
                try (InputStream in = c.getInputStream()) {
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    byte[] buffer = new byte[8192]; int n;
                    while ((n = in.read(buffer)) > 0) {
                        out.write(buffer, 0, n);
                        if (out.size() > 6 * 1024 * 1024) return null;
                    }
                    bytes = out.toByteArray();
                }
            } finally { c.disconnect(); }
        } else return null;
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
        int sample = 1;
        while (bounds.outWidth / (sample * 2) >= sizePx && bounds.outHeight / (sample * 2) >= sizePx) sample *= 2;
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inSampleSize = sample;
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
    }

    /** Pill-shaped status chips, one row. */
    public void addChips(LinearLayout box, java.util.List<String> texts, java.util.List<Integer> tones) {
        if (texts == null || texts.isEmpty()) return;
        LinearLayout row = new LinearLayout(activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        for (int i = 0; i < texts.size() && i < 4; i++) {
            int tone = tones != null && i < tones.size() ? tones.get(i) : TONE_NEUTRAL;
            int color = toneColor(tone);
            TextView chip = new TextView(activity);
            chip.setText(texts.get(i)); chip.setTextSize(12); chip.setTypeface(Typeface.DEFAULT_BOLD);
            chip.setTextColor(color); chip.setSingleLine(true); chip.setEllipsize(TextUtils.TruncateAt.END);
            chip.setPadding(dp(11), dp(4), dp(11), dp(4));
            chip.setBackground(box(Color.argb(40, Color.red(color), Color.green(color), Color.blue(color)), Color.argb(110, Color.red(color), Color.green(color), Color.blue(color)), 1, 20));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.rightMargin = dp(8);
            row.addView(chip, lp);
        }
        LinearLayout.LayoutParams rlp = params(); rlp.topMargin = dp(9);
        box.addView(row, rlp);
    }

    /** Star line such as ★★★★☆ 4.0 (12 reviews). A rating that is not a number ("New") is shown as text. */
    public void addStars(LinearLayout box, String rating, String reviewCount) {
        TextView view = new TextView(activity);
        view.setTextSize(15);
        SpannableStringBuilder text = new SpannableStringBuilder();
        double value = -1;
        try { value = Double.parseDouble(rating.trim()); } catch (Exception ignored) { }
        if (value >= 0) {
            text.append(starsText(value));
            text.setSpan(new ForegroundColorSpan(starColor()), 0, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            int emptyFrom = text.toString().indexOf('\u2606');
            if (emptyFrom >= 0) text.setSpan(new ForegroundColorSpan(blend(ui.ink(), ui.surface(), 0.4f)), emptyFrom, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            int from = text.length();
            text.append("  ").append(String.format(java.util.Locale.US, "%.1f", value));
            if (reviewCount != null && !reviewCount.isEmpty() && !"0".equals(reviewCount)) text.append(" (").append(reviewCount).append(" reviews)");
            text.setSpan(new ForegroundColorSpan(ui.ink()), from, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        } else {
            text.append(starsText(0d)).append("  ").append(rating == null || rating.isEmpty() ? "New" : rating);
            text.setSpan(new ForegroundColorSpan(ui.muted()), 0, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        view.setText(text);
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8);
        box.addView(view, lp);
    }

    /** "★★★★☆" for a 0-5 rating. */
    public static String starsText(double rating) {
        int filled = (int) Math.round(Math.max(0d, Math.min(5d, rating)));
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < 5; i++) b.append(i < filled ? '\u2605' : '\u2606');
        return b.toString();
    }

    /** A quoted paragraph (review text, question, answer). */
    public void addParagraph(LinearLayout box, String text) {
        TextView view = new TextView(activity);
        view.setText(text); view.setTextColor(ui.ink()); view.setTextSize(14); view.setLineSpacing(dp(2), 1.05f);
        view.setPadding(dp(10), dp(2), 0, dp(2));
        LinearLayout holder = new LinearLayout(activity);
        holder.setOrientation(LinearLayout.HORIZONTAL);
        View bar = new View(activity);
        bar.setBackgroundColor(ui.accent());
        holder.addView(bar, new LinearLayout.LayoutParams(dp(3), ViewGroup.LayoutParams.MATCH_PARENT));
        holder.addView(view, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(10);
        box.addView(holder, lp);
    }

    /** A plain paragraph without the quote accent bar, for review messages. */
    public void addPlainParagraph(LinearLayout box, String text) {
        TextView view = new TextView(activity);
        view.setText(text);
        view.setTextColor(ui.ink());
        view.setTextSize(14);
        view.setLineSpacing(dp(2), 1.05f);
        view.setPadding(dp(2), dp(2), dp(2), dp(2));
        LinearLayout.LayoutParams lp = params();
        lp.topMargin = dp(10);
        box.addView(view, lp);
    }

    /** A label / value line with a thin divider above it. */
    public void addRow(LinearLayout box, String label, String value, final String copyValue) {
        View line = new View(activity);
        line.setBackgroundColor(lineColor());
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1);
        llp.topMargin = dp(8);
        box.addView(line, llp);
        LinearLayout row = new LinearLayout(activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(7), 0, 0);
        TextView l = new TextView(activity);
        l.setText(label); l.setTextColor(ui.muted()); l.setTextSize(12.5f);
        row.addView(l, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.4f));
        TextView v = new TextView(activity);
        v.setText(value); v.setTextColor(ui.ink()); v.setTextSize(14); v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setGravity(Gravity.END);
        if (copyValue != null && !copyValue.isEmpty()) v.setOnClickListener(x -> copy(copyValue));
        row.addView(v, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.6f));
        box.addView(row, params());
    }

    /** Adds a button inside a record box (accept / reject / open). */
    public Button boxButton(LinearLayout box, String label, int tone, Runnable action) {
        Button view = new Button(activity); view.setText(label); ui.styleButton(view);
        if (tone == TONE_BAD) {
            int red = toneColor(TONE_BAD);
            view.setTextColor(red);
            view.setBackground(box(Color.TRANSPARENT, red, 2, Math.max(8, ui.radius())));
            view.setElevation(0f);
        } else if (tone == TONE_NEUTRAL) {
            view.setTextColor(ui.ink());
            view.setBackground(box(Color.TRANSPARENT, ui.accent(), 2, Math.max(8, ui.radius())));
            view.setElevation(0f);
        }
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(10); box.addView(view, lp);
        return view;
    }

    public void copy(String text) {
        try {
            ClipboardManager manager = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
            if (manager != null) manager.setPrimaryClip(ClipData.newPlainText("SMV", text));
            Toast.makeText(activity, "Copied", Toast.LENGTH_SHORT).show();
        } catch (Exception ignored) { }
    }

    public void openLink(String url) {
        try { activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
        catch (Exception error) { say("Could not open the link."); }
    }

    public static String text(EditText field) { return field == null ? "" : field.getText().toString().trim(); }
    public static double number(EditText field) { try { return Double.parseDouble(text(field)); } catch (Exception e) { return 0d; } }
    public static String selected(Spinner spinner) { Object o = spinner == null ? null : spinner.getSelectedItem(); return o == null ? "" : String.valueOf(o); }

    public static String rupees(double paise) { return String.format(java.util.Locale.US, "\u20B9%.2f", paise / 100d); }
    public static String readable(String key) {
        String t = String.valueOf(key == null ? "" : key).replace('_', ' ').replace('-', ' ').replaceAll("([a-z0-9])([A-Z])", "$1 $2").trim();
        return t.isEmpty() ? "Details" : t.substring(0, 1).toUpperCase() + t.substring(1);
    }
}