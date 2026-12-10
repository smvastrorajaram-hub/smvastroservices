import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const matching=readFileSync(new URL('../public/horoscope/marriage-matching.js',import.meta.url),'utf8');
const policy=readFileSync(new URL('../public/horoscope/config.js',import.meta.url),'utf8');
const form=readFileSync(new URL('../public/horoscope/horoscope-form.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../public/horoscope/index.html',import.meta.url),'utf8');
const adminMain=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const adminPublic=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const adminScript=readFileSync(new URL('../smvastro.mjs',import.meta.url),'utf8');
const backend=readFileSync(new URL('../server.js',import.meta.url),'utf8');
const reportStore=readFileSync(new URL('../public/horoscope/report-store.mjs',import.meta.url),'utf8');
const workers=[
 readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),
 readFileSync(new URL('../public/horoscope/sw.js',import.meta.url),'utf8'),
 readFileSync(new URL('../public/horoscope/calendar/sw.js',import.meta.url),'utf8')
];
let checks=0;
const yes=(value,message)=>{assert.ok(value,message);checks++;};
const no=(value,message)=>{assert.equal(value,false,message);checks++;};

function policyHarness({enabled,price,loggedIn=false,entitled=false,responses=null}){
 let requests=0;
 const sequence=responses||[{status:200,body:{
  advanced_analysis:{enabled,price},marriage_matching:{enabled,price}
 }}];
 const sandbox={
  console,URL,Headers,Response,Promise,Date,
  location:{href:'https://horoscope.smvastroservices.in/'},
  document:{
   documentElement:{lang:'ta'},
   body:{classList:{contains:()=>false}},
   addEventListener(){},
   getElementById(){return null},
   querySelector(){return null}
  },
  localStorage:{removeItem(){}},
  setTimeout(callback){callback();return 0;},
  queueMicrotask(callback){callback();},
  addEventListener(){},
  fetch:async()=>{
   const item=sequence[Math.min(requests,sequence.length-1)];
   requests++;
   return new Response(JSON.stringify(item.body||{}),{
    status:item.status,
    headers:{'Content-Type':'application/json',...(item.headers||{})}
   });
  },
  __smvEnsureHoroscopeAuthReady:async()=>true,
  __smvHoroscopeLoggedIn:()=>loggedIn,
  __smvHasPaidFeatureAccess:async()=>entitled
 };
 sandbox.window=sandbox;
 vm.runInNewContext(policy,sandbox,{filename:'public/horoscope/config.js'});
 return {state:(feature='advanced_analysis')=>sandbox.__smvFeatureState(feature),requestCount:()=>requests};
}

// Price ₹0: Basic before Login, Full after Customer Login, with no payment.
 // The result must be identical regardless of stale legacy ON/OFF flags.
for(const legacyEnabled of [false,true]){
 for(const feature of ['advanced_analysis','marriage_matching']){
  for(const loggedIn of [false,true]){
   const state=await policyHarness({enabled:legacyEnabled,price:0,loggedIn}).state(feature);
   yes(state.mode===(loggedIn?'free_full':'basic'),'₹0 uses Basic before Login and Full after Login, independently of the legacy flag');
   yes(state.fullAllowed===loggedIn&&state.entitled===loggedIn,'₹0 Full entitlement follows Customer Login only');
   yes(state.exportAllowed===loggedIn,'₹0 Save/Print is available only for the logged-in Full report');
  }
 }
}

// Price ₹1+: Basic is retained before/after Login; only verified payment unlocks Full.
for(const legacyEnabled of [false,true]){
 for(const feature of ['advanced_analysis','marriage_matching']){
  const guest=await policyHarness({enabled:legacyEnabled,price:1,loggedIn:false}).state(feature);
  yes(guest.mode==='paid'&&guest.fullAllowed===false,'₹1+ remains Basic before Login regardless of the legacy flag');
  const member=await policyHarness({enabled:legacyEnabled,price:1,loggedIn:true,entitled:false}).state(feature);
  yes(member.mode==='paid'&&member.fullAllowed===false,'₹1+ remains Basic after Login until verified payment');
  const paid=await policyHarness({enabled:legacyEnabled,price:1,loggedIn:true,entitled:true}).state(feature);
  yes(paid.mode==='paid'&&paid.fullAllowed===true&&paid.exportAllowed===true,'Verified payment unlocks Full and Save/Print for ₹1+');
 }
}
{
 const state=await policyHarness({enabled:true,price:0.5,loggedIn:false}).state();
 yes(state.mode==='basic'&&state.actualPrice===0,'Invalid sub-₹1 legacy prices are normalized to the ₹0 policy');
}

