import { getSwe, C } from './wasm-provider.mjs';
import {utcMillisFromParts} from './civil-date.browser.mjs';

const DAY=86_400_000;
const STEP=DAY;
// Atichara is operationally defined here as direct apparent geocentric speed
// exceeding Jupiter's mean daily motion; the threshold is explicit and testable.
const JUPITER_MEAN_DAILY_MOTION=360/(11.862615*365.2422);
// BPHS 92.2 gives Jupiter's Asta limit as 11 degrees from the Sun.
const ASTA_ORB_DEGREES=11;
const mod=(n,d)=>((n%d)+d)%d;
const angle=(a,b)=>Math.abs(mod(a-b+180,360)-180);
const sweByYear=new Map();
const sampleCache=new Map();
const LONGITUDE_HOOK='__SMV_TEST_JUPITER_LONGITUDE__';

async function providerFor(timestamp){
  const date=new Date(timestamp).toISOString().slice(0,10),year=date.slice(0,4);
  if(!sweByYear.has(year))sweByYear.set(year,getSwe({date}));
  try{return await sweByYear.get(year);}catch(error){sweByYear.delete(year);throw error;}
}
async function stateAt(timestamp){
  const key=String(Math.round(timestamp/1000));
  if(sampleCache.has(key))return sampleCache.get(key);
  const utc=new Date(Number(key)*1000);
  const year=utc.getUTCFullYear();
  if(year<0||year>3000)throw new RangeError('குரு கோச்சாரக் கணக்கீடு 0000–3000 ஆண்டுகளுக்குள் மட்டுமே கிடைக்கும்.');
  const swe=await providerFor(timestamp);
  swe.setSiderealLahiri();
  const jd=swe.utcToJd(year,utc.getUTCMonth()+1,utc.getUTCDate(),utc.getUTCHours(),utc.getUTCMinutes(),utc.getUTCSeconds()+utc.getUTCMilliseconds()/1000);
  if(!Number.isFinite(Number(jd?.et)))throw new Error('Swiss Ephemeris Julian Day கிடைக்கவில்லை.');
  const flags=2|256|65536;
  const j=swe.calc(jd.et,C.JUPITER,flags),s=swe.calc(jd.et,C.SUN,flags);
  if(!j||!s||!Number.isFinite(Number(j.longitude))||!Number.isFinite(Number(j.speed))||!Number.isFinite(Number(s.longitude))||(Number(j.retFlag)&2)!==2||(Number(s.retFlag)&2)!==2)throw new Error('DE441/Lahiri குரு–சூரிய நிலைகளை உறுதிப்படுத்த முடியவில்லை.');
  const longitudeHook=globalThis[LONGITUDE_HOOK];
  const longitude=typeof longitudeHook==='function'?Number(longitudeHook(timestamp,Number(j.longitude))):Number(j.longitude);
  const value={timestamp,longitude:mod(longitude,360),speed:Number(j.speed),sunLongitude:mod(Number(s.longitude),360),sunDistance:angle(Number(j.longitude),Number(s.longitude))};
  sampleCache.set(key,value);
  if(sampleCache.size>5000)sampleCache.delete(sampleCache.keys().next().value);
  return value;
}
async function bisectBoundary(left,right,testLeft){
  let a=left.timestamp,b=right.timestamp;
  const inside=(state,kind)=>kind==='retrograde'?state.speed<0:kind==='asta'?state.sunDistance<=ASTA_ORB_DEGREES:state.speed>JUPITER_MEAN_DAILY_MOTION;
  const leftSide=inside(left,testLeft);
  for(let i=0;i<32&&b-a>1000;i++){
    const mid=Math.floor((a+b)/2),state=await stateAt(mid);
    if(inside(state,testLeft)===leftSide)a=mid;else b=mid;
  }
  return Math.round((a+b)/2000)*1000;
}
function timestampLabel(timestamp){
  const d=new Date(timestamp);
  return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+String(d.getFullYear()).padStart(4,'0')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}
