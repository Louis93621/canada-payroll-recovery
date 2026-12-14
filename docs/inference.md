# Comparing two five-year averages

The descriptive quantity is the **2020–2024 monthly mean minus the 2015–2019
monthly mean** for one Canadian Survey of Employment, Payrolls and Hours (SEPH)
series. Each of the 120 months has equal weight. The result is in payroll
employees. For example, a difference of 500 means the second period averaged
500 more employees per month. It says nothing about how many distinct people
entered or left jobs.

## Why compare several standard errors?

Adjacent months can share economic shocks and persistent trends. The archived
Welch comparison allows different variances in the two periods but treats
months as independent. The follow-up keeps its mean contrast and estimates
uncertainty while allowing correlated monthly residuals. All three rows use
the same observations and point estimate. Their differences show sensitivity
to the chosen lag window.

The reported means describe the published months directly. The intervals
answer a separate, model-based question about how much the contrast might
vary across hypothetical repetitions of a monthly process. The working model
assumes a constant mean within each period and weak dependence in deviations
from those means. It allows changes in variance. A sustained trend, a sudden
shock followed by a recovery, seasonality or long-lived dependence can make
the model a poor description. Inspect the monthly trajectory and the residual
autocorrelation alongside the intervals.

January 2020 is a calendar boundary retained from the original study. The
later period includes months before the sharp employment declines and years
of recovery. No counterfactual or untreated comparison is available, so the
difference cannot identify a causal effect of COVID-19. These standard errors
also exclude the survey design, estimation procedures and later data revisions.
They cannot be interpreted as official SEPH sampling errors.

## Calculation

For each month, regress the published level on an intercept and an indicator
for January 2020 onward. Ordinary least squares with these two regressors gives
the two period means as fitted values. The [base R implementation](../analysis/inference.R)
uses that closed form to compute the residuals.

Let `X` have one row per month, `e[t]` be the residual and `s[t]` be the column
vector formed by transposing row `t` of `X` and multiplying by `e[t]`. With
`n = 120` months and `k = 2` coefficients, the covariance calculation is

```text
B       = inverse(X' X)
G[h]    = sum over t = h+1,…,n of s[t] s[t-h]'
w[h,L]  = 1 - h / (L + 1)
M[L]    = G[0] + sum over h = 1,…,L of w[h,L] (G[h] + G[h]')
V[L]    = (n / (n - k)) B M[L] B
```

This is the [Newey–West estimator](https://doi.org/10.2307/1913610) with
Bartlett weights, no prewhitening and a 120/118 degrees-of-freedom correction.
Lag products span the December 2019 to January 2020 boundary. Maximum lags
6, 12 and 18 months cover half a year, one year and a year and a half. The
reported uncertainty uses the square root of the second diagonal entry of
`V[L]`. Bounds use the standard normal 97.5th percentile. With only 120
months, the nominal 95% coverage is approximate and pointwise for one series
and one lag. No simultaneous coverage across industries or lags is implied.
The three windows are sensitivity checks for the same contrast.

## Interface and checks

From the repository root, provide one complete series with a consistent
geography, industry and unit. Use ordered character strings from `2015-01`
through `2024-12` and 120 finite positive whole-number counts. The function
rejects gaps, repeats, missing values and out-of-order months.

```r
source("analysis/inference.R")
period_inference(month, employees)
```

| Column | Meaning |
| --- | --- |
| `lag` | Largest monthly lag included in the covariance estimate |
| `difference` | Later average minus earlier average |
| `se` | Newey–West standard error of the difference |
| `lower`, `upper` | Pointwise 95% normal interval for the difference |
| `intercept` | Earlier monthly mean |
| `iid_se` | Welch reference standard error, the square root of the sum of the two sample variances divided by 60 each |
| `residual_lag1` | Sum of adjacent residual products divided by the full residual sum of squares, following R's `acf` convention |

If the levels are constant within both periods, residual autocorrelation is
undefined (`NA`) and the fitted standard errors are zero. This edge case
provides no information about survey precision.

Run `Rscript --vanilla tests/test-inference.R` for offline checks. The
[fixtures](../tests/test-inference.R) use isolated residual pairs with
hand-calculated contributions at the period boundary and at lags 6, 12 and
18. They also check time reversal, level shifts and invalid inputs.
