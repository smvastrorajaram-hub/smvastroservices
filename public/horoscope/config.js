// SMV HOROSCOPE backend configuration.
// Access settings are online-only; astrology calculations remain browser-local.
window.SMV_BACKEND_URL = '';

(()=>{
'use strict';

const DEFAULT_BACKEND='https://smvastroservices.onrender.com';
const FEATURES=new Set(['advanced_analysis','marriage_matching']);
const LEGACY_KEYS=[
  'smv-horoscope-feature-config',
  'smv-horoscope-feature-policy-v244',
  'smv-horoscope-policy-v245'
];

let legacyRenderLock=null;
const modeCache=new Map();
const stateCache=new Map();
function rememberState(state){modeCache.set(state.feature,state.mode);stateCache.set(state.feature,state);return state;}

for(const key of LEGACY_KEYS){
  try{localStorage.removeItem(key)}catch(_){}
}

const ta=()=>document.documentElement.lang==='ta'||document.body?.classList?.contains('tamil-mode');
const T=(en,tt)=>ta()?tt:en;
const backend=()=>String(window.SMV_BACKEND_URL||DEFAULT_BACKEND).trim().replace(/\/+$/,'');

/*
  Older horoscope-auth.mjs may still request /horoscope-feature-config with
  Cache-Control/Pragma request headers. Strip those headers only for this one
  public GET so Chrome/Opera do not create a failing CORS preflight.
*/
const nativeFetch=window.fetch.bind(window);
window.fetch=(input,init={})=>{
  try{
    const raw=typeof input==='string'?input:String(input?.url||'');
    const url=new URL(raw,location.href);
    if(url.pathname.endsWith('/horoscope-feature-config')){
      const headers=new Headers(
        init?.headers ||
        ((typeof input==='object'&&input?.headers)?input.headers:undefined)
      );
      headers.delete('Cache-Control');
      headers.delete('Pragma');
      return nativeFetch(input,{...init,cache:'no-store',headers});
    }
  }catch(_){}
  return nativeFetch(input,init);
};

function normalizeFeature(v){
  const price=Number(v?.price??0);
  return {
    enabled:v?.enabled===true,
    price:Number.isFinite(price)&&price>=0?price:0
  };
}

async function getOnlineConfig(){
  for(const key of LEGACY_KEYS){
    try{localStorage.removeItem(key)}catch(_){}
  }

  let response=null,lastError=null;
  for(let attempt=0;attempt<5;attempt++){
    try{
      response=await nativeFetch(
        backend()+'/horoscope-feature-config?_='+Date.now(),
        {
          cache:'no-store',
          headers:{'Accept':'application/json'}
        }
      );
      if(response.ok||![502,503,504].includes(response.status)||attempt===4)break;
    }catch(error){
      lastError=error;
      if(attempt===4)throw error;
    }
    // The existing Render Free instance may need time to wake after idling.
    // Honour Retry-After when supplied; otherwise use bounded exponential
    // backoff (1, 2, 4, 8 seconds). Admin settings remain no-store.
    const retryAfter=Number(response?.headers?.get?.('Retry-After')||0);
    const delay=retryAfter>0?Math.min(8000,retryAfter*1000):Math.min(8000,1000*Math.pow(2,attempt));
    await new Promise(resolve=>setTimeout(resolve,delay));
  }
  if(!response)throw lastError||Error('Horoscope settings endpoint did not respond.');
  const json=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(json?.error||('HTTP '+response.status));

  return {
    advanced_analysis:normalizeFeature(json?.advanced_analysis),
    marriage_matching:normalizeFeature(json?.marriage_matching)
  };
}

async function restoreLogin(){
  try{await window.__smvEnsureHoroscopeAuthReady?.()}catch(_){}
  try{return !!window.__smvHoroscopeLoggedIn?.()}catch{return false}
}

async function paidEntitled(feature){
  try{return !!(await window.__smvHasPaidFeatureAccess?.(feature))}catch{return false}
}

async function stateFor(feature){
  const loggedIn=await restoreLogin();

  if(!FEATURES.has(feature)){
    return rememberState({
      feature,mode:'online_unavailable',
      enabled:false,price:0,actualPrice:0,
      loggedIn,entitled:false,fullAllowed:false,
      basicAllowed:true,exportAllowed:false,saveRequiresLogin:true
    });
  }

  let config;
  try{
    config=await getOnlineConfig();
  }catch(error){
    console.warn('Current Admin Horoscope setting could not be read online.',error);
    return rememberState({
      feature,mode:'online_unavailable',
      enabled:false,price:0,actualPrice:0,
      loggedIn,entitled:false,fullAllowed:false,
      basicAllowed:true,exportAllowed:false,saveRequiresLogin:true
    });
  }

  // Both services stay Admin ON; the configured price and Login state control access.
  // The configured price and the Customer Login / verified-payment state
  // are the only client-side access inputs.
  const actualPrice=Number(config?.[feature]?.price||0);
  const paidMode=actualPrice>=1;

  if(!paidMode){
    // ₹0: every visitor can calculate Basic; Full unlocks after Customer Login.
    return rememberState({
      feature,mode:'free_login_full',
      enabled:true,price:0,actualPrice:0,
      loggedIn,entitled:loggedIn,fullAllowed:loggedIn,
      basicAllowed:true,exportAllowed:loggedIn,
      saveRequiresLogin:!loggedIn
    });
  }

  // ₹1 or more: Basic remains available; Full requires Login + verified payment.
  const entitled=loggedIn ? await paidEntitled(feature) : false;
  return rememberState({
    feature,mode:'paid',
    enabled:true,price:actualPrice,actualPrice,
    loggedIn,entitled,fullAllowed:entitled,
    basicAllowed:true,exportAllowed:entitled&&loggedIn,
    saveRequiresLogin:false
  });
}

function clearGate(root){
  if(!root)return;
  root.replaceChildren();
  root.classList.add('hidden');
  delete root.dataset.smvPaidPrice;
  delete root.dataset.smvPaidFeature;
}

function renderOnlineUnavailable(root){
  if(!root)return;
  root.classList.remove('hidden');
  root.innerHTML=`<section class="smv-horoscope-pay-gate">
    <h3>${T('Online access check required','Online access சரிபார்ப்பு தேவை')}</h3>
    <p>${T(
      'Connect to the internet to read the current Admin setting. Basic calculation remains available.',
      'தற்போதைய Admin setting-ஐ பெற இணையத்துடன் இணைக்கவும். Basic calculation தொடர்ந்து கிடைக்கும்.'
    )}</p>
  </section>`;
}

function syncPaidButton(root,price){
  if(!root)return;
  const button=root.querySelector('[data-smv-unlock]');
  if(!button)return;

  const loggedIn=!!window.__smvHoroscopeLoggedIn?.();
  const amount=Number(price||0).toFixed(2);
  if(loggedIn){
    button.textContent=root.dataset.smvPaidFeature==='marriage_matching'
      ? `${T('Full Marriage Matching ₹','முழு திருமணப் பொருத்தம் ₹')}${amount}`
      : `${T('Unlock Full Report — ₹','முழு அறிக்கை திறக்க — ₹')}${amount}`;
  }else{
    button.textContent=root.dataset.smvPaidFeature==='marriage_matching'
      ? `${T('Full Marriage Matching ₹','முழு திருமணப் பொருத்தம் ₹')}${amount} — ${T('Login to Pay','Login செய்து கட்டணம் செலுத்தவும்')}`
      : `${T('Full Horoscope ₹','முழு ஜாதகம் ₹')}${amount} — ${T('Login to Pay','Login செய்து கட்டணம் செலுத்தவும்')}`;
  }
}

function syncAllPaidButtons(){
  document.querySelectorAll('[data-smv-paid-price]').forEach(root=>{
    syncPaidButton(root,Number(root.dataset.smvPaidPrice||0));
  });
}

async function renderPolicyLock(feature,root,_legacyFeature,onUnlock,beforePay,stateOverride=null){
  const state=stateOverride||await stateFor(feature);

  if(state.mode==='online_unavailable'){
    renderOnlineUnavailable(root);
    return;
  }

  // ₹0 is Basic-only before Login; never show a Payment gate in that state.
  if(state.mode==='free_login_full'&&!state.loggedIn){
    clearGate(root);
    return;
  }

  // Free or already-paid features do not display a payment gate.
  if(state.fullAllowed){
    clearGate(root);
    return;
  }

  if(typeof legacyRenderLock!=='function'){
    renderOnlineUnavailable(root);
    return;
  }

  // Positive Admin price: reuse the existing benefits/index + Razorpay flow.
  root.dataset.smvPaidFeature=feature;
  legacyRenderLock(
    feature,
    root,
    {enabled:true,price:state.actualPrice},
    onUnlock,
    beforePay
  );

  root.dataset.smvPaidPrice=String(state.actualPrice);
  syncPaidButton(root,state.actualPrice);
}

async function requireAccess(feature,gateRoot,onUnlock){
  const state=await stateFor(feature);
  if(state.mode==='online_unavailable'){
    renderOnlineUnavailable(gateRoot);
    return false;
  }

  if(state.fullAllowed){
    clearGate(gateRoot);
    return true;
  }

  await renderPolicyLock(
    feature,
    gateRoot,
    {enabled:true,price:state.actualPrice},
    onUnlock
  );
  return false;
}

async function configForLegacy(){
  return getOnlineConfig();
}

function protect(name,value,onSet){
  try{
    Object.defineProperty(window,name,{
      configurable:true,
      enumerable:true,
      get(){return value},
      set(v){onSet?.(v)}
    });
  }catch(_){
    window[name]=value;
  }
}

// Single access-policy entry points.
// horoscope-auth.mjs remains responsible only for auth/payment implementation.
protect('__smvGetHoroscopeFeatureConfig',configForLegacy);
protect('__smvFeatureState',stateFor);
protect('__smvRequireHoroscopeFeatureAccess',requireAccess);
protect('__smvRenderFeatureLock',renderPolicyLock,v=>{
  if(typeof v==='function')legacyRenderLock=v;
});

function applyFeatureReportPolicy(event){
  const detail=event?.detail,feature=detail?.feature;
  if(!detail||!FEATURES.has(feature))return;
  const state=stateCache.get(feature);

  // A report may be exported only when it is Full and the Customer is logged in.
  const blocked=!state||state.mode==='online_unavailable'||
    state.fullAllowed!==true||state.loggedIn!==true||detail.basicOnly===true;
  detail.basicOnly=detail.basicOnly===true||!state||state.fullAllowed!==true;
  detail.noSavePrint=blocked;
  detail.saveRequiresLogin=!state||state.loggedIn!==true;

  if(blocked){
    queueMicrotask(()=>{
      detail.root?.querySelectorAll?.('.smv-manual-save-actions').forEach(el=>el.remove());
    });
  }
}
window.addEventListener('smv:report-ready',applyFeatureReportPolicy,true);
window.addEventListener('smv:marriage-matching-rendered',applyFeatureReportPolicy,true);

function clearCurrentResults(){
  for(const id of [
    'englishHoroscopeResult',
    'tamilHoroscopeResult',
    'englishAdvancedAstrology',
    'mmResult'
  ]){
    const el=document.getElementById(id);
    if(!el)continue;
    el.replaceChildren();
    el.classList.add('hidden');
    el.removeAttribute('aria-busy');
  }
}

function clearAfterAuthRemount(){
  queueMicrotask(clearCurrentResults);
  setTimeout(clearCurrentResults,0);
}

function setPaidModeGenerateLabels(active){
  window.__smvAdminPaidQuickMode=!!active;
  const isTamil=ta();
  const englishButton=document.getElementById('generateEnglishHoroscope');
  const tamilButton=document.getElementById('generateTamilHoroscope');
  if(englishButton)englishButton.textContent=active
    ? T('Calculate Basic Horoscope','அடிப்படை ஜாதகம் கணிக்க')
    : T('Create Horoscope','ஜாதகம் உருவாக்குக');
  if(tamilButton)tamilButton.textContent=active
    ? T('Calculate Basic Horoscope','அடிப்படை ஜாதகம் கணிக்க')
    : (isTamil?'தமிழில் ஜாதகம் உருவாக்குக':'Create Horoscope');
}

function horoscopePaymentCallbacks(item,paymentRoots){
  const beforePay=async()=>{
    if(typeof window.__smvPrepareHoroscopePaymentContext!=='function'){
      throw Error(T('Horoscope birth details are not ready. Reload the page and try again.','ஜாதகப் பிறந்த விவரங்கள் தயாராகவில்லை. பக்கத்தை மீண்டும் திறந்து முயற்சிக்கவும்.'));
    }
    await window.__smvPrepareHoroscopePaymentContext(item.language);
  };
  const onUnlock=()=>{
    for(const root of paymentRoots)clearGate(root);
    if(typeof window.__smvGenerateHoroscopeFromCurrentFields!=='function'){
      throw Error(T('Horoscope calculation is not ready. Reload the page and try again.','ஜாதகக் கணிப்பு தயாராகவில்லை. பக்கத்தை மீண்டும் திறந்து முயற்சிக்கவும்.'));
    }
    return window.__smvGenerateHoroscopeFromCurrentFields(item.language,{fullReport:true});
  };
  return {beforePay,onUnlock};
}

function renderHoroscopePaymentMirror(item,state,paymentRoots){
  const {beforePay,onUnlock}=horoscopePaymentCallbacks(item,paymentRoots);
  // The single post-login card uses the original ten-section renderer,
  // configured price, Razorpay window and verification.
  renderPolicyLock(
    'advanced_analysis',
    item.root,
    {enabled:true,price:state.actualPrice},
    onUnlock,
    beforePay,
    state
  );
}

function renderFreeFeatureIndex(root,feature){
  if(!root)return;
  if(typeof legacyRenderLock!=='function'){clearGate(root);return;}
  const sandbox=document.createElement('div');
  legacyRenderLock(feature,sandbox,{enabled:true,price:0});
  const source=sandbox.querySelector('.smv-horoscope-pay-gate');
  const title=source?.querySelector('h3');
  const index=source?.querySelector('ul');
  if(!title||!index){clearGate(root);return;}
  const preview=document.createElement('section');
  preview.className='card smv-horoscope-feature-preview';
  preview.append(title.cloneNode(true),index.cloneNode(true));
  root.replaceChildren(preview);
  root.classList.remove('hidden');
  delete root.dataset.smvPaidPrice;
  delete root.dataset.smvPaidFeature;
}

function syncHoroscopePaidEntry(){
  const benefitsRoots=[
    {root:document.getElementById('smvHoroscopePaidEntryEnglish'),language:'en'},
    {root:document.getElementById('smvHoroscopePaidEntryTamil'),language:'ta'}
  ].filter(item=>item.root);
  const quickRoots=[
    {root:document.getElementById('smvHoroscopeQuickPaidEntryEnglish'),language:'en'},
    {root:document.getElementById('smvHoroscopeQuickPaidEntryTamil'),language:'ta'}
  ].filter(item=>item.root);
  return stateFor('advanced_analysis').then(state=>{
    const paidCustomerMode=state.mode==='paid'&&Number(state.actualPrice||0)>=1;
    const loggedInPaidCustomer=paidCustomerMode&&state.loggedIn===true;
    const showPaymentMirror=loggedInPaidCustomer&&state.entitled!==true;
    const allPaymentRoots=[...benefitsRoots,...quickRoots].map(item=>item.root);
    setPaidModeGenerateLabels(state.fullAllowed!==true);

    // The new mirror is visible only for a positive configured price,
    // after Customer Login and until this report has been paid.
    for(const item of quickRoots){
      if(!showPaymentMirror){clearGate(item.root);continue;}
      renderHoroscopePaymentMirror(item,state,allPaymentRoots);
    }

    // The lower Benefits preview remains for visitors before Login.
    // After Login, keep the one payment card directly below Calculate Basic;
    // clearing this second host prevents the Full Report INDEX/CTA appearing twice.
    for(const item of benefitsRoots){
      if(state.mode==='free_login_full'){
        // ₹0 has no Payment gate, but the Full feature index remains visible
        // before and after Login so visitors can see what Login unlocks.
        renderFreeFeatureIndex(item.root,'advanced_analysis');
        continue;
      }
      if(state.mode!=='paid'||Number(state.actualPrice||0)<1||state.entitled||state.loggedIn===true){
        clearGate(item.root);
        continue;
      }
      // Positive-price visitors see the feature index and Login-to-Pay CTA.
      renderPolicyLock(
        'advanced_analysis',
        item.root,
        {enabled:true,price:state.actualPrice},
        undefined,
        undefined,
        state
      );
    }
  });
}

window.__smvOnlineAccessPolicy={
  state:stateFor,
  refresh:getOnlineConfig,
  currentMode:feature=>modeCache.get(feature)||''
};

window.addEventListener('smv:horoscope-local-auth',event=>{
  if(event?.detail?.loggedIn){
    /*
      Matching remounts on this same event. Its applyFeatureMode() will now see:
      Paid mode remains Basic until verified payment; ₹0 stays Full and free.
    */
    queueMicrotask(syncAllPaidButtons);
    setTimeout(syncAllPaidButtons,0);
    syncHoroscopePaidEntry().catch(()=>{});
    return;
  }

  // Logout closes any Full/current calculation and returns to public/basic mode.
  modeCache.clear();
  stateCache.clear();
  clearAfterAuthRemount();
  syncHoroscopePaidEntry().catch(()=>{});
});

window.addEventListener('smv-language',()=>{
  // Language changes are presentation-only. Do not run auth-remount cleanup here:
  // it clears the generated report DOM for public (logged-out) users.
  queueMicrotask(syncAllPaidButtons);
  syncHoroscopePaidEntry().catch(()=>{});
});
document.addEventListener('DOMContentLoaded',()=>syncHoroscopePaidEntry().catch(()=>{}),{once:true});
document.addEventListener('click',event=>{
  if(!event.target?.closest?.('#generateEnglishHoroscope,#generateTamilHoroscope'))return;
  for(const id of ['smvHoroscopePaidEntryEnglish','smvHoroscopePaidEntryTamil']){
    const root=document.getElementById(id);
    if(root)root.classList.add('hidden');
  }
},true);
})();
/*
  PUBLIC NAKSHATRA PORUTHAM FAST PATH

  marriage-matching.js calls getChart(prefix, true) for public Nakshatra
  Porutham, but the current getChart() does not pass that basicOnly flag into
  SMVOffline.full(). The offline engine itself already supports
  body.basicOnly === true and then skips Tajaka, Advanced, Panchang, Transit
  and Dasa.

  This narrow wrapper applies basicOnly:true ONLY while:
    - Marriage Matching calculation is actively running, and
    - the button is in publicPoruthamOnly mode.

  Full Matching, paid Full Matching and Horoscope calculations are untouched.
*/
(()=>{
'use strict';

function installPublicNakshatraBasicPath(){
  const offline=window.SMVOffline;
  if(!offline||typeof offline.full!=='function')return false;
  if(offline.full.__smvPublicNakshatraBasicFix===true)return true;

  const original=offline.full.bind(offline);

  const wrapped=async body=>{
    const button=document.getElementById('mmCheck');
    const publicOnly=button?.dataset?.publicPoruthamOnly==='1';
    const matchingBusy=window.__smvMatchingCalculationBusy===true;

    if(publicOnly&&matchingBusy){
      return original({...body,basicOnly:true});
    }

    return original(body);
  };

  Object.defineProperty(wrapped,'__smvPublicNakshatraBasicFix',{
    value:true,
    configurable:false
  });

  offline.full=wrapped;
  return true;
}

Promise.resolve(window.SMVEngineReady)
  .then(()=>installPublicNakshatraBasicPath())
  .catch(()=>{});

window.addEventListener('smv:engine-mode',()=>{
  installPublicNakshatraBasicPath();
});
})();
