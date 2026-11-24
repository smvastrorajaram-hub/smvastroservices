/**
 * TRUE BPHS SHADBALA — production browser engine.
 *
 * Astronomy:
 *   - Swiss Ephemeris 2.10.03 SWIEPH `.se1` files covering civil years 600–2999.
 *   - Swiss apparent geocentric true ecliptic-of-date positions for the seven chart grahas; not used for five-graha Cheshta.
 *   - Equatorial-of-date declinations, solar time and house cusps from Swiss.
 *   - Rahu uses Swiss Ephemeris SE_MEAN_NODE; Ketu is exactly +180 degrees.
 *   - Both node positions are rotated into the same Effective Lahiri sidereal frame.
 *
 * Cheshta:
 *   - Five-graha Cheshta uses Swiss geocentric TRUEPOS longitude from SWIEPH .se1.
 *   - Five-graha Mean / True / Sheeghroccheya are all expressed in the
 *     existing same-epoch Effective Lahiri sidereal ecliptic-of-date frame.
 *   - Saura Mean / Sheeghroccheya source values are transferred from their
 *     native source frame using the existing Burgess/IAU76 and Lahiri offsets.
 *   - Swiss geocentric TRUEPOS tropical True is rotated with that same Lahiri offset.
 *
 * BPHS calculation:
 *   - Seven grahas × six Bala components.
 *   - BPHS Ch27 v19 Drig aggregation.
 *   - BPHS II Ch79 v9 defines Graha Yuddha eligibility and its winner.
 *   - BPHS I Ch27 v20 defines the Shadbala-difference adjustment magnitude.
 *   - Same-hemisphere, zero-latitude, and overlapping multi-pair cases remain
 *     unresolved where the BPHS pairwise rule does not determine one result.
 *
 * Browser production build: local Swiss `.se1` files; no Moshier or other ephemeris fallback.
 */
import { getSwe, C as SWISS } from './wasm-provider.mjs';

import {
  SHADBALA_NATURAL,
  sthanaClassical,
  pakshaBala,
  ayanaBala,
  drikBalaDiagnostic,
  traditionalAharganaLords,
  bphsHoraIndexFromSunriseInterval
} from './true-bphs-components.browser.mjs';
import { offsetMinutesAt } from './places/timezone.mjs';
import {
  sauraFivePlanetCheshtaInputs
} from './saura-classical-mean-motion.browser.mjs';
import { BPHS_CHESHTA_INPUT_CONTRACT } from './bphs-cheshta-input-audit.browser.mjs';
import {
  bphsCheshtaFromOrbitalElements
} from './bphs-swiss-solar-cheshta.browser.mjs';
import {
  bphsGrahaYuddhaFromBaselines
} from './bphs-shadbala-rectification.browser.mjs';
import { resolveBphsGrahaYuddha } from './bphs-graha-yuddha.browser.mjs';
import {
  effectiveLahiriSiderealOffsetDegrees,
  sauraNativeOffsetDegreesFromBurgessIau76,
  transferSauraMeanToEffectiveLahiri
} from './effective-lahiri-frame.browser.mjs';


const SE_SUN=SWISS.SUN, SE_MOON=SWISS.MOON, SE_MERCURY=SWISS.MERCURY,
  SE_VENUS=SWISS.VENUS, SE_MARS=SWISS.MARS, SE_JUPITER=SWISS.JUPITER,
  SE_SATURN=SWISS.SATURN;
const SEFLG_SWIEPH=2, SEFLG_SPEED=256, SEFLG_EQUATORIAL=2048;
function julday(year,month,day,hour=0){
  let y=Number(year),m=Number(month);
  if(m<=2){y-=1;m+=12;}
  const a=Math.floor(y/100),b=2-a+Math.floor(a/4);
  return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+
    Number(day)+b-1524.5+Number(hour)/24;
}
const DAY_MS = 86400000;
const JD_UNIX_EPOCH = 2440587.5;
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const YEAR_MIN = 600;
const YEAR_MAX = 2999;
const FRAME_ID = 'SWISS_EPHEMERIS_TRUE_ECLIPTIC_OF_DATE_EFFECTIVE_LAHIRI_V1';
const CHESHTA_FRAME_ID = FRAME_ID;
const SEFLG_TRUEPOS = 16;
const EQUATORIAL_FRAME_ID = 'SWISS_TRUE_EQUATOR_OF_DATE_V1';
const SOLAR_HORIZON_DEGREES = -0.8333;

const BODY_ROWS = Object.freeze([
  ['சூரியன்', 'Sun', SE_SUN],
  ['சந்திரன்', 'Moon', SE_MOON],
  ['செவ்வாய்', 'Mars', SE_MARS],
  ['புதன்', 'Mercury', SE_MERCURY],
  ['குரு', 'Jupiter', SE_JUPITER],
  ['சுக்கிரன்', 'Venus', SE_VENUS],
  ['சனி', 'Saturn', SE_SATURN]
]);
const FIVE_ROWS = Object.freeze([
  ['செவ்வாய்', 'Mars'],
  ['புதன்', 'Mercury'],
  ['குரு', 'Jupiter'],
  ['சுக்கிரன்', 'Venus'],
  ['சனி', 'Saturn']
]);
const BPHS_PLANETS = Object.freeze([
  'சூரியன்', 'சந்திரன்', 'செவ்வாய்', 'புதன்', 'குரு', 'சுக்கிரன்', 'சனி'
]);
const BPHS_REQUIRED_VIRUPA = Object.freeze({
  'சூரியன்':390, 'சந்திரன்':360, 'செவ்வாய்':300, 'புதன்':420,
  'குரு':390, 'சுக்கிரன்':330, 'சனி':300
});
const DIG_IDEAL_HOUSE = Object.freeze({
  'சூரியன்':10, 'செவ்வாய்':10, 'சந்திரன்':4, 'சுக்கிரன்':4,
  'குரு':1, 'புதன்':1, 'சனி':7
});
const DAYTIME_GRAHAS = new Set(['சூரியன்','குரு','சுக்கிரன்']);
const HORA_ORDER = Object.freeze(['சூரியன்','சுக்கிரன்','புதன்','சந்திரன்','சனி','குரு','செவ்வாய்']);
const TRIBHAGA_DAY = Object.freeze(['புதன்','சூரியன்','சனி']);
const TRIBHAGA_NIGHT = Object.freeze(['சந்திரன்','சுக்கிரன்','செவ்வாய்']);
const TAMIL_TO_ENGLISH = Object.freeze({
  'சூரியன்':'Sun','சந்திரன்':'Moon','செவ்வாய்':'Mars','புதன்':'Mercury',
  'குரு':'Jupiter','சுக்கிரன்':'Venus','சனி':'Saturn'
});

const norm360 = value => ((value % 360) + 360) % 360;
const norm24 = value => ((value % 24) + 24) % 24;
const signedAngle = (a,b) => ((a-b+540)%360)-180;
const circularDistance = (a,b) => Math.abs(signedAngle(a,b));
const round3 = value => Math.round((value + Number.EPSILON) * 1000) / 1000;
const finite = value => typeof value === 'number' && Number.isFinite(value);
const jdFromUtcMs = value => value / DAY_MS + JD_UNIX_EPOCH;

