import {formatIsoCalendarDateParts} from './calendar-input-format.mjs?v=20261201-calendar-three-digit-iso-v3';

import {calculateSwissPositionsSync} from './offline/swiss_vedic.browser.mjs';
import {calculateGrahaPeriodYear} from './calendar-graha-periods-engine.mjs?v=20261212-calendar-year-range-v1';
import {parsePrintedWindow,shiftPrintedPushkaraWindow,formatWindow,calculateLagnaIntervals} from './calendar-muhurtham-local-pushkara.mjs?v=20261203-lagna-times-v1';
import {getSwe} from './offline/wasm-provider.mjs';
import {initializeSwissSolarEvents} from './offline/swiss-solar-events.browser.mjs';
import {offsetMinutesAt} from './offline/places/timezone.mjs?v=20261201-iana-dst-range-v1';
import {calculateSwiss,calculateSunMoon,calculateLahiriContextAt} from './offline/swiss_vedic.browser.mjs';
import {panchang,transit,calendarTamil,solarNoaa,tamilSolarDate,nextSolarIngress,nakshatraIntervalsForLocalDay,thyajyamIntervalsForLocalDay,calculateAhasRatriPramana,calculateDinantham} from './offline/transit_panchang.browser.mjs?v=20261203-yoga-karana-names-v1';
import {getTamilDayYoga} from './tamil-day-classifications.mjs';
import {calculateSaturnTransitWindow} from './offline/saturn-transit.browser.mjs?v=20261205-shani-gochara-v1';
import {calculateAmantaLunarMonth} from './calendar-lunar-month.mjs?v=20261202-user-chandramasa-names-v3';
import {meanObliquityAtJulianDay,calculateSolarSignRasiMana,calculateRemainingSolarSignRasiMana} from './offline/rasi-mana.browser.mjs';
import {getChandrashtamaRasiIndex,getChandrashtamaPadaSegments,normalizeSiderealLongitude} from './calendar-chandrashtama.mjs';

