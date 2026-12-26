# Notes, 6b (rebuild of 26 December 2026)

- All the rules of rules/6b_doc.txt and of the second half of rules/reports_a_b_full.txt are in the code; none was derived again.
- src/console-xtd.js: xdSum, xdTab, xdTrans, xdDescribe, xdSample (aweights, order of the rows), new xdAll (all the rows sorted by panel and
  time) and xdPairs (pairs of consecutive periods), xdPcse, xdRcode (weights), xdGls (generalized inverse, iterate(300), igls with corr()).
- src/console-post.js: new ceInvP and ceIcDf; ceTestShow, ceWaldAll, estat ic, ceAfterW, the label of predict and of margins.
- src/console-ts.js ctWald, src/console-st.js cvWald: ceInvP. src/diagnostics.js: ceIcDf in three places. src/console-data.js: codes 199 and 459.
- The Wald helper of xtreg, cre (src/console-xt.js) still uses ceInvsym: it belongs to 6a.
- The references of tests/part6-6b.test.mjs come from the formulas written out in R (xtpcse, xtgls, the pivot order) on made-up data.
