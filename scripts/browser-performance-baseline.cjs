#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const previewUrl = String(process.env.SMV_CALENDAR_PREVIEW_URL || '').trim();
const targets = previewUrl
  ? [{ name: 'SMV CALENDAR PR Preview', url: previewUrl }]
  : [
  { name: 'SMV ASTRO', url: 'https://smvastroservices.in/' },
  { name: 'SMV ASTRO Pages fallback', url: 'https://smvastroservices.pages.dev/' },
  { name: 'SMV HOROSCOPE', url: 'https://horoscope.smvastroservices.in/' },
  { name: 'SMV CALENDAR', url: 'https://calendar.smvastroservices.in/' }
];
const repeatCount = 3;
const reportDir = path.resolve(process.env.PERF_REPORT_DIR || '.browser-performance-reports');
const lighthouseBin = process.env.LIGHTHOUSE_BIN;
if (!lighthouseBin || !fs.existsSync(lighthouseBin)) throw new Error('LIGHTHOUSE_BIN must point to the installed Lighthouse CLI.');
fs.mkdirSync(reportDir, { recursive: true });

function numeric(report, id) {
  const value = report?.audits?.[id]?.numericValue;
  return Number.isFinite(value) ? value : null;
}
function score(report, category) {
  const value = report?.categories?.[category]?.score;
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}
function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
function fmt(value, suffix = '') { return value == null ? 'n/a' : `${Math.round(value * 10) / 10}${suffix}`; }

const outcomes = [];
for (const [targetIndex, target] of targets.entries()) {
  const readings = [];
  const errors = [];
  for (let sample = 1; sample <= repeatCount; sample++) {
    const safeName = target.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const reportPath = path.join(reportDir, `${safeName}-sample-${sample}.json`);
    const args = [
      target.url, '--quiet', '--output=json', `--output-path=${reportPath}`,
      '--only-categories=performance,accessibility,best-practices,seo',
      '--max-wait-for-load=45000', '--disable-full-page-screenshot',
      '--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage'
    ];
    const result = spawnSync(lighthouseBin, args, { encoding: 'utf8', timeout: 240000, env: process.env });
    if (result.error || result.status !== 0 || !fs.existsSync(reportPath)) {
      const detail = [result.error?.message, result.stderr, result.stdout].filter(Boolean).join('\n').slice(-2500);
      errors.push(`sample ${sample}: ${detail || `exit status ${result.status}`}`);
      continue;
    }
    try {
      const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
      const finalUrl = report.finalDisplayedUrl || report.requestedUrl || target.url;
      if (/cloudflareaccess\.com\/cdn-cgi\/access\/login/i.test(finalUrl)) {
        throw new Error('Cloudflare Access login page was measured instead of the requested application: ' + finalUrl);
      }
      readings.push({
        sample, finalUrl: report.finalDisplayedUrl || report.requestedUrl,
        performance: score(report, 'performance'), accessibility: score(report, 'accessibility'),
        bestPractices: score(report, 'best-practices'), seo: score(report, 'seo'),
        fcpMs: numeric(report, 'first-contentful-paint'), lcpMs: numeric(report, 'largest-contentful-paint'),
        tbtMs: numeric(report, 'total-blocking-time'), cls: numeric(report, 'cumulative-layout-shift'),
        speedIndexMs: numeric(report, 'speed-index'),
        transferBytes: numeric(report, 'total-byte-weight'),
        lcpElement: (() => {
          const items = report?.audits?.['lcp-breakdown-insight']?.details?.items || [];
          const node = items.find(item => item?.type === 'node');
          return node ? { selector: node.selector || '', snippet: node.snippet || '', label: node.nodeLabel || '' } : null;
        })(),
        layoutShifts: (report?.audits?.['layout-shifts']?.details?.items || []).map(item => ({
          score: Number(item?.score) || 0,
          selector: item?.node?.selector || '',
          snippet: item?.node?.snippet || ''
        })),
        resourceSummary: (report?.audits?.['resource-summary']?.details?.items || []).map(item => ({
          type: item?.resourceType || '',
          label: item?.label || '',
          requests: Number(item?.requestCount) || 0,
          transferBytes: Number(item?.transferSize) || 0
        }))
      });
    } catch (error) { errors.push(`sample ${sample}: invalid Lighthouse JSON: ${error.message}`); }
  }
  const fields = ['performance','accessibility','bestPractices','seo','fcpMs','lcpMs','tbtMs','cls','speedIndexMs','transferBytes'];
  const medians = Object.fromEntries(fields.map(field => [field, median(readings.map(row => row[field]))]));
  outcomes.push({ ...target, readings, errors, medians, samples: readings.length });
}

