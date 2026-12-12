#!/usr/bin/env python3
"""Compare quick-suggestion and indexed-prefix-only SQLite place databases.

This is a stratified sample benchmark. It deliberately avoids Gradle and APK
assembly, so database size/search trade-offs can be evaluated quickly.
"""
from __future__ import annotations

import argparse
import gzip
import importlib.util
import json
import sqlite3
import statistics
import time
import zlib
from pathlib import Path

BUILDER_PATH = Path(__file__).with_name("build-native-compact-place-database.py")
SPEC = importlib.util.spec_from_file_location("compact_place_builder", BUILDER_PATH)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError("Could not import compact place database builder")
BUILDER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BUILDER)

PREFIXES = {
    "India": (BUILDER.INDIA_DATASET, ["p", "pe", "per", "pera", "peram", "ch", "7", "பு"]),
    "Worldwide": (BUILDER.WORLD_DATASET, ["p", "pe", "per", "lon", "tok", "7", "東京"]),
}


def stratified_indices(length: int, fraction: float) -> list[int]:
    if length <= 0:
        return []
    count = min(length, max(1, round(length * fraction)))
    return sorted({min(length - 1, int((i + 0.5) * length / count)) for i in range(count)})


def read_sample(path: Path, fraction: float, compressed: bool) -> tuple[list, int]:
    if compressed:
        with gzip.open(path, "rt", encoding="utf-8") as stream:
            rows = json.load(stream)
    else:
        rows = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(rows, list):
        raise ValueError(f"Expected a JSON array in {path}")
    selected = [rows[index] for index in stratified_indices(len(rows), fraction)]
    return selected, len(rows)


def collect_sample(root: Path, dataset: str, fraction: float) -> tuple[list, dict]:
    if dataset == "india":
        manifest_path = root.parent / "india-manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest.get("records") != 557995 or len(manifest.get("shards", {})) != 28:
            raise ValueError("India source must contain all 557,995 records in 28 shards")
        shard_dir = root
        compressed = False
        effective_fraction = fraction
        expected_full = int(manifest["records"])
    else:
        manifest_path = root / "manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if int(manifest.get("records", 0)) < 100000 or manifest.get("license") != "CC BY 4.0":
            raise ValueError("Worldwide GeoNames manifest is incomplete or licence is invalid")
        shard_dir = root
        compressed = not bool(manifest.get("sampledInput"))
        effective_fraction = 1.0 if manifest.get("sampledInput") else fraction
        expected_full = int(manifest["records"])

    unique: dict[str, list] = {}
    total_rows = sampled_rows = shard_count = 0
    for key, metadata in manifest["shards"].items():
        rows, raw_count = read_sample(
            shard_dir / metadata["file"], effective_fraction, compressed
        )
        expected_shard_rows = int(metadata.get("records", 0))
        if raw_count != expected_shard_rows:
            raise ValueError(f"{dataset} shard count mismatch for {key}")
        total_rows += raw_count
        sampled_rows += len(rows)
        shard_count += 1
        for row in rows:
            if not isinstance(row, list) or not row:
                raise ValueError(f"Invalid sampled row in {dataset} shard {key}")
            place_id = str(row[0])
            if place_id:
                unique.setdefault(place_id, row)

    if not unique:
        raise ValueError(f"No {dataset} records were selected for the sample")
    if dataset == "india" and len(unique) < shard_count:
        raise ValueError("India stratified sample unexpectedly missed a source shard")
    if manifest.get("sampledInput") and len(unique) != int(manifest.get("sampledRecords", -1)):
        raise ValueError("Worldwide sample unique record total does not match its manifest")

    return list(unique.values()), {
        "fullUniqueRecords": expected_full,
        "sampleUniqueRecords": len(unique),
        "shardsSampled": shard_count,
        "sourceShardRows": total_rows,
        "selectedShardRowsBeforeDeduplication": sampled_rows,
        "sampleFractionOfUniqueRecords": round(len(unique) / expected_full, 6),
        "inputWasPreSampled": bool(manifest.get("sampledInput")),
    }


def gzip_file(source: Path, target: Path) -> int:
    with source.open("rb") as src, target.open("wb") as raw_target:
        with gzip.GzipFile(fileobj=raw_target, mode="wb", compresslevel=9, mtime=0) as dst:
            while True:
                block = src.read(1024 * 1024)
                if not block:
                    break
                dst.write(block)
    return target.stat().st_size


