import * as Astronomy from 'astronomy-engine';
import {utcDateFromParts,utcMillisFromParts} from './offline/civil-date.browser.mjs';
import {full as calculateFullHoroscope} from './offline/offline-engine.mjs';
import createSMVSwissEph from './offline/vendor/smv-swisseph-local.mjs';
import {offsetMinutesAt} from './offline/places/timezone.mjs';
import {calculateSaturnTransitWindow, selectSaturnSpecialTransitPeriods} from './offline/saturn-transit.browser.mjs';
import {calculateJupiterFavourablePeriods} from './offline/jupiter-transit.browser.mjs';
import {applyNativeNodeRelationships} from './native-node-relationships.mjs';
import {cgRajanCompareGrahas, cgRajanSelectAyurdayaMethod} from './offline/cg-rajan-ayurdaya-pinda.browser.mjs';
import {bvRamanAyurdayaResearchResult} from './offline/bv-raman-ayurdaya-report.browser.mjs';
import {calculateSodhyaPindaTransitWindows} from './offline/pvr-longevity-sodhya-timing.browser.mjs';
import {matchMarriage, marriageLifeResults} from './native-marriage-engine.mjs';
import './smv-deep-core.js';
import './smv-deep-common.js';
import './smv-deep-career-bank.js';
import './smv-deep-career.js';
import './smv-deep-career-timing.js';
import './smv-deep-ingress.js';
import './smv-deep-bank.js';
import './smv-deep-domains.js';
import './smv-deep-engine.js';
import './smv-deep-hooks.js';
import './smv-deep-timing.js';
import './smv-deep-predict.js';
import './smv-deep-english.js';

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

const EPHEMERIS_SUFFIXES = ['00', '06', '12', '18', '24', '30'];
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
      supportedYears: [0, 3000],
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
  const localWallMs = utcMillisFromParts(Number(match[1]), Number(match[2]), Number(match[3]),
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

  // Match the Website's PVR §25.6 transit method, but show only the next
  // five IST calendar years in the Native Ayurdaya report.
  // The end date is exclusive, matching calculateSodhyaPindaTransitWindows().
  const pvrEventTiming = result.phase4?.pvrResearch?.sodhyaPindaEventTiming;
  if (Array.isArray(pvrEventTiming?.rows) && pvrEventTiming.rows.length) {
    try {
      const transitOffsetMinutes = 330;
      const transitStartDate = new Date(Date.now() + transitOffsetMinutes * 60000)
        .toISOString().slice(0, 10);
      const [transitYear, transitMonth, transitDay] = transitStartDate.split('-').map(Number);
      const transitEndYear = transitYear + 5;
      const lastDayOfEndMonth = utcDateFromParts(transitEndYear, transitMonth + 1, 0).getUTCDate();
      const transitEndDate = transitEndYear + '-' +
        String(transitMonth).padStart(2, '0') + '-' +
        String(Math.min(transitDay, lastDayOfEndMonth)).padStart(2, '0');
      pvrEventTiming.transitCalendarStatus = 'loading';
      pvrEventTiming.transitCalendar = await calculateSodhyaPindaTransitWindows(
        pvrEventTiming.rows,
        {
          utcOffsetMinutes: transitOffsetMinutes,
          startDate: transitStartDate,
          endDate: transitEndDate
        }
      );
      pvrEventTiming.transitCalendarStatus = 'complete';
      delete pvrEventTiming.transitCalendarError;
    } catch (error) {
      pvrEventTiming.transitCalendarStatus = 'failed';
      pvrEventTiming.transitCalendarError = String(error?.message || error || 'Transit calculation failed');
    }
  }

  // Keep the Website's two Ayurdaya research tracks alongside Native results.
  // They are separate, non-certified candidates and never produce a final lifespan.
  if (result.advanced && typeof result.advanced === 'object') {
    const ayurdayaResearch = {};
    try {
      const source = {planets: result.chart.planets, lagna: result.chart.lagna};
      ayurdayaResearch.cgRajan = {
        comparison: cgRajanCompareGrahas(source),
        selection: cgRajanSelectAyurdayaMethod(source)
      };
    } catch (error) {
      ayurdayaResearch.cgRajan = {available:false, error:String(error?.message || error)};
    }
    try {
      // The Native UI mirrors only the Website's curated wrapper fields:
      // seven graha Pinda rows, two totals and MATCHED source rules.
      // It does not expose customerDisplayAllowed/raw audit fields.
      ayurdayaResearch.bvRaman = bvRamanAyurdayaResearchResult({
        chart: result.chart,
        bavRows: result.advanced.ashtakavarga?.bhinna,
        language: String(normalized.language || normalized.lang || 'ta').toLowerCase() === 'en' ? 'en' : 'ta'
      });
    } catch (error) {
      ayurdayaResearch.bvRaman = {available:false, error:String(error?.message || error)};
    }
    result.advanced.ayurdayaResearch = ayurdayaResearch;
  }
  result.utcContext = utcContext;
  return result;
}

/**
 * Generate the existing 43 life-area predictions for the native report.
 * This is the same rule engine used by the web/PWA, imported without its DOM UI.
 * Returns JSON-safe report sections only; the internal calculation model is not exposed.
 */
export function predictAll(chart, options = {}) {
  if (!chart || typeof chart !== 'object' || !chart.lagna || !Array.isArray(chart.planets)) {
    throw new TypeError('A complete native Horoscope chart is required for Predictions.');
  }
  const deep = globalThis.SMVDeep;
  if (!deep?.core?.buildModel || !deep?.engine?.predictAll || !globalThis.SMVDeepEnglish?.build) {
    throw new Error('The SMV 43-domain Prediction Engine is not fully initialized.');
  }
  const language = String(options.language || options.lang || 'ta').toLowerCase() === 'en' ? 'en' : 'ta';
  const refMs = Number(options.refMs) > 0 ? Number(options.refMs) : Date.now();
  const name = String(options.name || chart.nativeName || chart.birthName || '');
  const model = deep.core.buildModel(chart, {refMs, name});
  const result = deep.engine.predictAll(chart, {
    model,
    refMs,
    name,
    gender: String(options.gender || ''),
    language,
    years: Math.max(1, Math.min(15, Number(options.years) || 10)),
    shareNarrator: true
  });
  const areas = result?.areas;
  const order = Array.isArray(result?.order) ? result.order : [];
  if (order.length !== 43 || !areas || order.some(id => !areas[id]?.sections?.length)) {
    throw new Error('The 43-domain Prediction Engine returned an incomplete report.');
  }
  return {
    available: true,
    language,
    generatedAt: new Date(refMs).toISOString(),
    order,
    areas
  };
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

// Marriage Matching (native): Nakshatra Porutham + Deep Marriage Matching Analysis + the marriage-relevant
// life results of both partners. Both calls reuse the chart calculation above and return plain JSON.
export async function marriage(input) {
  await initialize();
  return matchMarriage(input, {calculate});
}

export async function marriageLife(input) {
  await initialize();
  return marriageLifeResults(input, {calculate});
}

globalThis.SMVNativeHoroscope = Object.freeze({initialize, calculate, predictAll, resolveBirthTime, gochara, marriage, marriageLife});
