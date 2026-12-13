import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const hostPath = "smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java";
const astrologerPath = "smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroAstrologerDashboard.java";
const customerPath = "smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroCustomerDashboard.java";

test("SMV ASTRO Native home exposes Google sign-in and exchanges the token with Firebase", () => {
  const host = read(hostPath);
  const home = host.slice(host.indexOf("private void showHome("), host.indexOf("private void showCustomerForm("));
  assert.match(home, /googleButton\("Continue with Google/);
  assert.match(home, /googleLogin\(\)/);
  assert.match(host, /AstroNativeGoogleSignIn\.start\(this, BuildConfig\.SMV_GOOGLE_WEB_CLIENT_ID/);
  assert.match(host, /signInWithIdp\?key=/);
  assert.match(host, /api\.adoptAuth\(auth, authenticatedEmail\)/);
  const helper = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroNativeGoogleSignIn.java");
  assert.match(helper, /GetSignInWithGoogleOption/);
  assert.match(helper, /GoogleIdTokenCredential/);
  const gradle = read("smvastroproduction/build.gradle");
  assert.match(gradle, /androidx\.credentials:credentials:1\.3\.0/);
  assert.match(gradle, /googleid:1\.1\.1/);
});

test("SMV ASTRO dashboard brand and Dashboard heading are horizontally centered", () => {
  const ui = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeUi.java");
  const start = ui.indexOf("public static void addHeader");
  const end = ui.indexOf("public static void styleLabel", start);
  assert.ok(start >= 0 && end > start);
  const header = ui.slice(start, end);
  assert.match(header, /setGravity\(android\.view\.Gravity\.CENTER_HORIZONTAL\)/);
  assert.match(header, /brand\.setGravity\(android\.view\.Gravity\.CENTER\)/);
  assert.match(header, /heading\.setGravity\(android\.view\.Gravity\.CENTER\)/);
  assert.match(header, /ViewGroup\.LayoutParams\.MATCH_PARENT/);
  assert.match(header, /detail\.setGravity\(android\.view\.Gravity\.CENTER\)/);
});

test("SMV ASTRO Native buttons, cards and blank status area are compact", () => {
  const ui = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeUi.java");
  assert.match(ui, /setMinHeight\(dp\(button,44\)\)/);
  assert.match(ui, /setMinHeight\(dp\(view,44\)\)/);
  assert.match(ui, /styleGoogleButton/);
  const host = read(hostPath);
  assert.match(host, /view\.setMinHeight\(dp\(48\)\)/);
  assert.match(host, /message\.setVisibility\(android\.view\.View\.GONE\)/);
  assert.match(host, /message\.setVisibility\(value\.isEmpty\(\) \? android\.view\.View\.GONE : android\.view\.View\.VISIBLE\)/);
});

test("Native Google sign-in matches the gold action buttons and Astrologer Bio is multiline", () => {
  const ui = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeUi.java");
  assert.match(ui, /styleGoogleButton\(Button button\)\{styleButton\(button\);\}/);
  const host = read(hostPath);
  const bioStart = host.indexOf('bio = field("Professional Bio"');
  const bioEnd = host.indexOf('languages = field("Languages"', bioStart);
  assert.ok(bioStart >= 0 && bioEnd > bioStart);
  const bioField = host.slice(bioStart, bioEnd);
  assert.match(bioField, /setSingleLine\(false\)/);
  assert.match(bioField, /setMinLines\(5\)/);
  assert.match(bioField, /TYPE_TEXT_FLAG_MULTI_LINE/);
  assert.match(bioField, /setMinHeight\(dp\(124\)\)/);
});

test("Customer Astrologer profile actions are compact and Live modes respect public availability", () => {
  const source = read(customerPath);
  const start = source.indexOf("private void addConsultationActions");
  const end = source.indexOf("private LinearLayout compactActionRow", start);
  assert.ok(start >= 0 && end > start);
  const actions = source.slice(start, end);
  assert.match(actions, /"online"\.equalsIgnoreCase\(a\.optString\("availabilityStatus", "offline"\)\)/);
  assert.match(actions, /online && a\.optBoolean\("liveCallEnabled", false\)/);
  assert.match(actions, /online && a\.optBoolean\("liveChatEnabled", false\)/);
  assert.match(actions, /compactActionRow\(details\)/);
  assert.match(actions, /addCompactActionButton\(bookingActions, "Book Call \/ Chat"/);
  assert.match(actions, /addCompactActionButton\(bookingActions, "Private Chat"/);
  assert.match(actions, /addCompactActionButton\(reviewActions, "Ratings & Reviews"/);
  assert.doesNotMatch(source, /Open Profile/);
  assert.doesNotMatch(source, /private void astrologerActions/);
});

test("Astrologer Details owns Live service toggles; status is automatic and Busy is not selectable", () => {
  const source = read(astrologerPath);
  assert.match(source, /Astrologer Details & Availability/);
  assert.match(source, /renderAvailabilityControls\(availability\)/);
  const start = source.indexOf("private void renderAvailabilityControls");
  const end = source.indexOf("// -------------------------", start);
  assert.ok(start >= 0 && end > start);
  const controls = source.slice(start, end);
  assert.match(controls, /kit\.choice\("Live Call", "ON", "OFF"\)/);
  assert.match(controls, /kit\.choice\("Live Chat", "ON", "OFF"\)/);
  assert.doesNotMatch(controls, /kit\.choice\("Status"/);
  assert.doesNotMatch(controls, /"busy", "offline"/);
  assert.match(controls, /callEnabled \|\| chatEnabled \? "online" : "offline"/);
  assert.match(controls, /"Busy \(automatic\)"/);
  const home = source.slice(source.indexOf("public void show()"), source.indexOf("private void generic"));
  assert.doesNotMatch(home, /Set Online, Busy or Offline/);
  assert.doesNotMatch(home, /My Public Profile/);
});

test("Astrologer Details removes generated Reference fields and renders Bio without a vertical quote bar", () => {
  const source = read(astrologerPath);
  const start = source.indexOf("private void profileSummary()");
  const end = source.indexOf("private void addAstrologerProfileRows", start);
  assert.ok(start >= 0 && end > start);
  const profile = source.slice(start, end);
  assert.match(profile, /visibleProfile\.remove\("profileDescription"\)/);
  assert.match(profile, /removeProfileReferenceFields\(visibleProfile\)/);
  assert.match(profile, /addPlainBiography\(visibleBiography\)/);
  const helperStart = source.indexOf("private static void removeProfileReferenceFields");
  const helperEnd = source.indexOf("private void addAstrologerProfileRows", helperStart);
  const helpers = source.slice(helperStart, helperEnd);
  assert.match(helpers, /key\.endsWith\("Id"\)/);
  assert.match(helpers, /normalized\.endsWith\("_id"\)/);
  assert.match(helpers, /"reference"\.equals\(normalized\)/);
  assert.match(helpers, /body\.setText\(value\)/);
  assert.match(helpers, /kit\.heading\("Bio"\)/);
  assert.doesNotMatch(helpers, /kit\.note\("Bio"\)/);
  assert.doesNotMatch(helpers, /kit\.addParagraph/);
  const rowsStart = source.indexOf("private void addAstrologerProfileRows");
  const rowsEnd = source.indexOf("private static String profileLanguages", rowsStart);
  assert.ok(rowsStart >= 0 && rowsEnd > rowsStart);
  const rows = source.slice(rowsStart, rowsEnd);
  assert.match(rows, /firstProfilePrice\(profile, "callPricePerMinute", "pricePerMinute", "callRatePerMinute"\)/);
  assert.match(rows, /firstProfilePrice\(profile, "chatPricePerMinute", "liveChatPricePerMinute", "chatRatePerMinute"\)/);
  assert.match(rows, /Private Chat Price: /);
  assert.match(rows, /\\nChat Price: /);
});

test("Astrologer Public Profile omits Approval and Quiz Status and hides both setup URLs in Qualification", () => {
  const source = read(astrologerPath);
  const profileStart = source.indexOf("private void profileSummary()");
  const profileEnd = source.indexOf("private void renderAvailabilityControls", profileStart);
  assert.ok(profileStart >= 0 && profileEnd > profileStart);
  const profile = source.slice(profileStart, profileEnd);
  assert.doesNotMatch(profile, /Approval & Quiz Status/);
  assert.doesNotMatch(profile, /qualification-config/);
  const qualificationStart = source.indexOf("private void qualification()");
  const qualification = source.slice(qualificationStart, profileStart);
  assert.match(qualification, /visible\.remove\("formUrl"\)/);
  assert.match(qualification, /visible\.remove\("syncWebAppUrl"\)/);
});

test("Astrologer withdrawal screen uses ₹300 minimum", () => {
  const source = read(astrologerPath);
  assert.match(source, /numberField\("Withdrawal amount \(₹\) • Minimum ₹300", "300"\)/);
  assert.match(source, /if \(v < 300\)/);
});

test("Customer My Reviews renders the submitted ratings and messages", () => {
  const source = read(customerPath);
  assert.match(source, /private void myReviews\(\)/);
  assert.match(source, /api\.get\("\/customer\/reviews"\)/);
  assert.match(source, /renderCustomerReviewBatch\(reviews, 0\)/);
  assert.match(source, /optString\("review"/);
  assert.match(source, /addStars\(box/);
  assert.match(source, /addRow\(box, "Status", status, null\)/);
  assert.doesNotMatch(source, /generic\("My Reviews", "\/customer\/reviews"\)/);
});

test("Customer Consult and Astrologer Public Profile render one normalized biography", () => {
  const profile = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroNativeProfileView.java");
  assert.match(profile, /first\(source, "profileDescription", "bio", "about", "description"\)/);
  assert.match(profile, /"bio".equals\(key\)/);
  assert.match(profile, /"about".equals\(key\)/);
  assert.match(read(customerPath), /singleBiography\(a\)/);
  assert.match(read(astrologerPath), /singleBiography\(mine\)/);
});

test("Customer Astrologer cards show real languages, status and rating together without IDs or Bio quote bar", () => {
  const source = read(customerPath);
  const listStart = source.indexOf("private void renderAstrologerBatch");
  const listEnd = source.indexOf("private void addConsultationActions", listStart);
  const list = source.slice(listStart, listEnd);
  assert.match(list, /"languages", "spokenLanguages", "language"/);
  assert.match(list, /addStatusAndRatingRow\(astrologerCard, a\)/);
  assert.match(list, /addLanguagesRow\(astrologerCard, a\)/);
  assert.match(list, /addBioSection\(astrologerCard, a\)/);
  assert.match(source, /private static String languagesText\(JSONObject source\)/);
  assert.match(source, /values\.optString\(i, ""\)/);
  assert.match(source, /private void addStatusAndRatingRow/);
  assert.match(source, /ratingStars\(average\)/);
  assert.match(source, /body\.setText\(bio\)/);
  assert.doesNotMatch(source, /kit\.addParagraph\(.*bio/);
});


test("Customer directory shows the whole profile immediately without an Open Profile step", () => {
  const source = read(customerPath);
  const start = source.indexOf("private void renderAstrologerBatch");
  const end = source.indexOf("private void addConsultationActions", start);
  assert.ok(start >= 0 && end > start);
  const cards = source.slice(start, end);
  assert.match(cards, /addStatusAndRatingRow\(astrologerCard, a\)/);
  assert.match(cards, /addSessionCountRow\(astrologerCard, a\)/);
  assert.match(cards, /addLanguagesRow\(astrologerCard, a\)/);
  assert.match(cards, /addPriceBoxes\(astrologerCard, a, privateChatPrice\)/);
  assert.match(cards, /addBioSection\(astrologerCard, a\)/);
  assert.match(cards, /addConsultationActions\(astrologerCard, a\)/);
  assert.doesNotMatch(source, /Open Profile/);
});

test("Customer Astrologer prices appear as three equal boxes in Call, Chat, Private Chat order", () => {
  const source = read(customerPath);
  const start = source.indexOf("private void addPriceBoxes");
  const end = source.indexOf("private static String ratingStars", start);
  assert.ok(start >= 0 && end > start);
  const prices = source.slice(start, end);
  const call = prices.indexOf('addPriceBox(row, "Call Price"');
  const chat = prices.indexOf('addPriceBox(row, "Chat Price"');
  const privateChat = prices.indexOf('addPriceBox(row, "Private Chat Price"');
  assert.ok(call >= 0 && chat > call && privateChat > chat);
  assert.match(prices, /new String\[\]\{"callPricePerMinute", "pricePerMinute", "callRatePerMinute"\}/);
  assert.match(prices, /new String\[\]\{"chatPricePerMinute", "liveChatPricePerMinute", "chatRatePerMinute"\}/);
  assert.match(prices, /firstPrice\(privatePrice, new String\[\]\{"privateChatPrice"\}, ""\)/);
  assert.match(prices, /0, android\.view\.ViewGroup\.LayoutParams\.WRAP_CONTENT, 1f/);
});

test("Customer Astrologer status boxes use distinct Online green, Offline red and Busy orange fills", () => {
  const source = read(customerPath);
  const start = source.indexOf("private void addStatusAndRatingRow");
  const end = source.indexOf("private void addSessionCountRow", start);
  const status = source.slice(start, end);
  assert.match(status, /"online"\.equalsIgnoreCase\(rawStatus\)/);
  assert.match(status, /"busy"\.equalsIgnoreCase\(rawStatus\)/);
  assert.match(status, /Color\.rgb\(218, 242, 222\)/);
  assert.match(status, /Color\.rgb\(255, 225, 225\)/);
  assert.match(status, /Color\.rgb\(255, 237, 210\)/);
  assert.match(status, /statusBox\.setBackground\(statusBackground\)/);
});

test("Start Session Count is one horizontal line and includes total started sessions", () => {
  const source = read(customerPath);
  assert.match(source, /row\.setText\("Start Session Count: " \+ count\)/);
  assert.match(source, /source\.optInt\("totalSessionCount",\s*source\.optInt\("startedSessionCount", 0\)\)/);
});

test("SMV ASTRO heading uses the full corrected brand name without the diamond mark", () => {
  const ui = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeUi.java");
  assert.ok(ui.includes('brand.setText("SRI MADURAI VEERAIAH ASTRO")'));
  assert.doesNotMatch(ui, /✦\s*SMV ASTRO/);
});


test("All Native ASTRO astrologer profile screens collapse Bio, Expertise and Experience aliases", () => {
  const profile = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroNativeProfileView.java");
  assert.match(profile, /first\(source, "profileDescription", "bio", "about", "description"\)/);
  assert.match(profile, /first\(source, "expertise", "specialization", "speciality", "specialty"\)/);
  assert.match(profile, /firstValue\(source, "experience", "experienceYears", "yearsOfExperience", "yearsExperience"\)/);
  assert.match(profile, /isBiographyAlias\(key\) \|\| isExpertiseAlias\(key\) \|\| isExperienceAlias\(key\)/);
  assert.match(profile, /"specialization".equals\(key\)/);
  assert.match(profile, /"experienceYears".equals\(key\)/);

  const customer = read(customerPath);
  const astrologer = read(astrologerPath);
  const admin = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroAdminDashboard.java");
  assert.match(customer, /singleBiography\(a\)/);
  assert.match(astrologer, /singleBiography\(mine\)/);
  const adminStart = admin.indexOf("private void renderApplicationBatch");
  const adminEnd = admin.indexOf("private void review", adminStart);
  assert.ok(adminStart >= 0 && adminEnd > adminStart);
  const applicationCards = admin.slice(adminStart, adminEnd);
  assert.match(applicationCards, /AstroNativeProfileView\.singleBiography\(application\)/);
  assert.match(applicationCards, /JsonView\.card\(kit, visibleApplication\)/);
  assert.doesNotMatch(applicationCards, /JsonView\.card\(kit, application\)/);
});