const norm=n=>(n%360+360)%360;
const cache=new Map();
const sampleCache=new Map();
const muhurtaContextCache=new Map();
const lagnaIntervalsCache=new Map();
function localWallAt(input,ts){
 const timezone=String(input.timezone||'');
 if(!timezone){
  const offset=Number(input.utcOffsetMinutes??330),wall=new Date(ts+offset*60000);
  const pad=n=>String(n).padStart(2,'0');
  return {date:wall.getUTCFullYear()+'-'+pad(wall.getUTCMonth()+1)+'-'+pad(wall.getUTCDate()),time:pad(wall.getUTCHours())+':'+pad(wall.getUTCMinutes())+':'+pad(wall.getUTCSeconds()),offset};
 }
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ts)).filter(part=>part.type!=='literal').map(part=>[part.type,part.value]));
 const date=formatIsoCalendarDateParts(parts.year,parts.month,parts.day),time=parts.hour+':'+parts.minute+':'+parts.second;
 return {date,time,offset:offsetMinutesAt(timezone,date,time.slice(0,5))};
}
function lagnaAtPlace(place,ts){
 const wall=localWallAt(place,ts);
 const chart=calculateSwissPositionsSync({lat:Number(place.lat),lon:Number(place.lon),timezone:String(place.timezone||''),utcOffsetMinutes:wall.offset,language:'en',date:wall.date,time:wall.time});
 return norm(chart.lagna.longitude);
}
function localLagnaCycleForDate(input,sunriseText){
 const cacheKey=JSON.stringify([input.date,Number(input.lat),Number(input.lon),String(input.timezone||''),Number(input.utcOffsetMinutes)]);
 if(lagnaIntervalsCache.has(cacheKey))return lagnaIntervalsCache.get(cacheKey);
 const clock=String(sunriseText||'').trim();
 if(!/^\d{1,2}:[0-5]\d(?::[0-5]\d)?$/.test(clock))return {available:false,intervals:[],reason:'sunrise-unavailable'};
 let offset=Number(input.utcOffsetMinutes??330);
 if(input.timezone){try{offset=offsetMinutesAt(input.timezone,input.date,clock.slice(0,5));}catch(error){return {available:false,intervals:[],reason:'timezone-unavailable'};}}
 const sunriseTs=Date.parse(input.date+'T'+clock+'Z')-offset*60000;
 if(!Number.isFinite(sunriseTs))return {available:false,intervals:[],reason:'invalid-sunrise'};
 const positions=new Map();
 const lagnaAt=ts=>{
  const key=Math.round(Number(ts)/1000)*1000;
  if(!positions.has(key))positions.set(key,lagnaAtPlace(input,key));
  return positions.get(key);
 };
 const calculated=calculateLagnaIntervals({lagnaAt,sunriseTs});
 const result=calculated.available?{
  ...calculated,
  intervals:calculated.intervals.map(interval=>{
   const start=localWallAt(input,interval.startTs),end=localWallAt(input,interval.endTs);
   return {...interval,startDate:start.date,startTime:start.time,endDate:end.date,endTime:end.time};
  })
 }:{...calculated,intervals:[]};
 lagnaIntervalsCache.set(cacheKey,result);
 while(lagnaIntervalsCache.size>12)lagnaIntervalsCache.delete(lagnaIntervalsCache.keys().next().value);
 return result;
}
function localPushkaraForDate(input,getPushkaraMuhurtham){
 if(typeof getPushkaraMuhurtham!=='function')throw new Error('Muhurtham Pushkara data module is unavailable.');
 const row=getPushkaraMuhurtham(input.date,true);
 if(!row||!row.thaliTime)return null;
 const parsed=parsePrintedWindow(row.thaliTime);
 if(!parsed)return {available:false,printedTime:row.thaliTime,reason:'printed-time-unavailable'};
 const date=String(input.date),y=Number(date.slice(0,4)),m=Number(date.slice(5,7))-1,d=Number(date.slice(8,10));
 const printedStartTs=Date.UTC(y,m,d,Math.floor(parsed.startMinutes/60),parsed.startMinutes%60)-330*60000;
 const printedEndTs=Date.UTC(y,m,d,Math.floor(parsed.endMinutes/60),parsed.endMinutes%60)-330*60000;
 const reference={lat:11.6643,lon:78.1460,timezone:'Asia/Kolkata',utcOffsetMinutes:330};
 const referenceCache=new Map(),localCache=new Map();
 const cachedLagna=(place,cache)=>ts=>{const key=Math.floor(ts/60000);if(!cache.has(key))cache.set(key,lagnaAtPlace(place,key*60000));return cache.get(key);};
 try{
  const shifted=shiftPrintedPushkaraWindow({referenceLagnaAt:cachedLagna(reference,referenceCache),localLagnaAt:cachedLagna(input,localCache),printedStartTs,printedEndTs});
  if(!shifted.available)return {available:false,printedTime:row.thaliTime,reason:shifted.reason};
  const start=printedStartTs+shifted.startShiftMinutes*60000,end=printedEndTs+shifted.endShiftMinutes*60000;
  const startWall=localWallAt(input,start),endWall=localWallAt(input,end);
  const startMinutes=Number(startWall.time.slice(0,2))*60+Number(startWall.time.slice(3,5));
  const endMinutes=Number(endWall.time.slice(0,2))*60+Number(endWall.time.slice(3,5));
  return {available:true,printedTime:row.thaliTime,localTime:formatWindow(startMinutes,endMinutes,parsed.parenthesised),startTs:start,endTs:end,startShiftMinutes:shifted.startShiftMinutes,endShiftMinutes:shifted.endShiftMinutes};
 }catch(error){return {available:false,printedTime:row.thaliTime,reason:'ascendant-calculation-failed'};}
}
async function getMuhurtaContext(input,calculateMuhurtaDay){
 if(typeof calculateMuhurtaDay!=='function')throw new Error('Muhurtham calculation module is unavailable.');
 const key=JSON.stringify([input.date,Number(input.lat),Number(input.lon),Number(input.utcOffsetMinutes),String(input.timezone||'')]);
 let pendingContext=muhurtaContextCache.get(key);
 if(!pendingContext){
  const {profile,...calculationInput}=input;
  pendingContext=calculateMuhurtaDay(calculationInput);
  muhurtaContextCache.set(key,pendingContext);
  while(muhurtaContextCache.size>8)muhurtaContextCache.delete(muhurtaContextCache.keys().next().value);
 }
 try{return await pendingContext;}
 catch(error){
  if(muhurtaContextCache.get(key)===pendingContext)muhurtaContextCache.delete(key);
  throw error;
 }
}
async function sample(input,time){
 const key=[Number(input.lat).toFixed(5),Number(input.lon).toFixed(5),Number(input.utcOffsetMinutes),input.date,time].join('|');
 let pendingSample=sampleCache.get(key);
 if(!pendingSample){
  pendingSample=calculateSunMoon({...input,time}).then(({sunLongitude:sun,moonLongitude:moon})=>({
   tithi:Math.floor(norm(moon-sun)/12)+1,
   star:Math.floor(norm(moon)/(360/27))+1,
   moon:Math.floor(norm(moon)/30),
   solar:Math.floor(norm(sun)/30),
   sunStar:Math.floor(norm(sun)/(360/27)) + 1
  }));
  sampleCache.set(key,pendingSample);
  if(sampleCache.size>4096)sampleCache.delete(sampleCache.keys().next().value);
 }
 try{return await pendingSample;}
 catch(error){if(sampleCache.get(key)===pendingSample)sampleCache.delete(key);throw error;}
}
function minute(t){return +t.slice(0,2)*60+ +t.slice(3,5)}
function clockSecond(t){const m=String(t||'').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);return m?Number(m[1])*3600+Number(m[2])*60+Number(m[3]||0):NaN;}
function clock(n){n=(Math.round(n)%1440+1440)%1440;return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}

function localPartsFromTs(ts,offset){
 const d=new Date(Number(ts)+Number(offset??330)*60000);
 return {
  date:formatIsoCalendarDateParts(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate()),
  time:String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')+':'+String(d.getUTCSeconds()).padStart(2,'0')
 };
}


// Exact Rasi-based Chandrashtama windows.
// The Moon's geocentric sidereal Lahiri longitude is sampled locally, then
// every 3°20' boundary inside the 8th Rasi is refined to the nearest second.
function chandrashtamaLocalParts(timestamp,input){
 const ts=Math.round(Number(timestamp)/1000)*1000;
 if(input.timezone){
  const formatter=new Intl.DateTimeFormat('en-CA',{
   timeZone:String(input.timezone),year:'numeric',month:'2-digit',day:'2-digit',
   hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
  });
  const parts=Object.fromEntries(formatter.formatToParts(new Date(ts))
   .filter(part=>part.type!=='literal').map(part=>[part.type,part.value]));
  const date=formatIsoCalendarDateParts(parts.year,parts.month,parts.day);
  const time=parts.hour+':'+parts.minute+':'+parts.second;
  // Derive the offset from this absolute instant, so repeated DST clock hours
  // cannot accidentally resolve to the earlier occurrence of the same wall time.
  const localWallAsUtc=Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day),
   Number(parts.hour),Number(parts.minute),Number(parts.second));
  const utcOffsetMinutes=(localWallAsUtc-ts)/60000;
  return {date,time,utcOffsetMinutes};
 }
 return {...localPartsFromTs(ts,input.utcOffsetMinutes),utcOffsetMinutes:Number(input.utcOffsetMinutes??330)};
}

