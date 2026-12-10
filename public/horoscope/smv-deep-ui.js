/* SMV ASTRO - Deep prediction engine : on-demand UI for the horoscope page.
   Loads the engine files lazily (nothing is fetched until the customer opens the panel), then renders the chosen life-area reading.
   Chart source: #tamilHoroscopeResult.__smvBirthChart (set by horoscope.js) or window.__smvLastFullReport.chart. */
(function(){'use strict';
const FILES=['smv-deep-core.js','smv-deep-common.js','smv-deep-career-bank.js','smv-deep-career.js','smv-deep-career-timing.js','smv-deep-ingress.js','smv-deep-bank.js','smv-deep-domains.js','smv-deep-engine.js','smv-deep-hooks.js','smv-deep-timing.js','smv-deep-predict.js','smv-deep-english.js'];
const cs=document.currentScript,BASE=cs&&cs.src?cs.src.replace(/[^\/]*$/,''):'./',VER=(cs&&cs.src.split('?')[1])||'';
const GROUPS=[['தொழில் & பொருளாதாரம்',['career','jobchange','govjob','business','tech','medprof','politics','teaching','arts','skills','finance','invest','expense','debt','agri']],['திருமணம் & உறவுகள்',['marriage','spouse','love','children','family','parents','father','mother','siblings','friends']],['கல்வி',['education','highered','exams']],['சொத்து & வசதி',['property','vehicle','inherit']],['உடல் & மனம்',['health','mind','personality']],['பயணம், பாக்கியம் & ஆன்மிகம்',['travel','foreign','status','fortune','spiritual','turning','legal','doshas','later']]];
let loading=null;
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src+(VER?'?'+VER:'');s.async=false;s.onload=res;s.onerror=()=>rej(new Error('load failed: '+src));document.head.appendChild(s)})}
function ensure(){if(window.SMVDeep&&window.SMVDeep.engine&&window.SMVDeep.engine.predict&&window.SMVDeepEnglish&&window.SMVDeepEnglish.build)return Promise.resolve();if(loading)return loading;
 loading=FILES.reduce((p,f)=>p.then(()=>loadScript(BASE+f)),Promise.resolve()).catch(e=>{loading=null;throw e});return loading}
