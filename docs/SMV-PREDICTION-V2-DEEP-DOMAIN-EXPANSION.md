# SMV ASTRO Prediction Engine V2 — Deep domain expansion

**Branch:** `feature/prediction-v2-41-62-v1-preserved`  
**Status:** draft / shadow-only / qualified Jyotisha review required  
**Catalogue:** `smv-life-events-v2.2.0`  
**Scope:** 41 life domains and 62 event classes  
**Production:** not activated; current users remain on V1  
**Website integration:** deliberately not connected; this branch contains standalone V2 engine/report modules only

## 1. Source package and adaptation boundary

The user-supplied `smv-deep-prediction-update.zip` contains a separate browser-oriented Deep Prediction Engine v1. Its README describes 19 existing plus 22 new life domains, a detailed career report, sign-level ingress data for Saturn/Jupiter/Rahu covering 1940–2072, Vimshottari timing, Ashtakavarga, D9/D10 context, and a Node sample that calls the repository's existing Swiss chart function.

V2 uses that package as a topic and rule-design reference, not as a production code drop:

- The package's 22 new life-area labels, their primary/secondary house groupings, karaka lists, and caution themes are mapped into V2-owned domain and event definitions.
- Career coverage is extended with separate field-specialisation and employment/independent-path events.
- The package's existing chart-object format and `horoscope-predictions.js` integration are not copied into V2.
- The ZIP's fixed 1940–2072 ingress table is not used for V2 timing. V2 continues to calculate dated transit windows with its independent Swiss Ephemeris path.
- V1 prediction text and V1 output states are not read by the V2 event engine. The original personal horoscope PDF and its paragraphs are not committed to this public repository.

## 2. Expanded domain map

The following 22 domain definitions preserve the supplied package's primary/secondary house roles and karaka mapping. V2 stores `primaryHouses` and `secondaryHouses` separately and also keeps their union in `houses` for its evidence engine.

| V2 domain | Primary houses | Secondary houses | Karakas |
|---|---:|---:|---|
| govjob | 10, 6 | 1, 9, 11 | Sun, Saturn |
| foreign | 12, 9 | 3, 7, 10 | Rahu, Saturn |
| income | 11, 2 | 10, 9 | Jupiter, Mercury |
| investment | 5, 8, 11 | 2, 9 | Jupiter, Rahu |
| inheritance | 8, 2 | 4, 9, 11 | Saturn, Ketu |
| legal | 6, 8 | 7, 12 | Saturn, Mars |
| rivals | 6, 7 | 8, 12 | Mars, Rahu |
| vehicles | 4, 11 | 2, 7 | Venus, Moon |
| love | 5, 7 | 11, 12 | Venus, Moon |
| spouse | 7 | 2, 1 | Venus, Jupiter |
| harmony | 7, 2 | 4, 8, 12 | Venus, Jupiter |
| mind | 4, 1 | 5, 12 | Moon |
| intellect | 5, 3 | 2, 4 | Mercury, Jupiter |
| creativity | 5, 3 | 2, 11 | Venus, Mercury |
| research | 8, 12 | 5, 9 | Ketu, Saturn |
| friends | 11, 3 | 7, 5 | Mercury, Jupiter |
| fame | 10, 1 | 5, 11 | Sun, Rahu |
| leadership | 1, 10 | 3, 9 | Sun, Mars |
| stamina | 3, 1 | 6, 10 | Mars, Sun |
| dharma | 9, 12 | 5, 1 | Jupiter, Ketu |
| tech | 3, 10, 11 | 5, 8 | Mercury, Rahu |
| laterlife | 12, 4 | 10, 9 | Saturn, Ketu |

The source package provides these house and karaka associations; it does **not** provide an authoritative topic-specific Varga for every new domain. V2's required Varga per event is therefore an explicit provisional design choice, not a claim that the source package or a classical text prescribes that exact mapping.

## 3. Event-level Varga choices in this draft

