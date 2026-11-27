/* SMV ASTRO — live historical UTC-offset display for Horoscope input forms.
 * A verified IANA timezone is resolved from the chosen place; the browser's
 * IANA rules calculate the offset for the actual birth date and local time.
 * No current-day DST value or fixed India offset is used as a fallback.
 */
import {offsetMinutesAt} from './offline/places/timezone.mjs';
import {normalizeBirthDate,normalizeBirthTime,formatBirthDateEntry,formatBirthTimeEntry} from './birth-input-format.mjs?v=20261127-birth-text-v2';

export function calculatedOffsetHours(zone,date,time){
  const normalizedDate=normalizeBirthDate(date),normalizedTime=normalizeBirthTime(time);
  if(!String(zone||'').trim()||!normalizedDate||!normalizedTime)return null;
  return offsetMinutesAt(String(zone).trim(),normalizedDate,normalizedTime)/60;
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
      status.textContent=local(
        'Select a birth place, date and time to calculate the historical UTC offset.',
        'பிறந்த இடம், தேதி, நேரம் தேர்வு செய்தவுடன் அன்றைய UTC நேர வேறுபாடு கணக்கிடப்படும்.'
      );
    }
  }
  function refresh(prefix=activePrefix){
    if(prefix!=='english'&&prefix!=='tamil')return null;
    activePrefix=prefix;
    const date=normalizeBirthDate(get(prefix+'Dob')?.value||'');
    const time=normalizeBirthTime(get(prefix+'Tob')?.value||'');
    const zone=String(get(prefix+'BirthTimezone')?.value||'').trim();
    for(const target of fields){
      target.value='';
      target.dataset.offsetVerified='0';
      target.dataset.offsetManual='0';
    }
    if(!date||!time){
      statusKind='missing';statusError='';renderStatus();
      return null;
    }
    const year=Number(date.slice(0,4));
    if(!Number.isInteger(year)||year<1800||year>2399){
      statusKind='manual-required';statusError='';renderStatus();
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
    const dateInput=get(prefix+'Dob'),timeInput=get(prefix+'Tob');
    dateInput?.addEventListener('input',()=>{
      const formatted=formatBirthDateEntry(dateInput.value);
      if(formatted!==dateInput.value)dateInput.value=formatted;
    });
    timeInput?.addEventListener('input',()=>{
      const formatted=formatBirthTimeEntry(timeInput.value);
      if(formatted!==timeInput.value)timeInput.value=formatted;
    });
    for(const suffix of ['Dob','Tob','BirthTimezone','BirthPlace']){
      const node=get(prefix+suffix);
      node?.addEventListener('input',()=>refresh(prefix));
      node?.addEventListener('change',()=>refresh(prefix));
    }
    const clear=get(prefix==='english'?'clearEnglishHoroscope':'clearTamilHoroscope');
    clear?.addEventListener('click',()=>refresh(prefix));
  }
  function markManualOffset(source){
    const raw=String(source?.value||'').trim();
    if(!raw)return;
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
    statusKind='manual';statusError='';renderStatus();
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
