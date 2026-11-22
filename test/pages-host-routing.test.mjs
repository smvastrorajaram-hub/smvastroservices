import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSmvPagesAssetPath } from '../public/smv-pages-host-routing.mjs';

test('Horoscope custom host maps root and root-relative assets into /horoscope', () => {
  assert.equal(resolveSmvPagesAssetPath('horoscope.smvastroservices.in', '/'), '/horoscope/');
  assert.equal(resolveSmvPagesAssetPath('HOROSCOPE.SMVASTROSERVICES.IN', '/horoscope.css'), '/horoscope/horoscope.css');
  assert.equal(resolveSmvPagesAssetPath('horoscope.smvastroservices.in', '/sw.js'), '/horoscope/sw.js');
  assert.equal(resolveSmvPagesAssetPath('horoscope.smvastroservices.in', '/horoscope/assets/logo.webp'), '/horoscope/assets/logo.webp');
});

test('Calendar custom host maps its shell and root-scoped assets correctly', () => {
  assert.equal(resolveSmvPagesAssetPath('calendar.smvastroservices.in', '/'), '/horoscope/calendar/index.html');
  assert.equal(resolveSmvPagesAssetPath('calendar.smvastroservices.in', '/manifest-en.webmanifest'), '/horoscope/calendar/manifest-en.webmanifest');
  assert.equal(resolveSmvPagesAssetPath('calendar.smvastroservices.in', '/sw.js'), '/horoscope/calendar/sw.js');
  assert.equal(resolveSmvPagesAssetPath('calendar.smvastroservices.in', '/horoscope.css'), '/horoscope/horoscope.css');
  assert.equal(resolveSmvPagesAssetPath('calendar.smvastroservices.in', '/assets/smv-calendar-website.webp'), '/horoscope/assets/smv-calendar-website.webp');
  assert.equal(resolveSmvPagesAssetPath('calendar.smvastroservices.in', '/offline/places/location-search.mjs'), '/horoscope/offline/places/location-search.mjs');
});

test('Main site and unrelated hosts are not rewritten', () => {
  assert.equal(resolveSmvPagesAssetPath('smvastroservices.in', '/'), null);
  assert.equal(resolveSmvPagesAssetPath('www.smvastroservices.in', '/wallet/'), null);
  assert.equal(resolveSmvPagesAssetPath('smvastroservices.pages.dev', '/horoscope/'), null);
  assert.equal(resolveSmvPagesAssetPath('auth.smvastroservices.in', '/'), null);
  assert.equal(resolveSmvPagesAssetPath('verify.smvastroservices.in', '/'), null);
});
