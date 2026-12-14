# Use published series directly. Aggregates overlap their constituent industries.
national <- c("00-91N", "11-33N", "41-91N", "21", "23", "31-33", "48-49", "62", "72")
regional <- c("00-91N", "62", "72")
regions <- c("Newfoundland and Labrador", "Prince Edward Island", "Nova Scotia",
             "New Brunswick", "Quebec", "Ontario", "Manitoba", "Saskatchewan",
             "Alberta", "British Columbia", "Yukon", "Northwest Territories", "Nunavut")
months <- format(seq(as.Date("2015-01-01"), as.Date("2024-12-01"), by = "month"), "%Y-%m")

read_panel <- function(path, original = FALSE) {
  d <- read.csv(path, colClasses = "character", na.strings = NULL)
  stopifnot(identical(names(d), c("month", "geo", "naics", "employees", "quality", "vector")),
            all(grepl("^[1-9][0-9]*$", d$employees)), all(d$quality %in% c("", LETTERS[1:5])),
            all(grepl("^v[1-9][0-9]*$", d$vector)))
  d$employees <- as.integer(d$employees)
  expected <- paste("Canada", national)
  if (!original) expected <- c(expected, as.vector(outer(regions, regional, paste)))
  calendar <- if (original) head(months, 117) else months
  keys <- paste(d$geo, d$naics)
  stopifnot(!anyNA(d), setequal(keys, expected),
            nrow(d) == length(expected) * length(calendar), all(d$month %in% calendar),
            !anyDuplicated(d[c("geo", "naics", "month")]),
            nrow(unique(data.frame(keys, d$vector))) == length(expected),
            length(unique(d$vector)) == length(expected))
  d[order(d$month), ]
}

# A completed run is dated by its first month. Later reversals remain possible.
first_run <- function(above, width) {
  stopifnot(is.logical(above), !anyNA(above), length(width) == 1, is.finite(width),
            width > 0, width == as.integer(width))
  runs <- rle(above)
  i <- which(runs$values & runs$lengths >= width)[1]
  if (is.na(i)) return(NA_integer_)
  cumsum(runs$lengths)[i] - runs$lengths[i] + 1L
}

recovery <- function(d, reference = c("feb2020", "avg2019")) {
  reference <- match.arg(reference)
  x <- d$employees
  stopifnot(identical(d$month, months), length(unique(d$naics)) == 1,
            all(d$geo == "Canada"), all(is.finite(x)), all(x > 0))
  base <- if (reference == "feb2020") x[months == "2020-02"] else mean(x[substr(months, 1, 4) == "2019"])
  window <- which(months >= "2020-03" & months <= "2020-12")
  low <- window[which.min(x[window])]
  after <- which(seq_along(x) > low)
  crossing <- function(n) {
    if (x[low] >= base) return(NA_integer_)
    low + first_run(x[after] >= base, n)
  }
  start <- crossing(3L)
  confirmation <- start + 2L
  percent <- function(v) 100 * (v / base - 1)
  data.frame(naics = d$naics[1], reference, base, low_month = months[low], low = x[low],
             low_pct = percent(x[low]), first = months[crossing(1L)],
             sustained = months[start], confirmed = months[confirmation],
             six_months = months[crossing(6L)],
             later_below = if (is.na(start)) NA_integer_ else sum(x[seq_along(x) > confirmation] < base),
             end = tail(x, 1), end_gap = tail(x, 1) - base, end_pct = percent(tail(x, 1)))
}

regional_changes <- function(d) {
  group <- function(geo, naics) {
    z <- d[d$geo == geo & d$naics == naics, ]
    stopifnot(identical(z$month, months))
    b <- match("2020-02", z$month)
    e <- match("2024-12", z$month)
    base <- z$employees[b]
    end <- z$employees[e]
    data.frame(geo, naics, base, end, gap = end - base, pct = 100 * (end / base - 1),
               base_quality = z$quality[b], end_quality = z$quality[e])
  }
  do.call(rbind, lapply(regional, function(code) do.call(rbind, lapply(regions, group, naics = code))))
}
