import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPredictionV2, DOMAIN_DEFINITIONS, EVENT_RULES } from '../public/horoscope/prediction-v2/index.mjs';
import { buildBilingualNarrative } from '../public/horoscope/prediction-v2/narrative.mjs';
import { MIXED_EVENT_NARRATIVES } from '../public/horoscope/prediction-v2/event-narrative-copy.mjs';

const PLANETS = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
const VARGAS = [...new Set(EVENT_RULES.map(rule => rule.varga))];

function makeChart(polarityForHouse = () => 'support') {
  return {
    planets: PLANETS.map((name, index) => ({name,house:index+1})),
    houses: Array.from({length:12}, (_, index) => ({
      number:index+1,
      lord:PLANETS[index % PLANETS.length],
      occupants:[PLANETS[(index+3) % PLANETS.length]],
      state:polarityForHouse(index+1)
    })),
    aspects:[]
  };
}

function makeInput({d1Polarity=()=>'support',vargaPolarity=()=>'support',missingVargas=[]}={}) {
  const vargas = Object.fromEntries(VARGAS
    .filter(name => !missingVargas.includes(name))
    .map(name => [name, makeChart(vargaPolarity)]));
  return {
    referenceDate:'2026-12-08',
    birthDate:'1994-06-15',
    chart:makeChart(d1Polarity),
    vargas,
    dashas:PLANETS.map(lord=>({
      level:'MD',lord,start:'2027-01-01',end:'2027-06-30'
    })),
    transits:[{
      planet:'Jupiter',house:10,start:'2027-02-01',end:'2027-05-31',polarity:'support'
    }]
  };
}

test('expanded event catalogue covers 41 life domains with 62 distinct event classes',()=>{
  assert.equal(DOMAIN_DEFINITIONS.length,41);
  assert.equal(EVENT_RULES.length,62);
  assert.equal(new Set(EVENT_RULES.map(rule=>rule.id)).size,62);
  const uniqueTamilPredictions=new Set();
  const uniqueEnglishPredictions=new Set();
  const internalLanguage=/(?:ஆதாரம்|சான்று|கிரகம்|பாவம்|தசா|கோச்சாரம்|நவாம்சம்|தசாம்சம்|evidence|confidence|rule\\s*id|score formula|provenance|\\bD(?:1|2|3|4|7|9|10|12|20|24|30)\\b|\\b(?:sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu|planet|house|bhava|lagna|dasha|transit)\\b)/i;
  for(const domain of DOMAIN_DEFINITIONS){
    const rules=EVENT_RULES.filter(rule=>rule.domain===domain.id);
    const expectedCount=domain.id==='career'?4:(['govjob','foreign','income','investment','inheritance','legal','rivals','vehicles','love','spouse','harmony','mind','intellect','creativity','research','friends','fame','leadership','stamina','dharma','tech','laterlife'].includes(domain.id)?1:2);
    assert.equal(rules.length,expectedCount,domain.id);
    assert.equal(new Set(rules.map(rule=>rule.id)).size,expectedCount);
    for(const rule of rules){
      assert.ok(rule.houses.length>=3,rule.id);
      assert.match(rule.varga,/^D(?:[1-9]|[12][0-9]|30)$/);
      for(const field of ['title','positive','pressure','guidance']){
        assert.ok(rule[field].ta&&rule[field].en,rule.id+' '+field);
        assert.doesNotMatch(rule[field].ta,internalLanguage,rule.id+' '+field+' Tamil text');
        assert.doesNotMatch(rule[field].en,internalLanguage,rule.id+' '+field+' English text');
      }
      assert.match(rule.positive.ta,/[அ-ஹ]/,rule.id+' Tamil copy');
      assert.match(rule.positive.en,/[A-Za-z]/,rule.id+' English copy');
      uniqueTamilPredictions.add(rule.positive.ta);
      uniqueEnglishPredictions.add(rule.positive.en);
    }
  }
  assert.equal(uniqueTamilPredictions.size,EVENT_RULES.length,'event predictions must be distinct in Tamil');
  assert.equal(uniqueEnglishPredictions.size,EVENT_RULES.length,'event predictions must be distinct in English');
});

