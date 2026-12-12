import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync, inflateRawSync} from 'node:zlib';
import {
  asciiFold,
  buildIndiaPlaceRecords,
  buildPlaceDatabase,
  buildWorldPlaceRecords,
  cleanAdmin,
  loosePlaceKey,
  populationBucket,
  readZipEntry,
  strictPlaceKey,
  titleCaseKey
} from '../scripts/build-native-worldwide-places.mjs';

function geonameRow({
  id, name, asciiName = name, aliases = '', latitude = '0', longitude = '0',
  countryCode, admin1 = '', population = '1000', timezone, featureCode = 'PPL'
}) {
  const columns = [
    id, name, asciiName, aliases, latitude, longitude, 'P', featureCode,
    countryCode, '', admin1, '', '', '', population, '', '', timezone, '2026-12-11'
  ];
  return columns.join('\t');
}

test('worldwide GeoNames pack excludes India and preserves coordinates, IANA zones and country labels', () => {
  const source = [
    geonameRow({id:'1',name:'London',countryCode:'GB',admin1:'ENG',latitude:'51.5072',longitude:'-0.1276',timezone:'Europe/London'}),
    geonameRow({id:'2',name:'München',asciiName:'Munchen',aliases:'Munich,Muenchen',countryCode:'DE',admin1:'02',latitude:'48.1372',longitude:'11.5756',timezone:'Europe/Berlin',population:'1500000'}),
    geonameRow({id:'3',name:'東京',asciiName:'Tokyo',countryCode:'JP',latitude:'35.6762',longitude:'139.6503',timezone:'Asia/Tokyo'}),
    geonameRow({id:'4',name:'Chennai',countryCode:'IN',latitude:'13.0827',longitude:'80.2707',timezone:'Asia/Kolkata'})
  ].join('\n');
  const countries = new Map([['GB','United Kingdom'],['DE','Germany'],['JP','Japan'],['IN','India']]);
  const admin1 = new Map([['GB.ENG','England'],['DE.02','Bavaria']]);
  const records = buildWorldPlaceRecords(source, countries, admin1);
  assert.equal(records.length, 3);
  const london = records.find(row => row.name === 'London');
  assert.equal(london.country, 'United Kingdom');
  assert.equal(london.admin1, 'England');
  assert.equal(london.timezone, 'Europe/London');
  const munich = records.find(row => row.name === 'München');
  assert.deepEqual(munich.aliases, ['Munich', 'Muenchen']);
  assert.equal(munich.country, 'Germany');
  const tokyo = records.find(row => row.name === '東京');
  assert.equal(tokyo.asciiName, 'Tokyo');
  assert.equal(tokyo.timezone, 'Asia/Tokyo');
});

test('small worldwide places are found by their main name only (alternate spellings need 15,000+ people)', () => {
  const source = geonameRow({id:'9',name:'Smallville',aliases:'Smalltown',countryCode:'GB',admin1:'ENG',timezone:'Europe/London',population:'900'});
  const [record] = buildWorldPlaceRecords(source, new Map([['GB','United Kingdom']]), new Map());
  assert.deepEqual(record.aliases, []);
});

test('strict keys drop Latin accents but keep Tamil vowel signs', () => {
  assert.equal(strictPlaceKey('Sultānpur'), 'sultanpur');
  assert.equal(strictPlaceKey('Łódź'), 'lodz');
  assert.equal(strictPlaceKey("St. John's  (Newfoundland)"), 'st john s newfoundland');
  assert.equal(strictPlaceKey('Straße'), 'strasse');
  assert.equal(strictPlaceKey('பெரம்பலூர்'), 'பெரம்பலூர்'.normalize('NFKD'));
  assert.equal(titleCaseKey('uppal kalan'), 'Uppal Kalan');
  assert.equal(asciiFold('Tamil Nādu'), 'Tamil Nadu');
  assert.equal(cleanAdmin('State of Tamil Nādu'), 'Tamil Nādu');
  assert.equal(cleanAdmin('District Saharanpur'), 'Saharanpur');
});

