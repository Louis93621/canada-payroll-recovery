# Canada at Work

**When did Canadian payroll employment recover, and which industries were still behind?** In December 2024, Canada had **1,203,603 more payroll jobs** than in February 2020. Accommodation and food services still had **37,970 fewer**. Only four of the 13 provinces and territories were above that sector’s February 2020 level at year-end.

[English PDF](docs/canada.pdf) · [繁體中文 PDF](docs/canada-zh.pdf) · [Interactive report](https://louis93621.github.io/canada-payroll-recovery/) · [互動報告](https://louis93621.github.io/canada-payroll-recovery/#zh) · [Methods notebook](study.qmd) · [Data and sources](docs/sources.md)

[![Three paths after 2020. Health care ends 14.94% above its benchmark, the national aggregate 7.04% above and accommodation and food 2.83% below.](docs/overview.png)](https://louis93621.github.io/canada-payroll-recovery/)

**Explore online or offline.** The [interactive report](https://louis93621.github.io/canada-payroll-recovery/) opens in any browser. Select **繁體中文** for Traditional Chinese; the report remembers the choice, and adding `#zh` to the address [opens it in Chinese](https://louis93621.github.io/canada-payroll-recovery/#zh). To keep a copy, open [canada.html](docs/canada.html) on GitHub, use **Download raw file**, then open the saved file in a browser. The charts, data, scripts and Latin fonts travel with the file. [See the Chinese preview](docs/overview-zh.png).

**繁體中文**　直接開啟[線上互動報告中文版](https://louis93621.github.io/canada-payroll-recovery/#zh)；在英文版中可點選右上角「繁體中文」，或在網址後加上 `#zh`。離線使用請下載 [互動報告原始檔](docs/canada.html) 後用瀏覽器開啟。拖曳時間軸查看職位數，切換復甦門檻，或比較各省及地區的增減幅度。

## Why the date changes

The national total passed its February 2020 level by just 6,329 jobs in December 2021 and fell 6,389 short the next month. Both index readings round to 100.0. The analysis uses unrounded counts. For each series it locates the low from March through December 2020, then looks for a completed run at or above the benchmark.

| National series | Spring 2020 low vs. Feb 2020 | First return | First three-month run | Dec 2024 vs. Feb 2020 |
| --- | ---: | --- | --- | ---: |
| Industrial aggregate | −19.42% | Dec 2021 | Feb–Apr 2022 | +7.04% |
| Health care and social assistance | −12.39% | Feb 2021 | Feb–Apr 2021 | +14.94% |
| Accommodation and food services | −56.94% | None | None | −2.83% |

### Explore the findings

- **National** — Scrub through 120 months with the slider, arrow keys or chart. Use the date-range buttons to include 2015–18. The CSV download includes all three monthly series and indices for the full decade.
- **Industries** — Change the benchmark to the 2019 monthly average. The national three-month run now starts in November 2021. Manufacturing never regains that higher benchmark through 2024. A run can start only after the 2020 low, and later reversals remain possible.
- **Regions** — Compare the same two months across all provinces and territories. In accommodation and food services, Nunavut and Saskatchewan both gained 325 jobs. That translated to 41.56% in Nunavut and 0.87% in Saskatchewan because their starting counts differed so much.

## What changed since the course submission?

[Ya-Nuo Hsu and Kevin Johnson’s original report](final_project.pdf) was dated December 18, 2024. The [archived Quarto source](final_project.qmd) retains its original local file path. Both files are unchanged. Use [study.qmd](study.qmd) to run the follow-up.

The [original dataset](https://www.kaggle.com/datasets/noeyislearning/employment-trends) ended in September 2024. Statistics Canada [released October data](https://www150.statcan.gc.ca/n1/daily-quotidien/241219/dq241219a-eng.htm) the day after the submission. The replication reproduces **all 16 published means** to one decimal place. It separates the effect of revising estimates from that of adding October through December. In transportation and warehousing, the increase in average monthly payrolls changed from 6.96% to 9.36% after revisions and to 9.67% with the extra quarter.

| Evidence | How to read it |
| --- | --- |
| [Source releases and licensing](docs/sources.md) | Two versioned extracts, vector IDs, units, quality flags, SHA-256 checksums and extraction instructions |
| [Recovery dates](results/recovery.csv) and [regional changes](results/regions.csv) | Nine national series under two benchmarks and three series across 13 geographies. Blank dates mean no qualifying run by December 2024. |
| [Replication notes](docs/replication.md), [period means](results/replication.csv) and [Welch checks](results/archival_welch.csv) | Recompute the archived figures and reconcile conflicting test results in the original PDF |
| [Uncertainty notes](docs/inference.md) and [estimates](results/inference.csv) | Newey–West intervals for the difference between the 2020–24 and 2015–19 monthly means at lags 6, 12 and 18 |

**Interpretation.** The Survey of Employment, Payrolls and Hours counts filled payroll positions. It excludes self-employment and can count a person with two jobs twice. The published industrial aggregate includes unclassified businesses. Broad totals overlap their components. The revised panel contains 5,760 observations in 48 complete monthly series, with no zero filling.

The revised data describe what happened during these calendar periods. They cannot establish a causal effect of the pandemic. Monthly residuals are highly correlated. Both broad-sector intervals include zero with 12 or 18 lags and exclude it with six. The model’s stable-mean assumption is demanding during a sharp downturn and rebound. These intervals omit survey design and future revisions.

## Reproduce the analysis

Run from the repository root. The core workflow uses base R (tested with 4.5.0) and Python 3.11+ standard libraries. Both [input extracts](data/) are included. No external service or account is needed.

```sh
Rscript --vanilla analysis/run.R
python3 analysis/report.py
```

Rebuild the [computational appendix](study.qmd) with Quarto 1.7.32, knitr and rmarkdown. The resulting `study.html` embeds its tables, plot and expandable R code.

```sh
Rscript -e 'install.packages(c("knitr", "rmarkdown"), repos = "https://cloud.r-project.org")'
quarto render study.qmd --to html
```

### Verify a checkout

```sh
set -eu
python3 -m unittest discover -s tests -p 'test_*.py'
for file in tests/test-*.R; do Rscript --vanilla "$file"; done
out=$(mktemp -d)
Rscript --vanilla analysis/run.R "$out/results"
diff -ru results "$out/results"
python3 analysis/report.py "$out/canada.html"
cmp docs/canada.html "$out/canada.html"
```

For browser checks, use Node 22 and Chrome or Chromium. The checks intercept all requests, exercise both languages and the CSV export, and evaluate the layout and automated accessibility rules at four widths. Printing the Traditional Chinese edition requires a local CJK font such as Noto Sans CJK TC. The publishing script refreshes the two previews and PDFs.

```sh
tools=$(mktemp -d)
npm install --prefix "$tools" --no-save --ignore-scripts playwright-core@1.56.1 axe-core@4.10.3
export NODE_PATH="$tools/node_modules"
export CHROME_PATH="$(command -v google-chrome || command -v chromium)"
node scripts/check.cjs
node scripts/publish.cjs
```

The [verification workflow](.github/workflows/verify.yml) rebuilds the five tables and offline report, checks them against the published copies, exercises the report in Chrome and renders the notebook. Its `canada-payroll-study` download includes the rendered appendix. The [publishing workflow](.github/workflows/pages.yml) serves the report and its two PDFs at [louis93621.github.io/canada-payroll-recovery](https://louis93621.github.io/canada-payroll-recovery/) whenever they change on main. PDF timestamps and installed CJK fonts can vary between systems.

## Sources

Adapted from Statistics Canada, [Table 14-10-0223-01](https://doi.org/10.25318/1410022301-eng), January 2015 to December 2024. This does not constitute an endorsement by Statistics Canada of this product. See the [source notes](docs/sources.md) for both release dates and reproduction notices. The offline report embeds [Besley](report/fonts/besley-OFL.txt), [Courier Prime](report/fonts/courier-prime-OFL.txt) and [Source Serif 4](report/fonts/source-serif-4-OFL.txt) under the SIL Open Font License.
