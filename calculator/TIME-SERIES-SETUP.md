# Time series setup, console output and the Output view — build 2026-10-25.30

## Build .30 — one time-series method, survey collapse, simpler layout

**One method.** Time series now offers only **Trends and interrupted time series** (Tests ▾ → Time series), the
design most used in political science for policy and event effects. The 13 R time-series pages (STL, naïve,
drift, ETS, ARIMA, SARIMA, regression with ARIMA errors, ARDL, VAR, VECM, breaks, counts…) are removed from the
menus and the model guide; their code remains.

**Survey records.** Under *Each row is*, choose **One person / record (survey) → collapse**:

- **Observation ID** (optional) — pick a respondent key or press **+ Create ID** (`generate long obs_id = _n`);
  the summary reports whether every ID is unique within each unit and period.
- **Weight** (optional) — applies to Mean (weighted mean), Median (weighted median) and Sum (weighted total).
  Records with a missing or non-positive weight are left out.
- **Collapse each period with** Mean (share for 0/1), Median, Sum, Minimum, Maximum or Range (max − min).

Records are collapsed to one value per period (and per unit when a unit variable is set), like Stata's
`collapse (stat) y [pw=w], by(unit time)`; the model is fitted to those values. Repeated periods without this
choice still stop the run. The Stata / R script includes the collapse step.

**Layout (Stata order).** 1 · Time, unit and outcome → Each row is (collapse options) → time information →
*More data preparation* (analyse level/change, period range, source filter, frequency, rates) → units.
2 · Event date and what changes after it; the event name and per-unit event periods are under *More event options*.
3 · Results table → chart → before/after → *What this means*; diagnostics (ADF, ACF/PACF), the full script and
"Add the event variables" are folded.

**Console.** A time-series entry shows the key commands (collapse, xtset/tsset, regress/newey, or lm/coeftest);
the full script is in the session .do / .R download and under "Stata / R script".

## Tests → Time series pages (build .28; retired from the menus in .30)

Each page now starts like Stata's `tsset`, then asks only for the model:

1. **Time variable** — numbers (years, integer periods, or Stata date codes when "Read time as" says so) or
   text dates: `2014-01-01`, `2014-01`, `2014m1`, `2014q3`, `Nov 1, 2011`, `01nov2011`, `11/01/2011`
   (month/day or day/month; ambiguous orders are reported and can be set) and Spanish month names. Dates on the
   first or last day of each month/quarter/year are read as monthly/quarterly/annual periods; weekday-only daily
   data are read as trading days. A tsset-style summary shows the range, delta and panel.
2. **Panel variable (optional)** — when periods repeat, the page names the column that identifies the units
   (e.g. `ent`, 32 units). With a panel, choose one unit or combine all units (average or sum per period).
   Repeats without a panel stop the run until a panel variable or an explicit average/sum is chosen. Combining
   skips missing values (like `collapse`); a period is missing only when all its rows are.
3. **Model** — plain controls. ARIMA: "Choose automatically (lowest AICc)" or "Set the order myself" (p, d, q,
   and P, D, Q on the seasonal page). Regression with ARIMA errors takes future predictor values in a table
   labelled by period.
4. **Forecast** — periods ahead in the series' units; the rolling accuracy check, its first window and the
   seasonal cycle are under "More options".

The series is built and checked in the browser before R starts (repeats, gaps, missing values, unreadable
dates), and R receives one regular row per period: decimal years for months/quarters, years for annual data,
positions otherwise. Forecast and decomposition tables come back labelled as dates (2024m1, 2011q3, 3 Nov 2011).
Gaps are never filled and repeats are never combined without an explicit choice.

## Time series tab (trends / interrupted time series)

The time variable may be text dates (read into the same Stata period codes); the frequency is detected when not
chosen; when no unit variable is found by name and periods repeat, the identifying column is used as the unit.
Source filter, frequency conversion and population rates are under "More data preparation".

## Console and Output

