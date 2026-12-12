#!/usr/bin/env python3
"""Build one compact, indexed SQLite database for native India + worldwide place search."""

from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import os
import sqlite3
import statistics
import tempfile
import time
from pathlib import Path

SCHEMA_VERSION = 1  # Intermediate build schema used by the benchmark variants.
COMPACT_SCHEMA_VERSION = 2
INDIA_DATASET = 0
WORLD_DATASET = 1
MAX_RESULTS = 35
BATCH_SIZE = 5000


def normalize_name(value: object) -> str:
    import unicodedata
    decomposed = unicodedata.normalize("NFKD", str(value or "")).lower()
    out: list[str] = []
    pending_space = False
    for char in decomposed:
        category = unicodedata.category(char)
        if category.startswith("M"):
            continue
        if char.isalnum():
            if pending_space and out:
                out.append(" ")
            out.append(char)
            pending_space = False
        else:
            pending_space = True
    return "".join(out).strip()


def join_unique(*values: object) -> str:
    seen: set[str] = set()
    result: list[str] = []
    for raw in values:
        value = str(raw or "").strip()
        key = value.casefold()
        if value and key not in seen:
            seen.add(key)
            result.append(value)
    return ", ".join(result)


def clean_admin(value: object) -> str:
    import re
    text = str(value or "").strip()
    text = re.sub(r"^(?:State of|Union Territory of)\s+", "", text, flags=re.I)
    text = re.sub(r"\s+district$", "", text, flags=re.I)
    return text.strip()


def make_terms(primary: str, ascii_name: str, aliases: list[str], dataset: int) -> dict[str, int]:
    terms: dict[str, int] = {}

    def add(raw: object, score: int) -> None:
        term = normalize_name(raw)
        if term and (term not in terms or score < terms[term]):
            terms[term] = score

    add(primary, 0)
    if dataset == WORLD_DATASET:
        add(ascii_name, 1)
    for alias in aliases:
        add(alias, 2)
    return terms


def leading_number(value: str) -> int:
    digits: list[str] = []
    for char in value:
        if "0" <= char <= "9":
            digits.append(char)
        else:
            break
    try:
        return int("".join(digits)) if digits else 2**63 - 1
    except ValueError:
        return 2**63 - 1


def quick_sort_key(entry: tuple) -> tuple:
    score, population, display_name, term, name, place_id = entry
    # A digit-leading prefix has a deliberate 0-9 natural ordering.
    if term and term[0].isdigit():
        return (score, leading_number(name), name.casefold(), display_name.casefold(), term, place_id)
    return (score, -population, display_name.casefold(), term, place_id)


class QuickSuggestionBuckets(dict):
    """Top-35 buckets with a cached worst key to avoid rescanning every bucket."""

    def __init__(self) -> None:
        super().__init__()
        self.worst_keys: dict[tuple[int, str], tuple] = {}


def add_quick_candidate(
    buckets: dict[tuple[int, str], dict[int, tuple]],
    dataset: int,
    prefix: str,
    place_id: int,
    candidate: tuple,
) -> None:
    key = (dataset, prefix)
    bucket = buckets.setdefault(key, {})
    previous = bucket.get(place_id)

    # Production uses this optimized subclass. Once a bucket is full, most
    # candidates are worse than its cached worst row; reject them in O(1)
    # instead of recalculating max() across 35 candidates for every place.
    if isinstance(buckets, QuickSuggestionBuckets):
        candidate_key = quick_sort_key(candidate)
        if previous is not None:
            previous_key = quick_sort_key(previous)
            if candidate_key >= previous_key:
                return
            bucket[place_id] = candidate
            if buckets.worst_keys.get(key) == previous_key:
                worst_id = max(bucket, key=lambda item: quick_sort_key(bucket[item]))
                buckets.worst_keys[key] = quick_sort_key(bucket[worst_id])
            return

        if len(bucket) < MAX_RESULTS:
            bucket[place_id] = candidate
            if len(bucket) == MAX_RESULTS:
                worst_id = max(bucket, key=lambda item: quick_sort_key(bucket[item]))
                buckets.worst_keys[key] = quick_sort_key(bucket[worst_id])
            return

        worst_key = buckets.worst_keys.get(key)
        if worst_key is None:
            worst_id = max(bucket, key=lambda item: quick_sort_key(bucket[item]))
            worst_key = quick_sort_key(bucket[worst_id])
            buckets.worst_keys[key] = worst_key
        if candidate_key >= worst_key:
            return

        bucket[place_id] = candidate
        worst_id = max(bucket, key=lambda item: quick_sort_key(bucket[item]))
        del bucket[worst_id]
        remaining_worst_id = max(bucket, key=lambda item: quick_sort_key(bucket[item]))
        buckets.worst_keys[key] = quick_sort_key(bucket[remaining_worst_id])
        return

    # Keep the original reference implementation for self-tests/benchmarks.
    if previous is None or quick_sort_key(candidate) < quick_sort_key(previous):
        bucket[place_id] = candidate
    if len(bucket) > MAX_RESULTS:
        worst_id = max(bucket, key=lambda item: quick_sort_key(bucket[item]))
        del bucket[worst_id]


