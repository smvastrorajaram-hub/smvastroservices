package in.smvastroservices.customer;

import in.smvastroservices.live.*;

import android.widget.EditText;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import java.util.Calendar;
import android.widget.Spinner;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.UUID;
import java.util.Locale;

/** Customer dashboard online functions, ASTRO APK-only role dashboard copy. Drawn with the host app's own NativeUi. */
public final class AstroCustomerDashboard {
    private final Host host;
    private final Kit kit;
    private final SmvApi api;
    private LiveRoom room;
    private JSONObject lastWallet;

    public AstroCustomerDashboard(Host host) { this.host = host; this.kit = host.kit(); this.api = host.api(); }

    /** Route a live SSE event to the open session screen. */
    public void onEvent(JSONObject ev) { if (room != null) room.onEvent(ev); }

    public void leave() { if (room != null) { room.stop(); room = null; } }

    // ------------------------------------------------------------------ home
    public void show() {
        leave();
        kit.begin("Customer Dashboard • ");
        kit.heading(" • Customer Dashboard");
        TextView0 walletLine = new TextView0(kit.note("Wallet …"));
        kit.card("Consult an Astrologer  ", "Live Call, Live Chat, Book Call/Chat, Private Chat", this::astrologers);
        kit.card("My Wallet ", "Balance, Razorpay recharge, offers, transactions", this::wallet);
        kit.card("My Live Sessions  ", "Active and past Call/Chat sessions, receipts and reviews", this::sessions);
        kit.card("Live & Booked Call/Chat ", "Pending live bookings and scheduled appointments", this::bookings);
        kit.card("Private Chat  ", "Paid questions and astrologer answers", this::privateQuestions);
        kit.card("My Reviews ", "Reviews you submitted", () -> generic("My Reviews", "/customer/reviews"));
        kit.card("My Profile & Email Verification ", "Name, verified email and account details", this::profile);
        kit.card("Session Receipts ", "Completed Live Call Chat billing history", this::receipts);
        kit.button("Refresh Dashboard ", this::show);
        kit.button("Logout ", () -> host.logout("  ."));
        kit.quiet(() -> {
            JSONObject w = api.get("/wallet").optJSONObject("wallet");
            lastWallet = w;
            if (w != null) kit.ui(() -> walletLine.set(walletText(w)));
            // Re-open an in-flight session after the app was closed.
            JSONArray sessions = api.get("/live/sessions/status").optJSONArray("sessions");
            if (sessions != null) for (int i = 0; i < sessions.length(); i++) {
                JSONObject s = sessions.optJSONObject(i);
                if (s != null && isInFlight(s.optString("state"))) {
                    kit.ui(() -> kit.card("▶ Resume " + s.optString("mode") + " with " + s.optString("astrologerName"), "State: " + s.optString("state"), () -> openRoom(s)));
                }
            }
        });
    }

    private static boolean isInFlight(String state) {
        return "ringing".equals(state) || "preparing".equals(state) || "connecting".equals(state) || "active".equals(state);
    }

    private static String walletText(JSONObject w) {
        return "Available: " + Kit.rupees(w.optLong("availableBalancePaise")) + "   Reserved: " + Kit.rupees(w.optLong("reservedBalancePaise"))
            + "\nBonus Credit: " + Kit.rupees(w.optLong("bonusCreditBalancePaise"));
    }

    /** tiny holder so the async wallet fetch can update a TextView created earlier */
    private static final class TextView0 {
        private final android.widget.TextView view;
        TextView0(android.widget.TextView v) { view = v; }
        void set(String s) { view.setText(s); }
    }

    private void generic(String title, String path) {
        kit.begin(title);
        kit.heading(title);
        kit.button("Back ", this::show);
        kit.task(title + " loading…", () -> {
            JSONObject data = api.get(path);
            kit.ui(() -> { JsonView.object(kit, data, 0); kit.say(""); });
        });
    }

    private void openRoom(JSONObject session) {
        leave();
        room = new LiveRoom(host, session, true, this::show);
        room.show();
    }

