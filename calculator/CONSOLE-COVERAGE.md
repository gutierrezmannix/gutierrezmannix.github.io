# Console coverage: the code behind every button (builds .142–.156)

Every button that computes or draws should leave code that does the same thing when typed in the console. This
file tracks, for Stata first (R comes later):

- whether each button's logged Stata code runs in the console and gives the page's numbers;
- whether each graph reaches the dock's **Plots** pane, with the command that draws it.

## How it is checked

- **`tests/button-code.test.mjs`** (new in build .142, about a minute; part of `node --test calculator/tests/*.test.mjs`):
  - It fills every Tests ▾ page on made-up data (150 rows, 30 subjects × 5 periods), runs it, and takes the Stata
    block the page logs.
  - It types that block into the console's do-file runner, line by line, and compares the page's numbers with the
    console's, to the digits printed.
  - Each chart type's **Print in console** code is run the same way.
  - A page whose code is refused must be refused with the message listed in the test, and a page that logs only a
    comment must still do so. Any change, better or worse, fails the test, so this file and the test move together.
- **`tests/console-tests.test.mjs`** (build .147): the nine pages that ran on the Tests engine only, against the page
  and against R (glmnet, mice, plm, hclust) on the same rows; the manuals' examples are validation cases.
- **`tests/survey-series.test.mjs`** (build .148): the Time series tab on a made-up weekly survey (one row per
  respondent). Its logged Stata runs in the console with the tab's numbers on five setups, and its R gives them in R.
  It also checks the console's `tsset`/`xtset` messages for text and repeated dates, `mvdecode`, `list` dates,
  `assert` and `isid`.
- **`tests/console-power.test.mjs`** (build .150): `power` and `ciwidth onemean` give each worked example of the Stata
  manuals ([PSS-2], [PSS-3], [PSS-4]: 40 examples), and their fractional sample sizes are R's.
- **A browser check of the graphs** (build .142, run by hand): each graph command typed in the console, and each
  graph-drawing page, checked for its plot in the Plots pane and the command shown under it (section 5).
- **Stata 19 itself**: the Stata-manual examples (`tests/validation`, `VALIDATION.md`) and the five check packs run
  in Stata 19 (`tests/stata-cert`).

## 1. Summary

| Area | Buttons | Code runs, same numbers | Refused, with a message | Logs only a comment |
|---|---|---|---|---|
| Tests ▾ pages | 78 | 60 | 3 | 15 |
| Chart types in the test | 33 | 29 | 4 | — |
| Chart types not yet in the test | 9 | multi-line runs; the 6 model charts print `margins` + `marginsplot` | map, coefficient plot | — |

## 2. Tests ▾ pages

