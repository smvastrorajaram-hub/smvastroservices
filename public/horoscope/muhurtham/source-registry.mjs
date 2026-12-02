/**
 * Source provenance register for the SMV ASTRO Muhurtham engine.
 *
 * "verified" means the stated Sanskrit locator and printed-page reference were
 * checked against the cited primary-edition scan. It does not mean that a
 * complete operational rule has already been extracted or approved.
 */
export const MUHURTHAM_SOURCE_REGISTRY = Object.freeze([
  {
    id: 'mc-5-11-namakarana',
    work: 'Muhurtacintamani',
    author: 'Rama Daivajna',
    section: 'Samskara Prakaranam',
    chapter: 5,
    verses: [11],
    ceremonyType: 'namakarana',
    domain: 'ceremony-muhurta',
    edition: 'Muhurtacintamani with commentary, Venkateshwar Steam Press, Bombay, 1906',
    printedPages: [60],
    scanLeaf: 'n76',
    scanResolutionDpi: 700,
    sourceUrl: 'https://acharane.com/sources/mc-5-11-namakarana/',
    verificationStatus: 'primary-scan-locator-verified',
    ruleStatus: 'partial-rule-subset-implemented',
    note: '1906 scan locator verified. Runtime subset evaluates inclusive day 11/12, tithi exclusions and the Mridu/Dhruva/Kshipra/Cara nakshatra classes per window. Weekday commentary and alternate name-letter readings remain separate and pending. A separate machine-parsed e-text gives a janma-nakshatra-pada name-letter mapping under the same verse number; readings are not merged pending edition concordance.'
  },
  {
    id: 'mc-5-17-annaprashana',
    work: 'Muhurtacintamani',
    author: 'Rama Daivajna',
    section: 'Samskara Prakaranam',
    chapter: 5,
    verses: [17],
    ceremonyType: 'annaprasana',
    domain: 'ceremony-muhurta',
    edition: 'Muhurtacintamani with commentary, Venkateshwar Steam Press, Bombay, 1906',
    printedPages: [61],
    scanLeaf: 'n77',
    scanResolutionDpi: 700,
    sourceUrl: 'https://acharane.com/sources/mc-5-17-annaprashana/',
    verificationStatus: 'primary-scan-locator-verified',
    ruleStatus: 'partial-rule-subset-implemented',
    note: '1906 scan locator p.61 / leaf n77. Runtime subset evaluates tithi, weekday, Lagna, nakshatra class and the user-selected Tamil solar-month branch per window. OCR Hindi commentary enumerates boys\' months 6/8/10/12 and girls\' months 5/7/9/11; the page image still requires direct visual letter-by-letter collation. Comparative evidence: Apastamba Purva Prayoga 16.1 commentary reports Ujjvala permits lunar or solar months (मासाश्च सौरचान्द्रमासादयः), Tatparya Darshana specifies solar-month reckoning by day-count from birth (जन्मनोऽधि जन्मन आरभ्य दिवसगणनया षष्ठे मासि), and Prayoga Chandrika says sixth savana month (षष्ठे सावने मासि). The 1888 Dharmasindhu p.135 gives month numbers but no month unit; the NCF/Samskriti Foundation Shodasha Samskaras account describes a sixth solar month. These are tradition/commentary-specific readings, not one universal rule. Muhurtacintamani 5.17 itself does not settle the unit. SMV ASTRO implementation decision: use the already-existing Thirukanitha Tamil solar-date calculation (Chithirai–Panguni), which resolves Lahiri solar ingress and local sunrise civil-date assignment. Count the birth Tamil solar month as month 1 and compare with the event Tamil solar month. Birth time, birth coordinates and birth UTC offset are required for correct pre-sunrise assignment. This is an application-level convention selected by the user, not a claim that Muhurtacintamani 5.17 explicitly names Tamil months. The app selects the parity branch without storing child sex.'
  },
  {
    id: 'mc-6-21-vivaha-ashtakuta',
    work: 'Muhurtacintamani',
    author: 'Rama Daivajna',
    section: 'Vivaha Prakaranam',
    chapter: 6,
    verses: [21],
    ceremonyType: 'vivaha',
    domain: 'marriage-compatibility',
    edition: 'Muhurtacintamani with Bhashatika, Venkateshwar Steam Press, Bombay, 1906',
    printedPages: [78],
    scanLeaf: 'n94',
    scanResolutionDpi: 700,
    sourceUrl: 'https://acharane.com/sources/mc-vivaha-ashtakuta/',
    verificationStatus: 'primary-scan-locator-verified',
    ruleStatus: 'compatibility-rule-extraction-pending',
    note: 'This is a marriage compatibility source, not a date/time-window filter. No unverified guna-score thresholds are inferred.'
  },
  {
    id: 'mc-6-31-32-vivaha-bhakuta',
    work: 'Muhurtacintamani',
    author: 'Rama Daivajna',
    section: 'Vivaha Prakaranam',
    chapter: 6,
    verses: [31, 32],
    ceremonyType: 'vivaha',
    domain: 'marriage-compatibility',
    edition: 'Muhurtacintamani with Bhashatika, Venkateshwar Steam Press, Bombay, 1906',
    printedPages: [80, 81],
    scanLeaf: 'n96-n97',
    scanResolutionDpi: 700,
    sourceUrl: 'https://acharane.com/sources/mc-vivaha-bhakuta/',
    verificationStatus: 'primary-scan-locator-verified',
    ruleStatus: 'compatibility-rule-extraction-pending',
    note: 'Bhakuta conditions and stated exceptions are a separate compatibility layer; do not treat them as standalone Muhurta time filters.'
  },
  {
    id: 'mc-6-34-vivaha-nadi',
    work: 'Muhurtacintamani',
    author: 'Rama Daivajna',
    section: 'Vivaha Prakaranam',
    chapter: 6,
    verses: [34],
    ceremonyType: 'vivaha',
    domain: 'marriage-compatibility',
    edition: 'Muhurtacintamani with Bhashatika, Venkateshwar Steam Press, Bombay, 1906',
    printedPages: [81, 82],
    scanLeaf: 'n97-n98',
    scanResolutionDpi: 700,
    sourceUrl: 'https://acharane.com/sources/mc-vivaha-nadi/',
    verificationStatus: 'primary-scan-locator-verified',
    ruleStatus: 'compatibility-rule-extraction-pending',
    note: 'Nadi grouping is a compatibility condition; no unsupported numerical score or automatic cancellation is added.'
  }
,
  {"id":"mc-5-29-chaula-nakshatra","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Samskara Prakaranam","chapter":5,"verses":[29],"ceremonyType":"chudakarana","domain":"ceremony-muhurta","edition":"Muhurtacintamani of Daivajna Rama with commentary, Venkateshwar Steam Press, Bombay, 1906","printedPages":[64],"scanLeaf":"n80","scanResolutionDpi":700,"sourceUrl":"https://acharane.com/sources/mc-5-29-chaula-nakshatra/","verificationStatus":"primary-scan-locator-verified","ruleStatus":"rule-extraction-pending","note":"Printed scan locator verified. Age/year, tithi, weekday, ayana, lagna/navamsha and nakshatra-class conditions require commentary-level extraction before activation."},
  {"id":"mc-5-37-38-vidyarambha","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Samskara Prakaranam","chapter":5,"verses":[37,38],"ceremonyType":"vidyarambha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed edition not yet collated","printedPages":[],"sourceUrl":"https://learning.astro-fusion.com/en/books/muhurta-chintamani/chapter/5","verificationStatus":"machine-parsed-etext-only","ruleStatus":"printed-edition-concordance-pending","note":"The e-text locates Akṣarārambha / Vidyārambha verses 37–38 and describes fifth-year, tithi, nakshatra, weekday and Lagna conditions. No rule is activated before print collation."},
  {"id":"mc-5-39-43-upanayana","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Samskara Prakaranam","chapter":5,"verses":[39,40,41,42,43],"ceremonyType":"upanayana","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed edition not yet collated","printedPages":[],"sourceUrl":"https://learning.astro-fusion.com/en/books/muhurta-chintamani/chapter/5","verificationStatus":"machine-parsed-etext-only","ruleStatus":"printed-edition-concordance-pending","note":"The e-text gives separate star, weekday, tithi, Lagna, age and optional Veda-śākhā conditions. The śākhā-specific extension is not required for the base input profile."},
  {"id":"mc-5-21-bhumyupaveshana","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Samskara Prakaranam","chapter":5,"verses":[21],"ceremonyType":"vastu","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed edition not yet collated","printedPages":[],"sourceUrl":"https://learning.astro-fusion.com/en/books/muhurta-chintamani/chapter/5","verificationStatus":"machine-parsed-etext-only","ruleStatus":"printed-edition-concordance-pending","note":"Bhumyupaveshana / earth-seating must not be conflated with every Vastu puja. The e-text describes a distinct samskara context."},
  {"id":"mc-13-1-5-grihapravesha","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Grihapravesha Prakaranam","chapter":13,"verses":[1,2,3,4,5],"ceremonyType":"grihapravesha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed readings unresolved","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"machine-parsed-etext-with-printed-variants","ruleStatus":"printed-edition-concordance-pending","note":"Verses 13.1–13.5 distinguish house condition, direction, birth-star reference, Lagna and planetary positions. The e-text explicitly records unresolved printed readings; do not activate yet."},
  {"id":"mc-13-3-vastu","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Grihapravesha Prakaranam","chapter":13,"verses":[3],"ceremonyType":"vastu","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed edition not yet collated","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"machine-parsed-etext-only","ruleStatus":"printed-edition-concordance-pending","note":"Verse 13.3 addresses Vastu worship and bhuta-bali with separate nakshatra and planetary-house conditions; not a generic ground-breaking rule."},
  {"id":"mc-2-61-63-pratishtha","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Pratishtha material","chapter":2,"verses":[61,62,63],"ceremonyType":"pratishtha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; verse-boundary / printed-page collation pending","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"machine-parsed-etext-with-boundary-issue","ruleStatus":"printed-edition-concordance-pending","note":"The e-text passage addresses reservoir, garden and deity-image consecration, visibility of Jupiter/Moon/Venus, ayana, paksha, nakshatra and installation-specific signs. Verse 62 has a printed-boundary discrepancy."},
  {"id":"mc-6-46-48-55-57-vivaha-muhurta","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Vivaha Prakaranam","chapter":6,"verses":[46,47,48,55,56,57],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; 1907 printed verse concordance incomplete","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"machine-parsed-etext-with-edition-offset","ruleStatus":"printed-edition-concordance-pending","note":"Verses 46–48 concern birth-star/Lagna-derived eighth-house conditions. Verses 55–57 form one connected marriage nakshatra/vedha rule-set. Do not cite v.55 alone or treat compatibility verses 21/31–34 as date-selection rules."}
].map(source => Object.freeze({
  ...source,
  verses: Object.freeze([...source.verses]),
  printedPages: Object.freeze([...source.printedPages])
})));

export function getMuhurthamSource(sourceId) {
  return MUHURTHAM_SOURCE_REGISTRY.find(source => source.id === sourceId) ?? null;
}

export function listMuhurthamSources({ ceremonyType, domain } = {}) {
  return MUHURTHAM_SOURCE_REGISTRY.filter(source =>
    (!ceremonyType || source.ceremonyType === ceremonyType) &&
    (!domain || source.domain === domain)
  );
}