    // ------------------------------------------------------------------ wallet + Razorpay
    private void wallet() {
        kit.begin("My Wallet • ");
        kit.heading("My Wallet ");
        android.widget.TextView[] balance = new android.widget.TextView[1];
        balance[0] = kit.note(lastWallet == null ? "…" : walletText(lastWallet));
        kit.note("Bonus Credit  ;   Original Wallet    .");
        EditText amount = kit.numberField("Recharge amount (₹)", "100");
        amount.setText("100");
        kit.button("RECHARGE WALLET ", () -> recharge(Kit.number(amount)));
        kit.button("Recharge Offers ", () -> generic("Recharge Offers", "/wallet/recharge-offers"));
        kit.heading("Recent Wallet Transactions");
        kit.button("Back ", this::show);
        kit.task("Wallet transactions…", () -> {
            JSONObject data = api.get("/wallet/transactions?limit=20");
            JSONObject w = data.optJSONObject("wallet");
            lastWallet = w;
            JSONArray list = data.optJSONArray("transactions");
            kit.ui(() -> {
                if (w != null) balance[0].setText(walletText(w));
                JsonView.records(kit, list, "  .", 20);
                kit.say("");
            });
        });
    }

    private void recharge(double rupees) {
        if (rupees < 1) { kit.say(" ₹1 ."); return; }
        kit.task("Razorpay Checkout …", () -> {
            JSONObject order = api.post("/wallet/recharge/create-order",
                new JSONObject().put("amount", Math.round(rupees * 100d) 100d).put("idempotencyKey", UUID.randomUUID().toString()), 90000);
            if (order.optBoolean("alreadyPaid")) { kit.ui(() -> { kit.say(" recharge  . Wallet ."); wallet(); }); return; }
            if (order.optString("rechargeId").isEmpty() || order.optString("orderId").isEmpty() || order.optString("keyId").isEmpty())
                throw new Exception("Backend  recharge order .");
            JSONObject options = new JSONObject().put("key", order.getString("keyId")).put("amount", order.optLong("amount"))
                .put("currency", order.optString("currency", "INR")).put("name", "SMV ASTRO")
                .put("description", "Customer Wallet Recharge").put("order_id", order.getString("orderId"))
                .put("prefill", new JSONObject().put("email", api.email()));
            String rechargeId = order.getString("rechargeId");
            kit.ui(() -> host.openCheckout(options, new Host.PaymentCallback() {
                @Override public void onSuccess(String paymentId, String orderId, String signature) { verifyRecharge(rechargeId, paymentId, orderId, signature); }
                @Override public void onFailure(String message) { kit.say("Payment : " + message); }
            }));
        });
    }

    private void verifyRecharge(String rechargeId, String paymentId, String orderId, String signature) {
        kit.task("Payment …   .", () -> {
            JSONObject payload = new JSONObject().put("rechargeId", rechargeId).put("razorpay_payment_id", paymentId)
                .put("razorpay_order_id", orderId).put("razorpay_signature", signature);
            JSONObject verified = null; Exception last = null;
            for (int attempt = 0; attempt < 3; attempt++) {
                try { verified = api.post("/wallet/recharge/verify", payload, 90000); last = null; break; }
                catch (SmvApi.ApiException error) {
                    last = error;
                    boolean retry = error.status == 408 || error.status == 425 || error.status == 429 || error.status >= 500 || (error.status == 409 && String.valueOf(error.getMessage()).toLowerCase().contains("capture is pending"));
                    if (!retry) break;
                    Thread.sleep(1000L * (attempt + 1));
                } catch (Exception error) { last = error; Thread.sleep(1000L * (attempt + 1)); }
            }
            if (verified == null || !verified.optBoolean("verified"))
                throw new Exception(last != null ? last.getMessage() : "Payment .   ; Wallet- .");
            long bonus = verified.optLong("bonusCreditCreditedPaise");
            String text = "Payment . Payment ID: " + verified.optString("customerPaymentId") + "\nWallet: " + Kit.rupees(verified.optLong("availableBalancePaise"))
                + (bonus > 0 ? "\nBonus Credit : " + Kit.rupees(bonus) : "");
            kit.ui(() -> { wallet(); kit.say(text); });
        });
    }

