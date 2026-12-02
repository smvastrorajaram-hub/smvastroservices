/**
 * SMV ASTRO — Muhurtham adapter for the existing offline Swiss/Panchanga path.
 *
 * This adapter reuses the application's established Swiss Ephemeris and
 * Thirukanitha Panchanga implementation. It does not define auspicious rules,
 * add an ephemeris, or change the published annual Muhurtham lists.
 */
import { evaluateMuhurthamCandidate } from './rule-based-engine.mjs';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function validDate(date) {
  const match = ISO_DATE.exec(String(date ?? ''));
  if (!match) throw new RangeError('Muhurtham date must use YYYY-MM-DD internally.');
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const d = new Date(0);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCFullYear(year, month - 1, day);
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 ||
      d.getUTCDate() !== day || year < 600 || year > 2999) {
    throw new RangeError('Muhurtham date must be valid and within 600–2999.');
  }
  return { year, month, day };
}

function weekdayIndex(year, month, day) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCDay();
}

function toCandidatePanchanga(day, p, chart) {
  if (!p || p.ok !== true) throw new Error('Existing Panchanga calculation did not return a valid result.');
  return {
    tithi: { number: p.tithi?.number ?? null, name: p.tithi?.name ?? null,
      half: p.tithi?.half ?? null, start: p.tithi?.start ?? null, end: p.tithi?.end ?? null },
    nakshatra: { number: p.nakshatra?.number ?? null, name: p.nakshatra?.name ?? null,
      pada: p.nakshatra?.pada ?? null, start: p.nakshatra?.start ?? null, end: p.nakshatra?.end ?? null },
    yoga: { number: p.yoga?.number ?? null, name: p.yoga?.name ?? null,
      start: p.yoga?.start ?? null, end: p.yoga?.end ?? null },
    karana: { number: p.karana?.number ?? null, name: p.karana?.name ?? null,
      start: p.karana?.start ?? null, end: p.karana?.end ?? null },
    vara: { index: weekdayIndex(day.year, day.month, day.day), name: p.vara ?? null },
    sunrise: p.sunrise ?? null,
    sunset: p.sunset ?? null,
    rahuKalam: p.rahuKalam ?? null,
    yamagandam: p.yamagandam ?? null,
    gulikai: p.gulikai ?? null,
    hora: Array.isArray(p.hora) ? p.hora.map(h => ({
      number: h.number, planet: h.planetEn ?? h.planet,
      start: h.start, end: h.end, range: h.range
    })) : [],
    lagna: chart?.lagna ? {
      longitude: chart.lagna.longitude ?? null, rasi: chart.lagna.rasi ?? null,
      nakshatra: chart.lagna.nakshatra ?? null, pada: chart.lagna.pada ?? null
    } : null,
    grahas: Array.isArray(chart?.planets) ? chart.planets.map(g => ({
      name: g.name ?? null, longitude: g.longitude ?? null, speed: g.speed ?? null,
      rasi: g.rasi ?? null, nakshatra: g.nakshatra ?? null, pada: g.pada ?? null
    })) : [],
    ayanamsa: p.ayanamsa ?? chart?.ayanamsa ?? null,
    calculationSystem: p.calculationSystem ?? null,
    sourceEngine: p.engine ?? null
  };
}

/**
 * Dependency-injectable factory permits deterministic adapter tests without
 * loading the browser WASM provider. Production defaults are lazy-loaded from
 * the existing application calculation modules.
 */
