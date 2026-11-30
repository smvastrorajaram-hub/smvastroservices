import assert from 'node:assert/strict';
import test from 'node:test';
import { tsFromLocal } from '../public/horoscope/calendar-muhurta-day.mjs';

test('Swiss solar HH:MM:SS timestamps retain their seconds when converted to UTC', () => {
  const actual = tsFromLocal('2026-12-08', '06:12:34', 330);
  const expected = Date.UTC(2026, 11, 8, 6, 12, 34) - 330 * 60_000;
  assert.equal(actual, expected);
});

test('existing HH:MM values remain supported with zero seconds', () => {
  const actual = tsFromLocal('2026-12-08', '12:34', 330);
  const expected = Date.UTC(2026, 11, 8, 12, 34, 0) - 330 * 60_000;
  assert.equal(actual, expected);
});

test('invalid local dates and clock values fail clearly instead of producing NaN timestamps', () => {
  assert.throws(() => tsFromLocal('2026-02-30', '06:12:34', 330), /date is invalid/i);
  assert.throws(() => tsFromLocal('2026-12-08', '24:00:00', 330), /date\/time/i);
  assert.throws(() => tsFromLocal('2026-12-08', '06:12:34', Number.NaN), /UTC offset/i);
});
