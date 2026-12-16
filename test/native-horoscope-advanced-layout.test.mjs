import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildVargas, planetRelations } from '../public/horoscope/offline/astro_advanced.browser.mjs';
import { calculateNumerology } from '../public/horoscope/offline/numerology.browser.mjs';
import { buildAdditionalReferences } from '../public/horoscope/offline/advanced-reference.browser.mjs';
import { buildAdvancedTransitDetails } from '../public/horoscope/offline/advanced-transit-details.browser.mjs';
import { buildBhavaSpecialFeatures } from '../public/horoscope/offline/bhava-special-features.browser.mjs';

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
  assert.ok(source.includes('longevity.optString("combinedCategory", "")'));
  assert.ok(source.includes('ayurdayaCategoryLabel(selectedCategory)'),
    'The selected category must be shown as a customer-facing label, not as a raw JSON field.');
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
  const languageGuard = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/LanguageGuard.java',
    import.meta.url
  ), 'utf8');
  assert.ok(advanced.includes('LanguageGuard.title(renderTarget, context,'));
  assert.ok(advanced.includes('"மேம்பட்ட ஜோதிட பகுப்பாய்வு", "Advanced Astrology Analysis"'));
  // The wrapper must preserve the existing cream title box while hiding only
  // the unselected language, rather than replacing the established styling.
  assert.ok(languageGuard.includes('NativeUi.addCreamTitleBox(parent, context, ta, english)'));
  assert.ok(languageGuard.includes('box.getChildAt(en ? 0 : 1).setVisibility(View.GONE)'));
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
  assert.ok(source.includes('title("தற்காலிக நட்பு", "Temporary Friendship")'));
  assert.ok(source.includes('title("நிரந்தர நட்பு", "Permanent Friendship")'));
  assert.ok(source.includes('title("பஞ்சாத நட்பு", "Panchadha Friendship")'));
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


test('Prastara Ashtakavarga is a single planet-selectable table, not seven repeated sections', () => {
  assert.ok(source.includes('addPrastaraTables(card, av == null ? null : av.optJSONArray("bhinna"))'));
  assert.ok(source.includes('Spinner selector = new Spinner(context)'));
  assert.ok(source.includes('renderPrastaraPlanetTable(selectedTable, item)'));
  assert.ok(source.includes('selectedTable.removeAllViews()'));
  assert.ok(!source.includes('addSubTitle(card, HoroscopeText.word(item.optString("planet"), en))'));
});

test('all Advanced Analysis heading levels are displayed in bordered boxes', () => {
  assert.ok(source.includes('private void styleHeadingBox(TextView view, int level)'));
  assert.ok(source.includes('private GradientDrawable boxBackground'));
  assert.ok(source.includes('styleHeadingBox(view, 1)'));
  assert.ok(source.includes('styleHeadingBox((TextView) item.getChildAt(0), 2)'));
  assert.ok(source.includes('view.setBackground(boxBackground(0xFFFFF8E9, 0xFFE1CFAE, 8))'));
});

test('Website additional Advanced Analysis payload is rendered in a dedicated fifth Native category', () => {
  assert.ok(source.includes('showCategory("additional", advanced, chart, phase4)'));
  assert.ok(source.includes('else if ("additional".equals(key)) additionalAnalysis(advanced, chart)'));
  for (const heading of [
    '14. பரிகார வழிகாட்டல்',
    '15. எண் கணிதப் பகுப்பாய்வு',
    '16. தினசரி மந்திரங்கள்',
    '17. அதிதேவதைகள்',
    '18. தெய்வச் சுட்டுகள்',
    '19. அவகஹடா நட்சத்திர விவரங்கள்'
  ]) assert.ok(source.includes(heading), 'Missing additional section ' + heading);
});

test('shared SMV Numerology keeps the existing Website calculation rules', () => {
  const result = calculateNumerology('RAJA', '1985-07-24');
  assert.ok(result);
  assert.equal(result.body, 6);
  assert.equal(result.life, 9);
  assert.equal(result.nameTotal, 5);
  assert.equal(result.nameNumber, 5);
  assert.equal(result.profile.length, 5);
  assert.ok(result.source.includes('Numerology.pdf'));
});

