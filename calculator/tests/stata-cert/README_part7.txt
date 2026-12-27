GM26 calculator — the Stata check, part 7: what part 6 left open
================================================================

A very short check, and the last one on panel data. Your run of part 6 showed how Stata 19 does almost everything; a few
rules rest on a single example or could not be tried. Part 7 asks Stata about those: how close to a copy of another
variable a predictor must be before Stata leaves it out (a year and its square, for example), what a few options do, and
how wide some tables are.

The data are the 15 invented countries of part 6 and variables made from their row numbers. Nothing is installed,
nothing is written outside this folder, and no setting is changed for good.

How to run it
  1. Unzip this folder anywhere (keep the folders  data  and  code  next to the do-file).
  2. In Stata: File > Change Working Directory... and pick this folder (or  cd "path to this folder").
  3. Type:  do gm26_certify_part7.do
     It takes a few minutes (it fits several hundred small models). Red error messages are expected: many steps are errors on purpose, to record Stata's
     exact message. Let it run to the end.
  4. When it says "Done", send back the two files it made in this folder:
        gm26_results_part7.txt
        gm26_certify_part7.log

If it stops before "Done", send the two files anyway, with the last lines on the screen: the parts already run count.
