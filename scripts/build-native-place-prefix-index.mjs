import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const MAX_QUICK_RESULTS = 35;
export const RETAINED_INDIA_PLACES = [
  [
    "9035086",
    "Adarsha No.1"
  ],
  [
    "11205650",
    "AB2 Pandara Road"
  ],
  [
    "6695237",
    "BIAL P3 GeneralParking"
  ],
  [
    "6695239",
    "BIAL P2 GeneralParking"
  ],
  [
    "6695240",
    "BIAL P1LongTermParking"
  ],
  [
    "6695241",
    "BIAL 2 Wheeler Parking"
  ],
  [
    "6695470",
    "BTM Layout 1st Stage"
  ],
  [
    "6695471",
    "BTM 16th Main"
  ],
  [
    "13156827",
    "Borgolai Grant No.11"
  ],
  [
    "9035039",
    "Chengelijan Habi No. 1"
  ],
  [
    "13286464",
    "Confeder8 International"
  ],
  [
    "9035133",
    "Duhalia Pt 1"
  ],
  [
    "6692790",
    "HBR Layout 5th Block"
  ],
  [
    "13546249",
    "Hill -2"
  ],
  [
    "6618685",
    "JP NAGAR 1ST PHASE"
  ],
  [
    "6619486",
    "J.P. Nagar, 3rd Phase"
  ],
  [
    "6620387",
    "JP NAGAR 2ND PHASE"
  ],
  [
    "6639646",
    "Jayanagar 3rd Block"
  ],
  [
    "6639651",
    "J P Nagar 6th Phase"
  ],
  [
    "6691812",
    "J.P.Nagar 15th cross Signal"
  ],
  [
    "6692902",
    "Jayanagar 7th Block"
  ],
  [
    "6695442",
    "Jayanagar 2nd Block"
  ],
  [
    "6695472",
    "Jayanagar 5th Block"
  ],
  [
    "8335332",
    "Jayanagar 9th Block"
  ],
  [
    "8335335",
    "Jayanagar 9th Block East"
  ],
  [
    "8335337",
    "Jayanagar 4th Block"
  ],
  [
    "8335338",
    "Jayanagar 8th Block"
  ],
  [
    "6690278",
    "Kormangla 4Th Block"
  ],
  [
    "6692809",
    "Kormangla 8th Block"
  ],
  [
    "12519656",
    "M.v. 79"
  ],
  [
    "8986756",
    "No.1.Larkuchi"
  ],
  [
    "9035253",
    "No.1.Doulasai"
  ],
  [
    "9035300",
    "No. 1 Disiri Pathar"
  ],
  [
    "9035303",
    "No. 2 Ulubari"
  ],
  [
    "9035305",
    "No 2 Surjyapur"
  ],
  [
    "13156837",
    "No.2 Goreswar"
  ],
  [
    "8990035",
    "Parapatti-2"
  ],
  [
    "9035677",
    "Palasbasti No.2"
  ],
  [
    "9035091",
    "Ukium no. 1"
  ],
  [
    "9035092",
    "Ukium No. 2"
  ],
  [
    "12503657",
    "7LC"
  ],
  [
    "13546269",
    "1A"
  ],
  [
    "13546270",
    "2A"
  ],
  [
    "13546271",
    "3A"
  ],
  [
    "13546272",
    "4A"
  ],
  [
    "13546273",
    "3 B"
  ],
  [
    "13546274",
    "3 b"
  ],
  [
    "13645543",
    "4 Arm (Kharwali)"
  ],
  [
    "13645544",
    "7 Arm"
  ],
  [
    "13645545",
    "11 Arm"
  ],
  [
    "13645546",
    "1 Arm (Surjanwali)"
  ]
];
const RETAINED_INDIA_PLACE_NAMES = new Map(RETAINED_INDIA_PLACES);

const LATIN_PREFIX = /^[a-z0-9]+$/u;

