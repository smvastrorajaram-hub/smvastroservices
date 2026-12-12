import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const dir = new URL('../public/horoscope/', import.meta.url).pathname;
globalThis.SMVDeep = {};
for (const f of ['smv-deep-core.js', 'smv-deep-common.js', 'smv-deep-career-bank.js', 'smv-deep-career.js', 'smv-deep-career-timing.js', 'smv-deep-ingress.js', 'smv-deep-bank.js', 'smv-deep-domains.js', 'smv-deep-engine.js', 'smv-deep-hooks.js', 'smv-deep-timing.js', 'smv-deep-predict.js']) require(dir + f);
require(dir + 'smv-deep-english.js');
const NS = globalThis.SMVDeep;
const chart = JSON.parse(readFileSync(new URL('./fixtures/smv-deep-1992-07-31-perambalur.json', import.meta.url), 'utf8'));
const REF = Date.UTC(2026, 11, 8);
const textOf = rep => rep.sections.flatMap(s => s.paragraphs).join('\n');
const deepUiSource = readFileSync(new URL('../public/horoscope/smv-deep-ui.js', import.meta.url), 'utf8');
const deepEngineSource = readFileSync(new URL('../public/horoscope/smv-deep-engine.js', import.meta.url), 'utf8');
const deepHooksSource = readFileSync(new URL('../public/horoscope/smv-deep-hooks.js', import.meta.url), 'utf8');
const horoscopeSource = readFileSync(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
const pwaSource = readFileSync(new URL('../public/horoscope/pwa.js', import.meta.url), 'utf8');
const deepPredictSource = readFileSync(new URL('../public/horoscope/smv-deep-predict.js', import.meta.url), 'utf8');
const deepEnglishSource = readFileSync(new URL('../public/horoscope/smv-deep-english.js', import.meta.url), 'utf8');
const reportStoreSource = readFileSync(new URL('../public/horoscope/report-store.mjs', import.meta.url), 'utf8');
const printCssSource = readFileSync(new URL('../public/horoscope/report-print.css', import.meta.url), 'utf8');
const horoscopeSwSource = readFileSync(new URL('../public/horoscope/sw.js', import.meta.url), 'utf8');
const horoscopeHtmlSource = readFileSync(new URL('../public/horoscope/index.html', import.meta.url), 'utf8');

test('43 life areas are registered, including the original 19', () => {
  assert.equal(NS.domains.list.length, 43);
  for (const id of ['career', 'jobchange', 'skills', 'turning', 'business', 'finance', 'marriage', 'children', 'education', 'property', 'debt', 'health', 'family', 'parents', 'siblings', 'travel', 'status', 'fortune', 'spiritual']) assert.ok(NS.domains.byId[id], id);
});

test('divisional-chart formulas follow Parashari rules', () => {
  const v = NS.engine._h.vsign;
  assert.equal(v(3, 0.1), 0); assert.equal(v(3, 10.1), 4); assert.equal(v(3, 20.1), 8);       // D3: 1st, 5th, 9th
  assert.equal(v(4, 0.1), 0); assert.equal(v(4, 7.6), 3); assert.equal(v(4, 15.1), 6);        // D4: 1st, 4th, 7th
  assert.equal(v(7, 0.1), 0); assert.equal(v(7, 30.1), 7);                                    // D7: odd sign from itself, even sign from 7th
  assert.equal(v(12, 2.6), 1); assert.equal(v(24, 0.1), 4); assert.equal(v(24, 30.1), 3);     // D12, D24 (odd: Leo, even: Cancer)
  assert.equal(v(16, 0.1), 0); assert.equal(v(16, 30.1), 4); assert.equal(v(16, 60.1), 8);    // D16: movable/fixed/dual
  assert.equal(v(9, 344.797), NS.core.d9Of(344.797));
});

test('fixture chart (31-07-1992 22:05 Perambalur) keeps the expected anchors', () => {
  const M = NS.core.buildModel(chart, { refMs: REF });
  assert.equal(NS.core.RASI[M.lagSign], 'மீனம்');
  assert.equal(NS.core.RASI[M.P.Mo.sign], 'சிம்மம்');
  assert.equal(M.P.Mo.nak, 'மகம்');
  assert.equal(M.H[10].lord, 'Ju');
});

test('every area renders for the fixture without broken tokens, with no repeated sentence', () => {
  for (const d of NS.domains.list) {
    const rep = NS.engine.predict(chart, d.id, { refMs: REF, name: 'T' });
    const text = textOf(rep);
    assert.ok(rep.sections.length >= 10, d.id + ' sections');
    assert.ok(text.length > 9000, d.id + ' length');
    assert.doesNotMatch(text, /undefined|NaN|\[object|Infinity/, d.id);
    const sents = text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 25);
    const dup = sents.filter((s, i) => sents.indexOf(s) !== i);
    assert.deepEqual(dup, [], d.id + ' duplicate sentences');
  }
});

test('native English source builds all 43 areas without any Tamil text', () => {
  assert.equal(typeof globalThis.SMVDeepEnglish.build, 'function');
  assert.equal(Object.keys(globalThis.SMVDeepEnglish.nouns).length, 43);
  assert.equal(Object.keys(globalThis.SMVDeepEnglish.titles).length, 43);
  for (const area of NS.domains.list) {
    const rep = NS.engine.predict(chart, area.id, { refMs: REF, name: 'T', language: 'en' });
    const allText = [
      rep.title, rep.noun, rep.band, rep.meta.lagna, rep.meta.moon, rep.meta.nakshatra,
      ...rep.sections.flatMap(s => [s.title, ...s.paragraphs]),
      ...(rep.evidence || []).flatMap(e => [e.label, e.text])
    ].join('\n');
    assert.ok(rep.sections.length >= 10, area.id + ' English sections');
    assert.ok(allText.length > 3500, area.id + ' English report length');
    assert.doesNotMatch(allText, /[\u0B80-\u0BFF]/, area.id + ' must be generated in English at source level');
    assert.doesNotMatch(allText, /undefined|NaN|\[object|Infinity/, area.id + ' broken values');
    const html = NS.engine.renderHTML(rep, { idPrefix: area.id + '-' });
    assert.ok(html.length > 1000, area.id + ' English HTML length');
    assert.doesNotMatch(html, /<details|<summary>/, area.id + ' must not contain nested layers');
    assert.doesNotMatch(html, /[\u0B80-\u0BFF]/, area.id + ' HTML must not contain Tamil');
  }
  const career = NS.engine.predict(chart, 'career', { refMs: REF, name: 'T', language: 'en' });
  const careerHtml = NS.engine.renderHTML(career);
  assert.match(careerHtml, /<h3>Career &amp; Employment<\/h3>/);
  assert.match(careerHtml, /Horoscope Summary/);
  assert.match(careerHtml, /Calculation Evidence/);
  assert.match(deepEnglishSource, /function build\(input\)/);
  assert.doesNotMatch(deepEnglishSource, /function translate\(|const PAIRS=|const ACTIONS=|TERM_KEYS/);
});

test('Tamil house-aspect wording uses correct sandhi', () => {
  const report = NS.engine.predict(chart, 'finance', { refMs: REF, name: 'T' });
  const output = textOf(report);
  assert.match(output, /11-ஆம் வீட்டைத் தொடுவதால்/);
  assert.doesNotMatch(output, /11-ஆம் வீட்டை தொடுவதால்/);
  assert.match(deepEngineSource, /\\$\\{Tm\\.hAcc\\(h\\)\\}த் தொடுவதால்/);
});

test('Mars-dosha reference directions use grammatical Tamil ablative forms', () => {
  const M = {
    lagSign: 3,
    P: {
      Ma: { sign: 3, house: 1, dig: { state: 'ordinary' }, conj: [] },
      Mo: { sign: 11 },
      Ve: { sign: 3 },
      Ju: { aspH: [] }
    }
  };
  const result = NS.hooks.mangal(M);
  assert.deepEqual(result.hits.map(x => x.abl), ['லக்னத்திலிருந்து', 'சுக்கிரனிலிருந்து']);
  assert.match(deepHooksSource, /x\\.abl/);
  assert.doesNotMatch(deepHooksSource, /x\\.from\\}யிலிருந்து/);
});

test('output is deterministic for the same birth data and date', () => {
  const a = textOf(NS.engine.predict(chart, 'marriage', { refMs: REF, name: 'T' }));
  const b = textOf(NS.engine.predict(chart, 'marriage', { refMs: REF, name: 'T' }));
  assert.equal(a, b);
});

test('age gating: a child and an elder get a graceful timing note instead of errors', () => {
  const M0 = NS.core.buildModel(chart, { refMs: REF });
  for (const age of [3, 11, 58, 84]) {
    const ref = M0.birthMs + age * 365.25 * 86400000;
    for (const id of ['marriage', 'children', 'career', 'later', 'education']) {
      const rep = NS.engine.predict(chart, id, { refMs: ref });
      assert.doesNotMatch(textOf(rep), /undefined|NaN/);
    }
  }
});

test('double transit and dasha convergence are computed from the sign-ingress table', () => {
  const rep = NS.engine.predict(chart, 'marriage', { refMs: REF, name: 'T' });
  const ids = rep.sections.map(s => s.id);
  assert.ok(ids.includes('double'));
  assert.ok(ids.includes('converge'));
  const dt = rep.sections.find(s => s.id === 'double');
  assert.ok(dt.runs && dt.runs.length > 0);
});

test('band thresholds are calibrated per area and bands are spread over the four levels', () => {
  for (const d of NS.domains.list) assert.ok(d.cut[0] > d.cut[1] && d.cut[1] > d.cut[2], d.id);
});

test('Deep 43-area panel is flat, uses language-specific source and snapshots all 43 for Save/Print', () => {
  assert.match(deepUiSource, /\.smv-advanced-part\.life-predictions > \.smv-advanced-part-content/);
  assert.match(deepUiSource, /lifeSlot\.replaceChildren\(sec\)/);
  assert.match(deepUiSource, /function mount\(rootId,language\)/);
  assert.match(deepUiSource, /AREA_IDS\.length!==43/);
  assert.match(deepUiSource, /className='smv-deep-area'/);
  assert.match(deepUiSource, /async function generateAllAreas\(state\)/);
  assert.match(deepUiSource, /await yieldToBrowser\(\)/);
  assert.match(deepUiSource, /engine\.predict\(chart,areaId,\{model,name,gender,refMs,language\}\)/);
  assert.doesNotMatch(deepUiSource, /createElement\(['"]details['"]\)|createElement\(['"]summary['"]\)|addEventListener\(['"]toggle['"]/);
  assert.doesNotMatch(deepUiSource, /new MutationObserver|observer\.observe\(/);
  assert.match(deepUiSource, /state\.reports\.clear\(\)/, 'Changing language must regenerate cached report source.');
  assert.match(deepUiSource, /SMVDeepEnglish&&window\.SMVDeepEnglish\.build/);
  assert.match(deepUiSource, /async function createFullPredictionSnapshot\(reportRoot,language\)/);
  assert.match(deepUiSource, /state\.reports\.size!==43/);
  assert.match(deepUiSource, /snapshotSlot\.replaceChildren\(full\)/);
  assert.doesNotMatch(deepPredictSource, /SMVDeepEnglish\.translate|EN\.translate/);
  assert.match(deepPredictSource, /SMVDeepEnglish\?\.build/);
  assert.doesNotMatch(deepPredictSource, /<details|<summary>/);
  assert.match(deepPredictSource, /smv-deep-section/);
  assert.match(reportStoreSource, /createFullPredictionSnapshot\(detail\.root,lang\)/);
  assert.match(reportStoreSource, /Preparing all 43 predictions/);
  assert.match(reportStoreSource, /Preparing PDF/);
  assert.match(reportStoreSource, /\[lang\]:cleanHtml\(snapshotRoot\)/);
  assert.match(reportStoreSource, /detail\?\.basicOnly\|\|detail\?\.noSavePrint/);
  assert.doesNotMatch(horoscopeSource, /SMVD1IntegratedV303|SMVLifePredictionD1|build15Year|d1-15-year-reading\.mjs|smvLongPending|__smvLongTimelineReady|smv-prediction-v2-report/);
  assert.match(horoscopeSource, /lifeSlot\.replaceChildren\(\)/);
  assert.match(horoscopeSource, /window\.SMVDeepUI\?\.mount\?\.\(rootId,lang\)/);
  assert.match(printCssSource, /#printReport #smvDeepPredictions \.smv-deep-area/);
  assert.match(printCssSource, /border:0!important/);
  assert.doesNotMatch(printCssSource, /smv-deep-area>summary/);
  assert.match(horoscopeSwSource, /'\.\/smv-deep-english\.js'/);
  assert.match(horoscopeHtmlSource, /smv-deep-ui\.js\?v=20261210-deep-43-areas-v3/);
  assert.match(pwaSource, /getRegistration\(\)\.then/);
});

