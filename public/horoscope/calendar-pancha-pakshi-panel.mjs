// SMV CALENDAR - Pancha Pakshi panel.
// Uses the Calendar's saved Janma star (cfg.star) and the selected Calendar date.
// The selected date's sunrise paksha drives the star-to-bird mapping and relation table.
// Time division follows the book: five day periods of exactly 2h 24m from the local sunrise and five night periods of
// exactly 2h 24m from the local sunset; the five sookshma activities of every period last exactly 30/36/48/18/12
// minutes (see calendar-pancha-pakshi.mjs). Before sunrise the previous day's night is used.
import {BIRDS,ACTIVITIES,BIRD_RELATIONS,BIRD_ORDER,starBird,pakshaKey,buildPakshiDay,pakshiAt} from './calendar-pancha-pakshi.mjs';
import {stars} from './calendar-data.mjs';
import {sideWorkerCall} from './calendar-side-worker.mjs';

// The stylesheet is normally linked from the page; add it once if it is not.
if(typeof document!=='undefined'&&!document.querySelector('link[href*="calendar-pancha-pakshi.css"]')){
 const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./calendar-pancha-pakshi.css',import.meta.url).href;document.head.appendChild(link);
}

const MINUTE=60000;
const STRENGTH=[0.80,0.60,1.00,0.40,0.20];
const RATINGS={
 '1.00':{self:'Very Good'},'0.80':{friend:'Very Good',enemy:'Good'},'0.64':{self:'Good'},
 '0.60':{friend:'Good',enemy:'Average'},'0.48':{friend:'Good',enemy:'Average'},
 '0.40':{friend:'Average',enemy:'Average'},'0.36':{self:'Average'},
 '0.32':{friend:'Average',enemy:'Bad'},'0.24':{friend:'Average',enemy:'Very Bad'},
 '0.20':{friend:'Average',enemy:'Very Bad'},'0.16':{self:'Bad',friend:'Average',enemy:'Very Bad'},
 '0.12':{friend:'Bad',enemy:'Very Bad'},'0.08':{friend:'Bad',enemy:'Very Bad'},'0.04':{self:'Very Bad'}
};
const RATING_TA={'Very Good':'மிகவும் நல்லது',Good:'நல்லது',Average:'சுமாரானது',Bad:'மோசமானது','Very Bad':'மிகவும் மோசமானது'};
const ICON=['🦅','🦉','🐦','🐓','🦚'];

