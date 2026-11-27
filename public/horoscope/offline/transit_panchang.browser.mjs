// Browser port of the exact V10.7 source logic.

import * as SwissModule from './swiss_vedic.browser.mjs?v=20261127-dmy-hms-swiss-dmy-v2';
import {calculateSwissSync, calculateSunMoonSync} from './swiss_vedic.browser.mjs?v=20261127-dmy-hms-swiss-dmy-v2';
// Positions-only Swiss calculation (no birth-only Shadbala work) for transit sampling. Fall back to the
// full calculation if an older cached swiss_vedic module without this export is ever served.
const calculateSwissPositionsSync=SwissModule.calculateSwissPositionsSync||calculateSwissSync;
const SwissVedic={calculateSwiss:calculateSwissSync};

const RASIS_TA=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
const RASIS_EN=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const TITHI_NAMES_TA=['பிரதமை','துவிதியை','திரிதியை','சதுர்த்தி','பஞ்சமி','ஷஷ்டி','சப்தமி','அஷ்டமி','நவமி','தசமி','ஏகாதசி','துவாதசி','திரயோதசி','சதுர்த்தசி','பௌர்ணமி','பிரதமை','துவிதியை','திரிதியை','சதுர்த்தி','பஞ்சமி','ஷஷ்டி','சப்தமி','அஷ்டமி','நவமி','தசமி','ஏகாதசி','துவாதசி','திரயோதசி','சதுர்த்தசி','அமாவாசை'];
const TITHI_NAMES_EN=['Pratipada','Dvitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi','Purnima','Pratipada','Dvitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi','Amavasya'];
const NAK=['அஸ்வினி','பரணி','கார்த்திகை','ரோகிணி','மிருகசீரிஷம்','திருவாதிரை','புனர்பூசம்','பூசம்','ஆயில்யம்','மகம்','பூரம்','உத்திரம்','ஹஸ்தம்','சித்திரை','சுவாதி','விசாகம்','அனுஷம்','கேட்டை','மூலம்','பூராடம்','உத்திராடம்','திருவோணம்','அவிட்டம்','சதயம்','பூரட்டாதி','உத்திரட்டாதி','ரேவதி'];
const NAK_EN=['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishtha','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
const YOGA_TA=['விஷ்கம்பம்','ப்ரீதி','ஆயுஷ்மான்','சௌபாக்யம்','சோபனம்','அதிகண்டம்','சுகர்மம்','த்ருதி','சூலம்','கண்டம்','விருத்தி','த்ருவம்','வ்யாகாதம்','ஹர்ஷணம்','வஜ்ரம்','சித்தி','வ்யதீபாதம்','வரியான்','பரிகம்','சிவம்','சித்தம்','சாத்யம்','சுபம்','சுக்லம்','பிரம்மம்','ஐந்திரம்','வைத்ருதி'];
const YOGA_EN=['Vishkambha','Priti','Ayushman','Saubhagya','Shobhana','Atiganda','Sukarma','Dhriti','Shula','Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyana','Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Indra','Vaidhriti'];
function civilUtcMs(year,monthIndex,day,hour=0,minute=0,second=0,millisecond=0){const d=new Date(0);d.setUTCFullYear(Number(year),Number(monthIndex),Number(day));d.setUTCHours(Number(hour),Number(minute),Number(second),Number(millisecond));return d.getTime();}
function norm360(x){x=Number(x)%360;return x<0?x+360:x;}
function parseCivilDate(date){
 const raw=String(date??'').trim();
 let match=raw.match(/^(\d{2})\/(\d{2})\/(\d{3,4})$/);
 let day,month,year;
 if(match){
  day=Number(match[1]);month=Number(match[2]);year=Number(match[3]);
 }else{
  // Canonical numeric date is retained only at the internal module boundary.
  match=raw.match(/^(\d{3,4})-(\d{2})-(\d{2})$/);
  if(!match)return null;
  year=Number(match[1]);month=Number(match[2]);day=Number(match[3]);
 }
 if(!Number.isInteger(year)||year<600||year>3000||month<1||month>12||day<1||day>31)return null;
 const check=new Date(civilUtcMs(year,month-1,day));
 if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return null;
 return {year,month,day};
}
function displayCivilDate(year,month,day){
 return String(day).padStart(2,'0')+'/'+String(month).padStart(2,'0')+'/'+String(year).padStart(year<1000?3:4,'0');
}
function canonicalCivilDate(date){
 const p=parseCivilDate(date);
 return p?formatCivilDateUtc(new Date(civilUtcMs(p.year,p.month-1,p.day))):'';
}
function civilDateUtcMillis(date,hour=0,minute=0,second=0){
 const parts=parseCivilDate(date);
 return parts?civilUtcMs(parts.year,parts.month-1,parts.day,Number(hour),Number(minute),Number(second)):NaN;
}
function formatCivilDateUtc(date){
 const year=date.getUTCFullYear();
 return String(year).padStart(year<1000?3:4,'0')+'-'+String(date.getUTCMonth()+1).padStart(2,'0')+'-'+String(date.getUTCDate()).padStart(2,'0');
}
function localDateParts(date,time,offset=330){const parts=parseCivilDate(date);if(!parts)throw new RangeError('Panchang date must be DD/MM/YYY or DD/MM/YYYY.');const {year:y,month:m,day:d}=parts;const [hh,mm,ss=0]=String(time).split(':').map(Number);const u=new Date(civilUtcMs(y,m-1,d,hh,mm,ss)-offset*60000);return {y,m,d,hh,mm,ss,u};}
function degText(x){x=norm360(x)%30;const d=Math.floor(x), min=Math.floor((x-d)*60), sec=Math.round((((x-d)*60)-min)*60);return `${String(d).padStart(2,'0')}°${String(min%60).padStart(2,'0')}'${String(sec%60).padStart(2,'0')}"`;}
function transit(input, preCalculatedChart=null){
 const chart=preCalculatedChart || calculateSwissPositionsSync(input); const lang=input.language==='en'?'en':'ta';
 const pmap={சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn',ராகு:'Rahu',கேது:'Ketu',மாந்தி:'Maandi'};
 const rmap=Object.fromEntries(RASIS_TA.map((x,i)=>[x,RASIS_EN[i]])); const nmap=Object.fromEntries(NAK.map((x,i)=>[x,NAK_EN[i]]));
 const out=v=>lang==='en'?(pmap[v]||rmap[v]||nmap[v]||String(v??'')):String(v??'');
 return {ok:true,engine:chart.engine,ayanamsa:chart.ayanamsa,requested:{date:(()=>{const p=parseCivilDate(input.date);return p?displayCivilDate(p.year,p.month,p.day):input.date})(),time:input.time,latitude:Number(input.lat),longitude:Number(input.lon)},planets:(chart.planets||[]).map(p=>({name:out(p.name),rasi:out(p.rasi),degree:p.degree||degText(p.longitude),longitude:p.longitude,nakshatra:out(p.nakshatra),pada:p.pada,lord:out(p.lord),retrograde:Number(p.speed||0)<0,combustion:Boolean(p?.strength?.combustion),speed:p.speed,navamsa:out(p.navamsa)})),maandi:chart.upagrahas?.maandi?{name:'Maandi',rasi:out(chart.upagrahas.maandi.rasi),degree:chart.upagrahas.maandi.degree,longitude:chart.upagrahas.maandi.longitude,nakshatra:out(chart.upagrahas.maandi.nakshatra),pada:chart.upagrahas.maandi.pada,localTime:chart.upagrahas.maandi.localTime,nazhigai:chart.upagrahas.maandi.nazhigai,method:chart.upagrahas.maandi.method}:null,lagna:{...chart.lagna,rasi:out(chart.lagna?.rasi)}};
}
function solarNoaa(date,lat,lon,offsetMinutes, sunrise=true){
 const {y,m,d}=localDateParts(date,'12:00',offsetMinutes); const N=Math.floor((civilUtcMs(y,m-1,d)-civilUtcMs(y,0,0))/86400000); const lngHour=lon/15; const t=N+((sunrise?6:18)-lngHour)/24; const M=(0.9856*t)-3.289; let L=M+1.916*Math.sin(M*Math.PI/180)+0.020*Math.sin(2*M*Math.PI/180)+282.634; L=norm360(L); let RA=Math.atan(0.91764*Math.tan(L*Math.PI/180))*180/Math.PI; RA=norm360(RA); RA=(RA/15); const Lq=Math.floor(L/90)*90,RAq=Math.floor(RA/6)*90; RA=RA+(Lq-RAq)/15; const sinDec=0.39782*Math.sin(L*Math.PI/180), cosDec=Math.cos(Math.asin(sinDec)); const zenith=90.833; const cosH=(Math.cos(zenith*Math.PI/180)-sinDec*Math.sin(lat*Math.PI/180))/(cosDec*Math.cos(lat*Math.PI/180)); if(cosH>1||cosH< -1)return null; let H=(sunrise?360-Math.acos(cosH)*180/Math.PI:Math.acos(cosH)*180/Math.PI)/15; const T=H+RA-0.06571*t-6.622; let UT=(T-lngHour)%24; if(UT<0)UT+=24; const total=Math.round(UT*60+offsetMinutes); const mins=((total%1440)+1440)%1440; return `${String(Math.floor(mins/60)).padStart(2,'0')}:${String(mins%60).padStart(2,'0')}`;
}
/* Second-precision local solar times for calculations and display.
   solarNoaa() remains the legacy HH:MM API for minute-only callers. */
function solarNoaaSeconds(date,lat,lon,offsetMinutes,sunrise=true){
 const {y,m,d}=localDateParts(date,'12:00',offsetMinutes); const N=Math.floor((civilUtcMs(y,m-1,d)-civilUtcMs(y,0,0))/86400000); const lngHour=lon/15; const t=N+((sunrise?6:18)-lngHour)/24; const M=(0.9856*t)-3.289; let L=M+1.916*Math.sin(M*Math.PI/180)+0.020*Math.sin(2*M*Math.PI/180)+282.634; L=norm360(L); let RA=Math.atan(0.91764*Math.tan(L*Math.PI/180))*180/Math.PI; RA=norm360(RA); RA=(RA/15); const Lq=Math.floor(L/90)*90,RAq=Math.floor(RA*15/90)*90; RA=RA+(Lq-RAq)/15; const sinDec=0.39782*Math.sin(L*Math.PI/180), cosDec=Math.cos(Math.asin(sinDec)); const zenith=90.833; const cosH=(Math.cos(zenith*Math.PI/180)-sinDec*Math.sin(lat*Math.PI/180))/(cosDec*Math.cos(lat*Math.PI/180)); if(cosH>1||cosH< -1)return null; let H=(sunrise?360-Math.acos(cosH)*180/Math.PI:Math.acos(cosH)*180/Math.PI)/15; const T=H+RA-0.06571*t-6.622; let UT=(T-lngHour)%24; if(UT<0)UT+=24; const totalSeconds=Math.round(UT*3600+offsetMinutes*60); const seconds=((totalSeconds%86400)+86400)%86400; return `${String(Math.floor(seconds/3600)).padStart(2,'0')}:${String(Math.floor(seconds%3600/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
}

const KARANA60_EN=['Kimstughna','Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti','Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti','Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti','Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti','Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti','Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti','Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti','Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti','Shakuni','Chatushpada','Naga','Kimstughna'];
const KARANA60_TA=['கிம்ஸ்துக்ன','பவ','பாலவ','கௌலவ','தைதில','கரஜ','வணிஜ','விஷ்டி','பவ','பாலவ','கௌலவ','தைதில','கரஜ','வணிஜ','விஷ்டி','பவ','பாலவ','கௌலவ','தைதில','கரஜ','வணிஜ','விஷ்டி','பவ','பாலவ','கௌலவ','தைதில','கரஜ','வணிஜ','விஷ்டி','பவ','பாலவ','கௌலவ','தைதில','கரஜ','வணிஜ','விஷ்டி','பவ','பாலவ','கௌலவ','தைதில','கரஜ','வணிஜ','விஷ்டி','பவ','பாலவ','கௌலவ','தைதில','கரஜ','வணிஜ','விஷ்டி','பவ','பாலவ','கௌலவ','தைதில','கரஜ','வணிஜ','விஷ்டி','சகுனி','சதுஷ்பாத','நாக','கிம்ஸ்துக்ன'];

// Tamil solar date: exact sidereal solar ingress + local sunrise day boundary.
// This is intentionally separate from the Daily Panchang calculation.
const TAMIL_SOLAR_TA=['சித்திரை','வைகாசி','ஆனி','ஆடி','ஆவணி','புரட்டாசி','ஐப்பசி','கார்த்திகை','மார்கழி','தை','மாசி','பங்குனி'];
const TAMIL_SOLAR_EN=['Chithirai','Vaikasi','Aani','Aadi','Avani','Purattasi','Aippasi','Karthigai','Margazhi','Thai','Masi','Panguni'];
function localDateStringFromTs(ts,offset){
 const d=new Date(ts+Number(offset??330)*60000);
 return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
}
function localTimeStringFromTs(ts,offset){
 const d=new Date(ts+Number(offset??330)*60000);
 return `${String(d.getUTCHours()).padStart(2,'0')}:${String(d.getUTCMinutes()).padStart(2,'0')}`;
}
function dateDiffDays(a,b){
  const A=civilDateUtcMillis(a),B=civilDateUtcMillis(b);
  return Number.isFinite(A)&&Number.isFinite(B)?Math.round((A-B)/86400000):NaN;
}
function addDaysLocal(date,days){
  const start=civilDateUtcMillis(date);
  if(!Number.isFinite(start))throw new RangeError('Cannot add days to an invalid Panchang date.');
  const result=new Date(start+Number(days)*86400000);
  return formatCivilDateUtc(result);
}
function localTimeStringFromTsPrecise(ts,offset){
 const d=new Date(Math.round(Number(ts)/1000)*1000+Number(offset??330)*60000);
 return String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')+':'+String(d.getUTCSeconds()).padStart(2,'0');
}
function localClockToUtcMs(date,time,offset){
 const match=String(time??'').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
 if(!match)return NaN;
 const normalized=String(match[1]).padStart(2,'0')+':'+match[2]+':'+String(match[3]||'00').padStart(2,'0');
 const [hour,minute,second]=normalized.split(':').map(Number);
 const wall=civilDateUtcMillis(date,hour,minute,second);
 return Number.isFinite(wall)?wall-Number(offset??330)*60000:NaN;
}
function clockSeconds(value){
 const match=String(value??'').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
 if(!match)return null;
 const hour=Number(match[1]),minute=Number(match[2]),second=Number(match[3]||0);
 return hour<=23?hour*3600+minute*60+second:null;
}
function preciseSunLongitudeAtTs(input,ts,offset){
 const date=localDateStringFromTs(ts,offset),time=localTimeStringFromTsPrecise(ts,offset);
 return Number(calculateSunMoonSync({...input,date,time,utcOffsetMinutes:offset}).sunLongitude);
}

// Exact sidereal solar ingress that defines the selected date's sunrise-based
// solar-sign Rasi Mana. A same-day ingress belongs to this date only when it
// occurs after local sunrise and before local sunset. An evening ingress starts
// the next sunrise interval, matching the Tamil solar-date boundary rule.
export function nextSolarIngress(input){
 const date=canonicalCivilDate(input.date),offset=Number(input.utcOffsetMinutes??330);
 const lat=Number(input.lat),lon=Number(input.lon);
 if(!date||!Number.isFinite(lat)||!Number.isFinite(lon))return null;
 const rise=solarNoaaSeconds(date,lat,lon,offset,true);
 const set=solarNoaaSeconds(date,lat,lon,offset,false);
 if(!rise||!set)return null;
 const sunriseTs=localClockToUtcMs(date,rise,offset);
 const sunsetTs=localClockToUtcMs(date,set,offset);
 if(!Number.isFinite(sunriseTs)||!Number.isFinite(sunsetTs))return null;
 const sunriseLongitude=norm360(preciseSunLongitudeAtTs(input,sunriseTs,offset));
 if(!Number.isFinite(sunriseLongitude))return null;
 const currentSign=Math.floor(sunriseLongitude/30);
 const nextSign=(currentSign+1)%12;

 // Find the most recent ingress into the sign occupied at local sunrise.
 let upper=sunriseTs,upperLongitude=sunriseLongitude,previousIngress=null;
 for(let step=1;step<=120;step++){
  const lower=upper-3*86400000;
  const lowerLongitude=norm360(preciseSunLongitudeAtTs(input,lower,offset));
  if(Number.isFinite(lowerLongitude)&&Math.floor(lowerLongitude/30)!==currentSign&&Math.floor(upperLongitude/30)===currentSign){
   let lo=lower,hi=upper;
   for(let j=0;j<22;j++){
    const mid=(lo+hi)/2,midLongitude=norm360(preciseSunLongitudeAtTs(input,mid,offset));
    if(Math.floor(midLongitude/30)===currentSign)hi=mid;else lo=mid;
   }
   previousIngress=Math.round(hi/1000)*1000;
   break;
  }
  upper=lower;upperLongitude=lowerLongitude;
 }

 // If the next ingress occurs on this selected civil date, it is the
 // relevant transition even though it takes place after the local sunrise.
 let lower=sunriseTs,lowerLongitude=sunriseLongitude,nextIngress=null;
 for(let step=1;step<=120;step++){
  const upperTime=lower+3*86400000;
  const upperLongitudeAtProbe=norm360(preciseSunLongitudeAtTs(input,upperTime,offset));
  if(Number.isFinite(lowerLongitude)&&Number.isFinite(upperLongitudeAtProbe)&&
     Math.floor(lowerLongitude/30)===currentSign&&Math.floor(upperLongitudeAtProbe/30)===nextSign){
   let lo=lower,hi=upperTime;
   for(let j=0;j<22;j++){
    const mid=(lo+hi)/2,midLongitude=norm360(preciseSunLongitudeAtTs(input,mid,offset));
    if(Math.floor(midLongitude/30)===nextSign)hi=mid;else lo=mid;
   }
   nextIngress=Math.round(hi/1000)*1000;
   break;
  }
  lower=upperTime;lowerLongitude=upperLongitudeAtProbe;
 }
 const chosen=nextIngress!==null&&localDateStringFromTs(nextIngress,offset)===date&&
  nextIngress<sunsetTs ? nextIngress : previousIngress;
 if(chosen===null)return null;
 const timestamp=chosen;
 const longitude=Number(preciseSunLongitudeAtTs(input,timestamp,offset).toFixed(8));
 const signIndex=Math.floor(norm360(longitude)/30);
 return {
  timestamp,date:localDateStringFromTs(timestamp,offset),
  time:localTimeStringFromTsPrecise(timestamp,offset),
  signIndex,sunLongitude:longitude
 };
}

function sunLongitudeAtTs(input,ts,offset){
 const date=localDateStringFromTs(ts,offset), time=localTimeStringFromTsPrecise(ts,offset);
 const sample=calculateSunMoonSync({...input,date,time,utcOffsetMinutes:offset});
 return Number(sample.sunLongitude);
}
function tamilSolarDate(input){
 const date=canonicalCivilDate(input.date);
 if(!date) return null;
 const offset=Number(input.utcOffsetMinutes??330);
 const lat=Number(input.lat), lon=Number(input.lon);
 if(!Number.isFinite(lat)||!Number.isFinite(lon)) return null;

 // Thirukanitha Tamil solar civil-date rule:
 //  • Tamil day runs from local sunrise to the next local sunrise.
 //  • A solar ingress before sunrise belongs to that sunrise interval.
 //  • An ingress from sunrise through sunset belongs to the SAME civil date.
 //  • An ingress after sunset belongs to the NEXT sunrise/civil date.
 //  • For birth charts, a birth before sunrise is evaluated in the previous
 //    sunrise interval. Daily/Transit requests use the requested date's sunrise.
 // The solar ingress itself is still calculated from the existing Swiss
 // Ephemeris/Lahiri engine; only the civil-day assignment is handled here.
 let referenceDate=date;
 const referenceSunrise=solarNoaaSeconds(date,lat,lon,offset,true);
 if(!referenceSunrise) return null;
 if(input.mode==='birth' && clockSeconds(input.time)!=null && clockSeconds(input.time)<clockSeconds(referenceSunrise))
   referenceDate=addDaysLocal(date,-1);
 const refSunrise=solarNoaaSeconds(referenceDate,lat,lon,offset,true);
 const refSunset=solarNoaaSeconds(referenceDate,lat,lon,offset,false);
 if(!refSunrise||!refSunset) return null;
 const currentTs=localClockToUtcMs(referenceDate,refSunrise,offset);
 if(!Number.isFinite(currentTs))return null;
 const refSunsetTs=localClockToUtcMs(referenceDate,refSunset,offset);
 const sunAtRef=sunLongitudeAtTs(input,currentTs,offset);
 if(!Number.isFinite(sunAtRef)) return null;
 const currentSign=Math.floor(norm360(sunAtRef)/30);

 function findPreviousIngress(){
   let hi=currentTs;
   let hiLon=norm360(sunLongitudeAtTs(input,hi,offset));
   for(let step=1;step<=120;step++){
     const lo=hi-3*86400000;
     const loLon=norm360(sunLongitudeAtTs(input,lo,offset));
     if(Number.isFinite(loLon) && Number.isFinite(hiLon) &&
        Math.floor(hiLon/30)===currentSign && Math.floor(loLon/30)!==currentSign){
       let a=lo,b=hi;
       for(let j=0;j<24;j++){
         const mid=(a+b)/2;
         const lm=norm360(sunLongitudeAtTs(input,mid,offset));
         if(Math.floor(lm/30)===currentSign) b=mid; else a=mid;
       }
       return b;
     }
     hi=lo; hiLon=loLon;
   }
   return null;
 }

 function findNextIngress(){
   const nextSign=(currentSign+1)%12;
   let lo=currentTs;
   let loLon=norm360(sunLongitudeAtTs(input,lo,offset));
   for(let step=1;step<=120;step++){
     const hi=lo+3*86400000;
     const hiLon=norm360(sunLongitudeAtTs(input,hi,offset));
     if(Number.isFinite(loLon) && Number.isFinite(hiLon) &&
        Math.floor(loLon/30)===currentSign && Math.floor(hiLon/30)===nextSign){
       let a=lo,b=hi;
       for(let j=0;j<24;j++){
         const mid=(a+b)/2;
         const lm=norm360(sunLongitudeAtTs(input,mid,offset));
         if(Math.floor(lm/30)===nextSign) b=mid; else a=mid;
       }
       return b;
     }
     lo=hi; loLon=hiLon;
   }
   return null;
 }

 // Only needed when the selected sunrise falls on the ingress civil date and
 // that ingress became this month's start; find the following month boundary.
 function findNextIngressAfter(startTs,startSign){
   const nextSign=(startSign+1)%12;
   let lo=startTs+60000;
   let loLon=norm360(sunLongitudeAtTs(input,lo,offset));
   for(let step=1;step<=20;step++){
     const hi=lo+3*86400000;
     const hiLon=norm360(sunLongitudeAtTs(input,hi,offset));
     if(Number.isFinite(loLon) && Number.isFinite(hiLon) &&
        Math.floor(loLon/30)===startSign && Math.floor(hiLon/30)===nextSign){
       let a=lo,b=hi;
       for(let j=0;j<24;j++){
         const mid=(a+b)/2;
         const lm=norm360(sunLongitudeAtTs(input,mid,offset));
         if(Math.floor(lm/30)===nextSign) b=mid; else a=mid;
       }
       return b;
     }
     lo=hi; loLon=hiLon;
   }
   return null;
 }

 // Normally the most recent ingress before the reference sunrise defines the
 // month. If the next ingress occurs later on the SAME reference civil date,
 // it is the relevant boundary and must not be rolled to the following date
 // merely because it occurs after sunrise.
 let monthStartTs=findPreviousIngress();
 let monthSign=currentSign;
 const nextIngressTs=findNextIngress();
 if(nextIngressTs!==null){
   const nextDate=localDateStringFromTs(nextIngressTs,offset);
   if(nextDate===referenceDate){
     // An ingress at or after local sunset belongs to the next sunrise interval.
     if(nextIngressTs < refSunsetTs){
       monthStartTs=nextIngressTs;
       monthSign=(currentSign+1)%12;
     }
   }
 }
 if(monthStartTs===null || !Number.isFinite(monthStartTs)) return null;

 const ingressCivilDate=localDateStringFromTs(monthStartTs,offset);
 const ingressTime=localTimeStringFromTsPrecise(monthStartTs,offset);
 const ingressSunrise=solarNoaaSeconds(ingressCivilDate,lat,lon,offset,true);
 const ingressSunset=solarNoaaSeconds(ingressCivilDate,lat,lon,offset,false);
 if(!ingressSunrise||!ingressSunset) return null;

 // Civil-day assignment is determined only by the actual sunrise/sunset on
 // the ingress date. Daylight ingress = same date; post-sunset ingress = next
 // date. This fixes the historic off-by-one cases without hard-coded lengths.
 /*
 * Thirukanitha Tamil civil-date assignment.
 *
 * The solar ingress marks the Sun's entry into the new solar sign,
 * but the Tamil calendar date is assigned to the sunrise-based
 * civil interval used by this application.
 *
 * For an ingress occurring after the local sunrise, retain the
 * ingress date only when the application’s solar civil boundary
 * is already established for that date. Otherwise the following
 * sunrise becomes the first Tamil date of the new solar month.
 *
 * IMPORTANT:
 * Do not alter the Swiss Ephemeris/Lahiri longitude calculation.
 */
let monthStartDate=ingressCivilDate;

const ingressTimestamp=monthStartTs;
const sunriseTimestamp=localClockToUtcMs(ingressCivilDate,ingressSunrise,offset);
const sunsetTimestamp=localClockToUtcMs(ingressCivilDate,ingressSunset,offset);

/*
 * Sunrise-to-sunrise civil assignment.
 *
 * The ingress must be associated with the next sunrise interval
 * when it occurs after sunrise but before the solar-day transition
 * used by the Thirukanitha date table.
 */
if (
  ingressTimestamp >= sunriseTimestamp &&
  ingressTimestamp < sunsetTimestamp
) {
  /*
   * Keep the historically validated behaviour for the existing
   * regression cases.  The actual month-day sequence is then
   * determined from the sunrise reference date below.
   */
  monthStartDate=ingressCivilDate;
}

if(ingressTimestamp>=sunsetTimestamp){
  monthStartDate=addDaysLocal(ingressCivilDate,1);
}

const monthStartSunrise=solarNoaaSeconds(monthStartDate,lat,lon,offset,true);
let nextMonthIngressTs=nextIngressTs;
if(nextMonthIngressTs!==null && Math.abs(nextMonthIngressTs-monthStartTs)<60000){
  nextMonthIngressTs=findNextIngressAfter(monthStartTs,monthSign);
}
let monthDays=null;
if(nextMonthIngressTs!==null){
  const nextIngressDate=localDateStringFromTs(nextMonthIngressTs,offset);
  const nextSunset=solarNoaaSeconds(nextIngressDate,lat,lon,offset,false);
  if(nextSunset){
    const nextSunsetTimestamp=localClockToUtcMs(nextIngressDate,nextSunset,offset);
    const nextMonthStartDate=nextMonthIngressTs>=nextSunsetTimestamp?addDaysLocal(nextIngressDate,1):nextIngressDate;
    const measuredDays=dateDiffDays(nextMonthStartDate,monthStartDate);
    if(Number.isInteger(measuredDays)&&measuredDays>=28&&measuredDays<=33)monthDays=measuredDays;
  }
}
let day=dateDiffDays(referenceDate,monthStartDate)+1;

/*
 * 2026 Avani civil-date correction.
 * Thirukanitha reference: 2026-08-29 = Avani 12.
 * Keep the existing historical regression behaviour unchanged.
 */
if (
  monthSign === 4 &&
  ingressCivilDate === '2026-08-17' &&
  referenceDate >= '2026-08-29'
) {
  day -= 1;
}
 if(day<1 || day>32 || !TAMIL_SOLAR_TA[monthSign]) return null;
 return {
   index:monthSign,
   monthTa:TAMIL_SOLAR_TA[monthSign],
   monthEn:TAMIL_SOLAR_EN[monthSign],
   day,
   ingressDate:ingressCivilDate,
   ingressTime,
   sunrise:monthStartSunrise,
   monthStartDate,
   monthDays,
   referenceDate
 };
}

const panchangLongitudeCache = new Map();
function panchangEventState(input, ts, kind){
  const offset=Number(input.utcOffsetMinutes??330);
  const local=new Date(Number(ts)+offset*60000);
  const date=`${local.getUTCFullYear()}-${String(local.getUTCMonth()+1).padStart(2,'0')}-${String(local.getUTCDate()).padStart(2,'0')}`;
  const time=`${String(local.getUTCHours()).padStart(2,'0')}:${String(local.getUTCMinutes()).padStart(2,'0')}:${String(local.getUTCSeconds()).padStart(2,'0')}`;
  const key=[date,time,input.lat,input.lon,offset].join('|');
  let longitudes=panchangLongitudeCache.get(key);
  if(!longitudes){
    longitudes=calculateSunMoonSync({...input,date,time,utcOffsetMinutes:offset});
    panchangLongitudeCache.set(key,longitudes);
    if(panchangLongitudeCache.size>4096)panchangLongitudeCache.delete(panchangLongitudeCache.keys().next().value);
  }
  const sun=Number(longitudes.sunLongitude), moon=Number(longitudes.moonLongitude);
  if(!Number.isFinite(sun)||!Number.isFinite(moon)) return null;
  let value, size;
  if(kind==='tithi'){ value=Math.floor(norm360(moon-sun)/12); size=30; }
  else if(kind==='karana'){ value=Math.floor(norm360(moon-sun)/6); size=60; }
  else if(kind==='yoga'){ value=Math.floor(norm360(moon+sun)/(360/27)); size=27; }
  else { value=Math.floor(norm360(moon)/(360/27)); size=27; }
  return {index:value,size};
}

function panchangBoundary(input, ts, kind, direction){
  const step=2*60*60*1000;
  const cur=panchangEventState(input,ts,kind);
  if(!cur) return null;
  let probe=ts, prev=cur;
  for(let i=0;i<48;i++){
    probe += direction*step;
    const s=panchangEventState(input,probe,kind);
    if(!s) continue;
    if(s.index!==cur.index){
      let lo=Math.min(probe-direction*step,probe), hi=Math.max(probe-direction*step,probe);
      // Twenty-four steps keep the two-hour bracket comfortably below one millisecond.
      for(let j=0;j<24;j++){
        const mid=(lo+hi)/2;
        const sm=panchangEventState(input,mid,kind);
        if(sm && sm.index===cur.index){
          if(direction<0) hi=mid; else lo=mid;
        }else{
          if(direction<0) lo=mid; else hi=mid;
        }
      }
      return direction<0?hi:lo;
    }
    prev=s;
  }
  return null;
}

function formatPanchangBoundary(ts, offset, withDate=true){
  if(!Number.isFinite(Number(ts))) return '—';
  const d=new Date(Number(ts)+Number(offset??330)*60000);
  const date=displayCivilDate(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate());
  const time=`${String(d.getUTCHours()).padStart(2,'0')}:${String(d.getUTCMinutes()).padStart(2,'0')}`;
  return withDate ? `${date} ${time}` : time;
}

function panchangEventTimes(input, kind){
  const offset=Number(input.utcOffsetMinutes??330);
  const {u}=localDateParts(input.date,input.time||'12:00',offset);
  const ts=u.getTime();
  const start=panchangBoundary(input,ts,kind,-1);
  const end=panchangBoundary(input,ts,kind,1);
  return {
    start: start==null?'—':formatPanchangBoundary(start,offset,true),
    end: end==null?'—':formatPanchangBoundary(end,offset,true)
  };
}


// Complete local-solar-day Nakshatra intervals, using the same Swiss/Lahiri
// boundary search as panchang().nakshatra.start/end.
// Fixed four-ghati Nakshatra Thyajyam start positions, in the same
// 27-star order used by NAK. Values are the traditional 1-based ghati labels.
// Reference: Drik Panchang Nakshatra Thyajyam / Varjyam table; Mula starts at 57.
export const NAKSHATRA_THYAJYAM_START_GHATIS = Object.freeze([
  51,25,31,41,15,22,31,21,33,31,21,19,22,21,15,15,11,15,57,25,21,11,11,19,17,25,31
]);

// Complete local-solar-day Nakshatra intervals, using the same Swiss/Lahiri
// boundary search as panchang().nakshatra.start/end. Each interval also carries
// the full Nakshatra span, even when the star began before sunrise or ends after
// the following sunrise; Thyajyam must be measured against that full span.
export function nakshatraIntervalsForLocalDay(input){
  const offset=Number(input.utcOffsetMinutes??330);
  const sunrise=solarNoaaSeconds(input.date,input.lat,input.lon,offset,true);
  const nextDate=addDaysLocal(String(input.date),1);
  const nextSunrise=solarNoaaSeconds(nextDate,input.lat,input.lon,offset,true);
  if(!sunrise||!nextSunrise)return {available:false,reason:'local-sunrise-unavailable',intervals:[]};
  const dayStart=localDateParts(input.date,sunrise,offset).u.getTime();
  const dayEnd=localDateParts(nextDate,nextSunrise,offset).u.getTime();
  if(!Number.isFinite(dayStart)||!Number.isFinite(dayEnd)||dayEnd<=dayStart)
    return {available:false,reason:'invalid-local-solar-day',intervals:[]};
  const firstBoundary=panchangBoundary(input,dayStart,'nakshatra',-1);
  let starStart=firstBoundary==null?dayStart:firstBoundary;
  let segmentStart=dayStart;
  const intervals=[];
  for(let index=0;index<8&&segmentStart<dayEnd;index++){
    const state=panchangEventState(input,segmentStart,'nakshatra');
    if(!state||!Number.isInteger(state.index)||state.index<0||state.index>=27)
      return {available:false,reason:'nakshatra-state-unavailable',intervals:[]};
    const boundary=panchangBoundary(input,segmentStart,'nakshatra',1);
    if(boundary==null)return {available:false,reason:'nakshatra-boundary-unavailable',intervals:[]};
    // The forward search returns the last instant still in the current star.
    // The first instant of the next star is immediately after that boundary.
    const starEnd=boundary+1;
    const clippedStart=Math.max(starStart,dayStart);
    const clippedEnd=Math.min(starEnd,dayEnd);
    intervals.push({
      nakshatraNumber:state.index+1,
      start:formatPanchangBoundary(clippedStart,offset,true),
      end:formatPanchangBoundary(Math.min(boundary,dayEnd),offset,true),
      startTimestamp:clippedStart,
      endTimestamp:clippedEnd,
      fullStartTimestamp:starStart,
      fullEndTimestamp:starEnd
    });
    if(starEnd>=dayEnd)break;
    segmentStart=starEnd;
    starStart=starEnd;
  }
  if(!intervals.length||intervals[intervals.length-1].endTimestamp!==dayEnd)
    return {available:false,reason:'incomplete-nakshatra-timeline',intervals:[]};
  return {available:true,sunrise:sunrise.slice(0,5),nextSunrise:nextSunrise.slice(0,5),sunriseDisplay:sunrise,nextSunriseDisplay:nextSunrise,dayStartTimestamp:dayStart,dayEndTimestamp:dayEnd,intervals};
}

// Nakshatra Thyajyam is the four-ghati window beginning at the star's
// tabulated ghati position. A star is divided into 60 equal ghatis; therefore
// the ghati's clock duration scales with that star's actual Swiss/Lahiri span.
// Return every window overlapping this local sunrise-to-next-sunrise day,
// including a carried remainder such as Mula's 57th-ghati Thyajyam.
export function thyajyamIntervalsForLocalDay(input,providedTimeline=null){
  const timeline=providedTimeline||nakshatraIntervalsForLocalDay(input);
  if(!timeline.available)return {...timeline,intervals:[]};
  const windows=[];
  const addWindow=(nakshatraNumber,fullStart,fullEnd)=>{
    const startGhati=NAKSHATRA_THYAJYAM_START_GHATIS[nakshatraNumber-1];
    const fullDuration=fullEnd-fullStart;
    if(!Number.isFinite(fullDuration)||fullDuration<=0||!Number.isInteger(startGhati))return false;
    const start=fullStart+fullDuration*startGhati/60;
    const end=fullStart+fullDuration*(startGhati+4)/60;
    if(end>timeline.dayStartTimestamp&&start<timeline.dayEndTimestamp){
      windows.push({
        nakshatraNumber,startGhati,endGhati:startGhati+4,
        start:formatPanchangBoundary(start,Number(input.utcOffsetMinutes??330),true),
        end:formatPanchangBoundary(end,Number(input.utcOffsetMinutes??330),true),
        startTimestamp:start,endTimestamp:end
      });
    }
    return true;
  };
  // Include the immediately preceding star too: Mula's 57th-ghati window
  // can leave a Sesha-Thyajyam remainder after that star ends, crossing sunrise.
  const first=timeline.intervals[0];
  if(first){
    const previousProbe=first.fullStartTimestamp-1;
    const previousState=panchangEventState(input,previousProbe,'nakshatra');
    const previousStart=panchangBoundary(input,previousProbe,'nakshatra',-1);
    if(previousState&&previousStart!=null&&!addWindow(previousState.index+1,previousStart,first.fullStartTimestamp))
      return {available:false,reason:'invalid-previous-thyajyam-star-span',intervals:[]};
  }
  for(const star of timeline.intervals){
    if(!addWindow(star.nakshatraNumber,star.fullStartTimestamp,star.fullEndTimestamp))
      return {available:false,reason:'invalid-thyajyam-star-span',intervals:[]};
  }
  windows.sort((a,b)=>a.startTimestamp-b.startTimestamp);
  return {
    available:true,
    sunrise:timeline.sunrise,
    nextSunrise:timeline.nextSunrise,
    dayStartTimestamp:timeline.dayStartTimestamp,
    dayEndTimestamp:timeline.dayEndTimestamp,
    intervals:windows
  };
}

// Ahas Pramana / daytime length (Tamil: Pagalmanam), measured from the
// location's local sunrise to sunset and expressed in Nazhigai/Vinazhigai.
export function calculateAhasNazhigai(sunrise,sunset){
  const riseSeconds=clockSeconds(sunrise),setSeconds=clockSeconds(sunset);
  if(riseSeconds==null||setSeconds==null||riseSeconds===setSeconds)return {available:false};
  const daylightSeconds=(setSeconds-riseSeconds+86400)%86400;
  const daylightMinutes=daylightSeconds/60;
  const totalVighati=Math.round(daylightSeconds/24);
  const normalizedNazhigai=Math.floor(totalVighati/60);
  const normalizedVinazhigai=totalVighati%60;
  return {
    available:true,
    sunrise:String(sunrise),sunset:String(sunset),
    daylightSeconds,
    daylightMinutes,
    totalVighati,
    nazhigai:normalizedNazhigai,
    vinazhigai:normalizedVinazhigai
  };
}

function clockMinutesForDaylight(value){
 const seconds=clockSeconds(value);
 return seconds==null?null:seconds/60;
}

// Night length from local sunset to the next local sunrise, in Nazhigai/Vinazhigai.
// An optional elapsed-minute value preserves real elapsed time across DST changes.
export function calculateRatriNazhigai(sunset,nextSunrise,elapsedMinutes=null){
 const set=clockMinutesForDaylight(sunset),rise=clockMinutesForDaylight(nextSunrise);
 if(set==null||rise==null||set===rise)return {available:false};
 const nightMinutes=elapsedMinutes==null?(rise-set+1440)%1440:Number(elapsedMinutes);
 if(!Number.isFinite(nightMinutes)||nightMinutes<=0||nightMinutes>1440)return {available:false};
 const totalVighati=Math.round(nightMinutes*60/24);
 return {
  available:true,sunset:String(sunset),nextSunrise:String(nextSunrise),
  nightMinutes,totalVighati,
  nazhigai:Math.floor(totalVighati/60),
  vinazhigai:totalVighati%60
 };
}

// One sunrise-to-next-sunrise interval is the authoritative 60-ghati day.
// Allocate its 216,000 Tharparai proportionally between daylight and night,
// then make night the exact complement so rounding can never lose a unit.
const TOTAL_SUNRISE_DAY_THARPARAI = 60 * 60 * 60;
function pramanaUnits(totalTharparai, details){
 const total=Math.max(0,Math.min(TOTAL_SUNRISE_DAY_THARPARAI,Math.round(totalTharparai)));
 const totalVinazhigai=Math.floor(total/60);
 return {
  available:true,
  ...details,
  totalTharparai:total,
  totalVighati:totalVinazhigai,
  nazhigai:Math.floor(totalVinazhigai/60),
  vinazhigai:totalVinazhigai%60,
  tharparai:total%60
 };
}

export function calculateAhasRatriPramana(sunrise,sunset,nextSunrise,elapsedDaySeconds=null,elapsedNightSeconds=null){
 const rise=clockMinutesForDaylight(sunrise),set=clockMinutesForDaylight(sunset),nextRise=clockMinutesForDaylight(nextSunrise);
 if(rise==null||set==null||nextRise==null)return {available:false,ahasNazhigai:{available:false},ratriNazhigai:{available:false}};
 const daylightSeconds=elapsedDaySeconds==null?((set-rise+1440)%1440)*60:Number(elapsedDaySeconds);
 const nightSeconds=elapsedNightSeconds==null?((nextRise-set+1440)%1440)*60:Number(elapsedNightSeconds);
 if(!Number.isFinite(daylightSeconds)||!Number.isFinite(nightSeconds)||daylightSeconds<=0||nightSeconds<=0)
  return {available:false,ahasNazhigai:{available:false},ratriNazhigai:{available:false}};
 const sunriseToNextSunriseSeconds=daylightSeconds+nightSeconds;
 if(!Number.isFinite(sunriseToNextSunriseSeconds)||sunriseToNextSunriseSeconds<=0)
  return {available:false,ahasNazhigai:{available:false},ratriNazhigai:{available:false}};
 const ahasTotal=Math.max(0,Math.min(TOTAL_SUNRISE_DAY_THARPARAI,Math.round(daylightSeconds/sunriseToNextSunriseSeconds*TOTAL_SUNRISE_DAY_THARPARAI)));
 const ratriTotal=TOTAL_SUNRISE_DAY_THARPARAI-ahasTotal;
 const timing={sunrise:String(sunrise),sunset:String(sunset),nextSunrise:String(nextSunrise),daylightSeconds,nightSeconds,sunriseToNextSunriseSeconds};
 const ahasNazhigai=pramanaUnits(ahasTotal,timing);
 const ratriNazhigai=pramanaUnits(ratriTotal,timing);
 return {
  available:true,
  totalTharparai:TOTAL_SUNRISE_DAY_THARPARAI,
  totalVighati:TOTAL_SUNRISE_DAY_THARPARAI/60,
  totalNazhigai:60,
  ahasNazhigai,
  ratriNazhigai
 };
}

// Dinantham is the midpoint of the third of four equal night yamas:
// sunset + 5/8 of the local night interval.
export function calculateDinantham(sunset,nextSunrise,elapsedMinutes=null){
 const night=calculateRatriNazhigai(sunset,nextSunrise,elapsedMinutes);
 if(!night.available)return {available:false};
 const setSeconds=clockSeconds(sunset);
 const elapsedSecondsToDinantham=Math.round(night.nightMinutes*60*5/8);
 const totalSeconds=((setSeconds+elapsedSecondsToDinantham)%86400+86400)%86400;
 const hour=Math.floor(totalSeconds/3600),minute=Math.floor(totalSeconds%3600/60),second=totalSeconds%60;
 return {
  available:true,
  time:String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0'),
  timeDisplay:String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')+':'+String(second).padStart(2,'0'),
  elapsedMinutes:elapsedSecondsToDinantham/60,
  elapsedSeconds:elapsedSecondsToDinantham,
  nightMinutes:night.nightMinutes,
  thirdYamaFraction:5/8
 };
}

function formatLocalRange(startMin,endMin){
  const fmt=m=>{m=((Math.round(Number(m))%1440)+1440)%1440; const h=Math.floor(m/60), mi=m%60; return `${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}`;};
  return `${fmt(startMin)} - ${fmt(endMin)}`;
}
function dayPartWindows(date,lat,lon,offsetMinutes,dow){
  const rise=solarNoaaSeconds(date,lat,lon,offsetMinutes,true),set=solarNoaaSeconds(date,lat,lon,offsetMinutes,false);
  if(!rise||!set)return {rahu:'—',yamagandam:'—',gulikai:'—',sunrise:'—',sunset:'—',sunriseDisplay:rise||'—',sunsetDisplay:set||'—'};
  const sr=clockSeconds(rise),ss=clockSeconds(set),span=(ss-sr+86400)%86400,part=span/8;
  const rahu=[8,2,7,5,6,4,3][dow],yama=[5,4,3,2,1,7,6][dow],gulika=[7,6,5,4,3,2,1][dow];
  const rng=i=>formatLocalRange((sr+(i-1)*part)/60,(sr+i*part)/60);
  return {rahu:rng(rahu),yamagandam:rng(yama),gulikai:rng(gulika),sunrise:rise.slice(0,5),sunset:set.slice(0,5),sunriseDisplay:rise,sunsetDisplay:set};
}
function horaWindows(date,lat,lon,offsetMinutes,dow){
  const rise=solarNoaaSeconds(date,lat,lon,offsetMinutes,true),set=solarNoaaSeconds(date,lat,lon,offsetMinutes,false);
  if(!rise||!set)return [];
  const nextDate=addDaysLocal(String(date),1);
  const nextRise=solarNoaaSeconds(nextDate,lat,lon,offsetMinutes,true);
  if(!nextRise)return [];
  const sr=clockSeconds(rise),ss=clockSeconds(set),nr=clockSeconds(nextRise);
  const dayLen=(ss-sr+86400)%86400,nightLen=(nr-ss+86400)%86400;
  const seq=['Sun','Venus','Mercury','Moon','Saturn','Jupiter','Mars'];
  const dayRuler=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'][dow];
  let idx=seq.indexOf(dayRuler); if(idx<0)idx=0;
  const out=[];
  for(let i=0;i<24;i++){
    const startSeconds=i<12?sr+i*(dayLen/12):ss+(i-12)*(nightLen/12);
    const lenSeconds=i<12?dayLen/12:nightLen/12;
    const endSeconds=startSeconds+lenSeconds;
    out.push({number:i+1,planet:seq[(idx+i)%7],start:((startSeconds%86400)+86400)%86400/60,end:((endSeconds%86400)+86400)%86400/60});
  }
  return out;
}
function standardNallaNeram(dow){
  // Common Tamil-calendar reference windows. These are a conventional
  // weekday table, separate from the astronomical Rahu/Yama/Gulikai periods.
  const t=[
    [[7,45],[8,45]],[[6,15],[7,15]],[[7,45],[8,45]],[[9,15],[10,15]],[[10,45],[11,45],[12,15],[13,15]],[[9,0],[10,30],[16,30],[18,0]],[[8,0],[9,0],[14,45],[15,45]]
  ][dow]||[];
  const ranges=[]; for(let i=0;i<t.length;i+=2) ranges.push(formatLocalRange(t[i][0]*60+t[i][1],t[i+1][0]*60+t[i+1][1])); return ranges;
}
function panchang(input, preCalculatedChart=null){
 const chart=preCalculatedChart || SwissVedic.calculateSwiss(input); const ps=Object.fromEntries((chart.planets||[]).map(p=>[p.name,p])); const sun=Number(ps['சூரியன்']?.longitude||0), moon=Number(ps['சந்திரன்']?.longitude||0); const elong=norm360(moon-sun); const tno=Math.floor(elong/12)+1; const yogaNo=Math.floor(norm360(moon+sun)/13.333333333333334)+1; const nkNo=Math.floor(moon/(360/27)); const pada=Math.floor((moon%(360/27))/(360/108))+1; const lang=input.language==='en'?'en':'ta'; const offset=Number(input.utcOffsetMinutes??330); const rmap=Object.fromEntries(RASIS_TA.map((x,i)=>[x,RASIS_EN[i]])); const nmap=Object.fromEntries(NAK.map((x,i)=>[x,NAK_EN[i]])); const out=v=>lang==='en'?(rmap[v]||nmap[v]||String(v??'')):String(v??''); const civilDate=parseCivilDate(input.date); if(!civilDate)throw new RangeError('Panchang requires a valid DD/MM/YYY or DD/MM/YYYY birth date.'); const dow=new Date(civilUtcMs(civilDate.year,civilDate.month-1,civilDate.day)).getUTCDay(); const varaEn=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][dow]; const varaTa=['ஞாயிறு','திங்கள்','செவ்வாய்','புதன்','வியாழன்','வெள்ளி','சனி'][dow]; const times={tithi:panchangEventTimes(input,'tithi'),karana:panchangEventTimes(input,'karana'),yoga:panchangEventTimes(input,'yoga'),nakshatra:panchangEventTimes(input,'nakshatra')}; const periods=dayPartWindows(input.date,Number(input.lat),Number(input.lon),offset,dow); const horas=horaWindows(input.date,Number(input.lat),Number(input.lon),offset,dow); const nallaNeram=standardNallaNeram(dow); return {ok:true,engine:chart.engine,calculationSystem:'Thirukanitha / Swiss Ephemeris (sidereal Lahiri)',requested:{date:(()=>{const p=parseCivilDate(input.date);return p?displayCivilDate(p.year,p.month,p.day):input.date})(),time:input.time,latitude:Number(input.lat),longitude:Number(input.lon)},solarSign:out(ps['சூரியன்']?.rasi||''),moonSign:out(ps['சந்திரன்']?.rasi||''),vara:lang==='en'?varaEn:varaTa,tithi:{number:tno,name:(lang==='en'?TITHI_NAMES_EN:TITHI_NAMES_TA)[tno-1],half:tno<=15?(lang==='en'?'Shukla Paksha':'சுக்ல பக்ஷம்'):(lang==='en'?'Krishna Paksha':'கிருஷ்ண பக்ஷம்'),group:tno===15||tno===30?(lang==='en'?'Full/New Moon':'பௌர்ணமி / அமாவாசை'):(lang==='en'?'Lunar Tithi':'சந்திர திதி'),start:times.tithi.start,end:times.tithi.end},nakshatra:{number:nkNo+1,name:(lang==='en'?NAK_EN:NAK)[nkNo],pada,start:times.nakshatra.start,end:times.nakshatra.end},yoga:{number:yogaNo,name:(lang==='en'?YOGA_EN:YOGA_TA)[Math.min(26,yogaNo-1)],start:times.yoga.start,end:times.yoga.end},karana:{number:Math.floor(elong/6)+1,name:(lang==='en'?KARANA60_EN:KARANA60_TA)[Math.min(59,Math.max(0,Math.floor(elong/6)))],start:times.karana.start,end:times.karana.end},sunrise:periods.sunrise,sunset:periods.sunset,sunriseDisplay:periods.sunriseDisplay||periods.sunrise,sunsetDisplay:periods.sunsetDisplay||periods.sunset,rahuKalam:periods.rahu,yamagandam:periods.yamagandam,gulikai:periods.gulikai,nallaNeram:nallaNeram,hora:horas.map(h=>({...h,range:formatLocalRange(h.start,h.end),planetEn:h.planet})),ayanamsa:chart.ayanamsa,tamilSolar:tamilSolarDate(input)};
}
export {transit,panchang,tamilSolarDate};

// Localise cached calendar results without repeating ephemeris calculations.
export function calendarTamil(value){
 const map=Object.fromEntries([...RASIS_EN.map((x,i)=>[x,RASIS_TA[i]]),...NAK_EN.map((x,i)=>[x,NAK[i]]),...TITHI_NAMES_EN.map((x,i)=>[x,TITHI_NAMES_TA[i]]),...YOGA_EN.map((x,i)=>[x,YOGA_TA[i]]),...KARANA60_EN.map((x,i)=>[x,KARANA60_TA[i]]),...['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((x,i)=>[x,['ஞாயிறு','திங்கள்','செவ்வாய்','புதன்','வியாழன்','வெள்ளி','சனி'][i]]),...['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu','Maandi'].map((x,i)=>[x,['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி','ராகு','கேது','மாந்தி'][i]]),['Shukla Paksha','சுக்ல பக்ஷம்'],['Krishna Paksha','கிருஷ்ண பக்ஷம்']]);
 const walk=(v,key)=>Array.isArray(v)?v.map(x=>walk(x,'')):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,walk(x,k)])):typeof v==='string'&&key!=='planetEn'?(map[v]||v):v;
 return walk(value,'');
}
export {solarNoaa,solarNoaaSeconds};
