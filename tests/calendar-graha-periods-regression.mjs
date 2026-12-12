import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import {
  TAMIL_GRAHA_PLANETS,
  TAMIL_GRAHA_TYPES,
  TAMIL_GRAHA_YEAR_DATA,
  TAMIL_GRAHA_YEAR_RANGE
} from '../public/horoscope/calendar-graha-periods-data.mjs';
import { TAMIL_GRAHA_ASTA_INTERVALS, TAMIL_GRAHA_ASTA_YEAR_RANGE } from '../public/horoscope/calendar-graha-asta-data.mjs';

const calendarSource = await readFile(new URL('../public/horoscope/daily-calendar.mjs', import.meta.url), 'utf8');
const calendarRendererSource = await readFile(new URL('../public/horoscope/calendar-daily-renderer.mjs', import.meta.url), 'utf8');
const horoscopeSource = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
const calendarIndexSource = await readFile(new URL('../public/horoscope/calendar/index.html', import.meta.url), 'utf8');
const calendarRendererCssSource = await readFile(new URL('../public/horoscope/calendar-renderer.css', import.meta.url), 'utf8');
const calendarWorkerSource = await readFile(new URL('../public/horoscope/calendar/sw.js', import.meta.url), 'utf8');
const calendarCalculationWorkerSource = await readFile(new URL('../public/horoscope/calendar-worker.mjs', import.meta.url), 'utf8');
const muhurtaCalculationSource = await readFile(new URL('../public/horoscope/calendar-muhurta-day.mjs', import.meta.url), 'utf8');
const dailyCalendarCssSource = await readFile(new URL('../public/horoscope/daily-calendar.css', import.meta.url), 'utf8');
const calendarThemeCssSource = await readFile(new URL('../public/horoscope/calendar-theme.css', import.meta.url), 'utf8');
const cacheWorkers = [
  '../public/sw.js',
  '../public/horoscope/sw.js',
  '../public/horoscope/calendar/sw.js'
];

test('new annual Graha periods reuse SMV HOROSCOPE planetary state logic', async () => {
  const generator = await readFile(new URL('../scripts/build-calendar-graha-periods.mjs', import.meta.url), 'utf8');
  const horoscope = await readFile(new URL('../public/horoscope/offline/swiss_vedic.browser.mjs', import.meta.url), 'utf8');
  assert.ok(generator.includes('enrichPlanetaryStatesForTruePositions'));
  assert.ok(generator.includes('value.retrograde'));
  assert.ok(generator.includes('value.combustion'));
  assert.ok(generator.includes('stateAt(middle)[index] === previousValue'), 'Boundary refinement must use the shared Horoscope state, not a Calendar-specific speed threshold.');
  assert.equal(generator.includes('entrySpeedThreshold'), false);
  assert.equal(generator.includes('exitSpeedThreshold'), false);
  assert.ok(horoscope.includes('Number(speed)<-1e-7'));
  assert.ok(horoscope.includes('const COMBUSTION ='));
});

test('annual dataset covers 600-2999 from the first complete 600 CE SWIEPH day and retains the original 1800-2399 rows', () => {
  assert.equal(TAMIL_GRAHA_YEAR_DATA.length, 2401);
  assert.deepEqual(TAMIL_GRAHA_YEAR_RANGE, {min:600,max:2999});
  assert.deepEqual(TAMIL_GRAHA_ASTA_YEAR_RANGE, {min:600,max:2999});
  assert.equal(TAMIL_GRAHA_YEAR_DATA[0][0], 599, 'A partial Tamil-year bridge covers the first supported Gregorian 600 dates.');
  assert.equal(TAMIL_GRAHA_YEAR_DATA[0][3], '0600-01-04 05:30:00');
  assert.equal(TAMIL_GRAHA_YEAR_DATA[1][0], 600);
  assert.equal(TAMIL_GRAHA_YEAR_DATA.at(-1)[0], 2999);
  const supportedYears = TAMIL_GRAHA_YEAR_DATA.filter(year => year[0] >= 600 && year[0] <= 2999);
  assert.equal(supportedYears.length, 2400);
  const retained = supportedYears.filter(year => year[0] >= 1800 && year[0] <= 2399);
  assert.equal(retained.length, 600);
  assert.equal(retained.reduce((count, year) => count + year[5].length, 0), 10772);
  assert.equal(TAMIL_GRAHA_YEAR_DATA.at(-1)[4], '3000-01-01 00:00:00', 'The last event year is clipped at the end of the 2999 civil range.');
  for (let i = 1; i < TAMIL_GRAHA_YEAR_DATA.length; i++) {
    assert.equal(TAMIL_GRAHA_YEAR_DATA[i][0], TAMIL_GRAHA_YEAR_DATA[i - 1][0] + 1);
  }
});

