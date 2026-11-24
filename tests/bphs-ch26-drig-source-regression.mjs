import assert from 'node:assert/strict';
import { drikBalaClassical } from '../public/horoscope/offline/true-bphs-components.browser.mjs';
import { bphsSputaDrishtiVirupa } from '../public/horoscope/offline/bphs-sputa-drishti.browser.mjs';

// Source basis: BPHS I, Chapter 26, printed p.257 and verse 11.
// The aspectual angle is measured from the aspector to the aspected graha:
// (aspected longitude - aspector longitude), normalized to 0..360 degrees.
// Chapter 26 also gives the generic 120..150-degree value and Jupiter's
// additional 30 Virupas for that interval.

const near=(actual,expected,label)=>{
  assert.ok(Number.isFinite(actual),label+' must be finite');
  assert.ok(Math.abs(actual-expected)<1e-9,
    label+': expected '+expected+', received '+actual);
};

// Independent book-derived angular points: at 135 degrees the ordinary
// value is 15; Jupiter's Chapter 26 special addition is 30 => 45 Virupas.
near(bphsSputaDrishtiVirupa(135,'குரு'),45,
  'BPHS Ch26 Jupiter aspect at 135 degrees');

// At 225 degrees the ordinary value is (300 - 225) / 2 = 37.5.
// It is outside the Jupiter 240..270-degree special interval.
near(bphsSputaDrishtiVirupa(225,'குரு'),37.5,
  'BPHS Ch26 Jupiter aspect at 225 degrees');

const atZeroExceptJupiter135=[
  {name:'சூரியன்',longitude:0},
  {name:'சந்திரன்',longitude:0},
  {name:'செவ்வாய்',longitude:0},
  {name:'புதன்',longitude:0},
  {name:'குரு',longitude:135},
  {name:'சுக்கிரன்',longitude:0},
  {name:'சனி',longitude:0}
];
// receiver (Mars) 0 - aspector (Jupiter) 135 = -135, wrapped to 225.
// BPHS geometry therefore gives 37.5; Ch27 v19 gives 1/4 + full Jupiter
// aspect: 37.5/4 + 37.5 = 46.875 Virupas.
near(drikBalaClassical('செவ்வாய்',atZeroExceptJupiter135),46.875,
  'BPHS Ch26 wrapped angle and Ch27 v19 net Drig Bala');

const at135ExceptJupiterZero=[
  {name:'சூரியன்',longitude:135},
  {name:'சந்திரன்',longitude:135},
  {name:'செவ்வாய்',longitude:135},
  {name:'புதன்',longitude:135},
  {name:'குரு',longitude:0},
  {name:'சுக்கிரன்',longitude:135},
  {name:'சனி',longitude:135}
];
// receiver (Mars) 135 - aspector (Jupiter) 0 = 135.
// The book value is 45; net Drig = 45/4 + 45 = 56.25 Virupas.
near(drikBalaClassical('செவ்வாய்',at135ExceptJupiterZero),56.25,
  'BPHS Ch26 direct angle and Ch27 v19 net Drig Bala');

console.log(JSON.stringify({
  pass:true,
  source:'BPHS I Chapter 26 printed p.257 and verse 11; Chapter 27 verse 19',
  checks:4,
  angleConvention:'aspected longitude - aspector longitude, normalized to 0..360',
  noExternalAstrologySourceUsed:true
}));