// A Render cold-start 503 is retried. If it still fails, the access policy is fail-closed.
{
 const h=policyHarness({
  enabled:true,price:1,
  responses:[
   {status:503,body:{error:'Service is starting'}},
   {status:200,body:{advanced_analysis:{enabled:true,price:1},marriage_matching:{enabled:true,price:1}}}
  ]
 });
 const state=await h.state();
 yes(h.requestCount()===2,'A transient Render 503 is retried before resolving Admin settings');
 yes(state.mode==='paid','The successful retry uses the current Admin paid mode');
}

// The Free Render service may take longer to wake: use all five bounded attempts,
// honour a Retry-After response, and fail closed only after the retry budget is exhausted.
{
 const h=policyHarness({
  enabled:true,price:1,
  responses:[
   {status:503,headers:{'Retry-After':'1'},body:{error:'Service is starting'}},
   {status:503,body:{error:'Service is starting'}},
   {status:503,body:{error:'Service is starting'}},
   {status:503,body:{error:'Service is starting'}},
   {status:200,body:{advanced_analysis:{enabled:true,price:1},marriage_matching:{enabled:true,price:1}}}
  ]
 });
 const state=await h.state();
 yes(h.requestCount()===5,'Render Admin settings retry through the fifth bounded request');
 yes(state.mode==='paid','The fifth successful response applies the current Admin paid mode');
}
{
 const h=policyHarness({
  enabled:true,price:1,
  responses:Array.from({length:5},()=>({status:503,body:{error:'Service is still starting'}}))
 });
 const state=await h.state();
 yes(h.requestCount()===5,'A persistent Render 503 stops at the five-attempt retry limit');
 yes(state.mode==='online_unavailable'&&state.fullAllowed===false,'Persistent Admin settings failure remains fail-closed');
}

// Horoscope still uses the canonical access guard and does not bypass its complete report check.
yes(form.includes("__smvRequireHoroscopeFeatureAccess('advanced_analysis',englishAdvancedRoot,runEnglishAdvanced)"),'Horoscope uses the shared policy before Advanced Analysis');
yes(form.includes('verifyCompleteAdvanced();'),'Horoscope retains the complete report validation guard');
yes(form.includes("target.classList.remove('hidden');target.setAttribute('aria-busy','false');"),'The Basic result is explicitly released when Full access is denied');

