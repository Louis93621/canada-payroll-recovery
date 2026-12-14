"""Build comparable monthly payroll employment panels from two pinned ZIP files."""

import argparse
import csv
import hashlib
import io
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import NamedTuple
from zipfile import BadZipFile, ZipFile

INDUSTRY = "North American Industry Classification System (NAICS)"
HEADER = [
    "REF_DATE",
    "GEO",
    "DGUID",
    "Estimate",
    INDUSTRY,
    "UOM",
    "UOM_ID",
    "SCALAR_FACTOR",
    "SCALAR_ID",
    "VECTOR",
    "COORDINATE",
    "VALUE",
    "STATUS",
    "SYMBOL",
    "TERMINATED",
    "DECIMALS",
]
OUTPUT = ["month", "geo", "naics", "employees", "quality", "vector"]
NATIONAL = ("00-91N", "11-33N", "41-91N", "21", "23", "31-33", "48-49", "62", "72")
REGIONAL = ("00-91N", "62", "72")
REGIONS = (
    "Newfoundland and Labrador",
    "Prince Edward Island",
    "Nova Scotia",
    "New Brunswick",
    "Quebec",
    "Ontario",
    "Manitoba",
    "Saskatchewan",
    "Alberta",
    "British Columbia",
    "Yukon",
    "Northwest Territories",
    "Nunavut",
)
CANADA = {("Canada", code) for code in NATIONAL}
STUDY_SERIES = CANADA | {(geo, code) for geo in REGIONS for code in REGIONAL}


class Source(NamedTuple):
    member: str
    archive_sha256: str
    csv_sha256: str
    last_month: str


STUDY = Source(
    "14100223.csv",
    "e6650b60e06dda3a5a1180ffc9c97e41799fb740739c5f7eb41fce2410eea0e5",
    "6c17cf4c8f885188a19dc52eb1d3ced1534aa1c29d5b5ca21927b59626682b1b",
    "2024-12",
)
ORIGINAL = Source(
    "employment_trends.csv",
    "0135dbd148d90f46ae3e5b104f9e99f9f55cb66d6d71288092fa2e51f9e8077b",
    "8fc42733568a1e9c2567b07cdf3827231fe30684a3a71359dd74433bc3301be8",
    "2024-09",
)


def months_through(end):
    return {
        f"{year}-{month:02d}"
        for year in range(2015, 2025)
        for month in range(1, 13)
        if f"{year}-{month:02d}" <= end
    }


def panel(stream, months, series):
    """Select payroll counts and enforce one vector per series and one row per key."""
    reader = csv.DictReader(stream, strict=True)
    if reader.fieldnames != HEADER:
        raise ValueError("Unexpected source columns or order")
    observations = {}
    by_series = {}
    by_vector = {}
    for row in reader:
        if None in row or None in row.values():
            raise ValueError(f"Malformed source row at line {reader.line_num}")
        month = row["REF_DATE"]
        if month not in months or row["Estimate"] != "Employment for all employees":
            continue
        suffix = row[INDUSTRY].rpartition(" [")[2]
        if not suffix.endswith("]"):
            continue
        group = row["GEO"], suffix[:-1]
        if group not in series:
            continue
        key = (month, *group)
        if key in observations:
            raise ValueError(f"Duplicate observation for {key}")
        if (
            row["UOM"],
            row["UOM_ID"],
            row["SCALAR_FACTOR"],
            row["SCALAR_ID"],
            row["DECIMALS"],
        ) != ("Persons", "249", "units", "0", "0"):
            raise ValueError(f"Unexpected employment units for {key}")
        if row["STATUS"] not in ("", "A", "B", "C", "D", "E"):
            raise ValueError(f"Unavailable or suppressed observation for {key}")
        if not re.fullmatch(r"[1-9][0-9]*", row["VALUE"]):
            raise ValueError(f"Expected a positive integer count for {key}")
        vector = row["VECTOR"]
        if not re.fullmatch(r"v[1-9][0-9]*", vector):
            raise ValueError(f"Invalid vector for {key}")
        if (
            by_series.setdefault(group, vector) != vector
            or by_vector.setdefault(vector, group) != group
        ):
            raise ValueError(f"Inconsistent series and vector mapping for {key}")
        observations[key] = int(row["VALUE"]), row["STATUS"], vector

    expected = len(months) * len(series)
    if len(observations) != expected:
        raise ValueError(
            f"Incomplete panel: expected {expected} observations, found {len(observations)}"
        )
    return [(*key, *observations[key]) for key in sorted(observations)]


def extract(path, source, series):
    with path.open("rb") as raw:
        if hashlib.file_digest(raw, "sha256").hexdigest() != source.archive_sha256:
            raise ValueError(
                f"{path.name}: unexpected ZIP SHA-256. See docs/sources.md for the pinned release."
            )
        raw.seek(0)
        with ZipFile(raw) as archive:
            if archive.namelist().count(source.member) != 1:
                raise ValueError(f"Expected exactly one {source.member}")
            with archive.open(source.member) as member:
                if (
                    hashlib.file_digest(member, "sha256").hexdigest()
                    != source.csv_sha256
                ):
                    raise ValueError(f"{source.member}: unexpected CSV SHA-256")
            with (
                archive.open(source.member) as member,
                io.TextIOWrapper(member, encoding="utf-8-sig", newline="") as text,
            ):
                return panel(text, months_through(source.last_month), series)


def prepare(study, original, out):
    current = extract(study, STUDY, STUDY_SERIES)
    historical = extract(original, ORIGINAL, CANADA)
    vectors = {(geo, code): vector for _, geo, code, _, _, vector in current}
    if any(vectors[geo, code] != vector for _, geo, code, _, _, vector in historical):
        raise ValueError("National vector IDs differ between releases")

    out.mkdir(parents=True, exist_ok=True)
    panels = {"study.csv": current, "original.csv": historical}
    with TemporaryDirectory(dir=out) as stage:
        for name, rows in panels.items():
            with (Path(stage) / name).open("w", encoding="utf-8", newline="") as dest:
                writer = csv.writer(dest, lineterminator="\n")
                writer.writerow(OUTPUT)
                writer.writerows(rows)
        for name in panels:
            (Path(stage) / name).replace(out / name)
    return {name: len(rows) for name, rows in panels.items()}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--study",
        type=Path,
        required=True,
        help="Statistics Canada table 14-10-0223-01 ZIP",
    )
    parser.add_argument(
        "--original", type=Path, required=True, help="Kaggle employment-trends v1 ZIP"
    )
    parser.add_argument("--out", type=Path, default=Path("data"))
    args = parser.parse_args(argv)
    try:
        counts = prepare(args.study, args.original, args.out)
    except (OSError, ValueError, BadZipFile, csv.Error) as error:
        parser.error(str(error))
    for name, count in counts.items():
        print(f"{name}  {count:,} monthly observations")


if __name__ == "__main__":
    main()
