import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../public/horoscope/index.html', import.meta.url), 'utf8');
const calendarHtml = await readFile(new URL('../public/horoscope/calendar/index.html', import.meta.url), 'utf8');
const calendarRenderer = await readFile(new URL('../public/horoscope/calendar-renderer.css', import.meta.url), 'utf8');
const tags = [...html.matchAll(/<script\b([^>]*)>/gi)].map(match => match[1]);
const source = attrs => (attrs.match(/\bsrc\s*=\s*['"]([^'"]+)['"]/i) || [])[1] || null;
const modules = attrs => /\btype\s*=\s*['"]module['"]/i.test(attrs);
const asyncScript = attrs => /\basync\b/i.test(attrs);
const deferred = attrs => /\bdefer\b/i.test(attrs);

test('external classic scripts no longer block HTML parsing', () => {
  const blocking = tags.filter(attrs => source(attrs) && !modules(attrs) && !asyncScript(attrs) && !deferred(attrs)).map(source);
  assert.deepEqual(blocking, []);
  const loader = html.match(/<script id="smv-adsense-domain-loader">[\s\S]*?<\/script>/)?.[0];
  assert.ok(loader, 'Horoscope AdSense loader must remain present.');
  assert.ok(loader.includes("if(host!=='horoscope.smvastroservices.in')return"));
  assert.ok(loader.includes('script.async=true'));
  assert.ok(loader.includes("script.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8603281557754018'"));
  const calendarLoader = calendarHtml.match(/<script id="smv-adsense-domain-loader">[\s\S]*?<\/script>/)?.[0];
  assert.ok(calendarLoader, 'Calendar AdSense loader must remain present.');
  assert.ok(calendarLoader.includes("if(host!=='calendar.smvastroservices.in')return"));
  assert.ok(calendarLoader.includes('script.async=true'));
});

test('legacy scripts retain document order when deferred', () => {
  const expected = [
    'chart-style.js', 'config.js', 'report-identity.js', 'boot.mjs', 'horoscope-auth.mjs', 'report-store.mjs',
    'd9-reading.js', 'prediction-rules-published.js', 'prediction-rule-engine.js', 'prediction-rules-sync.mjs',
    'horoscope.js',
    'prediction-online.js', 'horoscope-translations.js', 'horoscope-language.js', './location-search-online-offline.js',
    'horoscope-details.js', 'horoscope-form.js', './birth-offset-live.mjs', 'pwa.js'
  ];
  // Cache-busting query parameters may change independently from script identity.
  const indexes = expected.map(file => tags.findIndex(attrs => source(attrs)?.split('?')[0] === file));
  assert.ok(indexes.every(index => index >= 0), 'all existing entry scripts must remain present, including versioned URLs');
  assert.deepEqual([...indexes].sort((a,b) => a-b), indexes, 'external script source order must remain unchanged');
});


test('Admin-only modules and Matching-only CSS are absent from the initial request graph', () => {
  const initialSources = tags.map(source).filter(Boolean);
  assert.equal(initialSources.some(file => file.split('?')[0].endsWith('/prediction-admin.mjs') || file === 'prediction-admin.mjs'), false);
  assert.equal(initialSources.some(file => file.split('?')[0].endsWith('/prediction-admin-workbench.mjs') || file === 'prediction-admin-workbench.mjs'), false);
  assert.equal(html.includes('<link rel="stylesheet" href="marriage-basic-report.css'), false);
  assert.match(html, /__smvEnsurePredictionAdminModules/);
  assert.ok(html.indexOf("await import('./prediction-admin.mjs?v=20261205-admin-on-demand-v1')") <
    html.indexOf("await import('./prediction-admin-workbench.mjs?v=20261205-admin-on-demand-v1')"),
    'Admin click loads the owner-only editor before its personal workbench listener');
  assert.ok(html.includes('button.click()'));
  assert.ok(html.includes('smvMarriageBasicReportStylesheet'));
  assert.ok(html.includes('loadMatchingStylesheet'));
  assert.ok(html.includes('await Promise.all(['));
});

test('calculation-engine lazy loading and marriage-matching on-demand loading remain intact', () => {
  assert.match(html, /smv-v260-lazy-calculation-engines/);
  assert.match(html, /__smvEnsureCalculationNarrativeEngines/);
  assert.match(html, /smvMarriageMatching/);
  assert.match(html, /IntersectionObserver/);
});

test('published Horoscope and Calendar APK cards both use the public release Worker', () => {
  const publicWorkerConfig = '<script id="smv-apk-release-api-config">window.SMV_APK_RELEASE_API_URL = window.SMV_APK_RELEASE_API_URL || "https://smv-astro-apk-release-api.astroservices.workers.dev";</script>';
  assert.ok(html.includes(publicWorkerConfig), 'Horoscope page must configure the public APK release Worker');
  assert.ok(calendarHtml.includes(publicWorkerConfig), 'Calendar page must configure the public APK release Worker');
  // Keep the Worker configuration before the loader; its cache-busting query may change.
  assert.ok(html.indexOf(publicWorkerConfig) < html.indexOf('android-apk-download.mjs'));
  assert.ok(calendarHtml.indexOf(publicWorkerConfig) < calendarHtml.indexOf('android-apk-download.mjs'));
});

test('Result-only styles and APK release metadata are not fetched on the initial view', () => {
  for (const featureStyle of ['chart-style.css','horoscope-readings.css','v358-result-layout.css','marriage-basic-report.css']) {
    assert.equal(html.includes('rel="stylesheet" href="'+featureStyle),false,
      featureStyle+' must not block first-view rendering');
  }
  assert.equal(html.includes('rel="stylesheet" href="./android-apk-icons.css'),false,
    'Horoscope APK card CSS must wait until its card is approached');
  assert.equal(calendarHtml.includes('rel="stylesheet" href="../android-apk-icons.css'),false,
    'Calendar APK card CSS must wait until its card is approached');
  assert.match(html,/smv-chart-style-choice-shell/);
  assert.match(html,/__smvEnsureHoroscopeResultStyles/);
  assert.match(html,/__smvLoadHoroscopeStyle/);
  assert.match(html,/smvReadingsResultStyles/);
  assert.match(html,/smvResultLayoutStyles/);
  assert.match(html,/smvApkCardStyles/);
  assert.match(html,/IntersectionObserver/);
  assert.ok(html.includes("import('./android-apk-download.mjs?v=20261110-icon-png-v3')"));
  assert.equal(tags.some(attrs=>(source(attrs)||'').includes('android-apk-download.mjs')),false,
    'Horoscope APK metadata fetch must be deferred until the card is approached');
  assert.equal(calendarHtml.includes('<script type="module" src="../android-apk-download.mjs'),false,
    'Calendar APK metadata fetch must be deferred until the card is approached');
  assert.ok(calendarHtml.includes("import('../android-apk-download.mjs?v=20261110-icon-png-v3')"));
  assert.doesNotMatch(calendarHtml,/smvCalendarApkCardStyles|stylePromise/,
    'Calendar no longer injects an APK stylesheet after the card is laid out');
  assert.match(calendarHtml,/data-src="\.\.\/assets\/android-app-icon-calendar-source\.png/,
    'Calendar APK icon bytes wait until the card approaches the viewport');
  assert.ok(calendarHtml.includes("pending=import('../android-apk-download.mjs?v=20261110-icon-png-v3')"));
  assert.match(calendarHtml,/new IntersectionObserver/);
  assert.match(calendarRenderer,/\.smv-android-apk-icon-wrap\{flex:0 0 72px;width:72px;height:72px/);
  assert.match(calendarRenderer,/\.smv-android-apk-icon-wrap,\.smv-android-apk-icon-wrap img\{width:64px;height:64px\}/);
  assert.ok(html.indexOf("stylePromise.then(()=>import('./android-apk-download.mjs?v=20261110-icon-png-v3'))")>=0,
    'Horoscope APK module keeps its existing stylesheet-before-metadata order');
  assert.match(calendarHtml,/smvCalendarAndroidApkSection/);
  assert.match(html,/devCard\.hidden=true/);
  assert.match(calendarHtml,/devCard\.hidden=true/);
});

test('obsolete report cover adapters and saved compatibility module are not shipped', async () => {
  const sw = await readFile(new URL('../public/horoscope/sw.js', import.meta.url), 'utf8');
  for (const file of ['report-cover-dynamic.js','report-cover-professional.css','saved-compat.mjs']) {
    assert.equal(sw.includes("'./"+file+"'"),false,file+' must not remain in the offline precache');
    await assert.rejects(
      readFile(new URL('../public/horoscope/'+file, import.meta.url)),
      error => error?.code === 'ENOENT',
      file+' is an unreferenced legacy asset and must stay removed'
    );
  }
  const printHtml = await readFile(new URL('../public/horoscope/report-print.html', import.meta.url), 'utf8');
  const printScript = await readFile(new URL('../public/horoscope/report-print.js', import.meta.url), 'utf8');
  assert.ok(printHtml.includes('id="smvCoverBirthGrid"'));
  assert.ok(printScript.includes('function populatePremiumCover('));
});
