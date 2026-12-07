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

export function resolveBirthTime(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Horoscope input must be a JSON object.');
  }
  const timezone = String(input.timezone || input.timeZone || '').trim();
  if (!timezone) throw new RangeError('Select a birth-place IANA timezone before resolving UTC.');
  const date = String(input.date || '');
  const time = String(input.time || '');
  const offsetMinutes = offsetMinutesAt(timezone, date, time.slice(0, 5));
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(date);
  const clock = /^(\\d{2}):(\\d{2}):(\\d{2})$/.exec(time);
  if (!match || !clock) throw new RangeError('Birth date and time are invalid.');
  const localWallMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]),
    Number(clock[1]), Number(clock[2]), Number(clock[3]));
  const utcMs = localWallMs - offsetMinutes * 60000;
  const sign = offsetMinutes < 0 ? '-' : '+';
  const absolute = Math.abs(offsetMinutes);
  const hours = Math.floor(absolute / 60);
  const minutes = Math.floor(absolute % 60);
  const seconds = Math.round((absolute - Math.floor(absolute)) * 60);
  const offsetLabel = sign + String(hours).padStart(2, '0') + ':' +
    String(minutes).padStart(2, '0') + (seconds ? ':' + String(seconds).padStart(2, '0') : '');
  return {
    timezone,
    utcOffsetMinutes: offsetMinutes,
    utcOffsetLabel: offsetLabel,
    localDateTime: date + ' ' + time,
    utcDateTime: new Date(utcMs).toISOString()
  };
}

export async function calculate(input) {
  await initialize();
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Horoscope input must be a JSON object.');
  }
  const normalized = {...input};
  const utcContext = resolveBirthTime(normalized);
  normalized.utcOffsetMinutes = utcContext.utcOffsetMinutes;
  const result = await calculateFullHoroscope(normalized);
  if (!result || result.ok !== true || !result.chart) {
    throw new Error('Horoscope engine did not return a complete chart result.');
  }
  result.utcContext = utcContext;
  return result;
}

globalThis.SMVNativeHoroscope = Object.freeze({initialize, calculate, resolveBirthTime});
