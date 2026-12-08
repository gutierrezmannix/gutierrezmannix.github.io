GM26 calculator — the Stata check, part 3: regression diagnostics
=================================================================

The calculator now has Stata's regression diagnostics: estat hettest, szroeter, ovtest and imtest, predict's influence
statistics (cooksd, leverage, rstudent, dfbeta …), dfbeta, linktest, estimates store and lrtest. The manual's example
already matches your first run to the last digit. This short run (2 cases, under a minute) checks the options and
layouts the manual does not show, and what Stata does after robust and weighted regressions.

How to run it
  1. Unzip this folder anywhere.
  2. In Stata: File > Change Working Directory... and pick this folder (or  cd "path to this folder").
  3. Type:  do gm26_certify_part3.do
     (It uses Stata's auto.dta, included in data/.)
  4. When it says "Done", send back the two files it made in this folder:
        gm26_results_part3.txt
        gm26_certify_part3.log
