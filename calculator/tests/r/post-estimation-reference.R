# Build .124: references for the console's post-estimation commands and the models it fits itself
# (tests/post-estimation.test.mjs). A synthetic dataset (no real data) is generated here, written to
# tests/data/post-estimation.csv, and each statistic is computed independently in R:
#   regress / test / testparm / estat ic / predict   lm(), Wald tests by hand, logLik(), AIC(), BIC()
#   multiway clustering                               sandwich::vcovCL(type = "HC1", multi0 = FALSE)
#   probit, cloglog glm, nbreg, oprobit               the maximum by optim / glm, observed information by numDeriv::hessian
#   poisson with exposure()                           glm(offset = log(ex))
#   margins dydx() / at()                             averages of the predictions, delta method with numDeriv::jacobian
# Rscript calculator/tests/r/post-estimation-reference.R
suppressMessages({ library(sandwich); library(numDeriv); library(MASS); library(jsonlite) })
set.seed(20261207)
n <- 400
d <- data.frame(x1 = round(rnorm(n), 4), x2 = round(runif(n, -1, 1), 4), g = sample(1:3, n, TRUE),
                cl1 = sample(1:40, n, TRUE), cl2 = sample(1:12, n, TRUE), ex = round(runif(n, 0.5, 3), 3))
d$y <- round(1 + 0.5 * d$x1 - 0.3 * d$x2 + c(0, 0.4, -0.6)[d$g] + rnorm(n), 4)
d$yb <- as.integer(0.3 + 0.8 * d$x1 - 0.5 * d$x2 + c(0, 0.5, -0.4)[d$g] + rnorm(n) > 0)
d$cnt <- rnbinom(n, mu = d$ex * exp(0.2 + 0.4 * d$x1), size = 2)
d$ord <- cut(0.7 * d$x1 - 0.4 * d$x2 + rnorm(n), c(-Inf, -0.8, 0.2, 1.1, Inf), labels = FALSE)
here <- function(...) file.path(dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE))), ...)
write.csv(d, here("..", "data", "post-estimation.csv"), row.names = FALSE)
out <- list()
wald <- function(b, V, R, r = rep(0, nrow(R))) { u <- R %*% b - r; as.numeric(t(u) %*% solve(R %*% V %*% t(R)) %*% u) }

# regress y x1 x2 i.g; test x1 x2; testparm i.g; estat ic; predict
d$gf <- factor(d$g)
m <- lm(y ~ x1 + x2 + gf, d); b <- coef(m); V <- vcov(m)
out$reg <- list(b = unname(b[c("x1", "x2", "gf2", "gf3", "(Intercept)")]), se = unname(sqrt(diag(V))[c("x1", "x2", "gf2", "gf3", "(Intercept)")]),
  F_x1x2 = wald(b, V, rbind(c(0, 1, 0, 0, 0), c(0, 0, 1, 0, 0))) / 2, F_g = wald(b, V, rbind(c(0, 0, 0, 1, 0), c(0, 0, 0, 0, 1))) / 2,
  F_eq = wald(b, V, rbind(c(0, 1, -2, 0, 0)), 0.5), df_r = m$df.residual,
  ll = as.numeric(logLik(m)), ll0 = as.numeric(logLik(lm(y ~ 1, d))), aic = AIC(m), bic = BIC(m), fit_sd = sd(fitted(m)), fit_mean = mean(fitted(m)))

# regress y x1 x2, vce(cluster cl1 cl2)
m2 <- lm(y ~ x1 + x2, d); V2 <- vcovCL(m2, cluster = ~ cl1 + cl2, type = "HC1", multi0 = FALSE)
out$cl2 <- list(b = unname(coef(m2)[c("x1", "x2", "(Intercept)")]), se = unname(sqrt(diag(V2))[c("x1", "x2", "(Intercept)")]), df_r = min(length(unique(d$cl1)), length(unique(d$cl2))) - 1)

# regress y x1, noconstant
m3 <- lm(y ~ 0 + x1, d); s3 <- summary(m3)
out$nocons <- list(b = unname(coef(m3)), se = unname(sqrt(diag(vcov(m3)))), r2 = s3$r.squared, F = unname(s3$fstatistic[1]))

# probit yb x1 i.g: the maximum, the observed information
X <- model.matrix(~ x1 + gf, d); llp <- function(b) { e <- X %*% b; sum(d$yb * pnorm(e, log.p = TRUE) + (1 - d$yb) * pnorm(-e, log.p = TRUE)) }
bp <- coef(glm(yb ~ x1 + gf, binomial("probit"), d, control = glm.control(epsilon = 1e-15, maxit = 100))); Vp <- solve(-hessian(llp, bp))
out$probit <- list(b = unname(bp[c("x1", "gf2", "gf3", "(Intercept)")]), se = unname(sqrt(diag(Vp))[c(2, 3, 4, 1)]), ll = llp(bp), ll0 = as.numeric(logLik(glm(yb ~ 1, binomial("probit"), d))))

