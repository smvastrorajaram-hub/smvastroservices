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
  // HOROSCOPE and CALENDAR use network access for optional online place lookup
  // and timezone resolution; neither app requests device location permission.
  assert.match(horoscopeManifest, /android[.]permission[.]INTERNET/);
  assert.match(calendarManifest, /android[.]permission[.]INTERNET/);
  assert.doesNotMatch(horoscopeManifest, /ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION/);
  assert.doesNotMatch(calendarManifest, /ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION/);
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

test('native Horoscope renders the Basic Calculation report from Birth Panchang to Vimshottari Dasha', async () => {
  const dir = 'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/';
  const horoscope = await read(dir + 'NativeHoroscopeActivity.java');
  const report = await read(dir + 'HoroscopeReport.java');
  const chartView = await read(dir + 'HoroscopeChartView.java');
  const text = await read(dir + 'HoroscopeText.java');
  // Input form: real result-language selector and chart-style selector.
  assert.match(horoscope, /பலன் மொழி \/ Result Language/);
  assert.match(horoscope, /ஜாதகக் கட்ட அமைப்பு \/ Chart Style/);
  assert.match(horoscope, /setResultLanguage\(true\)/);
  assert.match(horoscope, /HoroscopeChartView\.Style\.NORTH/);
  assert.match(horoscope, /HoroscopeChartView\.Style\.EAST/);
  assert.match(horoscope, /timezone\.getText\(\)\.toString\(\), calculationDataLanguage\(\)/);
  assert.match(horoscope, /runtime\.gochara\(gocharaInput\)/);
  assert.match(horoscope, /report\.render\(lastResult, lastGochara, englishResult, chartStyle/);
  assert.doesNotMatch(horoscope, /appendJsonValue/);
  // Report sections in website order.
  const order = ['yearReckoning(date)', 'birthPanchang(panchang', 'rasiChart(chart', 'navamsaChart(chart', 'planetTable(chart)',
    'bhavaChart(chart', 'bhavaTable(chart)', 'strengthTable(chart)', 'shadbala(chart)', 'bhavaBala(chart)',
    'transit(result.optJSONObject("transit")', 'gochara(gochara', 'vimshottari(chart.optJSONObject("dashas"))'];
  let last = -1;
  for (const call of order) {
    const index = report.indexOf(call);
    assert.ok(index > last, 'Report section out of order or missing: ' + call);
    last = index;
  }
  assert.match(report, /Traditional Year Reckoning/);
  assert.match(report, /5128 \+ delta/);
  assert.match(report, /strength6/);
  assert.match(report, /totalVirupa/);
  assert.match(report, /pratyantars/);
  // Excluded content stays out of the native Basic Calculation report.
  assert.doesNotMatch(report, /Vakratunda|Vinayakar|விநாயகர்|Janana Statement|Subha Janana|dailyPanchang/);
  // Three chart styles and bilingual vocabulary.
  assert.match(chartView, /enum Style \{ SOUTH, NORTH, EAST \}/);
  assert.match(chartView, /private void drawSouth/);
  assert.match(chartView, /private void drawNorth/);
  assert.match(chartView, /private void drawEast/);
  assert.match(text, /"Purva Phalguni"/);
  assert.match(text, /"உத்திரட்டாதி"/);
});

test('native Calendar renders every SMV CALENDAR website section with native views', async () => {
  const dir = 'smvcalendarproduction/src/main/java/in/smvastroservices/calendar/';
  const calendar = await read(dir + 'NativeCalendarActivity.java');
  const renderer = await read(dir + 'CalendarReportView.java');
  const month = await read(dir + 'CalendarMonthView.java');
  const chart = await read(dir + 'CalendarChartView.java');
  const report = await read('public/horoscope/native-calendar-report.mjs');
  // Result language and chart style selectors in the existing Calendar UI.
  assert.match(calendar, /பலன் மொழி \/ Result Language/);
  assert.match(calendar, /CalendarChartView\.Style\.NORTH/);
  assert.match(calendar, /CalendarChartView\.Style\.EAST/);
  assert.match(calendar, /optJSONArray\(englishResult \? "en" : "ta"\)/);
  // Janma Moon sign / Nakshatra / Pada pickers, month grid, Muhurtham and Rasi Palan panels.
  assert.match(calendar, /starsInRasi\(int rasi\)/);
  assert.match(calendar, /padasInRasi\(int star, int rasi\)/);
  assert.match(calendar, /buildMuhurthamPanel\(\)/);
  assert.match(calendar, /buildPalanPanel\(\)/);
  assert.match(month, /onShift\(int months\)/);
  assert.match(chart, /enum Style \{ SOUTH, NORTH, EAST \}/);
  for (const type of ['"kv"', '"cards"', '"table"', '"tags"', '"chart"', '"muhurtham"', '"rasiPalan"']) {
    assert.ok(renderer.includes(type), 'Calendar renderer is missing block ' + type);
  }
  assert.doesNotMatch(calendar, /appendNativeValue/);
  // Website section order, built from the shared Calendar modules.
  const order = ["'festivals'", "'dateDetails'", "'panchang'", "'dayTimings'", "'muhurtaLagna'", "'activities'",
    "'muhurtham'", "'chandrashtama'", "'taraBala'", "'panchaPakshi'", "'hora'", "'transit'", "'saturn'",
    "'grahaPeriods'", "'rasiPalan'"];
  let last = -1;
  for (const id of order) {
    const index = report.indexOf('section(' + id);
    assert.ok(index > last, 'Calendar report section out of order or missing: ' + id);
    last = index;
  }
  assert.match(report, /from '\.\/calendar-pancha-pakshi\.mjs'/);
  assert.match(report, /from '\.\/calendar-panchang-activities\.mjs'/);
  assert.match(report, /from '\.\/calendar-muhurtham-event-catalog\.mjs'/);
  assert.doesNotMatch(report, /\b(?:document|window|navigator)\b/);
});


test('native production apps use the shared branded bilingual UI and live Calendar date defaults', async () => {
  const nativeUi = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/NativeUi.java');
  assert.match(nativeUi, /addHeader/);
  assert.match(nativeUi, /styleButton/);
  assert.match(nativeUi, /styleField/);
  assert.match(nativeUi, /styleOutput/);
  const calendar = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(calendar, /String today = formatNow\("dd\/MM\/yyyy", DEFAULT_TIMEZONE\)/);
  assert.match(calendar, /String currentTime = formatNow\("hh:mm:ss a", DEFAULT_TIMEZONE\)/);
  assert.match(calendar, /தேதி \/ Date \(DD\/MM\/YYYY\)/);
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  assert.match(horoscope, /ஜாதகப் பெயர் \/ Native Name/);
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

test('SMV HOROSCOPE native calculator excludes the intentionally removed Firebase login and registration UI', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  assert.match(horoscope, /deleteSharedPreferences\("smv-horoscope-native-auth"\)/);
  assert.doesNotMatch(horoscope, /Firebase கணக்கு|Firebase Account|accountEmail|accountPassword|registerSubmit|signInWithPassword\?key=|signUp\?key=|sendOobCode\?key=|send-verification-email|send-password-reset-email|\/account\/role|securetoken[.]googleapis[.]com/);
  assert.match(horoscope, /calculate = new Button\(this\)/);
  assert.match(horoscope, /runtime\.calculate\(input\)/);
});

test('SMV HOROSCOPE birth location is selected through native text search and resolves coordinates plus IANA timezone', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const timeIndex = horoscope.indexOf('time = field(page, "பிறந்த நேரம்');
  const locationIndex = horoscope.indexOf('locationSearch = field(page, "பிறந்த இடம்');
  const calculateIndex = horoscope.indexOf('calculate = new Button(this)', locationIndex);
  assert.ok(timeIndex >= 0 && locationIndex > timeIndex && calculateIndex > locationIndex);
  assert.ok(horoscope.includes('LOCATION_BACKEND + "/api/locations/search?q="'));
  assert.ok(horoscope.includes("/api/locations/timezone?lat="));
  // Current native autocomplete renders selectable TextView rows in a bounded
  // ScrollView, then resolves the selected place's coordinates and IANA zone.
  assert.match(horoscope, /locationResultsScroll = new LocationResultsScrollView\(this\)/);
  assert.match(horoscope, /renderBirthLocationSuggestions\(String query, long generation\)/);
  assert.match(horoscope, /locationResults[.]addView\(item, itemParams\)/);
  assert.match(horoscope, /item[.]setOnClickListener\(view -> selectBirthLocation\(place\)\)/);
  assert.match(horoscope, /selectBirthLocation\(JSONObject place\)/);
  assert.match(horoscope, /latitude\.setText\(String\.valueOf\(lat\)\)/);
  assert.match(horoscope, /longitude\.setText\(String\.valueOf\(lon\)\)/);
  assert.match(horoscope, /timezone\.setText\(zoneId\)/);
  assert.match(horoscope, /locationSearch[.]setHint\("Type city, town or village"\)/);
  assert.match(horoscope, /இடத்தைத் தேட ஒரு எழுத்து உள்ளிடவும்[.] முடிவுகள் இங்கே தோன்றும்[.]?/);
  assert.ok(horoscope.indexOf('locationResultsScroll = new LocationResultsScrollView(this)')
    < horoscope.indexOf('LinearLayout coordinatesRow = new LinearLayout(this)'),
    'Location suggestions must be positioned above Latitude and Longitude fields');
  assert.doesNotMatch(horoscope, /field\(page, "அட்சரேகை \/ Latitude|field\(page, "தீர்க்கரேகை \/ Longitude/);
});

test('SMV HOROSCOPE exposes exact IANA UTC offset and converted UTC birth time in native UI', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const runtime = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  const engine = await read('public/horoscope/native-horoscope-engine.mjs');
  assert.match(horoscope, /UTC நேர மாற்றம் \/ UTC Time/);
  // UTC details update automatically when birth date/time changes or a place is selected.
  assert.match(horoscope, /TextWatcher utcInputWatcher/);
  assert.match(horoscope, /scheduleUtcTimeDisplayUpdate\(\)/);
  assert.match(horoscope, /renderUtcTimeDisplay\(JSONObject utc\)/);
  assert.match(horoscope, /UTC Offset:/);
  assert.match(horoscope, /UTC Date & Time:/);
  assert.doesNotMatch(horoscope, /Show UTC Time \/ UTC நேரத்தைக் காட்டு/);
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


test('Calendar Native UI applies Android system-bar and keyboard insets and restores user state', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(activity, /setDecorFitsSystemWindows\(false\)/);
  assert.match(activity, /WindowInsets\.Type\.systemBars\(\)/);
  assert.match(activity, /WindowInsets\.Type\.displayCutout\(\)/);
  assert.match(activity, /WindowInsets\.Type\.ime\(\)/);
  assert.match(activity, /setOnApplyWindowInsetsListener/);
  assert.match(activity, /onSaveInstanceState\(Bundle outState\)/);
  assert.match(activity, /restoreUiState\(Bundle state\)/);
  assert.match(activity, /calendar\.scrollY/);
  assert.match(activity, /isActivityActive\(\)/);
});

test('Calendar Native UI clears stale results and exposes retry states for failed sub-calculations', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(activity, /clearStaleReportResults\(\)/);
  assert.match(activity, /muhurthamLoading/);
  assert.match(activity, /muhurthamError/);
  assert.match(activity, /palanLoading/);
  assert.match(activity, /palanError/);
  assert.match(activity, /Retry Muhurtham/);
  assert.match(activity, /Retry predictions/);
  assert.match(activity, /Retry catalogue/);
  assert.match(activity, /request != muhurthamRequest/);
  assert.match(activity, /request != palanRequest/);
});

test('Calendar Native UI updates chart styles without rebuilding every report section', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const report = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarReportView.java');
  const chart = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarChartView.java');
  const styleMethod = activity.slice(activity.indexOf('private void setStyle'), activity.indexOf('private void refreshChoices'));
  assert.match(styleMethod, /updateChartStyle\(chartStyle\)/);
  assert.doesNotMatch(styleMethod, /renderReport\(\)/);
  assert.match(report, /List<CalendarChartView> chartViews/);
  assert.match(report, /void updateChartStyle/);
  assert.match(chart, /void setStyle\(Style style\)/);
  assert.match(activity, /scrollView\.scrollTo\(0, restoreY\)/);
});

test('Calendar Native UI uses the selected timezone for Today and appropriate numeric keyboards', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(activity, /formatNow\("dd\/MM\/yyyy", DEFAULT_TIMEZONE\)/);
  assert.match(activity, /formatNow\("hh:mm:ss a", zoneId\)/);
  assert.match(activity, /date\.setInputType\(InputType\.TYPE_CLASS_NUMBER\)/);
  assert.match(activity, /TYPE_NUMBER_FLAG_DECIMAL \| InputType\.TYPE_NUMBER_FLAG_SIGNED/);
});

test('Calendar month cells and custom charts expose accessible labels and respect font scaling', async () => {
  const month = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarMonthView.java');
  const chart = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarChartView.java');
  assert.match(month, /box\.setContentDescription\(/);
  assert.match(month, /box\.setFocusable\(true\)/);
  assert.match(chart, /setContentDescription\(/);
  assert.match(chart, /getDisplayMetrics\(\)\.scaledDensity/);
});
