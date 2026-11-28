# Text analysis: second audit — build 2026-11-28.116

A second audit ran the R code of every remaining view in R (quanteda, seededlda, quanteda.textmodels), on the
601-text corpus and its messy copy. A browser sweep also walked the tab with odd files: blank texts, emoji or
links only, numbers as text, three rows, one group, French, Russian, sentences, 20,000 rows and a phone screen.

**The R code now reproduces the page.** Each piece was run in R and compared with the page, text by text:
- *Recipe.*
  - Texts with no text are marked (`blank`) and left out of every count.
  - `nw` counts words as the page does: links, numbers, #tags, @names and emoji are not counted.
  - Numbers and emoji stay in the tokens when Clean keeps them. "10:30" stays one token.
  - The sentence unit splits the texts the same way, so every sentence is a document. Saved variables add the
    sentences up for each row.
  - Kept links lose trailing punctuation, as on the page. Lemmas come from the same lookup table.
  - The current subgroup is applied (`in_sub`).
- *In context* (exclusions and phrases), *Connections* (same-text links count texts, ties in the page's order),
  *Clusters* (the words mode), *Over time* (blank texts left out; text length from `nw`, kept words or
  characters), *Sentiment*, *Classify* and *Topics* all match. KWIC counts, network links (0 of 741 differ),
  periods and sentiment are equal. Classify gives the same prediction for 600 of 600 texts; blank labels are
  missing, not a class.
- *Topics.*
  - The model uses only texts with words.
  - A pooled model gives each text its topics with `textmodel_lda(model = )`, as the page folds them in.
  - A text with no word in the topic vocabulary has no topic shares (`NA`), as on the page. Before, R gave it
    equal shares.
- *Saved variables.* Every kind was checked column by column against the page:
  - the kinds: counts, 1/0, per 100 words, share of kept words, words, kept words, topics, sentiment, predicted
    label and its probability;
  - in row and sentence mode, for all rows and for a subgroup, with and without a dictionary, and with pooled
    topics.

  All match. Topic values differ only because R draws its own random numbers; which texts have a topic matches.
  In sentence mode, a subgroup now covers each sentence of its row (it was applied to the wrong lengths). A tie
  between predicted labels goes to the label seen first in the data, as on the page (R had taken the
  alphabetical first).
- *Phrases* list only sequences whose words go together more often than chance (λ > 0), on the page and in the
  R code (`co <- co[co$lambda > 0, ]`). Counts, λ and z match. On the test corpus no 3-word sequence has λ > 0.
  For three words, λ compares the sequence with what its word pairs predict, so the page says no phrase was
  found and suggests 2-word phrases.

**Fixed on the page.**
- *LIWC dictionaries (.dic)* no longer crash. Entries may be "word, then a tab, then the ids" or "word ids";
  multi-word entries need the tab; LIWC's conditional entries are skipped. The categories and words are those
  of quanteda's `dictionary(file = )`.
- *Stopwords: None* stays none. It used to fall back to the detected language.
- *Reading ease* is given for English (Flesch) and Spanish (Fernández-Huerta) only. Other languages show "—"
  instead of a Spanish score.
- *Word cloud.*
  - Asking for n bands gives n when the counts allow it.
  - When words do not fit, the cloud is laid out again a size smaller, up to three times.
  - Colour by group or by category says what it needs when there is no group or no dictionary.
- *Save.*
  - The share column is the share of kept words ("Share of kept words (%)"), as its R code.
  - The fitted classifier is no longer lost when variables are added, so Save no longer asks to run Classify
    again.
  - In sentence mode, shares, scores and probabilities are averaged over a row's sentences; labels go by
    majority.
- *Search and dictionary keys.* `crisis -crisis económica` (no comma) reads as "crisis, minus the phrase
  crisis económica"; the help mentions commas.
- *Messages.*
  - A text column with no words says so, instead of "Spanish detected". Different words counts words only.
  - One candidate column is a question, not "several columns", and empty or numeric text-like columns are
    named.
  - "Nothing is left after cleaning" names what Clean removed.
  - Compare groups says when no word sets the groups apart. The counts beside each group leave out blank
    texts.
  - The Phrases view of Words says when nothing has been joined.
  - Topics says why Run is off (fewer than 5 words pass the vocabulary limits) and warns when the vocabulary is
    small for the number of topics.
  - An Over time range with nothing in it shows a message, not empty axes.
- *Sentence mode wording.* The Texts step says "each sentence is one document", counts sentences ("from N rows")
  and counts dates by row.
- *Plurals:* 1 row, 1 text, 1 word, 1 time.
- *Phones:* charts scroll sideways inside their box (at least 560 px wide), so their text keeps a readable size.
  The page itself does not scroll sideways.
- *Screen readers:* the Join buttons are named "Join <phrase>".

The sweep's report that opening a passage resets the In context table's scroll was the test's own click:
Playwright scrolled to an off-screen point. A real click keeps the scroll position.

`tests/text-lab-audit116.test.mjs` checks these fixes:
- the LIWC import, the " -word" rule, "None" stopwords, band counts and reading ease by language;
- sentence-mode totals against row mode, the classifier kept after saving, the topics messages and R line;
- the λ > 0 rule, the Texts-step wording and the phone chart box.

# Text analysis: audit against quanteda — build 2026-11-28.115

An audit compared the Text analysis tab with quanteda 4, quanteda.textstats 0.97.2, quanteda.textmodels 0.9.10,
seededlda 1.4.4 and nsyllable 1.0.1. It used a 601-text Spanish test corpus and a "messy" copy with:
- quotes, parentheses, `$` `%` `<` `>`, times and decimals;
- hyphens, non-breaking hyphens and unspaced dashes;
- `Https://` links, `tod@s`, skin-tone emoji and flags, line breaks.

**Already exact.** Dictionary and sentiment counts, Wordscores, correspondence analysis, Naive Bayes (600 of 600
predictions and their probabilities), MATTR, clustering heights, cuts and cophenetic correlation, and the
collocation λ and z given the same tokens. LDA recovered the planted topics in 98.5–99.3% of texts (seededlda:
98.8–99.5%).

**Fixed in this build.**
- *Wordfish* now follows `textmodel_wordfish`:
  - Priors: the default `priors = c(Inf, Inf, 3, 1)` are prior SDs, which means flat priors on α and ψ and
    β ~ N(0, 3²). The page had put sd 3 on ψ and sd 1 on β.
  - Scaling: α is centred and θ standardised with the sample SD every iteration.
  - SEs come from the (α, θ) information; the old SEs ignored α.
  - Orientation: the first two groups shown fix the left–right direction (`dir`), which the R code passes by
    name.
  - Before, positions were about 8% too spread out, word weights β about 40% too small (so the end-word lists
    could change) and the intervals 39% too wide. They now match quanteda to 3·10⁻⁵.
- *Keyness* uses `textstat_keyness`'s defaults (keyness.cpp):
  - χ² gets the 0.5 Yates correction only when |ad − bc| ≥ N/2 and an expected count is below 5; before it was
    always applied.
  - The LR adjusts its cells the same way, with no Williams correction (before: Williams always); PMI adds 10⁻⁹,
    as quanteda.
  - The exact test reports `fisher.test`'s conditional maximum-likelihood odds ratio (before: the sample odds
    ratio), and words are ranked by it. The chart still draws the finite log odds ratio with +0.5.
  - The values now match quanteda to 10⁻¹⁴ (common words were about 2% off). The exact-test odds ratios match to
    10⁻⁴, the tolerance of `fisher.test`'s own root finder (the page's root is the tighter one). The R code orders
    ties as the page does.
