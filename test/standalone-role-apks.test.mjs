import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL("../"+p, import.meta.url), "utf8");

test("standalone role APKs have unique package IDs and native launchers", () => {
  const apps = [
    ["smvcustomerproduction","in.smvastroservices.customer","customer"],
    ["smvastrologerproduction","in.smvastroservices.astrologer","astrologer"],
    ["smvadminproduction","in.smvastroservices.admin","admin"]
  ];
  for (const [module,pkg,role] of apps) {
    const gradle=read(module+"/build.gradle");
    const manifest=read(module+"/src/main/AndroidManifest.xml");
    const activity=read(module+"/src/main/java/"+pkg.replaceAll(".","/")+"/NativeRoleActivity.java");
    assert.ok(gradle.includes('applicationId "'+pkg+'"'));
    assert.ok(manifest.includes(".NativeRoleActivity"));
    assert.ok(activity.includes('"' + role + '"'));
    assert.ok(activity.includes("https://smvastroservices.onrender.com/account/role"));
    assert.ok(activity.includes('result.optBoolean("success")') || activity.includes('result.optBoolean("success") && !result.optBoolean("ok")') || activity.includes('result.optBoolean("success") || result.optBoolean("ok")'));
    assert.ok(!activity.includes("/api/auth/authorization"));
    assert.ok(!activity.includes("WebView"));
  }
});

test("registration entry points are role-specific and admin home is login-only", () => {
  const customer=read("smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java");
  const astrologer=read("smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java");
  const admin=read("smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java");
  assert.ok(customer.includes("showCustomerForm()"));
  assert.ok(!customer.includes('card("Astrologer Registration"'));
  assert.ok(astrologer.includes("showAstrologerForm()"));
  assert.ok(astrologer.includes("Choose Photo"));
  assert.ok(!astrologer.includes('card("Customer Registration"'));
  const home=admin.slice(admin.indexOf("private void showHome"),admin.indexOf("private void showCustomerForm"));
  assert.ok(!home.includes("Registration"));
  assert.ok(!home.includes("showCustomerForm"));
  assert.ok(!home.includes("showAstrologerForm"));
  assert.ok(admin.includes('if ("admin".equals(role)) openDashboard("admin"'));
  assert.ok(!admin.includes('boolean admin = result.optBoolean("isAdmin") && "admin".equals(role)'));
});

test("each standalone release workflow has dedicated signing secrets and module target", () => {
  for (const [role,module] of [["customer","CUSTOMER"],["astrologer","ASTROLOGER"],["admin","ADMIN"]]) {
    const workflow=read(".github/workflows/build-smv-"+role+"-production-apk.yml");
    const gradleModule="smv"+role+"production";
    assert.ok(workflow.includes("SMV_"+module+"_ANDROID_KEYSTORE_BASE64"));
    assert.ok(workflow.includes(":"+gradleModule+":assembleRelease"));
    assert.ok(workflow.includes("contents: write"));
  }
  const settings=read("settings.gradle");
  for (const module of ["smvcustomerproduction","smvastrologerproduction","smvadminproduction"]) assert.ok(settings.includes(module));
});

