import assert from 'node:assert/strict';
import { selectSwissMeanCheshtaFrameModel } from '../public/horoscope/offline/swiss-mean-orbit-cheshta.browser.mjs';
const jd = (date) => Date.parse(date+'T00:00:00Z')/86400000+2440587.5;
for (const [date,expected] of [
 ['0600-01-01','OWEN_1990'],
 ['1798-12-31','OWEN_1990'],
 ['1799-01-01','IAU_1976'],
 ['2202-12-31','IAU_1976'],
 ['2203-01-01','OWEN_1990'],
 ['2999-12-31','OWEN_1990']
]) assert.equal(selectSwissMeanCheshtaFrameModel(jd(date)),expected,date);
console.log('Swiss mean Cheshta frame selection fixtures passed');