test('shared Website reference payload includes mantras and Adhidevata reference groups', () => {
  const chart = {
    lagna: {longitude: 45.25},
    planets: [
      {name:'சூரியன்',longitude:12.5,strength6:{totalVirupa:90}},
      {name:'சந்திரன்',longitude:88.25,strength6:{totalVirupa:80}},
      {name:'செவ்வாய்',longitude:153.1,strength6:{totalVirupa:70}},
      {name:'புதன்',longitude:211.8,strength6:{totalVirupa:75}},
      {name:'குரு',longitude:260.2,strength6:{totalVirupa:85}},
      {name:'சுக்கிரன்',longitude:312.4,strength6:{totalVirupa:65}},
      {name:'சனி',longitude:341.8,strength6:{totalVirupa:60}},
      {name:'ராகு',longitude:22.4,strength6:{totalVirupa:40}},
      {name:'கேது',longitude:202.4,strength6:{totalVirupa:40}}
    ]
  };
  const references = buildAdditionalReferences(chart, {
    vargas: buildVargas(chart, 'ta'),
    phase2: {
      karakamsha: 'சிம்மம்',
      charaKarakas: [
        {karaka:'Atmakaraka',planet:'சூரியன்'},
        {karaka:'Amatyakaraka',planet:'சந்திரன்'},
        {karaka:'Bhratrukaraka',planet:'செவ்வாய்'}
      ]
    }
  }, 'ta');
  assert.equal(references.dailyMantras.length, 11);
  assert.equal(references.adhidevatas.nakshatras.length, 27);
  assert.equal(references.adhidevatas.shuklaTithis.length, 15);
  assert.equal(references.adhidevatas.krishnaTithis.length, 15);
  assert.equal(references.adhidevatas.yogas.length, 27);
  assert.equal(references.adhidevatas.karanas.length, 11);
  assert.ok(references.deities.some(row => row.type === 'இஷ்ட தெய்வச் சுட்டு'));
  assert.ok(references.deities.some(row => row.type === 'குல தெய்வச் சுட்டு'));
});

test('shared advanced transit calculations include natal contacts, D9, Sahams, Vedha, Tara and Latta', () => {
  const natal = {
    lagna: {longitude:45},
    planets:[
      {name:'சூரியன்',longitude:10,nakshatra:'Ashwini'},
      {name:'சந்திரன்',longitude:25,nakshatra:'Bharani'},
      {name:'செவ்வாய்',longitude:80,nakshatra:'Ardra'},
      {name:'புதன்',longitude:110,nakshatra:'Ashlesha'},
      {name:'குரு',longitude:150,nakshatra:'Purva Phalguni'},
      {name:'சுக்கிரன்',longitude:190,nakshatra:'Swati'},
      {name:'சனி',longitude:230,nakshatra:'Jyeshtha'},
      {name:'ராகு',longitude:270,nakshatra:'Shravana'},
      {name:'கேது',longitude:90,nakshatra:'Punarvasu'}
    ],
    sahams:{items:[{name:'Fortune',longitude:11,rasi:'Aries'}]}
  };
  const transit = {planets:[
    {name:'சூரியன்',longitude:11,rasi:'மேஷம்',nakshatra:'Ashwini',retrograde:false},
    {name:'சந்திரன்',longitude:40,rasi:'ரிஷபம்',nakshatra:'Krittika',retrograde:false},
    {name:'செவ்வாய்',longitude:82,rasi:'மிதுனம்',nakshatra:'Ardra',retrograde:false},
    {name:'புதன்',longitude:115,rasi:'கடகம்',nakshatra:'Ashlesha',retrograde:true},
    {name:'குரு',longitude:155,rasi:'கன்னி',nakshatra:'Purva Phalguni',retrograde:false},
    {name:'சுக்கிரன்',longitude:195,rasi:'துலாம்',nakshatra:'Swati',retrograde:false},
    {name:'சனி',longitude:235,rasi:'விருச்சிகம்',nakshatra:'Jyeshtha',retrograde:true},
    {name:'ராகு',longitude:275,rasi:'மகரம்',nakshatra:'Shravana',retrograde:true},
    {name:'கேது',longitude:95,rasi:'கடகம்',nakshatra:'Punarvasu',retrograde:true}
  ]};
  const details = buildAdvancedTransitDetails(natal, transit, 'ta', natal.sahams.items);
  assert.equal(details.transitsFromJanmaRasi.length, 9);
  assert.equal(details.transitsFromNatalLagna.length, 9);
  assert.ok(details.transitNatalContacts.some(row => row.transitPlanet === 'சூரியன்'));
  assert.equal(details.d9Activations.length, 9);
  assert.ok(details.sahamContacts.some(row => row.saham === 'Fortune'));
  assert.equal(details.murthis.length, 9);
  assert.ok(details.vedha.length > 0);
  assert.equal(details.specialNakshatras.length, 11);
  assert.ok(details.nakshatraAspects.length > 0);
  assert.ok(details.latta.some(row => row.planet === 'ராகு'));
  assert.ok(details.bodyParts.length > 0);
});

