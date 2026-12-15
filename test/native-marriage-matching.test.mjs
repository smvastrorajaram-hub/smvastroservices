import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  poruthamReport, isManualSelectionValid, manualMoonLongitude, STAR_NAMES_EN, STAR_NAMES_TA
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
    assert.equal(report.reading, undefined, 'the old combined married-life reading is not part of Basic Porutham');
    assert.equal(report.notes, undefined, 'individual Porutham explanation payloads are removed');
    assert.ok(report.nadi && typeof report.nadi.ok === 'boolean');
  }
  const english = poruthamReport({brideMoonLongitude: bride, groomMoonLongitude: groom, language: 'en'});
  assert.equal(english.rows[3].name, 'Sthree Deergha');
  assert.match(english.rows[3].detail, /23/);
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

test('Basic birth-date marriage calculation uses both exact Moon charts without deep results', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'smv-basic-marriage-'));
  const deepModule = await writeDeepMatchingModule(root, output);
  const original = await read('public/horoscope/native-marriage-engine.mjs');
  const horoscopeBase = pathToFileURL(path.join(root, 'public/horoscope') + path.sep).href;
  const executable = original
    .replace("from 'smv-deep-matching-engine-source'",
      "from '" + pathToFileURL(deepModule).href + "'")
    .replace(/(from\s+|import\s+)(['"])\.\/([^'"]+)\2/g,
      (_match, prefix, quote, relative) => prefix + quote + new URL(relative, horoscopeBase).href + quote);
  const { matchMarriage } = await import(
    'data:text/javascript;base64,' + Buffer.from(executable).toString('base64')
  );
  const brideDate = '2041-02-03';
  const groomDate = '2042-04-05';
  const calls = [];
  const result = await matchMarriage({
    mode: 'basicBirth',
    language: 'en',
    bride: {
      name: 'Bride Test', date: brideDate, time: '10:20:00',
      latitude: 13.0827, longitude: 80.2707, timezone: 'Asia/Kolkata', place: 'Chennai'
    },
    groom: {
      name: 'Groom Test', date: groomDate, time: '11:25:00',
      latitude: 12.9716, longitude: 77.5946, timezone: 'Asia/Kolkata', place: 'Bengaluru'
    }
  }, {
    calculate: async input => {
      calls.push(input);
      return {
        chart: {
          lagna: {longitude: 125},
          planets: [{name: 'சந்திரன்', longitude: input.date === brideDate ? 15 : 48}]
        }
      };
    }
  });
  assert.equal(calls.length, 2, 'both partners must have a natal chart calculated');
  assert.equal(result.ok, true);
  assert.equal(result.mode, 'basicBirth');
  assert.equal(result.bride.name, 'Bride Test');
  assert.equal(result.groom.name, 'Groom Test');
  assert.equal(result.porutham.total, 10);
  assert.equal(result.porutham.rows.length, 10);
  assert.equal(result.deep, undefined, 'Basic birth mode must not run Deep Marriage Matching');
  assert.equal(result.lifeAreaIds, undefined, 'Basic birth mode must not load partner life results');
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
  assert.match(entry, /Object\.freeze\(\{[^}]*predictAll[^}]*marriageLife\}\)/);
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
  assert.match(engine, /MARRIAGE_LIFE_AREAS/);
  const build = await read('scripts/build-native-engine-bundles.mjs');
  assert.match(build, /--alias:/);
  assert.match(build, /writeDeepMatchingModule/);
  const gradle = await read('smvnative/build.gradle');
  assert.match(gradle, /smv-deep-\*\.js/);
  assert.match(gradle, /smv-deep-matching-engine-\*\.txt/);
  assert.match(gradle, /native-deep-matching-source\.mjs/);
});

