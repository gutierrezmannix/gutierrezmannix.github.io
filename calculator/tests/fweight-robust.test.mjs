// Build .158: a frequency weight is that many rows. With robust standard errors (and the test of proportional hazards) every model must give what
// the data with each row repeated gives; before, the weight was squared in the middle of the sandwich, and the standard errors were 50 to 70% off.
// Stata: [P] _robust, Methods and formulas (fweights: the sum of w u'u). R: tests/r-code, case X-w-1.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as V from './validation/runner.mjs';
const T = fs.readFileSync(new URL('./stata-cert/data/gm26_pages.csv', import.meta.url), 'utf8').trim().split('\n'), io = T[0].split(',').indexOf('ord');
const big = [T[0], ...T.slice(1).flatMap(r => Array(Number(r.split(',')[io])).fill(r))].join('\n') + '\n';
const open = t => V.open(Buffer.from(t), 'data.csv'), est = c => { const e = c.ceE(); return [...Array.from(e.b), ...e.V.map((r, j) => Math.sqrt(r[j]))]; };
const far = (p, q) => Math.max(...p.map((v, i) => Math.abs(v - q[i]) / Math.max(1e-9, Math.abs(q[i]))));
const pair = async (setup = []) => { const a = await open(T.join('\n') + '\n'), b = await open(big); for (const [x, y] of setup) { await V.run(a, x); await V.run(b, y); } return [a, b]; };
const both = async ([a, b], w, r) => { const x = await V.run(a, w), y = await V.run(b, r); assert.equal(x.error || '', '', w); assert.equal(y.error || '', '', r); return [x, y]; };

test('models with frequency weights and robust standard errors: the same as the repeated rows', async () => {
  const p = await pair();
  for (const [m, tol] of [['probit bin y x1 #, vce(robust)', 1e-9], ['nbreg cnt x1 #, vce(robust)', 1e-9], ['oprobit gnum y #, vce(robust)', 1e-9], ['glm cnt x1 #, family(poisson) vce(robust)', 1e-9], ['glm y x1 #, family(gaussian) vce(robust)', 1e-9],
    ['areg y x1 #, absorb(gnum) vce(robust)', 1e-9], ['tpoisson cnt x1 if cnt > 0 #, vce(robust)', 1e-9], ['tnbreg cnt x1 if cnt > 0 #, vce(robust)', 1e-6], ['probit bin y x1 #, vce(cluster id)', 1e-9], ['probit bin y x1 #', 1e-9]]) {
    await both(p, m.replace('#', '[fw=ord]'), m.replace(' #', '')); assert.ok(far(est(p[0]), est(p[1])) < tol, m + ': ' + far(est(p[0]), est(p[1]))); }
});
test('survival models with frequency weights: robust errors and the test of proportional hazards', async () => {
  const p = await pair([['stset dur [fw=ord], failure(event)', 'stset dur, failure(event)']]);
  for (const m of ['stcox x1 x2, vce(robust)', 'streg x1, distribution(weibull) vce(robust)', 'streg x1, distribution(lognormal) vce(robust)', 'streg x1, distribution(exponential) vce(cluster id)', 'stcox x1 x2']) { await both(p, m, m); assert.ok(far(est(p[0]), est(p[1])) < 1e-9, m); }
  for (const q of ['estat phtest', 'estat phtest, detail', 'estat phtest, rank detail', 'estat phtest, km', 'estat phtest, log']) { const [x, y] = await both(p, q, q); assert.equal(x.text, y.text, q); }
});
test('the R code of these models runs on the repeated rows', async () => {
  const [a] = await pair(), r = await V.run(a, 'probit bin y x1 if time < 5 [fw=ord], vce(robust)'), t = r.added.map(d => a.cmdText(d, 'r') || d.r).join('\n');
  assert.match(t, /dw <- subset\(df, time < 5\); dw <- dw\[rep\(seq_len\(nrow\(dw\)\), pmax\(0, dw\$ord, na\.rm = TRUE\)\), \]/); assert.match(t, /m <- glm\(bin ~ y \+ x1, .*data = dw, epsilon/); assert.doesNotMatch(t, /weights = ord/);
});
// two numbers the comparison with the Stata 19 log of part 5 did not read before this build (compare.mjs, compareDigits)
test('var without a constant: R-squared about zero; lassogof without if: every row of the data', async () => {
  const c = await open(T.join('\n') + '\n'); await V.run(c, 'keep if id == 1 | id == 2'); await V.run(c, 'generate tt = _n'); await V.run(c, 'tsset tt');
  const r = await V.run(c, 'var y x1, lags(1) noconstant'); assert.match(r.text, /^y +2 +4\.82118 +0\.7136 /m); assert.match(r.text, /^x1 +2 +3\.39347 +0\.6955 /m);   // R: summary(lm(y[-1] ~ 0 + y[-n] + x[-n]))$r.squared = 0.7136197
  const l = await open(T.join('\n') + '\n'); await V.run(l, 'lasso linear y x1 x2 if time <= 3, rseed(1729)'); const g = await V.run(l, 'lassogof, postselection'); assert.match(g.text, / 2\.036048 +0\.5860 +150/);   // Stata 19, part 5 (S5-pow-lassofix)
});
