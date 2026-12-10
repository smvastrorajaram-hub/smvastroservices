/* SMV ASTRO - Deep prediction engine : on-demand UI for the horoscope page.
   Loads the engine files lazily (nothing is fetched until the customer opens the panel), then renders the chosen life-area reading.
   Chart source: #tamilHoroscopeResult.__smvBirthChart (set by horoscope.js) or window.__smvLastFullReport.chart. */
(function(){'use strict';
const FILES=['smv-deep-core.js','smv-deep-common.js','smv-deep-career-bank.js','smv-deep-career.js','smv-deep-career-timing.js','smv-deep-ingress.js','smv-deep-bank.js','smv-deep-domains.js','smv-deep-engine.js','smv-deep-hooks.js','smv-deep-timing.js','smv-deep-predict.js','smv-deep-english.js'];
const cs=document.currentScript,BASE=cs&&cs.src?cs.src.replace(/[^\/]*$/,''):'./',VER=(cs&&cs.src.split('?')[1])||'';
const GROUPS=[['தொழில் & பொருளாதாரம்',['career','jobchange','govjob','business','tech','medprof','politics','teaching','arts','skills','finance','invest','expense','debt','agri']],['திருமணம் & உறவுகள்',['marriage','spouse','love','children','family','parents','father','mother','siblings','friends']],['கல்வி',['education','highered','exams']],['சொத்து & வசதி',['property','vehicle','inherit']],['உடல் & மனம்',['health','mind','personality']],['பயணம், பாக்கியம் & ஆன்மிகம்',['travel','foreign','status','fortune','spiritual','turning','legal','doshas','later']]];
let loading=null;
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src+(VER?'?'+VER:'');s.async=false;s.onload=res;s.onerror=()=>rej(new Error('load failed: '+src));document.head.appendChild(s)})}
function ensure(){if(window.SMVDeep&&window.SMVDeep.engine&&window.SMVDeep.engine.predict&&window.SMVDeepEnglish&&window.SMVDeepEnglish.translate)return Promise.resolve();if(loading)return loading;
 loading=FILES.reduce((p,f)=>p.then(()=>loadScript(BASE+f)),Promise.resolve()).catch(e=>{loading=null;throw e});return loading}
