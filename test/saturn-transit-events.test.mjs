import test from 'node:test';
import assert from 'node:assert/strict';
import { C } from '../public/horoscope/offline/wasm-provider.mjs';
import { calculateSaturnTransitEvents } from '../public/horoscope/offline/saturn-transit-events.browser.mjs';

const DAY = 86_400_000;

test('Saturn event calculator uses shared SWIEPH/Lahiri provider and BPHS 92.2 15-degree Asta orb', async () => {
  globalThis.__SMV_CREATE_SWEPH_WASM__ = async () => ({
    setSiderealLahiri() {},
    siderealSpeedFlags() { return 0; },
    ayanamsa() { return 0; },
    houses() { return {}; },
    housesTropical() { return {}; },
    utcToJd(y, m, d, h, min, s) {
      return { et: Date.UTC(y, m - 1, d, h, min, s) / 86400000 + 2440587.5 };
    },
    async ensureEphemerisFilesForDate() {},
    calc(jd, body) {
      return {
        longitude: body === C.SATURN ? 210 : 180,
        speed: body === C.SATURN ? 0.02 : 0,
        retFlag: 2
      };
    }
  });
  const start = Date.UTC(2026, 0, 1);
  const result = await calculateSaturnTransitEvents({ startTimestamp: start, endTimestamp: start + DAY });
  assert.equal(result.available, true);
  assert.equal(result.engine, 'Swiss Ephemeris SWIEPH · Lahiri');
  assert.equal(result.astaOrbDegrees, 15);
  assert.ok(Math.abs(result.aticharaThresholdDegreesPerDay - 360 / (29.4571 * 365.2422)) < 1e-12);
  assert.deepEqual(result.events, []);
  assert.ok(result.current.timestamp >= start && result.current.timestamp <= start + DAY);
});

test('Saturn event calculator rejects invalid and out-of-range windows', async () => {
  await assert.rejects(
    calculateSaturnTransitEvents({ startTimestamp: 10, endTimestamp: 10 }),
    /கால எல்லை/
  );
  await assert.rejects(
    calculateSaturnTransitEvents({ startTimestamp: Date.UTC(599, 0, 1), endTimestamp: Date.UTC(599, 0, 2) }),
    /600–2999/
  );
});
