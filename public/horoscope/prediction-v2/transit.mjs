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
import { getAshtakavargaTransitStrength } from './ashtakavarga.mjs';
const mod12 = value => ((value % 12) + 12) % 12;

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

function signedAngularDelta(fromLongitude,toLongitude) {
  const delta=mod360(toLongitude-fromLongitude);
  return delta>180?delta-360:delta;
}

function angularProgress(startLongitude,currentLongitude,direction) {
  return direction>0
    ? mod360(currentLongitude-startLongitude)
    : mod360(startLongitude-currentLongitude);
}

function utcParts(milliseconds) {
  const date=new Date(milliseconds);
  return {
    year:date.getUTCFullYear(),
    month:date.getUTCMonth()+1,
    day:date.getUTCDate(),
    hour:date.getUTCHours(),
    minute:date.getUTCMinutes(),
    second:date.getUTCSeconds()+date.getUTCMilliseconds()/1000
  };
}

function swissLongitudeAt(swiss,bodyId,flags,milliseconds) {
  const parts=utcParts(milliseconds);
  const jd=swiss.utcToJd(parts.year,parts.month,parts.day,parts.hour,parts.minute,parts.second);
  if(!Number.isFinite(jd.et)) throw new Error('Swiss Ephemeris returned an invalid JD during ingress refinement.');
  const position=swiss.calc(jd.et,bodyId,flags);
  if(!Number.isFinite(position.longitude)) throw new Error('Swiss Ephemeris returned an invalid longitude during ingress refinement.');
  return mod360(position.longitude);
}

/**
 * Refine a sign crossing inside two daily samples. The search follows the
 * signed angular direction and converges to one-second UTC resolution.
 */
export function refineTransitIngress({
  swiss,bodyId,flags,previousSampleMs,currentSampleMs,
  previousLongitude,currentLongitude,previousSign
}) {
  if(!swiss||typeof swiss.calc!=='function'||typeof swiss.utcToJd!=='function') {
    throw new TypeError('Swiss Ephemeris is required for ingress refinement.');
  }
  if(!(currentSampleMs>previousSampleMs)) throw new RangeError('Ingress bracket must have positive duration.');
  const movement=signedAngularDelta(previousLongitude,currentLongitude);
  if(Math.abs(movement)<1e-9) throw new RangeError('Transit direction is ambiguous inside the ingress bracket.');
  const direction=movement>0?1:-1;
  const boundary=direction>0
    ? mod360((previousSign+1)*30)
    : mod360(previousSign*30);
  const targetProgress=angularProgress(previousLongitude,boundary,direction);
  let low=previousSampleMs;
  let high=currentSampleMs;
  for(let iteration=0;iteration<48&&high-low>1000;iteration++){
    const middle=Math.floor((low+high)/2);
    const longitude=swissLongitudeAt(swiss,bodyId,flags,middle);
    const progress=angularProgress(previousLongitude,longitude,direction);
    if(progress>=targetProgress) high=middle;
    else low=middle;
  }
  return Math.ceil(high/1000)*1000;
}
function signWindow(planet, signIndex, start, end, natalAscSignIndex, source, ashtakavarga, exact = {}) {
  const sign = SIGN_NAMES[signIndex];
  return {
    planet,
    sign,
    house: mod12(signIndex - natalAscSignIndex) + 1,
    start,
    end,
    startUtc:exact.startUtc || null,
    endUtc:exact.endUtc || null,
    endIsHorizonCutoff:exact.endIsHorizonCutoff === true,
    source,
    precision: 'daily-bracketed-ingress-refined-to-one-second',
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
    windowStart: referenceDate,
    windowStartUtc: null,
    previousSampleMs: null,
    previousLongitude: null
  }));

  for (let offset = 0; offset <= days; offset++) {
    const date = dateString(startMs + offset * 86400000);
    const [year, month, day] = date.split('-').map(Number);
    const jd = swiss.utcToJd(year, month, day, 12, 0, 0);
    if (!Number.isFinite(jd.et) || !Number.isFinite(jd.ut)) throw new Error('Swiss Ephemeris returned an invalid transit Julian day.');
    const sampleMs=startMs+offset*86400000+12*3600000;
    for (const track of tracks) {
      const position = swiss.calc(jd.et, track.id, flags);
      if (!Number.isFinite(position.longitude)) throw new Error('Swiss transit longitude unavailable for ' + track.name + '.');
      const nextLongitude=mod360(position.longitude);
      const nextSign = signOf(nextLongitude);
      if (track.currentSign === null) {
        track.currentSign = nextSign;
        track.previousSampleMs=sampleMs;
        track.previousLongitude=nextLongitude;
      } else if (nextSign !== track.currentSign) {
        const ingressMs=refineTransitIngress({
          swiss,bodyId:track.id,flags,
          previousSampleMs:track.previousSampleMs,currentSampleMs:sampleMs,
          previousLongitude:track.previousLongitude,currentLongitude:nextLongitude,
          previousSign:track.currentSign
        });
        const priorEndMs=ingressMs-1000;
        windows.push(signWindow(
          track.name,track.currentSign,track.windowStart,dateString(priorEndMs),ascSign,
          'v2-swiss-ephemeris-exact-ingress',ashtakavarga,
          {startUtc:track.windowStartUtc,endUtc:new Date(ingressMs).toISOString()}
        ));
        track.currentSign=nextSign;
        track.windowStart=dateString(ingressMs);
        track.windowStartUtc=new Date(ingressMs).toISOString();
      }
      track.previousSampleMs=sampleMs;
      track.previousLongitude=nextLongitude;
    }
  }

  for (const track of tracks) {
    windows.push(signWindow(
      track.name,track.currentSign,track.windowStart,endDate,ascSign,
      'v2-swiss-ephemeris-horizon-capped',ashtakavarga,
      {startUtc:track.windowStartUtc,endUtc:new Date(startMs+days*86400000+12*3600000).toISOString(),endIsHorizonCutoff:true}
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
      'v2-swiss-ephemeris-opposite-node',
      ashtakavarga,
      {
        startUtc:rahuWindow.startUtc,
        endUtc:rahuWindow.endUtc,
        endIsHorizonCutoff:rahuWindow.endIsHorizonCutoff
      }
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
      precision: 'daily samples bracket each sign change; ingress UTC timestamp is binary-searched to one-second resolution. Horizon-capped windows are explicitly marked.',
      nodeModel: 'mean lunar node; Ketu is 180 degrees opposite Rahu',
      windowCount: windows.length
    }
  };
}
