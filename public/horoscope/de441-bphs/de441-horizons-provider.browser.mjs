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
function rotatePosition(vector,jd){return rotateToEcliptic(precessIcrfToMeanEquator(vector,jd),jd);}
function transformState(position,velocity,jd){
 const p=rotatePosition(position,jd), v=rotatePosition(velocity,jd);
 // Include the time derivative of the moving mean-ecliptic frame in velocity.
 const pPlus=rotatePosition(position,jd+0.5),pMinus=rotatePosition(position,jd-0.5);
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
 if(cols.length<8)throw new Error('Horizons '+bodyName+': malformed state-vector row');
 const values=cols.slice(0,8).map(Number);
 if(!values.every(finite)||Math.abs(values[0]-jd)>1e-8)throw new Error('Horizons '+bodyName+': invalid or mismatched epoch');
 return {position:[values[2],values[3],values[4]],velocity:[values[5],values[6],values[7]]};
}
export async function fetchDe441BarycentricStates(epochTdbJd,{fetchImpl=globalThis.fetch,signal}={}){
 if(!finite(epochTdbJd)||typeof fetchImpl!=='function')throw new TypeError('A finite TDB Julian day and fetch implementation are required');
 const frameYear=new Date((epochTdbJd-2440587.5)*86400000).getUTCFullYear();
 if(frameYear<1799||frameYear>2202)throw new RangeError('DE441 vectors are available, but this preview IAU-1976 frame transform is only validated for 1799–2202. The requested 600–2999 span needs JPL long-term Owen precession/obliquity before calculation.');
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
  origin:'Solar System Barycenter',inputFrame:'ICRF',outputFrame:'IAU-1976 mean ecliptic of date',
  vectorType:'geometric barycentric state vectors (Sun, Earth, Moon and five planet-system centres)',units:'AU and AU/day',
  corrections:'NONE',solarGM_AU3_day2:DE441_SOLAR_GM_AU3_DAY2,
  bodyIds:BODIES,offlineAvailable:false});
}
export const DE441_PROVIDER_METADATA=Object.freeze({id:'JPL_HORIZONS_DE441_GEOMETRIC_VECTOR_PROVIDER_V1',
 ephemeris:'DE441',coverageRequestedYears:[600,2999],validatedFrameYears:[1799,2202],source:'JPL Horizons API',
 sourceFrame:'ICRF',outputFrame:'IAU-1976 mean ecliptic of date',
 includesGeocentricMoon:true,geometricOnly:true,lightTime:false,aberration:false,offlineKernelBundled:false});
