import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [homeModule, homeHtml, detailHtml, serviceWorker] = await Promise.all([
  read('../public/smvastro.mjs'),
  read('../public/index.html'),
  read('../public/content.html'),
  read('../public/sw.js')
]);

const renderStart = homeModule.indexOf('function smvRenderPublicContent(items){');
const renderEnd = homeModule.indexOf('\nlet smvPublicContentLoadRequest=null;', renderStart);
const renderer = renderStart >= 0 && renderEnd > renderStart
  ? homeModule.slice(renderStart, renderEnd)
  : '';

test('Homepage renders only published Blog and Media titles as detail-page links', () => {
  assert.ok(renderer, 'public content renderer must exist');
  assert.match(renderer, /smv-public-title-list/);
  assert.match(renderer, /content\.html\?id=/);
  assert.match(renderer, /encodeURIComponent\(String\(item\.id\)\)/);
  assert.match(renderer, /escapeHtml\(item\.title/);
  assert.match(renderer, /kind==="blog"/);
  assert.match(renderer, /kind==="media"/);
  assert.doesNotMatch(renderer, /smvArmLazyBlogBodies|data-smv-blog-body|content-thumb|media-card|DOWNLOAD PDF|<video|<audio/);
  assert.doesNotMatch(renderer, /item\.summary|item\.description|item\.url/);
});

test('Homepage retains both content sections and uses the updated module and stylesheet', () => {
  assert.match(homeHtml, /id="publicBlogs"/);
  assert.match(homeHtml, /id="publicMedia"/);
  assert.match(homeHtml, /smv-ui\.css\?v=20261206-blog-media-title-links-v1/);
  assert.match(homeHtml, /smvastro\.mjs\?v=20261206-blog-media-detail-pages-v1/);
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

test('Dedicated page supports blog text and each existing media type', () => {
  for (const token of ["item.kind === 'blog'", "item.bodyUrl", "item.coverUrl", "kind === 'image'", "kind === 'video'", "kind === 'music'", "kind === 'pdf'"]) {
    assert.ok(detailHtml.includes(token), 'missing detail renderer support: ' + token);
  }
});

test('PWA app shell pre-caches the content page and rotates its app-shell cache', () => {
  assert.match(serviceWorker, /'\.\/content\.html'/);
  assert.match(serviceWorker, /SMV_CACHE_RELEASE\\s*=\\s*IS_PAGES_DEV_HOST\\s*\\?\\s*'[^']+'\\s*:\\s*'[^']+'/);
  assert.match(serviceWorker, /APP_SHELL_CACHE='smv-astro-shell-'\\+SMV_CACHE_RELEASE/);
  assert.ok(serviceWorker.split("'./content.html'").length >= 3, 'content.html must be present in both the app-shell and required app-shell lists');
});
