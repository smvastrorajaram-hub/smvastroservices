import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(path, 'utf8');
const html = read('public/index.html');
const frontend = read('public/smvastro.mjs');

test('Admin dashboard exposes independent APK version-history areas for all three signed apps', () => {
  for (const id of [
    'adminAndroidAppHistory',
    'adminHoroscopeAndroidAppHistory',
    'adminCalendarAndroidAppHistory'
  ]) {
    assert.ok(html.includes('id="' + id + '"'), 'missing APK history container: ' + id);
  }
  for (const id of [
    'adminAndroidAppRefresh',
    'adminHoroscopeAndroidAppRefresh',
    'adminCalendarAndroidAppRefresh'
  ]) {
    assert.ok(html.includes('id="' + id + '"'), 'missing APK refresh control: ' + id);
  }
});

test('HOROSCOPE and CALENDAR history requests and delete actions use app-scoped Worker routes', () => {
  assert.match(frontend, /function smvAdminAndroidAppHistoryPath/);
  assert.match(frontend, /app\.workerPath\+'\/versions'/);
  assert.match(frontend, /function smvAdminAndroidAppDeletePath/);
  assert.match(frontend, /deleteAdminAndroidAppVersionFor/);
  assert.match(frontend, /Could not reach the Cloudflare APK history endpoint/);
});

test('Admin release UI explains rollback uploads and protects the latest published APK', () => {
  assert.match(frontend, /Any positive versionCode can be uploaded, including a versionCode already used before/);
  assert.match(frontend, /data-release-id/);
  assert.match(frontend, /current published version cannot be deleted/i);
});

test('The updated Admin APK controller is not served from the previous main-site cache', () => {
  const sw = read('public/sw.js');
  assert.match(html, /smvastro\.mjs\?v=20261211-apk-any-version-release-id-v1/);
  assert.match(sw, /smv-20261211-apk-any-version-release-id-v1/);
  assert.match(sw, /smv-20261211-apk-any-version-release-id-prod-v1/);
});
