// SMV CALENDAR - Sarva Muhurtha evaluation engine (pure JavaScript, no browser / WASM dependency).
//
// Input  : a "day context" built by calendar-muhurta-day.mjs (tithi / nakshatra / yoga / karana segments, the
//          Lagna and the sign of every graha minute by minute, Jupiter/Venus combustion, Rahu Kalam ...).
// Output : for each of the 27 activities of the book's Sarva Muhurtha table, the exact time windows of the day in
//          which Nakshatra, Tithi, Lagna, Tamil month, weekday and the "other conditions" are all satisfied.
//
// A rule fails as a whole when any of its conditions fails; nothing is guessed. Every result is a deterministic
// function of the context, so the same date always gives the same answer.
import {SARVA_MUHURTA_RULES,TAMIL_MONTHS,karanaKeyFromNumber} from './calendar-karyangal-data.mjs';

const MALEFICS=[0,2,6,7,8];            // Sun, Mars, Saturn, Rahu, Ketu
const GRAHA_COUNT=9;                    // Sun Moon Mars Mercury Jupiter Venus Saturn Rahu Ketu
const MAHAPATA_YOGAS=[17,27];
const WEEKDAY_SOOLAM=['west','east','north','north','south','west','east'];
const CARDINAL_DIRECTIONS=new Set(['north','south','east','west']);
const YOGINI_LEFT_OF={north:'west',east:'north',south:'east',west:'south'};           // Vyatipata, Vaidhriti - avoided in every subha karyam
const VISHTI=6;                         // Karana key of Vishti (Bhadra)
const minute=60000;
const norm=n=>((n%360)+360)%360;

export function isPushkaraNavamsa(sign,longitude){
 const degree=norm(longitude)%30;
 const navamsa=Math.min(8,Math.floor(degree/(30/9)));
 const allowed=([0,4,8].includes(Number(sign))?[6,8]
  :[1,5,9].includes(Number(sign))?[2,4]
  :[2,6,10].includes(Number(sign))?[5,7]
  :[0,2]);
 return Number.isInteger(Number(sign))&&Number(sign)>=0&&Number(sign)<12&&allowed.includes(navamsa);
}
export const tithiIndex15=t=>{const n=Number(t);return n===30?0:(n>15?n-15:n);};
const wrap=n=>((n%12)+12)%12;
const profileNumbers=(profile,many,one)=>{
 const raw=profile?.[many]??profile?.[one];
 const values=Array.isArray(raw)?raw:(raw===undefined||raw===null||raw===''?[]:[raw]);
 const max=many==='stars'||many==='eldestStars'?27:many==='weekdays'?6:11;
 const min=many==='stars'||many==='eldestStars'?1:0;
 return [...new Set(values.map(Number).filter(value=>Number.isInteger(value)&&value>=min&&value<=max))];
};

function beneficConnection(cell){
 const lagna=cell.lagna;
 const aspect=(sign,kind)=>{const d=wrap(lagna-sign);return kind==='J'?[0,4,6,8].includes(d):[0,6].includes(d);};
 if(aspect(cell.signs[4],'J'))return 4;           // Jupiter (in Lagna or aspecting it: 5th, 7th, 9th)
 if(aspect(cell.signs[5],'V'))return 5;           // Venus
 if(aspect(cell.signs[3],'V'))return 3;           // Mercury
 if(cell.tithi<=15&&aspect(cell.signs[1],'V'))return 1;   // waxing Moon
 return -1;
}
const houseSign=(cell,house)=>wrap(cell.lagna+house-1);
const occupiedBy=(cell,sign)=>{const out=[];for(let g=0;g<GRAHA_COUNT;g++)if(cell.signs[g]===sign)out.push(g);return out;};

