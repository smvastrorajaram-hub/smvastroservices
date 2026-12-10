/* SMV ASTRO - Deep prediction engine : assembly (summary, guidance, reliability), public API and renderers. */
(function(root){'use strict';
const NS=root.SMVDeep=root.SMVDeep||{};
const C=()=>NS.core,T=()=>NS.common,B=()=>NS.bank,H=()=>NS.engine._h,TM=()=>NS.timing,DM=()=>NS.domains;
const mod=(a,b)=>((a%b)+b)%b;
const PN=(k,f)=>T().planet(k,f);
const rasi=s=>C().RASI[s];
const dot=s=>{s=String(s).trim();return /[.!?]$/.test(s)?s:s+'.'};
const PROB=['debt','legal','turning'];
const PROB_BAND=['{n} பகுதியில் சிக்கல் வந்தாலும் அதைக் கையாளும் ஜாதக ஆற்றல் மிக வலிமையாக உள்ளது.','{n} விஷயத்தில் சவால்களைக் கையாளும் வலிமை நல்ல நிலையில் உள்ளது.','{n} விஷயத்தில் சவால்களைக் கையாளும் திறன் நடுத்தரமாக உள்ளது; திட்டமிடல் அதை உயர்த்தும்.','{n} விஷயத்தில் அழுத்தம் அதிகமாகத் தோன்றக்கூடிய ஜாதகம் இது; முன்னெச்சரிக்கையும் நிபுணர் ஆலோசனையும் பயன் தரும்.'];
const REM={Su:'சூரியனின் காரகம் வலுப்பெற காலை நேரத் தொடர் ஒழுக்கம், பெரியோருடன் நல்லுறவு, நேர்மையான பொறுப்பேற்பு ஆகியவை உதவும்; பாரம்பரியமாக ஞாயிறன்று சூரிய வழிபாடு செய்வார்கள்',Mo:'சந்திரனின் காரகம் வலுப்பெற நிறைந்த உறக்கம், தாயுடன் நேரம், இயற்கைச் சூழல் ஆகியவை உதவும்; பாரம்பரியமாக திங்களன்று அம்மன் வழிபாடு செய்வார்கள்',Ma:'செவ்வாயின் காரகம் வலுப்பெற ஒழுங்கான உடற்பயிற்சி, கோபக் கட்டுப்பாடு, உடன்பிறப்பு ஆதரவு ஆகியவை உதவும்; பாரம்பரியமாக செவ்வாய்க்கிழமை முருகன் வழிபாடு செய்வார்கள்',Me:'புதனின் காரகம் வலுப்பெற தொடர் வாசிப்பு, கணக்குத் துல்லியம், தெளிவான பேச்சு ஆகியவை உதவும்; பாரம்பரியமாக புதன்கிழமை பெருமாள் வழிபாடு செய்வார்கள்',Ju:'குருவின் காரகம் வலுப்பெற ஆசிரியர் மற்றும் பெரியோர் வழிகாட்டல், தானம், கற்றல் ஆகியவை உதவும்; பாரம்பரியமாக வியாழக்கிழமை குரு வழிபாடு செய்வார்கள்',Ve:'சுக்கிரனின் காரகம் வலுப்பெற இனிய உறவுப் பராமரிப்பு, தூய்மை, கலை நாட்டம், பெண்களுக்கு மரியாதை ஆகியவை உதவும்; பாரம்பரியமாக வெள்ளிக்கிழமை லட்சுமி வழிபாடு செய்வார்கள்',Sa:'சனியின் காரகம் வலுப்பெற நேரம் தவறாமை, உழைப்பாளிகளுக்கும் முதியோருக்கும் உதவுதல், ஒழுங்கான பணிப் பழக்கம் ஆகியவை உதவும்; பாரம்பரியமாக சனிக்கிழமை பெருமாள் அல்லது ஆஞ்சநேயர் வழிபாடு செய்வார்கள்',Ra:'ராகுவின் காரகம் சமநிலையில் இருக்கக் குறுக்கு வழிகளையும் அளவு மீறிய திரை நேரத்தையும் தவிர்த்தல், ஆவண நேர்மை ஆகியவை உதவும்; பாரம்பரியமாக துர்க்கை வழிபாடு செய்வார்கள்',Ke:'கேதுவின் காரகம் சமநிலையில் இருக்கத் தினசரி தியானம், தேவையற்றதை விடுதல், ஆன்மிக ஆர்வம் ஆகியவை உதவும்; பாரம்பரியமாக விநாயகர் வழிபாடு செய்வார்கள்'};

function sectionSummary(X,cv,ws){const {M,dom,ev}=X,Tm=T(),b=B(),h=dom.h[0],sg=M.H[h].sign,L=M.H[h].lord,p=M.P[L],paras=[];
 paras.push(X.pick('s1',[`உங்கள் ஜாதகத்தில் ${rasi(M.lagSign)} லக்னத்திலிருந்து ${dom.n} பகுதியை முதன்மையாகக் காட்டும் ஸ்தானம் ${Tm.hNom(h)} (${rasi(sg)}); அதன் அதிபதி ${PN(L)} ${Tm.hLoc(p.house)} ${Tm.RASI_LOC[p.sign]} (${p.dig.label}) நிற்கிறார்.`,`${rasi(M.lagSign)} லக்னக்காரரான உங்களுக்கு ${dom.n} விஷயங்களை ${Tm.hNom(h)} (${rasi(sg)} ராசி) காட்டுகிறது; அதன் அதிபதி ${PN(L)} ${Tm.hLoc(p.house)} ${Tm.RASI_LOC[p.sign]} (${p.dig.label}) இருக்கிறார்.`])+(dom.h.length>1?' '+`இதனுடன் ${dom.h.slice(1).map(x=>Tm.hNom(x)).join(', ')} ஆகியவையும் முக்கிய ஸ்தானங்களாகக் கணக்கில் கொள்ளப்படுகின்றன.`:''));
 paras.push(PROB.includes(dom.id)?X.pick('s2',PROB_BAND[ev.band]?[PROB_BAND[ev.band]]:[]):X.pick('s2',b.BAND[ev.band][1]));
 const sup=ev.rows.filter(r=>r.pos).slice(0,3).map(r=>r.text),cau=ev.rows.filter(r=>!r.pos).slice(0,3).map(r=>r.text);
 paras.push(`${sup.length?'பலம் சேர்ப்பவை: '+sup.join('; ')+'.':'குறிப்பிடத்தக்க தனிப் பலக் காரணிகள் குறைவு.'} ${cau.length?'கவனிக்க வேண்டியவை: '+cau.join('; ')+'.':'குறிப்பிடத்தக்க தடைக் காரணிகள் எதுவும் இல்லை.'}`);
 const ref=M.refMs;let hl=null;
 if(cv&&cv.windows&&cv.windows.length){const t=cv.windows.find(x=>x.end>ref);if(t)hl=`${Tm.span(Math.max(t.start,ref),t.end,'full')} (${PN(t.md)} தசை, ${PN(t.ad)} புக்தி) தசா ஆதரவும் இரட்டைக் கோச்சாரமும் இணையும் காலம்`}
 if(!hl&&ws&&ws.windows){const t=ws.windows.find(x=>x.cls==='peak'&&x.end>ref);if(t)hl=`${Tm.span(Math.max(t.start,ref),t.end,'full')} (${PN(t.md)} தசை, ${PN(t.ad)} புக்தி) புக்தி ஆதரவு உச்சமாகும் காலம்`}
 if(hl)paras.push(X.pick('s4',[`காலக் கணிப்பின் சுருக்கம்: ${dom.n} தொடர்பான நகர்வுகளுக்கு அடுத்த ஆண்டுகளில் மிகச் சாதகமாகத் தெரியும் கட்டம் ${hl}.`,`அடுத்து வரும் ஆண்டுகளைப் பார்த்தால், ${dom.n} சார்ந்த முக்கிய முடிவுகளுக்கு ${hl} முன்னிலை பெறுகிறது.`]));
 else paras.push(X.pick('s5',[`காலக் கணிப்பின் சுருக்கம்: அடுத்த ஆண்டுகளில் ${dom.n} தொடர்பாகத் தனித்து உச்சம் பெறும் கட்டம் தெளிவாக இல்லை; படிப்படியான முன்னேற்றமே இங்கே இயல்பான வழி.`,`அடுத்து வரும் ஆண்டுகளில் ${dom.n} தொடர்பாகத் திடீர் உச்சக் கட்டம் எதுவும் தெரியவில்லை; நிலையான முயற்சியே பலன் தரும்.`]));
 return {id:'summary',title:`${dom.ta} — ஜாதகச் சுருக்கம்`,paragraphs:paras}}
function weakest(X){const {M,dom}=X,ks=new Set([...dom.h.map(h=>M.H[h].lord),...dom.k]);let w=null,ws=9;
 for(const k of ks){const p=M.P[k];if(k==='Ra'||k==='Ke')continue;const s=p.dig.score+((p.sb!=null?p.sb:50)-50)/50+(p.comb?-0.5:0);if(s<ws){ws=s;w=k}}return w}
function sectionGuidance(X,conv,ws){const {M,dom,ev}=X,Tm=T(),paras=[];
 const sup=ev.rows.filter(r=>r.pos).slice(0,2).map(r=>r.text),cau=ev.rows.filter(r=>!r.pos).slice(0,2).map(r=>r.text);
 paras.push(X.pick('g1',[`${sup.length?sup.join(' மற்றும் ')+' என்பவை இந்தப் பகுதியின் முதன்மைப் பலங்கள்; ':''}இவற்றைச் சார்ந்து ${dom.good[0]}, ${dom.good[1]} போன்றவற்றை முன்னெடுப்பது ஜாதகத்துடன் இணங்கிச் செல்லும் வழி.`,`${dom.good[2]}, ${dom.good[3]} ஆகியவற்றில் ஈடுபடுவது ஜாதகம் ஆதரிக்கும் திசையாகும்${sup.length?'; '+sup[0]+' அதற்குத் துணையாக உள்ளது':''}.`]));
 paras.push(X.pick('g2',[`${cau.length?cau.join(' மற்றும் ')+' என்ற காரணிகள் இங்கே மெதுவான இடங்கள்; ':''}எனவே ${dom.care[0]}, ${dom.care[1]} ஆகியவற்றைத் தவிர்ப்பது பாதுகாப்பு.`,`${dom.care[2]}, ${dom.care[3]} போன்ற தவறுகளில் கவனமாக இருந்தால் ஜாதகத்தின் பலவீனப் பகுதிகள் பெரிய இழப்பாக மாறாது.`]));
 if(conv&&conv.windows&&conv.windows.length){const t=conv.windows.find(x=>x.end>M.refMs);if(t)paras.push(X.pick('g3',[`முக்கிய முடிவுக்கான அடுத்த தெளிவான ஆதரவுக் காலம் ${Tm.span(Math.max(t.start,M.refMs),t.end,'full')}; அதற்கு முன் ஆவணம், நிதி, ஆலோசனை ஆகியவற்றைத் தயார் நிலையில் வைத்திருப்பது நல்லது.`,`${Tm.span(Math.max(t.start,M.refMs),t.end,'full')} என்ற காலம் தசா மற்றும் கோச்சார ஆதரவு சேரும் நேரம்; முன்கூட்டியே தயாரிப்பவர்களுக்கே அது முழுப் பலன் தரும்.`]))}
 const w=weakest(X);if(w)paras.push(`மிகக் குறைந்த ஆதரவுடன் இருக்கும் கிரகம் ${PN(w)}; ${REM[w]}. இவை நம்பிக்கை சார்ந்த துணைச் செயல்கள்; பலனை உறுதி செய்யும் வாக்குறுதி அல்ல.`);
 if(dom.id==='mind'||dom.id==='health')paras.push('மனச் சோர்வு, தொடர் கவலை அல்லது உடல் அறிகுறிகள் நீடித்தால் தகுதியான மருத்துவ அல்லது மன நல நிபுணரை அணுகுவது முதன்மையான வழி; ஜாதகம் அதற்கு மாற்றாகாது.');
 return {id:'guidance',title:'வழிகாட்டுதல்',paragraphs:paras}}
function sectionReliability(X){const {M,dom}=X,Tm=T(),[n]=dom.v,vn=H().VNAME[n],part=30/n,r=mod(M.lagLon,part),minutes=Math.round(Math.min(r,part-r)*4),lag=Math.round(M.sens[0].minutes);
 return {id:'reliability',title:'கணிப்பின் நம்பகத்தன்மை',paragraphs:[`இந்த ஆய்வு ராசி ஜாதகம், ${vn} வர்க்கம், அஷ்டகவர்க்கம், கிரக பலம், விம்சோத்தரி தசை-புக்தி-அந்தரம், இரட்டைக் கோச்சாரம் ஆகியவற்றை ஒன்றாகக் கூட்டிக் கணிக்கப்பட்டது; ஒவ்வொரு அம்சத்தின் எடையும் உங்கள் ஜாதகத்தின் உண்மையான கிரக நிலைகளிலிருந்தே எடுக்கப்பட்டுள்ளது.`,`உங்கள் லக்னம் அருகிலுள்ள ராசி எல்லையிலிருந்து சுமார் ${lag} நிமிடம் தொலைவில் உள்ளது; ${vn} லக்னம் மாறும் எல்லை சுமார் ${minutes} நிமிடத்தில் உள்ளது. ${minutes<12?'ஆகவே பிறந்த நேரம் சில நிமிடம் வேறுபட்டிருந்தால் இந்த வர்க்கம் சார்ந்த முடிவுகள் மாறக்கூடும்; துல்லிய நேரத்தை உறுதிசெய்து பார்ப்பது நல்லது.':'ஆகவே பிறந்த நேரத்தில் சிறு பிழை இருந்தாலும் இந்தக் கணிப்பின் அடிப்படை நிலைத்து நிற்கும்.'}`,`ஜோதிடம் வாழ்க்கையின் போக்கையும் வாய்ப்பையும் காட்டும் வழிகாட்டி; மருத்துவம், சட்டம், நிதி போன்ற முக்கிய முடிவுகளில் தகுதியான நிபுணர் ஆலோசனையையும் சேர்த்துக்கொள்ளுங்கள்.`]}}

function predict(chart,id,opts){opts=opts||{};const dom=DM().byId[id];if(!dom)throw new Error('unknown area '+id);
 const M=opts.model||C().buildModel(chart,{refMs:opts.refMs,name:opts.name});
 const N=opts.narrator||new (T().Narrator)((opts.seed||(M.name||'')+'|'+M.birthMs)+'|'+id);
 const X=H().mkX(M,dom,N,opts),years=opts.years||10;
 const ws=TM().windowSections(X,years),dt=TM().doubleTransit(X,years),cv=TM().convergence(X,years,ws,dt);
 const sections=[sectionSummary(X,cv,ws)];
 const push=s=>{if(s&&s.paragraphs&&s.paragraphs.length)sections.push(s)};
 const classic=id==='career'&&NS.career&&NS.career.natalSections&&opts.classicCareer!==false;let nat=null;
 if(classic){nat=NS.career.natalSections(M,N);sections.length=0;for(const s of nat.sections){sections.push({id:s.id,title:s.title,paragraphs:s.paragraphs})}}
 else{push(H().sectionPrimary(X));push(H().sectionSecondary(X));push(H().sectionKaraka(X));push(H().sectionVarga(X));
 const hk=dom.hook&&NS.hooks.HOOKS[dom.hook];if(hk)push(hk(X));
 push(H().sectionYogas(X));}
 push(TM().mdSections(X));push(TM().currentSection(X));
 push(ws);push(dt);push(cv);
 push(TM().transitSection(X,years));
 if(classic){const g=NS.career.guidance(M,N,nat),rl=NS.career.reliability(M,N);const gs=sectionGuidance(X,cv,ws);push({id:'guidance',title:'வழிகாட்டுதல்',paragraphs:[...g,...gs.paragraphs.slice(2,3)]});push({id:'reliability',title:'கணிப்பின் நம்பகத்தன்மை',paragraphs:rl})}
 else{push(sectionGuidance(X,cv,ws));push(sectionReliability(X))}
 const paragraphs=sections.flatMap(s=>s.paragraphs);
 const bandName=classic&&nat&&nat.band?nat.band.split(';')[0]:B().BAND[X.ev.band][0];
 return {id,title:dom.ta,noun:dom.n,band:bandName,bandIdx:X.ev.band,score:classic&&nat&&nat.strength?+nat.strength.score.toFixed(2):X.ev.score,evidence:X.ev.rows.slice(0,14),sections,audit:T().audit(paragraphs),
  meta:{lagna:rasi(M.lagSign),moon:rasi(M.P.Mo.sign),nakshatra:M.P.Mo.nak,refMs:M.refMs,name:M.name}}}
function predictAll(chart,opts){opts=opts||{};const M=opts.model||C().buildModel(chart,{refMs:opts.refMs,name:opts.name});
 const N=opts.shareNarrator===false?null:new (T().Narrator)((opts.seed||(M.name||'')+'|'+M.birthMs)+'|all');
 const ids=opts.areas||DM().ids,areas={};
 for(const id of ids)areas[id]=predict(chart,id,Object.assign({},opts,{model:M,narrator:N||undefined}));
 return {areas,order:ids,model:M}}

/* ---------- renderers ---------- */
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function renderMarkdown(rep,o){
 o=o||{};
 const EN=o.translate&&root.SMVDeepEnglish,area=rep.id;
 const tr=s=>EN?EN.translate(s,area):String(s==null?'':s);
 const title=o.title||(EN&&EN.titles[area])||rep.title;
 const meta=EN?EN.translate(rep.meta.lagna,area)+' Ascendant · '+EN.translate(rep.meta.moon,area)+' Moon Sign · '+EN.translate(rep.meta.nakshatra,area)+' Nakshatra':rep.meta.lagna+' லக்னம் · '+rep.meta.moon+' ராசி · '+rep.meta.nakshatra+' நட்சத்திரம்';
 const band=tr(rep.band);
 const out=['# '+title+(EN?' — In-depth Horoscope Predictions':' — ஆழ்ந்த ஜாதகப் பலன்கள்'),' *'+meta+' · '+(EN?'Support level: ':'வலிமை நிலை: ')+band+'*',''];
 for(const s of rep.sections){out.push('## '+(EN?(EN.sections[s.id]||tr(s.title)):s.title),'');for(const p of s.paragraphs)out.push(tr(p),'')}
 if(o.includeEvidence!==false){out.push('## '+(EN?'Calculation Evidence':'கணக்கீட்டுக் காரணிகள்'),'');for(const row of rep.evidence||[])out.push(tr(row.label)+': '+(row.w>0?'+':'')+row.w)}
 return out.join('\\n')
}
function renderHTML(rep,o){
 o=o||{};
 const EN=o.translate&&root.SMVDeepEnglish,area=rep.id;
 const tr=s=>EN?EN.translate(s,area):String(s==null?'':s);
 const prefix=String(o.idPrefix||'').replace(/[^a-z0-9_-]/gi,'-');
 const title=o.title||(EN&&EN.titles[area])||rep.title;
 const meta=EN?EN.translate(rep.meta.lagna,area)+' Ascendant · '+EN.translate(rep.meta.moon,area)+' Moon Sign · '+EN.translate(rep.meta.nakshatra,area)+' Nakshatra':rep.meta.lagna+' லக்னம் · '+rep.meta.moon+' ராசி · '+rep.meta.nakshatra+' நட்சத்திரம்';
 const bandLabel=o.bandLabel||(EN?'Support level:':'ஜாதக ஆதரவு நிலை:');
 const bandText=o.bandText||tr(rep.band);
 const evidenceTitle=o.evidenceTitle||(EN?'Calculation Evidence':'கணக்கீட்டுக் காரணிகள்');
 const body=rep.sections.map(s=>{
  const sectionTitle=(o.sectionTitles&&o.sectionTitles[s.id])||(EN&&EN.sections[s.id])||tr(s.title);
  return '<section class="smv-deep-section" id="smv-deep-'+esc(prefix)+esc(s.id)+'"><h4>'+esc(sectionTitle)+'</h4>'+s.paragraphs.map(p=>'<p>'+esc(tr(p))+'</p>').join('')+'</section>';
 }).join('');
 const ev=(rep.evidence||[]).map(r=>'<tr class="'+(r.pos?'pos':'neg')+'"><td>'+esc(tr(r.label))+'</td><td>'+(r.w>0?'+':'')+esc(r.w)+'</td></tr>').join('');
 return '<article class="smv-deep"><header class="smv-deep-report-head"><h3>'+esc(title)+'</h3><p class="meta">'+esc(meta)+'</p><p class="band">'+esc(bandLabel)+' <b>'+esc(bandText)+'</b></p></header>'+body+(o.evidence===false?'':'<section class="smv-deep-section smv-deep-evidence" id="smv-deep-'+esc(prefix)+'evidence"><h4>'+esc(evidenceTitle)+'</h4><table>'+ev+'</table></section>')+'</article>';
}
NS.engine.predict=predict;NS.engine.predictAll=predictAll;NS.engine.renderMarkdown=renderMarkdown;NS.engine.renderHTML=renderHTML;NS.engine.areas=()=>DM().list.map(d=>({id:d.id,title:d.ta}));
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
