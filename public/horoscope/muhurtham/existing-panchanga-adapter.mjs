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
        tithi: { number: tithiNumber, half: tithiNumber <= 15 ? 'சுக்ல பக்ஷம்' : 'கிருஷ்ண பக்ஷம்' },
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
      const nakshatraNumber = Math.floor((((moonLongitude % 360) + 360) % 360) / (360 / 27)) + 1;
      samples.push({ time, timestampMinutes: finalMinute,
        lagna: chart.lagna ? { longitude: chart.lagna.longitude ?? null, rasi: chart.lagna.rasi ?? null,
          nakshatra: chart.lagna.nakshatra ?? null, pada: chart.lagna.pada ?? null } : null,
        grahas: chart.planets.map(planet => ({ name: planet.name ?? null, longitude: planet.longitude ?? null,
          speed: planet.speed ?? null, rasi: planet.rasi ?? null, nakshatra: planet.nakshatra ?? null, pada: planet.pada ?? null })),
        tithi: { number: tithiNumber, half: tithiNumber <= 15 ? 'சுக்ல பக்ஷம்' : 'கிருஷ்ண பக்ஷம்' },
        sunRasiNumber: Math.floor((((sunLongitude % 360) + 360) % 360) / 30) + 1,
        nakshatra: { number: nakshatraNumber, name: moon.nakshatra ?? null, pada: moon.pada ?? null },
        ...panchangaIndices(sunLongitude, moonLongitude),
        ayanamsa: chart.ayanamsa ?? null, sourceEngine: chart.engine ?? null });
    }
    const stateKey = sample => [
      sample.tithi.number, sample.nakshatra.number, sample.yoga?.number ?? 'unknown',
      sample.karana?.number ?? 'unknown', sample.lagna?.rasi ?? 'unknown'
    ].join('|');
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
        tithi: { number: tithiNumber, half: tithiNumber <= 15 ? 'சுக்ல பக்ஷம்' : 'கிருஷ்ண பக்ஷம்' },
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
      transitions.push({ time: boundarySample.time, second: high,
        before: leftState, after: stateKey(boundarySample) });
      refinedSamples.push(boundarySample);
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
    return {
      panchanga: { ...panchangaData, sunrise, sunset, daytimeSampleCount: samples.length,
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
      const moonRasiNumber = normalizeRasiNumber(moon?.rasi) ??
        (Number.isFinite(Number(moon?.longitude))
          ? Math.floor((((Number(moon.longitude) % 360) + 360) % 360) / 30) + 1
          : null);
      const jupiterRasiNumber = normalizeRasiNumber(jupiter?.rasi) ??
        (Number.isFinite(Number(jupiter?.longitude))
          ? Math.floor((((Number(jupiter.longitude) % 360) + 360) % 360) / 30) + 1
          : null);
      const sunRasiNumber = normalizeRasiNumber(sun?.rasi) ??
        (Number.isFinite(Number(sun?.longitude))
          ? Math.floor((((Number(sun.longitude) % 360) + 360) % 360) / 30) + 1
          : null);
      const lagnaLongitude = Number(source.lagna?.longitude);
      const lagnaRasiNumber = normalizeRasiNumber(source.lagna?.rasi) ??
        (Number.isFinite(lagnaLongitude)
          ? Math.floor((((lagnaLongitude % 360) + 360) % 360) / 30) + 1
          : null);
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
        : lagnaNavamsaIndex !== 8 &&
          !(movableRasis.includes(lagnaRasiNumber) && isLagnaNavamsaMovable && !isLagnaVargottama);
      const relativeHouse = (candidateRasi, natalRasi) =>
        Number.isInteger(candidateRasi) && Number.isInteger(natalRasi)
          ? ((candidateRasi - natalRasi + 12) % 12) + 1 : null;
      const martandaGrahas = grahas.map(item => ({
        ...item,
        houseFromMarriageLagna: relativeHouse(normalizeRasiNumber(item?.rasi) ??
          (Number.isFinite(Number(item?.longitude))
            ? Math.floor((((Number(item.longitude) % 360) + 360) % 360) / 30) + 1 : null), lagnaRasiNumber),
        houseFromMarriageMoon: relativeHouse(normalizeRasiNumber(item?.rasi) ??
          (Number.isFinite(Number(item?.longitude))
            ? Math.floor((((Number(item.longitude) % 360) + 360) % 360) / 30) + 1 : null), moonRasiNumber)
      }));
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
        ...(lagnaRasiNumber ? { lagnaRasiNumber } : {}),
        ...(moonRasiNumber ? { moonRasiNumber } : {}),
        ...(lagnaNavamsaRasiNumber ? { lagnaNavamsaRasiNumber } : {}),
        martandaLagnaNavamsaIndex,
        martandaLagnaNavamsaClear,
        martandaGrahas,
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
        martandaGrahaHousePositions: enrichedPanchanga?.martandaGrahas ?? []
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
  return {
    ...evaluateMuhurthamCandidate({
      date, ceremonyType, panchanga: derived.panchanga,
      timeWindows: derived.timeWindows ?? candidate.timeWindows,
      ...(ruleCatalog ? { ruleCatalog } : {})
    }),
    ...(derived.ceremonyCalculations ? { ceremonyCalculations: derived.ceremonyCalculations } : {})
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
    results.push({
      ...evaluateMuhurthamCandidate({
        date, ceremonyType, panchanga: derived.panchanga,
        timeWindows: derived.timeWindows ?? candidate?.timeWindows,
        ...(ruleCatalog ? { ruleCatalog } : {})
      }),
      ...(derived.ceremonyCalculations ? { ceremonyCalculations: derived.ceremonyCalculations } : {})
    });
  }
  return results;
}
