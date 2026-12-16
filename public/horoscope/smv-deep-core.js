/* SMV ASTRO - Deep prediction engine : CORE (calculation + evidence).
   Deterministic, rule based, no AI / no network. Works in browser and Node.
   Input  : the chart object produced by the SMV Swiss/offline engine (planets, lagna, birth).
   Output : an analysed "model" (houses, lords, dignity, aspects, D9, D10, ashtakavarga,
            yogas, Vimshottari dasha tree, slow-planet transits) used by the text engines. */
(function(root){'use strict';
const NS=root.SMVDeep=root.SMVDeep||{};

const RASI=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];
const NAK=['அஸ்வினி','பரணி','கார்த்திகை','ரோகிணி','மிருகசீரிடம்','திருவாதிரை','புனர்பூசம்','பூசம்','ஆயில்யம்','மகம்','பூரம்','உத்திரம்','ஹஸ்தம்','சித்திரை','சுவாதி','விசாகம்','அனுஷம்','கேட்டை','மூலம்','பூராடம்','உத்திராடம்','திருவோணம்','அவிட்டம்','சதயம்','பூரட்டாதி','உத்திரட்டாதி','ரேவதி'];
const PTA={Su:'சூரியன்',Mo:'சந்திரன்',Ma:'செவ்வாய்',Me:'புதன்',Ju:'குரு',Ve:'சுக்கிரன்',Sa:'சனி',Ra:'ராகு',Ke:'கேது'};
const PKEYS=['Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke'];
const SEVEN=['Su','Mo','Ma','Me','Ju','Ve','Sa'];
const ALIAS={'சூரியன்':'Su','சந்திரன்':'Mo','செவ்வாய்':'Ma','புதன்':'Me','குரு':'Ju','சுக்கிரன்':'Ve','சனி':'Sa','ராகு':'Ra','கேது':'Ke',
 sun:'Su',moon:'Mo',mars:'Ma',mercury:'Me',jupiter:'Ju',venus:'Ve',saturn:'Sa',rahu:'Ra',ketu:'Ke',su:'Su',mo:'Mo',ma:'Ma',me:'Me',ju:'Ju',ve:'Ve',sa:'Sa',ra:'Ra',ke:'Ke'};
const SIGN_LORD=['Ma','Ve','Me','Mo','Su','Me','Ve','Ma','Ju','Sa','Sa','Ju'];
const EXALT={Su:0,Mo:1,Ma:9,Me:5,Ju:3,Ve:11,Sa:6};
const DEBIL={Su:6,Mo:7,Ma:3,Me:11,Ju:9,Ve:5,Sa:0};
const OWN={Su:[4],Mo:[3],Ma:[0,7],Me:[2,5],Ju:[8,11],Ve:[1,6],Sa:[9,10]};
const MOOLA={Su:4,Mo:1,Ma:0,Me:5,Ju:8,Ve:6,Sa:10};
const FRIEND={Su:['Mo','Ma','Ju'],Mo:['Su','Me'],Ma:['Su','Mo','Ju'],Me:['Su','Ve'],Ju:['Su','Mo','Ma'],Ve:['Me','Sa'],Sa:['Me','Ve']};
const ENEMY={Su:['Ve','Sa'],Mo:[],Ma:['Me'],Me:['Mo'],Ju:['Me','Ve'],Ve:['Su','Mo'],Sa:['Su','Mo','Ma']};
const ASPECT={Su:[7],Mo:[7],Ma:[4,7,8],Me:[7],Ju:[5,7,9],Ve:[7],Sa:[3,7,10],Ra:[7],Ke:[7]};
const NATURAL_BENEFIC=['Ju','Ve','Me','Mo'];
const DASHA_ORDER=['Ke','Ve','Su','Mo','Ma','Ra','Ju','Sa','Me'];
const DASHA_YEARS={Ke:7,Ve:20,Su:6,Mo:10,Ma:7,Ra:18,Ju:16,Sa:19,Me:17};
const YEAR_MS=365.25*86400000;

/* Parashari Bhinnashtakavarga tables. [target][reference] -> houses counted from the reference. */
const BAV={
 Su:{Su:[1,2,4,7,8,9,10,11],Mo:[3,6,10,11],Ma:[1,2,4,7,8,9,10,11],Me:[3,5,6,9,10,11,12],Ju:[5,6,9,11],Ve:[6,7,12],Sa:[1,2,4,7,8,9,10,11],La:[3,4,6,10,11,12]},
 Mo:{Su:[3,6,7,8,10,11],Mo:[1,3,6,7,10,11],Ma:[2,3,5,6,9,10,11],Me:[1,3,4,5,7,8,10,11],Ju:[1,4,7,8,10,11,12],Ve:[3,4,5,7,9,10,11],Sa:[3,5,6,11],La:[3,6,10,11]},
 Ma:{Su:[3,5,6,10,11],Mo:[3,6,11],Ma:[1,2,4,7,8,10,11],Me:[3,5,6,11],Ju:[6,10,11,12],Ve:[6,8,11,12],Sa:[1,4,7,8,9,10,11],La:[1,3,6,10,11]},
 Me:{Su:[5,6,9,11,12],Mo:[2,4,6,8,10,11],Ma:[1,2,4,7,8,9,10,11],Me:[1,3,5,6,9,10,11,12],Ju:[6,8,11,12],Ve:[1,2,3,4,5,8,9,11],Sa:[1,2,4,7,8,9,10,11],La:[1,2,4,6,8,10,11]},
 Ju:{Su:[1,2,3,4,7,8,9,10,11],Mo:[2,5,7,9,11],Ma:[1,2,4,7,8,10,11],Me:[1,2,4,5,6,9,10,11],Ju:[1,2,3,4,7,8,10,11],Ve:[2,5,6,9,10,11],Sa:[3,5,6,12],La:[1,2,4,5,6,7,9,10,11]},
 Ve:{Su:[8,11,12],Mo:[1,2,3,4,5,8,9,11,12],Ma:[3,4,6,9,11,12],Me:[3,5,6,9,11],Ju:[5,8,9,10,11],Ve:[1,2,3,4,5,8,9,10,11],Sa:[3,4,5,8,9,10,11],La:[1,2,3,4,5,8,9,11]},
 Sa:{Su:[1,2,4,7,8,10,11],Mo:[3,6,11],Ma:[3,5,6,10,11,12],Me:[6,8,9,10,11,12],Ju:[5,6,11,12],Ve:[6,11,12],Sa:[3,5,6,11],La:[1,3,4,6,10,11]}
};

const mod=(n,m)=>((n%m)+m)%m;
const num=(v,d=0)=>{const n=Number(v);return Number.isFinite(n)?n:d};
const signOf=lon=>Math.floor(mod(lon,360)/30);
const d9Of=lon=>Math.floor(mod(lon,360)/(10/3))%12;
function d10Of(lon){const l=mod(lon,360),s=Math.floor(l/30),part=Math.floor((l-s*30)/3);return mod(s+(s%2===0?0:8)+part,12)}
const houseFrom=(base,sign)=>mod(sign-base,12)+1;

function pkey(name){const k=String(name||'').trim();return ALIAS[k]||ALIAS[k.toLowerCase()]||null}

/* ---------- dates ---------- */
const pad=n=>String(n).padStart(2,'0');
const utcMs=(y,monthIndex,d,h=0,m=0)=>{const value=new Date(0);value.setUTCHours(0,0,0,0);value.setUTCFullYear(Number(y),Number(monthIndex),Number(d));value.setUTCHours(Number(h),Number(m),0,0);return value.getTime()};
function isoDate(ms){const d=new Date(ms);return String(d.getUTCFullYear()).padStart(4,'0')+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate())}
function dateInt(ms){const d=new Date(ms);return d.getUTCFullYear()*10000+(d.getUTCMonth()+1)*100+d.getUTCDate()}
function parseBirthMs(chart){
  const b=chart.birth||{};
  if(b.utcDate&&b.utcTime){const m=String(b.utcTime).match(/^(\d{1,2}):(\d{2})/),d=String(b.utcDate).split('-').map(Number);if(m&&d.length===3)return utcMs(d[0],d[1]-1,d[2],+m[1],+m[2])}
  const d=String(b.date||'').split('-').map(Number),m=String(b.time||'').match(/^(\d{1,2}):(\d{2})/);
  if(d.length===3&&m)return utcMs(d[0],d[1]-1,d[2],+m[1],+m[2])-num(b.utcOffsetMinutes,330)*60000;
  return Date.now();
}

