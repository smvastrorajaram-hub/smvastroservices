import { mkdir, copyFile } from 'node:fs/promises';
import { writeDeepMatchingModule, DEEP_MATCHING_MODULE_NAME } from './native-deep-matching-source.mjs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.resolve(process.argv[2] || path.join(root, 'smvnative/build/generated/nativeAssets'));
const nativeDir = path.join(output, 'native');
await mkdir(nativeDir, {recursive: true});

function bundle(entry, name, extraArgs = []) {
  const args = [
    '--yes', 'esbuild@0.25.5', path.join(root, entry),
    '--bundle', '--platform=browser', '--format=iife', '--target=es2020',
    '--minify', '--external:node:*',
    '--define:import.meta.url="file:///smv/native/"',
    ...extraArgs,
    '--outfile=' + path.join(nativeDir, name)
  ];
  const result = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', args, {
    cwd: root, encoding: 'utf8', stdio: 'inherit'
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('esbuild failed for ' + entry + ' with exit code ' + result.status);
}

// The Marriage Matching API embeds the website's Deep Marriage Matching engine. Its source is stored
// compressed in smv-deep-matching-engine-*.txt, so expand it into a generated module outside the APK assets.
const generatedSources = path.join(path.dirname(output), 'nativeBundleSources');
const deepMatchingModule = await writeDeepMatchingModule(root, generatedSources);
bundle('public/horoscope/native-horoscope-engine.mjs', 'smv-native-horoscope.js',
  ['--alias:' + DEEP_MATCHING_MODULE_NAME + '=' + deepMatchingModule]);
bundle('public/horoscope/native-calendar-engine.mjs', 'smv-native-calendar.js');

await copyFile(path.join(root, 'public/horoscope/offline/vendor/wasm/swisseph.wasm'),
  path.join(nativeDir, 'swisseph.wasm'));
for (const suffix of ['00', '06', '12', '18', '24', '30']) {
  await copyFile(path.join(root, 'public/horoscope/offline/ephe/sepl_' + suffix + '.se1'),
    path.join(nativeDir, 'sepl_' + suffix + '.se1'));
  await copyFile(path.join(root, 'public/horoscope/offline/ephe/semo_' + suffix + '.se1'),
    path.join(nativeDir, 'semo_' + suffix + '.se1'));
}
console.log('Prepared native Horoscope and Calendar bundles with Swiss Ephemeris data for years 0000–3000.');
