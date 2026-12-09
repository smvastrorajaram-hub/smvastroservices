import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const require=createRequire(import.meta.url);
const here=dirname(fileURLToPath(import.meta.url));
globalThis.SMVDeep={existingV8Marker:'keep-v8'};
globalThis.SMVDeepMarriageV300={};
for(const file of [
 'smv-deep-transit-data.js','smv-deep-core.js','smv-deep-common.js',
 'smv-deep-career-bank.js','smv-deep-career.js','smv-deep-career-timing.js',
 'smv-deep-domains.js','smv-deep-engine.js','smv-deep-render.js',
 'smv-deep-marriage-bank.js','smv-deep-marriage.js','smv-deep-marriage-text.js'
])require(join(here,'../public/horoscope/deep',file));
const NS=globalThis.SMVDeepMarriageV300;
test('V300 remains isolated from the existing Horoscope engine',()=>{
 assert.equal(globalThis.SMVDeep.existingV8Marker,'keep-v8');
 assert.notEqual(NS,globalThis.SMVDeep);
 assert.equal(typeof NS.generateMarriage,'function');
 assert.equal(typeof NS.renderMarriageHtml,'function');
});
test('real Swiss/offline fixture is accepted and produces the ten-part marriage report',()=>{
 const chart=JSON.parse(readFileSync(join(here,'fixtures/smv-deep-1992-07-31-perambalur.json'),'utf8'));
 const report=NS.generateMarriage(chart,chart,{refMs:Date.UTC(2026,11,10)});
 assert.equal(report.domain,'marriage');
 assert.equal(report.sections.length,10);
 assert.equal(report.pair.por.rows.length,11);
 assert.equal(report.porutham,report.pair.por.score);
 assert.ok(report.sections.some(section=>section.id==='timing'));
 assert.ok(report.sections.some(section=>section.id==='guidance'));
 const html=NS.renderMarriageHtml(report);
 assert.match(html,/SMV ஆழ்ந்த திருமணப் பொருத்த ஆய்வு/);
 assert.match(html,/பத்துப் பொருத்தம்/);
 assert.match(html,/<details/);
 assert.equal(NS.marriageToText(report),NS.marriageToText(NS.generateMarriage(chart,chart,{refMs:Date.UTC(2026,11,10)})));
});
test('Dina rule accepts both newly added counts 17 and 27',()=>{
 const fake=nakIdx=>({P:{Mo:{nakIdx,sign:0}}});
 for(const d of [17,27]){
  const result=NS.marriage.porutham(fake(0),fake(d-1));
  assert.equal(result.d,d);
  assert.equal(result.rows[0].ok,true);
 }
 assert.equal(NS.marriage.porutham(fake(0),fake(0)).rows[0].ok,false);
});
test('Swiss ingress table contains the requested 2026 reference date',()=>{
 assert.notEqual(NS.core.transitSign('Ju',20261210),null);
});
test('marriage loader and report append are guarded and do not bypass feature access',()=>{
 const matching=readFileSync(join(here,'../public/horoscope/marriage-matching.js'),'utf8');
 const config=readFileSync(join(here,'../public/horoscope/config.js'),'utf8');
 assert.match(matching,/await mmV300DeepAppend\(out,b,g\)/);
 assert.match(matching,/window\.SMVDeepMarriageV300/);
 assert.match(matching,/if\(!quiet\)window\.dispatchEvent/);
 assert.match(config,/const FEATURES=new Set\(\['advanced_analysis','marriage_matching'\]\)/);
 assert.match(matching,/mmFullAccess=state\.fullAllowed===true/);
 assert.ok(matching.includes("btn.dataset.publicPoruthamOnly=mmFullAccess?'0':'1'"));
});
