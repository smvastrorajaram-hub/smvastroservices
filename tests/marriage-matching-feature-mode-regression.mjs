import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const matching=readFileSync(new URL('../public/horoscope/marriage-matching.js',import.meta.url),'utf8');
const policy=readFileSync(new URL('../public/horoscope/config.js',import.meta.url),'utf8');
const form=readFileSync(new URL('../public/horoscope/horoscope-form.js',import.meta.url),'utf8');
const reportStore=readFileSync(new URL('../public/horoscope/report-store.mjs',import.meta.url),'utf8');
const server=readFileSync(new URL('../server.js',import.meta.url),'utf8');
const adminHtml=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const publicAdminHtml=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const adminJs=readFileSync(new URL('../smvastro.mjs',import.meta.url),'utf8');
const publicAdminJs=readFileSync(new URL('../public/smvastro.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../public/horoscope/index.html',import.meta.url),'utf8');
const workers=[
 readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),
 readFileSync(new URL('../public/horoscope/sw.js',import.meta.url),'utf8'),
 readFileSync(new URL('../public/horoscope/calendar/sw.js',import.meta.url),'utf8')
];
let checks=0;
const yes=(value,message)=>{assert.ok(value,message);checks++;};
const no=(value,message)=>{assert.equal(value,false,message);checks++;};

