import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../public/horoscope/index.html', import.meta.url), 'utf8');
const boot = await readFile(new URL('../public/horoscope/boot.mjs', import.meta.url), 'utf8');

test('large prediction engines are not eagerly loaded by Horoscope HTML', () => {
  for (const file of [
    'horoscope-life-engine.js',
    'horoscope-judgement-engine.js',
    'integrated.js',
    'd1-time-reading.js',
    'prediction-synthesis.js'
  ]) {
    assert.equal(html.includes('<script src="' + file + '"></script>'), false, file + ' must be deferred');
  }
  assert.match(html, /smv-v260-lazy-calculation-engines/);
  assert.match(html, /__smvEnsureCalculationNarrativeEngines/);
});

test('lazy engines load in dependency order and verify their expected global exports', () => {
  const files = [
    'horoscope-life-engine.js?v=20261029-lazy-engines-v1',
    'horoscope-judgement-engine.js?v=20261122-en-label-fix',
    'integrated.js?v=20261029-lazy-engines-v1',
    'd1-time-reading.js?v=20261029-lazy-engines-v1',
    'prediction-synthesis.js?v=20261029-lazy-engines-v1'
  ];
  const indexes = files.map(file => html.indexOf(file));
  assert.ok(indexes.every(index => index >= 0));
  assert.deepEqual([...indexes].sort((a,b)=>a-b), indexes);
  for (const globalName of ['SMVLifePredictionD1','SMVD311Judgement','SMVD1IntegratedV303','SMVTimePredictionD1','SMVPredictionSynthesis']) {
    assert.ok(html.includes(globalName), 'missing readiness check for ' + globalName);
  }
});

test('public Horoscope generation does not load V1/V2 or 15-year narrative engines', async () => {
  assert.match(html, /const needsEngine=button\\.matches\\('#smvAdminOpenTools'\\)/);
  assert.match(html, /const needsResultStyles=button\\.matches\\('#generateEnglishHoroscope,#generateTamilHoroscope'\\)/);
  assert.match(html, /await window\\.__smvEnsureCalculationNarrativeEngines\\(\\)/);
  assert.match(html, /button\\.matches\\('#smvAdminOpenTools'\\)/);
  assert.match(html, /script\\.src='marriage-matching\\.js\\?v=[^']+'/);
  const horoscope = await readFile(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  assert.doesNotMatch(horoscope, /SMVD1IntegratedV303|SMVLifePredictionD1|build15Year|d1-15-year-reading\\.mjs|smvLongPending|__smvLongTimelineReady/);
});
test('independent offline engine roots start loading concurrently', () => {
  assert.ok(boot.includes('const [engine,places,swiss,tp]=await Promise.all('));
  assert.ok(boot.includes('SMV_ENGINE_IMPORTS.map(importEngineModule)'));
  assert.ok(boot.includes('window.SMVOffline={full:engine.full,searchPlaces:places.searchPlaces,calculateSwiss:swiss.calculateSwiss,panchang:tp.panchang,transit:tp.transit'));
  assert.equal(boot.includes('const engine=await importEngineModule(SMV_ENGINE_IMPORTS[0]);'), false);
});
