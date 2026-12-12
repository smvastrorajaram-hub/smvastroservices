// SMV HOROSCOPE native offline place database builder.
//
// Builds ONE compact, indexed, chunk-compressed binary file that contains the
// complete bundled India place list (557,995 GeoNames IN records from
// public/horoscope/offline/places/india) plus the worldwide GeoNames cities500
// export (India excluded). The Android app memory-maps this single asset and
// answers every keystroke with a binary search instead of parsing multi-MB JSON.
//
// Output: <outputRoot>/native/places/smv-places.smvdb (+ manifest.json, ATTRIBUTION.txt)
//
// IMPORTANT: strictPlaceKey() and loosePlaceKey() must stay behaviourally
// identical to NativePlaceDatabase.strictKey()/looseKey() in
// smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativePlaceDatabase.java
// because the index is sorted by the loose key computed here.
import {mkdir, readFile, readdir, rm, stat, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateRawSync, inflateRawSync} from 'node:zlib';

const SOURCES = {
  cities: 'https://download.geonames.org/export/dump/cities500.zip',
  countries: 'https://download.geonames.org/export/dump/countryInfo.txt',
  admin1: 'https://download.geonames.org/export/dump/admin1CodesASCII.txt'
};
const GEO_NAMES_LICENSE = 'CC BY 4.0';
const INDIA_COUNTRY_CODE = 'IN';
const MAX_ALIASES = 4;
// Alternate spellings are only indexed for cities this large (Bombay, Peking ...);
// tiny places are found by their main name.
const WORLD_ALIAS_MIN_POPULATION = 15000;
const MINIMUM_WORLD_RECORDS = 100000;
const MINIMUM_INDIA_RECORDS = 550000;
export const DATABASE_FILE = 'smv-places.smvdb';
export const DATABASE_MAGIC = 'SMVPLDB1';
export const DATABASE_FORMAT_VERSION = 2;
const HEADER_BYTES = 64;
const PLACES_PER_CHUNK = 8192;
const ALIASES_PER_CHUNK = 8192;
const REGION_TOP_PLACES = 12;
const MAX_KEY_BYTES = 120;
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------- keys

const SPECIAL_LATIN = new Map([
  ['ß', 'ss'], ['æ', 'ae'], ['œ', 'oe'], ['ø', 'o'], ['ł', 'l'], ['đ', 'd'], ['ð', 'd'],
  ['þ', 'th'], ['ı', 'i'], ['ŀ', 'l'], ['ħ', 'h'], ['ŧ', 't'], ['ŋ', 'ng'], ['ĸ', 'k']
]);

function isRemovedMark(cp) {
  return (cp >= 0x0300 && cp <= 0x036F) || (cp >= 0x1AB0 && cp <= 0x1AFF)
    || (cp >= 0x1DC0 && cp <= 0x1DFF) || (cp >= 0x20D0 && cp <= 0x20FF)
    || (cp >= 0xFE20 && cp <= 0xFE2F) || (cp >= 0x02B0 && cp <= 0x02FF);
}

const WORD_CHAR = /^[\p{L}\p{M}\p{N}]$/u;

/**
 * Strict search key: NFKD, lower-case, Latin accents removed, Indic vowel
 * signs kept, every run of punctuation/space collapsed to one space.
 */
export function strictPlaceKey(value) {
  const text = String(value ?? '').normalize('NFKD').toLowerCase();
  let out = '';
  let pendingSpace = false;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (isRemovedMark(cp)) continue;
    const mapped = SPECIAL_LATIN.get(ch);
    const piece = mapped ?? ch;
    if (mapped || WORD_CHAR.test(ch)) {
      if (pendingSpace && out.length) out += ' ';
      pendingSpace = false;
      out += piece;
    } else {
      pendingSpace = true;
    }
  }
  return out;
}

