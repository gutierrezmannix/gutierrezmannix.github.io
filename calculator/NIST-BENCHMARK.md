# NIST accuracy benchmark — build .121

The U.S. National Institute of Standards and Technology publishes the **Statistical Reference Datasets (StRD)**. These
are datasets with results certified to 15 significant digits, designed to test the numerical accuracy of
statistical software. Some are deliberately hard: very large values with tiny differences, or nearly collinear
predictors. Accuracy reviews of statistical packages are based on them.

Each result is scored as the **LRE**: the number of correct significant digits compared with NIST's certified value.
The maximum is 15; about 9 or more is considered good on the hard datasets. The calculator was scored through the
functions the pages use:
- Descriptives: `descNum`.
- Time series: `tsAnalyze`.
- One-way ANOVA (two-variable page): `groupsOf` + `anova`.
- Regression page: `regress`.
- Tests ▾ engine: `factorial`.

R 4.3 was scored on the same data and the same quantities (`mean`, `sd`, `acf`, `lm`, `anova`) for comparison.

## Results (correct digits; higher is better)

### Summary statistics (9 datasets)

| Dataset | n | Mean (GM26 / R) | SD (GM26 / R) | Lag-1 autocorrelation (GM26 / R) |
|---|---|---|---|---|
| PiDigits | 5000 | 15 / 15 | 14.9 / 15 | 13.0 / 13.0 |
| Lottery | 218 | 15 / 15 | 15 / 15 | 15 / 15 |
| Lew | 200 | 15 / 15 | 15 / 15 | 15 / 15 |
| Mavro | 50 | 15 / 15 | 13.1 / 13.1 | 13.7 / 13.8 |
| Michelso | 100 | 15 / 15 | 13.8 / 13.8 | 13.4 / 13.4 |
| NumAcc1 | 3 | 15 / 15 | 15 / 15 | — / 15 (3 points are too few for the time-series page) |
| NumAcc2 | 1001 | 15 / 15 | 14.1 / 15 | 14.4 / 14.4 |
| NumAcc3 | 1001 | 15 / 15 | 9.5 / 9.5 | 14.3 / 14.3 |
| NumAcc4 | 1001 | 15 / 15 | 8.3 / 8.3 | 14.5 / 14.5 |

### One-way ANOVA (11 datasets)

| Dataset | n | Between SS (GM26 / R) | Within SS | F | R² |
|---|---|---|---|---|---|
| SiRstv | 25 | 13.4 / 12.7 | 13.1 / 12.9 | 12.9 / 13.3 | 13.1 / 13.4 |
| SmLs01 | 189 | 15 / 15 | 15 / 15 | 14.9 / 15 | 15 / 15 |
| SmLs02 | 1809 | 15 / 14.3 | 15 / 15 | 14.9 / 14.2 | 15 / 14.5 |
| SmLs03 | 18009 | 15 / 13.4 | 13.7 / 15 | 13.7 / 13.3 | 14.0 / 13.6 |
| AtmWtAg | 48 | 11.0 / 9.6 | 10.9 / 11.1 | 11.7 / 9.7 | 11.8 / 9.8 |
| SmLs04 | 189 | 9.3 / 10.1 | 10.3 / 10.3 | 9.3 / 10.4 | 9.6 / 10.7 |
| SmLs05 | 1809 | 9.3 / 9.9 | 10.3 / 10.3 | 9.3 / 10.2 | 9.6 / 10.5 |
| SmLs06 | 18009 | 9.3 / 9.9 | 10.3 / 10.3 | 9.3 / 10.2 | 9.6 / 10.5 |
| SmLs07 | 189 | 3.3 / 4.0 | 4.3 / 4.2 | 3.3 / 4.6 | 3.6 / 4.9 |
| SmLs08 | 1809 | 3.3 / 3.9 | 4.3 / 2.7 | 3.3 / 2.7 | 3.5 / 3.0 |
| SmLs09 | 18009 | 3.3 / 3.0 | 4.3 / **0.0** | 3.3 / **0.2** | 3.5 / **0.3** |

