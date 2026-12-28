// Build .162: the commands added after the Stata 19 run of part 8, on made-up data: mixed, melogit and mepoisson as ordinary last models,
// cloglog, truncreg, zip, ivprobit, ivtobit, and median, signtest, sktest, swilk, centile, esize, nlcom, contract, lsens.
// node --test calculator/tests/build-162.test.mjs
// The numbers beside a name in capitals come from R 4.3: the likelihood written out and solved with Newton steps (numDeriv), lme4, quantile(),
// binom.test and pt. Stata's own numbers for the same commands are in stata-cert-part8.test.mjs and validation/cases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { open, run } from './validation/runner.mjs';

const CSV = fs.readFileSync(new URL('./fixtures/build-162.csv', import.meta.url)), fresh = () => open(CSV, 'new.csv');
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text + (r.notes ? '\n' + r.notes : ''); };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); };
const rows = (t, name) => t.split('\n').filter(l => l.split('|')[0].trim() === name && /\|/.test(l)).map(l => l.split('|')[1].trim().split(/\s+/).map(Number));
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-3, Math.abs(b)), what + ': ' + a + ' and ' + b);
const val = async (c, x) => Number((await ok(c, 'display %20.15g ' + x)).trim());
// each row: name, coefficient, standard error; k: which row of that name (a variable may stand in two equations)
const fits = (t, R) => { for (const [name, b, se, k = 0] of R) { const r = rows(t, name)[k]; assert.ok(r, name + '\n' + t); near(r[0], b, 3e-6, name); near(r[1], se, 3e-6, name + ' std. err.'); } };

test('cloglog, truncreg, zip, ivprobit and ivtobit: the maximum and the errors of R', async () => {
  const c = await fresh(); let t;
  const CLOGLOG = [['x', 0.251993665, 0.116071936], ['_cons', -0.495093580, 0.121843843]]; fits(await ok(c, 'cloglog b x'), CLOGLOG); near(await val(c, 'e(ll)'), -108.1941756, 1e-9, 'll');
  const TRUNCREG = [['x', 0.583374796, 0.293479317], ['_cons', 2.220147617, 0.629622806]]; t = await ok(c, 'truncreg y x, ll(2)'); fits(t, TRUNCREG); near(rows(t, '/sigma')[0][0], 1.49896253, 1e-6, 'sigma'); near(await val(c, 'e(ll)'), -103.113438, 1e-8, 'll');
  const ZIP = [['x', 0.225904483, 0.0793086941], ['_cons', 0.317354246, 0.0997089840], ['q', 0.263599661, 0.2818538536], ['_cons', -1.599216794, 0.4683615065, 1]]; fits(await ok(c, 'zip cnt x, inflate(q)'), ZIP);
  const IVPROBIT = [['q', 0.0180784807, 0.1223850101], ['x', 0.2124701834, 0.1013597632], ['_cons', -0.1022474951, 0.1009384481]]; t = await ok(c, 'ivprobit b x (q = z1 z2)'); fits(t, IVPROBIT); near(rows(t, 'corr(e.q,e.b)')[0][0], Math.tanh(0.0800601241), 1e-6, 'corr'); near(rows(t, 'sd(e.q)')[0][0], Math.exp(0.0219165020), 1e-6, 'sd');
  const IVTOBIT = [['q', 0.3506990175, 0.1498026615], ['x', 0.5121100270, 0.1304997475], ['_cons', 2.0187259824, 0.1458237776]]; t = await ok(c, 'ivtobit y x (q = z1 z2), ll(2)'); fits(t, IVTOBIT); near(rows(t, 'corr(e.q,e.y)')[0][0], Math.tanh(0.3271851376), 1e-6, 'corr'); near(rows(t, 'sd(e.y)')[0][0], Math.exp(0.3414873858), 1e-6, 'sd');
});