| Group | Code runs, same numbers | Refused (what the console says) | Logs only a comment |
|---|---|---|---|
| t-tests from summaries | one-sample, two-sample, paired (`ttesti`) | | |
| Proportions and categorical | one and two proportions (`prtest`), exact binomial (`bitest`), Fisher (`tabulate, exact`), McNemar and exact McNemar (`mcci`), goodness of fit (`collapse` + `chi2tail()`, build .151) | | |
| Nonparametric | Mann–Whitney (`ranksum`), signed-rank (`signrank`), Kruskal–Wallis (`kwallis`), Friedman (`egen rank()` + `collapse`, build .151) | | |
| ANOVA | factorial and ANCOVA (`anova`), Tukey and Dunnett (`pwmean`), repeated measures (`anova …, repeated()`, build .147); Welch's ANOVA (`collapse` + `Ftail()`), Games–Howell (`ttest, unequal` + `tukeyprob()`) and pairwise comparisons with every adjustment (`ttest` or `ranksum`), build .151; planned contrasts (`regress ibn.group, noconstant` + `lincom`), build .152 | | |
| Regression | multinomial (`mlogit`), probit, negative binomial (`nbreg`), quantile (`qreg`), zero-inflated (`zinb`, build .147); hurdle (`logit` + `tnbreg` or `tpoisson`), natural spline (`mkspline` + `regress` + `test`), robust (Huber's weights, `regress [aw=]` repeated), build .152 | | GAM (no Stata command) |
| Multilevel and panel | linear mixed (`mixed`), GLMM (`melogit`), panel FE (`xtreg, fe`), panel RE (`xtreg, re vce(cluster id)`, build .147) | dynamic panel: `xtabond2` (SSC) | |
| Time series (13 pages) | | | all 13 (the console does run `arima` and `var` when typed) |
| Survival | Kaplan–Meier (`sts list`, `sts graph`, `sts test`), Cox (`stcox`), parametric (`streg`) | | |
| Scales | PCA (`pca`), factor analysis (`factor` + `rotate`) | | |
| Resampling and planning | bootstrap (`bootstrap` + `estat bootstrap`), permutation (`permute`, build .147); power and sample size for means (`power twomeans`, `onemean`, `pairedmeans`), proportions (`power twoproportions`, `oneproportion`), correlation (`power onecorrelation`) and ANOVA (`power oneway`), and precision (`display`, `ciwidth onemean`), build .150 | | |
| Survey and missing data | survey estimates and survey test (`svy:`), missing-data patterns (`misstable`), multiple imputation (`mi set`, `mi register`, `mi impute chained`, `mi estimate`, build .147) | | |
| Predictive | k-means (`cluster kmeans`); ridge, lasso, elastic net (`markout`, `splitsample`, `lasso`/`elasticnet`, `lassocoef`, `lassogof`) and hierarchical (`cluster wardslinkage`, `cluster generate`), build .147; classification check (`roctab`, `brier`, `tabulate`), build .152 | | decision tree (no Stata command) |
| Data management | reshape long and wide (`reshape`), duplicates (`duplicates list` and `tag`), since build .145 | merge and append: a second file (by design) | |

**Same numbers, with a difference the log explains in a comment:**
- one and two proportions: the page's interval is Wilson's, Stata's `prtest` prints Wald's;
- McNemar: the page applies a continuity correction;
- Mann–Whitney and signed-rank: the page's p-value uses R's continuity correction (comment added in build .142);
- factorial ANOVA and ANCOVA: Stata uses Type III sums of squares, the page Type II;
- probit: the page's standard errors use expected information, Stata's observed (comment added in build .142);
- negative binomial: R reports θ, Stata α, and R's standard errors treat θ as known (comment extended in build .142);
- Dunnett: the critical value assumes equal group sizes (comment added in build .142);
- panel FE: the page clusters by subject; Stata's conventional standard errors differ;
- panel RE (build .147): the page's clustered standard errors are plm's HC1 with G − 1 df; the console prints Stata's
  (the GLS regression's sandwich, clustered by panel); the coefficients agree;
- permutation (build .147): the page uses coin's independence test; the console prints `permute`'s T(obs) and Monte
  Carlo p-values, which agree up to random variation;
- zero-inflated (build .147): the console polishes pscl's fit to the exact maximum (Stata's); the page keeps pscl's,
  which agrees to 5–6 digits;
- lasso, ridge, elastic net and multiple imputation (build .147): the console draws the page's split, folds and
  imputations (R's random numbers), so the numbers are the page's; Stata draws its own, as the comments say.
- power and sample size (build .150): for means and ANOVA, Stata's t and F tests are what the page computes (R's pwr
  counts both tails, as Stata does); the page shows n before rounding and Stata rounds it up (`nfractional` shows the
  same fraction). For proportions and correlations, Stata's tests (Pearson's chi-squared, the score test, Fisher's z)
  are not pwr's approximations (Cohen's arcsine h, `pwr.r.test`), so n can differ slightly; the logged `display` line
  reproduces the page's power in Stata.