def create_schema(connection: sqlite3.Connection) -> None:
    connection.executescript("""
        PRAGMA page_size=4096;
        PRAGMA journal_mode=OFF;
        PRAGMA synchronous=OFF;
        PRAGMA temp_store=MEMORY;
        PRAGMA foreign_keys=OFF;

        CREATE TABLE places (
            dataset INTEGER NOT NULL,
            id INTEGER NOT NULL,
            name TEXT NOT NULL,
            display_name TEXT NOT NULL,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            timezone TEXT NOT NULL,
            population INTEGER NOT NULL,
            country_code TEXT NOT NULL,
            PRIMARY KEY (dataset, id)
        ) WITHOUT ROWID;

        CREATE TABLE search_terms (
            dataset INTEGER NOT NULL,
            term TEXT NOT NULL COLLATE BINARY,
            place_id INTEGER NOT NULL,
            score INTEGER NOT NULL,
            PRIMARY KEY (dataset, term, place_id)
        ) WITHOUT ROWID;

        CREATE TABLE quick_suggestions (
            dataset INTEGER NOT NULL,
            prefix TEXT NOT NULL COLLATE BINARY,
            rank INTEGER NOT NULL,
            place_id INTEGER NOT NULL,
            score INTEGER NOT NULL,
            PRIMARY KEY (dataset, prefix, rank)
        ) WITHOUT ROWID;

        CREATE TABLE database_info (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        ) WITHOUT ROWID;
    """)
    connection.execute(f"PRAGMA user_version={SCHEMA_VERSION}")


def insert_dataset(
    connection: sqlite3.Connection,
    dataset: int,
    rows,
    expected_count: int,
    quick_buckets: dict[tuple[int, str], dict[int, tuple]] | None,
    quick_prefix_lengths: tuple[int, ...] = (1,),
) -> dict:
    seen: set[int] = set()
    place_batch: list[tuple] = []
    term_batch: list[tuple] = []
    total_terms = 0
    non_latin_or_numeric = 0
    now = time.perf_counter()
    dataset_label = "India" if dataset == INDIA_DATASET else "Worldwide"
    print(f"[place-db] Starting {dataset_label}: {expected_count:,} unique records expected.", flush=True)

    for row_number, row in enumerate(rows, start=1):
        if dataset == INDIA_DATASET:
            if not isinstance(row, list) or len(row) < 8:
                raise ValueError(f"Invalid India source row #{row_number}")
            raw_id, name, state, district = row[0], str(row[1] or "").strip(), row[2], row[3]
            latitude, longitude, timezone, population = row[4], row[5], row[6], row[7]
            aliases = row[8] if len(row) > 8 and isinstance(row[8], list) else []
            ascii_name = ""
            display_name = join_unique(name, clean_admin(district), clean_admin(state), "India")
            country_code = "IN"
        else:
            if not isinstance(row, list) or len(row) < 11 or str(row[10]) == "IN":
                raise ValueError(f"Invalid or India row in Worldwide source row #{row_number}")
            raw_id, name, ascii_name = row[0], str(row[1] or "").strip(), str(row[2] or "").strip()
            aliases = row[3] if isinstance(row[3], list) else []
            display_name = join_unique(name, row[5], row[4])
            latitude, longitude, timezone, population, country_code = (
                row[6], row[7], row[8], row[9], str(row[10] or "")
            )

        try:
            place_id = int(str(raw_id))
            lat = float(latitude)
            lon = float(longitude)
            population_value = max(0, int(population or 0))
        except (TypeError, ValueError) as error:
            raise ValueError(f"Invalid numeric field in dataset {dataset}, source row #{row_number}") from error

        if place_id <= 0 or place_id in seen:
            continue
        if not name or not display_name or not str(timezone or "").strip():
            raise ValueError(f"Place {place_id} is missing a name, display name, or IANA timezone")
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError(f"Place {place_id} has invalid coordinates")

        seen.add(place_id)
        if len(seen) % 25000 == 0:
            print(
                f"[place-db] {dataset_label}: {len(seen):,}/{expected_count:,} unique records read.",
                flush=True,
            )
        timezone_value = str(timezone).strip()
        place_batch.append((
            dataset, place_id, name, display_name, lat, lon,
            timezone_value, population_value, country_code
        ))

        terms = make_terms(name, ascii_name, [str(alias) for alias in aliases], dataset)
        if not terms:
            raise ValueError(f"Place {place_id} has no searchable name or alias")
        primary_term = normalize_name(name)
        if not primary_term[:1].isascii() or not primary_term[:1].isalpha():
            non_latin_or_numeric += 1

        # A place can have several aliases beginning with the same character.
        # Collapse them to its best candidate before touching the top-35 bucket.
        quick_candidates: dict[tuple[int, str], tuple] = {}
        for term, score in terms.items():
            term_batch.append((dataset, term, place_id, score))
            if quick_buckets is not None:
                candidate = (score, population_value, display_name, term, name, place_id)
                candidate_key = quick_sort_key(candidate)
                for prefix_length in quick_prefix_lengths:
                    if len(term) >= prefix_length:
                        quick_key = (prefix_length, term[:prefix_length])
                        previous_candidate = quick_candidates.get(quick_key)
                        if previous_candidate is None or candidate_key < quick_sort_key(previous_candidate):
                            quick_candidates[quick_key] = candidate

        if quick_buckets is not None:
            for (_, prefix), candidate in quick_candidates.items():
                add_quick_candidate(quick_buckets, dataset, prefix, place_id, candidate)

        if len(place_batch) >= BATCH_SIZE:
            connection.executemany(
                "INSERT INTO places VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", place_batch
            )
            place_batch.clear()
        if len(term_batch) >= BATCH_SIZE:
            connection.executemany(
                "INSERT OR IGNORE INTO search_terms VALUES (?, ?, ?, ?)", term_batch
            )
            total_terms += len(term_batch)
            term_batch.clear()

    if place_batch:
        connection.executemany("INSERT INTO places VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", place_batch)
    if term_batch:
        connection.executemany("INSERT OR IGNORE INTO search_terms VALUES (?, ?, ?, ?)", term_batch)
        total_terms += len(term_batch)

    if len(seen) != expected_count:
        raise ValueError(
            f"Dataset {dataset} unique source IDs: {len(seen)}; expected {expected_count}"
        )

    elapsed = time.perf_counter() - now
    print(
        f"[place-db] Finished {dataset_label}: {len(seen):,} unique records, "
        f"{total_terms:,} search terms flushed, {elapsed:.1f}s.",
        flush=True,
    )
    return {
        "sourceUniqueRecords": len(seen),
        "sourceSearchTerms": total_terms,
        "nonLatinOrNumericPrimaryNames": non_latin_or_numeric,
        "sourceReadSeconds": round(elapsed, 3),
    }


