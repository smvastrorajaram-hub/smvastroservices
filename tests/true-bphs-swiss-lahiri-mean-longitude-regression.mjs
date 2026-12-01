import assert from 'node:assert/strict';
import { getSwe, C } from '../public/horoscope/offline/wasm-provider.mjs';
import { createTrueBphsShadbalaSwissEngine } from '../public/horoscope/offline/true-bphs-swiss-engine.browser.mjs';
import { swissMeanCheshtaLongitudes } from '../public/horoscope/offline/swiss-mean-orbit-cheshta.browser.mjs';

const angularError=(a,b)=>Math.abs(((a-b+540)%360)-180);
const close=(actual,expected,tolerance,message)=>
  assert.ok(Number.isFinite(actual)&&angularError(actual,expected)<=tolerance,
    message+': expected '+expected+', received '+actual);

const swe=await getSwe();
const engine=await createTrueBphsShadbalaSwissEngine();
const result=await engine.calculate({
  date:'2026-04-05',time:'12:00',latitude:11.232,longitude:78.88,
  timeZone:'Asia/Kolkata',utcOffsetMinutes:330
});
assert.equal(result.engine,'TRUE_BPHS_SHADBALA_SWISS_EPHE');
assert.equal(result.frame.id,'SWISS_GEOMETRIC_SELECTED_MEAN_ECLIPTIC_OF_DATE_EFFECTIVE_LAHIRI_V2');

const identities=[
  ['செவ்வாய்','Mars',C.MARS,false],
  ['புதன்','Mercury',C.MERCURY,true],
  ['குரு','Jupiter',C.JUPITER,false],
  ['சுக்கிரன்','Venus',C.VENUS,true],
  ['சனி','Saturn',C.SATURN,false]
];
for(const [tamil,english,body,isInner] of identities){
  const input=result.cheshtaInputs[tamil];
  const expected=swissMeanCheshtaLongitudes(
    swe,body,english,result.birth.ttJd,
    result.astronomy.effectiveLahiriOffsetDegrees
  );
  close(input.meanLongitude,expected.meanLongitude,1e-10,english+' geocentric Swiss mean-orbit longitude');
  close(input.meanSunLongitude,expected.meanSunLongitude,1e-10,english+' Swiss mean Sun');
  close(input.meanPlanetLongitude,expected.ownHeliocentricMeanLongitude,1e-10,english+' own heliocentric mean orbit');
  close(input.sheeghroccheyaLongitude,expected.sheeghroccheyaLongitude,1e-10,english+' Swiss-derived Sheeghroccheya');
  assert.equal(input.meanLongitudeMethod,expected.meanLongitudeMethod);
  assert.equal(input.sheeghroccheyaMethod,expected.sheeghroccheyaMethod);
  assert.equal(input.meanLongitudeModel,'Same-planet and Earth mean-anomaly vectors; geocentric vector difference; same construction as the DE441 production input method');
  assert.equal(input.meanPlanetFrameId,result.frame.id);
  assert.equal(input.truePlanetFrameId,result.frame.id);
  assert.equal(input.sheeghroccaFrameId,result.frame.id);
  assert.equal(input.epochJdTt,result.birth.ttJd);
  assert.ok(Number.isFinite(input.truePlanetLongitude));
  assert.ok(Number.isFinite(result.cheshtaResults[tamil].virupa));
  if(isInner) close(input.sheeghroccheyaLongitude,input.meanPlanetLongitude,1e-10,
    english+' inner-planet Sheeghroccheya is own heliocentric mean orbit');
  else close(input.sheeghroccheyaLongitude,input.meanSunLongitude,1e-10,
    english+' outer-planet Sheeghroccheya is mean Sun');
}
assert.equal(result.cheshtaInputAudit.currentSelector.status,
  'modern-swiss-osculating-mean-orbit-model; BPHS-numerical-equivalence-not-certified');
console.log(JSON.stringify({
  pass:true,engine:result.engine,epochJdTt:result.birth.ttJd,
  frame:result.frame.id,
  planets:identities.map(([ta,en])=>({
    planet:en,
    meanLongitude:result.cheshtaInputs[ta].meanLongitude,
    trueLongitude:result.cheshtaInputs[ta].truePlanetLongitude,
    sheeghroccheya:result.cheshtaInputs[ta].sheeghroccheyaLongitude,
    meanLongitudeMethod:result.cheshtaInputs[ta].meanLongitudeMethod,
    sheeghroccheyaMethod:result.cheshtaInputs[ta].sheeghroccheyaMethod
  })),
  classicalCertified:false,
  note:'All three longitude inputs are Swiss-derived and same-epoch Effective Lahiri; classical BPHS numerical equivalence is not claimed.'
}));