test("three Native role apps show the complete dashboard in grouped branded sections", () => {
  const modules = [
    "smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java",
    "smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java",
    "smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java"
  ];
  for (const module of modules) {
    const source = read(module);
    assert.match(source, /dashboardSection\("01"/);
    assert.match(source, /renderDashboardValue\(title, data, 0\)/);
    assert.match(source, /NativeUi\.styleOutput\(item\)/);
    assert.doesNotMatch(source, /String rendered = data\.toString\(2\)/);
    assert.match(source, /Back to Dashboard/);
    assert.match(source, /Logout/);
  }
  const customer = read(modules[0]);
  for (const endpoint of [
    "/customer/appointments", "/customer/consultations", "/customer/private-consultations",
    "/live/bookings/mine", "/wallet", "/wallet/transactions", "/wallet/recharge-offers",
    "/customer/reviews"
  ]) assert.ok(customer.includes(endpoint), "Customer dashboard missing " + endpoint);
  const astrologer = read(modules[1]);
  for (const endpoint of [
    "/astrologer/appointments", "/astrologer/open-questions", "/astrologer/private-consultations",
    "/astrologer/earnings", "/live/bookings/pending", "/live/bookings/mine",
    "/astrologer/qualification-config"
  ]) assert.ok(astrologer.includes(endpoint), "Astrologer dashboard missing " + endpoint);
  const admin = read(modules[2]);
  for (const endpoint of [
    "/admin-data", "/admin/appointments", "/admin/astrologers-data", "/admin/questions-data",
    "/admin/private-consultations-data", "/admin/settings-data", "/admin/withdrawals-data",
    "/admin/wallet/transactions", "/admin/reviews-data", "/admin/content", "/admin/android-app"
  ]) assert.ok(admin.includes(endpoint), "Admin dashboard missing " + endpoint);
});


test("all native role apps and SMV HOROSCOPE use the website's Admin-SDK-backed role resolver", () => {
  const nativePaths = [
    "smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java",
    "smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java",
    "smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java"
  ];
  for (const path of nativePaths) {
    const source = read(path);
    assert.ok(source.includes("https://smvastroservices.onrender.com/account/role"), path);
    assert.ok(source.includes('result.optBoolean("success")'), path);
    assert.ok(!source.includes("astroservices.workers.dev/api/auth/authorization"), path);
  }

  const horoscopeAuth = read("public/horoscope/horoscope-auth.mjs");
  assert.ok(horoscopeAuth.includes("state.backend+'/account/role'"));
  assert.ok(horoscopeAuth.includes("authorization.success!==true"));
  const horoscopeRoleRequest = horoscopeAuth.split("fetch(state.backend+'/account/role'")[1]?.split("});")[0] || "";
  assert.ok(horoscopeRoleRequest.includes("cache:'no-store'"), "Horoscope role lookup must bypass caches");
  assert.ok(!horoscopeRoleRequest.includes("'Cache-Control':'no-cache'"), "Do not trigger a CORS preflight with a non-allowlisted Cache-Control request header");
  assert.ok(!horoscopeAuth.includes("getDoc(fsMod.doc(fs,'smv_users',u.uid))"));
  assert.ok(horoscopeAuth.includes("authMod.browserSessionPersistence"), "Horoscope login must survive refresh but remain tab-scoped");
  assert.ok(!horoscopeAuth.includes("browserLocalPersistence"), "Horoscope login must not persist across browser sessions");
  assert.ok(horoscopeAuth.includes("!['customer','astrologer','admin'].includes(role)"), "Customer, Astrologer and Admin roles must all be allowed");
  assert.ok(!horoscopeAuth.includes("detail:{loggedIn:true,offline:true}"), "Offline cached identity must never restore an authenticated session");

  const server = read("server.js");
  const start = server.indexOf('app.get("/account/role"');
  const end = server.indexOf('\n});', start);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);
  assert.ok(route.includes('"smv_astrologers"') && route.includes('"smv_astrologer"'));
  assert.ok(route.includes('astrologerApproved'));
  assert.ok(route.includes('profile.status || "").trim().toLowerCase() === "active"'));
  assert.ok(route.includes('astrologerStatus === "approved"'));
  assert.ok(route.includes('Promise.allSettled(['), "Admin/profile/direct role reads must run concurrently without weakening Admin success.");
  const customerBatchStart = route.indexOf('if (!astroProfile && storedRole !== "astrologer")');
  const customerBatchEnd = route.indexOf('if (!astroProfile && storedRole === "astrologer")', customerBatchStart);
  assert.ok(customerBatchStart >= 0 && customerBatchEnd > customerBatchStart,
    "Customer/default roles must use their dedicated batched membership lookup.");
  const customerBatch = route.slice(customerBatchStart, customerBatchEnd);
  assert.ok(!customerBatch.includes("measure("), "Temporary timing wrappers must not remain in Customer lookup.");
  assert.ok(customerBatch.includes('Promise.all(['));
  for (const lookup of [
    'db.collection("smv_astrologers").where("uid", "==", uid)',
    'db.collection("smv_astrologers").where("publicId", "==", publicId)',
    'db.collection("smv_astrologer").doc(uid).get()',
    'db.collection("smv_astrologer").where("uid", "==", uid)',
    'db.collection("smv_astrologer").where("publicId", "==", publicId)'
  ]) assert.ok(customerBatch.includes(lookup), "Customer batch must retain " + lookup);
  assert.ok(!customerBatch.includes('await measure("legacy-query-batch"'),
    "Customer membership checks must not require a third sequential Firestore batch.");
  assert.ok(route.includes('if (!astroProfile && storedRole === "astrologer")'),
    "The existing Astrologer-specific fallback remains separate.");
  assert.ok(route.includes('astroProfile || storedRole === "astrologer" ? "astrologer" : "customer"'),
    "Role resolution continues to prefer verified Astrologer membership over the stored profile role.");
  assert.ok(route.includes('isAdminUser(user)') && route.includes('db.collection("smv_users").doc(uid).get()'));
  assert.ok(route.includes('db.collection("smv_astrologers").doc(uid).get()'));
  assert.ok(route.includes('db.collection("smv_astrologer").doc(uid).get()'));
  assert.ok(route.includes('where("uid", "==", uid)'));
  assert.ok(route.includes('where("publicId", "==", publicId)'));
  assert.ok(route.includes('!candidate.uid || String(candidate.uid) === uid'),
    "Astrologer profile ownership must remain bound to the authenticated UID.");
  assert.ok(!route.includes('Timing-Allow-Origin') && !route.includes('Server-Timing'),
    "Temporary timing headers must be removed from the account role endpoint.");
  assert.ok(!route.includes("measure(") && !route.includes("finishTiming"),
    "Temporary role timing wrappers must be removed.");
  const horoscopeAuthSource = read("public/horoscope/horoscope-auth.mjs");
  assert.ok(!horoscopeAuthSource.includes("smv-auth-timing") &&
    !horoscopeAuthSource.includes("recordAuthTiming") &&
    !horoscopeAuthSource.includes("smvAuthTimingPanel"),
    "Temporary mobile auth diagnostics must be removed.");
});


