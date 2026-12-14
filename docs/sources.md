# Payroll employment data and release history

Both extracts measure **occupied payroll positions** in Statistics Canada's [Survey of Employment, Payrolls and Hours (SEPH)](https://www23.statcan.gc.ca/imdb/p2SV.pl?Function=getSurvey&SDDS=2612). A worker on two payrolls may contribute two positions. The measure excludes self-employment. The industrial aggregate also excludes agriculture, fishing and trapping, private household services, religious organizations and military personnel. The table publishes seasonally adjusted estimates, leaving series without a clear seasonal pattern unadjusted.

| Extract | Source and publication date | Months kept | Series per month | Rows |
| --- | --- | --- | ---: | ---: |
| [study.csv](../data/study.csv) | [Statistics Canada table 14-10-0223-01](https://doi.org/10.25318/1410022301-eng), 26 November 2026 | January 2015–December 2024 | 9 national and 39 regional | 5,760 |
| [original.csv](../data/original.csv) | [Employment Trends](https://www.kaggle.com/datasets/noeyislearning/employment-trends), version 1, 29 November 2024 | January 2015–September 2024 | 9 national | 1,053 |

The official archive spans January 2001 through September 2026. The file cited by the course project spans January 2001 through September 2024. Its [Kaggle metadata](https://api.kaggle.com/v1/datasets/metadata/noeyislearning/employment-trends) identifies SEPH. Comparing January 2001 across the files matched all 756 vector IDs on geography, measure, industry, unit, scale and table coordinate. The [September 2024 release](https://www150.statcan.gc.ca/n1/daily-quotidien/241128/dq241128b-eng.htm) provides historical context.

Statistics Canada revises earlier estimates. Of the 1,053 national observations common to the two extracts, **1,052 differ in value**. The [replication](replication.md) separates those revisions from the effect of including October through December 2024.

## Record definition

One row represents a unique `month` (YYYY-MM), `geo` (published English name) and `naics` (industry code, read as text). The `employees` column retains the published integer for *Employment for all employees*, measured in persons at unit scale. The earnings measure in the same table is excluded. Each `vector` identifies one series across months and releases.

| Industry code | Published coverage | Geography retained |
| --- | --- | --- |
| `00-91N` | Industrial aggregate including unclassified businesses | Canada and all 13 provinces and territories |
| `11-33N`, `41-91N` | Goods producing and service producing industries | Canada |
| `21`, `23`, `31-33` | Mining, quarrying and oil and gas extraction, construction, manufacturing | Canada |
| `48-49` | Transportation and warehousing | Canada |
| `62`, `72` | Health care and social assistance, accommodation and food services | Canada and all 13 provinces and territories |

Regional observations appear only in the study extract. The broad totals overlap their components, and the selected industries cover only part of each total. Use the published aggregate for an economy-wide estimate.

The `quality` column preserves the source `STATUS`, including a blank where present. The table's metadata defines A as excellent, B as very good, C as good, D as acceptable and E as use with caution. The study contains 3,196 A, 2,467 B, 95 C, one D and one E. The last two flags concern accommodation and food services in the Northwest Territories in June 2020 and June 2022, respectively. The original extract contains 595 A, 455 B and three C.

## Rebuild from local archives

The supplied extracts support offline analysis. Rebuilding them requires Python 3.11 or later with the standard library. From the repository root, download the two archives to a separate directory.

```sh
mkdir -p ../payroll-sources
curl -fL 'https://www150.statcan.gc.ca/n1/tbl/csv/14100223-eng.zip' \
  -o ../payroll-sources/14100223.zip
curl -fL 'https://api.kaggle.com/v1/datasets/download/noeyislearning/employment-trends?datasetVersionNumber=1' \
  -o ../payroll-sources/employment-trends.zip

python3 analysis/prepare.py --study ../payroll-sources/14100223.zip \
  --original ../payroll-sources/employment-trends.zip --out ../payroll-sources/rebuilt
cmp data/study.csv ../payroll-sources/rebuilt/study.csv
cmp data/original.csv ../payroll-sources/rebuilt/original.csv
python3 -m unittest discover -s tests -p 'test_prepare.py' -v
```

**The Statistics Canada download URL rolls forward with each release.** A newer archive or a repackaged ZIP will fail the digest check. For an exact rebuild use a retained copy of the release below. If unavailable, verify the supplied extracts against their hashes. Treat any new release as a separate study update and review revised values before changing the pins.

The [extractor](../analysis/prepare.py) checks each ZIP and CSV member before filtering. It enforces the source columns, measurement units, complete key set and one-to-one series and vector mapping. Missing, suppressed, unreliable or nonpositive counts in selected series stop the build. No gaps are filled. Both extracts pass validation before the program replaces files in the output directory (default `data/`). Rows are sorted by month, geography and industry and written as UTF-8 with LF line endings.

| File | SHA-256 |
| --- | --- |
| Statistics Canada ZIP | `e6650b60e06dda3a5a1180ffc9c97e41799fb740739c5f7eb41fce2410eea0e5` |
| ↳ `14100223.csv` | `6c17cf4c8f885188a19dc52eb1d3ced1534aa1c29d5b5ca21927b59626682b1b` |
| Kaggle ZIP | `0135dbd148d90f46ae3e5b104f9e99f9f55cb66d6d71288092fa2e51f9e8077b` |
| ↳ `employment_trends.csv` | `8fc42733568a1e9c2567b07cdf3827231fe30684a3a71359dd74433bc3301be8` |
| `data/study.csv` | `0935963dcef59a0fbee88e30a595a05edf58adfe3c95b3bdab9de60aff6ec939` |
| `data/original.csv` | `94fba596527bb3d31133636e0174f8fffd8ba42b02d11644270cbc19cfe2e864` |

## Source acknowledgement

[Kaggle's version record](https://api.kaggle.com/v1/datasets/view/noeyislearning/employment-trends) lists Francis (`noeyislearning`), dataset 6190363, version 1, under CC0-1.0. The underlying Statistics Canada data retain the following [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/terms-conditions/open-licence) notices.

> Source: Statistics Canada, Table 14-10-0223-01, *Employment and average weekly earnings (including overtime) for all employees by province and territory, monthly, seasonally adjusted*, January 2015 to September 2024 (original) and January 2015 to December 2024 (study). Reproduced and distributed on an "as is" basis with the permission of Statistics Canada.

> Adapted from Statistics Canada, Table 14-10-0223-01, *Employment and average weekly earnings (including overtime) for all employees by province and territory, monthly, seasonally adjusted*, January 2015 to September 2024 (original) and January 2015 to December 2024 (study). This does not constitute an endorsement by Statistics Canada of this product.
