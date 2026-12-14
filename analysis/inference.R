# One SEPH series. The later-minus-earlier mean difference is fixed across lags.
period_inference <- function(month, employees) {
  calendar <- sprintf("%04d-%02d", rep(2015:2024, each = 12L), rep(1:12, 10L))
  if (!is.character(month) || !is.null(dim(month)) || !identical(unname(month), calendar)) {
    stop("Expected every month from 2015-01 through 2024-12 once, in chronological order")
  }
  if (!is.numeric(employees) || !is.null(dim(employees)) || length(employees) != length(calendar) ||
      any(!is.finite(employees)) || any(employees <= 0 | employees != floor(employees))) {
    stop("Expected one positive integer employee count per month")
  }

  y <- as.double(employees)
  later <- seq_along(y) >= match("2020-01", calendar)
  x <- cbind(intercept = 1, later = as.integer(later))
  n <- nrow(x)
  k <- ncol(x)

  # Closed-form OLS for a constant and one binary regressor. Demeaning by
  # period also gives exact zero residuals for constant integer levels.
  before <- y[!later]
  after <- y[later]
  intercept <- mean(before)
  difference <- mean(after) - intercept
  residual <- y - ifelse(later, mean(after), intercept)
  iid_se <- sqrt(var(before) / length(before) + var(after) / length(after))
  rss <- sum(residual^2)
  if (!is.finite(rss)) stop("Employee counts exceed the supported numerical range")
  residual_lag1 <- if (rss > 0) sum(residual[-1L] * residual[-n]) / rss else NA_real_

  bread <- solve(crossprod(x))
  scores <- x * residual
  standard_error <- function(lag) {
    meat <- crossprod(scores)
    for (h in seq_len(lag)) {
      i <- seq_len(n - h)
      # Include adjacent months across the period boundary as in the original series.
      gamma <- crossprod(scores[i + h, , drop = FALSE], scores[i, , drop = FALSE])
      weight <- 1 - h / (lag + 1)
      meat <- meat + weight * (gamma + t(gamma))
    }
    covariance <- (n / (n - k)) * (bread %*% meat %*% bread)
    sqrt(max(0, covariance[2, 2]))
  }

  lag <- c(6L, 12L, 18L)
  se <- vapply(lag, standard_error, numeric(1))
  margin <- qnorm(0.975) * se
  data.frame(lag, difference, se, lower = difference - margin, upper = difference + margin,
             intercept, iid_se, residual_lag1)
}
