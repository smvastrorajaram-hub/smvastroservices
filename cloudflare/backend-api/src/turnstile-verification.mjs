'use strict';

const TURNSTILE_HOSTNAME = 'smvastroservices.pages.dev';
const TURNSTILE_ACTION = 'smv_auth';
const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export function registerTurnstileVerificationRoute({ app, env, fetchImpl = fetch }) {
  app.post('/api/security/turnstile/verify', async (req, res) => {
    const origin = String(req.get('Origin') || '');
    if (origin !== 'https://' + TURNSTILE_HOSTNAME) {
      return res.status(403).set('Cache-Control', 'no-store').json({ ok: false, code: 'TURNSTILE_ORIGIN_NOT_ALLOWED' });
    }

    const secret = String(env.TURNSTILE_SECRET_KEY || '').trim();
    if (!secret) {
      return res.status(503).set('Cache-Control', 'no-store').json({ ok: false, code: 'TURNSTILE_NOT_CONFIGURED' });
    }

    const token = String(req.body?.token || '').trim();
    if (!token || token.length > 2048) {
      return res.status(400).set('Cache-Control', 'no-store').json({ ok: false, code: 'TURNSTILE_TOKEN_REQUIRED' });
    }

    try {
      const payload = new URLSearchParams({ secret, response: token });
      const remoteIp = String(req.get('CF-Connecting-IP') || '').trim();
      if (remoteIp) payload.set('remoteip', remoteIp);
      const upstream = await fetchImpl(SITEVERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: payload
      });
      if (!upstream.ok) throw new Error('Siteverify request failed');
      const result = await upstream.json();
      const verified = result?.success === true &&
        String(result?.hostname || '').toLowerCase() === TURNSTILE_HOSTNAME &&
        String(result?.action || '') === TURNSTILE_ACTION;
      if (!verified) {
        return res.status(400).set('Cache-Control', 'no-store').json({ ok: false, code: 'TURNSTILE_VERIFICATION_FAILED' });
      }
      return res.set('Cache-Control', 'no-store').json({ ok: true });
    } catch (_error) {
      return res.status(502).set('Cache-Control', 'no-store').json({ ok: false, code: 'TURNSTILE_UPSTREAM_UNAVAILABLE' });
    }
  });
}
