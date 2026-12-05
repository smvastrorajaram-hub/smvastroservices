/**
 * Shared Swiss Ephemeris solar rise/set events for Horoscope and Calendar.
 * Independent of Shadbala: uses geocentric tropical Sun RA/Dec and a standard
 * -0.8333 degree apparent horizon (refraction + solar semidiameter).
 */
import {getSwe,C,getSweSync} from './wasm-provider.mjs';
const DAY=86400000, MINUTE=60000, RAD=Math.PI/180;
let swePromise=null, swe=null;
const solarEventsCache=new Map();
export async function initializeSwissSolarEvents(date=null){
  if(!swePromise)swePromise=(date?getSwe({date}):getSwe()).then(value=>(swe=value));
  try{
    const value=await swePromise;
    if(date)await value.ensureEphemerisFilesForDate?.(date);
    else await value.ensureAllEphemerisFiles?.();
    return value;
  }catch(error){swePromise=null;swe=null;throw error;}
}
const validDate=date=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date)))throw new RangeError('YYYY-MM-DD solar date required');
  const ms=Date.parse(date+'T00:00:00Z');
  if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==date)throw new RangeError('Invalid solar date');
  return ms;
};
const norm=x=>((x%360)+360)%360;
function sunAtUtcMs(ms){
  if(!swe)throw new Error('Swiss solar ephemeris is not initialized');
  const d=new Date(ms),jd=swe.utcToJd(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds()+d.getUTCMilliseconds()/1000);
  const q=swe.calc(jd.et,C.SUN,2|2048);
  if(!q||q.retFlag<0||!Number.isFinite(q.longitude)||!Number.isFinite(q.latitude))throw new Error('Swiss Sun equatorial coordinates unavailable');
  return {jdUt:jd.ut,rightAscensionDegrees:q.longitude,declinationDegrees:q.latitude};
}
function gmst(jd){const t=(jd-2451545)/36525;return norm(280.46061837+360.98564736629*(jd-2451545)+.000387933*t*t-t*t*t/38710000);}
function altitude(ms,lat,lon){
  const sun=sunAtUtcMs(ms),h=norm(gmst(sun.jdUt)+lon-sun.rightAscensionDegrees)*RAD,p=lat*RAD,d=sun.declinationDegrees*RAD;
  return Math.asin(Math.max(-1,Math.min(1,Math.sin(p)*Math.sin(d)+Math.cos(p)*Math.cos(d)*Math.cos(h))))/RAD;
}
function root(a,b,rising,lat,lon){
  let lo=a,hi=b;
  for(let i=0;i<28;i++){const mid=(lo+hi)/2,v=altitude(mid,lat,lon)+0.8333;if((rising&&v>=0)||(!rising&&v<=0))hi=mid;else lo=mid;}
  return (lo+hi)/2;
}
export function swissSolarEvents(date,latitude,longitude,utcOffsetMinutes){
  if(!swe)swe=getSweSync();
  if(!swe)throw new Error('Initialize the local Swiss Ephemeris provider before requesting solar events');
  const dateMs=validDate(date),lat=Number(latitude),lon=Number(longitude),offset=Number(utcOffsetMinutes);
  if(![lat,lon,offset].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180||Math.abs(offset)>900)throw new RangeError('Invalid solar location or UTC offset');
  const cacheKey=[date,lat,lon,offset].join('|');
  if(solarEventsCache.has(cacheKey))return solarEventsCache.get(cacheKey);
  const localStart=dateMs-offset*MINUTE;let rise=null,set=null,previous=altitude(localStart,lat,lon)+0.8333;
  for(let n=1;n<=48;n++){
    const end=localStart+n*30*MINUTE,current=altitude(end,lat,lon)+0.8333;
    if(rise===null&&previous<0&&current>=0)rise=root(end-30*MINUTE,end,true,lat,lon);
    if(set===null&&previous>0&&current<=0)set=root(end-30*MINUTE,end,false,lat,lon);
    if(rise!==null&&set!==null)break;
    previous=current;
  }
  let result=null;
  if(rise!==null&&set!==null){
    const format=ms=>{const d=new Date(Math.round(ms/1000)*1000+offset*MINUTE);return [d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds()].map(x=>String(x).padStart(2,'0')).join(':');};
    result={date,sunrise:format(rise),sunset:format(set),sunriseUtcMs:rise,sunsetUtcMs:set,model:'Swiss Ephemeris geocentric Sun RA/Dec; GMST; -0.8333° apparent horizon',ephemerisBased:true,meteorologicallyExact:false};
  }
  solarEventsCache.set(cacheKey,result);
  if(solarEventsCache.size>1024)solarEventsCache.delete(solarEventsCache.keys().next().value);
  return result;
}
export function swissSolarEventTime(date,latitude,longitude,utcOffsetMinutes,sunrise=true){
  const events=swissSolarEvents(date,latitude,longitude,utcOffsetMinutes);
  return events?(sunrise?events.sunrise:events.sunset):null;
}
