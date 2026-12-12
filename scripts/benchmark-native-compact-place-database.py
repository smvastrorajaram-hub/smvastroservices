#!/usr/bin/env python3
"""Fast stratified sample benchmark for the HOROSCOPE compact offline place database.

This deliberately does not invoke Gradle or assemble an Android APK. It samples
records from every India and Worldwide shard, builds the same SQLite schema and
search indexes, and reports measured sample bytes/timings plus a clearly-labelled
linear size projection for the complete datasets.
"""
from __future__ import annotations

import argparse
import gzip
import importlib.util
import json
import sqlite3
import statistics
import time
from pathlib import Path

BUILDER_PATH = Path(__file__).with_name("build-native-compact-place-database.py")
SPEC = importlib.util.spec_from_file_location("compact_place_builder", BUILDER_PATH)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError("Could not import compact place database builder")
BUILDER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BUILDER)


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
        # The dedicated Node sampler has already selected evenly-spaced rows
        # within every primary-name shard. Those sample files are plain JSON;
        # do not generate/decompress the full duplicate alias-indexed GZIP pack.
        compressed = not bool(manifest.get("sampledInput"))
        effective_fraction = 1.0 if manifest.get("sampledInput") else fraction
        expected_full = int(manifest["records"])

    unique: dict[str, list] = {}
    total_rows = 0
    sampled_rows = 0
    shard_count = 0
    for key, metadata in manifest["shards"].items():
        path = shard_dir / metadata["file"]
        rows, raw_count = read_sample(path, effective_fraction, compressed)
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


def run(args: argparse.Namespace) -> dict:
    india_rows, india_stats = collect_sample(args.india, "india", args.sample_fraction)
    world_rows, world_stats = collect_sample(args.worldwide, "worldwide", args.sample_fraction)
    output = args.output
    output.mkdir(parents=True, exist_ok=True)
    database = output / "sample.sqlite"
    compressed = output / "sample.sqlite.gz"
    database.unlink(missing_ok=True)
    compressed.unlink(missing_ok=True)

    connection = sqlite3.connect(database)
    quick_buckets: dict = {}
    started = time.perf_counter()
    try:
        BUILDER.create_schema(connection)
        india_meta = BUILDER.insert_dataset(
            connection, BUILDER.INDIA_DATASET, india_rows,
            len({str(row[0]) for row in india_rows}), quick_buckets
        )
        connection.commit()
        world_meta = BUILDER.insert_dataset(
            connection, BUILDER.WORLD_DATASET, world_rows,
            len({str(row[0]) for row in world_rows}), quick_buckets
        )
        connection.commit()
        quick_count = BUILDER.write_quick_suggestions(connection, quick_buckets)
        connection.commit()
        connection.execute("ANALYZE")
        integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"SQLite integrity_check failed: {integrity}")
        search_timings = BUILDER.run_benchmarks(connection)
        query_plan = connection.execute(
            "EXPLAIN QUERY PLAN SELECT place_id FROM search_terms WHERE dataset=? AND term GLOB ?",
            (BUILDER.INDIA_DATASET, "per*")
        ).fetchall()
        query_plan_text = " ".join(str(row[-1]) for row in query_plan)
        if "SEARCH" not in query_plan_text or "PRIMARY KEY" not in query_plan_text.upper():
            raise RuntimeError("SQLite prefix query is not using the indexed search_terms primary key")
        connection.commit()
    finally:
        connection.close()

    raw_bytes = database.stat().st_size
    gzip_bytes = gzip_file(database, compressed)
    full_records = india_stats["fullUniqueRecords"] + world_stats["fullUniqueRecords"]
    sample_records = india_stats["sampleUniqueRecords"] + world_stats["sampleUniqueRecords"]
    projection_factor = full_records / sample_records
    projected_gzip = round(gzip_bytes * projection_factor)
    projected_raw = round(raw_bytes * projection_factor)
    report = {
        "measurementType": "stratified sample; not a full APK build",
        "sampleFractionRequested": args.sample_fraction,
        "elapsedSeconds": round(time.perf_counter() - started, 3),
        "datasets": {"india": india_stats, "worldwide": world_stats},
        "sampleTotals": {
            "records": sample_records,
            "searchTerms": {
                "india": india_meta["sourceSearchTerms"],
                "worldwide": world_meta["sourceSearchTerms"],
            },
            "quickSuggestionRows": quick_count,
        },
        "measuredSample": {
            "sqliteBytes": raw_bytes,
            "gzipLevel9Bytes": gzip_bytes,
            "integrityCheck": integrity,
            "prefixQueryPlan": query_plan_text,
            "searchBenchmarks": search_timings,
        },
        "linearProjection": {
            "method": "sample compressed bytes scaled by full unique record count / sampled unique record count",
            "estimatedFullSqliteBytes": projected_raw,
            "estimatedFullGzipBytes": projected_gzip,
            "estimatedFullGzipMiB": round(projected_gzip / (1024 * 1024), 2),
            "caution": "Estimate only. Full-dataset alias distribution, quick-suggestion saturation and compression ratio can change the final size. APK size requires a separate packaging measurement.",
        },
    }
    (output / "benchmark-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("COMPACT DATABASE SAMPLE BENCHMARK")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--india", type=Path, required=True, help="Canonical India shard folder")
    parser.add_argument("--worldwide", type=Path, required=True, help="Generated Worldwide shard folder")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--sample-fraction", type=float, default=0.10)
    args = parser.parse_args()
    if not 0.01 <= args.sample_fraction <= 0.50:
        parser.error("--sample-fraction must be between 0.01 and 0.50")
    run(args)


if __name__ == "__main__":
    main()
