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

test('Calendar report tables remain horizontally swipeable with readable bounded cell widths', async () => {
  const report = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarReportView.java');
  const ui = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeUi.java');
  assert.match(report, /new HorizontalScrollView\(context\)/);
  assert.match(report, /setHorizontalScrollBarEnabled\(true\)/);
  assert.match(report, /ViewGroup[.]LayoutParams[.]WRAP_CONTENT, ViewGroup[.]LayoutParams[.]WRAP_CONTENT/);
  assert.match(ui, /cell[.]setMinWidth\(dp\(context, 82\)\)/);
  assert.match(ui, /cell[.]setMaxWidth\(dp\(context, 220\)\)/);
  assert.match(ui, /cell[.]setMaxLines\(5\)/);
});

test('Calendar month cells use a compact, full-width mobile grid', async () => {
  const month = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/CalendarMonthView.java');
  assert.match(month, /box[.]setMinimumHeight\(dp\(64\)\)/);
  assert.match(month, /ev[.]setTextSize\(9\)/);
  assert.match(month, /ev[.]setMaxLines\(2\)/);
  assert.match(month, /lp[.]setMargins\(dp\(1\), dp\(1\), dp\(1\), dp\(1\)\)/);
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

test('Calendar section containers remove the redundant outer card and use the full mobile width', async () => {
  const ui = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeUi.java');
  assert.match(ui, /PAGE_PAD_DP = 8/);
  assert.match(ui, /page[.]setPadding\(dp\(page, PAGE_PAD_DP\), dp\(page, 10\), dp\(page, PAGE_PAD_DP\)/);
  const sectionCard = ui.slice(ui.indexOf('public static LinearLayout addSectionCard'), ui.indexOf('public static TextView tableCell'));
  assert.match(sectionCard, /card[.]setBackgroundColor\(Color[.]TRANSPARENT\)/);
  assert.doesNotMatch(sectionCard, /d[.]setStroke\(/);
});

test('Calendar Event star choices display only the Nakshatra name', async () => {
  const activity = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(activity, /"star"[.]equals\(fieldType\) \? optionLabel : fieldLabel \+ " — " \+ optionLabel/);
  assert.match(activity, /starField \? source[.]get\(i\) : f\[1\] \+ " — " \+ source[.]get\(i\)/);
  assert.match(activity, /"Select Nakshatra"/);
  assert.match(activity, /"நட்சத்திரத்தைத் தேர்ந்தெடுக்கவும்"/);
});

test('Android emulator CI enables KVM and explicitly opts into TCG only as fallback', async () => {
  const workflow = await read('.github/workflows/test-smv-calendar-native-ui-emulator.yml');
  assert.match(workflow, /cancel-in-progress: true/);
  assert.match(workflow, /Enable KVM group permissions for Android emulator/);
  assert.match(workflow, /99-kvm4all[.]rules/);
  assert.match(workflow, /sudo udevadm control --reload-rules/);
  assert.match(workflow, /sudo udevadm trigger --name-match=kvm/);
  assert.match(workflow, /ANDROID_I_WANT_MY_TCG=yes/);
  assert.match(workflow, /disable-linux-hw-accel: auto/);
  assert.match(workflow, /emulator-boot-timeout: 900/);
  assert.match(workflow, /working-directory: \\?\$\\?\{?\$\{\{ github[.]workspace \}\}/);
  assert.match(workflow, /find smvcalendarproduction\\/build\\/outputs -type f -name '\\*?[.]apk'/);
  assert.match(workflow, /Calendar debug APK was not found in Gradle build outputs/);
  assert.match(workflow, /adb wait-for-device/);
  assert.match(workflow, /sys[.]boot_completed/);
});
