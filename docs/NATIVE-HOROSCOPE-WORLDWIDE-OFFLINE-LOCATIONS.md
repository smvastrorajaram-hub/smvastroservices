# SMV HOROSCOPE native worldwide offline location search

## Scope and data separation

The standalone native SMV HOROSCOPE APK keeps its existing India offline place pack unchanged. The existing public/horoscope/offline/places/india-manifest.json declares **557,995 India records**; Gradle continues to copy the manifest and every current India shard into native/places/india/.

The worldwide pack is a separate build-generated asset under native/places/worldwide/. It is produced from the official GeoNames cities500.zip, excludes country code IN, and does not overwrite, regenerate, shrink or replace the India database.

## Worldwide coverage and compact format

The source export includes populated places with population above 500 and supported administrative seats. At build time, the source is converted into first-character JSON arrays, split by canonical, ASCII and alternate-name initial and compressed as independent gzip shards. Each place retains its name, ASCII name, a bounded set of alternate names, country, first-level administrative area, WGS84 latitude/longitude, population, country code and IANA timezone.

Only the relevant first-letter shard is decompressed and parsed for a query. Search is local and works in airplane mode; the existing online GeoNames search remains an optional fallback and enrichment path. A selected bundled worldwide place already carries its IANA timezone, so selecting it does not need a network timezone request.

India rows are intentionally excluded from this second dataset to avoid duplicating the app's larger India pack. Search results from both offline datasets are merged and ranked together before optional online results.

The worldwide source archive is fetched only during the Android build, not by the installed app. The downloaded archive and lookup text files are cached in the build user's cache directory. Set SMV_GEONAMES_REFRESH=1 to refresh the cached GeoNames source before generating assets.

## Licensing and attribution

Worldwide place data is from [GeoNames](https://www.geonames.org/) and is distributed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). The APK includes native/places/worldwide/ATTRIBUTION.txt with the source and licence notice. The generated manifest records its source, licence, record count, compressed size and shard inventory.

GeoNames data is provided as-is; a populated-place gazetteer is not a complete street-address or every-hamlet directory. The existing India pack remains the authoritative broad offline coverage for India.

## Build verification

The HOROSCOPE Gradle pre-build checks both datasets separately:
- India manifest and all existing India shards must still be present, including the p.json shard.
- The GeoNames worldwide pack must contain at least 100,000 usable non-India records, a manifest, attribution notice and every listed gzip shard.

The signed HOROSCOPE Android workflow includes the generator and focused regression tests in its path filters and test gate.