SmLs04–09 add a constant of 1,000,000 (04–06) or 1,000,000,000,000 (07–09) to every value, while the differences are
about 0.1. A double-precision number cannot even store 1000000000000.4 to better than about 4 digits of that 0.1, so
about 3–4 digits is the ceiling for any program that reads the data as ordinary numbers. The calculator reaches that
ceiling on all three; R loses everything on SmLs09.

The Tests ▾ engine (`factorial`) scores like R (it follows R's `lm`): 0–4 digits on SmLs07–09 and 10–15 elsewhere.

### Linear regression (11 datasets)

| Dataset | Model | Coefficients (GM26 / R) | SEs (GM26 / R) | Residual SD | R² |
|---|---|---|---|---|---|
| Norris | linear | 12.3 / 12.5 | 13.8 / 14.0 | 13.9 / 14.1 | 15 / 15 |
| Pontius | quadratic | 12.4 / 12.7 | 13.1 / 13.2 | 13.1 / 13.2 | 15 / 15 |
| Wampler1 | degree 5 | 10.1 / 9.8 | 9.8 / 10.0 | 9.8 / 10.0 | 15 / 15 |
| Wampler2 | degree 5 | 13.8 / 13.6 | 14.4 / 14.7 | 14.4 / 14.7 | 15 / 15 |
| Wampler3 | degree 5 | 10.1 / 9.3 | 13.7 / 13.6 | 14.6 / 14.8 | 15 / 15 |
| Wampler4 | degree 5 | 8.7 / 7.5 | 13.6 / 13.6 | 14.8 / 14.8 | 15 / 15 |
| Wampler5 | degree 5 | 6.7 / 5.5 | 13.6 / 13.6 | 14.8 / 14.8 | 13.2 / 14.8 |
| Longley | 6 predictors | 14.1 / 13.0 | 12.7 / 14.1 | 12.7 / 14.3 | 14.7 / 15 |
| Filip | degree 10 | dropped x¹⁰ / dropped x¹⁰ | — | — | — |
| NoInt1, NoInt2 | no constant | not offered | — | — | — |

The ANOVA tables of the regressions (regression and residual sums of squares, F) score 12–15 digits. On Wampler1–2,
where the fit is exact, F is correctly infinite.

## What the benchmark found

- **Overall:** the calculator is at the level of R on every dataset, and ahead of it on several:
  - AtmWtAg;
  - SmLs08–09;
  - the Wampler coefficients.
- **Fixed in this build:** the time-series lag-1 autocorrelation lost digits when the data have a large level
  (NumAcc3–4: 11.2 and 9.0 digits). It now takes the mean from offsets to the first value and scores 14.3–14.5,
  like R.
- **Still open:**
  1. **Regression without a constant** (Stata `noconstant`) is not offered, so NoInt1/NoInt2 can't be run on the
     Regression page. The Tests ▾ engine's `lm` gets them to 14.7–15 digits.
  2. **Filip** (degree-10 polynomial, condition number about 10¹⁵): the calculator, like R, declares x¹⁰ collinear
     and drops it. Solving it needs a more careful method (orthogonal polynomials or extended precision).
  3. ~~SD on NumAcc3–4~~ (build .122: not a weakness): 9.5 and 8.3 digits, the same as R, are the ceiling. The SD
     computed in exact arithmetic from the values as a computer stores them (10000000.2 cannot be stored exactly) scores
     9.46 and 8.25 digits. No method that reads the data as ordinary numbers can do better.
- Not covered: NIST's nonlinear regression datasets. The calculator has no general nonlinear least-squares page.

## Running it

- `node --test calculator/tests/nist.test.mjs`: 28 tests. Each result must keep at least the digits reached in
  this build, so a change that loses accuracy fails.
- `Rscript calculator/tests/r/nist-reference.R calculator/tests/data/nist`: R's scores on the same data.
- The datasets are in `tests/data/nist`, from https://www.itl.nist.gov/div898/strd/ (U.S. government work, public
  domain).