// Checks one rule against one cell (a stretch of time during which every astronomical state is constant).
function checkCell(rule,cell,ctx,profile){
 const weekday=effectiveWeekday(cell,ctx);
 const fails=[];
 const tags=[];
 const nakGrade=rule.nakMap.get(cell.nak);
 if(rule.requiredProfile&&profile?.scope!==rule.requiredProfile)fails.push('profile');
 if(nakGrade===undefined)fails.push('nak');
 const tithiGrade=rule.tithiMap.get(tithiIndex15(cell.tithi));
 if(tithiGrade===undefined)fails.push('tithi');

 let lagnaGrade='';
 if(rule.lagnaMode==='list'){
  const g=rule.lagnaMap.get(cell.lagna);
  if(g===undefined)fails.push('lagna');else lagnaGrade=g;
 }else{
  const b=beneficConnection(cell);          // "சுபர் பார்த்த லக்கினம்" / "சுப சம்பந்தமுள்ள லக்கினம்"
  if(b<0)fails.push('lagna');else tags.push({code:'beneficLagna',planet:b});
 }
 if(rule.noMaleficInLagna&&occupiedBy(cell,cell.lagna).some(g=>MALEFICS.includes(g)))fails.push('lagnaMalefic');
 if(rule.houseClean){
  const dirty=rule.houseClean.filter(h=>occupiedBy(cell,houseSign(cell,h)).length>0);
  if(dirty.length)fails.push('house');
 }
 if(rule.badIn){
  for(const bad of rule.badIn)for(const h of bad.houses)for(const g of occupiedBy(cell,houseSign(cell,h)))if(bad.planets.includes(g)){fails.push('badPlanet');break;}
 }
 if(rule.gsAsta&&(cell.asta.jupiter||cell.asta.venus))fails.push('asta');
 if(rule.venusVakra){
  if(typeof cell.venusRetrograde!=='boolean')fails.push('planetStateUnavailable');
  else if(cell.venusRetrograde)fails.push('venusRetrograde');
 }
 if(rule.sunSignAvoid&&rule.sunSignAvoid.includes(cell.sunSign))fails.push('sunSign');
 if(rule.chaturmasAvoid&&isChaturmasLunarTithi(ctx.lunarMonth,cell.tithi))fails.push('chaturmas');
 if(rule.weekdayBad&&rule.weekdayBad.includes(weekday))fails.push('weekday');
 const birthWeekdays=profileNumbers(profile,'weekdays','weekday');
 if(rule.janmaVaraCaution&&birthWeekdays.includes(weekday))fails.push('janmaVara');
 if(rule.weekdayCautionGive&&profile?.transactionType==='give'&&rule.weekdayCautionGive.includes(weekday))fails.push('weekdayGive');
 const strict=!rule.mrutaExempt;
 if(strict){
  if(ctx.mruta.includes(cell.nak))fails.push('mruta');
  if(ctx.ardraDays!==null&&ctx.ardraDays<10)fails.push('ardra');
  if(MAHAPATA_YOGAS.includes(cell.yoga))fails.push('yoga');
 }
 const vishti=karanaKeyFromNumber(cell.karana)===VISHTI;
 if(vishti){
  if(rule.vishtiOk)tags.push({code:'vishtiGood'});else fails.push('vishti');
 }
 const birthStars=profileNumbers(profile,'stars','star');
 if(rule.janmaStarBlocks&&profile?.scope!=='vivaham'&&birthStars.includes(cell.nak))fails.push('janmaStar');
 if(rule.yajamanaTaraBala){
  const birth=Number(profile?.yajamanaStar);
  if(!Number.isInteger(birth)||birth<1||birth>27)fails.push('profile');
  else{
   const tara=taraBalaFromNakshatras(birth,cell.nak);
   if(!tara?.favourable)fails.push('yajamanaTara');
  }
 }
 if(rule.femaleDeityDualLagna&&lagnaGrade==='S'&&profile?.deityGender!=='female')fails.push('femaleDeityLagna');
 if(rule.houseOwnerMritNakshatra){
  const birth=Number(profile?.homeOwnerStar);
  if(!Number.isInteger(birth)||birth<1||birth>27)fails.push('profile');
  else if(cell.nak===((birth-1+21)%27)+1)fails.push('houseOwnerMruta');
 }
 if(rule.agniVasaEarthOnly){
  const remainder=agniVasaRemainder(cell.tithi,weekday);
  if(remainder!==0&&remainder!==3)fails.push('akashaPatalaYogini');
  else tags.push({code:'agniVasaEarth'});
 }
 if(rule.yoginiAvoid||rule.soolamNote){
  const direction=String(profile?.travelDirection||'');
  if(!CARDINAL_DIRECTIONS.has(direction))fails.push('profile');
  else{
   if(rule.soolamNote&&shoolaTravelBlocked(weekday,direction))fails.push('soolam');
   if(rule.yoginiAvoid){
    const blocked=yoginiTravelBlocked(cell.tithi,direction);
    if(blocked===null)fails.push('yoginiUnresolved');
    else if(blocked)fails.push('yogini');
   }
  }
 }
 if(rule.requiredProfile==='pumsavanam'&&Number(profile?.pregnancyMonth)!==3)fails.push('pregnancyMonth');
 if(rule.requiredProfile==='aabaranam'&&profile?.wearerGender!=='female')fails.push('wearerGender');
 if(rule.requiredProfile==='kathirarukka'&&profile?.ritualWitnessPresent!==true)fails.push('ritualWitness');
 if(rule.id==='vivaham'&&profile?.scope==='vivaham'){
  const eldestStars=profileNumbers(profile,'eldestStars','eldestStar');
  if(rule.janmaStarCaution&&eldestStars.includes(cell.nak))fails.push('janmaStar');
  const birthRasis=profileNumbers(profile,'rasis','rasi');
  if(birthRasis.some(rasi=>wrap(cell.signs[1]-rasi)===7))fails.push('janmaRasiChandrashtama');
  const birthLagnas=profileNumbers(profile,'lagnas','lagna');
  if(birthLagnas.some(lagna=>wrap(cell.lagna-lagna)===7))fails.push('janmaLagnaAshtama');
 }
 if(cell.pushkaraNavamsa)tags.push({code:'pushkaraNavamsa'});
 if(rule.preferredLunarMonths&&rule.preferredLunarMonths.includes(ctx.lunarMonth))tags.push({code:'preferredLunarMonth'});

 if(rule.beneficIn7Bonus&&[3,4,5].some(g=>cell.signs[g]===houseSign(cell,7)))tags.push({code:'beneficIn7'});
 if(lagnaGrade==='S'&&rule.id==='kumbabhishekam')tags.push({code:'femaleDeity'});
 if(lagnaGrade==='S'&&rule.id==='kadan')tags.push({code:'charaLagna'});
 if(rule.vedaNote){
  const veda=String(profile?.veda||'');
  const config={sama:{graha:2,debSign:3,asta:'mars'},rig:{graha:4,debSign:9,asta:'jupiter'},yajur:{graha:5,debSign:5,asta:'venus'}}[veda];
  if(!config)fails.push('profile');
  else if(cell.signs[config.graha]===config.debSign||cell.asta[config.asta])fails.push('vedaGraha');
  else tags.push({code:'vedaClear',veda});
 }
 return {fails,tags,nakGrade:nakGrade||'',tithiGrade:tithiGrade||'',lagnaGrade};
}

