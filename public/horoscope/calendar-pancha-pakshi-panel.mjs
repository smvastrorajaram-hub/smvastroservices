// SMV CALENDAR — Janma Pancha Pakshi presentation.
// Reuses the existing Calendar date/time/location and the authoritative source rules.
// No separate birth inputs and no secondary worker are introduced.
import {
 BIRDS,ACTIVITIES,BIRD_RELATIONS,starBird,pakshaKey,buildPakshiDay,pakshiAt
} from './calendar-pancha-pakshi.mjs';
import {stars} from './calendar-data.mjs';

const MINUTE=60000,DAY=86400000;
const ACTIVITY_STRENGTH=[0.80,0.60,1.00,0.40,0.20];
const RATINGS={
 '1.00':{self:'Very Good'},'0.80':{friend:'Very Good',enemy:'Good'},'0.64':{self:'Good'},
 '0.60':{friend:'Good',enemy:'Average'},'0.48':{friend:'Good',enemy:'Average'},
 '0.40':{friend:'Average',enemy:'Average'},'0.36':{self:'Average'},
 '0.32':{friend:'Average',enemy:'Bad'},'0.24':{friend:'Average',enemy:'Very Bad'},
 '0.20':{friend:'Average',enemy:'Very Bad'},'0.16':{self:'Bad',friend:'Average',enemy:'Very Bad'},
 '0.12':{friend:'Bad',enemy:'Very Bad'},'0.08':{friend:'Bad',enemy:'Very Bad'},'0.04':{self:'Very Bad'}
};
const RATING_TA=Object.freeze({
 'Very Good':'மிகவும் நல்லது','Good':'நல்லது','Average':'சுமாரானது','Bad':'மோசமானது','Very Bad':'மிகவும் மோசமானது'
});
const BIRD_ICONS=['🦅','🦉','🐦','🐓','🦚'];
const DAY_NAMES=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function addDays(date,days){
 const [y,m,d]=String(date).split('-').map(Number);
 const value=new Date(Date.UTC(y,m-1,d+Number(days)));
 return String(value.getUTCFullYear()).padStart(4,'0')+'-'+
  String(value.getUTCMonth()+1).padStart(2,'0')+'-'+String(value.getUTCDate()).padStart(2,'0');
}
function localStamp(date,time,offsetMinutes){
 const match=String(time||'').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
 if(!match)throw new Error('Calendar solar time is unavailable.');
 const [year,month,day]=String(date).split('-').map(Number);
 const wall=Date.UTC(year,month-1,day,Number(match[1]),Number(match[2]),Number(match[3]||0));
 return wall-Number(offsetMinutes)*MINUTE;
}
function weekdayOf(date){
 const [year,month,day]=String(date).split('-').map(Number);
 return new Date(Date.UTC(year,month-1,day)).getUTCDay();
}

