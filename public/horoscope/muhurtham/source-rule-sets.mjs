import {
  ONLINE_CEREMONY_EVENT_TYPES,
  ONLINE_CEREMONY_WEBSITE_SOURCES
} from './online-ceremony-event-catalog.mjs';
/**
 * Runtime Muhurta rule sets kept strictly separate by authoritative work.
 *
 * Only rules with a known source passage and unambiguous input mapping are
 * executable here. Partial rule sets never certify a whole ceremony.
 */
const rule = (id, path, operator, value, sourceId, verseRef, sourceEdition, explanationTa, when = null, sourceStatus = 'verified') =>
  Object.freeze({ id, path, operator, value, sourceId, verseRef, sourceEdition,
    sourceStatus, explanationTa,
    executionStatus: id.includes('-pending') ? 'pending' : 'executable',
    ...(when ? { when: Object.freeze(when) } : {}) });

const sourceSet = (id, work, edition, rules, coverage, sourceUrl = null) => Object.freeze({
  sourceId: id, work, edition, status: rules.length ? 'partial-executable-rule-set' : 'source-rule-text-unavailable',
  coverage, rules: Object.freeze(rules), ...(sourceUrl ? { sourceUrl } : {})
});

const MC = 'Muhūrtacintāmaṇi — Rāma Daivajña, Venkateshwar Steam Press, Bombay, 1906';
const MC_GENERAL_WEEKDAY_TITHIS = Object.freeze([
  [0, [12, 4, 12]], [1, [11, 6, 6]], [2, [5, 7, 7]],
  [3, [3, 2, 8]], [4, [6, 8, 9]], [5, [8, 9, 10]], [6, [9, 7, 11]]
]);
const MC_YAMAGHANTAKA_STARS = Object.freeze([10, 16, 6, 19, 3, 4, 13]);
const MC_GENERAL_RULES = Object.freeze([
  ...MC_GENERAL_WEEKDAY_TITHIS.flatMap(([weekday, tithis]) =>
    tithis.map((tithi, index) => rule(
      'mc-general-weekday-' + weekday + '-kuyoga-' + index,
      'tithi.number', 'notIn', [tithi], 'mc-1-8-9-general-kuyoga',
      '1.8–1.9 (transcribed text)', MC,
      'வாரம் சார்ந்த தக்த, விஷ, ஹுதாசன திதி சேர்க்கையைத் தவிர்க்க வேண்டும்.',
      [
        { path: 'vara.index', operator: 'eq', value: weekday },
        { path: 'location.kuyogaRegionApplicable', operator: 'eq', value: true, whenMissing: 'skip' }
      ],
      'source-text-transcribed-edition-page-not-located'
    ))
  ),
  ...MC_YAMAGHANTAKA_STARS.map((nakshatra, weekday) => rule(
    'mc-general-yamaghanṭaka-weekday-' + weekday,
    'nakshatra.number', 'notIn', [nakshatra], 'mc-1-8-9-general-kuyoga',
    '1.9 (transcribed text)', MC,
    'வாரத்திற்குரிய யமகண்டக நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: weekday },
    'source-text-transcribed-edition-page-not-located'
  ))
]);
const DS = 'Dharmasindhu — Kāśīnātha Upādhyāya, Nirṇayasāgara Press, Bombay, 1888';
const MM = 'Muhūrta Mārtaṇḍa — Nārāyaṇa Daivajña; user-selected printed witnesses';
const KP = 'Kālaprakāśikā — Nṛsiṃha Sūri, 1917 first edition';
const NS = 'Nirṇaya Sindhu — Kamalākara Bhaṭṭa, Nirṇaya Sāgara Press, 1949, fifth edition';

const MC_NAMAKARANA = sourceSet('muhurta-cintamani', 'Muhūrtacintāmaṇi', MC, [
  ...MC_GENERAL_RULES,
  rule('mc-nama-day-of-life', 'dayOfLife', 'in',
    [11, 12], 'mc-5-11-namakarana', '5.11, p.60, leaf n76', MC,
    'பிறந்த நாளை முதல் நாளாகக் கொண்டு 11 அல்லது 12ஆம் நாள்.'),
  rule('mc-nama-tithi-exclusions', 'tithi.number', 'notIn',
    [4, 8, 9, 14, 15, 30], 'mc-5-11-namakarana', '5.11, p.60, leaf n76', MC,
    'ரிக்த மற்றும் பர்வ திதிகளைத் தவிர்க்க வேண்டும்.'),
  rule('mc-nama-nakshatra-selection', 'nakshatra.number', 'in',
    [1, 4, 5, 7, 8, 12, 13, 14, 15, 17, 21, 22, 23, 24, 26, 27],
    'mc-5-11-namakarana', '5.11, p.60, leaf n76', MC,
    'மிருது, த்ருவ, க்ஷிப்ர, சர வகை நட்சத்திரங்கள் மட்டும்.')
], 'Partial: global Yamaghaṇṭaka and region-scoped weekday–tithi kuyoga restrictions, day-of-life, tithi exclusions and nakshatra-class selection are evaluated; weekday commentary rules remain pending.');

const MC_ANNAPRASHANA = sourceSet('muhurta-cintamani', 'Muhūrtacintāmaṇi', MC, [
  ...MC_GENERAL_RULES,
  rule('mc-anna-tithi-exclusions', 'tithi.number', 'notIn',
    [1, 4, 6, 8, 9, 11, 14, 30], 'mc-5-17-annaprashana', '5.17, p.61, leaf n77', MC,
    'நந்தா, ரிக்த, அஷ்டமி மற்றும் அமாவாசைத் திதிகளைத் தவிர்க்க வேண்டும்.'),
  rule('mc-anna-weekday-exclusions', 'vara.index', 'notIn',
    [0, 2, 6], 'mc-5-17-annaprashana', '5.17, p.61, leaf n77', MC,
    'ஞாயிறு, செவ்வாய், சனி தவிர்க்கப்படுகின்றன.'),
  rule('mc-anna-lagna-exclusions', 'lagna.rasi', 'notIn',
    ['மேஷம்', 'மீனம்', 'விருச்சிகம்'], 'mc-5-17-annaprashana', '5.17, p.61, leaf n77', MC,
    'மேஷம், மீனம், விருச்சிக லக்னங்களைத் தவிர்க்க வேண்டும்.'),
  rule('mc-anna-nakshatra-selection', 'nakshatra.number', 'in',
    [1, 4, 5, 7, 8, 12, 13, 14, 15, 17, 21, 22, 23, 24, 26, 27, 28],
    'mc-5-17-annaprashana', '5.17, p.61, leaf n77', MC,
    'ஸ்திர, மிருது, லகு, சர வகை நட்சத்திரங்களில் ஒன்று தேவை.'),
  rule('mc-anna-month-branch', 'annaprashanaMonthEligible', 'eq',
    true, 'mc-5-17-annaprashana', '5.17, p.61, leaf n77', MC,
    'ஆண் குழந்தைக்கு 6, 8, 10, 12; பெண் குழந்தைக்கு 5, 7, 9, 11 என்ற தேர்ந்தெடுத்த மாதக் கிளை.')
], 'Partial: global Yamaghaṇṭaka and region-scoped weekday–tithi kuyoga restrictions plus tithi, weekday, Lagna, nakshatra and the selected Tamil solar month branch are evaluated per window.');

const MC_CHUDAKARANA = sourceSet('muhurta-cintamani', 'Muhūrtacintāmaṇi', MC, [
  ...MC_GENERAL_RULES,
  rule('mc-chaula-tithi-exclusions', 'tithi.number', 'notIn',
    [1, 4, 6, 8, 9, 12, 14, 15, 30], 'mc-5-29-chaula-nakshatra', '5.29, p.64, leaf n80', MC,
    'பிரதமை, ஷஷ்டி, அஷ்டமி, துவாதசி, ரிக்த மற்றும் பர்வ திதிகளைத் தவிர்க்க வேண்டும்.'),
  rule('mc-chaula-weekday-selection', 'vara.index', 'in',
    [1, 3, 4, 5], 'mc-5-29-chaula-nakshatra', '5.29, p.64, leaf n80', MC,
    'திங்கள், புதன், வியாழன், வெள்ளிக்கிழமைகள்.'),
  rule('mc-chaula-nakshatra-selection', 'nakshatra.number', 'in',
    [1, 5, 7, 8, 13, 14, 15, 18, 22, 23, 24, 27],
    'mc-5-29-chaula-nakshatra', '5.29, p.64, leaf n80', MC,
    'மிருது, சர, லகு வகை மற்றும் ஜ்யேஷ்டா நட்சத்திரம்; அனுஷம் விலக்கு.'),
  rule('mc-chaula-uttarayana', 'sunRasiNumber', 'in',
    [1, 2, 3, 10, 11, 12], 'mc-5-29-chaula-nakshatra', '5.29, p.64, leaf n80', MC,
    'உத்தராயண காலம் மட்டும்.')
], 'Partial: global Yamaghaṇṭaka and region-scoped weekday–tithi kuyoga restrictions plus tithi, weekday, nakshatra and Uttarayana are evaluated; age/year and Chaitra-month exclusions remain pending.');

const MC_GRIHAPRAVESHA = sourceSet('muhurta-cintamani', 'Muhūrtacintāmaṇi', MC, [
  ...MC_GENERAL_RULES,
  rule('mc-grihapravesha-tuesday-ashwini-exclusion', 'nakshatra.number', 'neq',
    1, 'mc-1-22-grihapravesha-vivaha', '1.22 (transcribed text)', MC,
    'கிரகப்பிரவேசத்தில் செவ்வாய்க்கிழமை அஸ்வினி நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: 2 },
    'source-text-transcribed-edition-page-not-located')
], 'Partial: general Muhurta subset plus the Tuesday–Aśvinī Gṛhapraveśa exclusion from 1.22.');

