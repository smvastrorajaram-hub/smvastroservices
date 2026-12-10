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

test('native Horoscope entrypoint invokes the Website Basic-only offline calculation', async () => {
  const source = await read('public/horoscope/native-horoscope-engine.mjs');
  const swissFactory = await read('public/horoscope/offline/vendor/smv-swisseph-local.mjs');
  const emscriptenModule = await read('public/horoscope/offline/vendor/wasm/swisseph.mjs');
  assert.match(source, /offline-engine[.]mjs/);
  assert.match(source, /calculateFullHoroscope[(]normalized[)]/);
  assert.match(source, /basicOnly: true/);
  assert.match(source, /initializeSwissSolarEvents/);
  assert.match(source, /birthPanchang/);
  assert.doesNotMatch(source, /dailyPanchang/);
  assert.match(source, /dailyTransit/);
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

test('SMV HOROSCOPE Native UI uses the existing Firebase project and server-side role resolver', async () => {
  const activity = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java');
  const gradle = await read('smvhoroscopeproduction/build.gradle');
  const manifest = await read('smvhoroscopeproduction/src/main/AndroidManifest.xml');
  for (const endpoint of ['signInWithPassword?key=', 'signUp?key=', 'register-customer-profile',
    '/auth/send-verification-email', '/auth/send-password-reset-email', '/account/role',
    'emailVerified', 'securetoken.googleapis.com']) {
    assert.ok(activity.includes(endpoint), 'Native HOROSCOPE auth is missing ' + endpoint);
  }
  assert.ok(gradle.includes('applicationId "in.smvastroservices.horoscope"'));
  assert.ok(gradle.includes('SMV_FIREBASE_PROJECT_ID') && gradle.includes('"smv-astro"'));
  assert.ok(manifest.includes('android.permission.INTERNET'));
  assert.ok(!activity.includes('WebView') && !activity.includes('android.webkit'));
});
