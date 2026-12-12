# Large datasets: what the calculator handles now, and a plan (Dec 12, build .135)

Two targets:

- **Numeric:** 20 million rows × 100 variables.
- **Text:** 8 million tweets (a few words each) × 50 variables.

Nothing in the calculator was changed for this. The tools in `tests/bigdata/` make made-up test files, time the
calculator on them, and check a browser's memory limits. No test file is committed (`tests/bigdata/.gitignore`).

## How the calculator holds data today

1. **Opening a file** (`component.js` ingest): the whole file is read into one block of memory, then parsed.
   During parsing the file's bytes and the parsed data are both in memory, so the peak is file size + data size.
   The dataset that was open stays in memory until the new one has loaded.
2. **Numbers** (`engine.mjs` dtaRead, parseCSV): one array per variable. byte, int and float are kept as 4-byte
   floats, long and double as 8-byte doubles. Every CSV number is an 8-byte double.
3. **Text:** one JavaScript string per cell. Strings live in the browser's JavaScript heap, which Chrome caps at
   about 4 GB per tab whatever the computer's memory. Numbers in arrays do not count against that cap.
4. **CSV files** are decoded into one long text first. Chrome's (V8's) longest text is 536,870,888 characters, so
   **a CSV file larger than about 512 MB cannot be opened at all** ("Cannot create a string longer than …").
5. **Copies kept while working:**
   - the memo cache (`memo()`): each variable a command uses is copied into an 8-byte array and kept until the data
     change; `summarize` (`descNum`) also keeps a sorted copy of every variable it summarizes, even without `detail`;
   - undo keeps up to 25 snapshots; a changed variable is copied for each;
   - tabulate and categorical predictors build one JavaScript string per row (the label), on the JS heap;
   - after a regression, the Regression page computes margins and checks over all rows in the background, and does
     it again after every later change to the data.
6. Autosave writes new and changed variables to the browser's storage (IndexedDB) after each change.

Memory for numbers ≈ rows × (4 × byte/int/float variables + 8 × long/double variables). For the test file
(78 four-byte and 22 eight-byte variables, 488 bytes a row): 4.9 GB at 10 million rows, 9.8 GB at 20 million.

## What was measured

Sizes in GiB. Cloud Linux machine, 4 cores, 15 GB memory, Node 22 (the same JavaScript engine as Chrome) with the JavaScript heap
capped at 4 GB as in Chrome. The calculator's own code (`index.html`, build .135) opened each file and ran console
commands as typed (`tests/validation/runner.mjs`). Full numbers: `tests/bigdata/results/*.json`.

### Numeric files (100 variables)

| rows | file | open (read + parse) | peak memory while opening | simple commands¹ | regression | where it broke |
| --- | --- | --- | --- | --- | --- | --- |
| 1 million | 0.33 GB | 1.6 s | 0.9 GB | under 1 s | 1.8 s | nowhere; but see ² |
| 5 million | 1.6 GB | 6.8 s | 4.1 GB | 1 to 8 s | 8 s | robust regression 2.6 min, `summarize` (all) 47 s and +4 GB |
| 10 million | 3.3 GB | 12.9 s | 8.0 GB | 1 to 16 s | 14 s | robust regression: out of JavaScript memory (crash) |
| 20 million | 6.6 GB | — | over 14 GB | — | — | killed while opening (file + data need about 16 GB at once) |

¹ describe, summarize one variable (with and without detail), tabulate, generate, replace, egen, correlate.
² At 1 million rows, a change to the data after a regression took 18 to 26 s (generate, replace, egen), because the
Regression page re-ran its margins over all rows; robust regression made the JS heap grow by 1.5 GB.

### Text files (50 variables: tweet text, id, user, language, date, counts …)

| tweets | file | open | JS heap after opening (cap about 4 GB) | Text tab: split into words | where it broke |
| --- | --- | --- | --- | --- | --- |
| 1 million | 0.29 GB | 5.4 s | 0.4 GB | 3.7 s (12 million words) | nowhere |
| 4 million | 1.1 GB | 19 s | 1.3 GB | 16 s; heap reaches 3.6 GB | close to the cap |
| 8 million | 2.3 GB | 47 s | 2.6 GB | — | splitting into words: out of JavaScript memory (crash) |
| 8 million, text as str280 | 3.6 GB | 25 s | 2.6 GB | not run | text kept as str280 opens twice as fast as strL |

Also found:

- **The console has no text functions.** `strlen`, `strpos`, `lower`, `wordcount`, `regexm`, `subinstr`, `substr` …
  all give "unknown function". Text work is only in the Text tab today.
- At 8 million tweets the four text variables alone take 2.6 GB of the 4 GB JS heap. A column with few distinct
  values (lang: es, en, pt) costs as much as the tweet text per row, because each cell is its own string.
- Tweets usually come as CSV; a CSV of 8 million tweets (1.5 to 2.5 GB) cannot be opened (the 512 MB limit above).

## Options to reach the targets

In order of value for the effort. Each one keeps the calculator's results the same; the checks against Stata stay.

