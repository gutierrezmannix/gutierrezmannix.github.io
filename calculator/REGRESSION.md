# Robustness: the same model, its standard errors side by side — build 2026-12-08.126

Regression → **6 · Checks** now ends with a **Robustness** panel. It refits the model with its standard errors
computed several ways and shows them side by side:

| Column | What it is | Stata | R |
| --- | --- | --- | --- |
| Classical | the textbook standard errors (equal spread assumed) | `regress` | `lm` |
| Robust HC1 | Huber–White, as Stata's default robust | `vce(robust)` | `vcovHC(m, "HC1")` |
| Robust HC3 | each residual divided by 1 − its leverage; safer below about 250 rows (Long & Ervin 2000) | `vce(hc3)` | `vcovHC(m, "HC3")` |
| Clustered | CR1, t on G − 1 degrees of freedom | `vce(cluster g)` | `vcovCL(m, cluster = ~g)` |
| Wild bootstrap | the wild cluster restricted bootstrap (WCR), for few clusters | `boottest` / `wildbootstrap` | `fwildclusterboot::boottest` |

- **Each cell** shows the p-value and the interval. Hovering shows the standard error.
- **The verdict:** each term is marked **holds** when it is significant with every method (or with none), and
  **depends** when the conclusion changes with the choice. Cells that disagree with the standard errors the model
  uses are shaded; that column is marked ✓.
- **What this means:** a paragraph in words. It names the terms that depend and what to report. It warns when there
  are fewer than about 40 clusters (Cameron, Gelbach & Miller 2008; MacKinnon, Nielsen & Webb 2023), says when Webb
  weights were chosen, and recommends HC3 for small samples.
- **Controls:**
  - **Cluster by:** the groups the rows come in. The default is the model's cluster variable, or its survey PSU.
  - **Bootstrap weights:** Auto picks Webb with 12 clusters or fewer, else Rademacher. Rademacher and Webb can also
    be chosen directly.
  - **Draws:** 999, 9,999 or 99,999.
  - **Seed:** fixes the random draws.
- **The sample:** every column uses the same rows, those that have the cluster variable.
- **Model types:**
  - Logit, ordered logit and Poisson get the classical, robust and clustered columns. The wild bootstrap here is for
    linear models.
  - With weights there is no HC3 column, since the page offers HC3 for unweighted regression; the bootstrap is
    weighted.
  - With a survey design, a survey column is added.
- **Running it:** the panel runs as a background job with the page's progress bar. Nineteen coefficients with 50
  clusters and 9,999 draws take about a second.
- **Copy and Print in console:**
  - **Copy the table** copies it as text with tabs, ready for a spreadsheet.
  - **Print in console** writes `regress` and `estimates store` for every column, `boottest` with the page's
    settings, `estimates table`, the R lines, and the table itself.

Elsewhere on the page:
- **The checks list** gains two items: "Few clusters" and "A conclusion depends on the standard errors" (or
  "Conclusions hold across standard errors").
- **Step 4** counts the groups of the cluster variable. With fewer than about 40, it points to step 6.

**Fixed along the way:** Print in console wrote `vce(robust)` and R's HC1 for a model fitted with HC2 or HC3. It now
writes `vce(hc2)` / `vce(hc3)` and `vcovHC(m, type = "HC3")`.

## The wild cluster bootstrap

Source: `src/wild-boot.mjs` (the engine) and `src/robustness.mjs` (the table). Both are copied into
`src/app/engine.mjs` by `tools/robustness.py`.

To test b_k = r, the model is refitted with b_k fixed at r. Each bootstrap sample keeps that fit and multiplies the
residuals of every cluster by one random weight. The weights can be:
- Rademacher: ±1;
- Webb: ±√½, ±1, ±√1.5;
- Mammen's two points;
- a standard normal.

The t statistic of each sample uses its own clustered (CR1) standard error. The conventions are boottest's and
fwildclusterboot's:
- B draws, with the original sample not among them.
- With Rademacher weights and 2^G ≤ B, all 2^G sign patterns are used. The result is then exact and needs no seed.
- The symmetric p-value is the share of draws with |t*| > |t|. The draws with all weights +1 and all −1 tie exactly
  with t and are not counted.
- The equal-tailed p-value is 2 × min(share t* > t, share t* < t).
- The interval is every r whose p-value is above 1 − level: the test inverted, with the same draws, found by
  bisection.
- Weights enter as weighted least squares.

Everything is written as a function of r, so each draw keeps five numbers. One draw costs O(G·k), or O(G²) when the
clusters are fewer than the coefficients. The random draws come from a seeded xoshiro128**. They differ from Stata's
and R's, so with random draws p-values agree within simulation error (about ±0.003 at 99,999 draws); with
enumeration they agree exactly.

## Regression diagnostics (build .130)

Source: `src/diagnostics.mjs` (the engine, copied into `src/app/engine.mjs` by `tools/diagnostics.py`) and
`src/diagnostics.js` (the console commands and the page panel).

