/**
 * JPL Horizons DE441 geometric state-vector provider for the production Shadbala path.
 * Targets are barycentric centres: Sun 10, Earth 399, Moon 301, Mercury 199, Venus 299,
 * Mars-system barycentre 4, Jupiter-system barycentre 5, Saturn-system
 * barycentre 6. Output is transformed from ICRF to IAU-1976 mean ecliptic
 * of date. No light-time, aberration, or apparent-place corrections.
 *
 * Horizons supplies the primary online DE441 state vectors. When the provider
 * is unavailable, server-wrapper selects the local Swiss .se1 Shadbala engine.
 */
import { transformIcrfVectorToOwenMeanEclipticOfDate, owenMeanObliquityRadians } from './owen-long-term-precession.browser.mjs';

const DEFAULT_BACKEND='https://smvastroservices.astroservices.workers.dev/api/ephemeris/de441/natal-states';
const BODIES=Object.freeze({Sun:'10',Earth:'399',Moon:'301',Mercury:'199',Venus:'299',Mars:'4',Jupiter:'5',Saturn:'6'});
const ARCSEC=Math.PI/(180*3600), RAD=Math.PI/180;
const GM_SUN_KM3_S2=132712440041.279419;
const AU_KM=149597870.7;
export const DE441_SOLAR_GM_AU3_DAY2=GM_SUN_KM3_S2*86400*86400/(AU_KM*AU_KM*AU_KM);
const finite=x=>typeof x==='number'&&Number.isFinite(x);

