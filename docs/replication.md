# Reproducing the archived employment comparison

All **16 national means** in Table 1 of the [original STAT 184 PDF, page 3](../final_project.pdf#page=3) match the [Kaggle extract](../data/original.csv) to the displayed decimal place. The largest change after updating the data is in transportation and warehousing. Its later-period average was 6.96% above the earlier average in the original data. Revised estimates for the same months raise that figure to 9.36%. Including the final quarter of 2024 raises it to 9.67%.

## Which months did the original report cover?

The [Quarto source](../final_project.qmd) sets December 2024 as an upper bound. The [course dataset](https://www.kaggle.com/datasets/noeyislearning/employment-trends) ends in September 2024. This leaves **60 earlier months** from January 2015 through December 2019 and **57 later months** from January 2020 through September 2024. October through December 2024 are absent from the original file. Replacing missing values in existing rows with zero could never add those months.

The eight selected national series contain complete employee counts throughout those 117 months. The replication checks each monthly key and keeps the original observations. It excludes the all-industry aggregate `00-91N`, which the original narrative mentions but Table 1 omits. The broad goods and services series are published totals. Their six selected component industries cover only part of the economy. Adding the eight rows together would double-count employment.

## Separating revisions from three more months

For each series, the measure is `100 × (later mean / earlier mean − 1)`. Each monthly payroll count has equal weight. The [revised extract](../data/study.csv) uses [Statistics Canada table 14-10-0223-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410022301). The same national vector identifies the series in both releases.

| Industry (NAICS) | Original, 57 months (%) | Revised, 57 months (%) | Revised, 60 months (%) | Revision (pp) | Extension (pp) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Goods producing (11-33N) | 3.623 | 3.631 | 3.873 | +0.008 | +0.242 |
| Service producing (41-91N) | 4.703 | 4.941 | 5.304 | +0.238 | +0.363 |
| Mining, quarrying, oil and gas (21) | 0.183 | 0.179 | 0.516 | −0.005 | +0.337 |
| Construction (23) | 9.306 | 9.325 | 9.778 | +0.019 | +0.453 |
| Manufacturing (31-33) | 0.376 | 0.381 | 0.480 | +0.005 | +0.099 |
| Transportation and warehousing (48-49) | 6.957 | 9.357 | 9.668 | +2.401 | +0.311 |
| Health care and social assistance (62) | 12.597 | 13.020 | 13.558 | +0.423 | +0.538 |
| Accommodation and food services (72) | −10.271 | −10.254 | −9.721 | +0.017 | +0.533 |

**Revision** changes the source release for both means while holding both date ranges fixed. **Extension** adds October, November and December 2024 to the revised later mean while keeping the revised earlier mean fixed. The two changes in percentage points sum to the total shift before display rounding. All eight comparisons retain their original direction.

## Checking the historical test arithmetic

The following checks reproduce the historical assumption of independent months for context only. The original report uses **earlier minus later** for the Welch statistic, so higher later means produce negative statistics. The [base R implementation](../analysis/replication.R) passes the unrounded monthly observations to a two-sided Welch test. The [tests](../tests/test-replication.R) independently calculate both statistics, degrees of freedom and tail probabilities from sample moments.

| National series | Recomputed t | Degrees of freedom | Two-sided p | PDF code output using rounded inputs |
| --- | ---: | ---: | ---: | ---: |
| Goods producing | −4.635952 | 76.552553 | 1.435184 × 10⁻⁵ | 1.413491 × 10⁻⁵ |
| Service producing | −4.750957 | 73.135238 | 9.847104 × 10⁻⁶ | 9.883686 × 10⁻⁶ |

Three discrepancies explain the conflicting numbers on [pages 7–9](../final_project.pdf#page=7).

- The goods calculation uses `2 * pt(-4.64, 76.55)`. The prose also quotes 7.067453 × 10⁻⁶, the single-tail area for those inputs. The results section gives approximately 0.000001, which agrees with neither calculation.
- The services calculation uses `2 * pt(-4.75, 73.13)`. The accompanying sentence gives 113.85 degrees of freedom. The unrounded observations give 73.135238.
- The numerical substitutions for degrees of freedom omit the plus sign between the two denominator terms. For services the second term is approximately 3.853 × 10¹⁸. The report prints 3.86 × 10¹⁹. With `u = var(earlier) / 60` and `v = var(later) / 57`, the formula is `(u + v)^2 / (u^2 / 59 + v^2 / 56)`.

Adjacent months can share trends and shocks. The small tail probabilities depend on the independence assumption. January 2020 is a calendar split that includes both the downturn and recovery in the later window. This comparison cannot isolate a causal effect of the pandemic. See the [time-series uncertainty notes](inference.md) for the separate analysis of the complete five-year windows.

## Reproduce locally

Run from the repository root using the supplied extracts and base R.

```sh
Rscript --vanilla tests/test-replication.R
```

```r
source("analysis/replication.R")
original <- read.csv("data/original.csv")
study <- read.csv("data/study.csv")
replication(original, study)
archival_welch(original)
```
