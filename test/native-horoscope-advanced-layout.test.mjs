import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildVargas, planetRelations } from '../public/horoscope/offline/astro_advanced.browser.mjs';

const reportPath = new URL(
  '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java',
  import.meta.url
);
const source = readFileSync(reportPath, 'utf8');

test('native Advanced Analysis ends at the requested 13 Chart Analysis categories', () => {
  assert.ok(source.includes('13. ஆயுள் கணக்கீடுகள் & காலச் சாளரங்கள்'));
  assert.ok(!source.includes('14. Additional Calculations & Guidance'));
  assert.ok(!source.includes('14. துணைக் கணக்கீடுகள்'));
  assert.ok(!source.includes('Remedial Measures'));
  assert.ok(!source.includes('பரிகார நடவடிக்கைகள்'));
});

test('Sodhya Pinda base totals are rendered only once', () => {
  assert.equal(source.split('planetPindas').length - 1, 1);
  assert.ok(source.includes('Sodhya Pinda Event-Timing References'));
  assert.ok(source.includes('sodhyaPindaEventTiming'));
});

test('Ayurdaya section renders calculated pair, Rudra, Trishoola and Maheshwara payloads', () => {
  assert.ok(source.includes('longevity.optJSONArray("pairs")'));
  assert.ok(source.includes('special.optJSONArray("trishoola")'));
  assert.ok(source.includes('special.optJSONObject("maheswara")'));
  assert.ok(!source.includes('combinedCategory'));
});

test('the full Niryaana Shoola schedule is not repeated in Chart Analysis', () => {
  assert.ok(source.includes('complete Niryaana Shoola Dasa sequence remains only in section II'));
  assert.ok(source.includes('"niryaanaShoola", "நிர்யாண சூல தசை", "Niryaana Shoola Dasa"'));
  assert.ok(!source.includes('addAyurdayaWindows'));
  assert.ok(!source.includes('addTimingRows'));
});

test('each available Dasa exposes current and next periods from its existing dates', () => {
  assert.ok(source.includes('Period Status'));
  assert.ok(source.includes('isCurrentPeriod(start, end, today)'));
  assert.ok(source.includes('private String utcToday()'));
  assert.ok(source.includes('optJSONArray("antardasas")'));
  assert.ok(source.includes('Current / Next Bhukti – Antaram'));
});

test('divisional chart UI continues to render the selected Varga only', () => {
  assert.ok(source.includes('selectedHost.removeAllViews();'));
  assert.ok(source.includes('renderVarga(selectedHost, vargas.optJSONObject(position));'));
});


test('Native Prediction report groups all 43 areas into the requested 11 categories', async () => {
  const renderer = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopePredictionReport.java',
    import.meta.url
  ), 'utf8');
  const ids = [
    'career', 'jobchange', 'govjob', 'business', 'tech', 'medprof', 'teaching', 'arts', 'skills',
    'finance', 'invest', 'expense', 'debt',
    'agri', 'property', 'vehicle', 'inherit',
    'marriage', 'spouse', 'love',
    'family', 'parents', 'father', 'mother', 'siblings', 'friends',
    'children', 'education', 'highered', 'exams',
    'health', 'mind', 'personality', 'travel', 'foreign',
    'status', 'fortune', 'spiritual', 'politics', 'turning', 'legal', 'doshas', 'later'
  ];
  assert.equal(ids.length, 43);
  for (const id of ids) assert.ok(renderer.includes('"' + id + '"'), 'Missing native area ' + id);
  assert.equal((renderer.match(/new Category\(/g) || []).length, 11);
  assert.ok(renderer.includes('body.setVisibility(pdfLayout ? View.VISIBLE : View.GONE)'));
  assert.ok(renderer.includes('trigger.setOnClickListener'));
  assert.ok(renderer.includes('Calculation Evidence'));
  assert.ok(renderer.includes('area.optJSONArray("sections")'));
  assert.ok(renderer.includes('Deque<Runnable> backStack'));
  assert.ok(renderer.includes('boolean handleBackPressed()'));
  assert.ok(renderer.includes('private void showMainMenu('));
  assert.ok(renderer.includes('private void showCategory('));
  assert.ok(renderer.includes('private void showAreaDetail('));
  assert.ok(renderer.includes('backStack.push(() -> showCategory(category, predictions))'));
  assert.ok(renderer.includes('host.addView(navigationHost, matchWrap())'));
  assert.ok(!renderer.includes('host.removeAllViews()'),
    'Prediction must not clear Basic/Advanced sections already rendered in the report');
  assert.ok(!renderer.includes('addBackButton'));
  const report = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java',
    import.meta.url
  ), 'utf8');
  const advanced = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java',
    import.meta.url
  ), 'utf8');
  assert.ok(report.includes('predictionReport.handleBackPressed()'));
  assert.ok(advanced.includes('NativeUi.addCreamTitleBox(renderTarget, context'));
  assert.ok(advanced.includes('"மேம்பட்ட ஜோதிடப் பகுப்பாய்வு", "Advanced Astrology Analysis"'));
});

