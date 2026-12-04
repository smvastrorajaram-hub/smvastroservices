// Calendar-only annual tithi-tarpanam / Abdika date resolver.
// The death tithi is fixed at the selected death instant. The following year's
// observance is selected by the greatest overlap of that tithi with Aparahna.
import { calculateAmantaLunarMonth } from './calendar-lunar-month.mjs?v=20261202-user-chandramasa-names-v3';

const MINUTE = 60000;
const DAY = 86400000;
const TITHI_TA = ['பிரதமை','துவிதியை','திருதியை','சதுர்த்தி','பஞ்சமி','சஷ்டி','சப்தமி','அஷ்டமி','நவமி','தசமி','ஏகாதசி','துவாதசி','திரயோதசி','சதுர்த்தசி'];
const norm = value => ((Number(value) % 360) + 360) % 360;
const pad = value => String(value).padStart(2, '0');

function dateAdd(date, days) {
  const [year, month, day] = String(date).split('-').map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days, 12));
  return [value.getUTCFullYear(), pad(value.getUTCMonth() + 1), pad(value.getUTCDate())].join('-');
}
function localDateTime(timestamp, offset) {
  const value = new Date(timestamp + offset * MINUTE);
  return {
    date: [value.getUTCFullYear(), pad(value.getUTCMonth() + 1), pad(value.getUTCDate())].join('-'),
    time: [pad(value.getUTCHours()), pad(value.getUTCMinutes()), pad(value.getUTCSeconds())].join(':')
  };
}
function localTimestamp(date, time, offset) {
  const match = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(String(time || ''));
  if (!match) throw new Error('Invalid local time for annual tithi calculation.');
  const [year, month, day] = String(date).split('-').map(Number);
  return Date.UTC(year, month - 1, day, Number(match[1]), Number(match[2]), Number(match[3] || 0)) - offset * MINUTE;
}
function offsetAt(input, date, time) {
  if (input.timezone && typeof input.offsetMinutesAt === 'function') {
    try { return Number(input.offsetMinutesAt(input.timezone, date, String(time).slice(0, 5))); } catch (_) {}
  }
  return Number(input.utcOffsetMinutes ?? 330);
}
function currentLocalYear(input) {
  const injected = Number(input.currentYear);
  if (Number.isInteger(injected) && injected >= 600 && injected <= 2999) return injected;
  const now = new Date();
  if (input.timezone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: input.timezone, year: 'numeric'
      }).formatToParts(now);
      const year = Number(parts.find(part => part.type === 'year')?.value);
      if (Number.isInteger(year)) return year;
    } catch (_) {}
  }
  const offset = Number(input.utcOffsetMinutes ?? 330);
  return new Date(now.getTime() + offset * MINUTE).getUTCFullYear();
}

/**
 * The daylight interval is divided into five equal parts. Aparahna is the
 * fourth part: from 3/5 to 4/5 of local sunrise-to-sunset.
 *
 * Source basis:
 * - Dharmasindhu, Shraddha Prakarana, ch. 26: annual Pratyabda is a Parvana
 *   Shraddha; Parvana requires Aparahna prapti.
 * - Nirnaya Sindhu, Tithinirnaya: Aparahna is the fourth of five equal parts.
 * - Dharmasindhu ch. 26 and Smriti Mukta Phalam, pp. 712–714: annual tithi
 *   selection uses Aparahna pervasion; greater overlap resolves two-day
 *   Aparahna pervasion, with source-specific exceptions left unclassified.
 */
export function calculateAparahnaWindow(sunriseTs, sunsetTs) {
  const sunrise = Number(sunriseTs);
  const sunset = Number(sunsetTs);
  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset) || sunset <= sunrise) return null;
  const daylight = sunset - sunrise;
  return {
    startTs: sunrise + Math.round(daylight * 3 / 5),
    endTs: sunrise + Math.round(daylight * 4 / 5)
  };
}
function tithiAt(input, timestamp, providers) {
  const guess = localDateTime(timestamp, Number(input.utcOffsetMinutes ?? 330));
  const offset = offsetAt(input, guess.date, guess.time);
  const local = localDateTime(timestamp, offset);
  const exactOffset = offsetAt(input, local.date, local.time);
  return Promise.resolve(providers.calculateSunMoon({
    ...input, date: local.date, time: local.time, utcOffsetMinutes: exactOffset
  })).then(value => Math.floor(norm(value.moonLongitude - value.sunLongitude) / 12) + 1);
}

async function tithiOverlap(input, start, end, wanted, providers) {
  const valueAt = timestamp => tithiAt(input, timestamp, providers);
  const step = 5 * MINUTE;
  let previousTime = start;
  let previousValue = await valueAt(start);
  let total = 0;
  let first = previousValue === wanted ? start : null;
  let last = null;
  for (let timestamp = start + step; timestamp <= end; timestamp += step) {
    const currentTime = Math.min(timestamp, end);
    const currentValue = await valueAt(currentTime);
    if (currentValue === previousValue) {
      if (currentValue === wanted) total += currentTime - previousTime;
    } else {
      let low = previousTime, high = currentTime;
      while (high - low > 1000) {
        const middle = Math.floor((low + high) / 2);
        if (await valueAt(middle) === previousValue) low = middle; else high = middle;
      }
      if (previousValue === wanted) {
        total += high - previousTime;
        if (first === null) first = previousTime;
        last = high;
      }
      if (currentValue === wanted && first === null) first = high;
      if (currentValue !== wanted && previousValue === wanted) last = high;
    }
    previousTime = currentTime;
    previousValue = currentValue;
    if (currentTime === end) break;
  }
  if (previousValue === wanted) {
    if (first === null) first = previousTime;
    last = end;
  }
  return { durationMs: total, startTs: first, endTs: last };
}

