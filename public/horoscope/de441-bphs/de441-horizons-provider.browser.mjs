/**
 * Browser adapter for the Cloudflare-hosted JPL DE441 state-vector service.
 * The browser never calls JPL Horizons directly. Cloudflare serializes the
 * seven upstream requests and returns Sun-centred heliocentric ICRF vectors.
 * The provider transforms position and velocity together into one selected
 * mean-ecliptic-of-date frame.
 */
import {
  transformIcrfVectorToOwenMeanEclipticOfDate,
  owenMeanObliquityRadians
} from './owen-long-term-precession.browser.mjs';

const DEFAULT_BACKEND =
  'https://smvastroservices.astroservices.workers.dev/api/ephemeris/de441/natal-states';
const ARCSEC=Math.PI/(180*3600);
const DEG=180/Math.PI;
const RAD=Math.PI/180;
const GM_SUN_KM3_S2=132712440041.279419;
const AU_KM=149597870.7;
export const DE441_SOLAR_GM_AU3_DAY2 =
  GM_SUN_KM3_S2*86400*86400/(AU_KM*AU_KM*AU_KM);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(finite);

function meanObliquityIau76(jd){
 const T=(jd-2451545)/36525;
 return (84381.448-46.8150*T-0.00059*T*T+0.001813*T*T*T)*ARCSEC;
}
function precessIcrfToMeanEquator(vector,jd){
 const t=(jd-2451545)/36525;
 const zeta=(2306.2181*t+0.30188*t*t+0.017998*t*t*t)*ARCSEC;
 const z=(2306.2181*t+1.09468*t*t+0.018203*t*t*t)*ARCSEC;
 const theta=(2004.3109*t-0.42665*t*t-0.041833*t*t*t)*ARCSEC;
 const [x,y,zv]=vector,r=Math.hypot(x,y,zv);
 const ra=Math.atan2(y,x),dec=Math.asin(zv/r);
 const A=Math.cos(dec)*Math.sin(ra+zeta);
 const B=Math.cos(theta)*Math.cos(dec)*Math.cos(ra+zeta)-Math.sin(theta)*Math.sin(dec);
 const C=Math.sin(theta)*Math.cos(dec)*Math.cos(ra+zeta)+Math.cos(theta)*Math.sin(dec);
 const raDate=Math.atan2(A,B)+z,decDate=Math.asin(Math.max(-1,Math.min(1,C)));
 return [r*Math.cos(decDate)*Math.cos(raDate),r*Math.cos(decDate)*Math.sin(raDate),r*Math.sin(decDate)];
}
function rotateToEcliptic(vector,jd){
 const e=meanObliquityIau76(jd),[x,y,z]=vector;
 return [x,y*Math.cos(e)+z*Math.sin(e),-y*Math.sin(e)+z*Math.cos(e)];
}
function frameYearFromJd(jd){
 return new Date((jd-2440587.5)*86400000).getUTCFullYear();
}
export function selectDe441FrameModel(jd,civilYear=frameYearFromJd(jd)){
 const year=Number(civilYear);
 if(!Number.isInteger(year)||year<600||year>2999)
  throw new RangeError('DE441 Shadbala supports civil years 600–2999 only.');
 return year>=1799&&year<=2202?'IAU_1976':'OWEN_1990';
}
function rotatePosition(vector,jd,model){
 if(model==='IAU_1976')return rotateToEcliptic(vector,jd);
 return transformIcrfVectorToOwenMeanEclipticOfDate(vector,jd);
}
/** Transform an inertial ICRF direction into the selected mean ecliptic-of-date axes. */
export function transformDe441IcrfVectorToFrame(vector,jd,model){
 if(!vec(vector)||!finite(jd)||!['IAU_1976','OWEN_1990'].includes(model))
  throw new TypeError('A finite ICRF vector, epoch and selected DE441 reference frame are required');
 return rotatePosition(vector,jd,model);
}
function transformState(position,velocity,jd,model){
 if(!vec(position)||!vec(velocity))throw new TypeError('DE441 position and velocity vectors are required');
 const p=rotatePosition(position,jd,model);
 // This is the physical inertial velocity expressed in the instantaneous
 // frame. Do not add frame rotation when deriving osculating orbital elements.
 const v=rotatePosition(velocity,jd,model);
 // A separate coordinate derivative is needed only for d(longitude)/dt in
 // the moving mean-ecliptic-of-date frame.
 const pPlus=rotatePosition(position,jd+0.5,model);
 const pMinus=rotatePosition(position,jd-0.5,model);
 const frameRate=p.map((_,i)=>pPlus[i]-pMinus[i]);
 const coordinateVelocity=v.map((x,i)=>x+frameRate[i]);
 return {
  positionAu:p,
  velocityAuPerDay:v,
  coordinateVelocityAuPerDay:coordinateVelocity,
  icrfPositionAu:[...position],
  icrfVelocityAuPerDay:[...velocity]
 };
}
function equatorialSunCoordinates(heliocentricEarthPosition,jd,frameModel){
 const sunGeo=heliocentricEarthPosition.map(value=>-value);
 const eps=frameModel==='IAU_1976'
  ?meanObliquityIau76(jd)
  :owenMeanObliquityRadians(jd);
 const [x,y,z]=sunGeo;
 const ye=y*Math.cos(eps)-z*Math.sin(eps);
 const ze=y*Math.sin(eps)+z*Math.cos(eps);
 return {
  rightAscensionDegrees:((Math.atan2(ye,x)*DEG)%360+360)%360,
  declinationDegrees:Math.atan2(ze,Math.hypot(x,ye))*DEG
 };
}
function validateProviderPayload(payload,epochTdbJd){
 if(payload?.ok!==true||payload?.ephemeris!=='JPL DE441'||
    !finite(payload?.epochTdbJd)||Math.abs(payload.epochTdbJd-epochTdbJd)>1e-8||
    !payload.states||!Array.isArray(payload.earthTrack)||payload.earthTrack.length<3)
  throw new Error('The DE441 provider returned an incomplete state-vector response');
 for(const name of ['Earth','Moon','Mercury','Venus','Mars','Jupiter','Saturn']){
  const row=payload.states[name];
  if(!row||!finite(row.epochTdbJd)||Math.abs(row.epochTdbJd-epochTdbJd)>1e-8||
     !vec(row.positionAu)||!vec(row.velocityAuPerDay))
   throw new Error('The DE441 state is missing or does not match the natal epoch: '+name);
 }
 for(const row of payload.earthTrack){
  if(!finite(row.epochTdbJd)||!vec(row.positionAu)||!vec(row.velocityAuPerDay))
   throw new Error('The DE441 Earth solar track contains an invalid state');
 }
}
export async function fetchDe441HeliocentricStates(epochTdbJd,{
 fetchImpl=globalThis.fetch,signal,backendUrl=DEFAULT_BACKEND,
 civilYear=frameYearFromJd(epochTdbJd)
}={}){
 if(!finite(epochTdbJd)||typeof fetchImpl!=='function'||!Number.isInteger(civilYear))
  throw new TypeError('A finite TDB Julian day, civil birth year and fetch implementation are required');
 const frameModel=selectDe441FrameModel(epochTdbJd,civilYear);
 const controller=signal?null:new AbortController();
 const effectiveSignal=signal||controller.signal;
 const timeout=controller?setTimeout(()=>controller.abort(),18000):null;
 try{
  const response=await fetchImpl(backendUrl,{
   method:'POST',signal:effectiveSignal,
   headers:{'Accept':'application/json','Content-Type':'application/json'},
   body:JSON.stringify({epochTdbJd,civilYear})
  });
  if(!response.ok)throw new Error('DE441 backend HTTP '+response.status);
  const payload=await response.json();
  validateProviderPayload(payload,epochTdbJd);
  const states={};
  for(const name of ['Earth','Moon','Mercury','Venus','Mars','Jupiter','Saturn']){
   const raw=payload.states[name];
   states[name]=Object.freeze({
    ...transformState(raw.positionAu,raw.velocityAuPerDay,epochTdbJd,frameModel),
    epochTdbJd:raw.epochTdbJd
   });
  }
  const earthTrack=payload.earthTrack
   .map(raw=>{
    const state=transformState(raw.positionAu,raw.velocityAuPerDay,raw.epochTdbJd,frameModel);
    return Object.freeze({
     epochTdbJd:raw.epochTdbJd,
     ...state,
     ...equatorialSunCoordinates(state.positionAu,raw.epochTdbJd,frameModel)
    });
   })
   .sort((a,b)=>a.epochTdbJd-b.epochTdbJd);
  const center=earthTrack.find(row=>Math.abs(row.epochTdbJd-epochTdbJd)<=1e-8);
  if(!center)throw new Error('DE441 Earth track omitted the exact natal epoch');
  const meanObliquityRadians=frameModel==='IAU_1976'
   ?meanObliquityIau76(epochTdbJd)
   :owenMeanObliquityRadians(epochTdbJd);
  return Object.freeze({
   states:Object.freeze(states),earthTrack:Object.freeze(earthTrack),
   epochTdbJd,civilYear,ephemeris:'JPL DE441',
   origin:'Sun-centred heliocentric state vectors',
   inputFrame:'ICRF',
   outputFrame:frameModel==='IAU_1976'
    ?'IAU-1976 mean ecliptic of date':'Owen 1990 mean ecliptic of date',
   frameModel,meanObliquityRadians,
   vectorType:'geometric heliocentric state vectors (Earth, Moon and five planet-system centres)',
   units:'AU and AU/day',corrections:'NONE',
   frameBiasApplied:false,nutationApplied:false,
   solarGM_AU3_day2:DE441_SOLAR_GM_AU3_DAY2,
   offlineAvailable:false,provider:'SMV Cloudflare DE441 Horizons proxy'
  });
 }finally{
  if(timeout!==null)clearTimeout(timeout);
 }
}

// Compatibility alias for the old isolated preview importer. Production uses
// fetchDe441HeliocentricStates and does not expose a direct browser-to-JPL call.
export const fetchDe441BarycentricStates=fetchDe441HeliocentricStates;

export const DE441_PROVIDER_METADATA=Object.freeze({
 id:'SMV_CLOUDFLARE_JPL_HORIZONS_DE441_HELIOCENTRIC_V1',
 ephemeris:'JPL DE441',coverageRequestedYears:[600,2999],supportedFrameYears:[600,2999],
 frameSelection:'IAU-1976 for civil years 1799–2202 inclusive; Owen 1990 long-term precession and obliquity outside that interval',
 source:'SMV Cloudflare Worker proxy to JPL Horizons API',
 sourceFrame:'ICRF',outputFrames:['IAU-1976 mean ecliptic of date','Owen 1990 mean ecliptic of date'],
 includesEarthSolarTrack:true,geometricOnly:true,lightTime:false,aberration:false,
 browserCallsJplDirectly:false,offlineKernelBundled:false
});
