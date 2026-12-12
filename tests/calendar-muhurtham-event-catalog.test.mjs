import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseCalendarDate } from '../public/horoscope/calendar-input-format.mjs';
import { SARVA_MUHURTA_RULES } from '../public/horoscope/calendar-karyangal-data.mjs';
import {
  MUHURTHAM_EVENT_CATEGORIES,
  MUHURTHAM_EVENTS,
  MUHURTHAM_SUPPORTED_YEARS,
  eligibleMuhurthamEvents,
  renderMuhurthamEventCatalog
} from '../public/horoscope/calendar-muhurtham-event-catalog.mjs';

const window = {
  startTs: Date.parse('2026-12-03T04:00:00Z'),
  endTs: Date.parse('2026-12-03T04:45:00Z'),
  tithi: 5,
  nak: 1,
  lagna: 0,
  tags: []
};

test('Muhurtham heading is centered above the selected date and time on a separate line', async () => {
  const html = renderMuhurthamEventCatalog({
    date: '2026-12-29', time: '06:32:07', tamil: true,
    signs: [['Aries', 'மேஷம்']], stars: [['Ashwini', 'அசுவினி']]
  });
  assert.match(html, /<header class="cal-muhurtham-heading">\s*<h3>முகூர்த்தத் தேர்வு<\/h3>\s*<strong class="cal-muhurtham-date">/);
  const css = await readFile(new URL('../public/horoscope/calendar-theme.css', import.meta.url), 'utf8');
  assert.match(css, /\.cal-muhurtham-planner\{[^}]*width:100%!important/);
  assert.match(css, /\.cal-muhurtham-heading\{[\s\S]*?flex-direction:\s*column!important;[\s\S]*?align-items:\s*center!important;/);
  assert.match(css, /\.cal-muhurtham-heading h3\{[\s\S]*?text-align:\s*center!important;/);
  assert.match(css, /\.cal-muhurtham-date\{[\s\S]*?white-space:\s*normal;/);
});

test('unlisted Dhanishta Panchami Nakshatras display the no-dosha status', async () => {
  const source = await readFile(new URL('../public/horoscope/calendar-muhurtham-event-catalog.mjs', import.meta.url), 'utf8');
  assert.match(source, /தனிஷ்டா பஞ்சமி தோஷம் இல்லை/);
  assert.match(source, /No Dhanishta Panchami Dosha/);
});

test('unlisted Dhanishta Panchami Nakshatras do not display a PDF explanatory note', async () => {
  const source = await readFile(new URL('../public/horoscope/calendar-muhurtham-event-catalog.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /இந்த நட்சத்திரத்திற்கு PDF பக்கம் 122/);
  assert.doesNotMatch(source, /PDF page 122 does not assign a Dhanishta Panchami period/);
});

test('Muhurtham panel accepts valid dates across the full 600–2999 calculation range', () => {
  assert.deepEqual(MUHURTHAM_SUPPORTED_YEARS, { min: 600, max: 2999 });
  for (const date of ['0600-01-01', '0651-07-31', '0999-12-31', '1800-01-01', '2399-12-31', '2400-01-01', '2999-12-31']) {
    const html = renderMuhurthamEventCatalog({
      date, tamil: true, signs: [['Aries', 'மேஷம்']], stars: [['Ashwini', 'அசுவினி']]
    });
    assert.match(html, new RegExp('data-muhurtham-date="' + date + '"'));
  }
  for (const date of ['0599-12-31', '3000-01-01', '0600-02-30', 'not-a-date']) {
    const html = renderMuhurthamEventCatalog({ date, tamil: true });
    assert.match(html, /600–2999/);
    assert.doesNotMatch(html, /data-muhurtham-date=/);
  }
});

test('category catalogue and event identifiers stay stable and unique', () => {
  assert.deepEqual(MUHURTHAM_EVENT_CATEGORIES.map(category => category.id),
    ['subha', 'daily', 'asubha', 'caution']);
  const ids = MUHURTHAM_EVENTS.map(event => event.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of [
    'vivaham', 'mangalyam', 'kaadhukuththa', 'grihaPravesam',
    'dhanishtaPanchami', 'theettu', 'tithiTarpanam', 'mrutaNakshatra', 'noLendingNakshatra',
    'urdhvaMukhaNakshatras', 'adhomukhaNakshatras', 'samamukhaNakshatras'
  ]) assert.ok(ids.includes(id), 'Missing event: ' + id);
});

test('all 27 book-defined Sarva Muhurtha activities are eligible for computed results', () => {
  const profile = {
    scope: 'vivaham', rasis: [0, 1], lagnas: [2, 3],
    stars: [1, 2], eldestStars: [], eldest: false
  };
  const results = SARVA_MUHURTA_RULES.map(rule => ({ id: rule.id, windows: [window] }));
  const eligible = eligibleMuhurthamEvents(results, profile);
  assert.equal(SARVA_MUHURTA_RULES.length, 27);
  assert.deepEqual(
    eligible.filter(event => event.category !== 'caution' && !event.needsProfile).map(event => event.id).sort(),
    SARVA_MUHURTA_RULES.map(rule => rule.id).sort()
  );
});

test('only event types with an actual calculated window are made selectable', () => {
  const eligible = eligibleMuhurthamEvents([
    { id: 'seemantham', windows: [window] },
    { id: 'kaadhukuththa', windows: [] },
    { id: 'dhanishtaPanchami', windows: [window] },
    { id: 'theettu', windows: [window] },
    { id: 'tithiTarpanam', windows: [window] }
  ]);
  assert.deepEqual(eligible.filter(event => !event.needsProfile).map(event => event.id), ['seemantham', 'mrutaNakshatra', 'noLendingNakshatra', 'urdhvaMukhaNakshatras', 'adhomukhaNakshatras', 'samamukhaNakshatras']);
});

test('Dhanishta Panchami is selectable only from its actual calculated details result', () => {
  const notCalculated = eligibleMuhurthamEvents([
    { id: 'dhanishtaPanchami', windows: [window] },
    { id: 'theettu', details: { applies: true } },
    { id: 'tithiTarpanam', details: { applies: true } }
  ]);
  assert.deepEqual(notCalculated.filter(event => event.category !== 'caution' && !event.needsProfile), []);
  const calculated = eligibleMuhurthamEvents([{
    id: 'dhanishtaPanchami',
    windows: [],
    details: { nakshatraNumber: 23, applies: true, durationMonths: 6 }
  }]);
  assert.deepEqual(calculated.filter(event => event.category !== 'caution' && !event.needsProfile).map(event => event.id), ['dhanishtaPanchami']);
  assert.equal(calculated[0].details.durationMonths, 6);
});

test('annual tithi-tarpanam is selectable only from an actual calculation result', () => {
  assert.deepEqual(eligibleMuhurthamEvents([
    { id: 'tithiTarpanam', windows: [window] },
    { id: 'tithiTarpanam', details: { applies: true } }
  ]).filter(event => event.category !== 'caution'), []);
  const result = eligibleMuhurthamEvents([{
    id: 'tithiTarpanam', windows: [],
    details: { status: 'calculated', deathTithiNumber: 5, chosen: { date: '2027-12-01' } }
  }]);
  assert.deepEqual(result.filter(event => event.category !== 'caution' && !event.needsProfile).map(event => event.id), ['tithiTarpanam']);
  assert.equal(result[0].details.deathTithiNumber, 5);
});

test('marriage and thali Pushkara results require the bride and groom details', () => {
  const results = [{
    id: 'vivaham',
    windows: [
      window,
      { ...window, startTs: window.startTs + 3600000, endTs: window.endTs + 3600000,
        tags: [{ code: 'pushkaraNavamsa' }] }
    ]
  }];
  assert.deepEqual(eligibleMuhurthamEvents(results).filter(event => event.category !== 'caution').map(event => event.id), []);
  const profile = {
    scope: 'vivaham', rasis: [0, 1], lagnas: [2, 3],
    stars: [1, 2], eldestStars: [], eldest: false
  };
  const eligible = eligibleMuhurthamEvents(results, profile);
  assert.deepEqual(eligible.filter(event => event.category !== 'caution' && !event.needsProfile).map(event => event.id), ['vivaham', 'thaliKnot']);
  const thaliKnot = eligible.find(event => event.id === 'thaliKnot');
  assert.equal(thaliKnot.windows.length, 1);
  assert.ok(thaliKnot.windows[0].tags.some(tag => tag.code === 'pushkaraNavamsa'));
});

test('the thali-knot result is never inferred from a non-Pushkara marriage window', () => {
  const profile = {
    scope: 'vivaham', rasis: [0, 1], lagnas: [2, 3],
    stars: [1, 2], eldestStars: [], eldest: false
  };
  const eligible = eligibleMuhurthamEvents([{ id: 'vivaham', windows: [window] }], profile);
  assert.deepEqual(eligible.filter(event => event.category !== 'caution' && !event.needsProfile).map(event => event.id), ['vivaham']);
});

test('the UI shows date selectors and couple inputs, not catalogue notes or staged rule text', () => {
  const html = renderMuhurthamEventCatalog({
    date: '2026-12-03',
    tamil: true,
    signs: [['Aries', 'மேஷம்'], ['Taurus', 'ரிஷபம்']],
    stars: [['Ashwini', 'அசுவினி'], ['Bharani', 'பரணி']]
  });
  assert.match(html, /calMuhurthamCategory/);
  assert.doesNotMatch(html, /cal-muhurtham-eyebrow/);
  assert.match(html, /calMuhurthamSubcategory/);
  assert.match(html, /id="calMuhurthamWeddingProfile" hidden/);
  assert.doesNotMatch(html, /calMuhurthamSearch|Search events|நிகழ்ச்சியைத் தேடுக/);
  assert.match(html, /calMuhurthamBrideRasi/);
  assert.match(html, /calMuhurthamBrideLagna/);
  assert.match(html, /calMuhurthamBrideStar/);
  assert.match(html, /calMuhurthamGroomRasi/);
  assert.match(html, /calMuhurthamGroomLagna/);
  assert.match(html, /calMuhurthamGroomStar/);
  assert.doesNotMatch(html, /மூல அட்டவணை|ZIP|PDF|கணக்கிடப்படவில்லை|Phase 1|stageNote/);
});


test('restriction and caution subcategories remain selectable and show the source-book rules', () => {
  const html = renderMuhurthamEventCatalog({ date: '2026-12-03', tamil: true });
  assert.match(html, /value="caution">தடை \/ கவன விதிகள்/);
  assert.ok(MUHURTHAM_EVENTS.some(event => event.id === 'mrutaNakshatra' && event.category === 'caution' && event.noteTa.includes('திருவாதிரை')));
  assert.ok(MUHURTHAM_EVENTS.some(event => event.id === 'noLendingNakshatra' && event.category === 'caution' && event.noteTa.includes('பரணி') && event.noteTa.includes('பூரட்டாதி')));
  for (const id of ['urdhvaMukhaNakshatras', 'adhomukhaNakshatras', 'samamukhaNakshatras']) {
    assert.ok(MUHURTHAM_EVENTS.some(event => event.id === id && event.category === 'caution' && event.noteTa.length > 40));
  }
  const eligible = eligibleMuhurthamEvents([]);
  assert.deepEqual(eligible.filter(event => event.category === 'caution').map(event => event.id), ['mrutaNakshatra', 'noLendingNakshatra', 'urdhvaMukhaNakshatras', 'adhomukhaNakshatras', 'samamukhaNakshatras']);
});


test('combustion-dependent event rules remain visible with an explicit not-classified reason', async () => {
  const result = eligibleMuhurthamEvents([{
    id: 'kumbabhishekam',
    status: 'not-classified',
    reasons: [{ code: 'astaDataUnavailable' }],
    windows: []
  }], { scope: 'kumbabhishekam' });
  assert.equal(result.length, 1);
  assert.equal(result[0].notClassified, true);
  assert.deepEqual(result[0].reasons, [{ code: 'astaDataUnavailable' }]);
  const htmlSource = await readFile(new URL('../public/horoscope/calendar-muhurtham-event-catalog.mjs', import.meta.url), 'utf8');
  assert.match(htmlSource, /astaDataUnavailable: tamil \? 'இந்தத் தேதிக்கான குரு \/ சுக்கிர அஸ்தமன ஆதாரத் தரவு கிடைக்கவில்லை/);
});

test('website date parser accepts three-digit years and normalizes to four-digit ISO', () => {
  assert.equal(parseCalendarDate('01/01/600'), '0600-01-01');
  assert.equal(parseCalendarDate('31/07/651'), '0651-07-31');
  assert.equal(parseCalendarDate('31/12/999'), '0999-12-31');
  assert.equal(parseCalendarDate('01/01/1800'), '1800-01-01');
  assert.equal(parseCalendarDate('31/12/2999'), '2999-12-31');
  assert.equal(parseCalendarDate('31/12/599'), null);
  assert.equal(parseCalendarDate('01/01/3000'), null);
});