test('Sudarshana planet labels and sign numbers are fitted and clipped to each ring sector', async () => {
  const view = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/SudarshanaChakraView.java',
    import.meta.url
  ), 'utf8');
  assert.ok(view.includes('annularSector(cx, cy, radius, innerRadius, start, 30f)'));
  assert.ok(view.includes('canvas.clipPath(wedge)'));
  assert.ok(view.includes('drawFittedText(canvas, rasiNumbers[r][h]'));
  assert.ok(view.includes('drawFittedText(canvas, labels'));
  assert.ok(view.includes('paint.measureText(text)'));
  assert.ok(view.includes('numberRadius = innerRadius + band * 0.68f'));
  assert.ok(view.includes('planetRadius = innerRadius + band * 0.31f'));
});

test('detailed transit analysis is supplied by one shared Website/Native module', () => {
  const engine = readFileSync(new URL(
    '../public/horoscope/offline/offline-engine.mjs', import.meta.url
  ), 'utf8');
  const website = readFileSync(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const module = readFileSync(new URL('../public/horoscope/offline/advanced-transit-details.browser.mjs', import.meta.url), 'utf8');
  assert.ok(engine.includes('buildAdvancedTransitDetails(chart,tr,lang'));
  assert.ok(engine.includes('adv.transitDetails='));
  assert.ok(website.includes('renderSharedAdvancedTransitAnalysis'));
  assert.ok(website.includes("import('./offline/advanced-transit-details.browser.mjs"));
  assert.ok(module.includes('export function buildAdvancedTransitDetails'));
  assert.ok(module.includes('transitNatalContacts'));
  assert.ok(module.includes('d9Activations'));
  assert.ok(module.includes('sahamContacts'));
  assert.ok(module.includes('murthis'));
  assert.ok(module.includes('vedha'));
  assert.ok(module.includes('nakshatraAspects'));
  assert.ok(module.includes('latta'));
});


test('Bhava Special Features reuse the shared Website calculation and emit all 12 rows', () => {
  const chart = {
    lagna:{longitude:45},
    planets:[
      {name:'Sun',longitude:12.5,rasi:'Aries',navamsa:{rasi:'Aries'},eclipticLatitude:0.4},
      {name:'Moon',longitude:88.25,rasi:'Gemini',navamsa:{rasi:'Gemini'},eclipticLatitude:-0.4},
      {name:'Mars',longitude:153.1,rasi:'Virgo',navamsa:{rasi:'Pisces'},eclipticLatitude:0.1},
      {name:'Mercury',longitude:211.8,rasi:'Scorpio',navamsa:{rasi:'Cancer'},eclipticLatitude:-0.1},
      {name:'Jupiter',longitude:260.2,rasi:'Sagittarius',navamsa:{rasi:'Leo'},eclipticLatitude:0.1},
      {name:'Venus',longitude:312.4,rasi:'Aquarius',navamsa:{rasi:'Aquarius'},eclipticLatitude:0.2},
      {name:'Saturn',longitude:341.8,rasi:'Pisces',navamsa:{rasi:'Taurus'},eclipticLatitude:-0.2},
      {name:'Rahu',longitude:22.4,rasi:'Aries',navamsa:{rasi:'Virgo'}},
      {name:'Ketu',longitude:202.4,rasi:'Libra',navamsa:{rasi:'Pisces'}}
    ]
  };
  const result = buildBhavaSpecialFeatures(chart, {tithi:{number:9}}, 'ta');
  assert.equal(result.rows.length, 12);
  const names = result.rows.map(row => row.feature);
  for (const name of [
    'புஷ்கர நவாம்சம்','வர்க்கோத்தமம்','கிரக யுத்தம் / யுதி',
    'யோகி','சஹ யோகி','அவ யோகி','சந்தான திதி','தான திதி',
    'கர்ம திதி','திதி சூன்யம்','முடக்கு ராசி','முடக்கு நட்சத்திரம்'
  ]) assert.ok(names.includes(name), 'Missing Bhava feature ' + name);
  assert.equal(result.tithiNumber, 9);
  assert.ok(result.method.includes('Website'));
});

test('Bhava Special Features calculation is shared by Website and Native payload', () => {
  const engine = readFileSync(new URL('../public/horoscope/offline/offline-engine.mjs', import.meta.url), 'utf8');
  const website = readFileSync(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');
  const native = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java',
    import.meta.url
  ), 'utf8');
  assert.ok(engine.includes("import('./bhava-special-features.browser.mjs?v=20261215-bhava-v1')"));
  assert.ok(engine.includes('adv.bhavaSpecialFeatures=buildBhavaSpecialFeatures(chart,birthPanchang,lang)'));
  assert.ok(website.includes("import('./offline/bhava-special-features.browser.mjs?v=20261215-bhava-v1')"));
  assert.ok(website.includes('await mountBhavaSpecialFeatures'));
  assert.ok(native.includes('bhavaFeatures.optJSONArray("rows")'));
});


