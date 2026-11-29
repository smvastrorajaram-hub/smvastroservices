// SMV CALENDAR - Janma Nakshatra Pancha Pakshi panel.
// Uses only the authoritative Calendar Pancha Pakshi tables. Name-based bird selection
// intentionally remains exclusive to SMV HOROSCOPE.
// The supplied Pancha Pakshi PDF (pp. 143-145) is the source for bird activities,
// sub-activity timings and separate Valarpirai/Theipirai relation tables. The numeric
// activity strengths and five-band Power Factor lookup are the separately agreed model.
import {
 BIRDS, ACTIVITIES, BIRD_RELATIONS, starBird, pakshaKey,
 buildPakshiDay, pakshiAt
} from './calendar-pancha-pakshi.mjs';
import { stars } from './calendar-data.mjs';

const MINUTE = 60000;
const ACTIVITY_STRENGTH = Object.freeze([0.80, 0.60, 1.00, 0.40, 0.20]);
const RATING_BY_FACTOR = Object.freeze({
 '1.00':{self:'Very Good'},
 '0.80':{friend:'Very Good',enemy:'Good'},
 '0.64':{self:'Good'},
 '0.60':{friend:'Good',enemy:'Average'},
 '0.48':{friend:'Good',enemy:'Average'},
 '0.40':{friend:'Average',enemy:'Average'},
 '0.36':{self:'Average'},
 '0.32':{friend:'Average',enemy:'Bad'},
 '0.24':{friend:'Average',enemy:'Very Bad'},
 '0.20':{friend:'Average',enemy:'Very Bad'},
 '0.16':{self:'Bad',friend:'Average',enemy:'Very Bad'},
 '0.12':{friend:'Bad',enemy:'Very Bad'},
 '0.08':{friend:'Bad',enemy:'Very Bad'},
 '0.04':{self:'Very Bad'}
});
const RATING_TA = Object.freeze({
 'Very Good':'மிகவும் நல்லது',
 'Good':'நல்லது',
 'Average':'சுமாரானது',
 'Bad':'மோசமானது',
 'Very Bad':'மிகவும் மோசமானது'
});
const BIRD_ICON = ['🦅','🦉','🐦','🐓','🦚'];

