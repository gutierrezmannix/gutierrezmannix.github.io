// Build .156: xtsum, xttab, xttrans, xtdescribe, xtpcse and xtgls as the Stata 19 run of part 6 shows them, on the shipped bundle:
//   node --test calculator/tests/part6-6b.test.mjs
// tests/stata-cert-part6.test.mjs compares the run itself. Here: the rules behind it on made-up data (a panel of 6 units and 12 years,
// with gaps where use is 0), against the formulas written out in R 4, and what stays refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run, logText } from './validation/runner.mjs';

const P6 = 'id,year,spend,gdp,left,use\n1,2001,19.2,1.62,1,0\n1,2002,21.14,3.07,0,0\n1,2003,17.37,1.13,0,1\n1,2004,17.86,1.02,0,1\n1,2005,18.76,1.02,0,1\n1,2006,19.59,2.62,1,1\n1,2007,15.92,-0.44,1,1\n1,2008,16.95,0.62,0,1\n1,2009,16.06,0.34,1,1\n1,2010,18.04,2.43,1,1\n1,2011,19.17,2.22,0,1\n1,2012,15.94,-1.7,1,1\n2,2001,22.52,0.55,0,1\n2,2002,20.41,0.53,0,1\n2,2003,20.74,2.26,1,1\n2,2004,23.16,4.03,1,1\n2,2005,24.39,5.61,0,0\n2,2006,23.21,2.96,0,1\n2,2007,22.49,3.86,0,1\n2,2008,20.39,2.49,1,1\n2,2009,18.1,0.4,1,1\n2,2010,21.93,2.86,1,1\n2,2011,21.24,2,0,1\n2,2012,24.85,4.03,0,1\n3,2001,20.92,1.16,1,1\n3,2002,18.88,0.29,1,1\n3,2003,17.68,0.06,1,1\n3,2004,21.7,3.69,1,1\n3,2005,20.31,0.95,0,1\n3,2006,20.63,1.96,1,0\n3,2007,20.45,1.06,1,0\n3,2008,21.28,-0.75,1,1\n3,2009,22.82,4.86,0,1\n3,2010,21.54,2.79,0,1\n3,2011,19.45,1.6,1,1\n3,2012,24.29,3.36,0,1\n4,2001,25.77,2.5,1,1\n4,2002,29.78,2.41,0,1\n4,2003,23.63,0.94,1,1\n4,2004,23.97,2.6,0,1\n4,2005,22.3,1.83,1,1\n4,2006,22.12,2.94,1,1\n4,2007,20.37,1.29,1,1\n4,2008,19.64,1.26,0,1\n4,2009,22.23,2.05,1,1\n4,2010,23.31,3.68,1,1\n4,2011,24.66,1.44,0,1\n4,2012,25.38,3.1,1,1\n5,2001,20.35,0.73,1,0\n5,2002,22.06,1.76,0,1\n5,2003,22.21,4.24,1,1\n5,2004,18.69,0.44,1,1\n5,2005,20.19,-0.1,1,1\n5,2006,21.42,2.49,1,1\n5,2007,19.89,2.19,0,1\n5,2008,18.67,1.25,1,1\n5,2009,20.54,2.53,0,1\n5,2010,15.37,-0.17,1,1\n5,2011,17.19,0.51,1,1\n5,2012,20.69,4.32,1,0\n6,2001,24.96,3.9,1,1\n6,2002,25.56,3.7,0,1\n6,2003,26.45,5.2,0,1\n6,2004,22.71,2.81,1,1\n6,2005,27.55,3.91,0,1\n6,2006,27.87,4.18,0,1\n6,2007,21.45,0.89,1,1\n6,2008,23.74,2.53,0,1\n6,2009,24.5,6.19,0,1\n6,2010,25.19,4.47,0,1\n6,2011,23.22,1.45,0,1\n6,2012,18.18,-1.83,1,0';
const start = async (csv = P6) => { const c = await open(Buffer.from(csv), 'data.csv'); await ok(c, 'xtset id year'); return c; };
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const shown = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.added.map(d => logText(c, d)).join('\n').replace(/^\n+/, ''); };
const err = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|NaN|is not a function|Cannot read/, cmd); };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
// b, the standard errors (gdp, left, _cons) and rho of the last model
const fit = async (c, cmd, b, se, rho, tol = 1e-9) => { await ok(c, cmd); const N = ['gdp', 'left', '_cons']; for (let i = 0; i < 3; i++) { near(await val(c, '_b[' + N[i] + ']'), b[i], tol, cmd + ' b ' + N[i]); near(await val(c, '_se[' + N[i] + ']'), se[i], tol, cmd + ' se ' + N[i]); } if (rho !== null) near(c._ceE.rhos[c._ceE.rhos.length - 1], rho, 1e-9, cmd + ' rho'); };

