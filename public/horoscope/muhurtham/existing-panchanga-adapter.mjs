/**
 * SMV ASTRO — Muhurtham adapter for the existing offline Swiss/Panchanga path.
 *
 * This adapter reuses the application's established Swiss Ephemeris and
 * Thirukanitha Panchanga implementation. It does not define auspicious rules,
 * add an ephemeris, or change the published annual Muhurtham lists.
 */
import { evaluateMuhurthamCandidate } from './rule-based-engine.mjs';
import { evaluateAnnaprashanaMonthRule } from './ceremony-rule-catalogs.mjs';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const NAKSHATRA_NAMES_TA = Object.freeze([
  'அஸ்வினி','பரணி','கார்த்திகை','ரோகிணி','மிருகசீரிஷம்','திருவாதிரை','புனர்பூசம்',
  'பூசம்','ஆயில்யம்','மகம்','பூரம்','உத்திரம்','ஹஸ்தம்','சித்திரை','சுவாதி',
  'விசாகம்','அனுஷம்','கேட்டை','மூலம்','பூராடம்','உத்திராடம்','திருவோணம்',
  'அவிட்டம்','சதயம்','பூரட்டாதி','உத்திரட்டாதி','ரேவதி'
]);
const NAKSHATRA_NAMES_EN = Object.freeze([
  'ashwini','bharani','krittika','rohini','mrigashira','ardra','punarvasu',
  'pushya','ashlesha','magha','purva phalguni','uttara phalguni','hasta',
  'chitra','swati','vishakha','anuradha','jyeshtha','mula','purva ashada',
  'uttara ashada','shravana','dhanishtha','shatabhisha','purva bhadrapada',
  'uttara bhadrapada','revati'
]);
function normalizeNakshatraNumber(value) {
  const numeric = Number(value);
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 27) return numeric;
  const name = String(value ?? '').trim().toLocaleLowerCase();
  const tamilIndex = NAKSHATRA_NAMES_TA.findIndex(item => item.toLocaleLowerCase() === name);
  if (tamilIndex >= 0) return tamilIndex + 1;
  const englishIndex = NAKSHATRA_NAMES_EN.findIndex(item => item === name);
  return englishIndex >= 0 ? englishIndex + 1 : null;
}

const RASI_NAMES_TA = Object.freeze([
  'மேஷம்', 'ரிஷபம்', 'மிதுனம்', 'கடகம்', 'சிம்மம்', 'கன்னி',
  'துலாம்', 'விருச்சிகம்', 'தனுசு', 'மகரம்', 'கும்பம்', 'மீனம்'
]);
const RASI_NAMES_EN = Object.freeze([
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'
]);
function normalizeRasiNumber(value) {
  const numeric = Number(value);
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 12) return numeric;
  const name = String(value ?? '').trim().toLocaleLowerCase();
  const tamilIndex = RASI_NAMES_TA.findIndex(item => item.toLocaleLowerCase() === name);
  if (tamilIndex >= 0) return tamilIndex + 1;
  const englishIndex = RASI_NAMES_EN.findIndex(item => item === name);
  return englishIndex >= 0 ? englishIndex + 1 : null;
}

function clockMinuteOfDay(value) {
  const match = /^(\\d{2}):(\\d{2})(?::(\\d{2}))?$/.exec(String(value ?? ''));
  if (!match) return null;
  const hour = Number(match[1]), minute = Number(match[2]), second = Number(match[3] ?? 0);
  if (hour > 23 || minute > 59 || second > 59) return null;
  return hour * 60 + minute + second / 60;
}

function normalizedLongitude(value) {
  const longitude = Number(value);
  return Number.isFinite(longitude) ? ((longitude % 360) + 360) % 360 : null;
}

function navamsaRasiFromLongitude(longitude) {
  const normalized = normalizedLongitude(longitude);
  if (normalized === null) return null;
  const rasi = Math.floor(normalized / 30) + 1;
  const within = normalized % 30;
  const navamsa = Math.min(8, Math.floor(within / (30 / 9)));
  const movable = [1,4,7,10], fixed = [2,5,8,11];
  const first = movable.includes(rasi) ? rasi
    : fixed.includes(rasi) ? ((rasi + 7) % 12) + 1
    : ((rasi + 3) % 12) + 1;
  return ((first - 1 + navamsa) % 12) + 1;
}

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
  return { year, month, day, timestamp: d.getTime() };
}

function weekdayIndex(year, month, day) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCDay();
}

function solarMonthOrdinal(solarDate) {
  if (!solarDate || !Number.isInteger(solarDate.index) ||
      solarDate.index < 0 || solarDate.index > 11 ||
      !ISO_DATE.test(String(solarDate.referenceDate ?? '')) ||
      !ISO_DATE.test(String(solarDate.monthStartDate ?? ''))) return null;
  const civilYear = Number(String(solarDate.referenceDate).slice(0, 4));
  // Tamil solar year begins with Chithirai (index 0); Thai–Panguni
  // belong to the Tamil year that began in the previous Gregorian year.
  const tamilSolarYear = civilYear - (solarDate.index >= 9 ? 1 : 0);
  return tamilSolarYear * 12 + solarDate.index;
}

/**
 * Calculate the Annaprashana age-month using the application's existing
 * Thirukanitha Tamil solar-date function (exact Lahiri solar ingress and
 * sunrise-based civil assignment). The birth solar month is month 1.
 *
 * Birth time/place are required because the existing birth-mode function
 * assigns a pre-sunrise birth to the previous sunrise interval. Event date
 * uses the existing daily sunrise-based Tamil solar-date convention.
 */
export async function calculateAnnaprashanaSolarMonthNumber({
  birthDate, birthTime, birthLatitude, birthLongitude,
  birthUtcOffsetMinutes,
  eventDate, eventLatitude, eventLongitude, eventUtcOffsetMinutes = 330,
  eventTamilSolar: suppliedEventTamilSolar,
  calculateTamilSolarDate: injectedTamilSolarDate
} = {}) {
  let birth, event;
  try {
    birth = validDate(birthDate);
    event = validDate(eventDate);
  } catch {
    return { status: 'birth-or-event-date-required-or-invalid', monthNumberFromBirth: null };
  }
  if (birth.timestamp > event.timestamp) {
    return { status: 'event-before-birth', monthNumberFromBirth: null };
  }
  if (!/^\d{2}:\d{2}(?::\d{2})?$/.test(String(birthTime ?? ''))) {
    return { status: 'birth-time-required-or-invalid', monthNumberFromBirth: null };
  }
  const rawCoordinates = [birthLatitude, birthLongitude, eventLatitude, eventLongitude];
  const rawOffsets = [birthUtcOffsetMinutes, eventUtcOffsetMinutes];
  if (rawCoordinates.some(value => value === undefined || value === null || value === '') ||
      rawOffsets.some(value => value === undefined || value === null || value === '')) {
    return { status: 'birth-and-event-location-required-or-invalid', monthNumberFromBirth: null };
  }
  const coordinates = rawCoordinates.map(Number);
  const offsets = rawOffsets.map(Number);
  if (!coordinates.every(Number.isFinite) ||
      Math.abs(coordinates[0]) > 90 || Math.abs(coordinates[1]) > 180 ||
      Math.abs(coordinates[2]) > 90 || Math.abs(coordinates[3]) > 180 ||
      !offsets.every(Number.isFinite) || offsets.some(value => Math.abs(value) > 900)) {
    return { status: 'birth-and-event-location-required-or-invalid', monthNumberFromBirth: null };
  }
  const calculateTamilSolarDate = injectedTamilSolarDate ??
    (await import('../offline/transit_panchang.browser.mjs')).tamilSolarDate;
  if (typeof calculateTamilSolarDate !== 'function') {
    return { status: 'existing-tamil-solar-calculation-unavailable', monthNumberFromBirth: null };
  }
  const birthTamilSolar = calculateTamilSolarDate({
    date: birthDate, time: birthTime, mode: 'birth',
    lat: coordinates[0], lon: coordinates[1], utcOffsetMinutes: offsets[0]
  });
  const eventTamilSolar = suppliedEventTamilSolar ?? calculateTamilSolarDate({
    date: eventDate, mode: 'daily',
    lat: coordinates[2], lon: coordinates[3], utcOffsetMinutes: offsets[1]
  });
  const birthOrdinal = solarMonthOrdinal(birthTamilSolar);
  const eventOrdinal = solarMonthOrdinal(eventTamilSolar);
  if (birthOrdinal === null || eventOrdinal === null) {
    return {
      status: 'tamil-solar-date-unavailable',
      monthNumberFromBirth: null,
      birthTamilSolar: birthTamilSolar ?? null,
      eventTamilSolar: eventTamilSolar ?? null
    };
  }
  const monthNumberFromBirth = eventOrdinal - birthOrdinal + 1;
  if (!Number.isInteger(monthNumberFromBirth) || monthNumberFromBirth < 1) {
    return { status: 'event-before-birth-solar-month', monthNumberFromBirth: null };
  }
  return {
    status: 'evaluated',
    monthSystem: 'tamil-solar-month',
    countingConvention: 'birth-solar-month-is-month-1',
    monthNumberFromBirth,
    birthTamilSolar,
    eventTamilSolar
  };
}

/**
 * Calendar-only amanta lunar-month context from the existing Swiss geocentric
 * Sun/Moon positions. The month is assigned at the local sunrise boundary.
 * No Horoscope module or shared Panchanga calculation is modified.
 *
 * Month numbering follows the Sun's sidereal sign at the preceding new moon:
 * Pisces -> Chaitra (1), Aries -> Vaishakha (2), ... Aquarius -> Phalguna (12).
 * Adhika/kshaya states are surfaced explicitly and are not coerced into an
 * ordinary month number.
 */
export async function calculateCalendarLunarMonthContext({
  date, sunrise, latitude, longitude, utcOffsetMinutes = 330, calculateSunMoon
} = {}) {
  const day = validDate(date);
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(sunrise ?? ''));
  if (!match) return { status: 'local-sunrise-required', convention: 'amanta' };
  if (typeof calculateSunMoon !== 'function') {
    return { status: 'swiss-sun-moon-provider-required', convention: 'amanta' };
  }
  const offset = Number(utcOffsetMinutes);
  if (!Number.isFinite(offset) || Math.abs(offset) > 900) {
    return { status: 'invalid-local-utc-offset', convention: 'amanta' };
  }
  const lat = Number(latitude), lon = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lon) || lon < -180 || lon > 180) {
    return { status: 'invalid-local-location', convention: 'amanta' };
  }
  const localStart = Date.UTC(day.year, day.month - 1, day.day,
    Number(match[1]), Number(match[2]), Number(match[3] || 0));
  const localParts = timestamp => {
    const d = new Date(timestamp);
    return {
      date: [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]
        .map((value, index) => String(value).padStart(index === 0 ? 4 : 2, '0')).join('-'),
      time: [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()]
        .map(value => String(value).padStart(2, '0')).join(':')
    };
  };
  const positionAt = async timestamp => {
    const parts = localParts(timestamp);
    const positions = await calculateSunMoon({
      date: parts.date, time: parts.time, lat, lon, utcOffsetMinutes: offset
    });
    const sun = Number(positions?.sunLongitude);
    const moon = Number(positions?.moonLongitude);
    if (!Number.isFinite(sun) || !Number.isFinite(moon)) {
      throw new Error('Swiss geocentric Sun/Moon longitudes are unavailable for lunar-month calculation.');
    }
    return {
      sunLongitude: ((sun % 360) + 360) % 360,
      phase: ((moon - sun) % 360 + 360) % 360
    };
  };
  const findNewMoon = async direction => {
    let previousTime = localStart;
    let previous = await positionAt(previousTime);
    for (let step = 1; step <= 35; step++) {
      const currentTime = localStart + direction * step * 86400000;
      const current = await positionAt(currentTime);
      const before = direction < 0 ? current : previous;
      const after = direction < 0 ? previous : current;
      const beforeTime = direction < 0 ? currentTime : previousTime;
      const afterTime = direction < 0 ? previousTime : currentTime;
      if (before.phase > 180 && after.phase <= 180) {
        let low = beforeTime, high = afterTime;
        while (high - low > 1000) {
          const middle = Math.floor((low + high) / 2);
          const probe = await positionAt(middle);
          if (probe.phase > 180) low = middle;
          else high = middle;
        }
        const exact = await positionAt(high);
        return { timestamp: high, sunLongitude: exact.sunLongitude };
      }
      previousTime = currentTime;
      previous = current;
    }
    return null;
  };
  const previousNewMoon = await findNewMoon(-1);
  const nextNewMoon = await findNewMoon(1);
  if (!previousNewMoon || !nextNewMoon) {
    return { status: 'new-moon-boundary-not-found', convention: 'amanta' };
  }
  const solarSign = longitude => Math.floor(longitude / 30) + 1;
  const startSolarSign = solarSign(previousNewMoon.sunLongitude);
  const nextSolarSign = solarSign(nextNewMoon.sunLongitude);
  const ingressCount = (nextSolarSign - startSolarSign + 12) % 12;
  const base = {
    convention: 'amanta',
    monthSystem: 'sidereal-solar-sign-at-new-moon',
    previousNewMoonLocal: localParts(previousNewMoon.timestamp),
    nextNewMoonLocal: localParts(nextNewMoon.timestamp),
    startSolarSign, nextSolarSign, solarIngressCount: ingressCount
  };
  if (ingressCount === 0) {
    return { ...base, status: 'adhika-month', monthNumber: null, adhika: true, kshaya: false };
  }
  if (ingressCount !== 1) {
    return { ...base, status: 'kshaya-or-irregular-month', monthNumber: null, adhika: false, kshaya: true };
  }
  return {
    ...base, status: 'evaluated',
    monthNumber: startSolarSign === 12 ? 1 : startSolarSign + 1,
    adhika: false, kshaya: false
  };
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
    sourceEngine: p.engine ?? null,
    tamilSolar: p.tamilSolar ?? null
  };
}

