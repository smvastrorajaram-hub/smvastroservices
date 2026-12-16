import { getSwe, C } from './wasm-provider.mjs';
import { offsetMinutesAt } from './places/timezone.mjs';

const DAY_MS = 86_400_000;
const SEARCH_STEP_MS = 10 * DAY_MS;
const MAX_SEARCH_DAYS = 6_000;
const MAX_TRANSIT_PERIODS_EACH_SIDE = 48;
const SPECIAL_PERIODS_EACH_SIDE = 6;
const SAMPLE_LIMIT = 2_400;
const samples = new Map();
const sweByYear = new Map();
const windowCache = new Map();

export const SATURN_SPECIAL_HOUSES = Object.freeze([12, 1, 2, 4, 7, 8]);
export const SATURN_RASI_TA = Object.freeze([
  'மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி',
  'துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'
]);
export const SATURN_RASI_EN = Object.freeze([
  'Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'
]);

const CLASSIFICATIONS = Object.freeze({
  12: { key:'vyaya', tamil:'விரயச் சனி', english:'Sade Sati · First phase' },
  1:  { key:'janma', tamil:'ஜென்மச் சனி', english:'Sade Sati · Middle phase' },
  2:  { key:'paadha', tamil:'பாதச் சனி', english:'Sade Sati · Final phase' },
  4:  { key:'arthashtama', tamil:'அர்த்தாஷ்டமச் சனி', english:'Ardha Ashtama Shani' },
  7:  { key:'kantaka', tamil:'கண்டகச் சனி', english:'Kantaka Shani' },
  8:  { key:'ashtama', tamil:'அஷ்டமச் சனி', english:'Ashtama Shani' }
});

const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;

export function classifySaturnTransitHouse(houseFromMoon) {
  const house = Number(houseFromMoon);
  const item = CLASSIFICATIONS[house];
  return item ? { house, ...item } : null;
}

export function getSpecialSaturnJanmaRasis(transitRasiIndex) {
  const transit = Number(transitRasiIndex);
  if (!Number.isInteger(transit) || transit < 0 || transit > 11) return [];
  return SATURN_SPECIAL_HOUSES.map(house => ({
    house,
    janmaRasiIndex: mod(transit - (house - 1), 12),
    ...CLASSIFICATIONS[house]
  }));
}

function validCivilDate(date) {
  const match = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  if (year < 0 || year > 3000 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const value = utcDateFromParts(year, month, day);
  return value.getUTCFullYear() === year &&
    value.getUTCMonth() === month - 1 &&
    value.getUTCDate() === day;
}

function localTimestamp(date, time, offsetMinutes) {
  if (!validCivilDate(date)) throw new RangeError('தேதி 0000–3000 வரம்பில் சரியாக இருக்க வேண்டும்.');
  const match = String(time || '').match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/);
  if (!match) throw new RangeError('நேரம் HH:MM:SS வடிவில் சரியாக இருக்க வேண்டும்.');
  const hour = Number(match[1]), minute = Number(match[2]);
  const second = Number(match[3] || 0) + (match[4] ? Number('0.' + match[4]) : 0);
  if (hour > 23 || minute > 59 || second >= 60) throw new RangeError('நேரம் சரியாக இல்லை.');
  const offset = Number(offsetMinutes);
  if (!Number.isFinite(offset) || offset < -840 || offset > 840) throw new RangeError('UTC offset சரியாக இல்லை.');
  const [year, month, day] = date.split('-').map(Number);
  const wall = utcMillisFromParts(year, month, day, hour, minute, Math.floor(second), Math.round((second % 1) * 1000));
  return wall - offset * 60_000;
}

function localPartsAt(timestamp, timezone, fallbackOffset) {
  if (timezone) {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone, year:'numeric', era:'short', month:'2-digit', day:'2-digit',
        hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
      }).formatToParts(new Date(timestamp))
        .filter(part => part.type !== 'literal')
        .map(part => [part.type, part.value])
    );
    const displayedYear=Number(parts.year),year=String(parts.era||'AD').toUpperCase().startsWith('B')?1-displayedYear:displayedYear;
    return {
      date: String(year).padStart(4, '0') + '-' + parts.month + '-' + parts.day,
      time: parts.hour + ':' + parts.minute + ':' + parts.second
    };
  }
  const date = new Date(timestamp + Number(fallbackOffset) * 60_000);
  const pad = value => String(value).padStart(2, '0');
  return {
    date: String(date.getUTCFullYear()).padStart(4, '0') + '-' +
      pad(date.getUTCMonth() + 1) + '-' + pad(date.getUTCDate()),
    time: pad(date.getUTCHours()) + ':' + pad(date.getUTCMinutes()) + ':' + pad(date.getUTCSeconds())
  };
}

