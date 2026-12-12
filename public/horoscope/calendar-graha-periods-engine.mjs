// SMV CALENDAR: extended annual five-graha periods for civil years 600–2999.
// All boundaries are derived from the shared local Swiss Ephemeris WASM engine.
// Retrograde = Swiss Ephemeris geocentric sidereal speed < 0.
// Combustion = the same Parashari limits used by swiss_vedic.browser.mjs.
import {calculateSwissGrahaPeriodState} from './offline/swiss_vedic.browser.mjs';

const DAY=86400000, IST=330*60000, SAMPLE_STEP=12*3600000;
const PLANETS=[
  ['செவ்வாய்','Mars'],['புதன்','Mercury'],['குரு','Jupiter'],['சுக்கிரன்','Venus'],['சனி','Saturn']
];
const CYCLE_EN=['Prabhava','Vibhava','Shukla','Pramodoota','Prajotpatti','Angirasa','Srimukha','Bhava','Yuva','Dhata','Ishvara','Bahudhanya','Pramadi','Vikrama','Vrisha','Chitrabhanu','Svabhanu','Tarana','Parthiva','Vyaya','Sarvajit','Sarvadhari','Virodhi','Vikruti','Khara','Nandana','Vijaya','Jaya','Manmatha','Durmukhi','Hevilambi','Vilambi','Vikari','Sharvari','Plava','Shubhakrit','Shobhakrit','Krodhi','Vishvavasu','Parabhava','Plavanga','Kilaka','Saumya','Sadharana','Virodhikrit','Paridhavi','Pramadicha','Ananda','Rakshasa','Nala','Pingala','Kalayukti','Siddharthi','Raudri','Durmati','Dundubhi','Rudhirodgari','Raktakshi','Krodhana','Akshaya'];
const CYCLE_TA=['பிரபவ','விபவ','சுக்ல','பிரமோதூத','பிரசோற்பத்தி','ஆங்கீரச','ஸ்ரீமுக','பவ','யுவ','தாது','ஈஸ்வர','வெகுதானிய','பிரமாதி','விக்கிரம','விஷு','சித்திரபானு','சுபானு','தாரண','பார்த்திப','விய','சர்வஜித்','சர்வதாரி','விரோதி','விகிருதி','கர','நந்தன','விஜய','ஜய','மன்மத','துன்முகி','ஹேவிளம்பி','விளம்பி','விகாரி','சார்வரி','பிலவ','சுபகிருது','சோபகிருது','குரோதி','விசுவாவசு','பராபவ','பிலவங்க','கீலக','சௌமிய','சாதாரண','விரோதிகிருது','பரிதாபி','பிரமாதீச','ஆனந்த','ராட்சச','நள','பிங்கள','காளயுக்தி','சித்தார்த்தி','ரௌத்திரி','துன்மதி','துந்துபி','ருத்ரோத்காரி','ரக்தாட்சி','குரோதன','அட்சய'];
const ingressCache=new Map(), yearCache=new Map();

