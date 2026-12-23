GM26 calculator — the Stata check, part 6: panel data
======================================================

A short check. Build .155 of the calculator's console learned the panel commands: xtreg and everything after it
(predict, test, margins, estimates, hausman, xttest0), xtsum, xttab, xttrans, xtdescribe, xtpcse, xtlogit, clogit,
xtprobit, xtpoisson and xtgee. Part 6 runs them in Stata 19 and saves the results and the output, so that the numbers
AND the layout can be compared. It also settles a few layouts of build .154.

The data are 15 invented countries, 1996 to 2020, and the example datasets of Stata's own manuals. Nothing is installed,
nothing is written outside this folder, and no setting is changed for good.

How to run it
  1. Unzip this folder anywhere (keep the folders  data  and  code  next to the do-file).
  2. In Stata: File > Change Working Directory... and pick this folder (or  cd "path to this folder").
  3. Type:  do gm26_certify_part6.do
     It takes a few minutes. Red error messages are expected: many steps are errors on purpose, to record Stata's
     exact message. Let it run to the end.
  4. When it says "Done", send back the two files it made in this folder:
        gm26_results_part6.txt
        gm26_certify_part6.log

If it stops before "Done", send the two files anyway, with the last lines on the screen: the parts already run count.