async function sweForDate(date) {
  const year = String(date).slice(0, 4);
  if (sweByYear.has(year)) return sweByYear.get(year);
  const pending = getSwe({ date });
  sweByYear.set(year, pending);
  try { return await pending; }
  catch (error) { sweByYear.delete(year); throw error; }
}

async function saturnLongitudeAt(timestamp) {
  const key = String(Math.round(timestamp / 1000));
  if (samples.has(key)) return samples.get(key);
  const pending = (async () => {
    const utc = new Date(Number(key) * 1000);
    const date = utc.toISOString().slice(0, 10);
    const year = Number(date.slice(0, 4));
    if (year < 0 || year > 3000) throw new RangeError('சனி கோச்சாரக் கணக்கீடு 0000–3000 ஆண்டுகளுக்குள் மட்டுமே கிடைக்கும்.');
    const swe = await sweForDate(date);
    swe.setSiderealLahiri();
    const jd = swe.utcToJd(
      utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate(),
      utc.getUTCHours(), utc.getUTCMinutes(),
      utc.getUTCSeconds() + utc.getUTCMilliseconds() / 1000
    );
    if (!Number.isFinite(Number(jd?.et))) throw new Error('Swiss Ephemeris Julian Day கிடைக்கவில்லை.');
    const position = swe.calc(jd.et, C.SATURN, 2 | 256 | 65536);
    if (!position || !Number.isFinite(Number(position.longitude)) ||
        (Number(position.retFlag) & 2) !== 2) {
      throw new Error('Swiss Ephemeris Lahiri சனி நிலையை உறுதிப்படுத்த முடியவில்லை.');
    }
    return {
      longitude: mod(Number(position.longitude), 360),
      speed: Number(position.speed || 0),
      date
    };
  })();
  samples.set(key, pending);
  try {
    const value = await pending;
    samples.set(key, Promise.resolve(value));
    while (samples.size > SAMPLE_LIMIT) samples.delete(samples.keys().next().value);
    return value;
  } catch (error) {
    samples.delete(key);
    throw error;
  }
}

async function signAt(timestamp) {
  const position = await saturnLongitudeAt(timestamp);
  return Math.floor(position.longitude / 30);
}