test('xtdescribe: the first, second and last value, the width of the pattern column, width() as a wish, patterns(0), r()', async () => {
  const c = await start();
  assert.match(await shown(c, 'xtdescribe if id == 4'), /^ {6}id: {2}4, \., \.\.\., 4 +n = {10}1$/m);
  let t = await shown(c, 'xtdescribe if id <= 2 & year <= 2003'); assert.match(t, /^ {6}id: {2}1, 2, \.\.\., 2 /m); assert.match(t, /\| {2}Pattern\n -{27}\+-{9}\n {8}2 {4}100\.00 {2}100\.00 \| {2}111\n/);
  // 12 years in 10 columns or 9: 12/10 and 12/9 round to 1; in 5: 2 years a column, 6 columns, one more for the star, and a line above the note
  t = await shown(c, 'xtdescribe, width(9)'); assert.match(t, /\| {2}1{12}$/m); assert.doesNotMatch(t, /Each column/);
  t = await shown(c, 'xtdescribe, width(5)'); assert.match(t, /\| {2}Pattern\*\n -{27}\+-{10}\n/); assert.match(t, /\| {2}XXXXXX\n -{38}\n \*Each column represents 2 periods\.$/);
  t = await shown(c, 'xtdescribe if use == 1, patterns(0)'); assert.match(t, /10 {6}10 {6}10 {6}10\.5 {8}11 {6}12 {6}12\s*$/); assert.doesNotMatch(t, /Pattern/);
  await ok(c, 'xtdescribe if use == 1'); for (const [k, v] of [['N', 6], ['sum_w', 6], ['mean', 64 / 6], ['Var', 2 / 3], ['sd', Math.sqrt(2 / 3)], ['skewness', 0.62609903370], ['kurtosis', 2.04], ['sum', 64], ['min', 10], ['max', 12], ['p1', 10], ['p25', 10], ['p50', 10.5], ['p75', 11], ['p99', 12]]) near(await val(c, 'r(' + k + ')'), v, 1e-9, 'r(' + k + ')');
  await err(c, 'xtdescribe, patterns(-1)', /patterns\(\) takes a whole number of 0 or more/); await err(c, 'xtdescribe, width(0)', /width\(\) takes a whole number of 1 or more/);
});

test('xtsum alone lists text variables with N = 0; r() in Stata\'s order; xttrans shows codes and xttab labels', async () => {
  const c = await start('id,name,year,y,g\n1,a,1,0.1,1\n1,a,2,0.2,2\n1,a,3,0.3,2\n2,b,1,1.1,1\n2,b,2,2.2,1\n2,b,3,3.3,2\n');
  let t = await shown(c, 'xtsum'); assert.deepEqual(t.split('\n').filter(l => /overall/.test(l)).map(l => l.split(/\s+/)[0]), ['id', 'name', 'year', 'y', 'g']); assert.match(t, /^name {5}overall \|( +\.){4} \| {5}N = {7}0\n {9}between \|( +\.){3} \| {5}n = {7}0\n {9}within {2}\|( +\.){3} \| {5}T = {7}\.$/m);
  await ok(c, 'xtsum y'); t = await ok(c, 'return list'); assert.deepEqual([...t.matchAll(/r\((\w+)\)/g)].map(m => m[1]), ['max_w', 'min_w', 'sd_w', 'max_b', 'min_b', 'sd_b', 'max', 'min', 'sd', 'mean', 'Tbar', 'n', 'N']); assert.equal(await val(c, 'r(mean)'), 1.2);
  await ok(c, 'label define gl 1 "Closed" 2 "Open"'); await ok(c, 'label values g gl'); t = await shown(c, 'xttrans g'); assert.match(t, /^ {9}g \| {9}1 {10}2 \| {5}Total$/m); assert.doesNotMatch(t, /Closed/); assert.match(await shown(c, 'xttab g'), /^ {3}Closed \|/m); assert.match(await ok(c, 'return list'), /r\(results\) : {2}3 x 6/);
});

