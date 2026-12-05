import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const worker = fs.readFileSync(new URL('public/_worker.js', root), 'utf8');
const workflow = fs.readFileSync(new URL('.github/workflows/smv-production-http-smoke.yml', root), 'utf8');

assert.ok(worker.includes("'horoscope.smvastroservices.in': '/horoscope/'"));
assert.ok(worker.includes("element.prepend('<base href="));
assert.ok(worker.includes("productEntryPath + '">"));
assert.ok(workflow.includes('https://horoscope.smvastroservices.in/horoscope/prediction-admin-workbench.mjs'),
  'Production HTTP Smoke must request Horoscope assets beneath the product base path');
assert.equal(workflow.includes('https://horoscope.smvastroservices.in/prediction-admin-workbench.mjs'), false,
  'the root-level asset path is not valid for the Horoscope custom-host mapping');

console.log('PASS — Horoscope custom-host asset URLs follow the Worker /horoscope/ base path.');
