/**
 * Source-audited ceremony rule definitions for Muhurtacintamani.
 *
 * These are deliberately split from executable rules. A fact may be visible
 * here while its complete classification/concordance remains pending; such a
 * fact must not make a candidate eligible until its status is "executable".
 */
const EDITION = 'Muhurtacintamani of Daivajna Rama with commentary, Venkateshwar Steam Press, Bombay, 1906';

const source = (id, chapter, verse, page, leaf) => Object.freeze({
  id, work: 'Muhurtacintamani', author: 'Rama Daivajna',
  chapter, verse, edition: EDITION, printedPage: page, scanLeaf: leaf,
  verification: 'primary-scan-locator-verified'
});

export const NAMAKARANA_RULE_CATALOG = Object.freeze({
  ceremonyType: 'namakarana',
  status: 'partially-extracted-not-executable',
  source: source('mc-5-11-namakarana', 5, 11, 60, 'n76'),
  rules: Object.freeze([
    Object.freeze({
      id: 'namakarana-day-of-life',
      condition: 'dayOfLife',
      operator: 'in',
      value: Object.freeze([11, 12]),
      status: 'source-text-confirmed-awaiting-birth-date-integration',
      explanationTa: 'பிறந்த நாளை முதல் நாளாகக் கணக்கிட்டு 11 அல்லது 12ஆம் நாளில் நாமகரணம்',
      sourceId: 'mc-5-11-namakarana'
    }),
    Object.freeze({
      id: 'namakarana-tithi-exclusions',
      condition: 'tithiNumber',
      operator: 'notIn',
      value: Object.freeze([4, 8, 9, 14, 15, 30]),
      status: 'source-summary-confirmed-tithi-numbering-review-required',
      explanationTa: 'ரிக்த மற்றும் பர்வ திதிகளைத் தவிர்க்க வேண்டும்; திதி எண் மரபு இறுதி ஒப்பீட்டில் உறுதிப்படுத்தப்பட வேண்டும்',
      sourceId: 'mc-5-11-namakarana'
    }),
    Object.freeze({
      id: 'namakarana-nakshatra-class',
      condition: 'nakshatraClass',
      operator: 'in',
      value: Object.freeze(['mridu', 'dhruva', 'kshipra', 'cara']),
      status: 'source-text-confirmed-class-membership-table-pending',
      explanationTa: 'மிருது, த்ருவ, க்ஷிப்ர, சர நட்சத்திர வகைகளில் ஒன்று தேவை; ஒவ்வொரு நட்சத்திரத்தின் வகைப்பட்டியல் இன்னும் ஒப்பிடப்பட வேண்டும்',
      sourceId: 'mc-5-11-namakarana'
    }),
    Object.freeze({
      id: 'namakarana-auspicious-weekday',
      condition: 'weekdayClass',
      operator: 'eq',
      value: 'auspicious',
      status: 'commentary-definition-pending',
      explanationTa: 'சுலோகத்தில் சுப வாரநாள் என்று கூறப்பட்டுள்ளது; எந்த வாரநாட்கள் என்ற பட்டியல் உரை ஒப்பீடு முடியும் வரை செயல்படுத்தப்படாது',
      sourceId: 'mc-5-11-namakarana'
    })
  ])
});

