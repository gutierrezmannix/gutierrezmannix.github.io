GM26 calculator — the Stata check
==================================

What it is
  A do-file that runs, in your Stata, the same commands the calculator is tested with: the worked examples
  of the Stata manuals (about 260 of them) and extra examples for features the manuals do not cover (the
  robustness table, HC2/HC3, the wild cluster bootstrap). After every command it saves every number Stata
  computed, at full precision, so the calculator can be compared with your Stata number by number.

How to run it (about 5-15 minutes)
  1. Unzip this folder anywhere (for example on the Desktop).
  2. Open Stata. Choose File > Change Working Directory... and pick this folder
     (or type:  cd "path to this folder").
  3. Optional, for the wild cluster bootstrap examples:  ssc install boottest
     (wildbootstrap is built into Stata 18 and later; with older versions those few steps are skipped).
  4. Type:  do gm26_certify.do
     Some commands are expected to stop with an error (for example where an example needs a dataset step
     that is not included); the do-file notes the error and carries on.
  5. When it says "Done", send back the two files it made in this folder:
        gm26_results.txt   (every result, one per line)
        gm26_certify.log   (what Stata printed)

What it changes
  Nothing outside this folder: it only reads the data in data/ (and downloads from stata-press.com any
  example dataset that is not there), and writes the two files above.