const MC_VIVAHA = sourceSet('muhurta-cintamani', 'Muhūrtacintāmaṇi', MC, [
  ...MC_GENERAL_RULES,
  rule('mc-vivaha-tithi-exclusions', 'tithi.number', 'notIn',
    [4, 9, 14, 30], 'mc-6-53-vivaha-muhurta', 'Vivāha-prakaraṇa 6.53 (transcribed text)', MC,
    'ரிக்த திதிகளும் அமாவாசையும் தவிர்க்கப்பட வேண்டும்.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-vivaha-nakshatra-selection', 'nakshatra.number', 'in',
    [4, 5, 10, 12, 13, 15, 17, 19, 21, 26, 27],
    'mc-6-53-vivaha-muhurta', 'Vivāha-prakaraṇa 6.53 (transcribed text)', MC,
    'மிருகசீரிடம், ஹஸ்தம், மூலம், அனுஷம், மகம், ரோகிணி, ரேவதி மற்றும் மூன்று உத்தரங்கள், சுவாதி.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-vivaha-weekday-selection', 'vara.index', 'in',
    [1, 3, 4, 5], 'mc-6-53-vivaha-muhurta', 'Vivāha-prakaraṇa 6.53 (transcribed text; selected 1906 page concordance pending)', MC,
    'சுப கிரக வாரங்கள்: திங்கள், புதன், வியாழன், வெள்ளி.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-vivaha-solar-sign-selection', 'sunRasiNumber', 'in',
    [1, 2, 3, 8, 10, 11], 'mc-6-13-vivaha-solar-sign', 'Vivāha-prakaraṇa 6.13 (1906 scan OCR; page concordance pending)', MC,
    'திருமணத்திற்கு மேஷம், ரிஷபம், மிதுனம், விருச்சிகம், மகரம், கும்பம் ஆகிய சூரிய ராசிகள் குறிக்கப்பட்டுள்ளன.', null,
    'primary-scan-OCR-text-locator-only'),
  rule('mc-vivaha-solar-month-exceptions-pending', 'vivahaSolarMonthCondition', 'eq',
    true, 'mc-6-13-vivaha-solar-sign', 'Vivāha-prakaraṇa 6.13 (1906 scan OCR; page concordance pending)', MC,
    'மிதுன சூரியனில் ஆஷாட சுக்ல தசமி வரை, ஹரிசயனத் தடை மற்றும் விருச்சிகம்/மகரம்/மேஷம் மாத விதிவிலக்குகள் தனியாகக் கணக்கிடப்பட வேண்டும்.', null,
    'primary-scan-OCR-text-locator-only'),
  rule('mc-vivaha-groom-birth-star-exclusion', 'nakshatra.number', 'neqPath',
    'groom.birthNakshatraNumber', 'mc-6-14-vivaha-firstborn', 'Vivāha-prakaraṇa 6.14 (1906 scan OCR; page concordance pending)', MC,
    'முதற்பிறந்த மணமகனின் பிறந்த நட்சத்திரம் திருமண நேர நட்சத்திரமாக வரக்கூடாது.',
    { path: 'groom.isFirstBornSon', operator: 'eq', value: true },
    'primary-scan-OCR-text-locator-only'),
  rule('mc-vivaha-groom-birth-tithi-exclusion-pending', 'tithi.number', 'neqPath',
    'groom.birthTithiNumber', 'mc-6-14-vivaha-firstborn', 'Vivāha-prakaraṇa 6.14 (1906 scan OCR; page concordance pending)', MC,
    'முதற்பிறந்த மணமகனின் பிறந்த திதியைத் தவிர்க்க வேண்டும்.',
    { path: 'groom.isFirstBornSon', operator: 'eq', value: true },
    'primary-scan-OCR-text-locator-only'),
  rule('mc-vivaha-groom-birth-month-exclusion-pending', 'vivahaMonthNumber', 'neqPath',
    'groom.birthMonthNumber', 'mc-6-14-vivaha-firstborn', 'Vivāha-prakaraṇa 6.14 (1906 scan OCR; page concordance pending)', MC,
    'முதற்பிறந்த மணமகனின் பிறந்த மாதத்தைத் தவிர்க்க வேண்டும்; மாத மானம் இன்னும் துல்லியமாக இணைக்கப்படவில்லை.',
    { path: 'groom.isFirstBornSon', operator: 'eq', value: true },
    'primary-scan-OCR-text-locator-only'),
  rule('mc-vivaha-bride-birth-star-exclusion-pending', 'nakshatra.number', 'neqPath',
    'bride.birthNakshatraNumber', 'mc-6-14-vivaha-firstborn', 'Vivāha-prakaraṇa 6.14 (1906 scan OCR; page concordance pending)', MC,
    'முதற்பிறந்த மணமகளின் பிறந்த நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'bride.isFirstBornDaughter', operator: 'eq', value: true },
    'primary-scan-OCR-text-locator-only'),
  rule('mc-vivaha-bride-birth-tithi-exclusion-pending', 'tithi.number', 'neqPath',
    'bride.birthTithiNumber', 'mc-6-14-vivaha-firstborn', 'Vivāha-prakaraṇa 6.14 (1906 scan OCR; page concordance pending)', MC,
    'முதற்பிறந்த மணமகளின் பிறந்த திதியைத் தவிர்க்க வேண்டும்.',
    { path: 'bride.isFirstBornDaughter', operator: 'eq', value: true },
    'primary-scan-OCR-text-locator-only'),
  rule('mc-vivaha-bride-birth-month-exclusion-pending', 'vivahaMonthNumber', 'neqPath',
    'bride.birthMonthNumber', 'mc-6-14-vivaha-firstborn', 'Vivāha-prakaraṇa 6.14 (1906 scan OCR; page concordance pending)', MC,
    'முதற்பிறந்த மணமகளின் பிறந்த மாதத்தைத் தவிர்க்க வேண்டும்; மாத மானம் இன்னும் துல்லியமாக இணைக்கப்படவில்லை.',
    { path: 'bride.isFirstBornDaughter', operator: 'eq', value: true },
    'primary-scan-OCR-text-locator-only'),
  rule('mc-vivaha-gandanta-exclusion-pending', 'vivahaGandantaClear', 'eq',
    true, 'mc-6-41-vivaha-gandanta', 'Vivāha-prakaraṇa 6.41 (machine-parsed e-text; edition concordance pending)', MC,
    'திருமண நேரத்தில் கண்டாந்தத் தடையைத் தனியாகச் சரிபார்க்க வேண்டும்.', null,
    'machine-parsed-etext-with-edition-offset'),
  rule('mc-vivaha-janma-lagna-eighth-house-pending', 'vivahaJanmaLagnaEighthHouseClear', 'eq',
    true, 'mc-6-46-48-55-57-vivaha-muhurta', 'Vivāha-prakaraṇa 6.46–6.48 (machine-parsed e-text; edition concordance pending)', MC,
    'மணமக்கள் பிறந்த லக்னத்திலிருந்து எட்டாம் இடம் தொடர்பான விதி இன்னும் கணக்கிடப்பட வேண்டும்.', null,
    'machine-parsed-etext-with-edition-offset'),
  rule('mc-vivaha-nakshatra-vedha-pending', 'vivahaNakshatraVedhaClear', 'eq',
    true, 'mc-6-46-48-55-57-vivaha-muhurta', 'Vivāha-prakaraṇa 6.55–6.57 (machine-parsed e-text; edition concordance pending)', MC,
    'திருமண நட்சத்திர வேதை விதிகள் தொடர்ச்சியான சுலோகங்களாக மதிப்பிடப்பட வேண்டும்.', null,
    'machine-parsed-etext-with-edition-offset'),
  rule('mc-vivaha-thursday-pushya-exclusion', 'nakshatra.number', 'neq',
    8, 'mc-1-22-grihapravesha-vivaha', '1.22 (transcribed text)', MC,
    'திருமணத்தில் வியாழக்கிழமை பூசம் நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: 4 },
    'source-text-transcribed-edition-page-not-located')
], 'Partial: global Yamaghaṇṭaka and region-scoped weekday–tithi kuyoga restrictions; 6.13 solar-sign subset; 6.53 tithi, nakshatra and benefic-weekday subset; and 1.22 Thursday–Puṣya exclusion. The 6.13 Gemini/Ashadha, Hari-śayana and other month exceptions; 6.14 birth-month/tithi; 6.41 Gandānta; 6.46–48 Janma-Lagna; and 6.55–57 nakshatra-vedha calculations remain pending.');

const MC_VIDYARAMBHA = sourceSet('muhurta-cintamani', 'Muhūrtacintāmaṇi', MC, [
  ...MC_GENERAL_RULES,
  rule('mc-vidya-tithi-selection', 'tithi.number', 'in',
    [2, 3, 5, 6, 10, 11, 12], 'mc-5-37-38-vidyarambha', '5.37–5.38 (transcribed text)', MC,
    'துவிதியை, திருதியை, பஞ்சமி, ஷஷ்டி, தசமி, ஏகாதசி, துவாதசி திதிகள்.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-vidya-weekday-selection', 'vara.index', 'in',
    [1, 3, 4, 5], 'mc-5-37-38-vidyarambha', '5.37–5.38 (transcribed text)', MC,
    'திங்கள், புதன், வியாழன், வெள்ளிக்கிழமைகள்.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-vidya-nakshatra-selection', 'nakshatra.number', 'in',
    [1, 6, 7, 8, 13, 14, 15, 17, 22, 27],
    'mc-5-37-38-vidyarambha', '5.37–5.38 (transcribed text)', MC,
    'ஹஸ்தம், அஸ்வினி, பூசம், திருவோணம், சுவாதி, ரேவதி, புனர்பூசம், திருவாதிரை, சித்திரை, அனுஷம்.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-vidya-uttarayana', 'sunRasiNumber', 'in',
    [1, 2, 3, 10, 11, 12], 'mc-5-37-38-vidyarambha', '5.37–5.38 (transcribed text)', MC,
    'உத்தராயண காலம்.', null,
    'source-text-transcribed-edition-page-not-located')
], 'Partial: global Yamaghaṇṭaka and region-scoped weekday–tithi kuyoga restrictions plus tithi, weekday, nakshatra and Uttarayana are evaluated from the available transcription; fifth-year and worship-preparation conditions remain pending.');

const MC_UPANAYANA = sourceSet('muhurta-cintamani', 'Muhūrtacintāmaṇi', MC, [
  ...MC_GENERAL_RULES,
  rule('mc-upanayana-tithi-selection', 'tithi.number', 'in',
    [2, 3, 5, 10, 11, 12, 17, 18, 20], 'mc-5-40-upanayana', '5.40 (transcribed text)', MC,
    'துவிதியை, திருதியை, பஞ்சமி, தசமி, ஏகாதசி, துவாதசி; கிருஷ்ண பக்ஷத்தின் முதல் மூன்றில் ஒரு பகுதி மட்டும்.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-upanayana-weekday-selection', 'vara.index', 'in',
    [0, 1, 3, 4, 5], 'mc-5-40-upanayana', '5.40 (transcribed text)', MC,
    'ஞாயிறு, திங்கள், புதன், வியாழன், வெள்ளிக்கிழமைகள்.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-upanayana-nakshatra-selection', 'nakshatra.number', 'in',
    [1, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 17, 19, 20, 21, 22, 23, 24, 25, 26, 27],
    'mc-5-40-upanayana', '5.40 (transcribed text)', MC,
    'க்ஷிப்ர, த்ருவ, சர, மிருது வகைகள்; ஆயில்யம், மூலம், மூன்று பூர்வங்கள், திருவாதிரை.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-upanayana-uttarayana', 'sunRasiNumber', 'in',
    [1, 2, 3, 10, 11, 12], 'mc-5-40-upanayana', '5.40 with 5.26 commentary', MC,
    'உத்தராயணம்.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('mc-upanayana-before-afternoon', 'timestampMinutes', 'lt',
    720, 'mc-5-40-upanayana', '5.40 (transcribed text)', MC,
    'பிற்பகல் நேரத்தில் செய்யக்கூடாது.', null,
    'source-text-transcribed-edition-page-not-located')
], 'Partial: global Yamaghaṇṭaka and region-scoped weekday–tithi kuyoga restrictions plus tithi, weekday, nakshatra, Uttarayana and before-afternoon checks; family-tradition age calculation remains pending.');

