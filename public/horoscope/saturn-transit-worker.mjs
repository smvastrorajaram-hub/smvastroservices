// Minimal HOROSCOPE-only worker for Saturn transit calculations.
// Deliberately avoids the full CALENDAR worker graph and its solar-event startup.
import { calculateSaturnTransitWindow } from './offline/saturn-transit.browser.mjs?v=20261206-shani-worker-v1';

self.onmessage = async ({ data }) => {
  const { id, input } = data || {};
  if (id === undefined || id === null) return;
  try {
    self.postMessage({ id, progress: { phase: 'local-ephemeris' } });
    const result = await calculateSaturnTransitWindow(input || {});
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: String(error?.message || error || 'Saturn transit calculation failed') });
  }
};

self.postMessage({ type: 'worker-ready' });
