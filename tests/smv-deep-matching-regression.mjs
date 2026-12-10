import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';


const require = createRequire(import.meta.url);
const dir = new URL('../public/horoscope/', import.meta.url).pathname;
globalThis.SMVDeep = {};
for (const f of ['smv-deep-core.js', 'smv-deep-common.js', 'smv-deep-ingress.js', 'smv-deep-bank.js', 'smv-deep-domains.js', 'smv-deep-engine.js', 'smv-deep-hooks.js', 'smv-deep-timing.js']) require(dir + f);
const engineB64 = Array.from({ length: 12 }, (_, i) => readFileSync(dir + `smv-deep-matching-engine-${String(i + 1).padStart(2, '0')}.txt`, 'utf8').trim()).join('');
const matchingSource = gunzipSync(Buffer.from(engineB64, 'base64')).toString('utf8');
const marriageAge = globalThis.SMVDeep?.domains?.byId?.marriage?.age || [18, 50];
const inMarriageAge = value => Number.isFinite(Number(value)) && Number(value) >= Number(marriageAge[0]) && Number(value) <= Number(marriageAge[1]);
new Function('inAge', matchingSource + '\n//# sourceURL=smv-deep-matching-engine.bundle.js').call(globalThis, inMarriageAge);
const NS = globalThis.SMVDeep;
const A = JSON.parse(readFileSync(new URL('./fixtures/smv-deep-1992-07-31-perambalur.json', import.meta.url), 'utf8'));
const partnerB64 = readFileSync(new URL('./fixtures/smv-deep-match-partner.json.gz.b64', import.meta.url), 'utf8').trim();
const B = JSON.parse(gunzipSync(Buffer.from(partnerB64, 'base64')).toString('utf8'));
const REF = Date.UTC(2026, 11, 9);
const run = (a, b, opts = {}) => {
  const hooks = NS.hooks, base = hooks.mangal;
  hooks.mangal = M => { const r = base(M); return { ...r, hits: (r?.hits || []).map(x => ({ ...x, abl: x.abl || ({ 'லக்னம்': 'லக்னத்திலிருந்து', 'சந்திரன்': 'சந்திரனிலிருந்து', 'சுக்கிரன்': 'சுக்கிரனிலிருந்து' })[x.from] || x.from })) }; };
  try { return NS.matching.compose(a, b, { refMs: REF, names: { B: 'Bride', G: 'Groom' }, ...opts }); }
  finally { hooks.mangal = base; }
};
const textOf = rep => rep.sections.flatMap(s => s.paragraphs).join('\n');

test('porutham tables and rules match the existing matching page', { skip: !existsSync(dir + 'marriage-matching.js') }, () => {
  const mine = matchingSource;
  const theirs = readFileSync(dir + 'marriage-matching.js', 'utf8');
  for (const name of ['GANA', 'NADI', 'RAJJU', 'RAJJU_DIR', 'YONI']) {
    const m = mine.match(new RegExp(name + "=\\[[^\\]]*\\]"));
    assert.ok(m, name + ' in new module');
    assert.ok(theirs.includes(m[0]), name + ' identical to marriage-matching.js');
  }
  const v = mine.match(/VEDHA=new Set\(\[[^\]]*\]\)/);
  assert.ok(v && theirs.includes(v[0]), 'VEDHA identical');
});

test('identical charts give the known porutham outcome (same Rajju and Nadi fail)', () => {
  const M = NS.core.buildModel(A, { refMs: REF });
  const p = NS.matching.poruthams(M, M);
  assert.equal(p.total, 11);
  assert.equal(p.ok.rajju, false);
  assert.equal(p.ok.nadi, false);
  assert.equal(p.ok.rasi, true);
  assert.equal(p.ok.yoni, true);
});

