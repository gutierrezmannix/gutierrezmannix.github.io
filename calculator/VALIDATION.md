# How the calculator's numbers are checked — build .122

A statistics program is trustworthy when its results match answers fixed in advance by someone else. The calculator
is checked against four kinds of outside answers. Each check runs automatically with the tests, so a change that
breaks a result is caught before it is published.

| Check | What it compares with | Covers | Result |
|---|---|---|---|
| 1. Distributions | 1,227 values computed to 40+ digits (mpmath) | every p-value, critical value and confidence interval | 10.5–15 correct digits |
| 2. NIST StRD | values certified to 15 digits by the U.S. National Institute of Standards and Technology | descriptives, ANOVA, linear regression | at the level of R, ahead on several datasets |
| 3. Stata manuals | the numbers printed in the worked examples of the Stata 19 manuals, run with the same commands on the same data | tests, regression models, mixed, panel, survival, survey | STATA_SUMMARY |
| 4. SEM | Stata's [SEM] examples, lavaan's tutorial models, NIST regressions fitted as path models | the SEM page | SEM_SUMMARY |

Beyond these, every analysis is compared with R as it is built (tests/engine, tests/r): 510 engine cases are rerun
against R's own output.

## 1. Distributions: p-values and critical values

Every p-value goes through a few functions: the normal, t, chi-square and F tails, and the t critical value used for
confidence intervals. The Tests ▾ menu has its own set (a port of R's), which also has the binomial, Poisson and
hypergeometric used by exact tests. Each was scored on 1,227 points against references computed with mpmath in
50-digit arithmetic. The points include extreme cases on purpose: 1 to 1,000,000 degrees of freedom and p-values down
to 10⁻³⁰⁰.

The score is the number of correct significant digits (15 is the most a computer number holds). Stata prints p-values
to 3–4 decimals and estimates to about 7 digits, so 9 or more correct digits is already more than any printed result
needs.

| Function | Build .121 (worst / median) | Build .122 | R 4.3 |
|---|---|---|---|
| normal p (pZ, pnorm) | 15 / 15 | 15 / 15 | 15 / 15 |
| t p (pT) | 8.0 / 13.1 | 10.5 / 14.9 | 13.0 / 15 |
| chi-square p (pChi2) | 9.7 / 15 | 12.9 / 15 | 14.3 / 15 |
| F p (pF) | 9.4 / 12.6 | 11.5 / 15 | 13.0 / 15 |
| t critical value (critInv) | **wrong beyond 300** / 13.2 | 11.5 / 15 | 13.0 / 15 |
| Tests ▾ t p (pt) | 5.6 / 14.8 | 10.5 / 14.9 | 13.0 / 15 |
| Tests ▾ F p (pf) | 9.7 / 14.5 | 11.5 / 15 | 13.0 / 15 |
| Tests ▾ t quantile (qt) | 10.0 / 14.0 | 11.3 / 14.9 | 13.0 / 15 |
| Tests ▾ F quantile (qf) | 11.8 / 14.6 | 13.4 / 14.8 | 13.4 / 15 |
| Tests ▾ binomial (pbinom) | 11.9 / 15 | 13.2 / 15 | 13.5 / 15 |
| Tests ▾ Poisson (ppois) | 13.1 / 15 | 13.7 / 15 | 15 / 15 |
| Tests ▾ chi-square, normal, F and chi-square quantiles, hypergeometric | 14.1–14.7 | 14.1–14.7 | 14.1–15 |

The worst cases are all at 100,000–1,000,000 degrees of freedom or p-values below 10⁻⁴⁰.

**Fixed in build .122:**
- **The t critical value stopped at 300.** A 99.9% confidence interval with 2 observations (df = 1) needs t = 636.6,
  so it came out at less than half its width. The 99.99% interval (t = 6,366) was off the same way. These are the
  only results in this check that could have been printed wrong.
- The page's log-gamma function had about 10 correct digits. It now has 15 (Lanczos, 9 terms).
- With very many degrees of freedom, large log-gamma values were subtracted from each other and digits were lost.
  The page now uses R's method (Stirling differences).
- 1 − x was computed when x was within 10⁻¹⁰ of 1. That difference is now passed exactly.
- The continued fractions now run to full precision, with up to 20,000 terms (they stopped at 300).
- The Tests ▾ t distribution used a normal approximation above 400,000 df (as older versions of R did). It is now
  exact, as in R 4.3.

Files:
- `tests/distributions.test.mjs`: 18 tests with these floors.
- `tests/data/dist-reference.json`: the references.
- `tests/r/dist-reference.py`, `tests/r/dist-seeds.R`: how they were made.

## 2. NIST Statistical Reference Datasets

See [NIST-BENCHMARK.md](NIST-BENCHMARK.md): 31 datasets, 28 tests. The calculator is at the level of R throughout, and
ahead of it on AtmWtAg, SmLs08–09 and the Wampler coefficients.

## 3. Stata manuals

STATA_SECTION

## 4. Structural equation models

SEM_SECTION

## Running the checks

- `node --test calculator/tests/distributions.test.mjs calculator/tests/nist.test.mjs`: offline, a few seconds.
- `node --test calculator/tests/validation.test.mjs`: the Stata and SEM cases.
  - The example datasets belong to StataCorp and are not in this repository. They are downloaded once from
    www.stata-press.com into `tests/validation/.cache/`.
  - Offline, those cases are skipped.
  - `GM26_VALIDATION=survival` runs only the cases whose path contains "survival".
- Each case is one JSON file in `tests/validation/cases/<area>/` with:
  - the source (manual, page, example);
  - the commands, exactly as in the manual;
  - every number the manual printed, kept as printed.

  A number passes when it is within one unit of the last digit printed.
