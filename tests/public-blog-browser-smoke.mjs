import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const blogId = 'Fiip2LKJ1DkacwNyCmjV';
const expectedTitle = 'Rahu–Ketu Transit Details (2026–2028)';
const expectedBodyFragments = [
  'Transit Period: 5 December 2026 – 24 June 2028',
  'Calculation System: Vedic Sidereal Astrology',
  'Ayanamsha: Lahiri',
  'Rahu Transit: Capricorn (Makara Rasi)',
  'Ketu Transit: Cancer (Karka Rasi)',
  'The actual results of these transits should be assessed according to the individual'
];
const hosts = [
  'https://smvastroservices.in',
  'https://smvastroservices.pages.dev'
];

const browser = await puppeteer.launch({
  args: chromium.args,
  defaultViewport: chromium.defaultViewport,
  executablePath: await chromium.executablePath(),
  headless: chromium.headless
});

try {
  for (const origin of hosts) {
    const page = await browser.newPage();
    page.setDefaultTimeout(90000);
    page.setDefaultNavigationTimeout(90000);

    const consoleErrors = [];
    const pageErrors = [];
    const apiResponses = [];
    page.on('console', message => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', error => pageErrors.push(error?.message || String(error || 'Unknown browser page error.')));
    page.on('response', async response => {
      if (response.url().includes('/public/content')) {
        const entry = { status: response.status(), url: response.url(), blogs: [] };
        try {
          const payload = await response.json();
          entry.blogs = (Array.isArray(payload?.items) ? payload.items : [])
            .filter(item => item?.kind === 'blog')
            .map(item => ({
              id: String(item.id || ''),
              title: String(item.title || ''),
              published: item.published === true,
              language: String(item.language || ''),
              bodyUrl: String(item.bodyUrl || '')
            }));
        } catch (error) {
          entry.parseError = error?.message || String(error);
        }
        apiResponses.push(entry);
      }
    });

    const response = await page.goto(origin + '/', {
      waitUntil: 'domcontentloaded',
      timeout: 90000
    });
    assert.equal(response?.status(), 200, origin + ' homepage must return HTTP 200');

    await page.waitForSelector('#smv-content-hub', { timeout: 60000 });
    await page.waitForFunction(() =>
      typeof window.__smvNavigatePublic === 'function' &&
      typeof window.__smvEnsurePublicContent === 'function',
      { timeout: 60000 }
    );

    // Use the website's own public Blog navigation route. This reveals the
    // content section and invokes its lazy public-content loader exactly as
    // the Blog navigation control does.
    const navigationStarted = await page.evaluate(() => {
      const hub = document.getElementById('smv-content-hub');
      if (!hub) throw new Error('Public content section is missing.');
      const opened = window.__smvNavigatePublic('publicBlogs', { historyMode: 'none' });
      if (opened !== true) throw new Error('The website Blog navigation route did not open.');
      // Start the site's own loader. Let Puppeteer wait on the resulting DOM
      // instead of awaiting the app-owned promise inside page.evaluate().
      void window.__smvEnsurePublicContent().catch(() => {});
      return !hub.classList.contains('hidden');
    });
    assert.equal(navigationStarted, true,
      origin + ' Blog navigation must reveal the content section');

    let listWaitError = '';
    try {
      await page.waitForSelector('#publicBlogs a.smv-content-title-link', {
        visible: true,
        timeout: 30000
      });
    } catch (error) {
      listWaitError = error?.message || String(error);
    }
    await new Promise(resolve => setTimeout(resolve, 150));

    const navigationResult = await page.evaluate(() => {
      let snapshot = null;
      let storageError = '';
      try {
        snapshot = JSON.parse(localStorage.getItem('smv-public-content-last-good-v1') || 'null');
      } catch (error) {
        storageError = error?.message || String(error);
      }
      const items = Array.isArray(snapshot?.items) ? snapshot.items : [];
      const links = Array.from(document.querySelectorAll('#publicBlogs a.smv-content-title-link')).map(link => ({
        title: link.textContent.trim(),
        href: link.href,
        id: (() => { try { return new URL(link.href).searchParams.get('id') || ''; } catch (_) { return ''; } })(),
        target: link.getAttribute('target') || ''
      }));
      return {
        hubVisible: !document.getElementById('smv-content-hub')?.classList.contains('hidden'),
        linkCount: links.length,
        blogText: document.getElementById('publicBlogs')?.textContent || '',
        links,
        snapshot: {
          available: snapshot?.version === 1 && items.length > 0,
          itemCount: items.length,
          blogs: items.filter(item => item?.kind === 'blog').map(item => ({
            id: String(item.id || ''),
            title: String(item.title || ''),
            published: item.published === true,
            language: String(item.language || ''),
            bodyUrl: String(item.bodyUrl || '')
          })),
          storageError
        }
      };
    });

    if (navigationResult.linkCount === 0) {
      throw new Error(origin + ' Blog list did not render within 30 seconds. ' +
        'DOM wait: ' + listWaitError +
        '; API responses: ' + JSON.stringify(apiResponses) +
        '; visible text: ' + navigationResult.blogText +
        '; snapshot: ' + JSON.stringify(navigationResult.snapshot) +
        '; page errors: ' + JSON.stringify(pageErrors) +
        '; console errors: ' + JSON.stringify(consoleErrors));
    }

    const expectedBlogTitle = 'Rahu–Ketu Transit Details (2026–2028)';
    const targetBlog = navigationResult.links.find(link => link.title === expectedBlogTitle);
    if (!targetBlog) {
      throw new Error(origin + ' Blog list does not contain the expected title. API responses: ' +
        JSON.stringify(apiResponses) + '; links: ' + JSON.stringify(navigationResult.links) +
        '; snapshot: ' + JSON.stringify(navigationResult.snapshot) +
        '; page errors: ' + JSON.stringify(pageErrors) +
        '; console errors: ' + JSON.stringify(consoleErrors));
    }
    const targetId = targetBlog.id;
    assert.ok(targetId, origin + ' expected Blog link has no content ID: ' + JSON.stringify(targetBlog));
    const blogSelector = '#publicBlogs a.smv-content-title-link[href*="' + targetId + '"]';
    console.log(origin + ' Blog link diagnostic: ' + JSON.stringify(targetBlog));
    console.log(origin + ' API Blog diagnostic: ' + JSON.stringify(apiResponses));
    console.log(origin + ' homepage snapshot diagnostic: ' + JSON.stringify(navigationResult.snapshot));
    await page.waitForSelector(blogSelector, { visible: true, timeout: 30000 });

    const targetBlank = await page.$eval(blogSelector, link =>
      String(link.getAttribute('target') || '').toLowerCase() === '_blank');
    assert.equal(targetBlank, true, origin + ' Blog title must request a new browser tab');

    // Compare ordinary same-tab navigation against target=_blank popup navigation.
    const directPage = await browser.newPage();
    const directFailures = [];
    directPage.on('requestfailed', request => directFailures.push({
      url: request.url(),
      error: request.failure()?.errorText || ''
    }));
    let directResponse = null;
    let directNavigationError = '';
    try {
      directResponse = await directPage.goto(targetBlog.href, {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      });
      await directPage.waitForSelector('#smvContentStatus', { timeout: 15000 }).catch(() => {});
    } catch (error) {
      directNavigationError = error?.message || String(error);
    }
    let directState = null;
    try {
      directState = await directPage.evaluate(() => ({
        url: location.href,
        readyState: document.readyState,
        status: document.getElementById('smvContentStatus')?.textContent || '',
        title: document.getElementById('smvContentTitle')?.textContent || '',
        bodyText: document.getElementById('smvContentBody')?.textContent || ''
      }));
    } catch (error) {
      directState = { url: directPage.url(), error: error?.message || String(error) };
    }
    console.log(origin + ' direct detail navigation diagnostic: ' + JSON.stringify({
      status: directResponse?.status() || 0,
      finalUrl: directPage.url(),
      navigationError: directNavigationError,
      state: directState,
      failedRequests: directFailures
    }));
    await directPage.close();

    const extensionlessPage = await browser.newPage();
    const extensionlessFailures = [];
    extensionlessPage.on('requestfailed', request => extensionlessFailures.push({
      url: request.url(),
      error: request.failure()?.errorText || ''
    }));
    let extensionlessResponse = null;
    let extensionlessNavigationError = '';
    const extensionlessUrl = origin + '/content?id=' + encodeURIComponent(targetId);
    try {
      extensionlessResponse = await extensionlessPage.goto(extensionlessUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 30000
      });
      await extensionlessPage.waitForSelector('#smvContentStatus', { timeout: 10000 }).catch(() => {});
    } catch (error) {
      extensionlessNavigationError = error?.message || String(error);
    }
    let extensionlessState = null;
    try {
      extensionlessState = await extensionlessPage.evaluate(() => ({
        url: location.href,
        readyState: document.readyState,
        status: document.getElementById('smvContentStatus')?.textContent || '',
        title: document.getElementById('smvContentTitle')?.textContent || '',
        bodyText: document.getElementById('smvContentBody')?.textContent || ''
      }));
    } catch (error) {
      extensionlessState = { url: extensionlessPage.url(), error: error?.message || String(error) };
    }
    console.log(origin + ' extensionless detail navigation diagnostic: ' + JSON.stringify({
      url: extensionlessUrl,
      status: extensionlessResponse?.status() || 0,
      finalUrl: extensionlessPage.url(),
      navigationError: extensionlessNavigationError,
      state: extensionlessState,
      failedRequests: extensionlessFailures
    }));
    await extensionlessPage.close();

    const popupPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(
        new Error(origin + ' Blog title did not open a new browser tab.')
      ), 45000);
      page.once('popup', popup => {
        clearTimeout(timer);
        resolve(popup);
      });
    });
    await page.click(blogSelector);
    const popup = await popupPromise;
    popup.setDefaultTimeout(60000);
    popup.setDefaultNavigationTimeout(60000);

    const popupConsoleErrors = [];
    const popupPageErrors = [];
    const popupResponses = [];
    const popupFailedRequests = [];
    popup.on('requestfailed', request => popupFailedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText || ''
    }));
    popup.on('console', message => {
      if (message.type() === 'error') popupConsoleErrors.push(message.text());
    });
    popup.on('pageerror', error => {
      popupPageErrors.push(error?.message || String(error || 'Unknown popup page error.'));
    });
    popup.on('response', async response => {
      const url = response.url();
      if (url.includes('/public/content') || url.includes('blog-Fiip2LKJ1DkacwNyCmjV')) {
        let headers = {};
        try { headers = await response.allHeaders(); } catch (_) {}
        popupResponses.push({
          status: response.status(),
          url,
          accessControlAllowOrigin: headers['access-control-allow-origin'] || '',
          contentType: headers['content-type'] || ''
        });
      }
    });

    try {
      await popup.waitForFunction(() => {
        const title = document.getElementById('smvContentTitle');
        const body = document.getElementById('smvContentBody');
        const article = document.getElementById('smvContentArticle');
        return !!article && !article.hidden && !!title && !!body && !body.hidden &&
          body.textContent.includes('Transit Period:');
      }, { timeout: 45000 });
    } catch (waitError) {
      let detailState = null;
      try {
        detailState = await popup.evaluate(() => ({
          url: location.href,
          readyState: document.readyState,
          title: document.title,
          status: document.getElementById('smvContentStatus')?.textContent || '',
          statusHidden: !!document.getElementById('smvContentStatus')?.hidden,
          articleHidden: !!document.getElementById('smvContentArticle')?.hidden,
          kind: document.getElementById('smvContentKind')?.textContent || '',
          contentTitle: document.getElementById('smvContentTitle')?.textContent || '',
          bodyHidden: !!document.getElementById('smvContentBody')?.hidden,
          bodyText: document.getElementById('smvContentBody')?.textContent || '',
          cover: document.getElementById('smvContentCover')?.getAttribute('src') || ''
        }));
      } catch (stateError) {
        detailState = { stateError: stateError?.message || String(stateError), url: popup.url() };
      }
      throw new Error(origin + ' Blog detail did not render. DOM state: ' +
        JSON.stringify(detailState) +
        '; popup API/body responses: ' + JSON.stringify(popupResponses) +
        '; popup page errors: ' + JSON.stringify(popupPageErrors) +
        '; popup console errors: ' + JSON.stringify(popupConsoleErrors) +
        '; popup failed requests: ' + JSON.stringify(popupFailedRequests) +
        '; wait error: ' + (waitError?.message || String(waitError)));
    }

    const article = await popup.evaluate(() => ({
      title: document.getElementById('smvContentTitle')?.textContent?.trim() || '',
      body: document.getElementById('smvContentBody')?.textContent || '',
      url: location.href,
      status: document.getElementById('smvContentStatus')?.textContent || ''
    }));

    assert.equal(article.title, expectedTitle, origin + ' must show the expected Blog title');
    assert.ok(article.url.includes('/content') && article.url.includes('id=' + blogId),
      origin + ' new tab must open the requested Blog detail URL');
    for (const fragment of expectedBodyFragments) {
      assert.ok(article.body.includes(fragment), origin + ' article is missing: ' + fragment);
    }

    console.log('PASS ' + origin + ': Blog opened in a new tab; full article text rendered (' +
      article.body.length + ' characters).');
    await popup.close();
    await page.close();
  }
} finally {
  await browser.close();
}
