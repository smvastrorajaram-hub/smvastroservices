package in.smvastroservices.live;

import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.text.method.ScrollingMovementMethod;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * One Live Call Live Chat session, for either the Customer or the Astrologer. It follows the same state machine the website
 * uses (ringing -> preparing -> connecting -> active -> ended) and is driven by the SSE events plus a light recovery poll.
 * The screen is drawn with the owning app's own NativeUi through {@link Kit}.
 */
public final class LiveRoom {
    private final Host host;
    private final Kit kit;
    private final SmvApi api;
    private final boolean isCustomer;
    private final Runnable onClose;
    private final Handler main = new Handler(Looper.getMainLooper());
    private JSONObject session;
    private String id;
    private String lastRenderedState = "";
    private TextView clock, status, messagesView, voiceStatus;
    private EditText input;
    private String draft = "";
    private final StringBuilder transcript = new StringBuilder();
    private final Set<String> seenMessages = new HashSet<>();
    private final Set<String> seenSignals = new HashSet<>();
    private final List<JSONObject> pendingSignals = new ArrayList<>();
    private long messageSinceMs = 0L, signalSinceMs = 0L;
    private SmvVoice voice;
    private boolean voiceStarting = false, readySent = false, muted = false, speaker = false;
    private volatile boolean stopped = false;
    private final AtomicBoolean recovering = new AtomicBoolean(false);
    private final AtomicBoolean loadingMessages = new AtomicBoolean(false);
    private final Runnable tick = new Runnable() {
        @Override public void run() { if (stopped) return; updateClock(); main.postDelayed(this, 1000L); }
    };
    private final Runnable poll = new Runnable() {
        @Override public void run() { if (stopped) return; recover(); main.postDelayed(this, 5000L); }
    };

    public LiveRoom(Host host, JSONObject session, boolean isCustomer, Runnable onClose) {
        this.host = host; this.kit = host.kit(); this.api = host.api();
        this.session = session; this.id = session.optString("id"); this.isCustomer = isCustomer; this.onClose = onClose;
    }

    public String sessionId() { return id; }

    public void show() {
        stopped = false;
        render();
        main.postDelayed(tick, 1000L);
        main.postDelayed(poll, 4000L);
        recover();
    }

    public void stop() {
        if (stopped) return;
        stopped = true;
        voiceStarting = false;
        main.removeCallbacks(tick); main.removeCallbacks(poll);
        if (voice != null) { voice.close(); voice = null; }
    }

    private String state() { return session.optString("state", session.optString("status", "")); }
    private boolean isCall() { return "call".equalsIgnoreCase(session.optString("mode")); }
    private String other() {
        return isCustomer ? session.optString("astrologerName", "Astrologer") : session.optString("customerName", "Customer");
    }
    private String ownName() {
        String value = session.optString(isCustomer ? "customerName" : "astrologerName", "").trim();
        if (value.isEmpty() || "null".equalsIgnoreCase(value)) return isCustomer ? "Customer" : "Astrologer";
        return value;
    }

    // ------------------------------------------------------------------ events from SSE
    public void onEvent(JSONObject ev) {
        if (stopped || ev == null) return;
        String type = ev.optString("type");
        JSONObject s = ev.optJSONObject("session");
        if (s != null && id.equals(s.optString("id"))) { apply(s); return; }
        if ("live.chat.message".equals(type)) { JSONObject m = ev.optJSONObject("message"); if (m != null && id.equals(m.optString("sessionId"))) appendMessage(m); }
        else if ("live.call.signal".equals(type)) { JSONObject sig = ev.optJSONObject("signal"); if (sig != null && id.equals(sig.optString("sessionId"))) handleSignal(sig); }
    }

    private void apply(JSONObject next) {
        if (stopped || next == null) return;
        session = next;
        String now = state();
        if (!now.equals(lastRenderedState)) render(); else updateClock();
        if ("ended".equals(now) && voice != null) { voice.close(); voice = null; }
        if ("connecting".equals(now) && !isCall() && isCustomer) sendReady(false);
    }

