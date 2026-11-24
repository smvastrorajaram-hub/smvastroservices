/**
 * Research-only BPHS Ch27 vv24-25 input inspection.
 *
 * Numerically places the provisional Saura classical mean input and Swiss
 * geocentric true position / mean orbital apsides in one Effective Lahiri
 * ecliptic-of-date frame. The Burgess/IAU76 Saura zero point remains a
 * historically model-dependent, independently unvalidated assumption.
 *
 * It does not certify the BPHS meaning of the selected Mean or Seeghroccheya,
 * and it never calculates Cheshta Bala or changes production Shadbala.
 */
import { getSwe, C } from './wasm-provider.mjs';
import { sauraFivePlanetCheshtaInputs } from './saura-classical-mean-motion.browser.mjs';
import {
  sauraNativeOffsetDegreesFromBurgessIau76,
  effectiveLahiriSiderealOffsetDegrees,
  transferSauraMeanToEffectiveLahiri,
  TRUE_BPHS_LAHIRI_FRAME_ID
} from './effective-lahiri-frame.browser.mjs';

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
 * Diagnostic only. Values are numerically expressed in the same coordinate
 * frame, but their BPHS source semantics and the historical Saura zero point
 * are not independently certified. No Cheshta arithmetic is permitted.
 */
export async function inspectSwissBphsCheshtaInputs(birth) {
  const civil=parseBirth(birth);
  const swe=await getSwe();
  swe.setSiderealLahiri();
  const u=civil.utc;
  const jd=swe.utcToJd(u.year,u.month,u.day,u.hour,u.minute,u.second);
  if(!finite(jd?.et)||!finite(jd?.ut))
    throw new Error('Swiss UTC-to-JD did not return finite ET and UT');

  const sauraNativeOffset=sauraNativeOffsetDegreesFromBurgessIau76(jd.ut);
  const effectiveLahiriOffset=effectiveLahiriSiderealOffsetDegrees(swe,jd.et);
  const transfer=value=>transferSauraMeanToEffectiveLahiri(
    value,sauraNativeOffset,effectiveLahiriOffset
  );

  const planets=PLANETS.map(({name,body})=>{
    const saura=sauraFivePlanetCheshtaInputs(jd.ut,name);
    const truePosition=swe.trueGeocentricPosition(jd.et,body);
    const apsides=swe.meanApsides(jd.et,body);
    const inner=name==='Mercury'||name==='Venus';
    return Object.freeze({
      planet:name,
      meanLongitude:Object.freeze({
        nativeValue:saura.meanLongitude,
        value:transfer(saura.meanLongitude),
        source:'Existing Saura-paksha classical mean-motion selector',
        selection:inner
          ?'Mean Sun is the classical geocentric mean position for Mercury/Venus'
          :'Own planetary mean revolution for superior planet',
        nativeFrame:'traditional-Saura-nirayana / Ujjain mean meridian',
        finalFrame:TRUE_BPHS_LAHIRI_FRAME_ID,
        BPHSNumericalMethodCertified:false
      }),
      ownOrbitParameter:Object.freeze({
        nativeValue:saura.ownMeanOrbitLongitude,
        value:transfer(saura.ownMeanOrbitLongitude),
        role:inner
          ?'Mercury/Venus śīghra-apogee revolution parameter; not their geocentric mean longitude'
          :'Own planetary mean revolution parameter',
        nativeFrame:'traditional-Saura-nirayana / Ujjain mean meridian',
        finalFrame:TRUE_BPHS_LAHIRI_FRAME_ID
      }),
      classicalSheeghroccheyaCandidate:Object.freeze({
        nativeValue:saura.sheeghrocha,
        value:transfer(saura.sheeghrocha),
        model:'Provisional extant Saura-paksha / Sūryasiddhānta selector',
        finalFrame:TRUE_BPHS_LAHIRI_FRAME_ID,
        BPHSMappingCertified:false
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
        frame:'Lahiri sidereal ecliptic-of-date',
        interpretation:'Swiss mean orbital perihelion/aphelion outputs; BPHS Seeghroccheya mapping not established'
      }),
      coordinateFramesNumericallyAligned:true,
      bphsInputSemanticsEstablished:false,
      eligibleForCheshtaArithmetic:false
    });
  });

  return Object.freeze({
    birth:civil,
    julianDay:Object.freeze({et:jd.et,ut:jd.ut}),
    ephemeris:'Swiss Ephemeris 2.10.03 local WASM with SWIEPH .se1 files',
    loadedEphemerisFiles:Object.freeze(swe.loadedEphemerisFiles.slice()),
    frame:Object.freeze({
      id:TRUE_BPHS_LAHIRI_FRAME_ID,
      coordinateSystem:'Effective Lahiri sidereal ecliptic-of-date',
      sauraNativeOffsetDegrees:sauraNativeOffset,
      effectiveLahiriOffsetDegrees:effectiveLahiriOffset,
      transfer:'Saura longitude + Burgess/IAU76 native offset - same-epoch Swiss Effective Lahiri offset',
      historicalZeroPointIndependentlyValidated:false
    }),
    planets:Object.freeze(planets),
    status:'RESEARCH_INPUTS_COMMON_FRAME_ONLY',
    canCalculateCheshtaBala:false,
    commonFrameStatus:'NUMERICALLY_ALIGNED_BUT_HISTORICALLY_UNVALIDATED',
    seeghroccheyaStatus:'NOT_ESTABLISHED',
    blockers:Object.freeze([
      'The Burgess 1860 / IAU76 Saura zero-point transfer is implemented, but has not been independently checked against printed Saura-paksha mean tables at multiple epochs.',
      'For Mercury and Venus, the Saura revolution parameters are śīghra-apogee parameters; classical geocentric mean positions coincide with mean Sun. Treating those parameters as their own geocentric Mean would change the classical model.',
      'Swiss mean perihelion/aphelion are orbital apsides. Neither is established as the BPHS moving ucca / Seeghroccheya by the Sanskrit verse or an accepted commentary.',
      'BPHS Ch27 vv24-25 does not prescribe a modern numerical ephemeris or a Saura-to-Lahiri historical zero-point conversion.'
    ]),
    productionShadbalaChanged:false
  });
}