export function createPanchaPakshiPanel(api) {
 const {$,L,esc,ta}=api;
 const birthCache=new Map();
 const dayCache=new Map();
 let renderToken=0;

 function settings() {
  const cfg=api.getCfg();
  if(!cfg.panchaPakshi)cfg.panchaPakshi={dob:'',tob:'',star:0,paksha:''};
  return cfg.panchaPakshi;
 }
 const birdName=index=>BIRDS[index]?.[ta()?'ta':'en']||'—';
 const activityName=index=>ACTIVITIES[index]?.[ta()?'ta':'en']||'—';
 const clock=(ts,offset)=>new Date(Number(ts)+Number(offset)*MINUTE).toISOString().slice(11,19);
 const addDays=(date,days)=>new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
 const stamp=(date,time,offset)=>{
  const m=String(time||'').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if(!m)throw new Error('நேரத்தைச் சரியாகக் கணிக்க முடியவில்லை.');
  return Date.parse(date+'T'+String(m[1]).padStart(2,'0')+':'+m[2]+':'+(m[3]||'00')+'Z')-Number(offset)*MINUTE;
 };

 function ensurePanel(target) {
  if(target.dataset.ppPanelReady==='1')return;
  const q=settings();
  const options=['<option value="0">'+esc(L('— Select birth star —','— பிறந்த நட்சத்திரத்தைத் தேர்ந்தெடுக்கவும் —'))+'</option>']
   .concat(stars.map((star,index)=>'<option value="'+(index+1)+'">'+esc(star[ta()?1:0])+'</option>')).join('');
  target.innerHTML=
   '<h3>'+esc(L('Pancha Pakshi · Janma Nakshatra bird','பஞ்சபட்சி · ஜென்ம நட்சத்திரப் பட்சி'))+'</h3>'+
   '<div class="cal-pp-form">'+
    '<label>'+esc(L('Birth date','பிறந்த தேதி'))+'<input id="calPkDob" type="date" min="0600-01-01" max="2999-12-31" value="'+esc(q.dob||'')+'"></label>'+
    '<label>'+esc(L('Birth time','பிறந்த நேரம்'))+'<input id="calPkTob" type="time" step="60" value="'+esc(q.tob||'')+'"></label>'+
    '<label>'+esc(L('Birth star (if date/time is empty)','பிறந்த நட்சத்திரம் (தேதி/நேரம் இல்லையெனில்)'))+'<select id="calPkStar">'+options+'</select></label>'+
    '<label>'+esc(L('Birth paksha (if date/time is empty)','பிறந்த பட்சம் (தேதி/நேரம் இல்லையெனில்)'))+'<select id="calPkPaksha"><option value="">'+esc(L('— Select —','— தேர்வு —'))+'</option><option value="valar">'+esc(L('Valarpirai','வளர்பிறை'))+'</option><option value="thei">'+esc(L('Theipirai','தேய்பிறை'))+'</option></select></label>'+
   '</div>'+
   '<p class="cal-pp-help">'+esc(L('When birth date and time are entered, the birth star and paksha are calculated from the Calendar location. Otherwise, select the birth star and birth paksha. No name-based bird is calculated in Calendar.','பிறந்த தேதி, நேரம் கொடுத்தால் Calendar இடத்தின் நேர மண்டலத்தில் பிறந்த நட்சத்திரமும் பட்சமும் கணிக்கப்படும். அவை இல்லையெனில் பிறந்த நட்சத்திரம், பிறந்த பட்சத்தைத் தேர்ந்தெடுக்கவும். Calendar-ல் பெயர்ப்பட்சி கணக்கிடப்படாது.'))+'</p>'+
   '<div id="calPanchaPakshiResult" aria-live="polite"></div>';
  $('#calPkStar').value=String(q.star||0);
  $('#calPkPaksha').value=q.paksha||'';
  const save=()=>{
   const v=settings();
   v.dob=$('#calPkDob').value;
   v.tob=$('#calPkTob').value;
   v.star=Number($('#calPkStar').value)||0;
   v.paksha=$('#calPkPaksha').value;
   api.saveCfg();
   void render();
  };
  for(const id of ['#calPkDob','#calPkTob','#calPkStar','#calPkPaksha'])$(id).addEventListener('change',save);
  target.dataset.ppPanelReady='1';
 }

 async function resolveBirth() {
  const q=settings();
  if(q.dob||q.tob) {
   if(!q.dob||!q.tob)return {star:0,paksha:'',error:L('Enter both birth date and birth time.','பிறந்த தேதி மற்றும் பிறந்த நேரம் இரண்டையும் உள்ளிடவும்.')};
   const year=Number(q.dob.slice(0,4));
   if(!/^\d{4}-\d{2}-\d{2}$/.test(q.dob)||year<600||year>2999)return {star:0,paksha:'',error:L('Birth date must be between 600 and 2999.','பிறந்த தேதி 600–2999 ஆண்டுகளுக்குள் இருக்க வேண்டும்.')};
   const input=api.input(q.dob,false,q.tob);
   const cfg=api.getCfg();
   const key=[q.dob,q.tob,cfg.lat,cfg.lon,cfg.timezone||'',input.utcOffsetMinutes].join('|');
   if(!birthCache.has(key)) {
    birthCache.set(key,api.workerCall('panchang-at',input));
    if(birthCache.size>12)birthCache.delete(birthCache.keys().next().value);
   }
   try {
    const p=await birthCache.get(key);
    const star=Number(p?.nakshatra?.number),tithi=Number(p?.tithi?.number);
    if(!Number.isInteger(star)||star<1||star>27||!Number.isInteger(tithi)||tithi<1||tithi>30)throw new Error('Birth Panchang data is incomplete.');
    return {star,paksha:pakshaKey(tithi),tithi,source:'birth'};
   } catch(error) {
    birthCache.delete(key);
    return {star:0,paksha:'',error:L('Birth Panchang could not be calculated. Check the birth details and location.','பிறந்த பஞ்சாங்கத்தைக் கணிக்க முடியவில்லை. பிறந்த விவரங்களையும் இடத்தையும் சரிபார்க்கவும்.')};
   }
  }
  if(q.star&&q.paksha)return {star:Number(q.star),paksha:q.paksha,source:'manual'};
  if(q.star&&!q.paksha)return {star:0,paksha:'',error:L('Choose the birth paksha for the selected birth star.','தேர்ந்தெடுத்த பிறந்த நட்சத்திரத்திற்குப் பிறந்த பட்சத்தைத் தேர்ந்தெடுக்கவும்.')};
  return {star:0,paksha:'',error:''};
 }

 async function sunriseAt(date) {
  let value=await api.workerCall('sunrise',api.input(date,false,'12:00'));
  if(!value)throw new Error('சூரிய உதயத்தைக் கணக்கிட முடியவில்லை.');
  let exactInput=api.input(date,false,value);
  for(let i=0;i<2;i++) {
   const refined=await api.workerCall('sunrise',exactInput);
   if(!refined||refined===value)break;
   value=refined;
   exactInput=api.input(date,false,value);
  }
  return {time:String(value),input:exactInput};
 }

 async function pakshiModel(date) {
  const cfg=api.getCfg();
  const key=[date,cfg.lat,cfg.lon,cfg.timezone||'',cfg.offset].join('|');
  if(dayCache.has(key))return dayCache.get(key);
  const task=(async()=>{
   const noonInput=api.input(date,false,'12:00');
   const noon=await api.workerCall('panchang-at',noonInput);
   const sunrise=String(noon?.sunrise||'');
   const sunset=String(noon?.sunset||'');
   if(!sunrise||!sunset)throw new Error('சூரிய உதயம் / அஸ்தமன நேரம் கிடைக்கவில்லை.');
   const riseInput=api.input(date,false,sunrise);
   const setInput=api.input(date,false,sunset);
   const risePanchang=await api.workerCall('panchang-at',riseInput);
   const nextDate=addDays(date,1);
   const nextRise=await sunriseAt(nextDate);
   const sunriseTs=stamp(date,sunrise,riseInput.utcOffsetMinutes);
   const sunsetTs=stamp(date,sunset,setInput.utcOffsetMinutes);
   const nextSunriseTs=stamp(nextDate,nextRise.time,nextRise.input.utcOffsetMinutes);
   const tithi=Number(risePanchang?.tithi?.number);
   if(!Number.isInteger(tithi)||tithi<1||tithi>30)throw new Error('சூரிய உதயத் திதி கிடைக்கவில்லை.');
   const paksha=pakshaKey(tithi);
   const weekday=new Date(date+'T12:00:00Z').getUTCDay();
   return {
    weekday,paksha,sunriseTs,sunsetTs,nextSunriseTs,
    model:buildPakshiDay({weekday,paksha,sunriseTs,sunsetTs,nextSunriseTs})
   };
  })();
  dayCache.set(key,task);
  while(dayCache.size>8)dayCache.delete(dayCache.keys().next().value);
  try{return await task;}
  catch(error){if(dayCache.get(key)===task)dayCache.delete(key);throw error;}
 }

 function renderPowerRows(model,bird,relation,ts,main) {
  const mainStrength=ACTIVITY_STRENGTH[main];
  return model.birds.map(row=>{
   const at=pakshiAt(model,row.bird,ts);
   if(!at)return '';
   const factor=mainStrength*(ACTIVITY_STRENGTH[at.sub.activity]??0);
   const relationType=row.bird===bird?'self':relation.friend.includes(row.bird)?'friend':relation.enemy.includes(row.bird)?'enemy':'';
   const relationLabel=relationType==='self'?L('Self','சுயம்'):relationType==='friend'?L('Friend','நட்பு'):relationType==='enemy'?L('Enemy','பகை'):'—';
   const ratingKey=RATING_BY_FACTOR[factor.toFixed(2)]?.[relationType]||'';
   const rating=ratingKey?L(ratingKey,RATING_TA[ratingKey]):'—';
   return '<tr><td>'+esc(BIRD_ICON[row.bird]+' '+birdName(row.bird))+'</td><td>'+esc(activityName(at.sub.activity))+'</td><td>'+esc(relationLabel)+'</td><td>'+factor.toFixed(2)+'</td><td>'+esc(rating)+'</td></tr>';
  }).join('');
 }

 function renderBirdTimetable(model,referenceBird,ts,offset) {
  return model.birds.map(row=>{
   const periods=row.periods.map(period=>{
    const isCurrent=ts>=period.startTs&&ts<period.endTs;
    const sub=period.sub.map(part=>'<li><span>'+esc(activityName(part.activity))+'</span><time>'+esc(clock(part.startTs,offset))+'–'+esc(clock(part.endTs,offset))+'</time></li>').join('');
    return '<tr'+(isCurrent?' class="is-current"':'')+'><td>'+esc((period.period==='day'?L('Day','பகல்'):L('Night','இரவு'))+' '+(period.index+1))+'<small>'+esc(clock(period.startTs,offset)+'–'+clock(period.endTs,offset))+'</small></td><td>'+esc(activityName(period.activity))+'</td><td><details><summary>'+esc(L('Sub-activities','சூட்சுமத் தொழில்கள்'))+'</summary><ol>'+sub+'</ol></details></td></tr>';
   }).join('');
   return '<details class="cal-pp-bird" '+(row.bird===referenceBird?'open':'')+'><summary>'+esc(BIRD_ICON[row.bird]+' '+birdName(row.bird))+(row.bird===referenceBird?' · '+esc(L('Janma bird','ஜென்மப் பட்சி')):'')+'</summary><div class="cal-pp-table-wrap"><table><thead><tr><th>'+esc(L('Period','காலம்'))+'</th><th>'+esc(L('Main activity','முதன்மைத் தொழில்'))+'</th><th>'+esc(L('Sub-activities','சூட்சுமத் தொழில்'))+'</th></tr></thead><tbody>'+periods+'</tbody></table></div></details>';
  }).join('');
 }

 async function render() {
  const target=$('#calPanchaPakshi');
  const daily=api.getDaily();
  if(!target||!daily)return;
  ensurePanel(target);
  const result=$('#calPanchaPakshiResult');
  const myToken=++renderToken;
  result.innerHTML='<p class="cal-note">'+esc(L('Calculating Janma Nakshatra Pancha Pakshi…','ஜென்ம நட்சத்திரப் பஞ்சபட்சி கணக்கிடப்படுகிறது…'))+'</p>';
  const selected=api.getSelected();
  const birth=await resolveBirth();
  if(myToken!==renderToken)return;
  if(!birth.star||!birth.paksha) {
   result.innerHTML='<p class="cal-note">'+esc(L('Enter birth date and time, or choose the birth star and birth paksha, to calculate the Janma bird.','ஜென்மப் பட்சியைக் கணக்கிட பிறந்த தேதி, நேரம் அல்லது பிறந்த நட்சத்திரம், பிறந்த பட்சத்தைத் தேர்ந்தெடுக்கவும்.'))+'</p>'+(birth.error?'<p class="cal-note">'+esc(birth.error)+'</p>':'');
   return;
  }
  try {
   const selectedInput=api.input(selected.date,false,selected.time||'12:00');
   const referenceTs=selected.date===api.getLocalNow().slice(0,10)
    ?Date.now():stamp(selected.date,selected.time||'12:00',selectedInput.utcOffsetMinutes);
   let entry=await pakshiModel(selected.date);
   if(referenceTs<entry.sunriseTs)entry=await pakshiModel(addDays(selected.date,-1));
   if(myToken!==renderToken)return;
   const model=entry.model;
   const referenceBird=starBird(birth.star,birth.paksha);
   if(referenceBird<0)throw new Error('ஜென்ம நட்சத்திரப் பட்சியைக் கண்டறிய முடியவில்லை.');
   const relation=BIRD_RELATIONS[model.paksha]?.[referenceBird];
   if(!relation)throw new Error('அன்றைய பட்சிக்கான நட்பு / பகை அட்டவணை கிடைக்கவில்லை.');
   const offset=api.input(selected.date,false,selected.time||'12:00').utcOffsetMinutes;
   const current=pakshiAt(model,referenceBird,referenceTs);
   const birthStarName=stars[birth.star-1]?.[ta()?1:0]||'—';
   const birthPakshaLabel=birth.paksha==='valar'?L('Valarpirai','வளர்பிறை'):L('Theipirai','தேய்பிறை');
   const dayPakshaLabel=model.paksha==='valar'?L('Valarpirai','வளர்பிறை'):L('Theipirai','தேய்பிறை');
   const friends=relation.friend.map(birdName).join(' · ');
   const enemies=relation.enemy.map(birdName).join(' · ');
   const padu=birdName(model.paduPakshi);
   const birthSource=birth.source==='birth'
    ?L('Calculated from birth date and time','பிறந்த தேதி, நேரத்திலிருந்து கணிக்கப்பட்டது')
    :L('Selected birth star and paksha','தேர்ந்தெடுத்த பிறந்த நட்சத்திரம், பட்சம்');
   let status='';
   let power='';
   if(current) {
    status='<p><b>'+esc(L('Janma bird now','ஜென்மப் பட்சியின் தற்போதைய நிலை'))+':</b> '+esc(activityName(current.period.activity))+' · '+esc(activityName(current.sub.activity))+'</p>';
    power='<section class="cal-pp-power"><h4>'+esc(L('Power Factor and strength results','சக்தி காரணி மற்றும் பலன்'))+'</h4>'+
     '<p>'+esc(L('Power Factor = Janma bird main-activity strength × each bird sub-activity strength. The current paksha selects the Friend / Enemy table. Friend / Enemy changes the result rating only; it does not multiply or reduce the Power Factor.','சக்தி காரணி = ஜென்மப் பட்சியின் முதன்மைத் தொழில் வலிமை × ஒவ்வொரு பட்சியின் சூட்சுமத் தொழில் வலிமை. அன்றைய பட்சம் நட்பு / பகை அட்டவணையைத் தீர்மானிக்கும். நட்பு / பகை மதிப்பீட்டு பலனை மட்டுமே மாற்றும்; சக்தி காரணியைப் பெருக்கவோ குறைக்கவோ செய்யாது.'))+' ('+esc(activityName(current.period.activity))+' × '+ACTIVITY_STRENGTH[current.period.activity].toFixed(2)+')</p>'+
     '<div class="cal-pp-table-wrap"><table><thead><tr><th>'+esc(L('Bird','பட்சி'))+'</th><th>'+esc(L('Current sub-activity','தற்போதைய சூட்சுமத் தொழில்'))+'</th><th>'+esc(L('Janma relation','ஜென்மப் பட்சியுடனான உறவு'))+'</th><th>'+esc(L('Power Factor','சக்தி காரணி'))+'</th><th>'+esc(L('Strength result','வலிமைப் பலன்'))+'</th></tr></thead><tbody>'+renderPowerRows(model,referenceBird,relation,referenceTs,current.period.activity)+'</tbody></table></div></section>';
   }
   result.innerHTML=
    '<div class="cal-pp-summary">'+
     '<p><b>'+esc(L('Janma Nakshatra','ஜென்ம நட்சத்திரம்'))+':</b> '+esc(birthStarName)+'</p>'+
     '<p><b>'+esc(L('Birth paksha','பிறந்த பட்சம்'))+':</b> '+esc(birthPakshaLabel)+'</p>'+
     '<p><b>'+esc(L('Janma Nakshatra bird','ஜென்ம நட்சத்திரப் பட்சி'))+':</b> '+esc(BIRD_ICON[referenceBird]+' '+birdName(referenceBird))+'</p>'+
     '<p><b>'+esc(L('Birth source','பிறப்பு விவரம்'))+':</b> '+esc(birthSource)+'</p>'+
     '<p><b>'+esc(L('Pakshi-day paksha','பட்சி நாளின் பட்சம்'))+':</b> '+esc(dayPakshaLabel)+'</p>'+
     '<p><b>'+esc(L('Padu Pakshi','படுபட்சி'))+':</b> '+esc(padu)+'</p>'+
     '<p><b>'+esc(L('Friends','மித்துரு'))+':</b> '+esc(friends)+'</p>'+
     '<p><b>'+esc(L('Enemies','சத்துரு'))+':</b> '+esc(enemies)+'</p>'+
     status+
    '</div>'+power+
    '<div class="cal-pp-birds">'+renderBirdTimetable(model,referenceBird,referenceTs,offset)+'</div>';
  } catch(error) {
   if(myToken!==renderToken)return;
   result.innerHTML='<p class="cal-note">'+esc(L('Pancha Pakshi could not be calculated: ','பஞ்சபட்சியைக் கணக்கிட முடியவில்லை: ')+String(error?.message||error))+'</p>';
   console.warn('Calendar Janma Pancha Pakshi calculation failed.',error);
  }
 }

 function tick() {
  const target=$('#calPanchaPakshi');
  if(target&&api.getDaily())void render();
 }
 return {render,tick};
}