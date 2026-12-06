import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const baseRef = process.argv[2] || 'origin/main';
const apps = [
  { name: 'SMV ASTRO', worker: 'public/sw.js', scope: isAstroAsset },
  { name: 'SMV HOROSCOPE', worker: 'public/horoscope/sw.js', scope: isHoroscopeAsset },
  { name: 'SMV CALENDAR', worker: 'public/horoscope/calendar/sw.js', scope: isCalendarAsset }
];
const changedText = execFileSync('git', ['diff', '--name-only', baseRef + '...HEAD'], { encoding: 'utf8' });
const changed = changedText.split(/\r?\n/).filter(Boolean);
const publicChanged = changed.some(path => path.startsWith('public/'));

if (!publicChanged) {
  console.log('PASS: No public source changed; app-scoped cache releases are unchanged.');
  process.exit(0);
}

const tracked = execFileSync('git', ['ls-files', '-z', 'public'], { encoding: 'utf8' })
  .split('\0').filter(Boolean).sort();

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

function normalizedSource(path) {
  let source = readFileSync(path);
  if (apps.some(app => app.worker === path)) {
    const text = source.toString('utf8');
    const marker = /(const SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*)(?:'[^']+'|[A-Za-z0-9-]+)(\s*:\s*)(?:'[^']+'|[A-Za-z0-9-]+)/;
    if (!marker.test(text)) throw new Error(path + ' does not declare the expected host-specific SMV_CACHE_RELEASE.');
    source = Buffer.from(text.replace(marker, '$1__PAGES_DEV_RELEASE__$2__PRODUCTION_RELEASE__'));
  }
  return source;
}
function releaseFor(paths) {
  const hash = createHash('sha256');
  for (const path of paths) {
    hash.update(path, 'utf8');
    hash.update(Buffer.from([0]));
    hash.update(normalizedSource(path));
    hash.update(Buffer.from([0]));
  }
  return 'smv-' + hash.digest('hex').slice(0, 16);
}
for (const app of apps) {
  const source = readFileSync(app.worker, 'utf8');
  const baseSource = execFileSync('git', ['show', baseRef + ':' + app.worker], { encoding: 'utf8' });
  const marker = /(const SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*)(?:'[^']+'|[A-Za-z0-9-]+)(\s*:\s*)(?:'[^']+'|[A-Za-z0-9-]+)/;
  const baseValues = /const SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'([^']+)'\s*:\s*'([^']+)'/.exec(baseSource);
  if (!marker.test(source) || !baseValues) throw new Error(app.worker + ' does not declare the expected host-specific SMV_CACHE_RELEASE.');

  const dependencyChanges = changed.filter(path => path !== app.worker && app.scope(path));
  const normalizedCurrentWorker = source.replace(marker, '$1__PAGES_DEV_RELEASE__$2__PRODUCTION_RELEASE__');
  const normalizedBaseWorker = baseSource.replace(marker, '$1__PAGES_DEV_RELEASE__$2__PRODUCTION_RELEASE__');
  const workerSourceChanged = changed.includes(app.worker) && normalizedCurrentWorker !== normalizedBaseWorker;

  if (dependencyChanges.length === 0 && !workerSourceChanged) {
    // A different app's source change must not bump this app's cache namespace.
    // Also repair any stale marker left by an earlier over-broad cache sync.
    const restored = source.replace(marker, "$1'" + baseValues[1] + "'$2'" + baseValues[2] + "'");
    if (restored !== source) writeFileSync(app.worker, restored, 'utf8');
    console.log(app.name + ' cache release unchanged: ' + baseValues[1] + ' / ' + baseValues[2]);
    continue;
  }

  const appFiles = [...new Set([app.worker, ...tracked.filter(app.scope)])].sort();
  const pagesRelease = releaseFor(appFiles);
  const productionRelease = releaseFor(appFiles.filter(path => !isPagesDevOnly(path)));
  const updated = source.replace(marker, "$1'" + pagesRelease + "'$2'" + productionRelease + "'");
  if (updated !== source) writeFileSync(app.worker, updated, 'utf8');
  console.log(app.name + ' Pages.dev: ' + pagesRelease);
  console.log(app.name + ' production: ' + productionRelease);
}
console.log('Generated app-scoped cache releases from each app dependency set.');
