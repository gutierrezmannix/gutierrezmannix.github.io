// Build .155, review of the numbers of the panel commands: what was found wrong against R 4 or the manual's formulas and put right,
// run on the shipped bundle:
//   node --test calculator/tests/panel-review-rb.test.mjs
// The data are made up here: 40 countries, 3 to 8 years each between 2001 and 2008, one of them seen once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run } from './validation/runner.mjs';

function panel() {
  let s = 41155; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), r = (v, d) => String(+v.toFixed(d)), L = ['cid,year,region,y,x,w,pop,left,war,strikes,level,wt'];
  for (let c = 1; c <= 40; c++) { const a = 0.8 * z(), T = c === 7 ? 1 : 3 + (c % 6), t0 = 2001 + (c % (9 - Math.min(8, T))); for (let t = t0; t < t0 + T; t++) { const x = 0.4 * a + z(), w = 8 + 1.5 * z(), left = u() < 0.45 ? 1 : 0, e = a + 0.7 * x - 0.2 * (w - 8) + 0.05 * (t - 2004) + 0.02 * (t - 2004) ** 2, y = 2 + e + 0.8 * z(), l = e + Math.log(1 / u() - 1) > 0 ? 1 : 0, m = Math.exp(0.4 * e); let k = 0, p = Math.exp(-m), q = u(); while (q > p && k < 40) { q -= p; k++; p *= m / k; } L.push([c, t, 1 + c % 9, r(y, 3), r(x, 3), r(w, 3), r(w * 1e6, 0), left, l, k, 1 + (e > 0.6) + (e > -0.4) + (left && u() < 0.4 ? 1 : 0), 1 + c % 3].join(',')); } }
  return L.join('\n') + '\n';
}
const CSV = panel(), ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const fresh = async () => { const c = await open(Buffer.from(CSV), 'rb.csv'); await ok(c, 'xtset cid year'); return c; };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read|NaN/, cmd); };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-300, Math.abs(b)), what + ': ' + a + ' for ' + b);

