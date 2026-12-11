import {mkdir, readFile, rm, stat, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync, inflateRawSync} from 'node:zlib';

const SOURCES = {
  cities: 'https://download.geonames.org/export/dump/cities500.zip',
  countries: 'https://download.geonames.org/export/dump/countryInfo.txt',
  admin1: 'https://download.geonames.org/export/dump/admin1CodesASCII.txt'
};
const GEO_NAMES_LICENSE = 'CC BY 4.0';
const INDIA_COUNTRY_CODE = 'IN';
const MAX_ALIASES = 6;
const MINIMUM_WORLD_RECORDS = 100000;

function normalizeName(value) {
  const decomposed = String(value ?? '').normalize('NFKD').toLowerCase();
  // Latin accents are folded, while meaningful marks in Tamil and other
  // writing systems remain available for native offline place search.
  return decomposed
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim();
}

}

export function chooseWorldShardKey(value) {
  const normalized = normalizeName(value);
  const first = [...normalized][0] || '';
  return /^[a-z]$/.test(first) ? first : 'other';
}

function uniqueAliases(primary, ascii, alternateNames) {
  const seen = new Set([normalizeName(primary), normalizeName(ascii)]);
  const aliases = [];
  for (const raw of String(alternateNames ?? '').split(',')) {
    const value = raw.trim();
    const key = normalizeName(value);
    if (!value || !key || value.length > 80 || seen.has(key)) continue;
    seen.add(key);
    aliases.push(value);
    if (aliases.length >= MAX_ALIASES) break;
  }
  return aliases;
}

export function buildWorldPlaceRecords(citiesText, countryNames = new Map(), admin1Names = new Map()) {
  const records = [];
  const seenIds = new Set();
  for (const line of String(citiesText ?? '').split(/\r?\n/)) {
    if (!line) continue;
    const columns = line.split('\t');
    if (columns.length < 19) continue;
    const [id, name, asciiName, alternateNames, latitudeText, longitudeText,
      featureClass, featureCode, countryCode, , admin1Code, , , , populationText,
      , , timezone] = columns;
    if (!id || seenIds.has(id) || !name || featureClass !== 'P'
        || !countryCode || countryCode === INDIA_COUNTRY_CODE || !timezone) continue;
    const latitude = Number(latitudeText);
    const longitude = Number(longitudeText);
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90
        || !Number.isFinite(longitude) || Math.abs(longitude) > 180) continue;
    const primary = name.trim();
    const ascii = (asciiName || name).trim();
    if (!primary || !ascii) continue;

    const aliases = uniqueAliases(primary, ascii, alternateNames);
    const country = countryNames.get(countryCode) || countryCode;
    const admin1 = admin1Names.get(countryCode + '.' + admin1Code) || '';
    const population = Math.max(0, Number.parseInt(populationText || '0', 10) || 0);
    records.push({
      id,
      name: primary,
      asciiName: ascii,
      aliases,
      country,
      admin1,
      latitude,
      longitude,
      timezone,
      population,
      countryCode,
      featureCode: featureCode || ''
    });
    seenIds.add(id);
  }
  return records;
}

/**
 * Build a record-once master store plus compact per-initial search indexes.
 * A master record is stored only in the shard keyed by its canonical name.
 * Each search-index row stores a master-shard/row reference, sort metadata,
 * and normalized terms. Alternate names never copy full location records.
 */
const WORLD_SEARCH_KEYS = [...'abcdefghijklmnopqrstuvwxyz', 'other'];

