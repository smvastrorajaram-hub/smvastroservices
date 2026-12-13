package in.smvastroservices.live;

import android.app.Activity;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.text.InputType;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Small view builder used by every shared dashboard screen; all styling is delegated to {@link LiveUi}. */
public final class Kit {
    public interface Work { void run() throws Exception; }

    public final Activity activity;
    public final LiveUi ui;
    private final String brand;
    private final ExecutorService worker = Executors.newFixedThreadPool(3);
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

    public void say(String text) {
        if (!destroyed && currentGeneration() == screenGeneration && message != null)
            message.setText(text == null ? "" : text);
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
                    String m = error.getMessage();
                    ui(() -> say(m == null || m.isEmpty() ? "செயல்பாடு தோல்வியடைந்தது." : m));
                }
            });
        } catch (java.util.concurrent.RejectedExecutionException ignored) { }
    }

    /** Run background work without changing the status line (used by pollers). */
    public void quiet(Work work) {
        if (destroyed || work == null) return;
        long generation = currentGeneration();
        if (generation != screenGeneration) return;
        try {
            worker.execute(() -> {
                if (destroyed || generation != screenGeneration) return;
                try { runWork(generation, work); } catch (Exception ignored) { }
            });
        } catch (java.util.concurrent.RejectedExecutionException ignored) { }
    }

    public LinearLayout.LayoutParams params() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    public int dp(float value) { return Math.round(value * activity.getResources().getDisplayMetrics().density); }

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

    public Spinner choice(String label, String... options) {
        TextView caption = new TextView(activity); ui.styleLabel(caption); caption.setText(label); page.addView(caption, params());
        Spinner spinner = new Spinner(activity);
        spinner.setAdapter(new ArrayAdapter<>(activity, android.R.layout.simple_spinner_dropdown_item, options));
        LinearLayout.LayoutParams lp = params(); lp.bottomMargin = dp(4); page.addView(spinner, lp);
        return spinner;
    }

    public Button button(String label, Runnable action) {
        Button view = new Button(activity); view.setText(label); ui.styleButton(view);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8); page.addView(view, lp); return view;
    }

    /** A one-shot action button for pagination / Load more controls. */
    public Button buttonOnce(String label, Runnable action) {
        Button view = new Button(activity); view.setText(label); ui.styleButton(view);
        view.setOnClickListener(v -> {
            if (!view.isEnabled() || destroyed) return;
            view.setEnabled(false);
            view.setText("Loading…");
            action.run();
        });
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(8); page.addView(view, lp); return view;
    }

    public Button card(String title, String detail, Runnable action) {
        Button view = new Button(activity); view.setAllCaps(false); view.setText(title + "\n" + detail);
        ui.styleCard(view); view.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        view.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams lp = params(); lp.topMargin = dp(9); page.addView(view, lp); return view;
    }

    public static String text(EditText field) { return field == null ? "" : field.getText().toString().trim(); }
    public static double number(EditText field) { try { return Double.parseDouble(text(field)); } catch (Exception e) { return 0d; } }
    public static String selected(Spinner spinner) { Object o = spinner == null ? null : spinner.getSelectedItem(); return o == null ? "" : String.valueOf(o); }

    public static String rupees(double paise) { return String.format(java.util.Locale.US, "₹%.2f", paise / 100d); }
    public static String readable(String key) {
        String t = String.valueOf(key == null ? "" : key).replace('_', ' ').replace('-', ' ').replaceAll("([a-z0-9])([A-Z])", "$1 $2").trim();
        return t.isEmpty() ? "Details" : t.substring(0, 1).toUpperCase() + t.substring(1);
    }
}
