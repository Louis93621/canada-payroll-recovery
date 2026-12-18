"""Compile a single offline HTML file from the checked data and base R tables."""

import argparse
import csv
import hashlib
import json
from pathlib import Path
from urllib.parse import quote_from_bytes

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / "report"
PINS = {
    "original": "94fba596527bb3d31133636e0174f8fffd8ba42b02d11644270cbc19cfe2e864",
    "study": "0935963dcef59a0fbee88e30a595a05edf58adfe3c95b3bdab9de60aff6ec939",
}
NUMERIC = {
    "regions": "base end gap pct",
    "recovery": "base low low_pct later_below end end_gap end_pct",
    "replication": "original_pct revised_pct57 revised_pct60 revision_pp extension_pp",
    "inference": "lag difference se lower upper residual_lag1",
}

# Self-hosted Latin subsets: variable files use "wght", static files list their weights.
FONTS = {
    "besley": ("wght",),
    "courier-prime": ("400", "700"),
    "source-serif-4": ("wght",),
}


def records(path):
    with path.open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream))


def dataset():
    for name, digest in PINS.items():
        if hashlib.sha256((ROOT / f"data/{name}.csv").read_bytes()).hexdigest() != digest:
            raise ValueError(f"{name}.csv differs from the documented extract")
    values = {}
    for row in records(ROOT / "data/study.csv"):
        if row["geo"] == "Canada":
            values.setdefault(row["naics"], []).append(int(row["employees"]))
    dates = [f"{year}-{month:02}" for year in range(2015, 2025) for month in range(1, 13)]
    data = {"dates": dates, "values": values}
    for name, columns in NUMERIC.items():
        rows = records(ROOT / f"results/{name}.csv")
        for row in rows:
            for key in columns.split():
                row[key] = float(row[key]) if row[key] else None
        data[name] = rows
    for row in data["recovery"]:
        series = values[row["naics"]]
        if len(series) != len(dates) or series[-1] != row["end"]:
            raise ValueError("Refresh results with Rscript --vanilla analysis/run.R")
    return json.dumps(data, allow_nan=False, separators=(",", ":")).replace("<", r"\u003c")


def render():
    def read(name):
        return (REPORT / name).read_text(encoding="utf-8").strip()

    css = read("style.css")
    for family, faces in FONTS.items():
        for face in faces:
            font = REPORT / "fonts" / f"{family}-latin-{face}-normal.woff2"
            url = quote_from_bytes(font.read_bytes(), safe="")
            placeholder = f"@{family}@" if face == "wght" else f"@{family}-{face}@"
            css = css.replace(placeholder, url)
        license_text = read(f"fonts/{family}-OFL.txt")
        css = f"/* {family}\n{license_text} */\n" + css
    return (
        read("index.html")
        .replace("@style@", css)
        .replace("@data@", dataset())
        .replace("@script@", read("study.js"))
    ) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, nargs="?", default=ROOT / "docs/canada.html")
    target = parser.parse_args().output
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(render(), encoding="utf-8", newline="\n")
