import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../public/horoscope/index.html', import.meta.url), 'utf8');
const calendarHtml = await readFile(new URL('../public/horoscope/calendar/index.html', import.meta.url), 'utf8');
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
    'prediction-admin.mjs', 'prediction-admin-workbench.mjs', 'horoscope.js',
    'prediction-online.js', 'horoscope-translations.js', 'horoscope-language.js', './location-search-online-offline.js',
    'horoscope-details.js', 'horoscope-form.js', './birth-offset-live.mjs', 'pwa.js'
  ];
  // Cache-busting query parameters may change independently from script identity.
  const indexes = expected.map(file => tags.findIndex(attrs => source(attrs)?.split('?')[0] === file));
  assert.ok(indexes.every(index => index >= 0), 'all existing entry scripts must remain present, including versioned URLs');
  assert.deepEqual([...indexes].sort((a,b) => a-b), indexes, 'external script source order must remain unchanged');
});

test('calculation-engine lazy loading and marriage-matching on-demand loading remain intact', () => {
  assert.match(html, /smv-v260-lazy-calculation-engines/);
  assert.match(html, /__smvEnsureCalculationNarrativeEngines/);
  assert.match(html, /smvMarriageMatching/);
  assert.match(html, /IntersectionObserver/);
  assert.match(html, /if\(location\.hash==='#smvMarriageMatching'\)load\(\)/);
  assert.match(html, /\},\{rootMargin:'0px'\}\)/,
    'Marriage Matching should load when its section enters the viewport, not 700px before it');
});

test('published Horoscope and Calendar APK cards both use the public release Worker', () => {
  const publicWorkerConfig = '<script id="smv-apk-release-api-config">window.SMV_APK_RELEASE_API_URL = window.SMV_APK_RELEASE_API_URL || "https://smv-astro-apk-release-api.astroservices.workers.dev";</script>';
  assert.ok(html.includes(publicWorkerConfig), 'Horoscope page must configure the public APK release Worker');
  assert.ok(calendarHtml.includes(publicWorkerConfig), 'Calendar page must configure the public APK release Worker');
  // Keep the Worker configuration before the loader; its cache-busting query may change.
  assert.ok(html.indexOf(publicWorkerConfig) < html.indexOf('android-apk-download.mjs'));
  assert.ok(calendarHtml.indexOf(publicWorkerConfig) < calendarHtml.indexOf('android-apk-download.mjs'));
});
