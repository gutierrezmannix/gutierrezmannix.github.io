// Regression diagnostics (build .130): node --test calculator/tests/diagnostics.test.mjs
// Against R (tests/r/diagnostics-reference.R → tests/data/diagnostics-reference.json: influence.measures, lmtest's
// bptest / resettest / lrtest, White's N·R², linktest by lm and glm) and against what Stata 19 stored for the manual's
// example (tests/stata-cert/results: [R] regress postestimation, example 10 — estat ovtest, hettest, hettest rhs
// mtest(bonf), szroeter rhs mtest(holm), imtest). Uses Stata's auto.dta (downloaded once by the validation runner).
// Stata keeps some intermediate variables of szroeter, ovtest and imtest in float: those agree to 2e-7 (szroeter
// exactly, to 1e-14, when the residuals are rounded to float as Stata stores them).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as V from './validation/runner.mjs';
const R = JSON.parse(fs.readFileSync(new URL('./data/diagnostics-reference.json', import.meta.url), 'utf8'));
const AUTO = 'https://www.stata-press.com/data/r19/auto.dta';
const rel = (a, b) => Math.abs(a - b) / Math.max(1e-300, Math.abs(b));
const maxRel = (a, b) => Math.max(...b.map((v, i) => rel(a[i], v)));
// Stata 19's stored results for the manual's example (tests/stata-cert/results/stata19-2026-12-07, R-regress-post-10)
const ST = { ov: 7.76672389532657359, ovp: .0001617211153285835214, het: 6.501704524545942832, hetp: .01077711245587652938, rhs: 15.59727043539524516,
  each: [15.23631756253917047, 6.151800368801787045, 9.041153757075505837, 6.018062047751158161], bonf: [.0003794459927299081081, .0525113580332691246, .01055875979110489429, .05664075016220411485],
  sz: [17.07465207610067992, 6.151800326168102906, 11.45246506021234367, 6.169945130241813125], holm: [.0001437551760999255981, .0259877277736494626, .002141976647306134338, .0259877277736494626],
  imh: 18.86286949449772976, ims: 11.68565436002516833, imk: 2.325239269528543318, imt: 32.87376312405144319 };

async function auto() { const buf = await V.dataset(AUTO); return buf ? V.open(buf, 'auto.dta') : null; }

test('influence statistics equal R’s influence.measures', async t => {
  const c = await auto(); if (!c) return t.skip('auto.dta not available offline');
  for (const [key, cmd] of [['A', 'regress price weight foreign##c.mpg'], ['B', 'regress price weight mpg']]) {
    await V.run(c, cmd); const e = c.ceE(), D = c.dgDesign(e, 't'), I = c._E.dgInfluence(D.X, D.y, { dfbeta: true }), r = R[key];
    for (const k of ['rstandard', 'rstudent', 'cooksd', 'dfits', 'covratio', 'welsch', 'stdr']) assert.ok(maxRel(Array.from(I[k]), r[k]) < 1e-9, key + ' ' + k + ' ' + maxRel(Array.from(I[k]), r[k]));
    assert.ok(maxRel(Array.from(I.h), r.h) < 1e-11, key + ' leverage');
    // R's columns: (Intercept) first; the calculator's: the constant last
    const P = D.js.length; for (let q = 0; q < P; q++) { const rc = q === D.cons ? 0 : q + 1; assert.ok(maxRel(Array.from(I.dfbeta(q)), r.dfbetas.map(row => row[rc])) < 1e-8, key + ' dfbeta ' + q); }
  }
});

test('Breusch–Pagan, RESET and White equal R (lmtest)', async t => {
  const c = await auto(); if (!c) return t.skip('auto.dta not available offline');
  for (const [key, cmd] of [['A', 'regress price weight foreign##c.mpg'], ['B', 'regress price weight mpg']]) {
    await V.run(c, cmd); const e = c.ceE(), D = c.dgDesign(e, 't'), E = c._E, I = E.dgInfluence(D.X, D.y), r = R[key];
    const fit = D.rows.map((_, i) => [I.fit[i]]), Xn = D.X.map(row => Array.from(row).filter((_, q) => q !== D.cons));
    assert.ok(rel(E.dgHettest(I.e, fit).chi2, r.bp_fitted) < 1e-11, key + ' hettest');
    assert.ok(rel(E.dgHettest(I.e, Xn).chi2, r.bp_rhs) < 1e-11, key + ' hettest rhs');
    Xn[0].forEach((_, j) => assert.ok(rel(E.dgHettest(I.e, Xn.map(row => [row[j]])).chi2, r.bp_each[j]) < 1e-11, key + ' hettest ' + j));
    assert.ok(rel(E.dgHettest(I.e, fit, { mode: 'iid' }).chi2, r.koenker_fitted) < 1e-11, key + ' iid');
    assert.ok(rel(E.dgHettest(I.e, fit, { mode: 'fstat' }).F, r.f_fitted) < 1e-11, key + ' fstat');
    assert.ok(rel(E.dgOvtest(D.X, D.y, I.fit).F, r.reset_fitted) < 1e-9, key + ' ovtest');
    const rh = E.dgOvtest(D.X, D.y, I.fit, { rhs: true, cons: D.cons });
    if (key === 'B') { assert.ok(rel(rh.F, r.reset_rhs) < 1e-9, 'ovtest rhs'); assert.deepEqual([rh.df, rh.df_r], r.reset_rhs_df); }
    const im = E.dgImtest(D.X, I.e, D.cons); assert.ok(rel(im.white.chi2, r.white) < 1e-10, key + ' White'); assert.equal(im.white.df, r.white_df);
  }
});

