# Synthetic state data for the Influence panel's browser test (build .130): tests/data/diagnostics-states.csv
# 50 states; turnout depends on college and competitive, not on income, except that two states with very high income
# and high turnout make income look significant. Without the rows whose Cook's distance is above 4/N it is not.
set.seed(130)
n <- 50; college <- round(rnorm(n, 30, 6), 1); income <- round(rnorm(n, 60, 8), 1); competitive <- rbinom(n, 1, 0.3)
turnout <- round(40 + 0.6 * college + 4 * competitive + rnorm(n, 0, 3), 1)
hi <- c(2, 11)                       # Alaska, Hawaii: far out in income, high turnout
income[hi] <- c(98, 95); turnout[hi] <- turnout[hi] + c(11, 10)
d <- data.frame(state = state.name, turnout, college, income, competitive)
here <- dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE)))
write.csv(d, file.path(here, "..", "data", "diagnostics-states.csv"), row.names = FALSE)
m <- lm(turnout ~ college + income + competitive, data = d); cd <- cooks.distance(m)
print(summary(m)$coefficients); print(sort(cd, decreasing = TRUE)[1:5] ); cat("4/N =", 4 / n, "\n")
m2 <- update(m, subset = cd <= 4 / n); print(summary(m2)$coefficients); print(lmtest::bptest(m, ~ fitted(m), studentize = FALSE))
