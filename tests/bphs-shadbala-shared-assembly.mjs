import assert from 'node:assert/strict';
import { assembleBphsShadbala } from '../public/horoscope/offline/bphs-shadbala-assembly.browser.mjs';

const frameId='SYNTHETIC_SHARED_TEST_FRAME';
const epochJdUt=2451545;
const planets=[
  ['சூரியன்','Sun',0.0,0.10,1],
  ['சந்திரன்','Moon',30.0,0.20,2],
  ['செவ்வாய்','Mars',60.0,0.30,3],
  ['புதன்','Mercury',60.5,0.40,4],
  ['குரு','Jupiter',120.0,-0.20,5],
  ['சுக்கிரன்','Venus',180.0,0.50,6],
  ['சனி','Saturn',240.0,-0.40,7]
];
const planetRows=planets.map(([name,englishName,longitude,eclipticLatitude,bhava])=>({
  name,englishName,longitude,eclipticLatitude,bhava,speed:0.1,
  referenceFrameId:frameId,epochJdUt,positionSource:'synthetic test',
  ...(name==='சூரியன்'?{tropicalGeometricTrueLongitude:280}: {})
}));
planetRows.push(
  {name:'ராகு',longitude:300,eclipticLatitude:0.1,speed:0.01,bhava:null,referenceFrameId:frameId,epochJdUt},
  {name:'கேது',longitude:120,eclipticLatitude:-0.1,speed:0.01,bhava:null,referenceFrameId:frameId,epochJdUt}
);
const bhavas=Array.from({length:12},(_,i)=>({
  house:i+1,longitude:i*30+15,referenceFrameId:frameId,epochJdUt
}));
const temporal={
  epochJdUt,apparentSolarHour:12,abdaLord:'சூரியன்',masaLord:'சந்திரன்',
  dinaLord:'செவ்வாய்',horaLord:'புதன்',tribhagaLord:'குரு',
  solarTimeMethod:'synthetic test'
};
const declinations=Object.fromEntries(planets.map(([name],i)=>[name,(i-3)*2]));
declinations.epochJdUt=epochJdUt;
const cheshtaInputs=Object.fromEntries(
  ['செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி'].map((name,i)=>[name,{
    meanLongitude:30+i*40,
    truePlanetLongitude:30+i*40+0.4,
    sheeghroccheyaLongitude:75+i*40,
    meanSunFrameId:frameId,meanPlanetFrameId:frameId,
    truePlanetFrameId:frameId,sheeghroccaFrameId:frameId,epochJdUt
  }])
);
const result=assembleBphsShadbala({
  planetRows,bhavas,temporal,declinations,cheshtaInputs,frameId,epochJdUt,
  method:'SYNTHETIC_SHARED_ASSEMBLY_TEST'
});
assert.equal(result.available,true);
assert.equal(result.frameConsistent,true);
assert.equal(result.finalTotalsComplete,false,'Unresolved Graha Yuddha must leave affected final totals incomplete');
assert.equal(Object.keys(result.planets).length,7);
for(const [name,row] of Object.entries(result.planets)){
  assert.ok(row.components.sthana);
  assert.ok(Number.isFinite(row.components.sthana.total),name+' Sthana total');
  assert.ok(row.components.kala);
  for(const key of ['natonnatha','paksha','tribhaga','abda','masa','vara','hora','ayana','yuddha','total'])
    assert.ok(Number.isFinite(row.components.kala[key]),name+' Kala '+key);
  for(const key of ['dig','cheshta','naisargika','drik'])
    assert.ok(Number.isFinite(row.components[key]),name+' '+key);
  for(const key of ['requiredVirupa','requiredRupa'])
    assert.ok(Number.isFinite(row[key]),name+' '+key);
  if(row.warEvidence.unresolvedGraha){
    for(const key of ['totalVirupa','totalRupa','ratio','rank'])
      assert.equal(row[key],null,name+' unresolved Graha Yuddha leaves '+key+' unavailable');
  }else{
    for(const key of ['totalVirupa','totalRupa','ratio','rank'])
      assert.ok(Number.isFinite(row[key]),name+' '+key);
  }
}
assert.equal(result.planets['செவ்வாய்'].warEvidence.unresolvedGraha,true);
assert.equal(result.planets['புதன்'].warEvidence.unresolvedGraha,true);
assert.equal(result.planets['செவ்வாய்'].warAdjustmentVirupa,0);
assert.equal(result.planets['செவ்வாய்'].totalVirupa,null,'Unresolved Mars Graha Yuddha does not publish a final total');
console.log('Shared seven-graha BPHS assembly contract checks passed.');
