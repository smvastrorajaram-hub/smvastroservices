import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildBilingualNarrative } from '../public/horoscope/prediction-v2/narrative.mjs';
import { buildPredictionV2, buildPredictionV2FromV1Evidence, comparePredictionV1V2, DOMAIN_DEFINITIONS } from '../public/horoscope/prediction-v2/index.mjs';

const require=createRequire(import.meta.url);
const V1=require('../prediction-synthesis.js');

const DOMAIN_MAP=[
 ['career',10],['jobchange',10],['skills',3],['turning',1],['business',7],['finance',2],
 ['marriage',7],['children',5],['education',4],['property',4],['debt',6],['health',1],
 ['family',2],['parents',4],['siblings',3],['travel',9],['status',10],['fortune',9],['spiritual',9]
];
// This fixture follows the actual V1 v262 evidence contract; it is synthetic, not a customer chart.
function makeV1Evidence(){
 const planetRows=[
  {planet:'Sun',house:10,signIndex:0,longitude:10,degreeInSign:10,signHouse:10,basis:'calculated-bhava'},
  {planet:'Moon',house:4,signIndex:3,longitude:103,degreeInSign:13,signHouse:4,basis:'calculated-bhava'},
  {planet:'Mars',house:6,signIndex:5,longitude:167,degreeInSign:17,signHouse:6,basis:'calculated-bhava'},
  {planet:'Mercury',house:3,signIndex:2,longitude:72,degreeInSign:12,signHouse:3,basis:'calculated-bhava'},
  {planet:'Jupiter',house:9,signIndex:8,longitude:258,degreeInSign:18,signHouse:9,basis:'calculated-bhava'},
  {planet:'Venus',house:7,signIndex:6,longitude:195,degreeInSign:15,signHouse:7,basis:'calculated-bhava'},
  {planet:'Saturn',house:8,signIndex:7,longitude:228,degreeInSign:18,signHouse:8,basis:'calculated-bhava'},
  {planet:'Rahu',house:12,signIndex:11,longitude:340,degreeInSign:10,signHouse:12,basis:'calculated-bhava'},
  {planet:'Ketu',house:6,signIndex:5,longitude:160,degreeInSign:10,signHouse:6,basis:'calculated-bhava'}
 ];
 const lords=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
 const placement=new Map(planetRows.map(p=>[p.planet,p.house]));
 const houses=Array.from({length:12},(_,i)=>{
  const house=i+1;
  return {house,lord:lords[i],lordHouse:placement.get(lords[i]),occupants:planetRows.filter(p=>p.house===house).map(p=>p.planet),
   supportAspects:house===10?['Jupiter']:house===9?['Venus']:[],
   pressureAspects:house===10?['Saturn']:house===8?['Mars']:[]};
 });
 const domains=DOMAIN_MAP.map(([id,house],i)=>{
  const row=houses[house-1],state=['support','pressure','mixed'][i%3];
  return {id,house,lord:row.lord,lordHouse:row.lordHouse,occupants:row.occupants,state,
   events:{ta:['துறை சார்ந்த வாய்ப்பு மற்றும் பொறுப்பு'],en:['A domain-specific opportunity and responsibility']},
   timing:{best:{start:'2026-08-01',end:'2027-01-01'}}};
 });
 return {
  birthDate:'1990-04-15',referenceDate:'2026-12-08',
  context:{age:36,language:'ta',birthPlace:'Perambalur',residence:'Tamil Nadu'},
  positions:planetRows,houses,domains,
  dashas:[{md:'Saturn',ad:'Jupiter',start:'2026-01-01',end:'2027-01-01',priorities:[]}],
  transits:[
   {planet:'Jupiter',house:10,start:'2026-06-01',end:'2027-06-01',sign:'Cancer',polarity:'support'},
   {planet:'Saturn',house:8,start:'2026-01-01',end:'2027-01-01',sign:'Pisces',polarity:'pressure'}
  ],
  vargas:{D10:{planets:[{name:'Sun',house:10},{name:'Saturn',house:8}],houses:[{number:10,lord:'Sun',occupants:['Sun']},{number:8,lord:'Saturn',occupants:['Saturn']}]}}
 };
}
const input={referenceDate:'2026-12-08',chart:{planets:[{name:'Sun',house:10},{name:'Jupiter',house:9,polarity:'support'},{name:'Saturn',house:8,polarity:'pressure'}],houses:[{number:9,lord:'Jupiter',occupants:['Jupiter'],polarity:'support'},{number:10,lord:'Saturn',occupants:['Sun'],polarity:'pressure'}],aspects:[{from:'Jupiter',targetHouse:10,polarity:'support'},{from:'Saturn',targetHouse:10,polarity:'pressure'}]},vargas:{D10:{planets:[{name:'Sun',house:10}],houses:[{number:10,lord:'Sun',occupants:['Sun'],polarity:'support'}]}},dashas:[{level:'MD',lord:'Saturn',start:'2024-01-01',end:'2043-01-01'},{level:'AD',lord:'Mercury',start:'2026-01-01',end:'2027-01-01'},{level:'PD',lord:'Sun',start:'2026-12-01',end:'2027-01-01'}],transits:[{planet:'Jupiter',house:10,start:'2026-06-01',end:'2027-06-01',polarity:'support'}]};

