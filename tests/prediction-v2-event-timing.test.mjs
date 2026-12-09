import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEventSpecificTiming } from '../public/horoscope/prediction-v2/event-timing.mjs';
import { normalizePredictionInput } from '../public/horoscope/prediction-v2/input.mjs';
import { adaptV1EvidenceForPredictionV2 } from '../public/horoscope/prediction-v2/adapter.mjs';
import { DOMAIN_BY_ID } from '../public/horoscope/prediction-v2/domains.mjs';
import { EVENT_RULES } from '../public/horoscope/prediction-v2/event-catalog.mjs';

const domain = DOMAIN_BY_ID.get('career');
const rule = EVENT_RULES.find(item => item.id === 'career_advancement');
const chart = {
  planets:[{name:'Mercury',house:10},{name:'Sun',house:11},{name:'Saturn',house:9}],
  houses:[
    {number:10,lord:'Mercury',occupants:['Mercury']},
    {number:11,lord:'Sun',occupants:['Sun']},
    {number:9,lord:'Saturn',occupants:['Saturn']}
  ]
};

test('exact UTC Dasha and transit overlap is clipped and emitted as one event window',()=>{
  const input={
    referenceDate:'2027-02-12',
    chart,
    dashas:[{
      level:'PD',lord:'Mercury',mdLord:'Saturn',adLord:'Jupiter',pdLord:'Mercury',
      start:'2027-02-01',end:'2027-03-01',
      startUtc:'2027-02-01T00:00:00.000Z',endUtc:'2027-03-01T00:00:00.000Z'
    }],
    transits:[{
      planet:'Mercury',house:10,sign:'Aquarius',
      start:'2027-02-10',end:'2027-02-19',
      startUtc:'2027-02-10T18:00:00.000Z',endUtc:'2027-02-20T00:00:00.000Z'
    }]
  };
  const result=buildEventSpecificTiming(input,rule,domain);
  assert.equal(result.audit.status,'convergent-dasha-transit');
  assert.equal(result.audit.precision,'exact-utc-overlap');
  assert.deepEqual(result.timeWindows,[{start:'2027-02-12',end:'2027-02-19'}]);
  assert.equal(result.audit.selectedWindows[0].activationPairs[0].dashaLord,'Mercury');
  assert.equal(result.audit.selectedWindows[0].activationPairs[0].transitPlanet,'Mercury');
});

test('touching exact UTC boundaries do not count as an overlap',()=>{
  const input={
    referenceDate:'2027-02-01',
    chart,
    dashas:[{
      level:'AD',lord:'Mercury',start:'2027-02-01',end:'2027-02-10',
      startUtc:'2027-02-01T00:00:00.000Z',endUtc:'2027-02-10T12:00:00.000Z'
    }],
    transits:[{
      planet:'Mercury',house:10,start:'2027-02-10',end:'2027-02-20',
      startUtc:'2027-02-10T12:00:00.000Z',endUtc:'2027-02-20T12:00:00.000Z'
    }]
  };
  const result=buildEventSpecificTiming(input,rule,domain);
  assert.equal(result.audit.status,'no-overlapping-window');
  assert.deepEqual(result.timeWindows,[]);
});

test('date-only fallback respects half-open Dasha end dates conservatively',()=>{
  const input={
    referenceDate:'2027-02-01',
    chart,
    dashas:[{level:'AD',lord:'Mercury',start:'2027-02-01',end:'2027-03-01'}],
    transits:[{planet:'Mercury',house:10,start:'2027-02-10',end:'2027-02-20'}]
  };
  const result=buildEventSpecificTiming(input,rule,domain);
  assert.equal(result.audit.precision,'date-only-conservative');
  assert.deepEqual(result.timeWindows,[{start:'2027-02-10',end:'2027-02-20'}]);
});

test('unrelated or non-overlapping timing inputs never become an event date window',()=>{
  const input={
    referenceDate:'2027-02-01',
    chart,
    dashas:[{level:'AD',lord:'Venus',start:'2027-02-01',end:'2027-03-01'}],
    transits:[{planet:'Jupiter',house:5,start:'2027-04-01',end:'2027-04-30'}]
  };
  const result=buildEventSpecificTiming(input,rule,domain);
  assert.equal(result.audit.status,'no-related-timing-input');
  assert.deepEqual(result.timeWindows,[]);
});

test('missing reference date suppresses event timing rather than emitting historical windows',()=>{
  const input={
    chart,
    dashas:[{level:'AD',lord:'Mercury',start:'2020-01-01',end:'2021-01-01'}],
    transits:[{planet:'Mercury',house:10,start:'2020-04-01',end:'2020-05-01'}]
  };
  const result=buildEventSpecificTiming(input,rule,domain);
  assert.equal(result.audit.status,'reference-date-unavailable');
  assert.deepEqual(result.timeWindows,[]);
});

test('the V2 input normalizer preserves millisecond UTC boundaries',()=>{
  const normalized=normalizePredictionInput({
    referenceDate:'2027-02-01',
    chart,
    dashas:[{
      level:'PD',lord:'Mercury',start:'2027-02-01',end:'2027-03-01',
      startUtc:'2027-02-01T00:00:00.000Z',endUtc:'2027-03-01T00:00:00.000Z'
    }],
    transits:[{
      planet:'Mercury',start:'2027-02-10',end:'2027-02-19',
      startUtc:'2027-02-10T18:00:00.000Z',endUtc:'2027-02-20T00:00:00.000Z'
    }]
  });
  assert.equal(normalized.dashas[0].startUtc,'2027-02-01T00:00:00.000Z');
  assert.equal(normalized.dashas[0].endUtc,'2027-03-01T00:00:00.000Z');
  assert.equal(normalized.transits[0].startUtc,'2027-02-10T18:00:00.000Z');
  assert.equal(normalized.transits[0].endUtc,'2027-02-20T00:00:00.000Z');
});

test('V1 house.state values are preserved by the isolated V2 adapter',()=>{
  for(const state of ['support','pressure','mixed']){
    const adapted=adaptV1EvidenceForPredictionV2({
      positions:[],
      houses:[{house:10,lord:'Saturn',state}]
    });
    assert.equal(adapted.chart.houses.find(item=>item.number===10).polarity,state);
  }
  const missing=adaptV1EvidenceForPredictionV2({
    positions:[],
    houses:[{house:10,lord:'Saturn'}]
  });
  assert.equal(missing.chart.houses.find(item=>item.number===10).polarity,'neutral');
});
