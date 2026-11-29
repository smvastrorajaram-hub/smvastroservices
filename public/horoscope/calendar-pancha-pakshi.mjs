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

// Exact weekday / paksha / day-night row order and first-jamam activity,
// transcribed from the selected 700-combination Panchapatchi.com table.
// Bird indexes: 0 Vallur/Eagle, 1 Aanthai, 2 Kaagam, 3 Kozhi, 4 Mayil.
export const BIRD_ORDER={"valar":{"day":[[0,1,2,3,4],[1,2,3,4,0],[0,1,2,3,4],[1,2,3,4,0],[2,3,4,0,1],[3,4,0,1,2],[4,0,1,2,3]],"night":[[2,3,4,0,1],[3,4,0,1,2],[2,3,4,0,1],[3,4,0,1,2],[4,0,1,2,3],[0,1,2,3,4],[1,2,3,4,0]]},"thei":{"day":[[3,2,1,0,4],[4,3,2,1,0],[3,2,1,0,4],[2,1,0,4,3],[1,0,4,3,2],[0,4,3,2,1],[4,3,2,1,0]],"night":[[0,4,3,2,1],[3,2,1,0,4],[0,4,3,2,1],[1,0,4,3,2],[2,1,0,4,3],[4,3,2,1,0],[3,2,1,0,4]]}};
const FIRST_ACTIVITY={"valar":{"day":[[0,1,2,3,4],[4,0,1,2,3],[0,1,2,3,4],[4,0,1,2,3],[3,4,0,1,2],[2,3,4,0,1],[1,2,3,4,0]],"night":[[1,3,0,2,4],[4,1,3,0,2],[1,3,0,2,4],[4,1,3,0,2],[2,4,1,3,0],[0,2,4,1,3],[3,0,2,4,1]]},"thei":{"day":[[2,3,4,0,1],[1,2,3,4,0],[2,3,4,0,1],[3,4,0,1,2],[4,0,1,2,3],[0,1,2,3,4],[1,2,3,4,0]],"night":[[0,2,4,1,3],[4,1,3,0,2],[0,2,4,1,3],[3,0,2,4,1],[1,3,0,2,4],[2,4,1,3,0],[4,1,3,0,2]]}};

// Each bird advances through the source's five-activity cycle over the five jamams.
const CYCLE={valar:{day:[0,1,2,3,4],night:[0,2,4,1,3]},thei:{day:[0,4,3,2,1],night:[0,3,1,4,2]}};
function firstActivity(paksha,period,weekday,bird){
 const value=FIRST_ACTIVITY[paksha]?.[period]?.[weekday]?.[bird];
 if(!Number.isInteger(value))throw new Error('Invalid Pancha Pakshi source mapping');
 return value;
}
// Activity ratio weights from the same 700-row source table; index order Oon,Nadai,Arasu,Thuyil,Saavu.
const ACTIVITY_WEIGHTS={valar:{day:[30,36,48,18,12],night:[30,36,48,18,12]},thei:{day:[48,36,18,12,30],night:[42,42,18,18,24]}};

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

// Activity of a bird in jamam slot 0..4, directly from the 700-row source mapping.
export function mainActivity(paksha,period,weekday,bird,slot){
 const cycle=CYCLE[paksha]?.[period];
 if(!cycle||!Number.isInteger(slot)||slot<0||slot>4)throw new Error('Invalid Pancha Pakshi period');
 const first=firstActivity(paksha,period,Number(weekday),Number(bird));
 const index=cycle.indexOf(first);
 return cycle[(index+slot)%5];
}

// Builds each jamam and the five birds' own sub-activity timelines within it.
// The 700-table ratio belongs to the activity duration for each bird; it is not a
// set of five consecutive bird-only intervals. Each bird advances through all five
// activities inside the same jamam, so the five birds' sub-intervals can overlap.
export function buildPakshiDay({weekday,paksha,sunriseTs,sunsetTs,nextSunriseTs}){
 const w=Number(weekday);
 const slots=[];
 for(const [period,from,to] of [['day',sunriseTs,sunsetTs],['night',sunsetTs,nextSunriseTs]]){
  const length=to-from;
  for(let i=0;i<5;i++){
   const startTs=from+Math.round(length*i/5);
   const endTs=i===4?to:from+Math.round(length*(i+1)/5);
   slots.push({period,index:i,number:slots.length,startTs,endTs});
  }
 }
 const birds=[0,1,2,3,4].map(bird=>({
  bird,
  periods:slots.map(slot=>{
   const activity=mainActivity(paksha,slot.period,w,bird,slot.index);
   return {...slot,activity,sub:subPeriods(paksha,slot.period,activity,slot.startTs,slot.endTs)};
  })
 }));
 return {weekday:w,paksha,sunriseTs,sunsetTs,nextSunriseTs,slots,birds,paduPakshi:paduPakshi(w,paksha)};
}
function subPeriods(paksha,period,main,startTs,endTs){
 const cycle=CYCLE[paksha]?.[period];
 const weights=ACTIVITY_WEIGHTS[paksha]?.[period];
 if(!cycle||!weights||cycle.length!==5||weights.reduce((sum,value)=>sum+value,0)!==144)throw new Error('Invalid Pancha Pakshi sub-period ratios');
 const startIndex=cycle.indexOf(main);
 if(startIndex<0)throw new Error('Invalid Pancha Pakshi main activity');
 const length=endTs-startTs;
 let cursor=startTs,elapsedWeight=0;
 return Array.from({length:5},(_,i)=>{
  const activity=cycle[(startIndex+i)%5];
  elapsedWeight+=weights[activity];
  const end=i===4?endTs:startTs+Math.round(length*elapsedWeight/144);
  const sub={activity,startTs:cursor,endTs:end};
  cursor=end;
  return sub;
 });
}
// The one bird whose source-defined consecutive interval contains ts.
export function pakshiAt(model,bird,ts){
 const row=model.birds[bird]?.periods||[];
 const period=row.find(p=>ts>=p.startTs&&ts<p.endTs);
 if(!period)return null;
 const sub=period.sub.find(item=>ts>=item.startTs&&ts<item.endTs)||null;
 if(!sub)return null;
 const next=row.find(p=>p.number===period.number+1)||null;
 return {period,sub,next};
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
