# SMV ASTRO Prediction Engine V2 — Independent Deep Career Blueprint

**Status:** Architecture/design specification only  
**Date:** 2026-12-08  
**Target branch:** feature/prediction-engine-v2  
**Current PR:** #765 — draft, open, not merged  
**Scope of this change:** Documentation only. No production code, V1 files, Horoscope UI, Firebase flow, or main branch changes.

## 1. Product objective

Prediction Engine V2 must become an independent astrological reasoning engine. It must not be a rewritten copy of V1 and must not use V1 predictions as inputs to produce V2 predictions.

V1 is retained only as an offline comparison baseline during validation. V2's runtime path must start from its own validated birth/chart input, calculate its own chart-derived facts, apply its own versioned rules, score its own evidence, calculate its own timing, and generate its own explanation.

**Scope clarification:** Career is one detailed worked example only; it is not the overall product scope or the only implementation priority. The master project scope is the unified, multi-domain architecture in [SMV-PREDICTION-V2-UNIFIED-LIFE-DOMAINS-AND-NARRATIVE-ARCHITECTURE.md](./SMV-PREDICTION-V2-UNIFIED-LIFE-DOMAINS-AND-NARRATIVE-ARCHITECTURE.md). That master design preserves the existing 19 broad areas and expands them into a hierarchical catalogue of many more subdomains and event types. This document supplies additional depth for the Career domain and must not be read as limiting V2 to Career.

The objective is better coverage, reasoning traceability, timing discipline, and eventually demonstrable predictive performance. No numerical accuracy claim is allowed until a sufficiently large, independently reviewed, outcome-labelled holdout set has been evaluated.

## 2. Source audit: smv-deep-career.zip

The supplied ZIP contains five files and approximately 175 KB of JavaScript.

| File | Existing responsibility | Reusable idea | Must not be copied unchanged |
|---|---|---|---|
| smv-deep-core.js | D1 model, whole-sign houses, dignity, D9/D10, Jaimini seven karakas, BAV/SAV, yogas, Vimshottari MD/AD, ingress-based slow transits | Explicit chart facts, domain relations, varga and timing concepts | Silent date fallback, implicit global ingress dependency, unversioned assumptions |
| smv-deep-career.js | 10th-house strength, career field ranking, service/business lean, career report sections | Evidence-led career topics and multi-factor career analysis | Fixed hand-assigned weights and deterministic conclusions treated as validated accuracy |
| smv-deep-career-timing.js | MD/AD scoring, future AD windows, Saturn/Jupiter/Rahu transit narrative, cautions | Separate natal, Dasha, transit and guidance sections | Existing score thresholds and timing classifications without outcome calibration |
| smv-deep-career-bank.js | Tamil descriptions for signs, planets, houses, yogas and planet-pair themes | Tamil terminology and structured language catalogue | One-factor-to-one-outcome wording that can overstate certainty |
| smv-deep-common.js | Tamil helpers, stable text selection, repetition audit | Language helpers and report repetition checks | Repetition control being mistaken for better astrological reasoning |

### 2.1 Important implementation observations

1. The supplied core derives D9 and D10 placements from sidereal longitudes and constructs whole-sign houses from the Lagna sign. These are explicit calculation choices and need independent golden-chart tests.
2. Jaimini Chara Karakas are ranked from the seven classical planets by degrees within sign. The selected seven-karaka convention must be recorded and versioned; do not silently mix it with an eight-karaka convention.
3. Ashtakavarga uses fixed Parashari BAV tables and sums them into SAV. Table values and selected reduction conventions need independent verification against trusted reference charts before production use.
4. The Vimshottari implementation derives the starting balance from the Moon's nakshatra and builds MD/AD periods. Its year-length convention is 365.25 days. The convention must be explicit and boundary-tested.
5. The supplied ZIP does not contain the ingress table used through the global SMVDeep.INGRESS. Transit generation therefore depends on an external runtime dependency not included in the ZIP.
6. The career module uses fixed numerical contributions for the 10th lord, house placement, SAV, occupants, aspects, yogas, Amatyakaraka and D10. The service/business decision is also a collection of hand-authored weighted rules. These are design hypotheses, not proof of measured prediction accuracy.
7. The timing module principally evaluates MD/AD combinations. It does not provide a complete independently calculated MD/AD/PD timing engine.
8. The report text bank is extensive and useful for Tamil presentation, but sentence selection and anti-repetition do not validate the underlying rule or its outcome.
9. In smv-deep-core.js, parseBirthMs() falls back to Date.now() when birth date/time cannot be parsed. V2 must reject invalid or missing required birth data rather than create a chart using the current date.
10. The ZIP has no complete sample chart corpus, labelled life-event history, independent transit-ingress dataset, or reproducible accuracy report. Syntax validity alone is not chart-calculation or prediction validation.

