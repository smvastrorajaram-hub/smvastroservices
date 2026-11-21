import '../tests/helpers/naelos-node-fetch-bridge.mjs';
/**
 * Regression: the ENGLISH life-prediction report must contain no Tamil script.
 * Real chart path: offline-engine.full() -> D1 life engines -> 15-year Dasha/Transit
 * narrative -> rendered HTML. Names/places typed by the user are not part of this
 * section, so any character in U+0B80-U+0BFF here is a language leak.
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {full} from '../public/horoscope/offline/offline-engine.mjs';
import * as Y15 from '../public/horoscope/d1-15-year-reading.mjs';

for (const f of ['horoscope-life-engine.js','horoscope-judgement-engine.js','integrated.js','d1-time-reading.js','prediction-synthesis.js'])
  vm.runInThisContext(fs.readFileSync(new URL('../public/horoscope/'+f, import.meta.url), 'utf8'), {filename: f});
const V = globalThis.SMVD1IntegratedV303;
assert.equal(typeof V?.build, 'function', 'integrated builder is loaded');

const TAMIL = /[\u0B80-\u0BFF]/;
const COUNT = Number(process.env.CHARTS || 6);
let lines = 0;
for (let i = 0; i < COUNT; i++) {
  const date = new Date(Date.parse('1975-03-01T00:00:00Z') + i * 1900 * 86400000).toISOString().slice(0, 10);
  const input = {
    name: 'EN-LEAK-' + i, date,
    time: String((3 + i * 5) % 24).padStart(2, '0') + ':' + String((11 + i * 13) % 60).padStart(2, '0'),
    lat: 11.23333, lon: 78.88333, latitude: 11.23333, longitude: 78.88333,
    utcOffsetMinutes: 330, timezone: 'Asia/Kolkata', referenceDate: '2026-11-22', language: 'en'
  };
  const res = await full(input);
  const base15 = await Y15.build15Year(res, {...input}, {lang: 'ta'});
  const timeline = JSON.parse(JSON.stringify(Y15.translate15Year(res, base15, 'en')));
  const html = V.html(V.build(JSON.parse(JSON.stringify(res)), 'en', {}, timeline));
  const text = html.replace(/<[^>]+>/g, '\n').split('\n').map(x => x.trim()).filter(Boolean);
  assert.ok(text.length > 100, 'English report rendered for ' + date);
  const bad = text.filter(t => TAMIL.test(t));
  assert.deepEqual(bad.slice(0, 3), [], 'English report for ' + date + ' contains Tamil text');
  lines += text.length;
}
console.log('english-report-no-tamil-regression PASS: ' + COUNT + ' real charts, ' + lines + ' text lines, 0 Tamil characters');
