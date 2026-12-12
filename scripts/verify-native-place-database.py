#!/usr/bin/env python3
"""Verify the compact place database actually packaged in the native HOROSCOPE APK."""

import argparse
import gzip
import hashlib
import json
import sqlite3
import statistics
import tempfile
import time
import zipfile
from pathlib import Path

ASSET = "assets/native/places/places.sqlite.gz"
MANIFEST = "assets/native/places/manifest.json"
ATTRIBUTION = "assets/native/places/ATTRIBUTION.txt"
INDIA_COUNT = 557995
WORLD_COUNT_MINIMUM = 100000
SCHEMA_VERSION = 2
PREVIOUS_V83_APK_BYTES = 43466526
PREVIOUS_PREFIX_APK_BYTES = 54304768

RETAINED_INDIA_IDS = {
    "9035086", "11205650", "6695237", "6695239", "6695240", "6695241",
    "6695470", "6695471", "13156827", "9035039", "13286464", "9035133",
    "6692790", "13546249", "6618685", "6619486", "6620387", "6639646",
    "6639651", "6691812", "6692902", "6695442", "6695472", "8335332",
    "8335335", "8335337", "8335338", "6690278", "6692809", "12519656",
    "8986756", "9035253", "9035300", "9035303", "9035305", "13156837",
    "8990035", "9035677", "9035091", "9035092", "12503657", "13546269",
    "13546270", "13546271", "13546272", "13546273", "13546274", "13645543",
    "13645544", "13645545", "13645546",
}


def normalize(value: str) -> str:
    import unicodedata
    result = []
    pending_space = False
    for char in unicodedata.normalize("NFKD", value or "").lower():
        if unicodedata.category(char).startswith("M"):
            continue
        if char.isalnum():
            if pending_space and result:
                result.append(" ")
            result.append(char)
            pending_space = False
        else:
            pending_space = True
    return "".join(result).strip()


def search(connection: sqlite3.Connection, dataset: int, query: str, limit: int = 35):
    term = normalize(query)
    if not term:
        return []
    display_name = "(p.name || p.display_suffix)"
    country_code = "CASE WHEN p.dataset=0 THEN 'IN' ELSE cc.value END"
    metadata_joins = """
        JOIN timezone_dictionary tz ON tz.id=p.timezone_id
        LEFT JOIN country_dictionary cc ON cc.id=p.country_id
    """
    if len(term) <= 1:
        sql = f"""
            SELECT p.id,p.name,{display_name},q.score
            FROM quick_suggestions q
            CROSS JOIN places p ON p.dataset=q.dataset AND p.id=q.place_id
            {metadata_joins}
            WHERE q.dataset=? AND q.prefix=?
            ORDER BY q.rank LIMIT ?
        """
        return connection.execute(sql, (dataset, term, limit)).fetchall()
    if term[0].isdigit():
        order = (
            "CAST(p.name AS INTEGER) ASC, p.name COLLATE NOCASE ASC, "
            f"{display_name} COLLATE NOCASE ASC"
        )
    else:
        order = (
            "MIN(t.score) ASC, p.population DESC, "
            f"{display_name} COLLATE NOCASE ASC"
        )
    sql = f"""
        SELECT p.id,p.name,{display_name},MIN(t.score)
        FROM search_terms t
        CROSS JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id
        {metadata_joins}
        WHERE t.dataset=? AND t.term GLOB ?
        GROUP BY p.id
        ORDER BY {order}
        LIMIT ?
    """
    return connection.execute(sql, (dataset, term + "*", limit)).fetchall()


def verify_metadata_dictionaries(connection: sqlite3.Connection) -> None:
    timezone_count = connection.execute(
        "SELECT COUNT(*) FROM timezone_dictionary"
    ).fetchone()[0]
    country_count = connection.execute(
        "SELECT COUNT(*) FROM country_dictionary"
    ).fetchone()[0]
    require(timezone_count > 0, "Timezone dictionary is empty")
    require(country_count > 0, "Worldwide country dictionary is empty")

    missing_timezones = connection.execute("""
        SELECT COUNT(*) FROM places p
        LEFT JOIN timezone_dictionary tz ON tz.id=p.timezone_id
        WHERE tz.id IS NULL
    """).fetchone()[0]
    missing_world_countries = connection.execute("""
        SELECT COUNT(*) FROM places p
        LEFT JOIN country_dictionary cc ON cc.id=p.country_id
        WHERE p.dataset=1 AND cc.id IS NULL
    """).fetchone()[0]
    india_country_ids = connection.execute("""
        SELECT COUNT(*) FROM places
        WHERE dataset=0 AND country_id IS NOT NULL
    """).fetchone()[0]
    require(missing_timezones == 0,
            f"{missing_timezones} place rows have no valid timezone dictionary entry")
    require(missing_world_countries == 0,
            f"{missing_world_countries} Worldwide rows have no country dictionary entry")
    require(india_country_ids == 0,
            "India country code should be derived as IN instead of stored per place")


