// SMV CALENDAR - Pancha Pakshi (பஞ்சபட்சி சாஸ்திரம்)
// Rules transcribed from "சுத்த திருக்கணித சர்வமுகூர்த்த பஞ்சாங்கம்" (பராபவ வருஷத்திய ஸ்ரீ நிவாஸன்) pages 143-145.
// Pure functions only: every result is fixed for a given weekday / paksha / sunrise / sunset, so the same
// birth data always gives the same bird and the same timetable for every date the Calendar supports.

// Bird indexes: 0 Vallur (Vulture) 1 Aanthai (Owl) 2 Kaagam (Crow) 3 Kozhi (Cock) 4 Mayil (Peacock)
export const BIRDS=[
 {ta:'வல்லூறு',en:'Vulture'},
 {ta:'ஆந்தை',en:'Owl'},
 {ta:'காகம்',en:'Crow'},
 {ta:'கோழி',en:'Cock'},
 {ta:'மயில்',en:'Peacock'}
];
// Activity indexes: 0 Oon 1 Nadai 2 Arasu 3 Thuyil 4 Saavu
// rank: the book orders them Saavu < Thuyil < Nadai < Oon < Arasu (Saavu, Thuyil bad / Nadai average / Oon, Arasu good).
export const ACTIVITIES=[
 {ta:'ஊண்',en:'Oon (Eating)',rank:4,tone:'good',meaningTa:'உண்ணுதல் – நல்ல பலன்',meaningEn:'Eating – good results'},
 {ta:'நடை',en:'Nadai (Walking)',rank:3,tone:'avg',meaningTa:'நடத்தல் – சுமாரான பலன்',meaningEn:'Walking – average results'},
 {ta:'அரசு',en:'Arasu (Ruling)',rank:5,tone:'best',meaningTa:'ஆளுதல் – மிகச் சிறந்த பலன்',meaningEn:'Ruling – best results'},
 {ta:'துயில்',en:'Thuyil (Sleeping)',rank:2,tone:'poor',meaningTa:'உறங்குதல் – மோசமான பலன்',meaningEn:'Sleeping – poor results'},
 {ta:'சாவு',en:'Saavu (Dying)',rank:1,tone:'bad',meaningTa:'சாவு – மிக மோசமான பலன்',meaningEn:'Dying – worst results'}
];
const [OON,NADAI,ARASU,THUYIL,SAAVU]=[0,1,2,3,4];
const A={ஊண்:OON,நடை:NADAI,அரசு:ARASU,துயில்:THUYIL,சாவு:SAAVU};
const a=s=>s.split(' ').map(x=>A[x]);

// Order in which a bird passes through its five activities (one after another, each for one fifth of
// the day / night). It is different for day and night and reversed in Theipirai.
const CYCLE={
 valar:{day:a('ஊண் நடை அரசு துயில் சாவு'),night:a('ஊண் அரசு சாவு நடை துயில்')},
 thei:{day:a('ஊண் சாவு துயில் அரசு நடை'),night:a('ஊண் துயில் நடை சாவு அரசு')}
};
// The printed tables list the birds in a different order for the two pakshas.
export const BIRD_ORDER={valar:[0,1,2,3,4],thei:[3,0,1,4,2]};

