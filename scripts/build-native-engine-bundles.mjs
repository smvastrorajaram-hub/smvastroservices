import { mkdir, copyFile, readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.resolve(process.argv[2] || path.join(root, 'smvnative/build/generated/nativeAssets'));
const nativeDir = path.join(output, 'native');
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

bundle('public/horoscope/native-horoscope-engine.mjs', 'smv-native-horoscope.js');
bundle('public/horoscope/native-calendar-engine.mjs', 'smv-native-calendar.js');

await copyFile(path.join(root, 'public/horoscope/offline/vendor/wasm/swisseph.wasm'),
  path.join(nativeDir, 'swisseph.wasm'));
for (const suffix of ['06', '12', '18', '24']) {
  await copyFile(path.join(root, 'public/horoscope/offline/ephe/sepl_' + suffix + '.se1'),
    path.join(nativeDir, 'sepl_' + suffix + '.se1'));
  await copyFile(path.join(root, 'public/horoscope/offline/ephe/semo_' + suffix + '.se1'),
    path.join(nativeDir, 'semo_' + suffix + '.se1'));
}
console.log('Prepared native Horoscope and Calendar bundles with Swiss Ephemeris data for years 600–2999.');
const placesSource = path.join(root, 'public/horoscope/offline/places');
const placesOutput = path.join(nativeDir, 'places', 'india');
const placesManifest = JSON.parse(await readFile(path.join(placesSource, 'india-manifest.json'), 'utf8'));
await mkdir(placesOutput, {recursive: true});
await copyFile(path.join(placesSource, 'india-manifest.json'),
  path.join(nativeDir, 'places', 'india-manifest.json'));
for (const metadata of Object.values(placesManifest.shards || {})) {
  if (!metadata?.file || !/^[a-z]+\\.json$/.test(metadata.file)) {
    throw new Error('Invalid offline India place-shard manifest entry.');
  }
  await copyFile(path.join(placesSource, 'india', metadata.file),
    path.join(placesOutput, metadata.file));
}

console.log('Packaged all ' + placesManifest.records + ' offline India place records in ' +
  Object.keys(placesManifest.shards || {}).length + ' native asset shards.');
