# Console — builds 2026-11-18.103–.104

The console has its own page, laid out like Stata's main window.

| Part | What it does |
|---|---|
| **Console** button (top bar, after Data) · Ctrl+K | opens the page; Esc or **← Back to …** returns to the page underneath, which stays as it was |
| Review (left) | every command so far, numbered; click puts it back in the command line, double-click runs it again. Blue lines came from buttons on the page, red ones were errors |
| Results (middle) | oldest first, the whole session, as in Stata. Typed commands echo exactly as typed (`. tab sexo`), followed by Stata's output; errors in red under the command. Tables longer than 400 lines are cut on screen only |
| Variables (right) | filter, click a name to type it at the cursor |
| Command line (bottom) | Enter runs, ↑ ↓ earlier commands, Tab completes a variable or command name; **Commands ▾** fills in a template; **Do-file** runs several lines in order (`*` and `//` comments, `///` continues a line) |
| Header | Stata / R, **Record what I run** (default) or **Also what I open**, Copy, Save log (.log), Save do-file (.do), Clear (like `cls`) |

**Printing rules.** The console records actions, not views. A typed command prints once. A button that runs
something (the regression's Run, Tests ▾ Run, a data edit, Time series, SEM …) prints its command once, marked
`* from the page`. Looking at a variable or switching tabs prints nothing; **› Print in console** above each page
prints what is on screen, once. **Also what I open** brings back the old behaviour of printing every view.

**As in Stata (build .103).**
- `summarize v` prints the one-line table (`, detail` the long one); `tabulate v` prints in the console; `, missing` adds the `.` row.
- A weight typed on a command (`[aw=w]`) applies to that command only, like `if`.
- `describe v1 v2` lists only those variables, in Stata 17's layout (storage type, display format, value label).
- `tostring x, gen(x_s)` makes a new text variable and keeps `x`.
- Conditions understand `missing(x)`, `!missing(x)`, `inlist(x, 1, 2)` and `inrange(x, a, b)`; `generate … if !missing(x)` too.

The side pane keeps Plots, Report and Help. Source: `src/console-page.js`, `src/console-page.css`,
`tools/console_page.py`; tests in `tests/console-stata.test.mjs`.

## Page functions print their Stata command (build .104)

| Page | Prints | When |
|---|---|---|
| Charts (chart builder) | `graph hbar` / `graph dot` / `graph pie` / `histogram` / `kdensity` / `graph box` / `twoway` / `graph matrix`; timelines as `preserve` · `collapse` · `twoway line` / `xtline` · `restore`; means and proportions as `regress` · `margins` · `marginsplot`; survival as `stset` · `sts graph`. Charts without an official command name the user-written one (`hexplot`, `heatplot`, `vioplot`, `coefplot`, `spmap`) | **› Print in console** under the chart, next to the download buttons |
| Break down by groups | its `table …, statistic()` / `tabstat` command and the table | **› Print in console** next to Copy table |
| Predict | `splitsample`, `logit`, `lasso logit`, `rforest`, `predict`, `roctab` (R: rsample, glmnet, ranger …) | when a run finishes |
| Compare means, regression plots | their command and table | **› Print in console** (was "Add to console") |
| Settings | a comment when the page weight changes, `svyset`, `mvdecode _all, mv(…)`, `set level` | once, when changed (not when a typed command changed it) |
| Univariate, Bivariate, Correlation, t-tests, legacy plots | the page's command and output | **› Print in console** above the page |
| Regression, Tests ▾, Time series, SEM, data edits | as before | Run / Fit / Apply |

Text analysis and network models have no Stata equivalent; they keep their R code.

## Typed commands that run on the Tests engine (build .105)

These commands fill their Tests ▾ page and run it on the built-in engine (validated against R). The console prints the
result once, under the Stata command that reproduces it; where the engine always uses an option (Efron ties,
clustered panel errors), that option is in the printed command and a `note:` says so.

| Typed | Runs | Notes |
|---|---|---|
| `ranksum y, by(g)` · `kwallis y, by(g)` · `signrank a = b` | Mann–Whitney · Kruskal–Wallis · signed-rank | |
| `prtest y == p` · `prtest y, by(g)` · `prtesti` · `bitest y == p` · `bitesti` | one / two proportions, exact binomial | `prtesti` takes proportions or `, count` |
| `tab a b, exact` · `mcc case control` | Fisher's exact · exact McNemar | |
| `anova y a b` · `anova y a##b` · `anova y g c.x` | factorial ANOVA · ANCOVA | partial (type III) sums of squares, as Stata |
| `pwmean y, over(g) mcompare(tukey\|dunnett\|bonferroni\|noadjust)` | pairwise comparisons | |
| `mlogit` · `probit` · `nbreg` · `qreg …, quantile(.25)` | the models (`i.x`, `c.x` work) | `mlogit` with `vce()`, weights and `svy:` since build .159 |
| `ivregress 2sls y x (z = w)` · `tobit y x, ll(0)` | instrumental variables, censored outcomes | models of the console since build .160 |
| `mixed y x \|\| id: [z]` · `melogit` · `mepoisson` · `menbreg` | multilevel models | `mixed` is ML unless `, reml`; a random slope is independent of the intercept unless `covariance(unstructured)`, as in Stata, also in the other three (build .163). `test`, `margins`, `predict` and `estat icc` work after them (build .162) |
| `xtset id t` then `xtreg y x, fe` / `re` | panel models | a model of the console since build .155; conventional errors unless `vce()` is typed |
| `stset t, failure(d)` then `sts list` · `sts graph, by(g)` · `sts test g [, wilcoxon tware peto fh(p q) strata() trend]` · `stcox` · `streg …, distribution()` | survival | `stset` prints Stata's summary; the event must be 0/1 |
| `pca` · `factor …, factors(k) [ml\|ipf]` · `rotate, varimax\|promax\|oblimin oblique` | PCA, factor analysis | |
| `misstable summarize` · `duplicates report` · `cluster kmeans …, k(3)` | missing values, duplicates (Stata's table), k-means | |
| `lasso linear\|logit` · `elasticnet …, alpha()` | penalized regression | 80/20 split, shown in the command |
| `bootstrap r(mean), reps(#) seed(#): summarize y` | bootstrap | `r(p50)` needs `, detail` |
| `svyset …` then `svy: mean` · `svy: total` · `svy: proportion` · `svy: tabulate a b` | design-based estimates, Rao–Scott F | |

An `if` on these commands applies to that command only. Weights are refused except under `svy:`; after `svyset`, the
other commands run unweighted, as in Stata, with a note.

## Macros, loops, prefixes and more commands (build .106)

**Programming.** `local`, `global` and `scalar` (with `=` they evaluate); `` `name' `` and `$name` expand in any later
command; `macro list`, `scalar list`, `… drop`. `display` takes text, expressions, `%9.2f`-style formats, `_n`,
`_col()`, `r()` after `summarize` (and `ci`, `spearman`, `sdtest`, `swilk`), `_rc`, `_N`, and Stata's functions
`normal()`, `invnormal()`, `ttail()`, `invttail()`, `chi2tail()`, `Ftail()`, `round()`, `max()`, `ln()` … `return list`
prints the stored results.

**Loops.** `foreach v of varlist|local|global|numlist …`, `foreach x in …` and `forvalues i = 1/5` (or `1(2)9`), typed
line by line (the prompt counts the lines, as Stata's `2.`, and the command line says it is inside a loop) or in the
do-file box; nested loops work; 600 commands at most. Esc cancels an open loop (build .107); a do-file that ends before
the loop's `}` reports it instead of waiting.

**Prefixes.** `quietly` (no output; errors still show), `capture` (no output, no error; sets `_rc`), `noisily`,
`by` / `bysort varlist:` (the command once per group, under `-> g = value`; with `egen` it becomes `, by()`).
Inline comments (`//`, `/* */`) are dropped. `set more off`, `version`, `log using` and similar are accepted and change
nothing; `clear` is refused (it would remove the data).

| Typed | Prints |
|---|---|
| `lookfor word` · `ds [, has(type string)]` · `levelsof x [, local(name)]` · `isid id` · `label list [x]` | as Stata (levelsof stores the local) |
| `table a` · `table a b` | Stata 17's frequency table with totals |
| `proportion x` | proportions, SEs and the logit interval with t(n − 1), as Stata |
| `ci means x` · `ci proportions x [, wald wilson agresti jeffreys]` · `cii means` / `cii proportions` | exact (Clopper–Pearson) by default, as Stata |
| `spearman a b` · `sdtest y, by(g)` / `sdtest y == #` / `sdtest a == b` · `swilk x` | rho and its t test; the variance-ratio F (or chi2) test; Shapiro–Wilk W, V, z (Royston; tied values as Stata treats them since build .162) |
| `egen new = fcn(), by()` | mean sd sum total min max median count pctile iqr std rank group tag rowmean rowtotal rowmin rowmax rowmiss rownonmiss rowsd |
| `encode s, gen(n)` · `decode n, gen(s)` · `xtile q = x, nq(4)` | new variables (encode labels its codes; xtile uses Stata's percentile definition) |
| `preserve` · `restore` | undo keep / drop / the subgroup since `preserve` (the data are filtered, never deleted) |
| `kdensity x` · `graph pie, over(x)` | the chart, logged once |

`sort`, `gsort`, `order`, `format` and `compress` are accepted with a note (they change no result here). `collapse`,
`reshape`, `merge` and `append` point to the pages that do them. Values were checked against R (`cor.test`,
`var.test`, `shapiro.test`, `binom.test`, `prop.test`, `t.test`) in `tests/console-more.test.mjs`.

## Fixes (build .109)

- `generate x = ""` (and `generate str10 x = ""`) creates an empty text variable, as in Stata; before, it was refused
  with "type the starting text" and nothing was created.
- A dataset with no visible variables shows its Data Editor message on its own (it was drawn over twenty blank rows and
  half hidden under the row numbers), with the two commands that make a variable. The build now refreshes the Data
  Editor block from `src/browse-scroll.js`.

## Observations as in Stata (build .110)

- **A new dataset has 0 observations**, as `clear` leaves Stata. `generate` works on it (empty variables), and commands
  that need data answer `no observations` (Stata's r(2000)) instead of printing empty tables.
- **`set obs N`** adds observations (missing values, empty text) and prints `Number of observations (_N) was 0, now N.`;
  it cannot reduce the count (as in Stata — use `keep if`). Limit: 4 million cells in the browser.
- **The Data Editor shows one row after the last observation**, as Stata's Data Editor: a value typed there adds exactly
  one observation, and Enter / Tab move on to the next new row. It replaces the old behaviour of adding ten blank rows
  whenever the last row was edited (those blank rows counted as observations). The new row is not shown while a
  subgroup or filter narrows the rows.
- Creating a new dataset closes the console page, so its first step (Make a new variable) is on screen.

## Audit fixes (build .111)

A final audit ran about 140 commands from every family through the console (each printed once, no
`undefined`/`NaN` leaks, an R version for each, no page errors), saved the session as a do-file and ran it again on a
fresh page. It found and fixed:

- **Save do-file and Review hold what you typed**, as Stata's. Before, they held what each command ran: `regress y x i.g`
  was saved as `encode g, generate(g_c)` + `regress y x i.g_c` (which failed when run again), engine commands repeated
  their `xtset` / `stset` / `svyset` lines, `lasso` expanded into setup lines that create variables, and
  `keep if y > 0` became a two-condition line. A loop is saved as typed (not with the `2.` line numbers), and the
  commands a loop or `by` ran are shown in Results but are not in Review or the do-file (re-running would repeat them).
  Results still print the command that reproduces each result. A command that opens a page (`regress`) is waited for
  before the next do-file line runs.
- **`ranksum`, `signrank`, `kwallis`, `prtest` and `bitest` are computed and printed as Stata does.** They went to the
  Tests engine, which follows R: its Wilcoxon tests carry a continuity correction, so p-values differed slightly from
  Stata's. Checked against Stata's manual examples (fuel data: `signrank` z = −1.973, p = .0485; `ranksum` z = −1.279,
  p = .2010) and against R (`wilcox.test(correct = FALSE)`, `kruskal.test`, `prop.test(correct = FALSE)`, `binom.test`).
- **A weight from a typed `svyset` applies to `svy:` commands only**, as in Stata; `summarize`, `regress`, `ttest`, R
  calls … run unweighted after it (they were weighted, and `ttest` refused). A weight chosen in Settings still applies
  to every analysis and shows in the printed command (`[aw=w]`).
- `count` prints the number as Stata does (and stores `r(N)`); `preserve`, `restore`, `sort`, `order`, `format`,
  `compress` and `notes` printed their command twice; `cii` and `return list` had no R line.
- **Post-estimation works on the last model**, as in Stata: after `regress y x [pw=w]` or `regress y x if …`, the
  weight and `if` stay in force for `estat`, `margins`, `predict`, `test` … (before, `estat vif` answered "Run a
  regression first"). `estat vif` prints Stata's VIF table and `margins` prints Stata's "Predictive margins" table
  (delta-method standard errors; `_at` rows for a continuous variable) once the Regression page has computed it.
- Engine tables print long numbers to 6 significant digits (the `svy: tabulate` degrees of freedom showed 15 digits).

Kept on purpose: value labels you define are remembered by variable name and come back when a file with that variable
is opened (a calculator convenience Stata does not have).

## Graphs open ready, and building data from scratch (build .112)

- **A typed graph command takes you to the drawn graph**, as Stata opens its Graph window: `histogram`, `kdensity`,
  `graph box`, `graph bar` / `hbar`, `graph pie`, `scatter`, `twoway`, `line` … close the console page and show the
  chart with its variables already chosen (before, the Charts page opened asking for them). The command and its
  Stata line stay in the console; **Ctrl+K** (or Console) returns to it. A do-file shows its last graph when it
  finishes; other commands stay in the console. "View the graph →" in the console opens the chart the same way.
- A graph of variables with no values answers `no observations`, as Stata (it drew an empty chart).
- `set obs N` notes that the new observations are missing on every variable.
- `generate` / `replace` understand `_n` (observation number), `_N`, `in 1/100` (also `in f/l`, `in -10/l`), and
  Stata's random-number functions `runiform()`, `runiform(a, b)`, `rnormal()`, `rnormal(m, s)`, `runiformint(a, b)`,
  `rbinomial(n, p)`, `rpoisson(m)`, `rexponential(b)`, `rchi2(df)`, `rt(df)`; `set seed` makes them repeatable (the
  draws are not Stata's — its generator differs — but their distribution is).

Tested on the ENVIPE 2011–2026 sample (14,035 adults × 904 variables): every graph type opens drawn, and the
session's tables, models, `margins`, survey estimates and data steps print in the console.

## Audit on the ENVIPE 2011–2026 sample (build .113)

92 commands from every family ran on the ENVIPE sample (14,035 adults × 904 variables): each printed once, every
entry has its R line, no page errors; results appear 35–150 ms after Enter. 44 numbers were checked against R on the
same file (summarize, weighted summarize and mean, tab, chi2, t test, regress, logit, ranksum, correlation,
`svy: mean` with the PSU design, proportion, oneway, exact CI, kwallis, spearman, egen, count) — all match. The saved
do-file, run again on a fresh page, reproduced every output. Every graph type opened drawn. Fixed:

- **Graph options reach the chart**: `histogram …, bin(#) percent` (or `frequency`), `graph bar|hbar (mean|sum|count|percent) y, over(g)`
  (Stata's default with a variable is the mean, without one the percentage). The Results line names the chart as
  drawn (`histogram edad, frequency` — the chart shows counts; Stata's default is density, same shape); a repeated
  graph command with different options redraws. `histogram …, by()` notes that separate panels are not drawn.
- **Stata's extended missing values** (`.a` … `.z`, e.g. ENVIPE's `.d` "No sabe / no responde", `.r` "No responde")
  get their own rows in `tab …, missing`, with their labels, as Stata lists them; `codebook` and `label list` show them
  as `.d` / `.r` instead of the long integer they are stored under.

## Build .117 — scripts that match the page

- **Missing-value codes in R**: the line written when Settings → Missing codes changes is
  `df[] <- lapply(df, function(x) if (is.numeric(x)) replace(x, x %in% c(...), NA) else x)`. The old
  `df[df %in% c(...)] <- NA` changed nothing.
- **Stata conditions**: Stata treats a missing value as larger than every number. So `>`, `>=`, `!=` and an
  open-ended range get `& !missing(x)`, and select the same rows as the page and R. This covers the IF bar, the
  subgroup and Edit data.
- **A svyset weight set aside for a plain command comes back**: at once after a command that only prints
  (`summarize`, `mean`, `tabstat`, `ci`, `proportion`, `count`). After one that fills a tab (`regress`,
  `tabulate`, a graph), it comes back when you leave that tab or type the next command. Before, the menus stayed
  unweighted without saying so.

## Build .118

- `label list` takes label-set names as Stata does (`label list region_lb`), as well as variable names.
  `label dir` lists the sets. Label-set names are read from `.dta` files.
- Typed conditions are translated to R:
  - `missing(x)` → `is.na(x)`;
  - `x == .` → `is.na(x)`, `x != .` → `!is.na(x)`;
  - `inlist(x, 1, 3)` → `x %in% c(1, 3)`;
  - `inrange(x, a, b)` → `(x >= a & x <= b)`.

  This covers `count if …` and the IF bar's missing-value conditions.

## Build .163 — what Stata 19 answered to part 9 of the check pack

Part 9 asked Stata 19 about everything build .162 had added: 673 steps, of which 481 agreed in every number and line before and 513 do now. The rest differ in the last digits, or in what Stata keeps about its own workings; each has its reason in `VALIDATION.md`.

**Results that were wrong, or not Stata's, and are right now**

| Command | What it did |
|---|---|
| `melogit` and `mepoisson` with a random slope, `menbreg` | they used the Laplace approximation (one point), and `covariance(unstructured)` had to be typed. Now they average over the random effects with Stata's 7 points, with Stata's independent slope as the default, and everything that works after a random intercept works after them: `predict`, `margins`, `estat sd`, `estat recovariance`, `test`, `lrtest` |
| a text variable, or one with negative numbers, as a weight | `regress`, `logit`, `ologit` and `summarize` ran without the weight, or without those rows, and said nothing. Now they stop with `type mismatch` or `negative weights encountered` |
| `logit`, `probit`, `logistic`, `cloglog` with `asis` | the option was ignored without a word. When a predictor decides the outcome, `asis` keeps a coefficient that has no finite value; that is refused now, with the reason |
| `ivprobit` when a predictor decides the outcome | it did not converge, or printed a huge coefficient. Now those rows are left out, with Stata's note, as `probit` does |
| `cloglog` when a predictor decides the outcome | the LR chi2 compared two different sets of rows in a way of its own. It prints Stata's number now, and a line under the table gives the test on the same rows |
| `melogit` when the outcome is almost separated by group | it could print a variance with a standard error of 0. It says `convergence not achieved` now, as Stata does |
| `list` with value labels | labels were cut to 9 letters; now as Stata prints them |
| R code of `estat sd` and `estat icc` after `mixed` | when `test`, `contrast` or `pwcompare` came between the model and these, R printed wrong standard errors, because both pieces of code used a variable called `W`. The console's own numbers were right |
| R code of `regress … [aw=w]` when some weights are 0 | R's sums of squares and Root MSE were scaled by the wrong mean weight. The coefficients and the console were right |
| `sktest` with fewer than 8 values, `swilk` with 2 or 3 | refused. Now they print what Stata prints: dots where there is no test, and for `swilk` the note that the p-value needs 4 values or more |

**New**

| Command | What it gives |
|---|---|
| `regress y x [pw=1/prob]` | a weight may be a formula, in every command that takes a weight, as in Stata. `svyset`, `stset` and graphs need a variable, and say so |
| `sts test g, fh(p q)` · `detail` · `strata()` | the Fleming–Harrington tests: `fh(1 0)` looks at early differences, `fh(0 1)` at late ones. Not when a person has several records and q is above 0: Stata's numbers do not follow its own formula there, so the command is refused |
| `estat effects` after a `svy:` model or mean | DEFF and DEFT: how much larger the variance is than with a simple random sample of the same size |
| `estat group` · `estat wcorrelation [, at(id=3)]` · `estat sd, post` | after `mixed`: the sizes of the groups; how alike two rows of one group are; the standard deviations as results for `test` and `lincom` |
| `predict u*, reffects reses(s*)` · `mixed, estmetric` · `mixed y x` | the standard errors of the predicted effects; the parameters as they are estimated; a multilevel command without a group |
| `estat correlation` · `estat covariance` · `estat classification` · `lroc` | after `ivprobit` and `ivtobit` (the last two after `ivprobit`); the option `first` prints the first stage |
| `testnl _b[x]*_b[z] = 1` | a test of a nonlinear equation, as `nlcom` gives its estimate |
| `zinb …, zip` | the test of alpha = 0: is `zip` enough? |
| `linktest` after `cloglog` | |
| `pwcompare g, groups` and `cimargins` | also when the model has continuous predictors; the margins are at 0 of those, as in Stata |
| `ereturn list` after `svy:` | the design: `e(N_pop)`, `e(N_psu)`, `e(N_strata)`, `e(F)`, `e(strata1)` … |

**An example.** Survey respondents were drawn with different chances (`prob`), so each one stands for 1/`prob` people:

```
mean trust [pw=1/prob]
generate wt = 1/prob               // svyset needs a variable
svyset psu [pw=wt], strata(region)
svy: regress trust age i.party
estat effects                      // DEFF 1.8: the variance is 1.8 times that of a simple random sample
```

**Not available:** a second level (`|| region: || school:`), more than one random slope, `vce(robust)` and weights with `mixed`; `sts test, fh(p q)` with q above 0 when a person has several records;
`medianties(split)` (Stata draws at random); `matrix`, `program define`, `histogram, by()`. Part 9 also asked Stata about the commands to come: three levels and robust errors in `mixed`, difference in differences, `heckman`, `sureg` and `suest`, `fracreg` and `betareg`, `kap` and `icc`, choice models, treatment effects,
`xtivreg`, matrices and tables. Its answers are in `tests/stata-cert/results`.

## Build .162 — after `mixed` and `melogit`; tests of medians; models for zeros, limits and instruments

These were the commands Stata users would still miss. Stata 19's own output for them came with part 8 of the check pack, so they were built against it.

**After a multilevel model.** `mixed`, `melogit` and `mepoisson` with a random intercept (`mixed` also with a random slope) are now ordinary models: `test`, `testparm`, `lincom`, `nlcom`, `margins`, `contrast`, `pwcompare`, `lrtest`,
`estimates store` and `ereturn list` work after them, and the model is printed again by its name alone. Then:

| You can type now | What you get |
|---|---|
| `estat icc` · `estat sd` · `estat recovariance [, correlation]` | the share of the variance that lies between groups; the random effects as standard deviations; their covariance matrix |
| `predict u, reffects` · `reses(s)` · `fitted` · `residuals` · `rstandard` | the predicted effect of each group (BLUP) and its standard error; predictions with the group's own effect; what is left |
| `predict p, mu conditional(fixedonly)` · `marginal` · `eta` · `xb` · `stdp` | after `melogit` and `mepoisson`: for a group with effect 0, averaged over the groups, or on the scale of the predictor |
| `melogit …, or` · `mepoisson …, irr` | odds ratios and rate ratios, also when the model is printed again |

**New models**

| You can type now | What you get |
|---|---|
| `cloglog y x` | a yes/no outcome with the complementary log-log link, for rare events and for time in periods |
| `truncreg y x, ll(0)` · `ul(#)` | regression when the cases past a limit are not in the data at all (`tobit` is for cases that are there, but cut off at it) |
| `ivprobit y x (z = w1 w2)` · `ivtobit y x (z = w1 w2), ll(0)` | probit and tobit with instruments; `twostep` too |
| `zip` and `zinb` with `irr`, `vce(robust)`, `vce(cluster id)`, weights, `probit`; `predict …, pr(0)`, `margins` | the models for counts with many zeros had only their basic form |
| `svy:` before `tobit`, `truncreg`, `cloglog`, `zip`, `zinb`, `ivprobit`, `ivtobit` | the survey versions, with `subpop()` |

**New tests and tables**

| You can type now | What you get |
|---|---|
| `median y, by(g)` · `signtest before = after` · `signtest y = 7` | do groups have the same median; is a median of differences 0, or a median 7 |
| `sktest y` · `sfrancia y` | is `y` normal, by skewness and kurtosis, and by Shapiro and Francia's test |
| `centile y, centile(10 50 90)` | percentiles with confidence intervals |
| `prtest a == b` | the shares of two yes/no variables |
| `esize twosample y, by(g)` · `esizei` · `estat esize` | Cohen's d, Hedges's g and others; eta², epsilon² and omega² after `regress` and `anova` |
| `nlcom _b[x1]/_b[x2]` | any expression of the coefficients, with its standard error (delta method) |
| `estat summarize` · `estat vce [, correlation]` · `lsens` | the variables of the model on its own rows; the variance matrix; sensitivity and specificity at every cutoff |
| `contract a b` | a dataset of the combinations and their counts; **Undo** takes it back |

**Results that were wrong, corrected**

| What | What was off |
|---|---|
| `swilk` with equal values in the data | W was that of R's `shapiro.test`, which gives equal values different weights. Stata gives them the average. With few equal values the difference is small. With a scale from 1 to 5 it is large: Stata's W can be .999 where R's is .909, because Stata asks only whether the shape between the steps is normal. `swilk x, noties` prints the former result |
| `melogit` and `mepoisson`: standard errors | with few integration points for the data at hand the third digit could differ from Stata's. Now they are the same (on the toenail data of the manual: .5802, before .5844) |
| `glm …, link(cloglog)` with a large `offset()` | it stopped with a message, or lost digits, where a predicted probability is 1 to sixteen digits. The formulas are exact there now, also for `logit` and `probit` |
| R code of `logit` and `probit` with `vce(opg)` | the variances were too small by the factor (N − 1)/N; the console's own were right |

**An example.** Pupils sit in schools, so two pupils of one school are more alike than two pupils of different schools:

```
mixed score hours || school:
estat icc                          // how much of the variance lies between schools
predict u, reffects                // each school's own effect
margins, at(hours=(0 5 10))        // predicted scores
melogit passed hours || school:, or
```

**Not available** (in build .162; a formula as a weight and random slopes in `melogit` came in build .163): a second level (`|| region: || school:`), more than one random slope, `vce(robust)` and weights with `mixed`,
`matrix`, `program define`, `histogram, by()`.

## Build .161 — what Stata 19 answered to part 8 of the check pack

Part 8 asked Stata 19 about the new commands of builds .159 and .160: 453 steps, of which 340 agreed in every number and line before and 429 do now. The rest differ in the last digits, for reasons listed in `VALIDATION.md`,
or need a command that is still missing.

**Results that were wrong, corrected**

| What | What was off |
|---|---|
| Conditions on a variable whose value labels repeat: `if inlist(ord, 1, 3)`, `if ord == 3` where 1 and 3 are both "No" | the second code was not found, so its rows were left out. The codes count now, not their names |
| `logit`, `logistic`, `probit` when the base category of a factor predicts the outcome perfectly (all rows of `1.ord` are failures) | stopped with "convergence not achieved". Stata drops those rows, says so in a note, shows the category as `(empty)` and leaves the last level out. So does the console |
| `predict` after a 0/1 predictor whose 0 rows all fail | the other rows were set to missing |
| `estat gof, group(10)` | with many equal fitted values the groups could be cut at other points than Stata's, and the warning about ties was missing |
| `ivregress 2sls` and `liml` with `noconstant` | the joint test was printed as missing; and `estat firststage` gave another minimum eigenvalue than Stata |
| `margins, predict(e(a,b))` and `predict(ystar(a,b))` after `ivregress` | gave an answer; Stata refuses, because the result depends on more than the coefficients |

**New**

| You can type now | What you get |
|---|---|
| `ivregress gmm …, igmm` (`eps()`, `weps()`, `iterate()`) · `center` | GMM repeated until nothing moves; the weight matrix of the centred moments |
| `ivregress …, vce(hac nwest 4)` · `wmatrix(hac bartlett 4)` | errors that allow for autocorrelation, after `tsset`: kernels `nwest` (`bartlett`), `gallant` (`parzen`), `andrews` (`quadraticspectral`) |
| `ivregress 2sls y x1 x2` | without instruments: ordinary least squares with normal-theory tests, as in Stata |
| `regress y x [iw=w]` | importance weights: the number of observations is the sum of the weights |
| `ci means y [aw=w]` · `[fw=n]` | weighted means and their confidence intervals |

**Weights.** `[w=n]` picks Stata's usual kind for `mean`, `total`, `proportion`, `glm`, `qreg`, `kdensity`, `table`, `histogram` (frequency) and `ci` (analytic) too. The bins of a weighted `histogram` count the weights.
`table x [fw=n]` heads its column `Sum of weights`. These are refused now, as in Stata: `[aw=]` with `nbreg` and `oprobit`, `[pw=]` with `vce(ols)`, frequency weights that are not whole in `histogram` and `kdensity`.

**Layouts.** Stata prints a repeated label twice, so the console no longer adds the code (`No (3)`); `mlogit` calls such an equation `_eq_3`. Also: the headers of `ivregress`, `tobit` and `margins`, `estat vif` in the order of the model with
the levels under their factor, `Root MSE` and sums of squares with an exponent, `kwallis`, `swilk`, `oneway, bonferroni`, `tabstat, by()`, `list` with labels longer than the format, and the label of the variable `expand, generate()` makes.

**R code.** After a model with perfect prediction the logged code leaves out the same rows as Stata, and `predict` gives them no value. With `[pw=]` and clusters, rows with weight 0 are taken out first: R would count their clusters.
`decode` writes the labels out, so it no longer depends on how the file was read.

## Build .160 — instrumental variables, `tobit`, `lroc`, `expand`; heart-disease labels; generic weights

| You can type now | What you get |
|---|---|
| `ivregress 2sls y x (z = w1 w2)` · `liml` · `gmm` | regression with instruments: `z` is the endogenous predictor, `w1 w2` are the instruments. Factor variables, lags, `vce(robust)`, `vce(cluster id)`, `small`, `first`, `noconstant` and all four weights; `wmatrix()` with `gmm` |
| `estat endogenous` · `estat firststage` · `estat overid` | after `ivregress`: are the predictors endogenous at all, are the instruments strong enough, do the instruments agree with each other |
| `tobit y x, ll(0)` · `ul(100)` · both | regression for an outcome cut off at a limit, with any `vce()` and all weights; `predict` and `margins` with `ystar(0,.)`, `e(0,.)` and `pr(0,.)` |
| `estat classification [, cutoff(.4)]` · `estat gof [, group(10) table]` · `lroc` | after `logit`, `logistic` and `probit`: sensitivity and specificity, goodness of fit (Pearson, Hosmer–Lemeshow), and the ROC curve with its area |
| `roctab y score, graph` | the ROC curve of one variable (with `summary` also the table) |
| `expand 2 if treated, generate(copy)` · `clonevar new = old` | more copies of rows; a copy of a variable with its labels and format. **Undo** takes both back |

`test`, `lincom`, `margins`, `predict`, `hausman`, `estimates table` and `ereturn list` work after `ivregress` and `tobit`.

**An example with instruments.** Does the value of houses raise rents? Rents and house values move together for other reasons too, so the regression alone does not say. Family income and region serve as instruments
(the data are the manual's, `https://www.stata-press.com/data/r19/hsng.dta`):

```
ivregress 2sls rent pcturban (hsngval = faminc i.region)
estat endogenous          // small p: regress would be biased
estat firststage          // F above 10 is the usual rule for strong instruments
estat overid              // small p: at least one instrument is doubtful
```

**Which weight is `[w=n]`?** Stata takes the kind that is usual for the command and says so in the first line. The console does the same now: `(frequency weights assumed)` in `tabulate`, `logit`, `logistic`, `probit`, `poisson`,
`nbreg`, `ologit`, `oprobit` and `mlogit`, `(analytic weights assumed)` in `regress`, `summarize`, `anova` and the others. Naming the kind (`[fw=n]`, `[aw=n]`, `[pw=n]`) is safer.

**Corrected**

| What | What was off |
|---|---|
| Two codes with the same label (0 "Inferior", 1 "Anterior", 2 "Inferior" in the manual's `heart.dta`) | the two groups were merged into one, or the base category was another one than Stata's. They stay two groups |
| `tabulate x [w=n]` | took analytic weights, which rescale the counts to the number of rows; Stata takes frequency weights |
| `logit y x [w=n]` and the other models for categories and counts | refused, though `[fw=n]` worked |
| `anova` with small numbers | printed `9.7625e-2` where Stata prints `.09762518` |

**Not the same as Stata**

- `tobit`: Stata stops its search a little before the maximum, so the sixth or seventh digit can differ. The calculator gives the numbers of R's `survreg`, at the maximum.
- `ivregress`: `vce(bootstrap)` and the automatic number of lags (`hac nwest opt`) are refused by name. So are `ivtobit` and `ivprobit`; `xtivreg` is answered with the `ivregress` command that gives the same coefficients.

Every new command logs R code that was run in R and gives the same numbers (`VALIDATION.md`).

## Build .159 — frequency weights, and `mlogit` with robust errors and weights

The console refused all of these before.

| You can type now | What you get |
|---|---|
| `regress`, `logit`, `logistic`, `poisson`, `ologit` with `[fw=n]` | the results of the data with each row repeated `n` times, with any `vce()` the command takes (`regress` also `vce(hc2)` and `vce(hc3)`) |
| `mlogit …, vce(robust)` · `vce(cluster id)` · `vce(opg)` | Stata's standard errors, with the Wald test in the header |
| `mlogit … [fw=n]` · `[pw=w]` · `[iw=w]` | weighted fits; `[pw=]` brings robust errors, as everywhere in Stata; `[aw=]` is refused, as in Stata |
| `svy: mlogit …`, also with `subpop()` and `rrr` | design-based errors and the adjusted F test |
| `mlogit y` | the model with constants only |

**After these models.** `test`, `testparm`, `lincom`, `margins`, `predict`, `estat ic` and `estimates store` work as after the plain model. After `regress` with `[fw=]` so do `estat hettest`, `estat ovtest`,
`estat vif`, `linktest`, `dfbeta` and `predict` with `leverage`, `rstandard`, `rstudent`, `cooksd` and `dfits`: a frequency weight stands for real rows. `estat imtest` takes no weights in Stata either.
`estat szroeter` after weights is not available here.

**Which kind of weight?** `[fw=n]`: each line of the file stands for `n` identical observations (a table of counts). `[pw=w]`: a survey weight, the inverse of the chance to be in the sample.
They give the same coefficients but very different standard errors: with `[fw=]` the number of observations is the sum of the weights. A frequency weight must be a whole number; Stata and the console refuse any other.

**The base outcome of a weighted `mlogit`.** Without `baseoutcome()` it is the most frequent outcome. With `[pw=]` or `[iw=]` the outcome with the largest sum of weights can be another one than the outcome with the most
rows. The console takes the first and says so in a note under the table. Type `baseoutcome(#)` to settle it.

**Corrected**

| Command | What was off |
|---|---|
| `estat vif` after a model with an interaction (`c.x##c.z`, `i.g#c.x`) | the interaction was missing from the list and from the calculation, so the values were too low. The R code logged beside it was right |
| `estimates table`, `dfbeta` and other lists after `regress y c.x##c.z i.g` | the factor came before the interaction; now the order is the one typed, as in the table of the model |
| `logit`, `poisson` and `regress` typed alone after a model with `or`, `irr` or `beta` | the table kept odds ratios, rate ratios or betas; Stata shows coefficients again unless the option is repeated (`logistic` keeps odds ratios) |

Every new command logs R code that was run in R and gives the same numbers (`VALIDATION.md`). `mlogit` uses `nnet::multinom`; the robust, clustered and survey variances are worked out from its scores in the lines below the fit.

## Build .158 — the R code gives the same numbers in R

Every command in the console logs R code beside the Stata code. Until now nobody had run that code. Now all of it was run in R 4.3: the 262 examples of the
Stata manuals, the cases of the Stata 19 checks, every Tests page and every chart.

| | Build .157 | Build .158 |
|---|---|---|
| Steps whose R code stops with an error | 509 | 8 |
| Numbers on the screen that R prints too | 24% | 87% |
| Commands that print numbers but log only a comment | 132 | 9 |

(The same 949 cases, counted in the same way for both builds.)

**How the code looks now.** A model is fitted with R's usual function (`lm`, `glm`, `plm`, `lme4`, `survival`, `survey`, `lavaan` and others). The lines under it print Stata's table:
coefficients, standard errors, test, p-value and confidence interval, then the statistics of the header. Where R's function has other standard errors than Stata, or
stops before the best fit, the code works out Stata's, with a comment that says so. `test`, `lincom`, `margins`, `predict` and the other commands after a model go on with that model in R.

**Worth knowing if you use R**

- `glm`, `polr` and `multinom` stop earlier than Stata; the logged code asks for a tighter fit.
- With a calendar year that is not centred, `polr` gives wrong standard errors and `multinom` stops before the best fit, without a warning. The logged code finds the
  best fit itself. Centring the year avoids the problem everywhere.
- R's `round(2.5)` is 2; Stata's is 3. The logged code rounds as Stata does.
- Some models need packages: `plm`, `lme4`, `survey`, `sandwich`, `car`, `numDeriv`, `marginaleffects` and others. R says which one is missing; `install.packages("plm")` adds it.

**Results of the calculator that were off, corrected**

| Command or page | What was off |
|---|---|
| `zip`, `zinb` | the model with a constant only could stop at a lower maximum, which made LR chi2 too large; a model can have several maxima, and the best one is kept now |
| Mixed logistic page with a random slope, where the correlation of the effects is 1 or -1 | the fit could stop a little before the best one |
| `[fw=…]` with `vce(robust)`: `probit`, `oprobit`, `nbreg`, `glm`, `areg`, `tpoisson`, `tnbreg`, `stcox`, `streg` | the weight was squared, so the standard errors were wrong, often by half or more. Now they are those of the data with each row repeated. Without `vce(robust)`, with clusters, and with other weights they were right |
| `var …, noconstant` | R-sq was taken about the mean; Stata takes it about zero |
| `lassogof` without `if`, after a lasso with `if` | it used the rows of the lasso only; Stata uses all rows |
| `estat phtest` with frequency weights | the weights were left out |
| `r(tsfmt)` after `tsset` | the format of the time variable was not Stata's for whole numbers |

**New:** `zip` and `zinb` take `exposure()` and `offset()`, and `inflate(…, offset())`.

**What R still does not print.** Most of it is long lists: the steps of an iteration log, and the rows after the tenth of a list of predictions or scores on a Tests page. Then `return list` after most commands, the labels of `describe`, a few extended missing values (`.a`), and commands that only steer the screen. Each
of the 8 steps that stop in R has its reason in `tests/r-code/known.json`. Results that rest on random draws (bootstrap, permutation, wild bootstrap, imputation) differ between Stata, R and the calculator.

**Where R's numbers are a little different.** `xtlogit` and `xtprobit` average over the group effects with a few integration points. Stata stops moving those points before the
end, R's code moves them to the end (for `melogit` and `mepoisson` the code follows Stata since build .162). With long panels and strong group effects the third or fourth digit can differ (`xtlogit union …` in the Stata manual: 2.398 and 2.408 for sigma_u).
More points bring them together: with `intpoints(24)` both give 2.401.

`tests/r-code/README.md` tells how the check works. It keeps R's answers, so a later change to the R code is noticed without R.

## Build .157 — what Stata 19 answered to the last check pack

Part 7 of the check pack was run in Stata 19 on 26 December 2026: 22 cases, 195 steps. It asked about the rules of build .156 that rested on
one example. Most of them held; these did not.

**Results of build .156 that were not Stata's, corrected**

| Command | What was off |
|---|---|
| `logit`, `xtreg` and the others that check for collinear predictors | the rule is now known exactly: a predictor goes when what is left of it, once the others are taken out, is under a billionth (1e-9) of its own sum of squares |
| `2.region 3.region`, levels typed one by one | Stata reads them together, as `i(2 3).region`: level 2 becomes the comparison group and has no coefficient (see below) |
| `xtpoisson` (gamma effects) with `vce(cluster region)` | the score of each cluster: standard errors |
| `xtreg, cre vce(cluster region)` with few clusters | which constraints of the tests are dropped, and their degrees of freedom |
| `predict, ue` after `xtreg, fe absorb()` | held the absorbed effects as well; it is u + e |
| `xtgls, panels(correlated)` with `i.year` | which of two equal constraints is dropped in the model test |
| `xtdescribe, width()` | how many years share a column |

**Levels typed one by one.** To compare regions 2 and 3 with region 1, write `i.region`, or `1b.region 2.region 3.region`. With `2.region 3.region`
alone, Stata compares region 3 with regions 1 and 2 together, without a word, and so does the console.

**Year and its square.** The table of build .156 below is settled: over up to 41 years the square is left out, over 42 and more it stays, and a trend for each group
(`i.treated##c.year`) stays. The line "Stata may leave it out" is gone. To keep the square, centre the year first, as the note says.

**New: contrasts of margins.** The predicted values can be compared, not only the coefficients:

| Command | What it compares |
|---|---|
| `margins r.region` | each region with the base, in the units of the outcome (for a logit, probabilities) |
| `margins r.region, over(sex)` | the same, separately for men and women |
| `margins r.region, over(r.sex)` | whether these differences differ between men and women |
| `margins r.region, at(age=(20 40 60))` | each region with the base at three ages |
| `margins r.region, at(age=(20 60)) contrast(atcontrast(r))` | whether the differences change with age |
| `margins, at(age=(20 40 60)) contrast(atcontrast(r))` | the ages with one another |
| `margins region, contrast` | one joint test of all regions |

After `ologit` and `mlogit` every outcome has its own contrasts. The other operators of `contrast` work too (`a.` `ar.` `g.` `h.` `j.` `p.` `q.`, `rb3.`), as do `contrast(effects)`, `nowald`, `overall`, `overjoint`, `atjoint`
and `predictjoint`.
`marginsplot` draws the contrasts, and the R code gives them with `marginaleffects::avg_predictions()`. Not available, each refused by name:
`contrast(marginswithin)`, `mcompare()`, the weighted operators (`gw.` …), `dydx()` with an operator, and contrasts of margins after `svy:`.

**Also new**

- `xtreg, fe absorb() dfabsorb`; `xtreg, mle` with `tolerance()`, `ltolerance()` and `nrtolerance()`.
- `xtpcse` with `aweights` and `correlation()`, and with `iweights`; `xtgls` with `aweights` (`panels(iid)` and `panels(heteroskedastic)`).
- `matrix list e(beta)` after `xtpcse` and `xtreg, be`: standardized coefficients.
- `poisson` with an outcome that is no count prints Stata's note. `trace`, `gradient` and `hessian` get an answer: they only print the steps.
- `estimates table` heads the rows of each equation; `varlabel` needs a value label for every level, as in Stata.

**Where the numbers still differ.** `xtreg, mle` stops one step before the maximum in Stata. With `tolerance(1e-10) ltolerance(1e-12) nrtolerance(1e-12)`
Stata prints the numbers the console prints without them. `VALIDATION.md` lists the rest.

## Build .156 — the panel commands against 651 commands run in Stata 19

Part 6 of the check pack was run in Stata 19 on 23 December 2026: 84 cases, 651 commands. The console now agrees with it, step by
step, except for 25 steps that differ by rounding or by where the iterations stop (`VALIDATION.md`).

**Results of build .155 that were not Stata's, corrected**

| Command | What was off |
|---|---|
| `xtgee` and `xtreg, pa` with `corr(ar1)` | the correlation followed the manual's formula, and Stata uses another one: coefficients and errors moved by a few percent, more when they are close to 0 |
| `xtpcse, correlation(ar1)` with years missing inside a country | the weight of each country in the common rho: 3rd or 4th digit |
| `xtpoisson, fe vce(robust)` | Stata leaves out the correction for the number of countries: errors 4% too large with 14 countries |
| `margins` after `xtreg, fe` and `be` | used t; Stata uses z, though its manual says t |
| `xtreg, re sa` with countries of different lengths | the variance components were those of R's `plm`: 3rd digit |
| model test with few clusters (`vce(cluster region)`) | printed a dot; Stata prints the test when there are more clusters than slopes |
| `predict, pr` and `margins` after `xtlogit, re` and `xtprobit, re` | used the exact integral; Stata uses its 12 points: 3rd or 4th digit |
| `predict u` after `xtreg, mle` | was shrunk toward 0; Stata's is the plain mean residual |
| tests with a variance matrix of low rank (`xtpcse … i.year`) | other constraints were dropped |
| `xtpoisson, normal` with large counts or strong differences between countries | stopped at a false maximum: wrong coefficients and errors that were far too small, without a word |
| `xtlogit, re` and `xtprobit, re` with a very large sigma_u | ended with "convergence not achieved" |

**Year and its square, and other predictors that nearly repeat each other**

Stata's `logit`, `probit`, `nbreg`, `xtreg` (`re`, `mle`) and `xtlogit` left the square of the year out in the run (note: `omitted because of
collinearity`): over 1996–2020 only 3 millionths of the square are not in the year already. The console now does the same, and also in the commands
that go through the same check in Stata: `logistic`, `poisson`, `glm`, `ologit`, `oprobit`, `mlogit`, `stcox`, `streg`, `mixed`, `melogit`, `mepoisson`,
`menbreg`, `clogit`, `xtreg` (`be`, `cre`, `pa`), `xtprobit`, `xtpoisson`, `xtgee`, `svy: logit`, `svy: poisson` and `svy: ologit`. `regress`, `areg`, `anova`,
`xtreg, fe`, `xtpcse`, `xtgls`, `qreg` and `newey` keep both terms.

| Terms | The console |
|---|---|
| year and its square, up to 41 years | leaves the square out, with Stata's note |
| the same over 42 years and more | keeps it |
| `i.treated##c.year`, a trend for each group | keeps it |
| age, a 0–100 thermometer, income, population, their logs, each with its square | keeps it |

To keep the square in Stata too, centre the year first: `generate t = year - 2008`, then `c.t##c.t`. The line under the table gives this command with
the right year. The Regression page and the pages of the Tests menu keep the term, and their Stata code says when Stata leaves
it out. (The table was corrected in build .157, once Stata's rule was known.)

**New**

- `xtreg, fe absorb(year)` (also several variables), `xtreg, fe vce(hc2)`, `xtreg, mle` and `xtlogit`, `xtprobit`, `xtpoisson` with `iweights`.
- `contrast` with its operators (`r.` `a.` `g.` `h.` `p.` …, `@`, `|`, custom contrasts), `estimates replay`, `iis` and `tis`.
- `xtgls, corr(ar1)` with countries of different lengths, `panels(correlated)` with more countries than years, `igls` with `corr()`; `xtpcse` with
  `aweights`, and `detail`.
- `mlogit` with two outcomes left by an `if`.
- `margins i(2/4).x`, `pwcompare i(2/5).x`: chosen levels only (`pwcompare` compared all of them before). `pwcompare …, or` and `irr`, `rrr`, `hr`, `eform`.
- `regress y 1b.x 2.x 3.x` is `regress y i.x`. `contrast i(2/4).x` is refused and points to `r(2 3 4).x`.

**The random-effects logit and probit now give Stata's digits.** The console takes the same road to the maximum: the same start, the
same steps, the same moment at which the integration points stop moving. The 6th and 7th digits differed before.

**When the panels differ very much** (a large sigma_u), 12 integration points are too few, in Stata as here. The console then works out the exact
integral as well. If the two disagree, a line under the table gives the exact maximum; if the 12 points find none, the table is the exact one and
says so. `predict, pr` and `margins` can be far off in such a model, and a line says that too, pointing to `pa`. With outcomes as large as a
population, `xtpoisson, normal` may show a table that is off, and only the line under it is right: use `fe`, or a logged outcome.

**Slips of Stata that the console repeats, and says so under the table**

- `xtreg, cre`: the correlation in the header leaves out γ; the note gives the one of the manual's formula. This is the number that could not
  be explained in build .155.
- `xtpoisson` (its default, gamma effects) with `vce(robust)`: Stata counts one of the scores once per year instead of once per country, so some
  errors are several times too large. Use `normal` or `fe` with `vce(robust)`.
- `xtreg, fe absorb()`: the F test of the country effects leaves the absorbed variables out of one of its two models; a line gives the test that
  keeps them. When the absorbed variable overlaps the countries (a region), degrees of freedom are counted twice, and a line says so.
- `xtpcse` with weights and an `if`: the R-squared.

**Lines and names:** `estimates table` and `dir`, `estat wcorrelation`, `xtdescribe` with few countries or years, `xtsum` alone, `hausman`'s names, long
value labels (split at `#`, in a column of 13 letters), notes about empty cells, `Root MSE` with at most 5 decimals, labels of predictions, `ereturn list` and `return list` of every panel command.

**Differences from Stata that remain.** The standard errors of `xtreg, mle` in the 4th or 5th digit, and digits from the 6th on of
`mixed`, `mlogit` and `nbreg` in a few models: Stata stops a little before the maximum. Two-way clusters with a year and its square:
the errors are rounding noise in Stata and 0 here, and a line says so.

**Not available, each refused by name:** `vce(bootstrap)`, `vce(jackknife)`; `contrast` with another term as denominator, or after `svy:`; and what build .155 lists, but for `absorb()`, the `aweights` of `xtpcse`, the
`iweights` of the random-effects models and `xtgls, corr(ar1)` with unequal lengths, which work now.

**Correction to the page (26 December):** in the Data editor the cell clicked is edited in its own place. A style for the outline had moved it
down one row, over the next cell, since 23 October.

## Build .155 — panel data: `xtreg` and what follows it, `hausman`, `xtpcse`, `xtlogit` and the rest

`xtreg` was handed to a page, so nothing worked after it. It is now a model of the console like `regress`, and the other
panel commands of a comparative politics course have joined it. The pages of the Tests menu are unchanged.

**The commands**

| Area | Commands |
|---|---|
| Linear models | `xtreg` with `fe`, `re` (the default), `be`, `mle`, `cre` and `pa`; `vce(robust)`, `vce(cluster v)`; `theta`, `sa`, `wls` |
| Tests | `hausman a b` for any two stored models, with `sigmamore`, `sigmaless`, `constant`, `df()`, `skipeqs()`, `force`; `xttest0`; `estat mundlak` |
| Describing a panel | `xtsum`, `xttab`, `xttrans`, `xtdescribe` |
| Many years, few countries | `xtpcse` (Beck and Katz's panel-corrected errors) with `correlation(ar1 \| psar1)`, `hetonly`, `independent`, `casewise`, `pairwise`; `xtgls` |
| Yes/no and count outcomes | `xtlogit` (`re`, `fe`, `pa`), `xtprobit` (`re`, `pa`), `xtpoisson` (`re`, `normal`, `fe`, `pa`), `clogit`, `xtgee` with its families, links and correlations |
| After each of them | `predict`, `test`, `testparm`, `lincom`, `margins`, `marginsplot`, `estimates store`/`restore`/`table`/`stats`, `estat ic` and `lrtest` where Stata has them, `_b[]`, `_se[]`, `e()`, `ereturn list`, and the command alone with another `level()` |

Factor variables, interactions, `L.x` and `D.x` (also with gaps in the years), `if`, `in`, `by:`, `quietly` and do-files work as
with other commands. Each model logs its R code, for the same rows. In R, `xtreg` (`fe`, `re`, `be`, `cre`) agrees to the last digit, the
maximum-likelihood models to 3 to 6 digits (R stops elsewhere). Models with no close equivalent log a comment.

**Rules worth knowing**

- **`xtset id year` first.** Without it: `panel variable not set; use xtset varname ...`. `clogit, group(id)` does not need it.
- **`fe` drops what never changes within a country** (region, colony), with Stata's note. `cre` keeps it.
- **Tests after `fe` and `be` use t;** after the other models they use z. `margins` uses z after all of them (build .156).
- **`margins, dydx(L.x)`** and `at(L.x = 5)` work after a model with lags. A lag in an interaction is a factor (`L.g#c.x`), as
  any variable there; write `cL.x` for a continuous one.
- **`vce(robust)` clusters on the panels** in all of these models, as Stata does. `vce(cluster region)` works when each country is
  in one region, and stops when a country is in two.
- **`hausman` refuses robust and clustered models,** as Stata does. `estat mundlak` after `xtreg, re` takes them.
- **`predict, u` and `e`** give values for the rows of the model only; `xb` for every row that has the predictors.
- **`xtlogit, fe` uses only the countries whose outcome changes,** and says how many it left out. It has no robust errors;
  `clogit …, group(id) vce(robust)` gives the same coefficients with them.
- **A plain `margins` uses Stata's default for each model:** the probability averaged over the country effects after
  `xtlogit, re`; the probability with the effect at 0 after `xtlogit, fe`; the log of the count after `xtpoisson` (type
  `margins, predict(nu0)` for counts).
- **`xtpcse` with countries that miss years** uses only the years every country has, unless `pairwise` is typed.
- **Random-effects logit and probit** use 12 integration points, as Stata does. With long panels compare
  `intpoints(12)` with `intpoints(24)`.

**What else follows Stata now, in every model**

- **The notation of [U] 11.4.3:** `i.(a b)`, `a##(b c.x)`, `c.(x z)##i.g`, `i2.x`, `i(2/3).x`, `o.x`, `cL.x`, `iL.g`; `regress y a#b` without the
  main effects.
- **`if e(sample)`** in a new model means the rows of the model before.
- **Estimation commands replace `r()`** with `r(level)` and `r(table)`: keep `r(mean)` in a scalar first. `xtset` leaves
  `r(panelvar)`, `r(timevar)`, `r(balanced)` and the rest.
- **Commands and options are written in small letters.** `Regress` is `command Regress is unrecognized`.
- **An option without its argument is refused** (`xtreg y x, cluster`); it was ignored.
- **`test x` when x was omitted** drops that constraint and says so.
- **`_rc` after `capture`** is Stata's own code for the panel commands' refusals.
- **`lrtest`** refuses two different commands or two outcomes, unless `force` is typed.
- **`regress y x i.country` with more than 60 countries**, and three-way terms (`a##b##c`), in `regress`, `logit` and `poisson`.
  `x*` and `a-b` work in their variable lists, and `noheader` leaves the header out.
- **No rows left** (`regress y x if year > 3000`) stops with `no observations`, r(2000); it went on without a word.
- **The dates of a `.dta` file** (`%td`, `%tm`, `%tc`) work in `xtset`, `L.x`, conditions, expressions and models.
- **`assert`** reads scalars, `_b[]` and `e()`. `dfuller`, `corrgram` and `estat dwatson` take one panel of `xtset` data.
- **`xtline`** draws every panel in order, with `if`, `in` and titles (at most 24 small graphs, or 40 lines with `overlay`; a
  note names what is left out). `marginsplot, yline(0)` draws the line.

**What the console says when a line does not run**

- **Options typed without the comma** (`xtreg y x fe`), or an `if` after it: the message shows the line as it should be.
- **A name one letter off:** `(did you mean  democ ?)`.
- **A country-year that is there twice:** `duplicates list` first, then `duplicates drop`.
- **Commands that are not here** (`reghdfe`, `xtabond`, `xttest3`, `xtserial`, `xtscc`, `xtunitroot`, `esttab`, `coefplot` …) say what to type
  instead, or the R function.

**Wrong results found on the way, and corrected.** They were wrong in the published builds too:

- **Year and its square in one model, not centred** (`c.year##c.year`). Rounding left the standard errors wrong in the 2nd to 4th
  digit in `probit`, `oprobit`, `nbreg` and `glm`, in `logit` and `poisson` with robust or clustered errors, and in `regress` with
  two cluster variables; `glm` could stop without converging. All now agree with the same model with the year centred,
  and with R. For `margins, at(year = …)` and `predict, stdp` centre the year still: they keep 3 to 4 digits on short panels.
- **The random-effects page** logged `xtreg …, re` where its numbers are those of `re sa` (countries with different numbers of
  years), and code of another model for effect "time". The page's numbers were right, and its code now gives them.
- **`xtline, overlay`** drew only 10 countries, without saying so.

**Differences from Stata that remain** (the two others of this build are gone since build .156)

- The iteration log of the maximum-likelihood models is not printed.

**Not available, each refused by name:** `vce(bootstrap)`, `vce(jackknife)` and `vce(dkraay)`; `absorb()` in `xtreg` (use `areg` or
`fe`); weights with `re`, `xtpcse`, `xtgls` and the random-effects logit, probit and Poisson; `xtgls, corr(ar1)` with countries of
different lengths; `xtcloglog`, `xtnbreg`, `xttobit`, `xtologit`, `xtivreg`, `xtabond`; Stata's table options (`cformat()`, `noci` …).

## Build .154 — the console against 1,183 commands run in Stata 19

Part 5 of the check pack was run in Stata 19 on 22 December 2026: 374 cases, 1,183 commands. The console now agrees with
it, step by step, except for 68 steps that are listed with their reasons in `tests/stata-cert/known-differences.json`
(`VALIDATION.md`). What that changed:

**Rules the console now follows, as Stata does**

- **Text variables in models:** a text variable is refused, as a factor (`regress y i.party`, `anova`) and as an outcome or
  predictor (`regress y party`: `no observations`), with the line to type: `encode`, `destring`, or for the outcome of `logit` a
  `generate byte … = (party == "yes")`. `regress`, `logit`, `ologit`, `poisson` and `mixed` took it as groups before. The
  Regression page still takes text groups and text outcomes, and logs those lines.
- **Capitals count in names.** `summarize age` does not find `Age`; the message says which name exists.
- **`generate` and `predict` store floats** (about 7 digits) unless `generate double` is typed. `replace` keeps the
  variable's type.
- **`preserve` inside a do-file** is undone when the do-file ends.
- **`newey …, force` with gaps** pairs periods by time: two observed periods on either side of a gap are not neighbours.
- **`svy:` needs a design:** without `svyset` it is refused; `svyset _n` and a design without weights work.
- **`display "a" + "b"`** is refused; `display ("a" + "b")` works. `forvalues` over an empty range runs zero times.
- **`stset, failure(v)`:** every value but 0 and missing is a failure. `cluster generate` numbers the groups in the
  order of the tree.
- **`anova, repeated()`** with a missing cell prints the epsilons.

**Do-files as courses hand them out and as students type them** (`tests/step6-final-tsst.test.mjs`)

- **`clear all`** and the `use`, `sysuse` or `import` of the file that is open are noted in a do-file, which goes on with the
  data as they are. Another file still stops it: files are opened with File → Open another dataset.
- **Set-up lines** (`cd`, `ssc install`, `set mem`, `graph export`, `graph close` …) are noted and the do-file goes on.
- **`///` with a comment after it**, `#delimit ;`, `//` inside quotes, and lines copied from a Stata log (`. `, `> `, the
  numbers of a loop; the output between them is left out).
- **`rename *, lower`** (`upper`, `proper`) gives the names `import delimited` gives in Stata.
- **`regress y`**, `logit y`, `probit y`, `poisson y`: the model with the constant alone. **`estimates stats m1 m2`**.
- **Stata's short names**: `regr`, `cou`, `desc`, `so`, `te`, `on`, `enc`, `sc`, `la de`, `vif`, `hettest`; `graph twoway …`.
- **A command the console does not have** says what to use instead, or the word it looks like (`did you mean  summarize ?`).
- **Graphs of several variables**: `twoway (line y1 t) (line y2 t)` and `line y1 y2 t` draw a line for each. What a graph
  leaves out is named under the command.
- **Formats too narrow for the number**: `%4.3f` shows 0.517.

**Headings that are not Stata names** (`Household income`, `2020`, `my-var`) stay on the screen as they are in the file.
Commands know them by the name the logged code writes (`Household_income`) and by the one `import delimited` gives
(`Householdincome`, `v2`, `myvar`); `ds` and `foreach` hand on the second. Names with accents and ñ work everywhere:
conditions, expressions, `by:`, new variables, macros.

**New commands and options**

| Area | New |
|---|---|
| Data | `list` with all its options, its display format and `L.` `D.` operators; `describe`, `notes`, `compress`, `ds`, `codebook` as Stata prints them; `reshape` without arguments and `reshape error`; `recode` with every rule; `tin()`, `twithin()`; date formats such as `%tdDD/NN/CCYY` |
| Tables | `table` with several row variables, totals and statistics; `tabstat` and `mean`/`total` with `over()`, `level()` and weights (and `test`, `lincom` after them); `svy: tabulate`'s columns |
| Models | `fvset base`; a chosen base (`ib3.x`, `ib(last).x`) in every model; `pwcompare, groups` (models of factors only) and `pwcompare a#b`; `test` after `anova`; `qreg, vce(robust)`; `margins, noesample`; `ereturn list` with Stata's names after `regress`, `anova`, `nbreg`, `qreg`, `mlogit` |
| After `mlogit`, `ologit`, `oprobit` | `lincom [Prepaid]male, rrr`; `test [Prepaid=Uninsure]`; `predict p1-p5`; `margins, predict(outcome(2))`, also with `dydx()` and `at()` |
| After `pca`, `factor`, `arima` | `predict pc1 pc2` and `predict f1 f2` (also after `rotate`, and `bartlett`) make the scores; `predict` after `arima` is one step ahead with the ARMA terms, with `y`, `residuals`, `yresiduals`, `mse`, `structural` and `dynamic()` |
| Base of `mlogit` | without `baseoutcome()` the most frequent outcome, as Stata (it was the lowest code) |
| SEM | `estat gof, stats(all)`; `sem, standardized` with standard errors; `method(adf)`; `cov(A*B@0)` |
| Time series, survival | `tsset`/`xtset` alone, `delta(1 hour)`; `prais`, `arima` and `corrgram` with gaps; `estat durbinalt`, `bgodfrey`, `archlm`; `stgen`; `sts list, at()` |
| Lasso, imputation, clusters | Stata's path, rounding and layout for `lasso` and `elasticnet` (also with `iweights`); `lassoknots`; `splitsample, balance()`; `mi impute monotone`; `cluster kmeans` makes the group variable; `cluster drop` |
| Power | Stata 19's layout; lists of values give the table; contrasts, group weights and group sizes in `power oneway` |
| Graph numbers | `twoway__histogram_gen`; `generate()` in `kdensity`, `lowess`, `ac`, `pac`; `twoway (scatter …) (lfit …)` with the same `if` in each |
| Do-files | comments over several lines (`/* … */`); `quietly { }`, `capture { }` with `noisily` inside; `tokenize` |

**Wrong results found on the way, and corrected.** They were wrong in the published builds too:

- `mixed` with a random slope could stop before the maximum (now `lme4`'s values), and so could `melogit` with a rare
  outcome; `cov(un)`, `rob` and `clus()` were read and then ignored;
- `if s == ""` and `if s == "NA"` found no rows on a text variable;
- `svy: mean` of a variable with value labels gave a row for each label instead of its mean;
- opening another file kept the first file's `svyset`, `stset` and `xtset`;
- a value on the edge between two bars of a histogram could be counted in the wrong bar (0.3 with bars of 0.1);
- `regress … [aw=w]` with missing values in the model scaled the weights over all rows: the coefficients were right, the
  residual sum of squares and the Root MSE were not (also on the Regression page);
- `mixed` with a random slope on calendar years, and `melogit` with a predictor in thousands, did not converge or stopped
  far from the maximum;
- `estat vif`, `regress` alone, `predict` and `test` could answer with an earlier regression after another model
  (`xtreg`, `mixed`, `pca`, `svy: mean` …); they now read the last model, or say that it has none;
- `predict` after `arima` gave the constant in every row;
- `save` and `export delimited` after `drop` or `keep` wrote all the rows, and in the file's order after `sort`;
- the code kept beside a model was not always the model printed: `mlogit` with another base, `mixed` (it said
  `covariance(unstructured)`), robust `ologit` in R; and a model's `if` was added to the `test`, `predict` and `display`
  lines after it;
- `scatter y1 y2 x` drew y1 against y2 instead of against x, and `twoway (line y1 t) (line y2 t)` only the first line.

**Not available** (in build .154; `clonevar`, `expand`, `estat classification`, `ivregress` and `tobit` came in build .160; `centile`, `sktest` and the commands after `mixed` and `melogit` in build .162)**:** `makespline`, `power, log`, `tabulate, matcell()`, `centile`,
`rename item* it*`; `predict`, `test` and `margins` after `mixed`, `melogit` and `sem` (after `xtreg`, with `hausman` and
`xtlogit`: build .155); `sktest`, `matrix`, `program define`; `by()` in
`histogram`. Each says so and runs nothing (`by()` is left out with a note). The words `NA` and `n/a` in a text column are
read as missing by `tabulate`, where Stata counts them as text.

## Build .153 — tables laid out as in Stata's own logs; `areg`, `pwcompare`, more `anova`; do-files run faster

**Layout.** The four Stata 19 logs in `tests/stata-cert/results/` were compared with the console line by line, not only
number by number. About 1,000 of 5,150 lines were spaced or worded differently; two remain, both listed in
`known-differences.json` with the reason. `tests/stata-cert.test.mjs` now fails when any line moves again. The changes
are in the headers of the models, `margins`, `test`, `anova`, `tabulate`, `correlate`, `prtest`, `kwallis`, `ci`,
`stset`/`sts`/`stcox`/`streg`, `xtreg`, `svyset`, SEM and `drop`/`keep`.

**Speed.** A do-file waited about a fifth of a second after every line. The next line now starts when the command has
finished: a robust-regression program of 280 commands went from 32 to about 5 seconds. After a command that a page
fits, the next line waits for that page's result, however slow the computer.

**`e()` stays as fitted.** The Regression page fits its model again whenever the data change, and `e()`, `_b[]`, `test`
and `margins` followed it: after a `replace` they described the new fit. They now keep the model as it was fitted until
another model runs, as in Stata. **Run** on the Regression page also makes its model the console's last one.

**New commands** (`src/console-models.js`)

| Command | What it does |
|---|---|
| `areg y x1 i.g, absorb(v) [vce(robust \| cluster c) level(#)]`, weights | linear regression with one absorbed variable, its F test of the absorbed indicators; `predict` gives `xb`, `xbd`, `d`, `residuals`, `dresiduals`, `stdp` |
| `pwcompare g [, mcompare(method) effects cieffects pveffects cimargins sort level(#)]` | every difference between the levels of one factor of the last model, or each against a control (`mcompare(dunnett)`, `b#.g`) |
| `anova y a##c.x`, `anova y a##b c.x`, `anova y a c.x c.x#c.x` | covariates with several factors and with interactions (partial sums of squares); `margins`, `pwcompare`, `lincom` and `predict` work after `anova` |
| `oneway y g, bonferroni scheffe sidak noanova` | the comparison tables |
| `zinb` / `zip` with `i.g` and `a##c.x` | in both equations |
| `pwmean y, over(b3.g) mcompare(dunnett)` | the control group |

Not available: several absorbed variables, `pwcompare, groups`, `pwcompare a#b`, `test` after `anova`, weights with
these `anova` models.

**What the pages write for Stata.** A review of every page's code against the Stata manuals found lines Stata would
refuse, or that did something else than the page. They are corrected:

- a text group is encoded once, under a name of at most 32 characters (`capture drop` first, so the lines can run again);
  codes that are negative or not whole are numbered with `egen group()`, since factor variables refuse them;
- `inlist()` with more than nine text values is split and joined with `|`;
- the IF bar applies to every command of a program (`ci means` had none), and a survey condition with `inlist()` is no
  longer cut at its first comma;
- a weighted cross-tab logs `svy: tabulate` for its test (`chi2` is not allowed with aweights); HC3 with a weight logs
  `vce(robust)`, which is what the page shows; `beta` is left out with `vce(cluster)` and `svy:`;
- a CSV or Excel file is imported with `case(preserve)`, and headings that are not Stata names (Household income, 2020)
  are renamed right after the import and written that way in the code;
- missing codes that are words (NA) are blanked in the text variables that hold them, not put in `mvdecode`;
- the repeated-measures program keeps the subjects with a value in every condition, as the page does; `factor …, ml` asks
  for no more factors than the variables allow; `streg` has `time` only where Stata takes it; R code under a Stata
  heading (networks, text, ERGM) is commented out.

**Known difference.** `mcompare(dunnett)` limits agree with Stata's to four digits: the exact critical value of the
manual's example is 2.461948 (checked by numerical integration), the calculator's value; Stata's table uses 2.461987.

## Build .152 — `lincom`, `tnbreg`, `tpoisson`, `roctab`, `brier`, `mkspline`; the last pages log Stata code

The last five Tests ▾ pages that can have Stata code now log it, and the console runs it (`src/console-models.js`):

| Page | What it logs |
|---|---|
| Planned contrasts | `regress y ibn.group, noconstant`, one `lincom` per contrast, and the adjusted p-values |
| Hurdle | `logit` for any count at all, then `tnbreg …, ll(0)` (or `tpoisson`) for the counts above 0 |
| Natural spline | `mkspline …, cubic knots()` with the page's own knots, `regress`, and `test` for each curve |
| Robust regression | least squares repeated with Huber's weights (`regress … [aweight = w]`), and R's standard errors |
| Classification check | `roctab`, `brier`, the table at the cutoff, accuracy, sensitivity, specificity, and the tenths |

The GAM and the decision tree have no Stata command. Their comment says so and names what comes closest.

**The new commands**

- **`lincom exp [, or irr rrr hr eform coef level(#)]`** after `regress`, `logit`, `logistic`, `probit`, `ologit`,
  `oprobit`, `poisson`, `nbreg`, `glm`, `tnbreg` and `tpoisson`. It leaves `r(estimate)`, `r(se)`, `r(p)`, `r(lb)`,
  `r(ub)`. Not after `mlogit` yet.
- **`tnbreg` and `tpoisson y x… [, ll(#|var) exposure() offset() vce() irr noconstant]`**: count models for values above a
  truncation point. `predict` gives `n` (the default), `ir`, `cm` (the mean of the counts above the point), `xb` and
  `stdp`; `margins`, `test`, `lincom` and `estat ic` work after them. Not available: `ul()`, `dispersion(constant)`.
- **`roctab outcome rating [, detail table hanley bamber binomial level(#)]`**, **`brier outcome forecast [, group(#)]`**.
- **`mkspline`**: restricted cubic splines (`cubic`, `nknots()`, `knots()`), and linear ones at given knots or in equal
  pieces (`pctile`, `marginal`, `displayknots`).

**Closer to Stata**

- `test` and `lincom` name the equation after a model that has one: `[low]smoke = 0` after `logit`, `poisson` and the
  like. An interaction is named with its factors first, `1.lwd#c.age`.
- `quietly regress`, `quietly logit` and `quietly poisson` fit the model without opening the Regression page.
- `e(rmse)`, `e(r2)`, `e(rss)` and `e(mss)` were missing after a `regress` that the console fits itself (`noconstant`, `ibn.`, analytic weights).
- `display %9.0g x` and the other `%w.0g` formats show as many digits as the width holds: `%9.0g` gives .6666667 (it gave
  .66666667), and `%21.0g` up to 16 digits (it stopped at 8, and rounded large numbers).
- The Classification check page's calibration table has ten groups. The smallest prediction used to be a group of its own.

**Checked against the Stata 19 manual.** The worked examples of `[R] lincom`, `tnbreg`, `tpoisson`, `roctab` and `brier` are
validation cases, and every number matches. Writing them down corrected three first drafts before this build was published:
Hanley's and Bamber's standard errors in `roctab`, and `brier`'s minimum and excess forecast variance. The manual's text
defines that pair the other way round from what `brier` prints; the calculator prints what `brier` prints. In 2 examples
Stata stops iterating a step early, and the calculator prints the fully converged 7th digit. `tests/console-models.test.mjs`
has the comparison with R (`lm`, `glm`, `splines::ns`, `pROC`, `pscl::hurdle`).

## Build .151 — results inside expressions; rows numbered as Stata numbers them; five more pages

**Results in expressions.** What a command leaves behind can be used in the next one, as in a do-file:

```
summarize income
generate double z = (income - r(mean))/r(sd)
keep if visits == r(max)
scalar cut = 20
count if y > cut
display y[1] " " y[_N]
```

- `r()`, `e()`, `_b[x]`, `_se[x]` and scalars (by name or as `scalar(cut)`) work in `generate`, `replace`, `egen` and in
  any `if`, not only in `display`. A variable wins over a scalar with the same name, as in Stata. The log keeps the
  command as it was typed.
- `x[3]` and `x[_N]` are the value of `x` in one observation. `x[_n-1]` inside `generate` still needs the Time series
  operators (`L.x`) or the Time series tab.
- `ttest` leaves `r(t)`, `r(df_t)`, `r(p)`, `r(p_l)`, `r(p_u)`, `r(se)`, `r(mu_1)`, `r(mu_2)`, `r(sd_1)`, `r(sd_2)`,
  `r(N_1)`, `r(N_2)` (one-sample, paired and two-sample, with `unequal` and `welch`). Under `quietly` nothing is printed
  and the page does not change.
- `ereturn list` lists `e(N)`, `e(df_m)`, `e(df_r)`, `e(F)`, `e(r2)`, `e(r2_a)`, `e(rmse)`, `e(mss)`, `e(rss)`, `e(ll)` …
  after a model.
- `tukeyprob(k, df, x)` and `invtukeyprob(k, df, p)`, Tukey's studentized range (R's `ptukey` and `qtukey`).
- `list …, noobs` leaves the row numbers out (they were printed all the same).

**Rows after `keep` and `drop`.** The console sets rows aside instead of deleting them, so that nothing is lost. Until now
they were still counted: after `keep if y > 20`, `_N` was the size of the whole file, `list in 1/5` printed rows that had
been dropped, and changing `y` afterwards could bring rows back. Now, as in Stata:

- `_n`, `_N`, `in 1/5`, `x[3]`, `set obs` and `describe` count only the rows in use;
- which rows a `keep` or `drop` leaves is decided when it is typed, and later changes to the data do not alter it;
- a typed `replace` changes, and counts, only the rows in use.

**`in` for more commands.** `in 1/20`, `in f/10` and `in -5/l` work after `summarize`, `tabulate`, `count`, `keep`, `drop`,
`ttest`, `regress` and the other commands that read `if`, together with an `if`, weights and options.

**Five pages log Stata code that runs.** Goodness of fit, Friedman's test, Welch's ANOVA, Games–Howell and pairwise
comparisons logged only a comment. Each now logs the lines that work the test out from `ttest`, `ranksum`, ranks,
`collapse` and the distribution functions, on a copy of the data (`preserve` … `restore`); a subgroup goes into the `keep`
line. Pairwise comparisons cover Holm, Hochberg, Bonferroni, Benjamini–Hochberg and Benjamini–Yekutieli, on Welch t tests
or rank-sum tests; for Hommel's method the code gives the unadjusted p-values and says so.

Checked in `tests/console-results.test.mjs` against R 4 (`oneway.test`, `pairwise.t.test`, `pairwise.wilcox.test`,
`t.test` with `ptukey`, `friedman.test`, `chisq.test`) on six made-up groups of different size and spread, with ties and
a missing value, and in the round trip of `tests/button-code.test.mjs`.

## Build .150 — power and sample size: `power` and `ciwidth onemean`

The planning pages of the Tests ▾ menu (power for means, proportions, a correlation and ANOVA; sample size for
precision) logged only a comment. They now log Stata's commands, and the console runs them with no data in memory
(`src/console-power.js`; the checks are in `tests/console-power.test.mjs`).

- **`power onemean m0 ma`**, **`power twomeans m1 m2`**, **`power pairedmeans [ma1 ma2]`**, **`power oneproportion p0
  pa`**, **`power twoproportions p1 p2`**, **`power onecorrelation r0 ra`** and **`power oneway [m1 m2 …]`** compute
  the sample size, or the power when `n()` is given. The formulas are each manual entry's Methods and formulas: t tests
  with the noncentral t (Satterthwaite's when `sd1()` and `sd2()` differ), z tests with `knownsd`, the score and Wald
  tests for one proportion, Pearson's chi-squared for two, Fisher's z for a correlation, and the noncentral F for
  one-way ANOVA. Each worked example of the Stata 19 manuals gives the manual's numbers.
- **Options:** `alpha()`, `power()`, `beta()`, `n()`, `n1()`, `n2()`, `nratio()`, `compute(N1|N2)`, `npergroup()`,
  `nfractional`, `onesided`, `diff()`, `sd()`, `sd1()`, `sd2()`, `knownsd(s)`, `altdiff()`, `nulldiff()`, `sddiff()`,
  `corr()`, `test(score|wald)`, `test(chi2)`, `continuity`, `effect()`, `ratio()`, `rrisk()`, `rdiff()`, `oratio()`,
  `ngroups()`, `varmeans()` and `varerror()`.
- **Rounding, as [PSS-4] Unbalanced designs says:** computed sample sizes are rounded up and given ones rounded down;
  when n() does not split into the groups, the output lists the "Actual sample sizes" used. `nfractional` keeps the
  fractions. `r()` holds the results (`r(N)`, `r(N1)`, `r(N2)`, `r(power)`, `r(delta)` …).
- **`ciwidth onemean`**, with `sd()`, `width()`, `probwidth()`, `n()`, `knownsd`, `level()`, `upper` and `lower`:
  the sample size for a CI's width (Kupper and Hafner's probability of the width for Student's t, or the normal CI with
  `knownsd`), the width for a sample size, or the probability of a width.
- **Not available here, with a message:** lists of values (Stata's tables and graphs of results), the effect size
  (`n()` together with `power()`), `test(binomial)`, `test(lrchi2)`, `test(fisher)`, `contrast()`, `grweights()`,
  `fpc()`, cluster designs, and the other methods (`power logrank`, `power cox` …).
- **`display`** has `asin()`, `acos()`, `atan()`, `atan2()`, `sin()`, `cos()`, `tan()`, `atanh()`, `tanh()`,
  `sinh()`, `cosh()`, `sign()` and `normalden()`. Functions now take arithmetic arguments
  (`atanh(sqrt(4/(4+48)))`), and a number in parentheses is read correctly: `display ceil((384.1)/1)` stopped with
  "unbalanced parentheses" before. `round(-2.5)` is −3, as in Stata.

What the pages log:

| Page | Stata | Compared with the page |
|---|---|---|
| Power / sample size: means | `power twomeans 0 d`, `power onemean 0 d` or `power pairedmeans, altdiff(d) sddiff(1)` | the same t test; Stata rounds n up |
| Power / sample size: ANOVA | `power oneway, ngroups(k) varmeans(f^2)` | the same F test; Stata rounds n up |
| Power / sample size: proportions | `power twoproportions p1 p2` or `power oneproportion p1 p2` | Pearson's chi-squared or the score test, not the arcsine h: n can differ slightly; at a given n, a `display` line gives the page's power |
| Power / sample size: correlation | `power onecorrelation 0 r` | Fisher's z, not `pwr.r.test`'s approximation: n can differ by about one; at a given n, `scalar` and `display` lines give the page's power |
| Sample size for precision | `scalar` and `display` lines with the page's formula; for a mean, also `ciwidth onemean, sd() width() knownsd` | the same numbers |

With a sample size given, the page's n is per group for two samples and for ANOVA, while Stata's n() is the total, so
the logged n() is 2 × n or k × n.

## Build .149 — time-series operators anywhere in an expression; `newey …, force`

- **`L.`, `F.`, `D.`, `S.` after any operator or bracket.** `gen d = y-L.y`, `gen p = 100*(y/L.y-1)` and
  `gen m = x*L.x` failed with `unexpected character "."`; only `y - L.y` (with spaces) worked. Text in quotes is left
  alone (`"Washington D.C."`).
- **Operators in `if` conditions.** `replace p = . if L.y == 0`, `gen q = y if L.y != 0` and `count if D.y > 0` failed
  with `could not read ".y …" in the condition`. They now work, with Stata's rules for missing values. The Time series
  tab's % change script uses them.
- **`newey …, force`** (already in the console since build .134): with a gap in the time variable, `newey` stops with
  Stata's `… is not regularly spaced -- use the force option to override`. With `force`, the Newey–West sums run over
  the observations in time order, treating them as consecutive across a gap. The Time series tab's "Fit with the gaps"
  logs this (`TIME-SERIES-SETUP.md`).
- **`restore`** brings back the Time series tab's reading of the dates (frequency and input mode) along with `tsset`'s
  settings.

## Build .148 — survey responses into a time series

A survey with one row per respondent (a weekly tracking poll, say) cannot be `tsset` as it is. Its date is often text,
and each date holds many respondents. The console now stops where Stata stops, and says what to type instead. The
checks are in `tests/survey-series.test.mjs` and `tests/survey-series-e2e.cjs`, on a made-up survey.

- **`tsset` and `xtset` on a text variable** stop with Stata's message (r(109)): `string variables not allowed in
  varlist; start_date is a string variable`. The note under it gives the lines that make a numeric date, read the way
  the Time series tab reads text dates:
  - `gen start_date_d = date(substr(start_date, 1, 10), "YMD")` for `2019-07-18 08:11:41`;
  - `date(substr(ns_source_wave, 3, 8), "YMD")` for a wave name such as `ns20190718`;
  - `monthly()`, `quarterly()` or `real()` for months, quarters and years;
  - `encode` for a text panel variable, followed by the `xtset` line.

  When the dates repeat, the note adds the `collapse` that makes one row per period, and `tsset …, delta(7)` when
  the dates are 7 days apart.
- **Repeated times stop `tsset` and `xtset`** (`repeated time values in sample` / `within panel`, r(451)), as in Stata.
  Before, the console set them with a note, and `L.x` then gave lags Stata would refuse. The note says how many rows
  share each period and gives the `collapse` line. The operators `L.`, `F.`, `D.`, `S.` refuse repeated times too.
- **`tsset` on a date-formatted variable** (`%td`, `%tm`, `%tq`, `%ty`) opens the Time series tab at that frequency,
  so the tab shows dates, not integer periods.
- **`mvdecode varlist, mv(…)`** changes the codes to missing in the variables listed only. Before, any `mvdecode`
  made the codes missing in every numeric variable.
  - It prints Stata's lines: `wall: 97 missing values` (the name right-aligned in 12 columns) and
    `state: string variable ignored`; a variable with no such code prints nothing.
  - `if` and `in` work; `mv(999=.a)` gives a plain missing value.
  - ↶ Undo and `restore` bring the codes back. The R line is `df$wall[df$wall %in% c(999)] <- NA`.
  - `mvdecode _all` (or `*`) keeps the setting that treats the codes as missing in every numeric variable.
- **`list`** shows dates in their format: `19jul2019`, `19jul2019 11:08:52`, `2019w29`, `2019m7`, `2019q3`.
- **`assert exp [if] [in] [, rc0 null fast]`**. It is silent when true. When false it prints Stata's `625
  contradictions in 1,200 observations` and `assertion is false`, and a do-file stops there. With `rc0` the message is
  printed without the error; `fast` prints only the second line. `by g: assert` runs when the expression has no `_n`,
  `_N` or subscripts; with them it is refused.
- **`isid varlist [, sort missok]`**. Silent when the variables identify the rows. Otherwise Stata's `variable state
  does not uniquely identify the observations` (`variables … do not` for several); a missing value needs `missok`
  (`variable wall should never be missing`). Like the other commands, it uses the rows kept by `keep`/`drop`.
- **↶ Undo fix.** Two `replace` (or `mvdecode`) commands on different variables, undone twice, left the second
  variable changed. Each Undo now gives back its own step.

## Build .147 — the refused Tests ▾ pages run in the console

Nine Tests ▾ pages logged Stata code that the console refused. Their code now runs, in Stata's layout, and gives the
page's numbers. The new commands are in `src/console-tests.js` and the checks in `tests/console-tests.test.mjs`. The
round-trip test (`tests/button-code.test.mjs`) now runs these nine pages and compares their numbers too. Still refused:
`xtabond2` (a user-written SSC command) and `merge`/`append` (a second file).

- **`anova y subject time, repeated(time)`** (Repeated-measures ANOVA). The main table, then Stata's second table:
  - the between-subjects error term;
  - the Huynh–Feldt epsilon (reset to 1 when above 1), the Greenhouse–Geisser epsilon and Box's conservative epsilon;
  - the four p-values (regular, H-F, G-G, Box).

  The manual's example (`anova score person drug, repeated(drug)`) matches every printed number (validation case
  R-anova-15). Designs with two repeated variables, between-subject factors or nested terms are refused. When a
  subject misses a level, the corrections are refused, with the commands that keep the complete subjects (as the page
  does).
- **`xtreg …, re vce(robust)`** and **`vce(cluster panelvar)`**. Stata's robust variance of the random-effects (GLS)
  regression, clustered by panel, with Stata's G/(G − 1) · (N − 1)/(N − k) factor. It equals R's
  `plm::vcovHC(m, type = "sss", cluster = "group")`. The page's clustered errors are `plm`'s HC1 with G − 1 df, as its
  comment says; the coefficients agree. `vce(cluster othervar)` is refused.
- **`zinb` and `zip`** (Zero-inflated count model). `inflate()` (variables or `_cons`), `level()` and `nolog` work.
  - The fit is R's `pscl::zeroinfl` (the page's fitter), followed by Newton steps to the exact maximum. pscl stops a
    few units in the 6th digit away; Stata reports the exact maximum.
  - The manual's fish examples match every printed digit: `/lnalpha` .5110429, alpha 1.667029, LR chi2(2) = 82.23
    (R-zinb-1, R-zip-1).
  - The LR test compares against the model with only a constant in the count equation, as Stata does.
  - The fit starts from several points and keeps the best maximum (build .158).
  - When alpha goes to 0 (a boundary), the Newton steps are not used and pscl's answer is kept.
  - `exposure()` and `offset()` work in the count equation, and `offset()` inside `inflate()` (build .158).
  - `irr`, `vce()` and `probit` are refused.
- **`permute g stat = (exp), reps(#) rseed(#): ttest y, by(g)`**, and the same with `ranksum`. Stata's table:
  - T(obs);
  - for each side, the count c, n, p, and its standard error and interval (exact binomial for the one-sided tests,
    normal for the two-sided one);
  - the notes, the running line, the warning (unless `nowarning`) and the dots.

  `left`/`right`, `nodots`, `dots(#)`, `rseed(#)` and the older `seed(#)` work. The permutations use the console's own
  random numbers, so p differs from Stata's by simulation error. T(obs) and the counts of observations and permutations
  match the manual (R-permute-1). `strata()` and `saving()` are refused.
- **`cluster wardslinkage | completelinkage | averagelinkage | singlelinkage | waveragelinkage | centroidlinkage |
  medianlinkage varlist`**, then **`cluster generate g = groups(#) | cut(#)`** (Hierarchical clustering).
  - The tree uses the Lance–Williams updates on L2 distances (L2squared for Ward's, centroid and median, as Stata
    defaults). `measure(L2 | L2squared | L1 | Linfinity)` and `name()` work. Up to 3,000 observations.
  - `ties(error)` (the default), `ties(fewer)` and `ties(more)` work.
  - Groups are numbered by the order their first observation appears in the data. That is what R's `cutree` does;
    Stata numbers groups left to right in its dendrogram. The groups are the same.
  - All seven linkages give R `hclust`'s groups. The manual's labtech example matches (MV-clustergenerate-1).
  - Stata's `_id`, `_ord` and `_hgt` variables are not created.
- **`markout`, `splitsample`, `lasso`, `elasticnet`, `lassocoef`, `lassogof`** (the Lasso, Ridge and Elastic net
  pages):
  - `markout marker varlist [, strok sysmissok]` follows Stata's rules. A string variable in the list marks out every
    row unless `strok` is given.
  - `splitsample [varlist] [if] [in], generate(v[, replace]) [split() | nsplit()] values() rseed() show` uses Stata's
    sample sizes: the cumulative sizes are round(N·s): 101 rows give 51 and 50, or 34, 33 and 34. The rows are drawn
    with R's random numbers, by `sample.int()`, so the page's split comes out the same. `cluster()`, `balance()` and
    `rround` are refused.
  - `lasso linear|logit` and `elasticnet linear|logit …, alpha(#)` fit glmnet's path and cross-validation
    (`cv.glmnet`, the page's fitter). They print Stata's table: first lambda, lambda before, selected lambda, lambda
    after, last lambda, with the nonzero count, out-of-sample R² (deviance ratio for logit) and CV mean error.
    `selection(cv, folds(#) serule)` picks lambda.1se; without `serule`, lambda.min.
  - On splitsample's first sample with the same `rseed()`, the folds continue the split's random numbers, as the
    page's R code does, so the page's code gives the page's lambda and coefficients.
  - A factor `i.x` enters as R's `model.matrix` makes it (first level left out). Stata's lasso keeps every level.
  - `lassocoef, display(x | coef[, standardized penalized postselection eform])` lists the selected variables.
  - `lassogof [, over(v) postselection]` prints MSE and R² (deviance and deviance ratio for logit). Over the page's
    holdout, the MSE is the square of the page's RMSE.
  - Refused: more than one `alpha()` value (Stata's default grid is 0.5 0.75 1), `selection()` other than cv,
    variables in parentheses, interactions, probit/poisson.
- **`mi set`, `mi register imputed|regular`, `mi impute chained`, `mi estimate:`** (Multiple imputation):
  - `mi impute chained (pmm, knn(5)) y x1 (logit) b (mlogit) g = z, add(#) burnin(#) rseed(#)` checks the
    specification and prints Stata's summary (conditional models, methods, observations per m).
  - The imputations are drawn by R's `mice` (the page's engine) when `mi estimate` first uses them. The model's
    variables come first in mice's column order, as the page orders them, so the page's code gives the page's pooled
    estimates.
  - The methods are mice's defaults: `(pmm, knn(5))` for numbers, `(logit)` for two categories, `(mlogit)` for more.
    `(regress)` and `(pmm)` with Stata's default `knn(1)` are refused.
  - `mi estimate: regress | logit | poisson` pools with Rubin's rules and the Barnard–Rubin df, using n − k
    complete-data df for every model, as `mice::pool()` does. Stata's logit and poisson use large-sample df; a note
    says so.
  - The header follows Stata's formulas: average RVI, largest FMI, DF min/avg/max, and the equal-FMI model F test with
    Reiter's (2007) df. They were checked against the manual's two examples (Average RVI .0312 and .0685, Largest FMI
    .1355 and .2075, F(7, 103.9) = 67.50) and against R on made-up data.
  - A later `mi estimate` reuses the same imputations. `mi unset` clears the settings.

What the pages now log:
- The Bootstrap and Permutation pages log `rseed(#)`, the name Stata 19's manuals give; the console still takes
  `seed(#)`.
- The Lasso, Ridge and Elastic net pages add `lassogof, over(gm_split)`. When R's floor of 80% and Stata's rounding
  give different training sizes, the split is logged as counts (`split(77 20)`), with a comment.
- The Hierarchical clustering page adds `tabulate gm_cluster`, the group sizes R's `table(cutree())` prints.
- The Multiple imputation page lists the imputed variables in the page's order, repeating a method where needed. With
  nothing missing, it logs a comment instead of an empty `mi register`.

For the next Stata 19 check pack (step 6), points taken from the manuals' text rather than from a Stata run:
- the borders of the lasso, lassocoef and lassogof tables, and the footnote "lambda selected by the
  one-standard-error rule";
- the `mi impute chained` summary's spacing and the `splitsample …, show` table;
- what `zinb` prints when alpha goes to 0;
- what `anova …, repeated()` does when a subject misses a level (the console refuses the corrections and says how to
  keep the complete subjects, as the page uses them);
- whether Stata 19 still accepts `seed()` in `bootstrap` and `permute`.

## Build .146 — histograms and densities as Stata draws them; lowess, qnorm, pnorm, ac, pac, graph dot, pcspike

Graph commands that were refused, or drawn without their options, now open the Charts page with the chart Stata would
draw. Each one lands in the Plots pane with the typed command under it, and the page's Print in console writes code
that, run again, opens the same chart with the same numbers (in Stata, and in R). The checks are in
`tests/console-graphs.test.mjs`.

- **`histogram`** draws Stata's bars. With no option it makes min(√N, 10·log₁₀N) bars from the smallest value, as
  Stata does: on the auto data `histogram mpg` gives the manual's 8 bars from 12, 3.625 wide. `bin(#)`, `width(#)`,
  `start(#)` and `discrete` (a bar centred on each value, as wide as the smallest gap) work, and so do the errors
  Stata gives (`bin()` with `width()`, `start()` above the smallest value). Before, a typed `histogram` used the
  Charts page's own rule (Freedman–Diaconis) and ignored `width()`, `start()` and `discrete`.
- **`histogram …, normal` / `kdensity`** draw the normal density (the data's mean and SD) and the kernel density over
  the bars, scaled to the bars as Stata scales them (× bar width for `fraction`, × 100 × width for `percent`,
  × N × width for `frequency`). The Charts page has the same choice: Curve over the bars.
- **`kdensity`** is Stata's: the Epanechnikov kernel and Stata's half-width, 0.9 × min(SD, IQR/1.349) × n^(−1/5),
  evaluated at min(N, 50) points from the minimum − h to the maximum + h. On the auto data `kdensity weight` gives the
  manual's bandwidth, 295.7504. `kernel()` (all eight of Stata's kernels, and the older `kdensity x, gauss` form),
  `bwidth()`, `n()` and `normal` work; `if` and weights apply to that command only. `twoway kdensity x, by(g)`
  draws a curve for each group (300 points over each group's range, as twoway kdensity does). Before, the density
  curve used a Gaussian kernel with another half-width, so its shape differed from Stata's.
- **`lowess y x`** and **`twoway (scatter y x) (lowess y x)`**: Stata's lowess (a running least-squares line,
  tricube weights, `bwidth(0.8)` by default, no robustness steps), with `bwidth()`, `mean`, `noweight` and `by()`.
  The Charts page's "Scatter + smoother" draws it too; it joined bin means before, while its code said `lowess`.
- **`qnorm` and `pnorm`**: the sorted values against the normal quantiles μ + σ·Φ⁻¹(i/(N+1)), and Φ((x − μ)/σ) against
  i/(N+1), with the 45-degree line, as [R] Diagnostic plots defines them. New chart types on the Charts page.
- **`ac` and `pac`** (after `tsset`): the autocorrelations with Bartlett's MA(q) bands, and the partial
  autocorrelations (the regression-based ones, Stata's default, or `yw`) with ±z/√n bands; `lags()` and `level()`.
  The numbers are `corrgram`'s, and `corrgram …, yw` now runs too. New chart types on the Charts page
  (Autocorrelations).
- **`graph dot (mean) y, over(g)`**, `(count)` and `(percent)` draw the dot chart; **`graph dot (mean) y1 y2, over(g)`**
  draws the dumbbell (the two means of each group).
- **`twoway (pcspike y1 _first y2 _second) …`** draws the slope chart of group means (with `mlabel(group)` on a
  scatter) or, without it, the paired chart (a line for each row).

The code the pages print changed where it did not draw the page's chart in Stata: the slope chart's code now
collapses to the group means first (`preserve`, `collapse (mean) …, by()`, `twoway (pcspike …)`, `restore`); the
dumbbell's is `graph dot (mean) y1 y2, over(g)`; the paired chart's draws its lines with `pcspike`; the smoother's
R code writes out Stata's lowess (R's `loess()` is another smoother); the density's R code uses Stata's kernel and
half-width. Also fixed: an `if` typed on `xtline` (build .145) was checked but not applied, and a twoway plot type the
console does not draw (`twoway (scatter y x) (qfit y x)`) was dropped without a word; it is now named, and nothing is
drawn.

Two points of the above come from Stata's documentation and a reading of its code rather than from a Stata run, and
go in the next Stata 19 check pack: which bar a value exactly on a bar's edge counts in (here, the bar to its right),
and kdensity's points running from the minimum − h to the maximum + h.

## Build .145 — preserve, collapse, restore, dates, reshape, duplicates

The console now changes the data as Stata does, so the timeline charts' code, and any do-file like it, runs:

- **`preserve` and `restore`** keep and bring back the whole dataset: every variable, its values, labels and formats,
  and the page's filters (`restore, preserve` and `restore, not` too). A value changed after `preserve`
  (`replace y = 0 in 1/5`) comes back with `restore`; variables made since go. Before, `preserve` only remembered
  `keep` and `drop`.
- **`collapse (stat) varlist [if] [in] [weight], by(varlist) cw`** replaces the data with summary statistics, as
  [D] collapse defines them: `mean` (the default), `median`, `p1`–`p99`, `sd`, `semean`, `sebinomial`, `sepoisson`,
  `sum`, `rawsum`, `count`, `percent`, `max`, `min`, `iqr`, `first`, `last`, `firstnm`, `lastnm`; `newname=var`;
  aweights (the default), fweights, iweights and pweights with Stata's rules (an aweighted `count` counts rows, an
  aweighted `sum` uses weights scaled to the group's count; pweights refuse `sd` and the standard errors). Labels read
  `(mean) y` and `(p 50) y`, groups come in Stata's order (missing last), and the manual's college examples give its
  numbers (`tests/console-data.test.mjs`).
- **Dates.** `generate`, `replace` and `if` read Stata's date functions: `date()` / `daily()`, `monthly()`,
  `quarterly()`, `halfyearly()`, `weekly()`, `yearly()` and `clock()` with masks such as `"YMD"`, `"DMY"`, `"MDY"`,
  `"YM"`, `"YQ"` and `"DM20Y"` (month names, any separators, digits run together); `mdy()`, `ym()`, `yq()`, `yh()`,
  `yw()`; `year()`, `month()`, `day()`, `dow()`, `doy()`, `week()`, `quarter()`, `halfyear()`; `mofd()`, `qofd()`,
  `hofd()`, `wofd()`, `yofd()`; `dofm()`, `dofq()`, `dofh()`, `dofw()`, `dofy()`, `dofc()`, `cofd()`; `isleapyear()`,
  `daysinmonth()`, `firstdayofmonth()`, `lastdayofmonth()`; and dates written `td(15jan2020)`, `tm(2020m1)`,
  `tq(2020q1)`. `string(x, "%td")` writes dates (`15jan2020`, `2020m1`, `%tdCCYY-NN-DD`). A date format typed with
  `format x %tm` makes Charts read `x` as months.
- **`xtline y, overlay`** (after `xtset panel time`) and **`twoway line y t`**, **`twoway area y t`** and
  **`twoway line y t, by(g)`** draw the timelines, in the date's own unit (months for `%tm`). The chart a typed command
  opens shows that command in the Plots pane.
- **`reshape long` and `reshape wide`** (`i()`, `j()`, `string`, `@` in stubs), with Stata's summary table, its order of
  rows and variables, and its checks (`i()` must identify the rows; other variables must be constant within `i()`).
- **`duplicates examples`, `list`, `tag, generate()` and `drop`** (`force` with a varlist), beside `report`.

`collapse`, `reshape`, `duplicates drop` and `restore` put the data they replace on ↶ Undo. The round-trip test now runs
the line, area and panel charts' code and the Tests ▾ pages Reshape long, Reshape wide and Duplicates; see
`CONSOLE-COVERAGE.md`.

## Build .144 — edit a plot; its code follows

**✎ Edit** in the Plots pane changes a plot's title, subtitle, axis titles, note and other labels, its colours
(one by one, or a colour-blind-safe, Viridis or grey palette), background, letters, text size and the size it is
downloaded at, with Undo and Reset (`PLOTS.md`). The code under the plot follows, in Stata and in R:

- a typed `histogram y` edited in the pane reads, for example,
  `histogram y, title("Outcome") xtitle("y (made-up units)") color("0 114 178") scale(1.1) xsize(6.5) ysize(3.73)`,
  with `graph set window fontface "Georgia"` before it and `graph export "….png", width(1950) replace` after it;
- the R code gets `labs()`, `theme()`, the colours and `ggsave()` (ggplot2), or `main =`, `col =`, `par()` and
  `png()` (base graphics).

The pane now keeps each plot's command in both languages, so it follows Settings ▸ Show commands in (a plot showed
the language it was made in). Fixed on the way: after `rvfplot`, `avplot x1` also left a second copy of the
added-variable plot under `rvfplot`'s name and command.

## Build .143 — every graph in the Plots pane

The side panel's **Plots** pane now receives every graph, with the command that draws it, and has Zoom, Go to
source, a badge for new plots and a setting to open it on each new plot (`PLOTS.md`). For the console:

- `avplot`, `avplots`, `lvr2plot` and `rvfplot` send the Influence panel's plot to the pane, and its command reads
  as in a do-file: the model, then the plot (`regress y x1 x2` then `avplot x1`).
- A graph typed while the Report or Help pane is showing marks the Plots tab ("1 new") instead of going unseen;
  with Settings ▸ New plots ▸ Open the Plots pane, the pane comes forward instead.
- **Go to source** on a typed graph opens the page it was drawn on (Charts for `histogram`, Regression step 6 for
  `avplot`, the Tests ▾ page for `sts graph`), so the console's graphs can be edited on their page.

## Build .142 — every button's Stata code, run end to end

A new test, `tests/button-code.test.mjs`, runs every Tests ▾ page on made-up data, types the Stata code the page
logs into the console, and checks that the console prints the page's numbers. It does the same for each chart
type's Print-in-console code. What runs, what is refused and what logs only a comment is listed in
`CONSOLE-COVERAGE.md`, page by page, with the graphs that reach the Plots pane. Fixed on the way:

- **`factor` with two or more factors** crashed. `factor` runs with `pf` (Stata's default), `ipf`, `pcf` and `ml`,
  in Stata's layout: eigenvalues, loadings, uniquenesses, and for `ml` the log likelihood, AIC, BIC and the two LR
  tests. `ipf` stops as Stata does. `rotate` gives varimax (Kaiser normalization on or off), promax and oblimin, with
  the rotation matrix and, for oblique rotations, the factor correlations. The manual's examples match; for `ml` the
  loadings can differ by 1 in the 4th decimal, because Stata stops its optimizer just short of the optimum.
- **`pca`** prints Stata's two tables (components, eigenvectors with unexplained variance), with the eigenvector
  columns wrapped six at a time and their signs as Stata sets them.
- **`qreg`** prints Stata's table: the raw and minimum sums of deviations, and Stata's default standard errors
  (`vce(iid)`, with the Hall–Sheather bandwidth). It printed R's table with R's standard errors.
- **`mcc` and `mcci`** print Stata's table: the 2×2 counts, McNemar's chi2, the exact p, the proportions, their
  difference, ratio and odds ratio with confidence intervals.
- **`melogit` and `mepoisson`** (random intercept) fit as Stata does, by mean-variance adaptive Gauss–Hermite
  quadrature with 7 points (`intmethod()` and `intpoints()` change it; `laplace` is one point), and print Stata's
  table: the header with the group sizes and the Wald test, the variance of the intercept with its standard error
  and interval, and the LR test against the model without it. On Stata's Bangladesh example the log likelihood, the
  Wald and LR tests and the layout match Stata 19; the estimates agree to 6–7 digits.
- **`pwmean`** prints Stata's table and runs every `mcompare()` method: `noadjust`, `bonferroni`, `sidak`, `scheffe`,
  `tukey`, `snk`, `duncan` and `dunnett`, and `effects` and `cimeans`.
- **`estat bootstrap`** after `bootstrap` prints the normal, percentile, bias-corrected and BCa intervals (`percentile`,
  `bc`, `bca`, `normal`, `all`). A typed `bootstrap` prints Stata's "Bootstrap results" table.
- **`rename (a b) (c d)`**, a group rename, works (a swap too). It said "rename is not a Stata command".
- **`estat` with an unknown subcommand** lists the subcommands that run. It said `"estat" is not a Stata command`.
- **The command shown above a result** is the one typed: `xtreg …, fe` or `re` no longer adds `vce(cluster id)`,
  `stcox` no longer adds `efron`, `streg` no longer adds `time`, and `pwmean` shows itself.
- **`sts graph`** opens the Kaplan–Meier page on the curve and logs `sts graph`. It showed the survival table and
  logged `sts list`. The page's own code includes `sts graph` too.
- **`graph matrix`** draws the variables typed (2 to 6). The scatter-plot matrix opened empty.
- **`marginsplot`** draws the most recent margins, as in Stata. After `margins, dydx()`, `at()` or several terms it
  said "previous command was not margins", or redrew an older `margins` over a factor. It now says that it cannot
  draw those yet.
- **`graph bar (count), over(x)`** draws counts. It drew percentages.
- **Graph options that are not drawn** print a note instead of being dropped without a word: `normal` and
  `kdensity` over a histogram, `normal` over a density, `by()` on a scatter, a second variable or `stack` in
  `graph bar`. `avplots` notes that the panel shows one plot at a time.
- **The Plots pane** shows the code that draws each Charts page plot and each Tests ▾ page plot. It showed
  `graph hbar, over(x)` under a bar chart of a mean, and nothing under density, scatter, pie and Tests ▾ plots.
- **Page comments**: the Mann–Whitney and signed-rank pages say that R's p-value uses a continuity correction; probit,
  that R's standard errors use expected information; negative binomial, that R's standard errors treat θ as known;
  Dunnett, that the critical value assumes equal group sizes.

## Build .141 — marginsplot draws its plot

`marginsplot` printed nothing and drew nothing. Since the Regression page became eight steps, its margins plot lives
in step 7 (Predictions), but the console's `marginsplot` still looked for the old page's margins plot, which is never
shown. The `margins` table printed, because the console computes it on its own. Now:

- `marginsplot` draws the margins you ran last (`margins x`, `margins x#z`, `margins x, atmeans`), as Stata draws
  them in its Graph window. It opens the Regression page at step 7, and the console closes on it as on any graph;
  Ctrl+K comes back. The console notes where the plot is. The plot is also added to the dock's Plots.
- The look is Stata's default (connected points, capped bars for the 95% intervals) unless the options say otherwise:
  `noci`, `recastci(rarea)` (a shaded band), `recast(scatter)`, `recast(line)`, `title()`, `xtitle()`, `ytitle()`,
  `ylabel(#(#)#)` and `legend(off)`. Any other option is refused with a message, not ignored. Colours, size and
  the rest are set in step 7.
- Without a `margins` first, it says, as Stata does, "previous command was not margins".
- `margins` now also sets step 7 to the same predictor, lines and `atmeans`, so step 7 shows the margins you typed.

`tests/console-more.test.mjs` checks all of this.

## Build .140 — no red strip over the command line

The button audit of the new themes (`THEMES.md`) found the page's red error strip lying over **Commands ▾**,
**Do-file** and **Run**. It appeared when the page changed size while the console was open (Settings ▸ Text size, a
theme, browser zoom) and stayed there. The strip only showed a browser notice, "ResizeObserver loop completed with
undelivered notifications": the console fits its height to the window from inside a ResizeObserver, and changing a
size there makes the browser report a loop. It is a notice, not an error, but the page showed every report in the
strip. Now the console fits its height in the next frame instead, so the notice no longer comes, and the page never
shows that notice in the strip. Real errors still show there. `tests/themes-e2e.cjs` checks both.

## Build .139 — the suggestion list under the command line

- A variable typed in full now shows first. Typing `tab interest` on a survey whose other questions say "We're
  interested in …" listed six of those and not `interest` itself: the typed variable was dropped after the list had
  been cut to 7 entries. The order is now the variable typed in full, names that start with the word, names that
  contain it, then variable labels that contain it, up to 100 entries.
- Tab keeps a complete name. It used to insert the first suggestion, so `tab interest` + Tab became
  `tab news_sources_facebook` (or `tab interest_rates`), another variable.
- The list scrolls with the mouse wheel or trackpad (7½ rows show; the cut row says there is more) and with the
  keyboard: ↓ moves into the list and through it, ↑ moves back, Tab or Enter takes the highlighted entry (Enter only
  once you have moved into the list; otherwise it runs the command, as before). ↑ on the first entry still recalls the
  previous command, and closes the list.
- tests/console-suggest.test.mjs; it fails on build .138 and passes now.

## Build .138 — summarize with frequency weights

`summarize x [fw=w]` runs again (builds .136 and .137 stopped with "Cannot read properties of undefined"). Obs is
the sum of the weights and the standard deviation divides by it minus one, as Stata. `return list` now gives Stata's
values too: `r(N)` and `r(sum_w)` are the sum of the weights, and `r(Var)` and `r(sd)` use the frequency-weight
formula (they gave the number of rows and the analytic-weight formula). Checked against Stata 19's run of
`summarize prob [fw=pop]` (R-anova-8) and by tests/summarize-fweights.test.mjs.

## Build .135 — time-series output checked against Stata 19

The part-4 run in Stata 19 (3 cases, 42 commands) showed where the console's time-series output differed. Now as Stata:

- `dfuller, trend`: the trend is the period's position counted from 0, so `_cons` in the `regress` table is Stata's.
  The header follows Stata's layout with and without lags; `drift` shows the t-distribution heading and
  `H0: Random walk with drift, d = 0`; `noconstant` prints no p-value line; `regress` adds the "Regression table" line.
- `corrgram`: Q is printed to 5 significant digits (72.959, 105.87), and lines are as wide as Stata's.
- `var`: the header values line up with Stata's columns; with `small` the F column and its heading are Stata's, and
  `dfk` prints Stata's note on the small-sample adjustment.
- `newey`: the `F(  1,       118)` label is spaced as in Stata; `estat dwatson` prints `(  2,   120)`.
- `tsset, delta()` with time values closer than delta stops with Stata's error ("time values with period less than
  delta() found"); `xtset` says "but with a gap" for one gap; `estat dwatson` on a panel stops with "sample may not
  include multiple panels".
- `generate` that leaves missing values says `(N missing values generated)`.
- `format q %tq` is kept, so `tsset q` then shows the range as `1990q1 to 2019q4`.
- `arima` no longer forces the MA part to be invertible. Two models reach a higher likelihood than before, the one
  Stata finds (with `arima(1,1,1)` and `x` the log likelihood is −177.29, not −183.20). When an invertible and a
  non-invertible solution fit equally well, the invertible one is shown, as in Stata. A standard error that cannot be
  computed (an MA root on the unit circle) is shown as `.`.

Still different: the `arima` estimates differ from Stata's in the 6th or 7th digit because Stata stops its iterations
a little before the maximum (statsmodels at a tighter tolerance agrees with the calculator); at an MA root of −1 the
standard errors are not identified, so they differ from Stata's. `generate` with no missing values still prints the
console's own line, where Stata prints nothing.

## Build .134 — time series in the console, and no automatic weight

The console runs Stata's time-series commands itself (src/console-ts.js); they no longer send you to the Time series
tab or say they are not supported.

- `tsset t` and `xtset id t` print Stata's summary (range, gaps, panel balance, delta) and take `delta()`, `daily`,
  `weekly`, `monthly`, `quarterly`, `halfyearly`, `yearly`, `format()` and `clear`; `tsset` alone shows the setting.
  The time range is written in the date format (`1990q1 to 2019q4`). As before, tsset also sets up the Time series tab.
- The operators `L.` `F.` `D.` `S.` and their combinations (`L2.x`, `LD.y`, `D2.y`, `S4.y`, `L(1/3).x`, `L.(x z)`)
  work in models (`regress y L.y x L.x`, also logit, probit, poisson, glm, nbreg …) and in `generate` / `replace`.
  A lag is looked up on the time variable within the panel, so a gap gives a missing value, as in Stata. Tables show
  Stata's operator blocks (`y |` then `L1.`, `L2.`, `--.`).
- `newey y x, lag(#)` (Newey–West, Bartlett weights, Stata's n/(n−k) scale; `force` for gaps).
- `prais y x` (iterated Prais–Winsten), `corc` (Cochrane–Orcutt), `twostep`; ρ and both Durbin–Watson statistics.
- `arima y x, ar(#) ma(#)` and `arima y, arima(p,d,q)`: exact maximum likelihood (Kalman filter, stationary start),
  OPG standard errors by default, `vce(oim)`; `noconstant`. A sample with gaps or a panel is refused.
- `dfuller y` with `lags()`, `trend`, `drift`, `noconstant`, `regress`: the Dickey–Fuller statistic, Fuller's
  critical values (interpolated in N as Stata does) and MacKinnon's approximate p-value.
- `corrgram y, lags(#)` (`noplot`): AC, PAC (regression-based, Stata's default), Ljung–Box Q and the character plots.
- `var y x, lags(1/2)` (`exog()`, `noconstant`, `small`, `dfk`): the log likelihood, FPE, det(Σ_ml), AIC, HQIC, SBIC,
  the equation summary and the coefficient table.
- `estat dwatson` after `regress`.

Opening a file no longer picks a weight. Before, a numeric column named `weight`, `wt`, `wgt`, `pweight`, `anweight`,
`pspwght`, `dweight`, `sample_weight` or `nationscape_weight` was applied as the weight on every page, so the car
weight in auto.dta weighted every result. Now, as in Stata, a weight is used only when it is typed (`[pw=…]`,
`[aw=…]`), set with `svyset [pw=…]` or picked on a page. Files such as the ESS (`anweight`, `pspwght`) open
unweighted too: set the weight with `svyset [pw=anweight]` or the Weight picker.

Checked: every number against Python statsmodels on the same data (tests/ts-console-cmds.test.mjs). The layouts are
Stata 19's as far as they could be checked without Stata at hand; the part-4 Stata run (tests/stata-cert, `node
make-pack.mjs --part4`) checks them against Stata itself.

## Build .133 — the button-by-button audit (24 fixes)

- `generate` / `replace` and `if` take the multi-argument functions (`cond`, `max`, `min`, `inrange`, `inlist`, `mod` …).
- `logit`, `probit`, `ologit` and `poisson` stop with Stata's error when they cannot fit (perfect prediction, no
  variation in the outcome) instead of printing a table.
- File > Save data as Stata (.dta); `generate` stores float (`%9.0g`), as Stata's `set type float`, and the .dta
  keeps byte / int / long / float / double.
- A do-file stops at the first error (`capture` keeps a line's error from stopping it) and gives one bell notice.
- `drop varlist` removes variables; `histogram`, `scatter` and `graph bar` run as typed; `tabi`, `table …, stat()`,
  `tab …, gen()`, `oneway …, tabulate`, `tabstat …, by()` and `list` print Stata's tables.
- `describe`, `describe, short`, `describe, simple` and `codebook` follow Stata's layout.
- Auto-screen logs `mvdecode var, mv(codes)` when it treats codes as missing.
- merge, append, reshape and duplicates moved from the Tests menu to the Data menu; Close dataset moved to File.

## Build .132 — output laid out as Stata 19 prints it

Checked line by line against the Stata 19 logs in `tests/stata-cert/results` (the cases whose data are kept locally):

- `mixed`, `svy:` tables, `proportion, over()`, the regression table, multiway clusters, `ranksum` / `signrank`
  exact p, `tabulate`, `ci` / `cii` widths and `summarize` follow Stata's columns.
- `wildbootstrap`: Stata's table (one row per tested coefficient, `constraints` row), and its note when the
  repetitions are raised so that the tail counts are whole numbers.
- `sem`: Stata's header (endogenous and exogenous variables, number of obs), equation blocks, `var(e.…)` and
  `cov(…)` labels abbreviated as Stata does, and the LR test line.
- `regress`: SS and MS in Stata's %10.0g; `(sum of wgt is …)` after weighted fits; `margins` header.
- `prtesti`, `ttest` / `ttesti`: the H0, degrees-of-freedom and Ha lines at Stata's columns.
- `ci` / `cii proportions`: method label placed as Stata does; new: `cii means #exposure #events, poisson`,
  `cii variances` (with `sd`, and `bonett` with the kurtosis) and `ci variances` (chi-squared interval).
- `bitest` / `bitesti`: Stata's binomial probability table (`bitesti` printed R's layout before).

Not reproduced: iteration logs (logit, sem); `sem` standardized replay. (`tabi` follows Stata from build .133.)

## Build .130 — regression diagnostics

Source: `src/diagnostics.js` (the commands) and `src/diagnostics.mjs` (the formulas; see REGRESSION.md). After
`regress` without weights, as Stata prints them:

| Command | What it does |
|---|---|
| `estat hettest` · `estat hettest x1 x2` · `estat hettest, rhs` · `, iid` · `, fstat` · `, rhs mtest(bonf)` | Breusch–Pagan / Cook–Weisberg test: on the fitted values, the named variables or all regressors; normal (default), Koenker's N·R² or F; `mtest()` one test per variable with Bonferroni, Holm or Šidák p-values, and the simultaneous test |
| `estat szroeter x1, mtest(holm)` · `estat szroeter, rhs` | Szroeter's rank test, one row per variable |
| `estat ovtest` · `estat ovtest, rhs` | Ramsey's RESET: powers of the fitted values, or of each regressor |
| `estat imtest` · `estat imtest, white` | Cameron and Trivedi's decomposition (heteroskedasticity, skewness, kurtosis); `white` adds White's test |
| `predict cd, cooksd` · `leverage` (`hat`) · `rstandard` · `rstudent` · `dfbeta(x)` · `dfits` · `covratio` · `welsch` · `stdr` | influence statistics of each row of the estimation sample (missing elsewhere) |
| `dfbeta` · `dfbeta x1 x2, stub(db)` | one DFBETA variable per coefficient: `_dfbeta_1`, `_dfbeta_2` … |
| `linktest` | the model refitted on its prediction (`_hat`) and its square (`_hatsq`), after `regress`, `logit`, `logistic`, `probit` and `poisson`; options are passed to the fit; no variables are left in the data |
| `estimates store full` · `estimates restore full` · `estimates dir` · `estimates drop` · `estimates clear` | keep fitted models by name |
| `lrtest full` · `lrtest full reduced` · `, stats` · `, force` · `, df(#)` | the likelihood-ratio test of nested models (`.` is the current one); refused after robust standard errors and with different samples, as in Stata, unless `force` |
| `lvr2plot` · `avplot x` · `avplots` · `rvfplot` · `rvpplot x` | open Regression → 6 · Checks → Influence with that plot (the panel draws residuals against fitted values for `rvpplot`) |

As in Stata 19 (checked in its part-3 run, VALIDATION.md):
- after `linktest` the model's own results are current again;
- after robust or clustered standard errors, `estat hettest`, `szroeter` and `imtest`, `dfbeta` and `predict`'s
  influence statistics are refused with Stata's message; `estat ovtest` runs (the classical RESET);
- after `regress … [aw=w]`, `estat hettest` (normal) and `estat ovtest` run, weighted; `estat imtest`, `predict`'s
  `cooksd`, `rstudent` and the like are refused with Stata's message. Stata computes `leverage` with weights; here it is
  not available yet;
- `lrtest` names the current model by the name it was stored under, and `estimates dir` counts e(b)'s columns, base
  levels included.

After a survey regression these commands are refused with a message.

## Build .126 — boottest and wildbootstrap

Source: `src/robustness.js`, which also holds the Regression page's Robustness panel. They are the wild cluster
restricted bootstrap for a linear model (see REGRESSION.md, build .126). Both print as Stata does.

| Command | What it does |
| --- | --- |
| `boottest x1` | after `regress`: tests x1 = 0 with the model's clusters (or `cluster(var)`) |
| `boottest x1 = .5` · `boottest {x1} {x2 = .5}` | another null value · separate tests, one block each |
| `wildbootstrap regress y x1 x2 [if] [weight], cluster(c)` | Stata 18's command: one row per coefficient (or `coefficients(x1 x2)`) |

Options:
- `reps(#)`: the default is 999 for boottest and 1,000 for wildbootstrap, as in Stata.
- `seed(#)` / `rseed(#)`.
- `weighttype()` / `errorweight()`: rademacher, webb, mammen or normal.
- `level(#)`.
- `ptype(symmetric | equaltail | lower | upper)`.
- `noci`.
- `nograph`, which is accepted and changes nothing.

The behavior follows boottest:
- With Rademacher weights and 2^G ≤ reps, every sign pattern is used once, with boottest's note suggesting Webb
  weights.
- `boottest x1 x2`, without braces, would be a joint test in Stata. That is refused with the braced form to use
  instead.
- Logit and other likelihood models, two-way clustering and frequency weights are refused with a message.

The R lines use fwildclusterboot. It is archived on CRAN; install it from its GitHub or r-universe page.

Compared with boottest in Stata 19 (VALIDATION.md): with every sign pattern, t and p are equal. The confidence set can
be slightly wider in Stata. boottest's search for each bound stops once p is within 1/B of the level, and with 2^G
draws p moves in steps of that size. The calculator prints the exact points where p crosses the level.

Build .127 (found by the run in Stata 19, see VALIDATION.md):
- `boottest` after a model with a typed weight (`regress y x [aw=w], vce(cluster g)`) uses that model's weight and
  sample, like the other post-estimation commands. Before, the weight was dropped and boottest found no estimates.
- `regress …, vce(hc2)` and `vce(hc3)` print their own standard errors in Stata's layout. Before, the console showed
  the HC1 table.

Build .128: after `regress …, vce(hc2)` or `vce(hc3)`, `e(V)` (and so `test`, `lincom`, `margins`) uses those standard
errors. Before, a model refitted with another HC type kept the `vce(robust)` matrix.

## Build .124 — post-estimation, and the models Stata fits that the Regression page does not

Source: `src/console-post.js` (its block in `src/app/component.js` is refreshed by `tools/console_page.py`). Every
model the console fits leaves Stata's `e()` behind: the coefficient names (`weight`, `2.region`, `1.foreign#c.mpg`,
`c.age#c.age`, `_cons`), `e(b)`, `e(V)`, the estimation sample and the design. The commands below work on it, as in
Stata, after `regress`, `logit`, `logistic`, `probit`, `ologit`, `oprobit`, `poisson`, `nbreg` and `glm`.

| Command | What it does |
|---|---|
| `test weight foreign` · `test mpg = 2*weight` · `test (2.region=0) (3.region=0)` · `test 2.region=3.region=4.region=0` | Wald tests of linear hypotheses: F on the model's residual df after `regress` (the adjusted F after `svy:`), chi2 otherwise. Stata's algebra (parentheses, `_b[x]`, `[eq]x`), constraints that are combinations of others dropped, `accumulate`, `notest`, `test` alone to replay. |
| `testparm i.region` · `testparm i(2/4).region` · `testparm reg*` · `…, equal` | every coefficient of the terms named; names not in the model are skipped |
| `predict yhat` · `predict p, pr` · `…, xb stdp stdf residuals n ir mu` · `predict p1 p2 p3 p4` (or `predict p*`) after `ologit` / `oprobit` · `…, outcome(#)` | a new variable for every row with the predictors (or `if e(sample)`), labelled as Stata labels it; offsets included (`nooffset`); after perfect prediction, `rules` and `asif` |
| `estat ic` | N, ll(null), ll(model), df, AIC, BIC (also after `mlogit`, `mixed`) |
| `estat gof` | deviance and Pearson goodness of fit after `poisson` and `glm` |
| `margins, dydx(*)` · `dydx(x1 i.g)` | average marginal effects: the derivative for a continuous variable (its squares and interactions included), the change from the base level for a factor |
| `margins, at(age=(20(10)60))` · `at(sex=(0 1) age=40)` · `at((mean) _all)` · several `at()` | predictions with variables set, numlists, statistics; Stata's `At:` / `1._at:` legend |
| `margins sex group` · `margins sex#group` · `margins if sex==0, …` · `over()` · `predict(xb)` · `predict(outcome(3))` | several terms at once, the cells of an interaction, subgroups of the estimation sample |

All standard errors are the delta method's on the model's own `e(V)`; t on the residual df after `regress`, z otherwise.
`margins x`, `margins x, over(z)` and `margins x, atmeans` after a Regression-page model still print the page's own
margins (and draw its plot).

Models fitted in the console, each with Stata's output layout:
- `probit` (any factor-variable terms, observed-information SEs, Stata's perfect-prediction rule); `oprobit`.
- `glm` — families gaussian, binomial (`binomial n` with a variable or a number), poisson, nbinomial k, gamma,
  igaussian; links identity, log, logit, probit, cloglog, loglog, power #, reciprocal; ML (Newton, OIM) or `irls`
  (EIM); `vce(oim | robust | cluster | opg)`, `scale()`, `eform` (also on replay: `glm, eform`).
- `poisson` and `nbreg` with `exposure()` or `offset()`; `nbreg` (mean dispersion) with /lnalpha, alpha and the LR test
  of alpha = 0.
- `regress` with `noconstant`, `hascons` (Stata's "hascons false" when the regressors do not span a constant), `bn.`
  factors, and multiway clustering `vce(cluster a b …)` (Cameron–Gelbach–Miller, each component with its own
  G/(G − 1)·(N − 1)/(N − k), t and F on min(G) − 1 df) with `clustertable`.
- `logit` / `logistic` / `poisson` / `regress` with base levels other than the lowest (`ib2.`, `ib(last).`, `ibn.`),
  single levels (`2.race`), `noconstant`, offsets or multiway clustering (the rest stay on the Regression page).

Interactions in Tests-engine models: `xtreg`, `mixed`, `melogit`, `qreg`, `mlogit`, `stcox`, `streg` take `a#b`,
`a##b`, `c.age#c.age` and `2.race`; each such term is a derived column named as Stata names it (and an `I(…)` term in
the R code). Checked against the Stata manuals and against R (`tests/post-estimation.test.mjs`,
`tests/r/post-estimation-reference.R`); see VALIDATION.md.
