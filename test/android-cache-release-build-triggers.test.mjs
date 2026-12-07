import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(file, 'utf8');
const astro = read('.github/workflows/build-smv-astro-production-apk.yml');
const horoscope = read('.github/workflows/build-smv-horoscope-production-apk.yml');
const calendar = read('.github/workflows/build-smv-calendar-production-apk.yml');

function section(source, name) {
  const start = source.indexOf('  ' + name + ':');
  assert.notEqual(start, -1, 'Missing workflow trigger section: ' + name);
  const endMarker = name === 'pull_request' ? '\n  push:' : '\npermissions:';
  const end = source.indexOf(endMarker, start + 1);
  assert.notEqual(end, -1, 'Missing end of workflow trigger section: ' + name);
  return source.slice(start, end);
}

test('SMV ASTRO production APK rebuilds when its root UI cache or location search changes', () => {
  for (const trigger of ['pull_request', 'push']) {
    const block = section(astro, trigger);
    for (const file of [
      'icon/astro_512.png',
      'public/sw.js',
      'public/main-location-search.js',
      'public/question-place-search.mjs',
      'public/horoscope/offline/places/place-search.mjs',
      'public/horoscope/offline/places/location-search.mjs',
      'public/horoscope/offline/places/india-manifest.json',
      'scripts/next-android-release-version.mjs',
      'test/android-release-version-resolution.test.mjs',
      'test/android-cache-release-build-triggers.test.mjs'
    ]) {
      assert.ok(block.includes('"' + file + '"'), trigger + ' must build a new SMV ASTRO APK when ' + file + ' changes.');
    }
  }
});

test('SMV HOROSCOPE and SMV CALENDAR production APKs rebuild when either scoped UI cache or GeoNames loader changes', () => {
  for (const trigger of ['pull_request', 'push']) {
    const horoscopeBlock = section(horoscope, trigger);
    const calendarBlock = section(calendar, trigger);
    for (const file of [
      'icon/horoscope_512.png',
      'icon/calendar_512.png',
      'public/horoscope/sw.js',
      'public/horoscope/calendar/sw.js',
      'public/horoscope/horoscope.js',
      'public/horoscope/offline/server-wrapper.browser.mjs',
      'public/horoscope/offline/swiss_vedic.browser.mjs',
      'public/horoscope/offline/true-bphs-de441-engine.browser.mjs',
      'public/horoscope/offline/true-bphs-swiss-engine.browser.mjs',
      'public/horoscope/offline/bphs-shadbala-assembly.browser.mjs',
      'public/horoscope/offline/swiss-mean-orbit-cheshta.browser.mjs',
      'public/horoscope/offline/bphs-cheshta-input-audit.browser.mjs',
      'public/horoscope/offline/true-bphs-components.browser.mjs',
      'public/horoscope/offline/effective-lahiri-frame.browser.mjs',
      'public/horoscope/de441-bphs/**',
      'public/horoscope/offline/ephe/**',
      'public/horoscope/location-search-online-offline.js',
      'public/question-place-search.mjs',
      'public/horoscope/offline/places/place-search.mjs',
      'public/horoscope/offline/places/location-search.mjs',
      'public/horoscope/offline/places/india-manifest.json',
      'scripts/next-android-release-version.mjs',
      'test/android-release-version-resolution.test.mjs',
      'test/android-cache-release-build-triggers.test.mjs'
    ]) {
      assert.ok(block.includes('"' + file + '"'), trigger + ' must build HOROSCOPE/CALENDAR APKs when ' + file + ' changes.');
    }
  }
});

test('Only signed production builds publish raw APK files as direct-download GitHub release assets', () => {
  assert.ok(astro.includes('contents: write'));
  assert.ok(horoscope.includes('contents: write'));
  assert.ok(calendar.includes('contents: write'));
  assert.ok(astro.includes("Publish raw signed SMV ASTRO APK direct-download release asset"));
  assert.ok(horoscope.includes("Publish raw signed HOROSCOPE APK direct-download release asset"));
  assert.ok(calendar.includes("Publish raw signed CALENDAR APK direct-download release asset"));
  assert.ok(astro.includes('softprops/action-gh-release@v2'));
  assert.ok(horoscope.includes('softprops/action-gh-release@v2'));
  assert.ok(calendar.includes('softprops/action-gh-release@v2'));
  assert.ok(astro.includes("if: ${{ env.SMV_SIGNED_RELEASE == 'true' }}"));
  assert.ok(horoscope.includes("if: ${{ env.SMV_SIGNED_RELEASE == 'true' }}"));
  assert.ok(calendar.includes("if: ${{ env.SMV_SIGNED_RELEASE == 'true' }}"));
  assert.ok(astro.includes('SMV-ASTRO-${{ env.SMV_ANDROID_VERSION_NAME }}.apk'));
  assert.ok(horoscope.includes('SMV-HOROSCOPE-${{ env.SMV_HOROSCOPE_ANDROID_VERSION_NAME }}.apk'));
  assert.ok(calendar.includes('SMV-CALENDAR-${{ env.SMV_CALENDAR_ANDROID_VERSION_NAME }}.apk'));
  assert.ok(calendar.includes('SMV-CALENDAR-${{ env.SMV_CALENDAR_ANDROID_VERSION_NAME }}.apk'));
  assert.ok(astro.includes('-run-${{ github.run_number }}'));
  assert.ok(horoscope.includes('-run-${{ github.run_number }}'));
  assert.ok(calendar.includes('-run-${{ github.run_number }}'));
});