export async function calculateAnnualTithiTarpanam(input, providers) {
  input = { ...input, offsetMinutesAt: providers.offsetMinutesAt };
  const date = String(input.date || '');
  const time = String(input.time || '');
  const selectedOffset = offsetAt(input, date, time);
  const selectedTimestamp = localTimestamp(date, time, selectedOffset);
  const selectedLocal = { date, time };
  const deathState = await providers.calculateSunMoon({
    ...input, date: selectedLocal.date, time: selectedLocal.time, utcOffsetMinutes: selectedOffset
  });
  const tithiNumber = Math.floor(norm(deathState.moonLongitude - deathState.sunLongitude) / 12) + 1;
  const paksha = tithiNumber <= 15 ? 'shukla' : 'krishna';
  const deathTithiName = tithiNumber === 15 ? 'பௌர்ணமி' : tithiNumber === 30 ? 'அமாவாசை' : TITHI_TA[(tithiNumber - 1) % 15];

  const deathMonth = await calculateAmantaLunarMonth({
    date: selectedLocal.date, sunrise: selectedLocal.time, latitude: input.lat, longitude: input.lon,
    utcOffsetMinutes: selectedOffset, timezone: input.timezone,
    calculateSunMoon: providers.calculateSunMoon, offsetMinutesAt: providers.offsetMinutesAt
  });
  if (deathMonth.status !== 'evaluated' || !Number.isInteger(deathMonth.monthNumber)) {
    return { id: 'tithiTarpanam', windows: [], details: {
      status: 'not-classified', reason: 'death-lunar-month-unresolved',
      selectedTs: selectedTimestamp, currentYear, targetYear,
      deathTithiNumber: tithiNumber, deathTithiName, paksha, lunarMonth: deathMonth
    }};
  }

  const deathYear = Number(date.slice(0, 4));
  // Resolve only the current local civil year (or the first full year after death).
  // This avoids showing the first anniversary alone for deaths many years ago.
  const currentYear = currentLocalYear(input);
  const targetYear = Math.max(deathYear + 1, currentYear);
  const anniversary = [targetYear, date.slice(5, 7), date.slice(8, 10)].join('-');
  const candidates = [];
  for (let delta = -35; delta <= 35; delta++) {
    const candidateDate = dateAdd(anniversary, delta);
    const candidateOffset = offsetAt(input, candidateDate, '12:00');
    const sunrise = providers.solarNoaa(candidateDate, input.lat, input.lon, candidateOffset, true);
    const sunset = providers.solarNoaa(candidateDate, input.lat, input.lon, candidateOffset, false);
    if (!sunrise || !sunset) continue;
    const sunriseTs = localTimestamp(candidateDate, sunrise, candidateOffset);
    const sunsetTs = localTimestamp(candidateDate, sunset, candidateOffset);
    if (!(sunsetTs > sunriseTs)) continue;
    const aparahna = calculateAparahnaWindow(sunriseTs, sunsetTs);
    if (!aparahna) continue;
    const aparahnaStart = aparahna.startTs;
    const aparahnaEnd = aparahna.endTs;
    const sunriseOffset = offsetAt(input, candidateDate, sunrise);
    const lunarMonth = await calculateAmantaLunarMonth({
      date: candidateDate, sunrise, latitude: input.lat, longitude: input.lon,
      utcOffsetMinutes: sunriseOffset, timezone: input.timezone,
      calculateSunMoon: providers.calculateSunMoon, offsetMinutesAt: providers.offsetMinutesAt
    });
    if (lunarMonth.status !== 'evaluated' || lunarMonth.monthNumber !== deathMonth.monthNumber) continue;
    const firstTithi = await tithiAt(input, aparahnaStart, providers);
    const lastTithi = await tithiAt(input, aparahnaEnd, providers);
    if (firstTithi !== tithiNumber && lastTithi !== tithiNumber && firstTithi === lastTithi) continue;
    const overlap = await tithiOverlap(input, aparahnaStart, aparahnaEnd, tithiNumber, providers);
    if (overlap.durationMs > 0) candidates.push({
      date: candidateDate, tithiNumber, paksha, lunarMonthNumber: lunarMonth.monthNumber,
      aparahnaStartTs: aparahnaStart, aparahnaEndTs: aparahnaEnd,
      tithiOverlapMs: overlap.durationMs, tithiStartTs: overlap.startTs, tithiEndTs: overlap.endTs
    });
  }
  candidates.sort((a, b) => b.tithiOverlapMs - a.tithiOverlapMs || a.date.localeCompare(b.date));
  const chosen = candidates[0] || null;
  return {
    id: 'tithiTarpanam', windows: [],
    details: {
      status: chosen ? 'calculated' : 'not-classified',
      reason: chosen ? null : 'matching-tithi-not-found-in-aparahna',
      selectedTs: selectedTimestamp, currentYear, targetYear,
      deathTithiNumber: tithiNumber, deathTithiName, paksha,
      lunarMonthNumber: deathMonth.monthNumber, lunarMonthTa: deathMonth.monthTa,
      chosen
    }
  };
}