test('the 22 imported domains preserve primary/secondary houses, karakas and an explicit V2 event Varga',()=>{
  const importedIds=['govjob','foreign','income','investment','inheritance','legal','rivals','vehicles','love','spouse','harmony','mind','intellect','creativity','research','friends','fame','leadership','stamina','dharma','tech','laterlife'];
  for(const id of importedIds){
    const domain=DOMAIN_DEFINITIONS.find(item=>item.id===id);
    assert.ok(domain,id+' domain exists');
    assert.ok(domain.primaryHouses?.length,id+' primary house mapping');
    assert.ok(domain.secondaryHouses?.length,id+' secondary house mapping');
    assert.ok(domain.karakas?.length,id+' karaka mapping');
    assert.deepEqual(domain.houses,[...new Set([...domain.primaryHouses,...domain.secondaryHouses])],id+' merged relevance houses');
    const rules=EVENT_RULES.filter(rule=>rule.domain===id);
    assert.equal(rules.length,1,id+' one focused event');
    assert.deepEqual(rules[0].houses,domain.houses,id+' event houses match the source mapping');
    assert.ok(domain.vargas.includes(rules[0].varga),id+' required event Varga is documented');
  }
});

test('independent D1 plus required varga confirmation generates detailed bilingual events across all 41 domains',()=>{
  const result=buildPredictionV2(makeInput());
  assert.equal(result.mode,'shadow-only');
  assert.equal(result.productionActivated,false);
  assert.equal(result.eventCatalog,'smv-life-events-v2.2.0');
  assert.equal(result.domains.length,41);
  const internalEvents=result.domains.flatMap(domain=>domain.eventPredictions);
  assert.equal(internalEvents.length,62);
  assert.equal(result.narrative.length,62);
  assert.ok(result.domains.every(domain=>domain.eventPredictions.length=== (domain.domain==='career'?4: (['govjob','foreign','income','investment','inheritance','legal','rivals','vehicles','love','spouse','harmony','mind','intellect','creativity','research','friends','fame','leadership','stamina','dharma','tech','laterlife'].includes(domain.domain)?1:2))));
  assert.ok(internalEvents.every(event=>event.readyForReport===true));
  assert.ok(internalEvents.every(event=>event.internalAssessment.trace.length>=3));
  const careerEvent=internalEvents.find(event=>event.eventId==='career_advancement');
  assert.ok(careerEvent.timeWindows.some(window=>window.start==='2027-02-01'));
  assert.equal(careerEvent.internalAssessment.eventTiming.status,'convergent-dasha-transit');
});

test('event-specific prose does not repeat the domain summary focus sentence',()=>{
  const result=buildPredictionV2(makeInput());
  const career=result.domains.find(domain=>domain.domain==='career');
  const event=career.eventPredictions.find(item=>item.eventId==='career_advancement');
  assert.ok(event);
  assert.equal(event.internalAssessment.personalization.mode,'event-specific-copy-no-appended-domain-focus');
  assert.equal(event.internalAssessment.personalization.focusHouse,10);
  assert.doesNotMatch(event.prediction.ta,/பதவி, அதிகாரம்/);
  assert.doesNotMatch(event.prediction.en,/Role, authority/);
});
test('aligned V2 Shadbala and Bhava Bala enrich internal audit only and never change event direction',()=>{
  const raw=makeInput();
  const without=buildPredictionV2(raw);
  const baseline=without.domains.flatMap(domain=>domain.eventPredictions)
    .map(event=>[event.eventId,event.direction]);
  raw.strengths={
    available:true,
    method:'BPHS_I_CH27_SHADBALA_AND_SEPARATE_BHAVA_BALA',
    chartAlignment:{aligned:true,toleranceDegrees:0.01,maxDifferenceDegrees:0.002},
    shadbala:{
      Sun:{available:true,totalVirupa:572.3,totalRupa:9.538,requiredVirupa:390,ratio:1.47,rank:1,rankDenominator:7,components:{sthana:198.4}},
      Saturn:{available:true,totalVirupa:397.2,totalRupa:6.62,requiredVirupa:300,ratio:1.32,rank:3,rankDenominator:7,components:{sthana:162.4}}
    },
    bhavaBala:{available:true,method:'BPHS_I_CH27_BHAVA_BALA',birthPeriod:'night',rows:[
      {house:10,available:true,lord:'Jupiter',totalVirupa:371.8,totalRupa:6.197,digBalaVirupa:29.34},
      {house:11,available:true,lord:'Saturn',totalVirupa:357.9,totalRupa:5.965,digBalaVirupa:49.78}
    ]}
  };
  const withStrength=buildPredictionV2(raw);
  const after=withStrength.domains.flatMap(domain=>domain.eventPredictions)
    .map(event=>[event.eventId,event.direction]);
  assert.deepEqual(after,baseline,'strength values must not alter event generation or polarity');
  const career=withStrength.domains.find(domain=>domain.domain==='career');
  const event=career.eventPredictions.find(item=>item.eventId==='career_advancement');
  const context=event.internalAssessment.chartAnalysis.strengthContext;
  assert.equal(context.status,'aligned-context-only');
  assert.equal(context.shadbala.Saturn.totalVirupa,397.2);
  assert.ok(context.bhavaBala.houses.some(row=>row.house===10));
  assert.equal(context.policy.strengthDoesNotCreateEventVote,true);
  const publicText=JSON.stringify(withStrength.narrative);
  assert.doesNotMatch(publicText,/Shadbala|397\.2|totalVirupa|strengthContext/i);
});

