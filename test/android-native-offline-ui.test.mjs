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
    { gradle: 'smvhoroscopeproduction/build.gradle', manifest: 'smvhoroscopeproduction/src/main/AndroidManifest.xml', activity: 'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java', launcher: '.NativeHoroscopeActivity', hasLegacyWebViewMainActivity: false },
    { gradle: 'smvcalendarproduction/build.gradle', manifest: 'smvcalendarproduction/src/main/AndroidManifest.xml', activity: 'smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java', launcher: '.NativeCalendarActivity' }
  ];
  for (const product of products) {
    const gradle = await read(product.gradle);
    const manifest = await read(product.manifest);
    const nativeActivity = await read(product.activity);
    if (product.hasLegacyWebViewMainActivity === false) {
      assert.equal(gradle.includes('exclude "**/MainActivity.java"'), false);
      await assert.rejects(
        read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java'),
        error => error && error.code === 'ENOENT'
      );
    } else {
      assert.ok(gradle.includes('exclude "**/MainActivity.java"'));
    }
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

test('SMV HOROSCOPE form orders Name, Gender, Result Language and Chart Style before birth details', async () => {
  const source = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const name = source.indexOf('name = field(page, "ஜாதகப் பெயர் / Native Name", "")');
  const gender = source.indexOf('TextView genderCaption = text("பாலினம் / Gender"');
  const language = source.indexOf('TextView languageCaption = text("பலன் மொழி / Result Language"');
  const style = source.indexOf('TextView styleCaption = text("ஜாதகக் கட்ட அமைப்பு / Chart Style"');
  const date = source.indexOf('date = field(page, "பிறந்த தேதி / Birth date (DD/MM/YYYY)", "")');
  const time = source.indexOf('time = field(page, "பிறந்த நேரம் / Birth time", "")');
  assert.ok(name >= 0 && gender > name && language > gender && style > language && date > style && time > date,
    'Native Name → Gender → Result Language → Chart Style → Birth Date → Birth Time.');
  assert.ok(source.includes('genderMale = choice(genderRow, "ஆண்\\nMale"'));
  assert.ok(source.includes('genderFemale = choice(genderRow, "பெண்\\nFemale"'));
  assert.match(source, /setGender\("M"\)/);
  assert.match(source, /setGender\("F"\)/);
  assert.match(source, /date\.setHint\("DD\/MM\/YYYY or DD\/MM\/YYY"\)/);
  assert.match(source, /time\.setHint\("HH:MM:SS"\)/);
  assert.match(source, /input\.put\("gender", selectedGender\)/);
});

test('native date and time input supports year 1–3599 and IANA timezone offsets', async () => {
  const parser = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/NativeInputParser.java');
  assert.match(parser, /year < 1 \|\| year > 3599/);
  assert.match(parser, /DD\/MM\/YYYY \(year 1–3599\)/);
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
    'bhavaChart(chart', 'bhavaTable(chart)', 'strengthTable(chart)',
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
  assert.doesNotMatch(report, /shadbala\\(chart\\)|bhavaBala\\(chart\\)/,
    'Basic Horoscope must not render Shadbala or Bhava Bala.');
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

test('Native HOROSCOPE report switches Tamil/English and recalculates only when the selected language changes', async () => {
  const text = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeText.java');
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java');

  // Vocabulary lookup accepts either the canonical Tamil token or an English token
  // returned by older/generated reports, and maps both to the selected language.
  assert.match(text, /WORDS\.put\(ta, pair\)/);
  assert.match(text, /WORDS\.putIfAbsent\(en, pair\)/);
  assert.match(text, /WORDS\.putIfAbsent\(en\.toLowerCase\(Locale\.ROOT\), pair\)/);

  // The selected language is now part of the native calculation input.
  assert.match(activity, /private String calculationDataLanguage\(\) \{ return englishResult \? "en" : "ta"; \}/);
  assert.match(activity, /lastResult = result/);
  assert.match(activity, /report\.render\(lastResult, lastGochara, englishResult, chartStyle/);
  assert.match(activity, /private void setResultLanguage\(boolean english\)[\s\S]*?boolean changed = englishResult != english;[\s\S]*?if \(changed && lastResult != null && runtime != null\) calculate\(\);[\s\S]*?else renderReport\(\);/);
  assert.match(report, /private String w\(String raw\) \{ return HoroscopeText\.word\(raw, en\); \}/);
});

test('Native HOROSCOPE error messages stay localized and hide raw exception details', async () => {
  const messages = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/UserMessage.java');
  assert.match(messages, /static String of\(Throwable error, boolean en\)/);
  assert.match(messages, /date must/);
  assert.match(messages, /time must/);
  assert.match(messages, /latitude/);
  assert.match(messages, /sandbox/);
  assert.match(messages, /Please enter a valid birth date/);
  assert.match(messages, /சரியான பிறந்த தேதியை உள்ளிடவும்/);
  assert.match(messages, /Please select the birth place from the list/);
  assert.doesNotMatch(messages, /return\s+[^;]*getMessage\(\)/,
    'Raw exception messages must never be returned directly to the user.');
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

test('native Calendar localizes the live hero date and includes the current Tamil solar day in English mode', async () => {
  const calendar = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const nativeUi = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeUi.java');
  const calendarReport = await read('public/horoscope/native-calendar-report.mjs');

  assert.ok(calendar.includes('heroLine = NativeUi.addHeader(page, this, "SMV CALENDAR", "")'));
  assert.ok(calendar.includes('WEEKDAY_TA = {"ஞாயிறு", "திங்கள்", "செவ்வாய்", "புதன்", "வியாழன்", "வெள்ளி", "சனி"}'));
  assert.ok(calendar.includes('MONTH_TA = {"ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்"'));
  assert.ok(calendar.includes('WEEKDAY_EN = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"}'));
  assert.ok(calendar.includes('MONTH_EN = {"January", "February", "March", "April", "May", "June"'));

  const heroStart = calendar.indexOf('private void showInstantHero()');
  const heroEnd = calendar.indexOf('/** Draws the last stored result', heroStart);
  const hero = calendar.slice(heroStart, heroEnd);
  assert.ok(hero.includes('englishResult ? WEEKDAY_EN[c.get(Calendar.DAY_OF_WEEK) - 1]'));
  assert.ok(hero.includes('WEEKDAY_TA[c.get(Calendar.DAY_OF_WEEK) - 1]'));
  assert.ok(hero.includes('englishResult ? MONTH_EN[c.get(Calendar.MONTH)] : MONTH_TA[c.get(Calendar.MONTH)]'));
  assert.ok(hero.includes('heroLine.setText(weekday + " · " + c.get(Calendar.DAY_OF_MONTH) + " "'));

  const renderStart = calendar.indexOf('private void renderMonth()');
  const renderEnd = calendar.indexOf('private void renderMonthPlaceholder', renderStart);
  const render = calendar.slice(renderStart, renderEnd);
  assert.ok(render.includes('showInstantHero();'));
  assert.ok(render.includes('monthModel.optJSONObject(englishResult ? "en" : "ta")'));
  assert.ok(render.includes('JSONArray days = monthLang.optJSONArray("days");'));
  assert.ok(render.includes('today.equals(day.optString("date"))'));
  assert.ok(render.includes('solarDay = day.optString("tamilDay", "");'));
  assert.ok(calendarReport.includes("tamilDay: d.tamilSolar?.day ?? '—'"),
    'The native month-grid contract must provide the actual Tamil solar day for the selected date.');
  assert.ok(render.includes('sub.substring(0, yearSeparator) + " " + solarDay + " · " + sub.substring(yearSeparator + 3)'));
  assert.ok(render.includes('heroLine.setText(heroLine.getText().toString() + " · " + sub)'));

  const languageStart = calendar.indexOf('private void setLanguage(boolean english)');
  const languageEnd = calendar.indexOf('private void setStyle', languageStart);
  const language = calendar.slice(languageStart, languageEnd);
  assert.ok(language.includes('englishResult = english;'));
  assert.ok(language.includes('showInstantHero();'));
  assert.ok(language.includes('renderMonth();'));

  assert.ok(nativeUi.includes('public static TextView addHeader(LinearLayout page, Context context, String title, String subtitle)'));
  assert.ok(calendar.includes('selectedIso = formatNow("yyyy-MM-dd", DEFAULT_TIMEZONE)'));
  assert.ok(calendar.includes('String today = formatNow("dd/MM/yyyy", DEFAULT_TIMEZONE)'));
  assert.ok(calendar.includes('String currentTime = formatNow("HH:mm:ss", DEFAULT_TIMEZONE)'));
  assert.ok(calendar.includes('NativeInputParser.attachDateMask(date)'));
  assert.ok(calendar.includes('NativeInputParser.attachTimeMask(time)'));
  assert.ok(calendar.includes('private View buildPalanPanel()'));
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
  assert.match(calendar, /String currentTime = formatNow\("HH:mm:ss", DEFAULT_TIMEZONE\)/);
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


test('SMV HOROSCOPE Home displays both headings with all six choices', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const nativeUi = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeUi.java');
  const homeStart = activity.indexOf('private ScrollView buildHomeScreen()');
  const homeEnd = activity.indexOf('private void openHoroscopeTier(int tier)', homeStart);
  const home = activity.slice(homeStart, homeEnd);
  assert.ok(home.includes('NativeUi.addHeader(home, this, "SMV HOROSCOPE", "ஜாதகம் / Horoscope")'));
  assert.ok(home.includes('NativeUi.addCreamTitleBox(home, this, "ஜாதகக் கணிப்பு", "Create Horoscope")'));
  assert.ok(home.includes('NativeUi.addCreamTitleBox(home, this, "திருமணப் பொருத்தம்", "Marriage Compatibility")'));
  assert.equal(home.split('addHomeAction(home,').length - 1, 6);
  for (const label of [
    'அடிப்படை ஜாதகம்\\nBasic Horoscope',
    'மேம்பட்ட ஜாதகம்\\nAdvanced Horoscope',
    'ஜாதக பலன்கள்\\nHoroscope Results',
    'அடிப்படை திருமணப் பொருத்தம்\\nBasic Marriage Compatibility',
    'மேம்பட்ட திருமணப் பொருத்தம்\\nAdvanced Marriage Compatibility',
    'திருமணப் பொருத்த பலன்கள்\\nMarriage Compatibility Predictions'
  ]) assert.ok(home.includes('"' + label + '"'), 'missing Home option: ' + label);
  for (const action of [
    'openHoroscopeTier(0)', 'openHoroscopeTier(1)', 'openHoroscopeTier(2)',
    'openMarriageMethods(false)', 'openDeepMarriageMatching(false)', 'openDeepMarriageMatching(true)'
  ]) assert.ok(home.includes(action), 'missing Home action: ' + action);
  assert.doesNotMatch(home, /navigateTo\\(SCREEN_(?:HOROSCOPE|MARRIAGE)_MENU\\)/);
  assert.ok(activity.includes('report.handleBackPressed()'));
  assert.ok(activity.includes('marriageScreen.handleBackPressed()'));
  assert.ok(activity.includes('NativeUi.styleCompactButton(button)'));
  assert.ok(nativeUi.includes('public static void addCreamTitleBox('));
  assert.doesNotMatch(activity, /Back to Home|Back to Inputs|முகப்பிற்குத் திரும்பு|உள்ளீட்டிற்குத் திரும்பு/);
});


test('SMV HOROSCOPE Basic Marriage star and birth-detail paths both calculate Porutham', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const nativeUi = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeUi.java');
  const screen = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MarriageMatchingScreen.java');
  const engine = await read('public/horoscope/native-marriage-engine.mjs');
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MarriageReport.java');
  const methodStart = activity.indexOf('private ScrollView buildMarriageMethodsScreen()');
  const methodEnd = activity.indexOf('private void openMarriageRasiInput()', methodStart);
  const methods = activity.slice(methodStart, methodEnd);
  assert.ok(methods.includes('"ராசி மற்றும் நட்சத்திரம்\\nRasi & Nakshatra"'));
  assert.ok(methods.includes('"பிறந்த தேதி, நேரம், இடம்\\nBirth Date, Time & Place"'));
  assert.ok(activity.includes('private void openMarriageRasiInput()'));
  assert.ok(activity.includes('private void openMarriageBirthInput()'));
  assert.ok(activity.includes('openBasicMarriageMatching(true)'));
  assert.ok(activity.includes('openBasicMarriageMatching(false)'));
  assert.ok(activity.includes('private void openBasicMarriageMatching(boolean starOnly)'));
  assert.ok(activity.includes('englishResult, false, true, starOnly'));
  assert.ok(screen.includes('boolean basicOnly, boolean initialStarMode'));
  assert.ok(screen.includes('this.basicOnly = basicOnly'));
  assert.ok(screen.includes('modeCaption.setVisibility(View.GONE)'));
  assert.ok(screen.includes('modeRow.setVisibility(View.GONE)'));
  assert.ok(screen.includes('new BirthPlacePicker(activity, fullForm'));
  assert.ok(screen.includes('matchButton.setOnClickListener(view -> match())'));
  assert.ok(screen.includes('runtime.marriage(snapshot)'));
  assert.ok(screen.includes('basicOnly ? "basicBirth" : "full"'));
  assert.ok(engine.includes("if (input.mode === 'basicBirth')"));
  assert.ok(engine.includes('porutham: poruthamFromCharts(brideChart, groomChart, language)'));
  assert.ok(report.includes('if ("basicBirth".equals(result.optString("mode")))'));
  assert.ok(report.includes('if (porutham != null) poruthamBlock(basic, porutham, bride, groom)'));
  assert.ok(nativeUi.includes('public static void styleSpinner(Spinner spinner)'));
  assert.ok(screen.includes('boolean handleBackPressed()'));
  assert.doesNotMatch(activity, /Back to Home|Back to Inputs|முகப்பிற்குத் திரும்பு|உள்ளீட்டிற்குத் திரும்பு/);
});
test('SMV HOROSCOPE Basic Marriage methods keep both inputs and remove obsolete duplicate screens', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const methodStart = activity.indexOf('private ScrollView buildMarriageMethodsScreen()');
  const methodEnd = activity.indexOf('private void openMarriageRasiInput()', methodStart);
  const methods = activity.slice(methodStart, methodEnd);
  assert.ok(methods.includes('"ராசி மற்றும் நட்சத்திரம்\\nRasi & Nakshatra"'));
  assert.ok(methods.includes('"பிறந்த தேதி, நேரம், இடம்\\nBirth Date, Time & Place"'));
  assert.ok(methods.includes('() -> openMarriageRasiInput()'));
  assert.ok(methods.includes('() -> openMarriageBirthInput()'));
  assert.match(activity, /private void openMarriageRasiInput\(\) \{\s+openBasicMarriageMatching\(true\);/);
  assert.match(activity, /private void openMarriageBirthInput\(\) \{\s+openBasicMarriageMatching\(false\);/);
  assert.ok(activity.includes('case SCREEN_MARRIAGE_METHODS: target = marriageMethodScreen; break;'));
  assert.ok(activity.includes('case SCREEN_MARRIAGE_MATCHING: target = marriageMatchingScreen; break;'));
  for (const obsolete of [
    'buildHoroscopeMenuScreen', 'buildMarriageMenuScreen', 'SCREEN_HOROSCOPE_MENU',
    'SCREEN_MARRIAGE_MENU', 'SCREEN_MARRIAGE_RASI', 'SCREEN_MARRIAGE_BIRTH',
    'buildMarriageRasiScreen', 'buildMarriageBirthScreen', 'RASI_TA', 'RASI_EN',
    'NAKSHATRA_BY_RASI', 'addRasiNakshatraPerson', 'addMarriageBirthPerson',
    'addSpinnerLabel(', 'fieldFor(', 'predictionMarriageMode', 'openMarriageAdvancedBirthInput'
  ]) assert.ok(!activity.includes(obsolete), 'obsolete Horoscope code remains: ' + obsolete);
});



test('SMV HOROSCOPE Native starts with the selected tier heading and contains no email/Firebase account features', async () => {
  const source = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const gradle = await read('smvhoroscopeproduction/build.gradle');

  const header = source.indexOf('NativeUi.addHeader(page, this, "SMV HOROSCOPE"');
  const create = source.indexOf('horoscopeTierHeading = text("ஜாதகக் கணிப்பு\\nCreate Horoscope", 20, true)');
  assert.ok(header >= 0 && create > header, 'The selected Horoscope subheading is shown immediately after the app header.');
  assert.ok(source.includes('horoscopeTierHeading.setText(tamil[selectedHoroscopeTier] + "\\n" + english[selectedHoroscopeTier])'));
  assert.doesNotMatch(source, /Firebase|Email|Password|Register|Login|Logout|accountEmail|accountPassword|accountName|accountPhone|registrationFields|authStatus/i);
  assert.doesNotMatch(source, /signInWithPassword|signUp|send-verification-email|send-password-reset-email|restoreSession|loginAccount|registerAccount|requestPasswordReset|completeLogin|logoutAccount|sessionToken|sessionUid|sessionRole|authWorker|AUTH_PREFS|SMV_FIREBASE_API_KEY/);
  assert.ok(source.includes('deleteSharedPreferences("smv-horoscope-native-auth")'));
  assert.ok(source.includes('locationSearch.addTextChangedListener'));
  assert.ok(source.includes('NativeInputParser.createInput'));
  assert.ok(source.includes('runtime.calculate(input)'));
  assert.doesNotMatch(gradle, /SMV_FIREBASE_API_KEY|SMV_FIREBASE_PROJECT_ID|buildConfig true/);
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
  assert.match(horoscope, /heading\("UTC நேர மாற்றம் \/ UTC Time", NativeUi\.INK, 14\)/,
    'The UTC Time section heading must remain visible.');
  assert.match(horoscope, /utcStatus = text\("பிறந்த இடம் தேர்வு செய்த பிறகு/);
  assert.match(horoscope, /NativeUi\.styleOutput\(utcStatus\)/);
  assert.match(horoscope, /page\.addView\(utcStatus, params\(\)\)/);
  assert.match(horoscope, /renderUtcTimeDisplay\(resolved\)/);
  // The UTC display now follows the selected result language.
  assert.ok(horoscope.includes('(englishResult ? "Birth place timezone: " : "பிறந்த இட நேர மண்டலம்: ")'));
  assert.ok(horoscope.includes('(englishResult ? "\\nUTC Offset: " : "\\nUTC வேறுபாடு: ")'));
  assert.ok(horoscope.includes('(englishResult ? "\\nUTC Date & Time: " : "\\nUTC தேதி & நேரம்: ")'));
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

test('SMV HOROSCOPE Native report provides a separate A4 vector PDF download through the shared export engine', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const exporter = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativePdfExport.java');
  assert.match(activity, /private void requestHoroscopePdfDownload\(\)/);
  assert.match(activity, /new Intent\(Intent\.ACTION_CREATE_DOCUMENT\)/);
  assert.match(activity, /createPdf\.setType\("application\/pdf"\)/);
  assert.match(activity, /private void writeNativeHoroscopePdf\(File outputFile\)/);
  assert.match(activity, /NativePdfExport\.write\(this, exportHost, outputFile, "SMV HOROSCOPE"\)/);
  assert.match(exporter, /new PdfDocument\(\)/);
  assert.match(exporter, /PdfDocument\.PageInfo\.Builder/);
  assert.match(exporter, /PDF_LAYOUT_DPI|a4PrintLayoutWidthPx/);
  assert.match(exporter, /Canvas canvas = pdfPage\.getCanvas\(\)/);
  assert.match(exporter, /exportHost\.draw\(canvas\)/);
  assert.doesNotMatch(exporter, /Bitmap/);
  assert.doesNotMatch(exporter, /drawBitmap/);
  assert.doesNotMatch(exporter, /createBitmap/);
  assert.doesNotMatch(activity, /resultHost\.draw\(canvas\)/);
  assert.match(activity, /getContentResolver\(\)\.openOutputStream\(destination, "w"\)/);
  assert.match(activity, /PDF downloaded successfully/);
});
