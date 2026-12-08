# Reference values for tests/wild-bootstrap.test.mjs (build .126): the wild cluster restricted bootstrap (WCR) computed
# by brute force. Every bootstrap sample is built and refitted with lm.wfit, its clustered (CR1) standard error is
# computed from the definition (checked against sandwich::vcovCL), and the confidence interval is found by inverting
# the brute-force p-value. Nothing here shares code or algebra with the calculator's fast algorithm.
# When fwildclusterboot (boottest's R port) is installed, its p-values and intervals are stored too.
#   Rscript calculator/tests/r/wild-bootstrap-reference.R [library path]
args <- commandArgs(TRUE); if (length(args)) .libPaths(c(args[1], .libPaths()))
suppressMessages({ library(sandwich); library(jsonlite) })
have_fw <- requireNamespace("fwildclusterboot", quietly = TRUE)
out_dir <- file.path(dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE))), "..", "data")

set.seed(20261207)
make <- function(G, sizes) {
  cl <- rep(seq_len(G), sizes); n <- length(cl)
  x1 <- rnorm(n) + 0.6 * rnorm(G)[cl]; x2 <- runif(n); x3 <- rbinom(n, 1, 0.4)
  y <- 1 + 0.25 * x1 + 0 * x2 + 0.3 * x3 + rnorm(G, sd = 0.7)[cl] + rnorm(n) * (1 + 0.5 * abs(x1))
  data.frame(y = y, x1 = x1, x2 = x2, x3 = x3, cl = cl, w = round(runif(n, 0.5, 2), 4))
}
d1 <- make(8, rep(20, 8))                                 # 8 clusters: Rademacher draws are enumerated (2^8 = 256)
d2 <- make(30, sample(8:45, 30, replace = TRUE))          # 30 clusters of unequal size
X_of <- function(d) cbind(1, d$x1, d$x2, d$x3)

cr1_se <- function(X, y, w, cl, k) {
  sw <- sqrt(w); Xw <- X * sw; yw <- y * sw
  fit <- lm.fit(Xw, yw); b <- fit$coefficients; u <- yw - Xw %*% b
  bread <- solve(crossprod(Xw)); sc <- rowsum(Xw * as.vector(u), cl)
  G <- nrow(sc); n <- nrow(X); K <- ncol(X)
  V <- (G / (G - 1)) * ((n - 1) / (n - K)) * bread %*% crossprod(sc) %*% bread
  c(b = unname(b[k]), se = sqrt(V[k, k]))
}
# the bootstrap t statistics at null value r, for a G x B matrix of draws
boot_t <- function(X, y, w, cl, k, r, V) {
  Xr <- X[, -k, drop = FALSE]; sw <- sqrt(w)
  rf <- lm.fit(Xr * sw, (y - r * X[, k]) * sw); bt <- rf$coefficients
  fit_r <- as.vector(Xr %*% bt) + r * X[, k]; ur <- y - fit_r
  apply(V, 2, function(v) { ys <- fit_r + ur * v[cl]; s <- cr1_se(X, ys, w, cl, k); (s["b"] - r) / s["se"] })
}
# ties (the draws with every weight +1 or −1 reproduce |t|) are not counted, as in boottest and fwildclusterboot; a refit
# reproduces t only to rounding, so a tie is anything within 1e-9 of t
pval <- function(t, tb, ptype, tol = 1e-9 * max(1, abs(t))) if (ptype == "equaltail") 2 * min(mean(tb > t + tol), mean(tb < t - tol)) else mean(abs(tb) > abs(t) + tol)
ci_edge <- function(X, y, w, cl, k, V, ptype, alpha, b, se, dir) {
  inside <- function(r) { tb <- boot_t(X, y, w, cl, k, r, V); s <- cr1_se(X, y, w, cl, k); pval((s["b"] - r) / s["se"], tb, ptype) > alpha }
  lo <- b; hi <- NA
  for (j in 0:80) { r <- b + dir * se * 2^(j / 2); if (!inside(r)) { hi <- r; break }; lo <- r }
  for (it in 1:60) { m <- (lo + hi) / 2; if (inside(m)) lo <- m else hi <- m }
  (lo + hi) / 2
}
enum <- function(G) as.matrix(expand.grid(rep(list(c(1, -1)), G)))          # every sign pattern, one per row
WEBB <- c(-sqrt(1.5), -1, -sqrt(0.5), sqrt(0.5), 1, sqrt(1.5)); MAM <- c((1 - sqrt(5)) / 2, (1 + sqrt(5)) / 2)

