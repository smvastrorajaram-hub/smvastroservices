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
    sourceUrl: 'https://acharane.com/sources/',
    verificationStatus: 'primary-scan-locator-verified',
    ruleStatus: 'rule-extraction-pending',
    note: 'Primary Sanskrit verse and printed page locator verified from the 1906 scan; operational rule extraction and input requirements remain pending.'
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
    ruleStatus: 'rule-extraction-pending',
    note: 'Primary Sanskrit verse and printed page locator verified from the 1906 scan; age, sex, birth-star and lagna inputs must be modeled before operational use.'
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
