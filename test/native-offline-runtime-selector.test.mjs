import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(root, 'public/horoscope/offline/server-wrapper.browser.mjs');

test('Horoscope production wrapper parses as valid JavaScript', () => {
  const result = spawnSync(process.execPath, ['--check', sourcePath], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr || result.stdout || 'node --check failed');
});

test('native runtime can explicitly select the local Swiss fallback before calculation', async () => {
  const source = await readFile(sourcePath, 'utf8');
  assert.match(source, /globalThis\.__SMV_RUNTIME_CONFIG__\?\.forceOffline\s*===\s*true/);
  assert.match(source, /globalThis\.navigator\?\.onLine\s*===\s*false/);
  assert.match(source, /if\(!offline\)\s*\{/);
  assert.match(source, /getTrueBphsSwissEngine\(request\.date\)\)\.calculate\(request\)/);
  assert.doesNotMatch(source, /\\\\n\s*\/\/ Native Android JavaScriptEngine/);
});