function effectiveWeekday(cell,ctx){
 return cell.startTs<ctx.sunriseTs?(Number(ctx.weekday)+6)%7:Number(ctx.weekday);
}
export function agniVasaRemainder(tithi,weekday){
 const t=Number(tithi),d=Number(weekday);
 if(!Number.isInteger(t)||t<1||t>30||!Number.isInteger(d)||d<0||d>6)return null;
 // Muhurta Chintamani, Nakshatra Prakarana 2.36:
 // (continuous tithi number 1–30 + 1 + vara number Sunday=1…Saturday=7) / 4.
 return (t+1+(d+1))%4;
}
export function isChaturmasLunarTithi(lunarMonth,tithi){
 const m=Number(lunarMonth),t=Number(tithi);
 if(!Number.isInteger(m)||m<1||m>12||!Number.isInteger(t)||t<1||t>30)return null;
 // Chaturmas: Ashadha Shukla Ekadashi through Kartika Shukla Ekadashi.
 if(m===4)return t>=11;
 if(m===5||m===6||m===7)return true;
 if(m===8)return t<=11;
 return false;
}
export function yoginiDirectionForTithi(number){
 let n=Number(number);
 if(!Number.isInteger(n)||n<1||n>30)return null;
 if(n>=16&&n<=29)n-=15;
 const map={1:'east',9:'east',2:'north',10:'north',3:'south-east',11:'south-east',4:'south-west',12:'south-west',5:'south',13:'south',6:'west',14:'west',7:'north-west',15:'north-west',8:'north-east',30:'north-east'};
 return map[n]||null;
}
export function agniVasaState(tithi,weekday){
 const remainder=agniVasaRemainder(tithi,weekday);
 return remainder===0||remainder===3?'earth':remainder===1?'akasha':remainder===2?'patala':null;
}
export function taraBalaFromNakshatras(birthStar,eventStar){
 const birth=Number(birthStar),event=Number(eventStar);
 if(!Number.isInteger(birth)||birth<1||birth>27||!Number.isInteger(event)||event<1||event>27)return null;
 const count=((event-birth+27)%27)+1;
 const tara=((count-1)%9)+1;
 return {count,tara,round:Math.floor((count-1)/9)+1,favourable:![1,3,5,7].includes(tara)};
}
export function yoginiTravelBlocked(tithi,direction){
 const travel=String(direction||'');
 if(!CARDINAL_DIRECTIONS.has(travel))return null;
 const yogini=yoginiDirectionForTithi(tithi);
 if(!yogini||!CARDINAL_DIRECTIONS.has(yogini))return null;
 return yogini===travel||yogini===YOGINI_LEFT_OF[travel];
}
export function shoolaDirectionForWeekday(weekday){
 return WEEKDAY_SOOLAM[Number(weekday)]||null;
}
export function shoolaTravelBlocked(weekday,direction){
 return shoolaDirectionForWeekday(weekday)===String(direction||'');
}
function dayLevelFail(rule,ctx,profile){
 if(rule.monthsAllow&&!rule.monthsAllow.includes(ctx.tamilMonth))return {code:'month',month:ctx.tamilMonth,allow:rule.monthsAllow};
 if(rule.monthsAvoid&&rule.monthsAvoid.includes(ctx.tamilMonth))return {code:'month',month:ctx.tamilMonth,avoid:rule.monthsAvoid,source:rule.monthsAvoidSource};
 if(rule.lunarMonthsAllow&&(ctx.lunarMonthStatus==='adhika-month'||!Number.isInteger(ctx.lunarMonth)||!rule.lunarMonthsAllow.includes(ctx.lunarMonth)))return {code:ctx.lunarMonthStatus==='adhika-month'?'adhikaLunarMonth':'lunarMonth',month:ctx.lunarMonth,allow:rule.lunarMonthsAllow,status:ctx.lunarMonthStatus};
 if(rule.lunarMonthsAvoid&&Number.isInteger(ctx.lunarMonth)&&rule.lunarMonthsAvoid.includes(ctx.lunarMonth))return {code:'lunarMonth',month:ctx.lunarMonth,avoid:rule.lunarMonthsAvoid};
 if(rule.avoidAdhikaLunar&&ctx.lunarMonthStatus==='adhika-month')return {code:'adhikaLunarMonth',status:ctx.lunarMonthStatus};
 if(rule.unresolvedConditions?.length)return {code:'unverifiedRule',conditions:rule.unresolvedConditions};
 if(rule.twoTithiTwoNakDayAvoid&&ctx.twoTithiTwoNak)return {code:'twoTithiTwoNak'};
 if(rule.eldestAaniCaution&&profile?.eldest===true&&ctx.tamilMonth===2)return {code:'eldestAani'};
 return null;
}