test('Native Horoscope requests Predictions on demand and waits before PDF export', async () => {
  const activity = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java',
    import.meta.url
  ), 'utf8');
  const runtime = readFileSync(new URL(
    '../smvnative/src/main/java/in/smvastroservices/nativeengine/SmvNativeCalculationRuntime.java',
    import.meta.url
  ), 'utf8');
  assert.ok(activity.includes('if (selectedHoroscopeTier >= 2) ensurePredictions();'));
  assert.ok(activity.includes('runtime.predictAll(chart, options)'));
  assert.ok(activity.includes('targetResult.put("predictions", predictions)'));
  assert.ok(activity.includes('predictionCalculationBusy'));
  assert.ok(activity.includes('Download the PDF after all 43 predictions are ready.'));
  assert.ok(runtime.includes('CompletableFuture<JSONObject> predictAll(JSONObject chart, JSONObject options)'));
  assert.ok(runtime.includes('SMVNativeHoroscope.predictAll'));
});


test('Advanced Analysis uses the Android system Back key for nested report navigation', async () => {
  const report = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java',
    import.meta.url
  ), 'utf8');
  const horoscopeReport = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java',
    import.meta.url
  ), 'utf8');
  const activity = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java',
    import.meta.url
  ), 'utf8');
  assert.ok(report.includes('Deque<Runnable> backStack'));
  assert.ok(report.includes('boolean handleBackPressed()'));
  assert.ok(report.includes('backStack.push(() -> showMainMenu'));
  assert.ok(report.includes('backStack.push(() -> showSubSectionMenu'));
  assert.ok(report.includes('heading(section.title)'));
  assert.ok(report.includes('heading(sub.title)'));
  assert.ok(!report.includes('addBackButton'));
  assert.ok(!report.includes('‹ Main headings'));
  assert.ok(horoscopeReport.includes('advancedReport.handleBackPressed()'));
  assert.ok(activity.includes('report.handleBackPressed()'));
});


test('Basic Horoscope omits Shadbala and Bhava Bala while Advanced Analysis retains both', async () => {
  const basic = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java',
    import.meta.url
  ), 'utf8');
  assert.ok(!basic.includes('shadbala(chart);'));
  assert.ok(!basic.includes('bhavaBala(chart);'));
  const advanced = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java',
    import.meta.url
  ), 'utf8');
  assert.ok(advanced.includes('addShadbala(card, chart.optJSONArray("planets"))'));
  assert.ok(advanced.includes('addBhavaBala(card, chart.optJSONObject("bhavaBala"))'));
});

test('all 16 Native Vargas include the transformed Lagna and planet nakshatra pada data', () => {
  const chart = {
    lagna: {longitude: 45.25},
    planets: [
      {name: 'சூரியன்', longitude: 12.5, degree: '12°30′', nakshatra: 'Ashwini', pada: 1},
      {name: 'சந்திரன்', longitude: 88.25, degree: '28°15′', nakshatra: 'Punarvasu', pada: 3}
    ]
  };
  const vargas = buildVargas(chart, 'en');
  assert.equal(vargas.length, 16);
  assert.equal(vargas[0].division, 'D-1');
  assert.equal(vargas[8].division, 'D-16');
  for (const varga of vargas) {
    assert.ok(varga.lagna, varga.division + ' contains an Ascendant');
    assert.ok(varga.lagna.rasi);
    assert.ok(varga.lagna.degree);
    assert.ok(varga.lagna.nakshatra);
    assert.ok(varga.lagna.pada >= 1 && varga.lagna.pada <= 4);
    assert.equal(varga.planets.length, 2);
    for (const planet of varga.planets) {
      assert.ok(planet.degree);
      assert.ok(planet.nakshatra);
      assert.ok(planet.pada >= 1 && planet.pada <= 4);
    }
  }
});

