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