    // ------------------------------------------------------------------ rendering
    private void render() {
        if (stopped) return;
        if (input != null) draft = Kit.text(input);
        lastRenderedState = state();
        String state = lastRenderedState;
        kit.begin((isCall() ? "Live Call" : "Live Chat") + " • " + other());
        kit.heading((isCall() ? "📞 Live Call" : "💬 Live Chat") + " • " + other());
        kit.note("Session ID: " + id + "\nDuration booked: " + session.optInt("minutes") + " min • Rate: " + Kit.rupees(session.optLong("ratePerMinutePaise")) + "/min"
            + (session.optString("origin").isEmpty() ? "" : "\nType: " + session.optString("origin")));
        clock = kit.small("");
        status = kit.note(statusText(state));
        messagesView = null; input = null; voiceStatus = null;

        if ("ringing".equals(state)) {
            if (isCustomer) {
                kit.note("Your call request has been sent to the astrologer. Please wait for acceptance.");
                kit.button("Cancel request", () -> end("customer_cancelled"));
            } else {
                kit.button("Accept", this::accept);
                kit.button("Reject", this::reject);
            }
        } else if ("preparing".equals(state)) {
            kit.note(isCustomer ? "The astrologer is preparing your birth chart..." : "Prepare the customer birth chart. The customer is waiting.");
            birthDetailsCard();
            kit.button("Cancel session", () -> end("participant_ended"));
        } else if ("connecting".equals(state)) {
            birthDetailsCard();
            if (isCall()) callControls(false);
            else if (!isCustomer) kit.button("Connect Customer Chat", () -> sendReady(true));
            else kit.note("Connecting chat...");
            kit.button("Cancel session  ", () -> end("participant_ended"));
        } else if ("active".equals(state)) {
            if (isCall()) callControls(true); else chatArea();
            kit.button("End Session", () -> end("participant_ended"));
        } else if ("ended".equals(state) || "rejected".equals(state) || "expired".equals(state)) {
            endedSummary();
        }
        kit.button("Back to Dashboard", () -> { stop(); onClose.run(); });
        updateClock();
    }

    private String statusText(String state) {
        switch (state) {
            case "ringing": return isCustomer ? "Calling the astrologer..." : "Incoming Live " + (isCall() ? "Call" : "Chat") + " request";
            case "preparing": return "Preparing the birth chart...";
            case "connecting": return "Connecting...";
            case "active": return "Session active";
            case "ended": return "Session ended: " + session.optString("endReason");
            default: return state;
        }
    }

    private void birthDetailsCard() {
        JSONObject b = session.optJSONObject("birthDetails");
        if (b == null) return;
        kit.note("Birth details\nDate: " + b.optString("birthDate") + "  Time: " + b.optString("birthTime")
            + "\nPlace: " + b.optString("birthPlace") + "\nGender: " + b.optString("birthGender"));
    }

    private void chatArea() {
        messagesView = kit.note(transcript.length() == 0 ? "Messages will appear here." : transcript.toString());
        messagesView.setMinHeight(kit.dp(300));
        messagesView.setMaxHeight(kit.dp(420));
        messagesView.setGravity(Gravity.TOP | Gravity.START);
        messagesView.setMovementMethod(new ScrollingMovementMethod());
        input = kit.multiline("Message", "Write your message here...");
        input.setMinLines(3);
        input.setMaxLines(6);
        input.setGravity(Gravity.TOP | Gravity.START);
        input.setText(draft);
        kit.button("Send", this::sendMessage);
        loadMessages();
    }

    private void callControls(boolean active) {
        voiceStatus = kit.note(voice == null ? "Tap below to connect your microphone." : "Voice: connecting...");
        if (voice == null) kit.button(isCustomer ? "Connect to Astrologer" : "Connect Customer Call", this::connectVoice);
        else {
            kit.button(muted ? "Unmute" : "Mute", () -> { muted = !muted; voice.setMuted(muted); render(); });
            kit.button(speaker ? "Earpiece" : "Speaker", () -> { speaker = !speaker; voice.setSpeaker(speaker); render(); });
        }
    }

    private void endedSummary() {
        stop();
        long charged = session.optLong("actualServiceAmountPaise", session.optLong("actualChargePaise"));
        kit.note("Billable minutes: " + session.optInt("billableMinutes") + "\nService value: " + Kit.rupees(charged)
            + (isCustomer ? "\nWallet charged: " + Kit.rupees(session.optLong("actualChargePaise"))
                + "\nBonus Credit used: " + Kit.rupees(session.optLong("bonusCreditUsedPaise"))
                + "\nReleased to wallet: " + Kit.rupees(session.optLong("releasedAmountPaise")) : ""));
        if (isCustomer && session.optInt("billableMinutes") > 0) {
            kit.heading("Review & Rating");
            Kit.StarPicker rating = kit.starPicker("Rating", 5);
            EditText review = kit.multiline("Your review", "Share your experience");
            kit.button("Submit Review", () -> kit.task("Submitting review…", () -> {
                api.post("/live/sessions/" + enc(id) + "/review", new JSONObject().put("rating", rating.value()).put("review", Kit.text(review)));
                kit.ui(() -> kit.say("Review submitted for Admin approval. Thank you!"));
            }));
        }
    }

