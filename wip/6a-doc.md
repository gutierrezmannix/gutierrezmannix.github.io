# Build .156, part 6a: `xtreg` and what follows it, `hausman`, `margins`, stored models

## What now follows Stata 19 (each rule confirmed on the run of part 6)

**`xtreg`**

- **`fe absorb(year)`** runs (also with several variables, weights, `vce(robust)`, `vce(cluster v)`, `nosigmau`, `nouitest`; `halperin` and
  `cimmino` are accepted and give the same estimates). It prints Stata's table of absorbed variables; the iteration log is not printed.
  `predict` has `u`, `e`, `ue`, `xbu`, `d` and `xbd` after it. Coefficients and standard errors agree with Stata to 1e-15, and with
  `fixest::feols(y ~ x | id + year)` in R.
  - Stata's own F test under that table compares with a regression that leaves out the *absorbed* variables too, though it has only
    the degrees of freedom of the panels. The console prints Stata's number, and under it the test that keeps them in both models
    (S6-dkraay:4: 35.56 in Stata; 32.12 with the years in both, as R's `anova()` gives).
- **`fe vce(hc2)`** runs: clustered on the panels, or on a variable that holds them.
- **`re sa`** with panels of different lengths: Stata regresses the panel means *without* weights and weighs only the squared residuals by
  T. The console weighed the regression too, as R's `plm` does. The logged R code now gives Stata's numbers; `plm`'s own differ a little.
- **Weights with `fe`**: R² overall and corr(u_i, Xb) are computed without the weights.
- **`mle [iw=]`**: the number of observations is the number of rows, not the sum of the weights (`estat ic` uses it).
- **`mle` when sigma_u is 0**: its standard error is printed (the curvature of the likelihood at 0), `rho` is `0 (omitted)`, and
  `estat ic` counts sigma_u as a parameter.
- **Few clusters** (`fe`, `re` and `cre`): the model test needs only as many clusters less 1 as there are slopes. With 4 clusters and 3 slopes
  Stata prints F(3, 3) and Wald chi2(3); the console printed a dot. `regress` counts the constant too and keeps its dot.
- **`cre`**: corr(xit_vars*b, xt_means*γ) in the header is the correlation of x_it b with the plain *sum* of the panel means of all
  the predictors; γ is left out. The console prints Stata's number (.3941 in the manual's example, .5474 in the Stata News one), and
  under the table the value by the manual's own formula (.3502 and .4569).
- **One panel**: no line of corr(u_i, Xb), no sigma_u and no rho, as in Stata. An R² that does not exist leaves its place empty.
- **No predictors**: `xtreg y, fe` prints the R² between that Stata prints (it is rounding error, and comes out the same).
- **`re` when the predictions are constant but for rounding**: the three R² are 0.0000.
- **`theta`** with panels of equal length: Stata's layout.
- **`vce(dkraay 3)`, `vce(dkraay)`, `vce(cluster id year)`, `i(textvar)`**: refused in Stata's words.
- **`predict r, residuals` after `fe`** is accepted, as in Stata 19. It is taken to be y - xb (option `ue`), and the console says so: see "ask".
- **`predict u` after `mle`** is the plain mean of the panel's residuals. The console shrank it, as after `re`.
- **`ereturn list`**: `e(rc)`, `e(estat_cmd)`, `e(predict)`, `e(marginsnotok)`, `e(marginsok)`, `e(kabsorb)` and `e(theta)`, with the macros in Stata's order.

**`margins`**

- z, never t, after every `xtreg` (`fe` and `be` used t). `lincom` and `test` keep t and F.
- The slope of a predictor the model left out is `0  (omitted)`, not `(not estimable)`.
- After `xtpoisson, fe`, `xtlogit, fe` and `clogit` a predictor left out stays at its mean, so a plain `margins` has a value; `at(x = 1)` has none.
- `dydx(x L.x)` prints the lags under the name of the variable.

**`hausman`**: `.` is called by the name the active model is stored under; "obtained from xtlogit", not `clogit`; the note on the rank wraps as in Stata.

**Stored models**

- `estimates replay [names]` runs.
- `estimates dir` lists the models in the order they were stored, and wraps long titles.
- `estimates table`: columns as wide as the formats need, names centred as in Stata, `stats()` in the format of `b()`, `1.colony` for a lone level, lags under their variable.

**Others**

- `iis` and `tis` still run in Stata 19, and run here: alone they say what is set, with a variable they set it without output.
- `xtreg …, i(v)` with another variable than the one `xtset` declared prints Stata's warning first.
- `return list` after `xtset`: `r(unit1)` is `.` for periods without a unit, and there is no `r(unit)`.

## What stays different, and why (known-differences.json, part6)

- Standard errors of `xtreg, mle` can differ in the 4th or 5th digit (S6-other:6 and 12, S6-zero:6). The coefficients agree to 1e-8. The pattern
  is that of an information matrix taken one Newton step before the maximum: where Stata's coefficients agree to 1e-15, so do its
  errors. R's numbers at the maximum are the console's.
- `xtreg, be` with an outcome that has no variation between the panels (S6-zero:8): all numbers are rounding errors of 1e-16.
- S6-fe:22, S6-re:12 and S6-hausman:6: the 13th to 16th digit of a stored number.

## In CONSOLE.md, build .155, no longer true

- "`corr(xit_vars*b, xt_means*γ)`, follows the formula in the manual … .3502 … where Stata prints .3941": it is Stata's number now, with the formula's in the note.
- "Not available … `vce(dkraay)`; `absorb()` in `xtreg` (use `areg` or `fe`)": `absorb()` runs; `vce(dkraay)` is StataNow's and Stata 19 refuses it too.
- "The random-effects page logged … code … now gives them": with panels of different lengths the page's numbers are `plm`'s, and Stata's `sa` differs a
  little from them (4th to 6th digit). The logged code says so.
- The table of build .155: add `absorb()`, `vce(hc2)`; `estimates replay`.

## In VALIDATION.md, build .155, no longer true

- The exception for corr() after `xtreg, cre` (about 20 million readings …): solved; the `open` list of `known-differences.json` is gone.
- "Panel: `xtreg` with `absorb()` and with Driscoll–Kraay standard errors" under what is not available: `absorb()` runs. XT-xtreg-9 is no longer a gap (only what does not depend on its random draws is compared).

## Tests corrected because the run contradicts them

- panel-a: `re sa` (it held `plm`'s numbers), `u` after `mle` (it held `lme4`'s shrunken effects), margins after `fe` (t), hausman after `re sa`,
  `predict, residuals` and `absorb()` (were refused), one panel, `xtreg y, fe`, sigma_u = 0, `e(rc)`.
- panel-c: `margins` after `xtlogit, fe` with an omitted predictor. panel-review-ra and -rc: the random-effects page, `estimates replay`, `iis`, `predict, residuals`.
Shell cwd was reset to /home/user/Documentaries