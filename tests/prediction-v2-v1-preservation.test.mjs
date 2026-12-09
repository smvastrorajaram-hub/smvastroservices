import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DOMAIN_DEFINITIONS, EVENT_RULES } from '../public/horoscope/prediction-v2/index.mjs';

const horoscopeSource = await readFile(
  new URL('../public/horoscope/horoscope.js', import.meta.url),
  'utf8'
);

test('V2 expanded catalogue contains 41 life domains and 62 event classes', () => {
  assert.equal(DOMAIN_DEFINITIONS.length, 41);
  assert.equal(EVENT_RULES.length, 62);
  assert.ok(EVENT_RULES.every(rule => DOMAIN_DEFINITIONS.some(domain => domain.id === rule.domain)));
});

test('current user-facing Horoscope keeps the existing V1 Section X handoff', () => {
  assert.equal(horoscopeSource.includes('prediction-v2/index.mjs'), false);
  assert.equal(horoscopeSource.includes('buildPredictionV2FromWebsiteFullResult'), false);
  assert.equal(horoscopeSource.includes('buildPredictionV2ReportHtml'), false);
});
