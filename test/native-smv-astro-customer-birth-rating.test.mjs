import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const customer = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroCustomerDashboard.java");
const astrologer = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroAstrologerDashboard.java");
const api = read("smvlive/src/main/java/in/smvastroservices/live/SmvApi.java");
const publicRoute = read("cloudflare/backend-api/src/legacy-route-parity-gap-routes.mjs");
const publicTest = read("cloudflare/backend-api/test/legacy-route-parity-gap-routes.test.mjs");
const server = read("server.js");
const activity = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java");
const web = read("smvastro.mjs");
const liveService = read("live-session-service.js");
const d1LiveService = read("shared/backend-platform/d1-live-session-service.mjs");

test("Birth Date accepts DD/MM/YYYY, validates real calendar dates and sends ISO YYYY-MM-DD", () => {
  assert.ok(customer.includes('value.substring(6, 10)'));
  assert.ok(customer.includes('value.substring(3, 5)'));
  assert.ok(customer.includes('value.substring(0, 2)'));
  assert.ok(customer.includes('parser.setLenient(false)'));
  assert.ok(customer.includes('ParsePosition position = new ParsePosition(0)'));
  assert.ok(customer.includes('validateBirthDateNotFuture(birthDate)'));
  assert.ok(customer.includes('Date of Birth cannot be in the future.'));
});
test("Time of Birth accepts HH:MM and HH:MM:SS and normalizes to HH:MM", () => {
  assert.ok(customer.includes('value.substring(0, 5)'));
  assert.ok(customer.includes('Enter a valid 24-hour time in HH:MM format.'));
  assert.ok(customer.includes('.put("birthTime", birthTime)'));
  const timeField = customer.slice(customer.indexOf("private EditText timePickerField"), customer.indexOf("private String backendDate"));
  assert.match(timeField, /kit\.field\(label, "HH:MM", false\)/);
});
test("Public Astrologer directory returns approved-review average and count", () => {
  assert.ok(publicRoute.includes("collectionPath: 'smv_reviews'"));
  assert.ok(publicRoute.includes("review.approved === true || String(review.status || '').toLowerCase() === 'approved'"));
  assert.ok(publicRoute.includes('entry.total += Math.max(0, Math.min(5, ratingValue))'));
  assert.ok(publicRoute.includes('reviewCount: summary.reviewCount, averageRating: summary.total / summary.reviewCount'));
  assert.ok(publicTest.includes('approved-review average and count for list cards'));
});
test("Render public Astrologer directory supplies approved-review average and count to Native APK", () => {
  const start = server.indexOf('app.get("/public/astrologers"');
  const end = server.indexOf("\n});", start);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);
  assert.match(route, /smv_reviews"\)\.orderBy\("createdAt",\s*"desc"\)\.limit\(1000\)\.get\(\)/);
  assert.match(route, /review\.approved === true \|\| String\(review\.status \|\| ""\)\.toLowerCase\(\) === "approved"/);
  assert.match(route, /averageRating:typeof rating==="number"\?rating:0,reviewCount,ratingCount:reviewCount/);
  assert.match(route, /const rating = summary && summary\.reviewCount > 0/);
  assert.match(publicRoute, /const storedCount = \[value\.reviewCount, value\.ratingCount, value\.reviewsCount\]/);
  assert.match(publicRoute, /Number\.isSafeInteger\(count\) && count > 0/);
  assert.match(publicRoute, /const storedRating = \[value\.rating, value\.averageRating\]/);
});
test("Consult an Astrologer list shows the rating beside the availability status", () => {
  assert.ok(customer.includes('addStatusAndRatingRow(astrologerCard, a)'));
  assert.ok(customer.includes('ratingStars(average)'));
  assert.ok(customer.includes('source.optDouble("rating", Double.NaN)'));
  assert.ok(customer.includes('source.optInt("reviewCount", 0)'));
  assert.ok(customer.includes('if (reviewCount == 0) reviewCount = Math.max(0, source.optInt("ratingCount", 0))'));
});
test("Native review messages render without the vertical quote accent bar", () => {
  const astroCustomer = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroCustomerDashboard.java");
  const customerApp = read("smvcustomerproduction/src/main/java/in/smvastroservices/customer/AstroCustomerDashboard.java");
  const astroRole = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroAstrologerDashboard.java");
  const customerRole = read("smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/AstroAstrologerDashboard.java");
  const kit = read("smvlive/src/main/java/in/smvastroservices/live/Kit.java");
  const rolesKit = read("smvroleslive/src/main/java/in/smvastroservices/live/Kit.java");
  for (const source of [astroCustomer, customerApp]) assert.ok(source.includes("kit.addPlainParagraph(reviewBox,"));
  for (const source of [astroRole, customerRole]) assert.ok(source.includes("kit.addPlainParagraph(box,"));
  for (const source of [kit, rolesKit]) {
    assert.match(source, /public void addPlainParagraph\(LinearLayout box, String text\)/);
  }
});
test("Native ASTRO user interface is English-only and Login/Register copy is provider-neutral", () => {
  assert.doesNotMatch(activity, /[\u0B80-\u0BFF]/);
  assert.doesNotMatch(activity, /Firebase Authentication|Firebase Login|Firebase account verified|Firebase server-side Admin authorization/i);
  assert.ok(activity.includes('note("Secure account sign-in")'));
  assert.ok(activity.includes('googleButton("Continue with Google"'));
});

