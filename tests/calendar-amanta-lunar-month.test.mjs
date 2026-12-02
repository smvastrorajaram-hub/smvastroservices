import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAmantaLunarMonth, clearAmantaMonthCacheForTests } from '../public/horoscope/calendar-lunar-month.mjs';

const DAY = 86400000;
const epoch = Date.UTC(2026, 0, 1, 0, 0, 0);
const norm = value => ((value % 360) + 360) % 360;
function syntheticSunMoon({ sunAtEpoch = 170 } = {}) {
  return async ({ date, time }) => {
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm, ss = 0] = time.split(':').map(Number);
    const elapsedDays = (Date.UTC(y, m - 1, d, hh, mm, ss) - epoch) / DAY;
    const phase = norm(elapsedDays * 360 / 29.530589);
    const sunLongitude = norm(sunAtEpoch + elapsedDays * 0.98564736);
    return { sunLongitude, moonLongitude: norm(sunLongitude + phase) };
  };
}

test('Calendar Amanta month is bounded by exact new moons and assigned at local sunrise', async () => {
  clearAmantaMonthCacheForTests();
  const result = await calculateAmantaLunarMonth({
    date: '2026-01-15', sunrise: '06:00:00', latitude: 11.23, longitude: 78.88,
    utcOffsetMinutes: 330, calculateSunMoon: syntheticSunMoon()
  });
  assert.equal(result.convention, 'amanta');
  assert.equal(result.status, 'evaluated');
  assert.equal(result.monthEn, 'Ashwina');
  assert.equal(result.monthTa, 'ஆசுவீசம்');
  assert.equal(result.monthNumber, 7);
  assert.equal(result.startLocal.date, '2026-01-01');
  assert.equal(result.startLocal.time, '00:00:00');
  assert.ok(Date.parse(result.endLocal.date + 'T' + result.endLocal.time + 'Z') >
    Date.parse(result.startLocal.date + 'T' + result.startLocal.time + 'Z'));
  assert.equal(result.assignment, 'local-sunrise');
});

test('Calendar uses the distinct Tamil Chandramana name and ordinal for Kartika', async () => {
  clearAmantaMonthCacheForTests();
  const result = await calculateAmantaLunarMonth({
    date: '2026-01-15', sunrise: '06:00:00', latitude: 11.23, longitude: 78.88,
    utcOffsetMinutes: 330, calculateSunMoon: syntheticSunMoon({ sunAtEpoch: 200 })
  });
  assert.equal(result.status, 'evaluated');
  assert.equal(result.monthEn, 'Kartika');
  assert.equal(result.monthTa, 'கார்த்திகம்');
  assert.equal(result.monthNumber, 8);
});

test('Calendar labels a month with no solar ingress as Adhika, not an ordinary month', async () => {
  clearAmantaMonthCacheForTests();
  const result = await calculateAmantaLunarMonth({
    date: '2026-01-15', sunrise: '06:00:00', latitude: 12.23, longitude: 79.88,
    utcOffsetMinutes: 330, calculateSunMoon: syntheticSunMoon({ sunAtEpoch: 90 })
  });
  assert.equal(result.status, 'adhika-month');
  assert.equal(result.monthNumber, null);
  assert.equal(result.adhika, true);
  assert.match(result.monthEn, /^Adhika /);
});

test('Calendar Amanta month calculation accepts the advertised 600–2999 date range', async () => {
  clearAmantaMonthCacheForTests();
  for (const [date, lat] of [['0600-06-15', 13.23], ['2999-06-15', 14.23]]) {
    const result = await calculateAmantaLunarMonth({
      date, sunrise: '06:00:00', latitude: lat, longitude: 80.88,
      utcOffsetMinutes: 330, calculateSunMoon: syntheticSunMoon()
    });
    assert.equal(result.convention, 'amanta');
    assert.notEqual(result.status, 'invalid-date');
    assert.ok(result.startLocal?.date, 'a valid Amanta boundary must be returned in the supported range');
  }
});