const TAMIL_INDEPENDENT = new Map([
  [0x0B85, 'a'], [0x0B86, 'aa'], [0x0B87, 'i'], [0x0B88, 'ii'], [0x0B89, 'u'], [0x0B8A, 'uu'],
  [0x0B8E, 'e'], [0x0B8F, 'ee'], [0x0B90, 'ai'], [0x0B92, 'o'], [0x0B93, 'oo'], [0x0B94, 'au']
]);
const TAMIL_CONSONANT = new Map([
  [0x0B95, 'k'], [0x0B99, 'n'], [0x0B9A, 's'], [0x0B9C, 'j'], [0x0B9E, 'n'], [0x0B9F, 't'],
  [0x0BA3, 'n'], [0x0BA4, 't'], [0x0BA8, 'n'], [0x0BA9, 'n'], [0x0BAA, 'p'], [0x0BAE, 'm'],
  [0x0BAF, 'y'], [0x0BB0, 'r'], [0x0BB1, 'r'], [0x0BB2, 'l'], [0x0BB3, 'l'], [0x0BB4, 'z'],
  [0x0BB5, 'v'], [0x0BB6, 's'], [0x0BB7, 's'], [0x0BB8, 's'], [0x0BB9, 'h']
]);
const TAMIL_SIGN = new Map([
  [0x0BBE, 'aa'], [0x0BBF, 'i'], [0x0BC0, 'ii'], [0x0BC1, 'u'], [0x0BC2, 'uu'],
  [0x0BC6, 'e'], [0x0BC7, 'ee'], [0x0BC8, 'ai'], [0x0BCA, 'o'], [0x0BCB, 'oo'], [0x0BCC, 'au']
]);
const TAMIL_VIRAMA = 0x0BCD;

/** Tamil script -> plain Latin letters (other characters pass through). */
export function tamilToSearchLatin(value, partialQuery = false) {
  const cps = Array.from(String(value ?? ''), ch => ch.codePointAt(0));
  let out = '';
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    if (cp < 0x0B80 || cp > 0x0BFF) { out += String.fromCodePoint(cp); continue; }
    const independent = TAMIL_INDEPENDENT.get(cp);
    if (independent) {
      if (cp === 0x0B92 && cps[i + 1] === 0x0BD7) { out += 'au'; i++; continue; }
      out += independent;
      continue;
    }
    const consonant = TAMIL_CONSONANT.get(cp);
    if (consonant) {
      out += consonant;
      const next = cps[i + 1];
      if (next === TAMIL_VIRAMA) { i++; continue; }
      if (next === 0x0BC6 || next === 0x0BC7) {
        const after = cps[i + 2];
        if (after === 0x0BBE) { out += 'o'; i += 2; continue; }
        if (after === 0x0BD7) { out += 'au'; i += 2; continue; }
      }
      const sign = next === undefined ? undefined : TAMIL_SIGN.get(next);
      if (sign) { out += sign; i++; continue; }
      if (next === undefined && partialQuery) continue;
      out += 'a';
      continue;
    }
    const sign = TAMIL_SIGN.get(cp);
    if (sign) { out += sign; continue; }
    // Virama, length mark, aytham, Tamil digits/symbols: no Latin sound.
  }
  return out;
}

function isLooseVowel(ch) {
  return ch === 'a' || ch === 'e' || ch === 'i' || ch === 'o' || ch === 'u';
}

function isAsciiLetter(ch) {
  return ch >= 'a' && ch <= 'z';
}

const LOOSE_MAP = new Map([
  ['b', 'p'], ['c', 'k'], ['d', 't'], ['e', 'i'], ['f', 'p'], ['g', 'k'], ['j', 's'],
  ['o', 'u'], ['q', 'k'], ['w', 'v'], ['x', 'ks']
]);

/**
 * Loose (spelling-variant tolerant) key built from a strict key. It is a
 * left-to-right streaming transform, so loose(prefix) is always a prefix of
 * loose(full name). Folds Indian English spelling variants together:
 * th/t, dh/d, sh/s, double letters, aa/a, oo/u/o, ee/e/i, w/v, c/k/q, b/p, d/t, g/k, j/s.
 */
export function loosePlaceKey(strictKey, partialQuery = false) {
  const latin = tamilToSearchLatin(strictKey, partialQuery);
  let out = '';
  let previousInput = '';
  for (const ch of latin) {
    if (ch === 'h' && isAsciiLetter(previousInput) && !isLooseVowel(previousInput)) {
      previousInput = ch;
      continue;
    }
    const mapped = LOOSE_MAP.get(ch) ?? ch;
    for (const piece of mapped) {
      const last = out.length ? out[out.length - 1] : '';
      if (piece === last && (piece === ' ' || /^[\p{L}]$/u.test(piece))) continue;
      out += piece;
    }
    previousInput = ch;
  }
  return out;
}