function chandrashtamaStartTimestamp(input){
 const date=String(input.date||''),time=String(input.time||'12:00');
 const match=time.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!match)throw new Error('சந்திராஷ்டமக் கணக்கிற்கு தேதி / நேரம் சரியாக இல்லை.');
 const offset= input.timezone
  ? offsetMinutesAt(input.timezone,date,match[1].padStart(2,'0')+':'+match[2])
  : Number(input.utcOffsetMinutes??330);
 return Date.UTC(
  Number(date.slice(0,4)),Number(date.slice(5,7))-1,Number(date.slice(8,10)),
  Number(match[1]),Number(match[2]),Number(match[3]||0)
 )-offset*60000;
}

async function calculateChandrashtamaWindows(input){
 const janmaRasiIndex=Number(input.janmaRasiIndex);
 const chandrashtamaRasiIndex=getChandrashtamaRasiIndex(janmaRasiIndex);
 const horizonDays=Math.max(30,Math.min(180,Math.floor(Number(input.horizonDays)||90)));
 const latitude=Number(input.lat),longitude=Number(input.lon);
 const fallbackOffset=Number(input.utcOffsetMinutes??330);
 if(chandrashtamaRasiIndex===null||!Number.isFinite(latitude)||latitude<-90||latitude>90||
    !Number.isFinite(longitude)||longitude<-180||longitude>180||
    !Number.isFinite(fallbackOffset)||fallbackOffset < -720||fallbackOffset>840){
  return {available:false,reason:'ஜன்ம ராசி, இடக் கோடுகள் அல்லது நேர மண்டலத் தகவல் சரியாக இல்லை.'};
 }
 const requestedStart=chandrashtamaStartTimestamp(input);
 const horizonEnd=requestedStart+horizonDays*86400000;
 // Three days of look-back ensure a window already in progress is complete.
 const scanStart=requestedStart-3*86400000;
 const stepMilliseconds=2*60*60*1000;
 const sampleCacheLocal=new Map();
 async function moonAt(timestamp){
  const ts=Math.round(Number(timestamp)/1000)*1000;
  if(sampleCacheLocal.has(ts))return sampleCacheLocal.get(ts);
  const pending=Promise.resolve().then(async()=>{
   const local=chandrashtamaLocalParts(ts,input);
   const result=await calculateSunMoon({
    ...input,date:local.date,time:local.time,utcOffsetMinutes:local.utcOffsetMinutes
   });
   const value=normalizeSiderealLongitude(result?.moonLongitude);
   if(value===null)throw new Error('Swiss Ephemeris சந்திர தீர்க்கரேகை கிடைக்கவில்லை.');
   return value;
  });
  sampleCacheLocal.set(ts,pending);
  if(sampleCacheLocal.size>6000)sampleCacheLocal.delete(sampleCacheLocal.keys().next().value);
  try{return await pending;}
  catch(error){if(sampleCacheLocal.get(ts)===pending)sampleCacheLocal.delete(ts);throw error;}
 }
 function signedLongitudeDistance(value,target){
  return ((normalizeSiderealLongitude(value)-normalizeSiderealLongitude(target)+540)%360)-180;
 }
 async function refineBoundary(loValue,hiValue,targetLongitude){
  let lo=Number(loValue),hi=Number(hiValue);
  for(let iteration=0;iteration<24&&hi-lo>1000;iteration++){
   const mid=Math.floor((lo+hi)/2);
   const value=await moonAt(mid);
   if(signedLongitudeDistance(value,targetLongitude)>=0)hi=mid;
   else lo=mid;
  }
  return Math.round(hi/1000)*1000;
 }
 const signStart=chandrashtamaRasiIndex*30;
 const crossings=new Map();
 let previousTimestamp=scanStart;
 let previousLongitude=await moonAt(previousTimestamp);
 const scanStartMoonLongitude=previousLongitude;
 let previousUnwrapped=previousLongitude;
 const firstCycle=Math.floor(previousUnwrapped/360)-1;
 let lastCycle=firstCycle;
 const scanEnd=horizonEnd;
 for(let nextTimestamp=Math.min(scanStart+stepMilliseconds,scanEnd);;){
  const currentLongitude=await moonAt(nextTimestamp);
  const delta=normalizeSiderealLongitude(currentLongitude-previousLongitude);
  if(delta>180)throw new Error('சந்திரனின் தொடர்ச்சியான தீர்க்கரேகை மாற்றம் சரிபார்க்க முடியவில்லை.');
  const currentUnwrapped=previousUnwrapped+delta;
  const lowCycle=Math.floor(previousUnwrapped/360)-1;
  const highCycle=Math.floor(currentUnwrapped/360)+1;
  for(let cycle=lowCycle;cycle<=highCycle;cycle++){
   for(let padaBoundary=0;padaBoundary<=9;padaBoundary++){
    const target=signStart+cycle*360+padaBoundary*(30/9);
    if(target>previousUnwrapped+1e-9&&target<=currentUnwrapped+1e-8){
     const crossingKey=cycle+':'+padaBoundary;
     if(!crossings.has(crossingKey)){
      crossings.set(crossingKey,await refineBoundary(previousTimestamp,nextTimestamp,target));
     }
    }
   }
  }
  lastCycle=Math.max(lastCycle,Math.floor(currentUnwrapped/360)+1);
  previousTimestamp=nextTimestamp;
  previousLongitude=currentLongitude;
  previousUnwrapped=currentUnwrapped;
  if(nextTimestamp>=horizonEnd)break;
  nextTimestamp=Math.min(nextTimestamp+stepMilliseconds,horizonEnd);
 }
 const localCache=new Map();
 function localAt(timestamp){
  const ts=Math.round(Number(timestamp)/1000)*1000;
  if(!localCache.has(ts))localCache.set(ts,chandrashtamaLocalParts(ts,input));
  return localCache.get(ts);
 }
 const templates=getChandrashtamaPadaSegments(chandrashtamaRasiIndex);
 const windows=[];
 for(let cycle=firstCycle;cycle<=lastCycle;cycle++){
  const boundaries=Array.from({length:10},(_,index)=>crossings.get(cycle+':'+index));
  if(boundaries.some(value=>!Number.isFinite(value)))continue;
  const startTimestamp=boundaries[0],endTimestamp=boundaries[9];
  if(endTimestamp<=requestedStart||startTimestamp>=horizonEnd)continue;
  const segments=templates.map((template,index)=>{
   const startTimestamp=boundaries[index],endTimestamp=boundaries[index+1];
   const start=localAt(startTimestamp),end=localAt(endTimestamp);
   return {
    ...template,startTimestamp,endTimestamp,
    startDate:start.date,startTime:start.time,
    endDate:end.date,endTime:end.time
   };
  });
  const start=localAt(startTimestamp),end=localAt(endTimestamp);
  windows.push({
   startTimestamp,endTimestamp,
   startDate:start.date,startTime:start.time,
   endDate:end.date,endTime:end.time,
   durationMinutes:Math.round((endTimestamp-startTimestamp)/60000),
   active:startTimestamp<=requestedStart&&requestedStart<endTimestamp,
   segments
  });
 }
 windows.sort((a,b)=>a.startTimestamp-b.startTimestamp);
 const requestedStartMoonLongitude=await moonAt(requestedStart);
 const requestedStartLocal=chandrashtamaLocalParts(requestedStart,input);
 return {
  available:true,
  method:'Rasi-based Chandrashtama: transiting Moon in the eighth sidereal Rasi from Janma Rasi',
  engine:'SMV Swiss Ephemeris WASM · geocentric sidereal Lahiri',
  janmaRasiIndex,chandrashtamaRasiIndex,horizonDays,
  requestedInputDate:String(input.date||''),
  requestedInputTime:String(input.time||''),
  requestedUtcOffsetMinutes:Number(input.utcOffsetMinutes??330),
  requestedTimezone:String(input.timezone||''),
  requestedStartTimestamp:requestedStart,
  requestedStartLocal,
  requestedStartMoonLongitude,
  scanStartTimestamp:scanStart,
  scanStartMoonLongitude,
  windows
 };
}

