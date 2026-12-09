import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DOMAIN_DEFINITIONS, EVENT_RULES } from '../public/horoscope/prediction-v2/index.mjs';
import { buildWebsiteTransitWindows } from '../public/horoscope/prediction-v2/website-adapter.mjs';
import { buildPredictionV2ReportHtml } from '../public/horoscope/prediction-v2/report.mjs';

test('V1 date-matched transit data can be adapted into continuous date-only V2 windows',()=>{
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

test('V2 report renders all 41 domains and marks topics withheld by its evidence gate',()=>{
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
    domainNarrative:[{domain:'career',prediction:{ta:'<script>alert(1)</script>',en:'<script>alert(2)</script>'}}],
    narrative:[],domainNarrativeAudit:[],
    interpretationAudit:{eventRuleReview:[]}
  };
  const html=buildPredictionV2ReportHtml(result,'en');
  assert.doesNotMatch(html,/<script>|<img /i);
  assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/internalAssessment|score formula|ruleVersion/);
});

test('customer-facing V1 Section X remains on its existing V1 renderer',async()=>{
  const source=await readFile(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
  assert.match(source,/SMVD1IntegratedV303/);
  assert.match(source,/const natalOnly=v302\.build/);
  assert.doesNotMatch(source,/import\(\s*['"]\.\/prediction-v2\/index\.mjs['"]\s*\)/);
  assert.doesNotMatch(source,/buildPredictionV2FromWebsiteFullResult/);
  assert.doesNotMatch(source,/smvPredictionV2/);
});

test('V1 report styling and 15-year transit calculation remain separate from V2',async()=>{
  const [css,transit]=await Promise.all([
    readFile(new URL('../public/horoscope/horoscope.css',import.meta.url),'utf8'),
    readFile(new URL('../public/horoscope/d1-15-year-reading.mjs',import.meta.url),'utf8')
  ]);
  assert.doesNotMatch(css,/\.smv-prediction-v2-report/);
  assert.doesNotMatch(transit,/initialPositions:Object\.fromEntries/);
});

test('service worker does not precache V2 modules while V2 is not connected to the website',async()=>{
  const source=await readFile(new URL('../public/horoscope/sw.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/prediction-v2\/(?:index|website-adapter|event-timing|report)\.mjs/);
});
