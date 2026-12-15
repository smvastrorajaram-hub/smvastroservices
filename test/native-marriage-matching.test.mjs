import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  poruthamReport, isManualSelectionValid, manualMoonLongitude, STAR_NAMES_EN, STAR_NAMES_TA,
  appendRajjuExceptionNote
} from '../public/horoscope/native-marriage-porutham.mjs';
import { writeDeepMatchingModule } from '../scripts/native-deep-matching-source.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFile(path.join(root, relative), 'utf8');
const javaDir = 'smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/';

test('native Porutham tables are verbatim copies of the website Marriage Matching tables', async () => {
  const module = await read('public/horoscope/native-marriage-porutham.mjs');
  const website = await read('public/horoscope/marriage-matching.js');
  const declarations = module.split('\n').filter(line => /^const [A-Za-z_0-9]+=/.test(line) && line.length > 40 && line.endsWith(';'));
  assert.ok(declarations.length >= 12, 'the table declarations are present');
  for (const line of declarations) {
    assert.ok(website.includes(line), 'copied table is identical to marriage-matching.js: ' + line.slice(0, 70));
  }
});

test('native Porutham gives the website result for the Ashlesha/Cancer bride and Rohini/Taurus groom in both languages', () => {
  const bride = manualMoonLongitude(3, 8);
  const groom = manualMoonLongitude(1, 3);
  for (const language of ['en', 'ta']) {
    const report = poruthamReport({brideMoonLongitude: bride, groomMoonLongitude: groom, language});
    assert.equal(report.total, 10);
    assert.equal(report.score, 6);
    assert.equal(report.rows.length, 10);
    assert.deepEqual(report.rows.map(row => row.ok),
      [false, false, false, true, true, true, false, true, true, true]);
    assert.ok(report.reading.lines.length > 0);
    assert.ok(report.notes.length >= 10);
    assert.ok(report.nadi && typeof report.nadi.ok === 'boolean');
  }
  const english = poruthamReport({brideMoonLongitude: bride, groomMoonLongitude: groom, language: 'en'});
  assert.equal(english.rows[3].name, 'Sthree Deergha');
  assert.match(english.rows[3].detail, /23/);
});

test('Rajju Aroha/Avaroha cancellation applies only to opposite-direction stars in the same non-Shiro Rajju', () => {
  // Bharani (Aroha Ooru) + Pushya (Avaroha Ooru): cited example in Horoscope Matching, pp. 98–99.
  const bharaniPushya = poruthamReport({
    brideMoonLongitude: manualMoonLongitude(0, 1),
    groomMoonLongitude: manualMoonLongitude(3, 7),
    language: 'ta'
  });
  assert.equal(bharaniPushya.total, 10);
  assert.equal(bharaniPushya.rows[8].ok, true);
  assert.match(bharaniPushya.rows[8].detail, /ஆரோகண\/அவரோகண விதிவிலக்கு/);

  // Krittika pada 2 in Taurus + Vishakha pada 1 in Libra: Aroha/Avaroha Nabhi example.
  const kritVishakha = poruthamReport({
    brideMoonLongitude: manualMoonLongitude(1, 2),
    groomMoonLongitude: manualMoonLongitude(6, 15),
    language: 'ta'
  });
  assert.equal(kritVishakha.total, 10);
  assert.equal(kritVishakha.rows[8].ok, true);
  assert.match(kritVishakha.rows[8].detail, /ஆரோகண\/அவரோகண விதிவிலக்கு/);

  // Shiro Rajju stars (Mrigashira + Chitra) do not have Aroha/Avaroha halves.
  const shiro = poruthamReport({
    brideMoonLongitude: manualMoonLongitude(1, 4),
    groomMoonLongitude: manualMoonLongitude(6, 13),
    language: 'ta'
  });
  assert.equal(shiro.total, 10);
  assert.equal(shiro.rows[8].ok, false);
  assert.doesNotMatch(shiro.rows[8].detail, /ஆரோகண\/அவரோகண விதிவிலக்கு/);
});