export function buildWorldPlaceShards(records) {
  const masterShards = new Map();
  const indexShards = new Map(WORLD_SEARCH_KEYS.map(key => [key, []]));
  const adminShards = new Map(WORLD_SEARCH_KEYS.map(key => [key, new Map()]));

  for (const place of records) {
    const masterKey = chooseWorldShardKey(place.name);
    if (!masterShards.has(masterKey)) masterShards.set(masterKey, []);
    const masterRows = masterShards.get(masterKey);
    const masterRowIndex = masterRows.length;

    masterRows.push([
      place.id,
      place.name,
      place.asciiName,
      [],
      place.country,
      place.admin1,
      place.latitude,
      place.longitude,
      place.timezone,
      place.population,
      place.countryCode
    ]);

    const termsByInitial = new Map();
    const addTerm = raw => {
      const term = normalizeName(raw);
      if (!term) return;
      const initial = chooseWorldShardKey(term);
      if (!termsByInitial.has(initial)) termsByInitial.set(initial, new Set());
      termsByInitial.get(initial).add(term);
    };

    addTerm(place.name);
    addTerm(place.asciiName);
    for (const alias of place.aliases) addTerm(alias);

    const population = Math.max(0, Number(place.population) || 0);
    for (const [initial, terms] of termsByInitial) {
      if (!indexShards.has(initial)) indexShards.set(initial, []);
      const normalizedTerms = [...terms].sort((a, b) => a.localeCompare(b));
      indexShards.get(initial).push([
        masterKey,
        masterRowIndex,
        population,
        normalizedTerms
      ]);
    }

    // State and country matching used to be a lower-priority fallback in the
    // full-record shard scan. Store those labels once per grouped term and keep
    // only compact master-row references for the places in that area.
    const addAdminReference = (raw, weight) => {
      const term = normalizeName(raw);
      if (!term) return;
      const words = term.split(' ');
      for (let wordIndex = 0; wordIndex < words.length; wordIndex++) {
        const searchTerm = words.slice(wordIndex).join(' ');
        if (!searchTerm) continue;
        const wordStart = wordIndex > 0;
        const initial = chooseWorldShardKey(searchTerm);
        const groups = adminShards.get(initial);
        const groupKey = weight + "\u0000" + wordStart + "\u0000" + searchTerm;
        if (!groups.has(groupKey)) groups.set(groupKey, {
          term:searchTerm, weight, wordStart, references:[]
        });
        groups.get(groupKey).references.push([masterKey, masterRowIndex, population]);
      }
    };
    addAdminReference(place.admin1, 4);
    addAdminReference(place.country, 5);
  }

  const compactAdminShards = new Map(WORLD_SEARCH_KEYS.map(key => [key, []]));
  for (const [initial, groups] of adminShards) {
    compactAdminShards.set(initial, [...groups.values()]
      .sort((a, b) => a.term.localeCompare(b.term) || a.weight - b.weight)
      .map(group => [group.term, group.weight, group.wordStart, group.references.sort((a, b) =>
        (b[2] - a[2]) || a[0].localeCompare(b[0]) || (a[1] - b[1]))]));
  }

  return {masterShards, indexShards, adminShards: compactAdminShards};
}

export function parseCountryNames(text) {
  const names = new Map();
  for (const line of String(text ?? '').split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const columns = line.split('\t');
    if (columns[0]?.length === 2 && columns[4]) names.set(columns[0], columns[4]);
  }
  return names;
}

export function parseAdmin1Names(text) {
  const names = new Map();
  for (const line of String(text ?? '').split(/\r?\n/)) {
    if (!line) continue;
    const columns = line.split('\t');
    if (columns[0] && columns[1]) names.set(columns[0], columns[1]);
  }
  return names;
}

