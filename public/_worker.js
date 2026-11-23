const PAGES_DEV_HOST = 'smvastroservices.pages.dev';

// Canonical entry paths for the standalone product hosts. The Worker serves
// the existing product folders while keeping the public root URL unchanged.
const PRODUCT_HOST_ENTRY_PATHS = Object.freeze({
  'horoscope.smvastroservices.in': '/horoscope/',
  'calendar.smvastroservices.in': '/horoscope/calendar/'
});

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
    const methodCanServe = request.method === 'GET' || request.method === 'HEAD';
    const productEntryPath = PRODUCT_HOST_ENTRY_PATHS[url.hostname.toLowerCase()];

    // Internally serve each product's existing Pages folder at its own public
    // root. Unlike an HTTP redirect, this keeps the browser at the canonical
    // URL (e.g. https://horoscope.smvastroservices.in/).
    if (methodCanServe && productEntryPath && url.pathname === '/') {
      const assetUrl = new URL(request.url);
      assetUrl.pathname = productEntryPath;
      const response = await env.ASSETS.fetch(new Request(assetUrl.toString(), request));
      const contentType = response.headers.get('Content-Type') || '';

      // Relative JS, CSS, images, manifests and Service Worker URLs in the
      // existing product page must resolve from its real Pages subdirectory,
      // even though the browser address remains at the public root.
      if (request.method === 'HEAD' || response.status !== 200 || !contentType.toLowerCase().includes('text/html')) {
        return response;
      }

      return new HTMLRewriter()
        .on('head', {
          element(element) {
            element.prepend('<base href="' + productEntryPath + '">', { html: true });
          }
        })
        .transform(response);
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
