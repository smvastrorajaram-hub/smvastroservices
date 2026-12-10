import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(
  new URL('../public/horoscope/horoscope.js', import.meta.url),
  'utf8'
);

test('Horoscope Predictions mounts only the 43-area Deep Engine output', () => {
  for (const token of [
    'SMVD1IntegratedV303',
    'SMVLifePredictionD1',
    'build15Year',
    'd1-15-year-reading.mjs',
    'smvLongPending',
    '__smvLongTimelineReady',
    'smv-prediction-v2-report'
  ]) assert.equal(source.includes(token), false, 'legacy Horoscope prediction reference: '+token);
  assert.ok(source.includes('lifeSlot.replaceChildren();'));
  assert.ok(source.includes('window.SMVDeepUI?.mount?.(rootId,lang)'));
  assert.ok(source.includes('43 Deep Engine life-event areas'));
});
