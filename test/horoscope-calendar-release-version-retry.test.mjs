import test from 'node:test';
import assert from 'node:assert/strict';
import { ANDROID_RELEASE_APPS, nextAndroidReleaseVersion, versionNameFromAndroidReleaseTag } from '../scripts/next-android-release-version.mjs';
import { resolveNextHoroscopeCalendarAndroidReleaseVersion } from '../scripts/next-horoscope-calendar-android-release-version.mjs';

const current = (appId, versionName, versionCode) => ({
  success: true,
  available: true,
  appId,
  appName: appId,
  packageName: ANDROID_RELEASE_APPS[appId].packageName,
  versionName,
  versionCode
});

test('Horoscope and Calendar version allocation retries transient GitHub release history HTTP 500', async () => {
  let githubCalls = 0;
  const fetchImpl = async url => {
    if (url.includes('smv-astro-apk-release-api.astroservices.workers.dev')) {
      return new Response(JSON.stringify(current('horoscope', 'v8.1', 8001)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    githubCalls += 1;
    if (githubCalls === 1) return new Response('temporary GitHub API failure', { status: 500 });
    return new Response(JSON.stringify([{ tag_name: 'smv-horoscope-apk-v8.1-run-123' }]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };
  const next = await resolveNextHoroscopeCalendarAndroidReleaseVersion(
    'horoscope', fetchImpl, 'smvastrorajaram-hub/smvastroservices', 'test-token'
  );
  assert.equal(githubCalls, 2);
  assert.deepEqual(next, { appId: 'horoscope', versionName: 'v8.2', versionCode: 8002 });
});

test('Horoscope version allocation recognizes published production release tags and never downgrades', () => {
  assert.equal(versionNameFromAndroidReleaseTag('smv-horoscope-v8.4-run-205', 'horoscope'), 'v8.4');
  assert.equal(versionNameFromAndroidReleaseTag('smv-horoscope-v9.5-run-45', 'horoscope'), 'v9.5');
  assert.equal(versionNameFromAndroidReleaseTag('smv-horoscope-apk-v9.8-run-12', 'horoscope'), 'v9.8');
  const next = nextAndroidReleaseVersion(
    current('horoscope', 'v8.1', 8001),
    'horoscope',
    ['smv-horoscope-v8.4-run-205', 'smv-horoscope-v9.5-run-45']
  );
  assert.deepEqual(next, { appId: 'horoscope', versionName: 'v9.6', versionCode: 9006 });
});
