# Prediction Engine V2 — V1 Horoscope handoff

## Feature-branch changes

- V1 Section X invokes the V2 website-result adapter after the existing 15-year report-date transit timeline completes.
- V2 reuses the completed V1 natal chart, divisional charts, Ashtakavarga, Jaimini and supplied Dasha data; it does not run a second natal ephemeris calculation.
- V1's 15-year Swiss transit builder exposes its actual initial Jupiter, Saturn, Rahu and Ketu signs. V2 maps only those positions and the timeline's recorded ingress events into date-only transit windows.
- V2 withholds transit data if the report date does not match, an initial sign is missing, or a sign-ingress sequence fails continuity validation.
- Section X displays all 41 domains, generated bilingual summaries/events, and explicit abstention explanations for domains that do not pass the evidence/Varga gate.
- If V2 or its required transit handoff fails, the existing V1 output remains available as a clearly labelled fallback. It is not represented as V2.
- Save/Print readiness recognises a completed V2 Section X report. The service worker precaches every V2 module and report renderer.

## Release boundary

This is a Draft feature branch, not production activation. It has not been merged into \`main\`. V2 Jyotisha rules remain provisional and require qualified review and outcome-based validation. Passing CI validates software behavior, not astrological accuracy. Existing abstention/no-missing-Varga policies remain in force; misaligned Shadbala/Bhava Bala cannot create event direction or bypass gates.
