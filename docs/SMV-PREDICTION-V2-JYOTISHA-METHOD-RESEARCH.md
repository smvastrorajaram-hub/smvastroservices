# SMV ASTRO Prediction Engine V2 — Jyotisha method research and implementation plan

**Branch:** `feature/prediction-v2-41-62-v1-preserved`  
**Status:** research-led implementation; draft rules require qualified Jyotisha review  
**Method scope:** Parashari primary; Jaimini supplementary; Tajika annual chart as a separate module. **KP is explicitly excluded.**

## 1. The reading model

A careful chart reading is not a sum of “good planet” and “bad planet” labels. It has to establish, independently and in order:

1. **Natal promise:** ascendant, house meanings, house lords, occupants, karakas, sign dignity, dispositors, aspects, conjunctions, yogas, cancellations and strength.
2. **Subject-specific confirmation:** the appropriate varga for the topic (for example D9 for relationship/marriage, D10 for profession, D7 for children, D4 for property, D24 for education, D12 for parents, D20 for spiritual practice, D2 for wealth, D6/D30 for obstacles and wellbeing themes).
3. **Life-period activation:** Dasha and Bhukti/Antardasha, and where used, Pratyantardasha, evaluated through the lords' natal ownership, placement, association, dignity, strength and topic varga.
4. **External timing:** gochara from both natal Lagna and Moon, the transiting planet's house/sign/aspects, retrograde and station periods, Vedha rules where the selected source tradition supplies them, and agreement with the running Dasha.
5. **Event-specific narrative:** state the life matter first, describe the actual development and its likely practical expression, then give qualified timing and useful guidance. Internal source IDs, scores and technical audit are not customer prose.

The natal chart sets the promise; Dasha selects the operating period; gochara can help identify the sub-period in which an already-promised matter becomes active. A transit by itself must not manufacture an event that the natal chart and topic varga do not support.

## 2. Parashari primary method — source matrix

| Analysis family | Classical anchors | V2 implementation requirement |
|---|---|---|
| House meanings and house-lord placement | BPHS ch. 14–24; includes effects of all 12 lords in 12 houses and contradictory-effect rules | Topic-specific house matrix; lord's dignity, sign, house, dispositors, occupants and sambandha all retained |
| Functional lordship by ascendant | BPHS ch. 34 vv. 2–22 | Evaluate each ascendant separately: Trikona, Kendra, Trishadaya, Dusthana, Yogakaraka, Kendradhipati, mixed ownership, maraka and badhaka must be represented as distinct attributes—not one crude polarity |
| Natural and temporary relationships | BPHS ch. 34 vv. 8–17 and friendship tables | Natural nature, temporary friendship, compound relationship and functional ownership remain separate facts |
| Graha and Bhava drishti | BPHS ch. 26; fractional aspect strength and planet-specific Mars/Jupiter/Saturn corrections | Compute exact degree-based Drik Bala and sign-based aspect geometry; do not mistake a sign aspect for exact aspect strength |
| Planetary and house strength | BPHS ch. 27 | Full Shadbala components: Sthana, Dig, Kala, Cheshta, Naisargika and Drik; Bhava Bala evaluated separately. Store components, total, units and classical threshold provenance |
| Ishta/Kashta and yoga strength | BPHS ch. 28 | Derive only after the relevant strength components are valid; never infer from dignity alone |
| Avasthas | BPHS ch. 45: Balaadi, Jagradadi, Deeptadi, Lajjitaadi and Sayanadi families | Calculate each family with its own inputs and rules; report any input-dependent state as not computable rather than guessing |
| Planetary war and motion | BPHS ch. 27 vv. 20–25 and 35–40 | Identify eligible close conjunction/latitude conditions; calculate victor/loser and motional states with source-specific conventions |
| Combustion | BPHS combustion verses and planet-specific orbs | Keep angular distance to Sun, direct/retrograde state, orb table, and source variant; combustion modifies strength/interpretation, it is not an event on its own |
| Yogas and cancellation | BPHS yoga chapters; Raja/Dhana, Viparita, Neecha-bhanga and other named combinations | Each yoga requires exact prerequisites, cancellation tests, strength and topic relevance; no yoga from a simple two-planet keyword match |
| Divisional confirmation | BPHS varga chapters and topic-specific practice | D1 promise is cross-checked with the relevant Varga; Vargas must not be treated as independent natal charts |
| Special points and auxiliary grahas | BPHS ch. 25, 29–33 and related chapters | Gulika/Mandi, Upagrahas, special Lagnas and Arudha/karaka methods are separately versioned, with their own calculation inputs |

