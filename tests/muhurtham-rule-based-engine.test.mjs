import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CEREMONY_TYPES, INITIAL_RULE_CATALOG, evaluateMuhurthamCandidate,
  evaluateMuhurthamRange, SUPPORTED_YEAR_MIN, SUPPORTED_YEAR_MAX
} from '../public/horoscope/muhurtham/rule-based-engine.mjs';

test('ceremony registry keeps each auspicious function in a separate rule set', () => {
  assert.ok(CEREMONY_TYPES.some(x => x.id === 'vivaha'));
  assert.ok(CEREMONY_TYPES.some(x => x.id === 'upanayana'));
  assert.notEqual(INITIAL_RULE_CATALOG.vivaha, INITIAL_RULE_CATALOG.annaprasana);
});

test('supports the declared 600–2999 date boundaries', () => {
  assert.equal(SUPPORTED_YEAR_MIN, 600);
  assert.equal(SUPPORTED_YEAR_MAX, 2999);
  const result = evaluateMuhurthamCandidate({
    date: '0600-01-01', ceremonyType: 'vivaha', panchanga: {}
  });
  assert.equal(result.status, 'source-verification-pending');
  assert.equal(result.year, 600);
});

test('rejects dates outside the supported range and malformed dates', () => {
  for (const date of ['0599-12-31', '3000-01-01', '2026-02-30', '26-01-01']) {
    const result = evaluateMuhurthamCandidate({
      date, ceremonyType: 'vivaha', panchanga: {}
    });
    assert.equal(result.available, false);
    assert.equal(result.eligible, null);
  }
});

test('does not claim eligibility while primary-text rule verification is pending', () => {
  const result = evaluateMuhurthamCandidate({
    date: '2026-11-11', ceremonyType: 'vivaha', panchanga: {
      tithi: 5, nakshatra: 10, weekday: 3
    }
  });
  assert.equal(result.eligible, null);
  assert.equal(result.status, 'source-verification-pending');
});

test('requires panchanga inputs and rejects unknown ceremony types', () => {
  assert.equal(evaluateMuhurthamCandidate({
    date: '2026-01-01', ceremonyType: 'vivaha'
  }).status, 'panchanga-input-required');
  assert.equal(evaluateMuhurthamCandidate({
    date: '2026-01-01', ceremonyType: 'not-a-ceremony', panchanga: {}
  }).status, 'unknown-ceremony-type');
});

test('range evaluation is deterministic and includes both endpoints', () => {
  const result = evaluateMuhurthamRange({
    startDate: '2026-01-01', endDate: '2026-01-03',
    ceremonyType: 'vivaha',
    getCandidate: () => ({ panchanga: {}, timeWindows: [] })
  });
  assert.deepEqual(result.map(x => x.date), [
    '2026-01-01', '2026-01-02', '2026-01-03'
  ]);
});

test('rejects reversed or out-of-range ranges and missing candidate provider', () => {
  assert.throws(() => evaluateMuhurthamRange({
    startDate: '2027-01-02', endDate: '2027-01-01',
    ceremonyType: 'vivaha', getCandidate: () => ({})
  }), RangeError);
  assert.throws(() => evaluateMuhurthamRange({
    startDate: '0599-01-01', endDate: '0600-01-01',
    ceremonyType: 'vivaha', getCandidate: () => ({})
  }), RangeError);
  assert.throws(() => evaluateMuhurthamRange({
    startDate: '2026-01-01', endDate: '2026-01-01',
    ceremonyType: 'vivaha'
  }), TypeError);
});
