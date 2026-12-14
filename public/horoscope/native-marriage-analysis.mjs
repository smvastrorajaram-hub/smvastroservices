import './smv-deep-core.js';
import './smv-deep-common.js';
import './smv-deep-career-bank.js';
import './smv-deep-career.js';
import './smv-deep-career-timing.js';
import './smv-deep-ingress.js';
import './smv-deep-bank.js';
import './smv-deep-domains.js';
import './smv-deep-engine.js';
import './smv-deep-hooks.js';
import './smv-deep-timing.js';
import './smv-deep-predict.js';
import './smv-deep-english.js';
import {prepare as prepareMarriageTimeline} from './matching-timeline.mjs';

const P={Sun:'சூரியன்',Moon:'சந்திரன்',Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'};
const SIGNS_EN=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const SIGNS_TA=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
const LORD=['செவ்வாய்','சுக்கிரன்','புதன்','சந்திரன்','சூரியன்','புதன்','சுக்கிரன்','செவ்வாய்','குரு','சனி','சனி','குரு'];
const GANA=['D','M','R','M','D','M','D','D','R','R','M','M','D','R','D','R','D','R','R','M','M','D','R','R','M','M','D'];
const NADI=['Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya'];
const RAJJU=['P','O','N','K','S','K','N','O','P','P','O','N','K','S','K','N','O','P','P','O','N','K','S','K','N','O','P'];
const RAJJU_DIR=['A','A','A','A','S','V','V','V','V','A','A','A','A','S','V','V','V','V','A','A','A','A','S','V','V','V','V'];
const YONI=['Horse','Elephant','Sheep','Serpent','Serpent','Dog','Cat','Sheep','Cat','Rat','Rat','Cow','Buffalo','Tiger','Buffalo','Tiger','Deer','Deer','Dog','Monkey','Mongoose','Monkey','Lion','Horse','Lion','Cow','Elephant'];
const YONI_TA=['குதிரை','யானை','ஆடு','பாம்பு','பாம்பு','நாய்','பூனை','ஆடு','பூனை','எலி','எலி','பசு','எருமை','புலி','எருமை','புலி','மான்','மான்','நாய்','குரங்கு','கீரி','குரங்கு','சிங்கம்','குதிரை','சிங்கம்','பசு','யானை'];
const YONI_ENEMY=new Set(['Horse|Buffalo','Elephant|Lion','Sheep|Monkey','Sheep|Dog','Serpent|Mongoose','Cat|Rat','Cow|Tiger','Deer|Dog'].map(x=>x.split('|').sort().join('|')));
const RAJJU_NAME={P:['Pada','பாத'],O:['Ooru','ஊரு'],N:['Nabhi','நாபி'],K:['Kanta','கண்ட'],S:['Siro','சிரசு']};
const VEDHA=new Set(['0-17','1-16','2-15','3-14','4-13','4-22','13-22','5-21','6-20','7-19','8-18','9-26','10-25','11-24','12-23']);
const VASYA=[[4,7],[3,6],[5],[7,8],[6],[2,11],[9],[3,5],[11],[10,0],[0],[9]];
const KUJA=new Set([1,2,4,7,8,12]);
const MODERN_EN={சூரியன்:'Sun',சந்திரன்:'Moon',செவ்வாய்:'Mars',புதன்:'Mercury',குரு:'Jupiter',சுக்கிரன்:'Venus',சனி:'Saturn'};
const TA_NAMES={D:'தேவ கணம்',M:'மனுஷ்ய கணம்',R:'ராக்ஷச கணம்',Adi:'ஆதி',Madhya:'மத்திய',Antya:'அந்த்ய'};
const EN_NAMES={D:'Deva',M:'Manushya',R:'Rakshasa',Adi:'Adi',Madhya:'Madhya',Antya:'Antya'};
const mod=n=>((Number(n)%12)+12)%12;
const norm=n=>((Number(n)%360)+360)%360;
const signOf=lon=>Math.floor(norm(lon)/30);
const valid=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v));
const sign=(i,en)=>(en?SIGNS_EN:SIGNS_TA)[mod(i)];
const planet=(chart,name)=>(chart?.planets||[]).find(p=>p.name===name||p.name===Object.keys(P).find(k=>P[k]===name));
const house=(lon,reference)=>mod(signOf(lon)-signOf(reference))+1;
const T=(en,ta,english)=>english?en:ta;
function naturalFriend(a,b){
 if(a===b)return true;
 const f={'சூரியன்':['சந்திரன்','செவ்வாய்','குரு'],'சந்திரன்':['சூரியன்','புதன்'],'செவ்வாய்':['சூரியன்','சந்திரன்','குரு'],'புதன்':['சூரியன்','சுக்கிரன்'],'குரு':['சூரியன்','சந்திரன்','செவ்வாய்'],'சுக்கிரன்':['புதன்','சனி'],'சனி':['புதன்','சுக்கிரன்']};
 return (f[a]||[]).includes(b);
}
function starName(index,en){
 const ta=['அசுவினி','பரணி','கார்த்திகை','ரோகிணி','மிருகசீரிடம்','திருவாதிரை','புனர்பூசம்','பூசம்','ஆயில்யம்','மகம்','பூரம்','உத்திரம்','ஹஸ்தம்','சித்திரை','சுவாதி','விசாகம்','அனுஷம்','கேட்டை','மூலம்','பூராடம்','உத்திராடம்','திருவோணம்','அவிட்டம்','சதயம்','பூரட்டாதி','உத்திரட்டாதி','ரேவதி'];
 const english=['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
 return (en?english:ta)[index]||'—';
}
function nakshatraIndex(chart){
 const moon=planet(chart,P.Moon);
 if(!valid(moon?.longitude))throw new Error('Moon longitude is missing for one or both charts; matching was not calculated.');
 return Math.floor(norm(moon.longitude)/(360/27));
}
function porutham(bride,groom,english){
 const bi=nakshatraIndex(bride),gi=nakshatraIndex(groom),d=((gi-bi+27)%27)+1;
 const br=signOf(planet(bride,P.Moon).longitude),gr=signOf(planet(groom,P.Moon).longitude),rd=((gr-br+12)%12)+1;
 const key=[Math.min(bi,gi),Math.max(bi,gi)].join('-');
 const ykey=[YONI[bi],YONI[gi]].sort().join('|');
 const sameRajju=RAJJU[bi]===RAJJU[gi];
 const rajjuOpposite=sameRajju&&RAJJU_DIR[bi]!==RAJJU_DIR[gi]&&RAJJU_DIR[bi]!=='S'&&RAJJU_DIR[gi]!=='S';
 const rajjuOk=!sameRajju||rajjuOpposite;
 const lordOk=naturalFriend(LORD[br],LORD[gr])||naturalFriend(LORD[gr],LORD[br]);
 const rows=[
  [T('Dina','தினம்',english),[0,2,4,6,8].includes(d%9),''],
  [T('Gana','கணம்',english),GANA[bi]===GANA[gi]||(GANA[bi]==='D'&&GANA[gi]==='M')||(GANA[gi]==='D'&&GANA[bi]==='M'),(english?EN_NAMES:TA_NAMES)[GANA[bi]]+' / '+(english?EN_NAMES:TA_NAMES)[GANA[gi]]],
  [T('Mahendra','மகேந்திரம்',english),[4,7,10,13,16,19,22,25].includes(d),''],
  [T('Sthree Deergha','ஸ்திரீ தீர்க்கம்',english),d>=13,T('Bride to groom count','பெண்ணிலிருந்து ஆண் வரை எண்ணிக்கை',english)+': '+d+'; '+T('threshold','வரம்பு',english)+': 13'],
  [T('Yoni','யோனி',english),!YONI_ENEMY.has(ykey),(english?YONI[bi]:YONI_TA[bi])+' / '+(english?YONI[gi]:YONI_TA[gi])],
  [T('Rasi','ராசி',english),![2,6,8,12].includes(rd),rd===1?T('Same Moon sign','ஒரே சந்திர ராசி',english):T('Moon-sign distance','சந்திர ராசி இடைவெளி',english)+': '+rd+' / 12'],
  [T('Rasi Lord','ராசி அதிபதி',english),lordOk,(english?MODERN_EN[LORD[br]]:LORD[br])+' / '+(english?MODERN_EN[LORD[gr]]:LORD[gr])],
  [T('Vasya','வசியம்',english),VASYA[br].includes(gr)||VASYA[gr].includes(br),sign(br,english)+' / '+sign(gr,english)],
  [T('Rajju','ரஜ்ஜு',english),rajjuOk,RAJJU_NAME[RAJJU[bi]][english?0:1]+' / '+RAJJU_NAME[RAJJU[gi]][english?0:1]+(rajjuOpposite?' · '+T('Aroha/Avaroha exception','ஆரோகண/அவரோகண விதிவிலக்கு',english):'')],
  [T('Vedha','வேதை',english),!VEDHA.has(key),'']
 ];
 const critical=[];
 if(sameRajju&&!rajjuOpposite)critical.push(T('Rajju Dosha requires full-chart review.','ரஜ்ஜு தோஷத்திற்கு முழு ஜாதக ஆய்வு தேவை.',english));
 if(VEDHA.has(key))critical.push(T('Vedha mismatch is present.','வேதைப் பொருத்தக் குறை உள்ளது.',english));
 if([6,8].includes(rd))critical.push(T('Moon-sign 6/8 relationship is present.','சந்திர ராசி 6/8 உறவு உள்ளது.',english));
 const nadiOk=NADI[bi]!==NADI[gi];
 return {rows:rows.map(r=>({name:r[0],ok:r[1],detail:r[2]})),score:rows.filter(r=>r[1]).length,maxScore:10,critical,
  nadi:{ok:nadiOk,detail:(english?EN_NAMES:TA_NAMES)[NADI[bi]]+' / '+(english?EN_NAMES:TA_NAMES)[NADI[gi]]},
  stars:{bride:starName(bi,english),groom:starName(gi,english),bridePada:planet(bride,P.Moon)?.pada,groomPada:planet(groom,P.Moon)?.pada},
  moonSigns:{bride:sign(br,english),groom:sign(gr,english),distance:rd}};
}
function dignity(p,english){
 const s=p?signOf(p.longitude):-1;
 const own={சூரியன்:[4],சந்திரன்:[3],செவ்வாய்:[0,7],புதன்:[2,5],குரு:[8,11],சுக்கிரன்:[1,6],சனி:[9,10]};
 const exalt={சூரியன்:0,சந்திரன்:1,செவ்வாய்:9,புதன்:5,குரு:3,சுக்கிரன்:11,சனி:6};
 if(!p)return '—';
 if(exalt[p.name]===s)return T('Exalted','உச்சம்',english);
 if((own[p.name]||[]).includes(s))return T('Own sign','ஆட்சி',english);
 return p.strength?.primaryStatus||T('Ordinary sign','சமம்',english);
}
function d9Sign(p){
 const v=p?.navamsa?.rasi??p?.d9?.rasi??p?.navamsa?.sign??p?.d9?.sign;
 if(typeof v==='number')return v>=0&&v<12?Math.trunc(v):signOf(v);
 if(typeof v==='string'){
  const ei=SIGNS_EN.findIndex(x=>x.toLowerCase()===v.toLowerCase()),ti=SIGNS_TA.indexOf(v);
  if(ei>=0)return ei;if(ti>=0)return ti;
 }
 if(valid(p?.navamsa?.longitude))return signOf(p.navamsa.longitude);
 return null;
}
function seventh(chart,english){
 const lagna=Number(chart?.lagna?.longitude);if(!Number.isFinite(lagna))return null;
 const s=mod(signOf(lagna)+6),ruler=LORD[s],lord=planet(chart,ruler),d9=d9Sign(lord);
 return {sign:sign(s,english),signIndex:s,lord:ruler,lordName:english?(MODERN_EN[ruler]||ruler):ruler,
  lordSign:lord?sign(signOf(lord.longitude),english):'—',lordHouse:lord?house(lord.longitude,lagna):null,
  lordDignity:dignity(lord,english),lordD9Sign:d9,lordD9SignText:d9===null?'—':sign(d9,english)};
}
function kuja(chart,english){
 const mars=planet(chart,P.Mars),moon=planet(chart,P.Moon),venus=planet(chart,P.Venus),lag=chart?.lagna?.longitude;
 if(!mars||!valid(mars.longitude))return {available:false,houses:[],affected:false,summary:T('செவ்வாய் நிலை கிடைக்கவில்லை','Mars placement is unavailable',english)};
 const refs=[[T('Lagna','லக்னம்',english),lag],[T('Moon','சந்திரன்',english),moon?.longitude],[T('Venus','சுக்கிரன்',english),venus?.longitude]];
 const houses=refs.filter(x=>valid(x[1])).map(x=>({reference:x[0],house:house(mars.longitude,x[1]),affected:KUJA.has(house(mars.longitude,x[1]))}));
 const hits=houses.filter(x=>x.affected);
 return {available:true,houses,affected:hits.length>0,summary:hits.length?T('செவ்வாய் தோஷ சுட்டி உள்ளது; விதிவிலக்கு மற்றும் இரு ஜாதக ஒப்பீட்டுடன் ஆய்வு செய்ய வேண்டும்','A Kuja Dosha indication is present; exceptions and both charts must be reviewed',english):T('தேர்ந்தெடுத்த லக்னம்/சந்திரன்/சுக்கிரன் அடிப்படையில் செவ்வாய் தோஷ சுட்டி இல்லை','No Kuja Dosha indication from the selected Lagna/Moon/Venus references',english)};
}
function strengthRow(chart,name,english){
 const p=planet(chart,name);if(!p)return {planet:english?(MODERN_EN[name]||name):name,available:false};
 const s=p.strength6||{};
 return {planet:english?(MODERN_EN[name]||name):name,sign:valid(p.longitude)?sign(signOf(p.longitude),english):'—',
  house:valid(p.longitude)&&valid(chart?.lagna?.longitude)?house(p.longitude,chart.lagna.longitude):null,
  dignity:dignity(p,english),shadbalaRupa:valid(s.totalRupa)?Number(s.totalRupa):null,
  requiredRupa:valid(s.requiredRupa)?Number(s.requiredRupa):null,ishtaKashta:p.ishtaKashta||p.ikBala||null,
  retrograde:Number(p.speed)<0,combustion:!!p.strength?.combustion};
}
function partnerDeep(result,label,english){
 const c=result.chart,a=result.advanced||{},s7=seventh(c,english),ku=kuja(c,english);
 const venus=strengthRow(c,P.Venus,english),jupiter=strengthRow(c,P.Jupiter,english),lag=c?.lagna?.longitude;
 const fifth=valid(lag)?mod(signOf(lag)+4):null,second=valid(lag)?mod(signOf(lag)+1):null,eleventh=valid(lag)?mod(signOf(lag)+10):null;
 const sarva=Array.isArray(a.ashtakavarga?.sarva)?a.ashtakavarga.sarva:[];
 const moon=planet(c,P.Moon);
 const displayLord=(l)=>english?(MODERN_EN[l]||l):l;
 const items=[
  {title:T('ஏழாம் பாவம் மற்றும் அதிபதி','Seventh House and Lord',english),value:s7?s7.sign+' · '+s7.lordName+' · '+(s7.lordHouse??'—')+' · '+s7.lordDignity:'—'},
  {title:T('நவாம்சம் (D9) நிலை','Navamsa (D9) placement',english),value:s7?s7.lordD9SignText:'—'},
  {title:T('செவ்வாய் தொடர்பு','Kuja / Mars factor',english),value:ku.summary},
  {title:T('சுக்கிரன் பலம்','Venus strength',english),value:(venus.sign||'—')+' · '+venus.dignity+' · '+(venus.shadbalaRupa??'—')+' '+T('ரூபம்','Rupa',english)},
  {title:T('குரு பலம்','Jupiter strength',english),value:(jupiter.sign||'—')+' · '+jupiter.dignity+' · '+(jupiter.shadbalaRupa??'—')+' '+T('ரூபம்','Rupa',english)},
  {title:T('ஐந்தாம் பாவம் / குழந்தைகள்','Fifth House / Children',english),value:fifth===null?'—':sign(fifth,english)+' · '+displayLord(LORD[fifth])},
  {title:T('இரண்டாம் பாவம் / குடும்பம்','Second House / Family',english),value:second===null?'—':sign(second,english)+' · '+displayLord(LORD[second])},
  {title:T('பதினொன்றாம் பாவம் / ஆதாயம்','Eleventh House / Gains',english),value:eleventh===null?'—':sign(eleventh,english)+' · '+displayLord(LORD[eleventh])},
  {title:T('ஏழாம் ராசி அஷ்டகவர்க்கம்','Seventh-sign Ashtakavarga',english),value:s7?.signIndex!==undefined&&sarva.length===12?String(sarva[s7.signIndex])+' '+T('பரல்கள்','bindus',english):'—'}
 ];
 return {label,star:moon?starName(nakshatraIndex(c),english):'—',moonSign:moon?sign(signOf(moon.longitude),english):'—',seventh:s7,kuja:ku,venus,jupiter,items};
}
function matchOverview(bride,groom,basic,english){
 const b=bride.seventh,g=groom.seventh,items=[];
 if(b&&g){
  const distance=mod(g.signIndex-b.signIndex)+1;
  items.push({title:T('இரு ஜாதகங்களின் ஏழாம் பாவ உறவு','Seventh-house relationship between charts',english),
   status:distance===1||distance===7?T('ஆதரவு சுட்டி','Supportive indication',english):T('சூழலுடன் ஆய்வு தேவை','Requires contextual review',english),
   detail:b.sign+' / '+g.sign+' · '+distance+' '+T('ராசி இடைவெளி','sign distance',english)});
 }
 items.push({title:T('செவ்வாய் தோஷ ஒப்பீடு','Kuja Dosha comparison',english),
  status:bride.kuja.affected===groom.kuja.affected?T('ஒப்பிடத்தக்க அமைப்பு','Comparable pattern',english):T('வேறுபட்ட அமைப்பு','Different pattern',english),
  detail:bride.kuja.summary+' / '+groom.kuja.summary});
 items.push({title:T('நாதி பொருத்தம்','Nadi compatibility',english),
  status:basic.nadi.ok?T('பொருந்துகிறது','Compatible',english):T('மீளாய்வு தேவை','Needs review',english),detail:basic.nadi.detail});
 items.push({title:T('தசா–புக்தி ஒத்திசைவு','Dasha–Bhukti synchronisation',english),
  status:T('15 ஆண்டு கால அட்டவணையில் பார்க்கவும்','See the 15-year timeline',english),
  detail:T('தனித்த தசை வலிமையை மட்டும் வைத்து நிகழ்வை உறுதி செய்ய முடியாது.','A period alone does not guarantee an event.',english)});
 return items;
}
function trimPredictions(chart,options){
 const areas=Array.isArray(options.areas)&&options.areas.length?options.areas:globalThis.SMVDeep.domains.ids;
 const result=globalThis.SMVDeep.engine.predictAll(chart,{
  areas,refMs:Number(options.referenceTimestamp)||Date.now(),name:String(chart.nativeName||chart.name||''),
  gender:options.gender||undefined,language:options.language==='en'?'en':'ta',years:Number(options.years)||15,shareNarrator:false
 });
 const out={};
 for(const id of result.order){
  const p=result.areas[id];
  out[id]={id:p.id,title:p.title,band:p.band,score:p.score,evidence:p.evidence,
   sections:(p.sections||[]).filter(s=>s.id!=='guidance').map(s=>({id:s.id,title:s.title,paragraphs:s.paragraphs||[]})),meta:p.meta};
 }
 return out;
}
function relationshipPeriods(data){
 const B=data?.B?.periods||[],G=data?.G?.periods||[],out=[];
 for(const b of B)for(const g of G){
  const from=b.from>g.from?b.from:g.from,to=b.to<g.to?b.to:g.to;
  if(from>=to)continue;
  const support=new Set(['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி']);
  const has=(x)=>[x.md,x.ad].some(v=>support.has(v));
  out.push({from,to,brideDasa:String(b.md||'')+' / '+String(b.ad||''),groomDasa:String(g.md||'')+' / '+String(g.ad||''),
   activeSupport:has(b)&&has(g)});
 }
 return out.slice(0,100);
}
function displayPlanetName(value,english) {
 const key=Object.keys(P).find(k=>k===value||P[k]===value)||value;
 return english?(MODERN_EN[key]||key):(P[key]||value);
}
const HOUSE_TA=[
 'சுய முடிவுகள் மற்றும் தனிப்பட்ட முயற்சி','குடும்பம் மற்றும் சேமிப்பு','முயற்சி மற்றும் தொடர்பு',
 'வீடு மற்றும் பெற்றோர் பொறுப்பு','கல்வி, அன்பு மற்றும் குழந்தைகள்','அன்றாட வேலை மற்றும் ஒழுங்கு',
 'துணைவர் மற்றும் ஒப்பந்தம்','மாற்றம் மற்றும் பகிர்ந்த வளங்கள்','வழிகாட்டுதல் மற்றும் மதிப்புகள்',
 'தொழில் மற்றும் பொறுப்புகள்','ஆதாயம் மற்றும் நட்பு வட்டம்','செலவு, ஓய்வு மற்றும் தனிநேரம்'
];
const HOUSE_EN=[
 'personal decisions and initiative','family and savings','effort and communication',
 'home and parental responsibilities','learning, affection and children','daily work and routine',
 'partnership and agreements','change and shared resources','guidance and values',
 'career and responsibilities','gains and social networks','expenses, rest and private time'
];
function natalHouseOf(chart,planetName) {
 const p=planet(chart,planetName),lag=chart?.lagna?.longitude;
 return p&&valid(p.longitude)&&valid(lag)?house(p.longitude,lag):null;
}
function dashaStory(chart,period,english,role) {
 const md=displayPlanetName(period.mahadasha,english),ad=displayPlanetName(period.bhukti,english);
 const mh=natalHouseOf(chart,period.mahadasha),ah=natalHouseOf(chart,period.bhukti);
 const topics=english?HOUSE_EN:HOUSE_TA;
 const dateRange=period.from+(period.to?' → '+period.to:'');
 const young=Number.isFinite(Number(period.age))&&Number(period.age)<18;
 const roleName=english?(role==='bride'?'Bride':'Groom'):(role==='bride'?'மணமகள்':'மணமகன்');
 if(english) {
  let text=dateRange+': '+roleName+' — '+md+' Mahadasha';
  text+=mh?(' connects the period with '+topics[mh-1]):' is the broader period background';
  text+='; '+ad+' Bhukti';
  text+=ah?(' brings '+topics[ah-1]+' into focus.'): ' adds a secondary influence to the period.';
  if(young)text+=' At this age, interpret the indications through education, family support and age-appropriate responsibilities, not as marriage timing.';
  else if(mh===7||ah===7)text+=' Partnership decisions and expectations may need clearer discussion; this is an indication to plan together, not a promise of an event.';
  else text+=' Workload, family plans and personal priorities should be discussed before making shared commitments.';
  return text;
 }
 let text=dateRange+': '+roleName+' — '+md+' மகாதசை';
 text+=mh?(' '+topics[mh-1]+' சார்ந்த பின்னணியை அமைக்கிறது'):' பொது காலப் பின்னணியாக அமைகிறது';
 text+='; '+ad+' புக்தி';
 text+=ah?(' '+topics[ah-1]+' தொடர்பான முடிவுகளை முன்னிலைப்படுத்தலாம்.'):' கூடுதல் காலத் தாக்கத்தை வழங்குகிறது.';
 if(young)text+=' இந்த வயதில் இதை கல்வி, குடும்ப ஆதரவு மற்றும் வயதிற்கேற்ற பொறுப்புகளாக மட்டுமே வாசிக்க வேண்டும்; திருமண நேரமாகக் கருத வேண்டாம்.';
 else if(mh===7||ah===7)text+=' துணைவர் தொடர்பான எதிர்பார்ப்புகளைப் பேசித் தெளிவுபடுத்த ஏற்ற சுட்டி இது; நிகழ்வு உறுதி என்று பொருளல்ல.';
 else text+=' கூட்டு முடிவுகளுக்கு முன் வேலைப்பளு, குடும்பத் திட்டம் மற்றும் தனிப்பட்ட முன்னுரிமைகளைப் பகிர்ந்து பேசுவது உதவும்.';
 return text;
}
function transitStories(chart,y,english) {
 const moon=planet(chart,P.Moon),lag=chart?.lagna?.longitude;
 if(!moon||!valid(moon.longitude)||!valid(lag))return [english?'Moon or Ascendant data is unavailable for the transit comparison.':'கோச்சார ஒப்பீட்டிற்கு சந்திரன் அல்லது லக்னத் தரவு கிடைக்கவில்லை.'];
 const out=[],labels=['Jupiter','Saturn','Rahu','Ketu'];
 for(const key of labels) {
  const pos=y?.pos?.[key];
  if(!pos||!Number.isInteger(Number(pos.sign)))continue;
  const transitSign=Number(pos.sign),fromMoon=house(transitSign*30,moon.longitude),fromLagna=house(transitSign*30,lag);
  const planetLabel=english?key:P[key],signLabel=sign(transitSign,english);
  const favourable=key==='Jupiter'?[2,5,7,9,11].includes(fromMoon):
    key==='Saturn'?[3,6,11].includes(fromMoon):false;
  if(english) {
   let reading;
   if(key==='Jupiter')reading=favourable
    ?'can help with guidance, agreement and constructive family planning'
    :'asks the couple to compare expectations with practical support and available resources';
   else if(key==='Saturn')reading=favourable
    ?'can reward steady effort and clear sharing of responsibilities'
    :'may make duties, delays and time limits more noticeable; avoid treating workload as lack of care';
   else if(key==='Rahu')reading='may introduce an unfamiliar option or change; verify information together before committing';
   else reading='may reduce interest in an old priority; explain the change so silence is not mistaken for indifference';
   out.push(planetLabel+' in '+signLabel+' is in house '+fromLagna+' from the Ascendant and '+fromMoon+' from the Moon; this '+reading+'.');
  } else {
   let reading;
   if(key==='Jupiter')reading=favourable
    ?'வழிகாட்டுதல், ஒப்புதல் மற்றும் குடும்பத் திட்டங்களைச் சீராகப் பேச உதவலாம்'
    :'எதிர்பார்ப்பையும் நடைமுறையில் கிடைக்கும் ஆதரவையும் ஒப்பிட்டுப் பார்க்க வைக்கலாம்';
   else if(key==='Saturn')reading=favourable
    ?'தொடர்ச்சியான முயற்சி மற்றும் பொறுப்புப் பகிர்வுக்கு ஆதரவாக இருக்கலாம்'
    :'கடமை, தாமதம், நேரக் கட்டுப்பாடு ஆகியவற்றை அதிகம் உணர வைக்கலாம்; வேலைப்பளுவை அக்கறையின்மையாகக் கருத வேண்டாம்';
   else if(key==='Rahu')reading='புதிய வாய்ப்பு அல்லது வழக்கத்திற்கு மாறான மாற்றத்தை அறிமுகப்படுத்தலாம்; முடிவுக்கு முன் இருவரும் தகவலை உறுதிப்படுத்த வேண்டும்';
   else reading='பழைய முன்னுரிமையின் மீதான ஆர்வத்தை மாற்றலாம்; அமைதியை அக்கறையின்மையாக மற்றவர் புரிந்துகொள்ளாதபடி பேசுவது நல்லது';
   out.push(planetLabel+' '+signLabel+' ராசியில் உள்ளார்; லக்னத்திற்கு '+fromLagna+'-ஆம் பாவம், சந்திரனுக்கு '+fromMoon+'-ஆம் பாவம். இந்த நிலை '+reading+'.');
  }
 }
 return out;
}
function buildYears(data,english,brideChart,groomChart){
 const years=data.transit?.years||[],B=data.B,G=data.G,ta=!english;
 return years.slice(0,15).map((y,index)=>{
  const start=y.from,end=y.to;
  const active=periods=>(periods||[]).filter(p=>p.from<end&&p.to>start).map(p=>({
   from:p.from>start?p.from:start,to:p.to<end?p.to:end,mahadasha:p.md,bhukti:p.ad,age:p.age}));
  const bride=active(B.periods),groom=active(G.periods);
  const cuts=[...new Set([start,end,...bride.flatMap(p=>[p.from,p.to]),...groom.flatMap(p=>[p.from,p.to])])].sort();
  const overlap=[];
  for(let i=0;i<cuts.length-1;i++){
   const from=cuts[i],to=cuts[i+1],b=bride.find(p=>p.from<=from&&p.to>from),g=groom.find(p=>p.from<=from&&p.to>from);
   if(b&&g)overlap.push({from,to,bride:b.mahadasha+' / '+b.bhukti,groom:g.mahadasha+' / '+g.bhukti,
    jointRelationshipSupport:[b.mahadasha,b.bhukti].some(x=>['செவ்வாய்','சந்திரன்','புதன்','குரு','சுக்கிரன்'].includes(x))&&
     [g.mahadasha,g.bhukti].some(x=>['செவ்வாய்','சந்திரன்','புதன்','குரு','சுக்கிரன்'].includes(x))});
  }
  const transits=Object.entries(y.pos||{}).map(([name,v])=>({planet:english?({Jupiter:'Jupiter',Saturn:'Saturn',Rahu:'Rahu',Ketu:'Ketu'}[name]||name):({Jupiter:'குரு',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'}[name]||name),
   sign:sign(typeof v==='object'?v.sign:v,english),retrograde:!!v?.retrograde}));
  const events=(y.events||[]).map(e=>({date:e.date,planet:english?({Jupiter:'Jupiter',Saturn:'Saturn',Rahu:'Rahu',Ketu:'Ketu'}[e.planet]||e.planet):({Jupiter:'குரு',Saturn:'சனி',Rahu:'ராகு',Ketu:'கேது'}[e.planet]||e.planet),
   from:sign(e.from,english),to:sign(e.to,english)}));
  const dashaNarratives={bride:[],groom:[]};
  for(const [person,chart,periods] of [['bride',brideChart,bride],['groom',groomChart,groom]]) {
   for(const p of periods) {
    dashaNarratives[person].push({from:p.from,to:p.to,mahadasha:p.mahadasha,bhukti:p.bhukti,
     text:dashaStory(chart,p,english,person)});
   }
  }
  const transitNarratives={
   bride:transitStories(brideChart,y,english),
   groom:transitStories(groomChart,y,english)
  };
  const sharedNarrative=overlap.map(p=>({
   from:p.from,to:p.to,
   text:ta
    ? p.jointRelationshipSupport
      ? 'இருவரின் தசா–புக்தியிலும் உறவு மற்றும் குடும்ப முடிவுகளுடன் தொடர்புடைய கிரகங்கள் செயல்படுகின்றன. இதை உறுதியான நிகழ்வாக அல்லாமல், பேசித் திட்டமிட ஏற்ற காலச் சுட்டியாகக் கருதவும்.'
      : 'இருவரின் தசா–புக்தி வேறுபட்ட வாழ்க்கைப் பொறுப்புகளை முன்னிலைப்படுத்துகின்றன. ஒருவரின் வேலை/குடும்பச் சுமையை மற்றவர் புரிந்து பொறுப்பைப் பகிர்வது உதவும்.'
    : p.jointRelationshipSupport
      ? 'Relationship- and family-related Dasha lords are active for both partners. Treat this as a period to discuss and plan, not as a guaranteed event.'
      : 'The two Dasha sequences emphasise different responsibilities. Understanding and sharing one another’s workload may help.'
  }));
  return {year:index+1,from:start,to:end,age:y.age,periods:{bride,groom,overlap},transits,events,
   narrative:{bride:dashaNarratives.bride,groom:dashaNarratives.groom,transit:transitNarratives,shared:sharedNarrative}};
 });
}
export async function buildMarriageMatching(brideResult,groomResult,options={}){
 const english=options.language==='en';
 if(!brideResult?.chart||!groomResult?.chart)throw new Error('Both complete birth charts are required for Marriage Matching.');
 const basic=porutham(brideResult.chart,groomResult.chart,english);
 const bride=partnerDeep(brideResult,T('மணமகள்','Bride',english),english);
 const groom=partnerDeep(groomResult,T('மணமகன்','Groom',english),english);
 const deep={summary:T('இரு ஜாதகங்களின் ஏழாம் பாவம், நவாம்சம், செவ்வாய் தொடர்பு, குடும்பம், குழந்தைகள், கிரக பலம் மற்றும் தசா ஆதாரங்களை இணைத்துப் பார்க்கும் ஆய்வு. எந்த ஒரு காரணியையும் தனியாக முடிவாகக் கொள்ளக்கூடாது.','This review combines seventh-house, Navamsa, Mars, family, children, planetary-strength and Dasha evidence from both charts. No single factor should be treated as decisive.',english),
  overview:matchOverview(bride,groom,basic,english),bride,groom};
 const areas=['marriage','spouse','love','children','family','parents','property','finance','expense','debt'];
 const predictions={
  bride:trimPredictions(brideResult.chart,{language:options.language,gender:'F',areas,years:15,referenceTimestamp:options.referenceTimestamp}),
  groom:trimPredictions(groomResult.chart,{language:options.language,gender:'M',areas,years:15,referenceTimestamp:options.referenceTimestamp})
 };
 let timeline=null,timelineError='';
 try{
  const data=await prepareMarriageTimeline(brideResult.chart,groomResult.chart,options.referenceDate);
  timeline={referenceDate:data.B.referenceDate,end:data.B.end,bridePeriods:data.B.periods,groomPeriods:data.G.periods,
   transitYears:buildYears(data,english,brideResult.chart,groomResult.chart),boundaryTransits:data.boundaryTransits,sharedPeriods:relationshipPeriods(data)};
 }catch(error){timelineError=String(error?.message||error);}
 return {ok:true,meta:{version:'SMV-native-marriage-1',language:english?'en':'ta',complete:true},
  basic,deep,predictions,timeline,timelineError};
}
export function buildAdvancedPredictions(chart,options={}){
 if(!chart||!Array.isArray(chart.planets))throw new Error('A complete native birth chart is required for prediction analysis.');
 return trimPredictions(chart,options);
}