export function readZipEntry(zip, wantedName) {
  const endSignature = 0x06054b50;
  const centralSignature = 0x02014b50;
  const localSignature = 0x04034b50;
  const searchStart = Math.max(0, zip.length - 65557);
  let endOffset = -1;
  for (let offset = zip.length - 22; offset >= searchStart; offset--) {
    if (zip.readUInt32LE(offset) === endSignature) {
      endOffset = offset;
      break;
    }
  }
  if (endOffset < 0) throw new Error('GeoNames ZIP end directory was not found.');
  const entryCount = zip.readUInt16LE(endOffset + 10);
  const directoryOffset = zip.readUInt32LE(endOffset + 16);
  let cursor = directoryOffset;
  for (let index = 0; index < entryCount; index++) {
    if (zip.readUInt32LE(cursor) !== centralSignature) throw new Error('Invalid GeoNames ZIP directory entry.');
    const method = zip.readUInt16LE(cursor + 10);
    const compressedSize = zip.readUInt32LE(cursor + 20);
    const nameLength = zip.readUInt16LE(cursor + 28);
    const extraLength = zip.readUInt16LE(cursor + 30);
    const commentLength = zip.readUInt16LE(cursor + 32);
    const localOffset = zip.readUInt32LE(cursor + 42);
    const name = zip.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
    if (name === wantedName) {
      if (zip.readUInt32LE(localOffset) !== localSignature) throw new Error('Invalid GeoNames ZIP local header.');
      const localNameLength = zip.readUInt16LE(localOffset + 26);
      const localExtraLength = zip.readUInt16LE(localOffset + 28);
      const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = zip.subarray(dataOffset, dataOffset + compressedSize);
      if (method === 0) return Buffer.from(compressed);
      if (method === 8) return inflateRawSync(compressed);
      throw new Error('Unsupported GeoNames ZIP compression method: ' + method);
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error('GeoNames archive did not contain ' + wantedName + '.');
}

async function fetchCached(url, cachePath, maxAgeDays = 7) {
  await mkdir(path.dirname(cachePath), {recursive: true});
  try {
    const details = await stat(cachePath);
    const age = Date.now() - details.mtimeMs;
    if (details.size > 0 && age < maxAgeDays * 24 * 60 * 60 * 1000
        && process.env.SMV_GEONAMES_REFRESH !== '1') {
      return {bytes: await readFile(cachePath), lastModified: null};
    }
  } catch {
    // The cache has not been populated yet.
  }
  const response = await fetch(url, {signal: AbortSignal.timeout(180000)});
  if (!response.ok) throw new Error('GeoNames download failed (' + response.status + '): ' + url);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length) throw new Error('GeoNames download was empty: ' + url);
  await writeFile(cachePath, bytes);
  return {bytes, lastModified: response.headers.get('last-modified')};
}

async function fetchCachedText(url, cachePath) {
  const cached = await fetchCached(url, cachePath);
  return cached.bytes.toString('utf8');
}

async function writeCompressedShards(directory, shards) {
  await mkdir(directory, {recursive: true});
  const inventory = {};
  let compressedBytes = 0;
  let totalRows = 0;
  for (const [key, rows] of shards) {
    const file = key + '.json.gz';
    const compressed = gzipSync(Buffer.from(JSON.stringify(rows)), {level: 9});
    await writeFile(path.join(directory, file), compressed);
    compressedBytes += compressed.length;
    totalRows += rows.length;
    inventory[key] = {file, records: rows.length, bytes: compressed.length};
  }
  return {inventory, compressedBytes, totalRows};
}

async function main() {
  const outputRoot = path.resolve(process.argv[2] || 'smvhoroscopeproduction/build/generated/offlineWorldwidePlaceAssets');
  const cacheRoot = process.env.SMV_GEONAMES_CACHE_DIR
    ? path.resolve(process.env.SMV_GEONAMES_CACHE_DIR)
    : path.join(os.homedir(), '.cache', 'smv-astro-geonames');
  await mkdir(cacheRoot, {recursive: true});

  const [archive, countryText, admin1Text] = await Promise.all([
    fetchCached(SOURCES.cities, path.join(cacheRoot, 'cities500.zip')),
    fetchCachedText(SOURCES.countries, path.join(cacheRoot, 'countryInfo.txt')),
    fetchCachedText(SOURCES.admin1, path.join(cacheRoot, 'admin1CodesASCII.txt'))
  ]);
  const citiesText = readZipEntry(archive.bytes, 'cities500.txt').toString('utf8');
  const records = buildWorldPlaceRecords(
    citiesText, parseCountryNames(countryText), parseAdmin1Names(admin1Text)
  );
  if (records.length < MINIMUM_WORLD_RECORDS) {
    throw new Error('GeoNames cities500 export produced only ' + records.length
      + ' usable non-India places; expected at least ' + MINIMUM_WORLD_RECORDS + '.');
  }

  const {masterShards, indexShards, adminShards} = buildWorldPlaceShards(records);
  await rm(outputRoot, {recursive: true, force: true});
  const outputDir = path.join(outputRoot, 'native', 'places', 'worldwide');
  const master = await writeCompressedShards(path.join(outputDir, 'records'), masterShards);
  const index = await writeCompressedShards(path.join(outputDir, 'index'), indexShards);
  const admin = await writeCompressedShards(path.join(outputDir, 'admin'), adminShards);
  const adminReferenceCount = [...adminShards.values()].flat()
    .reduce((total, group) => total + group[2].length, 0);
  const compressedBytes = master.compressedBytes + index.compressedBytes + admin.compressedBytes;

  const manifest = {
    version: 2,
    source: 'GeoNames cities500 daily export',
    sourceUrl: SOURCES.cities,
    sourceLastModified: archive.lastModified,
    generatedAt: new Date().toISOString(),
    records: records.length,
    masterRecordCount: master.totalRows,
    indexEntryCount: index.totalRows,
    adminGroupCount: admin.totalRows,
    adminReferenceCount,
    masterCompressedBytes: master.compressedBytes,
    indexCompressedBytes: index.compressedBytes,
    adminCompressedBytes: admin.compressedBytes,
    compressedBytes,
    excludedCountryCodes: [INDIA_COUNTRY_CODE],
    timezoneField: 'GeoNames IANA timezone',
    license: GEO_NAMES_LICENSE,
    masterShards: master.inventory,
    indexShards: index.inventory,
    adminShards: admin.inventory
  };
  await writeFile(path.join(outputDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(path.join(outputDir, 'ATTRIBUTION.txt'),
    'Worldwide geographic data: GeoNames (https://www.geonames.org/), ' + GEO_NAMES_LICENSE + '.\n'
    + 'Source extract: ' + SOURCES.cities + '\n'
    + 'Includes populated-place records with population greater than 500 or supported administrative seats.\n'
    + 'Each complete location record is stored exactly once in a canonical-name master shard.\n'
    + 'A separate first-letter search index stores normalized names and references to master rows.\n'
    + 'India (IN) is excluded because the app separately bundles its existing India offline place database.\n'
    + 'GeoNames data is provided as-is; see https://creativecommons.org/licenses/by/4.0/.\n');

  console.log('Prepared GeoNames worldwide offline places: ' + records.length
    + ' records; ' + masterShards.size + ' master shards (' + master.compressedBytes
    + ' bytes) + ' + indexShards.size + ' name-index shards (' + index.compressedBytes
    + ' bytes) + ' + adminShards.size + ' grouped state/country shards (' + admin.compressedBytes
    + ' bytes) = ' + compressedBytes + ' compressed bytes.');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