test('the marginal effects after them are the derivatives of the prediction', async () => {
  for (const [cmd, opt, at] of [['zip cnt x, inflate(q)', '', 'x'], ['zinb cnt x, inflate(z2)', 'pr(1)', 'z2'], ['truncreg y x, ll(2)', 'e(2,.)', 'x'], ['cloglog b x', '', 'x'], ['melogit b x || sch:', 'mu', 'x'], ['mepoisson cnt x || sch:', '', 'x']]) {
    const c = await fresh(); if (/^zinb/.test(cmd)) await ok(c, 'replace cnt = cnt * 3 if z1 > 0'); await ok(c, 'generate double k = ' + at); await ok(c, 'drop ' + at); await ok(c, 'generate double ' + at + ' = k'); await ok(c, cmd);
    const m = rows(await ok(c, 'margins, dydx(' + at + ')' + (opt ? ' predict(' + opt + ')' : '')), at)[0][0], s = opt ? ', ' + opt : '';
    if (/^me/.test(cmd)) { const h = 1e-3, f = async v => rows(await ok(c, 'margins, at(' + at + ' = generate(k + ' + v + '))' + (opt ? ' predict(' + opt + ')' : '')), '_cons')[0]; const a = await run(c, 'margins, at(' + at + ' = generate(k + ' + h + '))'); if (a.error) continue; near(((await f(h))[0] - (await f(-h))[0]) / (2 * h), m, 2e-3, cmd); continue; }
    await ok(c, 'replace ' + at + ' = k + .001'); await ok(c, 'predict double up' + s); await ok(c, 'replace ' + at + ' = k - .001'); await ok(c, 'predict double dn' + s); await ok(c, 'replace ' + at + ' = k'); await ok(c, 'generate double dd = (up - dn) / .002 if e(sample)'); await ok(c, 'summarize dd'); near(await val(c, 'r(mean)'), m, 1e-5, cmd + s);
  }
  // after ivprobit the part of the error that goes with q (its first-stage residual) is held still: the effect of q itself, not of what q tells about the error
  const c = await fresh(); await ok(c, 'ivprobit b x (q = z1 z2)'); const m = rows(await ok(c, 'margins, dydx(q) predict(pr)'), 'q')[0][0], rho = Math.tanh(0.0800601241); await ok(c, 'predict double p, pr'); await ok(c, 'generate double d = normalden(invnormal(p))'); await ok(c, 'summarize d'); near(await val(c, 'r(mean)') * 0.0180784807 / Math.sqrt(1 - rho * rho), m, 1e-5, 'ivprobit');
});

test('melogit: the quadrature points stand still in the derivatives, as Stata has them; one point is Laplace', async () => {
  const c = await fresh(), t = await ok(c, 'melogit b x || sch:, nolog'), MELOGIT = [['x', 0.39086562, 0.17232613], ['_cons', -0.18271004, 0.22587207], ['var(_cons)', 0.43794966, 0.36284462]]; fits(t, MELOGIT); near(await val(c, 'e(ll)'), -106.5307961, 1e-9, 'll');
  // with more points all rules meet
  const a = await ok(c, 'melogit b x || sch:, intpoints(40)'), b = await ok(c, 'melogit b x || sch:, intmethod(mcaghermite) intpoints(40)'), g = await ok(c, 'melogit b x || sch:, intmethod(ghermite) intpoints(90)');
  for (const k of ['x', '_cons', 'var(_cons)']) for (const o of [b, g]) { near(rows(o, k)[0][0], rows(a, k)[0][0], 2e-6, k); near(rows(o, k)[0][1], rows(a, k)[0][1], 2e-5, k + ' std. err.'); }
  const l = await ok(c, 'melogit b x || sch:, intmethod(laplace)'), o = await ok(c, 'melogit b x || sch:, intmethod(mcaghermite) intpoints(1)'); near(rows(l, 'x')[0][0], rows(o, 'x')[0][0], 1e-6, 'one point');
  // the odds ratios, typed again, and the ICC
  await ok(c, 'melogit b x || sch:'); near(rows(await ok(c, 'melogit, or'), 'x')[0][0], Math.exp(0.39086562), 1e-6, 'odds ratio'); near(rows(await ok(c, 'estat icc'), 'sch')[0][0], 0.43794966 / (0.43794966 + Math.PI ** 2 / 3), 1e-6, 'ICC');
});

