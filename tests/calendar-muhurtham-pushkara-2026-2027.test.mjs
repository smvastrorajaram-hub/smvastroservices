import test from 'node:test';
import assert from 'node:assert/strict';
import { classifySubhaMuhurtham } from '../public/horoscope/calendar-muhurta-classification.mjs';
import {
  getPushkaraMuhurtham,
  getPushkaraMuhurthamDates
} from '../public/horoscope/calendar-muhurtham-pushkara-2026-2027.mjs';

test('Pushkara PDF rows are exposed only for dates in the published Subha Muhurtham list', () => {
  const dates = getPushkaraMuhurthamDates();
  assert.equal(dates.length, 50);
  for (const date of dates) {
    assert.equal(classifySubhaMuhurtham({ date }).isSubhaMuhurtham, true, date);
    assert.ok(getPushkaraMuhurtham(date, true), date);
  }
});

test('Pushkara results are hidden for non-published dates and unsupported years', () => {
  assert.equal(getPushkaraMuhurtham('2026-05-19', true), null);
  assert.equal(getPushkaraMuhurtham('2027-04-12', true), null);
  assert.equal(getPushkaraMuhurtham('2026-04-20', false), null);
  assert.equal(getPushkaraMuhurtham('2028-04-20', true), null);\n  assert.equal(getPushkaraMuhurtham('2026-04-20', true).date, '2026-04-20');\n  assert.equal(getPushkaraMuhurtham('2026-04-20x', true), null);
});

test('source gaps and parenthesized Pushkara windows are preserved', () => {
  assert.equal(getPushkaraMuhurtham('2026-06-04', true).thaliTime, '07:55–08:07');
  assert.equal(getPushkaraMuhurtham('2026-06-24', true).thaliTime, '—');
  assert.equal(getPushkaraMuhurtham('2026-08-31', true).thaliTime, '(09:45–09:55)');
  assert.equal(getPushkaraMuhurtham('2026-11-29', true).thaliTime, '09:10–09:20');
  assert.equal(getPushkaraMuhurtham('2026-06-25', true).thaliTime, '(08:45–08:55)');
  assert.equal(getPushkaraMuhurtham('2027-02-08', true).thaliTime, '(07:04–07:14)');
});

test('the published time ranges remain separate and source-labelled', () => {
  const result = getPushkaraMuhurtham('2026-04-20', true);
  assert.equal(result.goodTime, '06:00–07:30');
  assert.equal(result.thaliTime, '07:00–07:10');
  assert.equal(result.source, 'MUHURTHAM PUSHKARA.pdf');
});
