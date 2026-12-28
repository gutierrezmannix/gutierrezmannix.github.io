# GM26.1 statistics calculator

`index.html` is the whole calculator: one self-contained page that runs entirely in the browser, works offline
and from a downloaded copy. It is a **build output** — edit the sources below, never `index.html` itself.

## Build and test

```sh
python3 calculator/tools/build.py            # writes index.html, version.json and src/app/*
python3 calculator/tools/build.py --check    # exit 1 if index.html is not what the sources produce
node --test calculator/tests/*.test.mjs      # unit and component tests (includes the --check above)
node --test calculator/tests/validation/cases.test.mjs     # the Stata 19 manual examples and SEM checks (downloads the example data; see VALIDATION.md)
node --test calculator/tests/stata-cert.test.mjs           # every command again, against what a real Stata 19 run printed and stored (see VALIDATION.md)
Rscript calculator/tests/regression-numerics-reference.R   # regenerate the regression references (see REGRESSION.md)
Rscript calculator/tests/descriptives-reference.R   # regenerate the descriptives references (see DESCRIPTIVES.md)
NODE_PATH=$(npm root -g) node calculator/tests/plots-pane-e2e.cjs   # the Plots pane: graphs it receives, badge, Zoom, Go to source (see PLOTS.md)
NODE_PATH=$(npm root -g) node calculator/tests/plot-editor-e2e.cjs  # the plot editor: edits, Undo/Reset, code with the edits, downloads, phone (see PLOTS.md)
NODE_PATH=$(npm root -g) node calculator/tests/console-data-e2e.cjs # preserve/collapse/restore timelines, collapse in Browse, Undo, reshape, duplicates (see CONSOLE.md)
NODE_PATH=$(npm root -g) node calculator/tests/console-graphs-e2e.cjs # histogram curves, kdensity, lowess, qnorm, pnorm, ac, pac, graph dot, the slope chart's do-file, in the Plots pane (see CONSOLE.md)
NODE_PATH=$(npm root -g) node calculator/tests/chart-builder-e2e.cjs   # browser tests (Playwright), also *-e2e.cjs (map-lab-e2e.cjs: maps; compare-means-e2e.cjs: t-tests and the correlation matrix; regression-e2e.cjs: regression; descriptives-e2e.cjs: the descriptives tab; file-menu-e2e.cjs: the start page and File menu, see FILE-MENU.md; settings-e2e.cjs: Settings, see SETTINGS.md; themes-e2e.cjs: Settings ▸ Theme)
node calculator/tests/themes-audit.cjs       # every button on every screen under every theme (about 10 minutes; --selftest checks the audit itself; --sweep: no tab moves at any width; see THEMES.md)
```

## Where the code lives

