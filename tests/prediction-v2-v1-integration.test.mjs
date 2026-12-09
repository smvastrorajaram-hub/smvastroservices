import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DOMAIN_DEFINITIONS, EVENT_RULES, EVENT_CATALOG_VERSION } from '../public/horoscope/prediction-v2/index.mjs';
import { buildWebsiteTransitWindows } from '../public/horoscope/prediction-v2/website-adapter.mjs';
import { buildEventSpecificTiming } from '../public/horoscope/prediction-v2/event-timing.mjs';
import { buildPredictionV2ReportHtml } from '../public/horoscope/prediction-v2/report.mjs';

test('PR #771 41-domain / 62-event catalogue is the integrated V2 baseline',()=>{
  assert.equal(DOMAIN_DEFINITIONS.length,41);
  assert.equal(EVENT_RULES.length,62);
  assert.equal(EVENT_CATALOG_VERSION,'smv-life-events-v2.2.0');
  assert.equal(new Set(EVENT_RULES.map(rule=>rule.id)).size,62);
});

test('actual V1 initial Swiss signs and ingress dates become continuous V2 transit windows',()=>{
  const mapped=buildWebsiteTransitWindows({transitTimeline:{
    referenceDate:'2026-12-08',end:'2027-12-08',
    initialPositions:{Jupiter:{sign:9},Saturn:{sign:6},Rahu:{sign:0},Ketu:{sign:6}},
    events:[{date:'2027-01-01',planet:'Jupiter',from:9,to:10}]
  }},'2026-12-08',0);
  assert.equal(mapped.coverage.hasTransitTimeline,true);
  const jupiter=mapped.windows.filter(x=>x.planet==='Jupiter');
  assert.deepEqual(jupiter.map(x=>[x.start,x.end,x.house]),[
    ['2026-12-08','2026-12-31',10],['2027-01-01','2027-12-07',11]
  ]);
  assert.ok(jupiter.every(x=>/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x.start)&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x.end)));
});

test('stale timelines and discontinuous ingress sequences are withheld, not extrapolated',()=>{
  const broken=buildWebsiteTransitWindows({transitTimeline:{
    referenceDate:'2026-12-08',end:'2027-12-08',
    initialPositions:{Jupiter:{sign:9},Saturn:{sign:6},Rahu:{sign:0},Ketu:{sign:6}},
    events:[{date:'2027-01-01',planet:'Jupiter',from:8,to:10}]
  }},'2026-12-08',0);
  assert.equal(broken.windows.some(x=>x.planet==='Jupiter'),false);
  const stale=buildWebsiteTransitWindows({transitTimeline:{
    referenceDate:'2026-12-07',end:'2027-12-07',initialPositions:{},events:[]
  }},'2026-12-08',0);
  assert.equal(stale.coverage.hasTransitTimeline,false);
  assert.ok(stale.warnings.length>0);
});

test('event timing emits only the Dasha and topic-transit overlap for that event',()=>{
  const input={
    referenceDate:'2026-12-08',
    chart:{planets:[],houses:[{number:10,lord:'Mercury',occupants:[]}]},
    dashas:[{level:'AD',lord:'Mercury',start:'2027-01-01',end:'2027-06-01'}],
    transits:[
      {planet:'Mercury',house:10,sign:'Cancer',start:'2027-02-01',end:'2027-05-01'},
      {planet:'Venus',house:7,sign:'Leo',start:'2027-01-01',end:'2027-12-31'}
    ]
  };
  const rule={id:'career_advancement',houses:[10],varga:'D10'};
  const result=buildEventSpecificTiming(input,rule,{karakas:['Mercury']});
  assert.deepEqual(result.timeWindows,[{start:'2027-02-01',end:'2027-05-01'}]);
  assert.equal(result.audit.status,'convergent-dasha-transit');
  assert.equal(result.audit.selectedWindowCount,1);
});