| # | change | effect | effort, risk |
| --- | --- | --- | --- |
| 1 | **Read files in pieces** (.dta and CSV): parse 64 MB at a time from the file straight into the variables, never the whole file in one block | Peak while opening falls from file + data to data: 20M × 100 from about 16 GB to 9.8 GB. Removes the 512 MB CSV limit | Medium. Self-contained in the readers |
| 2 | **Stop keeping copies**: a memo cache with a size limit; `summarize` without sorting unless `detail`; no 8-byte copies of 4-byte variables; undo snapshots skipped (with a warning) above a size | `summarize` (all) at 5M: 47 s and +4 GB → a few seconds, no growth | Small to medium |
| 3 | **Regression page work only when asked**: margins and checks computed when their panel is opened, not after every change | Removes the minutes-long background work and the crash at 10M robust regression | Small |
| 4 | **Categories as codes, not strings**: tabulate, i.var, by() use a 4-byte code per row | JS heap for tabulate at 10M: 1.4 GB → about 0 | Medium |
| 5 | **Open only some variables** (like `use x y z using file`): a variable list on the open screen for large files | 20M rows × 15 variables ≈ 1.5 GB. The surest way to fit 20M rows on any laptop | Small to medium (the .dta reader already knows where each variable is) |
| 6 | **Text stored outside the JS heap**: each text variable as one block of UTF-8 bytes plus positions; variables with few distinct values (lang, state names) stored once as a list plus codes, as Stata's `encode` | 8M tweets: JS heap 2.6 GB → under 0.2 GB | Medium to large; every place that reads text goes through one accessor |
| 7 | **Words as numbers in the Text tab**: one word list, each text as a list of word numbers in one array | Splitting 8M tweets: crash → about 0.5 GB | Medium (Text tab only) |
| 8 | **Console text functions**: strlen, ustrlen, strpos, lower/upper, strtrim, substr, subinstr, word, wordcount, regexm/regexs/regexr, split | Needed for the text target whatever the memory | Medium; checkable against Stata like the other commands |
| 9 | Keep byte/int/long in 1/2/4-byte arrays | 20M × 100 test mix: 9.8 → 7.1 GB; mostly-byte survey data: much less | Large: every reader of a variable changes |
| 10 | Heavy work in a background worker | The page stays responsive during long commands; no memory saved (GitHub Pages cannot share memory with a worker) | Medium |

With 1 to 5, the 20M × 100 numeric target needs about 10 GB in the tab (about 2 GB if only the variables in use are
opened). With 1, 6, 7 and 8, the 8M-tweet target fits under the 4 GB heap cap with room for the Text tab.
A database engine in the page (DuckDB in WebAssembly) was considered and not recommended now: it is a 30 MB download,
WebAssembly memory is itself capped at 4 GB, and every command would have to be rewritten against it.

## Test procedure on your own Mac

1. **Browser limits:** open `tests/bigdata/browser-check.html` (download it and double-click; it uses no network)
   in Chrome and in Safari, with other tabs closed. Run tests 1 to 4 and copy the "Results to send back" box.
   Tests 3 and 4 fill memory on purpose; if the tab reloads, open the page again and it shows how far it got.
2. **Test files:** in Stata, `cd` to a folder outside the GitHub repository and run `tests/bigdata/make_test_data.do`
   (made-up data; about 17 GB for all sizes; edit the two size lists at the top to make fewer). Delete them after.
3. **Calculator:** open the live calculator, open each file from smallest to largest, and time with a stopwatch
   from choosing the file until the variables show. Keep Activity Monitor open (Memory tab) and note the largest
   value for the browser's page process (Chrome: "Google Chrome Helper (Renderer)"; Safari: the page's
   "Web Content" entry).
4. **Commands:** type the lines of `tests/bigdata/commands-numeric.txt` or `commands-text.txt` in the console, one at a
   time, and time each. Note any command over 10 s and the first one that fails or makes the tab reload.
5. Note the Mac's memory (Apple menu → About This Mac) and the browser version with the results.

The same benchmark runs in Node on any computer with Node 22:

```sh
node calculator/tests/bigdata/make-data.mjs --preset numeric --n 5000000 --k 100 --out /tmp/num_5m.dta
node calculator/tests/bigdata/make-data.mjs --preset text --n 4000000 --out /tmp/tweets_4m.dta
node --expose-gc --max-old-space-size=4096 calculator/tests/bigdata/bench.mjs --file /tmp/num_5m.dta --cmds scale --json /tmp/r.json
node --expose-gc --max-old-space-size=4096 calculator/tests/bigdata/bench.mjs --file /tmp/tweets_4m.dta --cmds text --textlab text
```

## Not measured here

- A real browser: none could be installed on the test machine. Node uses Chrome's JavaScript engine, so Chrome's
  limits (4 GB JS heap, 512 MB text) are the same, but a tab also spends memory on the page itself, and Chrome or
  macOS may close a tab well before the computer's memory is full. Safari uses another engine with its own limits,
  and is known to reload pages that use a lot of memory.
- The page's screens with a large dataset open (Browse, Variables list, charts): only the console commands and the
  Text tab's engine were timed.
- Your Mac's memory and speed; the do-file was written for Stata 14+ and not run here.
- Timings on this machine include the background Regression-page work from earlier commands (see ² above).
