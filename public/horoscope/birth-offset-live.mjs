/* SMV ASTRO — automatic UTC offset and UTC birth-time display. */
import {automaticOffsetMinutesAt,approximateTimezoneAt} from './offline/places/timezone.mjs';

const pad=value=>String(value).padStart(2,'0');
function parts(date,time){
 const d=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(String(date||''));
 const t=/^(\\d{2}):([0-5]\\d)(?::([0-5]\\d))?$/.exec(String(time||''));
 if(!d||!t)return null;
 const [year,month,day]=d.slice(1).map(Number);
 const [hour,minute,second]=[Number(t[1]),Number(t[2]),Number(t[3]||0)];
 const check=new Date(0);check.setUTCHours(0,0,0,0);check.setUTCFullYear(year,month-1,day);
 if(year<600||year>2999||check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day||hour>23)return null;
 return {year,month,day,hour,minute,second};
}
function utcText(date,time,offsetMinutes){
 const p=parts(date,time);
 if(!p||!Number.isFinite(Number(offsetMinutes)))return '';
 const wall=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);
 const instant=new Date(Math.round(wall-Number(offsetMinutes)*60000));
 return String(instant.getUTCFullYear()).padStart(4,'0')+'-'+pad(instant.getUTCMonth()+1)+'-'+pad(instant.getUTCDate())+' '+pad(instant.getUTCHours())+':'+pad(instant.getUTCMinutes())+':'+pad(instant.getUTCSeconds());
}
function hoursText(minutes){
 return String(Number((Number(minutes)/60).toFixed(8)));
}
export function calculatedOffsetHours(zone,date,time,longitude){
 return automaticOffsetMinutesAt(zone,date,time,longitude)/60;
}

export function bindBirthOffsetUI(root){
 const get=id=>root.getElementById(id);
 const fields=[get('birthUtcOffset'),get('tamilBirthUtcOffsetDisplay')].filter(Boolean);
 if(!fields.length)return null;
 let activePrefix='english',revision=0;
 function showUtc(prefix,date,time,minutes){
  const target=get(prefix+'BirthUtcDateTime');
  if(target)target.value=utcText(date,time,minutes);
 }
 function writeOffset(minutes,{manual=false}={}){
  const value=hoursText(minutes);
  for(const field of fields){
   field.value=value;
   field.dataset.offsetVerified='1';
   field.dataset.offsetManual=manual?'1':'0';
  }
 }
 async function refresh(prefix=activePrefix){
  if(prefix!=='english'&&prefix!=='tamil')return null;
  activePrefix=prefix;
  const run=++revision;
  const date=String(get(prefix+'Dob')?.value||'').trim();
  const time=String(get(prefix+'Tob')?.value||'').trim();
  const longitude=String(get(prefix+'Lon')?.value||'').trim();
  const zoneInput=get(prefix+'BirthTimezone');
  let zone=String(zoneInput?.value||'').trim();
  for(const field of fields){
   field.value='';
   field.dataset.offsetVerified='0';
   field.dataset.offsetManual='0';
  }
  showUtc(prefix,date,time,NaN);
  const p=parts(date,time);
  if(!p)return null;
  const lon=Number(longitude);
  if(!Number.isFinite(lon)||lon< -180||lon>180)return null;
  try{
   if(p.year>=1800&&!zone){
    try{
     zone=await approximateTimezoneAt(Number(get(prefix+'Lat')?.value),lon);
     if(zoneInput)zoneInput.value=zone;
     const place=get(prefix+'BirthPlace');
     if(place){place.dataset.timezone=zone;place.dataset.timezoneSource='coordinate';}
    }catch(_){}
   }
   const minutes=automaticOffsetMinutesAt(zone,date,time,lon);
   if(run!==revision)return null;
   writeOffset(minutes,{manual:false});
   showUtc(prefix,date,time,minutes);
   return minutes/60;
  }catch(_){
   if(run===revision){
    for(const field of fields){field.value='';field.dataset.offsetVerified='0';}
    showUtc(prefix,date,time,NaN);
   }
   return null;
  }
 }
 function markManualOffset(source){
  const raw=String(source?.value||'').trim();
  if(!raw){
   for(const field of fields){field.dataset.offsetManual='0';field.dataset.offsetVerified='0';}
   refresh(activePrefix);
   return;
  }
  const hours=Number(raw);
  if(!Number.isFinite(hours)||hours< -14||hours>14)return;
  revision++;
  const minutes=hours*60;
  writeOffset(minutes,{manual:true});
  const date=String(get(activePrefix+'Dob')?.value||'').trim();
  const time=String(get(activePrefix+'Tob')?.value||'').trim();
  showUtc(activePrefix,date,time,minutes);
 }
 for(const prefix of ['english','tamil']){
  for(const suffix of ['Dob','Tob','BirthTimezone','BirthPlace','Lat','Lon']){
   const node=get(prefix+suffix);
   node?.addEventListener('input',()=>refresh(prefix));
   node?.addEventListener('change',()=>refresh(prefix));
  }
  const clear=get(prefix==='english'?'clearEnglishHoroscope':'clearTamilHoroscope');
  clear?.addEventListener('click',()=>setTimeout(()=>refresh(prefix),0));
 }
 for(const field of fields){
  field.addEventListener('input',()=>markManualOffset(field));
  field.addEventListener('change',()=>markManualOffset(field));
 }
 if(typeof window!=='undefined'){
  window.__smvUpdateBirthOffset=refresh;
  window.addEventListener?.('smv-language',()=>{
   const prefix=/^ta(?:-|$)/i.test(root.documentElement?.lang||'')?'tamil':'english';
   refresh(prefix);
  });
 }
 refresh(/^ta(?:-|$)/i.test(root.documentElement?.lang||'')?'tamil':'english');
 return {refresh};
}

if(typeof document!=='undefined'){
 if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',()=>bindBirthOffsetUI(document),{once:true});
 }else{
  bindBirthOffsetUI(document);
 }
}
