# Large datasets: targets, changes and measurements (build .136, Dec 12)

Two targets, for Chrome on a PC with 64 GB of memory:

- **Numeric:** 20 million rows × 100 variables.
- **Text:** 8 million tweets (a few words each) × 50 variables.

Build .135 reached neither (measurements kept at the end). Build .136 changes how files are opened and how some
commands keep memory, and adds text functions to the console. The tools in `tests/bigdata/` make made-up test files,
time the calculator on them, and check a browser's memory limits. No test file is committed
(`tests/bigdata/.gitignore`).

## What changed in build .136

1. **Files are read in pieces.** A .dta file over 32 MB is read 64 MB at a time straight into the variables
   (`parseDTAFile`), so the whole file is never in memory next to the data. A CSV file over 256 MB is read 32 MB at a
   time (`parseCSVFile`): **the 512 MB CSV limit is gone** (a 3.4 GB CSV opened in the tests). Smaller files take the
   same path as before.
2. **Text from a CSV gets its own copy per cell.** Without this, every cell kept its whole 32 MB piece of the file
   alive in Chrome (2 million tweets: 3.0 GB → 1.5 GB). Short values that repeat (a language, a country) share one
   copy per variable, in CSV and in .dta files.
3. **A file too big for the tab gets a plain message** instead of a crash: "… is too large for the memory this browser
   tab can use (the file is X GB). Close other tabs and try again, or open it on a computer with more memory, or keep
   fewer variables or rows in Stata first (keep / sample) and open that copy." A tab that the operating system closes
   for lack of memory cannot be caught this way; that is why the readers now use less.
4. **Fewer copies while working:** plain `summarize` no longer sorts a copy of every variable (only `, detail` does);
   the cache of variables used by commands stops at 2 GB and drops the oldest.
5. **Regression page above 1 million rows:** the margins plot and its checks are drawn when you press
   "Draw the margins plot", not after every regression and every later change to the data.
6. **Text tab:** it already kept each text as word numbers (the first round measured an older, unused routine by
   mistake; see the correction below). Two more of its steps (splitting hyphenated words, joining phrases) now use
   compact arrays instead of lists. Results are identical (checked against .135 on four recipes).
7. **Console text functions**, as in Stata, in `generate`, `replace`, `if` and `count`, each logged with its R line:
   strlen, ustrlen, strpos, ustrpos, strrpos, ustrrpos, lower, upper, ustrlower, ustrupper, proper (strproper),
   ustrtitle, trim, ltrim, rtrim (strtrim, strltrim, strrtrim), stritrim, ustrtrim, ustrltrim, ustrrtrim, substr,
   usubstr, subinstr, usubinstr, word, wordcount, ustrwordcount, strmatch, strreverse, ustrreverse, regexm, regexs,
   regexr, ustrregexm, ustrregexs, ustrregexrf, ustrregexra, real, string (strofreal). Wrong argument types give
   Stata's "type mismatch"; a name that is neither a function nor a variable gives "unknown function". Tests:
   `tests/stata-strfns.test.mjs` (Stata manual examples included).

## Results with build .136

