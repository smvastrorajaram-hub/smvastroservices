# Prediction Engine V2 — calculation and Jyotisha interpretation QA

This CI artifact is produced from a de-identified regression chart by the V2-owned calculation and interpretation pipeline. It is an internal shadow QA result, not a customer report or a statement of proven predictive accuracy.

## Calculation boundary

- Local Swiss Ephemeris WASM 2.10.03 and local .se1 ephemeris files.
- Lahiri sidereal zodiac and Swiss Sripati cusp intervals for natal D1.
- Mean Rahu; Ketu is calculated at the exactly opposite longitude.
- D1 plus 15 BPHS Parashari Varga divisions (D2/D3/D4/D7/D9/D10/D12/D16/D20/D24/D27/D30/D40/D45/D60), plus a separately labelled D6 convention (Narasimha Rao). D6 is not counted as one of the BPHS Vargas.
- Every divisional chart has its own Varga Lagna, nine planet positions and twelve whole-sign houses.
- Vimshottari MD/AD/PD periods are generated from the sidereal Moon and its birth Nakshatra balance.
- Transit sign windows are sampled daily at 12:00 UTC; these are date-level windows, not exact ingress clock times.

## Jyotisha interpretation — draft version

Current module version: `smv-jyotisha-interpretation-v2.2.0-draft.1`.

The V2-owned interpretation layer contains five source-tagged rule families and maps all 38 event classes across 19 life domains to a review-required draft ruleset. It currently implements:

- Sign-based Parashari graha drishti for the seven visible grahas: quarter-strength positions at the 3rd/10th, half-strength at the 5th/9th, three-quarter at the 4th/8th and full at the 7th. Mars, Jupiter and Saturn receive their respective special full aspects. This yields 49 sign-based aspect entries per complete chart (7 grahas × 7 target positions).
- Functional lordship from each chart's Lagna, keeping Trikona, Trishadaya, mixed and Kendra-only ownership distinct. Kendra-only ownership does not automatically inherit natural benefic/malefic polarity.
- Natal Moon paksha is computed from D1 and carried consistently into the Varga interpretations.
- Exaltation, debilitation, own-sign, natural-friend and natural-enemy dignity labels. Debilitation is not used as an adverse verdict before cancellation rules are implemented and reviewed.
- House disposition aggregates lordship, natural nature, dignity, occupants and aspects. Mixed signals remain in the internal audit; a house becomes directional only when a weighted side clears the minimum score and margin.

The event engine checks two distinct directional D1 houses and independent confirmation from the event's required Varga. It does not generate an event merely to fill every domain.

## Real-chart QA result — reference date 8 December 2026

The regression run interpreted D1 plus all 16 configured divisional charts (17 charts total), audited all 19 life domains and 38 event classes, and generated **4 shadow candidates across 4 domains**:

| Domain | Event candidate |
|---|---|
| Turning points | Residence and life-setting transition |
| Parents | Parental support and care |
| Foreign travel | Overseas work or study opportunity |
| Fortune | Long-term support and new openings |

The other 15 domains emitted no candidate for this sample chart: Career, Job change, Skills, Business, Finance, Marriage, Children, Education, Property, Debt/competition, Health, Family, Siblings, Status and Spirituality. This is deliberate abstention for this chart/rule set; it does not mean those events cannot occur.

QA summary for this fixture:

- D1: nine planetary positions and twelve Sripati houses; house disposition count: 3 support, 2 pressure and 7 neutral.
- Graha drishti: 49 sign-based aspect entries in each of the 17 interpreted charts.
- Vimshottari hierarchy: 819 flattened MD/AD/PD periods; three active period levels at the reference date.
- Transit: 59 unique sign windows in the 90-day horizon; nine active planet/node windows at the reference date.
- Four bilingual candidate narratives; candidate text and evidence traces remain inside the QA artifact only.

## Validation and limitations

The latest GitHub Actions run passed JavaScript syntax validation and **34/34 V2 tests** (zero failures). Tests cover real-chart calculation-to-interpretation-to-event integration, 19-domain abstention, 38 event mappings, fractional sign-based drishti, Kendra-only lord neutrality, D1 Moon paksha inheritance, bilingual narrative safety and future-only event windows.

- [Latest CI run](https://github.com/smvastrorajaram-hub/smvastroservices/actions/runs/48091081736)
- [Latest QA artifact](https://github.com/smvastrorajaram-hub/smvastroservices/actions/runs/48091081736/artifacts/16181557854)

Still outside this draft: Shadbala synthesis, combustion, avasthas, planetary war, neecha-bhanga cancellation, Jaimini rasi drishti, Rahu/Ketu aspects and dignity, exact degree-based aspect virupas, event-outcome backtesting and calibrated probabilities. Transit sampling and candidate date windows are not event-specific timing validation.

All five interpretation rules and all 38 event mappings remain `draft-needs-qualified-jyotisha-review`. Passing software tests proves code behaviour only; it does not establish that the candidate forecasts are astrologically correct, comprehensive or predictively accurate.

**Release boundary:** branch-only, shadow-only, not connected to customer reports and not approved for production. No V1 production engine, Horoscope UI/boot, Firebase, customer/admin path or `main` branch code is changed.
