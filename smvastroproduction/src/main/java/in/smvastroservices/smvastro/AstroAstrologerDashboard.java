package in.smvastroservices.smvastro;

import in.smvastroservices.live.*;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Spinner;
import android.widget.TextView;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/** Astrologer dashboard online functions, ASTRO APK-only role dashboard copy. Drawn with the host app's own NativeUi. */
public final class AstroAstrologerDashboard {
    private final Host host;
    private final Kit kit;
    private final SmvApi api;
    private LiveRoom room;
    private String activeRingSessionId = "", activeRingBookingId = "";
    private final Handler scheduledPollHandler = new Handler(Looper.getMainLooper());
    private final Runnable scheduledPoll = this::pollScheduledBookings;
    private final Set<String> seenScheduledBookings = new HashSet<>();
    private boolean scheduledPollPrimed = false;
    private TextView liveEventStatus, pushRegistrationStatus;
    private boolean liveEventsConnected;

    public void setEventConnectionState(boolean connected) {
        liveEventsConnected = connected;
        kit.ui(() -> {
            if (liveEventStatus != null) liveEventStatus.setText(
                    "Live event connection: " + (connected ? "CONNECTED" : "DISCONNECTED"));
        });
    }

    public void setPushRegistrationStatus(String status) {
        final String value = status == null || status.trim().isEmpty() ? "Unknown" : status.trim();
        kit.ui(() -> {
            if (pushRegistrationStatus != null) pushRegistrationStatus.setText("FCM push registration: " + value);
        });
    }

    public AstroAstrologerDashboard(Host host) { this.host = host; this.kit = host.kit(); this.api = host.api(); }

    public void leave() {
        scheduledPollHandler.removeCallbacks(scheduledPoll);
        stopRing();
        if (room != null) { room.stop(); room = null; }
    }

    // Open an incoming request from a notification or the full-screen ring UI.
    public void openIncomingRequest(String type, String mode, String sessionId, String bookingId) {
        String safeType = type == null ? "" : type.trim();
        String safeSessionId = sessionId == null ? "" : sessionId.trim();
        String safeBookingId = bookingId == null ? "" : bookingId.trim();
        kit.task("Opening incoming Astrologer request...", () -> {
            if (!safeSessionId.isEmpty()) {
                JSONObject response = api.get("/live/sessions/" + android.net.Uri.encode(safeSessionId));
                JSONObject incoming = response.optJSONObject("session");
                if (incoming == null) throw new Exception("Live request is no longer available. Refresh My Live Sessions.");
                kit.ui(() -> openRoom(incoming));
                return;
            }
            if (safeBookingId.isEmpty()) throw new Exception("Incoming request ID is missing.");
            if ("live_booking".equals(safeType)) {
                JSONArray list = api.get("/live/bookings/pending").optJSONArray("bookings");
                JSONObject match = findById(list, safeBookingId, "id", "bookingId");
                if (match == null) {
                    kit.ui(() -> { pendingBookings(); kit.say("This Live Booking may already be handled. Pending requests have been refreshed."); });
                } else {
                    kit.ui(() -> showIncomingLiveBooking(match));
                }
                return;
            }
            JSONArray list = api.get("/astrologer/appointments").optJSONArray("appointments");
            JSONObject match = findById(list, safeBookingId, "id", "appointmentId", "bookingId");
            if (match == null) {
                kit.ui(() -> { appointments(); kit.say("This Scheduled Booking may already be handled. Appointments have been refreshed."); });
            } else {
                kit.ui(() -> showIncomingScheduledBooking(match));
            }
        });
    }

