# The R code the calculator logs, checked in R

Every command in the console and every button logs R code. These files check that the code runs in R and prints the numbers the calculator prints.

| File | What it is |
|---|---|
| `run.mjs` | runs every check case in the console, runs the logged R code in R, compares the two, and keeps the answers |
| `answers.json.gz` | for each step: a fingerprint of the R code, the numbers R confirmed, and how many the calculator prints |
| `known.json` | the steps whose code stops in R, each with its reason |
| `cases.json` | console cases of our own, on invented data |
| `pages.mjs` | every Tests page and chart, on invented data |
| `harvest.mjs`, `run.R`, `lib.mjs` | the parts `run.mjs` is made of |

**The tests need no R.** `tests/r-code.test.mjs` (pages, charts, our own cases) and the four `stata-cert` tests (all other cases) check that

- the code is still the code that ran in R (comments and spacing may change), and
- the calculator still prints the numbers R confirmed.

**After a change to the R code,** run it in R again:

```
R_LIBS=<folder of the packages> node calculator/tests/r-code/run.mjs '^S5-mod'     # the cases whose name starts with S5-mod
R_LIBS=<folder of the packages> node calculator/tests/r-code/run.mjs               # everything
```

The first form is quick and leaves the other answers as they are; everything takes about 15 minutes on four processors. `--dry` keeps nothing.
The output lists what fails in R and where R prints fewer numbers than the calculator. Look at both before you commit `answers.json.gz`.

**Packages:** jsonlite, haven, dplyr, tidyr, lubridate, ggplot2, numDeriv, MASS, car, lmtest, sandwich, survival, survey, lme4, plm, fixest,
marginaleffects, emmeans, multcomp, afex, nnet, pscl, quantreg, mgcv, glmnet, rpart, lavaan, psych, GPArotation, boot, coin, mice, pwr, FinTS. The answers here come from R 4.3.

**When does a number count as confirmed?** R prints a number that rounds to the calculator's, or three digits or more of it. From five digits on, a
difference of 2e-5 (relative) is allowed: two optimizers stop at slightly different points.

The data are the example datasets of the Stata manuals, downloaded when the check runs, and invented data. Never add a file of real data here.
