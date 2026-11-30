// SMV CALENDAR - Pancha Pakshi, Tithi/Nakshatra/Yoga/Karana karyangal and Sarva Muhurtha sections.
// Used only by the Calendar (daily-calendar.mjs). Pancha Pakshi itself is in calendar-pancha-pakshi-panel.mjs. The tables come from the Sarva Muhurtha Panchangam book
// (calendar-karyangal-data.mjs / calendar-pancha-pakshi.mjs); the times come from the Calendar's own engine through
// the side worker task 'muhurta-day'. These two sections are available for the dates 1800-2399 (the range for which the
// Calendar's Jupiter / Venus combustion table exists).
import {signs,stars} from './calendar-data.mjs';
import {TITHI_KARYANGAL,AMAVASAI_KARYANGAL,YOGA_KARYANGAL,KARANA_KARYANGAL,karanaKeyFromNumber,NAKSHATRA_KARYANGAL,NO_LENDING_NAKSHATRAS,NO_LENDING_TEXT,MRUTA_NAKSHATRA_TEXT,SARVA_MUHURTA_RULES,TAMIL_MONTHS} from './calendar-karyangal-data.mjs';
import {evaluateDay,tithiIndex15} from './calendar-muhurta-engine.mjs';


// Stylesheet of these sections (added once, so no HTML change is needed).
if(typeof document!=='undefined'&&!document.querySelector('link[href*="calendar-panchangam-sections.css"]')){
 const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./calendar-panchangam-sections.css',import.meta.url).href;document.head.appendChild(link);
}
const TITHI_EN=['Prathamai','Dwithiyai','Thrithiyai','Chathurthi','Panchami','Shashti','Sapthami','Ashtami','Navami','Dasami','Ekadasi','Dwadasi','Thrayodasi','Chathurdasi','Pournami'];
const YOGA_EN=['Vishkambha','Preeti','Ayushman','Saubhagya','Sobhana','Atiganda','Sukarma','Dhriti','Shoola','Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyan','Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Mahendra','Vaidhriti'];
const KARANA_EN=['Bava','Balava','Kaulava','Taitila','Garaja','Vanija','Vishti (Bhadra)','Shakuni','Chatushpada','Naga','Kimstughna'];
const WEEKDAY=[['Sunday','ஞாயிறு'],['Monday','திங்கள்'],['Tuesday','செவ்வாய்'],['Wednesday','புதன்'],['Thursday','வியாழன்'],['Friday','வெள்ளி'],['Saturday','சனி']];
const DIRECTION=[['North','வடக்கு'],['East','கிழக்கு'],['South','தெற்கு'],['West','மேற்கு']];
const GRAHA=[['Sun','சூரியன்'],['Moon','சந்திரன்'],['Mars','செவ்வாய்'],['Mercury','புதன்'],['Jupiter','குரு'],['Venus','சுக்கிரன்'],['Saturn','சனி']];
const MIN=60000;

