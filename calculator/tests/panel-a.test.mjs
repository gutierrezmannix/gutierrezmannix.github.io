// Build .155: xtreg (fe, re, be, mle, cre) fitted in the console, and what follows it: predict, test, lincom, margins, estimates,
// lrtest, hausman, xttest0 and estat mundlak, run on the shipped bundle:
//   node --test calculator/tests/panel-a.test.mjs
// The worked examples of Stata's manual are validation cases (tests/validation/cases/panel: XT-xtreg, XT-xtregpost, R-hausman) and
// tests/stata-cert compares with Stata 19's own logs. Here: a made-up panel of 14 countries in 5 regions with gaps, missing values
// and one country seen once, against R 4 (plm, lme4, fixest, sandwich, and the formulas of [XT] xtreg by hand), and bad input.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run, runDo } from './validation/runner.mjs';
import fs from 'node:fs'; import { loadRun } from './stata-cert/compare.mjs';

function panel() {
  let s = 20155; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), L = ['cid,year,region,y,x,w,left,colony,regime,wt'], r = (v, d) => String(+v.toFixed(d));
  for (let c = 1; c <= 14; c++) { const a = 1.3 * z(), reg = 1 + (c * 5 % 14 >> 1) % 5, col = c % 3 === 0 ? 1 : 0; for (let t = 2001; t <= 2012; t++) { const keep = u(), x = 0.5 * a + z(), w = 10 + 2 * z() + 0.2 * (t - 2001), left = u() < 0.5 ? 1 : 0, rg = 1 + (c + ((t - 2001) >> 2)) % 3, y = 3 + a + 0.8 * x - 0.15 * w + 0.4 * left - 0.7 * col + 0.3 * (rg - 1) + 0.9 * z(), m = u(); if (keep < 0.18 || c === 9 && t > 2001) continue; L.push([c, t, reg, m < 0.02 ? '' : r(y, 3), m > 0.97 ? '' : r(x, 3), r(w, 2), left, col, rg, 1 + c % 4].join(',')); } }
  return L.join('\n') + '\n';
}
const CSV = panel(), X = 'x w left i.regime colony';
const fresh = async () => { const c = await open(Buffer.from(CSV), 'panel.csv'); assert.equal((await run(c, 'xtset cid year')).error, ''); return c; };
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read|NaN/, cmd); };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
// the coefficients (or standard errors) of the last model against R's, by name
const T = ['x', 'w', 'left', '2.regime', '3.regime'], coefs = async (c, fn, names, want, tol, what) => { for (let i = 0; i < names.length; i++) near(await val(c, fn + '[' + names[i] + ']'), want[i], tol, what + ' ' + names[i]); };
const get = (t, re) => Number((t.match(re) || [])[1]);

