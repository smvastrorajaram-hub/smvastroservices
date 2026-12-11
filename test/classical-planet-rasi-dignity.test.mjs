import test from 'node:test';
import assert from 'node:assert/strict';
import {enrichPlanetaryStatesForTruePositions} from '../public/horoscope/offline/swiss_vedic.browser.mjs';

const PLANETS = ['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி'];
const SIGNS = ['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];

const EXPECTED_PRIMARY = {
  'சூரியன்': ['உச்சம்','பகை','சமம்','நட்பு','ஆட்சி','சமம்','நீசம்','நட்பு','நட்பு','பகை','பகை','நட்பு'],
  'சந்திரன்': ['சமம்','மூலத்திரிகோணம்','நட்பு','ஆட்சி','நட்பு','நட்பு','சமம்','நீசம்','சமம்','சமம்','சமம்','சமம்'],
  'செவ்வாய்': ['ஆட்சி','சமம்','பகை','நீசம்','நட்பு','பகை','சமம்','ஆட்சி','நட்பு','உச்சம்','சமம்','நட்பு'],
  'புதன்': ['சமம்','நட்பு','ஆட்சி','பகை','நட்பு','ஆட்சி','நட்பு','சமம்','சமம்','சமம்','சமம்','நீசம்'],
  'குரு': ['நட்பு','பகை','பகை','உச்சம்','நட்பு','பகை','பகை','நட்பு','ஆட்சி','நீசம்','சமம்','ஆட்சி'],
  'சுக்கிரன்': ['சமம்','ஆட்சி','நட்பு','பகை','பகை','நீசம்','ஆட்சி','சமம்','சமம்','நட்பு','நட்பு','உச்சம்'],
  'சனி': ['நீசம்','நட்பு','நட்பு','பகை','பகை','நட்பு','உச்சம்','பகை','சமம்','ஆட்சி','ஆட்சி','சமம்']
};

const EXPECTED_RELATIONSHIPS = {
  'சூரியன்': ['நட்பு','பகை','சமம்','நட்பு','ஆட்சி','சமம்','பகை','நட்பு','நட்பு','பகை','பகை','நட்பு'],
  'சந்திரன்': ['சமம்','சமம்','நட்பு','ஆட்சி','நட்பு','நட்பு','சமம்','சமம்','சமம்','சமம்','சமம்','சமம்'],
  'செவ்வாய்': ['ஆட்சி','சமம்','பகை','நட்பு','நட்பு','பகை','சமம்','ஆட்சி','நட்பு','சமம்','சமம்','நட்பு'],
  'புதன்': ['சமம்','நட்பு','ஆட்சி','பகை','நட்பு','ஆட்சி','நட்பு','சமம்','சமம்','சமம்','சமம்','சமம்'],
  'குரு': ['நட்பு','பகை','பகை','நட்பு','நட்பு','பகை','பகை','நட்பு','ஆட்சி','சமம்','சமம்','ஆட்சி'],
  'சுக்கிரன்': ['சமம்','ஆட்சி','நட்பு','பகை','பகை','நட்பு','ஆட்சி','சமம்','சமம்','நட்பு','நட்பு','சமம்'],
  'சனி': ['பகை','நட்பு','நட்பு','பகை','பகை','நட்பு','நட்பு','பகை','சமம்','ஆட்சி','ஆட்சி','சமம்']
};

function stateAt(planet, longitude) {
  return enrichPlanetaryStatesForTruePositions([{name:planet, longitude, speed:0}])[0].strength;
}

test('BPHS Ch. 3 seven-graha primary dignity labels match all twelve Rasis', () => {
  for (const planet of PLANETS) {
    for (let sign = 0; sign < 12; sign++) {
      const state = stateAt(planet, sign * 30 + 25);
      assert.equal(state.primaryStatus, EXPECTED_PRIMARY[planet][sign],
        planet + ' in ' + SIGNS[sign]);
    }
  }
});

test('BPHS natural friend, equal and enemy relations are retained separately', () => {
  for (const planet of PLANETS) {
    for (let sign = 0; sign < 12; sign++) {
      const state = stateAt(planet, sign * 30 + 25);
      assert.equal(state.relationship, EXPECTED_RELATIONSHIPS[planet][sign],
        planet + ' sign-lord relationship in ' + SIGNS[sign]);
    }
  }
});

test('Moon Taurus dignity changes from exaltation to Moolatrikona at 3 degrees', () => {
  const below = stateAt('சந்திரன்', 30 + 2.999999);
  const boundary = stateAt('சந்திரன்', 30 + 3);
  assert.equal(below.exalted, true);
  assert.equal(below.moolatrikona, false);
  assert.equal(below.primaryStatus, 'உச்சம்');
  assert.equal(boundary.exalted, false);
  assert.equal(boundary.moolatrikona, true);
  assert.equal(boundary.primaryStatus, 'மூலத்திரிகோணம்');
});

test('Mercury Virgo uses exaltation below 15, Moolatrikona 15–20 and own sign from 20', () => {
  const below = stateAt('புதன்', 150 + 14.999999);
  const moolaStart = stateAt('புதன்', 150 + 15);
  const moolaEnd = stateAt('புதன்', 150 + 19.999999);
  const ownStart = stateAt('புதன்', 150 + 20);
  assert.equal(below.exalted, true);
  assert.equal(below.primaryStatus, 'உச்சம்');
  assert.equal(moolaStart.exalted, false);
  assert.equal(moolaStart.moolatrikona, true);
  assert.equal(moolaStart.primaryStatus, 'மூலத்திரிகோணம்');
  assert.equal(moolaEnd.moolatrikona, true);
  assert.equal(ownStart.moolatrikona, false);
  assert.equal(ownStart.ownSign, true);
  assert.equal(ownStart.primaryStatus, 'ஆட்சி');
});

test('All seven Moolatrikona sign spans use the BPHS boundaries', () => {
  const cases = [
    ['சூரியன்', 4, 0, 20],
    ['சந்திரன்', 1, 3, 30],
    ['செவ்வாய்', 0, 0, 12],
    ['புதன்', 5, 15, 20],
    ['குரு', 8, 0, 10],
    ['சுக்கிரன்', 6, 0, 15],
    ['சனி', 10, 0, 20]
  ];
  for (const [planet, sign, start, end] of cases) {
    assert.equal(stateAt(planet, sign * 30 + start).moolatrikona, true,
      planet + ' Moolatrikona start');
    assert.equal(stateAt(planet, sign * 30 + (end - 0.000001)).moolatrikona, true,
      planet + ' Moolatrikona end');
    assert.equal(stateAt(planet, sign * 30 + end).moolatrikona, false,
      planet + ' Moolatrikona upper boundary');
  }
});

test('Current dignity vocabulary uses Samam and Aatchi, not the old neutral/own-sign labels', () => {
  const neutral = stateAt('சூரியன்', 60 + 25);
  const own = stateAt('சூரியன்', 120 + 25);
  assert.equal(neutral.dignity, 'சமம்');
  assert.equal(neutral.relationship, 'சமம்');
  assert.equal(own.dignity, 'ஆட்சி');
  assert.equal(own.relationship, 'ஆட்சி');
});
