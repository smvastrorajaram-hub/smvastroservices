import * as Astronomy from 'astronomy-engine';
import {utcMillisFromParts} from './offline/civil-date.browser.mjs';
import {offsetMinutesAt} from './offline/places/timezone.mjs';
import {buildPakshiDay, pakshaKey} from './calendar-pancha-pakshi.mjs';
import createSMVSwissEph from './offline/vendor/smv-swisseph-local.mjs';
import {buildDaily, buildMonth, buildMuhurtham, muhurthamCatalog, buildRasiPalan} from './native-calendar-report.mjs';

// JavaScriptSandbox isolates have no timer API; shared modules yield with setTimeout(0).
if (typeof globalThis.setTimeout !== 'function') {
  globalThis.setTimeout = (callback, _delay, ...args) => { Promise.resolve().then(() => callback(...args)); return 0; };
}
if (typeof globalThis.clearTimeout !== 'function') globalThis.clearTimeout = () => {};

const EPHEMERIS_SUFFIXES = ['00', '06', '12', '18', '24', '30'];
let initialization = null;
let calendarWorkerReady = null;
let requestSequence = 0;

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
    // The existing Calendar worker is reused as the calculation authority.
    // A tiny worker-message adapter lets the same source run without a DOM or WebView.
    globalThis.self = globalThis;
    globalThis.postMessage = () => {};
    calendarWorkerReady = import('./calendar-worker.mjs');
    await calendarWorkerReady;
    if (typeof globalThis.onmessage !== 'function') {
      throw new Error('The existing SMV Calendar worker did not install its calculation handler.');
    }
    return {
      runtime: 'androidx-javascriptengine',
      mode: 'LOCAL-SWIEPH-WASM',
      supportedYears: [0, 3000],
      ephemerisFiles: Array.from(ephemeris.keys()),
      calendarEngine: 'existing-calendar-worker'
    };
  })().catch(error => {
    initialization = null;
    calendarWorkerReady = null;
    throw error;
  });
  return initialization;
}

// One shared message dispatcher keyed by request id, so several Calendar worker
// calls can be in flight together (the full report runs them concurrently).
const pendingWorkerCalls = new Map();
function workerDispatch(message) {
  const pending = message && pendingWorkerCalls.get(message.id);
  if (!pending) return;
  if (message.error) {
    pendingWorkerCalls.delete(message.id);
    pending.reject(new Error(String(message.error)));
  } else if (Object.prototype.hasOwnProperty.call(message, 'result')) {
    pendingWorkerCalls.delete(message.id);
    pending.resolve(message.result);
  }
}

function runCalendarWorker(kind, input) {
  const id = 'smv-native-calendar-' + (++requestSequence);
  return new Promise((resolve, reject) => {
    pendingWorkerCalls.set(id, {resolve, reject});
    globalThis.postMessage = workerDispatch;
    try {
      const handler = globalThis.onmessage;
      if (typeof handler !== 'function') throw new Error('SMV Calendar worker handler is unavailable.');
      Promise.resolve(handler({data: {id, kind, input}})).catch(error => {
        if (pendingWorkerCalls.delete(id)) reject(error);
      });
    } catch (error) {
      pendingWorkerCalls.delete(id);
      reject(error);
    }
  });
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
  return utcMillisFromParts(year, month, day, Number(match[1]), Number(match[2]), Number(match[3] || 0))
    - Number(offsetMinutes) * 60000;
}

const OPERATION_KIND = Object.freeze({
  daily: 'daily',
  monthly: 'month',
  muhurtham: 'muhurta-day',
  chandrashtama: 'chandrashtama-windows',
  shaniGochara: 'shani-gochara',
  panchangAt: 'panchang-at',
  solarSignRasiMana: 'solar-sign-rasi-mana'
});

