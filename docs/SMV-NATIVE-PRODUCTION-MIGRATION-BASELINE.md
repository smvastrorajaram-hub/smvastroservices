# SMV Native Migration — Production Source Integration Plan

Status: implementation baseline / not a completed migration.

This document records the verified production boundaries before changing any launcher Activity. The existing production applications remain untouched until the native calculation path passes parity and device tests.

## Verified repository facts

- The Android production launchers in `smvhoroscopeproduction` and `smvcalendarproduction` currently create Android WebView screens and load their hosted application URLs.
- The Horoscope calculation engine is not a single standalone script. Its entry point `public/horoscope/offline/offline-engine.mjs` imports the natal chart wrapper, advanced BPHS modules, Dasa, Panchang and transit modules.
- The Horoscope Swiss provider `public/horoscope/offline/wasm-provider.mjs` uses ES module imports and a browser-oriented vendor module boundary. The production BPHS Swiss engine imports this provider and additional timezone/frame modules.
- The POC Gradle task currently adapts the Emscripten Swiss module for Android JavaScriptEngine and packages one 1800–2399 ephemeris pair. That is a proof path, not yet the complete 600–2999 production data path.
- The production app manifests and launchers are not changed by this migration baseline.

## Migration architecture

1. Keep Android UI native (Android Views / AndroidX); do not create a WebView screen.
2. Keep calculation logic in the existing JavaScript engine where its APIs can be made runtime-neutral. Expose a narrow typed bridge: input JSON -> engine operation -> output JSON.
3. Bundle the Emscripten runtime and the complete date-selected local ephemeris assets. Do not silently fall back to network or Moshier.
4. Replace browser-only dependencies at explicit adapter boundaries. Do not emulate `window`, `document`, DOM storage, or a fake browser DOM for the calculation engine.
5. Keep UI rendering, authentication, account state, Firebase, Google Sign-In, FCM, PDF, payment and online service flows separate from offline calculation.
6. Preserve the current production launcher and hosted route until the native screen has feature parity and a tested rollback path.

## HOROSCOPE — first implementation slice

The first native calculation slice must establish these operations independently of the UI:

- Validate birth input and supported civil year range 600–2999.
- Resolve verified IANA timezone offset for the requested civil date.
- Calculate the natal chart using the existing production chart wrapper and selected production ephemeris mode.
- Return a versioned JSON result and structured errors.
- Exercise Basic chart, full report, Dasa, Panchang/transit and advanced BPHS as separate operations so one unsupported module does not get mistaken for full parity.

The native UI should only be connected after the engine contract and regression fixtures are stable.

## Required parity gates

- Compare identical input fixtures against the current production calculation path: date/time, exact coordinates, IANA timezone, Lahiri mode and requested ephemeris mode must match.
- Cover years 600, 651 (no zero padding), 1800, 2399, 2400 and 2999; include DST boundary fixtures.
- Verify the complete ephemeris file selection and local asset integrity for each tested date.
- Verify Android 10 runtime support on the actual Realme device, including a cold start in airplane mode.
- Verify each Horoscope calculation feature before describing the app as migrated.

## CALENDAR and ASTRO constraints

- Calendar is a separate migration slice. Preserve the existing fast first-render path and live selector behavior. Do not alter the authoritative Pancha Pakshi source or its current result behavior.
- ASTRO is a separate native app slice. Preserve Firebase Authentication, Google Sign-In, FCM, profile/role flows and existing online features; do not infer that Horoscope/Calendar engine success proves these features.
- Each app gets its own debug APK and test report. Signed release APKs must use the existing signing secrets and certificate; never create or rotate a production signing key as part of this work.

## Explicit non-goals for this baseline

- No production Activity/manifest replacement.
- No PR merge or production deployment.
- No change to the current web/PWA apps, Cloudflare, Render, Firebase or Cloudflare Preview.
- No deletion of existing tests or workflows.
- No claim that a POC APK is a migrated production APK.

## Next code change

Extract the POC's Emscripten adaptation and local-asset preparation into a reusable Android runtime component, then prove that component against the complete production ephemeris asset-selection contract before connecting the Horoscope calculation modules.