def load_india_rows(india_root: Path):
    manifest_path = india_root.parent / "india-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("records") != 557995 or len(manifest.get("shards", {})) != 28:
        raise ValueError("India source must retain all 557,995 records across 28 canonical shards")

    def iterator():
        seen: set[str] = set()
        for shard_key, metadata in manifest["shards"].items():
            shard_path = india_root / metadata["file"]
            rows = json.loads(shard_path.read_text(encoding="utf-8"))
            if not isinstance(rows, list) or len(rows) != metadata["records"]:
                raise ValueError(f"India shard count mismatch: {shard_key}")
            for row in rows:
                place_id = str(row[0]) if isinstance(row, list) and row else ""
                if place_id and place_id not in seen:
                    seen.add(place_id)
                    yield row
        if len(seen) != 557995:
            raise ValueError(f"India source contains {len(seen)} unique IDs, expected 557,995")

    return iterator()


def load_world_rows(world_root: Path):
    manifest = json.loads((world_root / "manifest.json").read_text(encoding="utf-8"))
    if (
        int(manifest.get("records", 0)) < 100000
        or manifest.get("license") != "CC BY 4.0"
        or "IN" not in manifest.get("excludedCountryCodes", [])
    ):
        raise ValueError("Worldwide GeoNames manifest is incomplete or has invalid licence/exclusions")

    def iterator():
        seen: set[str] = set()
        for shard_key, metadata in manifest.get("shards", {}).items():
            shard_path = world_root / metadata["file"]
            rows = json.loads(shard_path.read_text(encoding="utf-8"))
            if not isinstance(rows, list) or len(rows) != metadata["records"]:
                raise ValueError(f"Worldwide source shard count mismatch: {shard_key}")
            for row in rows:
                if not isinstance(row, list) or len(row) < 11 or str(row[10]) == "IN":
                    raise ValueError(f"Invalid or India row in Worldwide shard {shard_key}")
                place_id = str(row[0])
                if place_id and place_id not in seen:
                    seen.add(place_id)
                    yield row
        if len(seen) != int(manifest["records"]):
            raise ValueError(
                f"Worldwide source contains {len(seen)} unique IDs, expected {manifest['records']}"
            )

    return iterator(), manifest


def write_quick_suggestions(
    connection: sqlite3.Connection,
    buckets: dict[tuple[int, str], dict[int, tuple]],
) -> int:
    batch: list[tuple] = []
    for (dataset, prefix), entries in buckets.items():
        ordered = sorted(entries.values(), key=quick_sort_key)
        for rank, entry in enumerate(ordered):
            batch.append((dataset, prefix, rank, entry[5], entry[0]))
    if batch:
        connection.executemany(
            "INSERT INTO quick_suggestions VALUES (?, ?, ?, ?, ?)", batch
        )
    return len(batch)


