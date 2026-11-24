/**
 * Research-only BPHS Ch27 vv24-25 input inspection.
 *
 * Reads each planet's own existing Saura mean longitude and Swiss Lahiri
 * geocentric true longitude, plus BOTH Swiss mean orbital apsides. It never
 * combines them or calculates Cheshta Bala: Saura and Swiss Lahiri frames
 * are not yet proven equivalent, and neither Swiss apsis is certified as
 * BPHS Seeghroccheya.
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
    throw new RangeError('Valid local date YYYY-MM-DD, time HH:MM and UTC offset minutes are required');
  const year=Number(dm[1]),month=Number(dm[2]),day=Number(dm[3]);
  const hour=Number(tm[1]),minute=Number(tm[2]);
  const check=new Date(Date.UTC(year,month-1,day));
  if(year<600||year>2999||check.getUTCFullYear()!==year||
     check.getUTCMonth()!==month-1||check.getUTCDate()!==day||hour>23||minute>59)
    throw new RangeError('Date/time is outside supported Gregorian years 600–2999');
  // Convert the supplied local civil time to UTC before Swiss UTC-to-JD.
  const utcMillis=Date.UTC(year,month-1,day,hour,minute)-utcOffsetMinutes*60000;
  const utc=new Date(utcMillis);
  return Object.freeze({
    local:Object.freeze({year,month,day,hour,minute,utcOffsetMinutes}),
    utc:Object.freeze({
      year:utc.getUTCFullYear(),month:utc.getUTCMonth()+1,day:utc.getUTCDate(),
      hour:utc.getUTCHours(),minute:utc.getUTCMinutes(),second:0
    })
  });
}

/**
 * Diagnostic only. No output is eligible for BPHS Cheshta arithmetic until
 * both the common longitude origin and the Seeghroccheya interpretation
 * have been independently established.
 */
export async function inspectSwissBphsCheshtaInputs(birth) {
  const civil=parseBirth(birth);
  const swe=await getSwe();
  swe.setSiderealLahiri();
  const u=civil.utc;
  const jd=swe.utcToJd(u.year,u.month,u.day,u.hour,u.minute,u.second);
  if(!finite(jd?.et)||!finite(jd?.ut))throw new Error('Swiss UTC-to-JD did not return finite ET and UT');
  const planets=PLANETS.map(({name,body})=>{
    const ownMean=sauraMeanOrbitalLongitude(jd.ut,name);
    const truePosition=swe.trueGeocentricPosition(jd.et,body);
    const apsides=swe.meanApsides(jd.et,body);
    return Object.freeze({
      planet:name,
      meanLongitude:Object.freeze({
        value:ownMean,
        source:'Existing Saura classical mean-motion source; this planet own mean, no Sun substitution',
        frame:'traditional-Saura-nirayana / Ujjain mean meridian',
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
      swissMeanApsides:Object.freeze({
        perihelion:Object.freeze({...apsides.perihelion}),
        aphelion:Object.freeze({...apsides.aphelion}),
        method:apsides.method,
        flags:apsides.flags,
        source:apsides.source,
        interpretation:'Swiss mean orbital perihelion/aphelion outputs; BPHS Seeghroccheya mapping not established'
      }),
      framesCompatible:false,
      eligibleForCheshtaArithmetic:false
    });
  });
  return Object.freeze({
    birth:civil,
    julianDay:Object.freeze({et:jd.et,ut:jd.ut}),
    ephemeris:'Swiss Ephemeris 2.10.03 local WASM with SWIEPH .se1 files',
    loadedEphemerisFiles:Object.freeze(swe.loadedEphemerisFiles.slice()),
    planets:Object.freeze(planets),
    status:'RESEARCH_INPUTS_ONLY',
    canCalculateCheshtaBala:false,
    commonFrameStatus:'NOT_ESTABLISHED',
    seeghroccheyaStatus:'NOT_ESTABLISHED',
    blockers:Object.freeze([
      'Saura mean longitude is referenced to the traditional Saura/Ujjain nirayana system; Swiss true longitude and mean apsides use Lahiri sidereal projection. A documented epoch/origin transformation is still required; subtracting Lahiri ayanamsa by assumption is not accepted.',
      'Swiss swe_nod_aps returns mean orbital perihelion and aphelion vectors. Their meanings are orbital apsides; BPHS Seeghroccheya is not automatically equivalent to either output.',
      'BPHS Ch27 vv24-25 specifies the three input roles and arithmetic, but does not prescribe these numerical ephemeris algorithms.'
    ]),
    productionShadbalaChanged:false
  });
}