    private static JSONObject findById(JSONArray list, String id, String... keys) {
        if (list == null || id == null || id.trim().isEmpty()) return null;
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            if (item == null) continue;
            for (String key : keys) if (id.equals(item.optString(key, "").trim())) return item;
        }
        return null;
    }

    private static String bookingMode(JSONObject booking) {
        String value = booking == null ? "" : booking.optString("mode",
                booking.optString("bookingKind", booking.optString("type", "")));
        return value.toLowerCase(java.util.Locale.US).contains("chat") ? "chat" : "call";
    }

    // ------------------------------------------------------------------ SSE events
    public void onEvent(JSONObject ev) {
        String type = ev.optString("type");
        JSONArray kinds = ev.optJSONArray("kinds");
        boolean appointmentsChanged = false;
        if ("change".equals(type) && kinds != null) {
            for (int i = 0; i < kinds.length(); i++) {
                if ("appointments".equals(kinds.optString(i))) { appointmentsChanged = true; break; }
            }
        }
        if (appointmentsChanged) {
            scheduledPollHandler.removeCallbacks(scheduledPoll);
            scheduledPollHandler.post(scheduledPoll);
        }
        JSONObject session = ev.optJSONObject("session");

        // Immediate Live Call / Chat bookings get a visible Accept / Reject surface.
        if ("live.booking.pending".equals(type)) {
            JSONObject booking = ev.optJSONObject("booking");
            if (booking != null && api.uid().equals(booking.optString("astrologerUid"))) {
                String mode = bookingMode(booking);
                String id = booking.optString("id", booking.optString("bookingId")).trim();
                startRing("live_booking", mode, "", id,
                        "New Live " + mode.toUpperCase(java.util.Locale.US) + " Booking",
                        booking.optString("customerName", "Customer") + " is waiting for your response.");
                if (room == null) showIncomingLiveBooking(booking);
                else kit.say("A new Live " + mode.toUpperCase(java.util.Locale.US) + " Booking has arrived. Open Pending Live Bookings after the current session ends.");
            }
        }

        if (room != null) {
            room.onEvent(ev);
            if (session != null && room.sessionId().equals(session.optString("id")) && !"ringing".equals(session.optString("state"))) stopRing();
            return;
        }

        if (session != null && ("live.session.request".equals(type) || "live.session.updated".equals(type)) && !ev.optBoolean("replayed")) {
            String state = session.optString("state");
            if ("ringing".equals(state) && api.uid().equals(session.optString("astrologerUid"))) {
                String mode = bookingMode(session);
                startRing("live_request", mode, session.optString("id"), "",
                        "Incoming Live " + mode.toUpperCase(java.util.Locale.US),
                        session.optString("customerName", "Customer") + " is calling you.");
                openRoom(session);
            } else if (isInFlight(state) && api.uid().equals(session.optString("astrologerUid"))) {
                openRoom(session);
            }
        }
    }

    /**
     * Scheduled Book Call / Book Chat requests do not create a Live Session immediately.
     * Poll the authorised appointments endpoint while this Native dashboard is active so
     * a newly-created booking uses the same device ringtone as a live incoming request.
     */
    private void scheduleScheduledBookingPoll() {
        scheduledPollHandler.removeCallbacks(scheduledPoll);
        scheduledPollHandler.post(scheduledPoll);
    }

    private void pollScheduledBookings() {
        if (kit.activity.isFinishing() || kit.activity.isDestroyed()) return;
        scheduledPollHandler.removeCallbacks(scheduledPoll);
        scheduledPollHandler.postDelayed(scheduledPoll, 10_000L);
        kit.quiet(() -> {
            JSONArray appointments = api.get("/astrologer/appointments").optJSONArray("appointments");
            if (appointments == null) return;
            kit.ui(() -> {
                JSONObject freshPending = null;
                for (int i = 0; i < appointments.length(); i++) {
                    JSONObject booking = appointments.optJSONObject(i);
                    if (booking == null) continue;
                    String id = booking.optString("id", booking.optString("appointmentId")).trim();
                    if (id.isEmpty()) continue;
                    boolean fresh = seenScheduledBookings.add(id);
                    String bookingStatus = booking.optString("bookingStatus", "").trim().toLowerCase(java.util.Locale.US);
                    String status = booking.optString("status", "").trim().toLowerCase(java.util.Locale.US);
                    boolean requested = "requested".equals(bookingStatus) || "new".equals(status);
                    if (scheduledPollPrimed && fresh && requested && freshPending == null) freshPending = booking;
                }
                if (!scheduledPollPrimed) scheduledPollPrimed = true;
                if (freshPending != null && room == null) {
                    String id = freshPending.optString("id", freshPending.optString("appointmentId"));
                    String mode = bookingMode(freshPending);
                    startRing("scheduled_booking", mode, "", id,
                            "New Scheduled " + mode.toUpperCase(java.util.Locale.US) + " Booking",
                            freshPending.optString("customerName", freshPending.optString("name", "Customer")) + " requested a booking.");
                    showIncomingScheduledBooking(freshPending);
                }
            });
        });
    }

    private void startRing(String type, String mode, String sessionId, String bookingId, String title, String body) {
        activeRingSessionId = sessionId == null ? "" : sessionId;
        activeRingBookingId = bookingId == null ? "" : bookingId;
        IncomingCallRingtoneService.startFor(kit.activity, type, mode, activeRingSessionId,
                activeRingBookingId, title, body,
                "smv-native-" + (activeRingSessionId.isEmpty() ? activeRingBookingId : activeRingSessionId));
    }

    private void stopRing() {
        IncomingCallRingtoneService.stopFor(kit.activity, activeRingSessionId, activeRingBookingId);
        activeRingSessionId = "";
        activeRingBookingId = "";
    }

    private void openRoom(JSONObject session) {
        scheduledPollHandler.removeCallbacks(scheduledPoll);
        if (room != null) room.stop();
        room = new LiveRoom(host, session, false, () -> { stopRing(); room = null; show(); });
        room.show();
    }

    private static boolean isInFlight(String state) {
        return "ringing".equals(state) || "preparing".equals(state) || "connecting".equals(state) || "active".equals(state);
    }

    private void respondToLiveBooking(String bookingId, boolean accept) {
        String encodedId = android.net.Uri.encode(bookingId);
        kit.task(accept ? "Accepting incoming request…" : "Rejecting incoming request…", () -> {
            JSONObject result = api.post("/live/bookings/" + encodedId + (accept ? "/accept" : "/reject"), new JSONObject());
            JSONObject session = result.optJSONObject("session");
            kit.ui(() -> {
                stopRing();
                if (accept && session != null) openRoom(session);
                else sessions();
            });
        });
    }

    private void renderIncomingBookingBatch(JSONArray bookings, int start) {
        int end = Math.min(start + 20, bookings.length());
        for (int i = start; i < end; i++) {
            JSONObject booking = bookings.optJSONObject(i);
            if (booking != null) showIncomingBooking(booking);
        }
        if (end < bookings.length()) kit.buttonOnce("Load more incoming requests (" + (bookings.length() - end) + ")", () -> renderIncomingBookingBatch(bookings, end));
    }

    private void showIncomingBooking(JSONObject booking) {
        String id = booking.optString("id", booking.optString("bookingId")).trim();
        if (id.isEmpty()) return;
        LinearLayout box = JsonView.card(kit, booking);
        kit.boxButton(box, "Accept", Kit.TONE_GOOD, () -> respondToLiveBooking(id, true));
        kit.boxButton(box, "Reject", Kit.TONE_BAD, () -> respondToLiveBooking(id, false));
    }

    private void showIncomingLiveBooking(JSONObject booking) {
        kit.begin("Incoming Live Call / Chat Request");
        kit.heading("Incoming Live " + bookingMode(booking).toUpperCase(java.util.Locale.US) + " Booking");
        showIncomingBooking(booking);
        kit.button("Back to Dashboard", this::show);
    }

    private void showIncomingScheduledBooking(JSONObject booking) {
        String id = booking.optString("id", booking.optString("appointmentId")).trim();
        kit.begin("Scheduled Call / Chat Request");
        kit.heading("Scheduled " + bookingMode(booking).toUpperCase(java.util.Locale.US) + " Request");
        LinearLayout box = JsonView.card(kit, booking);
        String status = booking.optString("bookingStatus", "requested").trim().toLowerCase(java.util.Locale.US);
        if ("requested".equals(status) || "new".equals(booking.optString("status", "").trim().toLowerCase(java.util.Locale.US))) {
            String encoded = android.net.Uri.encode(id);
            kit.boxButton(box, "Accept", Kit.TONE_GOOD, () -> respondAppointment(encoded, "accept"));
            kit.boxButton(box, "Reject", Kit.TONE_BAD, () -> respondAppointment(encoded, "reject"));
        } else if ("accepted".equals(status)) {
            String encoded = android.net.Uri.encode(id);
            kit.boxButton(box, "Start Now", Kit.TONE_GOOD, () -> startScheduledAppointment(encoded));
        } else {
            kit.addRow(box, "Booking Status", Kit.readable(status), null);
        }
        kit.button("Back to Appointments", this::appointments);
    }

    // ------------------------------------------------------------------ home
    public void show() {
        leave();
        kit.begin("Astrologer Dashboard");
        kit.heading("Astrologer Dashboard");
        liveEventStatus = kit.note("Live event connection: " + (liveEventsConnected ? "CONNECTED" : "CONNECTING..."));
        pushRegistrationStatus = kit.note("FCM push registration: Checking...");
        kit.card("Astrologer Details & Availability", "View your public profile, ratings, reviews and service availability.", this::profileSummary);
        kit.button("Test Ringtone (8 seconds)", () -> {
            IncomingCallRingtoneService.startTest(kit.activity);
            kit.say("Test ringtone requested. Listen for 8 seconds; device volume and Silent / DND settings still apply.");
        });
        kit.button("Check Ringtone Settings", () -> kit.note(ringtoneDiagnostic()));
        kit.card("Pending Live Bookings", "Accept or reject customer requests.", this::pendingBookings);
        kit.card("Scheduled Appointments", "Accept, reject or start when the appointment time arrives.", this::appointments);
        kit.card("My Live Sessions", "Active and completed sessions.", this::sessions);
        kit.card("Private Chat Questions", "Write answers to customer questions.", this::privateQuestions);
        kit.card("Open Questions", "Questions available for your response.", () -> generic("Open Questions", "/astrologer/open-questions"));
        kit.card("Earnings & Withdrawals", "Earnings history and withdrawal requests.", this::earnings);
        kit.card("Payout Method", "Update bank or UPI payout details.", this::payout);
        kit.card("Qualification & Approval Status", "Qualification and approval status.", this::qualification);
        kit.button("Refresh Dashboard", this::show);
        kit.button("Logout", () -> host.logout(""));
        scheduleScheduledBookingPoll();
    }

    private void generic(String title, String path) {
        kit.begin(title);
        kit.heading(title);
        kit.button("Back", this::show);
        kit.task(title + " loading...", () -> {
            JSONObject data = api.get(path);
            kit.ui(() -> { JsonView.object(kit, data, 0); kit.say(""); });
        });
    }

    // ------------------------------------------------------------------ profile summary (read-only; description changes remain Admin-controlled)
    private void qualification() {
        kit.begin("Qualification & Approval Status");
        kit.heading("Qualification & Approval Status");
        kit.button("Refresh", this::qualification);
        kit.button("Back", this::show);
        kit.task("Loading qualification and approval status...", () -> {
            JSONObject response = api.get("/astrologer/qualification-config");
            JSONObject visible = new JSONObject(response.toString());
            visible.remove("formUrl");
            visible.remove("syncWebAppUrl");
            kit.ui(() -> {
                JsonView.object(kit, visible, 0);
                kit.say("");
            });
        });
    }

    // ------------------------------------------------------------------ public profile only
    private void profileSummary() {
        kit.begin("Astrologer Details & Availability");
        kit.heading("Astrologer Details");
        kit.note("Your approved public profile, service prices, ratings and availability.");
        kit.button("Refresh", this::profileSummary);
        kit.button("Back", this::show);
        kit.task("Loading Astrologer details, reviews and availability...", () -> {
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
            JSONObject availabilityResponse = api.get("/astrologer/availability");
            JSONObject availability = availabilityResponse.optJSONObject("availability") != null
                    ? availabilityResponse.optJSONObject("availability") : availabilityResponse;
            JSONObject privateSettings = new JSONObject();
            try {
                JSONObject settingsResponse = api.get("/private-chat/settings");
                privateSettings = settingsResponse.optJSONObject("settings") != null
                        ? settingsResponse.optJSONObject("settings") : settingsResponse;
            } catch (Exception ignored) { }
            JSONArray reviews = new JSONArray();
            String reviewError = "";
            if (mine != null) {
                try {
                    JSONObject reviewResponse = api.get("/public/astrologers/"
                            + android.net.Uri.encode(api.uid()) + "/reviews");
                    reviews = reviewResponse.optJSONArray("reviews");
                    if (reviews == null) reviews = new JSONArray();
                } catch (Exception error) {
                    reviewError = String.valueOf(error.getMessage() == null ? "Reviews unavailable." : error.getMessage());
                }
            }
            JSONObject visibleProfile = AstroNativeProfileView.singleBiography(mine);
            JSONArray visibleReviews = reviews;
            JSONObject priceSettings = privateSettings;
            String visibleReviewError = reviewError;
            boolean profileAvailable = mine != null;
            JSONObject profileSource = mine;
            kit.ui(() -> {
                if (profileAvailable) {
                    for (String key : new String[]{"id", "astrologerId", "uid", "rating", "averageRating",
                            "reviewCount", "ratingCount", "reviewsCount", "languages", "spokenLanguages", "language",
                            "availabilityStatus", "onlineStatus", "manualAvailabilityStatus", "activeSessionCount",
                            "startedSessionCount", "totalSessionCount", "callPricePerMinute", "pricePerMinute",
                            "callRatePerMinute", "chatPricePerMinute", "liveChatPricePerMinute", "chatRatePerMinute",
                            "chatPrice", "pricePerQuestion", "privateChatPrice", "liveCallEnabled", "liveChatEnabled"}) {
                        visibleProfile.remove(key);
                    }
                    JsonView.card(kit, visibleProfile);
                    addAstrologerProfileRows(profileSource, priceSettings);
                    kit.button("Ratings & Reviews", () -> showPublicReviews(profileSource, visibleReviews, visibleReviewError));
                } else {
                    kit.note("Your approved public profile is not currently visible.");
                }
                renderAvailabilityControls(availability);
                kit.say(visibleReviewError.isEmpty() ? "" : "Reviews could not be loaded: " + visibleReviewError);
            });
        });
    }

    private void addAstrologerProfileRows(JSONObject profile, JSONObject privateSettings) {
        String languages = profileLanguages(profile);
        if (!languages.isEmpty()) kit.note("Languages: " + languages);
        int started = Math.max(0, profile.optInt("startedSessionCount",
                profile.optInt("totalSessionCount", 0)));
        int active = Math.max(0, profile.optInt("activeSessionCount", 0));
        TextView counts = new TextView(kit.activity);
        counts.setText("Started Session Count: " + started + "    Active Session Count: " + active);
        counts.setTextColor(NativeUi.INK);
        counts.setTextSize(11f);
        counts.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        counts.setSingleLine(true);
        counts.setHorizontallyScrolling(true);
        counts.setPadding(kit.dp(2), kit.dp(7), kit.dp(2), kit.dp(7));
        kit.page.addView(counts, kit.params());

        String callPrice = firstProfilePrice(profile, "callPricePerMinute", "pricePerMinute", "callRatePerMinute");
        String privatePrice = firstProfilePrice(privateSettings, "price");
        if ("Not set".equals(privatePrice)) {
            privatePrice = firstProfilePrice(profile, "chatPrice", "pricePerQuestion", "privateChatPrice");
        }
        kit.note("Call Price: " + callPrice + "     Private Chat Price: " + privatePrice);
    }

    private static String profileLanguages(JSONObject profile) {
        if (profile == null) return "";
        Object raw = profile.opt("languages");
        if (raw == null || raw == JSONObject.NULL) raw = profile.opt("spokenLanguages");
        if (raw == null || raw == JSONObject.NULL) raw = profile.opt("language");
        if (raw instanceof JSONArray) {
            java.util.ArrayList<String> items = new java.util.ArrayList<>();
            JSONArray values = (JSONArray) raw;
            for (int i = 0; i < values.length(); i++) {
                String item = values.optString(i, "").trim();
                if (!item.isEmpty() && !"null".equalsIgnoreCase(item)) items.add(item);
            }
            return android.text.TextUtils.join(", ", items);
        }
        String value = raw == null || raw == JSONObject.NULL ? "" : String.valueOf(raw).trim();
        if (value.startsWith("[") && value.endsWith("]")) {
            try {
                JSONArray values = new JSONArray(value);
                java.util.ArrayList<String> items = new java.util.ArrayList<>();
                for (int i = 0; i < values.length(); i++) {
                    String item = values.optString(i, "").trim();
                    if (!item.isEmpty() && !"null".equalsIgnoreCase(item)) items.add(item);
                }
                if (!items.isEmpty()) return android.text.TextUtils.join(", ", items);
            } catch (Exception ignored) { }
        }
        if (value.isEmpty() || "null".equalsIgnoreCase(value)) return "";
        return value.replaceAll("^[\\[\\]\\s]+|[\\[\\]\\s]+$", "").replaceAll("[,;|]\\s*", ", ");
    }

    private static String firstProfilePrice(JSONObject source, String... keys) {
        if (source != null) for (String key : keys) {
            Object raw = source.opt(key);
            if (raw == null || raw == JSONObject.NULL) continue;
            String value = String.valueOf(raw).replace(",", "").replace("₹", "").trim();
            try {
                double amount = Double.parseDouble(value);
                if (Double.isFinite(amount) && amount > 0d)
                    return "₹" + (Math.abs(amount - Math.rint(amount)) < 0.005d
                            ? String.format(java.util.Locale.US, "%.0f", amount)
                            : String.format(java.util.Locale.US, "%.2f", amount));
            } catch (Exception ignored) { }
        }
        return "Not set";
    }

    private void showPublicReviews(JSONObject profile, JSONArray reviews, String reviewError) {
        kit.begin("Ratings & Reviews");
        kit.heading("Ratings & Reviews");
        kit.button("Back", this::profileSummary);
        if (reviews == null) reviews = new JSONArray();
        double total = 0d;
        int count = 0;
        for (int i = 0; i < reviews.length(); i++) {
            JSONObject review = reviews.optJSONObject(i);
            if (review == null) continue;
            double rating = review.optDouble("rating", 0d);
            if (rating > 0d) { total += Math.max(0d, Math.min(5d, rating)); count++; }
        }
        double average = count > 0 ? total / count
                : profile.optDouble("rating", profile.optDouble("averageRating", 0d));
        int totalReviews = count > 0 ? count
                : Math.max(0, profile.optInt("reviewCount", profile.optInt("ratingCount", 0)));
        kit.heading("Overall Rating");
        LinearLayout ratingBox = kit.recordBox();
        kit.addStars(ratingBox, String.format(java.util.Locale.US, "%.1f", average), String.valueOf(totalReviews));
        if (reviews.length() == 0) {
            if (!reviewError.isEmpty()) kit.note("Reviews endpoint unavailable: " + reviewError);
            else if (average > 0d || totalReviews > 0)
                kit.note("Historical approved rating is included above. Individual review entries are not currently returned by the service.");
            else kit.note("No approved reviews yet.");
            return;
        }
        renderPublicReviewBatch(reviews, 0);
    }

    private void renderPublicReviewBatch(JSONArray reviews, int start) {
        int end = Math.min(start + 20, reviews.length());
        for (int i = start; i < end; i++) {
            JSONObject review = reviews.optJSONObject(i);
            if (review == null) continue;
            LinearLayout box = kit.recordBox();
            kit.addStars(box, String.format(java.util.Locale.US, "%.1f", review.optDouble("rating", 0d)), "");
            String text = review.optString("review",
                    review.optString("comment", review.optString("feedback", ""))).trim();
            String customer = review.optString("customerName", "Verified Customer").trim();
            if (!customer.isEmpty()) kit.note("Customer: " + customer);
            kit.addParagraph(box, text.isEmpty() ? "Rating only" : text);
        }
        if (end < reviews.length()) kit.buttonOnce("Load more reviews (" + (reviews.length() - end) + ")",
                () -> renderPublicReviewBatch(reviews, end));
    }

    private String ringtoneDiagnostic() {
        StringBuilder status = new StringBuilder("Ringtone diagnostics");
        try {
            AudioManager audio = (AudioManager) kit.activity.getSystemService(android.content.Context.AUDIO_SERVICE);
            if (audio != null) {
                int mode = audio.getRingerMode();
                String modeText = mode == AudioManager.RINGER_MODE_NORMAL ? "Normal"
                        : mode == AudioManager.RINGER_MODE_VIBRATE ? "Vibrate" : "Silent";
                int volume = audio.getStreamVolume(AudioManager.STREAM_RING);
                int max = audio.getStreamMaxVolume(AudioManager.STREAM_RING);
                status.append("\nPhone mode: ").append(modeText)
                        .append("\nRing volume: ").append(volume).append("/").append(max);
                if (mode != AudioManager.RINGER_MODE_NORMAL || volume == 0)
                    status.append("\nWarning: Enable Normal mode and raise Ring volume.");
            }
            NotificationManager manager = (NotificationManager) kit.activity.getSystemService(android.content.Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                status.append("\nApp notifications: ").append(manager.areNotificationsEnabled() ? "Allowed" : "BLOCKED");
                if (Build.VERSION.SDK_INT >= 26) {
                    NotificationChannel channel = manager.getNotificationChannel(NativeCallNotifications.CHANNEL_INCOMING);
                    if (channel == null) status.append("\nIncoming notification channel: MISSING");
                    else {
                        status.append("\nIncoming channel importance: ").append(channel.getImportance())
                                .append("\nIncoming channel sound: ").append(channel.getSound() == null ? "SILENT" : "Configured");
                        if (channel.getImportance() == NotificationManager.IMPORTANCE_NONE || channel.getSound() == null)
                            status.append("\nWarning: Allow sound for Incoming SMV ASTRO Calls and Chats in Android App notifications.");
                    }
                }
            }
            PowerManager power = (PowerManager) kit.activity.getSystemService(android.content.Context.POWER_SERVICE);
            if (power != null) status.append("\nBattery optimization ignored: ").append(power.isIgnoringBatteryOptimizations(kit.activity.getPackageName()) ? "Yes" : "No");
            status.append("\nLive event connection: ").append(liveEventsConnected ? "Connected" : "Not connected");
        } catch (Exception error) {
            status.append("\nUnable to read every Android sound setting: ").append(error.getMessage());
        }
        return status.toString();
    }

    /**
     * Availability is derived from the service switches: either switch ON means Online;
     * both OFF means Offline. Busy is display-only and is set automatically by active sessions.
     */
    private void renderAvailabilityControls(JSONObject initial) {
        kit.heading("Live Call / Live Chat Availability");
        Spinner call = kit.choice("Live Call", "ON", "OFF");
        Spinner chat = kit.choice("Live Chat", "ON", "OFF");
        android.widget.TextView currentStatus = kit.note("Status: Loading...");
        boolean[] hasActiveSession = { initial.optInt("activeSessionCount", 0) > 0 };
        call.setSelection(initial.optBoolean("liveCallEnabled", false) ? 0 : 1);
        chat.setSelection(initial.optBoolean("liveChatEnabled", false) ? 0 : 1);

        Runnable updateStatusPreview = () -> {
            boolean enabled = "ON".equals(Kit.selected(call)) || "ON".equals(Kit.selected(chat));
            String label = hasActiveSession[0] ? "Busy (automatic)"
                    : enabled ? "Online" : "Offline";
            currentStatus.setText("Current Status: " + label);
        };
        android.widget.AdapterView.OnItemSelectedListener selectionChanged =
                new android.widget.AdapterView.OnItemSelectedListener() {
                    @Override public void onItemSelected(android.widget.AdapterView<?> parent,
                            android.view.View view, int position, long id) {
                        updateStatusPreview.run();
                    }
                    @Override public void onNothingSelected(android.widget.AdapterView<?> parent) {
                        updateStatusPreview.run();
                    }
                };
        call.setOnItemSelectedListener(selectionChanged);
        chat.setOnItemSelectedListener(selectionChanged);
        updateStatusPreview.run();

        kit.button("Save Availability", () -> kit.task("Saving availability...", () -> {
            boolean callEnabled = "ON".equals(Kit.selected(call));
            boolean chatEnabled = "ON".equals(Kit.selected(chat));
            String requestedStatus = callEnabled || chatEnabled ? "online" : "offline";
            JSONObject saved = api.post("/astrologer/availability",
                    new JSONObject().put("availabilityStatus", requestedStatus)
                            .put("liveCallEnabled", callEnabled).put("liveChatEnabled", chatEnabled));
            kit.ui(() -> {
                hasActiveSession[0] = saved.optInt("activeSessionCount", 0) > 0;
                String finalStatus = saved.optString("availabilityStatus",
                        hasActiveSession[0] ? "busy" : requestedStatus);
                currentStatus.setText("Current Status: " +
                        ("busy".equalsIgnoreCase(finalStatus) ? "Busy (automatic)" :
                                "online".equalsIgnoreCase(finalStatus) ? "Online" : "Offline"));
                kit.say("Availability saved.");
            });
        }));
    }

    // ------------------------------------------------------------------ bookings
    private void pendingBookings() {
        kit.begin("Pending Live Bookings");
        kit.heading("Pending Live Bookings");
        kit.button("Back", this::show);
        kit.task("Bookings loading...", () -> {
            JSONArray list = api.get("/live/bookings/pending").optJSONArray("bookings");
            kit.ui(() -> {
                stopRing();
                if (list == null || list.length() == 0) kit.note("No pending bookings.");
                else renderPendingBookingBatch(list, 0);
                kit.say("");
            });
        });
    }

    private void renderPendingBookingBatch(JSONArray list, int start) {
        int end = Math.min(start + 20, list.length());
        for (int i = start; i < end; i++) {
            JSONObject booking = list.optJSONObject(i);
            if (booking == null) continue;
            String bid = android.net.Uri.encode(booking.optString("id"));
            LinearLayout box = JsonView.card(kit, booking);
            kit.boxButton(box, "Accept", Kit.TONE_GOOD, () -> kit.task("Accepting...", () -> {
                JSONObject response = api.post("/live/bookings/" + bid + "/accept", new JSONObject());
                JSONObject session = response.optJSONObject("session");
                kit.ui(() -> { stopRing(); if (session != null) openRoom(session); else pendingBookings(); });
            }));
            kit.boxButton(box, "Reject", Kit.TONE_BAD, () -> kit.task("Rejecting...", () -> {
                api.post("/live/bookings/" + bid + "/reject", new JSONObject());
                kit.ui(() -> { stopRing(); pendingBookings(); });
            }));
        }
        if (end < list.length()) kit.buttonOnce("Load more requests (" + (list.length() - end) + ")", () -> renderPendingBookingBatch(list, end));
    }

    private void appointments() {
        kit.begin("Scheduled Appointments");
        kit.heading( "Scheduled Appointments");
        kit.button("Back", this::show);
        kit.task("Appointments loading...", () -> {
            JSONArray list = api.get("/astrologer/appointments").optJSONArray("appointments");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("No appointments found.");
                else for (int i = 0; i < Math.min(list.length(), 30); i++) {
                    JSONObject a = list.optJSONObject(i);
                    if (a == null) continue;
                    String docId = a.optString("id", a.optString("appointmentId"));
                    String enc = android.net.Uri.encode(docId);
                    LinearLayout box = JsonView.card(kit, a);
                    String bookingStatus = a.optString("bookingStatus", "requested").trim().toLowerCase(java.util.Locale.US);
                    if ("requested".equals(bookingStatus)) {
                        kit.boxButton(box, "Accept", Kit.TONE_GOOD, () -> respondAppointment(enc, "accept"));
                        kit.boxButton(box, "Reject", Kit.TONE_BAD, () -> respondAppointment(enc, "reject"));
                    } else if ("accepted".equals(bookingStatus)) {
                        kit.boxButton(box, "Start Now", Kit.TONE_GOOD, () -> startScheduledAppointment(enc));
                    }
                }
                kit.say("");
            });
        });
    }

    private void startScheduledAppointment(String encodedId) {
        kit.task("Starting scheduled session...", () -> {
            JSONObject response = api.post("/live/scheduled-appointments/" + encodedId + "/start", new JSONObject(), 90000);
            JSONObject session = response.optJSONObject("session");
            kit.ui(() -> {
                stopRing();
                if (session != null) openRoom(session);
                else kit.say("Session started. Refresh the dashboard.");
            });
        });
    }

    private void respondAppointment(String encodedId, String action) {
        kit.task("Updating…", () -> {
            api.post("/astrologer/appointments/" + encodedId + "/respond", new JSONObject().put("action", action));
            kit.ui(() -> { stopRing(); appointments(); });
        });
    }

    private void sessions() {
        kit.begin("My Live Sessions");
        kit.heading("My Live Sessions");
        kit.button("Back", this::show);
        kit.task("Loading incoming requests and Live Sessions...", () -> {
            JSONArray incoming = api.get("/live/bookings/pending").optJSONArray("bookings");
            JSONArray list = api.get("/live/sessions").optJSONArray("sessions");
            kit.ui(() -> {
                kit.heading("Incoming Call/Chat Requests");
                if (incoming == null || incoming.length() == 0) {
                    kit.note("There are no incoming booking requests.");
                } else {
                    renderIncomingBookingBatch(incoming, 0);
                }

                kit.heading("Active & Recent Live Sessions");
                if (list == null || list.length() == 0) {
                    kit.note("No sessions found.");
                } else {
                    int shown = 0;
                    // Ringing preparing connecting active sessions are always listed first.
                    for (int pass = 0; pass < 2; pass++) {
                        for (int i = 0; i < Math.min(list.length(), 60); i++) {
                            JSONObject session = list.optJSONObject(i);
                            if (session == null) continue;
                            boolean active = isInFlight(session.optString("state"));
                            if (active != (pass == 0)) continue;
                            shown++;
                            String label = active ? "📞 " + session.optString("state").toUpperCase(java.util.Locale.US) : session.optString("state").toUpperCase(java.util.Locale.US);
                            kit.card(label + " • " + session.optString("mode").toUpperCase(java.util.Locale.US) + " • " + session.optString("customerName"),
                                session.optInt("billableMinutes") + " min • " + Kit.rupees(session.optLong("actualServiceAmountPaise")) + " • " + session.optString("createdAt"),
                                () -> openRoom(session));
                        }
                    }
                    if (shown == 0) kit.note("No sessions found.");
                }
                kit.say("");
            });
        });
    }

    // ------------------------------------------------------------------ private chat answers
    private void privateQuestions() {
        kit.begin("Private Chat Questions");
        kit.heading("Private Chat Questions");
        kit.button("Back", this::show);
        kit.task("Questions loading...", () -> {
            JSONArray list = api.get("/astrologer/private-chat/questions").optJSONArray("questions");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("No questions found.");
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
            kit.card(question.optString("customerName", "Customer") + " • " + question.optString("status"),
                question.optString("question") + "\nQuestion ID: " + question.optString("questionId", question.optString("id"))
                    + "\nPayment ID: " + question.optString("customerPaymentId", question.optString("paymentId", "—"))
                    + "\nSubmitted: " + question.optString("submittedAt", "—")
                    + " · Answer: " + question.optString("answerSubmittedAt", "—"), () -> answerForm(question));
        }
        if (end < questions.length()) kit.buttonOnce("Load more questions (" + (questions.length() - end) + ")", () -> renderPrivateQuestionBatch(questions, end));
    }

    private void answerForm(JSONObject q) {
        String qid = q.optString("questionId", q.optString("id"));
        kit.begin("Answer • " + qid);
        kit.heading("Answer");
        JSONObject b = q.optJSONObject("birthDetails");
        kit.note("Customer: " + q.optString("customerName") + (b == null ? "" : "\nBirth: " + b.optString("birthDate") + " " + b.optString("birthTime") + ", " + b.optString("birthPlace") + " (" + b.optString("birthGender") + ")")
            + "\n\nQuestion:\n" + q.optString("question"));
        int min = q.optInt("answerMinWords", q.optInt("minimumAnswerWords", 0));
        EditText answer = kit.multiline("Your answer" + (min > 0 ? " (At least " + min + " words)" : ""), "Write the answer");
        String existing = q.optString("answer", q.optString("astrologerAnswer"));
        if (!existing.isEmpty()) answer.setText(existing);
        kit.button("Submit Answer", () -> {
            String text = Kit.text(answer);
            int words = text.isEmpty() ? 0 : text.split("\\s+").length;
            if (min > 0 && words < min) { kit.say("Please enter at least " + min + " words. Current count: " + words); return; }
            kit.task("Answer Submitting...", () -> {
                api.post("/submit-answer", new JSONObject().put("questionId", qid).put("answer", text), 90000);
                kit.ui(() -> { privateQuestions(); kit.say("Answer submitted."); });
            });
        });
        kit.button("Back", this::privateQuestions);
    }

    // ------------------------------------------------------------------ earnings
    private void earnings() {
        kit.begin("Earnings & Withdrawals");
        kit.heading("Earnings & Withdrawals");
        EditText amount = kit.numberField("Withdrawal amount (₹) • Minimum ₹300", "300");
        kit.button("Request Withdrawal", () -> {
            double v = Kit.number(amount);
            if (v < 300) { kit.say("Minimum withdrawal amount is ₹300."); return; }
            kit.task("Sending withdrawal request...", () -> {
                JSONObject r = api.post("/astrologer/withdrawal-request", new JSONObject().put("amount", Math.round(v * 100d) / 100d), 60000);
                kit.ui(() -> { earnings(); kit.say("Withdrawal request received: " + r.optString("withdrawalId", r.optString("paymentId"))); });
            });
        });
        kit.button("Back", this::show);
        kit.task("Earnings loading...", () -> {
            JSONObject data = api.get("/astrologer/earnings");
            kit.ui(() -> { JsonView.object(kit, data, 0); kit.say(""); });
        });
    }

    private void payout() {
        kit.begin("Payout Method");
        kit.heading("Payout Method");
        kit.note("Changes take effect after Admin approval.");
        EditText bank = kit.field("Bank name", "Bank", false);
        EditText holder = kit.field("Account holder", "Name as per bank", false);
        EditText number = kit.field("Account number", "Account number", false);
        EditText ifsc = kit.field("IFSC", "IFSC", false);
        EditText upi = kit.field("UPI ID (optional)", "name@bank", false);
        kit.button("SUBMIT CHANGE Submit", () -> kit.task("Submitting...", () -> {
            api.post("/astrologer/change-payout", new JSONObject().put("bankName", Kit.text(bank)).put("accountName", Kit.text(holder))
                .put("accountNumber", Kit.text(number)).put("ifsc", Kit.text(ifsc)).put("upi", Kit.text(upi)));
            kit.ui(() -> kit.say("Change request sent to Admin for approval."));
        }));
        kit.button("Back", this::show);
    }
}