function getChart(box){const chart=box&&box.__smvBirthChart;return chart&&Array.isArray(chart.planets)&&chart.lagna?chart:null}
function getGender(box){const field=box?.id==='englishHoroscopeResult'?'englishBirthGender':'tamilBirthGender';const r=document.querySelector('input[name="'+field+'"]:checked');return r?(r.value==='female'?'F':'M'):undefined}
function isEnglish(box,language){
 if(box?.id==='englishHoroscopeResult')return true;
 if(language==='en'||language==='english')return true;
 if(language==='ta'||language==='tamil')return false;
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
 st.textContent="#smvDeepPredictions{margin:10px 0;padding:12px 0;border:0;border-radius:10px;background:transparent}\n"+
"#smvDeepPredictions>h2{margin:0 0 8px;font-size:1.15rem;line-height:1.4;padding:12px 14px;background:#fff4df!important;color:#493726!important;border:1px solid #dcc69b!important;border-radius:12px!important;box-shadow:none!important}\n"+
"#smvDeepPredictions .sub{margin:0 0 10px;font-size:.92rem;line-height:1.6;color:#514638}\n"+
"#smvDeepPredictions .smv-deep-status{margin:7px 2px 10px;font-size:.84rem;color:#6b6257}\n"+
"#smvDeepPredictions .smv-deep-areas{display:flex;flex-direction:column;gap:8px}\n"+
"#smvDeepPredictions .smv-deep-area{display:block;margin:0;border:1px solid #d8c8aa!important;border-radius:11px;background:#fffdf8!important;color:#302820!important;overflow:hidden}\n"+
"#smvDeepPredictions .smv-deep-area>summary{cursor:pointer;list-style:none;font-weight:700;padding:12px 14px;background:#fff4df!important;color:#493726!important;line-height:1.45}\n"+
"#smvDeepPredictions .smv-deep-area>summary::-webkit-details-marker{display:none}\n"+
"#smvDeepPredictions .smv-deep-area>summary:before{content:'▸';display:inline-block;margin-right:9px}\n"+
"#smvDeepPredictions .smv-deep-area[open]>summary:before{content:'▾'}\n"+
"#smvDeepPredictions .smv-deep-area-body{padding:10px 12px 12px}\n"+
"#smvDeepPredictions .smv-deep-area-loading{padding:10px 2px;color:#655b50}\n"+
"#smvDeepPredictions .smv-deep-copy{font:inherit;padding:7px 12px;margin:0 0 9px;border:1px solid #a68b5b;border-radius:8px;background:#fff4df;color:#493726;cursor:pointer}\n"+
".smv-deep header{background:#fff4df!important;background-image:none!important;border:1px solid #dcc69b!important;border-radius:12px!important;padding:12px 14px!important;color:#493726!important;box-shadow:none!important}\n"+
".smv-deep header :is(h3,p,b,strong){color:#493726!important;-webkit-text-fill-color:#493726!important;text-shadow:none!important}\n"+
".smv-deep header h3{margin:0 0 4px;font-size:1.05rem;line-height:1.45}\n"+
".smv-deep .meta,.smv-deep .band{margin:3px 0;font-size:.9rem;line-height:1.5}\n"+
".smv-deep-sec{margin:8px 0;border:1px solid #e1d5bf!important;border-radius:10px;padding:2px 10px;background:#fffdf8!important;color:#2f2922!important}\n"+
".smv-deep-sec>summary{cursor:pointer;font-weight:700;padding:10px 8px;background:#fff4df!important;color:#493726!important;border-radius:8px;line-height:1.45}\n"+
".smv-deep-sec p{margin:8px 0;line-height:1.75;text-align:left;color:#3e3932}\n"+
".smv-deep table{width:100%;border-collapse:collapse;font-size:.88rem}\n"+
".smv-deep td{padding:4px 6px;border-bottom:1px solid rgba(0,0,0,.08)}\n"+
".smv-deep tr.pos td:last-child{color:#1b6e2a}.smv-deep tr.neg td:last-child{color:#a32424}\n"+
"@media(prefers-color-scheme:dark){#smvDeepPredictions>h2,#smvDeepPredictions .smv-deep-area>summary,.smv-deep header,.smv-deep-sec>summary{background:#fff0d6!important;color:#382819!important}#smvDeepPredictions>h2,#smvDeepPredictions .smv-deep-area>summary,.smv-deep header :is(h3,p,b,strong),.smv-deep-sec>summary{-webkit-text-fill-color:#382819!important}#smvDeepPredictions .smv-deep-area,.smv-deep-sec{background:#211e19!important;color:#f4eee5!important}.smv-deep-sec p{color:#eee6da}}";
 document.head.appendChild(st);
}
function readLanguageLabel(english){
 return english?'Open any of the 43 areas to view its detailed prediction.':'43 துறைகளில் ஏதேனும் ஒன்றைத் திறந்து அதன் விரிவான பலனைக் காணலாம்.';
}
function renderAreaReport(state,areaId,report){
 const item=state.items.get(areaId);if(!item)return;
 const {body}=item;body.replaceChildren();
 const copy=document.createElement('button');copy.type='button';copy.className='smv-deep-copy';
 copy.textContent=state.isEnglish?'Copy':'நகலெடு';
 copy.addEventListener('click',async event=>{
  event.preventDefault();event.stopPropagation();
  try{
   await navigator.clipboard.writeText(window.SMVDeep.engine.renderMarkdown(report,{translate:state.isEnglish}));
   copy.textContent=state.isEnglish?'Copied':'நகலெடுக்கப்பட்டது';
  }catch(_e){copy.textContent=state.isEnglish?'Copy failed':'நகலெடுக்க இயலவில்லை'}
  setTimeout(()=>{if(copy.isConnected)copy.textContent=state.isEnglish?'Copy':'நகலெடு'},2000);
 });
 const output=document.createElement('div');output.className='smv-deep-area-output';
 output.innerHTML=window.SMVDeep.engine.renderHTML(report,{translate:state.isEnglish,idPrefix:areaId+'-'});
 body.append(copy,output);item.node.dataset.smvAreaReady='1';
}
async function loadArea(state,areaId){
 const item=state.items.get(areaId);if(!item)return;
 const existing=state.reports.get(areaId);
 if(existing){renderAreaReport(state,areaId,existing);return existing}
 if(state.jobs.has(areaId))return state.jobs.get(areaId);
 const job=(async()=>{
  item.body.textContent=state.isEnglish?'Generating this prediction…':'இந்தத் துறைக்கான பலன் கணக்கிடப்படுகிறது…';
  try{
   await ensure();
   const chart=getChart(state.box);if(!chart)throw new Error('The birth chart is not available.');
   const nameId=state.box.id==='englishHoroscopeResult'?'englishAstroName':'tamilAstroName';
   const name=(document.getElementById(nameId)||{}).value||'';
   const report=window.SMVDeep.engine.predict(chart,areaId,{name,gender:getGender(state.box),refMs:state.refMs});
   state.reports.set(areaId,report);renderAreaReport(state,areaId,report);
   state.status.textContent=state.isEnglish?'Opened: '+areaTitle(areaId,true):'திறக்கப்பட்டது: '+areaTitle(areaId,false);
   return report;
  }catch(error){
   console.error('[SMV deep]',areaId,error);
   item.body.textContent=state.isEnglish?'This prediction could not be generated. Reload the page and try again.':'இந்தத் துறைக்கான பலனை உருவாக்க இயலவில்லை. பக்கத்தை மீண்டும் ஏற்றிப் பார்க்கவும்.';
   throw error;
  }
 })();
 state.jobs.set(areaId,job);
 try{return await job;}finally{state.jobs.delete(areaId)}
}
function buildAreasPanel(doc,language,all){
 const english=language==='en';
 const panel=doc.createElement('section');panel.id='smvDeepPredictions';
 const h=doc.createElement('h2');h.textContent=english?'In-depth Horoscope Predictions — All 43 Areas':'ஆழ்ந்த ஜாதகப் பலன்கள் — 43 துறைகளும்';
 const sub=doc.createElement('p');sub.className='sub';sub.textContent=english
  ?'A personalised reading combining planetary placements, divisional charts, Ashtakavarga, Dasha–Bhukti periods and dual transits.'
  :'கிரக நிலைகள், வர்க்கச் சக்கரங்கள், அஷ்டகவர்க்கம், தசா–புக்தி மற்றும் இரட்டைக் கோச்சாரத்தை இணைத்து உருவாக்கப்படும் 43 துறைகளுக்கான தனித்துவமான பலன்கள்.';
 const status=doc.createElement('p');status.className='smv-deep-status';status.textContent=readLanguageLabel(english);
 const list=doc.createElement('div');list.className='smv-deep-areas';list.id='smvDeepAreas';
 for(const areaId of all.order){
  const node=doc.createElement('details');node.className='smv-deep-area';node.id='smv-deep-area-'+areaId;node.dataset.areaId=areaId;
  const summary=doc.createElement('summary');summary.textContent=areaTitle(areaId,english);
  const body=doc.createElement('div');body.className='smv-deep-area-body';
  node.append(summary,body);list.appendChild(node);
 }
 panel.append(h,sub,status,list);return panel;
}
function mount(rootId,language){
 const candidates=rootId?[rootId]:['tamilAdvancedAstrology','englishAdvancedAstrology'];
 for(const id of candidates){
  if(id!=='tamilAdvancedAstrology'&&id!=='englishAdvancedAstrology')continue;
  const root=document.getElementById(id);
  const box=root?.closest('#tamilHoroscopeResult, #englishHoroscopeResult');
  const lifeSlot=root?.querySelector('.smv-advanced-part.life-predictions > .smv-advanced-part-content');
  if(!root||!box||!lifeSlot)continue;
  css();let sec=lifeSlot.querySelector('#smvDeepPredictions'),state=sec&&sec.__smvDeepState;
  if(sec&&!state){sec.remove();sec=null;}
  if(!sec){
   sec=buildAreasPanel(document,box.id==='englishHoroscopeResult'?'en':'ta',{order:AREA_IDS});
   state={root,box,sec,items:new Map(),reports:new Map(),jobs:new Map(),isEnglish:false,language:'ta',status:sec.querySelector('.smv-deep-status'),refMs:Date.now(),setLanguage:null};
   for(const node of sec.querySelectorAll('.smv-deep-area')){
    const areaId=node.dataset.areaId,body=node.querySelector('.smv-deep-area-body');
    state.items.set(areaId,{node,body});
    node.addEventListener('toggle',()=>{if(node.open)loadArea(state,areaId).catch(()=>{});});
   }
   sec.__smvDeepState=state;
   const configure=lang=>{
    const english=isEnglish(box,lang);state.isEnglish=english;state.language=english?'en':'ta';
    sec.querySelector('h2').textContent=english?'In-depth Horoscope Predictions — All 43 Areas':'ஆழ்ந்த ஜாதகப் பலன்கள் — 43 துறைகளும்';
    sec.querySelector('.sub').textContent=english
     ?'A personalised reading combining planetary placements, divisional charts, Ashtakavarga, Dasha–Bhukti periods and dual transits.'
     :'கிரக நிலைகள், வர்க்கச் சக்கரங்கள், அஷ்டகவர்க்கம், தசா–புக்தி மற்றும் இரட்டைக் கோச்சாரத்தை இணைத்து உருவாக்கப்படும் 43 துறைகளுக்கான தனித்துவமான பலன்கள்.';
    state.status.textContent=readLanguageLabel(english);
    for(const [areaId,item] of state.items){
     item.node.querySelector('summary').textContent=areaTitle(areaId,english);
     const report=state.reports.get(areaId);if(report)renderAreaReport(state,areaId,report);
    }
   };
   state.setLanguage=configure;
   lifeSlot.replaceChildren(sec);
  }
  const lang=box.id==='englishHoroscopeResult'?'en':(document.documentElement.lang||language||box.dataset.resultLanguage||box.dataset.generationLanguage||'ta');
  state.setLanguage(lang);return true;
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
 await ensure();
 const english=language==='en'||reportRoot.id==='englishHoroscopeResult';
 const nameId=reportRoot.id==='englishHoroscopeResult'?'englishAstroName':'tamilAstroName';
 const name=(document.getElementById(nameId)||{}).value||'';
 const all=window.SMVDeep.engine.predictAll(chart,{name,gender:getGender(reportRoot),refMs:Date.now()});
 if(!all||!Array.isArray(all.order)||all.order.length!==43||new Set(all.order).size!==43)
  throw new Error('The Deep Engine did not return all 43 prediction areas.');
 const snapshot=reportRoot.cloneNode(true);
 const snapshotRoot=snapshot.querySelector('#'+rootId);
 const snapshotSlot=snapshotRoot?.querySelector('.smv-advanced-part.life-predictions > .smv-advanced-part-content');
 if(!snapshotSlot)throw new Error('The printable Predictions section is missing.');
 const full=buildAreasPanel(document,english?'en':'ta',all);
 full.dataset.smvDeepAllAreas='43';
 for(const areaId of all.order){
  const report=all.areas[areaId];if(!report)throw new Error('Missing prediction area: '+areaId);
  const node=full.querySelector('[data-area-id="'+areaId+'"]');
  const body=node?.querySelector('.smv-deep-area-body');
  if(!node||!body)throw new Error('Prediction section is missing: '+areaId);
  const output=document.createElement('div');output.className='smv-deep-area-output';
  output.innerHTML=window.SMVDeep.engine.renderHTML(report,{translate:english,idPrefix:areaId+'-'});
  body.appendChild(output);
 }
 snapshotSlot.replaceChildren(full);return snapshot;
}
function tryMount(rootId,language){try{return mount(rootId,language)}catch(e){console.warn('[SMV deep] mount skipped',e);return false}}
const resultObservers=[];
function watchResults(){
 for(const hostId of ['tamilHoroscopeResult','englishHoroscopeResult']){
  const box=document.getElementById(hostId);
  if(!box||resultObservers.some(item=>item.host===box)||typeof MutationObserver!=='function')continue;
  const rootId=hostId==='englishHoroscopeResult'?'englishAdvancedAstrology':'tamilAdvancedAstrology';
  const observer=new MutationObserver(()=>{
   if(getChart(box))tryMount(rootId,box.dataset.resultLanguage||box.dataset.generationLanguage||'ta');
  });
  observer.observe(box,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-busy']});
  resultObservers.push({host:box,observer});
 }
}
watchResults();
window.addEventListener('smv:horoscope-full-ready',e=>setTimeout(()=>tryMount(e.detail?.rootId,e.detail?.lang),0));
window.addEventListener('smv:report-ready',()=>setTimeout(()=>tryMount(),0));
window.addEventListener('smv-language',e=>setTimeout(()=>{for(const hostId of ['tamilHoroscopeResult','englishHoroscopeResult']){const host=document.getElementById(hostId);const root=host?.querySelector(hostId==='englishHoroscopeResult'?'#englishAdvancedAstrology':'#tamilAdvancedAstrology');const sec=root?.querySelector('#smvDeepPredictions');if(sec?.__smvDeepState?.setLanguage)sec.__smvDeepState.setLanguage(e.detail||document.documentElement.lang)}tryMount()},0));
window.addEventListener('smv:horoscope-long-ready',e=>setTimeout(()=>tryMount(e.detail?.rootId,e.detail?.lang),0));
if(document.readyState!=='loading'){watchResults();setTimeout(()=>tryMount(),500)}else document.addEventListener('DOMContentLoaded',()=>{watchResults();setTimeout(()=>tryMount(),500)});
window.SMVDeepUI={mount:tryMount,ensure,createFullPredictionSnapshot};
})();