const DS_NAMAKARANA = sourceSet('dharmasindhu', 'Dharmasindhu', DS, [
  rule('ds-nama-eleventh-day', 'dayOfLife', 'in',
    [11], 'ds-3-40-namakarana', 'Tṛtīya Pariccheda §40, pp.132–134', DS,
    'ஜாதகர்மத்திற்குப் பின் பிறந்த நாளிலேயே சில மரபுகளில்; இல்லையெனில் பதினொன்றாம் நாளில் நாமகரணம்.')
], 'Partial: the eleventh-day option is evaluated; same-day-after-Jātakarma requires the Jātakarma completion time and remains pending.');

const DS_ANNAPRASHANA = sourceSet('dharmasindhu', 'Dharmasindhu', DS, [
  rule('ds-anna-tithi-selection', 'tithi.number', 'in',
    [2, 3, 5, 7, 10, 13], 'ds-3-42-annaprashana', 'Pariccheda 3 §42, p.135, leaf n157', DS,
    'துவிதியை, திருதியை, பஞ்சமி, சப்தமி, தசமி, திரயோதசி திதிகள்.'),
  rule('ds-anna-weekday-selection', 'vara.index', 'in',
    [3, 4, 5], 'ds-3-42-annaprashana', 'Pariccheda 3 §42, p.135, leaf n157', DS,
    'புதன், வியாழன், வெள்ளி; ஞாயிறு/திங்கள் சில சமயங்களில் மட்டும் என்று தனியே குறிப்பிடப்பட்டுள்ளது.'),
  rule('ds-anna-nakshatra-selection', 'nakshatra.number', 'in',
    [1, 4, 5, 7, 8, 12, 13, 14, 15, 17, 22, 23, 24, 27],
    'ds-3-42-annaprashana', 'Pariccheda 3 §42, p.135, leaf n157', DS,
    'நூலில் குறிப்பிடப்பட்ட 14 சுப நட்சத்திரங்கள்.'),
  rule('ds-anna-yoga-exclusions', 'yoga.number', 'notIn',
    [6, 9, 10, 15, 17, 19, 27], 'ds-3-42-annaprashana', 'Pariccheda 3 §42, p.135, leaf n157', DS,
    'கண்டம், அதிகண்டம், வஜ்ரம், சூலம், பரிகம், வைதிருதி, வியதீபாதம் ஆகிய யோகங்களைத் தவிர்க்க வேண்டும்.'),
  rule('ds-anna-bhadra-karana-exclusion', 'karana.number', 'notIn',
    [8, 15, 22, 29, 36, 43, 50], 'ds-3-42-annaprashana', 'Pariccheda 3 §42, p.135, leaf n157', DS,
    'பத்ரா / விஷ்டி கரணத்தைத் தவிர்க்க வேண்டும்.')
], 'Partial: tithi, weekday, nakshatra, named yoga and Bhadra-karana rules; age-month branch remains separate.');

const DS_CHUDAKARANA = sourceSet('dharmasindhu', 'Dharmasindhu', DS, [
  rule('ds-chaula-nakshatra-selection', 'nakshatra.number', 'in',
    [1, 5, 7, 8, 13, 14, 15, 18, 22, 23, 24, 27],
    'ds-3-46-chudakarana', 'Pariccheda 3 §46, p.137, leaf n159', DS,
    'அஸ்வினி முதல் ரேவதி வரை நூலில் குறிப்பிடப்பட்ட 12 சுப நட்சத்திரங்கள்.'),
  rule('ds-chaula-birth-star-exclusion', 'nakshatra.number', 'neqPath',
    'child.birthNakshatraNumber', 'ds-3-46-chudakarana', 'Pariccheda 3 §46, p.137, leaf n159', DS,
    'சூடாகரணத்தில் குழந்தையின் ஜன்ம நட்சத்திரத்தை எப்போதும் தவிர்க்க வேண்டும்.'),
  rule('ds-kshaura-tithi-exclusions', 'tithi.number', 'notIn',
    [1, 4, 6, 8, 9, 14, 15, 30], 'ds-p238-kshaura', 'Pariccheda 3, pp.238–239', DS,
    'க்ஷௌரத்தில் பிரதமை, ரிக்த, ஷஷ்டி, அஷ்டமி, சதுர்த்தசி, பௌர்ணமி, அமாவாசை தவிர்க்கப்படுகின்றன.'),
  rule('ds-kshaura-yoga-exclusions', 'yoga.number', 'notIn',
    [17, 27], 'ds-p238-kshaura', 'Pariccheda 3, pp.238–239', DS,
    'வியதீபாதம் மற்றும் வைதிருதி யோகங்களைத் தவிர்க்க வேண்டும்.')
], 'Partial: auspicious nakshatra list, birth-star exclusion, kshaura tithi and named yoga exclusions are evaluated. Ninth-day-from-last-cutting, shraddha/vrata day and sandhya exclusions remain pending.');

const DS_VIVAHA = sourceSet('dharmasindhu', 'Dharmasindhu', DS, [
  rule('ds-vivaha-bride-jupiter-bala-evaluated', 'bride.dharmasindhuJupiterBalaEvaluated', 'eq',
    true, 'ds-3-69-guru-ravi-bala', 'Tṛtīya Pariccheda §69, p.39 (1888 e-text; scan-leaf concordance pending)', DS,
    'மணமகளின் ஜன்ம ராசியிலிருந்து குரு பலம் மற்றும் விதிவிலக்கு/பரிகார நிலை கணக்கிடப்பட்டிருக்க வேண்டும்.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked'),
  rule('ds-vivaha-groom-sun-bala-evaluated', 'groom.dharmasindhuSunBalaEvaluated', 'eq',
    true, 'ds-3-69-guru-ravi-bala', 'Tṛtīya Pariccheda §69, p.39 (1888 e-text; scan-leaf concordance pending)', DS,
    'மணமகனின் ஜன்ம ராசியிலிருந்து சூரிய பலம் மற்றும் தேவையான கிரகயாக நிலை கணக்கிடப்பட்டிருக்க வேண்டும்.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked'),
  rule('ds-vivaha-amavasya-exclusion', 'tithi.number', 'neq',
    30, 'ds-3-75-vivaha-masa-muhurta', 'Tṛtīya Pariccheda §75, p.40 (1888 e-text; scan-leaf concordance pending)', DS,
    'அமாவாசை திருமணத்திற்கு நிஷித்தம்.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked'),
  rule('ds-vivaha-lunar-month-branch-pending', 'vivahaLunarMonthCondition', 'eq',
    true, 'ds-3-75-vivaha-masa-muhurta', 'Tṛtīya Pariccheda §75, p.40 (1888 e-text; scan-leaf concordance pending)', DS,
    'மாத விதி: மா஘ம், பாகுணம், வைசாகம், ஜ்யேஷ்டம்; மார்கஶீர்ஷம் மத்திமம்; ஆஷாடம்/கார்த்திகை சூரிய ராசி சார்ந்த நிபந்தனைகள்; பௌஷம்/சைத்ரம் விதிவிலக்குகள்.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked'),
  rule('ds-vivaha-malefic-star-association-pending', 'vivahaNakshatraMaleficAssociationClear', 'eq',
    true, 'ds-3-75-vivaha-masa-muhurta', 'Tṛtīya Pariccheda §75, p.40 (1888 e-text; scan-leaf concordance pending)', DS,
    'பட்டியலிட்ட சுப நட்சத்திரத்துடன் பாபகிரகம் சேர்ந்திருந்தால் அந்த நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked'),
  rule('ds-vivaha-ghata-chandra-pending', 'vivahaGhataChandraClear', 'eq',
    true, 'ds-3-75-vivaha-masa-muhurta', 'Tṛtīya Pariccheda §75, p.40 (1888 e-text; scan-leaf concordance pending)', DS,
    'திருமணத்திற்கான க்ஷாத சந்திர விதி கணக்கிடப்பட வேண்டும்.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked'),
  rule('ds-vivaha-lagna-graha-exclusions-pending', 'vivahaLagnaGrahaClear', 'eq',
    true, 'ds-3-75-vivaha-masa-muhurta', 'Tṛtīya Pariccheda §75, p.40 (1888 e-text; scan-leaf concordance pending)', DS,
    'லக்னத்தில் கிரகங்கள் இருக்கும் இடத்திற்கான தனித்தனி விலக்குகள் கணக்கிடப்பட வேண்டும்.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked'),
  rule('ds-vivaha-mahadosha-clear-pending', 'vivahaMahadoshaClear', 'eq',
    true, 'ds-3-75-vivaha-masa-muhurta', 'Tṛtīya Pariccheda §75, p.40 (1888 e-text; scan-leaf concordance pending)', DS,
    'நூலில் பட்டியலிட்ட 21 முகூர்த்த மகாதோஷங்களும் தனித்தனியாக மதிப்பிடப்பட வேண்டும்.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked')
], 'Partial: Dharmasindhu 1888 §75 now contributes the explicit Amavasya exclusion. Its month branches, star–malefic association, Ghāta-candra, graha-in-Lagna rules and 21 mahādoṣas remain pending. Weekday and nakshatra lists are preferences/middling classifications, not hard exclusions; they are not converted into binary rejection rules.');

