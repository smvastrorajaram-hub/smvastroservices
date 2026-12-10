import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(
  new URL('../public/horoscope/horoscope.js', import.meta.url),
  'utf8'
);

test('Horoscope Predictions mounts only the 43-area Deep Engine output', () => {
  assert.doesNotMatch(source, /SMVD1IntegratedV303|SMVLifePredictionD1|build15Year|d1-15-year-reading\\.mjs|smvLongPending|__smvLongTimelineReady|smv-prediction-v2-report/);
  assert.match(source, /lifeSlot\\.replaceChildren\\(\\)/);
  assert.match(source, /window\\.SMVDeepUI\\?\\.mount\\?\\.\\(rootId,lang\\)/);
  assert.match(source, /V1 \\/ V2 \\/ 15-year/);
});
