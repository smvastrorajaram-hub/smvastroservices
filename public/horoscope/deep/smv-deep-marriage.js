/* SMV ASTRO - Deep prediction engine : MARRIAGE MATCHING (calculation + evidence).
   Pair analysis of a bride chart and a groom chart. Tables are the same as the live Porutham tables
   (verified against the standard Tamil references); Dina uses the standard "remainder 2,4,6,8,0" rule. */
(function(root){'use strict';
const NS=root.SMVDeepMarriageV300=root.SMVDeepMarriageV300||{};
const K=()=>NS.core,T=()=>NS.common;

const GANA=['D','M','R','M','D','M','D','D','R','R','M','M','D','R','D','R','D','R','R','M','M','D','R','R','M','M','D'];
const GANA_TA={D:'தேவ',M:'மனுஷ்ய',R:'ராட்சச'};
const NADI=['Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya','Antya','Madhya','Adi','Adi','Madhya','Antya'];
const NADI_TA={Adi:'ஆதி',Madhya:'மத்திய',Antya:'அந்த்ய'};
const RAJJU=['P','O','N','K','S','K','N','O','P','P','O','N','K','S','K','N','O','P','P','O','N','K','S','K','N','O','P'];
const RAJJU_DIR=['A','A','A','A','S','V','V','V','V','A','A','A','A','S','V','V','V','V','A','A','A','A','S','V','V','V','V'];
const RAJJU_TA={P:'பாத',O:'ஊரு',N:'நாபி',K:'கண்ட',S:'சிரசு'};
const YONI=['Horse','Elephant','Sheep','Serpent','Serpent','Dog','Cat','Sheep','Cat','Rat','Rat','Cow','Buffalo','Tiger','Buffalo','Tiger','Deer','Deer','Dog','Monkey','Mongoose','Monkey','Lion','Horse','Lion','Cow','Elephant'];
const YONI_TA={Horse:'குதிரை',Elephant:'யானை',Sheep:'ஆடு',Serpent:'பாம்பு',Dog:'நாய்',Cat:'பூனை',Rat:'எலி',Cow:'பசு',Buffalo:'எருமை',Tiger:'புலி',Deer:'மான்',Monkey:'குரங்கு',Mongoose:'கீரி',Lion:'சிங்கம்'};
const YONI_ENEMY=new Set(['Horse|Buffalo','Elephant|Lion','Sheep|Monkey','Sheep|Dog','Serpent|Mongoose','Cat|Rat','Cow|Tiger','Deer|Dog'].map(x=>x.split('|').sort().join('|')));
const VEDHA=new Set(['0-17','1-16','2-15','3-14','4-13','4-22','13-22','5-21','6-20','7-19','8-18','9-26','10-25','11-24','12-23']);
const VASYA=[[4,7],[3,6],[5],[7,8],[6],[2,11],[9],[3,5],[11],[10,0],[0],[9]];
const DINA_OK=[2,4,6,8,0];
const KUJA_H=new Set([1,2,4,7,8,12]);

const mod=(n,m)=>((n%m)+m)%m;
const friendly=(a,b)=>a===b||K().FRIEND[a].includes(b);

/* ---------- Tamil 10 Porutham ---------- */
function porutham(Mb,Mg){
  const C=K(),bi=Mb.P.Mo.nakIdx,gi=Mg.P.Mo.nakIdx,d=((gi-bi+27)%27)+1;
  const br=Mb.P.Mo.sign,gr=Mg.P.Mo.sign,rd=((gr-br+12)%12)+1,key=[Math.min(bi,gi),Math.max(bi,gi)].join('-');
  const ykey=[YONI[bi],YONI[gi]].sort().join('|');
  const sameRajju=RAJJU[bi]===RAJJU[gi],rajjuOpp=sameRajju&&RAJJU_DIR[bi]!==RAJJU_DIR[gi]&&RAJJU_DIR[bi]!=='S'&&RAJJU_DIR[gi]!=='S';
  const lb=C.SIGN_LORD[br],lg=C.SIGN_LORD[gr];
  const rows=[
   {id:'dina',ok:DINA_OK.includes(d%9),x:String(d),d},
   {id:'gana',ok:GANA[bi]===GANA[gi]||(GANA[bi]==='D'&&GANA[gi]==='M')||(GANA[gi]==='D'&&GANA[bi]==='M'),x:`${GANA_TA[GANA[bi]]} / ${GANA_TA[GANA[gi]]}`},
   {id:'mahendra',ok:[4,7,10,13,16,19,22,25].includes(d),x:String(d),d},
   {id:'sthree',ok:d>=13,x:String(d),d},
   {id:'yoni',ok:!YONI_ENEMY.has(ykey),x:`${YONI_TA[YONI[bi]]} / ${YONI_TA[YONI[gi]]}`},
   {id:'rasi',ok:![2,6,8,12].includes(rd),x:`${rd}/12`,rd},
   {id:'rasiLord',ok:friendly(lb,lg)||friendly(lg,lb),x:`${C.PTA[lb]} / ${C.PTA[lg]}`},
   {id:'vasya',ok:VASYA[br].includes(gr)||VASYA[gr].includes(br),x:`${C.RASI[br]} / ${C.RASI[gr]}`},
   {id:'rajju',ok:!sameRajju||rajjuOpp,x:`${RAJJU_TA[RAJJU[bi]]} / ${RAJJU_TA[RAJJU[gi]]}`,sameRajju,rajjuOpp},
   {id:'vedha',ok:!VEDHA.has(key),x:''}
  ];
  const nadiOk=NADI[bi]!==NADI[gi];
  rows.push({id:'nadi',ok:nadiOk,x:`${NADI_TA[NADI[bi]]} / ${NADI_TA[NADI[gi]]}`,extra:true});
  const ten=rows.filter(r=>!r.extra);
  const critical=[];
  if(sameRajju&&!rajjuOpp)critical.push('rajju');
  if(VEDHA.has(key))critical.push('vedha');
  if([6,8].includes(rd))critical.push('rasi68');
  if(!nadiOk)critical.push('nadi');
  return {rows,score:ten.filter(r=>r.ok).length,critical,d,rd,bi,gi,br,gr,nadiOk};
}

/* ---------- Kuja dosha (same house set / weights / exceptions as the live matching engine) ---------- */
function kujaOf(M){
  const C=K(),P=M.P,ms=P.Ma.sign,refs=[['லக்னம்',M.lagSign,1],['சந்திரன்',P.Mo.sign,0.5],['சுக்கிரன்',P.Ve.sign,0.25]];
  const hits=refs.map(r=>({ref:r[0],h:C.houseFrom(r[1],ms),w:r[2]})).filter(x=>KUJA_H.has(x.h));
  if(!hits.length)return {level:0,hits:[],full:[],partial:[],agg:[],protect:[],weighted:0};
  const full=[],partial=[],agg=[],protect=[];
  if(C.OWN.Ma.includes(ms)||C.EXALT.Ma===ms)full.push('செவ்வாய் சொந்த அல்லது உச்ச ராசியில் உள்ளார்');
  for(const x of hits){const h=x.h;
    if(h===2&&[2,5].includes(ms))full.push('2-ஆம் பாவ செவ்வாய் மிதுனம்/கன்னியில் உள்ளார்');
    if(h===4&&[0,7].includes(ms))full.push('4-ஆம் பாவ செவ்வாய் மேஷம்/விருச்சிகத்தில் உள்ளார்');
    if(h===7&&[3,9].includes(ms))partial.push('7-ஆம் பாவ செவ்வாய் கடகம்/மகரத்தில் உள்ளார்');
    if(h===8&&[8,11].includes(ms))partial.push('8-ஆம் பாவ செவ்வாய் தனுசு/மீனத்தில் உள்ளார்');
    if(h===12&&[1,6].includes(ms))partial.push('12-ஆம் பாவ செவ்வாய் ரிஷபம்/துலாமில் உள்ளார்')}
  const jOff=mod(ms-P.Ju.sign,12);
  if(P.Ju.sign===ms)partial.push('குரு செவ்வாயுடன் இணைந்துள்ளார்');
  else if([4,6,8].includes(jOff))partial.push('குருவின் பார்வை செவ்வாயின் மீது விழுகிறது');
  const close=k=>P[k].sign===ms&&Math.abs(P[k].deg-P.Ma.deg)<=8;
  if(close('Sa'))agg.push('சனி செவ்வாயுடன் நெருக்கமாக இணைந்துள்ளார்');
  else if([2,6,9].includes(mod(ms-P.Sa.sign,12)))agg.push('சனியின் பார்வை செவ்வாயின் மீது விழுகிறது');
  if(close('Ra'))agg.push('ராகு செவ்வாயுடன் நெருக்கமாக இணைந்துள்ளார்');
  if(close('Ke'))agg.push('கேது செவ்வாயுடன் நெருக்கமாக இணைந்துள்ளார்');
  const weighted=hits.reduce((a,x)=>a+x.w,0),lagnaHit=hits.some(x=>x.ref==='லக்னம்');
  let level=lagnaHit?(weighted>=1.5?3:2):(weighted>=0.75?2:weighted>0?1:0);
  const fullCancelled=full.length>0&&!agg.length;
  if(agg.length&&level>0)level=Math.max(level,2);
  return {level,hits,full,partial,agg,protect,weighted,fullCancelled,mitigated:fullCancelled||partial.length>0,marsSign:ms};
}
function kujaSamyam(kb,kg){const diff=Math.abs(kb.level-kg.level);return {balanced:(kb.level===0&&kg.level===0)||(kb.level>0&&kg.level>0&&diff<=1),severe:diff>=2&&(kb.level>=2||kg.level>=2),diff}}

/* ---------- papa points (malefics in 1,2,4,7,8,12 from lagna/Moon/Venus) ---------- */
function papaPoints(M){
  const C=K(),P=M.P,refs=[M.lagSign,P.Mo.sign,P.Ve.sign],w={Su:0.5,Ma:1,Sa:1,Ra:1,Ke:1},hs=new Set([1,2,4,7,8,12]);
  let pts=0;const det=[];
  for(const k of Object.keys(w)){let n=0;for(const r of refs)if(hs.has(C.houseFrom(r,P[k].sign)))n++;if(n){pts+=w[k]*n/3;det.push(k)}}
  return {pts:Math.round(pts*10)/10,planets:det};
}

/* ---------- Upapada (UL) : arudha of the 12th house ---------- */
function arudha(M,h){
  const C=K(),H=M.H[h],lord=H.lord,ls=M.P[lord].sign,n=mod(ls-H.sign,12)+1;let a=mod(ls+n-1,12);
  if(a===H.sign||a===mod(H.sign+6,12))a=mod(a+9,12);return a;
}

/* ---------- per-person marriage model ---------- */
function specFor(role){return {h:[7],h2:[2,4,8,12],k:role==='bride'?['Ju','Ve']:['Ve','Ju']}}
function doubleTransit(M,dInt){
  const C=K(),t=M.H[7].sign,J=C.transitSign('Ju',dInt),S=C.transitSign('Sa',dInt);if(J==null||S==null)return 0;
  const jin=[0,4,6,8].includes(mod(t-J,12)),sin=[0,2,6,9].includes(mod(t-S,12));
  return jin&&sin?1:jin?0.5:sin?0.2:0;
}
function personModel(M,role){
  const C=K(),P=M.P,spec=specFor(role),H7=M.H[7],l7=H7.lord,pl=P[l7];
  const dkK=M.chara.DK,ulSign=arudha(M,12),ulLord=C.SIGN_LORD[ulSign];
  const d9L=M.d9H[7],d9Lord=d9L.lord;
  const love=[],arr=[];
  const rel=(a,b)=>a===b?{type:'same'}:C.relate(M,a,b);
  const r57=rel(M.H[5].lord,l7);if(r57)love.push('5-ஆம் அதிபதிக்கும் 7-ஆம் அதிபதிக்கும் தொடர்பு உள்ளது');
  if([5,11].includes(pl.house))love.push('7-ஆம் அதிபதி '+pl.house+'-ஆம் வீட்டில் இருக்கிறார்');
  const vm=C.relate(M,'Ve','Ma');if(vm&&vm.strength>=0.85)love.push('சுக்கிரனும் செவ்வாயும் இணைவு அல்லது பரஸ்பரப் பார்வை பெற்றுள்ளனர்');
  if(['Ra'].some(x=>[5,7].includes(P[x].house)))love.push('ராகு 5 அல்லது 7-ஆம் வீட்டில் உள்ளார்');
  const vr=C.relate(M,'Ve','Ra');if(vr&&vr.strength>=0.85)love.push('சுக்கிரனும் ராகுவும் தொடர்பு கொண்டுள்ளனர்');
  if(H7.aspBy.includes('Ju')||H7.occ.includes('Ju'))arr.push('குருவின் தொடர்பு 7-ஆம் வீட்டுக்கு உள்ளது');
  if([2,4,9].includes(pl.house))arr.push('7-ஆம் அதிபதி '+pl.house+'-ஆம் வீட்டில் இருப்பதால் குடும்ப ஏற்பாட்டுச் சாயல் உள்ளது');
  if(H7.aspBy.includes('Sa')||H7.occ.includes('Sa'))arr.push('சனியின் தொடர்பு பெரியோர் ஏற்பாட்டையும் தாமதத்தையும் குறிக்கிறது');
  const lean=love.length-arr.length>=2?'love':arr.length-love.length>=1?'arranged':'mixed';
  // marriage age tendency
  let delay=0;if(H7.occ.some(o=>['Sa','Su','Ra','Ke'].includes(o)))delay++;if(H7.aspBy.includes('Sa'))delay++;if([6,8,12].includes(pl.house))delay++;if(pl.dig.state==='debilitated')delay++;if(P.Ve.comb)delay++;
  let early=0;if(H7.occ.some(o=>['Mo','Ve','Ju','Me'].includes(o)))early++;if([1,5,11,7].includes(pl.house))early++;if(H7.aspBy.includes('Ju'))early++;if(pl.dig.score>=0.7)early++;
  const age=delay-early>=2?'late':early-delay>=2?'early':'mid';
  // strength
  const sc=NS.domains?NS.domains.domainScore(M,{h:[7,2],k:spec.k}):0;
  const afflict=[];
  if(H7.occ.includes('Ma'))afflict.push('7-ஆம் வீட்டில் செவ்வாய்');
  if(H7.occ.includes('Sa'))afflict.push('7-ஆம் வீட்டில் சனி');
  if(H7.occ.includes('Ra')||H7.occ.includes('Ke'))afflict.push('7-ஆம் வீட்டில் '+(H7.occ.includes('Ra')?'ராகு':'கேது'));
  if([6,8,12].includes(pl.house))afflict.push('7-ஆம் அதிபதி '+pl.house+'-ஆம் மறைவு வீட்டில்');
  if(pl.dig.state==='debilitated'&&!C.yogaCancelled(M,l7))afflict.push('7-ஆம் அதிபதி நீசம்');
  if(P.Ve.dig.state==='debilitated'||P.Ve.comb)afflict.push('சுக்கிரன் '+(P.Ve.comb?'அஸ்தங்கம்':'நீசம்'));
  const ul=ulSign,ul2=mod(ul+1,12),ul2occ=C.PKEYS.filter(k=>P[k].sign===ul2),ul2mal=ul2occ.filter(k=>['Sa','Ma','Ra','Ke','Su'].includes(k)),ul2ben=ul2occ.filter(k=>['Ju','Ve','Me','Mo'].includes(k));
  return {role,M,spec,seventh:{sign:H7.sign,lord:l7,pl,occ:H7.occ,asp:H7.aspBy,sav:M.av.sav[H7.sign]},dk:dkK,ul:{sign:ulSign,lord:ulLord,house:C.houseFrom(M.lagSign,ulSign),lordP:P[ulLord],occ2:ul2occ,mal2:ul2mal,ben2:ul2ben},
    d9:{lagSign:M.d9Lagna,h7:d9L.sign,lord:d9Lord,lordSign:P[d9Lord].d9,lordDig:C.dignityOf(d9Lord,P[d9Lord].d9),occ:d9L.occ,veDig:C.dignityOf('Ve',P.Ve.d9),juDig:C.dignityOf('Ju',P.Ju.d9),l7d9:P[l7].d9dig,varg:['Ve','Ju',l7,'Mo'].filter(k=>P[k].vargottama)},
    love,arr,lean,age,score:sc,afflict,kuja:kujaOf(M),papa:papaPoints(M)};
}

/* ---------- month series for joint timing ---------- */
function monthSeries(M,role,startMs,months){
  const C=K(),spec=specFor(role),out=[];
  for(let i=0;i<months;i++){
    const d=new Date(startMs);d.setUTCMonth(d.getUTCMonth()+i,15);const ms=d.getTime(),pr=C.periodAt(M,ms);if(!pr){out.push({ms,score:0,dt:0});continue}
    const sc=C.periodScore(M,pr.md.lord,pr.ad.lord,spec),dt=doubleTransit(M,C.dateInt(ms));
    out.push({ms,score:sc.total+dt*1.2,dt,md:pr.md.lord,ad:pr.ad.lord,base:sc.total});
  }
  return out;
}
function pct(arr,p){const s=arr.slice().sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.max(0,Math.floor(s.length*p)))]}
function clusters(series,test,gap){
  const out=[];let cur=null;
  series.forEach((m,i)=>{if(test(m,i)){if(cur&&i-cur.last<=gap){cur.last=i;cur.items.push(m)}else{cur={first:i,last:i,items:[m]};out.push(cur)}}});
  return out.map(c=>({start:series[c.first].ms,end:series[c.last].ms,n:c.items.length,avg:c.items.reduce((a,x)=>a+x.s,0)/c.items.length}));
}
function jointTiming(Mb,Mg,refMs,years){
  const months=years*12,sb=monthSeries(Mb,'bride',refMs,months),sg=monthSeries(Mg,'groom',refMs,months);
  const joint=sb.map((x,i)=>({ms:x.ms,s:Math.min(x.score,sg[i].score)+0.25*(x.dt+sg[i].dt),b:x.score,g:sg[i].score,dtB:x.dt,dtG:sg[i].dt}));
  const hi=pct(joint.map(j=>j.s),0.75),lo=pct(joint.map(j=>Math.min(j.b,j.g)),0.15);
  const good=clusters(joint,j=>j.s>=hi,1).filter(c=>c.n>=2).sort((a,b)=>b.avg-a.avg).slice(0,3).sort((a,b)=>a.start-b.start);
  const care=clusters(joint.map(j=>({ms:j.ms,s:Math.min(j.b,j.g)})),j=>j.s<=lo,1).filter(c=>c.n>=2).sort((a,b)=>a.avg-b.avg).slice(0,2).sort((a,b)=>a.start-b.start);
  // yearly
  const yrs=[];for(let y=0;y<years;y++){const sl=joint.slice(y*12,y*12+12);if(!sl.length)continue;const ab=sl.reduce((a,x)=>a+x.b,0)/sl.length,ag=sl.reduce((a,x)=>a+x.g,0)/sl.length;yrs.push({start:sl[0].ms,b:ab,g:ag})}
  const allB=sb.map(x=>x.score),allG=sg.map(x=>x.score),b1=pct(allB,0.67),b0=pct(allB,0.33),g1=pct(allG,0.67),g0=pct(allG,0.33);
  const lvl=(v,h,l)=>v>=h?2:v<=l?0:1;
  for(const y of yrs){y.lb=lvl(y.b,b1,b0);y.lg=lvl(y.g,g1,g0)}
  const now={b:lvl(allB[0],b1,b0),g:lvl(allG[0],g1,g0)};
  return {good,care,yearly:yrs,now,series:{sb,sg}};
}