- natural spline (build .152): the fit and the predictions are the same, but each basis has its own coefficients. `test`
  compares each predictor with all the others in the model, while the page's table (R's `anova`) adds them in order, so
  with two or more predictors only the last F is the same;
- robust regression (build .152): the code repeats Huber's weights to full convergence and R's `rlm` stops at 10⁻⁴, so
  the coefficients agree to 4–5 digits. Stata's own `rreg` (Huber's weights, then biweights) is another estimator;
- hurdle (build .152): R reports log(θ), Stata `/lnalpha`, which is minus log(θ);
- classification check (build .152): `xtile` can put a value that sits on a cut into the neighbouring tenth.

## 3. Fixed in build .142

The seven bugs found by the inventory:
1. `factor` with two or more factors crashed ("subscript out of bounds"). It runs, with Stata's `pf`, `ipf`, `pcf` and
   `ml`, and `rotate` (varimax, promax, oblimin). The manual's examples match (for `ml`, see section 6).
2. Typed `xtreg, fe|re`, `stcox`, `streg` and `pwmean` showed a different command from the one typed. They now show
   what was typed.
3. `qreg` printed R's table and standard errors. It prints Stata's table with Stata's default (iid) standard errors.
4. `mcc`/`mcci`, `pca` and `melogit`/`mepoisson` printed R's layout. They print Stata's; `melogit` fits by adaptive
   quadrature as Stata does.
5. `estat bootstrap` was refused. It prints the normal, percentile, BC and BCa intervals.
6. A group rename, `rename (a b) (c d)`, was refused with a wrong message. It runs, and swaps work.
7. An unknown `estat` subcommand said `"estat" is not a Stata command`. It lists the subcommands available.

Found by the round-trip test and the graph check, also fixed:
- `sts graph` showed the survival table and logged `sts list`. It opens on the curve and logs `sts graph`. The
  Kaplan–Meier page's own code now includes `sts graph` too, because the page draws the curve.
- `graph matrix y x1 x2` opened an empty scatter-plot matrix. It draws the variables typed, and takes 2 to 6 of
  them, as the Charts page does.
- After `margins, dydx()`, `at()` or several terms, `marginsplot` said the previous command was not margins, or
  redrew an older `margins` over a factor. It now says what it cannot draw yet.
- `graph bar (count), over(g)` drew percentages. It draws counts.
- Graph options that are not drawn now print a note instead of being dropped without a word: `normal` and
  `kdensity` over a histogram, `normal` over a density, `by()` on a scatter, a second variable or `stack` in
  `graph bar`, and `avplots` (one plot at a time).

## 4. Charts (Print in console)

- **Runs in the console (29 in the test):**
  - bars: bar, grouped, stacked count, stacked %, Likert, dot (`graph dot`, since build .146);
  - pie and donut (drawn as a pie);
  - distributions: histogram, density, box, box by group, and since build .146 the normal quantile and probability
    plots (`qnorm`, `pnorm`);
  - scatter: plain, with a fitted line, with a smoother (`lowess`), scatter matrix;
  - before and after (build .146): dumbbell (`graph dot (mean) y1 y2, over()`), slope (`collapse` then
    `twoway pcspike`), paired (`twoway pcspike`);
  - time series (build .146): autocorrelations and partial autocorrelations (`ac`, `pac`, after `tsset`);
  - estimates: means, proportions;
  - survival curves.
- **Build .146 also made the code draw the page's chart in Stata** where it did not: the histogram's bars and curves
  (`discrete`, `bin()`, `width()`, `start()`, `normal`, `kdensity`), the density's kernel and half-width, the
  smoother (Stata's `lowess`; the page joined bin means), the slope chart (group means; the code drew a spike per
  row), the dumbbell (`graph dot`; the code drew rows) and the paired chart. Each chart's code, run back in the
  console, opens the same chart with the same numbers (`tests/console-graphs.test.mjs`), and its R code runs in R
  4.3.3 without an error or a warning. Checked in R on made-up data: the kernel densities (all eight kernels) match
  the formula computed in R to rounding and R's `density()` to within its binning (3 in 100,000); lowess, the Q–Q
  points, the bar counts, the AC, the PAC (both kinds) and Ljung–Box Q match R to rounding.
