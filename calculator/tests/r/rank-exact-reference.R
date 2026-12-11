# build .132: the exact p-value of ranksum (Stata 17+ prints it for N <= 200), checked against coin::wilcox_test(distribution = "exact").
# Usage: Rscript tests/r/rank-exact-reference.R data.csv   (columns y and g = 0/1)
d <- read.csv(commandArgs(TRUE)[1])
# exact permutation distribution of the rank sum (midranks), by convolution over tie groups, as an independent check
r2 <- round(2 * rank(d$y)); g <- d$g == 0; n1 <- sum(g); S <- sum(r2)
tab <- table(r2); dp <- matrix(0, n1 + 1, S + 1); dp[1, 1] <- 1
for (v in as.integer(names(tab))) { t <- tab[[as.character(v)]]; nd <- dp
  for (k in 1:t) { if (k > n1) break; sh <- k * v; nd[(k + 1):(n1 + 1), (sh + 1):(S + 1)] <- nd[(k + 1):(n1 + 1), (sh + 1):(S + 1)] + choose(t, k) * dp[1:(n1 + 1 - k), 1:(S + 1 - sh)] }
  dp <- nd }
dist <- dp[n1 + 1, ]; t0 <- sum(r2[g]); E <- n1 * (nrow(d) + 1); s <- 0:S
cat("ranksum exact", sum(dist[abs(s - E) >= abs(t0 - E)]) / sum(dist), "\n")
if (requireNamespace("coin", quietly = TRUE)) print(coin::pvalue(coin::wilcox_test(y ~ factor(g), data = d, distribution = "exact")))
