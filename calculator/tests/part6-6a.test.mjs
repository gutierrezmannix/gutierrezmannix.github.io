// Build .156, part 6a: xtreg and what follows it, hausman, margins and stored models as the Stata 19 run of part 6 has them:
//   node --test calculator/tests/part6-6a.test.mjs
// tests/stata-cert-part6.test.mjs compares with that run itself. Here the same rules on other data: a made-up panel of 12 units with
// gaps, one of them seen 4 times, against R 4 (lm with an indicator for each unit and year, lme4, and the formulas by hand).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run } from './validation/runner.mjs';

function panel() {
  let s = 60171; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), L = ['id,yr,area,name,y,x,w,v,fixed,ev,wt'], r = (q, d) => String(+q.toFixed(d));
  for (let c = 1; c <= 12; c++) { const a = 1.5 * z(), ar = 1 + c % 4, fx = c % 5 === 0 ? 1 : 0; for (let t = 2001; t <= 2010; t++) { const keep = u(), x = 0.6 * a + z(), w = 5 + z() + 0.1 * (t - 2001), v = z(), y = 2 + a + 0.7 * x - 0.3 * w + 0.2 * v - 0.5 * fx + 0.25 * Math.sin(t) + 0.8 * z(), ev = Math.max(0, Math.round(1.5 + 0.8 * x + z())); if (keep < 0.15 || c === 7 && t > 2004) continue; L.push([c, t, ar, 'unit' + c, r(y, 3), r(x, 3), r(w, 2), r(v, 3), fx, ev, 1 + c % 3].join(',')); } }
  return L.join('\n') + '\n';
}
const CSV = panel(), fresh = async () => { const c = await open(Buffer.from(CSV), 'units.csv'); assert.equal((await run(c, 'xtset id yr')).error, ''); return c; };
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read|NaN/, cmd); };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
const all = async (c, list, tol, what) => { for (const [k, v] of list) near(await val(c, k), v, tol, what + ' ' + k); };