export function createSmvSections(api){
 const {$,L,esc,ta}=api;
 const muhCache=new Map();
 let token=0;
 const nm=(pair)=>ta()?pair[1]:pair[0];

 const dayInput=(date)=>api.input(date,false,'12:00');
 const inRange=date=>{const y=Number(String(date).slice(0,4));return y>=1800&&y<=2399;};
 const clock=(ts,off)=>new Date(ts+off*MIN).toISOString().slice(11,16);
 const rasiName=i=>nm(signs[i]);
 const starName=n=>nm(stars[n-1]);
 const tithiName=n=>{const num=Number(n);if(num===30)return L('Amavasai','அமாவாசை');const i=tithiIndex15(num)-1;return ta()?TITHI_KARYANGAL[i].ta:TITHI_EN[i];};
 const pakshaName=n=>Number(n)<=15?L('Shukla (waxing)','வளர்பிறை'):L('Krishna (waning)','தேய்பிறை');
 const yogaName=n=>ta()?YOGA_KARYANGAL[n-1].ta:YOGA_EN[n-1];
 const karanaName=n=>{const k=karanaKeyFromNumber(n);return ta()?KARANA_KARYANGAL[k].ta:KARANA_EN[k];};
 const tamilNote=()=>ta()?'':` <small class="smv-tamil-note">(${esc('Book text in Tamil')})</small>`;


 // ------------------------------------------------------------------------------------------ skeleton
 function skeleton(holder){
  holder.innerHTML=`
  <section id="calKaryangalSection" class="smv-sec" aria-label="${esc(L('Panchangam karyangal','பஞ்சாங்க காரியங்கள்'))}"><h3 class="cal-section-title">${esc(L('Suitable works by Tithi, Nakshatra, Yoga and Karana','திதி, நட்சத்திரம், யோகம், கரணத்திற்குரிய காரியங்கள்'))}</h3><div id="smvKaryangalResult"></div></section>
  <section id="calSarvaMuhurtaSection" class="smv-sec" aria-label="${esc(L('Sarva Muhurtha','சர்வ முகூர்த்தம்'))}"><h3 class="cal-section-title">${esc(L('Sarva Muhurtha – suitable times','சர்வ முகூர்த்தம் – ஏற்ற நேரங்கள்'))}</h3><div id="smvMuhurtaResult"></div></section>`;
  holder.dataset.ready='1';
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
  const cfg=api.getCfg(),live=Boolean(api.getSelected().live);
  const profile={star:live?0:(Number(cfg.star)+1)||0,weekday:null};
  const results=evaluateDay(ctx,profile);
  const ok=results.filter(r=>r.windows.length),no=results.filter(r=>!r.windows.length);
  const head=`<p class="smv-help"><b>${esc(nm(WEEKDAY[ctx.weekday]))}</b> · ${esc(nm(TAMIL_MONTHS[ctx.tamilMonth]))} · ${esc(L('Windows exclude Rahu Kalam, Yamagandam and Thyajyam. Times are local; lagna and graha positions are calculated minute by minute.','நேரங்களில் ராகு காலம், எமகண்டம், தியாஜ்யம் நீக்கப்பட்டுள்ளன. லக்னம், கிரக நிலைகள் நிமிடத்திற்கு நிமிடம் கணிக்கப்படுகின்றன.'))}${profile.star?` · ${esc(L('birth-star rules use the Calendar birth star','ஜென்ம நட்சத்திர விதிகள் Calendar-இல் உள்ள பிறந்த நட்சத்திரத்தின்படி'))}: ${esc(starName(profile.star))}`:''}</p>`;
  const rules=Object.fromEntries(SARVA_MUHURTA_RULES.map(r=>[r.id,r]));
  const card=r=>{
   const rule=rules[r.id];
   const lines=r.windows.map(w=>{
    const grade=(label,g)=>gradeText(g)?`${label} ${gradeText(g)}`:'';
    const grades=[grade(L('star','நட்சத்திரம்'),w.nakGrade),grade(L('tithi','திதி'),w.tithiGrade),grade(L('lagna','லக்னம்'),w.lagnaGrade)].filter(Boolean).join(' · ');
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
 async function render(){
  const holder=$('#calSmvSections');if(!holder)return;
  const daily=api.getDaily();
  if(!daily){holder.innerHTML='';return;}
  if(!holder.dataset.ready)skeleton(holder);
  const myToken=++token;
  const {date,time}=api.getSelected();
  const a=$('#smvKaryangalResult'),b=$('#smvMuhurtaResult');
  if(!inRange(date)){
   const msg=`<p class="smv-help">${esc(L('These sections are available for dates from 1800 to 2399.','இந்தப் பகுதிகள் 1800 முதல் 2399 வரையிலான தேதிகளுக்கு மட்டும் கிடைக்கும்.'))}</p>`;
   if(a)a.innerHTML=msg;if(b)b.innerHTML='';
   return;
  }
  const off=dayInput(date).utcOffsetMinutes;
  const refTs=Date.parse(date+'T'+(time||'12:00')+':00Z')-off*MIN;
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
  }
 }
 return {render};
}
