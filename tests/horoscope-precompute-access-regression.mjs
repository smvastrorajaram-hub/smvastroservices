import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const horoscope=read('public/horoscope/horoscope.js');
const form=read('public/horoscope/horoscope-form.js');
const worker=read('public/horoscope/offline/horoscope-precompute.worker.mjs');
const engine=read('public/horoscope/offline/offline-engine.mjs');
const wrapper=read('public/horoscope/offline/server-wrapper.browser.mjs');
const policy=read('public/horoscope/config.js');
const sw=read('public/horoscope/sw.js');

let checks=0;
const yes=(value,message)=>{assert.ok(value,message);checks++;};
const no=(value,message)=>{assert.equal(value,false,message);checks++;};

// The background path is memory-only and checks the canonical current policy
// before it starts any Full calculation.
yes(horoscope.includes('const smvPreparedFullCache=new Map()'),'prepared Full reports stay in a process-memory cache');
yes(horoscope.includes("const policy=await window.__smvFeatureState?.('advanced_analysis')"),'background precompute reads the canonical Advanced Analysis access state');
yes(horoscope.includes('policy?.fullAllowed!==true||window.__smvHoroscopeGenerating')||horoscope.includes('policy?.fullAllowed!==true'),'precompute is skipped unless Full access is currently allowed');
yes(horoscope.includes("new Worker(url,{type:'module',name:'smv-horoscope-full-precompute'})"),'full calculations are delegated to a module worker');
yes(horoscope.includes('window.__smvTakePreparedChartHoroscope=smvTakePreparedChart'),'pre-access reuse exposes only the public natal chart, never cached Advanced data');
yes(horoscope.includes('return entry.full?.chart||null;'),'pre-access cache API returns only the public D1 chart');
no(horoscope.includes('window.__smvTakePreparedFullHoroscope'),'no global API exposes the cached paid Full report before access');
const fullGuardAt=horoscope.indexOf('async function smvPrepareAuthorizedFull');
const fullCacheReadAt=horoscope.indexOf('let ready=smvTakePreparedFull',fullGuardAt);
yes(fullGuardAt>=0&&fullCacheReadAt>fullGuardAt&&horoscope.slice(fullGuardAt,fullCacheReadAt).includes('window.__smvFullHoroscopeAccessGranted!==true'),'Full cache lookup is guarded by the access-approved callback flag');
yes(horoscope.includes("String(body?.date||'')")&&horoscope.includes('new Date().getFullYear()'),'cache identity includes natal birth data and Tajaka target year');
yes(horoscope.includes('window.__smvPrepareAuthorizedFullHoroscope=smvPrepareAuthorizedFull')&&horoscope.includes('window.__smvFullHoroscopeAccessGranted!==true'),'cached Advanced data is returned only inside an access-approved callback');
yes(horoscope.includes('copy.dailyPanchang=window.SMVOffline.panchang(dailyBody)')&&horoscope.includes('copy.transit=window.SMVOffline.transit(dailyBody)'),'daily Panchang and Transit are refreshed at Generate time');

// Both generators retain the canonical gate; cached Full data is consumed only
// inside the callback supplied to that gate or the verified payment unlock.
yes(horoscope.includes("window.__smvRequireHoroscopeFeatureAccess('advanced_analysis',advRoot,runAdvancedAfterAccess)"),'Tamil report still passes through the canonical access guard');
yes(horoscope.includes('try{readyFull=await window.__smvPrepareAuthorizedFullHoroscope?.(calculationBody,dailyDate,dailyTime)||null;}finally{window.__smvFullHoroscopeAccessGranted=false;}'),'Tamil Full cache is consumed only while the canonical access callback is active');
yes(form.includes("window.__smvRequireHoroscopeFeatureAccess('advanced_analysis',englishAdvancedRoot,runEnglishAdvanced)"),'English report still passes through the canonical access guard');
yes(form.includes('cachedFull:readyFull')&&form.includes('window.__smvFullHoroscopeAccessGranted=true'),'English Full cache is passed only after the canonical access callback grants it');
yes(form.includes('verifyCompleteAdvanced();'),'English complete-report validation remains active');

// Preserve Admin ON/OFF and paid/free policy semantics verbatim.
yes(policy.includes("state.mode==='off_public_basic'"),'Admin public Basic mode remains distinct');
yes(policy.includes("state.mode==='off_full_no_export'"),'Admin ON + Rs.0 signed-in Full/no-export mode remains distinct');
yes(policy.includes("state.mode==='paid'&&state.loggedIn===true&&"),'Admin ON + positive-price paid mode keeps its special Generate restriction');
yes(policy.includes('if(state.fullAllowed){'),'only canonical Full-allowed states bypass the payment lock');
yes(policy.includes('const paidFullReportLaunch=window.__smvPaidFullReportLaunch===true;'),'the explicit paid Full-report launch marker remains enforced');
yes(policy.includes("mode==='off_free_full_no_export'"),'Admin OFF + Rs.0 no-export mode remains distinct');

// The worker invokes the same complete offline engine; it does not create a
// Basic-only substitute or change the astronomical calculation engine.
yes(worker.includes("import './offline-engine.mjs")&&worker.includes('globalThis.SMVOfflineEngine?.full'),'worker imports and reads the canonical offline engine global export');
yes(worker.includes('result?.meta?.complete===true'),'worker returns only complete Full reports');
no(worker.includes('basicOnly:true'),'worker never downgrades a Full request to Basic');
yes(engine.includes('findTajakaAnnualChart(body,targetYear)'),'the existing Tajaka calculation remains in the Full engine');
yes(wrapper.includes('for(let i=0;i<28;i++)'),'Tajaka root refinement keeps sub-minute precision with 28 bisections');
yes(wrapper.includes('let lo=null,hi=null,loDiff=null;'),'Tajaka bisection retains the bracket endpoint instead of recalculating it every iteration');
const bisection=wrapper.slice(wrapper.indexOf('for(let i=0;i<28;i++)'),wrapper.indexOf('const ret=new Date',wrapper.indexOf('for(let i=0;i<28;i++)')));
yes((bisection.match(/calculateSwissSync\(/g)||[]).length===1,'each Tajaka bisection iteration performs one Swiss evaluation, not two');

// Worker is included in the offline Horoscope shell; no user storage is cleared.
yes(sw.includes("'./offline/horoscope-precompute.worker.mjs'"),'the Horoscope worker is included in the offline cache');
no(horoscope.includes('localStorage.clear('),'precompute does not clear user localStorage');
no(horoscope.includes('caches.delete('),'precompute does not clear browser caches');

console.log(JSON.stringify({pass:true,checks,scope:'Tamil/English access-aware Full precompute, Admin ON/OFF and paid-mode boundaries, worker engine parity, Tajaka precision, offline worker cache'}));