/* ---------- dignity ---------- */
function dignityOf(key,sign){
  if(key==='Ra'||key==='Ke')return {state:'node',label:'நிழல் கிரகம்',score:0};
  if(EXALT[key]===sign)return {state:'exalted',label:'உச்சம்',score:2};
  if(DEBIL[key]===sign)return {state:'debilitated',label:'நீசம்',score:-2};
  if(MOOLA[key]===sign)return {state:'moolatrikona',label:'மூலத்திரிகோணம்',score:1.7};
  if(OWN[key].includes(sign))return {state:'own',label:'ஆட்சி',score:1.6};
  const lord=SIGN_LORD[sign];
  if(FRIEND[key].includes(lord))return {state:'friend',label:'நட்பு வீடு',score:0.7};
  if(ENEMY[key].includes(lord))return {state:'enemy',label:'பகை வீடு',score:-0.8};
  return {state:'neutral',label:'சம வீடு',score:0};
}

/* ---------- build the model ---------- */
function buildModel(chart,opts){
  opts=opts||{};
  if(!chart||!chart.lagna||!Array.isArray(chart.planets))throw new Error('SMVDeep: chart data is incomplete');
  const lagLon=num(chart.lagna.longitude),lagSign=signOf(lagLon);
  const M={lagLon,lagSign,lagDeg:mod(lagLon,30),P:{},H:[null],owns:{},birthMs:parseBirthMs(chart),chart:chart,
    refMs:opts.refMs||Date.now(),name:opts.name||'',place:opts.place||'',lagnaNak:chart.lagna.nakshatra||''};
  const speedNeg=p=>num(p.speed)<0;
  for(const p of chart.planets){
    const k=pkey(p.name);if(!k||M.P[k])continue;
    const lon=mod(num(p.longitude),360),sign=signOf(lon),st=p.strength||{};
    const nakIdx=Math.floor(lon/(40/3));
    M.P[k]={key:k,ta:PTA[k],lon,sign,deg:lon-sign*30,house:houseFrom(lagSign,sign),nakIdx,nak:NAK[nakIdx],nakLord:DASHA_ORDER[nakIdx%9],pada:Math.floor((lon-nakIdx*(40/3))/(10/3))+1,
      retro:(k==='Ra'||k==='Ke')?true:(st.retrograde!=null?!!st.retrograde:speedNeg(p)),comb:!!st.combustion,
      sb:(p.strength2&&Number.isFinite(Number(p.strength2.percent)))?Number(p.strength2.percent):null,
      d9:d9Of(lon),d10:d10Of(lon),dig:dignityOf(k,sign)};
  }
  for(const k of PKEYS)if(!M.P[k])throw new Error('SMVDeep: missing planet '+k);
  // houses (rasi / whole-sign)
  for(let h=1;h<=12;h++){const sign=mod(lagSign+h-1,12);M.H[h]={n:h,sign,lord:SIGN_LORD[sign],occ:[],aspBy:[]}}
  for(const k of PKEYS)M.H[M.P[k].house].occ.push(k);
  for(const k of SEVEN)M.owns[k]=[];
  for(let h=1;h<=12;h++)M.owns[M.H[h].lord].push(h);
  M.owns.Ra=[];M.owns.Ke=[];
  // aspects (graha drishti on houses)
  for(const k of PKEYS){const p=M.P[k];p.aspH=ASPECT[k].map(n=>mod(p.house-1+n-1,12)+1).filter(h=>h!==p.house);
    for(const h of p.aspH)M.H[h].aspBy.push(k)}
  // conjunctions (same sign)
  for(const k of PKEYS){M.P[k].conj=PKEYS.filter(o=>o!==k&&M.P[o].sign===M.P[k].sign)}
  // lordship dependent facts
  for(const k of PKEYS){const p=M.P[k];p.owns=M.owns[k]||[];p.lordOfSignHouse=M.H[p.house].lord;
    p.nakLordKey=p.nakLord;p.d9dig=(k==='Ra'||k==='Ke')?null:dignityOf(k,p.d9);p.d10dig=(k==='Ra'||k==='Ke')?null:dignityOf(k,p.d10);
    p.vargottama=p.sign===p.d9;p.func=functional(k,p.owns)}
  M.d10Lagna=d10Of(lagLon);M.d9Lagna=d9Of(lagLon);
  M.d10H=[null];for(let h=1;h<=12;h++){const s=mod(M.d10Lagna+h-1,12);M.d10H[h]={n:h,sign:s,lord:SIGN_LORD[s],occ:PKEYS.filter(k=>M.P[k].d10===s)}}
  M.d9H=[null];for(let h=1;h<=12;h++){const s=mod(M.d9Lagna+h-1,12);M.d9H[h]={n:h,sign:s,lord:SIGN_LORD[s],occ:PKEYS.filter(k=>M.P[k].d9===s)}}
  M.chara=charaKarakas(M);
  M.av=ashtakavarga(M);
  M.sens=boundarySensitivity(M);
  M.gandanta=gandantaList(M);
  M.yogas=detectYogas(M);
  M.dasha=buildDasha(M);
  M.moonSign=M.P.Mo.sign;
  return M;
}

