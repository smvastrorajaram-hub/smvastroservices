import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  drikBalaClassical, sthanaClassical, traditionalAharganaLords,
  bphsHoraIndexFromSunriseInterval, pakshaBala
} from '../public/horoscope/offline/true-bphs-components.browser.mjs';
import { bphsSputaDrishtiVirupa } from '../public/horoscope/offline/bphs-sputa-drishti.browser.mjs';
import {
  bphsMeanLocalDateFromJdUt,
  bphsCheshtaFromOrbitalElements
} from '../public/horoscope/offline/bphs-swiss-solar-cheshta.browser.mjs';
import { BPHS_CHESHTA_INPUT_CONTRACT } from '../public/horoscope/offline/bphs-cheshta-input-audit.browser.mjs';
import { resolveBphsGrahaYuddha } from '../public/horoscope/offline/bphs-graha-yuddha.browser.mjs';
import { bphsGrahaYuddhaFromBaselines } from '../public/horoscope/offline/bphs-shadbala-rectification.browser.mjs';

// Source basis: BPHS I, Chapter 26, printed p.257 and verse 11.
// The aspectual angle follows the printed wrap instruction: when the aspected
// longitude is lower, add 360° to it before subtracting the aspector longitude.
// Chapter 26 also gives the generic 120..150-degree value and Jupiter's
// additional 30 Virupas for that interval.

const near=(actual,expected,label)=>{
  assert.ok(Number.isFinite(actual),label+' must be finite');
  assert.ok(Math.abs(actual-expected)<1e-9,
    label+': expected '+expected+', received '+actual);
};

// BPHS I Chapter 27 Kala Bala regression: weekday lords, 24 equal Horas,
// and the dark-half Moon's malefic conjunction with Mercury.
let kalaChecks=0;
const kalaEqual=(actual,expected,label)=>{
  assert.equal(actual,expected,label);kalaChecks++;
};
const kalaThrows=(fn,error,label)=>{
  assert.throws(fn,error,label);kalaChecks++;
};
const weekdayRows=[
  ['1984-06-01','சுக்கிரன்'], // Friday
  ['1984-06-02','சனி'],      // Saturday
  ['1984-06-03','சூரியன்'],  // Sunday
  ['1984-06-04','சந்திரன்'], // Monday
  ['1984-06-05','செவ்வாய்'], // Tuesday
  ['1984-06-06','புதன்'],    // Wednesday
  ['1984-06-07','குரு']      // Thursday
];
for(const [date,expectedLord] of weekdayRows){
  kalaEqual(traditionalAharganaLords(date).dinaLord,expectedLord,
    'BPHS weekday remainder maps '+date+' to the correct Vara lord');
}
const fridayOwners=traditionalAharganaLords('1984-06-01');
kalaEqual(fridayOwners.abdaLord,'குரு','BPHS Abda lord weekday-sequence remainder');
kalaEqual(fridayOwners.masaLord,'சுக்கிரன்','BPHS Masa lord weekday-sequence remainder');

const sunriseJd=2450000,nextSunriseJd=2450001;
for(const [hours,expectedIndex] of [[0,0],[6,6],[12,12],[16,16],[20,20],[23,23]]){
  kalaEqual(bphsHoraIndexFromSunriseInterval(
    sunriseJd+hours/24,sunriseJd,nextSunriseJd
  ),expectedIndex,'BPHS one-of-24 equal sunrise-to-sunrise Hora at hour '+hours);
}
// In a 16-hour day / 8-hour night, sunset is Hora 17's boundary (index 16),
// not the boundary between a separate 12-day-Hora and 12-night-Hora block.
kalaEqual(bphsHoraIndexFromSunriseInterval(
  sunriseJd+16/24+1e-8,sunriseJd,nextSunriseJd
),16,'BPHS equal Horas do not reset at the 16-hour sunset');
kalaThrows(()=>bphsHoraIndexFromSunriseInterval(sunriseJd-1e-6,sunriseJd,nextSunriseJd),
  RangeError,'Hora helper rejects an instant before the sunrise bound');
