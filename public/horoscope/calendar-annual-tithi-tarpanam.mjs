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
function currentLocalDate(input) {
  const injected = String(input.currentDate || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(injected)) {
    const stamp = Date.parse(injected + 'T12:00:00Z');
    if (Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === injected) return injected;
  }
  const now = new Date();
  if (input.timezone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: input.timezone, year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(now);
      const year = Number(parts.find(part => part.type === 'year')?.value);
      const month = Number(parts.find(part => part.type === 'month')?.value);
      const day = Number(parts.find(part => part.type === 'day')?.value);
      if ([year, month, day].every(Number.isInteger)) return [year, pad(month), pad(day)].join('-');
    } catch (_) {}
  }
  const offset = Number(input.utcOffsetMinutes ?? 330);
  const local = new Date(now.getTime() + offset * MINUTE);
  return [local.getUTCFullYear(), pad(local.getUTCMonth() + 1), pad(local.getUTCDate())].join('-');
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
 * Return at most two annual observances:
 * - the latest completed year after the death year; and
 * - the current-year observance (or first annual observance if death was
 *   during the current year).
 * This intentionally never generates a full year-by-year history.
 */
export function getAnnualTithiObservationYears(deathYearValue, currentYearValue) {
  const deathYear = Number(deathYearValue);
  const currentYear = Number(currentYearValue);
  if (!Number.isInteger(deathYear) || !Number.isInteger(currentYear) ||
      deathYear < 600 || deathYear > 2999 || currentYear < 600 || currentYear > 2999) return [];
  const firstAnnualYear = deathYear + 1;
  const lastCompletedYear = Math.max(firstAnnualYear, currentYear - 1);
  const nextYear = Math.max(firstAnnualYear, currentYear);
  return [...new Set([lastCompletedYear, nextYear])].filter(year => year <= 2999);
}

export function getAnnualTithiObservationRole(yearValue, deathYearValue, currentYearValue, currentDate, observanceDate) {
  const year = Number(yearValue);
  const deathYear = Number(deathYearValue);
  const currentYear = Number(currentYearValue);
  if (year < currentYear) return 'last-completed';
  if (year === currentYear && year === deathYear + 1 &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(observanceDate || '')) &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(currentDate || '')) &&
      String(observanceDate) < String(currentDate)) return 'last-completed';
  if (year === deathYear + 1) return 'first-annual';
  return 'next';
}

/**
 * Once the first annual observance has passed, add the following year's
 * observance. Older death years retain their existing rolling two-year list.
 */
export function advanceAnnualTithiObservationYears(years, deathYearValue, currentYearValue, currentDate, firstAnnualDate) {
  const result = Array.isArray(years) ? [...years] : [];
  const deathYear = Number(deathYearValue);
  const currentYear = Number(currentYearValue);
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
  if (deathYear + 1 === currentYear && currentYear < 2999 &&
      validDate(currentDate) && validDate(firstAnnualDate) &&
      String(firstAnnualDate) < String(currentDate) &&
      !result.includes(currentYear + 1)) {
    result.push(currentYear + 1);
  }
  return result;
}

/**
 * The daylight interval is divided into five equal parts. Aparahna is the
 * fourth part: from 3/5 to 4/5 of local sunrise-to-sunset.
 *
 * Source basis:
 * - Dharmasindhu, Shraddha Prakarana, ch. 26: annual Pratyabda is a Parvana
 *   Shraddha; Parvana requires Aparahna prapti.
 * - Nirnaya Sindhu, Tithinirnaya: Aparahna is the fourth of five equal parts.
 * - Smriti Mukta Phalam, pp. 712 and 714: prefer pervasion from Kutapa to
 *   Aparahna's end; otherwise use Aparahna pervasion. Two-day cases can depend
 *   on the next tithi's vriddhi/kshaya/equality, so unsupported ties stay open.
 * - Skanda Purana, chapter 205: Kutapa is the eighth of fifteen daylight muhurtas.
 */
export function calculateAparahnaWindow(sunriseTs, sunsetTs) {
  if (sunriseTs === null || sunriseTs === undefined || sunsetTs === null || sunsetTs === undefined) return null;
  const sunrise = Number(sunriseTs);
  const sunset = Number(sunsetTs);
  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset) || sunset <= sunrise) return null;
  const daylight = sunset - sunrise;
  return {
    startTs: sunrise + Math.round(daylight * 3 / 5),
    endTs: sunrise + Math.round(daylight * 4 / 5)
  };
}
/** Kutapa is the eighth of the fifteen daylight muhurtas: 7/15 to 8/15. */
export function calculateKutapaWindow(sunriseTs, sunsetTs) {
  if (sunriseTs === null || sunriseTs === undefined || sunsetTs === null || sunsetTs === undefined) return null;
  const sunrise = Number(sunriseTs);
  const sunset = Number(sunsetTs);
  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset) || sunset <= sunrise) return null;
  const daylight = sunset - sunrise;
  return {
    startTs: sunrise + Math.round(daylight * 7 / 15),
    endTs: sunrise + Math.round(daylight * 8 / 15)
  };
}

/**
 * Annual tithi selection based on the documented sequence:
 * 1) Prefer tithi pervasion from the beginning of Kutapa through the end
 *    of Aparahna.
 * 2) If that full span is unavailable, accept Aparahna pervasion.
 * 3) If more than one Aparahna day remains, use a unique greater overlap;
 *    equal / multiple full-span cases remain unclassified because Smriti
 *    Mukta Phalam gives further vriddhi/kshaya/equality distinctions.
 */
