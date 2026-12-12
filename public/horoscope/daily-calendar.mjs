import {offsetMinutesAt} from './offline/places/timezone.mjs?v=20261201-iana-dst-range-v1';
import {formatCalendarDate as formatDisplayDate,parseCalendarDate as parseDisplayDate,formatCalendarTime as formatDisplayTime,parseCalendarTime as parseDisplayTime,maskCalendarDate,maskCalendarTime} from './calendar-input-format.mjs?v=20261201-calendar-three-digit-iso-v3';

import {signs,stars,planets,holidays2026,holidays2027,festivalObservances2027,bankAnnualClosing2027,additionalGovernmentHolidays2026,holidaySource,holidaySource2027} from './calendar-data.mjs';
import {getTamilCalendarDayFlags,getNakshatraDirection,getNethiramJeevan} from './tamil-day-classifications.mjs';
import {classifySubhaMuhurtham} from './calendar-muhurta-classification.mjs';
import {getChandrashtamaRasiIndex,getBirthStarPadasInRasi,getNakshatraPadaAtLongitude,getChandrashtamaPadaProjection} from './calendar-chandrashtama.mjs';
import {createPanchaPakshiPanel} from './calendar-pancha-pakshi-panel.mjs?v=20261203-pancha-current-bird-v1';

import {renderPanchangActivities} from './calendar-panchang-activities.mjs?v=20261203-english-activities-v1';
import {renderTransitPanchang} from './calendar-daily-renderer.mjs?v=20261205-calendar-renderer-v1';

const host=document.getElementById('smvDailyCalendar');
if(host){
 let annualGrahaPeriodsDataPromise=null,annualGrahaPeriodsObserver=null,annualGrahaPeriodsRequest=0,shaniGocharaRequest=0;
 const $=s=>host.querySelector(s),ta=()=>document.documentElement.lang==='ta',L=(en,tamil)=>ta()?tamil:en;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const storage={get(){try{return JSON.parse(localStorage.getItem('smv-calendar-settings')||'{}')}catch{return {}}},set(v){try{localStorage.setItem('smv-calendar-settings',JSON.stringify(v))}catch{}}};
 let cfg={lat:11.2342,lon:78.8808,offset:330,place:'Perambalur',rasi:0,star:0,starPada:0,...storage.get()},daily=null,month=null,seq=0,pending=new Map(),worker=null,workerReady=false,workerQueue=[],dayRequest=0,monthRequest=0,liveSelectorRequest=0,locationSearchTimer=0,locationSearchAbort=null,chandrashtamaRequest=0,chandrashtamaCache=new Map(),chandrashtamaPending=new Map();
 let liveMode=true,panchaPakshiPanel=null,muhurthamWeddingProfile=null;
 const muhurthamResultCache=new Map();
 // Migrate the old implicit Pada=1 default to the new All-Padas default without clearing other saved Calendar settings.
 if(cfg.birthPadaSelectorVersion!==1){cfg.starPada=0;cfg.birthPadaSelectorVersion=1;storage.set(cfg);}
 const monthCache=new Map();
 let pendingMonthCacheKey='',pendingMonthPromise=null,monthCacheDbPromise=null;
 const MONTH_CACHE_REVISION='20261203-tithi-at-sunrise-v1';
 const monthCacheKey=(key,offset=cfg.offset)=>[MONTH_CACHE_REVISION,Number(cfg.lat).toFixed(5),Number(cfg.lon).toFixed(5),Number(offset),String(cfg.timezone||''),key].join('|');
 function openMonthCacheDb(){
  if(!('indexedDB' in window))return Promise.resolve(null);
  if(monthCacheDbPromise)return monthCacheDbPromise;
  monthCacheDbPromise=new Promise(resolve=>{
   let settled=false;
   const finish=value=>{if(settled)return;settled=true;resolve(value)};
   try{
    const request=indexedDB.open('smv-calendar-month-cache',1);
    request.onupgradeneeded=()=>{
     const db=request.result;
     if(!db.objectStoreNames.contains('months'))db.createObjectStore('months',{keyPath:'key'});
    };
    request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();finish(db);};
    request.onerror=()=>finish(null);
    request.onblocked=()=>finish(null);
   }catch(_){finish(null);}
  });
  return monthCacheDbPromise;
 }
 function validMonthCache(key,value){
  if(!Array.isArray(value))return false;
  const [year,monthNumber]=String(key).slice(-7).split('-').map(Number);
  if(!year||!monthNumber)return false;
  const days=new Date(Date.UTC(year,monthNumber,0)).getUTCDate();
  return value.length===days&&value.every((entry,index)=>
   entry&&entry.date===String(year).padStart(4,'0')+'-'+String(monthNumber).padStart(2,'0')+'-'+String(index+1).padStart(2,'0')&&Array.isArray(entry.events));
 }
 function validCalendarTithis(list){
  return Array.isArray(list)&&list.length>=1&&list.length<=2&&list.every(n=>Number.isInteger(n)&&n>=1&&n<=30);
 }
 function hasSunriseTithiNumbers(value){
  return Array.isArray(value)&&value.every(entry=>{
   if(entry?.unavailable===true)return true;
   return Number.isInteger(entry?.tithiAtSunrise)&&entry.tithiAtSunrise>=1&&entry.tithiAtSunrise<=30&&validCalendarTithis(entry?.calendarTithis)&&entry.calendarTithis[0]===entry.tithiAtSunrise;
  });
 }
 async function readPersistentMonth(key){
  const db=await openMonthCacheDb();if(!db)return null;
  return new Promise(resolve=>{
   try{
    const tx=db.transaction('months','readonly'),request=tx.objectStore('months').get(key);
    request.onsuccess=()=>resolve(validMonthCache(key,request.result?.value)?request.result.value:null);
    request.onerror=()=>resolve(null);
    tx.onabort=()=>resolve(null);
   }catch(_){resolve(null);}
  });
 }
 async function writePersistentMonth(key,value){
  if(!validMonthCache(key,value))return;
  const db=await openMonthCacheDb();if(!db)return;
  await new Promise(resolve=>{
   try{
    const tx=db.transaction('months','readwrite'),store=tx.objectStore('months');
    store.put({key,value,savedAt:Date.now()});
    const all=store.getAll();
    all.onsuccess=()=>{
     const rows=(all.result||[]).sort((a,b)=>(Number(a.savedAt)||0)-(Number(b.savedAt)||0));
     for(let i=0;i<Math.max(0,rows.length-18);i++)store.delete(rows[i].key);
    };
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>resolve();
    tx.onabort=()=>resolve();
   }catch(_){resolve();}
  });
 }
 const rememberMonth=(key,value,persist=true)=>{
  monthCache.set(key,value);
  while(monthCache.size>6)monthCache.delete(monthCache.keys().next().value);
  return persist?writePersistentMonth(key,value):Promise.resolve();
 };
 const localNowAt=offset=>new Date(Date.now()+Number(offset)*60000).toISOString();
 const localNow=()=>localNowAt(cfg.offset);const startupNow=localNow();let selected=startupNow.slice(0,10),selectedTime=startupNow.slice(11,19),monthKey=selected.slice(0,7);
 const workerCall=(kind,input,onProgress=null)=>new Promise((resolve,reject)=>{
  if(!worker){
   worker=new Worker(new URL('./calendar-worker-bootstrap.mjs?v=20261205-calendar-lazy-modules-v2',import.meta.url),{type:'module'});
   workerReady=false;workerQueue=[];
   worker.onmessage=({data})=>{
    if(data?.type==='worker-ready'){
     workerReady=true;
     const queued=workerQueue.splice(0);
     for(const message of queued){
      try{worker.postMessage(message)}
      catch(error){const p=pending.get(message.id);if(p){pending.delete(message.id);p.reject(error)}}
     }
     return;
    }
    if(data?.type==='boot-error'){
     const error=new Error('Calendar worker module import failed: '+String(data.error||'Unknown module error'));
     for(const p of pending.values())p.reject(error);
     pending.clear();workerQueue=[];workerReady=false;try{worker.terminate()}catch{}worker=null;return;
    }
    const p=pending.get(data.id);if(!p)return;
    if(data.progress){p.onProgress?.(data.progress);return;}
    pending.delete(data.id);data.error?p.reject(new Error(data.error)):p.resolve(data.result);
   };
   worker.onerror=event=>{
    const detail=[event?.message,event?.filename,event?.lineno?'line '+event.lineno:null,event?.colno?'column '+event.colno:null].filter(Boolean).join(' · ')||'Worker script failed to load or execute';
    const error=new Error('Calendar worker failed: '+detail);
    for(const p of pending.values())p.reject(error);
    pending.clear();workerQueue=[];workerReady=false;try{worker.terminate()}catch{}worker=null;
   };
   worker.onmessageerror=()=>{
    const error=new Error('Calendar worker message could not be decoded');
    for(const p of pending.values())p.reject(error);
    pending.clear();workerQueue=[];workerReady=false;try{worker.terminate()}catch{}worker=null;
   };
  }
  const id=++seq;pending.set(id,{resolve,reject,onProgress});
  const message={id,kind,input};
  if(workerReady){try{worker.postMessage(message)}catch(error){pending.delete(id);reject(error)}}
  else workerQueue.push(message);
 });
 function monthWorkerCall(kind,input,onProgress=null){return workerCall(kind,input,onProgress);}