test('the manual’s example: Stata 19’s stored results', async t => {
  const c = await auto(); if (!c) return t.skip('auto.dta not available offline');
  await V.run(c, 'regress price weight foreign##c.mpg'); const e = c.ceE(), D = c.dgDesign(e, 't'), E = c._E, I = E.dgInfluence(D.X, D.y);
  const Xn = D.X.map(row => Array.from(row).filter((_, q) => q !== D.cons));
  const h = E.dgHettest(I.e, D.rows.map((_, i) => [I.fit[i]])); assert.ok(rel(h.chi2, ST.het) < 1e-12 && rel(h.p, ST.hetp) < 1e-10, 'hettest');
  assert.ok(rel(E.dgHettest(I.e, Xn).chi2, ST.rhs) < 1e-12, 'hettest rhs');
  const each = Xn[0].map((_, j) => E.dgHettest(I.e, Xn.map(row => [row[j]])));
  each.forEach((r, j) => assert.ok(rel(r.chi2, ST.each[j]) < 1e-12, 'mtest ' + j));
  E.dgMtest(each.map(r => r.p), 'bonferroni').forEach((p, j) => assert.ok(rel(p, ST.bonf[j]) < 1e-10, 'bonferroni ' + j));
  const sz = Xn[0].map((_, j) => E.dgSzroeter(I.e, Xn.map(row => row[j])));
  sz.forEach((r, j) => assert.ok(rel(r.chi2, ST.sz[j]) < 2e-7, 'szroeter ' + j));
  Xn[0].forEach((_, j) => assert.ok(rel(E.dgSzroeter(I.e.map(Math.fround), Xn.map(row => row[j])).chi2, ST.sz[j]) < 1e-13, 'szroeter with float residuals ' + j));
  E.dgMtest(sz.map(r => r.p), 'holm').forEach((p, j) => assert.ok(rel(p, ST.holm[j]) < 1e-6, 'holm ' + j));
  E.dgMtest(Xn[0].map((_, j) => E.dgSzroeter(I.e.map(Math.fround), Xn.map(row => row[j])).p), 'holm').forEach((p, j) => assert.ok(rel(p, ST.holm[j]) < 1e-11, 'holm with float residuals ' + j));
  const ov = E.dgOvtest(D.X, D.y, I.fit); assert.ok(rel(ov.F, ST.ov) < 2e-7 && ov.df === 3 && ov.df_r === 66, 'ovtest');
  const im = E.dgImtest(D.X, I.e, D.cons);
  assert.ok(rel(im.het.chi2, ST.imh) < 2e-7 && rel(im.skew.chi2, ST.ims) < 2e-7 && rel(im.kurt.chi2, ST.imk) < 2e-7 && rel(im.total.chi2, ST.imt) < 2e-7, 'imtest');
  assert.deepEqual([im.het.df, im.skew.df, im.kurt.df, im.total.df], [10, 4, 1, 15]);
});