test('couple reading has all sections, valid pillars and verdict', () => {
  const r = run(A, B);
  assert.deepEqual(r.sections.map(s => s.id), ['summary', 'porutham', 'mind', 'contact', 'promise', 'dosha', 'timing', 'f15_overview', 'f15_years', 'f15_dasha', 'life', 'guidance', 'reliability']);
  assert.equal(r.pillars.length, 7);
  for (const p of r.pillars) assert.ok(p.score >= 0 && p.score <= 10, p.id);
  assert.ok([0, 1, 2, 3].includes(r.verdict.tier));
  assert.ok(r.verdict.score >= 0 && r.verdict.score <= 10);
  assert.ok(textOf(r).length > 7000);
});

test('timing outside the marriage age range never throws an inAge ReferenceError', () => {
  const r = run(A, B, { refMs: Date.UTC(2060, 0, 1) });
  const timing = r.sections.find(s => s.id === 'timing');
  assert.ok(timing, 'timing section is still generated outside the marriage age window');
  assert.doesNotMatch(timing.paragraphs.join('\\n'), /inAge is not defined/);
});

test('no broken tokens and no repeated sentence; deterministic', () => {
  const r = run(A, B), t = textOf(r);
  assert.doesNotMatch(t, /undefined|NaN|\[object|Infinity/);
  const sents = t.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 25);
  assert.deepEqual(sents.filter((s, i) => sents.indexOf(s) !== i), []);
  assert.equal(t, textOf(run(A, B)));
});

test('works in both directions and with the same chart twice', () => {
  for (const [x, y] of [[B, A], [A, A]]) {
    const r = run(x, y);
    assert.doesNotMatch(textOf(r), /undefined|NaN/);
  }
});

test('English mode produces a fully English report with the same calculations and all 15 forecast years', () => {
  const tamil = run(A, B, { names: { B: 'Bride', G: 'Groom' } });
  const english = run(A, B, { language: 'en', names: { B: 'Bride', G: 'Groom' } });
  assert.equal(english.language, 'en');
  assert.equal(english.title, 'Deep Marriage Matching Analysis');
  assert.equal(english.poruthams.pass, tamil.poruthams.pass);
  assert.equal(english.poruthams.total, tamil.poruthams.total);
  assert.deepEqual(english.pillars.map(p => p.score), tamil.pillars.map(p => p.score));
  assert.deepEqual(english.years15, tamil.years15);
  assert.equal(english.sections.find(s => s.id === 'f15_years').paragraphs.length, 30);
  const visible = [english.title, english.verdict.name, ...english.pillars.map(p => p.name),
    ...english.sections.flatMap(s => [s.title, ...s.paragraphs])].join('\\n');
  assert.doesNotMatch(visible, /[\u0B80-\u0BFF]/);
  assert.match(visible, /Dasa/);
  assert.match(visible, /Bhukti/);
  assert.match(NS.matching.renderHTML(english), /Overall assessment:/);
  assert.doesNotMatch(NS.matching.renderHTML(english), /[\u0B80-\u0BFF]/);
});

