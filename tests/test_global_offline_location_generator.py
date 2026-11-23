import importlib.util, json, tempfile, unittest, zipfile
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / ".github" / "scripts" / "build-global-offline-places.py"
SPEC = importlib.util.spec_from_file_location("global_places_builder", SCRIPT)
BUILDER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BUILDER)

class GlobalOfflinePlacesBuilderTest(unittest.TestCase):
    def test_compact_worldwide_pack_and_non_latin_alias_shard(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            countries = root / "countryInfo.txt"
            city_zip = root / "cities15000.zip"
            output = root / "output"
            codes = [chr(65 + i // 26) + chr(65 + i % 26) for i in range(201)]
            lines = []
            for code in codes:
                lines.append("\t".join([code, code, "000", "", "Country " + code, "Capital " + code] + [""] * 13))
            countries.write_text("\n".join(lines), encoding="utf-8")
            city_lines = []
            for i in range(10000):
                code = codes[i % len(codes)]
                letter = chr(97 + (i % 26))
                city_name = "Capital AA" if i == 0 else letter.upper() + " City " + str(i)
                alternates = "東京" if i == 0 else ("Capital AA" if i == 1 else "")
                latitude, longitude = ("10.25", "20.5") if i == 0 else (("30.5", "40.75") if i == 1 else ("10.25", "20.5"))
                fields = [str(1000000 + i), city_name,
                          city_name, alternates,
                          latitude, longitude, "P", "PPL", code, "", "Admin One", "Admin Two",
                          "", "", "25000", "", "", "Etc/UTC", "2026-01-01"]
                city_lines.append("\t".join(fields))
            with zipfile.ZipFile(city_zip, "w", compression=zipfile.ZIP_DEFLATED) as archive:
                archive.writestr("cities15000.txt", "\n".join(city_lines))
            BUILDER.build(city_zip, countries, output)
            manifest = json.loads((output / "global-manifest.json").read_text(encoding="utf-8"))
            self.assertGreaterEqual(manifest["records"], 10000)
            self.assertGreaterEqual(manifest["countries"], 200)
            self.assertGreaterEqual(len(manifest["shards"]), 20)
            self.assertTrue((output / "global-countries.json").is_file())
            self.assertTrue(all((output / "global" / item["file"]).is_file() for item in manifest["shards"].values()))
            self.assertGreater(manifest["compressedBytes"], 0)
            country_rows = json.loads((output / "global-countries.json").read_text(encoding="utf-8"))
            aa = next(row for row in country_rows if row[0] == "AA")
            self.assertEqual((aa[3], aa[4], aa[5]), (10.25, 20.5, "Etc/UTC"), "Country coordinates must come from its actual capital city, not an alias collision.")
            alias_rows = json.loads((output / "global" / "b.json").read_text(encoding="utf-8"))
            alias_city = next(row for row in alias_rows if row[0] == 1000001)
            self.assertIn("Capital AA", alias_city[8], "Fixture must contain a different city's alternate-name collision.")
            self.assertEqual((alias_city[4], alias_city[5]), (30.5, 40.75), "The alias collision must have different coordinates from the canonical capital.")
            other_rows = json.loads((output / "global" / "other.json").read_text(encoding="utf-8"))
            self.assertTrue(any(row[0] == 1000000 for row in other_rows), "Non-Latin aliases must be reachable from the other shard.")

if __name__ == "__main__":
    unittest.main()
