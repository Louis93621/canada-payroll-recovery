# Match the national series used in Table 1 of the archived report.
replication_series <- function(data, code, end_month) {
  required <- c("month", "geo", "naics", "employees", "vector")
  if (!is.data.frame(data) || anyDuplicated(names(data)) || !all(required %in% names(data))) {
    stop("Expected one employment table with month, geo, naics, employees and vector")
  }
  keep <- data$geo %in% "Canada" & data$naics %in% code
  rows <- data[keep, required]
  months <- format(seq(as.Date("2015-01-01"), as.Date(paste0(end_month, "-01")), by = "month"),
                   "%Y-%m")
  if (nrow(rows) != length(months) || anyNA(rows$month) || !setequal(rows$month, months)) {
    stop("Expected one national observation per month through ", end_month, " for ", code)
  }
  if (anyNA(rows$vector) || any(!nzchar(rows$vector)) || length(unique(rows$vector)) != 1L) {
    stop("Expected one series identifier for ", code)
  }
  x <- rows$employees
  if (!is.numeric(x) || any(!is.finite(x)) || any(x <= 0 | x != floor(x))) {
    stop("Expected positive integer employee counts for ", code)
  }
  rows[match(months, rows$month), ]
}

replication <- function(original, study) {
  codes <- c("11-33N", "41-91N", "21", "23", "31-33", "48-49", "62", "72")
  change <- function(early, late) 100 * (late / early - 1)
  one <- function(naics) {
    old <- replication_series(original, naics, "2024-09")
    new <- replication_series(study, naics, "2024-12")
    if (old$vector[1] != new$vector[1]) stop("Series identifiers differ for ", naics)

    # Each vintage supplies its own 2015–2019 baseline. Hold the revised
    # baseline fixed when extending the second window through December.
    original_early <- mean(old$employees[1:60])
    original_late <- mean(old$employees[61:117])
    revised_early <- mean(new$employees[1:60])
    revised_late57 <- mean(new$employees[61:117])
    revised_late60 <- mean(new$employees[61:120])
    original_pct <- change(original_early, original_late)
    revised_pct57 <- change(revised_early, revised_late57)
    revised_pct60 <- change(revised_early, revised_late60)
    data.frame(naics, original_early, original_late, original_pct,
               revised_early, revised_late57, revised_pct57, revised_late60, revised_pct60,
               revision_pp = revised_pct57 - original_pct,
               extension_pp = revised_pct60 - revised_pct57)
  }
  do.call(rbind, lapply(codes, one))
}

# An arithmetic cross-check of the archived independent-month assumption only.
archival_welch <- function(original) {
  one <- function(naics) {
    counts <- replication_series(original, naics, "2024-09")$employees
    early <- counts[1:60]
    late <- counts[61:117]
    fit <- t.test(early, late, alternative = "two.sided", var.equal = FALSE)
    data.frame(naics, n_early = length(early), n_late = length(late),
               statistic = unname(fit$statistic), df = unname(fit$parameter), p_value = fit$p.value)
  }
  do.call(rbind, lapply(c("11-33N", "41-91N"), one))
}
