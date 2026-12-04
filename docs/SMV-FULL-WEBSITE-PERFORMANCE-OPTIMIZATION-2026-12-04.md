# SMV Full Website Performance Optimization — 4 December 2026

## Purpose

Improve first-view loading, calculation readiness and repeat navigation across SMV ASTRO, SMV HOROSCOPE and SMV CALENDAR without changing astronomical formulas, Vedic rules, output values, account authorization, payments or offline-data coverage.

## Evidence available before this change

The latest committed Lighthouse report found during this work is dated 29 October 2026. It used three mobile samples per public URL and reports medians; it is a historical baseline, not a measurement of the current production deployment or this PR.

| Site | Performance score | FCP | LCP | TBT | CLS | Transfer |
|---|---:|---:|---:|---:|---:|---:|
| SMV ASTRO | 65 | 5.27 s | 5.27 s | 66 ms | 0.00 | 1.86 MB |
| SMV HOROSCOPE | 57 | 6.23 s | 17.36 s | 157 ms | 0.00 | 2.90 MB |
| SMV CALENDAR | 63 | 1.14 s | 4.43 s | 118 ms | 0.60 | 0.84 MB |

The old report identified Horoscope initial-view image/unused-JavaScript weight and Calendar layout shift as review areas. The source tree also contains a 455 KB main-site application module, a 344 KB Horoscope controller, and a 923 KB prediction bundle. File size alone is not permission to delete or defer code: feature dependencies and existing offline/report behavior must first be proven.

Reference: `docs/SMV-BROWSER-PERFORMANCE-BASELINE-2026-10-29.md`.

## Changes in this first performance PR

1. Horoscope's four independent offline entry modules are imported through one `Promise.all` instead of sequential awaits. The ES-module loader deduplicates shared transitive dependencies (including the shared Swiss module); the calculation functions, numerical algorithms and module exports are unchanged.
2. The main site and Horoscope shell preconnect to `www.gstatic.com`, the Firebase module CDN already imported by the apps. This allows DNS/TLS setup to overlap with document parsing; it does not add a Firebase API call or change authentication.
3. The Lighthouse harness can now measure the checked-out source served locally, across ASTRO (`/`), HOROSCOPE (`/horoscope/`) and CALENDAR (`/horoscope/calendar/`), with distinct mobile and desktop profiles and repeated samples.
4. A PR workflow runs the boot/harness regression tests, measures the exact checkout in a local static preview, and stores Lighthouse JSON plus the summary as a 30-day artifact.

## Measurement interpretation

- PR mode is a static local preview of the exact checked-out files; it is not a deployed Cloudflare Pages preview.
- Authentication, Firestore reads, consultations, live sessions, payment flows and backend latency are not measured by Lighthouse's static-page job.
- The workflow records medians and does not set a hard score gate yet. First collect comparable PR data and avoid treating one noisy synthetic score as a release blocker.
- Compare PR results with the prior report only as directional context because the historical report measured deployed URLs on a different date. The new local job will establish the repeatable same-runner source baseline.

## Non-negotiable invariants

- Do not change Swiss Ephemeris, DE441/Swiss fallback, Lahiri, DST/time-zone, 600–2999 year support, chart calculations, Shadbala/Bhava Bala, Dasha, Panchang, Pancha Pakshi, Muhurtham or Marriage Matching rules.
- Do not remove or shrink the offline India places dataset, Swiss ephemeris files, WASM/data or license notices in this performance pass.
- Do not clear shared origin storage or weaken service-worker cache-versioning/ownership rules.
- Do not introduce authentication, wallet, payment or private dashboard data into static caches.
- Do not change Firebase project selection, role checks, Razorpay verification, Cloudflare Worker routing or production secrets.

## Next optimization order

1. Use new mobile/desktop reports to prioritize actual LCP, CLS, unused JS and network-cost hotspots per application.
2. Split only verified noncritical UI/report/Admin code from initial critical paths; keep calculation modules available offline and load them on first use.
3. Reduce repeat astronomical work by reusing same-input chart/context results, with exact numerical parity tests.
4. Improve Calendar layout stability by reserving dimensions for async sections and worker results.
5. Optimize hero and content images only after checking the exact source image, responsive usage and visual parity.
6. Review Dashboard/Firestore query duplication separately from static-page loading; keep all auth, entitlement and payment checks intact.

Each follow-up should be a small PR with before/after reports, targeted regression tests and a focused numerical-parity run.

## New measured evidence — 4 December 2026

### Public production mobile baseline (3 samples per route)