    // ------------------------------------------------------------------ astrologers
    private void astrologers() {
        kit.begin("Approved Astrologers");
        kit.heading("Approved Astrologers ");
        kit.button("Back ", this::show);
        kit.task("Astrologers …", () -> {
            JSONArray list = api.get("/public/astrologers").optJSONArray("astrologers");
            kit.ui(() -> {
                if (list == null || list.length() == 0) { kit.note("  ."); kit.say(""); return; }
                renderAstrologerBatch(list, 0);
            });
        });
    }

    // Build a limited number of cards at a time so large catalogues do not freeze the UI.
    private void renderAstrologerBatch(JSONArray list, int start) {
        int end = Math.min(start + 20, list.length());
        for (int i = start; i < end; i++) {
            JSONObject a = list.optJSONObject(i);
            if (a == null) continue;
            StringBuilder langBuilder = new StringBuilder();
            JSONArray langArray = a.optJSONArray("languages");
            if (langArray != null) for (int k = 0; k < langArray.length(); k++) { if (k > 0) langBuilder.append(", "); langBuilder.append(langArray.optString(k)); }
            String langs = langBuilder.toString();
            kit.card(a.optString("name") + "  • " + a.optString("availabilityStatus", "offline").toUpperCase(),
                a.optString("expertise") + " • " + a.optString("experience") + " yrs\n" + ratingStars(a.optDouble("rating", a.optDouble("averageRating", 0d))) + "\n" + langs
                    + "\nCall ₹" + a.optString("callPricePerMinute", "-") + "/min • Chat ₹" + a.optString("chatPricePerMinute", "-") + "/min",
                () -> astrologerActions(a));
        }
        if (end < list.length()) kit.buttonOnce("  Load more (" + (list.length() - end) + ")", () -> renderAstrologerBatch(list, end));
        kit.say("");
    }

    private void astrologerActions(JSONObject a) {
        kit.begin(a.optString("name"));
        kit.heading(a.optString("name"));
        kit.note(a.optString("profileDescription", a.optString("bio")) + "\n\nStatus: " + a.optString("availabilityStatus")
            + "\nLive Call: " + (a.optBoolean("liveCallEnabled") ? "ON" : "OFF") + " • Live Chat: " + (a.optBoolean("liveChatEnabled") ? "ON" : "OFF"));
        kit.button("Live Call  ", () -> liveForm(a, "call"));
        kit.button("Live Chat  ", () -> liveForm(a, "chat"));
        kit.button("Book Call Chat ", () -> bookForm(a));
        kit.button("Private Chat  ", () -> privateForm(a));
        kit.button("Ratings & Reviews ", () -> astrologerReviews(a));
        kit.button("Back ", this::astrologers);
    }


    private static String ratingStars(double rawRating) {
        double rating = Double.isFinite(rawRating) ? Math.max(0d, Math.min(5d, rawRating)) : 0d;
        int filled = Math.max(0, Math.min(5, (int) Math.round(rating)));
        StringBuilder starBuilder = new StringBuilder(5);
        for (int i = 0; i < 5; i++) starBuilder.append(i < filled ? "★" : "☆");
        String stars = starBuilder.toString();
        return rating > 0d ? stars + "  " + String.format(Locale.US, "%.1f/5", rating) : stars + "  No ratings yet";
    }

