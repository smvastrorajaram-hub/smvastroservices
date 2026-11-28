
(function(){
  const $=id=>document.getElementById(id);

  function describeHoroscopeError(value){
    const seen=new WeakSet();
    const stringify=input=>{
      try{return JSON.stringify(input,(key,item)=>{
        if(typeof item==='bigint')return String(item)+'n';
        if(item instanceof Error){const extra={};for(const key of Object.keys(item))extra[key]=item[key];return{...extra,name:item.name,message:item.message,stack:item.stack,cause:item.cause};}
        if(item&&typeof item==='object'){if(seen.has(item))return '[Circular]';seen.add(item);}
        return item;
      },2);}catch(_){try{return String(input);}catch(__){return '[Unserializable error object]';}}
    };
    if(value instanceof Error)return{name:String(value.name||'Error'),message:String(value.message||'Unknown error'),stack:String(value.stack||''),details:stringify(value)||'[Error details unavailable]'};
    if(value&&typeof value==='object'){
      const candidates=[value.message,value.error_description,value.description,value.reason,value.statusText];
      const message=candidates.find(item=>typeof item==='string'&&item.trim())||'';
      return{name:typeof value.name==='string'&&value.name?value.name:'Error',message:message||'Calculation returned an error object; inspect the structured details below.',stack:typeof value.stack==='string'?value.stack:'',details:stringify(value)||'[Error object could not be serialized]'};
    }
    return{name:'Error',message:String(value??'Unknown error'),stack:'',details:''};
  }

  function setupLocation(prefix){
    const place=$(prefix+'BirthPlace'),lat=$(prefix+'Lat'),lon=$(prefix+'Lon');
    if(!place||!lat||!lon||place.dataset.smvLocationBound==='1')return;
    place.dataset.smvLocationBound='1';
    const parent=place.parentElement; parent.classList.add('smv-location-wrap');
    const list=document.createElement('div'); list.className='smv-location-suggestions'; list.setAttribute('role','listbox'); parent.appendChild(list);
    const status=document.createElement('div'); status.className='smv-location-status'; parent.appendChild(status);
    let timer=null,controller=null,lastQuery='';
    function clear(){list.innerHTML='';list.classList.remove('show');}
    function statusText(t,c){status.textContent=t||'';status.className='smv-location-status'+(c?' '+c:'');}
    async function choose(x){
      const selected=x.place||'',tzInput=$(prefix+'BirthTimezone');
      place.value=selected;lat.value=Number(x.latitude).toFixed(6);lon.value=Number(x.longitude).toFixed(6);
      place.dataset.locationSelected='1';place.dataset.latitude=String(x.latitude);place.dataset.longitude=String(x.longitude);
      place.dataset.name=String(x.name||'');place.dataset.admin2=String(x.admin2||'');place.dataset.admin1=String(x.admin1||'');place.dataset.country=String(x.country||'');
      place.dataset.timezone='';place.dataset.timezoneSource='unverified';if(tzInput)tzInput.value='';
      const birthYear=Number(String($(prefix+'Dob')?.value||'').slice(0,4));
      if(Number.isInteger(birthYear)&&(birthYear<1800||birthYear>2399)){
        window.__smvUpdateBirthOffset?.(prefix);
        clear();statusText('');
        return;
      }
      window.__smvUpdateBirthOffset?.(prefix);
      clear();statusText(text('Verifying timezone with GeoNames…','GeoNames மூலம் நேர மண்டலம் சரிபார்க்கப்படுகிறது…'));
      try{
        const resolved=await window.__smvResolvePlaceTimezone(x);
        if(place.value!==selected||place.dataset.locationSelected!=='1')return;
        if(tzInput)tzInput.value=resolved.timezone;
        place.dataset.timezone=resolved.timezone;
        place.dataset.timezoneSource=resolved.timezoneSource||'verified';
        window.__smvUpdateBirthOffset?.(prefix);
        statusText('');
      }catch(e){
        if(place.value!==selected)return;
        statusText(text('GeoNames timezone unavailable. Enter the correct IANA timezone manually before calculation.','GeoNames நேர மண்டலம் கிடைக்கவில்லை. கணக்கிடும் முன் சரியான IANA நேர மண்டலத்தை உள்ளிடவும்.'),'err');
      }
    }
    function render(items){clear();if(!items.length){statusText(text('No matching location found. Please type a little more.','பொருத்தமான இடம் கிடைக்கவில்லை. மேலும் சில எழுத்துகளை உள்ளிடவும்.'),'err');return;}items.forEach(x=>{const b=document.createElement('button');b.type='button';b.className='smv-location-suggestion';b.setAttribute('role','option');b.textContent=x.place;b.addEventListener('click',()=>choose(x));list.appendChild(b);});list.classList.add('show');statusText(text('Select your exact place from the list.','பட்டியலிலிருந்து சரியான இடத்தைத் தேர்ந்தெடுக்கவும்.'),'');}
    async function search(q){if(q.length<2){controller?.abort();controller=null;clear();statusText('','');return;}if(q===lastQuery)return;lastQuery=q;controller?.abort();controller=new AbortController();const active=controller;statusText(text('Searching location…','இடம் தேடப்படுகிறது…'),'');try{if(typeof window.__smvSearchPlacesOnlineOffline!=='function')throw new Error('Location search module is not ready.');const update=rows=>{if(!active.signal.aborted&&place.value.trim()===q)render(rows);};const rows=await window.__smvSearchPlacesOnlineOffline(q,70,active.signal,update);update(rows);}catch(e){if(e?.name==='AbortError')return;if(!active.signal.aborted){clear();statusText(text('Location search is unavailable. Enter coordinates manually.','இடத் தேடல் கிடைக்கவில்லை. அட்சரேகை, தீர்க்கரேகையை உள்ளிடவும்.'),'err');}}}
    place.addEventListener('input',()=>{place.dataset.locationSelected='0';place.dataset.timezone='';place.dataset.timezoneSource='';place.dataset.name='';place.dataset.admin2='';place.dataset.admin1='';place.dataset.country='';if($(prefix+'BirthTimezone'))$(prefix+'BirthTimezone').value='';lat.value='';lon.value='';lastQuery='';clearTimeout(timer);timer=setTimeout(()=>search(place.value.trim()),65);});
    place.addEventListener('focus',()=>{if(place.value.trim().length>=2&&list.children.length)list.classList.add('show');});
    document.addEventListener('click',e=>{if(!parent.contains(e.target))clear();});
  }
  setupLocation('english');
  setupLocation('tamil');
  const text=(en,ta)=>document.documentElement.lang==='ta'?ta:en;
  const parseBirthDate=value=>{
    const m=String(value||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{3,4})$/);
    if(!m)return '';
    const day=Number(m[1]),month=Number(m[2]),year=Number(m[3]);
    if(year<600||year>2999||month<1||month>12||day<1)return '';
    const check=new Date(0);check.setUTCHours(0,0,0,0);check.setUTCFullYear(year,month-1,day);
    if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return '';
    return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
  };
  const parseBirthTime=(value,meridiem)=>{
    const m=String(value||'').trim().match(/^(\d{1,2}):([0-5]\d):([0-5]\d)$/);
    if(!m)return '';
    let hour=Number(m[1]);if(hour<1||hour>12)return '';
    const ap=String(meridiem||'').toUpperCase();if(ap!=='AM'&&ap!=='PM')return '';
    if(ap==='AM')hour=hour===12?0:hour;else hour=hour===12?12:hour+12;
    return String(hour).padStart(2,'0')+':'+m[2]+':'+m[3];
  };
  function syncBirthFields(prefix){
    const dd=$(prefix+'DobDisplay'),clock=$(prefix+'TobClock'),ampm=$(prefix+'TobMeridiem');
    const dateField=$(prefix+'Dob'),timeField=$(prefix+'Tob');
    if(!dd||!clock||!ampm||!dateField||!timeField)return false;
    dateField.value=parseBirthDate(dd.value);timeField.value=parseBirthTime(clock.value,ampm.value);
    dd.setAttribute('aria-invalid',dd.value.trim()&&!dateField.value?'true':'false');
    clock.setAttribute('aria-invalid',clock.value.trim()&&!timeField.value?'true':'false');
    return !!(dateField.value&&timeField.value);
  }
  function formatDigitGroups(value,groups,separator){
    const digits=String(value||'').replace(/\D/g,'').slice(0,groups.reduce((a,b)=>a+b,0));
    let out='',offset=0;
    groups.forEach((size,index)=>{
      const part=digits.slice(offset,offset+size);
      if(part)out+=(out?separator:'')+part;
      offset+=size;
    });
    return out;
  }
  function formatMaskedInput(field,groups,separator){
    if(!field||field.dataset.smvAutoSeparator==='1')return;
    field.dataset.smvAutoSeparator='1';
    field.addEventListener('input',()=>{
      const before=field.value;
      const caret=field.selectionStart??before.length;
      const digitsBefore=before.slice(0,caret).replace(/\D/g,'').length;
      const after=formatDigitGroups(before,groups,separator);
      if(after===before)return;
      field.value=after;
      let seen=0,next=0;
      while(next<after.length&&seen<digitsBefore){if(/\d/.test(after[next]))seen++;next++;}
      if(digitsBefore===0)next=0;
      try{field.setSelectionRange(next,next);}catch(_){}
    });
  }
  ['english','tamil'].forEach(prefix=>{
    const dateInput=$(prefix+'DobDisplay'),timeInput=$(prefix+'TobClock');
    formatMaskedInput(dateInput,[2,2,4],'/');
    formatMaskedInput(timeInput,[2,2,2],':');
    [dateInput,timeInput,$(prefix+'TobMeridiem')].forEach(el=>{
      if(el){el.addEventListener('input',()=>syncBirthFields(prefix));el.addEventListener('change',()=>syncBirthFields(prefix));}
    });
  });
  window.__smvSyncBirthFields=syncBirthFields;
  document.addEventListener('click',event=>{const b=event.target?.closest?.('#generateEnglishHoroscope,#generateTamilHoroscope');if(b)syncBirthFields(b.id==='generateTamilHoroscope'?'tamil':'english');},true);
  let busy=false;
  window.__smvHoroscopeIsBusy=()=>busy||window.__smvSnapshotBusy;

  const normalizePaymentBirthTime=value=>{
    const s=String(value||'').trim();
    if(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.test(s))return s;
    if(/^([01]\d|2[0-3]):([0-5]\d)$/.test(s))return s+':00';
    return '';
  };

  function manualBirthUtcOffsetMinutes(prefix){
    const ids=prefix==='tamil'
      ?['tamilBirthUtcOffsetDisplay','birthUtcOffset']
      :['birthUtcOffset','tamilBirthUtcOffsetDisplay'];
    for(const id of ids){
      const field=$(id);
      if(field?.dataset?.offsetManual!=='1')continue;
      const raw=String(field.value||'').trim();
      if(!raw)continue;
      const hours=Number(raw);
      if(!Number.isFinite(hours)||hours< -14||hours>14)
        throw new RangeError('Manual UTC offset must be between −14 and +14 hours.');
      return hours*60;
    }
    return null;
  }
  function setBirthUtcOffsetFields(minutes,{manual=false,prefix='english',date,time}={}){
    const hours=String(Number(minutes)/60);
    for(const id of ['birthUtcOffset','tamilBirthUtcOffsetDisplay']){
      const field=$(id);if(!field)continue;
      field.value=hours;
      field.dataset.offsetVerified='1';
      field.dataset.offsetManual=manual?'1':'0';
    }
    const birthDate=String(date||$(prefix+'Dob')?.value||'');
    const year=Number(birthDate.slice(0,4));
    if(Number.isInteger(year)&&(year<1800||year>2399)){
      const row=$(prefix+'BirthUtcDateTimeRow');
      const target=$(prefix+'BirthUtcDateTime');
      if(row)row.hidden=false;
      const rawTime=String(time||$(prefix+'Tob')?.value||'');
      const d=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(birthDate);
      const t=/^([0-9]{2}):([0-5][0-9]):([0-5][0-9])$/.exec(rawTime);
      if(target&&d&&t&&Number.isFinite(Number(minutes))){
        const instant=new Date(Date.UTC(Number(d[1]),Number(d[2])-1,Number(d[3]),Number(t[1]),Number(t[2]),Number(t[3]))-Number(minutes)*60000);
        const pad=value=>String(value).padStart(2,'0');
        target.value=pad(instant.getUTCDate())+'/'+pad(instant.getUTCMonth()+1)+'/'+String(instant.getUTCFullYear()).padStart(4,'0')+' '+pad(instant.getUTCHours())+':'+pad(instant.getUTCMinutes())+':'+pad(instant.getUTCSeconds())+' UTC';
      }
    }
  }
  async function resolveBirthUtcOffsetMinutes(zone,date,time,prefix,latitude,longitude){
    const rawDate=String(date||'');
    const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDate);
    const year=match?Number(match[1]):NaN;
    const month=match?Number(match[2]):NaN;
    const day=match?Number(match[3]):NaN;
    const civil=new Date(Date.UTC(year,month-1,day));
    if(!match||!Number.isInteger(year)||year<600||year>2999||
       civil.getUTCFullYear()!==year||civil.getUTCMonth()!==month-1||civil.getUTCDate()!==day)
      throw new RangeError('Enter a valid birth date in the supported 600–2999 range.');
    if(!/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(String(time||'')))
      throw new RangeError('Enter a valid birth time in HH:mm:ss format.');
    const manual=manualBirthUtcOffsetMinutes(prefix);
    if(year<1800||year>2399){
      const {automaticOffsetMinutesAt,approximateTimezoneAt}=await import('./offline/places/timezone.mjs');
      let resolvedZone=String(zone||'').trim();
      if(year>2399&&!resolvedZone){
        resolvedZone=await approximateTimezoneAt(latitude,longitude);
      }
      const minutes=manual!==null
        ? manual
        : automaticOffsetMinutesAt(resolvedZone,rawDate,time,Number(longitude));
      if(!Number.isFinite(minutes))throw new RangeError('The birth UTC offset could not be calculated.');
      return {minutes,manual:manual!==null,timezone:resolvedZone};
    }
    // 1800–2399: preserve the existing IANA/DST calculation without changing its rules.
    if(manual!==null)return {minutes:manual,manual:true};
    const {offsetMinutesAt}=await import('./offline/places/timezone.mjs');
    const minutes=offsetMinutesAt(zone,rawDate,time);
    if(!Number.isFinite(minutes))throw new RangeError('The birth timezone could not be verified.');
    return {minutes,manual:false};
  }
  // Shared with the Tamil Generate flow so both language paths resolve exactly
  // the same manual/automatic offset and never fall back to a fixed country offset.
  window.__smvResolveBirthUtcOffsetMinutes=resolveBirthUtcOffsetMinutes;
  window.__smvSetBirthUtcOffsetFields=setBirthUtcOffsetFields;

  // Payment report keys are built from the exact same birth fields and historical
  // IANA offset as the normal Generate flow. This prevents a second birth-details
  // prompt when the Customer opens either existing or quick payment box.
  window.__smvPrepareHoroscopePaymentContext=async(language='en')=>{
    const tamil=String(language)==='ta',prefix=tamil?'tamil':'english';
    syncBirthFields(prefix);
    const date=$(prefix==='tamil'?'tamilDob':'englishDob')?.value||'';
    const rawTime=$(prefix==='tamil'?'tamilTob':'englishTob')?.value||'';
    const time=normalizePaymentBirthTime(rawTime);
    const placeEl=$(prefix==='tamil'?'tamilBirthPlace':'englishBirthPlace');
    const place=String(placeEl?.value||'').trim();
    const lat=String($(prefix==='tamil'?'tamilLat':'englishLat')?.value||'').trim();
    const lon=String($(prefix==='tamil'?'tamilLon':'englishLon')?.value||'').trim();
    const fail=message=>{throw new Error(message);};
    const year=Number(date.slice(0,4));
    if(!date||!Number.isInteger(year)||year<600||year>2999)fail(text('Enter a supported birth date (600–2999).','ஆதரிக்கப்படும் பிறந்த தேதியை உள்ளிடவும் (600–2999).'));
    if(!time)fail(text('Enter time as hh:mm:ss and choose AM or PM.','நேரத்தை hh:mm:ss வடிவில் உள்ளிட்டு AM அல்லது PM தேர்வு செய்யவும்.'));
    if(place.length<2)fail(text('Enter your Place of Birth.','பிறந்த இடத்தை உள்ளிடவும்.'));
    if(lat===''||lon===''||!Number.isFinite(Number(lat))||!Number.isFinite(Number(lon))||Math.abs(Number(lat))>90||Math.abs(Number(lon))>180)fail(text('Enter a valid Place of Birth, Latitude and Longitude.','சரியான பிறந்த இடம், அட்சரேகை, தீர்க்கரேகையை உள்ளிடவும்.'));
    const gender=String(document.querySelector('input[name="'+prefix+'BirthGender"]:checked')?.value||'').trim();
    if(!['male','female'].includes(gender))fail(text('Select Gender.','பாலினத்தைத் தேர்வு செய்யவும்.'));
    const zoneInput=$(prefix==='tamil'?'tamilBirthTimezone':'englishBirthTimezone');
    let zone=String(zoneInput?.value||placeEl?.dataset?.timezone||'').trim();
    const manualOffsetProvided=manualBirthUtcOffsetMinutes(prefix)!==null;
    if(!manualOffsetProvided&&year>=1800&&year<=2399&&placeEl?.dataset?.timezoneSource==='unverified'&&!zone)fail(text('Verify or enter the correct IANA birth timezone before payment.','கட்டணத்திற்கு முன் சரியான IANA பிறப்பு நேர மண்டலத்தை உறுதிப்படுத்தவும்.'));
    if(!zone&&year>=1800&&year<=2399&&!manualOffsetProvided){
      const {approximateTimezoneAt}=await import('./offline/places/timezone.mjs');
      zone=await approximateTimezoneAt(lat,lon);
      if(zoneInput)zoneInput.value=zone;
    }
    const offsetResult=await resolveBirthUtcOffsetMinutes(zone,date,time,prefix,lat,lon);
    const historicalOffset=offsetResult.minutes;
    zone=offsetResult.timezone||zone;
    if(zoneInput&&zone)zoneInput.value=zone;
    setBirthUtcOffsetFields(historicalOffset,{manual:offsetResult.manual,prefix,date,time});
    const currentWork=tamil?String($('tamilCurrentWork')?.value||'').trim():'';
    const maritalStatus=tamil?String($('tamilMaritalStatus')?.value||'').trim():'';
    const currentResidence=tamil?String($('tamilCurrentResidence')?.value||'').trim():'';
    const context={date,time,lat,lon,birthPlace:place,currentWork,maritalStatus,currentResidence,utcOffsetMinutes:historicalOffset,language:tamil?'ta':'en',gender,name:String($(prefix+'AstroName')?.value||'').trim(),village:String($(prefix+'BirthVillage')?.value||'').trim(),motherName:String($(prefix+'MotherName')?.value||'').trim(),fatherName:String($(prefix+'FatherName')?.value||'').trim(),placeName:String(placeEl?.dataset?.name||''),district:String(placeEl?.dataset?.admin2||''),state:String(placeEl?.dataset?.admin1||''),country:String(placeEl?.dataset?.country||''),timezone:zone};
    if(typeof window.__smvSetReportContext!=='function')fail(text('Horoscope payment context is not ready. Please reload the page.','ஜாதக கட்டண விவரங்கள் தயாராகவில்லை. பக்கத்தை மீண்டும் திறக்கவும்.'));
    window.__smvSetReportContext('advanced_analysis',context);
    return context;
  };

  window.__smvGenerateHoroscopeFromCurrentFields=(language='en',options={})=>{
    if(window.__smvHoroscopeIsBusy?.()||window.__smvHoroscopeGenerating)throw new Error(text('A Horoscope calculation is already running.','ஜாதகக் கணக்கீடு தற்போது நடைபெறுகிறது.'));
    const button=$(String(language)==='ta'?'generateTamilHoroscope':'generateEnglishHoroscope');
    if(!button)throw new Error(text('Horoscope calculation button is unavailable.','ஜாதகம் கணிக்கும் பொத்தான் கிடைக்கவில்லை.'));
    if(options?.fullReport===true)button.dataset.smvFullReportLaunch='1';
    else delete button.dataset.smvFullReportLaunch;
    if(String(language)==='ta'){try{localStorage.setItem('smvLanguage','ta');}catch(_){}}
    button.click();
    return true;
  };

  $('generateEnglishHoroscope')?.addEventListener('click',async()=>{
    if(busy||window.__smvHoroscopeGenerating)return;
    const generateButton=$('generateEnglishHoroscope');
    const fullReportLaunch=generateButton?.dataset.smvFullReportLaunch==='1';
    if(generateButton)delete generateButton.dataset.smvFullReportLaunch;
    const lang=document.documentElement.lang==='ta'?'ta':'en';
    // V90: lock the language at Generate click. The generated report language remains immutable for this calculation.
    const generationLanguage=lang;
    let phase='startup';
    const date=$('englishDob')?.value||'',time=$('englishTob')?.value||'',place=$('englishBirthPlace')?.value.trim()||'',lat=$('englishLat')?.value||'',lon=$('englishLon')?.value||'',currentWork='',maritalStatus='',currentResidence='';
    const birthGender=String(document.querySelector('input[name="englishBirthGender"]:checked')?.value||'').trim();
    if(!['male','female'].includes(birthGender)){alert(text('Select Gender.','பாலினத்தைத் தேர்வு செய்யவும்.'));return;}
    if(date&&(Number(date.slice(0,4))<600||Number(date.slice(0,4))>2999)){alert(text('Supported birth years: 600–2999.','ஆதரிக்கப்படும் பிறந்த ஆண்டுகள்: 600–2999.'));return;}
    // UTC offset is derived from the selected IANA zone and birth date/time below.
    // Never reject a new birth form because an old/default offset is still blank.
    if(!date||!time){alert(text('Enter Date as DD/MM/YYYY and Time as hh:mm:ss, then choose AM or PM.','தேதியை DD/MM/YYYY வடிவிலும், நேரத்தை hh:mm:ss வடிவிலும் உள்ளிட்டு AM அல்லது PM தேர்வு செய்யவும்.'));return;}
    if(!place||place.length<2){
  alert(text('Enter your Place of Birth.','பிறந்த இடத்தை உள்ளிடவும்.'));
  return;
}

if(lat===''||lon===''){
  alert(text('If the location is not available in the search list, enter Place of Birth, Latitude and Longitude manually.','பட்டியலில் இடம் கிடைக்காவிட்டால் பிறந்த இடம், அட்சரேகை, தீர்க்கரேகையை நேரடியாக உள்ளிடவும்.'));
  return;
}
    // The existing, tested Swiss-Ephemeris renderer is reused as the calculation engine.
    // Its output is then translated into English; no second astronomical engine is introduced.
    const {localizeTamilText}=await import('./offline/places/tamil-transliteration.mjs');
    const copy=(a,b,language=null)=>{if($(a)&&$(b))$(b).value=language?localizeTamilText($(a).value,language):$(a).value;};
    copy('englishAstroName','tamilAstroName','ta');copy('englishDob','tamilDob');copy('englishTob','tamilTob');copy('englishDobDisplay','tamilDobDisplay');copy('englishTobClock','tamilTobClock');copy('englishTobMeridiem','tamilTobMeridiem');copy('englishBirthPlace','tamilBirthPlace');copy('englishLat','tamilLat');copy('englishLon','tamilLon');document.querySelectorAll('input[name="tamilBirthGender"]').forEach(input=>{input.checked=input.value===birthGender;});copy('englishBirthVillage','tamilBirthVillage','ta');copy('englishMotherName','tamilMotherName','ta');copy('englishFatherName','tamilFatherName','ta');
    const tplace=$('tamilBirthPlace'),eplace=$('englishBirthPlace');tplace.dataset.locationSelected='1';tplace.dataset.latitude=$('englishLat').value;tplace.dataset.longitude=$('englishLon').value;tplace.dataset.name=eplace.dataset.name||'';tplace.dataset.admin2=eplace.dataset.admin2||'';tplace.dataset.admin1=eplace.dataset.admin1||'';tplace.dataset.country=eplace.dataset.country||'';tplace.dataset.timezone=$('englishBirthTimezone')?.value||'';if($('tamilBirthTimezone'))$('tamilBirthTimezone').value=tplace.dataset.timezone;
    try{localStorage.setItem('smvLanguage',lang);}catch(_e){}
    busy=true;
    const generationId=(window.__smvHoroscopeGenerationId=Number(window.__smvHoroscopeGenerationId||0)+1);
    document.querySelectorAll('.smv-language-buttons button,#clearEnglishHoroscope').forEach(b=>b.disabled=true);
    const englishResult=$('englishHoroscopeResult');
    const coreResult=$('tamilHoroscopeResult');
    // Clear only the previous, user-visible diagnostic. No automatic re-fetch or retry.
    $('smvHoroscopeGenerationError')?.remove();
    // FINAL HOROSCOPE RELEASE RULE: do not open/show the horoscope result while
    // any calculation is still running. The Create Horoscope button is the only
    // loading indicator; chart + all new features are released together.
    if(englishResult){
      englishResult.classList.add('hidden');
      englishResult.setAttribute('aria-busy','true');
      englishResult.removeAttribute('data-smv-report-incomplete');
      englishResult.innerHTML='';
    }
    // Keep the reusable core host hidden. The English flow owns the one loader;
    // it must not run the Tamil form generator and publish a transient Basic report.
    if(coreResult){
      coreResult.classList.add('hidden');
      coreResult.setAttribute('aria-busy','true');
      coreResult.innerHTML='';
    }
    window.__smvHoroscopeGenerating=true;
    window.__smvLastFullReport=null; // New user-triggered calculation must not inherit an older full report.
    const btn=$('generateEnglishHoroscope');
    if(btn){btn.disabled=true;btn.textContent=text('⏳ Creating Horoscope…','⏳ ஜாதகம் உருவாகிறது…');}
    let englishProgress=$('englishHoroscopeProgress'); if(!englishProgress&&btn){englishProgress=document.createElement('div');englishProgress.id='englishHoroscopeProgress';englishProgress.className='smv-horoscope-progress';englishProgress.innerHTML='<span class="spin"></span><span>'+text('Creating Horoscope… Preparing all calculations and features…','ஜாதகம் உருவாகிறது… அனைத்துக் கணக்கீடுகளும் தயாராகின்றன…')+'</span>';btn.insertAdjacentElement('afterend',englishProgress);}
    try{
      // Start painting the progress indicator before waiting on startup assets or
      // beginning synchronous chart/advanced work on the main thread.
      phase='engine-ready';
      try{await window.SMVEngineReady;}catch(startupError){
        console.error('SMV HOROSCOPE engine-ready bootstrap failed:',startupError);
        const failure=new Error(text('Horoscope calculation files could not be loaded. Reload the page once and retry.','ஜாதகக் கணக்கீட்டு கோப்புகளை ஏற்ற முடியவில்லை. பக்கத்தை ஒருமுறை மீண்டும் திறந்து முயற்சிக்கவும்.'));
        failure.cause=startupError;
        throw failure;
      }
      await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
      phase='birth-details';
      const normalizeHoroscopeTime=value=>{
        const s=String(value||'').trim();
        if(/^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.test(s))return s;
        if(/^([01]\d|2[0-3]):([0-5]\d)$/.test(s))return s+':00';
        return '';
      };
      const normalizedTime=normalizeHoroscopeTime(time);
      if(!normalizedTime)throw new Error('Enter birth time as hh:mm:ss and select AM or PM.');
      const birthYear=Number(String(date).slice(0,4));
      const manualOffsetProvided=manualBirthUtcOffsetMinutes('english')!==null;
      if(!manualOffsetProvided&&birthYear>=1800&&birthYear<=2399&&$('englishBirthPlace')?.dataset.timezoneSource==='unverified'&&!String($('englishBirthTimezone')?.value||'').trim())throw new Error('Selected place timezone was not verified by GeoNames. Enter the correct IANA timezone before calculating.');
      let birthZone=String($('englishBirthTimezone')?.value||'').trim();
      // If no exact offset was entered, infer the IANA zone only within its supported years.
      if(!birthZone&&birthYear>=1800&&birthYear<=2399&&!manualOffsetProvided){
        const {approximateTimezoneAt}=await import('./offline/places/timezone.mjs');
        birthZone=await approximateTimezoneAt(lat,lon);
        if($('englishBirthTimezone'))$('englishBirthTimezone').value=birthZone;
      }
      const offsetResult=await resolveBirthUtcOffsetMinutes(birthZone,date,normalizedTime,'english',lat,lon);
      const historicalOffset=offsetResult.minutes;
      birthZone=offsetResult.timezone||birthZone;
      if($('englishBirthTimezone')&&birthZone)$('englishBirthTimezone').value=birthZone;
      setBirthUtcOffsetFields(historicalOffset,{manual:offsetResult.manual,prefix:'english',date,time:normalizedTime});
      if(typeof window.__smvGenerateHoroscopeEngine!=='function')throw new Error('Horoscope engine is not ready. Please refresh the page.');
      // ENGLISH FLOW REPAIR:
      // Do NOT start a second Advanced request against the Tamil DOM and do NOT copy
      // a partially populated Advanced tree. First build the core chart, copy only
      // that stable core result, rename the containers, then run ONE complete
      // Full calculation is routed directly to the bundled offline engine.
      window.__smvSetReportContext?.('advanced_analysis',{date,time:normalizedTime,lat,lon,birthPlace:place,currentWork,maritalStatus,currentResidence,utcOffsetMinutes:historicalOffset,language:generationLanguage,gender:birthGender,name:String($('englishAstroName')?.value||'').trim(),village:String($('englishBirthVillage')?.value||'').trim(),motherName:String($('englishMotherName')?.value||'').trim(),fatherName:String($('englishFatherName')?.value||'').trim(),placeName:String(eplace.dataset.name||''),district:String(eplace.dataset.admin2||''),state:String(eplace.dataset.admin1||''),country:String(eplace.dataset.country||''),timezone:birthZone});
      phase='core-calculation';
      // Direct core calculation avoids the nested Tamil generator's own spinner,
      // reveal and cleanup. The same D1 chart is then reused by the full engine.
      const core=await window.SMVOffline.full({
        date,time:normalizedTime,lat:Number(lat),lon:Number(lon),height:0,
        utcOffsetMinutes:historicalOffset,
        houseSystem:'S',language:'ta',
        name:String($('englishAstroName')?.value||'').trim(),basicOnly:true
      });
      const generated=core?.chart;
      if(core?.ok!==true||!generated||!Array.isArray(generated.planets)){
        const coreFailure=describeHoroscopeError(core?.error||'Birth chart did not finish: no valid D1 planet data was returned.');
        const failure=new Error(coreFailure.message);
        failure.name=coreFailure.name||'HoroscopeCoreCalculationError';
        failure.smvDiagnostic=coreFailure;
        throw failure;
      }
      if(typeof window.__smvRenderCachedCore!=='function')
        throw new Error('Horoscope core renderer is not ready. Please refresh the page.');
      window.__smvRenderCachedCore(generated);
      const source=coreResult,target=$('englishHoroscopeResult');
      if(target)target.__smvBirthChart=generated;
      if(!source)throw new Error('Reusable core result container is missing.');
      if(source&&target&&source.innerHTML.trim()){
        target.innerHTML=source.innerHTML;
        source.innerHTML=''; // One live result tree; no duplicate result IDs or stale handlers.
        const copiedAdv=target.querySelector('#tamilAdvancedAstrology');
        if(copiedAdv){ copiedAdv.id='englishAdvancedAstrology'; copiedAdv.classList.add('hidden'); }
        const copiedTransitSlot=target.querySelector('#tamilDailyTransitPanchangSlot');
        if(copiedTransitSlot) copiedTransitSlot.id='englishDailyTransitPanchangSlot';

        target.classList.add('hidden');target.setAttribute('aria-busy','true');
        source.classList.add('hidden');

        if(typeof window.__smvApplyEnglishToHoroscope!=='function') throw new Error('English horoscope translator is not ready. Please refresh the page.');
        if(typeof window.__smvBindHoroscopeInteractions!=='function') throw new Error('English horoscope interactions are not ready. Please refresh the page.');
        if(lang==='en')window.__smvApplyEnglishToHoroscope(target);
        window.__smvBindHoroscopeInteractions(target,generated||{},$('englishAstroName')?.value?.trim()||'User',lang);

        phase='panchang-and-transit';
        await window.__smvLoadBasicPanchang({...window.__smvGetReportContext('advanced_analysis'),language:lang},target);
        const originalBirth=window.__smvGetReportContext('advanced_analysis'),basicSnapshot=target.__smvBasicData,reportName=($('englishAstroName')?.value||'Horoscope').trim();
        let completedFull=null;
        window.__smvSwitchHoroscopeLanguage=async(next,quiet=false)=>{
          if(busy)return;busy=true;
          try{
            window.__smvRenderCachedCore(generated);target.innerHTML=source.innerHTML;source.innerHTML='';source.classList.add('hidden');
            const adv=target.querySelector('#tamilAdvancedAstrology');if(adv)adv.id='englishAdvancedAstrology';
            const tr=target.querySelector('#tamilDailyTransitPanchangSlot');if(tr)tr.id='englishDailyTransitPanchangSlot';
            await window.__smvRenderBasicSnapshot(basicSnapshot,target,next,originalBirth);
            if(next==='en')window.__smvApplyEnglishToHoroscope(target);
            window.__smvBindHoroscopeInteractions(target,generated,reportName,next);
            if(completedFull){
              await window.__smvLoadAdvancedAstrology({...originalBirth,lang:next,rootId:'englishAdvancedAstrology',name:reportName,chart:generated,generationId,cachedFull:completedFull,cachedBasic:basicSnapshot});
              if(next==='en')window.__smvApplyEnglishToHoroscope?.(target);
            }
            else if(adv){adv.classList.remove('hidden');await window.__smvRequireHoroscopeFeatureAccess('advanced_analysis',adv,()=>{window.__smvSwitchHoroscopeLanguage=null;$('generateEnglishHoroscope').click();});}
            window.__smvLocalizeTamilResult?.(target,next);if(next==='en')window.__smvApplyEnglishToHoroscope?.(target);target.dataset.resultLanguage=next;target.dataset.generationLanguage=next;target.classList.remove('hidden');target.setAttribute('aria-busy','false');
            // V92: the report may be rendered later in the other language from the already-cached
            // calculation. Save/generate ONLY that language now; never recalculate or build both languages.
            if(completedFull){
              window.__smvSetReportContext?.('advanced_analysis',{...originalBirth,language:next});
              window.dispatchEvent(new CustomEvent('smv:report-ready',{detail:{feature:'advanced_analysis',root:target,generationLanguage:next,birthIdentity:window.__smvGetReportContext('advanced_analysis')||originalBirth,name:reportName,calculation:completedFull}}));
            }
          }finally{busy=false;}
        };

        const buildViews=async()=>{
          // V92: snapshot only the language currently on screen. Building the alternate language here
          // caused the old EN -> TA -> EN delay and could start an unwanted second PDF save.
          const current=target.dataset.resultLanguage||generationLanguage,views={};
          if(current==='en')window.__smvApplyEnglishToHoroscope(target);
          window.__smvLocalizeTamilResult?.(target,current);
          views[current]=target.innerHTML;
          return views;
        };
        const englishAdvancedRoot=$('englishAdvancedAstrology');
        if(!englishAdvancedRoot || typeof window.__smvLoadAdvancedAstrology!=='function'){
          throw new Error('English Advanced Astrology container is not ready.');
        }
        const verifyCompleteAdvanced=()=>{
          const parts=[...englishAdvancedRoot.querySelectorAll('.smv-advanced-part')];
          const names=['I. Chart','II. Dasha','III. Tajaka','IV. Transit','V. Remedies','VI. Numerology','VII. Mantras','VIII. Adhidevatas','IX. Deities','X. Predictions'];
          const missing=parts.map((part,i)=>({name:names[i]||'Other',content:part.querySelector('.smv-advanced-part-content')}))
            .filter(entry=>!entry.content?.textContent.trim()).map(entry=>entry.name);
          if(parts.length!==10||missing.length){
            const namesMissing=missing.join(', ') || ('Expected 10 sections; got '+parts.length);
            throw new Error('Full report section(s) missing: '+namesMissing+(missing.includes('IX. Deities')?' (horoscope-details.js must load successfully)':''));
          }
        };
        // Keep the result hidden through access checking and full-report assembly.
        // Reveal only the final full report or an intentional Basic-only outcome.
        if(typeof window.__smvRequireHoroscopeFeatureAccess==='function'){
          const runEnglishAdvanced=async()=>{
            target.classList.add('hidden'); target.setAttribute('aria-busy','true');
            englishAdvancedRoot.classList.remove('hidden');
            englishAdvancedRoot.innerHTML='';
            phase='full-advanced-calculation';
            await window.__smvLoadAdvancedAstrology({date,time:normalizedTime,lat,lon,lang,rootId:'englishAdvancedAstrology',name:($('englishAstroName')?.value||'').trim(),chart:generated||null,generationId,cachedBasic:basicSnapshot,birthPlace:place,currentWork,maritalStatus,currentResidence});
            if(generationLanguage==='en')window.__smvApplyEnglishToHoroscope?.(target);
            // The 15-year refinement continues inside Section X instead of
            // blocking the whole report. Section X shows a pending state and the
            // capture-phase guard keeps Save/Print waiting for the real timeline.
            phase='advanced-content-validation';
            verifyCompleteAdvanced();
            completedFull=window.__smvLastFullReport;
            window.__smvLocalizeTamilResult?.(target,generationLanguage);if(generationLanguage==='en')window.__smvApplyEnglishToHoroscope?.(target);target.dataset.resultLanguage=generationLanguage;target.dataset.generationLanguage=generationLanguage;
            target.classList.remove('hidden'); target.setAttribute('aria-busy','false');
            window.dispatchEvent(new CustomEvent('smv:report-ready',{detail:{feature:'advanced_analysis',root:target,generationLanguage,prepareViews:buildViews,birthIdentity:window.__smvGetReportContext('advanced_analysis'),name:($('englishAstroName')?.value||'Horoscope').trim(),calculation:window.__smvLastFullReport||generated}}));
          };
          window.__smvPaidFullReportLaunch=fullReportLaunch;
          const allowed=await window.__smvRequireHoroscopeFeatureAccess('advanced_analysis',englishAdvancedRoot,runEnglishAdvanced);
          window.__smvPaidFullReportLaunch=false;
          if(!allowed){
            englishAdvancedRoot.classList.add('hidden');
            target.dataset.resultLanguage=generationLanguage;target.dataset.generationLanguage=generationLanguage;
            target.classList.remove('hidden');target.setAttribute('aria-busy','false');
            // Basic result uses the same final language renderer.
            if(generationLanguage==='en')window.__smvApplyEnglishToHoroscope?.(target);
            window.__smvLocalizeTamilResult?.(target,generationLanguage);
            window.dispatchEvent(new CustomEvent('smv:report-ready',{detail:{feature:'advanced_analysis',root:target,generationLanguage,prepareViews:buildViews,birthIdentity:window.__smvGetReportContext('advanced_analysis'),name:($('englishAstroName')?.value||'Horoscope').trim(),calculation:generated,basicOnly:true}}));
            target.scrollIntoView({behavior:'auto',block:'start'});
            return;
          }
          await runEnglishAdvanced();
        }else{
          throw new Error('Offline Advanced Analysis access is not ready. Reload and try again.');
        }

        /* SINGLE ENGLISH RELEASE: the complete core + Advanced + Panchang +
           Transit + Dasa batch is now ready. */
        if(lang==='en'&&typeof window.__smvForceEnglishRahuRetrograde==='function'){
          window.__smvForceEnglishRahuRetrograde(target);
        }
        verifyCompleteAdvanced(); // Recheck the final mounted tree, without another engine call.
        if(generationLanguage==='en')window.__smvApplyEnglishToHoroscope?.(target);
        window.__smvLocalizeTamilResult?.(target,generationLanguage);
        target.dataset.resultLanguage=generationLanguage;target.dataset.generationLanguage=generationLanguage;
        target.classList.remove('hidden');
        target.setAttribute('aria-busy','false');
        if(lang==='en'&&typeof window.__smvFixEnglishBhavaHeaders==='function') window.__smvFixEnglishBhavaHeaders();
        target.scrollIntoView({behavior:'auto',block:'start'});
      }else throw new Error('Horoscope result was not returned.');
    }catch(e){
      // V277: never erase a successfully computed D1 chart because an Advanced
      // renderer, optional deity script, transit or a report-section check failed.
      // Do not expose an incomplete full report as a finished Paid/Free report.
      console.error('[SMV Horoscope generation]',{phase,error:e});
      window.__smvLastFullReport=null; // Never expose a partially rendered Full report as the latest successful one.
      const engineBootDiagnostic=phase==='engine-ready'&&window.__SMV_ENGINE_BOOT_FAILURE__&&typeof window.__SMV_ENGINE_BOOT_FAILURE__==='object'?window.__SMV_ENGINE_BOOT_FAILURE__:null;
      const errorChain=[];
      let errorCursor=e;
      for(let depth=0;errorCursor&&depth<6;depth++,errorCursor=errorCursor?.cause){
        const item=describeHoroscopeError(errorCursor);
        errorChain.push({...item,details:String(item.details||'').slice(0,7000)});
      }
      const primaryDiagnostic=describeHoroscopeError(e);
      const causalMessage=engineBootDiagnostic?.errorMessage||errorChain.slice(1).find(item=>item.message)?.message;
      const message=String(causalMessage||primaryDiagnostic.message||'Unknown error').slice(0,700);
      const engineDiagnosticText=(phase==='engine-ready'||phase==='core-calculation')?[
        'stage: '+phase,
        phase==='engine-ready'?(engineBootDiagnostic?'module stage: '+String(engineBootDiagnostic.stage||'unknown'):'module stage: unavailable (bootstrap diagnostic was not set)'):'',
        engineBootDiagnostic?'requested URL: '+String(engineBootDiagnostic.requestedUrl||'unknown'):'',
        engineBootDiagnostic?'error name: '+String(engineBootDiagnostic.errorName||'Error'):'',
        engineBootDiagnostic?'error message: '+String(engineBootDiagnostic.errorMessage||''):'',
        engineBootDiagnostic?'original cause stack: '+String(engineBootDiagnostic.causeStack||''):'',
        'error chain:',
        ...errorChain.map((item,index)=>(index+1)+'. '+item.name+': '+item.message+(item.stack?'\n'+item.stack:'')+(item.details?'\nstructured details:\n'+item.details:'')),
        e?.smvDiagnostic?.details?'core result error object:\n'+String(e.smvDiagnostic.details):'',
      ].filter(Boolean).join('\n').slice(0,12000):'';
      if(englishResult){
        englishResult.setAttribute('aria-busy','false');
        const advanced=englishResult.querySelector('#englishAdvancedAstrology');
        if(advanced){advanced.innerHTML='';advanced.classList.add('hidden');}
        if(englishResult.querySelector('.horoscope-result') || englishResult.textContent.trim().length>100){
          // Basic chart remains readable; no report-ready is dispatched here.
          englishResult.classList.remove('hidden');
          englishResult.dataset.smvReportIncomplete='1';
          englishResult.querySelectorAll('[data-print],[data-save]').forEach(el=>{el.hidden=true;});
        }else{
          englishResult.classList.add('hidden');
          englishResult.innerHTML='';
        }
      }
      const warning=document.createElement('div');warning.id='smvHoroscopeGenerationError';
      warning.className='error';warning.setAttribute('role','alert');
      warning.style.cssText='margin:12px 0;padding:14px;border:1px solid #b83b43;border-radius:10px;white-space:normal;overflow-wrap:anywhere';
      const title=document.createElement('b');
      title.textContent=text('Full horoscope could not be completed; the birth-chart calculation is preserved if available.','முழு ஜாதக அறிக்கை நிறைவடையவில்லை. கணக்கிடப்பட்ட அடிப்படை ஜாதகம் இருந்தால் அது பாதுகாக்கப்பட்டுள்ளது.');
      const detail=document.createElement('p');detail.className='small';
      detail.textContent=text('Failed stage: ','பிழை ஏற்பட்ட பகுதி: ')+phase+' — '+message;
      const advice=document.createElement('p');advice.className='small';
      advice.textContent=text('Retry after verifying that the latest horoscope files are deployed. No payment or report has been saved for this incomplete generation.','புதிய Horoscope கோப்புகள் முழுமையாக Deploy ஆனதை உறுதி செய்து மீண்டும் முயற்சிக்கவும். நிறைவடையாத அறிக்கை முழு அறிக்கையாகச் சேமிக்கப்படாது.');
      warning.append(title,detail,advice);
      if(engineDiagnosticText){
        const diagnostic=document.createElement('details');diagnostic.open=true;
        diagnostic.style.cssText='margin-top:10px;padding:9px;border:1px solid currentColor;border-radius:7px;background:rgba(0,0,0,.035)';
        const summary=document.createElement('summary');
        summary.textContent=text('Technical diagnostic details','தொழில்நுட்பப் பிழை விவரங்கள்');
        summary.style.cssText='font-weight:700;cursor:pointer';
        const pre=document.createElement('pre');
        pre.textContent=engineDiagnosticText;
        pre.style.cssText='margin:8px 0 0;max-height:340px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.45 ui-monospace,monospace;user-select:text';
        diagnostic.append(summary,pre);warning.append(diagnostic);
      }
      (englishResult?.parentElement||btn?.parentElement||document.body).insertBefore(warning,englishResult||null);
    }
    finally{
      if(englishResult) englishResult.setAttribute('aria-busy','false');
      if(btn){btn.disabled=false;btn.textContent=window.__smvAdminPaidQuickMode?text('Calculate Basic Horoscope','அடிப்படை ஜாதகம் கணிக்க'):text('Create Horoscope','ஜாதகம் உருவாக்குக');}
      if(englishProgress) englishProgress.remove();
      busy=false;window.__smvHoroscopeGenerating=false;window.__smvPaidFullReportLaunch=false;
      document.querySelectorAll('.smv-language-buttons button,#clearEnglishHoroscope').forEach(b=>b.disabled=false);
    }
  });
  $('clearEnglishHoroscope')?.addEventListener('click',()=>{['englishAstroName','englishBirthVillage','englishMotherName','englishFatherName','englishDob','englishTob','englishDobDisplay','englishTobClock','englishBirthPlace','englishLat','englishLon'].forEach(id=>{if($(id))$(id).value='';});if($('englishTobMeridiem'))$('englishTobMeridiem').value='AM';document.querySelectorAll('input[name="englishBirthGender"]').forEach(input=>{input.checked=false;});if($('englishBirthPlace')){const p=$('englishBirthPlace');p.dataset.locationSelected='0';p.dataset.latitude='';p.dataset.longitude='';p.dataset.name='';p.dataset.admin2='';p.dataset.admin1='';p.dataset.country='';p.dataset.timezone='';p.dataset.timezoneSource='';}if($('englishHoroscopeResult')){$('englishHoroscopeResult').classList.add('hidden');$('englishHoroscopeResult').innerHTML='';}});
document.querySelectorAll('a[href="#english-horoscope"]').forEach(link=>link.addEventListener('click',e=>{e.preventDefault();const section=$('english-horoscope');section?.classList.remove('hidden');section?.scrollIntoView({behavior:'auto',block:'start'});history.replaceState(null,'','#english-horoscope');}));
})();
