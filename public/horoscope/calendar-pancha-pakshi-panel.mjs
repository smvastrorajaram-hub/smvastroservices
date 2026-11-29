// SMV CALENDAR - Pancha Pakshi panel.
// Uses the Calendar's saved Janma star (cfg.star) and the selected Calendar date.
// The selected date's sunrise paksha drives the star-to-bird mapping and relation table.
import {BIRDS,ACTIVITIES,BIRD_RELATIONS,starBird,pakshaKey,buildPakshiDay,pakshiAt} from './calendar-pancha-pakshi.mjs';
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
 const clock=(ts,offset)=>new Date(Number(ts)+Number(offset)*MINUTE).toISOString().slice(11,19);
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
 function periodTable(model,periodType,referenceBird,offset){
  const isDay=periodType==='day',base=isDay?0:5;
  const heading=isDay?L('Day','பகல்'):L('Night','இரவு');
  const range=isDay
   ?clock(model.sunriseTs,offset)+' – '+clock(model.sunsetTs,offset)
   :clock(model.sunsetTs,offset)+' – '+clock(model.nextSunriseTs,offset);
  const rows=Array.from({length:5},(_,slot)=>{
   const periods=model.birds.map(row=>row.periods[base+slot]);
   const first=periods[0];
   const cells=periods.map(p=>{
    const sub=p.sub.map(item=>'<li><span>'+esc(activityName(item.activity))+'</span><time>'+esc(clock(item.startTs,offset))+'–'+esc(clock(item.endTs,offset))+'</time></li>').join('');
    return '<td><div class="cal-pp-main-activity">'+esc(activityName(p.activity))+'</div><div class="cal-pp-time">'+esc(clock(p.startTs,offset)+' – '+clock(p.endTs,offset))+'</div><details><summary>'+esc(L('Sub-activities','சூட்சுமத் தொழில்கள்'))+'</summary><ol>'+sub+'</ol></details></td>';
   }).join('');
   return '<tr><th scope="row">'+(slot+1)+'<small>'+esc(clock(first.startTs,offset)+' – '+clock(first.endTs,offset))+'</small></th>'+cells+'</tr>';
  }).join('');
  const headers=model.birds.map(row=>'<th scope="col"'+(row.bird===referenceBird?' class="is-janma"':'')+'>'+esc(ICON[row.bird]+' '+birdName(row.bird))+(row.bird===referenceBird?'<small>'+esc(L('Janma bird','ஜென்மப் பட்சி'))+'</small>':'')+'</th>').join('');
  return '<section class="cal-pp-session"><div class="cal-pp-session-heading"><h4>'+esc(heading)+'</h4><time>'+esc(range)+'</time></div><div class="cal-pp-table-wrap"><table class="cal-pp-schedule"><thead><tr><th scope="col">'+esc(L('Period','காலம்'))+'</th>'+headers+'</tr></thead><tbody>'+rows+'</tbody></table></div></section>';
 }
 function powerRows(model,referenceBird,relation,ts,main){
  return model.birds.map(row=>{
   const at=pakshiAt(model,row.bird,ts);if(!at)return '';
   const factor=STRENGTH[main]*STRENGTH[at.sub.activity];
   const type=row.bird===referenceBird?'self':relation.friend.includes(row.bird)?'friend':relation.enemy.includes(row.bird)?'enemy':'';
   const label=type==='self'?L('Self','சுயம்'):type==='friend'?L('Friend','நட்பு'):type==='enemy'?L('Enemy','பகை'):'—';
   const rating=RATINGS[factor.toFixed(2)]?.[type]||'';
   return '<tr><td>'+esc(ICON[row.bird]+' '+birdName(row.bird))+'</td><td>'+esc(activityName(at.sub.activity))+'</td><td>'+esc(label)+'</td><td>'+factor.toFixed(2)+'</td><td>'+esc(rating?(ta()?RATING_TA[rating]:rating):'—')+'</td></tr>';
  }).join('');
 }
 async function render(){
  const target=$('#calPanchaPakshi'),daily=api.getDaily();if(!target||!daily)return;
  const myToken=++token,selected=api.getSelected(),cfg=api.getCfg();
  const star=Number(cfg.star)+1;
  if(!Number.isInteger(star)||star<1||star>27){target.replaceChildren();return;}
  target.innerHTML='<h3>'+esc(L('Pancha Pakshi','பஞ்சபட்சி'))+'</h3>';
  try{
   const entry=await modelFor(selected.date);if(myToken!==token)return;
   const referenceBird=starBird(star,entry.paksha);
   if(referenceBird<0)throw new Error('Janma bird unavailable');
   const input=api.input(selected.date,false,selected.time||'12:00');
   const ts=selected.date===api.getLocalNow().slice(0,10)&&!selected.time?Date.now():stamp(selected.date,selected.time||'12:00',input.utcOffsetMinutes);
   const relation=BIRD_RELATIONS[entry.paksha][referenceBird],at=pakshiAt(entry.model,referenceBird,ts);
   const offset=input.utcOffsetMinutes;
   const starName=stars[star-1]?.[ta()?1:0]||'—';
   const friends=relation.friend.map(birdName).join(' · '),enemies=relation.enemy.map(birdName).join(' · ');
   const padu=birdName(entry.model.paduPakshi);
   const current=at?'<div class="cal-pp-current"><strong>'+esc(L('Janma bird','ஜென்மப் பட்சி'))+': '+esc(ICON[referenceBird]+' '+birdName(referenceBird))+'</strong><span>'+esc(activityName(at.period.activity))+' · '+esc(activityName(at.sub.activity))+'</span></div>':'';
   const power=at?'<section class="cal-pp-power"><h4>'+esc(L('Power Factor and strength results','சக்தி காரணி மற்றும் பலன்'))+'</h4><div class="cal-pp-table-wrap"><table><thead><tr><th>'+esc(L('Bird','பட்சி'))+'</th><th>'+esc(L('Current sub-activity','தற்போதைய சூட்சுமத் தொழில்'))+'</th><th>'+esc(L('Janma relation','ஜென்மப் பட்சியுடனான உறவு'))+'</th><th>'+esc(L('Power Factor','சக்தி காரணி'))+'</th><th>'+esc(L('Strength result','வலிமைப் பலன்'))+'</th></tr></thead><tbody>'+powerRows(entry.model,referenceBird,relation,ts,at.period.activity)+'</tbody></table></div></section>':'';
   target.innerHTML='<h3>'+esc(L('Pancha Pakshi','பஞ்சபட்சி'))+'</h3>'+
    '<div class="cal-pp-summary"><p><b>'+esc(L('Janma Nakshatra','ஜென்ம நட்சத்திரம்'))+':</b> '+esc(starName)+'</p><p><b>'+esc(L('Janma bird','ஜென்மப் பட்சி'))+':</b> '+esc(ICON[referenceBird]+' '+birdName(referenceBird))+'</p><p><b>'+esc(L('Paksha','பட்சம்'))+':</b> '+esc(entry.paksha==='valar'?L('Valarpirai','வளர்பிறை'):L('Theipirai','தேய்பிறை'))+'</p><p><b>'+esc(L('Padu Pakshi','படுபட்சி'))+':</b> '+esc(padu)+'</p><p><b>'+esc(L('Friends','மித்துரு'))+':</b> '+esc(friends)+'</p><p><b>'+esc(L('Enemies','சத்துரு'))+':</b> '+esc(enemies)+'</p></div>'+
    current+'<div class="cal-pp-schedule-pair">'+periodTable(entry.model,'day',referenceBird,offset)+periodTable(entry.model,'night',referenceBird,offset)+'</div>'+power;
  }catch(error){if(myToken!==token)return;target.innerHTML='<h3>'+esc(L('Pancha Pakshi','பஞ்சபட்சி'))+'</h3><p>'+esc(String(error?.message||error))+'</p>';console.warn('Calendar Pancha Pakshi calculation failed.',error);}
 }
 return {render,tick(){if($('#calPanchaPakshi')&&api.getDaily())void render();}};
}
