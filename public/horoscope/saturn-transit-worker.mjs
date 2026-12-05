// Dedicated HOROSCOPE-only worker for Shani Gochar.
// Dynamic import reports readiness before loading the local Swiss Ephemeris module.
// No CALENDAR worker graph or main-thread calculation fallback is used.
let calculationModulePromise = null;

self.onmessage = async ({ data }) => {
  const { id, input } = data || {};
  if (id === undefined || id === null) return;
  try {
    self.postMessage({ id, progress: { phase: 'loading-local-ephemeris' } });
    calculationModulePromise ||= import('./offline/saturn-transit.browser.mjs?v=20261206-shani-runtime-v2');
    const calculationModule = await calculationModulePromise;
    self.postMessage({ id, progress: { phase: 'calculating-saturn-ingress' } });
    const result = await calculationModule.calculateSaturnTransitWindow(input || {});
    self.postMessage({ id, result });
  } catch (error) {
    calculationModulePromise = null;
    self.postMessage({ id, error: String(error?.message || error || 'Saturn transit calculation failed') });
  }
};

self.postMessage({ type: 'worker-ready' });