def query_quick_suggestions(
    connection: sqlite3.Connection, dataset: int, prefix: str, limit: int = MAX_RESULTS
) -> list[tuple]:
    normalized = normalize_name(prefix)
    if not normalized:
        return []
    return connection.execute("""
        SELECT p.id, p.name, p.display_name, p.latitude, p.longitude,
               p.timezone, p.population, p.country_code, q.score
        FROM quick_suggestions q
        JOIN places p ON p.dataset=q.dataset AND p.id=q.place_id
        WHERE q.dataset=? AND q.prefix=?
        ORDER BY q.rank
        LIMIT ?
    """, (dataset, normalized, limit)).fetchall()


def query_indexed_prefix(
    connection: sqlite3.Connection, dataset: int, prefix: str, limit: int = MAX_RESULTS
) -> list[tuple]:
    normalized = normalize_name(prefix)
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


def query_database(
    connection: sqlite3.Connection, dataset: int, prefix: str, limit: int = MAX_RESULTS
) -> list[tuple]:
    normalized = normalize_name(prefix)
    if not normalized:
        return []
    # Keep the small first-letter shortlist for instant typing. From the
    # second codepoint onwards, use the indexed full-prefix table.
    if len(normalized) <= 1:
        return query_quick_suggestions(connection, dataset, normalized, limit)
    return query_indexed_prefix(connection, dataset, normalized, limit)