const lines = [
  '# SMV Website Browser Performance Baseline',
  '',
  `- Date (UTC): ${new Date().toISOString()}`,
  '- Method: Lighthouse CLI with headless Chrome, default mobile emulation/throttling, 3 samples per target; PR source previews are served locally from the exact checked-out branch to avoid measuring Cloudflare Access login pages.',
  '- This is a lab synthetic baseline, not field CrUX/RUM data and not a before/after improvement claim.',
  '',
  '| Site | Samples | Perf | A11y | Best practices | SEO | FCP ms | LCP ms | TBT ms | CLS | Speed Index ms | Transfer bytes |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|'
];
for (const item of outcomes) {
  const m=item.medians;
  lines.push(`| ${item.name} | ${item.samples}/3 | ${fmt(m.performance)} | ${fmt(m.accessibility)} | ${fmt(m.bestPractices)} | ${fmt(m.seo)} | ${fmt(m.fcpMs)} | ${fmt(m.lcpMs)} | ${fmt(m.tbtMs)} | ${fmt(m.cls, '')} | ${fmt(m.speedIndexMs)} | ${fmt(m.transferBytes)} |`);
  if (item.errors.length) lines.push('', `#### ${item.name} sample errors`, ...item.errors.map(error => `- ${error.replace(/\n/g, ' ')}`));
}
lines.push('', '## Individual samples', '');
for (const item of outcomes) {
  lines.push(`### ${item.name}`, '', `URL: ${item.url}`, '');
  for (const row of item.readings) lines.push(`- Sample ${row.sample}: performance ${fmt(row.performance)}, FCP ${fmt(row.fcpMs, ' ms')}, LCP ${fmt(row.lcpMs, ' ms')}, TBT ${fmt(row.tbtMs, ' ms')}, CLS ${fmt(row.cls)}, transfer ${fmt(row.transferBytes, ' bytes')}; final URL: ${row.finalUrl}`);
  lines.push('');
}
lines.push('', '## LCP element, layout shifts and resource transfers', '');
for (const item of outcomes) {
  lines.push('### ' + item.name, '');
  for (const row of item.readings) {
    lines.push('#### Sample ' + row.sample);
    if (row.lcpElement) {
      lines.push('- LCP element: ' + (row.lcpElement.label || row.lcpElement.selector) + ' (' + row.lcpElement.selector + ')');
    }
    if (row.layoutShifts.length) {
      for (const shift of row.layoutShifts) {
        lines.push('- Layout shift ' + fmt(shift.score) + ': ' + (shift.selector || shift.snippet));
      }
    } else lines.push('- Layout shifts: none reported');
    for (const resource of row.resourceSummary) {
      lines.push('- ' + (resource.label || resource.type) + ': ' + fmt(resource.transferBytes, ' bytes') + ' across ' + resource.requests + ' requests');
    }
    lines.push('');
  }
}
const diagnostics = outcomes.map(item => ({
  name: item.name, url: item.url,
  readings: item.readings.map(row => ({
    sample: row.sample, finalUrl: row.finalUrl, lcpMs: row.lcpMs,
    cls: row.cls, transferBytes: row.transferBytes, lcpElement: row.lcpElement,
    layoutShifts: row.layoutShifts, resourceSummary: row.resourceSummary
  }))
}));
fs.writeFileSync(path.join(reportDir, 'diagnostics.json'), JSON.stringify(diagnostics, null, 2) + '\n');
const summary = lines.join('\n') + '\n';
fs.writeFileSync(path.join(reportDir, 'summary.md'), summary);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
process.stdout.write(summary);
const failed = outcomes.filter(item => item.samples === 0);
if (failed.length) {
  console.error(`Lighthouse produced no valid samples for: ${failed.map(item => item.name).join(', ')}`);
  process.exitCode = 1;
}