test('xtreg, fe: plm\'s within model, its _cons, F tests, sigma_u, and the clustered errors of fixest', async () => {
  const c = await fresh(); const t = await ok(c, 'xtreg y ' + X + ', fe');
  assert.match(t, /^note: colony omitted because of collinearity\.$/m); assert.match(t, /^ +colony \| +0 {2}\(omitted\)$/m); assert.match(t, /^F test that all u_i=0: F\(13, 102\) = 8\.42 +Prob > F = 0\.0000$/m); assert.match(t, /^Fixed-effects \(within\) regression {15}Number of obs {5}= {8}121$/m);
  await coefs(c, '_b', T, [0.973004119, -0.1454705368, 0.3821370066, 0.3315017604, 0.8664372407], 1e-8, 'b'); await coefs(c, '_se', T, [0.08502211147, 0.04309828273, 0.1714095188, 0.1879376866, 0.1867833728], 1e-8, 'se'); near(await val(c, '_b[_cons]'), 2.818445276, 1e-8, '_cons'); near(await val(c, '_se[_cons]'), 0.5099325927, 1e-8, 'se _cons');
  for (const [k, v] of [['sigma_u', 0.976438984], ['sigma_e', 0.8189686813], ['rho', 0.5870377254], ['F_f', 8.422259358], ['N_g', 14], ['g_min', 1], ['g_max', 11], ['df_r', 102], ['df_a', 13], ['rank', 6]]) near(await val(c, 'e(' + k + ')'), v, 1e-8, 'e(' + k + ')');
  await ok(c, 'xtreg y ' + X + ', fe vce(robust)'); await coefs(c, '_se', T, [0.09429476751, 0.03257728991, 0.1921779858, 0.148305655, 0.1694038627], 1e-8, 'robust'); assert.equal(await val(c, 'e(df_r)'), 13); assert.equal(await val(c, 'e(N_clust)'), 14);
  assert.match(await ok(c, 'xtreg y ' + X + ', fe vce(cluster region)'), /\(Std\. err\. adjusted for 5 clusters in region\)$/m); await coefs(c, '_se', T, [0.08454402611, 0.01375628499, 0.08535487111, 0.1940789079, 0.2290270783], 1e-8, 'by region');
  await ok(c, 'xtreg y ' + X + ' [aw=wt], fe'); near(await val(c, '_b[x]'), 0.9959081774, 1e-8, 'aweights'); near(await val(c, '_se[w]'), 0.04480745863, 1e-8, 'aweights, se');
  await ok(c, 'xtreg y x L.x, fe'); near(await val(c, '_b[L.x]'), -0.1052521149, 1e-8, 'L.x'); near(await val(c, '_se[L.x]'), 0.104796647, 1e-8, 'se L.x'); assert.equal(await val(c, 'e(N)'), 85);
});

test('xtreg, re: Stata\'s variance components for unbalanced panels, Swamy and Arora\'s with sa (plm), theta, robust errors', async () => {
  const c = await fresh(), N = [...T, 'colony', '_cons']; await ok(c, 'xtreg y ' + X); assert.match((await run(c, 'xtreg')).text, /^Random-effects GLS regression/m, 're is the default, and xtreg alone shows it again');
  await coefs(c, '_b', N, [1.1133832, -0.1582382962, 0.3090889447, 0.3848502299, 0.8887692974, -0.0320357153, 2.963984477], 1e-7, 'b'); await coefs(c, '_se', N, [0.08918936259, 0.04696834885, 0.1858343175, 0.2085822032, 0.2078923618, 0.3567649006, 0.5785912822], 1e-8, 'se'); near(await val(c, 'e(sigma_u)'), 0.4096116036, 1e-8, 'sigma_u'); near(await val(c, 'e(thta_min)'), 0.105628408, 1e-8, 'theta'); near(await val(c, 'e(thta_max)'), 0.4837198916, 1e-8, 'theta');
  assert.match(await ok(c, 'xtreg y ' + X + ', re theta'), /^-{19} theta -{20}\n {2}min {6}5% {7}median {8}95% {6}max\n0\.1056 {3}0\.1056 {5}0\.4454 {5}0\.4837 {3}0\.4837$/m);
  await ok(c, 'xtreg y ' + X + ', re vce(robust)'); await coefs(c, '_se', N, [0.1075935592, 0.0406942266, 0.175125521, 0.1688286933, 0.1735790524, 0.3508215815, 0.5169647969], 1e-8, 'robust');
  await ok(c, 'xtreg y ' + X + ', re sa'); await coefs(c, '_b', N, [1.08745291321, -0.15563144092, 0.32178214519, 0.3775197939, 0.88731264289, -0.04839888979, 2.93196071715], 1e-8, 'sa'); await coefs(c, '_se', N, [0.08791363197, 0.04595694234, 0.18202423816, 0.2032861853, 0.20251186594, 0.38641291258, 0.57224513521], 1e-8, 'sa, se'); near(await val(c, 'e(sigma_u)^2'), 0.2304937728, 1e-8, 'sa, sigma_u');   // build .156: Stata 19's own sa, by hand in R (the between regression unweighted, its squared residuals times T); plm's gives .2221372725
  const t = await ok(c, 'xtreg y ' + X + ', be'); assert.match(t, /^sd\(u_i \+ avg\(e_i\.\)\) = \.\d+ +Prob > F/m); assert.match(t, /F\(6,7\) /); await coefs(c, '_b', ['x', '3.regime', '_cons'], [2.356002605, 1.892787369, -0.9119064136], 1e-8, 'be'); await coefs(c, '_se', ['x', '3.regime', '_cons'], [0.273450158, 1.628330037, 2.609457114], 1e-8, 'be, se');
});

