# SMV ASTRO Offline Android

A separate Android application module: `:smvastrooffline` / `in.smvastroservices.smvastrooffline`.

## Offline design

- The module manifest intentionally has no `INTERNET` permission.
- WebView serves packaged APK assets through AndroidX `WebViewAssetLoader` at the local appassets origin.
- Network loads are blocked by WebView settings and non-local navigation is rejected.
- Existing `public/horoscope/offline` modules, Swiss WASM runtime, local ephemeris files, and place/timezone modules are copied into generated APK assets during Gradle `preBuild`.
- The app calls the existing chart, advanced analysis, Panchang, transit, and Vimshottari Dasha modules directly. It does not run the annual Tajaka scan.
- Birth inputs and calculation results are cached in memory only; this UI does not write them to local storage.

## Build

Debug APK:

```sh
./gradlew :smvastrooffline:assembleDebug
```

Release APK is guarded until the distributor confirms the Swiss Ephemeris license path:

```sh
./gradlew :smvastrooffline:assembleRelease -PsmvSwissEphemerisDistributionApproved=true
```

Passing the property is a compliance attestation, not a legal determination. Confirm whether applicable AGPL obligations or a Professional License are satisfied before distribution.

## Current boundary

- The app includes the existing offline India place-search database (557,995 GeoNames records) and can fill latitude, longitude, and timezone from a selected local result. A user may still correct those fields manually.
- The 11 requested sections currently display payloads from the existing calculation modules in a diagnostic-friendly JSON view. Native chart/table visualization and device performance/accuracy validation remain follow-up work.
- Build and target-device validation are required before release.
