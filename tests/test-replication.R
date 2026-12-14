# Run from the repository root with Rscript --vanilla tests/test-replication.R
options(warn = 2)
source("analysis/replication.R")

original <- read.csv("data/original.csv", stringsAsFactors = FALSE)
study <- read.csv("data/study.csv", stringsAsFactors = FALSE)
out <- replication(original, study)
stopifnot(identical(names(out), c(
  "naics", "original_early", "original_late", "original_pct", "revised_early",
  "revised_late57", "revised_pct57", "revised_late60", "revised_pct60",
  "revision_pp", "extension_pp"
)))

# Means transcribed from Table 1, page 3 of final_project.pdf. Round only for
# this check. Keep both releases at full precision in the analysis.
published <- data.frame(
  naics = c("11-33N", "41-91N", "21", "23", "31-33", "48-49", "62", "72"),
  early = c(2889377.2, 13164625.0, 201091.7, 1002135.4, 1525439.3, 746500.0, 1959342.0, 1292906.5),
  late  = c(2994051.2, 13783696.4, 201460.0, 1095392.3, 1531177.2, 798430.5, 2206168.8, 1160107.5)
)
stopifnot(identical(out$naics, published$naics),
          identical(round(out$original_early, 1), published$early),
          identical(round(out$original_late, 1), published$late),
          max(abs(out$original_pct + out$revision_pp + out$extension_pp - out$revised_pct60)) < 1e-12)

# Independently count the rows and recompute Welch's early-minus-late contrast
# from the unrounded sample moments, including both terms in the df denominator.
welch <- archival_welch(original)
stopifnot(identical(welch$naics, published$naics[1:2]),
          all(welch$n_early == 60), all(welch$n_late == 57))
for (i in 1:2) {
  rows <- original[original$geo == "Canada" & original$naics == welch$naics[i], ]
  a <- rows$employees[rows$month < "2020-01"]
  b <- rows$employees[rows$month >= "2020-01"]
  u <- var(a) / length(a)
  v <- var(b) / length(b)
  statistic <- (mean(a) - mean(b)) / sqrt(u + v)
  df <- (u + v)^2 / (u^2 / (length(a) - 1) + v^2 / (length(b) - 1))
  stopifnot(length(a) == 60, length(b) == 57,
            abs(welch$statistic[i] - statistic) < 1e-11,
            abs(welch$df[i] - df) < 1e-10,
            abs(welch$p_value[i] - 2 * pt(-abs(statistic), df)) < 1e-15)
}
stopifnot(max(abs(welch$p_value - c(1.435184476619e-5, 9.847103873584e-6))) < 1e-15)

# A changed baseline makes the revised denominator observable. An extreme
# fourth quarter isolates the 3/60 contribution from the extended window.
old <- original
new <- study
old$employees <- ifelse(old$month < "2020-01", 100L, 120L)
new$employees <- ifelse(new$month < "2020-01", 200L,
                        ifelse(new$month <= "2024-09", 220L, 420L))
new$employees[new$geo != "Canada" | new$naics == "00-91N"] <- 999999L
sim <- replication(old[nrow(old):1, ], new[nrow(new):1, ])
stopifnot(all(sim$revised_late60 == 230), all(abs(sim$original_pct - 20) < 1e-12),
          all(abs(sim$revised_pct57 - 10) < 1e-12), all(abs(sim$revision_pp + 10) < 1e-12),
          all(abs(sim$extension_pp - 5) < 1e-12))

# Missing or repeated months must not silently change the denominators.
fails <- function(expr) inherits(try(expr, silent = TRUE), "try-error")
first <- which(old$naics == "11-33N")[1]
last <- which(new$geo == "Canada" & new$naics == "72" & new$month == "2024-12")
stopifnot(fails(replication(old[-first, ], new)), fails(replication(old, new[-last, ])),
          fails(replication(rbind(old, old[first, ]), new)))
bad <- old
bad$month[first] <- "2015-02"
stopifnot(fails(replication(bad, new)))
bad <- new
bad$vector[bad$geo == "Canada" & bad$naics == "72"] <- "v999"
stopifnot(fails(replication(old, bad)))
for (value in list(NA, Inf, 0, -1, 23.5)) {
  bad <- new
  bad$employees[last] <- value
  stopifnot(fails(replication(old, bad)))
}
cat("Replication checks passed for all 16 archived means, both Welch calculations and both change components.\n")