// year and its square, not centred: the same model as with t = year - 2004, whose coefficients and variances give those of year exactly
// (b_year = b_t - 4008 b_tt). The standard errors were wrong in the second to fourth digit
// build .156: from calendar years (1 - R2 of the square 1e-6) Stata's _rmcoll leaves the square out in all of these but regress, xtreg fe and
// xtpcse, so the years are counted from 1800 here (3e-5: kept, and still hard on the arithmetic)
test('year and year squared: the standard errors of the same model with the years counted from 2004', async () => {
  const c = await fresh(); await ok(c, 'generate double t = year - 2004'); await ok(c, 'generate double z = year - 1800'); const M = [], Q = ' x c.z##c.z', add = (a, b) => M.push([a, b]);
  for (const o of [', re vce(robust)', ', re vce(cluster region)', ', mle', ', mle vce(robust)', ', cre vce(robust)', ', pa', ', pa vce(robust)', ', fe vce(robust)']) add('xtreg y' + Q, o);
  for (const o of [', re', ', re vce(robust)', ', fe', ', pa vce(robust)']) add('xtlogit war' + Q, o); add('xtprobit war' + Q, ', re vce(robust)'); add('xtprobit war' + Q, ', pa');
  for (const o of [', re', ', re vce(robust)', ', normal', ', fe vce(robust)', ', pa vce(robust)']) add('xtpoisson strikes' + Q, o); add('clogit war' + Q, ', group(cid) vce(robust)'); add('xtpcse y' + Q, ', hetonly'); add('xtpcse y' + Q, ', pairwise');
  // the commands of the cross-section share the variance code
  add('logit war' + Q, ', vce(cluster cid)'); add('probit war' + Q, ''); add('probit war' + Q, ', vce(robust)'); add('poisson strikes' + Q, ', vce(robust)'); add('nbreg strikes' + Q, ''); add('oprobit level' + Q, ', vce(cluster cid)'); add('glm strikes' + Q, ', family(poisson) vce(robust)'); add('regress y' + Q, ', vce(cluster cid region)');   // build .156: by cid and year the matrix has a negative eigenvalue, and what Stata keeps of it depends on the origin of z
 
  for (const [m, o] of M) {
    await ok(c, m + o); const g = [await val(c, '_se[z]'), await val(c, '_se[c.z#c.z]'), await val(c, '_b[x]'), await val(c, '_se[x]'), await val(c, '_b[z]')];
    await ok(c, (m + o).replace(/c\.z##c\.z/, 'c.t##c.t')); await ok(c, 'lincom t - 408*c.t#c.t'); const se = await val(c, 'r(se)'), b = await val(c, 'r(estimate)'); near(g[0], se, 1e-5, m + o + ' se year'); near(g[4], b, 2e-5, m + o + ' b year');
    near(g[1], await val(c, '_se[c.t#c.t]'), 1e-5, m + o + ' se year2'); near(g[2], await val(c, '_b[x]'), 1e-6, m + o + ' b x'); near(g[3], await val(c, '_se[x]'), 1e-6, m + o + ' se x');
  }
});

test('xtreg, re sa: sigma_u does not depend on the year the time trend is counted from', async () => {
  const c = await fresh(); await ok(c, 'generate double t = year - 2004'); await ok(c, 'generate double z = year - 1800'); await ok(c, 'xtreg y x c.z##c.z, re sa'); const g = [await val(c, 'e(sigma_u)'), await val(c, '_b[x]'), await val(c, 'e(chi2)')];
  await ok(c, 'xtreg y x c.t##c.t, re sa'); near(g[0], await val(c, 'e(sigma_u)'), 1e-7, 'sigma_u'); near(g[1], await val(c, '_b[x]'), 1e-7, 'b x'); near(g[2], await val(c, 'e(chi2)'), 1e-6, 'chi2');
});

test('hausman: a predictor in persons (its variance is 1e-14 of the others) counts as in millions of persons', async () => {
  const c = await fresh(), get = t => Number((/= +([\d.]+)\nProb/.exec(t) || [])[1]), out = [];
  for (const v of ['w', 'pop']) { await ok(c, 'xtreg y x left ' + v + ', fe'); await ok(c, 'estimates store f' + v); await ok(c, 'xtreg y x left ' + v + ', re'); await ok(c, 'estimates store r' + v); for (const o of ['', ', sigmamore']) { const t = await ok(c, 'hausman f' + v + ' r' + v + o); assert.match(t, /chi2\(3\) = /, v + o); assert.doesNotMatch(t, /the rank of the differenced/, v + o); out.push(get(t)); } }
  assert.equal(out[0], out[2]); assert.equal(out[1], out[3]);
});

test('messages: a panel fitted without error in xtgls, igls; lrtest between two commands ([R] lrtest, option force)', async () => {
  const c = await fresh(); await no(c, 'xtgls y x w, panels(het) igls', /^convergence not achieved\n\(the error variance of cid = 7 goes to 0/);
  await ok(c, 'xtreg y x w, mle'); await ok(c, 'estimates store m'); await ok(c, 'regress y x w'); await ok(c, 'estimates store o'); await no(c, 'lrtest m o', /^test involves different estimators: xtreg vs\. regress/); assert.match(await ok(c, 'lrtest m o, force'), /LR chi2\(2\)/);
  await ok(c, 'xtreg w x, mle'); await no(c, 'lrtest m .', /^the dependent variables differ: y vs\. w/);
});

test('regress and logit take a factor of more than 60 levels and three-way terms, which the Regression page does not', async () => {
  const L = ['cid,year,y,x,z,d']; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5; for (let c = 1; c <= 70; c++) { const u = 4 * r(); for (let t = 0; t < 6; t++) { const x = 3 * r() + u / 4, z = 2 * r(), y = 1 + 0.5 * x + u + 0.2 * x * z + r(); L.push([c, 2000 + t, y.toFixed(4), x.toFixed(4), z.toFixed(4), +(y + 6 * r() > 1)].join(',')); } }
  const c = await open(Buffer.from(L.join('\n') + '\n'), 'many.csv');
  assert.match(await ok(c, 'regress y x i.cid'), /Number of obs {3}= {7}420\n[^]*F\(70, 349\)/); const b = await val(c, '_b[x]'), se = await val(c, '_se[x]'); await ok(c, 'xtset cid year'); await ok(c, 'xtreg y x, fe'); assert.ok(Math.abs(b - await val(c, '_b[x]')) < 1e-9 && Math.abs(se - await val(c, '_se[x]')) < 1e-9, 'the country indicators are the fixed effects');
  assert.match(await ok(c, 'regress y c.x##c.z##i.d'), /F\(7, 412\)/); assert.match(await ok(c, 'testparm c.x#c.z#i.d'), /1\.d#c\.x#c\.z = 0/); assert.match(await ok(c, 'logit d c.x##c.x##c.x'), /LR chi2\(3\)/);
});
