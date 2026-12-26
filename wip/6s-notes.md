# NOTES 6s (review of the rules shared by all models, the pages, students' do-files)
- Tools here: shares.mjs CALC manual|cert OUT (shares of variance and of the sum of squares left by each predictor, in every certified model),
  cases.mjs (the same for years, ages, incomes), manual.mjs CALC MANTXT (runs a manual entry and compares line by line), raw.mjs CALC DATA < commands,
  routes.mjs CALC DATA < commands (page's table against the console's), do/d1..d5.do (do-files run in .155 and .156).
- Collinearity: only one fact (year^2, 1996-2020). Two rules fit it: 1 - R2 < 1e-5 (centred), or residual / raw sum of squares < 1e-9 (tol 1 = 1e-9, W. Gould,
  Statalist 9 July 2003). ceRmcoll now asks for both; D.close = kept with less than 1e-4 of the variance: a line of our own says "may".
  Part 7 (S7-collin) decides: if  logit conflict u z`i'  drops more of the v's than  logit conflict u v`i' , the raw rule is right (then: s <= 1e-9 * raw alone).
- Coefficient tables: width 13 with a 13-letter interaction beside a longer one that is split follows the run (S6-lags, regress turnout i.colony##(c.democ c.lgdp));
  the manual (contrast, census3) prints 12. The run decides.
