# Build .156, part D: rules shared by all models

## What follows Stata 19 now
- **Collinearity.** `logit`, `logistic`, `probit`, `poisson`, `nbreg`, `tnbreg`, `tpoisson`, `glm`, `ologit`, `oprobit`, `mlogit`, `stcox`, `streg`, `mixed`,
  `melogit`, `mepoisson`, `menbreg`, `clogit`, `xtreg` (`re`, `be`, `mle`, `cre`, `pa`), `xtlogit`, `xtprobit`, `xtpoisson` and `xtgee` first run Stata's
  `_rmcoll`: a predictor with less than 1e-5 of its variance left once the ones before it are taken out leaves the model, with Stata's note and a row
  `0  (omitted)`. A calendar year and its square (2.6e-6 left) lose the square. A line of the calculator's own says how to keep it: centre the year.
  `regress`, `areg`, `anova`, `xtreg, fe`, `xtpcse`, `xtgls`, `qreg`, `newey` and `prais` keep both terms, as before. Before, every command kept both.
  With `noconstant` the predictors are not centred. The Regression page keeps the term and says, in its Stata code and under its Stata table, that Stata's
  `logit`, `ologit` or `poisson` leaves it out.
- **Long value labels.** The label column is never wider than 13. The levels of an interaction stand on one line when they fit; else each takes a line of
  its own (`Republican.. #|`, then `College de..  |`). The same in `margins` and in `estimates table`, which prints the name of the term again over each such
  pair. Numbers of an interaction stand in line (` 2  6`, ` 2 12`). Before, the column grew to 44 characters.
- **Empty cells.** `note: 3.regime#1.colony identifies no observations in the sample.` before the table, `0  (empty)` in it, `(empty)` in `estimates table`.
- **`margins`** calls a prediction not estimable by the relative difference of [R] margins (1e-5), not an absolute one.
- **`i(2/3).x`** and `i(2 3).x` are the levels 2 and 3 with the lowest typed level as the base (one column, `3.x`). Before, both levels were columns.
  `2.x` and `i2.x` are one column, as before. `a##b##c` is in Stata's order: a b a#b c a#c b#c a#b#c.
- **`contrast`** (new): joint tests of `a`, `a#b`, `a##b`, `a@b`, `a|b`, `a#c.x`; the operators `r. rb#. a. ar. g. gw. h. hw. j. jw. p. pw. q. qw.`, also for some
  levels (`p(2 3).a`); a contrast of one's own, `{a -1 .5 .5}`; options `effects`, `cieffects`, `pveffects`, `noeffects`, `nowald`, `mcompare()`,
  `asobserved`, `emptycells(reweight)`, `overall`, `noatlevels`, `lincom`, `sort`, `level()`, `df()`, `or`, `irr`, `eform`. Layout and numbers were checked on the outputs
  of [R] contrast (examples with one and two factors, empty cells, unequal frequencies, nesting, after `logistic`) and against R's `emmeans`.
- **Several cluster variables:** when the matrix has a negative eigenvalue Stata's note is printed and the part with the positive ones is kept.
- `mlogit` runs with two outcomes; its steps are halved when the likelihood falls. `regress y, vce(robust)` prints `F(0, .) = 0.00`. `sdtest a == b` has the head
  `Variable`. `return list` after `xtset`: `r(unit1) : "."` and no `r(unit)` when the time variable has no date format. The line `(Std. err. adjusted for …)`
  ends where a table wider than 78 ends.

## What stays different, and why
- `S6-year2:9`: two-way clusters with a year and its square. The positive part of the matrix is lost in rounding; Stata prints that rounding as standard errors, the
  calculator prints 0 and says so.
- `S6-154-mixed:0`: a variance that goes to 0. Stata stops at 4.76e-06, the calculator at 0.
- `S6-154-mixed:1, 3, 4`, `S6-year2:6, 10`, `R-hausman-2:4, 5`: Stata stops a little before the maximum (6th to 7th digit); R gives the calculator's numbers.

## Not settled by the run
- The threshold 1e-5 lies between 2.6e-6 (omitted) and 9.3e-4 (kept). Whether `qreg` uses the same rule is not known; it keeps the term here.
- `contrast`: another term as the denominator (`/`), equations (`_eqns`, `equation()`), `svy` and `post` are refused by name. A term with an empty cell reads
  `(not testable)`; for `a#b` itself this is inferred from the manual's example for `a`.

## No longer true in CONSOLE.md, build .155
- `contrast` as a command that is not available (with the hint to use `testparm`, `margins` and `pwcompare`).
- `i(2 3).x` and `i(2/3).x` as `2.x 3.x`.
- The label column as wide as the longest interaction (build .154).
- `mlogit` needs three outcomes in the console (the Tests page still does).
