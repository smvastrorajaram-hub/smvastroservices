# SMV ASTRO Repository-wide Source and Dependency Audit — 2026-12-05

## Status and scope

This is a repository-wide static inventory and dependency/reference audit for SMV ASTRO, SMV HOROSCOPE, SMV CALENDAR, their Android/desktop packages, Cloudflare backend, build configuration, Service Workers, tests and tooling.

The audit deliberately distinguishes **no static reference** from **unused**. No file was deleted merely because it had no API/network call. A file without an API call can still be an HTML entrypoint, stylesheet, public direct URL, offline asset, build input, package script, test target, Firebase/Cloudflare module, or content referenced by a saved report.

No astronomical calculation algorithms, Firebase authentication/roles, payment/wallet processing, booking, user-shared browser storage or saved report data were modified.

## Final inventory

The successful audit workflow at commit `f85cecde6564b6b5e71caf8f3ee8e26ddbe32e08` produced the following results:

| Metric | Result |
|---|---:|
| Tracked files inventoried | 954 |
| Directories | 113 |
| Repository bytes | 136,890,680 (130.55 MiB) |
| Text files statically scanned | 793 |
| Binary files inventoried by path, size and SHA-256 | 148 |
| Large text/JSON files over 2 MiB not parsed for references | 13 |
| Static reference edges | 3,471 |
| Files with at least one static inbound reference | 631 |
| Exact-content duplicate file groups | 28 |
| Normalized-source duplicate groups | 0 |
| Zero-static-reference candidates left for manual review | 29 |
| Text files with network/API indicators | 372 |
| Text files with no matched network/API indicator | 421 |

The 13 large text files not parsed as source are the offline India place-search JSON shards under `public/horoscope/offline/places/india/`. Their paths, sizes and hashes are in the inventory. They are data files, not source modules, and were not treated as deletion candidates.

### Application and repository areas

| Area | Files |
|---|---:|
| SMV ASTRO website | 113 |
| SMV HOROSCOPE | 166 |
| SMV HOROSCOPE + CALENDAR shared | 52 |
| SMV CALENDAR PWA | 12 |
| SMV ASTRO Android | 22 |
| SMV HOROSCOPE Android | 13 |
| SMV CALENDAR Android | 10 |
| Cloudflare backend | 169 |
| Desktop apps | 28 |
| GitHub Actions / tooling | 70 |
| Tests / fixtures | 135 |
| Root / shared / configuration | 164 |

## Static reference map

The scanner resolves and maps:

- ES module imports/exports, dynamic imports, CommonJS `require()`, extensionless imports and `new URL()` references.
- HTML entry links and `src` / `href` / manifest / poster / data attributes.
- CSS `url()` and `@import` references.
- Worker, SharedWorker, fetch and importScripts asset paths.
- Script paths invoked from package scripts and CI/CLI commands.
- Manifest, Service Worker, build/configuration, test and Markdown path references.
- Network/API indicators such as fetch, axios, XMLHttpRequest, WebSocket, Firebase and Razorpay.

A static graph cannot discover every URL constructed at runtime, CMS/Firestore value, external bookmark, public URL held by another app or third-party integration. Such files are retained for manual review, not deleted.

### API-call classification

The 421 text files without a detected network/API indicator were **not** considered unused. Many are HTML, CSS, data, configuration, offline modules, server-side helpers, tests or presentation components. Network/API presence is recorded as metadata only; it is not a deletion criterion.

## Exact duplicate file groups

The final inventory reports 28 identical-content groups. They are retained because their consumers or path scopes differ. Examples:

- Root `ephe/` files are used by server-side calculations; `public/horoscope/offline/ephe/` copies are used by browser/offline calculations.
- PWA icon source files and Android launcher outputs are separate build/runtime targets.
- `prediction-synthesis.js` exists as a Node/server implementation and a browser implementation loaded by Horoscope UI and its Service Worker.
- Root and public `payment-timing.js` copies are linked by separate page roots.
- Root and nested Calendar Rasi Palan CSS files serve separate public URLs and separate Service Worker scopes.
- Repeated desktop `prepare-icon.cjs` files execute inside separate app packages.
- Android manifest and mipmap XML copies belong to different native app packages.
- The two identical annual ephemeris fixture files have distinct source/scenario naming and test use.
- App-specific `ads.txt` files live at different public URL paths.

Content equality does not establish safe deduplication. No cross-app URL or offline-path consolidation was done.

## CSS audit and changes

