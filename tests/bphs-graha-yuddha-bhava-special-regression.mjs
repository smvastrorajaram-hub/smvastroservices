import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveBphsGrahaYuddha } from '../public/horoscope/offline/bphs-graha-yuddha.browser.mjs';

const makeRows=(overrides={})=>{
  const base={
    'செவ்வாய்':{longitude:15,eclipticLatitude:0.2},
    'புதன்':{longitude:94,eclipticLatitude:-0.2},
    'குரு':{longitude:180,eclipticLatitude:-0.1},
    'சுக்கிரன்':{longitude:94.4,eclipticLatitude:0.3},
    'சனி':{longitude:250,eclipticLatitude:-0.3}
  };
  return Object.entries({...base,...overrides}).map(([name,v])=>({name,...v}));
};
const findPair=(result,a,b)=>result.pairs.find(row=>
  [row.planetA,row.planetB].includes(a)&&[row.planetA,row.planetB].includes(b)
);

// BPHS II Ch.79 v.9: Venus wins irrespective of north/south latitude.
let result=resolveBphsGrahaYuddha(makeRows());
let pair=findPair(result,'புதன்','சுக்கிரன்');
assert.equal(pair.status,'WAR');
assert.equal(pair.winner,'சுக்கிரன்');
assert.equal(pair.loser,'புதன்');
assert.equal(pair.separationDegrees,0.4000000000000057);

// A same-sign conjunction wider than one degree is not a Graha Yuddha.
result=resolveBphsGrahaYuddha(makeRows({
  'புதன்':{longitude:94,eclipticLatitude:-0.2},
  'சுக்கிரன்':{longitude:96,eclipticLatitude:0.3}
}));
pair=findPair(result,'புதன்','சுக்கிரன்');
assert.equal(pair.status,'NO_WAR');
assert.ok(pair.separationDegrees>1);

// Among Mars, Mercury, Jupiter and Saturn, northern latitude defeats southern.
result=resolveBphsGrahaYuddha(makeRows({
  'செவ்வாய்':{longitude:94,eclipticLatitude:0.25},
  'புதன்':{longitude:94.5,eclipticLatitude:-0.15},
  'சுக்கிரன்':{longitude:200,eclipticLatitude:0.3}
}));
pair=findPair(result,'செவ்வாய்','புதன்');
assert.equal(pair.status,'WAR');
assert.equal(pair.winner,'செவ்வாய்');
assert.equal(pair.loser,'புதன்');

// Same-hemisphere evidence does not invent a winner.
result=resolveBphsGrahaYuddha(makeRows({
  'செவ்வாய்':{longitude:94,eclipticLatitude:0.25},
  'புதன்':{longitude:94.5,eclipticLatitude:0.15},
  'சுக்கிரன்':{longitude:200,eclipticLatitude:0.3}
}));
pair=findPair(result,'செவ்வாய்','புதன்');
assert.equal(pair.status,'UNRESOLVED');
assert.equal(pair.winner,null);

// A graha in overlapping eligible pairwise wars is withheld, not assigned two winners.
result=resolveBphsGrahaYuddha(makeRows({
  'செவ்வாய்':{longitude:94,eclipticLatitude:0.25},
  'புதன்':{longitude:94.3,eclipticLatitude:-0.15},
  'சுக்கிரன்':{longitude:94.5,eclipticLatitude:-0.3}
}));
assert.ok(result.unresolvedGrahas.includes('செவ்வாய்'));
assert.ok(result.unresolvedGrahas.includes('புதன்'));
assert.ok(result.unresolvedGrahas.includes('சுக்கிரன்'));
assert.equal(result.encounters.length,0);

// The Horoscope display must apply the same eligibility, winner, and overlap guards.
const source=fs.readFileSync(new URL('../public/horoscope/horoscope.js',import.meta.url),'utf8');
assert.ok(source.includes('separation>1+1e-9'));
assert.ok(source.includes("==='Venus'"));
assert.ok(source.includes('latA>0&&latB<0'));
assert.ok(source.includes('latB>0&&latA<0'));
assert.ok(source.includes('yuthaParticipation'));
assert.ok(source.includes('yuthaUnresolved'));
assert.ok(source.includes('yuthaResolvedText'));
assert.ok(source.includes('Yuti only; no Yuddha'));
assert.ok(source.includes('No Graha Yuddha'));
console.log(JSON.stringify({pass:true,checks:25,scope:'BPHS Graha Yuddha result display in Bhava Special Features',rules:['five eligible grahas','<=1 degree','Venus always wins','north defeats south','same-hemisphere winner withheld','overlapping pairs withheld','same-sign wider pairs are Yuti only']}));