function functional(k,owns){
  if(k==='Ra'||k==='Ke')return {cls:'node',label:'நிழல் கிரகம்',w:0};
  const tri=owns.filter(h=>h===5||h===9),ken=owns.filter(h=>h===4||h===7||h===10),lag=owns.includes(1),dus=owns.filter(h=>h===6||h===8||h===12),up=owns.filter(h=>h===3||h===11);
  if(lag&&(ken.length||tri.length))return {cls:'lagnaTrikona',label:'லக்னாதிபதியும் கேந்திர/கோண அதிபதியும்',w:2.2};
  if(ken.length&&tri.length)return {cls:'yogakaraka',label:'யோகாதிபதி',w:2.4};
  if(lag)return {cls:'lagnaLord',label:'லக்னாதிபதி',w:1.8};
  if(tri.length&&dus.length)return {cls:'mixedGood',label:'கோண அதிபதி (துர்ஸ்தான அதிபத்தியும் உண்டு)',w:0.9};
  if(tri.length)return {cls:'trikona',label:'கோணாதிபதி',w:1.6};
  if(dus.length&&up.length)return {cls:'malefic',label:'மறைவு/உபஜய ஸ்தான அதிபதி',w:-1};
  if(dus.length)return {cls:'dusthana',label:'துர்ஸ்தான அதிபதி',w:-0.9};
  if(up.length&&!ken.length)return {cls:'upachaya',label:'3/11-ஆம் அதிபதி',w:-0.4};
  if(ken.length&&NATURAL_BENEFIC.includes(k))return {cls:'kendradhipati',label:'கேந்திராதிபதி (இயற்கைச் சுபர்)',w:0.2};
  if(ken.length)return {cls:'kendra',label:'கேந்திராதிபதி',w:0.7};
  return {cls:'neutral',label:'நடுநிலை',w:0};
}

