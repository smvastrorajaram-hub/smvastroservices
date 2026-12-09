/* SMV ASTRO - Deep prediction engine : on-demand UI for the horoscope page.
   Loads the engine files lazily (nothing is fetched until the customer opens the panel), then renders the chosen life-area reading.
   Chart source: #tamilHoroscopeResult.__smvBirthChart (set by horoscope.js) or window.__smvLastFullReport.chart. */
(function(){'use strict';
const FILES=['smv-deep-core.js','smv-deep-common.js','smv-deep-career-bank.js','smv-deep-career.js','smv-deep-career-timing.js','smv-deep-ingress.js','smv-deep-bank.js','smv-deep-domains.js','smv-deep-engine.js','smv-deep-hooks.js','smv-deep-timing.js','smv-deep-predict.js'];
const cs=document.currentScript,BASE=cs&&cs.src?cs.src.replace(/[^\/]*$/,''):'./',VER=(cs&&cs.src.split('?')[1])||'';
const GROUPS=[['தொழில் & பொருளாதாரம்',['career','jobchange','govjob','business','tech','medprof','politics','teaching','arts','skills','finance','invest','expense','debt','agri']],['திருமணம் & உறவுகள்',['marriage','spouse','love','children','family','parents','father','mother','siblings','friends']],['கல்வி',['education','highered','exams']],['சொத்து & வசதி',['property','vehicle','inherit']],['உடல் & மனம்',['health','mind','personality']],['பயணம், பாக்கியம் & ஆன்மிகம்',['travel','foreign','status','fortune','spiritual','turning','legal','doshas','later']]];

const GROUPS_EN=[
 ['Career & Finance',GROUPS[0][1]],
 ['Marriage & Relationships',GROUPS[1][1]],
 ['Education',GROUPS[2][1]],
 ['Property & Assets',GROUPS[3][1]],
 ['Health & Well-being',GROUPS[4][1]],
 ['Travel, Fortune & Spirituality',GROUPS[5][1]]
];
const TITLES_EN={career:'Career & Employment',jobchange:'Job Change & Relocation',skills:'Skills & Talents',turning:'Life Turning Points',business:'Business & Self-Employment',finance:'Money, Income & Savings',marriage:'Marriage',children:'Children & Childbirth',education:'Education',property:'Property & Real Estate',debt:'Debt & Financial Pressure',health:'Health',family:'Family',parents:'Parents',siblings:'Siblings',travel:'Travel',status:'Social Standing',fortune:'Luck & Fortune',spiritual:'Spirituality',foreign:'Foreign Residence',govjob:'Government Job & Authority',love:'Love & Relationships',spouse:'Spouse Characteristics',highered:'Higher Education & Research',exams:'Competitive Examinations',invest:'Investments & Speculation',inherit:'Ancestral Property & Inheritance',vehicle:'Vehicles',legal:'Legal Matters & Litigation',mind:'Mental Well-being',expense:'Expenses & Savings',friends:'Friends & Social Network',politics:'Politics & Public Life',arts:'Arts & Creativity',teaching:'Teaching, Writing & Speaking',tech:'Technology & IT',medprof:'Medicine & Healthcare',agri:'Agriculture & Land',later:'Later Life & Retirement',personality:'Personality & Character',doshas:'Dosha Analysis',father:'Father',mother:'Mother'};
const SECTION_TITLES_EN={summary:'Summary',primary:'Primary House Analysis',secondary:'Supporting Houses',karaka:'Natural Significators',varga:'Divisional Chart Confirmation',yogas:'Relevant Yogas',dasha:'Dasha Periods',timing:'Timing Analysis',transit:'Transit Analysis',guidance:'Guidance',reliability:'Prediction Reliability',evidence:'Calculation Evidence'};
const RASI_EN={'மேஷம்':'Aries','ரிஷபம்':'Taurus','மிதுனம்':'Gemini','கடகம்':'Cancer','சிம்மம்':'Leo','கன்னி':'Virgo','துலாம்':'Libra','விருச்சிகம்':'Scorpio','தனுசு':'Sagittarius','மகரம்':'Capricorn','கும்பம்':'Aquarius','மீனம்':'Pisces'};
const NAK_EN={'அஸ்வினி':'Ashwini','பரணி':'Bharani','கார்த்திகை':'Krittika','ரோகிணி':'Rohini','மிருகசீரிஷம்':'Mrigashira','திருவாதிரை':'Ardra','புனர்பூசம்':'Punarvasu','பூசம்':'Pushya','ஆயில்யம்':'Ashlesha','மகம்':'Magha','பூரம்':'Purva Phalguni','உத்திரம்':'Uttara Phalguni','ஹஸ்தம்':'Hasta','சித்திரை':'Chitra','சுவாதி':'Swati','விசாகம்':'Vishakha','அனுஷம்':'Anuradha','கேட்டை':'Jyeshtha','மூலம்':'Mula','பூராடம்':'Purva Ashadha','உத்திராடம்':'Uttara Ashadha','திருவோணம்':'Shravana','அவிட்டம்':'Dhanishtha','சதயம்':'Shatabhisha','பூரட்டாதி':'Purva Bhadrapada','உத்திரட்டாதி':'Uttara Bhadrapada','ரேவதி':'Revati'};
const BAND_EN={'மிக வலிமை':'Very Strong','மிகவும் வலிமை':'Very Strong','வலிமை':'Strong','நடுத்தரம்':'Moderate','நடுத்தரமான':'Moderate','சவால்':'Challenging','சவாலான நிலை':'Challenging'};
function englishMeta(rep){const m=rep.meta||{};return (RASI_EN[m.lagna]||m.lagna)+' Lagna · '+(RASI_EN[m.moon]||m.moon)+' Moon sign · '+(NAK_EN[m.nakshatra]||m.nakshatra)+' Nakshatra';}
function renderOptions(rep,isEnglish,idPrefix=''){return isEnglish?{title:TITLES_EN[rep.id]||rep.title,metaText:englishMeta(rep),bandLabel:'Support level:',bandText:BAND_EN[rep.band]||rep.band,evidenceTitle:'Calculation Evidence',sectionTitles:SECTION_TITLES_EN,idPrefix}:{idPrefix};}
let loading=null;
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src+(VER?'?'+VER:'');s.async=false;s.onload=res;s.onerror=()=>rej(new Error('load failed: '+src));document.head.appendChild(s)})}
function ensure(){if(window.SMVDeep&&window.SMVDeep.engine&&window.SMVDeep.engine.predict)return Promise.resolve();if(loading)return loading;
 loading=FILES.reduce((p,f)=>p.then(()=>loadScript(BASE+f)),Promise.resolve()).catch(e=>{loading=null;throw e});return loading}