const solarSignRasiManaCache=new Map();
async function calculateSolarSignRasiManaForIngress(input){
 // The solar sign is selected from the exact local-sunrise interval.
 await calculateSunMoon({...input,time:String(input.time||'12:00')});
 const ingress=nextSolarIngress(input);
 if(!ingress||!Number.isFinite(ingress.timestamp))return null;
 const cacheKey=[Number(input.lat).toFixed(5),Number(input.lon).toFixed(5),Number(input.utcOffsetMinutes),ingress.timestamp].join('|');
 let base=solarSignRasiManaCache.get(cacheKey);
 if(!base){
  const local=localPartsFromTs(ingress.timestamp,input.utcOffsetMinutes);
  const epoch=await calculateLahiriContextAt({
   ...input,date:local.date,time:local.time
  });
  const obliquityDegrees=meanObliquityAtJulianDay(epoch.julianDayUt);
  const rasi=calculateSolarSignRasiMana({
   solarSignIndex:ingress.signIndex,
   latitude:input.lat,
   ayanamsaDegrees:epoch.ayanamsaDegrees,
   obliquityDegrees
  });
  if(!rasi.available)return null;
  base={
   sunSignIndex:ingress.signIndex,
   rasiManaSignIndex:rasi.signIndex,
   ingressDate:ingress.date,
   ingressTime:ingress.time,
   ingressSunLongitude:ingress.sunLongitude,
   ayanamsaDegrees:epoch.ayanamsaDegrees,
   obliquityDegrees,
   fullBalanceSeconds:rasi.balanceSeconds,
   fullBalanceVighati:rasi.totalVighati,
   fullBalanceNazhigai:rasi.nazhigai,
   fullBalanceVinazhigai:rasi.vinazhigai,
   selectedRasiMana:rasi.selectedRasiMana,
   rasiMana:rasi.rasiMana.rows,
   rasiManaAvailable:rasi.rasiMana.available,
   method:rasi.method
  };
  solarSignRasiManaCache.set(cacheKey,base);
  if(solarSignRasiManaCache.size>12)solarSignRasiManaCache.delete(solarSignRasiManaCache.keys().next().value);
 }
 // The solar sign is fixed by the selected local-sunrise interval. Resolve
 // the Sun's exact sidereal longitude at this sunrise and integrate only the
 // remaining OA arc from that longitude to the end of the solar sign.
 const sunrise=solarNoaa(input.date,input.lat,input.lon,input.utcOffsetMinutes,true);
 if(!sunrise)return null;
 const sunriseSun=await calculateSunMoon({...input,time:sunrise});
 const sunriseSunLongitude=Number(sunriseSun.sunLongitude);
 const sunriseSunSignIndex=Math.floor(norm(sunriseSunLongitude)/30);
 // A same-day daytime ingress is assigned to this Tamil civil date by the
 // existing sunrise/sunset boundary rule. Treat that date as month-day 1 (0°)
 // for this date-level Rasi Mana snapshot; an after-sunset ingress is already
 // assigned to the following date by nextSolarIngress().
 const rasiLongitudeAtSunrise=sunriseSunSignIndex===base.sunSignIndex
  ?sunriseSunLongitude:base.sunSignIndex*30;
 const remaining=calculateRemainingSolarSignRasiMana({
  solarLongitude:rasiLongitudeAtSunrise,
  solarSignIndex:base.sunSignIndex,
  latitude:input.lat,
  ayanamsaDegrees:base.ayanamsaDegrees,
  obliquityDegrees:base.obliquityDegrees,
  fullBalanceVighati:base.fullBalanceVighati
 });
 if(!remaining.available)return null;
 return {
  ...base,
  sunrise,
  selectedTime:sunrise,
  sunriseSunLongitude,
  sunriseSunSignIndex,
  sunriseSunDegreeInSign:norm(sunriseSunLongitude)%30,
  sunDegreeInSign:remaining.degreeInSign,
  sunriseMonthBoundaryApplied:sunriseSunSignIndex!==base.sunSignIndex,
  remainingSignDegrees:remaining.remainingSignDegrees,
  remainingOADegrees:remaining.remainingOADegrees,
  remainingExactVighati:remaining.remainingExactVighati,
  remainingSeconds:remaining.remainingSeconds,
  remainingVighati:remaining.remainingVighati,
  balanceSeconds:remaining.balanceSeconds,
  balanceNazhigai:remaining.balanceNazhigai,
  balanceVinazhigai:remaining.balanceVinazhigai
 };
}