function policyHarness({price,loggedIn=false,entitled=false,responses=null}){
 let requests=0;
 const sequence=responses||[{status:200,body:{
  advanced_analysis:{enabled:true,price},marriage_matching:{enabled:true,price}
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

// Admin OFF controls are removed. Both services are fixed to Admin ON.
// ₹0: Login before Full; Basic remains available through every input route.
{
 const guest=await policyHarness({price:0,loggedIn:false}).state();
 yes(guest.mode==='free_login_full'&&guest.fullAllowed===false,'₹0 remains Basic-only before Login');
 yes(guest.basicAllowed===true&&guest.exportAllowed===false,'₹0 visitor keeps Basic and has no Save/Print controls');
 const member=await policyHarness({price:0,loggedIn:true}).state();
 yes(member.mode==='free_login_full'&&member.fullAllowed===true,'₹0 Login unlocks Full without Payment');
 yes(member.exportAllowed===true&&member.saveRequiresLogin===false,'₹0 Full export is allowed only after Login');
}

// ₹1+: Basic before and after Login; Full only after verified payment.
{
 const guest=await policyHarness({price:1,loggedIn:false}).state();
 yes(guest.mode==='paid'&&guest.fullAllowed===false,'₹1+ remains Basic-only before Login');
 yes(guest.basicAllowed===true&&guest.exportAllowed===false,'₹1+ visitor retains Basic but no Save/Print');
 const member=await policyHarness({price:1,loggedIn:true,entitled:false}).state();
 yes(member.mode==='paid'&&member.fullAllowed===false,'₹1+ Login alone does not unlock Full before payment');
 yes(member.basicAllowed===true&&member.exportAllowed===false,'₹1+ logged-in unpaid member retains Basic and no exports');
 const paid=await policyHarness({price:1,loggedIn:true,entitled:true}).state();
 yes(paid.fullAllowed===true&&paid.entitled===true,'Verified payment unlocks Full');
 yes(paid.exportAllowed===true&&paid.saveRequiresLogin===false,'Verified Full report exports are available after Login');
}

// The same price-only rule applies to Marriage Matching.
for(const feature of ['advanced_analysis','marriage_matching']){
 const zeroGuest=await policyHarness({price:0}).state(feature);
 const zeroMember=await policyHarness({price:0,loggedIn:true}).state(feature);
 const paidGuest=await policyHarness({price:1}).state(feature);
 const paidMember=await policyHarness({price:1,loggedIn:true,entitled:true}).state(feature);
 yes(zeroGuest.fullAllowed===false&&zeroMember.fullAllowed===true,'₹0 requires Login to unlock Full for '+feature);
 yes(paidGuest.fullAllowed===false&&paidMember.fullAllowed===true,'₹1+ requires verified payment for '+feature);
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
 yes(state.mode==='paid'&&state.fullAllowed===false,'The successful retry still applies the positive-price Basic/Payment policy');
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
 yes(state.mode==='paid'&&state.fullAllowed===false,'The fifth successful response applies the positive-price Basic/Payment policy');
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

// Marriage keeps all Basic routes visible; the Rasi/Nakshatra route stays Basic even after Login.
yes(matching.includes('mmFullAccess=state.fullAllowed===true;'),'Matching uses the canonical Full-access decision');
yes(matching.includes('if(manualSection)manualSection.hidden=false;'),'Rasi/Nakshatra manual form remains visible before and after Login');
yes(matching.includes('if(manualEntry)manualEntry.hidden=false;'),'Manual Rasi/Nakshatra inputs remain available to every visitor');
yes(matching.includes('if(dobEntry)dobEntry.hidden=false;'),'Bride/Groom birth-details form remains visible before and after Login');
yes(matching.includes('if(fullSection)fullSection.hidden=false;'),'Matching feature descriptions remain visible before and after Login');
yes(matching.includes("btn.dataset.publicPoruthamOnly=mmFullAccess?'0':'1';"),'DOB Matching stays Basic until the shared policy grants Full');
yes(matching.includes("const runPublicPorutham=()=>withMatchingRun('public',async out=>"),'The Basic DOB route calculates both charts with the public Basic path');
yes(matching.includes("const runManualPorutham=()=>withMatchingRun('manual',async out=>"),'The Rasi/Nakshatra manual route has its own Basic-only calculation');
yes(matching.includes("const paidMode=state.mode==='paid'&&actualAmount>=1;"),'Matching payment gate is controlled by positive price, not the Admin switch');
yes(matching.includes('if(paidMode&&gate&&typeof window.__smvRenderFeatureLock'), 'Positive price displays the configured payment gate with Matching features');
yes(matching.includes("if(visitor){\n    const preview=document.createElement('div');preview.id='mmPaidFeaturePreview'"), 'Pre-login positive-price visitors see Login-to-Pay');
yes(matching.includes("}else if(!mmFullAccess&&paidRoot){"),'Logged-in unpaid members see the Payment button while Basic forms remain available');
yes(matching.includes("const fresh=await window.__smvFeatureState?.('marriage_matching');"),'Matching rechecks verified payment before enabling Full calculation');
yes(matching.indexOf('id="mmManualSection"')<matching.indexOf('id="mmFullMatchingSection"'),'Basic Rasi/Nakshatra entry appears before the birth-details Full section');
// Both paid-entry experiences are visible before Login; actual payment remains report-specific.
yes(policy.includes("T('Login to Pay','Login செய்து கட்டணம் செலுத்தவும்')"),'The paid CTA clearly indicates Login and payment');
yes(policy.includes('function syncHoroscopePaidEntry()'),'Horoscope has a pre-calculation paid-benefit panel');
yes(html.includes('id="smvHoroscopePaidEntryEnglish"')&&html.includes('id="smvHoroscopePaidEntryTamil"'),'Both Horoscope language forms host the pre-login benefit panel');
yes(/config\.js\?v=[^"']+/.test(html),'Access config uses a cache-busted URL');
yes(html.includes('horoscope-form.js?v='),'Horoscope form uses its cache-busted URL');
yes(html.includes('horoscope.js?v='),'Horoscope renderer uses its cache-busted URL');
yes(html.includes('horoscope.css?v='),'Horoscope styles use their cache-busted URL');
yes(html.includes('marriage-matching.js?v=20261210-price-login-gate-v1'),'Marriage Matching uses its current cache-busted URL');
yes(html.includes('report-store.mjs?v=20261210-login-only-exports-v1'),'Save/Print report store uses its current cache-busted URL');
yes(policy.includes("state.mode==='free_login_full'&&!state.loggedIn"),'Zero-price visitors are Basic-only without a Payment gate');
yes(policy.includes('function renderFreeFeatureIndex(root,feature)'),'Zero-price Horoscope still shows feature descriptions without a Payment gate');
yes(policy.includes('setPaidModeGenerateLabels(state.fullAllowed!==true);'),'Horoscope action label reflects Basic versus Full access');
yes(reportStore.includes('function attachEligibleReport(event)'),'Report exports use a shared eligibility check');
yes(reportStore.includes("window.addEventListener('smv:marriage-matching-rendered',attachEligibleReport);"),'Save/Print controls persist after Matching language switches');
yes(reportStore.includes('if(owner()&&!detail?.basicOnly&&!detail?.noSavePrint&&!detail?.saveRequiresLogin)'),'Save/Print only attaches to logged-in, Full reports');
no(/off_public_basic|off_free_full|off_full_no_export|off_full_export/.test(policy),'The Admin OFF access-policy branches are removed');
no(/adminOffPositive|adminOffZero|adminOnPositive/.test(matching),'Marriage Matching no longer has separate Admin ON/OFF access branches');
yes(server.includes('return {enabled:true,price:savedPrice};'),'Backend always normalizes both Horoscope features to Admin ON');
yes(server.includes('return {price,paymentRequired:price>=1};'),'Backend derives the Payment gate from positive price only');
yes(server.includes('advancedAnalysisEnabled:true,advancedAnalysisPrice:ap,marriageMatchingEnabled:true'),'Admin save persists both services as ON');
yes(server.includes('if(!Number.isFinite(f.price)||Number(f.price)<1)'), 'Server payment order requires a configured positive price');
no(server.includes('if(!f.enabled||!Number.isFinite(f.price)'), 'Server payment does not use an Admin OFF switch');
no(/id="advancedAnalysisPaymentEnabled"|id="marriageMatchingPaymentEnabled"/.test(adminHtml),'Admin dashboard removes the old OFF/ON dropdown controls');
no(/id="advancedAnalysisPaymentEnabled"|id="marriageMatchingPaymentEnabled"/.test(publicAdminHtml),'Public Admin dashboard removes the old OFF/ON dropdown controls');
yes(adminHtml.includes('Horoscope Price Set')&&!/ADMIN ON/.test(adminHtml),'Admin dashboard shows only the two price settings, with no Admin ON labels');
yes(adminHtml.includes('id="advancedAnalysisPrice"')&&adminHtml.includes('id="marriageMatchingPrice"'),'Admin dashboard keeps both Payment price inputs');
yes(publicAdminHtml.includes('Horoscope Price Set')&&!/ADMIN ON/.test(publicAdminHtml),'Public Admin dashboard shows only the two price settings, with no Admin ON labels');
no(/advancedAnalysisPaymentEnabled|marriageMatchingPaymentEnabled/.test(adminJs),'Admin dashboard JavaScript no longer reads removed OFF controls');
yes(adminJs.includes('advancedAnalysisEnabled:true')&&adminJs.includes('marriageMatchingEnabled:true'),'Admin dashboard always saves both features as ON');
yes(server.includes("'/admin/horoscope-feature-settings',"),'Saving Horoscope prices invalidates the cached Admin settings immediately');
yes(adminJs.includes('const SMV_ADMIN_DASHBOARD_TIMEOUT_MS=80000;'),'Admin dashboard allows the Render Free cold-start window.');
yes(publicAdminJs.includes('const SMV_ADMIN_DASHBOARD_TIMEOUT_MS=80000;'),'Published Cloudflare Admin module allows the Render Free cold-start window.');
yes(publicAdminJs.includes("withTimeout(renderApi('/admin-data',{method:'GET',timeoutMs:SMV_ADMIN_DASHBOARD_TIMEOUT_MS}),SMV_ADMIN_DASHBOARD_TIMEOUT_MS+5000)"),'Published Cloudflare Admin data request waits through the Render cold start.');
yes(adminJs.includes("timeoutMs:SMV_ADMIN_DASHBOARD_TIMEOUT_MS}),SMV_ADMIN_DASHBOARD_TIMEOUT_MS+5000)"),'Initial Admin load waits longer than the Render cold-start window.');
yes(adminJs.includes("renderApi('/admin-data',{method:'GET',timeoutMs:SMV_ADMIN_DASHBOARD_TIMEOUT_MS})"),'Admin workflow refresh uses the same cold-start-aware timeout.');

yes(matching.includes('function mmTamilReportText(value)'),'Full Matching has a shared Tamil formatter for dynamic chart facts');
yes(matching.includes("window.__smvLocalizeTamilResult(holder,'ta')"),'Full Matching reuses the published Horoscope Tamil localization service rather than a report-only word list');
yes(matching.includes("function mmReportValue(value){return lang()==='en'?mmEnglishReportText(value):mmTamilReportText(value);}"),'Full Matching dynamic report values select the correct English or Tamil formatter');
yes(matching.includes('return mmReportValue(x);'),'Unknown Tamil hit patterns fall back through the shared Tamil formatter, not raw English');


// All three products share the marker. Existing offline/user data is not cleared.
const releases=workers.map(source=>/const SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'([^']+)'\s*:\s*'([^']+)'/.exec(source));
yes(releases.every(Boolean),'All three Service Workers declare host-specific cache releases');
yes(releases.every(match=>match&&match[1]&&match[2]),'Each Service Worker declares independent host-specific cache releases');
no(policy.includes('localStorage.clear('),'The policy does not clear origin-wide localStorage');
no(policy.includes('caches.delete('),'The policy does not clear Cache Storage');

console.log(JSON.stringify({pass:true,checks,scope:'Fixed Admin ON, price-only Basic/Login/Payment policy, three Matching input routes, logged-in exports, and Admin ON price dashboard UI'}));
