# Console coverage: the code behind every button (build .142)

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
- **A browser check of the graphs** (build .142, run by hand): each graph command typed in the console, and each
  graph-drawing page, checked for its plot in the Plots pane and the command shown under it (section 5).
- **Stata 19 itself**: the Stata-manual examples (`tests/validation`, `VALIDATION.md`) and the four check packs run
  in Stata 19 (`tests/stata-cert`).

## 1. Summary

| Area | Buttons | Code runs, same numbers | Refused, with a message | Logs only a comment |
|---|---|---|---|---|
| Tests ▾ pages | 78 | 33 | 15 | 30 |
| Chart types in the test | 27 | 18 | 9 | — |
| Chart types not yet in the test | 11 | dumbbell runs; the 6 model charts print `margins` + `marginsplot` | slope, map, coefficient plot | — |

## 2. Tests ▾ pages

| Group | Code runs, same numbers | Refused (what the console says) | Logs only a comment |
|---|---|---|---|
| t-tests from summaries | one-sample, two-sample, paired (`ttesti`) | | |
| Proportions and categorical | one and two proportions (`prtest`), exact binomial (`bitest`), Fisher (`tabulate, exact`), McNemar and exact McNemar (`mcci`) | | goodness of fit |
| Nonparametric | Mann–Whitney (`ranksum`), signed-rank (`signrank`), Kruskal–Wallis (`kwallis`) | | Friedman |
| ANOVA | factorial and ANCOVA (`anova`), Tukey and Dunnett (`pwmean`) | repeated measures: `anova …, repeated()` | Welch, Games–Howell, planned contrasts, pairwise (Holm) |
| Regression | multinomial (`mlogit`), probit, negative binomial (`nbreg`), quantile (`qreg`) | zero-inflated: `zinb` | hurdle, robust, natural spline, GAM |
| Multilevel and panel | linear mixed (`mixed`), GLMM (`melogit`), panel FE (`xtreg, fe`) | panel RE: `xtreg, re vce(robust)`; dynamic panel: `xtabond2` (SSC) | |
| Time series (13 pages) | | | all 13 (the console does run `arima` and `var` when typed) |
| Survival | Kaplan–Meier (`sts list`, `sts graph`, `sts test`), Cox (`stcox`), parametric (`streg`) | | |
| Scales | PCA (`pca`), factor analysis (`factor` + `rotate`) | | |
| Resampling and planning | bootstrap (`bootstrap` + `estat bootstrap`) | permutation: `permute` | power for t, proportions, correlation, ANOVA; precision |
| Survey and missing data | survey estimates and survey test (`svy:`), missing-data patterns (`misstable`) | multiple imputation: `mi` | |
| Predictive | k-means (`cluster kmeans`) | ridge, lasso, elastic net: `markout`; hierarchical: `cluster wardslinkage` | decision tree, classification check |
| Data management | | merge and append: a second file (by design); reshape long and wide: point to Tests ▸ Data; duplicates: `duplicates list` | |

**Same numbers, with a difference the log explains in a comment:**
- one and two proportions: the page's interval is Wilson's, Stata's `prtest` prints Wald's;
- McNemar: the page applies a continuity correction;
- Mann–Whitney and signed-rank: the page's p-value uses R's continuity correction (comment added in build .142);
- factorial ANOVA and ANCOVA: Stata uses Type III sums of squares, the page Type II;
- probit: the page's standard errors use expected information, Stata's observed (comment added in build .142);
- negative binomial: R reports θ, Stata α, and R's standard errors treat θ as known (comment extended in build .142);
- Dunnett: the critical value assumes equal group sizes (comment added in build .142);
- panel FE: the page clusters by subject; Stata's conventional standard errors differ.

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

- **Runs in the console (18 in the test):**
  - bars: bar, grouped, stacked count, stacked %, Likert;
  - pie and donut (drawn as a pie);
  - distributions: histogram, density, box, box by group;
  - scatter: plain, with a fitted line, with a smoother, scatter matrix;
  - estimates: means, proportions;
  - survival curves.
