source("analysis/recovery.R")
source("analysis/replication.R")
source("analysis/inference.R")

study <- function(folder = "data") {
  current <- read_panel(file.path(folder, "study.csv"))
  original <- read_panel(file.path(folder, "original.csv"), original = TRUE)
  canada <- function(code) current[current$geo == "Canada" & current$naics == code, ]
  for (code in national) {
    stopifnot(identical(unique(canada(code)$vector), unique(original$vector[original$naics == code])))
  }
  paths <- lapply(national, function(code) {
    d <- canada(code)
    rbind(recovery(d, "feb2020"), recovery(d, "avg2019"))
  })
  inference <- lapply(c("11-33N", "41-91N"), function(naics) {
    d <- canada(naics)
    data.frame(naics, period_inference(d$month, d$employees))
  })
  list(recovery = do.call(rbind, paths), regions = regional_changes(current),
       replication = replication(original, current), inference = do.call(rbind, inference),
       archival_welch = archival_welch(original))
}
