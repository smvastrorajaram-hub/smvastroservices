# SMV HOROSCOPE Native – Marriage Matching (திருமணப் பொருத்தம்)

Stage 1 of the native Marriage Matching feature. It is part of the existing **SMV HOROSCOPE Native** app
(no WebView, no new permission, fully offline). A `ஜாதகம் | திருமணப் பொருத்தம்` switch at the top of the
Horoscope screen opens it.

## What the screen shows

Only what was requested for Marriage Matching:

1. **Basic Nakshatra Porutham** – the 10 Poruthams (+ Nadi review), the implication paragraphs and the
   explanation of every factor. Same tables and rules as the website (`marriage-matching.js`).
2. **Deep Marriage Matching Analysis** – verdict, 7-pillar scores and the 13 sections of the website's
   Deep Marriage Matching engine, including the **15-year couple forecast** (year table + year-by-year
   Dasa-Bhukti readings for both partners).
3. **Life results of both partners** – the marriage-relevant areas of the 43-area Deep Prediction engine,
   calculated separately for the bride and the groom: marriage, spouse, love, doshas, children, family,
   finance, property, health, mind, personality, foreign, career, parents.

Not included (by design): Horoscope analysis, remedies, mantras, numerology, adhidevatas, deities.

Input modes: **Birth Details** (two charts, full analysis) or **Star Only** (Rasi + Nakshatra, Porutham only).
Result language can be switched between தமிழ் and English at any time. The forecast start date is optional
(default: today). Results can be downloaded as a PDF (`SMVMM-<groom>-<bride>.pdf`).

## Architecture

* All calculation stays in JavaScript (same offline engine and Swiss Ephemeris as the Horoscope screen):
  * `public/horoscope/native-marriage-porutham.mjs` – Porutham tables/rules copied verbatim from the website.
  * `public/horoscope/native-marriage-engine.mjs` – `matchMarriage()` and `marriageLifeResults()`.
  * `public/horoscope/native-deep-prelude.mjs` – creates the shared `SMVDeep` namespace for the DOM-free
    `smv-deep-*.js` scripts that the website also uses.
  * `scripts/native-deep-matching-source.mjs` – expands the compressed `smv-deep-matching-engine-*.txt`
    parts into a generated module at build time (the same source the website runs).
  * `SMVNativeHoroscope` now exposes `marriage(input)` and `marriageLife(input)` next to
    `calculate`, `resolveBirthTime` and `gochara`.
* Java only draws JSON:
  * `SmvNativeCalculationRuntime.marriage()` / `.marriageLife()` – same isolate/runtime as the Horoscope.
  * `MarriageMatchingScreen` – form, language/mode switch, calculation flow (life results are fetched in
    small parts of 5 areas), PDF download.
  * `BirthPlacePicker` – birth-place search (offline database first, same rules as the Horoscope form).
  * `MarriageReport` – result renderer in the existing `NativeUi` style.
  * `NativePdfExport` – A4 PDF writer with whole-row page breaks (same rules as the Horoscope PDF).
  * `NativeHoroscopeActivity` – hosts the switch and both screens.

## Build notes

* `smvnative/build.gradle` (`prepareNativeEngineAssets`) now also watches `smv-deep-*.js`,
  `smv-deep-matching-engine-*.txt` and `scripts/native-deep-matching-source.mjs`.
* The bundle grows by roughly 0.45 MB (minified) because it embeds the Deep Matching engine.
* Calculation data (`.se1` ephemeris files, place database) is unchanged and must be present as before.

## Verified so far

* The bundled engine (real Swiss Ephemeris WASM + `.se1` files) reproduces the website report for
  Reaja (14-12-1992 18:35) / Raha (16-12-1994 18:36), Perambalur: Porutham 6/10 with identical rows and
  texts, Deep verdict "Mixed compatibility — careful consideration advised (5.7/10)", pillars
  4.2 / 7.9 / 7.6 / 3.9 / 4.4 / 7.8 / 6.4, 13 sections, 15 years – in Tamil and English.
* The Java sources compile against hand-written Android API stubs and the renderer was run on the real
  engine output. **A full Android build/signing was not possible in the authoring environment** –
  run the normal GitHub workflow (`build-smv-horoscope-production-apk.yml`) to build the APK.