**Step 6 · Checks** gains three checks for a linear model fitted without weights:
- *Breusch–Pagan* (Stata's `estat hettest`): does the spread of the errors change with the fitted values? With
  classical standard errors and p below the level, the check offers robust standard errors, as before. It replaces the
  earlier rule of thumb (the correlation of |residuals| with the fitted values), which is kept for weighted models.
- *Ramsey RESET* (`estat ovtest`): do powers of the fitted values add to the fit? A missing curve or interaction.
- *Influential rows*: does a predictor change significance when the rows with a Cook's distance above 4/N are left
  out? Otherwise, does one row have a Cook's distance above 1?

**The Influence panel** follows Robustness in step 6:
- a plot, chosen with *Plot*: leverage against the normalized squared residual (`lvr2plot`), the added-variable plot of
  one predictor (`avplot`), or residuals against fitted values (`rvfplot`). The rows with a Cook's distance above 4/N
  are marked and named by a column of the data (*Name the points by*: a column called state, country, name… is
  chosen by itself, or a text column with a value for almost every row);
- the most influential rows: Cook's distance, leverage, studentized residual and the DFBETA of the chosen predictor;
- the model refitted without the rows above 4/N, next to the fit with every row, with the coefficients whose
  significance changes shaded and said in words. Both fits use classical standard errors;
- Copy Stata and Copy R.

Typing `lvr2plot`, `avplot x`, `avplots`, `rvfplot` or `rvpplot x` in the console opens this panel with that plot.

On more than 250,000 rows these checks take a few seconds, so step 6 waits for a click (*Run them*) instead of
running them on its own (about 1.5 seconds for 300,000 rows and 8 coefficients).

**Formulas** (the Stata 19 manual, [R] regress postestimation, Methods and formulas):
- Leverage h is the diagonal of the hat matrix; the standardized residual is e / (s √(1 − h)); the studentized
  residual uses s from the fit without the row; Cook's D = e² h / (k s² (1 − h)²); DFITS = r √(h / (1 − h)); COVRATIO
  = (s₍ᵢ₎² / s²)ᵏ / (1 − h); Welsch's distance = DFITS √((n − 1) / (1 − h)); DFBETA is the change in one coefficient
  without the row, in standard errors computed without the row (R's `dfbetas`).
- `estat hettest`: e² / σ̂² (σ̂² = RSS/N) regressed on the fitted values (or the regressors, `rhs`, or a varlist); the
  statistic is half the explained sum of squares. `iid` is N·R² of e² on them (Koenker); `fstat` the F test.
  `mtest()` tests each variable on its own, with Bonferroni, Holm or Šidák adjustment.
- `estat szroeter`: n (Σ h e² / Σ e² − h̄)² / (2 var(h)), h the ranks of the variable (ties share their mean rank,
  and var(h) is their own variance).
- `estat ovtest`: the F test of the second to fourth powers of the fitted values (of each regressor, `rhs`).
- `estat imtest`: Cameron and Trivedi's decomposition. Heteroskedasticity is White's test, N·R² of e² on the
  regressors, their squares and cross-products (collinear ones dropped). Skewness is N times the uncentered R² of
  z³ − 3z (z = e/σ̂) on the regressors and the constant, with as many degrees of freedom as regressors. Kurtosis is
  (Σ (z⁴ − 6z² + 3))² / Σ (z⁴ − 6z² + 3)², one degree of freedom.

**Checked** (tests/diagnostics.test.mjs, tests/diagnostics-e2e.cjs):
- every influence statistic against R's `influence.measures` to 10⁻⁹ or better;
- Breusch–Pagan in all its forms, RESET and White against R (`lmtest`) to 10⁻⁹;
- the manual's example 10 against what Stata 19 stored: `hettest` and each `mtest` row to 10⁻¹², Bonferroni
  p-values to 10⁻¹⁰; `szroeter`, `ovtest` and `imtest` to 2 × 10⁻⁷. Stata keeps some intermediate variables of
  these three in float; with the residuals rounded to float as Stata stores them, `szroeter` agrees to 10⁻¹⁴. The
  console prints every one of the 91 numbers Stata printed, with the same layout;
- `linktest` against `lm` and `glm`, `lrtest` against `lmtest::lrtest`.

Weights and robust standard errors follow Stata 19 (build .131, checked in its part-3 run): with analytic weights
`estat hettest` uses σ̂² = Σ w e² / N and a weighted auxiliary regression, and `estat ovtest` weighted least squares;
the influence statistics and `estat imtest` are refused with weights, and the heteroskedasticity tests and influence
statistics after robust or clustered standard errors, as Stata refuses them. The page's checks and Influence panel
still show them with robust standard errors: they do not depend on how the standard errors are computed. Frequency
weights are rows, so all but `estat imtest` and `estat szroeter` work after `regress … [fw=]` (build .159). Not
available yet: `leverage` after a weighted regression, the diagnostics after a survey regression, and `lrtest` after
robust standard errors (as Stata, unless `force`).

## Tests

- `tests/wild-bootstrap.test.mjs` uses `tests/data/wild-bootstrap-reference.json`, written by
  `tests/r/wild-bootstrap-reference.R`. That script computes every bootstrap by brute force (each sample refitted
  with `lm.wfit`, CR1 from its definition and checked against `sandwich::vcovCL`, the interval by inverting the
  brute-force p-value) and with fwildclusterboot. It covers:
  - 8 cases: enumerated Rademacher, weighted, equal-tailed, a nonzero null, and Webb and Mammen with explicit
    draws. The p-values are equal (the same count of draws) and the intervals agree to 10⁻⁷. fwildclusterboot gives
    the same p-values, t statistics and intervals.
  - the classical, HC1, HC3 and clustered columns against `lmtest::coeftest` / `coefci`, to 10⁻⁸;
  - the draws: enumeration, seeds, Webb's six values;
  - the console's `boottest` and `wildbootstrap`.
- `tests/robustness-e2e.cjs` runs in the browser on `tests/data/robustness-states.csv` (synthetic, 8 states). It
  checks:
  - the check items, the five columns, the "depends" badge and the shading;
  - that the table fits at 1440 px without scrolling sideways;
  - the Draws and Cluster by controls;
  - Print in console (`vce(hc3)`, `boottest … weighttype(webb)`) and step 4's pointer.
- A model with interactions (spending × region, 8 states) was also checked against fwildclusterboot with 99,999
  draws each: p = .459 vs .456, .152 vs .152, .495 vs .493.

# Simulation audit: robust SEs at full precision, one residual degree of freedom — build 2026-11-27.114

A simulation audit compared regression, t-tests and correlation with statsmodels and SciPy:

- 310 simulated datasets: 260 regressions (ordinary and robust), 398 t-tests (Student, Welch, paired, one-sample) and 160 Pearson and Spearman correlations. They ran from 4 to 2,000 rows, with values from 10⁻⁶ to 10⁸, missing values and ties.
- 5,000-sample Monte Carlo checks of false-alarm rates (all 4.2–5.6%) and 95% coverage (all 94.6–95.6%).
- 264 numbers printed in the console for `regress` (plain, `robust`, `i.`), `ttest` (four kinds), `correlate`, `pwcorr` and `spearman` on three datasets.

Everything agreed except two things, both fixed here:

- **Robust, clustered and survey standard errors lost digits** when a predictor was large relative to its spread, such as values around 100,000 that vary by about 1, timestamps or ID-like codes. The error reached the 5th–6th digit of an SE and the 4th digit of the robust F in very small samples. The sandwich is now formed with centred, rescaled predictors and mapped back exactly. Robust SEs agree with statsmodels HC1, checked in 50-digit arithmetic, to about 10⁻¹⁰. Ordinary data was already exact and is unchanged.
- **A model with one residual degree of freedom was refused** (n = parameters + 1, e.g. 6 rows and 4 predictors). It now runs, as in Stata and R; n = parameters is still refused.

`tests/regression-robust-precision.test.mjs` checks both. Robust and clustered SEs must not change when predictors are shifted by 10³ or 10⁵, and the old build failed that at about 10⁻⁶. `tests/regression-e2e.cjs` now opens the console with its button and closes it before Predictions (build .103). It also counts the lines of the first margins plot, because the Plots panel shows a second copy.

# Random audit against R; omitted terms as in Stata — build 2026-11-02.76

**The audit.** 370 random models on MexicoLapop_Class1.dta, checked against R (`lm`, `glm`, `MASS::polr`, and
sandwich SEs written out by hand). The specs were random draws of:
- the outcome and 1–4 predictors;
- numbers or `i.` categories, with an interaction 15–40% of the time;
- OLS, logit, ordered logit and Poisson;
- classical, robust, clustered (estado) or survey SEs (PSU upm, strata estratopri);
- with or without `weight1500`, and the whole file or one survey year.

Every number was compared: N, R² / F or the log likelihood, each coefficient and SE. The written interpretation was
checked on about 350 of them, and the exported R code was run for 31.

**Two bugs, fixed.**
- *Weights in logit, ordered logit and Poisson.* These models used the weights rescaled to mean 1, as linear models
  do. Stata's `[iw=]` / `[pw=]` and R's `weights =` use them as given. Coefficients and robust / survey SEs were
  unaffected. The log likelihood and the LR chi² were divided by the weights' mean, and the classical SEs multiplied
  by its square root. For `weight1500` (mean 0.91 in the class file) that made the log likelihood and LR chi² about
  10% too large in size and the classical SEs about 5% too small. With other weights the error grows with how far
  their mean is from 1. They now match R to 7 digits.
- *Which value a yes/no outcome models.* With a value label on each code (0 = "Ninguna", 1 = "Alguna"), the two
  values were sorted by their labels. The model could then be P(code 0) instead of P(code 1). It now orders them by
  code, as Stata's `logit` (y ≠ 0).

**Omitted terms, as Stata.** A predictor can be an exact combination of the others in the rows used. Examples:
`year` inside a one-year subgroup, the same income in pesos and in thousands, or an interaction cell with no rows.
The page used to stop with an error. Stata, like R, leaves the term out and fits the rest. The page now does the same:
- the table keeps the term in its place with `0  (omitted)`, or `0  (empty)` for an interaction cell with no rows;
- Stata's line `note: x omitted because of collinearity.` appears under the results, in the console printout above
  the table, and in a note that explains why in plain words;
- a categorical predictor with a single level in the rows used is left out too. Stata shows only its base level;
  R refuses it with "contrasts can be applied only to factors with 2 or more levels";
- the rows used do not change: a row missing a variable that was left out stays out, as in Stata;
- F(df1, df2), the LR test, margins, `estat vif`, the checks and the console use the model that was fitted. Margins
  give the left-out columns a zero coefficient.

All four models do this (`regress`, `glm`, `ologit` in `engine.mjs`).

**Results.**
- Batch 1, 150 specs: 150 of 150 agree with R. Two of them, where R refuses a one-level `factor(year)`, agree once
  year is removed in R.
- Batch 2, 220 specs with more categories and interactions: 214 agree. Of the other 6:
  - 2 are R refusing a one-level factor (same as above);
  - 1 is a logit with perfect separation. The page stops and says so; Stata drops the variable and the rows it
    predicts perfectly;
  - 3 are ordered logits with `year` as a number. R's `polr` takes its SEs from a numerical Hessian, which is
    imprecise when a predictor is in the thousands (year SE 0.0024 here, 0.0000195 in R). With year centered, R gives
    the page's numbers exactly.
- The written interpretation was correct in every model checked.
- The exported R code reproduces the page. For ordered logit it now adds `control = list(reltol = 1e-12)` (polr stops
  early by default) and a comment to center predictors in large units.

Tests: `tests/regression-audit.test.mjs` (weights as given, the modeled value, omitted and empty terms, one-level
categories, the rows used; all five fail on build .75), with R references in `tests/regression-audit-reference.R` and
`tests/data/regression-audit.csv`. `tests/regression-numerics.test.mjs` and `tests/regression-e2e.cjs` now expect
"0 (omitted)" in place of the old error.

# Predictors as Stata enters them; the table printed as Stata prints it — build 2026-11-02.75

**Numbers by default, categories by choice.** `regress pn4 idio2 soct2 q2 educ_nivel` in Stata enters every
variable as a number, even when each code has a label (0 = Peor, 50 = Igual, 100 = Mejor). The Regression page now
does the same (`effMeta` in the Regression tab: a numeric predictor is a number unless the C badge, or `i.x` in the
console, was chosen). Before, labelled codes were dummy-coded without asking, which gave a different model. On
MexicoLapop_Class1.dta the page reproduces the Stata output to every digit:
- N = 10,985; F(4, 10980) = 195.76; R² = 0.0666; Root MSE = 24.024;
- idio2 .0683195 (.0076348), soct2 .1318244 (.0075476), q2 .0110653 (.0157324), educ_nivel −3.235726 (.3451691),
  _cons 44.71347 (1.112894).

Categories stay one click away and are never forced. The results note names the labelled predictors entered as numbers
and offers "Use idio2 as categories" (Stata `i.idio2`); the N / C badge switches either way. With categories chosen:
- the table prints them as Stata does: a row with the variable's name, then each level indented beneath it (Igual,
  Mejor), with the base level left out;
- the command line reads `regress pn4 i.idio2 soct2 q2 educ_nivel`;
- a **marginsplot of idio2** button opens Predictions with that variable on the X axis (Stata `margins idio2` ·
  `marginsplot`). For example: Peor 42.94, Igual 47.41, Mejor 49.36, as in R.

**Stata's table.** The headings are `pn4 | Coef. | Std. err. | t | P>|t| | [95% conf. interval]`. Numbers use
Stata's %9.0g format: up to 7 significant digits, no leading zero (.0683195), and 2.91e-06 for very small values.
P>|t| prints as 0.000. The table has no stars; the publication table on the Export step keeps the star convention.
The coefficient plot prints each estimate next to its dot, in the same format, so the plot and the table show the same
numbers.

Tests: `tests/regression-interp.test.mjs` (factor block, Stata digits against R, plot numbers = table numbers, the
`i.` command line); `tests/labelled-codes.test.mjs` (numbers by default, the categories button);
`tests/regression-numerics.test.mjs` and `tests/regression-e2e.cjs` (Stata formats).

# Output first, compact as in Stata; interpretations checked against R — build 2026-11-02.74

**Layout, the same for all 13 models.** Step 5 shows the output first, then "What the results say" (the verdict, the
sentence, the categories note, Keep in mind, APA), then the key result.
- Linear, logit, ordered logit and Poisson: the ANOVA table with Stata's fit list beside it ("Number of obs =",
  "F(3, 12,570) =", "Prob > F", "R-squared", "Adj R-squared", "Root MSE"; for the others "LR chi2(k)" or "Wald
  chi2(k)", "Pseudo R2", "Log likelihood"). Coefficient rows are tighter.
- The coefficient table, the sentences, the reference note and the coefficient plot use variable names, as Stata
  does. The Labels button switches them to labels.
- The other nine models: their summary prints as "Number of obs = …" and their coefficients as Coef. / Std. err. / z /
  P>|z| / [95% conf. interval], with `_cons` last. Their notes come after the tables.

**Interpretation fixes** (`tests/regression-interp.test.mjs`, 7 tests). Every number in the sentences is checked
against R (lm, glm, MASS::polr) on `tests/data/regression-interp.csv`, made by `tests/regression-interp-reference.R`.
- More than four significant predictors: the sentence ends "; and N more (see the table)". It used to list four as if
  they were all.
- A numeric predictor coded in even steps (0 / 50 / 100; a 1–7 scale as 0–100) is also read per step: "idio2 (+, b =
  0.127, i.e. 6.372 per +50)", and "OR 1.97 per +50" for the ratio models.