    /** Concise public review view: rating stars and review text only. */
    private void astrologerReviews(JSONObject astrologer) {
        String astrologerId = astrologer.optString("id", astrologer.optString("astrologerId", "")).trim();
        kit.begin("Ratings & Reviews");
        kit.heading("Ratings & Reviews   ");
        kit.button("Back ", () -> astrologerActions(astrologer));
        if (astrologerId.isEmpty()) {
            kit.note("Astrologer profile ID .");
            return;
        }
        kit.task("Reviews …", () -> {
            JSONObject response = api.get("/public/astrologers/" + android.net.Uri.encode(astrologerId) + "/reviews");
            JSONArray reviews = response.optJSONArray("reviews");
            double total = 0d;
            int rated = 0;
            if (reviews != null) {
                for (int i = 0; i < reviews.length(); i++) {
                    JSONObject review = reviews.optJSONObject(i);
                    if (review == null) continue;
                    double rating = review.optDouble("rating", 0d);
                    if (rating > 0d) { total += Math.max(0d, Math.min(5d, rating)); rated++; }
                }
            }
            final double average = rated > 0 ? total rated : astrologer.optDouble("rating", astrologer.optDouble("averageRating", 0d));
            final int count = rated;
            kit.ui(() -> {
                kit.heading("Overall Rating  ");
                kit.note(ratingStars(average) + (count > 0 ? "\n" + count + " ratings" : ""));
                if (reviews == null || reviews.length() == 0) {
                    kit.note(" approved reviews .");
                } else {
                    renderReviewBatch(reviews, 0);
                }
                kit.say("");
            });
        });
    }

    private void renderReviewBatch(JSONArray reviews, int start) {
        int end = Math.min(start + 20, reviews.length());
        for (int i = start; i < end; i++) {
            JSONObject review = reviews.optJSONObject(i);
            if (review == null) continue;
            String message = review.optString("review", review.optString("message", "")).trim();
            kit.card(ratingStars(review.optDouble("rating", 0d)),
                message.isEmpty() ? "Rating only" : message, () -> { });
        }
        if (end < reviews.length()) kit.buttonOnce("  Load more (" + (reviews.length() - end) + ")", () -> renderReviewBatch(reviews, end));
    }

    // ------------------------------------------------------------------ live request
    private EditText datePickerField(String label, String initialIso) {
        EditText field = kit.field(label, "DD/MM/YYYY", false);
        field.setFocusable(false);
        field.setClickable(true);
        if (initialIso != null && initialIso.length() == 10 && initialIso.charAt(4) == '-') {
            field.setText(initialIso.substring(8, 10) + "/" + initialIso.substring(5, 7) + "/" + initialIso.substring(0, 4));
        }
        field.setOnClickListener(view -> {
            Calendar now = Calendar.getInstance();
            int year = now.get(Calendar.YEAR), month = now.get(Calendar.MONTH), day = now.get(Calendar.DAY_OF_MONTH);
            String current = Kit.text(field);
            try {
                if (current.length() == 10 && current.charAt(2) == '/') {
                    day = Integer.parseInt(current.substring(0, 2));
                    month = Integer.parseInt(current.substring(3, 5)) - 1;
                    year = Integer.parseInt(current.substring(6, 10));
                }
            } catch (Exception ignored) { }
            new DatePickerDialog(kit.activity, (picker, y, m, d) ->
                    field.setText(String.format(Locale.US, "%02d/%02d/%04d", d, m + 1, y)),
                    year, month, day).show();
        });
        return field;
    }

    private EditText timePickerField(String label, String initialTime) {
        EditText field = kit.field(label, "HH:MM:SS", false);
        field.setFocusable(false);
        field.setClickable(true);
        if (initialTime != null && !initialTime.isEmpty()) {
            field.setText(initialTime.length() == 5 ? initialTime + ":00" : initialTime);
        }
        field.setOnClickListener(view -> {
            Calendar now = Calendar.getInstance();
            int hour = now.get(Calendar.HOUR_OF_DAY), minute = now.get(Calendar.MINUTE);
            String current = Kit.text(field);
            try {
                if (current.length() >= 5) {
                    hour = Integer.parseInt(current.substring(0, 2));
                    minute = Integer.parseInt(current.substring(3, 5));
                }
            } catch (Exception ignored) { }
            new TimePickerDialog(kit.activity, (picker, h, m) ->
                    field.setText(String.format(Locale.US, "%02d:%02d:00", h, m)),
                    hour, minute, true).show();
        });
        return field;
    }