Relevant source locations for future code review:
- smv-deep-core.js:53-59 — birth-time parsing and unsafe fallback
- smv-deep-core.js:74-117 — chart model, houses, D9/D10, karakas and strengths
- smv-deep-core.js:136-159 — karakas, Ashtakavarga and boundary sensitivity
- smv-deep-core.js:187-244 — yoga detection
- smv-deep-core.js:247-281 — Vimshottari and ingress-based transit windows
- smv-deep-core.js:285-310 — planet/domain relation and MD/AD scoring
- smv-deep-career.js:13-48 — fixed career strength and field-ranking weights
- smv-deep-career.js:53-70 — service/business heuristic
- smv-deep-career-timing.js:60-139 — MD/AD window generation and narrative selection
- smv-deep-career-timing.js:141-206 — transit narrative and reliability wording

## 3. Current V2 branch: verified starting point

The current branch already has separate modules for input normalization, 19 domain definitions, evidence collection, scoring, timing, bilingual narrative and V1 comparison.

Current V2 behaviour is deliberately conservative:
- It accepts already-calculated planetary, house, aspect, varga, Dasha and transit data.
- It does not calculate a horoscope, derive missing vargas, or calculate/extrapolate missing Dasha/transit dates.
- It stores dignity, strength, retrograde and combustion as metadata unless a reviewed rule assigns a directional meaning.
- It keeps support and pressure separate and leaves a domain unresolved when directional evidence is absent.
- Its Strong/Moderate/Insufficient labels describe evidence coverage, not event probability or measured accuracy.

Current gaps that the independent design must close:
1. There is no full V2-owned birth-data-to-chart calculation pipeline in the current Prediction V2 modules.
2. There is no V2-owned astrological rule registry converting chart facts into reviewed domain-specific support/pressure/mixed signals.
3. The current evidence builder can carry house polarity to house-lord and occupant evidence, but it does not yet implement a complete planet-condition, dignity, Shadbala, yoga, dispositor, functional-lordship and varga rule system.
4. The current scorer sums evidence contributions and counts evidence/source variety. Before directional output is trusted, correlated and duplicated evidence must be grouped and capped.
5. The current V1 adapter and V1 comparison helper must remain outside V2's production prediction path.

The branch's current software regression workflow is green at head 1c7c30938b1fb4ff25b7f6536c1cb980381c63aa. This only verifies the existing software fixture and invariants; it does not verify astrological prediction accuracy.

## 4. Non-negotiable independence boundary

The production-facing V2 evaluator must:

- Not import prediction-synthesis.js.
- Not call buildPredictionV2FromV1Evidence().
- Not read V1-generated domain states, V1 narrative text, V1 report chapters, or V1 domain timing as prediction inputs.
- Not derive V2 polarity from V1 prose or a translated V1 result.
- Receive raw birth/chart facts through a V2-owned input contract and a V2-owned calculation pipeline.
- Generate all V2 rules, scores, windows and narrative from V2-owned evidence.

The existing V1 adapter may be retained temporarily as a test-only bridge for side-by-side comparison. It must be labelled and located as validation tooling, not a production dependency. V1 comparison is a separate evaluator that runs after independent V2 output has already been produced.

## 5. Target architecture

### Layer A — Strict input and provenance

Required input:
- Birth date, birth time, timezone or explicit UTC offset.
- Latitude and longitude of birth location.
- Reference date/time and timezone for the requested prediction.
- Ayanamsa identifier and version.
- House-system identifier and version.
- Ephemeris/calculation provider and data version.
- Birth-time quality: exact, rounded, estimated, unknown.
- Optional verified rectification interval, never silently assumed.

Rules:
- Reject invalid dates, impossible times, invalid coordinates and missing mandatory fields.
- Do not default missing birth date/time to the current date or current time.
- Preserve the difference between UTC, local civil time and timezone offset.
- Keep personal names and contact fields out of the chart engine, logs, fixtures and prediction evidence.
- Every calculated fact must retain calculation provenance and enough precision to reproduce it.

### Layer B — V2-owned chart calculation

