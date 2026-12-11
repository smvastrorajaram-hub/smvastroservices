import { mkdir, copyFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.resolve(process.argv[2] || path.join(root, 'smvnative/build/generated/nativeAssets'));
const target = String(process.argv[3] || 'all').toLowerCase();
const nativeDir = path.join(output, 'native');

if (!['all', 'shared', 'horoscope', 'calendar'].includes(target)) {
  throw new Error('Unknown native asset target: ' + target + '. Use all, shared, horoscope or calendar.');
}

await mkdir(nativeDir, {recursive: true});

function bundle(entry, name) {
  const args = [
    '--yes', 'esbuild@0.25.5', path.join(root, entry),
    '--bundle', '--platform=browser', '--format=iife', '--target=es2020',
    '--minify', '--external:node:*',
    '--define:import.meta.url="file:///smv/native/"',
    '--outfile=' + path.join(nativeDir, name)
  ];
  const result = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', args, {
    cwd: root, encoding: 'utf8', stdio: 'inherit'
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('esbuild failed for ' + entry + ' with exit code ' + result.status);
}

async function copySharedAssets() {
  await copyFile(path.join(root, 'public/horoscope/offline/vendor/wasm/swisseph.wasm'),
    path.join(nativeDir, 'swisseph.wasm'));
  for (const suffix of ['06', '12', '18', '24']) {
    await copyFile(path.join(root, 'public/horoscope/offline/ephe/sepl_' + suffix + '.se1'),
      path.join(nativeDir, 'sepl_' + suffix + '.se1'));
    await copyFile(path.join(root, 'public/horoscope/offline/ephe/semo_' + suffix + '.se1'),
      path.join(nativeDir, 'semo_' + suffix + '.se1'));
  }
}

if (target === 'all' || target === 'shared') {
  // Shared library contains Swiss Ephemeris runtime data only. Product-specific
  // calculation bundles are generated into their corresponding app modules.
  await rm(path.join(nativeDir, 'smv-native-horoscope.js'), {force: true});
  await rm(path.join(nativeDir, 'smv-native-calendar.js'), {force: true});
  await copySharedAssets();
}
if (target === 'all' || target === 'horoscope') {
  await bundle('public/horoscope/native-horoscope-engine.mjs', 'smv-native-horoscope.js');
}
if (target === 'all' || target === 'calendar') {
  await bundle('public/horoscope/native-calendar-engine.mjs', 'smv-native-calendar.js');
}

console.log('Prepared SMV native assets for target ' + target + '.');