test('Deep Matching displays the applied Aroha/Avaroha Rajju exception in the 11-factor Porutham section', () => {
  const tamilPorutham = poruthamReport({
    brideMoonLongitude: manualMoonLongitude(0, 1),
    groomMoonLongitude: manualMoonLongitude(3, 7),
    language: 'ta'
  });
  const tamilDeep = {
    sections: [
      {id: 'porutham', title: 'நட்சத்திரப் பொருத்தங்கள் — 11 அம்சங்கள்', paragraphs: ['ஏற்கெனவே உள்ள பொருத்த விளக்கம்.']},
      {id: 'summary', title: 'ஒட்டுமொத்தச் சுருக்கம்', paragraphs: ['சுருக்க உரை.']}
    ]
  };
  const withTamilException = appendRajjuExceptionNote(tamilDeep, tamilPorutham);
  assert.equal(tamilPorutham.total, 10);
  assert.equal(tamilPorutham.rows[8].ok, true);
  assert.match(withTamilException.sections[0].paragraphs.at(-1), /ஆரோகண–அவரோகண விதிவிலக்கு பொருந்துகிறது/);
  assert.match(withTamilException.sections[0].paragraphs.at(-1), /சிரசு ரஜ்ஜுவுக்கு இந்த விதிவிலக்கு கிடையாது/);
  assert.deepEqual(withTamilException.sections[1].paragraphs, ['சுருக்க உரை.']);
  assert.equal(withTamilException.sections[0].paragraphs.length, 2,
    'The explanatory note is appended exactly once.');

  const englishPorutham = poruthamReport({
    brideMoonLongitude: manualMoonLongitude(0, 1),
    groomMoonLongitude: manualMoonLongitude(3, 7),
    language: 'en'
  });
  const englishDeep = appendRajjuExceptionNote({
    sections: [{id: 'porutham', paragraphs: []}]
  }, englishPorutham);
  assert.match(englishDeep.sections[0].paragraphs[0], /Aroha\/Avaroha exception is applied/);
  assert.match(englishDeep.sections[0].paragraphs[0], /does not apply to Shiro Rajju/);
});

test('Deep Matching does not show an Aroha/Avaroha exception note when no exception was applied', () => {
  const sameDirection = poruthamReport({
    brideMoonLongitude: manualMoonLongitude(0, 0),
    groomMoonLongitude: manualMoonLongitude(4, 9),
    language: 'ta'
  });
  const sameDirectionDeep = {sections: [{id: 'porutham', paragraphs: ['original']}]};
  appendRajjuExceptionNote(sameDirectionDeep, sameDirection);
  assert.deepEqual(sameDirectionDeep.sections[0].paragraphs, ['original']);

  const shiro = poruthamReport({
    brideMoonLongitude: manualMoonLongitude(1, 4),
    groomMoonLongitude: manualMoonLongitude(6, 13),
    language: 'ta'
  });
  const shiroDeep = {sections: [{id: 'porutham', paragraphs: ['original']}]};
  appendRajjuExceptionNote(shiroDeep, shiro);
  assert.deepEqual(shiroDeep.sections[0].paragraphs, ['original']);
});

test('native star-only mode accepts only Rasi and Nakshatra pairs that really overlap', () => {
  assert.equal(STAR_NAMES_EN.length, 27);
  assert.equal(STAR_NAMES_TA.length, 27);
  for (let star = 0; star < 27; star += 1) {
    const rasis = [];
    for (let rasi = 0; rasi < 12; rasi += 1) if (isManualSelectionValid(rasi, star)) rasis.push(rasi);
    assert.ok(rasis.length >= 1 && rasis.length <= 2, 'nakshatra ' + star + ' lies in one or two Rasis');
    // The Android spinner uses the same overlap rule.
    const overlapping = [];
    for (let rasi = 0; rasi < 12; rasi += 1) {
      const overlap = Math.min((rasi + 1) * 30, (star + 1) * 360 / 27) - Math.max(rasi * 30, star * 360 / 27);
      if (overlap > 1e-7) overlapping.push(rasi);
    }
    assert.deepEqual(overlapping, rasis);
  }
  assert.equal(isManualSelectionValid(0, 8), false);
});