function mergeWindows(windows){
 const out=[];
 for(const w of windows){
  const last=out[out.length-1];
  if(last&&Math.abs(last.endTs-w.startTs)<1000&&last.lagna===w.lagna&&last.nak===w.nak&&last.tithi===w.tithi&&last.lagnaGrade===w.lagnaGrade&&last.tagKey===w.tagKey){
   last.endTs=w.endTs;last.yogaEnd=w.yoga;
  }else out.push({...w});
 }
 return out;
}
function subtract(windows,bad){
 let out=windows;
 for(const [bs,be] of bad){
  const next=[];
  for(const w of out){
   if(be<=w.startTs||bs>=w.endTs){next.push(w);continue;}
   if(bs>w.startTs)next.push({...w,endTs:bs});
   if(be<w.endTs)next.push({...w,startTs:be});
  }
  out=next;
 }
 return out;
}

// ctx.cells must be sorted and contiguous. Returns one result object per rule.
export function evaluateDay(ctx,profile=null,rules=SARVA_MUHURTA_RULES){
 const results=[];
 for(const rule of rules){
  const result={id:rule.id,windows:[],reasons:[],soolam:rule.soolamNote?ctx.soolam:undefined,weekdayGood:Boolean(rule.weekdayGood&&rule.weekdayGood.includes(ctx.weekday)),weekdayCautionGive:Boolean(rule.weekdayCautionGive&&rule.weekdayCautionGive.includes(ctx.weekday)),eldestAani:Boolean(rule.eldestAaniCaution&&ctx.tamilMonth===2&&profile?.eldest===true)};
  const dayFail=dayLevelFail(rule,ctx,profile);
  if(dayFail){result.reasons=[dayFail];if(dayFail.code==='unverifiedRule')result.status='not-classified';results.push(result);continue;}
  const maskStart=ctx.maskStartTs;
  const maskEnd=(rule.allowNight?ctx.maskEndNightTs:ctx.maskEndDayTs);
  const cellFails=[];
  let raw=[];
  for(const cell of ctx.cells){
   const startTs=Math.max(cell.startTs,maskStart),endTs=Math.min(cell.endTs,maskEnd);
   if(endTs-startTs<=0)continue;
   const check=checkCell(rule,cell,ctx,profile);
   cellFails.push(check.fails);
   if(check.fails.length)continue;
   const tags=check.tags.slice();
   if(rule.weekdayGood&&rule.weekdayGood.includes(effectiveWeekday(cell,ctx)))tags.push({code:'weekdayGood'});
   if(rule.daytimeGood&&startTs>=ctx.sunriseTs&&endTs<=ctx.sunsetTs)tags.push({code:'daytime'});
   if(rule.sunriseBonus&&startTs<ctx.sunriseTs+60*minute&&endTs>ctx.sunriseTs)tags.push({code:'sunriseRide'});
   raw.push({startTs,endTs,lagna:cell.lagna,nak:cell.nak,tithi:cell.tithi,yoga:cell.yoga,karana:cell.karana,lagnaGrade:check.lagnaGrade,nakGrade:check.nakGrade,tithiGrade:check.tithiGrade,tags,tagKey:JSON.stringify(tags)});
  }
  if(rule.endBeforeNoon)raw=raw.map(w=>({...w,endTs:Math.min(w.endTs,ctx.noonTs)})).filter(w=>w.endTs-w.startTs>0);
  let windows=mergeWindows(raw);
  const beforeBad=windows.length;
  windows=subtract(windows,ctx.bad);
  windows=windows.filter(w=>w.endTs-w.startTs>=2*minute);
  result.windows=windows.map(({tagKey,yogaEnd,...w})=>w);
  if(!windows.length){
   if(beforeBad&&!windows.length)result.reasons=[{code:'badTime'}];
   else result.reasons=summarize(cellFails);
  }
  results.push(result);
 }
 return results;
}

// Explains why an activity has no time window today (most specific reason first).
function summarize(cellFails){
 if(!cellFails.length)return [{code:'nak'}];
 if(!cellFails.some(f=>!f.includes('nak')))return [{code:'nak'}];
 const nakOk=cellFails.filter(f=>!f.includes('nak'));
 if(!nakOk.some(f=>!f.includes('tithi')))return [{code:'tithi'}];
 const both=nakOk.filter(f=>!f.includes('tithi'));
 const counts=new Map();
 for(const f of both)for(const code of new Set(f))counts.set(code,(counts.get(code)||0)+1);
 return [...counts.entries()].sort((x,y)=>y[1]-x[1]).slice(0,3).map(([code])=>({code}));
}

export const MONTH_NAME=(index,ta)=>TAMIL_MONTHS[index]?.[ta?1:0]||'';
