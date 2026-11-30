// SMV CALENDAR - Pancha Pakshi, Tithi/Nakshatra/Yoga/Karana karyangal and Sarva Muhurtha sections.
// Used only by the Calendar (daily-calendar.mjs). The tables come from the Sarva Muhurtha Panchangam book
// (calendar-karyangal-data.mjs / calendar-pancha-pakshi.mjs); the times come from the Calendar's own engine through
// the worker tasks 'muhurta-day', 'pakshi-day' and 'birth-pakshi'. Supported dates: 1800-2399 (same as the Calendar).
import {offsetMinutesAt} from './offline/places/timezone.mjs';
import {signs,stars} from './calendar-data.mjs';
import {BIRDS,ACTIVITIES,starBird,nameBird,paduPakshi,buildPakshiDay,pakshiAt,pakshaKey,BIRD_RELATIONS} from './calendar-pancha-pakshi.mjs';
import {TITHI_KARYANGAL,AMAVASAI_KARYANGAL,YOGA_KARYANGAL,KARANA_KARYANGAL,karanaKeyFromNumber,NAKSHATRA_KARYANGAL,NO_LENDING_NAKSHATRAS,NO_LENDING_TEXT,MRUTA_NAKSHATRA_TEXT,SARVA_MUHURTA_RULES,TAMIL_MONTHS} from './calendar-karyangal-data.mjs';
import {evaluateDay,tithiIndex15} from './calendar-muhurta-engine.mjs';


const TITHI_EN=['Prathamai','Dwithiyai','Thrithiyai','Chathurthi','Panchami','Shashti','Sapthami','Ashtami','Navami','Dasami','Ekadasi','Dwadasi','Thrayodasi','Chathurdasi','Pournami'];
const YOGA_EN=['Vishkambha','Preeti','Ayushman','Saubhagya','Sobhana','Atiganda','Sukarma','Dhriti','Shoola','Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyan','Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Mahendra','Vaidhriti'];
const KARANA_EN=['Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti (Bhadra)','Shakuni','Chatushpada','Naga','Kimstughna'];
const BIRD_ICON=['🦅','🦉','🐦','🐓','🦚'];
const WEEKDAY=[['Sunday','ஞாயிறு'],['Monday','திங்கள்'],['Tuesday','செவ்வாய்'],['Wednesday','புதன்'],['Thursday','வியாழன்'],['Friday','வெள்ளி'],['Saturday','சனி']];
const DIRECTION=[['North','வடக்கு'],['East','கிழக்கு'],['South','தெற்கு'],['West','மேற்கு']];
const GRAHA=[['Sun','சூரியன்'],['Moon','சந்திரன்'],['Mars','செவ்வாய்'],['Mercury','புதன்'],['Jupiter','குரு'],['Venus','சுக்கிரன்'],['Saturn','சனி']];
const MIN=60000;

