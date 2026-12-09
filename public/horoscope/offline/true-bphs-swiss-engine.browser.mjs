/**
 * TRUE BPHS SHADBALA — production browser engine.
 *
 * Astronomy:
 *   - Swiss Ephemeris 2.10.03 SWIEPH `.se1` files covering civil years 600–2999.
 *   - Swiss local `.se1` geometric true geocentric positions for the seven chart grahas.
 *   - Swiss J2000 geometric vectors transformed to the selected IAU-1976/Owen mean ecliptic/equator-of-date frame; declinations, solar time and houses use that same frame.
 *   - Rahu/Ketu are the Swiss mean lunar node and its exact opposite.
 *   - This is the offline provider fallback for the primary DE441 engine.
 *
 * Cheshta:
 *   - Five-graha True Longitude uses Swiss geometric geocentric true positions.
 *   - Mean Longitude uses same-planet and Earth circularized mean-anomaly vectors,
 *     differenced to form a geocentric mean direction.
 *   - Śīghroccheya uses that same planet's heliocentric osculating aphelion direction.
 *   - These are the same input-construction rules as the online DE441 path,
 *     supplied by the local Swiss `.se1` ephemeris when offline.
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
import { swissEphemerisFilesForDate } from './vendor/smv-swisseph-local.mjs';

import {
  traditionalAharganaLords,
  bphsHoraIndexFromSunriseInterval
} from './true-bphs-components.browser.mjs';
import { assembleBphsShadbala as assembleUnifiedBphsShadbala } from './bphs-shadbala-assembly.browser.mjs';
import { offsetMinutesAt } from './places/timezone.mjs?v=20261201-iana-dst-range-v1';
import {
  swissMeanCheshtaLongitudes,
  selectSwissMeanCheshtaFrameModel,
  swissSelectedFrameObliquityRadians,
  transformSwissJ2000EclipticVectorToDate
} from './swiss-mean-orbit-cheshta.browser.mjs';
import { BPHS_CHESHTA_INPUT_CONTRACT } from './bphs-cheshta-input-audit.browser.mjs';
import {
  bphsCheshtaFromOrbitalElements, bphsGmstDegrees
} from './bphs-swiss-solar-cheshta.browser.mjs';
import { effectiveLahiriSiderealOffsetDegrees } from './effective-lahiri-frame.browser.mjs';


const SE_SUN=SWISS.SUN, SE_MOON=SWISS.MOON, SE_MERCURY=SWISS.MERCURY,
  SE_VENUS=SWISS.VENUS, SE_MARS=SWISS.MARS, SE_JUPITER=SWISS.JUPITER,
  SE_SATURN=SWISS.SATURN;
const SEFLG_SWIEPH=2, SEFLG_SPEED=256, SEFLG_TRUEPOS=16, SEFLG_NONUT=64, SEFLG_EQUATORIAL=2048, SEFLG_J2000=32;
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
const FRAME_ID = 'SWISS_GEOMETRIC_SELECTED_MEAN_ECLIPTIC_OF_DATE_EFFECTIVE_LAHIRI_V2';
const CHESHTA_FRAME_ID = FRAME_ID;
const EQUATORIAL_FRAME_ID = 'SWISS_GEOMETRIC_SELECTED_MEAN_EQUATOR_OF_DATE_V2';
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
  const clock = /^(\d{2}):([0-5]\d)(?::([0-5]\d))?$/.exec(String(time || ''));
  if (!match || !clock) throw new RangeError('Birth date YYYY-MM-DD and local time HH:mm:ss are required');
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const hour = Number(clock[1]), minute = Number(clock[2]), second = Number(clock[3] || 0);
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
      throw new TypeError('Supply a verified IANA timeZone or an exact utcOffsetMinutes');
    }
    // Resolve the exact per-date IANA offset across all supported civil years.
    offset = offsetMinutesAt(timeZone,date,time);
  }
  if (!finite(offset) || Math.abs(offset) > 14*60) {
    throw new RangeError('UTC offset is outside the supported civil-time range');
  }
  const localMs = Date.UTC(year,month-1,day,hour,minute,second,0);
  const utcMs = localMs - offset*60000;
  return Object.freeze({
    year,date,time,hour,minute,second,latitude,longitude,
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
function vectorFromSpherical(position){
  const longitude=position.longitude*RAD,latitude=position.latitude*RAD,radius=position.distance;
  const cosLatitude=Math.cos(latitude);
  return [radius*cosLatitude*Math.cos(longitude),radius*cosLatitude*Math.sin(longitude),radius*Math.sin(latitude)];
}
function sphericalFromVector(vector){
  const distance=Math.hypot(vector[0],vector[1],vector[2]);
  if(!(distance>0))fail('Selected-frame Swiss position vector has zero length');
  return {
    longitude:norm360(Math.atan2(vector[1],vector[0])*DEG),
    latitude:Math.atan2(vector[2],Math.hypot(vector[0],vector[1]))*DEG,
    distance
  };
}
function equatorialFromSelectedEcliptic(vector,obliquity){
  const c=Math.cos(obliquity),s=Math.sin(obliquity);
  return [vector[0],vector[1]*c-vector[2]*s,vector[1]*s+vector[2]*c];
}
function equatorialSphericalFromSelectedEcliptic(vector,obliquity){
  const q=equatorialFromSelectedEcliptic(vector,obliquity);
  return {
    longitude:norm360(Math.atan2(q[1],q[0])*DEG),
    latitude:Math.atan2(q[2],Math.hypot(q[0],q[1]))*DEG,
    distance:Math.hypot(q[0],q[1],q[2])
  };
}
function calculateAscendantAndMc(jdUt,latitude,longitude,obliquity,ayanamsa){
  const theta=norm360(bphsGmstDegrees(jdUt)+longitude)*RAD,phi=latitude*RAD;
  const ascTropical=norm360(Math.atan2(Math.cos(theta),
    -(Math.sin(theta)*Math.cos(obliquity)+Math.tan(phi)*Math.sin(obliquity)))*DEG);
  const mcTropical=norm360(Math.atan2(Math.sin(theta),Math.cos(theta)*Math.cos(obliquity))*DEG);
  return {
    ascendant:norm360(ascTropical-ayanamsa),midheaven:norm360(mcTropical-ayanamsa),
    tropicalAscendant:ascTropical,tropicalMidheaven:mcTropical
  };
}
function createPorphyryCusps(ascendant,midheaven){
  const ic=norm360(midheaven+180),desc=norm360(ascendant+180);
  const third=(start,end,fraction)=>norm360(start+norm360(end-start)*fraction);
  return [
    ascendant,third(ascendant,ic,1/3),third(ascendant,ic,2/3),ic,
    third(ic,desc,1/3),third(ic,desc,2/3),desc,
    third(desc,midheaven,1/3),third(desc,midheaven,2/3),midheaven,
    third(midheaven,ascendant,1/3),third(midheaven,ascendant,2/3)
  ];
}
function localHourAngleDegrees(armc,solarRightAscension) {
  return signedAngle(armc,solarRightAscension);
}
function apparentSolarAltitudeDegrees(jdUt,latitude,swiss) {
  const deltaTSeconds=swiss.eph.deltat(jdUt)*86400;
  const jdTt=jdUt+deltaTSeconds/86400;
  const sun=requiredPosition(
    swiss.eph.calc(jdTt,SE_SUN,SEFLG_EQUATORIAL|SEFLG_TRUEPOS|SEFLG_NONUT,swiss.frameYear),
    'Sun equatorial position at JDUT '+jdUt
  );
  const armc=norm360(bphsGmstDegrees(jdUt)+swiss.longitude);
  const hourAngle=localHourAngleDegrees(armc,sun.longitude)*RAD;
  const phi=latitude*RAD, declination=sun.latitude*RAD;
  const sine=Math.sin(phi)*Math.sin(declination) +
    Math.cos(phi)*Math.cos(declination)*Math.cos(hourAngle);
  return {
    altitude:Math.asin(Math.max(-1,Math.min(1,sine)))*DEG,
    rightAscension:sun.longitude,
    declination:sun.latitude,
    armc
  };
}
function rootSolarCrossing(a,b,rising,latitude,swiss,horizonDegrees=SOLAR_HORIZON_DEGREES) {
  let lo=a,hi=b;
  for(let i=0;i<32;i++) {
    const mid=(lo+hi)/2;
    const value=apparentSolarAltitudeDegrees(mid,latitude,swiss).altitude-horizonDegrees;
    if ((rising && value>=0) || (!rising && value<=0)) hi=mid;
    else lo=mid;
  }
  return (lo+hi)/2;
}
function findSolarEvents(birthJdUt,latitude,swiss,horizonDegrees=SOLAR_HORIZON_DEGREES) {
  const start=birthJdUt-1.55, stop=birthJdUt+1.55, step=20/1440;
  const events=[];
  let previousJd=start;
  let previous=apparentSolarAltitudeDegrees(previousJd,latitude,swiss).altitude-horizonDegrees;
  for(let currentJd=start+step;currentJd<=stop+step/2;currentJd+=step) {
    const bounded=Math.min(currentJd,stop);
    const current=apparentSolarAltitudeDegrees(bounded,latitude,swiss).altitude-horizonDegrees;
    if(previous<0 && current>=0) {
      events.push({kind:'sunrise',jdUt:rootSolarCrossing(previousJd,bounded,true,latitude,swiss,horizonDegrees)});
    } else if(previous>0 && current<=0) {
      events.push({kind:'sunset',jdUt:rootSolarCrossing(previousJd,bounded,false,latitude,swiss,horizonDegrees)});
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
  // Independent geometric half-disc event times are the BPHS Bhava Bala
  // reference. Existing apparent sunrise/sunset remain unchanged for Kala/Hora.
  const halfDiscEvents=findSolarEvents(birth.jdUt,birth.latitude,swiss,0);
  const halfRises=halfDiscEvents.filter(row=>row.kind==='sunrise');
  const halfSets=halfDiscEvents.filter(row=>row.kind==='sunset');
  const halfSunriseBefore=halfRises.filter(row=>row.jdUt<=birth.jdUt).at(-1);
  const halfSunriseAfter=halfRises.find(row=>row.jdUt>birth.jdUt);
  const halfSunsetBefore=halfSets.filter(row=>row.jdUt<=birth.jdUt).at(-1);
  const halfSunsetAfter=halfSets.find(row=>row.jdUt>birth.jdUt);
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
    swiss.eph.calc(birth.jdUt+deltaTSeconds/86400,SE_SUN,SEFLG_EQUATORIAL|SEFLG_TRUEPOS|SEFLG_NONUT,swiss.frameYear),
    'Sun equatorial birth position'
  );
  const localArmc=norm360(bphsGmstDegrees(birth.jdUt)+birth.longitude);
  const apparentSolarHour=norm24(
    12+localHourAngleDegrees(localArmc,sunEq.longitude)/15
  );
  return Object.freeze({
    solarCalendarDay,day,night:!day,tribhagaIndex,horaStep,
    apparentSolarHour,
    abdaLord:owners.abdaLord,masaLord:owners.masaLord,dinaLord:owners.dinaLord,
    abdaMasaEpochVerified:owners.abdaMasaEpochVerified,
    abdaMasaEpochStatus:owners.abdaMasaEpochStatus,
    aharganaEpochAnchor:owners.aharganaEpochAnchor,
    aharganaAnchorDate:owners.aharganaAnchorDate,
    horaLord,tribhagaLord,ahargana:owners.ahargana,
    sunriseJdUt:lastRise.jdUt,sunsetJdUt:sunset.jdUt,nextSunriseJdUt:nextRise.jdUt,
    halfSunriseBeforeJdUt:halfSunriseBefore?.jdUt??null,
    halfSunriseAfterJdUt:halfSunriseAfter?.jdUt??null,
    halfSunsetBeforeJdUt:halfSunsetBefore?.jdUt??null,
    halfSunsetAfterJdUt:halfSunsetAfter?.jdUt??null,
    sunriseApprox:true,
    solarTimeMethod:'Swiss .se1 J2000 geometric Sun vector transformed to the selected IAU-1976/Owen mean equator-of-date; GMST; standard −0.8333° horizon; 32-step bisection',
    solarTimeFrameId:EQUATORIAL_FRAME_ID,
    epochJdUt:birth.jdUt,
    source:'Swiss Ephemeris 2.10.03 SWIEPH .se1, transformed to the selected IAU-1976/Owen mean equator-of-date',
    sunriseModelUncertainty:'Sea-level −0.8333° standard horizon; local elevation, pressure and weather are not modelled'
  });
}
/**
 * BPHS I Chapter 28 verses 2–6: Ishta/Kashta from Uchcha and Cheshta Rasmis.
 * Uchcha Rasmi = 1 + Uchcha Bala/10. Cheshta Rasmi = 1 + Cheshta-for-Phala/10.
 * Verse 6 then gives the mean of the two Virupa inputs; Kashta complements 60.
 * Sun and Moon use the separate Chapter 28 Cheshta-Kendra rules, not their
 * sixfold Shadbala Cheshta components.
 */
