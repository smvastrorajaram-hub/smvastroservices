package in.smvastroservices.live;

import android.widget.EditText;
import android.widget.Spinner;
import org.json.JSONArray;
import org.json.JSONObject;

/** Admin dashboard online functions, shared by SMV ADMIN and SMV ASTRO. Drawn with the host app's own NativeUi. */
public final class AdminDashboard {
    private final Host host;
    private final Kit kit;
    private final SmvApi api;

    public AdminDashboard(Host host) { this.host = host; this.kit = host.kit(); this.api = host.api(); }

    public void leave() { }

    public void show() {
        kit.begin("Admin Dashboard • நிர்வாகம்");
        kit.heading("வணக்கம் • Admin Dashboard");
        kit.note("Server-side Admin authorization சரிபார்க்கப்பட்டது.");
        kit.heading("01 · Overview & Astrologers");
        kit.card("Admin Overview / மொத்த நிலை", "Customers, astrologers, applications", () -> data("Admin Overview", "/admin-data"));
        kit.card("Astrologer Applications / விண்ணப்பங்கள்", "அங்கீகரிக்க / நிராகரிக்க", this::applications);
        kit.card("Astrologer Pricing / கட்டணம்", "ஜோதிடர் வாரியாக Call/Chat ₹ per minute", this::pricing);
        kit.heading("02 · Appointments & Questions");
        kit.card("Appointments / முன்பதிவுகள்", "Customer & astrologer appointments", () -> data("Appointments", "/admin/appointments"));
        kit.card("Private Chat Questions", "Private Chat workflow & refunds", () -> data("Private Chat Questions", "/admin/private-chat/questions"));
        kit.heading("03 · Offers, Commission & Settings");
        kit.card("Wallet Recharge Offers / சலுகைகள்", "Bonus Credit offers: உருவாக்க, ON/OFF", this::offers);
        kit.card("Live / Booking Commission / கமிஷன்", "Astrologer % + Admin % = 100", this::commission);
        kit.card("Private Chat Settings", "Price, commission, minimum words, approval", this::privateChatSettings);
        kit.card("Settings & Pricing (read)", "Current platform settings", () -> data("Settings", "/admin/settings-data"));
        kit.heading("04 · Payments & Payouts");
        kit.card("Withdrawals / பணம் வழங்குதல்", "Process, reject, mark paid", this::withdrawals);
        kit.card("Wallet Transaction Audit", "Credits, debits, reserves", () -> data("Wallet Transactions", "/admin/wallet/transactions"));
        kit.heading("05 · Reviews, Content & Releases");
        kit.card("Customer Reviews", "Review moderation data", () -> data("Customer Reviews", "/admin/reviews-data"));
        kit.card("Website Content & Media", "Blogs and downloadable media", () -> data("Content", "/admin/content"));
        kit.card("Android App Releases", "Current APK versions", () -> data("Android App", "/admin/android-app"));
        kit.button("Refresh Dashboard / புதுப்பிக்க", this::show);
        kit.button("Logout / வெளியேறு", () -> host.logout("நீங்கள் பாதுகாப்பாக வெளியேறிவிட்டீர்கள்."));
    }

    private void data(String title, String path) {
        kit.begin(title);
        kit.heading(title);
        kit.button("Back / திரும்பு", this::show);
        kit.task(title + " ஏற்றப்படுகிறது…", () -> {
            JSONObject d = api.get(path);
            kit.ui(() -> { JsonView.object(kit, d, 0); kit.say(""); });
        });
    }

