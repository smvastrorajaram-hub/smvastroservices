import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  LEGACY_FOUR_APP_RELEASE_TAG,
  LEGACY_FOUR_APP_RELEASE_VERSIONS,
  NATIVE_ROLE_RELEASE_APPS,
  appendNativeRoleVersionsToEnv,
  fetchLatestNativeRoleVersionManifest,
  nextNativeRoleReleaseVersions,
  validateNativeRoleVersionManifest
} from '../scripts/next-native-role-android-release-version.mjs';

const baseline = () => ({
  astro: { packageName: NATIVE_ROLE_RELEASE_APPS.astro.packageName, versionName: 'v8.10', versionCode: 8010 },
  customer: { packageName: NATIVE_ROLE_RELEASE_APPS.customer.packageName, versionName: 'v1.0', versionCode: 1000 },
  astrologer: { packageName: NATIVE_ROLE_RELEASE_APPS.astrologer.packageName, versionName: 'v1.0', versionCode: 1000 },
  admin: { packageName: NATIVE_ROLE_RELEASE_APPS.admin.packageName, versionName: 'v1.0', versionCode: 1000 }
});

test('four Native app versions increase above the verified last signed release', () => {
  const next = nextNativeRoleReleaseVersions(baseline());
  assert.deepEqual(
    Object.fromEntries(Object.entries(next).map(([id, value]) => [id, [value.versionName, value.versionCode]])),
    {
      astro: ['v8.11', 8011],
      customer: ['v1.1', 1001],
      astrologer: ['v1.1', 1001],
      admin: ['v1.1', 1001]
    }
  );
});

test('version manifest validates each permanent package identity and Android versionCode', () => {
  const apps = baseline();
  const validated = validateNativeRoleVersionManifest({ schemaVersion: 1, apps });
  assert.equal(validated.astro.versionCode, 8010);
  assert.equal(validated.admin.packageName, NATIVE_ROLE_RELEASE_APPS.admin.packageName);

  const wrongPackage = baseline();
  wrongPackage.customer.packageName = 'in.some.other.customer';
  assert.throws(
    () => validateNativeRoleVersionManifest({ schemaVersion: 1, apps: wrongPackage }),
    /wrong package identity/
  );

  const wrongCode = baseline();
  wrongCode.astro.versionCode = 8011;
  assert.throws(
    () => validateNativeRoleVersionManifest({ schemaVersion: 1, apps: wrongCode }),
    /mismatched versionCode/
  );
  assert.throws(() => validateNativeRoleVersionManifest({ schemaVersion: 2, apps }), /invalid/);
});

test('allocator downloads and validates the manifest attached to the latest signed four-app release', async () => {
  const calls = [];
  const manifest = { schemaVersion: 1, apps: baseline() };
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url === 'https://api.github.com/repos/smvastrorajaram-hub/smvastroservices/releases?per_page=100&page=1') {
      return new Response(JSON.stringify([{
        tag_name: 'smv-native-android-four-apps-run-135',
        assets: [{ name: 'SMV-NATIVE-ANDROID-VERSIONS.json', browser_download_url: 'https://downloads.example/native-versions.json' }]
      }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (url === 'https://downloads.example/native-versions.json') {
      return new Response(JSON.stringify(manifest), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error('Unexpected URL: ' + url);
  };

  const current = await fetchLatestNativeRoleVersionManifest(
    fetchImpl,
    'smvastrorajaram-hub/smvastroservices',
    'test-token'
  );
  const next = nextNativeRoleReleaseVersions(current);
  assert.equal(next.astro.versionName, 'v8.11');
  assert.equal(next.customer.versionName, 'v1.1');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].options.headers.Authorization, 'Bearer test-token');
});

test('one-time bootstrap only accepts the already inspected four-app run 134', async () => {
  const fetchImpl = async () => new Response(JSON.stringify([{
    tag_name: LEGACY_FOUR_APP_RELEASE_TAG,
    assets: []
  }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const current = await fetchLatestNativeRoleVersionManifest(
    fetchImpl,
    'smvastrorajaram-hub/smvastroservices',
    'test-token'
  );
  for (const [appId, version] of Object.entries(LEGACY_FOUR_APP_RELEASE_VERSIONS)) {
    assert.equal(current[appId].versionName, version);
  }

  const unmanifestedLaterRelease = async () => new Response(JSON.stringify([{
    tag_name: 'smv-native-android-four-apps-run-135',
    assets: []
  }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  await assert.rejects(
    () => fetchLatestNativeRoleVersionManifest(
      unmanifestedLaterRelease,
      'smvastrorajaram-hub/smvastroservices',
      'test-token'
    ),
    /missing SMV-NATIVE-ANDROID-VERSIONS.json/
  );
});

test('GITHUB_ENV receives exactly one increasing version variable for each Native role app', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'smv-four-app-version-env-'));
  const envFile = path.join(directory, 'github-env');
  try {
    await appendNativeRoleVersionsToEnv(nextNativeRoleReleaseVersions(baseline()), envFile);
    assert.equal(await readFile(envFile, 'utf8'), [
      'SMV_ANDROID_VERSION_NAME=v8.11',
      'SMV_CUSTOMER_ANDROID_VERSION_NAME=v1.1',
      'SMV_ASTROLOGER_ANDROID_VERSION_NAME=v1.1',
      'SMV_ADMIN_ANDROID_VERSION_NAME=v1.1',
      ''
    ].join('\n'));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