test('loose keys fold Indian-English spelling variants and transliterate Tamil', () => {
  const same = (a, b) => assert.equal(loosePlaceKey(strictPlaceKey(a)), loosePlaceKey(strictPlaceKey(b)), a + ' ~ ' + b);
  same('Thiruchirappalli', 'Tiruchirapalli');
  same('Perambalur', 'Perambaloor');
  same('Dhanbad', 'Danbad');
  same('Shivakasi', 'Sivakasi');
  assert.ok(loosePlaceKey('cochin').startsWith(loosePlaceKey('kochi')), 'Kochi is found while typing Cochin');
  same('Madurai', 'மதுரை');
  same('Perambalur', 'பெரம்பலூர்');
  assert.notEqual(loosePlaceKey('salem'), loosePlaceKey('madurai'));
});

test('a typed prefix always yields a prefix of the loose key of the full name', () => {
  const names = ['Thiruvananthapuram', 'Tiruchirappalli', 'Ghaziabad', 'Bhubaneswar', 'Kozhikode', 'Xochimilco',
    'New Delhi', 'Rio de Janeiro', 'பெரம்பலூர்', 'திருச்சிராப்பள்ளி', 'கோயம்புத்தூர்', 'ஸ்ரீரங்கம்', 'Cañon City'];
  for (const name of names) {
    const full = loosePlaceKey(strictPlaceKey(name), false);
    // People type one character at a time, so prefixes are taken on the typed (composed) text.
    const chars = [...name];
    for (let length = 1; length <= chars.length; length++) {
      const partial = loosePlaceKey(strictPlaceKey(chars.slice(0, length).join('')), true);
      assert.ok(full.startsWith(partial), name + ' prefix ' + length + ': "' + partial + '" vs "' + full + '"');
    }
  }
});

test('population buckets are logarithmic and fit in 7 bits', () => {
  assert.equal(populationBucket(0), 0);
  assert.ok(populationBucket(1000) < populationBucket(1000000));
  assert.ok(populationBucket(2000000000) <= 127);
});

// --- minimal reader for database format v2 (mirrors NativePlaceDatabase.java)