    // ------------------------------------------------------------------ astrologer approval
    private void applications() {
        kit.begin("Astrologer Applications");
        kit.heading("Astrologer Applications / விண்ணப்பங்கள்");
        kit.button("Back / திரும்பு", this::show);
        kit.task("Astrologers ஏற்றப்படுகிறது…", () -> {
            JSONObject d = api.get("/admin/astrologers-data");
            JSONArray list = d.optJSONArray("astrologers");
            if (list == null) list = d.optJSONArray("applications");
            JSONArray rows = list;
            kit.ui(() -> {
                if (rows == null || rows.length() == 0) { kit.note("Astrologer பதிவுகள் எதுவும் இல்லை."); kit.say(""); return; }
                EditText reason = kit.field("Rejection reason (நிராகரிக்க மட்டும்)", "காரணம்", false);
                for (int i = 0; i < rows.length(); i++) {
                    JSONObject a = rows.optJSONObject(i);
                    if (a == null) continue;
                    String id = a.optString("id", a.optString("astrologerId"));
                    kit.note(a.optString("name") + " • " + a.optString("status") + "\nID: " + id + "\n" + a.optString("specialization", a.optString("expertise")) + " • " + a.optString("experience") + " yrs");
                    if (!"approved".equalsIgnoreCase(a.optString("status")))
                        kit.button("Approve / அங்கீகரி", () -> review(id, true, ""));
                    kit.button("Reject / நிராகரி", () -> {
                        if (Kit.text(reason).isEmpty()) { kit.say("நிராகரிப்பு காரணத்தை உள்ளிடவும்."); return; }
                        review(id, false, Kit.text(reason));
                    });
                }
                kit.say("");
            });
        });
    }

    private void review(String id, boolean approve, String reason) {
        kit.task(approve ? "Approving…" : "Rejecting…", () -> {
            JSONObject body = new JSONObject().put("astrologerId", id);
            if (!approve) body.put("reason", reason);
            api.post(approve ? "/admin/approve-astrologer" : "/admin/reject-astrologer", body);
            kit.ui(this::applications);
        });
    }

    private void pricing() {
        kit.begin("Astrologer Pricing");
        kit.heading("Astrologer Pricing / கட்டணம்");
        EditText id = kit.field("Astrologer ID", "Applications பட்டியலில் உள்ள ID", false);
        EditText call = kit.numberField("Live Call ₹/min (காலியாக விட்டால் மாற்றம் இல்லை)", "15");
        EditText chat = kit.numberField("Live Chat ₹/min", "8");
        kit.button("SAVE / சேமி", () -> kit.task("சேமிக்கப்படுகிறது…", () -> {
            JSONObject body = new JSONObject().put("astrologerId", Kit.text(id));
            if (!Kit.text(call).isEmpty()) body.put("callPricePerMinute", Kit.number(call));
            if (!Kit.text(chat).isEmpty()) body.put("chatPricePerMinute", Kit.number(chat));
            api.post("/admin/astrologer-pricing", body);
            kit.ui(() -> kit.say("கட்டணம் சேமிக்கப்பட்டது."));
        }));
        kit.button("Back / திரும்பு", this::show);
    }