test('customer narrative is a strict allow-list and never exposes internal trace, rule, score or planet details',()=>{
  const result=buildPredictionV2(makeInput());
  assert.ok(result.narrative.length>0);
  for(const item of result.narrative){
    const allowedKeys=['domain','domainTitle','title','prediction','practicalGuidance'];
    if(item.timeWindows) allowedKeys.push('timeWindows');
    assert.deepEqual(Object.keys(item).sort(),allowedKeys.sort());
    for(const window of item.timeWindows||[]){
      assert.deepEqual(Object.keys(window).sort(),['end','start']);
    }
  }
  const output=JSON.stringify(result.narrative);
  assert.doesNotMatch(output,/evidence|confidence|ruleId|eventId|internalAssessment|trace|supportScore|pressureScore|Saturn|Jupiter|D10|D24|V1/i);
  assert.doesNotMatch(output,/ஆதாரம்|சான்று|தகவல் போதவில்லை|கிரகம்|பாவம்|தசா|கோச்சாரம்|நவாம்சம்|தசாம்சம்/);
});

test('event is silently omitted when its required divisional chart is absent',()=>{
  const result=buildPredictionV2(makeInput({missingVargas:['D10']}));
  const career=result.domains.find(domain=>domain.domain==='career');
  assert.deepEqual(career.eventPredictions,[]);
  assert.equal(result.narrative.some(item=>item.domain==='career'),false);
});

test('neutral or one-sided unconfirmed facts do not produce an event forecast',()=>{
  const neutral=buildPredictionV2(makeInput({d1Polarity:()=>'neutral',vargaPolarity:()=>'neutral'}));
  assert.ok(neutral.domains.every(domain=>domain.eventPredictions.length===0));
  assert.deepEqual(neutral.narrative,[]);
  const oneHouseOnly=buildPredictionV2(makeInput({d1Polarity:house=>house===10?'support':'neutral'}));
  assert.ok(oneHouseOnly.domains.every(domain=>domain.eventPredictions.length===0));
});

test('pressure-only event and mixed event retain their internal polarity but use prediction-only wording',()=>{
  const pressure=buildPredictionV2(makeInput({d1Polarity:()=>'pressure',vargaPolarity:()=>'pressure'}));
  const pressuredCareer=pressure.domains.find(domain=>domain.domain==='career').eventPredictions;
  assert.equal(pressuredCareer.length,4);
  assert.ok(pressuredCareer.every(event=>event.direction==='pressure'));
  assert.ok(pressure.narrative.every(item=>!JSON.stringify(item).match(/evidence|Saturn|D10|ஆதாரம்|தசா/i)));

  const mixed=buildPredictionV2(makeInput({
    d1Polarity:house=>[10,11].includes(house)?'support':house===9?'pressure':'neutral',
    vargaPolarity:()=>'support'
  }));
  const mixedCareer=mixed.domains.find(domain=>domain.domain==='career').eventPredictions
    .find(event=>event.eventId==='career_advancement');
  assert.ok(mixedCareer);
  assert.equal(mixedCareer.direction,'mixed');
  assert.ok(mixedCareer.prediction.ta.startsWith(MIXED_EVENT_NARRATIVES.career_advancement.ta));
  assert.ok(mixedCareer.prediction.en.startsWith(MIXED_EVENT_NARRATIVES.career_advancement.en));
  assert.equal(mixedCareer.internalAssessment.personalization.mode,'event-specific-copy-no-appended-domain-focus');
  assert.equal(mixedCareer.internalAssessment.personalization.focusHouse,10);
  assert.doesNotMatch(mixedCareer.prediction.ta,/பதவி, அதிகாரம்/);
  assert.doesNotMatch(mixedCareer.prediction.en,/Role, authority/);
  assert.doesNotMatch(JSON.stringify(mixedCareer.prediction),/அதே நேரத்தில்|At the same time|அழுத்தம்|\\bpressure\\b/i);
});