function fail(message) {
  throw new Error('[TRUE_BPHS_SHADBALA] ' + message);
}
function validateCivilInput({date,time,latitude,longitude,timeZone,utcOffsetMinutes}={}) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
  const clock = /^(\d{2}):([0-5]\d)$/.exec(String(time || ''));
  if (!match || !clock) throw new RangeError('Birth date YYYY-MM-DD and local time HH:mm are required');
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const hour = Number(clock[1]), minute = Number(clock[2]);
  const civil = new Date(Date.UTC(year,month-1,day));
  if (year < YEAR_MIN || year > YEAR_MAX ||
      civil.getUTCFullYear() !== year || civil.getUTCMonth() !== month-1 ||
      civil.getUTCDate() !== day) {
    throw new RangeError('TRUE BPHS Swiss engine supports Gregorian natal dates 600–2999');
  }
  if (hour > 23) throw new RangeError('Birth time hour must be 00–23');
  if (!finite(latitude) || latitude < -90 || latitude > 90 ||
      !finite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError('Finite latitude and east-positive longitude are required');
  }
  let offset = utcOffsetMinutes;
  if (!finite(offset)) {
    if (typeof timeZone !== 'string' || !timeZone.trim()) {
      throw new TypeError('Supply an IANA timeZone or an exact utcOffsetMinutes');
    }
    offset = offsetMinutesAt(timeZone,date,time);
  }
  if (!finite(offset) || Math.abs(offset) > 14*60) {
    throw new RangeError('UTC offset is outside the supported civil-time range');
  }
  const localMs = Date.UTC(year,month-1,day,hour,minute,0,0);
  const utcMs = localMs - offset*60000;
  return Object.freeze({
    year,date,time,hour,minute,latitude,longitude,
    timeZone:timeZone || null,utcOffsetMinutes:offset,
    utcMs,jdUt:jdFromUtcMs(utcMs)
  });
}
function previousCivilDate(date) {
  const [y,m,d]=date.split('-').map(Number);
  const dt=new Date(Date.UTC(y,m-1,d)-DAY_MS);
  return dt.toISOString().slice(0,10);
}
function midpointArc(a,b) {
  return norm360(a + norm360(b-a)/2);
}
function housePlacement(longitude,arambhaCusps) {
  const x=norm360(longitude);
  // Exact Sripati Arambha boundary is Bhava Sandhi. Do not silently assign
  // that graha to either house: the positional Sthana calculation must stop.
  for(let i=0;i<12;i++) {
    const distance=circularDistance(x,arambhaCusps[i]);
    if(distance<=1e-7) return null;
  }
  for(let i=0;i<12;i++) {
    const start=arambhaCusps[i], end=arambhaCusps[(i+1)%12];
    const span=norm360(end-start), position=norm360(x-start);
    if(position < (span < 1e-10 ? 360 : span)) return i+1;
  }
  return null;
}
function createSripatiCusps(madhyaCusps) {
  if(!Array.isArray(madhyaCusps)||madhyaCusps.length!==12||
     madhyaCusps.some(value=>!finite(value))) {
    throw new TypeError('Swiss Porphyry Bhava Madhya must contain twelve finite cusps');
  }
  const arambha=madhyaCusps.map((current,index)=>
    midpointArc(madhyaCusps[(index+11)%12],current));
  return {madhya:[...madhyaCusps].map(norm360),arambha};
}
function requiredPosition(result,label) {
  if (!result || typeof result !== 'object' || 'error' in result) {
    fail(label + ' unavailable: ' + String(result?.error || 'Swiss returned no position'));
  }
  for (const field of ['longitude','latitude','distance','longitudeSpeed','latitudeSpeed','distanceSpeed']) {
    if (!finite(result[field])) fail(label + ' has invalid ' + field);
  }
  return result;
}
function localHourAngleDegrees(armc,solarRightAscension) {
  return signedAngle(armc,solarRightAscension);
}
function apparentSolarAltitudeDegrees(jdUt,latitude,swiss) {
  const deltaTSeconds=swiss.eph.deltat(jdUt)*86400;
  const jdTt=jdUt+deltaTSeconds/86400;
  const sun=requiredPosition(
    swiss.eph.calc(jdTt,SE_SUN,SEFLG_EQUATORIAL),
    'Sun equatorial position at JDUT '+jdUt
  );
  const houses=swiss.eph.houses(jdUt,latitude,swiss.longitude,'O');
  const hourAngle=localHourAngleDegrees(houses.armc,sun.longitude)*RAD;
  const phi=latitude*RAD, declination=sun.latitude*RAD;
  const sine=Math.sin(phi)*Math.sin(declination) +
    Math.cos(phi)*Math.cos(declination)*Math.cos(hourAngle);
  return {
    altitude:Math.asin(Math.max(-1,Math.min(1,sine)))*DEG,
    rightAscension:sun.longitude,
    declination:sun.latitude,
    armc:houses.armc
  };
}
function rootSolarCrossing(a,b,rising,latitude,swiss) {
  let lo=a,hi=b;
  for(let i=0;i<32;i++) {
    const mid=(lo+hi)/2;
    const value=apparentSolarAltitudeDegrees(mid,latitude,swiss).altitude-SOLAR_HORIZON_DEGREES;
    if ((rising && value>=0) || (!rising && value<=0)) hi=mid;
    else lo=mid;
  }
  return (lo+hi)/2;
}
function findSolarEvents(birthJdUt,latitude,swiss) {
  const start=birthJdUt-1.55, stop=birthJdUt+1.55, step=20/1440;
  const events=[];
  let previousJd=start;
  let previous=apparentSolarAltitudeDegrees(previousJd,latitude,swiss).altitude-SOLAR_HORIZON_DEGREES;
  for(let currentJd=start+step;currentJd<=stop+step/2;currentJd+=step) {
    const bounded=Math.min(currentJd,stop);
    const current=apparentSolarAltitudeDegrees(bounded,latitude,swiss).altitude-SOLAR_HORIZON_DEGREES;
    if(previous<0 && current>=0) {
      events.push({kind:'sunrise',jdUt:rootSolarCrossing(previousJd,bounded,true,latitude,swiss)});
    } else if(previous>0 && current<=0) {
      events.push({kind:'sunset',jdUt:rootSolarCrossing(previousJd,bounded,false,latitude,swiss)});
    }
    previousJd=bounded;
    previous=current;
    if(bounded>=stop) break;
  }
  events.sort((a,b)=>a.jdUt-b.jdUt);
  return events;
}
function calculateTemporalContext(birth,swiss) {
  const events=findSolarEvents(birth.jdUt,birth.latitude,swiss);
  const rises=events.filter(row=>row.kind==='sunrise');
  const sets=events.filter(row=>row.kind==='sunset');
  const lastRise=rises.filter(row=>row.jdUt<=birth.jdUt).at(-1);
  const nextRise=rises.find(row=>row.jdUt>birth.jdUt);
  if(!lastRise||!nextRise) {
    fail('Could not bracket the birth instant with Swiss apparent solar rises; polar/no-rise dates are withheld');
  }
  const sunset=sets.find(row=>row.jdUt>lastRise.jdUt && row.jdUt<nextRise.jdUt);
  if(!sunset) fail('Could not find the sunset between consecutive Swiss sunrises');
  const day=birth.jdUt>=lastRise.jdUt && birth.jdUt<sunset.jdUt;
  // BPHS Kala Bala: the full sunrise-to-next-sunrise interval is 24 equal Horas.
  // Day/night splitting remains only for Tribhaga Bala below.
  const horaStep=bphsHoraIndexFromSunriseInterval(
    birth.jdUt,lastRise.jdUt,nextRise.jdUt
  );
  const solarCalendarDay=day || birth.jdUt>=sunset.jdUt
    ?birth.date:previousCivilDate(birth.date);
  const owners=traditionalAharganaLords(solarCalendarDay);
  let tribhagaIndex;
  if(day) {
    tribhagaIndex=Math.max(0,Math.min(2,
      Math.floor(3*(birth.jdUt-lastRise.jdUt)/(sunset.jdUt-lastRise.jdUt))));
  } else {
    tribhagaIndex=Math.max(0,Math.min(2,
      Math.floor(3*(birth.jdUt-sunset.jdUt)/(nextRise.jdUt-sunset.jdUt))));
  }
  const horaLord=HORA_ORDER[
    (HORA_ORDER.indexOf(owners.dinaLord)+horaStep)%7
  ];
  const tribhagaLord=(day?TRIBHAGA_DAY:TRIBHAGA_NIGHT)[tribhagaIndex];
  const deltaTSeconds=swiss.eph.deltat(birth.jdUt)*86400;
  const sunEq=requiredPosition(
    swiss.eph.calc(birth.jdUt+deltaTSeconds/86400,SE_SUN,SEFLG_EQUATORIAL),
    'Sun equatorial birth position'
  );
  const localHouses=swiss.eph.houses(
    birth.jdUt,birth.latitude,birth.longitude,'O'
  );
  const apparentSolarHour=norm24(
    12+localHourAngleDegrees(localHouses.armc,sunEq.longitude)/15
  );
  return Object.freeze({
    solarCalendarDay,day,night:!day,tribhagaIndex,horaStep,
    apparentSolarHour,
    abdaLord:owners.abdaLord,masaLord:owners.masaLord,dinaLord:owners.dinaLord,
    horaLord,tribhagaLord,ahargana:owners.ahargana,
    sunriseJdUt:lastRise.jdUt,sunsetJdUt:sunset.jdUt,nextSunriseJdUt:nextRise.jdUt,
    sunriseApprox:true,
    solarTimeMethod:'Swiss Ephemeris 2.10.03 SWIEPH .se1 apparent geocentric Sun RA/Dec + Swiss apparent sidereal time; horizon −0.8333°; 32-step bisection',
    solarTimeFrameId:EQUATORIAL_FRAME_ID,
    epochJdUt:birth.jdUt,
    source:'Swiss Ephemeris 2.10.03 SWIEPH .se1 / Swiss Ephemeris 2.10.03 SWIEPH .se1',
    sunriseModelUncertainty:'Sea-level −0.8333° standard horizon; local elevation, pressure and weather are not modelled'
  });
}
function natonnathaBala(planet,apparentSolarHour) {
  if(planet==='புதன்') return 60;
  const distance=Math.abs(12-apparentSolarHour)/12;
  const dayStrength=60*(1-distance);
  return round3(DAYTIME_GRAHAS.has(planet)?dayStrength:60-dayStrength);
}
function calculateKalaBala(planet,planetRows,temporal,declinations) {
  const sun=planetRows.find(row=>row.name==='சூரியன்');
  const moon=planetRows.find(row=>row.name==='சந்திரன்');
  const natonnatha=natonnathaBala(planet,temporal.apparentSolarHour);
  const pakshaValue=pakshaBala(planet,sun.longitude,moon.longitude,planetRows);
  // BPHS Ch.27 lists Paksha in Kala Bala. For Moon, the same Paksha
  // strength is also reused as Moon's special sixfold Cheshta Bala (v.18).
  const paksha=pakshaValue;
  const tribhaga=planet==='குரு'||temporal.tribhagaLord===planet?60:0;
  const abda=temporal.abdaLord===planet?15:0;
  const masa=temporal.masaLord===planet?30:0;
  const vara=temporal.dinaLord===planet?45:0;
  const hora=temporal.horaLord===planet?60:0;
  const ayanaValue=ayanaBala(declinations[planet],planet);
  if(!finite(ayanaValue)) fail('BPHS Ayana Bala unavailable for '+planet);
  // BPHS Ch.27 lists Ayana in Kala Bala. Sun's Ayana strength is also
  // reused as Sun's special sixfold Cheshta Bala (v.18).
  const ayana=ayanaValue;
  const total=natonnatha+paksha+tribhaga+abda+masa+vara+hora+ayana;
  return Object.freeze({
    natonnatha:round3(natonnatha),paksha:round3(paksha),tribhaga,abda,masa,vara,hora,
    ayana:round3(ayana),yuddha:0,total:round3(total)
  });
}
function calculateCheshtaBala(planet,planetRows,declinations,cheshtaInputs) {
  // BPHS Ch.27 v.18 reuses Sun Ayana and Moon Paksha as their special
  // sixfold Cheshta Bala values; both remain present in Kala Bala under
  // vv.7–13. This intentional cross-component reuse is not suppressed.
  // Chapter 28 Cheshta-for-Phala remains a separate calculation.
  if(planet==='சூரியன்') return ayanaBala(declinations[planet],planet);
  const sun=planetRows.find(row=>row.name==='சூரியன்');
  const moon=planetRows.find(row=>row.name==='சந்திரன்');
  if(planet==='சந்திரன்') return pakshaBala(planet,sun.longitude,moon.longitude,planetRows);
  const input=cheshtaInputs[planet];
  const cheshta=bphsCheshtaFromOrbitalElements(
    input.meanLongitude,input.truePlanetLongitude,input.sheeghroccheyaLongitude
  );
  return cheshta.virupa;
}
function calculateDigBala(planet,longitude,madhyaCusps) {
  const idealHouse=DIG_IDEAL_HOUSE[planet];
  const idealLongitude=madhyaCusps[idealHouse-1];
  return round3(Math.max(0,Math.min(60,60-circularDistance(longitude,idealLongitude)/3)));
}

