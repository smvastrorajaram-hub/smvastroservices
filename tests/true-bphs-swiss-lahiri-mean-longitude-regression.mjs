import assert from 'node:assert/strict';
import { getSwe, C } from '../public/horoscope/offline/wasm-provider.mjs';
import { createTrueBphsShadbalaSwissEngine } from '../public/horoscope/offline/true-bphs-swiss-engine.browser.mjs';
import { swissMeanCheshtaLongitudes } from '../public/horoscope/offline/swiss-mean-orbit-cheshta.browser.mjs';

const angularError=(a,b)=>Math.abs(((a-b+540)%360)-180);
const close=(actual,expected,tolerance,message)=>
  assert.ok(Number.isFinite(actual)&&angularError(actual,expected)<=tolerance,
    message+': expected '+expected+', received '+actual);

const swe=await getSwe({date:'2026-04-05'});
const engine=await createTrueBphsShadbalaSwissEngine({initialDate:'2026-04-05'});
const result=await engine.calculate({
  date:'2026-04-05',time:'12:00',latitude:11.232,longitude:78.88,
  timeZone:'Asia/Kolkata',utcOffsetMinutes:330
});
assert.equal(result.engine,'TRUE_BPHS_SHADBALA_SWISS_EPHE');
assert.equal(result.frame.id,'SWISS_GEOMETRIC_SELECTED_MEAN_ECLIPTIC_OF_DATE_EFFECTIVE_LAHIRI_V2');

const identities=[
  ['செவ்வாய்','Mars',C.MARS],
  ['புதன்','Mercury',C.MERCURY],
  ['குரு','Jupiter',C.JUPITER],
  ['சுக்கிரன்','Venus',C.VENUS],
  ['சனி','Saturn',C.SATURN]
];
for(const [tamil,english,body] of identities){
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
}
assert.deepEqual(
  result.cheshtaInputAudit.requiredInputs.map(item=>item.key),
  ['meanLongitude','trueLongitude','sheeghroccheya'],
  'Swiss fallback retains BPHS Chapter 27 Mean/True/own-Sheeghroccheya input contract'
);
assert.match(result.cheshtaInputAudit.providerSelection.online,/JPL DE441/);
assert.match(result.cheshtaInputAudit.providerSelection.offline,/Swiss Ephemeris \.se1/);
assert.match(result.cheshtaInputAudit.providerSelection.providerFallback,/when offline or the DE441 provider cannot be reached/);
assert.equal(result.cheshtaInputAudit.classicalCertificationRequired,false);
assert.equal(result.cheshtaInputAudit.numericalEquivalenceToClassicalTablesClaimed,false);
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
