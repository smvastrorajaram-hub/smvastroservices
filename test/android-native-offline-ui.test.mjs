import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFile(path.join(root, relative), 'utf8');

test('all three production APKs exclude WebView Activities and compile only native launch screens', async () => {
  const products = [
    { gradle: 'smvastroproduction/build.gradle', manifest: 'smvastroproduction/src/main/AndroidManifest.xml', activity: 'smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java', launcher: '.NativeAstroDashboardActivity' },
    { gradle: 'smvhoroscopeproduction/build.gradle', manifest: 'smvhoroscopeproduction/src/main/AndroidManifest.xml', activity: 'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java', launcher: '.NativeHoroscopeActivity' },
    { gradle: 'smvcalendarproduction/build.gradle', manifest: 'smvcalendarproduction/src/main/AndroidManifest.xml', activity: 'smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java', launcher: '.NativeCalendarActivity' }
  ];
  for (const product of products) {
    const gradle = await read(product.gradle);
    const manifest = await read(product.manifest);
    const nativeActivity = await read(product.activity);
  assert.ok(gradle.includes('exclude "**/MainActivity.java"'));
    assert.equal(manifest.includes('android:name=".MainActivity"'), false);
    assert.ok(manifest.includes('android:name="' + product.launcher + '"'));
    assert.ok(manifest.includes('android.intent.action.MAIN') && manifest.includes('android.intent.category.LAUNCHER'));
    assert.doesNotMatch(nativeActivity, /import android[.]webkit|new WebView|WebViewClient|smv_open_url|Open online/);
  }
  const astroGradle = await read('smvastroproduction/build.gradle');
  assert.ok(astroGradle.includes('exclude "**/NativeWebBridge.java"'));
  assert.ok(astroGradle.includes('exclude "**/NativeGoogleSignIn.java"'));
  assert.doesNotMatch(astroGradle, /androidx[.]webkit:webkit|androidx[.]credentials|googleid:/);
  const horoscopeManifest = await read('smvhoroscopeproduction/src/main/AndroidManifest.xml');
  const calendarManifest = await read('smvcalendarproduction/src/main/AndroidManifest.xml');
  // HOROSCOPE has native Firebase login/registration and therefore must retain
  // Android network permission; this is not a WebView dependency.
  assert.match(horoscopeManifest, /android[.]permission[.]INTERNET/);
  assert.doesNotMatch(calendarManifest, /android[.]permission[.](INTERNET|ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION)/);
});