def require(condition: bool, message: str):
    if not condition:
        raise AssertionError(message)


def verify_cached_assets(asset_dir: Path):
    """Validate a cached build output before Gradle skips the expensive source rebuild."""
    compressed_path = asset_dir / "places.sqlite.gz"
    manifest_path = asset_dir / "manifest.json"
    attribution_path = asset_dir / "ATTRIBUTION.txt"
    require(compressed_path.is_file(), f"Cached compact database is missing: {compressed_path}")
    require(manifest_path.is_file(), f"Cached compact database manifest is missing: {manifest_path}")
    require(attribution_path.is_file(), f"Cached GeoNames attribution is missing: {attribution_path}")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    require(manifest.get("schemaVersion") == SCHEMA_VERSION, "Cached database schema version is unsupported")
    world_count = int(manifest.get("records", {}).get("worldwide", 0))
    require(manifest.get("records", {}).get("india") == INDIA_COUNT,
            "Cached database does not declare all 557,995 India records")
    require(world_count >= WORLD_COUNT_MINIMUM, "Cached Worldwide dataset is incomplete")
    require(manifest.get("source", {}).get("worldwideLicense") == "CC BY 4.0",
            "Cached Worldwide GeoNames licence metadata is missing")
    require(manifest.get("metadataCompression", {}).get("layout")
            == "physical-table-display-suffix-timezone-country-dictionaries",
            "Cached database does not use the selected compact physical metadata layout")

    digest = hashlib.sha256()
    with compressed_path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    require(manifest.get("databaseId") == digest.hexdigest()[:16],
            "Cached database fingerprint does not match its compressed SQLite payload")

    with tempfile.TemporaryDirectory(prefix="smv-cached-place-db-") as directory:
        db_path = Path(directory) / "places.sqlite"
        with gzip.open(compressed_path, "rb") as source, db_path.open("wb") as target:
            while True:
                block = source.read(1024 * 1024)
                if not block:
                    break
                target.write(block)
        require(db_path.stat().st_size == int(manifest.get("rawDatabaseBytes", 0)),
                "Cached SQLite byte count differs from its manifest")

        connection = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
        try:
            require(connection.execute("PRAGMA user_version").fetchone()[0] == SCHEMA_VERSION,
                    "Cached SQLite schema version mismatch")
            require(connection.execute("PRAGMA integrity_check").fetchone()[0] == "ok",
                    "Cached SQLite integrity_check failed")
            india_count = connection.execute(
                "SELECT COUNT(*) FROM places WHERE dataset=0"
            ).fetchone()[0]
            worldwide_count = connection.execute(
                "SELECT COUNT(*) FROM places WHERE dataset=1"
            ).fetchone()[0]
            require(india_count == INDIA_COUNT,
                    f"Cached India row count is {india_count}; expected {INDIA_COUNT}")
            require(worldwide_count == world_count,
                    f"Cached Worldwide row count is {worldwide_count}; expected {world_count}")

            verify_metadata_dictionaries(connection)

            retained_count = connection.execute(
                "SELECT COUNT(*) FROM places WHERE dataset=0 AND id IN (" +
                ",".join("?" for _ in RETAINED_INDIA_IDS) + ")",
                tuple(int(item) for item in sorted(RETAINED_INDIA_IDS)),
            ).fetchone()[0]
            require(retained_count == 51,
                    f"Cached database retained only {retained_count}/51 reviewed India places")

            missing_ids = connection.execute("""
                SELECT COUNT(*) FROM places p
                WHERE NOT EXISTS (
                    SELECT 1 FROM search_terms t
                    WHERE t.dataset=p.dataset AND t.place_id=p.id
                )
            """).fetchone()[0]
            require(missing_ids == 0, f"Cached database has {missing_ids} places without searchable terms")

            for dataset, query, label in (
                (0, "p", "India quick search"),
                (0, "peram", "India Perambalur search"),
                (0, "7", "India numeric search"),
                (1, "per", "Worldwide Perth search"),
                (1, "tok", "Worldwide ASCII alias search"),
                (1, "東京", "Worldwide non-Latin search"),
            ):
                rows = search(connection, dataset, query)
                require(isinstance(rows, list), label + " returned invalid data")
            require(any("Perambalur" in row[2] for row in search(connection, 0, "peram")),
                    "Cached India prefix index does not return Perambalur")
            require(any("Perth" in row[2] for row in search(connection, 1, "per")),
                    "Cached Worldwide prefix index does not return Perth")
            require(any("7LC" in row[2] for row in search(connection, 0, "7")),
                    "Cached numeric search does not return 7LC")
            require(any("東京" in row[2] for row in search(connection, 1, "東京")),
                    "Cached Unicode search does not return 東京")
        finally:
            connection.close()

    print(
        "PASS: cached compact database verified: "
        f"{india_count:,} India + {worldwide_count:,} Worldwide records; "
        "all 51 reviewed India places retained; all places searchable."
    )