function readDatabase(database) {
  assert.equal(database.subarray(0, 8).toString('latin1'), 'SMVPLDB1');
  const header = {
    version: database.readUInt32LE(8), places: database.readUInt32LE(12), aliases: database.readUInt32LE(16),
    placeChunks: database.readUInt32LE(20), aliasChunks: database.readUInt32LE(24),
    metaOffset: database.readUInt32LE(28), metaCompressed: database.readUInt32LE(32), metaRaw: database.readUInt32LE(36),
    placeDirectory: database.readUInt32LE(40), aliasDirectory: database.readUInt32LE(48),
    india: database.readUInt32LE(56), world: database.readUInt32LE(60)
  };
  const directory = (offset, count) => {
    const chunks = [];
    let cursor = offset;
    for (let i = 0; i < count; i++) {
      const fenceLength = database.readUInt16LE(cursor + 16);
      chunks.push({
        offset: database.readUInt32LE(cursor), length: database.readUInt32LE(cursor + 4),
        rawLength: database.readUInt32LE(cursor + 8), first: database.readUInt32LE(cursor + 12),
        fence: database.subarray(cursor + 18, cursor + 18 + fenceLength).toString('latin1')
      });
      cursor += 18 + fenceLength;
    }
    return chunks;
  };
  const meta = inflateRawSync(database.subarray(header.metaOffset, header.metaOffset + header.metaCompressed));
  assert.equal(meta.length, header.metaRaw);
  let cursor = 0;
  const strings = [];
  const stringCount = meta.readUInt32LE(cursor); cursor += 4;
  for (let i = 0; i < stringCount; i++) {
    const length = meta.readUInt16LE(cursor); cursor += 2;
    strings.push(meta.subarray(cursor, cursor + length).toString('utf8')); cursor += length;
  }
  const tupleCount = meta.readUInt32LE(cursor); cursor += 4;
  const tuples = [];
  for (let i = 0; i < tupleCount; i++) {
    const values = [];
    for (let j = 0; j < 9; j++) { values.push(j < 7 ? meta.readInt32LE(cursor) : meta.readUInt32LE(cursor)); cursor += 4; }
    tuples.push({
      admin2: strings[values[0]] ?? '', admin1: strings[values[1]] ?? '', country: strings[values[2]] ?? '',
      code: strings[values[3]] ?? '', zone: strings[values[4]] ?? '',
      minLat: values[5], minLon: values[6], latStep: values[7], lonStep: values[8]
    });
  }
  const readChunk = chunk => inflateRawSync(database.subarray(chunk.offset, chunk.offset + chunk.length));
  const places = [];
  for (const chunk of directory(header.placeDirectory, header.placeChunks)) {
    const raw = readChunk(chunk);
    const n = raw.readUInt16LE(0);
    const suffixBytes = raw.readUInt32LE(2);
    const shared = raw.subarray(6, 6 + n);
    const suffixStart = 6 + n;
    let columns = suffixStart + suffixBytes;
    const flags = raw.subarray(columns, columns += n);
    const tupleHigh = raw.subarray(columns, columns += n); const tupleLow = raw.subarray(columns, columns += n);
    const latHigh = raw.subarray(columns, columns += n); const latLow = raw.subarray(columns, columns += n);
    const lonHigh = raw.subarray(columns, columns += n); const lonLow = raw.subarray(columns, columns += n);
    let displayCursor = columns;
    let key = Buffer.alloc(0);
    let suffixCursor = suffixStart;
    for (let i = 0; i < n; i++) {
      const end = raw.indexOf(0, suffixCursor);
      key = Buffer.concat([key.subarray(0, shared[i]), raw.subarray(suffixCursor, end)]);
      suffixCursor = end + 1;
      let display = null;
      if (flags[i] & 0x80) {
        const length = raw[displayCursor];
        display = raw.subarray(displayCursor + 1, displayCursor + 1 + length).toString('utf8');
        displayCursor += 1 + length;
      }
      const tuple = tuples[(tupleHigh[i] << 8) | tupleLow[i]];
      places.push({
        key: key.toString('utf8'),
        display: display ?? titleCaseKey(key.toString('utf8')),
        lat: (tuple.minLat + ((latHigh[i] << 8) | latLow[i]) * tuple.latStep) / 1e6,
        lon: (tuple.minLon + ((lonHigh[i] << 8) | lonLow[i]) * tuple.lonStep) / 1e6,
        zone: tuple.zone, country: tuple.country, admin1: tuple.admin1, admin2: tuple.admin2,
        bucket: flags[i] & 0x7F
      });
    }
  }
  const aliases = [];
  for (const chunk of directory(header.aliasDirectory, header.aliasChunks)) {
    const raw = readChunk(chunk);
    const n = raw.readUInt16LE(0);
    const suffixBytes = raw.readUInt32LE(2);
    const shared = raw.subarray(6, 6 + n);
    let cursor = 6 + n;
    const suffixStart = cursor;
    cursor += suffixBytes;
    const bucket = raw.subarray(cursor, cursor += n);
    const id2 = raw.subarray(cursor, cursor += n); const id1 = raw.subarray(cursor, cursor += n); const id0 = raw.subarray(cursor, cursor += n);
    let key = Buffer.alloc(0);
    let suffixCursor = suffixStart;
    for (let i = 0; i < n; i++) {
      const end = raw.indexOf(0, suffixCursor);
      key = Buffer.concat([key.subarray(0, shared[i]), raw.subarray(suffixCursor, end)]);
      suffixCursor = end + 1;
      aliases.push({key: key.toString('utf8'), placeId: (id2[i] << 16) | (id1[i] << 8) | id0[i], india: Boolean(bucket[i] & 0x80)});
    }
  }
  return {header, places, aliases};
}