test('xtreg, fe absorb(): lm with the indicators of the units and the years; Stata\'s F of the units and the one that keeps the years', async () => {
  const c = await fresh(); const t = await ok(c, 'xtreg y x w, fe absorb(yr)');
  await all(c, [['_b[x]', 0.583357787674], ['_b[w]', -0.398423089526], ['_b[_cons]', 1.90631314511], ['_se[x]', 0.0864470806426], ['_se[w]', 0.0879903654919], ['e(sigma_u)', 1.41108284995], ['e(sigma_e)', 0.743200923042], ['e(corr)', 0.464064477768], ['e(r2_b)', 0.787083522319], ['e(r2_o)', 0.517274590784], ['e(F_f)', 21.2788366726], ['e(k_absorb)', 22], ['e(df_r)', 79], ['e(df_m)', 22]], 1e-9, 'absorb(yr)');
  assert.match(t, /^-{26}\nAbsorbed variable \| Levels\n-{18}\+-{7}\n {15}yr \| {5}10\n-{26}\n-{78}$/m); assert.match(t, /^F test that all u_i=0: F\(11, 79\) = 21\.28 +Prob > F = 0\.0000$/m); assert.match(t, /F\(11, 79\) = 20\.14, {2}Prob > F = 0\.0000\)$/m);
  assert.match(await ok(c, 'ereturn list'), /e\(absvar\) : "id yr"/); for (const s of ['xb', 'u', 'd', 'e', 'ue', 'xbu', 'xbd']) await ok(c, 'predict double p' + s + ', ' + s);
  await ok(c, 'generate double k1 = abs(y - pxb - pu - pd - pe) + abs(pue - pu - pd - pe) + abs(pxbu - pxb - pu) + abs(pxbd - pxb - pd)'); await ok(c, 'summarize k1'); assert.ok(await val(c, 'r(max)') < 1e-13, 'the parts add up'); await ok(c, 'summarize pe'); near(await val(c, 'r(sd)'), 0.657293139155, 1e-9, 'e'); near(await val(c, 'pe[1]'), 0.209972872353, 1e-9, 'e of the first row');
  await ok(c, 'xtreg y x w, fe absorb(yr) vce(cluster id)'); await all(c, [['_se[x]', 0.0618575701555], ['_se[w]', 0.083850350166]], 1e-9, 'clustered: the factor counts the years');
  await ok(c, 'xtreg y x w [aw=wt], fe absorb(yr)'); await all(c, [['_b[x]', 0.563206144551], ['_b[w]', -0.360665655971], ['_se[x]', 0.0833673408748], ['_se[w]', 0.0861208375487]], 1e-9, 'aweights');
  for (const m of ['', ', cimmino', ', halperin']) { await ok(c, 'xtreg y x w, fe absorb(yr ev' + m + ')'); await all(c, [['_b[x]', 0.674639972059], ['_b[w]', -0.409251569547], ['_se[x]', 0.0951137033825], ['_se[w]', 0.0881463112555], ['e(df_r)', 75]], 1e-9, 'absorb(yr ev' + m + ')'); }
  const u = await ok(c, 'xtreg y x w, fe absorb(yr) nouitest'); assert.doesNotMatch(u, /sigma_u|F test|corr\(/); const g = await ok(c, 'xtreg y x w, fe nosigmau'); assert.doesNotMatch(g, /sigma_u|corr\(/); assert.match(g, /F test that all u_i=0/);
  await no(c, 'xtreg y x w, fe absorb(yr) vce(hc2)', /may not be combined with absorb\(\)/); await no(c, 'xtreg y x w, fe absorb(nosuch)', /^variable nosuch not found/); await no(c, 'xtreg y x w, fe absorb(i.yr)', /^factor-variable and time-series operators not allowed/); await no(c, 'xtreg y x w, fe absorb(yr, foo)', /^option foo not allowed/); await no(c, 'xtreg y x, re absorb(yr)', /^option absorb\(\) not allowed/); await no(c, 'xtreg y x, fe absorb', /absorb/);
});

test('xtreg, fe vce(hc2): each cluster\'s residuals times (I - H)^(-1/2), also for clusters that hold several units; the refusals beside it', async () => {
  const c = await fresh(); const t = await ok(c, 'xtreg y x w, fe vce(hc2)'); assert.match(t, /\| {13}Robust HC2$/m); await all(c, [['_se[_cons]', 0.351034499722], ['_se[x]', 0.0699697810063], ['_se[w]', 0.0646216278601], ['e(df_r)', 11]], 1e-9, 'hc2');
  assert.match(await ok(c, 'margins'), /^Model VCE: Robust HC2$/m); await ok(c, 'xtreg y x w, fe vce(hc2 area)'); await all(c, [['_se[_cons]', 0.353509737513], ['_se[x]', 0.0557265025228], ['_se[w]', 0.0643692045293], ['e(df_r)', 3]], 1e-9, 'hc2 area');
  await no(c, 'xtreg y x w, re vce(hc2)', /^vcetype hc2 not allowed/); await no(c, 'xtreg y x w, fe vce(hc3)', /^vcetype hc3 not allowed/); await no(c, 'xtreg y x w, fe vce(dkraay 3)', /^3 invalid name/); await no(c, 'xtreg y x w, re vce(dkraay 3)', /^vcetype dkraay not allowed/); await no(c, 'xtreg y x w, fe vce(cluster id yr)', /^panels are not nested within clusters\ncluster variable yr/); await no(c, 'xtreg y x w, fe vce(cluster id area)', /one cluster variable at a time/); await no(c, 'xtreg y x w [aw=wt], fe vce(hc2)', /with weights is not available/);
});

test('xtreg, re sa with units of different lengths: the regression of the means unweighted, its squared residuals times T', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x w, re sa'); near(await val(c, 'e(sigma_u)^2'), 0.229563305681, 1e-9, 'sigma_u'); await all(c, [['_b[_cons]', 1.53557789827], ['_b[x]', 0.845940321323], ['_b[w]', -0.314382990498], ['_se[_cons]', 0.611741484173], ['_se[x]', 0.099405076843], ['_se[w]', 0.105931041455]], 1e-9, 'sa');
  const r = await run(c, 'xtreg y x w, re sa'); assert.match(r.added.map(d => c.cmdText(d, 'r')).join('\n'), /sum\(Tb \* residuals\(b\)\^2\)/);
});

test('few clusters: the model test of xtreg needs as many clusters less 1 as slopes; regress counts the constant too', async () => {
  const c = await fresh(); assert.match(await ok(c, 'xtreg y x w v, fe vce(cluster area)'), /F\(3, 3\) +=      99\.81$/m); near(await val(c, 'e(F)'), 99.8094635134, 1e-8, 'F'); near(await val(c, 'e(p)'), 0.00167224630957, 1e-7, 'p'); assert.equal(await val(c, 'e(rank)'), 3);
  assert.match(await ok(c, 'xtreg y x w v, re vce(cluster area)'), /Wald chi2\(3\) +=    +\d+\.\d\d$/m); assert.match(await ok(c, 'xtreg y x w v ev, fe vce(cluster area)'), /F\(3, 3\) +=          \.$/m); assert.match(await ok(c, 'xtreg y x w v ev, re vce(cluster area)'), /Wald chi2\(3\) +=          \.$/m); assert.match(await ok(c, 'regress y x w v, vce(cluster area)'), /F\(2, 3\) +=          \.$/m);
});