function normalizeName(value) {
  return String(value ?? '').normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function cleanAdmin(value) {
  return String(value ?? '')
    .replace(/^(?:State of|Union Territory of)\s+/i, '')
    .replace(/\s+district$/i, '')
    .trim();
}

function joinUnique(...parts) {
  const seen = new Set();
  return parts.map(value => String(value ?? '').trim())
    .filter(value => {
      const key = value.toLowerCase();
      if (!value || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).join(', ');
}

function compareQuick(a, b) {
  return a[1] - b[1] || b[7] - a[7]
    || a[3].localeCompare(b[3]) || a[0].localeCompare(b[0]);
}

function comparePrefix(a, b) {
  // Match Java String.compareTo exactly so the runtime lower-bound search
  // sees the same UTF-16 code-unit order used to write each bucket.
  const nameOrder = a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
  return nameOrder || a[1] - b[1]
    || b[7] - a[7] || (a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : 0);
}

function addQuick(map, prefix, id, entry) {
  let byId = map.get(prefix);
  if (!byId) {
    byId = new Map();
    map.set(prefix, byId);
  }
  const previous = byId.get(id);
  if (previous && compareQuick(previous, entry) <= 0) return;
  byId.set(id, entry);
  if (byId.size > MAX_QUICK_RESULTS) {
    let worstId = null;
    let worst = null;
    for (const [candidateId, candidate] of byId) {
      if (!worst || compareQuick(candidate, worst) > 0) {
        worst = candidate;
        worstId = candidateId;
      }
    }
    if (worstId !== null) byId.delete(worstId);
  }
}

function addShortEntry(map, prefix, id, entry) {
  let byId = map.get(prefix);
  if (!byId) {
    byId = new Map();
    map.set(prefix, byId);
  }
  const previous = byId.get(id);
  if (!previous || compareQuick(entry, previous) < 0) byId.set(id, entry);
}

function mergeQuickAndShort(quick, short) {
  const merged = new Map();
  for (const [prefix, rows] of quick) merged.set(prefix, new Map(rows));
  for (const [prefix, rows] of short) {
    if (!merged.has(prefix)) merged.set(prefix, new Map());
    const target = merged.get(prefix);
    for (const [id, entry] of rows) target.set(id, entry);
  }
  return merged;
}

function addPrefixEntry(map, prefix, id, entry) {
  let bySearchName = map.get(prefix);
  if (!bySearchName) {
    bySearchName = new Map();
    map.set(prefix, bySearchName);
  }
  // Retain distinct aliases for the same place in one three-letter bucket:
  // a later query may distinguish "peram..." from "perth...".
  const key = id + '\u0000' + entry[0];
  const previous = bySearchName.get(key);
  if (!previous || comparePrefix(entry, previous) < 0) {
    bySearchName.set(key, entry);
  }
}

function makeSearchNames(primary, asciiName, aliases, kind) {
  const names = new Map();
  const add = (raw, score) => {
    const value = normalizeName(raw);
    if (!value || !LATIN_PREFIX.test(value.replaceAll(' ', ''))) return;
    const previous = names.get(value);
    if (previous === undefined || score < previous) names.set(value, score);
  };
  add(primary, 0);
  if (kind === 'worldwide') add(asciiName, 1);
  for (const alias of aliases || []) add(alias, 2);
  return [...names].map(([value, score]) => ({value, score}));
}

function addRecord(index, record, kind) {
  const {id, name, asciiName = '', aliases = [], displayName,
    latitude, longitude, timezone, population = 0} = record;
  if (!id || !name || !displayName || !timezone
      || !Number.isFinite(latitude) || Math.abs(latitude) > 90
      || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return;

  const searchNames = makeSearchNames(name, asciiName, aliases, kind);
  for (const searchable of searchNames) {
    const normalized = searchable.value;
    if (!normalized || !/^[a-z]/.test(normalized)) continue;
    const entry = [normalized, searchable.score, String(id), displayName,
      latitude, longitude, timezone, Math.max(0, Number(population) || 0)];

    addQuick(index.one, normalized.slice(0, 1), String(id), entry);
    if (normalized.length >= 2) {
      addQuick(index.two, normalized.slice(0, 2), String(id), entry);
    }
    if (normalized.length < 3) {
      if (normalized.length === 1) {
        addShortEntry(index.shortOne, normalized.slice(0, 1), String(id), entry);
      } else {
        addShortEntry(index.shortTwo, normalized.slice(0, 2), String(id), entry);
      }
    } else {
      addPrefixEntry(index.three, normalized.slice(0, 3), String(id), entry);
    }
    index.indexedIds.add(String(id));
  }
  // Records without any Latin primary/ASCII/alias name are intentionally
  // handled by the script-specific offline fallback shards (Tamil/other).
  if (!index.indexedIds.has(String(id))) {
    index.fallbackOnlyIds.add(String(id));
  }
}

function newIndex() {
  return {
    one: new Map(),
    two: new Map(),
    three: new Map(),
    shortOne: new Map(),
    shortTwo: new Map(),
    indexedIds: new Set(),
    fallbackOnlyIds: new Set(),
    excludedIds: new Set(),
    uniqueRecords: 0
  };
}

export function createPlacePrefixIndex(records, kind) {
  if (!Array.isArray(records) || !['india', 'worldwide'].includes(kind)) {
    throw new TypeError('Expected a place-record array and kind "india" or "worldwide".');
  }
  const index = newIndex();
  const seen = new Set();
  for (const record of records) {
    const id = String(record?.id ?? '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    addRecord(index, {...record, id}, kind);
  }
  index.uniqueRecords = seen.size;
  return index;
}

async function loadIndia(indiaRoot) {
  const manifestPath = path.join(indiaRoot, '..', 'india-manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.records !== 557995 || Object.keys(manifest.shards || {}).length !== 28) {
    throw new Error('India source must retain 557,995 canonical records across 28 shards.');
  }

  const index = newIndex();
  const seen = new Set();
  for (const [shardKey, meta] of Object.entries(manifest.shards)) {
    const rows = JSON.parse(await readFile(path.join(indiaRoot, meta.file), 'utf8'));
    if (!Array.isArray(rows) || rows.length !== meta.records) {
      throw new Error('India source shard count mismatch: ' + shardKey);
    }
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 8 || !row[0]) {
        throw new Error('Invalid India GeoNames row in shard ' + shardKey);
      }
      const id = String(row[0]);
      if (seen.has(id)) continue;
      seen.add(id);
      const name = String(row[1] || '').trim();
      const retainedName = RETAINED_INDIA_PLACE_NAMES.get(id);
      if (retainedName && name !== retainedName) {
        throw new Error('Retained India place ID ' + id + ' changed name: ' + name);
      }
      const district = cleanAdmin(row[3]);
      const state = cleanAdmin(row[2]);
      const aliases = Array.isArray(row[8]) ? row[8] : [];
      addRecord(index, {
        id, name, aliases,
        displayName: joinUnique(name, district, state, 'India'),
        latitude: Number(row[4]),
        longitude: Number(row[5]),
        timezone: String(row[6] || '').trim(),
        population: Number(row[7]) || 0
      }, 'india');
    }
  }
  if (seen.size !== 557995) {
    throw new Error('India source unique ID count is ' + seen.size + ', expected 557,995.');
  }
  index.uniqueRecords = seen.size;
  if (index.excludedIds.size !== 0) {
    throw new Error('India place records must not be excluded from the Native HOROSCOPE search index.');
  }
  if (index.indexedIds.size + index.fallbackOnlyIds.size !== seen.size) {
    throw new Error('India source IDs are not fully covered by the A-Z and non-A-Z indexes.');
  }
  const missingRetained = RETAINED_INDIA_PLACES
    .map(([id]) => id)
    .filter(id => !index.indexedIds.has(id) && !index.fallbackOnlyIds.has(id));
  if (missingRetained.length) {
    throw new Error('Retained India place IDs are missing from all search indexes: ' + missingRetained.join(', '));
  }
  return index;
}

async function loadWorldwide(worldRoot) {
  const manifest = JSON.parse(await readFile(path.join(worldRoot, 'manifest.json'), 'utf8'));
  if (manifest.records < 100000 || manifest.license !== 'CC BY 4.0'
      || !(manifest.excludedCountryCodes || []).includes('IN')) {
    throw new Error('Worldwide GeoNames manifest is incomplete or has invalid licence/exclusions.');
  }

  const index = newIndex();
  const seen = new Set();
  for (const [shardKey, meta] of Object.entries(manifest.shards || {})) {
    const rows = JSON.parse(await readFile(path.join(worldRoot, meta.file), 'utf8'));
    if (!Array.isArray(rows) || rows.length !== meta.records) {
      throw new Error('Worldwide source shard count mismatch: ' + shardKey);
    }
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 11 || row[10] === 'IN' || !row[0]) {
        throw new Error('Invalid or India GeoNames row in worldwide shard ' + shardKey);
      }
      const id = String(row[0]);
      if (seen.has(id)) continue;
      seen.add(id);
      const name = String(row[1] || '').trim();
      const asciiName = String(row[2] || '').trim();
      const aliases = Array.isArray(row[3]) ? row[3] : [];
      addRecord(index, {
        id, name, asciiName, aliases,
        displayName: joinUnique(name, row[5], row[4]),
        latitude: Number(row[6]),
        longitude: Number(row[7]),
        timezone: String(row[8] || '').trim(),
        population: Number(row[9]) || 0
      }, 'worldwide');
    }
  }
  if (seen.size !== manifest.records) {
    throw new Error('Worldwide source unique ID count is ' + seen.size
      + ', expected ' + manifest.records + '.');
  }
  index.uniqueRecords = seen.size;
  if (index.indexedIds.size + index.fallbackOnlyIds.size !== seen.size) {
    throw new Error('Worldwide source IDs are not fully covered by the A-Z and non-A-Z indexes.');
  }
  return index;
}

async function writeEntries(directory, map, mode) {
  await mkdir(directory, {recursive: true});
  const counts = {};
  for (const [prefix, byKey] of map) {
    const entries = [...byKey.values()];
    entries.sort(mode === 'quick' ? compareQuick : comparePrefix);
    const filename = prefix + '.json';
    await writeFile(path.join(directory, filename), JSON.stringify(entries));
    counts[prefix] = {file: filename, entries: entries.length};
  }
  return counts;
}

async function writeDataset(root, name, index) {
  const datasetRoot = path.join(root, name);
  const oneMap = mergeQuickAndShort(index.one, index.shortOne);
  const twoMap = mergeQuickAndShort(index.two, index.shortTwo);
  const one = await writeEntries(path.join(datasetRoot, 'one'), oneMap, 'quick');
  const two = await writeEntries(path.join(datasetRoot, 'two'), twoMap, 'quick');
  const three = await writeEntries(path.join(datasetRoot, 'three'), index.three, 'prefix');
  const meta = {
    sourceUniqueRecords: index.uniqueRecords,
    indexedUniqueRecords: index.indexedIds.size,
    fallbackOnlyUniqueRecords: index.fallbackOnlyIds.size,
    fallbackOnlyIds: [...index.fallbackOnlyIds].sort(),
    excludedUniqueRecords: index.excludedIds.size,
    excludedIds: [...index.excludedIds].sort(),
    oneLetterPrefixes: Object.keys(one).length,
    twoLetterPrefixes: Object.keys(two).length,
    threeLetterPrefixes: Object.keys(three).length,
    shortOneEntries: [...index.shortOne.values()].reduce((sum, rows) => sum + rows.size, 0),
    shortTwoEntries: [...index.shortTwo.values()].reduce((sum, rows) => sum + rows.size, 0),
    one,
    two,
    three
  };
  await writeFile(path.join(datasetRoot, 'manifest.json'),
    JSON.stringify(meta, null, 2) + '\n');
  return meta;
}

export async function buildNativePlacePrefixIndexes(indiaRoot, worldRoot, outputRoot) {
  await rm(outputRoot, {recursive: true, force: true});
  const prefixRoot = path.join(outputRoot, 'native', 'places', 'prefix');
  await mkdir(prefixRoot, {recursive: true});

  // Build sequentially to keep peak memory predictable on CI runners.
  const india = await loadIndia(indiaRoot);
  const indiaMeta = await writeDataset(prefixRoot, 'india', india);
  const worldwide = await loadWorldwide(worldRoot);
  const worldwideMeta = await writeDataset(prefixRoot, 'worldwide', worldwide);
  const manifest = {
    version: 1,
    strategy: 'A-Z one-letter quick suggestions, two-letter quick suggestions, three-letter full prefix buckets',
    quickResultsPerDataset: MAX_QUICK_RESULTS,
    datasets: {india: indiaMeta, worldwide: worldwideMeta}
  };
  await writeFile(path.join(prefixRoot, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n');

  console.log('Built A-Z offline prefix indexes: India ' + indiaMeta.indexedUniqueRecords
    + ' Latin-indexed + ' + indiaMeta.fallbackOnlyUniqueRecords
    + ' script-fallback places (' + indiaMeta.threeLetterPrefixes
    + ' three-letter buckets), Worldwide ' + worldwideMeta.indexedUniqueRecords
    + ' Latin-indexed + ' + worldwideMeta.fallbackOnlyUniqueRecords
    + ' script-fallback places (' + worldwideMeta.threeLetterPrefixes + ' three-letter buckets).');
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length !== 3 || args.some(value => !value)) {
    throw new Error('Usage: node build-native-place-prefix-index.mjs <india-shard-dir> <worldwide-shard-dir> <output-dir>');
  }
  const [indiaRoot, worldRoot, outputRoot] = args.map(value => path.resolve(value));
  buildNativePlacePrefixIndexes(indiaRoot, worldRoot, outputRoot).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