**Important:** BPHS chapter numbering differs between editions and translations. V2's source registry must record edition, chapter/verse, text/transliteration, translation and the exact implemented variant.

## 3. Dasha and Gochara timing

### Dasha

- Preserve exact UTC instants for the start/end of MD, AD and PD; do not round the internal boundaries to a civil date before event matching.
- For each candidate event, inspect the MD lord's overall natal promise, the AD lord's activation and the PD lord's more immediate association.
- For every period lord, examine house ownership, placement, occupants/conjunctions, aspects received/cast, dignity, dispositors, relevant karakas and topic-Varga position/strength.
- Vimshottari is the primary default only where its conditions and birth Moon data are valid. Conditional Dashas and other systems (including Jaimini Chara Dasha) remain separate methods and must not be mixed into Vimshottari scores.
- The existing V2 Vimshottari uses a 365.2422-day year convention. Its date/instant output must be golden-tested against an explicitly selected reference convention before being described as exact.

### Gochara

- Calculate planet longitude from Swiss Ephemeris, including retrograde motion, and refine sign/degree crossings with an explicit time precision.
- Read Jupiter, Saturn, nodes and the faster planets from both Lagna and Moon; include topic-specific house activation and aspects.
- Apply Vedha/obstruction only under the selected, documented classical transit scheme. Do not apply an unreferenced universal Vedha table.
- Require agreement with natal promise, the relevant varga and running Dasha before raising an event candidate.
- Publish intervals or windows, not a guaranteed event date. Current exact ingress refinement is one-second UTC inside a daily bracket; it is not yet a complete event-trigger calibration.

## 4. Ashtakavarga

V2 now computes the seven classical Bhinna-Ashtakavarga tables from eight contributors (Sun through Saturn plus Lagna), and the unreduced Sarvashtakavarga (SAV).

Fixed checksum totals: Sun 48, Moon 49, Mars 39, Mercury 54, Jupiter 56, Venus 52 and Saturn 39; the seven totals sum to 337. Rahu and Ketu do not receive individual classical BAV tables in this implementation. Their transit records can reference SAV but must not invent node BAV values.

**Still required before a complete Ashtakavarga timing engine:**
- Trikona Shodhana of BAV,
- Ekadhipatya Shodhana with occupied/empty sign exceptions,
- Rasi Pinda, Graha Pinda and Sodhya Pinda,
- Kakshya subdivision and Kakshya-lord strength,
- classical Vedha / Vipareeta Vedha handling and source-specific transit rules,
- worked-chart comparison against more than one independent manual/library.

A 337 checksum validates a table's row totals; it does not prove every bindu is correctly distributed. A published worked-chart regression is also required. SAV must remain unreduced; the shodhana operations apply to the individual BAV tables in the relevant classical procedures.

## 5. Jaimini supplementary system — separate calculation and interpretation

Jaimini is not a replacement for the Parashari result and must not share its aspect or lordship calculations.

**Implemented on this feature branch (supplementary audit only):**
- **8-Chara Karakas:** rank Sun–Saturn and Rahu by degrees traversed within the sign; Rahu is counted in reverse from 30 degrees. Exact ties are preserved and flagged for fixed-karaka resolution instead of being silently ordered.
- **Rashi Drishti:** all 12 signs receive their movable/fixed/dual sign-aspect map. Each chart records 36 sign-to-sign relationships and the planets occupying target signs.
- These facts are exposed under `jaiminiAudit`, separately from the Parashari `interpretationAudit`. They do not create event candidates or customer text.

