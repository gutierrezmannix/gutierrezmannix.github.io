# Build .156, review of part D (replaces what part D's draft says on the same points)

## Collinearity (instead of the first point of part D)
- `logit`, `probit`, `poisson`, `nbreg`, `glm`, `ologit`, `oprobit`, `mlogit`, `stcox`, `streg`, `mixed`, `melogit`, `mepoisson`, `menbreg`, `clogit`, `xtreg` (`re`, `be`, `mle`, `cre`,
  `pa`), `xtlogit`, `xtprobit`, `xtpoisson`, `xtgee`, and now `svy: logit`, `svy: poisson` and `svy: ologit`, leave out a predictor that nearly repeats the ones before it, as Stata does.
  A calendar year and its square over 1996-2020 lose the square. `regress`, `areg`, `anova`, `xtreg, fe`, `xtpcse`, `xtgls`, `qreg` and `newey` keep both.
- **What is known.** The Stata 19 run shows one such case (the square of the year, in `logit`, `probit`, `nbreg`, `xtreg re`, `xtreg mle` and `xtlogit`). Two rules explain it: less than 1e-5 of the
  *variance* is left, or less than 1e-9 of the *sum of squares* (the tolerance StataCorp once gave for its matrix inversion: W. Gould, Statalist, 9 July 2003). The console leaves a term out
  only where both rules say so. Part 7 of the check pack decides between them.
- **What it means in practice:**

  | terms | what is left of the variance | the console |
  |---|---|---|
  | year and its square, up to about 40 years | up to 7e-6 | leaves the square out |
  | the same over 50, 75 or 120 years | 1.1e-5, 2.4e-5, 6e-5 | keeps it, with a line: Stata may leave it out |
  | `i.treated##c.year`, 10 to 45 years | 2.5e-6 to 5e-5 | keeps it, with the same line |
  | age, a 0-100 thermometer, income, population, ln(income), ln(population), each with its square | 3e-3 to 1e-1 | keeps it, no line |

- The line says what to type: `generate t = year - 2008`, and use `t` in place of `year`. A square made by hand (`year2`) is recognized.
- The Regression page and the pages of the Tests menu keep the term; their Stata code says in a comment that Stata leaves it out, or may do so.

## Other additions
- `margins i(2/4).x`, `margins 2.x`, `pwcompare i(2/5).x`: chosen levels only. `pwcompare …, or` (also `irr`, `rrr`, `hr`, `eform`).
- `regress y 1b.x 2.x 3.x` is `regress y i.x`; levels typed one by one stand in one block of the table.
- `contrast i(2/4).x` is refused, with `contrast r(2 3 4).x` as the way to choose levels. Under `(not testable)` a line names `emptycells(reweight)`.
- `estimates table, varlabel`: the first column is as wide as the labels, and `_cons` is `Constant`. A column is never narrower than its longest number.
- `Root MSE` has at most 5 decimals (`.00616`), as in [R] estimates replay.

## Not settled by any output
- `estimates table`: the width of the first column with `varlabel` beyond the manual's one example; the column width with formats narrower than their numbers (one example too).
- `svy: logit` with a term left out: whether Stata prints the note, and where.
