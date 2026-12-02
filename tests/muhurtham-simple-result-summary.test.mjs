import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeMuhurthamWindows } from '../public/horoscope/muhurtham/simple-result-summary.mjs';

test('only final engine decisions become auspicious or inauspicious windows', () => {
  const result = summarizeMuhurthamWindows({
    timeWindows: [
      { start: '06:00', end: '07:00' },
      { start: '07:00', end: '08:00' },
      { start: '08:00', end: '09:00' },
      { start: '09:00', end: '10:00' }
    ],
    timeWindowEvaluations: [
      { eligible: true, status: 'eligible' },
      { eligible: false, status: 'rules-not-satisfied' },
      { eligible: null, status: 'source-verification-pending' },
      { eligible: null, status: 'source-rule-input-required' }
    ]
  });
  assert.deepEqual(result, {
    auspicious: [{ start: '06:00', end: '07:00' }],
    inauspicious: [{ start: '07:00', end: '08:00' }],
    unclassified: [
      { start: '08:00', end: '09:00' },
      { start: '09:00', end: '10:00' }
    ]
  });
});

test('partial source checks never become final auspicious or inauspicious results', () => {
  const result = summarizeMuhurthamWindows({
    timeWindows: [{ start: '10:00', end: '11:00' }],
    timeWindowEvaluations: [{
      eligible: null,
      status: 'source-verification-pending',
      sourceRuleEvaluations: [{
        status: 'partial-rule-subset-not-satisfied',
        reasons: [{ passed: false }]
      }]
    }]
  });
  assert.equal(result.auspicious.length, 0);
  assert.equal(result.inauspicious.length, 0);
  assert.equal(result.unclassified.length, 1);
});
