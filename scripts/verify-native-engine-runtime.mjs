import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {webcrypto} from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nativeDir = path.resolve(process.argv[2] || path.join(root, 'smvnative/build/generated/nativeAssets/native'));
const files = new Map([
  ['smv-swiss-wasm', 'swisseph.wasm'],
  ...['06','12','18','24'].flatMap(suffix => [
    ['smv-sepl-' + suffix, 'sepl_' + suffix + '.se1'],
    ['smv-semo-' + suffix, 'semo_' + suffix + '.se1']
  ])
]);

async function runEngine(bundleName, apiName, methodName, input, validate) {
  const bundle = await readFile(path.join(nativeDir, bundleName), 'utf8');
  const android = {
    async consumeNamedDataAsArrayBuffer(name) {
      const relative = files.get(name);
      if (!relative) throw new Error('Unexpected native data request: ' + name);
      const bytes = await readFile(path.join(nativeDir, relative));
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    }
  };
  const context = vm.createContext({
    android,
    TextDecoder,
    TextEncoder,
    URL,
    WebAssembly,
    Intl,
    Date,
    Uint8Array,
    ArrayBuffer,
    DataView,
    BigInt,
    console,
    performance,
    crypto: webcrypto,
    setTimeout,
    clearTimeout,
    queueMicrotask,
    atob: globalThis.atob,
    btoa: globalThis.btoa
  });
  new vm.Script(bundle, {filename: bundleName}).runInContext(context, {timeout: 30000});
  assert.equal(typeof context.fetch, 'undefined', 'offline runtime harness must not expose fetch');
  assert.equal(typeof context.XMLHttpRequest, 'undefined', 'offline runtime harness must not expose XMLHttpRequest');
  const api = context[apiName];
  assert.ok(api && typeof api.initialize === 'function' && typeof api[methodName] === 'function',
    apiName + ' native API was not exposed');
  if (apiName === 'SMVNativeHoroscope') {
    assert.equal(typeof api.matchingBasic, 'function',
      'HOROSCOPE must expose the Rasi/Nakshatra Ten Porutham operation.');
  }
  const initialized = await api.initialize();
  assert.equal(initialized.mode, 'LOCAL-SWIEPH-WASM');
  assert.deepEqual(Array.from(initialized.supportedYears), [600, 2999]);
  const started = Date.now();
  const result = await api[methodName](input);
  validate(result);
  if (apiName === 'SMVNativeHoroscope') {
    const basic = await api.matchingBasic({
      bride: {rasiIndex: 0, starIndex: 0, pada: 1},
      groom: {rasiIndex: 1, starIndex: 2, pada: 2},
      language: 'ta'
    });
    assert.equal(basic?.ok, true, 'Rasi/Nakshatra Ten Porutham must return ok=true.');
    assert.equal(basic?.basic?.rows?.length, 10, 'Ten Porutham must return exactly ten result rows.');
    assert.equal(basic?.basic?.maxScore, 10, 'Ten Porutham must report a ten-point maximum.');
    assert.ok(basic?.basic?.stars?.bride && basic?.basic?.stars?.groom,
      'Ten Porutham must return both selected birth stars.');
  }
  console.log('PASS ' + bundleName + ': ' + (Date.now() - started) + ' ms; ' + JSON.stringify(initialized));
  return result;
}

await runEngine(
  'smv-native-horoscope.js',
  'SMVNativeHoroscope',
  'calculate',
  {
    name: 'SMV Native Runtime Regression',
    date: '1992-07-31',
    time: '22:05:25',
    lat: 11.23,
    lon: 78.88,
    timezone: 'Asia/Kolkata',
    timeZone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    language: 'en',
    tajakaYear: 2026,
    dailyDate: '1992-07-31',
    dailyTime: '22:05:25'
  },
  result => {
    assert.equal(result?.ok, true, 'complete Horoscope engine must return ok=true');
    assert.equal(result?.meta?.complete, true, 'full Horoscope report path must complete');
    assert.ok(Array.isArray(result?.chart?.planets) && result.chart.planets.length >= 7,
      'Horoscope chart must include planetary positions');
    assert.ok(result.advanced && result.phase4, 'Advanced and Dasa calculations must be present');
    assert.ok(result.birthPanchang && result.dailyPanchang && result.transit,
      'full Horoscope Panchangam and transit calculations must be present');
  }
);

await runEngine(
  'smv-native-calendar.js',
  'SMVNativeCalendar',
  'daily',
  {
    date: '2026-12-06',
    time: '11:00:00',
    lat: 11.23,
    lon: 78.88,
    timezone: 'Asia/Kolkata',
    timeZone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    language: 'ta'
  },
  result => {
    assert.equal(result?.ok, true, 'Calendar engine must return ok=true');
    assert.ok(result?.panchang?.tithi && result?.panchang?.nakshatra,
      'Calendar Panchangam must include Tithi and Nakshatra');
    assert.ok(result?.sunrise && result?.sunset, 'Calendar must include local sunrise and sunset');
    assert.ok(result?.panchaPakshi?.model, 'existing Pancha Pakshi day model must be present');
  }
);
