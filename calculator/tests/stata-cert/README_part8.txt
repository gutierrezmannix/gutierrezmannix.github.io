GM26 calculator — the Stata check, part 8: builds .159 and .160
===============================================================

Two builds added commands since your last run: ivregress, tobit, mlogit with robust errors and weights, frequency
weights in regress and logit, expand, clonevar, and the checks after logit (estat classification, estat gof, lroc).
Their numbers are checked against R and the Stata manuals. Part 8 asks Stata 19 for what those do not show: the
headers, the column widths, the words of the messages, and what a few options do. The last cases ask about commands
the calculator does not have yet, so that they can be built from Stata's own output.

The data are the invented datasets of the earlier parts and public examples of the Stata manuals. Nothing is
installed, nothing is written outside this folder, and no setting is changed for good.

How to run it
  1. Unzip this folder anywhere (keep the folder  data  next to the do-file).
  2. In Stata: File > Change Working Directory... and pick this folder (or  cd "path to this folder").
  3. Type:  do gm26_certify_part8.do
     Red error messages are expected: many steps are errors on purpose, to record Stata's exact message.
     Let it run to the end. It clears the data open in Stata when it starts, so save your own work first.
  4. When it says "Done", send back the two files it made in this folder:
        gm26_results_part8.txt
        gm26_certify_part8.log

If it stops before "Done", send the two files anyway, with the last lines on the screen: the parts already run count.
