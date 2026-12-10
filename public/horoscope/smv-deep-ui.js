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
function css(){
 if(document.getElementById('smv-deep-style'))return;
 const st=document.createElement('style');st.id='smv-deep-style';st.textContent=`
#smvDeepPredictions{margin:10px 0;padding:12px 0;border:0;border-radius:10px;background:transparent}
#smvDeepPredictions>h2{margin:0 0 8px;font-size:1.15rem;line-height:1.4;padding:12px 14px;background:#fff4df!important;color:#493726!important;border:1px solid #dcc69b!important;border-radius:12px!important;box-shadow:none!important}
#smvDeepPredictions .sub{margin:0 0 10px;font-size:.92rem;line-height:1.6;color:#514638}
#smvDeepPredictions select,#smvDeepPredictions button{font:inherit;padding:10px 12px;border-radius:10px;border:1px solid rgba(120,90,40,.5);max-width:100%}
#smvDeepPredictions select{background:#fffdf8;color:#28231d}
#smvDeepPredictions button{background:#7a4a12;color:#fff;cursor:pointer}
#smvDeepPredictions button:disabled{opacity:.65;cursor:wait}
#smvDeepPredictions .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.smv-deep header{background:#fff4df!important;background-image:none!important;border:1px solid #dcc69b!important;border-radius:12px!important;padding:12px 14px!important;color:#493726!important;box-shadow:none!important}
.smv-deep header :is(h3,p,b,strong){color:#493726!important;-webkit-text-fill-color:#493726!important;text-shadow:none!important}
.smv-deep header h3{margin:0 0 4px;font-size:1.05rem;line-height:1.45}
.smv-deep .meta,.smv-deep .band{margin:3px 0;font-size:.9rem;line-height:1.5}
.smv-deep-sec{margin:8px 0;border:1px solid #e1d5bf!important;border-radius:10px;padding:2px 10px;background:#fffdf8!important;color:#2f2922!important}
.smv-deep-sec>summary{cursor:pointer;font-weight:700;padding:10px 8px;background:#fff4df!important;color:#493726!important;border-radius:8px;line-height:1.45}
.smv-deep-sec p{margin:8px 0;line-height:1.75;text-align:left;color:#3e3932}
.smv-deep table{width:100%;border-collapse:collapse;font-size:.88rem}
.smv-deep td{padding:4px 6px;border-bottom:1px solid rgba(0,0,0,.08)}
.smv-deep tr.pos td:last-child{color:#1b6e2a}.smv-deep tr.neg td:last-child{color:#a32424}
@media(prefers-color-scheme:dark){
 #smvDeepPredictions>h2,.smv-deep header,.smv-deep-sec>summary{background:#fff0d6!important;color:#382819!important}
 #smvDeepPredictions>h2,.smv-deep header :is(h3,p,b,strong),.smv-deep-sec>summary{-webkit-text-fill-color:#382819!important}
 .smv-deep-sec{background:#211e19!important;color:#f4eee5!important}
 .smv-deep-sec p{color:#eee6da}
}`;
 document.head.appendChild(st);
}
function mount(rootId,language){
 const candidates=rootId?[rootId]:['tamilAdvancedAstrology','englishAdvancedAstrology'];
 for(const id of candidates){
  if(id!=='tamilAdvancedAstrology'&&id!=='englishAdvancedAstrology')continue;
  const root=document.getElementById(id);
  const box=root?.closest('#tamilHoroscopeResult, #englishHoroscopeResult');
  const lifeSlot=root?.querySelector('.smv-advanced-part.life-predictions > .smv-advanced-part-content');
  if(!root||!box||!lifeSlot)continue;
  css();
  let sec=lifeSlot.querySelector('#smvDeepPredictions');
  let state=sec&&sec.__smvDeepState;
  if(sec&&!state){sec.remove();sec=null;}
  if(!sec){
   sec=document.createElement('section');sec.id='smvDeepPredictions';
   sec.innerHTML='<h2></h2><p class="sub"></p><div class="row"><select id="smvDeepArea" aria-label=""></select><button type="button" id="smvDeepGo"></button><button type="button" id="smvDeepCopy" hidden></button></div><div id="smvDeepOut" aria-live="polite"></div>';
   const sel=sec.querySelector('#smvDeepArea');
   const out=sec.querySelector('#smvDeepOut'),go=sec.querySelector('#smvDeepGo'),cp=sec.querySelector('#smvDeepCopy');
   state={root,box,sec,sel,out,go,cp,last:null,isEnglish:false,language:'ta',setLanguage:null};
   sec.__smvDeepState=state;
   const render=()=>{
    if(!state.last)return;
    out.innerHTML=window.SMVDeep.engine.renderHTML(state.last,{translate:state.isEnglish,idPrefix:state.last.id+'-'});
    out.dataset.smvDeepReady='1';
    cp.hidden=false;
   };
   const configure=(lang)=>{
    const english=isEnglish(box,lang);
    state.isEnglish=english;state.language=english?'en':'ta';
    sec.querySelector('h2').textContent=english?'In-depth Horoscope Predictions — 43 Areas':'ஆழ்ந்த ஜாதகப் பலன்கள் — 43 துறைகள்';
    sec.querySelector('.sub').textContent=english
      ?'A personalised reading combining planetary placements, divisional charts, Ashtakavarga, Dasha–Bhukti periods and dual transits.'
      :'உங்கள் ஜாதகத்தின் கிரக நிலைகள், வர்க்கச் சக்கரங்கள், அஷ்டகவர்க்கம், தசா-புக்தி, இரட்டைக் கோச்சாரம் ஆகியவற்றை இணைத்துத் தயாரிக்கப்படும் தனித்துவப் பலன்.';
    sel.setAttribute('aria-label',english?'Prediction area':'துறை');
    go.textContent=english?'Generate Prediction':'பலன் காண்க';
    cp.textContent=english?'Copy':'நகலெடு';
    const GROUPS_EN=[
     ['Career & Finance',GROUPS[0][1]],['Marriage & Relationships',GROUPS[1][1]],
     ['Education',GROUPS[2][1]],['Property & Assets',GROUPS[3][1]],
     ['Health & Well-being',GROUPS[4][1]],['Travel, Fortune & Spirituality',GROUPS[5][1]]
    ];
    const TITLES_EN={career:'Career & Employment',jobchange:'Job Change & Relocation',skills:'Skills & Talents',turning:'Life Turning Points',business:'Business & Self-Employment',finance:'Money, Income & Savings',marriage:'Marriage',children:'Children & Childbirth',education:'Education',property:'Property & Real Estate',debt:'Debt & Financial Pressure',health:'Health',family:'Family',parents:'Parents',siblings:'Siblings',travel:'Travel',status:'Social Standing',fortune:'Luck & Fortune',spiritual:'Spirituality',foreign:'Foreign Residence',govjob:'Government Job & Authority',love:'Love & Relationships',spouse:'Spouse Characteristics',highered:'Higher Education & Research',exams:'Competitive Examinations',invest:'Investments & Speculation',inherit:'Ancestral Property & Inheritance',vehicle:'Vehicles',legal:'Legal Matters & Litigation',mind:'Mental Well-being',expense:'Expenses & Savings',friends:'Friends & Social Network',politics:'Politics & Public Life',arts:'Arts & Creativity',teaching:'Teaching, Writing & Speaking',tech:'Technology & IT',medprof:'Medicine & Healthcare',agri:'Agriculture & Land',later:'Later Life & Retirement',personality:'Personality & Character',doshas:'Dosha Analysis',father:'Father',mother:'Mother'};
    const englishGroups=GROUPS_EN, titles=window.SMVDeepEnglish?.titles||TITLES_EN;
    const source=english?englishGroups:GROUPS;
    const previous=sel.value;
    sel.replaceChildren();
    for(const [g,ids] of source){
     const og=document.createElement('optgroup');og.label=g;
     for(const areaId of ids){
      const o=document.createElement('option');o.value=areaId;
      o.textContent=english?(titles[areaId]||areaId):({
       career:'தொழில் & வேலை',jobchange:'வேலை மாற்றம் & இடமாற்றம்',skills:'திறன் & தனித்திறமை',turning:'வாழ்க்கைத் திருப்பங்கள்',business:'வியாபாரம் & சுயதொழில்',finance:'பணம், வருமானம் & சேமிப்பு',marriage:'திருமணம்',children:'குழந்தைப் பேறு',education:'கல்வி',property:'வீடு, நிலம் & சொத்து',debt:'கடன் & நிதி அழுத்தம்',health:'உடல்நலம்',family:'குடும்பம்',parents:'பெற்றோர்',siblings:'சகோதர சகோதரிகள்',travel:'பயணம்',status:'சமூக அந்தஸ்து',fortune:'அதிர்ஷ்டம் & பாக்கியம்',spiritual:'ஆன்மிகம்',foreign:'வெளிநாட்டு வாழ்க்கை',govjob:'அரசு வேலை & அதிகாரப் பதவி',love:'காதல் & உறவு',spouse:'வாழ்க்கைத் துணையின் இயல்பு',highered:'உயர்கல்வி & ஆராய்ச்சி',exams:'போட்டித் தேர்வு',invest:'முதலீடு & ஊக வணிகம்',inherit:'பூர்வீகச் சொத்து & வாரிசு',vehicle:'வாகனம்',legal:'வழக்கு & சட்டம்',mind:'மனநிலை & நிம்மதி',expense:'செலவு & சேமிப்பு',friends:'நட்பு & சமூகத் தொடர்பு',politics:'அரசியல் & பொது வாழ்வு',arts:'கலை & படைப்பாற்றல்',teaching:'ஆசிரியம், எழுத்து & பேச்சு',tech:'தொழில்நுட்பம் & ஐ.டி',medprof:'மருத்துவம் & சிகிச்சைத் துறை',agri:'விவசாயம் & நிலம்',later:'முதிர்வாழ்வு & ஓய்வு',personality:'ஆளுமை & குணநலன்',doshas:'தோஷ ஆய்வு',father:'தந்தை',mother:'தாய்'
      })[areaId]||areaId;
      og.appendChild(o);
     }
     sel.appendChild(og);
    }
    if([...sel.options].some(o=>o.value===previous))sel.value=previous;
    if(state.last)render();
   };
   const run=async()=>{
    out.dataset.smvDeepReady='0';out.textContent=state.isEnglish?'Generating prediction…':'கணக்கிடப்படுகிறது…';go.disabled=true;
    try{
     await ensure();
     const chart=getChart(box);if(!chart)throw new Error('chart missing');
     const nameId=box.id==='englishHoroscopeResult'?'englishAstroName':'tamilAstroName';
     const nm=(document.getElementById(nameId)||{}).value||'';
     state.last=window.SMVDeep.engine.predict(chart,sel.value,{name:nm,gender:getGender(box),refMs:Date.now()});
     render();
    }catch(e){
     console.error('[SMV deep]',e);out.dataset.smvDeepReady='0';
     out.textContent=state.isEnglish?'The detailed prediction could not be generated. Please reload the page and try again.':'இந்த ஜாதகத்துக்கான ஆழ்ந்த பலனை இப்போது உருவாக்க இயலவில்லை. பக்கத்தை மீண்டும் ஏற்றிப் பாருங்கள்.';
    }finally{go.disabled=false}
   };
   go.addEventListener('click',run);
   sel.addEventListener('change',()=>{if(state.last)run()});
   cp.addEventListener('click',async()=>{
    if(!state.last)return;
    try{
     await navigator.clipboard.writeText(window.SMVDeep.engine.renderMarkdown(state.last,{translate:state.isEnglish}));
     cp.textContent=state.isEnglish?'Copied':'நகலெடுக்கப்பட்டது';
    }catch(_e){cp.textContent=state.isEnglish?'Copy failed':'நகலெடுக்க இயலவில்லை'}
    setTimeout(()=>{cp.textContent=state.isEnglish?'Copy':'நகலெடு'},2000);
   });
   state.setLanguage=configure;
   lifeSlot.replaceChildren(sec);
  }
  const lang=box.id==='englishHoroscopeResult'?'en':(document.documentElement.lang||language||box.dataset.resultLanguage||box.dataset.generationLanguage||'ta');
  state.setLanguage(lang);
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
window.addEventListener('smv-language',e=>setTimeout(()=>{for(const hostId of ['tamilHoroscopeResult','englishHoroscopeResult']){const host=document.getElementById(hostId);const root=host?.querySelector(hostId==='englishHoroscopeResult'?'#englishAdvancedAstrology':'#tamilAdvancedAstrology');const sec=root?.querySelector('#smvDeepPredictions');if(sec?.__smvDeepState?.setLanguage)sec.__smvDeepState.setLanguage(e.detail||document.documentElement.lang)}tryMount()},0));
window.addEventListener('smv:horoscope-long-ready',e=>setTimeout(()=>tryMount(e.detail?.rootId,e.detail?.lang),0));
if(document.readyState!=='loading'){watchResults();setTimeout(()=>tryMount(),500)}else document.addEventListener('DOMContentLoaded',()=>{watchResults();setTimeout(()=>tryMount(),500)});
window.SMVDeepUI={mount:tryMount,ensure};
})();
