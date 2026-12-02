/**
 * Comparative source-specific Muhurta rule registers.
 *
 * Each work is kept independent. This file deliberately contains no
 * executable filters: a source rule is admitted only after its exact selected
 * printed witness, page, Sanskrit passage and commentary have been visually
 * collated. A catalogue/contents-page locator is not a rule citation.
 *
 * Never import rules across works or use Sarva Muhurta Chintamani.
 */

const pending = (reason) => Object.freeze({
  status: 'source-verification-pending',
  executable: false,
  reason
});

export const MUHURTA_MARTANDA_SOURCE_RULES = Object.freeze({
  work: 'Muhūrta Mārtaṇḍa',
  author: 'Nārāyaṇa Daivajña',
  selectedWitnesses: Object.freeze([
    Object.freeze({
      edition: 'Jagadīśvara Press, 1907',
      status: 'copy-level-scan-not-yet-identified',
      note: 'Do not cite page numbers until the exact 1907 title page and scan are confirmed.'
    }),
    Object.freeze({
      edition: 'Khemraj Śrī Kṛṣṇadās Prakāśan, 1910, with Darśinī commentary',
      status: 'bibliographic-scan-witness-identified-page-collation-pending',
      note: 'A DLI scan witness is catalogued; the scan metadata date is inconsistent and its title/imprint must be checked against the physical title page before assigning printed-page locators.'
    })
  ]),
  ceremonyRules: Object.freeze({
    namakarana: pending('No exact verse and printed-page locator visually collated in either selected witness.'),
    annaprasana: pending('No exact verse and printed-page locator visually collated in either selected witness.'),
    chudakarana: pending('No exact verse and printed-page locator visually collated in either selected witness.'),
    vidyarambha: pending('No exact verse and printed-page locator visually collated in either selected witness.'),
    upanayana: pending('No exact verse and printed-page locator visually collated in either selected witness.'),
    vivaha: pending('Marriage-election passages and any connected doṣa/lagna-śuddhi passages must be read as complete spans in the named witness.'),
    grihapravesha: pending('No exact verse and printed-page locator visually collated in either selected witness.'),
    pratishtha: pending('No exact verse and printed-page locator visually collated in either selected witness.')
  })
});

export const KALAPRAKASHIKA_SOURCE_RULES = Object.freeze({
  work: 'Kālaprakāśikā',
  author: 'Nṛsiṃha Sūri',
  editor: 'N. P. Subramania Iyer',
  selectedWitness: Object.freeze({
    edition: 'First publication, 1917',
    status: '1917-NDLI-witness-catalogued-206-pages-page-image-collation-pending',
    ndliRecord: 'https://ndl.iitkgp.ac.in/ch_document/e_bharatisampat/e_bharatisampat/njc2mdaxodg1mzmxotc4',
    note: 'NDLI records a 1917 Sanskrit Kālaprakāśikā by Nṛsiṃha Sūri, edited by N. P. Subramania Iyer, 206 pages, open access. A separate DLI item in.ernet.dli.2015.45999 is the 1982 AES reprint. Reprint page numbers must not be copied into the 1917 witness without page concordance.'
  }),
  reprintOnlyLocators: Object.freeze([
    Object.freeze({
      topic: 'Vivaha / celebration of marriage',
      chapter: 14,
      reprintPrintedPage: 79,
      status: '1982-reprint-contents-locator-only-not-1917-page-verification'
    }),
    Object.freeze({
      topic: 'Pumsavana',
      chapter: 17,
      reprintPrintedPage: 96,
      status: '1982-reprint-contents-locator-only-not-1917-page-verification'
    })
  ]),
  ceremonyRules: Object.freeze({
    namakarana: pending('No 1917 printed-page and Sanskrit passage collation.'),
    annaprasana: pending('No 1917 printed-page and Sanskrit passage collation.'),
    chudakarana: pending('No 1917 printed-page and Sanskrit passage collation.'),
    vidyarambha: pending('No 1917 printed-page and Sanskrit passage collation.'),
    upanayana: pending('No 1917 printed-page and Sanskrit passage collation.'),
    vivaha: pending('Chapter XIV is located in the 1982 reprint contents at p.79 only; identify and collate the corresponding 1917 print pages and full rule span.'),
    grihapravesha: pending('No 1917 printed-page and Sanskrit passage collation.'),
    pratishtha: pending('No 1917 printed-page and Sanskrit passage collation.')
  })
});

export const NIRNAYA_SINDHU_SOURCE_RULES = Object.freeze({
  work: 'Nirṇaya Sindhu',
  author: 'Kamalākara Bhaṭṭa',
  selectedWitness: Object.freeze({
    edition: 'Nirṇaya Sāgara Press, Bombay, 1949, fifth edition (user-selected)',
    status: 'edition-selected-scan-copy-title-page-and-pagination-not-yet-visually-verified',
    note: 'A catalogue lists a 1949 Sanskrit Nirṇaya Sindhu scan of 471 pages, and a separate bibliography cites a 1949 Nirṇaya Sāgara Press edition. The available catalogue evidence does not yet prove that these refer to the same fifth-edition copy. Do not assign page/leaf locators until the selected copy title page and ritual pages are inspected.'
  }),
  ceremonyRules: Object.freeze({
    namakarana: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    annaprasana: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    chudakarana: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    vidyarambha: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    upanayana: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    vivaha: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    grihapravesha: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    pratishtha: pending('Selected 1949 fifth-edition page and passage not yet visually collated.')
  })
});

export const COMPARATIVE_MUHURTA_SOURCE_RULES = Object.freeze({
  'muhurta-martanda': MUHURTA_MARTANDA_SOURCE_RULES,
  'kalaprakashika': KALAPRAKASHIKA_SOURCE_RULES,
  'nirnaya-sindhu': NIRNAYA_SINDHU_SOURCE_RULES
});

export function getComparativeMuhurtaSourceRules(sourceId) {
  return COMPARATIVE_MUHURTA_SOURCE_RULES[sourceId] ?? null;
}
