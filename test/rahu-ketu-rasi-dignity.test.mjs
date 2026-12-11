import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyNodeRasiDignity} from '../public/horoscope/offline/node-rasi-dignity.mjs';
import {
  applyNativeNodeRelationships,
  classifyNativeNodeRelationship
} from '../public/horoscope/native-node-relationships.mjs';

const signs = [
  ['மேஷம்', 0, 'பகை', 'நட்பு'],
  ['ரிஷபம்', 30, 'உச்சம்', 'நட்பு'],
  ['மிதுனம்', 60, 'மூலத்திரிகோணம்', 'நடுநிலை'],
  ['கடகம்', 90, 'பகை', 'பகை'],
  ['சிம்மம்', 120, 'பகை', 'பகை'],
  ['கன்னி', 150, 'நடுநிலை', 'நடுநிலை'],
  ['துலாம்', 180, 'நட்பு', 'நட்பு'],
  ['விருச்சிகம்', 210, 'பகை', 'உச்சம்'],
  ['தனுசு', 240, 'நட்பு', 'மூலத்திரிகோணம்'],
  ['மகரம்', 270, 'நட்பு', 'நட்பு'],
  ['கும்பம்', 300, 'ஆட்சி', 'நட்பு'],
  ['மீனம்', 330, 'நட்பு', 'நடுநிலை']
];

test('Rahu and Ketu have one primary Rasi dignity label across all 12 signs', () => {
  for (const [sign, longitude, rahu, ketu] of signs) {
    assert.equal(classifyNodeRasiDignity('ராகு', longitude).primaryStatus, rahu, 'Rahu in ' + sign);
    assert.equal(classifyNodeRasiDignity('கேது', longitude).primaryStatus, ketu, 'Ketu in ' + sign);
  }
});

test('Ketu in Scorpio is BPHS exalted and own, but the single displayed status is exaltation', () => {
  const status = classifyNodeRasiDignity('கேது', 229.84);
  assert.equal(status.exalted, true);
  assert.equal(status.ownSign, true);
  assert.equal(status.dignity, 'உச்ச ராசி');
  assert.equal(status.primaryStatus, 'உச்சம்');
});

test('Rahu in Taurus, Gemini and Aquarius receive exaltation, Moolatrikona and own-sign status', () => {
  assert.equal(classifyNodeRasiDignity('ராகு', 45).primaryStatus, 'உச்சம்');
  assert.equal(classifyNodeRasiDignity('ராகு', 75).primaryStatus, 'மூலத்திரிகோணம்');
  assert.equal(classifyNodeRasiDignity('ராகு', 315).primaryStatus, 'ஆட்சி');
});

test('node longitude wraparound and invalid inputs are handled safely', () => {
  assert.equal(classifyNodeRasiDignity('ராகு', 360).primaryStatus, 'பகை');
  assert.equal(classifyNodeRasiDignity('ராகு', -240).primaryStatus, 'பகை');
  assert.equal(classifyNodeRasiDignity('கேது', 390).primaryStatus, 'நட்பு');
  assert.equal(classifyNodeRasiDignity('சூரியன்', 120), null);
  assert.equal(classifyNodeRasiDignity('ராகு', null), null);
  assert.equal(classifyNodeRasiDignity('கேது', Number.NaN), null);
});

test('native adapter uses the same relationship and dignity fields without overwriting other planets', () => {
  const chart = {
    planets: [
      {name: 'ராகு', longitude: 315, strength: {combustion: false}},
      {name: 'கேது', longitude: 229.84, strength: {retrograde: true}},
      {name: 'சூரியன்', longitude: 120, strength: {relationship: 'சுய ராசி'}}
    ]
  };
  const returned = applyNativeNodeRelationships(chart);
  assert.equal(returned, chart);
  assert.equal(chart.planets[0].strength.dignity, 'சுய ராசி');
  assert.equal(chart.planets[0].strength.primaryStatus, 'ஆட்சி');
  assert.equal(chart.planets[0].strength.relationship, 'நட்பு');
  assert.equal(chart.planets[1].strength.dignity, 'உச்ச ராசி');
  assert.equal(chart.planets[1].strength.ownSign, true);
  assert.equal(chart.planets[1].strength.primaryStatus, 'உச்சம்');
  assert.equal(chart.planets[1].strength.relationship, 'பகை');
  assert.deepEqual(chart.planets[2].strength, {relationship: 'சுய ராசி'});
});

test('native and website node-relationship adapter agrees with the shared Rasi model', () => {
  for (const [sign, longitude, rahu, ketu] of signs) {
    assert.equal(classifyNativeNodeRelationship('ராகு', longitude), classifyNodeRasiDignity('ராகு', longitude).relationship, 'Rahu in '+sign);
    assert.equal(classifyNativeNodeRelationship('கேது', longitude), classifyNodeRasiDignity('கேது', longitude).relationship, 'Ketu in '+sign);
  }
});