export function createSmvSections(api){
 const {$,L,esc,ta}=api;
 const muhCache=new Map(),pakshiCache=new Map(),birthCache=new Map();
 let token=0;
 const nm=(pair)=>ta()?pair[1]:pair[0];
 const pk=()=>{const cfg=api.getCfg();if(!cfg.pk)cfg.pk={name:'',dob:'',tob:'',star:0,paksha:''};return cfg.pk;};
 const offsetFor=(date,time)=>{const cfg=api.getCfg();if(cfg.timezone){try{return offsetMinutesAt(cfg.timezone,date,time||'12:00');}catch(error){/* use saved offset */}}return Number(cfg.offset);};
 const dayInput=(date)=>api.input(date,false,'12:00');
 const clock=(ts,off)=>new Date(ts+off*MIN).toISOString().slice(11,16);
 const addDays=(date,n)=>new Date(Date.parse(date+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 const rasiName=i=>nm(signs[i]);
 const starName=n=>nm(stars[n-1]);
 const tithiName=n=>{const num=Number(n);if(num===30)return L('Amavasai','அமாவாசை');const i=tithiIndex15(num)-1;return ta()?TITHI_KARYANGAL[i].ta:TITHI_EN[i];};
 const pakshaName=n=>Number(n)<=15?L('Shukla (waxing)','வளர்பிறை'):L('Krishna (waning)','தேய்பிறை');
 const yogaName=n=>ta()?YOGA_KARYANGAL[n-1].ta:YOGA_EN[n-1];
 const karanaName=n=>{const k=karanaKeyFromNumber(n);return ta()?KARANA_KARYANGAL[k].ta:KARANA_EN[k];};
 const birdName=b=>nm([BIRDS[b].en,BIRDS[b].ta]);
 const actName=a=>ta()?ACTIVITIES[a].ta:ACTIVITIES[a].en;
 const tamilNote=()=>ta()?'':` <small class="smv-tamil-note">(${esc('Book text in Tamil')})</small>`;

 // ------------------------------------------------------------------------------------------ skeleton
 function skeleton(holder){
  const p=pk();
  const starOptions=['<option value="0">'+esc(L('— choose —','— தேர்வு —'))+'</option>'].concat(stars.map((s,i)=>`<option value="${i+1}"${Number(p.star)===i+1?' selected':''}>${esc(nm(s))}</option>`)).join('');
  holder.innerHTML=`
  <section id="calPakshiSection" class="smv-sec" aria-label="${esc(L('Pancha Pakshi','பஞ்சபட்சி'))}">
   <h3 class="cal-section-title">${esc(L('Pancha Pakshi (bird science)','பஞ்சபட்சி சாஸ்திரம்'))}</h3>
   <div class="smv-pk-form">
    <label>${esc(L('Name','பெயர்'))}<input id="smvPkName" type="text" maxlength="60" autocomplete="off" value="${esc(p.name)}" placeholder="${esc(L('Name (Tamil or English)','பெயர் (தமிழ் / ஆங்கிலம்)'))}"></label>
    <label>${esc(L('Birth date','பிறந்த தேதி'))}<input id="smvPkDob" type="date" min="1800-01-01" max="2399-12-31" value="${esc(p.dob)}"></label>
    <label>${esc(L('Birth time','பிறந்த நேரம்'))}<input id="smvPkTob" type="time" value="${esc(p.tob)}"></label>
    <label>${esc(L('Birth star (if no birth date)','பிறந்த நட்சத்திரம் (தேதி இல்லையெனில்)'))}<select id="smvPkStar">${starOptions}</select></label>
    <label>${esc(L('Birth paksha (if no birth date)','பிறந்த பட்சம் (தேதி இல்லையெனில்)'))}<select id="smvPkPaksha"><option value="">${esc(L('— choose —','— தேர்வு —'))}</option><option value="valar"${p.paksha==='valar'?' selected':''}>${esc(L('Waxing (Valarpirai)','வளர்பிறை'))}</option><option value="thei"${p.paksha==='thei'?' selected':''}>${esc(L('Waning (Theipirai)','தேய்பிறை'))}</option></select></label>
   </div>
   <p class="smv-help">${esc(L('Birth time is taken in the time zone of the Calendar location. The birth star and the paksha are calculated from the birth date and time; the star and paksha boxes are used only when the birth date or time is empty.','பிறந்த நேரம் Calendar-இல் உள்ள இடத்தின் நேர மண்டலத்தில் எடுக்கப்படும். பிறந்த தேதி, நேரத்திலிருந்தே நட்சத்திரமும் பட்சமும் கணிக்கப்படும்; தேதி அல்லது நேரம் காலியாக இருந்தால் மட்டுமே நட்சத்திரம், பட்சம் பெட்டிகள் பயன்படும்.'))}</p>
   <div id="smvPkResult" aria-live="polite"></div>
  </section>
  <section id="calKaryangalSection" class="smv-sec" aria-label="${esc(L('Panchangam karyangal','பஞ்சாங்க காரியங்கள்'))}"><h3 class="cal-section-title">${esc(L('Suitable works by Tithi, Nakshatra, Yoga and Karana','திதி, நட்சத்திரம், யோகம், கரணத்திற்குரிய காரியங்கள்'))}</h3><div id="smvKaryangalResult"></div></section>
  <section id="calSarvaMuhurtaSection" class="smv-sec" aria-label="${esc(L('Sarva Muhurtha','சர்வ முகூர்த்தம்'))}"><h3 class="cal-section-title">${esc(L('Sarva Muhurtha – suitable times today','சர்வ முகூர்த்தம் – இன்றைய ஏற்ற நேரங்கள்'))}</h3><div id="smvMuhurtaResult"></div></section>`;
  const save=()=>{const q=pk();q.name=$('#smvPkName').value.trim();q.dob=$('#smvPkDob').value;q.tob=$('#smvPkTob').value;q.star=Number($('#smvPkStar').value)||0;q.paksha=$('#smvPkPaksha').value;api.saveCfg();render();};
  for(const id of ['#smvPkName','#smvPkDob','#smvPkTob','#smvPkStar','#smvPkPaksha'])$(id).addEventListener('change',save);
  $('#smvPkName').addEventListener('input',()=>{const q=pk();q.name=$('#smvPkName').value.trim();api.saveCfg();});
  holder.dataset.ready='1';
 }

 // ------------------------------------------------------------------------------------------ birth data
 async function resolveBirth(){
  const q=pk();
  const empty={star:0,paksha:'',weekday:null,source:'none',error:''};
  if(q.dob&&q.tob){
   const year=Number(q.dob.slice(0,4));
   if(!(year>=1800&&year<=2399))return {...empty,error:L('Birth date must be between 1800 and 2399.','பிறந்த தேதி 1800–2399 க்குள் இருக்க வேண்டும்.')};
   const cfg=api.getCfg();
   const off=offsetFor(q.dob,q.tob);
   const key=[q.dob,q.tob,cfg.lat,cfg.lon,cfg.timezone||'',off].join('|');
   let data=birthCache.get(key);
   if(!data){
    try{data=await api.workerCall('birth-pakshi',{date:q.dob,time:q.tob,lat:+cfg.lat,lon:+cfg.lon,utcOffsetMinutes:off,timezone:cfg.timezone||'',language:'en'});birthCache.set(key,data);}
    catch(error){console.warn('Birth Pakshi unavailable',error);return {...empty,error:L('Birth details could not be calculated.','பிறந்த விவரங்களைக் கணிக்க முடியவில்லை.')};}
   }
   return {star:data.nak,paksha:pakshaKey(data.tithi),tithi:data.tithi,weekday:data.weekday,source:'birth',error:''};
  }
  if(q.star&&q.paksha)return {star:Number(q.star),paksha:q.paksha,weekday:null,source:'manual',error:''};
  return {...empty,star:Number(q.star)||0,paksha:q.paksha||''};
 }

 // ------------------------------------------------------------------------------------------ Pancha Pakshi
 async function pakshiModel(date){
  const cfg=api.getCfg();
  const key=[date,cfg.lat,cfg.lon,cfg.timezone||'',cfg.offset].join('|');
  let entry=pakshiCache.get(key);
  if(!entry){
   const r=await api.workerCall('pakshi-day',dayInput(date));
   entry={r,model:buildPakshiDay({weekday:r.weekday,paksha:pakshaKey(r.tithiAtSunrise),sunriseTs:r.sunriseTs,sunsetTs:r.sunsetTs,nextSunriseTs:r.nextSunriseTs})};
   pakshiCache.set(key,entry);
   while(pakshiCache.size>8)pakshiCache.delete(pakshiCache.keys().next().value);
  }
  return entry;
 }
 const toneClass=a=>'tone-'+ACTIVITIES[a].tone;
 function birdCard(title,bird,birthPaksha,model,refTs,off,dayPaksha,note){
  const at=pakshiAt(model,bird,refTs);
  const periodLabel=p=>(p.period==='day'?L('Day','பகல்'):L('Night','இரவு'))+' '+(p.index+1);
  let now='';
  if(at){
   const main=at.period.activity,sub=at.sub.activity;
   const nextSub=at.period.sub[at.period.sub.indexOf(at.sub)+1];
   now=`<div class="smv-pk-now ${toneClass(main)}"><b>${esc(L('Now','இப்போது'))} (${esc(clock(refTs,off))}): ${esc(actName(main))}</b> – ${esc(ta()?ACTIVITIES[main].meaningTa:ACTIVITIES[main].meaningEn)}<br>${esc(L('Period','காலம்'))}: ${esc(clock(at.period.startTs,off))}–${esc(clock(at.period.endTs,off))} (${esc(periodLabel(at.period))})<br>${esc(L('Sub-activity','சூட்சும தொழில்'))}: <b class="${toneClass(sub)}">${esc(actName(sub))}</b> ${esc(clock(at.sub.startTs,off))}–${esc(clock(at.sub.endTs,off))}${nextSub?` · ${esc(L('next','அடுத்து'))} ${esc(actName(nextSub.activity))} ${esc(clock(nextSub.startTs,off))}`:''}${at.next?`<br>${esc(L('Next main activity','அடுத்த தொழில்'))}: ${esc(actName(at.next.activity))} ${esc(L('from','முதல்'))} ${esc(clock(at.next.startTs,off))}`:''}</div>`;
  }
  const rows=model.birds[bird].periods.map(p=>{
   const current=at&&at.period.number===p.number;
   return `<tr class="${current?'is-current':''}"><td>${esc(periodLabel(p))}</td><td>${esc(clock(p.startTs,off))}–${esc(clock(p.endTs,off))}</td><td class="${toneClass(p.activity)}"><b>${esc(actName(p.activity))}</b></td><td>${p.sub.map(s=>`<span class="${toneClass(s.activity)}">${esc(actName(s.activity))} ${esc(clock(s.startTs,off))}</span>`).join(' · ')}</td></tr>`;
  }).join('');
  const rel=BIRD_RELATIONS[dayPaksha][bird];
  const ruling=[0,1,2,3,4].map(b=>({b,at:pakshiAt(model,b,refTs)})).filter(x=>x.at&&x.at.period.activity===2).map(x=>x.b);
  const relText=ruling.length?ruling.map(b=>{const tag=b===bird?L('your bird','உங்கள் பட்சி'):rel.friend.includes(b)?L('friend','மித்துரு'):rel.enemy.includes(b)?L('enemy','சத்துரு'):L('neutral','சமம்');return `${BIRD_ICON[b]} ${esc(birdName(b))} (${esc(tag)})`;}).join(', '):'';
  const padu=paduPakshi(model.weekday,dayPaksha)===bird;
  return `<div class="smv-bird-card"><h4>${BIRD_ICON[bird]} ${esc(title)}: ${esc(birdName(bird))}</h4><p class="smv-help">${note}</p>${padu?`<p class="smv-warn">${esc(L('Today this is the Padu Pakshi (the bird sleeps all day): do not start new work today.','இன்று இது படுபட்சி (நாள் முழுவதும் உறங்கும்); புதிய காரியங்களைத் தொடங்க வேண்டாம்.'))}</p>`:''}${now}${relText?`<p class="smv-help">${esc(L('Bird ruling (Arasu) now','இப்போது அரசு செய்யும் பட்சி'))}: ${relText}</p>`:''}<details><summary>${esc(L('Full timetable of the day','இன்றைய முழு அட்டவணை'))}</summary><div class="smv-scroll"><table class="smv-table"><thead><tr><th>${esc(L('Period','பகுதி'))}</th><th>${esc(L('Time','நேரம்'))}</th><th>${esc(L('Activity','தொழில்'))}</th><th>${esc(L('Sub-activities (சூட்சுமம்)','சூட்சும தொழில்கள்'))}</th></tr></thead><tbody>${rows}</tbody></table></div><p class="smv-help">${esc(L('Day and night are each split into five equal periods from the local sunrise / sunset; with sunrise 6:00 and sunset 18:00 these are the printed 2 h 24 m periods.','பகலும் இரவும் ஊர் சூரிய உதய-அஸ்தமனத்தின்படி ஐந்து சம பாகங்களாகப் பிரிக்கப்படுகின்றன; சூரிய உதயம் 6:00, அஸ்தமனம் 18:00 எனில் இவை புத்தகத்தில் உள்ள 2 மணி 24 நிமிட பாகங்களே.'))}</p></details></div>`;
 }
 async function renderPakshi(myToken){
  const box=$('#smvPkResult');if(!box)return;
  const {date,time}=api.getSelected();
  const cfg=api.getCfg(),q=pk();
  const birth=await resolveBirth();
  if(myToken!==token)return;
  if(!birth.star&&!q.name){box.innerHTML=`<p class="smv-help">${esc(L('Enter your name, birth date and birth time (or choose the birth star and paksha) to see your bird and its activity at the selected time.','உங்கள் பெயர், பிறந்த தேதி, நேரம் (அல்லது பிறந்த நட்சத்திரம், பட்சம்) ஆகியவற்றை உள்ளிட்டால் தேர்ந்தெடுத்த நேரத்தில் உங்கள் பட்சியின் தொழிலைக் காணலாம்.'))}</p>${birth.error?`<p class="smv-warn">${esc(birth.error)}</p>`:''}`;return;}
  box.innerHTML=`<p class="smv-help">${esc(L('Calculating…','கணக்கிடப்படுகிறது…'))}</p>`;
  try{
   const off=dayInput(date).utcOffsetMinutes;
   const refTs=Date.parse(date+'T'+(time||'12:00')+':00Z')-off*MIN;
   let entry=await pakshiModel(date);
   if(refTs<entry.r.sunriseTs)entry=await pakshiModel(addDays(date,-1));
   if(myToken!==token)return;
   const model=entry.model,dayPaksha=model.paksha;
   const dayInfo=`<p class="smv-pk-day"><b>${esc(L('Pakshi day','பட்சி நாள்'))}:</b> ${esc(nm(WEEKDAY[model.weekday]))} · ${esc(dayPaksha==='valar'?L('Waxing (Valarpirai)','வளர்பிறை'):L('Waning (Theipirai)','தேய்பிறை'))} · ${esc(L('Sunrise','சூரிய உதயம்'))} ${esc(clock(entry.r.sunriseTs,off))} · ${esc(L('Sunset','அஸ்தமனம்'))} ${esc(clock(entry.r.sunsetTs,off))} · ${esc(L('Padu Pakshi','படுபட்சி'))}: ${BIRD_ICON[model.paduPakshi]} ${esc(birdName(model.paduPakshi))}</p>`;
   const cards=[];
   if(birth.star){
    const b=starBird(birth.star,birth.paksha||dayPaksha);
    const how=birth.source==='birth'?L('calculated from the birth date and time','பிறந்த தேதி, நேரத்திலிருந்து கணிக்கப்பட்டது'):L('from the chosen star and paksha','தேர்ந்தெடுத்த நட்சத்திரம், பட்சத்தின்படி');
    cards.push(birdCard(L('Birth-star bird','நட்சத்திரப் பட்சி'),b,birth.paksha,model,refTs,off,dayPaksha,`${esc(starName(birth.star))} · ${esc(birth.paksha==='valar'?L('born in waxing (Valarpirai)','வளர்பிறையில் பிறந்தவர்'):L('born in waning (Theipirai)','தேய்பிறையில் பிறந்தவர்'))} · ${esc(how)}`));
   }
   if(q.name){
    const nb=nameBird(q.name,birth.paksha||dayPaksha);
    if(nb.bird>=0){
     const usedBirth=Boolean(birth.paksha);
     cards.push(birdCard(L('Name bird','பெயர்ப்பட்சி'),nb.bird,birth.paksha,model,refTs,off,dayPaksha,`${esc(q.name)} · ${esc(L('first letter','முதல் எழுத்து'))}: ${esc(nb.letter)} · ${esc(usedBirth?(birth.paksha==='valar'?L('birth paksha: waxing','பிறந்த பட்சம்: வளர்பிறை'):L('birth paksha: waning','பிறந்த பட்சம்: தேய்பிறை')):L('birth paksha unknown – today’s paksha used','பிறந்த பட்சம் தெரியாததால் இன்றைய பட்சம் எடுக்கப்பட்டது'))}`));
    }else cards.push(`<p class="smv-warn">${esc(L('The first letter of the name could not be read.','பெயரின் முதல் எழுத்தை அறிய முடியவில்லை.'))}</p>`);
   }
   if(birth.error)cards.push(`<p class="smv-warn">${esc(birth.error)}</p>`);
   if(!birth.star&&q.name&&!birth.paksha)cards.push(`<p class="smv-help">${esc(L('Add the birth date and time to also see the birth-star bird.','பிறந்த நட்சத்திரப் பட்சியையும் காண பிறந்த தேதி, நேரத்தைச் சேர்க்கவும்.'))}</p>`);
   box.innerHTML=dayInfo+cards.join('');
   void cfg;
  }catch(error){console.warn('Pancha Pakshi unavailable',error);if(myToken===token)box.innerHTML=`<p class="smv-warn">${esc(L('Pancha Pakshi could not be calculated. Please retry.','பஞ்சபட்சியைக் கணிக்க முடியவில்லை. மீண்டும் முயலவும்.'))}</p>`;}
 }

 // ------------------------------------------------------------------------------------------ day context
 async function muhurtaContext(date){
  const cfg=api.getCfg();
  const key=[date,cfg.lat,cfg.lon,cfg.timezone||'',cfg.offset].join('|');
  let ctx=muhCache.get(key);
  if(!ctx){ctx=await api.workerCall('muhurta-day',dayInput(date));muhCache.set(key,ctx);while(muhCache.size>6)muhCache.delete(muhCache.keys().next().value);}
  return ctx;
 }
 const dayMark=(ts,off,date)=>{const d=new Date(ts+off*MIN).toISOString().slice(0,10);return d>date?` (${L('next day','மறுநாள்')})`:d<date?` (${L('prev. day','முந்தைய நாள்')})`:'';};

 // ------------------------------------------------------------------------------------------ Karyangal
 function segmentBlock(kind,s,ctx,off,date,refTs){
  const range=`${clock(s.startTs,off)}${dayMark(s.startTs,off,date)} – ${clock(s.endTs,off)}${dayMark(s.endTs,off,date)}`;
  const current=refTs>=s.startTs&&refTs<s.endTs;
  let title='',text='',flags='';
  const n=s.value;
  if(kind==='tithi'){title=`${tithiName(n)} (${pakshaName(n)})`;text=(n===30?AMAVASAI_KARYANGAL:TITHI_KARYANGAL[tithiIndex15(n)-1]).text;}
  else if(kind==='nak'){
   title=starName(n);text=NAKSHATRA_KARYANGAL[n];
   if(NO_LENDING_NAKSHATRAS.includes(n))flags+=`<p class="smv-warn">${esc(NO_LENDING_TEXT)}</p>`;
   if(ctx.mruta.includes(n))flags+=`<p class="smv-warn">${esc(L('Mruta nakshatra – avoid suba karyangal.','ம்ருத நட்சத்திரம் – சுபகாரியங்களை விலக்கவும்.'))}</p>`;
  }
  else if(kind==='yoga'){title=yogaName(n);text=YOGA_KARYANGAL[n-1].text;if(n===17||n===27)flags+=`<p class="smv-warn">${esc(L('Mahapata yoga – avoided for suba karyangal.','மகாபாத யோகம் – சுபகாரியங்களுக்கு விலக்கப்படும்.'))}</p>`;}
  else {title=karanaName(n);const k=karanaKeyFromNumber(n);text=KARANA_KARYANGAL[k].text;if(k===6)flags+=`<p class="smv-warn">${esc(L('Vishti (Bhadra) karana – no auspicious work.','விஷ்டி (பத்ரை) கரணம் – மங்களகரமான காரியம் கூடாது.'))}</p>`;}
  return `<div class="smv-seg${current?' is-current':''}"><b>${esc(title)}</b> <span class="smv-time">${esc(range)}</span>${current?` <span class="smv-badge">${esc(L('selected time','தேர்ந்த நேரம்'))}</span>`:''}${flags}<p>${esc(text)}${tamilNote()}</p></div>`;
 }
 function renderKaryangal(ctx,off,date,refTs){
  const box=$('#smvKaryangalResult');if(!box)return;
  const mk=(label,kind,list,nameFn)=>`<details class="smv-group"><summary>${esc(label)}: ${esc(list.map(s=>nameFn(s.value)).join(' → '))}</summary>${list.map(s=>segmentBlock(kind,s,ctx,off,date,refTs)).join('')}</details>`;
  const mruta=`<div class="smv-seg"><b>${esc(L('Mruta nakshatra','ம்ருத நட்சத்திரம்'))}</b>: ${esc(ctx.mruta.map(starName).join(', '))} <small>(${esc(L('Sun is in','சூரியன் இருக்கும் நட்சத்திரம்'))}: ${esc(starName(ctx.sunNak))})</small>${ctx.ardraDays!==null&&ctx.ardraDays<10?`<p class="smv-warn">${esc(L('The Sun entered Thiruvathirai less than 10 days ago – the book says these days are not suitable for suba karyangal.','சூரியன் திருவாதிரையில் பிரவேசித்து 10 தினங்களுக்குள் உள்ளது – இந்நாட்கள் சுபகாரியங்களுக்கு உகந்தவை அல்ல.'))}</p>`:''}<p>${esc(MRUTA_NAKSHATRA_TEXT)}${tamilNote()}</p></div>`;
  box.innerHTML=mk(L('Tithi','திதி'),'tithi',ctx.segments.tithi,tithiName)+mk(L('Nakshatra','நட்சத்திரம்'),'nak',ctx.segments.nak,starName)+mk(L('Yoga','யோகம்'),'yoga',ctx.segments.yoga,yogaName)+mk(L('Karana','கரணம்'),'karana',ctx.segments.karana,karanaName)+mruta;
 }

 // ------------------------------------------------------------------------------------------ Sarva Muhurtha
 function reasonText(r,ctx){
  switch(r.code){
   case 'nak':return L('Today’s nakshatra is not in the book’s list for this work.','இன்றைய நட்சத்திரம் இந்தக் காரியத்திற்கான பட்டியலில் இல்லை.');
   case 'tithi':return L('The tithi does not suit this work.','திதி இந்தக் காரியத்திற்குப் பொருந்தவில்லை.');
   case 'lagna':return L('No suitable lagna time while nakshatra and tithi agree.','நட்சத்திரம், திதி பொருந்தும் நேரத்தில் ஏற்ற லக்னம் இல்லை.');
   case 'lagnaMalefic':return L('A malefic graha stands in the lagna.','லக்னத்தில் பாபக்கிரகம் உள்ளது.');
   case 'house':return L('The houses that must be free of grahas are occupied.','கிரகங்கள் இல்லாமல் இருக்க வேண்டிய இடங்களில் கிரகம் உள்ளது.');
   case 'badPlanet':return L('Mercury / Venus / Jupiter stand in a forbidden house.','புதன் / சுக்கிரன் / குரு கெடுதியான இடத்தில் உள்ளனர்.');
   case 'asta':return L('Jupiter or Venus is combust (Asthamanam).','குரு அல்லது சுக்கிர அஸ்தமனம்.');
   case 'mruta':return L('Mruta nakshatra.','ம்ருத நட்சத்திரம்.');
   case 'ardra':return L('Within 10 days after the Sun entered Thiruvathirai.','சூரியன் திருவாதிரையில் பிரவேசித்த 10 தினங்களுக்குள்.');
   case 'yoga':return L('Vyatipata / Vaidhriti yoga.','வியதீபாதம் / வைதிருதி யோகம்.');
   case 'vishti':return L('Vishti (Bhadra) karana.','விஷ்டி (பத்ரை) கரணம்.');
   case 'janmaStar':return L('Your birth nakshatra.','உங்கள் ஜென்ம நட்சத்திரம்.');
   case 'janmaVara':return L('Your birth weekday.','உங்கள் ஜென்மவாரம்.');
   case 'month':return L('Not suitable in the Tamil month ','இந்த தமிழ் மாதம் பொருந்தாது: ')+nm(TAMIL_MONTHS[ctx.tamilMonth]);
   case 'weekday':return L('This weekday is forbidden for this work.','இந்தக் கிழமை இந்தக் காரியத்திற்குக் கூடாது.');
   case 'twoTithiTwoNak':return L('A day with two tithis and two nakshatras in the daytime.','பகலில் இரண்டு திதி, நட்சத்திரங்கள் சேரும் தினம்.');
   case 'badTime':return L('Suitable only during Rahu Kalam / Yamagandam / Thyajyam.','ராகு காலம் / எமகண்டம் / தியாஜ்யத்தில் மட்டுமே பொருந்துகிறது.');
   default:return '';
  }
 }
 function tagText(tag){
  switch(tag.code){
   case 'weekdayGood':return L('weekday favoured','கிழமை நன்று');
   case 'beneficLagna':return L('benefic ','சுப பார்வை/சேர்க்கை: ')+nm(GRAHA[tag.planet]);
   case 'beneficIn7':return L('benefic in 7th','7ல் சுபர்');
   case 'femaleDeity':return L('only for a female deity (Durga etc.)','ஸ்திரீ தேவதை (துர்கை போன்ற) ஆலயத்திற்கு மட்டும்');
   case 'charaLagna':return L('chara lagna favoured','சர லக்னம் நன்று');
   case 'vishtiGood':return L('Vishti karana favoured for this','விஷ்டி கரணம் இதற்கு நன்று');
   case 'vedaClear':return L('no obstacle for Sama / Rig / Yajur Vedis','சாம, ருக், யஜுர் வேதிகளுக்குத் தடையில்லை');
   case 'vedaBlocked':return L('not for ','கூடாது: ')+tag.veda.map(v=>({sama:L('Sama Vedis (Mars)','சாம வேதிகள் (செவ்வாய்)'),rig:L('Rig Vedis (Jupiter)','ருக் வேதிகள் (குரு)'),yajur:L('Yajur Vedis (Venus)','யஜுர் வேதிகள் (சுக்கிரன்)')}[v])).join(', ');
   case 'daytime':return L('daytime favoured','பகற் காலம் நன்று');
   case 'sunriseRide':return L('around sunrise','சூரிய உதய நேரம்');
   case 'janmaStarEldest':return L('birth nakshatra – not for the eldest child','ஜென்ம நட்சத்திரம் – மூத்தவருக்கு கூடாது');
   default:return '';
  }
 }
 const gradeText=g=>g==='U'?L('best','உத்தமம்'):g==='M'?L('medium','மத்யமம்'):'';
 function renderMuhurta(ctx,off,date,myToken){
  const box=$('#smvMuhurtaResult');if(!box||myToken!==token)return;
  const profileBirth=lastBirth;
  const profile={star:profileBirth?.star||0,weekday:profileBirth?.weekday??null};
  const results=evaluateDay(ctx,profile);
  const ok=results.filter(r=>r.windows.length),no=results.filter(r=>!r.windows.length);
  const head=`<p class="smv-help"><b>${esc(nm(WEEKDAY[ctx.weekday]))}</b> · ${esc(nm(TAMIL_MONTHS[ctx.tamilMonth]))} · ${esc(L('Windows exclude Rahu Kalam, Yamagandam and Thyajyam. Times are local; lagna and graha positions are calculated minute by minute.','நேரங்களில் ராகு காலம், எமகண்டம், தியாஜ்யம் நீக்கப்பட்டுள்ளன. லக்னம், கிரக நிலைகள் நிமிடத்திற்கு நிமிடம் கணிக்கப்படுகின்றன.'))}${profile.star?` · ${esc(L('personal rules use your birth star','உங்கள் ஜென்ம நட்சத்திரத்திற்கான விதிகளும் பயன்படுத்தப்பட்டன'))}: ${esc(starName(profile.star))}`:''}</p>`;
  const rules=Object.fromEntries(SARVA_MUHURTA_RULES.map(r=>[r.id,r]));
  const card=r=>{
   const rule=rules[r.id];
   const lines=r.windows.map(w=>{
    const grades=[w.nakGrade&&`${L('star','நட்சத்திரம்')} ${gradeText(w.nakGrade)}`,w.tithiGrade&&`${L('tithi','திதி')} ${gradeText(w.tithiGrade)}`,w.lagnaGrade==='U'&&`${L('lagna','லக்னம்')} ${gradeText('U')}`,w.lagnaGrade==='M'&&`${L('lagna','லக்னம்')} ${gradeText('M')}`].filter(Boolean).join(' · ');
    const tags=w.tags.map(tagText).filter(Boolean);
    return `<li><b>${esc(clock(w.startTs,off))}–${esc(clock(w.endTs,off))}${esc(dayMark(w.startTs,off,date))}</b> · ${esc(rasiName(w.lagna))} ${esc(L('lagna','லக்னம்'))} · ${esc(starName(w.nak))} · ${esc(tithiName(w.tithi))}${grades?` <small>(${esc(grades)})</small>`:''}${tags.length?`<br><small class="smv-tags">${tags.map(esc).join(' · ')}</small>`:''}</li>`;
   }).join('');
   const extras=[];
   if(r.soolam!==undefined)extras.push(L('Today’s Soolam direction: ','இன்றைய சூலம் திசை: ')+nm(DIRECTION[r.soolam])+L(' – avoid travelling in that direction.',' – அந்த திசையில் பயணம் தவிர்க்கவும்.'));
   if(r.weekdayCautionGive)extras.push(L('If giving cattle away, Wednesday / Friday is forbidden.','மாடு கொடுப்பதாக இருந்தால் புதன் / வெள்ளி கூடாது.'));
   if(r.eldestAani)extras.push(L('Aani month: not for the eldest son / daughter.','ஆனி மாதம்: மூத்த புத்திரன் / புத்திரிக்கு கூடாது.'));
   return `<div class="smv-act"><h4>${esc(L(rule.en,rule.ta))}</h4><ul>${lines}</ul>${extras.map(x=>`<p class="smv-warn">${esc(x)}</p>`).join('')}<details><summary>${esc(L('Other conditions (book)','இதர விஷயங்கள் (புத்தகம்)'))}</summary><p>${esc(rule.note||'—')}${tamilNote()}</p></details></div>`;
  };
  const rest=no.map(r=>{const rule=rules[r.id];return `<li><b>${esc(L(rule.en,rule.ta))}</b> – ${esc(r.reasons.map(x=>reasonText(x,ctx)).filter(Boolean).join(' '))}</li>`;}).join('');
  box.innerHTML=head+(ok.length?`<div class="smv-acts">${ok.map(card).join('')}</div>`:`<p class="smv-help">${esc(L('None of the 27 works has a fully suitable time today.','இன்று 27 காரியங்களில் எதற்கும் முழுமையாகப் பொருந்தும் நேரம் இல்லை.'))}</p>`)+(no.length?`<details class="smv-group"><summary>${esc(L('Not suitable today','இன்று ஏற்றதல்லாதவை'))} (${no.length})</summary><ul class="smv-reasons">${rest}</ul></details>`:'');
 }

 // ------------------------------------------------------------------------------------------ public
 let lastBirth=null;
 async function render(){
  const holder=$('#calSmvSections');if(!holder)return;
  const daily=api.getDaily();
  if(!daily){holder.innerHTML='';return;}
  if(!holder.dataset.ready)skeleton(holder);
  const myToken=++token;
  const {date,time}=api.getSelected();
  const off=dayInput(date).utcOffsetMinutes;
  const refTs=Date.parse(date+'T'+(time||'12:00')+':00Z')-off*MIN;
  try{lastBirth=await resolveBirth();}catch(error){lastBirth=null;}
  if(myToken!==token)return;
  void renderPakshi(myToken);
  try{
   const ctx=await muhurtaContext(date);
   if(myToken!==token)return;
   renderKaryangal(ctx,off,date,refTs);
   renderMuhurta(ctx,off,date,myToken);
  }catch(error){
   console.warn('Muhurtha sections unavailable',error);
   if(myToken===token){
    const detail=String(error?.message||error||'Unknown error').slice(0,600);
    const msg=`<p class="smv-warn">${esc(L('Could not calculate for this date. Please retry.','இந்தத் தேதிக்குக் கணிக்க முடியவில்லை. மீண்டும் முயலவும்.'))}</p><p class="smv-help"><b>${esc(L('Technical detail:','தொழில்நுட்பப் பிழை:'))}</b> <code>${esc(detail)}</code></p>`;
    if(a)a.innerHTML=msg;if(b)b.innerHTML='';
   }
   if(myToken===token){const msg=`<p class="smv-warn">${esc(L('Could not calculate for this date. Please retry.','இந்தத் தேதிக்குக் கணிக்க முடியவில்லை. மீண்டும் முயலவும்.'))}</p>`;const a=$('#smvKaryangalResult'),b=$('#smvMuhurtaResult');if(a)a.innerHTML=msg;if(b)b.innerHTML='';}
  }
 }
 // Called once a minute: only the Pancha Pakshi "now" block depends on the clock.
 function tick(){const holder=$('#calSmvSections');if(holder&&holder.dataset.ready&&api.getDaily())void renderPakshi(token);}
 return {render,tick};
}
