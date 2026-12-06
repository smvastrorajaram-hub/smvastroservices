import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFile(path.join(root, relative), 'utf8');

test('Horoscope and Calendar expose separate native calculation screens', async () => {
  const horoscopeManifest = await read('smvhoroscopeproduction/src/main/AndroidManifest.xml');
  const calendarManifest = await read('smvcalendarproduction/src/main/AndroidManifest.xml');
  const horoscopeMain = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java');
  const calendarMain = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java');
  assert.match(horoscopeManifest, /\.NativeHoroscopeActivity/);
  assert.match(calendarManifest, /\.NativeCalendarActivity/);
  assert.match(horoscopeManifest, /<activity android:name="\.NativeHoroscopeActivity"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
  assert.match(calendarManifest, /<activity android:name="\.NativeCalendarActivity"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
  const horoscopeMainBlock = horoscopeManifest.match(/<activity[^>]*android:name="\.MainActivity"[\s\S]*?<\/activity>/);
  const calendarMainBlock = calendarManifest.match(/<activity[^>]*android:name="\.MainActivity"[\s\S]*?<\/activity>/);
  assert.ok(horoscopeMainBlock && calendarMainBlock);
  assert.doesNotMatch(horoscopeMainBlock[0], /android.intent.action.MAIN/);
  assert.doesNotMatch(calendarMainBlock[0], /android.intent.action.MAIN/);
  const horoscopeNative = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const calendarNative = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  assert.match(horoscopeNative, /Open online HOROSCOPE version/);
  assert.match(calendarNative, /Open online CALENDAR version/);
  assert.match(horoscopeNative, /smv_open_url/);
  assert.match(calendarNative, /smv_open_url/);
  assert.match(horoscopeMain, /EXTRA_URL = "smv_open_url"/);
  assert.match(calendarMain, /EXTRA_URL = "smv_open_url"/);
  assert.match(horoscopeMain, /private String resolveStartUrl\(Intent intent\)/);
  assert.match(calendarMain, /private String resolveStartUrl\(Intent intent\)/);
  assert.doesNotMatch(horoscopeMain, /ProgressBar|onProgressChanged|Native Offline/);
  assert.doesNotMatch(calendarMain, /ProgressBar|onProgressChanged|Native Offline/);
  assert.match(horoscopeMain, /root\.addView\(webView, webParams\)/);
  assert.match(calendarMain, /root\.addView\(webView, webParams\)/);
  assert.doesNotMatch(horoscopeMain, /webParams\.topMargin/);
  assert.doesNotMatch(calendarMain, /webParams\.topMargin/);
  assert.match(await read('smvhoroscopeproduction/build.gradle'), /project\(":smvnative"\)/);
  assert.match(await read('smvcalendarproduction/build.gradle'), /project\(":smvnative"\)/);
});

test('SMV ASTRO has a separate native dashboard and retains existing Firebase and FCM integration', async () => {
  const manifest = await read('smvastroproduction/src/main/AndroidManifest.xml');
  const main = await read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java');
  const dashboard = await read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java');
  assert.match(manifest, /\.NativeAstroDashboardActivity/);
  assert.match(manifest, /<activity[\s\S]*?android:name="\.NativeAstroDashboardActivity"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
  const mainActivityBlock = manifest.match(/<activity[^>]*android:name="\.MainActivity"[\s\S]*?<\/activity>/);
  assert.ok(mainActivityBlock);
  assert.doesNotMatch(mainActivityBlock[0], /android.intent.action.MAIN/);
  assert.match(manifest, /\.NativePushMessagingService/);
  assert.match(main, /NativeWebBridge\.install\(this, webView\)/);
  assert.match(await read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeWebBridge.java'), /NativeGoogleSignIn/);
  assert.doesNotMatch(main, /ProgressBar|onProgressChanged|Native Dashboard/);
  assert.match(dashboard, /Firebase login, registration, profile/);
  assert.match(dashboard, /smv_open_url/);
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

test('native Horoscope presents structured chart and Shadbala summaries', async () => {
  const horoscope = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  assert.match(horoscope, /SMV HOROSCOPE REPORT/);
  assert.match(horoscope, /லக்னம்/);
  assert.match(horoscope, /கிரக நிலைகள்/);
  assert.match(horoscope, /சட்பலம்/);
  assert.match(horoscope, /strength6/);
  assert.match(horoscope, /totalVirupa/);
  assert.match(horoscope, /components/);
  assert.match(horoscope, /பாவ பலம்/);
  assert.match(horoscope, /விம்சோத்தரி தசை விவரங்கள்/);
  assert.match(horoscope, /appendJsonValue\(result, text, 0\)/);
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

test('all app launchers are native-first with no WebView loading strip or top shortcut', async () => {
  const files = [
    'smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java',
    'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java',
    'smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java'
  ];
  for (const file of files) {
    const source = await read(file);
    assert.doesNotMatch(source, /ProgressBar|onProgressChanged/);
    assert.doesNotMatch(source, /nativeButton|Native Offline|Native Dashboard/);
    assert.doesNotMatch(source, /webParams\.topMargin/);
    assert.match(source, /WebSettings\.LOAD_DEFAULT/);
    assert.match(source, /never clear WebView or origin storage on app launch/);
  }
  for (const manifestPath of [
    'smvastroproduction/src/main/AndroidManifest.xml',
    'smvhoroscopeproduction/src/main/AndroidManifest.xml',
    'smvcalendarproduction/src/main/AndroidManifest.xml'
  ]) {
    const manifest = await read(manifestPath);
    assert.match(manifest, /android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
  }
});

test('native runtime keeps app minSdk 24 and guards JavaScriptEngine below API 26', async () => {
  const runtime = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  assert.match(runtime, /Build\.VERSION\.SDK_INT < 26/);
  assert.match(await read('smvhoroscopeproduction/build.gradle'), /minSdk 24/);
  assert.match(await read('smvcalendarproduction/build.gradle'), /minSdk 24/);
  assert.match(await read('smvhoroscopeproduction/src/main/AndroidManifest.xml'), /tools:overrideLibrary="androidx\.javascriptengine"/);
  assert.match(await read('smvcalendarproduction/src/main/AndroidManifest.xml'), /tools:overrideLibrary="androidx\.javascriptengine"/);
});
