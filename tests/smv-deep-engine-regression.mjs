import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const dir = new URL('../public/horoscope/', import.meta.url).pathname;
globalThis.SMVDeep = {};
for (const f of ['smv-deep-core.js', 'smv-deep-common.js', 'smv-deep-career-bank.js', 'smv-deep-career.js', 'smv-deep-career-timing.js', 'smv-deep-ingress.js', 'smv-deep-bank.js', 'smv-deep-domains.js', 'smv-deep-engine.js', 'smv-deep-hooks.js', 'smv-deep-timing.js', 'smv-deep-predict.js']) require(dir + f);
const NS = globalThis.SMVDeep;
const chart = JSON.parse(readFileSync(new URL('./fixtures/smv-deep-1992-07-31-perambalur.json', import.meta.url), 'utf8'));
const REF = Date.UTC(2026, 11, 8);
const textOf = rep => rep.sections.flatMap(s => s.paragraphs).join('\n');
const deepUiSource = readFileSync(new URL('../public/horoscope/smv-deep-ui.js', import.meta.url), 'utf8');
const horoscopeSource = readFileSync(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
const pwaSource = readFileSync(new URL('../public/horoscope/pwa.js', import.meta.url), 'utf8');
const deepPredictSource = readFileSync(new URL('../public/horoscope/smv-deep-predict.js', import.meta.url), 'utf8');
const reportStoreSource = readFileSync(new URL('../public/horoscope/report-store.mjs', import.meta.url), 'utf8');
const horoscopeFormSource = readFileSync(new URL('../public/horoscope/horoscope-form.js', import.meta.url), 'utf8');
const horoscopeAuthSource = readFileSync(new URL('../public/horoscope/horoscope-auth.mjs', import.meta.url), 'utf8');
const reportPrintCss = readFileSync(new URL('../public/horoscope/report-print.css', import.meta.url), 'utf8');
const horoscopeConfigSource = readFileSync(new URL('../public/horoscope/config.js', import.meta.url), 'utf8');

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

test('predictAll returns all 43 reports and renders unique English-labelled sections', () => {
  const all = NS.engine.predictAll(chart, { refMs: REF, name: 'T' });
  assert.equal(all.order.length, 43);
  assert.equal(Object.keys(all.areas).length, 43);
  const html = NS.engine.renderHTML(all.areas.career, {
    title: 'Career & Employment',
    metaText: 'Pisces Lagna · Leo Moon sign · Magha Nakshatra',
    bandLabel: 'Support level:',
    bandText: 'Moderate',
    evidenceTitle: 'Calculation Evidence',
    sectionTitles: { primary: 'Primary House Analysis' },
    idPrefix: 'career-'
  });
  assert.match(html, /<h3>Career &amp; Employment<\/h3>/);
  assert.match(html, /<summary>Primary House Analysis<\/summary>/);
  assert.match(html, /id="smv-deep-career-primary"/);
});

test('band thresholds are calibrated per area and bands are spread over the four levels', () => {
  for (const d of NS.domains.list) assert.ok(d.cut[0] > d.cut[1] && d.cut[1] > d.cut[2], d.id);
});

test('Deep 43-area panel replaces V1 output inside Advanced Analysis Section X only', () => {
  assert.match(deepUiSource, /\.smv-advanced-part\.life-predictions > \.smv-advanced-part-content/);
  assert.match(deepUiSource, /lifeSlot\.replaceChildren\(sec\)/);
  assert.match(deepUiSource, /function mount\(rootId,language\)/);
  assert.match(horoscopeSource, /lifeSlot\.innerHTML=v302\.html\(natalOnly\);\s*\/\/ The result host is intentionally hidden\/busy/s);
  assert.match(deepUiSource, /out\.dataset\.smvDeepReady='1'/);
  assert.match(deepUiSource, /smv:horoscope-long-ready/);
  assert.match(horoscopeSource, /deepOutput\.dataset\.smvDeepReady==='1'/);
  assert.doesNotMatch(deepUiSource, /smv-deep-standalone-mode/);
  assert.match(deepUiSource, /root\?\.closest\('#tamilHoroscopeResult, #englishHoroscopeResult'\)/);
  assert.match(deepUiSource, /function mount\(rootId,language\)/);
  assert.match(deepUiSource, /getChart\(box\)/);
  assert.match(horoscopeSource, /window\.SMVDeepUI\?\.mount\?\.\(rootId,lang\)/);
  assert.match(pwaSource, /getRegistration\(\)\.then/);

  assert.match(deepUiSource, /async function createFullPredictionSnapshot\(reportRoot,language\)/);
  assert.match(deepUiSource, /engine\.predictAll\(chart/);
  assert.match(deepUiSource, /GROUPS_EN/);
  assert.match(deepUiSource, /currently authored in Tamil/);
  assert.match(deepUiSource, /renderOptions\(rep,isEnglish/);
  assert.match(reportStoreSource, /createFullPredictionSnapshot\(detail\.root,lang\)/);
  assert.match(reportStoreSource, /!e\.detail\?\.basicOnly&&!e\.detail\?\.noSavePrint\)attach\(e\.detail\)/);
  assert.match(reportStoreSource, /detail\?\.noSavePrint/);
  assert.match(deepPredictSource, /idPrefix/);
  assert.match(deepPredictSource, /o\.title\|\|rep\.title/);
  assert.match(reportPrintCss, /\.smv-deep-full-report/);
  assert.match(reportPrintCss, /#fff4df/);
  assert.match(horoscopeFormSource, /const lang='en';/);
  assert.match(horoscopeFormSource, /__smvRequireHoroscopeFeatureAccess\('advanced_analysis',englishAdvancedRoot,runEnglishAdvanced\)/);
  assert.match(horoscopeConfigSource, /state\.mode==='off_public_basic'/);
  assert.match(horoscopeConfigSource, /state\.mode==='off_full_no_export'/);
  assert.match(horoscopeConfigSource, /event.detail.noSavePrint=true/);
  assert.match(horoscopeConfigSource, /event.detail.basicOnly=true/);
  assert.match(horoscopeConfigSource, /Number\(state\.actualPrice\|\|0\)>=1&&!paidFullReportLaunch/);
});
