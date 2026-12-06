import * as Astronomy from 'astronomy-engine';
import {calculateSwiss} from './offline/swiss_vedic.browser.mjs';
import {initializeSwissSolarEvents} from './offline/swiss-solar-events.browser.mjs';
import {panchang, transit, solarNoaa} from './offline/transit_panchang.browser.mjs';
import {buildPakshiDay, pakshaKey} from './calendar-pancha-pakshi.mjs';
import createSMVSwissEph from './offline/vendor/smv-swisseph-local.mjs';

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

function nextDate(date) {
  const [year, month, day] = String(date).split('-').map(Number);
  const value = new Date(0);
  value.setUTCFullYear(year, month - 1, day + 1);
  return value.toISOString().slice(0, 10);
}

function localClockToUtc(date, clock, offsetMinutes) {
  const match = String(clock || '').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
  if (!match) throw new RangeError('Swiss solar event returned an invalid local clock value.');
  const [year, month, day] = String(date).split('-').map(Number);
  return Date.UTC(year, month - 1, day, Number(match[1]), Number(match[2]), Number(match[3] || 0))
    - Number(offsetMinutes) * 60000;
}

export async function daily(input) {
  await initialize();
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Calendar input must be a JSON object.');
  }
  const date = String(input.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number(date.slice(0, 4)) < 600 || Number(date.slice(0, 4)) > 2999) {
    throw new RangeError('Calendar date must be within 600–2999 and use normalized ISO format.');
  }
  const offset = Number(input.utcOffsetMinutes ?? 330);
  if (!Number.isFinite(offset) || Math.abs(offset) > 840) throw new RangeError('Calendar UTC offset is invalid.');
  await initializeSwissSolarEvents(date);
  const chart = await calculateSwiss(input);
  const p = panchang(input, chart);
  const t = transit(input, chart);
  const sunrise = solarNoaa(date, input.lat, input.lon, offset, true);
  const sunset = solarNoaa(date, input.lat, input.lon, offset, false);
  const followingDate = nextDate(date);
  const nextSunrise = solarNoaa(followingDate, input.lat, input.lon, offset, true);
  const sunriseTs = localClockToUtc(date, sunrise, offset);
  const sunsetTs = localClockToUtc(date, sunset, offset);
  const nextSunriseTs = localClockToUtc(followingDate, nextSunrise, offset);
  const weekday = new Date(date + 'T12:00:00Z').getUTCDay();
  const paksha = pakshaKey(p.tithi.number);
  const pakshiDay = buildPakshiDay({weekday, paksha, sunriseTs, sunsetTs, nextSunriseTs, mode: 'book'});
  return {
    ok: true,
    engine: 'SMV_NATIVE_CALENDAR_SWIEPH',
    chart,
    panchang: p,
    transit: t,
    sunrise,
    sunset,
    nextSunrise,
    panchaPakshi: {paksha, weekday, model: pakshiDay}
  };
}

globalThis.SMVNativeCalendar = Object.freeze({initialize, daily});
