# SMV ASTRO · SMV HOROSCOPE · SMV CALENDAR
## Source-level root-cause, UI and performance optimization audit

**Audit date:** 5 December 2026  
**Repository:** `smvastrorajaram-hub/smvastroservices`  
**Base:** `main` after Calendar PR #703 merge.  
**Working branch:** `optimize/astro-horoscope-source-clean-2026-12-05`

This audit is not a file-size cleanup. Changes were made only where the request graph, import graph or exact source duplication showed a concrete issue. CSS overrides that can represent intentional breakpoint/cascade differences were preserved.

## 1. SMV CALENDAR — remaining audit after PR #703

PR #703 already contained the higher-impact Calendar worker/source changes: on-demand annual Graha-period data, Muhurtham-specific imports, duplicate Rasi preflight removal, and two previously verified unreachable Calendar modules removed.

The remaining source pass found:
- One exact duplicate rule in `public/horoscope/daily-calendar.css` for `#smvDailyCalendar .transit-position-table`. It appeared twice with the same declarations and scope. One canonical copy remains.
- Repeated selectors in Calendar theme files were checked against their surrounding media/breakpoint contexts. These are not identical rule blocks; they are retained as UI-responsive overrides.
- The APK download card’s CSS and release-metadata controller are no longer part of Calendar’s first-view request graph. They load when the bottom APK card approaches the viewport. The card remains hidden on Pages.dev, as before.
- The shared Swiss/Panchang worker, offline WASM/ephemeris and location caches remain intact.

No further Calendar calculation module was deleted. Static imports, Worker entry points, offline dependencies and the earlier #703 audit already account for the active graph; remaining candidates did not have sufficient evidence of zero consumers.

## 2. SMV ASTRO — source and CSS root causes

The root page uses a central application module that owns Firebase auth, dashboard roles, consultation, payments and live-session routes. Splitting it without a dependency/permission map could change auth timing and payment/session behavior, so that module was not mechanically divided.

Four exact redundant declarations were removed from `public/smvastro.css`:
- duplicated Admin button text color;
- duplicated FAQ details box-shadow;
- duplicated footer text color;
- an earlier shadow declaration immediately overridden by the same rule’s later `box-shadow:none!important`.

No selector was deleted and no cascade value was changed. Other repeated selectors are separate rules that serve different viewport, theme, dashboard or state contexts. The broad `!important` history is real cascade-maintenance debt, but bulk removal would be a visual regression risk without per-section computed-style evidence.

The main shell’s consultation/content loader and below-the-fold image lazy-loading were already in place. The 95 KB HTML / 466 KB JavaScript / 609 KB stylesheet raw sizes are not, by themselves, evidence that those files are unused or safe to split.

## 3. SMV HOROSCOPE — load and calculation root causes

### A. Calculation engine startup was serial

`boot.mjs` awaited four independently declared engine roots one after another: offline engine, place search, Swiss Vedic and Transit/Panchang. This serialized network/parse startup even though these are independent module roots and the browser’s ESM registry shares common dependencies.

**Fix:** start all four imports with one `Promise.all`, and publish the exact same `window.SMVOffline` API only after all four resolve. Stage-specific error handling remains. The Basic, Full and Matching calculation paths and numeric algorithms are unchanged.

### B. Result-only styles were requested before the user calculated a chart

The Horoscope first view needed its form/theme styles, but it also linked report/chart/Matching styles:
- `chart-style.css` (chart output);
- `horoscope-readings.css` (prediction output);
- `v358-result-layout.css` (result and Matching layout);
- `marriage-basic-report.css` (Matching appendix).

**Fix:** keep the chart-style selector’s three small control rules in the critical shell; remove those rules from the result-only chart stylesheet. The remaining chart/report/Matching styles are loaded on Calculate or when Matching is approached. The loader waits for the relevant CSS before starting result rendering, preventing unstyled output/flash. Marriage Matching’s own stylesheet remains on-demand.

### C. Optional Admin and APK work was in the public startup path

The Admin editor/workbench were previously module script tags on every Horoscope visit even though they are used only after Admin Tools is explicitly opened. They now load on the first Admin click, in their required order, after the existing calculation-engine gate. Retry and button replay behavior are retained.