function input(date,updateOffset=true,time='12:00'){
  const selectedClock=/^\d{2}:\d{2}(?::\d{2})?$/.test(String(time||''))?String(time):'12:00';
  let offset=Number(cfg.offset);
  if(cfg.timezone){
   try{offset=offsetMinutesAt(cfg.timezone,date,selectedClock.slice(0,5))}
   catch(error){console.warn('Calendar timezone unavailable',error)}
  }
  if(!Number.isFinite(offset)||offset < -840||offset > 840){
   if(cfg.timezone)throw new Error('தேர்ந்தெடுத்த இடத்தின் நேர மண்டலத்தைத் தீர்மானிக்க முடியவில்லை.');
   offset=330;
  }
  if(updateOffset)cfg.offset=offset;
  return {date,time:selectedClock,lat:+cfg.lat,lon:+cfg.lon,utcOffsetMinutes:offset,timezone:cfg.timezone||'',language:'en'};
 }
 function syncBirthSelectors(){
  const rasiIndex=Number(cfg.rasi);
  const validStars=stars.map((star,index)=>({star,index,padas:getBirthStarPadasInRasi(index,rasiIndex)})).filter(item=>item.padas.length);
  if(!validStars.some(item=>item.index===Number(cfg.star)))cfg.star=validStars[0]?.index??0;
  const selected=validStars.find(item=>item.index===Number(cfg.star));
  const validPadas=selected?.padas||[];
  if(Number(cfg.starPada)!==0&&!validPadas.includes(Number(cfg.starPada)))cfg.starPada=0;
  const rasiSelect=$('#calRasi'),starSelect=$('#calStar'),padaSelect=$('#calStarPada');
  if(rasiSelect)rasiSelect.value=String(rasiIndex);
  if(starSelect){
   starSelect.innerHTML=validStars.map(item=>'<option value="'+item.index+'">'+esc(item.star[ta()?1:0])+'</option>').join('');
   starSelect.value=String(cfg.star);
  }
  if(padaSelect){
   padaSelect.innerHTML='<option value="0">'+L('All padas','அனைத்து பாதங்களும்')+'</option>'+
    validPadas.map(pada=>'<option value="'+pada+'">'+L('Pada ','பாதம் ')+pada+'</option>').join('');
   padaSelect.value=String(cfg.starPada);
  }
 }
 function settings(){
  cfg.rasi=+$('#calRasi').value;
  cfg.star=+$('#calStar').value;
  cfg.starPada=+$('#calStarPada').value;
  syncBirthSelectors();
  storage.set(cfg);
  renderExtra();
 }
 function changeBirthRasi(){
  cfg.rasi=+$('#calRasi').value;
  cfg.starPada=0;
  syncBirthSelectors();
  storage.set(cfg);
  renderExtra();
 }
 function changeBirthStar(){
  cfg.star=+$('#calStar').value;
  cfg.starPada=0;
  syncBirthSelectors();
  storage.set(cfg);
  renderExtra();
 }
 function viewportAnchor(selector){const el=selector?$(selector):null;return el?{selector,top:el.getBoundingClientRect().top}:null}
 function restoreViewport(anchor){if(!anchor)return;requestAnimationFrame(()=>requestAnimationFrame(()=>{const el=$(anchor.selector);if(!el)return;const delta=el.getBoundingClientRect().top-anchor.top;if(Math.abs(delta)>1)window.scrollBy(0,delta)}))}
 function loadFrom(selector){return load(viewportAnchor(selector))}
 function closePlaceResults(){const box=$('#calPlaceResults');if(box){box.replaceChildren();box.classList.remove('is-open')}}
 function bindPlaceSearch(){
  const place=$('#calPlace'),lat=$('#calLat'),lon=$('#calLon'),offset=$('#calOffset'),box=$('#calPlaceResults');if(!place||!lat||!lon||!offset||!box)return;
  place.autocomplete='off';
  const status=(msg,error=false)=>{box.replaceChildren();if(!msg){box.classList.remove('is-open');return;}const d=document.createElement('div');d.className='cal-place-note'+(error?' is-error':'');d.textContent=msg;box.append(d);box.classList.add('is-open');};
  const render=rows=>{box.replaceChildren();if(!rows.length){status(L('No matching place found. Type a little more.','பொருத்தமான இடம் கிடைக்கவில்லை. மேலும் சில எழுத்துகளை உள்ளிடவும்.'),true);return;}const frag=document.createDocumentFragment();rows.slice(0,70).forEach(x=>{const b=document.createElement('button');b.type='button';b.className='cal-place-option';b.setAttribute('role','option');b.textContent=x.place||x.name||'';b.onclick=async()=>{
  const name=x.place||x.name||'';place.value=name;
  lat.value=Number(x.latitude).toFixed(6);lon.value=Number(x.longitude).toFixed(6);
  place.dataset.locationSelected='1';place.dataset.timezoneSource='unverified';
  place.dataset.timezone='';offset.value='';
  status(L('Verifying timezone with GeoNames…','GeoNames நேர மண்டலம் சரிபார்க்கப்படுகிறது…'));
  try{
   const item=await window.__smvResolvePlaceTimezone(x);
   if(place.value!==name||place.dataset.locationSelected!=='1')return;
   const corrected=offsetMinutesAt(item.timezone,selected,'12:00');
   place.dataset.timezone=item.timezone;place.dataset.timezoneSource=item.timezoneSource;
   offset.value=String(corrected/60);closePlaceResults();
  }catch(_e){
   if(place.value===name)status(L('GeoNames timezone unavailable; select a verified UTC offset.','GeoNames நேர மண்டலம் கிடைக்கவில்லை; சரியான UTC நேர வேறுபாட்டைத் தேர்வு செய்யவும்.'),true);
  }
 };frag.append(b)});box.append(frag);box.classList.add('is-open');};
  place.oninput=()=>{place.dataset.locationSelected='0';lat.value='';lon.value='';clearTimeout(locationSearchTimer);locationSearchAbort?.abort();const q=place.value.trim();if(q.length<2){closePlaceResults();return;}locationSearchTimer=setTimeout(async()=>{locationSearchAbort=new AbortController();const active=locationSearchAbort;status(L('Searching location…','இடம் தேடப்படுகிறது…'));try{if(typeof window.__smvSearchPlacesOnlineOffline!=='function')throw Error('Location search module is not ready');const update=rows=>{if(!active.signal.aborted&&place.value.trim()===q)render(rows)};const rows=await window.__smvSearchPlacesOnlineOffline(q,70,active.signal,update);update(rows)}catch(e){if(e?.name==='AbortError')return;if(!active.signal.aborted)status(L('Location search is unavailable. Enter coordinates manually.','இடத் தேடல் கிடைக்கவில்லை. அட்சரேகை, தீர்க்கரேகையை கைமுறையாக உள்ளிடவும்.'),true)}},65);};
  place.onfocus=()=>{if(box.children.length)box.classList.add('is-open')};
  place.onkeydown=e=>{if(e.key==='Escape')closePlaceResults()};
  if(host.dataset.placeOutsideBound!=='1'){host.dataset.placeOutsideBound='1';document.addEventListener('pointerdown',e=>{const b=document.getElementById('calPlaceResults'),i=document.getElementById('calPlace');if(b&&i&&e.target!==i&&!b.contains(e.target)){b.replaceChildren();b.classList.remove('is-open')}},{passive:true});}
 }
 // Keep the three-result summary immediately after Travel Shoolam and the Kari/Thaniya day flags.
 function shell(){host.innerHTML=`<div id="calMonth"></div><section id="calEvents" class="cal-events-section smv-css-island" aria-live="polite"></section><section class="cal-input-zone" aria-label="${L('Daily reading inputs','தினசரி பலன் உள்ளீடுகள்')}"><div class="cal-controls"><div class="cal-date-time-fields"><label>${L('Date','தேதி')}<input id="calDate" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="DD/MM/YYYY" pattern="[0-9]{2}/[0-9]{2}/[0-9]{3,4}" value="${formatDisplayDate(selected)}"></label><label>${L('Time','நேரம்')}<span class="cal-time-entry-controls"><input id="calTime" type="text" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="hh:mm:ss" pattern="(0[1-9]|1[0-2]):[0-5][0-9]:[0-5][0-9]" value="${formatDisplayTime(selectedTime).split(' ')[0]}"><select id="calTimePeriod" aria-label="${L('AM or PM','காலை அல்லது மாலை')}"><option value="AM" ${formatDisplayTime(selectedTime).endsWith('AM')?'selected':''}>AM</option><option value="PM" ${formatDisplayTime(selectedTime).endsWith('PM')?'selected':''}>PM</option></select></span></label></div><label>${L('Moon Sign','சந்திர ராசி')}<select id="calRasi">${signs.map((s,i)=>`<option value="${i}" ${i===+cfg.rasi?'selected':''}>${s[ta()?1:0]}</option>`).join('')}</select></label><label>${L('Nakshatra','நட்சத்திரம்')}<select id="calStar"></select></label><label>${L('Nakshatra Pada','நட்சத்திர பாதம்')}<select id="calStarPada"></select></label><button type="button" id="calToday">${L('Today','இன்று')}</button></div><details class="cal-location"><summary>${L('Location','இடம்')}: ${esc(cfg.place)} · UTC ${(+cfg.offset/60>=0?'+':'')+ +cfg.offset/60}</summary><form id="calLocation"><label class="cal-place-label">${L('Place','இடம்')}<span class="cal-place-search"><input id="calPlace" name="place" value="${esc(cfg.place)}" required maxlength="80"><span id="calPlaceResults" class="cal-place-results" role="listbox"></span></span></label><label>${L('Latitude','அட்சரேகை')}<input id="calLat" name="lat" type="number" min="-89" max="89" step="any" value="${cfg.lat}" required></label><label>${L('Longitude','தீர்க்கரேகை')}<input id="calLon" name="lon" type="number" min="-180" max="180" step="any" value="${cfg.lon}" required></label><label>UTC ${L('hours','மணி')}<input id="calOffset" name="offset" type="number" min="-12" max="14" step=".25" value="${+cfg.offset/60}" required></label><button>${L('Apply location','இடத்தைப் பயன்படுத்து')}</button><button type="button" id="calGeo">${L('Use my location','என் இருப்பிடம்')}</button></form></details><p id="calStatus" role="status"></p></section><section id="calDateDetails" class="cal-date-details" aria-label="${L('Daily Panchang','தினசரி பஞ்சாங்கம்')}"><header class="cal-date-details-head smv-css-island"><div><h3 class="cal-date-details-title">${L('Daily Panchang','தினசரி பஞ்சாங்கம்')}</h3></div></header><div id="calPanchangSource" hidden aria-hidden="true"></div><div id="calDateDetailsExtra"></div><div id="calMuhurtaLagna" class="cal-muhurta-lagna-section" aria-live="polite"></div><section id="calPanchangActivities" class="cal-panchang-activities-section smv-css-island" aria-live="polite"></section><section id="calMuhurthamPlanner" class="cal-muhurtham-planner smv-css-island" aria-label="${L('New Muhurtham','புதிய முகூர்த்தம்')}"></section><section id="calChandrashtamaSection" class="cal-chandrashtama-section smv-css-island"></section><section id="calPanchaPakshi" class="cal-pancha-pakshi smv-css-island"></section><div id="calDaily"></div></section>`;
 syncBirthSelectors();
 bindPlaceSearch();
 let dateInputTimer=0,timeInputTimer=0;
 const commitDate=()=>{const parsed=parseDisplayDate($('#calDate').value);if(!parsed){$('#calStatus').textContent=L('Enter a valid date as DD/MM/YYYY (years 600–2999).','சரியான தேதியை DD/MM/YYYY வடிவில் உள்ளிடவும் (ஆண்டுகள் 600–2999).');return false;}if(parsed===selected){$('#calDate').value=formatDisplayDate(selected);return true;}liveMode=false;selected=parsed;$('#calDate').value=formatDisplayDate(selected);$('#calTime').disabled=false;loadFrom('#calDate');return true;};
 $('#calDate').oninput=()=>{const el=$('#calDate'),start=el.selectionStart,prior=el.value;el.value=maskCalendarDate(prior);const delta=el.value.length-prior.length;try{el.setSelectionRange(Math.max(0,start+delta),Math.max(0,start+delta));}catch{}clearTimeout(dateInputTimer);if(parseDisplayDate(el.value))dateInputTimer=setTimeout(commitDate,180);};
 $('#calDate').onchange=()=>{clearTimeout(dateInputTimer);if(!commitDate())$('#calDate').value=formatDisplayDate(selected);};
 const commitTime=()=>{const parsed=parseDisplayTime($('#calTime').value+' '+$('#calTimePeriod').value);if(!parsed){$('#calStatus').textContent=L('Enter time as hh:mm:ss and select AM/PM.','நேரத்தை hh:mm:ss வடிவில் உள்ளிட்டு AM/PM தேர்வு செய்யவும்.');return false;}if(parsed===selectedTime){const shown=formatDisplayTime(selectedTime).split(' ');$('#calTime').value=shown[0];$('#calTimePeriod').value=shown[1];return true;}liveMode=false;selectedTime=parsed;const shown=formatDisplayTime(selectedTime).split(' ');$('#calTime').value=shown[0];$('#calTimePeriod').value=shown[1];loadFrom('#calTime');return true;};
 $('#calTime').oninput=()=>{const el=$('#calTime'),start=el.selectionStart,prior=el.value;el.value=maskCalendarTime(prior);const delta=el.value.length-prior.length;try{el.setSelectionRange(Math.max(0,start+delta),Math.max(0,start+delta));}catch{}clearTimeout(timeInputTimer);if(/^\d{2}:\d{2}:\d{2}$/.test(el.value))timeInputTimer=setTimeout(commitTime,180);};
 $('#calTime').onchange=()=>{clearTimeout(timeInputTimer);if(!commitTime())return;};
 $('#calTimePeriod').oninput=commitTime;
 $('#calTimePeriod').onchange=commitTime;
 $('#calToday').onclick=()=>{const now=localNow();liveMode=true;selected=now.slice(0,10);selectedTime=now.slice(11,19);$('#calDate').value=formatDisplayDate(selected);$('#calTime').value=formatDisplayTime(selectedTime).split(' ')[0];$('#calTimePeriod').value=formatDisplayTime(selectedTime).split(' ')[1];$('#calTime').disabled=false;loadFrom('.cal-controls')};
 $('#calRasi').onchange=()=>{liveMode=false;changeBirthRasi()};$('#calStar').onchange=()=>{liveMode=false;changeBirthStar()};$('#calStarPada').onchange=()=>{liveMode=false;settings()};
 $('#calLocation').onsubmit=e=>{
  e.preventDefault();const f=new FormData(e.target);
  const raw=String(f.get('offset')??'').trim(),latitude=String(f.get('lat')??'').trim(),longitude=String(f.get('lon')??'').trim();
  if(!raw||!Number.isFinite(Number(raw))||Number(raw)<-12||Number(raw)>14||!latitude||!longitude||!Number.isFinite(Number(latitude))||!Number.isFinite(Number(longitude))){
   const message=L('Confirm coordinates and a valid UTC offset before using Calendar.','Calendar பயன்படுத்தும் முன் இடக் கோடுகளையும் சரியான UTC நேர வேறுபாட்டையும் உறுதிப்படுத்தவும்.');
   status(message,true);return;
  }
  cfg={...cfg,place:f.get('place'),lat:Number(latitude),lon:Number(longitude),offset:Number(raw)*60,timezone:$('#calPlace')?.dataset.timezone||''};
  liveMode=false;selectedTime='';storage.set(cfg);month=null;monthCache.clear();shell();load();
 };
 $('#calGeo').onclick=()=>{if(!navigator.geolocation)return;$('#calStatus').textContent=L('Finding your location…','உங்கள் இருப்பிடம் தேடப்படுகிறது…');navigator.geolocation.getCurrentPosition(pos=>{cfg={...cfg,lat:+pos.coords.latitude.toFixed(5),lon:+pos.coords.longitude.toFixed(5),offset:-new Date().getTimezoneOffset(),place:L('Current location','தற்போதைய இடம்')};liveMode=false;selectedTime='';storage.set(cfg);month=null;monthCache.clear();shell();load()},()=>{$('#calStatus').textContent=L('Location permission unavailable. Enter coordinates above.','இருப்பிடம் கிடைக்கவில்லை. மேலே விவரங்களை உள்ளிடவும்.')},{timeout:10000});};
 }
 const holidays=date=>date.startsWith('2026-')?(holidays2026[date.slice(5)]||[]):date.startsWith('2027-')?(holidays2027[date.slice(5)]||[]):[];
 const bankAnnualClosing=date=>date.startsWith('2027-')?(bankAnnualClosing2027[date.slice(5)]||[]):[];
 const holidaySourceForDate=date=>date.startsWith('2027-')?holidaySource2027:holidaySource;
 const festivalObservances=date=>date.startsWith('2027-')?(festivalObservances2027[date.slice(5)]||[]):[];
 const normaliseObservance=value=>String(value??'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'').replace(/^diwali$/,'deepavali');
 const nameValues=value=>Array.isArray(value)?value:[value];
 const uniqueObservances=values=>values.filter((name,index,all)=>all.findIndex(other=>nameValues(name).some(value=>nameValues(other).some(otherValue=>normaliseObservance(value)===normaliseObservance(otherValue))))===index);
 const isOffGazetteDate2027=(date,name)=>date.startsWith('2027-')&&nameValues(name).some(value=>{
  const expected=Object.entries(holidays2027).find(([,items])=>items.some(item=>nameValues(item).some(officialName=>normaliseObservance(officialName)===normaliseObservance(value))));
  return Boolean(expected&&date.slice(5)!==expected[0]);
 });
 const additionalGovernmentLocalHolidays=date=>date.startsWith('2026-')?(additionalGovernmentHolidays2026[date.slice(5)]||[]):[];

 function dateInMonth(year,month,day){
  const last=new Date(Date.UTC(year,month,0)).getUTCDate();
  const safeDay=Math.max(1,Math.min(Number(day)||1,last));
  return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(safeDay).padStart(2,'0');
 }
 function supportedDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return false;
  const year=Number(value.slice(0,4)),parsed=new Date(value+'T12:00:00Z');
  return year>=600&&year<=2999&&!Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
 }
 function renderMonth(){
  if(!month)return;
  const parts=monthKey.split('-').map(Number),y=parts[0],m=parts[1];
  const first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),today=localNow().slice(0,10);
  const weekdays=ta()?['ஞா','தி','செ','பு','வி','வெ','ச']:['Su','Mo','Tu','We','Th','Fr','Sa'];
  const monthTitle=new Date(Date.UTC(y,m-1,15)).toLocaleDateString(ta()?'ta-IN':'en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
  const selectedEntry=month.find(d=>d.date===selected)||month[Math.min(month.length-1,14)];
  const solar=selectedEntry&&selectedEntry.tamilSolar;
  const solarYear=getTamilYearName(solar,selected,ta());
  const solarTitle=solar?(ta()?solar.monthTa:solar.monthEn)+' · '+solarYear:'';
  const monthOptions=Array.from({length:12},(_,i)=>{
   const name=new Date(Date.UTC(2020,i,1)).toLocaleDateString(ta()?'ta-IN':'en-IN',{month:'long',timeZone:'UTC'});
   return '<option value="'+(i+1)+'" '+(i+1===m?'selected':'')+'>'+esc(name)+'</option>';
  }).join('');
  const titleHtml='<div class="cal-month-title"><button type="button" data-month="-1" aria-label="'+L('Previous month','முந்தைய மாதம்')+'">‹</button><button type="button" class="cal-month-current" data-open-jump aria-expanded="false" aria-controls="calMonthJump"><strong>'+esc(monthTitle)+'</strong>'+(solarTitle?'<small>'+esc(solarTitle)+'</small>':'')+'</button><button type="button" data-month="1" aria-label="'+L('Next month','அடுத்த மாதம்')+'">›</button></div>';
  const jumpHtml='<div class="cal-month-jump" id="calMonthJump" hidden><div class="cal-jump-year-actions"><button type="button" data-year="-1">'+L('Previous Year','முந்தைய ஆண்டு')+'</button><button type="button" data-year="1">'+L('Next Year','அடுத்த ஆண்டு')+'</button></div><div class="cal-jump-date-row"><label>'+L('Date','தேதி')+'<input id="calJumpDate" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="DD/MM/YYYY" value="'+formatDisplayDate(selected)+'"></label><button type="button" data-jump-date>'+L('Go to Date','தேதிக்குச் செல்ல')+'</button></div><div class="cal-jump-month-row"><label>'+L('Month','மாதம்')+'<select id="calJumpMonth">'+monthOptions+'</select></label><label>'+L('Year','ஆண்டு')+'<input id="calJumpYear" type="number" min="600" max="2999" step="1" value="'+y+'"></label><button type="button" data-jump-month>'+L('Go','செல்')+'</button></div><button type="button" class="cal-jump-close" data-close-jump>'+L('Close','மூடு')+'</button></div>';
  const cells=month.map(d=>{
   const generatedEvents=d.events.map(e=>e.name).filter(name=>!isOffGazetteDate2027(d.date,name));
   const names=uniqueObservances([...holidays(d.date),...festivalObservances(d.date),...generatedEvents]);
   const labels=names.map(n=>n[ta()?1:0]),tamilDay=d.tamilSolar?.day??'—';
   const tithiNumbers=validCalendarTithis(d.calendarTithis)?d.calendarTithis:[];
   const tithiLabel=tithiNumbers.join(' · ');
   const pakshaNames=tithiNumbers.map(n=>n>=16?L('Krishna Paksha','தேய்பிறை'):L('Shukla Paksha','வளர்பிறை'));
   const isSunday=new Date(d.date+'T12:00:00Z').getUTCDay()===0;
   const isGovernmentHoliday=holidays(d.date).length>0||additionalGovernmentLocalHolidays(d.date).length>0;
    const classes=[names.length?'cal-special':'',isGovernmentHoliday?'cal-government-holiday-date':'',d.date===today?'cal-today':(d.date<today?'cal-date-past':'cal-date-future'),isSunday?'cal-sunday':''].filter(Boolean).join(' ');
   const aria=[d.date,L('Tamil date','தமிழ் தேதி')+' '+tamilDay,...(tithiLabel?[L('Tithi for this Panchanga day (at sunrise)','இந்தப் பஞ்சாங்க நாளுக்கான திதி (சூரிய உதயம்)')+' '+tithiLabel,...pakshaNames]:[L('Tithi unavailable for this Panchanga day','இந்தப் பஞ்சாங்க நாளுக்கான திதி கிடைக்கவில்லை')]),...labels].join(' · ');
   const tithiClass=n=>n>=16?'cal-tithi-krishna':'cal-tithi-shukla';
   const tithiHtml=tithiNumbers.length===1?'<small class="cal-tithi-number '+tithiClass(tithiNumbers[0])+'">'+esc(String(tithiNumbers[0]))+'</small>':(tithiNumbers.length?'<small class="cal-tithi-number cal-tithi-multi">'+tithiNumbers.map(n=>'<span class="'+tithiClass(n)+'">'+esc(String(n))+'</span>').join('<span class="cal-tithi-sep">·</span>')+'</small>':'<small class="cal-tithi-number cal-tithi-none">—</small>');
   const eventHtml=labels.length?'<small class="cal-event-name">'+esc(labels[0])+'</small>':'';
   const moreHtml=labels.length>1?'<small class="cal-event-more">+'+(labels.length-1)+'</small>':'';
   return '<button type="button" data-date="'+d.date+'" data-tamil-date="'+tamilDay+'" '+(d.date===selected?'aria-current="date" ':'')+'class="'+classes+'" aria-label="'+esc(aria)+'"><strong>'+Number(d.date.slice(8))+'</strong><small class="cal-day-tamil">'+tamilDay+'</small>'+tithiHtml+eventHtml+moreHtml+'</button>';
  }).join('');
  $('#calMonth').innerHTML=titleHtml+jumpHtml+'<div class="cal-month-grid">'+weekdays.map((x,i)=>'<b class="'+(i===0?'cal-weekday-sunday':'')+'">'+x+'</b>').join('')+'<span></span>'.repeat(first)+cells+'</div>';
  const applyDate=(date,anchor)=>{
   if(!supportedDate(date)){
    const status=$('#calStatus');
    if(status)status.textContent=L('Choose a date from 600 to 2999.','600 முதல் 2999 வரையிலான தேதியைத் தேர்வு செய்யவும்.');
    return;
   }
   if(date!==selected){liveMode=false;selectedTime='';const timeControl=$('#calTime');if(timeControl){timeControl.value='06:00:00';$('#calTimePeriod').value='AM';timeControl.disabled=false;}}
   selected=date;$('#calDate').value=formatDisplayDate(date);load(anchor);
  };
  const shiftMonth=delta=>{
   const current=selected.split('-').map(Number);
   const total=current[0]*12+current[1]-1+delta;
   const nextYear=Math.floor(total/12),nextMonth=((total%12)+12)%12+1;
   if(nextYear<600||nextYear>2999)return;
   applyDate(dateInMonth(nextYear,nextMonth,current[2]),viewportAnchor('.cal-month-title'));
  };
  $('#calMonth').querySelectorAll('[data-date]').forEach(button=>button.onclick=()=>{
   applyDate(button.dataset.date,viewportAnchor('.cal-month-title'));
  });
  $('#calMonth').querySelectorAll('[data-month]').forEach(button=>button.onclick=()=>shiftMonth(Number(button.dataset.month)));
  const open=$('#calMonth').querySelector('[data-open-jump]'),panel=$('#calMonthJump');
  open.onclick=()=>{
   panel.hidden=!panel.hidden;open.setAttribute('aria-expanded',String(!panel.hidden));
   if(!panel.hidden){$('#calJumpDate').value=formatDisplayDate(selected);$('#calJumpMonth').value=String(m);$('#calJumpYear').value=String(y);}
  };
  panel.querySelector('[data-close-jump]').onclick=()=>{panel.hidden=true;open.setAttribute('aria-expanded','false')};$('#calJumpDate').oninput=()=>{const el=$('#calJumpDate'),start=el.selectionStart,prior=el.value;el.value=maskCalendarDate(prior);const delta=el.value.length-prior.length;try{el.setSelectionRange(Math.max(0,start+delta),Math.max(0,start+delta));}catch{}};
  panel.querySelector('[data-jump-date]').onclick=()=>{const date=parseDisplayDate($('#calJumpDate').value);if(date)applyDate(date,viewportAnchor('.cal-month-title'));else $('#calJumpDate').setCustomValidity(L('Enter DD/MM/YYYY.','DD/MM/YYYY வடிவில் உள்ளிடவும்.'));};
  panel.querySelector('[data-jump-month]').onclick=()=>{
   const yearInput=$('#calJumpYear'),monthInput=$('#calJumpMonth');
   if(!yearInput.checkValidity()||!monthInput.checkValidity())return;
   const nextYear=Number(yearInput.value),nextMonth=Number(monthInput.value);
   if(nextYear<600||nextYear>2999||nextMonth<1||nextMonth>12)return;
   applyDate(dateInMonth(nextYear,nextMonth,Number(selected.slice(8,10))),viewportAnchor('.cal-month-title'));
  };
  panel.querySelectorAll('[data-year]').forEach(button=>button.onclick=()=>{
   const nextYear=Number($('#calJumpYear').value)+Number(button.dataset.year);
   if(nextYear<600||nextYear>2999)return;
   $('#calJumpYear').value=String(nextYear);
   applyDate(dateInMonth(nextYear,Number($('#calJumpMonth').value),Number(selected.slice(8,10))),viewportAnchor('.cal-month-title'));
  });
  let touchStart=null,suppressGridClickUntil=0;
  const grid=$('#calMonth').querySelector('.cal-month-grid');
  grid.addEventListener('touchstart',event=>{
   const touch=event.touches&&event.touches[0];
   if(touch)touchStart={x:touch.clientX,y:touch.clientY};
  },{passive:true});
  grid.addEventListener('touchend',event=>{
   const touch=event.changedTouches&&event.changedTouches[0],start=touchStart;touchStart=null;
   if(!touch||!start)return;
   const dx=touch.clientX-start.x,dy=touch.clientY-start.y;
   if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.2)return;
   suppressGridClickUntil=Date.now()+500;shiftMonth(dx<0?1:-1);
  },{passive:true});
  grid.querySelectorAll('[data-date]').forEach(button=>{
   const original=button.onclick;
   button.onclick=event=>{
    if(Date.now()<suppressGridClickUntil){event.preventDefault();return;}
    original&&original.call(button,event);
   };
  });
 }

 function localDateLabel(date){return formatDisplayDate(date)||'—';}
 function chandrashtamaWindowsHtml(result,janmaRasiIndex,starIndex,birthPada,selectedIsToday){
  const lang=ta()?1:0;
  const targetRasi=getChandrashtamaRasiIndex(janmaRasiIndex);
  const targetName=signs[targetRasi]?.[lang]||'—';
  const birthStarName=stars[starIndex]?.[lang]||'—';
  const birthStarPadas=getBirthStarPadasInRasi(starIndex,janmaRasiIndex);
  const chosenPada=Number(birthPada);
  const selectedPadas=chosenPada===0?birthStarPadas:birthStarPadas.filter(pada=>pada===chosenPada);
  // Keep the selected-date transit when it exists. Only when that date has no
  // Chandrashtama, show the single nearest upcoming transit from the 30-day scan.
  const overlapsSelectedDate=item=>{
   const endTime=String(item?.endTime||'00:00:00');
   return String(item?.startDate||'')<=selected&&(
    String(item?.endDate||'')>selected||
    (String(item?.endDate||'')===selected&&endTime>'00:00:00')
   );
  };
  const availableWindows=Array.isArray(result.windows)?result.windows:[];
  const selectedDateWindow=availableWindows.find(item=>selectedIsToday?item?.active===true:overlapsSelectedDate(item));
  const requestedStart=Number(result.requestedStartTimestamp);
  const nearestUpcomingWindow=selectedDateWindow?null:availableWindows
   .filter(item=>Number.isFinite(Number(item?.startTimestamp))&&Number(item.startTimestamp)>=requestedStart)
   .sort((a,b)=>Number(a.startTimestamp)-Number(b.startTimestamp))[0];
  const windows=selectedDateWindow
   ?[{...selectedDateWindow,selectedDateMatch:!selectedIsToday}]
   :(nearestUpcomingWindow?[{...nearestUpcomingWindow,isUpcoming:true}]:[]);
  const hasSelectedDateChandrashtama=Boolean(selectedDateWindow);
  const windowsHtml=windows.map(item=>{
   const segments=Array.isArray(item.segments)?item.segments:[];
   const projections=selectedPadas.map(pada=>{
    const projection=getChandrashtamaPadaProjection(starIndex,pada);
    if(!projection)return null;
    const segment=segments.find(value=>
     Number(value.nakshatraIndex)===projection.targetNakshatraIndex&&Number(value.pada)===projection.targetPada);
    return segment?{birthPada:pada,projection,segment}:null;
   }).filter(Boolean);
   const allStarProjections=birthStarPadas.map(pada=>{
    const projection=getChandrashtamaPadaProjection(starIndex,pada);
    const segment=projection&&segments.find(value=>
     Number(value.nakshatraIndex)===projection.targetNakshatraIndex&&Number(value.pada)===projection.targetPada);
    return segment?{birthPada:pada,projection,segment}:null;
   }).filter(Boolean);
   if(!allStarProjections.length)return '';
   const first=allStarProjections[0].segment;
   const last=allStarProjections[allStarProjections.length-1].segment;
   const fullRasiPeriod=localDateLabel(item.startDate)+' '+item.startTime+' – '+localDateLabel(item.endDate)+' '+item.endTime;
   const starPeriod=localDateLabel(first.startDate)+' '+first.startTime+' – '+localDateLabel(last.endDate)+' '+last.endTime;
   const padaRows=projections.map(entry=>{
    const targetStar=stars[entry.projection.targetNakshatraIndex]?.[lang]||'—';
    return '<div class="cal-chandra-pada-row" data-birth-pada="'+entry.birthPada+'" data-target-star="'+entry.projection.targetNakshatraIndex+'" data-target-pada="'+entry.projection.targetPada+'">'+
     '<strong>'+esc(birthStarName)+' · '+L('Pada ','பாதம் ')+entry.birthPada+' → '+esc(targetStar)+' · '+L('Pada ','பாதம் ')+entry.projection.targetPada+'</strong>'+
     '<span>'+esc(localDateLabel(entry.segment.startDate)+' '+entry.segment.startTime)+' – '+esc(localDateLabel(entry.segment.endDate)+' '+entry.segment.endTime)+'</span>'+
    '</div>';
   }).join('');
   return '<article class="cal-chandra-window'+(item.selectedDateMatch?' is-selected-date':(item.isUpcoming?' is-upcoming':(item.active?' is-active':'')))+'" data-period-type="'+(item.isUpcoming?'upcoming':'selected')+'" data-start-date="'+esc(item.startDate)+'" data-end-date="'+esc(item.endDate)+'">'+
    '<div class="cal-chandra-rasi-period"><small>'+L('Rasi period','ராசி காலம்')+'</small><strong>'+esc(targetName)+'</strong><span>'+esc(fullRasiPeriod)+'</span></div>'+
    '<div class="cal-chandra-star-period"><small>'+L('Birth star','ஜன்ம நட்சத்திரம்')+'</small><strong>'+esc(birthStarName)+'</strong><span>'+esc(starPeriod)+'</span></div>'+
    '<div class="cal-chandra-pada-list">'+padaRows+'</div>'+
   '</article>';
  }).join('');
  const hasChandrashtama=hasSelectedDateChandrashtama;
  const status=$('#calChandrashtamaResult');
  if(status){
   status.textContent=hasChandrashtama?L('Chandrashtama: Yes','சந்திராஷ்டமம் : உண்டு'):L('Chandrashtama: No','சந்திராஷ்டமம் : இல்லை');
   status.dataset.result=hasChandrashtama?'present':'absent';
   status.dataset.resolved='true';
   status.dataset.inputDate=String(result.requestedInputDate||'');
   status.dataset.inputTime=String(result.requestedInputTime||'');
   status.dataset.inputOffset=String(result.requestedUtcOffsetMinutes??'');
   status.dataset.inputTimezone=String(result.requestedTimezone||'');
   status.dataset.janmaRasiIndex=String(result.janmaRasiIndex??'');
   status.dataset.targetRasiIndex=String(result.chandrashtamaRasiIndex??'');
   status.dataset.requestedStartTimestamp=String(result.requestedStartTimestamp??'');
   status.dataset.requestedStartLocalDate=String(result.requestedStartLocal?.date||'');
   status.dataset.requestedStartLocalTime=String(result.requestedStartLocal?.time||'');
   status.dataset.requestedMoonLongitude=String(result.requestedStartMoonLongitude??'');
   status.dataset.scanStartMoonLongitude=String(result.scanStartMoonLongitude??'');
   status.classList.toggle('is-present',hasChandrashtama);
   status.classList.toggle('is-absent',!hasChandrashtama);
  }
  const upcomingHeading=nearestUpcomingWindow&&windowsHtml
   ?'<p class="cal-chandra-upcoming-heading">'+L('Next Chandrashtama','அடுத்த சந்திராஷ்டமம்')+'</p>'
   :'';
  return windowsHtml?'<div class="cal-chandra-windows">'+upcomingHeading+windowsHtml+'</div>':'';
 }

 function loadChandrashtamaWindows(){
  const target=$('#calChandrashtamaPeriods');
  if(!target)return;
  const request=++chandrashtamaRequest;
  const status=$('#calChandrashtamaResult');
  if(status){
   status.textContent=L('Chandrashtama:','சந்திராஷ்டமம் :');
   status.classList.remove('is-present','is-absent');
   delete status.dataset.result;
   delete status.dataset.resolved;
  }
  const janmaRasiIndex=Number(cfg.rasi),starIndex=Number(cfg.star),birthPada=Number(cfg.starPada??0);
  const selectedIsToday=selected===localNow().slice(0,10);
  const calcInput=input(selected,false,selectedTime||'12:00');
  const cacheKey=[
   calcInput.date,calcInput.time,janmaRasiIndex,
   Number(calcInput.lat).toFixed(5),Number(calcInput.lon).toFixed(5),
   Number(calcInput.utcOffsetMinutes),calcInput.timezone||'',30
  ].join('|');
  const renderResult=result=>{
   if(request!==chandrashtamaRequest||!$('#calChandrashtamaPeriods'))return;
   if(!result?.available){
    target.innerHTML='<p class="cal-note">'+esc(result?.reason||L('Chandrashtama timing unavailable.','சந்திராஷ்டம நேரம் கிடைக்கவில்லை.'))+'</p>';
    return;
   }
   target.innerHTML=chandrashtamaWindowsHtml(result,janmaRasiIndex,starIndex,birthPada,selectedIsToday);
  };
  const cached=chandrashtamaCache.get(cacheKey);
  if(cached){renderResult(cached);return;}
  target.innerHTML='';
  let pending=chandrashtamaPending.get(cacheKey);
  if(!pending){
   pending=workerCall('chandrashtama-windows',{
    ...calcInput,
    janmaRasiIndex,
    horizonDays:30
   }).then(result=>{
    chandrashtamaCache.set(cacheKey,result);
    while(chandrashtamaCache.size>12)chandrashtamaCache.delete(chandrashtamaCache.keys().next().value);
    return result;
   }).finally(()=>chandrashtamaPending.delete(cacheKey));
   chandrashtamaPending.set(cacheKey,pending);
  }
  pending.then(renderResult).catch(error=>{
   if(request!==chandrashtamaRequest||!$('#calChandrashtamaPeriods'))return;
   target.innerHTML='<p class="cal-note">'+esc(L('Chandrashtama timing unavailable: ','சந்திராஷ்டம நேரம் கிடைக்கவில்லை: ')+String(error?.message||error))+'</p>';
   console.warn('Calendar Chandrashtama window calculation unavailable.',error);
  });
 }

 function renderExtra(){if(!daily)return;const r=+cfg.rasi,n=+cfg.star,p=daily.en.p,ps=daily.en.t.planets,mo=ps.find(x=>x.name==='Moon');if(!mo)return;const moonPosition=getNakshatraPadaAtLongitude(mo.longitude);if(!moonPosition)return;const moonSign=moonPosition.signIndex,tara=((p.nakshatra.number-1-n+27)%27)%9;const taraNames=[['Janma · birth','ஜன்மம்'],['Sampat · prosperity','சம்பத்து'],['Vipat · caution','விபத்து'],['Kshema · wellbeing','க்ஷேமம்'],['Pratyak · obstacles','பிரத்தியக்கு'],['Sadhana · achievement','சாதனம்'],['Naidhana · caution','நைதனம்'],['Mitra · friendship','மித்திரம்'],['Parama Mitra · support','பரம மித்திரம்']];
 const officialHolidays=holidays(selected);
 const additionalLocalHolidays=additionalGovernmentLocalHolidays(selected);
 const governmentHolidayKeys=new Set([...officialHolidays,...additionalLocalHolidays].flatMap(nameValues).map(normaliseObservance));
  const dailyObservances=uniqueObservances([...festivalObservances(selected),...daily.events.map(event=>event.name).filter(name=>!isOffGazetteDate2027(selected,name))]).filter(name=>
   !nameValues(name).some(value=>governmentHolidayKeys.has(normaliseObservance(value))));
  const observanceTags=[
  ...officialHolidays.map(name=>({label:name[ta()?1:0]+' · '+L('Government holiday','அரசு விடுமுறை'),kind:'government'})),
  ...additionalLocalHolidays.map(name=>({label:name[ta()?1:0]+' · '+L('Government local holiday','அரசு உள்ளூர் விடுமுறை'),kind:'government'})),
  ...dailyObservances.map(name=>({label:name[ta()?1:0],kind:'observance'}))
 ];
 if(selected==='2026-04-01')observanceTags.push({label:ta()?'வங்கிக் கணக்கு ஆண்டு முடிவு · வங்கிகளுக்கு மட்டும்':'Bank annual closing · banks only',kind:'observance'});
 observanceTags.push(...bankAnnualClosing(selected).map(name=>({label:name[ta()?1:0],kind:'observance'})));
 const lunarMonth=daily.lunarMonth||p.lunarMonth||null;
 $('#calEvents').innerHTML=`<h3>${L('Festivals, vrats & holidays','பண்டிகைகள், விரதங்கள் & விடுமுறைகள்')}</h3><div class="cal-tags">${observanceTags.length?observanceTags.map(item=>`<span class="${item.kind==='government'?'cal-government-holiday':'cal-observance'}">${esc(item.label)}</span>`).join(''):L('No listed observance for this date.','இத்தேதியில் பட்டியலிட்ட சிறப்பு நாள் இல்லை.')}</div><p class="cal-holiday-source"><a href="${holidaySourceForDate(selected)}" target="_blank" rel="noopener">${L('Holiday source','விடுமுறை ஆதாரம்')}</a></p>`;
 const taraBalaHtml=`<section id="calReadings" class="cal-tara-bala-section"><div class="cal-summary"><article><h4>${L('Tara Bala','தாராபலம்')}</h4><p>${taraNames[tara][ta()?1:0]}</p><p><b>${L('Transit Moon Rasi','கோச்சார சந்திர ராசி')}:</b> ${signs[moonSign][ta()?1:0]}</p><p>${[1,3,5,7,8].includes(tara)?L('Supportive star relationship for planned efforts.','திட்டமிட்ட முயற்சிகளுக்கு ஆதரவான நட்சத்திர உறவு.'):L('Give important work extra preparation and review.','முக்கிய பணிகளில் கூடுதல் தயாரிப்பும் சரிபார்ப்பும் தேவை.')}</p></article></div></section>`;
  $('#calChandrashtamaSection').innerHTML=`<h3 class="cal-section-title">${L('Chandrashtama','சந்திராஷ்டமம்')}</h3><div class="cal-summary"><article class="cal-chandrashtama"><h4 id="calChandrashtamaResult" class="cal-chandrashtama-result">${L('Chandrashtama:','சந்திராஷ்டமம் :')}</h4><p><b>${L('Your Janma Rasi','ஜன்ம ராசி')}:</b> ${signs[r][ta()?1:0]}</p><p><b>${L('Chandrashtama Rasi','சந்திராஷ்டம ராசி')}:</b> ${signs[getChandrashtamaRasiIndex(r)][ta()?1:0]}</p><p><b>${L('Moon Nakshatra / Pada','சந்திர நட்சத்திரம் / பாதம்')}:</b> ${esc(stars[moonPosition.nakshatraIndex]?.[ta()?1:0]||'—')} · ${L('Pada ','பாதம் ')}${esc(moonPosition.pada)}</p><div id="calChandrashtamaPeriods"></div></article></div>${taraBalaHtml}`;
  loadChandrashtamaWindows();
  renderDateDetails();
  panchaPakshiPanel?.render();
 }

 const tamilCycleEn=['Prabhava','Vibhava','Shukla','Pramodoota','Prajotpatti','Angirasa','Srimukha','Bhava','Yuva','Dhata','Ishvara','Bahudhanya','Pramadi','Vikrama','Vrisha','Chitrabhanu','Svabhanu','Tarana','Parthiva','Vyaya','Sarvajit','Sarvadhari','Virodhi','Vikruti','Khara','Nandana','Vijaya','Jaya','Manmatha','Durmukhi','Hevilambi','Vilambi','Vikari','Sharvari','Plava','Shubhakrit','Shobhakrit','Krodhi','Vishvavasu','Parabhava','Plavanga','Kilaka','Saumya','Sadharana','Virodhikrit','Paridhavi','Pramadicha','Ananda','Rakshasa','Nala','Pingala','Kalayukti','Siddharthi','Raudri','Durmati','Dundubhi','Rudhirodgari','Raktakshi','Krodhana','Akshaya'];
 const tamilCycleTa=['பிரபவ','விபவ','சுக்ல','பிரமோதூத','பிரசோற்பத்தி','ஆங்கீரச','ஸ்ரீமுக','பவ','யுவ','தாது','ஈஸ்வர','வெகுதானிய','பிரமாதி','விக்கிரம','விஷு','சித்திரபானு','சுபானு','தாரண','பார்த்திப','விய','சர்வஜித்','சர்வதாரி','விரோதி','விகிருதி','கர','நந்தன','விஜய','ஜய','மன்மத','துன்முகி','ஹேவிளம்பி','விளம்பி','விகாரி','சார்வரி','பிலவ','சுபகிருது','சோபகிருது','குரோதி','விசுவாவசு','பராபவ','பிலவங்க','கீலக','சௌமிய','சாதாரண','விரோதிகிருது','பரிதாபி','பிரமாதீச','ஆனந்த','ராட்சச','நள','பிங்கள','காளயுக்தி','சித்தார்த்தி','ரௌத்திரி','துன்மதி','துந்துபி','ருத்ரோத்காரி','ரக்தாட்சி','குரோதன','அட்சய'];

 function getTamilYearName(solar,date,tamil){
  if(!solar)return '—';
  const parts=String(date||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!parts)return '—';
  const y=Number(parts[1]),m=Number(parts[2]),d=Number(parts[3]);
  const traditionalStart=(m>4||(m===4&&d>=14))?y:y-1;
  const index=((traditionalStart-1987)%60+60)%60;
  return (tamil?tamilCycleTa:tamilCycleEn)[index]||'—';
 }
 function clockMinutes(value){
  const match=String(value??'').match(/(\d{1,2}):(\d{2})/);
  return match?Number(match[1])*60+Number(match[2]):null;
 }
 function clockText(value){
  const minute=((Math.round(Number(value))%1440)+1440)%1440;
  return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
 }

 let muhurthamCatalogModulePromise=null,muhurthamPushkaraModulePromise=null,muhurthamCatalogObserver=null,muhurthamCatalogRequest=0;
 function renderMuhurthamEventCatalog(){
  const target=$('#calMuhurthamPlanner');
  if(!target)return;
  const request=++muhurthamCatalogRequest;
  muhurthamCatalogObserver?.disconnect();
  muhurthamCatalogObserver=null;
  target.setAttribute('aria-busy','true');
  target.innerHTML='<p class="cal-muhurtham-empty">'+esc(L('Muhurtham planner loads when opened…','முகூர்த்தப் பகுதி திறக்கும் போது ஏற்றப்படும்…'))+'</p>';
  const render=async()=>{
   if(request!==muhurthamCatalogRequest||!target.isConnected)return;
   try{
    const [
     {renderMuhurthamEventCatalog:renderMuhurthamEventCatalogHtml,bindMuhurthamEventCatalog},
     {getPushkaraMuhurtham}
    ]=await Promise.all([
     muhurthamCatalogModulePromise||(muhurthamCatalogModulePromise=import('./calendar-muhurtham-event-catalog.mjs?v=20261205-after-first-annual-v1')),
     muhurthamPushkaraModulePromise||(muhurthamPushkaraModulePromise=import('./calendar-muhurtham-pushkara-2026-2027.mjs?v=20261203-lagna-times-v1'))
    ]);
    if(request!==muhurthamCatalogRequest||!target.isConnected)return;
    const date=selected;
    const dayInput=input(date,false,selectedTime||'12:00');
    const profileKey=profile=>profile?JSON.stringify(profile):'base';
    const cacheKey=profile=>JSON.stringify([
     'muhurtham-v2',date,String(dayInput.time||'12:00'),Number(dayInput.lat),Number(dayInput.lon),
     Number(dayInput.utcOffsetMinutes),String(dayInput.timezone||''),profileKey(profile)
    ]);
    const contextKey=JSON.stringify([
     date,String(dayInput.time||'12:00'),Number(dayInput.lat),Number(dayInput.lon),
     Number(dayInput.utcOffsetMinutes),String(dayInput.timezone||'')
    ]);
    const initialProfile=muhurthamWeddingProfile;
    const initialKey=cacheKey(initialProfile);
    const hasInitial=muhurthamResultCache.has(initialKey);
    const initialResults=hasInitial?muhurthamResultCache.get(initialKey):null;
    const classification=classifySubhaMuhurtham({date});
    const pdfRow=getPushkaraMuhurtham(date,classification.available&&classification.isSubhaMuhurtham);
    const pdfLagnaInterval=Number.isInteger(pdfRow?.lagnaIndex)
     ?daily?.lagnaIntervals?.intervals?.find(item=>item.signIndex===pdfRow.lagnaIndex)||null
     :null;
    const pdfLagna=pdfLagnaInterval?{
     ...pdfLagnaInterval,
     lagnaName:signs[pdfLagnaInterval.signIndex]?.[ta()?1:0]||'—'
    }:null;
    target.innerHTML=renderMuhurthamEventCatalogHtml({
     date,time:String(dayInput.time||selectedTime),tamil:ta(),signs,stars,timezone:dayInput.timezone,
     utcOffsetMinutes:dayInput.utcOffsetMinutes,weddingProfile:initialProfile,contextKey,
     results:initialResults,loading:!hasInitial
    });
    bindMuhurthamEventCatalog(target,ta(),{
     signs,stars,timezone:dayInput.timezone,utcOffsetMinutes:dayInput.utcOffsetMinutes,
     weddingProfile:initialProfile,contextKey,pdfLagna,
     ...(hasInitial?{initialResults,initialProfile}:{}),
     calculate:async profile=>{
      muhurthamWeddingProfile=profile||null;
      const key=cacheKey(profile);
      if(muhurthamResultCache.has(key))return muhurthamResultCache.get(key);
      const result=await workerCall('muhurta-day',{...dayInput,profile:profile||null});
      muhurthamResultCache.set(key,result);
      while(muhurthamResultCache.size>24)muhurthamResultCache.delete(muhurthamResultCache.keys().next().value);
      return result;
     }
    });
    target.setAttribute('aria-busy','false');
   }catch(error){
    if(request!==muhurthamCatalogRequest||!target.isConnected)return;
    muhurthamCatalogModulePromise=null;
    muhurthamPushkaraModulePromise=null;
    target.setAttribute('aria-busy','false');
    target.innerHTML='<p class="cal-muhurtham-empty">'+esc(L('Muhurtham planner is unavailable.','முகூர்த்தப் பகுதி தற்போது கிடைக்கவில்லை.'))+'</p>';
    console.warn('Calendar Muhurtham catalogue could not be loaded.',error);
   }
  };
  if(typeof IntersectionObserver==='function'){
   const observer=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    observer.disconnect();
    if(muhurthamCatalogObserver===observer)muhurthamCatalogObserver=null;
    void render();
   },{rootMargin:'480px 0px'});
   muhurthamCatalogObserver=observer;
   observer.observe(target);
  }else{
   requestAnimationFrame(()=>void render());
  }
 }
 function renderMuhurtaLagna(){
  const target=$('#calMuhurtaLagna');
  if(!target||!daily)return;
  const classification=classifySubhaMuhurtham({date:selected});
  const phaseLabel=classification.available&&classification.isSubhaMuhurtham
   ? (classification.paksha==='valarpirai'
      ? L('Valarpirai','வளர்பிறை')
      : classification.paksha==='theipirai'
       ? L('Theipirai','தேய்பிறை')
       : '')
   : '';
  const verdict=classification.available
   ? (classification.isSubhaMuhurtham
      ? (classification.paksha==='valarpirai'
        ? L('Valarpirai Subha Muhurtham day','வளர்பிறை சுபமுகூர்த்த நாள்')
        : L('Theipirai Subha Muhurtham day','தேய்பிறை சுபமுகூர்த்த நாள்'))
      : L('No','இல்லை'))
   : L('Annual Muhurtham list unavailable','இந்த ஆண்டிற்கான வெளியிடப்பட்ட பட்டியல் கிடைக்கவில்லை');
  const currentLocal=localNow();
  const currentLocalKey=currentLocal.slice(0,19);
  const lagnaIntervals=Array.isArray(daily.lagnaIntervals?.intervals)?daily.lagnaIntervals.intervals:[];
  const lagnaRowsHtml=lagnaIntervals.map(item=>{
   const signName=signs[Number(item.signIndex)]?.[ta()?1:0]||'—';
   const startDate=String(item.startDate||selected),endDate=String(item.endDate||selected);
   const startLabel=(startDate===selected?'':formatDisplayDate(startDate)+' ')+String(item.startTime||'—');
   const endLabel=(endDate===selected?'':formatDisplayDate(endDate)+' ')+String(item.endTime||'—');
   const intervalStart=startDate+'T'+String(item.startTime||'00:00:00');
   const intervalEnd=endDate+'T'+String(item.endTime||'00:00:00');
   const current=selected===currentLocal.slice(0,10)&&currentLocalKey>=intervalStart&&currentLocalKey<intervalEnd;
   return '<div class="cal-lagna-time-row'+(current?' is-current':'')+'"'+(current?' aria-current="time"':'')+'><strong>'+esc(signName)+'</strong><span>'+esc(startLabel+' – '+endLabel)+'</span></div>';
  }).join('');
  const lagnaTimesHtml=lagnaRowsHtml
   ?'<div class="cal-lagna-time-list">'+lagnaRowsHtml+'</div>'
   :'<span class="cal-lagna-time-unavailable">'+L('Lagna intervals are unavailable for this location/date.','இந்த இடம் / தேதிக்கான லக்ன நேரங்களைக் கணக்கிட முடியவில்லை.')+'</span>';
  const balance=daily.solarSignRasiMana;
  let balanceLine=L('Solar-sign Rasi Mana is being calculated…','சூரிய ராசி மானம் கணக்கிடப்படுகிறது…');
  let balanceMeta='';
  if(daily.solarSignRasiManaLoaded){
   if(balance){
    const solarSign=signs[Number(balance.sunSignIndex)]?.[ta()?1:0]||'—';
    const sunrise=String(balance.sunrise||daily.en.p?.sunrise||'—');
    const n=Number(balance.balanceNazhigai??0),v=Number(balance.balanceVinazhigai??0);
    const fullN=Number(balance.fullBalanceNazhigai??0),fullV=Number(balance.fullBalanceVinazhigai??0);
    const formatDegrees=value=>{
     const total=Math.max(0,Math.round(Number(value||0)*3600));
     const degrees=Math.floor(total/3600),minutes=Math.floor(total%3600/60),seconds=total%60;
     return degrees+'°'+String(minutes).padStart(2,'0')+'′'+String(seconds).padStart(2,'0')+'″';
    };
    const sunDegreeText=formatDegrees(balance.sunriseSunDegreeInSign);
    const remainingDegreeText=formatDegrees(balance.remainingSignDegrees);
    const ingressTime=String(balance.ingressTime||'—');
    const sunrisePositionMeta=balance.sunriseMonthBoundaryApplied
     ? L('Sun at sunrise: '+sunDegreeText+' · Tamil-month start used: 0°','உதயத்தில் சூரியன்: '+sunDegreeText+' · தமிழ் மாதத் தொடக்கக் கணக்கு: 0°')
     : L('Sun at sunrise: '+sunDegreeText,'உதயத்தில் சூரியன்: '+sunDegreeText);
    balanceLine=L(
     solarSign+' Lagna balance: '+n+' na '+v+' vi',
     solarSign+' லக்ன இருப்பு: '+n+' நா '+v+' வி'
    );
    balanceMeta=L(
     'Solar ingress: '+ingressTime+' · '+sunrisePositionMeta+' · Remaining sign arc: '+remainingDegreeText+' · Full 30° Rasi Mana: '+fullN+' na '+fullV+' vi · Sunrise: '+sunrise+' · Fixed until next sunrise',
     'சூரிய பெயர்ச்சி: '+ingressTime+' · '+sunrisePositionMeta+' · மீத ராசிப் பாகை: '+remainingDegreeText+' · முழு 30° ராசி மானம்: '+fullN+' நா '+fullV+' வி · சூ.உதயம்: '+sunrise+' · அடுத்த சூ.உதயம் வரை மாறாது'
    );
   }else{
    balanceLine=L('Lagna balance is unavailable for this location/date.','இந்த ஊர் / தேதிக்கான லக்ன இருப்பைக் கணக்கிட முடியவில்லை.');
   }
  }
  // Keep the local-timings panel content when this card is refreshed by the
  // asynchronous Rasi Mana calculation; otherwise the catalog keeps a detached node.
  const localTimesHtml=target.querySelector('#calMuhurthamLocalTimes')?.innerHTML||'';
  target.innerHTML=
   '<div class="cal-muhurta-lagna-grid">'+
    '<div class="cal-muhurta-lagna-item"><small>'+L('Subha Muhurtham day','சுபமுகூர்த்த நாள்')+'</small><strong class="cal-subha-verdict '+(classification.available?(classification.isSubhaMuhurtham?'is-subha':'is-not-subha'):'is-unknown')+'">'+esc(verdict)+'</strong><span>'+esc(phaseLabel)+'</span><section class="cal-muhurtham-local-times" id="calMuhurthamLocalTimes" aria-live="polite">'+localTimesHtml+'</section></div>'+
    '<div class="cal-muhurta-lagna-item cal-muhurta-lagna-times-item"><small>'+L('Lagna Times','லக்ன நேரங்கள்')+'</small>'+lagnaTimesHtml+'</div>'+
    '<div class="cal-muhurta-lagna-item"><small>'+L('Rasi Mana Lagna Balance','ராசி மான லக்ன இருப்பு')+'</small><strong class="cal-rasi-balance-line">'+esc(balanceLine)+'</strong><span class="cal-rasi-balance-meta">'+esc(balanceMeta)+'</span></div>'+
   '</div>';
 }

 function renderDateDetails(){
  if(!daily)return;
  const p=daily.en.p,solar=p?.tamilSolar,weekday=new Date(selected+'T12:00:00Z').getUTCDay();
   const lunarMonth=daily.lunarMonth||p?.lunarMonth||null,lunarMonthName=lunarMonth?(ta()?lunarMonth.monthTa:lunarMonth.monthEn):'—';
   const selectedLunarTithiNumber=Number(daily.tithiAtSunrise);
   const selectedLunarTithiLabel=Number.isInteger(selectedLunarTithiNumber)&&selectedLunarTithiNumber>=1&&selectedLunarTithiNumber<=30?String(selectedLunarTithiNumber):'';
   const lunarMonthDisplayName=selectedLunarTithiLabel&&lunarMonthName!=='—'?selectedLunarTithiLabel+'-'+lunarMonthName:lunarMonthName;
   const lunarMonthNumberValue=lunarMonth?.status==='adhika-month'?lunarMonth.baseMonthNumber:lunarMonth?.monthNumber;
   const lunarMonthNumber=Number.isInteger(Number(lunarMonthNumberValue))&&Number(lunarMonthNumberValue)>=1&&Number(lunarMonthNumberValue)<=12?String(Number(lunarMonthNumberValue)):'—';
  const yearName=getTamilYearName(solar,selected,ta());
  const solarDay=Number(solar?.day),monthTa=solar?.monthTa||'—',monthEn=solar?.monthEn||'—';
  const tamilDate=Number.isFinite(solarDay)?String(solarDay)+' · '+(ta()?monthTa:monthEn)+' · '+yearName:'—';
  const dayStar=Number(daily.dayStar);
  const sunStar=Number(daily.sunStar);
  const dayStarName=Number.isInteger(dayStar)&&dayStar>=1&&dayStar<=27?(stars[dayStar-1]?.[ta()?1:0]||'—'):'—';
  const sunStarName=Number.isInteger(sunStar)&&sunStar>=1&&sunStar<=27?(stars[sunStar-1]?.[ta()?1:0]||'—'):'—';
  const nethiramJeevan=getNethiramJeevan(sunStar,dayStar);
  const nakshatraDirection=getNakshatraDirection(dayStar);
  const weekdayName=(ta()?['ஞாயிறு','திங்கள்','செவ்வாய்','புதன்','வியாழன்','வெள்ளி','சனி']:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'])[weekday];
  const yogaSegments=Array.isArray(daily.amirthadiYogaSegments)?daily.amirthadiYogaSegments:[];
  const dayFlags=getTamilCalendarDayFlags(solar);
  const sunrise=clockMinutes(p?.sunrise),sunset=clockMinutes(p?.sunset);
  const kariEndTime=dayFlags.kari&&sunrise!=null?clockText(sunrise+144):null;
  const priorSunset=clockMinutes(daily.previousSunset);
  const nightLength=sunrise!=null&&priorSunset!=null?sunrise+1440-priorSunset:null;
  const nightMuhurta=nightLength>0?nightLength/15:null;
  const brahma=nightMuhurta? [clockText(sunrise+1440-nightMuhurta*2),clockText(sunrise+1440-nightMuhurta)]:null;
  const daylight=sunrise!=null&&sunset!=null?(sunset-sunrise+1440)%1440:null;
  const abhijit=daylight>0?[clockText(sunrise+daylight*7/15),clockText(sunrise+daylight*8/15)]:null;
  const shool=[
   {directionEn:'West',directionTa:'மேற்கு',remedyEn:'Jaggery',remedyTa:'வெல்லம்'},
   {directionEn:'East',directionTa:'கிழக்கு',remedyEn:'Curd',remedyTa:'தயிர்'},
   {directionEn:'North',directionTa:'வடக்கு',remedyEn:'Milk',remedyTa:'பால்'},
   {directionEn:'North',directionTa:'வடக்கு',remedyEn:'Milk',remedyTa:'பால்'},
   {directionEn:'South',directionTa:'தெற்கு',remedyEn:'Sesame oil',remedyTa:'தைலம்'},
   {directionEn:'West',directionTa:'மேற்கு',remedyEn:'Jaggery',remedyTa:'வெல்லம்'},
   {directionEn:'East',directionTa:'கிழக்கு',remedyEn:'Curd',remedyTa:'தயிர்'}
  ][weekday];
  const yogaBoundaryLabel=value=>{
   const match=String(value??'').match(/^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}:\d{2})$/);
   if(!match)return String(value??'—');
   const boundaryDate=match[3]+'-'+match[2]+'-'+match[1];
   return match[4]+(boundaryDate===selected?'':' ('+match[1]+'/'+match[2]+')');
  };
  const thyajyamIntervals=Array.isArray(daily.thyajyamIntervals)?daily.thyajyamIntervals:[];
  const thyajyamBoundaryLabel=value=>{
   const match=String(value??'').match(/^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}:\d{2})$/);
   if(!match)return String(value??'—');
   const boundaryDate=match[3]+'-'+match[2]+'-'+match[1];
   return match[4]+(boundaryDate===selected?'':' ('+match[1]+'/'+match[2]+')');
  };
  const thyajyamHtml=daily.thyajyamAvailable?thyajyamIntervals.length?thyajyamIntervals.map(item=>{
   const starName=stars[Number(item.nakshatraNumber)-1]?.[ta()?1:0]||'—';
   return '<div class="cal-yoga-segment is-inauspicious"><div class="cal-yoga-segment-info"><strong>'+esc(starName)+'</strong><small>'+L('Avoid this 4-ghati period','இந்த 4 நாழிகை காலத்தைத் தவிர்க்கவும்')+'</small></div><span class="cal-yoga-segment-time">'+esc(thyajyamBoundaryLabel(item.start)+' – '+thyajyamBoundaryLabel(item.end))+'</span></div>';
  }).join(''):'<small>'+L('No Thyajyam period overlaps this local sunrise day.','இந்த உள்ளூர் சூரிய உதய நாளில் தியாஜ்ய நேரம் இல்லை.')+'</small>':'<small>'+L('Thyajyam timing unavailable.','தியாஜ்ய நேரத்தைக் கணக்கிட முடியவில்லை.')+'</small>';
  const ahas=daily.ahasNazhigai;
  const ahasText=ahas?.available?String(ahas.nazhigai)+' '+L('Nazhigai','நாழி')+' '+String(ahas.vinazhigai)+' '+L('Vinazhigai','விநாழிகை')+' '+String(ahas.tharparai??0)+' '+L('Tharparai','தற்பரை'):'—';
  const ratri=daily.ratriNazhigai;
  const ratriText=ratri?.available?String(ratri.nazhigai)+' '+L('Nazhigai','நாழி')+' '+String(ratri.vinazhigai)+' '+L('Vinazhigai','விநாழிகை')+' '+String(ratri.tharparai??0)+' '+L('Tharparai','தற்பரை'):'—';
  const dinantham=daily.dinantham;
  const dinanthamText=dinantham?.available?String(dinantham.time||'—'):'—';
  const panchangRows=[...($('#calPanchangSource')?.querySelectorAll('.panchang-data-table tbody tr')||[])];
  const panchangYogaRow=panchangRows.find(row=>/^(Yoga|யோகம்|Namah Yoga|நாம யோகம்)$/i.test(row.cells?.[0]?.textContent?.trim()||''));
  if(panchangYogaRow){
   panchangYogaRow.cells[0].textContent=L('Namah Yoga','நாம யோகம்');
  }
  const panchangDetailsHtml=panchangRows
   .filter(row=>row.cells?.[0]?.textContent?.trim()!==L('Date','தேதி'))
   .map(row=>{
    const label=row.cells?.[0]?.textContent?.trim()||'';
    if(!label)return '';
    const primary=row.classList.contains('smv-calendar-primary-result-row')?' is-primary':'';
    const yogaLabel=/^(Namah Yoga|நாம யோகம்)$/i.test(label)?' cal-name-yoga-label':'';
    return '<article class="cal-panchang-detail-item smv-css-island'+primary+'"><small class="cal-panchang-detail-label'+yogaLabel+'">'+esc(label)+'</small><strong>'+(row.cells?.[1]?.innerHTML||'—')+'</strong></article>';
   }).join('');
  const panchangActivitiesHtml=renderPanchangActivities({date:selected,time:formatDisplayTime(selectedTime),p:(ta()?daily.ta.p:daily.en.p)||p,tamil:ta()});
  const panchangActivitiesTarget=$('#calPanchangActivities');if(panchangActivitiesTarget)panchangActivitiesTarget.innerHTML=panchangActivitiesHtml;
  const yogaReferenceHtml='<small class="cal-yoga-reference">'+L('Sunrise star: ','உதய நட்சத்திரம்: ')+dayStarName+(Number.isInteger(dayStar)?' ('+dayStar+')':'')+'</small>';
  const yogaCardsHtml=yogaSegments.length?yogaSegments.map(segment=>{
   const yogaName=ta()?segment.ta:segment.en;
   const starName=stars[Number(segment.nakshatraNumber)-1]?.[ta()?1:0]||'—';
   const result=ta()?segment.resultTa:segment.resultEn;
   const tone=segment.bad?'is-inauspicious':segment.key==='unknown'?'is-unknown':'is-auspicious';
   const range=yogaBoundaryLabel(segment.start)+' – '+yogaBoundaryLabel(segment.end);
   return '<article class="cal-day-yoga-card cal-amirthadi-yoga-card '+tone+'"><div class="cal-yoga-segment '+tone+'"><div class="cal-yoga-segment-info"><strong>'+esc(yogaName)+'</strong><small>'+esc(starName)+' · '+esc(result)+'</small></div><span class="cal-yoga-segment-time">'+esc(range)+'</span>'+(segment===yogaSegments[0]?yogaReferenceHtml:'')+'</div></article>';
  }).join(''):'<article class="cal-day-yoga-card cal-amirthadi-yoga-card is-unknown"><div class="cal-yoga-segment is-unknown"><div class="cal-yoga-segment-info"><strong>'+L('Unavailable','கிடைக்கவில்லை')+'</strong><small>'+L('Nakshatra interval data is unavailable.','நட்சத்திர நேரத் தரவு கிடைக்கவில்லை.')+'</small></div>'+yogaReferenceHtml+'</div></article>';
  $('#calDateDetailsExtra').innerHTML=
   '<div class="cal-details-summary">'+
    '<article class="cal-tamil-date-card"><small>'+L('Tamil date · month · year','தமிழ் தேதி · மாதம் · ஆண்டு')+'</small><strong>'+esc(tamilDate)+'</strong><span>'+esc((ta()?monthTa:monthEn)+' · '+yearName)+'</span></article>'+
    '<article class="cal-lunar-date-card"><small>'+L('Amanta lunar month','அமாந்த சந்திர மாதம்')+'</small><strong>'+esc(lunarMonthDisplayName)+'</strong><span>'+L('Lunar month number','சந்திர மாத எண்')+' · '+esc(lunarMonthNumber)+'</span></article>'+
    '<div class="cal-day-yoga-cards" data-yoga-count="'+yogaSegments.length+'">'+yogaCardsHtml+'</div>'+
    '<div class="cal-panchang-detail-grid" role="group" aria-label="'+L('Daily Panchang details','தினசரி பஞ்சாங்க விவரங்கள்')+'">'+panchangDetailsHtml+'</div>'+
    '<article class="cal-day-yoga-card cal-thyajyam-card is-inauspicious"><small>'+L('Nakshatra Thyajyam','நட்சத்திர தியாஜ்யம்')+'</small><div class="cal-yoga-segments">'+thyajyamHtml+'</div></article>'+
    '<article class="cal-muhurta-card"><small>'+L('Ahas : Day length','அகஸ் :- பகல் மானம்')+'</small><strong>'+esc(ahasText)+'</strong><span>'+L('Sunrise: ','சூரிய உதயம்: ')+(ahas?.sunrise||'—')+' · '+L('Sunset: ','சூரிய அஸ்தமனம்: ')+(ahas?.sunset||'—')+'</span></article>'+
    '<article class="cal-muhurta-card"><small>'+L('Ahas : Night length','அகஸ் :- இரவு மானம்')+'</small><strong>'+esc(ratriText)+'</strong><span>'+L('Sunset: ','சூரிய அஸ்தமனம்: ')+(p?.sunset||'—')+' · '+L('Next sunrise: ','மறுநாள் சூரிய உதயம்: ')+(daily.nextSunrise||'—')+'</span></article>'+
    '<article class="cal-muhurta-card"><small>'+L('Dinantham / Night reference','தினாந்தம் (இரவு)')+'</small><strong>'+esc(dinanthamText)+'</strong><span>'+L('Midpoint of the third night yama','இரவு மூன்றாம் யாமத்தின் நடுப்புள்ளி')+'</span></article>'+
    '<article class="cal-muhurta-card"><small>'+L('Nethiram','நேத்திரம்')+'</small><strong>'+esc(nethiramJeevan.available?String(nethiramJeevan.nethiram):'—')+'</strong><span>'+L('Sun star: ','சூரிய நட்சத்திரம்: ')+esc(sunStarName)+' · '+L('Day star at sunrise: ','உதய நட்சத்திரம்: ')+esc(dayStarName)+'</span></article>'+
    '<article class="cal-muhurta-card"><small>'+L('Jeevan','ஜீவன்')+'</small><strong>'+esc(nethiramJeevan.available?String(nethiramJeevan.jeevan):'—')+'</strong><span>'+L('Calculated from the Sun and sunrise Nakshatras','சூரிய மற்றும் உதய நட்சத்திர அடிப்படையில்')+'</span></article>'+
    '<article class="cal-muhurta-card"><small>'+L('Nakshatra day direction','நட்சத்திர நோக்கு நாள்')+'</small><strong>'+esc(nakshatraDirection.available?(nakshatraDirection.symbol+' '+(ta()?nakshatraDirection.ta:nakshatraDirection.en)):'—')+'</strong><span>'+esc(dayStarName)+'</span></article>'+
    '<article class="cal-muhurta-card"><small>'+L('Brahma Muhurtham','பிரம்ம முகூர்த்தம்')+'</small><strong>'+(brahma?brahma.join(' – '):'—')+'</strong><span>'+L('14th of 15 equal parts of the preceding night','முந்தைய இரவின் 15 சம முகூர்த்தங்களில் 14-வது')+'</span></article>'+
    '<article class="cal-day-flags-card"><div class="cal-day-flags"><div class="cal-day-flag '+(!dayFlags.available?'is-unknown':dayFlags.kari?'is-marked':'is-clear')+'"><small>'+L('Kari Naal','கரி நாள்')+'</small><strong>'+(!dayFlags.available?'—':dayFlags.kari?L('Yes','உள்ளது'):L('No','இல்லை'))+'</strong>'+(dayFlags.kari?'<small>'+L('Monthly Tyajyam ends ','மாதத் தியாஜ்ய முடிவு ')+esc(kariEndTime||'—')+'</small>':'')+'</div><div class="cal-day-flag '+(!dayFlags.thaniyaAvailable?'is-unknown':dayFlags.thaniya?'is-marked':'is-clear')+'"><small>'+L('Thaniya Naal','தனிய நாள்')+'</small><strong>'+(!dayFlags.thaniyaAvailable?'—':dayFlags.thaniya?L('Yes','உள்ளது'):L('No','இல்லை'))+'</strong><small>'+L('Sri Thanigai calculation','ஸ்ரீ தணிகை கணிதம்')+'</small></div></div></article>' +
    '<article class="cal-muhurta-card"><small>'+L('Abhijit Muhurtham','அபிஜித் முகூர்த்தம்')+'</small><strong>'+(abhijit?abhijit.join(' – '):'—')+'</strong><span>'+L('The 8th of 15 equal daytime Muhurtas','பகல் நேரத்தின் 15 சம முகூர்த்தங்களில் 8-வது')+'</span></article>' +
    '<article class="cal-shoolam-card"><div class="cal-shoolam-main"><small>'+L('Travel Shoolam','பயண சூலம்')+'</small><strong>'+(ta()?shool.directionTa:shool.directionEn)+'</strong><span>'+L('Pariharam','பரிகாரம்')+': '+(ta()?shool.remedyTa:shool.remedyEn)+'</span></div></article>' +
   '</div>';


  renderMuhurtaLagna();
 }


 function renderShaniGochara(){
  const root=$('#calDaily');
  const request=++shaniGocharaRequest;
  host.querySelector('#calShaniGocharaCard')?.remove();
  if(!root||!root.querySelector('.transit-card'))return;
  const card=document.createElement('section');
  card.id='calShaniGocharaCard';
  card.className='cal-shani-gochara-card smv-css-island';
  card.classList.toggle('is-english',!ta());
  card.setAttribute('aria-live','polite');
  card.setAttribute('aria-busy','true');
  card.innerHTML='<h3>'+esc(L('Saturn Transit Periods','சனி கோச்சாரக் காலங்கள்'))+'</h3><p class="cal-shani-gochara-loading">'+esc(L('Calculating Saturn transit…','சனி கோச்சாரம் கணக்கிடப்படுகிறது…'))+'</p>';
  root.after(card);
  const requestedDate=selected,requestedTime=selectedTime,requestedLang=ta();
  let requestInput;
  try{requestInput=input(requestedDate,false,requestedTime||'12:00:00');}
  catch(error){
   card.innerHTML='<h3>'+esc(L('Saturn Transit Periods','சனி கோச்சாரக் காலங்கள்'))+'</h3><p class="cal-note">'+esc(L('Saturn transit calculation is unavailable for this date or timezone.','இந்த தேதி அல்லது நேர மண்டலத்திற்கு சனி கோச்சாரக் கணக்கீடு கிடைக்கவில்லை.'))+'</p>';
   card.setAttribute('aria-busy','false');return;
  }
  void workerCall('shani-gochara',requestInput).then(data=>{
   if(request!==shaniGocharaRequest||!card.isConnected||selected!==requestedDate||selectedTime!==requestedTime||ta()!==requestedLang)return;
   if(!data?.available)throw new Error('Saturn transit result is unavailable.');
   const dateTime=point=>point
    ?formatDisplayDate(point.date)+' '+formatDisplayTime(point.time)
    :'—';
   const rasiRows=(data.affectedJanmaRasis||[]).map(item=>{
    const sign=signs[item.janmaRasiIndex]?.[ta()?1:0]||'—';
    const name=ta()?item.tamil:item.english;
    return '<div class="cal-shani-gochara-row"><strong>'+esc(sign)+'</strong><span>'+esc(name)+'</span><small>'+esc(ta()?'ஜென்ம ராசி':'Janma Rasi')+'</small></div>';
   }).join('');
   const transitSign=ta()?data.transitRasiTamil:data.transitRasiEnglish;
   const motion=ta()?(data.retrograde?'வக்கிரம்':'நேர்கதி'):(data.retrograde?'Retrograde':'Direct');
   const period=data.period||{};
   card.innerHTML='<h3>'+esc(L('Saturn Transit Periods','சனி கோச்சாரக் காலங்கள்'))+'</h3>'+
    '<p class="cal-shani-gochara-position"><b>'+esc(L('Saturn in','சனி இருக்கும் ராசி'))+': '+esc(transitSign||'—')+'</b> · '+esc(motion)+'</p>'+
    '<p class="cal-shani-gochara-range"><span>'+esc(L('Transit start','நுழைவு'))+'</span><strong>'+esc(dateTime(period.start))+'</strong><span class="cal-shani-gochara-arrow">→</span><span>'+esc(L('Transit end','வெளியேற்றம்'))+'</span><strong>'+esc(dateTime(period.end))+'</strong></p>'+
    '<div class="cal-shani-gochara-list">'+rasiRows+'</div>';
   card.setAttribute('aria-busy','false');
  }).catch(error=>{
   if(request!==shaniGocharaRequest||!card.isConnected||selected!==requestedDate)return;
   card.innerHTML='<h3>'+esc(L('Saturn Transit Periods','சனி கோச்சாரக் காலங்கள்'))+'</h3><p class="cal-note">'+esc(L('Saturn transit calculation is unavailable.','சனி கோச்சாரக் கணக்கீடு தற்போது கிடைக்கவில்லை.'))+'</p>';
   card.setAttribute('aria-busy','false');
   console.warn('Calendar Shani Gochara calculation unavailable.',error);
  });
 }
 function renderAnnualGrahaPeriods(){
  const root=$('#calDaily');
  const request=++annualGrahaPeriodsRequest;
  annualGrahaPeriodsObserver?.disconnect();
  annualGrahaPeriodsObserver=null;
  host.querySelector('#calGrahaPeriodCard')?.remove();
  if(!root||!root.querySelector('.transit-card'))return;

  const title=ta()?'ஐந்து கிரகங்களின் வக்ரம் மற்றும் அஸ்தமன காலங்கள்':'Five Planet Retrograde and Combustion Periods';
  const card=document.createElement('section');
  card.id='calGrahaPeriodCard';
  card.className='cal-graha-period-card smv-css-island';
  card.setAttribute('aria-label',title);
  card.setAttribute('aria-busy','true');
  card.innerHTML='<p class="cal-graha-period-year">'+esc(L('Loading annual planetary periods…','வருடாந்திர கிரக நிலைகள் ஏற்றப்படுகின்றன…'))+'</p>';
  const shaniCard=host.querySelector('#calShaniGocharaCard');
  if(shaniCard)shaniCard.after(card);else root.after(card);

  const render=async()=>{
   if(request!==annualGrahaPeriodsRequest||!card.isConnected)return;
   try{
    const {TAMIL_GRAHA_PLANETS,TAMIL_GRAHA_TYPES,TAMIL_GRAHA_YEAR_DATA}=await
      (annualGrahaPeriodsDataPromise||(annualGrahaPeriodsDataPromise=import('./calendar-graha-periods-data.mjs')));
    if(request!==annualGrahaPeriodsRequest||!card.isConnected)return;
    const day=String(selected||'');
    let year=TAMIL_GRAHA_YEAR_DATA.find(item=>{
     const start=String(item[3]||'').slice(0,10),end=String(item[4]||'').slice(0,10);
     return day>=start&&day<end;
    });
    if(!year){
     // Outside the legacy 1800–2399 reference table, derive this Tamil year
     // directly from the shared Swiss Ephemeris worker (same code as Native).
     const calculated=await workerCall('graha-periods-year',{date:day});
     year=calculated?.year||null;
    }
    if(request!==annualGrahaPeriodsRequest||!card.isConnected)return;
    if(!year){
     card.innerHTML='<p class="cal-graha-period-year">'+esc(L('Annual planetary periods are unavailable for this date.','இந்தத் தேதிக்கான வருடாந்திர கிரக நிலைகளைக் கணக்கிட முடியவில்லை.'))+'</p>';
     card.setAttribute('aria-busy','false');return;
    }
    const planetEnglish=['Mars','Mercury','Jupiter','Venus','Saturn'];
    const dateText=value=>{
     const raw=String(value||'');
     return raw.length>=10?raw.slice(8,10)+'-'+raw.slice(5,7)+'-'+raw.slice(0,4):'—';
    };
    const timeText=value=>String(value||'').slice(11,16)||'—';
    const renderPeriods=(planet,type)=>{
     const events=year[5].filter(event=>event[0]===planet&&event[1]===type);
     if(!events.length)return '<p class="cal-graha-period-empty">—</p>';
     return '<ol class="cal-graha-period-events">'+events.map(event=>{
      const start=String(event[2]||''),end=String(event[3]||'');
      return '<li class="cal-graha-period-event"><span class="cal-graha-period-start">'+
       (ta()?'தொடக்கம்: ':'Start: ')+dateText(start)+' · '+timeText(start)+
       '</span><span class="cal-graha-period-separator"> → </span><span class="cal-graha-period-end">'+
       (ta()?'முடிவு: ':'End: ')+dateText(end)+' · '+timeText(end)+
       '</span></li>';
     }).join('')+'</ol>';
    };
    const planets=TAMIL_GRAHA_PLANETS.map((name,index)=>{
     const displayName=ta()?name:planetEnglish[index];
     const periods=TAMIL_GRAHA_TYPES.map((type,typeIndex)=>
      '<section class="cal-graha-period-type"><h5>'+esc(ta()?type:['Retrograde','Combustion'][typeIndex])+'</h5>'+
      renderPeriods(index,typeIndex)+'</section>'
     ).join('');
     return '<section class="cal-graha-planet"><h4 class="cal-graha-planet-name">'+esc(displayName)+'</h4>'+
      '<div class="cal-graha-planet-periods">'+periods+'</div></section>';
    }).join('');
    const yearLabel=ta()?year[0]+' '+year[1]+' ஆண்டு':year[0]+' '+year[2]+' Year';
    const coverageNotice=Number(year[0])<600
     ?'<p class="cal-graha-period-year">'+esc(L(
       'The 600 CE edge is clipped to the first verified Swiss Ephemeris instant: '+dateText(year[3])+' '+timeText(year[3])+' IST. Earlier intervals are not estimated.',
       'கி.பி. 600 தொடக்க எல்லையில் Swiss Ephemeris தரவு '+dateText(year[3])+' '+timeText(year[3])+' IST முதல் உறுதியாகக் கிடைக்கிறது; அதற்கு முந்தைய நேரங்கள் கணிக்கப்படவில்லை.'))+'</p>'
     :'';
    card.innerHTML='<h3>'+esc(title)+'</h3><p class="cal-graha-period-year">'+esc(yearLabel)+'</p>'+coverageNotice+'<div class="cal-graha-period-planets">'+planets+'</div>';
    card.setAttribute('aria-busy','false');
   }catch(error){
    if(request!==annualGrahaPeriodsRequest||!card.isConnected)return;
    annualGrahaPeriodsDataPromise=null;
    card.innerHTML='<p class="cal-graha-period-year">'+esc(L('Annual planetary periods are unavailable.','வருடாந்திர கிரக நிலைகள் தற்போது கிடைக்கவில்லை.'))+'</p>';
    card.setAttribute('aria-busy','false');
    console.warn('Calendar annual Graha periods could not be loaded.',error);
   }
  };

  if(typeof IntersectionObserver==='function'){
   const observer=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    observer.disconnect();
    if(annualGrahaPeriodsObserver===observer)annualGrahaPeriodsObserver=null;
    void render();
   },{rootMargin:'320px 0px'});
   annualGrahaPeriodsObserver=observer;
   observer.observe(card);
  }else{
   requestAnimationFrame(()=>void render());
  }
 }
 function applyLiveSelectors(source=daily?.en?.p){
  if(!liveMode||!source)return false;
  const p=source;
  const transitMoon=daily?.en?.t?.planets?.find(planet=>String(planet?.name||'').toLowerCase()==='moon');
  const moonPosition=Number.isFinite(Number(transitMoon?.longitude))
   ?getNakshatraPadaAtLongitude(Number(transitMoon.longitude)):null;
  const moonSign=String(p.moonSign||'');
  const nakName=String(p.nakshatra?.name||'');
  const rasiFromLongitude=Number(p.moonRasiIndex);
  const starFromLongitude=Number(p.nakshatraIndex);
  const padaFromLongitude=Number(p.nakshatraPada);
  const rasiIndex=Number.isInteger(rasiFromLongitude)&&rasiFromLongitude>=0&&rasiFromLongitude<12
   ?rasiFromLongitude
   :(moonPosition?.signIndex??signs.findIndex(x=>String(x[0]).toLowerCase()===moonSign.toLowerCase()));
  const starIndex=Number.isInteger(starFromLongitude)&&starFromLongitude>=0&&starFromLongitude<27
   ?starFromLongitude
   :(moonPosition?.nakshatraIndex??stars.findIndex(x=>String(x[0]).toLowerCase()===nakName.toLowerCase()));
  const pada=Number.isInteger(padaFromLongitude)&&padaFromLongitude>=1&&padaFromLongitude<=4
   ?padaFromLongitude:Number(p.nakshatra?.pada??moonPosition?.pada);
  if(rasiIndex<0||starIndex<0||!Number.isInteger(pada)||pada<1||pada>4)return false;
  cfg.rasi=rasiIndex;cfg.star=starIndex;cfg.starPada=pada;
  syncBirthSelectors();
  if(Number(cfg.rasi)!==rasiIndex||Number(cfg.star)!==starIndex||Number(cfg.starPada)!==pada)return false;
  storage.set(cfg);
  return true;
 }
 function applySelectedDateTimeSelectors(source=daily?.en?.p){
  if(liveMode||!source)return false;
  const p=source;
  const transitMoon=daily?.en?.t?.planets?.find(planet=>String(planet?.name||'').toLowerCase()==='moon');
  const moonPosition=Number.isFinite(Number(transitMoon?.longitude))
   ?getNakshatraPadaAtLongitude(Number(transitMoon.longitude)):null;
  const moonSign=String(p.moonSign||'');
  const nakName=String(p.nakshatra?.name||'');
  const rasiFromLongitude=Number(p.moonRasiIndex);
  const starFromLongitude=Number(p.nakshatraIndex);
  const padaFromLongitude=Number(p.nakshatraPada);
  const rasiIndex=Number.isInteger(rasiFromLongitude)&&rasiFromLongitude>=0&&rasiFromLongitude<12
   ?rasiFromLongitude
   :(moonPosition?.signIndex??signs.findIndex(x=>String(x[0]).toLowerCase()===moonSign.toLowerCase()));
  const starIndex=Number.isInteger(starFromLongitude)&&starFromLongitude>=0&&starFromLongitude<27
   ?starFromLongitude
   :(moonPosition?.nakshatraIndex??stars.findIndex(x=>String(x[0]).toLowerCase()===nakName.toLowerCase()));
  const pada=Number.isInteger(padaFromLongitude)&&padaFromLongitude>=1&&padaFromLongitude<=4
   ?padaFromLongitude:Number(p.nakshatra?.pada??moonPosition?.pada);
  if(rasiIndex<0||starIndex<0||!Number.isInteger(pada)||pada<1||pada>4)return false;
  cfg.rasi=rasiIndex;cfg.star=starIndex;cfg.starPada=pada;
  syncBirthSelectors();
  if(Number(cfg.rasi)!==rasiIndex||Number(cfg.star)!==starIndex||Number(cfg.starPada)!==pada)return false;
  storage.set(cfg);
  return true;
 }
  function renderDaily(){if(!daily)return;const lang=ta()?'ta':'en';const selectedMinute=clockMinutes(selectedTime),sunrise=clockMinutes(daily.en.p.sunrise),beforeSunrise=selectedMinute!==null&&sunrise!==null&&selectedMinute<sunrise,horaOverride=beforeSunrise?daily.en.previousNight:null;renderTransitPanchang(daily[lang].t,daily[lang].p,lang,'calDaily',horaOverride);
 // Calendar localisation is isolated from the stored horoscope and never recalculates it.
 const dict=new Map([...signs,...stars,...planets,...[['Transit Chart','கோச்சாரக் கட்டம்'],['Transit Planetary Positions','கோச்சார கிரக நிலைகள்'],['Planet','கிரகம்'],['Rasi','ராசி'],['Degree','பாகை'],['Nakshatra','நட்சத்திரம்'],['Pada','பாதம்'],['Status','நிலை'],['Retrograde','வக்கிரம்'],['Direct','நேர்கதி'],['Asc','லக்'],['Su','சூ'],['Mo','சந்'],['Ma','செ'],['Me','பு'],['Ju','கு'],['Ve','சு'],['Sa','சனி'],['Ra(R)','ரா(R)'],['Ke(R)','கே(R)']]]);
 if(ta()){for(const [a,b] of [['Su','சூ'],['Mo','சந்'],['Ma','செ'],['Me','பு'],['Ju','கு'],['Ve','சு'],['Sa','சனி']])dict.set(a+'(R)',b+'(R)');for(const root of [$('#calDaily'),$('#calPanchangSource')]){if(!root)continue;const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const node=walker.currentNode;node.textContent=node.textContent.replace('Transit தேதி/நேரம்:','கோச்சார தேதி/நேரம்:').replace(/\bto\b/g,'முதல்');for(const [en,tamil]of dict)if(node.textContent.trim()===en||node.textContent.trim()==='🪐 '+en){node.textContent=node.textContent.replace(en,tamil);break}}}}
 if(liveMode)applyLiveSelectors();else applySelectedDateTimeSelectors();renderAnnualGrahaPeriods();updateHora();renderShaniGochara();renderExtra();renderMuhurthamEventCatalog();if(month&&monthKey===selected.slice(0,7))renderMonth();
 }
 function updateHora(){
  if(!daily)return;
  const now=localNow(),today=now.slice(0,10),min=+now.slice(11,13)*60+ +now.slice(14,16);
  const p=daily.en.p;
  const minuteOf=value=>{const m=String(value??'').match(/^(\d{1,2}):(\d{2})/);return m?Number(m[1])*60+Number(m[2]):null;};
  const sunrise=minuteOf(p.sunrise),beforeSunrise=selected===today&&sunrise!==null&&min<sunrise;
  const horaP=beforeSunrise&&daily.en.previousNight?daily.en.previousNight:p;
  const sunset=minuteOf(horaP.sunset)??0,timelineMinute=beforeSunrise?min+1440:min;
  const lord={Sunday:'Sun',Monday:'Moon',Tuesday:'Mars',Wednesday:'Mercury',Thursday:'Jupiter',Friday:'Venus',Saturday:'Saturn'}[horaP.vara];
  $('#calDaily').querySelectorAll('.hora-time').forEach((td,i)=>{
   const h=horaP.hora[i];if(!h)return;
   let a=Number(h.start),b=Number(h.end);
   if(i>=12&&a<sunset)a+=1440;
   if(b<=a)b+=1440;
   const current=selected===today&&timelineMinute>=a&&timelineMinute<b;
   const green=['Mercury','Jupiter','Venus'].includes(h.planetEn)||(h.planetEn==='Moon'&&horaP.tithi.number<=15);
   td.className='hora-time smv-calendar-neutral-time'+(h.planetEn===lord?' smv-hora-bright-'+(green?'green':'red'):current?' smv-hora-current-'+(green?'green':'red'):'');
   td.closest('tr').classList.toggle('cal-current-hora',current);
   td.setAttribute('aria-label',`${h.range}${current?L(' · Current Hora',' · தற்போதைய ஹோரை'):''}`);
  });
 }
 function ensureMonth(key){
  const monthInput=input(key+'-01',false);
  const cacheKey=monthCacheKey(key,monthInput.utcOffsetMinutes);
  if(month&&monthKey===key&&hasSunriseTithiNumbers(month)){
   if(pendingMonthCacheKey&&pendingMonthCacheKey!==cacheKey){
    monthRequest++;pendingMonthCacheKey='';pendingMonthPromise=null;renderMonth();
   }
   return Promise.resolve(month);
  }
  if(month&&monthKey===key){month=null;monthKey='';}
  if(pendingMonthCacheKey===cacheKey&&pendingMonthPromise)return pendingMonthPromise;
  const cached=monthCache.get(cacheKey);
  if(cached&&hasSunriseTithiNumbers(cached)){
   monthRequest++;pendingMonthCacheKey='';pendingMonthPromise=null;
   month=cached;monthKey=key;renderMonth();return Promise.resolve(cached);
  }
  if(cached)monthCache.delete(cacheKey);
  const request=++monthRequest,pendingKey=cacheKey,target=$('#calMonth');
  pendingMonthCacheKey=cacheKey;
  target.setAttribute('aria-busy','true');
  target.textContent=L('Loading monthly calendar…','மாத நாட்காட்டி தயாராகிறது…');
  const promise=(async()=>{
   const persisted=await readPersistentMonth(cacheKey);
   if(request!==monthRequest)return null;
   if(persisted&&hasSunriseTithiNumbers(persisted)){
    rememberMonth(cacheKey,persisted,false);
    month=persisted;monthKey=key;renderMonth();
    return persisted;
   }
   const result=await monthWorkerCall('month',monthInput,progress=>{
    if(request!==monthRequest)return;
    if(progress?.phase==='init')target.textContent=L('Preparing monthly calendar…','மாத நாட்காட்டி கணக்கீடு தயாராகிறது…');
    else if(progress?.phase==='days'){
     const completed=Math.max(0,Number(progress.completed)||0),total=Math.max(0,Number(progress.total)||0);
     target.textContent=L('Loading monthly calendar…','மாத நாட்காட்டி தயாராகிறது…')+(total?' '+completed+'/'+total:'');
    }else if(progress?.phase==='solar')target.textContent=L('Resolving Tamil solar-month dates…','தமிழ் சூரிய மாதத் தேதிகள் கணக்கிடப்படுகின்றன…');
   });
   if(request!==monthRequest)return null;
   month=result;monthKey=key;await rememberMonth(cacheKey,result,true);renderMonth();
   return result;
  })().catch(error=>{
   if(request===monthRequest){
    target.removeAttribute('aria-busy');
    target.textContent=L('Unable to load the monthly calendar.','மாத நாட்காட்டியை ஏற்ற முடியவில்லை.')+'\\n'+L('Technical detail: ','தொழில்நுட்பப் பிழை: ')+String(error?.message||error).slice(0,600);
    pendingMonthCacheKey='';pendingMonthPromise=null;
    console.error(error);
   }
   return null;
  }).finally(()=>{
   if(request===monthRequest){
    $('#calMonth').removeAttribute('aria-busy');
    if(pendingMonthCacheKey===pendingKey){pendingMonthCacheKey='';pendingMonthPromise=null;}
   }
  });
  pendingMonthPromise=promise;
  return promise;
 }
 async function load(anchor=null){
  const liveNow=liveMode?localNow():null;
  if(liveNow){
   selected=liveNow.slice(0,10);
   selectedTime=liveNow.slice(11,19);
   const dateControl=$('#calDate'),timeControl=$('#calTime');
   if(dateControl)dateControl.value=formatDisplayDate(selected);
   if(timeControl){timeControl.value=formatDisplayTime(selectedTime).split(' ')[0];$('#calTimePeriod').value=formatDisplayTime(selectedTime).split(' ')[1];timeControl.disabled=false;}
  }
  const request=++dayRequest,requestedDate=selected,key=selected.slice(0,7);liveSelectorRequest++;
  // Live mode follows the current local clock. A newly selected manual date is a sunrise snapshot.
  let initialTime=liveMode?selectedTime:(selectedTime||'');
  daily=null;
  host.setAttribute('aria-busy','true');
  $('#calStatus').textContent=L('Calculating Panchang, Hora and transits…','பஞ்சாங்கம், ஹோரை மற்றும் கோச்சாரக் கணக்கீடு நடைபெறுகிறது…');
  try{
   const dayInput=input(requestedDate,true,initialTime||'12:00');
   if(request!==dayRequest)return;
   if(!liveMode&&!initialTime){
    const sunrise=await workerCall('sunrise',dayInput);
    if(request!==dayRequest)return;
    initialTime=/^\d{2}:\d{2}(?::\d{2})?$/.test(String(sunrise||''))?String(sunrise):'12:00:00';
    selectedTime=initialTime;
    dayInput.time=initialTime;
   }else{
    selectedTime=initialTime;
   }
   // Complete and render the daily Panchang before scheduling the expensive
   // month scan on this same Worker/WASM instance. Worker message handlers are
   // async, so merely posting the day message first does not serialize work.
   const resultDay=await workerCall('day',dayInput);
   if(request!==dayRequest)return;
   daily=resultDay;
   const timeControl=$('#calTime');
   if(timeControl){timeControl.value=formatDisplayTime(initialTime).split(' ')[0];$('#calTimePeriod').value=formatDisplayTime(initialTime).split(' ')[1];timeControl.disabled=false;}
   $('#calStatus').textContent=`${cfg.place} · ${formatDisplayDate(requestedDate)} · ${daily.en.t.requested.time} · UTC ${+dayInput.utcOffsetMinutes/60}`;
   renderDaily();
   // Start the month scan only after the first daily result is painted. The
   // worker handles async messages concurrently; queuing month earlier starves
   // the first daily result even when both requests use one Worker.
   void ensureMonth(key);
   // Continue secondary calculations after the primary daily UI is visible.
   void workerCall('solar-sign-rasi-mana',dayInput).then(balance=>{
    if(request!==dayRequest||selected!==requestedDate)return;
    daily.solarSignRasiMana=balance;
    daily.solarSignRasiManaLoaded=true;
    renderMuhurtaLagna();
   }).catch(error=>{
    if(request!==dayRequest||selected!==requestedDate)return;
    daily.solarSignRasiMana=null;
    daily.solarSignRasiManaLoaded=true;
    renderMuhurtaLagna();
    console.warn('Calendar solar-sign Rasi Mana unavailable.',error);
   });
   host.removeAttribute('aria-busy');
   restoreViewport(anchor);
  }catch(error){
   if(request===dayRequest){
    host.removeAttribute('aria-busy');
    $('#calStatus').textContent=L('Unable to calculate. Check the location and retry.','கணக்கிட முடியவில்லை. இட விவரங்களைச் சரிபார்த்து மீண்டும் முயலவும்.')+'\\n'+L('Technical detail: ','தொழில்நுட்பப் பிழை: ')+String(error?.message||error).slice(0,600);
    const button=document.createElement('button');
    button.textContent=L('Retry','மீண்டும் முயல்க');
    button.onclick=()=>load(anchor);
    $('#calStatus').append(button);
    restoreViewport(anchor);
    console.error(error);
   }
  }
 }
 panchaPakshiPanel=createPanchaPakshiPanel({$: $,L,esc,ta,getCfg:()=>cfg,getDaily:()=>daily,getSelected:()=>({date:selected,time:selectedTime,live:liveMode}),getLocalNow:()=>localNow(),input,workerCall});
 shell();load();window.addEventListener('smv-language',()=>{shell();renderDaily();renderMonth()});
 function refreshLiveMoonSelectors(date,time){
  const request=++liveSelectorRequest,selectorInput=input(date,true,time);
  void workerCall('panchang-at',selectorInput).then(lunar=>{
   if(request!==liveSelectorRequest||!liveMode||selected!==date||selectedTime!==time)return;
   if(!applyLiveSelectors(lunar))throw new Error('Swiss Ephemeris returned an incomplete Moon selector position.');
  }).catch(error=>{
   if(request===liveSelectorRequest)console.warn('Live Moon selectors unavailable; daily Panchang remains active.',error);
  });
 }
 let lastDate=localNow().slice(0,10);setInterval(()=>{
  if(document.hidden)return;
  const now=localNow(),date=now.slice(0,10),time=now.slice(11,19);
  if(liveMode){
   if(selected!==date){
    selected=date;selectedTime=time;
    $('#calDate').value=formatDisplayDate(date);$('#calTime').value=formatDisplayTime(time).split(' ')[0];$('#calTimePeriod').value=formatDisplayTime(time).split(' ')[1];$('#calTime').disabled=false;
    lastDate=date;load();return;
   }
   if(selectedTime!==time){
    selectedTime=time;
    $('#calTime').value=formatDisplayTime(time).split(' ')[0];$('#calTimePeriod').value=formatDisplayTime(time).split(' ')[1];$('#calTime').disabled=false;
    refreshLiveMoonSelectors(date,time);
   }
   updateHora();
   if(selected===date&&daily?.solarSignRasiManaLoaded)renderMuhurtaLagna();
   panchaPakshiPanel?.tick();
   lastDate=date;
   return;
  }
  if(lastDate!==date&&selected===lastDate){
   selected=date;selectedTime='';liveMode=false;
   $('#calDate').value=formatDisplayDate(date);$('#calTime').value='06:00:00';$('#calTimePeriod').value='AM';$('#calTime').disabled=false;
   lastDate=date;load();
  }else{
   updateHora();
   if(selected===date&&daily?.solarSignRasiManaLoaded)renderMuhurtaLagna();
   panchaPakshiPanel?.tick();
  }
 },60000);
 addEventListener('pagehide',()=>{locationSearchAbort?.abort();clearTimeout(locationSearchTimer);try{worker?.terminate()}catch{}worker=null;pending.clear()},{once:true});
}
