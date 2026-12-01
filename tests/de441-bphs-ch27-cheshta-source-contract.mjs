import assert from 'node:assert/strict';
import {
  calculateDe441CheshtaInputs,
  bphsCheshtaArithmetic
} from '../public/horoscope/de441-bphs/de441-unified-bphs-cheshta.mjs';
import { DE441_SOLAR_GM_AU3_DAY2 } from '../public/horoscope/de441-bphs/de441-horizons-provider.browser.mjs';
import {
  bphsCheshtaFromOrbitalElements
} from '../public/horoscope/offline/bphs-swiss-solar-cheshta.browser.mjs';

const close=(actual,expected,tolerance,message)=>
  assert.ok(Math.abs(actual-expected)<=tolerance,
    message+'; actual='+actual+' expected='+expected);

const direct=bphsCheshtaArithmetic(20,40,100);
close(direct.meanTrueMidpoint,30,1e-12,'BPHS arithmetic mean of Mean and True');
close(direct.rawKendraDegrees,70,1e-12,'Śīghroccheya minus arithmetic midpoint');
close(direct.cheshtaKendraDegrees,70,1e-12,'Kendra below 180 is unchanged');
close(direct.cheshtaVirupa,70/3,1e-12,'Kendra converted to Virupa');

const folded=bphsCheshtaArithmetic(20,40,240);
close(folded.meanTrueMidpoint,30,1e-12,'BPHS midpoint for folded-angle case');
close(folded.rawKendraDegrees,210,1e-12,'Raw Kendra above 180');
close(folded.cheshtaKendraDegrees,150,1e-12,'Kendra above 180 is subtracted from 360');
close(folded.cheshtaVirupa,50,1e-12,'Folded Kendra divided by 3');

const wrap=bphsCheshtaArithmetic(350,10,0);
close(wrap.meanTrueMidpoint,180,1e-12,'Source-literal arithmetic average across zodiac boundary');
close(wrap.cheshtaKendraDegrees,180,1e-12,'180-degree Kendra remains 180');
close(wrap.cheshtaVirupa,60,1e-12,'Maximum five-planet Cheshta is 60 Virupa');

const shared=bphsCheshtaFromOrbitalElements(20,40,240);
close(shared.meanTrueMidpoint,30,1e-12,'Production helper uses same BPHS midpoint');
close(shared.cheshtaKendraDegrees,150,1e-12,'Production helper uses BPHS 360-minus-Kendra fold');
close(shared.virupa,50,1e-12,'Production helper returns folded Kendra / 3');
assert.throws(()=>bphsCheshtaFromOrbitalElements(360,40,240),RangeError);

const mu=DE441_SOLAR_GM_AU3_DAY2;
function state(positionAu,velocityAuPerDay){
  const p=[...positionAu],v=[...velocityAuPerDay];
  return {positionAu:p,velocityAuPerDay:v,icrfPositionAu:[...p],
    icrfVelocityAuPerDay:[...v],coordinateVelocityAuPerDay:[...v]};
}
function stateOnOrbit(a,e,meanAnomaly,muValue=mu){
  const E0=meanAnomaly;
  let E=E0;
  for(let i=0;i<20;i++){
    const step=(E-e*Math.sin(E)-meanAnomaly)/(1-e*Math.cos(E));
    E-=step;
    if(Math.abs(step)<1e-14)break;
  }
  const n=Math.sqrt(muValue/(a*a*a));
  const den=1-e*Math.cos(E);
  const x=a*(Math.cos(E)-e);
  const y=a*Math.sqrt(1-e*e)*Math.sin(E);
  const vx=-a*n*Math.sin(E)/den;
  const vy=a*n*Math.sqrt(1-e*e)*Math.cos(E)/den;
  return state([x,y,0],[vx,vy,0]);
}
const sun=state([0,0,0],[0,0,0]);
const earth=stateOnOrbit(1,0.0167,0.7);
const states={
  Sun:sun,
  Earth:earth,
  Moon:state(
    [earth.positionAu[0],earth.positionAu[1]+0.00257,0],
    [earth.velocityAuPerDay[0]-0.017,earth.velocityAuPerDay[1],0]
  ),
  Mercury:stateOnOrbit(0.387,0.2056,1.2),
  Venus:stateOnOrbit(0.723,0.0068,2.0),
  Mars:stateOnOrbit(1.524,0.0934,2.8),
  Jupiter:stateOnOrbit(5.203,0.0489,1.9),
  Saturn:stateOnOrbit(9.537,0.0565,2.4)
};
const result=calculateDe441CheshtaInputs({
  states,muSunAu3Day2:mu,lahiriAyanamsaDegrees:23.75,
  epochTdbJd:2451545,meanObliquityRadians:23.439291111*Math.PI/180,
  frameModel:'IAU_1976'
});
assert.equal(result.ephemeris,'JPL DE441');
assert.equal(result.productionEligible,true);
assert.match(result.meanModel,/planet and Earth .*differenced/);
assert.match(result.sheeghrochaModel,/same-planet heliocentric osculating aphelion/i);
assert.match(result.midpointRule,/arithmetic average/);
assert.equal(Object.keys(result.rows).length,5);
for(const [planet,row] of Object.entries(result.rows)){
  for(const key of ['meanLongitude','trueLongitude','sheeghroccheya',
    'meanTrueMidpoint','cheshtaKendraDegrees','cheshtaVirupa'])
    assert.ok(Number.isFinite(row[key]),planet+' '+key+' must be finite');
  assert.equal(row.role,'same-planet mean / same-planet true / same-planet heliocentric osculating aphelion proxy');
  assert.equal(row.inputStatus,'DE441_SAME_PLANET_OSCULATING_APHELION_INPUT');
  assert.ok(row.cheshtaVirupa>=0&&row.cheshtaVirupa<=60,planet+' Cheshta range');
}
console.log('DE441 BPHS Ch27 Cheshta source-contract checks passed.');