    // ------------------------------------------------------------------ offers
    private void offers() {
        kit.begin("Wallet Recharge Offers");
        kit.heading("Wallet Recharge Offers / சலுகைகள்");
        kit.note("Offer ON ஆகி Start/End நேரத்திற்குள் இருந்தால் Home பக்கத்தில் தெரியும். Bonus Credit promotional; பணமாக மாற்ற முடியாது.");
        kit.button("Back / திரும்பு", this::show);
        kit.button("+ New Offer / புதிய சலுகை", () -> offerForm(null));
        kit.task("Offers ஏற்றப்படுகிறது…", () -> {
            JSONArray list = api.get("/admin/offers").optJSONArray("offers");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("Offer எதுவும் இல்லை.");
                else for (int i = 0; i < list.length(); i++) {
                    JSONObject o = list.optJSONObject(i);
                    if (o == null) continue;
                    kit.card(o.optString("name") + " • " + (o.optBoolean("enabled") ? "ON" : "OFF"),
                        "Min recharge " + Kit.rupees(o.optLong("minimumRechargeAmountPaise")) + " • Bonus " + Kit.rupees(o.optLong("bonusCreditAmountPaise"))
                            + "\nPer customer " + o.optInt("perCustomerLimit") + " • Total " + o.optInt("totalUsageLimit"), () -> offerForm(o));
                }
                kit.say("");
            });
        });
    }

    private void offerForm(JSONObject o) {
        kit.begin(o == null ? "New Offer" : "Edit Offer");
        kit.heading(o == null ? "New Offer / புதிய சலுகை" : "Edit Offer / சலுகை திருத்து");
        EditText name = kit.field("Offer name", "Diwali Bonus Credit", false);
        EditText min = kit.numberField("Minimum recharge (₹)", "0");
        EditText bonus = kit.numberField("Bonus Credit (₹)", "10");
        EditText per = kit.numberField("Max redemptions per customer (0 = unlimited)", "1");
        EditText total = kit.numberField("Total redemptions (0 = unlimited)", "0");
        EditText priority = kit.numberField("Priority (higher wins)", "0");
        EditText start = kit.field("Start (ISO, e.g. 2026-11-01T00:00:00+05:30) — optional", "", false);
        EditText end = kit.field("End (ISO) — optional", "", false);
        Spinner enabled = kit.choice("Status", "OFF — Do not award", "ON — Award");
        if (o != null) {
            name.setText(o.optString("name"));
            min.setText(String.valueOf(o.optLong("minimumRechargeAmountPaise") / 100d));
            bonus.setText(String.format(java.util.Locale.US, "%.2f", o.optLong("bonusCreditAmountPaise") / 100d));
            per.setText(String.valueOf(o.optInt("perCustomerLimit")));
            total.setText(String.valueOf(o.optInt("totalUsageLimit")));
            priority.setText(String.valueOf(o.optInt("priority")));
            if (!o.isNull("startAt")) start.setText(o.optString("startAt"));
            if (!o.isNull("endAt")) end.setText(o.optString("endAt"));
            enabled.setSelection(o.optBoolean("enabled") ? 1 : 0);
        }
        kit.button("SAVE OFFER / சேமி", () -> kit.task("சேமிக்கப்படுகிறது…", () -> {
            JSONObject body = new JSONObject().put("name", Kit.text(name)).put("bannerTheme", o == null ? "Auto" : o.optString("bannerTheme", "Auto"))
                .put("minimumRechargeAmount", Kit.number(min)).put("bonusCreditAmount", String.format(java.util.Locale.US, "%.2f", Kit.number(bonus)))
                .put("perCustomerLimit", (int) Kit.number(per)).put("totalUsageLimit", (int) Kit.number(total)).put("priority", (int) Kit.number(priority))
                .put("startAt", Kit.text(start).isEmpty() ? JSONObject.NULL : Kit.text(start))
                .put("endAt", Kit.text(end).isEmpty() ? JSONObject.NULL : Kit.text(end))
                .put("enabled", enabled.getSelectedItemPosition() == 1);
            if (o != null) body.put("id", o.optString("id"));
            JSONObject r = api.post("/admin/offers/save", body);
            if (!r.optBoolean("success", true)) throw new Exception(r.optString("error", "Offer சேமிக்கப்படவில்லை."));
            kit.ui(() -> { offers(); kit.say("Offer சேமிக்கப்பட்டது."); });
        }));
        if (o != null) kit.button("DELETE OFFER / நீக்கு", () -> kit.task("நீக்கப்படுகிறது…", () -> {
            api.post("/admin/offers/delete", new JSONObject().put("id", o.optString("id")));
            kit.ui(() -> { offers(); kit.say("Offer நீக்கப்பட்டது."); });
        }));
        kit.button("Back / திரும்பு", this::offers);
    }

    // ------------------------------------------------------------------ commission
    private void commission() {
        kit.begin("Live / Booking Commission");
        kit.heading("Live / Booking Commission / கமிஷன்");
        kit.note("Live Call, Live Chat மற்றும் ஏற்கப்பட்ட Live booking-க்கு பொருந்தும். இரண்டும் சேர்ந்து 100% ஆக இருக்க வேண்டும்.");
        EditText astro = kit.numberField("Astrologer %", "70");
        EditText admin = kit.numberField("Admin %", "30");
        kit.button("SAVE COMMISSION / சேமி", () -> kit.task("சேமிக்கப்படுகிறது…", () -> {
            double a = Kit.number(astro), d = Kit.number(admin);
            if (Math.abs(a + d - 100d) > 0.0001d) throw new Exception("Astrologer % + Admin % = 100 ஆக இருக்க வேண்டும்.");
            api.post("/admin/live/commission", new JSONObject().put("astroPercent", a).put("adminPercent", d));
            kit.ui(() -> kit.say("Commission சேமிக்கப்பட்டது."));
        }));
        kit.button("Back / திரும்பு", this::show);
        kit.quiet(() -> {
            JSONObject c = api.get("/admin/live/commission");
            JSONObject v = c.optJSONObject("commission") != null ? c.optJSONObject("commission") : c;
            kit.ui(() -> { astro.setText(v.optString("astroPercent")); admin.setText(v.optString("adminPercent")); });
        });
    }

    // ------------------------------------------------------------------ private chat settings
    private void privateChatSettings() {
        kit.begin("Private Chat Settings");
        kit.heading("Private Chat — Price & Question Management");
        Spinner enabled = kit.choice("Private Chat status", "OFF", "ON");
        EditText price = kit.numberField("Price (₹)", "25.00");
        EditText words = kit.numberField("Astrologer minimum answer words", "200");
        EditText astroPct = kit.numberField("Astrologer commission %", "70");
        EditText adminPct = kit.numberField("Admin commission %", "30");
        Spinner approval = kit.choice("Question & Answer approval", "OFF — direct to selected astrologer", "ON — Admin approval first");
        kit.button("SAVE / சேமி", () -> kit.task("சேமிக்கப்படுகிறது…", () -> {
            if (Math.abs(Kit.number(astroPct) + Kit.number(adminPct) - 100d) > 0.0001d) throw new Exception("இரண்டு commission சேர்ந்து 100% ஆக இருக்க வேண்டும்.");
            api.post("/admin/private-chat/settings", new JSONObject().put("enabled", enabled.getSelectedItemPosition() == 1)
                .put("price", Kit.number(price)).put("minimumAnswerWords", (int) Kit.number(words))
                .put("astrologerCommissionPercent", Kit.number(astroPct)).put("adminCommissionPercent", Kit.number(adminPct))
                .put("assignmentMode", approval.getSelectedItemPosition() == 1 ? "admin_approval" : "customer_selected"));
            kit.ui(() -> kit.say("Private Chat அமைப்புகள் சேமிக்கப்பட்டன."));
        }));
        kit.button("Back / திரும்பு", this::show);
        kit.quiet(() -> {
            JSONObject s = api.get("/admin/private-chat/settings");
            JSONObject v = s.optJSONObject("settings") != null ? s.optJSONObject("settings") : s;
            kit.ui(() -> {
                enabled.setSelection(v.optBoolean("enabled") ? 1 : 0);
                price.setText(v.optString("price")); words.setText(v.optString("minimumAnswerWords"));
                astroPct.setText(v.optString("astrologerCommissionPercent")); adminPct.setText(v.optString("adminCommissionPercent"));
                approval.setSelection("admin_approval".equals(v.optString("assignmentMode")) ? 1 : 0);
            });
        });
    }

    // ------------------------------------------------------------------ withdrawals
    private void withdrawals() {
        kit.begin("Withdrawals");
        kit.heading("Astrologer Withdrawals / பணம் வழங்குதல்");
        kit.button("Back / திரும்பு", this::show);
        kit.task("Withdrawals ஏற்றப்படுகிறது…", () -> {
            JSONObject d = api.get("/admin/withdrawals-data");
            JSONArray list = d.optJSONArray("withdrawals");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("Withdrawal எதுவும் இல்லை.");
                else for (int i = 0; i < Math.min(list.length(), 30); i++) {
                    JSONObject w = list.optJSONObject(i);
                    if (w == null) continue;
                    kit.note(JsonView.flat(w));
                    String doc = w.optString("id", w.optString("withdrawalDocId", w.optString("withdrawalId")));
                    String status = w.optString("status").toLowerCase();
                    if (status.equals("requested") || status.equals("pending"))
                        kit.button("Mark Processing", () -> act("/admin/withdrawal-mark-processing", doc));
                    if (!status.equals("paid") && !status.equals("rejected")) {
                        kit.button("Mark PAID / பணம் வழங்கப்பட்டது", () -> act("/admin/withdrawal-mark-paid", doc));
                        kit.button("Reject / நிராகரி", () -> act("/admin/withdrawal-reject", doc));
                    }
                    kit.button("Show private payout details", () -> kit.task("Loading…", () -> {
                        JSONObject p = api.get("/admin/withdrawal-payout/" + android.net.Uri.encode(doc));
                        kit.ui(() -> kit.note(JsonView.flat(p)));
                    }));
                }
                kit.say("");
            });
        });
    }

    private void act(String path, String doc) {
        kit.task("Updating…", () -> {
            api.post(path, new JSONObject().put("withdrawalDocId", doc));
            kit.ui(this::withdrawals);
        });
    }
}
