import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyNodeRasiDignity} from '../public/horoscope/offline/node-rasi-dignity.mjs';
import {
  applyNativeNodeRelationships,
  classifyNativeNodeRelationship
} from '../public/horoscope/native-node-relationships.mjs';

const signs = [
  ['மேஷம்', 0, 'பகை', 'நட்பு'],
  ['ரிஷபம்', 30, 'உச்சம்', 'நீசம்'],
  ['மிதுனம்', 60, 'மூலத்திரிகோணம்', 'நடுநிலை'],
  ['கடகம்', 90, 'பகை', 'பகை'],
  ['சிம்மம்', 120, 'பகை', 'பகை'],
  ['கன்னி', 150, 'நடுநிலை', 'நடுநிலை'],
  ['துலாம்', 180, 'நட்பு', 'நட்பு'],
  ['விருச்சிகம்', 210, 'நீசம்', 'உச்சம்'],
  ['தனுசு', 240, 'நட்பு', 'மூலத்திரிகோணம்'],
  ['மகரம்', 270, 'நட்பு', 'நட்பு'],
  ['கும்பம்', 300, 'ஆட்சி', 'நட்பு'],
  ['மீனம்', 330, 'நட்பு', 'நடுநிலை']
];

test('BPHS-Santhanam primary dignity is consistent for both nodes in all twelve signs', () => {
  for (const [sign, longitude, rahu, ketu] of signs) {
    assert.equal(classifyNodeRasiDignity('ராகு', longitude).primaryStatus, rahu, 'Rahu in ' + sign);
    assert.equal(classifyNodeRasiDignity('கேது', longitude).primaryStatus, ketu, 'Ketu in ' + sign);
  }
});

test('node natural relationship is retained separately from the primary dignity', () => {
  const rahuExpected = ['பகை','நட்பு','நடுநிலை','பகை','பகை','நடுநிலை','நட்பு','பகை','நட்பு','நட்பு','நட்பு','நட்பு'];
  const ketuExpected = ['நட்பு','நட்பு','நடுநிலை','பகை','பகை','நடுநிலை','நட்பு','நட்பு','நடுநிலை','நட்பு','நட்பு','நடுநிலை'];
  for (let i = 0; i < 12; i++) {
    assert.equal(classifyNodeRasiDignity('ராகு', i * 30).relationship, rahuExpected[i], 'Rahu relationship in sign ' + i);
    assert.equal(classifyNodeRasiDignity('கேது', i * 30).relationship, ketuExpected[i], 'Ketu relationship in sign ' + i);
  }
});

test('Ketu in Scorpio retains both exalted and own-sign flags while displaying exaltation first', () => {
  const status = classifyNodeRasiDignity('கேது', 229.84);
  assert.equal(status.scheme, 'BPHS-Santhanam');
  assert.equal(status.exalted, true);
  assert.equal(status.debilitated, false);
  assert.equal(status.ownSign, true);
  assert.equal(status.dignity, 'உச்ச ராசி');
  assert.equal(status.primaryStatus, 'உச்சம்');
  assert.deepEqual(status.additionalStatuses, ['ஆட்சி']);
});

test('opposite-of-exaltation debilitation is explicit for both nodes', () => {
  const rahuScorpio = classifyNodeRasiDignity('ராகு', 229.84);
  const ketuTaurus = classifyNodeRasiDignity('கேது', 40.16);
  assert.equal(rahuScorpio.debilitated, true);
  assert.equal(rahuScorpio.primaryStatus, 'நீசம்');
  assert.equal(ketuTaurus.debilitated, true);
  assert.equal(ketuTaurus.primaryStatus, 'நீசம்');
  assert.equal(classifyNodeRasiDignity('ராகு', 45).primaryStatus, 'உச்சம்');
  assert.equal(classifyNodeRasiDignity('ராகு', 75).primaryStatus, 'மூலத்திரிகோணம்');
  assert.equal(classifyNodeRasiDignity('ராகு', 315).primaryStatus, 'ஆட்சி');
  assert.equal(classifyNodeRasiDignity('கேது', 255).primaryStatus, 'மூலத்திரிகோணம்');
});

test('native adapter copies the shared full dignity state without touching other planets', () => {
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
  assert.equal(chart.planets[0].strength.combustion, false);
  assert.equal(chart.planets[1].strength.dignity, 'உச்ச ராசி');
  assert.equal(chart.planets[1].strength.ownSign, true);
  assert.equal(chart.planets[1].strength.primaryStatus, 'உச்சம்');
  assert.equal(chart.planets[1].strength.relationship, 'நட்பு');
  assert.equal(chart.planets[1].strength.retrograde, true);
  assert.deepEqual(chart.planets[2].strength, {relationship: 'சுய ராசி'});
});

test('native relationship adapter and shared website model agree in every sign', () => {
  for (const [sign, longitude] of signs) {
    assert.equal(classifyNativeNodeRelationship('ராகு', longitude), classifyNodeRasiDignity('ராகு', longitude).relationship, 'Rahu in ' + sign);
    assert.equal(classifyNativeNodeRelationship('கேது', longitude), classifyNodeRasiDignity('கேது', longitude).relationship, 'Ketu in ' + sign);
  }
});

test('longitude wraparound and invalid inputs are handled safely', () => {
  assert.equal(classifyNodeRasiDignity('ராகு', 360).primaryStatus, 'பகை');
  assert.equal(classifyNodeRasiDignity('ராகு', -240).primaryStatus, 'பகை');
  assert.equal(classifyNodeRasiDignity('கேது', 390).primaryStatus, 'நீசம்');
  assert.equal(classifyNodeRasiDignity('சூரியன்', 120), null);
  assert.equal(classifyNodeRasiDignity('ராகு', null), null);
  assert.equal(classifyNodeRasiDignity('கேது', Number.NaN), null);
});