test('xtreg, mle: lme4\'s maximum, the observed information, robust errors, lrtest; at sigma_u = 0 the least-squares fit', async () => {
  const c = await fresh(), N = [...T, 'colony', '_cons'], t = await ok(c, 'xtreg y ' + X + ', mle'); assert.match(t, /^LR test of sigma_u=0: chibar2\(01\) = \d+\.\d\d +Prob >= chibar2 = 0\.000$/m);
  await coefs(c, '_b', N, [1.019207498, -0.1490610926, 0.3554113858, 0.3551366066, 0.8798891155, -0.1298952905, 2.85276113], 1e-6, 'b'); await coefs(c, '_se', [...N, '/sigma_u', '/sigma_e'], [0.08370109175, 0.04183556752, 0.1662708578, 0.1833347604, 0.1822695237, 0.5455533648, 0.5637665867, 0.185792484, 0.05504631383], 1e-6, 'se'); near(await val(c, 'e(ll)'), -160.8521473, 1e-9, 'll'); near(await val(c, 'e(sigma_u)'), 0.8352599141, 1e-6, 'sigma_u'); near(await val(c, '_b[/sigma_e]'), 0.8016528994, 1e-6, 'sigma_e');
  assert.match(await ok(c, 'estat ic'), /\. \| +121 .* 9 /); await ok(c, 'estimates store big'); await ok(c, 'predict double um, u'); await ok(c, 'quietly summarize um if cid == 1'); near(await val(c, 'r(mean)'), 0.7055067840, 1e-6, 'u of the first country: the mean residual, not shrunk (build .156, S6-other:10; ranef() gives .63266)');
  await ok(c, 'xtreg y x w, mle'); near(get(await ok(c, 'lrtest big .'), /LR chi2\(4\) = +([\d.]+)/), 27.16, 1e-3, 'lrtest'); assert.match(await ok(c, 'test x w'), /^ \( 1\) {2}\[y\]x = 0$/m);
  await ok(c, 'xtreg y ' + X + ', mle vce(robust)'); await coefs(c, '_se', [...N, '/sigma_u', '/sigma_e'], [0.09517844048, 0.03426343759, 0.1762365312, 0.1486528264, 0.164696249, 0.402429053, 0.4746095908, 0.1605654943, 0.07309594222], 1e-6, 'robust'); await no(c, 'lrtest big .', /LR test likely invalid for models with robust vce/);
  await ok(c, 'generate double e0 = mod(_n, 2) + .3*x'); const t0 = await ok(c, 'xtreg e0 x, mle'); assert.match(t0, /\/sigma_u \| +0 +0?\.\d+ +\. +\.$/m); assert.match(t0, / rho \| {10}0 {2}\(omitted\)$/m); assert.match(t0, /chibar2\(01\) = 0\.00 +Prob >= chibar2 = 1\.000/);
});

