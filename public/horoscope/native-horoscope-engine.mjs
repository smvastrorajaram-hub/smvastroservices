import * as Astronomy from 'astronomy-engine';
import {full as calculateFullHoroscope} from './offline/offline-engine.mjs';
import createSMVSwissEph from './offline/vendor/smv-swisseph-local.mjs';
import {offsetMinutesAt} from './offline/places/timezone.mjs';
import {panchang, transit} from './offline/transit_panchang.browser.mjs';
import {initializeSwissSolarEvents} from './offline/swiss-solar-events.browser.mjs';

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

  // Native HOROSCOPE is deliberately the Website's Basic Calculation tier.
  // Vimshottari Dasa is already part of calculateVedicChart's natal chart;
  // basicOnly skips Tajaka, Advanced Analysis and the separate Special-Dasa
  // prediction modules while preserving chart.dashas for native rendering.
  const normalized = {...input, basicOnly: true};
  const utcContext = resolveBirthTime(normalized);
  normalized.utcOffsetMinutes = utcContext.utcOffsetMinutes;

  // Keep the Basic chart's built-in Vimshottari "current" period aligned with
  // the local calendar date at the selected birthplace. Vimshottari itself is
  // calculated inside calculateVedicChart; Advanced/Special Dasa is not loaded.
  const currentUtc = new Date();
  const localParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: utcContext.timezone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(currentUtc);
  const part = type => localParts.find(item => item.type === type)?.value || '';
  const dailyDate = part('year') + '-' + part('month') + '-' + part('day');
  const dailyTime = part('hour') + ':' + part('minute') + ':' + part('second');
  const dailyOffsetMinutes = offsetMinutesAt(utcContext.timezone, dailyDate, dailyTime);
  normalized.referenceDate = dailyDate;
  normalized.reportDate = dailyDate;

  const dailyInput = {
    ...normalized,
    date: dailyDate,
    time: dailyTime,
    utcOffsetMinutes: dailyOffsetMinutes
  };
  const result = await calculateFullHoroscope(normalized);
  if (!result || result.ok !== true || !result.chart ||
      !Array.isArray(result.chart.planets) || !result.chart.lagna) {
    throw new Error('Basic Horoscope engine did not return a complete D1 chart.');
  }

  // The Website Basic view also shows the birth-time Panchangam and the
  // current local Panchangam / transit for the selected birthplace. Reuse
  // the already calculated natal chart for birth Panchangam; calculate only
  // these basic display layers, never the full report.
  await initializeSwissSolarEvents();
  const birthPanchang = panchang({...normalized, mode: 'birth'}, result.chart);
  const dailyPanchang = panchang(dailyInput);
  const dailyTransit = transit(dailyInput);

  result.birthPanchang = birthPanchang;
  result.dailyPanchang = dailyPanchang;
  result.transit = dailyTransit;
  result.referenceDate = dailyDate;
  result.referenceTime = dailyTime;
  result.dailyUtcOffsetMinutes = dailyOffsetMinutes;
  result.utcContext = utcContext;
  result.meta = {
    ...(result.meta || {}),
    complete: false,
    basicOnly: true,
    version: 'SMV-native-basic-1'
  };
  return result;
}

globalThis.SMVNativeHoroscope = Object.freeze({initialize, calculate, resolveBirthTime});
