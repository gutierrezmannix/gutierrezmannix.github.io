// Build .154, second round of the model fixes: what Stata 19 printed in the check pack's part 5 (its log), and the manuals' own
// examples where the log has none.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as V from './validation/runner.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), pages = fs.readFileSync(path.join(HERE, 'stata-cert/data/gm26_pages.csv'));
const web = async f => { const b = await V.dataset('https://www.stata-press.com/data/r19/' + f); return b ? V.open(b, f) : null; }, mine = () => V.open(pages, 'gm26_pages.csv');
const out = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); if (r.error) throw new Error(s + ' → ' + r.error); return (r.added || []).map(d => V.logText(c, d)).join('\n'); };
const has = (t, ...L) => { const q = t.replace(/ +/g, ' '); for (const l of L) assert.ok(q.includes(l.replace(/ +/g, ' ')), 'missing: ' + l + '\n' + t); };

test('test and lincom after ibn.g name the first level 1bn.g, as Stata\'s matrix column', async () => {
  const c = await mine(); await out(c, 'quietly regress y ibn.gnum, noconstant');
  has(await out(c, 'lincom 1.gnum - 0.5*2.gnum - 0.5*3.gnum'), ' ( 1) 1bn.gnum - .5*2.gnum - .5*3.gnum = 0');
  has(await out(c, 'test 1.gnum = 2.gnum'), ' ( 1) 1bn.gnum - 2.gnum = 0');
  has(await out(c, 'lincom 2.gnum - 3.gnum'), ' ( 1) 2.gnum - 3.gnum = 0');
  await out(c, 'quietly regress y i.gnum'); has(await out(c, 'test 2.gnum'), ' ( 1) 2.gnum = 0');
});
test('mlogit keeps its coefficients: test, lincom, predict and margins with an equation per outcome ([R] mlogit postestimation)', async t => {
  const c = await web('sysdsn1.dta'); if (!c) return t.skip('no dataset'); await out(c, 'quietly mlogit insure age male nonwhite i.site');
  has(await out(c, 'lincom [Prepaid]male + [Prepaid]nonwhite'), ' ( 1) [Prepaid]male + [Prepaid]nonwhite = 0', 'insure | Coefficient', '(1) | 1.53647 .3272489 4.70 0.000 .8950741 2.177866');
  has(await out(c, 'lincom [Prepaid]male + [Prepaid]nonwhite, rrr'), 'RRR', '(1) | 4.648154 1.521103 4.70 0.000 2.447517 8.827451');
  has(await out(c, 'test [Uninsure]'), '( 4) [Uninsure]1b.site = 0', 'Constraint 4 dropped', 'chi2( 5) = 9.31', 'Prob > chi2 = 0.0973');
  has(await out(c, 'test 2.site 3.site'), '( 1) [Indemnity]2o.site = 0', '( 6) [Uninsure]3.site = 0', 'chi2( 4) = 19.74', '0.0006');
  has(await out(c, 'test [Prepaid=Uninsure]: 2.site 3.site'), '( 1) [Prepaid]2.site - [Uninsure]2.site = 0', 'chi2( 2) = 12.68', '0.0018');
  has(await out(c, 'ereturn list'), 'e(b) : 1 x 21', 'e(df_m) = 10', '"mlogit"');
  await out(c, 'predict se2, outcome(Prepaid) stdp'); await out(c, 'predict d, outcome(Prepaid,Uninsure) stddp'); has(await out(c, 'list se2 d in 1/2, noheader'), '.2437772 .5469354', '.1694686 .4331918');
  assert.match((await V.run(c, 'pwcompare site')).error, /not available here/);
  await out(c, 'quietly mlogit insure age i.male i.nonwhite i.site');
  has(await out(c, 'margins nonwhite, predict(outcome(Indemnity)) noesample'), 'Number of obs = 643', '0 | .5141673 .0223485 23.01 0.000 .470365 .5579695', '1 | .3112809 .0418049 7.45 0.000 .2293448 .393217');
  has(await out(c, 'margins, dydx(*) predict(outcome(Indemnity))'), 'age | .0026655 .001399 1.91 0.057 -.0000765 .0054074', '1.male | -.1295734 .0450945 -2.87 0.004 -.2179571 -.0411898', '3 | .1216165 .0505833 2.40 0.016 .022475 .220758');
});
test('margins, predict(outcome(#)) after ologit also when predict made new variables, and r() after margins', async () => {
  const c = await mine(); await out(c, 'quietly probit bin x1 i.gnum'); await out(c, 'quietly ologit ord x1 x2\npredict p1 p2 p3 p4\nsummarize p1');
  has(await out(c, 'margins, predict(outcome(2))'), 'Expression: Pr(ord==2), predict(outcome(2))', '_cons | .4900859 .033617 14.58 0.000 .4241978 .5559741');
  // i.g and dydx() with one outcome: the numbers of R (MASS::polr's likelihood, the delta method with numDeriv)
  const d = await mine(); await out(d, 'quietly ologit ord x1 i.gnum'); has(await out(d, 'margins i.gnum, predict(outcome(2))'), '2 | .5051108 .0371128 13.61'); has(await out(d, 'margins, dydx(x1 gnum) predict(outcome(2))'), 'x1 | -.0988882 .0115873', '3 | -.2077071 .0373586');
  await out(d, 'quietly oprobit ord x1 i.gnum'); has(await out(d, 'margins i.gnum, predict(outcome(2))'), '2 | .5044673 .038267 13.18'); has(await out(d, 'margins, dydx(x1) predict(outcome(2)) at(x1=3)'), 'x1 | .1585966 .0449208');
  await out(c, 'quietly glm cnt x1 i.gnum, family(nbinomial .6)'); const r = await out(c, 'quietly margins gnum\nreturn list');
  has(r, 'r(chainrule) : 1 x 3', 'r(error) : 1 x 3', 'r(_N) : 1 x 3', 'r(k_margins) = 1'); assert.ok(r.indexOf('r(error)') > r.indexOf('r(Jacobian)') && r.indexOf('r(_N)') > r.indexOf('r(b)'));
});
test('sem: estat gof with its statistics, ADF as Stata computes it, standardized with standard errors, cov(A*B@0)', async () => {
  const c = await mine(); const s1 = await out(c, 'sem (F -> item1@1 item2 item3 item4)'); assert.ok(!/Fit statistic/.test(s1)); has(s1, 'chi2(2) = 3.49 Prob > chi2 = 0.1746');
  const g = await out(c, 'estat gof, stats(all)'); has(g, 'chi2_ms(2) | 3.491 model vs. saturated', 'chi2_bs(6) | 449.152 baseline vs. saturated', 'RMSEA | 0.071', 'upper bound | 0.192', 'pclose | 0.285 Probability RMSEA <= 0.05', 'AIC | 1505.716', 'BIC | 1541.843', 'CFI | 0.997', 'TLI | 0.990', 'SRMR | 0.012', 'CD | 0.924 Coefficient of determination');
  const g0 = await out(c, 'estat gof'); has(g0, 'chi2_bs(6) | 449.152'); assert.ok(!/RMSEA|CFI|AIC/.test(g0)); const r = await out(c, 'estat gof, stats(ic residuals)'); assert.ok(/BIC/.test(r) && /SRMR/.test(r) && !/chi2_ms/.test(r));
  has(await out(c, 'sem (Trust -> item1@1 item2) (Effic -> item3 item4@1), method(mlmv) standardized'), 'Standardized | Coefficient', 'Trust | .8451806 .0296278 28.53 0.000 .7871113 .90325', 'var(e.item1)| .2856697 .0500817 .202599 .4028014', 'var(Trust)| 1 . . .', 'Effic)| .9639942 .0250841 38.43 0.000');
  const a = await out(c, 'sem (F -> item1@1 item2 item3 item4), method(adf)'); has(a, 'Discrepancy = .02414313', 'F | 1.114481 .0815945 13.66 0.000 .9545589 1.274403', '_cons | 3.016347 .0850094 35.48 0.000 2.849731 3.182962', 'var(F)| .782792 .1096102 .5949181 1.029996', 'Discr. test of model vs. saturated: chi2(2) = 3.62 Prob > chi2 = 0.1635');
  has(await out(c, 'estat gof, stats(all)'), 'Discrepancy |', 'chi2_bs(6) | 82.280', 'CD | 0.929');
  has(await out(c, 'sem (A -> item1@1 item2 item3) (B -> y@1 y2 x1), cov(A*B@0)'), 'Log likelihood = -1299.1339', 'chi2(9) = 5.34 Prob > chi2 = 0.8041');
  assert.match((await V.run(c, 'sem (F -> item1 item2 item3 item4), cov(e.item1*e.item2)')).error, /not available here/);
});
test('alpha at its limit: nbreg and tnbreg print . for ln(alpha)\'s standard error and a chi2 of 0', async () => {
  const c = await mine(); const n = await out(c, 'nbreg ord x1, nolog');
  has(n, 'Log likelihood = -212.72214', 'x1 | .1165036 .0277968 4.19 0.000 .0620229 .1709844', '_cons | .2422033 .1633366 1.48 0.138 -.0779307 .5623372', 'LR test of alpha=0: chibar2(01) = 0.00 Prob >= chibar2 = 1.000'); assert.match(n, /\/lnalpha \|\s+-2\d\.\d+\s+\.\s+\.\s+\.\n/); assert.match(n, /\n +alpha \|\s+\S+\s+\.\s+\.\s+\.\n/);
  const w = await out(c, 'tnbreg cnt x1 if cnt > 0 [pweight = w], nolog'); assert.match(w, /\/lnalpha \|\s+-2\d\.\d+\s+\.\s+\.\s+\.\n/);
  // with overdispersion nothing changes ([R] nbreg's alpha is far from 0 in these data)
  has(await out(c, 'nbreg cnt x1, nolog'), 'chibar2(01) = 15.83', 'Prob >= chibar2 = 0.000');
});
test('anova prints the sum of analytic weights in 6 columns; ereturn list after qreg and mlogit', async t => {
  const c = await mine(); const a = await out(c, 'anova y gnum [aweight = w]'); assert.ok(a.includes('(sum of wgt is 228.1)')); assert.ok((await out(c, 'regress y x1 x2 [aweight = w]')).includes('(sum of wgt is 228.08)'));
  const d = await web('auto.dta'); if (!d) return t.skip('no dataset'); const q = await out(d, 'quietly qreg price weight\nereturn list');
  has(q, 'e(predict) : "qreg_p"', 'e(marginsnotok) : "stdp stddp residuals"', 'e(denmethod) : "fitted"', 'e(bwmethod) : "hsheather"', 'e(cmdline) : "qreg price weight"'); assert.ok(q.indexOf('e(cmd)') < q.indexOf('e(cmdline)'));
  const nb = await out(c, 'quietly nbreg cnt x1\nereturn list'); has(nb, 'e(k_eq) = 2', 'e(rank0) = 2', 'e(ll_c) = -229.1793836878959', 'e(chi2type) : "LR"', 'e(deriv_useminbound) : "off"', 'e(ml_method) : "e2"', 'e(gradient) : 1 x 3'); assert.ok(nb.indexOf('e(chi2type)') < nb.indexOf('e(opt)') && nb.indexOf('e(opt)') < nb.indexOf('e(vce)'));
  const m = await web('sysdsn1.dta'); has(await out(m, 'quietly mlogit insure age male\nereturn list'), 'e(k_out) = 3', 'e(baseout) = 1', 'e(eqnames) : "Indemnity Prepaid Uninsure"', 'e(b) : 1 x 9');
});
test('pwmean leaves the groups\' means in e(); anova\'s e() is that of the data it was fitted on', async () => {
  const c = await mine(); await out(c, 'quietly regress y x1'); await out(c, 'quietly pwmean y, over(gnum)');
  has(await out(c, 'test 1.gnum = 2.gnum'), '( 1) 1bn.gnum - 2.gnum = 0', 'F( 1, 147) = 0.81'); has(await out(c, 'lincom 2.gnum'), '(1) | 6.8717 .3045139 22.57');
  assert.match((await V.run(c, 'margins gnum')).error, /not available after pwmean/);
  const a = await out(c, 'preserve\nkeep if x1 >= 4\nanova y gnum\nrestore\nlincom 2.gnum'), b = await out(c, 'anova y gnum if x1 >= 4\nlincom 2.gnum'); assert.equal(a.split('\n').find(l => l.startsWith('         (1)')), b.split('\n').find(l => l.startsWith('         (1)')));
});
test('mcci: the exact p-value is a sum of whole binomial coefficients; zip, vuong gives Stata\'s message', async () => {
  const c = await mine(); has(await out(c, 'quietly mcci 8 8 3 16, level(90)\nreturn list'), 'r(p_exact) = .2265625\n'); has(await out(c, 'mcci 1200 315 47 98000'), 'significance probability = 0.0000');
  assert.match((await V.run(c, 'zip cnt x1, inflate(x1) vuong')).error, /Vuong test is not appropriate for testing zero inflation/);
});
