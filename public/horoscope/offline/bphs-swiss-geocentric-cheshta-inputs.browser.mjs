/**
 * Research-only BPHS Ch27 vv24-25 input inspection.
 *
 * Retrieves each planet's OWN existing Saura mean longitude, Swiss
 * geocentric true longitude from the local .se1 files, and Swiss mean
 * perihelion/apsides output. It deliberately does NOT combine these values:
 * Saura mean and Swiss Lahiri true longitude are not yet in a proven common
 * frame, and Swiss mean perihelion has not been proven equivalent to BPHS
 * Seeghroccheya/apogee. No Shadbala result is calculated or returned.
 */
import { getSwe, C } from './wasm-provider.mjs';
import { sauraMeanOrbitalLongitude } from './saura-classical-mean-motion.browser.mjs';

const PLANETS = Object.freeze([
  Object.freeze({name:'Mars',body:C.MARS}),
  Object.freeze({name:'Mercury',body:C.MERCURY}),
  Object.freeze({name:'Jupiter',body:C.JUPITER}),
  Object.freeze({name:'Venus',body:C.VENUS}),
  Object.freeze({name:'Saturn',body:C.SATURN})
]);
const finite = value => typeof value === 'number' && Number.isFinite(value);

function parseBirth({date,time,utcOffsetMinutes}={}) {
  const dm = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(String(date||''));
  const tm = /^(\\d{2}):(\\d{2})$/.exec(String(time||''));
  if(!dm||!tm||!finite(utcOffsetMinutes)||Math.abs(utcOffsetMinutes)>840)
    throw new RangeError('Valid date YYYY-MM-DD, time HH:MM and UTC offset minutes are required');
  const year=Number(dm[1]),month=Number(dm[2]),day=Number(dm[3]);
  const hour=Number(tm[1]),minute=Number(tm[2]);
  const check=new Date(Date.UTC(year,month-1,day));
  if(year<600||year>2999||check.getUTCFullYear()!==year||
     check.getUTCMonth()!==month-1||check.getUTCDate()!==day||hour>23||minute>59)
    throw new RangeError('Date/time is outside supported Gregorian years 600–2999');
  return {year,month,day,hour,minute};
}

/**
 * Inspect all 3 requested inputs for the five grahas.
 * Output is diagnostic only; it is unsafe to feed into Cheshta arithmetic
 * until mean/true frame reconciliation and Seeghroccheya semantics are signed off.
 */
export async function inspectSwissBphsCheshtaInputs(birth) {
  const civil=parseBirth(birth);
  const swe=await getSwe();
  swe.setSiderealLahiri();
  const jd=swe.utcToJd(civil.year,civil.month,civil.day,civil.hour,civil.minute,0);
  if(!finite(jd?.et)||!finite(jd?.ut))throw new Error('Swiss UTC-to-JD did not return finite ET and UT');
  const planets=PLANETS.map(({name,body})=>{
    const ownMean=sauraMeanOrbitalLongitude(jd.ut,name);
    const truePosition=swe.trueGeocentricPosition(jd.et,body);
    const meanApsis=swe.meanApsides(jd.et,body);
    return Object.freeze({
      planet:name,
      meanLongitude:Object.freeze({
        value:ownMean,
        source:'Existing Saura classical mean-motion source; planet own mean, no Sun substitution',
        frame:'traditional-Saura-nirayana',
        BPHSNumericalMethodCertified:false
      }),
      trueLongitude:Object.freeze({
        value:truePosition.longitude,
        source:truePosition.source,
        definition:truePosition.positionDefinition,
        frame:truePosition.coordinateFrame,
        ephemeris:truePosition.ephemeris,
        retFlag:truePosition.retFlag
      }),
      seeghroccheyaCandidate:Object.freeze({
        value:meanApsis.perihelion.longitude,
        source:meanApsis.source,
        rawMeaning:'Swiss mean perihelion vector longitude',
        mapping:'Not certified as BPHS Seeghroccheya/apogee',
        frame:'Swiss sidereal output; physical origin/role requires confirmation'
      }),
      framesCompatible:false,
      eligibleForCheshtaArithmetic:false
    });
  });
  return Object.freeze({
    birth:Object.freeze({...birth}),
    julianDay:Object.freeze({et:jd.et,ut:jd.ut}),
    ephemeris:'Swiss Ephemeris 2.10.03 local WASM with SWIEPH .se1 files',
    loadedEphemerisFiles:Object.freeze(swe.loadedEphemerisFiles.slice()),
    planets:Object.freeze(planets),
    status:'RESEARCH_INPUTS_ONLY',
    canCalculateCheshtaBala:false,
    blockers:Object.freeze([
      'Existing Saura own-planet Mean Longitude is traditional-Saura-nirayana; reconcile its epoch/reference frame with Swiss Lahiri geocentric True Longitude.',
      'Swiss swe_nod_aps mean perihelion output has not been proven equivalent to the BPHS Seeghroccheya/apogee for each planet.',
      'BPHS Ch27 vv24-25 specifies the three input roles and arithmetic, not these numerical ephemeris algorithms.'
    ]),
    productionShadbalaChanged:false
  });
}
