GM26 calculator — the Stata check, part 2
=========================================

The first run worked: thank you. This short second run (37 commands, under a minute) does two things the first
could not:
  - the structural equation models (SEM) whose data the first run did not pass to Stata (they are in data/ now,
    as CSV files read at full precision);
  - the wild cluster bootstrap with boottest, which was not installed.

How to run it
  1. Unzip this folder anywhere.
  2. In Stata: File > Change Working Directory... and pick this folder (or  cd "path to this folder").
  3. Install boottest once (it is free, by David Roodman; it goes in Stata's own folder for added commands):
         ssc install boottest
     The copy SSC installs is compiled by StataNow (19.5), and Stata 19 cannot load it. boottest ships its source,
     so rebuild it once for your Stata (a few seconds; ssc install boottest, replace undoes it):
         findfile boottest.mata
         do "`r(fn)'"
  4. Type:  do gm26_certify_part2.do
  5. When it says "Done", send back the two files it made in this folder:
        gm26_results_part2.txt
        gm26_certify_part2.log
