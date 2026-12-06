# SMV Native Offline Android Migration — Route B

Status: Draft architecture + isolated runtime POC; physical Android 10 Swiss WASM execution passed; numerical parity and full app migration remain unverified  
Date: 2026-12-06  
Scope: Production Android apps only — SMV ASTRO, SMV HOROSCOPE and SMV CALENDAR.

## 1. Target outcome

Replace the current WebView-hosted application shell with a native Android UI in each production APK. Retain the existing JavaScript calculation logic where it can run unchanged inside an embedded, local JavaScript runtime.

Internet access must not be required for:
- app launch and primary navigation;
- local forms and saved local data;
- astrology, horoscope and calendar calculations;
- bundled calculation tables, ephemeris and offline place lookup.

Internet access remains required for:
- login, account creation/registration, password reset and account verification;
- live consultation/call/chat, push-driven online sessions and other live features;
- authenticated server data, payments, wallet, bookings, uploads and other online APIs.

An offline app must not silently substitute cached data for account, payment, booking or live API responses.

## 2. Verified current repository inventory

The repository currently has three separate production Android modules:

| Product | Android module | Application ID |
|---|---|---|
| SMV ASTRO | `smvastroproduction` | `in.smvastroservices.smvastro` |
| SMV HOROSCOPE | `smvhoroscopeproduction` | `in.smvastroservices.horoscope` |
| SMV CALENDAR | `smvcalendarproduction` | `in.smvastroservices.calendar` |

All three production `MainActivity` implementations currently instantiate Android `WebView` and load a hosted SMV website. The HTML, CSS and browser JavaScript currently provide the primary screen/UI layer.

Relevant current source areas:
- `smvastroproduction/src/main/java/in/smvastroservices/smvastro/MainActivity.java`
- `smvastroproduction/src/main/java/in/smvastroservices/smvastro/NativeWebBridge.java`
- `smvhoroscopeproduction/src/main/java/in/smvastroservices/horoscope/MainActivity.java`
- `smvcalendarproduction/src/main/java/in/smvastroservices/calendar/MainActivity.java`
- `public/horoscope/boot.mjs`
- `public/horoscope/offline/offline-engine.mjs`
- `public/horoscope/offline/swiss_vedic.browser.mjs`
- `public/horoscope/offline/vendor/wasm/swisseph.mjs`
- `public/horoscope/calendar/sw.js`

The Horoscope engine boot currently publishes its API through browser globals such as `window.SMVEngineReady` and `window.SMVOffline`. The calculation modules use ES module imports and dynamic imports. The Swiss Ephemeris wrapper uses WebAssembly APIs and loads a `.wasm` binary; the app's offline data also includes `.data`, `.se1` ephemeris files and location-data shards.

SMV ASTRO currently has additional native Android integrations, including Firebase Messaging/FCM, incoming-call notification/ringtone components, Native Google Sign-In handoff and native PDF actions. The current Google Sign-In bridge hands a token back to the hosted JavaScript/Firebase Auth page. Removing WebView therefore requires a deliberate native Firebase Auth and Firestore/role integration rather than deleting the bridge in isolation.

The current Horoscope and Calendar web apps also rely on browser capabilities and presentation code. Their calculation functions must be separated from DOM/UI code before a non-browser JavaScript runtime can own them.

## 3. Runtime selection is a hard gate

Do not add a JavaScript engine dependency to a production app based only on its ability to evaluate a short JavaScript expression.

The selected Android runtime must be proven to support all capabilities required by the calculation set, or the unsupported parts must be ported to native code:
- ES modules and deterministic local module resolution;
- dynamic imports and the required Promise/async behaviour;
- WebAssembly, including the Swiss Ephemeris binary, **or** a validated JNI/native Swiss Ephemeris implementation;
- a controlled local asset/file bridge for ephemeris and calculation data;
- repeatable numerical output on Android 10 and newer supported Android versions;
- arm64-v8a and any other ABI actually published for the three apps;
- compatible native library packaging and current Android page-size requirements.

A QuickJS-style runtime may evaluate JavaScript but must not be assumed to run the existing Emscripten/WebAssembly Swiss Ephemeris build. A V8-based runtime must also be checked against the exact Android artifact, supported ABIs, native binary freshness and page-size compliance. No unverified engine should be added to production Gradle files.

### Isolated proof-of-concept scaffold

An independent project now exists at `android-runtime-poc/`. It uses AndroidX JavaScriptEngine 1.1.1 only in this isolated POC; none of the three production Android modules depends on it.

The POC:
- packages the actual repository `swisseph.mjs` and `swisseph.wasm`;
- adapts the Emscripten module boundary during the POC build only, without editing the production wrapper;
- injects WASM bytes and local `sepl_18.se1` / `semo_18.se1` files through the sandbox data API;
- mounts the ephemeris files in the Emscripten virtual filesystem;
- requests real Swiss Ephemeris Sun/Moon calculations and Lahiri ayanamsa for 06/12/2026;
- displays results in a standalone native Android Activity; it does not create a WebView screen or request network permission.

The isolated POC has now executed the repository's real Swiss Ephemeris WASM offline on the user's physical Realme Android 10 device. The screen output confirmed local `sepl_18.se1` and `semo_18.se1` access and returned Sun longitude, Moon longitude and Lahiri ayanamsa for 06/12/2026 UTC. This proves this one runtime path on that device; it does not prove numerical parity against an independent production/browser fixture, full Horoscope/Calendar calculations, the 600–2999 range, or production readiness. The GitHub API 29 emulator image used in CI does not support JavaScriptSandbox in its installed WebView provider; CI now records that test as skipped and uploads provider diagnostics rather than reporting it as a Swiss calculation failure. The next gate is to capture an independent production/browser baseline for the same UTC instant and settings, compare all output fields and Swiss return flags, and then test representative Horoscope and Calendar fixtures. A current Android device test is also still required. If any sandbox feature or Emscripten hook is unsupported, stop and evaluate a JNI/native Swiss Ephemeris path rather than modifying production apps.