// Marriage keeps the manual Rasi + Nakshatra route Basic-only in every state.
yes(matching.includes('mmFullAccess=state.fullAllowed===true;'),'Matching uses the canonical Full-access decision');
yes(matching.includes("btn.dataset.publicPoruthamOnly=mmFullAccess?'0':'1';"),'The birth-details button switches between Basic and Full from entitlement');
yes(matching.indexOf('id="mmManualSection"')<matching.indexOf('id="mmFullMatchingSection"'),'Basic Rasi/Nakshatra entry is mounted above Full Marriage Matching');
yes(matching.includes('const positivePrice=actualAmount>=1;'),'Matching derives the paid route from price only');
yes(matching.includes('if(manualSection)manualSection.hidden=false;')&&matching.includes('if(manualEntry)manualEntry.hidden=false;'),'Manual Rasi + Nakshatra Basic matching remains visible in every access state');
yes(matching.includes('if(dobEntry)dobEntry.hidden=false;'),'DOB-based Basic Matching remains available before and after Login at every price');
yes(matching.includes('if(positivePrice&&state.mode===\'paid\'&&gate&&typeof window.__smvRenderFeatureLock===\'function\')'),'A positive price shows the pre-login Full Matching index and Login-to-Pay CTA');
yes(matching.includes("btn.dataset.publicPoruthamOnly='1';")&&matching.includes("btn.textContent=T('Check Basic Nakshatra Matching'"),'Logged-in unpaid customers retain the Basic DOB Matching button while Full payment remains separate');
yes(matching.includes("},'mmManualResult');")&&matching.includes('id="mmManualResult"'),'Basic manual result has its own output area');
yes(matching.includes("fullReport:true,generationLanguage:lang()"),'Only the Full Matching renderer marks its report as Full');
yes(policy.includes("window.addEventListener('smv:marriage-matching-rendered',enforceFullReportPolicy,true)"),'Full-report eligibility is also checked after Matching language re-renders');
yes(reportStore.includes("window.addEventListener('smv:marriage-matching-rendered'"),'Save / Print controls are reattached after an approved Matching language re-render');
no(matching.includes('adminOnPositive')||matching.includes('adminOffPositive')||matching.includes('adminOffZero'),'Marriage Matching no longer branches on old Admin ON/OFF states');
no(matching.includes("preview.querySelector('[data-smv-unlock]')?.remove();"),'The pre-login Matching Login/Pay CTA is retained');
no(matching.includes('#smvMarriageMatching #mmPaidFeaturePreview button{display:none!important}'),'The pre-login Matching CTA is not hidden by CSS');

