import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const horoscope = readFileSync(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
const charts = readFileSync(new URL('../public/horoscope/chart-style.js', import.meta.url), 'utf8');

test('Bhava South chart shows only the Lagna marker in Bhava-I Madhya Rasi', () => {
  const start = horoscope.indexOf('const bhChart=result.querySelector(\'#bhavaChart\')');
  const end = horoscope.indexOf("const dashaTree=result.querySelector('#dashaTree')", start);
  assert.ok(start >= 0 && end > start, 'Bhava chart renderer is present');
  const block = horoscope.slice(start, end);
  assert.match(block, /si===bhavaSignByHouse\[1\]/);
  assert.match(block, /class="lagna">ல/);
  assert.doesNotMatch(block, /bhava-house-no|bhava-cusp|romanHouse|houseLabels/);
});

test('legacy saved South Bhava charts discard all house labels and restore one Madhya marker', () => {
  const start = charts.indexOf('function cleanSouthBhavaDisplay(chart)');
  const end = charts.indexOf('function render(chart,style)', start);
  assert.ok(start >= 0 && end > start, 'legacy Bhava display cleaner is present');
  const block = charts.slice(start, end);
  assert.match(block, /\.bhava-house-no,\.bhava-cusp,\.smv-v342-house-number/);
  assert.match(block, /rows\?\.\[1\]\?\.sign/);
  assert.match(block, /marker\.textContent='ல'/);
  assert.match(block, /cell\.insertBefore\(marker/);
});

test('North and East Bhava layouts show no numeric house/sign labels', () => {
  assert.match(charts, /const house=kind==='bhava'\?\(sign===bhavaSignByHouse\[1\]\?1:0\)/);
  assert.match(charts, /pointCell\(x,y,sign,house,from,style,kind,ta,planetEntries,''\)/);
  assert.match(charts, /\['d1','d9','transit'\]\.includes\(kind\)\)addNorthSignNumbers/);
  assert.doesNotMatch(charts, /\['d1','d9','transit','bhava'\]\.includes\(kind\)\)addNorthSignNumbers/);
});