test('Deep Marriage Matching source is expanded from the compressed website parts at build time', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'smv-deep-'));
  const generated = await writeDeepMatchingModule(root, output);
  assert.ok((await readdir(output)).length >= 1);
  const source = await readFile(generated, 'utf8');
  assert.match(source, /export default function installMatchingEngine\(inAge\)/);
  assert.ok(source.length > 80000, 'the full matching engine is embedded');
  const check = spawnSync(process.execPath, ['--check', generated], {encoding: 'utf8'});
  assert.equal(check.status, 0, check.stderr);
});

test('native engine exposes marriage and marriageLife without browser dependencies', async () => {
  const entry = await read('public/horoscope/native-horoscope-engine.mjs');
  assert.match(entry, /export async function marriage\(input\)/);
  assert.match(entry, /export async function marriageLife\(input\)/);
  assert.match(entry, /Object\.freeze\(\{initialize, calculate, resolveBirthTime, gochara, marriage, marriageLife\}\)/);
  for (const relative of [
    'public/horoscope/native-horoscope-engine.mjs',
    'public/horoscope/native-marriage-engine.mjs',
    'public/horoscope/native-marriage-porutham.mjs',
    'public/horoscope/native-deep-prelude.mjs'
  ]) {
    const check = spawnSync(process.execPath, ['--check', path.join(root, relative)], {encoding: 'utf8'});
    assert.equal(check.status, 0, relative + ': ' + check.stderr);
    assert.doesNotMatch(await read(relative), /\b(?:window|document|navigator)\b/, relative);
  }
  const engine = await read('public/horoscope/native-marriage-engine.mjs');
  assert.match(engine, /matchingOnly:\s*true/);
  assert.match(engine, /appendRajjuExceptionNote\(plainReport\(report\), porutham\)/);
  assert.match(engine, /MARRIAGE_LIFE_AREAS/);
  const build = await read('scripts/build-native-engine-bundles.mjs');
  assert.match(build, /--alias:/);
  assert.match(build, /writeDeepMatchingModule/);
  const gradle = await read('smvnative/build.gradle');
  assert.match(gradle, /smv-deep-\*\.js/);
  assert.match(gradle, /smv-deep-matching-engine-\*\.txt/);
  assert.match(gradle, /native-deep-matching-source\.mjs/);
});

test('Basic Marriage report uses only the 10 Porutham score and a shared overall summary', async () => {
  const activity = await read(javaDir + 'MarriageReport.java');
  assert.match(activity, /int total = p\.optInt\("total", 10\)/);
  assert.match(activity, /int score = p\.optInt\("score", 0\)/);
  assert.doesNotMatch(activity, /deepPoints\.optInt\("(?:total|pass)"\)/,
    'The separate Deep Matching count must not replace the 10-Porutham score.');
  assert.match(activity, /overallSummary\(card, p, deep\)/);
  assert.doesNotMatch(activity, /JSONObject reading = p\.optJSONObject\("reading"\)/,
    'The legacy Nakshatra married-life reading remains removed.');
  assert.match(activity, /if \(deep != null\) deepBlock\(deep\)/,
    'The other Deep Matching sections remain available.');
});
test('Android Marriage Matching shows only Basic Porutham, Deep Matching and life results', async () => {
  const runtime = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  assert.match(runtime, /public CompletableFuture<JSONObject> marriage\(JSONObject input\)/);
  assert.match(runtime, /public CompletableFuture<JSONObject> marriageLife\(JSONObject input\)/);
  const activity = await read(javaDir + 'NativeHoroscopeActivity.java');
  assert.match(activity, /new MarriageMatchingScreen\(this, scroll, marriageHost/);
  assert.match(activity, /திருமணப் பொருத்தம்\\nMarriage Matching/);
  assert.match(activity, /marriageScreen\.setRuntime\(value\)/);
  assert.match(activity, /marriageScreen\.handleActivityResult\(requestCode, resultCode, data\)/);
  const report = await read(javaDir + 'MarriageReport.java');
  const screen = await read(javaDir + 'MarriageMatchingScreen.java');
  for (const heading of ['Basic Nakshatra Porutham', 'Deep Marriage Matching Analysis', 'Life Results']) {
    assert.ok(report.includes(heading), heading);
  }
  const withoutComments = source => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const source of [withoutComments(report), withoutComments(screen)]) {
    assert.doesNotMatch(source, /Remed|Mantra|மந்திரம்|பரிகார|Numerology|Adhidev|Deities/i,
      'remedies, mantras and other parts are not part of Marriage Matching');
    assert.doesNotMatch(source, /WebView|loadUrl|addJavascriptInterface/);
  }
  assert.doesNotMatch(withoutComments(report), /Horoscope analysis|Ashtakavarga|Shadbala/i);
  assert.match(screen, /LIFE_CHUNK = 5/);
});