V2 must produce a canonical calculation snapshot independently of V1:
- Sidereal planetary longitudes, sign, degree, speed, retrograde state and calculation timestamp.
- Ascendant and selected house model.
- D1 house lord, placement, occupancy, conjunction and graha-drishti facts.
- Required divisional charts, with D9 and D10 first for the Career pilot.
- D1/D9/D10 dignity and relevant strength facts.
- Shadbala components and total, with units and minimum-strength convention.
- Functional lordship by Lagna and declared Parashari rule profile.
- Jaimini Chara Karakas using the declared seven- or eight-karaka convention.
- BAV/SAV with table version and any reduction conventions explicitly recorded.
- Yoga facts with full formation, cancellation and strength conditions.
- Vimshottari MD/AD/PD start/end timestamps.
- Transit positions, ingresses, retrograde stations and relevant house references.

The implementation may use a vetted low-level ephemeris/calculation library, but it must not use V1's prediction synthesis or V1's already-interpreted output. Any shared astronomical primitive must be independently versioned and verified.

### Layer C — Versioned rule registry

Each astrological rule must be an independently testable record with:
- Stable rule ID and version.
- Domain and rule family.
- Declared Jyotisha convention/school.
- Required input facts.
- Exact true/false/unknown condition.
- Direction: support, pressure, mixed or neutral.
- Provisional contribution and family cap.
- Source references: chart, varga, planet, house, aspect, yoga or period.
- Correlation group to prevent duplicate counting.
- Human-readable reason in Tamil and English.
- Tests for positive, negative, boundary, missing and contradictory inputs.

A rule must never fire when its required data is missing. Missing data is unknown, not neutral proof and not an adverse indication.

### Layer D — Career-specific rule families

The first rule catalogue should cover:

| Rule family | Main facts to evaluate | Role in career analysis |
|---|---|---|
| D1 promise | 10th lord, 10th house, 6th, 2nd, 11th; supporting 3rd, 5th, 7th and 9th links | Core career promise and work environment |
| D10 confirmation | D10 Lagna, 10th lord, 10th occupants, aspects, relevant D10 dignity and links to D1 lords | Primary divisional confirmation for profession |
| D9 support | D9 placement and condition of the key D1 career planets | Supporting strength and continuity; not a substitute for D10 |
| Karma karakas | Saturn, Sun, Mercury and relevant natural karakas; Jaimini Amatyakaraka | Work style, authority, skill and responsibility |
| Functional lordship | Lagna-specific ownership and connections | Context-sensitive benefic/adverse role |
| Planet condition | Dignity, Shadbala, combustion, retrogression, avastha and dispositor | Quality/ability modifiers only under reviewed rules |
| Yoga | Formation, cancellation, strength and direct career relevance | Special combinations without double-counting their component links |
| Ashtakavarga | Relevant planet BAV and house/sign SAV | Supporting quantitative layer, not a standalone verdict |
| Service/business | 6th and 10th service links; 7th, 2nd and 11th commercial links; Mercury and D10 confirmation | Separate service-fit, business-fit and hybrid-fit axes |
| Career fields | Multi-planet and multi-chart patterns, not a single-planet label | Ranked sectors with evidence explanations |

D1 is the mandatory natal foundation. D10 is the primary professional varga. D9 is corroborative and must not be allowed to replace missing D10. If birth-time uncertainty crosses a D10 boundary, the system must reduce the reliability label or show both possible chart outcomes rather than pretending the D10 result is exact.

Service, business and hybrid are three separate fit scores. The engine must be able to report a close result or insufficient distinction. It must not force every chart into a single absolute category.

Career-field ranking must use multiple independent indicators. A single planet, one house occupant, one yoga name or one static text-bank entry must not determine a profession.

### Layer E — Evidence ledger and de-duplication

Every fired rule creates an immutable evidence item, for example:

- evidenceId
- domain
- ruleId and ruleVersion
- family and correlationGroup
- chartName (D1/D9/D10 etc.)
- sourcePlanet/sourceHouse/targetPlanet/targetHouse
- observed facts and exact values
- polarity
- provisionalWeight
- birthDataQuality
- calculationProvenance
- Tamil and English explanation

Evidence with the same underlying cause must not be counted as independent confirmation merely because it appears as a conjunction, house link, yoga and narrative sentence. The aggregator must cap each correlation group/family and preserve the full evidence ledger for audit.

### Layer F — Separate promise, activation and trigger

Do not combine all facts into one opaque score. Produce separate outputs:

