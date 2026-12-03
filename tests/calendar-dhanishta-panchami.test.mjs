import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DHANISHTA_PANCHAMI_DURATION_MONTHS,
  calculateDhanishtaPanchamiPeriod
} from '../public/horoscope/calendar-dhanishta-panchami.mjs';

test('PDF page 122 Dhanishta Panchami nakshatra durations are mapped correctly', () => {
  assert.deepEqual(DHANISHTA_PANCHAMI_DURATION_MONTHS, {
    3: 3, 4: 4, 5: 2, 7: 2, 12: 3, 14: 2, 16: 2, 21: 2,
    23: 6, 24: 6, 25: 6, 26: 6, 27: 6
  });
});

test('the selected death date and time start the listed calendar-month period', () => {
  const result = calculateDhanishtaPanchamiPeriod({
    nakshatraNumber: 23, date: '2026-12-03', time: '14:25:36'
  });
  assert.equal(result.applies, true);
  assert.equal(result.durationMonths, 6);
  assert.equal(result.startDate, '2026-12-03');
  assert.equal(result.startTime, '14:25:36');
  assert.equal(result.endDate, '2027-06-03');
  assert.equal(result.endTime, '14:25:36');
});

test('calendar-month arithmetic clamps month-end dates and leap days safely', () => {
  assert.equal(calculateDhanishtaPanchamiPeriod({
    nakshatraNumber: 23, date: '2024-08-31', time: '10:00'
  }).endDate, '2025-02-28');
  assert.equal(calculateDhanishtaPanchamiPeriod({
    nakshatraNumber: 4, date: '2023-10-31', time: '10:00'
  }).endDate, '2024-02-29');
});

test('unlisted nakshatras return a non-applicable result without inventing a period', () => {
  const result = calculateDhanishtaPanchamiPeriod({
    nakshatraNumber: 1, date: '2026-12-03', time: '12:00:00'
  });
  assert.equal(result.applies, false);
  assert.equal(result.durationMonths, null);
  assert.equal(result.endDate, null);
});
