import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SATURN_SPECIAL_HOUSES,
  classifySaturnTransitHouse,
  getSpecialSaturnJanmaRasis
} from '../public/horoscope/offline/saturn-transit.browser.mjs';

test('SMV supports only the six approved Saturn houses in the agreed order', () => {
  assert.deepEqual(SATURN_SPECIAL_HOUSES, [12, 1, 2, 4, 7, 8]);
});

test('each approved house maps to its intended Shani Gochar name', () => {
  assert.deepEqual(
    SATURN_SPECIAL_HOUSES.map(house => classifySaturnTransitHouse(house)?.key),
    ['vyaya', 'janma', 'paadha', 'arthashtama', 'kantaka', 'ashtama']
  );
  assert.equal(classifySaturnTransitHouse(7)?.tamil, 'கண்டகச் சனி');
});

test('no other house is classified as one of the six special periods', () => {
  for (const house of [3, 5, 6, 9, 10, 11]) {
    assert.equal(classifySaturnTransitHouse(house), null);
  }
});

test('affected Janma Rasis are derived correctly from Saturn transit sign', () => {
  const rows = getSpecialSaturnJanmaRasis(0);
  assert.deepEqual(rows.map(row => [row.house, row.janmaRasiIndex]), [
    [12, 1], [1, 0], [2, 11], [4, 9], [7, 6], [8, 5]
  ]);
});

test('invalid transit signs do not produce affected Janma Rasis', () => {
  assert.deepEqual(getSpecialSaturnJanmaRasis(-1), []);
  assert.deepEqual(getSpecialSaturnJanmaRasis(12), []);
});


test('HOROSCOPE distinguishes Saturn Mahadasha, Bhukti, and their simultaneous overlap', async () => {
  const { readFile } = await import('node:fs/promises');
  const horoscope = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const css = await readFile(new URL('../public/horoscope/horoscope.css', import.meta.url), 'utf8');
  assert.match(horoscope, /mahadasha:contains\(curMd\)&&isSaturnLord\(curMd\?\.lord\)\?/);
  assert.match(horoscope, /bhukti:contains\(curBi\)&&isSaturnLord\(curBi\?\.lord\)\?/);
  assert.match(horoscope, /const bothOverlap=Boolean\(classification&&mahadashaOverlap&&bhuktiOverlap&&hasDashaTransitOverlap\)/);
  assert.match(horoscope, /const overlapStartDate=/);
  assert.match(horoscope, /const overlapEndDate=/);
  assert.match(horoscope, /Dasha overlap:/);
  assert.match(horoscope, /கவனம் தேவை/);
  assert.match(horoscope, /அதிக கவனம் தேவை/);
  assert.match(horoscope, /வீடு, சொத்து, வாகனம்/);
  assert.match(horoscope, /திருமண வாழ்க்கை, துணைவர்/);
  assert.match(css, /\.smv-shani-gochara-horoscope\.is-dasha-both/);
});

test('Shani transit keeps Swiss Ephemeris search in the worker and avoids duplicate UI-thread fallback', async () => {
  const { readFile } = await import('node:fs/promises');
  const horoscope = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const worker = await readFile(new URL('../public/horoscope/saturn-transit-worker.mjs', import.meta.url), 'utf8');
  const engine = await readFile(new URL('../public/horoscope/offline/saturn-transit.browser.mjs', import.meta.url), 'utf8');
  assert.match(worker, /import\('\.\/offline\/saturn-transit\.browser\.mjs/);
  assert.match(horoscope, /30000/);
  assert.doesNotMatch(horoscope, /calculateOnMainThread/);
  assert.match(engine, /const SEARCH_STEP_MS = 10 \* DAY_MS/);
  assert.match(engine, /sweForDate\(date\)/);
});


test('HOROSCOPE timeline contains six completed periods, the current period, and six upcoming periods', () => {
  const { assembleSaturnTransitPeriods } = require('../public/horoscope/offline/saturn-transit.browser.mjs');
  const pastBoundaries=[100,200,300,400,500,600,700];
  const pastSigns=[11,10,9,8,7,6,5];
  const futureBoundaries=[800,900,1000,1100,1200,1300,1400];
  const futureSigns=[11,0,1,2,3,4,5];
  const periods=assembleSaturnTransitPeriods({
    pastBoundaries,pastSigns,futureBoundaries,futureSigns,janmaRasiIndex:11
  });
  assert.equal(periods.length,13);
  assert.equal(periods.filter(item=>item.isCurrent).length,1);
  assert.equal(periods[6].isCurrent,true);
  assert.equal(periods[6].rasiIndex,11);
  assert.equal(periods[6].houseFromMoon,1);
  assert.equal(periods[6].classification?.key,'janma');
  assert.deepEqual(periods.slice(0,6).map(item=>item.isCurrent),Array(6).fill(false));
  assert.deepEqual(periods.slice(7).map(item=>item.isCurrent),Array(6).fill(false));
});

test('HOROSCOPE Shani calculation reuses the page Swiss provider and does not start a second Worker', async () => {
  const { readFile } = await import('node:fs/promises');
  const horoscope = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const transit = await readFile(new URL('../public/horoscope/offline/saturn-transit.browser.mjs', import.meta.url), 'utf8');
  const serviceWorker = await readFile(new URL('../public/horoscope/sw.js', import.meta.url), 'utf8');
  assert.match(horoscope, /import\('\.\/offline\/saturn-transit\.browser\.mjs\?v=20261206-shani-timeline-v1'\)/);
  assert.doesNotMatch(horoscope, /new Worker\\(new URL\\('\\.\\/saturn-transit-worker/);
  assert.doesNotMatch(horoscope, /watchdog=setTimeout/);
  assert.match(transit, /import \\{ getSwe, C \\} from '\\.\\/wasm-provider\\.mjs'/);
  assert.match(transit, /periods:timeline/);
  assert.match(serviceWorker, /saturn-transit\\.browser\\.mjs\\?v=20261206-shani-timeline-v1/);
});