kalaThrows(()=>bphsHoraIndexFromSunriseInterval(nextSunriseJd,sunriseJd,nextSunriseJd),
  RangeError,'Hora helper rejects the exclusive next-sunrise boundary');

// BPHS mean-local date is longitude-adjusted UT, not the civil timezone date.
const utcJd=iso=>Date.parse(iso)/86400000+2440587.5;
kalaEqual(bphsMeanLocalDateFromJdUt(utcJd('2024-01-01T23:00:00Z'),30),
  '2024-01-02','Mean-local date crosses forward at east-longitude midnight');
kalaEqual(bphsMeanLocalDateFromJdUt(utcJd('2024-01-01T01:00:00Z'),-30),
  '2023-12-31','Mean-local date crosses backward at west-longitude midnight');
kalaEqual(bphsMeanLocalDateFromJdUt(utcJd('2024-01-01T19:00:00Z'),78.88),
  '2024-01-02','India longitude uses local mean date rather than UTC/civil date');
const engineSource=fs.readFileSync(new URL(
  '../public/horoscope/offline/true-bphs-swiss-engine.browser.mjs',import.meta.url
),'utf8');
assert.match(engineSource,/bphsHoraIndexFromSunriseInterval\(/,
  'TRUE BPHS engine uses the tested sunrise-to-sunrise Hora helper');kalaChecks++;
assert.doesNotMatch(engineSource,/dayHoraLength|nightHoraLength/,
  'TRUE BPHS engine no longer creates separate 12-day / 12-night Hora blocks');kalaChecks++;
assert.match(engineSource,/bphsMeanLocalDateFromJdUt\(lastRise\.jdUt,birth\.longitude\)/,
  'TRUE BPHS engine selects weekday ownership from mean-local date at preceding sunrise');kalaChecks++;
assert.match(engineSource,/BPHS Chapter 27 does not prescribe this Porphyry-to-Sripati cusp construction/,
  'Bhava cusp provenance is explicitly distinguished from BPHS-prescribed arithmetic');kalaChecks++;

// BPHS I Chapter 27 vv24–25: exactly three Cheshta inputs; no Mandocca input.
kalaEqual(BPHS_CHESHTA_INPUT_CONTRACT.requiredInputs.map(x=>x.key).join(','),
  'meanLongitude,trueLongitude,sheeghroccheya',
  'BPHS Cheshta input contract contains only Mean, True and Sheeghroccheya');
kalaEqual(BPHS_CHESHTA_INPUT_CONTRACT.mandocca.usedByCurrentFiveGrahaCheshtaInput,
  false,'Mandocca is not a separate Shadbala Cheshta input');
near(bphsCheshtaFromOrbitalElements(100,130,145).virupa,10,
  'BPHS Cheshta midpoint and Sheeghroccheya kendra divided by three');

const sunName='சூரியன்',moonName='சந்திரன்',mercuryName='புதன்';
const darkHalfConjunction=[
  {name:sunName,longitude:0},{name:moonName,longitude:210},
  {name:mercuryName,longitude:215}
];
kalaEqual(pakshaBala(mercuryName,0,210,darkHalfConjunction),10,
  'BPHS waning Moon joined with Mercury makes Mercury malefic');
kalaEqual(pakshaBala(mercuryName,0,210,[
  {name:sunName,longitude:0},{name:moonName,longitude:210},
  {name:mercuryName,longitude:240}
]),50,'Waning Moon in a different sign does not join Mercury');
kalaEqual(pakshaBala(mercuryName,0,150,[
  {name:sunName,longitude:0},{name:moonName,longitude:150},
  {name:mercuryName,longitude:155}
]),50,'Waxing Moon conjunction does not make Mercury malefic');
kalaEqual(pakshaBala(moonName,0,210,darkHalfConjunction),100,
  'Moon special double Paksha value remains unchanged');

// Independent book-derived angular points: at 135 degrees the ordinary
// value is 15; Jupiter's Chapter 26 special addition is 30 => 45 Virupas.
near(bphsSputaDrishtiVirupa(135,'குரு'),45,
  'BPHS Ch26 Jupiter aspect at 135 degrees');

// At 225 degrees the ordinary value is (300 - 225) / 2 = 37.5.
// It is outside the Jupiter 240..270-degree special interval.
near(bphsSputaDrishtiVirupa(225,'குரு'),37.5,
  'BPHS Ch26 Jupiter aspect at 225 degrees');

// BPHS I Chapter 27 printed p.266: male planets receive the first
// Drekkana quarter, female planets the second, and eunuch/neutral planets
// the third. Test the exact three source allocations independently.
const rasiPositions={
  'சூரியன்':0,'சந்திரன்':0,'செவ்வாய்':0,'புதன்':0,
  'குரு':0,'சுக்கிரன்':0,'சனி':0
};
assert.equal(sthanaClassical('சூரியன்',5,1,rasiPositions).drekkana,15,
  'BPHS Ch27 p.266: male Sun in first Drekkana gets 15 Virupas');
assert.equal(sthanaClassical('சந்திரன்',15,1,rasiPositions).drekkana,15,
  'BPHS Ch27 p.266: female Moon in second Drekkana gets 15 Virupas');
assert.equal(sthanaClassical('புதன்',25,1,rasiPositions).drekkana,15,
  'BPHS Ch27 p.266: neutral Mercury in third Drekkana gets 15 Virupas');

// BPHS I Chapter 26 printed p.257 explicitly prints Mars's second
// additional-aspect interval as 210°–249° (not 210°–240°).
near(bphsSputaDrishtiVirupa(245,'செவ்வாய்'),42.5,
  'BPHS Ch26 p.257 Mars second special interval at 245 degrees');
near(bphsSputaDrishtiVirupa(249,'செவ்வாய்'),40.5,
  'BPHS Ch26 p.257 Mars second special interval includes printed 249-degree limit');
near(bphsSputaDrishtiVirupa(249.0001,'செவ்வாய்'),25.49995,
  'BPHS Ch26 p.257 Mars second special interval ends after 249 degrees');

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

// BPHS II Chapter 79 verse 9: one-degree proximity, Venus always conquers,
// and north latitude conquers south latitude among the other four grahas.
// BPHS I Chapter 27 verse 20: use the difference between pre-war Shadbalas.
// These checks deliberately avoid any other astrological book/software.

const grahas=(overrides={})=>[
  {name:'செவ்வாய்',longitude:10,eclipticLatitude:0.2,bhava:1},
  {name:'புதன்',longitude:80,eclipticLatitude:-0.1,bhava:2},
  {name:'குரு',longitude:150,eclipticLatitude:0.3,bhava:3},
  {name:'சுக்கிரன்',longitude:220,eclipticLatitude:-0.4,bhava:4},
  {name:'சனி',longitude:290,eclipticLatitude:0.5,bhava:5}
].map(row=>({...row,...(overrides[row.name]||{})}));

const pair=(result,a,b)=>result.pairs.find(row=>
  [row.planetA,row.planetB].includes(a)&&[row.planetA,row.planetB].includes(b));

const venusWins=resolveBphsGrahaYuddha(grahas({
  'சுக்கிரன்':{longitude:10.5,eclipticLatitude:-0.8},
  'செவ்வாய்':{longitude:10,eclipticLatitude:0.8}
}));
assert.equal(pair(venusWins,'சுக்கிரன்','செவ்வாய்').status,'WAR',
  'BPHS Ch79 v9: Venus and Mars within one degree are at war');
assert.equal(pair(venusWins,'சுக்கிரன்','செவ்வாய்').winner,'சுக்கிரன்',
  'BPHS Ch79 v9: Venus wins irrespective of latitude');

const northWins=resolveBphsGrahaYuddha(grahas({
  'செவ்வாய்':{longitude:30, eclipticLatitude:0.3,bhava:1},
  'குரு':{longitude:30.5,eclipticLatitude:-0.2,bhava:9}
}));
assert.equal(pair(northWins,'செவ்வாய்','குரு').status,'WAR',
  'BPHS Ch79 v9: within one degree, even in different Bhavas');
assert.equal(pair(northWins,'செவ்வாய்','குரு').winner,'செவ்வாய்',
  'BPHS Ch79 v9: north latitude defeats south latitude');

const sameHemisphere=resolveBphsGrahaYuddha(grahas({
  'செவ்வாய்':{longitude:30,eclipticLatitude:0.1},
  'குரு':{longitude:30.5,eclipticLatitude:0.7}
}));
assert.equal(pair(sameHemisphere,'செவ்வாய்','குரு').status,'UNRESOLVED',
  'BPHS Ch79 v9 does not name a winner when both have north latitude');

const atZeroLatitude=resolveBphsGrahaYuddha(grahas({
  'செவ்வாய்':{longitude:30,eclipticLatitude:0},
  'குரு':{longitude:30.5,eclipticLatitude:-0.2}
}));
assert.equal(pair(atZeroLatitude,'செவ்வாய்','குரு').status,'UNRESOLVED',
  'BPHS Ch79 v9 does not classify zero latitude as north or south');

const tooFar=resolveBphsGrahaYuddha(grahas({
  'செவ்வாய்':{longitude:30},
  'குரு':{longitude:31.01}
}));
assert.equal(pair(tooFar,'செவ்வாய்','குரு').status,'NO_WAR',
  'BPHS Ch79 v9: more than one degree is not war');

const overlapping=resolveBphsGrahaYuddha(grahas({
  'செவ்வாய்':{longitude:40,eclipticLatitude:0.3},
  'புதன்':{longitude:40.2,eclipticLatitude:-0.2},
  'குரு':{longitude:40.4,eclipticLatitude:0.4}
}));
assert.ok(['செவ்வாய்','புதன்','குரு'].every(name=>
  overlapping.unresolvedGrahas.includes(name)),
  'Three-graha overlap is withheld where BPHS pairwise totals are under-specified');

const overlapWithAmbiguousPair=resolveBphsGrahaYuddha(grahas({
  'செவ்வாய்':{longitude:40,eclipticLatitude:0.2},
  'குரு':{longitude:40.4,eclipticLatitude:0.6},
  'புதன்':{longitude:40.7,eclipticLatitude:-0.2}
}));
assert.equal(pair(overlapWithAmbiguousPair,'செவ்வாய்','குரு').status,'UNRESOLVED',
  'An ambiguous adjacent war keeps its pair explicitly unresolved');
assert.equal(pair(overlapWithAmbiguousPair,'செவ்வாய்','புதன்').status,'UNRESOLVED',
  'A clear pair sharing a graha with an ambiguous pair is also withheld');
assert.equal(overlapWithAmbiguousPair.evaluatedPairs,10,
  'All ten five-graha pairs are represented exactly once');

const yuddhaMagnitude=bphsGrahaYuddhaFromBaselines(
  [{winner:'சுக்கிரன்',loser:'செவ்வாய்'}],
  {'சுக்கிரன்':420,'செவ்வாய்':300}
);
assert.equal(yuddhaMagnitude.virupaByPlanet['சுக்கிரன்'],120,
  'BPHS Ch27 v20 adds the absolute difference to the winner');
assert.equal(yuddhaMagnitude.virupaByPlanet['செவ்வாய்'],-120,
  'BPHS Ch27 v20 subtracts the same difference from the loser');
assert.equal(yuddhaMagnitude.winnerCriterion,'BPHS II Chapter 79 verse 9',
  'Yuddha winner provenance is BPHS only');

console.log(JSON.stringify({
  pass:true,
  source:'BPHS I Chapter 26 printed p.257 and verse 11; Chapter 27 verses 19–20; BPHS II Chapter 79 verse 9',
  checks:24,
  kalaBalaRegressionChecks:kalaChecks,
  angleConvention:'aspected longitude - aspector longitude, normalized to 0..360',
  noExternalAstrologySourceUsed:true
}));