function charaKarakas(M){
  const arr=SEVEN.map(k=>({k,deg:M.P[k].deg})).sort((a,b)=>b.deg-a.deg);
  const names=['AK','AmK','BK','MK','PK','GK','DK'],out={};
  arr.forEach((r,i)=>{out[names[i]]=r.k});
  out.order=arr.map(r=>r.k);return out;
}

function ashtakavarga(M){
  const refSign={La:M.lagSign};for(const k of SEVEN)refSign[k]=M.P[k].sign;
  const bav={},sav=new Array(12).fill(0);
  for(const t of SEVEN){bav[t]=new Array(12).fill(0);
    for(const ref of Object.keys(BAV[t])){const list=BAV[t][ref],rs=refSign[ref];
      for(let s=0;s<12;s++){if(list.includes(mod(s-rs,12)+1))bav[t][s]++}}
    for(let s=0;s<12;s++)sav[s]+=bav[t][s]}
  return {bav,sav,total:sav.reduce((a,b)=>a+b,0)};
}

function boundarySensitivity(M){
  const lon=M.lagLon,out=[];
  const chk=(name,size)=>{const r=mod(lon,size),near=Math.min(r,size-r);out.push({name,sizeDeg:size,distDeg:near,minutes:near*4,side:r<size/2?'before':'after'})};
  chk('லக்னம் (ராசி)',30);chk('நவாம்ச லக்னம் (D9)',10/3);chk('தசாம்ச லக்னம் (D10)',3);
  const moonNakEdge=mod(M.P.Mo.lon,40/3),mn=Math.min(moonNakEdge,40/3-moonNakEdge);
  out.push({name:'சந்திர நட்சத்திரம்/தசை',sizeDeg:40/3,distDeg:mn,minutes:mn/ (13.176/1440),moon:true});
  return out;
}