- A tiny per-unit effect is read per +10, +100 …, never beyond the variable's range: age gives "OR 0.96 per +10", not
  "per +100".
- "Keep in mind" follows the model. A linear model whose F test had no p-value used to get the odds-ratio note.
- An F of exactly 0 now has p = 1 (`pF`); it had no p-value, which read as "could easily be chance".
- Robust, clustered or survey standard errors with logit, ordered logit or Poisson: a joint Wald test, as Stata
  reports — chi2(k), or the adjusted F(k, d − k + 1) with a survey design. It appears in the fit list and decides the
  verdict, instead of the LR test, which is not valid with sampling weights or clusters. Clustered logit Wald chi2(5)
  = 112.28, as in R.

# Scales read as categories — build 2026-11-02.73

A numeric variable whose every code has a value label (0 = Peor, 50 = Igual, 100 = Mejor; 0 = Ninguno … 3 = Superior)
is read as categories, so a regression gives one row per level, compared with the first level, as Stata's `i.var`.
The results step now says so ("idio2 and educ_nivel are read as categories …") and has a button for each such
predictor, "Use idio2 as a number", which switches it to one slope and runs the model again. The note does not show
when the C badge was chosen on purpose. Checked on MexicoLapop_Class1.dta: `pn4` on `idio2`, `q2` and `educ_nivel`
as numbers gives 0.127, 0.030 and −2.659, N = 12,574, as in R. Test: `tests/labelled-codes.test.mjs`.