test('planetary relationships expose 9x9 temporary, permanent and Panchadha source rows', () => {
  const names = ['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி','ராகு','கேது'];
  const chart = {
    planets: names.map((name, index) => ({name, longitude: index * 37.5}))
  };
  const result = planetRelations(chart, 'en');
  assert.deepEqual(result.planets, names);
  assert.equal(result.rows.length, 9 * 8);
  assert.match(result.nodeConvention, /Rahu = Saturn-like; Ketu = Mars-like/);
  const at = (from, to) => result.rows.find(row => row.from === from && row.to === to);
  assert.equal(at('ராகு', 'சூரியன்').natural, at('சனி', 'சூரியன்').natural,
    'Rahu uses the explicitly labelled Saturn analogy');
  assert.equal(at('கேது', 'சூரியன்').natural, at('செவ்வாய்', 'சூரியன்').natural,
    'Ketu uses the explicitly labelled Mars analogy');
  assert.ok(['friend','enemy'].includes(at('ராகு', 'கேது').temporary),
    'temporary relationships use the actual nine-graha sign positions');
  assert.ok(['adhimitra','mitra','sama','satru','adhisatru'].includes(at('ராகு', 'கேது').compound));
});

test('Native Advanced Analysis renders Avastha arrays, SAV Rasi chart and three 9x9 relationship matrices', () => {
  assert.ok(source.includes('optJSONArray("activity")'));
  assert.ok(source.includes('Activity State — Planet-wise Table'));
  assert.ok(source.includes('Activity State — Calculation Details'));
  assert.ok(!source.includes('String.valueOf(avasthaExtra.opt("activity"))'),
    'The complete Activity JSON array must not be printed as raw text.');
  assert.ok(source.includes('addSarvaChart(card, av == null ? null : av.optJSONArray("sarva"))'));
  assert.ok(source.includes('chart.setChart(chartStyle, -1, title("சர்வாஷ்டக வர்க்கம்", "Sarvashtakavarga")'));
  assert.ok(source.includes('Temporary Friendship / Enmity — 9 × 9'));
  assert.ok(source.includes('Permanent (Natural) Friendship / Enmity — 9 × 9'));
  assert.ok(source.includes('Panchadha Maitri — 9 × 9'));
  assert.ok(source.includes('addRelationshipMatrix(card, planets, rows, "temporary")'));
  assert.ok(source.includes('addRelationshipMatrix(card, planets, rows, "natural")'));
  assert.ok(source.includes('addRelationshipMatrix(card, planets, rows, "compound")'));
});

test('Kota and Sudarshana visuals gain legends while Sarvatobhadra remains on its existing view', async () => {
  const base = '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/';
  const kota = readFileSync(new URL(base + 'KotaChakraView.java', import.meta.url), 'utf8');
  const sudarshana = readFileSync(new URL(base + 'SudarshanaChakraView.java', import.meta.url), 'utf8');
  const sarvatobhadra = readFileSync(new URL(base + 'SarvatobhadraChakraView.java', import.meta.url), 'utf8');
  assert.ok(kota.includes('drawZoneLegend'));
  assert.ok(kota.includes('ஸ்தம்பம்') && kota.includes('துர்காந்தரம்'));
  assert.ok(sudarshana.includes('Three-ring Sudarshana Chakra'));
  assert.ok(sudarshana.includes('canvas.drawCircle(cx, cy'));
  assert.ok(source.includes('new SarvatobhadraChakraView(context)'));
  assert.ok(sarvatobhadra.includes('81-cell Sarvatobhadra Chakra'));
});
