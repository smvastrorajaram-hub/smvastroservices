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
    rulePolicy: 'Primary authority. A rule is not executable until the relevant Sanskrit verse, commentary and printed scan reading are collated.'
  }),
  Object.freeze({
    id: 'dharmasindhu',
    work: 'Dharmasindhu',
    author: 'Kāśīnātha Upādhyāya',
    role: 'comparative-dharmashastra-source',
    edition: 'Nirṇayasāgara Press, Bombay, 1888',
    knownLocators: Object.freeze([
      Object.freeze({ topic: 'Annaprāśana', printedPage: 135, scanLeaf: 'n157', status: 'source-locator-recorded; full-page rule collation pending' })
    ]),
    rulePolicy: 'Keep its age-month and election conditions as a distinct Dharmasindhu tradition; never silently merge them into Muhūrtacintāmaṇi 5.17.'
  }),
  Object.freeze({
    id: 'muhurta-martanda',
    work: 'Muhūrta Mārtaṇḍa',
    author: 'Nārāyaṇa Daivajña',
    role: 'comparative-muhurta-source',
    edition: 'Selected witnesses: Jagadishvara Press, 1907 (copy-level scan identification pending) and Khemraj 1910 with Darśinī commentary (DLI scan witness identified); collate each witness separately',
    knownLocators: Object.freeze([]),
    rulePolicy: 'The 1907 and 1910 witnesses are separate textual witnesses, not silently interchangeable editions. The 1910 Darśinī scan is identified; exact ceremony pages and verse readings must be visually collated. The 1907 copy-level scan identity remains to be confirmed. No rule is recorded or activated before page-level verification.'
  }),
  Object.freeze({
    id: 'kalaprakashika',
    work: 'Kālaprakāśikā',
    author: 'Nṛsiṃha (text); N. P. Subramania Iyer (editor / translator)',
    role: 'comparative-muhurta-source',
    edition: 'First published 1917; selected witness is the 1917 text. The accessible DLI scan appears to be the 1982 Asian Educational Services reprint and must not be labelled a physical 1917 impression.',
    knownLocators: Object.freeze([]),
    rulePolicy: 'Use the 1917 first-publication text as the selected textual authority, checking the accessible 1982 reprint against its title-page and edition notes. Record any reprint variance. No page, chapter, verse or executable rule is asserted until the Sanskrit print pages are visually inspected.'
  }),
  Object.freeze({
    id: 'nirnaya-sindhu',
    work: 'Nirṇaya Sindhu',
    author: 'Kamalākara Bhaṭṭa',
    role: 'comparative-dharmashastra-source',
    edition: 'Narayan Rama edition, Bombay, 1949, fifth edition (selected); scan copy and title-page collation still to be located',
    knownLocators: Object.freeze([]),
    rulePolicy: 'Use only the selected 1949 fifth edition for this comparison. Bibliographic identification is recorded, but no ceremony page or rule is yet scan-verified. Do not substitute the 1901 / 1906 Nirṇaya Sāgara editions or Chowkhamba editions.'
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