test('Muhurtham Asta-only intervals are an exact compact projection of the authoritative annual dataset', () => {
  const expected = [];
  for (const year of TAMIL_GRAHA_YEAR_DATA) {
    for (const [planet, type, start, end] of year[5]) {
      if (type !== 1) continue;
      const toUtc = value => Date.parse(value.replace(' ', 'T') + 'Z') - 330 * 60000;
      expected.push([planet, toUtc(start), toUtc(end)]);
    }
  }
  assert.deepEqual(TAMIL_GRAHA_ASTA_INTERVALS, expected);
  assert.ok(TAMIL_GRAHA_ASTA_INTERVALS.length > 20000);
});

test('Asta intervals are ordered and non-overlapping for binary-search lookup', () => {
  const byPlanet = Array.from({ length: 5 }, () => []);
  for (const [planet, start, end] of TAMIL_GRAHA_ASTA_INTERVALS) {
    assert.ok(Number.isInteger(planet) && planet >= 0 && planet < 5);
    assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && end > start);
    byPlanet[planet].push([start, end]);
  }
  for (const intervals of byPlanet) {
    for (let index = 1; index < intervals.length; index++) {
      assert.ok(intervals[index][0] >= intervals[index - 1][1],
        'Each planet Asta interval must remain time-ordered and non-overlapping.');
    }
  }
  assert.ok(muhurtaCalculationSource.includes('while(low<=high)'));
  assert.equal(muhurtaCalculationSource.includes('intervals[planetIndex].some('), false);
});

test('Calendar renderer preserves the shared Horoscope renderer without loading the full Horoscope application', () => {
  const start = horoscopeSource.indexOf('function renderTransitPanchang(');
  const end = horoscopeSource.indexOf('\n  // V2.1 FIX:', start);
  assert.ok(start >= 0 && end > start, 'The authoritative shared renderer must remain present for SMV HOROSCOPE.');
  const sharedRenderer = horoscopeSource.slice(start, end).trim();
  assert.ok(calendarRendererSource.includes(sharedRenderer), 'Calendar renderer must remain identical to the shared Horoscope Daily Panchang/Transit renderer.');
  assert.ok(calendarSource.includes("from './calendar-daily-renderer.mjs?v=20261205-calendar-renderer-v1'"));
  assert.ok(calendarSource.includes("renderTransitPanchang(daily[lang].t,daily[lang].p,lang,'calDaily',horaOverride)"));
  assert.equal(calendarIndexSource.includes('horoscope.js?v='), false, 'Calendar must not download the 299 KB Horoscope application script.');
  assert.equal(calendarIndexSource.includes('horoscope.css?v='), false, 'Calendar must not download the 443 KB Horoscope stylesheet.');
  assert.ok(calendarIndexSource.includes('calendar-renderer.css?v=20261205-calendar-renderer-css-v2'));
  assert.ok(calendarRendererCssSource.length < 70000, 'The Calendar-only shared renderer stylesheet must remain below 70 KB.');
  assert.ok(calendarRendererCssSource.includes('.transit-card .transit-chart'));
  const requiredCore = calendarWorkerSource.slice(calendarWorkerSource.indexOf('const REQUIRED_CORE'), calendarWorkerSource.indexOf('const cacheURL'));
  assert.ok(calendarWorkerSource.includes('../calendar-renderer.css?v=20261205-calendar-renderer-css-v2'));
  assert.ok(requiredCore.includes('../calendar-renderer.css?v=20261205-calendar-renderer-css-v2'), 'The compact Calendar renderer stylesheet must remain available offline.');
  assert.ok(calendarWorkerSource.includes('../calendar-daily-renderer.mjs?v=20261205-calendar-renderer-v1'));
  assert.ok(requiredCore.includes('../calendar-daily-renderer.mjs?v=20261205-calendar-renderer-v1'), 'The extracted renderer must remain available offline.');
});

