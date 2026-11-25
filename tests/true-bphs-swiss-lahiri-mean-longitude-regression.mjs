import assert from 'node:assert/strict';
import { getSwe, C } from '../public/horoscope/offline/wasm-provider.mjs';
import { createTrueBphsShadbalaSwissEngine } from '../public/horoscope/offline/true-bphs-swiss-engine.browser.mjs';

const norm = value => ((value % 360) + 360) % 360;
const angularError = (a,b) => Math.abs(((a-b+540)%360)-180);
const close = (actual,expected,tolerance,message) =>
  assert.ok(Number.isFinite(actual) && angularError(actual,expected)<=tolerance,
    message+': expected '+expected+', received '+actual);

const swe=await getSwe();
const engine=await createTrueBphsShadbalaSwissEngine();
const result=await engine.calculate({
  date:'2026-04-05',time:'12:00',latitude:11.232,longitude:78.88,
  timeZone:'Asia/Kolkata',utcOffsetMinutes:330
});
assert.equal(result.engine,'TRUE_BPHS_SHADBALA_SWISS_EPHE');
assert.equal(result.frame.id,'SWISS_EPHEMERIS_TRUE_ECLIPTIC_OF_DATE_EFFECTIVE_LAHIRI_V1');
const identities=[
  ['செவ்வாய்','Mars',C.MARS],
  ['புதன்','Mercury',C.MERCURY],
  ['குரு','Jupiter',C.JUPITER],
  ['சுக்கிரன்','Venus',C.VENUS],
  ['சனி','Saturn',C.SATURN]
];
for(const [tamil,english,body] of identities){
  const input=result.cheshtaInputs[tamil];
  const orbital=swe.orbitalElements(result.birth.ttJd,body);
  const expected=norm(orbital.meanLongitude-result.astronomy.effectiveLahiriOffsetDegrees);
  close(input.meanLongitude,expected,1e-9,english+' own Swiss heliocentric osculating mean longitude in Effective Lahiri');
  assert.equal(input.meanLongitudeMethod,
    'Swiss Ephemeris swe_get_orbital_elements SWIEPH heliocentric osculating mean longitude of this planet, converted to same-epoch Effective Lahiri');
  assert.equal(input.meanLongitudeModel,'modern heliocentric osculating; not BPHS/Siddhantic classical mean motion');
  assert.equal(input.meanPlanetFrameId,result.frame.id);
  assert.equal(input.truePlanetFrameId,result.frame.id);
  assert.equal(input.sheeghroccaFrameId,result.frame.id);
  assert.equal(input.meanLongitudeFrame,undefined);
  assert.ok(Number.isFinite(input.truePlanetLongitude));
  assert.ok(Number.isFinite(input.sheeghroccheyaLongitude));
  assert.ok(Number.isFinite(result.cheshtaResults[tamil].virupa));
}
const earth=swe.orbitalElements(result.birth.ttJd,C.EARTH);
close(result.cheshtaInputs['செவ்வாய்'].meanSunLongitude,
  norm(earth.meanLongitude+180-result.astronomy.effectiveLahiriOffsetDegrees),1e-9,
  'Swiss Earth mean longitude + 180 defines the diagnostic mean Sun');
console.log(JSON.stringify({
  pass:true,engine:result.engine,epochJdTt:result.birth.ttJd,
  frame:result.frame.id,planets:identities.map(([ta,en])=>({
    planet:en,meanLongitude:result.cheshtaInputs[ta].meanLongitude,
    trueLongitude:result.cheshtaInputs[ta].truePlanetLongitude,
    sheeghroccheya:result.cheshtaInputs[ta].sheeghroccheyaLongitude,
    sheeghroccheyaSource:'legacy Saura/Bija transferred to Effective Lahiri'
  })),
  classicalCertified:result.classicalCertified,
  note:'Swiss heliocentric osculating Mean is explicitly not represented as BPHS/Siddhantic classical mean motion.'
}));
