package in.smvastroservices.astrologer;

import in.smvastroservices.live.*;

import android.media.Ringtone;
import android.media.RingtoneManager;
import android.widget.EditText;
import android.widget.Spinner;
import org.json.JSONArray;
import org.json.JSONObject;

/** Astrologer dashboard online functions, ASTRO APK-only role dashboard copy. Drawn with the host app's own NativeUi. */
public final class AstroAstrologerDashboard {
    private final Host host;
    private final Kit kit;
    private final SmvApi api;
    private LiveRoom room;
    private Ringtone ringtone;

    public AstroAstrologerDashboard(Host host) { this.host = host; this.kit = host.kit(); this.api = host.api(); }

    public void leave() { stopRing(); if (room != null) { room.stop(); room = null; } }

    // ------------------------------------------------------------------ SSE events
    public void onEvent(JSONObject ev) {
        String type = ev.optString("type");
        JSONObject s = ev.optJSONObject("session");
        if (room != null) {
            room.onEvent(ev);
            if (s != null && room.sessionId().equals(s.optString("id")) && !"ringing".equals(s.optString("state"))) stopRing();
            return;
        }
        if (s != null && ("live.session.request".equals(type) || "live.session.updated".equals(type)) && ev.optBoolean("replayed") == false) {
            String state = s.optString("state");
            if ("ringing".equals(state) && api.uid().equals(s.optString("astrologerUid"))) { startRing(); openRoom(s); }
            else if (("preparing".equals(state) || "connecting".equals(state) || "active".equals(state)) && api.uid().equals(s.optString("astrologerUid"))) openRoom(s);
        } else if ("live.booking.pending".equals(type) || "live.booking.updated".equals(type)) {
            if ("live.booking.pending".equals(type)) startRing();
            kit.say("புதிய Live booking கோரிக்கை — 'Pending Live Bookings' பகுதியைத் திறக்கவும்.");
        }
    }