export async function createTrueBphsShadbalaSwissEngine({initialDate=null}={}) {
  const swe=initialDate?await getSwe({date:String(initialDate)}):await getSwe();
  swe.setSiderealLahiri();
  // Loaded files are scoped to the requested birth date, not the complete
  // 600–2999 catalogue. Solar-event refinement can cross a 600-year file
  // boundary, so calculate() loads the groups covering its ±2-day window.
  let loadedTables=Object.freeze([...(swe.loadedEphemerisFiles||[])]);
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
    calc(jdTt,body,flags=0,civilYear=null){
      if(!finite(jdTt))fail('A finite TT Julian Day is required for Swiss geometric position');
      const frameModel=selectSwissMeanCheshtaFrameModel(jdTt,civilYear);
      const obliquity=swissSelectedFrameObliquityRadians(jdTt,frameModel);
      const sample=epoch=>{
        const raw=swe.calc(epoch,body,SEFLG_SWIEPH|SEFLG_SPEED|SEFLG_TRUEPOS|SEFLG_NONUT|SEFLG_J2000);
        if(!raw||![raw.longitude,raw.latitude,raw.distance].every(finite)||!(raw.distance>0))
          fail('Swiss Ephemeris returned an incomplete J2000 geometric .se1 position for body '+body);
        const j2000=vectorFromSpherical(raw);
        const selectedVector=transformSwissJ2000EclipticVectorToDate(j2000,epoch,frameModel);
        return {vector:selectedVector,...sphericalFromVector(selectedVector)};
      };
      const current=sample(jdTt),before=sample(jdTt-0.5),after=sample(jdTt+0.5);
      const output=(flags&SEFLG_EQUATORIAL)
        ?equatorialSphericalFromSelectedEcliptic(current.vector,obliquity)
        :current;
      return {
        longitude:output.longitude,latitude:output.latitude,distance:output.distance,
        longitudeSpeed:signedAngle(after.longitude,before.longitude),
        latitudeSpeed:after.latitude-before.latitude,
        distanceSpeed:after.distance-before.distance,ephemeris:'SWIEPH',
        referenceFrameId:(flags&SEFLG_EQUATORIAL)?EQUATORIAL_FRAME_ID:FRAME_ID,
        frameModel,geometric:true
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
    get loadedTables(){return loadedTables;},
    get loadedEphemerisFiles(){return loadedTables;},
    ephemerisFilesLoaded:true,
    productionIntegrationAllowed:true,
    researchOnly:false,
    async trueLongitudesAtTt(jdTt) {
      if(!finite(jdTt)||jdTt<julday(YEAR_MIN,1,1,0)||jdTt>=julday(YEAR_MAX+1,1,1,0))
        throw new RangeError('A TT Julian Day within calendar years 600–2999 is required');
      const requiredDate=new Date((jdTt-JD_UNIX_EPOCH)*DAY_MS).toISOString().slice(0,10);
      await swe.ensureEphemerisFilesForDate?.(requiredDate);
      loadedTables=Object.freeze([...(swe.loadedEphemerisFiles||[])]);
      swiss.loadedTables=loadedTables;
      const effectiveLahiriOffsetDegrees=effectiveLahiriSiderealOffsetDegrees(swiss.swe,jdTt);
      if(!finite(effectiveLahiriOffsetDegrees)) fail('Effective Lahiri offset at the requested TT epoch is unavailable');
      const lahiriAyanamsaDegrees=effectiveLahiriOffsetDegrees;
      const planets={};
      for(const [tamil,english,body] of BODY_ROWS) {
        const position=requiredPosition(
          eph.calc(jdTt,body,SEFLG_SPEED|SEFLG_TRUEPOS|SEFLG_NONUT,birth.year),
          'Swiss geometric true position '+english+' at TT JD '+jdTt
        );
        planets[english]=Object.freeze({
          tropicalGeometricTrueLongitude:position.longitude,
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
      const windowDates=[
        String(input?.date||civilBirth.date||''),
        new Date(civilBirth.utcMs-2*DAY_MS).toISOString().slice(0,10),
        new Date(civilBirth.utcMs+2*DAY_MS).toISOString().slice(0,10)
      ].filter(date=>{
        const year=Number(String(date).slice(0,4));
        return year>=YEAR_MIN&&year<=YEAR_MAX;
      });
      await Promise.all([...new Set(windowDates)].map(date=>swe.ensureEphemerisFilesForDate?.(date)));
      const requiredFiles=[...new Set(windowDates.flatMap(swissEphemerisFilesForDate))];
      loadedTables=Object.freeze([...(swe.loadedEphemerisFiles||[])]);
      if(requiredFiles.some(name=>!loadedTables.includes(name))){
        fail('Swiss Ephemeris .se1 files for the natal solar calculation window are incomplete');
      }
      swiss.loadedTables=loadedTables;
      // Resolve one civil UTC instant to UT1 + TT. The local Swiss `.se1`
      // provider supplies the offline planetary states and the same Lahiri frame;
      // the shared assembler handles all seven grahas.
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
      const swissContext={...swiss,latitude:birth.latitude,longitude:birth.longitude,frameYear:birth.year};
      const deltaTSeconds=(birth.jdTt-birth.jdUt)*86400;
      const jdTt=birth.jdTt;
      const frameModel=selectSwissMeanCheshtaFrameModel(birth.jdTt,birth.year);
      const selectedMeanObliquity=swissSelectedFrameObliquityRadians(birth.jdTt,frameModel);

      // Keep Swiss geometric true positions and the matching five-planet mean/aphelion
      // inputs at the same epoch in the Effective Lahiri ecliptic-of-date frame.
      const effectiveLahiriOffset=effectiveLahiriSiderealOffsetDegrees(
        swiss.swe,birth.jdTt
      );
      if(!finite(effectiveLahiriOffset)) fail('Date-specific Effective Lahiri offset is unavailable');
      // Display/report ayanamsa must be the exact offset subtracted from every
      // Swiss longitude, not a separate UT-only ayanamsa call at the TT epoch.
      const ayanamsa=effectiveLahiriOffset;
      const offsetBefore=effectiveLahiriSiderealOffsetDegrees(
        swiss.swe,birth.jdTt-0.5
      );
      const offsetAfter=effectiveLahiriSiderealOffsetDegrees(
        swiss.swe,birth.jdTt+0.5
      );
      const effectiveLahiriOffsetRate=signedAngle(offsetAfter,offsetBefore);

      const tropicalByName={},equatorialByName={};
      for(const [tamil,english,body] of BODY_ROWS) {
        const tropical=requiredPosition(eph.calc(jdTt,body,SEFLG_SPEED|SEFLG_TRUEPOS|SEFLG_NONUT,birth.year),'Swiss '+english+' ecliptic position');
        const equatorial=requiredPosition(eph.calc(jdTt,body,SEFLG_EQUATORIAL|SEFLG_TRUEPOS|SEFLG_NONUT,birth.year),'Swiss '+english+' equatorial position');
        tropicalByName[tamil]=tropical;
        equatorialByName[tamil]=equatorial;
      }
      // Rahu/Ketu are Mean Node in SMV ASTRO. Transform the Swiss J2000 mean-node
      // vector through the same selected IAU/Owen frame as the seven grahas.
      const nodeMeanTropical=requiredPosition(
        eph.calc(jdTt,SWISS.MEAN_NODE,SEFLG_SPEED|SEFLG_TRUEPOS|SEFLG_NONUT,birth.year),
        'Swiss selected-frame SE_MEAN_NODE at the natal TT epoch'
      );
      const meanNodeLongitude=norm360(nodeMeanTropical.longitude-effectiveLahiriOffset);
      const meanNodeSpeed=nodeMeanTropical.longitudeSpeed-effectiveLahiriOffsetRate;
      const planetRows=BODY_ROWS.map(([tamil,english])=>{
        const p=tropicalByName[tamil];
        const longitude=norm360(p.longitude-effectiveLahiriOffset);
        const speed=p.longitudeSpeed-effectiveLahiriOffsetRate;
        const row={
          name:tamil,englishName:english,longitude,speed,
          eclipticLatitude:p.latitude,
          bhava:null,retrograde:speed<0,
          tropicalGeometricLongitude:p.longitude,
          tropicalGeometricLatitude:p.latitude,
          referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,
          speedFrameId:FRAME_ID,eclipticLatitudeFrameId:FRAME_ID,
          epochJdUt:birth.jdUt,
          positionSource:'Swiss Ephemeris 2.10.03 SWIEPH .se1 J2000 geometric geocentric vector transformed to selected '+frameModel+' mean ecliptic-of-date'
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
        positionSource:'Swiss SE_MEAN_NODE J2000 vector transformed to selected '+frameModel+' mean ecliptic-of-date, then Effective Lahiri'
      });
      planetRows.push({
        name:'கேது',englishName:'Mean South Node',longitude:norm360(meanNodeLongitude+180),
        speed:meanNodeSpeed,eclipticLatitude:-nodeMeanTropical.latitude,bhava:null,
        retrograde:meanNodeSpeed<0,nodeModel:'MEAN_NODE',
        referenceFrameId:FRAME_ID,longitudeFrameId:FRAME_ID,
        speedFrameId:FRAME_ID,eclipticLatitudeFrameId:FRAME_ID,
        epochJdUt:birth.jdUt,
        positionSource:'Swiss SE_MEAN_NODE + 180° in selected '+frameModel+' mean ecliptic-of-date, then Effective Lahiri'
      });

      // Build Porphyry Bhava Madhya from the same selected mean ecliptic/equator
      // frame used by the DE441 online engine; derive Sripati Arambha as the
      // midpoint of adjacent Madhya cusps.
      const ascMc=calculateAscendantAndMc(
        birth.jdUt,birth.latitude,birth.longitude,selectedMeanObliquity,effectiveLahiriOffset
      );
      const porphyryCusps=createPorphyryCusps(ascMc.ascendant,ascMc.midheaven);
      const sripati=createSripatiCusps(porphyryCusps);
      for(const row of planetRows) {
        if(!BPHS_PLANETS.includes(row.name)) {row.bhava=null;continue;}
        row.bhava=housePlacement(row.longitude,sripati.arambha);
        if(!Number.isInteger(row.bhava))
          fail(row.name+' is exactly on a Sripati Arambha/Bhava Sandhi boundary; Sthana Bala is withheld');
      }
      const bhavas=sripati.madhya.map((longitude,index)=>({
        house:index+1,longitude,referenceFrameId:FRAME_ID,epochJdUt:birth.jdUt,
        cuspKind:'SRIPATI_BHAVA_MADHYA_FROM_SELECTED_FRAME_PORPHYRY'
      }));

      const declinations={
        referenceFrameId:EQUATORIAL_FRAME_ID,epochJdUt:birth.jdUt,
        values:Object.fromEntries(BODY_ROWS.map(([tamil])=>[tamil,equatorialByName[tamil].latitude]))
      };
      const cheshtaInputs={};
      for(const [tamil,english] of FIVE_ROWS) {
        const body=BODY_ROWS.find(row=>row[1]===english)?.[2];
        if(!Number.isInteger(body)) fail('Swiss body id is unavailable for Cheshta graha '+english);
        const meanModel=swissMeanCheshtaLongitudes(
          swiss.swe,body,english,jdTt,effectiveLahiriOffset,birth.year
        );
        // Use the same geometric geocentric true-longitude definition as the chart
        // rows; the same geometric-position definition is used for Cheshta and chart longitudes.
        const swissTrue=requiredPosition(
          eph.calc(birth.jdTt,body,SEFLG_SPEED|SEFLG_TRUEPOS|SEFLG_NONUT,birth.year),
          'Swiss geometric geocentric true longitude for Cheshta '+english
        );
        const trueInLahiri=norm360(swissTrue.longitude-effectiveLahiriOffset);
        cheshtaInputs[tamil]={
          meanLongitude:meanModel.meanLongitude,
          meanSunLongitude:meanModel.meanSunLongitude,
          meanPlanetLongitude:meanModel.ownHeliocentricMeanLongitude,
          truePlanetLongitude:trueInLahiri,
          sheeghroccheyaLongitude:meanModel.sheeghroccheyaLongitude,
          meanSunFrameId:CHESHTA_FRAME_ID,
          meanPlanetFrameId:CHESHTA_FRAME_ID,
          truePlanetFrameId:CHESHTA_FRAME_ID,
          sheeghroccaFrameId:CHESHTA_FRAME_ID,
          epochJdUt:birth.jdUt,
          epochJdTt:jdTt,
          meanLongitudeMethod:meanModel.meanLongitudeMethod,
          meanLongitudeModel:meanModel.meanLongitudeModel,
          meanFrameModel:meanModel.frameModel,
          meanFrameConversion:meanModel.frameConversion,
          roleConvention:meanModel.roleConvention,
          sheeghroccheyaMethod:meanModel.sheeghroccheyaMethod,
          trueLongitudeMethod:'Swiss Ephemeris SWIEPH|SPEED|TRUEPOS|NONUT geometric geocentric tropical ecliptic-of-date, converted to same-epoch Effective Lahiri',
          swissTrueLongitudeTropical:swissTrue.longitude,
          swissTrueLongitudeLatitude:swissTrue.latitude,
          swissTrueLongitudeSpeed:swissTrue.longitudeSpeed,
          swissMeanLongitudeFrame:'mean-ecliptic-J2000 -> mean-ecliptic-of-date -> Effective Lahiri',
          trueLongitudeFrameConversion:'Swiss tropical geometric geocentric true longitude minus same-epoch Effective Lahiri offset',
          meanFrameConversion:meanModel.frameConversion,
          source:Object.freeze({
            meanLongitude:meanModel.meanLongitudeMethod,
            sheeghroccheya:meanModel.sheeghroccheyaMethod,
            trueLongitude:'Swiss Ephemeris 2.10.03 SWIEPH .se1 geometric geocentric true longitude, tropical ecliptic-of-date (TRUEPOS|NONUT)',
            frameRelation:'Swiss same-planet/Earth mean-anomaly vectors, Swiss geometric geocentric true longitude and same-planet osculating aphelion are represented in the same-epoch Effective Lahiri ecliptic-of-date frame'
          })
        };
      }
      const temporal=calculateTemporalContext(birth,swissContext);
      const result=assembleUnifiedBphsShadbala({
        planetRows,bhavas,temporal,declinations,cheshtaInputs,
        frameId:FRAME_ID,epochJdUt:birth.jdUt,epochJdTt:birth.jdTt,epochJdTdb:null,
        method:'TRUE_BPHS_SHADBALA_SWISS_EPHE',
        source:'Brihat Parashara Hora Shastra, R. Santhanam Vol I, Chapter 27; Chapter 26 Drig source helpers'
      });
      return Object.freeze({
        engine:'TRUE_BPHS_SHADBALA_SWISS_EPHE',
        version:'1.0.0-swiss-se1',
        status:'PRODUCTION',
        researchOnly:false,productionIntegrationAllowed:true,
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
          source:'Swiss Ephemeris 2.10.03 SWIEPH .se1 transformed from J2000 into the selected mean ecliptic/equator of date',
          positionDefinition:'Geometric geocentric J2000 target position transformed to the selected IAU-1976/Owen mean ecliptic-of-date; no light-time or aberration correction',
          timeScale:'Birth civil time is resolved from the supplied IANA timezone or explicit UTC offset; Swiss swe_utc_to_jd supplies UT1 and TT; local orbital elements are queried at TT.',
          frameModel,outputFrame:frameModel==='IAU_1976'?'IAU-1976 mean ecliptic of date':'Owen 1990 mean ecliptic of date',
          trueLongitudeFrame:'Swiss J2000 geometric geocentric vectors are transformed to the selected IAU-1976/Owen mean ecliptic-of-date, then converted using the same-epoch Effective Lahiri offset; Mean and Śīghroccheya use J2000 orbital vectors transformed by the same selected frame.',
          effectiveLahiriOffsetDegrees:effectiveLahiriOffset,
          effectiveLahiriOffsetRateDegreesPerDay:effectiveLahiriOffsetRate,
          lahiriAyanamsaDegrees:ayanamsa,
          loadedEphemerisFiles:swiss.loadedTables
        }),
        bhava:Object.freeze({
          system:'Sripati',
          source:'Selected-frame GMST/mean obliquity ascendant and MC; Porphyry trisectors; Arambha = midpoint of adjacent Madhya cusps',
          madhya:Object.freeze(sripati.madhya),
          arambha:Object.freeze(sripati.arambha),
          ascendant:ascMc.ascendant,
          midheaven:ascMc.midheaven,
          vertex:null,
          referenceFrameId:FRAME_ID
        }),
        solarTime:temporal,
        frame:Object.freeze({
          id:FRAME_ID,epochJdUt:birth.jdUt,frameModel,
          outputFrame:frameModel==='IAU_1976'?'IAU-1976 mean ecliptic of date':'Owen 1990 mean ecliptic of date',
          coordinateSystem:'Chart/Bhava and five-graha Cheshta: selected mean ecliptic-of-date, Effective Lahiri sidereal',
          trueLongitudeSource:'Swiss .se1 geometric J2000 vectors transformed to selected mean ecliptic-of-date',
          cheshtaTrueLongitudeSource:'Swiss .se1 geometric J2000 vectors transformed to selected IAU-1976/Owen mean ecliptic-of-date, converted to same-epoch Effective Lahiri',
          cheshtaMeanLongitudeSource:'same-planet and Earth mean-anomaly vectors differenced for geocentric Mean Longitude; own-planet aphelion direction for Śīghroccheya; IAU-1976 precession for 1799–2202 and Owen 1990 outside; Effective Lahiri',
          cheshtaSheeghroccheyaSource:'Swiss same-planet own heliocentric osculating aphelion direction, J2000 vectors precessed to date and converted to Effective Lahiri',
          meanLongitudeSource:'All five planets use the same-planet/Earth mean-anomaly vector difference to form a geocentric mean direction',
          sheeghroccheyaSource:'Same planet own heliocentric osculating aphelion direction',
          meanSunLongitudeSource:'Swiss Earth/planet vector calculation uses the same-planet geocentric mean-direction rule',
          cheshtaCalculationFrameId:CHESHTA_FRAME_ID,
          swissTrueToEffectiveLahiri:'Selected-frame Swiss geocentric geometric true longitude minus same-epoch Effective Lahiri offset',
          effectiveLahiriOnly:true,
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
            virupa:value.virupa,meanLongitudeMethod:row.meanLongitudeMethod,
            meanLongitudeModel:row.meanLongitudeModel,trueLongitudeMethod:row.trueLongitudeMethod,
            swissMeanLongitudeTropical:row.swissMeanLongitudeTropical,
            swissTrueLongitudeTropical:row.swissTrueLongitudeTropical,
            referenceFrameId:CHESHTA_FRAME_ID,source:'BPHS I Ch27 vv24–25 arithmetic; same-planet/Earth Swiss mean-anomaly vectors + geometric geocentric true longitude + own-planet aphelion in Effective Lahiri'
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
  chartPlanetPositionSource:'Swiss Ephemeris 2.10.03 SWIEPH .se1 geometric geocentric true positions (TRUEPOS|NONUT)',
  fiveGrahaCheshtaTrueLongitudeSource:'Swiss Ephemeris SWIEPH .se1 geometric geocentric true tropical ecliptic-of-date (TRUEPOS|NONUT), converted to same-epoch Effective Lahiri',
  fiveGrahaMeanLongitudeSource:'Swiss same-planet/Earth circularized mean-anomaly vectors differenced to geocentric Mean Longitude; modern osculating elements, not classical BPHS-certified',
  fiveGrahaSheeghroccheyaSource:'Swiss same-planet heliocentric osculating aphelion direction; J2000-to-date precession and Effective Lahiri conversion',
  productionIntegrationAllowed:true,
  classicalCertificationDefault:false,
  scope:Object.freeze({startYear:600,endYear:2999,grahas:7,components:6})
});
