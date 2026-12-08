import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Horoscope uses the configured Firebase project Auth helper on every supported host', async () => {
  const source = await readFile(new URL('../public/horoscope/horoscope-auth.mjs', import.meta.url), 'utf8');
  assert.match(source, /authDomain:"smv-astro\.firebaseapp\.com"/);
  assert.doesNotMatch(source, /authDomain:[^,}]*auth\.smvastroservices\.in/);
  assert.match(source, /signInWithEmailAndPassword\(auth,email,password\)/);
  assert.match(source, /fetch\(state\.backend\+'\/account\/role'/);
});

test('Horoscope accepts all three existing SMV account roles after server verification', async () => {
  const source = await readFile(new URL('../public/horoscope/horoscope-auth.mjs', import.meta.url), 'utf8');
  assert.match(source, /\['customer','astrologer','admin'\]\.includes\(role\)/);
  assert.match(source, /isAdmin=role==='admin'/);
});

test('Horoscope Firebase initialization is independent from the role API', async () => {
  const source = await readFile(new URL('../public/horoscope/horoscope-auth.mjs', import.meta.url), 'utf8');
  const init = source.slice(source.indexOf('async function initLocalAuth()'), source.indexOf('async function refreshLocalUser('));
  assert.doesNotMatch(init, /refreshLocalUser\(/);
  assert.match(source, /initLocalAuth\(\)\.then\(async\(\{auth\}\)=>\{if\(auth\.currentUser\)\{try\{await refreshLocalUser\(auth\.currentUser,true\)/);
});