- t-tests log the command by name (`ttest y, by(g) unequal`, `t.test(y ~ g, data = df, var.equal = FALSE)`),
  with the subgroup `if`, and print Stata's or R's output for the selected syntax. The data are not embedded.
- `summarize` / `tabulate` open the univariate descriptive page.
- The Tests and Charts directory pages are replaced by **Output**: every command, its printed result and every
  chart from the session, in order, with a command line. The Tests ▾ and Charts ▾ menus list every method.

## Analysis pages

Run status, Cancel and errors appear under the Run button. Summary-statistics inputs have plain labels and are
checked before R starts; R's numeric option checks name the setting instead of `stopifnot` text. A failed R
download says that the first run needs internet.

## Validation

`node --test calculator/tests/*.test.mjs` includes `ts-dates.test.mjs` (date formats, frequencies, repeats,
panels, gaps, missing values, trading days, panel suggestions).

## Toolbar menus (build .29)

The Tests ▾ and Charts ▾ dropdowns scroll as one list (the inner category list no longer scrolls separately), and an open menu is sized to end above the bottom of the window, accounting for the text-size zoom.

## Run button (build .31)

The time-series tab has a **Run** button at the end of the event card. Results appear after the first Run and
then follow changes to the setup; each Run records the command and result in the console and Output. The status
line next to the button says what is missing ("Choose the time variable and outcome…", "Fix the message below…").

## Build .117 — audit fixes

Checked against R (`lm`, `sandwich::NeweyWest` / `vcovCL`, `urca::ur.df`, `acf`/`pacf`, `Box.test`) on 16
designs, and the exported scripts were run in R on 39 setups (every date format, trading days, weekly data,
day/month order). Every coefficient and SE agrees with R to 1e-13.

- **Dates**:
  - Event, start and end boxes keep what is typed, in any format the date reader accepts ("Sep 2014", 03/2014,
    2014-Q3 …).
  - Dates like 03/04/2014 ask for the order with a visible day/month switch. The default is day/month when the
    column names are Spanish.
  - Weekday-only daily data are trading days, five per week, so Monday follows Friday.
  - Weekly data report the trend per week.
- **Scripts**: text dates are read in Stata (`ustrregexm`) and R (`gmts_read()`) exactly as the app reads them,
  with English and Spanish month names. Weekend days are missing under trading days. A weighted sum collapses
  with `[iw=w]`; the expected periods of monthly or quarterly sources are counted in months or quarters.
  Conditions add `!missing()` in Stata.
- **Event dates per unit** (staggered designs) are allowed for separate lines. The interpretation says the
  shift and trend change are averages across units. An event after the last period, before the first, or at
  the first period (except a spike) is refused.
- **Results**:
  - The estimates stop with a message for a constant outcome or an exact fit.
  - With unit fixed effects, R² is the overall R² and the within R² is noted.
  - The ADF critical values use MacKinnon's (2010) four-term formula.
  - The spike's fitted line is not split.
  - An AR1 coefficient of 1 or more is flagged as explosive ("MODEL UNRELIABLE").
  - The text warns when the event estimates rest on fewer than three periods on one side, and when the event
    falls between observed periods.
  - The validation box is neutral; the run status names what blocks it.
- **Run**: the console and Output entry is the model last run. When settings change after Run, the status says
  so; pressing Run again records the new model.
- **Add the event variables**:
  - Rows outside the analysis (IF bar, subgroup, source filter) stay missing.
  - The dates are those of the fitted model, including per-unit dates and an event-date variable.
  - A lag or change uses the time step (every two years for biennial data).
  - A row with no unit gets no lag.
  - The console records the Stata and R commands that recreate the columns. In R they reproduce the page's
    columns exactly for biennial, monthly-text, every-unit, IF-filtered and event-variable setups.
- **Page**: a warning when the outcome holds a typical missing-value code; plurals; the period word ("month",
  "trading day") in the hints; `aria-pressed` on the option buttons and labels on the pickers. On phones, the
  charts scroll sideways in their box and the coefficient table is narrower.