1. Natal promise: durable D1/D10 career potential and constraints.
2. Capability/profile: profession style, leadership, technical, advisory, commercial and service patterns.
3. Period activation: MD, AD and PD relevance to the Career rule families.
4. Transit trigger: date-bounded support/pressure from relevant transits.
5. Window assessment: how natal promise, Dasha activation and transit trigger align during a specific interval.

The internal assessment should retain raw support, raw pressure, net balance and family contributions for audit. Do not expose these technical details or evidence explanations in the customer-facing report. Numerical weights remain provisional until reviewed and back-tested. Do not label a manually weighted score as an accuracy percentage.

### Layer G — Timing engine

- Calculate complete MD/AD/PD periods independently from the Moon's sidereal longitude and the declared Vimshottari convention.
- Store timestamps, source timezone and day-boundary convention.
- Use half-open Dasha intervals: start inclusive, end exclusive.
- Verify that adjacent periods have no gaps or overlaps, including leap years and exact boundary instants.
- Calculate transit windows from a versioned ephemeris/ingress source; do not depend on an undeclared global table.
- Include retrograde motion, sign re-entry and relevant exact transit events where the rule requires them.
- Keep transits from Lagna, natal Moon and other reference points explicitly labelled; never mix their house counts.
- Do not create future windows when the required ephemeris horizon is unavailable.
- Explain why a Dasha lord or transit is relevant to the domain through the evidence ledger.

### Layer H — Scoring and confidence

The scoring engine must:
- Aggregate support and pressure separately.
- Cap contributions by correlation group and evidence family.
- Avoid rewarding duplicated or derived copies of the same chart fact.
- Treat missing and neutral evidence differently.
- Display the components that create the score.
- Keep chart-data reliability, evidence coverage and outcome probability as separate concepts.

Initial labels may describe evidence coverage only. An event probability may be displayed only after calibration on a labelled dataset and an independent holdout evaluation. A score of 80 must never be silently presented as an 80% chance of getting a job, promotion, income rise or other event.

### Layer I — Tamil/English prediction narrative

Generate every report from V2's internal calculations, rules and evidence assessments. Each material prediction must remain internally traceable for auditing and validation. This internal trace must be completely invisible in the customer-facing report.

The Career report is written as life predictions, not as a chart-analysis or evidence-explanation document. Suitable customer-facing sections include:
1. Overall professional direction and career development.
2. Work style, professional strengths and suitable role/sector themes, stated as outcomes rather than astrological justifications.
3. Employment events: entry, job change, transfer, promotion, added responsibility or career transition, where independently supported.
4. Business, self-employment and partnership prospects, where relevant.
5. Professional income trends and work-related financial stability, without giving investment or borrowing instructions.
6. Leadership, recognition, reputation and workplace relationship themes.
7. Career challenges, transitions and possible resolution periods.
8. Distinct MD/AD/PD and transit-based time windows expressed in ordinary language.
9. Practical, non-deterministic guidance connected to the predicted life situations.

The report must not contain evidence explanations or even evidence-status comments. Never display evidence IDs, rule names, planetary/house/varga justifications, score formulas, technical reasoning, provenance, internal labels, or phrases saying that evidence/information/chart support is absent, insufficient, weak or unavailable. Do not show “ஆதாரம் இல்லை”, “ஆதாரம் கிடைக்கவில்லை”, “தகவல் போதவில்லை” or equivalent wording. If a specific event cannot be supported internally, silently omit that event instead of adding a placeholder, generic paragraph or explanation of its omission.

Use direct, natural, detailed Tamil and English prediction wording. Any uncertainty should be expressed naturally within the real-world outcome forecast, never as a comment about evidence quality. Do not convert a traditional indication into a guaranteed job, salary, promotion or event date.

## 6. Accuracy and validation plan

Software unit tests and astrological accuracy tests are different test classes.

### Calculation validation
- Golden charts with independently verified sidereal longitudes.
- D1, D9 and D10 boundary cases.
- Latitude/longitude, timezone, DST where applicable, leap-day and UTC conversion cases.
- Shadbala unit and convention checks.
- BAV/SAV reference checks.
- Chara Karaka tie and convention checks.
- Yoga formation and cancellation cases.
- MD/AD/PD exact start/end boundary checks.
- Transit ingress, retrograde, re-entry and missing-horizon cases.

### Prediction validation
Create an anonymized chart/event corpus with:
- Verified birth-time quality and source provenance.
- A fixed reference date for each prediction.
- Clearly defined outcome labels and outcome windows (for example, job change, promotion, business start, income change).
- Evidence of when an event actually occurred, not only the person's current status.
- Independent astrologer review of the chart rules and event labels.

