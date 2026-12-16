/* SMV ASTRO - Deep marriage matching + 15-year couple Dasa forecast.
   Adds a separate, additive section below the existing Marriage Matching report.
   Existing porutham, verdict, Admin/free/paid controls and saved-report flow are unchanged. */
(function(){'use strict';
const SHARED=[
 ['smv-deep-core.js',()=>!!window.SMVDeep?.core?.buildModel],
 ['smv-deep-common.js',()=>!!window.SMVDeep?.common?.Narrator],
 ['smv-deep-ingress.js',()=>!!window.SMVDeep?.INGRESS],
 ['smv-deep-bank.js',()=>!!window.SMVDeep?.bank],
 ['smv-deep-domains.js',()=>!!window.SMVDeep?.domains?.byId],
 ['smv-deep-engine.js',()=>!!window.SMVDeep?.engine?._h?.evaluate],
 ['smv-deep-hooks.js',()=>!!window.SMVDeep?.hooks?.mangal],
 ['smv-deep-timing.js',()=>!!window.SMVDeep?.timing?.allADs]
];
const PARTS=Array.from({length:12},(_,i)=>'smv-deep-matching-engine-'+String(i+1).padStart(2,'0')+'.txt');
const current=document.currentScript,BASE=current?.src?current.src.replace(/[^/]*$/,''):'./',VERSION=current?.src?.split('?')[1]||'';
let loading=null;const generation=new WeakMap();
function parseForecastDate(value){
 const match=/^(\d{2})\/(\d{2})\/(\d{1,4})$/.exec(String(value||'').trim());
 if(!match)return null;
 const day=Number(match[1]),month=Number(match[2]),year=Number(match[3]);
 if(year<0||year>3000||month<1||month>12||day<1)return null;
 const leap=year%4===0&&(year%100!==0||year%400===0),md=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 if(day>md[month-1])return null;
 const d=new Date(0);d.setUTCHours(0,0,0,0);d.setUTCFullYear(year,month-1,day);return d.getTime();
}
function maskForecastDate(field){
 const digits=String(field.value||'').replace(/\D/g,'').slice(0,8);
 field.value=digits.slice(0,2)+(digits.length>2?'/'+digits.slice(2,4):'')+(digits.length>4?'/'+digits.slice(4,8):'');
}
const urlFor=f=>new URL(f+(VERSION?'?'+VERSION:''),BASE).href;
function loadScript(file){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=urlFor(file);s.async=false;s.onload=resolve;s.onerror=()=>reject(new Error('Calculation module could not load: '+file));document.head.appendChild(s)})}
async function loadBundle(){
 if(typeof DecompressionStream!=='function'||typeof atob!=='function')throw new Error('இந்த browser-ல் compressed prediction module-ஐ திறக்க ஆதரவு இல்லை.');
 const chunks=await Promise.all(PARTS.map(async f=>{const r=await fetch(urlFor(f),{credentials:'same-origin'});if(!r.ok)throw new Error(f+' could not be loaded (HTTP '+r.status+').');return (await r.text()).trim()}));
 const binary=atob(chunks.join('')),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 const code=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
 // The Horoscope CSP deliberately does not allow blob: in script-src.
 // Execute this same-origin, repository-bundled source using the existing
 // 'unsafe-eval' allowance rather than creating a blocked blob: script URL.
 // Use the configured marriage-age rule as a lexical fallback for older bundle references.
 const range=window.SMVDeep?.domains?.byId?.marriage?.age;
 const minAge=Number.isFinite(Number(range?.[0]))?Number(range[0]):18;
 const maxAge=Number.isFinite(Number(range?.[1]))?Number(range[1]):50;
 const inMarriageAge=value=>Number.isFinite(Number(value))&&Number(value)>=minAge&&Number(value)<=maxAge;
 const execute=new Function('inAge',code+'\n//# sourceURL=smv-deep-matching-engine.bundle.js');
 execute.call(window,inMarriageAge);
}
function compose(b,g,opts){
 const hooks=window.SMVDeep?.hooks,base=hooks?.mangal;
 if(typeof base!=='function')throw new Error('Marriage matching Dosha helper is unavailable.');
 hooks.mangal=function(M){
  const r=base(M);
  return {...r,hits:(r?.hits||[]).map(x=>({...x,abl:x.abl||({'லக்னம்':'லக்னத்திலிருந்து','சந்திரன்':'சந்திரனிலிருந்து','சுக்கிரன்':'சுக்கிரனிலிருந்து'}[x.from])||x.from}))};
 };
 try{return window.SMVDeep.matching.compose(b,g,opts)}
 finally{hooks.mangal=base}
}
function ensure(){if(window.SMVDeep?.matching?.compose)return Promise.resolve();if(loading)return loading;
 loading=SHARED.reduce((p,[file,ready])=>p.then(()=>ready()?undefined:loadScript(file)),Promise.resolve())
  .then(loadBundle).then(()=>{if(!window.SMVDeep?.matching?.compose)throw new Error('Deep matching API is not available.')})
  .catch(e=>{loading=null;throw e});return loading}
