const DAY_MS = 86400000;
const MINUTE_MS = 60000;
const IST_OFFSET_MINUTES = 330;
const IST_OFFSET_MS = IST_OFFSET_MINUTES * MINUTE_MS;

export const CALENDAR_GRAHA_PERIODS_SUPPORTED_YEARS = Object.freeze({min: 600, max: 2999});
export const CALENDAR_GRAHA_PERIODS_PLANETS = Object.freeze([
  Object.freeze({key: 'Mars', tamil: 'செவ்வாய்'}),
  Object.freeze({key: 'Mercury', tamil: 'புதன்'}),
  Object.freeze({key: 'Jupiter', tamil: 'குரு'}),
  Object.freeze({key: 'Venus', tamil: 'சுக்கிரன்'}),
  Object.freeze({key: 'Saturn', tamil: 'சனி'})
]);

const pad = value => String(value).padStart(2, '0');
const localDateTime = timestamp => {
  const date = new Date(timestamp + IST_OFFSET_MS);
  return {
    date: String(date.getUTCFullYear()).padStart(4, '0') + '-' + pad(date.getUTCMonth() + 1) + '-' + pad(date.getUTCDate()),
    time: pad(date.getUTCHours()) + ':' + pad(date.getUTCMinutes()) + ':' + pad(date.getUTCSeconds())
  };
};
const localLabel = timestamp => {
  const value = localDateTime(timestamp);
  return value.date + ' ' + value.time;
};

/**
 * Calculate one Gregorian year's five visible grahas' retrograde and combustion
 * windows from the same Swiss Ephemeris/Lahiri position-state calculation used
 * by Calendar Muhurtham. The existing checked-in 1800–2399 annual tables remain
 * authoritative for their covered years; this engine supplies the missing
 * years outside those tables.
 *
 * calculatePositions must synchronously return the Swiss positionsOnly chart.
 * Annual sampling is performed at IST midnight; every detected boundary is
 * refined with the same ephemeris to one-second precision.
 */
export function calculateGrahaPeriodYear(input, calculatePositions, onProgress = () => {}) {
  const date = String(input?.date || '');
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new RangeError('A valid Calendar date in YYYY-MM-DD format is required.');
  const year = Number(match[1]);
  if (year < CALENDAR_GRAHA_PERIODS_SUPPORTED_YEARS.min || year > CALENDAR_GRAHA_PERIODS_SUPPORTED_YEARS.max) {
    throw new RangeError('Calendar Graha periods support Gregorian years 600–2999 only.');
  }
  const check = new Date(0);
  check.setUTCFullYear(year, Number(match[2]) - 1, Number(match[3]));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== Number(match[2]) - 1 || check.getUTCDate() !== Number(match[3])) {
    throw new RangeError('The selected Calendar date is invalid.');
  }
  if (typeof calculatePositions !== 'function') throw new TypeError('A Swiss Ephemeris position calculator is required.');

  const startTs = Date.UTC(year, 0, 1) - IST_OFFSET_MS;
  const nextYearTs = Date.UTC(year + 1, 0, 1) - IST_OFFSET_MS;
  const endTs = nextYearTs - 1000;
  const dayCount = Math.round((nextYearTs - startTs) / DAY_MS);
  const sampleTimes = Array.from({length: dayCount}, (_, index) => startTs + index * DAY_MS);
  sampleTimes.push(endTs);

  const stateCache = new Map();
  const stateAt = timestamp => {
    if (stateCache.has(timestamp)) return stateCache.get(timestamp);
    const wall = localDateTime(timestamp);
    const chart = calculatePositions({
      date: wall.date,
      time: wall.time,
      lat: Number(input.lat),
      lon: Number(input.lon),
      timezone: '',
      utcOffsetMinutes: IST_OFFSET_MINUTES,
      language: 'en'
    });
    const byName = new Map((chart?.planets || []).map(planet => [String(planet.name || ''), planet]));
    const values = [];
    for (const graha of CALENDAR_GRAHA_PERIODS_PLANETS) {
      const planet = byName.get(graha.tamil);
      if (!planet || !Number.isFinite(Number(planet.longitude))) {
        throw new Error('Swiss Ephemeris did not return a valid ' + graha.key + ' position for ' + wall.date + '.');
      }
      const retrograde = typeof planet.strength?.retrograde === 'boolean'
        ? planet.strength.retrograde
        : Number(planet.speed) < -1e-7;
      if (typeof planet.strength?.combustion !== 'boolean') {
        throw new Error('Swiss Ephemeris did not return a verified ' + graha.key + ' combustion state for ' + wall.date + '.');
      }
      values.push(retrograde, planet.strength.combustion);
    }
    stateCache.set(timestamp, values);
    return values;
  };

  const samples = sampleTimes.map((timestamp, index) => {
    const state = stateAt(timestamp);
    if (index % 20 === 0 || index === sampleTimes.length - 1) onProgress({completed: index + 1, total: sampleTimes.length});
    return {timestamp, state};
  });
  const firstState = samples[0].state;
  const resultPlanets = CALENDAR_GRAHA_PERIODS_PLANETS.map((graha, planetIndex) => {
    const events = {retrograde: [], combustion: []};
    for (let typeIndex = 0; typeIndex < 2; typeIndex++) {
      const stateIndex = planetIndex * 2 + typeIndex;
      let active = firstState[stateIndex];
      let activeStart = active ? startTs : null;
      for (let sampleIndex = 1; sampleIndex < sampleTimes.length; sampleIndex++) {
        const previousTs = samples[sampleIndex - 1].timestamp;
        const currentTs = samples[sampleIndex].timestamp;
        const current = samples[sampleIndex].state[stateIndex];
        if (current === active) continue;
        let low = previousTs;
        let high = currentTs;
        while (high - low > 1000) {
          const middle = Math.floor((low + high) / 2);
          if (stateAt(middle)[stateIndex] === active) low = middle;
          else high = middle;
        }
        if (current) activeStart = high;
        else if (activeStart !== null) {
          events[typeIndex === 0 ? 'retrograde' : 'combustion'].push({
            start: localLabel(activeStart),
            end: localLabel(high)
          });
          activeStart = null;
        }
        active = current;
      }
      if (active && activeStart !== null) {
        events[typeIndex === 0 ? 'retrograde' : 'combustion'].push({
          start: localLabel(activeStart),
          end: localLabel(endTs)
        });
      }
    }
    return {index: planetIndex, key: graha.key, tamil: graha.tamil, ...events};
  });

  return {
    available: true,
    generated: true,
    year,
    timeZone: 'Asia/Kolkata',
    source: 'Swiss Ephemeris · Sidereal Lahiri',
    planets: resultPlanets
  };
}