function assertCoreInputs(planetRows,bhavas,temporal,declinations,cheshtaInputs,epochJdUt) {
  const byName=new Map();
  for(const row of planetRows) {
    if(byName.has(row.name)) fail('Duplicate graha row '+row.name);
    if(row.referenceFrameId!==FRAME_ID) fail(row.name+' is not in the common declared ecliptic frame');
    for(const field of ['longitudeFrameId','speedFrameId','eclipticLatitudeFrameId']) {
      if(row[field]!==FRAME_ID) fail(row.name+' '+field+' does not match the common frame');
    }
    if(row.epochJdUt!==epochJdUt) fail(row.name+' is not at the natal epoch');
    if(!finite(row.longitude)||row.longitude<0||row.longitude>=360 ||
       !finite(row.speed)||!finite(row.eclipticLatitude)) fail(row.name+' has incomplete astronomical input');
    byName.set(row.name,row);
  }
  for(const name of BPHS_PLANETS) if(!byName.has(name)) fail('Missing required BPHS graha '+name);
  if(planetRows.length<7) fail('Seven grahas are required');
  if(bhavas.length!==12||bhavas.some((row,index)=>
     row.house!==index+1||row.referenceFrameId!==FRAME_ID||row.epochJdUt!==epochJdUt||
     !finite(row.longitude))) fail('All twelve Bhava Madhya cusps must match chart frame and epoch');
  if(!temporal||temporal.epochJdUt!==epochJdUt||
     temporal.solarTimeFrameId!==EQUATORIAL_FRAME_ID||
     temporal.sunriseApprox!==true||!finite(temporal.apparentSolarHour)) fail('Swiss solar-time provenance is incomplete');
  if(declinations.referenceFrameId!==EQUATORIAL_FRAME_ID||declinations.epochJdUt!==epochJdUt)
    fail('Tropical declinations are not in the common Swiss equatorial-of-date frame');
  for(const name of BPHS_PLANETS) if(!finite(declinations.values[name]))
    fail('Missing Swiss tropical declination for '+name);
  for(const [ta] of FIVE_ROWS) {
    const row=cheshtaInputs[ta];
    if(!row||row.epochJdUt!==epochJdUt||
       ![row.meanSunFrameId,row.meanPlanetFrameId,row.truePlanetFrameId,row.sheeghroccaFrameId].every(id=>id===CHESHTA_FRAME_ID)||
       ![row.meanLongitude,row.meanPlanetLongitude,row.truePlanetLongitude,row.sheeghroccheyaLongitude].every(finite)||
       circularDistance(row.meanLongitude,row.meanPlanetLongitude)>1e-10||
       row.trueLongitudeMethod!=='Swiss Ephemeris SWIEPH|SPEED|TRUEPOS geocentric tropical ecliptic-of-date, rotated into same-epoch Effective Lahiri frame') {
      fail('BPHS Mean / Swiss True / Sheeghroccheya frame/epoch mismatch for '+ta);
    }
  }
  return byName;
}

