#!/usr/bin/env python3
"""Build compact worldwide offline populated-place shards from GeoNames cities15000.

Source: https://download.geonames.org/export/dump/cities15000.zip
Country metadata: https://download.geonames.org/export/dump/countryInfo.txt
GeoNames data is licensed under Creative Commons Attribution 4.0 (CC BY 4.0).
"""
from __future__ import annotations
import argparse, hashlib, json, re, unicodedata, zipfile
from pathlib import Path

def norm(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().lower()).strip()

def shard_key(name: str) -> str:
    key = norm(name)
    return key[0] if key and "a" <= key[0] <= "z" else "other"

def read_countries(path: Path):
    countries = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        fields = line.split("\t")
        if len(fields) < 6:
            continue
        code, name, capital = fields[0], fields[4], fields[5]
        if re.fullmatch(r"[A-Z]{2}", code):
            countries[code] = {"code": code, "name": name, "capital": capital}
    return countries

def build(source_zip: Path, country_file: Path, output: Path):
    countries = read_countries(country_file)
    with zipfile.ZipFile(source_zip) as archive:
        source_name = next((name for name in archive.namelist() if name.endswith(".txt")), None)
        if not source_name:
            raise SystemExit("GeoNames cities15000 archive has no TXT dataset")
        lines = archive.read(source_name).decode("utf-8").splitlines()
    shards = {chr(code): [] for code in range(ord("a"), ord("z") + 1)}
    shards["other"] = []
    capital_lookup, seen, record_ids = {}, set(), set()
    for line in lines:
        fields = line.split("\t")
        if len(fields) < 19 or fields[6] != "P":
            continue
        try:
            geoname_id = int(fields[0]); latitude = round(float(fields[4]), 5); longitude = round(float(fields[5]), 5)
            population = int(fields[14] or 0)
        except (ValueError, TypeError):
            continue
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180) or population < 1:
            continue
        code = fields[8]
        country = countries.get(code, {}).get("name", code)
        name = (fields[1] or fields[2]).strip()
        if not name:
            continue
        aliases = []
        for candidate in [fields[2], *fields[3].split(",")[:5]]:
            candidate = candidate.strip()
            if candidate and candidate.casefold() != name.casefold() and candidate not in aliases:
                aliases.append(candidate[:80])
        row = [geoname_id, name[:100], fields[10].strip()[:100], fields[11].strip()[:100],
               latitude, longitude, fields[17].strip()[:80], population, aliases, country[:100], code]
        # Keep both native-script and ASCII queries reachable without loading
        # the complete worldwide dataset into memory on every keystroke.
        keys = {shard_key(name), shard_key(fields[2] or name)}
        for alias in fields[3].split(',')[:2]:
            if alias.strip():
                keys.add(shard_key(alias.strip()))
        for key in keys:
            shards[key].append(row)
        seen.add(code)
        record_ids.add(geoname_id)
        capital_norm = norm(countries.get(code, {}).get("capital", ""))
        capital_key = (code, capital_norm)
        if capital_norm and norm(name) == capital_norm:
            # An exact primary-name match always wins over another city's alias.
            capital_lookup[capital_key] = row
        elif capital_norm and capital_key not in capital_lookup and any(norm(alias) == capital_norm for alias in aliases):
            # Use an alias only as a fallback when the canonical city name is absent.
            capital_lookup[capital_key] = row
    output.mkdir(parents=True, exist_ok=True)
    shard_dir = output / "global"; shard_dir.mkdir(parents=True, exist_ok=True)
    metadata, compressed_total = {}, 0
    import gzip
    for key, rows in shards.items():
        if not rows:
            continue
        rows.sort(key=lambda row: (-row[7], row[1].casefold(), row[0]))
        raw = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        (shard_dir / (key + ".json")).write_bytes(raw)
        gzip_bytes = len(gzip.compress(raw, compresslevel=9, mtime=0))
        metadata[key] = {"file": key + ".json", "records": len(rows), "bytes": len(raw), "gzipBytes": gzip_bytes}
        compressed_total += gzip_bytes
    country_rows = []
    for code, item in sorted(countries.items(), key=lambda pair: pair[1]["name"].casefold()):
        capital = capital_lookup.get((code, norm(item["capital"])))
        country_rows.append([code, item["name"], item["capital"], capital[4] if capital else None,
                             capital[5] if capital else None, capital[6] if capital else ""])
    country_raw = json.dumps(country_rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    (output / "global-countries.json").write_bytes(country_raw)
    record_count = len(record_ids)
    if record_count < 10000 or len(seen) < 200 or len(metadata) < 20:
        raise SystemExit(f"GeoNames global pack incomplete: {record_count} places, {len(seen)} countries, {len(metadata)} shards")
    digest = hashlib.sha256()
    for key in sorted(metadata):
        digest.update((shard_dir / metadata[key]["file"]).read_bytes())
    version = digest.hexdigest()[:16]
    manifest = {"version": version, "source": "GeoNames cities15000.zip", "license": "CC BY 4.0",
                "records": record_count, "countries": len(seen), "shards": metadata,
                "compressedBytes": compressed_total, "countryIndex": {"file": "global-countries.json", "bytes": len(country_raw)}}
    (output / "global-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(json.dumps({"pass": True, "records": record_count, "countries": len(seen), "shards": len(metadata),
                      "gzipBytes": compressed_total, "version": version}))

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cities-zip", type=Path, required=True)
    parser.add_argument("--country-info", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    build(args.cities_zip, args.country_info, args.output)
