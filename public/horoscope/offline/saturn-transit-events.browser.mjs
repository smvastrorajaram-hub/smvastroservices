import { getSwe, C } from './wasm-provider.mjs';
import {utcMillisFromParts} from './civil-date.browser.mjs';

const DAY = 86_400_000;
const STEP = DAY;
// Atichara is an explicit computational definition: direct apparent
// geocentric speed greater than Saturn's mean daily angular motion.
const SATURN_MEAN_DAILY_MOTION = 360 / (29.4571 * 365.2422);
// Brihat Parashara Hora Shastra, chapter 92, verse 2: Saturn 15 degrees.
const ASTA_ORB_DEGREES = 15;
const mod = (n, d) => ((n % d) + d) % d;
const angle = (a, b) => Math.abs(mod(a - b + 180, 360) - 180);
const sweByYear = new Map();
const sampleCache = new Map();

async function providerFor(timestamp) {
  const date = new Date(timestamp).toISOString().slice(0, 10);
  const year = date.slice(0, 4);
  if (!sweByYear.has(year)) sweByYear.set(year, getSwe({ date }));
  try { return await sweByYear.get(year); }
  catch (error) { sweByYear.delete(year); throw error; }
}

async function stateAt(timestamp) {
  const key = String(Math.round(timestamp / 1000));
  if (sampleCache.has(key)) return sampleCache.get(key);
  const utc = new Date(Number(key) * 1000);
  const year = utc.getUTCFullYear();
  if (year < 0 || year > 3000) throw new RangeError('சனி கோச்சாரக் கணக்கீடு 0000–3000 ஆண்டுகளுக்குள் மட்டுமே கிடைக்கும்.');
  const swe = await providerFor(timestamp);
  swe.setSiderealLahiri();
  const jd = swe.utcToJd(
    year, utc.getUTCMonth() + 1, utc.getUTCDate(),
    utc.getUTCHours(), utc.getUTCMinutes(),
    utc.getUTCSeconds() + utc.getUTCMilliseconds() / 1000
  );
  if (!Number.isFinite(Number(jd?.et))) throw new Error('Swiss Ephemeris Julian Day கிடைக்கவில்லை.');
  const flags = 2 | 256 | 65536;
  const saturn = swe.calc(jd.et, C.SATURN, flags);
  const sun = swe.calc(jd.et, C.SUN, flags);
  if (!saturn || !sun || !Number.isFinite(Number(saturn.longitude)) ||
      !Number.isFinite(Number(saturn.speed)) || !Number.isFinite(Number(sun.longitude)) ||
      (Number(saturn.retFlag) & 2) !== 2 || (Number(sun.retFlag) & 2) !== 2) {
    throw new Error('Swiss Ephemeris Lahiri சனி–சூரிய நிலைகளை உறுதிப்படுத்த முடியவில்லை.');
  }
  const value = {
    timestamp: Number(key) * 1000,
    longitude: mod(Number(saturn.longitude), 360),
    speed: Number(saturn.speed),
    sunLongitude: mod(Number(sun.longitude), 360),
    sunDistance: angle(Number(saturn.longitude), Number(sun.longitude))
  };
  sampleCache.set(key, value);
  if (sampleCache.size > 5000) sampleCache.delete(sampleCache.keys().next().value);
  return value;
}

async function bisectBoundary(left, right, kind) {
  let a = left.timestamp, b = right.timestamp;
  const inside = state => kind === 'retrograde'
    ? state.speed < 0
    : kind === 'asta'
      ? state.sunDistance <= ASTA_ORB_DEGREES
      : state.speed > SATURN_MEAN_DAILY_MOTION;
  const leftSide = inside(left);
  for (let i = 0; i < 32 && b - a > 1000; i++) {
    const mid = Math.floor((a + b) / 2);
    if (inside(await stateAt(mid)) === leftSide) a = mid;
    else b = mid;
  }
  return Math.round((a + b) / 2000) * 1000;
}

function timestampLabel(timestamp) {
  const d = new Date(timestamp);
  return String(d.getDate()).padStart(2, '0') + '/' +
    String(d.getMonth() + 1).padStart(2, '0') + '/' +
    String(d.getFullYear()).padStart(4, '0') + ' ' +
    String(d.getHours()).padStart(2, '0') + ':' +
    String(d.getMinutes()).padStart(2, '0');
}

