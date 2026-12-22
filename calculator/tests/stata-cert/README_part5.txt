GM26 calculator — the Stata check, part 5: everything added since part 4
========================================================================

This is the last large check. Since part 4 the calculator's console learned most of what its pages write: data
management (egen, collapse, reshape, encode, recode, dates, by, loops, macros), tables (tabulate, tabstat, table, list,
codebook), power and ciwidth, bootstrap and permute, lasso, multiple imputation, lincom, areg, pwcompare, anova,
truncated and zero-inflated counts, roctab, factor analysis, survival and time-series options, and the Stata code of
every page and chart. Part 5 runs all of it in Stata 19 and saves the results and the output, so that the numbers AND
the layout (every line, column by column) can be compared.

All data are made up for this check or are the example datasets of Stata's own manuals. Nothing is installed, nothing
is written outside this folder, and no setting is changed for good.

How to run it
  1. Unzip this folder anywhere (keep the folders  data  and  code  next to the do-file).
  2. In Stata: File > Change Working Directory... and pick this folder (or  cd "path to this folder").
  3. Type:  do gm26_certify_part5.do
     It takes roughly 5 to 15 minutes. Red error messages are expected: many steps are errors on purpose, to record
     Stata's exact message. Let it run to the end.
  4. When it says "Done", send back the two files it made in this folder:
        gm26_results_part5.txt
        gm26_certify_part5.log

If it stops before "Done", send the two files anyway, with the last lines on the screen: the parts already run count.