function gandantaList(M){
  const res=[];
  const zones=[[3,'end'],[7,'end'],[11,'end'],[4,'start'],[8,'start'],[0,'start']];
  const w=40/9; // 4.444? classical gandanta = 3deg20' ; use 3.3333
  const g=10/3;
  const test=(name,lon)=>{const s=signOf(lon),d=lon-s*30;
    if([3,7,11].includes(s)&&d>=30-g)res.push({who:name,sign:s,deg:d,part:'end'});
    if([4,8,0].includes(s)&&d<g)res.push({who:name,sign:s,deg:d,part:'start'})};
  test('லக்னம்',M.lagLon);for(const k of PKEYS)test(k,M.P[k].lon);
  return res;
}

/* ---------- yogas ---------- */
function mutualAspect(M,a,b){return M.P[a].aspH.includes(M.P[b].house)&&M.P[b].aspH.includes(M.P[a].house)}
function relate(M,a,b){ // relationship between two planets: conj / exchange / mutual aspect / one-way aspect
  const pa=M.P[a],pb=M.P[b];
  if(a===b)return null;
  if(pa.sign===pb.sign)return {type:'conj',strength:1};
  const ex=SIGN_LORD[pa.sign]===b&&SIGN_LORD[pb.sign]===a;
  if(ex)return {type:'exchange',strength:1};
  if(mutualAspect(M,a,b))return {type:'mutualAspect',strength:0.85};
  if(pa.aspH.includes(pb.house))return {type:'aspects',from:a,to:b,strength:0.5};
  if(pb.aspH.includes(pa.house))return {type:'aspects',from:b,to:a,strength:0.5};
  return null;
}
function detectYogas(M){
  const Y=[],P=M.P,L=h=>M.H[h].lord;
  const kendraHouses=[1,4,7,10],trikona=[1,5,9];
  // Gajakesari
  const jFromMoon=houseFrom(P.Mo.sign,P.Ju.sign);
  if([1,4,7,10].includes(jFromMoon))Y.push({id:'gajakesari',planets:['Ju','Mo'],from:jFromMoon,houseJu:P.Ju.house,muted:[6,8,12].includes(P.Ju.house)||P.Ju.dig.state==='debilitated'});
  // Budhaditya
  if(P.Su.sign===P.Me.sign)Y.push({id:'budhaditya',planets:['Su','Me'],house:P.Su.house,combust:P.Me.comb,gap:Math.abs(P.Su.lon-P.Me.lon)});
  // Dharma-karmadhipati
  const l9=L(9),l10=L(10);
  if(l9!==l10){const r=relate(M,l9,l10);if(r)Y.push({id:'dharmakarma',planets:[l9,l10],rel:r})}
  else Y.push({id:'dharmakarmaSame',planets:[l9],house:P[l9].house});
  // Raja yogas : kendra lord x trikona lord
  const seen=new Set();
  for(const kh of [4,7,10])for(const th of [5,9]){const a=L(kh),b=L(th);if(a===b){const key=a+'|'+a;if(!seen.has(key)&&!(kh===10&&th===9)){seen.add(key);Y.push({id:'rajaSame',planets:[a],houses:[kh,th],house:P[a].house})}continue}
    const r=relate(M,a,b);if(r&&r.strength>=0.85){const key=[a,b].sort().join('|');if(!seen.has(key)){seen.add(key);Y.push({id:'raja',planets:[a,b],houses:[kh,th],rel:r})}}}
  // Vipareeta
  for(const h of [6,8,12]){const lord=L(h),ph=P[lord].house;if(lord!==L(1)&&[6,8,12].includes(ph)&&ph!==h)Y.push({id:'vipareeta',planets:[lord],lordOf:h,house:ph});
    if([6,8,12].includes(ph)&&ph===h&&false)Y.push({id:'vipareeta',planets:[lord],lordOf:h,house:ph})}
  // Parivartana
  const donePair=new Set();
  for(const a of SEVEN)for(const b of SEVEN){if(a>=b)continue;const pa=P[a],pb=P[b];if(SIGN_LORD[pa.sign]===b&&SIGN_LORD[pb.sign]===a&&pa.sign!==pb.sign){const key=a+b;if(!donePair.has(key)){donePair.add(key);Y.push({id:'parivartana',planets:[a,b],houses:[pa.house,pb.house]})}}}
  // Neecha bhanga
  for(const k of SEVEN){const p=P[k];if(p.dig.state==='debilitated'){const dl=SIGN_LORD[p.sign],ex=Object.keys(EXALT).find(x=>EXALT[x]===p.sign);
    const cancel=[];const dh=houseFrom(P.Mo.sign,P[dl].sign),dhl=houseFrom(M.lagSign,P[dl].sign);
    if([1,4,7,10].includes(dhl)||[1,4,7,10].includes(dh))cancel.push('dispositorKendra');
    if(ex&&([1,4,7,10].includes(houseFrom(M.lagSign,P[ex].sign))||[1,4,7,10].includes(houseFrom(P.Mo.sign,P[ex].sign))))cancel.push('exaltLordKendra');
    Y.push({id:'neecha',planets:[k],house:p.house,cancelled:cancel.length>0,cancel})}}
  // Chandra-Mangala
  if(P.Mo.sign===P.Ma.sign||mutualAspect(M,'Mo','Ma'))Y.push({id:'chandramangala',planets:['Mo','Ma']});
  // Guru-Mangala
  if(P.Ju.sign===P.Ma.sign||mutualAspect(M,'Ju','Ma'))Y.push({id:'gurumangala',planets:['Ju','Ma']});
  // Pancha Mahapurusha
  const mp={Ma:'ruchaka',Me:'bhadra',Ju:'hamsa',Ve:'malavya',Sa:'shasha'};
  for(const k of Object.keys(mp)){const p=P[k];if(kendraHouses.includes(p.house)&&['own','exalted','moolatrikona'].includes(p.dig.state))Y.push({id:mp[k],planets:[k],house:p.house})}
  // Amala
  for(const base of [['லக்னம்',M.lagSign],['சந்திரன்',P.Mo.sign]]){const s=mod(base[1]+9,12);const occ=PKEYS.filter(k=>P[k].sign===s&&NATURAL_BENEFIC.includes(k));if(occ.length)Y.push({id:'amala',planets:occ,from:base[0]})}
  // Sasi/Kala: Saturn aspecting / in 10
  // Lakshmi: 9L strong in kendra/trikona with lagna lord strong
  const l1=L(1);if(P[L(9)].house&&[1,4,5,7,9,10].includes(P[L(9)].house)&&['own','exalted','moolatrikona'].includes(P[L(9)].dig.state)&&P[l1].dig.score>=0.7)Y.push({id:'lakshmi',planets:[L(9),l1]});
  // Dhana (2 & 11 lords; 5 & 9 lords association)
  const dh=[[2,11],[2,5],[2,9],[5,11],[9,11]];const dseen=new Set();
  for(const [x,y] of dh){const a=L(x),b=L(y);if(a===b){const key=a+'s';if(!dseen.has(key)){dseen.add(key);Y.push({id:'dhanaSame',planets:[a],houses:[x,y],house:P[a].house})}continue}
    const r=relate(M,a,b);if(r&&r.strength>=0.85){const key=[a,b].sort().join('d');if(!dseen.has(key)){dseen.add(key);Y.push({id:'dhana',planets:[a,b],houses:[x,y],rel:r})}}}
  // Kemadruma
  const adj=[mod(P.Mo.sign+1,12),mod(P.Mo.sign-1,12)];
  const kem=!PKEYS.some(k=>!['Mo','Su','Ra','Ke'].includes(k)&&(adj.includes(P[k].sign)||P[k].sign===P.Mo.sign));
  if(kem)Y.push({id:'kemadruma',planets:['Mo']});
  // Sunapha/Anapha/Durudhara
  const o2=PKEYS.filter(k=>!['Su','Mo','Ra','Ke'].includes(k)&&P[k].sign===mod(P.Mo.sign+1,12)),o12=PKEYS.filter(k=>!['Su','Mo','Ra','Ke'].includes(k)&&P[k].sign===mod(P.Mo.sign-1,12));
  if(o2.length&&o12.length)Y.push({id:'durudhara',planets:[...o2,...o12]});else if(o2.length)Y.push({id:'sunapha',planets:o2});else if(o12.length)Y.push({id:'anapha',planets:o12});
  // Kaala-sarpa style hemming of all 7 planets between Rahu-Ketu
  const rl=P.Ra.lon,span=k=>mod(P[k].lon-rl,360);const inArc=SEVEN.every(k=>span(k)<180),inArc2=SEVEN.every(k=>span(k)>=180);
  if(inArc||inArc2)Y.push({id:'kalasarpa',planets:['Ra','Ke'],side:inArc?'raToKe':'keToRa'});
  // Saturn-Moon (Punarphoo) / Moon with Saturn
  if(P.Sa.sign===P.Mo.sign||mutualAspect(M,'Sa','Mo'))Y.push({id:'punarphoo',planets:['Sa','Mo']});
  return Y;
}

