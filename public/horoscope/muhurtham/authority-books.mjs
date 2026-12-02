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
    edition: 'Jagadishvara Press, 1907',
    knownLocators: Object.freeze([]),
    rulePolicy: 'Bibliographic / comparison source only at present. Exact printed pages, chapter-verse locators and rule text must be collated before any rule is recorded or activated.'
  }),
  Object.freeze({
    id: 'kalaprakashika',
    work: 'Kālaprakāśikā',
    author: null,
    role: 'comparative-muhurta-source',
    edition: '1917 edition; publisher and exact copy-level details not yet collated',
    knownLocators: Object.freeze([]),
    rulePolicy: 'Comparison source for hora sequence, day periods and doṣa rules. No page, chapter, verse or executable rule is asserted until the 1917 print is inspected.'
  }),
  Object.freeze({
    id: 'nirnaya-sindhu',
    work: 'Nirṇaya Sindhu',
    author: 'Kamalākara Bhaṭṭa',
    role: 'comparative-dharmashastra-source',
    edition: 'Work dated 1612; 1899 commentary-edition and 1918 print-edition references recorded; exact selected copy not yet fixed',
    knownLocators: Object.freeze([]),
    rulePolicy: 'Ritual and Dharmaśāstra comparison only. Edition-specific chapter, page and passage must be identified before extracting or activating a rule.'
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