    private void updateClock() {
        if (clock == null) return;
        String state = state();
        if ("active".equals(state)) {
            long started = parseMs(session.optString("startedAt"));
            long total = session.optLong("minutes") * 60000L;
            if (started > 0) {
                long left = Math.max(0L, started + total - System.currentTimeMillis());
                clock.setText(String.format(Locale.US, "⏱ Remaining %02d:%02d", left / 60000L, (left / 1000L) % 60L));
            }
        } else if ("preparing".equals(state)) {
            long until = parseMs(session.optString("preparationUntil"));
            if (until > 0) { long left = Math.max(0L, until - System.currentTimeMillis()); clock.setText(String.format(Locale.US, "⏳ Preparation %02d:%02d", left / 60000L, (left / 1000L) % 60L)); }
        } else clock.setText("");
    }

    // ------------------------------------------------------------------ actions
    private void accept() {
        if (stopped) return;
        kit.task("Accepting…", () -> {
            if (stopped) return;
            JSONObject r = api.post("/live/sessions/" + enc(id) + "/accept", new JSONObject());
            JSONObject s = r.optJSONObject("session");
            if (stopped) return;
            kit.ui(() -> { if (stopped) return; if (s != null) apply(s); kit.say("."); });
        });
    }

    private void reject() {
        if (stopped) return;
        kit.task("Rejecting…", () -> {
            if (stopped) return;
            api.post("/live/sessions/" + enc(id) + "/reject", new JSONObject());
            if (stopped) return;
            kit.ui(() -> { if (stopped) return; stop(); onClose.run(); });
        });
    }

    private void end(String reason) {
        if (stopped) return;
        kit.task("Ending session…", () -> {
            if (stopped) return;
            JSONObject r = api.post("/live/sessions/" + enc(id) + "/end", new JSONObject().put("reason", reason));
            JSONObject s = r.optJSONObject("session");
            if (stopped) return;
            kit.ui(() -> { if (stopped) return; if (voice != null) { voice.close(); voice = null; } if (s != null) apply(s); else { stop(); onClose.run(); } });
        });
    }

    private void sendReady(boolean force) {
        if (stopped || (readySent && !force)) return;
        readySent = true;
        kit.quiet(() -> {
            try {
                if (stopped) return;
                JSONObject r = api.post("/live/sessions/" + enc(id) + "/ready", new JSONObject().put("mediaConnected", false));
                JSONObject s = r.optJSONObject("session");
                if (!stopped && s != null) kit.ui(() -> { if (!stopped) apply(s); });
            } catch (Exception error) {
                readySent = false;
                if (!stopped) kit.ui(() -> { if (!stopped) kit.say(error.getMessage()); });
            }
        });
    }

    private void sendMessage() {
        if (stopped || input == null) return;
        String text = Kit.text(input);
        if (text.isEmpty()) return;
        input.setText("");
        kit.quiet(() -> {
            try {
                if (stopped) return;
                JSONObject r = api.post("/live/sessions/" + enc(id) + "/messages", new JSONObject().put("text", text));
                JSONObject m = r.optJSONObject("message");
                if (!stopped && m != null) kit.ui(() -> { if (!stopped) appendMessage(m); });
            } catch (Exception error) {
                if (!stopped) kit.ui(() -> { if (!stopped) { kit.say(error.getMessage()); if (input != null) input.setText(text); } });
            }
        });
    }

    private void appendMessage(JSONObject m) {
        if (stopped || m == null) return;
        String mid = m.optString("id");
        if (!mid.isEmpty() && !seenMessages.add(mid)) return;
        boolean mine = api.uid().equals(m.optString("senderUid"));
        transcript.append((mine ? ownName() : other()) + ": ").append(m.optString("text")).append("\n");
        long ms = parseMs(m.optString("createdAt")); if (ms > messageSinceMs) messageSinceMs = ms;
        if (messagesView != null) messagesView.setText(transcript.toString());
    }

    private void loadMessages() {
        if (stopped || !loadingMessages.compareAndSet(false, true)) return;
        kit.quiet(() -> {
            try {
                if (stopped) return;
                JSONObject r = api.get("/live/sessions/" + enc(id) + "/messages?afterMs=" + messageSinceMs + "&limit=100");
                JSONArray list = r.optJSONArray("messages");
                if (stopped || list == null) return;
                kit.ui(() -> {
                    if (stopped) return;
                    for (int i = 0; i < list.length(); i++) { JSONObject m = list.optJSONObject(i); if (m != null) appendMessage(m); }
                });
            } finally { loadingMessages.set(false); }
        });
    }

