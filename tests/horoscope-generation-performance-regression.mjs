import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');

const [
  debug,de441,swissBphs,swissChart,wrapper,engine,pvr,horoscope
]=await Promise.all([
  read('public/horoscope/offline/performance-debug.mjs'),
  read('public/horoscope/offline/true-bphs-de441-engine.browser.mjs'),
  read('public/horoscope/offline/true-bphs-swiss-engine.browser.mjs'),
  read('public/horoscope/offline/swiss_vedic.browser.mjs'),
  read('public/horoscope/offline/server-wrapper.browser.mjs'),
  read('public/horoscope/offline/offline-engine.mjs'),
  read('public/horoscope/offline/pvr-longevity-sodhya-timing.browser.mjs'),
  read('public/horoscope/horoscope.js')
]);

test('calculation timings are disabled unless the user explicitly enables the temporary diagnostic',()=>{
  assert.match(debug,/get\('smv-horoscope-timing'\)\s*===\s*'1'/);
  assert.match(debug,/if \(enabled\)/);
  assert.match(debug,/Generate click → report visible/);
  assert.match(debug,/performance\.getEntriesByType\('resource'\)/);
  assert.match(debug,/export \{[\s\S]*startHoroscopeTiming[\s\S]*endHoroscopeTiming/);
  assert.equal(/localStorage|sessionStorage|fetch\(/.test(debug),false,
    'diagnostic does not persist or transmit information');
  assert.match(debug,/no birth details or account identifiers are recorded/i);
});

test('the primary DE441 path loads only the Swiss ephemeris group for the UTC birth epoch',()=>{
  assert.match(de441,/getSwe\(\{date:new Date\(civil\.utcMs\)\.toISOString\(\)\.slice\(0,10\)\}\)/);
  assert.doesNotMatch(de441,/const swe=await getSwe\(\);/);
  assert.match(de441,/fetchDe441BarycentricStates\(jdTdb/);
  assert.match(de441,/calculateDe441CheshtaInputs\(/);
  assert.match(de441,/assembleBphsShadbala\(/);
  assert.match(de441,/DE441 Horizons vector requests/);
});

test('offline True BPHS fallback loads only natal-date solar-window ephemeris groups',()=>{
  assert.match(swissBphs,/createTrueBphsShadbalaSwissEngine\(\{initialDate=null\}=\{\}\)/);
  assert.match(swissBphs,/initialDate\?await getSwe\(\{date:String\(initialDate\)\}\):await getSwe\(\)/);
  assert.match(swissBphs,/new Date\(civilBirth\.utcMs-2\*DAY_MS\)/);
  assert.match(swissBphs,/new Date\(civilBirth\.utcMs\+2\*DAY_MS\)/);
  assert.match(swissBphs,/swissEphemerisFilesForDate/);
  assert.doesNotMatch(swissBphs,/requires all eight \.se1 files/);
  assert.match(swissBphs,/TRUE_BPHS_SHADBALA_SWISS_EPHE/);
});

test('ordinary Swiss natal charts preload only the birth solar-window groups',()=>{
  assert.match(swissChart,/async function ensureSwissBirthSolarWindow\(date\)/);
  assert.match(swissChart,/\[-2,0,2\]/);
  assert.match(swissChart,/new Date\(base\+delta\*86400000\)/);
  assert.doesNotMatch(swissChart,/\bDAY_MS\b/,'birth solar-window date offsets must not depend on an undefined constant');
  assert.match(swissChart,/value\.ensureEphemerisFilesForDate\(day\)/);
  assert.match(swissChart,/export async function calculateSwiss\(input\)[\s\S]*ensureSwissBirthSolarWindow/);
  assert.match(swissChart,/bookUpagrahas\(date,time,latitude,longitude,offsetMinutes,hs\)/);
});

test('independent Swiss D1 and True BPHS calculations begin concurrently without changing result precedence',()=>{
  assert.match(wrapper,/const \[chart,swissResult\]=await Promise\.all\(\[/);
  assert.match(wrapper,/calculateSwiss\(input\)/);
  assert.match(wrapper,/calculateProductionTrueBphs\(input\)/);
  assert.match(wrapper,/applyTrueBphsResultToChart\(chart,swissResult\)/);
  assert.match(wrapper,/getTrueBphsSwissEngine\(request\.date\)/);
  assert.match(wrapper,/Swiss D1 chart, Bhava and Upagraha/);
  assert.match(wrapper,/True BPHS Shadbala \/ DE441/);
});

test('Full report stage timers separate Tajaka, Advanced, Panchang, Transit and Dasa calculations',()=>{
  for(const label of [
    'D1 chart resolution','Tajaka annual-return search','Advanced / Dasa module loading',
    'Advanced astrology calculations','Birth-time Panchang','Daily Panchang',
    'Daily planetary transit','Dasa / Phase 4 calculation'
  ]) assert.ok(engine.includes(label),'Missing stage timing: '+label);
  assert.match(engine,/endHoroscopeTiming\(engineTotalTiming\)/);
  assert.match(horoscope,/Basic birth\/daily Panchang \+ daily Transit/);
  assert.match(horoscope,/Subha Janana calculation/);
  assert.match(horoscope,/Panchang report rendering/);
});

test('15-year PVR refinement stays separate and loads transit date groups only when reached',()=>{
  assert.match(pvr,/getSwe\(\{date:firstDate\}\)/);
  assert.match(pvr,/loadedEphemerisGroups/);
  assert.match(pvr,/await swe\.ensureEphemerisFilesForDate\?\.\(dateIso\)/);
  assert.match(pvr,/PVR 15-year transit windows \(background\)/);
  assert.match(pvr,/calculateSodhyaPindaTransitWindowsCore/);
  assert.match(pvr,/export async function calculateSodhyaPindaTransitWindows\(rows,options=\{\}\)/);
});

console.log('Horoscope generation performance instrumentation and lazy ephemeris checks passed.');
