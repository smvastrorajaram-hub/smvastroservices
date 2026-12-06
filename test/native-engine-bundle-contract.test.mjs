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


test('native calculation screens are registered and reachable without replacing existing launchers', async () => {
  const horoscopeManifest = await read('smvhoroscopeproduction/src/main/AndroidManifest.xml');
  const calendarManifest = await read('smvcalendarproduction/src/main/AndroidManifest.xml');
  const astroManifest = await read('smvastroproduction/src/main/AndroidManifest.xml');
  const horoscopeMain = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java');
  const calendarMain = await read('smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java');
  const astroMain = await read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java');
  const astroDashboard = await read('smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeAstroDashboardActivity.java');

  assert.match(horoscopeManifest, /\.NativeHoroscopeActivity/);
  assert.match(calendarManifest, /\.NativeCalendarActivity/);
  assert.match(astroManifest, /\.NativeAstroDashboardActivity/);
  assert.match(horoscopeManifest, /<activity[^>]*android:name=".NativeHoroscopeActivity"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
  assert.match(calendarManifest, /<activity[^>]*android:name=".NativeCalendarActivity"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
  assert.match(astroManifest, /<activity[\s\S]*?android:name=".NativeAstroDashboardActivity"[\s\S]*?android.intent.action.MAIN[\s\S]*?android.intent.category.LAUNCHER/);
  for (const [manifest, activity] of [[horoscopeManifest, "MainActivity"], [calendarManifest, "MainActivity"], [astroManifest, "MainActivity"]]) {
    const activityStart = manifest.indexOf('android:name=".MainActivity"');
    assert.ok(activityStart >= 0, activity + " must remain registered for online routes");
    const activityEnd = manifest.indexOf("</activity>", activityStart);
    assert.ok(activityEnd > activityStart, activity + " activity block must be complete");
    const block = manifest.slice(activityStart, activityEnd);
    assert.doesNotMatch(block, /android.intent.action.MAIN/, activity + " must not replace the native launcher");
  }
  assert.match(astroDashboard, /in[.]smvastroservices[.]horoscope/);
  assert.match(astroDashboard, /in[.]smvastroservices[.]calendar/);
  assert.match(astroDashboard, /MainActivity[.]class/);
});

test('native Android calculation bridge exposes typed JSON input/output and local assets only', async () => {
  const bridge = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  const parser = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/NativeInputParser.java');
  assert.match(bridge, /CompletableFuture<JSONObject> calculate[(]JSONObject input[)]/);
  assert.match(bridge, /JS_FEATURE_WASM_COMPILATION/);
  assert.match(bridge, /JS_FEATURE_PROVIDE_CONSUME_ARRAY_BUFFER/);
  assert.match(bridge, /provideNamedData/);
  assert.match(bridge, /forceOffline:true/);
  assert.match(parser, /year < 600 \|\| year > 2999/);
  assert.ok(parser.includes('DD/MM/YYYY or DD/MM/YYY'));
});