/* personal windows (AD level) */
function personWindows(M,role,refMs,years){
  const C=K(),spec=specFor(role),to=refMs+years*C.YEAR_MS,list=[];
  for(const md of M.dasha.tree)for(const ad of md.ad){if(ad.end<=refMs||ad.start>=to)continue;
    const sc=C.periodScore(M,md.lord,ad.lord,spec),mid=(Math.max(ad.start,refMs)+Math.min(ad.end,to))/2,dt=doubleTransit(M,C.dateInt(mid));
    list.push({md:md.lord,ad:ad.lord,start:ad.start,end:ad.end,total:sc.total+dt*1.2,dt,rel:sc.ra.f})}
  return list.sort((a,b)=>b.total-a.total);
}

/* ---------- pair level ---------- */
function synastry(Mb,Mg){
  const C=K(),out={};
  const rd=((Mg.P.Mo.sign-Mb.P.Mo.sign+12)%12)+1;out.moonDist=rd;
  out.lagnaRel=C.houseFrom(Mb.lagSign,Mg.lagSign);
  const ov=(me,other)=>({moon:C.houseFrom(me.lagSign,other.P.Mo.sign),venus:C.houseFrom(me.lagSign,other.P.Ve.sign),lagna:C.houseFrom(me.lagSign,other.lagSign)});
  out.brideSees=ov(Mb,Mg);out.groomSees=ov(Mg,Mb);
  const lb=Mb.H[7].lord,lg=Mg.H[7].lord;
  out.lords7={b:lb,g:lg,rel:friendly(lb,lg)&&friendly(lg,lb)?'friend':friendly(lb,lg)||friendly(lg,lb)?'mixed':(K().ENEMY[lb].includes(lg)||K().ENEMY[lg].includes(lb))?'enemy':'neutral'};
  out.d9lagna=C.houseFrom(Mb.d9Lagna,Mg.d9Lagna);
  out.venusMars={bV_gM:C.houseFrom(Mb.P.Ve.sign,Mg.P.Ma.sign),gV_bM:C.houseFrom(Mg.P.Ve.sign,Mb.P.Ma.sign)};
  return out;
}