- *Links* starting with capitals (`Https://`, `WWW.`) are links; they used to leave "https" and "co" as words.
  Unicode hyphens (U+2010, U+2011) join a word like `-`.
- *English reading ease* uses nsyllable's dictionary (`src/text-lab-syl.mjs`: the 27,261 words whose count is not
  the number of vowel groups), else the vowel groups, else 1, as `textstat_readability`. The test sentences went
  from 63.6 and 19.0 to quanteda's 57.1 and 10.6. Letters per word now averages over texts that have words.
- *Dendrogram leaf order* follows `hclust` (a single item before a cluster, the earlier cluster first).
- *The R code reproduces the page.* Each piece below was run in R on both corpora; all match exactly.
  - **The cleaning recipe.** Every word count and every text's token count matches, over five recipes (accents,
    stems, split hyphens, hashtags as words, joined phrases, emoji kept). The code now:
    - keeps `tod@s` as one word;
    - treats links as one token and removes emoji and flags;
    - drops `$ < >`, splits `U.S.` and `mil–millones`;
    - applies the minimum length to words only (not to emoji, numbers or tags);
    - stems words only, from their accented spelling when accents are ignored;
    - turns only #hashtags into words when tags count as words (quanteda's `split_tags` also changed
      @mentions);
    - joins phrases only within a sentence and never across a removed link, tag, number or emoji.
  - **Phrases.** Each sentence piece is its own text, so `textstat_collocations` sees the same word sequences. λ
    and z agree to 10⁻¹⁴; with padding, quanteda also counts the sequences that touch a gap.
  - **Text statistics.** Words, different words, sentences, letters per word, MATTR and Flesch / Fernández-Huerta
    match text by text. Fernández-Huerta is written out, since quanteda has no Spanish formula.
  - **Scale.** The same groups (100+ words) and the same words (the 1,000 most used that 2+ groups use) go to
    `textmodel_wordfish`, `textmodel_wordscores` and `textmodel_ca`.
  - **Keyness and dictionaries** run on the recipe and match.