// Activity of each bird (in BIRD_ORDER) in the FIRST period of the day / night, per weekday group.
// Weekday: 0 Sun 1 Mon 2 Tue 3 Wed 4 Thu 5 Fri 6 Sat
const FIRST={
 valar:{
  day:{'0,2':a('ஊண் நடை அரசு துயில் சாவு'),'1,3':a('சாவு ஊண் நடை அரசு துயில்'),'4':a('துயில் சாவு ஊண் நடை அரசு'),'5':a('அரசு துயில் சாவு ஊண் நடை'),'6':a('நடை அரசு துயில் சாவு ஊண்')},
  night:{'0,2':a('சாவு அரசு ஊண் துயில் நடை'),'1,3':a('நடை சாவு அரசு ஊண் துயில்'),'4':a('துயில் நடை சாவு அரசு ஊண்'),'5':a('ஊண் துயில் நடை சாவு அரசு'),'6':a('அரசு ஊண் துயில் நடை சாவு')}
 },
 thei:{
  day:{'0,2':a('ஊண் நடை சாவு துயில் அரசு'),'1,6':a('அரசு துயில் நடை ஊண் சாவு'),'3':a('துயில் சாவு அரசு நடை ஊண்'),'4':a('நடை அரசு ஊண் சாவு துயில்'),'5':a('சாவு ஊண் துயில் அரசு நடை')},
  night:{'0,2':a('நடை ஊண் அரசு துயில் சாவு'),'1,6':a('ஊண் சாவு நடை அரசு துயில்'),'3':a('சாவு துயில் ஊண் நடை அரசு'),'4':a('அரசு நடை துயில் சாவு ஊண்'),'5':a('துயில் அரசு சாவு ஊண் நடை')}
 }
};
function firstRow(paksha,period,weekday){
 const table=FIRST[paksha][period];
 for(const key of Object.keys(table))if(key.split(',').map(Number).includes(weekday))return table[key];
 throw new Error('Invalid weekday '+weekday);
}

// Sub-activity (சூட்சும தொழில்) minutes within one 144-minute period, by the sub-activity itself.
const SUB_MINUTES={
 valar:{day:[30,36,48,18,12],night:[30,30,24,24,36]},
 thei:{day:[48,36,18,12,30],night:[42,42,18,18,24]}
};

// Birth star (1..27) -> bird index for Valarpirai / Theipirai births.
const STAR_BIRD_GROUPS=[
 {stars:[1,2,3,4,5],valar:0,thei:4},
 {stars:[6,7,8,9,10,11],valar:1,thei:3},
 {stars:[12,13,14,15,16],valar:2,thei:2},
 {stars:[17,18,19,20,21],valar:3,thei:1},
 {stars:[22,23,24,25,26,27],valar:4,thei:0}
];
export function starBird(star,paksha){
 const n=Number(star);
 const g=STAR_BIRD_GROUPS.find(x=>x.stars.includes(n));
 if(!g)return -1;
 return paksha==='thei'?g.thei:g.valar;
}
// Name vowel group (0 அ/ஆ/ஐ/ஔ, 1 இ/ஈ, 2 உ/ஊ, 3 எ/ஏ, 4 ஒ/ஓ) -> bird index
const NAME_BIRD={valar:[0,1,2,3,4],thei:[3,0,1,4,2]};

const TAMIL_VOWEL_GROUP={'அ':0,'ஆ':0,'ஐ':0,'ஔ':0,'இ':1,'ஈ':1,'உ':2,'ஊ':2,'எ':3,'ஏ':3,'ஒ':4,'ஓ':4};
const TAMIL_SIGN_GROUP={'ா':0,'ி':1,'ீ':1,'ு':2,'ூ':2,'ெ':3,'ே':3,'ை':0,'ொ':4,'ோ':4,'ௌ':0,'ௗ':0};
const isTamilConsonant=c=>c>='\u0B95'&&c<='\u0BB9';
// Returns {group,letter} for the first sounded vowel of the name, or null.
export function nameVowelGroup(name){
 const chars=Array.from(String(name||'').normalize('NFC').trim());
 // Tamil script
 for(let i=0;i<chars.length;i++){
  const c=chars[i];
  if(TAMIL_VOWEL_GROUP[c]!==undefined)return {group:TAMIL_VOWEL_GROUP[c],letter:c};
  if(isTamilConsonant(c)){
   const next=chars[i+1];
   if(next==='்')continue; // pure consonant (மெய்) as in ஸ்ரீ, க்ரி: the vowel comes from the next letter
   if(next==='ெ'&&chars[i+2]==='ௗ')return {group:0,letter:c+'ௌ'};
   if(next&&TAMIL_SIGN_GROUP[next]!==undefined)return {group:TAMIL_SIGN_GROUP[next],letter:c+next};
   return {group:0,letter:c}; // inherent 'அ'
  }
 }
 // Latin script: use the first vowel sound of the name (Raja -> a, Siva -> i, Murugan -> u, Elango -> e)
 const latin=String(name||'').toLowerCase().replace(/[^a-z]/g,'');
 const m=latin.match(/[aeiou]/);
 if(!m)return null;
 const rest=latin.slice(m.index);
 let group;
 const v=m[0];
 if(v==='a')group=0;
 else if(v==='i')group=1;
 else if(v==='u')group=2;
 else if(v==='e'){group=(rest.startsWith('ee')||rest.startsWith('ei')||rest.startsWith('ea'))?(rest.startsWith('ei')?0:1):3;}
 else group=(rest.startsWith('oo'))?2:(rest.startsWith('ou')||rest.startsWith('ow'))?0:4;
 if(rest.startsWith('ai')||rest.startsWith('au'))group=0;
 return {group,letter:v};
}
export function nameBird(name,paksha){
 const g=nameVowelGroup(name);
 if(!g)return {bird:-1,letter:''};
 return {bird:NAME_BIRD[paksha==='thei'?'thei':'valar'][g.group],letter:g.letter,group:g.group};
}

