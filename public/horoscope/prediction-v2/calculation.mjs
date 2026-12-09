/**
 * Independent V2 chart calculation boundary.
 * Runtime imports only the low-level local Swiss Ephemeris WASM provider and
 * the timezone offset resolver. It does not call V1 or the production chart
 * orchestration / prediction renderer.
 */
import createSMVSwissEph from '../offline/vendor/smv-swisseph-local.mjs';
import { offsetMinutesAt } from '../offline/places/timezone.mjs';
import { buildVargaChart, VARGA_DIVISIONS, VARGA_NAMES, VARGA_METHODS } from './varga.mjs';
import { buildVimshottariPeriods } from './dasha.mjs';
import { buildSwissTransitWindows } from './transit.mjs';
import { buildAshtakavarga } from './ashtakavarga.mjs';
import { calculatePredictionV2Strength } from './strength.mjs';

const SIGN_NAMES = Object.freeze([
  'Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'
]);
const SIGN_LORDS = Object.freeze([
  'Mars','Venus','Mercury','Moon','Sun','Mercury',
  'Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'
]);
const PLANETS = Object.freeze([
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
const signIndexOf = longitude => Math.floor(mod360(longitude) / 30);

function validDate(value, label) {
  const text = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new RangeError(label + ' must use YYYY-MM-DD.');
  const ms = Date.parse(text + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== text) {
    throw new RangeError(label + ' is not a valid Gregorian date.');
  }
  const year = Number(text.slice(0,4));
  if (year < 600 || year > 2999) throw new RangeError(label + ' is outside Swiss Ephemeris years 600–2999.');
  return text;
}
function parseTime(value) {
  const match = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(String(value || ''));
  if (!match || Number(match[1]) > 23) throw new RangeError('Birth time must use HH:MM or HH:MM:SS.');
  return {
    text: String(match[1]).padStart(2,'0') + ':' + match[2] + ':' + (match[3] || '00'),
    hour: Number(match[1]),
    minute: Number(match[2]),
    second: Number(match[3] || 0)
  };
}
function resolveBirthInstant(date, time, timezone, explicitOffset) {
  const offset = explicitOffset === null || explicitOffset === undefined || explicitOffset === ''
    ? offsetMinutesAt(timezone, date, time.text)
    : Number(explicitOffset);
  if (!Number.isFinite(offset) || offset < -720 || offset > 840) throw new RangeError('Birth UTC offset is invalid.');
  const [year, month, day] = date.split('-').map(Number);
  const localWall = Date.UTC(year, month - 1, day, time.hour, time.minute, time.second);
  const utc = new Date(localWall - offset * 60000);
  if (!Number.isFinite(+utc)) throw new RangeError('Birth UTC instant could not be resolved.');
  return {
    offsetMinutes: offset,
    utcMilliseconds: +utc,
    utcDateTime: utc.toISOString(),
    utcParts: {
      year: utc.getUTCFullYear(),
      month: utc.getUTCMonth() + 1,
      day: utc.getUTCDate(),
      hour: utc.getUTCHours(),
      minute: utc.getUTCMinutes(),
      second: utc.getUTCSeconds()
    }
  };
}
function houseFromCusps(longitude, cusps) {
  const value = mod360(longitude);
  const epsilon = 1e-7;
  for (let index = 0; index < 12; index++) {
    const cusp = mod360(cusps[index]);
    const distance = Math.abs(((value - cusp + 540) % 360) - 180);
    if (distance <= epsilon) return null;
  }
  for (let index = 0; index < 12; index++) {
    const start = mod360(cusps[index]);
    const end = mod360(cusps[(index + 1) % 12]);
    const span = mod360(end - start);
    const position = mod360(value - start);
    if (position < span) return index + 1;
  }
  return null;
}
function buildD1Houses(planets, sripatiCusps, madhyaCusps) {
  return Array.from({length:12}, (_, index) => {
    const number = index + 1;
    const signIndex = signIndexOf(madhyaCusps[index]);
    const lord = SIGN_LORDS[signIndex];
    const lordPlanet = planets.find(planet => planet.name === lord);
    return {
      number,
      sign: SIGN_NAMES[signIndex],
      lord,
      lordHouse: lordPlanet?.house ?? null,
      occupants: planets.filter(planet => planet.house === number).map(planet => planet.name),
      startLongitude: Number(mod360(sripatiCusps[index]).toFixed(8)),
      middleLongitude: Number(mod360(madhyaCusps[index]).toFixed(8)),
      polarity: 'neutral'
    };
  });
}
function validateSwissPosition(position, label) {
  if (!position || !Number.isFinite(position.longitude) || !Number.isFinite(position.speed)) {
    throw new Error('Swiss Ephemeris returned an invalid position for ' + label + '.');
  }
  if (position.ephemeris !== 'SWIEPH') throw new Error('V2 refuses non-Swiss ephemeris fallback for ' + label + '.');
}

export async function calculatePredictionV2Input(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('Birth data must be an object.');
  const birthDate = validDate(raw.birthDate ?? raw.date, 'Birth date');
  const referenceDate = validDate(raw.referenceDate ?? new Date().toISOString().slice(0,10), 'Reference date');
  const time = parseTime(raw.birthTime ?? raw.time);
  const latitude = Number(raw.latitude ?? raw.lat);
  const longitude = Number(raw.longitude ?? raw.lon);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new RangeError('Latitude must be between -90 and 90.');
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new RangeError('Longitude must be between -180 and 180.');
  const timezone = String(raw.timezone ?? raw.timeZone ?? 'Asia/Kolkata').trim();
  if (!timezone) throw new RangeError('A verified IANA birth timezone is required.');
  const birthInstant = resolveBirthInstant(birthDate, time, timezone, raw.utcOffsetMinutes);

  const swiss = await createSMVSwissEph({initialDate:birthDate});
  await swiss.ensureEphemerisFilesForDate(birthDate);
  swiss.setSiderealLahiri();
  const birthJd = swiss.utcToJd(
    birthInstant.utcParts.year,
    birthInstant.utcParts.month,
    birthInstant.utcParts.day,
    birthInstant.utcParts.hour,
    birthInstant.utcParts.minute,
    birthInstant.utcParts.second
  );
  if (!Number.isFinite(birthJd.et) || !Number.isFinite(birthJd.ut)) throw new Error('Swiss Ephemeris returned an invalid birth Julian day.');
  const flags = swiss.siderealSpeedFlags();

  const positions = [];
  for (const body of PLANETS) {
    const position = swiss.calc(birthJd.et, body.id, flags);
    validateSwissPosition(position, body.name);
    positions.push({
      name: body.name,
      longitude: Number(mod360(position.longitude).toFixed(8)),
      speed: Number(position.speed.toFixed(8)),
      retrograde: position.speed < 0,
      polarity: 'neutral',
      sign: SIGN_NAMES[signIndexOf(position.longitude)],
      house: null,
      eclipticLatitude: Number(position.latitude.toFixed(8)),
      ephemeris: position.ephemeris
    });
  }
  const rahu = positions.find(planet => planet.name === 'Rahu');
  positions.push({
    name:'Ketu',
    longitude:Number(mod360(rahu.longitude + 180).toFixed(8)),
    speed:rahu.speed,
    retrograde:rahu.retrograde,
    polarity:'neutral',
    sign:SIGN_NAMES[signIndexOf(rahu.longitude + 180)],
    house:null,
    eclipticLatitude:null,
    ephemeris:'SWIEPH'
  });

  const sripati = swiss.houses(birthJd.ut, latitude, longitude, 'S');
  const madhya = swiss.houses(birthJd.ut, latitude, longitude, 'O');
  if (!Number.isFinite(sripati.ascendant) || sripati.cusps.length !== 12 || madhya.cusps.length !== 12) {
    throw new Error('Swiss Ephemeris failed to return complete Sripati house cusps and Lagna.');
  }
  const ascendantLongitude = mod360(sripati.ascendant);
  for (const planet of positions) planet.house = houseFromCusps(planet.longitude, sripati.cusps);
  const d1Houses = buildD1Houses(positions, sripati.cusps, madhya.cusps);
  const d1 = {
    lagna: {
      longitude:Number(ascendantLongitude.toFixed(8)),
      sign:SIGN_NAMES[signIndexOf(ascendantLongitude)],
      signIndex:signIndexOf(ascendantLongitude),
      house:1
    },
    planets:positions,
    houses:d1Houses,
    aspects:[]
  };
  const ashtakavarga = buildAshtakavarga(d1);

  const vargas = Object.create(null);
  for (const division of VARGA_DIVISIONS) {
    const key = 'D' + division;
    vargas[key] = buildVargaChart(positions, ascendantLongitude, division);
  }

  const dasha = buildVimshottariPeriods({
    moonLongitude:positions.find(planet => planet.name === 'Moon').longitude,
    birthUtcMilliseconds:birthInstant.utcMilliseconds
  });
  const horizonDays = Number(raw.transitHorizonDays ?? 365);
  const transit = await buildSwissTransitWindows({
    swiss,
    referenceDate,
    natalAscendantLongitude:ascendantLongitude,
    ashtakavarga,
    horizonDays
  });
  const ayanamsaDegrees = swiss.ayanamsa(birthJd.ut);
  if (!Number.isFinite(ayanamsaDegrees)) throw new Error('Swiss Ephemeris Lahiri ayanamsa is unavailable.');

  const context = {
    language:String(raw.language || 'ta') === 'en' ? 'en' : 'ta',
    birthPlace:String(raw.birthPlace || raw.place || ''),
    age:Math.max(0, Number(referenceDate.slice(0,4)) - Number(birthDate.slice(0,4)))
  };
  const input = {
    birthDate,
    referenceDate,
    context,
    chart:d1,
    vargas,
    ashtakavarga,
    dashas:dasha.periods,
    transits:transit.windows
  };
  // Independent, raw-birth BPHS sidecar. No V1 chart/report payload enters
  // this calculation. It is retained as non-directional strength context.
  let strengths = null;
  let strengthError = null;
  try {
    strengths = await calculatePredictionV2Strength({
      birthDate,
      birthTime:time.text,
      latitude,
      longitude,
      timezone,
      utcOffsetMinutes:birthInstant.offsetMinutes
    }, d1);
  } catch (error) {
    strengthError = error?.message || String(error);
    input.warnings = ['BPHS strength sidecar unavailable: ' + strengthError];
  }
  input.strengths = strengths;
  const metadata = {
    engine:'Swiss Ephemeris WASM 2.10.03',
    ephemeris:'SWIEPH local .se1',
    siderealMode:'Lahiri',
    ayanamsaDegrees:Number(ayanamsaDegrees.toFixed(8)),
    houseSystem:'Sripati',
    housePlacement:'Swiss sidereal Sripati cusp intervals; exact cusp placements remain unassigned',
    nodeModel:'Mean Rahu; Ketu exactly opposite',
    birthUtcDateTime:birthInstant.utcDateTime,
    utcOffsetMinutes:birthInstant.offsetMinutes,
    julianDayUt:Number(birthJd.ut.toFixed(8)),
    julianDayEt:Number(birthJd.et.toFixed(8)),
    ephemerisFiles:swiss.loadedEphemerisFiles,
    vargaDivisions:['D1', ...VARGA_DIVISIONS.map(value => 'D' + value)],
    vargaNames:VARGA_NAMES,
    vargaMethods:VARGA_METHODS,
    dasha:dasha.metadata,
    transit:transit.metadata,
    ashtakavarga:{
      method:ashtakavarga.method,
      planetTotals:ashtakavarga.planetTotals,
      totalBindus:ashtakavarga.totalBindus,
      sarvashtakavarga:ashtakavarga.sarvashtakavarga
    },
    strength:{
      available:Boolean(strengths?.available),
      chartAligned:Boolean(strengths?.chartAlignment?.aligned),
      maxDifferenceDegrees:strengths?.chartAlignment?.maxDifferenceDegrees ?? null,
      shadbalaPlanetCount:Object.values(strengths?.shadbala || {}).filter(row=>row.available).length,
      bhavaBalaHouseCount:(strengths?.bhavaBala?.rows || []).filter(row=>row.available).length,
      classicalCertified:false,
      strengthCreatesEventPolarity:false,
      error:strengthError
    },
    independentlyCalculatedByV2:true,
    usesV1CalculationOrNarrative:false
  };
  return {input, metadata, swiss, strengths};
}
