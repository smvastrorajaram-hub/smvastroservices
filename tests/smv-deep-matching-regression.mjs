import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../public/horoscope/', import.meta.url));
const read = name => readFileSync(root + name, 'utf8');
globalThis.SMVDeep = {};
for (const file of [
  'smv-deep-core.js', 'smv-deep-common.js', 'smv-deep-ingress.js',
  'smv-deep-bank.js', 'smv-deep-domains.js', 'smv-deep-engine.js',
  'smv-deep-hooks.js', 'smv-deep-timing.js'
]) require(root + file);

for (const file of ['smv-deep-matching-bank.js.gz', 'smv-deep-matching.js.gz']) {
  const bytes = readFileSync(root + 'vendor/' + file);
  const source = gunzipSync(bytes).toString('utf8');
  vm.runInThisContext(source, { filename: file.replace(/\.gz$/, '') });
}

const NS = globalThis.SMVDeep;
const A = JSON.parse(readFileSync(new URL('./fixtures/smv-deep-1992-07-31-perambalur.json', import.meta.url), 'utf8'));
const REF = Date.UTC(2026, 11, 9);
const run = (a, b, extra = {}) => NS.matching.compose(a, b, {
  refMs: REF, names: { B: 'மணமகள்', G: 'மணமகன்' }, ...extra
});
const allText = report => report.sections.flatMap(section => section.paragraphs).join('\n');

test('ZIP v4 matching engine and bank load from the compressed deploy assets', () => {
  assert.equal(typeof NS.matching?.compose, 'function');
  assert.ok(NS.matchingBank && NS.matchingBank.AREAS15?.length >= 6);
});

test('legacy porutham arrays and Vedha table remain identical', () => {
  const mine = gunzipSync(readFileSync(root + 'vendor/smv-deep-matching.js.gz')).toString('utf8');
  const legacy = read('marriage-matching.js');
  for (const name of ['GANA', 'NADI', 'RAJJU', 'RAJJU_DIR', 'YONI']) {
    const match = mine.match(new RegExp(name + "=\\[[^\\]]*\\]"));
    assert.ok(match, name + ' in ZIP v4 engine');
    assert.ok(legacy.includes(match[0]), name + ' stays identical to legacy Marriage Matching');
  }
  const vedha = mine.match(/VEDHA=new Set\(\[[^\]]*\]\)/);
  assert.ok(vedha && legacy.includes(vedha[0]), 'VEDHA pairs stay identical');
});

test('new couple report includes all 7 pillars and every deep reading section', () => {
  const report = run(A, A);
  assert.deepEqual(report.sections.map(section => section.id), [
    'summary', 'porutham', 'mind', 'contact', 'promise', 'dosha', 'timing',
    'f15_overview', 'f15_years', 'f15_dasha', 'life', 'guidance', 'reliability'
  ]);
  assert.equal(report.pillars.length, 7);
  for (const pillar of report.pillars) assert.ok(pillar.score >= 0 && pillar.score <= 10, pillar.id);
  assert.ok(report.verdict.score >= 0 && report.verdict.score <= 10);
  assert.ok(allText(report).length > 7000);
  assert.match(NS.matching.renderHTML(report), /smv-deep-sec/);
  assert.match(NS.matching.renderHTML(report), /15 ஆண்டுக் கண்ணோட்டம்/);
});

test('15-year Dasa forecast has 15 consecutive year outputs and a custom start date', () => {
  const first = run(A, A);
  assert.equal(first.years15.length, 15);
  first.years15.forEach((year, i) => {
    assert.equal(year.i, i);
    assert.ok(['hi', 'mid', 'lo'].includes(year.lvl));
    if (i) assert.equal(year.start - first.years15[i - 1].start, NS.core.YEAR_MS);
  });
  const years = first.sections.find(section => section.id === 'f15_years');
  assert.equal(years.paragraphs.length, 15);
  assert.match(years.paragraphs[0], /^1-ஆம் ஆண்டு/);
  assert.match(years.paragraphs[14], /^15-ஆம் ஆண்டு/);
  const startMs = Date.UTC(2030, 0, 1);
  const later = run(A, A, { startMs });
  assert.equal(later.years15[0].start, startMs);
  assert.match(later.sections.find(section => section.id === 'f15_years').paragraphs[0], /2030/);
});

test('old matching chapters remain while only the old visible 15-year timing HTML is suppressed', () => {
  const source = read('marriage-matching.js');
  assert.match(source, /mm281Report\(b,g,pr,ks,sync,gochar,bf,gf,ds,'',v,basicHtml\)/);
  assert.doesNotMatch(source, /mm281Report\(b,g,pr,ks,sync,gochar,bf,gf,ds,timing,v,basicHtml\)/);
  for (const marker of [
    'mmFrontPoruthamPanel', 'mmVerdictPanel', 'mm308D9Panel',
    'mm281TopicBook', 'mm281Personality', 'mm281DoshaChapter',
    'mmPublishedInterpretations'
  ]) assert.ok(source.includes(marker), marker + ' remains in legacy Marriage Matching');
});

test('Save/Print waits for the new asynchronous matching forecast before taking snapshots', () => {
  const matching = read('marriage-matching.js');
  const ui = read('smv-deep-matching-ui.js');
  assert.ok(matching.includes('await out.__smvDeepMatchingPromise'), 'matchingViews awaits the live Tamil report');
  assert.ok(matching.includes("if(other==='ta')") && matching.includes("await deepUI.run({root:detached,calculation:{bride:b,groom:g}})"),
    'English-origin bilingual Save must create the new engine in the detached Tamil snapshot');
  assert.match(ui, /detail\.root\.__smvDeepMatchingPromise = run\(detail\)/);
});
