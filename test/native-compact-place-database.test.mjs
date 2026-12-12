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
  assert.match(result.stdout, /PASS: compact place database self-test/);
});

test('native SQLite reader uses cached read-only database and indexed prefix queries', () => {
  assert.ok(javaReader.includes('SQLiteDatabase.OPEN_READONLY'));
  assert.ok(javaReader.includes('GZIPInputStream'));
  assert.ok(javaReader.includes('getNoBackupFilesDir()'));
  assert.ok(javaReader.includes('quick_suggestions'));
  assert.ok(javaReader.includes('search_terms'));
  assert.ok(javaReader.includes('term GLOB ?'));
  assert.ok(javaReader.includes('codepoints <= 2'));
  assert.ok(javaReader.includes('Character.isDigit'));
  assert.ok(javaReader.includes('MAX_RESULTS = 35'));
  assert.ok(javaReader.includes('readDatabaseId(context)'));
  assert.ok(javaReader.includes('removeOlderDatabaseFiles'));
});

test('APK database manifest fingerprints the compressed SQLite payload', () => {
  const builder = readFileSync(new URL('../scripts/build-native-compact-place-database.py', import.meta.url), 'utf8');
  const verifier = readFileSync(new URL('../scripts/verify-native-place-database.py', import.meta.url), 'utf8');
  assert.ok(builder.includes('database_hash = hashlib.sha256()'));
  assert.ok(builder.includes('database_hash.update(block)'),
    'The compact database fingerprint must be calculated incrementally');
  assert.ok(verifier.includes('hashlib.sha256(compressed_asset).hexdigest()[:16]'));
});