async function findSignBoundary(referenceTs, targetSign, direction) {
  let insideTs = referenceTs;
  let outsideTs = null;
  let probeCount=0;
  for (let day = SEARCH_STEP_MS / DAY_MS; day <= MAX_SEARCH_DAYS; day += SEARCH_STEP_MS / DAY_MS) {
    const probe = referenceTs + direction * day * DAY_MS;
    const year = new Date(probe).getUTCFullYear();
    if (year < 0 || year > 3000) break;
    if (await signAt(probe) !== targetSign) {
      outsideTs = probe;
      break;
    }
    insideTs = probe;
    if (++probeCount % 32 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  if (outsideTs === null) return null;

  let low = Math.min(insideTs, outsideTs);
  let high = Math.max(insideTs, outsideTs);
  const lowIsTarget = (await signAt(low)) === targetSign;
  for (let i = 0; i < 25 && high - low > 1_000; i++) {
    const middle = Math.floor((low + high) / 2);
    const isTarget = (await signAt(middle)) === targetSign;
    if (isTarget === lowIsTarget) low = middle;
    else high = middle;
  }
  return Math.ceil(high / 1_000) * 1_000;
}

export function assembleSaturnTransitPeriods({pastBoundaries=[],pastSigns=[],futureBoundaries=[],futureSigns=[],janmaRasiIndex}={}) {
  const janma=Number(janmaRasiIndex);
  if(!Number.isInteger(janma)||janma<0||janma>11)return [];
  const rows=[];
  const hasTimestamp=value=>value!==null&&value!==undefined&&Number.isFinite(Number(value));
  const add=(rasiIndex,startTimestamp,endTimestamp,isCurrent)=>{
    const startMissing=startTimestamp===null||startTimestamp===undefined;
    const endMissing=endTimestamp===null||endTimestamp===undefined;
    if(!Number.isInteger(rasiIndex)||rasiIndex<0||rasiIndex>11)return;
    if(!isCurrent&&(startMissing||endMissing))return;
    if(!startMissing&&!hasTimestamp(startTimestamp))return;
    if(!endMissing&&!hasTimestamp(endTimestamp))return;
    if(startMissing&&endMissing)return;
    const start=startMissing?null:Number(startTimestamp);
    const end=endMissing?null:Number(endTimestamp);
    if(start!==null&&end!==null&&start>=end)return;
    const houseFromMoon=mod(rasiIndex-janma,12)+1;
    rows.push({rasiIndex,houseFromMoon,classification:classifySaturnTransitHouse(houseFromMoon),startTimestamp:start,endTimestamp:end,isCurrent:Boolean(isCurrent)});
  };
  const pastCount=Math.max(0,Math.min(MAX_TRANSIT_PERIODS_EACH_SIDE,pastBoundaries.length-1,pastSigns.length-1));
  for(let i=pastCount;i>=1;i--)add(pastSigns[i],pastBoundaries[i],pastBoundaries[i-1],false);
  // Preserve the present Saturn sign at either supported-range edge, even when
  // one of its ingress boundaries falls outside years 0000–3000.
  if(pastSigns.length)add(pastSigns[0],pastBoundaries[0]??null,futureBoundaries[0]??null,true);
  const futureCount=Math.max(0,Math.min(MAX_TRANSIT_PERIODS_EACH_SIDE,futureBoundaries.length-1,futureSigns.length-1));
  for(let i=1;i<=futureCount;i++)add(futureSigns[i],futureBoundaries[i-1],futureBoundaries[i],false);
  return rows;
}

export function getSaturnTransitCurrentPeriodIndex(periods) {
  if(!Array.isArray(periods)||!periods.length||periods.length>MAX_TRANSIT_PERIODS_EACH_SIDE*2+1)throw new RangeError('சனி கோச்சாரக் கால வரிசை சரியாக இல்லை.');
  const currentIndexes=[];
  for(let index=0;index<periods.length;index++) {
    const period=periods[index];
    if(!period||!Number.isInteger(period.rasiIndex)||period.rasiIndex<0||period.rasiIndex>11||
       !Number.isInteger(period.houseFromMoon)||period.houseFromMoon<1||period.houseFromMoon>12)throw new RangeError('சனி கோச்சார ராசி / இடத் தகவல் சரியாக இல்லை.');
    const expected=classifySaturnTransitHouse(period.houseFromMoon)?.key||null;
    const actual=period.classification?.key||null;
    if(expected!==actual)throw new RangeError('சனி கோச்சார வகைப்பாடு கால வரிசையுடன் பொருந்தவில்லை.');
    if(period.isCurrent===true)currentIndexes.push(index);
    const startMissing=period.startTimestamp===null||period.startTimestamp===undefined;
    const endMissing=period.endTimestamp===null||period.endTimestamp===undefined;
    if(startMissing&&!period.isCurrent)throw new RangeError('முடிந்த / வரவிருக்கும் சனி காலத்தின் தொடக்க எல்லை இல்லை.');
    if(endMissing&&!period.isCurrent)throw new RangeError('முடிந்த / வரவிருக்கும் சனி காலத்தின் முடிவு எல்லை இல்லை.');
    const start=startMissing?null:Number(period.startTimestamp),end=endMissing?null:Number(period.endTimestamp);
    if((!startMissing&&!Number.isFinite(start))||(!endMissing&&!Number.isFinite(end))||(start!==null&&end!==null&&start>=end)||(start===null&&end===null))throw new RangeError('சனி கோச்சாரக் கால எல்லைகள் சரியாக இல்லை.');
    if(index>0) {
      const previousEnd=periods[index-1]?.endTimestamp;
      if(previousEnd===null||previousEnd===undefined||start===null||Number(previousEnd)!==start)throw new RangeError('சனி கோச்சாரக் காலங்கள் தொடர்ச்சியாக இல்லை.');
    }
  }
  if(currentIndexes.length!==1)throw new RangeError('தற்போதைய சனி கோச்சாரக் காலம் ஒன்றே இருக்க வேண்டும்.');
  const currentIndex=currentIndexes[0];
  if(currentIndex>MAX_TRANSIT_PERIODS_EACH_SIDE||periods.length-currentIndex-1>MAX_TRANSIT_PERIODS_EACH_SIDE)throw new RangeError('சனி கோச்சாரத்தில் கடந்த / வரவிருக்கும் காலங்களின் எண்ணிக்கை தவறு.');
  const current=periods[currentIndex];
  if((current.startTimestamp===null||current.startTimestamp===undefined)&&currentIndex!==0)throw new RangeError('தற்போதைய சனி காலத்தின் தொடக்க எல்லை கிடைக்கவில்லை.');
  if((current.endTimestamp===null||current.endTimestamp===undefined)&&currentIndex!==periods.length-1)throw new RangeError('தற்போதைய சனி காலத்தின் முடிவு எல்லை கிடைக்கவில்லை.');
  return currentIndex;
}

export function selectSaturnSpecialTransitPeriods(periods,currentIndex) {
  if(!Array.isArray(periods)||!Number.isInteger(currentIndex)||currentIndex<0||currentIndex>=periods.length) {
    throw new RangeError('சிறப்பு சனி காலங்களைத் தேர்ந்தெடுக்க கால வரிசை சரியாக இல்லை.');
  }
  const isSpecial=period=>{
    const expected=classifySaturnTransitHouse(period?.houseFromMoon);
    return Boolean(expected&&period?.classification?.key===expected.key);
  };
  return {
    previous:periods.slice(0,currentIndex).filter(isSpecial).slice(-SPECIAL_PERIODS_EACH_SIDE),
    current:isSpecial(periods[currentIndex])?periods[currentIndex]:null,
    next:periods.slice(currentIndex+1).filter(isSpecial).slice(0,SPECIAL_PERIODS_EACH_SIDE)
  };
}

export function getSaturnDashaTransitOverlap(transitPeriod,dashaPeriod) {
  const dashaStart=String(dashaPeriod?.start||''),dashaEnd=String(dashaPeriod?.end||'');
  if(!validCivilDate(dashaStart)||!validCivilDate(dashaEnd)||dashaStart>dashaEnd)return null;
  const rawTransitStart=transitPeriod?.start?.date,rawTransitEnd=transitPeriod?.end?.date;
  const transitStart=rawTransitStart==null||rawTransitStart===''?null:String(rawTransitStart);
  const transitEnd=rawTransitEnd==null||rawTransitEnd===''?null:String(rawTransitEnd);
  if((transitStart!==null&&!validCivilDate(transitStart))||(transitEnd!==null&&!validCivilDate(transitEnd))||(transitStart!==null&&transitEnd!==null&&transitStart>transitEnd))return null;
  const start=transitStart===null?dashaStart:(transitStart>dashaStart?transitStart:dashaStart);
  const end=transitEnd===null?dashaEnd:(transitEnd<dashaEnd?transitEnd:dashaEnd);
  return start<=end?{start,end}:null;
}

async function collectTransitBoundaries(referenceTs,initialSign,direction,janmaRasiIndex) {
  const boundaries=[];
  const signs=[initialSign];
  let cursor=referenceTs;
  let currentSign=initialSign;
  let specialCount=0;
  // A transit row needs both its ingress and egress boundaries. The first
  // crossing only closes the current row; subsequent crossings complete
  // previous/next rows. Continue until six approved special rows are complete.
  for(let step=0;step<MAX_TRANSIT_PERIODS_EACH_SIDE+1&&specialCount<SPECIAL_PERIODS_EACH_SIDE;step++){
    const endingSign=currentSign;
    const boundary=await findSignBoundary(cursor,currentSign,direction);
    if(boundary===null)break;
    boundaries.push(boundary);
    // The first boundary closes the present period. Every later boundary
    // completes one fully bounded period on this side of the current date.
    if(step>0){
      const houseFromMoon=mod(Number(endingSign)-Number(janmaRasiIndex),12)+1;
      if(classifySaturnTransitHouse(houseFromMoon))specialCount++;
    }
    cursor=boundary+(direction<0?-1_000:1_000);
    const year=new Date(cursor).getUTCFullYear();
    if(year<0||year>3000)break;
    currentSign=await signAt(cursor);
    signs.push(currentSign);
    if(step%16===15)await new Promise(resolve=>setTimeout(resolve,0));
  }
  return {boundaries,signs};
}

export async function calculateSaturnTransitWindow(input = {}) {
  const date = String(input.date || '');
  const time = String(input.time || '12:00:00');
  const timezone = String(input.timezone || '');
  const fallbackOffset = Number(input.utcOffsetMinutes ?? 330);
  let offset = fallbackOffset;
  if (timezone) {
    try { offset = offsetMinutesAt(timezone, date, time.slice(0, 5)); }
    catch (error) { throw new Error('தேர்ந்தெடுத்த இடத்தின் நேர மண்டலத்தைத் தீர்மானிக்க முடியவில்லை.'); }
  }
  const referenceTs = localTimestamp(date, time, offset);
  const janmaValue = input.janmaRasiIndex;
  const janmaRasiIndex = janmaValue === undefined || janmaValue === null
    ? null : Number(janmaValue);
  if (janmaRasiIndex !== null &&
      (!Number.isInteger(janmaRasiIndex) || janmaRasiIndex < 0 || janmaRasiIndex > 11)) {
    throw new RangeError('ஜென்ம ராசி சரியாகத் தேர்ந்தெடுக்கப்படவில்லை.');
  }
  const cacheKey = [date, time, timezone, offset, janmaRasiIndex ?? 'all'].join('|');
  if (windowCache.has(cacheKey)) return windowCache.get(cacheKey);
  const pending = (async () => {
    const current = await saturnLongitudeAt(referenceTs);
    const transitRasiIndex = Math.floor(current.longitude / 30);
    const houseFromMoon = janmaRasiIndex === null
      ? null : mod(transitRasiIndex - janmaRasiIndex, 12) + 1;
    const classification = houseFromMoon === null
      ? null : classifySaturnTransitHouse(houseFromMoon);
    const [past,future]=await Promise.all([
      collectTransitBoundaries(referenceTs,transitRasiIndex,-1,janmaRasiIndex),
      collectTransitBoundaries(referenceTs,transitRasiIndex,1,janmaRasiIndex)
    ]);
    const timeline=assembleSaturnTransitPeriods({
      pastBoundaries:past.boundaries,pastSigns:past.signs,
      futureBoundaries:future.boundaries,futureSigns:future.signs,
      janmaRasiIndex
    }).map(item=>{
      const localPoint=timestamp=>timestamp===null||timestamp===undefined?null:{timestamp,...localPartsAt(timestamp,timezone,offset)};
      return {...item,rasiTamil:SATURN_RASI_TA[item.rasiIndex],rasiEnglish:SATURN_RASI_EN[item.rasiIndex],start:localPoint(item.startTimestamp),end:localPoint(item.endTimestamp)};
    });
    const currentPeriodIndex=getSaturnTransitCurrentPeriodIndex(timeline);
    const currentPeriod=currentPeriodIndex>=0?timeline[currentPeriodIndex]:null;
    return {
      available:true,
      engine:'Swiss Ephemeris SWIEPH · Lahiri',
      transitRasiIndex,
      transitRasiTamil:SATURN_RASI_TA[transitRasiIndex],
      transitRasiEnglish:SATURN_RASI_EN[transitRasiIndex],
      longitude:current.longitude,
      retrograde:current.speed<0,
      janmaRasiIndex,
      houseFromMoon,
      classification,
      affectedJanmaRasis:getSpecialSaturnJanmaRasis(transitRasiIndex),
      periods:timeline,
      currentPeriodIndex,
      period:currentPeriod
    };
  })();
  windowCache.set(cacheKey, pending);
  try {
    const value = await pending;
    windowCache.set(cacheKey, Promise.resolve(value));
    while (windowCache.size > 48) windowCache.delete(windowCache.keys().next().value);
    return value;
  } catch (error) {
    windowCache.delete(cacheKey);
    throw error;
  }
}