test('Advanced results begin with only the two requested main headings and open independent report screens', () => {
  const report = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java',
    import.meta.url
  ), 'utf8');
  assert.ok(report.includes('showReportNavigation();'));
  assert.ok(report.includes('t("மேம்பட்ட ஜோதிட பகுப்பாய்வு", "Advanced Astrology Analysis")'));
  assert.ok(report.includes('t("விரிவான ஜாதக பலன்கள்", "Detailed Horoscope Predictions")'));
  assert.ok(report.includes('openAdvancedReport()'));
  assert.ok(report.includes('openPredictionReport()'));
  assert.ok(report.includes('reportNavigationHost.removeAllViews()'));
  assert.ok(report.includes('showReportNavigation();\n            return true;'));
  assert.ok(report.includes('if (reportIsFullScreen) {\n                exitStandaloneReportScreen();\n                return true;'),
    'Android system Back at the report root must return directly to Horoscope Results');
  const prediction = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopePredictionReport.java',
    import.meta.url
  ), 'utf8');
  assert.ok(!prediction.includes('V. விரிவான ஜாதகப் பலன்கள்'));
  assert.ok(!prediction.includes('V. Detailed Horoscope Predictions'));
});

test('Advanced section headings omit 1–19 prefixes and do not invent an Overview heading', () => {
  const advanced = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java',
    import.meta.url
  ), 'utf8');
  assert.ok(advanced.includes('if (!pdfLayout && ("chart".equals(activeCategoryKey) || "additional".equals(activeCategoryKey)))'));
  assert.ok(advanced.includes('displayName = displayName.replaceFirst("^\\\\s*\\\\d{1,2}\\\\.\\\\s*", "")'));
  assert.ok(advanced.includes('LinearLayout unheadedContent'));
  assert.ok(advanced.includes('extractSubSections(ReportSection section)'));
  assert.ok(advanced.includes('navigationHost.addView(section.unheadedContent, matchWrap())'));
  assert.ok(!advanced.includes('title("முன்னுரை", "Overview")'));
  assert.ok(!advanced.includes('title("விவரங்களைத் திறக்கவும்", "Tap to view details")'));
  assert.ok(advanced.includes('section.card.addView(section.unheadedContent, matchWrap())'));
});

test('Prastara heading is the single Tamil-English PAV label; no Select Planet subheading remains', () => {
  const advanced = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java',
    import.meta.url
  ), 'utf8');
  assert.ok(advanced.includes('title("பிராஸ்தர அஷ்டக வர்க்கம் (PAV)", "Prastara Ashtakavarga (PAV)")'));
  assert.ok(!advanced.includes('கிரகத்தைத் தேர்ந்தெடுக்கவும்'));
  assert.ok(!advanced.includes('"Select Planet"'));
});