export const ANNAPRASHANA_RULE_CATALOG = Object.freeze({
  ceremonyType: 'annaprasana',
  status: 'partially-extracted-not-executable',
  source: source('mc-5-17-annaprashana', 5, 17, 61, 'n77'),
  rules: Object.freeze([
    Object.freeze({
      id: 'annaprashana-tithi-exclusions',
      condition: 'tithiNumber',
      operator: 'notIn',
      value: Object.freeze([1, 4, 6, 8, 9, 11, 12, 14, 30]),
      status: 'source-summary-confirmed-tithi-numbering-review-required',
      explanationTa: 'நந்தா, ரிக்த, அஷ்டமி, அமாவாசை மற்றும் குறிப்பிடப்பட்ட திதிகளைத் தவிர்க்க வேண்டும்; பக்ஷம்/திதி எண் ஒப்பீடு நிலுவையில் உள்ளது',
      sourceId: 'mc-5-17-annaprashana'
    }),
    Object.freeze({
      id: 'annaprashana-weekday-exclusions',
      condition: 'weekdayIndex',
      operator: 'notIn',
      value: Object.freeze([0, 2, 6]),
      status: 'source-text-confirmed',
      explanationTa: 'ஞாயிறு, செவ்வாய், சனி ஆகிய வாரநாட்களைத் தவிர்க்க வேண்டும்',
      sourceId: 'mc-5-17-annaprashana'
    }),
    Object.freeze({
      id: 'annaprashana-lagna-exclusions',
      condition: 'lagnaRasi',
      operator: 'notIn',
      value: Object.freeze(['மேஷம்', 'மீனம்', 'விருச்சிகம்']),
      status: 'source-text-confirmed',
      explanationTa: 'மேஷம், மீனம், விருச்சிக லக்னங்களைத் தவிர்க்க வேண்டும்',
      sourceId: 'mc-5-17-annaprashana'
    }),
    Object.freeze({
      id: 'annaprashana-eighth-house-exclusions',
      condition: 'birthStarAndLagnaEighthHouse',
      operator: 'falsy',
      value: false,
      status: 'source-text-confirmed-position-calculation-pending',
      explanationTa: 'ஜன்ம நட்சத்திரம்/லக்னம் சார்ந்த எட்டாம் இடத் தடையைச் சரிபார்க்க வேண்டும்',
      sourceId: 'mc-5-17-annaprashana'
    }),
    Object.freeze({
      id: 'annaprashana-month-parity',
      condition: 'monthNumberFromBirth',
      operator: 'selected-source-branch-month-window',
      value: Object.freeze({
        'boy-even-months-from-sixth': Object.freeze({ allowedMonths: Object.freeze([6, 8, 10, 12]), sourceMeaning: 'boy' }),
        'girl-odd-months-from-fifth': Object.freeze({ allowedMonths: Object.freeze([5, 7, 9, 11]), sourceMeaning: 'girl' })
      }),
      input: 'tradition.monthParityConvention',
      status: 'source-month-sequence-confirmed-tamil-solar-month-selected-existing-calendar-reuse',
      explanationTa: 'மூல சுலோகம் 5.17 மற்றும் 1906 பதிப்பின் OCR இந்தி உரை மாத வரிசையை உறுதிப்படுத்துகின்றன: ஆண் குழந்தைக்கு 6, 8, 10, 12; பெண் குழந்தைக்கு 5, 7, 9, 11. SMV ASTRO கணக்கீட்டில் ஏற்கெனவே உள்ள Thirukanitha தமிழ் சூரிய மாத முறையே பயன்படுத்தப்படும்: சித்திரை முதல் பங்குனி வரை, Lahiri சூரிய நுழைவு மற்றும் உள்ளூர் சூரிய உதய நாள் எல்லையுடன். பிறந்த தமிழ் சூரிய மாதம் 1-ஆம் மாதமாக எண்ணப்படும்; நிகழ்ச்சி தேதியின் தமிழ் சூரிய மாதத்துடன் ஒப்பிட்டு வயது மாத எண் கணக்கிடப்படும். இதற்குப் பிறந்த நேரம், பிறந்த இடக் கோஆர்டினேட்கள் மற்றும் நேர மண்டல வேறுபாடு தேவை. இந்தத் தேர்வு SMV ASTRO கணக்கீட்டு முடிவு; 5.17-இல் தமிழ் மாதப் பெயர்கள் நேரடியாக உள்ளன என்று பொருளல்ல.',
      sourceId: 'mc-5-17-annaprashana'
    }),
    Object.freeze({
      id: 'annaprashana-nakshatra-class',
      condition: 'nakshatraClass',
      operator: 'in',
      value: Object.freeze(['sthira', 'mridu', 'laghu', 'cara']),
      status: 'source-text-confirmed-class-membership-table-pending',
      explanationTa: 'ஸ்திர, மிருது, லகு, சர நட்சத்திர வகைகளில் ஒன்று தேவை; நட்சத்திர வகைப்பட்டியல் இன்னும் ஒப்பிடப்பட வேண்டும்',
      sourceId: 'mc-5-17-annaprashana'
    })
  ])
});

export const CHUDAKARANA_RULE_CATALOG = Object.freeze({
  ceremonyType: 'chudakarana',
  status: 'primary-scan-verified-commentary-extraction-pending',
  source: source('mc-5-29-chaula-nakshatra', 5, 29, 64, 'n80'),
  rules: Object.freeze([]),
  noteTa: 'வயது/வருடம், திதி, அயனம், வாரம், லக்னம், நவாம்சம், கிரக நிலை, நட்சத்திர வகை ஆகியவை ஒரே சுலோகத்தில் இணைந்துள்ளன. முழு உரை மற்றும் உரையாசிரியர் விளக்கம் ஒப்பிடும் வரை விதிகள் செயல்படுத்தப்படாது.'
});

/**
 * Evaluate only the month-age branch stated in Muhurtacintamani 5.17.
 * monthNumberFromBirth is calculated by the adapter from the existing
 * Thirukanitha Tamil solar-date function; this function only checks the
 * source-stated month sequence.
 */
export function evaluateAnnaprashanaMonthRule({ monthNumberFromBirth, monthParityConvention } = {}) {
  if (!Number.isInteger(monthNumberFromBirth) || monthNumberFromBirth < 1) {
    return { status: 'month-number-required-or-invalid', eligible: null };
  }
  const branches = {
    'boy-even-months-from-sixth': [6, 8, 10, 12],
    'girl-odd-months-from-fifth': [5, 7, 9, 11]
  };
  if (!Object.prototype.hasOwnProperty.call(branches, monthParityConvention)) {
    return { status: 'source-branch-required-or-invalid', eligible: null };
  }
  const allowedMonths = branches[monthParityConvention];
  return {
    status: 'evaluated',
    eligible: allowedMonths.includes(monthNumberFromBirth),
    monthNumberFromBirth, allowedMonths, monthParityConvention
  };
}

export const CEREMONY_RULE_CATALOGS = Object.freeze({
  namakarana: NAMAKARANA_RULE_CATALOG,
  annaprasana: ANNAPRASHANA_RULE_CATALOG,
  chudakarana: CHUDAKARANA_RULE_CATALOG
});

export function getCeremonyRuleCatalog(ceremonyType) {
  return CEREMONY_RULE_CATALOGS[ceremonyType] ?? null;
}

/** Return rule-by-rule explanations with the complete printed-source locator. */
export function getCeremonyRuleExplanations(ceremonyType) {
  const catalog = getCeremonyRuleCatalog(ceremonyType);
  if (!catalog) return [];
  return catalog.rules.map(rule => Object.freeze({
    ...rule,
    work: catalog.source.work,
    author: catalog.source.author,
    chapter: catalog.source.chapter,
    verse: catalog.source.verse,
    edition: catalog.source.edition,
    printedPage: catalog.source.printedPage,
    scanLeaf: catalog.source.scanLeaf,
    verification: catalog.source.verification
  }));
}
