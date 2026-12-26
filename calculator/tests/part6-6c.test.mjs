// Build .156: panel models of binary and count outcomes, and population-averaged models, as the Stata 19 run of part 6 shows them:
//   node --test calculator/tests/part6-6c.test.mjs
// The run itself is compared in tests/stata-cert-part6.test.mjs. Here its rules on other, made-up data: 12 clinics seen at up to 8
// visits, with gaps, one clinic seen once and one without events; against R 4.3 where a number is needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run, runDo } from './validation/runner.mjs';

function clinics() {
  let s = 61561; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => { let t = 0; for (let k = 0; k < 12; k++) t += u(); return t - 6; }, L = ['id,visit,y,n,x,urban,cost,w'];
  for (let c = 1; c <= 12; c++) { const a = 0.9 * z(), urb = c % 2; let e = z(); for (let v = 1; v <= 8; v++) { e = 0.6 * e + 0.8 * z(); const x = (0.4 * a + z()).toFixed(3), gone = u(); if (c === 12 && v > 1 || c <= 3 && v === 5 && gone < 0.9) continue;
    const y = u() < 1 / (1 + Math.exp(0.3 - 0.7 * x - a)) ? 1 : 0; let n = 0, m = Math.exp(0.5 + 0.25 * x + 0.5 * a), p = Math.exp(-m), f = p; const q = u(); while (q > f && n < 60) { n++; p *= m / n; f += p; } if (c === 11) n = 0;
    L.push([c, v, y, n, x, urb, (20 + 3 * x + 2 * a + 2 * e).toFixed(2), 1 + c % 3].join(',')); } }
  return L.join('\n') + '\n';
}
const CSV = clinics(), data = csv => open(Buffer.from(csv), 'clinics.csv');
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
// from R 4.3: the closed-form likelihood of the gamma model with numerical derivatives, and the estimating equations written out
const GAMMA = { '_b[x]': 0.2788273055, '_b[/lnalpha]': -0.4379758892, '_se[x]': 0.108240297, '_se[_cons]': 0.2219664231, '_se[/lnalpha]': 4.862882894, 'e(chi2)': 20.85817744 }, FE_ROBUST = 0.08435649474, AR1 = { '_b[x]': 3.202196366, '_b[_cons]': 20.71298461, '_se[x]': 0.2088375399, '_se[_cons]': 0.4294319166 };
const fresh = async () => { const c = await data(CSV); await ok(c, 'xtset id visit'); return c; };
if (process.env.DUMP) (await import('node:fs')).writeFileSync(process.env.DUMP, CSV);

