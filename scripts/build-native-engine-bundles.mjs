import { mkdir, copyFile, unlink } from 'node:fs/promises';
import { writeDeepMatchingModule } from './native-deep-matching-source.mjs';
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
// compressed in smv-deep-matching-engine-*.txt. Generate the import beside its wrapper so esbuild
// resolves it as a normal relative module; remove the temporary source after creating the APK bundle.
const generatedSources = path.join(root, 'public/horoscope');
const deepMatchingModule = await writeDeepMatchingModule(root, generatedSources);
try {
  bundle('public/horoscope/native-horoscope-engine.mjs', 'smv-native-horoscope.js');
} finally {
  await unlink(deepMatchingModule).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
}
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
