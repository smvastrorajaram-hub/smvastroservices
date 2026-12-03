// SMV CALENDAR - local-place Pushkara Navamsa (thali-tying) time.
//
// MUHURTHAM PUSHKARA.pdf prints every Pushkara Navamsa time for SALEM (the book says so on page 29) and tells the
// reader to add / subtract a few minutes of the lagna for other towns. This module does exactly that with the
// Calendar's own Swiss Ephemeris ascendant instead of a printed table:
//   1. At Salem, find which Pushkara navamsa band of the ascendant the printed window belongs to.
//   2. Find the exact start / end of that same band at Salem and at the chosen place (ascendant crossings).
//   3. The difference (whole minutes, start and end separately) is added to the printed Salem time.
// At Salem the offset is 0, so the printed time is shown unchanged. Nothing is guessed: when the ascendant check
// cannot confirm the printed window, the caller gets { available:false } and shows the printed Salem time only.
import {isPushkaraNavamsa} from './calendar-muhurta-engine.mjs?v=20261203-muhurtham-event-rules-v2';

const MIN=60000;
const NAVAMSA_SPAN=30/9;
const norm=n=>((n%360)+360)%360;

export const SALEM_REFERENCE=Object.freeze({name:'Salem',lat:11.6643,lon:78.1460,timezone:'Asia/Kolkata',utcOffsetMinutes:330});

// '07:00–07:10', '(08:45–08:55)' -> {startMinutes,endMinutes,parenthesised}; null when the book prints no time.
export function parsePrintedWindow(text){
 const raw=String(text??'').trim();
 if(!raw)return null;
 const match=raw.match(/^\(?\s*(\d{1,2}):([0-5]\d)\s*[–-]\s*(\d{1,2}):([0-5]\d)\s*\)?$/);
 if(!match)return null;
 const startMinutes=Number(match[1])*60+Number(match[2]);
 const endMinutes=Number(match[3])*60+Number(match[4]);
 if(!(endMinutes>startMinutes)||endMinutes>=24*60)return null;
 return {startMinutes,endMinutes,parenthesised:raw.startsWith('(')};
}

export function formatClock(minutes){
 const m=((Math.round(minutes)%1440)+1440)%1440;
 return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
}
export function formatWindow(startMinutes,endMinutes,parenthesised=false){
 const text=formatClock(startMinutes)+'–'+formatClock(endMinutes);
 return parenthesised?'('+text+')':text;
}

// The navamsa band (3°20′ of the ascendant) that contains `longitude`.
export function navamsaBand(longitude){
 const lon=norm(longitude);
 const sign=Math.floor(lon/30);
 const navamsa=Math.min(8,Math.floor((lon%30)/NAVAMSA_SPAN));
 return {sign,navamsa,lo:sign*30+navamsa*NAVAMSA_SPAN,hi:sign*30+(navamsa+1)*NAVAMSA_SPAN,pushkara:isPushkaraNavamsa(sign,lon)};
}

// Moment at which the ascendant (which only ever moves forward) crosses `target` degrees inside [fromTs,toTs].
function crossing(lagnaAt,target,fromTs,toTs,precisionMs=1000){
 const diff=ts=>((lagnaAt(ts)-target+540)%360)-180; // <0 before the crossing, >=0 after it
 let lo=fromTs,hi=toTs;
 if(!(diff(lo)<0)||!(diff(hi)>=0))return null;
 while(hi-lo>precisionMs){
  const mid=Math.floor((lo+hi)/2);
  if(diff(mid)<0)lo=mid;else hi=mid;
 }
 return hi;
}
// Looks for the crossing on a coarse grid first so that a bracket exists even when the place is far from Salem.
function findCrossing(lagnaAt,target,centerTs,halfSpanMs,stepMs=5*MIN){
 let prevTs=centerTs-halfSpanMs;
 let prev=((lagnaAt(prevTs)-target+540)%360)-180;
 for(let ts=prevTs+stepMs;ts<=centerTs+halfSpanMs;ts+=stepMs){
  const cur=((lagnaAt(ts)-target+540)%360)-180;
  if(prev<0&&cur>=0)return crossing(lagnaAt,target,prevTs,ts);
  prevTs=ts;prev=cur;
 }
 return null;
}

/**
 * @param {object} args
 * @param {(ts:number)=>number} args.referenceLagnaAt sidereal ascendant longitude at Salem for a UTC millisecond timestamp
 * @param {(ts:number)=>number} args.localLagnaAt     the same for the chosen place
 * @param {number} args.printedStartTs  printed Salem window start (UTC ms)
 * @param {number} args.printedEndTs    printed Salem window end (UTC ms)
 * @param {number} [args.maxShiftMinutes] a larger local shift means the place is not near Salem's clock (default 120)
 */
