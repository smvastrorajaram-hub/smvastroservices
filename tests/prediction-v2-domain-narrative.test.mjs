import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPredictionV2,
  DOMAIN_DEFINITIONS,
  EVENT_RULES
} from '../public/horoscope/prediction-v2/index.mjs';
import { DOMAIN_NARRATIVE_COPY } from '../public/horoscope/prediction-v2/domain-narrative-copy.mjs';

const PLANETS=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
const VARGAS=[...new Set([...EVENT_RULES.map(rule=>rule.varga),...DOMAIN_DEFINITIONS.flatMap(domain=>domain.vargas)])];

function makeChart(polarityForHouse=()=> 'support'){
  return {
    planets:PLANETS.map((name,index)=>({
      name,sign:['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius'][index],
      house:index+1,longitude:index*30+12,dignity:'neutral',functionalNature:'neutral',naturalNature:'neutral'
    })),
    houses:Array.from({length:12},(_,index)=>({
      number:index+1,sign:['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'][index],
      lord:PLANETS[index%PLANETS.length],lordHouse:null,
      occupants:[PLANETS[(index+3)%PLANETS.length]],
      polarity:polarityForHouse(index+1)
    })),
    aspects:[]
  };
}
function makeInput({d1Polarity=()=> 'support',vargaPolarity=()=> 'support',missingVargas=[]}={}){
  const vargas=Object.fromEntries(VARGAS.filter(name=>!missingVargas.includes(name))
    .map(name=>[name,makeChart(vargaPolarity)]));
  return {
    referenceDate:'2026-12-08',birthDate:'1994-06-15',
    chart:makeChart(d1Polarity),vargas,dashas:[],transits:[]
  };
}

test('each of 19 domains has a distinct human-authored support, impact and mixed narrative',()=>{
  assert.equal(DOMAIN_DEFINITIONS.length,19);
  assert.equal(Object.keys(DOMAIN_NARRATIVE_COPY).length,19);
  const support=new Set(),impact=new Set(),mixed=new Set();
  for(const domain of DOMAIN_DEFINITIONS){
    const copy=DOMAIN_NARRATIVE_COPY[domain.id];
    assert.ok(copy?.support?.ta&&copy?.support?.en,domain.id+' support copy');
    assert.ok(copy?.impact?.ta&&copy?.impact?.en,domain.id+' impact copy');
    assert.ok(copy?.mixed?.ta&&copy?.mixed?.en,domain.id+' mixed copy');
    assert.ok(copy.guidance?.ta&&copy.guidance?.en,domain.id+' guidance');
    for(const value of [copy.support.ta,copy.impact.ta,copy.mixed.ta]){
      assert.doesNotMatch(value,/அழுத்தம்|மனஅழுத்தம்|இந்தத்? துறை|அதே நேரத்தில்/);
    }
    for(const value of [copy.support.en,copy.impact.en,copy.mixed.en]){
      assert.doesNotMatch(value,/\bpressure\b|this domain|this sector|at the same time/i);
    }
    support.add(copy.support.ta);impact.add(copy.impact.ta);mixed.add(copy.mixed.ta);
  }
  assert.equal(support.size,19);
  assert.equal(impact.size,19);
  assert.equal(mixed.size,19);
});

test('19 parent-level predictions are produced only from two D1 houses plus relevant Varga confirmation',()=>{
  const result=buildPredictionV2(makeInput());
  assert.equal(result.domainNarrative.length,19);
  assert.equal(result.domainNarrativeAudit.length,19);
  assert.ok(result.domainNarrative.every(item=>item.prediction.ta&&item.prediction.en));
  assert.ok(result.domainNarrative.every(item=>item.practicalGuidance.ta&&item.practicalGuidance.en));
  assert.equal(new Set(result.domainNarrative.map(item=>item.domain)).size,19);
  for(const item of result.domainNarrative){
    assert.deepEqual(
      Object.keys(item).sort(),
      ['domain','domainTitle','title','prediction','practicalGuidance'].sort()
    );
  }
});

test('neutral charts silently omit all parent-level narratives without generic placeholders',()=>{
  const result=buildPredictionV2(makeInput({
    d1Polarity:()=> 'neutral',
    vargaPolarity:()=> 'neutral'
  }));
  assert.deepEqual(result.domainNarrative,[]);
  assert.equal(result.domainNarrativeAudit.length,19);
  assert.ok(result.domainNarrativeAudit.every(item=>item.generated===false));
});

test('a domain cannot produce a parent narrative when every one of its required Vargas is missing',()=>{
  const result=buildPredictionV2(makeInput({missingVargas:['D10']}));
  const career=result.domainNarrative.find(item=>item.domain==='career');
  assert.equal(career,undefined);
  assert.equal(result.domainNarrativeAudit.find(item=>item.domain==='career').generated,false);
});

test('mixed domain outcomes use a domain-authored interpretation and retain chart context privately',()=>{
  const result=buildPredictionV2(makeInput({
    d1Polarity:house=>[10,11].includes(house)?'support':house===9?'pressure':'neutral',
    vargaPolarity:()=> 'support'
  }));
  const career=result.domainNarrative.find(item=>item.domain==='career');
  assert.ok(career);
  assert.match(career.prediction.ta,/முன்னேற்றத்திற்கான வாயில்/);
  assert.doesNotMatch(JSON.stringify(career),/அழுத்தம்|this domain|Saturn|internalAssessment|chartContext/);
  const internal=result.domains.find(item=>item.domain==='career')
    .eventPredictions[0].internalAssessment;
  assert.ok(internal.chartAnalysis);
  assert.ok(internal.chartAnalysis.D1.houses.length>0);
  assert.ok(internal.chartAnalysis.D1.planets.length>0);
});