| Event class | Required Varga | Status / note |
|---|---|---|
| Career field specialisation | D10 | Provisional professional-role confirmation |
| Career employment / independent path | D10 | Provisional professional-role confirmation |
| Public service / government exam | D10 | Provisional career confirmation |
| Overseas opportunity / settlement | D4 | Provisional residence/relocation confirmation |
| Pay growth / additional income | D2 | Provisional wealth confirmation |
| Investment discipline / risk review | D2 | Provisional wealth-context confirmation only; not investment advice |
| Inheritance / estate resolution | D2 | Provisional shared-wealth confirmation |
| Legal / contract resolution | D6 | Provisional dispute/obstacle convention |
| Competition / opposition | D6 | Provisional dispute/obstacle convention |
| Vehicle / comfort acquisition | D4 | Provisional property/comfort confirmation |
| Romantic relationship | D9 | Provisional relationship confirmation |
| Spouse / shared-life context | D9 | Provisional relationship confirmation |
| Marital harmony / shared duties | D9 | Provisional relationship confirmation |
| Emotional balance / support routines | D30 | Provisional vulnerability/strain context; not a diagnosis |
| Memory / analytical learning | D24 | Provisional education/learning confirmation |
| Creative work / publication | D24 | Provisional learning/talent confirmation |
| Research / specialist study | D24 | Provisional specialist-learning confirmation |
| Friendships / support networks | D3 | Provisional initiative/peer-network confirmation |
| Public reputation / visibility | D10 | Provisional professional-visibility confirmation |
| Leadership / team responsibility | D10 | Provisional role-responsibility confirmation |
| Initiative / physical resilience | D6 | Provisional challenge/routine confirmation; not a medical assessment |
| Dharma / service / pilgrimage | D20 | Provisional spiritual-practice confirmation |
| Technology / innovation | D10 | Provisional professional-application confirmation |
| Later-life / retirement planning | D12 | Provisional family/continuity context; no lifespan or death timing |

D6 follows the separately labelled Narasimha Rao convention already documented in V2; it is not represented here as one of the BPHS Shodasa Vargas. D30 and D12 also require explicit school/interpretation review for the use cases above. A missing required Varga still causes the event to abstain; V2 does not invent missing chart placements.

## 4. V2 evidence and calculation path

For raw birth-data runs, V2 continues to calculate its own chart and timing inputs:

1. Swiss Ephemeris local `.se1` positions with Lahiri sidereal mode and Sripati houses.
2. V2-owned divisional-chart transformations, including the separately labelled D6 convention.
3. V2 Vimshottari periods and Swiss transit windows over the configured horizon.
4. V2 Ashtakavarga and Jaimini supplementary analysis.
5. A separate raw-birth BPHS Shadbala and Bhava Bala sidecar, with an independent chart-alignment check against V2 D1.

The strength sidecar is now carried into each event's **internal audit context** only when its independently calculated chart aligns with V2 D1 within the declared tolerance. It reports selected Shadbala planetary rows and relevant Bhava Bala rows. It does not create support/pressure polarity, does not add an event evidence vote, and does not relax the requirement for at least two directional D1 houses plus the event's required Varga confirmation.

This deliberately differs from the supplied deep engine's direct use of a chart's pre-existing `strength2.percent` value in its score. V2 will not treat a possibly upstream chart strength field as a substitute for its own independently calculated strength sidecar.

## 5. Event gate and timing

Each event remains chart-evidence driven:

- At least two distinct relevant D1 houses must independently show the same direction.
- The event's required Varga must independently confirm that direction.
- Opposing evidence is retained as a mixed result; insufficient or missing evidence causes abstention.
- Event timing is emitted only from intersections between topic-related Dasha periods and topic-related dated transit windows.
- The timing intersection is experimental activation context. It is not an empirically calibrated event date, probability, or promise.

The 1992 benchmark reference remains 31 July 1992, 22:05:28 IST, Perambalur, with the existing 365-day transit horizon unless a separate documented test changes it.

## 6. Narrative and sensitive-topic safeguards

All new event types have distinct Tamil and English positive, challenging, and practical-guidance text, plus an authored mixed narrative. New domain-level support, impact, mixed, focus, and guidance profiles are also added.

Important limits retained in the copy:

- Investment text is risk-awareness language, not buy/sell advice or a return guarantee.
- Legal and inheritance text does not predict a court outcome or determine legal entitlement.
- Relationship and spouse text does not claim to determine another person's character or consent.
- Mind, stamina and wellbeing text is not a medical or mental-health diagnosis.
- Later-life text does not infer a lifespan or time of death.

Customer-facing narrative rendering remains a strict allow-list. Internal planet names, scores, evidence IDs, Shadbala, Bhava Bala and rule traces are not copied into the customer prose.

## 7. Test and review gates

The branch updates structural coverage tests to expect 41 domains and 62 event classes, with a defined event count for each domain. Tests also require:

- unique Tamil and English positive text for every event;
- unique Tamil and English mixed narrative text for every event;
- complete title/positive/challenging/guidance pairs;
- explicit draft interpretation provenance for all 62 rules;
- D1 plus required-Varga confirmation and abstention for missing Vargas;
- Dasha/transit overlap for timing windows;
- aligned Shadbala/Bhava Bala present in the internal audit without changing any event direction or publication gate;
- no internal calculation fields in the customer narrative.

**Release state:** draft / shadow-only. No merge to `main`, no V1 replacement, no production wiring, and no customer activation. A new private 1992 V1-versus-V2 full-text review and explicit approval are required before any production decision.