The CSS parser inspected 21 CSS files and 8,758 rules.

| CSS result | Count |
|---|---:|
| Exact duplicate rule groups after cleanup | 0 |
| Repeated identical declarations in one rule | 0 |
| Same-selector cascade/overlap groups retained for review | 750 |

The 750 same-selector overlaps are not assumed to be duplicates. They include versioned overrides, media breakpoints, print rules, application scopes, theme rules and responsive variants. They were preserved rather than bulk-purged.

Eight verified exact duplicate rule groups were removed:

- One duplicate mobile APK card heading declaration in `public/android-app-install.css`.
- One repeated Bhava-table first-column width rule in `public/horoscope/horoscope.css`.
- One repeated root HTML background rule in `public/smvastro.css`.
- Five exact repeated rules in `public/horoscope/report-print.css`: brand/footer print colour rules, two repeated expandable-report print display rules, and a repeated first-page A4 rule.

These edits remove exact repeated declarations only; they do not remove unrelated selectors, media blocks or responsive overrides.

## Verified source/module and asset removals

A total of **15 files / 2,074,893 bytes (1.98 MiB)** were removed after checking static consumers and relevant runtime/build/public references. This byte total is inventory accounting, not a claim of a 1.98 MiB first-load reduction; some removed files were non-runtime source or obsolete public assets:

| File | Reason |
|---|---|
| `public/horoscope/server.js` | Obsolete server-only Express code was in the public asset tree; no deploy/runtime consumer. Its sibling server modules were absent from that directory. Render deploys the root `server.js`, not this public copy. |
| `public/dashboard-events.js` | Orphan CommonJS server helper in the public asset tree; active root server helper remains. |
| `horoscope-saved.js` | Obsolete root saved-report implementation; current Horoscope `report-store.mjs` owns the active IndexedDB/report-storage path. |
| `html-pdf-renderer.js` | Unreferenced legacy HTML PDF renderer; active report/print path retained. |
| `pdf-renderer.js` | Unreferenced legacy structured PDF renderer; active report/print path retained. |
| `public/question-place-bindings.mjs` | Redundant unused location-binding wrapper; current `main-location-search.js` binds the active place inputs. |
| `dasa_engine.js` | Obsolete root Dasa engine; active offline Dasa path is `public/horoscope/offline/dasa_engine.browser.mjs`. README reference was corrected. |
| `public/assets/icon-512-transparent.svg` | Legacy PWA icon with no current manifest/runtime reference. |
| `public/assets/favicon-astro-crop.webp` | Unused old favicon crop; active favicon source retained. |
| `public/horoscope/assets/favicon-calendar-crop.webp` | Unused old Calendar favicon crop. |
| `public/horoscope/assets/favicon-horoscope-crop.webp` | Unused old Horoscope favicon crop. |
| `public/horoscope/assets/icon-192.png` | Old Horoscope icon not referenced by current manifest/build paths. |
| `public/horoscope/assets/icon-512-maskable.png` | Obsolete duplicate Horoscope icon; neither current manifest nor active Service Worker uses it. |
| `public/horoscope/assets/icon-512.png` | Same bytes as the obsolete maskable icon; no current consumer. |
| `public/horoscope/assets/icon-512.svg` | Unreferenced legacy embedded PWA icon. |

The temporary deletion of `cloudflare/backend-api/src/firebase-id-token.mjs` was **reverted** after the backend package's syntax-check script was found to reference it. The small re-export shim remains in the PR and the scanner now resolves that package-script reference. This confirms that build/check commands are part of the consumer audit, even where runtime modules import the shared verifier directly.

## Remaining manual-review candidates (29)

These candidates have no inbound reference detectable by the static scanner. They are intentionally **not** deleted in this pass:

- `refund-service.js` — financial/refund-related helper. Preserve until compatibility and payment/refund parity with active Cloudflare routes are confirmed.
- `public/google4a2934e96e23be77.html` — Google Search Console ownership verification endpoint.
- `public/horoscope/calendar.html` and `public/horoscope/prediction-rule-editor.html` — direct legacy/compatibility URLs and redirects.
- `public/horoscope/assets/calendar-192.png` — retained because the icon preparation workflow explicitly fetches this Calendar 192px source. The four obsolete 512px/icon variants were removed in the 15 December follow-up after checking both current Calendar manifests, its Service Worker, app shell and Android icon asset list.
- `public/assets/favicon.ico` — conventional direct root favicon URL.
- `public/assets/PANCHA MUHURAT.zip` — public downloadable source archive.
- Product/offer/hero assets under `public/assets/` — may be used by dynamic product/catalog/CMS content or retained public URLs.
- Contact/report/logo assets under `public/horoscope/assets/` — may be loaded by dynamic profile/report data or direct public URLs.
- `public/photo/smv-desktop-hero-rooted-final.jpg`, `smv-mobile-premium-header.webp` and `smv-mobile-premium-hero.webp` — possible public campaign/hero assets; static HTML references alone cannot establish whether an external URL consumer exists.

