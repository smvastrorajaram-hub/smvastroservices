/**
 * SMV ASTRO — bounded Muhurta textual authority register.
 *
 * Exactly five permitted books are registered here. This is a bibliography /
 * evidence-status register, not a claim that every ceremony rule has been
 * collated or is executable. Rule traditions remain separate.
 *
 * Sarva Muhurta Chintamani and all other sixth-source additions are excluded.
 */
export const MUHURTHAM_AUTHORITY_BOOKS = Object.freeze([
  Object.freeze({
    id: 'muhurta-cintamani',
    work: 'Muhūrtacintāmaṇi',
    author: 'Rāma Daivajña',
    role: 'primary-rule-source',
    edition: 'Venkateshwar Steam Press, Bombay, 1906',
    knownLocators: Object.freeze([
      Object.freeze({ topic: 'Nāmakaraṇa', chapter: 5, verse: 11, printedPage: 60, scanLeaf: 'n76', status: 'primary-scan-locator-verified' }),
      Object.freeze({ topic: 'Annaprāśana', chapter: 5, verse: 17, printedPage: 61, scanLeaf: 'n77', status: 'primary-scan-locator-verified' }),
      Object.freeze({ topic: 'Cūḍākaraṇa / Chaula', chapter: 5, verse: 29, printedPage: 64, scanLeaf: 'n80', status: 'primary-scan-locator-verified' })
    ]),
    rulePolicy: 'Primary authority. General weekday–tithi/Yamaghaṇṭaka rules and partial Namakarana, Annaprashana, Chudakarana, Vivaha, Vidyarambha and Upanayana subsets are now evaluated per window. Transcribed passages remain marked where selected 1906 print-page concordance is pending; remaining age, month, Lagna and commentary rules stay separate.'
  }),
  Object.freeze({
    id: 'dharmasindhu',
    work: 'Dharmasindhu',
    author: 'Kāśīnātha Upādhyāya',
    role: 'comparative-dharmashastra-source',
    edition: 'Nirṇayasāgara Press, Bombay, 1888',
    knownLocators: Object.freeze([
      Object.freeze({ topic: 'Annaprāśana', printedPage: 135, scanLeaf: 'n157', status: 'source-locator-recorded; runtime subset implemented' }),
      Object.freeze({ topic: 'Cūḍākaraṇa / Kṣaura', printedPage: 137, scanLeaf: 'n159', status: 'source-locator-recorded; nakshatra subset implemented' }),
      Object.freeze({ topic: 'Nāmakaraṇa', printedPage: '132–134', status: 'source-locator-recorded; eleventh-day subset implemented' }),
      Object.freeze({ topic: 'Kṣaura', printedPage: '238–239', status: 'source-locator-recorded; tithi and yoga subset implemented' })
    ]),
    rulePolicy: 'Keep its age-month and election conditions as a distinct Dharmasindhu tradition; partial Nāmakaraṇa, Annaprāśana, Cūḍākaraṇa and Kṣaura subsets are now evaluated per window. Do not merge them into Muhūrtacintāmaṇi 5.17; unresolved age-month and other election conditions remain pending.'
  }),
  Object.freeze({
    id: 'muhurta-martanda',
    work: 'Muhūrta Mārtaṇḍa',
    author: 'Nārāyaṇa Daivajña',
    role: 'comparative-muhurta-source',
    edition: 'The user-selected Muhūrta Mārtaṇḍa copies (Jagadīśvara Press 1907 and Khemraj 1910 with Darśinī) are treated as one book and one unified runtime rule source, not separate year-specific filters.',
    knownLocators: Object.freeze([
      Object.freeze({ topic: 'General Muhurta — Vajra yoga first nine ghaṭīs', volume: 2, printedPage: 3, witness: 'Jagadīśvara Press, 1907', status: 'secondary-edition-catalogue-locator-runtime-subset-implemented' }),
      Object.freeze({ topic: 'Vivāha — Chapter 4, verses 4.14–4.15, 4.17–4.23, 4.28–4.29, 4.31–4.32 and 4.34–4.35 calculations', volume: 1, printedPage: null, witness: 'Jagadīśvara Press, 1907; online Sanskrit transcription only', status: 'single-runtime-source-subset-implemented; printed-page-and-full-strength-concordance-pending' }),
      Object.freeze({ topic: 'Vivāha — Chapter 4, verses 4.13–4.39', volume: null, printedPage: null, witness: 'Khemraj Śrī Kṛṣṇadās Prakāśan, 1910, Darśinī', status: 'independent-witness-scan-identifier-and-text-extraction-pending' })
    ]),
    rulePolicy: 'Use Muhūrta Mārtaṇḍa as one unified source set. Evaluate its general Vajra restriction and Chapter 4 wedding time-election rules together on every candidate time window. Do not fork the calculations into 1907 and 1910 branches. Chapter 4 vv.1–12 are horoscope compatibility and remain separate from time-window filtering. Only individual rules whose actual calculation is still unavailable remain pending.'
  }),
  Object.freeze({
    id: 'kalaprakashika',
    work: 'Kālaprakāśikā',
    author: 'Nṛsiṃha (text); N. P. Subramania Iyer (editor / translator)',
    role: 'comparative-muhurta-source',
    edition: '1917 first edition, selected and confirmed by the user. The user has checked the PDF; no further edition-identity comparison is required.',
    knownLocators: Object.freeze([]),
    rulePolicy: 'Use only the user-confirmed 1917 first edition. Attribute extracted rules to this work only; implement available rule data and leave only genuinely unavailable rule details unimplemented.'
  }),
  Object.freeze({
    id: 'nirnaya-sindhu',
    work: 'Nirṇaya Sindhu',
    author: 'Kamalākara Bhaṭṭa',
    role: 'comparative-dharmashastra-source',
    edition: 'Nirṇaya Sāgara Press, Bombay, 1949, fifth edition, selected and confirmed by the user.',
    knownLocators: Object.freeze([]),
    rulePolicy: 'Use only the user-confirmed 1949 fifth edition. Do not substitute other Nirṇaya Sindhu editions. Implement available rule data without requesting further PDF comparison; do not invent missing rules.'
  })
]);

export const EXCLUDED_MUHURTA_SOURCES = Object.freeze([
  Object.freeze({
    work: 'Sarva Muhurta Chintamani',
    status: 'explicitly-excluded',
    reason: 'User instruction: do not use, cite, import or alias this work.'
  })
]);

export function getMuhurthamAuthorityBook(id) {
  return MUHURTHAM_AUTHORITY_BOOKS.find(book => book.id === id) ?? null;
}
