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



def query_dictionary_prefix(connection: sqlite3.Connection, dataset: int, prefix: str, limit: int = 35):
    """Prefix lookup through a deduplicated term dictionary and integer postings."""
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
        FROM term_dictionary AS d INDEXED BY idx_term_dictionary_prefix
        CROSS JOIN search_terms t
        JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id
        WHERE d.dataset=? AND d.term GLOB ?
          AND t.dataset=d.dataset AND t.term_id=d.term_id
        GROUP BY p.id
        ORDER BY {order}
        LIMIT ?
    """, (dataset, normalized + "*", limit)).fetchall()


def query_dictionary_database(connection: sqlite3.Connection, dataset: int, prefix: str, limit: int = 35):
    normalized = BUILDER.normalize_name(prefix)
    if not normalized:
        return []
    if len(normalized) <= 1:
        return BUILDER.query_quick_suggestions(connection, dataset, normalized, limit)
    return query_dictionary_prefix(connection, dataset, normalized, limit)


def compact_search_terms_to_dictionary(connection: sqlite3.Connection) -> dict:
    """Replace repeated UTF-8 term text in postings with integer dictionary IDs."""
    connection.executescript("""
        CREATE TABLE term_dictionary (
            dataset INTEGER NOT NULL,
            term_id INTEGER NOT NULL,
            term TEXT NOT NULL COLLATE BINARY,
            PRIMARY KEY (dataset, term_id)
        ) WITHOUT ROWID;

        CREATE INDEX idx_term_dictionary_prefix
            ON term_dictionary(dataset, term COLLATE BINARY);

        INSERT INTO term_dictionary(dataset, term_id, term)
        SELECT dataset,
               ROW_NUMBER() OVER (PARTITION BY dataset ORDER BY term) - 1,
               term
        FROM (SELECT DISTINCT dataset, term FROM search_terms);

        CREATE TABLE search_terms_compact (
            dataset INTEGER NOT NULL,
            term_id INTEGER NOT NULL,
            place_id INTEGER NOT NULL,
            score INTEGER NOT NULL,
            PRIMARY KEY (dataset, term_id, place_id)
        ) WITHOUT ROWID;

        INSERT INTO search_terms_compact(dataset, term_id, place_id, score)
        SELECT t.dataset, d.term_id, t.place_id, t.score
        FROM search_terms t
        JOIN term_dictionary d
          ON d.dataset=t.dataset AND d.term=t.term;

        DROP TABLE search_terms;
        ALTER TABLE search_terms_compact RENAME TO search_terms;
    """)
    return {
        "termDictionaryRows": connection.execute("SELECT COUNT(*) FROM term_dictionary").fetchone()[0],
        "searchTermLinks": connection.execute("SELECT COUNT(*) FROM search_terms").fetchone()[0],
    }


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
            if mode == "legacy_quick":
                query = lambda p=prefix, d=dataset: query_legacy_quick_or_indexed(connection, d, p)
            elif mode == "hybrid":
                query = lambda p=prefix, d=dataset: BUILDER.query_database(connection, d, p)
            elif mode == "hybrid_dictionary":
                query = lambda p=prefix, d=dataset: query_dictionary_database(connection, d, p)
            elif mode == "index_only":
                query = lambda p=prefix, d=dataset: query_indexed_prefix(connection, d, p)
            else:
                raise ValueError(f"Unknown benchmark mode: {mode}")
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
    dictionary_terms: bool = False,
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

        dictionary_parity = None
        dictionary_stats = None
        if dictionary_terms:
            reference_ids = {
                (label, prefix): [row[0] for row in query_indexed_prefix(connection, dataset, prefix)]
                for label, (dataset, prefixes) in PREFIXES.items()
                for prefix in prefixes
            }
            dictionary_stats = compact_search_terms_to_dictionary(connection)
            dictionary_parity = {}
            for label, (dataset, prefixes) in PREFIXES.items():
                dictionary_parity[label] = {}
                for prefix in prefixes:
                    actual_ids = [row[0] for row in query_dictionary_prefix(connection, dataset, prefix)]
                    expected_ids = reference_ids[(label, prefix)]
                    dictionary_parity[label][prefix] = {
                        "match": actual_ids == expected_ids,
                        "results": len(actual_ids),
                    }
            if not all(entry["match"] for group in dictionary_parity.values() for entry in group.values()):
                raise RuntimeError(f"{name}: dictionary lookup changed ordered top-35 results")
        connection.execute("ANALYZE")
        integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"{name}: SQLite integrity_check failed: {integrity}")
        search_timings = measure_queries(connection, mode)
        if dictionary_terms:
            direct_plan = connection.execute("""
                EXPLAIN QUERY PLAN
                SELECT t.place_id
                FROM term_dictionary AS d INDEXED BY idx_term_dictionary_prefix
                CROSS JOIN search_terms t
                WHERE d.dataset=? AND d.term GLOB ?
                  AND t.dataset=d.dataset AND t.term_id=d.term_id
            """, (BUILDER.INDIA_DATASET, "per*")).fetchall()
        else:
            direct_plan = connection.execute(
                "EXPLAIN QUERY PLAN SELECT place_id FROM search_terms WHERE dataset=? AND term GLOB ?",
                (BUILDER.INDIA_DATASET, "per*")
            ).fetchall()
        direct_plan_text = " ".join(str(row[-1]) for row in direct_plan)
        expected_index = (
            "IDX_TERM_DICTIONARY_PREFIX" if dictionary_terms else "PRIMARY KEY"
        )
        if "SEARCH" not in direct_plan_text.upper() or expected_index not in direct_plan_text.upper():
            raise RuntimeError(
                f"{name}: indexed prefix lookup did not use {expected_index}: {direct_plan_text}"
            )
        connection.commit()
        quick_vs_indexed = {}
        for label, (dataset, prefixes) in PREFIXES.items():
            quick_vs_indexed[label] = {}
            for prefix in prefixes:
                selected_ids = (
                    [row[0] for row in query_legacy_quick_or_indexed(connection, dataset, prefix)]
                    if mode == "legacy_quick"
                    else [row[0] for row in BUILDER.query_database(connection, dataset, prefix)]
                    if mode == "hybrid"
                    else [row[0] for row in query_dictionary_database(connection, dataset, prefix)]
                    if mode == "hybrid_dictionary"
                    else []
                )
                direct_ids = (
                    [row[0] for row in query_indexed_prefix(connection, dataset, prefix)]
                    if not dictionary_terms else reference_ids[(label, prefix)]
                )
                if mode != "index_only":
                    quick_vs_indexed[label][prefix] = {
                        "selectedResults": len(selected_ids),
                        "indexedResults": len(direct_ids),
                        "top35Overlap": len(set(selected_ids).intersection(direct_ids)),
                    }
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
        "integrityCheck": integrity,
        "prefixQueryPlan": direct_plan_text,
        "buildAndSearchSeconds": round(elapsed, 3),
        "searchBenchmarks": search_timings,
        "selectedVsIndexedTop35": quick_vs_indexed if mode != "index_only" else None,
        "databaseFile": str(compressed),
        "dictionaryStorage": dictionary_stats,
        "dictionaryTop35MatchesStringStorage": (
            all(entry["match"] for group in dictionary_parity.values() for entry in group.values())
            if dictionary_parity is not None else None
        ),
        "dictionaryParityByQuery": dictionary_parity,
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
    dictionary = build_variant(
        "sample-hybrid-dictionary", output, india_rows, world_rows, (1,),
        "hybrid_dictionary", dictionary_terms=True
    )

    full_records = india_stats["fullUniqueRecords"] + world_stats["fullUniqueRecords"]
    sample_records = india_stats["sampleUniqueRecords"] + world_stats["sampleUniqueRecords"]
    factor = full_records / sample_records
    variants = {
        "legacyQuickOneAndTwoCharacters": {**legacy, "linearProjection": full_projection(legacy, factor)},
        "hybridQuickOnePrefixTwoPlus": {**hybrid, "linearProjection": full_projection(hybrid, factor)},
        "indexedPrefixOnly": {**indexed, "linearProjection": full_projection(indexed, factor)},
        "hybridOneCharQuickDictionaryTerms": {
            **dictionary, "linearProjection": full_projection(dictionary, factor)
        },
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
            "sampleGzipReductionPercent": round(saving / legacy["gzipLevel9Bytes"] * 100, 2),
            "fullDatasetEstimatedGzipReductionMiB": round(
                (variants["legacyQuickOneAndTwoCharacters"]["linearProjection"]["estimatedFullGzipBytes"]
                 - variants["hybridQuickOnePrefixTwoPlus"]["linearProjection"]["estimatedFullGzipBytes"])
                / (1024 * 1024), 2
            ),
            "hybridTop35ResultsMatchLegacyForAllBenchmarkedQueries": all(
                entry["top35Overlap"] == entry["selectedResults"]
                and entry["selectedResults"] == entry["indexedResults"]
                for dataset in hybrid["selectedVsIndexedTop35"].values()
                for entry in dataset.values()
            ),
            "dictionaryTermTop35MatchesOriginalForAllBenchmarkedQueries": bool(
                dictionary["dictionaryTop35MatchesStringStorage"]
            ),
            "dictionarySampleBytesSavedVsHybrid": (
                hybrid["gzipLevel9Bytes"] - dictionary["gzipLevel9Bytes"]
            ),
            "dictionarySampleReductionPercentVsHybrid": round(
                (hybrid["gzipLevel9Bytes"] - dictionary["gzipLevel9Bytes"])
                / hybrid["gzipLevel9Bytes"] * 100, 2
            ),
            "dictionaryFullDatasetEstimatedGzipReductionMiBVsHybrid": round(
                (variants["hybridQuickOnePrefixTwoPlus"]["linearProjection"]["estimatedFullGzipBytes"]
                 - variants["hybridOneCharQuickDictionaryTerms"]["linearProjection"]["estimatedFullGzipBytes"])
                / (1024 * 1024), 2
            ),
            "recommendationGuard": "Do not ship hybrid unless one-character quick lookup stays fast and all required search examples remain covered.",
        },
    }
    (output / "benchmark-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("LEGACY VS HYBRID VS INDEXED-ONLY VS DEDUPLICATED TERM DICTIONARY BENCHMARK")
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
    with tempfile.TemporaryDirectory(prefix="smv-place-db-compare-") as directory:
        output = Path(directory)
        quick = build_variant("quick-test", output, india_rows, world_rows, (1, 2), "legacy_quick")
        hybrid = build_variant("hybrid-test", output, india_rows, world_rows, (1,), "hybrid")
        indexed = build_variant("indexed-test", output, india_rows, world_rows, None, "index_only")
        dictionary = build_variant(
            "dictionary-test", output, india_rows, world_rows, (1,),
            "hybrid_dictionary", dictionary_terms=True
        )
        assert dictionary["dictionaryTop35MatchesStringStorage"] is True
        quick_db = output / "quick-test.sqlite"
        indexed_db = output / "indexed-test.sqlite"
        with sqlite3.connect(quick_db) as connection:
            quick_table = connection.execute(
                "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='quick_suggestions'"
            ).fetchone()[0]
            quick_rows = connection.execute("SELECT COUNT(*) FROM quick_suggestions").fetchone()[0]
            assert [row[1] for row in BUILDER.query_quick_suggestions(connection, BUILDER.INDIA_DATASET, "pe")] == ["Perambalur"]
        hybrid_db = output / "hybrid-test.sqlite"
        with sqlite3.connect(hybrid_db) as connection:
            hybrid_prefixes = sorted(row[0] for row in connection.execute(
                "SELECT DISTINCT prefix FROM quick_suggestions WHERE dataset=?", (BUILDER.INDIA_DATASET,)
            ))
            assert hybrid_prefixes == ["7", "p", "ப"]
            assert [row[1] for row in BUILDER.query_database(connection, BUILDER.INDIA_DATASET, "p")] == ["Perambalur"]
            assert [row[1] for row in BUILDER.query_database(connection, BUILDER.INDIA_DATASET, "pe")] == ["Perambalur"]
        with sqlite3.connect(indexed_db) as connection:
            indexed_table = connection.execute(
                "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='quick_suggestions'"
            ).fetchone()[0]
            assert [row[1] for row in query_indexed_prefix(connection, BUILDER.INDIA_DATASET, "pe")] == ["Perambalur"]
            assert [row[1] for row in query_indexed_prefix(connection, BUILDER.WORLD_DATASET, "tok")] == ["東京"]
        assert quick_table == 1 and quick_rows > 0
        assert indexed_table == 0 and indexed["quickSuggestionRows"] == 0
        assert quick["integrityCheck"] == hybrid["integrityCheck"] == indexed["integrityCheck"] == dictionary["integrityCheck"] == "ok"
        assert quick["gzipLevel9Bytes"] > hybrid["gzipLevel9Bytes"] > indexed["gzipLevel9Bytes"]
        with sqlite3.connect(output / "hybrid-test.sqlite") as connection:
            assert [row[1] for row in BUILDER.query_database(connection, BUILDER.INDIA_DATASET, "பு")] == ["புதியூர்"]
            assert [row[1] for row in BUILDER.query_database(connection, BUILDER.WORLD_DATASET, "tok")] == ["東京"]
        with sqlite3.connect(output / "dictionary-test.sqlite") as connection:
            assert [row[1] for row in query_dictionary_database(connection, BUILDER.INDIA_DATASET, "per")] == ["Perambalur"]
            assert [row[1] for row in query_dictionary_database(connection, BUILDER.WORLD_DATASET, "tok")] == ["東京"]
            assert [row[1] for row in query_dictionary_database(connection, BUILDER.INDIA_DATASET, "7")] == ["7LC"]
    print("PASS: legacy, hybrid, indexed-only and dictionary variants preserve ordered prefix results")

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