test('xtpcse, correlation(ar1) with gaps: rho weighs each panel by its pairs of consecutive years', async () => {
  const c = await start();
  await fit(c, 'xtpcse spend gdp left if use == 1, c(ar1)', [0.96304175565, -1.00769653146, 20.17634122959], [0.11422729325, 0.36128344811, 0.51085188699], 0.49419343994); near(await val(c, 'e(r2)'), 0.80604721735, 1e-9, 'R2'); assert.equal(await val(c, 'e(n_sigma)'), 6, 'with gaps e(n_sigma) is the periods common to all');
  await fit(c, 'xtpcse spend gdp left if use == 1, c(ar1) pairwise np1', [0.96415257888, -1.00722425012, 20.17285928690], [0.12366643937, 0.39178339676, 0.56699132951], 0.49216201931);
  // detail: the rows after a gap, with their number in the whole data sorted by panel and year, whatever the order of the file
  const L = P6.trim().split('\n'), d = await start([L[0], ...L.slice(1).reverse()].join('\n') + '\n'); assert.match(await shown(d, 'xtpcse spend gdp left if use == 1, c(ar1) detail'), /^Number of gaps in sample = 2\n\nObservations with preceding time gaps\n-{34}\n {3}Record \| {9}id {8}year\n-{10}\+-{23}\n {7}18 \| {10}2 {8}2006\n {7}32 \| {10}3 {8}2008\n-{34}\nnote: computations for rho restarted at each gap\.\n/);
  assert.match(await shown(c, 'xtpcse spend gdp left, c(psar1)'), /\n-{78}\n {8}rhos = /); assert.match(await shown(c, 'xtpcse spend gdp left, c(ar1)'), /\n-{13}\+-{64}\n {9}rho \| {3}\.5297781\n/);
});

test('xtpcse with aweights: rows times the root of the weight, R-squared by Stata\'s formula and the usual one beside it', async () => {
  const c = await start(); await ok(c, 'generate w = 1 + mod(id, 3)');
  await fit(c, 'xtpcse spend gdp left [aw=w]', [1.14655477824, -0.95776549218, 19.33000486732], [0.13971347142, 0.43684469598, 0.50555632327], null); near(await val(c, 'e(r2)'), 0.47493016752, 1e-9, 'R2'); let t = await shown(c, 'xtpcse spend gdp left [aw=w]'); assert.match(t, /^\(sum of wgt is 72\)\n/); assert.doesNotMatch(t, /usual|weighted R-squared/);
  await fit(c, 'xtpcse spend gdp left [aw=w] if id != 2', [1.26672768077, -0.69578733777, 18.94466923806], [0.18835275570, 0.57618189350, 0.64137519602], null); near(await val(c, 'e(r2)'), 0.89947960813, 1e-9, 'R2 as in Stata'); t = await shown(c, 'xtpcse spend gdp left [aw=w] if id != 2'); assert.match(t, /The weighted R-squared of the rows used is\s+0\.4386\.$/);
  await ok(c, 'xtpcse spend gdp left [aw=w] if use == 1, hetonly'); near(await val(c, '_se[gdp]'), 0.17139974519, 1e-9, 'hetonly'); assert.match(await ok(c, 'ereturn list'), /e\(wexp\) : "= w"/);
  await ok(c, 'generate v = 1 + mod(year, 3)'); await err(c, 'xtpcse spend gdp [aw=v]', /^weight must be constant within id$/); await ok(c, 'capture xtpcse spend gdp [aw=v]'); assert.equal(await val(c, '_rc'), 199);
});

test('Wald tests with a variance matrix of low rank: the largest variance left enters next', async () => {
  const c = await start(); let t = await shown(c, 'xtpcse spend gdp left i.year'); assert.match(t, /Wald chi2\(2\) {6}= {6}85\.87$/m); near(await val(c, 'e(chi2)'), 85.86981177, 1e-8, 'the model chi2'); assert.equal(await val(c, 'e(rank)'), 2);
  t = await shown(c, 'testparm i.year'); near(await val(c, 'r(chi2)'), 81.56263099, 1e-8, 'testparm'); assert.equal(await val(c, 'r(df)'), 2); assert.deepEqual([...t.matchAll(/Constraint (\d+) dropped/g)].map(m => +m[1]), [2, 3, 4, 6, 7, 8, 9, 10, 11]);
  // with a matrix of full rank nothing changes: regress and its F
  await ok(c, 'regress spend gdp left i.id'); const F = await val(c, 'e(F)'); await ok(c, 'test gdp left 2.id 3.id 4.id 5.id 6.id'); near(await val(c, 'r(F)'), F, 1e-10, 'F');
});