test('Sudarshana planet labels use the exact angular midpoint of each 30-degree wedge', () => {
  const view = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/SudarshanaChakraView.java',
    import.meta.url
  ), 'utf8');
  assert.ok(view.includes('Math.toRadians(sectorCenterDegrees(h))'));
  assert.ok(view.includes('static float sectorCenterDegrees(int sectorIndex)'));
  assert.ok(view.includes('return -105f + sectorIndex * 30f + 15f;'));
  assert.ok(!view.includes('Math.toRadians(-90 + h * 30 + 15)'));
  for (let h = 0; h < 12; h++) {
    const sectorStart = -105 + h * 30;
    const sectorCenter = -105 + h * 30 + 15;
    assert.equal(sectorCenter, sectorStart + 15);
    assert.notEqual(sectorCenter, sectorStart + 30,
      'Sector ' + h + ' must not put its text on the next divider');
  }
  assert.ok(view.includes('float originalTextSize = paint.getTextSize()'));
  assert.ok(view.includes('paint.setTextSize(originalTextSize)'));
});



test('Planetary relationship matrices use the requested Tamil and English names', () => {
  assert.ok(source.includes('title("தற்காலிக நட்பு", "Temporary Friendship")'));
  assert.ok(source.includes('title("நிரந்தர நட்பு", "Permanent Friendship")'));
  assert.ok(source.includes('title("பஞ்சாத நட்பு", "Panchadha Friendship")'));
  assert.ok(source.includes('addRelationshipMatrix(card, planets, rows, "temporary")'));
  assert.ok(source.includes('addRelationshipMatrix(card, planets, rows, "natural")'));
  assert.ok(source.includes('addRelationshipMatrix(card, planets, rows, "compound")'));
});

test('Varga selector is shown without an invented subheading and with spacing', () => {
  assert.ok(source.includes('title("5. வர்க்கக் கட்டங்கள்", "5. Divisional Charts")'));
  assert.ok(!source.includes('16 வர்க்கங்கள்'));
  assert.ok(!source.includes('16 Vargas'));
  assert.ok(!source.includes('Select a divisional chart from the list'));
  assert.ok(!source.includes('பட்டியலில் வர்க்கத்தைத் தேர்ந்தெடுக்கவும்'));
  assert.ok(source.includes('chooserParams.bottomMargin = NativeUi.dpValue(context, 8)'));
  assert.ok(source.includes('selectedParams.topMargin = NativeUi.dpValue(context, 8)'));
  assert.ok(source.includes('selectorParams.bottomMargin = NativeUi.dpValue(context, 8)'));
  assert.ok(source.includes('selectedTableParams.topMargin = NativeUi.dpValue(context, 8)'));
});

test('Bhinnashtakavarga retains each row total and adds the seven-graha bottom totals', () => {
  assert.ok(source.includes('line[13] = String.valueOf(rowTotal)'));
  assert.ok(source.includes('if (planetRows == 7)'));
  assert.ok(source.includes('title("மொத்தம் (7 கிரகங்கள்)", "Total (7 planets)")'));
  assert.ok(source.includes('totals[13] = String.valueOf(grandTotal)'));
  assert.ok(source.includes('signTotals[j] += bindu'));
});

test('Kakshya degree is displayed as degree:minute:second, not decimal', () => {
  assert.ok(source.includes('addKakshyaTable(card, kakshya == null ? null : kakshya.optJSONArray("items"))'));
  assert.ok(source.includes('formatKakshyaDms(item.opt("degree"))'));
  assert.ok(source.includes('String.format(java.util.Locale.US, "%02d:%02d:%02d", degrees, minutes, seconds)'));
});

test('Numerology is rendered as one table rather than multiple sub-sub headings', () => {
  const begin = source.indexOf('15. Numerology Analysis');
  const end = source.indexOf('16. Daily Mantras', begin);
  assert.ok(begin >= 0 && end > begin);
  const numerology = source.slice(begin, end);
  assert.ok(numerology.includes('List<String[]> numberRows'));
  assert.ok(numerology.includes('addTable(card, numberRows)'));
  assert.ok(!numerology.includes('addSubTitle(card'));
});

test('Tamil Avastha results do not mix English-only source commentary', () => {
  assert.ok(source.includes('localizedAvasthaValue(field, text)'));
  for (const tamil of ['பால','குமார','யுவ','விருத்த','மிருத','உச்சம்','சுய ராசி',
    'ஜாக்ரித — விழிப்பு','ஸ்வப்ன — கனவு','சுஷுப்த — உறக்க நிலை; மிகக் குறைந்த பலன்','தீப்த — ஒளிமை',
    'சாந்த — அமைதி','துக்கித — துயரம்','சேஷ்டை','திருஷ்டி','விசேஷ்டை']) {
    assert.ok(source.includes(tamil), 'Missing Tamil Avastha label: ' + tamil);
  }
  assert.ok(source.includes('if (en) {\n            addItemsTable(card, activityRows'));
  assert.ok(source.includes('இந்தப் பாரம்பரிய பலன் விளக்கங்கள் தமிழாக்கத்திற்கான ஆய்வில் உள்ளன'));
});