function getChart(box){const chart=box&&box.__smvBirthChart;return chart&&Array.isArray(chart.planets)&&chart.lagna?chart:null}
function getGender(box){const field=box?.id==='englishHoroscopeResult'?'englishBirthGender':'tamilBirthGender';const r=document.querySelector('input[name="'+field+'"]:checked');return r?(r.value==='female'?'F':'M'):undefined}
function isEnglish(box,language){
 if(language==='en'||language==='english')return true;
 if(language==='ta'||language==='tamil')return false;
 if(box?.id==='englishHoroscopeResult')return true;
 const pageLang=String(document.documentElement.lang||'').toLowerCase();
 if(pageLang)return pageLang.startsWith('en');
 return box?.dataset?.resultLanguage==='en'||box?.dataset?.generationLanguage==='en';
}
const TITLES_EN={career:'Career & Employment',jobchange:'Job Change & Relocation',skills:'Skills & Talents',turning:'Life Turning Points',business:'Business & Self-Employment',finance:'Money, Income & Savings',marriage:'Marriage',children:'Children & Childbirth',education:'Education',property:'Property & Real Estate',debt:'Debt & Financial Pressure',health:'Health',family:'Family',parents:'Parents',siblings:'Siblings',travel:'Travel',status:'Social Standing',fortune:'Luck & Fortune',spiritual:'Spirituality',foreign:'Foreign Residence',govjob:'Government Job & Authority',love:'Love & Relationships',spouse:'Spouse Characteristics',highered:'Higher Education & Research',exams:'Competitive Examinations',invest:'Investments & Speculation',inherit:'Ancestral Property & Inheritance',vehicle:'Vehicles',legal:'Legal Matters & Litigation',mind:'Mental Well-being',expense:'Expenses & Savings',friends:'Friends & Social Network',politics:'Politics & Public Life',arts:'Arts & Creativity',teaching:'Teaching, Writing & Speaking',tech:'Technology & IT',medprof:'Medicine & Healthcare',agri:'Agriculture & Land',later:'Later Life & Retirement',personality:'Personality & Character',doshas:'Dosha Analysis',father:'Father',mother:'Mother'};
const TITLES_TA={career:'தொழில் & வேலை',jobchange:'வேலை மாற்றம் & இடமாற்றம்',skills:'திறன் & தனித்திறமை',turning:'வாழ்க்கைத் திருப்பங்கள்',business:'வியாபாரம் & சுயதொழில்',finance:'பணம், வருமானம் & சேமிப்பு',marriage:'திருமணம்',children:'குழந்தைப் பேறு',education:'கல்வி',property:'வீடு, நிலம் & சொத்து',debt:'கடன் & நிதி அழுத்தம்',health:'உடல்நலம்',family:'குடும்பம்',parents:'பெற்றோர்',siblings:'சகோதர சகோதரிகள்',travel:'பயணம்',status:'சமூக அந்தஸ்து',fortune:'அதிர்ஷ்டம் & பாக்கியம்',spiritual:'ஆன்மிகம்',foreign:'வெளிநாட்டு வாழ்க்கை',govjob:'அரசு வேலை & அதிகாரப் பதவி',love:'காதல் & உறவு',spouse:'வாழ்க்கைத் துணையின் இயல்பு',highered:'உயர்கல்வி & ஆராய்ச்சி',exams:'போட்டித் தேர்வு',invest:'முதலீடு & ஊக வணிகம்',inherit:'பூர்வீகச் சொத்து & வாரிசு',vehicle:'வாகனம்',legal:'வழக்கு & சட்டம்',mind:'மனநிலை & நிம்மதி',expense:'செலவு & சேமிப்பு',friends:'நட்பு & சமூகத் தொடர்பு',politics:'அரசியல் & பொது வாழ்வு',arts:'கலை & படைப்பாற்றல்',teaching:'ஆசிரியம், எழுத்து & பேச்சு',tech:'தொழில்நுட்பம் & ஐ.டி',medprof:'மருத்துவம் & சிகிச்சைத் துறை',agri:'விவசாயம் & நிலம்',later:'முதிர்வாழ்வு & ஓய்வு',personality:'ஆளுமை & குணநலன்',doshas:'தோஷ ஆய்வு',father:'தந்தை',mother:'தாய்'};
const AREA_IDS=GROUPS.flatMap(group=>group[1]);
if(AREA_IDS.length!==43||new Set(AREA_IDS).size!==43)throw new Error('Deep prediction area list must contain 43 unique areas.');
function areaTitle(areaId,english){
 return english?(window.SMVDeepEnglish?.titles?.[areaId]||TITLES_EN[areaId]||areaId):(TITLES_TA[areaId]||areaId);
}
function css(){
 if(document.getElementById('smv-deep-style'))return;
 const st=document.createElement('style');st.id='smv-deep-style';
 st.textContent=
  "#smvDeepPredictions{margin:10px 0;padding:0;border:0;background:transparent;color:#302820}\n"+
  "#smvDeepPredictions>h2{margin:0 0 8px;padding:0;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;color:#493726!important;font-size:1.12rem;line-height:1.4}\n"+
  "#smvDeepPredictions .sub{margin:0 0 10px;padding:0;background:transparent;border:0;font-size:.92rem;line-height:1.6;color:#514638}\n"+
  "#smvDeepPredictions .smv-deep-status{margin:7px 0 14px;padding:0;font-size:.84rem;color:#6b6257}\n"+
  "#smvDeepPredictions .smv-deep-areas{display:block;margin:0;padding:0;border:0;background:transparent}\n"+
  "#smvDeepPredictions .smv-deep-area{display:block;margin:0 0 22px;padding:0;border:0!important;border-radius:0!important;background:transparent!important;color:inherit;overflow:visible}\n"+
  "#smvDeepPredictions .smv-deep-area-body{display:block;margin:0;padding:0;border:0;background:transparent}\n"+
  "#smvDeepPredictions .smv-deep-area-pending{margin:8px 0;color:#655b50;font-weight:600}\n"+
  ".smv-deep{display:block;margin:0;padding:0;border:0;background:transparent;color:inherit}\n"+
  ".smv-deep-report-head{display:block;margin:0 0 12px;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;color:inherit;box-shadow:none!important}\n"+
  ".smv-deep-report-head h3{margin:0 0 5px;padding:0;background:transparent;border:0;color:#bd245f!important;font-size:1.12rem;line-height:1.4}\n"+
  ".smv-deep .meta,.smv-deep .band{margin:4px 0;padding:0;background:transparent;border:0;font-size:.9rem;line-height:1.55;color:#514638}\n"+
  ".smv-deep-section{display:block;margin:12px 0;padding:0;border:0!important;border-radius:0!important;background:transparent!important;color:inherit}\n"+
  ".smv-deep-section h4{margin:0 0 5px;padding:0;background:transparent!important;border:0!important;border-radius:0!important;color:#493726!important;font-size:1rem;line-height:1.45}\n"+
  ".smv-deep-section p{margin:6px 0;padding:0;background:transparent;border:0;line-height:1.75;text-align:left;color:#3e3932}\n"+
  ".smv-deep table{width:100%;border-collapse:collapse;font-size:.88rem;background:transparent}\n"+
  ".smv-deep td{padding:4px 6px;border-bottom:1px solid rgba(0,0,0,.08)}\n"+
  ".smv-deep tr.pos td:last-child{color:#1b6e2a}.smv-deep tr.neg td:last-child{color:#a32424}\n"+
  "@media(prefers-color-scheme:dark){#smvDeepPredictions,#smvDeepPredictions .sub,.smv-deep,.smv-deep .meta,.smv-deep .band,.smv-deep-section p{color:#eee6da}#smvDeepPredictions>h2,.smv-deep-report-head h3,.smv-deep-section h4{color:#f1d5a4!important}}";
 document.head.appendChild(st);
}
function readLanguageLabel(english){
 return english?'Preparing all 43 detailed predictions…':'43 துறைகளின் விரிவான பலன்களும் தயாராகின்றன…';
}
function yieldToBrowser(){return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));}
function reportElement(doc,report,english){
 const output=doc.createElement('div');output.className='smv-deep-area-output';
 output.innerHTML=window.SMVDeep.engine.renderHTML(report,{idPrefix:report.id+'-'});
 return output;
}
function renderAreaReport(state,areaId,report){
 const item=state.items.get(areaId);if(!item)return;
 item.body.replaceChildren(reportElement(document,report,state.isEnglish));
 item.node.dataset.smvAreaReady='1';
}
function buildAreasPanel(doc,language,order){
 const english=language==='en';order=order||AREA_IDS;
 const panel=doc.createElement('section');panel.id='smvDeepPredictions';
 const h=doc.createElement('h2');h.textContent=english?'In-depth Horoscope Predictions — All 43 Areas':'ஆழ்ந்த ஜாதகப் பலன்கள் — 43 துறைகள்';
 const sub=doc.createElement('p');sub.className='sub';sub.textContent=english
  ?'Detailed predictions based on planetary placements, divisional charts, Ashtakavarga, Dasha–Bhukti periods and transits.'
  :'கிரக நிலைகள், வர்க்கச் சக்கரங்கள், அஷ்டகவர்க்கம், தசா–புக்தி மற்றும் கோச்சார அடிப்படையில் 43 துறைகளுக்கான விரிவான பலன்கள்.';
 const status=doc.createElement('p');status.className='smv-deep-status';status.textContent=readLanguageLabel(english);
 const list=doc.createElement('div');list.className='smv-deep-areas';list.id='smvDeepAreas';
 for(const areaId of order){
  const node=doc.createElement('section');node.className='smv-deep-area';node.id='smv-deep-area-'+areaId;node.dataset.areaId=areaId;
  const body=doc.createElement('div');body.className='smv-deep-area-body';
  const pending=doc.createElement('p');pending.className='smv-deep-area-pending';pending.textContent=areaTitle(areaId,english)+' — '+(english?'Preparing…':'தயாராகிறது…');
  body.appendChild(pending);node.appendChild(body);list.appendChild(node);
 }
 panel.append(h,sub,status,list);return panel;
}
async function generateAllAreas(state){
 if(state.completed)return {order:AREA_IDS,areas:Object.fromEntries(state.reports)};
 if(state.allJob)return state.allJob;
 const runId=(state.runId||0)+1;state.runId=runId;
 const language=state.language;
 const job=(async()=>{
  await ensure();
  if(state.runId!==runId)return null;
  const chart=getChart(state.box);if(!chart)throw new Error('The birth chart is not available.');
  const nameId=state.box.id==='englishHoroscopeResult'?'englishAstroName':'tamilAstroName';
  const name=(document.getElementById(nameId)||{}).value||'',gender=getGender(state.box),refMs=state.refMs;
  const model=window.SMVDeep.core.buildModel(chart,{refMs,name});
  for(let index=0;index<AREA_IDS.length;index++){
   if(state.runId!==runId)return null;
   const areaId=AREA_IDS[index];
   const report=window.SMVDeep.engine.predict(chart,areaId,{model,name,gender,refMs,language});
   state.reports.set(areaId,report);
   renderAreaReport(state,areaId,report);
   state.status.textContent=(state.isEnglish?'Preparing predictions: ':'பலன்கள் தயாராகின்றன: ')+(index+1)+'/43';
   if(index<AREA_IDS.length-1){await yieldToBrowser();if(state.runId!==runId)return null;}
  }
  if(state.runId!==runId)return null;
  state.completed=true;
  state.status.textContent=state.isEnglish?'All 43 predictions are ready.':'43 துறைகளின் பலன்களும் தயாராகிவிட்டன.';
  return {order:AREA_IDS,areas:Object.fromEntries(state.reports)};
 })();
 state.allJob=job.catch(error=>{
  if(state.runId===runId){
   state.allJob=null;
   state.status.textContent=state.isEnglish?'Prediction generation failed: '+(error?.message||error):'பலன்களை உருவாக்குவதில் பிழை: '+(error?.message||error);
  }
  throw error;
 });
 return state.allJob;
}
function mount(rootId,language){
 const candidates=rootId?[rootId]:['tamilAdvancedAstrology','englishAdvancedAstrology'];
 for(const id of candidates){
  if(id!=='tamilAdvancedAstrology'&&id!=='englishAdvancedAstrology')continue;
  const root=document.getElementById(id),box=root?.closest('#tamilHoroscopeResult, #englishHoroscopeResult');
  const lifeSlot=root?.querySelector('.smv-advanced-part.life-predictions > .smv-advanced-part-content');
  if(!root||!box||!lifeSlot)continue;
  css();let sec=lifeSlot.querySelector('#smvDeepPredictions'),state=sec&&sec.__smvDeepState;
  if(sec&&!state){sec.remove();sec=null;}
  if(!sec){
   sec=buildAreasPanel(document,box.id==='englishHoroscopeResult'?'en':'ta',AREA_IDS);
   state={root,box,sec,items:new Map(),reports:new Map(),allJob:null,completed:false,isEnglish:false,language:'ta',configured:false,runId:0,status:sec.querySelector('.smv-deep-status'),refMs:Date.now(),setLanguage:null};
   for(const node of sec.querySelectorAll('.smv-deep-area')){
    const areaId=node.dataset.areaId,body=node.querySelector('.smv-deep-area-body');state.items.set(areaId,{node,body});
   }
   sec.__smvDeepState=state;
   const configure=lang=>{
    const english=isEnglish(box,lang),nextLanguage=english?'en':'ta';
    if(state.configured&&state.language===nextLanguage)return;
    const languageChanged=state.configured&&state.language!==nextLanguage;
    state.configured=true;state.isEnglish=english;state.language=nextLanguage;
    if(languageChanged){
     state.runId++;state.allJob=null;state.completed=false;state.reports.clear();
     for(const [areaId,item] of state.items){
      item.body.replaceChildren();
      const p=document.createElement('p');p.className='smv-deep-area-pending';
      p.textContent=areaTitle(areaId,english)+' — '+(english?'Preparing…':'தயாராகிறது…');
      item.body.appendChild(p);delete item.node.dataset.smvAreaReady;
     }
    }
    sec.querySelector('h2').textContent=english?'In-depth Horoscope Predictions — All 43 Areas':'ஆழ்ந்த ஜாதகப் பலன்கள் — 43 துறைகள்';
    sec.querySelector('.sub').textContent=english
     ?'Detailed predictions based on planetary placements, divisional charts, Ashtakavarga, Dasha–Bhukti periods and transits.'
     :'கிரக நிலைகள், வர்க்கச் சக்கரங்கள், அஷ்டகவர்க்கம், தசா–புக்தி மற்றும் கோச்சார அடிப்படையில் 43 துறைகளுக்கான விரிவான பலன்கள்.';
    for(const [areaId,item] of state.items){
     if(!state.reports.has(areaId)){const p=item.body.querySelector('.smv-deep-area-pending');if(p)p.textContent=areaTitle(areaId,english)+' — '+(english?'Preparing…':'தயாராகிறது…');}
    }
    if(!state.completed)state.status.textContent=readLanguageLabel(english);
    else state.status.textContent=english?'All 43 predictions are ready.':'43 துறைகளின் பலன்களும் தயாராகிவிட்டன.';
    if(languageChanged)generateAllAreas(state).catch(error=>console.error('[SMV deep] language render failed',error));
   };
   state.setLanguage=configure;lifeSlot.replaceChildren(sec);
  }
  const lang=language==='en'||language==='ta'?language:(box.dataset.resultLanguage||box.dataset.generationLanguage||(box.id==='englishHoroscopeResult'?'en':document.documentElement.lang||'ta'));
  state.setLanguage(lang);
  generateAllAreas(state).catch(error=>console.error('[SMV deep] all-area generation failed',error));
  return true;
 }
 return false;
}
async function createFullPredictionSnapshot(reportRoot,language){
 if(!reportRoot||!['tamilHoroscopeResult','englishHoroscopeResult'].includes(reportRoot.id))
  throw new Error('A valid Horoscope result is required to prepare all 43 predictions.');
 const rootId=reportRoot.id==='englishHoroscopeResult'?'englishAdvancedAstrology':'tamilAdvancedAstrology';
 const advancedRoot=reportRoot.querySelector('#'+rootId);
 const lifeSlot=advancedRoot?.querySelector('.smv-advanced-part.life-predictions > .smv-advanced-part-content');
 const chart=getChart(reportRoot);
 if(!advancedRoot||!lifeSlot||!chart)throw new Error('The complete 43-area prediction report is not ready. Recalculate the horoscope and try again.');
 mount(rootId,language);
 const livePanel=lifeSlot.querySelector('#smvDeepPredictions'),state=livePanel?.__smvDeepState;
 if(!state)throw new Error('The 43-area prediction panel is not ready.');
 await generateAllAreas(state);
 if(state.reports.size!==43||AREA_IDS.some(id=>!state.reports.has(id)))throw new Error('All 43 prediction areas could not be prepared.');
 const english=language==='en'||(language!=='ta'&&reportRoot.id==='englishHoroscopeResult');
 const snapshot=reportRoot.cloneNode(true),snapshotRoot=snapshot.querySelector('#'+rootId);
 const snapshotSlot=snapshotRoot?.querySelector('.smv-advanced-part.life-predictions > .smv-advanced-part-content');
 if(!snapshotSlot)throw new Error('The printable Predictions section is missing.');
 const full=buildAreasPanel(document,english?'en':'ta',AREA_IDS);
 full.dataset.smvDeepAllAreas='43';
 const status=full.querySelector('.smv-deep-status');if(status)status.textContent=english?'All 43 predictions are ready.':'43 துறைகளின் பலன்களும் தயாராகிவிட்டன.';
 for(const areaId of AREA_IDS){
  const node=full.querySelector('[data-area-id="'+areaId+'"]'),body=node?.querySelector('.smv-deep-area-body');
  if(!node||!body)throw new Error('Prediction section is missing: '+areaId);
  body.replaceChildren(reportElement(document,state.reports.get(areaId),english));node.dataset.smvAreaReady='1';
 }
 snapshotSlot.replaceChildren(full);return snapshot;
}
function tryMount(rootId,language){try{return mount(rootId,language)}catch(e){console.warn('[SMV deep] mount skipped',e);return false}}
// The Horoscope generator already calls mount() when the advanced report is
// ready, and the ready events below cover late/async report replacement.
// Do not observe the entire result subtree here: mount() updates the 43
// summaries, which would trigger a broad childList observer and re-enter mount.
window.addEventListener('smv:horoscope-full-ready',e=>setTimeout(()=>tryMount(e.detail?.rootId,e.detail?.lang),0));
window.addEventListener('smv:report-ready',()=>setTimeout(()=>tryMount(),0));
window.addEventListener('smv-language',e=>setTimeout(()=>{for(const hostId of ['tamilHoroscopeResult','englishHoroscopeResult']){const host=document.getElementById(hostId);const root=host?.querySelector(hostId==='englishHoroscopeResult'?'#englishAdvancedAstrology':'#tamilAdvancedAstrology');const sec=root?.querySelector('#smvDeepPredictions');if(sec?.__smvDeepState?.setLanguage)sec.__smvDeepState.setLanguage(e.detail||document.documentElement.lang)}tryMount()},0));
window.addEventListener('smv:horoscope-long-ready',e=>setTimeout(()=>tryMount(e.detail?.rootId,e.detail?.lang),0));
if(document.readyState!=='loading')setTimeout(()=>tryMount(),500);else document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>tryMount(),500));
window.SMVDeepUI={mount:tryMount,ensure,createFullPredictionSnapshot};
})();