def query_indexed_prefix(connection: sqlite3.Connection, dataset: int, prefix: str, limit: int = 35):
    normalized = BUILDER.normalize_name(prefix)
    if not normalized:
        return []
    if normalized[0].isdigit():
        order = "CAST(p.name AS INTEGER) ASC, p.name COLLATE NOCASE ASC, p.display_name COLLATE NOCASE ASC"
    else:
        order = "MIN(t.score) ASC, p.population DESC, p.display_name COLLATE NOCASE ASC"
    return connection.execute(f"""
        SELECT p.id, p.name, p.display_name, p.latitude, p.longitude,
               p.timezone, p.population, p.country_code, MIN(t.score) AS match_score
        FROM search_terms t
        JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id
        WHERE t.dataset=? AND t.term GLOB ?
        GROUP BY p.id
        ORDER BY {order}
        LIMIT ?
    """, (dataset, normalized + "*", limit)).fetchall()



def encode_posting_varints(postings: list[tuple[int, int]]) -> bytes:
    """Encode sorted (place_id, score) pairs as delta-ID unsigned varints.

    Two low bits carry the score (0, 1 or 2); the remaining bits carry the
    positive delta from the previous place ID.
    """
    output = bytearray()
    previous_id = 0
    for place_id, score in postings:
        delta = int(place_id) - previous_id
        score_value = int(score)
        if delta <= 0 or score_value not in (0, 1, 2):
            raise ValueError("Posting IDs must increase and scores must be 0, 1 or 2")
        value = (delta << 2) | score_value
        while value >= 0x80:
            output.append((value & 0x7F) | 0x80)
            value >>= 7
        output.append(value)
        previous_id = int(place_id)
    return bytes(output)


def decode_posting_varints(payload: bytes):
    """Yield the exact (place_id, score) pairs encoded by encode_posting_varints."""
    value = 0
    shift = 0
    previous_id = 0
    for byte in payload:
        value |= (byte & 0x7F) << shift
        if byte & 0x80:
            shift += 7
            if shift > 63:
                raise ValueError("Posting varint exceeds 64 bits")
            continue
        delta = value >> 2
        score = value & 0x03
        if delta <= 0 or score > 2:
            raise ValueError("Invalid delta-varint posting payload")
        previous_id += delta
        yield previous_id, score
        value = 0
        shift = 0
    if shift:
        raise ValueError("Truncated delta-varint posting payload")


def compact_search_terms_to_delta_blobs(
    connection: sqlite3.Connection, compress_with_zlib: bool
) -> dict:
    """Pack each term's sorted place postings into one delta-varint BLOB."""
    connection.executescript("""
        CREATE TABLE term_postings (
            dataset INTEGER NOT NULL,
            term TEXT NOT NULL COLLATE BINARY,
            postings BLOB NOT NULL,
            posting_count INTEGER NOT NULL,
            PRIMARY KEY (dataset, term)
        ) WITHOUT ROWID;
    """)
    cursor = connection.execute("""
        SELECT dataset, term, place_id, score
        FROM search_terms
        ORDER BY dataset, term, place_id
    """)
    current_key = None
    current_postings: list[tuple[int, int]] = []
    insert_batch: list[tuple] = []
    term_count = posting_count = raw_blob_bytes = stored_blob_bytes = 0

    def flush() -> None:
        nonlocal term_count, posting_count, raw_blob_bytes, stored_blob_bytes
        if current_key is None or not current_postings:
            return
        raw_payload = encode_posting_varints(current_postings)
        stored_payload = zlib.compress(raw_payload, level=9) if compress_with_zlib else raw_payload
        insert_batch.append((
            current_key[0], current_key[1], sqlite3.Binary(stored_payload),
            len(current_postings)
        ))
        term_count += 1
        posting_count += len(current_postings)
        raw_blob_bytes += len(raw_payload)
        stored_blob_bytes += len(stored_payload)
        if len(insert_batch) >= 1000:
            connection.executemany(
                "INSERT INTO term_postings VALUES (?,?,?,?)", insert_batch
            )
            insert_batch.clear()

    for dataset, term, place_id, score in cursor:
        key = (int(dataset), str(term))
        if current_key is not None and key != current_key:
            flush()
            current_postings.clear()
        current_key = key
        current_postings.append((int(place_id), int(score)))
    flush()
    cursor.close()
    if insert_batch:
        connection.executemany("INSERT INTO term_postings VALUES (?,?,?,?)", insert_batch)
    connection.execute("DROP TABLE search_terms")
    connection.commit()
    return {
        "uniqueTerms": term_count,
        "postingLinks": posting_count,
        "rawVarintBytes": raw_blob_bytes,
        "storedBlobBytes": stored_blob_bytes,
        "zlibPerTerm": compress_with_zlib,
    }


