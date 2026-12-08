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

    const response = await page.goto(origin + '/', {
      waitUntil: 'domcontentloaded',
      timeout: 90000
    });
    assert.equal(response?.status(), 200, origin + ' homepage must return HTTP 200');

    await page.waitForSelector('#smv-content-hub', { timeout: 60000 });
    await page.evaluate(() => {
      document.getElementById('smv-content-hub')?.scrollIntoView({
        block: 'center',
        behavior: 'instant'
      });
    });

    const blogSelector = '#publicBlogs a.smv-content-title-link[href*="' + blogId + '"]';
    await page.waitForSelector(blogSelector, { visible: true, timeout: 90000 });

    const cachedSnapshot = await page.evaluate(() => {
      try {
        const value = JSON.parse(localStorage.getItem('smv-public-content-last-good-v1') || 'null');
        return value?.version === 1 && Array.isArray(value.items) &&
          value.items.some(item => item.id === 'Fiip2LKJ1DkacwNyCmjV' && item.kind === 'blog');
      } catch (_) {
        return false;
      }
    });
    assert.equal(cachedSnapshot, true,
      origin + ' homepage must save the published Blog list before opening its new tab');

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
      url: location.href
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
