/* SMV ASTRO - Deep prediction engine : timing (dasha / bhukti / antara), double transit, slow-planet transits. */
(function(root){'use strict';
const NS=root.SMVDeep=root.SMVDeep||{};
const C=()=>NS.core,T=()=>NS.common,B=()=>NS.bank,H=()=>NS.engine._h;
const mod=(a,b)=>((a%b)+b)%b;
const PN=(k,f)=>T().planet(k,f);
const rasi=s=>C().RASI[s];
const DAY=86400000,DUS=[6,8,12];
const dot=s=>{s=String(s).trim();return /[.!?]$/.test(s)?s:s+'.'};
const pick3=(a,i)=>a[i%a.length];

function relX(M,k,dom){const r=C().relationFacts(M,k,dom);if(dom.kind==='dus'&&DUS.includes(M.P[k].house))r.q+=0.55;return r}
function pScore(M,m,a,dom){const rm=relX(M,m,dom),ra=relX(M,a,dom),pm=M.P[m],pa=M.P[a],hm=C().houseFrom(pm.sign,pa.sign);
 let link=0;if([1,5,9].includes(hm))link=0.8;else if([4,7,10].includes(hm))link=0.5;else if([3,11].includes(hm))link=0.3;else if([6,8,12].includes(hm))link=-0.8;
 const act=0.5*rm.act+0.5*ra.act,q=0.45*rm.q+0.55*ra.q+link;return {act,q,rm,ra,link,hm,total:act*0.55+q*1.1}}
function roleText(M,k,dom,X){const r=C().relationFacts(M,k,dom).f,Tm=T(),p=[];
 if(r.owns.length)p.push(`${dom.n} ஸ்தானமான ${r.owns.map(h=>Tm.hGen(h)).join(' மற்றும் ')} அதிபதி`);
 if(r.occ)p.push('முதன்மை ஸ்தானத்தில் அமர்ந்தவர்');
 if(r.asp.length)p.push('முதன்மை ஸ்தானத்தைப் பார்ப்பவர்');
 if(r.karaka)p.push('இயல்பான காரகர்');
 if(r.ownsSec.length)p.push(r.ownsSec.length===1?`துணை ஸ்தானமான ${Tm.hGen(r.ownsSec[0])} அதிபதி`:`துணை ஸ்தானங்களான ${r.ownsSec.map(h=>h+'-ஆம்').join(', ')} வீடுகளின் அதிபதி`);
 if(r.conjLord.length)p.push(`${r.conjLord.map(l=>PN(l,'w')).join(', ')} இணைந்தவர்`);
 if(r.starLordIsLord)p.push('நட்சத்திர சாரத்தால் முதன்மை அதிபதியுடன் தொடர்புடையவர்');
 if(!p.length){const v=[`${PN(k)} இந்தப் பகுதியுடன் நேரடித் தொடர்பு குறைந்தவர்`,`${PN(k,'d')} இந்தப் பகுதியில் நேரடிப் பங்கு எதுவும் இல்லை; அவர் மற்ற கிரகங்களின் வழியாகவே பலன் தருவார்`,`${PN(k)} இந்த ஸ்தானங்களுடன் தொடர்பற்ற நடுநிலைக் கிரகம்`];return X?X.pick('rn'+k+(X._rn=(X._rn||0)+1),v):v[0]}
 return `${PN(k)} ${p.join(', ')} என்ற தொடர்புகளால் இப்பகுதியுடன் இணைந்துள்ளார்`}
function whyShort(M,k,dom,X){const r=C().relationFacts(M,k,dom).f;
 if(r.owns.length)return `${PN(k)} முதன்மை ஸ்தான அதிபதி`;if(r.occ)return `${PN(k)} முதன்மை ஸ்தானத்தில் அமர்ந்தவர்`;if(r.karaka)return `${PN(k)} இந்தப் பகுதியின் காரகர்`;
 if(r.asp.length)return `${PN(k)} முதன்மை ஸ்தானத்தைப் பார்ப்பவர்`;if(r.ownsSec.length)return `${PN(k)} துணை ஸ்தானத்தின் அதிபதி`;{const v=[`${PN(k)} நேரடித் தொடர்பு குறைந்தவர்`,`${PN(k)} இப்பகுதியில் பங்கு குறைந்த கிரகம்`,`${PN(k)} இந்த ஸ்தானங்களுடன் தொடர்பற்றவர்`];return X?X.pick('wn'+k+(X._wn=(X._wn||0)+1),v):v[0]}}
function levelOf(arr,v){const s=[...arr].sort((a,b)=>a-b),q=p=>s[Math.min(s.length-1,Math.floor(p*s.length))];return v>=q(0.7)?'hi':v<=q(0.3)?'lo':'mid'}
function ageWindow(M,dom,years){const Y=C().YEAR_MS,ref=M.refMs,a0=M.birthMs+dom.age[0]*Y,a1=M.birthMs+dom.age[1]*Y;
 return {a0,a1,from:Math.max(ref,a0),to:Math.min(ref+(years||10)*Y,a1)}}
function allADs(M,dom){const Y=C().YEAR_MS,w=ageWindow(M,dom,100),out=[];
 for(const md of M.dasha.tree)for(const ad of md.ad){if(ad.end<=w.a0||ad.start>=w.a1)continue;const s=pScore(M,md.lord,ad.lord,dom);out.push({md,ad,s,start:ad.start,end:ad.end})}
 return out}
function classify(list){const t=list.map(x=>x.s.total);list.forEach(x=>{const lv=levelOf(t,x.s.total);let c=lv==='hi'?'peak':lv==='lo'?'care':'steady';if(c==='peak'&&x.s.ra.act<0.6&&x.s.rm.act<0.6)c='steady';x.cls=c});return list}

/* ----- major periods ----- */
function mdSections(X){const {M,dom}=X,Tm=T(),b=B(),Y=C().YEAR_MS,ads=classify(allADs(M,dom)),paras=[],ref=M.refMs;
 const by=new Map();for(const x of ads){if(!by.has(x.md.lord+x.md.start))by.set(x.md.lord+x.md.start,{md:x.md,list:[]});by.get(x.md.lord+x.md.start).list.push(x)}
 const mds=[...by.values()];const avgs=mds.map(m=>m.list.reduce((s,x)=>s+x.s.total,0)/m.list.length);let pastShown=0;
 mds.forEach((m,i)=>{const {md,list}=m,k=md.lord;let lv=levelOf(avgs,avgs[i]);const actAvg=list.reduce((s,x)=>s+(x.s.rm.act+x.s.ra.act)/2,0)/list.length;if(lv==='hi'&&actAvg<0.8)lv='mid';const a1=Tm.ageTa(M,md.start),a2=Tm.ageTa(M,md.end),sp=Tm.span(md.start,md.end);
  const cur=ref>=md.start&&ref<md.end,past=md.end<=ref;const role=roleText(M,k,dom,X);
  const lead=X.pick('md'+i,[`${PN(k)} தசை (${sp}; ${a1}–${a2} வயது): ${role}.`,`${a1} முதல் ${a2} வயது வரை (${sp}) நடக்கும் ${PN(k)} தசையில் ${role}.`,`${PN(k)} தசைக் காலம் ${sp} (${a1}–${a2} வயது); இதில் ${role}.`,`${sp} நடக்கும் ${PN(k)} தசை (${a1}–${a2} வயது) — ${role}.`,`வயது ${a1} முதல் ${a2} வரை உங்களுக்கு ${PN(k)} தசை; ${role}.`]);
  const best=[...list].sort((p,q)=>q.s.total-p.s.total)[0],worst=[...list].sort((p,q)=>p.s.total-q.s.total)[0];
  const parts=[cur?'இப்போது நடப்பது இந்தத் தசையே. ':'',lead,' ',X.pick('ml'+i,b.MD_LEVEL[lv].map(s=>s.replace(/\{n\}/g,dom.n)))];
  if(best&&worst&&best!==worst&&list.length>2)parts.push(' ',X.pick('mb'+i,[`இதில் ${PN(best.ad.lord)} புக்தி (${Tm.span(best.start,best.end)}) மிகச் சாதகமான கட்டம்; ${PN(worst.ad.lord)} புக்தியில் (${Tm.span(worst.start,worst.end)}) நிதானம் தேவை.`,`தசைக்குள் உச்சக் கட்டம் ${PN(best.ad.lord)} புக்தி (${Tm.span(best.start,best.end)}); ${PN(worst.ad.lord)} புக்தி (${Tm.span(worst.start,worst.end)}) கூடுதல் எச்சரிக்கையுடன் கடக்க வேண்டிய பகுதி.`,`இந்தத் தசையில் ${PN(best.ad.lord)} புக்தி காலம் ${Tm.span(best.start,best.end)} முன்னேற்றத்துக்கு உகந்தது; அதற்கு மாறாக ${PN(worst.ad.lord)} புக்தி (${Tm.span(worst.start,worst.end)}) அவசரமின்றி நகர வேண்டிய நேரம்.`,`${PN(best.ad.lord)} புக்தி (${Tm.span(best.start,best.end)}) இத்தசையின் வலுவான பகுதி; ${PN(worst.ad.lord)} புக்தி (${Tm.span(worst.start,worst.end)}) பொறுமையைச் சோதிக்கும் பகுதி.`,`ஆதரவு உச்சம் பெறுவது ${PN(best.ad.lord)} புக்தியில் (${Tm.span(best.start,best.end)}); மெதுவான வேகம் ${PN(worst.ad.lord)} புக்தியில் (${Tm.span(worst.start,worst.end)}).`,`இத்தசையின் மிகச் சிறந்த சாளரம் ${PN(best.ad.lord)} புக்தி (${Tm.span(best.start,best.end)}); எச்சரிக்கை தேவைப்படும் சாளரம் ${PN(worst.ad.lord)} புக்தி (${Tm.span(worst.start,worst.end)}).`]));
  if(md.start<M.birthMs+dom.age[0]*Y&&dom.age[0]>=12)parts.push(' ',`${dom.age[0]} வயதுக்கு முன்புள்ள பகுதி இந்தத் துறையில் தயாரிப்புக் காலமாகவே அமையும்.`);
  if(past&&pastShown<2){pastShown++;parts.push(' ',X.pick('mp'+pastShown,b.PAST_NOTE))}
  paras.push(parts.join(''))});
 return {id:'md',title:'தசா காலங்கள் — வாழ்க்கை நிலை வாரியாக',paragraphs:paras}}

/* ----- bhukti windows ----- */
const CLS_W={peak:['ஆதரவாகச் செயல்படுகிறது','சாதகமாக அமைகிறது','உயர்வுக்கு வழி விடுகிறது','முன்னேற்றத்தை எளிதாக்குகிறது','முன்னுரிமையுடன் முன்னேற வாய்ப்புத் தருகிறது','தடைகளைத் தளர்த்தி வழி திறக்கிறது','நம்பிக்கையுடன் செயல்பட ஏற்றதாக உள்ளது'],care:['சவாலாகிறது','எச்சரிக்கையைக் கோருகிறது','அழுத்தத்தைச் சேர்க்கிறது','வேகத்தைக் குறைக்கச் செய்கிறது','நிதானமான அணுகுமுறையைக் கோருகிறது','சோதனைகளை அதிகரிக்கிறது','கூடுதல் தயாரிப்பைக் கோருகிறது'],steady:['நடுநிலையாகிறது','சீராகச் செல்கிறது','சமநிலையில் இயங்குகிறது','மிதமான வேகத்தில் நகர்கிறது','சமமான ஆதரவையும் சவாலையும் கலந்து தருகிறது']};
const LINK_G=['தசா நாதனுக்கும் புக்தி நாதனுக்கும் இடையிலான கோண அமைப்பு இணக்கமாக உள்ளது','தசை-புக்தி நாதர்களின் பரஸ்பர நிலை சாதகமாக அமைந்துள்ளது','இரு நாதர்களுக்கும் இடையிலான உறவு நட்பு நிலையில் உள்ளது','தசா நாதனிலிருந்து புக்தி நாதன் நல்ல கோணத்தில் அமர்வது ஆதரவைக் கூட்டுகிறது','இரு கிரகங்களும் ஒன்றுக்கொன்று இணக்கமான இடங்களில் நிற்பதால் பலன் தடையின்றி இயங்கும்','தசையும் புக்தியும் ஒன்றையொன்று வலுப்படுத்தும் அமைப்பில் உள்ளன','இந்த இரட்டை நாதர்களுக்கிடையே கோண ரீதியான ஒத்திசைவு காணப்படுகிறது','புக்தி நாதன் தசா நாதனுக்குத் துணை நிற்கும் இடத்தில் உள்ளார்','இந்த இரு கிரகங்களின் கோண இணைப்பு பலன் வெளிப்பட வழி செய்கிறது','தசையின் சக்தியைப் புக்தி நாதன் எளிதாக ஏந்திச் செல்லும் அமைப்பு இது'];
const LINK_B=['தசை-புக்தி நாதர்களுக்கிடையே 6-8-12 என்ற இறுக்கமான அமைப்பு உள்ளது','இரு நாதர்களுக்கிடையிலான கோண உறவு உராய்வுக்கு இடம் தருகிறது','தசா நாதனும் புக்தி நாதனும் ஒருவருக்கொருவர் சவாலான இடத்தில் நிற்கின்றனர்','தசா நாதனிலிருந்து புக்தி நாதன் மறைவுக் கோணத்தில் இருப்பதால் பலன் தடைபட்டு வெளிப்படும்','இரு கிரகங்களின் பரஸ்பர நிலை பதற்றமான கோணத்தில் உள்ளது','தசை-புக்தி இணைப்பு ஒத்திசைவின்றி இருப்பதால் முயற்சி இரட்டிப்பாகத் தேவை','இந்த இரட்டை நாதர்கள் ஒருவருக்கொருவர் கடினமான கோணத்தில் அமர்ந்துள்ளனர்','புக்தி நாதன் தசா நாதனுக்கு அழுத்தம் தரும் இடத்தில் உள்ளார்','இரு கிரகங்களின் இணைப்பு தடைகளைச் சேர்க்கும் கோணத்தில் உள்ளது','தசையின் ஆற்றல் புக்தியில் முழுமையாக வெளிப்பட சிரமம் தரும் அமைப்பு இது'];
const TAG={peak:'உச்சக் கட்டம்',care:'கவனக் கட்டம்',steady:'சீரான கட்டம்'};
function windowSections(X,years){const {M,dom}=X,Tm=T(),b=B(),ref=M.refMs,Y=C().YEAR_MS,w=ageWindow(M,dom,years),all=classify(allADs(M,dom)),paras=[];
 const past=all.filter(x=>x.end<=ref&&x.cls==='peak').sort((p,q)=>q.s.total-p.s.total).slice(0,2).sort((p,q)=>p.start-q.start);
 if(past.length)paras.push(X.pick('wpast',[`கடந்த காலத்தைக் கொண்டு கணிப்பைச் சோதிக்க: ${past.map(x=>`${Tm.span(x.start,x.end,'full')} (${PN(x.md.lord)}–${PN(x.ad.lord)})`).join(' மற்றும் ')} ஆகிய காலங்கள் இந்தப் பகுதியில் ஜாதகப்படி சாதகமாக இருந்திருக்க வேண்டும்; அந்தக் காலத்து அனுபவத்தை நினைவுகூர்ந்து ஒப்பிட்டுப் பாருங்கள்.`]));
 const fut=all.filter(x=>x.end>w.from&&x.start<w.to);
 if(w.from>=w.to){paras.push(`${Tm.ageTa(M,ref)} வயதில் இருக்கும் உங்களுக்கு ${dom.n} தொடர்பான காலப் பகுப்பு (${dom.age[0]}–${dom.age[1]} வயது) ${ref>=M.birthMs+dom.age[1]*Y?'தாண்டிவிட்டது; ஆகவே எதிர்காலப் புக்தி பட்டியல் இங்கே தரப்படவில்லை, மற்ற பகுதிகள் அடிப்படைப் புரிதலுக்குப் பயன்படும்':'இன்னும் தொடங்கவில்லை; அந்த வயதுக் கட்டம் நெருங்கும்போது மீண்டும் கணித்துப் பார்க்கலாம்'}.`);return {id:'windows',title:'புக்தி வாரியான காலக் கணிப்பு',paragraphs:paras}}
 let gi=0,ci=0,idx=0;const steady=[];
 const g=dom.good,c=dom.care;
 fut.forEach((x,n)=>{const detailed=x.cls!=='steady'||n===0;if(!detailed){steady.push(x);return}
  const p=M.P[x.ad.lord],why=whyShort(M,x.ad.lord,dom,X),fact=X.pick('wf'+idx,[`${PN(x.ad.lord)} ${Tm.hLoc(p.house)} ${Tm.RASI_LOC[p.sign]} (${p.dig.label}) நிற்கிறார்`,`ஜாதகத்தில் ${PN(x.ad.lord)} ${Tm.hLoc(p.house)} (${p.dig.label}) அமர்ந்துள்ளார்`,`${PN(x.ad.lord)} நிற்கும் இடம் ${Tm.hNom(p.house)} (${rasi(p.sign)}, ${p.dig.label})`,`${Tm.RASI_LOC[p.sign]} ${PN(x.ad.lord)} இருப்பது ${Tm.hLoc(p.house)} அவரை (${p.dig.label}) நிலையில் வைக்கிறது`]),sp=Tm.span(Math.max(x.start,w.from),Math.min(x.end,w.to),'full');
  const lk=x.s.link>0?X.pick('lg'+idx,LINK_G):x.s.link<0?X.pick('lb'+idx,LINK_B):'',cw=X.pick('cw'+idx,CLS_W[x.cls]);
  let sent;if(x.cls==='peak'){sent=X.pick('wp'+idx,b.WIN.peak.map((f,j)=>f(g[(gi+j)%g.length],g[(gi+j+1+(j%2))%g.length])));gi++}
  else if(x.cls==='steady'){sent=X.pick('ws'+idx,b.WIN.steady.map((f,j)=>f(g[(gi+j)%g.length],g[(gi+j+2)%g.length])));gi++}
  else{sent=X.pick('wc'+idx,b.WIN.care.map((f,j)=>f(c[(ci+j)%c.length],c[(ci+j+1)%c.length])));ci++}
  const tag=TAG[x.cls],head=`${PN(x.md.lord)} தசை, ${PN(x.ad.lord)} புக்தி`;
  const opts=[`${sp} — ${head} (${tag}): ${why} என்பதால் இந்தக் கட்டம் ${cw}. ${fact}.${lk?' '+lk+'.':''} ${sent}`,
   `${tag} — ${sp} (${head}). ${fact}; ${why}. ஆகவே இது ${cw}.${lk?' '+lk+'.':''} ${sent}`,
   `${head} (${sp}) ${tag} எனக் கருதப்படுகிறது: ${fact}, ${why} என்பதே காரணம்.${lk?' '+lk+'.':''} ${sent}`,
   `${sp} (${head}, ${tag}): ${sent} ${why} என்பதால் இது ${cw}; ${fact}.${lk?' '+lk+'.':''}`];
  paras.push(X.pick('wd'+idx,opts));idx++});
 if(steady.length)paras.push(X.pick('wst',[`இடைப்பட்ட சீரான கட்டங்கள்: ${steady.map(x=>`${Tm.span(Math.max(x.start,w.from),Math.min(x.end,w.to),'full')} (${PN(x.md.lord)}–${PN(x.ad.lord)})`).join('; ')}. ${b.WIN.steady[(gi)%b.WIN.steady.length](g[gi%g.length],g[(gi+2)%g.length]).replace(/^/,'')}`,`பெரிய உச்சமும் பெரிய தடையும் இல்லாத கட்டங்கள்: ${steady.map(x=>`${Tm.span(Math.max(x.start,w.from),Math.min(x.end,w.to),'full')} (${PN(x.md.lord)}–${PN(x.ad.lord)})`).join('; ')}. இவை முயற்சிக்கேற்ப நகரும் காலங்கள்; ${g[gi%g.length]} போன்றவற்றில் தொடர்ந்து உழைப்பதே சிறந்த உத்தி.`]));
 return {id:'windows',title:'புக்தி வாரியான காலக் கணிப்பு',paragraphs:paras,windows:fut.map(x=>({start:x.start,end:x.end,md:x.md.lord,ad:x.ad.lord,cls:x.cls,total:+x.s.total.toFixed(2)}))}}

/* ----- double transit (Jupiter + Saturn) ----- */
const ASP={Ju:[5,7,9],Sa:[3,7,10]};
function influences(body,tsign,target){const h=mod(target-tsign,12)+1;return h===1||ASP[body].includes(h)}
function dtTimeline(X,from,to){const {M,dom}=X;if(!NS.INGRESS)return [];const H1=M.H[dom.h[0]];
 const targets=[H1.sign,M.P[H1.lord].sign];const out=[];
 for(let ms=from;ms<to;ms+=15*DAY){const d=C().dateInt(ms),sj=C().transitSign('Ju',d),ss=C().transitSign('Sa',d);if(sj==null||ss==null)break;
  const hits=targets.map(t=>influences('Ju',sj,t)&&influences('Sa',ss,t));out.push({ms,on:hits.some(Boolean),sj,ss,which:hits[0]?'house':hits[1]?'lord':null})}
 return out}
function mergeRuns(tl,flag,step){const runs=[];let cur=null;for(const p of tl){if(flag(p)){if(!cur)cur={start:p.ms,end:p.ms+step,pts:[p]};else{cur.end=p.ms+step;cur.pts.push(p)}}else if(cur){runs.push(cur);cur=null}}if(cur)runs.push(cur);return runs}
function doubleTransit(X,years){const {M,dom}=X,Tm=T(),b=B(),w=ageWindow(M,dom,years),paras=[];
 if(!NS.INGRESS||w.from>=w.to)return null;
 const tl=dtTimeline(X,w.from,w.to),step=15*DAY,runs=mergeRuns(tl,p=>p.on,step).filter(r=>r.end-r.start>=40*DAY);
 const H1=M.H[dom.h[0]],L=H1.lord;
 const head=X.pick('dt0',[`அனுபவ நிபுணர்கள் நம்பும் இரட்டைக் கோச்சார முறையில், குருவும் சனியும் ஒரே நேரத்தில் ${Tm.hNom(dom.h[0])} (${rasi(H1.sign)}) அல்லது அதன் அதிபதி ${PN(L)} நிற்கும் ${rasi(M.P[L].sign)} ராசியுடன் தொடர்பு கொள்ளும் காலங்கள் ${dom.n} தொடர்பான நிகழ்வுகளுக்குத் தூண்டுதலாக அமையும்.`,`${dom.n} சார்ந்த நிகழ்வுகள் எப்போது நடக்கும் என்பதைக் கூர்மையாகப் பார்க்க, குரு-சனி இருவரும் ${rasi(H1.sign)} (முதன்மை ஸ்தானம்) அல்லது ${rasi(M.P[L].sign)} (அதன் அதிபதி இருக்கும் ராசி) மீது ஒரே சமயத்தில் தாக்கம் செலுத்தும் கட்டங்களைக் கவனிக்கிறோம்.`]);
 paras.push(head);
 if(!runs.length)paras.push(`அடுத்த ${years||10} ஆண்டுகளில் இந்த இரட்டைத் தொடர்பு தெளிவாக அமையும் தொடர்ச்சியான காலம் இல்லை; ஆகவே இந்தப் பகுதியின் நிகழ்வுகள் தசா-புக்தி அடிப்படையிலேயே முதன்மையாகத் தீர்மானமாகும்.`);
 else paras.push(runs.slice(0,6).map(r=>`${Tm.span(r.start,r.end,'full')} (குரு ${rasi(r.pts[0].sj)}, சனி ${rasi(r.pts[0].ss)})`).join('; ')+'.');
 return {id:'double',title:'இரட்டைக் கோச்சாரத் தூண்டுதல் காலங்கள்',paragraphs:paras,runs}}

/* ----- convergence : favourable bhukti x double transit ----- */
function convergence(X,years,ws,dt){const {M,dom}=X,Tm=T();if(!ws||!ws.windows||!dt||!dt.runs||!dt.runs.length)return null;
 const out=[];for(const r of dt.runs){for(const w of ws.windows){if(w.cls==='care')continue;const s=Math.max(r.start,w.start),e=Math.min(r.end,w.end);if(e-s>=30*DAY)out.push({start:s,end:e,cls:w.cls,md:w.md,ad:w.ad})}}
 out.sort((a,b)=>(a.cls==='peak'?0:1)-(b.cls==='peak'?0:1)||a.start-b.start);const top=out.slice(0,4).sort((a,b)=>a.start-b.start);
 if(!top.length)return {id:'converge',title:'தசா மற்றும் கோச்சாரம் இணையும் முக்கியக் காலங்கள்',paragraphs:[X.pick('cv0',[`சாதகமான புக்தியும் இரட்டைக் கோச்சாரமும் ஒரே நேரத்தில் இணையும் தெளிவான காலம் அடுத்த ${years||10} ஆண்டுகளில் தெரியவில்லை; எனவே இங்கே முன்னேற்றம் படிப்படியாகவும் முயற்சியின் வழியாகவும் அமையும்.`,`அடுத்த ${years||10} ஆண்டுகளில் தசா ஆதரவும் கோச்சார ஆதரவும் ஒன்றாகச் சேரும் காலம் அரிது; ஆகவே தனித்தனி ஆதரவுக் காலங்களை நன்கு பயன்படுத்துவதே உத்தி.`])]};
 return {id:'converge',title:'தசா மற்றும் கோச்சாரம் இணையும் முக்கியக் காலங்கள்',paragraphs:[X.pick('cv1',[`புக்தி ஆதரவும் இரட்டைக் கோச்சாரமும் ஒன்றாக இணையும் காலங்களே ${dom.n} தொடர்பான முக்கிய முடிவுகளுக்கு மிகச் சிறந்தவை.`,`தசா-புக்தியும் கோச்சாரமும் இரண்டும் ஒரே திசையில் செயல்படும் காலங்கள் ${dom.n} விஷயத்தில் உறுதியான நகர்வுகளை எளிதாக்கும்.`]),...top.map((t,i)=>{const sp=Tm.span(t.start,t.end,'full'),pk=t.cls==='peak',g=dom.good;return X.pick('cvl'+i,[`${sp} — ${PN(t.md)} தசை, ${PN(t.ad)} புக்தி: தசா ஆதரவும் குரு-சனி இரட்டைத் தொடர்பும் ஒன்றாகும் ${pk?'மிகச் சிறந்த':'நல்ல'} கட்டம்; ${g[i%g.length]} தொடர்பான முடிவை இங்கே இறுதி செய்யலாம்.`,`${PN(t.md)}–${PN(t.ad)} காலமான ${sp} ${pk?'உச்ச':'சீரான'} புக்தி ஆதரவுடன் இரட்டைக் கோச்சாரமும் சேரும் நேரம்; ${g[(i+1)%g.length]} போன்றவற்றுக்கு இது ஏற்ற சாளரம்.`,`${sp}: ${PN(t.ad)} புக்தியின் ${pk?'வலுவான':'சீரான'} ஆதரவில் குருவும் சனியும் சேர்ந்து தூண்டுதல் தரும் காலம்; ${g[(i+2)%g.length]} பற்றிய தீர்மானத்தை இந்தக் காலத்துக்குள் திட்டமிடுங்கள்.`,`${sp} (${PN(t.md)} தசை) — ${PN(t.ad)} புக்தியோடு இரட்டைக் கோச்சாரமும் இணைவதால் ${g[(i+3)%g.length]} சார்ந்த நகர்வுக்கு உகந்த வாய்ப்புச் சாளரம்.`])})],windows:top}}

/* ----- now : antara (pratyantar) ----- */
function pdList(M,md,ad){const L=ad.end-ad.start,order=C().DASHA_ORDER,yr=C().DASHA_YEARS;let i=order.indexOf(ad.lord),t=ad.start;const out=[];
 for(let n=0;n<9;n++){const k=order[(i+n)%9],d=L*yr[k]/120;out.push({lord:k,start:t,end:t+d});t+=d}return out}
function currentSection(X){const {M,dom}=X,Tm=T(),b=B(),ref=M.refMs,cur=C().periodAt(M,ref),paras=[];if(!cur)return null;
 const {md,ad}=cur,s=pScore(M,md.lord,ad.lord,dom),all=allADs(M,dom).map(x=>x.s.total),lv=levelOf(all,s.total);
 const lead=X.pick('cu1',[`இன்றைய நிலவரம்: ${PN(md.lord)} தசை, ${PN(ad.lord)} புக்தி (${Tm.span(ad.start,ad.end,'full')}). ${roleText(M,ad.lord,dom,X)}.`,`இப்போது ${PN(md.lord)} தசையில் ${PN(ad.lord)} புக்தி நடக்கிறது (${Tm.span(ad.start,ad.end,'full')}); ${roleText(M,ad.lord,dom,X)}.`]);
 paras.push(lead+' '+X.pick('cu2',{hi:['ஆகவே இந்தக் கட்டம் இந்தப் பகுதியில் ஆதரவான நேரம்.','இதனால் இந்தப் புக்தி இப்பகுதியில் முன்னேற்றத்துக்குச் சாதகமாகிறது.'],mid:['ஆகவே இந்தக் கட்டம் நடுநிலையான, முயற்சிக்கேற்றபடி பலன் தரும் நேரம்.','இதனால் இந்தப் புக்தி இப்பகுதியில் சமநிலையான பலனைத் தருகிறது.'],lo:['ஆகவே இந்தக் கட்டம் இந்தப் பகுதியில் எச்சரிக்கையுடன் நடக்க வேண்டிய நேரம்.','இதனால் இந்தப் புக்தி இப்பகுதியில் அவசரமின்றி அடித்தளம் அமைக்கும் காலமாகிறது.']}[lv]));
 const pds=pdList(M,md,ad).filter(p=>p.end>ref&&p.start<ref+548*DAY);
 if(pds.length){const sc=pds.map(p=>({...p,t:pScore(M,ad.lord,p.lord,dom).total}));const long=sc.filter(p=>p.end-Math.max(p.start,ref)>25*DAY),pool=long.length>1?long:sc,best=[...pool].sort((a,c)=>c.t-a.t)[0],worst=[...pool].sort((a,c)=>a.t-c.t)[0];
  paras.push(`இந்தப் புக்திக்குள் அடுத்த சுமார் 18 மாதங்களில் வரும் அந்தரங்களில் (${pds.map(p=>PN(p.lord)).join(', ')}) ${PN(best.lord)} அந்தரம் (${Tm.span(Math.max(best.start,ref),best.end,'full')}) ஒப்பீட்டளவில் அதிகச் சாதகமானது${worst!==best?`; ${PN(worst.lord)} அந்தரம் (${Tm.span(Math.max(worst.start,ref),worst.end,'full')}) நிதானத்துடன் கடக்க வேண்டியது`:''}.`)}
 return {id:'now',title:'இப்போதைய கட்டமும் அடுத்த சில மாதங்களும்',paragraphs:paras}}

/* ----- slow-planet transits ----- */
function transitSection(X,years){const {M,dom}=X,Tm=T(),b=B(),ref=M.refMs,Y=C().YEAR_MS,to=ref+Math.min(years||10,6)*Y,paras=[];if(!NS.INGRESS)return null;
 const mo=M.P.Mo.sign,d=C().dateInt(ref),nowS=['Sa','Ju','Ra','Ke'].map(k=>[k,C().transitSign(k,d)]);
 const hm=s=>mod(s-mo,12)+1,hl=s=>mod(s-M.lagSign,12)+1,tgt=M.H[dom.h[0]].sign;
 paras.push(`இன்றைய நிலவரப்படி ${nowS.map(([k,s])=>`${PN(k)} ${Tm.RASI_LOC[s]}`).join(', ')} உள்ளனர்; உங்கள் ஜென்ம ராசியான ${rasi(mo)} ராசியிலிருந்து இவை முறையே ${nowS.map(([k,s])=>hm(s)+'-ஆம்').join(', ')} இடங்களாகும்.`);
 const cl=(k,s,n)=>{if((k==='Sa'||k==='Ju')&&influences(k,s,tgt)){const direct=s===tgt;return X.pick('cl'+n,direct?[`${dom.n} தொடர்பான முதன்மை ஸ்தான ராசியான ${rasi(tgt)} மீது ${PN(k)} நேரடியாகச் சஞ்சரிக்கிறார்`,`${PN(k)} இப்போது ${rasi(tgt)} ராசியில், அதாவது ${dom.n} முதன்மை ஸ்தானத்திலேயே, செல்கிறார்`,`${dom.n} ஸ்தானத்தின் ராசியான ${rasi(tgt)} வழியாக ${PN(k)} கடந்து செல்வது தூண்டுதலாகும்`]:[`${dom.n} தொடர்பான முதன்மை ஸ்தான ராசியான ${rasi(tgt)} மீது ${PN(k)} தம் பார்வையைப் பதிக்கிறார்`,`${PN(k)} பார்வை ${rasi(tgt)} ராசியில் (${dom.n} முதன்மை ஸ்தானம்) விழுவது தூண்டுதலாகும்`,`${dom.n} ஸ்தானமான ${rasi(tgt)} ராசியைப் ${PN(k)} பார்வையால் தொடுவது கவனிக்கத்தக்கது`])}return ''};
 const items=[];
 for(const k of ['Sa','Ju']){for(const w of C().transitWindows(k,ref,to)){if(w.end-w.start<75*DAY&&w.start>ref)continue;items.push({k,w})}}
 items.sort((a,c)=>a.w.start-c.w.start);
 const seen=new Set();let n=0;
 for(const {k,w} of items){const h=hm(w.sign),sp=Tm.span(Math.max(w.start,ref),w.end,'full'),key=k+w.sign,extra=seen.has(key)?'':cl(k,w.sign,n);
  if(seen.has(key)){paras.push(X.pick('trr'+n,[`${sp}: ${PN(k)} வக்ர கதியால் மீண்டும் ${Tm.RASI_LOC[w.sign]} திரும்புகிறார்; முன்பு குறிப்பிட்ட அதே தாக்கம் இந்தக் காலத்தில் நினைவூட்டப்பட்டு, முடிவை உறுதிப்படுத்தும்.`,`${sp}: வக்ரப் பயணத்தில் ${PN(k)} ${Tm.RASI_LOC[w.sign]} மறுபடியும் வருவதால் அங்குள்ள பலன் இன்னொரு முறை சோதனைக்கு வரும்; ஒப்பந்தம் அல்லது முடிவுகளை இரண்டாம் முறை சரிபார்ப்பது நல்லது.`]));if(++n>=8)break;continue}
  seen.add(key);
  const txt=(k==='Sa'?b.SA_MOON:b.JU_MOON)[h].replace(/\{n\}/g,dom.n);
  paras.push(`${sp}: ${PN(k)} ${Tm.RASI_LOC[w.sign]} (சந்திரனிலிருந்து ${h}-ஆம் இடம்). ${txt}${extra?' '+dot(extra):''}`);if(++n>=8)break}
 const ra=C().transitWindows('Ra',ref,to);
 if(ra.length){const w=ra[0],h=hl(w.sign),w2=ra[1];paras.push(`ராகு–கேது அச்சைப் பார்த்தால், ${Tm.span(Math.max(w.start,ref),w.end,'full').replace(/ வரை$/,'')} வரை ராகு ${Tm.RASI_LOC[w.sign]} (லக்னத்திலிருந்து ${h}-ஆம் இடம்), கேது ${Tm.RASI_LOC[mod(w.sign+6,12)]} உள்ளனர். ${b.RA_AXIS[h-1].replace(/\{n\}/g,dom.n)}${w2?' '+`அதன் பிறகு ராகு ${Tm.RASI_LOC[w2.sign]} மாறும்போது (${Tm.hLoc(hl(w2.sign))}) ${b.HOUSE_SHORT[hl(w2.sign)]} சார்ந்த அம்சங்கள் முன்னுக்கு வரும்.`:''}`)}
 return {id:'transit',title:'கோச்சாரம் — சனி, குரு, ராகு-கேது',paragraphs:paras}}

NS.timing={relX,pScore,roleText,whyShort,levelOf,ageWindow,allADs,classify,mdSections,windowSections,doubleTransit,convergence,currentSection,transitSection,pdList,influences};
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
