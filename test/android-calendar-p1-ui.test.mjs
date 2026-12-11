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
  assert.match(activity, /NativeIndiaPlaceSearch[.]search/);
  assert.match(activity, /NativeWorldwidePlaceSearch[.]search/);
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

test('Calendar chart directions are arranged East, South and North in one compact row', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  const east = activity.indexOf('styleEast = choice(styleRow, "கிழக்கு / East"');
  const south = activity.indexOf('styleSouth = choice(styleRow, "தெற்கு / South"');
  const north = activity.indexOf('styleNorth = choice(styleRow, "வடக்கு / North"');
  assert.ok(east >= 0 && east < south && south < north);
  assert.match(activity, /private void styleChartChoice\(Button button\)/);
  assert.match(activity, /button[.]setSingleLine\(true\)/);
  assert.match(activity, /button[.]setMinimumWidth\(0\)/);
});

test('Calendar packages both offline location datasets with licence metadata and retains Swiss Ephemeris offline assets', async () => {
  const gradle = await read('smvcalendarproduction/build.gradle');
  const india = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeIndiaPlaceSearch.java');
  const worldwide = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeWorldwidePlaceSearch.java');
  const runtime = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  assert.match(gradle, /assets[.]srcDir\(generatedOfflineIndiaPlaceAssets[.]get\(\)[.]asFile\)/);
  assert.match(gradle, /assets[.]srcDir\(generatedOfflineWorldwidePlaceAssets[.]get\(\)[.]asFile\)/);
  assert.match(gradle, /dependsOn\("verifyOfflineIndiaPlaceAssets", "verifyOfflineWorldwidePlaceAssets"\)/);
  assert.match(gradle, /manifest[.]license != "CC BY 4[.]0"/);
  assert.match(india, /native\/places\/india\//);
  assert.match(worldwide, /native\/places\/worldwide\//);
  assert.match(worldwide, /bundled-world-geonames/);
  assert.match(runtime, /native\/swisseph[.]wasm/);
  for (const year of ['06', '12', '18', '24']) {
    assert.ok(runtime.includes('native/sepl_' + year + '.se1'));
    assert.ok(runtime.includes('native/semo_' + year + '.se1'));
  }
  assert.match(runtime, /native\/swisseph[.]wasm/);
  assert.match(runtime, /SUFFIXES = \{"06", "12", "18", "24"\}/);
  assert.match(runtime, /provideAsset\("native\/sepl_" \+ suffix \+ "[.]se1"/);
  assert.match(runtime, /provideAsset\("native\/semo_" \+ suffix \+ "[.]se1"/);
  assert.match(runtime, /forceOffline/);
  assert.match(gradle, /expandOfflineWorldwidePlaceAssets/);
  assert.match(gradle, /GZIPInputStream/);
  assert.match(gradle, /transferTo\(output\)/);
  assert.match(gradle, /packagedAssetFormat = "plain-json"/);
});