export function isSearchableKey(key) {
  return /^[a-z0-9 ]+$/.test(key) || /^[\u0B80-\u0BFF0-9 ]+$/u.test(key);
}

export function populationBucket(population) {
  const value = Math.max(0, Number(population) || 0);
  return Math.min(127, Math.round(Math.log10(value + 1) * 14));
}

export function cleanAdmin(value) {
  return String(value ?? '').trim()
    .replace(/^(?:State of|Union Territory of)\s+/i, '')
    .replace(/^District\s+(?:of\s+)?/i, '')
    .replace(/\s+district$/i, '')
    .trim();
}

/** Removes Latin diacritics (Tamil Nādu -> Tamil Nadu) but keeps case and punctuation. */
export function asciiFold(value) {
  let out = '';
  for (const ch of String(value ?? '').normalize('NFKD')) {
    if (!isRemovedMark(ch.codePointAt(0))) out += ch;
  }
  return out.trim();
}

function truncateKey(key) {
  if (Buffer.byteLength(key, 'utf8') <= MAX_KEY_BYTES) return key;
  let cut = key;
  while (Buffer.byteLength(cut, 'utf8') > MAX_KEY_BYTES) cut = cut.slice(0, -1);
  return cut.trim();
}

// ---------------------------------------------------------------- GeoNames world

function uniqueAliases(seen, alternateNames) {
  const latin = [];
  const tamil = [];
  for (const raw of String(alternateNames ?? '').split(',')) {
    const value = raw.trim();
    if (!value || value.length > 80) continue;
    const key = strictPlaceKey(value);
    if (!key || seen.has(key) || !isSearchableKey(key)) continue;
    if (/[\u0B80-\u0BFF]/u.test(key)) {
      seen.add(key);
      tamil.push(value);
    } else if (latin.length < MAX_ALIASES && !/^[0-9 ]+$/.test(key)) {
      seen.add(key);
      latin.push(value);
    }
  }
  return [...latin, ...tamil];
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

    const seen = new Set([strictPlaceKey(primary), strictPlaceKey(ascii)]);
    const population = Math.max(0, Number.parseInt(populationText || '0', 10) || 0);
    const aliases = population >= WORLD_ALIAS_MIN_POPULATION ? uniqueAliases(seen, alternateNames) : [];
    const country = countryNames.get(countryCode) || countryCode;
    const admin1 = admin1Names.get(countryCode + '.' + admin1Code) || '';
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

// ---------------------------------------------------------------- India

/** Reads the existing (web) India first-letter shards and de-duplicates by GeoNames id. */
export async function readIndiaPlaceRows(indiaDirectory) {
  const files = (await readdir(indiaDirectory)).filter(file => file.endsWith('.json')).sort();
  const rows = new Map();
  for (const file of files) {
    const shard = JSON.parse(await readFile(path.join(indiaDirectory, file), 'utf8'));
    for (const row of shard) {
      if (Array.isArray(row) && row[0] != null && !rows.has(String(row[0]))) rows.set(String(row[0]), row);
    }
  }
  return [...rows.values()];
}

export function buildIndiaPlaceRecords(rows) {
  const records = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 8) continue;
    const name = String(row[1] ?? '').trim();
    const latitude = Number(row[4]);
    const longitude = Number(row[5]);
    const timezone = String(row[6] ?? '').trim();
    if (!name || !timezone || !Number.isFinite(latitude) || !Number.isFinite(longitude)
        || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue;
    const seen = new Set([strictPlaceKey(name)]);
    const aliases = [];
    for (const alias of Array.isArray(row[8]) ? row[8] : []) {
      const key = strictPlaceKey(alias);
      if (!key || seen.has(key) || !isSearchableKey(key) || /^[0-9 ]+$/.test(key)) continue;
      seen.add(key);
      aliases.push(String(alias));
    }
    records.push({
      id: String(row[0]),
      name,
      asciiName: name,
      aliases,
      country: 'India',
      countryCode: INDIA_COUNTRY_CODE,
      admin1: asciiFold(cleanAdmin(row[2])),
      admin2: asciiFold(cleanAdmin(row[3])),
      latitude,
      longitude,
      timezone,
      population: Math.max(0, Number(row[7]) || 0)
    });
  }
  return records;
}

