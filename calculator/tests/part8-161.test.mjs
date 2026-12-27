// Build .161: what the Stata 19 run of part 8 changed, on data of our own: conditions on repeated value labels, a base category that predicts
// the outcome perfectly, weights by command, igmm, center and hac. node --test calculator/tests/part8-161.test.mjs
// The numbers beside a name in capitals come from R 4.3 (glm, lm, and the matrix formulas the console logs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run } from './validation/runner.mjs';

function data() {
  let s = 161; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), L = ['id,x,z1,z2,q,y,g,d,w,n,far'];
  for (let i = 1; i <= 120; i++) { const c = z(), z1 = z(), z2 = z(), q = 0.6 * z1 + 0.4 * z2 + 0.5 * c + z(), x = z(), g = 1 + (i * 7) % 4, d = g === 1 ? 0 : u() < 1 / (1 + Math.exp(0.3 - x - 0.4 * (g - 3))) ? 1 : 0, y = 1 + 0.5 * x + 0.8 * q + 0.7 * c + z(); L.push([i, x.toFixed(4), z1.toFixed(4), z2.toFixed(4), q.toFixed(4), y.toFixed(4), g, d, (0.5 + 2 * u()).toFixed(3), Math.floor(4 * u()), Math.ceil(i / 6)].join(',')); }
  return L.join('\n') + '\n';
}
const CSV = data(), fresh = () => open(Buffer.from(CSV), 'eight.csv');
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text + (r.notes ? '\n' + r.notes : ''); };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); };
const rows = (t, name) => t.split('\n').filter(l => l.split('|')[0].trim() === name && /\|/.test(l)).map(l => l.split('|')[1].trim().split(/\s+/).map(Number));

test('a condition on a variable whose labels repeat takes the codes it names', async () => {
  const c = await fresh(), n = async cond => Number((await ok(c, 'count if ' + cond)).trim().replace(/,/g, '')), want = {};
  const C = ['g == 3', 'g == 1', 'g != 1', 'inlist(g, 1, 3)', 'inlist(g, 3)', 'g == 1 | g == 3', 'g >= 3', 'inrange(g, 2, 3)', '!inlist(g, 1, 3)']; for (const k of C) want[k] = await n(k);
  assert.equal(want['inlist(g, 1, 3)'], 60); await ok(c, 'label define L 1 "No" 2 "Yes" 3 "No" 4 "Maybe"'); await ok(c, 'label values g L');
  for (const k of C) assert.equal(await n(k), want[k], k);
  const t = await ok(c, 'tabulate g if inlist(g, 1, 3)'); assert.equal((t.match(/^ +No \| +30 /gm) || []).length, 2, t);
  assert.match(await ok(c, 'ttest y if inlist(g, 1, 3), by(g)'), /diff = mean\(No\) - mean\(No\)/);
  await ok(c, 'generate one = g == 1'); assert.match(await ok(c, 'count if one == 1'), /^\s*30\s*$/);
  // one name for the outcome cannot serve twice: Stata calls the equation _eq_3
  const m = await ok(c, 'mlogit g x, nolog'); assert.match(m, /^_eq_3 +\|/m); assert.equal((m.match(/^No +\|/gm) || []).length, 1);
});

test('a base category whose rows all fail: they leave the model, and the last level has no coefficient', async () => {
  const c = await fresh(), t = await ok(c, 'logit d x i.g, nolog');
  assert.match(t, /^note: 1\.g != 0 predicts failure perfectly;\n {6}1\.g omitted and 30 obs not used\.\n\nnote: 4\.g omitted because of collinearity\.$/m); assert.match(t, /Number of obs = +90/);
  assert.match(t, /^ +1 +\| +0 +\(empty\)$/m); assert.match(t, /^ +4 +\| +0 +\(omitted\)$/m);
  // the same model on the rows that are left, with the last level as the base
  const b = await ok(c, 'logit d x ib4.g if g > 1, nolog'); for (const k of ['x', '2', '3', '_cons']) assert.deepEqual(rows(t, k)[0], rows(b, k)[0], k);
  await ok(c, 'logit d x i.g, nolog'); await ok(c, 'predict p'); await ok(c, 'predict r, rules'); await ok(c, 'predict a, asif');
  assert.match(await ok(c, 'count if missing(p)'), /^\s*30\s*$/); assert.match(await ok(c, 'count if r == 0 & g == 1'), /^\s*30\s*$/); assert.match(await ok(c, 'count if missing(a)'), /^\s*0\s*$/);
  assert.deepEqual(rows(await ok(c, 'margins g'), '1'), []);
  // a 0/1 variable whose 0 rows all fail
  await ok(c, 'generate e = g > 1'); assert.match(await ok(c, 'logit d x e, nolog'), /note: e != 1 predicts failure perfectly|note: e == 0 predicts failure perfectly/); await ok(c, 'predict f'); assert.match(await ok(c, 'count if missing(f)'), /^\s*30\s*$/); assert.match(await ok(c, 'count if missing(f) & g > 1'), /^\s*0\s*$/);
});