// Returns one complete 12-sign ascendant cycle anchored to the Lagna active at local sunrise.
// The first interval begins at that sign's actual ingress before/at sunrise; each boundary
// is refined to one second so the list remains stable and follows the selected place's Swiss chart.
export function calculateLagnaIntervals({lagnaAt,sunriseTs,count=12,searchHours=5,stepMinutes=5}={}){
 if(typeof lagnaAt!=='function'||!Number.isFinite(Number(sunriseTs)))return {available:false,intervals:[],reason:'invalid-input'};
 const sunrise=Number(sunriseTs),step=Math.max(1,Number(stepMinutes)||5)*MIN,search=Math.max(2,Number(searchHours)||5)*60*MIN;
 const signedDiff=(ts,target)=>((norm(lagnaAt(ts)-target+540))%360)-180;
 const findBoundary=(target,fromTs,toTs)=>{
  let prevTs=fromTs,prevDiff=signedDiff(prevTs,target);
  for(let ts=Math.min(fromTs+step,toTs);;ts=Math.min(ts,toTs)){
   const currentDiff=signedDiff(ts,target);
   if(prevDiff<0&&currentDiff>=0){
    let lo=prevTs,hi=ts;
    while(hi-lo>1000){const mid=Math.floor((lo+hi)/2);if(signedDiff(mid,target)<0)lo=mid;else hi=mid;}
    return Math.ceil(hi/1000)*1000;
   }
   if(ts>=toTs)break;
   prevTs=ts;prevDiff=currentDiff;ts+=step;
  }
  return null;
 };
 const firstLongitude=norm(Number(lagnaAt(sunrise)));
 if(!Number.isFinite(firstLongitude))return {available:false,intervals:[],reason:'lagna-unavailable'};
 const firstSign=Math.floor(firstLongitude/30);
 let cursor=findBoundary(firstSign*30,sunrise-search,sunrise);
 if(cursor===null){
  // A sunrise exactly on a sign ingress may be represented a few milliseconds after the crossing.
  const near=signedDiff(sunrise,firstSign*30);
  if(Math.abs(near)<0.001)cursor=sunrise;
 }
 if(cursor===null)return {available:false,intervals:[],reason:'sunrise-lagna-start-not-found'};
 const intervals=[];
 for(let i=0;i<Math.min(12,Math.max(1,Number(count)||12));i++){
  const sign=(firstSign+i)%12,target=((sign+1)%12)*30;
  const end=findBoundary(target,cursor+1000,cursor+search);
  if(end===null||end<=cursor)return {available:false,intervals:[],reason:'lagna-boundary-not-found'};
  intervals.push({signIndex:sign,startTs:cursor,endTs:end});
  cursor=end;
 }
 return {available:intervals.length===12,firstSign,intervals};
}

export function shiftPrintedPushkaraWindow({referenceLagnaAt,localLagnaAt,printedStartTs,printedEndTs,maxShiftMinutes=120}){
 const midTs=Math.round((printedStartTs+printedEndTs)/2);
 const band=navamsaBand(referenceLagnaAt(midTs));
 if(!band.pushkara)return {available:false,reason:'printed-window-not-pushkara-at-salem',band};
 const search=3*60*MIN;
 const refStart=findCrossing(referenceLagnaAt,band.lo,midTs,search);
 const refEnd=findCrossing(referenceLagnaAt,band.hi%360,midTs,search);
 if(refStart===null||refEnd===null||!(refEnd>refStart))return {available:false,reason:'salem-band-not-found',band};
 // The printed window must sit inside (or on top of) the computed Salem band, otherwise the row is not this band.
 const slack=6*MIN;
 if(printedStartTs<refStart-slack||printedEndTs>refEnd+slack)return {available:false,reason:'printed-window-outside-salem-band',band,refStart,refEnd};
 const locStart=findCrossing(localLagnaAt,band.lo,midTs,search);
 const locEnd=findCrossing(localLagnaAt,band.hi%360,midTs,search);
 if(locStart===null||locEnd===null||!(locEnd>locStart))return {available:false,reason:'local-band-not-found',band,refStart,refEnd};
 const startShift=Math.round((locStart-refStart)/MIN);
 const endShift=Math.round((locEnd-refEnd)/MIN);
 if(Math.abs(startShift)>maxShiftMinutes||Math.abs(endShift)>maxShiftMinutes)return {available:false,reason:'place-too-far-from-salem-clock',band,startShift,endShift};
 return {available:true,band,startShiftMinutes:startShift,endShiftMinutes:endShift,refStart,refEnd,locStart,locEnd};
}
