const finite = value => typeof value === 'number' && Number.isFinite(value);
const JD_UNIX_EPOCH = 2440587.5;
const DAY_MS = 86400000;

function civilYearFromJd(jd) {
  return new Date((jd - JD_UNIX_EPOCH) * DAY_MS).getUTCFullYear();
}

export function registerDe441HorizonsRoute({ app, env }) {
  app.post('/api/ephemeris/de441/natal-states', async (req, res) => {
    const epochTdbJd = Number(req.body?.epochTdbJd);
    const civilYear = Number(req.body?.civilYear);
    if (!finite(epochTdbJd)||!Number.isInteger(civilYear)) {
      return res.status(400).json({ ok: false, code: 'INVALID_EPOCH' });
    }
    if (civilYear < 600 || civilYear > 2999) {
      return res.status(400).json({ ok: false, code: 'EPOCH_OUT_OF_RANGE' });
    }
    if (!env.DE441_HORIZONS ||
        typeof env.DE441_HORIZONS.idFromName !== 'function' ||
        typeof env.DE441_HORIZONS.get !== 'function') {
      return res.status(503).set({ 'Cache-Control': 'no-store' }).json({
        ok: false, code: 'EPHEMERIS_SERVICE_NOT_CONFIGURED'
      });
    }

    try {
      const id = env.DE441_HORIZONS.idFromName('global-jpl-de441-queue');
      const stub = env.DE441_HORIZONS.get(id);
      const upstream = await stub.fetch('https://de441-coordinator.internal/natal-states', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ epochTdbJd, civilYear })
      });
      const payload = await upstream.json();
      if (!upstream.ok || payload?.ok !== true) {
        return res.status(502).set({ 'Cache-Control': 'no-store' }).json({
          ok: false, code: 'DE441_PROVIDER_UNAVAILABLE'
        });
      }
      return res.set({
        'Cache-Control': 'private, max-age=3600',
        'X-SMV-Ephemeris-Source': 'JPL-DE441'
      }).json(payload);
    } catch (_error) {
      // Keep upstream/network diagnostics private; the client transparently
      // falls back to the local Swiss Shadbala engine.
      return res.status(502).set({ 'Cache-Control': 'no-store' }).json({
        ok: false, code: 'DE441_PROVIDER_UNAVAILABLE'
      });
    }
  });
}