function evaluate(pb,pg,por,ks,syn,jt){
  const lvl=s=>s>=0.8?'வலுவானது':s>=-0.2?'நடுத்தரமானது':'பலவீனமானது';
  const ev=[],add=(factor,note,v)=>ev.push({factor,note,v});
  add('பத்துப் பொருத்தம்',`${por.score}/10`,(por.score-5)*0.55);
  if(por.critical.includes('rajju'))add('ரஜ்ஜு','ஒரே வகை — தோஷக் குறிப்பு',-2);
  if(por.critical.includes('vedha'))add('வேதை','வேதைத் தொடர்பு உள்ளது',-1.5);
  if(por.critical.includes('rasi68'))add('சந்திர ராசி 6/8','ஷஷ்டாஷ்டக உறவு',-1.2);
  if(!por.nadiOk)add('நாடி','ஒரே நாடி',-1.2);
  add('செவ்வாய் தோஷ சமநிலை',ks.balanced?'சமநிலை உள்ளது':ks.severe?'தீவிரம் சமமில்லை':'சிறிய வேறுபாடு',ks.balanced?0.3:ks.severe?-1.5:-0.5);
  add('பெண் ஜாதகம் 7-ஆம் வீட்டு வலிமை',lvl(pb.score),Math.max(-1.2,Math.min(1.2,pb.score*0.35)));
  add('ஆண் ஜாதகம் 7-ஆம் வீட்டு வலிமை',lvl(pg.score),Math.max(-1.2,Math.min(1.2,pg.score*0.35)));
  add('7-ஆம் அதிபதிகளின் உறவு',{friend:'நட்பு',mixed:'ஒருபக்க நட்பு',neutral:'நடுநிலை',enemy:'பகை'}[syn.lords7.rel],{friend:0.6,mixed:0.2,neutral:0,enemy:-0.6}[syn.lords7.rel]);
  const papaGap=Math.abs(pb.papa.pts-pg.papa.pts);add('பாப சாம்யம்',`${pb.papa.pts} / ${pg.papa.pts}`,papaGap<=0.8?0.3:-0.5);
  const dsync=jt?jt.good.length>0:true;add('இருவரின் தசா-கோச்சார இணைப்பு',jt&&jt.good.length?'ஒருங்கிணைந்த நல்ல காலங்கள் உள்ளன':'ஒருங்கிணைந்த காலம் குறைவு',dsync?0.3:-0.3);
  const total=ev.reduce((a,e)=>a+e.v,0);
  return {ev,total};
}
function bandOf(t){return t>=2.6?{k:'best',ta:'மிகச் சிறப்பான பொருத்தம்'}:t>=1.2?{k:'good',ta:'நல்ல பொருத்தம்'}:t>=0?{k:'ok',ta:'ஏற்கத்தக்க பொருத்தம் — சில விஷயங்களில் கவனம் தேவை'}:t>=-1.5?{k:'care',ta:'நிபந்தனைகளுடன் பொருந்தும் — ஆழ்ந்த ஆலோசனை அவசியம்'}:{k:'weak',ta:'கூடுதல் ஆய்வும் பரிகார ஆலோசனையும் தேவை'}}

function analyzePair(bride,groom,opts){
  opts=opts||{};const C=K(),refMs=opts.refMs||Date.now();
  const Mb=C.buildModel(bride,{refMs}),Mg=C.buildModel(groom,{refMs});
  const pb=personModel(Mb,'bride'),pg=personModel(Mg,'groom'),por=porutham(Mb,Mg),ks=kujaSamyam(pb.kuja,pg.kuja),syn=synastry(Mb,Mg);
  const jt=jointTiming(Mb,Mg,refMs,7);
  const ev=evaluate(pb,pg,por,ks,syn,jt),band=bandOf(ev.total);
  return {refMs,Mb,Mg,pb,pg,por,ks,syn,jt,ev,band,wb:personWindows(Mb,'bride',refMs,8),wg:personWindows(Mg,'groom',refMs,8)};
}

NS.marriage={GANA,NADI,RAJJU,YONI,VEDHA,VASYA,GANA_TA,NADI_TA,YONI_TA,RAJJU_TA,porutham,kujaOf,kujaSamyam,papaPoints,arudha,personModel,doubleTransit,jointTiming,personWindows,synastry,evaluate,bandOf,analyzePair,specFor,friendly};
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