// Geocentric Moon rise/set events for the selected local civil date.
// The conventional +0.125 degree geocentric centre-altitude threshold is used.
async function lunarRiseSet(input){
 const swe=await getSwe({date:input.date}),rad=Math.PI/180,minuteMs=60000;
 const [year,month,day]=String(input.date).split('-').map(Number);
 const nextDate=new Date(Date.UTC(year,month-1,day+1,12)).toISOString().slice(0,10);
 const startOffset=input.timezone?offsetMinutesAt(input.timezone,input.date,'00:00'):Number(input.utcOffsetMinutes??330);
 const endOffset=input.timezone?offsetMinutesAt(input.timezone,nextDate,'00:00'):Number(input.utcOffsetMinutes??330);
 const start=Date.UTC(year,month-1,day)-startOffset*minuteMs;
 const [nextYear,nextMonth,nextDay]=nextDate.split('-').map(Number);
 const end=Date.UTC(nextYear,nextMonth-1,nextDay)-endOffset*minuteMs;
 const altitude=timestamp=>{
  const d=new Date(timestamp);
  const jd=swe.utcToJd(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds()+d.getUTCMilliseconds()/1000);
  const q=swe.calc(jd.et,1,2|256|2048);
  if(!q||!Number.isFinite(q.longitude)||!Number.isFinite(q.latitude))return NaN;
  const T=(jd.ut-2451545)/36525;
  const gmst=280.46061837+360.98564736629*(jd.ut-2451545)+.000387933*T*T-T*T*T/38710000;
  const H=norm(gmst+Number(input.lon)-q.longitude)*rad;
  const lat=Number(input.lat)*rad,dec=q.latitude*rad;
  return Math.asin(Math.max(-1,Math.min(1,Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H))))/rad-.125;
 };
 const found={moonrise:null,moonset:null};
 let previousTime=start-1000,previousAltitude=altitude(previousTime);
 for(let currentTime=start+10*minuteMs;currentTime<end;currentTime=Math.min(currentTime+10*minuteMs,end-1)){
  const currentAltitude=altitude(currentTime);
  if(Number.isFinite(previousAltitude)&&Number.isFinite(currentAltitude)){
   const rising=previousAltitude<0&&currentAltitude>=0;
   const setting=previousAltitude>0&&currentAltitude<=0;
   if((rising&&!found.moonrise)||(setting&&!found.moonset)){
    let low=previousTime,high=currentTime;
    for(let i=0;i<22;i++){
     const mid=(low+high)/2,value=altitude(mid);
     if(rising){
      if(value>=0)high=mid;else low=mid;
     }else{
      if(value>0)low=mid;else high=mid;
     }
    }
    const stamp=Math.round(high/1000)*1000;
    const local=chandrashtamaLocalParts(stamp,input);
    const time=String(local.time||'').slice(0,5)||'—';
    if(rising)found.moonrise=time;else found.moonset=time;
   }
  }
  previousTime=currentTime;previousAltitude=currentAltitude;
  if(found.moonrise&&found.moonset)break;
  if(currentTime===end-1)break;
 }
 return {moonrise:found.moonrise||'—',moonset:found.moonset||'—'};
}
async function events(input){
 const rise=solarNoaa(input.date,input.lat,input.lon,input.utcOffsetMinutes,true),set=solarNoaa(input.date,input.lat,input.lon,input.utcOffsetMinutes,false);
 if(!rise||!set)return {date:input.date,events:[],unavailable:true,lunarEvents:{moonrise:'—',moonset:'—'},tithiNumberAtMoonrise:null,tithiAtSunrise:null,calendarTithis:[]};
 const [r,mid,s,night,lunarEvents]=await Promise.all([sample(input,rise),sample(input,'12:00'),sample(input,set),sample(input,'23:50'),lunarRiseSet(input)]);
 const moonriseTime=lunarEvents.moonrise==='—'?null:lunarEvents.moonrise;
 let tithiNumberAtMoonrise=null;
 if(moonriseTime){
  const moonriseOffset=input.timezone?offsetMinutesAt(input.timezone,input.date,moonriseTime):Number(input.utcOffsetMinutes??330);
  const moonriseState=await sample({...input,utcOffsetMinutes:moonriseOffset},moonriseTime);
  tithiNumberAtMoonrise=moonriseState.tithi;
 }
 // Calendar tithi number = tithi running at local sunrise (Panchanga day rule).
 // A tithi that begins AND ends between two sunrises (kshaya) never meets a sunrise,
 // so it is listed on the day it falls in (e.g. 11 · 12). No day is ever blank.
 let calendarTithis=[r.tithi];
 try{
  const nextDate=new Date(Date.parse(input.date+'T12:00:00Z')+86400000).toISOString().slice(0,10);
  let nextOffset=Number(input.utcOffsetMinutes??330);
  if(input.timezone){try{nextOffset=offsetMinutesAt(input.timezone,nextDate,'12:00');}catch(_){nextOffset=Number(input.utcOffsetMinutes??330);}}
  const nextRise=solarNoaa(nextDate,input.lat,input.lon,nextOffset,true);
  if(nextRise){
   const nextState=await sample({...input,date:nextDate,utcOffsetMinutes:nextOffset},nextRise);
   if((nextState.tithi-r.tithi+30)%30===2)calendarTithis=[r.tithi,(r.tithi%30)+1];
  }
 }catch(_){calendarTithis=[r.tithi];}
 const ev=[];const add=(en,ta,basis)=>ev.push({name:[en,ta],basis});
 if([11,26].includes(r.tithi))add('Ekadashi','ஏகாதசி','sunrise');
 if(r.tithi===6)add('Shashti','சஷ்டி','sunrise');
 if(r.tithi===4||mid.tithi===4)add('Shukla Chathurthi','வளர்பிறை சதுர்த்தி','midday');
 if(mid.tithi===30)add('Amavasya','அமாவாசை','midday');
 if(s.tithi===15)add('Pournami','பௌர்ணமி','sunset');
 // Pradosha is Trayodashi overlapping the post-sunset period, not noon tithi.
 const later=[13,28].includes(s.tithi)?null:([12,27].includes(s.tithi)?await sample(input,clock(minute(set)+90)):null);
 if([13,28].includes(s.tithi)||(later&&[13,28].includes(later.tithi)))add('Pradosham','பிரதோஷம்','sunset');
 if(night.tithi===29)add('Monthly Shivaratri','மாத சிவராத்திரி','night');
 if(r.star===3)add('Krittika Vrat','கார்த்திகை விரதம்','sunrise');
 if(r.star===8&&r.solar===9)add('Thai Poosam','தைப்பூசம்','sunrise');
 if(r.star===12&&r.solar===11)add('Panguni Uthiram','பங்குனி உத்திரம்','sunrise');
 if(r.star===16&&r.solar===1)add('Vaikasi Visakam','வைகாசி விசாகம்','sunrise');
 if(r.star===11&&r.solar===3)add('Aadi Pooram','ஆடிப்பூரம்','sunrise');
 if(r.star===3&&r.solar===7)add('Karthigai Deepam','கார்த்திகை தீபம்','sunrise');
 if([r.tithi,mid.tithi,s.tithi,night.tithi].includes(19)&&tithiNumberAtMoonrise===19)add('Sankatahara Chathurthi','சங்கடஹர சதுர்த்தி','moonrise '+moonriseTime);
 if(r.solar===3&&mid.tithi===30)add('Aadi Amavasya','ஆடி அமாவாசை','midday');
 if(r.solar===9&&mid.tithi===30)add('Thai Amavasya','தை அமாவாசை','midday');
 if(r.solar===5&&mid.tithi===30)add('Mahalaya Amavasya','மகாளய அமாவாசை','midday');
 const lunarMonth = await calculateAmantaLunarMonth({
  date: input.date, sunrise: rise, latitude: input.lat, longitude: input.lon,
  utcOffsetMinutes: input.utcOffsetMinutes, timezone: input.timezone,
  calculateSunMoon,
  offsetMinutesAt: (zone, day, time) => offsetMinutesAt(zone, day, time)
 });
 return {date:input.date,events:ev,moon:r.moon,star:r.star,sunStar:r.sunStar,lunarEvents,tithiNumberAtMoonrise,tithiAtSunrise:r.tithi,calendarTithis,lunarMonth};
}