// Padu Pakshi (the bird that sleeps through the whole weekday; no new work should be started then)
export function paduPakshi(weekday,paksha){
 const w=Number(weekday);
 if(paksha==='thei'){
  return {2:0,1:1,0:2,4:3,6:3,3:4,5:4}[w];
 }
 return {4:0,6:0,0:1,5:1,1:2,2:3,3:4}[w];
}

// Friends (மித்துரு) and enemies (சத்துரு) of every bird.
export const BIRD_RELATIONS={
 valar:{0:{enemy:[2,3],friend:[4,1]},1:{enemy:[4,3],friend:[0,2]},2:{enemy:[0,4],friend:[1,3]},3:{enemy:[0,1],friend:[4,2]},4:{enemy:[1,2],friend:[0,3]}},
 thei:{0:{enemy:[1,3],friend:[4,2]},1:{enemy:[0,4],friend:[3,2]},2:{enemy:[4,3],friend:[1,0]},3:{enemy:[2,0],friend:[4,1]},4:{enemy:[1,2],friend:[0,3]}}
};

export const pakshaKey=tithiNumber=>(Number(tithiNumber)>=1&&Number(tithiNumber)<=15)?'valar':'thei';

// Activity of `bird` in period slot 0..4 of the day/night.
export function mainActivity(paksha,period,weekday,bird,slot){
 const order=BIRD_ORDER[paksha];
 const pos=order.indexOf(bird);
 if(pos<0)throw new Error('Invalid bird');
 const cycle=CYCLE[paksha][period];
 const first=firstRow(paksha,period,weekday)[pos];
 const startIndex=cycle.indexOf(first);
 return cycle[(startIndex+slot)%5];
}