# Labelled numbers, missing values and factor levels as in Stata — build 2026-11-02.71

These problems came up while running two class activities on the merged AmericasBarometer (LAPOP) file: 326,433 rows,
29 countries, with value-labelled questions (m1: 1 = Very good … 5 = Very bad).

| Where | Before | Now |
| --- | --- | --- |
| Formulas (`generate`, `replace`, Data → Calculation) | a labelled numeric variable was "text": `generate approve = (5 - m1)/4*100` was refused | formulas use the codes, as Stata does (`numCore`) |
| Conditions | `if soct2 < .` matched no row | missing is larger than any number: `x < .` = not missing, `x >= .` = missing (`condMask`) |
| `generate x = … if …` | when the formula failed, an all-missing `x` was still created and logged | the formula and the conditions are checked first; a failure leaves nothing behind |
| Categorical predictors (`i.year`, or the N/C badge) | levels came from the whole file: years without the outcome became empty dummies ("year = 2021 … are combinations of the other predictors") | levels and the base come from the rows the model uses, as Stata's `i.` does; with no rows at all, the rows-that-do-not-overlap note explains why |
| Results line with a subgroup | "13,193 rows used of 326,433" (the whole file) | "13,193 rows used of 18,116 in the subgroup" |

Checked against base R on the Mexico rows (18,116), for the console path on the raw file and for the Correlation and
Regression pages on a recoded file. Every r, b and N matches, for example:
- `regress approve econ_worse`: b = −17.333, N = 13,193;
- the same with `i.year`: b = −11.656, base 2006.

