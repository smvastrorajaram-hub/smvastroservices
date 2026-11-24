/**
 * Research-only BPHS Ch27 vv24-25 input inspection.
 *
 * Keeps the source coordinate frames separate:
 * - Saura classical Mean / own revolution / Sheeghroccheya candidates remain
 *   in their native traditional Saura-nirayana / Ujjain mean-meridian frame.
 * - Swiss geocentric true positions and Swiss mean apsides are reported in
 *   Swiss Lahiri sidereal ecliptic coordinates.
 *
 * No Saura-to-Lahiri conversion is performed. No values from different
 * frames are combined arithmetically. BPHS input semantics remain unresolved.
 * This inspector never calculates Cheshta Bala or changes production Shadbala.
 */
import { getSwe, C } from './wasm-provider.mjs';
import { sauraFivePlanetCheshtaInputs } from './saura-classical-mean-motion.browser.mjs';
import { sauraMandoccaResearch } from './saura-classical-true-longitude.browser.mjs';

const PLANETS = Object.freeze([
  Object.freeze({name:'Mars',body:C.MARS}),
  Object.freeze({name:'Mercury',body:C.MERCURY}),
  Object.freeze({name:'Jupiter',body:C.JUPITER}),
  Object.freeze({name:'Venus',body:C.VENUS}),
  Object.freeze({name:'Saturn',body:C.SATURN})
]);
const finite = value => typeof value === 'number' && Number.isFinite(value);

function parseBirth({date,time,utcOffsetMinutes}={}) {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date||''));
  const tm = /^(\d{2}):(\d{2})$/.exec(String(time||''));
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
 * Diagnostic only. Source frames are intentionally not normalized to a
 * common frame. Do not compare/subtract/add values across the two frame groups.
 */
export async function inspectSwissBphsCheshtaInputs(birth) {
  const civil=parseBirth(birth);
  const swe=await getSwe();
  swe.setSiderealLahiri();
  const u=civil.utc;
  const jd=swe.utcToJd(u.year,u.month,u.day,u.hour,u.minute,u.second);
  if(!finite(jd?.et)||!finite(jd?.ut))
    throw new Error('Swiss UTC-to-JD did not return finite ET and UT');

  const planets=PLANETS.map(({name,body})=>{
    const saura=sauraFivePlanetCheshtaInputs(jd.ut,name);
    const mandocca=sauraMandoccaResearch(jd.ut,name);
    const truePosition=swe.trueGeocentricPosition(jd.et,body);
    const apsides=swe.meanApsides(jd.et,body);
    const inner=name==='Mercury'||name==='Venus';
    return Object.freeze({
      planet:name,
      saura:Object.freeze({
        meanLongitude:Object.freeze({
          value:saura.meanLongitude,
          source:'Existing Saura-paksha classical mean-motion selector',
          selection:inner
            ?'Mean Sun is the classical geocentric mean position for Mercury/Venus'
            :'Own planetary mean revolution for superior planet',
          frame:saura.frame
        }),
        mandocca:Object.freeze({
          value:mandocca.mandocca,
          source:mandocca.source,
          historicalNumericalCertified:mandocca.historicalNumericalCertified,
          frame:'traditional-Saura-nirayana / Ujjain mean-meridian'
        }),
        ownOrbitParameter:Object.freeze({
          value:saura.ownMeanOrbitLongitude,
          role:inner
            ?'Mercury/Venus śīghra-apogee revolution parameter; not their geocentric mean longitude'
            :'Own planetary mean revolution parameter',
          frame:saura.frame
        }),
        classicalSheeghroccheyaCandidate:Object.freeze({
          value:saura.sheeghrocha,
          model:'Provisional extant Saura-paksha / Sūryasiddhānta selector',
          frame:saura.frame,
          BPHSMappingCertified:false
        }),
        frameDefinition:'Traditional Saura-nirayana / Ujjain mean-meridian frame; not converted to Lahiri'
      }),
      swiss:Object.freeze({
        trueLongitude:Object.freeze({
          value:truePosition.longitude,
          source:truePosition.source,
          definition:truePosition.positionDefinition,
          frame:truePosition.coordinateFrame,
          ephemeris:truePosition.ephemeris,
          retFlag:truePosition.retFlag
        }),
        meanApsides:Object.freeze({
          perihelion:Object.freeze({...apsides.perihelion}),
          aphelion:Object.freeze({...apsides.aphelion}),
          method:apsides.method,
          flags:apsides.flags,
          source:apsides.source,
          frame:'Swiss Lahiri sidereal ecliptic-of-date',
          interpretation:'Swiss mean orbital perihelion/aphelion outputs; BPHS Seeghroccheya mapping not established'
        })
      }),
      sourceFramesCombined:false,
      bphsInputSemanticsEstablished:false,
      eligibleForCheshtaArithmetic:false
    });
  });

  return Object.freeze({
    birth:civil,
    julianDay:Object.freeze({et:jd.et,ut:jd.ut}),
    ephemeris:'Swiss Ephemeris 2.10.03 local WASM with SWIEPH .se1 files',
    loadedEphemerisFiles:Object.freeze(swe.loadedEphemerisFiles.slice()),
    frames:Object.freeze({
      saura:Object.freeze({
        id:'traditional-Saura-nirayana',
        definition:'Existing Saura-paksha mean-motion model using Ujjain mean meridian',
        convertedToLahiri:false
      }),
      swiss:Object.freeze({
        id:'Swiss-Lahiri-sidereal-ecliptic-of-date',
        definition:'Swiss sidereal coordinates with Lahiri mode',
        appliesTo:['geocentric true longitude','mean perihelion/aphelion']
      }),
      commonFrameConversionPerformed:false,
      crossFrameArithmeticPermitted:false
    }),
    planets:Object.freeze(planets),
    status:'RESEARCH_INPUTS_SEPARATE_NATIVE_FRAMES',
    canCalculateCheshtaBala:false,
    seeghroccheyaStatus:'NOT_ESTABLISHED',
    blockers:Object.freeze([
      'Saura Mean and its classical parameters are retained in their native frame; no historical zero-point conversion to Lahiri is performed.',
      'For Mercury and Venus, the Saura revolution parameters are śīghra-apogee parameters; classical geocentric mean positions coincide with mean Sun.',
      'Swiss mean perihelion/aphelion are orbital apsides. Neither is established as the BPHS moving ucca / Seeghroccheya by the Sanskrit verse or an accepted commentary.',
      'BPHS Ch27 vv24-25 does not prescribe a modern numerical ephemeris or require Saura and Swiss values to be converted into one frame.'
    ]),
    productionShadbalaChanged:false
  });
}