const REPORT_OPERATIONS = Object.freeze({
  report: (call, input) => buildDaily(call, input),
  monthGrid: (call, input) => buildMonth(call, input),
  muhurthamSelect: (call, input) => buildMuhurtham(call, input),
  muhurthamCatalog: async () => ({catalog: muhurthamCatalog()}),
  rasiPalan: (_call, input) => buildRasiPalan(input)
});

function normalizeInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Calendar input must be a JSON object.');
  }
  const date = String(input.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number(date.slice(0, 4)) < 0 || Number(date.slice(0, 4)) > 3000) {
    throw new RangeError('Calendar date must be within 0000–3000 and use normalized ISO format.');
  }
  const timezone = String(input.timezone || input.timeZone || '');
  const localTime = String(input.time || '12:00:00');
  const offset = timezone
    ? offsetMinutesAt(timezone, date, localTime.slice(0, 5))
    : Number(input.utcOffsetMinutes ?? 330);
  if (!Number.isFinite(offset) || Math.abs(offset) > 840) {
    throw new RangeError('Calendar UTC offset is invalid.');
  }
  return {...input, timezone, timeZone: timezone, utcOffsetMinutes: offset};
}

export async function execute(input) {
  await initialize();
  const normalized = normalizeInput(input);
  const requestedOperation = String(normalized.operation || 'daily');
  // Full SMV CALENDAR report: every website section as a native-renderable model.
  const reportOperation = REPORT_OPERATIONS[requestedOperation];
  if (reportOperation) {
    const call = (kind, value) => runCalendarWorker(kind, value);
    const model = await reportOperation(call, normalized);
    return {engine: 'SMV_NATIVE_CALENDAR_SWIEPH', calculationSource: 'existing-calendar-worker',
      operation: requestedOperation, ...model, ok: true};
  }
  const kind = OPERATION_KIND[requestedOperation];
  if (!kind) {
    throw new RangeError('Unsupported Native Calendar operation: ' + requestedOperation);
  }
  const workerInput = {...normalized};
  delete workerInput.operation;
  const result = await runCalendarWorker(kind, workerInput);

  if (requestedOperation === 'daily') {
    const panchang = result?.ta?.p;
    if (!panchang || !panchang.tithi || !panchang.nakshatra) {
      throw new Error('Existing SMV Calendar worker did not return complete Panchangam data.');
    }
    const date = normalized.date;
    const followingDate = nextDate(date);
    const nextOffset = normalized.timezone
      ? offsetMinutesAt(normalized.timezone, followingDate, '12:00')
      : normalized.utcOffsetMinutes;
    const sunrise = String(panchang.sunrise || '');
    const sunset = String(panchang.sunset || '');
    const nextSunrise = String(result.nextSunrise || '');
    const sunriseTs = localClockToUtc(date, sunrise, normalized.utcOffsetMinutes);
    const sunsetTs = localClockToUtc(date, sunset, normalized.utcOffsetMinutes);
    const nextSunriseTs = localClockToUtc(followingDate, nextSunrise, nextOffset);
    const weekday = new Date(date + 'T12:00:00Z').getUTCDay();
    const paksha = pakshaKey(panchang.tithi.number);
    const pakshiDay = buildPakshiDay({weekday, paksha, sunriseTs, sunsetTs, nextSunriseTs, mode: 'book'});
    return {
      ok: true,
      engine: 'SMV_NATIVE_CALENDAR_SWIEPH',
      calculationSource: 'existing-calendar-worker',
      operation: requestedOperation,
      calendar: result,
      panchang,
      sunrise,
      sunset,
      nextSunrise,
      panchaPakshi: {paksha, weekday, model: pakshiDay}
    };
  }

  return {
    ok: true,
    engine: 'SMV_NATIVE_CALENDAR_SWIEPH',
    calculationSource: 'existing-calendar-worker',
    operation: requestedOperation,
    result
  };
}

export async function daily(input) {
  return execute({...input, operation: 'daily'});
}

globalThis.SMVNativeCalendar = Object.freeze({initialize, daily, execute});
