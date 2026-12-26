# For CONSOLE.md and VALIDATION.md: describing panels, xtpcse, xtgls (part 6 of the Stata 19 run)

## What now follows Stata, and what was wrong before (build .155)

**Numbers that were wrong**

- **`xtpcse, correlation(ar1)` with years missing inside a country**: the common rho is the average of the countries' own values, and each
  country counts as many times as it has pairs of consecutive years. The console counted all its years less one, gaps or not. In the run rho was
  .5937 and is .5916; coefficients and standard errors moved in the 3rd or 4th digit. Without gaps nothing changes. With `np1` the weight is the
  pairs plus 1.
- **`xtgls` stops at 300 steps**, as Stata 19 does, and says `convergence not achieved` (the console went on to 16,000, the limit when the manual's
  example was made). `iterate(16000)` gives the manual's numbers.
- **The model test and `testparm` when the variance matrix has low rank** (`xtpcse … i.year` with the same years in every country): the
  coefficient with the largest variance left enters first, then the next, until nothing is left. The console went through them in the
  order of the model, so the chi2 was another number (307.71 for Stata's 201.72) and other constraints were dropped. The rule holds after every model:
  for `test`, `testparm` and the model test. With a variance matrix of full rank nothing changes.
- **`estat ic` and `estimates stats` after `xtgls, igls`** count the estimated variances as parameters (Stata stores this as `e(df_ic)`).
- `e(df)` after `xtpcse` is the degrees of freedom of the chi2; `e(df_pear)` after `xtgls` counts variances and autocorrelations; `e(rank)` is the
  rank of the variance matrix; `e(N_miss)` is the rows of the data that the model does not use.

**Now available**

- `xtgls, corr(ar1)` with countries of different lengths: the common rho weighs each country by its years.
- `xtgls, panels(correlated)` with more countries than years: Stata's generalized inverse, with Stata's two notes under the table. It comes to
  fitting the model on as many countries as there are years, the ones with the largest variance left, so a line of our own points to `xtpcse`.
  The same inverse is used when the matrix is singular for another reason (year dummies, for example), where the console used to refuse.
- `xtgls, igls` with `corr(ar1)` or `corr(psar1)`: rho is computed once, from the first least-squares fit, and does not change with the iterations.
- `xtpcse` with `[aw = w]`, w the same in every year of a country: the rows are multiplied by the square root of the weight.
- `xtpcse, detail` lists the rows that come after a gap.
- `xtgls` with `panels(iid)` prints the log likelihood.
- `xtdescribe, patterns(0)`.

**Lines that differed**

- `xtdescribe`: always the first, the second and the last value (`1, 2, ..., 2`; with one country `3, ., ..., 3`); the pattern column is at least as wide as
  its heading; a line under the compressed table; `width()` is a wish, not a limit (25 years with `width(20)` stay 25 columns). `return list` has the summary of T_i.
- `xtsum` alone lists the text variables too, with N = 0. `return list` in Stata's order; the means are right to the last digit.
- `xttrans` prints the codes of a labelled variable, not its labels (`xttab` prints the labels).
- `margins` after `xtpcse` and `xtgls` says `Fitted values, predict()`.
- `ereturn list` after both: Stata's names, values and order.
- The average number of periods per country has 7 digits in the head of `xtgls` (24.21429) and 8 in that of `xtpcse` (24.214286), as in Stata.
- The R code in the log of `xtpcse` with weights and of `xtgls, panels(correlated)` with more countries than years gives the console's numbers (run in R 4.3).
- No `+` in the line above the rhos of `correlation(psar1)`.
- `xtgls, corr()` with gaps is refused in Stata's words. Return codes: 199 for weights that change within a country, 459 for gaps in `xtgls` and for `xtpcse` when no year is common to all.

## What stays different, and why

- `xtpcse` with year, its square and a constant (S6-year2 step 11): the standard errors of those three differ in the 5th digit. This is rounding in Stata; R,
  with the year centred, gives the console's.
- `ereturn list` shows 16 digits, and e(chi2), e(rss), e(mss) and e(ll) differ from the 13th on (rounding).
- **Two slips of Stata are copied on purpose**, because the console prints what Stata prints. Both appear only with an `if`:
  (1) with weights, the R-squared of `xtpcse` uses the mean weight of the whole data, so it can be far from the usual one, and by its formula even above 1. Without an `if` it is
  the usual weighted R-squared. When the two differ, a line of our own under the table gives the usual one; `keep if …` before the command gives it too. (2) `e(n_sigma)` counts the rows of the whole data.

## Not available, refused by name

`matrix list e(beta)` after `xtpcse`; `xtpcse` with weights and `correlation()`, `xtpcse` with iweights, `xtgls` with weights, `xtgls, panels(correlated) igls` with more countries than years.

## Guesses that no Stata output confirms yet

`np1` with gaps (pairs plus 1); when `xtdescribe` puts two periods in a column (periods divided by the width, rounded); how `iterate(#)` counts (300 lets 299 steps show); `e(corr)`
without autocorrelation ("independent") and with `psar1`; `margins, predict(xb)` after `xtpcse` ("Linear prediction"); `estat ic` with `e(df_ic)`; `xtgls, panels(correlated)` with a singular matrix and fewer countries than years (`i.year` in the model).

## In the text of CONSOLE.md, build .155, no longer true

- "Not available": "weights with … `xtpcse`" (aweights work without `correlation()`), and "`xtgls, corr(ar1)` with countries of different lengths" (works).

## For VALIDATION.md

- Part 6: every number of `xtsum`, `xttab`, `xttrans`, `xtdescribe`, `xtpcse` and `xtgls` agrees with the run to the last printed digit, and e(b) and the standard errors to 1e-11,
  but for the steps named under "What stays different". The rules were found from the values Stata stored at full precision and then written out in R on other data
  (`tests/part6-6b.test.mjs`).
- Tests corrected because the run contradicts them: `tests/panel-b.test.mjs` (rho with gaps, compressed patterns, refusals that are gone) and
  the case `XT-xtgls-3`, which now holds what Stata 19 prints (it stops at 300 steps). The manual's converged numbers are a new case,
  `XT-xtgls-3b`, with `iterate(16000)`: one worked example more in the count of validation cases.

