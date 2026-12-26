# NOTES 6a (rebuild)
DONE: everything in doc.md; tests/part6-6a.test.mjs (12 tests against R; ref.R made the numbers).
NOT MINE and left: contrast (S6-re:20), mlogit with two outcomes (R-hausman-2:2,4,5), i(2/3).x (S6-lags:12) and S6-year2:2 to 5 wait for 6d;
S6-stored:2, S6-weights:11 for 6b; S6-stored:3 and 5, S6-other:17, S6-weights:8 to 10 for 6c. S6-year2:5 needs both.
When 6d is merged add to known-differences.json (part6, numbers) R-hausman-2:4 and 5 (convergence of mlogit: R's glm gives .45910724).
MERGE: console-xt.js xtFit: keep both `...abv.map(...)` (here) and `rm: model !== 'fe'` (6d); e._alias of xtFe has 6d's block after it.
console-post.js ceMargins: the line of 0 (omitted) (here) stands before 6d's relative tolerance. diagnostics.js dgEstTable: widths, lone level, lags (here)
and the split labels of long levels (6d); 6b's ceIcDf in the statistics rows. compare.mjs layoutLines: join the alternatives (6c: tau/rho).
analysis-suite.js: the note saN of the random-effects page (6d may have its own wording: keep one, and panel-review-ra's regular expression).