test('Calendar Pushkara data is loaded only when the Muhurtham planner opens', () => {
  const path = './calendar-muhurtham-pushkara-2026-2027.mjs?v=20261203-lagna-times-v1';
  assert.ok(calendarSource.includes("import('" + path + "')"));
  assert.equal(calendarSource.includes("from '" + path + "'"), false);
});

test('Muhurtham-only modules are deferred until the explicit worker request', () => {
  for (const modulePath of [
    './calendar-annual-tithi-tarpanam.mjs?v=20261205-after-first-annual-v1',
    './calendar-muhurta-engine.mjs?v=20261203-muhurtham-event-rules-v2',
    './calendar-muhurtham-pushkara-2026-2027.mjs?v=20261203-lagna-times-v1'
  ]) {
    assert.ok(calendarCalculationWorkerSource.includes("import('" + modulePath + "')"),
      'Muhurtham module should be dynamically imported only for its dedicated request: ' + modulePath);
    assert.equal(calendarCalculationWorkerSource.includes("from '" + modulePath + "'"), false,
      'Muhurtham module must not remain in the primary Worker static graph: ' + modulePath);
  }
});

test('responsive Calendar styles contain no repeated identical base rules', () => {
  const occurrences = (source, needle) => source.split(needle).length - 1;
  assert.equal(occurrences(
    dailyCalendarCssSource,
    '#smvDailyCalendar #calDaily .transit-chart .south-rasi-cell{--transit-cell-label-size:15px}'
  ), 1);
  assert.equal(occurrences(
    calendarThemeCssSource,
    '#smvDailyCalendar .cal-muhurtham-event-list{\n  display:grid;\n  grid-template-columns:repeat(2,minmax(0,1fr));\n  gap:8px;\n}'
  ), 1);
});

test('Muhurtham worker no longer downloads the full annual Graha dataset', () => {
  assert.ok(muhurtaCalculationSource.includes("calendar-graha-asta-data.mjs?v=20261212-calendar-graha-600-2999-v1"));
  assert.equal(muhurtaCalculationSource.includes("from './calendar-graha-periods-data.mjs'"), false);
  assert.ok(calendarWorkerSource.includes('../calendar-graha-asta-data.mjs?v=20261212-calendar-graha-600-2999-v1'));
  const requiredCore = calendarWorkerSource.slice(calendarWorkerSource.indexOf('const REQUIRED_CORE'), calendarWorkerSource.indexOf('const cacheURL'));
  assert.ok(requiredCore.includes('../calendar-graha-asta-data.mjs?v=20261212-calendar-graha-600-2999-v1'), 'The worker-only subset must be required for offline Muhurtham calculations.');
  assert.ok(calendarCalculationWorkerSource.includes("import('./calendar-muhurta-day.mjs?v=20261203-local-gowri-v1')"), 'The Muhurtham context module is loaded only on its dedicated worker request.');
});

