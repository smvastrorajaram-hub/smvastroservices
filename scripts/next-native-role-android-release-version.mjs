import { appendFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const NATIVE_ROLE_RELEASE_APPS = Object.freeze({
  astro: {
    envName: 'SMV_ANDROID_VERSION_NAME',
    packageName: 'in.smvastroservices.smvastro'
  },
  customer: {
    envName: 'SMV_CUSTOMER_ANDROID_VERSION_NAME',
    packageName: 'in.smvastroservices.customer'
  },
  astrologer: {
    envName: 'SMV_ASTROLOGER_ANDROID_VERSION_NAME',
    packageName: 'in.smvastroservices.astrologer'
  },
  admin: {
    envName: 'SMV_ADMIN_ANDROID_VERSION_NAME',
    packageName: 'in.smvastroservices.admin'
  }
});

export const LEGACY_FOUR_APP_RELEASE_TAG = 'smv-native-android-four-apps-run-134';
export const LEGACY_FOUR_APP_RELEASE_VERSIONS = Object.freeze({
  astro: 'v8.10',
  customer: 'v1.0',
  astrologer: 'v1.0',
  admin: 'v1.0'
});

const RELEASE_TAG_PREFIX = 'smv-native-android-four-apps-run-';
const VERSION_MANIFEST_NAME = 'SMV-NATIVE-ANDROID-VERSIONS.json';
const MAX_RELEASE_PAGES = 20;

function parseVersion(versionName, appId) {
  const match = /^v([1-9][0-9]*)\.([0-9]{1,3})$/.exec(String(versionName || ''));
  if (!match) throw new Error('Invalid published Android version for ' + appId + '.');
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const versionCode = major * 1000 + minor;
  if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2100000000) {
    throw new Error('Published Android version is outside the supported range for ' + appId + '.');
  }
  return { versionName: 'v' + major + '.' + minor, versionCode };
}

export function validateNativeRoleVersionManifest(manifest) {
  if (!manifest || manifest.schemaVersion !== 1 || !manifest.apps || typeof manifest.apps !== 'object') {
    throw new Error('The latest four-app Release version manifest is invalid.');
  }
  const validated = {};
  for (const [appId, app] of Object.entries(NATIVE_ROLE_RELEASE_APPS)) {
    const item = manifest.apps[appId];
    if (!item || item.packageName !== app.packageName) {
      throw new Error('The latest four-app Release manifest has the wrong package identity for ' + appId + '.');
    }
    const version = parseVersion(item.versionName, appId);
    if (Number(item.versionCode) !== version.versionCode) {
      throw new Error('The latest four-app Release manifest has a mismatched versionCode for ' + appId + '.');
    }
    validated[appId] = { ...version, packageName: app.packageName };
  }
  return validated;
}

export function nextNativeRoleReleaseVersions(currentVersions) {
  const current = validateNativeRoleVersionManifest({
    schemaVersion: 1,
    apps: currentVersions
  });
  const next = {};
  for (const [appId, app] of Object.entries(NATIVE_ROLE_RELEASE_APPS)) {
    const currentVersion = current[appId];
    const major = Math.floor(currentVersion.versionCode / 1000);
    const minor = currentVersion.versionCode % 1000;
    const nextMajor = minor === 999 ? major + 1 : major;
    const nextMinor = minor === 999 ? 0 : minor + 1;
    const versionName = 'v' + nextMajor + '.' + nextMinor;
    const versionCode = nextMajor * 1000 + nextMinor;
    if (!Number.isSafeInteger(versionCode) || versionCode <= currentVersion.versionCode || versionCode > 2100000000) {
      throw new Error('Unable to allocate a strictly newer Android version for ' + appId + '.');
    }
    next[appId] = { appId, packageName: app.packageName, versionName, versionCode };
  }
  return next;
}