- **Refused (9 in the test):**
  - dot and paired dots: `graph dot`;
  - line, area and panel lines: `collapse`, which would replace the data (`preserve`/`restore` are step 4). With
    text dates the code also uses `date()`. These are the timeline charts used with large surveys.
  - violin, hexbin, correlation heat map and heat map: user-written commands (`vioplot`, `hexplot`, `heatplot`).
- **Not yet in the test (11):** dumbbell (runs), multi-line, slope (`twoway pcspike`, refused), map (`spmap`,
  user-written), coefficient plot (`coefplot`, user-written), and the six model charts (prediction, interaction,
  marginal effects, event study, model comparison, conjoint), which print `margins` and `marginsplot`.

## 5. Graphs and the Plots pane

Every graph drawn on screen is meant to be copied to the dock's **Plots** pane, with the command that draws it.

"Browser" rows were seen in the browser check: the graph drew and arrived in the pane (or drew and did not). "Code"
rows are read from the source: the graph is (or is not) passed to the pane's hook, `svgRef`; they are checked in the
browser in step 2.

| Where the graph is made | In the Plots pane | Command shown | How we know |
|---|---|---|---|
| Charts page: every chart type, and the typed graphs that open it (`histogram`, `kdensity`, `graph box`, `scatter`, `twoway`, `line`, `tsline`, `xtline`, `graph bar`/`hbar`, `graph pie`, `graph matrix`) | ✅ | the chart's own code (build .142; it was `graph hbar, over(x)` under a bar chart of a mean, and empty for density, scatter and pie charts) | browser |
| Charts page: the "left out of the score" strip under a mean score | ❌ | | code |
| Bivariate tab: box plot by group (`oneway`), stacked bars (`tabulate`) | ✅ | the command | browser |
| Univariate tab (histogram, box plot), Bivariate tab (scatter, correlation matrix card) | ✅ | | code |
| Regression page: coefficient plot, residual plots (Checks), margins plot (`marginsplot`), average marginal effects | ✅ | the model's command | browser |
| Regression page, Influence panel (`avplot`, `avplots`, `lvr2plot`, `rvfplot`'s marked plot) | ❌ | | browser |
| Tests ▾ pages: their plots (Kaplan–Meier curve, diagnostics, forecasts) | ✅ | the page's code (build .142; it was empty) | browser |
| t-tests tab, Time series tab (series, ACF, PACF), SEM path diagram, network plots, Text analysis, Predict, Maps | ✅ | | code |
| Compare means: the difference and its confidence interval | ❌ | | code |
| Networks, model: goodness of fit, tie steps | ❌ | | code |

Typed `pwcorr`, `correlate`, `ttest`, `ranksum`, `kwallis` and `corrgram` print their tables and draw nothing, as in
Stata.

Connecting the four ❌ rows is step 2 (build .143).

**Typed graph commands refused with a message (nothing is drawn):** `graph hbox`, `graph dot`, `twoway lfitci`,
`twoway qfit`, `twoway area`, `qnorm` and `pnorm` (the message points to `swilk` and `histogram`), `lowess`, `stem`,
`dotplot`, `spikeplot`, `cprplot`, `coefplot`, `ac`, `pac`.

**Drawn differently from Stata, and the console says so:**
- `histogram …, by()`: one histogram of every row;
- `histogram …, normal` / `kdensity` and `kdensity …, normal`: no curve over it;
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

1. **Step 2 (build .143):** every graph in the Plots pane: the four ❌ rows above, a badge for a new plot, a setting to
   open the pane on a new plot, zoom, and "go to source".
2. **Step 3 (build .144):** a graph editor in the pane (colours, fonts, text, size; undo and reset), with each edit
   written out as Stata options and R lines.
3. **Step 4:** the refused commands that are built into Stata: `preserve`/`collapse`/`restore` and the date
   functions (the timeline charts), `graph dot`, `twoway pcspike`, `ac`/`pac`, `qnorm`/`pnorm`, `lowess`, the normal
   curve over a histogram, and the refused Tests ▾ pages above.
4. **Step 5:** real Stata code for the 30 pages that log only a comment (the time-series pages first: the console
   already runs `arima` and `var`).
5. **Step 6:** Stata 19 check pack, part 5.
6. **Step 7:** the same coverage for R.
