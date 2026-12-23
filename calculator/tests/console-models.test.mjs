// Build .152: lincom, tnbreg, tpoisson, roctab, brier and mkspline in the console, run on the shipped bundle:
//   node --test calculator/tests/console-models.test.mjs
// The worked examples of Stata's manual entries are validation cases (tests/validation/cases/models: R-lincom, R-tnbreg,
// R-tpoisson, R-roctab, R-brier). Here: the same commands against R 4 (lm, glm, splines::ns, pROC, pscl::hurdle) on R's own
// example data (mtcars; MASS::quine), what they leave behind for later commands, and what bad input says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run } from './validation/runner.mjs';

const MT = 'mpg,cyl,hp,wt,am,carb\n21,6,110,2.62,1,4\n21,6,110,2.875,1,4\n22.8,4,93,2.32,1,1\n21.4,6,110,3.215,0,1\n18.7,8,175,3.44,0,2\n18.1,6,105,3.46,0,1\n14.3,8,245,3.57,0,4\n24.4,4,62,3.19,0,2\n22.8,4,95,3.15,0,2\n19.2,6,123,3.44,0,4\n17.8,6,123,3.44,0,4\n16.4,8,180,4.07,0,3\n17.3,8,180,3.73,0,3\n15.2,8,180,3.78,0,3\n10.4,8,205,5.25,0,4\n10.4,8,215,5.424,0,4\n14.7,8,230,5.345,0,4\n32.4,4,66,2.2,1,1\n30.4,4,52,1.615,1,2\n33.9,4,65,1.835,1,1\n21.5,4,97,2.465,0,1\n15.5,8,150,3.52,0,2\n15.2,8,150,3.435,0,2\n13.3,8,245,3.84,0,4\n19.2,8,175,3.845,0,2\n27.3,4,66,1.935,1,1\n26,4,91,2.14,1,2\n30.4,4,113,1.513,1,2\n15.8,8,264,3.17,1,4\n19.7,6,175,2.77,1,6\n15,8,335,3.57,1,8\n21.4,4,109,2.78,1,2\n';
// MASS::quine as days absent, male, aboriginal
const QUINE = 'days,male,abo\n' + '2,1,1;11,1,1;14,1,1;5,1,1;5,1,1;13,1,1;20,1,1;22,1,1;6,1,1;6,1,1;15,1,1;7,1,1;14,1,1;6,1,1;32,1,1;53,1,1;57,1,1;14,1,1;16,1,1;16,1,1;17,1,1;40,1,1;43,1,1;46,1,1;8,1,1;23,1,1;23,1,1;28,1,1;34,1,1;36,1,1;38,1,1;3,0,1;5,0,1;11,0,1;24,0,1;45,0,1;5,0,1;6,0,1;6,0,1;9,0,1;13,0,1;23,0,1;25,0,1;32,0,1;53,0,1;54,0,1;5,0,1;5,0,1;11,0,1;17,0,1;19,0,1;8,0,1;13,0,1;14,0,1;20,0,1;47,0,1;48,0,1;60,0,1;81,0,1;2,0,1;0,0,1;2,0,1;3,0,1;5,0,1;10,0,1;14,0,1;21,0,1;36,0,1;40,0,1;6,1,0;17,1,0;67,1,0;0,1,0;0,1,0;2,1,0;7,1,0;11,1,0;12,1,0;0,1,0;0,1,0;5,1,0;5,1,0;5,1,0;11,1,0;17,1,0;3,1,0;4,1,0;22,1,0;30,1,0;36,1,0;8,1,0;0,1,0;1,1,0;5,1,0;7,1,0;16,1,0;27,1,0;0,1,0;30,1,0;10,1,0;14,1,0;27,1,0;41,1,0;69,1,0;25,0,0;10,0,0;11,0,0;20,0,0;33,0,0;5,0,0;7,0,0;0,0,0;1,0,0;5,0,0;5,0,0;5,0,0;5,0,0;7,0,0;11,0,0;15,0,0;5,0,0;14,0,0;6,0,0;6,0,0;7,0,0;28,0,0;0,0,0;5,0,0;14,0,0;2,0,0;2,0,0;3,0,0;8,0,0;10,0,0;12,0,0;1,0,0;1,0,0;9,0,0;22,0,0;3,0,0;3,0,0;5,0,0;15,0,0;18,0,0;22,0,0;37,0,0'.split(';').join('\n') + '\n';
const data = csv => open(Buffer.from(csv), 'data.csv');
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);