Separate development, validation and blind holdout records by person/chart so that the same chart or near-duplicate cannot leak across splits. Freeze the rule and weight version before holdout evaluation.

Report:
- Event-level precision, recall and F1 where labels permit.
- Top-k ranking accuracy for career-field suggestions.
- Brier score, log loss and calibration curves only when probability outputs are calibrated.
- False-positive and false-negative rates by domain and birth-time quality.
- Results against V1 as a separate benchmark and against simple baselines.
- Sample size, exclusions, confidence intervals and all known limitations.

A passing software test suite does not demonstrate astrological accuracy. A single chart reconstruction does not demonstrate general performance. No “V2 is many times more accurate” claim is permitted until blind, independently reviewed results support it.

## 7. Proposed implementation sequence

| Phase | Deliverable | Exit condition |
|---|---|---|
| 0 — Blueprint | This architecture and safety boundary | Reviewed design |
| 1 — Input/provenance | Strict birth/chart schema and data-quality validation | No silent fallbacks; reproducible inputs |
| 2 — Calculation core | Independent D1/D9/D10, houses, aspects, karakas, strengths and Ashtakavarga | Golden-chart tests pass |
| 3 — Career rule registry | Versioned D1/D10/D9/karaka/yoga/domain rules | Every rule has positive, negative, missing and boundary tests |
| 4 — Evidence/scoring | De-duplicated evidence ledger and separate score dimensions | Every score is explainable and traceable |
| 5 — Timing | Independent MD/AD/PD and transit timeline | Boundary, coverage and provenance tests pass |
| 6 — Narrative | Tamil/English traceable report | No unsupported statement; repetition and translation checks pass |
| 7 — Backtesting | Anonymized historical outcomes and blind holdout report | Independent review and reproducible metrics |
| 8 — Shadow evaluation | V2-only calculation in isolated feature branch | No production output or UI dependency |
| 9 — Release review | Separate architecture, astrological and operational review | Explicit release approval required |

## 8. Suggested module boundaries

The existing V2 folder can evolve without changing V1 or the Horoscope UI:

- chart/input.mjs — strict birth and reference input
- chart/ephemeris.mjs — V2-owned astronomical calculation adapter
- chart/houses.mjs — house model, lords, occupancy and aspects
- chart/vargas.mjs — D9/D10 and domain-required vargas
- chart/strength.mjs — dignity, Shadbala and condition facts
- chart/karakas.mjs — Jaimini karakas
- chart/ashtakavarga.mjs — BAV/SAV
- chart/yogas.mjs — yoga formation, cancellation and strength
- rules/registry.mjs — versioned rule catalogue
- rules/career/*.mjs — career-specific rule families
- evidence/ledger.mjs — provenance and de-duplication
- scoring/aggregate.mjs — bounded family aggregation
- timing/vimshottari.mjs — MD/AD/PD
- timing/transits.mjs — transit windows
- narrative/career-ta.mjs and career-en.mjs — traceable reporting
- validation/backtest.mjs — offline evaluation only
- validation/v1-comparator.mjs — optional V1 benchmark only

These are proposed boundaries, not files already implemented.

## 9. Acceptance gates before any production connection

- V2 can run without importing or calling V1.
- Missing/invalid birth data causes a clear validation error; never a current-date fallback.
- Every output score and important sentence is internally traceable to evidence; technical evidence explanations are not shown in the customer report.
- No required varga, transit, Dasha or birth-time precision is silently fabricated.
- Dasha intervals are complete, non-overlapping and use the documented boundary convention.
- Same input and engine version produce the same output.
- Duplicate and correlated facts cannot inflate confidence or scores.
- Tamil and English narratives preserve the same evidence meaning.
- Blind validation reports are reproducible and reviewed.
- V1, existing Horoscope UI, customer output, admin output, Firebase and production paths remain unchanged until a separate explicit release decision.

## 10. Immediate next engineering task

Do not rewrite the career text bank or tune weights first. The next code task should be the V2-owned chart/input and evidence-rule contract, followed by a small set of fully testable Career rules for D1 10th lord, D1 6th/2nd/11th links and D10 confirmation. Only after those facts are computed independently should scoring and narrative be expanded.

**Current disposition:** this document defines the target architecture. It does not claim that the new calculation rules, scoring system, accuracy improvement or production integration have already been implemented.