test('Advanced Marriage hides partner Life Results while Marriage Predictions retains them', async () => {
  const runtime = await read('smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java');
  assert.ok(runtime.includes('public CompletableFuture<JSONObject> marriage(JSONObject input)'));
  assert.ok(runtime.includes('public CompletableFuture<JSONObject> marriageLife(JSONObject input)'));
  const activity = await read(javaDir + 'NativeHoroscopeActivity.java');
  const report = await read(javaDir + 'MarriageReport.java');
  const screen = await read(javaDir + 'MarriageMatchingScreen.java');
  assert.ok(activity.includes('openDeepMarriageMatching(false)'));
  assert.ok(activity.includes('openDeepMarriageMatching(true)'));
  assert.ok(activity.includes('new MarriageMatchingScreen(this, scroll, body, englishResult, includeLifeResults)'));
  assert.ok(activity.includes('case SCREEN_MARRIAGE_MATCHING: target = marriageMatchingScreen; break;'));
  assert.ok(activity.includes('marriageScreen.setRuntime(value)'));
  assert.ok(activity.includes('marriageScreen.handleActivityResult(requestCode, resultCode, data)'));
  assert.ok(activity.includes('if (marriageScreen != null) marriageScreen.close()'));
  assert.doesNotMatch(activity, /Back to Home|முகப்பிற்குத் திரும்பு/);
  assert.ok(screen.includes('boolean includeLifeResults'));
  assert.ok(screen.includes('boolean handleBackPressed()'));
  assert.doesNotMatch(screen, /Back to Inputs|backToInputs|addBackButton/);
  assert.ok(screen.includes('report.render(result, english, false, includeLifeResults)'));
  assert.ok(screen.includes('if (includeLifeResults && "full".equals(result.optString("mode")))'));
  assert.ok(report.includes('void render(JSONObject result, boolean english, boolean expandAll, boolean includeLifeResults)'));
  assert.ok(report.includes('if (includeLifeResults) lifeContainers(bride, groom)'));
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
  assert.ok(screen.includes('LIFE_CHUNK = 5'));
});
test('Marriage Matching uses one combined PDF for Basic/Advanced and separate partner PDFs only for Predictions', async () => {
  const screen = await read(javaDir + 'MarriageMatchingScreen.java');
  const activity = await read(javaDir + 'NativeHoroscopeActivity.java');

  assert.ok(screen.includes('REQUEST_CREATE_BRIDE_MARRIAGE_PDF = 7422'));
  assert.ok(screen.includes('REQUEST_CREATE_GROOM_MARRIAGE_PDF = 7423'));
  assert.ok(screen.includes('REQUEST_CREATE_MARRIAGE_PDF = 7424'));
  assert.ok(screen.includes('private Button bridePdfButton, groomPdfButton, singlePdfButton;'));
  assert.ok(screen.includes('singlePdfButton.setOnClickListener(view -> requestSinglePdf())'));
  assert.ok(screen.includes('Marriage Matching PDF'));
  assert.ok(screen.includes('Bride PDF') && screen.includes('Groom PDF'));

  assert.ok(screen.includes('boolean partnerReports = includeLifeResults && lastResult != null'));
  assert.ok(screen.includes('"full".equals(lastResult.optString("mode"))'));
  assert.ok(screen.includes('singlePdfActions.setVisibility(partnerReports ? View.GONE : View.VISIBLE)'));
  assert.ok(screen.includes('pdfActions.setVisibility(partnerReports ? View.VISIBLE : View.GONE)'));

  assert.ok(screen.includes('private void requestSinglePdf()'));
  assert.ok(screen.includes('activity.startActivityForResult(create, REQUEST_CREATE_MARRIAGE_PDF)'));
  assert.ok(screen.includes('private void requestPdf(boolean brideSide)'));
  assert.ok(screen.includes('!includeLifeResults || !"full".equals(lastResult.optString("mode"))'));
  assert.ok(screen.includes('Partner-specific PDFs are available only in Marriage Predictions.'));
  assert.ok(screen.includes('writePdf(data.getData(), (Boolean) null)'));
  assert.ok(screen.includes('String partner = brideSide == null ? null'));
  assert.ok(screen.includes('boolean includeSelectedLife = includeLifeResults && partner != null'));
  assert.ok(screen.includes('exportReport.render(lastResult, english, true, includeSelectedLife, partner)'));
  assert.ok(screen.includes('safePdfName("SMVMM-Matching-" + names)'));
  assert.ok(activity.includes('marriageScreen.handleActivityResult(requestCode, resultCode, data)'));
});
 