test('weights: the kind each command assumes for [w=], and those it does not take', async () => {
  const c = await fresh();
  for (const [cmd, k] of [['summarize y', 'analytic'], ['regress y x', 'analytic'], ['tabulate g', 'frequency'], ['logit d x', 'frequency'], ['mean y', 'frequency'], ['total y', 'frequency'], ['ci means y', 'analytic'], ['table g', 'frequency']]) assert.match(await ok(c, cmd + ' [w=n]'), new RegExp('^\\(' + k + ' weights assumed\\)', 'm'), cmd);
  assert.match(await ok(c, 'table g [w=n]'), /Sum of weights/);
  await no(c, 'histogram y [fw=w]', /may not use noninteger frequency weights/); await no(c, 'oprobit g x [aw=w]', /aweights not allowed/); await no(c, 'nbreg n x [aw=w]', /aweights not allowed/);
  await no(c, 'regress y x [pw=w], vce(ols)', /pweights not allowed with option vce\(ols\)/); await no(c, 'regress y x [iw=w], vce(robust)', /iweights go with the ordinary standard errors here/);
  // analytic weights: the mean and its standard error are those of the regression on a constant
  const m = rows(await ok(c, 'ci means y [aw=w]'), 'y')[0], g = rows(await ok(c, 'regress y [aw=w]'), '_cons')[0]; assert.equal(m[0], 120); assert.equal(m[1], g[0]); assert.equal(m[2], g[1]); assert.equal(m[3], g[4]); assert.equal(m[4], g[5]);
  // frequency weights: the data with the rows repeated
  const a = rows(await ok(c, 'ci means y [fw=n]'), 'y')[0]; await ok(c, 'drop if n == 0'); await ok(c, 'expand n'); assert.deepEqual(rows(await ok(c, 'ci means y'), 'y')[0], a);
});

test('importance weights in regress: the observations are their sum', async () => {
  const c = await fresh(), t = await ok(c, 'regress y x [iw=n]'), f = await ok(c, 'regress y x [fw=n]'); assert.equal(t, f);   // whole weights: as frequency weights
  const i = rows(await ok(c, 'regress y x [iw=w]'), 'x')[0], a = rows(await ok(c, 'regress y x [aw=w]'), 'x')[0]; assert.equal(i[0], a[0]); assert.notEqual(i[1], a[1]);
});

test('ivregress gmm: igmm, center, hac', async () => {
  const c = await fresh(); await ok(c, 'tsset id'); const b = async o => rows(await ok(c, 'ivregress gmm y x (q = z1 z2)' + o), 'q')[0];
  const two = await b(''), ig = await b(', igmm'), ce = await b(', center'), h0 = await b(', wmatrix(hac bartlett 0)'), h3 = await b(', wmatrix(hac bartlett 3)');
  assert.deepEqual(h0, two); assert.notDeepEqual(h3, two); assert.notDeepEqual(ce, two); assert.ok(Math.abs(ig[0] - two[0]) < 0.05 && ig[0] !== two[0]);
  // iterating from the end moves nothing: igmm with tight limits prints the same
  assert.deepEqual(await b(', igmm eps(1e-10) weps(1e-10)'), ig);
  // no autocorrelation counted: hac with 0 lags is the robust variance
  assert.deepEqual(rows(await ok(c, 'ivregress 2sls y x (q = z1 z2), vce(hac nwest 0)'), 'q')[0], rows(await ok(c, 'ivregress 2sls y x (q = z1 z2), vce(robust)'), 'q')[0]);
  await ok(c, 'tsset, clear'); await no(c, 'ivregress 2sls y x (q = z1 z2), vce(hac nwest 1)', /tsset|time/i);
});

test('estat gof, group(): the cut points are percentiles, and ties that merge groups are said', async () => {
  const c = await fresh(); await ok(c, 'generate k = x > 0'); await ok(c, 'logit d k if g > 1, nolog'); assert.match(await ok(c, 'estat gof, group(10)'), /There are only 2 distinct quantiles because of ties/);
});