    private void startRing() {
        try {
            if (ringtone != null && ringtone.isPlaying()) return;
            ringtone = RingtoneManager.getRingtone(kit.activity, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE));
            if (ringtone != null) ringtone.play();
        } catch (Exception ignored) { }
    }

    private void stopRing() { try { if (ringtone != null) ringtone.stop(); } catch (Exception ignored) { } ringtone = null; }

    private void openRoom(JSONObject session) {
        if (room != null) room.stop();
        room = new LiveRoom(host, session, false, () -> { stopRing(); room = null; show(); });
        room.show();
    }

    // ------------------------------------------------------------------ home
    public void show() {
        leave();
        kit.begin("Astrologer Dashboard • ஜோதிடர்");
        kit.heading("வணக்கம் • Astrologer Dashboard");
        kit.note("Live events இணைப்பு செயலில் உள்ளது. புதிய Call/Chat கோரிக்கை வந்தால் இந்தத் திரை தானாகத் திறக்கும்.");
        kit.card("Availability & Live Call/Chat ON-OFF", "Online / Busy / Offline மற்றும் Live Call, Live Chat ஸ்விட்ச்", this::availability);
        kit.card("Pending Live Bookings / நிலுவை முன்பதிவுகள்", "Customer கோரிக்கைகளை ஏற்க / நிராகரிக்க", this::pendingBookings);
        kit.card("Scheduled Appointments / திட்டமிட்ட முன்பதிவுகள்", "ஏற்க, நிராகரிக்க, நேரம் வந்ததும் தொடங்க", this::appointments);
        kit.card("My Live Sessions / நேரடி ஆலோசனைகள்", "Active மற்றும் முடிந்த sessions", this::sessions);
        kit.card("Private Chat Questions / தனிப்பட்ட கேள்விகள்", "கேள்விகளுக்குப் பதில் எழுத", this::privateQuestions);
        kit.card("Open Questions / திறந்த கேள்விகள்", "பதிலளிக்கக் கிடைக்கும் கேள்விகள்", () -> generic("Open Questions", "/astrologer/open-questions"));
        kit.card("Earnings & Withdrawals / வருமானம்", "வருமான வரலாறு, Withdrawal request", this::earnings);
        kit.card("Payout Method / பணம் பெறும் முறை", "Bank / UPI விவரம் மாற்ற", this::payout);
        kit.card("Qualification & Approval Status", "தகுதி மற்றும் approval நிலை", () -> generic("Qualification", "/astrologer/qualification-config"));
        kit.card("My Profile & Public Description / சுயவிவரம்", "Public profile, rates, languages and qualification details", this::profileSummary);
        kit.button("Refresh Dashboard / புதுப்பிக்க", this::show);
        kit.button("Logout / வெளியேறு", () -> host.logout("நீங்கள் பாதுகாப்பாக வெளியேறிவிட்டீர்கள்."));
        kit.quiet(() -> {
            JSONArray sessions = api.get("/live/sessions/status").optJSONArray("sessions");
            if (sessions != null) for (int i = 0; i < sessions.length(); i++) {
                JSONObject s = sessions.optJSONObject(i);
                if (s == null) continue;
                String state = s.optString("state");
                if ("ringing".equals(state) || "preparing".equals(state) || "connecting".equals(state) || "active".equals(state))
                    kit.ui(() -> kit.card("▶ " + state.toUpperCase() + " • " + s.optString("mode") + " • " + s.optString("customerName"), "Session " + s.optString("id"), () -> openRoom(s)));
            }
        });
    }

    private void generic(String title, String path) {
        kit.begin(title);
        kit.heading(title);
        kit.button("Back / திரும்பு", this::show);
        kit.task(title + " ஏற்றப்படுகிறது…", () -> {
            JSONObject data = api.get(path);
            kit.ui(() -> { JsonView.object(kit, data, 0); kit.say(""); });
        });
    }

    // ------------------------------------------------------------------ profile summary (read-only; description changes remain Admin-controlled)
    private void profileSummary() {
        kit.begin("My Astrologer Profile");
        kit.heading("Profile & Qualification / சுயவிவரம் மற்றும் தகுதி");
        kit.note("Public description மாற்றங்கள் Admin permission / approval விதிகளுக்குள் நிர்வகிக்கப்படும்.");
        kit.button("REFRESH / புதுப்பிக்க", this::profileSummary);
        kit.button("Back / திரும்பு", this::show);
        kit.task("Profile மற்றும் qualification ஏற்றப்படுகிறது…", () -> {
            JSONObject qualification = api.get("/astrologer/qualification-config");
            JSONObject catalog = api.get("/public/astrologers");
            JSONArray list = catalog.optJSONArray("astrologers");
            JSONObject mine = null;
            if (list != null) for (int i = 0; i < list.length(); i++) {
                JSONObject candidate = list.optJSONObject(i);
                if (candidate == null) continue;
                String id = candidate.optString("id", candidate.optString("astrologerId"));
                String uid = candidate.optString("uid");
                if (api.uid().equals(id) || api.uid().equals(uid)) { mine = candidate; break; }
            }
            JSONObject profile = mine;
            kit.ui(() -> {
                kit.heading("Approval & Quiz Status");
                JsonView.object(kit, qualification, 0);
                if (profile != null) {
                    kit.heading("Current Public Profile");
                    JsonView.object(kit, profile, 0);
                } else kit.note("Public profile பட்டியலில் இந்த account-ன் profile கிடைக்கவில்லை. Qualification / approval தகவல் மேலே காட்டப்பட்டுள்ளது.");
                kit.say("");
            });
        });
    }

    // ------------------------------------------------------------------ availability
    private void availability() {
        kit.begin("Availability");
        kit.heading("Availability / கிடைக்கும் நிலை");
        Spinner status = kit.choice("Status", "online", "busy", "offline");
        Spinner call = kit.choice("Live Call", "ON", "OFF");
        Spinner chat = kit.choice("Live Chat", "ON", "OFF");
        kit.button("SAVE / சேமி", () -> kit.task("சேமிக்கப்படுகிறது…", () -> {
            api.post("/astrologer/availability", new JSONObject().put("availabilityStatus", Kit.selected(status))
                .put("liveCallEnabled", "ON".equals(Kit.selected(call))).put("liveChatEnabled", "ON".equals(Kit.selected(chat))));
            kit.ui(() -> kit.say("சேமிக்கப்பட்டது."));
        }));
        kit.button("Back / திரும்பு", this::show);
        kit.quiet(() -> {
            JSONObject a = api.get("/astrologer/availability");
            JSONObject d = a.optJSONObject("availability") != null ? a.optJSONObject("availability") : a;
            kit.ui(() -> {
                String s = d.optString("availabilityStatus", "offline");
                status.setSelection("online".equals(s) ? 0 : "busy".equals(s) ? 1 : 2);
                call.setSelection(d.optBoolean("liveCallEnabled") ? 0 : 1);
                chat.setSelection(d.optBoolean("liveChatEnabled") ? 0 : 1);
            });
        });
    }

    // ------------------------------------------------------------------ bookings
    private void pendingBookings() {
        kit.begin("Pending Live Bookings");
        kit.heading("Pending Live Bookings / நிலுவை முன்பதிவுகள்");
        kit.button("Back / திரும்பு", this::show);
        kit.task("Bookings ஏற்றப்படுகிறது…", () -> {
            JSONArray list = api.get("/live/bookings/pending").optJSONArray("bookings");
            kit.ui(() -> {
                stopRing();
                if (list == null || list.length() == 0) kit.note("நிலுவை booking எதுவும் இல்லை.");
                else for (int i = 0; i < list.length(); i++) {
                    JSONObject b = list.optJSONObject(i);
                    if (b == null) continue;
                    String bid = android.net.Uri.encode(b.optString("id"));
                    kit.note("Customer: " + b.optString("customerName") + "\nMode: " + b.optString("mode") + " • " + b.optString("minutes") + " min\nStatus: " + b.optString("status")
                        + "\nBooking ID: " + b.optString("id"));
                    kit.button("Accept / ஏற்கவும்", () -> kit.task("Accepting…", () -> {
                        JSONObject r = api.post("/live/bookings/" + bid + "/accept", new JSONObject());
                        JSONObject s = r.optJSONObject("session");
                        kit.ui(() -> { if (s != null) openRoom(s); else pendingBookings(); });
                    }));
                    kit.button("Reject / நிராகரிக்கவும்", () -> kit.task("Rejecting…", () -> {
                        api.post("/live/bookings/" + bid + "/reject", new JSONObject());
                        kit.ui(this::pendingBookings);
                    }));
                }
                kit.say("");
            });
        });
    }

    private void appointments() {
        kit.begin("Scheduled Appointments");
        kit.heading("Scheduled Appointments / திட்டமிட்ட முன்பதிவுகள்");
        kit.button("Back / திரும்பு", this::show);
        kit.task("Appointments ஏற்றப்படுகிறது…", () -> {
            JSONArray list = api.get("/astrologer/appointments").optJSONArray("appointments");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("Appointment எதுவும் இல்லை.");
                else for (int i = 0; i < Math.min(list.length(), 30); i++) {
                    JSONObject a = list.optJSONObject(i);
                    if (a == null) continue;
                    String docId = a.optString("id", a.optString("appointmentId"));
                    String enc = android.net.Uri.encode(docId);
                    kit.note(JsonView.flat(a));
                    kit.button("Accept / ஏற்கவும்", () -> respondAppointment(enc, "accept"));
                    kit.button("Reject / நிராகரிக்கவும்", () -> respondAppointment(enc, "reject"));
                    kit.button("START NOW / இப்போது தொடங்கு", () -> kit.task("Session தொடங்குகிறது…", () -> {
                        JSONObject r = api.post("/live/scheduled-appointments/" + enc + "/start", new JSONObject(), 90000);
                        JSONObject s = r.optJSONObject("session");
                        kit.ui(() -> { if (s != null) openRoom(s); else kit.say("Session தொடங்கப்பட்டது."); });
                    }));
                }
                kit.say("");
            });
        });
    }

    private void respondAppointment(String encodedId, String action) {
        kit.task("Updating…", () -> {
            api.post("/astrologer/appointments/" + encodedId + "/respond", new JSONObject().put("action", action));
            kit.ui(this::appointments);
        });
    }

    private void sessions() {
        kit.begin("My Live Sessions");
        kit.heading("My Live Sessions");
        kit.button("Back / திரும்பு", this::show);
        kit.task("Sessions ஏற்றப்படுகிறது…", () -> {
            JSONArray list = api.get("/live/sessions").optJSONArray("sessions");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("Session எதுவும் இல்லை.");
                else for (int i = 0; i < Math.min(list.length(), 40); i++) {
                    JSONObject s = list.optJSONObject(i);
                    if (s == null) continue;
                    kit.card(s.optString("mode").toUpperCase() + " • " + s.optString("customerName") + " • " + s.optString("state"),
                        s.optInt("billableMinutes") + " min • " + Kit.rupees(s.optLong("actualServiceAmountPaise")) + " • " + s.optString("createdAt"), () -> openRoom(s));
                }
                kit.say("");
            });
        });
    }

    // ------------------------------------------------------------------ private chat answers
    private void privateQuestions() {
        kit.begin("Private Chat Questions");
        kit.heading("Private Chat Questions");
        kit.button("Back / திரும்பு", this::show);
        kit.task("Questions ஏற்றப்படுகிறது…", () -> {
            JSONArray list = api.get("/astrologer/private-chat/questions").optJSONArray("questions");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("கேள்விகள் எதுவும் இல்லை.");
                else for (int i = 0; i < list.length(); i++) {
                    JSONObject q = list.optJSONObject(i);
                    if (q == null) continue;
                    kit.card(q.optString("customerName", "Customer") + " • " + q.optString("status"),
                        q.optString("question") + "\nQuestion ID: " + q.optString("questionId", q.optString("id"))
                            + "\nPayment ID: " + q.optString("customerPaymentId", q.optString("paymentId", "—"))
                            + "\nSubmitted: " + q.optString("submittedAt", "—")
                            + " · Answer: " + q.optString("answerSubmittedAt", "—"), () -> answerForm(q));
                }
                kit.say("");
            });
        });
    }

    private void answerForm(JSONObject q) {
        String qid = q.optString("questionId", q.optString("id"));
        kit.begin("Answer • " + qid);
        kit.heading("Answer / பதில்");
        JSONObject b = q.optJSONObject("birthDetails");
        kit.note("Customer: " + q.optString("customerName") + (b == null ? "" : "\nBirth: " + b.optString("birthDate") + " " + b.optString("birthTime") + ", " + b.optString("birthPlace") + " (" + b.optString("birthGender") + ")")
            + "\n\nQuestion:\n" + q.optString("question"));
        int min = q.optInt("answerMinWords", q.optInt("minimumAnswerWords", 0));
        EditText answer = kit.multiline("Your answer" + (min > 0 ? " (குறைந்தது " + min + " சொற்கள்)" : ""), "Write the answer");
        String existing = q.optString("answer", q.optString("astrologerAnswer"));
        if (!existing.isEmpty()) answer.setText(existing);
        kit.button("SUBMIT ANSWER / பதில் சமர்ப்பி", () -> {
            String text = Kit.text(answer);
            int words = text.isEmpty() ? 0 : text.split("\\s+").length;
            if (min > 0 && words < min) { kit.say("குறைந்தது " + min + " சொற்கள் தேவை. இப்போது: " + words); return; }
            kit.task("பதில் அனுப்பப்படுகிறது…", () -> {
                api.post("/submit-answer", new JSONObject().put("questionId", qid).put("answer", text), 90000);
                kit.ui(() -> { privateQuestions(); kit.say("பதில் சமர்ப்பிக்கப்பட்டது."); });
            });
        });
        kit.button("Back / திரும்பு", this::privateQuestions);
    }

    // ------------------------------------------------------------------ earnings
    private void earnings() {
        kit.begin("Earnings & Withdrawals");
        kit.heading("Earnings & Withdrawals / வருமானம்");
        EditText amount = kit.numberField("Withdrawal amount (₹)", "100");
        kit.button("REQUEST WITHDRAWAL / பணம் கோரு", () -> {
            double v = Kit.number(amount);
            if (v <= 0) { kit.say("தொகையை உள்ளிடவும்."); return; }
            kit.task("Withdrawal கோரிக்கை அனுப்பப்படுகிறது…", () -> {
                JSONObject r = api.post("/astrologer/withdrawal-request", new JSONObject().put("amount", Math.round(v * 100d) / 100d), 60000);
                kit.ui(() -> { earnings(); kit.say("Withdrawal கோரிக்கை பெறப்பட்டது: " + r.optString("withdrawalId", r.optString("paymentId"))); });
            });
        });
        kit.button("Back / திரும்பு", this::show);
        kit.task("Earnings ஏற்றப்படுகிறது…", () -> {
            JSONObject data = api.get("/astrologer/earnings");
            kit.ui(() -> { JsonView.object(kit, data, 0); kit.say(""); });
        });
    }

    private void payout() {
        kit.begin("Payout Method");
        kit.heading("Payout Method / பணம் பெறும் முறை");
        kit.note("மாற்றம் Admin ஒப்புதலுக்குப் பிறகு செயல்படும்.");
        EditText bank = kit.field("Bank name", "Bank", false);
        EditText holder = kit.field("Account holder", "Name as per bank", false);
        EditText number = kit.field("Account number", "Account number", false);
        EditText ifsc = kit.field("IFSC", "IFSC", false);
        EditText upi = kit.field("UPI ID (optional)", "name@bank", false);
        kit.button("SUBMIT CHANGE / சமர்ப்பி", () -> kit.task("அனுப்பப்படுகிறது…", () -> {
            api.post("/astrologer/change-payout", new JSONObject().put("bankName", Kit.text(bank)).put("accountName", Kit.text(holder))
                .put("accountNumber", Kit.text(number)).put("ifsc", Kit.text(ifsc)).put("upi", Kit.text(upi)));
            kit.ui(() -> kit.say("மாற்றக் கோரிக்கை Admin ஒப்புதலுக்கு அனுப்பப்பட்டது."));
        }));
        kit.button("Back / திரும்பு", this::show);
    }
}
