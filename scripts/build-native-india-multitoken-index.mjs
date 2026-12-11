import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_ROOT = path.join(REPO_ROOT, 'public/horoscope/offline/places/india');
const MANIFEST_PATH = path.join(REPO_ROOT, 'public/horoscope/offline/places/india-manifest.json');

const STOP_WORDS = new Set([
  'of', 'the', 'state', 'union', 'territory', 'district', 'india'
]);

export function normalizeIndiaSearchName(value) {
  return String(value ?? '').normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function chooseIndiaSearchShardKey(value) {
  const normalized = normalizeIndiaSearchName(value);
  const first = [...normalized][0] || '';
  if (/^[a-z]$/.test(first)) return first;
  const codePoint = first.codePointAt(0) || 0;
  return codePoint >= 0x0B80 && codePoint <= 0x0BFF ? 'ta' : 'other';
}

function searchableWords(value) {
  return normalizeIndiaSearchName(value).split(/\s+/u)
    .filter(word => word && !STOP_WORDS.has(word));
}

/**
 * Build a compact native-only token index. Original India source rows stay
 * in their existing shards; index entries reference those rows by shard and
 * row number so full coordinates/timezone records are not copied per token.
 */
export function buildIndiaSearchIndex(sourceShards) {
  const byId = new Map();
  let sourceRowAppearances = 0;
  const sourceShardCounts = {};

  for (const source of sourceShards) {
    const shardKey = String(source.shard ?? '');
    const rows = Array.isArray(source.rows) ? source.rows : [];
    sourceShardCounts[shardKey] = rows.length;
    sourceRowAppearances += rows.length;

    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
      const row = rows[rowIndex];
      if (!Array.isArray(row) || row.length < 8) {
        throw new Error('Invalid India source row in shard ' + shardKey + '.');
      }
      const id = String(row[0] ?? '').trim();
      const name = String(row[1] ?? '').trim();
      if (!id || !name) throw new Error('India row is missing its GeoNames ID or place name.');

      const serialized = JSON.stringify(row);
      const existing = byId.get(id);
      if (existing) {
        if (existing.serialized !== serialized) {
          throw new Error('Conflicting source rows for India GeoNames ID ' + id
            + '; refusing to silently merge different place records.');
        }
        existing.appearances++;
        if (shardKey === chooseIndiaSearchShardKey(name)) {
          existing.masterShard = shardKey;
          existing.masterRowIndex = rowIndex;
        }
      } else {
        byId.set(id, {
          row,
          serialized,
          appearances: 1,
          masterShard: shardKey,
          masterRowIndex: rowIndex
        });
      }
    }
  }

  const indexShards = new Map();
  for (const [id, entry] of byId) {
    const row = entry.row;
    const nameWords = searchableWords(row[1]);
    const stateWords = searchableWords(row[2]);
    const districtWords = searchableWords(row[3]);
    const aliases = Array.isArray(row[8]) ? row[8] : [];
    const aliasWords = [...new Set(aliases.flatMap(searchableWords))];

    // Store only the terms whose first character belongs to this shard.
    // The complete source record stays in its original India shard.
    const termsByInitial = new Map();
    const addTerms = (terms, field) => {
      for (const term of terms) {
        const key = chooseIndiaSearchShardKey(term);
        if (!termsByInitial.has(key)) {
          termsByInitial.set(key, {
            name: new Set(),
            aliases: new Set(),
            district: new Set(),
            state: new Set()
          });
        }
        termsByInitial.get(key)[field].add(term);
      }
    };
    addTerms(nameWords, 'name');
    addTerms(aliasWords, 'aliases');
    addTerms(districtWords, 'district');
    addTerms(stateWords, 'state');

    for (const [key, terms] of termsByInitial) {
      if (!indexShards.has(key)) indexShards.set(key, []);
      indexShards.get(key).push([
        entry.masterShard,
        entry.masterRowIndex,
        Math.max(0, Number(row[7]) || 0),
        [...terms.name],
        [...terms.aliases],
        [...terms.district],
        [...terms.state],
        id
      ]);
    }
  }

  let duplicateRecordAppearances = 0;
  for (const entry of byId.values()) duplicateRecordAppearances += entry.appearances - 1;

  return {
    records: byId.size,
    sourceRowAppearances,
    duplicateRecordAppearances,
    sourceShardCounts,
    indexShards
  };
}