export function createPanchaPakshiPanel(api){
 const {$,L,esc,ta}=api;
 const cache=new Map();
 let token=0;
 const birdName=i=>BIRDS[i]?.[ta()?'ta':'en']||'—';
 const activityName=i=>ACTIVITIES[i]?.[ta()?'ta':'en']||'—';
 const clock=(ts,offset)=>{const s=new Date(Math.round(Number(ts)/1000)*1000+Number(offset)*MINUTE).toISOString();return s.slice(17,19)==='00'?s.slice(11,16):s.slice(11,19);};
 const addDays=(date,days)=>new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
 const stamp=(date,time,offset)=>{
  const m=String(time||'').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if(!m)throw new Error('Invalid solar time');
  return Date.parse(date+'T'+String(m[1]).padStart(2,'0')+':'+m[2]+':'+(m[3]||'00')+'Z')-Number(offset)*MINUTE;
 };
 // Sunrise, sunset, next sunrise and the tithi at sunrise come from the side worker (NOAA sunrise to the minute, so every
 // period boundary is a whole minute). Cached per date / place.
 async function modelFor(date){
  const cfg=api.getCfg(),key=[date,cfg.lat,cfg.lon,cfg.timezone||'',cfg.offset].join('|');
  if(cache.has(key))return cache.get(key);
  const task=(async()=>{
   const call=api.pakshiDay||(d=>sideWorkerCall('pakshi-day',api.input(d,false,'12:00')));
   const r=await call(date);
   const tithi=Number(r?.tithiAtSunrise);
   if(!r||!Number.isFinite(r.sunriseTs)||!Number.isFinite(r.sunsetTs)||!Number.isFinite(r.nextSunriseTs))throw new Error('Sunrise / sunset unavailable');
   if(!Number.isInteger(tithi)||tithi<1||tithi>30)throw new Error('Sunrise tithi unavailable');
   const paksha=pakshaKey(tithi),weekday=Number(r.weekday);
   return {date,paksha,weekday,sunriseTs:r.sunriseTs,sunsetTs:r.sunsetTs,nextSunriseTs:r.nextSunriseTs,model:buildPakshiDay({weekday,paksha,sunriseTs:r.sunriseTs,sunsetTs:r.sunsetTs,nextSunriseTs:r.nextSunriseTs})};
  })();
  cache.set(key,task);while(cache.size>8)cache.delete(cache.keys().next().value);
  try{return await task;}catch(e){if(cache.get(key)===task)cache.delete(key);throw e;}
 }
 function ratingFor(factor,type){
  const key=factor.toFixed(2),known=RATINGS[key]?.[type];
  if(known)return known;
  const base={
   '1.00':'Very Good','0.80':'Very Good','0.64':'Good','0.60':'Good','0.48':'Good',
   '0.40':'Average','0.36':'Average','0.32':'Average','0.24':'Average','0.20':'Average',
   '0.16':'Bad','0.12':'Bad','0.08':'Bad','0.04':'Very Bad'
  }[key];
  if(!base)return '';
  const levels=['Very Bad','Bad','Average','Good','Very Good'];
  let index=levels.indexOf(base);
  if(type==='friend')index=Math.min(4,index+1);
  else if(type==='enemy')index=Math.max(0,index-1);
  return levels[index];
 }
 function powerRows(model,referenceBird,relation,ts,offset,live){
  const order=BIRD_ORDER[model.paksha]||[0,1,2,3,4];
  return order.map(bird=>({bird,at:pakshiAt(model,bird,ts)})).filter(item=>item.at).map(({bird,at})=>{
   // Every bird's strength uses that bird's own main activity and current sookshma activity.
   const factor=STRENGTH[at.period.activity]*STRENGTH[at.sub.activity];
   const type=bird===referenceBird?'self':relation.friend.includes(bird)?'friend':relation.enemy.includes(bird)?'enemy':'';
   const rating=ratingFor(factor,type);
   const ratingClass=rating==='Very Good'?'is-very-good':rating==='Good'?'is-good':rating==='Average'?'is-average':rating==='Bad'?'is-bad':rating==='Very Bad'?'is-very-bad':'';
   const isLive=live&&bird===referenceBird;
   return '<tr'+(type==='self'?' class="cal-pp-self-row'+(isLive?' is-live':'')+'"':'')+'><td>'+esc(ICON[bird]+' '+birdName(bird))+(type==='self'?' <span class="cal-pp-self-mark">'+esc(L('Self bird','சுயப் பட்சி'))+'</span>':'')+'</td><td>'+esc(activityName(at.sub.activity))+'</td><td class="cal-pp-time-cell">'+esc(clock(at.sub.startTs,offset)+' – '+clock(at.sub.endTs,offset))+'</td><td><span class="cal-pp-rating '+ratingClass+'">'+esc(rating?(ta()?RATING_TA[rating]:rating):'—')+'</span></td></tr>';
  }).join('');
 }
 function timetable(entry,bird,ts,offset){
  const at=pakshiAt(entry.model,bird,ts);
  const rows=entry.model.birds[bird].periods.map(p=>{
   const current=Boolean(at)&&at.period.number===p.number;
   const label=(p.period==='day'?L('Day','பகல்'):L('Night','இரவு'))+' '+(p.index+1);
   const subs=p.sub.map(s=>{const live=current&&at.sub===s;return '<span class="cal-pp-sub'+(live?' is-live':'')+'"><b>'+esc(activityName(s.activity))+'</b> '+esc(clock(s.startTs,offset)+'–'+clock(s.endTs,offset))+'</span>';}).join('');
   return '<tr'+(current?' class="is-current"':'')+'><td class="cal-pp-pmeta"><b>'+esc(label)+'</b><br><span class="cal-pp-time-cell">'+esc(clock(p.startTs,offset)+' – '+clock(p.endTs,offset))+'</span><br><b class="cal-pp-main">'+esc(activityName(p.activity))+'</b></td><td class="cal-pp-subs">'+subs+'</td></tr>';
  }).join('');
  return '<details class="cal-pp-timetable"><summary>'+esc(L('Full day timetable with sookshma start / end times','முழு நாள் அட்டவணை – சூட்சும தொடக்க / முடிவு நேரம்'))+'</summary><div class="cal-pp-table-wrap"><table><thead><tr><th>'+esc(L('Period · time · main activity','பகுதி · நேரம் · தொழில்'))+'</th><th>'+esc(L('Sookshma activities (start–end)','சூட்சும தொழில்கள் (தொடக்கம்–முடிவு)'))+'</th></tr></thead><tbody>'+rows+'</tbody></table></div></details>';
 }
 async function render(){
  const target=$('#calPanchaPakshi'),daily=api.getDaily();if(!target||!daily)return;
  const myToken=++token,selected=api.getSelected(),cfg=api.getCfg();
  const star=Number(cfg.star)+1;
  if(!Number.isInteger(star)||star<1||star>27){target.replaceChildren();return;}
  target.innerHTML='<div class="cal-pp-heading"><span>'+esc(L('Pancha Pakshi','பஞ்சபட்சி'))+'</span></div>';
  try{
   let entry=await modelFor(selected.date);if(myToken!==token)return;
   const input=api.input(selected.date,false,selected.time||'12:00');
   const live=Boolean(selected.live);const ts=live?Date.now():stamp(selected.date,selected.time||'12:00',input.utcOffsetMinutes);
   // Before today's sunrise the Pakshi-day (weekday, paksha, night periods) still belongs to the previous date.
   let beforeSunrise=false;
   if(ts<entry.sunriseTs){entry=await modelFor(addDays(selected.date,-1));beforeSunrise=true;if(myToken!==token)return;}
   const referenceBird=starBird(star,entry.paksha);
   if(referenceBird<0)throw new Error('Janma bird unavailable');
   const relation=BIRD_RELATIONS[entry.paksha][referenceBird],at=pakshiAt(entry.model,referenceBird,ts);
   const offset=input.utcOffsetMinutes;
   const starName=stars[star-1]?.[ta()?1:0]||'—';
   const friends=relation.friend.map(birdName).join(' · '),enemies=relation.enemy.map(birdName).join(' · ');
   const padu=birdName(entry.model.paduPakshi);
   const nextSub=at?at.period.sub[at.period.sub.indexOf(at.sub)+1]:null;
   const periodName=at?((at.period.period==='day'?L('Day','பகல்'):L('Night','இரவு'))+' '+(at.period.index+1)):'';
   const current=at?'<div class="cal-pp-current"><strong>'+esc(L('Janma bird','ஜென்மப் பட்சி'))+': '+esc(ICON[referenceBird]+' '+birdName(referenceBird))+'</strong><span>'+esc(L('Main activity','முக்கியத் தொழில்'))+': '+esc(activityName(at.period.activity))+' · '+esc(clock(at.period.startTs,offset)+' – '+clock(at.period.endTs,offset))+' ('+esc(periodName)+')</span><span>'+esc(L('Sub-activity','சூட்சுமத் தொழில்'))+': '+esc(activityName(at.sub.activity))+' · '+esc(clock(at.sub.startTs,offset)+' – '+clock(at.sub.endTs,offset))+'</span>'+(nextSub?'<span>'+esc(L('Next sub-activity','அடுத்த சூட்சுமம்'))+': '+esc(activityName(nextSub.activity))+' · '+esc(clock(nextSub.startTs,offset)+' – '+clock(nextSub.endTs,offset))+'</span>':(at.next?'<span>'+esc(L('Next main activity','அடுத்த தொழில்'))+': '+esc(activityName(at.next.activity))+' · '+esc(clock(at.next.startTs,offset))+'</span>':''))+'</div>':'';
   const method='<p class="cal-pp-method">'+esc(L('Pakshi day','பட்சி நாள்'))+': '+esc(entry.date)+' · '+esc(L('Sunrise','சூரிய உதயம்'))+' '+esc(clock(entry.sunriseTs,offset))+' · '+esc(L('Sunset','அஸ்தமனம்'))+' '+esc(clock(entry.sunsetTs,offset))+(beforeSunrise?' · '+esc(L('before sunrise – previous Pakshi day','சூரிய உதயத்திற்கு முன் – முந்தைய பட்சி நாள்')):'')+'<br>'+esc(L('Each period is exactly 2 h 24 m from sunrise (day) / sunset (night); sookshma activities last 30/36/48/18/12 minutes as in the book.','ஒவ்வொரு பகுதியும் சூரிய உதயம் (பகல்) / அஸ்தமனம் (இரவு) முதல் சரியாக 2 மணி 24 நிமிடம்; சூட்சும தொழில்கள் புத்தகப்படி 30/36/48/18/12 நிமிடங்கள்.'))+'</p>';
   const power=at?'<section class="cal-pp-power"><div class="cal-pp-table-wrap"><table><tbody>'+powerRows(entry.model,referenceBird,relation,ts,offset,live)+'</tbody></table></div></section>':'';
   target.innerHTML='<div class="cal-pp-heading"><span>'+esc(L('Pancha Pakshi','பஞ்சபட்சி'))+'</span></div>'+
    '<div class="cal-pp-summary"><p><b>'+esc(L('Janma Nakshatra','ஜென்ம நட்சத்திரம்'))+':</b> '+esc(starName)+'</p><p><b>'+esc(L('Janma bird','ஜென்மப் பட்சி'))+':</b> '+esc(ICON[referenceBird]+' '+birdName(referenceBird))+'</p><p><b>'+esc(L('Paksha','பட்சம்'))+':</b> '+esc(entry.paksha==='valar'?L('Valarpirai','வளர்பிறை'):L('Theipirai','தேய்பிறை'))+'</p><p><b>'+esc(L('Padu Pakshi','படுபட்சி'))+':</b> '+esc(padu)+'</p><p><b>'+esc(L('Friends','மித்துரு'))+':</b> '+esc(friends)+'</p><p><b>'+esc(L('Enemies','சத்துரு'))+':</b> '+esc(enemies)+'</p></div>'+
    current+method+power+(at?timetable(entry,referenceBird,ts,offset):'');
  }catch(error){if(myToken!==token)return;target.innerHTML='<div class="cal-pp-heading"><span>'+esc(L('Pancha Pakshi','பஞ்சபட்சி'))+'</span></div><p>'+esc(String(error?.message||error))+'</p>';console.warn('Calendar Pancha Pakshi calculation failed.',error);}
 }
 return {render,tick(){if($('#calPanchaPakshi')&&api.getDaily())void render();}};
}
