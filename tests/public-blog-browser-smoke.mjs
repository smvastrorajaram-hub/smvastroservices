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
    page.on('response', response => {
      if (response.url().includes('/public/content')) {
        apiResponses.push({ status: response.status(), url: response.url() });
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
    const navigationResult = await page.evaluate(async () => {
      const hub = document.getElementById('smv-content-hub');
      if (!hub) throw new Error('Public content section is missing.');
      const opened = window.__smvNavigatePublic('publicBlogs', { historyMode: 'none' });
      if (opened !== true) throw new Error('The website Blog navigation route did not open.');
      await window.__smvEnsurePublicContent();

      let snapshot = null;
      let storageError = '';
      try {
        snapshot = JSON.parse(localStorage.getItem('smv-public-content-last-good-v1') || 'null');
      } catch (error) {
        storageError = error?.message || String(error);
      }
      const items = Array.isArray(snapshot?.items) ? snapshot.items : [];
      return {
        hubVisible: !hub.classList.contains('hidden'),
        linkCount: document.querySelectorAll('#publicBlogs a.smv-content-title-link').length,
        targetLinkPresent: !!document.querySelector('#publicBlogs a.smv-content-title-link[href*="Fiip2LKJ1DkacwNyCmjV"]'),
        blogText: document.getElementById('publicBlogs')?.textContent || '',
        snapshot: {
          available: snapshot?.version === 1 && items.length > 0,
          itemCount: items.length,
          hasTargetBlog: items.some(item => item.id === 'Fiip2LKJ1DkacwNyCmjV' && item.kind === 'blog'),
          storageError
        }
      };
    });

    assert.equal(navigationResult.hubVisible, true,
      origin + ' Blog navigation must reveal the content section');
    assert.ok(navigationResult.linkCount > 0,
      origin + ' Blog list did not render. API responses: ' + JSON.stringify(apiResponses) +
      '; visible text: ' + navigationResult.blogText +
      '; page errors: ' + JSON.stringify(pageErrors) +
      '; console errors: ' + JSON.stringify(consoleErrors));
    console.log(origin + ' homepage Blog snapshot diagnostic: ' + JSON.stringify(navigationResult.snapshot));

    const blogSelector = '#publicBlogs a.smv-content-title-link[href*="' + blogId + '"]';
    if (!navigationResult.targetLinkPresent) {
      throw new Error(origin + ' published Blog list does not include ' + blogId +
        '. API responses: ' + JSON.stringify(apiResponses) +
        '; visible text: ' + navigationResult.blogText +
        '; snapshot: ' + JSON.stringify(navigationResult.snapshot) +
        '; page errors: ' + JSON.stringify(pageErrors) +
        '; console errors: ' + JSON.stringify(consoleErrors));
    }
    await page.waitForSelector(blogSelector, { visible: true, timeout: 30000 });

    const targetBlank = await page.$eval(blogSelector, link =>
      String(link.getAttribute('target') || '').toLowerCase() === '_blank');
    assert.equal(targetBlank, true, origin + ' Blog title must request a new browser tab');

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
    popup.setDefaultTimeout(90000);
    popup.setDefaultNavigationTimeout(90000);

    await popup.waitForFunction(() => {
      const title = document.getElementById('smvContentTitle');
      const body = document.getElementById('smvContentBody');
      const article = document.getElementById('smvContentArticle');
      return !!article && !article.hidden && !!title && !!body && !body.hidden &&
        body.textContent.includes('Transit Period:');
    }, { timeout: 90000 });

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