async function main() {
  const outputRoot = path.resolve(process.argv[2]
    || 'smvhoroscopeproduction/build/generated/offlinePlaceAssets');
  const sourceManifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
  if (!sourceManifest.shards || !Number.isInteger(Number(sourceManifest.records))) {
    throw new Error('The India source manifest is incomplete.');
  }

  const inputs = [];
  const sourceFiles = new Map();
  for (const [key, metadata] of Object.entries(sourceManifest.shards)) {
    const filename = String(metadata.file || (key + '.json'));
    if (path.basename(filename) !== filename || !filename.endsWith('.json')) {
      throw new Error('Unexpected India source shard filename: ' + filename);
    }
    const raw = await readFile(path.join(SOURCE_ROOT, filename), 'utf8');
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows) || rows.length !== Number(metadata.records)) {
      throw new Error('India source shard does not match manifest: ' + filename);
    }
    inputs.push({shard: key, rows});
    sourceFiles.set(filename, raw);
  }

  const built = buildIndiaSearchIndex(inputs);
  if (built.records !== Number(sourceManifest.records)) {
    throw new Error('Unique India GeoNames IDs do not match source manifest: '
      + built.records + ' vs ' + sourceManifest.records + '.');
  }

  await rm(outputRoot, {recursive: true, force: true});
  const placesRoot = path.join(outputRoot, 'native', 'places');
  const originalRoot = path.join(placesRoot, 'india');
  const indexRoot = path.join(placesRoot, 'india-search');
  await mkdir(originalRoot, {recursive: true});
  await mkdir(indexRoot, {recursive: true});

  // Preserve the original source manifest and data files byte-for-byte in APK assets.
  await writeFile(path.join(placesRoot, 'india-manifest.json'),
    JSON.stringify(sourceManifest, null, 2) + '\n');
  for (const [filename, raw] of sourceFiles) {
    await writeFile(path.join(originalRoot, filename), raw);
  }

  const shardManifest = {};
  let indexRows = 0;
  let indexBytes = 0;
  for (const [key, rows] of [...built.indexShards.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const filename = key + '.json';
    // The final ID field is retained for unit tests, not packaged; the APK
    // audit resolves each source-shard/row reference to its GeoNames ID.
    const serialized = JSON.stringify(rows.map(row => row.slice(0, 7)));
    await writeFile(path.join(indexRoot, filename), serialized);
    shardManifest[key] = {
      file: filename,
      records: rows.length,
      bytes: Buffer.byteLength(serialized, 'utf8')
    };
    indexRows += rows.length;
    indexBytes += Buffer.byteLength(serialized, 'utf8');
  }

  const indexManifest = {
    version: 1,
    source: sourceManifest.source || 'GeoNames IN.txt',
    license: sourceManifest.license || 'CC BY 4.0',
    records: built.records,
    sourceRowAppearances: built.sourceRowAppearances,
    duplicateRecordAppearancesRemoved: built.duplicateRecordAppearances,
    indexRows,
    indexBytes,
    maxQueryWords: 4,
    stopWords: [...STOP_WORDS],
    shards: shardManifest
  };
  await writeFile(path.join(indexRoot, 'manifest.json'),
    JSON.stringify(indexManifest, null, 2) + '\n');

  console.log('Prepared India native four-word search index: '
    + built.records + ' unique places, ' + indexRows
    + ' token references, ' + built.indexShards.size + ' shards, '
    + indexBytes + ' index bytes. Original India source shards were preserved.');
}

const isMain = process.argv[1]
  && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