test('Both Basic input modes show all 11 factor explanations and retain the 10-Porutham score', async () => {
  const report = await read(javaDir + 'MarriageReport.java');
  assert.match(report, /if \("star"\.equals\(result\.optString\("mode"\)\)\)[\s\S]*?poruthamBlock\(card, porutham, null, null, null\)/);
  assert.match(report, /if \(porutham != null\) poruthamBlock\(basic, porutham, bride, groom, deep\)/);
  assert.doesNotMatch(report, /பொருத்தமான இணை|Compatible Pair/,
    'Only the Compatible Pair heading is removed; the score remains visible.');
  assert.ok(report.indexOf('overallSummary(card, p, deep)') <
    report.indexOf('subTitle(card, t("நட்சத்திரப் பொருத்தங்கள் - 11 அம்சங்கள்"'),
    'The overall summary precedes the 11-factor explanation section.');
  assert.match(report, /ஒட்டுமொத்தச் சுருக்கம்/);
  assert.match(report, /நட்சத்திரப் பொருத்தங்கள் - 11 அம்சங்கள்/);
  assert.match(report, /private void poruthamExplanations\(LinearLayout card, JSONObject porutham\)/);
  assert.match(report, /JSONArray notes = porutham\.optJSONArray\("notes"\)/);
  assert.match(report, /factorExplanation\(card, nadi\.optString\("label"/);
  assert.match(report, /பொருத்தமில்லை/);
  assert.match(report, /ஏழு அம்ச மதிப்பெண்கள்/);
  assert.match(report, /row\.optString\("detail"\)/ === null ? /factorExplanation/ : /factorExplanation/,
    'The individual factor explanations are rendered from the engine-provided notes.');
  assert.match(report, /"porutham"\.equals\(id\)\) continue/,
    'Deep Analysis avoids rendering the same 11-factor explanation a second time.');
});
test('Couple Details and Basic Porutham tables fit the available width; the 15-year table keeps its verified column layout', async () => {
  const report = await read(javaDir + 'MarriageReport.java');
  assert.match(report, /table\(card, rows, null, -1, new int\[\]\{145, 235, 235\}, true\)/);
  assert.match(report, /table\(card, rows, flags, 1, new int\[\]\{220, 155\}, true\)/);
  assert.match(report, /table\(body, rows, flags, 3, new int\[\]\{76, 225, 120, 165\}\)/);
  assert.match(report, /boolean fitToViewport/);
  assert.match(report, /getDisplayMetrics\(\)\.widthPixels/);
  assert.match(report, /availableWidthDp = Math\.max\(columns \* 64, screenWidthDp - 36\)/);
  assert.match(report, /new HorizontalScrollView\(context\)/);
  assert.match(report, /horizontal\.setFillViewport\(true\)/);
  assert.match(report, /horizontal\.addView\(grid, new HorizontalScrollView\.LayoutParams\(/);
  assert.match(report, /for \(int c = 0; c < columns; c\+\+\)/,
    'Every screen row renders the same number of cells.');
  assert.match(report, /columnWidthsPx\[c\], ViewGroup\.LayoutParams\.WRAP_CONTENT/);
  assert.match(report, /grid\.addView\(row, new LinearLayout\.LayoutParams\(\s*tableWidthPx/);
  assert.match(report, /table\.setStretchAllColumns\(true\)/,
    'PDF keeps its original fit-to-page table behaviour.');
  assert.match(report, /table\.setShrinkAllColumns\(true\)/);
});