test('2026 Parabhaava year preserves all 16 exact annual event segments', () => {
  const year = TAMIL_GRAHA_YEAR_DATA.find(item => item[0] === 2026);
  assert.ok(year);
  assert.equal(year[1], 'பராபவ');
  assert.equal(year[2], 'Parabhaava');
  assert.equal(year[3], '2026-04-14 09:32:40');
  assert.equal(year[4], '2027-04-14 15:28:24');
  assert.equal(year[5].length, 16);
  assert.deepEqual(TAMIL_GRAHA_PLANETS, ['செவ்வாய்', 'புதன்', 'குரு', 'சுக்கிரன்', 'சனி']);
  assert.deepEqual(TAMIL_GRAHA_TYPES, ['வக்ரம்', 'அஸ்தமனம்']);
  const counts = {};
  for (const [planet, type] of year[5]) {
    const key = TAMIL_GRAHA_PLANETS[planet] + ':' + TAMIL_GRAHA_TYPES[type];
    counts[key] = (counts[key] || 0) + 1;
  }
  assert.deepEqual(counts, {
    'செவ்வாய்:வக்ரம்': 1,
    'புதன்:வக்ரம்': 3,
    'புதன்:அஸ்தமனம்': 6,
    'குரு:வக்ரம்': 1,
    'குரு:அஸ்தமனம்': 1,
    'சுக்கிரன்:வக்ரம்': 1,
    'சுக்கிரன்:அஸ்தமனம்': 1,
    'சனி:வக்ரம்': 1,
    'சனி:அஸ்தமனம்': 1
  });
});

test('year-boundary continuations remain clipped and explicitly marked', () => {
  const year = TAMIL_GRAHA_YEAR_DATA.find(item => item[0] === 2026);
  const saturnCombustion = year[5].find(event => event[0] === 4 && event[1] === 1);
  assert.ok(saturnCombustion);
  assert.equal(saturnCombustion[3], year[4]);
  assert.equal(saturnCombustion[5], true);
  assert.equal(year[5].every(event => event[2] >= year[3] && event[3] <= year[4]), true);
});

