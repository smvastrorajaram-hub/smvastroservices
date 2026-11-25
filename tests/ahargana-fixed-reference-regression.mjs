import assert from 'node:assert/strict';
import { fixedReferenceAhargana, traditionalAharganaLords } from '../public/horoscope/offline/true-bphs-components.browser.mjs';

// Arithmetic guards only; these do not independently certify historical epoch provenance.
const cases = [
 ['1983-12-31',65142], ['1983-12-30',65141], ['1983-12-29',65140],
 ['1984-01-01',65143], ['1992-07-31',68277],
 ['2000-02-28',71045], ['2000-02-29',71046], ['2000-03-01',71047],
 ['2026-01-01',80484], ['2100-03-01',107571]
];
for (const [date, expected] of cases) {
 assert.equal(fixedReferenceAhargana(date), expected, date);
 assert.equal(traditionalAharganaLords(date).ahargana, expected, date+' lord result');
}
assert.throws(() => fixedReferenceAhargana('1983-02-29'), RangeError);
assert.throws(() => fixedReferenceAhargana('2026-13-01'), RangeError);
assert.throws(() => fixedReferenceAhargana('not-a-date'), RangeError);
console.log('Fixed-reference Ahargana arithmetic guards passed:', cases.length);