test('xtgls: common rho by the length of the panels, igls with rho from the first fit, more panels than periods', async () => {
  const c = await start();
  await fit(c, 'xtgls spend gdp left if use == 1, corr(ar1) force', [0.97098410959, -0.94335036438, 20.08815183323], [0.13525493827, 0.37940283690, 0.52560809504], 0.47444214501);
  await fit(c, 'xtgls spend gdp left if use == 1, p(h) corr(ar1) force', [0.98820845007, -1.02728942411, 19.94695579415], [0.11852413423, 0.33775134807, 0.45353729006], 0.47444214501);
  await fit(c, 'xtgls spend gdp left, p(h) corr(ar1) igls nolog', [0.900801141141, -0.976812141916, 19.830597880272], [0.098670318111, 0.301403329089, 0.429125697383], 0.529778071936, 1e-7);
  await fit(c, 'xtgls spend gdp left, p(h) corr(psar1) igls nolog', [0.87450908697, -0.95427939441, 20.07064149180], [0.08280306844, 0.23716758892, 0.33514992985], 0.64823172752, 1e-7);
  await fit(c, 'xtgls spend gdp left, p(c) corr(ar1) igls nolog', [0.894836530782, -0.831835795808, 19.515567482557], [0.063965692929, 0.202384409701, 0.412268675077], 0.529778071936, 1e-7);
  await fit(c, 'xtgls spend gdp left if year < 2005, p(c)', [1.09967838866, -1.17076173891, 20.25762502442], [0.12724753025, 0.44650753466, 0.59254462750], null);
  const t = await shown(c, 'xtgls spend gdp left if year < 2005, p(c)'); assert.match(t, /\nNote: when the number of panels is greater than or equal to the number\n {6}of periods, results are based on a generalized inverse of a\n {6}singular matrix\.\nNote: you estimated at least as many quantities as you have observations\.\n\(the covariance matrix of the panels is singular: only 4 of the 6 panels count;/);
  await fit(c, 'xtgls spend gdp left if year < 2006, p(c) corr(ar1)', [1.030903837522, -1.376274175359, 20.942851524018], [0.011136750729, 0.027684110334, 0.521129932040], 0.632059392753, 1e-7);
  await err(c, 'xtgls spend gdp left if year < 2005, p(c) igls', /more panels than periods/); await ok(c, 'capture xtgls spend gdp left if use == 1, corr(ar1)'); assert.equal(await val(c, '_rc'), 459);
});

test('xtgls: the log likelihood of iid panels, iterate(), estat ic with the variances, e() of both commands', async () => {
  const c = await start(); let t = await shown(c, 'xtgls spend gdp left'); near(await val(c, 'e(ll)'), -156.32911893546, 1e-10, 'll'); assert.match(t, /^Log likelihood {13}= -156\.3291 {10}Prob > chi2 {7}= {5}0\.0000$/m);
  t = await shown(c, 'xtgls spend gdp left, p(h) igls iterate(3)'); assert.match(t, /^Iteration 1: .*\nIteration 2: .*\nconvergence not achieved\n/); assert.equal(await val(c, 'e(rc)'), 430);
  await ok(c, 'xtgls spend gdp left, p(h) igls nolog'); const ll = await val(c, 'e(ll)'); assert.equal(await val(c, 'e(df_ic)'), 9); assert.equal(await val(c, 'e(df_pear)'), 72 - 3 - 6); t = await ok(c, 'estat ic'); assert.match(t, new RegExp(' 9 +' + (-2 * ll + 18).toFixed(4).replace('.', '\\.'))); await ok(c, 'estimates store h'); assert.match(await ok(c, 'estimates stats h'), / 9 +309\.0233/);
  await ok(c, 'xtgls spend gdp left if use == 1'); assert.equal(await val(c, 'e(N_miss)'), 8);
  t = await ok(c, 'ereturn list'); assert.deepEqual([...t.matchAll(/e\((\w+)\) [=:]/g)].map(m => m[1]), ['rank', 'rc', 'N', 'N_g', 'N_t', 'g_min', 'g_avg', 'g_max', 'n_cf', 'n_cv', 'n_cr', 'df_pear', 'N_miss', 'll', 'df', 'chi2', 'cmdline', 'cmd', 'predict', 'chi2type', 'corr', 'vt', 'ivar', 'depvar', 'rhotype', 'coefftype', 'title', 'properties', 'b', 'V', 'Sigma']);
  await ok(c, 'xtpcse spend gdp left if year > 2003, c(ar1)'); assert.equal(await val(c, 'e(n_sigma)'), 9); await ok(c, 'xtpcse spend gdp left if id <= 4'); assert.equal(await val(c, 'e(n_sigma)'), 18, 'Stata counts the rows of the whole data: 72/4'); assert.equal(await val(c, 'e(df)'), 2);
  t = await ok(c, 'margins, at(gdp = (0 2))'); assert.match(t, /^Expression: Fitted values, predict\(\)$/m); assert.match(await ok(c, 'margins, predict(xb)'), /^Expression: Linear prediction, predict\(xb\)$/m); await ok(c, 'xtgls spend gdp left'); assert.match(await ok(c, 'margins'), /^Expression: Fitted values, predict\(\)$/m);
});
