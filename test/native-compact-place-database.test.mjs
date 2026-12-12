import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const builder = new URL('../scripts/build-native-compact-place-database.py', import.meta.url);
const javaReader = readFileSync(new URL('../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativePlaceDatabase.java', import.meta.url), 'utf8');

test('compact SQLite database preserves India, Worldwide, Unicode, aliases and numeric prefixes', () => {
  const result = spawnSync('python3', [builder.pathname, '--self-test'], {
    encoding: 'utf8',
    timeout: 120000
  });
  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, (result.stdout || '') + '\n' + (result.stderr || ''));
  assert.match(result.stdout, /PASS: compact place database v2 self-test/);
});


test('legacy, hybrid, indexed-only, delta-varint and zlib-delta-varint variants preserve exact ordered search behavior', () => {
  const benchmark = new URL('../scripts/benchmark-native-compact-place-database.py', import.meta.url);
  const result = spawnSync('python3', [benchmark.pathname, '--self-test'], {
    encoding: 'utf8',
    timeout: 120000
  });
  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, (result.stdout || '') + '\\n' + (result.stderr || ''));
  assert.match(result.stdout, /PASS: legacy, hybrid, indexed-only, delta-varint and zlib-delta-varint variants/);
});

test('native SQLite reader uses cached read-only database and indexed prefix queries', () => {
  assert.ok(javaReader.includes('SCHEMA_VERSION = 2'));
  assert.ok(javaReader.includes('smv-place-search-v2-'));
  assert.ok(javaReader.includes('display_suffix'));
  assert.ok(javaReader.includes('timezone_dictionary'));
  assert.ok(javaReader.includes('country_dictionary'));
  assert.ok(javaReader.includes('SQLiteDatabase.OPEN_READONLY'));
  assert.ok(javaReader.includes('GZIPInputStream'));
  assert.ok(javaReader.includes('getNoBackupFilesDir()'));
  assert.ok(javaReader.includes('quick_suggestions'));
  assert.ok(javaReader.includes('search_terms'));
  assert.ok(javaReader.includes('term GLOB ?'));
  assert.ok(javaReader.includes('codepoints <= 1'));
  const verifier = readFileSync(new URL('../scripts/verify-native-place-database.py', import.meta.url), 'utf8');
  assert.ok(verifier.includes('if len(term) <= 1:'), 'APK verification must use the same one-character quick-search cutoff.');
  assert.ok(javaReader.includes('Character.isDigit'));
  assert.ok(javaReader.includes('MAX_RESULTS = 35'));
  assert.ok(javaReader.includes('readDatabaseId(context)'));
  assert.ok(javaReader.includes('removeOlderDatabaseFiles'));
});

test('APK database manifest fingerprints the compressed SQLite payload', () => {
  const builder = readFileSync(new URL('../scripts/build-native-compact-place-database.py', import.meta.url), 'utf8');
  const verifier = readFileSync(new URL('../scripts/verify-native-place-database.py', import.meta.url), 'utf8');
  assert.ok(builder.includes('COMPACT_SCHEMA_VERSION = 2'));
  assert.ok(builder.includes('def compact_place_metadata_layout('));
  assert.ok(builder.includes('def query_compact_database('));
  assert.ok(builder.includes('"schemaVersion": COMPACT_SCHEMA_VERSION'));
  assert.ok(builder.includes('database_hash = hashlib.sha256()'));
  assert.ok(builder.includes('database_hash.update(block)'),
    'The compact database fingerprint must be calculated incrementally');
  assert.ok(verifier.includes('hashlib.sha256(compressed_asset).hexdigest()[:16]'));
});

test('HOROSCOPE CI restores only a verified daily compact place database cache', () => {
  const workflow = readFileSync(new URL('../.github/workflows/build-smv-horoscope-production-apk.yml', import.meta.url), 'utf8');
  const gradle = readFileSync(new URL('../smvhoroscopeproduction/build.gradle', import.meta.url), 'utf8');
  const verifier = readFileSync(new URL('../scripts/verify-native-place-database.py', import.meta.url), 'utf8');

  assert.ok(workflow.includes('actions/cache/restore@v4'));
  assert.ok(workflow.includes('actions/cache/save@v4'));
  assert.ok(workflow.includes('smvhoroscopeproduction/build/generated/offlinePlaceDatabaseAssets'));
  assert.ok(workflow.includes('scripts/build-native-worldwide-places.mjs'));
  assert.ok(workflow.includes('scripts/build-native-compact-place-database.py'));
  assert.ok(workflow.includes('date -u +%Y%m%d'));
  assert.ok(workflow.indexOf(':smvhoroscopeproduction:clean') < workflow.indexOf('actions/cache/restore@v4'),
    'The clean task must run before the cached database is restored.');
  assert.ok(workflow.indexOf('actions/cache/restore@v4') < workflow.indexOf('Validate HOROSCOPE Android release resources'));

  assert.ok(gradle.includes('verifyCachedNativeCompactPlaceDatabase'));
  assert.ok(gradle.includes('--assets-dir'));
  assert.ok(gradle.includes('isCompactPlaceDatabaseCacheValid'));
  assert.ok(gradle.includes('onlyIf { !isCompactPlaceDatabaseCacheValid() }'));
  assert.ok(gradle.includes('new ProcessBuilder('), 'Gradle 9 task execution must use a supported process launcher.');
  assert.equal(gradle.includes('project.exec'), false, 'Do not use the removed Project.exec method.');
  assert.ok(gradle.includes('Full row and unique-ID validation runs during SQLite generation'));
  assert.ok(verifier.includes('SCHEMA_VERSION = 2'));
  assert.ok(verifier.includes('def verify_metadata_dictionaries('));
  assert.ok(verifier.includes('SEARCH T USING PRIMARY KEY'));
  assert.ok(verifier.includes('def verify_cached_assets(asset_dir: Path):'));
  assert.ok(verifier.includes('Cached database retained only'));
  assert.ok(verifier.includes('all 51 reviewed India places retained'));
});


test('place metadata compression experiments preserve every field and exact ordered search results', () => {
  const analyzer = new URL('../scripts/analyze-native-place-field-redundancy.py', import.meta.url);
  const result = spawnSync('python3', [analyzer.pathname, '--self-test'], {
    encoding: 'utf8',
    timeout: 120000
  });
  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, (result.stdout || '') + '\n' + (result.stderr || ''));
  assert.match(result.stdout, /PASS: five physical metadata layouts retain all fields, exact search order and indexed joins/);
});