cases <- list(
  list(id = "d1-x1-enum", data = "d1", k = 2, w = FALSE, type = "rademacher", ptype = "symmetric", r = 0),
  list(id = "d1-x3-enum", data = "d1", k = 4, w = FALSE, type = "rademacher", ptype = "symmetric", r = 0),
  list(id = "d1-x1-enum-weighted", data = "d1", k = 2, w = TRUE, type = "rademacher", ptype = "symmetric", r = 0),
  list(id = "d1-x1-enum-equaltail", data = "d1", k = 2, w = FALSE, type = "rademacher", ptype = "equaltail", r = 0),
  list(id = "d1-x1-enum-r", data = "d1", k = 2, w = FALSE, type = "rademacher", ptype = "symmetric", r = 0.5),
  list(id = "d2-x1-webb", data = "d2", k = 2, w = FALSE, type = "webb", ptype = "symmetric", r = 0),
  list(id = "d2-x2-webb-weighted", data = "d2", k = 3, w = TRUE, type = "webb", ptype = "symmetric", r = 0),
  list(id = "d2-cons-mammen", data = "d2", k = 1, w = FALSE, type = "mammen", ptype = "symmetric", r = 0)
)
B_draw <- 399
res <- lapply(cases, function(cs) {
  d <- get(cs$data); X <- X_of(d); w <- if (cs$w) d$w else rep(1, nrow(d)); G <- length(unique(d$cl))
  if (cs$type == "rademacher") { V <- t(enum(G)); codes <- NULL }
  else { codes <- matrix(if (cs$type == "webb") sample(0:5, G * B_draw, TRUE) else sample(0:1, G * B_draw, TRUE, prob = c((sqrt(5) + 1) / (2 * sqrt(5)), 1 - (sqrt(5) + 1) / (2 * sqrt(5)))), nrow = G)
         V <- if (cs$type == "webb") matrix(WEBB[codes + 1], nrow = G) else matrix(MAM[codes + 1], nrow = G) }
  s <- cr1_se(X, d$y, w, d$cl, cs$k)
  if (!cs$w) { vc <- sandwich::vcovCL(lm(y ~ x1 + x2 + x3, data = d), cluster = ~cl, type = "HC1"); stopifnot(abs(sqrt(vc[cs$k, cs$k]) - s["se"]) < 1e-10 * s["se"]) }
  tb <- boot_t(X, d$y, w, d$cl, cs$k, cs$r, V); t0 <- (s["b"] - cs$r) / s["se"]
  lo <- ci_edge(X, d$y, w, d$cl, cs$k, V, cs$ptype, 0.05, s["b"], s["se"], -1)
  hi <- ci_edge(X, d$y, w, d$cl, cs$k, V, cs$ptype, 0.05, s["b"], s["se"], 1)
  out <- c(cs, list(B = ncol(V), b = unname(s["b"]), se = unname(s["se"]), t = unname(t0), p = pval(t0, tb, cs$ptype), ci = c(lo, hi),
                    codes = if (is.null(codes)) NULL else t(codes)))
  if (have_fw && cs$type == "rademacher") {
    fit <- lm(y ~ x1 + x2 + x3, data = d, weights = if (cs$w) w else NULL)
    pn <- c("(Intercept)", "x1", "x2", "x3")[cs$k]
    bt <- suppressWarnings(fwildclusterboot::boottest(fit, param = pn, clustid = "cl", B = 9999, type = "rademacher", r = cs$r,
                         p_val_type = if (cs$ptype == "equaltail") "equal-tailed" else "two-tailed", tol = 1e-10, maxiter = 200))
    out$fw <- list(p = bt$p_val, ci = unname(bt$conf_int), t = unname(bt$t_stat))
  }
  out
})
# the robustness table's other columns on d1 (8 clusters): p-values and 95% intervals from lmtest / sandwich
suppressMessages(library(lmtest))
m1 <- lm(y ~ x1 + x2 + x3, data = d1); G1 <- length(unique(d1$cl))
col <- function(V, df) { ct <- coeftest(m1, vcov = V, df = df); ci <- coefci(m1, vcov = V, df = df)
  lapply(setNames(2:4, c("x1", "x2", "x3")), function(j) list(p = unname(ct[j, 4]), lo = unname(ci[j, 1]), hi = unname(ci[j, 2]))) }
table <- list(classical = col(vcov(m1), m1$df.residual), hc1 = col(vcovHC(m1, type = "HC1"), m1$df.residual),
              hc3 = col(vcovHC(m1, type = "HC3"), m1$df.residual), cr1 = col(vcovCL(m1, cluster = ~cl, type = "HC1"), G1 - 1))
dat <- lapply(list(d1 = d1, d2 = d2), function(d) as.list(d))
write_json(list(cases = res, data = dat, table = table, fwildclusterboot = have_fw), file.path(out_dir, "wild-bootstrap-reference.json"), digits = NA, auto_unbox = TRUE)
cat("wrote", length(res), "cases; fwildclusterboot:", have_fw, "\n")