export async function calculateSaturnTransitEvents({ startTimestamp, endTimestamp } = {}) {
  const start = Number(startTimestamp), end = Number(endTimestamp);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
    throw new RangeError('சனி கோச்சார நிகழ்வுகளுக்கான கால எல்லை சரியாக இல்லை.');
  }
  if (new Date(start).getUTCFullYear() < 0 || new Date(end).getUTCFullYear() > 3000) {
    throw new RangeError('சனி கோச்சாரக் கணக்கீடு 0000–3000 ஆண்டுகளுக்குள் மட்டுமே கிடைக்கும்.');
  }

  // Include a margin so an Ativakra speed peak is not missed merely because
  // the retrograde interval began shortly before the selected Saturn period.
  const scanStart = Math.max(utcMillisFromParts(0, 1, 1), start - 200 * DAY);
  const scanEnd = Math.min(utcMillisFromParts(3001, 1, 1) - 1, end + 200 * DAY);
  const points = [];
  for (let t = scanStart; t < scanEnd; t += STEP) points.push(await stateAt(t));
  points.push(await stateAt(scanEnd));

  const events = [];
  const add = (type, timestamp, extra = {}) => {
    if (timestamp >= start && timestamp <= end) events.push({ type, timestamp, ...extra });
  };

  let retroStart = points[0].speed < 0 ? scanStart : null;
  let retroPeak = retroStart === null ? null : points[0].timestamp;
  let retroPeakSpeed = retroStart === null ? 0 : points[0].speed;
  let astaStart = points[0].sunDistance <= ASTA_ORB_DEGREES ? scanStart : null;
  let aticharaStart = points[0].speed > SATURN_MEAN_DAILY_MOTION ? scanStart : null;

  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1], current = points[i];

    if (current.speed < 0 && (retroPeak === null || current.speed < retroPeakSpeed)) {
      retroPeak = current.timestamp;
      retroPeakSpeed = current.speed;
    }
    if ((previous.speed < 0) !== (current.speed < 0)) {
      const boundary = await bisectBoundary(previous, current, 'retrograde');
      if (current.speed < 0) {
        retroStart = boundary;
        retroPeak = current.timestamp;
        retroPeakSpeed = current.speed;
        add('வக்கிர ஸ்தம்பனம் · வக்கிரத் தொடக்கம்', boundary);
      } else {
        add('மார்கி ஸ்தம்பனம் · வக்கிர முடிவு', boundary);
        if (retroStart !== null && retroPeak !== null) {
          add('அதிவக்கிரம் · அதிகபட்ச பின்னோக்கிய வேகம்', retroPeak, { speed: retroPeakSpeed });
        }
        retroStart = null;
        retroPeak = null;
        retroPeakSpeed = 0;
      }
    }

    if ((previous.sunDistance <= ASTA_ORB_DEGREES) !== (current.sunDistance <= ASTA_ORB_DEGREES)) {
      const boundary = await bisectBoundary(previous, current, 'asta');
      if (current.sunDistance <= ASTA_ORB_DEGREES) {
        astaStart = boundary;
        add('அஸ்தமனம் தொடக்கம்', boundary);
      } else {
        if (astaStart !== null) add('அஸ்தமனம் முடிவு', boundary);
        astaStart = null;
      }
    }

    const wasAtichara = previous.speed > SATURN_MEAN_DAILY_MOTION;
    const isAtichara = current.speed > SATURN_MEAN_DAILY_MOTION;
    if (wasAtichara !== isAtichara) {
      const boundary = await bisectBoundary(previous, current, 'atichara');
      if (isAtichara) {
        aticharaStart = boundary;
        add('அதிசாரத் தொடக்கம்', boundary);
      } else {
        if (aticharaStart !== null) add('அதிசார முடிவு', boundary);
        aticharaStart = null;
      }
    }
  }

  if (retroStart !== null && retroPeak !== null) {
    add('அதிவக்கிரம் · அதிகபட்ச பின்னோக்கிய வேகம்', retroPeak, { speed: retroPeakSpeed });
  }
  events.sort((a, b) => a.timestamp - b.timestamp);
  const now = Math.min(Math.max(Date.now(), start), end);
  return {
    available: true,
    engine: 'Swiss Ephemeris SWIEPH · Lahiri',
    astaOrbDegrees: ASTA_ORB_DEGREES,
    aticharaThresholdDegreesPerDay: SATURN_MEAN_DAILY_MOTION,
    aticharaDefinition: 'Direct apparent geocentric speed greater than Saturn mean daily angular motion; operational definition, not a universal classical threshold.',
    events: events.map(item => ({ ...item, dateTime: timestampLabel(item.timestamp) })),
    current: await stateAt(now)
  };
}
