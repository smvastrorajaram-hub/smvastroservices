import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFile(path.join(root, relative), 'utf8');

test('native engine entrypoints parse without browser UI dependencies', async () => {
  for (const relative of [
    'public/horoscope/native-horoscope-engine.mjs',
    'public/horoscope/native-calendar-engine.mjs',
    'scripts/build-native-engine-bundles.mjs'
  ]) {
    const result = spawnSync(process.execPath, ['--check', path.join(root, relative)], {
      cwd: root, encoding: 'utf8'
    });
    assert.equal(result.status, 0, relative + ': ' + (result.stderr || result.stdout));
  }
  for (const relative of [
    'public/horoscope/native-horoscope-engine.mjs',
    'public/horoscope/native-calendar-engine.mjs'
  ]) {
    const source = await read(relative);
    assert.doesNotMatch(source, /\b(?:window|document|navigator)\b/);
    assert.match(source, /forceOffline:\s*true/);
    assert.match(source, /readEphemerisFile:/);
    assert.match(source, /wasmBinary/);
  }
});

test('native Horoscope entrypoint invokes the complete existing offline report engine', async () => {
  const source = await read('public/horoscope/native-horoscope-engine.mjs');
  const swissFactory = await read('public/horoscope/offline/vendor/smv-swisseph-local.mjs');
  const emscriptenModule = await read('public/horoscope/offline/vendor/wasm/swisseph.mjs');
  assert.match(source, /offline-engine[.]mjs/);
  assert.match(source, /calculateFullHoroscope[(]normalized[)]/);
  assert.match(source, /result[.]ok !== true/);
  assert.match(source, /offsetMinutesAt/);
  assert.match(swissFactory, /moduleOptions[.]wasmBinary=options[.]wasmBinary/);
  assert.match(swissFactory, /if\(options[.]wasmBinary\)return path/);
  assert.match(emscriptenModule, /var wasmBinary=Module\["wasmBinary"\]/);
  assert.match(emscriptenModule, /if\(wasmBinary\)return wasmBinary/);
});

test('native Calendar entrypoint reuses the full existing worker and unchanged Pancha Pakshi source', async () => {
  const source = await read('public/horoscope/native-calendar-engine.mjs');
  assert.match(source, /calendar-worker[.]mjs/);
  assert.match(source, /existing-calendar-worker/);
  assert.match(source, /globalThis[.]onmessage/);
  assert.match(source, /calendar-pancha-pakshi[.]mjs/);
  assert.match(source, /buildPakshiDay/);
  assert.match(source, /offsetMinutesAt/);
});

test('all Swiss Ephemeris year groups required by the 600–2999 range are present', async () => {
  for (const suffix of ['06', '12', '18', '24']) {
    for (const prefix of ['sepl', 'semo']) {
      const file = path.join(root, 'public/horoscope/offline/ephe', prefix + '_' + suffix + '.se1');
      const info = await stat(file);
      assert.ok(info.size > 1024, prefix + '_' + suffix + '.se1 must be a real ephemeris data file');
    }
  }
  const wasm = await stat(path.join(root, 'public/horoscope/offline/vendor/wasm/swisseph.wasm'));
  assert.ok(wasm.size > 100000);
});


test('native production manifests launch static Activities with no WebView MainActivity component', async () => {
  const products = [
    ['smvastroproduction/src/main/AndroidManifest.xml', '.NativeAstroDashboardActivity'],
    ['smvhoroscopeproduction/src/main/AndroidManifest.xml', '.NativeHoroscopeActivity'],
    ['smvcalendarproduction/src/main/AndroidManifest.xml', '.NativeCalendarActivity']
  ];
  for (const [path, launcher] of products) {
    const manifest = await read(path);
    assert.ok(manifest.includes('android:name="' + launcher + '"'));
    assert.ok(manifest.includes('android.intent.action.MAIN') && manifest.includes('android.intent.category.LAUNCHER'));
    assert.equal(manifest.includes('android:name=".MainActivity"'), false);
  }
  const dashboard = await read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java');
  assert.match(dashboard, /SMV ASTRO/);
  assert.match(dashboard, /NativeUi\.addHeader/);
  // HTTPS is required for native Firebase/backend networking; it does not imply WebView use.
  assert.ok(dashboard.includes('https://'));
  assert.equal(dashboard.includes('android.webkit.WebView'), false);
  assert.equal(dashboard.includes('WebView'), false);
  assert.equal(dashboard.includes('setWebViewClient'), false);
  assert.equal(dashboard.includes('loadUrl('), false);
  assert.equal(dashboard.includes('MainActivity'), false);
});

test('native Android calculation bridge exposes typed JSON input/output and local assets only', async () => {
  const bridge = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  const parser = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/NativeInputParser.java');
  assert.match(bridge, /CompletableFuture<JSONObject> calculate[(]JSONObject input[)]/);
  assert.match(bridge, /JS_FEATURE_WASM_COMPILATION/);
  assert.match(bridge, /JS_FEATURE_PROVIDE_CONSUME_ARRAY_BUFFER/);
  assert.match(bridge, /provideNamedData/);
  assert.match(bridge, /forceOffline:true/);
  assert.match(parser, /year < 600 \\|\\| year > 2999/);
  assert.ok(parser.includes('DD/MM/YYYY or DD/MM/YYY'));
});