test('importance weights are repeated panels, in all the random- and fixed-effects models', async () => {
  const L = CSV.trim().split('\n'), w = l => Number(l.split(',')[7]), B = [L[0] + ',id2', ...L.slice(1).flatMap(l => Array.from({ length: w(l) }, (_, k) => l + ',' + (Number(l.split(',')[0]) * 10 + k)))].join('\n') + '\n';
  const a = await fresh(), b = await data(B); await ok(b, 'xtset id2 visit');
  for (const m of ['xtlogit y x', 'xtprobit y x', 'xtpoisson n x', 'xtpoisson n x, normal', 'xtlogit y x, fe', 'xtpoisson n x, fe', 'xtlogit y x, intmethod(ghermite)']) {
    const [h, o] = m.split(', '), t = await ok(a, h + ' [iw=w]' + (o ? ', ' + o : '')); await ok(b, m); for (const k of ['_b[x]', '_se[x]', 'e(ll)', 'e(chi2)']) near(await val(a, k), await val(b, k), 1e-9, m + ' ' + k); assert.match(t, /Number of obs +=/); assert.ok(await val(a, 'e(N)') < await val(b, 'e(N)'), 'N counts observations, not weights'); }
  assert.match((await run(a, 'xtlogit y x [fw=w]')).error, /^fweights not allowed\n\(xtlogit, re takes iweights/); assert.match((await run(a, 'xtlogit y x [iw=visit]')).error, /weights must be constant within id/); assert.match((await run(a, 'xtlogit y x [iw=w], vce(robust)')).error, /vce\(robust\) with iweights is not available/);
});

test('xtpoisson with vce(robust): no G/(G - 1), and for the gamma effect the score of ln(alpha) once per observation', async () => {
  const c = await fresh(); let t = await ok(c, 'xtpoisson n x, vce(robust)');
  for (const [k, v] of Object.entries(GAMMA)) near(await val(c, k), v, 2e-5, k); assert.ok(t.includes('(Std. err. adjusted for clustering on id)'.padStart(78))); assert.match(t, /^LR test of alpha=0: chibar2\(01\)/m); assert.match(t, /^ +Wald chi2\(1\) +=/m);
  t = await ok(c, 'ereturn list'); assert.match(t, /e\(user\) : "xtps_lf"/); assert.match(t, /e\(V_modelbased\) : {2}3 x 3/); assert.doesNotMatch(t, /N_clust|clustvar/);
  await ok(c, 'xtpoisson n x, fe'); const se0 = await val(c, '_se[x]'); await ok(c, 'xtpoisson n x, fe vce(robust)'); near(await val(c, '_se[x]'), FE_ROBUST, 1e-6, 'fe robust'); assert.ok(se0 !== await val(c, '_se[x]'));
});

test('predict, pr and margins use the integration points of the model and say how many', async () => {
  const c = await fresh(); for (const [m, F] of [['xtlogit', 'invlogit'], ['xtprobit', 'normal']]) {
    await ok(c, m + ' y x urban, intpoints(3)'); assert.match(await ok(c, 'predict double p, pr'), /^\(using 3 quadrature points\)$/m); await ok(c, 'predict double xb, xb');
    // three points: 0 and ±√3, weights 2/3 and 1/6
    const s = await val(c, 'e(sigma_u)'); await ok(c, `generate double q = 2/3*${F}(xb) + (${F}(xb + sqrt(3)*${s}) + ${F}(xb - sqrt(3)*${s}))/6 - p`); await ok(c, 'summarize q'); assert.ok(Math.max(Math.abs(await val(c, 'r(max)')), Math.abs(await val(c, 'r(min)'))) < 1e-12, m);
    await ok(c, 'summarize p'); const mean = await val(c, 'r(mean)'); await ok(c, 'margins, post'); near(await val(c, '_b[_cons]'), mean, 1e-10, 'margins'); await ok(c, 'drop p xb q'); }
  // the delta-method error with a variance component: against numerical derivatives
  await ok(c, 'xtlogit y x, intpoints(3)'); const b = [await val(c, '_b[x]'), await val(c, '_b[_cons]'), await val(c, '_b[/lnsig2u]')], g = await c._ceE.V.map(r => Array.from(r)), xs = CSV.trim().split('\n').slice(1).map(l => Number(l.split(',')[4])), ex = t => t.length && xs.reduce((a, x) => { const L = e => 1 / (1 + Math.exp(-e)), s = Math.exp(t[2] / 2) * Math.sqrt(3), e = t[1] + t[0] * x, d = v => L(v) * (1 - L(v)); return a + t[0] * (2 / 3 * d(e) + (d(e + s) + d(e - s)) / 6); }, 0) / xs.length;
  const J = b.map((_, j) => { const h = 1e-5, p = b.slice(), q = b.slice(); p[j] += h; q[j] -= h; return (ex(p) - ex(q)) / (2 * h); }), se = Math.sqrt(J.reduce((a, u, i) => a + J.reduce((d, v, j) => d + u * v * g[i][j], 0), 0)); await ok(c, 'margins, dydx(x) post'); near(await val(c, '_b[x]'), ex(b), 1e-9, 'dydx'); near(await val(c, '_se[x]'), se, 1e-6, 'its SE');
});

test('corr(ar1): the mean product of neighbours over the mean square', async () => {
  const c = await fresh(), t = await ok(c, 'xtgee cost x, corr(ar1) force nolog'); assert.match(t, /^note: {2}some groups have fewer than 2 observations\n {7}not possible to estimate correlations for those groups\n {7}1 groups omitted from estimation$/m);
  // the residuals of the last step, by hand
  await ok(c, 'predict double m if e(sample)'); await ok(c, 'generate double r = cost - m'); await ok(c, 'sort id visit'); await ok(c, 'by id: generate double rr = r*r[_n-1]'); await ok(c, 'summarize rr'); const u = await val(c, 'r(mean)'); await ok(c, 'generate double r2 = r^2'); await ok(c, 'summarize r2'); const a = u / await val(c, 'r(mean)');
  near(Number(/autocorrelation: (\S+)/.exec(await ok(c, 'estat wcorrelation, compact'))[1]), a, 1e-5, 'alpha'); near(c._ceE.xl.al, a, 1e-5, 'alpha, all digits');
  for (const [k, v] of Object.entries(AR1)) near(await val(c, k), v, 1e-5, k);
  assert.match(await ok(c, 'xtgee cost x, corr(ar1) nolog'), /^note: {2}observations not equally spaced\n {7}modal spacing is delta visit = 1 unit\n {7}\d groups? omitted from estimation\nnote: {2}some groups/m);
});

test('corr(unstructured) that is no correlation matrix, and iterate(): the table, then r(430)', async () => {
  const c = await fresh(); let r = await run(c, 'xtgee cost x if id >= 4 & id <= 7, corr(unstructured) nolog'); assert.match(r.error, /^convergence not achieved/); assert.match(r.text, /GEE population-averaged model/); assert.match(r.text, /^ +x \| /m);
  assert.equal(await val(c, 'e(nonpdcorr)'), 1); const R = c._ceE.xl.R; assert.ok(R.every(q => q.every(v => Math.abs(v) <= 1)), 'none beyond 1'); assert.ok(R.some(q => q.some((v, j) => Math.abs(v) === 1 && q !== R[j])), 'some are held at 1'); await run(c, 'xtgee cost x if visit >= 5, corr(unstructured) nolog'); assert.equal(c._ceE.xl.R.length, 8, 'a row for every visit in the data, also those the if leaves out'); assert.match(await ok(c, 'estat wcorrelation'), /^ {3}r2 \| {9}0 {10}1 {45}$/m);
  r = await run(c, 'xtgee cost x, iterate(1) nolog'); assert.match(r.error, /^convergence not achieved/); assert.match(r.text, /Correlation: exchangeable/); await ok(c, 'capture xtgee cost x, iterate(1)'); assert.equal((await ok(c, 'display _rc')).trim(), '430');
});

test('estat wcorrelation is laid out as in Stata', async () => {
  const c = await fresh(); await ok(c, 'xtgee cost x, nolog'); let L = (await ok(c, 'estat wcorrelation')).split('\n'), i = L.indexOf('      |        c1         c2         c3         c4         c5         c6 '); assert.ok(i > 0); assert.equal(L[i + 1], '------+' + '-'.repeat(66)); assert.equal(L[i + 2], '   r1 |         1' + ' '.repeat(56)); assert.ok(L.includes('      |        c7         c8 ')); assert.ok(L.includes('------+----------------------'));
  L = (await ok(c, 'estat wcorrelation, format(%6.3f)')).split('\n'); assert.ok(L.includes('      |     c1      c2      c3      c4      c5      c6      c7      c8 ')); assert.ok(L.includes('------+' + '-'.repeat(64)));
  assert.match(await ok(c, 'estat wcorrelation, compact'), /^Error structure: exchangeable\nEstimated within-id correlation: -?\.\d+$/m);
});

test('notes, labels and what is stored', async () => {
  const c = await fresh(); let t = await ok(c, 'xtpoisson n x urban, fe nolog'); assert.match(t, /^note: 1 group \(1 obs\) dropped because of only one obs per group\nnote: 1 group \(8 obs\) dropped because of all zero outcomes\nnote: urban dropped because it is constant within group$/m); assert.doesNotMatch(t, /^ +urban \|/m);
  assert.match(await ok(c, 'margins'), /^ +_cons \| +-?[\d.]+ +[\d.]+/m); assert.match(await ok(c, 'ereturn list'), /e\(predict\) : "xtpoisson_fe_p"/);
  assert.match(await ok(c, 'xtpoisson cost x, nolog'), /^note: you are responsible for interpretation of non-count dep\. variable$/m); assert.doesNotMatch(await ok(c, 'xtpoisson n x, nolog'), /responsible/);
  t = await ok(c, 'clogit y x [fw=w], group(id)'); const m = /note: (\d+) groups? \((\d+) obs\) omitted because of all positive/.exec(t), L = CSV.trim().split('\n').slice(1).map(l => l.split(',').map(Number)), G = new Map(); for (const l of L) G.set(l[0], [...(G.get(l[0]) || []), l]); let g = 0, n = 0; for (const q of G.values()) if (q.every(l => l[2] === q[0][2])) { g += q[0][7]; n += q.length * q[0][7]; } assert.deepEqual([+m[1], +m[2]], [g, n], 'weighted');
  t = await ok(c, 'clogit y x, group(id) vce(robust)'); assert.ok(t.includes('(Std. err. adjusted for clustering on id)'.padStart(78))); assert.equal((await ok(c, 'display e(vce)')).trim(), 'robust'); assert.match(await ok(c, 'clogit y x, group(id) vce(cluster id)'), /adjusted for \d+ clusters in id\)/);
  await ok(c, 'xtgee cost x [pw=w], nolog'); let a = 0, b = 0; for (const q of G.values()) { a += q[0][7] * q.length; b += q[0][7]; } near(await val(c, 'e(g_avg)'), a / b, 1e-12, 'e(g_avg) weighted'); near(await val(c, 'e(chi2_dis)'), await val(c, 'e(chi2_dev)') / await val(c, 'e(df_pear)'), 1e-12, 'dispersion');
  t = await ok(c, 'xtgee n x, family(poisson) corr(independent) nolog'); assert.match(t, /^Pearson chi2\(\d+\) {5}= +[\d.]+ {20}Deviance {9}= +[\d.]+$/m); assert.match(await ok(c, 'predict mu'), /^\(option mu assumed; Exponentiated linear prediction\)$/m);
  await ok(c, 'xtlogit y x'); assert.ok(await val(c, 'e(ic)') >= 1); t = await ok(c, 'ereturn list'); for (const q of ['e(predict) : "xtlogit_re_p"', 'e(user) : "xtlogit_d2"', 'e(technique) : "nr"', 'e(gradient) :  1 x 3', 'e(ilog) :  1 x 20']) assert.ok(t.includes(q), q);
  t = await ok(c, 'margins, predict(pu0)'); assert.match(t, /Pr\(y=1 \| u_i=0\), predict\(pu0\)/);
});