test('renderers produce HTML and Markdown', () => {
  const r = run(A, B);
  assert.match(NS.matching.renderHTML(r), /smv-deep-sec/);
  assert.match(NS.matching.renderMarkdown(r), /^# /);
});

test('15-year dasha-wise couple forecast: 15 consecutive years, valid levels, custom start date', () => {
  const r = run(A, B);
  assert.equal(r.years15.length, 15);
  r.years15.forEach((y, i) => { assert.equal(y.i, i); assert.ok(['hi', 'mid', 'lo'].includes(y.lvl)); if (i) assert.ok(y.start > r.years15[i - 1].start); });
  const ys = r.sections.find(s => s.id === 'f15_years');
  assert.equal(ys.paragraphs.length, 15);
  assert.match(ys.paragraphs[0], /^1-ஆம் ஆண்டு/);
  assert.match(ys.paragraphs[14], /^15-ஆம் ஆண்டு/);
  const start = Date.UTC(2030, 0, 1);
  const r2 = NS.matching.compose(A, B, { refMs: REF, startMs: start, names: { B: 'மணமகள்', G: 'மணமகன்' } });
  assert.equal(r2.years15[0].start, start);
  assert.match(r2.sections.find(s => s.id === 'f15_years').paragraphs[0], /2030/);
  const r3 = NS.matching.compose(A, B, { refMs: REF, horizonYears: 10 });
  assert.equal(r3.years15.length, 10);
});

test('15-year section mentions both partners dasha lords and every dasha change in the horizon', () => {
  const r = run(A, B), ys = r.sections.find(s => s.id === 'f15_years').paragraphs.join('\n');
  assert.match(ys, /தசை–.*புக்தி/);
  const dc = r.sections.find(s => s.id === 'f15_dasha').paragraphs.join('\n');
  assert.match(dc, /தசை தொடங்க/);
});

test('integration keeps the existing matching report and removes only its old 15-year timeline panel', { skip: !existsSync(dir + 'marriage-matching.js') }, () => {
  const matchSource = readFileSync(dir + 'marriage-matching.js', 'utf8');
  const html = readFileSync(dir + 'index.html', 'utf8');
  const sw = readFileSync(dir + 'sw.js', 'utf8');
  const ui = readFileSync(dir + 'smv-deep-matching-ui.js', 'utf8');
  const fn = matchSource.slice(matchSource.indexOf('async function renderMatching('), matchSource.indexOf('function mount()', matchSource.indexOf('async function renderMatching(')));
  assert.match(fn, /let timing='';/);
  assert.doesNotMatch(fn, /mm308Timing\(b,g,out\)/);
  assert.match(fn, /mm281Report\(b,g,pr,ks,sync,gochar,bf,gf,ds,timing,v,basicHtml\)/);
  assert.match(fn, /smv:marriage-matching-rendered/);
  assert.match(html, /smv-deep-matching-ui\.js/);
  assert.match(sw, /smv-deep-matching-engine-01\.txt/);
  assert.match(sw, /smv-deep-matching-engine-12\.txt/);
  assert.match(sw, /\|txt/);
  assert.ok(ui.includes('function compose('));
  assert.ok(ui.includes('Deep Marriage Matching Analysis'));
  assert.ok(ui.includes("language:english?'en':'ta'"));
  assert.ok(!ui.includes("if(document.documentElement.lang&&document.documentElement.lang!=='ta')return;"));
  assert.match(ui, /smv:report-ready/);
  assert.match(ui, /smv:marriage-matching-rendered/);
});

test('Marriage Matching form mount survives when no Horoscope birth context exists yet', () => {
  const matchSource = readFileSync(dir + 'marriage-matching.js', 'utf8');
  const langStart = matchSource.indexOf('function lang(){');
  const langEnd = matchSource.indexOf('function T(', langStart);
  assert.ok(langStart >= 0 && langEnd > langStart, 'Marriage Matching language resolver exists');
  const langSource = matchSource.slice(langStart, langEnd);
  const makeLang = (pageLanguage) => {
    const resolveLanguage = new Function('window', 'document', langSource + String.fromCharCode(10) + 'return lang;')({
      __smvGetReportContext() { throw new Error('Enter the birth details first.'); }
    }, {
      getElementById() { return null; },
      documentElement: { lang: pageLanguage }
    });
    return resolveLanguage();
  };
  assert.equal(makeLang('en'), 'en');
  assert.equal(makeLang('ta'), 'ta');
  const mountStart = matchSource.indexOf('function mount()');
  const mountEnd = matchSource.indexOf('const remount=', mountStart);
  const mount = matchSource.slice(mountStart, mountEnd);
  assert.ok(mount.includes('const benefits=T('));
  assert.ok(mount.includes('host.innerHTML='));
});

test('deep marriage browser loader executes the same-origin bundle without a CSP-blocked blob script', () => {
  const uiSource = readFileSync(dir + 'smv-deep-matching-ui.js', 'utf8');
  const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  const policy = headers.match(/Content-Security-Policy:\s*([^\n]+)/)?.[1] || '';
  assert.match(policy, /script-src[^;]*'unsafe-eval'/, 'the deployed Horoscope CSP already permits the Function constructor');
  assert.match(uiSource, /new Function\('inAge',code\+/);
  assert.match(uiSource, /execute\.call\(window,inMarriageAge\)/);
  assert.match(uiSource, /function renderSingleLayer\(report,english\)/);
  assert.match(uiSource, /class="smv-deep-section"/);
  assert.doesNotMatch(uiSource, /class="smv-deep-sec"/);
  assert.match(uiSource, /root\.insertBefore\(section,actions\)/);
  assert.doesNotMatch(uiSource, /URL\.createObjectURL|blobUrl/, 'the deep engine must not execute through a blob script URL');
});

test('Marriage Matching Admin OFF export buttons require Login without hiding the controls', () => {
  const configSource = readFileSync(dir + 'config.js', 'utf8');
  const storeSource = readFileSync(dir + 'report-store.mjs', 'utf8');
  assert.match(configSource, /mode:'admin_off_full'[\s\S]*saveRequiresLogin:!loggedIn/);
  assert.match(configSource, /detail\.saveRequiresLogin=state\?\.mode==='admin_off_full'&&!state\.loggedIn/);
  assert.match(storeSource, /const loginRequiredGuest=detail\?\.feature==='marriage_matching'&&detail\?\.saveRequiresLogin===true/);
  assert.match(storeSource, /if\(!requireLogin\(\)\)return/);
  assert.match(storeSource, /data-save/);
  assert.match(storeSource, /data-print/);
});

test('Save / Print includes the native-language deep report and the selected 15-year forecast for both partners', () => {
  const matchSource = readFileSync(dir + 'marriage-matching.js', 'utf8');
  const storeSource = readFileSync(dir + 'report-store.mjs', 'utf8');
  const printSource = readFileSync(dir + 'report-print.js', 'utf8');
  const printCss = readFileSync(dir + 'report-print.css', 'utf8');
  const uiSource = readFileSync(dir + 'smv-deep-matching-ui.js', 'utf8');
  const start = matchSource.indexOf('async function matchingViews(');
  const end = matchSource.indexOf('function mmTimingConfirmation(', start);
  const views = matchSource.slice(start, end);
  assert.ok(start >= 0 && end > start, 'Matching Save / Print snapshots must be present.');
  assert.match(views, /deepUI\.renderSnapshot\(b,g,original,\{refMs,startMs\}\)/);
  assert.match(views, /deepUI\.renderSnapshot\(b,g,other,\{refMs,startMs\}\)/);
  assert.match(views, /dataset\?\.startMs/);
  assert.match(views, /refMs/);
  assert.match(views, /__smvMatchingLanguageOverride=other/);
  assert.match(matchSource, /function lang\(\)[\s\S]*__smvGetReportContext/);
  assert.match(uiSource, /async function renderSnapshot\(bride,groom,language='ta',options=\{\}\)/);
  assert.match(uiSource, /window\.SMVDeepMatchingUI=\{run,ensure,renderSnapshot\}/);
  assert.match(storeSource, /await detail\.prepareViews\(\)/);
  assert.match(storeSource, /detail\?\.saveRequiresLogin===true/);
  assert.match(storeSource, /window\.addEventListener\('smv:marriage-matching-rendered'/);
  assert.match(storeSource, /function requireLogin\(\)/);
  assert.match(storeSource, /Customer Login is required to save or print this report/);
  assert.match(storeSource, /if\(!root\?\.isConnected/);
  assert.match(storeSource, /views\[l\]=cleanHtml\(holder\)/);
  assert.match(printSource, /const html=report\.views\?\.\[lang\]/);
  assert.match(printSource, /root\.innerHTML=html/);
  assert.match(printCss, /#printReport #smvDeepMatching \.smv-deep-section/);
  assert.doesNotMatch(printCss, /#printReport #smvDeepMatching \.smv-deep-sec>/);
  assert.match(uiSource, /#smvDeepMatching \.smv-start\{display:block/);
  assert.match(uiSource, /#smvDeepMatching \.smv-start button\{display:inline-flex/);
  assert.match(uiSource, /margin:9px 0 0/);
});
