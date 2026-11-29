// SMV CALENDAR - Pancha Pakshi panel.
// Uses the Calendar's saved Janma star (cfg.star) and the selected Calendar date.
// The selected date's sunrise paksha drives the star-to-bird mapping and relation table.
import {BIRDS,ACTIVITIES,BIRD_RELATIONS,starBird,pakshaKey,buildPakshiDay} from './calendar-pancha-pakshi.mjs';
import {stars} from './calendar-data.mjs';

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
 const clock=(ts,offset)=>new Date(Math.round((Number(ts)+Number(offset)*MINUTE)/1000)*1000).toISOString().slice(11,19);
 const addDays=(date,days)=>new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
 const stamp=(date,time,offset)=>{
  const m=String(time||'').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if(!m)throw new Error('Invalid solar time');
  return Date.parse(date+'T'+String(m[1]).padStart(2,'0')+':'+m[2]+':'+(m[3]||'00')+'Z')-Number(offset)*MINUTE;
 };
 async function sunriseAt(date){
  let value=await api.workerCall('sunrise',api.input(date,false,'12:00'));
  if(!value)throw new Error('Sunrise unavailable');
  let input=api.input(date,false,value);
  for(let i=0;i<2;i++){const refined=await api.workerCall('sunrise',input);if(!refined||refined===value)break;value=refined;input=api.input(date,false,value);}
  return {time:String(value),input};
 }
 async function modelFor(date){
  const cfg=api.getCfg(),key=[date,cfg.lat,cfg.lon,cfg.timezone||'',cfg.offset].join('|');
  if(cache.has(key))return cache.get(key);
  const task=(async()=>{
   const input=api.input(date,false,'12:00'),p=await api.workerCall('panchang-at',input);
   if(!p?.sunrise||!p?.sunset)throw new Error('Sunrise / sunset unavailable');
   const riseInput=api.input(date,false,p.sunrise),setInput=api.input(date,false,p.sunset);
   const riseP=await api.workerCall('panchang-at',riseInput),nextDate=addDays(date,1),next=await sunriseAt(nextDate);
   const tithi=Number(riseP?.tithi?.number);
   if(!Number.isInteger(tithi)||tithi<1||tithi>30)throw new Error('Sunrise tithi unavailable');
   const sunriseTs=stamp(date,p.sunrise,riseInput.utcOffsetMinutes);
   const sunsetTs=stamp(date,p.sunset,setInput.utcOffsetMinutes);
   const nextSunriseTs=stamp(nextDate,next.time,next.input.utcOffsetMinutes);
   const paksha=pakshaKey(tithi),weekday=new Date(date+'T12:00:00Z').getUTCDay();
   return {paksha,sunriseTs,sunsetTs,nextSunriseTs,model:buildPakshiDay({weekday,paksha,sunriseTs,sunsetTs,nextSunriseTs})};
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
 function powerRows(slot,referenceBird,relation,offset,janmaAt,activeBird){
  return slot.segments.map(segment=>{
   const bird=segment.bird;
   const type=bird===referenceBird?'self':relation.friend.includes(bird)?'friend':relation.enemy.includes(bird)?'enemy':'';
   const isSelf=type==='self';
   const factor=STRENGTH[janmaAt.activity]*STRENGTH[segment.activity];
   const rating=ratingFor(factor,type);
   const ratingClass=rating==='Very Good'?'is-very-good':rating==='Good'?'is-good':rating==='Average'?'is-average':rating==='Bad'?'is-bad':rating==='Very Bad'?'is-very-bad':'';
   return '<tr class="cal-pp-sukshma-row'+(isSelf?' cal-pp-self-row':'')+(bird===activeBird?' cal-pp-active-row':'')+'">'+
    '<td class="cal-pp-bird-cell">'+esc(ICON[bird]+' '+birdName(bird))+(isSelf?'<span class="cal-pp-self-mark">'+esc(L('Self bird','சுயப் பட்சி'))+'</span>':'')+'</td>'+
    '<td>'+esc(activityName(segment.activity))+'</td>'+
    '<td class="cal-pp-time-cell">'+esc(clock(segment.startTs,offset)+' – '+clock(segment.endTs,offset))+'</td>'+
    '<td><span class="cal-pp-rating '+ratingClass+'">'+esc(rating?(ta()?RATING_TA[rating]:rating):'—')+'</span></td>'+
    '</tr>';
  }).join('');
 }
 async function render(){
  const target=$('#calPanchaPakshi'),daily=api.getDaily();if(!target||!daily)return;
  const myToken=++token,selected=api.getSelected(),cfg=api.getCfg();
  const star=Number(cfg.star)+1;
  if(!Number.isInteger(star)||star<1||star>27){target.replaceChildren();return;}
  target.innerHTML='<div class="cal-pp-heading"><span>'+esc(L('Pancha Pakshi','பஞ்சபட்சி'))+'</span></div>';
  try{
   const entry=await modelFor(selected.date);if(myToken!==token)return;
   const referenceBird=starBird(star,entry.paksha);
   if(referenceBird<0)throw new Error('Janma bird unavailable');
   const input=api.input(selected.date,false,selected.time||'12:00');
   const todayLocal=new Date(Date.now()+Number(input.utcOffsetMinutes)*MINUTE).toISOString().slice(0,10);
   const live=Boolean(selected.live)&&selected.date===todayLocal;
   const ts=live?Date.now():stamp(selected.date,selected.time||'12:00',input.utcOffsetMinutes);
   const relation=BIRD_RELATIONS[entry.paksha][referenceBird];
   const slot=entry.model.slots.find(item=>ts>=item.startTs&&ts<item.endTs)||null;
   const janmaAt=slot?entry.model.birds[referenceBird].periods.find(item=>item.number===slot.number):null;
   const activeAt=slot?.segments.find(item=>ts>=item.startTs&&ts<item.endTs)||null;
   const offset=input.utcOffsetMinutes;
   const starName=stars[star-1]?.[ta()?1:0]||'—';
   const friends=relation.friend.map(birdName).join(' · '),enemies=relation.enemy.map(birdName).join(' · ');
   const padu=birdName(entry.model.paduPakshi);
   const current=janmaAt?'<div class="cal-pp-current"><strong>'+esc(L('Janma bird','ஜென்மப் பட்சி'))+': '+esc(ICON[referenceBird]+' '+birdName(referenceBird))+'</strong><span>'+esc(L('Janma bird activity','ஜென்மப் பட்சியின் தொழில்'))+': '+esc(activityName(janmaAt.activity))+' · '+esc(clock(janmaAt.startTs,offset)+' – '+clock(janmaAt.endTs,offset))+'</span>'+(activeAt?'<span>'+esc(L('Active bird now','தற்போது செயல்படும் பட்சி'))+': '+esc(ICON[activeAt.bird]+' '+birdName(activeAt.bird))+' · '+esc(activityName(activeAt.activity))+'</span>':'')+'</div>':'';
   const power=slot&&janmaAt?'<section class="cal-pp-power"><div class="cal-pp-table-wrap"><table><thead><tr><th>'+esc(L('Bird','பட்சி'))+'</th><th>'+esc(L('Activity','தொழில்'))+'</th><th>'+esc(L('Time','நேரம்'))+'</th><th>'+esc(L('Result','பலன்'))+'</th></tr></thead><tbody>'+powerRows(slot,referenceBird,relation,offset,janmaAt,activeAt?.bird??-1)+'</tbody></table></div></section>':'';
   target.innerHTML='<div class="cal-pp-heading"><span>'+esc(L('Pancha Pakshi','பஞ்சபட்சி'))+'</span></div>'+
    '<div class="cal-pp-summary"><p><b>'+esc(L('Janma Nakshatra','ஜென்ம நட்சத்திரம்'))+':</b> '+esc(starName)+'</p><p><b>'+esc(L('Janma bird','ஜென்மப் பட்சி'))+':</b> '+esc(ICON[referenceBird]+' '+birdName(referenceBird))+'</p><p><b>'+esc(L('Paksha','பட்சம்'))+':</b> '+esc(entry.paksha==='valar'?L('Valarpirai','வளர்பிறை'):L('Theipirai','தேய்பிறை'))+'</p><p><b>'+esc(L('Padu Pakshi','படுபட்சி'))+':</b> '+esc(padu)+'</p><p><b>'+esc(L('Friends','மித்துரு'))+':</b> '+esc(friends)+'</p><p><b>'+esc(L('Enemies','சத்துரு'))+':</b> '+esc(enemies)+'</p></div>'+
    current+power;
  }catch(error){if(myToken!==token)return;target.innerHTML='<div class="cal-pp-heading"><span>'+esc(L('Pancha Pakshi','பஞ்சபட்சி'))+'</span></div><p>'+esc(String(error?.message||error))+'</p>';console.warn('Calendar Pancha Pakshi calculation failed.',error);}
 }
 return {render,tick(){if($('#calPanchaPakshi')&&api.getDaily())void render();}};
}
