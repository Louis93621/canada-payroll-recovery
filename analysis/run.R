# From the repository root: Rscript --vanilla analysis/run.R [results_directory]
options(warn = 2)
source("analysis/study.R")
args <- commandArgs(trailingOnly = TRUE)
stopifnot(length(args) <= 1L)
out <- if (length(args)) args[1] else "results"
tables <- study()
dir.create(out, recursive = TRUE, showWarnings = FALSE)
for (name in names(tables)) {
  tab <- tables[[name]]
  digits <- if (name == "archival_welch") 11L else 6L
  numeric_cols <- vapply(tab, is.numeric, logical(1))
  tab[numeric_cols] <- lapply(tab[numeric_cols], round, digits = digits)
  write.csv(tab, file.path(out, paste0(name, ".csv")), row.names = FALSE, na = "")
  message(name, "   ", nrow(tab), " rows")
}