test("Historical approved ratings remain visible when the detailed review endpoint returns no rows", () => {
  assert.match(customer, /final double average = rated > 0 \? total \/ rated[\s\S]*astrologer\.optDouble\("rating", astrologer\.optDouble\("averageRating", 0d\)\)/);
  assert.match(customer, /response\.optInt\("reviewCount",\s*astrologer\.optInt\("reviewCount", astrologer\.optInt\("ratingCount", 0\)\)\)/);
  assert.ok(customer.includes("Historical approved rating is included above."));
  assert.match(web, /const avg=liveSummary\.avg\|\|clampRating\(a\.rating\|\|a\.averageRating\)/);
  assert.match(web, /a\.reviewCount\|\|a\.ratingCount/);
});

test("Astrologer Start Session Count includes previously completed sessions and is not the Busy counter", () => {
  assert.match(server, /liveSessionService\.countStartedSessionsForAstrologer\(d\.id\)/);
  assert.match(server, /totalSessionCount/);
  assert.match(liveService, /async function countStartedSessionsForAstrologer\(astrologerUid\)/);
  assert.match(liveService, /if \(!sessionHistoryDb \|\| sessionHistoryDb === db\)/);
  assert.match(liveService, /\.count\(\)\.get\(\)/);
  assert.match(liveService, /historyArchivedToSecondary/);
  assert.match(d1LiveService, /async function listStartedSessionCountsForAstrologers/);
  assert.match(d1LiveService, /started_at_ms IS NOT NULL AND started_at_ms>0/);
  assert.match(publicRoute, /listStartedSessionCountsForAstrologers/);
  assert.match(customer, /row\.setText\("Start Session Count: " \+ count\)/);
  assert.match(customer, /source\.optInt\("totalSessionCount"/);
});

test("Website and Native directory receive the Start Session Count in a single line", () => {
  assert.match(web, /Start Session Count:<\/b>/);
  assert.match(web, /a\.totalSessionCount\|\|0/);
  assert.match(server, /totalSessionCount,/);
  assert.match(customer, /Start Session Count: /);
});

test("Every Native Customer Place of Birth field shows live online suggestions in an inline list and accepts manual entry", () => {
  assert.match(customer, /EditText place = onlineLocationField\("Place of birth"\)/);
  assert.match(customer, /private EditText onlineLocationField\(String label\)/);
  assert.match(customer, /AutoCompleteTextView place = new AutoCompleteTextView/);
  assert.match(customer, /place\.setThreshold\(2\)/);
  assert.match(customer, /api\.getPublic\("\/api\/locations\/search\?q="/);
  assert.match(customer, /Uri\.encode\(query\)/);
  assert.match(customer, /suggestionsList\.addView\(option, optionParams\)/);
  assert.match(customer, /option\.setOnClickListener/);
  assert.match(customer, /choosePlace\.accept\(suggestion\)/);
  assert.match(customer, /Manual entry is accepted/);
  assert.doesNotMatch(customer, /Choose a valid Place of Birth from the online suggestions/);
  assert.doesNotMatch(customer, /!Boolean\.TRUE\.equals\(f\[3\]\.getTag\(\)\)/);
  assert.doesNotMatch(customer, /NativeOfflinePlaceSearch|NativeOfflinePlaceDatabase/);
});

test("Online location search is debounced, ignores stale results, tries both backends and allows manual typing", () => {
  assert.match(customer, /handler\.postDelayed\(pendingSearch\[0\], 350L\)/);
  assert.match(customer, /generation != requestGeneration\[0\]/);
  assert.match(customer, /!query\.equals\(Kit\.text\(place\)\.trim\(\)\)/);
  assert.match(customer, /if \(applyingSelection\[0\]\) return/);
  assert.match(customer, /birthPlace\.length\(\) < 2/);
  assert.match(api, /rawRequest\(CLOUDFLARE \+ path/);
  assert.match(api, /rawRequest\(RENDER \+ path/);
  assert.equal((customer.match(/birthFields\(""/g)||[]).length, 3,
    "Live Call/Chat, Book Call/Chat and Private Chat reuse the shared searchable birth place field.");
});

test("Astrologer Details & Availability includes all public reviews and one-line session counts", () => {
  assert.match(astrologer, /api\.get\("\/public\/astrologers\//);
  assert.match(astrologer, /kit\.button\("Ratings & Reviews"/);
  assert.match(astrologer, /renderPublicReviewBatch\(reviews, 0\)/);
  assert.match(astrologer, /Started Session Count: " \+ started \+ "    Active Session Count: "/);
  assert.match(astrologer, /Private Chat Price: " \+ privatePrice/);
});

test("Public Astrologer directory falls back to a targeted review aggregation beyond the newest 1000 reviews", () => {
  assert.match(server, /async function loadAstrologerReviewSummary\(astrologerId\)/);
  assert.match(server, /where\("astrologerId","==",id\)\.limit\(500\)/);
  assert.match(server, /if \(!summary\) summary = await loadAstrologerReviewSummary\(d\.id\)/);
  assert.match(publicRoute, /async function loadAstrologerReviewSummary\(astrologerId\)/);
  assert.match(publicRoute, /filters: \[\{ field: 'astrologerId', op: '==', value: id \}\]/);
  assert.match(publicRoute, /if \(!summary\) summary = await loadAstrologerReviewSummary\(row\.id\)/);
});
