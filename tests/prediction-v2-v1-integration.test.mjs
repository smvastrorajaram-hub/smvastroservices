import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DOMAIN_DEFINITIONS, EVENT_RULES, EVENT_CATALOG_VERSION } from '../public/horoscope/prediction-v2/index.mjs';
import { buildWebsiteTransitWindows } from '../public/horoscope/prediction-v2/website-adapter.mjs';
import { buildPredictionV2ReportHtml } from '../public/horoscope/prediction-v2/report.mjs';

test('restored PR #765/#766 engine is the 19-domain and 38-event catalogue',()=>{
  assert.equal(DOMAIN_DEFINITIONS.length,19);
  assert.equal(EVENT_RULES.length,38);
  assert.equal(EVENT_CATALOG_VERSION,'smv-life-events-v2.1.0');
  assert.equal(new Set(EVENT_RULES.map(rule=>rule.id)).size,38);
});

test('actual V1 initial Swiss signs and ingress dates become continuous V2 windows',()=>{
  const mapped=buildWebsiteTransitWindows({transitTimeline:{
    referenceDate:'2026-12-08',end:'2027-12-08',
    initialPositions:{Jupiter:{sign:9},Saturn:{sign:6},Rahu:{sign:0},Ketu:{sign:6}},
    events:[{date:'2027-01-01',planet:'Jupiter',from:9,to:10}]
  }},'2026-12-08',0);
  assert.equal(mapped.coverage.hasTransitTimeline,true);
  const jupiter=mapped.windows.filter(x=>x.planet==='Jupiter');
  assert.deepEqual(jupiter.map(x=>[x.start,x.end,x.house]),[['2026-12-08','2026-12-31',10],['2027-01-01','2027-12-07',11]]);
  assert.ok(jupiter.every(x=>/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x.start)&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x.end)));
});

test('date-mismatched timelines and broken planetary ingress sequences are withheld',()=>{
  const broken=buildWebsiteTransitWindows({transitTimeline:{
    referenceDate:'2026-12-08',end:'2027-12-08',
    initialPositions:{Jupiter:{sign:9},Saturn:{sign:6},Rahu:{sign:0},Ketu:{sign:6}},
    events:[{date:'2027-01-01',planet:'Jupiter',from:8,to:10}]
  }},'2026-12-08',0);
  assert.equal(broken.windows.some(x=>x.planet==='Jupiter'),false);
  const stale=buildWebsiteTransitWindows({transitTimeline:{referenceDate:'2026-12-07',end:'2027-12-07',initialPositions:{},events:[]}},'2026-12-08',0);
  assert.equal(stale.coverage.hasTransitTimeline,false);
  assert.ok(stale.warnings.length>0);
});

test('renderer displays authored copy only and never exposes private Jyotisha audit',()=>{
  const result={
    ok:true,domains:DOMAIN_DEFINITIONS.map(domain=>({domain:domain.id,eventPredictions:[]})),
    domainNarrative:[{domain:'career',prediction:{ta:'பணியில் புதிய பொறுப்புகள் உருவாகலாம்.',en:'New responsibilities may arise at work.'},practicalGuidance:{ta:'செயல்களைத் திட்டமிடுங்கள்.',en:'Plan the work carefully.'}}],
    narrative:[{domain:'career',title:{ta:'தொழில் முன்னேற்றம்',en:'Career advancement'},prediction:{ta:'புதிய பொறுப்பு கிடைக்கும் வாய்ப்பு உள்ளது.',en:'A new responsibility may become available.'},timeWindows:[{start:'2027-01-01',end:'2027-06-30'}]}],
    interpretationAudit:{ruleRegistry:[{id:'PRIVATE-RULE'}]},evidence:[{planet:'Saturn',score:99}],
    domainNarrativeAudit:[{domain:'finance',status:'required-varga-missing'}]
  };
  const html=buildPredictionV2ReportHtml(result,'ta');
  assert.match(html,/data-smv-prediction-v2-ready="1"/);
  assert.match(html,/பணியில் புதிய பொறுப்புகள்/);
  assert.match(html,/தொழில் முன்னேற்றம்/);
  assert.match(html,/2027-01-01/);
  assert.doesNotMatch(html,/PRIVATE-RULE|Saturn|score|evidence|Varga|D1|required-varga-missing/i);
});

test('renderer escapes authored text before placing it in the Horoscope page',()=>{
  const result={ok:true,domains:[],domainNarrative:[{domain:'career',prediction:{ta:'<script>alert(1)</script>',en:'<img src=x>'}}],narrative:[],interpretationAudit:{}};
  const html=buildPredictionV2ReportHtml(result,'en');
  assert.doesNotMatch(html,/<script>|<img /i);
  assert.match(html,/&lt;img/);
});

test('V1 Section X shows only the complete V1 result at the review checkpoint',async()=>{
  const source=await readFile(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
  assert.ok(source.includes('const legacyNext=v302.build(fullChart,lang,context,report)'));
  assert.ok(source.includes('lifeSlot.innerHTML=v302.html(legacyNext)'));
  assert.ok(source.includes('delete lifeSlot.dataset.smvPredictionV2'));
  assert.ok(source.includes('delete root.dataset.smvPredictionV2'));
  assert.ok(source.includes('delete root.__smvPredictionV2Result'));
  assert.equal(source.includes("import('./prediction-v2/index.mjs')"),false);
  assert.equal(source.includes("import('./prediction-v2/report.mjs')"),false);
  assert.equal(source.includes('buildPredictionV2FromWebsiteFullResult(full'),false);
  assert.equal(source.includes('v1Baseline.append(v1Summary,v1Content)'),false);
  assert.equal(source.includes('lifeSlot.insertAdjacentHTML'),false);
  assert.equal(source.includes('buildPredictionV2FromBirthData'),false);
});
test('V1 15-year Swiss timeline passes its actual initial sign snapshot to V2',async()=>{
  const source=await readFile(new URL('../public/horoscope/d1-15-year-reading.mjs',import.meta.url),'utf8');
  assert.ok(source.includes('initialPos=lastPos'));
  assert.ok(source.includes('initialPositions:Object.fromEntries(KEY.map'));
});

test('service worker precaches the original V2 modules and safe report renderer',async()=>{
  const source=await readFile(new URL('../public/horoscope/sw.js',import.meta.url),'utf8');
  for(const name of ['index','input','adapter','website-adapter','calculation','varga','dasha','transit','ashtakavarga','jaimini','jyotisha-interpretation','evidence','domains','event-catalog','events','timing','scoring','domain-narrative-copy','domain-narrative','event-narrative-copy','narrative','compare','report'])
    assert.ok(source.includes('./prediction-v2/'+name+'.mjs'),name+' precache');
  assert.match(source,/v359-pr765-766-v1-preview-20261209/);
});