    // ------------------------------------------------------------------ WebRTC
    private void connectVoice() {
        if (stopped || voiceStarting || voice != null) return;
        host.requireMicrophone(() -> {
            if (stopped || voiceStarting || voice != null) return;
            voiceStarting = true;
            kit.say("Voice connection …");
            kit.quiet(() -> {
                if (stopped) { voiceStarting = false; return; }
                JSONArray servers = null;
                try { servers = api.get("/live/ice-config").optJSONArray("iceServers"); } catch (Exception ignored) { }
                JSONArray ice = servers;
                if (stopped) { voiceStarting = false; return; }
                kit.ui(() -> {
                    if (stopped) { voiceStarting = false; return; }
                    voice = new SmvVoice(kit.activity, isCustomer, new SmvVoice.Callback() {
                        @Override public void onSignal(String type, JSONObject payload) {
                            if (stopped) return;
                            kit.quiet(() -> { if (!stopped) api.post("/live/sessions/" + enc(id) + "/signal", new JSONObject().put("type", type).put("payload", payload)); });
                        }
                        @Override public void onState(String state) {
                            if (stopped || "closed".equals(state)) return;
                            if ("failed".equals(state)) {
                                kit.ui(() -> {
                                    if (stopped) return;
                                    SmvVoice failedVoice = voice;
                                    voice = null;
                                    voiceStarting = false;
                                    if (failedVoice != null) failedVoice.close();
                                    render();
                                    kit.say("WebRTC call connection failed. Check your internet connection and tap Connect to retry.");
                                });
                                return;
                            }
                            kit.ui(() -> { if (!stopped && voiceStatus != null) voiceStatus.setText("Voice: " + state); });
                            if ("connected".equals(state)) kit.quiet(() -> {
                                if (!stopped) api.post("/live/sessions/" + enc(id) + "/ready", new JSONObject().put("mediaConnected", true));
                            });
                        }
                        @Override public void onError(String errorMessage) {
                            if (stopped) return;
                            kit.ui(() -> {
                                if (stopped) return;
                                SmvVoice failedVoice = voice;
                                voice = null;
                                voiceStarting = false;
                                if (failedVoice != null) failedVoice.close();
                                render();
                                kit.say(errorMessage);
                            });
                        }
                    });
                    voice.start(ice);
                    voiceStarting = false;
                    render();
                    for (JSONObject sig : new ArrayList<>(pendingSignals)) handleSignal(sig);
                    pendingSignals.clear();
                    recover();
                });
            });
        });
    }

    private void handleSignal(JSONObject sig) {
        if (stopped || sig == null) return;
        String sid = sig.optString("id");
        if (!sid.isEmpty() && seenSignals.contains(sid)) return;
        if (api.uid().equals(sig.optString("senderUid"))) { seenSignals.add(sid); return; }
        if (voice == null) {
            if (pendingSignals.size() >= 128) pendingSignals.remove(0);
            pendingSignals.add(sig);
            return;
        }
        JSONObject payload = sig.optJSONObject("payload");
        if (payload == null) return;
        if (voice.handleSignal(sig.optString("type"), payload)) {
            if (!sid.isEmpty()) seenSignals.add(sid);
            long ms = parseMs(sig.optString("createdAt")); if (ms > signalSinceMs) signalSinceMs = ms;
        }
    }

    // ------------------------------------------------------------------ recovery polling (SSE can drop in the background)
    private void recover() {
        if (stopped || !recovering.compareAndSet(false, true)) return;
        kit.quiet(() -> {
            try {
                if (stopped) return;
                JSONObject response = api.get("/live/sessions/" + enc(id));
                JSONObject currentSession = response.optJSONObject("session");
                if (stopped) return;
                if (currentSession != null) kit.ui(() -> { if (!stopped) apply(currentSession); });
                String currentState = currentSession == null ? "" : currentSession.optString("state");
                if ("active".equals(currentState) && !isCall()) loadMessages();
                if (!stopped && isCall() && voice != null && ("connecting".equals(currentState) || "active".equals(currentState))) {
                    JSONObject signalResponse = api.get("/live/sessions/" + enc(id) + "/signals?afterMs=" + Math.max(0L, signalSinceMs - 1L) + "&limit=100");
                    JSONArray list = signalResponse.optJSONArray("signals");
                    if (!stopped && list != null) kit.ui(() -> {
                        if (stopped) return;
                        for (int i = 0; i < list.length(); i++) { JSONObject sig = list.optJSONObject(i); if (sig != null) handleSignal(sig); }
                    });
                }
            } finally { recovering.set(false); }
        });
    }

    private static String enc(String v) { return android.net.Uri.encode(v == null ? "" : v); }

    private static long parseMs(String iso) {
        if (iso == null || iso.isEmpty()) return 0L;
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            f.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            String base = iso.length() >= 19 ? iso.substring(0, 19) : iso;
            long ms = f.parse(base).getTime();
            int dot = iso.indexOf('.');
            if (dot > 0 && iso.length() > dot + 1) {
                String frac = iso.substring(dot + 1).replaceAll("[^0-9].*$", "");
                if (!frac.isEmpty()) ms += Long.parseLong((frac + "00").substring(0, 3));
            }
            return ms;
        } catch (Exception e) { return 0L; }
    }
}
