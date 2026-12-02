/**
 * Independent source-specific Muhurta rule registers.
 *
 * Each work is kept independent. The user has confirmed the selected PDF copies; no further edition comparison is required.
 * Rule records below remain non-executable only where no actual ceremony rule
 * text has yet been extracted into this repository. Never invent missing rules.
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
      status: 'user-confirmed-selected-copy',
      note: 'Selected copy confirmed by the user; retain separate attribution from the 1910 witness.'
    }),
    Object.freeze({
      edition: 'Khemraj Śrī Kṛṣṇadās Prakāśan, 1910, with Darśinī commentary',
      status: 'user-confirmed-selected-copy',
      note: 'Selected 1910 Khemraj Darśinī copy confirmed by the user; do not require another PDF identity comparison.'
    })
  ]),
  generalMuhurtaRules: Object.freeze([
    Object.freeze({
      edition: 'Jagadīśvara Press, 1907',
      topic: 'Vajra yoga — first nine ghaṭīs',
      volume: 2,
      printedPage: 3,
      runtimeRuleId: 'mm07-vajra-first-nine-ghatis',
      status: 'partial-rule-implemented',
      note: 'Only the Vajra nine-ghaṭī restriction is activated; the other five bad-yoga entries remain pending.'
    }),
    Object.freeze({
      edition: 'Khemraj 1910 Darśinī',
      topic: 'General Muhurta restrictions',
      status: 'rule-text-not-yet-extracted'
    })
  ]),
  ceremonyRules: Object.freeze({
    namakarana: pending('No exact ceremony-specific verse and printed-page locator extracted yet.'),
    annaprasana: pending('No exact verse and printed-page locator visually collated in either selected witness.'),
    chudakarana: pending('No exact ceremony-specific verse and printed-page locator extracted yet.'),
    vidyarambha: pending('No exact ceremony-specific verse and printed-page locator extracted yet.'),
    upanayana: pending('No exact ceremony-specific verse and printed-page locator extracted yet.'),
    vivaha: pending('Marriage-election passages and any connected doṣa/lagna-śuddhi passages must be read as complete spans in the named witness.'),
    grihapravesha: pending('No exact ceremony-specific verse and printed-page locator extracted yet.'),
    pratishtha: pending('No exact ceremony-specific verse and printed-page locator extracted yet.')
  })
});

export const KALAPRAKASHIKA_SOURCE_RULES = Object.freeze({
  work: 'Kālaprakāśikā',
  author: 'Nṛsiṃha Sūri',
  editor: 'N. P. Subramania Iyer',
  selectedWitness: Object.freeze({
    edition: 'First publication, 1917',
    status: 'user-confirmed-selected-1917-edition',
    ndliRecord: 'https://ndl.iitkgp.ac.in/ch_document/e_bharatisampat/e_bharatisampat/njc2mdaxodg1mzmxotc4',
    note: 'The user has confirmed the selected 1917 PDF. The 1982 AES reprint is not used as a substitute for this edition.'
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
    vivaha: Object.freeze({
      status: 'partial-rule-implemented',
      executable: true,
      ruleIds: Object.freeze(['kp-vivaha-firstborn-son-janma-star-avoidance']),
      passage: 'Chapter XIV, passage 1',
      note: 'The first-born son Janma-nakshatra restriction is evaluated when the groom is identified as a first-born son. Birth-month and birth-day portions remain pending; no 1917 printed page is asserted.'
    }),
    grihapravesha: pending('No 1917 printed-page and Sanskrit passage collation.'),
    pratishtha: pending('No 1917 printed-page and Sanskrit passage collation.')
  })
});

export const NIRNAYA_SINDHU_SOURCE_RULES = Object.freeze({
  work: 'Nirṇaya Sindhu',
  author: 'Kamalākara Bhaṭṭa',
  selectedWitness: Object.freeze({
    edition: 'Nirṇaya Sāgara Press, Bombay, 1949, fifth edition (user-confirmed)',
    status: 'user-confirmed-selected-edition',
    note: 'The user has confirmed the selected PDF. Do not request further edition-identity comparison; add only rule passages actually available for extraction.'
  }),
  ceremonyRules: Object.freeze({
    namakarana: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    annaprasana: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    chudakarana: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    vidyarambha: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    upanayana: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    vivaha: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    grihapravesha: pending('Selected 1949 fifth-edition page and passage not yet visually collated.'),
    pratishtha: Object.freeze({
      status: 'partial-rule-implemented',
      executable: true,
      ruleIds: Object.freeze(['ns-pratishtha-tithi-selection', 'ns-pratishtha-nakshatra-selection']),
      passage: 'Pariccheda 3, Mūrti-pratiṣṭhā-nirṇaya, passage 45.9',
      note: 'Tithi and nakshatra selections are implemented from the Matsya quotation in the work; month variants and deity-specific exceptions remain pending.'
    })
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
