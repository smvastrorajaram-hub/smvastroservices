import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAshtakavarga,
  getAshtakavargaTransitStrength,
  BAV_POSITIONS,
  EXPECTED_TOTALS,
  ASHTAKAVARGA_CONTRIBUTORS
} from '../public/horoscope/prediction-v2/ashtakavarga.mjs';

const PLANETS=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
function makeChart(){
  return {
    lagna:{sign:'Virgo',signIndex:5,longitude:161.7},
    planets:PLANETS.map((name,index)=>({
      name,sign:SIGNS[(index*2)%12],longitude:((index*2)%12)*30+10
    })),
    houses:Array.from({length:12},(_,index)=>({
      number:index+1,sign:SIGNS[(5+index)%12],lord:'Mercury',occupants:[]
    }))
  };
}

test('BAV table defines exactly seven recipients and eight classical contributors',()=>{
  assert.equal(Object.keys(BAV_POSITIONS).length,7);
  assert.deepEqual(ASHTAKAVARGA_CONTRIBUTORS,['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Lagna']);
  for(const [planet,rows] of Object.entries(BAV_POSITIONS)){
    assert.equal(rows.length,8,planet);
    assert.ok(rows.flat().every(position=>Number.isInteger(position)&&position>=1&&position<=12),planet);
    assert.equal(rows.flat().length,EXPECTED_TOTALS[planet],planet+' total contribution count');
  }
});

test('BAV row totals and the full 337-point SAV total are invariant',()=>{
  const result=buildAshtakavarga(makeChart());
  assert.deepEqual(result.planetTotals,EXPECTED_TOTALS);
  assert.equal(result.totalBindus,337);
  assert.equal(result.sarvashtakavarga.reduce((sum,value)=>sum+value,0),337);
  for(const planet of Object.keys(EXPECTED_TOTALS)){
    assert.equal(result.bhinna[planet].reduce((sum,value)=>sum+value,0),EXPECTED_TOTALS[planet]);
    assert.ok(result.bhinna[planet].every(value=>Number.isInteger(value)&&value>=0&&value<=8));
  }
  assert.ok(result.sarvashtakavarga.every(value=>Number.isInteger(value)&&value>=0&&value<=56));
  assert.deepEqual(result.signNames,SIGNS);
});

test('transit lookup reads the correct planet BAV and combined SAV sign scores',()=>{
  const result=buildAshtakavarga(makeChart());
  const sunSign=SIGNS[(0*2)%12];
  const sun= getAshtakavargaTransitStrength(result,'Sun',sunSign);
  assert.equal(sun.planet,'Sun');
  assert.equal(sun.sign,sunSign);
  assert.ok(Number.isInteger(sun.bhinnaBindus));
  assert.ok(Number.isInteger(sun.sarvaBindus));
  const rahu=getAshtakavargaTransitStrength(result,'Rahu','Aries');
  assert.equal(rahu.bhinnaBindus,null);
  assert.ok(Number.isInteger(rahu.sarvaBindus));
});

test('incomplete natal charts do not silently fabricate Ashtakavarga',()=>{
  assert.throws(()=>buildAshtakavarga({planets:[],lagna:{signIndex:0}}),RangeError);
  assert.throws(()=>buildAshtakavarga({planets:PLANETS.map(name=>({name})),lagna:{}}),RangeError);
});