def compact_place_metadata_layout(connection: sqlite3.Connection) -> dict:
    """Replace repeated display/timezone/country strings with lossless compact fields.

    The final APK stores real tables, not SQL views, so prefix lookups continue to
    use the primary-key search_terms index before joining the compact place row.
    India country code is derived as the invariant "IN"; worldwide country codes
    and all IANA timezone strings are stored once in small dictionaries.
    """
    before = int(connection.execute("SELECT COUNT(*) FROM places").fetchone()[0])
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
        INSERT INTO country_dictionary(value)
        SELECT DISTINCT country_code FROM places
        WHERE dataset=1 ORDER BY country_code;

        CREATE TABLE compact_places (
            dataset INTEGER NOT NULL,
            id INTEGER NOT NULL,
            name TEXT NOT NULL,
            display_suffix TEXT NOT NULL,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            timezone_id INTEGER NOT NULL,
            population INTEGER NOT NULL,
            country_id INTEGER,
            PRIMARY KEY (dataset,id)
        ) WITHOUT ROWID;

        INSERT INTO compact_places
        SELECT p.dataset,p.id,p.name,
               CASE WHEN substr(p.display_name,1,length(p.name))=p.name
                    THEN substr(p.display_name,length(p.name)+1)
                    ELSE p.display_name END,
               p.latitude,p.longitude,tz.id,p.population,
               CASE WHEN p.dataset=0 THEN NULL ELSE cc.id END
        FROM places p
        JOIN timezone_dictionary tz ON tz.value=p.timezone
        LEFT JOIN country_dictionary cc ON cc.value=p.country_code;
        DROP TABLE places;
        ALTER TABLE compact_places RENAME TO places;
    """)
    after = int(connection.execute("SELECT COUNT(*) FROM places").fetchone()[0])
    if after != before:
        raise ValueError(f"Metadata compaction changed place count: {before} -> {after}")
    missing_timezone = int(connection.execute("""
        SELECT COUNT(*) FROM places p
        LEFT JOIN timezone_dictionary tz ON tz.id=p.timezone_id
        WHERE tz.id IS NULL
    """).fetchone()[0])
    missing_country = int(connection.execute("""
        SELECT COUNT(*) FROM places p
        LEFT JOIN country_dictionary cc ON cc.id=p.country_id
        WHERE p.dataset=1 AND cc.id IS NULL
    """).fetchone()[0])
    india_country_ids = int(connection.execute(
        "SELECT COUNT(*) FROM places WHERE dataset=0 AND country_id IS NOT NULL"
    ).fetchone()[0])
    if missing_timezone or missing_country or india_country_ids:
        raise ValueError(
            "Metadata dictionary compaction has unresolved values: "
            f"timezones={missing_timezone}, worldwide countries={missing_country}, "
            f"India country IDs={india_country_ids}"
        )
    timezone_count = int(connection.execute(
        "SELECT COUNT(*) FROM timezone_dictionary"
    ).fetchone()[0])
    country_count = int(connection.execute(
        "SELECT COUNT(*) FROM country_dictionary"
    ).fetchone()[0])
    connection.execute(f"PRAGMA user_version={COMPACT_SCHEMA_VERSION}")
    connection.execute("ANALYZE")
    # The sample-size benchmark vacuums after dropping the wide staging table.
    # Reclaim those freed pages before GZIP so the production asset follows the
    # same measured physical layout instead of retaining the old row payloads.
    connection.commit()
    print("[place-db] VACUUM started: reclaiming the dropped wide-table pages.", flush=True)
    vacuum_started = time.perf_counter()
    connection.execute("VACUUM")
    connection.commit()
    print(
        f"[place-db] VACUUM completed in {time.perf_counter() - vacuum_started:.1f}s.",
        flush=True,
    )
    return {
        "layout": "physical-table-display-suffix-timezone-country-dictionaries",
        "placeRowsPreserved": after,
        "timezoneDictionaryEntries": timezone_count,
        "worldwideCountryDictionaryEntries": country_count,
        "indiaCountryCode": "IN (derived; not repeated per row)",
        "displayName": "name + lossless display_suffix",
        "missingTimezoneLinks": missing_timezone,
        "missingWorldwideCountryLinks": missing_country,
    }


def query_compact_quick_suggestions(
    connection: sqlite3.Connection, dataset: int, prefix: str, limit: int = MAX_RESULTS
) -> list[tuple]:
    normalized = normalize_name(prefix)
    if not normalized:
        return []
    display_name = "(p.name || p.display_suffix)"
    country_code = "CASE WHEN p.dataset=0 THEN 'IN' ELSE cc.value END"
    return connection.execute(f"""
        SELECT p.id,p.name,{display_name},p.latitude,p.longitude,
               tz.value,p.population,{country_code},q.score
        FROM quick_suggestions q
        CROSS JOIN places p ON p.dataset=q.dataset AND p.id=q.place_id
        JOIN timezone_dictionary tz ON tz.id=p.timezone_id
        LEFT JOIN country_dictionary cc ON cc.id=p.country_id
        WHERE q.dataset=? AND q.prefix=?
        ORDER BY q.rank
        LIMIT ?
    """, (dataset, normalized, limit)).fetchall()


def query_compact_indexed_prefix(
    connection: sqlite3.Connection, dataset: int, prefix: str, limit: int = MAX_RESULTS
) -> list[tuple]:
    normalized = normalize_name(prefix)
    if not normalized:
        return []
    display_name = "(p.name || p.display_suffix)"
    country_code = "CASE WHEN p.dataset=0 THEN 'IN' ELSE cc.value END"
    if normalized[0].isdigit():
        order = (
            "CAST(p.name AS INTEGER) ASC, p.name COLLATE NOCASE ASC, "
            f"{display_name} COLLATE NOCASE ASC"
        )
    else:
        order = (
            "MIN(t.score) ASC, p.population DESC, "
            f"{display_name} COLLATE NOCASE ASC"
        )
    return connection.execute(f"""
        SELECT p.id,p.name,{display_name},p.latitude,p.longitude,
               tz.value,p.population,{country_code},MIN(t.score) AS match_score
        FROM search_terms t
        CROSS JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id
        JOIN timezone_dictionary tz ON tz.id=p.timezone_id
        LEFT JOIN country_dictionary cc ON cc.id=p.country_id
        WHERE t.dataset=? AND t.term GLOB ?
        GROUP BY p.id
        ORDER BY {order}
        LIMIT ?
    """, (dataset, normalized + "*", limit)).fetchall()


def query_compact_database(
    connection: sqlite3.Connection, dataset: int, prefix: str, limit: int = MAX_RESULTS
) -> list[tuple]:
    normalized = normalize_name(prefix)
    if not normalized:
        return []
    if len(normalized) <= 1:
        return query_compact_quick_suggestions(connection, dataset, normalized, limit)
    return query_compact_indexed_prefix(connection, dataset, normalized, limit)


def run_compact_benchmarks(connection: sqlite3.Connection) -> dict:
    samples = {
        "India": (INDIA_DATASET, ["p", "pe", "per", "pera", "peram", "ch", "7", "பு"]),
        "Worldwide": (WORLD_DATASET, ["p", "pe", "per", "lon", "tok", "7", "東京"]),
    }
    report: dict[str, dict] = {}
    for label, (dataset, prefixes) in samples.items():
        timings: dict[str, dict] = {}
        for prefix in prefixes:
            durations = []
            for _ in range(15):
                started = time.perf_counter()
                rows = query_compact_database(connection, dataset, prefix)
                durations.append((time.perf_counter() - started) * 1000)
            ordered = sorted(durations)
            timings[prefix] = {
                "results": len(rows),
                "medianMs": round(statistics.median(durations), 3),
                "p95Ms": round(ordered[min(len(ordered)-1, int(len(ordered)*0.95))], 3),
            }
        report[label] = timings
    return report


def run_benchmarks(connection: sqlite3.Connection) -> dict:
    samples = {
        "India": (INDIA_DATASET, ["p", "pe", "per", "pera", "peram", "ch", "7"]),
        "Worldwide": (WORLD_DATASET, ["p", "pe", "per", "lon", "tok", "7"]),
    }
    report: dict[str, dict] = {}
    for label, (dataset, prefixes) in samples.items():
        timings: dict[str, dict] = {}
        for prefix in prefixes:
            durations = []
            for _ in range(15):
                started = time.perf_counter()
                rows = query_database(connection, dataset, prefix)
                durations.append((time.perf_counter() - started) * 1000)
            ordered = sorted(durations)
            timings[prefix] = {
                "results": len(rows),
                "medianMs": round(statistics.median(durations), 3),
                "p95Ms": round(ordered[min(len(ordered) - 1, int(len(ordered) * 0.95))], 3),
            }
        report[label] = timings
    return report


def build_database(india_root: Path, world_root: Path, output_root: Path) -> dict:
    output_root.mkdir(parents=True, exist_ok=True)
    asset_dir = output_root / "native" / "places"
    asset_dir.mkdir(parents=True, exist_ok=True)
    database_path = output_root / "places.sqlite"
    compressed_path = asset_dir / "places.sqlite.gz"

    if database_path.exists():
        database_path.unlink()
    if compressed_path.exists():
        compressed_path.unlink()

    world_rows, world_manifest = load_world_rows(world_root)
    quick_buckets = QuickSuggestionBuckets()
    connection = sqlite3.connect(database_path)
    try:
        create_schema(connection)
        started = time.perf_counter()
        print("[place-db] Importing canonical India and Worldwide sources into SQLite.", flush=True)
        india_meta = insert_dataset(
            connection, INDIA_DATASET, load_india_rows(india_root), 557995, quick_buckets
        )
        connection.commit()
        print("[place-db] India source imported; now indexing Worldwide.", flush=True)
        world_meta = insert_dataset(
            connection, WORLD_DATASET, world_rows, int(world_manifest["records"]), quick_buckets
        )
        connection.commit()

        print("[place-db] Writing the final ranked quick-suggestion rows.", flush=True)
        quick_count = write_quick_suggestions(connection, quick_buckets)
        print(f"[place-db] Wrote {quick_count:,} quick-suggestion rows.", flush=True)
        connection.executemany(
            "INSERT INTO database_info(key,value) VALUES (?,?)",
            [
                ("schema_version", str(COMPACT_SCHEMA_VERSION)),
                ("india_records", str(india_meta["sourceUniqueRecords"])),
                ("worldwide_records", str(world_meta["sourceUniqueRecords"])),
                ("worldwide_license", "CC BY 4.0"),
            ],
        )
        connection.commit()
        connection.execute("ANALYZE")
        integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise ValueError("SQLite integrity_check failed: " + str(integrity))

        place_counts = {
            "india": connection.execute(
                "SELECT COUNT(*) FROM places WHERE dataset=?", (INDIA_DATASET,)
            ).fetchone()[0],
            "worldwide": connection.execute(
                "SELECT COUNT(*) FROM places WHERE dataset=?", (WORLD_DATASET,)
            ).fetchone()[0],
        }
        term_counts = {
            "india": connection.execute(
                "SELECT COUNT(*) FROM search_terms WHERE dataset=?", (INDIA_DATASET,)
            ).fetchone()[0],
            "worldwide": connection.execute(
                "SELECT COUNT(*) FROM search_terms WHERE dataset=?", (WORLD_DATASET,)
            ).fetchone()[0],
        }
        missing_search = connection.execute("""
            SELECT dataset, COUNT(*) FROM places p
            WHERE NOT EXISTS (
                SELECT 1 FROM search_terms t
                WHERE t.dataset=p.dataset AND t.place_id=p.id
            )
            GROUP BY dataset
        """).fetchall()
        if missing_search:
            raise ValueError("Some place records have no searchable term: " + repr(missing_search))

        for dataset, label, expected in (
            (INDIA_DATASET, "India", 557995),
            (WORLD_DATASET, "Worldwide", int(world_manifest["records"])),
        ):
            actual = connection.execute(
                "SELECT COUNT(*) FROM places WHERE dataset=?", (dataset,)
            ).fetchone()[0]
            if actual != expected:
                raise ValueError(f"{label} database rows {actual} do not match source records {expected}")

        print("[place-db] Compacting metadata dictionaries and validating indexed search.", flush=True)
        metadata_compression = compact_place_metadata_layout(connection)
        benchmark = run_compact_benchmarks(connection)
        connection.execute("PRAGMA optimize")
        connection.commit()
        connection.close()
        connection = None
        raw_db_bytes = database_path.stat().st_size

        print(f"[place-db] Compressing the compact SQLite file ({raw_db_bytes:,} bytes) with GZIP.", flush=True)
        with database_path.open("rb") as source, compressed_path.open("wb") as raw_target:
            with gzip.GzipFile(fileobj=raw_target, mode="wb", compresslevel=9, mtime=0) as target:
                while True:
                    block = source.read(1024 * 1024)
                    if not block:
                        break
                    target.write(block)
        compressed_bytes = compressed_path.stat().st_size
        database_hash = hashlib.sha256()
        with compressed_path.open("rb") as compressed_file:
            for block in iter(lambda: compressed_file.read(1024 * 1024), b""):
                database_hash.update(block)
        database_id = database_hash.hexdigest()[:16]
        database_path.unlink()

        metadata = {
            "schemaVersion": COMPACT_SCHEMA_VERSION,
            "databaseId": database_id,
            "storage": "SQLite; physical compact places table; display suffixes and timezone/country dictionaries",
            "metadataCompression": metadata_compression,
            "source": {
                "india": india_meta,
                "worldwide": world_meta,
                "worldwideLicense": "CC BY 4.0",
            },
            "records": place_counts,
            "searchTerms": term_counts,
            "quickSuggestionRows": quick_count,
            "rawDatabaseBytes": raw_db_bytes,
            "compressedDatabaseBytes": compressed_bytes,
            "compression": "gzip level 9",
            "databaseBuildSeconds": round(time.perf_counter() - started, 3),
            "searchBenchmarks": benchmark,
        }
        (asset_dir / "manifest.json").write_text(
            json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        (asset_dir / "ATTRIBUTION.txt").write_text(
            "Worldwide geographic data: GeoNames (https://www.geonames.org/), CC BY 4.0.\n"
            "Worldwide source: GeoNames cities500 export; India country code IN is excluded from that source.\n"
            "India places are supplied by the existing SMV ASTRO canonical India location pack.\n"
            "GeoNames licence: https://creativecommons.org/licenses/by/4.0/.\n",
            encoding="utf-8",
        )
        print(
            "COMPACT PLACE DATABASE: "
            f"India {place_counts['india']:,}; Worldwide {place_counts['worldwide']:,}; "
            f"search terms {sum(term_counts.values()):,}; quick rows {quick_count:,}; "
            f"SQLite {raw_db_bytes:,} bytes; gzip {compressed_bytes:,} bytes.",
            flush=True,
        )
        for dataset, prefixes in benchmark.items():
            print("SEARCH BENCHMARK " + dataset + ": " + json.dumps(prefixes, ensure_ascii=False))
        return metadata
    finally:
        if connection is not None:
            connection.close()


def quick_bucket_optimization_self_test() -> None:
    reference: dict[tuple[int, str], dict[int, tuple]] = {}
    optimized = QuickSuggestionBuckets()
    # Mix alphabetic and digit-leading keys, varying scores/populations, and
    # late alias improvements for IDs that may already have fallen outside top 35.
    for dataset in (INDIA_DATASET, WORLD_DATASET):
        for index in range(180):
            if index % 3 == 0:
                name = f"7Town{index:03d}"
                term = f"7town{index:03d}"
                prefix = "7"
            else:
                name = f"Place{index:03d}"
                term = f"place{index:03d}"
                prefix = "p"
            display = f"{name}, Region, Country"
            population = (index * 7919) % 100000
            score = index % 4
            place_id = index + 1000
            first = (score, population, display, term, name, place_id)
            add_quick_candidate(reference, dataset, prefix, place_id, first)
            add_quick_candidate(optimized, dataset, prefix, place_id, first)
            if index % 5 == 0:
                improved = (
                    0, population + 250000, display, term + " alias", name, place_id
                )
                add_quick_candidate(reference, dataset, prefix, place_id, improved)
                add_quick_candidate(optimized, dataset, prefix, place_id, improved)

    if {key: dict(value) for key, value in reference.items()} != {
        key: dict(value) for key, value in optimized.items()
    }:
        raise AssertionError("Optimized top-35 quick suggestions changed the reference ordering.")


def self_test() -> None:
    quick_bucket_optimization_self_test()
    with tempfile.TemporaryDirectory(prefix="smv-place-db-test-") as directory:
        db_path = Path(directory) / "test.sqlite"
        connection = sqlite3.connect(db_path)
        create_schema(connection)
        quick = QuickSuggestionBuckets()
        india = [
            {
                "id": 101, "name": "Perambalur", "display": "Perambalur, Tamil Nadu, India",
                "lat": 11.23, "lon": 78.88, "tz": "Asia/Kolkata", "pop": 500000,
                "terms": {"perambalur": 0, "perambalur town": 2},
            },
            {
                "id": 102, "name": "7LC", "display": "7LC, Rajasthan, India",
                "lat": 29.4, "lon": 73.6, "tz": "Asia/Kolkata", "pop": 1400,
                "terms": {"7lc": 0},
            },
            {
                "id": 103, "name": "புதியூர்", "display": "புதியூர், Tamil Nadu, India",
                "lat": 10.5, "lon": 78.5, "tz": "Asia/Kolkata", "pop": 250,
                "terms": {normalize_name("புதியூர்"): 0},
            },
        ]
        worldwide = [
            {
                "id": 201, "name": "Perth", "display": "Perth, Western Australia, Australia",
                "lat": -31.95, "lon": 115.86, "tz": "Australia/Perth", "pop": 2000000,
                "terms": {"perth": 0},
            },
            {
                "id": 202, "name": "東京", "display": "東京, Japan",
                "lat": 35.67, "lon": 139.65, "tz": "Asia/Tokyo", "pop": 1000000,
                "terms": {"東京": 0, "tokyo": 1},
            },
        ]

        for dataset, records in ((INDIA_DATASET, india), (WORLD_DATASET, worldwide)):
            for record in records:
                connection.execute(
                    "INSERT INTO places VALUES (?,?,?,?,?,?,?,?,?)",
                    (
                        dataset, record["id"], record["name"], record["display"],
                        record["lat"], record["lon"], record["tz"], record["pop"],
                        "IN" if dataset == INDIA_DATASET else "AU",
                    ),
                )
                for term, score in record["terms"].items():
                    connection.execute(
                        "INSERT INTO search_terms VALUES (?,?,?,?)",
                        (dataset, term, record["id"], score),
                    )
                    candidate = (
                        score, record["pop"], record["display"], term,
                        record["name"], record["id"],
                    )
                    add_quick_candidate(quick, dataset, term[:1], record["id"], candidate)
                    if len(term) >= 2:
                        add_quick_candidate(quick, dataset, term[:2], record["id"], candidate)

        write_quick_suggestions(connection, quick)
        connection.commit()
        assert [row[2] for row in query_database(connection, INDIA_DATASET, "p")] == [
            "Perambalur, Tamil Nadu, India"
        ]
        assert [row[2] for row in query_database(connection, INDIA_DATASET, "per")] == [
            "Perambalur, Tamil Nadu, India"
        ]
        assert [row[2] for row in query_database(connection, WORLD_DATASET, "per")] == [
            "Perth, Western Australia, Australia"
        ]
        assert [row[2] for row in query_database(connection, WORLD_DATASET, "tok")] == [
            "東京, Japan"
        ]
        assert [row[2] for row in query_database(connection, INDIA_DATASET, "7")] == [
            "7LC, Rajasthan, India"
        ]
        assert [row[2] for row in query_database(connection, INDIA_DATASET, "பு")] == [
            "புதியூர், Tamil Nadu, India"
        ]
        compact_metadata = compact_place_metadata_layout(connection)
        assert compact_metadata["placeRowsPreserved"] == len(india) + len(worldwide)
        assert connection.execute("PRAGMA user_version").fetchone()[0] == 2
        assert connection.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert [row[2] for row in query_compact_database(connection, INDIA_DATASET, "p")] == [
            "Perambalur, Tamil Nadu, India"
        ]
        assert [row[2] for row in query_compact_database(connection, INDIA_DATASET, "per")] == [
            "Perambalur, Tamil Nadu, India"
        ]
        assert [row[2] for row in query_compact_database(connection, WORLD_DATASET, "per")] == [
            "Perth, Western Australia, Australia"
        ]
        assert [row[2] for row in query_compact_database(connection, WORLD_DATASET, "tok")] == [
            "東京, Japan"
        ]
        assert [row[2] for row in query_compact_database(connection, INDIA_DATASET, "7")] == [
            "7LC, Rajasthan, India"
        ]
        assert [row[2] for row in query_compact_database(connection, INDIA_DATASET, "பு")] == [
            "புதியூர், Tamil Nadu, India"
        ]
        assert connection.execute(
            "SELECT COUNT(*) FROM places WHERE dataset=0 AND country_id IS NOT NULL"
        ).fetchone()[0] == 0
        assert connection.execute(
            "SELECT COUNT(*) FROM places WHERE dataset=1 AND country_id IS NULL"
        ).fetchone()[0] == 0
        assert connection.execute(
            "SELECT COUNT(*) FROM places p LEFT JOIN timezone_dictionary tz ON tz.id=p.timezone_id WHERE tz.id IS NULL"
        ).fetchone()[0] == 0
        compact_plan = connection.execute("""
            EXPLAIN QUERY PLAN SELECT p.id FROM search_terms t
            CROSS JOIN places p ON p.dataset=t.dataset AND p.id=t.place_id
            JOIN timezone_dictionary tz ON tz.id=p.timezone_id
            LEFT JOIN country_dictionary cc ON cc.id=p.country_id
            WHERE t.dataset=? AND t.term GLOB ?
            GROUP BY p.id ORDER BY MIN(t.score) LIMIT 35
        """, (INDIA_DATASET, "per*")).fetchall()
        compact_plan_text = " ".join(str(row[-1]) for row in compact_plan).upper()
        assert "SEARCH T USING PRIMARY KEY" in compact_plan_text
        assert "SEARCH P USING PRIMARY KEY" in compact_plan_text
        assert query_compact_database(connection, INDIA_DATASET, "per")[0][5] == "Asia/Kolkata"
        assert query_compact_database(connection, INDIA_DATASET, "per")[0][7] == "IN"
        assert query_compact_database(connection, WORLD_DATASET, "per")[0][5] == "Australia/Perth"
        assert query_compact_database(connection, WORLD_DATASET, "per")[0][7] == "AU"
        connection.close()
    print("PASS: compact place database v2 self-test (lossless metadata dictionaries, India/Worldwide, Unicode, numeric prefix, aliases)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--india", type=Path)
    parser.add_argument("--worldwide", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    if not args.india or not args.worldwide or not args.output:
        parser.error("--india, --worldwide and --output are required")
    build_database(args.india, args.worldwide, args.output)


if __name__ == "__main__":
    main()
