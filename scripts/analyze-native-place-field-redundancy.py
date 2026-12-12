#!/usr/bin/env python3
"""Measure field redundancy in the compact HOROSCOPE place database.

This is benchmark-only. It creates sample SQLite copies and tests lossless
metadata layouts without changing canonical source data or the Android reader.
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


def field_statistics(connection: sqlite3.Connection) -> dict:
    report: dict = {}
    for column in (
        "name", "display_name", "timezone", "country_code"
    ):
        rows = connection.execute(f"""
            SELECT COUNT(*), COUNT(DISTINCT {column}),
                   COALESCE(SUM(length(CAST({column} AS BLOB))), 0),
                   COALESCE(SUM(CASE WHEN {column} IS NULL OR {column}='' THEN 1 ELSE 0 END), 0)
            FROM places
        """).fetchone()
        repeated = int(rows[0]) - int(rows[1])
        top = connection.execute(f"""
            SELECT {column}, COUNT(*) AS n
            FROM places GROUP BY {column}
            ORDER BY n DESC, {column} LIMIT 8
        """).fetchall()
        report[column] = {
            "rows": int(rows[0]),
            "distinctValues": int(rows[1]),
            "repeatedRowsBeyondFirstOccurrence": repeated,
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
            COALESCE(SUM(
                CASE WHEN substr(display_name,1,length(name))=name
                     THEN length(CAST(name AS BLOB)) ELSE 0 END
            ),0)
        FROM places
    """).fetchone()
    report["displayNameRedundancy"] = {
        "nameUtf8Bytes": int(name_bytes),
        "displayNameUtf8Bytes": int(display_bytes),
        "suffixUtf8BytesIfPrimaryNameStoredSeparately": int(suffix_bytes),
        "primaryNameBytesDuplicatedInsideDisplayName": int(repeated_primary_bytes),
        "rawDisplayTextBytesAvoidableBySuffixRepresentation": int(repeated_primary_bytes),
        "note": "Raw text byte counts are field totals, not compressed database savings."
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

        display_column = "display_suffix TEXT NOT NULL" if store_display_suffix else "display_name TEXT NOT NULL"
        timezone_column = "timezone_id INTEGER NOT NULL" if dictionary_metadata else "timezone TEXT NOT NULL"
        country_column = "country_id INTEGER" if dictionary_metadata else "country_code TEXT"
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

        if dictionary_metadata:
            if store_display_suffix:
                display_expr = """
                    CASE WHEN substr(p.display_name,1,length(p.name))=p.name
                         THEN substr(p.display_name,length(p.name)+1)
                         ELSE p.display_name END
                """
            else:
                display_expr = "p.display_name"
            country_expr = (
                "NULL" if derive_india_country_code else "c.id"
            )
            sql = f"""
                INSERT INTO place_payload
                SELECT p.dataset,p.id,p.name,{display_expr},
                       p.latitude,p.longitude,t.id,p.population,
                       CASE WHEN p.dataset=0 THEN {country_expr} ELSE c.id END
                FROM places p
                JOIN timezone_dictionary t ON t.value=p.timezone
                LEFT JOIN country_dictionary c
                  ON c.value=p.country_code AND (p.dataset<>0 OR {str(not derive_india_country_code).upper()}=1)
            """
            # For dictionary + default-IN, the India value is omitted from the
            # dictionary and the payload. Worldwide values still use country IDs.
            if derive_india_country_code:
                sql = f"""
                    INSERT INTO place_payload
                    SELECT p.dataset,p.id,p.name,{display_expr},
                           p.latitude,p.longitude,t.id,p.population,
                           CASE WHEN p.dataset=0 THEN NULL ELSE c.id END
                    FROM places p
                    JOIN timezone_dictionary t ON t.value=p.timezone
                    LEFT JOIN country_dictionary c ON c.value=p.country_code
                """
            connection.execute(sql)
        else:
            if store_display_suffix:
                display_expr = """
                    CASE WHEN substr(display_name,1,length(name))=name
                         THEN substr(display_name,length(name)+1)
                         ELSE display_name END
                """
            else:
                display_expr = "display_name"
            country_expr = "CASE WHEN dataset=0 THEN NULL ELSE country_code END" if derive_india_country_code else "country_code"
            connection.execute(f"""
                INSERT INTO place_payload
                SELECT dataset,id,name,{display_expr},latitude,longitude,
                       timezone,population,{country_expr}
                FROM places
            """)

        connection.execute("DROP TABLE places")
        if dictionary_metadata:
            timezone_join = "JOIN timezone_dictionary tz ON tz.id=d.timezone_id"
            country_join = "LEFT JOIN country_dictionary cc ON cc.id=d.country_id"
            timezone_expr = "tz.value"
            country_expr = (
                "CASE WHEN d.dataset=0 THEN 'IN' ELSE cc.value END"
                if derive_india_country_code else "cc.value"
            )
        else:
            timezone_join = ""
            country_join = ""
            timezone_expr = "d.timezone"
            country_expr = (
                "CASE WHEN d.dataset=0 THEN 'IN' ELSE d.country_code END"
                if derive_india_country_code else "d.country_code"
            )
        display_expr = (
            "d.name || d.display_suffix" if store_display_suffix else "d.display_name"
        )
        connection.execute(f"""
            CREATE VIEW places AS
            SELECT d.dataset,d.id,d.name,{display_expr} AS display_name,
                   d.latitude,d.longitude,{timezone_expr} AS timezone,
                   d.population,{country_expr} AS country_code
            FROM place_payload d
            {timezone_join}
            {country_join}
        """)
        connection.commit()
        # Reclaim the pages occupied by the old full-width places table.
        connection.execute("VACUUM")

        rows_before_after = connection.execute("""
            SELECT COUNT(*) FROM places
        """).fetchone()[0]
        if rows_before_after == 0:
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
        connection.close()
        return {
            "rowCount": int(rows_before_after),
            "dictionaryEntries": dictionary_counts,
            "integrityCheck": integrity,
            "transformSeconds": round(time.perf_counter() - started, 3),
        }
    except Exception:
        connection.close()
        raise


def verify_exact_parity(baseline_path: Path, variant_path: Path) -> dict:
    base = sqlite3.connect(baseline_path)
    variant = sqlite3.connect(variant_path)
    try:
        cursor_base = base.execute("""
            SELECT dataset,id,name,display_name,latitude,longitude,timezone,population,country_code
            FROM places ORDER BY dataset,id
        """)
        cursor_variant = variant.execute("""
            SELECT dataset,id,name,display_name,latitude,longitude,timezone,population,country_code
            FROM places ORDER BY dataset,id
        """)
        compared = 0
        while True:
            a = cursor_base.fetchmany(4096)
            b = cursor_variant.fetchmany(4096)
            if a != b:
                raise RuntimeError(
                    f"Lossless metadata parity failed at row offset {compared}"
                )
            if not a:
                break
            compared += len(a)

        query_parity = {}
        for label, (dataset, prefixes) in BENCH.PREFIXES.items():
            query_parity[label] = {}
            for prefix in prefixes:
                baseline_rows = BUILDER.query_database(base, dataset, prefix)
                variant_rows = BUILDER.query_database(variant, dataset, prefix)
                baseline_tuple = [tuple(row) for row in baseline_rows]
                variant_tuple = [tuple(row) for row in variant_rows]
                matched = baseline_tuple == variant_tuple
                query_parity[label][prefix] = {
                    "exactOrderedRows": matched,
                    "resultCount": len(variant_tuple),
                }
                if not matched:
                    raise RuntimeError(
                        f"Search result changed for {label} prefix {prefix!r}"
                    )
        return {
            "allPlaceFieldsExactlyPreserved": True,
            "placeRowsCompared": compared,
            "allTestedQueriesExactOrderedParity": True,
            "queryParity": query_parity,
        }
    finally:
        base.close()
        variant.close()


def measure_representative_queries(connection: sqlite3.Connection, repetitions: int = 12) -> dict:
    """Use a small balanced probe set; exact result parity still checks every benchmark prefix."""
    probes = {
        "India": (BUILDER.INDIA_DATASET, ["pe", "peram", "7", "பு"]),
        "Worldwide": (BUILDER.WORLD_DATASET, ["pe", "lon", "tok", "東京"]),
    }
    report: dict = {}
    for label, (dataset, prefixes) in probes.items():
        report[label] = {}
        for prefix in prefixes:
            query = lambda p=prefix, d=dataset: BUILDER.query_database(connection, d, p)
            query()
            durations = []
            result_count = 0
            for _ in range(repetitions):
                started = time.perf_counter()
                rows = query()
                durations.append((time.perf_counter() - started) * 1000)
                result_count = len(rows)
            ordered = sorted(durations)
            report[label][prefix] = {
                "results": result_count,
                "repetitions": repetitions,
                "medianMs": round(sum(durations) / len(durations), 3)
                    if len(durations) % 2 else round(
                        (ordered[len(ordered)//2 - 1] + ordered[len(ordered)//2]) / 2, 3
                    ),
                "p95Ms": round(ordered[min(len(ordered)-1, int(len(ordered)*0.95))], 3),
            }
    return report


def measure_variant(name: str, path: Path, baseline_path: Path, output: Path, sample_scale: float) -> dict:
    compressed = output / f"{name}.sqlite.gz"
    gzip_bytes = BENCH.gzip_file(path, compressed)
    connection = sqlite3.connect(path)
    try:
        timings = measure_representative_queries(connection)
        query_plan = connection.execute("""
            EXPLAIN QUERY PLAN
            SELECT place_id FROM search_terms WHERE dataset=? AND term GLOB ?
        """, (BUILDER.INDIA_DATASET, "per*")).fetchall()
        plan_text = " ".join(str(row[-1]) for row in query_plan)
        if "SEARCH" not in plan_text.upper() or "PRIMARY KEY" not in plan_text.upper():
            raise RuntimeError(f"{name}: search_terms prefix lookup stopped using its primary key")
        integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
    finally:
        connection.close()
    parity = verify_exact_parity(baseline_path, path)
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
    # The builder uses this exact, deterministic output name.
    baseline_path = args.output / "field-analysis-baseline.sqlite"
    scale = (
        india_stats["fullUniqueRecords"] + world_stats["fullUniqueRecords"]
    ) / (
        india_stats["sampleUniqueRecords"] + world_stats["sampleUniqueRecords"]
    )
    base_connection = sqlite3.connect(baseline_path)
    try:
        field_report = field_statistics(base_connection)
        baseline_search_benchmarks = measure_representative_queries(base_connection)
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
            "searchBenchmarks": baseline_search_benchmarks,
            "losslessParity": {"baseline": True},
        }
    }
    for name, suffix, dictionary, derive_india in specs:
        target = args.output / f"{name}.sqlite"
        transform = transform_database(
            baseline_path, target, suffix, dictionary, derive_india
        )
        measured = measure_variant(name, target, baseline_path, args.output, scale)
        variants[name] = {**transform, **measured}

    baseline_gzip = int(variants["currentHybrid"]["gzipLevel9Bytes"])
    for name, result in variants.items():
        result["gzipBytesSavedVsCurrentHybrid"] = baseline_gzip - int(result["gzipLevel9Bytes"])
        result["gzipReductionPercentVsCurrentHybrid"] = round(
            (baseline_gzip - int(result["gzipLevel9Bytes"])) / baseline_gzip * 100, 3
        )
    report = {
        "measurementType": "10% stratified sample; separate lossless field-layout experiments; not an APK size",
        "sampleRecords": india_stats["sampleUniqueRecords"] + world_stats["sampleUniqueRecords"],
        "datasets": {"india": india_stats, "worldwide": world_stats},
        "fieldRedundancy": field_report,
        "variants": variants,
        "caution": (
            "Full-size values are linear estimates from sample GZIP/SQLite size. "
            "They are not a full database build, installed app size, or signed APK measurement. "
            "Alternative metadata layouts are benchmark-only and are not production formats."
        ),
    }
    (args.output / "field-redundancy-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("SMV HOROSCOPE PLACE FIELD REDUNDANCY / LOSSLESS LAYOUT BENCHMARK")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return report


def self_test() -> None:
    import tempfile
    india = [
        [1, "Perambalur", "Tamil Nadu", "Perambalur district", 11.23, 78.88, "Asia/Kolkata", 120000],
        [2, "Chennai", "Tamil Nadu", "Chennai district", 13.08, 80.27, "Asia/Kolkata", 7000000],
        [3, "புதியூர்", "Tamil Nadu", "Madurai district", 10.5, 78.5, "Asia/Kolkata", 500],
    ]
    world = [
        [101, "Perth", "Perth", [], "Australia", "Western Australia", -31.95, 115.86, "Australia/Perth", 2000000, "AU"],
        [102, "東京", "Tokyo", ["Tokyo"], "Japan", "Tokyo", 35.67, 139.69, "Asia/Tokyo", 13000000, "JP"],
    ]
    with tempfile.TemporaryDirectory(prefix="smv-place-field-layout-") as directory:
        output = Path(directory)
        base_result = BENCH.build_variant(
            "base", output, india, world, (1,), "hybrid"
        )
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
            parity = verify_exact_parity(base, target)
            assert parity["allPlaceFieldsExactlyPreserved"] is True
            assert parity["allTestedQueriesExactOrderedParity"] is True
            assert transform["integrityCheck"] == "ok"
        assert base_result["integrityCheck"] == "ok"
    print("PASS: all five metadata layouts retain every place field and exact ordered search results")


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