test('weights: R2 overall and corr(u_i, Xb) of fe are unweighted; the N of mle with iweights is the number of rows', async () => {
  const c = await fresh(); for (const w of ['aw', 'fw', 'pw']) { await ok(c, 'xtreg y x w [' + w + '=wt], fe'); await all(c, [['e(r2_o)', 0.547552155697], ['e(corr)', 0.501137904132]], 1e-9, w); }
  await ok(c, 'xtreg y x w [iw=wt], mle nolog'); assert.equal(await val(c, 'e(N)'), 102);
});

test('xtreg, mle: u is the plain mean residual; at sigma_u = 0 its error, rho omitted and 4 parameters', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x w, mle nolog'); await all(c, [['_b[_cons]', 1.71823042066], ['_b[x]', 0.668624388105], ['_b[w]', -0.35218498225]], 1e-6, 'lmer'); await ok(c, 'predict double u, u'); await ok(c, 'summarize u if id == 1'); near(await val(c, 'r(mean)'), -1.48522349317, 1e-6, 'u'); assert.match(await ok(c, 'ereturn list'), /e\(predict\) : "xtrefe_p"/);
  await ok(c, 'quietly areg y x, absorb(id)'); await ok(c, 'predict double r, residuals'); const t = await ok(c, 'xtreg r x, mle nolog'); const s = await val(c, 'e(sigma_e)'); near(Number(/^ +\/sigma_u \| {10}0 +(\S+) +\. +\.$/m.exec(t)[1]), s / Math.sqrt(102), 1e-6, 'sigma_e/sqrt(N)'); assert.match(t, /^ {9}rho \| {10}0 {2}\(omitted\)$/m); assert.match(await ok(c, 'estat ic'), /\| +102 +\S+ +\S+ +4 /);
  const g = await ok(c, 'xtreg r x, re'); assert.match(g, /Within {2}= 0\.0000/); assert.match(g, /Between = 0\.0000/);
});

test('xtreg, cre: corr() is that of x_it b with the sum of the unit means, the formula of the manual in the note', async () => {
  const c = await fresh(); const t = await ok(c, 'xtreg y x w, cre'); near(await val(c, 'e(corr)'), 0.473568176773, 1e-9, 'corr'); assert.match(t, /^corr\(xit_vars\*b, xt_means\*γ\) = 0\.4736 /m); assert.match(t, /the manual's formula, x_it b with the means times γ, gives 0\.\d{4}\)$/m); assert.match(await ok(c, 'ereturn list'), /e\(marginsok\) : "default xb"[^]*e\(predict\) : "xtrecre_p"/);
  const u = await ok(c, 'xtreg y x, cre'); assert.match(u, /γ\) = 1\.0000|γ\) = 0\.\d{4}/);
});

test('one unit; no predictors', async () => {
  const c = await fresh(); const t = await ok(c, 'xtreg y x if id == 1, fe'); assert.doesNotMatch(t, /corr\(|Prob > F|Between|sigma_u|rho/); assert.match(t, /sigma_e \|/); assert.match(t, /^ +F\(1, 7\) += +\d+\.\d\d\n-{78}$/m);
  const z = await ok(c, 'xtreg y, fe'); assert.doesNotMatch(z, /Overall/); assert.match(z, /Within {2}= 0\.0000/);
});

test('margins: z after every xtreg; 0 (omitted); lags under their variable; an omitted predictor of a fixed-effects count model at its mean', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x w fixed, fe'); let t = await ok(c, 'margins, dydx(*)'); assert.match(t, / z {4}P>\|z\|/); const m = /^ +x \| +\S+ +\S+ +\S+ +\S+ +(\S+) +(\S+)$/m.exec(t); near(Number(m[1]), 0.626058022136 - 1.959963985 * 0.0865003527844, 1e-6, 'lower limit'); assert.match(t, /^ +fixed \| {10}0 {2}\(omitted\)$/m); assert.match(await ok(c, 'lincom x - w'), /P>\|t\|/); assert.match(await ok(c, 'margins'), /_cons \| +-?\d*\.\d/); assert.match(await ok(c, 'margins, at(fixed=1)'), /\(not estimable\)/); await ok(c, 'margins, dydx(x) post'); assert.match(await ok(c, 'lincom x'), /P>\|z\|/);
  await ok(c, 'xtreg y x w, be'); assert.match(await ok(c, 'margins, dydx(x)'), /P>\|z\|/);
  await ok(c, 'xtreg y x L.x w, re'); t = await ok(c, 'margins, dydx(*)'); assert.match(t, /^ {11}x \|\n {9}--\. \| +\S+.*\n {9}L1\. \| +\S+.*\n {13}\|\n {11}w \| /m);
  await ok(c, 'xtpoisson ev x fixed, fe nolog'); t = await ok(c, 'margins'); const q = /_cons \| +(\S+) +(\S+)/.exec(t); near(Number(q[1]), 0.431841279632 * -0.207205882353, 1e-6, 'x at its mean'); near(Number(q[2]), 0.106238146129 * 0.207205882353, 1e-5, 'its error'); await no(c, 'margins, at(fixed=0)', /fixed is not in the model/);   // xtpoisson, fe keeps nothing of a predictor that never changes (e(b) of S6-count2, step 1)
});

