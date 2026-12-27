// Build .160: expand, clonevar, estat classification, estat gof, lroc, roctab with graph, ivregress and tobit in the console, and variables whose
// value label gives one text to two codes. Stata's own numbers are in tests/validation (R-ivregress-1 to 7, R-tobit-1 and 2, R-lroc-1, R-estatgof-1,
// R-estatclass-1, D-expand-1, D-clonevar-1); here: the shipped bundle on the repository's made-up data against R 4.3 (the formulas written out with
// matrices, survival::survreg, glm), options, messages and what other commands do after these models.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as V from './validation/runner.mjs';
const T = fs.readFileSync(new URL('./stata-cert/data/gm26_pages.csv', import.meta.url), 'utf8'), open = (t = T) => V.open(Buffer.from(t), 'data.csv');
const ok = async (c, s) => { const r = await V.run(c, s); assert.equal(r.error || '', '', s); return r.text; }, bad = async (c, s, re) => { const r = await V.run(c, s); assert.match(r.error || 'no error', re, s); };
const se = e => e.V.map((r, j) => Math.sqrt(r[j])), near = (a, b, tol, m) => Array.from(a).forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= tol * Math.max(1e-3, Math.abs(b[i])), (m || '') + ' [' + i + '] ' + v + ' / ' + b[i]));
const col = (c, v) => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);