function getChart(box){const chart=box&&box.__smvBirthChart;return chart&&Array.isArray(chart.planets)&&chart.lagna?chart:null}
function getGender(box){const field=box?.id==='englishHoroscopeResult'?'englishBirthGender':'tamilBirthGender';const r=document.querySelector('input[name="'+field+'"]:checked');return r?(r.value==='female'?'F':'M'):undefined}
function css(){if(document.getElementById('smv-deep-style'))return;const st=document.createElement('style');st.id='smv-deep-style';st.textContent=`
#smvDeepPredictions{margin:10px 0;padding:12px 0;border:0;border-radius:10px;background:transparent}
#smvDeepPredictions h2{margin:0 0 4px;font-size:1.15rem}#smvDeepPredictions .sub{margin:0 0 10px;font-size:.88rem;opacity:.8}
#smvDeepPredictions select,#smvDeepPredictions button{font:inherit;padding:10px 12px;border-radius:10px;border:1px solid rgba(120,90,40,.5);max-width:100%}
#smvDeepPredictions button{background:#7a4a12;color:#fff;cursor:pointer}#smvDeepPredictions .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.smv-deep header h3{margin:10px 0 2px}.smv-deep .meta,.smv-deep .band{margin:2px 0;font-size:.9rem}
html body.smv-v12-theme :is(#tamilHoroscopeResult,#englishHoroscopeResult) #smvDeepPredictions .smv-deep>header{background:#fff4df!important;background-image:none!important;border:1px solid #dcc69b!important;border-radius:12px!important;padding:12px 14px!important;color:#493726!important;box-shadow:none!important}
html body.smv-v12-theme :is(#tamilHoroscopeResult,#englishHoroscopeResult) #smvDeepPredictions .smv-deep>header :is(h3,p,b,strong){color:#493726!important;-webkit-text-fill-color:#493726!important;text-shadow:none!important}
.smv-deep-sec{margin:8px 0;border:1px solid rgba(120,90,40,.25);border-radius:10px;padding:2px 10px;background:rgba(255,255,255,.55)}
.smv-deep-sec>summary{cursor:pointer;font-weight:700;padding:8px 0}.smv-deep-sec p{margin:8px 0;line-height:1.75;text-align:left}
.smv-deep table{width:100%;border-collapse:collapse;font-size:.88rem}.smv-deep td{padding:3px 6px;border-bottom:1px solid rgba(0,0,0,.08)}.smv-deep tr.pos td:last-child{color:#1b6e2a}.smv-deep tr.neg td:last-child{color:#a32424}
@media(prefers-color-scheme:dark){#smvDeepPredictions{background:transparent}.smv-deep-sec{background:rgba(255,255,255,.05)}}`;document.head.appendChild(st)}
function mount(rootId,language){
 const candidates=rootId?[rootId]:['tamilAdvancedAstrology','englishAdvancedAstrology'];
 for(const id of candidates){
  if(id!=='tamilAdvancedAstrology'&&id!=='englishAdvancedAstrology')continue;
  const root=document.getElementById(id);
  const box=root?.closest('#tamilHoroscopeResult, #englishHoroscopeResult');
  const lifeSlot=root?.querySelector('.smv-advanced-part.life-predictions > .smv-advanced-part-content');
  if(!root||!box||!lifeSlot||lifeSlot.querySelector('#smvDeepPredictions'))continue;
  const isEnglish=language==='en'||box.dataset.resultLanguage==='en'||box.dataset.generationLanguage==='en';
  css();
  const sec=document.createElement('section');sec.id='smvDeepPredictions';
  sec.innerHTML='<h2>'+(isEnglish?'Deep Horoscope Predictions — 43 Areas':'ஆழ்ந்த ஜாதகப் பலன்கள் — 43 துறைகள்')+'</h2><p class="sub">'+(isEnglish?'The detailed narrative text produced by this 43-area engine is currently authored in Tamil.':'உங்கள் ஜாதகத்தின் கிரக நிலைகள், வர்க்கச் சக்கரங்கள், அஷ்டகவர்க்கம், தசா-புக்தி, இரட்டைக் கோச்சாரம் ஆகியவற்றை இணைத்துத் தயாரிக்கப்படும் தனித்துவப் பலன்.')+'</p><div class="row"><select id="smvDeepArea" aria-label="'+(isEnglish?'Prediction area':'துறை')+'"></select><button type="button" id="smvDeepGo">'+(isEnglish?'Generate Prediction':'பலன் காண்க')+'</button><button type="button" id="smvDeepCopy" hidden>'+(isEnglish?'Copy':'நகலெடு')+'</button></div><div id="smvDeepOut" aria-live="polite"></div>';
  const sel=sec.querySelector('#smvDeepArea');
  for(const [g,ids] of (isEnglish?GROUPS_EN:GROUPS)){
   const og=document.createElement('optgroup');og.label=g;
   for(const areaId of ids){const o=document.createElement('option');o.value=areaId;o.textContent=(isEnglish?TITLES_EN[areaId]:null)||({'career':'தொழில் & வேலை',jobchange:'வேலை மாற்றம் & இடமாற்றம்',skills:'திறன் & தனித்திறமை',turning:'வாழ்க்கைத் திருப்பங்கள்',business:'வியாபாரம் & சுயதொழில்',finance:'பணம், வருமானம் & சேமிப்பு',marriage:'திருமணம்',children:'குழந்தைப் பேறு',education:'கல்வி',property:'வீடு, நிலம் & சொத்து',debt:'கடன் & நிதி அழுத்தம்',health:'உடல்நலம்',family:'குடும்பம்',parents:'பெற்றோர்',siblings:'சகோதர சகோதரிகள்',travel:'பயணம்',status:'சமூக அந்தஸ்து',fortune:'அதிர்ஷ்டம் & பாக்கியம்',spiritual:'ஆன்மிகம்',foreign:'வெளிநாட்டு வாழ்க்கை',govjob:'அரசு வேலை & அதிகாரப் பதவி',love:'காதல் & உறவு',spouse:'வாழ்க்கைத் துணையின் இயல்பு',highered:'உயர்கல்வி & ஆராய்ச்சி',exams:'போட்டித் தேர்வு',invest:'முதலீடு & ஊக வணிகம்',inherit:'பூர்வீகச் சொத்து & வாரிசு',vehicle:'வாகனம்',legal:'வழக்கு & சட்டம்',mind:'மனநிலை & நிம்மதி',expense:'செலவு & சேமிப்பு',friends:'நட்பு & சமூகத் தொடர்பு',politics:'அரசியல் & பொது வாழ்வு',arts:'கலை & படைப்பாற்றல்',teaching:'ஆசிரியம், எழுத்து & பேச்சு',tech:'தொழில்நுட்பம் & ஐ.டி',medprof:'மருத்துவம் & சிகிச்சைத் துறை',agri:'விவசாயம் & நிலம்',later:'முதிர்வாழ்வு & ஓய்வு',personality:'ஆளுமை & குணநலன்',doshas:'தோஷ ஆய்வு',father:'தந்தை',mother:'தாய்'})[areaId]||areaId;og.appendChild(o)}
   sel.appendChild(og);
  }
  const out=sec.querySelector('#smvDeepOut'),go=sec.querySelector('#smvDeepGo'),cp=sec.querySelector('#smvDeepCopy');let last=null;
  const run=async()=>{out.dataset.smvDeepReady='0';out.textContent=isEnglish?'Generating prediction…':'கணக்கிடப்படுகிறது…';go.disabled=true;try{await ensure();const chart=getChart(box);if(!chart)throw new Error('chart missing');
   const nameId=box.id==='englishHoroscopeResult'?'englishAstroName':'tamilAstroName';
   const nm=(document.getElementById(nameId)||{}).value||'';
   const rep=window.SMVDeep.engine.predict(chart,sel.value,{name:nm,gender:getGender(box),refMs:Date.now()});last=rep;out.innerHTML=window.SMVDeep.engine.renderHTML(rep,renderOptions(rep,isEnglish,sel.value+'-'));out.dataset.smvDeepReady='1';cp.hidden=false}
   catch(e){console.error('[SMV deep]',e);out.dataset.smvDeepReady='0';out.textContent=isEnglish?'The detailed prediction could not be generated. Please reload the page and try again.':'இந்த ஜாதகத்துக்கான ஆழ்ந்த பலனை இப்போது உருவாக்க இயலவில்லை. பக்கத்தை மீண்டும் ஏற்றிப் பாருங்கள்.'}finally{go.disabled=false}};
  go.addEventListener('click',run);sel.addEventListener('change',()=>{if(out.firstChild&&last)run()});
  cp.addEventListener('click',async()=>{if(!last)return;try{await navigator.clipboard.writeText(window.SMVDeep.engine.renderMarkdown(last));cp.textContent=isEnglish?'Copied':'நகலெடுக்கப்பட்டது'}catch(_e){cp.textContent=isEnglish?'Copy failed':'நகலெடுக்க இயலவில்லை'}setTimeout(()=>{cp.textContent=isEnglish?'Copy':'நகலெடு'},2000)});
  lifeSlot.replaceChildren(sec);
  return true;
 }
 return false;
}