test('renderer prefers event-level copy over the repeated parent summary',()=>{
  const result={
    ok:true,
    domains:DOMAIN_DEFINITIONS.map(domain=>({domain:domain.id,eventPredictions:[]})),
    domainNarrative:[
      {domain:'career',prediction:{ta:'பணியில் பொதுவான பொறுப்பு மற்றும் அங்கீகாரம்.',en:'A broad role and recognition theme at work.'}},
      {domain:'finance',prediction:{ta:'வருமானத்தை ஒழுங்குபடுத்தும் தனிப்பட்ட வழி கிடைக்கலாம்.',en:'A distinct income-planning theme may emerge.'}}
    ],
    narrative:[{
      domain:'career',
      title:{ta:'தொழில் முன்னேற்றம்',en:'Career advancement'},
      prediction:{ta:'பதவி உயர்வு மற்றும் முக்கியப் பொறுப்பு பெறும் வாய்ப்பு.',en:'A promotion and greater responsibility may become possible.'},
      timeWindows:[{start:'2027-02-01',end:'2027-04-30'}]
    }],
    interpretationAudit:{eventRuleReview:Array.from({length:62},(_,i)=>({id:'rule-'+i}))}
  };
  const html=buildPredictionV2ReportHtml(result,'ta');
  assert.match(html,/தொழில் முன்னேற்றம்/);
  assert.match(html,/பதவி உயர்வு மற்றும் முக்கியப் பொறுப்பு/);
  assert.doesNotMatch(html,/பணியில் பொதுவான பொறுப்பு/);
  assert.match(html,/வருமானத்தை ஒழுங்குபடுத்தும் தனிப்பட்ட வழி/);
  assert.match(html,/2027-02-01 – 2027-04-30/);
});

test('customer-facing report hides V2 engine metadata and preview disclaimers in both languages',()=>{
  const result={
    ok:true,
    domains:DOMAIN_DEFINITIONS.map(domain=>({domain:domain.id,eventPredictions:[]})),
    domainNarrative:[],
    narrative:[{
      domain:'career',
      title:{ta:'தொழில் முன்னேற்றம்',en:'Career advancement'},
      prediction:{ta:'புதிய பொறுப்பு கிடைக்கும் வாய்ப்பு உள்ளது.',en:'A new responsibility may become possible.'}
    }],
    interpretationAudit:{eventRuleReview:Array.from({length:62},(_,i)=>({id:'rule-'+i}))}
  };
  const tamil=buildPredictionV2ReportHtml(result,'ta');
  const english=buildPredictionV2ReportHtml(result,'en');
  const hidden=/SMV ASTRO · PREVIEW|SMV ASTRO · முன்னோட்டம்|Deep Life Predictions|ஆழமான வாழ்க்கைப் பலன்|Prediction Engine V2|life domains were assessed|வாழ்க்கைப் பிரிவுகள் ஆய்வு செய்யப்பட்டன|event classes passed|V2 rules still require|V2 விதிகள் இன்னும்|Displayed dates are date-level overlaps|காட்டப்படும் தேதிகள்/i;
  assert.doesNotMatch(tamil,hidden);
  assert.doesNotMatch(english,hidden);
  assert.match(tamil,/புதிய பொறுப்பு/);
  assert.match(english,/A new responsibility/);
});

test('unsupported domains and events are silently omitted without generic filler predictions',()=>{
  const result={
    ok:true,
    domains:DOMAIN_DEFINITIONS.map(domain=>({domain:domain.id,eventPredictions:[]})),
    domainNarrative:[],
    narrative:[],
    interpretationAudit:{eventRuleReview:Array.from({length:62},(_,i)=>({id:'rule-'+i}))}
  };
  const html=buildPredictionV2ReportHtml(result,'ta');
  assert.doesNotMatch(html,/D1 மற்றும் தேவையான Varga|போதுமான ஆதாரம்|கணிப்பை வலுக்கட்டாயமாக|No prediction|insufficient evidence/i);
  assert.doesNotMatch(html,/data-domain=/);
});

