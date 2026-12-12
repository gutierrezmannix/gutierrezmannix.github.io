GM26 calculator — the Stata check, part 4: time series in the console
=====================================================================

The calculator's console now runs Stata's time-series commands: tsset and xtset (with delta() and the date formats),
the operators L. F. D. S. (L2., LD., L(1/3)., L.(x z)) in models and in generate, newey, prais (corc, twostep),
arima (ar(), ma(), arima(p,d,q), covariates, vce(oim)), dfuller (lags(), trend, drift, noconstant, regress),
corrgram, var and estat dwatson. The numbers already match a second program (Python's statsmodels). This short run
(3 cases on made-up data, under a minute) checks them against Stata 19 itself, and checks the layouts: where each
header line, block and note goes.

How to run it
  1. Unzip this folder anywhere.
  2. In Stata: File > Change Working Directory... and pick this folder (or  cd "path to this folder").
  3. Type:  do gm26_certify_part4.do
     (Its data are the small CSV files in data/, made up for this check.)
  4. When it says "Done", send back the two files it made in this folder:
        gm26_results_part4.txt
        gm26_certify_part4.log
