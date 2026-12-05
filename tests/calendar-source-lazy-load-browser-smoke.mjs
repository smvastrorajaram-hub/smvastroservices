// Focused browser smoke for the Calendar source-optimization audit.
// Confirms the large annual Graha dataset is deferred until its card is approached.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const previewUrl = process.env.SMV_CALENDAR_PREVIEW_URL ||
  'http://127.0.0.1:4173/horoscope/calendar/';
const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true
});

const dataRequests = [];
const horoscopeScriptRequests = [];
const horoscopeCssRequests = [];
const calendarRendererCssRequests = [];
const runtimeErrors = [];
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  page.setDefaultTimeout(60000);
  await page.evaluateOnNewDocument(() => {
    const disabledServiceWorker = {
      controller: null,
      addEventListener() {},
      register: () => Promise.reject(new Error('Service worker disabled for focused lazy-load smoke'))
    };
    try {
      Object.defineProperty(Navigator.prototype, 'serviceWorker', {
        configurable: true,
        get: () => disabledServiceWorker
      });
    } catch (_) {}
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : String(input?.url || '');
      if (url === 'https://smv-astro-apk-release-api.astroservices.workers.dev/public/android-apps/calendar') {
        return Promise.resolve(new Response(JSON.stringify({ success: true, available: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        }));
      }
      return originalFetch(input, init);
    };
  });
  await page.setBypassServiceWorker(true);
  await page.setCacheEnabled(false);
  await page.coverage.startCSSCoverage({ resetOnNavigation: false });
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname.endsWith('/calendar-graha-periods-data.mjs')) dataRequests.push(request.url());
    if (url.pathname.endsWith('/horoscope.js')) horoscopeScriptRequests.push(request.url());
    if (url.pathname.endsWith('/horoscope.css')) horoscopeCssRequests.push(request.url());
    if (url.pathname.endsWith('/calendar-renderer.css')) calendarRendererCssRequests.push(request.url());
  });
  page.on('pageerror', error => runtimeErrors.push(error.message));

  await page.goto(previewUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#calDaily .transit-card', { timeout: 90000 });
  assert.equal(await page.evaluate(() => typeof window.SMVRenderDaily), 'undefined',
    'Calendar uses its extracted renderer and does not depend on the global Horoscope script.');
  assert.equal(horoscopeScriptRequests.length, 0,
    'Calendar must not request the 299 KB Horoscope application script.');
  assert.equal(horoscopeCssRequests.length, 0, 'Calendar must not request the 443 KB Horoscope stylesheet.');
  assert.equal(calendarRendererCssRequests.length, 1, 'Calendar must load its compact extracted renderer stylesheet exactly once.');
  const rendererChartStyle = await page.$eval('#calDaily .transit-card .transit-chart', element => {
    const style = getComputedStyle(element);
    return { maxWidth: style.maxWidth, backgroundColor: style.backgroundColor };
  });
  assert.equal(rendererChartStyle.maxWidth, '520px', 'The extracted Calendar CSS must retain the Daily Transit chart sizing from the Calendar-specific stylesheet.');
  await page.waitForSelector('#calGrahaPeriodCard', { timeout: 90000 });

  const initial = await page.$eval('#calGrahaPeriodCard', element => {
    const rect = element.getBoundingClientRect();
    return {
      top: rect.top,
      busy: element.getAttribute('aria-busy'),
      planetCount: element.querySelectorAll('.cal-graha-planet').length,
      viewportHeight: window.innerHeight
    };
  });
  assert.ok(initial.top > initial.viewportHeight + 320,
    'The annual Graha card must begin outside the 320px lazy-load root margin.');
  assert.equal(initial.planetCount, 0,
    'The annual Graha list must not be rendered before the card is approached.');
  assert.equal(dataRequests.length, 0,
    'The 710 KB annual dataset must not be requested during the initial Calendar render.');

  await page.$eval('#calGrahaPeriodCard', element => element.scrollIntoView({ block: 'center' }));
  await page.waitForSelector('#calGrahaPeriodCard .cal-graha-planet', { timeout: 60000 });
  const loaded = await page.$eval('#calGrahaPeriodCard', element => ({
    busy: element.getAttribute('aria-busy'),
    planetCount: element.querySelectorAll('.cal-graha-planet').length
  }));
  assert.equal(loaded.busy, 'false');
  assert.equal(loaded.planetCount, 5, 'All five annual Graha sections must render after the card enters the viewport.');
  assert.equal(dataRequests.length, 1, 'The annual dataset must load once when the card is approached.');
  assert.deepEqual(runtimeErrors, [], 'The focused Calendar lazy-load smoke must not produce browser runtime errors.');

  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await page.$eval('#calGrahaPeriodCard', element => element.scrollIntoView({ block: 'center' }));
  await page.waitForSelector('#calGrahaPeriodCard .cal-graha-planet', { timeout: 30000 });
  const cssCoverage = await page.coverage.stopCSSCoverage();
  const cssSummary = cssCoverage.map(entry => {
    const usedBytes = entry.ranges.reduce((total, range) => total + Math.max(0, range.end - range.start), 0);
    return {
      url: entry.url,
      totalBytes: entry.text.length,
      usedBytes,
      unusedBytes: Math.max(0, entry.text.length - usedBytes),
      
    };
  });
  console.log(JSON.stringify({
    initial,
    loaded,
    annualDatasetRequests: dataRequests.length,
    horoscopeScriptRequests: horoscopeScriptRequests.length,
    horoscopeCssRequests: horoscopeCssRequests.length,
    calendarRendererCssRequests: calendarRendererCssRequests.length,
    rendererChartStyle,
    cssCoverage: cssSummary
  }, null, 2));
} finally {
  await browser.close();
}