test('Daily Mantra column identifies the Roman mantra text as Sanskrit transliteration', () => {
  assert.ok(source.includes('title("சமஸ்கிருத மந்திர உரை", "Sanskrit Mantra Text")'));
});

test('Website curated C.G. Rajan, B.V. Raman and PVR Ayurdaya results are represented in Native', () => {
  const engine = readFileSync(new URL('../public/horoscope/native-horoscope-engine.mjs', import.meta.url), 'utf8');
  const cg = readFileSync(new URL('../public/horoscope/offline/cg-rajan-ayurdaya-pinda.browser.mjs', import.meta.url), 'utf8');
  const bv = readFileSync(new URL('../public/horoscope/offline/bv-raman-ayurdaya-report.browser.mjs', import.meta.url), 'utf8');
  const bvCore = readFileSync(new URL('../public/horoscope/offline/bv-raman-hpa-ayurdaya-combined.browser.mjs', import.meta.url), 'utf8');
  assert.ok(engine.includes("from './offline/cg-rajan-ayurdaya-pinda.browser.mjs'"));
  assert.ok(engine.includes("from './offline/bv-raman-ayurdaya-report.browser.mjs'"));
  assert.ok(engine.includes('cgRajanCompareGrahas(source)'));
  assert.ok(engine.includes('cgRajanSelectAyurdayaMethod(source)'));
  assert.ok(engine.includes('bvRamanAyurdayaResearchResult({'));
  assert.ok(cg.includes('Customer-visible single-method Ayurdaya arithmetic'));
  assert.ok(cg.includes('export function cgRajanAyurdayaReportHtml'));
  assert.ok(bv.includes('export function bvRamanAyurdayaReportHtml'));
  assert.ok(bvCore.includes('customerDisplayAllowed: false'),
    'The underlying B.V. Raman research engine must withhold customer-facing lifespan output.');
  assert.ok(bv.includes('RULE_LABELS_TA[rule.id]'));
  assert.ok(source.includes('addCGRajanAyurdaya(card, cgRajan)'));
  assert.ok(source.includes('addBVRamanAyurdaya(card, bvRaman)'));
  assert.ok(source.includes('addPvrAyurdayaResearch(card, phase4)'));
  for (const field of ['rasiPinda','grahaPinda','sodyaPinda','unroundedNetLunarYears',
    'netLunarYears','solarYearsCandidate','categoryTamil','titleTamil']) {
    assert.ok(source.includes(field), 'Missing curated B.V. Raman output field: ' + field);
  }
  assert.ok(!source.includes('numericBandCandidate'));
  assert.ok(!source.includes('crossCheckStatus'));
  assert.ok(!source.includes('customerDisplayAllowed'));
  assert.ok(source.includes('does not establish actual lifespan or predict the time of death'));
});

