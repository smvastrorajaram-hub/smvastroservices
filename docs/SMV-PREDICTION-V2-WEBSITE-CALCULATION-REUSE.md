# SMV ASTRO Prediction V2 — Existing Website Calculation Reuse

**Status:** Draft integration contract; shadow-only.  
**Branch:** `feature/prediction-v2-humanized-reports`  
**Primary entry point:** `public/horoscope/prediction-v2/website-adapter.mjs`

## 1. Source of truth

The website's completed calculation path is:

`SMVOfflineEngine.full()` → `{ chart, advanced, phase4, birthPanchang, dailyPanchang, transit }`

Source:
- `public/horoscope/offline/offline-engine.mjs`
- `public/horoscope/offline/server-wrapper.browser.mjs`
- `public/horoscope/offline/astro_advanced.browser.mjs`
- `public/horoscope/offline/dasa_engine.browser.mjs`

The adapter accepts a completed result (`ok === true`, `meta.complete === true`). It does not initialize Swiss Ephemeris, calculate birth longitudes, rebuild the website's Shadbala/Bhava Bala, recompute Ashtakavarga, or run a replacement Tajaka/Dasha engine.

## 2. Existing website result groups

| Existing result | Website source / output path | V2 handling |
|---|---|---|
| D1 planets, Lagna and Sripati Bhavas | `chart.planets`, `chart.lagna`, `chart.bhavas` | Re-shaped into V2's D1 chart contract; source chart is retained |
| Shadbala six components and final values | `chart.planets[].strength6`, `chart.shadbalaMethod` | Retained per planet with method and certification metadata |
| Graha Yuddha evidence/adjustment | Existing BPHS Shadbala assembly and `strength6` war evidence | Retained inside the full chart and per-planet strength records |
| Bhava Bala | `chart.bhavaBala` | Retained as its own 12-house result; not mixed into Shadbala |
| BAV/SAV, Prastara, Kakshya | `advanced.ashtakavarga` | Re-used as the V2 Ashtakavarga input; no duplicate V2 Ashtakavarga calculation on this route |
| Divisional placements | `advanced.vargas` | Re-shaped using the website's exported `vargaSign()` helper; original Varga array retained |
| Balaadi Avastha | `advanced.avastha` | Retained unchanged |
| Other Avastha families | `advanced.avastha154` | Retained unchanged |
| Arudha/Upapada, Rasi Drishti, Argala/Virodhargala | `advanced.v5.phase1` | Retained as a separate Jaimini/Parashari evidence stream |
| Chara Karakas and Karakamsha | `advanced.phase2`, `advanced.v5.jaimini` | Website convention and returned role rows retained; not silently replaced with V2's draft convention |
| Yoga analysis | `advanced.phase2.yogas` | Retained as the website's existing Yoga result |
| Sodhya Pinda and Sahams | `advanced.v5.sodhyaPinda`, `advanced.v5.sahams` | Retained unchanged |
| Tajika / annual chart | `chart.tajakaAnnual`, `advanced.tajaka` | Complete annual return and Tajika result objects retained, without a field allow-list |
| Dasha systems | `chart.dashas`, `full.phase4` | Vimshottari input is normalized for current V2 timing; complete Phase-4 result is retained separately |
| Daily transit and Panchang | `full.transit`, `full.dailyPanchang`, `full.birthPanchang` | Snapshot objects retained; no synthetic multi-day transit timeline is inferred from a one-day snapshot |

The adapter also retains `websiteEvidence.rawResult` as the original completed object, and `websiteEvidence.advancedResult` as the original Advanced object. This protects source details that are not yet explicitly projected into V2 fields.

## 3. Separate life/judgement pipeline

The website's 12-house / 15-year life report is a separate stage after the initial full calculation:
- `public/horoscope/d1-15-year-reading.mjs` produces the cached 15-year Swiss Dasha/transit timeline.
- `public/horoscope/horoscope-life-engine.js` contains D1 relationship, functional lordship, dignity, co-ownership and life-reading logic.
- `public/horoscope/horoscope-judgement-engine.js` contains the integrated D1 judgement and life-domain/event reasoning.
- `public/horoscope/integrated.js` combines the site's judgement, timing, narrative and remedy modules through `SMVD1IntegratedV303`.

These are not collapsed into `SMVOfflineEngine.full()` by assumption. The adapter accepts already-computed supplemental outputs through its options:
- `lifeReport`
- `lifeTimeline`
- `specialistResults`
- `supplementalEvidence`

They are retained by reference under `websiteEvidence`. This gives the website caller a safe way to pass the report it has already built, instead of asking V2 to re-create it.

## 4. V2 interface

`buildPredictionV2FromWebsiteFullResult(fullResult, options)` is the new website-reuse entry point.

It returns:
- V2's independent shadow assessment and narrative layer.
- Source-preserving website evidence groups.
- A coverage audit showing which website result groups were supplied.
- Reuse flags indicating which major website calculations were not recalculated.

The raw source objects are not mutated. Missing report add-ons are not replaced with fabricated values. A single-date transit snapshot is not promoted into a multi-year transit timeline.

## 5. Interpretation boundary

Raw strength and configuration values are factual evidence, not automatic event votes. V2 must use a reviewed, topic-specific interpretation rule before Shadbala, Bhava Bala, Avastha, yoga/cancellation, Maraka/Bhaadhaka or another specialist factor changes an event's direction or timing.

Parashari, Jaimini and Tajika outputs remain separate evidence streams. Cross-system agreement can corroborate; disagreement must remain visible.

**KP is excluded from this engine.**

## 6. Safety boundary

- This route is read-only and shadow-only.
- No production horoscope renderer, customer report, Firebase, admin or payment wiring is changed.
- PR #766 remains a draft; this work does not authorize a merge.
- The website's own source calculation and its own returned values remain authoritative. The adapter is a data bridge, not a second astrology calculator.
