import { getSwe, C } from './wasm-provider.mjs';
import { offsetMinutesAt } from './places/timezone.mjs';

const DAY_MS = 86_400_000;
const SEARCH_STEP_MS = 10 * DAY_MS;
const MAX_SEARCH_DAYS = 1_600;
const SAMPLE_LIMIT = 2_400;
const samples = new Map();
const sweByYear = new Map();
const windowCache = new Map();

export const SATURN_SPECIAL_HOUSES = Object.freeze([12, 1, 2, 4, 7, 8]);
export const SATURN_RASI_TA = Object.freeze([
  'மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி',
  'துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'
]);
export const SATURN_RASI_EN = Object.freeze([
  'Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'
]);

const CLASSIFICATIONS = Object.freeze({
  12: { key:'vyaya', tamil:'விரயச் சனி', english:'Sade Sati · First phase' },
  1:  { key:'janma', tamil:'ஜென்மச் சனி', english:'Sade Sati · Middle phase' },
  2:  { key:'paadha', tamil:'பாதச் சனி', english:'Sade Sati · Final phase' },
  4:  { key:'arthashtama', tamil:'அர்த்தாஷ்டமச் சனி', english:'Ardha Ashtama Shani' },
  7:  { key:'kantaka', tamil:'கண்டகச் சனி', english:'Kantaka Shani' },
  8:  { key:'ashtama', tamil:'அஷ்டமச் சனி', english:'Ashtama Shani' }
});

const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;

export function classifySaturnTransitHouse(houseFromMoon) {
  const house = Number(houseFromMoon);
  const item = CLASSIFICATIONS[house];
  return item ? { house, ...item } : null;
}

export function getSpecialSaturnJanmaRasis(transitRasiIndex) {
  const transit = Number(transitRasiIndex);
  if (!Number.isInteger(transit) || transit < 0 || transit > 11) return [];
  return SATURN_SPECIAL_HOUSES.map(house => ({
    house,
    janmaRasiIndex: mod(transit - (house - 1), 12),
    ...CLASSIFICATIONS[house]
  }));
}

function validCivilDate(date) {
  const match = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  if (year < 600 || year > 2999 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const value = new Date(0);
  value.setUTCFullYear(year, month - 1, day);
  return value.getUTCFullYear() === year &&
    value.getUTCMonth() === month - 1 &&
    value.getUTCDate() === day;
}

function localTimestamp(date, time, offsetMinutes) {
  if (!validCivilDate(date)) throw new RangeError('தேதி 600–2999 வரம்பில் சரியாக இருக்க வேண்டும்.');
  const match = String(time || '').match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/);
  if (!match) throw new RangeError('நேரம் HH:MM:SS வடிவில் சரியாக இருக்க வேண்டும்.');
  const hour = Number(match[1]), minute = Number(match[2]);
  const second = Number(match[3] || 0) + (match[4] ? Number('0.' + match[4]) : 0);
  if (hour > 23 || minute > 59 || second >= 60) throw new RangeError('நேரம் சரியாக இல்லை.');
  const offset = Number(offsetMinutes);
  if (!Number.isFinite(offset) || offset < -840 || offset > 840) throw new RangeError('UTC offset சரியாக இல்லை.');
  const [year, month, day] = date.split('-').map(Number);
  const wall = new Date(0);
  wall.setUTCFullYear(year, month - 1, day);
  wall.setUTCHours(hour, minute, Math.floor(second), Math.round((second % 1) * 1000));
  return wall.getTime() - offset * 60_000;
}

function localPartsAt(timestamp, timezone, fallbackOffset) {
  if (timezone) {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone, year:'numeric', month:'2-digit', day:'2-digit',
        hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
      }).formatToParts(new Date(timestamp))
        .filter(part => part.type !== 'literal')
        .map(part => [part.type, part.value])
    );
    return {
      date: String(parts.year).padStart(4, '0') + '-' + parts.month + '-' + parts.day,
      time: parts.hour + ':' + parts.minute + ':' + parts.second
    };
  }
  const date = new Date(timestamp + Number(fallbackOffset) * 60_000);
  const pad = value => String(value).padStart(2, '0');
  return {
    date: String(date.getUTCFullYear()).padStart(4, '0') + '-' +
      pad(date.getUTCMonth() + 1) + '-' + pad(date.getUTCDate()),
    time: pad(date.getUTCHours()) + ':' + pad(date.getUTCMinutes()) + ':' + pad(date.getUTCSeconds())
  };
}

async function sweForDate(date) {
  const year = String(date).slice(0, 4);
  if (sweByYear.has(year)) return sweByYear.get(year);
  const pending = getSwe({ date });
  sweByYear.set(year, pending);
  try { return await pending; }
  catch (error) { sweByYear.delete(year); throw error; }
}