/**
 * Dependency-injectable factory permits deterministic adapter tests without
 * loading the browser WASM provider. Production defaults are lazy-loaded from
 * the existing application calculation modules.
 */
export function createMuhurthamCandidateProvider({
  calculateChart: injectedChart,
  calculatePanchanga: injectedPanchanga,
  calculateSunMoon: injectedSunMoon,
  sampleIntervalMinutes = 5
} = {}) {
  if (injectedChart !== undefined && typeof injectedChart !== 'function') {
    throw new TypeError('calculateChart must be a function when supplied.');
  }
  if (injectedPanchanga !== undefined && typeof injectedPanchanga !== 'function') {
    throw new TypeError('calculatePanchanga must be a function when supplied.');
  }
  const intervalMinutes = Number(sampleIntervalMinutes);
  if (!Number.isInteger(intervalMinutes) || intervalMinutes < 1 || intervalMinutes > 30) {
    throw new RangeError('sampleIntervalMinutes must be an integer from 1 to 30.');
  }

  let calculateChart = injectedChart;
  let calculatePanchanga = injectedPanchanga;
  let calculateSunMoon = injectedSunMoon ?? null;
  let dependenciesPromise = null;
  const loadDependencies = async () => {
    if (calculateChart && calculatePanchanga && calculateSunMoon) return;
    if (calculateChart && calculatePanchanga && injectedChart && injectedPanchanga) return;
    if (!dependenciesPromise) dependenciesPromise = Promise.all([
      import('../offline/swiss_vedic.browser.mjs'),
      import('../offline/transit_panchang.browser.mjs')
    ]).then(([swiss, transit]) => {
      calculateChart ||= swiss.calculateSwiss;
      calculatePanchanga ||= transit.panchang;
      calculateSunMoon ||= swiss.calculateSunMoon;
      if (typeof calculateChart !== 'function' || typeof calculatePanchanga !== 'function' ||
          typeof calculateSunMoon !== 'function') {
        throw new TypeError('Existing Swiss/Panchanga/Sun-Moon calculation exports are unavailable.');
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
    const dayInput = {
      date, time: '12:00:00', lat, lon, utcOffsetMinutes: offset,
      language, timezone: 'Asia/Kolkata'
    };
    const noonChart = await calculateChart(dayInput);
    if (!noonChart || !Array.isArray(noonChart.planets)) {
      throw new Error('Existing Swiss Ephemeris calculation returned no planetary chart.');
    }
    const noonPanchanga = calculatePanchanga(dayInput, noonChart);
    if (!noonPanchanga || noonPanchanga.ok !== true) {
      throw new Error('Existing Panchanga calculation returned no valid noon reference.');
    }
    const sunrise = String(noonPanchanga.sunrise || '');
    const sunset = String(noonPanchanga.sunset || '');
    const toMinutes = value => {
      const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
      return match ? Number(match[1]) * 60 + Number(match[2]) + Number(match[3] || 0) / 60 : null;
    };
    const sunriseMinutes = toMinutes(sunrise), sunsetMinutes = toMinutes(sunset);
    if (sunriseMinutes === null || sunsetMinutes === null || sunsetMinutes <= sunriseMinutes) {
      throw new Error('Existing Panchanga did not provide a valid sunrise-to-sunset interval.');
    }
    // Match the existing Thirukanitha definitions: Yoga = Sun + Moon / 27;
    // Karana = elongation / 6. Reuse the already-calculated Swiss longitudes
    // rather than invoking the full Panchanga event-time solver at every sample.
    const panchangaIndices = (sunLongitude, moonLongitude) => {
      const sum = ((sunLongitude + moonLongitude) % 360 + 360) % 360;
      const elongation = ((moonLongitude - sunLongitude) % 360 + 360) % 360;
      return {
        yoga: { number: Math.floor(sum / (360 / 27)) + 1 },
        karana: { number: Math.floor(elongation / 6) + 1 }
      };
    };
    let sunriseYogaStartTimestamp = null;
    const samples = [];
    for (let minute = sunriseMinutes; minute < sunsetMinutes; minute += intervalMinutes) {
      const wholeSeconds = Math.round(minute * 60);
      const hh = Math.floor(wholeSeconds / 3600);
      const mm = Math.floor((wholeSeconds % 3600) / 60);
      const ss = wholeSeconds % 60;
      const time = [hh, mm, ss].map(value => String(value).padStart(2, '0')).join(':');
      const input = { ...dayInput, time };
      const chart = await calculateChart(input);
      if (!chart || !Array.isArray(chart.planets)) {
        throw new Error('Swiss Ephemeris returned no planetary chart at ' + time + '.');
      }
      if (!samples.length) {
        const sunrisePanchanga = calculatePanchanga(input, chart);
        const startTimestamp = Number(sunrisePanchanga?.yoga?.startTimestamp);
        if (Number.isFinite(startTimestamp)) sunriseYogaStartTimestamp = startTimestamp;
      }
      const sun = chart.planets.find(planet => planet.name === 'சூரியன்');
      const moon = chart.planets.find(planet => planet.name === 'சந்திரன்');
      const sunLongitude = Number(sun?.longitude), moonLongitude = Number(moon?.longitude);
      if (!Number.isFinite(sunLongitude) || !Number.isFinite(moonLongitude)) {
        throw new Error('Sun/Moon longitudes are unavailable at ' + time + '.');
      }
      const elongation = ((moonLongitude - sunLongitude) % 360 + 360) % 360;
      const tithiNumber = Math.floor(elongation / 12) + 1;
      const tithiHalfNumber = Math.floor((elongation % 12) / 6) + 1;
      const nakshatraNumber = Math.floor((((moonLongitude % 360) + 360) % 360) / (360 / 27)) + 1;
      samples.push({
        time, timestampMinutes: minute,
        lagna: chart.lagna ? {
          longitude: chart.lagna.longitude ?? null, rasi: chart.lagna.rasi ?? null,
          nakshatra: chart.lagna.nakshatra ?? null, pada: chart.lagna.pada ?? null
        } : null,
        grahas: chart.planets.map(planet => ({
          name: planet.name ?? null, longitude: planet.longitude ?? null,
          speed: planet.speed ?? null, rasi: planet.rasi ?? null,
          nakshatra: planet.nakshatra ?? null, pada: planet.pada ?? null
        })),
        tithi: { number: tithiNumber, half: tithiNumber <= 15 ? 'சுக்ல பக்ஷம்' : 'கிருஷ்ண பக்ஷம்', halfNumber: tithiHalfNumber },
        sunRasiNumber: Math.floor((((sunLongitude % 360) + 360) % 360) / 30) + 1,
        nakshatra: { number: nakshatraNumber, name: moon.nakshatra ?? null, pada: moon.pada ?? null },
        ...panchangaIndices(sunLongitude, moonLongitude),
        ayanamsa: chart.ayanamsa ?? null,
        sourceEngine: chart.engine ?? null
      });
    }
    const finalMinute = Math.max(sunriseMinutes, sunsetMinutes - 1 / 60);
    if (!samples.length || samples[samples.length - 1].timestampMinutes < finalMinute - 0.001) {
      const wholeSeconds = Math.round(finalMinute * 60);
      const time = [Math.floor(wholeSeconds / 3600), Math.floor((wholeSeconds % 3600) / 60), wholeSeconds % 60]
        .map(value => String(value).padStart(2, '0')).join(':');
      const input = { ...dayInput, time };
      const chart = await calculateChart(input);
      if (!chart || !Array.isArray(chart.planets)) throw new Error('Swiss Ephemeris returned no sunset-edge chart.');
      const sun = chart.planets.find(planet => planet.name === 'சூரியன்');
      const moon = chart.planets.find(planet => planet.name === 'சந்திரன்');
      const sunLongitude = Number(sun?.longitude), moonLongitude = Number(moon?.longitude);
      if (!Number.isFinite(sunLongitude) || !Number.isFinite(moonLongitude)) {
        throw new Error('Sun/Moon longitudes are unavailable at sunset edge.');
      }
      const elongation = ((moonLongitude - sunLongitude) % 360 + 360) % 360;
      const tithiNumber = Math.floor(elongation / 12) + 1;
      const tithiHalfNumber = Math.floor((elongation % 12) / 6) + 1;
      const nakshatraNumber = Math.floor((((moonLongitude % 360) + 360) % 360) / (360 / 27)) + 1;
      samples.push({ time, timestampMinutes: finalMinute,
        lagna: chart.lagna ? { longitude: chart.lagna.longitude ?? null, rasi: chart.lagna.rasi ?? null,
          nakshatra: chart.lagna.nakshatra ?? null, pada: chart.lagna.pada ?? null } : null,
        grahas: chart.planets.map(planet => ({ name: planet.name ?? null, longitude: planet.longitude ?? null,
          speed: planet.speed ?? null, rasi: planet.rasi ?? null, nakshatra: planet.nakshatra ?? null, pada: planet.pada ?? null })),
        tithi: { number: tithiNumber, half: tithiNumber <= 15 ? 'சுக்ல பக்ஷம்' : 'கிருஷ்ண பக்ஷம்', halfNumber: tithiHalfNumber },
        sunRasiNumber: Math.floor((((sunLongitude % 360) + 360) % 360) / 30) + 1,
        nakshatra: { number: nakshatraNumber, name: moon.nakshatra ?? null, pada: moon.pada ?? null },
        ...panchangaIndices(sunLongitude, moonLongitude),
        ayanamsa: chart.ayanamsa ?? null, sourceEngine: chart.engine ?? null });
    }
    const stateParts = sample => ({
      tithi: sample.tithi?.number ?? null,
      nakshatra: sample.nakshatra?.number ?? null,
      yoga: sample.yoga?.number ?? null,
      karana: sample.karana?.number ?? null,
      lagna: sample.lagna?.rasi ?? null
    });
    const stateKey = sample => Object.values(stateParts(sample)).join('|');
    const secondsToClock = seconds => {
      const value = Math.max(0, Math.min(86399, Math.round(seconds)));
      return [Math.floor(value / 3600), Math.floor((value % 3600) / 60), value % 60]
        .map(part => String(part).padStart(2, '0')).join(':');
    };
    const sampleAtSecond = async seconds => {
      const time = secondsToClock(seconds);
      const chart = await calculateChart({ ...dayInput, time });
      if (!chart || !Array.isArray(chart.planets)) {
        throw new Error('Swiss Ephemeris returned no transition chart at ' + time + '.');
      }
      const sun = chart.planets.find(planet => planet.name === 'சூரியன்');
      const moon = chart.planets.find(planet => planet.name === 'சந்திரன்');
      const sunLongitude = Number(sun?.longitude), moonLongitude = Number(moon?.longitude);
      if (!Number.isFinite(sunLongitude) || !Number.isFinite(moonLongitude)) {
        throw new Error('Sun/Moon longitudes are unavailable at transition ' + time + '.');
      }
      const elongation = ((moonLongitude - sunLongitude) % 360 + 360) % 360;
      const tithiNumber = Math.floor(elongation / 12) + 1;
      const tithiHalfNumber = Math.floor((elongation % 12) / 6) + 1;
      const nakshatraNumber = Math.floor((((moonLongitude % 360) + 360) % 360) / (360 / 27)) + 1;
      return {
        time, timestampMinutes: seconds / 60,
        lagna: chart.lagna ? {
          longitude: chart.lagna.longitude ?? null, rasi: chart.lagna.rasi ?? null,
          nakshatra: chart.lagna.nakshatra ?? null, pada: chart.lagna.pada ?? null
        } : null,
        grahas: chart.planets.map(planet => ({
          name: planet.name ?? null, longitude: planet.longitude ?? null,
          speed: planet.speed ?? null, rasi: planet.rasi ?? null,
          nakshatra: planet.nakshatra ?? null, pada: planet.pada ?? null
        })),
        tithi: { number: tithiNumber, half: tithiNumber <= 15 ? 'சுக்ல பக்ஷம்' : 'கிருஷ்ண பக்ஷம்', halfNumber: tithiHalfNumber },
        sunRasiNumber: Math.floor((((sunLongitude % 360) + 360) % 360) / 30) + 1,
        nakshatra: { number: nakshatraNumber, name: moon.nakshatra ?? null, pada: moon.pada ?? null },
        ...panchangaIndices(sunLongitude, moonLongitude),
        ayanamsa: chart.ayanamsa ?? null, sourceEngine: chart.engine ?? null
      };
    };

    // The coarse grid only brackets a discrete-state change. Refine each
    // bracket to the first second at which tithi, nakshatra, yoga, karana, or
    // Lagna sign changes. No auspiciousness is inferred by this refinement.
    const refinedSamples = samples.length ? [samples[0]] : [];
    const transitions = [];
    for (let index = 1; index < samples.length; index++) {
      const left = samples[index - 1], right = samples[index];
      if (stateKey(left) === stateKey(right)) continue;
      let low = Math.round(left.timestampMinutes * 60);
      let high = Math.round(right.timestampMinutes * 60);
      const leftState = stateKey(left);
      while (high - low > 1) {
        const middle = Math.floor((low + high) / 2);
        const probe = await sampleAtSecond(middle);
        if (stateKey(probe) === leftState) low = middle;
        else high = middle;
      }
      const boundarySample = await sampleAtSecond(high);
      const before = stateParts(left), after = stateParts(boundarySample);
      const changed = Object.keys(after).filter(key => before[key] !== after[key]);
      boundarySample.transitionTypes = changed;
      transitions.push({ time: boundarySample.time, second: high,
        before: leftState, after: stateKey(boundarySample), changed });
      refinedSamples.push(boundarySample);
    }

    // Add exact boundaries for the day-part rules, the 48-minute junction
    // buffer, and the book's star/tithi/Rāśi poison intervals. This keeps
    // each displayed interval on one side of every calculated rule boundary.
    const sunriseSecond = Math.round(sunriseMinutes * 60);
    const sunsetSecond = Math.round(sunsetMinutes * 60);
    const extraBoundarySeconds = new Set();
    const addBoundarySecond = value => {
      const second = Math.round(Number(value));
      if (Number.isFinite(second) && second > sunriseSecond && second < sunsetSecond) {
        extraBoundarySeconds.add(second);
      }
    };
    for (const divisions of [8, 15, 16]) {
      for (let part = 1; part < divisions; part++) {
        addBoundarySecond(sunriseSecond + (sunsetSecond - sunriseSecond) * part / divisions);
      }
    }
    for (const transition of transitions) {
      if (transition.changed.some(kind => ['tithi', 'nakshatra', 'yoga'].includes(kind))) {
        addBoundarySecond(transition.second + 2 * 60 * 24);
      }
    }
    const moonPoisonFigures = [50,24,30,40,14,21,30,20,32,30,20,18,21,20,14,14,10,14,56,24,20,10,10,18,16,24,30];
    const seasonalSunSigns = [1,3,5,7,9,11];
    const planetIngressGhatis = [
      { names: ['சூரியன்','சூரிய','sun','surya'], ghatis: 32 },
      { names: ['சந்திரன்','சந்திர','moon','chandra'], ghatis: 2 },
      { names: ['செவ்வாய்','குஜன்','mars','kuja'], ghatis: 9 },
      { names: ['புதன்','புத','mercury','budha'], ghatis: 2 },
      { names: ['குரு','வியாழன்','jupiter','guru'], ghatis: 84 },
      { names: ['சனி','சனீஸ்வரன்','saturn','shani'], ghatis: 150 },
      { names: ['சுக்கிரன்','வெள்ளி','venus','shukra'], ghatis: 6 }
    ];
    const normalizedName = value => String(value ?? '').trim().toLocaleLowerCase();
    const findGraha = (sample, aliases) => (sample.grahas || []).find(planet =>
      aliases.includes(normalizedName(planet.name)));
    const addGhatiBoundary = (sample, deltaGhatis) => {
      if (!Number.isFinite(deltaGhatis)) return;
      addBoundarySecond(sample.timestampMinutes * 60 + deltaGhatis * 24 * 60);
    };
    // Each rule family gets one projected boundary per discrete source state.
    // The former implementation projected the same boundary from every 5-minute
    // sample, creating many almost-identical second-level cuts across the day.
    let lastMoonStarNumber = null;
    let lastMoonRasiNumber = null;
    let lastTithiNumber = null;
    let lastSunRasiNumber = null;
    const lastPlanetRasiBySource = new Map();
    for (const sample of samples) {
      const moon = findGraha(sample, ['சந்திரன்','சந்திர','moon','chandra']);
      const sun = findGraha(sample, ['சூரியன்','சூரிய','sun','surya']);
      const moonLongitude = Number(moon?.longitude);
      const moonSpeed = Math.abs(Number(moon?.speed));
      const sunLongitude = Number(sun?.longitude);
      const sunSpeed = Math.abs(Number(sun?.speed));
      const hasMoonMotion = Number.isFinite(moonLongitude) &&
        Number.isFinite(moonSpeed) && moonSpeed > 0.001;

      if (hasMoonMotion) {
        const starWidth = 360 / 27;
        const normalizedMoon = ((moonLongitude % 360) + 360) % 360;
        const starNumber = Math.floor(normalizedMoon / starWidth) + 1;
        const starProgress = normalizedMoon % starWidth;
        const moonRasi = Math.floor(normalizedMoon / 30) + 1;
        const moonDegree = normalizedMoon % 30;

        // Star poison and star-gandanta boundaries are projected only once
        // while the Moon remains in the same nakshatra.
        if (starNumber !== lastMoonStarNumber) {
          lastMoonStarNumber = starNumber;
          const starLengthGhatis = starWidth / moonSpeed * 60;
          const elapsedStarGhatis = starProgress / moonSpeed * 60;
          const fixedFigure = moonPoisonFigures[starNumber - 1];
          const poisonStart = fixedFigure * starLengthGhatis / 60;
          const poisonEnd = poisonStart + 4 * starLengthGhatis / 60;
          addGhatiBoundary(sample, poisonStart - elapsedStarGhatis);
          addGhatiBoundary(sample, poisonEnd - elapsedStarGhatis);

          const starToEndGhatis = (starWidth - starProgress) / moonSpeed * 60;
          if ([9,18,27].includes(starNumber)) {
            addGhatiBoundary(sample, starToEndGhatis - 4);
            addGhatiBoundary(sample, starToEndGhatis + 4);
          }
          if ([10,19,1].includes(starNumber) && elapsedStarGhatis < 4) {
            addGhatiBoundary(sample, 4 - elapsedStarGhatis);
          }
        }

        // Rāśi gandānta boundaries have their own state key because a sign
        // ingress can occur inside a single nakshatra.
        if (moonRasi !== lastMoonRasiNumber) {
          lastMoonRasiNumber = moonRasi;
          const rasiToEndGhatis = (30 - moonDegree) / moonSpeed * 60;
          if ([4,8,12].includes(moonRasi)) {
            addGhatiBoundary(sample, rasiToEndGhatis - 1);
            addGhatiBoundary(sample, rasiToEndGhatis + 1);
          }
          if ([5,9,1].includes(moonRasi) && moonDegree / moonSpeed * 60 < 1) {
            addGhatiBoundary(sample, 1 - moonDegree / moonSpeed * 60);
          }
        }
      }

      const elongation = Number.isFinite(moonLongitude) && Number.isFinite(sunLongitude)
        ? ((moonLongitude - sunLongitude) % 360 + 360) % 360 : Number.NaN;
      const relativeSpeed = Math.abs(Number(moon?.speed) - Number(sun?.speed));
      if (Number.isFinite(elongation) && Number.isFinite(relativeSpeed) && relativeSpeed > 0.001) {
        const tithi = Math.floor(elongation / 12) + 1;
        if (tithi !== lastTithiNumber) {
          lastTithiNumber = tithi;
          const progress = elongation % 12;
          const elapsedTithiGhatis = progress / relativeSpeed * 60;
          const tithiToEndGhatis = (12 - progress) / relativeSpeed * 60;
          if ([5,10,15,20,25,30].includes(tithi)) {
            addGhatiBoundary(sample, tithiToEndGhatis - 2);
            addGhatiBoundary(sample, tithiToEndGhatis + 2);
          }
          if ([6,11,16,21,26,1].includes(tithi) && elapsedTithiGhatis < 2) {
            addGhatiBoundary(sample, 2 - elapsedTithiGhatis);
          }
        }
      }

      if (Number.isFinite(sunLongitude) && Number.isFinite(sunSpeed) && sunSpeed > 0.001) {
        const sunRasi = Math.floor((((sunLongitude % 360) + 360) % 360) / 30) + 1;
        if (sunRasi !== lastSunRasiNumber) {
          lastSunRasiNumber = sunRasi;
          const degree = ((sunLongitude % 30) + 30) % 30;
          const nextRasi = sunRasi === 12 ? 1 : sunRasi + 1;
          if (seasonalSunSigns.includes(nextRasi)) {
            const toIngressGhatis = (30 - degree) / sunSpeed * 60;
            addGhatiBoundary(sample, toIngressGhatis);
            addGhatiBoundary(sample, toIngressGhatis + 66);
          }
          if (seasonalSunSigns.includes(sunRasi)) {
            const sinceIngressGhatis = degree / sunSpeed * 60;
            if (sinceIngressGhatis < 66) addGhatiBoundary(sample, 66 - sinceIngressGhatis);
          }
        }
      }

      for (const entry of planetIngressGhatis) {
        const planet = findGraha(sample, entry.names);
        const longitude = Number(planet?.longitude);
        const speed = Math.abs(Number(planet?.speed));
        if (!Number.isFinite(longitude) || !Number.isFinite(speed) || speed < 0.001) continue;
        const rasiNumber = Math.floor((((longitude % 360) + 360) % 360) / 30) + 1;
        const stateId = entry.names[0];
        if (lastPlanetRasiBySource.get(stateId) === rasiNumber) continue;
        lastPlanetRasiBySource.set(stateId, rasiNumber);
        const degree = ((longitude % 30) + 30) % 30;
        const retrograde = Number(planet.speed) < 0;
        const ageGhatis = (retrograde ? 30 - degree : degree) / speed * 60;
        if (ageGhatis < entry.ghatis) addGhatiBoundary(sample, entry.ghatis - ageGhatis);
        const distanceToNextIngress = retrograde ? degree : 30 - degree;
        const toIngressGhatis = distanceToNextIngress / speed * 60;
        addGhatiBoundary(sample, toIngressGhatis);
        addGhatiBoundary(sample, toIngressGhatis + entry.ghatis);
      }
    }

    // Retain the final sunrise-to-sunset sample as the closing state anchor.
    // Rule-specific boundaries may be inserted after it, but must not erase
    // the actual last sampled Panchanga/Lagna state before sunset.
    if (samples.length > 1) {
      const lastSample = samples[samples.length - 1];
      const lastSecond = Math.round(lastSample.timestampMinutes * 60);
      if (!refinedSamples.some(sample => Math.round(sample.timestampMinutes * 60) === lastSecond)) {
        refinedSamples.push(lastSample);
      }
    }

    const refinedBySecond = new Map();
    for (const sample of refinedSamples) {
      refinedBySecond.set(Math.round(sample.timestampMinutes * 60), sample);
    }
    for (const second of extraBoundarySeconds) {
      if (!refinedBySecond.has(second)) {
        refinedBySecond.set(second, await sampleAtSecond(second));
      }
    }
    refinedSamples.length = 0;
    refinedSamples.push(...[...refinedBySecond.entries()]
      .sort((a, b) => a[0] - b[0]).map(([, sample]) => sample));
    const transitionBySecond = new Map(transitions.map(item => [item.second, item]));
    for (const sample of refinedSamples) {
      const transition = transitionBySecond.get(Math.round(sample.timestampMinutes * 60));
      sample.transitionTypes = transition?.changed ?? [];
    }

    let activeYogaStartTimestamp = sunriseYogaStartTimestamp;
    for (let index = 0; index < refinedSamples.length; index++) {
      const sample = refinedSamples[index];
      const sampleTimestamp = day.timestamp + sample.timestampMinutes * 60000 - offset * 60000;
      if (index > 0 && sample.yoga?.number !== refinedSamples[index - 1].yoga?.number) {
        activeYogaStartTimestamp = sampleTimestamp;
      }
      const elapsedGhatis = Number.isFinite(activeYogaStartTimestamp)
        ? Math.max(0, (sampleTimestamp - activeYogaStartTimestamp) / 1440000) : null;
      sample.yoga = { ...(sample.yoga ?? {}), elapsedGhatis };
    }

    const windows = refinedSamples.map((sample, index) => ({
      type: 'astronomical-state-window',
      start: sample.time,
      end: index + 1 < refinedSamples.length ? refinedSamples[index + 1].time : sunset,
      boundaryPrecision: '1-second-grid-search',
      sampleIntervalMinutes: intervalMinutes,
      auspiciousness: 'not-classified',
      panchanga: sample
    }));
    const panchangaData = toCandidatePanchanga(day, noonPanchanga, noonChart);
    const lunarMonth = await calculateCalendarLunarMonthContext({
      date, sunrise, latitude: lat, longitude: lon, utcOffsetMinutes: offset, calculateSunMoon
    });
    const lunarMonthContexts = [{ from: sunrise, value: lunarMonth }];
    const nextMonthBoundary = lunarMonth?.nextNewMoonLocal;
    const boundaryTime = String(nextMonthBoundary?.time ?? '');
    if (nextMonthBoundary?.date === date && boundaryTime > sunrise && boundaryTime < sunset) {
      const afterBoundaryMonth = await calculateCalendarLunarMonthContext({
        date, sunrise: boundaryTime, latitude: lat, longitude: lon, utcOffsetMinutes: offset, calculateSunMoon
      });
      lunarMonthContexts.push({ from: boundaryTime, value: afterBoundaryMonth });
    }
    const lunarMonthInputs = lunarMonth.status === 'evaluated'
      ? { lunarMonthNumber: lunarMonth.monthNumber } : {};
    for (const window of windows) {
      const activeMonth = lunarMonthContexts.reduce((active, context) =>
        window.start >= context.from ? context.value : active, lunarMonth);
      window.panchanga.lunarMonth = activeMonth;
      if (activeMonth?.status === 'evaluated') {
        window.panchanga.lunarMonthNumber = activeMonth.monthNumber;
      } else {
        delete window.panchanga.lunarMonthNumber;
      }
    }
    return {
      panchanga: { ...panchangaData, sunrise, sunset, lunarMonth,
        ...lunarMonthInputs, daytimeSampleCount: samples.length,
        daytimeStateWindowCount: windows.length, transitionBoundaryCount: transitions.length,
        daytimeSamplingIntervalMinutes: intervalMinutes },
      timeWindows: windows,
      transitions,
      calculation: {
        engine: 'EXISTING_SWISS_EPHEMERIS_AND_TRANSIT_PANCHANGA',
        chartEngine: noonChart.engine ?? null,
        ayanamsa: noonChart.ayanamsa ?? null,
        sampling: 'sunrise-to-sunset-with-refined-discrete-boundaries',
        sampleIntervalMinutes: intervalMinutes,
        transitionPrecision: 'first-second-with-new-discrete-state',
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
async function attachCeremonyDerivedInputs({
  ceremonyType, ceremonyInputs, date, latitude, longitude, utcOffsetMinutes,
  panchanga, timeWindows, calculateTamilSolarDate
}) {
  const child = ceremonyInputs?.child ?? {};
  if (ceremonyType === 'vivaha') {
    const groom = ceremonyInputs?.groom ?? {};
    const bride = ceremonyInputs?.bride ?? {};
    const groomBirthNakshatraNumber = normalizeNakshatraNumber(groom.birthNakshatra);
    const brideBirthNakshatraNumber = normalizeNakshatraNumber(bride.birthNakshatra);
    const isFirstBornSon = groom.isFirstBornSon === true || groom.isFirstBornSon === 'yes';
    const isFirstBornDaughter = bride.isFirstBornDaughter === true || bride.isFirstBornDaughter === 'yes';
    const brideBirthRasiNumber = normalizeRasiNumber(bride.birthRasi);
    const groomBirthRasiNumber = normalizeRasiNumber(groom.birthRasi);
    const brideBirthLagnaNumber = normalizeRasiNumber(bride.birthLagna);
    const groomBirthLagnaNumber = normalizeRasiNumber(groom.birthLagna);
    const addMarriageInputs = candidatePanchanga => {
      const source = candidatePanchanga && typeof candidatePanchanga === 'object' ? candidatePanchanga : {};
      const grahas = Array.isArray(source.grahas) ? source.grahas : [];
      const planetByName = names => grahas.find(item => {
        const name = String(item?.name ?? '').trim().toLocaleLowerCase();
        return names.includes(name);
      });
      const jupiter = planetByName(['குரு', 'வியாழன்', 'jupiter', 'guru']);
      const sun = planetByName(['சூரியன்', 'சூரிய', 'sun', 'surya']);
      const moon = planetByName(['சந்திரன்', 'சந்திர', 'moon', 'chandra']);
      const longitudeRasi = value => {
        if (value === undefined || value === null || value === '') return null;
        const longitude = Number(value);
        return Number.isFinite(longitude)
          ? Math.floor((((longitude % 360) + 360) % 360) / 30) + 1 : null;
      };
      const moonRasiNumber = normalizeRasiNumber(moon?.rasi) ?? longitudeRasi(moon?.longitude);
      const jupiterRasiNumber = normalizeRasiNumber(jupiter?.rasi) ?? longitudeRasi(jupiter?.longitude);
      const sunRasiNumber = normalizeRasiNumber(sun?.rasi) ?? longitudeRasi(sun?.longitude);
      const rawLagnaLongitude = source.lagna?.longitude;
      const lagnaLongitude = rawLagnaLongitude === undefined || rawLagnaLongitude === null ||
        rawLagnaLongitude === '' ? Number.NaN : Number(rawLagnaLongitude);
      const lagnaRasiNumber = normalizeRasiNumber(source.lagna?.rasi) ??
        (Number.isFinite(lagnaLongitude)
          ? Math.floor((((lagnaLongitude % 360) + 360) % 360) / 30) + 1
          : null);
      const normalizedSunLongitude = normalizedLongitude(sun?.longitude);
      const normalizedMoonLongitude = normalizedLongitude(moon?.longitude);
      const sunNakshatraNumber = normalizedSunLongitude == null ? null
        : Math.floor(normalizedSunLongitude / (360 / 27)) + 1;
      const sunFourteenthNakshatraNumber = sunNakshatraNumber == null ? null
        : ((sunNakshatraNumber - 1 + 13) % 27) + 1;

      // Chapter 4, v.18: the Vishti halves are read from the exact 6-degree
      // Karaṇa half, not inferred from the 30-tithi name alone.
      const tithiNumber = Number(source.tithi?.number);
      const tithiHalfNumber = Number(source.tithi?.halfNumber);
      const pakshaTithiNumber = tithiNumber <= 15 ? tithiNumber : tithiNumber - 15;
      const martandaVishtiClear = !Number.isInteger(tithiNumber) || ![1,2].includes(tithiHalfNumber)
        ? null
        : tithiNumber <= 15
          ? !(([8,15].includes(pakshaTithiNumber) && tithiHalfNumber === 1) ||
              ([4,11].includes(pakshaTithiNumber) && tithiHalfNumber === 2))
          : !(([7,14].includes(pakshaTithiNumber) && tithiHalfNumber === 1) ||
              ([3,10].includes(pakshaTithiNumber) && tithiHalfNumber === 2));

      // Chapter 4, v.17: avoid the stated post-ingress interval for each
      // graha. Planet speed is degrees/day from the same Swiss chart sample.
      const ingressSpecs = [
        { names: ['சூரியன்','சூரிய','sun','surya'], ghatis: 32 },
        { names: ['சந்திரன்','சந்திர','moon','chandra'], ghatis: 2 },
        { names: ['செவ்வாய்','குஜன்','mars','kuja','mangala'], ghatis: 9 },
        { names: ['புதன்','budha','mercury'], ghatis: 2 },
        { names: ['குரு','வியாழன்','jupiter','guru','brihaspati'], ghatis: 84 },
        { names: ['சனி','சனீஸ்வரன்','saturn','shani'], ghatis: 150 },
        { names: ['சுக்கிரன்','வெள்ளி','venus','shukra'], ghatis: 6 }
      ];
      const ingressChecks = ingressSpecs.map(spec => {
        const planet = grahas.find(item => spec.names.includes(String(item?.name ?? '').trim().toLocaleLowerCase()));
        const longitude = normalizedLongitude(planet?.longitude);
        const speed = Number(planet?.speed);
        if (longitude === null || !Number.isFinite(speed) || Math.abs(speed) < 0.001) return null;
        const degreesIntoRasi = longitude % 30;
        const retrograde = speed < 0;
        const degreesSinceIngress = retrograde ? 30 - degreesIntoRasi : degreesIntoRasi;
        const elapsedGhatis = degreesSinceIngress / Math.abs(speed) * 60;
        return elapsedGhatis >= spec.ghatis;
      });
      const martandaPlanetaryIngressClear = ingressChecks.some(value => value === null)
        ? null : ingressChecks.every(Boolean);

      // Chapter 4, v.18: the 66-ghati seasonal junction is applied to the
      // six solar-sign beginnings that start the traditional six seasons.
      const seasonalSigns = [1,3,5,7,9,11];
      const sunSpeed = Number(sun?.speed);
      const sunDegreesIntoRasi = normalizedSunLongitude == null ? null : normalizedSunLongitude % 30;
      const currentSunRasi = sunRasiNumber;
      let martandaSeasonJunctionClear = null;
      if (currentSunRasi && sunDegreesIntoRasi != null && Number.isFinite(sunSpeed) && Math.abs(sunSpeed) > 0.001) {
        const elapsedSinceSolarIngress = sunDegreesIntoRasi / Math.abs(sunSpeed) * 60;
        const nextSunRasi = currentSunRasi === 12 ? 1 : currentSunRasi + 1;
        const ghatisToNextIngress = (30 - sunDegreesIntoRasi) / Math.abs(sunSpeed) * 60;
        const currentSeasonalIngressBlocked = seasonalSigns.includes(currentSunRasi) &&
          elapsedSinceSolarIngress < 66;
        const nextSeasonalIngressBlocked = seasonalSigns.includes(nextSunRasi) &&
          ghatisToNextIngress < 66;
        martandaSeasonJunctionClear = !currentSeasonalIngressBlocked && !nextSeasonalIngressBlocked;
      }

      // Chapter 4, v.18–19: use the sampled Swiss longitudes and speeds to
      // calculate the tithi, star and Rāśi junction intervals in ghaṭikās.
      let martandaGandantaClear = null;
      const moonSpeed = Math.abs(Number(moon?.speed));
      const relativeLuminarySpeed = Math.abs(Number(moon?.speed) - Number(sun?.speed));
      if (normalizedMoonLongitude != null && Number.isFinite(moonSpeed) && moonSpeed > 0.001 &&
          normalizedSunLongitude != null && Number.isFinite(relativeLuminarySpeed) && relativeLuminarySpeed > 0.001) {
        let gandanta = false;
        const starWidth = 360 / 27;
        const starNumber = Math.floor(normalizedMoonLongitude / starWidth) + 1;
        const degreeIntoStar = normalizedMoonLongitude % starWidth;
        const starElapsedGhatis = degreeIntoStar / moonSpeed * 60;
        const starToEndGhatis = (starWidth - degreeIntoStar) / moonSpeed * 60;
        if ([9,18,27].includes(starNumber) && starToEndGhatis <= 4) gandanta = true;
        if ([10,19,1].includes(starNumber) && starElapsedGhatis <= 4) gandanta = true;

        const moonDegreeInRasi = normalizedMoonLongitude % 30;
        const moonRasi = Math.floor(normalizedMoonLongitude / 30) + 1;
        const rasiToEndGhatis = (30 - moonDegreeInRasi) / moonSpeed * 60;
        const rasiElapsedGhatis = moonDegreeInRasi / moonSpeed * 60;
        if ([4,8,12].includes(moonRasi) && rasiToEndGhatis <= 1) gandanta = true;
        if ([5,9,1].includes(moonRasi) && rasiElapsedGhatis <= 1) gandanta = true;

        const elongation = ((normalizedMoonLongitude - normalizedSunLongitude) % 360 + 360) % 360;
        const tithi = Math.floor(elongation / 12) + 1;
        const tithiDegree = elongation % 12;
        const tithiToEndGhatis = (12 - tithiDegree) / relativeLuminarySpeed * 60;
        const tithiElapsedGhatis = tithiDegree / relativeLuminarySpeed * 60;
        if ([5,10,15,20,25,30].includes(tithi) && tithiToEndGhatis <= 2) gandanta = true;
        if ([6,11,16,21,26,1].includes(tithi) && tithiElapsedGhatis <= 2) gandanta = true;
        martandaGandantaClear = !gandanta;
      }

      // Chapter 4, vv.22–23: scale each star's fixed poison figure to its
      // actual duration from the Moon's instantaneous speed; v.23 exceptions
      // cancel it for a suitably placed Moon.
      let martandaNakshatraVishaClear = null;
      if (normalizedMoonLongitude != null && Number.isFinite(moonSpeed) && moonSpeed > 0.001) {
        const figures = [50,24,30,40,14,21,30,20,32,30,20,18,21,20,14,14,10,14,56,24,20,10,10,18,16,24,30];
        const starWidth = 360 / 27;
        const starNumber = Math.floor(normalizedMoonLongitude / starWidth) + 1;
        const degreeIntoStar = normalizedMoonLongitude % starWidth;
        const starDurationGhatis = starWidth / moonSpeed * 60;
        const elapsedGhatis = degreeIntoStar / moonSpeed * 60;
        const poisonStartGhatis = figures[starNumber - 1] * starDurationGhatis / 60;
        const poisonEndGhatis = poisonStartGhatis + 4 * starDurationGhatis / 60;
        const inPoisonTime = elapsedGhatis >= poisonStartGhatis && elapsedGhatis < poisonEndGhatis;

        const moonRasi = moonRasiNumber;
        const moonNavamsaRasi = navamsaRasiFromLongitude(normalizedMoonLongitude);
        const moonInBeneficSign = [2,3,6,7,9,12].includes(moonRasi) ||
          (moonRasi === 4 && Number.isInteger(tithiNumber) && tithiNumber <= 15);
        const moonInOwnNavamsa = moonNavamsaRasi === 4;
        const moonFromLagna = Number.isInteger(moonRasi) && Number.isInteger(lagnaRasiNumber)
          ? ((moonRasi - lagnaRasiNumber + 12) % 12) + 1 : null;
        const moonInKendraOrTrikona = [1,4,5,7,9,10].includes(moonFromLagna);
        const lagnaLords = [
          ['செவ்வாய்','mars','kuja'], ['சுக்கிரன்','venus','shukra'],
          ['புதன்','mercury','budha'], ['சந்திரன்','moon','chandra'],
          ['சூரியன்','sun','surya'], ['புதன்','mercury','budha'],
          ['சுக்கிரன்','venus','shukra'], ['செவ்வாய்','mars','kuja'],
          ['குரு','jupiter','guru'], ['சனி','saturn','shani'],
          ['சனி','saturn','shani'], ['குரு','jupiter','guru']
        ];
        const lagnaLordAliases = lagnaRasiNumber ? lagnaLords[lagnaRasiNumber - 1] : [];
        const lagnaLord = grahas.find(item =>
          lagnaLordAliases.includes(String(item?.name ?? '').trim().toLocaleLowerCase()));
        const lagnaLordInLagna = Boolean(lagnaLord) &&
          (normalizeRasiNumber(lagnaLord.rasi) ?? longitudeRasi(lagnaLord.longitude)) === lagnaRasiNumber;
        const vishaCancelled = moonInBeneficSign || moonInOwnNavamsa ||
          moonInKendraOrTrikona || lagnaLordInLagna;
        martandaNakshatraVishaClear = !inPoisonTime || vishaCancelled;
      }

      // Chapters 4.20–4.21: compute the daylight fractions from the actual
      // sunrise/sunset of this date, not fixed clock-time Rahu/Gulikai bands.
      const weekday = Number(panchanga?.vara?.index);
      const sunriseMinute = clockMinuteOfDay(panchanga?.sunrise);
      const sunsetMinute = clockMinuteOfDay(panchanga?.sunset);
      const timestampMinute = Number(source.timestampMinutes);
      const daylightLength = sunsetMinute - sunriseMinute;
      let martandaDayPartsClear = null;
      let martandaVivahaMuhurtaSegmentClear = null;
      if (Number.isInteger(weekday) && weekday >= 0 && weekday <= 6 &&
          Number.isFinite(timestampMinute) && Number.isFinite(sunriseMinute) &&
          Number.isFinite(sunsetMinute) && daylightLength > 0 &&
          timestampMinute >= sunriseMinute && timestampMinute < sunsetMinute) {
        const daylightFraction = (timestampMinute - sunriseMinute) / daylightLength;
        const segment8 = Math.min(8, Math.floor(daylightFraction * 8) + 1);
        const segment16 = Math.min(16, Math.floor(daylightFraction * 16) + 1);
        const segment15 = Math.min(15, Math.floor(daylightFraction * 15) + 1);
        const yamardhaByWeekday = [4,7,2,5,8,3,6];
        const sixteenPartSequence = [14,12,10,8,6,4,2];
        const kulikaPart = sixteenPartSequence[weekday];
        const kalaPart = sixteenPartSequence[(weekday - 4 + 7) % 7];
        const kantakaPart = sixteenPartSequence[(weekday - 3 + 7) % 7];
        const yamaghantaPart = sixteenPartSequence[(weekday - 5 + 7) % 7];
        martandaDayPartsClear = segment8 !== yamardhaByWeekday[weekday] &&
          segment16 !== kulikaPart && segment16 !== kalaPart &&
          segment16 !== kantakaPart && segment16 !== yamaghantaPart;
        const forbiddenDayMuhurta = [null,9,null,null,12,9,1][weekday];
        martandaVivahaMuhurtaSegmentClear = forbiddenDayMuhurta == null ||
          segment15 !== forbiddenDayMuhurta;
      }
      const transitionTypes = Array.isArray(source.transitionTypes) ? source.transitionTypes : null;
      const martandaTransitionClear = transitionTypes === null ? null
        : !transitionTypes.some(type => ['tithi','nakshatra','yoga'].includes(type));
      const candidateNakshatraNumber = Number(source.nakshatra?.number);
      const normalizedGrahaName = value => String(value ?? '').trim().toLocaleLowerCase();
      const grahaNakshatra = planet => normalizeNakshatraNumber(planet?.nakshatra) ??
        (normalizedLongitude(planet?.longitude) == null ? null
          : Math.floor(normalizedLongitude(planet.longitude) / (360 / 27)) + 1);
      const findGrahaByAliases = aliases => grahas.find(item =>
        aliases.includes(normalizedGrahaName(item?.name)));
      const maleficGrahaSpecs = [
        ['சூரியன்','சூரிய','sun','surya'],
        ['செவ்வாய்','குஜன்','mars','kuja','mangala'],
        ['சனி','சனீஸ்வரன்','saturn','shani'],
        ['ராகு','rahu','north node','ascending node'],
        ['கேது','ketu','south node','descending node']
      ];
      const maleficStars = maleficGrahaSpecs.map(aliases => {
        const planet = findGrahaByAliases(aliases);
        return planet ? grahaNakshatra(planet) : null;
      });
      // Verse 4.14: the immediately conjoined and just-departed malefic-star
      // cases are evaluated. The "about to enter" timing remains a separate
      // pending condition because the verse gives no numeric approach interval.
      let martandaMaleficNakshatraAssociationClear = null;
      if (Number.isInteger(candidateNakshatraNumber) && maleficStars.every(Number.isInteger)) {
        const justLeftStar = candidateNakshatraNumber === 27 ? 1 : candidateNakshatraNumber + 1;
        martandaMaleficNakshatraAssociationClear = !maleficStars.some(star =>
          star === candidateNakshatraNumber || star === justLeftStar);
      }

      // Verses 4.14–4.15: marriage-only seven-salākā vedha star pairs.
      // Malefics block the whole star; benefics block only the paired pāda.
      const vedhaPairs = [
        [21,5], [2,17], [16,4], [10,22],
        [27,12], [7,19], [24,15], [26,13]
      ];
      const pairedStar = vedhaPairs.find(([a,b]) =>
        a === candidateNakshatraNumber || b === candidateNakshatraNumber);
      let martandaNakshatraVedhaClear = null;
      if (Number.isInteger(candidateNakshatraNumber) && Array.isArray(grahas)) {
        if (!pairedStar) {
          martandaNakshatraVedhaClear = true;
        } else {
          const partner = pairedStar[0] === candidateNakshatraNumber ? pairedStar[1] : pairedStar[0];
          const matchingGrahas = grahas.filter(planet => grahaNakshatra(planet) === partner);
          martandaNakshatraVedhaClear = true;
          for (const planet of matchingGrahas) {
            const name = normalizedGrahaName(planet?.name);
            const isMoon = ['சந்திரன்','சந்திர','moon','chandra'].includes(name);
            const isBenefic = isMoon
              ? Number.isInteger(tithiNumber) && tithiNumber <= 15
              : ['குரு','வியாழன்','jupiter','guru','brihaspati',
                 'சுக்கிரன்','வெள்ளி','venus','shukra',
                 'புதன்','budha','mercury'].includes(name);
            const isMalefic = maleficGrahaSpecs.some(aliases => aliases.includes(name)) ||
              (isMoon && Number.isInteger(tithiNumber) && tithiNumber > 15);
            if (isMalefic) {
              martandaNakshatraVedhaClear = false;
              break;
            }
            if (!isBenefic) {
              martandaNakshatraVedhaClear = null;
              break;
            }
            const blockedPadaForPlanetPada = { 1: 4, 2: 3, 3: 2, 4: 1 };
            const planetPada = Number(planet?.pada);
            const marriagePada = Number(source.nakshatra?.pada);
            if (![1,2,3,4].includes(planetPada) || ![1,2,3,4].includes(marriagePada)) {
              martandaNakshatraVedhaClear = null;
              break;
            }
            if (blockedPadaForPlanetPada[planetPada] === marriagePada) {
              martandaNakshatraVedhaClear = false;
              break;
            }
          }
        }
      }


      const lagnaDegreesWithinRasi = Number.isFinite(lagnaLongitude)
        ? (((lagnaLongitude % 30) + 30) % 30) : null;
      const lagnaNavamsaIndex = lagnaDegreesWithinRasi == null
        ? null : Math.min(8, Math.floor(lagnaDegreesWithinRasi / (30 / 9)));
      const movableRasis = [1, 4, 7, 10];
      const fixedRasis = [2, 5, 8, 11];
      const navamsaStartRasi = !lagnaRasiNumber ? null
        : movableRasis.includes(lagnaRasiNumber) ? lagnaRasiNumber
        : fixedRasis.includes(lagnaRasiNumber) ? ((lagnaRasiNumber + 7) % 12) + 1
        : ((lagnaRasiNumber + 3) % 12) + 1;
      const lagnaNavamsaRasiNumber = navamsaStartRasi == null || lagnaNavamsaIndex == null
        ? null : ((navamsaStartRasi - 1 + lagnaNavamsaIndex) % 12) + 1;
      const isLagnaVargottama = lagnaRasiNumber != null &&
        lagnaNavamsaRasiNumber === lagnaRasiNumber;
      const isLagnaNavamsaMovable = movableRasis.includes(lagnaNavamsaRasiNumber);
      const martandaLagnaNavamsaClear = lagnaNavamsaIndex == null || !lagnaRasiNumber
        ? null
        : (lagnaNavamsaIndex !== 8 || isLagnaVargottama) &&
          !(movableRasis.includes(lagnaRasiNumber) && isLagnaNavamsaMovable && !isLagnaVargottama);
      const relativeHouse = (candidateRasi, natalRasi) =>
        Number.isInteger(candidateRasi) && Number.isInteger(natalRasi)
          ? ((candidateRasi - natalRasi + 12) % 12) + 1 : null;
      const planetIdentity = planet => {
        const name = String(planet?.name ?? '').trim().toLocaleLowerCase();
        if (['சூரியன்','சூரிய','sun','surya'].includes(name)) return 'sun';
        if (['சந்திரன்','சந்திர','moon','chandra'].includes(name)) return 'moon';
        if (['செவ்வாய்','குஜன்','mars','kuja','mangala'].includes(name)) return 'mars';
        if (['புதன்','புத','budha','mercury'].includes(name)) return 'mercury';
        if (['குரு','வியாழன்','jupiter','guru','brihaspati'].includes(name)) return 'jupiter';
        if (['சுக்கிரன்','வெள்ளி','venus','shukra'].includes(name)) return 'venus';
        if (['சனி','சனீஸ்வரன்','saturn','shani'].includes(name)) return 'saturn';
        if (['ராகு','rahu','north node','ascending node'].includes(name)) return 'rahu';
        if (['கேது','ketu','south node','descending node'].includes(name)) return 'ketu';
        return null;
      };
      const signFromLongitude = longitude => {
        const value = normalizedLongitude(longitude);
        return value == null ? null : Math.floor(value / 30) + 1;
      };
      const shadvargaFromLongitude = longitude => {
        const value = normalizedLongitude(longitude);
        if (value == null) return null;
        const rasi = Math.floor(value / 30) + 1;
        const degree = value % 30;
        const oddSign = rasi % 2 === 1;
        const hora = oddSign ? (degree < 15 ? 5 : 4) : (degree < 15 ? 4 : 5);
        const drekkana = ((rasi - 1 + Math.floor(degree / 10) * 4) % 12) + 1;
        const navamsa = navamsaRasiFromLongitude(value);
        const dwadashamsa = ((rasi - 1 + Math.min(11, Math.floor(degree / 2.5))) % 12) + 1;
        const trimshamsaBands = oddSign
          ? [[0,5,1],[5,10,11],[10,18,9],[18,25,3],[25,30,7]]
          : [[0,5,7],[5,12,3],[12,20,9],[20,25,11],[25,30,1]];
        const trimshamsa = trimshamsaBands.find(([from,to]) => degree >= from && degree < to)?.[2] ?? null;
        return { rasi, hora, drekkana, navamsa, dwadashamsa, trimshamsa };
      };
      const martandaGrahas = grahas.map(item => {
        const planetRasi = normalizeRasiNumber(item?.rasi) ?? longitudeRasi(item?.longitude);
        const shadvarga = shadvargaFromLongitude(item?.longitude);
        return {
          ...item,
          planetId: planetIdentity(item),
          ...(shadvarga ? { shadvarga } : {}),
          houseFromMarriageLagna: relativeHouse(planetRasi, lagnaRasiNumber),
          houseFromMarriageMoon: relativeHouse(planetRasi, moonRasiNumber)
        };
      });
      const isMoonFullOrWaxing = Number.isInteger(tithiNumber) ? tithiNumber <= 15 : null;
      const isMaleficPlanet = planet => {
        const id = planetIdentity(planet);
        if (id === 'sun' || id === 'mars' || id === 'saturn' || id === 'rahu' || id === 'ketu') return true;
        if (id === 'moon') return isMoonFullOrWaxing === null ? null : !isMoonFullOrWaxing;
        if (id === 'mercury') {
          const planetSign = normalizeRasiNumber(planet?.rasi) ?? longitudeRasi(planet?.longitude);
          if (!Number.isInteger(planetSign)) return null;
          const conjoinedMalefic = martandaGrahas.some(other => other !== planet &&
            (normalizeRasiNumber(other?.rasi) ?? longitudeRasi(other?.longitude)) === planetSign &&
            ['sun','mars','saturn','rahu','ketu'].includes(other.planetId));
          return conjoinedMalefic;
        }
        if (id === 'jupiter' || id === 'venus') return false;
        return null;
      };
      const isBeneficPlanet = planet => {
        const id = planetIdentity(planet);
        if (id === 'jupiter' || id === 'venus') return true;
        if (id === 'moon') return isMoonFullOrWaxing === null ? null : isMoonFullOrWaxing;
        if (id === 'mercury') {
          const malefic = isMaleficPlanet(planet);
          return malefic === null ? null : !malefic;
        }
        if (id === 'sun' || id === 'mars' || id === 'saturn' || id === 'rahu' || id === 'ketu') return false;
        return null;
      };
      const debilitatedSigns = Object.freeze({
        sun: 7, moon: 8, mars: 4, mercury: 12, jupiter: 10, venus: 6, saturn: 1
      });
      const isDebilitatedPlanet = planet => {
        const id = planetIdentity(planet);
        const debilitationSign = debilitatedSigns[id];
        const sign = normalizeRasiNumber(planet?.rasi) ?? longitudeRasi(planet?.longitude);
        return Number.isInteger(debilitationSign) && sign === debilitationSign;
      };
      const kartariForReference = houseField => {
        if (!Array.isArray(martandaGrahas) || martandaGrahas.length === 0) return null;
        const twelfth = martandaGrahas.filter(planet => Number(planet[houseField]) === 12);
        const second = martandaGrahas.filter(planet => Number(planet[houseField]) === 2);
        const leftKinds = twelfth.map(isMaleficPlanet);
        const rightKinds = second.map(isMaleficPlanet);
        if (leftKinds.some(value => value === null) || rightKinds.some(value => value === null)) return null;
        const leftMalefics = twelfth.filter(planet => isMaleficPlanet(planet) === true);
        const rightMalefics = second.filter(planet => isMaleficPlanet(planet) === true);
        if (!leftMalefics.length || !rightMalefics.length) return true;
        const jupiterInTwelfth = twelfth.some(planet => planet.planetId === 'jupiter');
        const beneficInLagna = martandaGrahas.some(planet =>
          Number(planet.houseFromMarriageLagna) === 1 && isBeneficPlanet(planet) === true);
        const moonOrBeneficInSecond = second.some(planet =>
          planet.planetId === 'moon' || isBeneficPlanet(planet) === true);
        const strongBeneficInKendraTrikona = martandaGrahas.some(planet =>
          ['jupiter','venus','mercury'].includes(planet.planetId) &&
          [1,4,5,7,9,10].includes(Number(planet[houseField])) &&
          isBeneficPlanet(planet) === true);
        const bothScissorsDebilitated = leftMalefics.every(isDebilitatedPlanet) &&
          rightMalefics.every(isDebilitatedPlanet);
        const cancelled = jupiterInTwelfth || beneficInLagna || moonOrBeneficInSecond ||
          strongBeneficInKendraTrikona || bothScissorsDebilitated;
        return cancelled;
      };
      const lagnaKartari = kartariForReference('houseFromMarriageLagna');
      const moonKartari = kartariForReference('houseFromMarriageMoon');
      const martandaKartariClear = lagnaKartari === null || moonKartari === null
        ? null : lagnaKartari && moonKartari;
      // Verse 4.32: weekday-based planetary hora, calculated on the
      // sunrise-to-sunset twelve-part day used by this adapter's windows.
      const weekdayForHora = Number(panchanga?.vara?.index);
      const sunriseForHora = clockMinuteOfDay(panchanga?.sunrise);
      const sunsetForHora = clockMinuteOfDay(panchanga?.sunset);
      const minuteForHora = Number(source.timestampMinutes);
      const dayLengthForHora = sunsetForHora - sunriseForHora;
      const weekdayLords = ['sun','moon','mars','mercury','jupiter','venus','saturn'];
      const chaldeanHoraOrder = ['saturn','jupiter','mars','sun','venus','mercury','moon'];
      const sunForHoraLongitude = martandaGrahas.find(planet => planet.planetId === 'sun');
      const sunHoraLongitude = normalizedLongitude(sunForHoraLongitude?.longitude);
      const martandaHoraLagnaLongitude = normalizedLongitude(
        Number.isFinite(lagnaLongitude) && sunHoraLongitude !== null
          ? 2 * lagnaLongitude - sunHoraLongitude : Number.NaN
      );
      const martandaHoraLagnaRasiNumber = martandaHoraLagnaLongitude === null
        ? null : Math.floor(martandaHoraLagnaLongitude / 30) + 1;
      let martandaHoraNumber = null;
      let martandaHoraPlanet = null;
      let martandaHoraClear = null;
      if (Number.isInteger(weekdayForHora) && weekdayForHora >= 0 && weekdayForHora <= 6 &&
          Number.isFinite(sunriseForHora) && Number.isFinite(sunsetForHora) &&
          Number.isFinite(minuteForHora) && dayLengthForHora > 0 &&
          minuteForHora >= sunriseForHora && minuteForHora < sunsetForHora) {
        const hourDuration = dayLengthForHora / 12;
        const hourIndex = Math.min(11, Math.floor((minuteForHora - sunriseForHora) / hourDuration));
        const dayLord = weekdayLords[weekdayForHora];
        const firstHourIndex = chaldeanHoraOrder.indexOf(dayLord);
        const horaLord = chaldeanHoraOrder[(firstHourIndex + hourIndex) % chaldeanHoraOrder.length];
        const horaGraha = martandaGrahas.find(planet => planet.planetId === horaLord);
        const dayLordIsMalefic = ['sun','mars','saturn'].includes(dayLord);
        const horaIsMalefic = horaGraha ? isMaleficPlanet(horaGraha) : null;
        martandaHoraNumber = hourIndex + 1;
        martandaHoraPlanet = horaLord;
        martandaHoraClear = !dayLordIsMalefic ? true
          : horaIsMalefic === null ? null : !horaIsMalefic;
      }
      const grahaAspectStrengths = planet => {
        const strengths = { 3: 0.25, 4: 0.5, 5: 0.75, 7: 1, 8: 0.5, 9: 0.75, 10: 0.25 };
        if (planet.planetId === 'mars') { strengths[4] = 1; strengths[8] = 1; }
        if (planet.planetId === 'jupiter') { strengths[5] = 1; strengths[9] = 1; }
        if (planet.planetId === 'saturn') { strengths[3] = 1; strengths[10] = 1; }
        return Object.entries(strengths).map(([offset, strength]) => ({
          offset: Number(offset), strength
        }));
      };
      const aspectOnReference = (planet, houseField) => {
        const house = Number(planet[houseField]);
        if (!Number.isInteger(house) || house < 1 || house > 12) return null;
        const aspects = grahaAspectStrengths(planet).map(({offset,strength}) => ({
          house: ((house + offset - 2) % 12) + 1, strength
        }));
        return aspects.find(item => item.house === 1)?.strength ?? 0;
      };
      const martandaGrahasWithAspects = martandaGrahas.map(planet => {
        const lagnaAspectStrength = aspectOnReference(planet, 'houseFromMarriageLagna');
        const moonAspectStrength = aspectOnReference(planet, 'houseFromMarriageMoon');
        const aspectHouses = grahaAspectStrengths(planet);
        const lagnaHouse = Number(planet.houseFromMarriageLagna);
        const moonHouse = Number(planet.houseFromMarriageMoon);
        const housesFromLagna = Number.isInteger(lagnaHouse)
          ? aspectHouses.map(({offset,strength}) => ({
            house: ((lagnaHouse + offset - 2) % 12) + 1, strength
          })) : [];
        const housesFromMoon = Number.isInteger(moonHouse)
          ? aspectHouses.map(({offset,strength}) => ({
            house: ((moonHouse + offset - 2) % 12) + 1, strength
          })) : [];
        return {
          ...planet,
          aspectsMarriageLagna: lagnaAspectStrength >= 1,
          aspectsMarriageMoon: moonAspectStrength >= 1,
          aspectStrengthToMarriageLagna: lagnaAspectStrength,
          aspectStrengthToMarriageMoon: moonAspectStrength,
          aspectHousesFromMarriageLagna: housesFromLagna,
          aspectHousesFromMarriageMoon: housesFromMoon
        };
      });
      const signLords = ['mars','venus','mercury','moon','sun','mercury',
        'venus','mars','jupiter','saturn','saturn','jupiter'];
      const lordOfSign = sign => Number.isInteger(sign) && sign >= 1 && sign <= 12
        ? signLords[sign - 1] : null;
      const byGraha = id => martandaGrahasWithAspects.find(planet => planet.planetId === id);
      const allClassicalGrahasPresent = ['sun','moon','mars','mercury','jupiter','venus','saturn','rahu','ketu']
        .every(id => Boolean(byGraha(id)));
      const lagnaVargas = shadvargaFromLongitude(lagnaLongitude);
      const seventhSign = sign => Number.isInteger(sign) ? ((sign + 5 - 1) % 12) + 1 : null;
      const navamsaHouseOfGraha = planet =>
        lagnaVargas && Number.isInteger(planet?.shadvarga?.navamsa)
          ? relativeHouse(planet.shadvarga.navamsa, lagnaVargas.navamsa) : null;
      const signSupportByLords = (targetSign, division, candidateLords) => {
        const ascendantSign = division === 'rasi' ? lagnaRasiNumber : lagnaVargas?.navamsa;
        const targetHouse = relativeHouse(targetSign, ascendantSign);
        if (!Number.isInteger(targetHouse) || !candidateLords.length ||
            candidateLords.some(id => !id)) return null;
        let hasUnknown = false;
        for (const lordId of [...new Set(candidateLords)]) {
          const planet = martandaGrahasWithAspects.find(item => item.planetId === lordId);
          if (!planet) { hasUnknown = true; continue; }
          const planetHouse = division === 'rasi'
            ? Number(planet.houseFromMarriageLagna) : navamsaHouseOfGraha(planet);
          if (!Number.isInteger(planetHouse) || planetHouse < 1 || planetHouse > 12) {
            hasUnknown = true;
            continue;
          }
          if (planetHouse === targetHouse) return true;
          const offset = ((targetHouse - planetHouse + 12) % 12) + 1;
          const aspect = grahaAspectStrengths(planet)
            .find(item => item.offset === offset)?.strength ?? 0;
          if (aspect > 0) return true;
        }
        return hasUnknown ? null : false;
      };
      const lagnaSignLord = lordOfSign(lagnaRasiNumber);
      const lagnaNavamsaSignLord = lordOfSign(lagnaVargas?.navamsa);
      const femaleSeventhRasi = seventhSign(lagnaRasiNumber);
      const femaleSeventhNavamsa = seventhSign(lagnaVargas?.navamsa);
      const femaleSeventhRasiLord = lordOfSign(femaleSeventhRasi);
      const femaleSeventhNavamsaLord = lordOfSign(femaleSeventhNavamsa);
      const maleLagnaSignSupported = signSupportByLords(
        lagnaRasiNumber, 'rasi', [lagnaSignLord, lagnaNavamsaSignLord]);
      const maleNavamsaSignSupported = signSupportByLords(
        lagnaVargas?.navamsa, 'navamsa', [lagnaNavamsaSignLord, lagnaSignLord]);
      const femaleSeventhRasiSupported = signSupportByLords(
        femaleSeventhRasi, 'rasi', [femaleSeventhRasiLord, femaleSeventhNavamsaLord]);
      const femaleSeventhNavamsaSupported = signSupportByLords(
        femaleSeventhNavamsa, 'navamsa', [femaleSeventhNavamsaLord, femaleSeventhRasiLord]);
      const supportPairClear = (first, second) =>
        first === false || second === false ? false
          : first === true && second === true ? true : null;
      const martandaGroomLagnaNavamsaLordsClear = supportPairClear(
        maleLagnaSignSupported, maleNavamsaSignSupported);
      const martandaBrideSeventhLagnaNavamsaLordsClear = supportPairClear(
        femaleSeventhRasiSupported, femaleSeventhNavamsaSupported);
      const martandaLagnaNavamsaLordsClear =
        martandaGroomLagnaNavamsaLordsClear === false ||
        martandaBrideSeventhLagnaNavamsaLordsClear === false ? false
        : martandaGroomLagnaNavamsaLordsClear === true &&
          martandaBrideSeventhLagnaNavamsaLordsClear === true ? true : null;
      const naturalFriends = Object.freeze({
        sun: ['jupiter','mars','moon'],
        moon: ['sun','mercury'],
        mars: ['sun','moon','jupiter'],
        mercury: ['sun','venus'],
        jupiter: ['sun','mars','moon'],
        venus: ['saturn','mercury'],
        saturn: ['venus','mercury']
      });
      const lagnaLordId = lordOfSign(lagnaRasiNumber);
      const lagnaVargaEntries = lagnaVargas ? [
        ['rasi', lagnaVargas.rasi], ['hora', lagnaVargas.hora],
        ['drekkana', lagnaVargas.drekkana], ['navamsa', lagnaVargas.navamsa],
        ['dwadashamsa', lagnaVargas.dwadashamsa], ['trimshamsa', lagnaVargas.trimshamsa]
      ] : [];
      const goodVargaStatus = vargaLordId => {
        if (!vargaLordId || !lagnaLordId) return null;
        const vargaLord = byGraha(vargaLordId);
        if (!vargaLord) return null;
        if (vargaLordId === lagnaLordId) return true;
        const benefic = isBeneficPlanet(vargaLord);
        if (benefic === true) return true;
        if (benefic === null) return null;
        return naturalFriends[lagnaLordId]?.includes(vargaLordId) ?? false;
      };
      const lagnaVargaAssessment = lagnaVargaEntries.map(([varga, sign]) => {
        const lord = lordOfSign(sign);
        return { varga, sign, lord, good: goodVargaStatus(lord) };
      });
      const allLagnaVargasKnown = lagnaVargaAssessment.length === 6 &&
        lagnaVargaAssessment.every(item => typeof item.good === 'boolean');
      const martandaLagnaGoodVargaCount = allLagnaVargasKnown
        ? lagnaVargaAssessment.filter(item => item.good).length : null;
      const martandaLagnaShadvargaClear = martandaLagnaGoodVargaCount === null
        ? null : martandaLagnaGoodVargaCount >= 4;
      const vargaLords = lagnaVargas
        ? [lordOfSign(lagnaVargas.rasi), lordOfSign(lagnaVargas.navamsa),
           lordOfSign(lagnaVargas.drekkana)] : [];
      const vargaLordInSixthOrEighth = vargaLords.some(id =>
        Number.isInteger(byGraha(id)?.houseFromMarriageLagna) &&
        [6,8].includes(Number(byGraha(id).houseFromMarriageLagna)));
      // Verse 4.29: add the tithi count to the Lagna sign number and divide
      // by nine. The adverse remainders apply when the Lagna is weak; strong
      // four-or-more good Shadvargas are treated as the v.26 cancellation.
      const pataSum = Number.isInteger(lagnaRasiNumber) && Number.isInteger(tithiNumber)
        ? lagnaRasiNumber + tithiNumber : null;
      const martandaPataRemainder = pataSum === null ? null
        : (pataSum % 9 || 9);
      const weekdayForPata = Number(panchanga?.vara?.index);
      const sunriseForPata = clockMinuteOfDay(panchanga?.sunrise);
      const sunsetForPata = clockMinuteOfDay(panchanga?.sunset);
      const timeForPata = Number(source.timestampMinutes);
      const isDayForPata = Number.isFinite(sunriseForPata) && Number.isFinite(sunsetForPata) &&
        Number.isFinite(timeForPata) && timeForPata >= sunriseForPata && timeForPata < sunsetForPata;
      const pataBadContext = martandaPataRemainder === 1 ||
        (martandaPataRemainder === 8 && weekdayForPata === 0) ||
        (martandaPataRemainder === 2 && (weekdayForPata === 2 || isDayForPata)) ||
        (martandaPataRemainder === 4 && (isDayForPata || weekdayForPata === 6 || weekdayForPata === 1)) ||
        (martandaPataRemainder === 6 && [4,2].includes(weekdayForPata));
      // A strong Lagna cancels Pāta under v.26. When the Lagna is not
      // strong and the remainder is adverse, Sun/Moon strength could still
      // cancel it; those full strengths are not yet evaluated, so keep null.
      const martandaPataClear = martandaLagnaShadvargaClear === true
        ? true
        : martandaLagnaShadvargaClear === false && martandaPataRemainder !== null &&
          !pataBadContext ? true : null;
      const marsInEighth = martandaGrahasWithAspects.some(planet =>
        planet.planetId === 'mars' && Number(planet.houseFromMarriageLagna) === 8);
      const beneficInEighth = martandaGrahasWithAspects.some(planet =>
        Number(planet.houseFromMarriageLagna) === 8 && isBeneficPlanet(planet) === true);
      const marsAndBeneficsInEighth = marsInEighth && beneficInEighth;
      const moonInLagnaWithMalefic = martandaGrahasWithAspects.some(planet =>
        planet.planetId === 'moon' && Number(planet.houseFromMarriageLagna) === 1) &&
        martandaGrahasWithAspects.some(planet =>
          Number(planet.houseFromMarriageLagna) === 1 && isMaleficPlanet(planet) === true);
      const moonAndVenusInSixth = martandaGrahasWithAspects.some(planet =>
        planet.planetId === 'moon' && Number(planet.houseFromMarriageLagna) === 6) &&
        martandaGrahasWithAspects.some(planet =>
          planet.planetId === 'venus' && Number(planet.houseFromMarriageLagna) === 6);
      const v24PlacementFlags = {
        moonWithMaleficsInLagna: moonInLagnaWithMalefic,
        moonAndVenusInSixth: moonAndVenusInSixth,
        anyPlanetInSeventh: martandaGrahasWithAspects.some(planet =>
          Number(planet.houseFromMarriageLagna) === 7),
        mercuryInTenth: martandaGrahasWithAspects.some(planet =>
          planet.planetId === 'mercury' && Number(planet.houseFromMarriageLagna) === 10),
        moonInTwelfth: martandaGrahasWithAspects.some(planet =>
          planet.planetId === 'moon' && Number(planet.houseFromMarriageLagna) === 12),
        rahuInFourth: martandaGrahasWithAspects.some(planet =>
          planet.planetId === 'rahu' && Number(planet.houseFromMarriageLagna) === 4),
        marsAndBeneficsInEighth,
        venusInThird: martandaGrahasWithAspects.some(planet =>
          planet.planetId === 'venus' && Number(planet.houseFromMarriageLagna) === 3),
        rasiNavamsaDrekkanaLordInSixthOrEighth: vargaLordInSixthOrEighth
      };
      const v24InputsComplete = allClassicalGrahasPresent && lagnaVargas &&
        martandaGrahasWithAspects.every(planet =>
          Number.isInteger(planet.houseFromMarriageLagna) &&
          Number.isInteger(planet.houseFromMarriageMoon));
      const v24HasPossibleFault = Object.values(v24PlacementFlags).some(value => value === true);
      // Verse 4.33: the 7th from wedding Lagna or Moon is adverse. Clear
      // only when the text's explicit Sun or benefic-Moon-aspect exception holds.
      const v33SeventhHouseGrahas = martandaGrahasWithAspects.filter(planet =>
        Number(planet.houseFromMarriageLagna) === 7 ||
        Number(planet.houseFromMarriageMoon) === 7);
      const v33SeventhHouseKindsKnown = v33SeventhHouseGrahas.every(planet =>
        isBeneficPlanet(planet) !== null || isMaleficPlanet(planet) !== null);
      const v33SunCancellation = martandaGrahasWithAspects.some(planet =>
        planet.planetId === 'sun' && [3,6,11].includes(Number(planet.houseFromMarriageLagna)));
      const v33BeneficAspectCancellation = martandaGrahasWithAspects.some(planet =>
        [1,4,5,9,10].includes(Number(planet.houseFromMarriageLagna)) &&
        isBeneficPlanet(planet) === true &&
        Number(planet.aspectStrengthToMarriageMoon) > 0);
      const v33InputsComplete = v24InputsComplete &&
        v33SeventhHouseKindsKnown &&
        martandaGrahasWithAspects.every(planet =>
          Number.isFinite(Number(planet.aspectStrengthToMarriageMoon)));
      const martandaV33SeventhAfflictionClear = !v33InputsComplete ? null
        : v33SeventhHouseGrahas.length === 0 ||
          v33SunCancellation || v33BeneficAspectCancellation;
      const martandaV33SeventhHouseDetails = v33SeventhHouseGrahas.map(planet => ({
        planet: planet.planetId,
        houseFromLagna: planet.houseFromMarriageLagna,
        houseFromMoon: planet.houseFromMarriageMoon,
        benefic: isBeneficPlanet(planet),
        malefic: isMaleficPlanet(planet)
      }));
      // Verses 4.25–4.26 give several sign, division, aspect and strength
      // cancellations. Until those are all graded, a chart with any raw
      // v.24 fault is deliberately left unclassified rather than rejected.
      const martandaLagnaGrahaVargaClear = !v24InputsComplete || v24HasPossibleFault
        ? null : true;
      const goodPlanetForWeddingLagna = planet => {
        const house = Number(planet.houseFromMarriageLagna);
        const id = planet.planetId;
        if (!Number.isInteger(house) || house < 1 || house > 12 || !id) return null;
        if (house === 7 || (id === 'venus' && house === 3) ||
            (id === 'mercury' && house === 10) ||
            (id === 'moon' && house === 12) ||
            (id === 'rahu' && house === 4)) return false;
        if (house === 1 && id === 'moon' && moonInLagnaWithMalefic) return false;
        if (house === 6 && moonAndVenusInSixth && ['moon','venus'].includes(id)) return false;
        if (house === 8 && marsAndBeneficsInEighth &&
            (id === 'mars' || isBeneficPlanet(planet) === true)) return false;
        if (house === 11) return true;
        const malefic = isMaleficPlanet(planet);
        if (malefic === null) return null;
        if (malefic && [3,6,8].includes(house)) return true;
        if (id === 'moon' && [2,3,4].includes(house)) return true;
        return isBeneficPlanet(planet);
      };
      const lagnaGoodPlanetAssessments = martandaGrahasWithAspects.map(planet => ({
        planet: planet.planetId,
        house: planet.houseFromMarriageLagna,
        good: goodPlanetForWeddingLagna(planet)
      }));
      const allLagnaGoodPlanetInputsKnown = allClassicalGrahasPresent &&
        lagnaGoodPlanetAssessments.length === 9 &&
        lagnaGoodPlanetAssessments.every(item => typeof item.good === 'boolean');
      const martandaLagnaGoodPlanetCount = allLagnaGoodPlanetInputsKnown
        ? lagnaGoodPlanetAssessments.filter(item => item.good).length : null;
      const martandaLagnaFiveGoodPlanetsClear = martandaLagnaGoodPlanetCount === null ||
        v24HasPossibleFault ? null : martandaLagnaGoodPlanetCount >= 5;
      const jupiterFromJanmaRasiHouse = brideBirthRasiNumber && jupiterRasiNumber
        ? ((jupiterRasiNumber - brideBirthRasiNumber + 12) % 12) + 1
        : null;
      const sunFromJanmaRasiHouse = groomBirthRasiNumber && sunRasiNumber
        ? ((sunRasiNumber - groomBirthRasiNumber + 12) % 12) + 1
        : null;
      const brideLagnaFromJanmaRasiHouse = relativeHouse(lagnaRasiNumber, brideBirthRasiNumber);
      const brideLagnaFromJanmaLagnaHouse = relativeHouse(lagnaRasiNumber, brideBirthLagnaNumber);
      const groomLagnaFromJanmaRasiHouse = relativeHouse(lagnaRasiNumber, groomBirthRasiNumber);
      const groomLagnaFromJanmaLagnaHouse = relativeHouse(lagnaRasiNumber, groomBirthLagnaNumber);
      const jupiterBalaStatus = jupiterFromJanmaRasiHouse == null ? null
        : [2, 5, 7, 9, 11].includes(jupiterFromJanmaRasiHouse) ? 'shubha'
        : [3, 6, 10].includes(jupiterFromJanmaRasiHouse) ? 'remedy-required'
        : [4, 8, 12].includes(jupiterFromJanmaRasiHouse) && [4, 9, 12].includes(jupiterRasiNumber) ? 'exception-good'
        : [4, 8, 12].includes(jupiterFromJanmaRasiHouse) ? 'nindita'
        : 'unclassified';
      const sunBalaStatus = sunFromJanmaRasiHouse == null ? null
        : [3, 6, 10, 11].includes(sunFromJanmaRasiHouse) ? 'shubha'
        : 'graha-yajna-required';
      return {
        ...source,
        ...(sunRasiNumber ? { sunRasiNumber } : {}),
        ...(sunFourteenthNakshatraNumber ? { sunFourteenthNakshatraNumber } : {}),
        martandaVishtiClear,
        martandaTransitionClear,
        martandaMaleficNakshatraAssociationClear,
        martandaNakshatraVedhaClear,
        martandaPlanetaryIngressClear,
        martandaSeasonJunctionClear,
        martandaGandantaClear,
        martandaDayPartsClear,
        martandaVivahaMuhurtaSegmentClear,
        martandaNakshatraVishaClear,
        ...(lagnaRasiNumber ? { lagnaRasiNumber } : {}),
        ...(moonRasiNumber ? { moonRasiNumber } : {}),
        ...(lagnaNavamsaRasiNumber ? { lagnaNavamsaRasiNumber } : {}),
        martandaLagnaNavamsaIndex: lagnaNavamsaIndex,
        martandaLagnaNavamsaClear,
        martandaGrahas: martandaGrahasWithAspects,
        martandaLagnaShadvarga: lagnaVargas,
        martandaKartariClear,
        martandaHoraLagnaLongitude,
        martandaHoraLagnaRasiNumber,
        martandaHoraNumber,
        martandaHoraPlanet,
        martandaHoraClear,
        martandaLagnaGrahaVargaClear,
        martandaLagnaGoodPlanetAssessments: lagnaGoodPlanetAssessments,
        martandaLagnaGoodPlanetCount,
        martandaLagnaFiveGoodPlanetsClear,
        martandaLagnaVargaAssessment: lagnaVargaAssessment,
        martandaGroomLagnaNavamsaLordsClear,
        martandaBrideSeventhLagnaNavamsaLordsClear,
        martandaLagnaNavamsaLordsClear,
        martandaLagnaGoodVargaCount,
        martandaLagnaShadvargaClear,
        martandaPataRemainder,
        martandaPataClear,
        martandaV24PlacementFlags: null,
        martandaV33SeventhAfflictionClear,
        martandaV33SeventhHouseDetails,
        groom: {
          isFirstBornSon,
          birthNakshatraNumber: groomBirthNakshatraNumber,
          birthRasiNumber: groomBirthRasiNumber,
          birthLagnaNumber: groomBirthLagnaNumber,
          marriageLagnaFromJanmaRasiHouse: groomLagnaFromJanmaRasiHouse,
          marriageLagnaFromJanmaLagnaHouse: groomLagnaFromJanmaLagnaHouse,
          sunFromJanmaRasiHouse,
          dharmasindhuSunBalaStatus: sunBalaStatus,
          dharmasindhuSunBalaEvaluated: sunBalaStatus != null
        },
        bride: {
          isFirstBornDaughter,
          birthNakshatraNumber: brideBirthNakshatraNumber,
          birthRasiNumber: brideBirthRasiNumber,
          birthLagnaNumber: brideBirthLagnaNumber,
          marriageLagnaFromJanmaRasiHouse: brideLagnaFromJanmaRasiHouse,
          marriageLagnaFromJanmaLagnaHouse: brideLagnaFromJanmaLagnaHouse,
          jupiterFromJanmaRasiHouse,
          dharmasindhuJupiterBalaStatus: jupiterBalaStatus,
          dharmasindhuJupiterBalaEvaluated: jupiterBalaStatus != null
        }
      };
    };
    const enrichedPanchanga = addMarriageInputs(panchanga);
    const enrichedWindows = Array.isArray(timeWindows) ? timeWindows.map(window => ({
      ...window,
      panchanga: addMarriageInputs(window?.panchanga)
    })) : timeWindows;
    return {
      panchanga: enrichedPanchanga,
      timeWindows: enrichedWindows,
      ceremonyCalculations: {
        kalaprakashikaGroomBirthNakshatraNumber: groomBirthNakshatraNumber,
        muhurtaChintamaniBrideBirthNakshatraNumber: brideBirthNakshatraNumber,
        kalaprakashikaBrideJupiterFromJanmaRasiHouse: enrichedPanchanga?.bride?.jupiterFromJanmaRasiHouse ?? null,
        dharmasindhuBrideJupiterBalaStatus: enrichedPanchanga?.bride?.dharmasindhuJupiterBalaStatus ?? null,
        dharmasindhuGroomSunBalaStatus: enrichedPanchanga?.groom?.dharmasindhuSunBalaStatus ?? null,
        martandaBrideBirthLagnaNumber: brideBirthLagnaNumber,
        martandaGroomBirthLagnaNumber: groomBirthLagnaNumber,
        martandaBrideMarriageLagnaFromJanmaRasiHouse: enrichedPanchanga?.bride?.marriageLagnaFromJanmaRasiHouse ?? null,
        martandaBrideMarriageLagnaFromJanmaLagnaHouse: enrichedPanchanga?.bride?.marriageLagnaFromJanmaLagnaHouse ?? null,
        martandaGroomMarriageLagnaFromJanmaRasiHouse: enrichedPanchanga?.groom?.marriageLagnaFromJanmaRasiHouse ?? null,
        martandaGroomMarriageLagnaFromJanmaLagnaHouse: enrichedPanchanga?.groom?.marriageLagnaFromJanmaLagnaHouse ?? null,
        martandaLagnaNavamsaIndex: enrichedPanchanga?.martandaLagnaNavamsaIndex ?? null,
        martandaLagnaNavamsaRasiNumber: enrichedPanchanga?.lagnaNavamsaRasiNumber ?? null,
        martandaLagnaNavamsaClear: enrichedPanchanga?.martandaLagnaNavamsaClear ?? null,
        martandaMoonRasiNumber: enrichedPanchanga?.moonRasiNumber ?? null,
        martandaGrahaHousePositions: enrichedPanchanga?.martandaGrahas ?? [],
        martandaLagnaShadvarga: enrichedPanchanga?.martandaLagnaShadvarga ?? null,
        martandaKartariClear: enrichedPanchanga?.martandaKartariClear ?? null,
        martandaHoraLagnaLongitude: enrichedPanchanga?.martandaHoraLagnaLongitude ?? null,
        martandaHoraLagnaRasiNumber: enrichedPanchanga?.martandaHoraLagnaRasiNumber ?? null,
        martandaHoraNumber: enrichedPanchanga?.martandaHoraNumber ?? null,
        martandaHoraPlanet: enrichedPanchanga?.martandaHoraPlanet ?? null,
        martandaHoraClear: enrichedPanchanga?.martandaHoraClear ?? null,
        martandaLagnaGrahaVargaClear: enrichedPanchanga?.martandaLagnaGrahaVargaClear ?? null,
        martandaLagnaGoodPlanetAssessments: enrichedPanchanga?.martandaLagnaGoodPlanetAssessments ?? [],
        martandaLagnaGoodPlanetCount: enrichedPanchanga?.martandaLagnaGoodPlanetCount ?? null,
        martandaLagnaFiveGoodPlanetsClear: enrichedPanchanga?.martandaLagnaFiveGoodPlanetsClear ?? null,
        martandaLagnaVargaAssessment: enrichedPanchanga?.martandaLagnaVargaAssessment ?? [],
        martandaGroomLagnaNavamsaLordsClear: enrichedPanchanga?.martandaGroomLagnaNavamsaLordsClear ?? null,
        martandaBrideSeventhLagnaNavamsaLordsClear: enrichedPanchanga?.martandaBrideSeventhLagnaNavamsaLordsClear ?? null,
        martandaLagnaNavamsaLordsClear: enrichedPanchanga?.martandaLagnaNavamsaLordsClear ?? null,
        martandaLagnaGoodVargaCount: enrichedPanchanga?.martandaLagnaGoodVargaCount ?? null,
        martandaLagnaShadvargaClear: enrichedPanchanga?.martandaLagnaShadvargaClear ?? null,
        martandaPataRemainder: enrichedPanchanga?.martandaPataRemainder ?? null,
        martandaPataClear: enrichedPanchanga?.martandaPataClear ?? null,
        martandaV24PlacementFlags: enrichedPanchanga?.martandaV24PlacementFlags ?? null,
        martandaV33SeventhAfflictionClear: enrichedPanchanga?.martandaV33SeventhAfflictionClear ?? null,
        martandaV33SeventhHouseDetails: enrichedPanchanga?.martandaV33SeventhHouseDetails ?? []
      }
    };
  }
  if (ceremonyType === 'chudakarana') {
    const birthNakshatraNumber = normalizeNakshatraNumber(child.birthNakshatra);
    return {
      panchanga: {
        ...(panchanga && typeof panchanga === 'object' ? panchanga : {}),
        child: { birthNakshatraNumber }
      },
      timeWindows,
      ceremonyCalculations: { dharmasindhuBirthNakshatraNumber: birthNakshatraNumber }
    };
  }
  if (ceremonyType === 'namakarana') {
    let dayOfLife = null;
    try {
      const birth = validDate(child.birthDate), event = validDate(date);
      if (birth.timestamp <= event.timestamp) {
        dayOfLife = Math.floor((event.timestamp - birth.timestamp) / 86400000) + 1;
      }
    } catch { /* Missing/invalid birth date remains an unresolved rule input. */ }
    return {
      panchanga: { ...(panchanga && typeof panchanga === 'object' ? panchanga : {}), dayOfLife },
      timeWindows,
      ceremonyCalculations: { namakaranaDayOfLife: dayOfLife }
    };
  }
  if (ceremonyType === 'upanayana') {
    const branch = ceremonyInputs?.tradition?.upanayanaMonthBranch;
    const allowed = ['chaitra-vaishakha', 'jyeshtha-ashadha', 'aswayuja-krittika'];
    const upanayanaMonthBranch = allowed.includes(branch) ? branch : null;
    const addUpanayanaInputs = value => ({
      ...(value && typeof value === 'object' ? value : {}),
      upanayanaMonthBranch
    });
    return {
      panchanga: addUpanayanaInputs(panchanga),
      timeWindows: Array.isArray(timeWindows) ? timeWindows.map(window => ({
        ...window, panchanga: addUpanayanaInputs(window?.panchanga)
      })) : timeWindows,
      ceremonyCalculations: { upanayanaMonthBranch }
    };
  }
  if (ceremonyType === 'upakarma') {
    const tradition = ceremonyInputs?.tradition ?? {};
    const upakarmaVeda = ['yajur', 'rig', 'sama'].includes(tradition.upakarmaVeda)
      ? tradition.upakarmaVeda : null;
    const upakarmaRegion = ['south-of-narmada', 'north-of-narmada'].includes(tradition.upakarmaRegion)
      ? tradition.upakarmaRegion : null;
    const addUpakarmaInputs = value => ({
      ...(value && typeof value === 'object' ? value : {}),
      upakarmaVeda, upakarmaRegion
    });
    return {
      panchanga: addUpakarmaInputs(panchanga),
      timeWindows: Array.isArray(timeWindows) ? timeWindows.map(window => ({
        ...window, panchanga: addUpakarmaInputs(window?.panchanga)
      })) : timeWindows,
      ceremonyCalculations: { upakarmaVeda, upakarmaRegion }
    };
  }
  if (ceremonyType !== 'annaprasana') {
    return { panchanga, timeWindows, ceremonyCalculations: null };
  }
  const solarMonth = await calculateAnnaprashanaSolarMonthNumber({
    birthDate: child.birthDate,
    birthTime: child.birthTime,
    birthLatitude: child.birthLatitude,
    birthLongitude: child.birthLongitude,
    birthUtcOffsetMinutes: child.birthUtcOffsetMinutes,
    eventDate: date,
    eventLatitude: latitude,
    eventLongitude: longitude,
    eventUtcOffsetMinutes: utcOffsetMinutes,
    eventTamilSolar: panchanga?.tamilSolar,
    calculateTamilSolarDate
  });
  const monthRule = evaluateAnnaprashanaMonthRule({
    monthNumberFromBirth: solarMonth.monthNumberFromBirth,
    monthParityConvention: ceremonyInputs?.tradition?.monthParityConvention
  });
  return {
    panchanga: {
      ...(panchanga && typeof panchanga === 'object' ? panchanga : {}),
      monthNumberFromBirth: solarMonth.monthNumberFromBirth,
      annaprashanaMonthEligible: monthRule.eligible
    },
    timeWindows,
    ceremonyCalculations: {
      annaprashanaSolarMonth: solarMonth,
      annaprashanaMonthRule: monthRule
    }
  };
}

/**
 * Calculate a reference instant (e.g. death time/place) with the same existing
 * Swiss Ephemeris used by the daylight candidate adapter. This is deliberately
 * a point-in-time reference calculation, not a second ephemeris or Panchanga
 * implementation.
 */
export async function calculateMuhurthamReferenceMoment({
  date, time, latitude, longitude, utcOffsetMinutes = 330,
  timezone = 'Asia/Kolkata', language = 'ta'
} = {}) {
  validDate(date);
  if (clockMinuteOfDay(time) === null) {
    throw new RangeError('Reference time must use HH:MM[:SS].');
  }
  const lat = Number(latitude), lon = Number(longitude), offset = Number(utcOffsetMinutes);
  if (![lat, lon, offset].every(Number.isFinite) || Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 || Math.abs(offset) > 900 || !timezone) {
    throw new RangeError('A valid reference location, time zone and UTC offset are required.');
  }
  const { calculateSwiss } = await import('../offline/swiss_vedic.browser.mjs');
  if (typeof calculateSwiss !== 'function') {
    throw new TypeError('Existing Swiss Ephemeris calculation export is unavailable.');
  }
  const chart = await calculateSwiss({
    date, time, lat, lon, utcOffsetMinutes: offset, timezone, language
  });
  if (!chart || !Array.isArray(chart.planets)) {
    throw new Error('Swiss Ephemeris returned no reference chart.');
  }
  const sun = chart.planets.find(planet => planet.name === 'சூரியன்');
  const moon = chart.planets.find(planet => planet.name === 'சந்திரன்');
  const sunLongitude = normalizedLongitude(sun?.longitude);
  const moonLongitude = normalizedLongitude(moon?.longitude);
  if (sunLongitude === null || moonLongitude === null) {
    throw new Error('Sun/Moon longitudes are missing for the reference moment.');
  }
  const elongation = (moonLongitude - sunLongitude + 360) % 360;
  const yogaSum = (moonLongitude + sunLongitude) % 360;
  const tithiNumber = Math.floor(elongation / 12) + 1;
  const starWidth = 360 / 27;
  const nakshatraNumber = Math.floor(moonLongitude / starWidth) + 1;
  const computedPada = Math.min(4, Math.floor((moonLongitude % starWidth) / (starWidth / 4)) + 1);
  return {
    date, time, latitude: lat, longitude: lon, utcOffsetMinutes: offset,
    timezone,
    tithi: {
      number: tithiNumber,
      half: tithiNumber <= 15 ? 'சுக்ல பக்ஷம்' : 'கிருஷ்ண பக்ஷம்',
      halfNumber: Math.floor((elongation % 12) / 6) + 1
    },
    nakshatra: {
      number: nakshatraNumber,
      name: NAKSHATRA_NAMES_TA[nakshatraNumber - 1],
      pada: moon?.pada != null && Number.isInteger(Number(moon.pada)) ? Number(moon.pada) : computedPada
    },
    yoga: { number: Math.floor(yogaSum / (360 / 27)) + 1 },
    karana: { number: Math.floor(elongation / 6) + 1 },
    lagna: chart.lagna ? {
      rasi: chart.lagna.rasi ?? null,
      longitude: chart.lagna.longitude ?? null
    } : null,
    sourceEngine: chart.engine ?? null,
    ayanamsa: chart.ayanamsa ?? null
  };
}

async function calculateDeathReference(ceremonyInputs, language) {
  const death = ceremonyInputs?.death;
  const place = death?.place;
  if (!death?.date || !death?.time || !place ||
      !Number.isFinite(Number(place.latitude)) ||
      !Number.isFinite(Number(place.longitude)) ||
      !place.timezone) return null;
  const utcOffsetMinutes = Number(place.utcOffsetMinutes);
  return calculateMuhurthamReferenceMoment({
    date: death.date,
    time: death.time,
    latitude: place.latitude,
    longitude: place.longitude,
    utcOffsetMinutes,
    timezone: place.timezone,
    language
  });
}

export async function calculateMuhurthamForDate({
  date, ceremonyType, latitude, longitude, utcOffsetMinutes = 330,
  language = 'ta', ruleCatalog, ceremonyInputs, calculateTamilSolarDate
} = {}) {
  const candidate = await getMuhurthamCandidate({
    date, latitude, longitude, utcOffsetMinutes, language
  });
  const derived = await attachCeremonyDerivedInputs({
    ceremonyType, ceremonyInputs, date, latitude, longitude, utcOffsetMinutes,
    panchanga: candidate.panchanga, timeWindows: candidate.timeWindows, calculateTamilSolarDate
  });
  const deathReference = await calculateDeathReference(ceremonyInputs, language);
  const evaluatedPanchanga = deathReference
    ? { ...derived.panchanga, death: deathReference }
    : derived.panchanga;
  return {
    ...evaluateMuhurthamCandidate({
      date, ceremonyType, panchanga: evaluatedPanchanga,
      timeWindows: derived.timeWindows ?? candidate.timeWindows,
      ...(ruleCatalog ? { ruleCatalog } : {})
    }),
    eventContext: {
      date,
      eventDescription: ceremonyInputs?.event?.description ?? null,
      location: {
        latitude: Number(latitude),
        longitude: Number(longitude),
        utcOffsetMinutes: Number(utcOffsetMinutes)
      },
      panchanga: evaluatedPanchanga
    },
    ...((derived.ceremonyCalculations || deathReference) ? {
      ceremonyCalculations: {
        ...(derived.ceremonyCalculations ?? {}),
        ...(deathReference ? { deathReference } : {})
      }
    } : {})
  };
}

/**
 * Asynchronous date-range adapter. It calculates each day's Panchanga using
 * the existing Swiss pipeline and then evaluates the selected ceremony's
 * independent rule catalogue. It deliberately preserves pending status.
 */
export async function calculateMuhurthamRange({
  startDate, endDate, ceremonyType, latitude, longitude,
  utcOffsetMinutes = 330, language = 'ta', ruleCatalog, ceremonyInputs,
  calculateTamilSolarDate, candidateProvider = getMuhurthamCandidate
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
  const deathReference = await calculateDeathReference(ceremonyInputs, language);
  const results = [];
  for (let ts = startMs; ts <= endMs; ts += 86400000) {
    const d = new Date(ts);
    const date = [String(d.getUTCFullYear()).padStart(4, '0'),
      String(d.getUTCMonth() + 1).padStart(2, '0'),
      String(d.getUTCDate()).padStart(2, '0')].join('-');
    const candidate = await candidateProvider({
      date, latitude: lat, longitude: lon, utcOffsetMinutes: offset, language
    });
    const derived = await attachCeremonyDerivedInputs({
      ceremonyType, ceremonyInputs, date, latitude: lat, longitude: lon,
      utcOffsetMinutes: offset, panchanga: candidate?.panchanga,
      timeWindows: candidate?.timeWindows, calculateTamilSolarDate
    });
    const evaluatedPanchanga = deathReference
      ? { ...derived.panchanga, death: deathReference }
      : derived.panchanga;
    results.push({
      ...evaluateMuhurthamCandidate({
        date, ceremonyType, panchanga: evaluatedPanchanga,
        timeWindows: derived.timeWindows ?? candidate?.timeWindows,
        ...(ruleCatalog ? { ruleCatalog } : {})
      }),
      ...((derived.ceremonyCalculations || deathReference) ? {
        ceremonyCalculations: {
          ...(derived.ceremonyCalculations ?? {}),
          ...(deathReference ? { deathReference } : {})
        }
      } : {})
    });
  }
  return results;
}
