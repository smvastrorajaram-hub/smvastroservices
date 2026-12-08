# Prediction Engine V2 — calculation, interpretation and humanized narrative QA

This CI artifact is produced from a de-identified regression chart by the V2-owned calculation, interpretation and narrative pipeline. It is an internal shadow QA result, not an approved customer report and not a statement of proven predictive accuracy.

## Calculation boundary

- Local Swiss Ephemeris WASM 2.10.03 and local .se1 ephemeris files; Lahiri sidereal zodiac and Swiss Sripati cusp intervals for natal D1.
- Mean Rahu; Ketu is calculated at the exactly opposite longitude.
- D1 plus 15 BPHS Parashari Varga divisions (D2/D3/D4/D7/D9/D10/D12/D16/D20/D24/D27/D30/D40/D45/D60), plus separately labelled D6 (Narasimha Rao convention). D6 is not counted as one of the BPHS Vargas.
- Each divisional chart has its own Varga Lagna, nine planet positions and twelve whole-sign houses.
- Vimshottari MD/AD/PD periods are generated from sidereal Moon longitude and the birth Nakshatra balance. Exact UTC boundaries are kept internally; the selected 365.2422-day year convention still needs golden-chart validation against the chosen reference tradition.
- Transit sign ingresses are bracketed with daily 12:00 UTC samples and refined by Swiss Ephemeris binary search to one-second UTC. A window ending only because the configured horizon ends is explicitly marked as horizon-capped, not as a planet's actual next ingress.
- Every transit window carries BAV/SAV bindu context where the classical table exists.

## Jyotisha interpretation — draft version

Current module version: `smv-jyotisha-interpretation-v2.3.0-draft.1`.

The V2-owned Parashari layer has five source-tagged interpretation families and maps 38 event classes across 19 life domains to a review-required draft ruleset. It currently implements:

- Sign-based Parashari graha drishti for seven visible grahas: quarter strength at the 3rd/10th, half at the 5th/9th, three-quarter at the 4th/8th and full at the 7th. Mars, Jupiter and Saturn receive their special full aspects. Each complete chart records 49 sign-based aspect entries.
- Functional lordship from each chart's Lagna, with Trikona, Trishadaya, mixed and Kendra-only ownership kept distinct. Kendra-only ownership does not automatically inherit natural benefic/malefic polarity.
- Natal Moon paksha computed from D1 and inherited consistently by Vargas.
- Exaltation, debilitation, own-sign, natural-friend and natural-enemy dignity facts. Debilitation is not used as an adverse verdict before cancellation rules are implemented.
- D1 conjunction facts (same sign plus longitude separation) and planet-specific combustion facts, inherited from the natal D1 into corresponding Vargas. These are stored as facts, not standalone event votes.
- Composite house disposition from lordship, natural nature, dignity, occupants and aspects; mixed votes remain in the internal audit.

## Ashtakavarga

The branch calculates seven unreduced Bhinna-Ashtakavarga tables from eight contributors (Sun–Saturn plus Lagna) and sums them into Sarvashtakavarga. The standard row totals are Sun 48, Moon 49, Mars 39, Mercury 54, Jupiter 56, Venus 52 and Saturn 39, total 337. Rahu/Ketu do not receive separate classical BAV tables in this implementation; node transit records can carry SAV but do not invent a node BAV.

Trikona Shodhana, Ekadhipatya Shodhana, Sodhya Pinda, Kakshya and the full classical Vedha layer remain not implemented.

## Jaimini supplementary audit

Jaimini is kept separate from Parashari. The branch currently calculates:
- 8-Chara-Karaka ranking (Sun–Saturn plus Rahu counted backwards from 30 degrees), preserving exact-degree ties for fixed-karaka resolution.
- The 12-sign Rashi Drishti map (36 sign-to-sign links) and planets occupying the aspected signs.