function dateDistance(date,reference){
 const current=Date.parse(String(date)+'T00:00:00Z'),base=Date.parse(String(reference)+'T00:00:00Z');
 return Number.isFinite(current)&&Number.isFinite(base)?Math.round((current-base)/86400000):0;
}
async function attachTamilSolarDates(input,entries){
 if(!entries.length)return entries;
 const firstDate=entries[0].date;
 const dateDistance=(date,reference)=>{
  const current=Date.parse(String(date)+'T00:00:00Z'),base=Date.parse(String(reference)+'T00:00:00Z');
  return Number.isFinite(current)&&Number.isFinite(base)?Math.round((current-base)/86400000):0;
 };
 const describe=(solar,date)=>{
  if(!solar||!Number.isFinite(Number(solar.day)))return null;
  const offset=Number(solar.day)-dateDistance(date,firstDate);
  return {
   index:solar.index,monthTa:solar.monthTa,monthEn:solar.monthEn,
   monthStartDate:solar.monthStartDate,offset,
   signature:[solar.index,solar.monthStartDate,offset].join('|')
  };
 };
 // Three evenly spaced probes keep each interval under 16 days, shorter than
 // the minimum interval between consecutive sidereal solar ingresses.
 const probeIndexes=[...new Set([0,Math.floor((entries.length-1)/2),entries.length-1].filter(i=>i>=0&&i<entries.length))].sort((a,b)=>a-b);
 const probes=[];
 for(const index of probeIndexes){
  const date=entries[index].date;
  const solar=await tamilSolarDate({...input,date});
  probes.push({index,date,solar,state:describe(solar,date)});
 }
 if(probes.some(probe=>!probe.state)){
  for(const entry of entries)entry.tamilSolar=null;
  return entries;
 }
 const boundaries=[{index:0,state:probes[0].state}];
 for(let p=0;p<probes.length-1;p++){
  const left=probes[p],right=probes[p+1];
  if(left.state.signature===right.state.signature)continue;
  let lo=left.index+1,hi=right.index;
  while(lo<hi){
   const mid=Math.floor((lo+hi)/2),date=entries[mid].date;
   const solar=await tamilSolarDate({...input,date});
   const state=describe(solar,date);
   if(state&&state.signature===left.state.signature)lo=mid+1;else hi=mid;
  }
  const date=entries[lo].date;
  const solar=await tamilSolarDate({...input,date});
  const state=describe(solar,date);
  if(!state){
   for(const entry of entries)entry.tamilSolar=null;
   return entries;
  }
  boundaries.push({index:lo,state});
 }
 let active=0;
 for(let i=0;i<entries.length;i++){
  while(active+1<boundaries.length&&i>=boundaries[active+1].index)active++;
  const state=boundaries[active].state;
  entries[i].tamilSolar={
   index:state.index,monthTa:state.monthTa,monthEn:state.monthEn,
   day:state.offset+dateDistance(entries[i].date,firstDate),
   monthStartDate:state.monthStartDate
  };
 }
 return entries;
}

