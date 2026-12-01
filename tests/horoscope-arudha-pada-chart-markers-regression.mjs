import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculateArudhaPadas,specialArudhaSign} from '../public/horoscope/offline/arudha-padas.browser.mjs';

const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const horoscope=read('public/horoscope/horoscope.js');
const advanced=read('public/horoscope/offline/astro_advanced.browser.mjs');
const sw=read('public/horoscope/sw.js');
const southCss=read('public/horoscope/horoscope.css');
const alternateCss=read('public/horoscope/chart-style.css');
const chartStyle=read('public/horoscope/chart-style.js');
const horoscopeIndex=read('public/horoscope/index.html');

const chart={lagna:{longitude:5},planets:[
  {name:'சூரியன்',longitude:124},
  {name:'சந்திரன்',longitude:95},
  {name:'செவ்வாய்',longitude:35},
  {name:'புதன்',longitude:240},
  {name:'குரு',longitude:65},
  {name:'சுக்கிரன்',longitude:45},
  {name:'சனி',longitude:310},
  {name:'ராகு',longitude:180},
  {name:'கேது',longitude:300}
]};
const rows=calculateArudhaPadas(chart);
assert.deepEqual(rows.map(x=>x.code),['AL','A2','A3','A4','A5','A6','A7','A8','A9','A10','A11','UL'],
  'All 12 pada short labels preserve AL, A2–A11 and UL order.');
assert.deepEqual(rows.map(x=>x.signIndex),[2,10,11,0,1,8,8,4,5,11,7,2],
  'All result signs match the independent BPHS sign-count fixture.');
assert.deepEqual(rows.map(x=>x.sourceSign),[0,1,2,3,4,5,6,7,8,9,10,11],
  'The twelve source signs proceed from the natal Lagna.');
assert.ok(rows.every(x=>!Object.hasOwn(x,'degree')&&!Object.hasOwn(x,'longitude')),
  'The sign-only method does not fabricate Arudha degrees or longitudes.');

const sameSign= specialArudhaSign(0,{lagna:{longitude:0},planets:[{name:'செவ்வாய்',longitude:5}]});
assert.equal(sameSign.sign,9,'If the Pada falls in the source sign, the 10th sign exception is applied.');
const seventhSign=specialArudhaSign(0,{lagna:{longitude:0},planets:[{name:'செவ்வாய்',longitude:95}]});
assert.equal(seventhSign.sign,3,'If the Pada falls in the 7th sign, the 4th sign exception is applied.');

assert.ok(advanced.includes("import {phase1LordForSign as sharedPhase1LordForSign,specialArudhaSign as sharedSpecialArudhaSign,calculateArudhaPadas} from './arudha-padas.browser.mjs';"),
  'Advanced Analysis imports the same shared calculator as Basic Horoscope.');
assert.ok(advanced.includes('const arudhaItems=calculateArudhaPadas(chart).map('),
  'Advanced Arudha rows use the common calculator.');
assert.ok(horoscope.includes("await import('./offline/arudha-padas.browser.mjs')")&&
  horoscope.includes('window.__smvCalculateArudhaPadas=arudhaModule.calculateArudhaPadas'),
  'Basic Horoscope loads the shared calculator before D1 rendering.');
assert.ok(horoscopeIndex.includes('horoscope.js?v=20261202-arudha-d1-markers-v1'),
  'The Horoscope page requests the updated D1 marker renderer instead of a stale script URL.');
const d1Start=horoscope.indexOf("const chart=result.querySelector('#rasiChart')");
const d9Start=horoscope.indexOf("const navChart=result.querySelector('#navamsaChart')",d1Start);
assert.ok(d1Start>=0&&d9Start>d1Start,'D1 and D9 chart renderers are separate.');
const d1Renderer=horoscope.slice(d1Start,d9Start);
assert.ok(d1Renderer.includes('arudhaBySign')&&d1Renderer.includes('arudha-marker-line')&&
  d1Renderer.includes("arudhaCodes.join(' · ')")&&d1Renderer.includes('${arudhaLine}${planetLines}'),
  'Short codes are placed in the D1 sign cell of each calculated Arudha result sign.');
assert.ok(!horoscope.slice(d9Start,d9Start+9000).includes('arudha-marker-line'),
  'Arudha markers are excluded from Navamsa.');
assert.ok(d1Renderer.includes('rasiDisplayLineCount')&&d1Renderer.includes('data-chart-planet-count="${rasiDisplayLineCount}"'),
  'The D1 cell density budget includes the visible Arudha marker row.');
assert.ok(chartStyle.includes("source.out[sign].querySelectorAll('.planet-line')"),
  'North/East chart renderers carry the original sign cell rows without recalculating or moving their sign.');
assert.equal(sw.split("'./offline/arudha-padas.browser.mjs'").length-1,2,
  'The shared helper is present in both mandatory Horoscope offline asset lists.');
assert.ok(southCss.includes('#tamilHoroscopeResult #rasiChart .arudha-marker-line')&&
  southCss.includes('#englishHoroscopeResult #rasiChart .arudha-marker-line'),
  'South Indian D1 marker rows are styled in both languages.');
assert.ok(southCss.includes('font-size:clamp(10px,2.3vw,12px)!important;'),
  'South Indian D1 marker text remains readable on narrow mobile screens.');
assert.ok(alternateCss.includes('#tamilHoroscopeResult #rasiChart .smv-v342-cell .smv-v342-planets .arudha-marker-line')&&
  alternateCss.includes('#englishHoroscopeResult #rasiChart .smv-v342-cell .smv-v342-planets .arudha-marker-line'),
  'North/East D1 marker rows are styled in both languages.');
assert.ok(alternateCss.includes('font-size:clamp(10px,2.3vw,12px)!important;'),
  'North/East D1 marker text remains readable on narrow mobile screens.');
assert.ok(!d1Renderer.includes('degree:')&&!d1Renderer.includes('longitude:'),
  'No Arudha degree is added to the Basic chart labels.');

console.log(JSON.stringify({pass:true,checks:18,markers:rows.map(x=>x.code),
  resultSignIndexes:rows.map(x=>x.signIndex),scope:'Basic Horoscope D1 Rasi chart only',
  languages:['ta','en'],layouts:['south','north','east'],degreeDisplay:false}));
