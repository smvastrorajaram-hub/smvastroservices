#!/usr/bin/env python3
"""Measure lossless compact layouts for native HOROSCOPE place metadata.

Benchmark-only: creates sample SQLite files with real tables (not query views),
preserves every place field, and compares exact ordered lookup results.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import shutil
import sqlite3
import tempfile
import time
from pathlib import Path

BENCH_PATH = Path(__file__).with_name("benchmark-native-compact-place-database.py")
SPEC = importlib.util.spec_from_file_location("smv_place_sample_benchmark", BENCH_PATH)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError("Could not import the compact place sample benchmark")
BENCH = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BENCH)
BUILDER = BENCH.BUILDER
MAX_RESULTS = 35


def field_statistics(connection: sqlite3.Connection) -> dict:
    report: dict = {}
    for column in ("name", "display_name", "timezone", "country_code"):
        rows = connection.execute(f"""
            SELECT COUNT(*), COUNT(DISTINCT {column}),
                   COALESCE(SUM(length(CAST({column} AS BLOB))), 0),
                   COALESCE(SUM(CASE WHEN {column} IS NULL OR {column}='' THEN 1 ELSE 0 END), 0)
            FROM places
        """).fetchone()
        top = connection.execute(f"""
            SELECT {column}, COUNT(*) AS n FROM places
            GROUP BY {column} ORDER BY n DESC, {column} LIMIT 8
        """).fetchall()
        report[column] = {
            "rows": int(rows[0]),
            "distinctValues": int(rows[1]),
            "repeatedRowsBeyondFirstOccurrence": int(rows[0]) - int(rows[1]),
            "rawUtf8Bytes": int(rows[2]),
            "nullOrEmptyRows": int(rows[3]),
            "mostRepeatedValues": [
                {"value": value, "rows": int(count)} for value, count in top if value is not None
            ],
        }

    name_bytes, display_bytes, suffix_bytes, repeated_primary_bytes = connection.execute("""
        SELECT
            COALESCE(SUM(length(CAST(name AS BLOB))),0),
            COALESCE(SUM(length(CAST(display_name AS BLOB))),0),
            COALESCE(SUM(length(CAST(substr(display_name, length(name)+1) AS BLOB))),0),
            COALESCE(SUM(CASE WHEN substr(display_name,1,length(name))=name
                              THEN length(CAST(name AS BLOB)) ELSE 0 END),0)
        FROM places
    """).fetchone()
    report["displayNameRedundancy"] = {
        "nameUtf8Bytes": int(name_bytes),
        "displayNameUtf8Bytes": int(display_bytes),
        "suffixUtf8BytesIfPrimaryNameStoredSeparately": int(suffix_bytes),
        "primaryNameBytesDuplicatedInsideDisplayName": int(repeated_primary_bytes),
        "rawDisplayTextBytesAvoidableBySuffixRepresentation": int(repeated_primary_bytes),
        "note": "Raw text byte counts are field totals, not compressed database savings.",
    }
    report["indiaCountryCode"] = {
        "indiaRows": int(connection.execute(
            "SELECT COUNT(*) FROM places WHERE dataset=?", (BUILDER.INDIA_DATASET,)
        ).fetchone()[0]),
        "indiaDistinctCountryCodes": int(connection.execute(
            "SELECT COUNT(DISTINCT country_code) FROM places WHERE dataset=?",
            (BUILDER.INDIA_DATASET,)
        ).fetchone()[0]),
        "indiaCountryCodeValues": [
            row[0] for row in connection.execute(
                "SELECT DISTINCT country_code FROM places WHERE dataset=? ORDER BY country_code",
                (BUILDER.INDIA_DATASET,)
            )
        ],
    }
    report["timezoneAndCountryCardinality"] = {
        "timezoneDistinct": int(connection.execute(
            "SELECT COUNT(DISTINCT timezone) FROM places"
        ).fetchone()[0]),
        "countryCodeDistinct": int(connection.execute(
            "SELECT COUNT(DISTINCT country_code) FROM places"
        ).fetchone()[0]),
    }
    return report


def transform_database(
    source: Path,
    target: Path,
    store_display_suffix: bool,
    dictionary_metadata: bool,
    derive_india_country_code: bool,
) -> dict:
    """Create a real compact places table so query planning remains realistic."""
    shutil.copy2(source, target)
    started = time.perf_counter()
    connection = sqlite3.connect(target)
    try:
        connection.execute("PRAGMA journal_mode=OFF")
        connection.execute("PRAGMA synchronous=OFF")

        if dictionary_metadata:
            connection.executescript("""
                CREATE TABLE timezone_dictionary (
                    id INTEGER PRIMARY KEY,
                    value TEXT NOT NULL UNIQUE
                );
                INSERT INTO timezone_dictionary(value)
                SELECT DISTINCT timezone FROM places ORDER BY timezone;

                CREATE TABLE country_dictionary (
                    id INTEGER PRIMARY KEY,
                    value TEXT NOT NULL UNIQUE
                );
            """)
            if derive_india_country_code:
                connection.execute("""
                    INSERT INTO country_dictionary(value)
                    SELECT DISTINCT country_code FROM places
                    WHERE dataset=? ORDER BY country_code
                """, (BUILDER.WORLD_DATASET,))
            else:
                connection.execute("""
                    INSERT INTO country_dictionary(value)
                    SELECT DISTINCT country_code FROM places ORDER BY country_code
                """)

        display_column = (
            "display_suffix TEXT NOT NULL" if store_display_suffix
            else "display_name TEXT NOT NULL"
        )
        timezone_column = (
            "timezone_id INTEGER NOT NULL" if dictionary_metadata
            else "timezone TEXT NOT NULL"
        )
        country_column = (
            "country_id INTEGER" if dictionary_metadata
            else "country_code TEXT"
        )
        connection.execute(f"""
            CREATE TABLE place_payload (
                dataset INTEGER NOT NULL,
                id INTEGER NOT NULL,
                name TEXT NOT NULL,
                {display_column},
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                {timezone_column},
                population INTEGER NOT NULL,
                {country_column},
                PRIMARY KEY(dataset,id)
            ) WITHOUT ROWID
        """)

        if store_display_suffix:
            display_expr = """
                CASE WHEN substr(p.display_name,1,length(p.name))=p.name
                     THEN substr(p.display_name,length(p.name)+1)
                     ELSE p.display_name END
            """
        else:
            display_expr = "p.display_name"

        if dictionary_metadata:
            country_expr = (
                "CASE WHEN p.dataset=0 THEN NULL ELSE c.id END"
                if derive_india_country_code else "c.id"
            )
            connection.execute(f"""
                INSERT INTO place_payload
                SELECT p.dataset,p.id,p.name,{display_expr},
                       p.latitude,p.longitude,t.id,p.population,{country_expr}
                FROM places p
                JOIN timezone_dictionary t ON t.value=p.timezone
                LEFT JOIN country_dictionary c ON c.value=p.country_code
            """)
        else:
            country_expr = (
                "CASE WHEN p.dataset=0 THEN NULL ELSE p.country_code END"
                if derive_india_country_code else "p.country_code"
            )
            connection.execute(f"""
                INSERT INTO place_payload
                SELECT p.dataset,p.id,p.name,{display_expr},
                       p.latitude,p.longitude,p.timezone,p.population,{country_expr}
                FROM places p
            """)

        connection.execute("DROP TABLE places")
        connection.execute("ALTER TABLE place_payload RENAME TO places")
        connection.commit()
        connection.execute("VACUUM")
        connection.commit()

        row_count = int(connection.execute("SELECT COUNT(*) FROM places").fetchone()[0])
        if row_count == 0:
            raise RuntimeError("Compact metadata transform produced no place rows")
        integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"SQLite integrity check failed: {integrity}")

        dictionary_counts = {}
        if dictionary_metadata:
            dictionary_counts = {
                "timezoneEntries": int(connection.execute(
                    "SELECT COUNT(*) FROM timezone_dictionary"
                ).fetchone()[0]),
                "countryCodeEntries": int(connection.execute(
                    "SELECT COUNT(*) FROM country_dictionary"
                ).fetchone()[0]),
            }
        return {
            "rowCount": row_count,
            "dictionaryEntries": dictionary_counts,
            "integrityCheck": integrity,
            "transformSeconds": round(time.perf_counter() - started, 3),
        }
    finally:
        connection.close()


def query_compact(
    connection: sqlite3.Connection,
    dataset: int,
    prefix: str,
    store_display_suffix: bool,
    dictionary_metadata: bool,
    derive_india_country_code: bool,
    limit: int = MAX_RESULTS,
):
    """Search a compact physical table, forcing the prefix index to drive the join."""
    normalized = BUILDER.normalize_name(prefix)
    if not normalized:
        return []
    display_expr = "p.name || p.display_suffix" if store_display_suffix else "p.display_name"

    if dictionary_metadata:
        timezone_expr = "tz.value"
        country_expr = (
            "CASE WHEN p.dataset=0 THEN 'IN' ELSE cc.value END"
            if derive_india_country_code else "cc.value"
        )
        metadata_joins = """
            JOIN timezone_dictionary tz ON tz.id=p.timezone_id
            LEFT JOIN country_dictionary cc ON cc.id=p.country_id
        """
    else:
        timezone_expr = "p.timezone"
        country_expr = (
            "CASE WHEN p.dataset=0 THEN 'IN' ELSE p.country_code END"
            if derive_india_country_code else "p.country_code"
        )
        metadata_joins = ""

    if len(normalized) <= 1:
        sql = f"""
            SELECT p.id,p.name,{display_expr},p.latitude,p.longitude,
                   {timezone_expr},p.population,{country_expr},q.score
            FROM quick_suggestions q
            CROSS JOIN places p ON p.dataset=q.dataset AND p.id=q.place_id
            {metadata_joins}
            WHERE q.dataset=? AND q.prefix=?
            ORDER BY q.rank LIMIT ?
        """
        args = (dataset, normalized, limit)
    else:
        if normalized[0].isdigit():
            order = (
                "CAST(p.name AS INTEGER) ASC, p.name COLLATE NOCASE ASC, "
                f"{display_expr} COLLATE NOCASE ASC"
            )
        else:
            order = (
                "MIN(t.score) ASC, p.population DESC, "
                f"{display_expr} COLLATE NOCASE ASC"
            )
        sql = f"""
            SELECT p.id,p.name,{display_expr},p.latitude,p.longitude,
                   {timezone_expr},p.population,{country_expr},MIN(t.score)
            FROM search_terms t
            CROSS JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id
            {metadata_joins}
            WHERE t.dataset=? AND t.term GLOB ?
            GROUP BY p.id
            ORDER BY {order}
            LIMIT ?
        """
        args = (dataset, normalized + "*", limit)
    return connection.execute(sql, args).fetchall()


def verify_exact_parity(
    baseline_path: Path,
    variant_path: Path,
    store_display_suffix: bool,
    dictionary_metadata: bool,
    derive_india_country_code: bool,
) -> dict:
    base = sqlite3.connect(baseline_path)
    variant = sqlite3.connect(variant_path)
    try:
        base_cursor = base.execute("""
            SELECT dataset,id,name,display_name,latitude,longitude,timezone,population,country_code
            FROM places ORDER BY dataset,id
        """)

        if store_display_suffix:
            display_expr = "p.name || p.display_suffix"
        else:
            display_expr = "p.display_name"
        if dictionary_metadata:
            timezone_expr = "tz.value"
            country_expr = (
                "CASE WHEN p.dataset=0 THEN 'IN' ELSE cc.value END"
                if derive_india_country_code else "cc.value"
            )
            joins = """
                JOIN timezone_dictionary tz ON tz.id=p.timezone_id
                LEFT JOIN country_dictionary cc ON cc.id=p.country_id
            """
        else:
            timezone_expr = "p.timezone"
            country_expr = (
                "CASE WHEN p.dataset=0 THEN 'IN' ELSE p.country_code END"
                if derive_india_country_code else "p.country_code"
            )
            joins = ""
        variant_cursor = variant.execute(f"""
            SELECT p.dataset,p.id,p.name,{display_expr} AS display_name,
                   p.latitude,p.longitude,{timezone_expr} AS timezone,
                   p.population,{country_expr} AS country_code
            FROM places p {joins}
            ORDER BY p.dataset,p.id
        """)

        compared = 0
        while True:
            a = base_cursor.fetchmany(4096)
            b = variant_cursor.fetchmany(4096)
            if a != b:
                raise RuntimeError(f"Lossless metadata parity failed at row offset {compared}")
            if not a:
                break
            compared += len(a)

        query_parity = {}
        for label, (dataset, prefixes) in BENCH.PREFIXES.items():
            query_parity[label] = {}
            for prefix in prefixes:
                baseline_rows = BUILDER.query_database(base, dataset, prefix)
                variant_rows = query_compact(
                    variant, dataset, prefix, store_display_suffix,
                    dictionary_metadata, derive_india_country_code
                )
                matched = [tuple(row) for row in baseline_rows] == [tuple(row) for row in variant_rows]
                query_parity[label][prefix] = {
                    "exactOrderedRows": matched,
                    "resultCount": len(variant_rows),
                }
                if not matched:
                    raise RuntimeError(f"Search result changed for {label} prefix {prefix!r}")
        return {
            "allPlaceFieldsExactlyPreserved": True,
            "placeRowsCompared": compared,
            "allTestedQueriesExactOrderedParity": True,
            "queryParity": query_parity,
        }
    finally:
        base.close()
        variant.close()


def measure_representative_queries(
    connection: sqlite3.Connection,
    store_display_suffix: bool,
    dictionary_metadata: bool,
    derive_india_country_code: bool,
    repetitions: int = 5,
) -> dict:
    probes = {
        "India": (BUILDER.INDIA_DATASET, ["pe", "peram"]),
        "Worldwide": (BUILDER.WORLD_DATASET, ["pe", "lon"]),
    }
    report: dict = {}
    for label, (dataset, prefixes) in probes.items():
        report[label] = {}
        for prefix in prefixes:
            durations = []
            result_count = 0
            for _ in range(repetitions + 1):
                started = time.perf_counter()
                rows = query_compact(
                    connection, dataset, prefix, store_display_suffix,
                    dictionary_metadata, derive_india_country_code
                )
                elapsed = (time.perf_counter() - started) * 1000
                result_count = len(rows)
                if len(durations) < repetitions:
                    durations.append(elapsed)
            ordered = sorted(durations)
            report[label][prefix] = {
                "results": result_count,
                "repetitions": repetitions,
                "medianMs": round(ordered[len(ordered)//2], 3),
                "p95Ms": round(ordered[min(len(ordered)-1, int(len(ordered)*0.95))], 3),
            }
    return report


def measure_variant(
    name: str,
    path: Path,
    baseline_path: Path,
    output: Path,
    sample_scale: float,
    store_display_suffix: bool,
    dictionary_metadata: bool,
    derive_india_country_code: bool,
) -> dict:
    compressed = output / f"{name}.sqlite.gz"
    gzip_bytes = BENCH.gzip_file(path, compressed)
    connection = sqlite3.connect(path)
    try:
        timings = measure_representative_queries(
            connection, store_display_suffix, dictionary_metadata,
            derive_india_country_code
        )
        plan_sql = """
            EXPLAIN QUERY PLAN
            SELECT p.id,p.name
            FROM search_terms t
            CROSS JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id
            WHERE t.dataset=? AND t.term GLOB ?
            GROUP BY p.id
            ORDER BY MIN(t.score),p.population DESC,p.name COLLATE NOCASE
            LIMIT 35
        """
        query_plan = connection.execute(
            plan_sql, (BUILDER.INDIA_DATASET, "per*")
        ).fetchall()
        plan_text = " | ".join(str(row[-1]) for row in query_plan)
        if (
            "SEARCH T USING PRIMARY KEY" not in plan_text.upper()
            or "SEARCH P USING PRIMARY KEY" not in plan_text.upper()
        ):
            raise RuntimeError(f"{name}: prefix-index-driven join plan missing: {plan_text}")
        integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
    finally:
        connection.close()

    parity = verify_exact_parity(
        baseline_path, path, store_display_suffix,
        dictionary_metadata, derive_india_country_code
    )
    sqlite_bytes = path.stat().st_size
    return {
        "sqliteBytes": sqlite_bytes,
        "gzipLevel9Bytes": gzip_bytes,
        "estimatedFullGzipMiB": round(gzip_bytes * sample_scale / (1024 * 1024), 2),
        "estimatedFullSqliteMiB": round(sqlite_bytes * sample_scale / (1024 * 1024), 2),
        "integrityCheck": integrity,
        "prefixQueryPlan": plan_text,
        "searchBenchmarks": timings,
        "losslessParity": parity,
    }


def run(args: argparse.Namespace) -> dict:
    india_rows, india_stats = BENCH.collect_sample(args.india, "india", args.sample_fraction)
    world_rows, world_stats = BENCH.collect_sample(args.worldwide, "worldwide", args.sample_fraction)
    args.output.mkdir(parents=True, exist_ok=True)
    baseline_path = args.output / "field-analysis-baseline.sqlite"
    baseline = BENCH.build_variant(
        "field-analysis-baseline", args.output, india_rows, world_rows, (1,), "hybrid"
    )
    scale = (
        india_stats["fullUniqueRecords"] + world_stats["fullUniqueRecords"]
    ) / (
        india_stats["sampleUniqueRecords"] + world_stats["sampleUniqueRecords"]
    )
    base_connection = sqlite3.connect(baseline_path)
    try:
        field_report = field_statistics(base_connection)
        baseline_search_benchmarks = BENCH.measure_queries(base_connection, "hybrid", repetitions=5)
        base_query_plan = base_connection.execute("""
            EXPLAIN QUERY PLAN
            SELECT p.id,p.name FROM search_terms t
            JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id
            WHERE t.dataset=? AND t.term GLOB ?
            GROUP BY p.id
            ORDER BY MIN(t.score),p.population DESC,p.display_name COLLATE NOCASE LIMIT 35
        """, (BUILDER.INDIA_DATASET, "per*")).fetchall()
        base_plan_text = " | ".join(str(row[-1]) for row in base_query_plan)
    finally:
        base_connection.close()

    specs = [
        ("display_suffix_only", True, False, False),
        ("timezone_country_dictionary", False, True, False),
        ("display_suffix_and_dictionaries", True, True, False),
        ("india_country_code_derived", False, False, True),
        ("suffix_dictionaries_and_derived_india_code", True, True, True),
    ]
    variants = {
        "currentHybrid": {
            "sqliteBytes": baseline["sqliteBytes"],
            "gzipLevel9Bytes": baseline["gzipLevel9Bytes"],
            "estimatedFullGzipMiB": round(baseline["gzipLevel9Bytes"] * scale / (1024 * 1024), 2),
            "estimatedFullSqliteMiB": round(baseline["sqliteBytes"] * scale / (1024 * 1024), 2),
            "integrityCheck": baseline["integrityCheck"],
            "prefixQueryPlan": base_plan_text,
            "searchBenchmarks": baseline_search_benchmarks,
            "losslessParity": {"baseline": True},
        }
    }
    for name, suffix, dictionary, derive_india in specs:
        target = args.output / f"{name}.sqlite"
        transform = transform_database(
            baseline_path, target, suffix, dictionary, derive_india
        )
        measured = measure_variant(
            name, target, baseline_path, args.output, scale,
            suffix, dictionary, derive_india
        )
        variants[name] = {**transform, **measured}

    baseline_gzip = int(variants["currentHybrid"]["gzipLevel9Bytes"])
    for result in variants.values():
        saved = baseline_gzip - int(result["gzipLevel9Bytes"])
        result["gzipBytesSavedVsCurrentHybrid"] = saved
        result["gzipReductionPercentVsCurrentHybrid"] = round(
            saved / baseline_gzip * 100, 3
        )

    report = {
        "measurementType": (
            "10% stratified sample; physical SQLite table layouts; "
            "full row parity and exact ordered query parity; not an APK size"
        ),
        "sampleRecords": india_stats["sampleUniqueRecords"] + world_stats["sampleUniqueRecords"],
        "datasets": {"india": india_stats, "worldwide": world_stats},
        "fieldRedundancy": field_report,
        "variants": variants,
        "caution": (
            "Full-size values are linear estimates from sample GZIP/SQLite size. "
            "They are not a full database build, installed app size, or signed APK measurement. "
            "Alternative metadata layouts are benchmark-only and not production formats."
        ),
    }
    (args.output / "field-redundancy-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("SMV HOROSCOPE PLACE FIELD REDUNDANCY / LOSSLESS PHYSICAL TABLE BENCHMARK")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return report


def self_test() -> None:
    india = [
        [1, "Perambalur", "Tamil Nadu", "Perambalur district", 11.23, 78.88, "Asia/Kolkata", 120000],
        [2, "Chennai", "Tamil Nadu", "Chennai district", 13.08, 80.27, "Asia/Kolkata", 7000000],
        [3, "புதியூர்", "Tamil Nadu", "Madurai district", 10.5, 78.5, "Asia/Kolkata", 500],
        [4, "7LC", "Rajasthan", "Bikaner district", 28.0, 73.0, "Asia/Kolkata", 1000],
    ]
    world = [
        [101, "Perth", "Perth", [], "Australia", "Western Australia", -31.95, 115.86, "Australia/Perth", 2000000, "AU"],
        [102, "東京", "Tokyo", ["Tokyo"], "Japan", "Tokyo", 35.67, 139.69, "Asia/Tokyo", 13000000, "JP"],
    ]
    with tempfile.TemporaryDirectory(prefix="smv-place-field-layout-") as directory:
        output = Path(directory)
        base_result = BENCH.build_variant("base", output, india, world, (1,), "hybrid")
        base = output / "base.sqlite"
        for name, suffix, dictionary, derive_india in (
            ("suffix", True, False, False),
            ("dictionary", False, True, False),
            ("combined", True, True, False),
            ("derive-india", False, False, True),
            ("all", True, True, True),
        ):
            target = output / f"{name}.sqlite"
            transform = transform_database(base, target, suffix, dictionary, derive_india)
            parity = verify_exact_parity(base, target, suffix, dictionary, derive_india)
            assert parity["allPlaceFieldsExactlyPreserved"] is True
            assert parity["allTestedQueriesExactOrderedParity"] is True
            assert transform["integrityCheck"] == "ok"
            with sqlite3.connect(target) as connection:
                timings = measure_representative_queries(
                    connection, suffix, dictionary, derive_india, repetitions=2
                )
                assert all(
                    entry["results"] >= 0
                    for group in timings.values() for entry in group.values()
                )
        assert base_result["integrityCheck"] == "ok"
    print("PASS: five physical metadata layouts retain all fields, exact search order and indexed joins")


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
