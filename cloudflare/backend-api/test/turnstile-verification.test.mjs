import test from 'node:test';
import assert from 'node:assert/strict';
import { registerTurnstileVerificationRoute } from '../src/turnstile-verification.mjs';

function harness({ env = {}, fetchImpl = async () => new Response(JSON.stringify({
  success: true, hostname: 'smvastroservices.pages.dev', action: 'smv_auth'
}), { status: 200, headers: { 'Content-Type': 'application/json' } }) } = {}) {
  const routes = new Map();
  const app = { post: (path, handler) => routes.set(path, handler) };
  registerTurnstileVerificationRoute({ app, env, fetchImpl });
  const handler = routes.get('/api/security/turnstile/verify');
  const response = () => ({
    statusCode: 200, headers: {}, body: null,
    status(code) { this.statusCode = code; return this; },
    set(key, value) { this.headers[key] = value; return this; },
    json(body) { this.body = body; return this; }
  });
  return { handler, response };
}

test('Turnstile verification rejects any origin except the exact Pages host', async () => {
  const { handler, response } = harness({ env: { TURNSTILE_SECRET_KEY: 'secret' } });
  const res = response();
  await handler({ get: () => 'https://smvastroservices.in', body: { token: 'valid' } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, 'TURNSTILE_ORIGIN_NOT_ALLOWED');
});

test('Turnstile verification fails closed when the secret is not configured', async () => {
  const { handler, response } = harness();
  const res = response();
  await handler({ get: name => name === 'Origin' ? 'https://smvastroservices.pages.dev' : '', body: { token: 'valid' } }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, 'TURNSTILE_NOT_CONFIGURED');
});

test('Turnstile verification accepts only a matching hostname and action', async () => {
  const { handler, response } = harness({ env: { TURNSTILE_SECRET_KEY: 'secret' } });
  const res = response();
  await handler({ get: name => name === 'Origin' ? 'https://smvastroservices.pages.dev' : '', body: { token: 'valid' } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true });
});

test('Turnstile verification rejects a valid token issued for another hostname', async () => {
  const { handler, response } = harness({
    env: { TURNSTILE_SECRET_KEY: 'secret' },
    fetchImpl: async () => new Response(JSON.stringify({
      success: true, hostname: 'smvastroservices.in', action: 'smv_auth'
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  });
  const res = response();
  await handler({ get: name => name === 'Origin' ? 'https://smvastroservices.pages.dev' : '', body: { token: 'valid' } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, 'TURNSTILE_VERIFICATION_FAILED');
});