Tests: `tests/labelled-codes.test.mjs` (4 tests, all failing on build .70).

# Model names as in Stata, and rows that do not overlap — build 2026-11-02.70

**Names.** Tests ▾ → Regression lists the 13 models by their usual names, grouped by outcome as in Stata's
*Statistics* menu, each with its command:

| Group | Models (command) |
| --- | --- |
| Linear models | Linear regression (OLS) `regress` · Robust regression `rreg` · Quantile regression `qreg` · Linear regression with splines `mkspline + regress` · Generalized additive model (GAM) `R: mgcv::gam` |
| Binary outcomes | Logistic regression (logit) `logit` · Probit regression `probit` |
| Ordinal outcomes | Ordered logistic regression `ologit` |
| Categorical outcomes | Multinomial logistic regression `mlogit` |
| Count outcomes | Poisson regression `poisson` · Negative binomial regression `nbreg` · Zero-inflated Poisson / negative binomial `zip / zinb` · Hurdle model `logit + tnbreg` |

Clicking a model opens step 1 with that model chosen. The steps are now *Model & outcome · Options · Predictors ·
Weights · SEs · Results · Checks · Predictions · Export*. Step 1 has a search box for the outcome (name or label)
and the same model list; the group that fits the outcome is marked **FITS**. A model that does not suit the outcome
gets a note with a button for the one that does. A model picked first is kept when the outcome is chosen
(`rgModelPicked`). Step 2 holds the model's options.