Cloud Linux machine, 4 cores, **15 GB memory**, Node 22 (Chrome's JavaScript engine) with the JavaScript heap capped
at 4 GB as in Chrome. The calculator's own code opened each file and ran the console commands as typed. "Memory" is
the whole process; "JS heap" is the part Chrome caps at about 4 GB per tab. Full numbers:
`tests/bigdata/results/*-136.json`.

| file | size | open | memory after opening | JS heap, highest | result |
| --- | --- | --- | --- | --- | --- |
| 20M rows × 100 numeric (.dta) | 6.6 GB | 55 s | 9.2 GB | 2.5 GB (two-way tabulate) | opens; summarize, tabulate, generate, replace, egen, correlate and regress all ran (1 to 40 s); this machine ran out of memory at robust regression (see below) |
| 3M rows × 100 numeric (.csv) | 2.2 GB | 55 s | 2.4 GB | 1.9 GB | everything ran: robust regression 7 s, logit 34 s, summarize (all) 13 s |
| 8M tweets × 50 (.dta) | 2.3 GB | 53 s | 4.6 GB | 3.4 GB | everything ran, console and Text tab |
| 8M tweets × 50 (.csv) | 3.4 GB | 2.3 min | 5.2 GB | 3.2 GB | everything ran, console and Text tab |

20M rows: the data alone take 9.2 GB (78 four-byte and 22 eight-byte variables). The commands that ran raised memory
to 12.9 GB at most. Robust regression needs about 1.7 GB more per 6 million rows (measured at 2M and 6M rows: 6 s and
16 s, growing in step with the rows), so at 20M it needs about 15 to 16 GB in all, more than this test machine has; on
a 64 GB PC it should take about a minute. Logit grows the same way (34 s at 3M rows).

8M tweets, each step (.dta / .csv): strlen 3.3 / 4.3 s, strpos 2.9 / 3.2 s, lower 6.4 / 7.1 s,
`count if strpos(low, "frontera") > 0` 4.5 / 5.7 s, wordcount 3.9 / 5.2 s, regress 7.6 / 6.7 s,
`keep if lang == "es"` 9.7 / 8.0 s. Text tab: splitting into words 63 / 69 s (96 million words, 2.5 million distinct),
word list 9 / 7 s, word list with stems, hyphen splitting and phrases 13 / 11 s, dictionary score 3.5 / 2.8 s,
keywords in context 1 s.

What still limits text: each text cell is still one JavaScript string inside the 4 GB heap. At 8M tweets the heap
reaches 3.4 GB with the Text tab open. Each new text variable made from the tweets (for example
`generate low = lower(text)`) adds about 0.6 GB, so two or three of them at once at 8M tweets will reach the cap.
Dropping a text variable no longer needed (`drop low`) frees it.

## Your Mac

Chrome's 4 GB JavaScript limit is the same on a Mac; what changes is how much memory the tab can get in all. Rough
sizes the calculator should now handle there, leaving room for the system and other apps:

| Mac memory | numeric (100 variables like the test file) | tweets (50 variables) |
| --- | --- | --- |
| 8 GB | about 4 to 5 million rows | about 3 to 4 million |
| 16 GB | about 10 million rows | 8 million (close all other tabs) |
| 32 GB or more | 20 million rows | 8 million |

Small and medium files open the same way as before, and large ones use less memory than before, so nothing that
worked on the Mac with build .135 should get worse. A file too big for the Mac gets the message in point 3, unless
macOS closes the tab first (then Chrome shows "Aw, Snap"). Opening only the variables needed (option 5 below) would
let much larger files fit on a laptop.

## Correction to the first round (build .135)

The first round reported that the Text tab ran out of JavaScript memory splitting 8 million tweets. That test called
`textTokens` in `engine.mjs`, which no screen uses. The Text tab runs `text-lab-engine.mjs` (`tlTokenize`, in a
background worker), which already keeps each text as word numbers; with build .136 it handled 8 million tweets
(table above). `tests/bigdata/bench.mjs --textlab text` now runs the Text tab's real steps.

## Still open

| # | change | effect | effort |
| --- | --- | --- | --- |
| 4 | **Categories as codes, not strings**: tabulate, i.var, by() use a 4-byte code per row | a two-way tabulate at 20M rows: JS heap 2.5 GB → about 0 | Medium |
| 5 | **Open only some variables** (like `use x y z using file`): a variable list on the open screen for large files | 20M rows × 15 variables ≈ 1.5 GB; the surest way to fit big files on a laptop | Small to medium |
| 6 | **Text stored outside the JS heap**: each text variable as one block of UTF-8 bytes plus positions | 8M tweets: JS heap 3.4 GB → under 1 GB; room for many text variables | Medium to large |
| 9 | Keep byte/int/long in 1/2/4-byte arrays | 20M × 100 test mix: 9.2 → about 7 GB | Large |
| 10 | Heavy work in a background worker | the page stays responsive during long commands; no memory saved | Medium |

## Not measured here

- A real browser: none could be installed on the test machine. Node uses Chrome's JavaScript engine, so the 4 GB heap
  cap is the same, but a tab also spends memory on the page itself (Browse, Variables list, charts were not timed).
- Robust regression and logit at 20M rows (this machine has 15 GB; see above).
- Two checks against Stata's own example files (`stata19-2026-12-07`, part 3) could not download their files here
  (the network blocks www.stata-press.com). Build .135 fails them the same way on this machine; every other test
  passes (912 tests: 902 pass, 8 skipped as before, 2 fail for the download).

## Test procedure on your own computer

1. **Browser limits:** open `tests/bigdata/browser-check.html` (download it and double-click; it uses no network) in
   Chrome with other tabs closed. Run tests 1 to 4 and copy the "Results to send back" box. Tests 3 and 4 fill memory
   on purpose; if the tab reloads, open the page again and it shows how far it got.
2. **Test files:** in Stata, `cd` to a folder outside the GitHub repository and run `tests/bigdata/make_test_data.do`
   (made-up data; about 17 GB for all sizes; edit the two size lists at the top to make fewer). Delete them after.
3. **Calculator:** open each file from smallest to largest and time it from choosing the file until the variables
   show. Keep Task Manager (Windows) or Activity Monitor (Mac) open and note the largest memory value for the Chrome
   tab.
4. **Commands:** type the lines of `tests/bigdata/commands-numeric.txt` or `commands-text.txt` in the console, one at
   a time, and time each. Note any command over 10 s and the first one that fails or makes the tab reload.

The same benchmark runs in Node on any computer with Node 22:

```sh
node calculator/tests/bigdata/make-data.mjs --preset numeric --n 5000000 --k 100 --out /tmp/num_5m.dta
node calculator/tests/bigdata/make-data.mjs --preset text --n 4000000 --format csv --out /tmp/tweets_4m.csv
node --expose-gc --max-old-space-size=4096 calculator/tests/bigdata/bench.mjs --file /tmp/num_5m.dta --cmds scale --json /tmp/r.json
node --expose-gc --max-old-space-size=4096 calculator/tests/bigdata/bench.mjs --file /tmp/tweets_4m.csv --cmds text --textlab text
```

## First round, build .135 (for comparison)

| file | open | peak while opening | where it broke |
| --- | --- | --- | --- |
| 5M rows × 100 numeric | 6.8 s | 4.1 GB | robust regression 2.6 min; `summarize` (all) 47 s and +4 GB |
| 10M rows × 100 numeric | 12.9 s | 8.0 GB | robust regression: out of JavaScript memory |
| 20M rows × 100 numeric | not reached | over 14 GB | killed while opening (file + data needed about 16 GB at once) |
| 8M tweets (.dta) | 47 s | 7.5 GB | (Text tab result was measured on unused code; see the correction) |
| any CSV over 512 MB | not reached | not reached | could not be opened at all |

At 1 million rows, a change to the data after a regression took 18 to 26 s, because the Regression page re-ran its
margins over all rows. Full numbers: `tests/bigdata/results/*.json` without `-136`.
