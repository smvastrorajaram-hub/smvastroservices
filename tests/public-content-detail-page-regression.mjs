import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [homeModule, homeHtml, detailHtml, serviceWorker, readerCss, productionWorkerConfig, responseHeaders, staticDeployWorkflow, browserSmoke] = await Promise.all([
  read('../public/smvastro.mjs'),
  read('../public/index.html'),
  read('../public/content.html'),
  read('../public/sw.js'),
  read('../public/smv-ui.css'),
  read('../cloudflare/backend-api/wrangler.production.jsonc'),
  read('../public/_headers'),
  read('../.github/workflows/static.yml'),
  read('../tests/public-blog-browser-smoke.mjs')
]);

const renderStart = homeModule.indexOf('function smvRenderPublicContent(items){');
const renderEnd = homeModule.indexOf('\nlet smvPublicContentLoadRequest=null;', renderStart);
const renderer = renderStart >= 0 && renderEnd > renderStart
  ? homeModule.slice(renderStart, renderEnd)
  : '';

test('Homepage opens Blog details in a new window and restores the original Media players and downloads', () => {
  assert.ok(renderer, 'public content renderer must exist');
  assert.match(renderer, /smv-public-title-list/);
  assert.match(renderer, /renderBlogTitleList/);
  assert.match(renderer, /content\?id=/);
  assert.match(renderer, /target="_blank" rel="noopener noreferrer"/);
  assert.match(renderer, /encodeURIComponent\(String\(item\.id\)\)/);
  assert.match(renderer, /escapeHtml\(item\.title/);
  assert.match(renderer, /kind==="blog"/);
  assert.match(renderer, /kind==="media"/);
  assert.match(renderer, /mediaTypeRank/);
  assert.match(renderer, /media-video/);
  assert.match(renderer, /media-music/);
  assert.match(renderer, /media-pdf/);
  assert.match(renderer, /media-image/);
  assert.match(renderer, /<video controls preload="none" playsinline/);
  assert.match(renderer, /<audio controls preload="none"/);
  assert.match(renderer, /DOWNLOAD PDF/);
  assert.match(renderer, /href="\$\{escapeHtml\(x\.url\)\}" target="_blank" rel="noopener" download/);
  assert.doesNotMatch(renderer, /renderBlogTitleList\(orderedMedia/);
  assert.doesNotMatch(renderer, /orderedMedia\.map\(item=>/);
});

test('Homepage retains both content sections and uses the updated module and stylesheet', () => {
  assert.match(homeHtml, /id="publicBlogs"/);
  assert.match(homeHtml, /id="publicMedia"/);
  assert.match(homeHtml, /smv-ui\.css\?v=20261206-blog-media-title-links-v1/);
  assert.match(homeHtml, /smvastro\.mjs\?v=20261210-price-only-admin-cold-start-v4/);
});

test('Dedicated reader is a single content layer without site header or navigation buttons', () => {
  assert.match(detailHtml, /body class="smv-v12-theme smv-content-reader"/);
  assert.match(detailHtml, /smv-content-reader-wrap/);
  assert.match(detailHtml, /smv-content-reader-title/);
  assert.match(detailHtml, /smv-content-reader-summary/);
  assert.doesNotMatch(detailHtml, /smv-master-top|smv9-header|smv9-menu|smv-content-detail-back|smvContentHeader/);
  assert.match(detailHtml, /smv-ui\.css\?v=20261206-content-reader-single-layer-v2/);
  assert.match(readerCss, /\.smv-content-reader-wrap\s*\{/);
  assert.match(readerCss, /\.smv-content-reader-body\s*\{/);
  assert.match(readerCss, /font-family:Georgia/);
  const readerStyleStart = readerCss.indexOf('/* Standalone public content reader');
  assert.ok(readerStyleStart >= 0, 'standalone reader styles must be present');
  assert.doesNotMatch(readerCss.slice(readerStyleStart), /display:\s*grid|grid-template-columns/);
});

test('Reader client script has valid JavaScript syntax', () => {
  const scriptStart = detailHtml.indexOf('<script>');
  const scriptEnd = detailHtml.indexOf('</script>', scriptStart + 8);
  assert.ok(scriptStart >= 0 && scriptEnd > scriptStart, 'reader client script must be present');
  assert.doesNotThrow(() => new Function(detailHtml.slice(scriptStart + 8, scriptEnd)));
});

test('Dedicated page reads published English content without requiring login', () => {
  assert.match(detailHtml, /smvastroservices\.astroservices\.workers\.dev\/public\/content/);
  assert.match(detailHtml, /credentials:\s*'omit'/);
  assert.match(detailHtml, /entry\.published\s*===\s*true/);
  assert.match(detailHtml, /entry\.language\s*===\s*'en'/);
  assert.match(detailHtml, /new URLSearchParams\(location\.search\)/);
  assert.match(detailHtml, /contentId/);
  assert.match(detailHtml, /textContent\s*=/);
  assert.doesNotMatch(detailHtml, /\.innerHTML\s*=/);
});

test('Blog articles render the full text and media types get their own native player or viewer', () => {
  for (const token of [
    "item.kind === 'blog'",
    "item.bodyUrl",
    "item.coverUrl",
    "kind === 'image'",
    "kind === 'video'",
    "kind === 'music'",
    "kind === 'pdf'",
    "document.createElement('video')",
    "document.createElement('audio')",
    "document.createElement('iframe')",
    "download.textContent = 'Download PDF'",
    "viewer.src = mediaUrl",
    "download.href = attachmentUrl(mediaUrl)"
  ]) {
    assert.ok(detailHtml.includes(token), 'missing reader feature: ' + token);
  }
  assert.ok((detailHtml.match(/node\.controls = true/g) || []).length >= 2, 'video and music must expose independent native controls');
  assert.match(detailHtml, /function attachmentUrl\(value\)/);
  assert.match(detailHtml, /fl_attachment/);
});

test('Production public-content API accepts the www host and Pages.dev host', () => {
  assert.match(
    productionWorkerConfig,
    /"ALLOWED_ORIGINS": "https:\/\/smvastroservices\.in,https:\/\/www\.smvastroservices\.in,https:\/\/smvastroservices\.pages\.dev/
  );
});


test('Cloudinary PDF iframe is permitted by the production Content Security Policy', () => {
  const csp = responseHeaders.split('Content-Security-Policy:')[1]?.split('\n')[0] || '';
  assert.match(csp, /frame-src[^;]*https:\/\/res\.cloudinary\.com/);
  assert.match(csp, /media-src[^;]*https:/);
});

test('Blog detail reader retries transient metadata failures and shares the homepage last-good public-content snapshot', () => {
  assert.match(detailHtml, /const PUBLIC_CONTENT_CACHE_KEY = 'smv-public-content-last-good-v1'/);
  assert.match(detailHtml, /async function fetchJsonWithRetry\(url, label, cacheMode = 'no-store'\)/);
  assert.match(detailHtml, /attempt < 3/);
  assert.match(detailHtml, /setTimeout\(\(\) => controller\.abort\(\), 12000\)/);
  assert.match(detailHtml, /credentials: 'omit'/);
  assert.match(detailHtml, /status >= 500 \|\| status === 408 \|\| status === 429/);
  assert.match(detailHtml, /saveLastGoodPublicContent\(items\)/);
  assert.match(detailHtml, /const lastGoodSnapshot = readLastGoodPublicContent\(\)/);
  assert.match(detailHtml, /snapshotAge <= 2 \* 60 \* 1000/);
  assert.match(detailHtml, /items = lastGoodSnapshot\.items/);
  assert.match(detailHtml, /items = lastGoodSnapshot\?\.items \|\| null/);
  assert.match(detailHtml, /fetchJsonWithRetry\(CONTENT_API, 'Published content', 'no-store'\)/);
});

test('A fresh homepage snapshot renders the Blog detail immediately and refreshes the public list in the background', () => {
  assert.match(detailHtml, /const snapshotAge = lastGoodSnapshot \? Date\.now\(\) - Number\(lastGoodSnapshot\.savedAt \|\| 0\) : Infinity/);
  assert.match(detailHtml, /if \(hasFreshSnapshot\)/);
  assert.match(detailHtml, /items = lastGoodSnapshot\.items/);
  assert.match(detailHtml, /fetchJsonWithRetry\(CONTENT_API, 'Published content', 'no-store'\)[\s\S]*?\.then\(payload/);
  assert.match(detailHtml, /\.catch\(\(\) => \{\}\)/);
});

test('Blog body JSON is retried and the last successful article text is kept per Blog ID', () => {
  assert.match(detailHtml, /const BLOG_BODY_CACHE_PREFIX = 'smv-public-blog-body-v1:'/);
  assert.match(detailHtml, /fetchJsonWithRetry\(url, 'Article text', 'default'\)/);
  assert.match(detailHtml, /saveLastGoodBlogBody\(contentId, payload\.body\)/);
  assert.match(detailHtml, /readLastGoodBlogBody\(contentId\)/);
  assert.match(detailHtml, /body\.textContent = cachedBody/);
  assert.match(detailHtml, /payload\.id && String\(payload\.id\) !== contentId/);
});

test('Website-only Blog detail fix rotates the root ASTRO app-shell cache', () => {
  assert.match(serviceWorker, /smv-20261210-price-only-admin-cold-start-v4/);
  assert.match(serviceWorker, /smv-20261210-price-only-admin-cold-start-prod-v4/);
  assert.match(detailHtml, /smv-content-reader-wrap/);
  assert.match(detailHtml, /document\.createElement\('video'\)/);
  assert.match(detailHtml, /document\.createElement\('audio'\)/);
  assert.match(detailHtml, /document\.createElement\('iframe'\)/);
});

test('Cloudflare Pages Git deployment is verified on both production website aliases', () => {
  assert.match(staticDeployWorkflow, /name: Verify SMV ASTRO Cloudflare Pages deployment/);
  assert.match(staticDeployWorkflow, /verify_host "smvastroservices\.in"/);
  assert.match(staticDeployWorkflow, /verify_host "smvastroservices\.pages\.dev"/);
  assert.match(staticDeployWorkflow, /EXPECTED_PAGES_SW_RELEASE/);
  assert.match(staticDeployWorkflow, /EXPECTED_PROD_SW_RELEASE/);
  assert.match(staticDeployWorkflow, /node tests\/public-blog-browser-smoke\.mjs/);
  assert.doesNotMatch(staticDeployWorkflow, /wrangler pages deploy|CLOUDFLARE_API_TOKEN|CLOUDFLARE_PAGES_API_TOKEN/);
  assert.doesNotMatch(staticDeployWorkflow, /actions\/configure-pages@v5|actions\/deploy-pages@v5/);
  assert.doesNotMatch(staticDeployWorkflow, /smv-horoscope-pwa|smv-calendar-pwa/);
});

test('Live Chromium smoke uses the homepage cache, opens a real Blog popup and checks the full article body', () => {
  assert.match(browserSmoke, /https:\/\/smvastroservices\.in/);
  assert.match(browserSmoke, /https:\/\/smvastroservices\.pages\.dev/);
  assert.match(browserSmoke, /smv-public-content-last-good-v1/);
  assert.match(browserSmoke, /window\.__smvNavigatePublic\('publicBlogs'/);
  assert.match(browserSmoke, /void window\.__smvEnsurePublicContent\(\)\.catch\(\(\) => \{\}\)/);
  assert.match(browserSmoke, /page\.once\('popup'/);
  assert.match(browserSmoke, /Transit Period: 5 December 2026/);
  assert.match(browserSmoke, /Rahu Transit: Capricorn/);
  assert.match(browserSmoke, /Ketu Transit: Cancer/);
  assert.match(browserSmoke, /article\.body\.includes\(fragment\)/);
});

test('PWA app shell pre-caches the content page and rotates its app-shell cache', () => {
  assert.match(serviceWorker, /'\.\/content\.html'/);
  assert.match(serviceWorker, /'\.\/content'/);
  assert.match(serviceWorker, /smv-20261210-price-only-admin-cold-start-v4/);
  assert.match(serviceWorker, /smv-20261210-price-only-admin-cold-start-prod-v4/);
  assert.match(serviceWorker, /SMV_CACHE_RELEASE\s*=\s*IS_PAGES_DEV_HOST\s*\?\s*'[^']+'\s*:\s*'[^']+'/);
  assert.match(serviceWorker, /APP_SHELL_CACHE='smv-astro-shell-'\+SMV_CACHE_RELEASE/);
  assert.ok(serviceWorker.split("'./content.html'").length >= 3, 'content.html must be present in both the app-shell and required app-shell lists');
});