test('place database round-trips India and worldwide places, aliases, coordinates and zones', () => {
  const india = buildIndiaPlaceRecords([
    [1, 'Perambalur', 'State of Tamil Nādu', 'Perambalur', 11.2333, 78.8833, 'Asia/Kolkata', 50000, ['பெரம்பலூர்']],
    [2, 'Mumbai', 'Mahārāshtra', 'Mumbai', 19.0728, 72.8826, 'Asia/Kolkata', 12000000, ['Bombay', 'Bambai']],
    [3, 'Sultānpur', 'Uttar Pradesh', 'District Sultanpur', 26.2648, 82.0727, 'Asia/Kolkata', 0, []]
  ]);
  const world = buildWorldPlaceRecords([
    geonameRow({id:'10',name:'London',countryCode:'GB',admin1:'ENG',latitude:'51.50853',longitude:'-0.12574',timezone:'Europe/London',population:'8900000',aliases:'Londres,Londra'}),
    geonameRow({id:'11',name:'Zürich',asciiName:'Zurich',countryCode:'CH',admin1:'ZH',latitude:'47.36667',longitude:'8.55',timezone:'Europe/Zurich',population:'341000'}),
    geonameRow({id:'12',name:'東京',asciiName:'Tokyo',countryCode:'JP',latitude:'35.6895',longitude:'139.69171',timezone:'Asia/Tokyo',population:'8336599'})
  ].join('\n'), new Map([['GB','United Kingdom'],['CH','Switzerland'],['JP','Japan']]), new Map([['GB.ENG','England'],['CH.ZH','Zurich']]));
  const {database, stats} = buildPlaceDatabase(india, world);
  const parsed = readDatabase(database);
  assert.equal(parsed.header.version, 2);
  assert.equal(parsed.header.places, 6);
  assert.equal(parsed.header.india, 3);
  assert.equal(parsed.header.world, 3);
  assert.equal(stats.indiaRecords, 3);

  // Places are sorted by loose key; every one of them must survive with 0.001 degree accuracy.
  const byKey = new Map(parsed.places.map(place => [place.key, place]));
  const close = (a, b) => Math.abs(a - b) < 0.0011;
  const perambalur = byKey.get('perambalur');
  assert.ok(close(perambalur.lat, 11.2333) && close(perambalur.lon, 78.8833));
  assert.equal(perambalur.zone, 'Asia/Kolkata');
  assert.equal(perambalur.display, 'Perambalur');
  assert.equal(perambalur.admin1, 'Tamil Nadu');
  assert.equal(byKey.get('sultanpur').display, 'Sultanpur'); // IAST macron removed for India
  assert.equal(byKey.get('sultanpur').admin2, 'Sultanpur');
  const london = byKey.get('london');
  assert.ok(close(london.lat, 51.50853) && close(london.lon, -0.12574));
  assert.equal(london.zone, 'Europe/London');
  assert.equal(london.country, 'United Kingdom');
  assert.equal(byKey.get('zurich').display, 'Zürich'); // non-derivable world names keep their spelling
  assert.equal(byKey.get('tokyo').display, 'Tokyo');
  assert.ok(byKey.get('tokyo').lat > 35 && byKey.get('tokyo').lon > 139);

  // Aliases point at the right place ids.
  const placeKeyById = id => parsed.places[id].key;
  const aliasTargets = key => parsed.aliases.filter(alias => alias.key === key).map(alias => placeKeyById(alias.placeId));
  assert.deepEqual(aliasTargets('bombay'), ['mumbai']);
  assert.deepEqual(aliasTargets('londres'), ['london']);
  assert.deepEqual(aliasTargets('பெரம்பலூர்'.normalize('NFKD')), ['perambalur']);
  assert.ok(parsed.aliases.find(alias => alias.key === 'bombay').india);
});

test('GeoNames ZIP reader extracts the compressed cities500 text entry', () => {
  const expected = 'sample cities500 payload';
  const name = Buffer.from('cities500.txt', 'utf8');
  const uncompressed = Buffer.from(expected, 'utf8');
  const compressed = deflateRawSync(uncompressed);
  const local = Buffer.alloc(30 + name.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(uncompressed.length, 22);
  local.writeUInt16LE(name.length, 26);
  name.copy(local, 30);
  const central = Buffer.alloc(46 + name.length);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(compressed.length, 20);
  central.writeUInt32LE(uncompressed.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(0, 42);
  name.copy(central, 46);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(local.length + compressed.length, 16);
  const archive = Buffer.concat([local, compressed, central, end]);
  assert.equal(readZipEntry(archive, 'cities500.txt').toString('utf8'), expected);
});
