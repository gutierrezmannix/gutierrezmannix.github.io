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

**Year and its square, and other predictors that nearly repeat each other**

COLLIN

**New**

- `xtreg, fe absorb(year)` (also several variables), `xtreg, fe vce(hc2)`, `xtreg, mle` and `xtlogit`, `xtprobit`, `xtpoisson` with `iweights`.
- `contrast` with its operators (`r.` `a.` `g.` `h.` `p.` …, `@`, `|`, custom contrasts), `estimates replay`, `iis` and `tis`.
- `xtgls, corr(ar1)` with countries of different lengths, `panels(correlated)` with more countries than years, `igls` with `corr()`; `xtpcse` with
  `aweights`, and `detail`.
- `mlogit` with two outcomes left by an `if`.

**The random-effects logit and probit now give Stata's digits.** The console takes the same road to the maximum: the same start, the
same steps, the same moment at which the integration points stop moving. The 6th and 7th digits differed before.

**Slips of Stata that the console repeats, and says so under the table**

- `xtreg, cre`: the correlation in the header leaves out γ; the note gives the one of the manual's formula. This is the number that could not
  be explained in build .155.
- `xtpoisson` (its default, gamma effects) with `vce(robust)`: Stata counts one of the scores once per year instead of once per country, so some
  errors are several times too large. Use `normal` or `fe` with `vce(robust)`.
- `xtreg, fe absorb()`: the F test of the country effects leaves the absorbed variables out of one of its two models.
- `xtpcse` with weights and an `if`: the R-squared.

**Lines and names:** `estimates table` and `dir`, `estat wcorrelation`, `xtdescribe` with few countries or years, `xtsum` alone, `hausman`'s names, long
value labels (split at `#`), notes about empty cells, labels of predictions, `ereturn list` and `return list` of every panel command.

