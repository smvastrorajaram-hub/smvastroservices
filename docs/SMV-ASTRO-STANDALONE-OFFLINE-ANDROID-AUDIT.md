# SMV ASTRO Standalone Offline Android — Source Audit

Date: 2026-12-04
Audit base: `main`
Scope: a new, standalone Android application for the 11 requested basic horoscope result sections. Existing website, SMV HOROSCOPE, SMV CALENDAR, Firebase, Cloudflare, and Render behavior must remain unchanged.

## Executive finding

The repository already contains substantial browser-compatible offline horoscope calculation code and local Swiss Ephemeris assets. It also contains Android application modules, but the inspected Android ASTRO modules are not the requested offline-only calculator:

- `:smvastro` is a test WebView wrapper whose start URL is `https://smvastroservices.in/`.
- `:smvastroproduction` is the existing production ASTRO app. Its WebView loads the remote website, allows network loads, and includes Firebase/Google sign-in and native notification integrations.
- Neither inspected module is suitable to repurpose as a strict offline-only horoscope calculator without risking existing product behavior.

Recommendation: add a third, isolated Android application module (proposed application ID `in.smvastroservices.smvastrooffline`) with a local-only UI and local calculation assets. Do not alter either existing ASTRO module.

## Reusable calculation assets found

The current repository contains:

- `public/horoscope/offline/offline-engine.mjs` — orchestration entry point. Its `full(body)` method calls the existing Vedic chart calculation once, reuses a supplied precomputed chart, and returns chart, advanced analysis, birth Panchang, daily Panchang, transit, and Dasha payloads.
- `public/horoscope/offline/server-wrapper.browser.mjs` — browser calculation wrapper used by the offline engine.
- `public/horoscope/offline/swiss_vedic.browser.mjs` — Swiss-based chart and planetary calculations.
- `public/horoscope/offline/transit_panchang.browser.mjs` — Panchang and transit calculations.
- `public/horoscope/offline/dasa_engine.browser.mjs` — Dasha calculations.
- `public/horoscope/offline/astro_advanced.browser.mjs` — advanced horoscope analysis.
- `public/horoscope/offline/bphs-bhava-bala.browser.mjs`, `bphs-shadbala-assembly.browser.mjs`, `true-bphs-swiss-engine.browser.mjs`, and `true-bphs-de441-engine.browser.mjs` — existing strength/bhava calculation components.
- `public/horoscope/offline/vendor/wasm/` — local Swiss Ephemeris WASM runtime and data.
- `public/horoscope/offline/ephe/` — local `.se1` ephemeris data files.
- `public/horoscope/offline/places/` — local place-search, timezone, and India city data.

The engine already contains a useful performance optimization: `offline-engine.mjs` reuses `body.__smvPrecomputedChart` rather than recalculating the natal chart when the same chart is passed into the full result pipeline.

## Requested result contract

The standalone app must render these sections in one result screen, in this order:

1. Birth Panchang
2. Rasi Chart (D-1)
3. Navamsa Chart (D-9)
4. Planetary Positions
5. Planetary Strength & Status
6. Bhava Chart
7. Bhava Table
8. Vimshottari Dasha
9. Shadbala
10. Transit Chart
11. Transit Planetary Positions

Tamil and English labels are required. Input must include birth date, birth time, and birth place/coordinates. The app must not require account login, Internet, Firebase, Cloudflare, Render, or a remote API.

## Proposed isolated Android implementation

1. Add a new Gradle module, separate from `:smvastro` and `:smvastroproduction`.
2. Use a local Android WebView UI served through AndroidX WebKit `WebViewAssetLoader` on the appassets origin, not a remote URL.
3. Package the required `public/horoscope/offline/` ES modules, WASM files, ephemeris files, and offline place/timezone data as local APK assets. Audit the exact transitive import/fetch graph before excluding any file.
4. Remove the INTERNET permission from the new module manifest. Do not add Firebase, Google sign-in, analytics, ads, remote fonts, remote scripts, or remote APIs.
5. Call the existing full offline engine once per birth profile. Pass the same-generation precomputed chart into dependent calculations where supported; avoid recalculating planetary positions for each section.
6. Render all 11 requested result sections from the returned payload. Do not label missing/unverified output as calculated; add regression fixtures for the existing reference birth charts.
7. Add offline-first unit/instrumentation tests, network-denial tests, APK asset-presence tests, and performance measurements on the target Android device before release.

## Important constraints and unresolved checks

- The existing engine's exact return-field mapping for every requested UI section must be traced before writing the result renderer. In particular, D-1/D-9, Bhava chart/table, strength/status, and Shadbala must be mapped to their authoritative existing payloads rather than approximated.
- The complete module dependency graph must be inspected for dynamic imports, worker usage, WASM fetches, and any runtime URL assumptions before packaging.
- Date range 600–2999, local-time/UTC conversion, DST, Lahiri ayanamsha, and place/timezone resolution must retain the existing engine's established behavior and be covered by tests.
- The current Swiss Ephemeris notice states that distribution may require compliance with AGPL or a Professional License. Confirm the appropriate license for APK distribution before publishing a production APK. Do not assume the existing website asset notice alone grants redistribution rights.
- APK size and cold-start performance must be measured after the asset graph is finalized; do not promise instant timings before device benchmarks.

## Non-regression boundary

This audit does not modify any existing website or Android production behavior. The new offline app must remain independently buildable and must not change existing PWA caches, origin storage, Firebase configuration, Cloudflare Workers, or production release workflows.


## Implementation stage 1 (PR #700)

The isolated `:smvastrooffline` module has now been added on the feature branch.

- Package ID: `in.smvastroservices.smvastrooffline`.
- No Android INTERNET permission; native WebView network loads are blocked and only the local appassets origin is allowed.
- Gradle copies the existing offline engine, Swiss WASM/ephemeris files, timezone/place modules, the matching `horoscope/de441-bphs` imports, and calendar date-format dependency into generated APK assets.
- The app provides Tamil/English birth input, offline India place suggestions (557,995 records), timezone/coordinate selection, and the 11 requested result cards.
- It calls `calculateVedicChart`, `advanced`, `panchang`, `transit`, and `phase4Dasa` directly. It deliberately does not run the full engine's annual Tajaka-return scan.
- It forces the existing production BPHS selector to its local Swiss path by setting the app WebView's `navigator.onLine` value to false.
- An Android test-APK workflow now includes the new module and a Node static isolation test.

The first result renderer is intentionally diagnostic JSON, not the final visual Rasi/Navamsa chart/table presentation. The APK has not yet been built or device-tested: the triggered GitHub Actions jobs completed with runner ID 0 and zero executed steps. Swiss Ephemeris redistribution licensing remains a release gate.
