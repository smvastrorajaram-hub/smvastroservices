/**
 * V2-owned daily-sampled sidereal transit sign windows.
 * Swiss Ephemeris positions are sampled at 12:00 UTC for every civil date.
 * Ingress dates are therefore day-resolution estimates, not exact ingress times.
 */
const SIGN_NAMES = Object.freeze([
  'Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'
]);
const TRANSIT_BODIES = Object.freeze([
  {name:'Sun', id:0},
  {name:'Moon', id:1},
  {name:'Mercury', id:2},
  {name:'Venus', id:3},
  {name:'Mars', id:4},
  {name:'Jupiter', id:5},
  {name:'Saturn', id:6},
  {name:'Rahu', id:10}
]);
const mod360 = value => ((value % 360) + 360) % 360;
const mod12 = value => ((value % 12) + 12) % 12;
import { getAshtakavargaTransitStrength } from './ashtakavarga.mjs';

function parseDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) throw new RangeError('Transit date must be YYYY-MM-DD.');
  const stamp = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0,10) !== date) {
    throw new RangeError('Invalid transit date.');
  }
  return stamp;
}
function dateString(stamp) {
  return new Date(stamp).toISOString().slice(0,10);
}
function signOf(longitude) {
  return Math.floor(mod360(longitude) / 30);
}
function signWindow(planet, signIndex, start, end, natalAscSignIndex, source, ashtakavarga) {
  const sign = SIGN_NAMES[signIndex];
  return {
    planet,
    sign,
    house: mod12(signIndex - natalAscSignIndex) + 1,
    start,
    end,
    source,
    precision: 'daily-sampled-date',
    ashtakavarga: getAshtakavargaTransitStrength(ashtakavarga, planet, signIndex)
  };
}

export async function buildSwissTransitWindows({
  swiss,
  referenceDate,
  natalAscendantLongitude,
  ashtakavarga = null,
  horizonDays = 365
}) {
  if (!swiss || typeof swiss.calc !== 'function') throw new TypeError('Initialized Swiss Ephemeris provider is required.');
  const startMs = parseDate(referenceDate);
  const days = Number(horizonDays);
  if (!Number.isInteger(days) || days < 30 || days > 1825) {
    throw new RangeError('Transit horizon must be an integer from 30 to 1825 days.');
  }
  const endMs = startMs + days * 86400000;
  const endDate = dateString(endMs);
  const startYear = Number(referenceDate.slice(0,4));
  const endYear = Number(endDate.slice(0,4));
  if (startYear < 600 || endYear > 2999) throw new RangeError('Transit horizon exceeds Swiss Ephemeris supported years.');
  await swiss.ensureEphemerisFilesForDate(referenceDate);
  await swiss.ensureEphemerisFilesForDate(endDate);
  swiss.setSiderealLahiri();
  const flags = swiss.siderealSpeedFlags();
  const ascSign = signOf(natalAscendantLongitude);
  const windows = [];

  const tracks = TRANSIT_BODIES.map(body => ({
    ...body,
    currentSign: null,
    windowStart: referenceDate
  }));

  for (let offset = 0; offset <= days; offset++) {
    const date = dateString(startMs + offset * 86400000);
    const [year, month, day] = date.split('-').map(Number);
    const jd = swiss.utcToJd(year, month, day, 12, 0, 0);
    if (!Number.isFinite(jd.et) || !Number.isFinite(jd.ut)) throw new Error('Swiss Ephemeris returned an invalid transit Julian day.');
    for (const track of tracks) {
      const position = swiss.calc(jd.et, track.id, flags);
      if (!Number.isFinite(position.longitude)) throw new Error('Swiss transit longitude unavailable for ' + track.name + '.');
      const nextSign = signOf(position.longitude);
      if (track.currentSign === null) {
        track.currentSign = nextSign;
      } else if (nextSign !== track.currentSign) {
        const priorEnd = dateString(startMs + (offset - 1) * 86400000);
        windows.push(signWindow(
          track.name, track.currentSign, track.windowStart, priorEnd, ascSign,
          'v2-swiss-ephemeris-daily-sampled',
          ashtakavarga
        ));
        track.currentSign = nextSign;
        track.windowStart = date;
      }
    }
  }

  for (const track of tracks) {
    windows.push(signWindow(
      track.name, track.currentSign, track.windowStart, endDate, ascSign,
      'v2-swiss-ephemeris-daily-sampled',
      ashtakavarga
    ));
  }

  const rahuWindows = windows.filter(window => window.planet === 'Rahu');
  for (const rahuWindow of rahuWindows) {
    const rahuSignIndex = SIGN_NAMES.indexOf(rahuWindow.sign);
    windows.push(signWindow(
      'Ketu',
      mod12(rahuSignIndex + 6),
      rahuWindow.start,
      rahuWindow.end,
      ascSign,
      'v2-swiss-ephemeris-daily-sampled-opposite-node',
      ashtakavarga
    ));
  }

  windows.sort((a,b) => a.start.localeCompare(b.start) || a.planet.localeCompare(b.planet));
  return {
    windows,
    metadata: {
      source: 'Swiss Ephemeris 2.10.03 local .se1',
      referenceDate,
      endDate,
      horizonDays: days,
      samplingTimeUtc: '12:00:00',
      precision: 'daily-sampled-date; exact ingress clock time is not calculated',
      nodeModel: 'mean lunar node; Ketu is 180 degrees opposite Rahu',
      windowCount: windows.length
    }
  };
}