test('console: estat, predict, dfbeta, linktest, estimates store, lrtest, plots', async t => {
  const c = await auto(); if (!c) return t.skip('auto.dta not available offline');
  let r = await V.run(c, 'regress price weight foreign##c.mpg'); assert.ok(!r.error);
  r = await V.run(c, 'estat hettest, rhs mtest(bonf)'); assert.ok(!r.error, r.error);
  assert.match(r.text, /     foreign#\|\n       c\.mpg \|\n    Foreign  \|      6\.02    1   0\.0566\*/);
  assert.match(r.text, /Simultaneous \|     15\.60    4   0\.0036\n-{38}\n\* Bonferroni-adjusted p-values/);
  r = await V.run(c, 'estat imtest'); assert.match(r.text, /  Heteroskedasticity \|      18\.86     10    0\.0420/);
  r = await V.run(c, 'estat ovtest'); assert.match(r.text, /F\(3, 66\) =   7\.77\nProb > F = 0\.0002/);
  for (const [cmd, nm, ref] of [['predict cd, cooksd', 'cd', R.A.cooksd], ['predict lev, leverage', 'lev', R.A.h], ['predict rs, rstudent', 'rs', R.A.rstudent], ['predict rst, rstandard', 'rst', R.A.rstandard], ['predict dfw, dfbeta(weight)', 'dfw', R.A.dfbetas.map(x => x[1])], ['predict dff, dfbeta(1.foreign#c.mpg)', 'dff', R.A.dfbetas.map(x => x[4])], ['predict cr, covratio', 'cr', R.A.covratio], ['predict wd, welsch', 'wd', R.A.welsch]]) {
    r = await V.run(c, cmd); assert.ok(!r.error, cmd + ': ' + r.error); assert.ok(maxRel(Array.from(c.ceNumA(nm)), ref) < 1e-8, cmd);
  }
  r = await V.run(c, 'dfbeta'); assert.match(r.text, /_dfbeta_1: DFBETA weight[\s\S]*_dfbeta_4: DFBETA 1\.foreign#c\.mpg/); assert.ok(maxRel(Array.from(c.ceNumA('_dfbeta_3')), R.A.dfbetas.map(x => x[3])) < 1e-8);
  // lrtest: the full model against price on weight (R: lmtest::lrtest)
  await V.run(c, 'estimates store full'); await V.run(c, 'regress price weight');
  r = await V.run(c, 'lrtest full .'); assert.ok(!r.error, r.error); assert.match(r.text, new RegExp('Assumption: \\. nested within full\\n\\n LR chi2\\(3\\) =  ' + R.lr.chi2.toFixed(2)));
  r = await V.run(c, 'lrtest full'); assert.match(r.text, /LR chi2\(3\)/);
  // linktest after regress and logit: lm / glm on the prediction and its square
  await V.run(c, 'regress price weight mpg'); r = await V.run(c, 'linktest'); assert.ok(!r.error, r.error);
  let e = c.ceE(); assert.ok(maxRel([e.b[0], e.b[1], e.b[2]], R.B.link.slice(1).concat(R.B.link[0])) < 1e-9, 'linktest regress');
  assert.ok(!c._raw.names.includes('_hat'), 'no variables are added');
  await V.run(c, 'logit foreign weight mpg'); r = await V.run(c, 'linktest'); assert.ok(!r.error, r.error); e = c.ceE();
  assert.ok(maxRel([e.b[0], e.b[1], e.b[2]], R.logit_link.b.slice(1).concat(R.logit_link.b[0])) < 1e-6, 'linktest logit');
  // refused, not guessed
  r = await V.run(c, 'estat hettest'); assert.match(r.error, /after regress here/);
  await V.run(c, 'regress price weight mpg [aw=weight]'); r = await V.run(c, 'predict c3, cooksd'); assert.match(r.error, /weighted regression is not available/);
  await V.run(c, 'regress price weight mpg, vce(robust)'); await V.run(c, 'estimates store rob'); r = await V.run(c, 'lrtest rob'); assert.match(r.error, /robust vce/);
  // the plots open the Influence panel of the Regression page
  await V.run(c, 'regress price weight mpg'); r = await V.run(c, 'avplot mpg'); assert.ok(!r.error, r.error); assert.equal(c.state.dg.plot, 'av'); assert.equal(c.state.dg.x, 'mpg'); assert.equal(c.state.rgStep, 6);
  r = await V.run(c, 'lvr2plot'); assert.equal(c.state.dg.plot, 'lvr2');
});

test('the Regression page: Breusch–Pagan, RESET and influence checks', async t => {
  const c = await auto(); if (!c) return t.skip('auto.dta not available offline');
  await V.run(c, 'regress price weight foreign##c.mpg'); const G = c.dgPage(); assert.ok(G && !G.error, G && G.error);
  assert.ok(rel(G.bp.chi2, ST.het) < 1e-12); assert.ok(rel(G.reset.F, ST.ov) < 2e-7);
  assert.ok(G.big.length > 0 && G.drop && G.drop.n === 74 - G.big.length);
  const items = []; assert.equal(c.dgChecks((kind, title) => items.push([kind, title])), true);
  assert.deepEqual(items.map(x => x[1]).slice(0, 2), ['The spread of the errors changes', 'The model may miss a curve or an interaction']);
});
