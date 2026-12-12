/* SMV ASTRO - Deep prediction engine : generic life-area composer (all 43 areas).
   Uses SMVDeep.core (chart model), SMVDeep.common (Tamil helpers + Narrator), SMVDeep.bank, SMVDeep.domains, SMVDeep.INGRESS.
   API:  SMVDeep.engine.predict(chart, areaId, opts) -> {id,title,band,score,evidence,sections,audit}
         SMVDeep.engine.predictAll(chart, opts)      -> {areas:{id:report}, order}
   opts: {refMs, name, gender:'M'|'F'|undefined, seed, narrator, years (look-ahead, default 10)} */
(function(root){'use strict';
const NS=root.SMVDeep=root.SMVDeep||{};
const C=()=>NS.core,T=()=>NS.common,B=()=>NS.bank,DM=()=>NS.domains;
const mod=(a,b)=>((a%b)+b)%b;
const KEYS=['Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke'];
const UPACH=[3,6,10,11],DUS=[6,8,12],GOOD_H=[1,4,5,7,9,10,11];
const fill=(s,dom)=>String(s).replace(/\{n\}/g,dom.n);
const PN=(k,f)=>T().planet(k,f);
const rasi=s=>C().RASI[s];
const dr=(t,k)=>String(t).replace(/\{P\}/g,PN(k)).replace(/\{Pd\}/g,PN(k,'d')).replace(/\{Pg\}/g,PN(k,'g'));
const dot=s=>{s=String(s).trim();return /[.!?]$/.test(s)?s:s+'.'};
const hOf=(M,sign)=>mod(sign-M.lagSign,12)+1;
const signOfHouse=(M,h)=>mod(M.lagSign+h-1,12);

/* ---------- divisional charts ---------- */
function vsign(n,lon){const l=mod(lon,360),s=Math.floor(l/30),d=l-s*30;
 switch(n){case 1:return s;case 9:return C().d9Of(l);case 10:return C().d10Of(l);
  case 3:return mod(s+Math.floor(d/10)*4,12);case 4:return mod(s+Math.floor(d/7.5)*3,12);
  case 7:return mod((s%2===0?s:s+6)+Math.floor(d/(30/7)),12);case 12:return mod(s+Math.floor(d/2.5),12);
  case 16:return mod([0,4,8][s%3]+Math.floor(d/(30/16)),12);case 24:return mod((s%2===0?4:3)+Math.floor(d/1.25),12);}
 return s}
const VNAME={1:'ராசி',3:'த்ரேக்காணம் (D3)',4:'சதுர்த்தாம்சம் (D4)',7:'சப்தாம்சம் (D7)',9:'நவாம்சம் (D9)',10:'தசாம்சம் (D10)',12:'துவாதசாம்சம் (D12)',16:'ஷோடசாம்சம் (D16)',24:'சித்தாம்சம் (D24)'};
const VMEAN={3:'உடன்பிறப்பு, துணிவு, முயற்சி',4:'சொத்து, வீடு, நிலம்',7:'குழந்தைகள், சந்ததி',9:'வாழ்க்கைத் துணை, பாக்கிய பலம், ஒட்டுமொத்த உள்வலிமை',10:'தொழில், சமூகப் பங்களிப்பு',12:'பெற்றோர், மூதாதையர் வழி',16:'வாகனம், வசதி',24:'கல்வி, கற்றல் தேர்ச்சி'};
function varga(M,n){M._v=M._v||{};if(M._v[n])return M._v[n];
 const lag=vsign(n,M.lagLon),P={},H={};
 for(let h=1;h<=12;h++){const sg=mod(lag+h-1,12);H[h]={n:h,sign:sg,lord:C().SIGN_LORD[sg],occ:[]}}
 for(const k of KEYS){const sg=vsign(n,M.P[k].lon),h=mod(sg-lag,12)+1;P[k]={sign:sg,house:h,dig:C().dignityOf(k,sg)};H[h].occ.push(k)}
 return M._v[n]={n,lag,P,H}}

/* ---------- planet nature ---------- */
function moonBright(M){const e=mod(M.P.Mo.lon-M.P.Su.lon,360);return e>=72&&e<=288}
function isBenefic(M,k){if(k==='Ju'||k==='Ve')return true;if(k==='Mo')return moonBright(M);
 if(k==='Me'){const p=M.P.Me;return !['Ma','Sa','Ra','Ke'].some(x=>M.P[x].sign===p.sign)}return false}
function actKind(M,k,house,dus){if(k==='Ra'||k==='Ke')return 'node';if(isBenefic(M,k))return 'good';
 if(UPACH.includes(house)||dus)return 'hard';return 'stress'}
const posScore=(h,dus)=>dus?([1,4,5,7,9,10,11].includes(h)?0.5:0.25):(GOOD_H.includes(h)?1:[3,11].includes(h)?0.5:h===2?0.3:h===6?-0.3:-0.8);
const bandIdx=(score,dom)=>score>=dom.cut[0]?0:score>=dom.cut[1]?1:score>=dom.cut[2]?2:3;
const domPm=(dom,k)=>(dom.pm&&dom.pm[k])||B().CATPM[dom.cat][k];

/* ---------- strength model (evidence rows) ---------- */
function lordScore(M,k,dus){const p=M.P[k];let s=0.55*p.dig.score+posScore(p.house,dus);
 if(p.sb!=null)s+=(p.sb-50)/40;if(p.comb)s-=0.5;if(p.retro)s-=0.1;if(p.vargottama)s+=0.5;
 if(p.dig.state==='debilitated'&&C().yogaCancelled(M,k))s+=1.2;return s}
function evaluate(M,dom){
 const rows=[];let score=0;const dus=dom.kind==='dus',P=M.P,sav=M.av.sav;
 const add=(w,label,sup,cau,id)=>{if(Math.abs(w)<0.05)return;score+=w;rows.push({w:+w.toFixed(2),label,text:w>0?sup:cau,pos:w>0,id})};
 dom.h.forEach((h,i)=>{const wt=i===0?1:0.7,L=M.H[h].lord,p=P[L],ls=lordScore(M,L,dus)*wt;
  add(ls,`${h}-ஆம் அதிபதி ${PN(L)}`,`${h}-ஆம் வீட்டின் அதிபதி ${PN(L)} ${T().hLoc(p.house)} (${p.dig.label}) நிற்பது`,`${h}-ஆம் வீட்டின் அதிபதி ${PN(L)} ${T().hLoc(p.house)} (${p.dig.label}) நிற்பது`,'lord'+h);
  const sg=M.H[h].sign,sv=sav[sg];add(wt*(sv-28)/5,`${h}-ஆம் வீட்டின் அஷ்டகவர்க்கப் பரல் ${sv}`,`${h}-ஆம் வீட்டுக்கு ${sv} பரல்கள் கிடைத்திருப்பது`,`${h}-ஆம் வீட்டுக்கு ${sv} பரல்கள் மட்டுமே இருப்பது`,'sav'+h);
  for(const q of M.H[h].occ){const kd=actKind(M,q,h,dus),w=wt*(kd==='good'?0.7:kd==='hard'?0.3:kd==='node'?(UPACH.includes(h)?0.3:-0.3):(dus?0:-0.5));
   add(w,`${h}-ஆம் வீட்டில் ${PN(q)}`,`${h}-ஆம் வீட்டில் ${PN(q)} அமர்ந்திருப்பது`,`${h}-ஆம் வீட்டில் ${PN(q)} அமர்ந்திருப்பது`,'occ'+h+q)}
  for(const q of M.H[h].aspBy){let w=0;if(q==='Ju')w=0.8;else if(q==='Ve'||(q==='Me'&&isBenefic(M,'Me'))||(q==='Mo'&&moonBright(M)))w=0.4;
   else if(q==='Ra'||q==='Ke')w=-0.2;else w=(UPACH.includes(h)||dus)?0.1:-0.3;
   add(wt*w,`${PN(q,'g')} பார்வை`,`${h}-ஆம் வீட்டின் மீது ${PN(q,'g')} பார்வை விழுவது`,`${h}-ஆம் வீட்டின் மீது ${PN(q,'g')} பார்வை விழுவது`,'asp'+h+q)}
 });
 let sec=0;for(const h of dom.h2){const L=M.H[h].lord;sec+=0.2*P[L].dig.score+0.2*posScore(P[L].house,dus)}
 if(dom.h2.length)add(0.35*sec/Math.max(1,dom.h2.length)*3,'துணை ஸ்தானங்கள்','துணை ஸ்தானங்களின் அதிபதிகள் ஒட்டுமொத்தமாக ஆதரவாக இருப்பது','துணை ஸ்தானங்களின் அதிபதிகள் ஒட்டுமொத்தமாகப் பலவீனமாக இருப்பது','sec');
 dom.k.forEach((k,i)=>{const p=P[k];let s=0.45*p.dig.score+(p.sb!=null?(p.sb-50)/50:0)+(p.comb?-0.4:0)+((DUS.includes(p.house)&&!dus)?-0.3:0.1);
  add((i===0?0.5:0.3)*s*2,`காரகர் ${PN(k)}`,`காரகர் ${PN(k)} ${T().hLoc(p.house)} (${p.dig.label}) நிற்பது`,`காரகர் ${PN(k)} ${T().hLoc(p.house)} (${p.dig.label}) நிற்பது`,'kar'+k)});
 const vg=varga(M,dom.v[0]),vh=vg.H[dom.v[1]],vl=vg.P[vh.lord];
 let vs=0.4*vl.dig.score+(GOOD_H.includes(vl.house)?0.4:DUS.includes(vl.house)?(dus?0:-0.3):0);
 for(const q of vh.occ)vs+=isBenefic(M,q)?0.3:(q==='Ra'||q==='Ke'?-0.1:(dus?0:-0.2));
 add(vs*1.2,`${VNAME[dom.v[0]]} உறுதிப்பாடு`,`${VNAME[dom.v[0]]} வர்க்க ஜாதகம் ராசி ஜாதகத்தை உறுதி செய்வது`,`${VNAME[dom.v[0]]} வர்க்க ஜாதகம் முழு ஆதரவு தராதது`,'varga');
 for(const y of relevantYogas(M,dom)){const neg=y.id==='kemadruma'||y.id==='kalasarpa'||y.id==='punarphoo';
  const w=neg?-0.4:(y.muted?0.15:0.45);add(w,B().YOGA_NAME[y.id],`${B().YOGA_NAME[y.id]} இருப்பது`,`${B().YOGA_NAME[y.id]} இருப்பது`,'yoga'+y.id)}
 score=+score.toFixed(2);
 return {score,band:bandIdx(score,dom),rows:rows.sort((a,b)=>Math.abs(b.w)-Math.abs(a.w))};
}
function involved(M,dom,k){return dom.h.some(h=>M.H[h].lord===k||M.H[h].occ.includes(k))||dom.k.includes(k)||dom.h2.some(h=>M.H[h].lord===k)}
function relevantYogas(M,dom){const out=[];
 for(const y of M.yogas){const cats=B().YOGA_CAT[y.id]||[];if(!B().YOGA[y.id])continue;
  const direct=y.planets.some(k=>dom.h.some(h=>M.H[h].lord===k||M.H[h].occ.includes(k)))||(y.planets.some(k=>dom.k.includes(k))&&(cats.includes('all')||cats.includes(dom.cat)));const catHit=cats.includes('all')?false:cats.includes(dom.cat);
  const always=['gajakesari','kemadruma','kalasarpa'].includes(y.id)&&['mind','body','self','spirit','kin'].includes(dom.cat);
  if(direct||catHit||always)out.push(y)}
 return out.slice(0,6)}

/* =====================  natal sections  ===================== */
function mkX(M,dom,N,opts){const X={M,dom,N,opts:opts||{},ev:evaluate(M,dom),dus:dom.kind==='dus'};X.pick=(id,v)=>N.pick(dom.id+'|'+id,v.map(x=>fill(x,dom)));return X}
const aspNo=(qh,h)=>mod(h-qh,12)+1;
const DUS_NOTE={norm:['மறைவு ஸ்தானத்தில் நிற்பதால் இந்த அம்சம் ஆரம்பத்தில் வெளிப்படாமல் மறைந்து, முயற்சிக்குப் பின்னரே பலன் தரும்.','மறைவு ஸ்தான அமைப்பால் நேரடியான பலனைவிட மறைமுக வழிகளிலும் மறுமுயற்சியிலும் பலன் கிடைக்கும்.'],
 dus:['இந்தத் துறையின் இயல்பான ஸ்தானத்திலேயே அதிபதி நிற்பதால் சிக்கலைத் தாங்கும் உள்வலிமை இயல்பாகவே உண்டு.','மறைவு ஸ்தானத்தில் நிற்கும் அதிபதி இந்தத் துறையில் பிரச்சினையைக் கையாளும் அனுபவத்தையும் பொறுமையையும் தருகிறார்.']};
function lordPara(X,h,full){const {M,dom}=X,L=M.H[h].lord,p=M.P[L],b=B(),Tm=T(),main=[],extra=[];
 const o={hl:Tm.hGen(h),P:PN(L),loc:Tm.hLoc(p.house),sign:Tm.RASI_LOC[p.sign]};
 const clause=X.pick('ax'+h+L,b.AXIS[p.house]);
 main.push(X.pick('ls'+h+L,b.LORD_SKEL.map(f=>f(Object.assign({C:clause},o)))));
 if(DUS.includes(p.house)&&p.house!==h)main.push(X.pick('dn'+h+L,X.dus?DUS_NOTE.dus:DUS_NOTE.norm));
 if(full||p.dig.state!=='neutral')main.push(dot(X.pick('dg'+h+L,b.DIG[p.dig.state].map(t=>dr(t,L)))));
 if(p.comb)main.push(dot(X.pick('cb'+h+L,b.MOD.comb.map(t=>dr(t,L)))));
 if(p.retro&&L!=='Ra'&&L!=='Ke')main.push(dot(X.pick('rt'+h+L,b.MOD.retro.map(t=>dr(t,L)))));
 if(p.vargottama)main.push(dot(X.pick('vg'+h+L,b.MOD.varg.map(t=>dr(t,L)))));
 if(full){for(const q of p.conj){const kd=actKind(M,q,p.house,X.dus);
   extra.push(`${PN(L)} ${b.CONJ_NOTE[q]}; ${X.pick('cj'+h+L+q,b.ACT[kd].conj)}.`)}
  const nl=p.nakLord,pn=M.P[nl];
  extra.push(X.pick('nk'+h+L,[`${PN(L)} நிற்கும் ${p.nak} நட்சத்திரம் ${PN(nl,'g')} சாரம்; ${PN(nl)} ${Tm.hLoc(pn.house)} இருப்பதால் ${b.HOUSE_SHORT[pn.house]} சார்ந்த அம்சங்களும் இந்தப் பலனில் பங்கு பெறும்.`,`நட்சத்திர ரீதியாகப் பார்த்தால் ${PN(L)} ${p.nak} (${p.pada}-ஆம் பாதம்) நட்சத்திரத்தில் உள்ளார்; அதன் அதிபதி ${PN(nl)} ${Tm.hLoc(pn.house)} அமர்வதால் ${b.HOUSE_SHORT[pn.house]} வழியாகவும் பலன் வெளிப்படும்.`]))}
 return {main,extra}}
function occPara(X,h){const {M,dom}=X,b=B(),Tm=T(),out=[],occ=M.H[h].occ,asp=M.H[h].aspBy;
 if(!occ.length)out.push(X.pick('no'+h,[`${Tm.hLoc(h)} எந்தக் கிரகமும் அமரவில்லை; ஆகவே இதன் பலன் முழுவதும் அதிபதியின் நிலையையும் விழும் பார்வைகளையும் சார்ந்தது.`,`${Tm.hGen(h)} உள்ளே கிரகங்கள் இல்லாததால் இது ஒரு தூய ஸ்தானமாக இயங்குகிறது; அதிபதியும் பார்வைகளுமே இங்கு தீர்மானிக்கின்றன.`,`${Tm.hNom(h)} வெறுமையாக இருப்பதால் இங்கு கிரக நெருக்கடி எதுவும் இல்லை; அதிபதியின் தன்மையே பலனை வடிவமைக்கும்.`]));
 for(const q of occ){const p=M.P[q],kd=actKind(M,q,h,X.dus),pm=domPm(dom,q);
  out.push(X.pick('oc'+h+q,[`${Tm.hLoc(h)} ${PN(q)} இருப்பதால் ${pm} போன்ற அம்சங்கள் ${dom.n} விஷயத்தில் நேரடியாகச் செயல்படுகின்றன; ${b.ACT[kd].occ[0]}.`,`${PN(q)} ${Tm.hNom(h)} ஸ்தானத்தில் (${p.dig.label}) அமர்ந்திருப்பதால் ${dom.n} பகுதியில் ${pm} ஆகியவற்றின் தாக்கம் தெரியும்; ${b.ACT[kd].occ[1]}.`,`${dom.n} ஸ்தானத்தில் ${PN(q)} நிற்பது ${pm} என்ற அம்சங்களை முன்னிலைப்படுத்துகிறது; ${b.ACT[kd].occ[0]}.`]))}
 for(const q of asp){const p=M.P[q],kd=actKind(M,q,p.house,X.dus),pm=domPm(dom,q),no=aspNo(p.house,h);
  out.push(X.pick('as'+h+q,[`${PN(q,'g')} ${no}-ஆம் பார்வை ${Tm.hAcc(h)}த் தொடுவதால் ${pm} தொடர்பான தாக்கம் இந்த ஸ்தானத்தில் சேர்கிறது; ${b.ACT[kd].asp[0]}.`,`${Tm.hLoc(p.house)} உள்ள ${PN(q)} ${Tm.hAcc(h)} ${no}-ஆம் பார்வையால் நோக்குகிறார்; ${pm} என்ற அம்சங்களும் இதில் இணைகின்றன; ${b.ACT[kd].asp[1]}.`]))}
 return out}
function sectionPrimary(X){const {M,dom}=X,b=B(),Tm=T(),paras=[],h=dom.h[0],sg=M.H[h].sign;
 paras.push(X.pick('sn',[`${Tm.hNom(h)} ${rasi(sg)} ராசியில் அமைவதால் ${dom.n} விஷயத்தில் ${b.SIGN_NATURE[sg]} முக்கிய இடம் பெறும்.`,`${rasi(sg)} ராசியில் உள்ள ${Tm.hNom(h)} ${dom.n} சார்ந்த அணுகுமுறையில் ${b.SIGN_NATURE[sg]} என்ற இயல்பைத் தருகிறது.`,`${dom.n} பகுதியின் சூழல் ${rasi(sg)} ராசியின் தன்மையால் ${b.SIGN_NATURE[sg]} என்ற வடிவில் வெளிப்படும்.`])+' '+occPara(X,h).join(' '));
 {const lp=lordPara(X,h,true);paras.push(lp.main.join(' '));if(lp.extra.length)paras.push(lp.extra.join(' '))}
 for(const h2 of dom.h.slice(1)){const sg2=M.H[h2].sign,L2=M.H[h2].lord,p2=M.P[L2];
  const lead=X.pick('pl'+h2,[`அடுத்து, ${Tm.hNom(h2)} (${rasi(sg2)}) ${dom.n} பகுதிக்கு ${b.HOUSE_SHORT[h2]} என்ற கோணத்தைச் சேர்க்கிறது.`,`இரண்டாவது முதன்மை ஸ்தானமான ${Tm.hNom(h2)} (${rasi(sg2)}) ${b.HOUSE_SHORT[h2]} வழியாக இந்தப் பகுதியைத் தாங்குகிறது.`,`${Tm.hNom(h2)} ஆகிய ${rasi(sg2)} ராசி ${dom.n} சார்ந்த விஷயங்களுக்கு ${b.HOUSE_SHORT[h2]} என்ற பின்புலத்தை அமைக்கிறது.`]);
  paras.push(lead+' '+occPara(X,h2).join(' ')+' '+lordPara(X,h2,false).main.join(' '))}
 return {id:'primary',title:`${dom.ta} — முதன்மை ஸ்தான ஆய்வு`,paragraphs:paras}}
function secBand(X,g){const L=X.M.H[g].lord,s=lordScore(X.M,L,X.dus);return s>=1.0?0:s>=0?1:2}
function sectionSecondary(X){const {M,dom}=X,b=B(),Tm=T(),paras=[];if(!dom.h2.length)return null;
 const V=[['ஆகவே இந்தத் துணை பலம் நம்பகமாகக் கை கொடுக்கும்.','இது இந்தப் பகுதிக்குக் கூடுதல் ஆதரவாக அமையும்.','இந்த ஆதரவு தேவையான நேரத்தில் உதவியாக வெளிப்படும்.'],['இது பெரிய ஆதரவும் இல்லை, பெரிய தடையும் இல்லை; முயற்சிக்கேற்ப செயல்படும்.','இந்தத் துணை அம்சம் சூழ்நிலைக்கேற்ப மாறுபடும்.','இதன் பலன் உங்கள் அணுகுமுறையைப் பொறுத்து உயரும்.'],['ஆகவே இந்த அம்சத்தில் கூடுதல் கவனமும் பொறுமையும் தேவை.','இந்தத் துணை சற்றுப் பலவீனமாக இருப்பதால் அதை மற்ற பலங்களால் ஈடுசெய்ய வேண்டும்.','இந்த இடத்தில் எதிர்பார்ப்பைக் குறைத்துத் திட்டமிடுவது நல்லது.']];
 const sents=dom.h2.map(g=>{const L=M.H[g].lord,p=M.P[L],bi=secBand(X,g);
  const lead=X.pick('sc'+g,[`${b.HOUSE_SHORT[g]} என்ற அம்சத்துக்கு ${Tm.hGen(g)} அதிபதி ${PN(L)} ${Tm.hLoc(p.house)} (${p.dig.label}) இருக்கிறார்;`,`${dom.n} பகுதிக்குத் தேவையான ${b.HOUSE_SHORT[g]} என்பதை ${Tm.hGen(g)} அதிபதி ${PN(L)} (${Tm.hLoc(p.house)}, ${p.dig.label}) பிரதிநிதித்துவம் செய்கிறார்;`,`${Tm.hNom(g)} (${rasi(M.H[g].sign)}) ${b.HOUSE_SHORT[g]} வழியாகத் துணை நிற்கிறது; அதன் அதிபதி ${PN(L)} ${Tm.hLoc(p.house)} அமர்ந்திருக்கிறார் (${p.dig.label});`]);
  return lead+' '+X.pick('sv'+g,V[bi])});
 for(let i=0;i<sents.length;i+=2)paras.push(sents.slice(i,i+2).join(' '));
 return {id:'secondary',title:'துணை ஸ்தானங்கள்',paragraphs:paras}}
function sectionKaraka(X){const {M,dom}=X,b=B(),Tm=T(),paras=[];
 for(const k of dom.k){const p=M.P[k],pm=domPm(dom,k),o=[];
  o.push(X.pick('kr'+k,[`${PN(k)} ${dom.n} பகுதியின் இயல்பான காரகராக ${Tm.hLoc(p.house)} ${Tm.RASI_LOC[p.sign]} (${p.dig.label}) நிற்கிறார்; அவரது காரகம் ${pm} என்ற வடிவில் வெளிப்படும்.`,`${dom.n} சார்ந்த காரகத்துவம் ${PN(k,'g')} கையில் உள்ளது; அவர் ${Tm.hLoc(p.house)} ${Tm.RASI_LOC[p.sign]} (${p.dig.label}) இருப்பதால் ${pm} ஆகியவை இங்கு முன்வரும்.`,`காரகர் ${PN(k)} ${p.nak} நட்சத்திரத்தில் ${Tm.hLoc(p.house)} அமர்ந்திருக்கிறார்; ${pm} ஆகிய அம்சங்கள் அவர் வழியாக உங்கள் ஜாதகத்தில் செயல்படும்.`]));
  o.push(dot(X.pick('kd'+k,B().DIG[p.dig.state].map(t=>dr(t,k)))));
  if(p.comb)o.push(dot(X.pick('kc'+k,b.MOD.comb.map(t=>dr(t,k)))));
  if(p.retro&&k!=='Ra'&&k!=='Ke')o.push(dot(X.pick('kt'+k,b.MOD.retro.map(t=>dr(t,k)))));
  if(p.vargottama)o.push(dot(X.pick('kv'+k,b.MOD.varg.map(t=>dr(t,k)))));
  if(dom.h.includes(p.house)&&k!=='Ra'&&k!=='Ke')o.push(X.pick('kb'+k,[`பாரம்பரிய விதிப்படி காரகர் தன் காரக ஸ்தானத்திலேயே அமர்வது பலனை மெதுவாகவும் அனுபவத்தின் வழியாகவும் வெளிப்படுத்தும்.`,`காரகர் முதன்மை ஸ்தானத்திலேயே இருப்பதால் இந்தப் பகுதியில் பலன் தாமதித்து முதிர்ச்சியுடன் வரும் என்பது பாரம்பரியக் கருத்து.`]));
  if(p.sb!=null)o.push(X.pick('ks'+k,[`கிரக பல அளவில் ${PN(k)} ${p.sb}% என்ற நிலையில் உள்ளார்; ${p.sb>=60?'இது அவரது பலனை நம்பகமாக வெளிப்படுத்தும் அளவு':p.sb>=45?'இது நடுத்தர ஆற்றலைக் காட்டுகிறது':'இது அவரது பலனுக்குக் கூடுதல் முயற்சி தேவை என்பதைக் காட்டுகிறது'}.`,`ஷட்பல மதிப்பீட்டில் ${PN(k)} ${p.sb}% பெறுகிறார்; ${p.sb>=60?'ஆகவே அவரது காரகப் பலன் தெளிவாகவே தெரியும்':p.sb>=45?'ஆகவே அவரது பலன் சமநிலையில் வரும்':'ஆகவே அவரது காரகப் பலனை முயற்சியால் தூண்டிவிட வேண்டியிருக்கும்'}.`]));
  paras.push(o.join(' '))}
 return {id:'karaka',title:'காரகர் ஆய்வு',paragraphs:paras}}
function sectionVarga(X){const {M,dom}=X,b=B(),Tm=T(),[n,dh]=dom.v,vg=varga(M,n),vh=vg.H[dh],vl=vg.P[vh.lord],paras=[];
 const L=M.H[dom.h[0]].lord,lv=vg.P[L];
 paras.push(X.pick('v1',[`${VNAME[n]} என்பது ${VMEAN[n]} ஆகியவற்றின் நுண்ணிய வடிவம்; இதில் லக்னம் ${rasi(vg.lag)} ராசி.`,`${VMEAN[n]} பற்றிய ஆழமான படத்தைத் தரும் ${VNAME[n]} வர்க்கத்தில் லக்னம் ${rasi(vg.lag)} ஆக அமைகிறது.`])+' '+X.pick('v2',[`இங்கு ${Tm.hNom(dh)} ${rasi(vh.sign)} ராசியில் வருகிறது; அதன் அதிபதி ${PN(vh.lord)} ${Tm.hLoc(vl.house)} ${Tm.RASI_LOC[vl.sign]} (${vl.dig.label}) நிற்கிறார்.`,`இந்த வர்க்கத்தில் ${Tm.hGen(dh)} அதிபதி ${PN(vh.lord)}; அவர் ${Tm.hLoc(vl.house)} ${Tm.RASI_LOC[vl.sign]} (${vl.dig.label}) இருக்கிறார்.`])+(vh.occ.length?' '+`அந்த ஸ்தானத்தில் ${Tm.planetsTa(vh.occ)} இருப்பது ${vh.occ.some(q=>isBenefic(M,q))?'ஆதரவை அதிகரிக்கிறது':'சற்று அழுத்தத்தைச் சேர்க்கிறது'}.`:''));
 const good=vl.dig.score>=0.7&&(!DUS.includes(vl.house)||X.dus),weak=vl.dig.score<0||(DUS.includes(vl.house)&&!X.dus);
 paras.push(`ராசி ஜாதகத்தின் முதன்மை அதிபதி ${PN(L)} இந்த வர்க்கத்தில் ${Tm.hLoc(lv.house)} ${Tm.RASI_LOC[lv.sign]} (${lv.dig.label}) உள்ளார். `+X.pick('v3',good?['ஆகவே ராசி ஜாதகம் காட்டும் பலனை இந்த வர்க்கமும் உறுதிப்படுத்துகிறது.','இதனால் ராசி ஜாதக வாக்குறுதிக்கு வர்க்க ஜாதக ஆதரவும் கிடைக்கிறது.']:weak?['ஆகவே ராசி ஜாதகம் காட்டும் வாக்குறுதியை இந்த வர்க்கம் முழுமையாக உறுதிப்படுத்தவில்லை; முயற்சியும் சரியான காலத் தேர்வும் அதை ஈடுசெய்யும்.','இதனால் இந்த வர்க்கத்தின் ஆதரவு மட்டுப்படுகிறது; பலனை அடைய திட்டமிட்ட உழைப்பு தேவைப்படும்.']:['ஆகவே வர்க்க ஜாதகம் ராசி ஜாதகத்தை முழுமையாக ஆதரிக்கவும் இல்லை, மறுக்கவும் இல்லை; நடுநிலைச் சான்றாகவே கொள்ளலாம்.','இதனால் இந்த வர்க்கம் ஓரளவு ஆதரவை மட்டுமே தருகிறது; முடிவு மற்ற அம்சங்களையும் சார்ந்தது.']));
 return {id:'varga',title:`${VNAME[n]} — வர்க்க உறுதிப்பாடு`,paragraphs:paras}}
function sectionYogas(X){const {M,dom}=X,b=B(),Tm=T(),ys=relevantYogas(M,dom),paras=[];
 if(!ys.length)paras.push(X.pick('y0',[`${dom.n} பகுதியை நேரடியாக உயர்த்தும் தனி யோகம் இந்த ஜாதகத்தில் தெளிவாக அமையவில்லை; ஆகவே பலன் தசா-புக்தி காலத்தையும் உங்கள் முயற்சியையும் அதிகம் சார்ந்தது.`,`இந்தப் பகுதிக்கு என்று தனிப்பட்ட யோக அமைப்பு எதுவும் இல்லை; அதனால் வெற்றி கிரகங்களின் காலத் தொடர்பையும் தொடர் உழைப்பையும் பொறுத்தது.`]));
 for(const y of ys){const t=fill(b.YOGA[y.id],dom);let s=`${b.YOGA_NAME[y.id]} (${Tm.planetsTa(y.planets)}): ${t}.`;
  if(y.muted)s+=' '+X.pick('ym'+y.id,['எனினும் மறைவு ஸ்தானம் அல்லது நீச நிலையால் இது முழு வலிமையுடன் செயல்படாமல் மட்டுப்படுகிறது.','ஆனால் இந்த அமைப்பு பலவீனமான இடத்தில் இருப்பதால் இதன் பலன் குறைந்த அளவிலேயே வெளிப்படும்.']);
  if(y.combust)s+=' '+'புதன் அஸ்தங்கம் பெற்றிருப்பதால் இந்த யோகத்தின் வெளிப்பாடு சற்று மங்கலாகவே இருக்கும்.';
  paras.push(s)}
 return {id:'yogas',title:'இந்தப் பகுதியைப் பாதிக்கும் யோகங்கள்',paragraphs:paras}}
NS.engine=NS.engine||{};
Object.assign(NS.engine,{_h:{mkX,lordPara,occPara,sectionPrimary,sectionSecondary,sectionKaraka,sectionVarga,sectionYogas,lordScore,aspNo,vsign,varga,VNAME,VMEAN,isBenefic,actKind,posScore,bandIdx,domPm,evaluate,relevantYogas,involved,hOf,signOfHouse,fill,mod,KEYS,UPACH,DUS,GOOD_H,moonBright}});
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