/**
 * BPHS I Chapter 28 verses 2–6: Ishta/Kashta from Uchcha and Cheshta Rasmis.
 * Uchcha Rasmi = 1 + Uchcha Bala/10. Cheshta Rasmi = 1 + Cheshta-for-Phala/10.
 * Verse 6 then gives the mean of the two Virupa inputs; Kashta complements 60.
 * Sun and Moon use the separate Chapter 28 Cheshta-Kendra rules, not their
 * sixfold Shadbala Cheshta components.
 */
function calculateBphsIshtaKashta({
  planet,uchchaBala,sunLongitude,moonLongitude,cheshtaInputs,epochJdUt
}) {
  if(!finite(uchchaBala)||uchchaBala<0||uchchaBala>60)
    fail('BPHS Chapter 28 Uchcha Bala input is unavailable for '+planet);
  let cheshtaKendraDegrees,cheshtaKendraSource;
  if(planet==='சூரியன்') {
    // Ch28 vv3–4: Sayana Sun + three Rasis; the relative Kendra is 90°.
    cheshtaKendraDegrees=90;
    cheshtaKendraSource='BPHS I Ch28 vv3–4: Sayana Sun + 3 Rasis';
  } else if(planet==='சந்திரன்') {
    // Ch28 v4: deduct the effective-Lahiri sidereal Sun from Moon.
    const elongation=norm360(moonLongitude-sunLongitude);
    cheshtaKendraDegrees=Math.min(elongation,360-elongation);
    cheshtaKendraSource='BPHS I Ch28 v4: Moon − effective-Lahiri sidereal Sun';
  } else {
    const input=cheshtaInputs?.[planet];
    if(!input||input.epochJdUt!==epochJdUt||
       ![input.meanSunFrameId,input.meanPlanetFrameId,input.truePlanetFrameId,input.sheeghroccaFrameId].every(id=>id===CHESHTA_FRAME_ID))
      fail('BPHS Chapter 28 Cheshta Kendra source/frame/epoch is unavailable for '+planet);
    const cheshta=bphsCheshtaFromOrbitalElements(
      input.meanLongitude,input.truePlanetLongitude,input.sheeghroccheyaLongitude
    );
    cheshtaKendraDegrees=cheshta.cheshtaKendraDegrees;
    cheshtaKendraSource='BPHS I Ch27 vv24–25 arithmetic using Mean/Sheeghroccheya and Swiss geocentric TRUEPOS in the same Effective Lahiri frame';
  }
  const cheshtaForPhala=cheshtaKendraDegrees/3;
  if(!finite(cheshtaForPhala)||cheshtaForPhala<0||cheshtaForPhala>60)
    fail('BPHS Chapter 28 Cheshta-for-Phala outside 0–60 Virupas for '+planet);
  const uchchaRasmi=1+uchchaBala/10;
  const cheshtaRasmi=1+cheshtaForPhala/10;
  const subhaRasmi=(uchchaRasmi+cheshtaRasmi)/2;
  const asubhaRasmi=8-subhaRasmi;
  const ishtaPhala=(((uchchaRasmi-1)*10)+((cheshtaRasmi-1)*10))/2;
  const kashtaPhala=60-ishtaPhala;
  return Object.freeze({
    available:true,method:'TRUE_BPHS_CH28_RASMI_ISHTA_KASHTA',
    source:'Brihat Parashara Hora Shastra I, Chapter 28 verses 2–6',
    unit:'virupa',
    uchchaBala:round3(uchchaBala),
    cheshtaForPhala:round3(cheshtaForPhala),
    cheshtaKendraDegrees:round3(cheshtaKendraDegrees),
    uchchaRasmi:Number(uchchaRasmi.toFixed(6)),
    cheshtaRasmi:Number(cheshtaRasmi.toFixed(6)),
    subhaRasmi:Number(subhaRasmi.toFixed(6)),
    asubhaRasmi:Number(asubhaRasmi.toFixed(6)),
    ishtaPhala:round3(ishtaPhala),
    kashtaPhala:round3(kashtaPhala),
    cheshtaKendraSource,
    referenceFrameId:FIVE_ROWS.some(([name])=>name===planet)?CHESHTA_FRAME_ID:FRAME_ID,epochJdUt,
    classicalCertified:false,provisional:true
  });
}

