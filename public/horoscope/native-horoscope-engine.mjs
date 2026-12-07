import * as Astronomy from 'astronomy-engine';
import {full as calculateFullHoroscope} from './offline/offline-engine.mjs';
import createSMVSwissEph from './offline/vendor/smv-swisseph-local.mjs';
import {offsetMinutesAt} from './offline/places/timezone.mjs';

const EPHEMERIS_SUFFIXES = ['06', '12', '18', '24'];
let initialization = null;

async function consume(name) {
  if (!globalThis.android || typeof globalThis.android.consumeNamedDataAsArrayBuffer !== 'function') {
    throw new Error('Android native data bridge is not available.');
  }
  return new Uint8Array(await globalThis.android.consumeNamedDataAsArrayBuffer(name));
}

export async function initialize() {
  if (initialization) return initialization;
  initialization = (async () => {
    const wasmBinary = await consume('smv-swiss-wasm');
    const ephemeris = new Map();
    for (const suffix of EPHEMERIS_SUFFIXES) {
      ephemeris.set('sepl_' + suffix + '.se1', await consume('smv-sepl-' + suffix));
      ephemeris.set('semo_' + suffix + '.se1', await consume('smv-semo-' + suffix));
    }
    globalThis.Astronomy = Astronomy;
    globalThis.__SMV_RUNTIME_CONFIG__ = {forceOffline: true};
    globalThis.__SMV_CREATE_SWEPH_WASM__ = async () => createSMVSwissEph({
      wasmBinary,
      readEphemerisFile: async filename => ephemeris.get(filename)
    });
    return {
      runtime: 'androidx-javascriptengine',
      mode: 'LOCAL-SWIEPH-WASM',
      supportedYears: [600, 2999],
      ephemerisFiles: Array.from(ephemeris.keys())
    };
  })().catch(error => {
    initialization = null;
    throw error;
  });
  return initialization;
}

export async function calculate(input) {
  await initialize();
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Horoscope input must be a JSON object.');
  }
  const normalized = {...input};
  if (normalized.timezone) {
    normalized.utcOffsetMinutes = offsetMinutesAt(normalized.timezone, normalized.date, String(normalized.time || '').slice(0, 5));
  }
  const result = await calculateFullHoroscope(normalized);
  if (!result || result.ok !== true || !result.chart) {
    throw new Error('Horoscope engine did not return a complete chart result.');
  }
  return result;
}

globalThis.SMVNativeHoroscope = Object.freeze({initialize, calculate});