// Both paid-entry experiences are visible before Login; actual payment remains report-specific.
yes(policy.includes("T('Login to Pay','Login செய்து கட்டணம் செலுத்தவும்')"),'The paid CTA clearly indicates Login and payment');
yes(policy.includes('function syncHoroscopePaidEntry()'),'Horoscope has a pre-calculation paid-benefit panel');
yes(html.includes('id="smvHoroscopePaidEntryEnglish"')&&html.includes('id="smvHoroscopePaidEntryTamil"'),'Both Horoscope language forms host the pre-login benefit panel');
yes(/config\.js\?v=[^"']+/.test(html),'Access config uses a cache-busted URL');
yes(html.includes('horoscope-form.js?v='),'Horoscope form uses its cache-busted URL');
yes(html.includes('horoscope.js?v='),'Horoscope renderer uses its cache-busted URL');
yes(html.includes('horoscope.css?v='),'Horoscope styles use their cache-busted URL');
yes(html.includes('marriage-matching.js?v=20261210-price-only-access-policy-v1'),'Marriage Matching uses the price-only policy cache-busted URL');
yes(html.includes('config.js?v=20261210-price-only-access-policy-v1'),'The shared access policy uses the updated cache-busted URL');
yes(html.includes('horoscope-form.js?v=20261210-price-only-access-policy-v1'),'The Full-report marker uses the updated cache-busted URL');
yes(matching.includes('function mmTamilReportText(value)'),'Full Matching has a shared Tamil formatter for dynamic chart facts');
yes(matching.includes("window.__smvLocalizeTamilResult(holder,'ta')"),'Full Matching reuses the published Horoscope Tamil localization service rather than a report-only word list');
yes(matching.includes("function mmReportValue(value){return lang()==='en'?mmEnglishReportText(value):mmTamilReportText(value);}"),'Full Matching dynamic report values select the correct English or Tamil formatter');
yes(matching.includes('return mmReportValue(x);'),'Unknown Tamil hit patterns fall back through the shared Tamil formatter, not raw English');


// Admin Dashboard exposes only the two price values and verifies the saved policy.
no(adminMain.includes('advancedAnalysisPaymentEnabled')||adminMain.includes('marriageMatchingPaymentEnabled')||
   adminPublic.includes('advancedAnalysisPaymentEnabled')||adminPublic.includes('marriageMatchingPaymentEnabled'),'Both Admin dashboards remove the ON/OFF controls');
yes(adminMain.includes('id="advancedAnalysisPrice"')&&adminMain.includes('id="marriageMatchingPrice"')&&
    adminPublic.includes('id="advancedAnalysisPrice"')&&adminPublic.includes('id="marriageMatchingPrice"'),'Both Admin dashboards retain the two Price Set inputs');
no(adminScript.includes('advancedAnalysisPaymentEnabled')||adminScript.includes('marriageMatchingPaymentEnabled'),'Admin Save no longer reads ON/OFF controls');
yes(adminScript.includes('const payload={advancedAnalysisPrice:ap,marriageMatchingPrice:mp};'),'Admin Save sends only the two price values');
yes(adminScript.includes("renderApi('/horoscope-feature-config',{method:'GET'})"),'Admin Save reads the public policy back and verifies the stored values');
yes(adminScript.includes("if(!apText||!mpText)"),'Admin Save rejects an empty price instead of treating it as ₹0');
yes(backend.includes("if(!apText||!mpText)return res.status(400)"),'Server also rejects empty price values');

// Server normalization and payment eligibility ignore all legacy ON/OFF values.
const policyStart=backend.indexOf('function normalizeHoroscopeFeature(');
const policyEnd=backend.indexOf('\nfunction cleanReportKey(',policyStart);
assert.ok(policyStart>=0&&policyEnd>policyStart,'Server price normalizer block is present');
const serverPolicy=vm.runInNewContext(backend.slice(policyStart,policyEnd)+';({normalizeHoroscopeFeature,normalizeHoroscopeSettings,horoscopeFeaturePrice})');
const zeroOn=serverPolicy.normalizeHoroscopeFeature(true,0);
const positiveOff=serverPolicy.normalizeHoroscopeFeature(false,1);
yes(zeroOn.enabled===false&&zeroOn.price===0,'Server treats legacy ON + ₹0 as the Basic/Login-free-Full policy');
yes(positiveOff.enabled===true&&positiveOff.price===1,'Server treats legacy OFF + ₹1 as the paid policy');
const legacySettings=serverPolicy.normalizeHoroscopeSettings({advancedAnalysisEnabled:false,advancedAnalysisPrice:2,marriageMatchingEnabled:true,marriageMatchingPrice:0});
yes(legacySettings.advancedAnalysisEnabled===true&&legacySettings.marriageMatchingEnabled===false,'Server derives compatibility flags from price and ignores stored flags');
yes(serverPolicy.horoscopeFeaturePrice(legacySettings,'advanced_analysis').price===2&&
    serverPolicy.horoscopeFeaturePrice(legacySettings,'marriage_matching').price===0,'Payment eligibility is determined by the saved price values');
const adminSaveStart=backend.indexOf('app.post("/admin/horoscope-feature-settings"');
const adminSaveEnd=backend.indexOf('app.post("/horoscope-payment/create-order"',adminSaveStart);
const adminSaveRoute=backend.slice(adminSaveStart,adminSaveEnd);
no(adminSaveRoute.includes('b.advancedAnalysisEnabled')||adminSaveRoute.includes('b.marriageMatchingEnabled'),'Server Admin Save ignores legacy toggle request fields');
yes(adminSaveRoute.includes('(ap>0&&ap<1)')&&adminSaveRoute.includes('(mp>0&&mp<1)'),'Server accepts only ₹0 or ₹1+ for either feature');
const orderStart=backend.indexOf('app.post("/horoscope-payment/create-order"');
const orderEnd=backend.indexOf('app.post("/horoscope-payment/verify"',orderStart);
const orderRoute=backend.slice(orderStart,orderEnd);
no(orderRoute.includes('f.enabled'),'Razorpay order creation uses the price, not the compatibility flag');

// All three products share the marker. Existing offline/user data is not cleared.
const releases=workers.map(source=>/const SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'([^']+)'\s*:\s*'([^']+)'/.exec(source));
yes(releases.every(Boolean),'All three Service Workers declare host-specific cache releases');
yes(releases.every(match=>match&&match[1]&&match[2]),'Each Service Worker declares independent host-specific cache releases');
no(policy.includes('localStorage.clear('),'The policy does not clear origin-wide localStorage');
no(policy.includes('caches.delete('),'The policy does not clear Cache Storage');

console.log(JSON.stringify({pass:true,checks,scope:'Price-only 0/1 access, Admin save verification, verified Full exports, Render retry, Basic matching and cache releases'}));
