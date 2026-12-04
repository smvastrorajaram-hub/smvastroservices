(()=> {
  'use strict';
  const $=id=>document.getElementById(id);
  const form=$('smvBirthHomeForm');
  if(!form)return;
  const place=$('smvBirthHomePlace'),suggestions=$('smvBirthHomeSuggestions'),status=$('smvBirthHomeStatus');
  const setStatus=(message,bad=false)=>{status.textContent=message;status.dataset.error=bad?'1':'0';};
  const clearClockInfo=()=>{
    $('smvBirthHomeUtcLocation').value='';
    $('smvBirthHomeUtcOffset').value='';
    $('smvBirthHomeDst').value='';
  };
  const offsetLabel=minutes=>{
    const totalSeconds=Math.round(Math.abs(minutes)*60),sign=minutes<0?'-':'+';
    const hh=String(Math.floor(totalSeconds/3600)).padStart(2,'0');
    const mm=String(Math.floor(totalSeconds%3600/60)).padStart(2,'0');
    const ss=totalSeconds%60;
    return 'UTC '+sign+hh+':'+mm+(ss?':'+String(ss).padStart(2,'0'):'');
  };
  let clockInfoTask=Promise.resolve();
  const refreshClockInfo=()=>{
    const zone=String($('smvBirthHomeTimezone').value||'').trim();
    const date=$('smvBirthHomeDate').value.trim(),clock=$('smvBirthHomeTime').value.trim();
    const ap=$('smvBirthHomeMeridiem').value;
    const dm=date.match(/^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{3,4})$/);
    const tm=clock.match(/^(\\d{1,2}):([0-5]\\d):([0-5]\\d)$/);
    if(!zone){clearClockInfo();return clockInfoTask=Promise.resolve();}
    $('smvBirthHomeUtcLocation').value=zone;
    if(!dm||!tm||Number(tm[1])<1||Number(tm[1])>12){$('smvBirthHomeUtcOffset').value='';$('smvBirthHomeDst').value='';return clockInfoTask=Promise.resolve();}
    const year=Number(dm[3]),month=Number(dm[2]),day=Number(dm[1]);
    let hour=Number(tm[1]);hour=ap==='AM'?(hour===12?0:hour):(hour===12?12:hour+12);
    const isoDate=String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
    const isoTime=String(hour).padStart(2,'0')+':'+tm[2]+':'+tm[3];
    return clockInfoTask=(async()=>{
      try{
        const mod=await import('./horoscope/offline/places/timezone.mjs');
        const [actual,standard]=await Promise.all([
          Promise.resolve(mod.offsetMinutesAt(zone,isoDate,isoTime)),
          Promise.resolve(mod.standardOffsetMinutesAt(zone,year))
        ]);
        $('smvBirthHomeUtcOffset').value=offsetLabel(actual);
        const dst=actual-standard;
        $('smvBirthHomeDst').value=dst===0?'00:00':(dst<0?'-':'+')+
          String(Math.floor(Math.abs(dst)/60)).padStart(2,'0')+':'+
          String(Math.round(Math.abs(dst)%60)).padStart(2,'0');
      }catch(error){
        $('smvBirthHomeUtcOffset').value='Unable to resolve';
        $('smvBirthHomeDst').value='Verify birth time';
      }
    })();
  };
  const format=(field,groups,separator)=>{
    field.addEventListener('input',()=>{
      const before=field.value,caret=field.selectionStart??before.length;
      const count=before.slice(0,caret).replace(/\D/g,'').length;
      const digits=before.replace(/\D/g,'').slice(0,groups.reduce((a,b)=>a+b,0));
      let out='',offset=0;
      groups.forEach(n=>{const part=digits.slice(offset,offset+n);if(part)out+=(out?separator:'')+part;offset+=n;});
      if(out===before)return;field.value=out;
      let seen=0,next=0;while(next<out.length&&seen<count){if(/\d/.test(out[next]))seen++;next++;}
      try{field.setSelectionRange(next,next);}catch(_){}
    });
  };
  format($('smvBirthHomeDate'),[2,2,4],'/');
  format($('smvBirthHomeTime'),[2,2,2],':');
  ['smvBirthHomeDate','smvBirthHomeTime','smvBirthHomeMeridiem'].forEach(id=>$(id).addEventListener('input',refreshClockInfo));
  $('smvBirthHomeMeridiem').addEventListener('change',refreshClockInfo);
  let timer=0,controller=null,last='',selectionId=0,locationTask=Promise.resolve();
  const clear=()=>{suggestions.replaceChildren();suggestions.hidden=true;};
  const choose=async item=>{
    const currentSelection=++selectionId;
    place.value=item.place||item.name||'';
    place.dataset.selected='1';place.dataset.lat=String(item.latitude??item.lat);place.dataset.lon=String(item.longitude??item.lon);
    place.dataset.timezone=String(item.timezone||'');place.dataset.timezoneSource=String(item.timezoneSource||'');
    $('smvBirthHomeLat').value=Number(place.dataset.lat).toFixed(6);
    $('smvBirthHomeLon').value=Number(place.dataset.lon).toFixed(6);
    clear();setStatus('பிறந்த இடத்தின் நேர மண்டலம் சரிபார்க்கப்படுகிறது…');
    try{
      let resolved=await window.__smvResolvePlaceTimezone?.({latitude:Number(place.dataset.lat),longitude:Number(place.dataset.lon),timezone:place.dataset.timezone,timezoneSource:place.dataset.timezoneSource});
      if(currentSelection!==selectionId)return;
      let zone=String(resolved?.timezone||'');
      if(!zone){
        const mod=await import('./horoscope/offline/places/timezone.mjs');
        zone=await mod.approximateTimezoneAt(Number(place.dataset.lat),Number(place.dataset.lon));
      }
      if(currentSelection!==selectionId)return;
      place.dataset.timezone=zone;
      $('smvBirthHomeTimezone').value=zone;
      await refreshClockInfo();
      setStatus('இடம் தேர்வு செய்யப்பட்டது · '+zone);
    }catch(error){
      try{
        const mod=await import('./horoscope/offline/places/timezone.mjs');
        const zone=await mod.approximateTimezoneAt(Number(place.dataset.lat),Number(place.dataset.lon));
        if(currentSelection!==selectionId)return;
        place.dataset.timezone=zone;$('smvBirthHomeTimezone').value=zone;await refreshClockInfo();setStatus('இடம் தேர்வு செய்யப்பட்டது · '+zone);
      }catch(_){setStatus('நேர மண்டலத்தைத் தீர்மானிக்க முடியவில்லை. இடத்தை மீண்டும் தேர்வு செய்யவும்.',true);}
    }
  };
  const render=items=>{
    clear();
    if(!items.length){setStatus('பொருத்தமான இடம் கிடைக்கவில்லை. மேலும் சில எழுத்துகளை உள்ளிடவும்.',true);return;}
    for(const item of items){
      const button=document.createElement('button');button.type='button';button.className='smv-birth-place-option';
      button.textContent=item.place||item.name||'';
      button.addEventListener('click',()=>{locationTask=choose(item);});suggestions.append(button);
    }
    suggestions.hidden=false;setStatus('பட்டியலிலிருந்து சரியான பிறந்த இடத்தைத் தேர்வு செய்யவும்.');
  };
  place.addEventListener('input',()=>{
    selectionId++;place.dataset.selected='0';place.dataset.timezone='';place.dataset.timezoneSource='';
    $('smvBirthHomeLat').value='';$('smvBirthHomeLon').value='';$('smvBirthHomeTimezone').value='';clearClockInfo();
    const q=place.value.trim();last=q;clear();clearTimeout(timer);controller?.abort();
    if(q.length<2)return;
    timer=setTimeout(async()=>{
      controller=new AbortController();const active=controller;
      try{
        if(typeof window.__smvSearchPlacesOnlineOffline!=='function')throw new Error('Location search is not ready');
        const rows=await window.__smvSearchPlacesOnlineOffline(q,70,active.signal,items=>{if(!active.signal.aborted&&place.value.trim()===q)render(items);});
        if(!active.signal.aborted&&last===q)render(rows);
      }catch(error){if(error?.name!=='AbortError')setStatus('இடத் தேடல் கிடைக்கவில்லை. பின்னர் முயற்சிக்கவும்.',true);}
    },80);
  });
  document.addEventListener('click',event=>{if(!form.contains(event.target))clear();});
  form.addEventListener('submit',async event=>{
    event.preventDefault();setStatus('கணக்கீட்டிற்குத் தயாராகிறது…');
    await locationTask;
    await refreshClockInfo();
    const date=$('smvBirthHomeDate').value.trim(),time=$('smvBirthHomeTime').value.trim();
    const meridiem=$('smvBirthHomeMeridiem').value,gender=form.querySelector('input[name="smvBirthHomeGender"]:checked')?.value||'';
    const m=date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{3,4})$/);
    if(!m){setStatus('பிறந்த தேதியை DD/MM/YYYY வடிவில் உள்ளிடவும்.',true);return;}
    const day=Number(m[1]),month=Number(m[2]),year=Number(m[3]);
    if(year<600||year>2999){setStatus('ஆதரிக்கப்படும் பிறந்த ஆண்டுகள் 600–2999.',true);return;}
    const check=new Date(0);check.setUTCHours(0,0,0,0);check.setUTCFullYear(year,month-1,day);
    if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day){setStatus('சரியான பிறந்த தேதியை உள்ளிடவும்.',true);return;}
    const tm=time.match(/^(\d{1,2}):([0-5]\d):([0-5]\d)$/);
    if(!tm||Number(tm[1])<1||Number(tm[1])>12){setStatus('பிறந்த நேரத்தை hh:mm:ss வடிவில் உள்ளிடவும்.',true);return;}
    if(!gender){setStatus('பாலினத்தைத் தேர்வு செய்யவும்.',true);return;}
    const lat=Number($('smvBirthHomeLat').value),lon=Number($('smvBirthHomeLon').value),zone=String($('smvBirthHomeTimezone').value||'').trim();
    if(place.dataset.selected!=='1'||!place.value.trim()||!Number.isFinite(lat)||!Number.isFinite(lon)||!zone){setStatus('பிறந்த இடத்தைப் பட்டியலிலிருந்து தேர்வு செய்யவும்.',true);return;}
    const payload={
      name:$('smvBirthHomeName').value.trim(),gender,
      date:date,time,meridiem,place:place.value.trim(),lat,lon,timezone:zone,
      language:document.documentElement.lang==='ta'?'ta':'en'
    };
    try{
      const bytes=new TextEncoder().encode(JSON.stringify(payload));
      let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
      const encoded=btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      const destination=(location.hostname==='smvastroservices.pages.dev'||location.hostname.endsWith('.smvastroservices.pages.dev'))
        ?new URL('/horoscope/?view=birth-results#birth='+encoded,location.origin).href
        :'https://horoscope.smvastroservices.in/?view=birth-results#birth='+encoded;
      setStatus('SMV HOROSCOPE Results திறக்கப்படுகிறது…');
      location.href=destination;
    }catch(error){setStatus('பிறந்த விவரங்களைத் திறக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',true);}
  });
})();