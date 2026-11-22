const ROOT_HOSTS = new Set(['smvastroservices.in', 'www.smvastroservices.in']);
const HOROSCOPE_HOST = 'horoscope.smvastroservices.in';
const CALENDAR_HOST = 'calendar.smvastroservices.in';

const CALENDAR_ROOT_FILES = new Set([
  '/admin.html',
  '/sw.js',
  '/calendar-pwa.mjs',
  '/rasi-palan-periods.mjs',
  '/manifest-en.webmanifest',
  '/manifest-ta.webmanifest'
]);

/**
 * Resolve a custom product hostname to the corresponding asset path in the
 * single Cloudflare Pages project's /public output. Returns null for hosts
 * whose paths must remain unchanged.
 */
export function resolveSmvPagesAssetPath(hostname, pathname) {
  const host = String(hostname || '').toLowerCase();
  const path = String(pathname || '/');

  if (host === HOROSCOPE_HOST) {
    if (path.startsWith('/horoscope/')) return path;
    return '/horoscope' + (path === '/' ? '/' : path);
  }

  if (host === CALENDAR_HOST) {
    if (path === '/' || path === '/index.html') {
      return '/horoscope/calendar/index.html';
    }
    if (CALENDAR_ROOT_FILES.has(path)) {
      return '/horoscope/calendar' + path;
    }
    if (path.startsWith('/assets/')) {
      return '/horoscope' + path;
    }
    if (path.startsWith('/horoscope/')) {
      return path;
    }
    return '/horoscope' + path;
  }

  if (ROOT_HOSTS.has(host)) return null;
  return null;
}
