import test from 'node:test';
import assert from 'node:assert/strict';
import { swissEphemerisFilesForDate } from '../public/horoscope/offline/vendor/smv-swisseph-local.mjs';

test('Swiss Ephemeris selects only the pair covering the requested 600-year period', () => {
  for (const [date, suffix] of [
    ['0001-01-01','00'], ['0599-12-31','00'],
    ['3000-01-01','30'], ['3599-12-31','30'],
    ['0600-01-01','06'], ['1199-12-31','06'],
    ['1200-01-01','12'], ['1799-12-31','12'],
    ['1800-01-01','18'], ['2399-12-31','18'],
    ['2400-01-01','24'], ['2999-12-31','24']
  ]) {
    assert.deepEqual(swissEphemerisFilesForDate(date), [
      'sepl_'+suffix+'.se1',
      'semo_'+suffix+'.se1'
    ], date+' must select the matching Swiss Ephemeris pair');
  }
});

test('Swiss Ephemeris refuses dates outside the Calendar supported range', () => {
  assert.throws(() => swissEphemerisFilesForDate('-001-12-31'), RangeError);
  assert.throws(() => swissEphemerisFilesForDate('3601-01-01'), RangeError);
  assert.throws(() => swissEphemerisFilesForDate('1800-02-30'), RangeError);
  assert.throws(() => swissEphemerisFilesForDate('not-a-date'), RangeError);
});