test('xtreg, cre: the within coefficients beside the panel means; the Mundlak test, also as estat mundlak', async () => {
  const c = await fresh(), t = await ok(c, 'xtreg y ' + X + ', cre'); assert.match(t, /^note: colony omitted from xt_means because of collinearity\.$/m); assert.match(t, /^xit_vars {5}\|$/m); assert.match(t, /^xt_means {5}\|$/m); assert.match(t, /^Mundlak test \(xt_means = 0\): chi2\(5\) = 32\.6799 +Prob > chi2 = 0\.0000$/m);
  await coefs(c, '_b', T, [0.973004119, -0.1454705368, 0.3821370066, 0.3315017604, 0.8664372407], 1e-7, 'the coefficients of xtreg, fe'); near(await val(c, '_b[xt_means:x]'), 1.379305717, 1e-7, 'mean of x'); near(await val(c, '_b[xit_vars:colony]'), -0.2195105281, 1e-7, 'colony'); near(await val(c, '_b[_cons]'), -1.130548923, 1e-6, '_cons'); near(await val(c, 'e(chi2_mundlak)'), 32.67990994, 1e-7, 'e(chi2_mundlak)');
  assert.match(await ok(c, 'test [xt_means]x = [xit_vars]x'), /^ \( 1\) {2}- \[xit_vars\]x \+ \[xt_means\]x = 0$/m); assert.match(await ok(c, 'margins, dydx(x)'), /x \| +\.9730041 /, 'the panel means are left as they are'); assert.doesNotMatch(await ok(c, 'xtreg, nomeans'), /xt_means +\|/);
  await ok(c, 'xtreg y ' + X + ', fe'); assert.match(await ok(c, 'estat mundlak'), /^Mundlak specification test\nH0: Covariates are uncorrelated with unobserved panel-level effects\n\n {4}chi2\(5\) = {2}32\.68\nProb > chi2 = 0\.0000\n\nNotes: Fixed effects/m);
  await ok(c, 'xtreg y ' + X + ', re vce(cluster cid)'); near(get(await ok(c, 'estat mundlak'), /chi2\(5\) = ([\d.]+)/), 138.7122477, 1e-4, 'with clustered errors'); await ok(c, 'xtreg y x, cre'); await no(c, 'estimates table .', /not available here/);
});

test('predict after xtreg: u, e, ue and xbu, only e(sample) where Stata says so', async () => {
  const c = await fresh(); await ok(c, 'xtreg y ' + X + ' if year < 2012, fe'); assert.match(await ok(c, 'predict xb'), /option xb assumed; fitted values/); for (const k of ['u', 'e', 'ue', 'xbu', 'stdp']) await ok(c, 'predict double p' + k + ', ' + k);
  const N = await val(c, 'e(N)'); for (const k of ['pu', 'pe', 'pxbu']) { await ok(c, 'quietly count if !missing(' + k + ')'); assert.equal(await val(c, 'r(N)'), N, k + ' in the estimation sample only'); } await ok(c, 'quietly count if !missing(pue)'); assert.ok(await val(c, 'r(N)') > N, 'ue outside it too');
  await ok(c, 'generate double d1 = abs(pu + pe - pue)'); await ok(c, 'generate double d2 = abs(y - pxbu - pe)'); for (const k of ['d1', 'd2']) { await ok(c, 'quietly summarize ' + k); assert.ok(await val(c, 'r(max)') < 1e-9, k); }
  const d = await fresh(); await ok(d, 'xtreg y ' + X + ', fe'); await ok(d, 'predict double u, u'); await ok(d, 'quietly summarize u if cid == 2'); near(await val(d, 'r(mean)'), -0.6551282048, 1e-8, 'u of the second country (fixef)'); await ok(d, 'predict double r, residuals'); await ok(d, 'predict double ue1, ue'); await ok(d, 'generate double q0 = r - ue1'); await ok(d, 'summarize q0'); near(1 + await val(d, 'r(max)') - await val(d, 'r(min)'), 1, 1e-15, 'residuals is taken as ue (build .156: Stata 19 accepts it)'); await no(d, 'predict r1, d', /^option d not allowed/); await ok(d, 'regress y x'); await no(d, 'predict u2, u', /^option u not allowed/);
  await ok(d, 'xtreg y ' + X + ', re'); await ok(d, 'predict double ur, u'); await ok(d, 'predict double er, ue'); await ok(d, 'quietly summarize er if cid == 1 & !missing(ur)'); const m = await val(d, 'r(mean)'), n = await val(d, 'r(N)'); await ok(d, 'quietly summarize ur if cid == 1'); near(await val(d, 'r(mean)'), m * n * 0.4096116036 ** 2 / (n * 0.4096116036 ** 2 + 0.8189686813 ** 2), 1e-7, 'the mean residual shrunk');
});

