package in.smvastroservices.smvastro;

import in.smvastroservices.live.*;

import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.widget.EditText;
import android.widget.Spinner;
import org.json.JSONArray;
import org.json.JSONObject;

/** ASTRO APK-only Admin dashboard copy. Drawn with the host app's own NativeUi. */
public final class AstroAdminDashboard {
    private final Host host;
    private final Kit kit;
    private final SmvApi api;

    public AstroAdminDashboard(Host host) { this.host = host; this.kit = host.kit(); this.api = host.api(); }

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
        kit.heading("06 · Advanced Online Management / கூடுதல் நிர்வாகம்");
        kit.card("Astrologer Qualification Test / தகுதித் தேர்வு", "Google Form, Pass Mark, bilingual 25-question bank", this::qualificationManager);
        kit.card("Astrologer Profile Management / சுயவிவர நிர்வாகம்", "Public description, permission, expertise, languages and rates", this::profileManagement);
        kit.card("General Question Workflow / பொது கேள்விகள்", "Edit, allocate, reallocate and Admin answer", this::questionWorkflow);
        kit.card("Private Chat Approval & Refund / தனிப்பட்ட கேள்வி", "Question allocation, answer approval, reject and refund retry", this::privateChatModeration);
        kit.card("Horoscope Feature Settings / ஜாதக அமைப்புகள்", "Advanced Analysis and Marriage Matching access and pricing", this::horoscopeSettings);
        kit.card("Razorpay Connectivity Test / பணப்பரிவர்த்தனை", "Server-side payment gateway status", this::razorpayTest);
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
                renderApplicationBatch(rows, reason, 0);
                kit.say("");
            });
        });
    }

    private void renderApplicationBatch(JSONArray rows, EditText reason, int start) {
        int end = Math.min(start + 20, rows.length());
        for (int i = start; i < end; i++) {
            JSONObject application = rows.optJSONObject(i);
            if (application == null) continue;
            String id = application.optString("id", application.optString("astrologerId"));
            kit.note(application.optString("name") + " • " + application.optString("status") + "\nID: " + id + "\n" + application.optString("specialization", application.optString("expertise")) + " • " + application.optString("experience") + " yrs");
            if (!"approved".equalsIgnoreCase(application.optString("status")))
                kit.button("Approve / அங்கீகரி", () -> review(id, true, ""));
            kit.button("Reject / நிராகரி", () -> {
                if (Kit.text(reason).isEmpty()) { kit.say("நிராகரிப்பு காரணத்தை உள்ளிடவும்."); return; }
                review(id, false, Kit.text(reason));
            });
        }
        if (end < rows.length()) kit.buttonOnce("மேலும் விண்ணப்பங்கள் / Load more (" + (rows.length() - end) + ")", () -> renderApplicationBatch(rows, reason, end));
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
                else renderOfferBatch(list, 0);
                kit.say("");
            });
        });
    }

    private void renderOfferBatch(JSONArray offers, int start) {
        int end = Math.min(start + 20, offers.length());
        for (int i = start; i < end; i++) {
            JSONObject offer = offers.optJSONObject(i);
            if (offer == null) continue;
            kit.card(offer.optString("name") + " • " + (offer.optBoolean("enabled") ? "ON" : "OFF"),
                "Min recharge " + Kit.rupees(offer.optLong("minimumRechargeAmountPaise")) + " • Bonus " + Kit.rupees(offer.optLong("bonusCreditAmountPaise"))
                    + "\nRedemptions " + offer.optInt("usedCount") + " / " + (offer.optInt("totalUsageLimit") == 0 ? "unlimited" : offer.optInt("totalUsageLimit"))
                    + " · Per customer " + offer.optInt("perCustomerLimit")
                    + "\nBonus Credit given " + Kit.rupees(offer.optLong("totalBonusCreditPaiseAwarded")), () -> offerForm(offer));
        }
        if (end < offers.length()) kit.buttonOnce("மேலும் சலுகைகள் / Load more (" + (offers.length() - end) + ")", () -> renderOfferBatch(offers, end));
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
        if (o != null && o.optInt("usedCount") == 0) kit.button("DELETE OFFER / நீக்கு", () -> new AlertDialog.Builder(kit.activity)
            .setTitle("Delete this offer?").setMessage("இந்த Offer-க்கு redemption history இல்லை. நீக்கவா?")
            .setNegativeButton("Cancel", null).setPositiveButton("DELETE", (dialog, which) -> kit.task("நீக்கப்படுகிறது…", () -> {
                api.post("/admin/offers/delete", new JSONObject().put("id", o.optString("id")));
                kit.ui(() -> { offers(); kit.say("Offer நீக்கப்பட்டது."); });
            })).show());
        else if (o != null) kit.note("இந்த Offer-க்கு redemption history உள்ளது. Audit history பாதுகாக்க DELETE செய்ய முடியாது; Status-ஐ OFF செய்து SAVE செய்யவும்.");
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
        Spinner approval = kit.choice("Question assignment", "Direct to selected Astrologer", "Open to all approved Astrologers", "Admin assigned / approval workflow");
        kit.button("SAVE / சேமி", () -> kit.task("சேமிக்கப்படுகிறது…", () -> {
            if (Math.abs(Kit.number(astroPct) + Kit.number(adminPct) - 100d) > 0.0001d) throw new Exception("இரண்டு commission சேர்ந்து 100% ஆக இருக்க வேண்டும்.");
            api.post("/admin/private-chat/settings", new JSONObject().put("enabled", enabled.getSelectedItemPosition() == 1)
                .put("price", Kit.number(price)).put("minimumAnswerWords", (int) Kit.number(words))
                .put("astrologerCommissionPercent", Kit.number(astroPct)).put("adminCommissionPercent", Kit.number(adminPct))
                .put("assignmentMode", approval.getSelectedItemPosition() == 0 ? "direct_selected" : approval.getSelectedItemPosition() == 1 ? "open_to_all" : "admin_assigned"));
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
                String mode = v.optString("assignmentMode", "direct_selected");
                approval.setSelection("admin_assigned".equals(mode) ? 2 : "open_to_all".equals(mode) ? 1 : 0);
            });
        });
    }

    // ------------------------------------------------------------------ Qualification / Google Form manager (ASTRO-only copy)
    private void qualificationManager() {
        kit.begin("Astrologer Qualification Test");
        kit.heading("Astrologer Auto Approval — Google Form Qualification");
        Spinner enabled = kit.choice("Auto Approval", "OFF — manual Admin approval", "ON — approve passed test");
        EditText pass = kit.numberField("Pass Mark / 25", "20");
        EditText form = kit.field("Published Google Form URL", "https://docs.google.com/forms/...", false);
        EditText script = kit.field("Apps Script Web App URL", "https://script.google.com/macros/s/.../exec", false);
        kit.note("Webhook secret server-side-ல் பாதுகாக்கப்படும். நீங்கள் வெளிப்படையாக ROTATE செய்தால் மட்டுமே புதிய secret ஒருமுறை copy செய்யக் காட்டப்படும்.");
        kit.button("SAVE AUTO APPROVAL / சேமி", () -> saveAutoApproval(enabled, pass, form, script, false));
        kit.button("ROTATE WEBHOOK SECRET / புதிய Secret", () -> new AlertDialog.Builder(kit.activity)
            .setTitle("Rotate webhook secret?")
            .setMessage("Google Form / Apps Script webhook-ல் உள்ள பழைய secret இனி செயல்படாது. புதிய secret-ஐ server-ல் உருவாக்கி சேமிக்கவா?")
            .setNegativeButton("Cancel", null)
            .setPositiveButton("ROTATE", (dialog, which) -> saveAutoApproval(enabled, pass, form, script, true)).show());
        kit.button("SYNC GOOGLE FORM / ஒத்திசை", () -> kit.task("Google Form ஒத்திசைக்கப்படுகிறது…", () -> {
            JSONObject result = api.post("/admin/astrologer-quiz/sync-google-form", new JSONObject(), 90000);
            kit.ui(() -> { kit.say("Google Form sync வெற்றி. Enabled questions: " + result.optInt("enabledQuestions") + " · Pass Mark: " + result.optInt("passMark")); });
        }));
        kit.button("LOAD DEFAULT 25 QUESTIONS / இயல்புநிலை 25", () -> new AlertDialog.Builder(kit.activity)
            .setTitle("Load default questions?")
            .setMessage("ஏற்கனவே உள்ள manual questions மாற்றப்படாது. இல்லாத default questions மட்டும் சேர்க்கப்படும்.")
            .setNegativeButton("Cancel", null)
            .setPositiveButton("LOAD", (dialog, which) -> kit.task("Default questions சேர்க்கப்படுகின்றன…", () -> {
                JSONObject result = api.post("/admin/astrologer-quiz/load-defaults", new JSONObject().put("fillMissing", true));
                kit.ui(() -> { kit.say("Default questions சேர்க்கப்பட்டன: " + result.optInt("created") + " / " + result.optInt("total")); qualificationManager(); });
            })).show());
        kit.button("+ ADD QUESTION / கேள்வி சேர்க்க", () -> quizQuestionForm(null));
        kit.button("REFRESH QUESTION BANK / புதுப்பி", this::qualificationManager);
        kit.button("Back / திரும்பு", this::show);

        kit.task("Qualification settings & questions ஏற்றப்படுகிறது…", () -> {
            JSONObject settings = api.get("/admin/settings-data").optJSONObject("settings");
            JSONObject auto = settings == null ? null : settings.optJSONObject("astrologerAutoApproval");
            JSONObject quiz = api.get("/admin/astrologer-quiz/questions");
            JSONArray questions = quiz.optJSONArray("questions");
            kit.ui(() -> {
                if (auto != null) {
                    enabled.setSelection(auto.optBoolean("enabled") ? 1 : 0);
                    pass.setText(String.valueOf(auto.optInt("passMark", 20)));
                    form.setText(auto.optString("formUrl"));
                    script.setText(auto.optString("syncWebAppUrl"));
                }
                kit.heading("Question Manager / கேள்வி மேலாளர்");
                if (questions == null || questions.length() == 0) kit.note("கேள்விகள் இல்லை. Default 25 questions ஏற்றலாம் அல்லது புதிய கேள்வி சேர்க்கலாம்.");
                else renderQualificationQuestionBatch(questions, 0);
                kit.say("");
            });
        });
    }

    private void renderQualificationQuestionBatch(JSONArray questions, int start) {
        int end = Math.min(start + 20, questions.length());
        for (int i = start; i < end; i++) {
            JSONObject question = questions.optJSONObject(i);
            if (question == null) continue;
            String title = question.optInt("order") + ". " + question.optString("questionEn", question.optString("questionTa"));
            String detail = question.optString("questionTa") + "\n" + (question.optBoolean("enabled", true) ? "Enabled" : "Disabled") + " · ID: " + question.optString("id");
            kit.card(title, detail, () -> quizQuestionForm(question));
        }
        if (end < questions.length()) kit.buttonOnce("மேலும் தேர்வு கேள்விகள் / Load more (" + (questions.length() - end) + ")", () -> renderQualificationQuestionBatch(questions, end));
    }

    private void saveAutoApproval(Spinner enabled, EditText pass, EditText form, EditText script, boolean rotate) {
        int mark = (int) Kit.number(pass);
        if (mark < 1 || mark > 25) { kit.say("Pass Mark 1 முதல் 25 வரை இருக்க வேண்டும்."); return; }
        if (enabled.getSelectedItemPosition() == 1 && !Kit.text(form).startsWith("https://docs.google.com/forms/")) {
            kit.say("Auto Approval ON செய்யும் முன் Published Google Form URL தேவை."); return;
        }
        kit.task("Auto Approval settings சேமிக்கப்படுகிறது…", () -> {
            JSONObject body = new JSONObject().put("enabled", enabled.getSelectedItemPosition() == 1)
                .put("passMark", mark).put("formUrl", Kit.text(form)).put("syncWebAppUrl", Kit.text(script));
            if (rotate) body.put("rotateSecret", true);
            JSONObject result = api.post("/admin/astrologer-auto-approval/settings", body);
            String newSecret = rotate ? result.optString("webhookSecret", "") : "";
            kit.ui(() -> {
                kit.say("Settings சேமிக்கப்பட்டது.");
                if (rotate && !newSecret.isEmpty()) {
                    new AlertDialog.Builder(kit.activity)
                        .setTitle("New Google Form Webhook Secret")
                        .setMessage(newSecret + "\n\nCopy this secret into your Google Apps Script configuration now. For security, this screen will not show it again.")
                        .setPositiveButton("COPY SECRET", (dialog, which) -> {
                            ClipboardManager clipboard = (ClipboardManager) kit.activity.getSystemService(Context.CLIPBOARD_SERVICE);
                            if (clipboard != null) clipboard.setPrimaryClip(ClipData.newPlainText("SMV ASTRO webhook secret", newSecret));
                            kit.say("Webhook secret copied. Update your Google Apps Script with this value.");
                        })
                        .setNegativeButton("CLOSE", null)
                        .show();
                }
            });
        });
    }

    private void quizQuestionForm(JSONObject existing) {
        kit.begin(existing == null ? "Add Qualification Question" : "Edit Qualification Question");
        kit.heading("Tamil + English Question / இருமொழிக் கேள்வி");
        EditText order = kit.numberField("Order", "1");
        EditText ta = kit.multiline("Tamil Question", "தமிழ் கேள்வி");
        EditText en = kit.multiline("English Question", "English question");
        EditText[] taChoices = new EditText[4], enChoices = new EditText[4];
        for (int i = 0; i < 4; i++) {
            taChoices[i] = kit.field("Choice " + (i + 1) + " — Tamil", "தமிழ் பதில்", false);
            enChoices[i] = kit.field("Choice " + (i + 1) + " — English", "English choice", false);
        }
        Spinner correct = kit.choice("Correct Answer", "Choice 1", "Choice 2", "Choice 3", "Choice 4");
        Spinner status = kit.choice("Status", "Enabled", "Disabled");
        if (existing != null) {
            order.setText(String.valueOf(existing.optInt("order", 1)));
            ta.setText(existing.optString("questionTa")); en.setText(existing.optString("questionEn"));
            JSONArray t = existing.optJSONArray("choicesTa"), e = existing.optJSONArray("choicesEn");
            for (int i = 0; i < 4; i++) {
                if (t != null && i < t.length()) taChoices[i].setText(t.optString(i));
                if (e != null && i < e.length()) enChoices[i].setText(e.optString(i));
            }
            correct.setSelection(Math.max(0, Math.min(3, existing.optInt("correctIndex"))));
            status.setSelection(existing.optBoolean("enabled", true) ? 0 : 1);
        } else { order.setText("1"); }
        kit.button("SAVE QUESTION / சேமி", () -> {
            if (Kit.text(ta).isEmpty() || Kit.text(en).isEmpty()) { kit.say("Tamil மற்றும் English கேள்விகள் இரண்டும் தேவை."); return; }
            JSONArray t = new JSONArray(), e = new JSONArray();
            for (int i = 0; i < 4; i++) {
                if (Kit.text(taChoices[i]).isEmpty() || Kit.text(enChoices[i]).isEmpty()) { kit.say("நான்கு Tamil மற்றும் English choices-ஐயும் நிரப்பவும்."); return; }
                t.put(Kit.text(taChoices[i])); e.put(Kit.text(enChoices[i]));
            }
            kit.task("Question சேமிக்கப்படுகிறது…", () -> {
                JSONObject body = new JSONObject().put("order", Math.max(1, (int) Kit.number(order)))
                    .put("questionTa", Kit.text(ta)).put("questionEn", Kit.text(en)).put("choicesTa", t).put("choicesEn", e)
                    .put("correctIndex", correct.getSelectedItemPosition()).put("enabled", status.getSelectedItemPosition() == 0);
                if (existing != null) body.put("id", existing.optString("id"));
                api.post("/admin/astrologer-quiz/questions", body);
                kit.ui(() -> { qualificationManager(); kit.say("Question சேமிக்கப்பட்டது."); });
            });
        });
        if (existing != null) kit.button("DELETE QUESTION / நீக்கு", () -> new AlertDialog.Builder(kit.activity)
            .setTitle("Delete question?").setMessage("இந்த qualification question-ஐ நீக்கவா?")
            .setNegativeButton("Cancel", null).setPositiveButton("DELETE", (d, w) -> kit.task("Question நீக்கப்படுகிறது…", () -> {
                api.post("/admin/astrologer-quiz/questions/delete", new JSONObject().put("id", existing.optString("id")));
                kit.ui(this::qualificationManager);
            })).show());
        kit.button("Back / திரும்பு", this::qualificationManager);
    }

    // ------------------------------------------------------------------ Astrologer profile management / approval
    private void profileManagement() {
        kit.begin("Astrologer Profile Management");
        kit.heading("Astrologer Profiles / ஜோதிடர் சுயவிவரங்கள்");
        kit.button("Back / திரும்பு", this::show);
        kit.task("Astrologer profiles ஏற்றப்படுகிறது…", () -> {
            JSONObject data = api.get("/admin/astrologers-data");
            JSONArray list = data.optJSONArray("astrologers");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("Astrologer பதிவுகள் இல்லை.");
                else renderAstrologerProfileBatch(list, 0);
                kit.say("");
            });
        });
    }

    private void renderAstrologerProfileBatch(JSONArray profiles, int start) {
        int end = Math.min(start + 20, profiles.length());
        for (int i = start; i < end; i++) {
            JSONObject profile = profiles.optJSONObject(i);
            if (profile == null) continue;
            String name = profile.optString("name", "Astrologer");
            String id = profile.optString("id", profile.optString("uid"));
            kit.card(name + " • " + profile.optString("status"), "ID: " + id + "\n" + profile.optString("specialization", profile.optString("expertise")) + " · " + profile.optString("experience") + " yrs",
                () -> editAstrologerProfile(profile));
        }
        if (end < profiles.length()) kit.buttonOnce("மேலும் ஜோதிடர் சுயவிவரங்கள் / Load more (" + (profiles.length() - end) + ")", () -> renderAstrologerProfileBatch(profiles, end));
    }

    private void editAstrologerProfile(JSONObject profile) {
        String id = profile.optString("id", profile.optString("uid"));
        kit.begin("Astrologer Profile • " + profile.optString("name"));
        kit.heading("Public Profile & Admin Permission");
        kit.note("Astrologer: " + profile.optString("name") + "\nID: " + id + "\nStatus: " + profile.optString("status")
            + "\nCurrent Public Description:\n" + profile.optString("profileDescription", "—")
            + "\nPending Description:\n" + profile.optString("profileDescriptionPending", "—"));
        Spinner permission = kit.choice("Allow Astrologer to edit profile description?", "OFF — editing disabled", "ON — allow editing");
        permission.setSelection(profile.optBoolean("profileEditAllowed") ? 1 : 0);
        EditText description = kit.multiline("Public Description", "20–2000 characters");
        description.setText(profile.optString("profileDescription"));
        EditText expertise = kit.field("Expertise / Specialization", "Vedic Astrology", false);
        expertise.setText(profile.optString("expertise", profile.optString("specialization")));
        EditText experience = kit.numberField("Experience (years)", "15");
        experience.setText(String.valueOf(profile.optInt("experience", profile.optInt("experienceYears"))));
        EditText languages = kit.field("Languages (comma separated)", "Tamil, English", false);
        JSONArray languageArray = profile.optJSONArray("languages");
        if (languageArray == null) languageArray = profile.optJSONArray("spokenLanguages");
        if (languageArray != null) { StringBuilder b = new StringBuilder(); for (int i=0;i<languageArray.length();i++){ if(i>0)b.append(", "); b.append(languageArray.optString(i)); } languages.setText(b.toString()); }
        else languages.setText(profile.optString("languages"));
        EditText call = kit.numberField("Live Call Rate (₹ / minute)", "15"); call.setText(profile.optString("callPricePerMinute", profile.optString("liveCallRate", "")));
        EditText chat = kit.numberField("Live Chat Rate (₹ / minute)", "8"); chat.setText(profile.optString("chatPricePerMinute", profile.optString("liveChatRate", "")));
        EditText questionPrice = kit.numberField("Private Chat Price (₹)", "25"); questionPrice.setText(profile.optString("pricePerQuestion", ""));

        kit.button("SAVE PROFILE EDIT PERMISSION", () -> kit.task("Permission சேமிக்கப்படுகிறது…", () -> {
            api.post("/admin/astrologer-profile-permission", new JSONObject().put("astrologerId", id).put("allow", permission.getSelectedItemPosition() == 1));
            kit.ui(() -> kit.say("Profile edit permission சேமிக்கப்பட்டது."));
        }));
        kit.button("SAVE PUBLIC DESCRIPTION", () -> {
            String value = Kit.text(description);
            if (value.length() < 20 || value.length() > 2000) { kit.say("Description 20–2000 characters இருக்க வேண்டும்."); return; }
            kit.task("Description சேமிக்கப்படுகிறது…", () -> {
                api.post("/admin/astrologer-profile-description", new JSONObject().put("astrologerId", id).put("action", "save").put("description", value));
                kit.ui(() -> kit.say("Public description சேமிக்கப்பட்டது."));
            });
        });
        if (!profile.optString("profileDescriptionPending").trim().isEmpty()) {
            kit.button("APPROVE PENDING DESCRIPTION", () -> new AlertDialog.Builder(kit.activity)
                .setTitle("Approve pending description?").setMessage("இந்த pending description public profile-ல் வெளியிடப்படும்.")
                .setNegativeButton("Cancel", null).setPositiveButton("APPROVE", (d,w) -> kit.task("Approving description…", () -> {
                    api.post("/admin/astrologer-profile-description", new JSONObject().put("astrologerId", id).put("action", "approve"));
                    kit.ui(() -> kit.say("Pending description approved."));
                })).show());
            kit.button("REJECT PENDING DESCRIPTION", () -> kit.task("Rejecting description…", () -> {
                api.post("/admin/astrologer-profile-description", new JSONObject().put("astrologerId", id).put("action", "reject"));
                kit.ui(() -> kit.say("Pending description rejected."));
            }));
        }
        kit.button("SAVE EXPERTISE & EXPERIENCE", () -> {
            if (Kit.text(expertise).isEmpty()) { kit.say("Expertise தேவை."); return; }
            kit.task("Professional details சேமிக்கப்படுகிறது…", () -> {
                api.post("/admin/astrologer-professional-details", new JSONObject().put("astrologerId", id).put("expertise", Kit.text(expertise)).put("experience", (int) Kit.number(experience)));
                kit.ui(() -> kit.say("Expertise & experience சேமிக்கப்பட்டது."));
            });
        });
        kit.button("SAVE LANGUAGES", () -> {
            if (Kit.text(languages).isEmpty()) { kit.say("குறைந்தது ஒரு language தேவை."); return; }
            kit.task("Languages சேமிக்கப்படுகிறது…", () -> {
                api.post("/admin/astrologer-languages", new JSONObject().put("astrologerId", id).put("languages", Kit.text(languages)));
                kit.ui(() -> kit.say("Languages சேமிக்கப்பட்டது."));
            });
        });
        kit.button("SAVE LIVE / PRIVATE CHAT RATES", () -> kit.task("Rates சேமிக்கப்படுகிறது…", () -> {
            JSONObject body = new JSONObject().put("astrologerId", id);
            if (!Kit.text(call).isEmpty()) body.put("callPricePerMinute", Kit.number(call));
            if (!Kit.text(chat).isEmpty()) body.put("chatPricePerMinute", Kit.number(chat));
            if (!Kit.text(questionPrice).isEmpty()) body.put("pricePerQuestion", Kit.number(questionPrice));
            if (body.length() <= 1) throw new Exception("ஒரு rate-ஐயாவது உள்ளிடவும்.");
            api.post("/admin/astrologer-pricing", body);
            kit.ui(() -> kit.say("Astrologer rates சேமிக்கப்பட்டது."));
        }));
        kit.button("Back / திரும்பு", this::profileManagement);
    }

    // ------------------------------------------------------------------ Public question queue / allocation / Admin takeover
    private void questionWorkflow() {
        kit.begin("General Question Workflow");
        kit.heading("Questions / பொதுக் கேள்விகள்");
        Spinner workflow = kit.choice("Question approval", "Admin approval required", "Allow direct Astrologer claim");
        kit.button("SAVE WORKFLOW / சேமி", () -> kit.task("Workflow சேமிக்கப்படுகிறது…", () -> {
            api.post("/admin/set-open-workflow", new JSONObject().put("allowWithoutAdminApproval", workflow.getSelectedItemPosition() == 1));
            kit.ui(() -> kit.say("Question workflow சேமிக்கப்பட்டது."));
        }));
        kit.button("Back / திரும்பு", this::show);
        kit.task("Question queue ஏற்றப்படுகிறது…", () -> {
            JSONObject data = api.get("/admin/questions-data");
            JSONArray questions = data.optJSONArray("questions");
            JSONArray astrologers = data.optJSONArray("astrologers");
            JSONObject settings = data.optJSONObject("settings");
            JSONObject w = settings == null ? null : settings.optJSONObject("workflow");
            kit.ui(() -> {
                if (w != null) workflow.setSelection(w.optBoolean("allowWithoutAdminApproval") ? 1 : 0);
                kit.heading("Paid Question Queue");
                if (questions == null || questions.length() == 0) kit.note("கேள்விகள் இல்லை.");
                else for (int i = 0; i < Math.min(questions.length(), 40); i++) {
                    JSONObject q = questions.optJSONObject(i); if (q == null) continue;
                    String id = q.optString("id", q.optString("questionId"));
                    String status = q.optString("status", "unknown");
                    kit.card(q.optString("customerName", "Customer") + " • " + status,
                        q.optString("question") + "\nID: " + id + " · Payment: " + q.optString("paymentStatus"),
                        () -> manageQuestion(q, astrologers));
                }
                kit.say("");
            });
        });
    }

    private void manageQuestion(JSONObject q, JSONArray astrologers) {
        String id = q.optString("id", q.optString("questionId"));
        kit.begin("Question • " + id);
        kit.heading("Question / Answer / Approval");
        kit.note(JsonView.flat(q));
        EditText updatedQuestion = kit.multiline("Edit Question", "Question text"); updatedQuestion.setText(q.optString("question"));
        EditText astrologerId = kit.field("Astrologer ID (approved profile)", "Astrologer ID", false);
        EditText percent = kit.numberField("Astrologer Commission %", "70"); percent.setText("70");
        EditText adminAnswer = kit.multiline("Admin Takeover Answer", "Answer text");
        int minWords = q.optInt("answerMinWords", 1);
        kit.button("SAVE QUESTION EDIT", () -> kit.task("Question மாற்றப்படுகிறது…", () -> {
            api.post("/admin/edit-question", new JSONObject().put("questionId", id).put("question", Kit.text(updatedQuestion)));
            kit.ui(() -> kit.say("Question updated."));
        }));
        kit.button("APPROVE & ALLOCATE", () -> {
            if (Kit.text(astrologerId).isEmpty()) { kit.say("Approved Astrologer ID உள்ளிடவும்."); return; }
            kit.task("Question allocate செய்யப்படுகிறது…", () -> {
                api.post("/admin/approve-question", new JSONObject().put("questionId", id).put("astrologerId", Kit.text(astrologerId)).put("commissionPercent", Kit.number(percent)));
                kit.ui(() -> kit.say("Question approved & allocated."));
            });
        });
        kit.button("REALLOCATE TO ANOTHER ASTROLOGER", () -> {
            if (Kit.text(astrologerId).isEmpty()) { kit.say("New Astrologer ID உள்ளிடவும்."); return; }
            kit.task("Question reallocate செய்யப்படுகிறது…", () -> {
                api.post("/admin/reallocate-question", new JSONObject().put("questionId", id).put("astrologerId", Kit.text(astrologerId)).put("commissionPercent", Kit.number(percent)));
                kit.ui(() -> kit.say("Question reallocated."));
            });
        });
        kit.button("ADMIN TAKEOVER ANSWER", () -> {
            String answer = Kit.text(adminAnswer);
            int words = answer.isEmpty() ? 0 : answer.split("\\s+").length;
            if (words < minWords) { kit.say("குறைந்தது " + minWords + " சொற்கள் தேவை. இப்போது " + words + "."); return; }
            kit.task("Admin answer submit செய்யப்படுகிறது…", () -> {
                api.post("/admin/takeover-answer", new JSONObject().put("questionId", id).put("answer", answer), 90000);
                kit.ui(() -> kit.say("Admin answer submitted."));
            });
        });
        kit.button("Back / திரும்பு", () -> questionWorkflow());
    }

    // ------------------------------------------------------------------ Private Chat approval and refund controls
    private void privateChatModeration() {
        kit.begin("Private Chat Approval & Refund");
        kit.heading("Private Chat Questions / தனிப்பட்ட கேள்விகள்");
        kit.button("REFRESH / புதுப்பி", this::privateChatModeration);
        kit.button("Back / திரும்பு", this::show);
        kit.task("Private Chat questions ஏற்றப்படுகிறது…", () -> {
            JSONObject data = api.get("/admin/private-chat/questions");
            JSONArray list = data.optJSONArray("questions");
            kit.ui(() -> {
                if (list == null || list.length() == 0) kit.note("Private Chat கேள்விகள் இல்லை.");
                else for (int i = 0; i < Math.min(list.length(), 50); i++) {
                    JSONObject q = list.optJSONObject(i); if (q == null) continue;
                    String id = q.optString("questionId", q.optString("id"));
                    kit.card(q.optString("customerName", "Customer") + " • " + q.optString("status"),
                        q.optString("question") + "\nQuestion ID: " + id + " · Payment: " + q.optString("paymentStatus"),
                        () -> privateQuestionActions(q));
                }
                kit.say("");
            });
        });
    }

    private void privateQuestionActions(JSONObject q) {
        String id = q.optString("questionId", q.optString("id"));
        kit.begin("Private Chat • " + id);
        kit.heading("Private Question Management");
        kit.note(JsonView.flat(q));
        EditText astrologerId = kit.field("Approved Astrologer ID (for allocation/reallocation)", "Astrologer ID", false);
        EditText reason = kit.multiline("Reason (required for reject/refund)", "Enter reason");
        kit.button("APPROVE QUESTION / ALLOCATE", () -> kit.task("Question approve செய்யப்படுகிறது…", () -> {
            JSONObject body = new JSONObject().put("questionId", id);
            if (!Kit.text(astrologerId).isEmpty()) body.put("astrologerId", Kit.text(astrologerId));
            api.post("/admin/private-chat/approve-question", body);
            kit.ui(() -> { kit.say("Private Chat question approved / allocated."); });
        }));
        kit.button("REALLOCATE ASTROLOGER", () -> {
            if (Kit.text(astrologerId).isEmpty()) { kit.say("Astrologer ID தேவை."); return; }
            kit.task("Reallocating…", () -> {
                api.post("/admin/private-chat/reallocate", new JSONObject().put("questionId", id).put("astrologerId", Kit.text(astrologerId)));
                kit.ui(() -> kit.say("Astrologer reallocated."));
            });
        });
        kit.button("APPROVE ANSWER / CUSTOMER-க்கு வெளியிடு", () -> new AlertDialog.Builder(kit.activity)
            .setTitle("Approve answer?").setMessage("இந்த Astrologer பதில் Customer-க்கு வெளியிடப்படும்.")
            .setNegativeButton("Cancel", null).setPositiveButton("APPROVE", (d,w) -> kit.task("Answer approve செய்யப்படுகிறது…", () -> {
                api.post("/admin/private-chat/approve-answer", new JSONObject().put("questionId", id));
                kit.ui(() -> kit.say("Answer approved and released."));
            })).show());
        kit.button("REJECT ANSWER & REFUND", () -> {
            if (Kit.text(reason).isEmpty()) { kit.say("Refund reason தேவை."); return; }
            new AlertDialog.Builder(kit.activity).setTitle("Reject answer and refund?")
                .setMessage("Answer நிராகரிக்கப்படும்; backend refund workflow தொடங்கும்.")
                .setNegativeButton("Cancel", null).setPositiveButton("REJECT & REFUND", (d,w) -> kit.task("Answer reject/refund…", () -> {
                    api.post("/admin/private-chat/reject-answer", new JSONObject().put("questionId", id).put("reason", Kit.text(reason)));
                    kit.ui(() -> kit.say("Answer rejected. Refund request processed by backend."));
                })).show();
        });
        kit.button("REJECT QUESTION & REFUND", () -> {
            if (Kit.text(reason).isEmpty()) { kit.say("Refund reason தேவை."); return; }
            new AlertDialog.Builder(kit.activity).setTitle("Reject question and refund?")
                .setMessage("Paid Private Chat question நிராகரிக்கப்பட்டு Customer refund workflow தொடங்கும்.")
                .setNegativeButton("Cancel", null).setPositiveButton("REJECT & REFUND", (d,w) -> kit.task("Question reject/refund…", () -> {
                    api.post("/admin/private-chat/reject-question", new JSONObject().put("questionId", id).put("reason", Kit.text(reason)), 90000);
                    kit.ui(() -> kit.say("Question rejected. Refund status updated by backend."));
                })).show();
        });
        kit.button("RETRY REFUND", () -> new AlertDialog.Builder(kit.activity).setTitle("Retry refund?")
            .setMessage("முன்பு failed ஆன refund request-ஐ மீண்டும் இயக்கவா?")
            .setNegativeButton("Cancel", null).setPositiveButton("RETRY", (d,w) -> kit.task("Refund retry…", () -> {
                api.post("/admin/private-chat/retry-refund", new JSONObject().put("questionId", id), 90000);
                kit.ui(() -> kit.say("Refund retry completed."));
            })).show());
        kit.button("SYNC REFUND STATUS", () -> kit.task("Refund status sync…", () -> {
            JSONObject result = api.post("/admin/private-chat/sync-refund", new JSONObject().put("questionId", id), 90000);
            kit.ui(() -> kit.say("Refund status synchronized: " + result.optString("status", "updated")));
        }));
        kit.button("Back / திரும்பு", this::privateChatModeration);
    }

    // ------------------------------------------------------------------ Horoscope & payment gateway controls
    private void horoscopeSettings() {
        kit.begin("Horoscope Feature Settings");
        kit.heading("Advanced Analysis & Marriage Matching");
        Spinner advanced = kit.choice("Advanced Analysis", "OFF", "ON");
        EditText advancedPrice = kit.numberField("Advanced Analysis price (₹)", "0");
        Spinner marriage = kit.choice("Marriage Matching", "OFF", "ON");
        EditText marriagePrice = kit.numberField("Marriage Matching price (₹)", "0");
        kit.button("SAVE HOROSCOPE SETTINGS / சேமி", () -> kit.task("Horoscope settings சேமிக்கப்படுகிறது…", () -> {
            api.post("/admin/horoscope-feature-settings", new JSONObject()
                .put("advancedAnalysisEnabled", advanced.getSelectedItemPosition() == 1)
                .put("advancedAnalysisPrice", Kit.number(advancedPrice))
                .put("marriageMatchingEnabled", marriage.getSelectedItemPosition() == 1)
                .put("marriageMatchingPrice", Kit.number(marriagePrice)));
            kit.ui(() -> kit.say("Horoscope feature settings சேமிக்கப்பட்டது."));
        }));
        kit.button("Back / திரும்பு", this::show);
        kit.task("Horoscope settings ஏற்றப்படுகிறது…", () -> {
            JSONObject data = api.get("/horoscope-feature-config");
            JSONObject a = data.optJSONObject("advanced_analysis"), m = data.optJSONObject("marriage_matching");
            kit.ui(() -> {
                if (a != null) { advanced.setSelection(a.optBoolean("enabled") ? 1 : 0); advancedPrice.setText(a.optString("price", "0")); }
                if (m != null) { marriage.setSelection(m.optBoolean("enabled") ? 1 : 0); marriagePrice.setText(m.optString("price", "0")); }
                kit.say("");
            });
        });
    }

    private void razorpayTest() {
        kit.begin("Razorpay Connectivity");
        kit.heading("Payment Gateway Test / பணப்பரிவர்த்தனை சோதனை");
        kit.button("TEST CONNECTION / சோதனை", () -> kit.task("Razorpay status சோதிக்கப்படுகிறது…", () -> {
            JSONObject result = api.get("/test-razorpay");
            kit.ui(() -> { JsonView.object(kit, result, 0); kit.say(""); });
        }));
        kit.button("Back / திரும்பு", this::show);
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
