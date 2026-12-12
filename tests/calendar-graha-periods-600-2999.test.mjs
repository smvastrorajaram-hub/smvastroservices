import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSwissGrahaPeriodState
} from '../public/horoscope/offline/swiss_vedic.browser.mjs';
import {buildGrahaPeriodsForDate} from '../public/horoscope/calendar-graha-periods-engine.mjs';
import {TAMIL_GRAHA_YEAR_DATA} from '../public/horoscope/calendar-graha-periods-data.mjs';

const PLANETS=['Mars','Mercury','Jupiter','Venus','Saturn'];
const SUFFIX_FOR_YEAR=year=>['06','12','18','24'][Math.floor((year-600)/600)];
const toUtc=value=>Date.parse(String(value).replace(' ','T')+'Z')-330*60000;

test('Swiss-only five-graha state loads the correct ephemeris group across all four eras',async()=>{
  for(const year of [600,1200,1800,2400,2999]){
    const date=String(year).padStart(4,'0')+'-07-31';
    const result=await calculateSwissGrahaPeriodState({date,time:'12:00:00',utcOffsetMinutes:0});
    assert.equal(result.ephemerisMode,'SWIEPH');
    assert.ok(result.ephemerisFiles.includes('sepl_'+SUFFIX_FOR_YEAR(year)+'.se1'),date+' must use its matching planetary ephemeris');
    assert.equal(result.planets.length,5);
    for(const planet of result.planets){
      assert.equal(typeof planet.retrograde,'boolean',date+' '+planet.name+' retrograde state must be known');
      assert.equal(typeof planet.combustion,'boolean',date+' '+planet.name+' combustion state must be known');
      assert.ok(Number.isFinite(planet.speed),date+' '+planet.name+' speed must be finite');
    }
  }
});

test('Swiss-derived state preserves the published 2026 retrograde and combustion periods',async()=>{
  const year=TAMIL_GRAHA_YEAR_DATA.find(item=>item[0]===2026);
  assert.ok(year,'The legacy 2026 reference year must remain present');
  const timestamp=Date.parse('2026-12-12T12:00:00Z');
  const result=await calculateSwissGrahaPeriodState({date:'2026-12-12',time:'12:00:00',utcOffsetMinutes:0});
  for(let planet=0;planet<5;planet++){
    for(let type=0;type<2;type++){
      const expected=year[5].some(event=>event[0]===planet&&event[1]===type&&
        timestamp>=toUtc(event[2])&&timestamp<toUtc(event[3]));
      const actual=type===0?result.planets[planet].retrograde:result.planets[planet].combustion;
      assert.equal(actual,expected,PLANETS[planet]+' '+(type===0?'retrograde':'combustion')+' must match the published reference on 2026-12-12');
    }
  }
});

test('dynamic Tamil solar year covers 2400 from Swiss solar ingress through the next ingress',async()=>{
  const result=await buildGrahaPeriodsForDate('2400-08-15');
  assert.equal(result.ok,true);
  assert.deepEqual(result.supportedYears,[600,2999]);
  assert.equal(result.calculationSource,'Swiss Ephemeris SWIEPH');
  assert.equal(result.year[0],2400);
  assert.match(result.year[3],/^2400-04-/);
  assert.match(result.year[4],/^2401-04-/);
  assert.ok(Array.isArray(result.year[5]));
  for(const event of result.year[5]){
    assert.ok(Number.isInteger(event[0])&&event[0]>=0&&event[0]<5);
    assert.ok(event[1]===0||event[1]===1);
    assert.ok(toUtc(event[2])<toUtc(event[3]));
    assert.equal(typeof event[4],'boolean');
    assert.equal(typeof event[5],'boolean');
  }
});

test('supported-range edges are clipped to Swiss UTC data coverage instead of requesting outside years',async()=>{
  const edgeProbes=[];
  for(const [date,time] of [
    ['0600-01-01','00:00:00'],['0600-01-01','06:00:00'],['0600-01-01','12:00:00'],
    ['0600-01-02','00:00:00'],['0600-01-03','00:00:00'],['0600-01-03','12:00:00'],
    ['0600-01-04','00:00:00'],['0600-01-04','06:00:00'],['0600-01-04','12:00:00'],['0600-01-04','18:00:00'],['0600-01-05','00:00:00'],
    ['0600-01-10','00:00:00'],['0600-02-01','00:00:00'],
    ['2999-12-31','00:00:00'],['2999-12-31','12:00:00'],['2999-12-31','18:00:00'],['2999-12-31','23:00:00'],['2999-12-31','23:59:59']
  ]) {
    try {
      const value=await calculateSwissGrahaPeriodState({date,time,utcOffsetMinutes:0});
      edgeProbes.push({date,time,mode:value.ephemerisMode});
    } catch(error) {
      edgeProbes.push({date,time,error:String(error?.message||error)});
    }
  }
  console.log('SWISS_EPHE_BOUNDARY_PROBES '+JSON.stringify(edgeProbes));
  const lower=await buildGrahaPeriodsForDate('0600-02-15');
  assert.equal(lower.year[0],599);
  assert.match(lower.year[3],/^0600-01-01 05:30:00$/);
  assert.equal(toUtc(lower.year[3]),Date.UTC(600,0,1));
  assert.equal(lower.clippedStart,true);

  const upper=await buildGrahaPeriodsForDate('2999-10-01');
  assert.equal(upper.year[0],2999);
  assert.match(upper.year[4],/^3000-01-01 05:30:00$/);
  assert.equal(toUtc(upper.year[4]),Date.UTC(3000,0,1));
  assert.equal(upper.clippedEnd,true);
});
