import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_ROOT = path.join(REPO_ROOT, 'public/horoscope/offline/places/india');
const MANIFEST_PATH = path.join(REPO_ROOT, 'public/horoscope/offline/places/india-manifest.json');
const OUTPUT_ROOT = path.resolve(process.argv[2]
  || 'smvhoroscopeproduction/build/generated/nativeIndiaPlaceAssets');

function normalizeIndiaPlaceName(value) {
  const decomposed = String(value ?? '').normalize('NFKD').toLowerCase();
  // Remove accent marks only from Latin letters. Indic vowel signs and
  // combining marks are meaningful spelling; keep them in the searchable term.
  return decomposed
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim();
}

}

export function chooseIndiaPlaceShardKey(value) {
  const normalized = normalizeIndiaPlaceName(value);
  if (!normalized) return 'other';
  const first = normalized.codePointAt(0);
  if (first >= 97 && first <= 122) return String.fromCodePoint(first);
  if (first >= 0x0B80 && first <= 0x0BFF) return 'ta';
  return 'other';
}

function adminLabel(value) {
  return String(value ?? '').trim();
}

const SEARCH_KEYS = [...'abcdefghijklmnopqrstuvwxyz', 'ta', 'other'];

export function buildIndiaPlaceShards(shardInputs) {
  const byId = new Map();
  let sourceRowAppearances = 0;
  const sourceShardCounts = {};

  for (const input of shardInputs) {
    const shardName = String(input.shard ?? '');
    const rows = Array.isArray(input.rows) ? input.rows : [];
    sourceShardCounts[shardName] = rows.length;
    sourceRowAppearances += rows.length;
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 8) {
        throw new Error('Invalid India place row in ' + shardName + ': expected at least 8 fields.');
      }
      const id = String(row[0] ?? '').trim();
      const name = String(row[1] ?? '').trim();
      if (!id || !name) {
        throw new Error('India place row has a missing GeoNames ID or name in ' + shardName + '.');
      }
      const serialized = JSON.stringify(row);
      const existing = byId.get(id);
      if (existing) {
        if (existing.serialized !== serialized) {
          throw new Error('Conflicting data for India GeoNames ID ' + id
            + ' appears in more than one shard. Refusing to discard a non-identical record.');
        }
        existing.appearances++;
      } else {
        byId.set(id, {row, serialized, appearances: 1});
      }
    }
  }

  const records = [...byId.values()].map(entry => entry.row);
  const masterShards = new Map();
  const indexShards = new Map(SEARCH_KEYS.map(key => [key, []]));
  const adminGroupsByInitial = new Map(SEARCH_KEYS.map(key => [key, new Map()]));

  for (const row of records) {
    const name = String(row[1]).trim();
    const masterKey = chooseIndiaPlaceShardKey(name);
    if (!masterShards.has(masterKey)) masterShards.set(masterKey, []);
    const masterRows = masterShards.get(masterKey);
    const masterRowIndex = masterRows.length;
    // Aliases live only in the name index; don't duplicate them in master data.
    masterRows.push(row.slice(0, 8));

    const aliases = Array.isArray(row[8]) ? row[8] : [];
    const termsByInitial = new Map();
    for (const raw of [name, ...aliases]) {
      const term = normalizeIndiaPlaceName(raw);
      if (!term) continue;
      const initial = chooseIndiaPlaceShardKey(term);
      if (!termsByInitial.has(initial)) termsByInitial.set(initial, new Set());
      termsByInitial.get(initial).add(term);
    }

    const population = Math.max(0, Number(row[7]) || 0);
    const sortName = normalizeIndiaPlaceName(name);
    for (const [initial, terms] of termsByInitial) {
      if (!indexShards.has(initial)) indexShards.set(initial, []);
      indexShards.get(initial).push([
        masterKey,
        masterRowIndex,
        population,
        sortName,
        [...terms].sort((a, b) => a.localeCompare(b))
      ]);
    }

    const addAdminReference = (raw, weight) => {
      const term = normalizeIndiaPlaceName(raw);
      if (!term) return;
      const words = term.split(' ');
      for (let wordIndex = 0; wordIndex < words.length; wordIndex++) {
        const searchTerm = words.slice(wordIndex).join(' ');
        if (!searchTerm) continue;
        const wordStart = wordIndex > 0;
        const initial = chooseIndiaPlaceShardKey(searchTerm);
        const groups = adminGroupsByInitial.get(initial);
        const groupKey = weight + '\u0000' + wordStart + '\u0000' + searchTerm;
        if (!groups.has(groupKey)) groups.set(groupKey, {
          term:searchTerm, weight, wordStart, references:[]
        });
        groups.get(groupKey).references.push([masterKey, masterRowIndex, population, sortName]);
      }
    };

    // Preserve the original native ranking: district gets +3; state gets +4.
    addAdminReference(row[3], 3);
    addAdminReference(row[2], 4);
  }

  const adminShards = new Map(SEARCH_KEYS.map(key => [key, []]));
  for (const [initial, groups] of adminGroupsByInitial) {
    adminShards.set(initial, [...groups.values()]
      .sort((a, b) => a.term.localeCompare(b.term) || a.weight - b.weight)
      .map(group => [
        group.term,
        group.weight,
        group.wordStart,
        group.references.sort((a, b) =>
          (b[2] - a[2]) || a[3].localeCompare(b[3]) || a[0].localeCompare(b[0]) || (a[1] - b[1]))
      ]));
  }

  let duplicateRecordAppearances = 0;
  for (const entry of byId.values()) duplicateRecordAppearances += entry.appearances - 1;

  return {
    records,
    sourceRowAppearances,
    duplicateRecordAppearances,
    sourceShardCounts,
    masterShards,
    indexShards,
    adminShards
  };
}