test('test, lincom, margins and the tables use t after fe and be, z after re; margins from the averages equal those row by row', async () => {
  const c = await fresh(); await ok(c, 'xtreg y ' + X + ', fe'); assert.match(await ok(c, 'testparm i.regime'), /F\( {2}2, {3}102\) =/); assert.match(await ok(c, 'lincom x - w'), /P>\|t\|/); const m1 = await ok(c, 'margins regime, at(x=(-1 1))'); assert.match(m1, /^Model VCE: Conventional$/m); assert.match(m1, /P>\|z\|/);   // build .156: margins uses z after every xtreg
 
  assert.match(await ok(c, 'margins, at(colony=1)'), /\(not estimable\)/, 'a predictor that does not vary within the panels'); assert.match(await ok(c, 'margins'), /_cons \| +\d/); assert.match(await ok(c, 'pwcompare regime, effects'), /3 vs 1 +\| +\.8664372/);
  const strip = t => t.replace(/^.*margins.*$/m, ''); for (const cmd of ['xtreg y c.x##i.regime c.w#c.w left, fe', 'xtreg y c.x##i.regime left, re', 'xtreg y x w left, cre']) { await ok(c, cmd); for (const m of [/regime/.test(cmd) ? 'margins regime, at(x=(-1 0 1)) at((p25) x)' : 'margins, at(x=(-1 1))', 'margins, dydx(*)', 'margins, dydx(x) over(region)', 'margins, atmeans']) { const a = await ok(c, m); c._ceE.lin1 = false; const b = await ok(c, m); c._ceE.lin1 = true; assert.equal(strip(a), strip(b), cmd + ' · ' + m); } }
  await ok(c, 'xtreg y ' + X); assert.match(await ok(c, 'test x = w'), /chi2\( {2}1\) =/); assert.match(await ok(c, 'margins, dydx(x)'), /P>\|z\|/); assert.match(await ok(c, 'xtreg, level(90)'), /\[90% conf\. interval\]/); assert.doesNotMatch(await ok(c, 'xtreg'), /^note:/m);
});

