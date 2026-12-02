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
  {"id":"mc-6-53-vivaha-muhurta","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Vivaha Prakaranam","chapter":6,"verses":[53],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Muhurtacintamani, Venkateshwar Steam Press, Bombay, 1906; Archive scan OCR located, verse/page concordance pending","printedPages":[],"sourceUrl":"https://archive.org/details/MuhurtaChintamaniVenkateshwarPress1906ShriKrishnaMuseumKurukshetra","verificationStatus":"primary-scan-OCR-text-locator-only","ruleStatus":"partial-runtime-subset-implemented","note":"The 1906 Venkateshwar scan OCR has now been located. The currently encoded tithi/nakshatra/weekday subset is still not certified against the exact printed verse/page; 6.13 month exceptions, 6.14 first-born birth-month/tithi and later vedha/lagna rules remain pending."},
  {"id":"mc-1-8-9-general-kuyoga","work":"Muhurtacintamani","author":"Rama Daivajna","section":"General Muhurta","chapter":1,"verses":[8,9],"ceremonyType":"all","domain":"general-muhurta","edition":"Machine-parsed Sanskrit e-text; selected 1906 printed page not yet concorded","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"source-text-transcribed-edition-page-not-located","ruleStatus":"partial-runtime-subset-implemented","note":"Runtime subset evaluates Yamaghaṇṭaka nakshatra globally. Weekday-specific Dagdha, Viṣa and Hutāśana tithis activate only when the Hūṇa/Baṅga/Khaśa regional condition is explicitly confirmed, following 1.31. Printed-page concordance remains pending."},
  {"id":"mc-1-22-grihapravesha-vivaha","work":"Muhurtacintamani","author":"Rama Daivajna","section":"General Muhurta / ceremony-specific weekday-star exclusions","chapter":1,"verses":[22],"ceremonyType":"grihapravesha;vivaha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; selected 1906 printed page not yet concorded","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"source-text-transcribed-edition-page-not-located","ruleStatus":"partial-runtime-subset-implemented","note":"Runtime applies Tuesday–Aśvinī to Gṛhapraveśa and Thursday–Puṣya to Vivāha. Saturday–Rohiṇī belongs to Yātrā and is not applied to these ceremony types."},
  {"id":"mc-6-13-vivaha-solar-sign","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Vivaha Prakaranam","chapter":6,"verses":[13],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Muhurtacintamani, Venkateshwar Steam Press, Bombay, 1906; Archive scan OCR witness","printedPages":[],"sourceUrl":"https://archive.org/details/MuhurtaChintamaniVenkateshwarPress1906ShriKrishnaMuseumKurukshetra","verificationStatus":"primary-scan-OCR-text-locator-only","ruleStatus":"partial-runtime-subset-implemented","note":"OCR identifies the Sun-sign selection and month-specific Ashadha/Hari-śayana and Scorpio/Kartika, Capricorn/Pausha, Aries/Chaitra branches. Exact printed page and scan-leaf concordance still pending."},
  {"id":"mc-6-14-vivaha-firstborn","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Vivaha Prakaranam","chapter":6,"verses":[14],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Muhurtacintamani, Venkateshwar Steam Press, Bombay, 1906; Archive scan OCR witness","printedPages":[],"sourceUrl":"https://archive.org/details/MuhurtaChintamaniVenkateshwarPress1906ShriKrishnaMuseumKurukshetra","verificationStatus":"primary-scan-OCR-text-locator-only","ruleStatus":"partial-runtime-subset-implemented","note":"OCR identifies birth-month, birth-nakshatra and birth-tithi exclusions for first-born son and first-born daughter marriages. Birth Panchanga computation and printed page/scan-leaf concordance remain pending."},
  {"id":"ds-3-75-vivaha-masa-muhurta","work":"Dharmasindhu","author":"Kashinatha Upadhyaya","section":"Tṛtīya Pariccheda, Vivāha","chapter":3,"verses":[],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Dharmasindhu, Nirṇaya Sāgara Press, 1888; e-text witness","printedPages":[40],"sourceUrl":"https://cdsharma.in/dharma-nirnay?t=path&g=ds&p=40","verificationStatus":"primary-edition-e-text-transcribed-scan-not-crosschecked","ruleStatus":"partial-runtime-subset-implemented","note":"§75 gives the Amavasya prohibition, conditional marriage months, tithi/weekday/nakshatra grades, Ghāta-candra, Lagna-graha rules and 21 mahādoṣas. Only the explicit Amavasya exclusion is executable; preferences and missing calculations remain separate/pending."},
  {
    id: 'kp-7-upanayana',
    work: 'Kālaprakāśikā',
    author: 'Nṛsiṃha Sūri',
    section: 'Chapter VII, Upanayanam',
    chapter: 7,
    verses: [],
    ceremonyType: 'upanayana',
    domain: 'ceremony-muhurta',
    edition: 'Kālaprakāśikā, N. P. Subramania Iyer; 1917 first-edition library-scan witness',
    printedPages: [42, 43, 44],
    sourceUrl: 'https://archive.org/details/pli.kerala.rare.10320',
    verificationStatus: 'primary-scan-OCR-text-locator-only',
    ruleStatus: 'conditional-solar-month-branches-located',
    note: 'Chapter VII pp.43–44 gives different solar-month pairs for three traditional branches: Chaitra/Vaishakha (Sun in Aries/Taurus), Jyeshtha/Ashadha (Sun in Gemini/Cancer), and Aswayuja/Krittika (Sun in Libra/Scorpio). It separately calls Uttarayana the best season. These are not one universal month list; the branch must be selected explicitly. The text also contains age, Veda-lord strength and planetary conditions not fully implemented.'
  },
  {
    id: 'kp-5-chudakarana',
    work: 'Kālaprakāśikā',
    author: 'Nṛsiṃha Sūri',
    section: 'Chapter V, Chūḍākaraṇa',
    chapter: 5,
    verses: [],
    ceremonyType: 'chudakarana',
    domain: 'ceremony-muhurta',
    edition: 'Kālaprakāśikā, N. P. Subramania Iyer; 1917 first-edition library-scan witness',
    printedPages: [37, 38],
    sourceUrl: 'https://archive.org/details/pli.kerala.rare.10320',
    verificationStatus: 'primary-scan-OCR-text-locator-only',
    ruleStatus: 'partial-runtime-subset-implemented',
    note: 'Chapter V p.37 states that Chudakarana is to be performed during Uttarayana, from the Sun entering Capricorn through Gemini; the southern course is unfavourable. The six solar-sign outcomes are graded benefits, not additional universal prohibitions. This is a solar-sign/ayana rule, not a lunar-month rule.'
  },
  {
    id: 'kp-9-upakarma',
    work: 'Kālaprakāśikā',
    author: 'Nṛsiṃha Sūri',
    section: 'Chapter IX, Upākarman',
    chapter: 9,
    verses: [],
    ceremonyType: 'upakarma',
    domain: 'ceremony-muhurta',
    edition: 'Kālaprakāśikā, N. P. Subramania Iyer; 1917 first-edition library-scan witness',
    printedPages: [57, 58, 59, 60],
    sourceUrl: 'https://archive.org/details/pli.kerala.rare.10320',
    verificationStatus: 'primary-scan-OCR-text-locator-only',
    ruleStatus: 'partial-runtime-subset-implemented',
    note: 'Chapter IX p.58 independently states Yajur-Vedi Purnima after the Ashadha new moon with Sun in Cancer; Rig-Vedi uses the same time with Shravana nakshatra; Sama-Vedi uses Shukla Panchami with Hasta in Shravana. It prohibits Upakarma in Athimasam and Malai-masam, and lists eclipse, Sankranti before midnight and Veda-lord Moudhya exceptions. The footnotes define Athimasam as an intercalary month with two new moons and Malai-masam as a month of two full moons. South-of-Narmada Cancer-Sun and north-of-Narmada Leo-Sun branches are explicit. The Malai-masam computation and competing adverse-factor selection remain pending.'
  },
  {"id":"kp-14-vivaha-election","work":"Kālaprakāśikā","author":"Nṛsiṃha Sūri","section":"Chapter XIV, Celebration of Marriage","chapter":14,"verses":[],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Kālaprakāśikā, N. P. Subramania Iyer; 1917 first-edition library-scan witness (Kerala State Library)","printedPages":[79,80,81,82,83,84,85,86],"sourceUrl":"https://archive.org/details/pli.kerala.rare.10320","verificationStatus":"primary-library-scan-OCR-text-locator-only","ruleStatus":"partial-runtime-subset-implemented","note":"Chapter XIV explicitly concerns fixing the marriage time. Chapter XIII horoscope/marriage judgement is kept separate. The 1917 witness p.85 names Ashadha, Bhadrapada, Margasira and Magha as unfavorable. The same work's Chapter IX pp.57–60 explicitly reckons lunar months from the New Moon (Yajur Upakarma on the Full Moon succeeding the Ashadha New Moon; Sravana and Proshtapadha Full Moons are defined relative to the following New Moons), establishing the work's Amanta framework for Chapter XIV month names. A lunar month ends at the exact Amavasya/new-moon conjunction and the next begins immediately after it; Calendar assigns the day-name at local sunrise and Muhurtham windows split if the new moon occurs during daylight. The month restriction is executable only for ordinary month numbers; adhika/kshaya cases remain separately marked. Other partial rules and birth-month/day, age, visibility-window and planetary-combination calculations remain pending."},
  {"id":"ns-2-ayana-vivaha","work":"Nirṇaya Sindhu","author":"Kamalākara Bhaṭṭa","section":"Ayana and month convention for Vivāha","chapter":2,"verses":[],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Nirṇaya Sindhu, Nirṇaya Sāgara Press, 1949, fifth edition; e-text witness","printedPages":[],"sourceUrl":"https://cdsharma.in/dharma-nirnay?k=vivah&t=granth","verificationStatus":"primary-edition-e-text-transcribed-scan-not-crosschecked","ruleStatus":"partial-runtime-subset-implemented","note":"The text states that solar-month reckoning is prescribed for marriage and quotes Uttarayana as excellent while Dakshinayana is condemned. Exact printed page and scan-leaf concordance pending."},
  {"id":"ns-3-vivaha-nakshatra-weekday","work":"Nirṇaya Sindhu","author":"Kamalākara Bhaṭṭa","section":"Vivāha, Ratnamālā quotation","chapter":3,"verses":[],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Nirṇaya Sindhu, Nirṇaya Sāgara Press, 1949, fifth edition; e-text witness","printedPages":[357],"sourceUrl":"https://cdsharma.in/dharma-nirnay?k=vivah&t=granth","verificationStatus":"primary-edition-e-text-transcribed-scan-not-crosschecked","ruleStatus":"partial-runtime-subset-implemented","note":"Page 357 quotes the Ratnamālā marriage nakshatra and weekday rule. This is an embedded quotation in Nirṇaya Sindhu, not a claim that Kamalākara authored the verse."},
  {"id":"mm-ch4-vivaha-election","work":"Muhūrta Mārtaṇḍa","author":"Nārāyaṇa Daivajña","section":"Chapter 4, Vivāha time-election rules","chapter":4,"verses":[13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"One unified Muhūrta Mārtaṇḍa source set using the user's selected 1907 and 1910 Darśinī copies; the Chapter 4 Sanskrit transcription is the current text witness","printedPages":[],"sourceUrl":"https://vedicpupil.in/library/books/muhurta-martanda/chapter-4","verificationStatus":"chapter-text-transcribed-selected-printed-copies-user-confirmed","ruleStatus":"partial-runtime-subset-implemented","note":"A single book-level rule set is evaluated in every marriage time window; 1907 and 1910 are not separate runtime filters. Implemented: v.14 marriage-star selection and malefic-star association; vv.14–15 marriage-only star vedha; v.17 bride/groom Janma-star, Janma-Rāśi and Janma-Lagna exclusions, Sun's 14th-star exclusion and planetary ingress intervals; v.18 Vishti, tithi/nakshatra/yoga junction and seasonal junction intervals; v.19 computable nakshatra/tithi/Rāśi Gandānta; v.20 daytime Yamardha/Kulika/Kāla/Kaṇṭaka/Yamaghanta; v.21 weekday–nakshatra pairs and specified daytime Muhurta segments; vv.22–23 scaled Nakshatra-viṣa intervals; v.28 Kartari evaluation from Lagna and Moon; v.29 conditional Pāta remainder when Lagna is weak; v.31 Moon-Rāśi/Lagna-Navāṃśa exclusions and minimum five good planets in the twelve houses; v.32 Hora-Lagna longitude (2 × Lagna − Sun), daytime planetary Hora and Lagna/Navāṃśa lord support for both partners; v.33 seventh-from-Lagna/Moon affliction and its explicit cancellations; v.34 graded planetary aspects; vv.34–35 six-varga placements and minimum four-good-varga Lagna test. Pending or conditional: v.13 first-born/Jyeṣṭha and birth-month branches; v.14 upcoming malefic-star timing (no numeric threshold specified); v.16 Latta (Malwa-only regional restriction); v.17 eclipse-star six-month restriction; v.18 eclipse/utpata/comet periods; v.19 Chandāyudha/Ekargala; vv.24–27 full planetary-placement, cancellation and bhava-cusp strength; v.30 Janma-aṣṭama/7th-sign and Navāṃśa friendship exceptions;  v.32 nighttime Hora; v.33 exact Moon–Lagna sine/200 and 54 step (transcription unclear) and planetary varga grading beyond the Lagna threshold; vv.36–37 independent traditional Lagna-time calculation; v.38 Godhuli exception. Historical age guidance is not used to recommend underage marriage. Verses 4.1–4.12 remain separate compatibility rules, not time-window filters."},
  {"id":"mc-6-41-vivaha-gandanta","work":"Muhurtacintamani","author":"Rama Daivajna","section":"Vivaha Prakaranam","chapter":6,"verses":[41],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Machine-parsed Sanskrit e-text; 1906 printed-page concordance pending","printedPages":[],"sourceUrl":"https://karmasakha.com/texts/muhurta-chintamani","verificationStatus":"machine-parsed-etext-with-edition-offset","ruleStatus":"calculation-pending","note":"Gandānta condition is located in the e-text; exact 1906 verse/page concordance and interval calculation remain pending."},
  {"id":"kp-14-1-vivaha","work":"Kālaprakāśikā","author":"Nṛsiṃha Sūri","section":"Chapter XIV, first-born marriage restriction","chapter":14,"verses":[],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Kālaprakāśikā, N. P. Subramania Iyer; 1917 first-edition library-scan witness","printedPages":[86],"sourceUrl":"https://archive.org/details/pli.kerala.rare.10320","verificationStatus":"primary-library-scan-OCR-text-locator-only","ruleStatus":"partial-rule-subset-implemented","note":"First-born-son restriction on birth month, birth day and Janma-nakshatra is in Chapter XIV; the time-window rules are distinct from Chapter XIII horoscope matching."},
  {"id":"mm-2-3-vajra-ghati","work":"Muhūrta Mārtaṇḍa","author":"Nārāyaṇa Daivajña","section":"Vajra-yoga timing rule","chapter":2,"verses":[2],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Muhūrta Mārtaṇḍa, Jagadīśvara Press, 1907; selected scan locator not yet fully collated","printedPages":[3],"sourceUrl":"https://karmasakha.com/texts/muhurta-martanda","verificationStatus":"secondary-edition-locator-only","ruleStatus":"partial-runtime-subset-implemented","note":"Only the first nine ghaṭīs of Vajra-yoga are currently encoded from the available source summary; direct 1907 scan collation and the remaining bad-yoga rules are pending."},
  {"id":"ds-3-69-guru-ravi-bala","work":"Dharmasindhu","author":"Kashinatha Upadhyaya","section":"Tṛtīya Pariccheda, bride-Jupiter and groom-Sun bala","chapter":3,"verses":[],"ceremonyType":"vivaha","domain":"ceremony-muhurta","edition":"Dharmasindhu, Nirṇaya Sāgara Press, 1888; e-text witness","printedPages":[39],"sourceUrl":"https://cdsharma.in/dharma-nirnay?t=path&g=ds&p=39","verificationStatus":"primary-edition-e-text-transcribed-scan-not-crosschecked","ruleStatus":"calculation-pending","note":"The source states bride's Jupiter bala and groom's Sun bala separately. Jupiter houses 2/5/7/9/11 are auspicious, 3/6/10 require worship, 4/8/12 are adverse with Cancer/Sagittarius/Pisces exceptions and emergency remedies; groom Sun houses 3/6/10/11 are auspicious, other positions require Graha-yajna. Remedy/grade handling remains pending."},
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
