import test from 'node:test';
import assert from 'node:assert/strict';
import { swissEphemerisFilesForDate } from '../public/horoscope/offline/vendor/smv-swisseph-local.mjs';

test('Swiss Ephemeris selects the correct pair and adjacent UTC-day coverage at range endpoints', () => {
  const cases = [
    ['0599-12-31', ['sepl_00.se1','semo_00.se1']],
    ['0600-01-01', ['sepl_06.se1','semo_06.se1','sepl_00.se1','semo_00.se1']],
    ['0600-01-02', ['sepl_06.se1','semo_06.se1']],
    ['1199-12-31', ['sepl_06.se1','semo_06.se1']],
    ['1200-01-01', ['sepl_12.se1','semo_12.se1']],
    ['1799-12-31', ['sepl_12.se1','semo_12.se1']],
    ['1800-01-01', ['sepl_18.se1','semo_18.se1']],
    ['2399-12-31', ['sepl_18.se1','semo_18.se1']],
    ['2400-01-01', ['sepl_24.se1','semo_24.se1']],
    ['2999-12-30', ['sepl_24.se1','semo_24.se1']],
    ['2999-12-31', ['sepl_24.se1','semo_24.se1','sepl_30.se1','semo_30.se1']],
    ['3000-01-01', ['sepl_30.se1','semo_30.se1']]
  ];
  for (const [date, expected] of cases) {
    assert.deepEqual(swissEphemerisFilesForDate(date), expected,
      date + ' must load every Swiss Ephemeris pair needed for the requested date');
  }
});

test('Swiss Ephemeris refuses dates outside the Calendar supported range', () => {
  assert.throws(() => swissEphemerisFilesForDate('0598-12-31'), RangeError);
  assert.throws(() => swissEphemerisFilesForDate('3001-01-01'), RangeError);
  assert.throws(() => swissEphemerisFilesForDate('1800-02-30'), RangeError);
  assert.throws(() => swissEphemerisFilesForDate('not-a-date'), RangeError);
});
