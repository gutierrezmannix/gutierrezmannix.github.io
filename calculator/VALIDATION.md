# How the calculator's numbers are checked — build .163

A statistics program is trustworthy when its results match answers fixed in advance by someone else. The calculator
is checked against six kinds of outside answers. Each check runs automatically with the tests, so a change that
breaks a result is caught before it is published.

| Check | What it compares with | Covers | Result |
|---|---|---|---|
| 1. Distributions | 1,227 values computed to 40+ digits (mpmath) | every p-value, critical value and confidence interval | 10.5–15 correct digits |
| 2. NIST StRD | values certified to 15 digits by the U.S. National Institute of Standards and Technology | descriptives, ANOVA, linear regression | at the level of R, ahead on several datasets |
| 3. Stata manuals | the numbers printed in the worked examples of the Stata 19 manuals, run with the same commands on the same data | tests, regression models and their post-estimation (test, predict, margins, estat ic), mixed, panel, survival, survey | 305 of 307 runnable examples match every printed number (11,540 numbers); 2 differ by design; 48 need commands not available yet |
| 4. SEM | Stata's [SEM] examples, the fully converged solution and lavaan | the SEM page | all 6 runnable examples match every printed number (545); 10⁻¹¹ from the exact solution |
| 5. Wild cluster bootstrap | every bootstrap sample refitted by brute force in R, and fwildclusterboot (boottest's R port) | Regression → Checks → Robustness; `boottest`, `wildbootstrap` | p-values equal (same count of draws), intervals to 10⁻⁷; exact under enumeration |
| 6. Stata 19 itself | the same 715 commands run in a licensed Stata 19 (four runs), every printed number and every stored result kept | every validation case, the SEM examples, the robustness cases, the regression diagnostics and the time-series commands | 10,730 of 11,209 printed numbers match to Stata's last digit (build .138); the other 479 are explained (float storage, convergence tolerance); boottest's t and p equal (all sign patterns); 3 bugs found and fixed |

Beyond these, every analysis is compared with R as it is built (tests/engine, tests/r): 510 engine cases are rerun
against R's own output, and the post-estimation commands and the models the console fits itself are checked on a
synthetic dataset against R computed independently (tests/post-estimation.test.mjs: sandwich for multiway clustering,
numDeriv for the observed information and the delta method).

## 1. Distributions: p-values and critical values

Every p-value goes through a few functions: the normal, t, chi-square and F tails, and the t critical value used for
confidence intervals. The Tests ▾ menu has its own set (a port of R's), which also has the binomial, Poisson and
hypergeometric used by exact tests. Each was scored on 1,227 points against references computed with mpmath in
50-digit arithmetic. The points include extreme cases on purpose: 1 to 1,000,000 degrees of freedom and p-values down
to 10⁻³⁰⁰.

The score is the number of correct significant digits (15 is the most a computer number holds). Stata prints p-values
to 3–4 decimals and estimates to about 7 digits, so 9 or more correct digits is already more than any printed result
needs.

| Function | Build .121 (worst / median) | Build .122 | R 4.3 |
|---|---|---|---|
| normal p (pZ, pnorm) | 15 / 15 | 15 / 15 | 15 / 15 |
| t p (pT) | 8.0 / 13.1 | 10.5 / 14.9 | 13.0 / 15 |
| chi-square p (pChi2) | 9.7 / 15 | 12.9 / 15 | 14.3 / 15 |
| F p (pF) | 9.4 / 12.6 | 11.5 / 15 | 13.0 / 15 |
| t critical value (critInv) | **wrong beyond 300** / 13.2 | 11.5 / 15 | 13.0 / 15 |
| Tests ▾ t p (pt) | 5.6 / 14.8 | 10.5 / 14.9 | 13.0 / 15 |
| Tests ▾ F p (pf) | 9.7 / 14.5 | 11.5 / 15 | 13.0 / 15 |
| Tests ▾ t quantile (qt) | 10.0 / 14.0 | 11.3 / 14.9 | 13.0 / 15 |
| Tests ▾ F quantile (qf) | 11.8 / 14.6 | 13.4 / 14.8 | 13.4 / 15 |
| Tests ▾ binomial (pbinom) | 11.9 / 15 | 13.2 / 15 | 13.5 / 15 |
| Tests ▾ Poisson (ppois) | 13.1 / 15 | 13.7 / 15 | 15 / 15 |
| Tests ▾ chi-square, normal, F and chi-square quantiles, hypergeometric | 14.1–14.7 | 14.1–14.7 | 14.1–15 |

The worst cases are all at 100,000–1,000,000 degrees of freedom or p-values below 10⁻⁴⁰.

**Fixed in build .122:**
- **The t critical value stopped at 300.** A 99.9% confidence interval with 2 observations (df = 1) needs t = 636.6,
  so it came out at less than half its width. The 99.99% interval (t = 6,366) was off the same way. These are the
  only results in this check that could have been printed wrong.
- The page's log-gamma function had about 10 correct digits. It now has 15 (Lanczos, 9 terms).
- With very many degrees of freedom, large log-gamma values were subtracted from each other and digits were lost.
  The page now uses R's method (Stirling differences).
- 1 − x was computed when x was within 10⁻¹⁰ of 1. That difference is now passed exactly.
- The continued fractions now run to full precision, with up to 20,000 terms (they stopped at 300).
- The Tests ▾ t distribution used a normal approximation above 400,000 df (as older versions of R did). It is now
  exact, as in R 4.3.

Files:
- `tests/distributions.test.mjs`: 18 tests with these floors.
- `tests/data/dist-reference.json`: the references.
- `tests/r/dist-reference.py`, `tests/r/dist-seeds.R`: how they were made.

## 2. NIST Statistical Reference Datasets

See [NIST-BENCHMARK.md](NIST-BENCHMARK.md): 31 datasets, 28 tests. The calculator is at the level of R throughout, and
ahead of it on AtmWtAg, SmLs08–09 and the Wampler coefficients.

## 3. Stata manuals

The worked examples of the Stata 19 manuals are the closest thing to an answer key for a Stata user: the
commands, the data (from www.stata-press.com) and every number Stata printed. Each case types the manual's commands
in the calculator's console, as a student would, and compares every number printed.

- A number passes when it is within one unit of the last digit Stata printed (Stata prints about 7 digits).
- Where Stata stopped iterating before the exact maximum (some mixed and SEM examples), the case also holds the fully
  converged value, computed in R with tolerances near 10⁻¹⁴, and the calculator has to print that one. The case file
  shows both.
- A command the calculator cannot run yet is a **gap**. Since build .122 such a command is refused with a message
  saying what is missing, never run with the option left out.
- A **known difference** is a result that differs from Stata's on purpose, with the reason written in the case.

| Area | Manual | Cases | Match every number | Known difference | Not available yet | Numbers checked |
|---|---|---|---|---|---|---|
| Tests and descriptives | [R] ttest, ci, prtest, bitest, ranksum, median, signrank, signtest, sktest, swilk, centile, esize, kwallis, oneway, anova, correlate, tabulate, summarize, tabstat, mean, proportion, permute | 109 | 86 | – | 23 | 1,749 |
| Regression models and post-estimation | [R] regress and postestimation, ivregress and postestimation, ivprobit, ivtobit, tobit, truncreg, logistic, logit and postestimation (estat classification, gof, lroc, lsens), probit, cloglog, oprobit, mlogit, poisson, nbreg, tpoisson, tnbreg, zip, zinb, glm, hausman, margins, margins with contrasts, test, lincom, nlcom, estat esize and summarize, estat ic, regression diagnostics, roctab, brier; [MV] cluster generate | 115 | 110 | 2 | 3 | 4,669 |
| Mixed models | [ME] mixed, melogit, mepoisson and their postestimation | 24 | 10 | – | 14 | 366 |
| Panel data | [XT] xtreg, xtsum, xttab, xttrans, xtdescribe, xtpcse, xtgls, xtlogit, xtprobit, xtpoisson, xtgee and their postestimation; [R] clogit, hausman | 59 | 58 | – | 1 | 3,120 |
| Survival | [ST] stset, sts, stcox, streg | 33 | 29 | – | 4 | 1,242 |
| Survey | [SVY] svyset, svy estimation | 11 | 8 | – | 3 | 344 |
| Data management | [D] expand, clonevar, contract | 4 | 4 | – | – | 50 |
| **Total** | | **355** | **305** | **2** | **48** | **11,540** |

"Numbers checked" counts the numbers in the cases that match; the two known differences add 82 more, of which
only the sums of squares differ (from the 8th digit). No case fails without an explanation.

### The Stata check: the same commands run in real Stata

The checks above use R, which runs here, and the numbers the Stata manuals print. Stata itself cannot run here, so
`tests/stata-cert/` holds a pack for someone with Stata to run once per stable version of the calculator:

- `gm26_certify.do` is written by `make-pack.mjs`. It covers every validation case (the manuals' examples, 262) and
  the extra cases in `extra-cases.json`: the robustness table, HC2/HC3, `boottest` and `wildbootstrap` on the
  synthetic `data/gm26_states.dta` and `data/gm26_clusters30.dta` (`make-data.R`).
- After each command, it saves every result left in `e()` and `r()` to `gm26_results.txt`: scalars, `e(b)` with the
  standard errors, and `r()` matrices such as `r(table)` and boottest's `r(CI)`. Values are written in Stata's
  exact `%21x` form. The output goes to `gm26_certify.log`. A command that fails is noted with its return code, and
  the run carries on.
- `node calculator/tests/stata-cert/make-pack.mjs <folder>` writes the pack to give: the do-file, `README.txt`
  (the steps, in plain words) and the datasets.
- `results.mjs` reads the results file back, with `%21x` converted exactly.

Once the results are returned, they become a test: every build is compared with that Stata, number by number.

### Builds .127, .128 and .131: the runs in Stata 19

The pack was run in Stata 19 on 7 December 2026: 265 cases, 589 commands, then part 2 (7 cases, 37 commands: the SEM
examples and boottest, run again once boottest could load) and part 3 (2 cases, 47 commands: the regression
diagnostics, build .130). What Stata printed and stored is kept in
`tests/stata-cert/results/` (the logs, with the folder path shortened, and the results files). It is now a test:
`node --test calculator/tests/stata-cert.test.mjs` (about 2 minutes) runs every command again in the calculator's
console and compares, with `tests/stata-cert/compare.mjs`:
- each number Stata printed, to one unit in the last digit Stata printed;
- `e(b)` and the standard errors from `e(V)`, at full precision, where the calculator keeps `e()` for that command
  (the standard errors since build .128).

The test fails on any difference that is not explained in `tests/stata-cert/known-differences.json`, and on any
command the calculator refuses in a case it supports.

| | Cases | Printed numbers compared | Equal to Stata's last digit |
|---|---|---|---|
| Supported (manual examples and robustness cases) | 159 | 6,977 | 6,903 (98.9%); the other 74 are explained below |
| Not available yet (refused by design) | 106 | 354, in the steps that do run | 354 (all) |

- **Full precision.** 96 fits were compared coefficient by coefficient: 92 agree within 10⁻⁶ (relative to the
  coefficient or its standard error), and so do their standard errors. The other 4 are among the explained steps below.
- **The 74 printed differences**, in 12 steps, are all in the 6th to 8th significant digit, and each was checked in R:
  - *Float storage* (7 steps: `regress gp100m`, `regress gpmw`, and `poisson`/`nbreg` with `offset(logexp)`).
    Stata stores a generated variable as float. R gives Stata's numbers when the variable is rounded to float, and the
    calculator's when it is not. Since build .133 the calculator also stores `generate` as float; in build .142 the
    manual cases with `offset(logexp)` were checked again (R-nbreg-1a, R-nbreg-1c, below).
  - *Convergence tolerance* (5 steps: `logit foreign mpg weight gear_ratio`, the `logistic` model with
    `c.age#c.age` and its `margins`, the `glm` cloglog Pearson statistic). Stata stops iterating at its default
    tolerance; the calculator goes further. A fit in R at a tolerance of 10⁻¹⁵ equals the calculator to every digit
    (std. err. of gear_ratio: R 8.1662315, calculator 8.166231, Stata 8.166234).
- **The robustness cases.** Classical, HC1, HC2, HC3, clustered and weighted clustered regressions, `logit` with
  robust and clustered errors, and `margins, dydx(*)`: every number equal.
- **`wildbootstrap`** (Stata 18 and later) draws at random, so it agrees within simulation error, not digit by digit.
  With 8 clusters the calculator uses all 256 sign patterns, which is exact. Stata's p-values (.1538, .0588,
  .2182) are within Monte Carlo error of the exact ones (.1563, .0625, .2188). All 6 of Stata's interval bounds fall
  exactly on the points where the calculator's p-value steps; 4 of the 6 are the same step.
- **Part 2: the SEM examples.** The first pack did not pass their data to Stata; `gm26_certify_part2.do`
  (`make-pack.mjs --part2`) writes them to CSV files, read at full precision. Example 20 (8 models): every number
  equal. Examples 3 and 9 (11 models): Stata 19 prints exactly the manual's numbers, which stop short of
  convergence; the calculator prints the fully converged solution (section 4). The 246 differences, from the 6th
  significant digit, are all there. Example 10 (a formative MIMIC path) is not available yet and is refused.
- **`boottest`** (Roodman's, from SSC). The copy SSC installs is compiled by StataNow (19.5), and Stata 19 cannot load
  it (r(3499); `update all` does not change that). It ships its source, so it was rebuilt for Stata 19
  (`findfile boottest.mata` then `do "`r(fn)'"`); the do-file now checks this and says so. Then all 7 runs compare
  (`compare.mjs`, `compareBoot`, against boottest's `r()`):
  - *With 8 clusters* boottest uses all 256 Rademacher sign patterns, as the calculator does, so nothing is random.
    The t statistics agree to 15 digits and the p-values exactly (40/256, 16/256, 56/256, 128/256 and, after the
    weighted regression, 14/256). The whole p-value curve agrees too: at every point of boottest's grid (`r(plot)`, 25
    points per test, 150 in all) p is the same.
  - *The confidence sets differ slightly* (spending: [−.1542, .7702] in Stata, [−.1506, .7690] here). boottest's
    `search()` stops early: when p is within 1/B of 5% (2/B for equal-tail p), when the p at its trial point is not
    between the two ends' (frequent when p moves in steps of 1/256), or when the interval is narrower than `ptol()`.
    The same search, run on the calculator's p-value curve, gives every one of Stata's 12 bounds to 9 digits. Stata's
    bounds are points where p is already below 5% (12/256); the calculator prints the exact points where p crosses 5%.
  - *With random draws* (Webb weights; 30 clusters, 99,999 draws), the p-values and the p at Stata's bounds agree
    within simulation error.
- **Stata's own errors.** `R-logit-tn2` does not converge, as in the manual. In 3 cases not available yet
  (`ME-mixed-11`, `ME-mixed-12`, `XT-xtreg-4` step 1) and `SEM-example20-group`, Stata refused the command as the
  case writes it; those cases will be checked against the manual.

Three bugs were found and fixed:
- **Console `regress …, vce(hc2)` and `vce(hc3)`** printed the HC1 standard errors: the stored model's key did not
  include the HC type. They now print the HC2/HC3 table in Stata's layout (HC3 std. err. .1670429, as in Stata).
- **`boottest` after a regression with a typed weight** (`regress … [aw=w], vce(cluster state)`) said there were no
  estimates: the weight typed on `regress` was dropped before `boottest` ran. `boottest` now keeps the last model's
  weight and sample, like the other post-estimation commands (tests/wild-bootstrap.test.mjs).
- **`e(V)` after `vce(hc2)` or `vce(hc3)`** (build .128) kept the `vce(robust)` matrix when the model was the same:
  the stored `e()` was keyed without the HC type. The printed table was right, but `test`, `lincom` or `margins`
  after it used HC1. Found by comparing `e(V)` at full precision (`R-regress-6`, `G-rb-1`).

Differences of layout, with the same numbers, to do: `mixed` and `svy: mean` print R-style tables; `wildbootstrap`
labels its rows by the variable, where Stata writes `spending = 0`; `ranksum` and `signrank` lack the exact p-value;
in `logistic` tables Stata writes factor levels as `1.treatment`, interactions as `1 2` and keeps each interaction
after its main effects.

### Build .153: the layout too, and part 5 of the pack

The comparison with the Stata logs was of numbers only. `compare.mjs --layout` now compares every printed line: of about
6,390 lines in the four runs, about 5,960 are identical character for character, about 420 differ only in a last digit
that is explained in `known-differences.json`, and 2 are laid out differently on purpose (listed there). The unit test
fails on any other.

Part 5 (`make-pack.mjs --part5 <folder>`) runs whole programs as well as single commands: a case step can be
`{ "do": "…" }`, written to `code/` and run as a do-file of its own. `areg`, `pwcompare`, `pwmean`, `anova` with a covariate's
interaction and `oneway`'s comparison tables are checked against the numbers printed in the Stata 19 manual
(`tests/step6-new.test.mjs`).

### Build .154: part 5 in Stata 19

Part 5 (`gm26_certify_part5.do`) was run in Stata 19 on 22 December 2026: 374 cases, 1,183 commands. They are data
management, tables, power, resampling, lasso, multiple imputation, the newer models, survival, time series, the code of
every Tests page and chart, and commands that Stata refuses. The log and the results are in `tests/stata-cert/results/`.

| | Build .153 | Build .154 |
|---|---|---|
| Printed numbers that differ (of 18,312) | 883 | 270 |
| Lines laid out or worded differently (of 15,975) | 4,054 | 46 |
| Commands refused here that Stata runs | 172 | 1 |
| Commands run here that Stata refuses | 36 | 4 |

The 68 steps behind the last column are listed in `known-differences.json` under `part5`, each with its reason:

- **Stata stops its iterations a little before the maximum**, so digits from the 6th on differ. Where this is the reason
  given, R's fully converged fit gives the calculator's number (`nbreg`, `tnbreg`, `tpoisson`, `ologit`, `mixed`,
  `melogit`, `arima`, `sem`).
- **Nothing to estimate:** with alpha or a variance at 0, the value printed for ln(alpha) or its standard error is
  only where the iterations stopped.
- **The 16th digit** of a double in `return list` and `ereturn list`; float rounding in `brier` and `roctab`.
- **Dunnett's critical value**, where Stata's table is off in the 6th digit (build .153).
- **Files:** headings stay as they are in the file; Stata's import read one of the CSV files with a colon as separator.
- **Spearman's rho with a constant variable:** Stata prints 1.0000; the calculator prints a dot, as Stata's own `pwcorr`
  does.
- **`power, log`** shows the steps of Stata's solver, which the calculator does not use.

56 commands that use random numbers (`bootstrap`, `permute`, lasso's folds, imputations) are run but their numbers are not
compared: Stata draws others.

`tests/stata-cert-part5.test.mjs` runs the 374 cases in about a minute and a half. It fails on a difference that is not
listed, and on a listed one that is gone. `share.mjs` runs a share of the cases in a process of its own.

A second check ran about 35 scripts (2,500 command lines) in builds .153 and .154 side by side, to find what the new build
did worse. Its findings are fixed and are tests now (`tests/step6-hunt.test.mjs`); it also found the older errors listed
in `CONSOLE.md`.

A last check looked where no Stata run had been, on made-up data:

- **Statistics:** about 200 models of 20 commands against R (`lm`, `glm`, `MASS`, `nnet`, `survival`, `lme4`, `lavaan`,
  `survey`, `pscl`, `quantreg`, `plm`), about 1,500 numbers, and what the commands after a model read when another model
  came between. The R code kept beside 23 models was run in R.
- **Do-files:** 48 do-files of political science, statistics, psychology, public health and economics courses, about 1,900
  lines, with the abbreviations and typing errors students make.
- **Browser:** the 130 pages of the Tests menu, 92 steps on the other tabs and 65 in Charts and the Plots pane in both
  builds. Pages, code and figures are the same, except for `mixed` at a variance of 0, the SEM fit table and the lines of a
  factor with two levels, which now are as in the Stata log.

What it found is fixed and tested (`tests/step6-final*.test.mjs`). Four layouts follow from the manuals or from similar output,
not from a Stata log, and belong in the next check pack: formats narrower than the number, `xtreg, fe vce(cluster)` with
more terms than clusters, long labels in the rows of an interaction, and the header of `regress y` alone. So does `mixed`
with a random slope on calendar years that are not centred, with independent covariances, where the maximum can be at a
variance of 0.

The standard errors of `melogit` and `mepoisson` come from wide, extrapolated differences: with a variance near 0, narrow
steps left rounding noise in the sixth digit. The case in part 5 now agrees with Stata in every digit, and with a
computation in 40-digit arithmetic.

### Build .163: part 9 in Stata 19

Part 9 (`gm26_certify_part9.do`) was run in Stata 19 on 28 December 2026: 66 cases, 1,048 steps, on the examples of the manuals and on invented data. 673 steps ask about what build .162 had added; the other 375 (`S9-next`) ask about commands of later builds.

| The 673 steps about build .162 | Build .162 | Build .163 |
|---|---|---|
| Steps that agree in every number and line | 481 | 513 |
| Steps refused here that Stata runs | 95 | 41 |

33 of the 41 steps that are refused ask for a matrix (`matrix list`, `mat()`): they only served to read Stata's weights in `sts test, fh()`. The other 8 are `fh(p q)` with several records per person (3), `swilk, lnnormal` and `sfrancia, boxcox` (2), a random draw (`medianties(split)`), `asis` where a coefficient has no finite value, and `clear`. Every difference has its reason in `known-differences.json`. The others are of a few kinds:

- **Where the search stops.** Stata stops a step before the maximum, and the 6th or 7th digit differs (78 steps, most of them `ivprobit`, `ivtobit`, `zinb`, and what follows them). With random effects Stata also keeps the integration points of an earlier step, so with few points the variances differ from the 4th digit on (10 steps).
- **No finite answer.** When alpha of `zinb` is 0, Stata prints the point where it gave up; the other coefficients agree.
- **What Stata keeps about itself.** `ereturn list` has entries about Stata's own workings (its evaluator, the data signature) that have no counterpart here.
- **A huge offset.** In two steps with an offset in the hundreds Stata says that it did not converge: it cuts probabilities at 1e-8. The likelihood was computed exactly for both answers. It is higher at the calculator's coefficients (-4506.7 and -2154.8, against -6388.7 and -2162.3 at Stata's).
- **`truncreg, noconstant`.** One standard error is .0751835 in Stata and .0751614 here. R, with exact derivatives, finds .0751614.

**What was learned about Stata**

- **`sts test, fh(p q)`** follows the formula of its manual, S(t−)^p (1 − S(t−))^q, when each person has one record, and for q = 0 with any records. When persons have several records and q is above 0 it does not (that is the manual's example with split records, which build .162 could not match).
  The pack read the weights of single event times from Stata's matrices to find that out. The command runs now, and is refused only in that last case.
- **`melogit` and `mepoisson` with a random slope, and `menbreg`,** place 7 points per random effect, rotated and scaled for each group. The calculator does the same now and agrees with Stata, but for the last digits of the variances with so few points; the Laplace approximation it used before gave variances that were too small.
- **`estat effects`** compares with a simple random sample drawn with replacement, unless a finite population correction was given. For a simple random sample DEFF must be 1. It is, for every survey model here.
- **`cloglog` with rows left out** for perfect prediction compares the model with the share of ones in all rows, those left out included. The number is printed as Stata prints it; the line below it gives the test on the same rows.

**R.** The logged code of all commands was run in R again (@STEPS@ steps, `tests/r-code`). New cases: X-deff-1 (design effects), X-iv9-1 (`ivprobit` and `ivtobit` with several endogenous predictors), X-ct9-1 (models for counts).

### Build .162: the commands after `mixed` and `melogit`, and the new tests and models

Part 8 of the check pack had asked Stata 19 about these commands in advance (the `S8-next` cases, 65 steps). They were built against its output, and then checked in three more ways.

| All 518 steps of part 8 | Build .161 | Build .162 |
|---|---|---|
| Steps that agree in every number and line | 429 | 481 |
| Steps refused here that Stata runs | 60 | 0 |
| Lines laid out or worded differently | 16 | 7 |

The 37 steps that are left differ in the last digits, or in the noise around a variance (or an alpha) of 0; each has its reason in `known-differences.json`.

- **The manuals.** 25 new cases: [R] centile, cloglog, esize, ivprobit, ivtobit, lsens, nlcom, estat summarize, sktest, swilk, truncreg, zip, zinb; [D] contract; [ME] mixed, melogit and mepoisson with their
  postestimation. Where Stata stopped a step before the maximum the case also holds the value R finds (`converged`), and the calculator must give that one.
- **21 old gaps closed.** The examples filed as "not available yet" were tried again. Four of them are the new commands (`median`, `signtest`, `prtest a == b`, `estat esize`). The other 17 had been running since the builds that brought survival-time data, `svy, subpop():` and
  `table` to the console, but their cases held no numbers to compare, so nobody had noticed. They hold the manual's numbers now, 812 of them, and all agree: `stcox` with records per subject, `tvc()`, `strata()` and robust errors; `streg` with `ancillary()`, `strata()` and the
  generalized gamma; `sts list` and `sts test` with their options; `svy, subpop(): logistic`; `margins, asbalanced` after `anova`. 55 examples were still not available, one of them new in the list: `sts test, fh()`, where Stata's own numbers do not follow the formula in its manual (it runs since build .163).
- **R.** The logged code of all commands was run again in R (3,910 steps, `tests/r-code`). The cases X-me-1 to X-me-3, X-nt-1 to X-nt-3 and X-lm-1 to X-lm-7 are new: of the 2,940 numbers the calculator prints in them, R prints all but a few (population sizes, numbers of the size 1e-16, and the case below).
- **A calculation of its own.** For made-up data the likelihood of each new model was written out and maximized in R with Newton steps; the calculator agrees in six or seven digits (`tests/build-162.test.mjs`).

**What was learned about Stata.** `melogit` and `mepoisson` average over the random intercept with 7 points, placed anew for each group after each step. Stata takes the derivatives of the log likelihood with these points held still. With enough points that makes no difference; with
strong group effects it does: on the toenail data of the manual, with 30 points, the standard error of `treatment` is .5802 this way, as Stata prints, and .5844 when the points move along. The console and the R code follow Stata. The page in the Tests menu keeps R's Laplace approximation, as its code says (`intmethod(laplace)`).
When the data hold no zeros in excess, the constant of the inflation part of `zip` and `zinb` runs off to minus infinity on an ever flatter slope. Stata stops at the first point where g(−H)⁻¹g′ is below 1e-5 ([R] Maximize) and prints it, with a very large standard error. The calculator uses the same
rule; the constant itself can still differ, since it depends on where the search started. The coefficients of the counts do not.

**Two corrections to earlier builds.** `swilk`: the difference of 3e-6 that build .161 explained by the algorithm came from equal values in the data. Stata gives them the average of their weights, `shapiro.test` does not; now both are available (`noties`).
And the R code of `logit, vce(opg)` had a factor (N − 1)/N that does not belong there.

**Not compared with a run of Stata yet:** `estat sd` after `melogit`; the contrast table after `melogit` and `mepoisson`; the note under `centile` when a limit is the smallest or largest value; `sktest, noadjust`; `estat esize` when a limit falls below 0; `estat vce` after models with several equations;
`swilk` with fewer than 12 values; `ivprobit` and `ivtobit` with several endogenous predictors, and `first`; the `svy:` versions of the new models except `svy: tobit`. When alpha of `zinb` goes to 0, `/lnalpha` is where the search stops, in Stata as here, and the two places differ.
These are the questions for a next check pack.

### Build .161: part 8 in Stata 19

Part 8 (`gm26_certify_part8.do`) was run in Stata 19 on 27 December 2026: 43 cases, 518 steps, on the examples of the manuals and on invented data. It asked about everything that was new in builds .159 and .160.
Eight of the cases (65 steps) ask Stata about commands the calculator does not have yet, to prepare them. The log and the results are in `tests/stata-cert/results/` (the path of the computer taken out).

| The 453 steps about commands the calculator has | Build .160 | Build .161 |
|---|---|---|
| Steps that agree in every number and line | 340 | 429 |

| All 518 steps | Build .160 | Build .161 |
|---|---|---|
| Printed numbers that differ | 265 | 161 |
| Lines laid out or worded differently | 253 | 16 |
| Steps refused here that Stata runs | 76 | 60 |
| Steps run here that Stata refuses | 11 | 0 |

The differences that are left are listed in `known-differences.json` (`part8`), each with its reason, and `tests/stata-cert-part8.test.mjs` fails on any other:

- `tobit` and four other models: Stata stops a little before the maximum. The pack asked for `tobit` again with strict limits (`nrtolerance(1e-12) tolerance(1e-12)`), and Stata then prints the calculator's numbers;
- digits from the 12th on of stored results, and `r(area)` of `lroc`, which Stata keeps in single precision;
- `swilk`: Stata's W differs from that of R's `shapiro.test` by 3e-6, so the p-value differs in the fourth decimal (equal values in the data; corrected in build .162);
- a group variance of 0 in `mixed` and `melogit`, where each program prints what is left when its search stops;
- commands that were not available yet: `truncreg`, `contract`, `nlcom`, `estat summarize`, `lsens`, and those of the `S8-next` cases (they came in build .162).

**Checked in R too.** 611 steps of logged R code in 56 cases were run in R for this build: all run, and R prints 95% of the numbers the calculator prints. `X-iv-7`, `X-lab-1`, `X-perf-1` and `X-w-9` in `tests/r-code/cases.json` are new: iterated,
centred and autocorrelation-robust GMM, conditions on repeated labels, base categories that predict perfectly, and importance weights.

**A correction to build .160, below.** `linearmodels` keeps no joint test for models without a constant. Stata 19 prints one after `ivregress 2sls` and `liml`; only `gmm` has none.

### Build .160: `ivregress`, `tobit` and the other new commands, checked against Stata's own results

- **The manuals.** 14 new cases with 516 numbers, all equal: [R] ivregress and its postestimation (2SLS, LIML and GMM; `estat endogenous`, `firststage`, `overid`), tobit, lroc, estat classification, estat gof; [D] expand, clonevar.
- **450 stored Stata results for `ivregress`.** The Python package `linearmodels` (version 6.1) keeps, as tests, what Stata printed for 2SLS, LIML and GMM with unadjusted, robust and clustered variances, with analytic weights,
  `small` and `noconstant`. All 450 commands were run in the console: the coefficients, all variances and covariances, R-squared, RMSE, F or chi-squared, kappa and J agree. The 13 statistics it keeps for the `estat` tests agree as well.
  This found four points, corrected before the build came out: the factor of clustered variances with `small` is (N−1)/(N−k)·G/(G−1); `e(J)` is the whole statistic; without a constant Stata gives no R-squared and no joint test;
  and the unadjusted GMM variance is taken about the mean of the residuals. The six commands with clusters stay as the case `R-ivregress-7`.
- **R.** 143 steps of logged R code ran in R (`tests/r-code/cases.json`, X-iv-1 to X-iv-6, X-tb-1, X-tb-2, X-lg-1, X-ex-1): the formulas of `ivregress` written out with matrices, `survival::survreg` for `tobit`, `glm` for the others.
  R prints 95% of the numbers; the rest are the critical values of Stock and Yogo, which come from their published tables.
- **Stata's definition of frequency weights.** `ivregress` and `tobit` with `[fw=]` give the results of the data with repeated rows (`tests/console-iv.test.mjs`).
- **13 old gaps closed.** The list of examples the calculator cannot run was written in build .122. All 81 were tried again: 13 work and give the manual's numbers, among them `oneway` with `tabulate`, `bonferroni`, `scheffe` and
  `sidak`, `tabulate, all exact`, `tabi`, `ttest a == b, unpaired`, `anova` with weights and with a covariate by factor interaction, `lincom` after `mlogit`, and `melogit`. They count as checked cases now, against the manual and
  against the log of Stata 19.

Stata 19 has answered the questions that were open here (the headers of `ivregress`, `first`, `tobit` with clusters, `[w=]`, two levels with one label): build .161, above.

### Build .159: frequency weights and `mlogit`, checked four ways

- **Stata's definition.** A frequency weight is that many rows. 971 commands (25 models with `[fw=]`, and the commands after each) were run on the weighted data and on the data with the rows repeated. They print
  the same, up to the last digit of a few standard errors, but for `estat imtest` and `estat szroeter`, which refuse weights. `tests/mlogit-weights.test.mjs` keeps a part of these pairs.
- **The manual.** The three `logistic … [fweight=pop]` examples of [R] Epitab (`ugdp.dta`, `downs.dta`) agree in every number (`tests/validation/cases/models/R-epitab-*.json`).
- **R.** The logged code of the new models ran in R (`tests/r-code/cases.json`, X-w-3 to X-w-7): `nnet::multinom` with the robust, clustered and OPG variances, and `survey::svytotal` of the scores for `svy:`.
- **The calculator itself.** `mlogit …, vce(oim)`, fitted by the new code, prints the table of the plain `mlogit`, which was checked against Stata 19 before.

Stata 19 has answered the questions that were open here (the base outcome with `[pw=]` and `[iw=]`, fewer clusters than coefficients, the levels in `estat vif`): build .161, above.

### Build .158: the logged R code, run in R

The R code of 2,816 steps was run in R 4.3.3: every manual example, the cases of the Stata 19 runs, 140 settings of the Tests pages, and 33 charts. Each case ran in an R session of its
own, line after line, on the same data. R prints 44,521 of the 51,463 numbers the calculator prints for them (87%); in build .157 it was 24%, and 509 steps stopped with an error.

- A number counts when R's rounds to the one on the screen, or agrees with it to 2e-5: two optimizers stop at slightly different points.
- The rest are mostly long lists: the steps of iteration logs, and the rows after the tenth of a list of predictions. Then come values R has no line for (`return list`), random
  draws, and models that are not identified, where any answer is as good as another.
- 8 steps still stop in R. `tests/r-code/known.json` gives the reason of each.

Running the code also tested the calculator against a second program. It found two fits that stopped at a lower maximum, both corrected (`CONSOLE.md`): the constant-only model of `zip`
and `zinb`, and the Mixed logistic page with a random slope at the edge of what is possible. Comparing frequency weights with repeated rows found a third: robust standard errors with
frequency weights were wrong in nine commands (`tests/fweight-robust.test.mjs`).

The comparison with the Stata 19 logs is stricter too. It used to read the numbers of tables and of lines like `name = value`; now it reads every number of a line. That found the
R-squared of `var, noconstant`, `lassogof` without `if`, and `r(tsfmt)`, all corrected.

`tests/r-code/answers.json.gz` keeps what R confirmed. `tests/r-code.test.mjs` and the `stata-cert` tests fail when the R code changes without a new run in R, or when the calculator no
longer prints a number R confirmed (`tests/r-code/README.md`).

### Build .157: part 7 in Stata 19

Part 7 (`gm26_certify_part7.do`) was run in Stata 19 on 26 December 2026: 22 cases, 195 steps on invented countries. The log and the results are in
`tests/stata-cert/results/` (the path of the computer taken out).

| | Build .156 | Build .157 |
|---|---|---|
| Steps that agree in every number and line (of 195) | 132 | 158 |
| Printed numbers that differ | 289 | 99 |
| Lines laid out or worded differently | 107 | 36 |
| Steps refused here that Stata runs | 15 | 6 |
| Steps run here that Stata refuses | 3 | 1 |

This part was written to probe the places where the two programs were most likely to part, so its share of differences is larger than that of part 6.
The 37 steps that differ are listed in `known-differences.json` (`part7`), each with its reason, and `tests/stata-cert-part7.test.mjs` fails on any other:

- predictors that nearly repeat each other and are kept by both programs: their coefficients carry each program's rounding;
- four fits of a made-up panel with an enormous panel effect, where 12 integration points are too few; the console says so under the table;
- `xtreg, mle` and two other models, where Stata stops a little before the maximum (with a tight `tolerance()` it prints the console's numbers);
- digits from the 12th on of stored results; values Stata leaves in `e()` from an earlier command;
- commands refused here: `_rmcoll`, `trace` and `hessian`, `contrast i(2/3).x`, and `xtgls, igls` with more panels than periods, which does not converge in Stata.

**When a predictor is left out.** Stata's `_rmcoll` compares what is left of a predictor with its raw sum of squares, not with its variance, and leaves it out
under 1e-9. The loops of part 7 bracket the limit (`S7-collin-shift`, `S7-collin-cmds`), and the rule gives Stata's choice in every one of their fits.

**Contrasts of margins** were compared with the examples of [R] margins, contrast (three cases, 209 printed numbers) and, on other data, with
`marginaleffects` 1.0.0 in R and with the delta method written out (`tests/part7-7a.test.mjs`).

### Build .156: part 6 in Stata 19

Part 6 (`gm26_certify_part6.do`) was run in Stata 19 on 23 December 2026: 84 cases, 651 commands on 15 invented countries and on the
manuals' data. The log and the results are in `tests/stata-cert/results/` (the path of the computer taken out).

| | Build .155 | Build .156 |
|---|---|---|
| Commands that agree in every number and line (of 651) | 465 | 626 |
| Printed numbers that differ | 802 | 136 |
| Lines laid out or worded differently | 727 | 19 |
| Commands refused here that Stata runs | 17 | 0 |
| Commands run here that Stata refuses | 1 | 0 |

The 25 steps that differ are listed in `known-differences.json` (`part6`), each with its reason: rounding in the last digits of a stored
number, a variance at 0, and Stata's iterations stopping a little before the maximum. `tests/stata-cert-part6.test.mjs` fails on any other.

**Where the manual and Stata disagree, the console follows Stata.** The run showed it at these places; each rule was found from the numbers Stata
stored at full precision and holds in every step that bears on it:

- the AR(1) correlation of `xtgee`; z in `margins` after `xtreg, fe`; the correlation in the header of `xtreg, cre`, which leaves out γ (the number
  build .155 could not explain); the between regression of `xtreg, re sa`; the weights of the countries' rhos in `xtpcse` and `xtgls`;
- the robust errors of `xtpoisson`: with `fe` without the factor G/(G - 1); with gamma effects they count one score once per observation,
  which looks like a slip. The console prints Stata's numbers and says so.

**How Stata maximizes a panel likelihood** is now known well enough to give its digits: Newton steps, lengthened while they help, quadrature
points that stop moving when the likelihood changes by less than a millionth, and a short climb where the likelihood is not concave.

**A review with other data and R** came after the run. `absorb()` was compared with `lm()` with all dummies (9 models), `contrast` with `emmeans`
(about 30 rows), `xtgee, corr(ar1)` with a version written out in R (5 models, 9 digits), `xtpcse` and `xtgls` with gaps with the written-out formulas,
`vce(hc2)`, `re sa` and `mle` with R. The order in which a Wald test drops constraints has a second witness, the technical note after example 10 of
[R] test. The random-effects models were fitted to 14 made-up data sets, some of them hard: there build .155 had a wrong result, a false maximum of
`xtpoisson, normal` with large counts (log likelihood -420.98 where `glmer` and a direct integral give -392.49), now corrected.
Not checked independently: unstructured correlations that are not positive definite, `np1`, `iweights`.

Some of these rules rested on one or two examples. Part 7 of the pack asked Stata about them (build .157, above).

### Build .155: panel data

**Against Stata 19's own logs.** The logs of parts 1 and 5 hold `xtreg` with `fe`, `re`, `mle`, `be`, `pa` and `cre`, `xtprobit, pa`, and
`hausman`. Every line is printed as Stata prints it and every number agrees, coefficients and standard errors at full
precision too (one number did not in this build; see build .156).

**Against the manuals.** The worked examples of [XT] `xtreg`, `xtsum`, `xttab`, `xttrans`, `xtdescribe`, `xtpcse`, `xtgls`, `xtlogit`,
`xtprobit`, `xtpoisson`, `xtgee` and their postestimation entries, [R] `clogit` and [R] `hausman`: 46 new cases and about 2,700 numbers (the
table above). In the union example of `xtlogit` and `xtprobit` the 6th and 7th digits
differed in this build and agree since build .156, which stops its iterations where Stata does.

**Against R**, on made-up panels (15 countries by 25 years, with gaps, missing values and a country seen once):

- `xtreg`, `hausman`, `xttest0`: 3,800 numbers against `plm`, `lme4`, `fixest` and the manual's formulas; largest relative
  difference 3e-7.
- `xtpcse`, `xtgls`: 62 models against the formulas written out in R, whole variance matrices included; 1e-11.
- `xtlogit`, `xtprobit`, `xtpoisson`, `clogit`, `xtgee`: `lme4::glmer`, `survival::clogit`, `fixest::fepois`, and quadrature, estimating
  equations and robust variances written out; 7 to 9 digits, `margins` and predictions included.

**A review of the finished build** by three readers, each with another question:

- *The numbers:* 52 `xtreg` commands, 31 panel logit, probit and Poisson commands, 45 population-averaged ones and 29 of `xtpcse` and
  `xtgls` on four to six made-up panels each, with whole variance matrices, 128 predictions and 384 `margins` commands against R.
  It found the loss of digits with year and its square (`CONSOLE.md`), also in older commands, and four smaller errors. 397
  older commands print what the published build printed, but for what was changed on purpose.
- *Stata's rules:* about 480 lines typed as the manual's syntax allows or forbids them, with the code Stata returns.
- *A student at work:* 13 do-files, 931 models each followed by six commands, and the pages in a browser. The panel do-file of
  `tests/panel-e2e.cjs` runs in a real browser with every build.

After the merge, 44 older scripts (6,304 steps) ran in the published build and in this one: 25 steps that ran before print
something else, each on purpose (capitals refused, `noheader`, `r()` after `xtset` and after a model, no rows left).

The R code logged beside 24 varied models was run in R after the merge: the coefficients agree (`xtreg`, `xtpcse`, `xtgls`, `clogit`
and `fe` Poisson to 11 digits or more, the maximum-likelihood models to 4 digits or more). `geepack` and `pglm` are not installed here,
so the lines for the population-averaged and the gamma models were not run.

What only Stata could tell went into part 6 of the check pack; its answers are in build .156 above.

### Build .134: time series in the console

`tsset` / `xtset`, the operators `L.` `F.` `D.` `S.`, `newey`, `prais`, `arima`, `dfuller`, `corrgram`, `var` and
`estat dwatson` are checked on a synthetic 120-period series (tests/ts-console-cmds.test.mjs) against Python's
statsmodels 0.15: `SARIMAX` (exact likelihood, OPG standard errors) for arima, to the printed digit of the log
likelihood and 10⁻⁴ in the coefficients; `VAR` for var (log likelihood, FPE, det Σ, coefficients; the standard errors
after rescaling statsmodels' N − m divisor to Stata's Σ_ml); `adfuller` for dfuller (the statistic and MacKinnon's
p-value); `acf`, `pacf(method='ols')` and `q_stat` for corrgram; the HAC covariance with the small-sample correction for
newey; a direct Prais–Winsten iteration for prais. Fuller's critical values agree with the values Stata prints in its
manual examples.

**Part 4 in Stata 19** (build .135; `gm26_certify_part4.do`, `make-pack.mjs --part4`, run on 12 December 2026, 3 cases,
42 commands): all 521 numbers Stata printed outside `arima` match to the last digit, and so do the coefficients and
standard errors of `regress`, `newey` and `prais` at full precision (10⁻¹⁵). Of the 141 `arima` numbers, 82 match; the
others differ from the 6th or 7th digit because Stata stops a little before the maximum (its log likelihood at its own
estimates is lower than at the calculator's, and statsmodels at a tolerance of 10⁻¹² agrees with the calculator), or,
in `arima(1,1,1)`, because the MA root is on the unit circle, where the standard errors are not identified. These are
listed in known-differences.json. The run showed layouts and two results that differed, now as Stata: the `dfuller`
trend (counted from 0) and header, `corrgram`'s Q digits, `var`'s columns and `dfk` note, the `newey` and `dwatson`
labels, the `tsset`, `xtset` and panel `dwatson` messages, `format %tq`, and `arima` reaching the higher maximum that
Stata finds on two models (CONSOLE.md, build .135).

### Build .152: `lincom`, truncated counts, ROC areas and the Brier score

Eight cases come from the manual entries of the commands added in build .152, and all match every number checked (305):
- R-lincom-1 and -2: combinations after `regress`, odds ratios after `logit` and `logistic`, with interactions, and the
  ` ( 1)  [low]2.race + [low]smoke = 0` line;
- R-tnbreg-1 and -2 (clustered, the second with a truncation point per hospital) and R-tpoisson-1 and -2 (the second
  truncated at 10);
- R-roctab-1: the area with DeLong's, Bamber's and Hanley's standard errors, the binomial interval and the detail table;
- R-brier-1: the sixteen lines of the decomposition.

In R-tnbreg-2 and R-tpoisson-1 Stata stops iterating a step early: six printed values differ in the 7th digit from the
fully converged ones, which R gives and the calculator prints. `tpoisson`'s LR chi2 and pseudo R2 compare with the
truncated likelihood at the outcome's ordinary Poisson mean, as Stata's do in both examples. R-lincom-3 (after `mlogit`)
is kept as a gap.

### Build .147: the commands behind the refused Tests ▾ pages

Five cases come from the manuals for the commands added in build .147, and all match every number checked:
- R-anova-15 (repeated measures, before a gap): the epsilons and the four p-values;
- R-zinb-1 and R-zip-1 (the fish data): every coefficient, interval, `/lnalpha` and alpha, the LR test and the log
  likelihood. The fit is R's pscl, then Newton steps to the exact maximum, because pscl's BFGS stops a few units in the
  6th digit short of it;
- MV-clustergenerate-1 (the labtech data): complete linkage, `groups(2)` and `cut(200)`, with each group's summaries;
- R-permute-1: T(obs) and the counts. Its p-values depend on the random numbers: .0224 for Stata's .0223.

Where no manual example fits (lasso, elastic net, `mi`, `xtreg, re vce(robust)`), `tests/console-tests.test.mjs`
checks the numbers against R on made-up rows. For the `mi estimate` header, the same formulas give the manual's
example values (Average RVI .0312 and .0685, Largest FMI .1355 and .2075, F(7, 103.9) = 67.50), worked out in R from
the manual's imputed data.

### Build .138: summarize with frequency weights

- `summarize x [fw=w]` failed in builds .136 and .137 ("Cannot read properties of undefined"): build .136 stopped
  keeping a sorted copy of each variable for plain `summarize`, and the frequency-weight branch still read it. The fast
  path now brings the weighted sum of squared deviations itself, so the memory saving stays. The case that showed it
  is `R-anova-8` (`summarize prob [fw=pop]` on byssin.dta, tests/stata-cert): its row matches Stata 19 again
  (Obs 5,419, mean .0304484, sd .0567373), and so do the stored results at full precision: `r(N)` and `r(sum_w)` are
  the sum of the weights, 5,419, and `r(Var)`, `r(sd)` divide by it minus one (r(sd) .056737305171439, Stata
  .05673730517143897589). Before, `r(N)` gave the number of rows and `r(sd)` used the analytic-weight formula.
- tests/summarize-fweights.test.mjs checks Stata's definition of a frequency weight: the table and r() of
  `summarize x [fw=f]` equal those of the same data with each row repeated f times (several variables, `if`,
  `separator(0)`, `, detail`), and that the fast path still keeps no sorted copy. It fails on build .137 and passes now.
- With the Stata example files reachable, the whole Stata 19 check passes again on all four runs (build .137's
  replace fix brings `ST-stcox-3` back to Stata's numbers).

### Build .137: replace keeps decimals; chained time-series operators

- `replace` changes a variable's storage type as Stata does when the new values do not fit it: decimals make a byte or
  int variable float and a long variable double, and whole numbers past the range move it up to int, long or double.
  The console prints Stata's note (`variable age was byte now float`) before `(N real changes made)`. Builds .133 to
  .136 cut the decimals off instead (a .dta file's byte `age` divided by 5 kept whole numbers). The case that shows it
  in Stata 19 is `ST-stcox-3` (`replace age = age/5` on drugtr.dta, gm26_certify.do), whose log has that note and 48
  changes; its data come from www.stata-press.com, which the test machine for this build could not reach, so that case
  was not rerun here. tests/stata-replace-ts.test.mjs checks each rule on a .dta file made in the test, the Data page
  form, and that undo puts the type back.
- Chained operators read like the compact form, as in Stata: `L.D.wpi` is `LD.wpi`, `D.L.wpi` the same values,
  `L(1/2).D.wpi` is `L(1/2)D.wpi`, that is `LD.wpi L2D.wpi`. The same test checks that `generate` gives equal values
  and that `regress` prints the same table for every spelling.

### Build .130: regression diagnostics

`estat hettest`, `szroeter`, `ovtest` and `imtest`, the influence statistics of `predict`, `dfbeta`, `linktest`,
`estimates store` and `lrtest` (REGRESSION.md and CONSOLE.md, build .130):
- The manual's example ([R] regress postestimation, example 10: `R-regress-post-10`) now runs: its 31 numbers match
  the manual, and all 91 numbers Stata 19 printed match, with the same layout (`tests/stata-cert`).
- Against Stata 19's stored results at full precision (tests/diagnostics.test.mjs): `hettest` and each `mtest` row to
  10⁻¹², the Bonferroni p-values to 10⁻¹⁰. `szroeter`, `ovtest` and `imtest` agree to 2 × 10⁻⁷: Stata's ado-files keep
  some intermediate variables in float. For `szroeter` this is shown exactly: with the residuals rounded to float, as
  Stata stores them, it agrees to 10⁻¹⁴.
- Against R (tests/r/diagnostics-reference.R): leverage, standardized and studentized residuals, Cook's distance,
  DFITS, COVRATIO, Welsch's distance and every DFBETA (`influence.measures`) to 10⁻⁸ or better; Breusch–Pagan in all
  its forms, RESET (fitted and regressors) and White's test (`lmtest`) to 10⁻⁹; `linktest` against `lm` and `glm`;
  `lrtest` against `lmtest::lrtest`.
- The Influence panel (tests/diagnostics-e2e.cjs) on synthetic state data: Cook's distances and the fit without the
  six states above 4/N as R gives them.
- **Part 3 in Stata 19** (build .131; `gm26_certify_part3.do`, `make-pack.mjs --part3`): the options the manual does
  not show. 327 of the 332 numbers Stata printed match; the other 5 are `linktest`'s sums of squares, from the 7th
  digit: Stata's linktest stores `_hat` as float (R on the float-rounded `_hat` gives Stata's numbers exactly). At full
  precision `hettest, iid`, `fstat` and with a varlist agree to 10⁻¹¹, `ovtest, rhs` to 2 × 10⁻⁶. Every layout is
  Stata's, line for line. The run also showed what the calculator did differently, now as Stata:
  - after `linktest` the model's own results are current again (`estat ic` describes the model, not the linktest);
  - after robust or clustered standard errors `hettest` (and `szroeter`, `imtest`) is refused ("not appropriate after
    estimation using robust or clustered VCE"), as are `predict`'s `cooksd` and `leverage` ("option cooksd not
    allowed after robust estimation"); `ovtest` runs, as the classical RESET;
  - with analytic weights `hettest` and `ovtest` run, weighted (4.106083 and 8.10652; Stata 4.106083 and 8.10651);
    `imtest` is refused ("imtest does not support weights"), and `cooksd` and `rstudent` ("not possible with weighted
    data"). Stata computes `leverage` with weights; the calculator does not yet;
  - `szroeter` without `mtest()` marks its p-values "* Unadjusted p-values"; `lrtest, stats` has its title and lists
    the smaller model first; `lrtest full` names the current model by the name it was stored under; `estimates dir`
    has Stata's layout and counts the columns of e(b), base levels included.

### Build .126: the wild cluster bootstrap and the robustness table

The wild cluster restricted bootstrap has no single "certified" answer with random draws: Stata's, R's and the
calculator's random numbers differ. So it is checked in two ways that do not depend on them:
- **Full enumeration.** With 8 clusters, all 256 Rademacher sign patterns are used. Then p-values and intervals are
  exact, and they agree with fwildclusterboot and with brute-force refits.
- **Explicit draws.** For Webb and Mammen weights, the same draws were given to R and to the calculator. The
  brute-force refits agree: p-values equal, intervals to 10⁻⁷.

The other columns of the robustness table (classical, HC1, HC3, clustered) agree with `lmtest` / `sandwich` to 10⁻⁸.
See REGRESSION.md, build .126.

### Build .124: post-estimation and the models Stata fits that the Regression page does not

Added (each checked against the manual's examples: 31 examples that were refused now run and match every number, and 4
new ones were added from [R] test, [R] estat ic, [R] margins and [R] logit postestimation):
- **Post-estimation** on every model's e(b) and e(V): `test` (single and joint hypotheses, chained equalities,
  Stata's algebra, `accumulate`, `notest`, replay — all 15 tests of [R] test example 1–8 match), `testparm`, `predict`
  (fitted values, probabilities, counts, standard errors, residuals, with Stata's perfect-prediction rules), `estat ic`
  (also after mlogit) and `estat gof`.
- **margins**: `dydx()` (average marginal effects, factor levels as discrete changes), `at()` with values, numlists
  and statistics, several terms at once, `if`, `over()`, `predict()` — the delta-method standard errors match the
  manual to the last digit, including the 15 marginal effects of [R] margins example 18.
- **Models**: `probit` with factor-variable terms (observed information, as Stata — the engine's R-style probit used the
  expected information), `oprobit`, `glm` (families, links, ML or IRLS, OIM / EIM / robust / OPG), `poisson` and `nbreg`
  with `exposure()` / `offset()`, `regress` with `noconstant`, `hascons`, `bn.` and multiway clustering (Stata 19's
  `vce(cluster idcode grade)` matches to every digit), base levels `ib#.` and single levels `2.race` everywhere, Stata's
  perfect-prediction rule for binary models.
- **Interactions in xtreg and mixed** (`c.age#c.age`, `2.race`): [XT] xtreg examples 2 and 3 and [ME] mixed's growth
  curve now run as typed.

**Wrong numbers found on the way, now fixed:** `mlogit` printed standard errors of about 10⁻¹³ when a predictor was
large (a square of weight, in the millions): the generalized inverse dropped directions of the information matrix. It
is now taken on the information scaled to a unit diagonal; the standard errors match R (nnet, rescaled data).

**Where Stata stopped iterating early:** in R-nbreg-1c (nbreg with an offset), R-glm-3 (IRLS) and
R-margins-17 (logistic), Stata's printed values differ from the exact maximum by 1–3 in the 7th digit. The case files
keep both; Newton steps in R to a gradient of 10⁻¹⁶ give the calculator's values. Build .142 corrected two cases. In
R-nbreg-1a (poisson with an offset) Stata did not stop early: the difference came from float storage. With `logexp`
rounded to float, as Stata's `generate` and the calculator (since build .133) store it, the exact maximum is what
Stata printed, and so is the calculator's output. R-nbreg-1c's exact values are now computed with the float offset;
the 1960–1967 standard error is .7237205 (Stata .7237203; .7237204 with a double offset).

### What the check found, and what was fixed (builds .122 and .123)

**Numbers that were wrong, printed without a warning** — the most important group, all fixed:
- The t critical value could not go above 300: a 99.9% interval with df = 1 (t = 636.6) came out at less than half
  its width (section 1).
- `prtest` ignored `cluster()` and `rho()`; `ci means …, poisson` ignored `exposure()`; frequency weights were
  treated as analytic weights in `tabulate` and `summarize`.
- `anova` printed sequential sums of squares (Stata prints partial ones); `proportion` divided by n − 1; `prtesti`
  printed R's test with Wilson's interval; `oneway` with two groups printed a t test instead of the ANOVA table.
- `regress` dropped `c.x#c.x` terms without saying so; `estat vif, uncentered` printed the centered VIFs.
- `summarize` with analytic weights printed the number of rows as the sum of the weights (50 instead of 225,907,472).
- `probit` used expected-information standard errors (Stata: observed); `mlogit` stopped at the 5th digit.
- `margins` after `regress` used normal instead of t intervals.
- `xtreg, re` used another estimator of σ_u (Stata's Swamy–Arora now); `xtreg, fe vce(cluster)` lacked Stata's
  small-sample factor; `xtreg` always clustered its standard errors (Stata: conventional unless asked).
- `svy:` kept rows with a missing outcome in the design; `svy: logistic` printed coefficients, not odds ratios.
- `sts list` computed its intervals on the log scale (Stata: log(−log)); `streg` printed the log likelihood without
  Stata's adjustment (Stata adds Σ ln t over the failures, [ST] streg Methods and formulas).
- SEM standard errors were off in the 4th–5th digit in some models, and `method(mlmv)` stopped about 10⁻⁴ from the
  maximum (section 4).
- Files in Stata 13 format (release 117) showed garbled variable labels: Stata writes 0 as the position of the
  labels in the file's map, and the labels were read from the file header. All 20 such example files were affected
  (the data were read correctly).

**Defaults that differed from Stata's** — now Stata's: ties by Breslow's method in `stcox` (was Efron, R's default);
the hazard metric for Weibull and exponential `streg`; `covariance(independent)` for random slopes in `mixed`; RMSEA
with N − 1 in the Stata output (lavaan's N in the R output).

**Options that were accepted and ignored** — each one is now carried out or refused: `correlate, covariance`;
`pwcorr, print() bonferroni sidak`; `tabstat, columns()`; `mean, over()`; `tabulate, summarize()`; `vce(hc2)` and
`vce(hc3)`; `bitest, detail`; `oneway, tabulate bonferroni scheffe sidak` (refused); `svyset, fpc()` (refused);
`sem, vce(sbentler) standardized group() cov() covstr()` (refused); `margins, at()` (refused); any other option of
`ranksum`, `signrank`, `kwallis` and `bitest` (refused).

**Models that were misread** — now refused with a message: in `sem`, paths from observed variables into a factor
(read as more indicators), factors measured only by other factors (dropped), fixed loadings other than one `@1`.

**Commands added because the examples need them**: `recode` (with `min/max` ranges and labels), `&`, `|` and `!`
in `generate` and `replace` (with Stata's rules for missing values), `stset` without `failure()`, `sts test` and
`sts list` in Stata's layout, `stcox` and `streg` replay with `nohr`, `mlogit` with `base()`, `rrr` and replay,
`margins, atmeans` with Stata's At: legend, and Stata's output layout for `stcox`, `streg`, `mlogit` and `xtreg`.
When a model cannot be fitted (for example, perfect prediction in a logit), the console now says why; a predictor
collinear in the estimation sample is left out, as Stata does.

### Known differences (by design)

- **Float storage** (`R-regress-2`, `R-regress-5`). Stata's `generate` stores a new variable as a float (about 7
  significant digits) unless one types `generate double`; the calculator keeps full precision. Sums of squares of a
  generated variable then differ from the 8th significant digit (Model SS 91.1761694 in Stata, 91.1761744 here).
  Rounding the variable to a 4-byte float in R reproduces Stata's printed values exactly; keeping it double
  reproduces the calculator's.

### Not available yet

These commands are refused with a message; the cases keep Stata's numbers for when they are added.
- Tests: exact p-values of `ranksum` and `signrank`; `ci variances`; `oneway` comparison tables; `median`,
  `signtest`, `tabi`, `table` with `statistic()`; nested `anova` (repeated measures run for the one-way within-subject
  design since build .147).
- Models: `gnbreg`; `glm` with HAC standard errors; `constraint`; `test`, `lincom`, `estimates store` and
  `lrtest` after `mlogit`; `estat esize`; the regression diagnostics after a weighted or survey regression; margins' `vce(unconditional)`, `contrast` and
  `expression()`.
- Mixed models: more than one random-effects level, crossed effects, residual covariance structures, weights,
  `dfmethod()`, `noconstant`; `melogit` uses the Laplace approximation (Stata's default is 7-point adaptive quadrature;
  the console says so in a note).
- Panel: `xtreg` with Driscoll–Kraay standard errors (StataNow only).
- Survival: multiple records per subject (`stset …, id()`), `strata()`, frailty, `tvc()`, `vce(robust)` in `stcox`,
  generalized gamma and Gompertz `streg`, `sts list, adjustfor()`.
- Survey: `fpc()`, multistage designs, replicate weights, `subpop()`, `svy: stcox`.

Each case is listed with its reason in its file under `tests/validation/cases/`.

## 4. Structural equation models

The SEM page is checked three ways.

**Stata's [SEM] examples.** Examples 1, 3, 9, 20 and 26 (maximum likelihood, and `method(mlmv)` with missing data)
are typed as in the manual, each also with the other items as the anchor. Every number matches to the last digit
Stata printed, or, where Stata stopped iterating early (Examples 3, 9, 26), the fully converged value.

**The fully converged solution.** Each model was also fitted by Newton's method on lavaan's analytic gradient to
|gradient| ≈ 10⁻¹⁵. From build .123 the calculator agrees with it to about 10⁻¹¹ in the estimates and 10⁻⁹ in the
standard errors (ML and MLMV), against 10⁻⁶ and 10⁻⁴–10⁻⁵ before. It now iterates by Fisher scoring on the analytic
gradient and computes the standard errors from the analytic observed information (Stata's OIM).

**lavaan.** The models agree with lavaan 0.7-3 (`information = "observed"`) to lavaan's own convergence (about
10⁻⁶ – 10⁻⁷), including χ², CFI, TLI, SRMR and the log likelihood. RMSEA follows each program: N − 1 in the Stata
output, N in the lavaan output.

| [SEM] example | Model | Numbers checked |
|---|---|---|
| 1 | one factor, four items (and each item as the anchor) | 67 |
| 3 | two correlated factors, ten items | 114 |
| 9 | structural model, three factors (anomia and powerlessness over time) | 94 |
| 20 | two factors (the pooled model of the group example) | 136 |
| 26 | one factor with missing data: listwise ML | 67 |
| 26 | the same with `method(mlmv)` (full-information ML) | 67 |
| **Total** | | **545** |

**NIST regressions fitted as path models** could not be run: a regression written as a path model has paths
between observed variables, and the SEM page fits factor models and paths between factors only (the command is
refused with that message). Linear regression itself is checked against NIST in section 2.

Not available yet (refused with a message, cases kept): Satorra–Bentler and robust standard errors, standardized
output in the console, multiple groups, error covariances, fixed loadings other than one anchor per factor, latent
means, formative (MIMIC) paths, second-order factors, and summary-statistics (SSD) datasets.

## Running the checks

- `node --test calculator/tests/distributions.test.mjs calculator/tests/nist.test.mjs`: offline, a few seconds.
- `node --test calculator/tests/post-estimation.test.mjs`: offline; the post-estimation commands and the console's
  own models against R (`Rscript calculator/tests/r/post-estimation-reference.R` regenerates the data and the references).
- `node --test calculator/tests/r-code.test.mjs`: the R code of the Tests pages and charts against R's kept answers (a few seconds;
  R is not needed). `node calculator/tests/r-code/run.mjs` runs all the R code in R again (about 15 minutes).
- `node --test calculator/tests/stata-cert.test.mjs`: the calculator against the Stata 19 runs (about 2 minutes;
  needs the cached example datasets, as below). `node calculator/tests/stata-cert/compare.mjs` prints the same
  comparison; `--only <ids>` limits it to some cases, `--json <file>` keeps the details.
- `node --test calculator/tests/validation/cases.test.mjs`: the Stata and SEM cases (about 15 minutes).
  - The example datasets belong to StataCorp and are not in this repository. They are downloaded once from
    www.stata-press.com into `tests/validation/.cache/`.
  - Offline, those cases are skipped.
  - `GM26_VALIDATION=survival` runs only the cases whose path contains "survival".
- Each case is one JSON file in `tests/validation/cases/<area>/` with:
  - the source (manual, page, example);
  - the commands, exactly as in the manual;
  - every number the manual printed, kept as printed.

  A number passes when it is within one unit of the last digit printed (or equals the fully converged value where
  the case records one). A case marked `known` runs as a to-do: it is reported, not counted as a failure.
