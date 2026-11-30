// SMV CALENDAR - astronomical day context used by the Sarva Muhurtha and Pancha Pakshi sections.
// Runs inside calendar-worker.mjs and reuses the Calendar's own Swiss Ephemeris engine, so every tithi, nakshatra,
// yoga, karana, lagna and graha value matches what the rest of the Calendar shows.
import {calculateSunMoon,calculateSunMoonSync,calculateSwissPositionsSync,calculateSwiss} from './offline/swiss_vedic.browser.mjs';
import {tamilSolarDate,nakshatraIntervalsForLocalDay,thyajyamIntervalsForLocalDay,panchang} from './offline/transit_panchang.browser.mjs';
import {swissSolarEvents} from './offline/swiss-solar-events.browser.mjs';
import {offsetMinutesAt} from './offline/places/timezone.mjs';
import {TAMIL_GRAHA_YEAR_DATA} from './calendar-graha-periods-data.mjs';

const MIN=60000,DAY=86400000;
const norm=n=>((n%360)+360)%360;
const NAK_SPAN=360/27;
const GRAHA_NAMES=['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி','ராகு','கேது'];

function tzOffsetAt(input,ts){
 if(input.timezone){
  try{
   const probe=new Date(ts+Number(input.utcOffsetMinutes??330)*MIN).toISOString();
   return offsetMinutesAt(input.timezone,probe.slice(0,10),probe.slice(11,16));
  }catch(error){/* fall back to the supplied offset */}
 }
 return Number(input.utcOffsetMinutes??330);
}
function localParts(input,ts,withSeconds=false){
 const offset=tzOffsetAt(input,ts);
 const d=new Date(ts+offset*MIN);
 const p=n=>String(n).padStart(2,'0');
 return {offset,date:d.getUTCFullYear()+'-'+p(d.getUTCMonth()+1)+'-'+p(d.getUTCDate()),time:p(d.getUTCHours())+':'+p(d.getUTCMinutes())+(withSeconds?':'+p(d.getUTCSeconds()):'')};
}
export function tsFromLocal(date,clockText,offset){
 const dateMatch=String(date||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
 const timeMatch=String(clockText||'').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
 const utcOffsetMinutes=Number(offset);
 if(!dateMatch||!timeMatch)throw new RangeError('Calendar local date/time must be YYYY-MM-DD and HH:MM[:SS].');
 const year=Number(dateMatch[1]),month=Number(dateMatch[2]),day=Number(dateMatch[3]);
 const hour=Number(timeMatch[1]),minute=Number(timeMatch[2]),second=Number(timeMatch[3]||0);
 if(year<600||year>2999)
  throw new RangeError('Calendar local date year '+year+' is outside the supported range 600–2999.');
 if(month<1||month>12||day<1||day>31||hour>23)
  throw new RangeError('Calendar local date/time fields are invalid: date='+String(date)+' time='+String(clockText)+'.');
 if(!Number.isFinite(utcOffsetMinutes))
  throw new RangeError('Calendar UTC offset is not finite: '+String(offset)+'.');
 const localAsUtc=Date.UTC(year,month-1,day,hour,minute,second);
 const check=new Date(localAsUtc);
 if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)
  throw new RangeError('Calendar local date is invalid.');
 return localAsUtc-utcOffsetMinutes*MIN;
}
const addDays=(date,n)=>new Date(Date.parse(date+'T12:00:00Z')+n*DAY).toISOString().slice(0,10);

function baseInputFor(input){
 return {lat:input.lat,lon:input.lon,timezone:input.timezone||'',utcOffsetMinutes:input.utcOffsetMinutes,language:'en'};
}
function sunMoonAt(input,ts){
 const lp=localParts(input,ts,true);
 return calculateSunMoonSync({...baseInputFor(input),date:lp.date,time:lp.time,utcOffsetMinutes:lp.offset});
}
function positionsAt(input,ts){
 const floored=ts-(((ts%MIN)+MIN)%MIN);
 const lp=localParts(input,floored,false);
 return calculateSwissPositionsSync({...baseInputFor(input),date:lp.date,time:lp.time,utcOffsetMinutes:lp.offset});
}