function assembleBphsShadbala({planetRows,bhavas,temporal,declinations,cheshtaInputs,yuddha}={}) {
  const byName=assertCoreInputs(planetRows,bhavas,temporal,declinations,cheshtaInputs,temporal.epochJdUt);
  const rasiPositions=Object.fromEntries(BPHS_PLANETS.map(name=>
    [name,Math.floor(norm360(byName.get(name).longitude)/30)]));
  const preWar={};
  const rows={};
  for(const name of BPHS_PLANETS) {
    const planet=byName.get(name);
    const sthana=sthanaClassical(name,planet.longitude,planet.bhava,rasiPositions);
    const dig=calculateDigBala(name,planet.longitude,bhavas.map(x=>x.longitude));
    const kala=calculateKalaBala(name,planetRows,temporal,declinations.values);
    const cheshta=calculateCheshtaBala(name,planetRows,declinations.values,cheshtaInputs);
    const naisargika=SHADBALA_NATURAL[name];
    const drigDiagnostic=drikBalaDiagnostic(name,planetRows);
    const drik=drigDiagnostic.virupa;
    const cheshtaInput=cheshtaInputs[name]??null;
    const cheshtaDiagnostic=name==='சூரியன்'
      ? Object.freeze({method:'BPHS Ch27 v18: Sun Ayana Bala reused',virupa:cheshta,declinationDegrees:declinations.values[name],referenceFrameId:EQUATORIAL_FRAME_ID,epochJdUt:temporal.epochJdUt})
      : name==='சந்திரன்'
        ? Object.freeze({method:'BPHS Ch27 v18: Moon Paksha Bala reused',virupa:cheshta,sunLongitude:byName.get('சூரியன்').longitude,moonLongitude:byName.get('சந்திரன்').longitude,referenceFrameId:FRAME_ID,epochJdUt:temporal.epochJdUt})
        : (()=>{
            const arithmetic=bphsCheshtaFromOrbitalElements(cheshtaInput.meanLongitude,cheshtaInput.truePlanetLongitude,cheshtaInput.sheeghroccheyaLongitude);
            return Object.freeze({
              method:'BPHS I Ch27 vv24–25',
              meanLongitude:cheshtaInput.meanLongitude,
              meanPlanetLongitude:cheshtaInput.meanPlanetLongitude,
              meanSunLongitude:cheshtaInput.meanSunLongitude,
              trueLongitude:cheshtaInput.truePlanetLongitude,
              trueLongitudeTropical:cheshtaInput.swissTrueLongitudeTropical,
              sheeghroccheya:cheshtaInput.sheeghroccheyaLongitude,
              meanSource:cheshtaInput.source.meanLongitude,
              sheeghroccheyaSource:cheshtaInput.source.sheeghroccheya,
              trueSource:cheshtaInput.source.trueLongitude,
              frameId:CHESHTA_FRAME_ID,epochJdUt:temporal.epochJdUt,
              meanFrameConversion:cheshtaInput.meanLongitudeFrameConversion,
              trueFrameConversion:cheshtaInput.trueLongitudeFrameConversion,
              sheeghroccheyaFrameConversion:cheshtaInput.sheeghroccheyaFrameConversion,
              arithmetic:Object.freeze({...arithmetic}),
              selectorStatus:BPHS_CHESHTA_INPUT_CONTRACT.currentSelector.status,
              classicalCertified:false
            });
          })();
    const ishtaKashta=calculateBphsIshtaKashta({
      planet:name,uchchaBala:sthana.uccha,
      sunLongitude:byName.get('சூரியன்').longitude,
      moonLongitude:byName.get('சந்திரன்').longitude,
      cheshtaInputs,epochJdUt:temporal.epochJdUt
    });
    if(!finite(cheshta)||cheshta<0||cheshta>(name==='சூரியன்'||name==='சந்திரன்'?120:60))
      fail('BPHS Cheshta Bala outside its source range for '+name);
    if(!finite(drik)) fail('BPHS Drig Bala unavailable for '+name);
    const preWarTotal=sthana.total+dig+kala.total+cheshta+naisargika+drik;
    preWar[name]=round3(preWarTotal);
    rows[name]={
      available:true,planet:name,method:'TRUE_BPHS_SHADBALA_SWISS_EPHE',
      components:{sthana,dig,kala,cheshta:round3(cheshta),naisargika:round3(naisargika),drik:round3(drik)},
      diagnosticParts:{drig:drigDiagnostic,cheshta:cheshtaDiagnostic},
      evidence:Object.freeze({
        solarTimeMethod:temporal.solarTimeMethod,
        solarTimeFrameId:temporal.solarTimeFrameId,
        birthApparentSolarHour:temporal.apparentSolarHour,
        sunriseJdUt:temporal.sunriseJdUt,
        sunsetJdUt:temporal.sunsetJdUt,
        epochJdUt:temporal.epochJdUt,
        cheshtaSource:name==='சூரியன்'
          ? Object.freeze({method:'BPHS_CH27_SUN_AYANA_IN_KALA_AND_CHESHTA',source:'Sun Ayana Bala is included in Kala Bala and reused as Sun sixfold Cheshta Bala per Chapter 27 verse 18',referenceFrameId:FRAME_ID,epochJdUt:temporal.epochJdUt})
          : name==='சந்திரன்'
            ? Object.freeze({method:'BPHS_CH27_MOON_PAKSHA_IN_KALA_AND_CHESHTA',source:'Moon Paksha Bala is included in Kala Bala and reused as Moon sixfold Cheshta Bala per Chapter 27 verse 18',referenceFrameId:FRAME_ID,epochJdUt:temporal.epochJdUt})
            : Object.freeze({
                method:'BPHS_CH27_SAURA_MEAN_SWISS_GEOCENTRIC_TRUE',
                source:cheshtaInputs[name].source,
                referenceFrameId:CHESHTA_FRAME_ID,epochJdUt:temporal.epochJdUt,
                meanSunFrameId:cheshtaInputs[name].meanSunFrameId,
                meanPlanetFrameId:cheshtaInputs[name].meanPlanetFrameId,
                truePlanetFrameId:cheshtaInputs[name].truePlanetFrameId,
                sheeghroccaFrameId:cheshtaInputs[name].sheeghroccaFrameId,
                trueLongitudeMethod:cheshtaInputs[name].trueLongitudeMethod,
                swissTrueLongitudeTropical:cheshtaInputs[name].swissTrueLongitudeTropical
              }),
        source:temporal.source
      }),
      ishtaKashta,
      preWarTotalVirupa:round3(preWarTotal),classicalCertified:false,provisional:true
    };
  }
  const yuddhaResult=bphsGrahaYuddhaFromBaselines(yuddha.encounters,preWar);
  for(const name of BPHS_PLANETS) {
    const base=rows[name],adjustment=yuddhaResult.virupaByPlanet[name]??0;
    const kala={...base.components.kala,yuddha:round3(adjustment)};
    kala.total=round3(base.components.kala.total+adjustment);
    const components={...base.components,kala};
    const total=round3(
      components.sthana.total+components.dig+components.kala.total+
      components.cheshta+components.naisargika+components.drik
    );
    const unresolved=yuddha.unresolvedGrahas.includes(name);
    base.components=Object.freeze(components);
    base.diagnostics=Object.freeze({
      drig:base.diagnosticParts.drig,
      kala:Object.freeze({
        ...kala,
        inputs:Object.freeze({
          apparentSolarHour:temporal.apparentSolarHour,
          solarCalendarDay:temporal.solarCalendarDay,
          day:temporal.day,night:temporal.night,
          tribhagaIndex:temporal.tribhagaIndex,tribhagaLord:temporal.tribhagaLord,
          abdaLord:temporal.abdaLord,masaLord:temporal.masaLord,
          dinaLord:temporal.dinaLord,horaLord:temporal.horaLord,
          sunLongitude:byName.get('சூரியன்').longitude,
          moonLongitude:byName.get('சந்திரன்').longitude,
          moonSunElongationDegrees:norm360(byName.get('சந்திரன்').longitude-byName.get('சூரியன்').longitude),
          tropicalDeclinationDegrees:declinations.values[name],
          epochJdUt:temporal.epochJdUt,
          solarTimeFrameId:temporal.solarTimeFrameId
        })
      }),
      cheshta:base.diagnosticParts.cheshta
    });
    delete base.diagnosticParts;
    base.totalVirupa=unresolved?null:total;
    base.totalRupa=unresolved?null:round3(total/60);
    base.requiredVirupa=BPHS_REQUIRED_VIRUPA[name];
    base.ratio=unresolved?null:round3(total/BPHS_REQUIRED_VIRUPA[name]);
    base.isStrong=unresolved?null:total>=BPHS_REQUIRED_VIRUPA[name];
    base.warEvidence=Object.freeze({
      unresolvedGraha:unresolved,
      appliedAdjustmentVirupa:round3(adjustment),
      rule:'BPHS I Chapter 27 verse 20, pre-war Shadbala difference'
    });
    Object.freeze(base);
  }
  const finiteTotals=Object.values(rows).filter(row=>finite(row.totalVirupa)).length;
  return Object.freeze({
    available:true,method:'TRUE_BPHS_SHADBALA_SWISS_EPHE',
    source:'Brihat Parashara Hora Shastra, R. Santhanam Vol I, Chapter 27; Chapter 26 Drig source helpers',
    referenceFrameId:FRAME_ID,frameConsistent:true,epochJdUt:temporal.epochJdUt,
    planets:Object.freeze(rows),
    calculationDiagnostics:Object.freeze({
      version:'BPHS_SHADBALA_COMPONENT_TRACE_V1',
      description:'Per-graha Drig aspect geometry and signed aggregation; Kala subcomponents; Cheshta raw inputs, source/frame/epoch and arithmetic.',
      planets:Object.freeze(Object.fromEntries(BPHS_PLANETS.map(name=>[name,rows[name].diagnostics])))
    }),
    yuddhaEvidence:yuddha,
    preWarTotals:Object.freeze(preWar),
    finalTotalsComplete:finiteTotals===7,
    classicalCertified:false,provisional:true,researchOnly:true,
    productionIntegrationAllowed:false,
    limitations:Object.freeze([
      'Five-graha Cheshta Mean, True and Sheeghroccheya inputs are expressed in the existing same-epoch Effective Lahiri sidereal ecliptic-of-date frame; Saura source values are transferred using the Burgess-1860 / IAU76 source offset and the date-specific Lahiri offset.',
      'Sunrise uses the standard −0.8333° sea-level horizon; local elevation, pressure and weather are unavailable.',
      'Graha Yuddha eligibility and winner use BPHS II Chapter 79 verse 9; unresolved same-hemisphere or overlapping pair cases are withheld. BPHS I Chapter 27 verse 20 supplies the magnitude.',
      'A source-scoped arithmetic result is not independent certification of every Shadbala component for arbitrary natal epochs.',
      'Swiss .se1 positions are calculated at the requested epoch; this engine embeds no external accuracy certificate.'
    ])
  });
}

