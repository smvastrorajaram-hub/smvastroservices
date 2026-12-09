# Prediction Engine V2 — V1 separation and future handoff

## Current release boundary

- Prediction Engine V2 is maintained as a standalone, shadow-only engine with **41 life domains and 62 event classes**.
- The existing customer-facing Horoscope report continues to use the current V1 calculation and V1 Section X report.
- V1's `horoscope.js`, `d1-15-year-reading.mjs`, `horoscope.css`, and `sw.js` are intentionally unchanged in this branch.
- The V2 website adapter can accept a completed website calculation as a future integration interface, but no current website code calls it.
- The V2 bilingual report renderer is available as a standalone module; it is not mounted into the customer-facing report.
- No V2 report is shown to a customer, and no production activation occurs through this branch.

## What is included in the isolated V2 engine

- 41 V2 life-domain definitions and 62 event rules.
- Bilingual domain narratives, event-specific narratives, event timing and report rendering.
- Standalone birth-data calculation and an optional website-calculation adapter.
- Evidence/Varga gates, abstention behavior and internal audit.
- Regression tests, a 1992 comparison/quality-assessment build and CI checks.

## Future integration — separate approval required

A later V1-to-V2 rollout would be a distinct change. It would require a reviewed update to the Section X call path, the V1 transit-timeline handoff, report styling, Save/Print readiness and service-worker precaching. That work must be kept out of this isolated engine branch until explicitly approved.

## Review boundary

The 41/62 catalogue and its Varga choices remain provisional Jyotisha hypotheses. Passing software tests does not demonstrate astrological correctness or predictive accuracy. Qualified Jyotisha review and outcome-labelled validation are required before customer-facing use.
