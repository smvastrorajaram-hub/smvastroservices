/* Temporary, opt-in Horoscope calculation timings.
   Visible only when the URL contains ?smv-horoscope-timing=1.
   No birth details, account data, coordinates, or calculation outputs are collected. */
const enabled = typeof window !== 'undefined' &&
  typeof document !== 'undefined' &&
  (() => {
    try {
      return new URLSearchParams(window.location.search).get('smv-horoscope-timing') === '1';
    } catch (_) {
      return false;
    }
  })();

const rows = [];
let runStartedAt = null;
let runLabel = '';
let runReported = false;
let panel = null;
let output = null;

function round(value) {
  return Math.round(Number(value) * 10) / 10;
}

function getPanel() {
  if (!enabled || !document.body) return null;
  if (panel?.isConnected) return panel;
  panel = document.createElement('details');
  panel.id = 'smvHoroscopeCalculationTiming';
  panel.open = true;
  panel.style.cssText = [
    'display:block', 'box-sizing:border-box', 'width:calc(100% - 24px)',
    'max-width:960px', 'min-width:0', 'margin:12px auto', 'padding:10px',
    'border:1px dashed #b88935', 'border-radius:9px',
    'background:#fffaf0', 'color:#30251f'
  ].join(';');
  const summary = document.createElement('summary');
  summary.textContent = 'Horoscope calculation diagnostics (temporary)';
  summary.style.cssText = 'font-weight:700;cursor:pointer';
  output = document.createElement('pre');
  output.style.cssText = [
    'display:block', 'box-sizing:border-box', 'max-width:100%', 'min-width:0',
    'margin:9px 0 0', 'white-space:pre-wrap', 'overflow-wrap:anywhere',
    'overflow-x:auto', 'font:12px/1.5 ui-monospace,monospace'
  ].join(';');
  panel.append(summary, output);
  document.body.append(panel);
  return panel;
}

function resourceLines() {
  if (!enabled || !globalThis.performance?.getEntriesByType) return [];
  const entries = performance.getEntriesByType('resource').filter(entry =>
    /swisseph|\.se1(?:$|\?)|\.wasm(?:$|\?)|horizons|de441|offline-engine|server-wrapper|astro_advanced|dasa_engine|transit_panchang|pvr-longevity/i.test(entry.name)
  );
  const seen = new Set();
  return entries.slice(-35).filter(entry => {
    const key = entry.name.split('?')[0];
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(entry => {
    let label = entry.name.split('?')[0];
    try {
      const url = new URL(entry.name, location.href);
      label = url.hostname + url.pathname;
    } catch (_) {}
    const bytes = entry.transferSize > 0
      ? entry.transferSize + ' B'
      : 'cached / transfer size unavailable';
    return label + ': ' + round(entry.duration) + ' ms; ' + bytes;
  });
}

function render() {
  if (!enabled) return;
  getPanel();
  if (!output) return;
  const lines = [
    'RUN: ' + (runLabel || 'Waiting for Generate click'),
    'CALCULATION STAGES',
    ...(rows.length
      ? rows.map(row => row.name + ': ' + row.durationMs + ' ms' +
          (row.failed ? ' (failed)' : '') +
          (row.note ? ' — ' + row.note : ''))
      : ['Waiting for calculation stages...']),
    '',
    'EPHEMERIS / ENGINE RESOURCES',
    ...(resourceLines().length ? resourceLines() : ['No matching resource timings yet.']),
    '',
    'Temporary timings only; no birth details or account identifiers are recorded.'
  ];
  output.textContent = lines.join('\n');
}

function beginRun(label) {
  if (!enabled) return null;
  rows.length = 0;
  runStartedAt = performance.now();
  runLabel = String(label || 'Horoscope');
  runReported = false;
  render();
  return runStartedAt;
}

function start(name) {
  if (!enabled) return null;
  return { name: String(name), startedAt: performance.now() };
}

function end(token, details = {}) {
  if (!enabled || !token || !Number.isFinite(token.startedAt)) return;
  rows.push({
    name: token.name,
    durationMs: round(performance.now() - token.startedAt),
    failed: details.failed === true,
    note: details.note ? String(details.note).slice(0, 100) : ''
  });
  render();
}

function record(name, durationMs, details = {}) {
  if (!enabled || !Number.isFinite(Number(durationMs))) return;
  rows.push({
    name: String(name),
    durationMs: round(durationMs),
    failed: details.failed === true,
    note: details.note ? String(details.note).slice(0, 100) : ''
  });
  render();
}

function reportReady() {
  if (!enabled || runStartedAt === null || runReported) return;
  runReported = true;
  record('Generate click → report visible', performance.now() - runStartedAt);
}

if (enabled) {
  window.__SMV_HORO_TIMING__ = Object.freeze({
    enabled: true, beginRun, start, end, record, reportReady
  });
  document.addEventListener('click', event => {
    const button = event.target?.closest?.('#generateEnglishHoroscope,#generateTamilHoroscope');
    if (button) beginRun(button.id === 'generateTamilHoroscope' ? 'Tamil Horoscope' : 'English Horoscope');
  }, true);
  window.addEventListener('smv:report-ready', reportReady);
  if (document.body) getPanel();
  else document.addEventListener('DOMContentLoaded', getPanel, { once: true });
} else if (typeof window !== 'undefined') {
  window.__SMV_HORO_TIMING__ = Object.freeze({
    enabled: false, beginRun() { return null; }, start() { return null; },
    end() {}, record() {}, reportReady() {}
  });
}

export {
  beginRun as beginHoroscopeTiming,
  start as startHoroscopeTiming,
  end as endHoroscopeTiming,
  record as recordHoroscopeTiming
};
