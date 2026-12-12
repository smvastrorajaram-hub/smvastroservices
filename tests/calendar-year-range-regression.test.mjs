import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {
  MUHURTHAM_SUPPORTED_YEARS,
  renderMuhurthamEventCatalog
} from '../public/horoscope/calendar-muhurtham-event-catalog.mjs';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('Calendar Muhurtham accepts the complete 600–2999 range and rejects outside years', () => {
  assert.deepEqual(MUHURTHAM_SUPPORTED_YEARS, {min:600,max:2999});
  for (const date of ['0600-01-01','2999-12-31']) {
    const html = renderMuhurthamEventCatalog({date,tamil:true});
    assert.match(html, new RegExp('data-muhurtham-date="' + date + '"'));
    assert.doesNotMatch(html, /600–2999 ஆண்டுகளுக்குள்/);
  }
  for (const date of ['0599-12-31','3000-01-01','0600-02-30','not-a-date']) {
    const html = renderMuhurthamEventCatalog({date,tamil:true});
    assert.match(html, /600–2999 ஆண்டுகளுக்குள்/);
    assert.doesNotMatch(html, /data-muhurtham-date=/);
  }
});

test('Website and Native Calendar share the 600–2999 Swiss calculation path', async () => {
  const [nativeEngine, nativeReport, worker, grahaEngine, daily, muhurtaDay, web, admin, calendarAdmin, timezone, sw, loader] = await Promise.all([
    read('public/horoscope/native-calendar-engine.mjs'),
    read('public/horoscope/native-calendar-report.mjs'),
    read('public/horoscope/calendar-worker.mjs'),
    read('public/horoscope/calendar-graha-periods-engine.mjs'),
    read('public/horoscope/daily-calendar.mjs'),
    read('public/horoscope/calendar-muhurta-day.mjs'),
    read('public/horoscope/calendar-rasi-palan.mjs'),
    read('public/horoscope/calendar-rasi-palan-admin.mjs'),
    read('public/horoscope/calendar/calendar-admin.mjs'),
    read('public/horoscope/offline/places/timezone.mjs'),
    read('public/horoscope/calendar/sw.js'),
    read('public/horoscope/offline/vendor/smv-swisseph-local.mjs')
  ]);
  assert.match(nativeEngine, /supportedYears:\s*\[600,\s*2999\]/);
  assert.match(nativeReport, /call\('graha-periods', input\)/);
  assert.match(daily, /workerCall\('graha-periods'/);
  assert.match(worker, /kind==='graha-periods'.{0,120}await calculateSunMoon\(\{\.\.\.input,time:input\.time\|\|'12:00'\}\)/);
  assert.match(loader, /first:1,last:599,suffix:'00'/);
  assert.match(loader, /first:3000,last:3599,suffix:'30'/);
  assert.match(loader, /year===600&&month===1&&day===1/);
  assert.match(loader, /year===2999&&month===12&&day===31/);
  assert.match(loader, /year<599/);
  assert.match(loader, /year>3000/);
  assert.match(worker, /calculateSwissPositionsSync/);
  assert.match(grahaEngine, /min:\s*600,\s*max:\s*2999/);
  assert.match(muhurtaDay, /calculatedAsta\?\.\[planetIndex\]===true/);
  assert.match(muhurtaDay, /allowAdjacentYear:true/);
  assert.match(web, /candidateYear >= 600 && candidateYear <= 2999/);
  assert.match(admin, /year < 600 \|\| year > 2999/);
  assert.match(calendarAdmin, /year < 600 \|\| year > 2999/);
  assert.match(timezone, /y<\(allowAdjacentYear\?599:600\)\|\|y>\(allowAdjacentYear\?3000:2999\)/);
  assert.ok(timezone.includes("offsetMinutesAt('Europe/Bucharest',date,time,allowAdjacentYear)"));
  assert.match(worker, /allowAdjacentYear:true/);
  assert.match(sw, /calendar-graha-periods-engine\.mjs\?v=20261212-calendar-year-range-v1/);
});