| Path | What it is |
| --- | --- |
| `src/app/component.js` | The page logic (one React class component). |
| `src/app/template.html` | The page template; the component goes in at `@@COMPONENT@@`. |
| `src/app/engine.mjs` | Statistics, file parsing and chart drawing. |
| `src/app/page.html`, `assets.json`, `embedded/`, `ext_resources.json` | The outer page and its loader, and the embedded fonts, React and world map. |
| `src/*.js`, `src/*.mjs`, `src/*.css` | Feature modules. `tools/*.py` copy each one into its block marked `GM26 … begin` / `GM26 … end` in `src/app/`. |
| `src/engine/**/*.mjs` | The Tests ▾ analysis engine, validated against R (`tools/engine/`, `tests/engine/`). |
| `src/predict-engine.mjs`, `src/predict-lab.js` | Tests → Predictive modeling → Predict: train/test split, cross-validation, logit, lasso, trees, random forest, boosting, kNN, importance and partial dependence, all in the page and validated against R (`tests/predict-reference.R`). See `PREDICT.md`. |
| `src/themes/`, `src/shell-themes.js`, `src/theme-fonts/` | Settings ▸ Theme (build .140): the 27 shell designs and their shared rules (`themes.mjs`, `skeleton.mjs` → `themes.css`, `picker.json` via `node calculator/tools/themes/build-themes.mjs`), the picker in Settings, the embedded typefaces and their licences. `tests/themes-audit.cjs` checks every button on every screen under every theme. See THEMES.md. |
| `src/console-page.js` | The console page (Review, Results, Variables, command line) and the rule that it records actions, not views; typed commands that run on the Tests engine. See `CONSOLE.md`. |
| `src/console-more.js` | Console macros, display, loops, quietly / capture / by, and the inspection and statistics commands (lookfor, levelsof, table, proportion, ci, spearman, sdtest, swilk, egen, encode, xtile …). |
| `src/console-post.js` | Build .124: Stata's e() for every model, post-estimation (predict, test, testparm, estat ic / gof, margins with dydx(), at(), several terms) and the models the console fits itself (probit, oprobit, glm, poisson / nbreg with offsets, regress with noconstant, bn. and multiway clustering). See `CONSOLE.md`. |
| `src/console-stata.js`, `console-tables.js`, `console-tests.js`, `console-models.js`, `console-power.js`, `console-nt.js` | Console commands with Stata's layouts: the everyday commands, tables and descriptives, the Tests-menu commands, further models and comparisons, power, and (build .162) median, signtest, sktest, swilk, centile, esize, contract, nlcom, estat esize / summarize, lsens. |
| `src/console-data.js`, `src/console-st.js`, `src/console-ts.js` | Console: commands that change the data (preserve, collapse, reshape, expand …), survival-time data (stset, sts, stcox, streg), time series (tsset, newey, prais, arima, dfuller …). |
| `src/console-xt.js`, `console-xtd.js`, `console-xtl.js` | Console, build .155: panel data — xtreg and its tests, xtsum … xtpcse and xtgls, xtlogit, clogit, xtprobit, xtpoisson, xtgee. |
| `src/console-iv.js`, `src/console-lm.js`, `src/console-me.js` | Console: ivregress, tobit and the checks of a binary model (build .160); zip, zinb, truncreg, cloglog, ivprobit, ivtobit (build .162); mixed, melogit and mepoisson as ordinary models with everything that runs after them (build .162). |
| `src/console-r.js` | The R code beside what the console runs (build .158). `tests/r-code/` runs it in R and keeps the answers. |
| `src/wild-boot.mjs`, `src/robustness.mjs`, `src/robustness.js`, `src/robustness.css` | Build .126: the wild cluster restricted bootstrap (validated against brute-force refits in R and fwildclusterboot), Regression → Checks → Robustness (the model's standard errors computed five ways side by side) and the console's `boottest` / `wildbootstrap`. Integrated by `tools/robustness.py`. See `REGRESSION.md`. |
| `src/diagnostics.mjs`, `src/diagnostics.js`, `src/diagnostics.css` | Build .130: regression diagnostics — the console's `estat hettest` / `szroeter` / `ovtest` / `imtest`, `predict`'s influence statistics, `dfbeta`, `linktest`, `estimates store`, `lrtest`, and Regression → 6 · Checks: the Breusch–Pagan, RESET and influence checks and the Influence panel. Validated against Stata 19 and R (`tests/r/diagnostics-reference.R`). Integrated by `tools/diagnostics.py`. See `REGRESSION.md`. |
| `tests/stata-cert/` | Build .127: the Stata check pack (`make-pack.mjs` writes `gm26_certify.do` for someone with Stata to run), the results of the Stata 19 run (`results/`) and `compare.mjs`, which reruns every command in the calculator and compares it with Stata number by number. See `VALIDATION.md`. |
| `src/maps/*.json.gz` | Built-in maps (every country's first level; Mexico's states and municipalities), made by `tools/maps/` and embedded by `tools/build.py`. See `MAPS.md`. |
| `tools/build.py` | Runs every integrator, writes the result back to `src/app/` and packs `index.html`. |

Change code outside the marked blocks directly in `src/app/`. Change code inside a block in the module it
names, because the next build copies the module over the block. `src/app/` always shows exactly what the page
runs, so a change to the calculator is reviewable as an ordinary diff.

# Explicit time-series setup

The time-series preparation module is maintained in `src/time-series-setup.mjs`, and its setup controls in
`src/time-series-controls.html`. Test:

```sh
node calculator/tests/time-series.test.mjs
```

An optional local integration test uses a supplied Stata fixture without adding
the dataset to this repository:

```sh
GM26_TEST_DTA=/absolute/path/to/incidencia_1997_2025.dta \
  node calculator/tests/time-series.test.mjs
```

## Behavior

- Existing numeric calendar dates or year + month/quarter columns; declared
  annual, quarterly, monthly, weekly, daily, or integer-period frequencies.
- Original frequency retained by default. Coarser periods require an explicit
  sum, mean, or population-rate rule.
- A measurement/source filter selects one version using stored codes while
  displaying value labels. Alternative measurements are never automatically
  merged, averaged, or deleted.
- Unit–period uniqueness is checked before aggregation, including records with
  missing outcomes. Invalid dates and missing unit identifiers require correction
  or an explicit filter.
- Calendar aggregations require complete observed periods. Incomplete periods
  remain missing; population rates require a positive period-level denominator
  that is constant across contributing subperiods.
- Gaps are preserved. The current time-series estimator requires a contiguous
  observed range; it blocks unsupported gaps instead of treating separated rows
  as adjacent periods. No implicit interpolation or zero filling occurs.
- Monthly/quarterly/daily interventions and period limits accept calendar dates.
  Differing intervention dates across pooled units require a separate design;
  the tool directs users to a common-date subset or separate estimates.
- Preparation, filters, transformations, centered time, intervention terms and
  model specifications are included in logged/exported Stata and R scripts.
  Each analysis preserves/restores the original data in Stata and uses a local
  copy in R. Source data are not changed by preparing the series.
- Existing linear segmented models remain unweighted. The summary makes this
  explicit. Adding count-family estimators or automatic seasonality selection is
  outside this setup change.

The tests cover calendar encoding, duplicate measurements, structural missingness,
incomplete periods, sums/means/rates, denominator validation, gap rejection,
segmented-model coefficients, generated scripts and bundled component syntax.