function meanObliquityIau76(jd){
 const T=(jd-2451545)/36525;
 return (84381.448-46.8150*T-0.00059*T*T+0.001813*T*T*T)*ARCSEC;
}
function precessIcrfToMeanEquator(vector,jd){
 const T=0, t=(jd-2451545)/36525;
 const zeta=((2306.2181)*t+0.30188*t*t+0.017998*t*t*t)*ARCSEC;
 const z=((2306.2181)*t+1.09468*t*t+0.018203*t*t*t)*ARCSEC;
 const theta=(2004.3109*t-0.42665*t*t-0.041833*t*t*t)*ARCSEC;
 const [x,y,zv]=vector, r=Math.hypot(x,y,zv);
 const ra=Math.atan2(y,x), dec=Math.asin(zv/r);
 const A=Math.cos(dec)*Math.sin(ra+zeta);
 const B=Math.cos(theta)*Math.cos(dec)*Math.cos(ra+zeta)-Math.sin(theta)*Math.sin(dec);
 const C=Math.sin(theta)*Math.cos(dec)*Math.cos(ra+zeta)+Math.cos(theta)*Math.sin(dec);
 const raDate=Math.atan2(A,B)+z, decDate=Math.asin(Math.max(-1,Math.min(1,C)));
 return [r*Math.cos(decDate)*Math.cos(raDate),r*Math.cos(decDate)*Math.sin(raDate),r*Math.sin(decDate)];
}
function rotateToEcliptic(vector,jd){
 const e=meanObliquityIau76(jd),[x,y,z]=vector;
 return [x,y*Math.cos(e)+z*Math.sin(e),-y*Math.sin(e)+z*Math.cos(e)];
}
function frameYearFromJd(jd){return new Date((jd-2440587.5)*86400000).getUTCFullYear();}
export function selectDe441FrameModel(jd,civilYear=frameYearFromJd(jd)){
 const year=Number(civilYear);
 if(!finite(jd)||!Number.isInteger(year)||year<600||year>2999)
  throw new RangeError('DE441 Shadbala supports civil years 600–2999 only.');
 return year>=1799&&year<=2202?'IAU_1976':'OWEN_1990';
}
function rotatePosition(vector,jd,model=selectDe441FrameModel(jd)){
 if(model==='IAU_1976')return rotateToEcliptic(precessIcrfToMeanEquator(vector,jd),jd);
 return transformIcrfVectorToOwenMeanEclipticOfDate(vector,jd);
}
export function transformDe441IcrfVectorToFrame(vector,jd,frameModel){
 if(!Array.isArray(vector)||vector.length!==3||!vector.every(finite)||
    !finite(jd)||!['IAU_1976','OWEN_1990'].includes(frameModel))
  throw new TypeError('A finite ICRF vector, epoch and DE441 frame model are required');
 return rotatePosition(vector,jd,frameModel);
}
function transformState(position,velocity,jd,frameModel){
 if(!Array.isArray(position)||position.length!==3||!position.every(finite)||
    !Array.isArray(velocity)||velocity.length!==3||!velocity.every(finite))
  throw new TypeError('DE441 state requires finite ICRF position and velocity vectors');
 const p=rotatePosition(position,jd,frameModel);
 // Keep the inertial velocity for physical osculating elements. The derivative
 // of the moving date-frame is added separately for longitude-speed calculations.
 const v=rotatePosition(velocity,jd,frameModel);
 const pPlus=rotatePosition(position,jd+0.5,frameModel);
 const pMinus=rotatePosition(position,jd-0.5,frameModel);
 const frameRate=p.map((_,i)=>pPlus[i]-pMinus[i]);
 return {
  positionAu:p,
  velocityAuPerDay:v,
  coordinateVelocityAuPerDay:v.map((x,i)=>x+frameRate[i]),
  icrfPositionAu:[...position],
  icrfVelocityAuPerDay:[...velocity]
 };
}
function parseVectorResponse(payload,bodyName,jd){
 const result=payload?.result;
 if(typeof result!=='string')throw new Error('Horizons '+bodyName+': missing result payload');
 const header=result.match(/Target body name: ([^\n]+)/)?.[1]||'';
 if(!header.includes('{source: DE441}'))throw new Error('Horizons '+bodyName+': response is not confirmed DE441: '+header);
 if(!result.includes('Output type     : GEOMETRIC cartesian states')||
    !result.includes('Reference frame : ICRF')||
    !result.includes('Output units    : AU-D'))
   throw new Error('Horizons '+bodyName+': unexpected vector frame, correction, or units');
 const row=result.match(/\$\$SOE\s*([^\n]+)\s*\$\$EOE/)?.[1];
 if(!row)throw new Error('Horizons '+bodyName+': no state-vector row');
 const cols=row.split(',').map(x=>x.trim());
 if(cols.length<8)throw new Error('Horizons '+bodyName+': malformed state-vector row');
 const values=cols.slice(0,8).map(Number);
 if(!values.every(finite)||Math.abs(values[0]-jd)>1e-8)throw new Error('Horizons '+bodyName+': invalid or mismatched epoch');
 return {position:[values[2],values[3],values[4]],velocity:[values[5],values[6],values[7]]};
}
export async function fetchDe441BarycentricStates(epochTdbJd,{
 fetchImpl=globalThis.fetch,signal,backendUrl=DEFAULT_BACKEND,
 civilYear=frameYearFromJd(epochTdbJd)
}={}){
 if(!finite(epochTdbJd)||typeof fetchImpl!=='function'||!Number.isInteger(civilYear))
  throw new TypeError('A finite TDB Julian day, civil birth year and fetch implementation are required');
 const frameModel=selectDe441FrameModel(epochTdbJd,civilYear);
 const controller=signal?null:new AbortController();
 const effectiveSignal=signal||controller.signal;
 const timeout=controller?setTimeout(()=>controller.abort(),22000):null;
 try{
  const response=await fetchImpl(backendUrl,{
   method:'POST',signal:effectiveSignal,
   headers:{Accept:'application/json','Content-Type':'application/json'},
   body:JSON.stringify({epochTdbJd,civilYear})
  });
  if(!response.ok)throw new Error('SMV DE441 Worker HTTP '+response.status);
  const payload=await response.json();
  if(payload?.ok!==true||payload?.ephemeris!=='JPL DE441'||
     !finite(payload?.epochTdbJd)||Math.abs(payload.epochTdbJd-epochTdbJd)>1e-8||
     Number(payload?.civilYear)!==civilYear||!payload?.states)
   throw new Error('SMV DE441 Worker returned an incomplete or mismatched state-vector response');
  const states={};
  for(const [name,targetId] of Object.entries(BODIES)){
   const raw=payload.states[name];
   if(!raw||!finite(raw.epochTdbJd)||Math.abs(raw.epochTdbJd-epochTdbJd)>1e-8||
      !Array.isArray(raw.positionAu)||raw.positionAu.length!==3||!raw.positionAu.every(finite)||
      !Array.isArray(raw.velocityAuPerDay)||raw.velocityAuPerDay.length!==3||!raw.velocityAuPerDay.every(finite))
    throw new Error('SMV DE441 Worker state is missing or mismatched: '+name);
   states[name]=Object.freeze({
    ...transformState(raw.positionAu,raw.velocityAuPerDay,epochTdbJd,frameModel),
    epochTdbJd:raw.epochTdbJd,targetId
   });
  }
  const meanObliquityRadians=frameModel==='IAU_1976'
   ?meanObliquityIau76(epochTdbJd):owenMeanObliquityRadians(epochTdbJd);
  return Object.freeze({
   states:Object.freeze(states),epochTdbJd,civilYear,ephemeris:'JPL DE441',
   origin:'Solar System Barycenter',inputFrame:'ICRF',
   outputFrame:frameModel==='IAU_1976'
    ?'IAU-1976 mean ecliptic of date':'Owen 1990 mean ecliptic of date',
   frameModel,meanObliquityRadians,
   frameBiasApplied:false,nutationApplied:false,
   vectorType:'geometric barycentric state vectors (Sun, Earth, Moon and five planet-system centres)',
   units:'AU and AU/day',corrections:'NONE',
   solarGM_AU3_day2:DE441_SOLAR_GM_AU3_DAY2,
   bodyIds:BODIES,offlineAvailable:false,
   provider:'SMV Cloudflare Worker serialized JPL Horizons gateway'
  });
 }finally{
  if(timeout!==null)clearTimeout(timeout);
 }
}
export const DE441_PROVIDER_METADATA=Object.freeze({
 id:'SMV_CLOUDFLARE_SERIALIZED_JPL_HORIZONS_DE441_V1',
 ephemeris:'JPL DE441',coverageRequestedYears:[600,2999],supportedFrameYears:[600,2999],
 frameSelection:'IAU-1976 for civil years 1799–2202 inclusive; Owen 1990 long-term precession and obliquity outside that interval',
 source:'SMV Production Cloudflare Worker proxy to JPL Horizons API',
 sourceFrame:'ICRF',
 outputFrames:['IAU-1976 mean ecliptic of date','Owen 1990 mean ecliptic of date'],
 includesGeocentricMoon:true,geometricOnly:true,lightTime:false,aberration:false,
 browserCallsJplDirectly:false,offlineKernelBundled:false
});