    private String backendDate(EditText field) {
        String value = Kit.text(field);
        if (value.length() == 10 && value.charAt(2) == '/')
            return value.substring(6, 10) + "-" + value.substring(3, 5) + "-" + value.substring(0, 2);
        return value;
    }

    private String backendTime(EditText field) {
        String value = Kit.text(field);
        if (value.length() == 5) return value + ":00";
        return value;
    }

    private EditText[] birthFields(String nameDefault) {
        EditText name = kit.field("Customer name", "Your name", false);
        name.setText(nameDefault);
        EditText date = datePickerField("Date of birth", "1990-01-31");
        EditText time = timePickerField("Time of birth (24-hour)", "06:30:00");
        EditText place = kit.field("Place of birth", "City, State, Country", false);
        return new EditText[]{name, date, time, place};
    }

    private JSONObject birthJson(EditText[] f, Spinner gender) throws Exception {
        return new JSONObject().put("birthDate", backendDate(f[1])).put("birthTime", backendTime(f[2]))
            .put("birthPlace", Kit.text(f[3])).put("birthGender", Kit.selected(gender));
    }

    private void liveForm(JSONObject a, String mode) {
        double rate = a.optDouble(mode.equals("call") ? "callPricePerMinute" : "chatPricePerMinute", 0);
        kit.begin("Live " + (mode.equals("call") ? "Call" : "Chat") + " • " + a.optString("name"));
        kit.heading("Live " + (mode.equals("call") ? "Call" : "Chat") + " • " + a.optString("name"));
        kit.note("Rate: ₹" + rate + "/min. Wallet-    reserve ,    .");
        EditText[] f = birthFields("");
        Spinner gender = kit.choice("Gender ", "Male", "Female", "Other");
        EditText minutes = kit.numberField("Minutes ", "5");
        minutes.setText("5");
        kit.button("START " + mode.toUpperCase() + " REQUEST ", () -> {
            int m = (int) Kit.number(minutes);
            if (m < 1 || Kit.text(f[0]).isEmpty()) { kit.say("   ."); return; }
            kit.task("Request … ( " + Kit.rupees(Math.round(rate * 100) * m) + " reserve)", () -> {
                JSONObject r = api.post("/live/requests", new JSONObject().put("astrologerId", a.optString("id")).put("mode", mode)
                    .put("minutes", m).put("requestId", UUID.randomUUID().toString()).put("customerName", Kit.text(f[0]))
                    .put("birthDetails", birthJson(f, gender)), 90000);
                JSONObject session = r.optJSONObject("session");
                if ("session".equals(r.optString("kind")) && session != null) kit.ui(() -> openRoom(session));
                else kit.ui(() -> { bookings(); kit.say("Astrologer  busy. Live booking  ."); });
            });
        });
        kit.button("Back ", () -> astrologerActions(a));
    }

    // ------------------------------------------------------------------ scheduled booking
    private void bookForm(JSONObject a) {
        kit.begin("Book Call Chat • " + a.optString("name"));
        kit.heading("Book Call Chat • " + a.optString("name"));
        Spinner type = kit.choice("Consultation type", "Call Consultation", "Chat Consultation");
        EditText date = datePickerField("Preferred date", "2026-12-20");
        EditText time = timePickerField("Preferred time (24-hour)", "18:30:00");
        EditText minutes = kit.numberField("Minutes ", "5");
        minutes.setText("5");
        EditText mobile = kit.field("Mobile ", "+91", false);
        EditText[] f = birthFields("");
        Spinner gender = kit.choice("Gender ", "Male", "Female", "Other");
        EditText question = kit.multiline("Question notes", "What would you like to ask?");
        kit.button("BOOK  ", () -> kit.task("Booking …", () -> {
            JSONObject b = birthJson(f, gender);
            JSONObject body = new JSONObject().put("name", Kit.text(f[0])).put("mobile", Kit.text(mobile)).put("type", Kit.selected(type))
                .put("preferredDate", backendDate(date)).put("preferredTime", backendTime(time)).put("astrologerId", a.optString("id"))
                .put("scheduledMinutes", (int) Kit.number(minutes)).put("question", Kit.text(question)).put("notes", Kit.text(question))
                .put("birthDate", b.optString("birthDate")).put("birthTime", b.optString("birthTime"))
                .put("birthPlace", b.optString("birthPlace")).put("birthGender", b.optString("birthGender"));
            JSONObject r = api.post("/appointment-booking", body, 60000);
            kit.ui(() -> { bookings(); kit.say("Booking . ID: " + r.optString("bookingId") + ". Astrologer   ."); });
        }));
        kit.button("Back ", () -> astrologerActions(a));
    }