// Builds the full Pancha Pakshi timetable of one Pakshi-day (sunrise -> next sunrise). All timestamps are epoch ms.
//
// mode 'book' (default) follows the book exactly: "ஒவ்வொரு 6.00 நாழிகை (2 மணி 24 நிமிடம்) க்கும் சூரிய உதயம் /
// அஸ்தமனத்திலிருந்து". Five day periods of exactly 144 minutes start at the local sunrise and five night periods of
// exactly 144 minutes start at the local sunset (the printed table is for sunrise 6:00 and sunset 18:00; every
// time is moved by the local difference). Inside a period the five sookshma activities last exactly 30/36/48/18/12
// minutes (the book's "சூட்சுமத் தொழில்" table), so every start / end time is a whole minute.
//   - If the 12 hours run past the next anchor (day shorter / night shorter than 12 h) the last period is cut there,
//     because the night / the next day starts afresh at sunset / sunrise.
//   - If the 12 hours end before the next anchor (day / night longer than 12 h) the last period is extended to that
//     anchor so that no moment is left without an activity.
// mode 'proportional' splits sunrise->sunset and sunset->sunrise into five equal parts instead (kept only as an option).
const PERIOD_MS=144*60000;
export function buildPakshiDay({weekday,paksha,sunriseTs,sunsetTs,nextSunriseTs,mode='book'}){
 const w=Number(weekday);
 const parts=[['day',sunriseTs,sunsetTs],['night',sunsetTs,nextSunriseTs]];
 // The book method needs room for five periods starting before the anchor; fall back for extreme latitudes.
 const bookOk=parts.every(([,from,to])=>to-from>=4*PERIOD_MS+60000&&to-from<=6*PERIOD_MS);
 const useBook=mode==='book'&&bookOk;
 const slots=[];
 for(const [period,from,to] of parts){
  const length=(to-from)/5;
  for(let i=0;i<5;i++){
   let startTs,endTs,kind;
   if(useBook){
    startTs=from+i*PERIOD_MS;
    endTs=i===4?to:Math.min(from+(i+1)*PERIOD_MS,to);
    kind=i===4?((from+5*PERIOD_MS>to)?'clipped':(from+5*PERIOD_MS<to)?'extended':'fixed'):'fixed';
   }else{startTs=from+length*i;endTs=from+length*(i+1);kind='proportional';}
   slots.push({period,index:i,number:slots.length,startTs,endTs,kind});
  }
 }
 const birds=[0,1,2,3,4].map(bird=>({
  bird,
  periods:slots.map(s=>{
   const main=mainActivity(paksha,s.period,w,bird,s.index);
   return {...s,activity:main,sub:subPeriods(paksha,s.period,main,s.startTs,s.endTs,useBook)};
  })
 }));
 return {weekday:w,paksha,sunriseTs,sunsetTs,nextSunriseTs,slots,birds,paduPakshi:paduPakshi(w,paksha),mode:useBook?'book':'proportional'};
}
function subPeriods(paksha,period,main,startTs,endTs,exact){
 const cycle=CYCLE[paksha][period];
 const minutes=SUB_MINUTES[paksha][period];
 const total=minutes.reduce((x,y)=>x+y,0);
 const startIndex=cycle.indexOf(main);
 const out=[];
 if(exact){
  // Exact book minutes from the start of the period; cut at the period end, or the last one runs on to the end.
  let cursor=startTs;
  for(let i=0;i<5&&cursor<endTs;i++){
   const activity=cycle[(startIndex+i)%5];
   // The fifth sookshma always runs to the end of the period (this is the exact 144th minute for a normal period).
   const next=i===4?endTs:Math.min(cursor+minutes[activity]*60000,endTs);
   out.push({activity,startTs:cursor,endTs:next,minutes:(next-cursor)/60000});
   cursor=next;
  }
  return out;
 }
 const length=endTs-startTs;
 let cursor=startTs;
 for(let i=0;i<5;i++){
  const activity=cycle[(startIndex+i)%5];
  const part=length*minutes[activity]/total;
  out.push({activity,startTs:cursor,endTs:i===4?endTs:cursor+part,minutes:part/60000});
  cursor+=part;
 }
 return out;
}
// What a bird is doing at `ts` (null when ts lies outside the Pakshi-day).
export function pakshiAt(model,bird,ts){
 const row=model.birds[bird].periods;
 const period=row.find(p=>ts>=p.startTs&&ts<p.endTs);
 if(!period)return null;
 const sub=period.sub.find(s=>ts>=s.startTs&&ts<s.endTs)||period.sub[period.sub.length-1];
 const next=row[period.number+1]||null;
 return {period,sub,next};
}
// Return only the birds active at ts, ordered by the start of their current
// sookshma interval. Equal start times keep the printed paksha-specific book order.
export function orderedBirdIntervalsAt(model,ts){
 const order=BIRD_ORDER[model?.paksha]||[0,1,2,3,4];
 const rank=new Map(order.map((bird,index)=>[bird,index]));
 return (model?.birds||[])
  .map(row=>({bird:row.bird,at:pakshiAt(model,row.bird,ts)}))
  .filter(item=>item.at)
  .sort((a,b)=>{
   const timeA=Number(a.at.sub?.startTs),timeB=Number(b.at.sub?.startTs);
   return timeA-timeB||(rank.get(a.bird)??a.bird)-(rank.get(b.bird)??b.bird);
  });
}

// The bird that is "ruling" (Arasu) at ts, and the relation of the user's bird to it.
export function rulingBirds(model,ts){
 const out=[];
 for(let b=0;b<5;b++){
  const at=pakshiAt(model,b,ts);
  if(at)out.push({bird:b,activity:at.period.activity,subActivity:at.sub.activity});
 }
 return out;
}