def verify_apk(apk: Path):
    require(apk.is_file(), f"HOROSCOPE APK missing: {apk}")
    with zipfile.ZipFile(apk) as archive:
        names = set(archive.namelist())
        require(ASSET in names, "Compact SQLite place database is missing from APK")
        require(MANIFEST in names, "Compact SQLite place manifest is missing from APK")
        require(ATTRIBUTION in names, "GeoNames attribution is missing from APK")
        require(not any(name.startswith("assets/native/places/prefix/") for name in names),
                "Old duplicated A-Z prefix assets are still packaged")
        require(not any(name.startswith("assets/native/places/india/") for name in names),
                "Large India source JSON shards are still packaged")
        require(not any(name.startswith("assets/native/places/worldwide/") for name in names),
                "Large Worldwide source JSON shards are still packaged")
        compressed_asset = archive.read(ASSET)
        manifest = json.loads(archive.read(MANIFEST))

    require(manifest.get("schemaVersion") == SCHEMA_VERSION, "Unsupported place database schema version")
    database_id = hashlib.sha256(compressed_asset).hexdigest()[:16]
    require(manifest.get("databaseId") == database_id,
            "Place database fingerprint does not match the packaged SQLite asset")
    require(manifest.get("records", {}).get("india") == INDIA_COUNT,
            "Compact database manifest does not declare all India records")
    world_count = int(manifest.get("records", {}).get("worldwide", 0))
    require(world_count >= WORLD_COUNT_MINIMUM, "Worldwide place database is incomplete")
    require(manifest.get("source", {}).get("worldwideLicense") == "CC BY 4.0",
            "Worldwide GeoNames licence metadata is missing")
    require(manifest.get("metadataCompression", {}).get("layout")
            == "physical-table-display-suffix-timezone-country-dictionaries",
            "APK database does not use the selected compact physical metadata layout")

    extraction_started = time.perf_counter()
    with tempfile.TemporaryDirectory(prefix="smv-apk-place-db-") as directory:
        db_path = Path(directory) / "places.sqlite"
        db_path.write_bytes(gzip.decompress(compressed_asset))
        extraction_ms = (time.perf_counter() - extraction_started) * 1000
        require(db_path.stat().st_size == int(manifest.get("rawDatabaseBytes", 0)),
                "Inflated SQLite size differs from the build manifest")
        connection = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
        try:
            require(connection.execute("PRAGMA user_version").fetchone()[0] == SCHEMA_VERSION,
                    "SQLite schema user_version mismatch")
            require(connection.execute("PRAGMA integrity_check").fetchone()[0] == "ok",
                    "SQLite integrity_check did not return ok")
            india_count = connection.execute(
                "SELECT COUNT(*) FROM places WHERE dataset=0"
            ).fetchone()[0]
            worldwide_count = connection.execute(
                "SELECT COUNT(*) FROM places WHERE dataset=1"
            ).fetchone()[0]
            require(india_count == INDIA_COUNT,
                    f"India records packaged: {india_count}; expected {INDIA_COUNT}")
            require(worldwide_count == world_count,
                    f"Worldwide records packaged: {worldwide_count}; expected {world_count}")

            verify_metadata_dictionaries(connection)

            query_plan = connection.execute("""
                EXPLAIN QUERY PLAN
                SELECT p.id
                FROM search_terms t
                CROSS JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id
                JOIN timezone_dictionary tz ON tz.id=p.timezone_id
                LEFT JOIN country_dictionary cc ON cc.id=p.country_id
                WHERE t.dataset=? AND t.term GLOB ?
                GROUP BY p.id ORDER BY MIN(t.score) LIMIT 35
            """, (0, "per*")).fetchall()
            plan_text = " ".join(str(row[-1]) for row in query_plan).upper()
            require("SEARCH T USING PRIMARY KEY" in plan_text
                    and "SEARCH P USING PRIMARY KEY" in plan_text,
                    "Two-plus-character prefix lookup is not using the search_terms and places primary keys")

            missing_ids = connection.execute("""
                SELECT COUNT(*) FROM places p
                WHERE NOT EXISTS (
                    SELECT 1 FROM search_terms t
                    WHERE t.dataset=p.dataset AND t.place_id=p.id
                )
            """).fetchone()[0]
            require(missing_ids == 0, f"{missing_ids} locations have no searchable term")

            retained_count = connection.execute(
                "SELECT COUNT(*) FROM places WHERE dataset=0 AND id IN (" +
                ",".join("?" for _ in RETAINED_INDIA_IDS) + ")",
                tuple(int(item) for item in sorted(RETAINED_INDIA_IDS)),
            ).fetchone()[0]
            require(retained_count == 51,
                    f"Only {retained_count}/51 specified India places were retained")

            required_queries = [
                (0, "p", "quick India first-letter search"),
                (0, "pe", "indexed India two-letter search"),
                (0, "per", "India full-prefix search"),
                (0, "peram", "India long-prefix search"),
                (0, "7", "India numeric fallback search"),
                (1, "p", "Worldwide first-letter search"),
                (1, "pe", "indexed Worldwide two-letter search"),
                (1, "per", "Worldwide full-prefix search"),
                (1, "tok", "Worldwide ASCII alias search"),
                (1, "東京", "Worldwide non-Latin search"),
            ]
            for dataset, query, label in required_queries:
                rows = search(connection, dataset, query)
                require(isinstance(rows, list), label + " returned an invalid result")
            require(any("Perambalur" in row[2] for row in search(connection, 0, "peram")),
                    "Perambalur is not returned by the India prefix search")
            require(any("Perth" in row[2] for row in search(connection, 1, "per")),
                    "Perth is not returned by the Worldwide prefix search")
            require(any("7LC" in row[2] for row in search(connection, 0, "7")),
                    "Digit-led India place 7LC is not returned")
            require(any("東京" in row[2] for row in search(connection, 1, "東京")),
                    "Non-Latin Worldwide place 東京 is not returned")

            samples = {
                "India": (0, ["p", "pe", "per", "peram", "7"]),
                "Worldwide": (1, ["p", "pe", "per", "tok", "東京"]),
            }
            timings = {}
            for label, (dataset, prefixes) in samples.items():
                timings[label] = {}
                for prefix in prefixes:
                    values = []
                    for _ in range(20):
                        started = time.perf_counter()
                        search(connection, dataset, prefix)
                        values.append((time.perf_counter() - started) * 1000)
                    ordered = sorted(values)
                    timings[label][prefix] = {
                        "medianMs": round(statistics.median(values), 3),
                        "p95Ms": round(ordered[18], 3),
                    }
        finally:
            connection.close()

    apk_bytes = apk.stat().st_size
    raw_db_bytes = int(manifest.get("rawDatabaseBytes", 0))
    compressed_db_bytes = len(compressed_asset)
    print(
        "PASS: compact APK database contains "
        f"{india_count:,} India + {worldwide_count:,} Worldwide places; "
        f"all 51 retained India IDs present; no location rows missing search terms."
    )
    print(
        "COMPACT DATABASE SIZE: "
        f"SQLite {raw_db_bytes:,} bytes; gzip asset {compressed_db_bytes:,} bytes; "
        f"first extraction {extraction_ms:.1f} ms; APK {apk_bytes:,} bytes."
    )
    print(
        "SIZE COMPARISON: "
        f"previous v8.3 baseline {PREVIOUS_V83_APK_BYTES:,} bytes; "
        f"previous prefix APK {PREVIOUS_PREFIX_APK_BYTES:,} bytes; "
        f"compact APK delta vs baseline {apk_bytes - PREVIOUS_V83_APK_BYTES:+,} bytes; "
        f"delta vs prefix APK {apk_bytes - PREVIOUS_PREFIX_APK_BYTES:+,} bytes."
    )
    print("ON-DISK SQLITE SEARCH BENCHMARK: " + json.dumps(timings, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser()
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--apk", type=Path)
    target.add_argument("--assets-dir", type=Path,
                        help="Validate a generated native/places directory before reusing its CI cache")
    args = parser.parse_args()
    if args.apk:
        verify_apk(args.apk)
    else:
        verify_cached_assets(args.assets_dir)


if __name__ == "__main__":
    main()