test('41 domains and independent shadow-only output',()=>{const r=buildPredictionV2(input);assert.equal(DOMAIN_DEFINITIONS.length,41);assert.equal(r.domains.length,41);assert.equal(r.mode,'shadow-only');assert.equal(r.productionActivated,false);});
test('support and pressure evidence remain separate',()=>{const d=buildPredictionV2(input).domains.find(x=>x.domain==='career');assert.ok(d.supportScore>0);assert.ok(d.pressureScore>0);assert.equal(d.direction,'mixed-signals');});
test('missing divisional chart is not fabricated',()=>{const r=buildPredictionV2({chart:{planets:[{name:'Sun'}]}});assert.deepEqual(r.inputCoverage.vargas,[]);assert.ok(r.warnings.some(x=>x.includes('No divisional chart')));});
test('MD AD PD timing only uses provided windows',()=>{const r=buildPredictionV2(input);const d=r.timing.dasha.find(x=>x.domain==='career');assert.ok(d.windows.some(x=>x.level==='MD'));assert.ok(d.windows.some(x=>x.level==='AD'));assert.ok(d.windows.some(x=>x.level==='PD'));});
test('customer narrative omits domain-only assessments until specific event predictions exist',()=>{const r=buildPredictionV2(input);assert.deepEqual(r.narrative,[]);});
test('customer narrative publishes only approved bilingual event forecasts and strips internal fields',()=>{
 const rendered=buildBilingualNarrative([{domain:'career',supportScore:8,pressureScore:2,confidence:'Strong',evidence:[{id:'EV-1',reference:'Saturn'}],eventPredictions:[
  {readyForReport:true,eventId:'career-promotion',ruleId:'R-10',evidenceIds:['EV-1'],confidence:'Strong',title:{ta:'பதவி உயர்வு',en:'Promotion'},prediction:{ta:'பணியில் புதிய பொறுப்புகள் கிடைத்து, பதவி உயர்வுக்கான வாய்ப்பு உருவாகலாம்.',en:'New responsibilities may emerge at work, creating an opportunity for promotion.'},timeWindows:[{start:'2027-02-01',end:'2027-06-30',source:'internal-dasha-rule',label:{ta:'முன்னேற்ற வாய்ப்புக் காலம்',en:'Career advancement period'}}],practicalGuidance:{ta:'உங்கள் பணித் திறன்களையும் முடித்த பணிகளையும் தெளிவாகப் பதிவு செய்யுங்கள்.',en:'Keep a clear record of your skills and completed work.'},internalReason:'Evidence and planetary justification stay private.'},
  {readyForReport:false,title:{ta:'வேலை மாற்றம்',en:'Job change'},prediction:{ta:'வெளியிடக்கூடாது',en:'Must not publish'}},
  {readyForReport:true,title:{ta:'பதவி',en:'Promotion'},prediction:{ta:'Saturn in the 10th house causes this event.',en:'Saturn in the 10th house causes this event.'}}
 ]}]);
 assert.equal(rendered.length,1,'events with astrological evidence explanations must be excluded');
 assert.deepEqual(Object.keys(rendered[0]).sort(),['domain','domainTitle','practicalGuidance','prediction','timeWindows','title'].sort());
 assert.equal(rendered[0].timeWindows[0].start,'2027-02-01');
 const output=JSON.stringify(rendered);
 assert.doesNotMatch(output,/EV-1|R-10|Saturn|confidence|evidence|internalReason|supportScore|pressureScore|source|V1/i);
 assert.doesNotMatch(output,/ஆதாரம்|சான்று|தகவல் போதவில்லை|ஆதரவு சுட்டிகள்|சவால் சுட்டிகள்/);
});
test('V1 adapter maps legacy aliases without guessing from translated titles',()=>{const r=buildPredictionV2FromV1Evidence({positions:[{planet:'Sun',house:10}],houses:[{house:10,lord:'Saturn',occupants:['Sun']}],domains:[{id:'turning',house:10,lord:'Saturn'}]});assert.equal(r.productionActivated,false);assert.ok(r.legacyDomains.some(x=>x.id==='turningpoints'));const c=comparePredictionV1V2({ta:{life:[{title:'தொழில்'}]}},r);assert.equal(c.comparableDomains,1);});
test('actual V1 v262 synthesis output and V1 evidence are compared domain-by-domain',()=>{
 const evidence=makeV1Evidence();
 const v1=V1.synthesize('horoscope',evidence);
 const v2=buildPredictionV2FromV1Evidence(evidence);
 const comparison=comparePredictionV1V2(v1,v2,evidence);
 assert.equal(v1.ok,true);
 assert.equal(v1.engine,'smv-deterministic-synthesis-v262');
 assert.ok(Array.isArray(v1.ta.life)&&Array.isArray(v1.en.life));
 assert.equal(v2.domains.length,41);
 assert.equal(v2.inputCoverage.legacyDomainAssessments,19);
 assert.equal(v2.inputCoverage.domainTimingWindows,19);
 assert.equal(comparison.comparableDomains,19);
 assert.equal(comparison.domainsWithStateComparison,19);
 assert.ok(comparison.comparisons.filter(x=>x.comparable).every(x=>x.v1State&&x.v2Direction));
 assert.ok(v2.timing.domain.some(x=>x.windows.some(w=>w.source==='v1-domain-dasha-window')));
 assert.deepEqual(v2.narrative,[],'legacy domain timing and broad evidence states must never be rendered as customer predictions');
 assert.equal(v2.productionActivated,false);
});
test('100 synthetic inputs retain stable safe output',()=>{for(let i=0;i<100;i++){const polarity=i%2?'support':'pressure';const r=buildPredictionV2({chart:{planets:[{name:'Jupiter',house:9,polarity}],houses:[{number:9,lord:'Jupiter',polarity}]}});assert.equal(r.domains.length,41);assert.equal(r.productionActivated,false);}});