test('Native Ayurdaya includes the full Website Chart-based Longevity panel and real Saturn/Jupiter Sodhya transit windows', () => {
  const engine = readFileSync(new URL('../public/horoscope/native-horoscope-engine.mjs', import.meta.url), 'utf8');
  const pvr = readFileSync(new URL('../public/horoscope/offline/pvr-longevity-sodhya-timing.browser.mjs', import.meta.url), 'utf8');
  const dasa = readFileSync(new URL('../public/horoscope/offline/dasa_engine.browser.mjs', import.meta.url), 'utf8');
  const java = readFileSync(new URL('../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeAdvancedReport.java', import.meta.url), 'utf8');
  const website = readFileSync(new URL('../public/horoscope/horoscope.js', import.meta.url), 'utf8');

  for (const label of [
    'Chart-based Longevity Calculation',
    'Method of Three Pairs — Longevity Category',
    'Selected longevity category',
    'Paramaayush table value',
    'Eighth Lord Method — Cross-check',
    'Dasa Timing Windows by Longevity Category',
    'Niryaana Shoola Periods Matching Trishoola Signs',
    'Ashtakavarga Ayurdaya — Sodhya Pinda Event-Timing References',
    'Saturn transit windows (IST)',
    'Jupiter transit windows (IST)'
  ]) {
    assert.ok(source.includes(label), 'Missing Native Chart-based Longevity section: ' + label);
  }

  assert.ok(engine.includes("import {calculateSodhyaPindaTransitWindows} from './offline/pvr-longevity-sodhya-timing.browser.mjs'"));
  assert.ok(engine.includes('result.phase4?.pvrResearch?.sodhyaPindaEventTiming'));
  assert.ok(engine.includes('await calculateSodhyaPindaTransitWindows('));
  assert.ok(engine.includes('const transitOffsetMinutes = 330;'));
  assert.ok(engine.includes('const transitEndYear = transitYear + 5;'));
  assert.ok(engine.includes('startDate: transitStartDate'));
  assert.ok(engine.includes('endDate: transitEndDate'));
  assert.ok(engine.includes('utcOffsetMinutes: transitOffsetMinutes'));
  assert.ok(!engine.includes('next 15 IST years'));
  assert.ok(java.includes('No crossing in this 5-year horizon'));
  assert.ok(!java.includes('No crossing in this 15-year horizon'));
  assert.ok(engine.includes("pvrEventTiming.transitCalendarStatus = 'complete'"));
  assert.ok(engine.includes("pvrEventTiming.transitCalendarStatus = 'failed'"));

  assert.ok(pvr.includes('export async function calculateSodhyaPindaTransitWindows(rows,options={})'));
  assert.ok(pvr.includes("{name:'Saturn',id:SWISS.SATURN}"));
  assert.ok(pvr.includes("{name:'Jupiter',id:SWISS.JUPITER}"));
  assert.ok(pvr.includes("startLocal:isoAtOffset(w.startMs,offsetMinutes)"));
  assert.ok(pvr.includes("endLocal:isoAtOffset(w.endMs,offsetMinutes)"));
  assert.ok(pvr.includes('Bundled local Swiss Ephemeris WASM, Lahiri sidereal longitude'));

  assert.ok(dasa.includes('pvrResearch.longevity.dasaTiming={'));
  assert.ok(dasa.includes('ageBandYears:{start:bandStart,end:bandEnd}'));

  assert.ok(website.includes('completePvrTransitCalendar(data,lang,slot)'));
  assert.ok(website.includes("timing.transitCalendar=await mod.calculateSodhyaPindaTransitWindows"));
  assert.ok(website.includes("transitCell(trow,'Saturn')"));
  assert.ok(website.includes("transitCell(trow,'Jupiter')"));
});

test('The two report main headings restore the cream background and system Back exits to Horoscope Results', () => {
  const report = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java',
    import.meta.url
  ), 'utf8');
  assert.ok(report.includes('Color.parseColor("#FFF0CC")'));
  assert.ok(report.includes('Color.parseColor("#B58B54")'));
  assert.ok(report.includes('if (reportIsFullScreen) {\n                exitStandaloneReportScreen();\n                return true;'));
});

test('Advanced and Prediction main headings open a separate full-screen report root', () => {
  const report = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/HoroscopeReport.java',
    import.meta.url
  ), 'utf8');
  const activity = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java',
    import.meta.url
  ), 'utf8');
  assert.ok(report.includes('private ScrollView standaloneReportScreen'));
  assert.ok(report.includes('View getStandaloneReportScreen()'));
  assert.ok(report.includes('private void enterStandaloneReportScreen()'));
  assert.ok(report.includes('private void exitStandaloneReportScreen()'));
  assert.ok(report.includes('standaloneReportContent.addView(reportNavigationHost, matchWrap())'));
  assert.ok(report.includes('exitStandaloneReportScreen();\n            return true;'));
  assert.ok(activity.includes('report.getStandaloneReportScreen()'));
  assert.ok(activity.includes('setContentView(fullScreen)'));
  assert.ok(activity.includes('displayScreen(SCREEN_HOROSCOPE)'));
});


