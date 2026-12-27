# NOTES 6s (review of the rules shared by all models, the pages, students' do-files)
- Tools here: shares.mjs CALC manual|cert OUT (shares of variance and of the sum of squares left by each predictor, in every certified model),
  cases.mjs (the same for years, ages, incomes), manual.mjs CALC MANTXT (runs a manual entry and compares line by line), raw.mjs CALC DATA < commands,
  routes.mjs CALC DATA < commands (page's table against the console's), do/d1..d5.do (do-files run in .155 and .156).
- Collinearity: only one fact (year^2, 1996-2020). Two rules fit it: 1 - R2 < 1e-5 (centred), or residual / raw sum of squares < 1e-9 (tol 1 = 1e-9, W. Gould,
  Statalist 9 July 2003). ceRmcoll now asks for both; D.close = kept with less than 1e-4 of the variance: a line of our own says "may".
  Part 7 (S7-collin) decides: if  logit conflict u z`i'  drops more of the v's than  logit conflict u v`i' , the raw rule is right (then: s <= 1e-9 * raw alone).
- Coefficient tables: width 13 with a 13-letter interaction beside a longer one that is split follows the run (S6-lags, regress turnout i.colony##(c.democ c.lgdp));
  the manual (contrast, census3) prints 12. The run decides.
- Part 7 should get part7-add.do (this folder): with the raw rule every loop of S7-collin-cmds keeps all 17 v's (u has mean 171.5: raw share .25 r), so it cannot tell the
  commands apart; the shift loop (s = year - 2008 + m, i.colony##c.s and c.s##c.s) can. Centred rule: i.colony##c.s goes out from m = 2800; raw rule: from m = 256000.
- Five do-files (xt/6s/do/d1..d5.do), 143 commands: every difference between .155 and .156 read and intended.

## part7-add.do (to add to part 7)
```
quietly xtset cid year
foreach m of numlist 500 700 1000 1400 2000 2800 4000 5600 8000 16000 32000 64000 90000 128000 181000 256000 362000 512000 1000000 {
    quietly generate double s = year - 2008 + `m'
    capture quietly logit conflict i.colony##c.s
    display "ix `m' rc " _rc " rank " e(rank) " ll " %12.6f e(ll)
    capture quietly logit conflict c.s##c.s
    display "sq `m' rc " _rc " rank " e(rank) " ll " %12.6f e(ll)
    drop s
}
foreach c in "probit conflict" "poisson protests" "nbreg protests" "glm turnout" "ologit regime" "oprobit regime" "mlogit protests" "xtlogit conflict" "xtprobit conflict" "xtreg turnout" "xtgee turnout" "regress turnout" {
    foreach m of numlist 1000 1400 2000 2800 4000 64000 128000 256000 {
        quietly generate double s = year - 2008 + `m'
        capture quietly `c' i.colony##c.s if protests < 3
        display "`c' `m' rc " _rc " rank " e(rank) " ll " %12.6f e(ll)
        drop s
    }
}
foreach m of numlist 1000 1400 2000 2800 4000 64000 128000 256000 {
    quietly generate double s = year - 2008 + `m'
    capture quietly mixed turnout i.colony##c.s || cid:
    display "mixed `m' rc " _rc " rank " e(rank) " ll " %12.6f e(ll)
    capture quietly xtreg turnout i.colony##c.s, mle
    display "mle `m' rc " _rc " rank " e(rank) " ll " %12.6f e(ll)
    capture quietly clogit conflict i.colony##c.s, group(cid)
    display "clogit `m' rc " _rc " rank " e(rank) " ll " %12.6f e(ll)
    drop s
}
```