/* ---------- Vimshottari dasha ---------- */
function buildDasha(M){
  const moon=M.P.Mo.lon,span=40/3,idx=Math.floor(moon/span),frac=(moon-idx*span)/span;
  const startLord=DASHA_ORDER[idx%9],startIdx=DASHA_ORDER.indexOf(startLord);
  let start=M.birthMs-frac*DASHA_YEARS[startLord]*YEAR_MS;
  const tree=[];
  for(let i=0;i<14;i++){
    const lord=DASHA_ORDER[(startIdx+i)%9],len=DASHA_YEARS[lord]*YEAR_MS,end=start+len,ad=[];
    let s=start;
    for(let j=0;j<9;j++){const al=DASHA_ORDER[(DASHA_ORDER.indexOf(lord)+j)%9],l=len*DASHA_YEARS[al]/120;ad.push({md:lord,lord:al,start:s,end:s+l});s+=l}
    tree.push({lord,start,end,ad});start=end;
    if(start-M.birthMs>125*YEAR_MS)break;
  }
  return {tree,balanceYears:(1-frac)*DASHA_YEARS[startLord],startLord};
}
function periodAt(M,ms){
  for(const md of M.dasha.tree)if(ms>=md.start&&ms<md.end){const ad=md.ad.find(a=>ms>=a.start&&ms<a.end);return {md,ad}}
  return null;
}
const ageAt=(M,ms)=>(ms-M.birthMs)/YEAR_MS;

