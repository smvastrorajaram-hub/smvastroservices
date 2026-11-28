/* SMV ASTRO — live historical UTC-offset display for Horoscope input forms.
 * A verified IANA timezone is resolved from the chosen place; the browser's
 * IANA rules calculate the offset for the actual birth date and local time.
 * No current-day DST value or fixed India offset is used as a fallback.
 */
import {offsetMinutesAt,automaticOffsetMinutesAt,approximateTimezoneAt} from './offline/places/timezone.mjs';

export function calculatedOffsetHours(zone,date,time){
  if(!String(zone||'').trim()||!date||!time)return null;
  return offsetMinutesAt(String(zone).trim(),date,time)/60;
}

function utcDateTimeText(date,time,offsetMinutes){
  const d=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(date||''));
  const t=/^([0-9]{2}):([0-5][0-9]):([0-5][0-9])$/.exec(String(time||''));
  if(!d||!t||!Number.isFinite(Number(offsetMinutes)))return '';
  const [year,month,day]=d.slice(1).map(Number);
  const [hour,minute,second]=[Number(t[1]),Number(t[2]),Number(t[3])];
  const check=new Date(0);check.setUTCHours(0,0,0,0);check.setUTCFullYear(year,month-1,day);
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return '';
  const instant=new Date(Date.UTC(year,month-1,day,hour,minute,second)-Number(offsetMinutes)*60000);
  const pad=value=>String(value).padStart(2,'0');
  return pad(instant.getUTCDate())+'/'+pad(instant.getUTCMonth()+1)+'/'+String(instant.getUTCFullYear()).padStart(4,'0')+' '+pad(instant.getUTCHours())+':'+pad(instant.getUTCMinutes())+':'+pad(instant.getUTCSeconds())+' UTC';
}

