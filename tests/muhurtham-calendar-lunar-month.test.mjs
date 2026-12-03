import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCalendarLunarMonthContext } from '../public/horoscope/muhurtham/existing-panchanga-adapter.mjs';

const SYNODIC_DAYS = 29.530588;
const EPOCH = Date.UTC(2026, 0, 10, 6, 0, 0);
const LOCATION = Object.freeze({ latitude: 11.2342, longitude: 78.8808 });

function syntheticSunMoon({ startSunLongitude, solarSpeed = 0.985647 }) {
  return async ({ date, time, lat, lon }) => {
    assert.equal(lat, LOCATION.latitude, 'lunar-month Sun/Moon samples must keep the selected latitude');
    assert.equal(lon, LOCATION.longitude, 'lunar-month Sun/Moon samples must keep the selected longitude');
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute, second] = time.split(':').map(Number);
    const timestamp = Date.UTC(year, month - 1, day, hour, minute, second || 0);
    const days = (timestamp - EPOCH) / 86400000;
    const phase = ((days / SYNODIC_DAYS * 360) % 360 + 360) % 360;
    const sunLongitude = ((startSunLongitude + days * solarSpeed) % 360 + 360) % 360;
    return { sunLongitude, moonLongitude: (sunLongitude + phase) % 360 };
  };
}

test('Calendar lunar month identifies amanta Chaitra from Pisces new-moon sign', async () => {
  const result = await calculateCalendarLunarMonthContext({
    date: '2026-01-20', sunrise: '06:00:00', ...LOCATION, utcOffsetMinutes: 0,
    calculateSunMoon: syntheticSunMoon({ startSunLongitude: 335 })
  });
  assert.equal(result.status, 'evaluated');
  assert.equal(result.convention, 'amanta');
  assert.equal(result.monthNumber, 1);
  assert.equal(result.adhika, false);
  assert.equal(result.kshaya, false);
});

test('Calendar lunar month keeps adhika month explicit instead of assigning a regular month', async () => {
  const result = await calculateCalendarLunarMonthContext({
    date: '2026-01-20', sunrise: '06:00:00', ...LOCATION, utcOffsetMinutes: 0,
    calculateSunMoon: syntheticSunMoon({ startSunLongitude: 240 })
  });
  assert.equal(result.status, 'adhika-month');
  assert.equal(result.monthNumber, null);
  assert.equal(result.adhika, true);
});

test('Calendar lunar month keeps a two-ingress kshaya month unnumbered', async () => {
  const result = await calculateCalendarLunarMonthContext({
    date: '2026-01-20', sunrise: '06:00:00', ...LOCATION, utcOffsetMinutes: 0,
    calculateSunMoon: syntheticSunMoon({ startSunLongitude: 29.8, solarSpeed: 1.03 })
  });
  assert.equal(result.status, 'kshaya-or-irregular-month');
  assert.equal(result.monthNumber, null);
  assert.equal(result.kshaya, true);
});