test('predict, residuals after fe is y - xb and says so; d and xbd only after absorb()', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x w, fe'); assert.match(await ok(c, 'predict double r, residuals'), /the option ue/); await ok(c, 'predict double q, ue'); await ok(c, 'generate double k = abs(r - q)'); await ok(c, 'summarize k'); assert.equal(await val(c, 'r(max)'), 0); await no(c, 'predict d1, d', /^option d not allowed/); await ok(c, 'xtreg y x w, re'); await no(c, 'predict r2, residuals', /^option residuals not allowed/);
});

test('stored models: hausman names the active one, estimates replay, dir and table', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x w, fe'); await ok(c, 'estimates store zfix'); await ok(c, 'xtreg y x w, re'); assert.match(await ok(c, 'hausman zfix'), /\| +zfix +\. +Difference/); await ok(c, 'estimates store arnd'); let t = await ok(c, 'hausman zfix .'); assert.match(t, /\| +zfix +arnd +Difference/);
  t = await ok(c, 'estimates dir'); assert.ok(t.indexOf('zfix') < t.indexOf('arnd'), 'in the order they were stored'); await ok(c, 'xtreg y x w, be'); await ok(c, 'estimates store btw'); t = await ok(c, 'estimates dir'); assert.match(t, /^-{80}$/m); assert.match(t, /^ +btw \| xtreg +y +3 {2}Between regression \(regression on\n {13}\| {33}group means\)$/m);
  t = await ok(c, 'estimates replay zfix arnd'); assert.match(t, /^-{80}\nModel zfix\n-{80}\n\nFixed-effects/m); assert.match(t, /^Model arnd\n-{80}\n\nRandom-effects GLS/m); assert.match(await ok(c, 'display e(model)'), /^be$/m); await no(c, 'estimates replay nosuch', /^estimation result nosuch not found/); await ok(c, 'regress y x'); await ok(c, 'estimates store ols'); await ok(c, 'xtreg y x w, fe'); assert.match(await ok(c, 'estimates replay ols'), /Model ols\n-{80}\n\n +Source/); assert.match(await ok(c, 'estimates replay'), /^Active results$/m);
  t = await ok(c, 'estimates table zfix arnd, b(%8.2f) se(%8.2f) stats(N sigma_e)'); assert.match(t, /^ {4}Variable \| {3}zfix {7}arnd/m); assert.match(t, /^ {11}x \| {5}0\.63 {7}0\.\d\d/m); assert.match(t, /^ {5}sigma_e \| {5}0\.77/m); assert.match(t, /^ {11}N \| {6}102 {8}102/m); await no(c, 'estimates table zfix, b(9.3f)', /^invalid %format/);
  await ok(c, 'xtreg y x L.x i.fixed w, re'); await ok(c, 'estimates store lg'); t = await ok(c, 'estimates table lg'); assert.match(t, /^ {11}x \|\n {9}--\. \| +\S+ *\n {9}L1\. \| +\S+ *\n {13}\|\n {5}1\.fixed \| +\S+/m);
});

test('iis and tis set and say the panel and the time variable; i() of a text variable; r() of xtset', async () => {
  const c = await fresh(); assert.match(await ok(c, 'iis'), /^i\(\) is id$/m); assert.match(await ok(c, 'tis'), /^t\(\) is yr$/m); await ok(c, 'iis area'); assert.match(await ok(c, 'xtset'), /Panel variable: area/); await ok(c, 'iis id'); await ok(c, 'tis yr'); assert.match(await ok(c, 'xtset'), /Panel variable: id[^]*Time variable: yr/); await no(c, 'iis nosuch', /^variable nosuch not found/); await no(c, 'iis name', /^string variables not allowed/);
  await no(c, 'xtreg y x, fe i(name)', /^warning: existing panel variable is not name\nstring variables not allowed in varlist;\nname is a string variable/); assert.match(await ok(c, 'xtreg y x, fe i(area)'), /^warning: existing panel variable is not area/m); await ok(c, 'xtset id yr'); const t = await ok(c, 'return list'); assert.match(t, /r\(unit1\) : "\."/); assert.doesNotMatch(t, /r\(unit\)/);
});