export function createPanchaPakshiPanel(api){
 const {$,L,esc,ta}=api;
 let renderToken=0;
 const modelCache=new Map(),dayCache=new Map();
 const birdName=index=>BIRDS[index]?.[ta()?'ta':'en']||'—';
 const activityName=index=>ACTIVITIES[index]?.[ta()?'ta':'en']||'—';
 const activityMeaning=index=>ACTIVITIES[index]?.[ta()?'meaningTa':'meaningEn']||'';
 const ratingName=value=>ta()?(RATING_TA[value]||'—'):(value||'—');
 const timeText=(timestamp,timezone,offset)=>{
  const date=new Date(Number(timestamp));
  if(timezone){
   try{
    return new Intl.DateTimeFormat('en-GB',{
     timeZone:String(timezone),hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
    }).format(date);
   }catch(_error){}
  }
  return new Date(Number(timestamp)+Number(offset)*MINUTE).toISOString().slice(11,19);
 };
 async function dayInfo(date,selectedDate,daily){
  const cfg=api.getCfg();
  const cacheKey=[date,Number(cfg.lat).toFixed(6),Number(cfg.lon).toFixed(6),String(cfg.timezone||''),Number(cfg.offset)].join('|');
  if(dayCache.has(cacheKey))return dayCache.get(cacheKey);
  const task=(async()=>{
   const dailyPanchang=String(date)===String(selectedDate)?daily?.en?.p:null;
   let sunrise=String(dailyPanchang?.sunrise||''),sunset=String(dailyPanchang?.sunset||'');
   if(!sunrise||!sunset){
    const noonInput=api.input(date,false,'12:00:00');
    const noon=await api.workerCall('panchang-at',noonInput);
    sunrise=String(noon?.sunrise||'');
    sunset=String(noon?.sunset||'');
   }
   if(!sunrise||!sunset)throw new Error(L('Sunrise or sunset could not be calculated for this location.','இந்த இடத்திற்கான சூரிய உதயம் அல்லது அஸ்தமனத்தை கணக்கிட முடியவில்லை.'));
   const riseInput=api.input(date,false,sunrise);
   const sunrisePanchang=await api.workerCall('panchang-at',riseInput);
   const tithi=Number(sunrisePanchang?.tithi?.number);
   if(!Number.isInteger(tithi)||tithi<1||tithi>30)throw new Error(L('Tithi at local sunrise is unavailable.','உள்ளூர் சூரிய உதய திதி கிடைக்கவில்லை.'));
   const setInput=api.input(date,false,sunset);
   return {
    date,sunrise,sunset,tithi,
    sunriseTs:localStamp(date,sunrise,riseInput.utcOffsetMinutes),
    sunsetTs:localStamp(date,sunset,setInput.utcOffsetMinutes),
    sunriseOffset:riseInput.utcOffsetMinutes,
    sunsetOffset:setInput.utcOffsetMinutes
   };
  })();
  dayCache.set(cacheKey,task);
  while(dayCache.size>12)dayCache.delete(dayCache.keys().next().value);
  try{return await task;}
  catch(error){if(dayCache.get(cacheKey)===task)dayCache.delete(cacheKey);throw error;}
 }
 async function buildSelectedModel(selected,daily){
  const selectedDate=String(selected.date||''),selectedTime=String(selected.time||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)||!selectedTime)throw new Error(L('Select a valid Calendar date and time.','சரியான Calendar தேதியையும் நேரத்தையும் தேர்வு செய்யவும்.'));
  const selectedInput=api.input(selectedDate,false,selectedTime);
  const selectedTimestamp=localStamp(selectedDate,selectedTime,selectedInput.utcOffsetMinutes);
  const selectedDay=await dayInfo(selectedDate,selectedDate,daily);
  const beforeSunrise=selectedTimestamp<selectedDay.sunriseTs;
  const anchorDate=beforeSunrise?addDays(selectedDate,-1):selectedDate;
  const anchorDay=beforeSunrise?await dayInfo(anchorDate,selectedDate,daily):selectedDay;
  const nextDate=addDays(anchorDate,1);
  let nextSunrise,nextOffset;
  if(nextDate===selectedDate){
   nextSunrise=selectedDay.sunrise;
   nextOffset=selectedDay.sunriseOffset;
  }else if(anchorDate===selectedDate&&daily?.nextSunrise){
   nextSunrise=String(daily.nextSunrise);
   nextOffset=api.input(nextDate,false,nextSunrise).utcOffsetMinutes;
  }else{
   const nextDay=await dayInfo(nextDate,selectedDate,daily);
   nextSunrise=nextDay.sunrise;
   nextOffset=nextDay.sunriseOffset;
  }
  const nextSunriseTs=localStamp(nextDate,nextSunrise,nextOffset);
  const cfg=api.getCfg();
  const key=[
   anchorDate,selectedDate,Number(cfg.lat).toFixed(6),Number(cfg.lon).toFixed(6),
   String(cfg.timezone||''),anchorDay.tithi,anchorDay.sunriseTs,anchorDay.sunsetTs,nextSunriseTs
  ].join('|');
  let cached=modelCache.get(key);
  if(!cached){
   const paksha=pakshaKey(anchorDay.tithi);
   const weekday=weekdayOf(anchorDate);
   const model=buildPakshiDay({
    weekday,paksha,sunriseTs:anchorDay.sunriseTs,sunsetTs:anchorDay.sunsetTs,nextSunriseTs
   });
   cached={anchorDate,anchorDay,nextDate,nextSunrise,nextSunriseTs,paksha,weekday,model};
   modelCache.set(key,cached);
   while(modelCache.size>8)modelCache.delete(modelCache.keys().next().value);
  }
  return {...cached,selectedTimestamp,selectedOffset:selectedInput.utcOffsetMinutes,selectedTime,selectedDate,beforeSunrise};
 }
 function ratingFor(factor,relationType){
  const key=Number(factor).toFixed(2);
  const known=RATINGS[key]?.[relationType];
  if(known)return known;
  const base={
   '1.00':'Very Good','0.80':'Very Good','0.64':'Good','0.60':'Good','0.48':'Good',
   '0.40':'Average','0.36':'Average','0.32':'Average','0.24':'Average','0.20':'Average',
   '0.16':'Bad','0.12':'Bad','0.08':'Bad','0.04':'Very Bad'
  }[key];
  if(!base)return '';
  const levels=['Very Bad','Bad','Average','Good','Very Good'];
  let index=levels.indexOf(base);
  if(relationType==='friend')index=Math.min(4,index+1);
  else if(relationType==='enemy')index=Math.max(0,index-1);
  return levels[index];
 }
 function relationType(bird,janmaBird,relation){
  if(bird===janmaBird)return 'self';
  if(relation.friend.includes(bird))return 'friend';
  if(relation.enemy.includes(bird))return 'enemy';
  return 'neutral';
 }
 function renderRows(model,janmaBird,relation,janmaMain,timezone,offset,live){
  return model.birds.map(row=>{
   const at=pakshiAt(model,row.bird,model.__selectedTimestamp);
   if(!at)return '';
   const type=relationType(row.bird,janmaBird,relation);
   const factor=ACTIVITY_STRENGTH[janmaMain]*ACTIVITY_STRENGTH[at.sub.activity];
   const rating=ratingFor(factor,type);
   const ratingClass=rating==='Very Good'?'is-very-good':
    rating==='Good'?'is-good':rating==='Average'?'is-average':
    rating==='Bad'?'is-bad':rating==='Very Bad'?'is-very-bad':'';
   const relationLabel=type==='self'?L('Janma bird','ஜென்மப் பட்சி'):
    type==='friend'?L('Friend','நட்பு'):type==='enemy'?L('Enemy','பகை'):L('Other','மற்றது');
   const active=live&&type==='self';
   return '<tr'+(type==='self'?' class="cal-pp-self-row'+(active?' is-live':'')+'"':'')+'>'+
    '<td><b>'+esc(BIRD_ICONS[row.bird]+' '+birdName(row.bird))+'</b><small>'+esc(relationLabel)+'</small></td>'+
    '<td>'+esc(activityName(at.period.activity))+'</td>'+
    '<td>'+esc(activityName(at.sub.activity))+'</td>'+
    '<td class="cal-pp-time-cell">'+esc(timeText(at.sub.startTs,timezone,offset)+' – '+timeText(at.sub.endTs,timezone,offset))+'</td>'+
    '<td><span class="cal-pp-rating '+ratingClass+'">'+esc(ratingName(rating))+'</span></td></tr>';
  }).join('');
 }
 async function render(){
  const target=$('#calPanchaPakshi'),daily=api.getDaily();
  if(!target||!daily)return;
  const token=++renderToken,selected=api.getSelected(),cfg=api.getCfg();
  const star=Number(cfg.star)+1;
  if(!Number.isInteger(star)||star<1||star>27){
   target.innerHTML='<p class="cal-pp-note">'+esc(L('Choose the Janma Nakshatra in the existing Calendar settings.','Calendar-இல் உள்ள நட்சத்திரத் தேர்வில் ஜென்ம நட்சத்திரத்தைத் தேர்வு செய்யவும்.'))+'</p>';
   return;
  }
  target.innerHTML='<div class="cal-pp-heading"><span>'+esc(L('Janma Pancha Pakshi','ஜென்ம பஞ்சபட்சி'))+'</span></div><p class="cal-pp-note">'+esc(L('Calculating the bird and its current activities…','பட்சியும் தற்போதைய தொழில்களும் கணக்கிடப்படுகின்றன…'))+'</p>';
  try{
   const entry=await buildSelectedModel(selected,daily);
   if(token!==renderToken)return;
   const janmaBird=starBird(star,entry.paksha);
   if(janmaBird<0)throw new Error(L('Janma bird is unavailable for the selected Nakshatra.','தேர்ந்தெடுத்த நட்சத்திரத்திற்கான ஜென்மப் பட்சியை கணக்கிட முடியவில்லை.'));
   const janmaAt=pakshiAt(entry.model,janmaBird,entry.selectedTimestamp);
   if(!janmaAt)throw new Error(L('The selected instant is outside the calculated Pakshi day.','தேர்ந்தெடுத்த நேரம் கணக்கிடப்பட்ட பட்சி நாளுக்கு வெளியே உள்ளது.'));
   const relation=BIRD_RELATIONS[entry.paksha][janmaBird];
   const starName=stars[star-1]?.[ta()?1:0]||'—';
   const friends=relation.friend.map(birdName).join(' · ');
   const enemies=relation.enemy.map(birdName).join(' · ');
   const timezone=String(cfg.timezone||'');
   const padu=birdName(entry.model.paduPakshi);
   const main=ACTIVITIES[janmaAt.period.activity];
   const sub=ACTIVITIES[janmaAt.sub.activity];
   const selectedModel={...entry.model,__selectedTimestamp:entry.selectedTimestamp};
   const rows=renderRows(selectedModel,janmaBird,relation,janmaAt.period.activity,timezone,entry.selectedOffset,Boolean(selected.live));
   const pakshaLabel=entry.paksha==='valar'?L('Valarpirai','வளர்பிறை'):L('Theipirai','தேய்பிறை');
   const statusText=ratingFor(ACTIVITY_STRENGTH[janmaAt.period.activity]*ACTIVITY_STRENGTH[janmaAt.sub.activity],'self');
   const selectedTimeLabel=timeText(entry.selectedTimestamp,timezone,entry.selectedOffset);
   target.innerHTML=
    '<div class="cal-pp-heading"><span>'+esc(L('Janma Pancha Pakshi','ஜென்ம பஞ்சபட்சி'))+'</span></div>'+
    '<div class="cal-pp-summary">'+
     '<p><b>'+esc(L('Janma Nakshatra','ஜென்ம நட்சத்திரம்'))+':</b> '+esc(starName)+'</p>'+
     '<p><b>'+esc(L('Janma bird','ஜென்மப் பட்சி'))+':</b> '+esc(BIRD_ICONS[janmaBird]+' '+birdName(janmaBird))+'</p>'+
     '<p><b>'+esc(L('Paksha','பட்சம்'))+':</b> '+esc(pakshaLabel)+'</p>'+
     '<p><b>'+esc(L('Padu Pakshi','படுபட்சி'))+':</b> '+esc(padu)+'</p>'+
     '<p><b>'+esc(L('Friends','மித்துரு'))+':</b> '+esc(friends)+'</p>'+
     '<p><b>'+esc(L('Enemies','சத்துரு'))+':</b> '+esc(enemies)+'</p>'+
    '</div>'+
    '<div class="cal-pp-current">'+
     '<strong>'+esc(L('Selected time','தேர்ந்தெடுத்த நேரம்'))+': '+esc(selectedTimeLabel)+'</strong>'+
     '<span><b>'+esc(L('Janma bird main activity','ஜென்மப் பட்சியின் முக்கியத் தொழில்'))+':</b> '+esc(activityName(janmaAt.period.activity))+
      ' · '+esc(timeText(janmaAt.period.startTs,timezone,entry.selectedOffset)+' – '+timeText(janmaAt.period.endTs,timezone,entry.selectedOffset))+'</span>'+
     '<span><b>'+esc(L('Janma bird sookshma activity','ஜென்மப் பட்சியின் சூட்சுமத் தொழில்'))+':</b> '+esc(activityName(janmaAt.sub.activity))+
      ' · '+esc(timeText(janmaAt.sub.startTs,timezone,entry.selectedOffset)+' – '+timeText(janmaAt.sub.endTs,timezone,entry.selectedOffset))+'</span>'+
     '<span>'+esc(ta()?main?.meaningTa||'':main?.meaningEn||'')+'</span>'+
     '<span>'+esc(ta()?sub?.meaningTa||'':sub?.meaningEn||'')+'</span>'+
     '<b class="cal-pp-verdict '+(statusText==='Very Good'||statusText==='Good'?'is-positive':statusText==='Average'?'is-average':'is-negative')+'">'+
      esc(L('Janma bird time status','ஜென்மப் பட்சியின் நேர நிலை'))+': '+esc(ratingName(statusText))+'</b>'+
    '</div>'+
    '<section class="cal-pp-power"><h4>'+esc(L('Friend / enemy bird activity and time status','நட்பு / பகைப் பட்சிகளின் தொழில் மற்றும் நேர நிலை'))+'</h4>'+
     '<div class="cal-pp-table-wrap"><table><thead><tr>'+
      '<th>'+esc(L('Bird / relation','பட்சி / உறவு'))+'</th>'+
      '<th>'+esc(L('Main activity','முக்கியத் தொழில்'))+'</th>'+
      '<th>'+esc(L('Sookshma activity','சூட்சுமத் தொழில்'))+'</th>'+
      '<th>'+esc(L('Time interval','நேரம்'))+'</th>'+
      '<th>'+esc(L('Status','நிலை'))+'</th>'+
     '</tr></thead><tbody>'+rows+'</tbody></table></div></section>'+
    '<p class="cal-pp-source-note">'+esc(L('Five status levels are derived from the existing Pancha Pakshi activity-strength and paksha-specific bird-relation rules.','ஐந்து நிலை நேரப் பலன்கள் ஏற்கனவே உள்ள பஞ்சபட்சி தொழில் வலிமை மற்றும் பட்சம் சார்ந்த நட்பு–பகை விதிகளின் அடிப்படையில் கணக்கிடப்படுகின்றன.'))+'</p>';
  }catch(error){
   if(token!==renderToken)return;
   target.innerHTML='<div class="cal-pp-heading"><span>'+esc(L('Janma Pancha Pakshi','ஜென்ம பஞ்சபட்சி'))+'</span></div><p class="cal-pp-note">'+esc(String(error?.message||error))+'</p>';
   console.warn('Calendar Janma Pancha Pakshi calculation failed.',error);
  }
 }
 return {render,tick(){if($('#calPanchaPakshi')&&api.getDaily())void render();}};
}