async function requestJson(fetchImpl, url, token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetchImpl(url, {
    method: 'GET',
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error('Four-app Release history request failed (HTTP ' + response.status + ').');
  return response.json();
}

export async function fetchLatestNativeRoleVersionManifest(
  fetchImpl = fetch,
  repository = process.env.GITHUB_REPOSITORY,
  token = process.env.GITHUB_TOKEN
) {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(String(repository || ''))) {
    throw new Error('GITHUB_REPOSITORY is missing or invalid; refusing to guess app versions.');
  }
  let latest = null;
  for (let page = 1; page <= MAX_RELEASE_PAGES; page += 1) {
    const url = 'https://api.github.com/repos/' + repository + '/releases?per_page=100&page=' + page;
    const releases = await requestJson(fetchImpl, url, token);
    if (!Array.isArray(releases)) throw new Error('GitHub Release history response is invalid.');
    latest = releases.find(release => String(release?.tag_name || '').startsWith(RELEASE_TAG_PREFIX)) || latest;
    if (latest || releases.length < 100) break;
  }
  if (!latest) throw new Error('No previous signed four-app Release exists; refusing to guess Android versions.');

  const asset = (latest.assets || []).find(item => item?.name === VERSION_MANIFEST_NAME);
  if (asset?.browser_download_url) {
    const manifestResponse = await fetchImpl(asset.browser_download_url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(20000)
    });
    if (!manifestResponse.ok) {
      throw new Error('The latest four-app Release version manifest could not be downloaded (HTTP ' + manifestResponse.status + ').');
    }
    return validateNativeRoleVersionManifest(await manifestResponse.json());
  }

  // One-time bootstrap from run 134. Its four APK AndroidManifest.xml files
  // were downloaded and inspected: ASTRO v8.10; CUSTOMER/ASTROLOGER/ADMIN v1.0.
  // Any later release without the manifest fails closed instead of guessing.
  if (latest.tag_name !== LEGACY_FOUR_APP_RELEASE_TAG) {
    throw new Error('The latest four-app Release is missing ' + VERSION_MANIFEST_NAME + '; refusing to reuse or guess a version.');
  }
  const legacyApps = {};
  for (const [appId, app] of Object.entries(NATIVE_ROLE_RELEASE_APPS)) {
    const version = parseVersion(LEGACY_FOUR_APP_RELEASE_VERSIONS[appId], appId);
    legacyApps[appId] = { ...version, packageName: app.packageName };
  }
  return legacyApps;
}

export async function appendNativeRoleVersionsToEnv(nextVersions, envPath = process.env.GITHUB_ENV) {
  if (!envPath) throw new Error('GITHUB_ENV is not available; version allocation must run inside GitHub Actions.');
  const lines = [];
  for (const [appId, app] of Object.entries(NATIVE_ROLE_RELEASE_APPS)) {
    const next = nextVersions?.[appId];
    const parsed = parseVersion(next?.versionName, appId);
    if (next?.packageName !== app.packageName || Number(next.versionCode) !== parsed.versionCode) {
      throw new Error('Refusing to write an invalid or mismatched Android version for ' + appId + '.');
    }
    lines.push(app.envName + '=' + parsed.versionName);
  }
  await appendFile(envPath, lines.join('\n') + '\n', { encoding: 'utf8' });
}

async function main() {
  const appIds = process.argv.slice(2);
  if (appIds.length !== Object.keys(NATIVE_ROLE_RELEASE_APPS).length ||
      new Set(appIds).size !== Object.keys(NATIVE_ROLE_RELEASE_APPS).length ||
      appIds.some(id => !NATIVE_ROLE_RELEASE_APPS[id])) {
    throw new Error('Pass all four app IDs: astro customer astrologer admin.');
  }
  const current = await fetchLatestNativeRoleVersionManifest();
  const next = nextNativeRoleReleaseVersions(current);
  await appendNativeRoleVersionsToEnv(next);
  for (const [appId, version] of Object.entries(next)) {
    process.stdout.write('Allocated ' + appId + ' ' + version.versionName +
      ' (versionCode ' + version.versionCode + ') above the latest signed Release.\n');
  }
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (entry === import.meta.url) {
  main().catch(error => {
    process.stderr.write('Native role Android version allocation failed: ' + (error?.message || String(error)) + '\n');
    process.exitCode = 1;
  });
}