def query_delta_prefix(
    connection: sqlite3.Connection,
    dataset: int,
    prefix: str,
    compress_with_zlib: bool,
    limit: int = 35,
):
    """Resolve prefix-matching term BLOBs to IDs, then rank canonical place rows."""
    normalized = BUILDER.normalize_name(prefix)
    if not normalized:
        return []
    connection.execute("""
        CREATE TEMP TABLE IF NOT EXISTS matched_place_ids (
            place_id INTEGER NOT NULL PRIMARY KEY,
            score INTEGER NOT NULL
        ) WITHOUT ROWID
    """)
    connection.execute("DELETE FROM matched_place_ids")
    cursor = connection.execute("""
        SELECT postings FROM term_postings
        WHERE dataset=? AND term GLOB ?
        ORDER BY term
    """, (dataset, normalized + "*"))
    batch: list[tuple[int, int]] = []
    for (stored_payload,) in cursor:
        raw_payload = zlib.decompress(stored_payload) if compress_with_zlib else stored_payload
        for place_id, score in decode_posting_varints(raw_payload):
            batch.append((place_id, score))
            if len(batch) >= 2000:
                connection.executemany("""
                    INSERT INTO matched_place_ids(place_id, score) VALUES (?,?)
                    ON CONFLICT(place_id) DO UPDATE SET score=MIN(score, excluded.score)
                """, batch)
                batch.clear()
    cursor.close()
    if batch:
        connection.executemany("""
            INSERT INTO matched_place_ids(place_id, score) VALUES (?,?)
            ON CONFLICT(place_id) DO UPDATE SET score=MIN(score, excluded.score)
        """, batch)

    if normalized[0].isdigit():
        order = "CAST(p.name AS INTEGER) ASC, p.name COLLATE NOCASE ASC, p.display_name COLLATE NOCASE ASC"
    else:
        order = "m.score ASC, p.population DESC, p.display_name COLLATE NOCASE ASC"
    return connection.execute(f"""
        SELECT p.id, p.name, p.display_name, p.latitude, p.longitude,
               p.timezone, p.population, p.country_code, m.score AS match_score
        FROM matched_place_ids m
        JOIN places p ON p.dataset=? AND p.id=m.place_id
        ORDER BY {order}
        LIMIT ?
    """, (dataset, limit)).fetchall()


def query_delta_database(
    connection: sqlite3.Connection,
    dataset: int,
    prefix: str,
    compress_with_zlib: bool,
    quick: bool = True,
    limit: int = 35,
):
    normalized = BUILDER.normalize_name(prefix)
    if not normalized:
        return []
    if quick and len(normalized) <= 1:
        return BUILDER.query_quick_suggestions(connection, dataset, normalized, limit)
    return query_delta_prefix(
        connection, dataset, normalized, compress_with_zlib, limit
    )


def query_variant(connection: sqlite3.Connection, dataset: int, prefix: str, mode: str):
    if mode == "legacy_quick":
        return query_legacy_quick_or_indexed(connection, dataset, prefix)
    if mode == "hybrid":
        return BUILDER.query_database(connection, dataset, prefix)
    if mode == "index_only":
        return query_indexed_prefix(connection, dataset, prefix)
    if mode == "hybrid_delta":
        return query_delta_database(connection, dataset, prefix, False, quick=True)
    if mode == "hybrid_zlib_delta":
        return query_delta_database(connection, dataset, prefix, True, quick=True)
    raise ValueError(f"Unknown benchmark mode: {mode}")


def query_legacy_quick_or_indexed(connection: sqlite3.Connection, dataset: int, prefix: str):
    normalized = BUILDER.normalize_name(prefix)
    if len(normalized) <= 2:
        return BUILDER.query_quick_suggestions(connection, dataset, normalized)
    return query_indexed_prefix(connection, dataset, normalized)


