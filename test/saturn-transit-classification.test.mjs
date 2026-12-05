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