The full candidate list and per-file inventory are included in the JSON artifact. A zero-reference scan is evidence for manual inspection, not approval for deletion.

## Service Worker cache safety

Service Worker cache releases are computed independently from each app's dependency set. A changed source rotates only the app workers that consume it; shared dependencies rotate every affected consumer, while unrelated app cache namespaces remain unchanged. Pages.dev and production still receive separate host-specific release IDs:

- Pages.dev: `smv-1078544bc7686dc1`
- Production: `smv-3e77bcb4509f9021`

The focused three-app cache verification passed. The original Astro, Horoscope and Calendar cache namespaces and offline data paths were preserved; no shared browser storage was cleared.

## Checks

Focused checks that passed on the audit commit include:

- Repository-wide inventory/reference-map workflow.
- Safe CSS duplicate cleanup tests and CSS exact-duplicate regression.
- App-scoped cache release generation and verification.
- Pages.dev host-independence check.
- Horoscope non-blocking script regression.
- Production smoke / AdSense ownership smoke.
- Wallet core tests (no wallet files were changed).

GitHub also automatically triggered broader pre-existing calculation/regression workflows. The full-site and Horoscope DST source runs still report the existing Bhava Bala assertion at `tests/calculation-regression.mjs:57`; this PR does not modify the Shadbala/Bhava Bala calculation modules. No unrelated failed workflow was manually rerun.

## Measurement limitations

No Lighthouse before/after measurement or browser wall-clock calculation-to-result timing was performed in this source-clean pass. Therefore no numeric speed improvement is claimed. The changes reduce verified obsolete public payloads and exact CSS repetitions, but quantitative first-load, calculation and result-render timing should be measured separately against a preview-equivalent URL before making performance claims.


## Follow-up repository-wide cleanup — 15 December 2026

This follow-up is based on the `main` tree after PR #884 was merged (`5ad464b9e793d45bf121a5d777ed2820ed9b0be7`).

The current Git tree contained 1,242 tracked files and 44 exact-content duplicate groups (48 additional path copies). The duplicate groups were reviewed by path and consumer, not treated as deletion instructions. They include offline Swiss Ephemeris binaries versus server calculation inputs, distinct public app icon URLs versus icon source assets, separate Android app resources, independently built Desktop package scripts, separate SMV Live/Role-Live app sources, server/browser variants, and test fixtures with separate scenario names. They remain because each path has a separate build, runtime, offline, test or public-URL role. No identical file was removed solely because its Git blob hash matched another path.

### Verified files removed in this pass

- `public/horoscope/assets/calendar-512-maskable.png`
- `public/horoscope/assets/calendar-512.png`
- `public/horoscope/assets/calendar-icon.svg`
- `public/horoscope/assets/calendar-maskable.png`

The current Calendar English and Tamil manifests use the `pwa-calendar-*` icon set. Its Service Worker precaches those current PWA assets and the separate Android icon source; the four former `calendar-*` variants are not referenced by the current app shell, manifests, worker or icon tests. `calendar-192.png` is retained because `prepare-icons.sh` still fetches that source endpoint.

### Obsolete native screen builders removed

The HOROSCOPE native Activity no longer contains its unreferenced nested Home menus or the former standalone Rasi/Nakshatra and birth-detail forms. The current Home actions and Basic Marriage chooser continue to navigate to the active `MarriageMatchingScreen`; both Basic input routes and their calculation/report engine remain intact. The obsolete screen IDs, cached views, lookup arrays and form-only helper methods were removed with the unreachable builders. No other product's calculation, authentication, payment, backend or offline-place source was changed by this cleanup.

### Regression coverage

- Updated the native UI regression to require the Basic Marriage methods chooser and both active calculation routes, and to reject the removed screen builders and identifiers.
- Added a Calendar asset regression to confirm the obsolete icon files stay absent while the current PWA and Android artwork remains present.
- The repository-wide duplicate inventory is informational: identical copies with separate consumers are intentionally retained.