The seven-karaka variant, Arudha/Upapada exception variants, Argala/Virodhargala, Karakamsha interpretation and Chara Dasha remain unimplemented. The Jaimini audit does not create event predictions or customer wording. Tajika Varshaphala is planned as a separate annual-chart module. KP is explicitly excluded.

## Humanized 19-domain and 38-event output

There are two different customer-facing layers:

1. A domain-level summary for a life area (career, relationship, finance, family, and so on). It is released only when at least two distinct directional D1 houses and a relevant topic-Varga house independently confirm a direction.
2. A narrower event forecast (for example, professional-role evolution, parental support/care or overseas work/study). Each event has its own house set, required Varga and authored Tamil/English copy. Mixed outcomes use a separate event-authored paragraph rather than concatenating two stock paragraphs.

The customer narrative allow-list suppresses internal evidence, scores, rule IDs, chart factors and technical labels such as “pressure” or “this domain”. Chart details remain in the private QA audit.

## Real-chart QA result — reference date 8 December 2026

The regression run interpreted D1 plus all 16 configured divisional charts (17 charts total), audited all 19 domains and 38 event classes, and generated:

- **7 domain summaries**: Career, Skills, Turning points, Parents, Siblings, Foreign travel and Fortune.
- **4 event candidates**: Residence/life-setting transition, Parental support/care, Overseas work/study, and Long-term support/new openings.
- The remaining 12 domains did not pass the domain-summary threshold; the other 15 domains did not produce an event candidate. They are silently omitted rather than filled with placeholders.

Additional QA values:
- D1: nine planetary positions and twelve Sripati houses; house disposition count: 3 support, 2 pressure and 7 neutral.
- 49 sign-based Parashari drishti entries in each of the 17 interpreted charts.
- BAV/SAV checksum: 337.
- Jaimini supplementary audit: eight Chara Karakas, 12 sign maps and 36 Rashi Drishti links.
- Vimshottari hierarchy: 819 periods; three active levels at the reference date.
- Transit: 59 unique windows in the 90-day horizon; nine active planet/node windows at the reference date.

This is a code-path fixture result, not a guarantee that the listed events will occur. It does not prove the excluded events will not occur.

## Validation and limitations

Latest GitHub Actions run: **51/51 tests passed, 0 failed**.

The test suite includes:
- real Swiss calculation through 16 Vargas, Dasha, transit and chart interpretation,
- 337-point Ashtakavarga invariants and BAV/SAV transit lookup,
- D1 combustion/conjunction facts and Varga inheritance,
- Jaimini Chara Karaka, Rahu reverse degree, tie preservation and Rashi Drishti,
- 19-domain summary gating and 38 distinct mixed-event narratives,
- customer-copy suppression of repetitive/internal wording and production isolation checks.

- [Latest CI run](https://github.com/smvastrorajaram-hub/smvastroservices/actions/runs/48102181323)
- [Latest real-chart QA artifact](https://github.com/smvastrorajaram-hub/smvastroservices/actions/runs/48102181323/artifacts/16186348906)
- [Method research and source matrix](../../docs/SMV-PREDICTION-V2-JYOTISHA-METHOD-RESEARCH.md)

Still outside this draft: complete Shadbala/Bhava Bala, all five Avastha families, planetary war and full motion/latitude synthesis, complete Maraka/Badhaka and functional-lordship variants, yoga formation/cancellation, Ashtakavarga reductions/Pinda/Kakshya/Vedha, full Jaimini methods and Chara Dasha, Tajika annual chart, event-specific timing validation and outcome-labelled blind backtests.

Passing software tests proves code behaviour only. It does not establish Jyotisha correctness or predictive accuracy. All event rules and the supplementary methods remain draft-needs-qualified-review.

**Release boundary:** feature branch only, shadow-only, not connected to customer reports. PR #765 merged the isolated calculation milestone; this separate humanized-report / expanded-method branch needs independent review and approval. No V1 production engine, Horoscope UI/boot, Firebase, customer/admin path or production wiring is changed. No KP logic is implemented or planned.