test('renderer escapes authored content before inserting it into Section X',()=>{
  const result={ok:true,domains:[],domainNarrative:[
    {domain:'career',prediction:{ta:'<script>alert(1)</script>',en:'<img src=x>'}}
  ],narrative:[],interpretationAudit:{}};
  const html=buildPredictionV2ReportHtml(result,'en');
  assert.doesNotMatch(html,/<script>|<img /i);
  assert.match(html,/&lt;img/);
});

test('Section X reuses V1 calculations, displays V2 and keeps complete V1 comparison/fallback',async()=>{
  const source=await readFile(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
  assert.ok(source.includes("import('./prediction-v2/index.mjs')"));
  assert.ok(source.includes("import('./prediction-v2/report.mjs')"));
  assert.ok(source.includes('buildPredictionV2FromWebsiteFullResult(full'));
  assert.ok(source.includes('referenceDate:dailyDate,language:lang,lifeTimeline:base,context'));
  assert.ok(source.includes('const makeReportChooser=(items)=>'));
  assert.ok(source.includes("Complete Life Predictions"));
  assert.ok(source.includes("Event-specific Predictions"));
  assert.ok(source.includes("reader.setAttribute('aria-modal','true')"));
  assert.ok(source.includes("lifeSlot.replaceChildren(chooser)"));
  assert.equal(source.includes('Previous V1 Reading'),false);
  assert.equal(source.includes('முந்தைய V1 பலன்'),false);
  assert.equal(source.includes('smv-v1-preview-baseline'),false);
  assert.ok(source.includes("lifeSlot.dataset.smvPredictionV2='v1-fallback'"));
  assert.equal(source.includes('buildPredictionV2FromBirthData'),false);
});

test('V1 15-year Swiss timeline forwards its actual initial planetary sign snapshot',async()=>{
  const source=await readFile(new URL('../public/horoscope/d1-15-year-reading.mjs',import.meta.url),'utf8');
  assert.ok(source.includes('initialPos=lastPos'));
  assert.ok(source.includes('initialPositions:Object.fromEntries(KEY.map'));
});

test('service worker and HTML entry point refresh the two-report reader assets',async()=>{
  const source=await readFile(new URL('../public/horoscope/sw.js',import.meta.url),'utf8');
  const page=await readFile(new URL('../public/horoscope/index.html',import.meta.url),'utf8');
  assert.ok(source.includes('./prediction-v2/event-timing.mjs'));
  assert.match(source,/v364-pr774-force-cream-report-bg-20261209/);
  assert.match(page,/horoscope\.js\?v=20261209-force-cream-report-bg-v1/);
  assert.match(page,/horoscope\.css\?v=20261209-force-cream-report-bg-v1/);
});

test('report chooser boxes and reading-window title use high-contrast colors',async()=>{
  const source=await readFile(new URL('../public/horoscope/horoscope.css',import.meta.url),'utf8');
  assert.match(source,/\.smv-report-choice\{[^}]*background:#fff9ed!important;[^}]*color:#211a16!important;/s);
  assert.ok(source.includes('#tamilHoroscopeResult .smv-reading-window .smv-reading-window__toolbar'));
  assert.ok(source.includes('background:#fff9ed!important;'));
  assert.ok(source.includes('color:#8f1749!important;'));
  assert.ok(source.includes('#englishHoroscopeResult .smv-prediction-report-chooser .smv-report-choice'));
});

test('Section X V2 report has a high-contrast light surface in nested Horoscope themes',async()=>{
  const source=await readFile(new URL('../public/horoscope/horoscope.css',import.meta.url),'utf8');
  assert.match(source,/\.smv-reading-window\[hidden\]\{display:none!important\}/);
  assert.match(source,/\.smv-reading-window:not\(\[hidden\]\)\{[^}]*position:fixed/s);
  assert.match(source,/\.smv-reading-window__document \.smv-pv2-domain/);
  assert.match(source,/\.smv-reading-window-panel\[hidden\]\{display:block!important\}/);
});
