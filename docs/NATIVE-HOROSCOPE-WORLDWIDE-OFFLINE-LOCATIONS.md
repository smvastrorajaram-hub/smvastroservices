# SMV HOROSCOPE native worldwide offline location search

## Scope and data separation

The standalone native SMV HOROSCOPE APK keeps its existing India offline place pack unchanged. The existing public/horoscope/offline/places/india-manifest.json declares **557,995 India records**; Gradle continues to copy the manifest and every current India shard into native/places/india/.

The worldwide pack is a separate build-generated asset under native/places/worldwide/. It is produced from the official GeoNames cities500.zip, excludes country code IN, and does not overwrite, regenerate, shrink or replace the India database.

## Record-once master store and compact search index

The worldwide data is split into two logically separate gzip-compressed stores:

- records/ contains the full location rows. Each GeoNames location appears exactly once, in the shard keyed by its canonical place-name initial.
- index/ contains compact search entries keyed by the initial of a searchable term. Each entry stores only the master shard key, row index, population metadata and normalized name/ASCII/alternate-name terms.

Canonical names, ASCII spellings and up to six alternate names point back to the same master record. Country and administrative-area values remain in the master record for result display, but are not repeated throughout the search index.

A selected master record retains its canonical and ASCII names, aliases, country, first-level administrative area, WGS84 latitude/longitude, IANA timezone, population and country code.

## Offline search behavior

Only the relevant first-letter name and grouped-admin index shards are decompressed and searched for a query. The top matching references are ranked using the same exact/prefix/word-prefix/contains priorities and population ordering as the previous native implementation. Only the master shards needed to resolve the limited result list are then opened; a small bounded cache avoids repeatedly inflating the same master shard.

Search is local and works in airplane mode. The existing online GeoNames search remains an optional fallback and enrichment path. A selected bundled worldwide place already carries its IANA timezone, so selecting it does not need a network timezone request.

India rows are intentionally excluded from this second dataset to avoid duplicating the app's larger India pack. Search results from both offline datasets are merged and ranked together before optional online results.

The worldwide source archive is fetched only during the Android build, not by the installed app. The downloaded archive and lookup text files are cached in the build user's cache directory. Set SMV_GEONAMES_REFRESH=1 to refresh the cached GeoNames source before generating assets.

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
