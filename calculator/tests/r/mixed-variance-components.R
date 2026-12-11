# mixed (build .132): variance-component SEs as Stata's mixed: observed information of -2 log L in (ln sd_k, atanh rho, ln sigma_e),
# fixed effects profiled (ML) or the REML criterion; delta method to the variance scale. Independent of the calculator.
suppressMessages({library(haven); library(numDeriv); library(lme4)})
C <- "tests/validation/.cache/"   # run from calculator/ after the validation tests have fetched pig.dta and childweight.dta
m2ll <- function(ph, y, X, Zs, grp, cov, reml) {
  k <- ncol(Zs); sd <- exp(ph[1:k]); r <- if (cov == "un") tanh(ph[k + 1]) else 0; se <- exp(ph[length(ph)])
  S <- diag(sd^2, k); if (cov == "un") S[1, 2] <- S[2, 1] <- r * sd[1] * sd[2]
  XtVX <- 0; XtVy <- 0; ld <- 0; parts <- list()
  for (j in unique(grp)) { i <- which(grp == j); Z <- Zs[i, , drop = FALSE]; Vj <- Z %*% S %*% t(Z) + diag(se^2, length(i))
    R <- chol(Vj); ld <- ld + 2 * sum(log(diag(R))); Vi <- chol2inv(R)
    XtVX <- XtVX + t(X[i, , drop = FALSE]) %*% Vi %*% X[i, , drop = FALSE]; XtVy <- XtVy + t(X[i, , drop = FALSE]) %*% Vi %*% y[i]
    parts[[length(parts) + 1]] <- list(i = i, Vi = Vi) }
  b <- solve(XtVX, XtVy); q <- 0; for (p in parts) { e <- y[p$i] - X[p$i, , drop = FALSE] %*% b; q <- q + sum(e * (p$Vi %*% e)) }
  n <- length(y); out <- ld + q + n * log(2 * pi); if (reml) out <- out + as.numeric(determinant(XtVX)$modulus) - ncol(X) * log(2 * pi)
  out }
run <- function(lab, y, X, Zs, grp, cov, reml, fit) {
  vc <- as.data.frame(VarCorr(fit)); k <- ncol(Zs)
  sdv <- vc$sdcor[is.na(vc$var2) & vc$grp != "Residual"]; if (cov == "un") sdv <- sdv[match(sub("_cons", "(Intercept)", colnames(Zs)), vc$var1[is.na(vc$var2) & vc$grp != "Residual"])]; ph <- log(sdv)
  if (cov == "un") ph <- c(ph, atanh(vc$sdcor[!is.na(vc$var2) & vc$grp != "Residual"]))
  ph <- c(ph, log(sigma(fit)))
  o <- optim(ph, m2ll, y = y, X = X, Zs = Zs, grp = grp, cov = cov, reml = reml, method = "BFGS", control = list(reltol = 1e-15, maxit = 2000))
  o <- optim(o$par, m2ll, y = y, X = X, Zs = Zs, grp = grp, cov = cov, reml = reml, method = "Nelder-Mead", control = list(reltol = 1e-16, maxit = 20000))
  ph <- o$par; Cv <- 2 * solve(hessian(m2ll, ph, y = y, X = X, Zs = Zs, grp = grp, cov = cov, reml = reml))
  cat(lab, "  -2ll/-2 =", formatC(-o$value / 2, digits = 10, format = "g"), "\n")
  sd <- exp(ph[1:k]); nm <- colnames(Zs)
  for (j in 1:k) { v <- sd[j]^2; s <- 2 * v * sqrt(Cv[j, j]); cat(sprintf("  var(%s) %.8g se %.8g CI %.8g %.8g\n", nm[j], v, s, v * exp(-qnorm(.975) * s / v), v * exp(qnorm(.975) * s / v))) }
  if (cov == "un") { r <- tanh(ph[k + 1]); cv <- r * sd[1] * sd[2]
    gr <- c(cv, cv, sd[1] * sd[2] * (1 - r^2)); s <- sqrt(sum(gr * (Cv[1:3, 1:3] %*% gr)))
    cat(sprintf("  cov %.8g se %.8g CI %.8g %.8g\n", cv, s, cv - qnorm(.975) * s, cv + qnorm(.975) * s)) }
  e <- length(ph); v <- exp(2 * ph[e]); s <- 2 * v * sqrt(Cv[e, e])
  cat(sprintf("  var(Residual) %.8g se %.8g CI %.8g %.8g\n", v, s, v * exp(-qnorm(.975) * s / v), v * exp(qnorm(.975) * s / v))) }
ctl <- lmerControl(optimizer = "bobyqa", optCtrl = list(rhoend = 1e-14, maxfun = 1e5))
p <- read_dta(paste0(C, "pig.dta")); y <- p$weight; X <- cbind(1, p$week); g <- p$id
run("ME-mixed-1", y, X, cbind(`_cons` = rep(1, nrow(p))), g, "id", FALSE, lmer(weight ~ week + (1 | id), p, REML = FALSE, control = ctl))
Zs <- cbind(week = p$week, `_cons` = 1)
run("ME-mixed-2", y, X, Zs, g, "ind", FALSE, lmer(weight ~ week + (0 + week | id) + (1 | id), p, REML = FALSE, control = ctl))
run("ME-mixed-3", y, X, Zs, g, "un", FALSE, lmer(weight ~ week + (week | id), p, REML = FALSE, control = ctl))
run("ME-mixed-4", y, X, Zs, g, "ind", TRUE, lmer(weight ~ week + (0 + week | id) + (1 | id), p, REML = TRUE, control = ctl))
cw <- read_dta(paste0(C, "childweight.dta")); cw$age2 <- cw$age^2
run("ME-mixed-7", cw$weight, cbind(1, cw$age, cw$age2), cbind(age = cw$age, `_cons` = 1), cw$id, "ind", FALSE, lmer(weight ~ age + age2 + (0 + age | id) + (1 | id), cw, REML = FALSE, control = ctl))