export async function createTrueBphsShadbalaSwissEngine() {
  const swe=await getSwe();
  swe.setSiderealLahiri();
  const expectedEpheFiles=[
    'sepl_06.se1','semo_06.se1','sepl_12.se1','semo_12.se1',
    'sepl_18.se1','semo_18.se1','sepl_24.se1','semo_24.se1'
  ];
  const loadedTables=Object.freeze([...(swe.loadedEphemerisFiles||[])]);
  if(expectedEpheFiles.some(name=>!loadedTables.includes(name))){
    fail('Swiss Ephemeris requires all eight .se1 files covering civil years 600–2999');
  }
  const eph={
    deltat(jdUt){
      if(!finite(jdUt))fail('A finite UT1 Julian Day is required for Delta-T');
      const utc=new Date((jdUt-JD_UNIX_EPOCH)*DAY_MS);
      if(!Number.isFinite(utc.getTime()))fail('UT1 epoch cannot be resolved for Delta-T');
      const t=swe.utcToJd(
        utc.getUTCFullYear(),utc.getUTCMonth()+1,utc.getUTCDate(),
        utc.getUTCHours(),utc.getUTCMinutes(),
        utc.getUTCSeconds()+utc.getUTCMilliseconds()/1000
      );
      if(!finite(t?.ut)||!finite(t?.et))fail('Swiss UTC-to-UT1/TT conversion failed for Delta-T');
      return t.et-t.ut;
    },
    calc(jdTt,body,flags=0){
      const p=swe.calc(jdTt,body,SEFLG_SWIEPH|SEFLG_SPEED|flags);
      if(!p||![p.longitude,p.latitude,p.distance,p.speed,p.latitudeSpeed,p.distanceSpeed].every(finite))
        fail('Swiss Ephemeris returned an incomplete .se1 position for body '+body);
      return {
        longitude:p.longitude,latitude:p.latitude,distance:p.distance,
        longitudeSpeed:p.speed,latitudeSpeed:p.latitudeSpeed,
        distanceSpeed:p.distanceSpeed,ephemeris:'SWIEPH'
      };
    },
    houses(jdUt,latitude,longitude,system='O'){
      const h=swe.housesTropical(jdUt,latitude,longitude,system);
      if(!h||!Array.isArray(h.cusps)||h.cusps.length!==12||
         !finite(h.ascendant)||!finite(h.mc)||!finite(h.armc))
        fail('Swiss Ephemeris tropical Porphyry houses are unavailable');
      return {cusps:h.cusps,ascendant:h.ascendant,mc:h.mc,armc:h.armc,vertex:h.vertex};
    }
  };
  const swiss={
    eph,latitude:null,longitude:null,loadedTables,
    swe
  };
  return Object.freeze({
    engine:'TRUE_BPHS_SHADBALA_SWISS_EPHE',
    version:'1.0.0-swiss-se1',
    supportedCivilYears:Object.freeze([600,2999]),
    sourceEphemeris:'Swiss Ephemeris 2.10.03 SWIEPH .se1',
    swissPackageVersion:'2.10.03',
    loadedTables,
    loadedEphemerisFiles:loadedTables,
    ephemerisFilesLoaded:true,
    productionIntegrationAllowed:true,
    researchOnly:false,
    async trueLongitudesAtTt(jdTt) {
      if(!finite(jdTt)||jdTt<julday(YEAR_MIN,1,1,0)||jdTt>=julday(YEAR_MAX+1,1,1,0))
        throw new RangeError('A TT Julian Day within calendar years 600–2999 is required');
      const lahiriAyanamsaDegrees=swiss.swe.ayanamsa(jdTt);
      if(!finite(lahiriAyanamsaDegrees)) fail('Lahiri ayanamsa at the requested TT epoch is unavailable');
      const effectiveLahiriOffsetDegrees=effectiveLahiriSiderealOffsetDegrees(swiss.swe,jdTt);
      const planets={};
      for(const [tamil,english,body] of BODY_ROWS) {
        const position=requiredPosition(
          eph.calc(jdTt,body,SEFLG_SPEED),
          'Swiss true position '+english+' at TT JD '+jdTt
        );
        planets[english]=Object.freeze({
          tropicalApparentTrueLongitude:position.longitude,
          trueLongitudeLahiri:norm360(position.longitude-effectiveLahiriOffsetDegrees),
          eclipticLatitude:position.latitude,
          longitudeSpeed:position.longitudeSpeed,
          referenceFrameId:FRAME_ID,
          epochJdTt:jdTt,
          source:'Swiss Ephemeris 2.10.03 SWIEPH .se1'
        });
      }
      return Object.freeze({
        epochJdTt:jdTt,
        lahiriAyanamsaDegrees,
        effectiveLahiriOffsetDegrees,
        referenceFrameId:FRAME_ID,
        planets:Object.freeze(planets),
        ephemerisMode:'SWIEPH'
      });
    },
    async calculate(input={}) {
      const civilBirth=validateCivilInput(input);
      // Match the earlier Swiss numerical-validation pathway: convert the
      // resolved civil UTC instant to UT1 + TT/ET once, then pass the identical
      // TT epoch directly to Swiss calc() for the seven grahas. Swiss also
      // supplies the SE_MEAN_NODE position; all nine rows share Effective Lahiri.
      const utcDate=new Date(civilBirth.utcMs);
      const swissTime=swiss.swe.utcToJd(
        utcDate.getUTCFullYear(),utcDate.getUTCMonth()+1,utcDate.getUTCDate(),
        utcDate.getUTCHours(),utcDate.getUTCMinutes(),
        utcDate.getUTCSeconds()+utcDate.getUTCMilliseconds()/1000
      );
      if(!finite(swissTime?.ut)||!finite(swissTime?.et))
        fail('UTC-to-UT1/TT time conversion did not return finite Julian days');
      const birth=Object.freeze({
        ...civilBirth,jdUt:swissTime.ut,jdTt:swissTime.et,
        ut1MinusUtcSeconds:(swissTime.ut-jdFromUtcMs(civilBirth.utcMs))*86400
      });
      const swissContext={...swiss,latitude:birth.latitude,longitude:birth.longitude};
      const deltaTSeconds=(birth.jdTt-birth.jdUt)*86400;
      const jdTt=birth.jdTt;

      // Keep Swiss chart positions and all five Cheshta triplets in the
      // existing same-epoch Effective Lahiri frame. Each planet's own
      // Bija-corrected Saura Mean and the separate provisional Sheeghroccheya
      // source are transferred into that frame before BPHS arithmetic.
      const ayanamsa=swiss.swe.ayanamsa(birth.jdTt);
      if(!finite(ayanamsa)) fail('Date-specific Lahiri ayanamsa is unavailable');
      const sauraNativeOffset=sauraNativeOffsetDegreesFromBurgessIau76(birth.jdUt);
      const effectiveLahiriOffset=effectiveLahiriSiderealOffsetDegrees(
        swiss.swe,birth.jdTt
      );
      const offsetBefore=effectiveLahiriSiderealOffsetDegrees(
        swiss.swe,birth.jdTt-0.5
      );
      const offsetAfter=effectiveLahiriSiderealOffsetDegrees(
        swiss.swe,birth.jdTt+0.5
      );
      const effectiveLahiriOffsetRate=signedAngle(offsetAfter,offsetBefore);
      const sauraToEffectiveLahiriRotation=
        sauraNativeOffset-effectiveLahiriOffset;

      const tropicalByName={},equatorialByName={};
      for(const [tamil,english,body] of BODY_ROWS) {
        const tropical=requiredPosition(eph.calc(jdTt,body,SEFLG_SPEED),'Swiss '+english+' ecliptic position');
        const equatorial=requiredPosition(eph.calc(jdTt,body,SEFLG_EQUATORIAL),'Swiss '+english+' equatorial position');
        tropicalByName[tamil]=tropical;
        equatorialByName[tamil]=equatorial;
      }
      // Rahu/Ketu are Mean Node in SMV ASTRO. Use Swiss Ephemeris
      // SE_MEAN_NODE at the exact natal TT epoch, then rotate its tropical
      // longitude into the same Effective Lahiri frame as the seven Swiss
      // true-longitude grahas. Do not substitute Swiss SE_TRUE_NODE here.
      const nodeMeanTropical=swiss.swe.calc(
        jdTt,SWISS.MEAN_NODE,SEFLG_SWIEPH|SEFLG_SPEED
      );
      if(!nodeMeanTropical||!finite(nodeMeanTropical.longitude)||
         !finite(nodeMeanTropical.latitude)||!finite(nodeMeanTropical.speed)){
        fail('Swiss Ephemeris SE_MEAN_NODE is unavailable at the natal TT epoch');
      }
      const meanNodeLongitude=norm360(nodeMeanTropical.longitude-effectiveLahiriOffset);
      const meanNodeSpeed=nodeMeanTropical.speed-effectiveLahiriOffsetRate;
      const planetRows=BODY_ROWS.map(([tamil,english])=>{
        const p=tropicalByName[tamil];
        const longitude=norm360(p.longitude-effectiveLahiriOffset);
        const speed=p.longitudeSpeed-effectiveLahiriOffsetRate;
        const row={
          name:tamil,englishName:english,longitude,speed,
          eclipticLatitude:p.latitude,
          bhava:null,retrograde:speed<0,
          tropicalApparentLongitude:p.longitude,
          tropicalApparentLatitude:p.latitude,
          referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,
          speedFrameId:FRAME_ID,eclipticLatitudeFrameId:FRAME_ID,
          epochJdUt:birth.jdUt,
          positionSource:'Swiss Ephemeris 2.10.03 SWIEPH .se1 / Swiss Ephemeris 2.10.03 SWIEPH .se1 apparent geocentric true ecliptic of date'
        };
        return row;
      });
      planetRows.push({
        name:'ராகு',englishName:'Mean Node',longitude:meanNodeLongitude,
        speed:meanNodeSpeed,eclipticLatitude:nodeMeanTropical.latitude,bhava:null,
        retrograde:meanNodeSpeed<0,nodeModel:'MEAN_NODE',
        referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,
        speedFrameId:FRAME_ID,eclipticLatitudeFrameId:FRAME_ID,
        epochJdUt:birth.jdUt,
        positionSource:'Swiss Ephemeris 2.10.03 SE_MEAN_NODE; tropical longitude rotated into the same-epoch Effective Lahiri frame'
      });
      planetRows.push({
        name:'கேது',englishName:'Mean South Node',longitude:norm360(meanNodeLongitude+180),
        speed:meanNodeSpeed,eclipticLatitude:-nodeMeanTropical.latitude,bhava:null,
        retrograde:meanNodeSpeed<0,nodeModel:'MEAN_NODE',
        referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,
        speedFrameId:FRAME_ID,eclipticLatitudeFrameId:FRAME_ID,
        epochJdUt:birth.jdUt,
        positionSource:'Swiss Ephemeris 2.10.03 SE_MEAN_NODE + 180°; same-epoch Effective Lahiri frame'
      });

      // Swiss 'O' is Porphyry: its cusps are the Bhava Madhya values used by
      // the existing SMV Sripati construction. The Sripati Arambha boundaries
      // are the midpoints between adjacent Madhya cusps, as in the audited
      // Swiss S/O relationship; no Swiss planetary longitude enters here.
      const porphyry=eph.houses(birth.jdUt,birth.latitude,birth.longitude,'O');
      const sripati=createSripatiCusps(porphyry.cusps.map(value=>norm360(value-effectiveLahiriOffset)));
      for(const row of planetRows) {
        if(!BPHS_PLANETS.includes(row.name)) {row.bhava=null;continue;}
        row.bhava=housePlacement(row.longitude,sripati.arambha);
        if(!Number.isInteger(row.bhava))
          fail(row.name+' is exactly on a Sripati Arambha/Bhava Sandhi boundary; Sthana Bala is withheld');
      }
      const bhavas=sripati.madhya.map((longitude,index)=>({
        house:index+1,longitude,referenceFrameId:FRAME_ID,epochJdUt:birth.jdUt,
        cuspKind:'SRIPATI_BHAVA_MADHYA_FROM_Swiss_PORPHYRY'
      }));

      const declinations={
        referenceFrameId:EQUATORIAL_FRAME_ID,epochJdUt:birth.jdUt,
        values:Object.fromEntries(BODY_ROWS.map(([tamil])=>[tamil,equatorialByName[tamil].latitude]))
      };
      const cheshtaInputs={};
      for(const [tamil,english] of FIVE_ROWS) {
        const inputs=sauraFivePlanetCheshtaInputs(birth.jdUt,english);
        const body=BODY_ROWS.find(row=>row[1]===english)?.[2];
        if(!Number.isInteger(body)) fail('Swiss body id is unavailable for Cheshta graha '+english);
        // All three BPHS inputs must use the existing same-epoch Effective
        // Lahiri frame. Transfer the Saura-source Mean/Sheeghroccheya values
        // with the existing source-frame offsets; rotate Swiss TRUEPOS using
        // the same Effective-Lahiri offset. Do not mix native Saura and Lahiri.
        const swissTrue=requiredPosition(
          eph.calc(birth.jdTt,body,SEFLG_TRUEPOS),
          'Swiss geocentric TRUEPOS longitude for Cheshta '+english
        );
        const meanSunInLahiri=transferSauraMeanToEffectiveLahiri(
          inputs.meanSunLongitude,sauraNativeOffset,effectiveLahiriOffset
        );
        const meanPlanetInLahiri=transferSauraMeanToEffectiveLahiri(
          inputs.ownMeanOrbitLongitude,sauraNativeOffset,effectiveLahiriOffset
        );
        const meanInLahiri=transferSauraMeanToEffectiveLahiri(
          inputs.meanLongitude,sauraNativeOffset,effectiveLahiriOffset
        );
        const sheeghroccheyaInLahiri=transferSauraMeanToEffectiveLahiri(
          inputs.sheeghrocha,sauraNativeOffset,effectiveLahiriOffset
        );
        const trueInLahiri=norm360(swissTrue.longitude-effectiveLahiriOffset);
        cheshtaInputs[tamil]={
          meanLongitude:meanInLahiri,
          meanSunLongitude:meanSunInLahiri,
          meanPlanetLongitude:meanPlanetInLahiri,
          truePlanetLongitude:trueInLahiri,
          sheeghroccheyaLongitude:sheeghroccheyaInLahiri,
          meanSunFrameId:CHESHTA_FRAME_ID,
          meanPlanetFrameId:CHESHTA_FRAME_ID,
          truePlanetFrameId:CHESHTA_FRAME_ID,
          sheeghroccaFrameId:CHESHTA_FRAME_ID,
          epochJdUt:birth.jdUt,
          trueLongitudeMethod:'Swiss Ephemeris SWIEPH|SPEED|TRUEPOS geocentric tropical ecliptic-of-date, rotated into same-epoch Effective Lahiri frame',
          swissTrueLongitudeTropical:swissTrue.longitude,
          swissTrueLongitudeLatitude:swissTrue.latitude,
          swissTrueLongitudeSpeed:swissTrue.longitudeSpeed,
          meanLongitudeFrameConversion:'Saura source longitude + Burgess/IAU76 Saura-native offset - same-epoch Effective Lahiri offset',
          sheeghroccheyaFrameConversion:'Saura source longitude + Burgess/IAU76 Saura-native offset - same-epoch Effective Lahiri offset',
          trueLongitudeFrameConversion:'Swiss tropical TRUEPOS longitude - same-epoch Effective Lahiri offset',
          source:Object.freeze({
            meanLongitude:'Burgess/Bentley Bija-corrected Saura-paksha Mahayuga revolutions in native traditional Saura-nirayana / Ujjain mean-meridian frame',
            sheeghroccheya:'Burgess/Bentley Bija-corrected Saura mean-orbit selector; outer/inner role convention is external to BPHS and provisional',
            trueLongitude:'Swiss Ephemeris 2.10.03 SWIEPH .se1 geocentric TRUEPOS, tropical ecliptic-of-date',
            frameRelation:'Mean, True and Sheeghroccheya all transformed to the existing same-epoch Effective Lahiri sidereal ecliptic-of-date frame'
          })
        };
      }
      const temporal=calculateTemporalContext(birth,swissContext);
      const yuddha=resolveBphsGrahaYuddha(planetRows);
      const result=assembleBphsShadbala({
        planetRows,bhavas,temporal,declinations,cheshtaInputs,yuddha
      });
      return Object.freeze({
        engine:'TRUE_BPHS_SHADBALA_SWISS_EPHE',
        version:'1.0.0-swiss-se1',
        status:'PROVISIONAL_RESEARCH',
        researchOnly:true,productionIntegrationAllowed:false,
        classicalCertified:false,
        tableIntegrityVerified:true,
        birth:Object.freeze({
          date:birth.date,time:birth.time,timeZone:birth.timeZone,
          utcOffsetMinutes:birth.utcOffsetMinutes,latitude:birth.latitude,
          longitude:birth.longitude,utcJd:birth.jdUt,ttJd:jdTt,
          ut1MinusUtcSeconds:birth.ut1MinusUtcSeconds,deltaTSeconds
        }),
        astronomy:Object.freeze({
          ephemeris:'Swiss Ephemeris 2.10.03 SWIEPH .se1',
          source:'Swiss Ephemeris 2.10.03 SWIEPH .se1',
          positionDefinition:'Swiss apparent geocentric true ecliptic-of-date for chart rows; Swiss geocentric TRUEPOS for five-graha Cheshta',
          timeScale:'Birth civil time is resolved from the supplied IANA timezone or exact UTC offset; Swiss swe_utc_to_jd supplies the UT1 and TT epochs; Swiss converts TT to TDB internally',
          trueLongitudeFrame:'Chart planetary rows: Swiss tropical apparent true longitude related to Effective Lahiri; Cheshta True: Swiss geocentric TRUEPOS tropical longitude related to the same Effective Lahiri frame',
          effectiveLahiriOffsetDegrees:effectiveLahiriOffset,
          effectiveLahiriOffsetRateDegreesPerDay:effectiveLahiriOffsetRate,
          lahiriAyanamsaDegrees:ayanamsa,
          sauraNativeOffsetDegrees:sauraNativeOffset,
          sauraToEffectiveLahiriRotationDegrees:sauraToEffectiveLahiriRotation,
          loadedEphemerisFiles:swiss.loadedTables
        }),
        bhava:Object.freeze({
          system:'Sripati',
          source:'Swiss Porphyry Bhava Madhya transformed into the same effective Lahiri sidereal frame; Arambha = midpoint of adjacent Madhya cusps',
          madhya:Object.freeze(sripati.madhya),
          arambha:Object.freeze(sripati.arambha),
          ascendant: norm360(porphyry.ascendant-effectiveLahiriOffset),
          midheaven: norm360(porphyry.mc-effectiveLahiriOffset),
          vertex: norm360(porphyry.vertex-effectiveLahiriOffset),
          referenceFrameId:FRAME_ID
        }),
        solarTime:temporal,
        frame:Object.freeze({
          id:FRAME_ID,epochJdUt:birth.jdUt,
          coordinateSystem:'Chart/Bhava and five-graha Cheshta: same-epoch Effective Lahiri sidereal ecliptic-of-date frame',
          trueLongitudeSource:'Swiss Ephemeris 2.10.03 SWIEPH .se1 apparent geocentric chart positions',
          cheshtaTrueLongitudeSource:'Swiss Ephemeris SWIEPH|SPEED|TRUEPOS geocentric tropical ecliptic-of-date minus same-epoch Effective Lahiri offset',
          meanLongitudeSource:'Existing Saura-paksha classical mean-motion model transferred from its native source frame into Effective Lahiri',
          sheeghroccheyaSource:'Existing Saura-paksha classical outer/inner selector transferred from its native source frame into Effective Lahiri',
          sauraNativeOffsetDegrees:sauraNativeOffset,
          cheshtaCalculationFrameId:CHESHTA_FRAME_ID,
          swissTrueToLahiriFrame:'Swiss tropical TRUEPOS longitude minus same-epoch Effective Lahiri offset',
          effectiveLahiriOnly:true,
          sauraNativeInputFrame:'transferred-to-Effective-Lahiri',
          noAbsoluteKotiMinus:true
        }),
        planetaryPositions:Object.freeze(planetRows.map(row=>Object.freeze({...row}))),
        cheshtaInputAudit:BPHS_CHESHTA_INPUT_CONTRACT,
        cheshtaInputs:Object.freeze(cheshtaInputs),
        cheshtaResults:Object.freeze(Object.fromEntries(FIVE_ROWS.map(([tamil])=>{
          const row=cheshtaInputs[tamil];
          const value=bphsCheshtaFromOrbitalElements(
            row.meanLongitude,row.truePlanetLongitude,row.sheeghroccheyaLongitude
          );
          return [tamil,Object.freeze({
            meanLongitude:value.meanLongitude,trueLongitude:value.trueLongitude,
            sheeghroccheya:value.sheeghrocha,
            midpoint:value.meanTrueMidpoint,cheshtaKendraDegrees:value.cheshtaKendraDegrees,
            virupa:value.virupa,trueLongitudeMethod:row.trueLongitudeMethod,
            swissTrueLongitudeTropical:row.swissTrueLongitudeTropical,
            referenceFrameId:CHESHTA_FRAME_ID,source:'BPHS I Ch27 vv24–25 arithmetic; Saura-source Mean/Sheeghroccheya transferred to Effective Lahiri + Swiss geocentric TRUEPOS in same frame'
          })];
        }))),
        ...result
      });
    }
  });
}

export const TRUE_BPHS_SHADBALA_METADATA=Object.freeze({
  engine:'TRUE_BPHS_SHADBALA_SWISS_EPHE',
  version:'1.0.0-swiss-se1',
  authority:'BPHS I Chapter 27; BPHS Ch26 Sputa Drishti',
  chartPlanetPositionSource:'Swiss Ephemeris 2.10.03 SWIEPH .se1 apparent geocentric positions',
  fiveGrahaCheshtaTrueLongitudeSource:'Swiss Ephemeris SWIEPH .se1 geocentric TRUEPOS tropical ecliptic-of-date, rotated into the same-epoch Effective Lahiri frame',
  meanSheeghroccheyaSource:'Burgess/Bentley Bija-corrected Saura-paksha Mean and classical outer/inner Sheeghroccheya source values, transferred into the same-epoch Effective Lahiri frame; numerical role selector is not prescribed by BPHS',
  productionIntegrationAllowed:true,
  classicalCertificationDefault:false,
  scope:Object.freeze({startYear:600,endYear:2999,grahas:7,components:6})
});