test('Tamil advanced report localizes remaining direct Rasi, Nakshatra and special-sign values', () => {
  assert.ok(source.includes('HoroscopeText.word(tajaka.optString("yearLord", "—"), en)'));
  assert.ok(source.includes('HoroscopeText.word(details.optString("janmaNakshatra", "—"), en)'));
  assert.ok(source.includes('HoroscopeText.word(details.optString("lagnaNakshatra", "—"), en)'));
  assert.ok(source.includes('HoroscopeText.word(jaimini.optString("karakamsha"'));
  assert.ok(source.includes('displayArray(signs, "signs")'));
  assert.ok(!source.includes('Vimshottari reference'));
  assert.ok(!source.includes('relatedVimshottariNakshatras'),
    'The Sodhya Pinda event table no longer renders the Vimshottari reference column.');
  assert.ok(source.includes('title("சனி சஞ்சார காலங்கள் (IST)", "Saturn transit windows (IST)")'));
  assert.ok(source.includes('title("குரு சஞ்சார காலங்கள் (IST)", "Jupiter transit windows (IST)")'));
  assert.ok(source.includes('private String rasiValue(Object value)'));
  assert.ok(source.includes('return HoroscopeText.word(raw, en);'),
    'Rasi strings must be localized through the shared language-aware helper.');
});

test('Mantra Roman letters are explicitly identified as Sanskrit phonetic transliteration', () => {
  assert.ok(source.includes('title("சமஸ்கிருத மந்திர உரை", "Sanskrit Mantra Text")'));
  assert.ok(source.includes('சமஸ்கிருத மந்திரங்களின் உச்சரிப்பு வடிவம்; ஆங்கிலப் பொருள் அல்ல'));
  assert.ok(source.includes('phonetic transliterations of Sanskrit mantras, not English translations'));
});

test('Native 43-domain predictions are recalculated and rendered in the selected language', () => {
  const activity = readFileSync(new URL(
    '../smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/NativeHoroscopeActivity.java',
    import.meta.url
  ), 'utf8');
  const engine = readFileSync(new URL('../public/horoscope/native-horoscope-engine.mjs', import.meta.url), 'utf8');
  assert.ok(activity.includes('options.put("language", language)'));
  assert.ok(activity.includes('language.equals(lastResult.optString("predictionsLanguage"))'));
  assert.ok(engine.includes('deep.engine.predictAll(chart, {'));
  assert.ok(engine.includes('gender: String(options.gender || \'\')'));
  assert.ok(engine.includes('language,'));
  assert.ok(engine.includes('globalThis.SMVDeepEnglish?.build'));
});


test('Native Numerology profile colors and gemstones follow the report language', () => {
  const modulePath = new URL('../public/horoscope/offline/numerology.browser.mjs', import.meta.url);
  const numerologySource = readFileSync(modulePath, 'utf8');
  assert.ok(numerologySource.includes('calculateNumerology(name, dob, language = \'ta\')'));
  assert.ok(numerologySource.includes('index === 1 || index === 3 ? COLOR_EN'));
  assert.ok(numerologySource.includes('index === 2 ? GEM_EN'));
  const engine = readFileSync(new URL('../public/horoscope/offline/offline-engine.mjs', import.meta.url), 'utf8');
  assert.ok(engine.includes('calculateNumerology(body?.name||body?.nativeName||chart.nativeName,body?.date||chart?.birthDate||\'\',lang)'));
});


test('Avastha values are language-mapped instead of leaking Sanskrit codes into results', () => {
  assert.ok(source.includes('if ("alertState".equals(field))'));
  assert.ok(source.includes('Awake — full results'));
  assert.ok(source.includes('Dreaming — medium results'));
  assert.ok(source.includes('Sleeping — negligible results'));
  assert.ok(source.includes('if ("moodState".equals(field))'));
  assert.ok(source.includes('Radiant'));
  assert.ok(source.includes('Peaceful'));
  assert.ok(source.includes('if ("state".equals(field))'));
  assert.ok(source.includes('Sayana — Lying down / resting'));
  assert.ok(source.includes('Bhojana — Eating'));
  assert.ok(source.includes('String localized = localizedAvasthaValue(field, text)'));
  assert.ok(source.includes('return HoroscopeText.word(text, en)'));
});

test('All mapped chart words follow both Tamil and English selections', () => {
  assert.ok(source.includes('return isHoroscopeWordField(field) ? HoroscopeText.word(raw, en) : raw;'));
  assert.ok(source.includes('if (wordList) part = HoroscopeText.word(part, en);'));
  assert.ok(source.includes('return HoroscopeText.word(raw, en);'));
});
