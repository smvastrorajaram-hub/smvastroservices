package in.smvastroservices.customer;

import in.smvastroservices.live.*;

import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.AutoCompleteTextView;
import android.widget.ArrayAdapter;
import android.text.Editable;
import android.text.TextWatcher;
import android.os.Handler;
import android.os.Looper;
import android.net.Uri;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import java.util.Calendar;
import java.util.Date;
import java.util.TimeZone;
import java.text.ParsePosition;
import java.text.SimpleDateFormat;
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
        kit.begin("Customer Dashboard");
        kit.heading("Customer Dashboard");
        TextView0 walletLine = new TextView0(kit.note("Loading wallet details..."));
        kit.card("Consult an Astrologer", "Live Call, Live Chat, Book Call/Chat, Private Chat", this::astrologers);
        kit.card("My Wallet", "Balance, Razorpay recharge, offers, transactions", this::wallet);
        kit.card("My Live Sessions", "Active and past Call/Chat sessions, receipts and reviews", this::sessions);
        kit.card("Live & Booked Call / Chat", "Pending live bookings and scheduled appointments", this::bookings);
        kit.card("Private Chat", "Paid questions and astrologer answers", this::privateQuestions);
        kit.card("My Reviews", "Ratings and review messages you submitted", this::myReviews);
        kit.card("My Profile", "Name, verified email and account details", this::profile);
        kit.card("Session Receipts", "Completed Live Call Chat billing history", this::receipts);
        kit.button("Refresh Dashboard", this::show);
        kit.button("Logout", () -> host.logout(""));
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
        kit.button("Back", this::show);
        kit.task(title + " loading…", () -> {
            JSONObject data = api.get(path);
            kit.ui(() -> { JsonView.object(kit, data, 0); kit.say(""); });
        });
    }

    private void myReviews() {
        kit.begin("My Reviews");
        kit.heading("My Reviews");
        kit.button("Refresh", this::myReviews);
        kit.button("Back", this::show);
        kit.task("Loading your submitted reviews...", () -> {
            JSONObject response = api.get("/customer/reviews");
            JSONArray reviews = response.optJSONArray("reviews");
            kit.ui(() -> {
                if (reviews == null || reviews.length() == 0) {
                    kit.note("You have not submitted any reviews yet.");
                } else {
                    renderCustomerReviewBatch(reviews, 0);
                }
                kit.say("");
            });
        });
    }

    private void renderCustomerReviewBatch(JSONArray reviews, int start) {
        int end = Math.min(start + 20, reviews.length());
        for (int i = start; i < end; i++) {
            JSONObject review = reviews.optJSONObject(i);
            if (review == null) continue;
            String astrologerName = review.optString("astrologerName", "Astrologer").trim();
            if (astrologerName.isEmpty()) astrologerName = "Astrologer";
            String service = review.optString("sourceLabel", "").trim();
            if (service.isEmpty()) service = Kit.readable(review.optString("sourceType", "Customer Review"));
            double rating = review.optDouble("rating", 0d);
            if (!Double.isFinite(rating)) rating = 0d;
            rating = Math.max(0d, Math.min(5d, rating));
            String reviewText = review.optString("review",
                    review.optString("comment", review.optString("feedback", ""))).trim();
            String rawStatus = review.optString("status", "").trim().toLowerCase(Locale.ROOT);
            if (rawStatus.isEmpty()) rawStatus = review.optBoolean("approved") ? "approved" : "pending";
            String status = "approved".equals(rawStatus) || review.optBoolean("approved")
                    ? "Approved" : (rawStatus.contains("reject") ? "Rejected" : "Pending Admin Approval");

            LinearLayout box = kit.recordBox();
            kit.addTitleRow(box, astrologerName, service, "", false);
            if (rating > 0d) kit.addStars(box, String.format(Locale.US, "%.1f", rating), "");
            else kit.addParagraph(box, "Rating not available");
            kit.addParagraph(box, reviewText.isEmpty() ? "Review text is not available for this record." : reviewText);
            kit.addRow(box, "Status", status, null);
        }
        if (end < reviews.length()) {
            kit.buttonOnce("Load more (" + (reviews.length() - end) + ")", () -> renderCustomerReviewBatch(reviews, end));
        }
    }

    private void openRoom(JSONObject session) {
        leave();
        room = new LiveRoom(host, session, true, this::show);
        room.show();
    }

    // ------------------------------------------------------------------ wallet + Razorpay
    private void wallet() {
        kit.begin("My Wallet");
        kit.heading("My Wallet");
        android.widget.TextView[] balance = new android.widget.TextView[1];
        balance[0] = kit.note(lastWallet == null ? "…" : walletText(lastWallet));
        kit.note("Available balance, reserved balance and bonus credit are shown separately.");
        EditText amount = kit.numberField("Recharge amount (₹)", "100");
        amount.setText("100");
        kit.button("Recharge Wallet", () -> recharge(Kit.number(amount)));
        kit.button("Recharge Offers", () -> generic("Recharge Offers", "/wallet/recharge-offers"));
        kit.heading("Recent Wallet Transactions");
        kit.button("Back", this::show);
        kit.task("Wallet transactions…", () -> {
            JSONObject data = api.get("/wallet/transactions?limit=20");
            JSONObject w = data.optJSONObject("wallet");
            lastWallet = w;
            JSONArray list = data.optJSONArray("transactions");
            kit.ui(() -> {
                if (w != null) balance[0].setText(walletText(w));
                JsonView.records(kit, list, "No transactions found.", 20);
                kit.say("");
            });
        });
    }

    private void recharge(double rupees) {
        if (rupees < 1) { kit.say("Minimum recharge amount is ₹1."); return; }
        kit.task("Opening payment checkout...", () -> {
            JSONObject order = api.post("/wallet/recharge/create-order",
                new JSONObject().put("amount", Math.round(rupees * 100d) / 100d).put("idempotencyKey", UUID.randomUUID().toString()), 90000);
            if (order.optBoolean("alreadyPaid")) { kit.ui(() -> { wallet(); kit.say("This payment is already complete. Your wallet has been updated."); }); return; }
            if (order.optString("rechargeId").isEmpty() || order.optString("orderId").isEmpty() || order.optString("keyId").isEmpty())
                throw new Exception("Unable to create a valid recharge order.");
            JSONObject options = new JSONObject().put("key", order.getString("keyId")).put("amount", order.optLong("amount"))
                .put("currency", order.optString("currency", "INR")).put("name", "SMV ASTRO")
                .put("description", "Customer Wallet Recharge").put("order_id", order.getString("orderId"))
                .put("prefill", new JSONObject().put("email", api.email()));
            String rechargeId = order.getString("rechargeId");
            kit.ui(() -> host.openCheckout(options, new Host.PaymentCallback() {
                @Override public void onSuccess(String paymentId, String orderId, String signature) { verifyRecharge(rechargeId, paymentId, orderId, signature); }
                @Override public void onFailure(String message) { kit.say(UserMessages.payment(message, 0)); }
            }));
        });
    }

    private void verifyRecharge(String rechargeId, String paymentId, String orderId, String signature) {
        kit.task("Verifying payment...", () -> {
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
                throw new Exception(last != null
                        ? UserMessages.fromException(last)
                        : "Payment verification is still pending. Check your wallet before trying again.");
            long bonus = verified.optLong("bonusCreditCreditedPaise");
            String text = "Payment verified. Payment ID: " + verified.optString("customerPaymentId") + "\nWallet: " + Kit.rupees(verified.optLong("availableBalancePaise"))
                + (bonus > 0 ? "\nBonus Credit : " + Kit.rupees(bonus) : "");
            kit.ui(() -> { wallet(); kit.say(text); });
        });
    }

    // ------------------------------------------------------------------ astrologers
    private void astrologers() {
        kit.begin("Approved Astrologers");
        kit.heading("Approved Astrologers");
        kit.button("Back", this::show);
        kit.task("Loading astrologers...", () -> {
            JSONArray list = api.get("/public/astrologers").optJSONArray("astrologers");
            String privateChatPrice = "";
            try {
                JSONObject settingsResponse = api.get("/private-chat/settings");
                JSONObject settings = settingsResponse.optJSONObject("settings") != null
                        ? settingsResponse.optJSONObject("settings") : settingsResponse;
                privateChatPrice = settings.optString("price", "");
            } catch (Exception priceError) {
                android.util.Log.w("SMVNativeAstro", "Private Chat price is temporarily unavailable.");
            }
            final String displayedPrivateChatPrice = privateChatPrice;
            kit.ui(() -> {
                if (list == null || list.length() == 0) {
                    kit.note("No approved Astrologers are available.");
                    kit.say("");
                    return;
                }
                renderAstrologerBatch(list, 0, displayedPrivateChatPrice);
            });
        });
    }

    // Show the complete public profile and all consultation choices in each card.
    private void renderAstrologerBatch(JSONArray list, int start, String privateChatPrice) {
        int end = Math.min(start + 20, list.length());
        for (int i = start; i < end; i++) {
            JSONObject a = list.optJSONObject(i);
            if (a == null) continue;
            LinearLayout astrologerCard = kit.recordBox();
            JSONObject publicProfile = AstroNativeProfileView.singleBiography(a);
            removeProfileValues(publicProfile,
                    "id", "astrologerId", "publicId", "uid",
                    "rating", "averageRating", "reviewCount", "ratingCount", "reviewsCount",
                    "availabilityStatus", "onlineStatus", "status", "manualAvailabilityStatus", "activeSessionCount",
                    "startedSessionCount", "totalSessionCount",
                    "languages", "spokenLanguages", "language",
                    "profileDescription", "bio", "about", "description",
                    "liveCallEnabled", "liveChatEnabled", "callEnabled", "chatEnabled",
                    "callPricePerMinute", "pricePerMinute", "callRatePerMinute",
                    "chatPricePerMinute", "liveChatPricePerMinute", "chatRatePerMinute",
                    "chatPrice", "pricePerQuestion", "privateChatPrice");
            JsonView.fill(kit, astrologerCard, publicProfile);
            addStatusAndRatingRow(astrologerCard, a);
            addSessionCountRow(astrologerCard, a);
            addLanguagesRow(astrologerCard, a);
            addPriceBoxes(astrologerCard, a, privateChatPrice);
            addBioSection(astrologerCard, a);
            addConsultationActions(astrologerCard, a);
        }
        if (end < list.length()) {
            kit.buttonOnce("  Load more (" + (list.length() - end) + ")",
                    () -> renderAstrologerBatch(list, end, privateChatPrice));
        }
        kit.say("");
    }

    private void addConsultationActions(LinearLayout details, JSONObject a) {
        boolean online = "online".equalsIgnoreCase(a.optString("availabilityStatus", "offline"));
        boolean liveCallEnabled = online && a.optBoolean("liveCallEnabled", false);
        boolean liveChatEnabled = online && a.optBoolean("liveChatEnabled", false);
        if (liveCallEnabled || liveChatEnabled) {
            LinearLayout liveActions = compactActionRow(details);
            if (liveCallEnabled) addCompactActionButton(liveActions, "Live Call", () -> liveForm(a, "call"));
            if (liveChatEnabled) addCompactActionButton(liveActions, "Live Chat", () -> liveForm(a, "chat"));
        } else {
            String state = a.optString("availabilityStatus", "offline");
            kit.addParagraph(details, "Live Call / Live Chat: " +
                    ("busy".equalsIgnoreCase(state) ? "Busy" : "Offline"));
        }
        LinearLayout bookingActions = compactActionRow(details);
        addCompactActionButton(bookingActions, "Book Call / Chat", () -> bookForm(a));
        addCompactActionButton(bookingActions, "Private Chat", () -> privateForm(a));
        LinearLayout reviewActions = compactActionRow(details);
        addCompactActionButton(reviewActions, "Ratings & Reviews", () -> astrologerReviews(a));
    }

    /** Keep profile actions together instead of creating a tall stack of full-width boxes. */
    private LinearLayout compactActionRow(LinearLayout parent) {
        LinearLayout row = new LinearLayout(kit.activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(android.view.Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams rowParams = new LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT);
        rowParams.topMargin = dp(5);
        parent.addView(row, rowParams);
        return row;
    }

    private void addCompactActionButton(LinearLayout row, String label, Runnable action) {
        android.widget.Button button = new android.widget.Button(kit.activity);
        button.setText(label);
        NativeUi.styleButton(button);
        button.setTextSize(12f);
        button.setMinHeight(dp(40));
        button.setPadding(dp(5), dp(2), dp(5), dp(2));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        params.setMargins(dp(3), 0, dp(3), 0);
        row.addView(button, params);
        button.setOnClickListener(view -> action.run());
    }

    private int dp(float value) {
        return Math.round(value * kit.activity.getResources().getDisplayMetrics().density);
    }


    /** Remove generic fields that are rendered in dedicated, compact profile sections. */
    private static void removeProfileValues(JSONObject profile, String... keys) {
        if (profile == null || keys == null) return;
        for (String key : keys) profile.remove(key);
    }

    /** Shows status at the left and the real public rating at the right in the same row. */
    private void addStatusAndRatingRow(LinearLayout parent, JSONObject source) {
        String rawStatus = source.optString("availabilityStatus", source.optString("onlineStatus", "offline"));
        String status = "online".equalsIgnoreCase(rawStatus) ? "Online"
                : ("busy".equalsIgnoreCase(rawStatus) ? "Busy" : "Offline");
        LinearLayout row = new LinearLayout(kit.activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(android.view.Gravity.CENTER_VERTICAL);
        TextView statusBox = new TextView(kit.activity);
        statusBox.setText(status);
        statusBox.setTextSize(13f);
        statusBox.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        statusBox.setPadding(dp(13), dp(11), dp(13), dp(11));
        int statusFill, statusStroke, statusText;
        if ("online".equalsIgnoreCase(rawStatus)) {
            statusFill = android.graphics.Color.rgb(218, 242, 222);
            statusStroke = android.graphics.Color.rgb(67, 157, 83);
            statusText = android.graphics.Color.rgb(26, 112, 46);
        } else if ("busy".equalsIgnoreCase(rawStatus)) {
            statusFill = android.graphics.Color.rgb(255, 237, 210);
            statusStroke = android.graphics.Color.rgb(222, 139, 35);
            statusText = android.graphics.Color.rgb(158, 83, 0);
        } else {
            statusFill = android.graphics.Color.rgb(255, 225, 225);
            statusStroke = android.graphics.Color.rgb(202, 67, 67);
            statusText = android.graphics.Color.rgb(157, 30, 30);
        }
        statusBox.setTextColor(statusText);
        android.graphics.drawable.GradientDrawable statusBackground = new android.graphics.drawable.GradientDrawable();
        statusBackground.setColor(statusFill);
        statusBackground.setCornerRadius(dp(12));
        statusBackground.setStroke(dp(1), statusStroke);
        statusBox.setBackground(statusBackground);
        row.addView(statusBox, new LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT));

        double average = source.optDouble("rating", Double.NaN);
        if (!Double.isFinite(average) || average <= 0d) average = source.optDouble("averageRating", Double.NaN);
        int reviewCount = Math.max(0, source.optInt("reviewCount", source.optInt("ratingCount", 0)));
        String ratingText;
        if (Double.isFinite(average) && average > 0d) {
            average = Math.max(0d, Math.min(5d, average));
            ratingText = ratingStars(average);
            if (reviewCount > 0) ratingText += " (" + reviewCount + ")";
        } else {
            ratingText = ratingStars(0d);
        }
        TextView ratingBox = new TextView(kit.activity);
        ratingBox.setText(ratingText);
        ratingBox.setTextColor(NativeUi.ACCENT);
        ratingBox.setTextSize(13f);
        ratingBox.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        ratingBox.setGravity(android.view.Gravity.CENTER_VERTICAL | android.view.Gravity.END);
        LinearLayout.LayoutParams ratingParams = new LinearLayout.LayoutParams(
                0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        ratingParams.leftMargin = dp(8);
        row.addView(ratingBox, ratingParams);

        LinearLayout.LayoutParams rowParams = new LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT);
        rowParams.topMargin = dp(8);
        parent.addView(row, rowParams);
    }

    /** Keep the label and total completed/started count on one horizontal line. */
    private void addSessionCountRow(LinearLayout parent, JSONObject source) {
        int count = Math.max(0, source.optInt("totalSessionCount",
                source.optInt("startedSessionCount", 0)));
        TextView row = new TextView(kit.activity);
        row.setText("Start Session Count: " + count);
        row.setTextColor(NativeUi.INK);
        row.setTextSize(13f);
        row.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        row.setGravity(android.view.Gravity.CENTER_VERTICAL);
        row.setPadding(dp(2), dp(6), dp(2), dp(6));
        parent.addView(row, new LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT));
    }

    /** Convert language arrays or delimited strings into the actual language names. */
    private static String languagesText(JSONObject source) {
        if (source == null) return "";
        Object raw = source.opt("languages");
        if (raw == null || raw == JSONObject.NULL) raw = source.opt("spokenLanguages");
        if (raw == null || raw == JSONObject.NULL) raw = source.opt("language");
        StringBuilder result = new StringBuilder();
        if (raw instanceof JSONArray) {
            JSONArray values = (JSONArray) raw;
            for (int i = 0; i < values.length(); i++) {
                String value = values.optString(i, "").trim();
                if (!value.isEmpty() && !"null".equalsIgnoreCase(value)) {
                    if (result.length() > 0) result.append(", ");
                    result.append(value);
                }
            }
        } else if (raw != null && raw != JSONObject.NULL) {
            String value = String.valueOf(raw).trim();
            if (value.startsWith("[") && value.endsWith("]")) {
                try {
                    JSONArray values = new JSONArray(value);
                    for (int i = 0; i < values.length(); i++) {
                        String item = values.optString(i, "").trim();
                        if (!item.isEmpty() && !"null".equalsIgnoreCase(item)) {
                            if (result.length() > 0) result.append(", ");
                            result.append(item);
                        }
                    }
                } catch (Exception ignored) { }
            }
            if (result.length() == 0 && !value.isEmpty()) {
                String[] values = value.split("[,;|]");
                for (String item : values) {
                    String language = item.trim();
                    if (!language.isEmpty() && !"null".equalsIgnoreCase(language)) {
                        if (result.length() > 0) result.append(", ");
                        result.append(language);
                    }
                }
            }
        }
        return result.toString();
    }

    private void addLanguagesRow(LinearLayout parent, JSONObject source) {
        String languages = languagesText(source);
        kit.addRow(parent, "Languages", languages.isEmpty() ? "Not specified" : languages, null);
    }

    /** Bio is plain text, not JsonView's quoted paragraph with its left accent bar. */
    private void addBioSection(LinearLayout parent, JSONObject source) {
        if (source == null) return;
        String bio = source.optString("profileDescription",
                source.optString("bio", source.optString("about", source.optString("description", "")))).trim();
        if (bio.isEmpty() || "null".equalsIgnoreCase(bio)) return;
        TextView heading = new TextView(kit.activity);
        NativeUi.styleLabel(heading);
        heading.setText("Bio");
        parent.addView(heading, new LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT));
        TextView body = new TextView(kit.activity);
        body.setText(bio);
        body.setTextColor(NativeUi.INK);
        body.setTextSize(14f);
        body.setLineSpacing(dp(2), 1.05f);
        body.setPadding(0, dp(3), 0, dp(3));
        parent.addView(body, new LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT));
    }

    /** Three equal-width prices, kept together in one horizontal row. */
    private void addPriceBoxes(LinearLayout parent, JSONObject source, String privateChatPriceValue) {
        String callPrice = firstPrice(source,
                new String[]{"callPricePerMinute", "pricePerMinute", "callRatePerMinute"}, "/min");
        String chatPrice = firstPrice(source,
                new String[]{"chatPricePerMinute", "liveChatPricePerMinute", "chatRatePerMinute"}, "/min");
        JSONObject privatePrice = new JSONObject();
        try { privatePrice.put("privateChatPrice", privateChatPriceValue); } catch (Exception ignored) { }
        String privateChatPrice = firstPrice(privatePrice, new String[]{"privateChatPrice"}, "");

        LinearLayout row = new LinearLayout(kit.activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(android.view.Gravity.CENTER_VERTICAL);
        addPriceBox(row, "Call Price", callPrice);
        addPriceBox(row, "Chat Price", chatPrice);
        addPriceBox(row, "Private Chat Price", privateChatPrice);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(9);
        parent.addView(row, params);
    }

    private void addPriceBox(LinearLayout row, String label, String value) {
        LinearLayout box = new LinearLayout(kit.activity);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(android.view.Gravity.CENTER);
        box.setPadding(dp(4), dp(9), dp(4), dp(9));
        box.setMinimumHeight(dp(66));
        box.setBackground(NativeUi.inputBackground(kit.activity));
        TextView title = new TextView(kit.activity);
        title.setText(label);
        title.setTextColor(NativeUi.MUTED);
        title.setTextSize(10f);
        title.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        title.setGravity(android.view.Gravity.CENTER);
        title.setMaxLines(2);
        box.addView(title, new LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT));
        TextView amount = new TextView(kit.activity);
        amount.setText(value);
        amount.setTextColor(NativeUi.INK);
        amount.setTextSize(14f);
        amount.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        amount.setGravity(android.view.Gravity.CENTER);
        LinearLayout.LayoutParams amountParams = new LinearLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.WRAP_CONTENT);
        amountParams.topMargin = dp(3);
        box.addView(amount, amountParams);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                0, android.view.ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        params.setMargins(dp(2), 0, dp(2), 0);
        row.addView(box, params);
    }

    private static String firstPrice(JSONObject source, String[] keys, String suffix) {
        if (source != null) for (String key : keys) {
            Object raw = source.opt(key);
            if (raw == null || raw == JSONObject.NULL) continue;
            String normalized = String.valueOf(raw).replace(",", "").replace("₹", "").trim();
            try {
                double amount = Double.parseDouble(normalized);
                if (!Double.isFinite(amount) || amount <= 0d) continue;
                String display = Math.abs(amount - Math.rint(amount)) < 0.005d
                        ? String.format(Locale.US, "%.0f", amount)
                        : String.format(Locale.US, "%.2f", amount).replaceAll("0+$", "").replaceAll("\\.$", "");
                return "₹" + display + suffix;
            } catch (Exception ignored) { }
        }
        return "Not set";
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
        kit.heading("Ratings & Reviews");
        kit.button("Back", this::astrologers);
        if (astrologerId.isEmpty()) {
            kit.note("Astrologer profile ID is missing.");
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
            final double average = rated > 0 ? total / rated
                    : astrologer.optDouble("rating", astrologer.optDouble("averageRating", 0d));
            final int count = rated > 0 ? rated
                    : Math.max(0, response.optInt("reviewCount",
                            astrologer.optInt("reviewCount", astrologer.optInt("ratingCount", 0))));
            kit.ui(() -> {
                kit.heading("Overall Rating");
                LinearLayout overallRating = kit.recordBox();
                if (average > 0d) {
                    kit.addStars(overallRating, String.format(Locale.US, "%.1f", average), String.valueOf(count));
                } else {
                    kit.addStars(overallRating, "0.0", String.valueOf(count));
                }
                if (reviews == null || reviews.length() == 0) {
                    if (average > 0d || count > 0) {
                        kit.note("Historical approved rating is included above. Individual review details are not available.");
                    } else {
                        kit.note("No approved reviews yet.");
                    }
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
            LinearLayout reviewBox = kit.recordBox();
            kit.addStars(reviewBox, String.format(Locale.US, "%.1f", review.optDouble("rating", 0d)), "");
            kit.addParagraph(reviewBox, message.isEmpty() ? "Rating only" : message);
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
        EditText field = kit.field(label, "HH:MM", false);
        field.setFocusable(false);
        field.setClickable(true);
        if (initialTime != null && !initialTime.isEmpty()) {
            field.setText(initialTime.length() > 5 ? initialTime.substring(0, 5) : initialTime);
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
                    field.setText(String.format(Locale.US, "%02d:%02d", h, m)),
                    hour, minute, true).show();
        });
        return field;
    }

    private String backendDate(EditText field) throws Exception {
        String value = Kit.text(field).trim();
        String iso;
        if (value.matches("\\d{2}/\\d{2}/\\d{4}")) {
            iso = value.substring(6, 10) + "-" + value.substring(3, 5) + "-" + value.substring(0, 2);
        } else if (value.matches("\\d{4}-\\d{2}-\\d{2}")) {
            iso = value;
        } else {
            throw new Exception("Enter a valid date in DD/MM/YYYY format.");
        }
        SimpleDateFormat parser = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        parser.setLenient(false);
        parser.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
        ParsePosition position = new ParsePosition(0);
        Date parsed = parser.parse(iso, position);
        if (parsed == null || position.getIndex() != iso.length()) {
            throw new Exception("Enter a valid calendar date in DD/MM/YYYY format.");
        }
        return iso;
    }

    private String backendTime(EditText field) throws Exception {
        String value = Kit.text(field).trim();
        if (value.matches("(?:[01]\\d|2[0-3]):[0-5]\\d")) return value;
        if (value.matches("(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d")) {
            // Older saved values may include seconds; new Native inputs use HH:mm only.
            return value.substring(0, 5);
        }
        throw new Exception("Enter a valid 24-hour time in HH:MM format.");
    }

    private void validateBirthDateNotFuture(String isoDate) throws Exception {
        SimpleDateFormat dayFormat = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        dayFormat.setLenient(false);
        dayFormat.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
        String today = dayFormat.format(new Date());
        if (isoDate.compareTo(today) > 0) {
            throw new Exception("Date of Birth cannot be in the future.");
        }
    }

    private EditText[] birthFields(String nameDefault) {
        EditText name = kit.field("Customer name", "Your name", false);
        name.setText(nameDefault);
        EditText date = datePickerField("Date of birth", "");
        EditText time = timePickerField("Time of birth (24-hour)", "");
        EditText place = onlineLocationField("Place of birth");
        return new EditText[]{name, date, time, place};
    }

    /**
     * Shared online search field used by every Native ASTRO Customer birth-details form.
     * Results are rendered as an explicit list below the field (not only an Android popup),
     * and manual place names remain valid when the provider is unavailable or has no match.
     */
    private EditText onlineLocationField(String label) {
        TextView caption = new TextView(kit.activity);
        NativeUi.styleLabel(caption);
        caption.setText(label);
        kit.page.addView(caption, kit.params());

        AutoCompleteTextView place = new AutoCompleteTextView(kit.activity);
        NativeUi.styleField(place);
        place.setSingleLine(true);
        place.setThreshold(2);
        place.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        place.setHint("Type city, town or village (online search or manual entry)");
        place.setTag(Boolean.FALSE);
        LinearLayout.LayoutParams placeParams = kit.params();
        placeParams.bottomMargin = dp(4);
        kit.page.addView(place, placeParams);

        ArrayAdapter<String> adapter = new ArrayAdapter<>(kit.activity,
                android.R.layout.simple_dropdown_item_1line, new java.util.ArrayList<>());
        place.setAdapter(adapter);
        place.setDropDownHeight(dp(220));
        TextView searchStatus = kit.note("Type at least 2 letters to search online. Manual entry is also accepted.");
        LinearLayout suggestionsList = new LinearLayout(kit.activity);
        suggestionsList.setOrientation(LinearLayout.VERTICAL);
        kit.page.addView(suggestionsList, kit.params());

        Handler handler = new Handler(Looper.getMainLooper());
        Runnable[] pendingSearch = new Runnable[1];
        int[] requestGeneration = {0};
        boolean[] applyingSelection = {false};

        java.util.function.Consumer<String> choosePlace = selected -> {
            String value = selected == null ? "" : selected.trim();
            if (value.length() < 2) return;
            requestGeneration[0]++;
            if (pendingSearch[0] != null) handler.removeCallbacks(pendingSearch[0]);
            applyingSelection[0] = true;
            place.setText(value);
            place.setSelection(place.getText().length());
            applyingSelection[0] = false;
            place.setTag(Boolean.TRUE);
            suggestionsList.removeAllViews();
            searchStatus.setText("Selected online place: " + value);
            place.dismissDropDown();
        };

        place.setOnItemClickListener((parent, view, position, id) -> {
            String selected = adapter.getItem(position);
            choosePlace.accept(selected);
        });

        place.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence value, int start, int count, int after) { }

            @Override public void onTextChanged(CharSequence value, int start, int before, int count) {
                if (applyingSelection[0]) return;
                place.setTag(Boolean.FALSE);
                int generation = ++requestGeneration[0];
                if (pendingSearch[0] != null) handler.removeCallbacks(pendingSearch[0]);
                adapter.clear();
                suggestionsList.removeAllViews();
                String query = value == null ? "" : value.toString().trim();
                if (query.length() < 2) {
                    searchStatus.setText("Type at least 2 letters to search online. Manual entry is also accepted.");
                    place.dismissDropDown();
                    return;
                }
                searchStatus.setText("Searching online places...");
                pendingSearch[0] = () -> kit.quiet(() -> {
                    try {
                        JSONObject response = api.getPublic("/api/locations/search?q="
                                + Uri.encode(query) + "&limit=8&lang=en");
                        if (!response.optBoolean("ok", true)) {
                            throw new Exception(response.optString("error", "Online location provider is unavailable."));
                        }
                        JSONArray rows = response.optJSONArray("rows");
                        java.util.ArrayList<String> suggestions = new java.util.ArrayList<>();
                        if (rows != null) {
                            for (int i = 0; i < rows.length(); i++) {
                                JSONObject row = rows.optJSONObject(i);
                                if (row == null) continue;
                                String valueText = row.optString("place", row.optString("name", "")).trim();
                                if (!valueText.isEmpty() && !suggestions.contains(valueText)) suggestions.add(valueText);
                            }
                        }
                        kit.ui(() -> {
                            if (generation != requestGeneration[0]
                                    || !query.equals(Kit.text(place).trim())) return;
                            adapter.clear();
                            adapter.addAll(suggestions);
                            adapter.notifyDataSetChanged();
                            suggestionsList.removeAllViews();
                            if (suggestions.isEmpty()) {
                                searchStatus.setText("No online match found. You may continue with manual entry.");
                                place.dismissDropDown();
                                return;
                            }
                            searchStatus.setText("Choose an online place below, or keep your own manual entry.");
                            for (String suggestion : suggestions) {
                                TextView option = new TextView(kit.activity);
                                option.setText(suggestion);
                                option.setTextColor(NativeUi.INK);
                                option.setTextSize(14f);
                                option.setPadding(dp(12), dp(11), dp(12), dp(11));
                                option.setBackground(NativeUi.inputBackground(kit.activity));
                                option.setClickable(true);
                                option.setFocusable(true);
                                LinearLayout.LayoutParams optionParams = kit.params();
                                optionParams.topMargin = dp(3);
                                suggestionsList.addView(option, optionParams);
                                option.setOnClickListener(v -> choosePlace.accept(suggestion));
                            }
                        });
                    } catch (Exception error) {
                        kit.ui(() -> {
                            if (generation != requestGeneration[0]
                                    || !query.equals(Kit.text(place).trim())) return;
                            adapter.clear();
                            suggestionsList.removeAllViews();
                            String detail = String.valueOf(error.getMessage() == null ? "" : error.getMessage()).trim();
                            if (detail.length() > 180) detail = detail.substring(0, 180);
                            searchStatus.setText("Online search unavailable"
                                    + (detail.isEmpty() ? "." : ": " + detail)
                                    + " Manual entry is accepted.");
                            place.dismissDropDown();
                        });
                    }
                });
                handler.postDelayed(pendingSearch[0], 350L);
            }

            @Override public void afterTextChanged(Editable value) { }
        });
        return place;
    }

    private JSONObject birthJson(EditText[] f, Spinner gender) throws Exception {
        String birthDate = backendDate(f[1]);
        String birthTime = backendTime(f[2]);
        validateBirthDateNotFuture(birthDate);
        String birthPlace = Kit.text(f[3]).trim();
        if (birthPlace.length() < 2 || birthPlace.length() > 200) {
            throw new Exception("Enter a valid Place of Birth (2–200 characters). Online suggestions or manual entry are accepted.");
        }
        return new JSONObject().put("birthDate", birthDate).put("birthTime", birthTime)
            .put("birthPlace", birthPlace).put("birthGender", Kit.selected(gender));
    }

    private void liveForm(JSONObject a, String mode) {
        double rate = a.optDouble(mode.equals("call") ? "callPricePerMinute" : "chatPricePerMinute", 0);
        kit.begin("Live " + (mode.equals("call") ? "Call" : "Chat") + " with " + a.optString("name"));
        kit.heading("Live " + (mode.equals("call") ? "Call" : "Chat") + " • " + a.optString("name"));
        kit.note("Rate: ₹" + rate + " per minute. The estimated session amount is reserved from your wallet.");
        EditText[] f = birthFields("");
        Spinner gender = kit.choice("Gender ", "Male", "Female", "Other");
        EditText minutes = kit.numberField("Minutes ", "5");
        minutes.setText("5");
        kit.button("Start " + mode.toUpperCase() + " Request", () -> {
            int m = (int) Kit.number(minutes);
            if (m < 1 || Kit.text(f[0]).isEmpty()) { kit.say("Enter your name and a valid session duration."); return; }
            kit.task("Submitting request. Estimated reserve: " + Kit.rupees(Math.round(rate * 100) * m), () -> {
                JSONObject r = api.post("/live/requests", new JSONObject().put("astrologerId", a.optString("id")).put("mode", mode)
                    .put("minutes", m).put("requestId", UUID.randomUUID().toString()).put("customerName", Kit.text(f[0]))
                    .put("birthDetails", birthJson(f, gender)), 90000);
                JSONObject session = r.optJSONObject("session");
                if ("session".equals(r.optString("kind")) && session != null) kit.ui(() -> openRoom(session));
                else kit.ui(() -> { bookings(); kit.say("The astrologer is busy. Your Live booking request has been sent."); });
            });
        });
        kit.button("Back", this::astrologers);
    }

    // ------------------------------------------------------------------ scheduled booking
    private void bookForm(JSONObject a) {
        kit.begin("Book a Call or Chat with " + a.optString("name"));
        kit.heading("Book a Call or Chat");
        Spinner type = kit.choice("Consultation type", "Call Consultation", "Chat Consultation");
        EditText date = datePickerField("Preferred date", "");
        EditText time = timePickerField("Preferred time (24-hour)", "");
        EditText minutes = kit.numberField("Minutes ", "5");
        minutes.setText("5");
        EditText mobile = kit.field("Mobile ", "+91", false);
        EditText[] f = birthFields("");
        Spinner gender = kit.choice("Gender ", "Male", "Female", "Other");
        EditText question = kit.multiline("Question notes", "What would you like to ask?");
        kit.button("Book", () -> kit.task("Submitting booking...", () -> {
            JSONObject b = birthJson(f, gender);
            JSONObject body = new JSONObject().put("name", Kit.text(f[0])).put("mobile", Kit.text(mobile)).put("type", Kit.selected(type))
                .put("preferredDate", backendDate(date)).put("preferredTime", backendTime(time)).put("astrologerId", a.optString("id"))
                .put("scheduledMinutes", (int) Kit.number(minutes)).put("question", Kit.text(question)).put("notes", Kit.text(question))
                .put("birthDate", b.optString("birthDate")).put("birthTime", b.optString("birthTime"))
                .put("birthPlace", b.optString("birthPlace")).put("birthGender", b.optString("birthGender"));
            JSONObject r = api.post("/appointment-booking", body, 60000);
            kit.ui(() -> { bookings(); kit.say("Booking created. ID: " + r.optString("bookingId") + ". The Astrologer will review your request."); });
        }));
        kit.button("Back", this::astrologers);
    }

    private void bookings() {
        kit.begin("Live & Booked Call / Chat");
        kit.heading("Live Bookings");
        kit.button("Back", this::show);
        kit.task("Loading bookings...", () -> {
            JSONArray live = api.get("/live/bookings/mine").optJSONArray("bookings");
            JSONArray scheduled = null;
            try { scheduled = api.get("/customer/appointments").optJSONArray("appointments"); } catch (Exception ignored) { }
            JSONArray sched = scheduled;
            kit.ui(() -> {
                if (live == null || live.length() == 0) kit.note("No Live bookings found.");
                else renderLiveBookingBatch(live, 0);
                kit.heading("Scheduled Appointments");
                JsonView.records(kit, sched, "No scheduled appointments found.", 20);
                kit.say("");
            });
        });
    }

    private void renderLiveBookingBatch(JSONArray bookings, int start) {
        int end = Math.min(start + 20, bookings.length());
        for (int i = start; i < end; i++) {
            JSONObject booking = bookings.optJSONObject(i);
            if (booking == null) continue;
            LinearLayout box = JsonView.card(kit, booking);
            if ("pending".equalsIgnoreCase(booking.optString("status")))
                kit.boxButton(box, "Cancel Booking", Kit.TONE_BAD, () -> kit.task("Cancelling...", () -> {
                    api.post("/live/bookings/" + android.net.Uri.encode(booking.optString("id")) + "/cancel", new JSONObject());
                    kit.ui(this::bookings);
                }));
        }
        if (end < bookings.length()) kit.buttonOnce(" Live Bookings Load more (" + (bookings.length() - end) + ")", () -> renderLiveBookingBatch(bookings, end));
    }

    private void sessions() {
        kit.begin("My Live Sessions");
        kit.heading("My Live Sessions");
        kit.button("Back", this::show);
        kit.task("Sessions …", () -> {
            JSONArray list = api.get("/live/sessions").optJSONArray("sessions");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("No sessions found.");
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
        kit.heading("Customer Profile");
        kit.button("Back", this::show);
        kit.task("Loading account profile...", () -> {
            JSONObject lookup = api.firebaseCall("lookup", new JSONObject().put("idToken", api.token()));
            JSONArray users = lookup.optJSONArray("users");
            JSONObject user = users != null && users.length() > 0 ? users.optJSONObject(0) : null;
            kit.ui(() -> {
                if (user == null) { kit.note("Profile is not available."); kit.say(""); return; }
                JsonView.card(kit, user);
                kit.note("Mobile number: Private");
                kit.say("");
            });
        });
    }

    // ------------------------------------------------------------------ Session receipt history
    private void receipts() {
        kit.begin("Session Receipts");
        kit.heading("My Live Session Receipts");
        kit.button("Refresh", this::receipts);
        kit.button("Back", this::show);
        kit.task("Session history …", () -> {
            JSONArray list = api.get("/live/sessions").optJSONArray("sessions");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("No session history found.");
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
        kit.heading("Session Receipt");
        kit.button("Back", this::receipts);
        kit.task("Receipt  …", () -> {
            JSONObject result = api.get("/live/sessions/" + android.net.Uri.encode(sessionId));
            JSONObject s = result.optJSONObject("session");
            if (s == null) s = fallback;
            JSONObject receipt = s;
            kit.ui(() -> {
                kit.heading("Receipt Details");
                JsonView.card(kit, receipt);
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
        kit.button("Pay & Submit", () -> {
            String customerName = Kit.text(f[0]).trim();
            if (customerName.length() < 2 || customerName.length() > 120) {
                kit.say("Enter your Customer name (2–120 characters).");
                return;
            }
            String questionText = Kit.text(question).trim();
            if (questionText.isEmpty() || questionText.length() > 10000) {
                kit.say("Enter your question (up to 10,000 characters).");
                return;
            }
            String astrologerId = a.optString("id", "").trim();
            if (astrologerId.isEmpty()) astrologerId = a.optString("astrologerId", "").trim();
            if (astrologerId.isEmpty()) astrologerId = a.optString("uid", "").trim();
            if (astrologerId.isEmpty()) astrologerId = a.optString("publicId", "").trim();
            if (astrologerId.isEmpty()) {
                kit.say("The selected Astrologer ID is unavailable. Return to the Astrologer List and select the Astrologer again.");
                return;
            }
            String genderValue = normalizePrivateChatGender(Kit.selected(gender));
            if (genderValue.isEmpty()) {
                kit.say("Select your Gender before continuing.");
                return;
            }
            final JSONObject birth;
            try {
                birth = birthJson(f, gender);
                // Keep the canonical gender explicitly in the nested and flat request fields.
                birth.put("birthGender", genderValue);
                birth.put("gender", genderValue);
            } catch (Exception validationError) {
                String message = validationError.getMessage();
                kit.say(message == null || message.trim().isEmpty()
                        ? "Check your Date, Time and Place of Birth and try again." : message);
                return;
            }
            String requestId = UUID.randomUUID().toString().replace("-", "");
            try {
                String birthDate = birth.getString("birthDate");
                String birthTime = birth.getString("birthTime");
                String birthPlace = birth.getString("birthPlace");
                // Send both the canonical nested contract and flat aliases. This keeps
                // the Native APK compatible with both current and older Worker handlers.
                JSONObject payload = new JSONObject()
                    .put("astrologerId", astrologerId)
                    .put("selectedAstrologerId", astrologerId)
                    .put("customerName", customerName)
                    .put("birthDetails", birth)
                    .put("birthDate", birthDate)
                    .put("birthTime", birthTime)
                    .put("birthPlace", birthPlace)
                    .put("birthGender", genderValue)
                    .put("gender", genderValue)
                    .put("question", questionText)
                    .put("questionText", questionText)
                    .put("requestId", requestId)
                    .put("clientRequestId", requestId);
                kit.task("Order …", () -> {
                    JSONObject order = api.post("/private-chat/create-order", payload, 90000);
                    startPrivatePayment(order);
                });
            } catch (Exception payloadError) {
                kit.say("Unable to prepare the Private Chat details. Please review the entered information and try again.");
            }
        });
        kit.button("Back", this::astrologers);
        kit.quiet(() -> {
            JSONObject s = api.get("/private-chat/settings");
            JSONObject inner = s.optJSONObject("settings") != null ? s.optJSONObject("settings") : s;
            kit.ui(() -> priceNote.setText("Private Chat price: ₹" + inner.optString("price", "-") + "\nMinimum answer length: " + inner.optString("minimumAnswerWords", "-") + " words."));
        });
    }

    private static String normalizePrivateChatGender(String raw) {
        String value = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        if ("male".equals(value) || "m".equals(value)) return "Male";
        if ("female".equals(value) || "f".equals(value)) return "Female";
        if ("other".equals(value) || "others".equals(value)) return "Other";
        return "";
    }

    private void startPrivatePayment(JSONObject order) throws Exception {
        String questionId = order.optString("questionId");
        if (questionId.isEmpty() || order.optString("orderId").isEmpty() || order.optString("keyId").isEmpty())
            throw new Exception("Unable to start the payment. Please try again.");
        JSONObject options = new JSONObject().put("key", order.getString("keyId")).put("amount", order.optLong("amount"))
            .put("currency", order.optString("currency", "INR")).put("name", "SMV ASTRO").put("description", "Private Chat question")
            .put("order_id", order.getString("orderId")).put("prefill", new JSONObject().put("email", api.email()));
        kit.ui(() -> host.openCheckout(options, new Host.PaymentCallback() {
            @Override public void onSuccess(String paymentId, String orderId, String signature) {
                kit.task("Payment …", () -> {
                    api.post("/private-chat/verify-payment", new JSONObject().put("questionId", questionId).put("razorpay_order_id", orderId)
                        .put("razorpay_payment_id", paymentId).put("razorpay_signature", signature), 90000);
                    kit.ui(() -> { privateQuestions(); kit.say("Payment verified. Your question has been submitted."); });
                });
            }
            @Override public void onFailure(String message) { kit.say("Payment was not completed. Your question remains pending. Retry it from the Questions section."); privateQuestions(); }
        }));
    }

    private void privateQuestions() {
        kit.begin("Private Chat Questions");
        kit.heading("Private Chat Questions");
        kit.button("Back", this::show);
        kit.task("Questions …", () -> {
            JSONArray list = api.get("/customer/private-chat/questions").optJSONArray("questions");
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
            String status = question.optString("status");
            String answer = question.optString("answer", question.optString("astrologerAnswer"));
            LinearLayout box = JsonView.card(kit, question);
            if (status.toLowerCase(Locale.ROOT).contains("payment") && status.toLowerCase(Locale.ROOT).contains("pending"))
                kit.boxButton(box, "Retry Payment", Kit.TONE_WARN, () -> kit.task("Creating payment order...", () -> {
                    JSONObject order = api.post("/private-chat/retry-payment", new JSONObject().put("questionId", question.optString("questionId", question.optString("id"))), 90000);
                    startPrivatePayment(order);
                }));
        }
        if (end < questions.length()) kit.buttonOnce("  Load more (" + (questions.length() - end) + ")", () -> renderPrivateQuestionBatch(questions, end));
    }
}