**Not yet implemented:**
- **7-Karaka alternative:** the role mapping differs among classical/commentarial readings; no silent default is selected.
- **Arudha Padas / Arudha Lagna:** compute from house-to-lord sign counting and apply a named classical exception set. BPHS and Jaimini commentarial traditions can differ in the exceptions; do not silently blend variants.
- **Upapada Lagna:** derive from the 12th-house Arudha rule and interpret for relationship/marriage only alongside D1, D9 and the relevant Dasha.
- **Argala and Virodhargala:** calculate intervening sign influences and obstruction separately from ordinary aspects.
- **Karakamsha:** calculate from the selected Atmakaraka scheme and Navamsa position.
- **Chara Dasha:** implement as a dedicated sign-Dasha module with explicit direction, year-count and antardasha conventions; it must not be merged into Vimshottari periods.

The Jaimini layer should contribute its own evidence trace and supplementary narrative check. A disagreement with Parashari should be surfaced internally, not averaged into an unexplained score.

## 6. Tajika annual method — separate Varshaphala module

Tajika is a distinct annual predictive tradition, not a set of additional Parashari aspects.

Required calculations:
- exact annual return when the sidereal Sun returns to its natal sidereal longitude,
- annual chart for a selected and explicitly recorded location,
- Muntha and its lord,
- Varshesha selection from the source's candidates and strength tests,
- Pancha-vargiya bala,
- Tajika aspects with their own orbs, application/separation and Ithasala/Isarafa conditions,
- annual yogas and topic Sahams (with day/night and ordering conventions).

Annual interpretation must remain constrained by the natal chart and the current Dasha; an annual chart alone must not invent a life event. If a source edition differs, make that a named selectable variant.

## 7. Jaimini / Tajika are included; KP is not

KP (Krishnamurti Paddhati) is explicitly outside this project scope: no KP cuspal sub-lords, star-lord/sub-lord event rules, KP significator hierarchy or KP timing engine will be added.

## 8. Narrative policy — how a human astrologer would write

- **Domain summary:** one cohesive reading for the life matter (career, marriage, finance, family, etc.) based on the combined topic houses, lords, karakas, strength and relevant varga.
- **Event prediction:** a narrower, named development (promotion, job transfer, business partnership, marriage formalization, property purchase, overseas study, and so on), requiring its own independent D1 + topic-Varga confirmation.
- Never print labels such as “pressure”, “support score”, “this domain”, “rule ID”, “planetary justification” or technical source traces in customer prose.
- Do not join a generic favourable paragraph and generic adverse paragraph with a repeated stock connector. Mixed outcomes use a distinct event/domain-authored paragraph explaining the actual two-sided situation.
- A prediction should say what may happen, in which part of life, the nature of the development, and what the native can practically do. Avoid generic fortune-cookie phrases and avoid repeating the domain title in every sentence.
- Store all evidence, exact chart factors, Dasha/Gochara windows and method provenance privately for audit; publish only the clean bilingual narrative.
- Health output stays non-diagnostic and should direct a person with symptoms to a qualified clinician.

## 9. Source material consulted

Classical text and research references used to define the method boundaries (chapter numbering can differ between editions/translations):

