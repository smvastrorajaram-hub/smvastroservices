/* SMV ASTRO - Deep prediction engine : on-demand UI for the horoscope page.
   Loads the engine files lazily (nothing is fetched until the customer opens the panel), then renders the chosen life-area reading.
   Chart source: #tamilHoroscopeResult.__smvBirthChart (set by horoscope.js) or window.__smvLastFullReport.chart. */
(function(){'use strict';
const FILES=['smv-deep-core.js','smv-deep-common.js','smv-deep-career-bank.js','smv-deep-career.js','smv-deep-career-timing.js','smv-deep-ingress.js','smv-deep-bank.js','smv-deep-domains.js','smv-deep-engine.js','smv-deep-hooks.js','smv-deep-timing.js','smv-deep-predict.js'];
const cs=document.currentScript,BASE=cs&&cs.src?cs.src.replace(/[^\/]*$/,''):'./',VER=(cs&&cs.src.split('?')[1])||'';
const GROUPS=[['தொழில் & பொருளாதாரம்',['career','jobchange','govjob','business','tech','medprof','politics','teaching','arts','skills','finance','invest','expense','debt','agri']],['திருமணம் & உறவுகள்',['marriage','spouse','love','children','family','parents','father','mother','siblings','friends']],['கல்வி',['education','highered','exams']],['சொத்து & வசதி',['property','vehicle','inherit']],['உடல் & மனம்',['health','mind','personality']],['பயணம், பாக்கியம் & ஆன்மிகம்',['travel','foreign','status','fortune','spiritual','turning','legal','doshas','later']]];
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
  css();
  const sec=document.createElement('section');sec.id='smvDeepPredictions';
  sec.innerHTML='<h2>ஆழ்ந்த ஜாதகப் பலன்கள் — 43 துறைகள்</h2><p class="sub">உங்கள் ஜாதகத்தின் கிரக நிலைகள், வர்க்கச் சக்கரங்கள், அஷ்டகவர்க்கம், தசா-புக்தி, இரட்டைக் கோச்சாரம் ஆகியவற்றை இணைத்துத் தயாரிக்கப்படும் தனித்துவப் பலன்.</p><div class="row"><select id="smvDeepArea" aria-label="துறை"></select><button type="button" id="smvDeepGo">பலன் காண்க</button><button type="button" id="smvDeepCopy" hidden>நகலெடு</button></div><div id="smvDeepOut" aria-live="polite"></div>';
  const sel=sec.querySelector('#smvDeepArea');
  const titles={career:'தொழில் & வேலை',jobchange:'வேலை மாற்றம் & இடமாற்றம்',skills:'திறன் & தனித்திறமை',turning:'வாழ்க்கைத் திருப்பங்கள்',business:'வியாபாரம் & சுயதொழில்',finance:'பணம், வருமானம் & சேமிப்பு',marriage:'திருமணம்',children:'குழந்தைப் பேறு',education:'கல்வி',property:'வீடு, நிலம் & சொத்து',debt:'கடன் & நிதி அழுத்தம்',health:'உடல்நலம்',family:'குடும்பம்',parents:'பெற்றோர்',siblings:'சகோதர சகோதரிகள்',travel:'பயணம்',status:'சமூக அந்தஸ்து',fortune:'அதிர்ஷ்டம் & பாக்கியம்',spiritual:'ஆன்மிகம்',foreign:'வெளிநாட்டு வாழ்க்கை',govjob:'அரசு வேலை & அதிகாரப் பதவி',love:'காதல் & உறவு',spouse:'வாழ்க்கைத் துணையின் இயல்பு',highered:'உயர்கல்வி & ஆராய்ச்சி',exams:'போட்டித் தேர்வு',invest:'முதலீடு & ஊக வணிகம்',inherit:'பூர்வீகச் சொத்து & வாரிசு',vehicle:'வாகனம்',legal:'வழக்கு & சட்டம்',mind:'மனநிலை & நிம்மதி',expense:'செலவு & சேமிப்பு',friends:'நட்பு & சமூகத் தொடர்பு',politics:'அரசியல் & பொது வாழ்வு',arts:'கலை & படைப்பாற்றல்',teaching:'ஆசிரியம், எழுத்து & பேச்சு',tech:'தொழில்நுட்பம் & ஐ.டி',medprof:'மருத்துவம் & சிகிச்சைத் துறை',agri:'விவசாயம் & நிலம்',later:'முதிர்வாழ்வு & ஓய்வு',personality:'ஆளுமை & குணநலன்',doshas:'தோஷ ஆய்வு',father:'தந்தை',mother:'தாய்'};
  for(const [g,ids] of GROUPS){const og=document.createElement('optgroup');og.label=g;for(const areaId of ids){const o=document.createElement('option');o.value=areaId;o.textContent=titles[areaId]||areaId;og.appendChild(o)}sel.appendChild(og)}
  const out=sec.querySelector('#smvDeepOut'),go=sec.querySelector('#smvDeepGo'),cp=sec.querySelector('#smvDeepCopy');let last=null;
  const run=async()=>{out.dataset.smvDeepReady='0';out.textContent='கணக்கிடப்படுகிறது…';go.disabled=true;try{await ensure();const chart=getChart(box);if(!chart)throw new Error('chart missing');
   const nameId=box.id==='englishHoroscopeResult'?'englishAstroName':'tamilAstroName';
   const nm=(document.getElementById(nameId)||{}).value||'';
   const rep=window.SMVDeep.engine.predict(chart,sel.value,{name:nm,gender:getGender(box),refMs:Date.now()});last=rep;out.innerHTML=window.SMVDeep.engine.renderHTML(rep);out.dataset.smvDeepReady='1';cp.hidden=false}
   catch(e){console.error('[SMV deep]',e);out.dataset.smvDeepReady='0';out.textContent='இந்த ஜாதகத்துக்கான ஆழ்ந்த பலனை இப்போது உருவாக்க இயலவில்லை. பக்கத்தை மீண்டும் ஏற்றிப் பாருங்கள்.'}finally{go.disabled=false}};
  go.addEventListener('click',run);sel.addEventListener('change',()=>{if(out.firstChild&&last)run()});
  cp.addEventListener('click',async()=>{if(!last)return;try{await navigator.clipboard.writeText(window.SMVDeep.engine.renderMarkdown(last));cp.textContent='நகலெடுக்கப்பட்டது'}catch(_e){cp.textContent='நகலெடுக்க இயலவில்லை'}setTimeout(()=>{cp.textContent='நகலெடு'},2000)});
  lifeSlot.replaceChildren(sec);
  return true;
 }
 return false;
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
window.addEventListener('smv-language',()=>setTimeout(()=>tryMount(),0));
window.addEventListener('smv:horoscope-long-ready',e=>setTimeout(()=>tryMount(e.detail?.rootId,e.detail?.lang),0));
if(document.readyState!=='loading'){watchResults();setTimeout(()=>tryMount(),500)}else document.addEventListener('DOMContentLoaded',()=>{watchResults();setTimeout(()=>tryMount(),500)});
window.SMVDeepUI={mount:tryMount,ensure};
})();