**Search boxes.** The outcome, predictors, weight, cluster, strata, PSU and margins boxes all search names and labels.
Accents are ignored. An exact name is listed first, so Enter picks the top row. A variable with data in fewer than 90%
of the rows shows how many ("edad · Edad · 203 rows").

**Rows that do not overlap** (`rgCoverage` in `src/regression-guide.js`). LAPOP's `edad` is only in 2025, while `ed`
and `q1` are only in 2004–2019. A model with both used to stop with "the outcome has a single value — nothing to
model". The engine now says there are no complete rows. The page explains why, on the Predictors step and in place of
the error. It finds the years from a `year` / `anio` / `wave` … variable:

> No row has data on all of m1, q1, edad, ed and wt. edad is only in year 2025 (203 rows); ed is in year 2004–2019
> (2,438 rows); q1 is in year 2004–2019 (2,491 rows). Remove one of them, or use a variable asked in the same years.

When fewer than half the rows are used it says so ("Only 203 of the 3,304 rows with m1 …"). It says nothing when no
variable drops rows. Real errors (perfect prediction, collinearity) are shown as before.

Checked on LAPOP in the browser: ordered logit of m1 on q1, q2 and ed weighted by wt, N = 2,403. In the node harness
the same model gives N = 2,403 with classical, robust, clustered (upm) and survey (strata · upm) standard errors.

# Regression — build 2026-11-02.64

This build fixes the problems found by an audit of Tests ▾ → Regression (linear, logistic, ordinal logistic and
Poisson). It also fixes the problems found in the build .63 review of the t-tests, the correlation matrix and multiple
imputation.

## What was wrong, and what changed

### Numbers

- **Collinear predictors.** The same variable in other units (pesos and thousands, monthly and yearly, an affine
  timestamp) is now an error that names the variable:

  > predictors are collinear: "inc_k" is a combination of the other predictors …

  Before, it was caught or missed depending on the units. When missed, the page showed impossible or believable but
  wrong results: R² = −21.9 or 1.000, a negative F, or "significant" coefficients. A predictor that does not vary, or a
  category with no rows in the sample, is also named.
- **Linear regression** is now solved by Householder QR, the method R's `lm` uses (`lsqQR` in `src/app/engine.mjs`).
  - Before, it built X′X from raw sums and inverted it with an absolute tolerance.
  - Rows are folded into a small triangle block by block, so memory stays small for very large files.
  - Collinearity uses R's unit-free rule: a column with less than 10⁻⁷ of its length left, after the columns before
    it, is dropped.
  - The residual sum of squares comes from the residuals themselves, and the total sum of squares from centered
    values, so R² stays between 0 and 1.
  - NIST StRD accuracy:
    - Longley: coefficients to 14–15 digits, standard errors to 12.7 (before: 4 digits; 84.893 shown for 84.915).
    - Wampler 1 and 2: 10–14 digits.
- **Logistic and Poisson** (IRLS) solve each step with the same QR, and convergence no longer depends on units. With
  income in pesos and a variable of about 10⁻⁶, they match R's `glm` to 8 digits, classical and robust.
- **Ordinal logit** now:
  - fits on centered, standardized predictors and transforms the estimates and their covariance back exactly;
  - uses exact (analytic) second derivatives instead of numerical ones;
  - flags separation by the size of a coefficient's effect over the predictor's range, not by the raw coefficient
    (which depends on units).

  Before:
  - income ≈ 300,000 or 1,000,000 did not converge, and every coefficient was 0;
  - timestamps gave the wrong sign;
  - income ≈ 100,000 had standard errors 5–10% off;
  - a rate ≈ 0.001 raised a false "did not converge / perfect separation" warning.

  All of these now match R's `MASS::polr`.
- **Model F** (robust, clustered or survey) is computed on the correlation scale, so tiny coefficients no longer make
  it "—".
- **Margins** (predicted values) use the model's own variance: robust, clustered or survey. Before, they always used
  the classical one, so the bands were too narrow.

### Code and Stata behaviour

- **Yes/no outcomes.**
  - The value modeled as 1 is now 1 for 0/1 data, otherwise the higher code (2 for 1/2) or the second value in
    sorted order ("sí" for "no"/"sí"). That is what R's `factor()` and a Stata recode give. Before, it was whichever
    value was rarer.
  - The exported code recodes first:
    - Stata: `generate byte esi_1 = (esi == "sí") if !missing(esi)`, then `logit esi_1 …`.
    - R: `glm(I(esi == "sí") ~ …, family = binomial)`.
  - Before, both failed: R said "y values must be 0 <= y <= 1", and Stata's logit needs 0/1.
- **Weights** follow Stata.
  - In the console:
    - `[pw=]` (or `[pweight=]`) means robust standard errors, as in Stata, so the page matches Stata (before, it was
      12% smaller).
    - `[aw=]` / `[aweight=]` gives ordinary standard errors in `regress`.
    - `[iw=]` does the same in `logit`, `poisson` and `ologit`.
    - `[fw=]` counts each row that many times, in all of these commands (build .159).
    - `[w=]` is `[aw=]` in `regress` and `[fw=]` in the others, and the first line says so, as in Stata (build .160).
    - Refused, with the reason: `[aw=]` with logit, as in Stata, and `[iw=]` with regress.
  - On the page, the logged command names the weight type that matches what was computed: `[aw=]` / `[iw=]` with
    ordinary SEs, and `[pw=]` with robust, clustered or survey SEs. A note under the variance choice says so.
