/**
 * JPL Horizons DE441 geometric state-vector adapter for the isolated preview.
 * Targets are barycentric centres: Sun 10, Earth 399, Moon 301, Mercury 199, Venus 299,
 * Mars-system barycentre 4, Jupiter-system barycentre 5, Saturn-system
 * barycentre 6. Output is transformed from ICRF to IAU-1976 mean ecliptic
 * of date. No light-time, aberration, or apparent-place corrections.
 *
 * Horizons is used as a DE441 state-vector service; this adapter is preview
 * only and is not a locally bundled/offline ephemeris.
 */
import { transformIcrfVectorToOwenMeanEclipticOfDate, owenMeanObliquityRadians } from './owen-long-term-precession.browser.mjs';

const API='https://ssd.jpl.nasa.gov/api/horizons.api';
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
export function selectDe441FrameModel(jd){
 const year=frameYearFromJd(jd);
 if(year<600||year>2999)throw new RangeError('DE441 Shadbala preview supports civil years 600–2999 only.');
 return year>=1799&&year<=2202?'IAU_1976':'OWEN_1990';
}
function rotatePosition(vector,jd,model=selectDe441FrameModel(jd)){
 if(model==='IAU_1976')return rotateToEcliptic(precessIcrfToMeanEquator(vector,jd),jd);
 return transformIcrfVectorToOwenMeanEclipticOfDate(vector,jd);
}
function transformState(position,velocity,jd,frameModel=selectDe441FrameModel(jd)){
 const p=rotatePosition(position,jd,frameModel), v=rotatePosition(velocity,jd,frameModel);
 // Include the time derivative of the moving mean-ecliptic frame in velocity.
 // Lock the frame model during the finite difference so the IAU/Owen hand-off
 // cannot create an artificial velocity impulse at 1799/2203 boundaries.
 const pPlus=rotatePosition(position,jd+0.5,frameModel),pMinus=rotatePosition(position,jd-0.5,frameModel);
 const frameRate=p.map((_,i)=>pPlus[i]-pMinus[i]);
 return {positionAu:p,velocityAuPerDay:v.map((x,i)=>x+frameRate[i])};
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
 const start=cols[1]&&finite(Number(cols[1]))?1:2; // CSV may include an empty or textual calendar-date column.
 if(cols.length<start+6)throw new Error('Horizons '+bodyName+': malformed state-vector row');
 const epoch=Number(cols[0]),values=cols.slice(start,start+6).map(Number);
 if(!finite(epoch)||!values.every(finite)||Math.abs(epoch-jd)>1e-8)throw new Error('Horizons '+bodyName+': invalid or mismatched epoch');
 return {position:values.slice(0,3),velocity:values.slice(3,6)};
}
export async function fetchDe441BarycentricStates(epochTdbJd,{fetchImpl=globalThis.fetch,signal}={}){
 if(!finite(epochTdbJd)||typeof fetchImpl!=='function')throw new TypeError('A finite TDB Julian day and fetch implementation are required');
 const frameYear=frameYearFromJd(epochTdbJd);
 if(frameYear<600||frameYear>2999)throw new RangeError('DE441 Shadbala preview supports civil years 600–2999 only.');
 const frameModel=selectDe441FrameModel(epochTdbJd);
 const meanObliquityRadians=frameModel==='IAU_1976'?meanObliquityIau76(epochTdbJd):owenMeanObliquityRadians(epochTdbJd);
 const entries=Object.entries(BODIES);
 const raw=await Promise.all(entries.map(async([name,id])=>{
  const q=new URLSearchParams({format:'json',COMMAND:"'"+id+"'",OBJ_DATA:"'NO'",MAKE_EPHEM:"'YES'",
   EPHEM_TYPE:"'VECTORS'",CENTER:"'500@0'",TLIST:"'"+epochTdbJd.toFixed(9)+"'",
   TLIST_TYPE:"'JD'",TIME_TYPE:"'TDB'",REF_SYSTEM:"'ICRF'",REF_PLANE:"'FRAME'",
   OUT_UNITS:"'AU-D'",VEC_TABLE:"'2'",VEC_CORR:"'NONE'",CSV_FORMAT:"'YES'",VEC_LABELS:"'NO'"});
  const response=await fetchImpl(API+'?'+q.toString(),{signal,headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('JPL Horizons HTTP '+response.status+' for '+name);
  const payload=await response.json();
  return [name,parseVectorResponse(payload,name,epochTdbJd)];
 }));
 const states={};
 for(const [name,state] of raw)states[name]=transformState(state.position,state.velocity,epochTdbJd);
 return Object.freeze({states:Object.freeze(states),epochTdbJd,ephemeris:'JPL DE441',
  origin:'Solar System Barycenter',inputFrame:'ICRF',
  outputFrame:frameModel==='IAU_1976'?'IAU-1976 mean ecliptic of date':'Owen 1990 mean ecliptic of date',
  frameModel,meanObliquityRadians,frameBiasApplied:false,nutationApplied:false,
  vectorType:'geometric barycentric state vectors (Sun, Earth, Moon and five planet-system centres)',units:'AU and AU/day',
  corrections:'NONE',frameBiasApplied:false,nutationApplied:false,solarGM_AU3_day2:DE441_SOLAR_GM_AU3_DAY2,
  bodyIds:BODIES,offlineAvailable:false});
}
export const DE441_PROVIDER_METADATA=Object.freeze({id:'JPL_HORIZONS_DE441_GEOMETRIC_VECTOR_PROVIDER_V2',
 ephemeris:'DE441',coverageRequestedYears:[600,2999],supportedFrameYears:[600,2999],
 frameSelection:'IAU-1976 for civil years 1799–2202 inclusive; Owen 1990 long-term precession and obliquity outside that interval',
 source:'JPL Horizons API',sourceFrame:'ICRF',
 outputFrames:['IAU-1976 mean ecliptic of date','Owen 1990 mean ecliptic of date'],
 includesGeocentricMoon:true,geometricOnly:true,lightTime:false,aberration:false,offlineKernelBundled:false});


/**
 * DE441 geocentric Sun track for the BPHS Kala Bala sunrise/sunset context.
 * All requested epochs are simultaneous TDB dates; vectors are geometric
 * Sun-centre relative to Earth's geocentre and transformed with the same
 * IAU-1976/Owen mean-ecliptic-of-date selector as the natal state vectors.
 * A single Horizons TLIST request supplies a dense local-day track.
 */
export async function fetchDe441GeocentricSolarTrack(epochTdbJd,{
 fetchImpl=globalThis.fetch,signal,halfSpanDays=1.55,stepMinutes=20
}={}){
 if(!finite(epochTdbJd)||typeof fetchImpl!=='function'||
    !finite(halfSpanDays)||halfSpanDays<1||halfSpanDays>2||
    !finite(stepMinutes)||stepMinutes<5||stepMinutes>60)
  throw new TypeError('DE441 solar track requires a finite epoch, fetch implementation and bounded sample interval');
 const stepDays=stepMinutes/1440;
 const count=Math.ceil(2*halfSpanDays/stepDays);
 const epochs=Array.from({length:count+1},(_,i)=>epochTdbJd-halfSpanDays+i*(2*halfSpanDays/count));
 const frameModel=selectDe441FrameModel(epochTdbJd);
 const q=new URLSearchParams({
  format:'json',COMMAND:"'10'",OBJ_DATA:"'NO'",MAKE_EPHEM:"'YES'",
  EPHEM_TYPE:"'VECTORS'",CENTER:"'500@399'",
  TLIST:"'"+epochs.map(x=>x.toFixed(9)).join("' '")+"'",
  TLIST_TYPE:"'JD'",TIME_TYPE:"'TDB'",REF_SYSTEM:"'ICRF'",REF_PLANE:"'FRAME'",
  OUT_UNITS:"'AU-D'",VEC_TABLE:"'2'",VEC_CORR:"'NONE'",
  CSV_FORMAT:"'YES'",VEC_LABELS:"'NO'"
 });
 const response=await fetchImpl(API+'?'+q.toString(),{
  signal,headers:{Accept:'application/json'}
 });
 if(!response.ok)throw new Error('JPL Horizons DE441 solar-track HTTP '+response.status);
 const payload=await response.json(),result=payload?.result;
 if(typeof result!=='string')throw new Error('Horizons Sun track: missing result payload');
 const header=result.match(/Target body name: ([^\n]+)/)?.[1]||'';
 if(!header.includes('{source: DE441}'))throw new Error('Horizons Sun track is not confirmed DE441: '+header);
 if(!result.includes('Output type     : GEOMETRIC cartesian states')||
    !result.includes('Reference frame : ICRF')||
    !result.includes('Output units    : AU-D'))
  throw new Error('Horizons Sun track returned an unexpected vector definition');
 const block=result.match(/\$\$SOE([\s\S]*?)\$\$EOE/)?.[1];
 if(!block)throw new Error('Horizons Sun track contains no state-vector rows');
 const samples=[];
 for(const line of block.split(/\r?\n/)){
  const row=line.trim();
  if(!row)continue;
  const cols=row.split(',').map(x=>x.trim());
  const start=cols[1]&&finite(Number(cols[1]))?1:2;
  if(cols.length<start+6)continue;
  const jd=Number(cols[0]),values=cols.slice(start,start+6).map(Number);
  if(!finite(jd)||!values.every(finite))continue;
  const transformed=transformState(values.slice(0,3),values.slice(3,6),jd,frameModel);
  const eps=frameModel==='IAU_1976'?meanObliquityIau76(jd):owenMeanObliquityRadians(jd);
  const [x,y,z]=transformed.positionAu;
  const ye=y*Math.cos(eps)-z*Math.sin(eps);
  const ze=y*Math.sin(eps)+z*Math.cos(eps);
  const ra=((Math.atan2(ye,x)*180/Math.PI)%360+360)%360;
  const dec=Math.atan2(ze,Math.hypot(x,ye))*180/Math.PI;
  samples.push(Object.freeze({
   epochTdbJd:jd,positionAu:transformed.positionAu,
   velocityAuPerDay:transformed.velocityAuPerDay,
   rightAscensionDegrees:ra,declinationDegrees:dec
  }));
 }
 samples.sort((a,b)=>a.epochTdbJd-b.epochTdbJd);
 if(samples.length<3||samples[0].epochTdbJd>epochTdbJd-halfSpanDays+1e-6||
    samples[samples.length-1].epochTdbJd<epochTdbJd+halfSpanDays-1e-6)
  throw new Error('Horizons Sun track is incomplete; expected '+epochs.length+' samples, got '+samples.length);
 return Object.freeze({
  samples:Object.freeze(samples),epochTdbJd,halfSpanDays,stepMinutes,
  ephemeris:'JPL DE441',origin:'Earth geocentre',inputFrame:'ICRF',
  outputFrame:frameModel==='IAU_1976'?'IAU-1976 mean ecliptic of date':'Owen 1990 mean ecliptic of date',
  frameModel,vectorType:'geometric geocentric Sun state vectors',corrections:'NONE'
 });
}
