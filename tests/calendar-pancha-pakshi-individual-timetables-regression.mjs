import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPakshiDay } from '../public/horoscope/calendar-pancha-pakshi.mjs';

const MIN = 60_000;
const sunrise = Date.UTC(2026, 10, 29, 6, 16, 50);
const sunset = Date.UTC(2026, 10, 29, 17, 48, 27);
const nextSunrise = Date.UTC(2026, 10, 30, 6, 17, 20);
const model = buildPakshiDay({
  weekday: 0,
  paksha: 'thei',
  sunriseTs: sunrise,
  sunsetTs: sunset,
  nextSunriseTs: nextSunrise
});

const clock = minutes => new Date(sunset + minutes * MIN).toISOString().slice(11, 19);

test('Theipirai Sunday Night 5 uses a separate activity sequence and interval for every bird', () => {
  const expected = [
    { bird: 'Vulture', main: 'அரசு', activities: ['அரசு','ஊண்','துயில்','நடை','சாவு'], starts: [0,18,60,78,120] },
    { bird: 'Owl', main: 'சாவு', activities: ['சாவு','அரசு','ஊண்','துயில்','நடை'], starts: [0,24,42,84,102] },
    { bird: 'Crow', main: 'நடை', activities: ['நடை','சாவு','அரசு','ஊண்','துயில்'], starts: [0,42,66,84,126] },
    { bird: 'Cock', main: 'துயில்', activities: ['துயில்','நடை','சாவு','அரசு','ஊண்'], starts: [0,18,60,84,102] },
    { bird: 'Peacock', main: 'ஊண்', activities: ['ஊண்','துயில்','நடை','சாவு','அரசு'], starts: [0,42,60,102,126] }
  ];
  for (const item of expected) {
    const row = model.birds.find(x => x.bird === ({Vulture:0,Owl:1,Crow:2,Cock:3,Peacock:4})[item.bird]);
    const night5 = row.periods.find(p => p.period === 'night' && p.index === 4);
    assert.equal(night5.activity, item.main, item.bird + ' main activity');
    assert.deepEqual(night5.sub.map(s => s.activity), item.activities, item.bird + ' own sub-activity sequence');
    assert.deepEqual(
      night5.sub.map(s => Math.round((s.startTs - sunset) / MIN)),
      item.starts,
      item.bird + ' own sub-activity start offsets'
    );
    assert.equal(night5.sub.at(-1).endTs, nextSunrise, item.bird + ' final activity ends at next sunrise');
  }
});

test('Night 5 current activities at 05:39 have their own bird-specific start times', () => {
  const at = Date.UTC(2026, 10, 30, 5, 39, 0);
  const expected = [
    [0, 'சாவு', 120],
    [1, 'நடை', 102],
    [2, 'துயில்', 126],
    [3, 'ஊண்', 102],
    [4, 'அரசு', 126]
  ];
  for (const [bird, activity, startOffset] of expected) {
    const night5 = model.birds[bird].periods.find(p => p.period === 'night' && p.index === 4);
    const current = night5.sub.find(s => at >= s.startTs && at < s.endTs);
    assert.equal(current.activity, activity, 'bird ' + bird + ' current activity');
    assert.equal(Math.round((current.startTs - sunset) / MIN), startOffset, 'bird ' + bird + ' current start');
    assert.equal(current.endTs, nextSunrise, 'bird ' + bird + ' current end');
  }
});