self.onmessage=async({data})=>{const {id,kind,input}=data;try{console.log('SMV Calendar worker operation',kind,input?.date,input?.time);self.postMessage({id,progress:{phase:'wasm-initialize',kind}});if(kind!=='sunrise')await initializeSwissSolarEvents(input?.date);self.postMessage({id,progress:{phase:'wasm-ready',kind}});const key=JSON.stringify([kind,input]);if(cache.has(key)){self.postMessage({id,result:cache.get(key)});return}let result;
 if(kind==='sunrise'){result=solarNoaa(input.date,input.lat,input.lon,input.utcOffsetMinutes,true);}
 else if(kind==='panchang-at'){const sm=await calculateSunMoon(input);const elong=norm(sm.moonLongitude-sm.sunLongitude),moonLongitude=norm(sm.moonLongitude),nakshatraArc=360/27;result={tithi:{number:Math.floor(elong/12)+1},nakshatra:{number:Math.floor(moonLongitude/nakshatraArc)+1},moonRasiIndex:Math.floor(moonLongitude/30),nakshatraIndex:Math.floor(moonLongitude/nakshatraArc),nakshatraPada:Math.floor((moonLongitude%nakshatraArc)/(nakshatraArc/4))+1,sunrise:solarNoaa(input.date,input.lat,input.lon,input.utcOffsetMinutes,true),sunset:solarNoaa(input.date,input.lat,input.lon,input.utcOffsetMinutes,false)};}
 else if(kind==='solar-sign-rasi-mana'){result=await calculateSolarSignRasiManaForIngress(input);}
 else if(kind==='chandrashtama-windows'){result=await calculateChandrashtamaWindows(input);}
 else if(kind==='shani-gochara'){result=await calculateSaturnTransitWindow(input);}
 else if(kind==='graha-periods'){const swiss=await getSwe({date:input.date});console.log('SMV Calendar dynamic Swiss files',input.date,swiss.loadedEphemerisFiles);result=calculateGrahaPeriodYear(input,calculateSwissPositionsSync,progress=>self.postMessage({id,progress:{phase:'graha-periods',...progress}}));}
 else if(kind==='muhurta-day'){self.postMessage({id,progress:{phase:'muhurta-day-context'}});const [muhurtaModule,engineModule,tithiModule,pushkaraModule]=await Promise.all([import('./calendar-muhurta-day.mjs?v=20261212-calendar-year-range-v1'),import('./calendar-muhurta-engine.mjs?v=20261203-muhurtham-event-rules-v2'),import('./calendar-annual-tithi-tarpanam.mjs?v=20261205-after-first-annual-v1'),import('./calendar-muhurtham-pushkara-2026-2027.mjs?v=20261203-lagna-times-v1')]);const {muhurtaDay,calculateDhanishtaPanchamiAtSelectedTime}=muhurtaModule;const {evaluateDay:evaluateMuhurtaDay}=engineModule;const {calculateAnnualTithiTarpanam}=tithiModule;const context=await getMuhurtaContext(input,muhurtaDay);self.postMessage({id,progress:{phase:'muhurta-day-evaluation'}});result=[...evaluateMuhurtaDay(context,input.profile||null),calculateDhanishtaPanchamiAtSelectedTime(context,input),await calculateAnnualTithiTarpanam(input,{calculateSunMoon,solarNoaa,offsetMinutesAt}),{id:'localSelectedDayTimes',localNallaNeram:context.localNallaNeram,pushkara:localPushkaraForDate(input,pushkaraModule.getPushkaraMuhurtham)}];}
 else if(kind==='month'){const [y,m]=input.date.split('-').map(Number),days=new Date(Date.UTC(y,m,0)).getUTCDate();result=[];const dates=Array.from({length:days},(_,index)=>`${String(y).padStart(4,'0')}-${String(m).padStart(2,'0')}-${String(index+1).padStart(2,'0')}`);for(let start=0;start<dates.length;start+=5){const batchDates=dates.slice(start,start+5);const batch=[];if(batchDates.length){batch.push(await events({...input,date:batchDates[0]}));if(batchDates.length>1)batch.push(...await Promise.all(batchDates.slice(1).map(date=>events({...input,date}))));}result.push(...batch);self.postMessage({id,progress:{phase:'days',completed:Math.min(start+batch.length,days),total:days}});}self.postMessage({id,progress:{phase:'solar',completed:days,total:days}});result=await attachTamilSolarDates(input,result);}
 else {self.postMessage({id,progress:{phase:'daily-chart',kind}});const chart=await calculateSwiss(input);self.postMessage({id,progress:{phase:'daily-events',kind}});const p=panchang(input,chart),t=transit(input,chart);const ev=await events(input),lunarEvents=ev.lunarEvents;const beforeSunrise=clockSecond(input.time)<clockSecond(p.sunrise);let previousNight=null;if(beforeSunrise){const yesterday=new Date(Date.parse(input.date+'T12:00:00Z')-86400000).toISOString().slice(0,10);previousNight=panchang({...input,date:yesterday,time:'12:00'});}const previousDate=new Date(Date.parse(input.date+'T12:00:00Z')-86400000).toISOString().slice(0,10);const previousSunset=solarNoaa(previousDate,input.lat,input.lon,input.utcOffsetMinutes,false);const weekday=new Date(input.date+'T12:00:00Z').getUTCDay();const nakshatraTimeline=nakshatraIntervalsForLocalDay(input);const amirthadiYogaSegments=nakshatraTimeline.available?nakshatraTimeline.intervals.map(interval=>({...interval,...getTamilDayYoga(weekday,interval.nakshatraNumber)})):[];const thyajyam=thyajyamIntervalsForLocalDay(input,nakshatraTimeline);const nextDate=new Date(Date.parse(input.date+'T12:00:00Z')+86400000).toISOString().slice(0,10);
 let nextOffset=Number(input.utcOffsetMinutes??330);
 if(input.timezone){
  try{nextOffset=offsetMinutesAt(input.timezone,nextDate,'12:00');}
  catch(error){nextOffset=Number(input.utcOffsetMinutes??330);}
 }
 const nextSunrise=solarNoaa(nextDate,input.lat,input.lon,nextOffset,true);
 const lagnaIntervals=p.sunrise&&nextSunrise?localLagnaCycleForDate(input,p.sunrise):{available:false,intervals:[],reason:'sunrise-unavailable'};
 let ahasNazhigai={available:false},ratriNazhigai={available:false},dinantham={available:false};
 if(p.sunrise&&p.sunset&&nextSunrise){
  const sunriseTimestamp=Date.parse(input.date+'T'+p.sunrise+'Z')-Number(input.utcOffsetMinutes??330)*60000;
  const sunsetTimestamp=Date.parse(input.date+'T'+p.sunset+'Z')-Number(input.utcOffsetMinutes??330)*60000;
  const nextSunriseTimestamp=Date.parse(nextDate+'T'+nextSunrise+'Z')-nextOffset*60000;
  const actualDaySeconds=(sunsetTimestamp-sunriseTimestamp)/1000;
  const actualNightSeconds=(nextSunriseTimestamp-sunsetTimestamp)/1000;
  const actualNightMinutes=actualNightSeconds/60;
  const pramana=calculateAhasRatriPramana(p.sunrise,p.sunset,nextSunrise,actualDaySeconds,actualNightSeconds);
  ahasNazhigai=pramana.ahasNazhigai;
  ratriNazhigai=pramana.ratriNazhigai;
  if(Number.isFinite(actualNightMinutes)&&actualNightMinutes>0&&actualNightMinutes<1440){
   dinantham=calculateDinantham(p.sunset,nextSunrise,actualNightMinutes);
   if(dinantham.available){
    const dinanthamTimestamp=sunsetTimestamp+Math.round(actualNightMinutes*5/8)*60000;
    let dinanthamLocal=localPartsFromTs(dinanthamTimestamp,input.utcOffsetMinutes);
    if(input.timezone){
     try{
      const dinanthamOffset=offsetMinutesAt(input.timezone,dinanthamLocal.date,dinanthamLocal.time);
      dinanthamLocal=localPartsFromTs(dinanthamTimestamp,dinanthamOffset);
     }catch(error){}
    }
    dinantham={...dinantham,time:dinanthamLocal.time,date:dinanthamLocal.date};
   }
  }
 }
 result={en:{p:{...p,...lunarEvents,lunarMonth:ev.lunarMonth},t,previousNight},ta:{p:{...calendarTamil(p),...lunarEvents,lunarMonth:ev.lunarMonth},t:calendarTamil(t)},events:ev.events,dayStar:ev.star,sunStar:ev.sunStar,tithiNumberAtMoonrise:ev.tithiNumberAtMoonrise,tithiAtSunrise:ev.tithiAtSunrise,calendarTithis:ev.calendarTithis,lunarMonth:ev.lunarMonth,nextSunrise,ratriNazhigai,dinantham,amirthadiYogaAvailable:nakshatraTimeline.available,amirthadiYogaSegments,thyajyamAvailable:thyajyam.available,thyajyamIntervals:thyajyam.intervals,ahasNazhigai,previousSunset,lagnaIntervals};}
 cache.set(key,result);if(cache.size>36)cache.delete(cache.keys().next().value);self.postMessage({id,result});
 }catch(e){self.postMessage({id,error:e.message})}};

// Notify the page only after this module and its complete import graph are ready.
self.postMessage({type:'worker-ready'});
