"""Network-free verification of the payroll data pipeline."""

import csv
import hashlib
import io
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

from analysis import prepare


def observation(code="62", geo="Canada", vector="v1", **changes):
    record = {
        "REF_DATE": "2015-01",
        "GEO": geo,
        "Estimate": "Employment for all employees",
        prepare.INDUSTRY: f"Industry [{code}]",
        "UOM": "Persons",
        "UOM_ID": "249",
        "SCALAR_FACTOR": "units",
        "SCALAR_ID": "0",
        "DECIMALS": "0",
        "VECTOR": vector,
        "VALUE": "987",
        "STATUS": "A",
    }
    return record | changes


def source_csv(records):
    stream = io.StringIO()
    writer = csv.DictWriter(stream, fieldnames=prepare.HEADER)
    writer.writeheader()
    writer.writerows(records)
    stream.seek(0)
    return stream


def bundle(path, rows):
    payload = source_csv(rows).getvalue().encode("utf-8-sig")
    with ZipFile(path, "w") as archive:
        archive.writestr("sample.csv", payload)
    return prepare.Source(
        "sample.csv",
        hashlib.sha256(path.read_bytes()).hexdigest(),
        hashlib.sha256(payload).hexdigest(),
        "2015-01",
    )


class PanelTests(unittest.TestCase):
    def read(self, *records, months=("2015-01",), codes=("62",)):
        series = {("Canada", code) for code in codes}
        return prepare.panel(source_csv(records), months, series)

    def test_filter_order_and_preserve_status(self):
        rows = self.read(
            observation("72", vector="v2", STATUS=""),
            observation(Estimate="Average weekly earnings", UOM="Dollars"),
            observation(geo="Ontario"),
            observation(REF_DATE="2014-12"),
            observation(STATUS="E"),
            codes=("62", "72"),
        )
        self.assertEqual(
            rows,
            [
                ("2015-01", "Canada", "62", 987, "E", "v1"),
                ("2015-01", "Canada", "72", 987, "", "v2"),
            ],
        )

    def test_schema(self):
        for stream in [
            io.StringIO("GEO,VALUE\n"),
            io.StringIO(",".join(prepare.HEADER) + "\nshort,row\n"),
        ]:
            with self.assertRaisesRegex(ValueError, "columns|Malformed"):
                prepare.panel(stream, {"2015-01"}, {("Canada", "62")})

    def test_unusable_observations(self):
        invalid = {
            "UOM": ["Dollars"],
            "UOM_ID": ["0"],
            "SCALAR_FACTOR": ["thousands"],
            "SCALAR_ID": ["3"],
            "DECIMALS": ["2"],
            "STATUS": ["x", "F", ".."],
            "VALUE": ["", "0", "-9", "1.5", "NaN", "Inf", "2e5"],
            "VECTOR": ["", "99"],
            "Estimate": ["Earnings"],
            prepare.INDUSTRY: ["Industry [62"],
        }
        for key, values in invalid.items():
            for value in values:
                with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                    self.read(observation(**{key: value}))

    def test_duplicate_or_missing_key(self):
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            self.read(observation(), observation())
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            self.read(observation(), months=("2015-01", "2015-02"))

    def test_vector_bijection(self):
        with self.assertRaisesRegex(ValueError, "Inconsistent"):
            self.read(observation(), observation("72"), codes=("62", "72"))
        with self.assertRaisesRegex(ValueError, "Inconsistent"):
            self.read(
                observation(),
                observation(vector="v2", REF_DATE="2015-02"),
                months=("2015-01", "2015-02"),
            )


class ArchiveTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        root = Path(folder.name)
        self.study, self.original, self.out = (
            root / "study.zip",
            root / "original.zip",
            root / "output",
        )

    def test_verify_both_hashes_and_member(self):
        spec = bundle(self.study, [observation()])
        for field in ("member", "archive_sha256", "csv_sha256"):
            with self.subTest(field=field), self.assertRaises(ValueError):
                prepare.extract(
                    self.study, spec._replace(**{field: "wrong"}), {("Canada", "62")}
                )

    def test_validate_both_releases_before_replacing_files(self):
        series = sorted(prepare.STUDY_SERIES)
        rows = [
            observation(code, geo, f"v{i}") for i, (geo, code) in enumerate(series, 1)
        ]
        study = bundle(self.study, rows)
        national = [row for row in rows if row["GEO"] == "Canada"]
        original = bundle(self.original, national)
        with (
            patch.object(prepare, "STUDY", study),
            patch.object(prepare, "ORIGINAL", original),
        ):
            self.assertEqual(
                prepare.prepare(self.study, self.original, self.out),
                {"study.csv": 48, "original.csv": 9},
            )

        def outputs():
            return {p.name: p.read_bytes() for p in self.out.iterdir()}

        before = outputs()
        self.assertTrue(
            before["study.csv"].startswith(
                b"month,geo,naics,employees,quality,vector\n"
            )
        )
        self.assertNotIn(b"\r", before["study.csv"])
        # The study changed and both archives are valid in isolation.
        rows[0]["VALUE"] = "321"
        study = bundle(self.study, rows)
        national[0]["VECTOR"] = "v999"
        original = bundle(self.original, national)
        with (
            patch.object(prepare, "STUDY", study),
            patch.object(prepare, "ORIGINAL", original),
            self.assertRaisesRegex(ValueError, "differ between releases"),
        ):
            prepare.prepare(self.study, self.original, self.out)
        self.assertEqual(outputs(), before)


if __name__ == "__main__":
    unittest.main()