test('expand: copies at the end, Stata\'s messages, generate(), if, and Undo', async () => {
  const c = await open(), n = c._raw.n, y0 = col(c, 'y');
  assert.match(await ok(c, 'expand 2 if id == 1, generate(copy)'), /^\(5 observations created\)$/m); assert.equal(c._raw.n, n + 5); assert.equal(col(c, 'copy').reduce((a, b) => a + b, 0), 5); assert.deepEqual(col(c, 'y').slice(0, n), y0);
  c.undo(); assert.equal(c._raw.n, n, 'Undo'); assert.ok(!c._raw.names.includes('copy')); assert.deepEqual(col(c, 'y'), y0);
  await ok(c, 'generate k = cond(_n <= 3, _n - 2, cond(_n == 4, ., cond(_n == 5, 2.6, 1)))'); const t = await ok(c, 'expand k');
  assert.match(t, /\(1 missing count ignored; observation not deleted\)/); assert.match(t, /\(1 noninteger count rounded to integer\)/); assert.match(t, /\(1 negative count ignored; observation not deleted\)/); assert.match(t, /\(1 zero count ignored; observation not deleted\)/); assert.match(t, /\(2 observations created\)/); assert.equal(c._raw.n, n + 2);
  await bad(c, 'expand', /exp required/); await bad(c, 'expand 2, generate(id)', /already defined/); await bad(c, 'expand grp', /mismatch/); await bad(c, 'expand 1e9', /no room to add more observations/);
});
test('clonevar: type, format, label and value labels go with the values', async () => {
  const c = await open(); await ok(c, 'label define L 1 "one" 2 "two" 3 "three"'); await ok(c, 'label values gnum L'); await ok(c, 'label variable gnum "Group"'); await ok(c, 'format gnum %5.0f');
  assert.match(await ok(c, 'clonevar g2 = gnum if gnum > 1'), /missing values generated/); const t = await ok(c, 'describe gnum g2'); assert.match(t, /^g2 +byte +%5\.0f +L +Group/m); assert.deepEqual(col(c, 'g2').map(v => (v === v ? v : 0)), col(c, 'gnum').map(v => (v > 1 ? v : 0)));
  await ok(c, 'clonevar h = grp'); assert.deepEqual(col(c, 'h'), col(c, 'grp')); await bad(c, 'clonevar g2 = gnum', /already defined/); await bad(c, 'clonevar z gnum', /invalid syntax/); await bad(c, 'clonevar z = nothere', /not found/);
});
test('after logit: estat classification, estat gof and lroc against R', async () => {
  const c = await open(); await ok(c, 'logit bin2 x1 x2'); const t = await ok(c, 'estat classification, cutoff(.4)');
  assert.match(t, /^ +\+ +\| +8 +6 +\| +14$/m); assert.match(t, /^ +- +\| +44 +92 +\| +136$/m); assert.match(t, /Classified \+ if predicted Pr\(D\) >= \.4/); assert.match(t, /^Correctly classified +66\.67%$/m);
  assert.match(await ok(c, 'estat gof'), /Pearson chi2\(147\) = 150\.25/); assert.match(await ok(c, 'estat gof, group(8)'), /Hosmer–Lemeshow chi2\(6\) =   4\.69/); await ok(c, 'lroc, nograph'); near([await V.run(c, 'display r(area)').then(r => Number(r.text.trim()))], [0.559654631083], 1e-6, 'area');
  const n0 = (c._plots || []).length; await ok(c, 'lroc'); assert.equal(c._plots.length, n0 + 1); assert.match(c._plots[n0].xml, /Area under ROC curve = 0\.5597/); assert.match(c._plots[n0].xml, /<polyline points="/);
  const g = await ok(c, 'roctab bin2 item1, graph'); assert.doesNotMatch(g, /Asymptotic/); assert.equal(c._plots.length, n0 + 2); assert.match(await ok(c, 'roctab bin2 item1, graph summary'), /150 +0\.5571/);
  await ok(c, 'regress y x1'); await bad(c, 'lroc', /./); await bad(c, 'estat classification', /./);
});
const M = 'y x1 (x2 = y2 prob i.gnum)';
test('ivregress: 2sls, liml and gmm and their standard errors against R', async () => {
  const c = await open(), b2 = [-0.425110678333, 0.829724438041, 3.26922424896], run = async s => { await ok(c, s); return c.ceE(); };
  let e = await run('ivregress 2sls ' + M); near(e.b, b2, 1e-10); near(se(e), [0.117937064367, 0.0578456762654, 0.34391969016], 1e-10, 'se'); near(se(await run('ivregress 2sls ' + M + ', vce(robust)')), [0.112447343571, 0.055269188095, 0.326781012552], 1e-10, 'robust');
  near(se(await run('ivregress 2sls ' + M + ', vce(cluster id)')), [0.111554886366, 0.0528672956476, 0.387289938163], 1e-10, 'cluster'); near(se(await run('ivregress 2sls ' + M + ', vce(cluster id) small')), [0.114231187983, 0.0541356294105, 0.39658137058], 1e-10, 'cluster, small: (N-1)/(N-k) G/(G-1)');
  e = await run('ivregress liml ' + M); near(e.b, [-2.94777829056, 0.755458934568, 6.12207321437], 1e-9); near(se(e), [0.802285039794, 0.144857435844, 1.19951500966], 1e-9, 'liml'); near([c.ceE().eres().kappa], [2.66361907863], 1e-10, 'kappa');
  e = await run('ivregress gmm ' + M); near(e.b, [-0.549025675181, 0.820271254328, 3.4361820152], 1e-10); near(se(e), [0.110819047677, 0.0536465260591, 0.319289458549], 1e-10, 'gmm'); near([Number((await V.run(c, 'display e(J)')).text.trim())], [48.9548348794], 1e-6, 'J'); assert.match(await ok(c, 'estat overid'), /Hansen's J chi2\(3\) = +48\.9548/);
});
test('ivregress: frequency weights are repeated rows; the header without a constant and with a negative R-squared', async () => {
  const L = T.trim().split('\n'), io = L[0].split(',').indexOf('ord'), big = [L[0], ...L.slice(1).flatMap(r => Array(Number(r.split(',')[io])).fill(r))].join('\n') + '\n', a = await open(), b = await open(big);
  for (const s of ['2sls # ', 'liml # ', 'gmm # ', '2sls # , vce(robust) small', '2sls # , vce(cluster id) small', 'gmm # , wmatrix(cluster id)', '2sls # , noconstant']) { const m = 'ivregress ' + s.replace('#', M); await ok(a, m.replace(M, M + ' [fw=ord]')); await ok(b, m); near([...a.ceE().b, ...se(a.ceE())], [...b.ceE().b, ...se(b.ceE())], 1e-9, s); assert.equal(a.ceE().N, b.ceE().N); }
  const t = await ok(a, 'ivregress 2sls ' + M + ', noconstant'); assert.match(t, /Wald chi2\(2\) +=  +2507\.60$/m); assert.match(await ok(a, 'ivregress gmm ' + M + ', noconstant'), /Wald chi2\(2\) +=  +\.$/m); assert.doesNotMatch(t, /R-squared/); const l = await ok(a, 'ivregress liml ' + M); assert.ok(a.ceE().r2 < 0); assert.doesNotMatch(l, /R-squared/);   // Stata 19 (S8-iv-head): without a constant no R-squared, and after gmm no chi2
  assert.match(await ok(a, 'ivregress gmm ' + M + ', wmatrix(cluster id)'), /^GMM weight matrix: Cluster \(id\) {19}Root MSE/m);   // the fifth line, whatever stands on the right of it
});
test('ivregress: what comes after it, and its messages', async () => {
  const c = await open(); await ok(c, 'regress y x1 x2'); await ok(c, 'estimates store ols'); await ok(c, 'ivregress 2sls ' + M); await ok(c, 'estimates store iv');
  const e = c.ceE(), t = await ok(c, 'estat endogenous'); assert.match(t, /Durbin \(score\) chi2\(1\)/); assert.match(t, /Wu-Hausman F\(1,146\)/); assert.match(await ok(c, 'estat firststage'), /Minimum eigenvalue statistic = /); assert.match(await ok(c, 'estat overid'), /Sargan \(score\) chi2\(3\)/);
  assert.match(await ok(c, 'hausman iv ols'), /Test of H0: Difference in coefficients not systematic/); assert.match(await ok(c, 'estimates table ols iv, stats(N r2)'), /^ +r2 \| +\.6000234 +\.5948803/m); assert.match(await ok(c, 'test x2'), /^ \( 1\)  x2 = 0/m);
  await ok(c, 'predict xb1'); await ok(c, 'predict r1, residuals'); near(col(c, 'r1').map((v, i) => v + col(c, 'xb1')[i]).slice(0, 20), col(c, 'y').slice(0, 20), 1e-6); assert.match(await ok(c, 'margins, dydx(x2)'), /-\.4251107 +\.1179371/); assert.match(await ok(c, 'ereturn list'), /e\(endog\) : "x2"/); assert.ok(e.rmse > 0);
  await bad(c, 'ivregress 2sls y x1 (x2 = x1)', /not identified/); await bad(c, 'ivregress 2sls y x1 (x1 = y2)', /included in both exogenous and endogenous/); await bad(c, 'ivregress ols y x1 (x2 = y2)', /not a valid estimator/); assert.match(await ok(c, 'ivregress 2sls y x1 x2'), /Wald chi2\(2\) +=  +225\.02/); await bad(c, 'ivregress gmm y x1 x2', /instruments in parentheses/); await bad(c, 'ivregress 2sls ' + M + ', center', /not available/); await bad(c, 'ivreg y x1 (x2 = y2)', /ivregress 2sls/);
});
test('tobit against survival::survreg; predict and margins of the censored outcome', async () => {
  const c = await open(); await ok(c, 'tobit y x1 x2, ll(6)'); let e = c.ceE();
  near(e.b, [0.824027783911, -0.288171094305, 3.19355562767, 1.90497198199], 1e-8); near(se(e), [0.0734238133182, 0.101282199899, 0.433272324399, 0.268030920195], 1e-7, 'se'); near([e.ll], [-212.004998132], 1e-10, 'll');
  const m = await ok(c, 'margins, predict(ystar(6,.)) predict(e(6,.)) predict(pr(6,.))'); assert.match(m, /1 +\| +7\.558891/); assert.match(m, /2 +\| +7\.873202/); assert.match(m, /3 +\| +\.7088479/); assert.match(await ok(c, 'margins, dydx(x1) predict(ystar(6,.))'), /x1 \| +\.584110/);
  await ok(c, 'predict ys, ystar(6,.)'); near([col(c, 'ys').reduce((a, b) => a + b, 0) / 150], [7.55889139326], 1e-6, 'mean of y*');
  await ok(c, 'tobit y x1 x2, ll(5) ul(9)'); e = c.ceE(); near(e.b, [0.825511736431, -0.296260271704, 3.1523255882, 2.02159612324], 1e-8); near([e.ll], [-208.31002118], 1e-10, 'll'); assert.match((await ok(c, 'tobit')), /Limits: Lower = +5 +Left-censored = +25\n +Upper = +9 +Right-censored = +31/);
  await bad(c, 'tobit y x1, ll(200)', /no uncensored observations/); await bad(c, 'tobit y x1, ll(8) ul(5)', /observations with ll\(\) > ul\(\) not allowed/); const L = T.trim().split('\n'), io = L[0].split(',').indexOf('ord'), b = await open([L[0], ...L.slice(1).flatMap(r => Array(Number(r.split(',')[io])).fill(r))].join('\n') + '\n');
  for (const o of ['', ' vce(robust)', ' vce(cluster id)']) { await ok(c, 'tobit y x1 x2 [fw=ord], ll(6)' + o); await ok(b, 'tobit y x1 x2, ll(6)' + o); near([...c.ceE().b, ...se(c.ceE())], [...b.ceE().b, ...se(b.ceE())], 1e-8, 'fw' + o); }
});
test('one label for two codes: two groups, in Stata\'s order, in every model', async () => {
  const c = await open(), d = await open(), txt = s => s.replace(/\s+/g, ' '); await ok(c, 'label define L 1 "No" 2 "Yes" 3 "No" 4 "Maybe" 5 "Yes"'); await ok(c, 'label values ord L');
  const t = await ok(c, 'regress y i.ord'); near(c.ceE ? c.ceE().b.filter(Boolean) : [], [3.16480501931, 5.85375396825, 8.47601785714, 2.97535714286], 1e-9, 'lm(y ~ factor(ord))'); assert.match(t, /^ +Yes +\|[\s\S]*^ +No +\|[\s\S]*^ +Maybe +\|/m); assert.match(t, /F\(3, 146\)/);
  for (const s of ['anova y ord', 'kwallis y, by(ord)', 'mlogit ord x1', 'oneway y ord']) { const a = await ok(c, s), b = await ok(d, s), num = x => (x.match(/\d*\.\d{3,}/g) || []).join(' '); assert.equal(num(a), num(b), s); }
  // the first text belongs to a code that is not in the data: 0 is the base, as in Stata (heart.dta of the manual)
  const h = await open(); await ok(h, 'label define S 0 "Inferior" 1 "Anterior" 2 "Inferior"'); await ok(h, 'label values bin S'); assert.match(txt(await ok(h, 'regress y i.bin')), /bin \| Anterior \|/); assert.match(txt(await ok(h, 'tabulate bin')), /Inferior \| \d+ [\d.]+ [\d.]+ Anterior \|/);
});
test('[w=x] is the weight the command takes by itself, and the first line says which', async () => {
  const c = await open(), pair = async (a, b, re) => { const p = await ok(c, a), q = await ok(c, b), rest = p.replace(/^\((frequency|analytic) weights assumed\)\n/gm, ''); assert.match(p, re, a); assert.doesNotMatch(q, /assumed/, b); assert.equal(rest, q, a); }, F = /^\(frequency weights assumed\)$/m, A = /^\(analytic weights assumed\)$/m;
  for (const s of ['tabulate gnum [W=cnt]', 'tab gnum bin [W=cnt], chi2', 'logit bin x1 [W=cnt]', 'probit bin x1 [W=cnt]', 'poisson cnt x1 [W=ord]', 'ologit ord x1 [W=cnt]', 'mlogit gnum x1 [W=cnt]']) await pair(s.replace('W', 'w'), s.replace('W', 'fw'), F);
  for (const s of ['regress y x1 [W=w]', 'summarize y [W=w]', 'oneway y gnum [W=w], tabulate', 'anova y gnum [W=w]', 'correlate y x1 [W=w]', 'tabstat y [W=w], by(gnum)', 'areg y x1 [W=w], absorb(id)', 'ivregress 2sls y x1 (x2 = y2) [W=w]']) await pair(s.replace('W', 'weight'), s.replace('W', 'aw'), A);
  await bad(c, 'tabulate gnum [w=w]', /^\(frequency weights assumed\)\nmay not use noninteger frequency weights/); assert.doesNotMatch(await ok(c, 'regress y x1'), /assumed/); assert.match(await ok(c, 'display "a [w=1]"'), /^a \[w=1\]$/m);   // tabulate took analytic weights before
});
test('anova writes small numbers as Stata does', async () => {
  const c = await open(); await ok(c, 'generate z = y / 1000'); const t = await ok(c, 'anova z gnum'); assert.match(t, /^ +Model \| +\.0000\d+ +2 +\.0000\d+ +\d/m); assert.doesNotMatch(t, /\de-\d(\D|$)/); assert.match(t, /Root MSE      =    \.002\d{3} /);
});
test('the new commands are known to the console', async () => {
  const c = await open(), V0 = c.cpVerbs(); for (const v of ['expand', 'clonevar', 'lroc', 'ivregress 2sls', 'tobit', 'estat classification', 'estat firststage']) assert.ok(V0.includes(v), v); assert.ok(c.cpIsGraphCmd('lroc')); assert.ok(c.cpAfterFit('lroc'));
});