test('Calendar Graha periods render as one centered vertical list without tables, columns or scrolling', async () => {
  assert.ok(calendarSource.includes("import('./calendar-graha-periods-data.mjs')"), 'The 710 KB annual dataset must load only when the Graha period card approaches the viewport.');
  assert.ok(calendarSource.includes("new IntersectionObserver("));
  assert.ok(calendarSource.includes("rootMargin:'320px 0px'"));
  assert.equal(calendarSource.includes("import {TAMIL_GRAHA_PLANETS,TAMIL_GRAHA_TYPES,TAMIL_GRAHA_YEAR_DATA} from './calendar-graha-periods-data.mjs';"), false, 'The Calendar entry module must not statically import the large annual dataset.');
  assert.ok(calendarSource.includes('root.after(card)'));
  assert.ok(calendarSource.includes("host.querySelector('#calGrahaPeriodCard')?.remove()"));
  assert.ok(calendarSource.includes("card.className='cal-graha-period-card smv-css-island'"));
  assert.ok(calendarSource.includes('cal-graha-planet-name'));
  assert.ok(calendarSource.includes('cal-graha-period-start'));
  assert.ok(calendarSource.includes('cal-graha-period-end'));
  assert.ok(calendarSource.includes('renderAnnualGrahaPeriods();updateHora()'));
  assert.ok(calendarSource.includes('day>=start&&day<end'));
  const rendererStart = calendarSource.indexOf('function renderAnnualGrahaPeriods(){');
  const rendererEnd = calendarSource.indexOf('function renderDaily()', rendererStart);
  const renderer = calendarSource.slice(rendererStart, rendererEnd);
  assert.doesNotMatch(calendarSource, /<(?:table|thead|tbody|tr|th|td)\\b|cal-graha-period-table|cal-graha-period-scroll/);
  assert.doesNotMatch(calendarSource, /அட்டவணையை முழுமையாகப் பார்க்க கிடைமட்டமாக நகர்த்தவும்|Scroll horizontally to view the full table/);
  assert.doesNotMatch(calendarSource, /ஆண்டு எல்லையைத் தாண்டும் நிகழ்வுகள்|Periods crossing a Tamil-year boundary|நேரங்கள் IST|Times are IST/);
  assert.doesNotMatch(calendarSource, /ராகு–கேது|Rahu–Ketu|Not in supplied data|மூலத் தரவில் இல்லை/);
  assert.equal(TAMIL_GRAHA_PLANETS.length, 5);
  assert.ok(TAMIL_GRAHA_YEAR_DATA.every(year => year[5].every(event => Number.isInteger(event[0]) && event[0] >= 0 && event[0] < TAMIL_GRAHA_PLANETS.length)));
  assert.ok(!renderer.includes('calculateSwiss'));
  assert.ok(!renderer.includes('tamilSolarDate('));
  assert.ok(calendarWorkerSource.includes("'../calendar-graha-periods-data.mjs'"));
  assert.ok(calendarCalculationWorkerSource.includes("import('./calendar-muhurta-day.mjs?v=20261203-local-gowri-v1')"), 'The Muhurtham context module is loaded only on its dedicated worker request.');
  assert.equal(calendarCalculationWorkerSource.includes("import {muhurtaDay,calculateDhanishtaPanchamiAtSelectedTime} from './calendar-muhurta-day.mjs?v=20261203-local-gowri-v1';"), false, 'The primary worker graph must not eagerly import the Muhurtham engine.');
  assert.ok(calendarWorkerSource.includes('calendar-graha-periods-data.mjs'));
  const css = await readFile(new URL('../public/horoscope/daily-calendar.css', import.meta.url), 'utf8');
  const verticalCssStart = css.indexOf('/* Annual Graha periods:');
  const verticalCssEnd = css.indexOf('/* Keep the seconds input and AM/PM selector together on one row. */', verticalCssStart);
  const verticalCss = css.slice(verticalCssStart, verticalCssEnd < 0 ? css.length : verticalCssEnd);
  assert.ok(verticalCss.includes('.cal-graha-period-planets'));
  assert.ok(verticalCss.includes('.cal-graha-planet{'));
  assert.ok(verticalCss.includes('.cal-graha-planet-name{'));
  assert.ok(verticalCss.includes('text-align:center'));
  assert.ok(verticalCss.includes('.cal-graha-period-type'));
  assert.ok(verticalCss.includes('.cal-graha-period-start'));
  assert.ok(verticalCss.includes('.cal-graha-period-end'));
  assert.ok(verticalCss.includes('display:block'));
  assert.ok(verticalCss.includes('width:100%'));
  assert.ok(!verticalCss.includes('!important'));
  assert.match(verticalCss, /\.cal-graha-period-event\{\s*display:flex;\s*flex-flow:row nowrap/);
  assert.match(verticalCss, /\.cal-graha-period-start,\s*#calGrahaPeriodCard \.cal-graha-period-end\{\s*display:inline/);
  assert.doesNotMatch(verticalCss, /overflow-x|overflow:auto|display:grid|grid-template-columns/i);
  assert.doesNotMatch(verticalCss, /color:\s*(?:red|#f00|#ff0000|rgb\(255,\s*0,\s*0\))/i);
  assert.doesNotMatch(verticalCss, /cal-graha-period-table|cal-graha-period-scroll/);
  assert.ok(calendarSource.includes('smv-css-island'));
  assert.ok(!css.includes('cal-graha-period-note'));
});
 
test('the three application service workers use app-scoped Pages.dev and production cache releases', async () => {
  const pagesReleases = [];
  const productionReleases = [];
  for (const relative of cacheWorkers) {
    const source = await readFile(new URL(relative, import.meta.url), 'utf8');
    const match = source.match(/const SMV_CACHE_RELEASE = IS_PAGES_DEV_HOST \? '([^']+)' : '([^']+)'/);
    assert.ok(match, relative + ' must declare both scoped cache releases');
    pagesReleases.push(match[1]);
    productionReleases.push(match[2]);
  }
  assert.ok(pagesReleases.every(Boolean) && productionReleases.every(Boolean),
    'Each app must declare its own Pages.dev and production cache releases.');
  for (let i = 0; i < cacheWorkers.length; i++) {
    assert.notEqual(pagesReleases[i], productionReleases[i],
      cacheWorkers[i] + ' must keep Pages.dev and production releases separate.');
  }
});
