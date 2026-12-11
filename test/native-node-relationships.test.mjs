import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyNativeNodeRelationships,
  classifyNativeNodeRelationship
} from '../public/horoscope/native-node-relationships.mjs';

const signs = [
  ['மேஷம்', 0, 'பகை', 'நட்பு'],
  ['ரிஷபம்', 30, 'நட்பு', 'நட்பு'],
  ['மிதுனம்', 60, 'நடுநிலை', 'நடுநிலை'],
  ['கடகம்', 90, 'பகை', 'பகை'],
  ['சிம்மம்', 120, 'பகை', 'பகை'],
  ['கன்னி', 150, 'நடுநிலை', 'நடுநிலை'],
  ['துலாம்', 180, 'நட்பு', 'நட்பு'],
  ['விருச்சிகம்', 210, 'பகை', 'நட்பு'],
  ['தனுசு', 240, 'நட்பு', 'நடுநிலை'],
  ['மகரம்', 270, 'நட்பு', 'நட்பு'],
  ['கும்பம்', 300, 'நட்பு', 'நட்பு'],
  ['மீனம்', 330, 'நட்பு', 'நடுநிலை']
];

test('Native HOROSCOPE classifies Rahu and Ketu in all 12 signs', () => {
  for (const [sign, longitude, rahu, ketu] of signs) {
    assert.equal(classifyNativeNodeRelationship('ராகு', longitude), rahu, 'Rahu in ' + sign);
    assert.equal(classifyNativeNodeRelationship('கேது', longitude), ketu, 'Ketu in ' + sign);
  }
});

test('native screenshot placements classify Rahu in Leo as enemy and Ketu in Taurus as friend', () => {
  assert.equal(classifyNativeNodeRelationship('ராகு', 139.84), 'பகை');
  assert.equal(classifyNativeNodeRelationship('கேது', 40.16), 'நட்பு');
});

test('native node classification normalizes wraparound and rejects invalid/non-node inputs', () => {
  assert.equal(classifyNativeNodeRelationship('ராகு', 360), 'பகை');
  assert.equal(classifyNativeNodeRelationship('ராகு', -240), 'பகை');
  assert.equal(classifyNativeNodeRelationship('கேது', 390), 'நட்பு');
  assert.equal(classifyNativeNodeRelationship('சூரியன்', 120), null);
  assert.equal(classifyNativeNodeRelationship('ராகு', null), null);
  assert.equal(classifyNativeNodeRelationship('கேது', Number.NaN), null);
});

test('native report patch preserves existing planet strength data and leaves other planets unchanged', () => {
  const chart = {
    planets: [
      {name: 'ராகு', longitude: 139.84, strength: {dignity: 'நடுநிலை', combustion: false}},
      {name: 'கேது', longitude: 40.16, strength: {dignity: 'நடுநிலை', retrograde: true}},
      {name: 'சூரியன்', longitude: 120, strength: {relationship: 'சுய ராசி'}}
    ]
  };
  const returned = applyNativeNodeRelationships(chart);
  assert.equal(returned, chart);
  assert.deepEqual(chart.planets[0].strength, {dignity: 'நடுநிலை', combustion: false, relationship: 'பகை'});
  assert.deepEqual(chart.planets[1].strength, {dignity: 'நடுநிலை', retrograde: true, relationship: 'நட்பு'});
  assert.deepEqual(chart.planets[2].strength, {relationship: 'சுய ராசி'});
});