def measure_queries(connection: sqlite3.Connection, mode: str, repetitions: int = 30) -> dict:
    report: dict = {}
    for label, (dataset, prefixes) in PREFIXES.items():
        timings: dict = {}
        for prefix in prefixes:
            query = lambda p=prefix, d=dataset: query_variant(connection, d, p, mode)
            query()  # warm SQLite page cache before timing repeated interactive lookups
            durations = []
            rows = []
            for _ in range(repetitions):
                started = time.perf_counter()
                rows = query()
                durations.append((time.perf_counter() - started) * 1000)
            ordered = sorted(durations)
            timings[prefix] = {
                "results": len(rows),
                "medianMs": round(statistics.median(durations), 3),
                "p95Ms": round(ordered[min(len(ordered) - 1, int(len(ordered) * 0.95))], 3),
            }
        report[label] = timings
    return report


def build_variant(
    name: str,
    output: Path,
    india_rows: list,
    world_rows: list,
    quick_prefix_lengths: tuple[int, ...] | None,
    mode: str,
    term_storage: str = "string",
) -> dict:
    database = output / f"{name}.sqlite"
    compressed = output / f"{name}.sqlite.gz"
    database.unlink(missing_ok=True)
    compressed.unlink(missing_ok=True)
    connection = sqlite3.connect(database)
    quick_buckets: dict | None = {} if quick_prefix_lengths is not None else None
    started = time.perf_counter()
    integrity = "unknown"
    direct_plan_text = ""
    reference_ids = None
    term_storage_stats = None
    try:
        BUILDER.create_schema(connection)
        india_meta = BUILDER.insert_dataset(
            connection, BUILDER.INDIA_DATASET, india_rows, len(india_rows),
            quick_buckets, quick_prefix_lengths or ()
        )
        connection.commit()
        world_meta = BUILDER.insert_dataset(
            connection, BUILDER.WORLD_DATASET, world_rows, len(world_rows),
            quick_buckets, quick_prefix_lengths or ()
        )
        connection.commit()
        quick_count = (
            BUILDER.write_quick_suggestions(connection, quick_buckets)
            if quick_buckets is not None else 0
        )
        connection.commit()
        if quick_buckets is None:
            connection.execute("DROP TABLE quick_suggestions")
            connection.commit()

        if term_storage in ("delta", "zlib_delta"):
            # Capture the exact string-backed hybrid result IDs before conversion.
            reference_ids = {
                (label, prefix): [
                    row[0] for row in (
                        BUILDER.query_database(connection, dataset, prefix)
                        if quick_buckets is not None and len(BUILDER.normalize_name(prefix)) <= 1
                        else query_indexed_prefix(connection, dataset, prefix)
                    )
                ]
                for label, (dataset, prefixes) in PREFIXES.items()
                for prefix in prefixes
            }
            term_storage_stats = compact_search_terms_to_delta_blobs(
                connection, compress_with_zlib=(term_storage == "zlib_delta")
            )
        elif term_storage != "string":
            raise ValueError(f"Unknown term storage: {term_storage}")

        connection.execute("ANALYZE")
        integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"{name}: SQLite integrity_check failed: {integrity}")
        search_timings = measure_queries(connection, mode)

        if term_storage in ("delta", "zlib_delta"):
            direct_plan = connection.execute("""
                EXPLAIN QUERY PLAN
                SELECT postings FROM term_postings
                WHERE dataset=? AND term GLOB ?
            """, (BUILDER.INDIA_DATASET, "per*")).fetchall()
        else:
            direct_plan = connection.execute(
                "EXPLAIN QUERY PLAN SELECT place_id FROM search_terms WHERE dataset=? AND term GLOB ?",
                (BUILDER.INDIA_DATASET, "per*")
            ).fetchall()
        direct_plan_text = " ".join(str(row[-1]) for row in direct_plan)
        if "SEARCH" not in direct_plan_text.upper() or "PRIMARY KEY" not in direct_plan_text.upper():
            raise RuntimeError(
                f"{name}: indexed prefix lookup did not use the primary key: {direct_plan_text}"
            )

        connection.commit()
        selected_vs_hybrid = {}
        result_parity = {}
        for label, (dataset, prefixes) in PREFIXES.items():
            selected_vs_hybrid[label] = {}
            result_parity[label] = {}
            for prefix in prefixes:
                selected_ids = [row[0] for row in query_variant(connection, dataset, prefix, mode)]
                baseline_ids = (
                    reference_ids[(label, prefix)]
                    if reference_ids is not None
                    else [
                        row[0] for row in (
                            BUILDER.query_database(connection, dataset, prefix)
                            if mode == "hybrid"
                            else query_variant(connection, dataset, prefix, mode)
                        )
                    ]
                )
                result_parity[label][prefix] = {
                    "matchesHybridOrder": selected_ids == baseline_ids,
                    "selectedResults": len(selected_ids),
                    "hybridResults": len(baseline_ids),
                }
                if mode in ("legacy_quick", "hybrid"):
                    direct_ids = [row[0] for row in query_indexed_prefix(connection, dataset, prefix)]
                else:
                    direct_ids = baseline_ids
                selected_vs_hybrid[label][prefix] = {
                    "selectedResults": len(selected_ids),
                    "indexedOrHybridResults": len(direct_ids),
                    "top35Overlap": len(set(selected_ids).intersection(direct_ids)),
                }
        if term_storage in ("delta", "zlib_delta") and not all(
            entry["matchesHybridOrder"]
            for group in result_parity.values() for entry in group.values()
        ):
            raise RuntimeError(f"{name}: delta posting codec changed exact ordered top-35 results")
    finally:
        connection.close()

    raw_bytes = database.stat().st_size
    gzip_bytes = gzip_file(database, compressed)
    elapsed = time.perf_counter() - started
    return {
        "sqliteBytes": raw_bytes,
        "gzipLevel9Bytes": gzip_bytes,
        "quickSuggestionRows": quick_count,
        "quickPrefixLengths": list(quick_prefix_lengths or ()),
        "termStorage": term_storage,
        "termStorageStats": term_storage_stats,
        "integrityCheck": integrity,
        "prefixQueryPlan": direct_plan_text,
        "buildAndSearchSeconds": round(elapsed, 3),
        "searchBenchmarks": search_timings,
        "selectedVsHybridTop35": selected_vs_hybrid,
        "exactTop35OrderMatchesHybrid": (
            all(entry["matchesHybridOrder"] for group in result_parity.values() for entry in group.values())
            if term_storage in ("delta", "zlib_delta") else None
        ),
        "exactTop35ParityByQuery": result_parity if term_storage in ("delta", "zlib_delta") else None,
        "databaseFile": str(compressed),
    }


