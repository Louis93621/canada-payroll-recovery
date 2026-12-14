# Synthetic monthly counts. Run from the project root with a standard R installation.
options(warn = 2)
source("analysis/inference.R")
months <- format(seq(as.Date("2015-01-01"), by = "month", length.out = 120), "%Y-%m")
fails <- function(expr) inherits(try(expr, silent = TRUE), "try-error")
near <- function(x, y) isTRUE(all.equal(x, y, tolerance = 1e-11))

levels_only <- rep(c(100L, 120L), each = 60L)
flat <- period_inference(months, levels_only)
stopifnot(identical(names(flat), c("lag", "difference", "se", "lower", "upper",
                                  "intercept", "iid_se", "residual_lag1")),
          identical(flat$lag, c(6L, 12L, 18L)), all(flat$intercept == 100),
          all(flat$difference == 20), all(flat$se == 0), all(flat$iid_se == 0),
          all(flat$lower == 20), all(flat$upper == 20), all(is.na(flat$residual_lag1)))

# Analytic check with only four nonzero residuals. For the mean contrast, the
# observation weights are -1/60 before 2020 and +1/60 thereafter. Only months
# 60 and 61 form a nonzero pair within 18 lags. Their signed product is +6/60^2.
y <- levels_only
i <- c(20, 60, 61, 100)
y[i] <- y[i] + c(2, -2, 3, -3)
out <- period_inference(months, y)
L <- c(6, 12, 18)
expected <- sqrt((26 + 12 * L / (L + 1)) / 60^2 * 120 / 118)
stopifnot(near(out$se, expected), near(out$iid_se, rep(sqrt(26 / (59 * 60)), 3)),
          near(out$residual_lag1, rep(-6 / 26, 3)),
          near(out$lower, 20 - qnorm(0.975) * expected),
          near(out$upper, 20 + qnorm(0.975) * expected))

# Three isolated pairs at the exact truncation lags. Each pair contributes
# twice its negative squared amplitude times the relevant Bartlett weight.
z <- levels_only
j <- c(1, 7, 30, 48, 80, 92)
z[j] <- z[j] + c(2, -2, 4, -4, 3, -3)
weight <- function(h) pmax(0, 1 - h / (L + 1))
variance <- (58 - 8 * weight(6) - 32 * weight(18) - 18 * weight(12)) / 60^2 * 120 / 118
stopifnot(near(period_inference(months, z)$se, sqrt(variance)))

# A level shift leaves the contrast fixed. Reversing time reverses its sign.
shifted <- period_inference(months, y + 1e6)
reversed <- period_inference(months, rev(y))
stopifnot(near(shifted$se, out$se), near(shifted$difference, out$difference),
          near(reversed$difference, -out$difference), near(reversed$se, out$se))

for (bad in list(rev(months), months[-1], c(months, "2025-01"), replace(months, 3, months[2]),
                 replace(months, 5, "2015-5"), replace(months, 77, NA), matrix(months))) {
  stopifnot(fails(period_inference(bad, y)))
}
for (bad in list(y[-120], matrix(y), as.character(y), replace(y, 2, 0), replace(y, 3, -1),
                 replace(y, 4, 1.5), replace(y, 5, NA), replace(y, 6, Inf))) {
  stopifnot(fails(period_inference(months, bad)))
}
cat("All period inference checks passed.\n")
