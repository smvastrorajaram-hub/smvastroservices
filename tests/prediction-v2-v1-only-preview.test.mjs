import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(
  new URL('../public/horoscope/horoscope.js', import.meta.url),
  'utf8'
);

const startToken = "const legacyNext=v302.build(fullChart,lang,context,report);";
const endToken = "window.dispatchEvent(new CustomEvent('smv:horoscope-long-ready'";
const start = source.indexOf(startToken);
const end = source.indexOf(endToken, start);

test('Section X preview renders only the complete V1 result at the review checkpoint', () => {
  assert.notEqual(start, -1, 'the completed V1 reading must be built');
  assert.notEqual(end, -1, 'the long-reading ready event must remain in place');

  const renderBlock = source.slice(start, end);
  assert.match(renderBlock, /lifeSlot\.innerHTML=v302\.html\(legacyNext\)/);
  assert.match(renderBlock, /delete lifeSlot\.dataset\.smvPredictionV2/);
  assert.match(renderBlock, /delete root\.dataset\.smvPredictionV2/);
  assert.match(renderBlock, /delete root\.__smvPredictionV2Result/);

  assert.doesNotMatch(renderBlock, /v1Baseline|smv-v1-preview-baseline/);
  assert.doesNotMatch(renderBlock, /prediction-v2\/(?:index|report)\.mjs/);
  assert.doesNotMatch(renderBlock, /buildPredictionV2FromWebsiteFullResult/);
});