test('the maximizer: eigenvectors, a point that is not concave, a variance at 0', async () => {
  const c = await fresh(), A = [[4, 1, 0.5], [1, -2, 0.3], [0.5, 0.3, 1]], E = c.xlEig(A); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) near(1 + E.l.reduce((t, l, k) => t + l * E.V[i][k] * E.V[j][k], 0), 1 + A[i][j], 1e-12, 'V diag(l) V\'');
  // -(x² - 1)² - (y - x)²: at (0.1, 0) the curvature in x is upwards; the maximum is at (1, 1)
  const f = th => { const [x, y] = th, q = x * x - 1; return { ll: -10 - q * q - (y - x) ** 2, g: Float64Array.of(-4 * x * q + 2 * (y - x), -2 * (y - x)), H: [Float64Array.of(-12 * x * x + 4 - 2, 2), Float64Array.of(2, -2)] }; }, r = c.xlMax(f, [0.1, 0]); assert.ok(r && r.conv); near(r.th[0], 1, 1e-3, 'x'); near(r.th[1], 1, 1e-3, 'y');
  assert.equal(c.xlMax(th => ({ ll: -Math.exp(th[0]), g: Float64Array.of(-Math.exp(th[0])), H: [Float64Array.of(-Math.exp(th[0]))] }), [0], null, t => t[0] < -10), null, 'a limit');
  // no variation between the clinics beyond chance: rho goes to 0 and the test says so
  await ok(c, 'set seed 5'); await ok(c, 'generate byte z = mod(id + visit, 2)'); assert.match(await ok(c, 'xtlogit z x'), /LR test of rho=0: chibar2\(01\) = 0\.00 +Prob >= chibar2 = 1\.000/);
});