function addCss(){
 if(document.getElementById('smv-deep-match-style'))return;
 const st=document.createElement('style');st.id='smv-deep-match-style';st.textContent=`
/* Follow the Advanced Analysis single-layer report layout: no nested red cards. */
#smvDeepMatching{display:block;margin:10px 0;padding:0;border:0!important;border-radius:0!important;background:transparent!important;color:#302820!important}
#smvDeepMatching>h2{margin:0 0 5px;padding:0;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;color:#493726!important;font-size:1.12rem;line-height:1.4}
#smvDeepMatching>.sub{margin:0 0 10px;padding:0;border:0;background:transparent!important;color:#514638!important;font-size:.92rem;line-height:1.6}
#smvDeepMatching .smv-start{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0 12px;padding:0;border:0!important;border-radius:0!important;background:transparent!important;color:#514638}
#smvDeepMatching .smv-start label{display:block;max-width:100%}
#smvDeepMatching .smv-start input{display:block;max-width:220px;margin-top:4px;padding:7px;border:1px solid #c9b895;border-radius:7px;background:#fffdf8;color:#302719}
#smvDeepMatching .smv-start button{padding:8px 12px;border:0;border-radius:7px;background:#73501e;color:#fff;font-weight:700}
#smvDeepMatching .smv-deep{display:block;margin:0;padding:0;border:0!important;border-radius:0!important;background:transparent!important;color:inherit}
#smvDeepMatching .smv-deep-report-head{display:block;margin:0 0 12px;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;color:inherit;box-shadow:none!important}
#smvDeepMatching .smv-deep-report-head .band{margin:4px 0;padding:0;border:0;background:transparent!important;color:#514638!important;font-size:.9rem;line-height:1.55}
#smvDeepMatching .smv-deep-pillars{width:100%;border-collapse:collapse;font-size:.9rem;background:transparent!important}
#smvDeepMatching .smv-deep-pillars td{padding:4px 6px;border:0;border-bottom:1px solid rgba(0,0,0,.08);background:transparent!important;color:#3e3932;vertical-align:middle}
#smvDeepMatching .smv-bar{height:8px;min-width:70px;border-radius:6px;background:#e3e0da}
#smvDeepMatching .smv-bar i{display:block;height:100%;border-radius:6px;background:#7a4a12}
#smvDeepMatching .smv-deep-section{display:block;margin:12px 0;padding:0;border:0!important;border-radius:0!important;background:transparent!important;color:#3e3932}
#smvDeepMatching .smv-deep-section h4{margin:0 0 5px;padding:0;border:0!important;border-radius:0!important;background:transparent!important;color:#493726!important;font-size:1rem;line-height:1.45}
#smvDeepMatching .smv-deep-section p{margin:6px 0;padding:0;border:0;background:transparent!important;color:#3e3932;line-height:1.75;text-align:left}
@media(prefers-color-scheme:dark){
 #smvDeepMatching,#smvDeepMatching .smv-deep-section p,#smvDeepMatching .smv-deep-pillars td{color:#eee6da!important}
 #smvDeepMatching>h2,#smvDeepMatching .smv-deep-section h4{color:#f1d5a4!important}
 #smvDeepMatching .smv-deep-report-head .band{color:#d7cbb9!important}
 #smvDeepMatching .smv-start input{background:#211e19;color:#f5eddf}
}
`;document.head.appendChild(st)
}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function renderSingleLayer(report,english){
 const esc=escapeHtml;
 const rows=(report.pillars||[]).map(p=>`<tr><td>${esc(p.name)}</td><td><div class="smv-bar"><i style="width:${Math.max(0,Math.min(100,Number(p.score)||0))*10}%"></i></div></td><td>${Number(p.score)||0}</td></tr>`).join('');
 const body=(report.sections||[]).map(s=>`<section class="smv-deep-section" id="smv-match-${esc(s.id)}"><h4>${esc(s.title)}</h4>${(s.paragraphs||[]).map(p=>`<p>${esc(p)}</p>`).join('')}</section>`).join('');
 const label=english?'Overall assessment:':'ஆழ்ந்த வாசிப்பு மதிப்பீடு:';
 return `<div class="smv-deep"><header class="smv-deep-report-head"><p class="band">${label} <b>${esc(report.verdict?.name||'')}</b> (${esc(report.verdict?.score??'—')}/10)</p><table class="smv-deep-pillars"><tbody>${rows}</tbody></table></header>${body}</div>`;
}
async function run(detail){
 const root=detail?.root,calc=detail?.calculation||{},bride=calc.bride,groom=calc.groom;
 if(!root||!bride||!groom||!root.isConnected)return;
 // Select a native report language while keeping the same chart calculations.
 const forced=window.__smvMatchingLanguageOverride;
 const reportLanguage=String(forced||root.dataset?.resultLanguage||root.dataset?.generationLanguage||window.__smvGetReportContext?.('advanced_analysis')?.language||document.documentElement.lang||'ta').toLowerCase();
 const english=reportLanguage==='en'||reportLanguage.startsWith('en');
 root.dataset.resultLanguage=english?'en':'ta';
 detail.generationLanguage=english?'en':'ta';
 const token=(generation.get(root)||0)+1;generation.set(root,token);
 root.querySelector('#smvDeepMatching')?.remove();addCss();
 const section=document.createElement('section');section.id='smvDeepMatching';
 section.setAttribute('lang',english?'en':'ta');
 section.innerHTML=english
  ? '<h2>Deep Marriage Matching Analysis</h2><p class="sub">Detailed joint-chart compatibility analysis and a 15-year Dasa–Bhukti forecast for both partners. The existing Marriage Matching result above remains unchanged.</p><div class="out" lang="en" aria-live="polite">Preparing the deep matching calculation…</div>'
  : '<h2>ஆழ்ந்த திருமணப் பொருத்த வாசிப்பு</h2><p class="sub">மேலுள்ள திருமணப் பொருத்த முடிவுகளை மாற்றாமல், இருவரின் ஜாதகங்களையும் இணைத்துத் தயாரிக்கப்படும் கூடுதல் விரிவான வாசிப்பு.</p><div class="out" lang="ta" aria-live="polite">ஆழ்ந்த கணக்கீடு தயாராகிறது…</div>';
 // Keep the existing Save / Print controls after the complete combined report.
 const actions=root.querySelector(':scope > .smv-manual-save-actions');
 if(actions)root.insertBefore(section,actions);else root.appendChild(section);
 const out=section.querySelector('.out');
 try{await ensure();if(!root.isConnected||generation.get(root)!==token)return;
  const names={B:bride.birthName||bride.nativeName||(english?'Bride':'மணமகள்'),G:groom.birthName||groom.nativeName||(english?'Groom':'மணமகன்')};
  const refMs=Date.now();
  section.dataset.refMs=String(refMs);
  section.dataset.startMs='';
  out.setAttribute('lang',english?'en':'ta');
  const render=(opts={})=>{
   if(Number.isFinite(Number(opts.startMs))&&opts.startMs!==undefined)section.dataset.startMs=String(opts.startMs);
   const rep=compose(bride,groom,{refMs,names,language:english?'en':'ta',...opts});
   out.innerHTML=renderSingleLayer(rep,english);
  };
  render();
  if(!section.querySelector('.smv-start')){
   const row=document.createElement('div');row.className='smv-start';
   row.innerHTML=english
    ? '<label>15-year forecast start date: <input type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="DD/MM/YYYY" class="smv-start-date"></label><button type="button" class="smv-start-go">Update forecast</button><span>Choose the wedding date when it is known.</span>'
    : '<label>15 ஆண்டு கணிப்பின் தொடக்க நாள்: <input type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="DD/MM/YYYY" class="smv-start-date"></label><button type="button" class="smv-start-go">கணிப்பை மாற்று</button><span>திருமண நாள் தெரிந்தால் அதைத் தேர்ந்தெடுக்கலாம்.</span>';
   section.insertBefore(row,out);
   const startField=row.querySelector('.smv-start-date');
   startField.addEventListener('input',()=>maskForecastDate(startField));
   row.querySelector('.smv-start-go').addEventListener('click',()=>{const ms=parseForecastDate(startField.value);if(!Number.isFinite(ms)){out.textContent=english?'Enter a valid DD/MM/YYYY date (year 1–4 digits, 0000–3000).':'சரியான DD/MM/YYYY தேதியை உள்ளிடவும் (ஆண்டு 1–4 இலக்கங்கள், 0000–3000).';return;}section.dataset.startMs=String(ms);try{render({startMs:ms})}catch(e){console.error('[SMV deep matching]',e);out.textContent=(english?'Could not update the 15-year forecast: ':'15 ஆண்டு கணிப்பை மாற்ற முடியவில்லை: ')+(e.message||e)}})
  }
 }catch(e){console.error('[SMV deep matching]',e);if(root.isConnected&&generation.get(root)===token)out.textContent=(english?'The deep matching report could not be generated. Reload the page and try again. (':'ஆழ்ந்த வாசிப்பை இப்போது உருவாக்க இயலவில்லை. பக்கத்தை மீண்டும் ஏற்றிப் பார்க்கவும். (')+(e.message||e)+')'}
}
async function renderSnapshot(bride,groom,language='ta',options={}){
 await ensure();
 const reportLanguage=String(language||'ta').toLowerCase();
 const english=reportLanguage==='en'||reportLanguage.startsWith('en');
 const names={B:bride?.birthName||bride?.nativeName||(english?'Bride':'மணமகள்'),G:groom?.birthName||groom?.nativeName||(english?'Groom':'மணமகன்')};
 const refMs=Number.isFinite(Number(options.refMs))?Number(options.refMs):Date.now();
 const startMs=Number.isFinite(Number(options.startMs))?Number(options.startMs):undefined;
 const report=compose(bride,groom,{refMs,startMs,names,language:english?'en':'ta'});
 const section=document.createElement('section');
 section.id='smvDeepMatching';
 section.setAttribute('lang',english?'en':'ta');

 section.innerHTML=english
  ? '<h2>Deep Marriage Matching Analysis</h2><p class="sub">Detailed joint-chart compatibility analysis and a 15-year Dasa–Bhukti forecast for both partners.</p>'
  : '<h2>ஆழ்ந்த திருமணப் பொருத்த வாசிப்பு</h2><p class="sub">இருவரின் ஜாதகங்களையும் இணைத்த விரிவான திருமணப் பொருத்தம் மற்றும் 15 ஆண்டு தசா–புக்தி கணிப்பு.</p>';
 const out=document.createElement('div');
 out.className='out';
 out.setAttribute('lang',english?'en':'ta');
 out.innerHTML=renderSingleLayer(report,english);
 section.appendChild(out);
 return section.outerHTML;
}
function onReport(event){const d=event?.detail;if(d?.feature==='marriage_matching')setTimeout(()=>run(d),0)}
window.addEventListener('smv:report-ready',onReport);
window.addEventListener('smv:marriage-matching-rendered',onReport);
window.SMVDeepMatchingUI={run,ensure,renderSnapshot};
})();