The APK release controller previously started a network metadata fetch when each Horoscope/Calendar page loaded, although the download card sits near the bottom. Both apps now load the APK controller and its small card stylesheet only when the card is near the viewport. The Pages.dev behavior still hides those cards. The Service Worker continues precaching these assets so offline card behavior is not broken.

### D. Dead legacy files verified and removed

Reference searches across HTML, JS, MJS, CSS and tests found no runtime consumer for:
- `report-cover-dynamic.js`;
- `report-cover-professional.css`;
- `saved-compat.mjs`.

They were present only in the Horoscope Service Worker precache list. The current report-print page uses `report-print.js` and `report-print.css`; that path is retained and guarded by a focused test. The three legacy files and their precache entries were removed.

### E. Horoscope custom-host smoke URL root cause

The Pages Worker serves the Horoscope product at `/horoscope/` on its custom host and injects that base URL into the HTML. The production smoke workflow incorrectly requested the workbench module at the domain root, while the actual path is `/horoscope/prediction-admin-workbench.mjs`.

**Fix:** both assertions now use the correct product asset path. Worker routing and public application URLs are unchanged.

## 4. Offline and storage safety

Service Worker cache releases are now app-scoped and derived from each app's dependency set: ASTRO uses its root shell and shared place-search assets; HOROSCOPE uses its Horoscope product assets; CALENDAR uses its Calendar shell, calculation modules and shared offline dependencies. A source change rotates only the workers whose dependency sets consume that source; unrelated app caches are preserved. Shared India-place cache, IndexedDB, localStorage, Firebase data and saved reports are not cleared.

The shared Swiss Ephemeris binary cache is now stable as `smv-horoscope-offline-v1` across shell releases. During an upgrade, existing `.se1`, `.wasm` and `.data` entries are migrated from the newest prior offline cache and reused by exact URL, instead of being downloaded again. Changed/new binaries still fetch when their exact cache key is absent; versioned JavaScript modules continue to refresh through their normal source URLs. This keeps the 600–2999 offline calculation resources available without making every UI/cache release re-download the large binary pack.

Horoscope’s runtime revision was advanced with the same release. Required offline calculation assets and WASM remain in their precache lists. The shared `smv-shared-india-places` cache, IndexedDB, localStorage, Firebase data and saved reports are not cleared or migrated by these changes.

## 5. Duplicate/override and dead-file audit result

- Exact duplicate Calendar table CSS: removed.
- Four exact duplicate SMV ASTRO declarations: removed.
- Exact identical repeated leaf blocks are checked in SMV ASTRO, SMV HOROSCOPE and Calendar daily CSS.
- Horoscope’s form-only chart CSS is separated from the result chart CSS; report-only CSS is deferred.
- Duplicate HTML IDs were not found in the Horoscope and Calendar shells inspected.
- `header-layout.css` and old hero assets were already absent; the existing chrome-removal regression already guards that state.
- No blanket deletion of repeated CSS selectors or `!important` declarations was performed. The remaining overrides do not prove they are duplicates: many are later mobile, desktop, theme or feature states.

## 6. What was deliberately not changed

- Firebase authentication, persistence, roles or Firestore rules;
- Cloudflare/Render routing, Razorpay, Wallet, refunds or live-session logic;
- Swiss Ephemeris, DE441, Lahiri, DST/time-zone calculations, Dasa, Shadbala, Pancha Pakshi, Panchang or Muhurtham algorithms;
- the existing one-chart/cached-Basic Horoscope calculation path;
- Calendar Worker batching, numeric logic and offline source files;
- Saved Reports format, report completion gating and print/PDF rendering;
- root SMV ASTRO module splitting or broad CSS override removal without runtime dependency/computed-style evidence.

## 7. Verification and measurement boundary

Focused source regressions were extended for:
- parallel offline engine bootstrap and preserved API surface;
- result-only CSS and Admin/APK assets absent from initial load;
- correct custom-host asset URL;
- exact duplicate CSS rules and the retained single Calendar table rule;
- legacy report assets absent from both the public source graph and Service Worker precache;
- app-scoped Service Worker cache release generation and verification.

These are source-level changes and static Node checks. A live Lighthouse run, same-device Android profile, actual calculation wall-clock measurement or post-deploy HTTP smoke has not been claimed from this branch. The production HTTP smoke runs after the branch is merged/deployed; no browser performance workflow was unnecessarily repeated during this source audit.
