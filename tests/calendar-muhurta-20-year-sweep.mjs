// Full-day, real Swiss Ephemeris sweep of every book-defined Sarva Muhurtha rule.
// Runs in Chromium because the production ephemeris provider is browser/WASM based.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const BASE_URL = process.env.SMV_CALENDAR_BASE_URL || 'http://127.0.0.1:4173/';
const LAT = Number(process.env.MUHURTA_TEST_LAT || 11.23);
const LON = Number(process.env.MUHURTA_TEST_LON || 78.88);
const TIMEZONE = process.env.MUHURTA_TEST_TIMEZONE || 'Asia/Kolkata';
const OFFSET = Number(process.env.MUHURTA_TEST_UTC_OFFSET_MINUTES || 330);
const YEARS = [...Array.from({ length: 10 }, (_, i) => 2016 + i),
  ...Array.from({ length: 10 }, (_, i) => 2027 + i)];
const OUTPUT = new URL('../muhurta-20-year-sweep-output/', import.meta.url);
const pad = n => String(n).padStart(2, '0');
const dates = [];
for (const year of YEARS) {
  const days = new Date(Date.UTC(year, 1, 0)).getUTCDate() +
    new Date(Date.UTC(year, 2, 0)).getUTCDate() +
    new Date(Date.UTC(year, 3, 0)).getUTCDate() +
    new Date(Date.UTC(year, 4, 0)).getUTCDate() +
    new Date(Date.UTC(year, 5, 0)).getUTCDate() +
    new Date(Date.UTC(year, 6, 0)).getUTCDate() +
    new Date(Date.UTC(year, 7, 0)).getUTCDate() +
    new Date(Date.UTC(year, 8, 0)).getUTCDate() +
    new Date(Date.UTC(year, 9, 0)).getUTCDate() +
    new Date(Date.UTC(year, 10, 0)).getUTCDate() +
    new Date(Date.UTC(year, 11, 0)).getUTCDate() +
    new Date(Date.UTC(year, 12, 0)).getUTCDate();
  for (let day = 1; day <= days; day++) dates.push(`${year}-${pad(1)}-${pad(day)}`);
}
// Replace the month-by-month construction above with the exact UTC calendar-day count.
dates.length = 0;
for (const year of YEARS) {
  const days = new Date(Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)).getTime() / 86400000;
  for (let day = 0; day < days; day++) {
    const d = new Date(Date.UTC(year, 0, 1) + day * 86400000);
    dates.push(`${year}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`);
  }
}

await mkdir(OUTPUT, { recursive: true });
const browser = await puppeteer.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
  headless: true
});
const dailyRows = [];
const failures = [];
let ruleIds = [];
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(0);
  page.setDefaultNavigationTimeout(60000);
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate(async () => {
    const { getSwe } = await import('/horoscope/offline/wasm-provider.mjs');
    const { initializeSwissSolarEvents } = await import('/horoscope/offline/swiss-solar-events.browser.mjs');
    await getSwe();
    await initializeSwissSolarEvents();
    const { muhurtaDay } = await import('/horoscope/calendar-muhurta-day.mjs?v=20261203-muhurtham-engine-v1');
    const { evaluateDay } = await import('/horoscope/calendar-muhurta-engine.mjs?v=20261203-muhurtham-engine-v1');
    const { SARVA_MUHURTA_RULES } = await import('/horoscope/calendar-karyangal-data.mjs');
    window.__SMV_MUHURTA_SWEEP__ = { muhurtaDay, evaluateDay, rules: SARVA_MUHURTA_RULES };
  });
  ruleIds = await page.evaluate(() => window.__SMV_MUHURTA_SWEEP__.rules.map(rule => rule.id));
  assert.equal(ruleIds.length, 27, 'The source book rule table must contain exactly 27 activities.');
  const expectedDays = dates.length;
  for (let start = 0; start < dates.length; start += 4) {
    const batch = dates.slice(start, start + 4);
    const result = await page.evaluate(async ({ batch, lat, lon, timezone, offset }) => {
      const { muhurtaDay, evaluateDay, rules } = window.__SMV_MUHURTA_SWEEP__;
      const output = [];
      for (const date of batch) {
        try {
          const context = await muhurtaDay({ date, lat, lon, timezone, utcOffsetMinutes: offset });
          const evaluated = evaluateDay(context, null, rules);
          output.push({
            date,
            status: 'success',
            events: evaluated.map(item => ({
              id: item.id,
              windowCount: Array.isArray(item.windows) ? item.windows.length : 0,
              totalMinutes: Array.isArray(item.windows)
                ? Math.round(item.windows.reduce((sum, w) => sum + Math.max(0, Number(w.endTs) - Number(w.startTs)), 0) / 60000 * 100) / 100
                : 0,
              reasons: Array.isArray(item.reasons) ? item.reasons.map(reason => reason.code) : []
            }))
          });
        } catch (error) {
          output.push({ date, status: 'error', error: String(error?.stack || error) });
        }
      }
      return output;
    }, { batch, lat: LAT, lon: LON, timezone: TIMEZONE, offset: OFFSET });
    dailyRows.push(...result);
    for (const row of result) if (row.status === 'error') failures.push({ date: row.date, error: row.error });
    process.stdout.write(`Sweep progress: ${Math.min(start + batch.length, expectedDays)}/${expectedDays} days; calculation errors: ${failures.length}\n`);
    await writeFile(new URL('daily-progress.json', OUTPUT), JSON.stringify({
      range: '2016-2025, 2027-2036',
      location: { lat: LAT, lon: LON, timezone: TIMEZONE, utcOffsetMinutes: OFFSET },
      ruleIds, completedDays: dailyRows.length, calculationErrorDays: failures.length,
      latestDate: result.at(-1)?.date || null
    }, null, 2));
  }
} finally {
  await browser.close();
}