test('Basic Rasi/Nakshatra mode shows all three requested headings without inventing chart scores', async () => {
  const report = await read(javaDir + 'MarriageReport.java');
  const engine = await read('public/horoscope/native-marriage-engine.mjs');
  const starBranch = report.slice(
    report.indexOf('if ("star".equals(result.optString("mode")))'),
    report.indexOf('if ("basicBirth".equals(result.optString("mode"))')
  );
  assert.ok(starBranch.includes('basicSummaryUnavailableForStarOnly();'));
  assert.ok(report.includes('t("ஏழு அம்ச மதிப்பெண்கள்", "Seven Aspect Scores")'));
  assert.ok(report.includes('t("ஒட்டுமொத்த சுருக்கம்", "Overall Summary")'));
  assert.ok(starBranch.includes('Nakshatra Compatibility — 11 Factors'));
  assert.ok(starBranch.includes('poruthamBlock(card, porutham, null, null)'));
  assert.ok(starBranch.includes('basicStarPoruthamAnalysisBlock(porutham)'));
  assert.ok(starBranch.indexOf('basicSummaryUnavailableForStarOnly();') < starBranch.indexOf('basicStarPoruthamAnalysisBlock(porutham);'),
    'the star-only Porutham section follows the Overall Summary placeholder');

  const unavailable = report.slice(
    report.indexOf('private void basicSummaryUnavailableForStarOnly()'),
    report.indexOf('private void deepBlock(JSONObject deep)')
  );
  assert.ok(unavailable.includes('complete planetary positions'));
  assert.ok(unavailable.includes('birth dates, times and places'));
  assert.ok(!/pillarBar\(/.test(unavailable),
    'Star-only mode must not manufacture seven chart-based scores from selected star midpoints.');

  const starEngineBranch = engine.slice(
    engine.indexOf("if (input.mode === 'star')"),
    engine.indexOf("if (input.mode === 'basicBirth')")
  );
  assert.ok(starEngineBranch.includes('manualMoonLongitude(input.bride.rasi, input.bride.star)'));
  assert.ok(starEngineBranch.includes('porutham: poruthamReport({'));
  assert.ok(!starEngineBranch.includes('composeDeep('));

  const deepStart = report.indexOf('private void deepBlock(JSONObject deep)');
  const deepEnd = report.indexOf('private String splitPartners(', deepStart);
  const advancedRenderer = report.slice(deepStart, deepEnd);
  assert.ok(advancedRenderer.includes('deep.optJSONArray("sections")'));
  assert.ok(advancedRenderer.includes('yearsTable(body, deep.optJSONArray("years15"))'));
});

test('Basic birth matching can return the seven-pillar compatibility summary on request', async () => {
  const engine = await read('public/horoscope/native-marriage-engine.mjs');
  const screen = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MarriageMatchingScreen.java');
  const report = await read('smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MarriageReport.java');
  assert.ok(engine.includes('if (input.includeDeepSummary === true)'));
  assert.ok(engine.includes('deepSummary = {'));
  assert.ok(engine.includes('pillars: (report.pillars || []).map'));
  assert.ok(engine.includes("filter(section => section.id === 'summary' || section.id === 'porutham')"));
  assert.ok(screen.includes('.put("includeDeepSummary", basicOnly)'));
  assert.ok(report.includes('basicSummaryBlock(result.optJSONObject("deepSummary"))'));
  assert.ok(report.includes('basicSevenAspectBlock(summary);'));
  assert.ok(report.includes('basicOverallSummaryBlock(summary);'));
  assert.ok(report.indexOf('basicOverallSummaryBlock(summary);') < report.indexOf('basicDeepPoruthamBlock(summary);'),
    'the Porutham section follows Overall Summary, as section two in Deep Matching');
  assert.ok(report.includes('t("ஏழு அம்ச மதிப்பெண்கள்", "Seven Aspect Scores")'));
  assert.ok(report.includes('t("ஒட்டுமொத்த சுருக்கம்", "Overall Summary")'));
  assert.ok(report.includes('if (pillars.length() != 7)'));
  assert.ok(report.includes('basicSummaryUnavailableForStarOnly();'));
  assert.ok(report.includes('நட்சத்திரப் பொருத்தங்கள் — 11 அம்சங்கள்'));
  assert.ok(report.includes('10 மதிப்பெண் பொருத்தங்களுடன் கூடுதல் 11-வது நாடி ஆய்வும் இதில் உள்ளது.'));
  assert.doesNotMatch(report, /poruthamFactorNotes|Individual Porutham Explanations|optJSONArray\("notes"\)/,
    'the ten repeated individual explanations are no longer rendered');
  assert.ok(report.includes('basicStarPoruthamAnalysisBlock(porutham);'));
  assert.ok(report.includes('basicDeepPoruthamBlock(summary);'));

  const starBranch = report.slice(
    report.indexOf('if ("star".equals(result.optString("mode")))'),
    report.indexOf('if ("basicBirth".equals(result.optString("mode"))')
  );
  const birthStart = report.indexOf('if ("basicBirth".equals(result.optString("mode"))');
  const firstBirthObject = report.indexOf('JSONObject bride = result.optJSONObject("bride");', birthStart);
  const fullModeStart = report.indexOf('JSONObject bride = result.optJSONObject("bride");', firstBirthObject + 1);
  const birthBranch = report.slice(birthStart, fullModeStart);
  assert.ok(starBranch.includes('poruthamBlock(card, porutham, null, null)'));
  assert.ok(starBranch.includes('basicStarPoruthamAnalysisBlock(porutham)'));
  assert.ok(starBranch.indexOf('basicSummaryUnavailableForStarOnly();') < starBranch.indexOf('basicStarPoruthamAnalysisBlock(porutham);'),
    'the star-only Porutham section follows the Overall Summary placeholder');
  assert.ok(birthBranch.includes('poruthamBlock(basic, porutham, bride, groom)'));
  assert.ok(report.includes('poruthamBlock(basic, porutham, bride, groom)'),
    'Full / Deep Marriage Matching keeps the result table without repeating the ten explanations.');

  assert.ok(report.includes('LinearLayout table = new LinearLayout(context);'));
  assert.ok(report.includes('row.setOrientation(LinearLayout.HORIZONTAL);'));
  assert.ok(report.includes('cellParams = new LinearLayout.LayoutParams('));
  assert.ok(report.includes('row.addView(cell, cellParams);'));
  assert.ok(report.includes('setBreakStrategy(android.text.Layout.BREAK_STRATEGY_SIMPLE)'));
  assert.ok(report.includes('setHyphenationFrequency(android.text.Layout.HYPHENATION_FREQUENCY_NONE)'));
  assert.ok(report.includes('NativeUi.tableGridCell(context, values[c], r == 0)'));
  assert.ok(report.includes('table.setBackground(gridFrame)'));
  assert.ok(report.includes('table.setPadding(dp(1), dp(1), dp(1), dp(1))'));
  assert.ok(report.includes('verticalDivider.setBackgroundColor(TABLE_GRID_LINE)'));
  assert.ok(report.includes('horizontalDivider.setBackgroundColor(TABLE_GRID_LINE)'));
  assert.ok(report.includes('new LinearLayout.LayoutParams(\n                            dp(1), ViewGroup.LayoutParams.MATCH_PARENT)'));
  assert.ok(report.includes('new LinearLayout.LayoutParams(\n                        ViewGroup.LayoutParams.MATCH_PARENT, dp(1))'));
  assert.ok(report.includes('cell.setTextSize(r == 0 ? 11.5f : 12f)'));
  const tableMethod = report.slice(report.indexOf('private void table('), report.indexOf('private float[] tableWeights('));
  assert.doesNotMatch(tableMethod, /cellParams\.setMargins|lp\.leftMargin|lp\.rightMargin/,
    'Screen columns share common divider positions without gaps or asymmetric inset.');
  assert.ok(report.includes('NativeUi.tableCell(context, values[c], r == 0)'),
    'PDF table cells retain the NativeUi print defaults; compact font and padding changes apply only on screen.');
  assert.ok(report.includes('return pdfLayout'));
  assert.ok(report.includes('return pdfLayout\n                        ? new float[]{0.25f, 0.375f, 0.375f}\n                        : new float[]{0.25f, 0.375f, 0.375f};'));
  assert.ok(report.includes('return pdfLayout\n                    ? new float[]{0.30f, 0.25f, 0.45f}\n                    : new float[]{0.28f, 0.22f, 0.50f};'));
  assert.ok(report.includes('return pdfLayout\n                    ? new float[]{0.14f, 0.36f, 0.18f, 0.32f}\n                    : new float[]{0.14f, 0.36f, 0.18f, 0.32f};'),
    'A4 PDF retains its prior table proportions; only native screen tables use the revised widths.');
  assert.ok(report.includes('table(card, rows, null, -1);'));
  assert.ok(report.includes('table(card, rows, flags, 1);'));
  assert.ok(report.includes('table(body, rows, flags, 3);'));
});

test('Native 15-year marriage forecast rejects a past start date before calculation and JSON output', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'smv-past-marriage-forecast-'));
  const deepModule = await writeDeepMatchingModule(root, output);
  const original = await read('public/horoscope/native-marriage-engine.mjs');
  const horoscopeBase = pathToFileURL(path.join(root, 'public/horoscope') + path.sep).href;
  const executable = original
    .replace("from 'smv-deep-matching-engine-source'",
      "from '" + pathToFileURL(deepModule).href + "'")
    .replace(/(from\s+|import\s+)(['"])\.\/([^'"]+)\2/g,
      (_match, prefix, quote, relative) => prefix + quote + new URL(relative, horoscopeBase).href + quote);
  const { matchMarriage } = await import(
    'data:text/javascript;base64,' + Buffer.from(executable).toString('base64')
  );
  let chartCalculations = 0;
  const input = {
    mode: 'full',
    language: 'en',
    refMs: Date.UTC(2026, 11, 15, 12),
    startMs: Date.UTC(2026, 11, 14, 12),
    bride: {
      name: 'Bride Test', date: '1990-02-03', time: '10:20:00',
      latitude: 13.0827, longitude: 80.2707, timezone: 'Asia/Kolkata', place: 'Chennai'
    },
    groom: {
      name: 'Groom Test', date: '1991-04-05', time: '11:25:00',
      latitude: 12.9716, longitude: 77.5946, timezone: 'Asia/Kolkata', place: 'Bengaluru'
    }
  };
  await assert.rejects(
    matchMarriage(input, {
      calculate: async () => {
        chartCalculations += 1;
        return {chart: {lagna: {longitude: 0}, planets: []}};
      }
    }),
    {name: 'RangeError', message: /cannot be earlier than the reference date/}
  );
  assert.equal(chartCalculations, 0, 'a past date must be rejected before chart or forecast JSON is calculated');

  const screen = await read(javaDir + 'MarriageMatchingScreen.java');
  assert.match(screen, /if \(startMs < todayMs\)/);
  assert.match(screen, /No forecast was generated for a past date/);
});