// ---------------------------------------------------------------- binary writer

class ByteWriter {
  constructor(initial = 1 << 16) {
    this.buffer = Buffer.alloc(initial);
    this.length = 0;
  }
  ensure(extra) {
    if (this.length + extra <= this.buffer.length) return;
    let size = this.buffer.length * 2;
    while (size < this.length + extra) size *= 2;
    const next = Buffer.alloc(size);
    this.buffer.copy(next, 0, 0, this.length);
    this.buffer = next;
  }
  u8(value) { this.ensure(1); this.buffer[this.length++] = value & 0xFF; }
  u16(value) { this.ensure(2); this.buffer.writeUInt16LE(value, this.length); this.length += 2; }
  u32(value) { this.ensure(4); this.buffer.writeUInt32LE(value >>> 0, this.length); this.length += 4; }
  i32(value) { this.ensure(4); this.buffer.writeInt32LE(value | 0, this.length); this.length += 4; }
  bytes(data) { this.ensure(data.length); data.copy(this.buffer, this.length); this.length += data.length; }
  toBuffer() { return this.buffer.subarray(0, this.length); }
}

/** Upper-case the first letter of every space separated word (same rule as Java). */
export function titleCaseKey(key) {
  return key.split(' ').map(word => {
    const first = word.codePointAt(0);
    if (first === undefined) return word;
    const head = String.fromCodePoint(first);
    return head.toUpperCase() + word.slice(head.length);
  }).join(' ');
}

function displayFor(record, primary) {
  // India: GeoNames uses IAST macrons (Pūnch, Sultānpur); the app shows the plain form.
  if (record.countryCode === INDIA_COUNTRY_CODE) return {text: titleCaseKey(primary), explicit: false};
  const name = isSearchableKey(strictPlaceKey(record.name)) ? record.name : (record.asciiName || record.name);
  const derived = titleCaseKey(primary);
  return name === derived ? {text: derived, explicit: false} : {text: name, explicit: true};
}

const MICRO = 1000000;
const MIN_COORDINATE_STEP_MICRO = 1000; // 0.001 degree (about 110 m)

function chunkDirectory(chunks, compressed, startOffset) {
  const directory = new ByteWriter();
  let offset = startOffset;
  chunks.forEach((chunk, index) => {
    directory.u32(offset);
    directory.u32(compressed[index].length);
    directory.u32(chunk.raw.length);
    directory.u32(chunk.firstEntry);
    directory.u16(chunk.fence.length);
    directory.bytes(chunk.fence);
    offset += compressed[index].length;
  });
  return {bytes: directory.toBuffer(), end: offset};
}

function frontCodedColumns(chunkEntries) {
  // shared[n] = bytes shared with the previous key; suffixes are NUL-terminated.
  const shared = new ByteWriter();
  const suffixes = new ByteWriter();
  let previous = null;
  for (const entry of chunkEntries) {
    let common = 0;
    if (previous) {
      const max = Math.min(255, previous.length, entry.strict.length);
      while (common < max && previous[common] === entry.strict[common]) common++;
    }
    shared.u8(common);
    suffixes.bytes(entry.strict.subarray(common));
    suffixes.u8(0);
    previous = entry.strict;
  }
  return {shared: shared.toBuffer(), suffixes: suffixes.toBuffer()};
}

function splitU16(values) {
  const high = Buffer.alloc(values.length);
  const low = Buffer.alloc(values.length);
  values.forEach((value, index) => { high[index] = (value >> 8) & 0xFF; low[index] = value & 0xFF; });
  return [high, low];
}

/**
 * Builds the binary database (format v2, little-endian):
 *   header(64) | meta(deflate) | place directory | alias directory
 *   | place chunks (deflate, columnar) | alias chunks (deflate, columnar)
 * Place table = one entry per place, sorted by loose name key; the entry index is the place id.
 * Alias table = alternate names (Bombay, Trichy ...) pointing at place ids.
 */