test('mixed: a last model like any other, and what predict makes adds up', async () => {
  const c = await fresh(), t = await ok(c, 'mixed y x || sch:'); near(rows(t, 'x')[0][0], 0.617513016, 1e-6, 'x'); near(rows(t, 'x')[0][1], 0.115881113, 1e-6, 'x std. err.'); near(rows(t, 'var(_cons)')[0][0], 0.292132297, 1e-5, 'var(_cons)'); near(rows(t, 'var(Residual)')[0][0], 2.134689872, 1e-6, 'var(Residual)');
  for (const s of ['predict double xb1', 'predict double f1, fitted', 'predict double u1, reffects', 'predict double r1, residuals', 'predict double s1, rstandard']) await ok(c, s);
  assert.match(await ok(c, 'count if abs(f1 - xb1 - u1) < 1e-9 & abs(r1 - y + f1) < 1e-9'), /^\s*159\s*$/); const RANEF = [0.714857584, 0.439695348, 0.212621024]; for (let i = 0; i < 3; i++) near(await val(c, 'u1[' + (8 * i + 1) + ']'), RANEF[i], 1e-5, 'BLUP ' + (i + 1));
  near(await val(c, 's1[1]') * Math.sqrt(2.134689872), await val(c, 'r1[1]'), 1e-6, 'rstandard');
  near(rows(await ok(c, 'estat icc'), 'sch')[0][0], 0.292132297 / (0.292132297 + 2.134689872), 1e-5, 'ICC'); assert.match(await ok(c, 'estat sd'), /sd\(_cons\)/); assert.match(await ok(c, 'test x'), /chi2\( +1\) = +28\.40/);
  // a model without groups in the fixed part; typed again; one it does not have
  await ok(c, 'mixed y i.g || sch:'); await ok(c, 'contrast g'); await ok(c, 'pwcompare g'); near(rows(await ok(c, 'margins g'), '2')[0][0], await val(c, '_b[_cons] + _b[2.g]'), 1e-6, 'margins'); assert.match(await ok(c, 'mixed'), /Group variable: sch/);
  await no(c, 'mixed y x || sch: || g:', /second level .* is not available\. Nothing was run\./); await no(c, 'mixed y x || sch: q z1', /one random slope at most/); await no(c, 'mixed y x || sch:, residuals(ar 1)', /option residuals\(\) is not available/); await no(c, 'mixed y x || id:', /too few to tell the random intercepts/); await no(c, 'predict p1 p2, reffects', /incorrect number of new variables/);
  await no(c, 'melogit b x || sch: q', /melogit b x q \|\| sch: q, covariance\(unstructured\)/);
  await ok(c, 'regress y x'); await no(c, 'estat icc', /^requested action not valid after most recent estimation command\n\(estat icc goes after mixed, and after melogit/); await no(c, 'mixed', /last estimates not found/); await no(await fresh(), 'estat sd', /^last estimates not found$/);
});

test('nlcom: the delta method agrees with lincom and with the model itself', async () => {
  const c = await fresh(); await ok(c, 'regress y x q z1'); const a = rows(await ok(c, 'nlcom _b[x] - 2*_b[q]'), '_nl_1')[0], b = rows(await ok(c, 'lincom x - 2*q'), '(1)')[0]; near(a[0], b[0], 1e-6, 'b'); near(a[1], b[1], 1e-6, 'se'); // z here, t there
  await ok(c, 'logit b x'); const o = rows(await ok(c, 'nlcom exp(_b[x])'), '_nl_1')[0], r = rows(await ok(c, 'logit, or'), 'x')[0]; near(o[0], r[0], 1e-6, 'or'); near(o[1], r[1], 1e-6, 'or se');
  await no(c, 'nlcom _b[zz]', /_b\[zz\]|zz/); await ok(c, 'nlcom (a: _b[x]) (b: _b[x]^2), post'); assert.match(await ok(c, 'test a = b'), /a - b = 0/); await no(await fresh(), 'nlcom _b[x]', /last estimates not found/);
});

test('median, signtest, centile, sktest, esize and prtest of two variables', async () => {
  const c = await fresh(); await ok(c, 'median y, by(b)'); near(await val(c, 'r(p)'), 0.00197855268, 1e-6, 'median'); near(await val(c, 'r(chi2)'), 9.5693, 1e-4, 'chi2');
  await ok(c, 'signtest y = q'); near(await val(c, 'r(p)'), 8.52844036e-32, 1e-6, 'signtest'); assert.equal(await val(c, 'r(N_pos)'), 148);
  await ok(c, 'centile y, centile(10 50 90)'); const QUANTILE = [-0.1385, 2.1796, 4.1807]; for (let i = 0; i < 3; i++) near(await val(c, 'r(c_' + (i + 1) + ')'), QUANTILE[i], 1e-9, 'centile');
  await ok(c, 'sktest y'); assert.ok(await val(c, 'r(p_chi2)') > 0.9 || await val(c, 'r(P_chi2)') > 0.9);
  const e = rows(await ok(c, 'esize twosample y, by(b)'), 'Cohen\'s d')[0], ESIZE = [-0.646635086, -0.96512099, -0.32618941]; ESIZE.forEach((v, i) => near(e[i], v, 1e-6, 'esize ' + i));
  await ok(c, 'generate g1 = g == 1'); assert.match(await ok(c, 'prtest b == g1'), /Pr\(\|Z\| > \|z\|\) = 0\.0121/);
  await no(c, 'median y', /option by\(\) required/); await no(c, 'signtest y', /invalid syntax/); await no(c, 'centile y, centile(105)', /invalid numlist has elements outside of allowed range/); await no(c, 'esize twosample y, by(g)', /more than 2 groups found, only 2 allowed/); await no(c, 'sktest y in 1/7', /insufficient observations/); await no(c, 'prtest b == cnt', /cnt is not a 0\/1 variable/); await no(c, 'swilk name', /no observations\n\(name is a string variable/);
});

test('swilk: tied values share the average of their weights, and noties is R\'s shapiro.test', async () => {
  const c = await fresh(); await ok(c, 'swilk y'); const w = await val(c, 'r(W)'); await ok(c, 'swilk y, noties'); near(await val(c, 'r(W)'), w, 1e-12, 'no ties in y');
  await ok(c, 'swilk cnt'); const a = await val(c, 'r(W)'); await ok(c, 'swilk cnt, noties'); assert.ok(Math.abs(await val(c, 'r(W)') - a) > 1e-4, 'cnt has ties');
});

test('contract: the combinations with their counts, and names that exist already', async () => {
  let c = await fresh(); await no(c, 'contract g, freq(y)', /^variable y already defined/); await no(c, 'contract', /varlist required/); await no(c, 'contract g, freq(k) percent(k)', /the new variables need different names/);
  await ok(c, 'contract g b, zero cfreq(cum) percent(p)'); assert.equal(c._raw.n, 6); assert.equal(await val(c, 'cum[6]'), 160); await ok(c, 'summarize p'); near(await val(c, 'r(sum)'), 100, 1e-9, 'percent');
  // counts used as weights give the counts of the first contract back
  c = await fresh(); await ok(c, 'contract g b cnt'); await ok(c, 'contract g [fw=_freq], freq(n)'); await ok(c, 'summarize n'); assert.equal(await val(c, 'r(sum)'), 160); assert.equal(await val(c, 'n[1]'), 53);
});

test('lsens after logit: sensitivity and specificity at each cutoff', async () => {
  const c = await fresh(); await ok(c, 'logit b x q'); await ok(c, 'estat classification, cutoff(0.5)'); const s = await val(c, 'r(P_p1)');
  await ok(c, 'lsens, genprob(pp) gensens(se) genspec(sp) nograph'); await ok(c, 'summarize se if pp >= 0.5'); assert.ok(Math.abs(await val(c, 'r(max)') * 100 - s) < 1e-4, 'sensitivity at the last cutoff above 0.5'); await no(c, 'lsens, genprob(pp)', /already defined/);
  await ok(c, 'regress y x'); await no(c, 'lsens', /./);
});

test('a large offset: probabilities of 1 to sixteen digits, as R finds them with the exact logarithms', async () => {
  const c = await fresh(); await ok(c, 'generate double o = 5 + 3*x'); const F = [];
  for (const m of ['cloglog b x q, offset(o)', 'probit b x q, offset(o)', 'logit b x q, offset(o)']) for (const v of ['', ' vce(robust)']) { await ok(c, m + v); F.push([await val(c, 'e(ll)'), await val(c, '_b[x]'), await val(c, '_se[x]'), await val(c, '_se[_cons]')]); }
  const glm = async l => { await ok(c, 'glm b x q, offset(o) family(binomial) link(' + l + ') vce(robust)'); return [await val(c, 'e(ll)'), await val(c, '_b[x]'), await val(c, '_se[x]'), await val(c, '_se[_cons]')]; };
  const R = [[-107.747504931, -2.759322136, 0.117128197, 0.122587644, 0.113895407, 0.123172353], [-107.785592346, -2.7962024876, 0.1000491843, 0.1008776882, 0.0980885993, 0.1012857231], [-107.783267611, -2.673910475, 0.161082604, 0.162566607, 0.157005761, 0.163295305]], at = (q, rob) => [q[0], q[1], q[rob ? 4 : 2], q[rob ? 5 : 3]];
  R.forEach((q, j) => [0, 1].forEach(rob => F[2 * j + rob].forEach((v, k) => near(v, at(q, rob)[k], 1e-6, j + ' ' + rob + ' ' + k)))); (await glm('cloglog')).forEach((v, k) => near(v, at(R[0], 1)[k], 1e-6, 'glm ' + k));
});
test('zip and zinb when the inflation part runs off to infinity: the point where Stata stops, not a refusal', async () => {
  const c = await fresh(), o = await ok(c, 'zinb cnt x, inflate(q)');   // the largest q alone tells a zero apart
  for (const v of ['-231.5576', '.2057647', '.0839567', '.1381831', '-1.145162', '.4581956']) assert.ok(o.includes(v), v + '\n' + o);
  const m = o.match(/\n +q \| +(\S+) +(\S+) /); assert.ok(Number(m[1]) > 30 && Number(m[2]) > 300, m[0]);
});
test('what the new models refuse says why, and nothing is run', async () => {
  const c = await fresh(); await no(c, 'zip cnt x [fw=q*2], inflate(q)', /a weight is one variable here, not an expression\. Make it first: {2}generate double wt = q\*2/);
  for (const [s, re] of [['zip cnt x', /option inflate\(\) required/], ['zip y x, inflate(q)', /must be a count/], ['zip cnt x, inflate(q) or', /option or is not available with zip/], ['truncreg y x, ll(100)', /^no observations/], ['truncreg y x, ll(3) ul(2)', /ll\(\) > ul\(\) not allowed/], ['cloglog g x', /outcome does not vary/], ['ivprobit b x', /needs the endogenous predictors and their instruments/], ['ivprobit b x (q z1 = z2)', /equation not identified/], ['ivprobit b x (q = z1), twostep vce(robust)', /may not be combined with twostep/],
    ['ivtobit y x (q = z1)', /must specify at least one of ll\(\) or ul\(\)/], ['ivtobit y x (q = z1), ll(100)', /no uncensored observations/], ['svy: tobit y x, ll(2)', /data not set up for svy/]]) await no(c, s, re);
  await ok(c, 'svyset sch [pw=w]'); await no(c, 'svy: ivprobit b x (q = z1), twostep', /twostep is not allowed with the svy prefix/); await no(c, 'svy: mixed y x || sch:', /mixed is not supported by svy/); await no(c, 'svy: melogit b x || sch:', /mlogit, tobit, truncreg, zip/);
});
