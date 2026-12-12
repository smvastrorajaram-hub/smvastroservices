import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDay,
  isPushkaraNavamsa
} from '../public/horoscope/calendar-muhurta-engine.mjs';
import {muhurtaTimestampFromLocal} from '../public/horoscope/calendar-muhurta-day.mjs';

const MINUTE = 60000;
const endTs = 60 * MINUTE;

function context({ moonSign = 0, lagna = 0, pushkara = false, tamilMonth = 0, venusRetrograde = false } = {}) {
  return {
    date: '2026-12-03',
    weekday: 4,
    tamilMonth,
    sunriseTs: 0,
    sunsetTs: endTs,
    nextSunriseTs: endTs,
    noonTs: endTs / 2,
    maskStartTs: 0,
    maskEndDayTs: endTs,
    maskEndNightTs: endTs,
    mruta: [],
    ardraDays: null,
    twoTithiTwoNak: false,
    bad: [],
    soolam: '',
    cells: [{
      startTs: 0,
      endTs,
      tithi: 2,
      nak: 1,
      yoga: 1,
      karana: 1,
      lagna,
      signs: [0, moonSign, 2, 3, 4, 5, 6, 7, 8],
      asta: { mars: false, mercury: false, jupiter: false, venus: false, saturn: false },
      pushkaraNavamsa: pushkara,
      venusRetrograde
    }]
  };
}

function rule({
  id = 'vivaham',
  lagna = 0,
  janmaStarCaution = false,
  janmaStarBlocks = false,
  eldestAaniCaution = false,
  venusVakra = false
} = {}) {
  return {
    id,
    nakMap: new Map([[1, 'U']]),
    tithiMap: new Map([[2, 'U']]),
    lagnaMode: 'list',
    lagnaMap: new Map([[lagna, 'U']]),
    mrutaExempt: true,
    janmaStarCaution,
    janmaStarBlocks,
    eldestAaniCaution,
    venusVakra
  };
}

function marriageProfile(overrides = {}) {
  return {
    scope: 'vivaham',
    rasis: [0, 1],
    lagnas: [2, 3],
    stars: [1, 2],
    eldestStars: [],
    eldest: false,
    ...overrides
  };
}

test('Muhurtham local timestamp accepts Swiss Ephemeris HH:MM:SS and Panchang HH:MM', () => {
  assert.equal(
    muhurtaTimestampFromLocal('2026-12-03', '06:08:09', 330),
    Date.parse('2026-12-03T00:38:09Z')
  );
  assert.equal(
    muhurtaTimestampFromLocal('2026-12-03', '06:08', 330),
    Date.parse('2026-12-03T00:38:00Z')
  );
  assert.equal(
    muhurtaTimestampFromLocal('2026-12-03', '06:08:09.500', 330),
    Date.parse('2026-12-03T00:38:09.500Z')
  );
  assert.equal(
    muhurtaTimestampFromLocal('2026-12-03', '06:08:09', -330),
    Date.parse('2026-12-03T11:38:09Z')
  );
  assert.throws(() => muhurtaTimestampFromLocal('2026-02-30', '06:08:09', 330));
  assert.throws(() => muhurtaTimestampFromLocal('2026-12-03', '24:08:09', 330));
});

test('Pushkara Navamsa uses the correct element-specific navamsa positions', () => {
  assert.equal(isPushkaraNavamsa(0, 20), true);       // Aries: 7th
  assert.equal(isPushkaraNavamsa(0, 23.34), false);
  assert.equal(isPushkaraNavamsa(0, 26.666667), true); // Aries: 9th
  assert.equal(isPushkaraNavamsa(1, 6.666667), true);  // Taurus: 3rd
  assert.equal(isPushkaraNavamsa(1, 10), false);
  assert.equal(isPushkaraNavamsa(2, 16.666667), true); // Gemini: 6th
  assert.equal(isPushkaraNavamsa(2, 20), false);
  assert.equal(isPushkaraNavamsa(3, 0), true);         // Cancer: 1st
  assert.equal(isPushkaraNavamsa(3, 3.34), false);
  assert.equal(isPushkaraNavamsa(3, 6.666667), true);  // Cancer: 3rd
  assert.equal(isPushkaraNavamsa(12, 0), false);
});

test('Pushkara Navamsa is attached only to windows in a Pushkara cell', () => {
  const baseline = evaluateDay(context({ pushkara: false }), null, [rule()])[0];
  const pushkara = evaluateDay(context({ pushkara: true }), null, [rule()])[0];
  assert.equal(baseline.windows.length, 1);
  assert.equal(baseline.windows[0].tags.some(tag => tag.code === 'pushkaraNavamsa'), false);
  assert.equal(pushkara.windows.length, 1);
  assert.equal(pushkara.windows[0].tags.some(tag => tag.code === 'pushkaraNavamsa'), true);
});

