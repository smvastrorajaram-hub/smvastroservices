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
  assert.doesNotMatch(astroGradle, /androidx[.]webkit:webkit/);
  const horoscopeManifest = await read('smvhoroscopeproduction/src/main/AndroidManifest.xml');
  const calendarManifest = await read('smvcalendarproduction/src/main/AndroidManifest.xml');
  // HOROSCOPE retains Android network permission only for worldwide place
  // suggestions and timezone lookup; native email/account login is not included.
  assert.match(horoscopeManifest, /android[.]permission[.]INTERNET/);
  assert.doesNotMatch(calendarManifest, /android[.]permission[.](ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION)/);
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

test('SMV HOROSCOPE places a bilingual gender selector after the name and leaves date/time blank with format hints', async () => {
  const source = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const name = source.indexOf('name = field(page, "ஜாதகப் பெயர் / Native Name", "")');
  const gender = source.indexOf('TextView genderCaption = text("பாலினம் / Gender"');
  const date = source.indexOf('date = field(page, "பிறந்த தேதி / Birth date (DD/MM/YYYY)", "")');
  const time = source.indexOf('time = field(page, "பிறந்த நேரம் / Birth time", "")');
  assert.ok(name >= 0 && gender > name && date > gender && time > date,
    'The Gender selector appears immediately after Native Name and before Date/Time.');
  assert.ok(source.includes('genderMale = choice(genderRow, "ஆண்\\nMale"'));
  assert.ok(source.includes('genderFemale = choice(genderRow, "பெண்\\nFemale"'));
  assert.match(source, /setGender\("M"\)/);
  assert.match(source, /setGender\("F"\)/);
  assert.match(source, /date\.setHint\("DD\/MM\/YYYY or DD\/MM\/YYY"\)/);
  assert.match(source, /time\.setHint\("HH:MM:SS"\)/);
  assert.match(source, /input\.put\("gender", selectedGender\)/);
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
    'transit(result.optJSONObject("transit")', 'gochara(gochara', 'vimshottari(chart.optJSONObject("dashas"), expandAllDashaLevels)'];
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

test('Website and Native Android translate every Rasi dignity label consistently', async () => {
  const dir = 'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/';
  const text = await read(dir + 'HoroscopeText.java');
  const report = await read(dir + 'HoroscopeReport.java');
  const website = await read('public/horoscope/horoscope.js');
  const labels = [
    ['உச்சம்', 'Exaltation'],
    ['நீசம்', 'Debilitation'],
    ['சமம்', 'Neutral'],
    ['ஆட்சி', 'Own Sign'],
    ['மூலத்திரிகோணம்', 'Moolatrikona'],
    ['நட்பு', 'Friend'],
    ['பகை', 'Enemy'],
    ['உச்ச ராசி', 'Exalted Sign'],
    ['நீச ராசி', 'Debilitated Sign'],
    ['நடுநிலை', 'Neutral'],
    ['சுய ராசி', 'Own Sign']
  ];
  for (const [tamil, english] of labels) {
    assert.ok(text.includes(`put("${tamil}", "${english}")`),
      'Native Android translation missing: ' + tamil + ' → ' + english);
    assert.ok(website.includes(`'${tamil}':'${english}'`),
      'Website translation missing: ' + tamil + ' → ' + english);
  }
  // The Native report reads primaryStatus first and translates it through word().
  assert.match(report, /String status = s\.optString\("primaryStatus", ""\)/);
  assert.match(report, /HoroscopeText\.number\(s\.optDouble\("sunDistance"\), 2\) \+ "°", w\(status\)/);
  assert.match(text, /return english \? pairValue\[1\] : pairValue\[0\]/);
  // The Website applies its English dictionary to the rendered result text.
  assert.match(website, /if\(s\.primaryStatus\)return s\.primaryStatus/);
  assert.match(website, /if\(getHoroscopeLang\(\)==='en'\) applyEnglishToHoroscope\(result\)/);
});

test('Native HOROSCOPE report can switch Tamil/English repeatedly without recalculating', async () => {
  const text = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeText.java');
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java');

  // Vocabulary lookup accepts either the canonical Tamil token or an English token
  // returned by older/generated reports, and maps both to the selected language.
  assert.match(text, /WORDS\.put\(ta, pair\)/);
  assert.match(text, /WORDS\.putIfAbsent\(en, pair\)/);
  assert.match(text, /WORDS\.putIfAbsent\(en\.toLowerCase\(Locale\.ROOT\), pair\)/);

  // Calculation data remains canonical; the selected language is applied at render time.
  assert.match(activity, /private String calculationDataLanguage\(\) \{ return "ta"; \}/);
  assert.doesNotMatch(activity, /resultLanguage\(\)/);
  assert.match(activity, /lastResult = result/);
  assert.match(activity, /report\.render\(lastResult, lastGochara, englishResult, chartStyle/);
  assert.match(activity, /private void setResultLanguage\(boolean english\)[\s\S]*?renderReport\(\)/);
  assert.match(report, /private String w\(String raw\) \{ return HoroscopeText\.word\(raw, en\); \}/);
});

test('Native HOROSCOPE offline locations start immediately from one indexed India + worldwide database', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');

  // The bundled database answers on the second character; only the network fallback is debounced.
  assert.match(activity, /locationHandler\.post\(pendingLocationSearch\)/);
  assert.match(activity, /locationHandler\.postDelayed\(pendingOnlineLocationSearch, 240L\)/);
  assert.match(activity, /locationWorker\.submit\(\(\) ->/);
  assert.match(activity, /offlineSearchTask\.cancel\(false\)/);
  assert.match(activity, /NativeOfflinePlaceSearch\.search\(getApplicationContext\(\), query, 70\)/);
  // The place index is opened in the background so the first keystroke is instant.
  assert.match(activity, /NativeOfflinePlaceSearch\.warm\(getApplicationContext\(\)\)/);
  // A superseded keystroke skips its search entirely.
  assert.match(activity, /if \(generation != locationSearchGeneration\) return;/);
  assert.doesNotMatch(activity, /locationWorldwideWorker|NativeIndiaPlaceSearch|NativeWorldwidePlaceSearch/);

  // An unfinished search must not be reported as a miss.
  assert.match(activity, /offlineSearchComplete = true/);
  assert.match(activity, /if \(!offlineSearchComplete\)/);
  assert.match(activity, /Offline இடத் தரவு தேடப்படுகிறது/);
});

test('native Antaram table is horizontally centred within its full-width viewport', async () => {
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java');
  const fill = report.slice(report.indexOf('private void fillBhuktis'), report.indexOf('// ---------------------------------------------------------------- helpers'));
  assert.match(fill, /centeredTable\(antara, rows\)/);
  const start = report.indexOf('private void centeredTable(');
  const end = report.indexOf('private void subTitle(', start);
  assert.ok(start >= 0 && end > start, 'The dedicated centred-table helper must exist');
  const helper = report.slice(start, end);
  assert.match(helper, /scroll\.setFillViewport\(true\)/);
  assert.match(helper, /viewport\.setGravity\(Gravity\.CENTER_HORIZONTAL\)/);
  assert.match(helper, /ViewGroup\.LayoutParams\.MATCH_PARENT/);
  assert.match(helper, /ViewGroup\.LayoutParams\.WRAP_CONTENT/);
  // Other report tables continue to use the original non-centering helper.
  assert.match(report, /private void table\(LinearLayout card, List<String\[\]> rows\)/);
});

test('native Calendar uses the current native bilingual header and live local date/time fields', async () => {
  const calendar = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(calendar, /NativeUi\.addHeader\(page, this, "SMV CALENDAR"/);
  assert.match(calendar, /தமிழ் பஞ்சாங்கம் & நாட்காட்டி/);
  assert.match(calendar, /selectedIso = formatNow\("yyyy-MM-dd", DEFAULT_TIMEZONE\)/);
  assert.match(calendar, /String today = formatNow\("dd\/MM\/yyyy", DEFAULT_TIMEZONE\)/);
  assert.match(calendar, /String currentTime = formatNow\("hh:mm:ss a", DEFAULT_TIMEZONE\)/);
  assert.match(calendar, /NativeInputParser\.attachDateMask\(date\)/);
  assert.match(calendar, /NativeInputParser\.attachTimeMask\(time\)/);
  assert.match(calendar, /private View buildPalanPanel\(\)/);
  assert.doesNotMatch(calendar, /import android[.]webkit|new WebView|WebViewClient/);
});


test('native production apps use the shared branded bilingual UI and live Calendar date defaults', async () => {
  const nativeUi = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/NativeUi.java');
  assert.match(nativeUi, /addHeader/);
  assert.match(nativeUi, /styleButton/);
  assert.match(nativeUi, /styleField/);
  assert.match(nativeUi, /styleOutput/);
  const calendar = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(calendar, /String today = formatNow\("dd\/MM\/yyyy", DEFAULT_TIMEZONE\);/);
  assert.match(calendar, /String currentTime = formatNow\("hh:mm:ss a", DEFAULT_TIMEZONE\)/);
  assert.match(calendar, /தேதி \/ Date/);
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
    if (path.startsWith('smvastroproduction/')) {
      assert.ok(source.includes('button("Forgot Password",'), 'ASTRO has a native Forgot Password action.');
    } else {
      assert.ok(source.includes('button("Forgot Password?",'), 'Role app has a native Forgot Password action.');
      assert.doesNotMatch(source, /கடவுச்சொல் மறந்துவிட்டதா/);
    }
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


test('SMV HOROSCOPE home navigation is standalone and Basic Horoscope preserves the requested input order', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const nativeUi = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeUi.java');

  assert.match(activity, /NativeUi\.addHeader\(rootPage, this, "SMV HOROSCOPE", "ஜாதகம் \/ Horoscope"\)/);
  assert.match(activity, /mainTitleButton\.setText\("ஜாதக கணிப்பு\\nHoroscope Calculation"\)/);
  assert.match(activity, /NativeUi\.styleCreamButton\(mainTitleButton\)/);
  assert.match(nativeUi, /public static void styleCreamButton\(Button button\)/);
  assert.match(nativeUi, /#FFF0CC/);
  assert.match(activity, /homeHoroscopeButton\.setText\("ஜாதகம்\\nHoroscope"\)/);
  assert.match(activity, /homeAdvancedButton\.setText\("மேம்பட்ட பகுப்பாய்வு\\nAdvanced Analysis"\)/);
  assert.match(activity, /homePredictionsButton\.setText\("ஜாதக பலன்கள்\\nHoroscope Predictions"\)/);
  assert.match(activity, /marriageTitleButton\.setText\("திருமண பொருத்த கணிப்பு\\nMarriage Matching Calculation"\)/);
  assert.match(activity, /NativeUi\.styleCreamButton\(marriageTitleButton\)/);
  assert.match(activity, /homeMarriageTenButton\.setText\("பத்து பொருத்தம்\\nTen Porutham"\)/);
  assert.match(activity, /homeMarriageAdvancedButton\.setText\("மேம்பட்ட திருமணப் பொருத்தம்\\nAdvanced Marriage Matching"\)/);
  assert.match(activity, /homeHoroscopeButton\.setOnClickListener\(view -> openHoroscopeInput\(HOROSCOPE_BASIC\)\)/);
  assert.match(activity, /homeAdvancedButton\.setOnClickListener\(view -> openHoroscopeInput\(HOROSCOPE_ADVANCED_I_IV\)\)/);
  assert.match(activity, /homePredictionsButton\.setOnClickListener\(view -> openHoroscopeInput\(HOROSCOPE_PREDICTIONS\)\)/);
  assert.match(activity, /homeMarriageTenButton\.setOnClickListener\(view -> openMarriageMatching\(NativeMarriageMatchingView\.ENTRY_TEN_PORUTHAM\)\)/);
  assert.match(activity, /homeMarriageAdvancedButton\.setOnClickListener\(view -> openMarriageMatching\(NativeMarriageMatchingView\.ENTRY_ADVANCED\)\)/);
  assert.match(activity, /page\.setVisibility\(View\.GONE\)/);
  assert.doesNotMatch(activity, /analysisActions|advancedAnalysisButton|marriageMatchingButton/);

  const name = activity.indexOf('name = field(page, "ஜாதகப் பெயர் / Native Name", "")');
  const gender = activity.indexOf('TextView genderCaption = text("பாலினம் / Gender"');
  const language = activity.indexOf('TextView languageCaption = text("பலன் மொழி / Result Language"');
  const style = activity.indexOf('TextView styleCaption = text("ஜாதகக் கட்ட அமைப்பு / Chart Style"');
  const date = activity.indexOf('date = field(page, "பிறந்த தேதி / Birth date');
  const time = activity.indexOf('time = field(page, "பிறந்த நேரம் / Birth time');
  const place = activity.indexOf('locationSearch = field(page, "பிறந்த இடம் / Birth Place');
  const utc = activity.indexOf('heading("UTC நேர மாற்றம் / UTC Time")');
  const calculate = activity.indexOf('calculate = new Button(this)');
  assert.ok(name >= 0 && gender > name && language > gender && style > language
      && date > style && time > date && place > time && utc > place && calculate > utc,
    'Basic Horoscope fields must be ordered Native Name → Gender → Result Language → Chart Style → Birth Date → Time → Place → UTC.');

  const resultHost = activity.indexOf('page.addView(resultHost, params())');
  const reportActions = activity.indexOf('page.addView(reportActions, params())');
  const savedHeading = activity.indexOf('heading("சேமித்த ஜாதகங்கள் / Saved Horoscopes"');
  assert.ok(resultHost >= 0 && reportActions > resultHost && savedHeading > reportActions);
  assert.ok(activity.slice(savedHeading).includes('renderSavedHoroscopes();'));
  assert.match(activity, /showReportActions\(\)/);
  assert.doesNotMatch(activity, /analysisActions/);
  assert.match(activity, /private void openHoroscopeInput\(int mode\)/);
  assert.match(activity, /HOROSCOPE_ADVANCED_I_IV/);
  assert.match(activity, /HOROSCOPE_PREDICTIONS/);
  assert.match(activity, /inlineAnalysisRenderer\.renderInlineBaseSections\(resultHost\)/);
  assert.match(activity, /inlineAnalysisRenderer\.renderInlinePredictions\(resultHost\)/);
  assert.match(activity, /saveReportButton = new LinearLayout\(this\)/);
  assert.match(activity, /downloadPdfButton\.setText\("பதிவிறக்கு\\nDownload"\)/);
});

test('SMV HOROSCOPE Native starts at the new Home menu and keeps native calculation independent', async () => {
  const source = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const gradle = await read('smvhoroscopeproduction/build.gradle');
  const debugStrings = await read('smvhoroscopeproduction/src/debug/res/values/strings.xml');

  const header = source.indexOf('NativeUi.addHeader(rootPage, this, "SMV HOROSCOPE"');
  const title = source.indexOf('mainTitleButton.setText("ஜாதக கணிப்பு\\nHoroscope Calculation")');
  const menu = source.indexOf('homeMenu = new LinearLayout(this)');
  assert.ok(header >= 0 && title > header && menu > title,
    'The cream Horoscope Calculation title and separate red navigation buttons begin below the app header.');
  assert.doesNotMatch(source, /Firebase|Email|Password|Register|Login|Logout|accountEmail|accountPassword|accountName|accountPhone|registrationFields|authStatus/i);
  assert.doesNotMatch(source, /signInWithPassword|signUp|send-verification-email|send-password-reset-email|restoreSession|loginAccount|registerAccount|requestPasswordReset|completeLogin|logoutAccount|sessionToken|sessionUid|sessionRole|authWorker|AUTH_PREFS|SMV_FIREBASE_API_KEY/);
  assert.match(source, /deleteSharedPreferences\("smv-horoscope-native-auth"\)/);
  assert.match(source, /locationSearch[.]addTextChangedListener/);
  assert.match(source, /NativeInputParser[.]createInput/);
  assert.match(source, /runtime[.]calculate\(input\)/);
  assert.doesNotMatch(gradle, /SMV_FIREBASE_API_KEY|SMV_FIREBASE_PROJECT_ID|buildConfig true/);
  assert.match(gradle, /debug \{[\s\S]{0,180}applicationIdSuffix "\.debug"[\s\S]{0,100}versionNameSuffix "-debug"/);
  assert.match(debugStrings, /<string name="app_name">SMV HOROSCOPE DEBUG<\/string>/);
  assert.match(await read('smvhoroscopeproduction/src/main/AndroidManifest.xml'), /android[.]permission[.]INTERNET/);
});

test('SMV HOROSCOPE provides fast inline offline-first location autocomplete', async () => {
  const base = 'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/';
  const horoscope = await read(base + 'NativeHoroscopeActivity.java');
  const offline = await read(base + 'NativeOfflinePlaceSearch.java');
  const database = await read(base + 'NativePlaceDatabase.java');
  const gradle = await read('smvhoroscopeproduction/build.gradle');

  const timeIndex = horoscope.indexOf('time = field(page, "பிறந்த நேரம்');
  const locationIndex = horoscope.indexOf('locationSearch = field(page, "பிறந்த இடம்');
  const calculateIndex = horoscope.indexOf('calculate = new Button(this)', locationIndex);
  assert.ok(timeIndex >= 0 && locationIndex > timeIndex && calculateIndex > locationIndex);

  assert.match(horoscope, /locationSearch[.]addTextChangedListener/);
  assert.match(horoscope, /locationHandler\.post\(pendingLocationSearch\)/);
  assert.match(horoscope, /postDelayed\(pendingOnlineLocationSearch, 240L\)/);
  assert.match(horoscope, /locationResultsScroll/);
  assert.match(horoscope, /locationResultsScroll = new LocationResultsScrollView\(this\)/);
  assert.match(horoscope, /class LocationResultsScrollView extends ScrollView/);
  assert.match(horoscope, /onInterceptTouchEvent\(android[.]view[.]MotionEvent event\)/);
  assert.match(horoscope, /requestParentIntercept\(parent, listCanScroll\)/);
  assert.match(horoscope, /if \(!listCanScroll\) \{/);
  assert.match(horoscope, /outer form[\s\S]*ScrollView may take over on the next MOVE event/);
  assert.doesNotMatch(horoscope, /locationResultsScroll[.]setOnTouchListener/);
  assert.match(horoscope, /locationResultsScroll[.]post\(\(\) -> locationResultsScroll[.]scrollTo\(0, 0\)\)/);
  assert.match(horoscope, /Offline இடத் தரவைத் திறக்க முடியவில்லை/);
  assert.match(horoscope, /NativeOfflinePlaceSearch[.]search\(\s*getApplicationContext\(\), query, 70\)/);
  assert.match(horoscope, /locationOnlineWorker[.]submit/);
  assert.match(horoscope, /locationWorker[.]submit/);
  assert.doesNotMatch(horoscope, /activeOfflineLocationSearch/);
  assert.match(horoscope, /onlineConnection[.]disconnect\(\)/);
  assert.match(horoscope, /locationTimezoneWorker[.]execute/);
  assert.match(horoscope, /setConnectTimeout\(2500\)/);
  assert.match(horoscope, /setReadTimeout\(3500\)/);
  assert.match(horoscope, /"&limit=70&lang=en"/);
  assert.doesNotMatch(horoscope, /locationSearchButton|new AlertDialog[.]Builder/);
  assert.match(horoscope, /String bundledZone = place[.]optString\("timezone"/);
  assert.match(horoscope, /applyBirthLocation\(place, lat, lon, bundledZone\)/);
  assert.match(horoscope, /\/api\/locations\/timezone\?lat=/);
  assert.match(horoscope, /latitude[.]setText\(String[.]valueOf\(lat\)\)/);
  assert.match(horoscope, /longitude[.]setText\(String[.]valueOf\(lon\)\)/);
  assert.match(horoscope, /timezone[.]setText\(zoneId\)/);
  // One memory-mapped, indexed database serves India and worldwide places.
  assert.match(offline, /bundled-offline-places/);
  assert.match(offline, /offline-india/);
  assert.match(offline, /offline-world/);
  assert.match(offline, /openFd\(NativePlaceDatabase[.]ASSET_PATH\)/);
  assert.match(offline, /FileChannel[.]MapMode[.]READ_ONLY/);
  assert.match(database, /native\/places\/smv-places[.]smvdb/);
  assert.match(database, /findChunk/);
  assert.match(database, /compareLoosePrefix/);
  assert.match(database, /tamilToSearchLatin/);
  assert.match(database, /addRegionMatches/);
  assert.match(gradle, /verifyOfflinePlaceDatabase/);
  assert.match(gradle, /noCompress[.]add\("smvdb"\)/);
  assert.match(gradle, /public\/horoscope\/offline\/places\/india/);
  const manifest = JSON.parse(await read('public/horoscope/offline/places/india-manifest.json'));
  const pRows = JSON.parse(await read('public/horoscope/offline/places/india/p.json'));
  assert.equal(manifest.records, 557995);
  assert.ok(pRows.some(row => String(row[1]).toLowerCase() === 'perambalur'
    || (Array.isArray(row[8]) && row[8].some(alias => String(alias).toLowerCase() === 'perambalur'))),
    'The bundled P-shard contains Perambalur for offline-only search.');
});

test('SMV HOROSCOPE shows North, South and East chart-style buttons in one row without literal slash-n text', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const start = horoscope.indexOf('LinearLayout styleRow = choiceRow()');
  const end = horoscope.indexOf('refreshChoices();', start);
  const row = horoscope.slice(start, end);
  assert.match(row, /styleRow[.]setWeightSum\(3f\)/);
  const north = row.indexOf('styleNorth = choice(styleRow');
  const south = row.indexOf('styleSouth = choice(styleRow');
  const east = row.indexOf('styleEast = choice(styleRow');
  assert.ok(north >= 0 && south > north && east > south, 'North, South and East choices stay in that horizontal order.');
  assert.ok(row.includes('"வட\\nNorth"') && row.includes('"தென்\\nSouth"') && row.includes('"கிழக்கு\\nEast"'),
    'Each bilingual button uses a real Java newline escape.');
  assert.doesNotMatch(row, /\\\\n/, 'No double-escaped slash-n is shown to the user.');
  const refreshStart = horoscope.indexOf('private void refreshChoices()');
  const refreshEnd = horoscope.indexOf('private LinearLayout choiceRow()', refreshStart);
  const refresh = horoscope.slice(refreshStart, refreshEnd);
  assert.match(refresh, /compactChartStyleChoice\(styleSouth\)/);
  assert.match(refresh, /compactChartStyleChoice\(styleNorth\)/);
  assert.match(refresh, /compactChartStyleChoice\(styleEast\)/);
  assert.match(horoscope, /button[.]setMinWidth\(0\)/);
  assert.match(horoscope, /button[.]setMinimumWidth\(0\)/);
  assert.match(horoscope, /button[.]setMaxLines\(2\)/);
});

test('SMV HOROSCOPE displays location search results below Birth Place and coordinates below the results', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const runtime = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  const engine = await read('public/horoscope/native-horoscope-engine.mjs');
  const placeField = horoscope.indexOf('locationSearch = field(page, "பிறந்த இடம் / Birth Place", "")');
  const resultsView = horoscope.indexOf('locationResultsScroll = new LocationResultsScrollView(this)');
  const resultsAdded = horoscope.indexOf('page.addView(locationResultsScroll, locationResultsParams)');
  const searchStatus = horoscope.indexOf('locationStatus = text("இரண்டு எழுத்துகள் உள்ளிட்டவுடன் ஊர்ப் பெயர்கள் இங்கே தோன்றும்.", 13, false)');
  const statusAdded = horoscope.indexOf('page.addView(locationStatus, params())');
  const latitudeField = horoscope.indexOf('latitude = field(latitudeColumn, "Latitude", "")');
  const longitudeField = horoscope.indexOf('longitude = field(longitudeColumn, "Longitude", "")');
  assert.ok(placeField >= 0 && resultsView > placeField && resultsAdded > resultsView
    && searchStatus > resultsAdded && statusAdded > searchStatus
    && latitudeField > statusAdded && longitudeField > latitudeField,
    'Search results must come immediately below Birth Place; the search status must follow the results and precede Latitude/Longitude.');
  assert.match(horoscope, /latitude\.setFocusable\(false\)/);
  assert.match(horoscope, /longitude\.setFocusable\(false\)/);
  assert.match(horoscope, /latitude\.setText\(String\.valueOf\(lat\)\)/);
  assert.match(horoscope, /longitude\.setText\(String\.valueOf\(lon\)\)/);
  assert.match(horoscope, /heading\("UTC நேர மாற்றம் \/ UTC Time"\)/,
    'The UTC Time section heading must remain visible.');
  assert.match(horoscope, /utcStatus = text\("பிறந்த இடம் தேர்வு செய்த பிறகு/);
  assert.match(horoscope, /NativeUi\.styleOutput\(utcStatus\)/);
  assert.match(horoscope, /page\.addView\(utcStatus, params\(\)\)/);
  assert.match(horoscope, /renderUtcTimeDisplay\(resolved\)/);
  assert.match(horoscope, /பிறந்த இட Timezone:/);
  assert.match(horoscope, /UTC Offset:/);
  assert.match(horoscope, /UTC Date & Time:/);
  assert.doesNotMatch(horoscope, /Show UTC Time|utcPreviewButton|previewUtcBirthTime/,
    'Only the manual Show UTC Time button must be removed; the UTC display stays visible.');
  assert.match(runtime, /SMVNativeHoroscope\.resolveBirthTime/);
  assert.match(engine, /export function resolveBirthTime\(input\)/);
  assert.ok(engine.includes("const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(date);"), "UTC resolver must use digit regexes rather than literal backslashes");
  assert.match(engine, /offsetMinutesAt\(timezone, date, time\)/);
  assert.match(engine, /utcDateTime: new Date\(utcMs\)\.toISOString\(\)/);
  assert.match(engine, /result\.utcContext = utcContext/);
});

test('Native HOROSCOPE calculation result sections have no rounded outer card border', async () => {
  const nativeUi = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeUi.java');
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java');
  const start = nativeUi.indexOf('public static LinearLayout addSectionCard(');
  const end = nativeUi.indexOf('/** Table cell;', start);
  const section = nativeUi.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(section, /card\.setPadding\(0,/);
  assert.doesNotMatch(section, /setBackground\(|setStroke\(|GradientDrawable/,
    'Report section containers must not draw an outer card or border.');
  assert.match(section, /heading\.setText\(title\)/);
  assert.match(section, /card\.addView\(bar, barParams\)/);
  assert.match(report, /NativeUi\.addSectionCard\(host, context/);
});

test('SMV CUSTOMER home shows one colored Register box instead of the Create Account section', async () => {
  const customer = await read('smvcustomerproduction/src/main/java/in/smvastroservices/customer/NativeRoleActivity.java');
  const home = customer.slice(customer.indexOf('private void showHome'), customer.indexOf('private void showCustomerForm'));
  assert.match(home, /registrationCard\("Register"/);
  assert.doesNotMatch(home, /புதிய கணக்கு|Create an account|Customer Registration|பதிவுப் படிவத்தைத் திறக்க/);
  assert.match(customer, /private void registrationCard\(String title, Runnable action\)/);
  assert.match(customer, /background\.setColor\(0xFF1769AA\)/);
});

test('Native HOROSCOPE packages all India places and the worldwide GeoNames places as one compact indexed database', async () => {
  const appDir = 'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/';
  const gradle = await read('smvhoroscopeproduction/build.gradle');
  const indiaManifest = await read('public/horoscope/offline/places/india-manifest.json');
  const search = await read(appDir + 'NativeOfflinePlaceSearch.java');
  const database = await read(appDir + 'NativePlaceDatabase.java');
  const activity = await read(appDir + 'NativeHoroscopeActivity.java');
  const generator = await read('scripts/build-native-worldwide-places.mjs');
  const workflow = await read('.github/workflows/build-smv-horoscope-production-apk.yml');

  assert.match(indiaManifest, /"records":557995/);
  // The 60+ MB India JSON shards and the gzip worldwide shards are no longer copied into the APK.
  assert.ok(!gradle.includes('prepareOfflineIndiaPlaceAssets'));
  assert.ok(!gradle.includes('generatedOfflineWorldwidePlaceAssets'));
  assert.ok(gradle.includes('prepareOfflinePlaceDatabase'));
  assert.ok(gradle.includes('verifyOfflinePlaceDatabase'));
  assert.ok(gradle.includes('public/horoscope/offline/places/india'));
  assert.ok(gradle.includes('generatedOfflinePlaceDatabase'));
  assert.match(gradle, /indiaRecords < 550000L/);
  assert.match(gradle, /worldRecords < 100000L/);
  assert.match(search, /countryCode/);
  assert.match(database, /SMVPLDB1/);
  assert.match(database, /Inflater\(true\)/);
  assert.doesNotMatch(database + search, /GZIPInputStream|JSONArray/,
    'The place database is read as binary chunks, never as multi-MB JSON.');
  assert.match(activity, /NativeOfflinePlaceSearch\.search/);
  // The location-data credit card is intentionally not rendered in the native UI.
  // Keep attribution in the generated database metadata.
  assert.doesNotMatch(activity, /GeoNames\.org|CC BY 4\.0/);
  assert.match(generator, /cities500\.zip/);
  assert.match(generator, /countryCode === INDIA_COUNTRY_CODE/);
  assert.match(generator, /smv-places\.smvdb/);
  assert.match(generator, /CC BY 4\.0/);
  assert.match(workflow, /scripts\/build-native-worldwide-places\.mjs/);
  assert.match(workflow, /test\/native-worldwide-place-dataset\.test\.mjs/);
});


test('SMV HOROSCOPE saves completed native reports by native name and reopens them in the native report UI', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const calculation = activity.slice(activity.indexOf('runtime.calculate(input)'), activity.indexOf('private void loadGochara'));
  assert.ok(calculation.indexOf('return;') < calculation.indexOf('lastInput = inputSnapshot'),
    'Only a successful calculation may become the active saved-report input.');
  assert.ok(activity.includes('final JSONObject inputSnapshot = new JSONObject(input.toString());'));
  assert.ok(activity.includes('lastInput = null;' + String.fromCharCode(10) + '        lastResult = null;'));
  assert.match(activity, /new File\(getFilesDir\(\), "saved-horoscopes"\)/);
  assert.match(activity, /record\.put\("nativeName", nativeName\)/);
  assert.match(activity, /record\.put\("result", new JSONObject\(lastResult\.toString\(\)\)\)/);
  assert.match(activity, /record\.put\("gochara", lastGochara == null/);
  assert.match(activity, /private void saveCurrentHoroscope\(\)/);
  assert.match(activity, /private void openSavedHoroscope\(File savedFile\)/);
  assert.match(activity, /row\.setOnClickListener\(view -> openSavedHoroscope\(savedFile\)\)/);
  assert.match(activity, /report\.render\(lastResult, lastGochara, englishResult, chartStyle, selectedPlace, name\.getText\(\)\.toString\(\)\)/);
  assert.match(activity, /Saved Horoscopes/);
});

test('SMV HOROSCOPE Native report provides a separate A4 PDF download through Android document picker', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  assert.match(activity, /private void requestHoroscopePdfDownload\(\)/);
  assert.match(activity, /new Intent\(Intent\.ACTION_CREATE_DOCUMENT\)/);
  assert.match(activity, /createPdf\.setType\("application\/pdf"\)/);
  assert.match(activity, /private void writeNativeHoroscopePdf\(File outputFile\)/);
  assert.match(activity, /new PdfDocument\(\)/);
  assert.match(activity, /PdfDocument\.PageInfo\.Builder/);
  assert.match(activity, /Print|PDF_PAGE_WIDTH/);
  assert.match(activity, /Canvas pdfCanvas = pdfPage\.getCanvas\(\)/);
  assert.match(activity, /exportHost\.draw\(pdfCanvas\)/);
  assert.doesNotMatch(activity, /Bitmap/);
  assert.doesNotMatch(activity, /drawBitmap/);
  assert.doesNotMatch(activity, /createBitmap/);
  assert.doesNotMatch(activity, /resultHost\.draw\(canvas\)/);
  assert.match(activity, /getContentResolver\(\)\.openOutputStream\(destination, "w"\)/);
  assert.match(activity, /PDF downloaded successfully/);
});


test('Native HOROSCOPE Advanced Analysis uses one full-screen selector layer at a time', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const view = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeAdvancedAnalysisView.java');
  assert.match(activity, /rootFrame = new FrameLayout\(this\)/);
  assert.match(activity, /openHoroscopeInput\(HOROSCOPE_ADVANCED_I_IV\)/);
  assert.match(activity, /openHoroscopeInput\(HOROSCOPE_PREDICTIONS\)/);
  assert.match(activity, /renderInlineBaseSections\(resultHost\)/);
  assert.match(activity, /renderInlinePredictions\(resultHost\)/);
  assert.match(view, /renderInlineBaseSections\(LinearLayout target\)/);
  assert.match(view, /renderInlineMain\("I"\)/);
  assert.match(view, /renderInlineMain\("II"\)/);
  assert.match(view, /renderInlineMain\("III"\)/);
  assert.match(view, /renderInlineMain\("IV"\)/);
  assert.match(view, /void renderInlinePredictions\(LinearLayout target\)/);
  assert.match(view, /headings\("V"\)/);
  assert.match(view, /private void renderMainMenu\(\)/);
  assert.match(view, /class Page/);
  assert.match(view, /List<Page> history/);
  assert.match(view, /renderMainMenu\(\)/);
  assert.match(view, /renderHeadingMenu\(Page page\)/);
  assert.match(view, /renderSubheadingMenu\(Page page\)/);
  assert.match(view, /renderDetailPage\(Page page\)/);
  assert.match(view, /boolean handleBack\(\)/);
  assert.doesNotMatch(view, /new Spinner|Spinner mainSpinner/);
});

test('Native HOROSCOPE Marriage Matching offers both Ten Porutham methods and full two-person Deep Analysis', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const view = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeMarriageMatchingView.java');

  assert.match(activity, /new NativeMarriageMatchingView\(this, rootFrame, runtime,\s*englishResult,\s*entryPoint/);
  assert.match(activity, /marriageMatchingView != null && marriageMatchingView[.]handleBack[(][)]/);
  assert.match(activity, /private void openMarriageMatching\(int entryPoint\)/);
  assert.match(activity, /openMarriageMatching\(NativeMarriageMatchingView\.ENTRY_TEN_PORUTHAM\)/);
  assert.match(activity, /openMarriageMatching\(NativeMarriageMatchingView\.ENTRY_ADVANCED\)/);
  assert.match(view, /static final int ENTRY_TEN_PORUTHAM = 1/);
  assert.match(view, /static final int ENTRY_ADVANCED = 2/);
  const advancedEntryStart = view.indexOf('else if (entryPoint == ENTRY_ADVANCED)');
  const advancedEntryEnd = view.indexOf('} else {', advancedEntryStart);
  const advancedEntry = view.slice(advancedEntryStart, advancedEntryEnd);
  assert.ok(advancedEntryStart >= 0 && advancedEntryEnd > advancedEntryStart,
    'Advanced Marriage Matching entry route must exist.');
  assert.match(advancedEntry, /matchMode = MODE_ADVANCED/);
  assert.match(advancedEntry, /history\.add\(new Page\(INPUT, ""\)\)/,
    'Advanced Marriage Matching must open directly on the Bride/Groom birth-details form.');
  assert.match(view, /runtime[.]matching\(request\)/);
  assert.match(view, /runtime[.]matchingBasic\(request\)/);
  assert.match(view, /MODE_BASIC/);
  assert.match(view, /MODE_ADVANCED/);
  assert.match(view, /METHOD_MENU/);
  assert.match(view, /RASI_INPUT/);
  assert.match(view, /renderMethodMenu\(\)/);
  assert.match(view, /renderRasiInput\(\)/);
  assert.match(view, /bodyScroll\.setFillViewport\(true\)/);
  assert.match(view, /bodyScroll\.setMinimumHeight\(NativeUi\.dpValue\(context, 360\)\)/);
  assert.match(view, /body\.setMinimumHeight\(NativeUi\.dpValue\(context, 360\)\)/);
  assert.match(view, /shell\.addView\(status, matchWrap\(\)\);[\s\S]*?shell\.addView\(bodyScroll, new LinearLayout\.LayoutParams\(\s*ViewGroup\.LayoutParams\.MATCH_PARENT, ViewGroup\.LayoutParams\.MATCH_PARENT\)\)/,
    'The status stays above a ScrollView that fills the remaining measured screen height.');
  assert.doesNotMatch(view, /new LinearLayout\.LayoutParams\(\s*ViewGroup\.LayoutParams\.MATCH_PARENT, 0, 1f\)/,
    'The marriage input must not rely on a zero-height weighted ScrollView.');
  assert.match(view, /bodyScroll\.setVisibility\(View\.VISIBLE\)/);
  assert.match(view, /body\.getChildCount\(\) == 0/);
  assert.match(view, /renderBirthInput\(\)/);
  assert.match(view, /renderPersonBirthForm\(brideFields/);
  assert.match(view, /renderPersonBirthForm\(groomFields/);
  assert.match(view, /new PersonFields\("bride"\)/);
  assert.match(view, /new PersonFields\("groom"\)/);
  assert.match(view, /buildPersonInput\(brideFields, "F"\)/);
  assert.match(view, /buildPersonInput\(groomFields, "M"\)/);
  assert.match(view, /person[.]date = field/);
  assert.match(view, /person[.]time = field/);
  assert.match(view, /person[.]place = field/);
  assert.match(view, /NativeOfflinePlaceSearch[.]search/);
  assert.match(view, /starPadaOptions\(int rasiIndex\)/);
  assert.match(view, /int padaIndex = rasiIndex \* 9 \+ offset/);
  assert.match(view, /The Nakshatra padas that actually fall in that Rasi|ராசியில் வரும் நட்சத்திரப் பாதங்கள்/);
  assert.match(view, /push\(matchMode == MODE_ADVANCED \? RESULTS : BASIC/);
  assert.match(view, /By Birth Details/);
  assert.match(view, /By Rasi \/ Nakshatra/);
  assert.match(view, /மேம்பட்ட திருமணப் பொருத்த ஆய்வு/);

  const advancedResults = view.slice(view.indexOf('private void renderResultsMenu'),
    view.indexOf('private void renderBasic()'));
  assert.match(advancedResults, /I[.] பத்து பொருத்தம்/);
  assert.match(advancedResults, /II[.] மேம்பட்ட திருமணப் பொருத்த ஆய்வு/);
  assert.match(advancedResults, /renderBasicContent\(false\)/);
  assert.match(advancedResults, /renderDeepMenuContent\(\)/);
  assert.ok(advancedResults.indexOf('I. பத்து பொருத்தம்')
    < advancedResults.indexOf('II. மேம்பட்ட திருமணப் பொருத்த ஆய்வு'));
  assert.doesNotMatch(advancedResults, /addSelector|push\(BASIC|push\(DEEP_MENU/,
    'Advanced results must show both inner sections continuously instead of a second two-choice menu.');
  assert.match(view, /createSelectionBoxAdapter\(List<String> values\)/);
  assert.match(view, /styleSelectionSpinner\(Spinner spinner\)/);
  assert.match(view, /spinner[.]setBackground\(NativeUi[.]inputBackground\(context\)\)/);
  assert.match(view, /styleSelectionText\(TextView item, boolean dropdown\)/);
  assert.doesNotMatch(view, /Button back = new Button|← பின்|← Back|மூடு\\\\nClose/,
    'No in-screen Back or Close button should be rendered.');
  assert.match(view, /boolean handleBack\(\)/);
  assert.match(view, /Page leaving = history[.]remove\(history[.]size\(\) - 1\)/);
  assert.doesNotMatch(view, /currentInput|currentResult|currentIsBride|currentIsGroom/,
    'Marriage Matching must not depend on an already calculated Horoscope or treat one partner as pre-filled.');

  assert.match(view, /renderPersonMenu\(String person\)/);
  assert.match(view, /renderPersonDetail\(String key\)/);
  assert.ok(view.includes('push(PERSON_DETAIL,person+"|"+area)'));
  const overviewOnly = view.slice(view.indexOf('private void renderDeepDetail'),
    view.indexOf('private void renderPersonMenu'));
  assert.doesNotMatch(overviewOnly, /Iterator<String> keys|for\s*\(/);
  assert.match(view, /Basic Nakshatra Porutham/);
  assert.match(view, /15-Year Timeline/);
  assert.match(view, /transitYears/);
  assert.match(view, /overlap/);
  assert.doesNotMatch(view, /HoroscopeReport|NativeAdvancedAnalysisView|SMVDeep[.]engine/);
});

test('all 43 existing prediction domains are individually selectable in native Advanced Analysis', async () => {
  const domains = await read('public/horoscope/smv-deep-domains.js');
  const view = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeAdvancedAnalysisView.java');
  const ids = [...domains.matchAll(/D\('([^']+)'/g)].map(match => match[1]);
  assert.equal(ids.length, 43);
  for (const id of ids) {
    assert.ok(view.includes('"' + id + '"'), 'Native prediction selector is missing domain: ' + id);
  }
});
