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

test('Horoscope login is not restored after refresh or closing the page', async () => {
  const source = await readFile(new URL('../public/horoscope/horoscope-auth.mjs', import.meta.url), 'utf8');
  assert.match(source, /setPersistence\(auth,authMod\.inMemoryPersistence\)/);
  assert.doesNotMatch(source, /browserLocalPersistence|browserSessionPersistence/);
  assert.doesNotMatch(source, /smv-offline-owner/);
  assert.match(source, /initLocalAuth\(\)\.then\(\(\)=>renderAuthStatus\(\)\)/);
});