test('lincom after regress and logit: the estimate, its SE, t or z and interval of R; r() holds them', async () => {
  const c = await data(MT); await ok(c, 'regress mpg i.cyl wt'); let t = await ok(c, 'lincom 6.cyl - 8.cyl'); assert.match(t, /^ \( 1\) {2}6\.cyl - 8\.cyl = 0$/m, 'no equation name after regress');
  for (const [k, v] of [['estimate', 1.81527728], ['se', 1.35763415], ['t', 1.33708869], ['p', 0.191955817], ['lb', -0.965710218], ['ub', 4.59626478], ['df', 28]]) near(await val(c, 'r(' + k + ')'), v, 1e-6, 'r(' + k + ')');
  await ok(c, 'lincom _cons + 3*wt + 5'); near(await val(c, 'r(estimate)'), 29.3739542, 1e-7, 'a constant is added'); near(await val(c, 'r(se)'), 0.940380041, 1e-7, 'its SE');
  await ok(c, 'logit am wt i.cyl'); t = await ok(c, 'lincom 6.cyl - 8.cyl'); assert.match(t, /^ \( 1\) {2}\[am\]6\.cyl - \[am\]8\.cyl = 0$/m); near(await val(c, 'r(estimate)'), -2.27479449, 1e-6, 'log odds'); near(await val(c, 'r(se)'), 2.05352148, 1e-6, 'SE');
  t = await ok(c, 'lincom 6.cyl - 8.cyl, or level(90)'); assert.match(t, /Odds ratio {3}Std\. err\. {6}z {4}P>\|z\| {5}\[90% conf\. interval\]/); near(await val(c, 'r(estimate)'), Math.exp(-2.27479449), 1e-6, 'odds ratio'); near(await val(c, 'r(ub)'), Math.exp(-2.27479449 + 1.644853627 * 2.05352148), 1e-6, 'its upper bound');
  t = await ok(c, 'test 6.cyl 8.cyl'); assert.match(t, /\[am\]6\.cyl = 0\n \( 2\) {2}\[am\]8\.cyl = 0/, 'test names the equation too, as Stata does after logit');
});

test('quietly regress and quietly logit keep the page as it is and leave e(), _b[] and lincom ready', async () => {
  const c = await data(MT), tab = c.state.tab; await ok(c, 'quietly regress mpg wt hp'); assert.equal(c.state.tab, tab, 'no page change');
  near(await val(c, 'e(rmse)'), 2.593411777226567, 1e-9, 'e(rmse)'); near(await val(c, 'e(r2)'), 0.826785451882791, 1e-9, 'e(r2)'); near(await val(c, 'e(rss)'), 195.047754741466, 1e-9, 'e(rss)'); near(await val(c, '_b[wt]'), -3.877830742404682, 1e-9, '_b[wt]');
  await ok(c, 'lincom wt'); assert.equal(await val(c, 'r(df)'), 29); await ok(c, 'quietly logit am wt'); assert.equal(c.state.tab, tab); near(await val(c, '_b[wt]'), -4.0239699621732, 1e-8, 'logit _b[wt]');
});

test('tnbreg and tpoisson are the count part of pscl::hurdle; predict gives the count and E(y | y > ll)', async () => {
  const c = await data(QUINE); await ok(c, 'tnbreg days male abo if days > 0, ll(0)');
  for (const [k, b, se] of [['male', 0.275167820395, 0.157245647227], ['abo', 0.504573142149, 0.156286512726], ['_cons', 2.423663094758, 0.135824995226]]) { near(await val(c, '_b[' + k + ']'), b, 1e-5, k); near(await val(c, '_se[' + k + ']'), se, 1e-4, 'SE of ' + k); }
  const t = await ok(c, 'tnbreg days male abo if days > 0'); assert.match(t, /\/lnalpha \|\s+-\.27749/, 'ln(alpha) is minus Log(theta)');
  await ok(c, 'predict m1 if days > 0, cm'); await ok(c, 'summarize m1'); const a = await val(c, 'r(mean)'); await ok(c, 'summarize days if days > 0'); near(a, await val(c, 'r(mean)'), 2e-2, 'the conditional means average to the mean of the counts above 0');
  const d = await data(MT); await ok(d, 'generate k = carb - 1'); await ok(d, 'tpoisson k wt if k > 0'); near(await val(d, '_b[wt]'), 0.24276147483996, 1e-9, 'tpoisson wt'); near(await val(d, '_se[wt]'), 0.159816194995024, 1e-9, 'its SE'); near(await val(d, '_b[_cons]'), -0.167981429526554, 1e-9, 'tpoisson _cons');
  await ok(d, 'predict m2 if k > 0, cm'); await ok(d, 'summarize m2'); const b = await val(d, 'r(mean)'); await ok(d, 'summarize k if k > 0'); near(b, await val(d, 'r(mean)'), 1e-9, 'Poisson: exactly equal at the maximum');
  assert.match((await run(d, 'predict m3')).text, /option n assumed; predicted number of events/); assert.match(await ok(d, 'margins, dydx(wt)'), /Predicted number of events, predict\(\)|predict\(n\)/);
});

