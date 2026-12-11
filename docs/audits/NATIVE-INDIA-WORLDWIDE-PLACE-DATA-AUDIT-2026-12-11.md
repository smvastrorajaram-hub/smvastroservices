# Native Offline Location Data: India and Worldwide Compression / Duplicate-Index Audit

**Audit date:** 2026-12-11  
**Baseline branch:** main  
**Baseline commit:** 425651b55c4962f1bc40de034ac5fe04b628f07a  
**Baseline release:** SMV HOROSCOPE v8.4 — tag smv-horoscope-v8.4-run-140  
**Scope:** Read-only data audit and design recommendations. No production code or data is changed in this branch.

## 1. Signed APK baseline

The v8.4 signed release workflow completed successfully:

- HOROSCOPE Release build and permanent signing: PASS
- India + Worldwide offline location dataset packaging audit: PASS
- Existing permanent APK certificate verification: PASS
- Release asset publication: PASS

The downloaded APK was inspected directly. Its size is **43,246,586 bytes** (about 43.25 MB / 41.25 MiB), SHA-256:

**1bd3efe14860a3281b9e11fa8fbd99c1617d52c812af693007112a1025286443**

Packaged ZIP entry sizes (APK-compressed bytes):

| APK content group | Compressed bytes | Approx. MiB | Uncompressed bytes |
|---|---:|---:|---:|
| India locations + manifest | 13,601,753 | 12.97 | 65,861,274 |
| Worldwide locations + manifest + attribution | 18,991,248 | 18.11 | 63,802,941 |
| Swiss Ephemeris files + WASM | 8,408,882 | 8.02 | 9,257,532 |
| Native JavaScript bundles | 374,374 | 0.36 | 1,137,971 |
| Other assets/resources | 1,846,161 | 1.76 | 5,154,007 |

The APK's location data currently accounts for approximately **32.59 MB** of compressed entries. The Swiss/WASM runtime accounts for a further approximately **8.41 MB**. Therefore, location duplication is worth investigating, but it is not the only contributor to the 43 MB APK.

The Worldwide build manifest records 18,904,312 bytes of generated gzip input. The final APK stores the corresponding JSON assets using APK ZIP compression (18,991,248 compressed bytes in the inspected APK). Do not assume that adding a second gzip layer to APK assets will reduce the installed APK.

## 2. India dataset — separate audit

The installed APK contains the existing India manifest and all 28 source shards:

- Manifest unique record count: **557,995**
- Sum of rows across the source shards: **564,840**
- Extra cross-shard row appearances: **6,845**
- GeoNames IDs appearing in more than one shard: **6,035**
- Unique GeoNames IDs after ID-based counting: **557,995**

The extra 6,845 rows are repeated appearances of records across different first-character shards. They are not 6,845 additional locations. The shard fan-out exists to support lookup through canonical names and alternate names/transliterations.

A name-only duplicate removal is unsafe. The APK audit found **61,193 repeated normalized name strings**, with **209,286 additional appearances** beyond one per name string. A place label can be shared by different real locations, including locations in different districts or states. A name match is therefore not proof that two records are the same place.

### Safe India compression direction

1. Keep the checked-in India source shards and manifest unchanged, including the public Website/PWA data.
2. For an isolated experiment only, build a candidate master table keyed by GeoNames ID. When an ID occurs more than once, verify that the full record payload is identical; fail on conflicting coordinates, timezone, admin labels, population or aliases rather than silently selecting one.
3. Store each verified place row once in a candidate master store. Put canonical-name, ASCII-name, alias/transliteration and district/state search terms into separate compact indexes that hold stable master-row references.
4. Keep Tamil combining/vowel marks meaningful. Any normalization change must be tested against the current working Native India search behavior.
5. Differential-test the candidate against the existing reader before considering any production integration.

**India production guardrail:** NativeIndiaPlaceSearch.java, the current India search execution path, and the existing India source dataset must remain untouched during this audit. The existing reader is the baseline oracle. No replacement or migration is authorized by this audit report.

## 3. Worldwide dataset — separate audit

The installed APK contains the Worldwide manifest, attribution and all **27** packaged JSON shards:

- Unique non-India GeoNames IDs: **230,449**
- Sum of shard row appearances: **405,608**
- Extra cross-shard row appearances: **175,159**
- IDs appearing in multiple shards: **117,392**
- India country-code rows in the Worldwide pack: **0**

The Worldwide repeated appearances are significantly higher than India's because searchable canonical, ASCII and alternate-name terms can cause the same full place row to be copied into more than one search shard. The pack already excludes country code IN; the existing India pack remains separate.

### Safe Worldwide compression direction

1. Keep one canonical master row per GeoNames ID, preserving coordinates, country, administrative area, population and IANA timezone.
2. Create independent compact name indexes for canonical, ASCII and alternate names, plus a grouped administrative/country index as needed.
3. Store references (master shard key + row index or another stable ID) in the indexes, not a repeated full place object.
4. Maintain current alias lookup, multi-word search, country/state search, scoring/ranking, coordinates and offline timezone behavior.
5. Differential-test against the currently released Worldwide reader using the same query corpus and top-result ordering before replacing any reader.

India and Worldwide must remain separate build outputs, manifests, source inventories and validation reports. A saving in one pack must not be counted as a saving in the other.

## 4. Required regression gates before any implementation is considered

For both datasets, candidate output must be checked for:

- Every master ID resolves to exactly one valid record.
- Every index reference points to an existing master row.
- No India record is placed in Worldwide.
- Distinct GeoNames IDs with the same display name remain distinct.
- Canonical names, ASCII names, aliases, alternate spellings and Tamil transliterations continue to find the same locations.
- District/state/country terms retain their intended lower-priority match behavior.
- Returned display label, latitude, longitude, country/admin information and IANA timezone match the baseline.
- Search result set and order are compared against the baseline (including the requested result limit).
- Offline operation is tested with network access disabled.
- Memory use, shard-load time and query latency are measured on Android, not inferred from compressed file size alone.
- The signed APK is inspected again to confirm the actual packaged assets, counts, file format and permanent signing certificate.

A measured size reduction must be reported separately for master data, name index and administrative index. No projected savings should be presented as achieved savings until the candidate pack is generated and measured in the APK.

## 5. Strictly out of scope

This branch does not change:

- Horoscope calculation formulas, Dasha/Bhava logic, planetary positions or calculation engine code.
- Swiss Ephemeris runtime, WASM or the eight .se1 files.
- Native HOROSCOPE engine bundles or engine packaging/build configuration.
- The existing India search reader or India data source.
- The already released Worldwide filename/loading fix in NativeWorldwidePlaceSearch.java.

## 6. Existing PR #819 is not an audit-only change

PR #819 (fix/native-horoscope-compact-world-index) is an implementation proposal, not a read-only audit. Its diff rewrites NativeIndiaPlaceSearch.java, adds an India data generator, changes the Worldwide search implementation and changes native engine bundle/build packaging. Those changes cross the boundaries above. This audit does **not** approve or merge PR #819. It should be reviewed and split/reworked before any implementation merge is considered.

## 7. Completion state

- Worldwide .json versus .json.gz signed-APK loading fix: **released and verified in v8.4**.
- India data analysis: **completed at packaged-APK baseline level**; no India source or reader changed.
- Worldwide data analysis: **completed at packaged-APK baseline level**; no compression/index implementation merged.
- This branch: **audit documentation only**. Any data-format or reader implementation must be a separately reviewed follow-up with the regression gates above.