async function writeCompressedShards(directory, shards) {
  await mkdir(directory, {recursive: true});
  const inventory = {};
  let compressedBytes = 0;
  let totalRows = 0;
  for (const [key, rows] of shards) {
    const file = key + '.json.gz';
    const data = gzipSync(Buffer.from(JSON.stringify(rows), 'utf8'), {level: 9});
    await writeFile(path.join(directory, file), data);
    inventory[key] = {file, records: rows.length, bytes: data.length};
    compressedBytes += data.length;
    totalRows += rows.length;
  }
  return {inventory, compressedBytes, totalRows};
}

async function main() {
  const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
  if (!manifest.shards || !Number.isInteger(Number(manifest.records))) {
    throw new Error('The source India manifest is incomplete.');
  }

  const inputs = [];
  for (const [key, entry] of Object.entries(manifest.shards)) {
    const filename = String(entry.file || (key + '.json'));
    if (path.basename(filename) !== filename || !filename.endsWith('.json')) {
      throw new Error('Unexpected source India shard filename: ' + filename);
    }
    const file = path.join(SOURCE_ROOT, filename);
    const rows = JSON.parse(await readFile(file, 'utf8'));
    if (!Array.isArray(rows)) throw new Error('India place shard is not a JSON array: ' + file);
    if (rows.length !== Number(entry.records)) {
      throw new Error('India shard record count differs from manifest for ' + filename
        + ': ' + rows.length + ' vs ' + entry.records);
    }
    inputs.push({shard: key, rows});
  }

  const built = buildIndiaPlaceShards(inputs);
  if (built.records.length !== Number(manifest.records)) {
    throw new Error('Unique India GeoNames IDs do not match the source manifest: '
      + built.records.length + ' vs ' + manifest.records + '.');
  }

  await rm(OUTPUT_ROOT, {recursive: true, force: true});
  const root = path.join(OUTPUT_ROOT, 'native', 'places', 'india');
  const master = await writeCompressedShards(path.join(root, 'records'), built.masterShards);
  const index = await writeCompressedShards(path.join(root, 'index'), built.indexShards);
  const admin = await writeCompressedShards(path.join(root, 'admin'), built.adminShards);
  const adminReferenceCount = [...built.adminShards.values()].flat()
    .reduce((total, group) => total + group[2].length, 0);
  const compressedBytes = master.compressedBytes + index.compressedBytes + admin.compressedBytes;

  const outputManifest = {
    version: 1,
    source: manifest.source || 'GeoNames IN.txt',
    license: manifest.license || 'CC BY 4.0',
    records: built.records.length,
    sourceRowAppearances: built.sourceRowAppearances,
    duplicateRecordAppearancesRemoved: built.duplicateRecordAppearances,
    masterRecordCount: master.totalRows,
    nameIndexEntryCount: index.totalRows,
    adminGroupCount: admin.totalRows,
    adminReferenceCount,
    masterCompressedBytes: master.compressedBytes,
    indexCompressedBytes: index.compressedBytes,
    adminCompressedBytes: admin.compressedBytes,
    compressedBytes,
    sourceShards: built.sourceShardCounts,
    masterShards: master.inventory,
    indexShards: index.inventory,
    adminShards: admin.inventory
  };

  await writeFile(path.join(root, 'manifest.json'),
    JSON.stringify(outputManifest, null, 2) + '\n');
  await writeFile(path.join(root, 'ATTRIBUTION.txt'),
    'India place data: GeoNames (https://www.geonames.org/), ' + outputManifest.license + '.\n'
    + 'Source extract: GeoNames IN.txt.\n'
    + 'Each GeoNames ID is stored once in a canonical-name master shard.\n'
    + 'Name/alias indexes and grouped state/district indexes contain references, not duplicate full location records.\n'
    + 'Source shard data is retained unchanged in the public website for browser offline compatibility.\n'
    + 'Licence: https://creativecommons.org/licenses/by/4.0/.\n');

  console.log('Prepared native India place data: ' + built.records.length + ' unique records from '
    + built.sourceRowAppearances + ' source shard rows; removed ' + built.duplicateRecordAppearances
    + ' repeated record appearances; ' + master.totalRows + ' master rows; '
    + index.totalRows + ' name-index entries; ' + adminReferenceCount
    + ' state/district references; ' + compressedBytes + ' compressed bytes '
    + '(master ' + master.compressedBytes + ', names ' + index.compressedBytes
    + ', admin ' + admin.compressedBytes + ').');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
