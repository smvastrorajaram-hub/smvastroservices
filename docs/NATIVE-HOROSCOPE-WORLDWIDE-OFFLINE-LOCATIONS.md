# SMV HOROSCOPE native worldwide offline location search

## Scope and data separation

The standalone native SMV HOROSCOPE APK keeps its existing India offline place pack unchanged. The existing public/horoscope/offline/places/india-manifest.json declares **557,995 India records**; Gradle continues to copy the manifest and every current India shard into native/places/india/.

The worldwide pack is a separate build-generated asset under native/places/worldwide/. It is produced from the official GeoNames cities500.zip, excludes country code IN, and does not overwrite, regenerate, shrink or replace the India database.

## Record-once master store and compact search index

The worldwide data is split into two logically separate gzip-compressed stores:

- records/ contains the full location rows. Each GeoNames location appears exactly once, in the shard keyed by its canonical place-name initial.
- index/ contains compact search entries keyed by the initial of a searchable term. Each entry stores only the master shard key, row index, population metadata and normalized name/ASCII/alternate-name terms.

Canonical names, ASCII spellings and up to six alternate names point back to the same master record. The master row does not repeat the alias list; normalized alias terms live only in the name index. Country and administrative-area values remain in the master record for result display, but are not repeated throughout the search index.

A selected master record retains its canonical and ASCII names, country, first-level administrative area, WGS84 latitude/longitude, IANA timezone, population and country code. Alternate names are stored separately in the name index.

## Offline search behavior

Only the relevant first-letter name and grouped-admin index shards are decompressed and searched for a query. The top matching references are ranked using the same exact/prefix/word-prefix/contains priorities and population ordering as the previous native implementation. Only the master shards needed to resolve the limited result list are then opened; a small bounded cache avoids repeatedly inflating the same master shard.

Search is local and works in airplane mode. The existing online GeoNames search remains an optional fallback and enrichment path. A selected bundled worldwide place already carries its IANA timezone, so selecting it does not need a network timezone request.

India rows are intentionally excluded from this second dataset to avoid duplicating the app's larger India pack. Search results from both offline datasets are merged and ranked together before optional online results.

The worldwide source archive is fetched only during the Android build, not by the installed app. The downloaded archive and lookup text files are cached in the build user's cache directory. Set SMV_GEONAMES_REFRESH=1 to refresh the cached GeoNames source before generating assets.


## India native offline data and duplicate-record handling

The public website/PWA source remains unchanged: its existing 28 India JSON shards and india-manifest.json are still served/cached as before. The native HOROSCOPE APK now generates a separate compact asset pack from those source files at build time.

The source manifest declares 557,995 GeoNames records. Its shard inventories sum to 564,840 row appearances because the same complete record can appear in multiple initial-letter shards to support canonical names and aliases. The native generator deduplicates strictly by GeoNames ID, and only when repeated rows are byte-for-byte identical as parsed JSON values. If the same ID has conflicting coordinates, labels, timezone or aliases, the generator fails instead of silently choosing or deleting a variant.

Each unique India location is stored once in a gzip master record shard. Canonical names and aliases live in a compact cross-initial name index; district and state terms live in a separate grouped reference index. The master row does not repeat the alias array. Thus a query such as an alternate spelling can still find the one original location record. Same-name places with different GeoNames IDs or coordinates remain separate.

The India pack is rebuilt from the checked-in GeoNames source files when the HOROSCOPE APK is built. It is not a live feed and does not update on an already-installed phone while offline. Updating the website source data or generating/installing a newer APK refreshes that snapshot. The current source files in the repository are versioned snapshots; the source manifest was last updated on 5 November 2026.

## Are offline locations static?

Yes: **offline data is a snapshot**. After an APK or PWA has been installed/cached, its offline India and worldwide locations do not change by themselves. A new release/cache update is needed to receive new source data.

- India native source: the checked-in GeoNames IN dataset; this build only deduplicates/re-indexes it and does not download a replacement India feed.
- Worldwide native source: GeoNames cities500.zip, downloaded/refreshed during APK build. The build cache is normally reused for up to seven days; setting SMV_GEONAMES_REFRESH=1 forces a refresh. Once packaged and installed, that worldwide snapshot is static too.
- Connected search: the existing online GeoNames provider is a separate fallback/enrichment path and can return newer results when the device has connectivity. It is not what makes the bundled offline database dynamic.

## Native engine packaging

The shared smvnative library contains the Swiss Ephemeris WASM runtime and the eight required .se1 data files. The Horoscope and Calendar JavaScript bundles are generated as app-scoped assets in their respective production APK modules. This prevents the Horoscope APK from carrying the Calendar engine bundle and vice versa.

## Licensing and attribution

Worldwide place data is from GeoNames (https://www.geonames.org/) and is distributed under Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/). The APK includes native/places/worldwide/ATTRIBUTION.txt with the source and licence notice. The generated manifest records its source, licence, unique record count, index-entry count, compressed size and shard inventories.

GeoNames data is provided as-is; a populated-place gazetteer is not a complete street-address or every-hamlet directory. The existing India pack remains the authoritative broad offline coverage for India.

## Build verification

The HOROSCOPE Gradle pre-build checks both datasets separately:

- India manifest and all existing India shards must still be present, including the p.json shard.
- The GeoNames worldwide master store must contain at least 100,000 unique non-India records.
- Master record IDs must be stored once, the name-index and grouped-admin inventories must be non-empty, all listed gzip shards must exist, and the manifest's combined compressed-byte total must match the generated files.
- The native worldwide search must continue to support aliases, ASCII names, country/state matching, coordinates and IANA timezone data.

The signed HOROSCOPE Android workflow includes the generator and focused regression tests in its path filters and test gate.
