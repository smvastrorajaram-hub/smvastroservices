import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

const astroCustomer = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroCustomerDashboard.java");
const customer = read("smvcustomerproduction/src/main/java/in/smvastroservices/customer/AstroCustomerDashboard.java");
const astroAstrologer = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroAstrologerDashboard.java");
const astrologer = read("smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/AstroAstrologerDashboard.java");
const astroAdmin = read("smvastroproduction/src/main/java/in/smvastroservices/smvastro/AstroAdminDashboard.java");
const admin = read("smvadminproduction/src/main/java/in/smvastroservices/admin/AstroAdminDashboard.java");
const nativeApi = read("smvlive/src/main/java/in/smvastroservices/live/SmvApi.java");
const nativeMessages = read("smvlive/src/main/java/in/smvastroservices/live/UserMessages.java");
const websiteContent = read("public/public-content.mjs");

test("SMV CUSTOMER Native uses the same complete Astrologer directory and consultation cards as SMV ASTRO", () => {
  for (const token of [
    "onlineLocationField(\"Place of birth\")",
    "AstroNativeProfileView.singleBiography(a)",
    "addStatusAndRatingRow(astrologerCard, a)",
    "addSessionCountRow(astrologerCard, a)",
    "addLanguagesRow(astrologerCard, a)",
    "addPriceBoxes(astrologerCard, a, privateChatPrice)",
    "addBioSection(astrologerCard, a)",
    "addConsultationActions(astrologerCard, a)",
    "private void myReviews()"
  ]) {
    assert.ok(astroCustomer.includes(token), "ASTRO reference contains " + token);
    assert.ok(customer.includes(token), "CUSTOMER parity missing " + token);
  }
  assert.doesNotMatch(customer, /Open Profile|private void astrologerActions/);
  assert.match(customer, /field\.setText\(String\.format\(Locale\.US, "%02d:%02d", h, m\)\)/);
});

test("SMV CUSTOMER Private Chat sends normalized ISO date and HH:MM birth time and allows online/manual places", () => {
  assert.match(customer, /normalizePrivateBirthDate|backendDate\(f\[1\]\)/);
  assert.match(customer, /backendTime\(f\[2\]\)/);
  assert.match(customer, /birthPlace.length\(\) < 2/);
  assert.match(customer, /onlineLocationField\("Place of birth"\)/);
  assert.match(customer, /Enter a valid date in DD\/MM\/YYYY format/);
});

test("SMV ASTRO and CUSTOMER Native Private Chat send all required fields with compatibility aliases", () => {
  for (const source of [astroCustomer, customer]) {
    assert.ok(source.includes("customerName.length() < 2"));
    assert.ok(source.includes("questionText.isEmpty()"));
    assert.ok(source.includes("birth = birthJson(f, gender)"));
    assert.ok(source.includes("normalizePrivateChatGender(Kit.selected(gender))"));
    assert.ok(source.includes("selected Astrologer ID is unavailable"));
    assert.ok(source.includes("Select your Gender before continuing"));
    assert.ok(source.includes('.put("astrologerId", astrologerId)'));
    assert.ok(source.includes('.put("selectedAstrologerId", astrologerId)'));
    assert.ok(source.includes('.put("birthDetails", birth)'));
    assert.ok(source.includes('.put("birthDate", birthDate)'));
    assert.ok(source.includes('.put("birthTime", birthTime)'));
    assert.ok(source.includes('.put("birthPlace", birthPlace)'));
    assert.ok(source.includes('.put("birthGender", genderValue)'));
    assert.ok(source.includes('.put("questionText", questionText)'));
    assert.ok(source.includes('.put("clientRequestId", requestId)'));
  }
});

test("Native Private Chat uses the same production Worker and API route as the Website", () => {
  assert.ok(nativeApi.includes('public static final String CLOUDFLARE = "https://smvastroservices.astroservices.workers.dev";'));
  assert.ok(nativeApi.includes("|private-chat(?:/|$)"));
  assert.ok(websiteContent.includes('"https://smvastroservices.astroservices.workers.dev"'));
  assert.ok(websiteContent.includes("privateChatApi('/private-chat/create-order'"));
  for (const source of [astroCustomer, customer]) {
    assert.ok(source.includes('a.optString("publicId", "")'));
    assert.ok(source.includes('a.optString("documentId", "")'));
  }
  assert.ok(nativeMessages.includes('"PRIVATE_CHAT_FORM_INVALID".equalsIgnoreCase(errorCode)'));
});

test("SMV ASTROLOGER Native includes Astrologer Details & Availability, Bio, prices, ratings and automatic availability", () => {
  for (const token of [
    "Astrologer Details & Availability",
    "AstroNativeProfileView.singleBiography(mine)",
    "addPlainBiography(visibleBiography)",
    "addAstrologerProfileRows(profileSource, priceSettings)",
    "renderAvailabilityControls(availability)",
    "private void showPublicReviews",
    "Call Price:",
    "Chat Price:",
    "Private Chat Price:"
  ]) {
    assert.ok(astroAstrologer.includes(token), "ASTRO reference contains " + token);
    assert.ok(astrologer.includes(token), "ASTROLOGER parity missing " + token);
  }
  assert.match(astrologer, /kit\.heading\("Bio"\)/);
  assert.doesNotMatch(astrologer, /kit\.note\("Bio"\)/);
});

test("SMV ADMIN Native shares the latest Astrologer profile normalization and admin management screens", () => {
  assert.match(astroAdmin, /AstroNativeProfileView\.singleBiography\(application\)/);
  assert.match(admin, /AstroNativeProfileView\.singleBiography\(application\)/);
  for (const token of [
    "private void profileManagement()",
    "private void editAstrologerProfile",
    "Save Expertise and Experience",
    "private void privateChatSettings()",
    "private void privateChatModeration()",
    "private void withdrawals()"
  ]) {
    assert.ok(astroAdmin.includes(token), "ASTRO Admin reference contains " + token);
    assert.ok(admin.includes(token), "ADMIN parity missing " + token);
  }
});

test("Each separate Native role app has its own profile normalizer in its own Java package", () => {
  for (const [module, pkg] of [
    ["smvcustomerproduction", "in.smvastroservices.customer"],
    ["smvastrologerproduction", "in.smvastroservices.astrologer"],
    ["smvadminproduction", "in.smvastroservices.admin"]
  ]) {
    const helper = read(module + "/src/main/java/" + pkg.replaceAll(".", "/") + "/AstroNativeProfileView.java");
    assert.ok(helper.startsWith("package " + pkg + ";"));
    assert.match(helper, /isBiographyAlias\(key\) \|\| isExpertiseAlias\(key\) \|\| isExperienceAlias\(key\)/);
  }
});

test("CUSTOMER and ASTROLOGER keep their own adaptive vector launcher layers after dashboard parity updates", () => {
  const manifestAndResources = [
    ["smvcustomerproduction", "smv_customer"],
    ["smvastrologerproduction", "smv_astrologer"]
  ];
  for (const [module, prefix] of manifestAndResources) {
    const manifest = read(module + "/src/main/AndroidManifest.xml");
    const icon = read(module + "/src/main/res/mipmap-anydpi-v26/" + prefix + "_launcher.xml");
    assert.ok(manifest.includes('android:icon="@mipmap/' + prefix + '_launcher"'));
    assert.match(icon, /<adaptive-icon/);
    assert.match(icon, /<foreground android:drawable=/);
    assert.match(icon, /<monochrome android:drawable=/);
  }
});