/* ---------- transits (sign level, from ingress table) ---------- */
function transitSign(body,dInt){
  const I=NS.INGRESS;if(!I)return null;
  const key=body==='Ke'?'Ra':body,rows=I[key];if(!rows)return null;
  let s=rows[0][1];for(const r of rows){if(r[0]<=dInt)s=r[1];else break}
  return body==='Ke'?mod(s+6,12):s;
}
function transitWindows(body,fromMs,toMs){
  const I=NS.INGRESS;if(!I)return [];const key=body==='Ke'?'Ra':body,rows=I[key];if(!rows)return [];
  const out=[],f=dateInt(fromMs),t=dateInt(toMs),toMsOf=n=>Date.UTC(Math.floor(n/10000),Math.floor(n/100)%100-1,n%100);
  for(let i=0;i<rows.length;i++){const s=rows[i][0],e=i+1<rows.length?rows[i+1][0]:99991231;
    if(e<=f||s>=t)continue;
    const sign=body==='Ke'?mod(rows[i][1]+6,12):rows[i][1];
    out.push({body,sign,start:Math.max(toMsOf(s),fromMs),end:Math.min(toMsOf(e),toMs)});}
  return out;
}

/* ---------- planet <-> domain relation (shared by all text engines) ---------- */
function relationFacts(M,k,spec){
  const p=M.P[k],prim=spec.h||[],sec=spec.h2||[],kar=spec.k||[];
  const f={owns:p.owns.filter(h=>prim.includes(h)),ownsSec:p.owns.filter(h=>sec.includes(h)),occ:prim.includes(p.house),occSec:sec.includes(p.house),
    asp:p.aspH.filter(h=>prim.includes(h)),aspSec:p.aspH.filter(h=>sec.includes(h)),karaka:kar.includes(k),conjLord:[],starLordIsLord:false,starIn:false};
  for(const h of prim){const lord=M.H[h].lord;if(lord!==k&&p.sign===M.P[lord].sign)f.conjLord.push(lord)}
  const nl=p.nakLord;if(prim.some(h=>M.H[h].lord===nl)&&nl!==k)f.starLordIsLord=true;
  if(prim.includes(M.P[nl].house))f.starIn=true;
  let act=f.owns.length*3+f.ownsSec.length*1.1+(f.occ?2.2:0)+(f.occSec?0.8:0)+f.asp.length*1.1+f.aspSec.length*0.4+(f.karaka?1.5:0)+f.conjLord.length*0.8+(f.starLordIsLord?1:0)+(f.starIn?0.6:0);
  // quality: dignity, shadbala, functional nature, house position
  let q=0.45*p.dig.score+0.3*p.func.w;
  if(p.sb!=null)q+=(p.sb-50)/45;
  if([6,8,12].includes(p.house)&&!(f.owns.length&&[6,8,12].includes(p.house)&&false))q-=0.55;
  if([1,4,5,7,9,10,11].includes(p.house))q+=0.35;
  if(p.comb)q-=0.5;
  if(p.dig.state==='debilitated'&&yogaCancelled(M,k))q+=1.2;
  return {act,q,f};
}
function yogaCancelled(M,k){return M.yogas.some(y=>y.id==='neecha'&&y.planets[0]===k&&y.cancelled)}

/* score of an antardasha (MD lord m, AD lord a) for a domain spec. Returns {act,q,total} */
function periodScore(M,m,a,spec){
  const rm=relationFacts(M,m,spec),ra=relationFacts(M,a,spec);
  const pm=M.P[m],pa=M.P[a],hm=houseFrom(pm.sign,pa.sign);
  let link=0;if([1,5,9].includes(hm))link=0.8;else if([4,7,10].includes(hm))link=0.5;else if([3,11].includes(hm))link=0.3;else if([6,8,12].includes(hm))link=-0.8;
  const act=0.5*rm.act+0.5*ra.act,q=0.45*rm.q+0.55*ra.q+link;
  return {act,q,rm,ra,link,total:act*0.55+q*1.1};
}

NS.core={RASI,NAK,PTA,PKEYS,SEVEN,SIGN_LORD,EXALT,DEBIL,OWN,DASHA_ORDER,DASHA_YEARS,YEAR_MS,BAV,mod,num,signOf,d9Of,d10Of,houseFrom,pkey,isoDate,dateInt,dignityOf,
  buildModel,relate,mutualAspect,periodAt,ageAt,transitSign,transitWindows,relationFacts,periodScore,yogaCancelled};
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