export function createMuhurthamCandidateProvider({
  calculateChart: injectedChart,
  calculatePanchanga: injectedPanchanga
} = {}) {
  if (injectedChart !== undefined && typeof injectedChart !== 'function') {
    throw new TypeError('calculateChart must be a function when supplied.');
  }
  if (injectedPanchanga !== undefined && typeof injectedPanchanga !== 'function') {
    throw new TypeError('calculatePanchanga must be a function when supplied.');
  }

  let calculateChart = injectedChart;
  let calculatePanchanga = injectedPanchanga;
  let dependenciesPromise = null;
  const loadDependencies = async () => {
    if (calculateChart && calculatePanchanga) return;
    if (!dependenciesPromise) dependenciesPromise = Promise.all([
      import('../offline/swiss_vedic.browser.mjs'),
      import('../offline/transit_panchang.browser.mjs')
    ]).then(([swiss, transit]) => {
      calculateChart ||= swiss.calculateSwiss;
      calculatePanchanga ||= transit.panchang;
      if (typeof calculateChart !== 'function' || typeof calculatePanchanga !== 'function') {
        throw new TypeError('Existing Swiss/Panchanga calculation exports are unavailable.');
      }
    }).catch(error => { dependenciesPromise = null; throw error; });
    await dependenciesPromise;
  };

  return async function getMuhurthamCandidate({
    date, latitude, longitude, utcOffsetMinutes = 330, language = 'ta'
  } = {}) {
    const day = validDate(date);
    const lat = Number(latitude), lon = Number(longitude), offset = Number(utcOffsetMinutes);
    if (![lat, lon, offset].every(Number.isFinite) || Math.abs(lat) > 90 ||
        Math.abs(lon) > 180 || Math.abs(offset) > 900) {
      throw new RangeError('Valid latitude, longitude and UTC offset are required.');
    }
    await loadDependencies();
    const input = {
      date, time: '12:00:00', lat, lon, utcOffsetMinutes: offset,
      language, timezone: 'Asia/Kolkata'
    };
    const chart = await calculateChart(input);
    if (!chart || !Array.isArray(chart.planets)) {
      throw new Error('Existing Swiss Ephemeris calculation returned no planetary chart.');
    }
    const calculated = calculatePanchanga(input, chart);
    const panchangaData = toCandidatePanchanga(day, calculated, chart);
    return {
      panchanga: panchangaData,
      timeWindows: panchangaData.hora.map(h => ({
        type: 'hora', planet: h.planet, start: h.start, end: h.end,
        range: h.range, auspiciousness: 'not-classified'
      })),
      calculation: {
        engine: 'EXISTING_SWISS_EPHEMERIS_AND_TRANSIT_PANCHANGA',
        chartEngine: chart.engine ?? null,
        ayanamsa: chart.ayanamsa ?? null,
        date, latitude: lat, longitude: lon, utcOffsetMinutes: offset
      }
    };
  };
}

export const getMuhurthamCandidate = createMuhurthamCandidateProvider();

/**
 * Calculate one date and pass its real Panchanga inputs to the independent
 * ceremony rule engine. Pending textual rules remain pending.
 */
export async function calculateMuhurthamForDate({
  date, ceremonyType, latitude, longitude, utcOffsetMinutes = 330,
  language = 'ta', ruleCatalog
} = {}) {
  const candidate = await getMuhurthamCandidate({
    date, latitude, longitude, utcOffsetMinutes, language
  });
  return evaluateMuhurthamCandidate({
    date, ceremonyType, panchanga: candidate.panchanga,
    timeWindows: candidate.timeWindows,
    ...(ruleCatalog ? { ruleCatalog } : {})
  });
}

/**
 * Asynchronous date-range adapter. It calculates each day's Panchanga using
 * the existing Swiss pipeline and then evaluates the selected ceremony's
 * independent rule catalogue. It deliberately preserves pending status.
 */
export async function calculateMuhurthamRange({
  startDate, endDate, ceremonyType, latitude, longitude,
  utcOffsetMinutes = 330, language = 'ta', ruleCatalog,
  candidateProvider = getMuhurthamCandidate
} = {}) {
  const start = validDate(startDate), end = validDate(endDate);
  const lat = Number(latitude), lon = Number(longitude), offset = Number(utcOffsetMinutes);
  if (![lat, lon, offset].every(Number.isFinite) || Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 || Math.abs(offset) > 900) {
    throw new RangeError('Valid latitude, longitude and UTC offset are required.');
  }
  const toUtc = ({ year, month, day }) => {
    const d = new Date(0);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCFullYear(year, month - 1, day);
    return d.getTime();
  };
  const startMs = toUtc(start), endMs = toUtc(end);
  if (startMs > endMs) throw new RangeError('Muhurtham startDate must not be after endDate.');
  if (typeof candidateProvider !== 'function') {
    throw new TypeError('candidateProvider must be a function.');
  }
  const results = [];
  for (let ts = startMs; ts <= endMs; ts += 86400000) {
    const d = new Date(ts);
    const date = [String(d.getUTCFullYear()).padStart(4, '0'),
      String(d.getUTCMonth() + 1).padStart(2, '0'),
      String(d.getUTCDate()).padStart(2, '0')].join('-');
    const candidate = await candidateProvider({
      date, latitude: lat, longitude: lon, utcOffsetMinutes: offset, language
    });
    results.push(evaluateMuhurthamCandidate({
      date, ceremonyType, panchanga: candidate?.panchanga,
      timeWindows: candidate?.timeWindows,
      ...(ruleCatalog ? { ruleCatalog } : {})
    }));
  }
  return results;
}
