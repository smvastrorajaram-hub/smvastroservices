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
    note: '1906 scan locator p.61 / leaf n77. Runtime subset evaluates tithi, weekday, Lagna, nakshatra class and the user-selected Tamil solar-month branch per window. Birth Tamil solar month is counted as month 1; this is the SMV ASTRO application convention and is not misattributed as an explicit month-unit statement in verse 5.17.'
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
  {"id":"mc-5-29-chaula-nakshatra","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Samskara Prakaranam","chapter":5,"verses":[29],"ceremonyType":"chudakarana","domain":"ceremony-muhurta","edition":"Muhurtacintamani of Daivajna Rama with commentary, Venkateshwar Steam Press, Bombay, 1906","printedPages":[64],"scanLeaf":"n80","scanResolutionDpi":700,"sourceUrl":"https://acharane.com/sources/mc-5-29-chaula-nakshatra/","verificationStatus":"primary-scan-locator-verified","ruleStatus":"partial-rule-subset-implemented","note":"Printed scan locator verified. Runtime subset evaluates tithi exclusions, weekday selection, Uttarayana and nakshatra classes per window. Age/year and Chaitra-month exclusions remain pending."},
  {"id":"mc-5-37-38-vidyarambha","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Samskara Prakaranam","chapter":5,"verses":[37,38],"ceremonyType":"vidyarambha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed edition not yet collated","printedPages":[],"sourceUrl":"https://learning.astro-fusion.com/en/books/muhurta-chintamani/chapter/5","verificationStatus":"machine-parsed-etext-only","ruleStatus":"partial-transcribed-subset-implemented","note":"Runtime subset evaluates tithi, weekday, nakshatra and Uttarayana from the available transcription. Fifth-year and worship-preparation conditions remain pending; no 1906 printed page is asserted."},
  {"id":"mc-5-39-43-upanayana","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Samskara Prakaranam","chapter":5,"verses":[39,40,41,42,43],"ceremonyType":"upanayana","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed edition not yet collated","printedPages":[],"sourceUrl":"https://learning.astro-fusion.com/en/books/muhurta-chintamani/chapter/5","verificationStatus":"machine-parsed-etext-only","ruleStatus":"partial-transcribed-subset-implemented","note":"Runtime subset evaluates tithi, weekday, nakshatra, Uttarayana and before-afternoon timing. Family-tradition age calculation and optional Veda-śākhā extensions remain pending; no 1906 printed page is asserted."},
  {"id":"mc-5-21-bhumyupaveshana","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Samskara Prakaranam","chapter":5,"verses":[21],"ceremonyType":"vastu","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed edition not yet collated","printedPages":[],"sourceUrl":"https://learning.astro-fusion.com/en/books/muhurta-chintamani/chapter/5","verificationStatus":"machine-parsed-etext-only","ruleStatus":"printed-edition-concordance-pending","note":"Bhumyupaveshana / earth-seating must not be conflated with every Vastu puja. The e-text describes a distinct samskara context."},
  {"id":"mc-13-1-5-grihapravesha","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Grihapravesha Prakaranam","chapter":13,"verses":[1,2,3,4,5],"ceremonyType":"grihapravesha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed readings unresolved","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"machine-parsed-etext-with-printed-variants","ruleStatus":"printed-edition-concordance-pending","note":"Verses 13.1–13.5 distinguish house condition, direction, birth-star reference, Lagna and planetary positions. The e-text explicitly records unresolved printed readings; do not activate yet."},
  {"id":"mc-13-3-vastu","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Grihapravesha Prakaranam","chapter":13,"verses":[3],"ceremonyType":"vastu","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; printed edition not yet collated","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"machine-parsed-etext-only","ruleStatus":"printed-edition-concordance-pending","note":"Verse 13.3 addresses Vastu worship and bhuta-bali with separate nakshatra and planetary-house conditions; not a generic ground-breaking rule."},
  {"id":"mc-2-61-63-pratishtha","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Pratishtha material","chapter":2,"verses":[61,62,63],"ceremonyType":"pratishtha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; verse-boundary / printed-page collation pending","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"machine-parsed-etext-with-boundary-issue","ruleStatus":"printed-edition-concordance-pending","note":"The e-text passage addresses reservoir, garden and deity-image consecration, visibility of Jupiter/Moon/Venus, ayana, paksha, nakshatra and installation-specific signs. Verse 62 has a printed-boundary discrepancy."},
  {"id":"mc-6-46-48-55-57-vivaha-muhurta","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Vivaha Prakaranam","chapter":6,"verses":[46,47,48,55,56,57],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; 1907 printed verse concordance incomplete","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"machine-parsed-etext-with-edition-offset","ruleStatus":"printed-edition-concordance-pending","note":"Verses 46–48 concern birth-star/Lagna-derived eighth-house conditions. Verses 55–57 form one connected marriage nakshatra/vedha rule-set. Do not cite v.55 alone or treat compatibility verses 21/31–34 as date-selection rules."},
  {"id":"mc-6-53-vivaha-muhurta","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Vivaha Prakaranam","chapter":6,"verses":[53],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; selected 1906 printed page not yet concorded","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"source-text-transcribed-edition-page-not-located","ruleStatus":"partial-runtime-subset-implemented","note":"Runtime subset evaluates the verse 6.53 tithi exclusions, marriage nakshatra list and benefic weekday. The separate 6.13 solar-sign rule and its Gemini/Ashadha/Hari-śayana condition remain pending."},
  {"id":"mc-1-8-9-general-kuyoga","work":"Muhurtacintamani","author":"Rama Daivajna","section":"General Muhurta","chapter":1,"verses":[8,9],"ceremonyType":"all","domain":"general-muhurta","edition":"Machine-parsed Sanskrit e-text; selected 1906 printed page not yet concorded","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"source-text-transcribed-edition-page-not-located","ruleStatus":"partial-runtime-subset-implemented","note":"Runtime subset evaluates Yamaghaṇṭaka nakshatra globally. Weekday-specific Dagdha, Viṣa and Hutāśana tithis activate only when the Hūṇa/Baṅga/Khaśa regional condition is explicitly confirmed, following 1.31. Printed-page concordance remains pending."},
  {"id":"mc-1-22-grihapravesha-vivaha","work":"Muhurtacintamani","author":"Rama Daivajna","section":"General Muhurta / ceremony-specific weekday-star exclusions","chapter":1,"verses":[22],"ceremonyType":"grihapravesha;vivaha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; selected 1906 printed page not yet concorded","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"source-text-transcribed-edition-page-not-located","ruleStatus":"partial-runtime-subset-implemented","note":"Runtime applies Tuesday–Aśvinī to Gṛhapraveśa and Thursday–Puṣya to Vivāha. Saturday–Rohiṇī belongs to Yātrā and is not applied to these ceremony types."}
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
