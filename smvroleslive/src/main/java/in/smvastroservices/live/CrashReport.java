package in.smvastroservices.live;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;
import android.widget.ScrollView;
import android.widget.TextView;

/** Saves the last uncaught crash and shows it on the next launch, so it can be read without a computer. */
public final class CrashReport {
    private static final String PREFS = "smv_crash_report";
    private static final String KEY = "trace";
    private static boolean installed = false;

    private CrashReport() { }

    public static synchronized void install(Context context) {
        if (installed) return;
        installed = true;
        final Context app = context.getApplicationContext();
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            try {
                String report = "Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ") "
                        + Build.MANUFACTURER + " " + Build.MODEL + "\n" + Log.getStackTraceString(error);
                // commit(), not apply(): the process is about to die.
                app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, report).commit();
            } catch (Throwable ignored) { }
            if (previous != null) previous.uncaughtException(thread, error);
        });
    }

    public static void showLast(Activity activity) {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        final String report = prefs.getString(KEY, "");
        if (report.isEmpty()) return;
        prefs.edit().remove(KEY).apply();
        TextView view = new TextView(activity);
        view.setText(report);
        view.setTextSize(12);
        view.setTextIsSelectable(true);
        view.setPadding(32, 24, 32, 24);
        ScrollView scroll = new ScrollView(activity);
        scroll.addView(view);
        new AlertDialog.Builder(activity)
                .setTitle("Crash report")
                .setView(scroll)
                .setPositiveButton("Copy", (dialog, which) -> {
                    ClipboardManager clipboard = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
                    if (clipboard != null) clipboard.setPrimaryClip(ClipData.newPlainText("SMV crash", report));
                })
                .setNegativeButton("Close", null)
                .show();
    }
}
