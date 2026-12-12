import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFile(path.join(root, relative), 'utf8');

test('Calendar place selection links coordinates and IANA timezone without changing offline calculation', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(activity, /LOCATION_BACKEND = "https:\/\/smvastroservices[.]astroservices[.]workers[.]dev"/);
  assert.match(activity, /NativeOfflinePlaceSearch[.]search/);
  assert.match(activity, /NativeOfflinePlaceSearch[.]warm/);
  assert.doesNotMatch(activity, /NativeIndiaPlaceSearch|NativeWorldwidePlaceSearch/);
  assert.match(activity, /offline India and worldwide places/);
  assert.match(activity, /\/api\/locations\/search\?q=/);
  assert.match(activity, /\/api\/locations\/timezone\?lat=/);
  assert.match(activity, /selectSearchedPlace\(JSONObject row/);
  assert.match(activity, /Math[.]abs\(lat\) > 90/);
  assert.match(activity, /Math[.]abs\(lon\) > 180/);
  assert.match(activity, /isValidIanaTimezone\(timezone[.]getText\(\)[.]toString\(\)\)/);
  assert.match(activity, /refreshCalculateEnabled\(\)/);
  assert.match(activity, /runtime[.]calculate\(input\)/);
  assert.match(activity, /Manual location values/);
  assert.match(activity, /locationWorker[.]shutdownNow\(\)/);
});

test('Calendar restored and programmatic place values do not trigger user-edit watchers', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(activity, /suppressPlaceWatcher = true;[\s\S]*suppressLocationFields = true;[\s\S]*suppressLiveInputWatcher = true;/);
  assert.match(activity, /if \(!suppressLiveInputWatcher\) liveMode = false/);
  assert.match(activity, /suppressLiveInputWatcher = true;[\s\S]*date[.]setText\(formatNow/);
  assert.match(activity, /private void refreshCalculateEnabled\(\)/);
});