test('display %w.0g shows as many digits as the width holds', async () => {
  const c = await data(MT);
  for (const [f, x, want] of [['%9.0g', '2/3', '.6666667'], ['%10.0g', '2/3', '.66666667'], ['%10.0g', '100/3', '33.333333'], ['%9.0g', '1e10/3', '3.33e+09'], ['%21.0g', '1e10/3', '3333333333.333333'], ['%18.0g', '1/3', '.3333333333333333'], ['%9.0g', '23667902', '2.37e+07'], ['%9.0g', '.00001234', '.0000123'], ['%9.0g', '-.000001', '-1.00e-06'], ['%21.0g', '5', '5'], ['%9.0g', '-2/3', '-.6666667'], ['%12.0g', '123456789', '123456789']])
    assert.equal((await ok(c, 'display ' + f + ' ' + x)).trim(), want, f + ' ' + x);
});

test('roctab: area, DeLong SE and interval of pROC; brier: the mean squared error of the forecasts', async () => {
  const c = await data(MT); await ok(c, 'roctab am mpg'); near(await val(c, 'r(se)'), 0.0773583701497, 1e-9, 'DeLong SE'); near(await val(c, 'r(lb)'), 0.678339895, 1e-8, 'lower'); near(await val(c, 'r(ub)'), 0.981579134, 1e-8, 'upper');
  assert.match(await ok(c, 'roctab am cyl, detail table'), /\( >= 6 \)/); await ok(c, 'generate double p = wt/6'); await ok(c, 'brier am p'); near(await val(c, 'r(brier)'), MT.trim().split('\n').slice(1).map(l => l.split(',').map(Number)).reduce((t, r) => t + (r[4] - r[3] / 6) ** 2, 0) / 32, 1e-12, 'Brier score');
  near(await val(c, 'r(Var_fmin) + r(Var_fex)'), await val(c, 'r(Var_f)'), 1e-12, 'minimum + excess = forecast variance'); assert.ok(await val(c, 'r(Var_fmin)') < await val(c, 'r(Var_f)'));
});

test('mkspline: restricted cubic splines fit as splines::ns, linear splines as piecewise terms', async () => {
  const c = await data(MT); await ok(c, 'mkspline s = hp, cubic knots(62 110 175 264)'); await ok(c, 'quietly regress mpg s1 s2 s3');
  near(await val(c, 'e(r2)'), 0.758542381, 1e-7, 'R2 of lm(mpg ~ ns(hp, knots = c(110, 175), Boundary.knots = c(62, 264)))'); near(await val(c, '_b[s2]'), 0.236151442, 1e-6, 'coefficient in Stata\'s basis'); near(await val(c, '_se[s3]'), 0.4090795462, 1e-6, 'its SE');
  await ok(c, 'mkspline a 100 b 175 c = hp'); await ok(c, 'quietly regress mpg a b c'); for (const [k, v] of [['a', -0.1950054265], ['b', -0.0835335871], ['c', -0.01828502]]) near(await val(c, '_b[' + k + ']'), v, 1e-6, 'slope ' + k);
  await ok(c, 'mkspline m 100 n 175 o = hp, marginal'); await ok(c, 'quietly regress mpg m n o'); near(await val(c, '_b[n]'), -0.0835335871 + 0.1950054265, 1e-6, 'marginal: the change of slope at 100');
  assert.match(await ok(c, 'mkspline z 4 = hp, displayknots'), /hp \|\s+122\.75\s+193\.5\s+264\.25/, 'equally spaced knots');
});

test('bad input is refused with a reason, and nothing is changed', async () => {
  const c = await data(MT), bad = async (cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); };
  await bad('lincom hp', /last estimates not found/); await ok(c, 'quietly regress mpg wt hp'); await bad('lincom wt = hp', /no = sign/); await bad('lincom wt/hp', /not possible with test/); await bad('lincom wt - nosuch', /nosuch not found/);
  await bad('tpoisson carb wt, ll(1)', /truncation value specified in ll\(\) must be less than 1, the smallest value in carb/); await bad('tnbreg mpg wt', /nonnegative count/); await bad('tnbreg carb wt, dispersion(constant)', /not available here/); await bad('tpoisson carb wt, ll(nosuch)', /variable nosuch not found/);
  await bad('roctab mpg hp', /cannot take on values other than 0 or 1/); await bad('brier am hp', /second variable must be probability/); await bad('mkspline s = hp, cubic nknots(9)', /between 3 and 7/); await bad('mkspline a 3 b 2 c = hp', /increasing order/); await bad('mkspline mp 2 = nosuch', /variable nosuch not found/);
  assert.deepEqual(c._raw.names, ['mpg', 'cyl', 'hp', 'wt', 'am', 'carb'], 'no variable was made');
});