async function saturnLongitudeAt(timestamp) {
  const key = String(Math.round(timestamp / 1000));
  if (samples.has(key)) return samples.get(key);
  const pending = (async () => {
    const utc = new Date(Number(key) * 1000);
    const date = utc.toISOString().slice(0, 10);
    const year = Number(date.slice(0, 4));
    if (year < 600 || year > 2999) throw new RangeError('சனி கோச்சாரக் கணக்கீடு 600–2999 ஆண்டுகளுக்குள் மட்டுமே கிடைக்கும்.');
    const swe = await sweForDate(date);
    swe.setSiderealLahiri();
    const jd = swe.utcToJd(
      utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate(),
      utc.getUTCHours(), utc.getUTCMinutes(),
      utc.getUTCSeconds() + utc.getUTCMilliseconds() / 1000
    );
    if (!Number.isFinite(Number(jd?.et))) throw new Error('Swiss Ephemeris Julian Day கிடைக்கவில்லை.');
    const position = swe.calc(jd.et, C.SATURN, 2 | 256 | 65536);
    if (!position || !Number.isFinite(Number(position.longitude)) ||
        (Number(position.retFlag) & 2) !== 2) {
      throw new Error('Swiss Ephemeris Lahiri சனி நிலையை உறுதிப்படுத்த முடியவில்லை.');
    }
    return {
      longitude: mod(Number(position.longitude), 360),
      speed: Number(position.speed || 0),
      date
    };
  })();
  samples.set(key, pending);
  try {
    const value = await pending;
    samples.set(key, Promise.resolve(value));
    while (samples.size > SAMPLE_LIMIT) samples.delete(samples.keys().next().value);
    return value;
  } catch (error) {
    samples.delete(key);
    throw error;
  }
}

async function signAt(timestamp) {
  const position = await saturnLongitudeAt(timestamp);
  return Math.floor(position.longitude / 30);
}

async function findSignBoundary(referenceTs, targetSign, direction) {
  let insideTs = referenceTs;
  let outsideTs = null;
  for (let day = SEARCH_STEP_MS / DAY_MS; day <= MAX_SEARCH_DAYS; day += SEARCH_STEP_MS / DAY_MS) {
    const probe = referenceTs + direction * day * DAY_MS;
    const year = new Date(probe).getUTCFullYear();
    if (year < 600 || year > 2999) break;
    if (await signAt(probe) !== targetSign) {
      outsideTs = probe;
      break;
    }
    insideTs = probe;
  }
  if (outsideTs === null) return null;

  let low = Math.min(insideTs, outsideTs);
  let high = Math.max(insideTs, outsideTs);
  const lowIsTarget = (await signAt(low)) === targetSign;
  for (let i = 0; i < 25 && high - low > 1_000; i++) {
    const middle = Math.floor((low + high) / 2);
    const isTarget = (await signAt(middle)) === targetSign;
    if (isTarget === lowIsTarget) low = middle;
    else high = middle;
  }
  return Math.ceil(high / 1_000) * 1_000;
}

export async function calculateSaturnTransitWindow(input = {}) {
  const date = String(input.date || '');
  const time = String(input.time || '12:00:00');
  const timezone = String(input.timezone || '');
  const fallbackOffset = Number(input.utcOffsetMinutes ?? 330);
  let offset = fallbackOffset;
  if (timezone) {
    try { offset = offsetMinutesAt(timezone, date, time.slice(0, 5)); }
    catch (error) { throw new Error('தேர்ந்தெடுத்த இடத்தின் நேர மண்டலத்தைத் தீர்மானிக்க முடியவில்லை.'); }
  }
  const referenceTs = localTimestamp(date, time, offset);
  const janmaValue = input.janmaRasiIndex;
  const janmaRasiIndex = janmaValue === undefined || janmaValue === null
    ? null : Number(janmaValue);
  if (janmaRasiIndex !== null &&
      (!Number.isInteger(janmaRasiIndex) || janmaRasiIndex < 0 || janmaRasiIndex > 11)) {
    throw new RangeError('ஜென்ம ராசி சரியாகத் தேர்ந்தெடுக்கப்படவில்லை.');
  }
  const cacheKey = [date, time, timezone, offset, janmaRasiIndex ?? 'all'].join('|');
  if (windowCache.has(cacheKey)) return windowCache.get(cacheKey);
  const pending = (async () => {
    const current = await saturnLongitudeAt(referenceTs);
    const transitRasiIndex = Math.floor(current.longitude / 30);
    const houseFromMoon = janmaRasiIndex === null
      ? null : mod(transitRasiIndex - janmaRasiIndex, 12) + 1;
    const classification = houseFromMoon === null
      ? null : classifySaturnTransitHouse(houseFromMoon);
    const [startTs, endTs] = await Promise.all([
      findSignBoundary(referenceTs, transitRasiIndex, -1),
      findSignBoundary(referenceTs, transitRasiIndex, 1)
    ]);
    return {
      available: true,
      engine: 'Swiss Ephemeris SWIEPH · Lahiri',
      transitRasiIndex,
      transitRasiTamil: SATURN_RASI_TA[transitRasiIndex],
      transitRasiEnglish: SATURN_RASI_EN[transitRasiIndex],
      longitude: current.longitude,
      retrograde: current.speed < 0,
      janmaRasiIndex,
      houseFromMoon,
      classification,
      affectedJanmaRasis: getSpecialSaturnJanmaRasis(transitRasiIndex),
      period: {
        start: startTs === null ? null : { timestamp: startTs, ...localPartsAt(startTs, timezone, offset) },
        end: endTs === null ? null : { timestamp: endTs, ...localPartsAt(endTs, timezone, offset) }
      }
    };
  })();
  windowCache.set(cacheKey, pending);
  try {
    const value = await pending;
    windowCache.set(cacheKey, Promise.resolve(value));
    while (windowCache.size > 48) windowCache.delete(windowCache.keys().next().value);
    return value;
  } catch (error) {
    windowCache.delete(cacheKey);
    throw error;
  }
}
