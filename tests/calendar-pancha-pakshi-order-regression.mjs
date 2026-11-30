import assert from 'node:assert/strict';
import test from 'node:test';
import { BIRD_ORDER, orderedBirdIntervalsAt } from '../public/horoscope/calendar-pancha-pakshi.mjs';

function modelFor(paksha, starts) {
  return {
    paksha,
    birds: starts.map((startTs, bird) => ({
      bird,
      periods: [{
        number: 0,
        startTs: 0,
        endTs: 300,
        activity: 0,
        sub: [{ activity: bird, startTs, endTs: 300 }]
      }]
    }))
  };
}

test('current Pancha Pakshi rows are ordered by sookshma start time, then Theipirai book order', () => {
  const model = modelFor('thei', [24, 6, 30, 6, 30]);
  const result = orderedBirdIntervalsAt(model, 100);
  assert.deepEqual(result.map(item => item.bird), [3, 1, 0, 4, 2]);
  assert.deepEqual(result.map(item => item.at.sub.startTs), [6, 6, 24, 30, 30]);
});

test('equal-time rows retain the Valarpirai printed book order', () => {
  const model = modelFor('valar', [10, 10, 10, 10, 10]);
  assert.deepEqual(
    orderedBirdIntervalsAt(model, 100).map(item => item.bird),
    BIRD_ORDER.valar
  );
});

test('ordering does not mutate the original five-bird model', () => {
  const model = modelFor('thei', [24, 6, 30, 6, 30]);
  const before = model.birds.map(row => row.bird);
  orderedBirdIntervalsAt(model, 100);
  assert.deepEqual(model.birds.map(row => row.bird), before);
});