def full_projection(variant: dict, factor: float) -> dict:
    projected = round(variant["gzipLevel9Bytes"] * factor)
    return {
        "estimatedFullGzipBytes": projected,
        "estimatedFullGzipMiB": round(projected / (1024 * 1024), 2),
        "estimatedFullSqliteBytes": round(variant["sqliteBytes"] * factor),
        "method": "sample GZIP bytes scaled by full unique record count / sampled unique record count",
        "caution": "Linear projection only. It is not a full database build or APK measurement.",
    }



def run(args: argparse.Namespace) -> dict:
    india_rows, india_stats = collect_sample(args.india, "india", args.sample_fraction)
    world_rows, world_stats = collect_sample(args.worldwide, "worldwide", args.sample_fraction)
    output = args.output
    output.mkdir(parents=True, exist_ok=True)

    legacy = build_variant(
        "sample-legacy-quick-1-and-2", output, india_rows, world_rows, (1, 2), "legacy_quick"
    )
    hybrid = build_variant(
        "sample-hybrid-quick-1-prefix-2plus", output, india_rows, world_rows, (1,), "hybrid"
    )
    indexed = build_variant(
        "sample-index-only", output, india_rows, world_rows, None, "index_only"
    )
    delta = build_variant(
        "sample-hybrid-delta-varint", output, india_rows, world_rows, (1,),
        "hybrid_delta", term_storage="delta"
    )
    zlib_delta = build_variant(
        "sample-hybrid-zlib-delta-varint", output, india_rows, world_rows, (1,),
        "hybrid_zlib_delta", term_storage="zlib_delta"
    )

    full_records = india_stats["fullUniqueRecords"] + world_stats["fullUniqueRecords"]
    sample_records = india_stats["sampleUniqueRecords"] + world_stats["sampleUniqueRecords"]
    factor = full_records / sample_records
    variants = {
        "legacyQuickOneAndTwoCharacters": {**legacy, "linearProjection": full_projection(legacy, factor)},
        "hybridQuickOnePrefixTwoPlus": {**hybrid, "linearProjection": full_projection(hybrid, factor)},
        "indexedPrefixOnly": {**indexed, "linearProjection": full_projection(indexed, factor)},
        "hybridDeltaVarintPostings": {**delta, "linearProjection": full_projection(delta, factor)},
        "hybridZlibDeltaVarintPostings": {**zlib_delta, "linearProjection": full_projection(zlib_delta, factor)},
    }

    saving = legacy["gzipLevel9Bytes"] - hybrid["gzipLevel9Bytes"]
    report = {
        "measurementType": "same stratified sample, side-by-side database variants; not a full APK build",
        "sampleFractionRequested": args.sample_fraction,
        "sampleRecords": sample_records,
        "datasets": {"india": india_stats, "worldwide": world_stats},
        "variants": variants,
        "comparison": {
            "hybridBytesSavedVsLegacy": saving,
            "hybridSampleGzipReductionPercentVsLegacy": round(saving / legacy["gzipLevel9Bytes"] * 100, 2),
            "hybridFullDatasetEstimatedGzipReductionMiBVsLegacy": round(
                (variants["legacyQuickOneAndTwoCharacters"]["linearProjection"]["estimatedFullGzipBytes"]
                 - variants["hybridQuickOnePrefixTwoPlus"]["linearProjection"]["estimatedFullGzipBytes"])
                / (1024 * 1024), 2
            ),
            "deltaSampleBytesSavedVsHybrid": hybrid["gzipLevel9Bytes"] - delta["gzipLevel9Bytes"],
            "deltaSampleReductionPercentVsHybrid": round(
                (hybrid["gzipLevel9Bytes"] - delta["gzipLevel9Bytes"])
                / hybrid["gzipLevel9Bytes"] * 100, 2
            ),
            "deltaFullDatasetEstimatedGzipReductionMiBVsHybrid": round(
                (variants["hybridQuickOnePrefixTwoPlus"]["linearProjection"]["estimatedFullGzipBytes"]
                 - variants["hybridDeltaVarintPostings"]["linearProjection"]["estimatedFullGzipBytes"])
                / (1024 * 1024), 2
            ),
            "zlibDeltaSampleBytesSavedVsHybrid": hybrid["gzipLevel9Bytes"] - zlib_delta["gzipLevel9Bytes"],
            "zlibDeltaSampleReductionPercentVsHybrid": round(
                (hybrid["gzipLevel9Bytes"] - zlib_delta["gzipLevel9Bytes"])
                / hybrid["gzipLevel9Bytes"] * 100, 2
            ),
            "zlibDeltaFullDatasetEstimatedGzipReductionMiBVsHybrid": round(
                (variants["hybridQuickOnePrefixTwoPlus"]["linearProjection"]["estimatedFullGzipBytes"]
                 - variants["hybridZlibDeltaVarintPostings"]["linearProjection"]["estimatedFullGzipBytes"])
                / (1024 * 1024), 2
            ),
            "deltaExactTop35OrderMatchesHybrid": bool(delta["exactTop35OrderMatchesHybrid"]),
            "zlibDeltaExactTop35OrderMatchesHybrid": bool(zlib_delta["exactTop35OrderMatchesHybrid"]),
            "hybridTop35ResultsMatchIndexedForAllBenchmarkedQueries": all(
                entry["top35Overlap"] == entry["selectedResults"]
                and entry["selectedResults"] == entry["indexedOrHybridResults"]
                for dataset in hybrid["selectedVsHybridTop35"].values()
                for entry in dataset.values()
            ),
            "recommendationGuard": "Do not ship a binary codec unless exact top-35 ordering is preserved and sample/full-size projection improves materially without unacceptable search latency.",
        },
    }
    (output / "benchmark-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("HYBRID VS DELTA-VARINT AND ZLIB-DELTA-VARINT POSTINGS BENCHMARK")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return report


def self_test() -> None:
    import tempfile

    india_rows = [
        [1, "Perambalur", "Tamil Nadu", "Perambalur district", 11.23, 78.88, "Asia/Kolkata", 120000],
        [2, "7LC", "Rajasthan", "Bikaner district", 28.0, 73.0, "Asia/Kolkata", 1000],
        [3, "புதியூர்", "Tamil Nadu", "Madurai district", 10.5, 78.5, "Asia/Kolkata", 500],
    ]
    world_rows = [
        [101, "Perth", "Perth", [], "Australia", "Western Australia", -31.95, 115.86, "Australia/Perth", 2000000, "AU"],
        [102, "東京", "Tokyo", ["Tokyo"], "Japan", "Tokyo", 35.67, 139.65, "Asia/Tokyo", 13000000, "JP"],
    ]
    pairs = [(1, 0), (128, 1), (16384, 2), (9999999, 0)]
    assert list(decode_posting_varints(encode_posting_varints(pairs))) == pairs

    with tempfile.TemporaryDirectory(prefix="smv-place-db-compare-") as directory:
        output = Path(directory)
        quick = build_variant("quick-test", output, india_rows, world_rows, (1, 2), "legacy_quick")
        hybrid = build_variant("hybrid-test", output, india_rows, world_rows, (1,), "hybrid")
        indexed = build_variant("indexed-test", output, india_rows, world_rows, None, "index_only")
        delta = build_variant(
            "delta-test", output, india_rows, world_rows, (1,),
            "hybrid_delta", term_storage="delta"
        )
        zlib_delta = build_variant(
            "zlib-delta-test", output, india_rows, world_rows, (1,),
            "hybrid_zlib_delta", term_storage="zlib_delta"
        )
        assert delta["exactTop35OrderMatchesHybrid"] is True
        assert zlib_delta["exactTop35OrderMatchesHybrid"] is True
        assert quick["integrityCheck"] == hybrid["integrityCheck"] == indexed["integrityCheck"] == "ok"
        assert delta["integrityCheck"] == zlib_delta["integrityCheck"] == "ok"
        assert "PRIMARY KEY" in delta["prefixQueryPlan"].upper()
        assert "PRIMARY KEY" in zlib_delta["prefixQueryPlan"].upper()
        assert delta["termStorageStats"]["postingLinks"] > 0
        assert zlib_delta["termStorageStats"]["postingLinks"] > 0

        with sqlite3.connect(output / "hybrid-test.sqlite") as connection:
            assert [row[1] for row in BUILDER.query_database(connection, BUILDER.INDIA_DATASET, "p")] == ["Perambalur"]
            assert [row[1] for row in BUILDER.query_database(connection, BUILDER.WORLD_DATASET, "tok")] == ["東京"]
            hybrid_prefixes = sorted(row[0] for row in connection.execute(
                "SELECT DISTINCT prefix FROM quick_suggestions WHERE dataset=?", (BUILDER.INDIA_DATASET,)
            ))
            assert hybrid_prefixes == ["7", "p", "ப"]

        for db_name, compressed in (("delta-test.sqlite", False), ("zlib-delta-test.sqlite", True)):
            with sqlite3.connect(output / db_name) as connection:
                assert [row[1] for row in query_delta_database(
                    connection, BUILDER.INDIA_DATASET, "per", compressed, quick=True
                )] == ["Perambalur"]
                assert [row[1] for row in query_delta_database(
                    connection, BUILDER.WORLD_DATASET, "tok", compressed, quick=True
                )] == ["東京"]
                assert [row[1] for row in query_delta_database(
                    connection, BUILDER.INDIA_DATASET, "7", compressed, quick=True
                )] == ["7LC"]
                assert [row[1] for row in query_delta_database(
                    connection, BUILDER.INDIA_DATASET, "பு", compressed, quick=True
                )] == ["புதியூர்"]
    print("PASS: legacy, hybrid, indexed-only, delta-varint and zlib-delta-varint variants preserve exact ordered prefix results")

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--india", type=Path, help="Canonical India shard folder")
    parser.add_argument("--worldwide", type=Path, help="Generated Worldwide shard folder")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--sample-fraction", type=float, default=0.10)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    if not args.india or not args.worldwide or not args.output:
        parser.error("--india, --worldwide and --output are required unless --self-test is used")
    if not 0.01 <= args.sample_fraction <= 0.50:
        parser.error("--sample-fraction must be between 0.01 and 0.50")
    run(args)


if __name__ == "__main__":
    main()
