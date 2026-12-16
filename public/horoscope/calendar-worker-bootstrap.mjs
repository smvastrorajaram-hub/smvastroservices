import './date-utc-fix.js';
// Catch module-graph failures that happen before calendar-worker.mjs can install its message handler.
try {
  await import('./calendar-worker.mjs?v=20261205-calendar-lazy-modules-v1');
} catch (error) {
  const parts = [];
  for (let current = error, depth = 0; current && depth < 4; current = current.cause, depth++) {
    parts.push([current.name || 'Error', current.message || String(current), current.stack || ''].filter(Boolean).join(': '));
  }
  self.postMessage({ type: 'boot-error', error: parts.join(' | ') || 'Calendar worker module import failed' });
}