export function buildPlaceDatabase(indiaRecords, worldRecords) {
  const strings = [];
  const stringIndex = new Map();
  const internString = value => {
    const text = String(value ?? '');
    if (!text) return -1;
    let index = stringIndex.get(text);
    if (index === undefined) {
      index = strings.length;
      strings.push(text);
      stringIndex.set(text, index);
    }
    return index;
  };

  const tuples = [];
  const tupleIndex = new Map();
  const internTuple = (admin2, admin1, country, countryCode, zone) => {
    const key = [admin2, admin1, country, countryCode, zone].join('\u0001');
    let index = tupleIndex.get(key);
    if (index === undefined) {
      index = tuples.length;
      tuples.push({
        admin2, admin1, country, countryCode, zone,
        minLat: Infinity, maxLat: -Infinity, minLon: Infinity, maxLon: -Infinity
      });
      tupleIndex.set(key, index);
    }
    return index;
  };

  const all = [];
  for (const record of [...indiaRecords, ...worldRecords]) {
    const india = record.countryCode === INDIA_COUNTRY_CODE;
    let primary = truncateKey(strictPlaceKey(record.name));
    if (!isSearchableKey(primary)) primary = truncateKey(strictPlaceKey(record.asciiName));
    if (!primary || !isSearchableKey(primary)) continue;
    const primaryLoose = loosePlaceKey(primary);
    const seen = new Set([primary]);
    const aliasKeys = [];
    for (const raw of [record.asciiName, ...(record.aliases || [])]) {
      const key = truncateKey(strictPlaceKey(raw));
      if (!key || seen.has(key) || !isSearchableKey(key)) continue;
      seen.add(key);
      // Latin spelling variants that fold to the same loose key are already found
      // through the place name itself. Tamil-script names are always kept so that a
      // Tamil query is an exact (top-ranked) match.
      if (loosePlaceKey(key) === primaryLoose && !/[\u0B80-\u0BFF]/u.test(key)) continue;
      aliasKeys.push(key);
    }
    const tuple = internTuple(india ? (record.admin2 || '') : '', record.admin1 || '',
      record.country, record.countryCode, record.timezone);
    const details = tuples[tuple];
    const lat = Math.round(record.latitude * MICRO);
    const lon = Math.round(record.longitude * MICRO);
    details.minLat = Math.min(details.minLat, lat);
    details.maxLat = Math.max(details.maxLat, lat);
    details.minLon = Math.min(details.minLon, lon);
    details.maxLon = Math.max(details.maxLon, lon);
    all.push({
      record,
      india,
      primary,
      primaryStrict: Buffer.from(primary, 'utf8'),
      primaryLoose: Buffer.from(primaryLoose, 'utf8'),
      display: displayFor(record, primary),
      aliasKeys,
      bucket: populationBucket(record.population),
      tuple,
      lat,
      lon
    });
  }
  for (const details of tuples) {
    const latExtent = details.maxLat - details.minLat;
    const lonExtent = details.maxLon - details.minLon;
    details.latStep = Math.max(MIN_COORDINATE_STEP_MICRO, Math.ceil(latExtent / 65535));
    details.lonStep = Math.max(MIN_COORDINATE_STEP_MICRO, Math.ceil(lonExtent / 65535));
  }

  // Place ids follow loose-name order, so prefix hits are clustered in a few chunks.
  all.sort((a, b) => Buffer.compare(a.primaryLoose, b.primaryLoose)
    || Buffer.compare(a.primaryStrict, b.primaryStrict)
    || b.bucket - a.bucket || (a.record.id < b.record.id ? -1 : a.record.id > b.record.id ? 1 : 0));
  all.forEach((item, index) => { item.placeId = index; });

  // ---- place chunks (columnar inside each chunk)
  const placeChunks = [];
  for (let start = 0; start < all.length; start += PLACES_PER_CHUNK) {
    const slice = all.slice(start, start + PLACES_PER_CHUNK).map(item => ({strict: item.primaryStrict, item}));
    const columns = frontCodedColumns(slice);
    const flags = Buffer.alloc(slice.length);
    const displays = new ByteWriter();
    const tupleValues = [];
    const latValues = [];
    const lonValues = [];
    slice.forEach(({item}, index) => {
      flags[index] = (item.bucket & 0x7F) | (item.display.explicit ? 0x80 : 0);
      if (item.display.explicit) {
        let bytes = Buffer.from(item.display.text, 'utf8');
        if (bytes.length > 255) bytes = Buffer.from(item.display.text.slice(0, 80), 'utf8');
        displays.u8(bytes.length);
        displays.bytes(bytes);
      }
      const details = tuples[item.tuple];
      tupleValues.push(item.tuple);
      latValues.push(Math.min(65535, Math.round((item.lat - details.minLat) / details.latStep)));
      lonValues.push(Math.min(65535, Math.round((item.lon - details.minLon) / details.lonStep)));
    });
    const header = Buffer.alloc(6);
    header.writeUInt16LE(slice.length, 0);
    header.writeUInt32LE(columns.suffixes.length, 2);
    const [tupleHigh, tupleLow] = splitU16(tupleValues);
    const [latHigh, latLow] = splitU16(latValues);
    const [lonHigh, lonLow] = splitU16(lonValues);
    placeChunks.push({
      raw: Buffer.concat([header, columns.shared, columns.suffixes, flags,
        tupleHigh, tupleLow, latHigh, latLow, lonHigh, lonLow, displays.toBuffer()]),
      fence: slice[0].item.primaryLoose,
      firstEntry: start
    });
  }

  // ---- alias chunks
  const aliasEntries = [];
  for (const item of all) {
    for (const key of item.aliasKeys) {
      aliasEntries.push({strict: Buffer.from(key, 'utf8'), loose: Buffer.from(loosePlaceKey(key), 'utf8'), item});
    }
  }
  aliasEntries.sort((a, b) => Buffer.compare(a.loose, b.loose) || Buffer.compare(a.strict, b.strict)
    || a.item.placeId - b.item.placeId);
  const aliasChunks = [];
  for (let start = 0; start < aliasEntries.length; start += ALIASES_PER_CHUNK) {
    const slice = aliasEntries.slice(start, start + ALIASES_PER_CHUNK);
    const columns = frontCodedColumns(slice);
    const bucket = Buffer.alloc(slice.length);
    const id0 = Buffer.alloc(slice.length);
    const id1 = Buffer.alloc(slice.length);
    const id2 = Buffer.alloc(slice.length);
    slice.forEach(({item}, index) => {
      bucket[index] = (item.bucket & 0x7F) | (item.india ? 0x80 : 0);
      id0[index] = item.placeId & 0xFF;
      id1[index] = (item.placeId >> 8) & 0xFF;
      id2[index] = (item.placeId >> 16) & 0xFF;
    });
    const header = Buffer.alloc(6);
    header.writeUInt16LE(slice.length, 0);
    header.writeUInt32LE(columns.suffixes.length, 2);
    aliasChunks.push({
      raw: Buffer.concat([header, columns.shared, columns.suffixes, bucket, id2, id1, id0]),
      fence: slice[0].loose,
      firstEntry: start
    });
  }

  // ---- regions: country, state/admin1, district (India)
  const regions = new Map();
  const addRegion = (level, name, parent, item) => {
    const clean = String(name ?? '').trim();
    if (!clean || !strictPlaceKey(clean)) return;
    const key = level + '\u0001' + clean + '\u0001' + parent;
    let region = regions.get(key);
    if (!region) {
      region = {level, name: clean, parent, items: []};
      regions.set(key, region);
    }
    region.items.push(item);
  };
  for (const item of all) {
    const {record} = item;
    addRegion(0, record.country, '', item);
    addRegion(1, record.admin1, record.country, item);
    if (item.india) addRegion(2, record.admin2, record.admin1, item);
  }
  const rankItems = (a, b) => b.bucket - a.bucket || a.placeId - b.placeId;
  const regionList = [...regions.values()];
  const tupleStrings = tuples.map(t => [t.admin2, t.admin1, t.country, t.countryCode, t.zone].map(internString));
  for (const region of regionList) {
    region.nameIndex = internString(region.name);
    region.parentIndex = region.parent ? internString(region.parent) : -1;
  }

  // ---- meta block
  const meta = new ByteWriter();
  meta.u32(strings.length);
  for (const value of strings) {
    const bytes = Buffer.from(value, 'utf8');
    meta.u16(bytes.length);
    meta.bytes(bytes);
  }
  meta.u32(tuples.length);
  tuples.forEach((details, index) => {
    for (const value of tupleStrings[index]) meta.i32(value);
    meta.i32(details.minLat);
    meta.i32(details.minLon);
    meta.u32(details.latStep);
    meta.u32(details.lonStep);
  });
  meta.u32(regionList.length);
  for (const region of regionList) {
    const top = region.items.slice().sort(rankItems).slice(0, REGION_TOP_PLACES);
    meta.u32(region.nameIndex);
    meta.u8(region.level);
    meta.i32(region.parentIndex);
    meta.u8(top.length);
    for (const item of top) meta.u32(item.placeId);
  }

  // ---- assemble
  const metaCompressed = deflateRawSync(meta.toBuffer(), {level: 9});
  const placeCompressed = placeChunks.map(chunk => deflateRawSync(chunk.raw, {level: 9}));
  const aliasCompressed = aliasChunks.map(chunk => deflateRawSync(chunk.raw, {level: 9}));
  const directorySize = chunks => chunks.reduce((total, chunk) => total + 18 + chunk.fence.length, 0);
  const placeDirectoryOffset = HEADER_BYTES + metaCompressed.length;
  const aliasDirectoryOffset = placeDirectoryOffset + directorySize(placeChunks);
  const dataStart = aliasDirectoryOffset + directorySize(aliasChunks);
  const placeDirectory = chunkDirectory(placeChunks, placeCompressed, dataStart);
  const aliasDirectory = chunkDirectory(aliasChunks, aliasCompressed, placeDirectory.end);

  const indiaCount = all.filter(item => item.india).length;
  const header = Buffer.alloc(HEADER_BYTES);
  header.write(DATABASE_MAGIC, 0, 'latin1');
  header.writeUInt32LE(DATABASE_FORMAT_VERSION, 8);
  header.writeUInt32LE(all.length, 12);
  header.writeUInt32LE(aliasEntries.length, 16);
  header.writeUInt32LE(placeChunks.length, 20);
  header.writeUInt32LE(aliasChunks.length, 24);
  header.writeUInt32LE(HEADER_BYTES, 28);
  header.writeUInt32LE(metaCompressed.length, 32);
  header.writeUInt32LE(meta.length, 36);
  header.writeUInt32LE(placeDirectoryOffset, 40);
  header.writeUInt32LE(placeDirectory.bytes.length, 44);
  header.writeUInt32LE(aliasDirectoryOffset, 48);
  header.writeUInt32LE(aliasDirectory.bytes.length, 52);
  header.writeUInt32LE(indiaCount, 56);
  header.writeUInt32LE(all.length - indiaCount, 60);

  const database = Buffer.concat([
    header, metaCompressed, placeDirectory.bytes, aliasDirectory.bytes,
    ...placeCompressed, ...aliasCompressed
  ]);
  if (database.length !== aliasDirectory.end) throw new Error('Place database layout size mismatch.');
  const sum = list => list.reduce((total, item) => total + item.length, 0);
  return {
    database,
    stats: {
      records: all.length,
      indiaRecords: indiaCount,
      worldRecords: all.length - indiaCount,
      aliasEntries: aliasEntries.length,
      placeChunks: placeChunks.length,
      aliasChunks: aliasChunks.length,
      regions: regionList.length,
      tuples: tuples.length,
      bytes: database.length,
      placeBytes: sum(placeCompressed),
      aliasBytes: sum(aliasCompressed),
      metaBytes: metaCompressed.length
    }
  };
}

