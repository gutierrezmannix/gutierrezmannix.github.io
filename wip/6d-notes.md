# 6d notes (rebuild)
- edits are made by the scripts xt/6d/p/NN.py (exact replacements).
- rm: ceDesign { rm: true } -> ceRmcoll (centred 1-R2 below 1e-5); labels: ceIxLab, cePadW, ceIxLong; ceAdjPad; cePsd (multiway).
- contrast: src/console-models.js czCoTerm, czCoOp, czContrast, czCoWald, czCoEff. Exact columns of the manual's outputs: xt/6d/pc.py PDF PAGES (pdfminer).
  Manual data (cholesterol, bpchange, hospital, sat, cholesterol2, cholesterol3): every output of examples 1 to 12 tried agrees.
- mixed, melogit, mlogit: cpRmDrop (console-page.js) takes the terms out, this._cpOmit gives asCoefRows their lines.
- Regression page: regNear + regFix (analysis-suite.js); cePageCheck sends such a logit/poisson/ologit typed in the console to the console's own fit.
- R references of tests/part6-6d.test.mjs: xt/6d/r/c.R, c2.R.
- S6-year2:2 needs 6a's re sa; S6-year2:11 is 6b's; S6-lags 3, 6 are 6a's.
- ask: threshold loop over the mean of x (1 - R2 = 170/m^2 for t = -50..50).