- **Bṛhat Parāśara Horā Śāstra (BPHS):** chapters on houses and house-lord placement; ch. 26 graha aspects; ch. 27 Shadbala/Bhava Bala, motion and planetary war; ch. 28 Ishta/Kashta; ch. 32 Chara Karakas; ch. 34 functional lordship/Yogakarakas; ch. 45 Avasthas; ch. 46 and following Dasha systems; Ashtakavarga sections (chapter numbering differs in some editions).
- **BPHS ch. 34 translated text:** [Sanskrit Documents](https://sanskritdocuments.org/doc_z_misc_sociology_astrology/horaashaastraEng34-45.html) — Kendra/Trikona ownership, natural nature and mixed lordships.
- **BPHS ch. 27:** [VedicPupil Shadbala chapter](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-27) — six Bala components, motional strength, planetary war and Bhava Bala.
- **BPHS ch. 45 Avasthas:** [Lumin reference to five Avastha families and their source verses](https://docs.lumin.guru/build/reference/tools/get-avasthas) — used as a research index only; rules still require independent implementation review.
- **Phaladeepika, ch. 23 and ch. 26:** [Wisdomlib ch. 23 Ashtakavarga](https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621595.html) — BAV construction and transit interpretation; [Phaladeepika ch. 23 text and translation](https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621595.html).
- **Ashtakavarga tables:** [BPHS ch. 18](https://learning.astro-fusion.com/en/books/brihat-parashara-hora-shastra/chapter/18), [published BAV table cross-reference](https://witchcraftdaily.com/vedic/library/ashtakavarga/), and [Jatakaveda Ashtakavarga explanation](https://jatakaveda.com/library/study/ashtakavarga/). The fixed BAV row totals and 337 total are checksums, not substitutes for a worked-chart regression.
- **Ashtakavarga reductions:** [BPHS Samudaya reductions](https://learning.astro-fusion.com/hi/books/brihat-parashara-hora-shastra/chapter/20) and [Jatakaveda Shodhana explanation](https://jatakaveda.com/library/study/ashtakavarga/).
- **Jaimini:** [Sanskrit edition of Jaimini Sutras (Chowkhamba Vidya Bhavan)](https://sanskrit.nic.in/DigitalBook/J/Jaiminisutram.pdf); [BPHS ch. 32 Chara Karakas](https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-32); [Jaimini source map for Karakas, Rashi Drishti, Arudha and Argala](https://gokkubbe.org/ogren/jaimini?lang=en). Seven/eight Karaka and Arudha exception variants must remain named.
- **Tajika:** [Jatakaveda annual-chart/Varshaphala research](https://jatakaveda.com/library/study/annual-charts/), [Tajika Nilakanthi overview](https://astravya.co.in/library/text/tajika-neelakanthi), and the historical paper *Origins of the Tājika System of Astrological Aspects and Dignities*, History of Science in South Asia 6 (2018), pp. 162–199.
- **Swiss Ephemeris:** [Official Programmer's Manual](https://www.astro.com/swisseph/swephprg.htm) for ephemeris, speed, time conversion and house calculations. It states the dual AGPL/professional licensing model; the appropriate licence must be chosen before distributing software or activating a public service. This is a release gate, not solved by passing tests.

These references represent different textual editions and interpretive traditions. Before a rule is promoted beyond draft, its exact Sanskrit passage, translation, edition, alternative readings and regression fixtures must be recorded. KP material is deliberately not part of this source list or implementation.

## 10. Current code status on this feature branch

Implemented in this branch:
- independent Swiss Ephemeris D1 and 16 configured Vargas,
- V2 Vimshottari hierarchy,
- daily-bracketed transit ingress refinement to one-second UTC,
- draft Parashari sign-based Drishti, functional lordship, dignity, conjunction and combustion facts,
- separate Jaimini 8-Chara-Karaka and 36-link Rashi Drishti audit (no narrative activation),
- raw BAV/SAV and BAV/SAV bindu lookup per transit,
- separate authored domain-level copy for 19 life domains,
- distinct authored mixed-event copy for 38 event classes,
- private chart analysis carrying houses, lords, occupants, aspects, conjunctions, combustion, Dasha, transit and Ashtakavarga context.

Still incomplete / not approved:
- complete Shadbala and Bhava Bala,
- all five Avastha families,
- graha-yuddha and full motion/latitude validation,
- complete functional lordship including maraka/badhaka and all source variants,
- full yoga registry and cancellation engine,
- Ashtakavarga reductions, Pinda, Kakshya and Vedha,
- Jaimini 7-Karaka alternative, Arudha/Upapada, Argala/Virodhargala, Karakamsha interpretation and Chara Dasha,
- Tajika Varshaphala,
- event-specific timing calibration and outcome-labelled blind backtests.

**Latest branch CI:** run [48102181323](https://github.com/smvastrorajaram-hub/smvastroservices/actions/runs/48102181323) — 51 tests passed, 0 failed. On the de-identified real-chart fixture, 7 domain summaries and 4 specific event narratives were generated; all 19 domains were audited, BAV/SAV checksum = 337, and the supplementary Jaimini audit contains eight Chara Karakas plus 36 Rashi Drishti links. CI validates software behaviour only, not astrological correctness.

**Release boundary:** branch-only shadow work. V2 is not connected to the V1 production report/UI/Firebase path. PR #765 merged the isolated calculation milestone; this humanized narrative / expanded-method feature branch needs its own review PR. No KP functionality is present or planned.


## 9. Event-specific timing convergence layer — implementation status

**Implementation branch:** `feature/prediction-v2-quality-improvements`  
**Status:** experimental calculation/QA improvement; not a claim of calibrated Jyotisha timing.

The event timing collector now differs from the first humanized release:

1. It determines the planet set relevant to the specific event rule from that domain's karakas, the rule's D1 houses, their lords and occupants, and planets placed in those houses.
2. It collects only dated Vimshottari periods whose lords/related lords belong to that set.
3. It separately collects only dated transits whose planet belongs to the set or whose supplied transit house is one of the event rule's houses.
4. It intersects each related Dasha interval with each related transit interval. Only a non-empty intersection may become a public event date window.
5. When both inputs have valid UTC start/end instants, intersection uses exact half-open intervals `[start,end)`; the displayed date end is the final UTC calendar date before the exclusive end instant.
6. When one or more UTC bounds are absent, date-only fallback treats Dasha end as exclusive and transit end as inclusive. It is deliberately conservative and is labelled separately in the internal audit.
7. If the report reference date is absent/invalid, no event timing window is emitted. A Dasha-only date or a transit-only date is not presented as a combined timing forecast.
8. The collector retains related Dasha/transit candidates, actual intersection counts, selected activator pairs, precision and abstention reason in the internal QA audit. No score is described as a probability.

The top four distinct overlapping windows are selected using an explicit *specificity ordering* that prefers Pratyantardasha, then Antardasha, then Mahadasha, and prefers planet-specific transit matches over house-only matches. This ordering is an engineering prioritisation heuristic, not a calibrated prediction score. Shared windows across events can still occur when they genuinely share Dasha/transit activators; repeated dates alone are not evidence of a bug.

### Known limitations remaining

- The current engine does not yet apply every tradition-specific Dasha lord promise rule, topic-Varga strength, Lagna- and Moon-relative transit evaluation, transit aspect/retrograde station refinement, Vedha, or event-outcome calibration to each intersection.
- The new layer proves date-interval convergence in supplied evidence only. It does not establish that the corresponding life event will occur during that interval.
- For daily-bracketed transit windows, the source interval's calculation precision remains subject to the underlying transit calculation and its boundary metadata. The intersection algorithm cannot increase source precision.
- A missing or invalid Dasha/transit input remains missing; the engine does not extrapolate future periods.
- The existing 38 event rule mappings and interpretation rules remain draft and require qualified Jyotisha review and blind outcome-labelled validation.

### Narrative specificity addition

Event copy now has an optional evidence-selected focus sentence. The focus is selected from the domain's authored focus bank by the strongest matching D1 directional house within that event rule's topic houses. The selected focus-house ID and selection mode remain private in the internal event audit. The customer text still uses authored event/domain copy; it is more context-sensitive than direction-only stock wording, but it is not yet a fully bespoke natural-language synthesis for every chart combination.

### V1 adapter preservation

The isolated V1 evidence adapter now uses `house.state` as a fallback after `polarity`, `signal` and `quality`. This is only for offline adapter/regression use. It does not cause the independent birth-data calculation path to call V1, and it does not modify V1 production.