`tests/sem-text-audit.test.mjs` checks Wordfish, keyness, leaf order, syllables, Flesch and links against stored
quanteda values.

# Text analysis (Design A) and Excel files — build 2026-10-31.49

Tests → Text analysis is rebuilt as five steps that follow quanteda's order
(corpus → tokens → dfm → statistics and models). Everything runs inside
`index.html`, offline, with heavy work in the background worker.

| Step | What it does | quanteda equivalent |
|---|---|---|
| 1 Texts | text, group and date columns; each row or each sentence; language detected; warnings (Excel's 32,767-character cell limit, blank rows, groups that differ only in capitals, date order) | `corpus()`, `corpus_reshape()` |
| 2 Clean | links, numbers, emoji, @mentions, #hashtags, hyphens; accents (ignore keeps ñ/ç); stopwords in 15 languages (Snowball or stopwords-iso) plus your own list (import/export, × in any table); stems (Snowball es/en) or lemmas (es/en/pt/fr); joined phrases with suggestions; rare/common word trimming; live preview of one text | `tokens(remove_*)`, `tokens_remove(stopwords())`, `tokens_compound(phrase())`, `tokens_wordstem()`, `tokens_replace()`, `dfm_trim()` |
| 3 Explore | Words (table + word cloud with colour rules by frequency bands / group / dictionary category, split by any column, comparison cloud, bar chart); Phrases; Compare groups (keyness); In context (kwic with match lists); Over time; Connections (network); Clusters (dendrogram); Text stats | `textstat_frequency`, `textplot_wordcloud(comparison =)`, `textstat_collocations`, `textstat_keyness` + `textplot_keyness`, `kwic`, `fcm` + `textplot_network`, `textstat_simil/dist` + `hclust`, `textstat_lexdiv`, `textstat_readability` |
| 4 Measure | Dictionary (glob `*` `?`, phrases, `-exclusions`, untick false matches, accents, LIWC/YAML/Lexicoder import, precision check); Sentiment (polarity, valence); Topics (LDA and seeded LDA, choose k by divergence, 3-seed stability, pooling); Classify (Naive Bayes); Scale (Wordfish, Wordscores, CA) | `dictionary`, `tokens_lookup(nested_scope = "key")`, `quanteda.sentiment`, `seededlda::textmodel_lda/seededlda`, `divergence`, `textmodel_nb`, `textmodel_wordfish/wordscores/ca` |
| 5 Save | per category: count, 1/0, per 100 words, share; word counts; main topic + shares; sentiment; predicted label; clusters; all rows or the subgroup; preview and an automatic totals check; R code that recreates the columns | `convert(dfm(tokens_lookup()), to = "data.frame")` |

Over time opens on the number of texts (e.g. tweets) per day, week, month, quarter or year, one
line per author; empty periods count as 0 and each line runs from that author's first to last text.
It also compares authors and words/categories together: one line per author, one line per
word / category, one chart per author (lines = words, categories or variables) or one chart per
word / category (lines = authors). Items can be the words of a search (each its own line), all
dictionary categories, or saved variables (d_economia, d_salud_any, …) from the second dropdown.
The Dictionary results include the same timeline and a category cloud, shown by default: each
category sized in proportion to its mentions, texts or % of texts (one cloud per author on a common
scale), or the words inside each category coloured by category.

**Word cloud colours (build .102).** Explore → Words → Colour by *Frequency bands* lists every band as a range: *50,000 or more*, *30,000–49,999*, *under 30,000 · everything else*. Type the lower edge of a band (Enter), pick its colour, add or remove bands, or choose *Number of bands* (2–7) to split the words again at round values. *Colour scale* recolours all bands at once, top band first (Classic, Red → yellow → green, Heat, Greens, Blues, Purples, Viridis, Greys); *Reverse colours* flips it. Bands can count times used, % of texts or rank (top 10, ranks 11–30 …; rank colouring was one colour before this build). The picture carries a legend of the ranges (Show / Hide), and the recipe R code adds a ggwordcloud version with the same `cut()` breaks and colours.

**Show from … to (build .101).** Under every Over time chart, two dropdowns narrow the time axis to the periods you pick (in the unit shown: years, quarters, months …), and *Show everything* restores it. Only the chart is cut; the counts inside each period are unchanged, the R code adds the same filter on `period`, and a range set by month is kept when you come back to months but does not apply to years.

**Plot by (builds .79–.80).** Explore → Over time and the Dictionary timeline have a **Plot by** box: pick the
column with the authors (president, party, outlet …) to get one line per author, or *none — all texts together* for a
single line. There is no separate "one line per …" switch any more: the variable you pick decides. When several words
or categories are plotted, a **Layout** choice (one line per word, one chart per author, one chart per word) appears.
It is the same setting as *Groups to compare* in step 1, so it can be set in either place.

**Number of texts and searches over time (builds .80–.82).** With Show = *Number of texts*, **As** offers *Count* and
*% of all texts* (each line's texts spread over the periods). A search typed in any tab (or a word clicked in a table)
switches Over time from *Number of texts* to that search, with the same **As** choices as the Measure timeline:
*% of texts*, *Count* and *Per 10k words*. A dictionary category or saved variable already on show is left as it is.
(The *100% per year* option of build .80 was removed in .82.)

**Search in Over time and Connections (build .81).** Both tabs now have the same **Search** box as *In context*
(it is one search: typing it in any of the three changes it everywhere), with the list of the word forms it matched
so you can untick the ones that do not belong.
- *Over time*: typing a search switches **Show** to it, e.g. `corrup*` plotted by president as % of texts, count or
  per 10k words.
- *Connections*: the search becomes one node (all its ticked forms) in the middle, linked to the words that stand
  out most with it — words used more in the texts that use it (*Same text*) or within 5 words of it (*Within 5 words*)
  than elsewhere (keyness, χ², as `textstat_keyness`). Ranking by keyness rather than raw co-occurrence keeps common
  words (entonces, va, pues) from filling the chart. When the search is in most texts, *Same text* mostly contrasts
  long with short texts, and the page says so. Checked against quanteda 4.5.1 on the mañaneras sample: the same 39
  words in both modes, the strongest eight in the same order (window: impunidad, acabar, régimen, desterrar, combate,
  cero, actos, imperaba). The R code under the chart reproduces it.

**Audit (build .83).** A student was simulated through every step and sub-tab on the mañaneras sample (2,198 long
transcript parts) and on 30,932 tweets: no page errors, and the numbers agree across tabs (a search's mentions in
*In context* = the sum of its *Over time* counts = its dictionary category = the saved variable; texts per period add
up to all texts with a date). Every R block the page shows was then run in R (quanteda 4.5.1) on both files; fixes:
- *Over time* with one search word wrote an empty dictionary; it now writes the search (accents folded like the
  recipe, unticked forms removed) and matches the measure shown: % of texts, count, or per 10,000 words. The
  dictionary timeline's *Per 10k words* R code divided by the words, too.
- Column names with spaces (`Author Username`) broke Compare groups, Scale and topic pooling; they are quoted now,
  and CSV files are read with `check.names = FALSE` so the names stay as they are.
- *Clusters* by group × year and *Topics* pooled by group × month build the grouping with `interaction()`.
- *Connections* selects its words before `fcm()` (the full fcm ran out of memory on the transcripts).
- *Phrases* no longer overwrites `toks`; *Text stats* skips texts under 50 words for MATTR (it failed on empty rows);
  *In context* folds accents in the pattern.
- The *Check accuracy* sample in Measure scrolls inside its panel instead of spilling past it; clearing the search
  sends *Over time* back to the number of texts.

**See one text change, folded (build .84).** In Clean, the word-by-word *After cleaning* view starts closed: its
one-line summary gives the counts (e.g. 2,035 of 4,556 words kept · 2,488 common words · 33 removed). Opened, the words
scroll inside a 420-pixel window; the choice stays while you step through texts. A long transcript no longer fills the page.

**Audit 2 (build .85).** A second simulated student went through every cleaning option (stems, lemmas, extended
stopwords, accents kept, 3+ letters, hashtags as words, rare/common trim and back), sentence units, the IF subgroup, all
four Compare-groups measures, search edge cases (phrases, `-word`, `#*`, `@*`, no match, several words), clusters by
groups / texts / words, sentiment, seeded and pooled topics, Classify, Scale and Save, on the 202 mañaneras (.xlsx), the
same data as a Stata .dta with a labelled president variable and a %td date, and the 30,932 tweets. Every R block the
page showed was then run in R on all three files (25 per file, all run). Fixes:
- *Sentiment* with a subgroup drew a bar for a group with no texts (page errors); such groups are left out, and bar
  charts never draw a missing value. Long value notes no longer run off the chart.
- *Classify*: with only one label in the subgroup it now says so (the accuracy and baseline were computed on different
  rows); the baseline uses the subgroup's labelled texts; Save uses the Classify run that matches the current settings.
- *Scale* needs 3 groups with 100+ words; with fewer (e.g. in a subgroup) it says so instead of drawing empty points.
- *Fisher exact*: words only one group uses showed an odds ratio of "1,000,000,000" and the other group's words never
  appeared. Words are now ranked and drawn by the log odds ratio (+0.5), the table shows the odds ratio (∞ when
  infinite), and the R code ranks and plots the same way. Long #hashtags fit in the keyness chart.
- R recipe: Stata files are read with `haven::read_dta` (value labels as text), tab files with `read.delim`; Excel's empty
  trailing rows are dropped; groups that differ only in capital letters are merged as on the page.
- R code: sentiment and word scores in plain quanteda (quanteda.sentiment is not on CRAN); clusters of texts use the
  page's even sample of texts with 5+ words; clusters of words use a symmetric co-occurrence matrix; clusters of groups
  keep groups with 200+ words; the number of clusters never exceeds what R allows.
- Save says whether its totals check covers all rows or only the subgroup.

Every chart downloads as SVG (fonts embedded) or PNG at 150/300/600 dpi (with the dpi stored in the file).
"Recipe · R code" shows the quanteda script for the current cleaning.

## Fixes to the old tab

Accents broke matching ("economia" found 0 tweets, 313 when accents are ignored); keywords were not
Unicode-normalised; overlapping keywords were double counted; `#hashtag`, `covid-19` and `*terror*`
keywords never matched; links became "https"/"co" words; inclusive spellings (tod@s) were split;
variable names lost accented letters (d_econom_a) and could pass Stata's 32-character limit; two
categories with the same name overwrote each other; the R code could not reproduce the counts.

## Checked with R

`tests/r/text-lab-dictionary.R` counts a dictionary independently in R. On the tweets CSV (30,932 texts) and the
Mañaneras Excel file (202 speeches) it gives exactly the calculator’s mentions and texts ≥ 1 for all categories.
Two rules matter and are shown under the keyword box: a hashtag counts as its word (`covid*` also counts `#covid19`;
write `#covid19` to count only the hashtag), and hyphenated words stay whole (`vida-salud`), as in quanteda.

## Excel

`.xlsx`/`.xlsm` load like CSV: shared and inline strings, rich text, numbers, booleans, errors
(missing), formulas' cached values, 1900/1904 dates and date/time formats, hidden sheets, a sheet
picker under Data information, ZIP64, native or pure-JS inflate. Old `.xls`, `.xlsb` and `.ods`
files get a clear message asking to save as .xlsx or CSV.

## Build and test

```sh
python3 calculator/tools/build.py
node --test calculator/tests/text-lab.test.mjs calculator/tests/text-lab-component.test.mjs calculator/tests/xlsx.test.mjs
GM26_TEST_XLSX=/path/to/workbook.xlsx node --test calculator/tests/xlsx.test.mjs
GM26_TEXT_FILES="/path/tweets.csv,/path/speeches.xlsx" NODE_PATH=$(npm root -g) node calculator/tests/text-lab-e2e.cjs
```

Validation: the Snowball stemmers match the reference implementation on 3,000 Spanish and 183
English words; stopword lists are quanteda's own (`stopwords` package data); keyness, collocations
(λ, z), hclust heights and cophenetic correlation are checked against hand computations; the
browser test walks every step on a CSV and an Excel file and checks that saved columns add up to
the dictionary table.

Sources: `src/text-lab*.{mjs,js,css}`, `src/xlsx-reader.mjs`, `src/lemmas/` (spaCy lookup tables,
MIT), `tools/text_lab.py`.

## Build .92 — the text column is chosen only when it is obvious

Before: opening the tab chose the text column silently (a column named `text`, `texto`, `tweet`, … or else the one with
the most words) and started reading it, and also chose the date and the groups by their names. Nothing said so, and a
file with two long text columns (Excel splits texts over 32,767 characters into `text` and `text1`; a transcript and a
summary) got a guess.

Now (`tlAutoPick`, `tlAutoNotes` in `src/text-lab.js`):

| Column | Chosen when | Otherwise |
| --- | --- | --- |
| Text | it is the only column with sentences (3 or more words per row), or it has 3 times the words of the next | buttons for the real contenders (a tenth of the longest or more), e.g. *text · 5,357 words per row* / *text1 · 5,234*; nothing is read until one is picked |
| Groups | exactly one column is named like a group (party, author, speaker, user, source, **president, candidate, account, outlet**…) with 2–60 values | buttons when there are several; none when there is none (optional) |
| Date | exactly one column is named like a date | buttons when there are several (optional) |

What was chosen is said under the pickers, with the reason, while it is still the choice: *Chosen for you: Text as the
text — far longer texts than any other column (27 words per row; next: Source, 4.7 words per row); Created At as the
date — named like a date. Change them above if they are not right.* A restored session keeps its own choices.

On the files used for testing: the tweets and *The_Mananeras_Data* open ready (with the notice); *MananerasSA* (text /
text1) and a file with a transcript and a summary ask first. Tests: `tests/text-lab-autopick.test.mjs`;
`tests/text-lab-e2e.cjs` logs what was chosen or asked and answers the question as a person would.

## Build .98 — In context, Over time and the Measure timeline

Tested on *mananeras.dta* (288 conferences, AMLO and Sheinbaum, 2018–2026).

**In context (kwic)**

- The row number is the row in the loaded data (the Data tab's numbering). It is now a link: clicking *row 42* opens
  the Data tab at that row with the text column in view.
- Each side is as wide as its words need (about 62 px a word), so 12 or 20 words each side are no longer cut. The
  table scrolls sideways, with the keyword in the middle when it opens; the row column stays pinned on the left.
- Clicking a line shows the passage around it (60 words each side, from the original text) under that line; clicking
  again closes it.

**Over time**

- *Length of the texts* (Show) charts how long the texts are: all words before cleaning, words kept after cleaning, or
  characters; as the mean or median per text, or the total per period; a line per group with Plot by. The old *Words
  per text* (after cleaning only) is one of its options. R: `ntoken(toks)`, `ntoken(toks_clean)` or `nchar(df$text)`
  with `aggregate(..., FUN = mean | median | sum)`.
- Layouts with several words and a group column:
  - **One line per word, *group* marked** (the default): each word is one line across the whole period; the groups'
    eras (where each group's texts begin and end) are drawn as brackets with their names, with a dashed line where one
    group's era ends and the next begins. Made for presidents, legislatures and other groups that follow one another.
  - **Word × group**: a line per combination, colour by word and dashes by group, labelled *brasil · Sheinbaum*. For
    groups that overlap in time (parties, outlets).
  - *One line per word, groups pooled*, *One chart per group*, *One chart per word* and *All together* as before.
- End labels always sit in the right margin; a line that ends early (a president who left office) gets a dotted
  leader from its last point, so labels no longer sit over other lines.

**Measure → Timeline** uses the same layouts (with *category* instead of *word*): *All categories* no longer means one
chart per group; the default is one chart with a line per category and the groups' eras marked.

Tests: `tests/text-lab-component.test.mjs` (the layouts, eras and dashes, the length options and their R code, the row
link and the passage); `tests/text-lab-e2e.cjs` in a browser.
