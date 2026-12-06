import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../public/smvastro.mjs', import.meta.url), 'utf8');
const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');

function section(text, startNeedle, endNeedle) {
  const start = text.indexOf(startNeedle);
  const end = text.indexOf(endNeedle, start);
  assert.ok(start >= 0 && end > start, `Expected source section: ${startNeedle}`);
  return text.slice(start, end);
}

const passwordHelperSource = section(
  source,
  'function smvRegistrationPasswordError(password,confirmation){',
  '\nfunction smvPasswordEye(visible){'
);
const passwordError = new Function(passwordHelperSource + '\nreturn smvRegistrationPasswordError;')();

test('Registration password validator accepts only matching passwords of at least six characters', () => {
  assert.equal(passwordError('astro123', 'astro123'), '');
  assert.match(passwordError('short', 'short'), /at least 6 characters/i);
  assert.match(passwordError('astro123', ''), /re-type/i);
  assert.match(passwordError('astro123', 'astro124'), /do not match/i);
});

test('Customer registration includes Re-type Password and validates it before Firebase account creation', () => {
  const authModal = section(source, 'function openAuth(mode="login"){', 'window.__smvOpenAuth');
  assert.match(authModal, /id="confirmPassword"/);
  assert.match(authModal, /!isLogin/);

  const submit = section(source, 'async function submitAuth(mode){', '\nlet authReadyResolve;');
  const passwordCheck = submit.indexOf('smvRegistrationPasswordError(password,confirmPassword)');
  const turnstileCheck = submit.indexOf('smvRequireTurnstileVerification(msg,mode==="login"?"Login":"Register")');
  const firebaseCreate = submit.indexOf('createUserWithEmailAndPassword(auth,email,password)');
  assert.ok(passwordCheck >= 0 && turnstileCheck > passwordCheck && firebaseCreate > turnstileCheck,
    'Customer password confirmation and Turnstile verification must both pass before Firebase creates an account');
});

test('Astrologer registration includes Re-type Password and validates it before Firebase account creation', () => {
  assert.match(html, /id="arConfirmPassword"[^>]*type="password"/);

  const submit = section(
    source,
    '$("astroRegistrationForm")?.addEventListener("submit",async e=>{',
    '\n// ---------- Dashboard / admin / session ----------'
  );
  const passwordCheck = submit.indexOf('smvRegistrationPasswordError(password,confirmPassword)');
  const turnstileCheck = submit.indexOf('smvRequireTurnstileVerification($("astroRegMsg"),"Register")');
  const firebaseCreate = submit.indexOf('createUserWithEmailAndPassword(auth,email,password)');
  assert.ok(passwordCheck >= 0 && turnstileCheck > passwordCheck && firebaseCreate > turnstileCheck,
    'Astrologer password confirmation and Turnstile verification must both pass before Firebase creates an account');
});