| Site | Performance | FCP/LCP | TBT | CLS | Transfer |
|---|---:|---:|---:|---:|---:|
| SMV ASTRO | 90 | 1.63 s | 348 ms | 0.00 | 3.43 MB |
| SMV ASTRO Pages fallback | 96 | 2.15 s | 94 ms | 0.00 | 3.24 MB |
| SMV HOROSCOPE | 95 | 1.80 s | 144 ms | 0.00 | 3.02 MB |
| SMV CALENDAR | 70 | 8.51 s LCP (2.25 s FCP) | 189 ms | 0.00 | 11.37 MB |

The production mobile artifact is GitHub Actions run 47380047945, artifact `smv-browser-performance-lighthouse` (artifact ID 15864865617). The production result confirms that ASTRO and HOROSCOPE are substantially better than their 29 October baseline; CALENDAR is the clear remaining mobile bottleneck.

Calendar's three production samples consistently transferred about 11.37 MB. Network request details show eight Swiss planetary/lunar ephemeris files (`sepl_06/12/18/24.se1` and `semo_06/12/18/24.se1`) fetched on the initial visit, plus the local Swiss WASM runtime and calendar data. The eight .se1 files account for roughly 8.5–8.7 MB in Lighthouse transfer accounting. The initial LCP element is the Calendar heading; the long LCP is not attributable to an oversized hero image. Do not delete, truncate or replace these authoritative files.

### Local PR preview (2 samples per route/profile)

GitHub Actions run 47380048094, artifact `smv-full-website-mobile-desktop-performance` (artifact ID 15863654959), measured the checked-out PR source over a local HTTP preview:

| Site | Mobile performance | Desktop performance | Local preview CLS |
|---|---:|---:|---:|
| SMV ASTRO | 55 | 91.5 | 0 |
| SMV HOROSCOPE | 71 | 95 | 0.1 |
| SMV CALENDAR | 53.5 | 54 | 0.1–0.2 mobile; 1.0 desktop |

This local preview is useful for same-checkout source and regression checks, but it is not a production-equivalent comparison: it is served on localhost over HTTP, without the production host, edge protocol and already-installed PWA Service Worker state. Its Calendar CLS and load timings must not be treated as production regressions. In the local reports, the largest desktop Calendar layout shift is the full dynamic main content expanding from its initial state; reserve dimensions only after a browser reproduction with the production route and real viewport confirms the same cause.

### Newly identified safe code optimization

The Horoscope page already loads Marriage Matching on demand, but its IntersectionObserver used a 700px root margin. That can fetch the roughly 489 KB Marriage Matching script well before the user reaches that section. The observer now uses a 0px root margin; direct navigation to `#smvMarriageMatching` still loads it immediately. The regression test explicitly protects both behaviors.

### Verified Swiss Ephemeris year coverage

The official Swiss Ephemeris documentation lists these exact 600-year ranges for the currently bundled file pairs:

| Civil years | Planet file | Moon file |
|---|---|---|
| 600–1199 | `sepl_06.se1` | `semo_06.se1` |
| 1200–1799 | `sepl_12.se1` | `semo_12.se1` |
| 1800–2399 | `sepl_18.se1` | `semo_18.se1` |
| 2400–2999 | `sepl_24.se1` | `semo_24.se1` |

Reference: Swiss Ephemeris official documentation, planetary and lunar file coverage table (astro.com documentation PDF, page 9): https://www.astro.com/swisseph-download/doc/swisseph.pdf#page=9.

This establishes the file-pair mapping, but does not itself prove that the current SMV synchronous callers can safely switch year ranges while a calculation is in flight.

### Next evidence-led tasks

1. Calendar: design and test year-range-scoped lazy loading for Swiss .se1 assets. The provider currently downloads and validates all eight files during initialization. Keep all eight files and the WASM package available offline; load the required pair for the requested civil-year segment, and load another segment only when the user requests a date in that range. Adapt all synchronous/async callers without allowing a calculation before its required file pair is ready. Test boundary years 600, 1199, 1200, 1799, 1800, 2399, 2400 and 2999, plus numerical parity against the current all-files path.
2. Calendar: review the 710 KB graha-period data module and shared Horoscope controller imports. Split only modules that are not required to render the current day; do not alter daily selectors, live mode, Pancha Pakshi, Muhurtham or published date behavior.
3. Horoscope: compare the next production run after the Marriage Matching 0px observer change; only then consider further script splitting. The current production baseline is already 95.
4. ASTRO: investigate the gap between main-domain and Pages fallback transfer/performance; do not remove Firebase, dashboard, Wallet or consultation code based only on Lighthouse unused-code heuristics.
5. Re-run production and local preview Lighthouse after each scoped change; retain reports and numerical-parity tests with each PR.