export function selectAnnualTithiCandidate(candidates) {
  const rows = Array.isArray(candidates) ? candidates : [];
  if (!rows.length) {
    return { chosen: null, selectionRule: null, reason: 'matching-tithi-not-found-in-aparahna' };
  }
  const fullKutapaAparahna = rows.filter(row => row.coversKutapaToAparahnaEnd === true);
  if (fullKutapaAparahna.length === 1) {
    return { chosen: fullKutapaAparahna[0], selectionRule: 'kutapa-to-aparahna-end', reason: null };
  }
  if (fullKutapaAparahna.length > 1) {
    return { chosen: null, selectionRule: null, reason: 'multiple-full-kutapa-aparahna-days-require-tradition-specific-rule' };
  }
  if (rows.length === 1) {
    return { chosen: rows[0], selectionRule: 'aparahna-only', reason: null };
  }
  const sorted = [...rows].sort((a, b) => Number(b.tithiOverlapMs) - Number(a.tithiOverlapMs));
  if (Number(sorted[0].tithiOverlapMs) > Number(sorted[1].tithiOverlapMs)) {
    return { chosen: sorted[0], selectionRule: 'greater-aparahna-overlap', reason: null };
  }
  return { chosen: null, selectionRule: null, reason: 'equal-aparahna-overlap-requires-next-tithi-rule' };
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

  const deathYear = Number(date.slice(0, 4));
  const currentYear = currentLocalYear(input);
  const currentDate = currentLocalDate(input);
  const targetYears = getAnnualTithiObservationYears(deathYear, currentYear);

  const deathMonth = await calculateAmantaLunarMonth({
    date: selectedLocal.date, sunrise: selectedLocal.time, latitude: input.lat, longitude: input.lon,
    utcOffsetMinutes: selectedOffset, timezone: input.timezone,
    calculateSunMoon: providers.calculateSunMoon, offsetMinutesAt: providers.offsetMinutesAt
  });
  if (deathMonth.status !== 'evaluated' || !Number.isInteger(deathMonth.monthNumber)) {
    return { id: 'tithiTarpanam', windows: [], details: {
      status: 'not-classified', reason: 'death-lunar-month-unresolved',
      selectedTs: selectedTimestamp, deathYear, currentYear, currentDate, targetYears,
      deathTithiNumber: tithiNumber, deathTithiName, paksha,
      lunarMonth: deathMonth,
      observances: targetYears.map(year => ({
        year, role: getAnnualTithiObservationRole(year, deathYear, currentYear, currentDate, null),
        status: 'not-classified', reason: 'death-lunar-month-unresolved',
        selectionRule: null, chosen: null
      }))
    }};
  }

  const observances = [];
  for (let targetIndex = 0; targetIndex < targetYears.length; targetIndex++) {
    const targetYear = targetYears[targetIndex];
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
      const kutapa = calculateKutapaWindow(sunriseTs, sunsetTs);
      if (!aparahna || !kutapa) continue;
      const aparahnaStart = aparahna.startTs;
      const aparahnaEnd = aparahna.endTs;
      const kutapaStart = kutapa.startTs;
      const kutapaEnd = kutapa.endTs;
      const sunriseOffset = offsetAt(input, candidateDate, sunrise);
      const lunarMonth = await calculateAmantaLunarMonth({
        date: candidateDate, sunrise, latitude: input.lat, longitude: input.lon,
        utcOffsetMinutes: sunriseOffset, timezone: input.timezone,
        calculateSunMoon: providers.calculateSunMoon, offsetMinutesAt: providers.offsetMinutesAt
      });
      if (lunarMonth.status !== 'evaluated' || lunarMonth.monthNumber !== deathMonth.monthNumber) continue;
      const overlap = await tithiOverlap(input, aparahnaStart, aparahnaEnd, tithiNumber, providers);
      if (overlap.durationMs > 0) {
        const tithiAtKutapaStart = await tithiAt(input, kutapaStart, providers);
        const tithiAtAparahnaEnd = await tithiAt(input, aparahnaEnd - 1000, providers);
        candidates.push({
          date: candidateDate, tithiNumber, paksha, lunarMonthNumber: lunarMonth.monthNumber,
          kutapaStartTs: kutapaStart, kutapaEndTs: kutapaEnd,
          aparahnaStartTs: aparahnaStart, aparahnaEndTs: aparahnaEnd,
          coversKutapaToAparahnaEnd: tithiAtKutapaStart === tithiNumber && tithiAtAparahnaEnd === tithiNumber,
          tithiOverlapMs: overlap.durationMs, tithiStartTs: overlap.startTs, tithiEndTs: overlap.endTs
        });
      }
    }
    const selection = selectAnnualTithiCandidate(candidates);
    const chosen = selection.chosen;
    const advancedYears = advanceAnnualTithiObservationYears(
      targetYears, deathYear, currentYear, currentDate, chosen?.date
    );
    targetYears.splice(0, targetYears.length, ...advancedYears);
    observances.push({
      year: targetYear,
      role: getAnnualTithiObservationRole(targetYear, deathYear, currentYear, currentDate, chosen?.date),
      status: chosen ? 'calculated' : 'not-classified',
      reason: selection.reason,
      selectionRule: selection.selectionRule,
      chosen
    });
  }
  return {
    id: 'tithiTarpanam', windows: [],
    details: {
      status: observances.some(item => item.status === 'calculated') ? 'calculated' : 'not-classified',
      selectedTs: selectedTimestamp, deathYear, currentYear, currentDate, targetYears,
      deathTithiNumber: tithiNumber, deathTithiName, paksha,
      lunarMonthNumber: deathMonth.monthNumber, lunarMonthTa: deathMonth.monthTa,
      observances
    }
  };
}
