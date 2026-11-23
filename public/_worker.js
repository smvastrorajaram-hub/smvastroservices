const PAGES_DEV_HOST = 'smvastroservices.pages.dev';
const HOROSCOPE_HOST = 'horoscope.smvastroservices.in';
const CALENDAR_HOST = 'calendar.smvastroservices.in';

export function mapEmbeddedProductPath(host, pathname) {
  const path = String(pathname || '/');
  if (host === HOROSCOPE_HOST) {
    if (path === '/' || path === '/index.html' || path === '/horoscope' || path === '/horoscope/') return '/horoscope/index.html';
    if (path.startsWith('/horoscope/')) return path;
    return '/horoscope' + path;
  }
  if (host === CALENDAR_HOST) {
    if (path === '/' || path === '/index.html') return '/horoscope/calendar/index.html';
    if ([
      '/admin.html', '/ads.txt', '/sw.js', '/calendar-admin.mjs',
      '/calendar-pwa.mjs', '/calendar-rasi-palan.css',
      '/calendar-rasi-palan.mjs', '/rasi-palan-periods.mjs', '/manifest-en.webmanifest',
      '/manifest-ta.webmanifest'
    ].includes(path)) return '/horoscope/calendar' + path;
    if (path.startsWith('/assets/')) return '/horoscope' + path;
    if (path.startsWith('/horoscope/')) return path;
    return '/horoscope' + path;
  }
  return path;
}

const SITEMAP_PATHS = Object.freeze([
  '/',
  '/horoscope/',
  '/horoscope/calendar/',
  '/tamil-horoscope/',
  '/marriage-matching/',
  '/astrology-services/',
  '/customer-registration/',
  '/astrologer-registration/',
  '/astrology-guides/',
  '/astrology-guides/birth-chart-basics/',
  '/astrology-guides/twelve-houses/',
  '/astrology-guides/27-nakshatras/',
  '/astrology-guides/panchangam/',
  '/astrology-guides/lahiri-thirukanitham/',
  '/astrology-guides/marriage-porutham/',
  '/astrology-guides/dasha-bhukti/',
  '/astrology-guides/graha-drishti/',
  '/astrology-guides/calculation-method/',
  '/privacy.html',
  '/terms.html',
  '/sitemap.html'
]);

function pagesRobots() {
  return new Response(
    'User-agent: *\nAllow: /\n\nSitemap: https://' + PAGES_DEV_HOST + '/sitemap.xml\n',
    {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff'
      }
    }
  );
}

function pagesAds() {
  return new Response('google.com, pub-8603281557754018, DIRECT, f08c47fec0942fa0\n', {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

function pagesSitemap() {
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = SITEMAP_PATHS.map(path =>
    '  <url><loc>https://' + PAGES_DEV_HOST + path + '</loc><lastmod>' + lastmod + '</lastmod></url>'
  ).join('\n');
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls + '\n</urlset>\n',
    {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff'
      }
    }
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' || request.method === 'HEAD') {
      const embeddedPath = mapEmbeddedProductPath(url.hostname, url.pathname);
      if (embeddedPath !== url.pathname) {
        const assetUrl = new URL(embeddedPath + url.search, url.origin);
        return env.ASSETS.fetch(new Request(assetUrl.toString(), request));
      }
    }
    if (url.hostname === PAGES_DEV_HOST &&
        (request.method === 'GET' || request.method === 'HEAD')) {
      let response = null;
      if (url.pathname === '/robots.txt') response = pagesRobots();
      else if (url.pathname === '/sitemap.xml') response = pagesSitemap();
      else if (url.pathname === '/ads.txt') response = pagesAds();
      if (response) {
        if (request.method === 'HEAD') {
          return new Response(null, { status: response.status, headers: response.headers });
        }
        return response;
      }
    }
    return env.ASSETS.fetch(request);
  }
};