# logit yb x1 x2; margins, dydx(x1); margins, at(x1 = (0 1))
ml <- glm(yb ~ x1 + x2, binomial, d, control = glm.control(epsilon = 1e-15, maxit = 100)); bl <- coef(ml); Vl <- vcov(ml); Xl <- model.matrix(ml)
ame <- function(b) mean(dlogis(Xl %*% b)) * b[2]; gA <- jacobian(ame, bl)
pm <- function(b, v) { Z <- Xl; Z[, 2] <- v; mean(plogis(Z %*% b)) }
out$logit <- list(ame = ame(bl), ame_se = sqrt(as.numeric(gA %*% Vl %*% t(gA))),
  at0 = pm(bl, 0), at0_se = { g <- jacobian(function(b) pm(b, 0), bl); sqrt(as.numeric(g %*% Vl %*% t(g))) },
  at1 = pm(bl, 1), at1_se = { g <- jacobian(function(b) pm(b, 1), bl); sqrt(as.numeric(g %*% Vl %*% t(g))) })

# poisson cnt x1, exposure(ex)
mp <- glm(cnt ~ x1 + offset(log(ex)), poisson, d, control = glm.control(epsilon = 1e-15, maxit = 100))
out$poisson <- list(b = unname(coef(mp)[c("x1", "(Intercept)")]), se = unname(sqrt(diag(vcov(mp)))[c("x1", "(Intercept)")]), ll = as.numeric(logLik(mp)))

# nbreg cnt x1 (mean dispersion): (b, ln alpha), the observed information
Xn <- model.matrix(~ x1, d); lln <- function(p) { mu <- exp(Xn %*% p[1:2]); a <- exp(p[3]); m <- 1 / a; sum(lgamma(d$cnt + m) - lgamma(m) - lgamma(d$cnt + 1) + m * log(m / (m + mu)) + d$cnt * log(mu / (m + mu))) }
nb <- glm.nb(cnt ~ x1, d, control = glm.control(epsilon = 1e-14, maxit = 100)); pn <- c(coef(nb), -log(nb$theta))
pn <- optim(pn, function(p) -lln(p), method = "BFGS", control = list(reltol = 1e-16, maxit = 5000))$par
for (k in 1:20) { gr <- grad(lln, pn); H <- hessian(lln, pn); pn <- pn - solve(H, gr) }
Vn <- solve(-hessian(lln, pn))
out$nbreg <- list(b = unname(pn[c(2, 1)]), se = unname(sqrt(diag(Vn))[c(2, 1)]), lnalpha = unname(pn[3]), lnalpha_se = sqrt(Vn[3, 3]), ll = lln(pn))

# oprobit ord x1 x2: (b, cutpoints), the observed information
llo <- function(p) { e <- p[1] * d$x1 + p[2] * d$x2; k <- c(-Inf, p[3:5], Inf); sum(log(pnorm(k[d$ord + 1] - e) - pnorm(k[d$ord] - e))) }
po <- polr(factor(ord) ~ x1 + x2, d, method = "probit"); p0 <- c(coef(po), po$zeta)
p0 <- optim(p0, function(p) -llo(p), method = "BFGS", control = list(reltol = 1e-16, maxit = 5000))$par
for (k in 1:20) p0 <- p0 - solve(hessian(llo, p0), grad(llo, p0))
Vo <- solve(-hessian(llo, p0))
out$oprobit <- list(b = unname(p0[1:2]), se = unname(sqrt(diag(Vo))[1:2]), cuts = unname(p0[3:5]), cut_se = unname(sqrt(diag(Vo))[3:5]), ll = llo(p0))

# glm yb x1, family(binomial) link(cloglog): ML with the observed information
llc <- function(b) { e <- b[1] + b[2] * d$x1; sum(d$yb * log(-expm1(-exp(e))) - (1 - d$yb) * exp(e)) }
bc <- coef(glm(yb ~ x1, binomial("cloglog"), d, control = glm.control(epsilon = 1e-15, maxit = 100))); Vc <- solve(-hessian(llc, bc))
out$cloglog <- list(b = unname(bc[c(2, 1)]), se = unname(sqrt(diag(Vc))[c(2, 1)]), ll = llc(bc), dev = deviance(glm(yb ~ x1, binomial("cloglog"), d, control = glm.control(epsilon = 1e-15, maxit = 100))))

writeLines(toJSON(out, digits = NA, auto_unbox = TRUE, pretty = TRUE), here("..", "data", "post-estimation-reference.json"))
cat("written\n")