    private void bookings() {
        kit.begin("Live & Booked Call/Chat");
        kit.heading("Live Bookings  ");
        kit.button("Back ", this::show);
        kit.task("Bookings …", () -> {
            JSONArray live = api.get("/live/bookings/mine").optJSONArray("bookings");
            JSONArray scheduled = null;
            try { scheduled = api.get("/customer/appointments").optJSONArray("appointments"); } catch (Exception ignored) { }
            JSONArray sched = scheduled;
            kit.ui(() -> {
                if (live == null || live.length() == 0) kit.note("Live booking  .");
                else renderLiveBookingBatch(live, 0);
                kit.heading("Scheduled Appointments  ");
                JsonView.records(kit, sched, "Scheduled appointment  .", 20);
                kit.say("");
            });
        });
    }

    private void renderLiveBookingBatch(JSONArray bookings, int start) {
        int end = Math.min(start + 20, bookings.length());
        for (int i = start; i < end; i++) {
            JSONObject booking = bookings.optJSONObject(i);
            if (booking == null) continue;
            kit.note("Astrologer: " + booking.optString("astrologerName") + "\nMode: " + booking.optString("mode") + " • " + booking.optString("minutes") + " min\nStatus: "
                + booking.optString("status") + "\nBooking ID: " + booking.optString("id"));
            if ("pending".equalsIgnoreCase(booking.optString("status")))
                kit.button("Cancel Booking  ", () -> kit.task("Cancelling…", () -> {
                    api.post("/live/bookings/" + android.net.Uri.encode(booking.optString("id")) + "/cancel", new JSONObject());
                    kit.ui(this::bookings);
                }));
        }
        if (end < bookings.length()) kit.buttonOnce(" Live Bookings Load more (" + (bookings.length() - end) + ")", () -> renderLiveBookingBatch(bookings, end));
    }

