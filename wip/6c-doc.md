# Part 6c: limited outcomes and population-averaged models (for CONSOLE.md, VALIDATION.md, CONSOLE-COVERAGE.md)

## What now follows Stata 19

- **`xtgee`, and every `, pa` model, with `corr(ar1)`: the correlation is estimated as Stata does it.** It is the average product of
  neighbouring residuals (over the `n - 1` pairs of each panel) divided by their average square. The formula printed in the manual
  divides each panel's sum by `n` instead, and the calculator followed the manual. Coefficients could be off by a few percent of
  their size, or more when they are close to 0. All six AR(1) models of the run now agree at full precision.
- **`corr(unstructured)` when the estimated matrix is not a proper correlation matrix.** Stata keeps every correlation between -1 and 1,
  goes on with a generalized inverse, and after 100 iterations prints the table and stops with `convergence not achieved`, r(430).
  The console refused such a model without showing anything. `iterate(#)` that is too small ends the same way. The matrix has a row
  for every time in the data, also those an `if` leaves out.
- **`xtlogit, re`, `xtprobit, re` and `xtpoisson`, `re` (gamma) and `normal`, agree with Stata to 9 digits or more.** The console now takes
  the same road to the maximum: the same start, the same length of each step, the same moment at which the integration points stop
  moving, the same step where the likelihood is not concave, the same rule to stop. `xtlogit, fe`, `clogit` and `xtpoisson, fe` do so
  too. `e(ic)`, the number of iterations, is listed.
- **`predict, pr` and `margins` after `xtlogit, re` and `xtprobit, re`** use the integration points of the model, and `predict` says so:
  `(using 12 quadrature points)`. They used the exact integral. With a large panel effect the two differ in the 3rd or 4th digit
  (`margins, dydx(age)` in the union example: .0014891, it was .0014918). The R code beside `predict` does the same.
- **Robust errors of `xtpoisson`.** With `fe`, Stata leaves out the correction G/(G - 1); `clogit` and `xtlogit, re` have it.
- **`xtpoisson` with its default (gamma) effect and `vce(robust)`: Stata's own robust errors are odd, and are reproduced.** It counts
  the score of ln(alpha), one number per panel, once for every observation, which here makes the standard error of ln(alpha) 20
  times larger and that of one coefficient 3 times. Its model test in the header also includes the constant and ln(alpha) (164.11 with
  2 degrees of freedom, where `test democ lgdp` gives 6.17). The R code logged beside the model says so. `xtpoisson, normal
  vce(robust)` and `xtpoisson, fe vce(robust)` have the usual ones: better choices for students.
- **`iweights` that are constant within the panels** work in `xtlogit`, `xtprobit` and `xtpoisson`, `re` and `fe` (they were refused).
- **Smaller things:** `estat wcorrelation` has Stata's layout; `compact` says `autocorrelation` after `ar1`; the notes of `corr(ar1)` and of
  `xtpoisson, fe` (`dropped because of …`); a predictor that never changes is dropped from `xtpoisson, fe` for good, so `margins` works
  after it; `xtpoisson` notes an outcome that is no count; `clogit` counts frequency weights in its note; `e(g_avg)` of `xtgee` is
  weighted; labels of predictions; `(Std. err. adjusted for clustering on id)` after `clogit, vce(robust)`, which stays `robust` in
  `e(vce)`; `ereturn list` has Stata's names after all these models.

## What stays different, and why (known-differences.json, part6)

- **`xtlogit, re vce(robust)`** (S6-logit-re 18): the standard error of ln(sigma2_u) differs by 2 in a million; Stata computes those scores
  by numerical derivatives.
- **`xtgee, corr(unstructured)` that never settles** (S6-gee2 6): one correlation in the 7th digit after 100 iterations.
- `ereturn list`: e(chi2) of the gamma model with robust errors in the 7th digit (S6-poisson 16); others in the 11th to 13th digit
  (S6-logit-re 17, S6-gee2 13).

## No longer true in CONSOLE.md, build .155

- "Differences from Stata that remain": the point on `xtlogit, re` and `xtprobit, re` in the 6th or 7th digit goes away.
- "Not available": "weights with … the random-effects logit, probit and Poisson" becomes: they take importance weights
  (`iweights`) only, as in Stata; with them `vce(robust)` is not available.
- "`vce(robust)` clusters on the panels in all of these models": still true; add the two remarks on `xtpoisson`.
- "the maximum-likelihood models to 3 to 6 digits (R stops elsewhere)": still true for the R code.

## No longer true in VALIDATION.md

- "In the union example of `xtlogit` and `xtprobit` Stata's coefficients are off the maximum in the 6th or 7th digit … the cases hold the
  converged values": the three cases (XT-xtlogit-1, XT-xtprobit-1, XT-xtlogitpost-1) now hold only the manual's numbers, and the
  calculator prints them; the converged values are in their notes.
- Population-averaged models with `corr(ar1)` were checked against R with the manual's formula; they are now checked with the rule the run
  showed (`tests/panel-c.test.mjs`, `tests/part6-6c.test.mjs`).

## How Stata maximizes (found here; `xlMax` in src/console-xtl.js)

1. A full Newton step. If the log likelihood rises, longer ones: 1.125, 1.375, 1.875, 2.875 … times the step, as long as each does better
   than the one before. If the full step does not help: halves, 13 at most (the last is then taken), and the log says `(backed up)`.
2. It stops when g'(-H)⁻¹g < 1e-5 and either the log likelihood changes by less than 1e-7 or no coefficient by more than 1e-6
   (relative differences).
3. Random effects: it starts at the pooled coefficients and sigma2_u = tau/(1 - tau), with tau = .1, .2 … as long as the likelihood
   (nonadaptive quadrature) grows, .8 at most, and goes back one: .7 also when it grew all the way to .8. The points move at every
   evaluation until the log likelihood changes by less than 1e-6 of itself from one iteration to the next, and then stay.
4. `xtpoisson, fe` starts at 0; `clogit` and `xtlogit, fe` at `logit` without the groups; `xtpoisson` (gamma) at `poisson` with ln(alpha) = 0.
5. Where the log likelihood is not concave (the log says so): Newton's step along the eigenvectors of -H with positive eigenvalues, and
   along the others steepest ascent, as far as g'step is 0.0025 of the log likelihood.

The same rules may explain other differences of the kind "Stata stops a little early" (`logit`, `nbreg`, `glm`, `xtreg, mle` in
known-differences.json): not tried here.
