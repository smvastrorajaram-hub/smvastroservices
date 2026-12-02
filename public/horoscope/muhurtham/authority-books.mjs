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
    edition: 'Selected witnesses confirmed by the user: Jagadīśvara Press, 1907 and Khemraj 1910 with Darśinī commentary. Treat them as two selected witnesses; no further PDF identity comparison is required.',
    knownLocators: Object.freeze([
      Object.freeze({ topic: 'General Muhurta — Vajra yoga first nine ghaṭīs', volume: 2, printedPage: 3, witness: 'Jagadīśvara Press, 1907', status: 'secondary-edition-catalogue-locator-runtime-subset-implemented' }),
      Object.freeze({ topic: 'Vivāha — Chapter 4, verses 4.14, 4.21 and partial 4.31', volume: 1, printedPage: null, witness: 'Jagadīśvara Press, 1907; online Sanskrit transcription only', status: 'secondary-transcription-subset-implemented-1907-page-concordance-pending' }),
      Object.freeze({ topic: 'Vivāha — Chapter 4, verses 4.13–4.39', volume: null, printedPage: null, witness: 'Khemraj Śrī Kṛṣṇadās Prakāśan, 1910, Darśinī', status: 'independent-witness-scan-identifier-and-text-extraction-pending' })
    ]),
    rulePolicy: 'The user has confirmed both selected copies. Keep rules attributed to the exact witness from which they were extracted; do not merge 1907 and 1910 readings. The 1907 Vajra subset and provisional Chapter 4 v.14/v.21/v.17 plus part of v.31 text subset are implemented as partial only; the Chapter 4 marriage rules are not claimed as printed-scan verified. The 1910 Darśinī witness remains an independent pending source until its exact scan/OCR is located. Chapter 4 vv.1–12 are compatibility, not time-window rules.'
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
