#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const moduleRoot = process.env.BROWSER_DIAGNOSTICS_MODULE_ROOT;
if (!moduleRoot) throw new Error('BROWSER_DIAGNOSTICS_MODULE_ROOT must point to installed browser diagnostic modules.');
const puppeteer = require(path.join(moduleRoot, 'puppeteer-core'));
const baseUrl = String(process.env.PERF_BASE_URL || 'https://calendar.smvastroservices.in/').trim();
const targetUrl = new URL('/horoscope/calendar/', baseUrl).href;
const reportDir = path.resolve(process.env.PERF_REPORT_DIR || '.browser-performance-reports');
const settleMs = Number.parseInt(process.env.CLS_DIAGNOSTIC_SETTLE_MS || '12000', 10);
if (!Number.isInteger(settleMs) || settleMs < 3000 || settleMs > 30000) throw new Error('CLS_DIAGNOSTIC_SETTLE_MS must be between 3000 and 30000.');
fs.mkdirSync(reportDir, { recursive: true });

(async () => {
  const executablePath = process.env.CHROME_PATH;
  if (!executablePath) throw new Error('CHROME_PATH must point to the Chrome/Chromium executable located by the workflow.');
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    defaultViewport: null,
    executablePath,
    headless: true
  });
  const profiles = [
    { name: 'mobile', viewport: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } },
    { name: 'desktop', viewport: { width: 1365, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false } }
  ];
  const results = [];
  const pageErrors = [];
  try {
    for (const profile of profiles) {
      const page = await browser.newPage();
      page.on('pageerror', error => pageErrors.push({ profile: profile.name, message: String(error?.stack || error) }));
      await page.setViewport(profile.viewport);
      await page.evaluateOnNewDocument(() => {
        window.__smvDiagnosticInstalled = false;
        window.__smvLayoutShiftEntries = [];
        window.__smvLayoutSnapshots = [];
        window.__smvScrollEvents = [];
        addEventListener('scroll', event => {
          window.__smvScrollEvents.push({ time: performance.now(), scrollX, scrollY, isTrusted: event.isTrusted, target: event.target?.nodeName || '' });
        }, { passive: true, capture: true });
        const captureLayoutSnapshot = phase => {
          const selectors = ['body.calendar-only > header.calendar-topbar', 'main.calendar-page-shell', '#smvDailyCalendar', '#smvCalendarInitialShell', '#smvDailyCalendar > .cal-header'];
          const boxes = {};
          for (const selector of selectors) {
            const node = document.querySelector(selector);
            if (!node) { boxes[selector] = null; continue; }
            const rect = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            boxes[selector] = {
              x: rect.x, y: rect.y, width: rect.width, height: rect.height,
              display: style.display, position: style.position,
              marginTop: style.marginTop, marginBottom: style.marginBottom,
              minHeight: style.minHeight, paddingTop: style.paddingTop,
              gridTemplateColumns: style.gridTemplateColumns,
              position: style.position, top: style.top, transform: style.transform
            };
          }
          window.__smvLayoutSnapshots.push({ phase, time: performance.now(), scrollX, scrollY, documentHeight: document.documentElement?.scrollHeight ?? document.body?.scrollHeight ?? 0, visualViewportOffsetTop: window.visualViewport?.offsetTop ?? null, boxes });
        };
        captureLayoutSnapshot('document-start');
        let layoutFrameCount = 0;
        const captureEarlyFrames = () => {
          captureLayoutSnapshot('early-frame-' + layoutFrameCount);
          layoutFrameCount += 1;
          if (layoutFrameCount < 24) requestAnimationFrame(captureEarlyFrames);
        };
        requestAnimationFrame(captureEarlyFrames);
        try {
          const observer = new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              const sources = (entry.sources || []).map(source => {
                const node = source.node;
                return {
                  node: node ? {
                    tag: node.tagName || node.nodeName,
                    id: node.id || '',
                    className: typeof node.className === 'string' ? node.className : '',
                    text: (node.textContent || '').trim().slice(0, 100)
                  } : null,
                  previousRect: source.previousRect ? { x: source.previousRect.x, y: source.previousRect.y, width: source.previousRect.width, height: source.previousRect.height } : null,
                  currentRect: source.currentRect ? { x: source.currentRect.x, y: source.currentRect.y, width: source.currentRect.width, height: source.currentRect.height } : null
                };
              });
              window.__smvLayoutShiftEntries.push({ value: entry.value, hadRecentInput: entry.hadRecentInput, startTime: entry.startTime, sources });
            }
          });
          observer.observe({ type: 'layout-shift', buffered: true });
        } catch (error) { window.__smvLayoutShiftObserverError = String(error); }
        window.__smvDiagnosticInstalled = true;
      });
      let navigationError = null;
      try {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.evaluate(() => document.fonts?.ready || Promise.resolve());
        await new Promise(resolve => setTimeout(resolve, settleMs));
      } catch (error) { navigationError = String(error?.message || error); }
      const data = await page.evaluate(() => {
        const entries = window.__smvLayoutShiftEntries || [];
        return {
          url: location.href, title: document.title, readyState: document.readyState,
          diagnosticInstalled: window.__smvDiagnosticInstalled === true,
          viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
          observerError: window.__smvLayoutShiftObserverError || null,
          layoutSnapshots: window.__smvLayoutSnapshots || [],
          scrollEvents: window.__smvScrollEvents || [],
          finalScroll: { x: scrollX, y: scrollY, documentHeight: document.documentElement.scrollHeight, visualViewportOffsetTop: window.visualViewport?.offsetTop ?? null },
          entries,
          layoutShiftScoreSum: entries.filter(entry => !entry.hadRecentInput).reduce((sum, entry) => sum + entry.value, 0),
          cls: (() => {
            const shifts = entries.filter(entry => !entry.hadRecentInput).sort((a, b) => a.startTime - b.startTime);
            let windowStart = 0;
            let previousTime = 0;
            let windowScore = 0;
            let maxWindowScore = 0;
            for (const shift of shifts) {
              if (!windowScore || shift.startTime - previousTime > 1000 || shift.startTime - windowStart > 5000) {
                windowStart = shift.startTime;
                windowScore = shift.value;
              } else {
                windowScore += shift.value;
              }
              previousTime = shift.startTime;
              maxWindowScore = Math.max(maxWindowScore, windowScore);
            }
            return maxWindowScore;
          })()
        };
      }).catch(error => ({ evaluateError: String(error) }));
      if (!data.diagnosticInstalled || (data.layoutSnapshots || []).length < 2) {
        throw new Error('Calendar layout diagnostic did not initialize correctly for ' + profile.name + ': installed=' + data.diagnosticInstalled + ', snapshots=' + ((data.layoutSnapshots || []).length) + ', observerError=' + (data.observerError || 'none'));
      }
      results.push({ profile: profile.name, navigationError, ...data });
      await page.close();
    }
  } finally { await browser.close(); }

  const output = {
    generatedAt: new Date().toISOString(), targetUrl, settleMs, pageErrors,
    method: 'PerformanceObserver(layout-shift) with source node and previous/current rectangles; hadRecentInput entries excluded from CLS.',
    profiles: results
  };
  fs.writeFileSync(path.join(reportDir, 'calendar-layout-shift-attribution.json'), JSON.stringify(output, null, 2) + '\n');
  const lines = [
    '# SMV CALENDAR runtime layout-shift attribution', '',
    '- URL: ' + targetUrl,
    '- Observation window after DOMContentLoaded and document.fonts.ready: ' + settleMs + ' ms',
    '- Method: browser PerformanceObserver layout-shift entries; entries caused by recent input are excluded from CLS.',
    '- Early layout snapshots record the topbar, page shell, calendar root, hero geometry/styles, scroll position and document height across the first 24 animation frames.', ''
  ];
  for (const result of results) {
    lines.push('## ' + result.profile, '',
      '- CLS (maximum 1s-gap / 5s session window): ' + (Number.isFinite(result.cls) ? result.cls.toFixed(6) : 'n/a'),
      '- Diagnostic initialized: ' + result.diagnosticInstalled,
      '- Layout snapshots captured: ' + ((result.layoutSnapshots || []).length),
      '- Layout-shift entries: ' + ((result.entries || []).length));
    if (result.navigationError) lines.push('- Navigation/settle warning: ' + result.navigationError);
    if (result.observerError) lines.push('- Observer warning: ' + result.observerError);
    const snapshots = result.layoutSnapshots || [];
    const compactSnapshots = snapshots.filter((snapshot, index) => index === 0 || index === 1 || index === 2 || index === 4 || index === 8 || index === 16 || index === snapshots.length - 1);
    for (const snapshot of compactSnapshots) {
      const shell = snapshot.boxes?.['main.calendar-page-shell'];
      const topbar = snapshot.boxes?.['body.calendar-only > header.calendar-topbar'];
      const hero = snapshot.boxes?.['#smvCalendarInitialShell'] || snapshot.boxes?.['#smvDailyCalendar > .cal-header'];
      lines.push('- Snapshot ' + snapshot.phase + ' at ' + Math.round(snapshot.time) + ' ms: scrollY ' + Math.round(snapshot.scrollY || 0) + '; documentHeight ' + Math.round(snapshot.documentHeight || 0) + '; topbar y/height ' + (topbar ? Math.round(topbar.y) + '/' + Math.round(topbar.height) : 'n/a') + '; main y/height ' + (shell ? Math.round(shell.y) + '/' + Math.round(shell.height) : 'n/a') + '; hero y/height ' + (hero ? Math.round(hero.y) + '/' + Math.round(hero.height) : 'n/a'));
    }
    for (const event of (result.scrollEvents || [])) lines.push('- Scroll event at ' + Math.round(event.time) + ' ms: scrollY ' + Math.round(event.scrollY) + ' (trusted=' + event.isTrusted + ', target=' + event.target + ')');
    if (result.finalScroll) lines.push('- Final scrollY/documentHeight: ' + Math.round(result.finalScroll.y) + '/' + Math.round(result.finalScroll.documentHeight));
    for (const [index, entry] of (result.entries || []).entries()) {
      lines.push('', '### Shift ' + (index + 1) + ': ' + entry.value.toFixed(6) + ' at ' + Math.round(entry.startTime) + ' ms' + (entry.hadRecentInput ? ' (recent input; excluded from CLS)' : ''));
      if (!entry.sources.length) lines.push('- No source nodes exposed by the browser.');
      for (const source of entry.sources) {
        const node = source.node ? source.node.tag + (source.node.id ? '#' + source.node.id : '') + (source.node.className ? '.' + source.node.className.trim().split(/\s+/).slice(0, 3).join('.') : '') : 'unattributed node';
        const previous = source.previousRect ? '(' + [source.previousRect.x, source.previousRect.y, source.previousRect.width, source.previousRect.height].map(Math.round).join(', ') + ')' : 'n/a';
        const current = source.currentRect ? '(' + [source.currentRect.x, source.currentRect.y, source.currentRect.width, source.currentRect.height].map(Math.round).join(', ') + ')' : 'n/a';
        lines.push('- ' + node + '; previous rect ' + previous + '; current rect ' + current);
      }
    }
    lines.push('');
  }
  const summary = lines.join('\n') + '\n';
  fs.writeFileSync(path.join(reportDir, 'calendar-layout-shift-attribution.md'), summary);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  process.stdout.write(summary);
})().catch(error => { console.error(error?.stack || error); process.exitCode = 1; });