export function bindBirthOffsetUI(root){
  const get=id=>root.getElementById(id);
  const field=get('birthUtcOffset');
  const tamilField=get('tamilBirthUtcOffsetDisplay');
  if(!field&&!tamilField)return null;
  const fields=[field,tamilField].filter(Boolean);
  const status=get('smvBirthOffsetStatus');
  const local=(en,ta)=>/^ta(?:-|$)/i.test(root.documentElement?.lang||'')?ta:en;
  let activePrefix='english';
  let statusKind='missing',statusError='';
  let refreshRevision=0;
  function renderStatus(){
    if(!status)return;
    if(statusKind==='ready'){
      status.textContent=local(
        'Calculated for the selected birth date and time (including historical DST).',
        'தேர்ந்தெடுத்த பிறந்த தேதி, நேரத்திற்கு ஏற்ற வரலாற்று DST விதிகளுடன் கணக்கிடப்பட்டது.'
      );
    }else if(statusKind==='manual'){
      status.textContent=local(
        'Manual UTC offset will be used exactly as entered.',
        'நீங்கள் உள்ளிட்ட UTC offset அப்படியே கணக்கீட்டில் பயன்படுத்தப்படும்.'
      );
    }else if(statusKind==='manual-required'){
      status.textContent=local(
        'For civil years 600–1799 and 2400–2999, enter the historically correct UTC offset (hours) manually.',
        '600–1799 மற்றும் 2400–2999 ஆண்டுகளுக்கு சரியான வரலாற்று UTC offset-ஐ (மணி) கையால் உள்ளிடவும்.'
      );
    }else if(statusKind==='error'){
      const taError=/did not exist/i.test(statusError)
        ? 'DST நேர மாற்றத்தால் இந்த உள்ளூர் நேரம் நிகழவில்லை. பிறந்த நேரத்தைச் சரிபார்க்கவும்.'
        : /invalid time zone|timeZone/i.test(statusError)
          ? 'சரியான IANA நேர மண்டலத்தை உள்ளிடவும்.'
          : 'பிறந்த தேதி, நேரம் அல்லது நேர மண்டலத்தைச் சரிபார்க்கவும். '+statusError;
      status.textContent=local(
        'Cannot calculate this local time: '+statusError,
        taError
      );
    }else{
      status.textContent='';
    }
  }
  async function refresh(prefix=activePrefix){
    if(prefix!=='english'&&prefix!=='tamil')return null;
    activePrefix=prefix;
    const run=++refreshRevision;
    const date=String(get(prefix+'Dob')?.value||'').trim();
    const time=String(get(prefix+'Tob')?.value||'').trim();
    const zoneInput=get(prefix+'BirthTimezone');
    const zone=String(zoneInput?.value||'').trim();
    const utcRow=get(prefix+'BirthUtcDateTimeRow');
    const zoneRow=get(prefix+'BirthTimezoneRow');
    for(const target of fields){
      target.value='';
      target.dataset.offsetVerified='0';
      target.dataset.offsetManual='0';
    }
    if(utcRow)utcRow.hidden=true;
    if(zoneRow){zoneRow.hidden=false;if(zoneInput)zoneInput.readOnly=false;}
    if(!date||!time){
      statusKind='missing';statusError='';renderStatus();
      return null;
    }
    const year=Number(date.slice(0,4));
    if(Number.isInteger(year)&&(year<1800||year>2399)){
      if(utcRow)utcRow.hidden=false;
      if(zoneRow)zoneRow.hidden=true;
      if(zoneInput)zoneInput.readOnly=true;
      if(status)status.textContent='';
      const lat=Number(get(prefix+'Lat')?.value);
      const lon=Number(get(prefix+'Lon')?.value);
      if(!Number.isFinite(lon)||lon< -180||lon>180)return null;
      if(year>2399&&(!Number.isFinite(lat)||lat< -90||lat>90))return null;
      let resolvedZone=zone;
      try{
        if(year>2399&&!resolvedZone){
          resolvedZone=await approximateTimezoneAt(lat,lon);
          if(run!==refreshRevision)return null;
          if(zoneInput)zoneInput.value=resolvedZone;
        }
        const minutes=automaticOffsetMinutesAt(resolvedZone,date,time,lon);
        if(run!==refreshRevision)return null;
        const hours=String(Number((minutes/60).toFixed(8)));
        for(const target of fields){
          target.value=hours;
          target.dataset.offsetVerified='1';
          target.dataset.offsetManual='0';
        }
        const utc=get(prefix+'BirthUtcDateTime');
        if(utc)utc.value=utcDateTimeText(date,time,minutes);
        statusKind='missing';statusError='';
        return minutes/60;
      }catch(_){
        if(run===refreshRevision){
          const utc=get(prefix+'BirthUtcDateTime');
          if(utc)utc.value='';
        }
        return null;
      }
    }
    if(utcRow)utcRow.hidden=true;
    if(!Number.isInteger(year)||year<1800||year>2399){
      statusKind='missing';statusError='';renderStatus();
      return null;
    }
    if(!zone){
      statusKind='missing';statusError='';renderStatus();
      return null;
    }
    try{
      const hours=calculatedOffsetHours(zone,date,time);
      if(hours===null)return null;
      for(const target of fields){
        target.value=String(hours);
        target.dataset.offsetVerified='1';
        target.dataset.offsetManual='0';
      }
      statusKind='ready';statusError='';renderStatus();
      return hours;
    }catch(error){
      statusKind='error';statusError=String(error.message||error);renderStatus();
      return null;
    }
  }
  for(const prefix of ['english','tamil']){
    for(const suffix of ['Dob','Tob','BirthTimezone','BirthPlace','Lat','Lon']){
      const node=get(prefix+suffix);
      node?.addEventListener('input',()=>refresh(prefix));
      node?.addEventListener('change',()=>refresh(prefix));
    }
    const syncAndRefresh=()=>{
      window.__smvSyncBirthFields?.(prefix);
      refresh(prefix);
    };
    for(const suffix of ['DobDisplay','TobClock','TobMeridiem']){
      const node=get(prefix+suffix);
      node?.addEventListener('input',syncAndRefresh);
      node?.addEventListener('change',syncAndRefresh);
    }
    const clear=get(prefix==='english'?'clearEnglishHoroscope':'clearTamilHoroscope');
    clear?.addEventListener('click',()=>refresh(prefix));
  }
  function markManualOffset(source){
    if(source?.id==='tamilBirthUtcOffsetDisplay')activePrefix='tamil';
    else if(source?.id==='birthUtcOffset')activePrefix='english';
    const raw=String(source?.value||'').trim();
    if(!raw){
      for(const target of fields){
        target.dataset.offsetManual='0';
        target.dataset.offsetVerified='0';
      }
      refresh(activePrefix);
      return;
    }
    const hours=Number(raw);
    if(!Number.isFinite(hours)||hours< -14||hours>14){
      statusKind='error';statusError='Enter a UTC offset from −14 to +14 hours.';
      renderStatus();return;
    }
    for(const target of fields){
      target.value=String(hours);
      target.dataset.offsetManual='1';
      target.dataset.offsetVerified='1';
    }
    const year=Number(String(get(activePrefix+'Dob')?.value||'').slice(0,4));
    if(year<1800||year>2399){
      const date=String(get(activePrefix+'Dob')?.value||'').trim();
      const time=String(get(activePrefix+'Tob')?.value||'').trim();
      const utc=get(activePrefix+'BirthUtcDateTime');
      if(utc)utc.value=utcDateTimeText(date,time,hours*60);
    }
    const activeYear=Number(String(get(activePrefix+'Dob')?.value||'').slice(0,4));
    if(activeYear<1800||activeYear>2399){
      statusKind='missing';statusError='';
      if(status)status.textContent='';
    }else{
      statusKind='manual';statusError='';renderStatus();
    }
  }
  for(const target of fields){
    target.addEventListener('input',()=>markManualOffset(target));
    target.addEventListener('change',()=>markManualOffset(target));
  }
  if(typeof window!=='undefined'){
    window.__smvUpdateBirthOffset=refresh;
    // Language selection changes text only; never recalculate or alter the saved offset.
    window.addEventListener?.('smv-language',renderStatus);
  }
  refresh('english');
  return {refresh};
}

if(typeof document!=='undefined'){
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',()=>bindBirthOffsetUI(document),{once:true});
  }else{
    bindBirthOffsetUI(document);
  }
}