// Scans [t0,t1] on a grid and refines every change of fn() to `precision` milliseconds.
function scanSegments(fn,t0,t1,step,precision){
 const out=[];
 let prevT=t0,prevV=fn(t0),segStart=t0;
 for(let t=t0+step;;t+=step){
  const tt=Math.min(t,t1);
  const v=fn(tt);
  if(v!==prevV){
   let lo=prevT,hi=tt;
   while(hi-lo>precision){const mid=Math.floor((lo+hi)/2);if(fn(mid)===prevV)lo=mid;else hi=mid;}
   out.push({startTs:segStart,endTs:hi,value:prevV});
   segStart=hi;prevV=fn(hi);
  }
  prevT=tt;
  if(tt>=t1)break;
 }
 out.push({startTs:segStart,endTs:t1,value:prevV});
 return out;
}
const valueAt=(segments,ts)=>{for(const s of segments)if(ts>=s.startTs&&ts<s.endTs)return s.value;return segments[segments.length-1].value;};

// Combustion (அஸ்தமனம்) periods of the Calendar's own 1800-2399 table. Planet index there: 0 Mars 1 Mercury 2 Jupiter 3 Venus 4 Saturn.
let astaIntervals=null;
function astaTable(){
 if(astaIntervals)return astaIntervals;
 astaIntervals=[[],[],[],[],[]];
 const toTs=s=>Date.parse(String(s).replace(' ','T')+'Z')-330*MIN; // the table is in IST
 for(const year of TAMIL_GRAHA_YEAR_DATA)for(const [planet,type,start,end] of year[5])if(type===1)astaIntervals[planet].push([toTs(start),toTs(end)]);
 return astaIntervals;
}
function isAsta(planetIndex,ts){return astaTable()[planetIndex].some(([a,b])=>ts>=a&&ts<b);}

const SOOLAM=[3,1,0,0,2,3,1]; // direction index per weekday (Sun..Sat): 0 North 1 East 2 South 3 West  (Sun W, Mon E, Tue N, Wed N, Thu S, Fri W, Sat E)