test('Calendar report sections are created lazily near the active scroll viewport', async () => {
  const report = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarReportView.java');
  const render = report.slice(report.indexOf('void render('), report.indexOf('void renderVisibleSections'));
  assert.match(render, /new LazySection\(/);
  assert.doesNotMatch(render, /renderBlocks\(/);
  assert.match(report, /setOnScrollChangeListener/);
  assert.match(report, /renderVisibleSections\(scrollY\)/);
  assert.match(report, /renderBlocks\(section[.]body/);
  assert.match(report, /section[.]rendered = true/);
});

test('Calendar Hora and Saturn tables fit the mobile screen while other dense tables remain swipeable', async () => {
  const report = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarReportView.java');
  const ui = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeUi.java');
  assert.match(report, /"hora"[.]equals\(sectionId\) \|\| "saturn"[.]equals\(sectionId\)/);
  assert.match(report, /private void table\([^\n]+boolean fullWidth\)/);
  assert.match(report, /if \(fullWidth\) \{[\s\S]*?card[.]addView\(table, lp\);/);
  assert.match(report, /weightedCell\(2, 0\)/);
  assert.match(report, /weightedCell\(2, 1\)/);
  assert.match(report, /new HorizontalScrollView\(context\)/);
  assert.match(report, /setHorizontalScrollBarEnabled\(true\)/);
  assert.match(ui, /tableCell\(Context context, String value, boolean header, String tone, boolean fullWidth\)/);
  assert.match(ui, /cell[.]setMaxWidth\(dp\(context, 220\)\)/);
  assert.match(ui, /cell[.]setMaxLines\(Integer[.]MAX_VALUE\)/);
});

test('Calendar month cells remain compact and readable on mobile', async () => {
  const month = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarMonthView.java');
  assert.match(month, /box[.]setMinimumHeight\(dp\(64\)\)/);
  assert.match(month, /ev[.]setTextSize\(9\)/);
  assert.match(month, /ev[.]setMaxLines\(1\)/);
  assert.match(month, /accessibilityLabel[.]append\(", "/);
});

test('Calendar permits only secure place search networking and supports Android Force Dark', async () => {
  const manifest = await read('smvcalendarproduction/src/main/AndroidManifest.xml');
  assert.match(manifest, /android[.]permission[.]INTERNET/);
  assert.match(manifest, /android:usesCleartextTraffic="false"/);
  assert.match(manifest, /android:forceDarkAllowed="true"/);
  assert.doesNotMatch(manifest, /ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION/);
});

test('Calendar report timezone drives Today labels and daily prediction date', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(activity, /formatNow\("yyyy-MM-dd", timezone[.]getText\(\)[.]toString\(\)\)/);
  assert.match(activity, /formatNow\("dd\/MM\/yyyy", zone\)/);
  assert.match(activity, /formatNow\("hh:mm:ss a", zone\)/);
});


test('Calendar removes section outer cards and uses the full mobile width', async () => {
  const ui = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeUi.java');
  assert.match(ui, /PAGE_PAD_DP = 6/);
  assert.match(ui, /dp\(page, PAGE_PAD_DP\), dp\(page, 8\), dp\(page, PAGE_PAD_DP\)/);
  const sections = ui.slice(ui.indexOf('public static LinearLayout addSectionCard'), ui.indexOf('public static TextView tableCell'));
  assert.match(sections, /card[.]setBackgroundColor\(Color[.]TRANSPARENT\)/);
  assert.match(sections, /card[.]setPadding\(dp\(context, 2\)/);
  assert.doesNotMatch(sections, /setStroke/);
});

test('Calendar bride and groom Rasi, Lagna and Nakshatra selectors show full names in compact dropdowns', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(activity, /private void profileSpinner\(LinearLayout panel, String key, String label/);
  assert.match(activity, /labels[.]add\(source[.]get\(i\)\)/);
  assert.match(activity, /profileSpinner\(panel, f\[0\], f\[1\], values, labels\)/);
  assert.match(activity, /labels[.]add\(options[.]optJSONObject\(k\)[.]optString\("label"\)\)/);
  assert.match(activity, /STAR_TA = \{[\s\S]*"ரேவதி"\}/);
  assert.match(activity, /RASI_TA = \{[\s\S]*"மீனம்"\}/);
});


test('Calendar event and sub-event changes preserve the current report viewport', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const panel = activity.slice(activity.indexOf('private View buildMuhurthamPanel'), activity.indexOf('private void weddingFields'));
  assert.match(panel, /refreshMuhurthamPanel\(\)/);
  assert.doesNotMatch(panel, /renderReport\(\)/);
  assert.match(activity, /private void refreshMuhurthamPanel\(\)/);
  assert.match(activity, /current[.]getLocationOnScreen\(previousLocation\)/);
  assert.match(activity, /scrollView[.]scrollBy\(0, nextLocation\[1\] - previousLocation\[1\]\)/);
  assert.match(activity, /parent[.]removeView\(current\)/);
});

test('Calendar chart directions stay in one three-column row with each bilingual label inside one button', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const ui = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeUi.java');
  const east = activity.indexOf('styleEast = choice(styleRow, "கிழக்கு\\nEast"');
  const south = activity.indexOf('styleSouth = choice(styleRow, "தெற்கு\\nSouth"');
  const north = activity.indexOf('styleNorth = choice(styleRow, "வடக்கு\\nNorth"');
  assert.ok(east >= 0 && east < south && south < north);
  assert.ok(activity.includes('NativeUi.styleCompactChoice(styleEast'));
  assert.ok(activity.includes('NativeUi.styleCompactChoice(styleSouth'));
  assert.ok(activity.includes('NativeUi.styleCompactChoice(styleNorth'));
  const styleRow = activity.slice(activity.indexOf('LinearLayout styleRow = choiceRow()'),
    activity.indexOf('monthCard = NativeUi.addSectionCard'));
  assert.equal(styleRow.split('choice(styleRow').length - 1, 3);
  const compact = ui.slice(ui.indexOf('public static void styleCompactChoice'), ui.indexOf('/** Small outlined action button'));
  assert.ok(compact.includes('button.setTextSize(10)'));
  assert.ok(compact.includes('button.setSingleLine(false)'));
  assert.ok(compact.includes('button.setMaxLines(2)'));
  assert.ok(compact.includes('button.setMinimumWidth(0)'));
});

test('Calendar packages one compact India + Worldwide .smvdb and retains Swiss Ephemeris offline assets', async () => {
  const gradle = await read('smvcalendarproduction/build.gradle');
  const database = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativePlaceDatabase.java');
  const search = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeOfflinePlaceSearch.java');
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const runtime = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  const builder = await read('scripts/build-native-worldwide-places.mjs');

  assert.ok(gradle.includes('assets.srcDir(generatedOfflinePlaceDatabase.get().asFile)'));
  assert.ok(gradle.includes('noCompress.add("smvdb")'));
  assert.ok(gradle.includes('prepareOfflinePlaceDatabase'));
  assert.ok(gradle.includes('verifyOfflinePlaceDatabase'));
  assert.ok(gradle.includes('indiaRecords < 550000L'));
  assert.ok(gradle.includes('worldRecords < 100000L'));
  assert.ok(gradle.includes('manifest.license != "CC BY 4.0"'));
  assert.doesNotMatch(gradle, /generatedOfflineIndiaPlaceAssets|generatedOfflineWorldwidePlaceAssets|expandOfflineWorldwidePlaceAssets|GZIPInputStream/);
  assert.ok(database.includes("assets/native/places/smv-places.smvdb"));
  assert.ok(database.includes("SMVPLDB1"));
  assert.ok(database.includes('String[] tokens = strictQuery.split(" ");'));
  assert.ok(database.includes("for (int split = tokens.length - 1; split >= 1; split--)"));
  assert.ok(database.includes("String[] filters = new String[tokens.length - split]"));
  assert.ok(search.includes("NativePlaceDatabase.ASSET_PATH"));
  assert.ok(search.includes("FileChannel.MapMode.READ_ONLY"));
  assert.ok(search.includes('"locationSource", place.india ? "offline-india" : "offline-world"'));
  assert.ok(activity.includes("NativeOfflinePlaceSearch.search"));
  assert.doesNotMatch(activity, /NativeIndiaPlaceSearch|NativeWorldwidePlaceSearch/);
  assert.ok(builder.includes('smv-places.smvdb'));
  assert.ok(runtime.includes('native/swisseph.wasm'));
  assert.ok(runtime.includes('SUFFIXES = {"06", "12", "18", "24"}'));
  assert.ok(runtime.includes('provideAsset("native/sepl_" + suffix + ".se1"'));
  assert.ok(runtime.includes('provideAsset("native/semo_" + suffix + ".se1"'));
  assert.ok(runtime.includes('forceOffline'));
});

test('Calendar compact offline place search leaves the existing form layout unchanged', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const start = activity.indexOf('private void buildUi()');
  const end = activity.indexOf('private void applyWindowInsets', start);
  const ui = activity.slice(start, end);
  const place = ui.indexOf('place = field(inputs, "இடம் தேடல் / Search Place", "Perambalur")');
  const status = ui.indexOf('locationStatus = text(');
  const statusAdded = ui.indexOf('inputs.addView(locationStatus, CalendarReportView.matchWrap())');
  const suggestions = ui.indexOf('locationSuggestions = new LinearLayout(this)');
  const suggestionsAdded = ui.indexOf('inputs.addView(locationSuggestions, CalendarReportView.matchWrap())');
  const latitude = ui.indexOf('latitude = field(inputs, "அட்சரேகை / Latitude", "11.2342")');
  const longitude = ui.indexOf('longitude = field(inputs, "தீர்க்கரேகை / Longitude", "78.8808")');
  const timezone = ui.indexOf('timezone = field(inputs, "நேர மண்டலம் / Time zone (IANA)", DEFAULT_TIMEZONE)');
  assert.ok(place >= 0 && status > place && suggestions > status && suggestionsAdded > suggestions
    && statusAdded > suggestionsAdded && latitude > statusAdded && longitude > latitude && timezone > longitude,
    'Search suggestions must appear directly below Search Place; the count/help status must follow the results before Latitude/Longitude.');
  assert.ok(ui.includes('attachPlaceSearch()'));
  assert.ok(ui.includes('attachManualLocationWatchers()'));
  assert.ok(ui.includes('attachLiveInputWatchers()'));
  assert.match(activity, /NativeInputParser[.]createInput/);
  assert.ok(activity.includes("runtime.calculate(input)"));
});

test('Calendar APK package validation runs after the release APK build for both PR and signed-release workflows', async () => {
  const workflow = await read('.github/workflows/build-smv-calendar-production-apk.yml');
  const prBuild = workflow.indexOf('Build CALENDAR release APK for pull-request asset validation');
  const signedBuild = workflow.indexOf('Build and sign SMV CALENDAR Release APK only');
  const packageValidation = workflow.indexOf('Verify packaged CALENDAR compact India + Worldwide .smvdb and Swiss Ephemeris assets');
  const signatureValidation = workflow.indexOf('Verify signed APK and existing permanent certificate');
  assert.ok(prBuild >= 0 && prBuild < packageValidation,
    'PR APK must be assembled before package validation.');
  assert.ok(signedBuild >= 0 && signedBuild < packageValidation,
    'Signed APK must be assembled before package validation on main.');
  assert.ok(packageValidation < signatureValidation,
    'Packaged assets must be validated before the certificate verification step.');
});

test('Android emulator smoke workflow boots without KVM and resolves the generated debug APK', async () => {
  const workflow = await read('.github/workflows/test-smv-calendar-native-ui-emulator.yml');
  const smoke = await read('.github/scripts/smv-calendar-emulator-smoke.sh');
  assert.match(workflow, /cancel-in-progress: true/);
  assert.match(workflow, /Enable KVM group permissions or configure TCG fallback/);
  assert.match(workflow, /99-kvm4all[.]rules/);
  assert.match(workflow, /ANDROID_I_WANT_MY_TCG=yes/);
  assert.match(workflow, /disable-linux-hw-accel: auto/);
  assert.match(workflow, /emulator-boot-timeout: 900/);
  assert.ok(workflow.includes('working-directory: ${{ github.workspace }}'));
  assert.ok(workflow.includes("find smvcalendarproduction/build -type f -name '*.apk'"));
  assert.match(workflow, /script: bash [.]github\/scripts\/smv-calendar-emulator-smoke[.]sh/);
  assert.match(smoke, /Calendar debug APK was not found under smvcalendarproduction\/build/);
  assert.match(smoke, /adb wait-for-device/);
  assert.match(smoke, /adb install "\$apk"/);
  assert.match(smoke, /am start -W -n in[.]smvastroservices[.]calendar\/[.]NativeCalendarActivity/);
  assert.match(smoke, /screencap -p > calendar-native-smoke[.]png/);
  assert.match(smoke, /trap .*calendar-native-smoke-logcat[.]txt/);
  assert.match(smoke, /uiautomator dump/);
  assert.match(smoke, /SMV CALENDAR/);
});


test('Calendar emulator smoke retries the transient Pixel Launcher ANR dialog before failing UI capture', async () => {
  const smoke = await read('.github/scripts/smv-calendar-emulator-smoke.sh');
  assert.match(smoke, /Pixel Launcher isn't responding/);
  assert.match(smoke, /android:id\/aerr_wait/);
  assert.match(smoke, /re[.]fullmatch\(r"\\\[/);
  assert.match(smoke, /adb shell input tap "\$wait_x" "\$wait_y"/);
  assert.match(smoke, /for attempt in \$\(seq 1 3\)/);
  assert.match(smoke, /grep -Fq "SMV CALENDAR" calendar-native-smoke-window[.]xml/);
  assert.match(smoke, /dumpsys activity activities/);
});

test('Calendar Tamil Hora number header stays on one line on narrow phones', async () => {
  const report = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarReportView.java');
  const nativeReport = await read('public/horoscope/native-calendar-report.mjs');
  assert.ok(nativeReport.includes("L(tamil, 'No.', 'எண்')"));
  assert.match(report, /weight = column == 0 \? 0[.]18f : \(column == 1 \? 0[.]34f : 0[.]48f\)/);
});

test('Calendar Saturn Transit summary keeps its four rows but removes their bordered boxes only', async () => {
  const report = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarReportView.java');
  assert.match(report, /boolean plainSaturnKeyValues = "saturn"[.]equals\(sectionId\)/);
  assert.match(report, /case "kv": keyValue\(card, block[.]optJSONArray\("rows"\), fullWidthTables, plainKeyValues\)/);
  const plain = report.slice(report.indexOf('private void plainKeyValue'), report.indexOf('void table('));
  assert.ok(plain.length > 0);
  assert.doesNotMatch(plain, /setBackground|setStroke|GradientDrawable/);
  assert.match(plain, /row[.]optString\("label"\)/);
  assert.match(plain, /row[.]optString\("value", "—"\)/);
  assert.match(report, /table\(card, block[.]optJSONArray\("head"\), block[.]optJSONArray\("rows"\)/);
});

test('Calendar shows the selected month grid immediately before offline month calculation finishes', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const monthView = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarMonthView.java');
  const loadAll = activity.slice(activity.indexOf('private void loadAll'), activity.indexOf('private void scheduleReportRefresh'));
  assert.ok(loadAll.indexOf('loadMonth(false)') < loadAll.indexOf('loadReport()'));
  const selectDate = activity.slice(activity.indexOf('private void selectDate'), activity.indexOf('private void shiftMonth'));
  assert.ok(selectDate.indexOf('selectedIso = iso') < selectDate.indexOf('date.setText'));
  const loadMonth = activity.slice(activity.indexOf('private void loadMonth'), activity.indexOf('private void loadCatalog'));
  assert.ok(loadMonth.indexOf('renderMonthPlaceholder(selectedDate)') < loadMonth.indexOf('runtime.calculate(input)'));
  assert.match(activity, /monthCache[.]put\(key, result\)/);
  assert.match(monthView, /void renderPlaceholder\(LinearLayout card, int year, int month/);
  assert.match(monthView, /placeholder[.]put\("days", days\)/);
  assert.match(monthView, /render\(card, placeholder, selectedDate, today, listener\)/);
});

test('Calendar moves Festivals and Holidays immediately below the month grid and removes the Today report card', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const monthCard = activity.indexOf('monthCard = NativeUi.addSectionCard');
  const festivalsHost = activity.indexOf('festivalHost = new LinearLayout');
  const inputs = activity.indexOf('LinearLayout inputs = NativeUi.addSectionCard');
  assert.ok(monthCard >= 0 && monthCard < festivalsHost && festivalsHost < inputs);
  assert.match(activity, /if \("festivals"[.]equals\(id\)\) \{[\s\S]*festivalSection = section/);
  assert.match(activity, /renderFestivalSection\(festivalSection\)/);
  assert.match(activity, /else if \(!"status"[.]equals\(id\)\)/);
});

test('Calendar Today • Now button is centred below Calculate instead of under Time', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const calculate = activity.indexOf('calculate.setText("கணக்கிடு');
  const now = activity.indexOf('now.setText("இன்று / Today');
  const status = activity.indexOf('status = text("கணக்கீட்டு இயந்திரம்');
  assert.ok(calculate >= 0 && calculate < now && now < status);
  assert.match(activity, /import android[.]view[.]Gravity;/);
  assert.match(activity, /nowRow[.]setGravity\(Gravity[.]CENTER\)/);
  assert.match(activity, /inputs[.]addView\(nowRow, nowRowParams\)/);
  assert.doesNotMatch(activity.slice(activity.indexOf('time = field'), activity.indexOf('place = field')),
    /now[.]setText/);
});


test('Calendar chart-style buttons keep one three-column row with two-line Tamil and English labels inside each box', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const ui = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeUi.java');
  assert.ok(activity.includes('styleEast = choice(styleRow, "கிழக்கு\\nEast"'));
  assert.ok(activity.includes('styleSouth = choice(styleRow, "தெற்கு\\nSouth"'));
  assert.ok(activity.includes('styleNorth = choice(styleRow, "வடக்கு\\nNorth"'));
  const styleRow = activity.slice(activity.indexOf('LinearLayout styleRow = choiceRow()'),
    activity.indexOf('monthCard = NativeUi.addSectionCard'));
  assert.equal(styleRow.split('choice(styleRow').length - 1, 3);
  assert.ok(activity.includes('NativeUi.styleCompactChoice(styleSouth'));
  assert.ok(activity.includes('NativeUi.styleCompactChoice(styleNorth'));
  assert.ok(activity.includes('NativeUi.styleCompactChoice(styleEast'));
  const compact = ui.slice(ui.indexOf('public static void styleCompactChoice'), ui.indexOf('/** Small outlined action button'));
  assert.ok(compact.includes('button.setTextSize(10)'));
  assert.ok(compact.includes('button.setSingleLine(false)'));
  assert.ok(compact.includes('button.setMaxLines(2)'));
  assert.ok(compact.includes('button.setGravity(Gravity.CENTER)'));
  assert.ok(compact.includes('button.setMinimumWidth(0)'));
});

test('Calendar header shows only a centred SMV CALENDAR title', async () => {
  const ui = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeUi.java');
  const header = ui.slice(ui.indexOf('public static void addHeader'), ui.indexOf('public static void styleLabel'));
  assert.match(header, /heading[.]setText\(title\)/);
  assert.match(header, /heading[.]setGravity\(Gravity[.]CENTER\)/);
  assert.match(header, /heading[.]setTextAlignment\(View[.]TEXT_ALIGNMENT_CENTER\)/);
  assert.match(header, /ViewGroup[.]LayoutParams[.]MATCH_PARENT/);
  assert.doesNotMatch(header, /BRAND_TEXT|TextView brand|TextView detail|setText\(subtitle\)|பஞ்சாங்கம்|Offline கணக்கீடு/);
});

test('Calendar Today button has enough row and bottom spacing so its full pill remains visible', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const start = activity.indexOf('LinearLayout nowRow = new LinearLayout(this)');
  const end = activity.indexOf('status = text("கணக்கீட்டு இயந்திரம்', start);
  const block = activity.slice(start, end);
  assert.match(block, /nowRow[.]setMinimumHeight\(dp\(60\)\)/);
  assert.match(block, /now[.]setMinHeight\(dp\(50\)\)/);
  assert.match(block, /now[.]setMaxLines\(1\)/);
  assert.match(block, /nowRowParams[.]bottomMargin = dp\(8\)/);
  assert.match(block, /inputs[.]addView\(nowRow, nowRowParams\)/);
});

test('Calendar date input formats existing digits and refreshes today only for live-mode sessions', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const parser = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/NativeInputParser.java');
  assert.match(activity, /date = field\(inputs, "தேதி \/ Date \(DD\/MM\/YYYY\)", today\)/);
  assert.match(activity, /NativeInputParser[.]attachDateMask\(date\)/);
  assert.match(activity, /if \(state == null \|\| liveMode\) goLive\(\); else loadAll\(\)/);
  assert.match(parser, /String initial = field[.]getText\(\)[.]toString\(\)/);
  assert.match(parser, /if \(!initial[.]isEmpty\(\)\) field[.]setText\(initial\)/);
  assert.match(parser, /if \(i == 2 \|\| i == 4\) \{\s*formatted[.]append\('\/'\)/);
});


test('Calendar DD/MM/YYYY mask can insert slash separators with the numeric keyboard', async () => {
  const parser = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/NativeInputParser.java');
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(parser, /import android[.]text[.]method[.]DigitsKeyListener/);
  assert.match(parser, /if \(!time\) \{[\s\S]*?field[.]setKeyListener\(DigitsKeyListener[.]getInstance\("0123456789\/"\)\)/);
  assert.ok(parser.indexOf('field.setKeyListener(DigitsKeyListener.getInstance("0123456789/"))')
    < parser.indexOf('field.addTextChangedListener'));
  assert.match(parser, /if \(i == 2 \|\| i == 4\) \{\s*formatted[.]append\('\/'\)/);
  assert.match(parser, /Pattern[.]compile\("\^\\\\(\\\\d\{2\}\\\\)\/\\\\(\\\\d\{2\}\\\\)\/\\\\(\\\\d\{3,4\}\\\\)\$"\)/);
  assert.match(parser, /year < 600 \|\| year > 2999/);
  assert.match(activity, /date[.]setInputType\(InputType[.]TYPE_CLASS_NUMBER\);[\s\S]{0,220}NativeInputParser[.]attachDateMask\(date\)/);
});


test('Calendar Muhurtham results never expose serialized JSON or bundled JavaScript as an error', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const load = activity.slice(activity.indexOf('private void loadMuhurtham()'), activity.indexOf('private void loadPalan()'));
  const safe = activity.slice(activity.indexOf('private String muhurthamErrorMessage'), activity.indexOf('private String rootMessage'));
  assert.match(load, /muhurthamError = error == null \? "" : muhurthamErrorMessage\(error\)/);
  assert.match(load, /muhurthamError = muhurthamErrorMessage\(error\)/);
  assert.match(safe, /value[.]length\(\) > 220/);
  assert.ok(safe.includes('value.startsWith("{")'));
  assert.ok(safe.includes('value.startsWith("[")'));
  assert.match(safe, /value[.]contains\("function\("\)/);
  assert.match(safe, /value[.]contains\("import\("\)/);
  assert.match(safe, /முகூர்த்தக் கணக்கீட்டை முடிக்க முடியவில்லை/);
});

test('Native five-planet retrograde and combustion periods use vertical date cards', async () => {
  const report = await read('public/horoscope/native-calendar-report.mjs');
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarReportView.java');
  const start = report.indexOf('// Five-planet periods use the supplied');
  const end = report.indexOf('// Rasi Palan placeholder', start);
  const block = report.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(block, /grahaBlocks[.]push\(cards\(items\)\)/);
  assert.match(block, /supplied five-planet retrograde\/combustion source data/);
  assert.match(block, /firstDate/);
  assert.match(activity, /case "cards": tiles\(card, block[.]optJSONArray\("items"\)\)/);
  assert.doesNotMatch(block, /blocks[.]push\(table\(/);
});
