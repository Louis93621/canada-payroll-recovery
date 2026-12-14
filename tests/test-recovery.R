options(warn = 2)
source("analysis/study.R")

fails <- function(expr) inherits(try(force(expr), silent = TRUE), "try-error")
stopifnot(first_run(c(FALSE, TRUE, FALSE, TRUE, TRUE, TRUE), 3) == 4,
          is.na(first_run(c(FALSE, TRUE, TRUE), 3)), is.na(first_run(logical(), 1)),
          fails(first_run(c(TRUE, NA), 1)), fails(first_run(TRUE, 0)))

# Low ties go to the first month. Two right-edge months cannot confirm three.
d <- data.frame(month = months, geo = "Canada", naics = "72", employees = 100L)
d$employees[63:118] <- 90L
r <- recovery(d)
stopifnot(r$low_month == "2020-03", r$first == "2024-11", is.na(r$sustained),
          fails(recovery(d[-1, ])), fails(recovery(d[120:1, ])))
d$employees[118] <- 100L
r <- recovery(d)
stopifnot(r$sustained == "2024-10", r$confirmed == "2024-12", r$later_below == 0)
d$employees[64:66] <- 100L
d$employees[90] <- 60L
r <- recovery(d)
stopifnot(r$sustained == "2020-04", r$later_below == 51, r$low == 90L)
d$employees[] <- 100L
stopifnot(is.na(recovery(d)$sustained))

tables <- study()
p <- tables$recovery
row <- function(code, base = "feb2020") p[p$naics == code & p$reference == base, ]
overall <- row("00-91N")
stopifnot(overall$base == 17101811, overall$low_month == "2020-05", overall$low == 13780363,
          overall$first == "2021-12", overall$sustained == "2022-02", overall$confirmed == "2022-04",
          overall$end_gap == 1203603, row("00-91N", "avg2019")$sustained == "2021-11",
          row("31-33")$later_below == 5, is.na(row("31-33", "avg2019")$sustained),
          row("72")$end_gap == -37970, is.na(row("72")$first),
          row("62")$end_gap == 316109, row("62")$confirmed == "2021-04")
regional_table <- tables$regions
counts <- vapply(regional, function(code) sum(regional_table$naics == code & regional_table$gap > 0), 0L)
stopifnot(identical(unname(counts), c(13L, 13L, 4L)), all(regional_table$base_quality %in% LETTERS[1:3]))
for (name in c("study", "original")) {
  file <- tempfile(fileext = ".csv")
  records <- readLines(file.path("data", paste0(name, ".csv")))
  writeLines(c(records[-2], records[3]), file)
  stopifnot(fails(read_panel(file, original = name == "original")))
  unlink(file)
}
message("Calendar, baseline, holdout window and regional checks passed.")