export async function muhurtaDay(input){
 await calculateSunMoon({...baseInputFor(input),date:input.date,time:'12:00',utcOffsetMinutes:input.utcOffsetMinutes});
 const date=input.date,offset=Number(input.utcOffsetMinutes??330);
 const todaySolarEvents=swissSolarEvents(date,input.lat,input.lon,offset);
 if(!todaySolarEvents||!Number.isFinite(Number(todaySolarEvents.sunriseUtcMs))||!Number.isFinite(Number(todaySolarEvents.sunsetUtcMs)))
  throw new Error('Swiss Ephemeris sunrise or sunset is unavailable for this place and date.');
 const nextDate=addDays(date,1);
 const nextOffset=tzOffsetAt(input,Date.parse(nextDate+'T12:00:00Z')-offset*MIN);
 const nextSolarEvents=swissSolarEvents(nextDate,input.lat,input.lon,nextOffset);
 if(!nextSolarEvents||!Number.isFinite(Number(nextSolarEvents.sunriseUtcMs)))
  throw new Error('Swiss Ephemeris next sunrise is unavailable for this place and date.');
 // Use the solar-event UTC instants directly. Formatting a local clock and parsing it
 // back can create an invalid >23:59 clock at a date/offset boundary.
 const sunriseTs=Number(todaySolarEvents.sunriseUtcMs),sunsetTs=Number(todaySolarEvents.sunsetUtcMs),nextSunriseTs=Number(nextSolarEvents.sunriseUtcMs);
 // Muhurtas are shown from 90 minutes before sunrise (Brahma Muhurtham) for 24 hours.
 const t0=sunriseTs-90*MIN,t1=nextSunriseTs-90*MIN;

 // --- tithi / nakshatra / yoga / karana
 const smCache=new Map();
 const sm=ts=>{let v=smCache.get(ts);if(!v){v=sunMoonAt(input,ts);smCache.set(ts,v);}return v;};
 const tithiFn=ts=>{const s=sm(ts);return Math.floor(norm(s.moonLongitude-s.sunLongitude)/12)+1;};
 const karanaFn=ts=>{const s=sm(ts);return Math.floor(norm(s.moonLongitude-s.sunLongitude)/6)+1;};
 const nakFn=ts=>Math.floor(norm(sm(ts).moonLongitude)/NAK_SPAN)+1;
 const yogaFn=ts=>{const s=sm(ts);return Math.floor(norm(s.moonLongitude+s.sunLongitude)/NAK_SPAN)+1;};
 const step=10*MIN,precision=1000;
 const seg={tithi:scanSegments(tithiFn,t0,t1,step,precision),nak:scanSegments(nakFn,t0,t1,step,precision),yoga:scanSegments(yogaFn,t0,t1,step,precision),karana:scanSegments(karanaFn,t0,t1,step,precision)};

 // --- lagna and the sign of every graha
 const posCache=new Map();
 const state=ts=>{
  const key=ts-(((ts%MIN)+MIN)%MIN);
  let v=posCache.get(key);
  if(!v){
   const chart=positionsAt(input,key);
   const byName=new Map(chart.planets.map(p=>[p.name,p]));
   const signs=GRAHA_NAMES.map((name,i)=>Math.floor(norm((byName.get(name)||chart.planets[i]).longitude)/30));
   const lagna=Math.floor(norm(chart.lagna.longitude)/30);
   v={lagna,signs,key:lagna+':'+signs.join(',')};
   posCache.set(key,v);
  }
  return v.key;
 };
 const stateOf=ts=>{state(ts);const key=ts-(((ts%MIN)+MIN)%MIN);return posCache.get(key);};
 const stateSegments=scanSegments(state,t0,t1,5*MIN,MIN);

 // --- cells: stretches in which every one of the above is constant
 const boundaries=new Set([t0,t1]);
 for(const list of [seg.tithi,seg.nak,seg.yoga,seg.karana,stateSegments])for(const s of list){boundaries.add(s.startTs);boundaries.add(s.endTs);}
 const times=[...boundaries].filter(t=>t>=t0&&t<=t1).sort((a,b)=>a-b);
 const cells=[];
 for(let i=0;i<times.length-1;i++){
  const startTs=times[i],endTs=times[i+1];
  if(endTs-startTs<1000)continue;
  const mid=Math.floor((startTs+endTs)/2);
  const st=stateOf(mid);
  cells.push({startTs,endTs,tithi:valueAt(seg.tithi,mid),nak:valueAt(seg.nak,mid),yoga:valueAt(seg.yoga,mid),karana:valueAt(seg.karana,mid),lagna:st.lagna,signs:st.signs,
   asta:{mars:isAsta(0,mid),mercury:isAsta(1,mid),jupiter:isAsta(2,mid),venus:isAsta(3,mid),saturn:isAsta(4,mid)}});
 }

 // --- day level facts
 const chartNoon=await calculateSwiss({...input,time:'12:00'});
 const p=panchang({...input,time:'12:00'},chartNoon);
 const tamil=p.tamilSolar||tamilSolarDate({...input,time:'12:00'});
 const parseRange=text=>{const m=String(text||'').trim().match(/^(\d{2}:\d{2}(?::\d{2})?)\s*-\s*(\d{2}:\d{2}(?::\d{2})?)$/);return m?[tsFromLocal(date,m[1],offset),tsFromLocal(date,m[2],offset)]:null;};
 const bad=[];
 const rahu=parseRange(p.rahuKalam),yama=parseRange(p.yamagandam),gulikai=parseRange(p.gulikai);
 if(rahu)bad.push(rahu);if(yama)bad.push(yama);
 const thyajyam=[];
 for(const d of [addDays(date,-1),date]){
  try{
   const dayInput={...input,date:d,time:'12:00',utcOffsetMinutes:tzOffsetAt(input,Date.parse(d+'T12:00:00Z')-offset*MIN)};
   const nt=nakshatraIntervalsForLocalDay(dayInput);
   const th=thyajyamIntervalsForLocalDay(dayInput,nt);
   if(th.available)for(const x of th.intervals)if(x.endTimestamp>t0&&x.startTimestamp<t1)thyajyam.push([Math.round(x.startTimestamp),Math.round(x.endTimestamp)]);
  }catch(error){/* thyajyam is an optional refinement */}
 }
 for(const x of thyajyam)bad.push(x);

 const sunNow=sm(sunriseTs).sunLongitude;
 const sunNak=Math.floor(norm(sunNow)/NAK_SPAN)+1;
 let ardraDays=null;
 if(sunNak===6){
  const target=NAK_SPAN*5; // sidereal 66°40' = start of Thiruvathirai (Ardra)
  let entry=sunriseTs-((norm(sunNow)-target)/0.96)*DAY;
  for(let k=0;k<4;k++){const lon=norm(sm(Math.round(entry)).sunLongitude);entry-=((lon-target)/0.96)*DAY;}
  ardraDays=(sunriseTs-entry)/DAY;
 }
 const dayTithis=seg.tithi.filter(s=>s.endTs>sunriseTs&&s.startTs<sunsetTs).length;
 const dayNaks=seg.nak.filter(s=>s.endTs>sunriseTs&&s.startTs<sunsetTs).length;
 const weekday=new Date(date+'T12:00:00Z').getUTCDay();
 const noonTs=tsFromLocal(date,'12:00',offset);
 return {
  date,weekday,tamilMonth:Number(tamil.index),tamilMonthTa:tamil.monthTa,
  sunriseTs,sunsetTs,nextSunriseTs,noonTs,
  maskStartTs:t0,maskEndDayTs:sunsetTs,maskEndNightTs:t1,spanStartTs:t0,spanEndTs:t1,
  sunNak,mruta:[sunNak===1?27:sunNak-1,sunNak,sunNak===27?1:sunNak+1],ardraDays,
  twoTithiTwoNak:dayTithis>=2&&dayNaks>=2,
  soolam:SOOLAM[weekday],
  bad,rahu,yama,gulikai,thyajyam,
  segments:{tithi:seg.tithi,nak:seg.nak,yoga:seg.yoga,karana:seg.karana},
  cells
 };
}

