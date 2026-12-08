# References for the regression diagnostics (build .130): node --test calculator/tests/diagnostics.test.mjs
# Rscript calculator/tests/r/diagnostics-reference.R  →  calculator/tests/data/diagnostics-reference.json
# The 1978 automobile data (Stata's auto.dta, downloaded by the validation runner into tests/validation/.cache/).
# Influence: stats::influence.measures. Breusch–Pagan: lmtest::bptest (studentize = FALSE is Stata's default "normal";
# studentize = TRUE is Koenker's N·R², Stata's iid). RESET: lmtest::resettest. White: N·R² of e² on the regressors,
# their squares and cross-products. linktest: lm / glm on the prediction and its square. lrtest: lmtest::lrtest.
suppressMessages({ library(haven); library(lmtest) })
here <- dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE)))
a <- as.data.frame(read_dta(file.path(here, "..", "validation", ".cache", "auto.dta")))
a$foreign <- as.numeric(a$foreign); a$fm <- a$foreign * a$mpg
aux_ess <- function(v, Z) { m <- lm(v ~ Z); sum((fitted(m) - mean(v))^2) }
one <- function(f, cols) {
  m <- lm(f, data = a); n <- nobs(m); e <- resid(m); s2 <- sum(e^2) / n; X <- model.matrix(m)[, -1, drop = FALSE]
  Zp <- X; k <- ncol(X); for (i in 1:k) for (j in i:k) Zp <- cbind(Zp, X[, i] * X[, j]); q <- qr(Zp); Zp <- Zp[, q$pivot[1:q$rank], drop = FALSE]
  im <- influence.measures(m); h <- hatvalues(m)
  yh <- fitted(m); hat2 <- yh^2; lk <- lm(a$price ~ yh + hat2)
  list(
    n = n, b = unname(coef(m)),
    h = unname(h), rstandard = unname(rstandard(m)), rstudent = unname(rstudent(m)), cooksd = unname(cooks.distance(m)),
    dfits = unname(dffits(m)), covratio = unname(covratio(m)), dfbetas = unname(dfbetas(m)), welsch = unname(dffits(m) * sqrt((n - 1) / (1 - h))),
    stdr = unname(sigma(m) * sqrt(1 - h)),
    bp_fitted = unname(bptest(m, varformula = ~ fitted(m), studentize = FALSE)$statistic),
    bp_rhs = unname(bptest(m, studentize = FALSE)$statistic),
    bp_each = sapply(seq_len(ncol(X)), function(j) aux_ess(e^2 / s2, X[, j]) / 2),
    koenker_fitted = unname(bptest(m, varformula = ~ fitted(m))$statistic),
    f_fitted = unname(summary(lm(e^2 ~ fitted(m)))$fstatistic[1]),
    reset_fitted = unname(resettest(m, power = 2:4, type = "fitted")$statistic),
    reset_rhs = unname(resettest(m, power = 2:4, type = "regressor")$statistic), reset_rhs_df = unname(resettest(m, power = 2:4, type = "regressor")$parameter),
    white = n * summary(lm(e^2 ~ Zp))$r.squared, white_df = ncol(Zp),
    link = unname(coef(lk)), link_se = unname(sqrt(diag(vcov(lk))))
  )
}
A <- one(price ~ weight + foreign + mpg + fm)
B <- one(price ~ weight + mpg)
mA <- lm(price ~ weight + foreign + mpg + fm, data = a); mB <- lm(price ~ weight, data = a)
lr <- lrtest(mB, mA)
g <- glm(foreign ~ weight + mpg, data = a, family = binomial); xb <- predict(g, type = "link"); xb2 <- xb^2
gl <- glm(a$foreign ~ xb + xb2, family = binomial)
out <- list(A = A, B = B, lr = list(chi2 = lr$Chisq[2], df = lr$Df[2]), logit_link = list(b = unname(coef(gl)), se = unname(sqrt(diag(vcov(gl))))))
writeLines(jsonlite::toJSON(out, digits = I(17), auto_unbox = TRUE), file.path(here, "..", "data", "diagnostics-reference.json"))
cat("wrote diagnostics-reference.json\n")
