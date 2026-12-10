import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const matching=readFileSync(new URL('../public/horoscope/marriage-matching.js',import.meta.url),'utf8');
const policy=readFileSync(new URL('../public/horoscope/config.js',import.meta.url),'utf8');
const form=readFileSync(new URL('../public/horoscope/horoscope-form.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../public/horoscope/index.html',import.meta.url),'utf8');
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

// Admin OFF + Rs.0: public Full access before Login; signed-in Full remains no-export.
for(const loggedIn of [false,true]){
 const h=policyHarness({enabled:false,price:0,loggedIn});
 const state=await h.state();
 yes(state.mode===(loggedIn?'off_free_full_no_export':'off_free_full'),'Admin OFF + Rs.0 selects the correct public/signed-in Full mode');
 yes(state.fullAllowed===true&&state.entitled===true,'Admin OFF + Rs.0 grants Full Horoscope and Advanced Analysis');
 yes(state.loggedIn===loggedIn,'Admin OFF + Rs.0 preserves the actual Login state');
 yes(state.exportAllowed===false,'Admin OFF + Rs.0 never enables Save/Print');
}

// Admin OFF + Rs.1: Basic remains public; verified Customer Login unlocks Full free.
{
 const guest=await policyHarness({enabled:false,price:1}).state();
 yes(guest.mode==='off_public_basic'&&guest.fullAllowed===false,'Admin OFF + Rs.1 remains Basic before Login');
 const member=await policyHarness({enabled:false,price:1,loggedIn:true}).state();
 yes(member.mode==='off_full_export'&&member.fullAllowed===true,'Admin OFF + Rs.1 grants free Full after Login');
 yes(member.actualPrice===1&&member.exportAllowed===true,'OFF + Rs.1 preserves the stored Admin price and export path');
}

// Admin ON + Rs.1: Basic is free; Full requires payment even after Login.
{
 const guest=await policyHarness({enabled:true,price:1}).state();
 yes(guest.mode==='paid'&&guest.fullAllowed===false,'Admin ON + Rs.1 keeps Full locked before Login');
 const member=await policyHarness({enabled:true,price:1,loggedIn:true,entitled:false}).state();
 yes(member.mode==='paid'&&member.fullAllowed===false,'Admin ON + Rs.1 requires verified payment after Login');
 const paid=await policyHarness({enabled:true,price:1,loggedIn:true,entitled:true}).state();
 yes(paid.fullAllowed===true&&paid.entitled===true,'Verified Admin ON + Rs.1 entitlement unlocks Full');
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

// Marriage Matching has only the two requested Admin policies.
for(const price of [0,1]){
 for(const loggedIn of [false,true]){
  const state=await policyHarness({enabled:false,price,loggedIn}).state('marriage_matching');
  yes(state.mode==='admin_off_full'&&state.fullAllowed===true,'Admin OFF ignores the stored price and always allows Full Matching');
  yes(state.exportAllowed===loggedIn&&state.saveRequiresLogin===!loggedIn,'Admin OFF keeps Save/Print visible while requiring Login until authenticated');
  yes(state.basicAllowed===false,'Admin OFF does not force a Basic-only result');
 }
}
for(const loggedIn of [false,true]){
 const state=await policyHarness({enabled:true,price:0,loggedIn}).state('marriage_matching');
 yes(state.mode==='admin_on_zero_disabled'&&state.fullAllowed===false,'Admin ON + Rs.0 disables Marriage Matching regardless of Login');
 yes(state.basicAllowed===false&&state.exportAllowed===false,'Admin ON + Rs.0 enables neither Basic, Full nor export');
}
{
 const guest=await policyHarness({enabled:true,price:450,loggedIn:false}).state('marriage_matching');
 yes(guest.mode==='paid'&&guest.price===450&&guest.actualPrice===450,'Admin ON keeps the configured Marriage Matching price before Login');
 yes(guest.basicAllowed===true&&guest.fullAllowed===false&&guest.exportAllowed===false,'Admin ON + paid price allows Basic only before Login');
 const member=await policyHarness({enabled:true,price:450,loggedIn:true,entitled:false}).state('marriage_matching');
 yes(member.mode==='paid'&&member.price===450&&member.fullAllowed===false,'Admin ON keeps Basic-only access and the same Admin price after Login until payment');
 const paid=await policyHarness({enabled:true,price:450,loggedIn:true,entitled:true}).state('marriage_matching');
 yes(paid.fullAllowed===true&&paid.exportAllowed===true&&paid.basicAllowed===false,'Only verified payment unlocks Full Matching and its Save/Print controls');
}
yes(matching.includes("state.mode==='admin_on_zero_disabled'"),'Matching hides itself when Admin is ON with Rs.0');
yes(matching.includes("const basicOnly=adminOnPaid&&state.fullAllowed!==true;"),'Admin ON paid mode uses Basic-only forms until entitlement');
yes(matching.includes("state.mode==='admin_on_zero_disabled'"),'Marriage Matching checks the canonical disabled state');
yes(policy.includes("mode:'admin_off_full'")&&policy.includes("mode:'admin_on_zero_disabled'"),'The canonical config defines the Admin OFF full and Admin ON zero-disabled modes');
yes(policy.includes("detail.saveRequiresLogin=state?.mode==='admin_off_full'&&!state.loggedIn;"),'Admin OFF marks guest Save/Print actions as Login-required');
yes(reportStore.includes("detail?.saveRequiresLogin===true"),'Report controls may appear before Login only for Admin OFF Marriage Matching');
yes(reportStore.includes("smv:marriage-matching-rendered"),'Save/Print controls are reattached after Tamil/English re-render');
yes(reportStore.includes("Customer Login is required to save or print this report."),'Guest Save/Print prompts Customer Login before saving');
yes(matching.includes("},'mmManualResult');")&&matching.includes('id="mmManualResult"'),'Basic result has its own output area and does not overwrite the Full result');
yes(matching.includes("refreshed?.fullAllowed!==true"),'Payment completion rechecks verified entitlement before Full calculation');

// Both paid-entry experiences are visible before Login; actual payment remains report-specific.
yes(policy.includes("T('Login to Pay','Login செய்து கட்டணம் செலுத்தவும்')"),'The paid CTA clearly indicates Login and payment');
yes(policy.includes('function syncHoroscopePaidEntry()'),'Horoscope has a pre-calculation paid-benefit panel');
yes(html.includes('id="smvHoroscopePaidEntryEnglish"')&&html.includes('id="smvHoroscopePaidEntryTamil"'),'Both Horoscope language forms host the pre-login benefit panel');
yes(/config\.js\?v=[^"']+/.test(html),'Access config uses a cache-busted URL');
yes(html.includes('horoscope-form.js?v='),'Horoscope form uses its cache-busted URL');
yes(html.includes('horoscope.js?v='),'Horoscope renderer uses its cache-busted URL');
yes(html.includes('horoscope.css?v='),'Horoscope styles use their cache-busted URL');
yes(html.includes('marriage-matching.js?v=20261121-bilingual-report-longevity-removal-v2'),'Marriage Matching uses its current cache-busted URL');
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

console.log(JSON.stringify({pass:true,checks,scope:'Admin OFF 0/1, Admin ON paid flow, Render retry, Horoscope/Matching visibility, pre-login paid CTAs, manual matching section, three-app cache markers'}));
