import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const script = await readFile(new URL('../scripts/browser-performance-baseline.cjs', import.meta.url), 'utf8');
const workflow = await readFile(new URL('../.github/workflows/full-website-performance-pr.yml', import.meta.url), 'utf8');
const mainHtml = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const horoscopeHtml = await readFile(new URL('../public/horoscope/index.html', import.meta.url), 'utf8');

test('performance harness covers the three current product entry points in local PR mode', () => {
  assert.match(script, /PERF_BASE_URL/);
  for (const route of ["'/'", "'/horoscope/'", "'/horoscope/calendar/'"]) {
    assert.ok(script.includes(route), 'missing measured route ' + route);
  }
});

test('performance harness supports separate mobile and desktop Lighthouse profiles', () => {
  assert.match(script, /PERF_PROFILES/);
  assert.match(script, /profile === 'desktop'/);
  assert.match(script, /--preset=desktop/);
  assert.match(script, /lcpMs/);
  assert.match(script, /transferBytes/);
});

test('Firebase module CDN preconnect hints exist on both app shells', () => {
  const hint = /<link rel="preconnect" href="https:\/\/www\.gstatic\.com" crossorigin>/;
  assert.match(mainHtml, hint);
  assert.match(horoscopeHtml, hint);
});

test('PR workflow measures this checkout through a local static preview and stores reports', () => {
  assert.match(workflow, /python3 -m http\.server/);
  assert.match(workflow, /PERF_BASE_URL:\s*http:\/\/127\.0\.0\.1:4173\//);
  assert.match(workflow, /PERF_PROFILES:\s*mobile,desktop/);
  assert.match(workflow, /PERF_REPEAT_COUNT:\s*'2'/);
  assert.match(workflow, /upload-artifact@v4/);
});

test('Calendar install button uses the lightweight vector icon, not the embedded raster PWA artwork', async () => {
  const calendarHtml = await readFile(new URL('../public/horoscope/calendar/index.html', import.meta.url), 'utf8');
  assert.match(calendarHtml, /\.\.\/assets\/calendar-icon\.svg/);
  assert.doesNotMatch(calendarHtml, /\.\.\/assets\/pwa-calendar-192\.svg/);
});

test('Calendar renders its primary LCP heading in the initial HTML before Swiss-backed module startup', async () => {
  const calendarHtml = await readFile(new URL('../public/horoscope/calendar/index.html', import.meta.url), 'utf8');
  const mount = calendarHtml.indexOf('<section id="smvDailyCalendar"');
  const initialShell = calendarHtml.indexOf('id="smvCalendarInitialShell"', mount);
  const dailyModule = calendarHtml.indexOf('src="../daily-calendar.mjs', mount);
  assert.ok(mount >= 0 && initialShell > mount && dailyModule > initialShell,
    'the first-paint Calendar shell must precede the daily calculation module');
  const initialMarkup = calendarHtml.slice(initialShell, dailyModule);
  assert.ok(initialMarkup.includes('<h2>Your day, guided by the sky</h2>'));
  assert.match(initialMarkup, /role="status">Preparing daily calendar/);
  for (const selector of ['class="cal-input-zone"', 'id="calMonth"', 'id="calEvents"', 'id="calDateDetails"']) {
    assert.ok(initialMarkup.includes(selector), 'initial HTML must reserve ' + selector + ' before the daily module replaces the shell');
  }
  assert.ok(initialMarkup.indexOf('class="cal-input-zone"') < initialMarkup.indexOf('id="calMonth"'));
  assert.ok(initialMarkup.indexOf('id="calMonth"') < initialMarkup.indexOf('id="calEvents"'));
  assert.ok(initialMarkup.indexOf('id="calEvents"') < initialMarkup.indexOf('id="calDateDetails"'));
});

test('Calendar reserves the dynamic month and offscreen Panchang layout before results render', async () => {
  const calendarCss = await readFile(new URL('../public/horoscope/calendar-theme.css', import.meta.url), 'utf8');
  const calendarHtml = await readFile(new URL('../public/horoscope/calendar/index.html', import.meta.url), 'utf8');
  assert.match(calendarHtml, /calendar-theme\.css\?v=20261204-cls-layout-reservation-v2/);
  assert.match(calendarCss, /#smvDailyCalendar #calMonth\{\s*min-height:552px;/);
  assert.match(calendarCss, /#smvDailyCalendar #calDateDetails\{\s*content-visibility:auto;\s*min-height:6311px;\s*contain-intrinsic-size:auto 6311px;/);
  assert.match(calendarCss, /@media\(max-width:680px\)[\s\S]*#smvDailyCalendar #calDateDetails\{\s*min-height:8500px;\s*contain-intrinsic-size:auto 8500px;/);
});

test('Calendar preloads and offline-caches the Tamil font to avoid late font layout shifts', async () => {
  const calendarHtml = await readFile(new URL('../public/horoscope/calendar/index.html', import.meta.url), 'utf8');
  const calendarWorker = await readFile(new URL('../public/horoscope/calendar/sw.js', import.meta.url), 'utf8');
  assert.match(calendarHtml, /rel="preload" href="\.\.\/fonts\/noto-sans-tamil\.woff2" as="font" type="font\/woff2" crossorigin/);
  assert.match(calendarWorker, /'\.\.\/fonts\/noto-sans-tamil\.woff2'/);
});

test('Calendar layout-shift attribution captures runtime source nodes on mobile and desktop', async () => {
  const diagnostic = await readFile(new URL('../scripts/calendar-layout-shift-attribution.cjs', import.meta.url), 'utf8');
  assert.match(diagnostic, /PerformanceObserver/);
  assert.match(diagnostic, /layout-shift/);
  assert.match(diagnostic, /previousRect/);
  assert.match(diagnostic, /currentRect/);
  assert.match(diagnostic, /hadRecentInput/);
  assert.match(diagnostic, /390/);
  assert.match(diagnostic, /1365/);
  assert.match(workflow, /Install pinned Calendar layout diagnostic browser/);
  assert.match(workflow, /Capture Calendar mobile and desktop layout-shift source nodes/);
  assert.match(workflow, /calendar-layout-shift-attribution\.cjs/);
});