const summary = new Map();
for (const year of YEARS) for (const id of ruleIds) {
  summary.set(`${year}|${id}`, {
    year, eventId: id, daysScanned: 0, daysWithWindows: 0,
    daysWithoutWindows: 0, calculationErrorDays: 0, windows: 0, totalWindowMinutes: 0
  });
}
for (const day of dailyRows) {
  const year = Number(day.date.slice(0, 4));
  for (const id of ruleIds) {
    const row = summary.get(`${year}|${id}`);
    if (day.status !== 'success') {
      row.calculationErrorDays++;
      continue;
    }
    row.daysScanned++;
    const event = day.events.find(item => item.id === id);
    if (!event) {
      row.calculationErrorDays++;
    } else if (event.windowCount > 0) {
      row.daysWithWindows++;
      row.windows += event.windowCount;
      row.totalWindowMinutes += event.totalMinutes;
    } else {
      row.daysWithoutWindows++;
    }
  }
}
const summaryRows = [...summary.values()];
const csv = [
  'year,event_id,days_scanned,days_with_windows,days_without_windows,calculation_error_days,total_windows,total_window_minutes',
  ...summaryRows.map(row => [
    row.year, row.eventId, row.daysScanned, row.daysWithWindows,
    row.daysWithoutWindows, row.calculationErrorDays, row.windows,
    Math.round(row.totalWindowMinutes * 100) / 100
  ].join(','))
].join('\n') + '\n';
const report = {
  title: 'SMV CALENDAR book-based Sarva Muhurtha 20-year date sweep',
  years: YEARS,
  datesRequested: dates.length,
  datesCalculated: dailyRows.filter(row => row.status === 'success').length,
  calculationErrorDays: failures.length,
  location: { lat: LAT, lon: LON, timezone: TIMEZONE, utcOffsetMinutes: OFFSET },
  sourceRuleCount: ruleIds.length,
  sourceRuleIds: ruleIds,
  marriageProfile: 'No couple birth details supplied; generic marriage windows only, without bride/groom-specific exclusions.',
  summary: summaryRows,
  failures
};
await writeFile(new URL('summary.json', OUTPUT), JSON.stringify(report, null, 2));
await writeFile(new URL('summary.csv', OUTPUT), csv);
await writeFile(new URL('daily-results.json', OUTPUT), JSON.stringify(dailyRows));
assert.equal(dailyRows.length, dates.length, 'Every requested date must have a recorded result.');
assert.equal(ruleIds.length, 27);
process.stdout.write(`Completed ${report.datesCalculated}/${report.datesRequested} dates; calculation errors: ${report.calculationErrorDays}; event-year rows: ${summaryRows.length}\n`);
if (failures.length) process.exitCode = 1;
