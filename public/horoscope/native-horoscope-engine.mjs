import * as Astronomy from 'astronomy-engine';
import {full as calculateFullHoroscope} from './offline/offline-engine.mjs';
import createSMVSwissEph from './offline/vendor/smv-swisseph-local.mjs';
import {offsetMinutesAt} from './offline/places/timezone.mjs';
import {calculateSaturnTransitWindow, selectSaturnSpecialTransitPeriods} from './offline/saturn-transit.browser.mjs';
import {calculateJupiterFavourablePeriods} from './offline/jupiter-transit.browser.mjs';
import {applyNativeNodeRelationships} from './native-node-relationships.mjs';
import {buildMarriageMatching, buildBasicMarriagePorutham, buildAdvancedPredictions} from './native-marriage-analysis.mjs';

// The Android JavaScriptSandbox isolate is a bare V8 context. The shared
// Saturn timeline yields with setTimeout(0) between search steps; provide a
// microtask-based fallback only when the host has no timer API.
if (typeof globalThis.setTimeout !== 'function') {
  globalThis.setTimeout = (callback, _delay, ...args) => {
    Promise.resolve().then(() => callback(...args));
    return 0;
  };
}
if (typeof globalThis.clearTimeout !== 'function') globalThis.clearTimeout = () => {};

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
  const offsetMinutes = offsetMinutesAt(timezone, date, time);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const clock = /^(\d{2}):(\d{2}):(\d{2})$/.exec(time);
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
  // Re-apply the shared BPHS-Santhanam Rahu/Ketu relationship and dignity
  // contract at the native boundary. The Website/PWA Swiss engine uses the
  // same helper directly; this adapter does not alter longitudes or ephemeris.
  applyNativeNodeRelationships(result.chart);
  result.utcContext = utcContext;
  return result;
}

// Birth-chart Gochara periods used by the native Basic Calculation report:
// Saturn special periods (Sade Sati / Ashtama / Ardhashtama / Kantaka) from
// the natal Moon Rasi, plus the next favourable Jupiter transit period.
export async function gochara(input) {
  await initialize();
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Gochara input must be a JSON object.');
  }
  const janmaRasiIndex = Number(input.janmaRasiIndex);
  if (!Number.isInteger(janmaRasiIndex) || janmaRasiIndex < 0 || janmaRasiIndex > 11) {
    throw new RangeError('Janma Rasi index must be 0–11.');
  }
  const timezone = String(input.timezone || input.timeZone || '').trim();
  const date = String(input.date || '');
  const time = String(input.time || '12:00:00');
  const saturnWindow = await calculateSaturnTransitWindow({date, time, timezone, janmaRasiIndex});
  const selected = selectSaturnSpecialTransitPeriods(saturnWindow.periods || [], saturnWindow.currentPeriodIndex);
  let jupiter = null;
  try {
    jupiter = await calculateJupiterFavourablePeriods({
      nowTimestamp: Number(input.nowTimestamp) || Date.now(), janmaRasiIndex, lookAheadDays: 1460
    });
  } catch (error) {
    jupiter = {available: false, error: String(error?.message || error)};
  }
  return {
    ok: true,
    saturn: {
      transitRasiIndex: saturnWindow.transitRasiIndex,
      retrograde: saturnWindow.retrograde,
      houseFromMoon: saturnWindow.houseFromMoon,
      classification: saturnWindow.classification,
      current: selected.current || null,
      previous: selected.previous || [],
      next: selected.next || []
    },
    jupiter
  };
}

export async function matching(input) {
  await initialize();
  if (!input || typeof input !== 'object' || Array.isArray(input) || !input.bride || !input.groom) {
    throw new TypeError('Marriage Matching requires bride and groom birth inputs.');
  }
  async function calculatePerson(person) {
    const normalized = {...person};
    const utcContext = resolveBirthTime(normalized);
    normalized.utcOffsetMinutes = utcContext.utcOffsetMinutes;
    normalized.language = input.language === 'en' ? 'en' : 'ta';
    const result = await calculateFullHoroscope({...normalized, matchingOnly: true});
    if (!result || result.ok !== true || !result.chart || !result.advanced || !result.phase4) {
      throw new Error('Marriage Matching did not receive a complete offline chart and Dasa evidence.');
    }
    applyNativeNodeRelationships(result.chart);
    result.utcContext = utcContext;
    return result;
  }
  const bride = await calculatePerson(input.bride);
  const groom = await calculatePerson(input.groom);
  return buildMarriageMatching(bride, groom, {
    language: input.language === 'en' ? 'en' : 'ta',
    referenceDate: String(input.referenceDate || ''),
    referenceTimestamp: Number(input.referenceTimestamp) || Date.now()
  });
}

export async function matchingBasic(input) {
  await initialize();
  if (!input || typeof input !== 'object' || Array.isArray(input) || !input.bride || !input.groom) {
    throw new TypeError('Ten Porutham requires Bride and Groom Rasi/Nakshatra selections.');
  }
  const basic = buildBasicMarriagePorutham(input.bride, input.groom, {
    language: input.language === 'en' ? 'en' : 'ta'
  });
  return {ok: true, basic};
}

export async function predictions(input) {
  await initialize();
  if (!input || typeof input !== 'object' || Array.isArray(input) || !input.chart) {
    throw new TypeError('Advanced prediction request must include a complete birth chart.');
  }
  return buildAdvancedPredictions(input.chart, {
    language: input.language === 'en' ? 'en' : 'ta',
    gender: input.gender || undefined,
    areas: Array.isArray(input.areas) ? input.areas : undefined,
    years: Number(input.years) || 15,
    referenceTimestamp: Number(input.referenceTimestamp) || Date.now()
  });
}

globalThis.SMVNativeHoroscope = Object.freeze({initialize, calculate, resolveBirthTime, gochara, matching, matchingBasic, predictions});