- **Run since build .145:** line, area and panel lines, the timeline charts used with large surveys. Their code reads
  text dates with `date()`, `monthly()` and the other date functions, makes the time step with `mofd()`, `qofd()` …,
  and draws inside `preserve` … `collapse` … `restore`, which the console now carries out as Stata does.
- **Refused (4 in the test):** violin, hexbin, correlation heat map and heat map: user-written commands (`vioplot`,
  `hexplot`, `heatplot`).
- **Not yet in the test (9):** multi-line, map (`spmap`, user-written), coefficient plot (`coefplot`, user-written),
  and the six model charts (prediction, interaction, marginal effects, event study, model comparison, conjoint),
  which print `margins` and `marginsplot`.

## 5. Graphs and the Plots pane

Every graph drawn on screen is copied to the dock's **Plots** pane, with the command that draws it (`PLOTS.md`).
"Browser" rows were seen in a real browser in build .143: the typed-graph check, `tests/plots-pane-e2e.cjs`, and the
existing browser tests run on made-up data (Univariate, compare means, correlation matrix, Text analysis, Networks
with a model run, Maps). "Code" rows are read from the source: the graph is passed to the pane's hook, `svgRef`.

| Where the graph is made | In the Plots pane | Command shown | How we know |
|---|---|---|---|
| Charts page: every chart type, and the typed graphs that open it (`histogram`, `kdensity`, `graph box`, `scatter`, `twoway`, `line`, `tsline`, `xtline`, `graph bar`/`hbar`, `graph pie`, `graph matrix`; since build .146 `graph dot`, `lowess`, `qnorm`, `pnorm`, `ac`, `pac`, `twoway lowess`/`kdensity`/`pcspike`/`rspike`) | ✅ | the typed command, or the chart's own code | browser (`tests/console-graphs-e2e.cjs` for build .146) |
| Charts page: the "left out of the score" strip under a mean score | ✅ since build .143 | the chart's code | code |
| Univariate tab: histogram, box plot, bar chart | ✅ | `histogram`, `graph box`, `tabulate` | browser |
| Bivariate tab: box plot by group (`oneway`), stacked bars (`tabulate`) | ✅ | the command | browser |
| Bivariate tab: scatter | ✅ | | code |
| Correlation matrix | ✅ (titled since build .143) | `pwcorr …, sig obs` | browser |
| Regression page: coefficient plot, residual plots (Checks), margins plot (`marginsplot`), average marginal effects | ✅ | the model's command | browser |
| Regression page, Influence panel (`avplot`, `avplots`, `lvr2plot`, `rvfplot`'s marked plot) | ✅ since build .143 | the model's command, then `avplot x` etc. | browser |
| Tests ▾ pages: their plots (Kaplan–Meier curve, diagnostics, forecasts) | ✅ | the page's code | browser |
| t-tests page: the means with their intervals; the difference and its interval | ✅ (the second since build .143) | `ttest …` | browser |
| SEM: path diagram | ✅ | the model's syntax (since build .143) | browser |
| Networks: network map, groups | ✅ (titled since build .143) | — (R only) | browser |
| Networks, model: goodness-of-fit charts | ✅ since build .143 | R: `plot(ergm::gof(fit))` | browser |
| Text analysis: word clouds, top words, keyness, keywords by group, word network, text lengths, topics | ✅ (titled since build .143) | — (R only; the tab's View R code) | browser |
| Maps | ✅ | `spmap` (user-written) | browser |
| Time series tab (series, ACF, PACF), Predict | ✅ | | code |

Not sent: the small odds bars inside the network model's results table, which belong to the table.

Typed `pwcorr`, `correlate`, `ttest`, `ranksum`, `kwallis` and `corrgram` print their tables and draw nothing, as in
Stata.

**Typed graph commands refused with a message (nothing is drawn):** `graph hbox`, `twoway lfitci`, `twoway qfit` and
the other twoway plot types the console does not draw (named in the message; before build .146,
`twoway (scatter y x) (qfit y x)` drew the scatter alone without a word), `graph dot` without `over()`, `twoway
pcspike` with a spike at each row's own x, `stem`, `dotplot`, `spikeplot`, `cprplot`, `coefplot`; and the options
that would change the numbers: `lowess, logit`/`adjust`, `kdensity, at()`/`student()`, `ac, generate()`,
`pac, srv`.

**Drawn differently from Stata, and the console says so:**
- `histogram …, by()`: one histogram of every row;
- `twoway kdensity …, by()` and `lowess …, by()`: one chart with a curve per group (Stata draws a panel for each);
- `twoway lowess y x` alone: the points are drawn too;
- `graph dot (mean) y1 y2, over(g)`: the dumbbell chart (the two markers joined by a line);
- the look options (colours, markers, `scheme()` …) are named as not drawn; `title()`, `subtitle()`, `xtitle()`,
  `ytitle()` and `note()` go to the chart's titles;
- `scatter …, by()`: one scatter of every row;
- `graph bar y1 y2 …` or `, stack`: the first variable only;
- `rvpplot x`: residuals against the fitted values;
- `avplots`: one added-variable plot at a time, picked in the panel;
- `marginsplot` after `margins, dydx()`, `at()` or several terms: refused, with the reason.

## 6. Known differences (checked, and kept)

- **Dunnett's critical value** (`pwmean, mcompare(dunnett)`): 2.461948, Stata 2.461986. The calculator's value is the
  exact one (checked against SciPy's multivariate t); the difference is in the 5th digit.
- **`factor, ml`**: loadings can differ by 1 in the 4th decimal. Stata stops its optimizer just short of the optimum;
  the log likelihood, AIC, BIC and both LR tests agree.
- **`rotate`, varimax**: a value in the Difference column can differ by one unit in the last digit, from rounding.
- **`melogit`**: coefficients and standard errors agree with Stata 19 to 6–7 digits; the standard error of var(_cons)
  in the 5th digit (Stata stops iterating early).
- **`bootstrap`**: the random draws differ from Stata's, so the numbers differ by simulation error.

## 7. What comes next

1. **Step 2 (build .143), done:** every graph in the Plots pane, a badge for a new plot, a setting to open the pane on
   a new plot, Zoom and Go to source (`PLOTS.md`).
2. **Step 3 (build .144), done:** a graph editor in the pane (text, colours, background, letters, size; Undo and
   Reset), with each edit written out as Stata options and R lines (`PLOTS.md`).
3. **Step 4:** the refused commands that are built into Stata, in three builds:
   - build .145, done: `preserve`/`collapse`/`restore`, the date functions and date formats (the timeline charts),
     `reshape`, `duplicates`, `xtline`;
   - build .146, done: `graph dot`, `twoway pcspike`, `ac`/`pac`, `qnorm`/`pnorm`, `lowess`, the normal and kernel
     density curves over a histogram, Stata's `kdensity` and Stata's histogram bars;
   - build .147, done: the refused Tests ▾ pages — repeated-measures `anova`, `zinb`/`zip`, `xtreg, re vce(robust)`,
     `permute`, `cluster …linkage` with `cluster generate`, `markout`, `splitsample`, `lasso`/`elasticnet` with
     `lassocoef` and `lassogof`, and `mi set`/`register`/`impute chained`/`estimate` (`CONSOLE.md`). Still refused:
     `xtabond2` (SSC) and `merge`/`append` (a second file).
4. **Build .148, done (asked for along the way):** survey responses into a time series. In the console: `tsset`/`xtset`
   stop on text and repeated dates as Stata does, with the lines that work; `mvdecode` changes only the variables listed;
   `list` shows dates; `assert` and `isid`; a ↶ Undo fix. In the Time series tab: weekly waves, Monthly from daily
   dates, missing-code warning, **Share answering…**, the survey-rows note. The tab's logged Stata now runs in the
   console with the tab's numbers (it stopped at `assert` before), and its R runs in R (`CONSOLE.md`,
   `TIME-SERIES-SETUP.md`).
   **Build .149, done:** "Fit with the gaps" in the Time series tab (`newey …, force`); time-series operators after any
   operator and in `if` conditions in the console (`TIME-SERIES-SETUP.md`, `CONSOLE.md`).
5. **Step 5, done:** real Stata code for the pages that log only a comment. The 13 time-series pages are retired (not in
   the menus), so this was about the 17 live ones: 15 now log code that runs, and two (GAM, decision tree) have no Stata command. Still refused in the console: `by …: generate` and `by …: assert`
   with `_n`, `_N` or subscripts. These are the Time series tab's "add the event variables" lags and its population-rate
   check.
   - build .150, done: the five planning pages log `power twomeans`/`onemean`/`pairedmeans`/`twoproportions`/
     `oneproportion`/`onecorrelation`/`oneway` and, for precision, `display` lines (and `ciwidth onemean, knownsd` for
     a mean); the console runs them with Stata's formulas, rounding and layout (`CONSOLE.md`);
   - build .151, done: goodness of fit, Friedman, Welch's ANOVA, Games–Howell and pairwise comparisons, which have no
     command of their own, are worked out from Stata's building blocks; for them the console learned `r()`, `e()`,
     `_b[]`, scalars and `x[3]` inside `generate`, `replace`, `egen` and `if`, `r()` after `ttest`, `tukeyprob()`, and to
     number the rows after `keep`/`drop` as Stata does (`CONSOLE.md`);
   - build .152, done: planned contrasts, the classification check, hurdle, natural spline and robust regression; for
     them the console learned `lincom`, `tnbreg`, `tpoisson`, `roctab`, `brier` and `mkspline` (`CONSOLE.md`). The GAM and
     the decision tree, which have no Stata command, keep an explained comment that names what comes closest.
6. **Step 6, done:** `tests/stata-cert/gm26_certify_part5.do` (374 cases, 1,183 commands: every manual case no run had
   seen, 161 written cases in `part5-cases.json`, and the code of every live page and chart in `part5-pages.json`, from
   `make-pages.mjs`) was run in Stata 19 on 22 December 2026. Builds .153 (page code, layouts) and .154 (the console)
   correct what the review and the run found. The code of every page and chart in the pack runs in both, and
   prints the same up to digits that are explained. 68 steps of the 1,183 still differ, each with its reason in
   `known-differences.json` (`VALIDATION.md`). The checks
   that earlier builds left for a real Stata (bars' edges, `kdensity`'s points, the layouts of `lasso`, `mi`, `power`
   and `mkspline`, `newey` with gaps, the wording of errors) were part of it and are settled.
7. **Build .155, done (asked for before step 7):** the panel commands. `xtreg` (`fe`, `re`, `be`, `mle`, `cre`, `pa`) is a model of
   the console, so `predict`, `test`, `lincom`, `margins`, `estimates store` and `hausman` work after it; `xttest0`, `estat
   mundlak`, `xtsum`, `xttab`, `xttrans`, `xtdescribe`, `xtpcse`, `xtgls`, `xtlogit`, `xtprobit`, `xtpoisson`, `clogit` and `xtgee` are new
   (`CONSOLE.md`). A short check pack for Stata 19, part 6 (`gm26_certify_part6.do`, on 15 invented countries), asks about
   the layouts that no Stata log or manual example shows (`VALIDATION.md`).
8. **Build .156, done:** the panel commands print what Stata 19 printed for part 6 of the pack (626 of 651 commands in every number and line,
   the others explained); `contrast`, `xtreg, fe absorb()`, `estimates replay` and Stata's rule for collinear predictors (`CONSOLE.md`, `VALIDATION.md`).
9. **Build .157, done:** Stata 19 answered part 7, the last pack: when it leaves out a collinear predictor, how it reads `2.x 3.x`, `dfabsorb`, weights in
   `xtpcse` and `xtgls`. `margins r.x` and the other contrasts of margins are new, with `over()`, `at()` and `marginsplot` (`CONSOLE.md`, `VALIDATION.md`).
10. **Step 7, done (build .158):** the same coverage for R. The R code of every command, Tests page and chart was run in R, and gives the calculator's numbers: 87% of them are
    printed by R too (24% before), and 8 of 2,816 steps still stop (509 before), each with its reason (`CONSOLE.md`, `VALIDATION.md`, `tests/r-code/`).

11. **Build .159, done:** `[fw=]` in `regress`, `logit`, `logistic`, `poisson` and `ologit`, with the commands after them; `mlogit` with `vce(robust)`, `vce(cluster)`, `vce(opg)`, weights and `svy:`
    (`CONSOLE.md`, `VALIDATION.md`).

12. **Build .160, done:** `ivregress` with its three `estat` tests, `tobit`, `estat classification`, `lroc`, `roctab, graph`, `expand` and `clonevar`; 13 manual examples listed as gaps since build .122
    turned out to work and are checked now (`CONSOLE.md`, `VALIDATION.md`).

13. **Build .161, done:** Stata 19 answered part 8 of the check pack, about everything new in builds .159 and .160: 429 of 453 steps agree in every number and line (340 before). `ivregress` with `igmm`, `center` and `hac`,
    `regress` with `[iw=]`, `ci means` with weights, and base categories that predict perfectly are new. The pack also holds Stata's output for the next commands: `test`, `margins` and `predict` after `mixed` and `melogit`,
    `median`, `signtest`, `sktest`, `centile`, `prtest a == b`, `esize`, `cloglog`, `truncreg`, `ivprobit`, `ivtobit` (`CONSOLE.md`, `VALIDATION.md`).

14. **Build .162, done:** the commands part 8 had asked about in advance: `test`, `margins`, `predict` and `estat icc` after `mixed`, `melogit` and `mepoisson`; `median`, `signtest`, `sktest`, `centile`, `prtest a == b`, `esize`, `estat esize`,
    `nlcom`, `contract`, `estat summarize`, `estat vce`, `lsens`; `cloglog`, `truncreg`, `ivprobit`, `ivtobit`, `zip` and `zinb` with their options, and `svy:` before them. 481 of the 518 steps of part 8 agree in every number and line, and none is
    refused any more (`CONSOLE.md`, `VALIDATION.md`).

15. **Build .163, done:** Stata 19 answered part 9 of the check pack, about everything new in build .162: 513 of 673 steps agree in every number and line (481 before). Weights as formulas, `sts test, fh()`, random slopes in `melogit` and `mepoisson`, and `menbreg`
    with Stata's quadrature, `estat effects`, `testnl`, and more after `mixed`, `ivprobit` and `ivtobit`. The pack also holds Stata's output for the next commands (375 steps): three levels, robust errors and weights in `mixed`; `didregress`; `heckman`; `sureg`, `suest`; `fracreg`, `betareg`;
    `kap`, `icc`; choice models; `teffects`; `xtivreg`; `matrix` and `program define`; tables (`CONSOLE.md`, `VALIDATION.md`).

Gaps that courses would notice, for a later build: `predict`, `test`, `margins` after `sem`; a second level in `mixed`; `vce(robust)` with `mixed`; `meologit`; `histogram, by()`; `matrix` and `program define`.
