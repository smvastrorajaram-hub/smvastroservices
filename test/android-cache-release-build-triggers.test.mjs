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
  const endMarker = String.fromCharCode(10) + (name === 'pull_request' ? '  push:' : 'permissions:');
  const end = source.indexOf(endMarker, start + 1);
  assert.notEqual(end, -1, 'Missing end of workflow trigger section: ' + name);
  return source.slice(start, end);
}

test('SMV ASTRO production APK rebuilds when its root UI cache or location search changes', () => {
  for (const trigger of ['pull_request', 'push']) {
    const block = section(astro, trigger);
    for (const file of [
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
      assert.ok(block.includes('"' + file + '"'), trigger + ' must rebuild SMV ASTRO when ' + file + ' changes.');
    }
  }
});


test('SMV HOROSCOPE rebuilds when its compact native India place database or source shards change', () => {
  for (const trigger of ['pull_request', 'push']) {
    const block = section(horoscope, trigger);
    for (const file of [
      'scripts/build-native-india-places.mjs',
      'test/native-india-place-dataset.test.mjs',
      'public/horoscope/offline/places/india-manifest.json',
      'public/horoscope/offline/places/india/**'
    ]) {
      assert.ok(block.includes('"' + file + '"'), trigger + ' HOROSCOPE trigger misses ' + file);
    }
  }
});

test('SMV HOROSCOPE and SMV CALENDAR have separate scoped production rebuild triggers', () => {
  for (const trigger of ['pull_request', 'push']) {
    const horoscopeBlock = section(horoscope, trigger);
    const calendarBlock = section(calendar, trigger);
    for (const file of ['smvnative/**', 'scripts/build-native-engine-bundles.mjs',
      'scripts/verify-native-engine-runtime.mjs', 'test/native-engine-bundle-contract.test.mjs']) {
      assert.ok(horoscopeBlock.includes('"' + file + '"'), trigger + ' HOROSCOPE trigger misses ' + file);
      assert.ok(calendarBlock.includes('"' + file + '"'), trigger + ' CALENDAR trigger misses ' + file);
    }
    assert.ok(horoscopeBlock.includes('"smvhoroscopeproduction/**"'));
    assert.ok(calendarBlock.includes('"smvcalendarproduction/**"'));
    assert.ok(horoscopeBlock.includes('".github/workflows/build-smv-horoscope-production-apk.yml"'));
    assert.ok(calendarBlock.includes('".github/workflows/build-smv-calendar-production-apk.yml"'));
  }
});

test('Only signed production builds publish each app APK as a direct-download GitHub release asset', () => {
  for (const workflow of [astro, horoscope, calendar]) {
    assert.ok(workflow.includes('contents: write'));
    assert.ok(workflow.includes('softprops/action-gh-release@v2'));
    assert.ok(workflow.includes("if: ${{ env.SMV_SIGNED_RELEASE == 'true' }}"));
    assert.ok(workflow.includes('-run-${{ github.run_number }}'));
  }
  assert.ok(astro.includes('SMV-ASTRO-${{ env.SMV_ANDROID_VERSION_NAME }}.apk'));
  assert.ok(horoscope.includes('SMV-HOROSCOPE-${{ env.SMV_HOROSCOPE_ANDROID_VERSION_NAME }}.apk'));
  assert.ok(calendar.includes('SMV-CALENDAR-${{ env.SMV_CALENDAR_ANDROID_VERSION_NAME }}.apk'));
});