test('Native Marriage Matching keeps the ten factor results but removes repeated explanation payloads', () => {
  const bride = manualMoonLongitude(3, 8);
  const groom = manualMoonLongitude(1, 3);
  for (const language of ['ta', 'en']) {
    const report = poruthamReport({brideMoonLongitude: bride, groomMoonLongitude: groom, language});
    assert.equal(report.rows.length, 10);
    assert.equal(report.notes, undefined);
    assert.equal(report.reading, undefined);
    assert.ok(Array.isArray(report.critical));
    assert.ok(report.nadi && typeof report.nadi.ok === 'boolean');
  }
});

test('Marriage tables render a continuous aligned grid on screen and preserve A4 PDF proportions', async () => {
  const report = await read(javaDir + 'MarriageReport.java');
  const nativeUi = await read(javaDir + 'NativeUi.java');
  assert.ok(nativeUi.includes('public static TextView tableGridCell(Context context, String value, boolean header)'));
  assert.ok(nativeUi.includes('cell.setBackgroundColor(header ? HEADER_START : FIELD_FILL)'));
  assert.ok(report.includes('table.setBackground(gridFrame)'));
  assert.ok(report.includes('verticalDivider.setBackgroundColor(TABLE_GRID_LINE)'));
  assert.ok(report.includes('horizontalDivider.setBackgroundColor(TABLE_GRID_LINE)'));
  assert.ok(report.includes('NativeUi.tableGridCell(context, values[c], r == 0)'));
  assert.ok(report.includes('NativeUi.tableCell(context, values[c], r == 0)'));
  assert.ok(report.includes('new float[]{0.25f, 0.375f, 0.375f}'));
  assert.ok(report.includes('new float[]{0.28f, 0.22f, 0.50f}'));
  assert.ok(report.includes('new float[]{0.14f, 0.36f, 0.18f, 0.32f}'));
  assert.ok(report.includes('new float[]{0.30f, 0.25f, 0.45f}'));
  assert.ok(report.includes('cell.setBreakStrategy(android.text.Layout.BREAK_STRATEGY_SIMPLE)'));
  assert.ok(report.includes('cell.setHyphenationFrequency(android.text.Layout.HYPHENATION_FREQUENCY_NONE)'));
  assert.doesNotMatch(report, /cellParams\\.setMargins\\(dp\\(1\\)/,
    'Screen table cells no longer have individual margins that create boxed gaps.');
});

test('Marriage Matching PDF uses the same A4 print width without changing included report results', async () => {
  const screen = await read(javaDir + 'MarriageMatchingScreen.java');
  const exporter = await read(javaDir + 'NativePdfExport.java');
  const activity = await read(javaDir + 'NativeHoroscopeActivity.java');
  const start = screen.indexOf('private void writePdf(Uri destination, Boolean brideSide)');
  const end = screen.indexOf('// ------------------------------------------------------------------ helpers', start);
  assert.ok(start >= 0 && end > start);
  const writer = screen.slice(start, end);

  assert.ok(writer.includes('NativePdfExport.write(activity, exportHost, temporary,'));
  assert.doesNotMatch(writer, /host\.getWidth\(\)|widthPixels|int width =/,
    'Marriage Matching PDF must not inherit the phone screen width.');
  assert.ok(exporter.includes('a4PrintLayoutWidthPx(Context context)'));
  assert.ok(exporter.includes('layout(exportHost, sourceWidth)'));
  assert.ok(exporter.includes('(PAGE_WIDTH - (MARGIN * 2f)) * PDF_LAYOUT_DPI / 72f'));
  assert.ok(writer.includes('exportReport.render(lastResult, english, true, includeSelectedLife, partner)'));
  assert.ok(writer.includes('exportReport.fillLife(true, lastBrideLife, null)'));
  assert.ok(writer.includes('exportReport.fillLife(false, lastGroomLife, null)'),
    'Basic, Advanced and selected partner Life Results remain in the PDF.');
});
