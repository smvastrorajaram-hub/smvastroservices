import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../public/smvastro.mjs', import.meta.url), 'utf8');
const start = source.indexOf('const SMV_TURNSTILE_ENABLED =');
const end = source.indexOf('\n\nlet smvHomeWalletOffersFetchedAt', start);
assert.ok(start >= 0 && end > start, 'Turnstile helpers must remain in the expected public auth module section');
const turnstileSource = source.slice(start, end);

function createHarness(fetchImpl = async () => ({
  ok: true,
  json: async () => ({ ok: true })
})) {
  const container = {
    children: [],
    attributes: {},
    isConnected: true,
    replaceChildren(...nodes) { this.children = nodes; },
    setAttribute(name, value) { this.attributes[name] = value; }
  };
  const renders = [];
  const removed = [];
  const resets = [];
  const messages = [];
  const window = {
    turnstile: {
      render(target, options) {
        const id = 'widget-' + (renders.length + 1);
        renders.push({ id, target, options });
        return id;
      },
      remove(id) { removed.push(id); },
      reset(id) { resets.push(id); }
    }
  };
  const document = {
    head: { appendChild() {} },
    getElementById(id) { return id === 'smvAuthTurnstile' ? container : null; }
  };
  const factory = new Function(
    '$', 'window', 'document', 'fetch', 'escapeHtml', 'location',
    turnstileSource + '\nreturn {\n' +
      'mount: smvMountTurnstile,\n' +
      'require: smvRequireTurnstileVerification,\n' +
      'getToken: () => smvTurnstileToken,\n' +
      'getWidgetId: () => smvTurnstileWidgetId,\n' +
      'getContainerId: () => smvTurnstileContainerId\n' +
    '};'
  );
  const api = factory(
    id => id === 'smvAuthTurnstile' ? container : null,
    window,
    document,
    fetchImpl,
    value => String(value),
    { hostname: 'smvastroservices.pages.dev' }
  );
  return { api, container, renders, removed, resets, messages, window };
}

test('Pressing Login before Turnstile finishes does not restart the in-progress challenge', async () => {
  const h = createHarness();
  const mountPromise = h.api.mount('smvAuthTurnstile');

  assert.equal(h.api.getContainerId(), 'smvAuthTurnstile');
  assert.equal(h.api.getToken(), '');

  const accepted = await h.api.require({ set innerHTML(value) { h.messages.push(value); } });
  assert.equal(accepted, false, 'login must wait until a Turnstile token is available');
  await mountPromise;

  assert.equal(h.renders.length, 1, 'the first submit must not render a second challenge');
  assert.deepEqual(h.removed, [], 'the active widget must not be removed');
  assert.equal(h.api.getWidgetId(), 'widget-1');
  assert.match(h.messages[0], /press Login again/i);
  assert.match(h.messages[0], /remain active/i);
});

test('Pressing Register before Turnstile finishes keeps the current registration challenge active', async () => {
  const h = createHarness();
  const mountPromise = h.api.mount('smvAuthTurnstile');
  const accepted = await h.api.require({ set innerHTML(value) { h.messages.push(value); } }, 'Register');
  assert.equal(accepted, false);
  await mountPromise;
  assert.equal(h.renders.length, 1, 'early registration submit must not render another challenge');
  assert.deepEqual(h.removed, [], 'registration submit must not remove the active widget');
  assert.match(h.messages[0], /registration button again/i);
  assert.match(h.messages[0], /remain active/i);
});

test('A completed Turnstile token is verified once and allows the login flow to continue', async () => {
  const requests = [];
  const h = createHarness(async (url, options) => {
    requests.push({ url, options });
    return { ok: true, json: async () => ({ ok: true }) };
  });
  await h.api.mount('smvAuthTurnstile');
  assert.equal(h.renders.length, 1);

  h.renders[0].options.callback('fresh-turnstile-token');
  assert.equal(h.api.getToken(), 'fresh-turnstile-token');

  const accepted = await h.api.require({ set innerHTML(value) { h.messages.push(value); } });
  assert.equal(accepted, true);
  assert.equal(requests.length, 1, 'Siteverify is called exactly once');
  assert.deepEqual(JSON.parse(requests[0].options.body), { token: 'fresh-turnstile-token' });
  assert.deepEqual(h.resets, ['widget-1'], 'the verified widget is reset only after server acceptance');
  assert.equal(h.api.getToken(), '');
});

test('The explicit Login path gates Firebase sign-in behind successful Turnstile verification', () => {
  const loginStart = source.indexOf('async function submitAuth(mode){');
  const loginEnd = source.indexOf('\nlet authReadyResolve;', loginStart);
  assert.ok(loginStart >= 0 && loginEnd > loginStart, 'submitAuth must be present');
  const login = source.slice(loginStart, loginEnd);
  const gate = login.indexOf('if(!await smvRequireTurnstileVerification(msg,mode==="login"?"Login":"Register"))return;');
  const firebaseSignIn = login.indexOf('signInWithEmailAndPassword(auth,email,password)');
  assert.ok(gate >= 0 && firebaseSignIn > gate, 'Firebase sign-in must not run before server-verified Turnstile succeeds');
});
