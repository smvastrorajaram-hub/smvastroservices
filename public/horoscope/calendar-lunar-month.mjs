/**
 * Calendar-only amanta lunar-month boundaries.
 * Month changes at the exact geocentric new-moon instant; daily Panchanga
 * assigns the month in force at local sunrise. This module is not imported
 * by Horoscope calculations.
 */
import {utcMillisFromParts} from './offline/civil-date.browser.mjs';

const DAY = 86400000;
// Chandramana month names are distinct from Tamil solar-month names.
// Tamil display labels follow the user's specified 1–12 sequence.
const MONTHS = Object.freeze([
  null,
  ['Chaitra', 'சைத்ர'],
  ['Vaishakha', 'வைஷாக'],
  ['Jyeshtha', 'ஜேஷ்ட'],
  ['Ashadha', 'ஆஷாட'],
  ['Shravana', 'சிராவண'],
  ['Bhadrapada', 'பாத்ரபத'],
  ['Ashvina', 'ஆஸ்வீன'],
  ['Kartika', 'கார்த்தீக'],
  ['Margashira', 'மார்கசிர'],
  ['Pushya', 'புஷ்ய'],
  ['Magha', 'மாக'],
  ['Phalguna', 'பால்குணா']
]);
const intervalCache = new Map();

function localParts(timestamp) {
  const d = new Date(timestamp);
  return {
    date: [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]
      .map((v, i) => String(v).padStart(i === 0 ? 4 : 2, '0')).join('-'),
    time: [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()]
      .map(v => String(v).padStart(2, '0')).join(':')
  };
}
function norm360(value) { return ((Number(value) % 360) + 360) % 360; }
function validLocalDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date ?? ''));
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const x = new Date(0); x.setUTCHours(0, 0, 0, 0); x.setUTCFullYear(y, mo - 1, d);
  return y >= 0 && y <= 3000 && x.getUTCFullYear() === y &&
    x.getUTCMonth() === mo - 1 && x.getUTCDate() === d;
}

/**
 * calculateSunMoon receives local date/time and an offset for that instant.
 * The returned interval boundaries are exact to the one-minute refinement.
 */
export async function calculateAmantaLunarMonth({
  date, sunrise, latitude, longitude, utcOffsetMinutes = 330, timezone = '',
  calculateSunMoon, offsetMinutesAt: getOffset = null
} = {}) {
  if (!validLocalDate(date)) return { status: 'invalid-date', convention: 'amanta' };
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(sunrise ?? ''));
  if (!match) return { status: 'local-sunrise-required', convention: 'amanta' };
  if (typeof calculateSunMoon !== 'function') {
    return { status: 'sun-moon-provider-required', convention: 'amanta' };
  }
  const lat = Number(latitude), lon = Number(longitude), fallbackOffset = Number(utcOffsetMinutes);
  if (![lat, lon, fallbackOffset].every(Number.isFinite) ||
      Math.abs(lat) > 90 || Math.abs(lon) > 180 ||
      fallbackOffset < -720 || fallbackOffset > 840) {
    return { status: 'invalid-location-or-offset', convention: 'amanta' };
  }
  const cacheKey = [lat.toFixed(5), lon.toFixed(5), timezone || fallbackOffset].join('|');
  const localStart = utcMillisFromParts(Number(date.slice(0, 4)), Number(date.slice(5, 7)),
    Number(date.slice(8, 10)), Number(match[1]), Number(match[2]), Number(match[3] || 0));
  const cached = intervalCache.get(cacheKey);
  if (cached) {
    const hit = cached.find(x => localStart >= x.start && localStart < x.end);
    if (hit) return { ...hit.value, assignment: 'local-sunrise', evaluatedAtLocal: { date, time: sunrise } };
  }
  const offsetAt = parts => {
    if (timezone && typeof getOffset === 'function') {
      try {
        const value = Number(getOffset(timezone, parts.date, parts.time.slice(0, 5)));
        if (Number.isFinite(value)) return value;
      } catch { /* use the selected date's known offset */ }
    }
    return fallbackOffset;
  };
  const positionAt = async timestamp => {
    const parts = localParts(timestamp);
    const positions = await calculateSunMoon({
      date: parts.date, time: parts.time, lat, lon,
      utcOffsetMinutes: offsetAt(parts)
    });
    const sun = Number(positions?.sunLongitude), moon = Number(positions?.moonLongitude);
    if (!Number.isFinite(sun) || !Number.isFinite(moon)) {
      throw new Error('Swiss geocentric Sun/Moon longitudes unavailable for Amanta month.');
    }
    return { sunLongitude: norm360(sun), phase: norm360(moon - sun) };
  };
  const findNewMoon = async direction => {
    let previousTime = localStart, previous = await positionAt(previousTime);
    for (let step = 1; step <= 35; step++) {
      const currentTime = localStart + direction * step * DAY;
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
      previousTime = currentTime; previous = current;
    }
    return null;
  };
  const [previousNewMoon, nextNewMoon] = await Promise.all([
    findNewMoon(-1), findNewMoon(1)
  ]);
  if (!previousNewMoon || !nextNewMoon) {
    return { status: 'new-moon-boundary-not-found', convention: 'amanta' };
  }
  const startSolarSign = Math.floor(previousNewMoon.sunLongitude / 30) + 1;
  const nextSolarSign = Math.floor(nextNewMoon.sunLongitude / 30) + 1;
  const ingressCount = (nextSolarSign - startSolarSign + 12) % 12;
  const baseMonthNumber = startSolarSign === 12 ? 1 : startSolarSign + 1;
  const baseName = MONTHS[baseMonthNumber];
  const startLocal = localParts(previousNewMoon.timestamp);
  const endLocal = localParts(nextNewMoon.timestamp);
  const base = {
    convention: 'amanta',
    monthSystem: 'new-moon-to-new-moon; month named from sidereal solar sign at opening new moon',
    monthNumber: ingressCount === 1 ? baseMonthNumber : null,
    baseMonthNumber,
    monthEn: baseName?.[0] ?? null,
    monthTa: baseName?.[1] ?? null,
    previousNewMoonLocal: startLocal,
    nextNewMoonLocal: endLocal,
    startLocal,
    endLocal,
    startSolarSign,
    nextSolarSign,
    solarIngressCount: ingressCount,
    assignment: 'local-sunrise',
    evaluatedAtLocal: { date, time: sunrise }
  };
  let value;
  if (ingressCount === 0) {
    value = { ...base, status: 'adhika-month', monthNumber: null,
      monthEn: baseName ? 'Adhika ' + baseName[0] : 'Adhika month',
      monthTa: baseName ? 'அதிக ' + baseName[1] : 'அதிக மாதம்',
      adhika: true, kshaya: false };
  } else if (ingressCount !== 1) {
    value = { ...base, status: 'kshaya-or-irregular-month', monthNumber: null,
      monthEn: 'Kshaya / irregular month',
      monthTa: 'க்ஷய / ஒழுங்கற்ற சந்திர மாதம்',
      adhika: false, kshaya: true };
  } else {
    value = { ...base, status: 'evaluated', adhika: false, kshaya: false };
  }
  const rows = intervalCache.get(cacheKey) || [];
  rows.push({ start: previousNewMoon.timestamp, end: nextNewMoon.timestamp, value });
  rows.sort((a, b) => a.start - b.start);
  intervalCache.set(cacheKey, rows.slice(-8));
  return value;
}

export function clearAmantaMonthCacheForTests() { intervalCache.clear(); }