test("Customer Native Ratings & Reviews use photo cards and accessible gold star rows", () => {
  const customerPath = "smvcustomerproduction/src/main/java/in/smvastroservices/customer/AstroCustomerDashboard.java";
  const customer = read(customerPath);
  assert.match(customer, /JsonView\.fill\(kit, astrologerCard, publicProfile\)/);
  assert.match(customer, /kit\.addStars\(overallRating/);
  assert.match(customer, /kit\.addStars\(reviewBox/);
  assert.match(customer, /review\.optString\("review"/);
  const reviewStart = customer.indexOf("private void astrologerReviews");
  const reviewEnd = customer.indexOf("private EditText datePickerField", reviewStart);
  const reviewSection = customer.slice(reviewStart, reviewEnd);
  assert.ok(reviewStart >= 0 && reviewEnd > reviewStart);
  assert.doesNotMatch(reviewSection, /customerName|createdAt|updatedAt|reviewerName/,
    "Public review cards must not expose reviewer identity or timestamps.");

});

test("Astrologer Native ringtone uses the selected device ringtone, loops, and has bounded cleanup", () => {
  const paths = [
    "smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/AstroAstrologerDashboard.java"
  ];
  for (const path of paths) {
    const source = read(path);
    assert.match(source, /getActualDefaultRingtoneUri\(kit\.activity, RingtoneManager\.TYPE_RINGTONE\)/);
    assert.match(source, /USAGE_NOTIFICATION_RINGTONE/);
    assert.match(source, /setLooping\(true\)/);
    assert.match(source, /ringHandler\.postDelayed\(ringTimeout, 120_000L\)/);
    assert.match(source, /private void stopRing\(\)[\s\S]*?ringHandler\.removeCallbacks\(ringTimeout\)/);
  }
});

test("Astrologer incoming bookings and active sessions are grouped at the top of Live Sessions", () => {
  const paths = [
    "smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/AstroAstrologerDashboard.java"
  ];
  for (const path of paths) {
    const source = read(path);
    const start = source.indexOf("private void sessions() {");
    const end = source.indexOf("// ------------------------------------------------------------------ private chat", start);
    const sessions = source.slice(start, end);
    assert.ok(start >= 0 && end > start, path);
    assert.ok(sessions.indexOf("/live/bookings/pending") < sessions.indexOf("/live/sessions"));
    assert.ok(sessions.indexOf("Incoming Call/Chat Requests") < sessions.indexOf("Active & Recent Live Sessions"));
    assert.match(sessions, /isInFlight\(session\.optString\("state"\)\)/);
    assert.match(source, /private static boolean isInFlight\(String state\)/);
    assert.match(source, /private void showIncomingBooking\(JSONObject booking\)/);
    assert.match(source, /private void respondToLiveBooking\(String bookingId, boolean accept\)/);
    assert.match(source, /if \(room == null\) sessions\(\)/, "A new booking should open the Live Sessions request section immediately.");
    assert.match(source, /live\.booking\.pending/);
    const homeStart = source.indexOf("public void show() {");
    const homeEnd = source.indexOf("private void generic(", homeStart);
    const home = source.slice(homeStart, homeEnd);
    assert.doesNotMatch(home, /kit\.quiet\(\(\) -> \{\s*JSONArray sessions/);
    assert.match(home, /My Live Sessions/);
  }
});


test("Shared LiveRoom polling and delayed callbacks stop cleanly when a room is left", () => {
  const room = read("smvroleslive/src/main/java/in/smvastroservices/live/LiveRoom.java");
  assert.ok(room.includes("private volatile boolean stopped = false"));
  assert.ok(room.includes("AtomicBoolean recovering"));
  assert.ok(room.includes("recovering.compareAndSet(false, true)"));
  assert.ok(room.includes("AtomicBoolean loadingMessages"));
  assert.ok(room.includes("loadingMessages.compareAndSet(false, true)"));
  assert.ok(!room.includes("pollCounter"));
  assert.ok(room.includes("if (stopped) return;"));
  assert.ok(room.includes("pendingSignals.size() >= 128"));
});

test("Shared SSE and HTTP clients close connections and ignore stale listeners", () => {
  const events = read("smvroleslive/src/main/java/in/smvastroservices/live/SmvEvents.java");
  assert.ok(events.includes("generation++;"));
  assert.ok(events.includes("listener = null;"));
  assert.ok(events.includes("try (BufferedReader reader ="));
  assert.ok(events.includes("listener == target"));
  const api = read("smvroleslive/src/main/java/in/smvastroservices/live/SmvApi.java");
  assert.ok(api.includes("finally { c.disconnect(); }"));
  assert.ok(api.includes("try (java.io.OutputStream output = c.getOutputStream())"));
  assert.ok(api.includes("c.setUseCaches(false)"));
});

test("Native Activity teardown releases dashboards before workers and guards late UI tasks", () => {
  const paths = [
    "smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java",
    "smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java",
    "smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java"
  ];
  for (const path of paths) {
    const source = read(path);
    const destroyStart = source.indexOf("@Override protected void onDestroy()");
    const destroyEnd = source.indexOf("// ---- Host", destroyStart);
    const destroy = source.slice(destroyStart, destroyEnd);
    assert.ok(destroy.includes("leaveDashboards();"), path);
    assert.ok(destroy.indexOf("leaveDashboards();") < destroy.indexOf("worker.shutdownNow()"), path);
    assert.ok(destroy.includes("activityDestroyed = true;"), path);
    assert.ok(source.includes("if (activityDestroyed || action == null) return;"), path);
    assert.ok(source.includes("!activityDestroyed && !isFinishing() && !isDestroyed()"), path);
    const requestStart = source.indexOf("private JSONObject request(String address");
    const requestEnd = source.indexOf("private void task(String label", requestStart);
    const request = source.slice(requestStart, requestEnd);
    assert.ok(request.includes("finally {"), path);
    assert.ok(request.includes("connection.disconnect();"), path);
    assert.ok(request.includes("try (java.io.OutputStream output = connection.getOutputStream())"), path);
  }
  const kit = read("smvroleslive/src/main/java/in/smvastroservices/live/Kit.java");
  assert.ok(kit.includes("destroyed = true"));
  assert.ok(kit.includes("activity.isDestroyed()"));
  assert.ok(kit.includes("RejectedExecutionException"));
});

test("Large Customer, Astrologer and Admin lists render in bounded batches", () => {
  const customerPaths = [
    "smvcustomerproduction/src/main/java/in/smvastroservices/customer/AstroCustomerDashboard.java"
  ];
  for (const path of customerPaths) {
    const source = read(path);
    assert.ok(source.includes("private void renderAstrologerBatch(JSONArray list, int start, String privateChatPrice)"));
    assert.ok(source.includes("private void renderReviewBatch(JSONArray reviews, int start)"));
    assert.ok(source.includes("Math.min(start + 20"));
    assert.ok((source.match(/kit\.buttonOnce\(/g) || []).length >= 2);
    assert.ok(!/kit\.button\("மேலும்[^\n]*Load more/.test(source));
    assert.ok(source.includes("renderLiveBookingBatch(live, 0)"));
    assert.ok(source.includes("renderPrivateQuestionBatch(list, 0)"));
  }
  const astrologerPaths = [
    "smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/AstroAstrologerDashboard.java"
  ];
  for (const path of astrologerPaths) {
    const source = read(path);
    assert.ok(source.includes("renderPendingBookingBatch(list, 0)"));
    assert.ok(source.includes("renderIncomingBookingBatch(incoming, 0)"));
    assert.ok(source.includes("renderPrivateQuestionBatch(list, 0)"));
    assert.ok((source.match(/kit\.buttonOnce\(/g) || []).length >= 3);
    assert.ok(!/kit\.button\("மேலும்[^\n]*Load more/.test(source));
  }
  const adminPaths = [
    "smvadminproduction/src/main/java/in/smvastroservices/admin/AstroAdminDashboard.java"
  ];
  for (const path of adminPaths) {
    const source = read(path);
    assert.ok(source.includes("renderApplicationBatch(rows, reason, 0)"));
    assert.ok(source.includes("renderQualificationQuestionBatch(questions, 0)"));
    assert.ok(source.includes("renderAstrologerProfileBatch(list, 0)"));
    assert.ok((source.match(/kit\.buttonOnce\(/g) || []).length >= 3);
    assert.ok(!/kit\.button\("மேலும்[^\n]*Load more/.test(source));
    assert.ok(source.includes("renderOfferBatch(list, 0)"));
  }
});


test("WebRTC call teardown disposes native resources and ignores late SDP callbacks", () => {
  const voice = read("smvroleslive/src/main/java/in/smvastroservices/live/SmvVoice.java");
  assert.match(voice, /private volatile boolean remoteSet = false, closed = false/);
  assert.match(voice, /if \(closed \|\| peer != activePeer\) return/);
  assert.match(voice, /oldPeer\.close\(\)/);
  assert.match(voice, /oldPeer\.dispose\(\)/);
  assert.match(voice, /oldTrack\.dispose\(\)/);
  assert.match(voice, /oldSource\.dispose\(\)/);
  assert.match(voice, /oldFactory\.dispose\(\)/);
  assert.match(voice, /queuedIce\.clear\(\)/);
});

test("Pagination controls are one-shot to prevent duplicate cards on repeated taps", () => {
  const kit = read("smvroleslive/src/main/java/in/smvastroservices/live/Kit.java");
  assert.match(kit, /public Button buttonOnce\(String label, Runnable action\)/);
  assert.match(kit, /view\.setEnabled\(false\)/);
  assert.match(kit, /if \(!view\.isEnabled\(\) \|\| destroyed\) return/);
});


test("Three Native role apps disable automatic backup of local session preferences", () => {
  const manifests = [
    "smvcustomerproduction/src/main/AndroidManifest.xml",
    "smvastrologerproduction/src/main/AndroidManifest.xml",
    "smvadminproduction/src/main/AndroidManifest.xml"
  ];
  for (const path of manifests) {
    const manifest = read(path);
    assert.match(manifest, /android:allowBackup="false"/, path);
    assert.match(manifest, /android:usesCleartextTraffic="false"/, path);
  }
});


test("Shared Kit discards stale asynchronous work after navigation to another screen", () => {
  const kit = read("smvroleslive/src/main/java/in/smvastroservices/live/Kit.java");
  assert.match(kit, /private volatile long screenGeneration = 0L/);
  assert.match(kit, /private final ThreadLocal<Long> workGeneration/);
  assert.match(kit, /screenGeneration\+\+/);
  assert.match(kit, /private long currentGeneration\(\)/);
  assert.match(kit, /private void runWork\(long generation, Work work\)/);
  assert.match(kit, /generation != screenGeneration/);
  assert.match(kit, /runWork\(generation, work\)/);
  assert.match(kit, /generation == screenGeneration && !activity\.isFinishing\(\)/);
});


test("Three Native role app themes retain their assigned palettes", () => {
  const admin = read("smvadminproduction/src/main/java/in/smvastroservices/admin/NativeUi.java");
  const astrologer = read("smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeUi.java");
  const customer = read("smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeUi.java");
  assert.ok(admin.includes("#120E2B") || admin.includes("#120e2b"));
  assert.ok(astrologer.includes("#ECEFF3") || astrologer.includes("#eceff3"));
  assert.ok(customer.includes('PAGE_BG = Color.parseColor("#FFF7F9")'));
 });

test("Native role login offers Google sign-in without exposing Firebase implementation labels", () => {
  for (const path of [
    "smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java",
    "smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java",
    "smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java"
  ]) {
    const source = read(path);
    assert.ok(source.includes('button("Sign in with Google"'));
    assert.ok(source.includes("GoogleSignIn.start("));
    assert.ok(source.includes("signInWithIdp?key="));
    assert.ok(!source.includes('note("Firebase Authentication'));
    assert.ok(!source.includes('task("Firebase Login...'));
    assert.ok(!source.includes("Firebase    Load account data"));
    assert.ok(!source.includes('note("Firebase Authentication'));
    assert.ok(!source.includes('task("Firebase Login...'));
  }
});

test("The three Native role apps use the isolated role-only library", () => {
  const settings = read("settings.gradle");
  assert.ok(settings.includes('":smvroleslive"'));
  for (const module of ["smvcustomerproduction","smvastrologerproduction","smvadminproduction"]) {
    assert.ok(read(module + "/build.gradle").includes('project(":smvroleslive")'));
    assert.ok(read(module + "/build.gradle").includes("SMV_GOOGLE_WEB_CLIENT_ID"));
  }
});

test("Native arithmetic and Live room clocks preserve division operations after UI translation", () => {
  const customer = read("smvcustomerproduction/src/main/java/in/smvastroservices/customer/AstroCustomerDashboard.java");
  const astrologer = read("smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/AstroAstrologerDashboard.java");
  const admin = read("smvadminproduction/src/main/java/in/smvastroservices/admin/AstroAdminDashboard.java");
  const room = read("smvroleslive/src/main/java/in/smvastroservices/live/LiveRoom.java");
  assert.ok(customer.includes("total / rated"));
  assert.ok(customer.includes("Math.round(rupees * 100d) / 100d"));
  assert.ok(astrologer.includes("Math.round(v * 100d) / 100d"));
  assert.ok(admin.includes('optLong("minimumRechargeAmountPaise") / 100d'));
  assert.ok(admin.includes('optLong("bonusCreditAmountPaise") / 100d'));
  assert.ok(room.includes("left / 60000L"));
  assert.ok(room.includes("(left / 1000L)"));
});

test("Customer birth and booking date/time use native pickers with requested display formats", () => {
  const source = read("smvcustomerproduction/src/main/java/in/smvastroservices/customer/AstroCustomerDashboard.java");
  assert.ok(source.includes("new DatePickerDialog"));
  assert.ok(source.includes("new TimePickerDialog"));
  assert.ok(source.includes('"DD/MM/YYYY"'));
  assert.ok(source.includes('"HH:MM"'));
  assert.ok(source.includes("backendDate(f[1])"));
  assert.ok(source.includes("backendTime(f[2])"));
});

test("Approved Admin applications have no Approve or Reject controls", () => {
  const source = read("smvadminproduction/src/main/java/in/smvastroservices/admin/AstroAdminDashboard.java");
  const from = source.indexOf("private void renderApplicationBatch");
  const to = source.indexOf("private void review(", from);
  const render = source.slice(from, to);
  assert.ok(render.includes('if (!"approved".equals(status))'));
  assert.ok(render.includes('kit.boxButton(box, "Approve"'));
  assert.ok(render.includes('kit.boxButton(box, "Reject"'));
});

test("Native Live Chat transcript and composer are expanded and use a five-star review picker", () => {
  const source = read("smvroleslive/src/main/java/in/smvastroservices/live/LiveRoom.java");
  assert.ok(source.includes("messagesView.setMinHeight(kit.dp(300))"));
  assert.ok(source.includes("input = kit.multiline("));
  assert.ok(source.includes("input.setMinLines(3)"));
  assert.ok(source.includes("kit.starPicker("));
  assert.ok(source.includes("Incoming Live "));
});

test("Astrologer device ringtone covers both immediate Live and scheduled Book Call/Chat requests", () => {
  const source = read("smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/AstroAstrologerDashboard.java");
  assert.ok(source.includes("RingtoneManager.getActualDefaultRingtoneUri"));
  assert.ok(source.includes('"live.booking.pending".equals(type)'));
  assert.ok(source.includes("scheduleScheduledBookingPoll()"));
  assert.ok(source.includes('api.get("/astrologer/appointments")'));
  assert.ok(source.includes('startRing();'));
  assert.ok(source.includes("scheduledPollHandler.removeCallbacks(scheduledPoll)"));
});


test("Native sign-in displays Email above Google and normalizes Firebase credential errors", () => {
  for (const [module, pkg] of [
    ["smvcustomerproduction","customer"],
    ["smvastrologerproduction","astrologer"],
    ["smvadminproduction","admin"]
  ]) {
    const source = read(module + "/src/main/java/in/smvastroservices/" + pkg + "/NativeRoleActivity.java");
    const start = source.indexOf("private void showHome(String status)");
    const end = source.indexOf("\n    private void ", start + 10);
    const home = source.slice(start, end);
    assert.ok(home.indexOf('button("Sign in with Email"') < home.indexOf('button("Sign in with Google"'), pkg);
    assert.ok(source.includes("friendlyHttpError(JSONObject payload, int httpCode)"), pkg);
    assert.ok(source.includes('case "INVALID_LOGIN_CREDENTIALS":'), pkg);
    assert.ok(source.includes("Email or password is incorrect."), pkg);
    assert.ok(!source.includes('json.optString("error", json.optString("message"'), pkg);
    assert.ok(source.includes("RejectedExecutionException"), pkg);
  }
});

test("Google button uses the explicit Credential Manager Sign-in-with-Google option", () => {
  const source = read("smvroleslive/src/main/java/in/smvastroservices/live/GoogleSignIn.java");
  assert.ok(source.includes("GetSignInWithGoogleOption"));
  assert.ok(source.includes("new GetSignInWithGoogleOption.Builder(webClientId).build()"));
  assert.ok(!source.includes("new GetGoogleIdOption.Builder"));
  assert.ok(source.includes("!activity.isFinishing() && !activity.isDestroyed()"));
  assert.ok(source.includes("Log.w(TAG"));
});

test("Admin role mismatch remains server-authorized and explains Customer role without granting access", () => {
  const admin = read("smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java");
  assert.ok(admin.includes('get(AUTHZ, token)'));
  assert.ok(admin.includes('if ("admin".equals(role)) openDashboard("admin"'));
  assert.ok(admin.includes("This account has Customer access, not Admin access."));
  assert.ok(!admin.includes('if ("customer".equals(role)) openDashboard("admin"'));
});

test("Customer and Astrologer built-in launcher icons use premium in-APK vector resources", () => {
  const resources = [
    ["smvcustomerproduction","smv_customer_launcher"],
    ["smvastrologerproduction","smv_astrologer_launcher"]
  ];
  for (const [module, icon] of resources) {
    const manifest = read(module + "/src/main/AndroidManifest.xml");
    const adaptive = read(module + "/src/main/res/mipmap-anydpi-v26/" + icon + ".xml");
    const foreground = read(module + "/src/main/res/drawable/" + icon + "_foreground.xml");
    const background = read(module + "/src/main/res/drawable/" + icon + "_background.xml");
    const legacy = read(module + "/src/main/res/mipmap/" + icon + ".xml");
    assert.ok(manifest.includes('@mipmap/' + icon));
    assert.ok(adaptive.includes('@drawable/' + icon + '_foreground'));
    assert.ok(adaptive.includes('@drawable/' + icon + '_background'));
    assert.ok(foreground.includes('<path'));
    assert.ok(foreground.includes('android:pathData='));
    assert.ok(background.includes('<path'));
    assert.ok(legacy.includes('android:pathData='));
    assert.ok(!foreground.includes('data:image/'));
    const monochrome = read(module + "/src/main/res/drawable/" + icon + "_monochrome.xml");
    assert.ok(monochrome.includes('<vector'));
    assert.ok(monochrome.includes('android:pathData='));
  }
  const adminManifest = read("smvadminproduction/src/main/AndroidManifest.xml");
  assert.ok(adminManifest.includes("@mipmap/smv_admin_launcher"));
});


test("Firebase native Google ID-token exchange uses the documented native request URI", () => {
  for (const [module, pkg] of [
    ["smvcustomerproduction","customer"],
    ["smvastrologerproduction","astrologer"],
    ["smvadminproduction","admin"]
  ]) {
    const source = read(module + "/src/main/java/in/smvastroservices/" + pkg + "/NativeRoleActivity.java");
    assert.ok(source.includes('.put("requestUri", "http://localhost")'), pkg);
    assert.ok(!source.includes('.put("requestUri", "https://smvastroservices.in/")'), pkg);
    assert.ok(source.includes('signInWithIdp?key='), pkg);
  }
  const google = read("smvroleslive/src/main/java/in/smvastroservices/live/GoogleSignIn.java");
  assert.ok(google.includes("error.getClass().getSimpleName()"));
});


test("All three role APKs guard Dashboard UI startup and sanitize Native task exceptions", () => {
  for (const [module, pkg] of [
    ["smvcustomerproduction","customer"],
    ["smvastrologerproduction","astrologer"],
    ["smvadminproduction","admin"]
  ]) {
    const source = read(module + "/src/main/java/in/smvastroservices/" + pkg + "/NativeRoleActivity.java");
    assert.ok(source.includes("catch (RuntimeException | LinkageError error)"), pkg + " dashboard/UI guard");
    assert.ok(source.includes("Native screen initialization failed."), pkg + " diagnostic log");
    assert.ok(source.includes("UserMessages.fromException(error)"), pkg + " safe task errors");
    assert.ok(source.includes("Please tap Refresh Dashboard or reopen the app."), pkg + " recovery message");
  }
  const admin = read("smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java");
  const astrologer = read("smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java");
  assert.ok(admin.includes("Admin dashboard could not be initialized."));
  assert.ok(astrologer.includes("Astrologer dashboard could not be initialized."));
  assert.ok(astrologer.includes("Live updates could not be connected."));
});

test("Razorpay cancel/failure payloads are converted to safe customer messages", () => {
  const messages = read("smvroleslive/src/main/java/in/smvastroservices/live/UserMessages.java");
  const customer = read("smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java");
  const dashboard = read("smvcustomerproduction/src/main/java/in/smvastroservices/customer/AstroCustomerDashboard.java");
  assert.ok(messages.includes("public static String payment(String raw, int sdkCode)"));
  assert.ok(messages.includes("Payment was cancelled. You can try again whenever you are ready."));
  assert.ok(messages.includes("If money was deducted, check your wallet before trying again."));
  assert.ok(customer.includes("cb.onFailure(UserMessages.payment(description, code))"));
  assert.ok(customer.includes("callback.onFailure(UserMessages.payment(error.getMessage(), 0))"));
  assert.ok(dashboard.includes("kit.say(UserMessages.payment(message, 0))"));
  assert.ok(!dashboard.includes('kit.say("Payment : " + message)'));
});

test("Shared API and dashboard tasks never expose raw nested JSON errors", () => {
  const messages = read("smvroleslive/src/main/java/in/smvastroservices/live/UserMessages.java");
  const api = read("smvroleslive/src/main/java/in/smvastroservices/live/SmvApi.java");
  const kit = read("smvroleslive/src/main/java/in/smvastroservices/live/Kit.java");
  assert.ok(api.includes("UserMessages.friendly(rawMessage, code"));
  assert.ok(kit.includes("UserMessages.fromException(error)"));
  assert.ok(messages.includes('looksStructured(original)'));
  assert.ok(messages.includes("BAD_REQUEST_ERROR"));
  assert.ok(messages.includes("PAYMENT_ERROR"));
});

test("Settings renderer parses stringified JSON into cards and hides audit identity fields", () => {
  const source = read("smvroleslive/src/main/java/in/smvastroservices/live/JsonView.java");
  assert.ok(source.includes("Object value = structured(raw)"));
  assert.ok(source.includes("structuredValues.put(key, value)"));
  assert.ok(source.includes("private static Object structured(Object value)"));
  assert.ok(source.includes('lower.equals("updatedby")'));
  assert.ok(source.includes('lower.equals("createdby")'));
  assert.ok(source.includes('lower.contains("firebase")'));
  assert.ok(source.includes('lower.contains("error")'));
  assert.ok(source.includes('lower.equals("metadata")'));
  assert.ok(source.includes("|| hidden(key)"));
  assert.ok(source.includes("private static String summarize(JSONObject object)"));
  assert.ok(source.includes("Object rawValue = structured(o.opt(key))"));
  assert.ok(!source.includes('kit.addParagraph(box, clean(o.optString(key))'));
});


test("The four-app Native signed release workflow builds and bundles ASTRO, CUSTOMER, ASTROLOGER and ADMIN", () => {
  const aggregate = read(".github/workflows/build-all-smv-native-apks.yml");
  assert.ok(aggregate.includes("Build and bundle four SMV Native signed Android APKs"));
  assert.ok(!aggregate.includes("pull_request:"));
  assert.ok(aggregate.includes("smvastroproduction"));
  assert.ok(!aggregate.includes("smvlive/**"));
  assert.ok(aggregate.includes("app_key: astro"));
  for (const module of ["smvastroproduction","smvcustomerproduction","smvastrologerproduction","smvadminproduction"]) {
    assert.ok(aggregate.includes("module: " + module));
  }
  assert.ok(aggregate.includes("All four permanent signing secrets must be configured"));
  assert.ok(aggregate.includes("SMV-NATIVE-ANDROID-FOUR-APPS.zip"));
  assert.ok(aggregate.includes("needs: build"));

  const astroWorkflow = read(".github/workflows/build-smv-astro-production-apk.yml");
  assert.ok(astroWorkflow.includes("workflow_dispatch:"));
  assert.ok(!astroWorkflow.includes("pull_request:"));
  assert.ok(!astroWorkflow.includes("fix/native-astro-duplicate-profile-fields-20261214"), "The combined four-app workflow owns this branch build.");
});


test("Unrelated Storage and Service Worker regression is not part of Native role APK pull-request checks", () => {
  const workflow = read(".github/workflows/storage-and-safe-sw-updates.yml");
  assert.ok(!workflow.includes("pull_request:"));
  assert.ok(workflow.includes("workflow_dispatch:"));
  assert.ok(workflow.includes("branches: [main]"));
});

test("Android release dependency resolution prefers the Google Maven Central mirror and retains Maven Central fallback", () => {
  const settings = read("settings.gradle");
  const start = settings.indexOf("dependencyResolutionManagement");
  const end = settings.indexOf("rootProject.name", start);
  const repositories = settings.slice(start, end);
  assert.ok(repositories.includes("https://maven-central.storage-download.googleapis.com/maven2/"));
  assert.ok(repositories.includes("mavenCentral()"));
  assert.ok(repositories.indexOf("GoogleMavenCentralMirror") < repositories.indexOf("mavenCentral()"));
});
