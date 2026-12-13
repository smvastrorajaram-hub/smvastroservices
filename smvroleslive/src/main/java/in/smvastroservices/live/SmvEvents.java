package in.smvastroservices.live;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;

/**
 * Native client for GET /live/events (server-sent events) - the same real-time channel the website
 * uses for incoming Live requests, session state changes, chat messages and WebRTC signals.
 * The replay cursor is stored so a reconnect after the app was in the background resumes
 * from the last handled event instead of losing a call request.
 */
public final class SmvEvents {
    public interface Listener { void onEvent(JSONObject event); void onState(boolean connected); }

    private final SmvApi api;
    private final SharedPreferences prefs;
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile Listener listener;
    private volatile boolean running = false;
    private volatile long generation = 0L;
    private volatile HttpURLConnection current;
    private Thread thread;

    public SmvEvents(Context context, SmvApi api) {
        this.api = api;
        this.prefs = context.getApplicationContext().getSharedPreferences("smv_live_cursor", Context.MODE_PRIVATE);
    }

    public synchronized void start(Listener target) {
        listener = target;
        if (running) return;
        running = true;
        long runGeneration = ++generation;
        thread = new Thread(() -> loop(runGeneration), "smv-live-events");
        thread.setDaemon(true);
        thread.start();
    }

    public synchronized void stop() {
        running = false;
        generation++;
        listener = null;
        HttpURLConnection c = current;
        current = null;
        if (c != null) { try { c.disconnect(); } catch (Exception ignored) { } }
        if (thread != null) thread.interrupt();
        thread = null;
    }

    private long cursor(String uid) { return prefs.getLong("c:" + uid, 0L); }
    private void saveCursor(String uid, long value, boolean reset) {
        long next = Math.max(0L, value);
        long old = cursor(uid);
        prefs.edit().putLong("c:" + uid, reset ? next : Math.max(old, next)).apply();
    }

    private boolean isCurrent(long runGeneration) {
        return running && generation == runGeneration;
    }

    private void loop(long runGeneration) {
        long backoff = 1500L;
        while (isCurrent(runGeneration)) {
            String uid = api.uid();
            boolean gotReady = false;
            HttpURLConnection connection = null;
            try {
                connection = api.openStream("/live/events?after=" + cursor(uid));
                synchronized (this) {
                    if (!isCurrent(runGeneration)) { connection.disconnect(); break; }
                    current = connection;
                }
                int code = connection.getResponseCode();
                if (code != 200) throw new Exception("HTTP " + code);
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8))) {
                    StringBuilder data = new StringBuilder();
                    long frameId = 0L;
                    String line;
                    while (isCurrent(runGeneration) && (line = reader.readLine()) != null) {
                        if (line.isEmpty()) {
                            if (data.length() > 0) {
                                try {
                                    JSONObject event = new JSONObject(data.toString());
                                    if ("live.ready".equals(event.optString("type"))) {
                                        gotReady = true;
                                        backoff = 1500L;
                                        saveCursor(uid, event.optLong("cursor", frameId), event.optBoolean("resetCursor", false));
                                        notifyState(true, runGeneration);
                                    }
                                    dispatch(event, runGeneration);
                                    if (frameId > 0) saveCursor(uid, frameId, false);
                                } catch (Exception ignoredFrame) { }
                            }
                            data.setLength(0);
                            frameId = 0L;
                        } else if (line.startsWith("data:")) {
                            data.append(line.substring(5).trim());
                        } else if (line.startsWith("id:")) {
                            try { frameId = Long.parseLong(line.substring(3).trim()); } catch (Exception ignored) { }
                        }
                    }
                }
            } catch (Exception error) {
                // Read timeout (no heartbeat for 60s) or network loss: reconnect below.
            } finally {
                if (connection != null) {
                    synchronized (this) { if (current == connection) current = null; }
                    try { connection.disconnect(); } catch (Exception ignored) { }
                }
            }
            if (gotReady) notifyState(false, runGeneration);
            if (!isCurrent(runGeneration)) break;
            try { Thread.sleep(backoff); } catch (InterruptedException stopped) { break; }
            backoff = Math.min(backoff * 2L, 15000L);
        }
    }

    private void dispatch(JSONObject event, long runGeneration) {
        Listener target = listener;
        if (target != null) main.post(() -> {
            if (isCurrent(runGeneration) && listener == target) target.onEvent(event);
        });
    }

    private void notifyState(boolean connected, long runGeneration) {
        Listener target = listener;
        if (target != null) main.post(() -> {
            if (isCurrent(runGeneration) && listener == target) target.onState(connected);
        });
    }
}
