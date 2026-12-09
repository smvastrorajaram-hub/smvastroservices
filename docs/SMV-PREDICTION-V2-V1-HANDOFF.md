# Prediction Engine V2 — PR #771 41/62 with V1 Section X Preview

**V2 source baseline:** PR #771 merge commit `f251c5bd277ae3e082d004edd34cdb17b9a36ae2`
**Catalogue:** 41 life domains / 62 event classes (`smv-life-events-v2.2.0`)
**V1 integration baseline:** PR #773 merge commit `b322bff7f91ba0a32dcbb4be20a478cae582c975`
**Status:** Draft Preview only. Do not merge or activate in Production without explicit owner approval.

## Section X behaviour

- The existing SMV ASTRO V1 Horoscope calculation remains the calculation source of truth.
- V2 consumes the already-completed V1 chart, supplied divisional charts, Ashtakavarga/Jaimini data, Vimshottari periods and the exact V1 15-year Swiss transit timeline.
- V2 does not call its separate birth-data calculator from the customer Horoscope path and does not calculate a second natal chart.
- Section X displays evidence-qualified V2 output and keeps the complete V1 reading in an expandable comparison panel.
- If V2 cannot complete, or the date-matched V1 transit timeline fails validation, Section X restores the complete V1 result.
- The V1 timeline adapter uses actual initial sidereal signs and validates each ingress for date, continuity and duplicate entries. Invalid planet sequences are withheld.
- Save/Print readiness waits for the completed V1 12-house timeline and accepts a completed V2 report.

## Three report-quality safeguards

1. **No repeated parent/event wording.** Where event-level predictions exist for a domain, those replace its broader domain summary. Event-specific copy does not append the same generic domain-focus sentence.
2. **Event-specific timing only.** A displayed event window is the intersection of a relevant Dasha period and a transit window related to that event's planets/houses. Non-overlapping periods, broad domain windows and unsupported dates are not displayed. Events without a validated overlap are shown without a date range.
3. **Evidence-gated abstention.** Each event still requires the PR #771 D1 directional threshold and its required Varga confirmation. Missing, neutral or one-sided evidence does not create an event. Domains with no qualifying summary or events are silently omitted; no generic filler prediction is inserted.

## Catalogue scope

The source catalogue is restored from PR #771: 41 domain definitions and 62 distinct event classes. This is catalogue coverage, not a promise that each individual chart receives 62 predictions. Actual output depends on event-by-event D1/Varga evidence and validated timing inputs.

## Release boundary

No Firebase, authentication, payment, quota, booking, profile or admin path is changed. No other Horoscope report section is routed through V2. V2 remains Preview-only; production activation is false. Passing software tests validates code behaviour only, not Jyotisha correctness or calibrated predictive accuracy. All interpretation rules still require qualified expert review and outcome validation.