test('event forecast windows require overlap between a related Dasha and topic transit',()=>{
  const input=makeInput();
  input.referenceDate='2026-12-08';
  input.dashas=PLANETS.map(lord=>({
    level:'MD',lord,start:'2025-01-01',end:'2027-06-30'
  }));
  const result=buildPredictionV2(input);
  const event=result.domains.find(domain=>domain.domain==='career').eventPredictions[0];
  assert.ok(event);
  assert.ok(event.timeWindows.length>0);
  assert.ok(event.timeWindows.every(window=>window.start>=input.referenceDate));
  assert.ok(event.timeWindows.some(window=>window.start==='2027-02-01'&&window.end==='2027-05-31'));
  assert.equal(event.internalAssessment.eventTiming.status,'convergent-dasha-transit');
});

test('V1 legacy domain states and windows cannot create V2 event predictions by themselves',()=>{
  const raw=makeInput({d1Polarity:()=>'neutral',vargaPolarity:()=>'neutral'});
  raw.legacyDomains=DOMAIN_DEFINITIONS.map(domain=>({id:domain.id,state:'support'}));
  raw.domainWindows=DOMAIN_DEFINITIONS.map(domain=>({domain:domain.id,start:'2027-01-01',end:'2027-06-30',source:'v1-domain-dasha-window'}));
  const result=buildPredictionV2(raw);
  assert.ok(result.domains.every(domain=>domain.eventPredictions.length===0));
  assert.deepEqual(result.narrative,[]);
});

test('duplicate bilingual event claims are rendered only once',()=>{
  const event={
    readyForReport:true,
    title:{ta:'வேலை முன்னேற்றம்',en:'Work advancement'},
    prediction:{ta:'பணியில் புதிய பொறுப்புகள் கிடைக்கலாம்.',en:'New responsibilities may emerge at work.'},
    timeWindows:[{start:'2027-01-01',end:'2027-03-31'}],
    practicalGuidance:{ta:'திட்டமிட்டு செயல்படுங்கள்.',en:'Plan your work carefully.'},
    internalAssessment:{trace:[{reference:'Saturn'}],ruleId:'internal'}
  };
  const report=buildBilingualNarrative([
    {domain:'career',eventPredictions:[event,event]}
  ]);
  assert.equal(report.length,1);
  assert.doesNotMatch(JSON.stringify(report),/Saturn|internal|trace/);
});

test('all 62 event classes have distinct event-authored mixed narratives without stock connectors',()=>{
  assert.equal(Object.keys(MIXED_EVENT_NARRATIVES).length,EVENT_RULES.length);
  const tamil=new Set();
  const english=new Set();
  for(const rule of EVENT_RULES){
    const copy=MIXED_EVENT_NARRATIVES[rule.id];
    assert.ok(copy?.ta&&copy?.en,rule.id+' needs bilingual mixed copy');
    assert.doesNotMatch(copy.ta,/அதே நேரத்தில்|அழுத்தம்|இந்தத்? துறை/);
    assert.doesNotMatch(copy.en,/At the same time|\\bpressure\\b|this domain|this sector/i);
    tamil.add(copy.ta);
    english.add(copy.en);
  }
  assert.equal(tamil.size,62);
  assert.equal(english.size,62);
});

test('event catalogue impact wording avoids internal pressure labels',()=>{
  for(const rule of EVENT_RULES){
    assert.doesNotMatch(rule.pressure.ta,/அழுத்தம்|மனஅழுத்தம்/ ,rule.id);
    assert.doesNotMatch(rule.pressure.en,/\\bpressure\\b/i,rule.id);
  }
});