const isoDate=ts=>new Date(ts).toISOString().slice(0,10);
const isoTime=ts=>{const d=new Date(ts);return [d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds()].map(n=>String(n).padStart(2,'0')).join(':');};
const stampText=ts=>new Date(ts+IST).toISOString().slice(0,19).replace('T',' ');
const yearName=(year,values)=>values[((year-1987)%60+60)%60];
const parseDate=date=>{
  const value=String(date||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new RangeError('Graha periods require an ISO YYYY-MM-DD date.');
  const year=Number(value.slice(0,4)),ms=Date.parse(value+'T12:00:00Z');
  if(year<600||year>2999||!Number.isFinite(ms)||isoDate(ms)!==value)
    throw new RangeError('Graha periods support Gregorian civil years 600–2999 only.');
  return {year,ms};
};
async function stateAt(timestamp,cache){
  const ts=Math.floor(Number(timestamp)/1000)*1000;
  if(cache.has(ts))return cache.get(ts);
  // Swiss Ephemeris .se1 coverage is defined by UTC civil years. Keep its
  // full calculation interval inside 0600-01-01T00:00Z .. 3000-01-01T00:00Z.
  const value=await calculateSwissGrahaPeriodState({date:isoDate(ts),time:isoTime(ts),utcOffsetMinutes:0});
  if(value.ephemerisMode!=='SWIEPH')throw new Error('Calendar Graha periods require Swiss Ephemeris .se1 data.');
  const state={sunLongitude:value.sunLongitude,flags:[]};
  for(const [ta] of PLANETS){
    const planet=value.planets.find(item=>item.tamilName===ta);
    if(!planet||typeof planet.retrograde!=='boolean'||typeof planet.combustion!=='boolean')
      throw new Error('Swiss Ephemeris returned an incomplete Graha state for '+ta+'.');
    state.flags.push(planet.retrograde,planet.combustion);
  }
  cache.set(ts,state);
  return state;
}
async function solarIngress(year){
  if(ingressCache.has(year))return ingressCache.get(year);
  const promise=(async()=>{
    if(!Number.isInteger(year)||year<600||year>2999)
      throw new RangeError('Solar ingress can only be calculated inside civil years 600–2999.');
    // The sidereal Aries ingress is between March 20 and May 15 throughout the supported era.
    let low=Date.UTC(year,2,20),high=Date.UTC(year,4,15);
    const cache=new Map();
    const first=await stateAt(low,cache),last=await stateAt(high,cache);
    const afterAries=state=>Number(state.sunLongitude)<180;
    if(afterAries(first)||!afterAries(last))
      throw new Error('Swiss Ephemeris could not bracket the sidereal Mesha ingress for '+year+'.');
    let cursor=low,previous=first;
    for(let ts=low+DAY;ts<=high;ts+=DAY){
      const current=await stateAt(ts,cache);
      if(!afterAries(previous)&&afterAries(current)){
        let a=cursor,b=ts;
        while(b-a>1000){
          const mid=Math.floor(((a+b)/2)/1000)*1000;
          if(afterAries(await stateAt(mid,cache)))b=mid;else a=mid;
        }
        return b;
      }
      cursor=ts;previous=current;
    }
    throw new Error('Swiss Ephemeris did not detect a sidereal Mesha ingress in '+year+'.');
  })().catch(error=>{ingressCache.delete(year);throw error;});
  ingressCache.set(year,promise);
  return promise;
}
function isSwissCoverageBoundaryError(error){
  return String(error?.message||error).includes('Swiss .se1 planetary data not used; alternate ephemeris fallback is forbidden.');
}
async function firstSwissCoverageTimestamp(startTs,endTs){
  const cache=new Map();
  let low=startTs;
  try{await stateAt(startTs,cache);return startTs;}
  catch(error){if(!isSwissCoverageBoundaryError(error))throw error;}
  let high=null;
  // The first .se1 block has a short interpolation warm-up at its lower edge.
  // Find the first instant for which every Calendar Graha is truly SWIEPH.
  for(let ts=startTs+SAMPLE_STEP;ts<endTs;ts+=SAMPLE_STEP){
    try{await stateAt(ts,cache);high=ts;break;}
    catch(error){if(!isSwissCoverageBoundaryError(error))throw error;low=ts;}
  }
  if(high===null)throw new Error('Swiss Ephemeris .se1 files do not cover the beginning of the supported Calendar range.');
  while(high-low>1000){
    const mid=Math.floor(((low+high)/2)/1000)*1000;
    try{await stateAt(mid,cache);high=mid;}
    catch(error){if(!isSwissCoverageBoundaryError(error))throw error;low=mid;}
  }
  await stateAt(high,cache);
  return high;
}
async function tamilSolarYearFor(date,year){
  const ingress=await solarIngress(year);
  // The Calendar selects its annual row by the local IST civil-date label,
  // matching the retained 1800–2399 table's date-based lookup.
  const ingressCivilDate=isoDate(ingress+IST);
  const startYear=String(date)>=ingressCivilDate?year:year-1;
  if(startYear<599||startYear>2999)throw new RangeError('Tamil solar year falls outside the Calendar supported civil range.');
  let start=startYear<600?Date.UTC(600,0,1):await solarIngress(startYear);
  const end=startYear>=2999?Date.UTC(3000,0,1):await solarIngress(startYear+1);
  if(startYear<600)start=await firstSwissCoverageTimestamp(start,end);
  return {startYear,start,end,clippedStart:startYear<600,clippedEnd:startYear>=2999};
}
function boundaryFor(key,low,high,lowValue,cache){
  return (async()=>{
    let a=low,b=high;
    while(b-a>1000){
      const mid=Math.floor(((a+b)/2)/1000)*1000;
      const value=(await stateAt(mid,cache)).flags[key];
      if(value===lowValue)a=mid;else b=mid;
    }
    return b;
  })();
}
async function calculateYear(startYear,startTs,endTs){
  const cache=new Map(),opened=new Map(),events=[];
  let previousTs=startTs;
  let previous=await stateAt(startTs,cache);
  for(let key=0;key<10;key++){
    if(previous.flags[key])opened.set(key,{start:startTs,carryIn:true});
  }
  const last=endTs-1000;
  for(let ts=startTs+SAMPLE_STEP;ts<last;ts+=SAMPLE_STEP){
    const current=await stateAt(ts,cache);
    for(let key=0;key<10;key++){
      if(previous.flags[key]===current.flags[key])continue;
      const boundary=await boundaryFor(key,previousTs,ts,previous.flags[key],cache);
      if(current.flags[key]){
        opened.set(key,{start:boundary,carryIn:false});
      }else{
        const item=opened.get(key);
        if(item){
          events.push([Math.floor(key/2),key%2,stampText(item.start),stampText(boundary),item.carryIn,false]);
          opened.delete(key);
        }
      }
    }
    previousTs=ts;previous=current;
  }
  const finalState=await stateAt(last,cache);
  for(let key=0;key<10;key++){
    if(previous.flags[key]!==finalState.flags[key]){
      const boundary=await boundaryFor(key,previousTs,last,previous.flags[key],cache);
      if(finalState.flags[key])opened.set(key,{start:boundary,carryIn:false});
      else{
        const item=opened.get(key);
        if(item){events.push([Math.floor(key/2),key%2,stampText(item.start),stampText(boundary),item.carryIn,false]);opened.delete(key);}
      }
    }
  }
  for(const [key,item] of opened){
    events.push([Math.floor(key/2),key%2,stampText(item.start),stampText(endTs),item.carryIn,true]);
  }
  // Keep the legacy data shape and ordering: planet index, event type, start, end, carry-in, carry-out.
  events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2].localeCompare(b[2]));
  return [
    startYear,yearName(startYear,CYCLE_TA),yearName(startYear,CYCLE_EN),
    stampText(startTs),stampText(endTs),events
  ];
}
export async function buildGrahaPeriodsForDate(date){
  const parsed=parseDate(date);
  const year=await tamilSolarYearFor(date,parsed.year);
  const key=year.startYear;
  if(yearCache.has(key))return yearCache.get(key);
  const promise=calculateYear(key,year.start,year.end)
    .then(value=>({ok:true,calculationSource:'Swiss Ephemeris SWIEPH',supportedYears:[600,2999],year:value,
      clippedStart:year.clippedStart,clippedEnd:year.clippedEnd}))
    .catch(error=>{yearCache.delete(key);throw error;});
  yearCache.set(key,promise);
  return promise;
}
