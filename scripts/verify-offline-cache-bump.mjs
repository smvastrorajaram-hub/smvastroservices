import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const baseRef = process.argv[2] || 'origin/main';
const changedText = execFileSync('git', ['diff', '--name-only', baseRef + '...HEAD'], { encoding: 'utf8' });
const changed = new Set(changedText.split(/\r?\n/).filter(Boolean));
const apps = [
  { name: 'SMV ASTRO', worker: 'public/sw.js', scope: isAstroAsset, cache: "APP_SHELL_CACHE='smv-astro-shell-'+SMV_CACHE_RELEASE" },
  { name: 'SMV HOROSCOPE', worker: 'public/horoscope/sw.js', scope: isHoroscopeAsset, cache: "SHELL_CACHE='smv-horoscope-shell-'+SMV_CACHE_RELEASE" },
  { name: 'SMV CALENDAR', worker: 'public/horoscope/calendar/sw.js', scope: isCalendarAsset, cache: "CACHE='smv-calendar-forecast-assets-'+SMV_CACHE_RELEASE" }
];
const changedPublicFiles = [...changed].filter(path => path.startsWith('public/'));

function isPagesDevOnly(path) {
  return path.startsWith('public/pages-dev-') || path.split('/').pop().startsWith('pages-dev-');
}
function isSharedHelper(path) {
  return isPagesDevOnly(path) || path.split('/').pop().startsWith('pages-dev-');
}
function isAstroAsset(path) {
  return (path.startsWith('public/') && !path.startsWith('public/horoscope/')) ||
    path.startsWith('public/horoscope/offline/places/') || isSharedHelper(path);
}
function isHoroscopeAsset(path) {
  return (path.startsWith('public/horoscope/') && path !== 'public/horoscope/calendar/sw.js') || isSharedHelper(path);
}
function isCalendarAsset(path) {
  if (path === 'public/horoscope/calendar/sw.js' || path.startsWith('public/horoscope/calendar/')) return true;
  if (isSharedHelper(path)) return true;
  // Transit-event calculators are HOROSCOPE-only, not CALENDAR dependencies.
  if (path === 'public/horoscope/offline/saturn-transit.browser.mjs' ||
      path === 'public/horoscope/offline/jupiter-transit.browser.mjs' ||
      path === 'public/horoscope/offline/saturn-transit-events.browser.mjs' ||
      path === 'public/horoscope/offline/transit-event-display.browser.mjs') return false;
  return /^public\/horoscope\/(?:daily-calendar(?:\.|$)|calendar-[^/]*|calendar-pancha-pakshi\.[^/]+|tamil-day-classifications\.mjs|location-search-online-offline\.js|offline\/|assets\/(?:favicon-calendar\.(?:png|ico)|pwa-calendar-[^/]+|android-app-icon-calendar(?:-source)?\.(?:svg|png)|smv-calendar-website\.webp))/.test(path);
}
function normalizeWorkerRelease(source) {
  return source.replace(
    /(const SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*)'[^']+'(\s*:\s*)'[^']+'/,
    '$1__PAGES_DEV_RELEASE__$2__PRODUCTION_RELEASE__'
  );
}
function releasePair(source, path) {
  const match = /const SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'([^']+)'\s*:\s*'([^']+)'/.exec(source);
  assert.ok(match, path + ' must declare host-specific SMV_CACHE_RELEASE');
  return { pages: match[1], production: match[2] };
}
function readBase(path) {
  return execFileSync('git', ['show', baseRef + ':' + path], { encoding: 'utf8' });
}
let checked = 0;
for (const app of apps) {
  const appChangedFiles = changedPublicFiles.filter(path => path !== app.worker && app.scope(path));
  const workerChanged = changed.has(app.worker) &&
    normalizeWorkerRelease(readFileSync(app.worker, 'utf8')) !== normalizeWorkerRelease(readBase(app.worker));
  const appSourceChanged = appChangedFiles.length > 0 || workerChanged;
  const current = releasePair(readFileSync(app.worker, 'utf8'), app.worker);
  const previous = releasePair(readBase(app.worker), app.worker);
  assert.ok(readFileSync(app.worker, 'utf8').includes(app.cache), app.worker + ' must derive its cache namespace from its own release.');
  if (!appSourceChanged) {
    assert.deepEqual(current, previous, app.name + ' cache releases must remain unchanged when its dependency set is untouched.');
    continue;
  }
  assert.ok(changed.has(app.worker), app.name + ' source changed but its Service Worker was not updated.');
  assert.notEqual(current.pages, previous.pages, app.name + ' Pages.dev cache release must change with its source graph.');
  const productionSourceChanged = appChangedFiles.some(path => !isPagesDevOnly(path)) ||
    (workerChanged && !isPagesDevOnly(app.worker));
  if (productionSourceChanged) {
    assert.notEqual(current.production, previous.production, app.name + ' production cache release must change with its production source graph.');
  } else {
    assert.equal(current.production, previous.production, app.name + ' production cache release must remain unchanged for Pages.dev-only changes.');
  }
  checked++;
}
console.log('PASS: app-scoped cache release verification; ' + checked + ' affected app(s) updated and unaffected app(s) preserved.');