export function classifyJupiterTransitHouse(jupiterLongitude,janmaRasiIndex){
  const house=mod(Math.floor(mod(Number(jupiterLongitude),360)/30)-Number(janmaRasiIndex),12)+1;
  return {house,favorable:[2,5,7,9,11].includes(house)};
}
export async function calculateJupiterFavourablePeriods({nowTimestamp=Date.now(),janmaRasiIndex,lookAheadDays=1460}={}){
  const now=Number(nowTimestamp),janma=Number(janmaRasiIndex);
  if(!Number.isFinite(now)||!Number.isInteger(janma)||janma<0||janma>11)throw new RangeError('குரு கோச்சாரக் காலம் அல்லது ஜென்ம சந்திர ராசி சரியாக இல்லை.');
  const scanStart=Math.max(utcMillisFromParts(0,1,1),now-420*DAY),scanEnd=Math.min(utcMillisFromParts(3001,1,1)-1000,now+Math.max(365,Number(lookAheadDays)||1460)*DAY);
  const firstYear=new Date(scanStart).getUTCFullYear(),lastYear=new Date(scanEnd).getUTCFullYear();
  if(firstYear<0||lastYear>3000)throw new RangeError('குரு கோச்சாரக் கணக்கீடு 0000–3000 ஆண்டுகளுக்குள் மட்டுமே கிடைக்கும்.');
  const points=[];
  for(let t=scanStart;t<scanEnd;t+=DAY)points.push(await stateAt(t));
  points.push(await stateAt(scanEnd));
  const periods=[];let favourable=classifyJupiterTransitHouse(points[0].longitude,janma).favorable;
  let periodStart=favourable?scanStart:null,periodHouse=favourable?classifyJupiterTransitHouse(points[0].longitude,janma).house:null;
  for(let i=1;i<points.length;i++){
    const prev=points[i-1],point=points[i],next=classifyJupiterTransitHouse(point.longitude,janma),isFavourable=next.favorable;
    if(isFavourable===favourable)continue;
    let a=prev.timestamp,b=point.timestamp,leftState=favourable;
    for(let n=0;n<32&&b-a>1000;n++){
      const mid=Math.floor((a+b)/2),midState=classifyJupiterTransitHouse((await stateAt(mid)).longitude,janma).favorable;
      if(midState===leftState)a=mid;else b=mid;
    }
    const boundary=Math.round((a+b)/2000)*1000;
    if(isFavourable){periodStart=boundary;periodHouse=next.house;}
    else if(periodStart!==null){periods.push({startTimestamp:periodStart,endTimestamp:boundary,house:periodHouse});periodStart=null;periodHouse=null;}
    favourable=isFavourable;
  }
  if(periodStart!==null)periods.push({startTimestamp:periodStart,endTimestamp:scanEnd,house:periodHouse});
  const current=periods.find(period=>period.startTimestamp<=now&&period.endTimestamp>now)||null;
  const next=periods.find(period=>period.startTimestamp>now)||null;
  const describe=period=>period?({...period,start:timestampLabel(period.startTimestamp),end:timestampLabel(period.endTimestamp)}):null;
  return {available:true,engine:'Swiss Ephemeris SWIEPH · Lahiri',current:describe(current),next:describe(next),house:classifyJupiterTransitHouse((await stateAt(now)).longitude,janma),periodCount:periods.length};
}
export async function calculateJupiterTransitEvents({startTimestamp,endTimestamp,janmaRasiIndex}={}){
  const start=Number(startTimestamp),end=Number(endTimestamp),janma=Number(janmaRasiIndex);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end||!Number.isInteger(janma)||janma<0||janma>11)throw new RangeError('குரு கோச்சாரக் கால எல்லை அல்லது ஜென்ம சந்திர ராசி சரியாக இல்லை.');
  const firstYear=new Date(start).getUTCFullYear(),lastYear=new Date(end).getUTCFullYear();
  if(firstYear<0||lastYear>3000)throw new RangeError('குரு கோச்சாரக் கணக்கீடு 0000–3000 ஆண்டுகளுக்குள் மட்டுமே கிடைக்கும்.');
  const points=[];
  for(let t=start;t<end;t+=STEP)points.push(await stateAt(t));
  points.push(await stateAt(end));
  const events=[];
  const add=(type,ts,extra={})=>{if(ts>=start&&ts<=end)events.push({type,timestamp:ts,...extra});};
  let retroStart=null,astaStart=null,aticharaStart=null,favorableStart=null;
  if(points[0].speed<0)retroStart=start;
  if(points[0].sunDistance<=ASTA_ORB_DEGREES)astaStart=start;
  if(points[0].speed>JUPITER_MEAN_DAILY_MOTION)aticharaStart=start;
  let favorable=classifyJupiterTransitHouse(points[0].longitude,janma).favorable;
  if(favorable)favorableStart=start;
  let retroPeak=null,retroPeakSpeed=0;
  for(let i=0;i<points.length;i++){
    const p=points[i];
    if(p.speed<0&&p.speed<retroPeakSpeed){retroPeakSpeed=p.speed;retroPeak=p.timestamp;}
    if(i===0)continue;
    const prev=points[i-1];
    if((prev.speed<0)!==(p.speed<0)){
      const ts=await bisectBoundary(prev,p,'retrograde');
      if(p.speed<0){retroStart=ts;retroPeak=null;retroPeakSpeed=0;add('வக்கிரத் தொடக்கம்',ts);}
      else{if(retroStart!==null){add('வக்கிர முடிவு',ts);if(retroPeak!==null)add('அதிவக்கிரம் · அதிகபட்ச பின்னோக்கிய வேகம்',retroPeak,{speed:retroPeakSpeed});}retroStart=null;retroPeak=null;retroPeakSpeed=0;add('மார்கி ஸ்தம்பனம்',ts);}
      if(p.speed<0)add('வக்கிர ஸ்தம்பனம்',ts);
    }
    if((prev.sunDistance<=ASTA_ORB_DEGREES)!==(p.sunDistance<=ASTA_ORB_DEGREES)){
      const ts=await bisectBoundary(prev,p,'asta');
      if(p.sunDistance<=ASTA_ORB_DEGREES){astaStart=ts;add('அஸ்தமனம் தொடக்கம்',ts);}
      else{if(astaStart!==null)add('அஸ்தமனம் முடிவு',ts);astaStart=null;}
    }
    const prevFast=prev.speed>JUPITER_MEAN_DAILY_MOTION,nowFast=p.speed>JUPITER_MEAN_DAILY_MOTION;
    if(prevFast!==nowFast){const ts=await bisectBoundary(prev,p,'atichara');if(nowFast){aticharaStart=ts;add('அதிசாரத் தொடக்கம்',ts);}else{if(aticharaStart!==null)add('அதிசார முடிவு',ts);aticharaStart=null;}}
    const nextFavorable=classifyJupiterTransitHouse(p.longitude,janma).favorable;
    if(nextFavorable!==favorable){
      const ts=p.timestamp;
      if(nextFavorable){favorableStart=ts;add('சுப கோச்சாரம் தொடக்கம்',ts,{house:classifyJupiterTransitHouse(p.longitude,janma).house});}
      else{if(favorableStart!==null)add('சுப கோச்சாரம் முடிவு',ts);favorableStart=null;}
      favorable=nextFavorable;
    }
  }
  if(retroPeak!==null)add('அதிவக்கிரம் · அதிகபட்ச பின்னோக்கிய வேகம்',retroPeak,{speed:retroPeakSpeed});
  events.sort((a,b)=>a.timestamp-b.timestamp);
  return {available:true,engine:'Swiss Ephemeris SWIEPH · Lahiri',astaOrbDegrees:ASTA_ORB_DEGREES,aticharaThresholdDegreesPerDay:JUPITER_MEAN_DAILY_MOTION,events:events.map(item=>({...item,dateTime:timestampLabel(item.timestamp)})),current:await stateAt(Math.min(Math.max(Date.now(),start),end)),house:classifyJupiterTransitHouse((await stateAt(Math.min(Math.max(Date.now(),start),end))).longitude,janma)};
}