Before choosing the runtime, the proof must load the real Swiss Ephemeris wrapper and its actual `.wasm` plus representative `.se1` files. The current wrapper explicitly disables its legacy `.data` preload and reads the `.se1` files directly; confirm that no other production calculation module requires a separate `.data` asset. It must calculate a known chart and match the existing browser baseline numerically. The proof must run on a physical Android 10 device or an equivalent API 29 emulator, not just on a desktop JVM.

## 4. Required architecture

Each product should have four explicit layers:

1. **Native presentation** — Kotlin/Android Views or Jetpack Compose, navigation, forms, settings, accessibility, lifecycle, PDF/print and Android permission UX. No WebView.
2. **Local calculation runtime** — one isolated JavaScript runtime instance with a strict bridge contract; calculations run off the UI thread. No DOM, `window`, `document`, browser storage or implicit network access in the calculation layer.
3. **Offline data repository** — versioned read-only bundled assets plus an app-private writable store for user preferences and saved local records. Existing user data must be migrated or retained; never clear shared-origin storage as a shortcut.
4. **Online services** — explicit network client for Firebase Authentication/Firestore and approved Cloudflare/Render APIs. Online-only routes must fail clearly while offline and must never return stale cached account/payment/booking/live data.

The three apps may share a small, versioned calculation-runtime/data module only after the exact package, license, data ownership and release packaging are reviewed. Keep each product's application ID and its independently managed release version.

## 5. Migration sequence

### Phase 0 — runtime proof (required before UI migration)
- Build the standalone Android runtime proof against the real Swiss Ephemeris wrapper and data.
- Decide V8/WebAssembly versus JavaScript runtime plus JNI Swiss Ephemeris based on device tests, not assumptions.
- Establish baseline calculation fixtures from existing approved SMV test charts.
- Record result tolerances and exact output fields for comparison.

### Phase 1 — shared native calculation foundation
- Add a versioned `SmvCalculationRuntime` interface and typed request/response schema.
- Add deterministic asset resolution for JS modules, WASM/native binaries, ephemeris and location data.
- Keep calculation calls isolated from UI thread and enforce timeouts/cancellation.
- Add numerical parity tests before routing any production screen to this runtime.

### Phase 2 — product-by-product native UI
- Implement a complete native offline shell and screens for SMV HOROSCOPE first, then SMV CALENDAR, then SMV ASTRO (or adjust based on the runtime proof).
- Reuse the JavaScript calculation functions only where their browser dependencies have been removed.
- Replace browser-only workers, Service Worker, Cache Storage and IndexedDB dependencies with native runtime execution and app-private files/database.
- Package the required offline data in the APK or provide a clearly indicated first-run optional offline-data pack. Core calculations must not depend on a prior online visit.

### Phase 3 — online authentication and live integrations
- Use native Firebase Authentication for login, registration, verification and password reset.
- Preserve existing Firebase project, user identity, Firestore role checks, access rules and account data.
- Keep payment, wallet, booking, live consultation and other online APIs behind their existing approved server endpoints.
- Rebuild native FCM/deep-link/call UX and native PDF/share/file actions; do not remove any existing supported feature until its native replacement passes QA.

### Phase 4 — acceptance and release
- Build all three signed APKs using the existing release signing identity and stable application IDs.
- Verify install-over-update behaviour and that existing app-private/user data are preserved.
- Complete offline cold-start and airplane-mode calculation tests, online authentication/API tests, FCM/live tests and accessibility/device tests.
- Compare numerical outputs against the current production/browser calculation baseline.
- Release only after all three apps pass their own CI and device checks. Do not merge a partially migrated app as a production replacement.

## 6. Non-negotiable acceptance checks

A release candidate is not considered migrated until all of these pass:

- No `android.webkit.WebView`, `WebViewClient`, `WebChromeClient`, WebView-based launcher shell or hidden WebView fallback in the production module.
- Cold launch and primary navigation work in airplane mode after installation, without first opening the hosted site.
- Core calculations work in airplane mode with all required calculation files available locally.
- HOROSCOPE and CALENDAR representative chart/date/time/location fixtures match existing approved values.
- Date range 600–2999, Lahiri settings, time-zone/DST handling, local place data and existing language behaviour remain unchanged.
- Login/registration and live/online API features work when connected and are explicitly unavailable when disconnected.
- No offline cache can fabricate an authenticated user, role, payment, wallet balance, booking or live session.
- SMV ASTRO's Firebase identity, native FCM, incoming-call alerts, Google authentication and PDF functions have native replacements and pass tests.
- Existing application IDs, signing certificate, version monotonicity and install-over-update behaviour are preserved.
- Android 10/API 29 plus current supported Android releases are tested on device/emulator.
- APK size and bundled offline data size are measured and reported separately for all three apps.

## 7. Scope of this PR

This PR contains the migration architecture and a separate runtime POC. The real Swiss Ephemeris WASM calculation has passed offline on one physical Android 10 device. It does **not** remove WebView or change production behaviour, and it does not yet establish numerical parity or full app migration.

Production WebView removal must happen only after the POC passes API 29/current-device execution and numerical parity.