test('native Calendar entrypoint exposes the website calculation worker operation set through Native JSON calls', async () => {
  const source = await read('public/horoscope/native-calendar-engine.mjs');
  for (const operation of ['daily', 'monthly', 'muhurtham', 'chandrashtama', 'shaniGochara', 'panchangAt', 'solarSignRasiMana']) {
    assert.ok(source.includes(operation + ':'), 'Missing Native Calendar operation ' + operation);
  }
  assert.match(source, /runCalendarWorker\(kind, workerInput\)/);
  assert.match(source, /export async function execute\(input\)/);
  assert.match(source, /globalThis\.SMVNativeCalendar = Object\.freeze\(\{initialize, daily, execute\}\)/);
  const bridge = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  assert.match(bridge, /engine == Engine\.HOROSCOPE \? "calculate" : "execute"/);
  const nativeUi = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/NativeCalendarActivity.java');
  for (const operation of ['report', 'monthGrid', 'muhurthamCatalog', 'muhurthamSelect', 'rasiPalan']) {
    assert.ok(nativeUi.includes('"' + operation + '"'), 'Native Calendar UI is missing ' + operation);
    assert.ok(source.includes(operation + ':'), 'Native Calendar engine is missing report operation ' + operation);
  }
});

test('SMV HOROSCOPE native calculation app keeps Firebase login and registration removed', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const gradle = await read('smvhoroscopeproduction/build.gradle');
  const manifest = await read('smvhoroscopeproduction/src/main/AndroidManifest.xml');
  const removedAuth = [
    'signInWithPassword?key=', 'signUp?key=', 'register-customer-profile',
    '/auth/send-verification-email', '/auth/send-password-reset-email',
    '/account/role', 'emailVerified', 'securetoken.googleapis.com'
  ];
  for (const endpoint of removedAuth) {
    assert.ok(!activity.includes(endpoint), 'Removed HOROSCOPE auth endpoint returned: ' + endpoint);
  }
  assert.match(activity, /deleteSharedPreferences\("smv-horoscope-native-auth"\)/);
  assert.match(activity, /calculate = new Button\(this\)/);
  assert.match(activity, /runtime\.calculate\(input\)/);
  assert.ok(gradle.includes('applicationId "in.smvastroservices.horoscope"'));
  assert.doesNotMatch(gradle, /firebase|SMV_FIREBASE_PROJECT_ID/i);
  // Internet permission is still needed for the optional online place/timezone lookup;
  // it must not be mistaken for a Firebase authentication dependency.
  assert.ok(manifest.includes('android.permission.INTERNET'));
  assert.ok(!activity.includes('WebView') && !activity.includes('android.webkit'));
  assert.doesNotMatch(activity, /Firebase கணக்கு|Firebase Account|accountEmail|accountPassword|registerSubmit/);
});


test('native HOROSCOPE exposes offline Marriage Matching and 43-area Advanced Analysis operations', async () => {
  const engine = await read('public/horoscope/native-horoscope-engine.mjs');
  const analysis = await read('public/horoscope/native-marriage-analysis.mjs');
  const bridge = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  assert.match(engine, /export async function matching\(input\)/);
  assert.match(engine, /export async function matchingBasic\(input\)/);
  assert.match(engine, /buildBasicMarriagePorutham/);
  assert.match(engine, /globalThis\.SMVNativeHoroscope = Object\.freeze\(\{[^}]*matchingBasic/);
  assert.match(engine, /export async function predictions\(input\)/);
  assert.match(analysis, /export function buildBasicMarriagePorutham/);
  assert.match(analysis, /function selectedMoonChart/);
  assert.match(analysis, /selected Nakshatra Pada does not fall within the selected Rasi/);
  assert.match(engine, /buildMarriageMatching/);
  assert.match(analysis, /matching-timeline[.]mjs/);
  assert.match(analysis, /period as matchingDashaNarrative/);
  assert.match(analysis, /transitText as matchingTransitNarrative/);
  assert.match(analysis, /matchingDashaNarrative\(/);
  assert.match(analysis, /matchingTransitNarrative\(/);
  assert.doesNotMatch(analysis, /import ['"].*(?:horoscope-life-engine|d1-time-reading)[.]js/);
  assert.match(analysis, /SMVDeep[.]engine[.]predictAll/);
  assert.match(analysis, /forecastHorizonYears|years:Number\(options[.]years\)\|\|15/);
  assert.match(bridge, /CompletableFuture<JSONObject> matching\(JSONObject input\)/);
  assert.match(bridge, /CompletableFuture<JSONObject> matchingBasic\(JSONObject input\)/);
  assert.match(bridge, /CompletableFuture<JSONObject> predictions\(JSONObject input\)/);
  assert.match(bridge, /SMVNativeHoroscope[.]" \+ method/);
});

test('Native Advanced Analysis carries the selected divisional Ascendant and bilingual Nakshatra-Pada table data', async () => {
  const engine = await read('public/horoscope/offline/astro_advanced.browser.mjs');
  assert.match(engine, /lagnaLongitude/);
  assert.match(engine, /lagnaRasi/);
  assert.match(engine, /lagnaNakshatra/);
  assert.match(engine, /lagnaPada/);
  assert.match(engine, /const ds=\[1,2,3,4,7,9,10,12,16,20,24,27,30,40,45,60\]/);
  const view = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeAdvancedAnalysisView.java');
  assert.match(view, /private void renderVarga/);
  assert.match(view, /HoroscopeChartView/);
  assert.match(view, /private void renderKota/);
  assert.match(view, /private void renderSudarshana/);
  assert.match(view, /private void renderSarvatobhadra/);
});
