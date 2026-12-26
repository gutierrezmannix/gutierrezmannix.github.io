# notes 6r (review of the panel commands)
- helpers in xt/6r: t.sh DATA LINES [old] < commands; num.sh (cmd ;; expr, expr at full precision); cmp.sh FILE DATA + dd.py (old against new build); tm.sh (time); tr.mjs, dec.mjs (trace of xlMax); ed.py (exact replacements); b.sh build; c.sh commit and save. Data: mk.R, hard.R, sizes.R.
- FIXED: xtpoisson, normal (published build too): the quadrature points collapsed on one point of a panel with large counts -> false maximum. Exact integral (xlQuadF exact) as referee when sigma_u is large; notes under the table.
- absorb(): b, se, sigma_u, ll agree with lm() with all dummies (6 models). dfabsorb: manual [R] areg gives m1+m2-k.
- pivot order of the Wald test: second witness = [R] test, technical note after example 10 (Constraint 2 dropped, F 1.82).
