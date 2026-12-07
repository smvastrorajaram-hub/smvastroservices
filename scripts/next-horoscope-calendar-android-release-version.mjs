import { pathToFileURL } from 'node:url';
import path from 'node:path';
import {
  appendAndroidReleaseVersionToEnv,
  resolveNextAndroidReleaseVersion
} from './next-android-release-version.mjs';

const MAX_ATTEMPTS = 4;
const RETRY_BASE_MS = 250;

async function fetchWithGithubReleaseRetry(fetchImpl, url, options) {
  if (!String(url).startsWith('https://api.github.com/repos/')) {
    return fetchImpl(url, options);
  }

  let lastError;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetchImpl(url, options);
      if (response.ok) return response;
      const transient = response.status === 429 || response.status >= 500;
      if (!transient || attempt === MAX_ATTEMPTS - 1) return response;
      const retryAfter = Number(response.headers?.get?.('retry-after'));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 5000)
        : Math.min(RETRY_BASE_MS * (2 ** attempt), 2000);
      await new Promise(resolve => setTimeout(resolve, delay));
    } catch (error) {
      lastError = error;
      if (attempt === MAX_ATTEMPTS - 1) throw error;
      await new Promise(resolve => setTimeout(
        resolve,
        Math.min(RETRY_BASE_MS * (2 ** attempt), 2000)
      ));
    }
  }
  throw lastError || new Error('GitHub Android release history request failed after retries.');
}

export async function resolveNextHoroscopeCalendarAndroidReleaseVersion(
  appId,
  fetchImpl = fetch,
  repository = process.env.GITHUB_REPOSITORY,
  token = process.env.GITHUB_TOKEN
) {
  return resolveNextAndroidReleaseVersion(
    appId,
    (url, options) => fetchWithGithubReleaseRetry(fetchImpl, url, options),
    repository,
    token
  );
}

async function main() {
  const appIds = process.argv.slice(2);
  if (!appIds.length || appIds.some(id => !['horoscope', 'calendar'].includes(id))) {
    throw new Error('Pass one or more app IDs: horoscope, calendar.');
  }
  if (!process.env.GITHUB_ENV) {
    throw new Error('GITHUB_ENV is not available; this script must run inside GitHub Actions.');
  }
  if (!process.env.GITHUB_REPOSITORY) {
    throw new Error('GITHUB_REPOSITORY is not available; refusing to allocate a possibly duplicate Android version.');
  }
  for (const appId of appIds) {
    const next = await resolveNextHoroscopeCalendarAndroidReleaseVersion(appId);
    await appendAndroidReleaseVersionToEnv(appId, next);
    process.stdout.write(
      'Allocated ' + appId + ' next version ' + next.versionName +
      ' (versionCode ' + next.versionCode + ') from the maximum Cloudflare/GitHub release history.\n'
    );
  }
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (entry === import.meta.url) {
  main().catch(error => {
    process.stderr.write('Android release version allocation failed: ' + (error?.message || String(error)) + '\n');
    process.exitCode = 1;
  });
}
