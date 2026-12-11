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
  for (const operation of ['daily', 'monthly', 'muhurtham', 'chandrashtama', 'shaniGochara', 'panchangAt', 'solarSignRasiMana']) {
    assert.ok(nativeUi.includes('"' + operation + '"'), 'Native Calendar UI is missing ' + operation);
  }
});

test('SMV HOROSCOPE Native opens Create Horoscope without native email or Firebase account logic', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const gradle = await read('smvhoroscopeproduction/build.gradle');
  const manifest = await read('smvhoroscopeproduction/src/main/AndroidManifest.xml');

  const header = activity.indexOf('NativeUi.addHeader(page, this, "SMV HOROSCOPE"');
  const create = activity.indexOf('heading("ஜாதகக் கணிப்பு / Create Horoscope", NativeUi.BRIGHT_BOLD_GOLD, 20)');
  assert.ok(header >= 0 && create > header);
  assert.doesNotMatch(activity, /Firebase|Email|Password|Register|Login|Logout|signInWithPassword|signUp|emailVerified|securetoken[.]googleapis[.]com/i);
  assert.doesNotMatch(activity, /accountEmail|accountPassword|accountName|accountPhone|restoreSession|loginAccount|registerAccount|requestPasswordReset|completeLogin|logoutAccount|sessionToken|sessionUid|sessionRole|authWorker/);
  assert.match(activity, /deleteSharedPreferences\("smv-horoscope-native-auth"\)/);
  assert.match(activity, /locationSearch[.]addTextChangedListener/);
  assert.match(activity, /NativeInputParser[.]createInput/);
  assert.match(activity, /runtime[.]calculate\(input\)/);
  assert.ok(gradle.includes('applicationId "in.smvastroservices.horoscope"'));
  assert.doesNotMatch(gradle, /SMV_FIREBASE_API_KEY|SMV_FIREBASE_PROJECT_ID|buildConfig true/);
  assert.ok(manifest.includes('android.permission.INTERNET'),
    'Internet permission remains for worldwide location search and timezone lookup.');
  assert.equal(activity.includes('WebView'), false);
});


test('the shared native library packages only Swiss data and each production APK packages only its own engine bundle', async () => {
  const shared = await read('smvnative/build.gradle');
  const horoscope = await read('smvhoroscopeproduction/build.gradle');
  const calendar = await read('smvcalendarproduction/build.gradle');
  const builder = await read('scripts/build-native-engine-bundles.mjs');

  assert.ok(shared.includes('generatedNativeAssets.get().asFile.absolutePath, "shared"'));
  assert.doesNotMatch(shared, /native-horoscope-engine\.mjs|native-calendar-engine\.mjs/);
  assert.ok(horoscope.includes('generatedNativeHoroscopeEngineAssets'));
  assert.ok(horoscope.includes('generatedNativeHoroscopeEngineAssets.get().asFile.absolutePath, "horoscope"'));
  assert.ok(calendar.includes('generatedNativeCalendarEngineAssets'));
  assert.ok(calendar.includes('generatedNativeCalendarEngineAssets.get().asFile.absolutePath, "calendar"'));
  assert.ok(builder.includes("['all', 'shared', 'horoscope', 'calendar']"));
  assert.ok(builder.includes('smv-native-horoscope.js'));
  assert.ok(builder.includes('smv-native-calendar.js'));
});


test('the isolated Android runtime POC packages both engine bundles independently of the shared library', async () => {
  const poc = await read('android-runtime-poc/app/build.gradle');
  assert.ok(poc.includes('generatedNativeEngineAssets'));
  assert.ok(poc.includes('prepareNativeEngineBundles'));
  assert.ok(poc.includes('generatedNativeEngineAssets.get().asFile.absolutePath, "all"'));
});


test('the Horoscope POC keeps both native engine scripts in its application assets after shared-library slimming', async () => {
  const poc = await read('android-runtime-poc/app/build.gradle');
  assert.ok(poc.includes('generatedNativeEngineAssets'));
  assert.ok(poc.includes('prepareNativeEngineBundles'));
  assert.ok(poc.includes('generatedNativeEngineAssets.get().asFile.absolutePath, "all"'));
});