test('SMV ASTRO is a standalone native Firebase account app with server-authorized role dashboards', async () => {
  const dashboard = await read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java');
  const manifest = await read('smvastroproduction/src/main/AndroidManifest.xml');
  assert.match(dashboard, /signInWithPassword/);
  assert.match(dashboard, /register-customer-profile/);
  assert.match(dashboard, /register-astrologer-profile/);
  assert.ok(dashboard.includes('/account/role'));
  assert.ok(!dashboard.includes('/api/auth/authorization'));
  assert.ok(dashboard.includes('/astrologer/open-questions'));
  assert.match(dashboard, /Customer Dashboard/);
  assert.match(dashboard, /Astrologer Dashboard/);
  assert.match(dashboard, /Admin Dashboard/);
  assert.match(dashboard, /showCustomerForm/);
  assert.match(dashboard, /showAstrologerForm/);
  assert.match(dashboard, /Choose Photo/);
  assert.match(dashboard, /photoStatus/);
  assert.match(dashboard, /dashboardAction/);
  assert.ok(dashboard.includes('/customer/appointments'));
  assert.ok(dashboard.includes('/astrologer/open-questions'));
  assert.match(dashboard, /admin-data/);
  assert.ok(dashboard.includes('NativeUi.stylePage'));
  assert.doesNotMatch(dashboard, /HOROSCOPE_PACKAGE|CALENDAR_PACKAGE|WebView/);
  const home = dashboard.slice(dashboard.indexOf('private void showHome'), dashboard.indexOf('private void showCustomerForm'));
  assert.doesNotMatch(home, /name = field|phone = field|registerCustomer/);
  assert.ok(home.includes('registrationCard("Customer Registration"'));
  assert.ok(home.includes('registrationCard("Astrologer Registration"'));
  assert.doesNotMatch(home, /புதிய கணக்கு|பதிவுப் படிவத்தைத் திறக்க/);
  assert.equal(manifest.includes('in.smvastroservices.horoscope'), false);
  assert.equal(manifest.includes('in.smvastroservices.calendar'), false);
});
test('native date and time input supports year 600–2999 and IANA timezone offsets', async () => {
  const parser = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/NativeInputParser.java');
  assert.match(parser, /year < 600 \|\| year > 2999/);
  assert.match(parser, /DD\/MM\/YYYY or DD\/MM\/YYY/);
  assert.match(parser, /Asia\/Kolkata/);
  assert.match(parser, /getOffset\(wallAsUtc\)/);
  assert.match(parser, /setGregorianChange\(new Date\(Long\.MIN_VALUE\)\)/);
  assert.match(parser, /attachDateMask\(EditText field\)/);
  assert.match(parser, /attachTimeMask\(EditText field\)/);
  assert.match(parser, /formatted\.append\(':'\)/);
  assert.match(await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java'), /NativeInputParser\.attachDateMask\(date\)/);
  assert.match(await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java'), /NativeInputParser\.attachTimeMask\(time\)/);
  assert.match(await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java'), /NativeInputParser\.attachDateMask\(date\)/);
  assert.match(await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java'), /NativeInputParser\.attachTimeMask\(time\)/);
});

test('native Horoscope renders Website Basic calculation with native result cards and charts only', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const engine = await read('public/horoscope/native-horoscope-engine.mjs');
  assert.match(horoscope, /renderBasicResult\(result\)/);
  assert.match(horoscope, /அடிப்படை ஜாதகம்/);
  assert.match(horoscope, /ராசிக் கட்டம் \(D-1\)/);
  assert.match(horoscope, /நவாம்சக் கட்டம் \(D-9\)/);
  assert.match(horoscope, /கிரக நிலைகள்/);
  assert.match(horoscope, /பிறப்பு பஞ்சாங்கம்/);
  assert.match(horoscope, /Sripati Bhava Table/);
  assert.match(horoscope, /Shadbala/);
  assert.match(horoscope, /addSouthIndianChart/);
  assert.match(horoscope, /addPanchangSection/);
  assert.doesNotMatch(horoscope, /இன்றைய உள்ளூர் பஞ்சாங்கம்|Current Local Panchang/);
  assert.match(horoscope, /Current Transit Chart/);
  assert.match(horoscope, /addChartCentreCell/);
  assert.match(horoscope, /setMinimumHeight\(dp\(90\)\)/);
  assert.match(horoscope, /row\.setOrientation\(LinearLayout[.]VERTICAL\)/);
  assert.match(horoscope, /addHoroscopeHeader/);
  assert.match(horoscope, /Color[.]rgb\(255, 246, 229\)/);
  assert.match(horoscope, /Color[.]rgb\(119, 16, 39\)/);
  assert.match(horoscope, /isCurrentDasa/);
  assert.match(horoscope, /CURRENT MAHADASHA/);
  assert.match(horoscope, /CURRENT ANTARDASHA/);
  assert.match(horoscope, /CURRENT PRATYANTARDASHA/);
  assert.match(horoscope, /activeMaha \? View[.]VISIBLE : View[.]GONE/);
  assert.match(horoscope, /activeAntar \? View[.]VISIBLE : View[.]GONE/);
  assert.match(horoscope, /addVimshottariDasa/);
  assert.match(horoscope, /விம்சோத்தரி தசா/);
  assert.match(horoscope, /chart[.]optJSONObject\("dashas"\)/);
  assert.match(horoscope, /displayDasaLord/);
  assert.match(engine, /basicOnly: true/);
  assert.match(engine, /normalized[.]referenceDate = dailyDate/);
  assert.match(engine, /result[.]meta = \{/);
  assert.match(engine, /SMV-native-basic-1/);
  assert.doesNotMatch(horoscope, /appendJsonValue|phase4|முழு கணக்கீட்டு விவரங்கள்/);
});


test('native Calendar renders compact Panchangam and current Pancha Pakshi activities', async () => {
  const calendar = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(calendar, /தினசரி பஞ்சாங்கம்/);
  assert.match(calendar, /பஞ்சபட்சி நிலை/);
  assert.match(calendar, /படுபட்சி/);
  assert.match(calendar, /தற்போதைய பறவைத் தொழில்கள்/);
  assert.match(calendar, /currentPeriod\(JSONArray periods, long timestamp\)/);
  assert.match(calendar, /currentSub\(JSONArray subs, long timestamp\)/);
  assert.match(calendar, /selectedTimestamp\(JSONObject input\)/);
  assert.match(calendar, /formatLocalTime\(long timestamp, int offsetMinutes\)/);
  assert.doesNotMatch(calendar, /பஞ்சபட்சி – முழு கால அட்டவணை/);
  assert.doesNotMatch(calendar, /appendJsonValue\(pakshi/);
});


test('native production apps use the shared branded bilingual UI and live Calendar date defaults', async () => {
  const nativeUi = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/NativeUi.java');
  assert.match(nativeUi, /addHeader/);
  assert.match(nativeUi, /styleButton/);
  assert.match(nativeUi, /styleField/);
  assert.match(nativeUi, /styleOutput/);
  const calendar = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(calendar, /new SimpleDateFormat\("dd\/MM\/yyyy", Locale\.US\)\.format\(new Date\(\)\)/);
  assert.match(calendar, /new SimpleDateFormat\("hh:mm:ss a", Locale\.US\)\.format\(new Date\(\)\)/);
  assert.match(calendar, /தேதி \/ Date/);
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  assert.match(horoscope, /பெயர் \/ Name/);
  assert.match(horoscope, /timezone\.getText\(\)\.toString\(\), "ta"/);
});

test('all four native account apps use the existing production smv-astro Firebase API key', async () => {
  const web = await read('smvastro.mjs');
  const expectedKey = 'AIzaSyCKXyfZ9sjGmej7ygxHpzHNcNysMXHuvSs';
  assert.ok(web.includes('apiKey:"' + expectedKey + '"') && web.includes('projectId:"smv-astro"'),
    'Existing production Firebase configuration must be present');
  const modules = [
    'smvastroproduction/build.gradle',
    'smvcustomerproduction/build.gradle',
    'smvastrologerproduction/build.gradle',
    'smvadminproduction/build.gradle'
  ];
  for (const module of modules) {
    const gradle = await read(module);
    assert.ok(gradle.includes(expectedKey), module + ' must use the existing production Firebase API key');
    assert.doesNotMatch(gradle, /AIzaSyAMadKqrgdqgF3NrRsS_cLySDiNrRsl6kM/);
  }
});

test('native registration reuses an existing Firebase Auth account without creating a duplicate', async () => {
  const modules = [
    'smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java',
    'smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java',
    'smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java',
    'smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java'
  ];
  for (const module of modules) {
    const source = await read(module);
    assert.match(source, /registerOrSignInFirebaseUser\(String emailAddress, String passwordValue\)/);
    assert.match(source, /detail\.contains\("EMAIL_EXISTS"\)/);
    assert.match(source, /signUp\?key=/);
    assert.match(source, /signInWithPassword\?key=/);
  }
  for (const module of modules.slice(0, 3)) {
    const source = await read(module);
    assert.match(source, /registerCustomer\(\)[\s\S]{0,900}registerOrSignInFirebaseUser\(e, p\)/);
    assert.match(source, /registerAstrologer\(\)[\s\S]{0,1800}registerOrSignInFirebaseUser\(val\(email\), val\(password\)\)/);
  }
  const admin = await read(modules[3]);
  const home = admin.slice(admin.indexOf('private void showHome'), admin.indexOf('private void showCustomerForm'));
  assert.doesNotMatch(home, /Registration|registerCustomer|registerAstrologer/);
});

test('all four standalone account apps expose Firebase-native password reset without WebView or role changes', async () => {
  const activities = [
    'smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java',
    'smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java',
    'smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java',
    'smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java'
  ];
  for (const path of activities) {
    const source = await read(path);
    assert.match(source, /Forgot Password \/ கடவுச்சொல் மறந்துவிட்டதா/);
    assert.match(source, /private void sendPasswordReset\(\)/);
    assert.match(source, /sendOobCode\?key=/);
    assert.match(source, /requestType", "PASSWORD_RESET"/);
    assert.match(source, /BuildConfig\.SMV_FIREBASE_API_KEY/);
    assert.doesNotMatch(source, /android[.]webkit|new WebView|WebViewClient/);
  }
});

test('native account dashboards wire appointment and astrologer review actions to existing server-authorized routes', async () => {
  const activities = [
    'smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java',
    'smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java',
    'smvastrologerproduction/src/main/java/in/smvastroservices/astrologer/NativeRoleActivity.java',
    'smvadminproduction/src/main/java/in/smvastroservices/admin/NativeRoleActivity.java'
  ];
  for (const path of activities) {
    const source = await read(path);
    assert.match(source, /private void reviewAstrologerApplication\(boolean approve\)/);
    assert.match(source, /\/admin\/approve-astrologer/);
    assert.match(source, /\/admin\/reject-astrologer/);
    assert.match(source, /private void respondToScheduledBooking\(String action\)/);
    assert.match(source, /\/astrologer\/appointments\//);
    assert.match(source, /new JSONObject\(\)\.put\("action", action\)/);
    assert.match(source, /sessionToken/);
  }
});


test('SMV ASTRO registration choices are colored native cards without form-opening helper text', async () => {
  const astro = await read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java');
  const home = astro.slice(astro.indexOf('private void showHome'), astro.indexOf('private void showCustomerForm'));
  assert.match(home, /registrationCard\("Customer Registration", 0xFF1769AA/);
  assert.match(home, /registrationCard\("Astrologer Registration", 0xFF8E244D/);
  assert.doesNotMatch(home, /புதிய கணக்கு|பதிவுப் படிவத்தைத் திறக்க/);
  assert.match(astro, /private void registrationCard\(String title, int fillColor, Runnable action\)/);
  assert.match(astro, /background\.setColor\(fillColor\)/);
});

test('SMV HOROSCOPE login initially shows only Email and Password; registration fields are opened separately', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const start = horoscope.indexOf('heading("Firebase கணக்கு / Firebase Account")');
  const end = horoscope.indexOf('NativeUi.addGap(page, this, 16)', start);
  const authUi = horoscope.slice(start, end);
  const visibleLogin = authUi.slice(0, authUi.indexOf('registrationFields = new LinearLayout(this)'));
  assert.match(visibleLogin, /accountEmail = field\(page, "Email/);
  assert.match(visibleLogin, /accountPassword = field\(page, "Password/);
  assert.doesNotMatch(visibleLogin, /accountName|accountPhone|Registration/);
  assert.match(authUi, /registrationFields\.setVisibility\(android[.]view[.]View\.VISIBLE\)/);
  assert.match(authUi, /accountName = field\(registrationFields/);
  assert.match(authUi, /accountPhone = field\(registrationFields/);
  assert.match(authUi, /registerSubmit\.setOnClickListener/);
});

test('SMV HOROSCOPE birth location is selected through native text search and resolves coordinates plus IANA timezone', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const timeIndex = horoscope.indexOf('time = field(page, "பிறந்த நேரம்');
  const locationIndex = horoscope.indexOf('locationSearch = field(page, "பிறந்த இடம்');
  const calculateIndex = horoscope.indexOf('calculate = new Button(this)', locationIndex);
  assert.ok(timeIndex >= 0 && locationIndex > timeIndex && calculateIndex > locationIndex);
  assert.ok(horoscope.includes('LOCATION_BACKEND + "/api/locations/search?q="'));
  assert.ok(horoscope.includes("/api/locations/timezone?lat="));
  assert.match(horoscope, /setItems\(labels/);
  assert.match(horoscope, /latitude\.setText\(String\.valueOf\(lat\)\)/);
  assert.match(horoscope, /longitude\.setText\(String\.valueOf\(lon\)\)/);
  assert.match(horoscope, /timezone\.setText\(zoneId\)/);
  assert.match(horoscope, /Search Location மூலம் பிறந்த இடத்தைத் தேர்வு செய்யவும்/);
  assert.doesNotMatch(horoscope, /field\(page, "அட்சரேகை \/ Latitude|field\(page, "தீர்க்கரேகை \/ Longitude/);
});

test('SMV HOROSCOPE exposes exact IANA UTC offset and converted UTC birth time in native UI', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const runtime = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  const engine = await read('public/horoscope/native-horoscope-engine.mjs');
  assert.match(horoscope, /UTC நேர மாற்றம் \/ UTC Time/);
  assert.match(horoscope, /Show UTC Time \/ UTC நேரத்தைக் காட்டு/);
  assert.match(horoscope, /runtime\.resolveBirthTime\(input\)/);
  assert.match(horoscope, /utc\.optString\("utcOffsetLabel"\)/);
  assert.match(horoscope, /utc\.optString\("utcDateTime"\)/);
  assert.match(runtime, /SMVNativeHoroscope\.resolveBirthTime/);
  assert.match(engine, /export function resolveBirthTime\(input\)/);
  assert.ok(engine.includes("const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(date);"), "UTC resolver must use digit regexes rather than literal backslashes");
  assert.match(engine, /offsetMinutesAt\(timezone, date, time\)/);
  assert.match(engine, /utcDateTime: new Date\(utcMs\)\.toISOString\(\)/);
  assert.match(engine, /result\.utcContext = utcContext/);
});

test('SMV CUSTOMER home shows one colored Register box instead of the Create Account section', async () => {
  const customer = await read('smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java');
  const home = customer.slice(customer.indexOf('private void showHome'), customer.indexOf('private void showCustomerForm'));
  assert.match(home, /registrationCard\("Register"/);
  assert.doesNotMatch(home, /புதிய கணக்கு|Create an account|Customer Registration|பதிவுப் படிவத்தைத் திறக்க/);
  assert.match(customer, /private void registrationCard\(String title, Runnable action\)/);
  assert.match(customer, /background\.setColor\(0xFF1769AA\)/);
});