- **Two codes with one label** (1 "No", 3 "No") are two groups, in the order of the codes; the second is shown as `No (3)`.
  Before build .160 they were merged into one, on the page and in the console.
- **Robust R code** for logit, Poisson and ordinal logit uses `vcovCL(m, type = "HC0")`, which is Stata's n/(n−1).
  Linear regression keeps `vcovHC(m, type = "HC1")`.

### Display and wording

- Small coefficients keep three significant digits: 0.0000396 (0.00000291) instead of 0.000 (0.000). Odds and rate
  ratios near 1 keep their digits: 1.0000108.
- The interpretation describes a tiny +1 step per a meaningful one: *inc (OR 1.26 per +10,000 — each +10,000
  multiplies the odds by 1.26×)*.
- **Categories** are compared with the reference category: *grupo = C (OR 9.55 — the odds are 9.55× those of
  grupo = A)*. Before, it said "each +1 multiplies…".
- **Interactions.**
  - A main effect is described as holding where the other variable is at its reference (*x2 … when sexo = Hombre*).
  - The interaction term is how much that effect changes (*how much the effect of x2 changes when sexo = Mujer*).
  - Standardized β is not used to rank terms there.
- **Stars**: one convention on every page, set in Settings → Stars.
  - The default is `* p < .05, ** p < .01, *** p < .001`, so a star always means significant at the usual .05.
  - The other choice is `* p < .10, ** p < .05, *** p < .01`.
  - Before, regression used .10/.05/.01 and the correlation matrix used .05/.01/.001.

### From the build .63 review

- **t-tests.**
  - After ⇄ swap, or with groups picked from higher code to lower, a one-sided test now exports the R alternative in
    R's own order: "first > second" on the page is `alternative = "less"` in R.
  - The console refuses unknown ttest options, as Stata does (`ttest y, by(g) foo(3)`).
- **Correlation matrix.**
  - With a weight, the R code computes the weighted correlation (`cov.wt`, on the values or on the ranks).
  - Stata's `spearman`, which takes no weights, is replaced by the equivalent ranks plus `pwcorr … [aw=]`.
  - The default variables keep continuous measures whose values never repeat (height, income); only whole-number
    identifiers are left out.
  - In capitals, "SPEARMAN ρ" read as "SPEARMAN P"; it is now "SPEARMAN RHO".
- **Plots panel.** When a plot's picture stays the same but the command changes (the selected pair stays while the
  matrix's variables change), the plot card now shows the current command.
- **Multiple imputation, Stata code.**
  - A two-category variable that is not 0/1 (text, or 1/2) becomes 0/1 before `(logit)` and `logit`.
  - `encode` now has its comma: `encode x, generate(x_c)`. Without it, Stata would refuse the command. This also
    applies to the other Tests ▾ analyses.
- **Means near 10⁹** are refined with a second pass, so a t-test or summary of values like 1,000,000,000.37 is exact
  to the last digit.

## Tests

`tests/regression-numerics.test.mjs` runs with every `node --test` and needs neither R nor Python. It checks:

- the NIST StRD values (Longley, Wampler 1 and 2);
- agreement with R on `tests/data/regression-numerics.csv`. The references are in
  `tests/data/regression-numerics-reference.json`, regenerated with:

  ```sh
  python3 calculator/tests/regression-numerics-data.py
  Rscript calculator/tests/regression-numerics-reference.R
  ```

  Robust and clustered variances in the R script are written out with Stata's formulas, so no extra package is
  needed. It covers:
  - OLS, linear in pesos and in thousands, collinear pairs, and a nearly collinear pair;
  - `[pw=]`, `[aw=]` and clustered SEs;
  - logit and Poisson, classical and robust;
  - ordinal logit in pesos, ×3, ×10, timestamps and a rate;
  - margins with robust and classical variance;
  - weighted Pearson and Spearman;
  - the one-sided Welch test;
- the page's wording, display, stars, exported Stata and R code, and console weight rules.

The exported R code was also run in R 4.3.3. The yes/no recodes give the 0/1 coefficients, and the weighted
correlation code gives the page's r and ρ.

# Regression as eight steps, and margins with chosen values — build 2026-11-02.65

Tests ▾ → Regression is now **one entry**. Five chips under it (*A number · Yes / No · Ordered levels · Categories ·
A count*) open the page with that kind of outcome already chosen. All 13 models live on one page, which works in steps
like Networks and Text analysis. The nine models that used to have their own menu entries and Setup / Results form
(robust, quantile, spline, GAM, probit, multinomial, negative binomial, zero-inflated, hurdle) are picked in step 2.
They run in the Tests engine and show their tables in the same steps.

