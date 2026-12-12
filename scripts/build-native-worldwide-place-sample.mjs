import {mkdir, readFile, stat, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  buildWorldPlaceRecords,
  chooseWorldShardKey,
  parseAdmin1Names,
  parseCountryNames,
  readZipEntry
} from './build-native-worldwide-places.mjs';

const SOURCES = {
  cities: 'https://download.geonames.org/export/dump/cities500.zip',
  countries: 'https://download.geonames.org/export/dump/countryInfo.txt',
  admin1: 'https://download.geonames.org/export/dump/admin1CodesASCII.txt'
};

async function fetchCached(url, cachePath, maxAgeDays = 7) {
  await mkdir(path.dirname(cachePath), {recursive: true});
  try {
    const details = await stat(cachePath);
    if (details.size > 0 && Date.now() - details.mtimeMs < maxAgeDays * 86400000
        && process.env.SMV_GEONAMES_REFRESH !== '1') {
      return await readFile(cachePath);
    }
  } catch {
    // Download the source when no usable cache exists.
  }
  const response = await fetch(url, {signal: AbortSignal.timeout(180000)});
  if (!response.ok) throw new Error('GeoNames download failed (' + response.status + '): ' + url);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length) throw new Error('GeoNames download was empty: ' + url);
  await writeFile(cachePath, bytes);
  return bytes;
}

function stratifiedSample(values, fraction) {
  const count = Math.min(values.length, Math.max(1, Math.round(values.length * fraction)));
  return Array.from({length: count}, (_, index) => {
    const at = Math.min(values.length - 1, Math.floor((index + 0.5) * values.length / count));
    return values[at];
  });
}

async function main() {
  const fraction = Number(process.argv[2] || '0.10');
  const outputRoot = path.resolve(process.argv[3] || 'smvhoroscopeproduction/build/worldwide-sample');
  if (!Number.isFinite(fraction) || fraction < 0.01 || fraction > 0.5) {
    throw new Error('Sample fraction must be between 0.01 and 0.50.');
  }
  const cacheRoot = process.env.SMV_GEONAMES_CACHE_DIR
    ? path.resolve(process.env.SMV_GEONAMES_CACHE_DIR)
    : path.join(os.homedir(), '.cache', 'smv-astro-geonames');
  await mkdir(cacheRoot, {recursive: true});

  const [archive, countryText, admin1Text] = await Promise.all([
    fetchCached(SOURCES.cities, path.join(cacheRoot, 'cities500.zip')),
    fetchCached(SOURCES.countries, path.join(cacheRoot, 'countryInfo.txt')).then(bytes => bytes.toString('utf8')),
    fetchCached(SOURCES.admin1, path.join(cacheRoot, 'admin1CodesASCII.txt')).then(bytes => bytes.toString('utf8'))
  ]);

  const citiesText = readZipEntry(archive, 'cities500.txt').toString('utf8');
  const records = buildWorldPlaceRecords(
    citiesText, parseCountryNames(countryText), parseAdmin1Names(admin1Text)
  );
  if (records.length < 100000) {
    throw new Error('GeoNames produced only ' + records.length + ' usable non-India records.');
  }

  // Sample once per primary-name shard. Each row retains its full Unicode name,
  // ASCII name and aliases, so all search terms for that place remain together.
  const groups = new Map();
  for (const place of records) {
    const key = chooseWorldShardKey(place.name);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(place);
  }

  await mkdir(outputRoot, {recursive: true});
  const shardManifest = {};
  let sampleCount = 0;
  for (const [key, group] of groups) {
    const selected = stratifiedSample(group, fraction);
    const rows = selected.map(place => [
      place.id, place.name, place.asciiName, place.aliases, place.country,
      place.admin1, place.latitude, place.longitude, place.timezone,
      place.population, place.countryCode
    ]);
    const file = key + '.json';
    await writeFile(path.join(outputRoot, file), JSON.stringify(rows), 'utf8');
    shardManifest[key] = {file, records: rows.length, sourceRecords: group.length};
    sampleCount += rows.length;
  }

  const manifest = {
    version: 1,
    source: 'GeoNames cities500 daily export',
    license: 'CC BY 4.0',
    excludedCountryCodes: ['IN'],
    records: records.length,
    sampledRecords: sampleCount,
    sampleFraction: fraction,
    sampledInput: true,
    shards: shardManifest
  };
  await writeFile(path.join(outputRoot, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(path.join(outputRoot, 'ATTRIBUTION.txt'),
    'Worldwide geographic data: GeoNames (https://www.geonames.org/), CC BY 4.0.\n'
    + 'This is a deterministic stratified benchmark sample, not a distributable full dataset.\n');
  console.log('Prepared stratified Worldwide benchmark sample: '
    + sampleCount + ' of ' + records.length + ' unique records across '
    + groups.size + ' primary-name shards (' + (fraction * 100).toFixed(1) + '% per shard).');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
