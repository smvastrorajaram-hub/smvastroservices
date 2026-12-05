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


test('Shani Gochar UI keeps long classification labels separate from Rasi names', async () => {
  const { readFile } = await import('node:fs/promises');
  const calendarCss = await readFile(new URL('../public/horoscope/daily-calendar.css', import.meta.url), 'utf8');
  const horoscopeCss = await readFile(new URL('../public/horoscope/horoscope.css', import.meta.url), 'utf8');
  const calendarModule = await readFile(new URL('../public/horoscope/daily-calendar.mjs', import.meta.url), 'utf8');
  const horoscopeModule = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');

  assert.match(calendarCss, /#calShaniGocharaCard \.cal-shani-gochara-row\{\s*grid-template-columns:minmax\(0,1fr\)/);
  assert.match(horoscopeCss, /\.smv-shani-gochara-horoscope \.smv-shani-gochara-status strong\{\s*display:block/);
  assert.match(calendarModule, /card\.classList\.toggle\('is-english',!ta\(\)\)/);
  assert.match(horoscopeModule, /slot\.classList\.toggle\('is-english',language!=='ta'\)/);
  assert.match(calendarCss, /#calShaniGocharaCard\.is-english \.cal-shani-gochara-range\{\s*display:grid/);
  assert.match(horoscopeCss, /\.smv-shani-gochara-horoscope\.is-english \.smv-shani-gochara-period\{\s*display:grid/);
});


test('HOROSCOPE Shani calculation uses an isolated worker, not the full Calendar worker graph', async () => {
  const { readFile } = await import('node:fs/promises');
  const horoscope = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const worker = await readFile(new URL('../public/horoscope/saturn-transit-worker.mjs', import.meta.url), 'utf8');
  const serviceWorker = await readFile(new URL('../public/horoscope/sw.js', import.meta.url), 'utf8');

  assert.match(horoscope, /saturn-transit-worker\.mjs\?v=20261206-shani-worker-v1/);
  assert.match(horoscope, /summary\.after\(shaniSlot\)/);
  assert.match(horoscope, /calculateOnMainThread/);
  assert.match(horoscope, /watchdog=setTimeout/);
  assert.match(horoscope, /Saturn transit calculation timed out/);
  assert.doesNotMatch(horoscope, /calendar-worker-bootstrap\.mjs.*shani/i);
  assert.match(worker, /calculateSaturnTransitWindow/);
  assert.doesNotMatch(worker, /calendar-worker\.mjs|initializeSwissSolarEvents/);
  assert.match(serviceWorker, /'\.\/saturn-transit-worker\.mjs'/);
});