| Step | What it does |
|---|---|
| 1 Outcome | Pick the variable. The page detects its kind (two values → yes / no; whole numbers from 0 → a count; few labelled codes → ordered levels; text → categories; otherwise a number) and says why. Click another card to override it. For yes / no, it shows the shares and which value is predicted, with a button to predict the other one (`binOne`, used by the fit and by the exported code). |
| 2 Model | The recommended model for that kind of outcome, its alternatives, and each model's options (percentile, flexibility, family, count part). Three quick questions: rows that repeat (→ clustered standard errors, or a multilevel model); prediction rather than explanation (→ lasso, ridge, tree); and one checked from the data (rare events, many zeros or overdispersion, skew). The full list of 13 models is grouped by kind of outcome. |
| 3 Predictors | The page's own picker, numeric / categorical switch and interactions. Below it, the predictions to show: the X axis and the lines. |
| 4 Weights · SEs | Weight, classical / robust / clustered / survey standard errors, strata and PSU. Detects survey data from the column names (`factor`, `upm`, `est_dis` …) and offers the design. |
| 5 Results | The verdict, the plain sentence, notes, keep-in-mind and APA line first. For logit and Poisson, **average marginal effects** (Stata `margins, dydx(*)`): percentage points or expected counts, with a chart and table. Then the model fit, coefficient table and coefficient plot. |
| 6 Checks | Enough cases (events per term for logit), redundancy (VIF), survey data, rows that repeat, a changing spread or skewed residuals (linear), overdispersion and extra zeros (Poisson), and curvature (a squared term tested for each numeric predictor). Each has a one-click fix: robust standard errors, clustering, the survey design, negative binomial, zero-inflated, spline or GAM, or quantile regression. The VIF table and residual plots follow. |
| 7 Predictions | Stata's `margins` and `marginsplot`, at the values you choose (below). |
| 8 Export | The publication table (add models to compare them side by side), the APA line, and the Stata and R commands. |

The console still works as before. `regress …`, `logit …` and the rest open step 5 with the results.

## Margins and marginsplot

- **What to predict:**
  - the expected value (linear);
  - the expected count (Poisson);
  - the chance of the modeled value (logit);
  - the chance of one chosen category (ordinal).
- **X axis, numeric variable:**
  - *from … to … every …* (Stata's `at(edad=(20(5)80))`, R's `seq(20, 80, by = 5)`);
  - quick choices: every 1, 2, 5 or 10; min to max; the 10/25/50/75/90th percentiles;
  - or values you type (`at(edad=(20 35 50))`).
- **X axis, categorical variable:** the categories you tick.
- **Lines:** one for each category you tick, or for each value of a numeric variable (the 10th, 50th and 90th percentiles by default, or values you type).
- **Other predictors:** *as observed* (Stata's default, the average over the rows) or *at their means* (`atmeans`).
- **Variance:** the model's own: classical, robust, clustered or survey.
- **Standard errors:** delta method, with t and the model's degrees of freedom after linear regression (as Stata's `margins` after `regress`), and z otherwise.
- **Averaging:** over every row, unless the number of rows times the number of points exceeds 30 million; then it uses a sample and says so.
- **The plot (marginsplot options):**
  - confidence as a shaded band, error bars or none;
  - lines and points, lines, or points;
  - Y axis from / to / ticks every;
  - X axis labels every;
  - title and axis titles;
  - legend top right, bottom, right or none;
  - colours: Sendero, grey or colour-blind safe;
  - size in pixels.
- **Exports:** PNG / SVG download, pin to report, add to console.
- **The margins table:** margin, standard error, t or z, p, CI. Copy it or download it as CSV.
- **Commands:**
  - Stata, rewritten as you change the boxes: `margins sexo_c, at(x2=(-2(1)2))` followed by `marginsplot, recastci(rarea) ciopts(fcolor(%25)) ylabel(0(.2)1) xlabel(-2(1)2) title("…") legend(position(1) ring(0))`.
  - R: `marginaleffects::avg_predictions(m, variables = list(x2 = seq(-2, 2, by = 1), sexo = c("Hombre", "Mujer")))` with the matching ggplot.

### Validation

`tests/regression-numerics.test.mjs` compares the page with the delta method written out in R (`tests/regression-numerics-reference.R`). The cases:

| Case | Agreement |
|---|---|
| Logit margins at 5 values × 2 lines | 10⁻⁸ |
| Average marginal effects (numeric derivatives and discrete changes) | 10⁻⁶ |
| `atmeans` | 10⁻⁸ |
| Lines at values of a numeric predictor | 10⁻⁸ |
| Poisson average marginal effect | 10⁻⁶ |
| Linear-regression margins, with t intervals on the residual degrees of freedom | 10⁻⁸ |
| Ordinal Pr(y = 4) | 10⁻⁶ (polr's numerical Hessian) |

The file also checks:

- the step page: outcome detection, model choice, which panels appear in which step, and the margins commands;
- the console opening step 5.

`tests/regression-e2e.cjs` walks through the steps in Chromium, offline:

- the menu chips;
- detecting a count;
- choosing negative binomial, clearing the weight it cannot use, and running it in the steps;
- step 7 with x2 = −2(0.5)2 by group (27 rows, t statistics, one line per group, error bars instead of bands).