    private void sessions() {
        kit.begin("My Live Sessions");
        kit.heading("My Live Sessions  ");
        kit.button("Back ", this::show);
        kit.task("Sessions …", () -> {
            JSONArray list = api.get("/live/sessions").optJSONArray("sessions");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("Session  .");
                else for (int i = 0; i < Math.min(list.length(), 40); i++) {
                    JSONObject s = list.optJSONObject(i);
                    if (s == null) continue;
                    kit.card(s.optString("mode").toUpperCase() + " • " + s.optString("astrologerName") + " • " + s.optString("state"),
                        s.optInt("billableMinutes") + " min • " + Kit.rupees(s.optLong("actualServiceAmountPaise")) + " • " + s.optString("createdAt"), () -> openRoom(s));
                }
                kit.say("");
            });
        });
    }

    // ------------------------------------------------------------------ Customer account profile Firebase email verification
    private void profile() {
        kit.begin("My Customer Profile");
        kit.heading("Customer Profile  ");
        kit.button("Back ", this::show);
        kit.task("Firebase account  …", () -> {
            JSONObject lookup = api.firebaseCall("lookup", new JSONObject().put("idToken", api.token()));
            JSONArray users = lookup.optJSONArray("users");
            JSONObject user = users != null && users.length() > 0 ? users.optJSONObject(0) : null;
            kit.ui(() -> {
                if (user == null) { kit.note("Profile  ."); kit.say(""); return; }
                kit.note("CUSTOMER\nWelcome, " + user.optString("displayName", "Customer")
                    + "\nEmail: " + user.optString("email", api.email())
                    + "\nEmail verification: " + (user.optBoolean("emailVerified") ? "✓ Verified" : "Not verified")
                    + "\nMobile: Private\nCustomer ID: " + user.optString("localId", api.uid()));
                kit.say("");
            });
        });
    }

    // ------------------------------------------------------------------ Session receipt history
    private void receipts() {
        kit.begin("Session Receipts");
        kit.heading("My Live Session Receipts   ");
        kit.button("REFRESH ", this::receipts);
        kit.button("Back ", this::show);
        kit.task("Session history …", () -> {
            JSONArray list = api.get("/live/sessions").optJSONArray("sessions");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("Session history .");
                else for (int i = 0; i < Math.min(list.length(), 50); i++) {
                    JSONObject session = list.optJSONObject(i); if (session == null) continue;
                    String id = session.optString("id");
                    kit.card(session.optString("mode", "LIVE").toUpperCase() + " • " + session.optString("astrologerName", "Astrologer") + " • " + session.optString("state"),
                        "Date: " + session.optString("createdAt") + "\nDuration: " + session.optInt("billableMinutes") + " min · Charged: " + Kit.rupees(session.optLong("actualChargePaise")),
                        () -> receiptDetail(id, session));
                }
                kit.say("");
            });
        });
    }

    private void receiptDetail(String sessionId, JSONObject fallback) {
        kit.begin("Session Receipt");
        kit.heading("Session Receipt  ");
        kit.button("Back ", this::receipts);
        kit.task("Receipt  …", () -> {
            JSONObject result = api.get("/live/sessions/" + android.net.Uri.encode(sessionId));
            JSONObject s = result.optJSONObject("session");
            if (s == null) s = fallback;
            JSONObject receipt = s;
            kit.ui(() -> {
                kit.note("Receipt Session ID: " + sessionId
                    + "\nAstrologer: " + receipt.optString("astrologerName", "—")
                    + "\nMode: " + receipt.optString("mode", "—")
                    + "\nStarted: " + receipt.optString("startedAt", "—")
                    + "\nEnded: " + receipt.optString("endedAt", "—")
                    + "\nBillable minutes: " + receipt.optInt("billableMinutes")
                    + "\nService value: " + Kit.rupees(receipt.optLong("actualServiceAmountPaise"))
                    + "\nWallet charged: " + Kit.rupees(receipt.optLong("actualChargePaise"))
                    + "\nBonus Credit used: " + Kit.rupees(receipt.optLong("bonusCreditUsedPaise"))
                    + "\nReleased to wallet: " + Kit.rupees(receipt.optLong("releasedAmountPaise"))
                    + "\nEnd reason: " + receipt.optString("endReason", "—"));
                kit.heading("Full Receipt Details");
                JsonView.object(kit, receipt, 0);
                kit.say("");
            });
        });
    }

    // ------------------------------------------------------------------ private chat
    private void privateForm(JSONObject a) {
        kit.begin("Private Chat • " + a.optString("name"));
        kit.heading("Private Chat • " + a.optString("name"));
        android.widget.TextView priceNote = kit.note("Price …");
        EditText[] f = birthFields("");
        Spinner gender = kit.choice("Gender ", "Male", "Female", "Other");
        EditText question = kit.multiline("Your question ", "Write your question");
        kit.button("PAY & SUBMIT  ", () -> kit.task("Order …", () -> {
            JSONObject order = api.post("/private-chat/create-order", new JSONObject().put("astrologerId", a.optString("id"))
                .put("customerName", Kit.text(f[0])).put("birthDetails", birthJson(f, gender)).put("question", Kit.text(question))
                .put("requestId", UUID.randomUUID().toString().replace("-", "")), 90000);
            startPrivatePayment(order);
        }));
        kit.button("Back ", () -> astrologerActions(a));
        kit.quiet(() -> {
            JSONObject s = api.get("/private-chat/settings");
            JSONObject inner = s.optJSONObject("settings") != null ? s.optJSONObject("settings") : s;
            kit.ui(() -> priceNote.setText("Private Chat : ₹" + inner.optString("price", "-") + "\n   " + inner.optString("minimumAnswerWords", "-") + " ."));
        });
    }

    private void startPrivatePayment(JSONObject order) throws Exception {
        String questionId = order.optString("questionId");
        if (questionId.isEmpty() || order.optString("orderId").isEmpty() || order.optString("keyId").isEmpty()) throw new Exception("Backend  order .");
        JSONObject options = new JSONObject().put("key", order.getString("keyId")).put("amount", order.optLong("amount"))
            .put("currency", order.optString("currency", "INR")).put("name", "SMV ASTRO").put("description", "Private Chat question")
            .put("order_id", order.getString("orderId")).put("prefill", new JSONObject().put("email", api.email()));
        kit.ui(() -> host.openCheckout(options, new Host.PaymentCallback() {
            @Override public void onSuccess(String paymentId, String orderId, String signature) {
                kit.task("Payment …", () -> {
                    api.post("/private-chat/verify-payment", new JSONObject().put("questionId", questionId).put("razorpay_order_id", orderId)
                        .put("razorpay_payment_id", paymentId).put("razorpay_signature", signature), 90000);
                    kit.ui(() -> { privateQuestions(); kit.say("Payment .    ."); });
                });
            }
            @Override public void onFailure(String message) { kit.say("Payment : " + message + " —  'Payment Pending'- ; Retry Payment ."); privateQuestions(); }
        }));
    }

    private void privateQuestions() {
        kit.begin("Private Chat Questions");
        kit.heading("Private Chat Questions  ");
        kit.button("Back ", this::show);
        kit.task("Questions …", () -> {
            JSONArray list = api.get("/customer/private-chat/questions").optJSONArray("questions");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("  .");
                else renderPrivateQuestionBatch(list, 0);
                kit.say("");
            });
        });
    }

    private void renderPrivateQuestionBatch(JSONArray questions, int start) {
        int end = Math.min(start + 20, questions.length());
        for (int i = start; i < end; i++) {
            JSONObject question = questions.optJSONObject(i);
            if (question == null) continue;
            String status = question.optString("status");
            String answer = question.optString("answer", question.optString("astrologerAnswer"));
            kit.note("Question ID: " + question.optString("questionId", question.optString("id")) + "\nPayment ID: " + question.optString("customerPaymentId", question.optString("paymentId", "—"))
                + "\nAstrologer: " + question.optString("astrologerName", question.optString("requestedAstrologerName"))
                + "\nStatus: " + status + "\nQ: " + question.optString("question") + (answer.isEmpty() ? "" : "\n\nA: " + answer)
                + "\nSubmitted: " + question.optString("submittedAt", "—")
                + " · Paid: " + question.optString("paymentVerifiedAt", "—")
                + "\nAssigned: " + question.optString("astrologerAssignedAt", "—")
                + " · Answer: " + question.optString("answerSubmittedAt", "—")
                + "\nViewed: " + question.optString("customerAnswerViewedAt", "—")
                + " · Refund: " + question.optString("refundStatus", "—"));
            if (status.toLowerCase(Locale.ROOT).contains("payment") && status.toLowerCase(Locale.ROOT).contains("pending"))
                kit.button("RETRY PAYMENT  ", () -> kit.task("Order …", () -> {
                    JSONObject order = api.post("/private-chat/retry-payment", new JSONObject().put("questionId", question.optString("questionId", question.optString("id"))), 90000);
                    startPrivatePayment(order);
                }));
        }
        if (end < questions.length()) kit.buttonOnce("  Load more (" + (questions.length() - end) + ")", () -> renderPrivateQuestionBatch(questions, end));
    }
}