const NO_RULES = Object.freeze([]);
const MM_GENERAL_RULES = sourceSet('muhurta-martanda', 'Muhūrta Mārtaṇḍa', MM, [
  rule('mm-vajra-first-nine-ghatis', 'yoga.elapsedGhatis', 'gte', 9,
    'mm-2-3-vajra-ghati', 'vol.2 v.2, p.3', MM,
    'வஜ்ர யோகத்தின் தொடக்க 9 கடிகைகள் தவிர்க்கப்பட வேண்டும்; அதன் பின் இந்தத் தடைவிதி முடியும்.',
    { path: 'yoga.number', operator: 'eq', value: 15 },
    'source-text-transcribed-book-witness')
], 'General Muhūrta rule: Vajra-yoga first nine ghaṭikās are avoided; applied by the common Mārtaṇḍa rule set.');
/*
 * One runtime rule set for the Muhūrta Mārtaṇḍa book. Chapter 4 verses
 * 4.1–4.12 remain in the marriage-compatibility domain and are not time filters.
 * The online Chapter 4 Sanskrit transcription is the text witness used to
 * map the election rules; edition notes remain provenance metadata, not a
 * second engine or a separate 1907/1910 calculation path.
 */
const MM_VIVAHA_RULES = sourceSet('muhurta-martanda', 'Muhūrta Mārtaṇḍa', MM, [
  ...MM_GENERAL_RULES.rules,
  rule('mm-vivaha-nakshatra-selection', 'nakshatra.number', 'in',
    [19, 27, 13, 10, 4, 12, 21, 26, 5, 15, 17],
    'mm-ch4-vivaha-election', 'Chapter 4, v.14 (Chapter 4 Sanskrit transcription)', MM,
    'திருமணத்திற்கு மூலம், ரேவதி, ஹஸ்தம், மகம், ரோகிணி, மூன்று உத்தரங்கள், மிருகசீரிடம், சுவாதி, அனுஷம் ஆகிய நட்சத்திரங்கள் பட்டியலிடப்பட்டுள்ளன.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-sunday-anuradha-exclusion', 'nakshatra.number', 'neq',
    17, 'mm-ch4-vivaha-election', 'Chapter 4, v.21 (Chapter 4 Sanskrit transcription)', MM,
    'ஞாயிற்றுக்கிழமை அனுஷம் நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: 0 },
    'source-text-transcribed-book-witness'),
  rule('mm-vivaha-monday-uttarashada-exclusion', 'nakshatra.number', 'neq',
    21, 'mm-ch4-vivaha-election', 'Chapter 4, v.21 (Chapter 4 Sanskrit transcription)', MM,
    'திங்கட்கிழமை உத்திராடம் நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: 1 },
    'source-text-transcribed-book-witness'),
  rule('mm-vivaha-tuesday-shatabhisha-exclusion', 'nakshatra.number', 'neq',
    24, 'mm-ch4-vivaha-election', 'Chapter 4, v.21 (Chapter 4 Sanskrit transcription)', MM,
    'செவ்வாய்க்கிழமை சதயம் நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: 2 },
    'source-text-transcribed-book-witness'),
  rule('mm-vivaha-wednesday-ashwini-exclusion', 'nakshatra.number', 'neq',
    1, 'mm-ch4-vivaha-election', 'Chapter 4, v.21 (Chapter 4 Sanskrit transcription)', MM,
    'புதன்கிழமை அஸ்வினி நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: 3 },
    'source-text-transcribed-book-witness'),
  rule('mm-vivaha-thursday-mrigashira-exclusion', 'nakshatra.number', 'neq',
    5, 'mm-ch4-vivaha-election', 'Chapter 4, v.21 (Chapter 4 Sanskrit transcription)', MM,
    'வியாழக்கிழமை மிருகசீரிடம் நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: 4 },
    'source-text-transcribed-book-witness'),
  rule('mm-vivaha-friday-ashlesha-exclusion', 'nakshatra.number', 'neq',
    9, 'mm-ch4-vivaha-election', 'Chapter 4, v.21 (Chapter 4 Sanskrit transcription)', MM,
    'வெள்ளிக்கிழமை ஆயில்யம் நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: 5 },
    'source-text-transcribed-book-witness'),
  rule('mm-vivaha-saturday-hasta-exclusion', 'nakshatra.number', 'neq',
    13, 'mm-ch4-vivaha-election', 'Chapter 4, v.21 (Chapter 4 Sanskrit transcription)', MM,
    'சனிக்கிழமை ஹஸ்தம் நட்சத்திரத்தைத் தவிர்க்க வேண்டும்.',
    { path: 'vara.index', operator: 'eq', value: 6 },
    'source-text-transcribed-book-witness'),
  rule('mm-vivaha-moon-libra-capricorn-exclusion', 'moonRasiNumber', 'notIn',
    [7, 10], 'mm-ch4-vivaha-election', 'Chapter 4, v.31 (Chapter 4 Sanskrit transcription)', MM,
    'சந்திரன் துலாம் அல்லது மகர ராசியில் இருக்கும்போது திருமண லக்னத் தேர்வைத் தவிர்க்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-groom-janma-star-exclusion', 'nakshatra.number', 'neqPath',
    'groom.birthNakshatraNumber', 'mm-ch4-vivaha-election', 'Chapter 4, v.17 (Chapter 4 Sanskrit transcription)', MM,
    'திருமண நேர நட்சத்திரம் மணமகனின் ஜன்ம நட்சத்திரமாக இருக்கக்கூடாது.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-bride-janma-star-exclusion', 'nakshatra.number', 'neqPath',
    'bride.birthNakshatraNumber', 'mm-ch4-vivaha-election', 'Chapter 4, v.17 (Chapter 4 Sanskrit transcription)', MM,
    'திருமண நேர நட்சத்திரம் மணமகளின் ஜன்ம நட்சத்திரமாக இருக்கக்கூடாது.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-bride-janma-rasi-exclusion', 'lagnaRasiNumber', 'neqPath',
    'bride.birthRasiNumber', 'mm-ch4-vivaha-election', 'Chapter 4, v.17 (Chapter 4 Sanskrit transcription)', MM,
    'மணமகளின் ஜன்ம ராசியே திருமண நேர லக்னமாக வரக்கூடாது.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-bride-janma-lagna-exclusion', 'lagnaRasiNumber', 'neqPath',
    'bride.birthLagnaNumber', 'mm-ch4-vivaha-election', 'Chapter 4, v.17 (Chapter 4 Sanskrit transcription)', MM,
    'மணமகளின் ஜன்ம லக்னமே திருமண நேர லக்னமாக வரக்கூடாது.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-groom-janma-rasi-exclusion', 'lagnaRasiNumber', 'neqPath',
    'groom.birthRasiNumber', 'mm-ch4-vivaha-election', 'Chapter 4, v.17 (Chapter 4 Sanskrit transcription)', MM,
    'மணமகனின் ஜன்ம ராசியே திருமண நேர லக்னமாக வரக்கூடாது.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-groom-janma-lagna-exclusion', 'lagnaRasiNumber', 'neqPath',
    'groom.birthLagnaNumber', 'mm-ch4-vivaha-election', 'Chapter 4, v.17 (Chapter 4 Sanskrit transcription)', MM,
    'மணமகனின் ஜன்ம லக்னமே திருமண நேர லக்னமாக வரக்கூடாது.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-lagna-navamsa-clear', 'martandaLagnaNavamsaClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.31 (Chapter 4 Sanskrit transcription)', MM,
    'லக்னத்தின் இறுதி நவாம்சம் தவிர்க்கப்பட வேண்டும்; சர ராசியில் சர நவாம்சம் வரக்கூடாது; வர்கோத்தம விதிவிலக்கு தனியே பொருந்தும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-sun-fourteenth-nakshatra-exclusion', 'nakshatra.number', 'neqPath',
    'sunFourteenthNakshatraNumber', 'mm-ch4-vivaha-election', 'Chapter 4, v.17', MM,
    'சூரியன் இருக்கும் நட்சத்திரத்திலிருந்து 14ஆம் நட்சத்திரம் திருமண நேர நட்சத்திரமாக வரக்கூடாது.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-vishti-karana-exclusion', 'martandaVishtiClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.18', MM,
    'விஷ்டி கரணம் வரும் அரைத் திதி நேரத்தைத் தவிர்க்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-transition-junction-exclusion', 'martandaTransitionClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.18', MM,
    'திதி, நட்சத்திரம் அல்லது யோகம் மாறிய பின் இரண்டு கடிகை தவிர்க்கப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-planetary-ingress-exclusion', 'martandaPlanetaryIngressClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.17', MM,
    'கிரகம் ராசி மாறிய பின் நூலில் கூறிய கிரகத்திற்குரிய கடிகை நேரத்தைத் தவிர்க்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-season-junction-exclusion', 'martandaSeasonJunctionClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.18', MM,
    'ருது சந்தியைச் சுற்றிய 66 கடிகைத் தடையைத் தவிர்க்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-gandanta-exclusion', 'martandaGandantaClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.19', MM,
    'நட்சத்திர, பூர்ண திதி மற்றும் ராசி கண்டாந்த நேரங்களைத் தவிர்க்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-daypart-exclusion', 'martandaDayPartsClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.20', MM,
    'யமார்த்தம், குளிகை, காலம், கண்டகம், யமகண்டம் ஆகிய பகல் நேரப் பகுதிகளைத் தவிர்க்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-day-muhurta-segment-exclusion', 'martandaVivahaMuhurtaSegmentClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.21', MM,
    'வெள்ளி 9, திங்கள் 9, வியாழன் 12, சனி 1 ஆகிய பகல் முகூர்த்தப் பகுதிகளைத் தவிர்க்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-nakshatra-visha-exclusion', 'martandaNakshatraVishaClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, vv.22–23', MM,
    'ஒவ்வொரு நட்சத்திரத்திற்கான அளவுக்குப் பின் வரும் நான்கு கடிகை விஷ நேரத்தைத் தவிர்க்க வேண்டும்; சந்திரன்/லக்ன விதிவிலக்குகள் பொருந்தும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-lagna-five-good-planets', 'martandaLagnaFiveGoodPlanetsClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.31 (Chapter 4 Sanskrit transcription)', MM,
    'திருமண லக்னத்திலிருந்து 12 பாவங்களிலும் உள்ள ஒன்பது கிரகங்களின் சுப/அசுப நிலையை 4.24 விதிகளுடன் கணக்கிட்டு குறைந்தது ஐந்து நல்ல கிரகங்கள் இருக்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),

  // The following Chapter 4 conditions belong to the single Mārtaṇḍa book rule set.
  // Only conditions whose inputs are calculated below are active.
  rule('mm-vivaha-firstborn-month-jyeshtha-pending', 'martandaFirstbornMonthAndJyeshthaClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.13 (Chapter 4 Sanskrit transcription)', MM,
    'முதற்பிறந்த இருவருக்கான ஜ்யேஷ்ட மாதத் தடையும் முதற்பிறந்தவரின் பிறந்த மாதத் தடையும் தனியாக மதிப்பிடப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-malefic-star-association', 'martandaMaleficNakshatraAssociationClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.14', MM,
    'திருமண நட்சத்திரத்துடன் பாபகிரகம் இணைந்துள்ளதா அல்லது அந்த நட்சத்திரத்தை விட்டு உடனடியாக வெளியேறியுள்ளதா என்பதைச் சரிபார்க்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-malefic-star-upcoming-pending', 'martandaMaleficStarUpcomingClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.14', MM,
    'திருமண நட்சத்திரத்திற்குள் பாபகிரகம் விரைவில் நுழைய உள்ளதா என்பதற்கான அணுகும் நேர அளவு இன்னும் தனியாக மதிப்பிடப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-nakshatra-vedha', 'martandaNakshatraVedhaClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, vv.14–15', MM,
    'திருமணத்திற்குரிய எட்டு நட்சத்திர வேதை ஜோடிகள்; பாபகிரகம் என்றால் முழு நட்சத்திரமும், சுபகிரகம் என்றால் பொருந்தும் பாதமும் தவிர்க்கப்படும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-latta-pending', 'martandaLattaClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.16 (Chapter 4 Sanskrit transcription)', MM,
    'கிரகங்களின் லட்டா நட்சத்திரத் தடை தனியாகக் கணக்கிடப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-eclipse-star-six-month-pending', 'martandaEclipseSixMonthsClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.17', MM,
    'கிரகண நட்சத்திரம், அதனுடன் வரும் சந்திர ராசி/லக்னம் மற்றும் கிரகணத்துக்கு உரிய ஆறு மாதத் தடையைத் தனியாகக் கணக்கிட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-eclipse-utpata-pending', 'martandaEclipseAndUtpataClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.18', MM,
    'கிரகணத்திற்கு முன்/பின் நாட்கள், உற்பாதத்திற்குப் பின் ஏழு நாட்கள் மற்றும் தூமகேது உதய நேரம் தனியாகச் சரிபார்க்கப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-ekargala-yoga-end-pending', 'martandaEkargalaAndYogaEndClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.19', MM,
    'குறிப்பிட்ட யோகங்களின் முடிவில் வரும் சந்தாயுதம் மற்றும் வார நட்சத்திரத்திலிருந்து சூரிய நட்சத்திரம் வரை அபிஜித் உட்பட எண்ணும் ஏகார்கல விதி கணக்கிடப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),

  rule('mm-vivaha-lagna-graha-varga-pending', 'martandaLagnaGrahaVargaClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, vv.24–27, 30–37 (Chapter 4 Sanskrit transcription)', MM,
    'திருமண லக்னத்தில் கிரக இருப்பு, பாவம், பாவ சந்தி, நவாம்சம், வர்க பலம் மற்றும் லக்னக் கணக்கீட்டு விதிகள் முழுமையாக மதிப்பிடப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-kartari', 'martandaKartariClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.28 (Chapter 4 Sanskrit transcription)', MM,
    'சந்திரன் அல்லது லக்னத்திலிருந்து 12/2 இடங்களில் பாபகிரகங்கள் தரும் கர்த்தரி தோஷம், அதன் வலிமை மற்றும் நூலில் கூறிய நீக்க விதிகள் மதிப்பிடப்படுகின்றன.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-daytime-hora', 'martandaHoraClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.32 (Chapter 4 Sanskrit transcription)', MM,
    'பகல் நேரத்தில் சூரிய உதயத்திலிருந்து 12 ஹோரைகளின் அதிபதியை வாராதிபதியிலிருந்து கணக்கிட்டு, பாபகிரக நாளில் பாபகிரக ஹோரையைத் தவிர்க்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-lagna-navamsa-lord-support', 'martandaLagnaNavamsaLordsClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.32 (Chapter 4 Sanskrit transcription)', MM,
    'மணமகனுக்கான லக்னம்/லக்ன நவாம்சம் அவற்றின் சொந்த அல்லது பரஸ்பர அதிபதிகளால் சேர்க்கப்படவோ பார்க்கப்படவோ வேண்டும்; மணமகளுக்கு அவற்றின் ஏழாம் இட அமைப்புகள் அதேபோல் மதிப்பிடப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-pata', 'martandaPataClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.29 (Chapter 4 Sanskrit transcription)', MM,
    'திதி எண்ணையும் லக்ன ராசி எண்ணையும் கூட்டி ஒன்பதால் வகுத்த மீதி மூலம் பாத தோஷத்தை அறிய வேண்டும்; லக்னம் வலிமையற்றபோது மட்டுமே தொடர்புடைய நாள்/நிகழ்ச்சி தடைகள் செயல்படும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-lagna-shadvarga', 'martandaLagnaShadvargaClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, vv.34–35 (Chapter 4 Sanskrit transcription)', MM,
    'ராசி, ஹோரா, த்ரேக்காணம், நவாம்சம், துவாதசாம்சம், திரிம்சாம்சம் ஆகிய ஆறு வர்கங்களில் குறைந்தது நான்கு நல்ல வர்கங்கள் லக்னத்திற்கு இருக்க வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-v33-seventh-affliction', 'martandaV33SeventhAfflictionClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.33 (Chapter 4 Sanskrit transcription)', MM,
    'லக்னம் அல்லது சந்திரனிலிருந்து ஏழாம் பாவத்தில் உள்ள கிரகத் தடையை, சூரியன் 3/6/11-இல் இருப்பது அல்லது கேந்திர/திரிகோண சுபகிரகம் சந்திரனைப் பார்ப்பது போன்ற நூல் விதிவிலக்குகளுடன் மதிப்பிட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-janma-ashtama-pending', 'martandaJanmaAshtamaLagnaClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, vv.30–32 (Chapter 4 Sanskrit transcription)', MM,
    'மணமக்களின் ஜன்ம ராசி/லக்னத்திலிருந்து எட்டாம் இடம், அதன் அதிபதி, நவாம்சம் மற்றும் லக்னப் பொருத்தமற்ற விலக்குகள் மதிப்பிடப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-v33-sine-step-pending', 'martandaV33SineConditionClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.33 (Chapter 4 Sanskrit transcription)', MM,
    'சந்திரன்–லக்னம் இடைவெளியின் ஜ்யா/சைன் கணக்கில் வரும் 200 மற்றும் 54 என்ற அளவுகளின் துல்லியப் பயன்பாடு கிடைத்த மூல உரையில் தெளிவில்லை; உறுதி செய்யாமல் வகைப்படுத்த வேண்டாம்.',
    null, 'source-text-transcribed-book-witness'),
  rule('mm-vivaha-godhuli-exception-pending', 'martandaGodhuliExceptionClear', 'eq',
    true, 'mm-ch4-vivaha-election', 'Chapter 4, v.38 (Chapter 4 Sanskrit transcription)', MM,
    'கோதூளி நேரம் அவசர/விதிவிலக்கு நேரமாக மட்டுமே, தனியான பஞ்சாங்க மற்றும் கிரக நிபந்தனைகளுடன் பரிசீலிக்கப்பட வேண்டும்.',
    null, 'source-text-transcribed-book-witness')
], 'Single Muhūrta Mārtaṇḍa marriage-election rule set, evaluated as one runtime authority on every candidate time window. Implemented: v.14 auspicious marriage-star list, malefic-star association and marriage-only vedha (vv.14–15); v.17 bride/groom Janma-star, Janma-Rāśi and Janma-Lagna exclusions, Sun 14th-star exclusion and planetary sign-ingress intervals; v.18 Vishti, tithi/nakshatra/yoga junction and seasonal-junction intervals; v.19 computable star/tithi/Rāśi Gandānta; v.20 daytime Yamardha/Kulika/Kāla/Kaṇṭaka/Yamaghanta; v.21 weekday–nakshatra pairs and specified daytime Muhurta segments; vv.22–23 scaled Nakshatra-viṣa intervals; v.28 Kartari from Lagna and Moon with the listed cancellation checks; v.29 conditional Pāta remainder; v.31 Moon-Rāśi/Lagna-Navāṃśa exclusions and minimum five good planets in the 12 houses; v.32 Hora-Lagna longitude (2 × Lagna − Sun), daytime planetary Hora and Lagna/Navāṃśa lord support for both partners; v.33 seventh-from-Lagna/Moon affliction and its explicit cancellations; v.34 graded planetary aspects; vv.34–35 six-varga placements and the four-good-varga Lagna threshold. Pending or conditional: v.13 first-born/Jyeṣṭha and birth-month branches (birth Panchanga inputs required); v.14 upcoming malefic-star approach interval (no numeric approach window specified); v.16 Latta (the text limits this to Malwa, so it is not applied without verified regional context); v.17 eclipse-star six-month restriction; v.18 eclipse/utpata/comet periods; v.19 Chandāyudha and Ekargala yoga rules; vv.24–27 full planetary-placement/cancellation and bhava-cusp strength evaluation; v.30 Janma-aṣṭama/7th-sign and Navāṃśa friendship exceptions; v.32 nighttime Hora; v.33 exact Moon–Lagna sine/200 and 54 step (the source transcription itself marks this unclear); vv.36–37 independent traditional Lagna-time calculation; v.38 Godhuli exception. The v.13 historical underage-age advice is never used to recommend underage marriage. Chapter 4 verses 4.1–4.12 compatibility remain separate from time-window filtering.');
const KP_VIVAHA_BIRTHSTAR = sourceSet('kalaprakashika', 'Kālaprakāśikā', KP, [
  rule('kp-vivaha-firstborn-son-janma-star-avoidance', 'nakshatra.number', 'neqPath',
    'groom.birthNakshatraNumber', 'kp-14-1-vivaha', 'Chapter XIV, pp.79–86 (1917 library-scan OCR)', KP,
    'முதற்பிறந்த ஆண் மகனின் திருமணத்தில் மட்டும் ஜன்ம நட்சத்திரத்தைத் தவிர்க்க வேண்டும்; பெண்கள் மற்றும் பிற மகன்களுக்கு இந்தத் தடை பொருந்தாது.',
    { path: 'groom.isFirstBornSon', operator: 'eq', value: true },
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-vivaha-firstborn-son-birth-month-pending', 'groom.birthMonthConflict', 'eq',
    false, 'kp-14-1-vivaha', 'Chapter XIV, pp.79–86 (1917 library-scan OCR)', KP,
    'முதற்பிறந்த மணமகனின் பிறந்த மாதத்தைத் தவிர்க்க வேண்டும்; மாத ஒப்பீடு இன்னும் கணக்கிடப்படவில்லை.',
    { path: 'groom.isFirstBornSon', operator: 'eq', value: true },
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-vivaha-firstborn-son-birth-day-pending', 'groom.birthWeekdayConflict', 'eq',
    false, 'kp-14-1-vivaha', 'Chapter XIV, pp.79–86 (1917 library-scan OCR)', KP,
    'முதற்பிறந்த மணமகனின் பிறந்த கிழமையைத் தவிர்க்க வேண்டும்; நாள் ஒப்பீடு இன்னும் கணக்கிடப்படவில்லை.',
    { path: 'groom.isFirstBornSon', operator: 'eq', value: true },
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-vivaha-krishna-late-tithi-exclusion', 'tithi.number', 'notIn',
    [24, 25, 26, 27, 28, 29, 30], 'kp-14-vivaha-election', 'Chapter XIV, pp.79–86 (1917 library-scan OCR)', KP,
    'கிருஷ்ண பக்ஷ அஷ்டமிக்குப் பிந்தைய திதிகள் திருமணத்திற்கு அசுபம்.', null,
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-vivaha-lunar-month-exclusions', 'lunarMonthNumber', 'notIn',
    [4, 6, 9, 11], 'kp-14-vivaha-election', 'Chapter XIV, p.85 (1917 first-edition scan; amanta reckoning)', KP,
    'ஆஷாடம், பாத்ரபதம், மார்கசீர்ஷம், மாகம் ஆகிய நான்கு சந்திர மாதங்களைத் தவிர்க்க வேண்டும். இக்கணக்கீட்டில் அமாவாசை முடிந்ததும் அடுத்த அமாந்த மாதம் தொடங்கும்; மாதம் உள்ளூர் சூரிய உதயத்திலும், நேரச் சாளரங்களில் புதிய அமாவாசை எல்லை கடந்த பிறகும் தனித்தனியாக மதிப்பிடப்படும்.', null,
    'primary-scan-month-names-confirmed-amanta-calendar-convention'),
  rule('kp-vivaha-lagna-sign-exclusions', 'lagnaRasiNumber', 'notIn',
    [1, 10, 8, 12], 'kp-14-vivaha-election', 'Chapter XIV, pp.80–81 (1917 library-scan OCR)', KP,
    'மேஷம், மகரம், விருச்சிகம், மீனம் லக்னங்களைத் தவிர்க்க வேண்டும்; பிற ராசிகளில் மத்திம வகையும் தனியே உள்ளது.', null,
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-vivaha-weekday-exclusions', 'vara.index', 'notIn',
    [0, 2, 6], 'kp-14-vivaha-election', 'Chapter XIV, pp.80–81 (1917 library-scan OCR)', KP,
    'ஞாயிறு, செவ்வாய், சனி தவிர்க்கப்பட வேண்டும்.', null,
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-vivaha-bride-jupiter-gochara-pending', 'bride.jupiterFromJanmaRasiHouse', 'notIn',
    [1, 3, 4, 6, 8, 10, 11], 'kp-14-vivaha-election', 'Chapter XIV, p.80 (1917 library-scan OCR)', KP,
    'மணமகளின் ஜன்ம ராசியிலிருந்து 1, 3, 4, 6, 8, 10, 11-ஆம் இடங்களில் குரு சஞ்சரிப்பதைத் தவிர்க்க வேண்டும்; கோச்சாரக் கணக்கு இன்னும் இணைக்கப்படவில்லை.', null,
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-vivaha-bride-jupiter-age-condition-pending', 'bride.marriageAgeRuleComputed', 'eq',
    true, 'kp-14-vivaha-election', 'Chapter XIV, p.80 (1917 library-scan OCR)', KP,
    'மணமகளின் 5, 6 அல்லது 7ஆம் வயது ஆண்டில் குரு சுபமாக உள்ளதா என்பது தனி வயது/கோச்சார மதிப்பீடு; இது விருப்பத் தரக் கிளை, நேரடி தோஷ விலக்கு அல்ல.', null,
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-vivaha-seventh-house-occupancy-pending', 'marriageLagna.seventhHouseOccupiedByPlanet', 'eq',
    false, 'kp-14-vivaha-election', 'Chapter XIV, pp.81–83 (1917 library-scan OCR)', KP,
    'திருமண லக்னத்தின் ஏழாம் வீட்டில் கிரக இருப்பு உள்ளதா என்பதை மூல விதிப்படி கணக்கிட வேண்டும்.', null,
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-vivaha-venus-jupiter-rise-combust-pending', 'kpVivahaVisibilityWindowsClear', 'eq',
    true, 'kp-14-vivaha-election', 'Chapter XIV, p.82 (1917 library-scan OCR)', KP,
    'சுக்கிர/குரு உதயத்திற்குப் பிந்தைய நாட்கள் மற்றும் அஸ்தத்திற்கு முந்தைய நாட்கள் தனித்தனியாகக் கணக்கிடப்பட வேண்டும்.', null,
    'primary-library-scan-OCR-text-locator-only')
], 'Partial: the 1917 Chapter XIV time-selection rules record late-Krishna tithi, the four prohibited lunar months, Lagna signs and weekdays. Chapter IX pp.57–60 in the same work explicitly reckons its named lunar months from the New Moon, establishing the Amanta convention used by the Chapter XIV month exclusions. The ordinary month restriction is executable per window; adhika/kshaya and additional month exceptions remain separate/unclassified. First-born birth month/day, planetary house combinations, visibility windows, bride-age quality branch and additional exceptions remain pending. Chapter XIII horoscope matching is not imported into this time-window set.');

const KP_UPANAYANA = sourceSet('kalaprakashika', 'Kālaprakāśikā', KP, [
  rule('kp-upanayana-chaitra-vaishakha-solar-branch', 'sunRasiNumber', 'in',
    [1, 2], 'kp-7-upanayana', 'Chapter VII, pp.43–44 (1917 first-edition scan)', KP,
    'முதல் மாதக் கிளை: சித்திரை / வைகாசி; சூரியன் மேஷம் / ரிஷபத்தில்.',
    [{ path: 'upanayanaMonthBranch', operator: 'eq', value: 'chaitra-vaishakha' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upanayana-jyeshtha-ashadha-solar-branch', 'sunRasiNumber', 'in',
    [3, 4], 'kp-7-upanayana', 'Chapter VII, pp.43–44 (1917 first-edition scan)', KP,
    'இரண்டாம் மாதக் கிளை: ஆனி / ஆடி; சூரியன் மிதுனம் / கடகத்தில்.',
    [{ path: 'upanayanaMonthBranch', operator: 'eq', value: 'jyeshtha-ashadha' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upanayana-aswayuja-krittika-solar-branch', 'sunRasiNumber', 'in',
    [7, 8], 'kp-7-upanayana', 'Chapter VII, pp.43–44 (1917 first-edition scan)', KP,
    'மூன்றாம் மாதக் கிளை: ஐப்பசி / கார்த்திகை; சூரியன் துலாம் / விருச்சிகத்தில்.',
    [{ path: 'upanayanaMonthBranch', operator: 'eq', value: 'aswayuja-krittika' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upanayana-uttarayana-season-preference-pending', 'sunRasiNumber', 'in',
    [10, 11, 12, 1, 2, 3], 'kp-7-upanayana', 'Chapter VII, p.44 (1917 first-edition scan)', KP,
    'உத்தராயணம் சிறந்த காலம் என்று கூறும் பொதுப் பருவ முன்னுரிமை; வேறுபட்ட மாதக் கிளைகளுடன் இதன் தொடர்பு முழுமையாக ஒப்பிடப்படாததால் இன்னும் செயல்படுத்தப்படவில்லை.', null,
    'primary-library-scan-OCR-text-locator-only')
], 'Partial primary-scan subset: the three distinct solar-month branches are represented and require explicit branch selection. The general Uttarayana preference, age, Veda-lord strength/combustion and planetary conditions remain pending.',
'https://archive.org/details/pli.kerala.rare.10320');

const KP_CHUDAKARANA = sourceSet('kalaprakashika', 'Kālaprakāśikā', KP, [
  rule('kp-choula-uttarayana-solar-signs', 'sunRasiNumber', 'in',
    [10, 11, 12, 1, 2, 3], 'kp-5-chudakarana', 'Chapter V, p.37 (1917 first-edition scan)', KP,
    'சூடாகரணம் உத்தராயணத்தில் மட்டும்; மகரம் முதல் மிதுனம் வரையிலான சூரிய நிரயண ராசிகள். தட்சிணாயனம் இந்த மூலத்தில் அனுமதிக்கப்படவில்லை.', null,
    'primary-library-scan-OCR-text-locator-only')
], 'Partial primary-scan subset: the Uttarayana solar-sign window is represented. The six individual solar-sign benefit gradings and other source conditions remain pending.',
'https://archive.org/details/pli.kerala.rare.10320');

const KP_UPAKARMA = sourceSet('kalaprakashika', 'Kālaprakāśikā', KP, [
  rule('kp-upakarma-no-adhika-month', 'lunarMonth.adhika', 'eq',
    false, 'kp-9-upakarma', 'Chapter IX, p.58 and footnote (1917 first-edition scan)', KP,
    'அதிக மாதத்தில் உபாகர்மம் செய்யக்கூடாது; மூலத்தின் Athimasam தடையை அமாந்த அதிக மாதத்துடன் ஒப்பிடுகிறது.', null,
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-yajur-ashadha-month', 'lunarMonthNumber', 'eq',
    4, 'kp-9-upakarma', 'Chapter IX, pp.57–58 (1917 first-edition scan)', KP,
    'யஜுர்வேதிகளுக்கு ஆஷாட அமாவாசைக்குப் பின் வரும் ஆஷாட பௌர்ணமி; அமாந்த மாத எண் 4.', 
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'yajur' },
     { path: 'upakarmaRegion', operator: 'eq', value: 'south-of-narmada' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-yajur-north-shravana-or-proshtapadha', 'lunarMonthNumber', 'in',
    [5, 6], 'kp-9-upakarma', 'Chapter IX, p.58 (1917 first-edition scan)', KP,
    'நர்மதைக்கு வடக்கே சிம்ம சூரியனுடன் சிராவண அல்லது ப்ரோஷ்டபத பௌர்ணமி மாதத் தேர்வு.',
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'yajur' },
     { path: 'upakarmaRegion', operator: 'eq', value: 'north-of-narmada' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-yajur-purnima', 'tithi.number', 'eq',
    15, 'kp-9-upakarma', 'Chapter IX, p.57 (1917 first-edition scan)', KP,
    'யஜுர்வேத உபாகர்மத்திற்கு பௌர்ணமி திதி அவசியம்.',
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'yajur' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-south-cancer-sun', 'sunRasiNumber', 'eq',
    4, 'kp-9-upakarma', 'Chapter IX, p.58 (1917 first-edition scan)', KP,
    'நர்மதைக்கு தெற்கே இருப்பவர்களுக்கு சூரியன் கடகத்தில் இருக்கும் காலம்.',
    [{ path: 'upakarmaVeda', operator: 'in', value: ['yajur', 'rig'] },
     { path: 'upakarmaRegion', operator: 'eq', value: 'south-of-narmada' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-north-leo-sun', 'sunRasiNumber', 'eq',
    5, 'kp-9-upakarma', 'Chapter IX, p.58 (1917 first-edition scan)', KP,
    'நர்மதைக்கு வடக்கே இருப்பவர்களுக்கு சூரியன் சிம்மத்தில் இருக்கும் காலம்.',
    [{ path: 'upakarmaVeda', operator: 'in', value: ['yajur', 'rig'] },
     { path: 'upakarmaRegion', operator: 'eq', value: 'north-of-narmada' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-rig-south-ashadha-month', 'lunarMonthNumber', 'eq',
    4, 'kp-9-upakarma', 'Chapter IX, pp.57–58 (1917 first-edition scan)', KP,
    'ரிக்வேதிகளுக்கு தெற்குப் பிராந்தியத்தில் ஆஷாட பௌர்ணமி மாதம்.',
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'rig' },
     { path: 'upakarmaRegion', operator: 'eq', value: 'south-of-narmada' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-rig-north-months', 'lunarMonthNumber', 'in',
    [5, 6], 'kp-9-upakarma', 'Chapter IX, p.58 (1917 first-edition scan)', KP,
    'ரிக்வேதிகளுக்கு வடக்குப் பிராந்தியத்தில் சிராவண / ப்ரோஷ்டபத பௌர்ணமி மாதத் தேர்வு.',
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'rig' },
     { path: 'upakarmaRegion', operator: 'eq', value: 'north-of-narmada' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-rig-purnima', 'tithi.number', 'eq',
    15, 'kp-9-upakarma', 'Chapter IX, p.57 (1917 first-edition scan)', KP,
    'ரிக்வேதிகளுக்கும் பௌர்ணமி திதியே அடிப்படை.',
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'rig' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-rig-shravana-star', 'nakshatra.number', 'eq',
    22, 'kp-9-upakarma', 'Chapter IX, p.57 (1917 first-edition scan)', KP,
    'ரிக்வேதிகளுக்கு அதே பௌர்ணமி நேரத்தில் திருவோணம் நட்சத்திரம் வேண்டும்.',
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'rig' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-samaveda-shravana-month', 'lunarMonthNumber', 'eq',
    5, 'kp-9-upakarma', 'Chapter IX, p.57 (1917 first-edition scan)', KP,
    'சாமவேதிகளுக்கு ஆவணி அமாந்த மாதம்.',
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'sama' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-samaveda-panchami', 'tithi.number', 'eq',
    5, 'kp-9-upakarma', 'Chapter IX, p.57 (1917 first-edition scan)', KP,
    'சாமவேதிகளுக்கு சுக்ல பக்ஷ பஞ்சமி.',
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'sama' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-samaveda-hasta', 'nakshatra.number', 'eq',
    13, 'kp-9-upakarma', 'Chapter IX, p.57 (1917 first-edition scan)', KP,
    'சாமவேதிகளுக்கு ஹஸ்தம் நட்சத்திரம்.',
    [{ path: 'upakarmaVeda', operator: 'eq', value: 'sama' }],
    'primary-library-scan-OCR-text-locator-only'),
  rule('kp-upakarma-malai-masam-pending', 'lunarMonth.malaiMasam', 'eq',
    false, 'kp-9-upakarma', 'Chapter IX, p.58 footnote (1917 first-edition scan)', KP,
    'மலமாசம் / மலைய்மாசம் என OCR-இல் உள்ள இரு பௌர்ணமி மாதத் தடையின் கணக்கீடு இன்னும் உறுதிப்படுத்தப்படவில்லை.', null,
    'primary-library-scan-OCR-text-locator-only')
], 'Partial primary-scan subset: Veda-specific month/tithi/nakshatra branches, Narmada-region solar-sign branch and Athimasam exclusion are represented independently. Malai-masam identification, eclipse and pre-midnight Sankranti exclusions, Moudhya, and the choose-the-fewer-defects exception remain pending.',
'https://www.astrojyoti.com/wp-content/uploads/2019/09/Kalaprakasika_text.pdf');

const PENDING_KP = sourceSet('kalaprakashika', 'Kālaprakāśikā', KP, NO_RULES,
  'No ceremony-specific election rule passage has yet been extracted into the runtime catalogue.');
const NS_VIVAHA = sourceSet('nirnaya-sindhu', 'Nirṇaya Sindhu', NS, [
  rule('ns-vivaha-uttarayana', 'sunRasiNumber', 'in',
    [10, 11, 12, 1, 2, 3], 'ns-2-ayana-vivaha', 'Pariccheda 2, Ayana-nirṇaya (1949 e-text; printed-page concordance pending)', NS,
    'திருமணத்திற்கு உத்தராயணம் சிறந்தது; தட்சிணாயணம் நிந்திக்கப்பட்டுள்ளது.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked'),
  rule('ns-vivaha-nakshatra-selection', 'nakshatra.number', 'in',
    [4, 5, 10, 12, 13, 15, 17, 19, 21, 26, 27],
    'ns-3-vivaha-nakshatra-weekday', 'Vivāha section, p.357 (1949 fifth-edition e-text)', NS,
    'மூலம், அனுஷம், மிருகசீரிடம், ரோகிணி, ஹஸ்தம், ரேவதி, சுவாதி, மகம் மற்றும் உத்தரத் திரயம் திருமண நட்சத்திரங்களாகக் குறிப்பிடப்பட்டுள்ளன.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked'),
  rule('ns-vivaha-weekday-exclusions', 'vara.index', 'notIn',
    [0, 2, 6], 'ns-3-vivaha-nakshatra-weekday', 'Vivāha section, p.357 (1949 fifth-edition e-text)', NS,
    'ஞாயிறு, செவ்வாய், சனி தவிர்க்கப்பட வேண்டும்.', null,
    'primary-edition-e-text-transcribed-scan-not-crosschecked')
], 'Partial: 1949 fifth-edition text supplies Uttarayana, the solar-month convention for marriage, and a Ratnamala quotation giving marriage nakshatras and weekday exclusions. This is a quoted authority inside Nirṇaya Sindhu. Other marriage passages and exact page/scan-leaf concordance remain pending.');
const PENDING_NS = sourceSet('nirnaya-sindhu', 'Nirṇaya Sindhu', NS, NO_RULES,
  'No other ceremony-specific rule passage has yet been extracted into the runtime catalogue.');
const NS_PRATISHTHA = sourceSet('nirnaya-sindhu', 'Nirṇaya Sindhu', NS, [
  rule('ns-pratishtha-tithi-selection', 'tithi.number', 'in',
    [1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 15],
    'ns-45-9-pratishtha', 'Pariccheda 3, Mūrti-pratiṣṭhā-nirṇaya, passage 45.9', NS,
    'பிரதிஷ்டைக்கான மத்ஸ்ய புராண மேற்கோளில் சுப பலன் தரும் திதிகள் மட்டும்.', null,
    'source-text-transcribed-edition-page-not-located'),
  rule('ns-pratishtha-nakshatra-selection', 'nakshatra.number', 'in',
    [1, 4, 5, 8, 12, 13, 15, 17, 18, 19, 20, 21, 22, 25, 26, 27],
    'ns-45-9-pratishtha', 'Pariccheda 3, Mūrti-pratiṣṭhā-nirṇaya, passage 45.9', NS,
    'பிரதிஷ்டைக்கு மத்ஸ்ய மேற்கோளில் பாராட்டப்பட்ட நட்சத்திரங்கள்.', null,
    'source-text-transcribed-edition-page-not-located')
], 'Partial: passage 45.9 tithi and nakshatra selection only. Month variants, deity-specific exceptions and installation-type distinctions remain pending.');

const EMPTY = Object.freeze([]);
const GP_ONLINE = ONLINE_CEREMONY_WEBSITE_SOURCES.garudaPeople;
const OXFORD_DEATH = ONLINE_CEREMONY_WEBSITE_SOURCES.oxfordDeath;
const DHANISHTA_PANCHAKA_WEB = sourceSet(
  GP_ONLINE.id,
  GP_ONLINE.title,
  GP_ONLINE.url,
  [
    rule(
      'gp-dhanishta-death-revathi-stars',
      'death.nakshatra.number',
      'notIn',
      [24,25,26,27],
      'garuda-preta-4-176-183',
      'Preta Khaṇḍa 4.176–183 (online translation)',
      GP_ONLINE.url,
      'இறந்த நேரத்தில் சதயம் முதல் ரேவதி வரையிலான நட்சத்திரங்கள் இருந்தனவா என்பதைச் சரிபார்க்க வேண்டும்; தனிஷ்டாவின் பிற்கால இரண்டு பாதங்களுக்கான தனி சோதனை கீழே உள்ளது.',
      null,
      'secondary-web-translation-needs-sampradaya-review'
    ),
    rule(
      'gp-dhanishta-death-last-two-padas',
      'death.nakshatra.pada',
      'notIn',
      [3,4],
      'garuda-preta-4-176-183',
      'Preta Khaṇḍa 4.176–183 (online translation)',
      GP_ONLINE.url,
      'இறந்த நேரத்தில் தனிஷ்டா நட்சத்திரத்தின் 3 அல்லது 4ஆம் பாதம் இருந்தால் பஞ்சகத்தில் நிகழ்ந்ததாக இந்த உரைச் சோதனை குறிக்கிறது.',
      { path: 'death.nakshatra.number', operator: 'eq', value: 23 },
      'secondary-web-translation-needs-sampradaya-review'
    ),
    rule(
      'gp-dhanishta-cremation-revathi-stars',
      'nakshatra.number',
      'notIn',
      [24,25,26,27],
      'garuda-preta-4-176-183',
      'Preta Khaṇḍa 4.176–183 (online translation)',
      GP_ONLINE.url,
      'தேர்ந்தெடுத்த தகன நேரம் சதயம் முதல் ரேவதி வரையிலான பஞ்சக நட்சத்திரங்களில் உள்ளதா என்பதைச் சரிபார்க்கிறது.',
      null,
      'secondary-web-translation-needs-sampradaya-review'
    ),
    rule(
      'gp-dhanishta-cremation-last-two-padas',
      'nakshatra.pada',
      'notIn',
      [3,4],
      'garuda-preta-4-176-183',
      'Preta Khaṇḍa 4.176–183 (online translation)',
      GP_ONLINE.url,
      'தனிஷ்டா 3–4ஆம் பாதங்களில் தகன நேரம் வந்தால் பஞ்சகத் தடைச் சுட்டி வழங்குகிறது; 1–2ஆம் பாதங்கள் இதில் சேராது.',
      { path: 'nakshatra.number', operator: 'eq', value: 23 },
      'secondary-web-translation-needs-sampradaya-review'
    )
  ],
  'Secondary online translation of Garuḍa Purāṇa Preta Khaṇḍa 4.176–183. This only detects the stated nakshatra window on the selected candidate/cremation time. It does not replace death-time calculation, family/sampradāya procedure, or a priest-confirmed funeral decision. The source translation and regional application remain to be audited.',
  GP_ONLINE.url
);
const OXFORD_DHANISHTA_CORROBORATION = sourceSet(
  OXFORD_DEATH.id, OXFORD_DEATH.title, OXFORD_DEATH.url, [],
  'Academic comparative witness cites Uttarakhanda 4:176–182 and Saravali 10:25–32 for Pañcaka cremation restrictions and associated śānti rites. Corroborative research source; no independent runtime filter imported.',
  OXFORD_DEATH.url
);
const VEHICLE_ONLINE = ONLINE_CEREMONY_WEBSITE_SOURCES.shreekundliVehicle;
const BUSINESS_ONLINE = ONLINE_CEREMONY_WEBSITE_SOURCES.shreekundli;
const VEHICLE_PURCHASE_WEB_RULES = sourceSet(
  VEHICLE_ONLINE.id,
  VEHICLE_ONLINE.title,
  VEHICLE_ONLINE.url,
  [
    rule(
      'sk-vehicle-favourable-nakshatra',
      'nakshatra.number', 'in',
      [1,4,5,7,8,13,14,15,17,22,23,24,27],
      'sk-vehicle-muhurta-2026-27',
      'Vehicle Purchase Muhurat 2026–27 (online website guide)',
      VEHICLE_ONLINE.url,
      'வாகன வாங்குதல்/டெலிவரிக்கான இணைய வழிகாட்டி பரிந்துரைக்கும் நட்சத்திரப் பட்டியல்: அஸ்வினி, ரோகிணி, மிருகசீரிடம், புனர்பூசம், பூசம், ஹஸ்தம், சித்திரை, சுவாதி, அனுஷம், திருவோணம், அவிட்டம், சதயம், ரேவதி.',
      null,
      'secondary-web-source-needs-independent-tradition-review'
    ),
    rule(
      'sk-vehicle-tithi-exclusions',
      'tithi.number', 'notIn',
      [4,8,9,14,30],
      'sk-vehicle-muhurta-2026-27',
      'Vehicle Purchase Muhurat 2026–27 (online website guide)',
      VEHICLE_ONLINE.url,
      'அந்த இணைய வழிகாட்டி ரிக்த திதிகள், அஷ்டமி மற்றும் அமாவாசையை விலக்குகிறது.',
      null,
      'secondary-web-source-needs-independent-tradition-review'
    ),
    rule(
      'sk-vehicle-weekday-exclusions',
      'vara.index', 'notIn',
      [2,6],
      'sk-vehicle-muhurta-2026-27',
      'Vehicle Purchase Muhurat 2026–27 (online website guide)',
      VEHICLE_ONLINE.url,
      'செவ்வாய் மற்றும் சனிக்கிழமைகளை வாகன வாங்குதல்/டெலிவரிக்கு விலக்குகிறது.',
      null,
      'secondary-web-source-needs-independent-tradition-review'
    ),
    rule(
      'sk-vehicle-kharmas-sun-sign-exclusion',
      'sunRasiNumber', 'notIn',
      [9,12],
      'sk-vehicle-muhurta-2026-27',
      'Vehicle Purchase Muhurat 2026–27 (online website guide)',
      VEHICLE_ONLINE.url,
      'கார்மாஸ் எனக் குறிப்பிடப்படும் சூரியன் தனுசு அல்லது மீன ராசியில் இருக்கும் காலத்தைத் தவிர்க்கிறது.',
      null,
      'secondary-web-source-needs-independent-tradition-review'
    )
  ],
  'Partial contemporary website guidance only. The listed nakshatra, tithi, weekday and Kharmas checks are evaluated for research visibility. Vishti/Karana, yoga mapping, family tradition and primary textual concordance remain incomplete, so this website cannot certify a final auspicious result.',
  VEHICLE_ONLINE.url
);
const BUSINESS_ONLINE_RULES = sourceSet(
  BUSINESS_ONLINE.id,
  BUSINESS_ONLINE.title,
  BUSINESS_ONLINE.url,
  [
    rule(
      'sk-business-favourable-nakshatra',
      'nakshatra.number', 'in',
      [8,17,27],
      'sk-business-start-guide',
      'Shubh Muhurat 2026–27, Business & New Ventures (online website guide)',
      BUSINESS_ONLINE.url,
      'தொழில் தொடக்கத்திற்காக புஷ்யம், அனுஷம், ரேவதி நட்சத்திரங்களை அந்த இணைய வழிகாட்டி பரிந்துரைக்கிறது.',
      null,
      'secondary-web-source-needs-independent-tradition-review'
    ),
    rule(
      'sk-business-favourable-weekday',
      'vara.index', 'in',
      [3,4],
      'sk-business-start-guide',
      'Shubh Muhurat 2026–27, Business & New Ventures (online website guide)',
      BUSINESS_ONLINE.url,
      'புதன் அல்லது வியாழக்கிழமைகளை தொழில் தொடக்கத்திற்கு அந்த இணைய வழிகாட்டி பரிந்துரைக்கிறது.',
      null,
      'secondary-web-source-needs-independent-tradition-review'
    ),
    rule(
      'sk-business-tithi-exclusions',
      'tithi.number', 'notIn',
      [4,9,14,30],
      'sk-business-start-guide',
      'Shubh Muhurat 2026–27, Business & New Ventures (online website guide)',
      BUSINESS_ONLINE.url,
      'அமாவாசை மற்றும் ரிக்த திதிகளை தொழில் தொடக்கத்திற்கு விலக்குகிறது.',
      null,
      'secondary-web-source-needs-independent-tradition-review'
    )
  ],
  'Partial contemporary website guidance only. These web-derived business-start checks are independent from Muhurtacintamani and other textual rules, and do not make a final eligibility decision.',
  BUSINESS_ONLINE.url
);
const ONLINE_CEREMONY_SOURCE_RULE_SETS = Object.freeze({
  ...Object.fromEntries(ONLINE_CEREMONY_EVENT_TYPES.map(item => {
    const sources = item.sourceIds.map(key => ONLINE_CEREMONY_WEBSITE_SOURCES[key]).filter(Boolean);
    const sets = item.id === 'dhanishta-panchaka-review'
      ? [DHANISHTA_PANCHAKA_WEB, OXFORD_DHANISHTA_CORROBORATION]
      : item.id === 'vehicle-delivery'
        ? [VEHICLE_PURCHASE_WEB_RULES,
            ...sources.filter(source => source.id !== VEHICLE_ONLINE.id).map(source =>
              sourceSet(source.id, source.title, source.url, [], source.scope, source.url))]
        : sources.map(source => sourceSet(
            source.id, source.title, source.url, [], source.scope, source.url
          ));
    return [item.id, Object.freeze(sets)];
  })),
  'vehicle-purchase': Object.freeze([VEHICLE_PURCHASE_WEB_RULES]),
  'business-opening': Object.freeze([BUSINESS_ONLINE_RULES]),
  'office-opening': Object.freeze([BUSINESS_ONLINE_RULES]),
  'shop-opening': Object.freeze([BUSINESS_ONLINE_RULES])
});

export const MUHURTHAM_SOURCE_RULE_SETS = Object.freeze({
  namakarana: Object.freeze([MC_NAMAKARANA, DS_NAMAKARANA, MM_GENERAL_RULES, PENDING_KP, PENDING_NS]),
  annaprasana: Object.freeze([MC_ANNAPRASHANA, DS_ANNAPRASHANA, MM_GENERAL_RULES, PENDING_KP, PENDING_NS]),
  chudakarana: Object.freeze([MC_CHUDAKARANA, DS_CHUDAKARANA, KP_CHUDAKARANA, MM_GENERAL_RULES, PENDING_KP, PENDING_NS]),
  vivaha: Object.freeze([MC_VIVAHA, DS_VIVAHA, MM_VIVAHA_RULES, KP_VIVAHA_BIRTHSTAR, NS_VIVAHA]),
  vidyarambha: Object.freeze([MC_VIDYARAMBHA, PENDING_DS('vidyarambha'), MM_GENERAL_RULES, PENDING_KP, PENDING_NS]),
  upanayana: Object.freeze([MC_UPANAYANA, PENDING_DS('upanayana'), KP_UPANAYANA, MM_GENERAL_RULES, PENDING_KP, PENDING_NS]),
  grihapravesha: Object.freeze([MC_GRIHAPRAVESHA, PENDING_DS('grihapravesha'), MM_GENERAL_RULES, PENDING_KP, PENDING_NS]),
  vastu: Object.freeze([PENDING_MC('vastu'), PENDING_DS('vastu'), MM_GENERAL_RULES, PENDING_KP, PENDING_NS]),
  pratishtha: Object.freeze([PENDING_MC('pratishtha'), PENDING_DS('pratishtha'), MM_GENERAL_RULES, PENDING_KP, NS_PRATISHTHA]),
  ...ONLINE_CEREMONY_SOURCE_RULE_SETS,
  upakarma: Object.freeze([KP_UPAKARMA, ...(ONLINE_CEREMONY_SOURCE_RULE_SETS.upakarma ?? [])])
});


function pendingSet(id, work, edition, ceremony) {
  return sourceSet(id, work, edition, EMPTY, 'No extracted rule for ' + ceremony + ' is available in the current runtime catalogue.');
}
function PENDING_MC(ceremony) {
  return sourceSet('muhurta-cintamani', 'Muhūrtacintāmaṇi', MC, MC_GENERAL_RULES,
    'General 1.9 Yamaghaṇṭaka restrictions are evaluated globally; 1.8–1.9 weekday–tithi kuyoga combinations activate only when the applicable Hūṇa/Baṅga/Khaśa region is explicitly confirmed. Ceremony-specific rules for ' + ceremony + ' remain pending.');
}
function PENDING_DS(ceremony) { return pendingSet('dharmasindhu', 'Dharmasindhu', DS, ceremony); }
export function getMuhurthamSourceRuleSets(ceremonyType) {
  return MUHURTHAM_SOURCE_RULE_SETS[ceremonyType] ?? EMPTY;
}