// Pakshi-day (sunrise -> next sunrise) data for Pancha Pakshi, for any date.
export async function pakshiDay(input){
 await calculateSunMoon({...baseInputFor(input),date:input.date,time:'12:00',utcOffsetMinutes:input.utcOffsetMinutes});
 const date=input.date,offset=Number(input.utcOffsetMinutes??330);
 const todaySolarEvents=swissSolarEvents(date,input.lat,input.lon,offset);
 if(!todaySolarEvents||!Number.isFinite(Number(todaySolarEvents.sunriseUtcMs))||!Number.isFinite(Number(todaySolarEvents.sunsetUtcMs)))
  throw new Error('Swiss Ephemeris sunrise or sunset is unavailable for this place and date.');
 const nextDate=addDays(date,1);
 const nextOffset=tzOffsetAt(input,Date.parse(nextDate+'T12:00:00Z')-offset*MIN);
 const nextSolarEvents=swissSolarEvents(nextDate,input.lat,input.lon,nextOffset);
 if(!nextSolarEvents||!Number.isFinite(Number(nextSolarEvents.sunriseUtcMs)))
  throw new Error('Swiss Ephemeris next sunrise is unavailable for this place and date.');
 const sunriseTs=Number(todaySolarEvents.sunriseUtcMs),sunsetTs=Number(todaySolarEvents.sunsetUtcMs),nextSunriseTs=Number(nextSolarEvents.sunriseUtcMs);
 const s=sunMoonAt(input,sunriseTs);
 const tithiAtSunrise=Math.floor(norm(s.moonLongitude-s.sunLongitude)/12)+1;
 return {date,weekday:new Date(date+'T12:00:00Z').getUTCDay(),sunriseTs,sunsetTs,nextSunriseTs,tithiAtSunrise};
}

// Tithi (for the Valarpirai / Theipirai decision) and nakshatra at the exact moment of birth.
export async function birthPakshi(input){
 await calculateSunMoon({...baseInputFor(input),date:input.date,time:'12:00',utcOffsetMinutes:input.utcOffsetMinutes});
 const ts=tsFromLocal(input.date,input.time,Number(input.utcOffsetMinutes??330));
 const s=sunMoonAt({...input},ts);
 const tithi=Math.floor(norm(s.moonLongitude-s.sunLongitude)/12)+1;
 const nak=Math.floor(norm(s.moonLongitude)/NAK_SPAN)+1;
 return {date:input.date,time:input.time,tithi,nak,weekday:new Date(input.date+'T12:00:00Z').getUTCDay()};
}
