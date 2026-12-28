GM26 calculator — the Stata check, part 9: build .162, and the commands that come next
======================================================================================

Build .162 added the commands after mixed and melogit, tests of medians and normality, effect sizes, nlcom, and the
models for zeros, limits and instruments. Most of it was built from the output of your part 8 run. Part 9 asks Stata 19
about what that run did not show: the other options, very small samples, ties, long names, the survey versions, and the
words of the messages. Three cases find out how  sts test, fh()  weighs the failures, which the manual does not settle.

The cases named S9-next ask about commands the calculator does not have yet, so that the next builds can be made from
Stata's own output: mixed with three levels, robust errors and weights; difference in differences; sample selection;
several outcomes at once; shares; agreement between coders; choice models; treatment effects; panels with instruments;
tables for papers; matrices and programs.

The data are the invented datasets of the earlier parts and public examples of the Stata manuals. Nothing is
installed, nothing is written outside this folder, and no setting is changed for good.

How to run it
  1. Unzip this folder anywhere (keep the folders  data  and  code  next to the do-file).
  2. In Stata: File > Change Working Directory... and pick this folder (or  cd "path to this folder").
  3. Type:  do gm26_certify_part9.do
     Red error messages are expected: many steps are errors on purpose, to record Stata's exact message.
     Let it run to the end. It clears the data open in Stata when it starts, so save your own work first.
  4. When it says "Done", send back the two files it made in this folder:
        gm26_results_part9.txt
        gm26_certify_part9.log

If it stops before "Done", send the two files anyway, with the last lines on the screen: the parts already run count.
