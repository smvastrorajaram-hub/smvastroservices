import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJaiminiCharaKarakas,
  buildJaiminiRashiDrishti,
  buildJaiminiSupplementaryAnalysis
} from '../public/horoscope/prediction-v2/jaimini.mjs';

const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const makePlanet=(name,sign,degree)=>({
  name,sign,longitude:SIGNS.indexOf(sign)*30+degree,retrograde:name==='Rahu'
});
const makeChart=()=>({
  lagna:{sign:'Aries',signIndex:0,longitude:0},
  planets:[
    makePlanet('Sun','Aries',12),
    makePlanet('Moon','Taurus',25),
    makePlanet('Mars','Gemini',3),
    makePlanet('Mercury','Cancer',18),
    makePlanet('Jupiter','Leo',7),
    makePlanet('Venus','Virgo',21),
    makePlanet('Saturn','Libra',15),
    makePlanet('Rahu','Scorpio',10),
    makePlanet('Ketu','Taurus',5)
  ],
  houses:Array.from({length:12},(_,i)=>({number:i+1,sign:SIGNS[i],lord:'Mars',occupants:[]}))
});

test('Jaimini Rashi Drishti applies movable/fixed/dual sign aspects without Parashari graha aspects',()=>{
  const result=buildJaiminiRashiDrishti(makeChart());
  assert.equal(result.length,12);
  assert.equal(result.reduce((sum,item)=>sum+item.targets.length,0),36);
  const aries=result.find(item=>item.sourceSign==='Aries');
  assert.deepEqual(aries.targets.map(item=>item.targetSign),['Leo','Scorpio','Aquarius']);
  const taurus=result.find(item=>item.sourceSign==='Taurus');
  assert.deepEqual(taurus.targets.map(item=>item.targetSign),['Cancer','Libra','Capricorn']);
  const gemini=result.find(item=>item.sourceSign==='Gemini');
  assert.deepEqual(gemini.targets.map(item=>item.targetSign),['Virgo','Sagittarius','Pisces']);
  assert.ok(result.every(item=>item.ruleId==='JAIMINI-RASHI-DRISHTI'));
});

test('eight Chara Karaka scheme ranks Sun–Saturn and Rahu with reverse degrees',()=>{
  const result=buildJaiminiCharaKarakas(makeChart());
  assert.equal(result.scheme,'eight-karaka-with-rahu');
  assert.equal(result.rows.length,8);
  assert.deepEqual(result.rows.map(item=>item.karaka),[
    'Atmakaraka','Amatyakaraka','Bhratrikaraka','Matrikaraka',
    'Pitrukaraka','Putrakaraka','Gnatikaraka','Darakaraka'
  ]);
  const rahu=result.rows.find(item=>item.planet==='Rahu');
  assert.equal(rahu.degreeWithinSign,10);
  assert.equal(rahu.karakaDegree,20);
  assert.equal(result.rows[0].planet,'Moon');
  assert.equal(result.tieResolutionRequired,false);
});

test('equal Chara Karaka degrees are preserved for fixed-karaka resolution',()=>{
  const chart=makeChart();
  const sun=chart.planets.find(item=>item.name==='Sun');
  const saturn=chart.planets.find(item=>item.name==='Saturn');
  sun.longitude=10;
  saturn.longitude=280; // 10° Libra = 10° within sign; tied with Sun at 10° Aries.
  const result=buildJaiminiCharaKarakas(chart);
  assert.equal(result.tieResolutionRequired,true);
  assert.equal(result.tieGroups.length,1);
  assert.deepEqual(new Set(result.tieGroups[0].planets),new Set(['Sun','Saturn']));
  assert.ok(result.rows.filter(item=>item.tied).every(item=>item.karaka.endsWith('(tied)')));
});

test('Jaimini supplementary output is explicitly separate from Parashari and never auto-publishes a prediction',()=>{
  const result=buildJaiminiSupplementaryAnalysis(makeChart());
  assert.equal(result.system,'Jaimini');
  assert.equal(result.separateFromParashari,true);
  assert.equal(result.customerNarrativeApproved,false);
  assert.deepEqual(result.implemented,['8-karaka ranking with Rahu reversal','Jaimini Rashi Drishti']);
  assert.ok(result.notImplemented.includes('Chara Dasha'));
});
