/* SMV ASTRO - Deep prediction engine : CAREER composer, part 1 (natal analysis). */
(function(root){'use strict';
const NS=root.SMVDeepMarriageV300=root.SMVDeepMarriageV300||{};
const K=()=>NS.core,T=()=>NS.common,B=()=>NS.careerBank;

const SPEC={h:[10],h2:[1,2,6,11],k:['Sa','Su']};

function sensOf(M,name){return M.sens.find(s=>s.name.indexOf(name)===0)}
const sub=(s,o)=>String(s).replace(/\{(\w+)\}/g,(m,k)=>o[k]!=null?o[k]:m);
const fmt1=n=>(Math.round(n*10)/10).toString().replace('.',',').replace(',','.');

/* ---------- career strength (transparent scoring) ---------- */
function careerStrength(M){
  const C=K(),L=M.H[10].lord,p=M.P[L],rows=[];let s=0;
  const add=(factor,note,v)=>{s+=v;rows.push({factor,note,v})};
  add('10-ஆம் அதிபதியின் ராசி பலம',`${p.ta} ${p.dig.label}`,p.dig.score*0.6);
  if(p.sb!=null)add('ஷட்பலம்',`${p.sb}%`,(p.sb-50)/25);
  const hp=p.house;add('10-ஆம் அதிபதியின் இருப்பிடம்',`${hp}-ஆம் வீடு`,[1,4,5,7,9,10].includes(hp)?1:[3,11].includes(hp)?0.5:hp===2?0.3:hp===6?-0.3:-0.8);
  const sav=M.av.sav[M.H[10].sign];add('10-ஆம் வீட்டின் சர்வாஷ்டகவர்க்கப் பரல்',`${sav}`,(sav-28)/4);
  for(const o of M.H[10].occ){const v=['Ju','Ve','Me','Mo'].includes(o)?0.6:['Sa','Ra','Ma','Su'].includes(o)?0.4:0.1;add('10-ஆம் வீட்டில் இருப்பவர்',M.P[o].ta,v)}
  for(const a of M.H[10].aspBy){add('10-ஆம் வீட்டைப் பார்ப்பவர்',M.P[a].ta,a==='Ju'?0.8:['Ve','Me','Mo'].includes(a)?0.4:(a==='Ra'||a==='Ke')?0.1:0.25)}
  for(const y of M.yogas){if(['gajakesari','raja','dharmakarma','hamsa','malavya','shasha','ruchaka','bhadra','amala','lakshmi'].includes(y.id)){add('யோகம்',(B().YOGA_NAME[y.id]||y.id),y.muted?0.25:y.rel&&y.rel.type==='aspects'?0.35:0.5)}}
  const amk=M.P[M.chara.AmK];add('அமாத்யகாரகன் பலம்',`${amk.ta} ${amk.dig.label}`,amk.dig.score*0.4);
  const d10=C.dignityOf(L,p.d10);if(L!=='Ra'&&L!=='Ke')add('D10-இல் 10-ஆம் அதிபதி',d10.label,d10.score*0.4);
  return {score:s,rows};
}
function bandOf(s){return s>=5?'மிக வலிமையான':s>=3?'வலிமையான':s>=1.5?'நடுத்தரமான; முயற்சியால் உயரும்':'சவால் நிறைந்த; பொறுமையால் வலுப்படும்'}

/* ---------- career field ranking ---------- */
function rankFields(M){
  const vote={},why={};const add=(k,w,r)=>{vote[k]=(vote[k]||0)+w;(why[k]=why[k]||[]).push(r)};
  const T_=T(),L=M.H[10].lord;
  add(L,5,`10-ஆம் அதிபதி`);
  for(const o of M.H[10].occ)add(o,3,`10-ஆம் வீட்டில் இருப்பவர்`);
  for(const a of M.H[10].aspBy)add(a,1.5,`10-ஆம் வீட்டைப் பார்ப்பவர்`);
  add(M.chara.AmK,3,`அமாத்யகாரகன்`);
  const moon10=(M.P.Mo.sign+9)%12,sun10=(M.P.Su.sign+9)%12;
  const sl=SIGN_LORD_OF(moon10);add(sl,1.5,`சந்திரனிலிருந்து 10-ஆம் வீட்டின் அதிபதி`);
  for(const k of K().PKEYS)if(M.P[k].sign===moon10)add(k,1.5,`சந்திரனிலிருந்து 10-ஆம் வீட்டில் இருப்பவர்`);
  add(SIGN_LORD_OF(sun10),1,`சூரியனிலிருந்து 10-ஆம் வீட்டின் அதிபதி`);
  for(const k of K().PKEYS)if(M.P[k].sign===sun10)add(k,1,`சூரியனிலிருந்து 10-ஆம் வீட்டில் இருப்பவர்`);
  for(const k of M.d10H[10].occ)add(k,2,`D10-இன் 10-ஆம் வீட்டில் இருப்பவர்`);
  add(M.d10H[10].lord,1.5,`D10-இன் 10-ஆம் அதிபதி`);
  add('Sa',1.5,`கர்மகாரகன்`);
  let best=null;for(const k of K().SEVEN)if(M.P[k].sb!=null&&(!best||M.P[k].sb>M.P[best].sb))best=k;
  if(best)add(best,1.5,`ஷட்பலத்தில் முதலிடம் (${M.P[best].sb}%)`);
  const ranked=Object.keys(vote).map(k=>({k,w:vote[k],why:why[k]})).sort((a,b)=>b.w-a.w||K().PKEYS.indexOf(a.k)-K().PKEYS.indexOf(b.k));
  return ranked;
}
function SIGN_LORD_OF(s){return K().SIGN_LORD[s]}
function pairKey(a,b){const o=K().PKEYS;const [x,y]=o.indexOf(a)<o.indexOf(b)?[a,b]:[b,a];return x+y}

/* ---------- service vs business ---------- */
function serviceBusiness(M){
  const P=M.P,L=M.H[10].lord,pl=P[L],ind=[];let svc=0,biz=0;
  const note=(side,w,text)=>{if(side==='s')svc+=w;else biz+=w;ind.push({side,w,text})};
  if(pl.house===6)note('s',2,`10-ஆம் அதிபதி ${T().planet(L)} சேவை ஸ்தானமான 6-ஆம் வீட்டில் இருக்கிறார்`);
  if([7,11,2].includes(pl.house))note('b',1.5,`10-ஆம் அதிபதி ${T().planet(L)} ${pl.house}-ஆம் வீட்டில் இருப்பது தொழில்-வருமானத் தொடர்பைக் காட்டுகிறது`);
  if(M.H[10].occ.includes('Sa')||P.Sa.aspH.includes(10))note('s',1.5,`சனி 10-ஆம் வீட்டுடன் தொடர்பு கொள்கிறார் — அமைப்புக்குள் உழைக்கும் பணி`);
  if(M.H[10].occ.includes('Su')||L==='Su')note('s',1,`சூரியத் தொடர்பு அதிகாரப் பதவிகளுக்குச் சாதகம்`);
  if(M.H[10].occ.includes('Ra')||M.H[7].occ.includes('Ra'))note('b',1,`ராகு தொழில் அல்லது கூட்டாளி ஸ்தானத்துடன் தொடர்புடையதால் சுயமாகப் புதுப்பாதை அமைக்கும் உந்துதல் உண்டு`);
  if(P.Me.dig.score>=0.7&&[1,2,7,10,11].includes(P.Me.house))note('b',1.5,`புதன் வணிக நிலைகளில் வலுவாக உள்ளார்`);
  else if(P.Me.comb||P.Me.dig.score<0)note('s',0.8,`புதன் அஸ்தங்கம் அல்லது பலவீனம் — தனி வணிகத்தைவிட நிறுவனக் கட்டமைப்பில் வேலை பாதுகாப்பு தரும்`);
  const h7=M.H[7],l7=h7.lord;if(P[l7].house===10||P[l7].house===11||P[l7].house===1)note('b',1.2,`7-ஆம் அதிபதி ${T().planet(l7)} ${P[l7].house}-ஆம் வீட்டில் இருப்பதால் கூட்டாளி/வாடிக்கையாளர் வழி வளர்ச்சி கிடைக்கும்`);
  if(P.Sa.house===11&&P.Sa.dig.score>=1.6)note('b',1,`11-ஆம் வீட்டில் ஆட்சி சனி இருப்பது தனி வருமான வழிகளுக்கு நிலைத்த அடித்தளம்`);
  if(P.Sa.house===11&&P.Sa.dig.score>=1.6)note('s',0.5,`அதே சனி நிறுவன அமைப்பில் நீண்ட கால வருமானத்தையும் காட்டுகிறது`);
  if(M.H[6].occ.length||pl.house===6)note('s',0.6,`6-ஆம் வீடு செயல்படுவதால் சம்பளம் அல்லது ஒப்பந்தச் சேவை வடிவம் பொருந்தும்`);
  const lean=svc-biz>1.2?'service':biz-svc>1.2?'business':'hybrid';
  return {lean,svc,biz,ind};
}

/* ---------- main career generator, natal part ---------- */
function natalSections(M,N){
  const C=K(),Tm=T(),Bk=B(),R=Tm.RASI_LOC,P=M.P,L=M.H[10].lord,pl=P[L],sections=[];
  const S=(id,title,paragraphs,extra)=>{const o=Object.assign({id,title,paragraphs:paragraphs.filter(Boolean)},extra||{});sections.push(o);return o};
  const st=careerStrength(M),band=bandOf(st.score),sav10=M.av.sav[M.H[10].sign];
  const lagTa=C.RASI[M.lagSign],tenSign=C.RASI[M.H[10].sign],ranked=rankFields(M);
  const sb=serviceBusiness(M);
  const l10txt=sub(Bk.LORD_IN_HOUSE[pl.house],{L:Tm.planet(L)});

  /* 1 ----- summary */
  const keyFacts=[];
  keyFacts.push(`${lagTa} லக்னம்; தொழில் ஸ்தானம் ${tenSign} (${M.H[10].lord===L?Tm.planet(L,'n')+' அதிபதி':''}).`.replace(' ()',''));
  const p1=N.para([
    ['sum1',`${lagTa} லக்னத்தில் பிறந்த உங்கள் ஜாதகத்தில் தொழில் ஸ்தானமான 10-ஆம் வீடு ${tenSign}; அதன் அதிபதி ${Tm.planet(L)} ${Tm.hLoc(pl.house)} ${R[pl.sign]} ${pl.dig.label==='ஆட்சி'?'ஆட்சி பலத்துடன்':'('+pl.dig.label+')'} இருக்கிறார்.`,
      `உங்கள் தொழில் ஜாதகத்தை ${lagTa} லக்னத்திலிருந்து எண்ணும்போது 10-ஆம் வீடாக ${tenSign} வருகிறது; அதை ஆளும் ${Tm.planet(L)} ${Tm.hLoc(pl.house)}, ${R[pl.sign]} (${pl.dig.label}) நிற்கிறார்.`],
    ['sum2',`எல்லா ஆதாரங்களையும் ஒன்றாகக் கூட்டிக் கணக்கிடும்போது அவற்றின் கூட்டுப் பலன் ${band} தொழில் வாக்குறுதியைக் காட்டுகிறது.`,
      `10-ஆம் அதிபதி, சர்வாஷ்டகவர்க்கம், யோகங்கள், கர்மகாரகன் சனி, தசாம்சம் ஆகிய ஆறு அடுக்குகளையும் சேர்த்துப் பார்த்தால் இது ${band} தொழில் ஜாதகம் என்று தெரிகிறது.`]
  ]);
  const p1b=N.para([
    ['sum3',`முதன்மையாகத் தூக்கி நிறுத்தும் காரணிகளாக ${strengthList(M)} அமைகின்றன.`,`இந்த ஜாதகத்தில் தொழிலுக்குப் பலம் சேர்ப்பவை ${strengthList(M)}.`],
    ['sum4',`கூடுதல் கவனம் தேவைப்படும் பகுதிகள்: ${weaknessList(M)}.`,`எச்சரிக்கையுடன் கையாள வேண்டியவை: ${weaknessList(M)}.`]
  ]);
  const p1c=N.para([['sum5',
    `தற்போதைய தசா-புக்தி ${Tm.planet(C.periodAt(M,M.refMs).md.lord)}–${Tm.planet(C.periodAt(M,M.refMs).ad.lord)} என்பதால் அடுத்த பகுதிகளில் காலவாரியான வழிகாட்டலும் தரப்படுகிறது.`,
    `இப்போது நடப்பது ${Tm.planet(C.periodAt(M,M.refMs).md.lord)} தசை, ${Tm.planet(C.periodAt(M,M.refMs).ad.lord)} புக்தி; அதற்கேற்ற காலக் கணிப்பு கீழே விரிவாக இடம்பெறுகிறது.`]]);
  const evRows=st.rows.map(r=>({factor:r.factor,note:evNote(r.note),effect:r.v>0.15?'சாதகம்':r.v<-0.15?'சவால்':'நடுநிலை'}));
  S('summary','தொழில் ஜாதகச் சுருக்கம்',[p1,p1b,p1c],{rows:evRows,band,score:Math.round(st.score*10)/10});

  /* 2 ----- 10th house */
  const flav=Bk.TENTH_SIGN[M.H[10].sign];
  const occ=M.H[10].occ,asp=M.H[10].aspBy;
  const occTxt=occ.length?occ.map(o=>Bk.OCC10[o]).join(' '):`10-ஆம் வீடு காலியாக இருப்பதால் முடிவு முழுக்க அதன் அதிபதியின் நிலையைச் சார்ந்தது.`;
  const aspTxt=asp.map(a=>{const nth=((M.H[10].n-P[a].house+12)%12)+1;return a==='Ma'&&nth===8?Bk.MARS_8TH_ON_10:Bk.ASP10[a]}).join(' ');
  const m10=(M.P.Mo.sign+9)%12,m10occ=C.PKEYS.filter(k=>P[k].sign===m10),sun10=(M.P.Su.sign+9)%12,sun10occ=C.PKEYS.filter(k=>P[k].sign===sun10);
  const m10lord=C.SIGN_LORD[m10],s10lord=C.SIGN_LORD[sun10];
  const parMoon=N.para([['m10',
    `சந்திர லக்னமான ${Tm.RASI_ABL[P.Mo.sign]} 10-ஆம் வீடாக ${C.RASI[m10]} வருகிறது; ${m10occ.length?Tm.planetsTa(m10occ)+' அங்கே நிற்கிறார்; ':''}அதன் அதிபதி ${Tm.planet(m10lord)} சந்திரனிலிருந்து ${C.houseFrom(P.Mo.sign,P[m10lord].sign)}-ஆம் இடத்தில் இருப்பதால் மனம் சார்ந்த தொழில் நாட்டம் ${Bk.TENTH_SIGN[m10][1].split(',')[0].trim()} போன்ற துறைகளை நோக்கியும் செல்கிறது.`,
    `மனதின் இயல்பைக் காட்டும் சந்திரனிலிருந்து எண்ணினால் 10-ஆம் இடம் ${C.RASI[m10]}; ${m10occ.length?Tm.planetsTa(m10occ)+' இந்த இடத்தில் அமர்ந்திருப்பதும், ':''}அதன் அதிபதி ${Tm.planet(m10lord)} சந்திரனிலிருந்து ${C.houseFrom(P.Mo.sign,P[m10lord].sign)}-ஆம் இடத்தில் நிற்பதும் ${Bk.TENTH_SIGN[m10][1].split(',')[0].trim()} சார்ந்த ஈடுபாட்டை உணர்த்துகின்றன.`]]);
  const parSun=N.para([['s10',
    `சூரிய லக்னமான ${Tm.RASI_ABL[P.Su.sign]} 10-ஆம் வீடு ${C.RASI[sun10]}; ${sun10occ.length?Tm.planetsTa(sun10occ)+' அங்கு இருப்பதால் ':'அது காலியாக இருப்பதால் '}அதிகார நோக்கில் ${Tm.planet(s10lord,'g')} நிலை (${Tm.hLoc(P[s10lord].house)}) முக்கியத் துணையாக வருகிறது.`,
    `ஆத்மகாரகனான சூரியனிலிருந்து எண்ணும்போது 10-ஆம் இடம் ${C.RASI[sun10]}; ${sun10occ.length?Tm.planetsTa(sun10occ)+' இடம்பெறுவதால் ':'இங்கு எந்தக் கிரகமும் இல்லாததால் '}${Tm.planet(s10lord,'g')} பங்கு (${Tm.hLoc(P[s10lord].house)}) அதிகார அங்கீகாரத்தை நிர்ணயிக்கிறது.`]]);
  const s11=M.av.sav[M.H[11].sign],s2=M.av.sav[M.H[2].sign];
  const savTxt=N.para([['sav',
    `அஷ்டகவர்க்கக் கணக்கில் 10-ஆம் வீட்டுக்கு ${sav10} பரல்கள் கிடைத்துள்ளன (சராசரி 28); ${sav10>=30?'இது தொழிலுக்கு நல்ல ஆதரவு':sav10>=28?'இது சராசரிக்கும் சற்று மேலான ஆதரவு':'இது சராசரிக்குக் குறைவு என்பதால் தொழிலில் தொடர் முயற்சி அவசியம்'}. 11-ஆம் வீட்டுக்கு ${s11}, 2-ஆம் வீட்டுக்கு ${s2} பரல்கள் உள்ளன; ${s11>=sav10?'லாப ஸ்தானம் தொழிலைவிட வலுவாக இருப்பதால் உழைப்பு பணமாக மாறும் வேகம் நன்றாக இருக்கும்':'தொழில் ஸ்தானம் லாப ஸ்தானத்தைவிட வலுவாக இருப்பதால் பதவி வளர்ச்சி வருமானத்தைவிட முன்னே செல்லும்'}.`]]);
  S('tenth',`10-ஆம் வீடு: ${tenSign} — தொழிலின் அடிப்படை`,[
    N.para([['t10a',`${tenSign} 10-ஆம் வீடாக அமைவதால் உங்கள் பணிப்பாணியில் ${flav[0]} வெளிப்படும்; இயல்பாகப் பொருந்தும் களங்கள்: ${flav[1]}.`,
      `தொழில் ஸ்தானம் ${tenSign} ஆக இருப்பது ${flav[0]} என்ற குணத்தை உங்கள் பணியில் கொண்டு வருகிறது; ${flav[1]} போன்றவை இதற்கு ஏற்ற தளங்கள்.`]]),
    N.commit(occTxt),asp.length?N.commit(aspTxt):'',parMoon,parSun,savTxt]);

  /* 3 ----- 10th lord */
  const dtxt=N.commit(sub(Bk.DIGNITY_TEXT[pl.dig.state]||Bk.DIGNITY_TEXT.neutral,{L:Tm.planet(L)}));
  const extra=[];
  if(pl.retro&&L!=='Ra'&&L!=='Ke')extra.push(`${Tm.planet(L)} வக்ர நிலையில் இருப்பதால் தொழில் முடிவுகளை ஒரு முறை மறுபரிசீலனை செய்த பிறகே செயல்படுத்துவது நன்மை தரும்.`);
  if(pl.comb)extra.push(`${Tm.planet(L)} சூரியனுக்கு மிக அருகில் இருப்பதால் (அஸ்தங்கம்) தன் பலனை நேரடியாகக் காட்டுவதில் தடை உண்டு.`);
  const conjTxt=pl.conj.filter(c=>c!=='Ke'||true).map(c=>{
    const base=Bk.CONJ_WITH[c];return base?`${Tm.planet(L)} ${base}`:''}).join(' ');
  const nl=pl.nakLord,nlP=P[nl];
  const starTxt=N.para([['star',
    `${Tm.planet(L)} ${pl.nak} நட்சத்திரத்தின் ${pl.pada}-ஆம் பாதத்தில் நிற்கிறார்; அதன் அதிபதி ${Tm.planet(nl)} ${Tm.hLoc(nlP.house)} இருப்பதால் தொழிலின் செயல்பாடு ${Tm.theme(nlP.house,0)} என்ற பகுதிகள் வழியாகவும் வெளிப்படும்.`,
    `நட்சத்திர சாரத்தைப் பார்த்தால் ${Tm.planet(L)} ${pl.nak} (${pl.pada}-ஆம் பாதம்) என்ற விண்மீனில் இருக்கிறார்; சாரநாதன் ${Tm.planet(nl)} ${Tm.hLoc(nlP.house)} அமர்வதால் ${Tm.theme(nlP.house,0)} தொடர்பான அம்சங்கள் தொழில் பலனில் கலந்து தோன்றும்.`]]);
  const dispo=C.SIGN_LORD[pl.sign],dp=P[dispo];
  const dispTxt=dispo!==L?N.para([['disp',
    `${Tm.planet(L)} நிற்கும் ${Tm.RASI_GEN[pl.sign]} அதிபதி ${Tm.planet(dispo)} ${Tm.hLoc(dp.house)} இருப்பதால் தொழில் அதிபதியின் ஆதாரமே ${Tm.theme(dp.house,1)} என்பதாக அமைகிறது.`,
    `இவர் தங்கியுள்ள ${Tm.RASI_ACC[pl.sign]} ஆள்பவர் ${Tm.planet(dispo)}; அவர் ${Tm.hLoc(dp.house)} இருப்பது ${Tm.theme(dp.house,1)} சார்ந்த ஆதரவைத் தொழிலுக்கு அளிக்கிறது.`]]):'';
  const vg=pl.vargottama?`${Tm.planet(L)} வர்கோத்தமம் பெற்றிருப்பதால் இந்தப் பலன் இரட்டிப்பாக உறுதிப்படுகிறது.`:'';
  const nvTxt=L!=='Ra'&&L!=='Ke'?N.para([['nav',
    `நவாம்சத்தில் ${Tm.planet(L)} ${C.RASI[pl.d9]} ராசியில் (${pl.d9dig.label}) இருப்பதால் தொழிலின் உள்ளார்ந்த திருப்தியும் நீண்ட கால நிலைப்பும் ${pl.d9dig.score>=0.7?'ஆதரவாக':pl.d9dig.score<0?'சற்றுப் பலவீனமாக':'சமநிலையாக'} அமைகின்றன.`,
    `D9 படத்தில் இவர் ${Tm.RASI_LOC[pl.d9]} (${pl.d9dig.label}) உள்ளதால் தொழில் வாழ்க்கையின் பிற்பகுதிப் பலன் ${pl.d9dig.score>=0.7?'வலுப்பெறுகிறது':pl.d9dig.score<0?'முயற்சியைச் சார்ந்துள்ளது':'மிதமாக உள்ளது'}.`]]):'';
  const sbTxt=pl.sb!=null?`ஷட்பல மதிப்பீட்டில் ${Tm.planet(L)} ${pl.sb}% பெற்றுள்ளார்; இது ${pl.sb>=60?'உயர்ந்த':pl.sb>=48?'நடுத்தரமான':'குறைந்த'} வலிமை.`:'';
  S('tenthLord',`தொழிலதிபதி ${Tm.planet(L)} — ${Tm.hNom(pl.house)}`,[N.commit(l10txt),dtxt,extra.join(' '),conjTxt,starTxt,dispTxt,vg,nvTxt,sbTxt]);

  /* 4 ----- karakas */
  const sat=P.Sa,sun=P.Su,amkK=M.chara.AmK,amk=P[amkK];
  const satTxt=[Bk.SATURN_HOUSE[sat.house],sat.dig.state==='own'||sat.dig.state==='exalted'?Bk.SATURN_OWN_BONUS:'',sat.retro?Bk.SATURN_RETRO:''].filter(Boolean).join(' ');
  const amkTxt=N.para([['amk',
    `ஜைமினி முறையில் பாகை அடிப்படையில் பார்த்தால் அமாத்யகாரகன் ${Tm.planet(amkK)}; இவர் ${Tm.hLoc(amk.house)} ${Tm.RASI_LOC[amk.sign]} (${amk.dig.label}) நிற்கிறார். ${Tm.planet(amkK)} தொழிலின் வழிகாட்டிக் கிரகமாக இருப்பதால் ${Bk.AMK[amkK]} சார்ந்த பணிகள் வாழ்க்கைப் போக்கில் மீண்டும் மீண்டும் வந்து சேரும்.`,
    `தொழிலைச் சுட்டும் ஜைமினி காரகனாக (அமாத்யகாரகன்) ${Tm.planet(amkK)} அமைகிறார்; அவரது நிலை ${Tm.hLoc(amk.house)} ${amk.dig.label}. ${Bk.AMK[amkK]} வகைப் பொறுப்புகள் உங்கள் தொழில் பயணத்தில் தொடர்ந்து தலைகாட்டும்.`]]);
  const amkLink=amkK===L?'':(amk.sign===pl.sign?`அமாத்யகாரகனும் 10-ஆம் அதிபதியும் ஒரே ராசியில் இணைவது தொழிலுக்கு இரட்டை ஆதரவு.`:C.relate(M,amkK,L)?`அமாத்யகாரகன் ${Tm.planet(amkK)}க்கும் தொழிலதிபதி ${Tm.planet(L)}க்கும் இடையே ${relWord(C.relate(M,amkK,L))} தொடர்பு இருப்பதால் இரு அளவுகோல்களும் ஒன்றையொன்று உறுதிப்படுத்துகின்றன.`:'');
  S('karaka','கர்மகாரகர்கள்: சனி, சூரியன், அமாத்யகாரகன்',[N.commit(satTxt),N.commit(Bk.SUN_HOUSE[sun.house]),amkTxt,amkLink]);

  /* 5 ----- D10 */
  S('d10','தசாம்சம் (D10) — தொழில் வாழ்க்கையின் நுண்ணிய படம்',d10Paragraphs(M,N));

  /* 6 ----- yogas */
  S('yogas','தொழிலைப் பாதிக்கும் யோகங்களும் சிறப்பு அமைப்புகளும்',yogaParagraphs(M,N));

  /* 7 ----- fields */
  const top=ranked.slice(0,4);
  const fieldPars=[];
  fieldPars.push(N.para([['fld1',
    `கிரக வாக்கெடுப்பு முறையில் (10-ஆம் அதிபதி, 10-ஆம் வீட்டில் உள்ளவர், பார்ப்பவர், அமாத்யகாரகன், சந்திர-சூரிய லக்னங்களிலிருந்து 10-ஆம் வீடு, D10 ஆகியவை) முன்னிலை பெறுபவர்கள் ${top.map(t=>Tm.planet(t.k)).join(', ')} என்ற வரிசையில் வருகிறார்கள்.`,
    `பத்து வகை ஆதாரங்களையும் புள்ளிகளாக எண்ணும்போது ${top.map(t=>Tm.planet(t.k)).join(', ')} முறையே முதல் நான்கு இடங்களைப் பெறுகிறார்கள்.`]]));
  const lead=top[0],second=top[1];
  fieldPars.push(N.commit(`முதன்மை இடம் பெறும் ${Tm.planet(lead.k)} (${lead.why.slice(0,3).join('; ')}) ${Bk.PLANET_FIELDS[lead.k]} ஆகிய துறைகளைச் சுட்டுகிறார்.`));
  fieldPars.push(N.commit(`இரண்டாவதாக ${Tm.planet(second.k)} (${second.why.slice(0,2).join('; ')}) ${Bk.PLANET_FIELDS[second.k]} ஆகிய தளங்களுக்கு ஆதரவு தருகிறார்.`));
  const pk=pairKey(lead.k,second.k);
  fieldPars.push(N.commit(`இந்த இருவரின் கலவையாகப் பார்க்கும்போது ${Bk.PAIR_FIELDS[pk]} போன்ற பணிகள் உங்கள் ஜாதகத்தின் மையப் பாதையாகத் தெரிகின்றன.`));
  if(top[2]){const pk2=pairKey(lead.k,top[2].k);fieldPars.push(N.commit(`${Tm.planet(top[2].k)} வழியாக (${top[2].why[0]}) ${Bk.PAIR_FIELDS[pk2]} என்ற இணை வாய்ப்பும், ${Tm.planet(top[3]?top[3].k:top[2].k)} வழியாகத் துணைத் திறன்களும் அமையும்.`))}
  const weakTop=top.filter(t=>t.k!=='Ra'&&t.k!=='Ke'&&(P[t.k].dig.score<0||P[t.k].comb||(P[t.k].sb!=null&&P[t.k].sb<46)));
  if(weakTop.length)fieldPars.push(N.commit(`${weakTop.map(t=>Tm.planet(t.k)).join(', ')} முன்னிலையில் இருந்தாலும் பலம் குறைவாக உள்ளதால் அவை சார்ந்த துறையில் சான்றிதழ், அனுபவம் போன்ற கூடுதல் தயாரிப்பு இருந்தால்தான் முழுப் பலன் கிடைக்கும்.`));
  S('fields','பொருந்தும் தொழில் துறைகள்',fieldPars,{ranked:ranked.slice(0,6).map(r=>({k:r.k,ta:Tm.planet(r.k),w:r.w,why:r.why}))});

  /* 8 ----- service vs business */
  const sbPar=[];
  const leanTxt={service:`இந்த ஆதாரங்கள் ஒன்றுசேர்ந்து நிறுவன/அமைப்புச் சார்ந்த பணியையே முதன்மைப் பாதையாகக் காட்டுகின்றன.`,business:`இந்த ஆதாரங்கள் சுயமாகத் தொழில் நடத்தும் அல்லது கூட்டாகத் தொடங்கும் பாதையை முன்னிலைப்படுத்துகின்றன.`,hybrid:`இரு பாதைகளுக்கும் ஆதாரம் சமமாக உள்ளதால் நிறுவனப் பணியுடன் இணைந்த தனிப்பட்ட முயற்சி அல்லது ஆலோசனைத் தொழில் உங்களுக்கு மிகப் பொருத்தமான கலவை.`}[sb.lean];
  sbPar.push(N.commit(`வேலையா, சுயதொழிலா என்ற கேள்விக்கு ஜாதகம் தரும் சான்றுகள்: `+sb.ind.map(i=>i.text).join('; ')+'.'));
  sbPar.push(N.commit(leanTxt));
  sbPar.push(N.commit(sb.lean==='service'?`சுயதொழில் முயற்சி இருந்தால் முதலில் வேலையுடன் சேர்த்துச் சிறிய அளவில் தொடங்கி, வருமானம் நிலைபெற்ற பிறகு முழு நேரமாக மாறுவது பாதுகாப்பானது.`:sb.lean==='business'?`பணியில் சேரும் போதும் அதைச் சுயதொழிலுக்கான அனுபவக் களமாகப் பயன்படுத்தி அடுத்த கட்டத்தில் தனி அமைப்பை உருவாக்கலாம்.`:`சம்பளப் பணியின் பாதுகாப்பையும், கூடுதல் வருமான முயற்சியின் சுதந்திரத்தையும் ஒரே நேரத்தில் வளர்ப்பது உங்களுக்கு நல்ல உத்தி.`));
  S('workmode','வேலையா? சுயதொழிலா?',sbPar,{lean:sb.lean});

  /* 9 ----- income, rank, reputation */
  const l2=M.H[2].lord,l11=M.H[11].lord,l9=M.H[9].lord;
  const incPar=[N.para([['inc1',
    `வருமான ஸ்தானமான 2-ஆம் வீட்டின் அதிபதி ${Tm.planet(l2)} ${Tm.hLoc(P[l2].house)} (${P[l2].dig.label}) நிற்கிறார்; லாப ஸ்தானாதிபதி ${Tm.planet(l11)} ${Tm.hLoc(P[l11].house)} (${P[l11].dig.label}) இருக்கிறார். ${incomeLine(M,l2,l11)}`,
    `பணவரவைப் பார்க்கும் 2-ஆம் அதிபதி ${Tm.planet(l2)} ${Tm.hLoc(P[l2].house)} இருப்பதும், லாபத்தைக் குறிக்கும் 11-ஆம் அதிபதி ${Tm.planet(l11)} ${Tm.hLoc(P[l11].house)} (${P[l11].dig.label}) அமர்வதும் இணைந்து ஒரு படத்தைத் தருகின்றன. ${incomeLine(M,l2,l11)}`]])];
  incPar.push(N.commit(P.Sa.house===11?`11-ஆம் வீட்டில் சனி இருப்பதால் உங்கள் வருமானம் திடீர் உயர்வைவிட ஆண்டுக்கு ஆண்டு நிலையாகப் பெருகும் வகையில் அமையும்; அந்தப் பெருக்கம் குறிப்பாக 35 வயதுக்குப் பிறகு தெளிவாகத் தெரியும்.`:`உங்கள் செல்வ வளர்ச்சியின் வேகம் தசா மாற்றங்களுடன் இணைந்து அமையும்.`));
  incPar.push(N.commit(`நற்பெயர் மற்றும் சமூக மதிப்பைப் பொறுத்தவரை 9-ஆம் அதிபதி ${Tm.planet(l9)} ${Tm.hLoc(P[l9].house)} (${P[l9].dig.label}) நிற்பதால் ${P[l9].house===3?'சொந்த முயற்சியும் தகவல் தொடர்பும்':P[l9].house===10?'தொழிலே பாக்கியமாக மாறும் தன்மையும்':P[l9].house===11?'நட்பு வட்டம் வழியான வாய்ப்பும்':'அந்த இடத்தின் தன்மையும்'} உங்கள் பெயரை நிர்ணயிக்கும்.`));
  S('income','வருமானம், பதவி, நற்பெயர்',incPar);

  /* 10 ----- obstacles */
  S('cautions','தடைகளும் கவனிக்க வேண்டியவையும்',cautionParagraphs(M,N));

  return {sections,strength:st,band,ranked,sb,sav10};
}

function strengthList(M){
  const C=K(),Tm=T(),out=[],P=M.P,L=M.H[10].lord;
  if(M.H[10].aspBy.includes('Ju'))out.push('10-ஆம் வீட்டின் மீது விழும் குருவின் பார்வை');
  if(P[M.chara.AmK].dig.score>=1.6)out.push(`ஆட்சி பலம் பெற்ற அமாத்யகாரகன் ${Tm.planet(M.chara.AmK)}`);
  if(M.yogas.some(y=>y.id==='raja'))out.push('கேந்திர–கோண அதிபதிகளின் ராஜ யோகத் தொடர்பு');
  if(M.yogas.some(y=>y.id==='dharmakarma'))out.push('9–10 அதிபதிகளின் தர்ம–கர்மாதிபதித் தொடர்பு');
  if(P.Sa.dig.score>=1.6&&[3,6,10,11].includes(P.Sa.house))out.push('உபஜய ஸ்தானத்தில் வலிமையான சனி');
  if(M.av.sav[M.H[10].sign]>=29)out.push('சராசரிக்கு மேலான அஷ்டகவர்க்கப் பரல்கள்');
  if(P[L].dig.score>=0.7)out.push(`ராசி ஆதரவு பெற்ற 10-ஆம் அதிபதி ${Tm.planet(L)}`);
  if(!out.length)out.push('தசா காலங்களுடன் இணைந்து வலுப்படும் அமைப்புகள்');
  return out.slice(0,4).join(', ');
}
function weaknessList(M){
  const Tm=T(),out=[],P=M.P,L=M.H[10].lord;
  if([6,8,12].includes(P[L].house))out.push(`10-ஆம் அதிபதி ${Tm.hLoc(P[L].house)} மறைந்திருப்பது`);
  if(P[L].comb)out.push('10-ஆம் அதிபதியின் அஸ்தங்கம்');
  if(M.H[10].occ.includes('Ra')||M.H[10].occ.includes('Ke'))out.push('10-ஆம் வீட்டில் நிழல் கிரகம் இருப்பதால் ஏற்படும் நிலையற்ற தன்மை');
  if(M.H[10].aspBy.includes('Ma'))out.push('செவ்வாயின் பார்வையால் வரும் திடீர்ப் போட்டி');
  if(P.Sa.retro)out.push('சனியின் வக்ரத்தால் ஏற்படும் தாமதம்');
  if(M.sens[2]&&M.sens[2].distDeg<0.5)out.push('தசாம்ச லக்னம் நுட்பமான எல்லையில் இருப்பது');
  if(!out.length)out.push('சிறு தாமதங்கள்');
  return out.slice(0,4).join(', ');
}
function evNote(s){return String(s)}
function relWord(r){return r.type==='conj'?'இணைவு':r.type==='exchange'?'பரிவர்த்தனை':r.type==='mutualAspect'?'பரஸ்பரப் பார்வை':'பார்வை'}
function incomeLine(M,l2,l11){
  const C=K(),r=l2===l11?null:C.relate(M,l2,l11);
  if(l2===l11)return `இரு ஸ்தானங்களுக்கும் ஒரே அதிபதி என்பதால் வருமானமும் லாபமும் இணைந்து நகரும்.`;
  if(r&&r.strength>=0.85)return `இவ்விருவரும் ${relWord(r)} மூலம் தொடர்பு கொள்வது தன யோக அமைப்பாகும்.`;
  return `இவ்விருவரிடையே நேரடித் தொடர்பு இல்லாததால் வருமானம் ஒரே வழியில் அல்லாமல் தனித்தனிக் காலகட்டங்களில் உயரும்.`;
}

/* ---------- D10 ---------- */
function d10Facts(M,lagSign){
  const C=K(),mod=C.mod;
  const h10=mod(lagSign+9,12),lord=C.SIGN_LORD[h10],occ=C.PKEYS.filter(k=>M.P[k].d10===h10);
  const lordSign=M.P[lord].d10,lordHouse=C.houseFrom(lagSign,lordSign),lordDig=C.dignityOf(lord,lordSign);
  const lagLord=C.SIGN_LORD[lagSign],ll=M.P[lagLord],llHouse=C.houseFrom(lagSign,ll.d10),llDig=C.dignityOf(lagLord,ll.d10);
  return {lagSign,h10,lord,occ,lordSign,lordHouse,lordDig,lagLord,llHouse,llDig};
}
function d10Paragraphs(M,N){
  const C=K(),Tm=T(),P=M.P,pars=[],f=d10Facts(M,M.d10Lagna),sens=sensOf(M,'தசாம்ச');
  const L=M.H[10].lord,pL=P[L];
  pars.push(N.para([['d10a',
    `தசாம்ச லக்னம் ${C.RASI[f.lagSign]}; அதன் அதிபதி ${Tm.planet(f.lagLord)} D10-இல் ${Tm.hLoc(f.llHouse)} (${f.llDig.label}) இருக்கிறார்; இது ${f.llDig.score>=1.5?'உங்கள் தொழில் அடையாளம் தெளிவாகவும் தன்னம்பிக்கையுடனும் உருவாகும் என்பதற்கான அடையாளம்':f.llDig.score<0?'தொழில் அடையாளம் தொடக்கத்தில் குழப்பத்துடன் உருவாகும் என்பதற்கான குறிப்பு':'தொழில் அடையாளம் அனுபவத்தின் வழியாகப் படிப்படியாக உருவாகும் என்பதற்கான குறிப்பு'}.`,
    `D10 படத்தில் உதயமாகும் ராசி ${C.RASI[f.lagSign]}; லக்னாதிபதி ${Tm.planet(f.lagLord)} ${Tm.hLoc(f.llHouse)} ${f.llDig.label} நிலையில் உள்ளார் — ${f.llDig.score>=1.5?'தொழிலில் உங்கள் சுய அடையாளம் உறுதியாக அமையும்':f.llDig.score<0?'தொழில் அடையாளம் தாமதமாகத் தெளிவு பெறும்':'தொழில் அடையாளம் நிதானமாக உருவாகும்'}.`]]));
  pars.push(N.para([['d10b',
    `D10-இன் 10-ஆம் வீடு ${C.RASI[f.h10]}; ${f.occ.length?Tm.planetsTa(f.occ)+' அங்கு அமர்ந்திருக்கிறார்'+(f.occ.length>1?'கள்':'')+'; ':'அங்கு கிரகங்கள் இல்லை; '}அதன் அதிபதி ${Tm.planet(f.lord)} ${Tm.hLoc(f.lordHouse)} ${f.lordDig.label} நிலையில் இருப்பதால் ${f.lordDig.score>=0.7?'செயலில் தொழில் உச்சத்துக்குச் செல்லும் வாய்ப்பு வலுவாக உள்ளது':f.lordDig.score<0?'செயல் வடிவில் கூடுதல் உழைப்பும் பொறுமையும் தேவைப்படும்':'செயல் வடிவில் மிதமான முன்னேற்றம் தெரிகிறது'}.`,
    `தொழிலின் செயல்வடிவத்தைக் காட்டும் D10 10-ஆம் வீடு ${C.RASI[f.h10]}; ${f.occ.length?Tm.planetsTa(f.occ)+' இங்கே இடம்பெறுவதால் அவற்றின் இயல்பு பணியில் பிரதிபலிக்கும்; ':'இது காலியாக உள்ளது; '}இதன் அதிபதி ${Tm.planet(f.lord)} D10-இல் ${Tm.hLoc(f.lordHouse)} (${f.lordDig.label}) நிற்பது ${f.lordDig.score>=0.7?'நல்ல அறிகுறி':f.lordDig.score<0?'முயற்சி கோரும் அறிகுறி':'சமநிலையான அறிகுறி'}.`]]));
  if(L!=='Ra'&&L!=='Ke'){const dd=pL.d10dig;pars.push(N.para([['d10c',
    `ஜாதகத்தின் தொழிலதிபதி ${Tm.planet(L)} தசாம்சத்தில் ${Tm.RASI_LOC[pL.d10]} (${dd.label}) அமர்வதால் ${dd.score>=1.5?'D1-இல் உள்ள குறைகளை D10 ஈடுசெய்கிறது':dd.score<0?'D1 வாக்குறுதிக்கு D10 முழு ஆதரவு தரவில்லை; எனவே திறன் வளர்ப்பே முக்கியம்':'D1 வாக்குறுதியை D10 நடுநிலையாக உறுதிப்படுத்துகிறது'}.`,
    `D1-இல் தொழில் அதிபதியாக இருக்கும் ${Tm.planet(L)} D10-இல் ${C.RASI[pL.d10]} ராசிக்குச் சென்று ${dd.label} பெறுவதால் ${dd.score>=1.5?'அடிப்படை வாக்குறுதி செயலிலும் வலுப்படுகிறது':dd.score<0?'ஜாதகத்தின் தொழில் வாக்குறுதி செயலில் தாமதத்துடன் வெளிப்படும்':'வாக்குறுதி மிதமான அளவில் செயலாகிறது'}.`]]))}
  const dignified=C.SEVEN.filter(k=>['own','exalted','moolatrikona'].includes(P[k].d10dig.state));
  const weak=C.SEVEN.filter(k=>P[k].d10dig.state==='debilitated');
  if(dignified.length||weak.length)pars.push(N.commit(`D10 ராசிகளில் ${dignified.length?Tm.planetsTa(dignified)+' ஆட்சி/உச்ச நிலையில் வலுப்பெற்றுள்ளதால் அந்தக் கிரகங்களின் தொழில் அம்சங்கள் திறம்படச் செயல்படும்':''}${dignified.length&&weak.length?'; ':''}${weak.length?Tm.planetsTa(weak)+' நீசமாக உள்ளதால் அந்தக் கிரகங்களின் துறைகளில் கூடுதல் தயாரிப்பு தேவை':''}.`));
  if(sens&&sens.distDeg<0.6){
    const lonL=M.lagLon,alt=(sens.side==='before')?C.mod(M.d10Lagna-1,12):C.mod(M.d10Lagna+1,12),fa=d10Facts(M,alt);
    pars.push(N.commit(`கவனிக்க வேண்டிய நுட்பம்: உங்கள் லக்னம் ${M.lagDeg.toFixed(2)}° என்ற நிலையில், D10 எல்லைக் கோட்டிலிருந்து வெறும் ${sens.distDeg.toFixed(2)}° (சுமார் ${sens.minutes<1?'ஒரு நிமிடத்துக்கும் குறைவான':Math.round(sens.minutes)+' நிமிட'} நேர வித்தியாசம்) தொலைவிலேயே உள்ளது. பிறந்த நேரம் அவ்வளவு தவறினாலும் தசாம்ச லக்னம் ${C.RASI[alt]} ஆக மாறும்; அப்போது D10-இன் 10-ஆம் அதிபதி ${Tm.planet(fa.lord)} ${Tm.hLoc(fa.lordHouse)} (${fa.lordDig.label}) என்று படம் மாறும்.`));
    pars.push(N.commit(`ஆகவே இந்த D10 விளக்கத்தை முழுமையான முடிவாக அல்லாமல், பிறந்த நேரம் நூறு சதவீதம் சரி என்று உறுதிசெய்தால் மட்டும் நம்பத்தக்க துணைச் சான்றாகக் கொள்வது நல்லது; முக்கிய முடிவுகள் D1, அஷ்டகவர்க்கம், தசா வரிசை ஆகியவற்றின் அடிப்படையிலேயே அமைந்துள்ளன.`));
  }
  return pars;
}

/* ---------- yogas ---------- */
function yogaParagraphs(M,N){
  const C=K(),Tm=T(),Bk=B(),P=M.P,out=[],seen=new Set(),pn=Tm.planet,nm=id=>Bk.YOGA_NAME[id]||id;
  const lordsOwn=k=>P[k].owns.join(', ');
  for(const y of M.yogas){
    if(seen.has(y.id+y.planets.join()))continue;seen.add(y.id+y.planets.join());
    let t='';
    switch(y.id){
      case 'gajakesari':t=`${nm(y.id)}: ${P.Ju.sign===P.Mo.sign?`குருவும் சந்திரனும் ${Tm.RASI_LOC[P.Ju.sign]} ஒன்றாக இணைந்துள்ளனர்`:`சந்திரனிலிருந்து குரு ${y.from}-ஆம் இடத்தில் உள்ளார்`}. இது நற்பெயர், புத்திக்கூர்மை, பெரியோர் ஆதரவு ஆகியவற்றைத் தரும்; ${y.muted?`ஆனால் இந்த அமைப்பு லக்னத்திலிருந்து ${y.houseJu}-ஆம் வீட்டில் உள்ளதால் பலன் உடனடிப் புகழாக அல்லாமல் போட்டி, சேவை, சிக்கல் தீர்க்கும் திறன் வழியாகவே வெளிப்படும்`:'தொழில் வாழ்க்கையில் இதன் ஆதரவு தெளிவாகத் தெரியும்'}.`;break;
      case 'budhaditya':t=`${nm(y.id)}: சூரியனும் புதனும் ${Tm.RASI_LOC[P.Su.sign]} ${y.gap.toFixed(1)}° இடைவெளியில் இணைந்துள்ளனர். ${y.combust?`புதன் சூரியனுக்கு மிக அருகில் அஸ்தங்கமாகவும்${P.Me.retro?' வக்ரமாகவும்':''} இருப்பதால் இந்த யோகம் வெளிப்படையான புகழைவிட உள்ளார்ந்த கூர்மையான சிந்தனையாக இயங்கும்`:'அறிவும் அதிகாரமும் இணைந்து தொழிலில் நன்மை தரும்'}.`;break;
      case 'dharmakarma':t=`${nm(y.id)}: 9-ஆம் அதிபதி ${pn(y.planets[0])}, 10-ஆம் அதிபதி ${pn(y.planets[1])} ஆகியோருக்கிடையே ${relWord(y.rel)} அமைகிறது${y.rel.type==='aspects'?` (${pn(y.rel.from)} பார்க்கிறார்; ஒரு வழிப் பார்வை என்பதால் பலன் மிதமானது)`:''}. பாக்கியமும் தொழிலும் இணையும் இந்த அமைப்பு நேர்மையான உழைப்புக்கு அங்கீகாரம் தரும்.`;break;
      case 'dharmakarmaSame':t=`${nm(y.id)}: 9-ஆம் மற்றும் 10-ஆம் வீடுகளுக்கு ஒரே அதிபதி ${pn(y.planets[0])} என்பதால் பாக்கியமும் கர்மமும் ஒரே கிரகத்தின் கையில் உள்ளன.`;break;
      case 'raja':t=`${nm(y.id)}: ${y.houses[0]}-ஆம் அதிபதி ${pn(y.planets[0])}, ${y.houses[1]}-ஆம் அதிபதி ${pn(y.planets[1])} ஆகியோர் ${relWord(y.rel)} பெறுவதால் கேந்திர–கோண ராஜ யோகத் தொடர்பு உருவாகிறது. ${P[y.planets[0]].house===6||P[y.planets[1]].house===6?'இது 6-ஆம் வீட்டில் நடப்பதால் பதவி உயர்வு போட்டியையும் சவால்களையும் கடந்த பிறகே உறுதியாகும்.':'தொழில் உயர்வுக்கு இது நல்ல ஆதரவு.'}`;break;
      case 'rajaSame':t=`${nm(y.id)}: ${y.houses[0]}-ஆம் மற்றும் ${y.houses[1]}-ஆம் வீடுகளுக்கு ${pn(y.planets[0])} அதிபதியாக இருந்து ${Tm.hLoc(y.house)} அமர்வது கேந்திர–கோண இணைப்பாகச் செயல்படுகிறது.`;break;
      case 'parivartana':t=`${nm(y.id)}: ${pn(y.planets[0])} (${lordsOwn(y.planets[0])}-ஆம் வீட்டின் அதிபதி) ${pn(y.planets[1],'g')} வீட்டிலும், ${pn(y.planets[1])} (${lordsOwn(y.planets[1])}-ஆம் வீட்டின் அதிபதி) ${pn(y.planets[0],'g')} வீட்டிலும் மாறி அமர்ந்துள்ளனர். இரு ஸ்தானங்களின் பலன்கள் ஒன்றோடொன்று பரிமாறப்படுவதால் ${y.houses.some(h=>[6,8,12].includes(h))?'ஒருபுறம் சவால்களும் மறுபுறம் அவற்றை ஈடுசெய்யும் ஆதரவும் சேர்ந்தே வரும்':'இருவரின் காரகத்துவங்களும் தொழிலில் ஒன்றாகச் செயல்படும்'}.`;break;
      case 'vipareeta':t=`${nm(y.id)}: ${y.lordOf}-ஆம் அதிபதி ${pn(y.planets[0])} மறைவு ஸ்தானமான ${y.house}-ஆம் வீட்டில் இருப்பதால் இழப்பு போல் தொடங்கும் நிகழ்வுகள் இறுதியில் லாபமாக மாறும் தன்மை உண்டு.`;break;
      case 'neecha':t=`${nm(y.id)}: ${pn(y.planets[0])} நீசமாக இருந்தாலும் ${y.cancelled?'நீசபங்க நிலை உருவாகி அந்தக் குறை நீங்குகிறது':'நீசபங்கம் முழுமையாக அமையவில்லை; எனவே அவர் தொடர்பான துறைகளில் கூடுதல் உழைப்பு தேவை'}.`;break;
      case 'chandramangala':t=`${nm(y.id)}: சந்திரனும் செவ்வாயும் இணைந்தோ பரஸ்பரம் பார்த்தோ இருப்பதால் வணிகத் துணிவும் பணம் ஈட்டும் வேகமும் அதிகரிக்கும்.`;break;
      case 'gurumangala':t=`${nm(y.id)}: குருவும் செவ்வாயும் தொடர்பு கொள்வதால் அறிவும் செயல் திறனும் இணைந்து நிர்வாகத் திறனை உயர்த்தும்.`;break;
      case 'ruchaka':case 'bhadra':case 'hamsa':case 'malavya':case 'shasha':t=`${nm(y.id)}: ${pn(y.planets[0])} கேந்திரத்தில் ஆட்சி அல்லது உச்சம் பெற்று பஞ்ச மகாபுருஷ யோகத்தைத் தருகிறார்; இது தொழிலில் தனித்துவமான அடையாளத்தைத் தரும்.`;break;
      case 'amala':t=`${nm(y.id)}: ${y.from}யிலிருந்து 10-ஆம் வீட்டில் இயற்கைச் சுப கிரகம் ${Tm.planetsTa(y.planets)} இருப்பதால் தொழிலில் நிலையான நற்பெயர் அமையும்.`;break;
      case 'lakshmi':t=`${nm(y.id)}: பாக்கியாதிபதி வலுவாக இருப்பதுடன் லக்னாதிபதியும் துணை நிற்பதால் செல்வச் செழிப்பும் மதிப்பும் தொழிலில் இணைந்து வரும்.`;break;
      case 'dhana':t=`${nm(y.id)}: ${y.houses[0]}-ஆம் அதிபதி ${pn(y.planets[0])}யும் ${y.houses[1]}-ஆம் அதிபதி ${pn(y.planets[1])}யும் ${relWord(y.rel)} பெறுவதால் செல்வம் சேரும் பாதை திறந்திருக்கிறது.`;break;
      case 'dhanaSame':t=`${nm(y.id)}: ${y.houses[0]}-ஆம் மற்றும் ${y.houses[1]}-ஆம் வீடுகளுக்கு ${pn(y.planets[0])} ஒரே அதிபதியாக ${Tm.hLoc(y.house)} இருப்பதால் செல்வத்தையும் பாக்கியத்தையும் ஒரே சக்தி இயக்குகிறது; தொழில் வருமானம் அந்தக் கிரகத்தின் தசா-புக்தி காலங்களில் தெளிவாக உயரும்.`;break;
      case 'kemadruma':t=`${nm(y.id)}: சந்திரனுக்கு இருபுறமும் கிரகங்கள் இல்லாததால் மன உறுதி சோதிக்கப்படலாம்; நம்பகமான துணை அமைப்பு தேவை.`;break;
      case 'anapha':t=`${nm(y.id)}: சந்திரனுக்கு 12-ஆம் இடத்தில் ${Tm.planetsTa(y.planets)} இருப்பதால் தன் முயற்சியாலும் நல்ல குணத்தாலும் மதிப்பு உயரும்; தொழிலில் பெயர் தனிப்பட்ட நடத்தையால் அமையும்.`;break;
      case 'sunapha':t=`${nm(y.id)}: சந்திரனுக்கு 2-ஆம் இடத்தில் ${Tm.planetsTa(y.planets)} இருப்பதால் சுய சம்பாத்தியம் வலுப்படும்.`;break;
      case 'durudhara':t=`${nm(y.id)}: சந்திரனுக்கு இருபுறமும் கிரகங்கள் இருப்பதால் தொழிலில் உதவி, வசதி ஆகியவை இருபுறமும் கிடைக்கும்.`;break;
      case 'kalasarpa':t=`${nm(y.id)}: எல்லாக் கிரகங்களும் ராகு–கேது அச்சுக்குள் அடங்குவதால் தொழிலில் அதிகத் தடை-தாமதம் வந்து பிறகு திடீர் திருப்பம் ஏற்படும் போக்கு காணப்படும்.`;break;
      case 'punarphoo':t=`${nm(y.id)}: சனியும் சந்திரனும் தொடர்பு கொள்வதால் மனச்சுமையுடன் பொறுப்பு ஏற்கும் போக்கும், தாமதமாக வரும் வெற்றியும் தெரிகிறது.`;break;
    }
    if(t)out.push(N.commit(t));
  }
  for(const g of M.gandanta){if(g.who==='லக்னம்')continue;const k=g.who,p=P[k];
    out.push(N.commit(`${Tm.planet(k)} கண்டாந்த எல்லையில் (${Tm.RASI_GEN[p.sign]} ${g.part==='end'?'இறுதி':'தொடக்க'} 3°20′ பகுதி) உள்ளதால் அவர் தொடர்பான விஷயங்களில் ஆரம்பத் தடுமாற்றம் இருந்து பின்னர் தெளிவு பிறக்கும்${p.owns.includes(8)?'; குறிப்பாக இவர் 8-ஆம் அதிபதி என்பதால் மறைமுக நிதி விவகாரங்களில் கவனம் தேவை':''}.`))}
  return out;
}

/* ---------- cautions ---------- */
function cautionParagraphs(M,N){
  const C=K(),Tm=T(),P=M.P,L=M.H[10].lord,pl=P[L],out=[];
  if([6,8,12].includes(pl.house))out.push(N.para([['c1',
    `தொழில் அதிபதி ${Tm.hLoc(pl.house)} மறைந்திருப்பதால் தொழில் ரீதியான பாராட்டு சில நேரம் தாமதமாகவோ பிறர் வழியாகவோ வரும்; உங்கள் உழைப்பை ஆவணப்படுத்தி வெளிப்படுத்தும் பழக்கம் இந்தக் குறையை நீக்கும்.`,
    `10-ஆம் அதிபதி ${pl.house}-ஆம் வீடு என்ற மறைவு இடத்தில் இருப்பது உங்கள் சாதனை பிறர் கண்ணில் படுவதைத் தாமதப்படுத்தலாம்; செய்த பணியைத் தெளிவாகப் பதிவு செய்து காட்டுவது பயன் தரும்.`]]));
  if(M.H[10].occ.includes('Ra'))out.push(N.commit(`ராகு 10-ஆம் வீட்டில் இருப்பதால் வேலை மாற்றம், துறை மாற்றம் ஆகியவற்றில் வேகமான முடிவுகளைத் தவிர்த்து எழுத்துப்பூர்வ ஒப்பந்தம், வெளிப்படையான பணிச்சூழல் ஆகியவற்றை உறுதி செய்த பிறகே மாறுவது பாதுகாப்பு.`));
  if(M.H[10].occ.includes('Ke'))out.push(N.commit(`கேது 10-ஆம் வீட்டில் இருப்பதால் தொழிலில் அடிக்கடி சலிப்பு தோன்றும்; நீண்ட காலக் குறிக்கோளை எழுத்தில் வைத்துக்கொள்வது தொடர்ச்சியைத் தரும்.`));
  if(pl.conj.includes('Mo')||pl.conj.includes('Ve'))out.push(N.commit(`தொழில் அதிபதியுடன் ${pl.conj.includes('Mo')?'சந்திரன்':'சுக்கிரன்'} இணைந்திருப்பதால் உணர்வுகள் முடிவுகளில் கலக்கும்; பெரிய தொழில் முடிவுகளை உடனுக்குடன் எடுக்காமல் ஒரு நாள் இடைவெளிவிட்டு எடுங்கள்.`));
  if(P.Sa.retro)out.push(N.commit(`சனி வக்ரமாக இருப்பதால் புதிய பதவி, ஒப்பந்தம் போன்றவை முதல் முயற்சியில் அல்லாமல் இரண்டாவது அல்லது மூன்றாவது முறையில் உறுதியாகும் வாய்ப்பு அதிகம்; இடையில் சோர்வடையாமல் தொடர்வது முக்கியம்.`));
  if(P.Me.comb)out.push(N.commit(`புதன் அஸ்தங்கமாக இருப்பதால் எழுத்துப்பூர்வ ஆவணங்கள், கணக்கு விவரங்கள், ஒப்பந்த வார்த்தைகள் ஆகியவற்றை இருமுறை சரிபார்க்கும் பழக்கம் தொழில் இழப்பைத் தடுக்கும்.`));
  if(M.H[10].aspBy.includes('Ma'))out.push(N.commit(`செவ்வாயின் பார்வை 10-ஆம் வீட்டில் விழுவதால் மேலதிகாரி அல்லது போட்டியாளருடன் வாக்குவாதம் எழும் தருணங்களில் உடனடிப் பதிலைவிட எழுத்துப்பூர்வப் பதிலே நன்மை தரும்.`));
  const ketuNow=C.periodAt(M,M.refMs);
  if(!out.length)out.push(N.commit(`பெரிய தடைகளைக் குறிக்கும் அமைப்புகள் இந்த ஜாதகத்தில் தெளிவாக இல்லை; சிறிய தாமதங்கள் தசா மாற்றங்களுடன் சரியாகிவிடும்.`));
  return out;
}

NS.career=Object.assign(NS.career||{},{SPEC,careerStrength,bandOf,rankFields,serviceBusiness,natalSections,d10Facts,relWord,pairKey});
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
