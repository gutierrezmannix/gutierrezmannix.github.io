# NIST StRD: the same quantities computed by R, scored as LRE (correct significant digits). Rscript tests/r/nist-reference.R tests/data/nist
# The same NIST StRD quantities computed by R (lm, aov, mean, sd, acf), scored as LRE
D <- commandArgs(TRUE)[1]
LRE <- function(est, cert) { if (!is.finite(est)) return(0); if (est == cert) return(15); e <- if (cert == 0) abs(est) else abs(est - cert)/abs(cert); max(0, min(15, -log10(e))) }
rd <- function(f) readLines(file.path(D, paste0(f, ".dat")))
nm <- function(s) as.numeric(sub("E", "e", s))
cat("UNIVARIATE  mean sd r1\n")
for (f in c("PiDigits","Lottery","Lew","Mavro","Michelso","NumAcc1","NumAcc2","NumAcc3","NumAcc4")) {
  L <- rd(f); g <- function(re) nm(regmatches(x <- trimws(tail(strsplit(L[grep(re, L)][1], ":")[[1]], 1)), regexpr("^[-+]?[0-9.]+(E[-+]?[0-9]+)?", x)))
  d0 <- grep("^Data:\\s*Y", L); v <- trimws(L[(d0+1):length(L)]); y <- nm(v[grepl("^[-+]?[0-9.]", v)])
  r1 <- acf(y, lag.max = 1, plot = FALSE)$acf[2]
  cat(sprintf("%-10s %5.1f %5.1f %5.1f\n", f, LRE(mean(y), g("Sample Mean")), LRE(sd(y), g("Sample Standard Deviation")), LRE(r1, g("Autocorrelation"))))
}
cat("ANOVA  SSb SSw F R2\n")
for (f in c("SiRstv","SmLs01","SmLs02","SmLs03","AtmWtAg","SmLs04","SmLs05","SmLs06","SmLs07","SmLs08","SmLs09")) {
  L <- rd(f); row <- function(re) { t <- strsplit(trimws(L[grep(re, L)][1]), "\\s+")[[1]]; nm(t[grepl("^[-+0-9.]", t)]) }
  B <- row("^Between"); W <- row("^Within"); R2 <- nm(tail(strsplit(trimws(L[grep("Certified R-Squared", L)]), "\\s+")[[1]], 1))
  d0 <- grep("^Data:", L); d0 <- d0[length(d0)]; v <- trimws(L[(d0+1):length(L)]); v <- v[nzchar(v)]; p <- do.call(rbind, strsplit(v, "\\s+"))
  d <- data.frame(g = factor(p[,1]), y = nm(p[,2])); a <- anova(lm(y ~ g, d))
  cat(sprintf("%-10s %5.1f %5.1f %5.1f %5.1f\n", f, LRE(a[1,2], B[2]), LRE(a[2,2], W[2]), LRE(a[1,4], B[4]), LRE(a[1,2]/sum(a[,2]), R2)))
}
cat("REGRESSION  b se resSD R2\n")
deg <- c(Norris=1, Pontius=2, Filip=10, Wampler1=5, Wampler2=5, Wampler3=5, Wampler4=5, Wampler5=5, Longley=0)
for (f in names(deg)) {
  L <- rd(f); pr <- L[grepl("^\\s*B[0-9]+\\s", L)]; pr <- do.call(rbind, lapply(strsplit(trimws(pr), "\\s+"), function(t) nm(t[2:3])))
  rsd <- nm(tail(strsplit(trimws(L[grepl("Standard Deviation\\s+[-0-9]", L) & !grepl("of Estimate", L)][1]), "\\s+")[[1]], 1)); r2 <- nm(tail(strsplit(trimws(L[grep("R-Squared", L)][1]), "\\s+")[[1]], 1))
  d0 <- grep("^Data:\\s+y", L); v <- trimws(L[(d0+1):length(L)]); v <- v[nzchar(v)]; M <- do.call(rbind, lapply(strsplit(v, "\\s+"), nm))
  y <- M[,1]; X <- if (deg[f] == 0) M[,-1] else sapply(1:deg[f], function(k) M[,2]^k)
  m <- lm(y ~ X); s <- summary(m); cf <- coef(m); se <- rep(NA, length(cf)); se[!is.na(cf)] <- s$coefficients[,2]
  bl <- mapply(function(e, c) if (is.na(e)) 0 else LRE(e, c), cf, pr[,1]); sl <- mapply(function(e, c) if (is.na(e)) 0 else LRE(e, c), se, pr[,2])
  cat(sprintf("%-10s %5.1f %5.1f %5.1f %5.1f %s\n", f, min(bl), min(sl), LRE(s$sigma, rsd), LRE(s$r.squared, r2), if (anyNA(cf)) "(R drops a term as collinear)" else ""))
}
