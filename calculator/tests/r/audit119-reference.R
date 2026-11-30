# Build .119 reference values for tests/audit119.test.mjs (R 4.3, survey 4.x, survival 3.5)
set.seed(119); n <- 240
g <- sample(c(2,3,10), n, TRUE, prob=c(.45,.35,.2)); y <- round(rnorm(n, 50 + 3*(g==3) - 2*(g==10), 8), 2)
yes <- ifelse(runif(n) < plogis(-0.3 + 0.02*(y-50)), "Yes", "No"); w <- round(runif(n, 0.5, 3), 3); psu <- rep(1:24, each=10); st <- rep(1:6, each=40)
region <- sample(1:3, n, TRUE)
d <- data.frame(g, y, yes, w, psu, st, region); write.csv(d, "calculator/tests/data/audit119.csv", row.names=FALSE, quote=FALSE)   # run from the repository root
cat("gof", chisq.test(table(d$g), p=c(.5,.3,.2))$statistic, "\n")
m <- glm(factor(yes) ~ y, family=binomial(link="probit"), data=d); cat("probit", coef(m), "\n")
library(survey); des <- svydesign(ids=~psu, strata=~st, weights=~w, data=d, nest=TRUE); s <- svymean(~y, subset(des, region==2)); cat("svy", coef(s), SE(s), "\n")
tt <- svyttest(y ~ factor(yes), design=subset(des, region==2)); cat("svyt", tt$statistic, tt$parameter, "\n")
m4 <- matrix(c(5,6,4,7,8,3,6,5,4,7,5,6,6,5,4,5),4,byrow=TRUE); cat("fisher", format(fisher.test(m4)$p.value, digits=12), "\n")
library(survival); km <- data.frame(t=c(1,2,3,5,6,7,8,9,10,12), e=c(1,1,0,1,1,0,1,1,0,1)); f <- survfit(Surv(t,e)~1, km); q <- quantile(f, .5); cat("km", q$quantile, q$lower, q$upper, "\n")