// ---------------------------------------------------------------- download cache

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
  try {
    const response = await fetch(url, {signal: AbortSignal.timeout(180000)});
    if (!response.ok) throw new Error('GeoNames download failed (' + response.status + '): ' + url);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length) throw new Error('GeoNames download was empty: ' + url);
    await writeFile(cachePath, bytes);
    return {bytes, lastModified: response.headers.get('last-modified')};
  } catch (error) {
    // Offline rebuild: an older cached copy is better than failing the APK build.
    try {
      const bytes = await readFile(cachePath);
      if (bytes.length) {
        console.warn('Using older cached GeoNames file (download failed): ' + cachePath);
        return {bytes, lastModified: null};
      }
    } catch {
      // No cached copy either.
    }
    throw error;
  }
}

async function fetchCachedText(url, cachePath) {
  const cached = await fetchCached(url, cachePath);
  return cached.bytes.toString('utf8');
}

async function main() {
  const outputRoot = path.resolve(process.argv[2] || 'smvhoroscopeproduction/build/generated/offlinePlaceDatabase');
  const indiaDirectory = path.resolve(process.argv[3]
    || path.join(repoRoot, 'public/horoscope/offline/places/india'));
  const cacheRoot = process.env.SMV_GEONAMES_CACHE_DIR
    ? path.resolve(process.env.SMV_GEONAMES_CACHE_DIR)
    : path.join(os.homedir(), '.cache', 'smv-astro-geonames');
  await mkdir(cacheRoot, {recursive: true});

  const [archive, countryText, admin1Text, indiaRows] = await Promise.all([
    fetchCached(SOURCES.cities, path.join(cacheRoot, 'cities500.zip')),
    fetchCachedText(SOURCES.countries, path.join(cacheRoot, 'countryInfo.txt')),
    fetchCachedText(SOURCES.admin1, path.join(cacheRoot, 'admin1CodesASCII.txt')),
    readIndiaPlaceRows(indiaDirectory)
  ]);
  const citiesText = readZipEntry(archive.bytes, 'cities500.txt').toString('utf8');
  const worldRecords = buildWorldPlaceRecords(
    citiesText, parseCountryNames(countryText), parseAdmin1Names(admin1Text)
  );
  if (worldRecords.length < MINIMUM_WORLD_RECORDS) {
    throw new Error('GeoNames cities500 export produced only ' + worldRecords.length
      + ' usable non-India places; expected at least ' + MINIMUM_WORLD_RECORDS + '.');
  }
  const indiaRecords = buildIndiaPlaceRecords(indiaRows);
  if (indiaRecords.length < MINIMUM_INDIA_RECORDS) {
    throw new Error('Bundled India place data produced only ' + indiaRecords.length
      + ' records; expected at least ' + MINIMUM_INDIA_RECORDS + '.');
  }

  const {database, stats} = buildPlaceDatabase(indiaRecords, worldRecords);
  await rm(outputRoot, {recursive: true, force: true});
  const outputDir = path.join(outputRoot, 'native', 'places');
  await mkdir(outputDir, {recursive: true});
  await writeFile(path.join(outputDir, DATABASE_FILE), database);

  const manifest = {
    version: DATABASE_FORMAT_VERSION,
    file: DATABASE_FILE,
    format: 'SMV indexed place database (deflate chunks, loose+strict prefix index)',
    sources: ['GeoNames IN.txt (bundled India shards)', 'GeoNames cities500 daily export'],
    sourceUrl: SOURCES.cities,
    sourceLastModified: archive.lastModified,
    generatedAt: new Date().toISOString(),
    records: stats.records,
    indiaRecords: stats.indiaRecords,
    worldRecords: stats.worldRecords,
    aliasEntries: stats.aliasEntries,
    regions: stats.regions,
    bytes: stats.bytes,
    timezoneField: 'GeoNames IANA timezone',
    license: GEO_NAMES_LICENSE
  };
  await writeFile(path.join(outputDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(path.join(outputDir, 'ATTRIBUTION.txt'),
    'Geographic data: GeoNames (https://www.geonames.org/), ' + GEO_NAMES_LICENSE + '.\n'
    + 'India: GeoNames IN.txt export bundled in public/horoscope/offline/places/india.\n'
    + 'Worldwide: ' + SOURCES.cities + ' (populated places with population > 500), India excluded.\n'
    + 'Converted to one compact, indexed SMV HOROSCOPE place database.\n'
    + 'GeoNames data is provided as-is; see https://creativecommons.org/licenses/by/4.0/.\n');

  console.log('Prepared SMV offline place database: ' + stats.indiaRecords + ' India + '
    + stats.worldRecords + ' worldwide records, ' + stats.aliasEntries + ' aliases, '
    + stats.regions + ' regions, ' + stats.bytes + ' bytes (places ' + stats.placeBytes
    + ', aliases ' + stats.aliasBytes + ', meta ' + stats.metaBytes + ').');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
