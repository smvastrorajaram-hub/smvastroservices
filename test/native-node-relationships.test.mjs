import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyNativeNodeRelationships,
  classifyNativeNodeRelationship
} from '../public/horoscope/native-node-relationships.mjs';

const relationships = [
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

test('Native adapter retains the Santhanam BPHS node natural relationships in all signs', () => {
  for (const [sign, longitude, rahu, ketu] of relationships) {
    assert.equal(classifyNativeNodeRelationship('ராகு', longitude), rahu, 'Rahu in ' + sign);
    assert.equal(classifyNativeNodeRelationship('கேது', longitude), ketu, 'Ketu in ' + sign);
  }
});

test('Native adapter preserves existing planetary strength fields and applies node dignities', () => {
  const chart = {
    planets: [
      {name: 'ராகு', longitude: 139.84, strength: {combustion: false}},
      {name: 'கேது', longitude: 40.16, strength: {retrograde: true}},
      {name: 'சூரியன்', longitude: 120, strength: {relationship: 'சுய ராசி'}}
    ]
  };
  const returned = applyNativeNodeRelationships(chart);
  assert.equal(returned, chart);
  assert.equal(chart.planets[0].strength.primaryStatus, 'நீசம்');
  assert.equal(chart.planets[0].strength.debilitated, true);
  assert.equal(chart.planets[0].strength.combustion, false);
  assert.equal(chart.planets[1].strength.primaryStatus, 'நீசம்');
  assert.equal(chart.planets[1].strength.debilitated, true);
  assert.equal(chart.planets[1].strength.retrograde, true);
  assert.deepEqual(chart.planets[2].strength, {relationship: 'சுய ராசி'});
});

test('invalid or non-node data is ignored safely', () => {
  assert.equal(classifyNativeNodeRelationship('சூரியன்', 120), null);
  assert.equal(classifyNativeNodeRelationship('ராகு', null), null);
  assert.equal(classifyNativeNodeRelationship('கேது', Number.NaN), null);
});