test('marriage windows exclude Moon in the eighth Rasi from either partner', () => {
  const ctx = context({ moonSign: 7 });
  const noProfile = evaluateDay(ctx, null, [rule()])[0];
  const withProfile = evaluateDay(ctx, marriageProfile({ rasis: [0] }), [rule()])[0];
  assert.equal(noProfile.windows.length, 1);
  assert.equal(withProfile.windows.length, 0);
  assert.equal(withProfile.reasons.some(item => item.code === 'janmaRasiChandrashtama'), true);
});

test('marriage windows exclude Lagna in the eighth from either partner Janma Lagna', () => {
  const ctx = context({ lagna: 7 });
  const matchingRule = rule({ lagna: 7 });
  const result = evaluateDay(ctx, marriageProfile({ lagnas: [0] }), [matchingRule])[0];
  assert.equal(result.windows.length, 0);
  assert.equal(result.reasons.some(item => item.code === 'janmaLagnaAshtama'), true);
});

test('marriage Janma Nakshatra caution applies only to an eldest bride or groom', () => {
  const ctx = context();
  const marriageRule = rule({ janmaStarCaution: true });
  const nonEldest = evaluateDay(ctx, marriageProfile({ stars: [1], eldestStars: [] }), [marriageRule])[0];
  const eldest = evaluateDay(ctx, marriageProfile({ stars: [1], eldestStars: [1], eldest: true }), [marriageRule])[0];
  assert.equal(nonEldest.windows.length, 1);
  assert.equal(eldest.windows.length, 0);
});

test('wedding birth stars do not accidentally filter unrelated Janma-star rules', () => {
  const ctx = context();
  const unrelated = rule({ id: 'vidhai', janmaStarBlocks: true });
  const result = evaluateDay(ctx, marriageProfile({ stars: [1, 2] }), [unrelated])[0];
  assert.equal(result.windows.length, 1);
});


test('Griha Pravesam excludes the whole Venus-retrograde interval, but allows direct motion', () => {
  const grihaPravesamRule = rule({ id: 'grihaPravesam', venusVakra: true });
  const direct = evaluateDay(context({ venusRetrograde: false }), null, [grihaPravesamRule])[0];
  const retrograde = evaluateDay(context({ venusRetrograde: true }), null, [grihaPravesamRule])[0];
  assert.equal(direct.windows.length, 1);
  assert.equal(retrograde.windows.length, 0);
  assert.equal(retrograde.reasons.some(item => item.code === 'venusRetrograde'), true);
});

test('Griha Pravesam is not classified if Swiss Venus motion state is unavailable', () => {
  const ctx = context();
  delete ctx.cells[0].venusRetrograde;
  const result = evaluateDay(ctx, null, [rule({ id: 'grihaPravesam', venusVakra: true })])[0];
  assert.equal(result.windows.length, 0);
  assert.equal(result.reasons.some(item => item.code === 'planetStateUnavailable'), true);
});

test('Aani restriction is applied only when the eldest-child condition is selected', () => {
  const ctx = context({ tamilMonth: 2 });
  const marriageRule = rule({ eldestAaniCaution: true });
  const nonEldest = evaluateDay(ctx, marriageProfile({ eldest: false }), [marriageRule])[0];
  const eldest = evaluateDay(ctx, marriageProfile({ eldest: true }), [marriageRule])[0];
  assert.equal(nonEldest.windows.length, 1);
  assert.equal(eldest.windows.length, 0);
  assert.equal(eldest.reasons.some(item => item.code === 'eldestAani'), true);
});


test('combustion-dependent Muhurtham rules are not classified outside the sourced Asta date range', () => {
  const ctx = context();
  ctx.astaDataAvailable = false;
  const combustionRule = { ...rule({ id: 'kumbabhishekam' }), gsAsta: true };
  const result = evaluateDay(ctx, null, [combustionRule])[0];
  assert.equal(result.status, 'not-classified');
  assert.deepEqual(result.reasons, [{ code: 'astaDataUnavailable' }]);
  assert.equal(result.windows.length, 0);

  const unrelated = evaluateDay(ctx, null, [rule({ id: 'vidyarambam' })])[0];
  assert.equal(unrelated.windows.length, 1,
    'Rules that do not depend on five-planet combustion data remain calculable.');
});

test('Veda-based Muhurtham does not treat missing Asta source data as a non-combustion state', () => {
  const ctx = context();
  ctx.astaDataAvailable = false;
  const vedaRule = { ...rule({ id: 'upanayanam' }), vedaNote: true };
  const result = evaluateDay(ctx, { scope: 'upanayanam', veda: 'sama' }, [vedaRule])[0];
  assert.equal(result.status, 'not-classified');
  assert.equal(result.reasons.some(item => item.code === 'astaDataUnavailable'), true);
  assert.equal(result.windows.length, 0);
});