test('hausman reads any two stored models: against plm::phtest, sigmamore, sigmaless, constant, equations() and its warnings', async () => {
  const c = await fresh(); await ok(c, 'xtreg y ' + X + ', fe'); await ok(c, 'estimates store fixed'); await ok(c, 'xtreg y ' + X + ', re sa'); let t = await ok(c, 'hausman fixed .'); near(await val(c, 'r(chi2)'), -30.08798814, 1e-6, 'by hand in R with the variance components of Stata\'s sa; phtest, with plm\'s own, has 29.98955'); assert.equal(await val(c, 'r(df)'), 5);
  await ok(c, 'xtreg y ' + X + ', re'); await ok(c, 'estimates store random_effects'); t = await ok(c, 'hausman fixed random_effects'); near(await val(c, 'r(chi2)'), -30.76891943, 1e-6, 'a negative statistic');
  assert.match(t, /^ {13}\| {5}fixed {5}random_eff~s {4}Difference {7}Std\. err\.$/m); assert.match(t, /^chi2\(5\) = \(b-B\)'\[\(V_b-V_B\)\^\(-1\)\]\(b-B\)\n {8}= -30\.77\n\nWarning: chi2 < 0 ==> model fitted on these data\n {9}fails to meet/m);
  t = await ok(c, 'hausman fixed random_effects, sigmamore'); near(await val(c, 'r(chi2)'), 26.29525763, 1e-6, 'sigmamore'); assert.match(t, /^ {4}chi2\(5\) = \(b-B\)'.*\n {12}= {2}26\.30\nProb > chi2 = 0\.0001$/m); assert.match(t, /^ {6}regime \|\n {10}2 {2}\| /m); await ok(c, 'hausman fixed random_effects, sigmaless'); near(await val(c, 'r(chi2)'), 33.04374252, 1e-6, 'sigmaless');
  await ok(c, 'hausman fixed random_effects, sigmamore constant'); assert.equal(await val(c, 'r(df)'), 6); await ok(c, 'hausman fixed random_effects, sigmamore df(4)'); assert.equal(await val(c, 'r(df)'), 4);
  await ok(c, 'regress y x w left i.regime'); t = await ok(c, 'hausman fixed ., force'); assert.match(t, /obtained from regress\.$/m); await ok(c, 'xtreg y x w, mle'); await no(c, 'hausman fixed .', /^no coefficients in common; specify equations\(matchlist\)\nfor problems with different equation names\./); assert.match(await ok(c, 'hausman fixed ., equations(1:1)'), /^ {11}x \| /m);
  await ok(c, 'generate y01 = y > 3 if !missing(y)'); await ok(c, 'logit y01 x w'); await ok(c, 'estimates store l1'); await ok(c, 'logit y01 x w left'); assert.match(await ok(c, 'hausman l1 .'), /obtained from logit\.$/m); await no(c, 'hausman l1 ., sigmamore', /needs e\(sigma\) or e\(rmse\)/);
  await ok(c, 'xtreg y x w, fe vce(robust)'); await no(c, 'hausman . random_effects', /^hausman cannot be used with vce\(robust\), vce\(cluster cvar\), or p-weighted data/); await no(c, 'hausman nosuch .', /^estimation result nosuch not found/); await no(c, 'hausman', /hausman fixed random/);
});

test('xttest0: plmtest(type = "bp") for unbalanced panels; only after xtreg, re', async () => {
  const c = await fresh(); await no(c, 'xttest0', /^last estimates not found/); await ok(c, 'xtreg y ' + X + ', re'); const t = await ok(c, 'xttest0'); near(await val(c, 'r(lm)'), 49.34991884, 1e-7, 'LM'); near(await val(c, 'r(p)'), 1.070716597e-12, 1e-5, 'its p-value');
  assert.match(t, /^ {8}y\[cid,t\] = Xb \+ u\[cid\] \+ e\[cid,t\]$/m); assert.match(t, /^ {8}Test: Var\(u\) = 0\n {29}chibar2\(01\) = {4}49\.35\n {26}Prob > chibar2 = {3}0\.0000$/m); await ok(c, 'xtreg y ' + X + ', fe'); await no(c, 'xttest0', /^last estimates not found\n\(xttest0 works right after/);
});

test('estimates store, restore, table and stats, ereturn list and e() after xtreg', async () => {
  const c = await fresh(); await ok(c, 'quietly xtreg y ' + X + ', fe'); await ok(c, 'estimates store fe'); await ok(c, 'quietly xtreg y ' + X + ', re'); await ok(c, 'estimates store re'); const t = await ok(c, 'estimates table fe re, stats(N r2_w sigma_u rho)'); assert.match(t, /^ +sigma_u \| +\.97643898 +\.4096116$/m); assert.match(t, /^ +colony \| +\(omitted\) +-\.03203572$/m);
  await ok(c, 'estimates restore fe'); assert.match(await ok(c, 'xtreg'), /^Fixed-effects/m); assert.match(await ok(c, 'estimates stats fe'), /fe \| +121/); await no(c, 'estimates stats re', /no log likelihood/); const e = await ok(c, 'ereturn list'); for (const k of ['N_g', 'r2_w', 'r2_o', 'r2_b', 'corr', 'sigma_u', 'F_f', 'df_a', 'Tbar']) assert.match(e, new RegExp('e\\(' + k + '\\) = '), k); assert.match(e, /e\(model\) : "fe"/); assert.match(e, /e\(ivar\) : "cid"/);
});

test('what xtreg refuses, in Stata\'s words, and unusual samples', async () => {
  const n = await open(Buffer.from(CSV), 'panel.csv'); await no(n, 'xtreg y x, fe', /^panel variable not set/); const c = await fresh();
  await no(c, 'xtreg', /^last estimates not found/); await no(c, 'xtreg y x, fe re', /only one of/); await no(c, 'xtreg y x, fe theta', /^option theta not allowed/); await no(c, 'xtreg y x, re noconstant', /^option noconstant not allowed/); await no(c, 'xtreg y x, re absorb(year)', /^option absorb\(\) not allowed\n\(absorb goes with xtreg, fe\)/); await no(c, 'xtreg y x, fe absorb(c.w)', /^factor-variable and time-series operators not allowed/); await no(c, 'xtreg y x, fe absorb(cid)', /^cid is the panel variable/); await no(c, 'xtreg y x, fe vce(cluster left)', /^panels are not nested within clusters/); await no(c, 'xtreg y x, fe vce(dkraay nwest 3)', /^variable nwest not found/); await no(c, 'xtreg y x, be vce(robust)', /not allowed/); await no(c, 'xtreg y x, fe vce(bootstrap)', /vce\(bootstrap\) is not available/); await no(c, 'xtreg y x [aw=wt], re', /^weights not allowed/); await no(c, 'xtreg y x [aw=w], fe', /^weight must be constant within cid/); await no(c, 'xtreg y x, zzz', /^option zzz not allowed/); await no(c, 'xtreg y nosuch, fe', /^variable nosuch not found/);
  if (!c.xlPa) await no(c, 'xtreg y x, pa', /not available here/);
  await no(c, 'xtreg y x w left if cid < 4, re', /^insufficient observations/); const t = await ok(c, 'xtreg y x if cid == 1, fe'); assert.doesNotMatch(t, /sigma_u|rho|corr\(|Between/); assert.match(t, /sigma_e \| +\.\d/); await no(c, 'xtreg y x if cid == 9, fe', /^insufficient observations/); await no(c, 'xtreg y x if year == 2005, mle', /one observation/);
  const z = await ok(c, 'xtreg y, fe'); assert.doesNotMatch(z, /Overall|Between = +\./); assert.match(z, /^ +max = +\d+$/m); assert.match(z, /Prob > F +=          \.$/m); await ok(c, 'xtreg y, re'); await ok(c, 'xtreg y, mle'); await ok(c, 'xtreg y colony, fe'); await ok(c, 'xtreg y x, fe i(region)'); await no(c, 'xtreg y i.cid, be', /^insufficient observations/); assert.match(await ok(c, 'xtreg y x i.left c.left, be'), /omitted because of collinearity/);
  const r = await runDo(c, 'xtset cid year\nforeach v in x w {\n  quietly xtreg y `v\', fe\n  display "`v\'" %7.3f _b[`v\'] %7.3f e(r2_w)\n}\ncapture xtreg y x, fe vce(cluster left)\ndisplay _rc\nbysort colony: xtreg y x, fe'); assert.equal(r.error, ''); assert.match(r.text, /^x +0?\.\d+ +0?\.\d+$/m); assert.match(r.text, /^498$/m); assert.equal((r.text.match(/Fixed-effects \(within\)/g) || []).length, 2);
});

test('e() after xtreg holds what Stata 19 kept, name by name and in its order (the run of part 5)', async () => {
  const D = new URL('./stata-cert/', import.meta.url), R = loadRun(new URL('results/stata19-2026-12-22-part5', D).pathname).results.get('S5-mod-xtreg'), cs = JSON.parse(fs.readFileSync(new URL('part5-cases.json', D), 'utf8')).find(c => c.id === 'S5-mod-xtreg'), c = await open(fs.readFileSync(new URL('data/' + cs.data, D)), cs.data); let n = 0;
  for (let k = 0; k < cs.commands.length; k++) { const q = cs.commands[k], r = await run(c, typeof q === 'string' ? q : q.cmd); assert.equal(r.error || '', ''); if (!/^xtreg/.test(typeof q === 'string' ? q : q.cmd)) continue;
    const st = (R.get(k) || []).filter(x => x.kind === 'e' && Number.isFinite(x.v)), m = c.cqEres(), hid = ['r2_c', 'ui', 'rank_mb', 'df_r_mb']; assert.ok(st.length > 15);
    assert.deepEqual(Object.keys(m), st.map(x => x.name).filter(x => !hid.includes(x)), 'step ' + k);   // hid: left out here, since [XT] xtreg does not name them
    for (const x of st) if (!hid.includes(x.name)) { n++; assert.ok(Math.abs(m[x.name] - x.v) <= 1e-9 * Math.max(1e-300, Math.abs(x.v)), 'step ' + k + ' e(' + x.name + '): Stata ' + x.v + ', here ' + m[x.name]); } }
  assert.ok(n > 120, n + ' numbers');
});
