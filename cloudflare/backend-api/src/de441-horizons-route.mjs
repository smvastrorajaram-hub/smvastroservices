const finite = value => typeof value === 'number' && Number.isFinite(value);

export function registerDe441HorizonsRoute({ app, env }) {
  app.post('/api/ephemeris/de441/natal-states', async (req, res) => {
    const epochTdbJd = Number(req.body?.epochTdbJd);
    const civilYear = Number(req.body?.civilYear);
    if (!finite(epochTdbJd) || !Number.isInteger(civilYear)) {
      return res.status(400).set({ 'Cache-Control': 'no-store' }).json({
        ok: false, code: 'INVALID_EPOCH'
      });
    }
    if (civilYear < 600 || civilYear > 2999) {
      return res.status(400).set({ 'Cache-Control': 'no-store' }).json({
        ok: false, code: 'EPOCH_OUT_OF_RANGE'
      });
    }
    const binding = env.DE441_HORIZONS;
    if (!binding || typeof binding.idFromName !== 'function' || typeof binding.get !== 'function') {
      return res.status(503).set({ 'Cache-Control': 'no-store' }).json({
        ok: false, code: 'DE441_PROVIDER_UNAVAILABLE'
      });
    }

    try {
      const id = binding.idFromName('global-jpl-de441-queue');
      const stub = binding.get(id);
      const upstream = await stub.fetch('https://de441-coordinator.internal/natal-states', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ epochTdbJd, civilYear })
      });
      const payload = await upstream.json();
      if (!upstream.ok || payload?.ok !== true ||
          payload?.ephemeris !== 'JPL DE441' ||
          Math.abs(Number(payload?.epochTdbJd) - epochTdbJd) > 1e-8) {
        return res.status(502).set({ 'Cache-Control': 'no-store' }).json({
          ok: false, code: 'DE441_PROVIDER_UNAVAILABLE'
        });
      }
      return res.set({
        'Cache-Control': 'private, max-age=1800',
        'X-SMV-Ephemeris-Source': 'JPL-DE441'
      }).json(payload);
    } catch (_error) {
      // Browser clients use the local Swiss provider when this route cannot
      // return a complete DE441 payload. Never expose upstream error text.
      return res.status(502).set({ 'Cache-Control': 'no-store' }).json({
        ok: false, code: 'DE441_PROVIDER_UNAVAILABLE'
      });
    }
  });
}
