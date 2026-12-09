import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DOMAIN_DEFINITIONS, EVENT_RULES } from '../public/horoscope/prediction-v2/index.mjs';
import { buildWebsiteTransitWindows } from '../public/horoscope/prediction-v2/website-adapter.mjs';
import { buildPredictionV2ReportHtml } from '../public/horoscope/prediction-v2/report.mjs';

test('V1 date-matched transit timeline becomes continuous date-only V2 windows',()=>{
  const mapped=buildWebsiteTransitWindows({
    transitTimeline:{
      referenceDate:'2026-12-08',end:'2027-12-08',
      initialPositions:{Jupiter:{sign:9},Saturn:{sign:6},Rahu:{sign:0},Ketu:{sign:6}},
      events:[{date:'2027-01-01',planet:'Jupiter',from:9,to:10}]
    }
  },'2026-12-08',0);
  assert.equal(mapped.coverage.available,true);
  const jupiter=mapped.windows.filter(x=>x.planet==='Jupiter');
  assert.deepEqual(jupiter.map(x=>[x.start,x.end,x.house]),[
    ['2026-12-08','2026-12-31',10],
    ['2027-01-01','2027-12-07',11]
  ]);
});

test('V2 withholds inconsistent transit sign sequences and mismatched report dates',()=>{
  const invalid=buildWebsiteTransitWindows({
    transitTimeline:{
      referenceDate:'2026-12-08',end:'2027-12-08',
      initialPositions:{Jupiter:{sign:9},Saturn:{sign:6},Rahu:{sign:0},Ketu:{sign:6}},
      events:[{date:'2027-01-01',planet:'Jupiter',from:8,to:10}]
    }
  },'2026-12-08',0);
  assert.equal(invalid.coverage.available,true);
  assert.equal(invalid.windows.some(x=>x.planet==='Jupiter'),false);
  const mismatched=buildWebsiteTransitWindows({
    transitTimeline:{referenceDate:'2026-12-07',end:'2027-12-07',initialPositions:{},events:[]}
  },'2026-12-08',0);
  assert.equal(mismatched.coverage.available,false);
  assert.ok(mismatched.warnings.length);
});

test('V2 report renders all 41 domains and clearly marks domains withheld by the evidence gate',()=>{
  const result={
    ok:true,domains:DOMAIN_DEFINITIONS.map(domain=>({domain:domain.id})),
    domainNarrative:[{domain:'career',prediction:{ta:'தொழில் முன்னேற்றம்.',en:'Professional progress.'},practicalGuidance:{ta:'திட்டமிடுங்கள்.',en:'Plan carefully.'}}],
    narrative:[{domain:'career',title:{ta:'பதவி முன்னேற்றம்',en:'Role advancement'},prediction:{ta:'புதிய பொறுப்புகள் கிடைக்கலாம்.',en:'New responsibilities may arise.'},timeWindows:[{start:'2027-01-01',end:'2027-06-30'}]}],
    domainNarrativeAudit:DOMAIN_DEFINITIONS.map(domain=>({domain:domain.id,status:domain.id==='career'?'generated-draft':'silently-omitted'})),
    interpretationAudit:{eventRuleReview:EVENT_RULES.map(rule=>({eventRuleId:rule.id}))}
  };
  const html=buildPredictionV2ReportHtml(result,'ta');
  assert.match(html,/data-smv-prediction-v2-ready="1"/);
  assert.match(html,/41 வாழ்க்கைப் பிரிவுகள்/);
  assert.match(html,/தொழில் முன்னேற்றம்/);
  assert.match(html,/புதிய பொறுப்புகள் கிடைக்கலாம்/);
  assert.match(html,/D1 மற்றும் தேவையான Varga/);
  assert.equal((html.match(/class="smv-pv2-domain"/g)||[]).length,41);
});

test('report renderer escapes narratives and never renders internal assessment data',()=>{
  const result={
    ok:true,domains:DOMAIN_DEFINITIONS.map(domain=>({domain:domain.id})),
    domainNarrative:[{domain:'career',prediction:{ta:'<script>alert(1)</script>',en:'<img src=x onerror=alert(1)>'}}],
    narrative:[],domainNarrativeAudit:[],
    interpretationAudit:{eventRuleReview:[]}
  };
  const html=buildPredictionV2ReportHtml(result,'en');
  assert.doesNotMatch(html,/<script>|<img /i);
  assert.match(html,/&lt;script&gt;/);
  assert.match(html,/&lt;img /);
  assert.doesNotMatch(html,/internalAssessment|score formula|ruleVersion/);
});

test('V1 Section X invokes V2, has a labelled fallback, and supports V2 Save/Print readiness',async()=>{
  const source=await readFile(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
  assert.ok(source.includes("import('./prediction-v2/index.mjs')"));
  assert.ok(source.includes('buildPredictionV2FromWebsiteFullResult(full'));
  assert.ok(source.includes('v2View.buildPredictionV2ReportHtml(v2,lang)'));
  assert.ok(source.includes('legacy V1 reading as a fallback'));
  assert.ok(source.includes('smv-prediction-v2-report[data-smv-prediction-v2-ready'));

});

test('V1 transit timeline exposes the initial signs from its actual Swiss sample',async()=>{
  const source=await readFile(new URL('../public/horoscope/d1-15-year-reading.mjs',import.meta.url),'utf8');
  assert.ok(source.includes('initialPos=lastPos'));
  assert.ok(source.includes('initialPositions:Object.fromEntries(KEY.map(planet=>[planet,{sign:initialPos[planet].sign'));

});

test('service worker precaches V2 report modules for offline operation',async()=>{
  const source=await readFile(new URL('../public/horoscope/sw.js',import.meta.url),'utf8');
  for(const file of ['prediction-v2/index.mjs','prediction-v2/website-adapter.mjs','prediction-v2/event-timing.mjs','prediction-v2/report.mjs']) assert.ok(source.includes(file));
  assert.match(source,/v358-prediction-v2-v1-handoff-20261209/);
});