async function createFullPredictionSnapshot(reportRoot,language){
 if(!reportRoot||!['tamilHoroscopeResult','englishHoroscopeResult'].includes(reportRoot.id))return reportRoot;
 const rootId=reportRoot.id==='englishHoroscopeResult'?'englishAdvancedAstrology':'tamilAdvancedAstrology';
 const advancedRoot=reportRoot.querySelector('#'+rootId);
 const lifeSlot=advancedRoot?.querySelector('.smv-advanced-part.life-predictions > .smv-advanced-part-content');
 const chart=getChart(reportRoot);
 if(!advancedRoot||!lifeSlot||!chart)throw new Error('The complete 43-area prediction report is not ready. Recalculate the horoscope and try again.');
 await ensure();
 const isEnglish=language==='en'||reportRoot.dataset.resultLanguage==='en'||reportRoot.dataset.generationLanguage==='en';
 const nameId=reportRoot.id==='englishHoroscopeResult'?'englishAstroName':'tamilAstroName';
 const name=(document.getElementById(nameId)||{}).value||'';
 const all=window.SMVDeep.engine.predictAll(chart,{name,gender:getGender(reportRoot),refMs:Date.now()});
 if(!all||!Array.isArray(all.order)||all.order.length!==43)throw new Error('The Deep Engine did not return all 43 prediction areas.');
 const snapshot=reportRoot.cloneNode(true);
 const snapshotRoot=snapshot.querySelector('#'+rootId);
 const snapshotSlot=snapshotRoot?.querySelector('.smv-advanced-part.life-predictions > .smv-advanced-part-content');
 if(!snapshotSlot)throw new Error('The printable Predictions section is missing.');
 const full=document.createElement('section');full.id='smvDeepFullPredictions';full.className='smv-deep-full-report';
 full.innerHTML='<h2>'+(isEnglish?'Complete Deep Predictions — All 43 Areas':'ஆழ்ந்த ஜாதகப் பலன்கள் — அனைத்து 43 துறைகளும்')+'</h2><p class="smv-deep-language-note">'+(isEnglish?'The detailed 43-area narrative text is currently authored in Tamil.':'இந்த அறிக்கையில் 43 துறைகளுக்குமான முழு விரிவான பலன்களும் சேர்க்கப்பட்டுள்ளன.')+'</p>';
 for(const areaId of all.order){
  const rep=all.areas[areaId];if(!rep)throw new Error('Missing Deep Engine prediction area: '+areaId);
  const article=document.createElement('article');article.className='smv-deep-full-area';article.dataset.area=areaId;
  article.innerHTML=window.SMVDeep.engine.renderHTML(rep,renderOptions(rep,isEnglish,areaId+'-'));
  full.appendChild(article);
 }
 snapshotSlot.replaceChildren(full);
 return snapshot;
}
function tryMount(rootId,language){try{return mount(rootId,language)}catch(e){console.warn('[SMV deep] mount skipped',e);return false}}
const resultObservers=[];
function watchResults(){
 for(const hostId of ['tamilHoroscopeResult','englishHoroscopeResult']){
  const box=document.getElementById(hostId);
  if(!box||resultObservers.some(item=>item.host===box)||typeof MutationObserver!=='function')continue;
  const rootId=hostId==='englishHoroscopeResult'?'englishAdvancedAstrology':'tamilAdvancedAstrology';
  const observer=new MutationObserver(()=>{
   if(getChart(box))tryMount(rootId,box.dataset.resultLanguage||box.dataset.generationLanguage||(hostId==='englishHoroscopeResult'?'en':'ta'));
  });
  observer.observe(box,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-busy']});
  resultObservers.push({host:box,observer});
 }
}
watchResults();
window.addEventListener('smv:horoscope-full-ready',e=>setTimeout(()=>tryMount(e.detail?.rootId,e.detail?.lang),0));
window.addEventListener('smv:report-ready',()=>setTimeout(()=>tryMount(),0));
window.addEventListener('smv-language',()=>setTimeout(()=>tryMount(),0));
window.addEventListener('smv:horoscope-long-ready',e=>setTimeout(()=>tryMount(e.detail?.rootId,e.detail?.lang),0));
if(document.readyState!=='loading'){watchResults();setTimeout(()=>tryMount(),500)}else document.addEventListener('DOMContentLoaded',()=>{watchResults();setTimeout(()=>tryMount(),500)});
window.SMVDeepUI={mount:tryMount,ensure,createFullPredictionSnapshot};
})();
