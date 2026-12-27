// Build .155: panel models of binary and count outcomes in the console — xtlogit, xtprobit, xtpoisson, clogit and xtgee — on the
// shipped bundle:
//   node --test calculator/tests/panel-c.test.mjs
// The worked examples of Stata's manual entries are validation cases (tests/validation/cases/panel: XT-xtlogit, XT-xtprobit,
// XT-xtpoisson, XT-xtgee, XT-xtnbreg, XT-xtcloglog, R-clogit). Here: a made-up panel of 15 countries by 25 years, with gaps and
// missing values, against R 4.3 — lme4::glmer (nAGQ = 12) and the same adaptive quadrature written out, survival::clogit(method =
// "exact"), fixest::fepois, and generalized estimating equations written out — then what the commands leave behind, the layout, and
// what bad input says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run, runDo } from './validation/runner.mjs';

// a fixed linear congruential generator, so that the data are the same everywhere (R read them from a file)
export function tscs() {
  let s = 20251223; const u = () => (s = (s * 48271) % 2147483647) / 2147483647, z = () => { let t = 0; for (let k = 0; k < 12; k++) t += u(); return t - 6; }, f = v => v.toFixed(3), out = ['country,year,war,gdp,polity,oil,events,pop,region'];
  for (let c = 1; c <= 15; c++) { const a = z(), b = 0.5 * z(), oil = u() < 0.4 ? 1 : 0, reg = 1 + (c % 3), g0 = 2 + z(); let g = g0;
    for (let y = 1990; y < 2015; y++) { g += 0.05 + 0.25 * z(); const p = Math.round(6 * Math.sin((y + 7 * c) / 6) + 2 * z()), pop = 5 + Math.floor(40 * u()), e = -0.6 - 0.45 * g + 0.12 * p + 0.7 * oil + 1.3 * a, war = u() < 1 / (1 + Math.exp(-e)) ? 1 : 0, m = pop / 20 * Math.exp(0.1 - 0.15 * g + 0.05 * p + 0.3 * oil + b); let n = 0, q = Math.exp(-m), v = u(), cu = q; while (v > cu && n < 200) { n++; q *= m / n; cu += q; }
      const miss = u(); if (miss < 0.06) continue; out.push([c, y, war, miss < 0.1 ? '' : f(g), p, oil, n, pop, reg].join(',')); } }
  return out.join('\n') + '\n';
}
const T = tscs(), data = csv => open(Buffer.from(csv), 'data.csv');
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
// the coefficients, their standard errors and e() after a command: { name: [b, se] }, { ll: … }
const fits = async (c, cmd, co, ee = {}, tol = 1e-7, ts = 1e-6) => { const t = await ok(c, cmd); for (const [k, [b, s]] of Object.entries(co)) { near(await val(c, '_b[' + k + ']'), b, tol, cmd + ' ' + k); if (s) near(await val(c, '_se[' + k + ']'), s, ts, cmd + ' SE of ' + k); } for (const [k, v] of Object.entries(ee)) near(await val(c, 'e(' + k + ')'), v, 1e-8, cmd + ' e(' + k + ')'); return t; };
const panel = async () => { const c = await data(T); await ok(c, 'xtset country year'); return c; };

// build .156: the calculator stops where Stata does, a little before the last digit of the maximum (S6-logit-re, S6-m-union)
test('random effects: glmer and the quadrature written out in R', async () => {
  const c = await panel();
  await fits(c, 'xtlogit war gdp polity oil', { _cons: [-0.195675487, 0.570616284], gdp: [-0.588731228, 0.144380159], polity: [0.159051688, 0.0369142649], oil: [1.43943884, 0.45312202], '/lnsig2u': [-1.04997465, 0.717459816] }, { ll: -150.224333, ll_c: -153.455922, N: 345, N_g: 15, n_quad: 12 }, 2e-6, 5e-6);
  await fits(c, 'xtprobit war gdp polity oil', { _cons: [-0.151750532, 0.315959694], gdp: [-0.329685255, 0.0778565845], polity: [0.0895176773, 0.0204056376], oil: [0.856438183, 0.249634899], '/lnsig2u': [-2.27980817, 0.745828935] }, { ll: -150.210778, ll_c: -152.780661 }, 2e-6, 5e-6);
  await fits(c, 'xtpoisson events gdp polity oil, exposure(pop) normal', { _cons: [-2.64226336, 0.323927026], gdp: [-0.170012322, 0.0583942158], polity: [0.0655186842, 0.0108345392], oil: [0.150780399, 0.345058269], '/lnsig2u': [-0.950706068, 0.420230545] }, { ll: -462.592364, ll_c: -524.100899 }, 2e-6, 5e-6);
  // the gamma random effect: the closed-form likelihood maximized by nlm() in R
  await fits(c, 'xtpoisson events gdp polity oil, exposure(pop)', { gdp: [-0.17045171, 0.059074], polity: [0.0656228468, 0.010836], oil: [0.110215903, 0.32699], '/lnalpha': [-1.02627987, 0.38646] }, { ll: -462.692151 }, 1e-5, 1e-4);
});

test('fixed effects: survival::clogit exact, fixest::fepois, and the robust variance', async () => {
  const c = await panel(), b = { gdp: [-0.3532521518, 0.22244032229], polity: [0.1739959311, 0.03903964141] };
  const t = await fits(c, 'xtlogit war gdp polity oil, fe', b, { ll: -117.291559, ll_0: -131.269298, N: 321, N_g: 14, N_drop: 24, N_group_drop: 1 }, 1e-8, 1e-8);
  assert.match(t, /^note: multiple positive outcomes within groups encountered\.\nnote: 1 group \(24 obs\) omitted because of all positive or\n {6}all negative outcomes\.\nnote: oil omitted because of no within-group variance\.$/m);
  assert.match(t, /^ {9}oil \| {10}0 {2}\(omitted\)$/m);
  await fits(c, 'clogit war gdp polity, group(country) vce(robust)', { gdp: [b.gdp[0], 0.238109851], polity: [b.polity[0], 0.0272742437] }); await fits(c, 'clogit war gdp polity, strata(country)', b);
  const adj = Math.sqrt(14 / 15);   // build .156: fixest corrects by G/(G - 1), Stata's xtpoisson, fe does not (S6-poisson 12)
  await fits(c, 'xtpoisson events gdp polity, exposure(pop) fe', { gdp: [-0.171149421, 0.0664333553], polity: [0.0652389175, 0.0108886279] }); await fits(c, 'xtpoisson events gdp polity, exposure(pop) fe vce(robust)', { gdp: [-0.171149421, 0.0671832377 * adj], polity: [0.0652389175, 0.0111528616 * adj] });
});

test('the conditional likelihood in long panels: 400 periods, half of them events', async () => {
  let s = 7; const u = () => (s = (s * 48271) % 2147483647) / 2147483647, L = ['g,t,y,x']; for (let g = 1; g <= 4; g++) for (let t = 1; t <= 400; t++) { const x = u() * 4 - 2; L.push([g, t, u() < 1 / (1 + Math.exp(-0.8 * x - (g - 2) / 2)) ? 1 : 0, x.toFixed(3)].join(',')); }
  const c = await data(L.join('\n') + '\n'), t0 = Date.now(); await ok(c, 'clogit y x, group(g)'); const b = await val(c, '_b[x]'), se = await val(c, '_se[x]'); assert.ok(Date.now() - t0 < 4000, 'fast'); assert.ok(b > 0.6 && b < 1, 'near .8: ' + b);
  // in long groups it is close to logit with a dummy for each group, less that model's small bias
  await ok(c, 'quietly logit y x i.g'); near(b, await val(c, '_b[x]'), 5e-3, 'the unconditional model'); near(se, await val(c, '_se[x]'), 5e-3, 'its SE');
  // the same likelihood for the zeros: the signs turn
  await ok(c, 'generate z = 1 - y'); await ok(c, 'clogit z x, group(g)'); near(await val(c, '_b[x]'), -b, 1e-9, 'outcome reversed'); near(await val(c, '_se[x]'), se, 1e-9, 'its SE');
});

test('population-averaged models: the estimating equations written out in R', async () => {
  const c = await panel(), ex = { _cons: [-0.126452802, 0.521924987], gdp: [-0.536321746, 0.136601313], polity: [0.146646631, 0.0337210251], oil: [1.20366676, 0.418350844] };
  let t = await fits(c, 'xtlogit war gdp polity oil, pa', ex, {}, 1e-5, 1e-6); assert.match(t, /^Iteration 1: {2}Tolerance = \.\d+$/m); assert.match(await ok(c, 'estat wcorrelation, compact'), /correlation: \.05108286$/m);
  await fits(c, 'xtlogit war gdp polity oil, pa vce(robust) nolog', { _cons: [-0.126452802, 0.589447501], gdp: [-0.536321746, 0.13789431], oil: [1.20366676, 0.476764643] }, {}, 1e-5, 1e-6);
  // build .156: the AR(1) correlation is the mean product of neighbours over the mean square, as the Stata 19 run shows (S6-gee 2, 3)
  await fits(c, 'xtgee war gdp polity oil, family(binomial) corr(ar1) force', { _cons: [-0.0371314284, 0.439777335], gdp: [-0.583537620, 0.120370775], polity: [0.136508135, 0.0349542726], oil: [1.29887636, 0.328087853] }, {}, 1e-6, 1e-6);
  await fits(c, 'xtpoisson events gdp polity oil, exposure(pop) pa corr(ar1) force', { _cons: [-2.57591901, 0.166575624], gdp: [-0.120131301, 0.0378603574], polity: [0.0686599027, 0.0119256050], oil: [0.0833315356, 0.122225799] }, {}, 1e-6, 1e-6);
  await fits(c, 'xtgee gdp polity oil, vce(robust)', { _cons: [3.93893057, 0.589212727], polity: [-0.0179726706, 0.0329072638], oil: [-0.874239078, 0.761007986] }, {}, 1e-6, 1e-6);
  // corr(ar1) without force leaves out the countries with a gap, and says so
  t = await ok(c, 'xtgee war gdp, family(binomial) corr(ar1)'); assert.match(t, /note: {2}observations not equally spaced\n {7}modal spacing is delta year = 1 unit\n {7}\d+ groups omitted from estimation/); assert.match(t, /^Group and time vars: country year/m); assert.match(t, /^Correlation: AR\(1\)/m);
  // independent observations: the coefficients of logit; the standard errors of logit, vce(cluster) but for nothing
  await ok(c, 'xtlogit war gdp polity, pa corr(independent) vce(robust)'); const b = await val(c, '_b[gdp]'), se = await val(c, '_se[gdp]'); await ok(c, 'quietly logit war gdp polity, vce(cluster country)'); near(b, await val(c, '_b[gdp]'), 1e-9, 'logit'); near(se, await val(c, '_se[gdp]'), 1e-8, 'logit, vce(cluster)');
});

test('frequency weights are repeated panels', async () => {
  const L = T.trim().split('\n'), w = l => 1 + (Number(l.split(',')[0]) % 3), A = [L[0] + ',w', ...L.slice(1).map(l => l + ',' + w(l))], B = [L[0] + ',id2', ...L.slice(1).flatMap(l => Array.from({ length: w(l) }, (_, k) => l + ',' + (Number(l.split(',')[0]) * 10 + k)))];
  const a = await data(A.join('\n') + '\n'), b = await data(B.join('\n') + '\n'); await ok(a, 'xtset country year'); await ok(b, 'xtset id2 year');
  for (const [x, y] of [['clogit war gdp polity [fw=w], group(country)', 'clogit war gdp polity, group(id2)'], ['clogit war gdp polity [fw=w], group(country) vce(robust)', 'clogit war gdp polity, group(id2) vce(robust)'], ['xtlogit war gdp polity [fw=w], pa', 'xtlogit war gdp polity, pa'], ['xtpoisson events gdp polity [fw=w], pa vce(robust)', 'xtpoisson events gdp polity, pa vce(robust)']]) { await ok(a, x); await ok(b, y); for (const k of ['_b[gdp]', '_se[gdp]', '_se[polity]', 'e(N)']) near(await val(a, k), await val(b, k), 1e-9, x + ' ' + k); }
  assert.match(await ok(a, 'clogit war gdp [w=w], group(country)'), /^\(frequency weights assumed\)$/m); assert.match((await run(a, 'xtlogit war gdp [fw=w]')).error, /^fweights not allowed/); assert.match((await run(a, 'clogit war gdp [fw=pop], group(country)')).error, /weights must be the same for all observations in a group/);
});

test('predict and margins: each model\'s own default, the delta-method errors of R', async () => {
  const c = await panel(); await ok(c, 'quietly xtlogit war gdp polity oil'); assert.match(await ok(c, 'predict xb1'), /\(option xb assumed; linear prediction\)/);
  const mean = async v => { await ok(c, 'summarize ' + v); return val(c, 'r(mean)'); }; await ok(c, 'predict double p1, pr'); near(await mean('p1'), 0.252711771, 1e-6, 'pr: integrated over the random effect'); await ok(c, 'predict double p0, pu0'); near(await mean('p0'), 0.24556214, 1e-6, 'pu0'); await ok(c, 'predict double s1, stdp'); near(await mean('s1'), 0.432550019, 5e-6, 'stdp');
  const mg = async (cmd, m, se) => { const t = await ok(c, cmd), row = t.split('\n').find(l => /\|\s+-?[\d.]+\s+\.\d+\s+-?[\d.]+\s+\d\.\d{3}/.test(l)).split('|')[1].trim().split(/\s+/).map(Number); near(row[0], m, 3e-6, cmd); near(row[1], se, 1e-5, cmd + ' SE'); return t; };
  assert.match(await mg('margins', 0.252711771, 0.0298510168), /^Expression: Pr\(war=1\), predict\(pr\)$/m); await mg('margins, dydx(gdp)', -0.0796132004, 0.0178311716); assert.match(await mg('margins, dydx(gdp) predict(pu0)', -0.0811430526, 0.0181321363), /Pr\(war=1 \| u_i=0\), predict\(pu0\)/);
  await ok(c, 'quietly xtlogit war gdp polity i.oil'); await mg('margins, dydx(oil)', 0.203572879, 0.0627122853); await ok(c, 'quietly xtprobit war gdp polity oil'); await mg('margins', 0.254398694, 0.0289279321); await mg('margins, dydx(polity)', 0.0211880296, 0.00446103153);
  await ok(c, 'quietly xtpoisson events gdp polity oil, exposure(pop) normal'); await mg('margins', 1.35409257, 0.250777158); await mg('margins, dydx(gdp)', -0.230212423, 0.0928418603); assert.match((await run(c, 'predict nn, pr')).error, /^option pr not allowed\n\(after xtpoisson, re: xb, stdp, n, nu0, iru0, pr0\(#\)\)/);
  await ok(c, 'predict double q0, pr0(0)'); await ok(c, 'predict double q1, pr0(1,.)'); await ok(c, 'generate double qq = q0 + q1'); near(await mean('qq'), 1, 1e-12, 'pr0(0) and pr0(1,.) add to 1'); await ok(c, 'predict double r0, iru0'); await ok(c, 'predict double r1, nu0'); await ok(c, 'generate double r2 = r1/pop - r0'); near(1 + await mean('r2'), 1, 1e-12, 'nu0 is iru0 times the exposure');
  // the gamma model and the fixed-effects one predict the index by default
  await ok(c, 'quietly xtpoisson events gdp polity, exposure(pop)'); assert.match(await ok(c, 'margins'), /^Expression: Linear prediction, predict\(\)$/m); await ok(c, 'quietly xtlogit war gdp polity oil, fe'); assert.match(await ok(c, 'predict double pc if e(sample)'), /\(option pc1 assumed; probability of success given one success within group\)/); await ok(c, 'egen double sp = total(pc), by(country)'); await ok(c, 'summarize sp if e(sample)'); near(await val(c, 'r(min)'), 1, 1e-9, 'pc1 adds to 1 in each group');
  // oil has no coefficient in the fixed-effects model: it stays at its mean, so the mean prediction has a value (build .156, S6-omitted:12); at another value it has none
  assert.match(await ok(c, 'margins'), /Pr\(war\|fixed effect is 0\), predict\(pu0\)[\s\S]*_cons \| +\.\d/); assert.match(await ok(c, 'margins, at(oil=1)'), /\(not estimable\)/); assert.match(await ok(c, 'margins, dydx(gdp) predict(xb)'), /gdp \| {2}-\.3532522 {3}\.2224403/);
  await ok(c, 'quietly xtlogit war gdp polity, pa'); assert.match(await ok(c, 'predict mu1'), /\(option mu assumed; Pr\(war != 0\)\)/); const t = await ok(c, 'margins'); assert.match(t, /^Model VCE: Conventional$/m); assert.match(t, /^Expression: Pr\(war != 0\), predict\(\)$/m);
});

test('test, lincom, estimates, lrtest, replay, estat ic, ereturn', async () => {
  const c = await panel(); await ok(c, 'xtlogit war gdp polity i.region, fe'); await ok(c, 'estimates store fe'); await ok(c, 'xtlogit war gdp polity i.region'); await ok(c, 'estimates store re');
  assert.match(await ok(c, 'testparm i.region'), /\( 1\) {2}\[war\]2\.region = 0\n \( 2\) {2}\[war\]3\.region = 0/); assert.match(await ok(c, 'lincom gdp - polity, or'), /Odds ratio/); assert.match(await ok(c, 'test [/]lnsig2u = 0'), /\[\/\]lnsig2u = 0/);
  assert.match(await ok(c, 'estimates table fe re, se stats(N ll)'), /^ {9}gdp \| -\.35325215 {3}-\.63613419$/m); await ok(c, 'quietly xtlogit war gdp polity'); assert.match(await ok(c, 'lrtest re'), /LR chi2\(2\) = {3}\d\.\d\d/);
  const n = c.state.conLog.length; let t = await ok(c, 'xtlogit, or level(90)'); assert.match(t, /Odds ratio {3}Std\. err\. {6}z {4}P>\|z\| {5}\[90% conf\. interval\]/); assert.match(t, /^Note: Estimates are transformed only in the first equation to odds ratios\.\nNote: _cons estimates baseline odds \(conditional on zero random effects\)\.$/m); assert.equal(c.state.conLog.length, n + 1);
  assert.match(await ok(c, 'estat ic'), /345 {10}\. {2}-1\d\d\.\d+ {7}4/); await ok(c, 'estimates restore fe'); assert.match(await ok(c, 'xtlogit'), /^Conditional fixed-effects logistic regression/m); t = await ok(c, 'ereturn list'); for (const k of ['e\\(cmd\\) : "clogit"', 'e\\(cmd2\\) : "xtlogit"', 'e\\(ivar\\) : "country"', 'e\\(model\\) : "fe"', 'e\\(multiple\\) : "multiple"', 'e\\(N_group_drop\\) = {2}1']) assert.match(t, new RegExp(k));
  await ok(c, 'quietly xtlogit war gdp, pa'); assert.match((await run(c, 'estat ic')).error, /not appropriate after a population-averaged model/); assert.match(await ok(c, 'test gdp'), /^ \( 1\) {2}gdp = 0$/m); assert.match((await run(c, 'lrtest re')).error, /no log likelihood/);
});

test('the layout: header, ancillary rows and notes as in the Stata 19 logs of xtreg and the manual', async () => {
  const c = await panel(); let L = (await ok(c, 'xtlogit war gdp polity')).split('\n'); const at = s => L.find(l => l.startsWith(s)) || L.find(l => l.includes(s));
  for (const l of ['Random-effects logistic regression                   Number of obs    =    345', 'Group variable: country                              Number of groups =     15', 'Random effects u_i ~ Gaussian                        Obs per group:', '                                                                  min =     21', 'Integration method: mvaghermite                      Integration pts. =     12']) assert.ok(L.includes(l), l);
  assert.match(at('LR test of rho=0'), /^LR test of rho=0: chibar2\(01\) = 18\.79 {18}Prob >= chibar2 = 0\.000$/); assert.ok(L.every(l => l.length <= 78)); assert.match(at('/lnsig2u'), /^ {4}\/lnsig2u \| {2}-\.2278474 {3}\.5675103 {21}-1\.340147 {4}\.8844524$/); assert.match(at('sigma_u'), /^ {5}sigma_u \|/); assert.match(at('rho |'), /^ {9}rho \|/);
  L = (await ok(c, 'xtlogit war gdp polity, vce(robust)')).split('\n'); assert.ok(L.includes('(Std. err. adjusted for 15 clusters in country)'.padStart(78))); assert.ok(at('Log pseudolikelihood')); assert.ok(!at('LR test of rho'), 'no LR test with robust errors'); assert.ok(at('             |               Robust'));
  L = (await ok(c, 'xtpoisson events gdp, exposure(pop) pa vce(robust) eform')).split('\n'); assert.ok(L.includes('(Std. err. adjusted for clustering on country)'.padStart(78))); assert.ok(L.includes('Note: _cons estimates baseline incidence rate (conditional on zero random') && L.includes('      effects).')); assert.ok(at('     ln(pop) |          1  (exposure)'));
  L = (await ok(c, 'xtprobit war gdp, pa vce(robust)')).split('\n'); assert.ok(L.some(l => /\| {13}Semirobust/.test(l)), 'a noncanonical link');
  // a single level typed alone, with a value label: the variable, then the level (Stata 19 log, xtreg with 2.race)
  await ok(c, 'label define rg 1 "North" 2 "South" 3 "East"'); await ok(c, 'label values region rg'); assert.match(await ok(c, 'xtlogit war gdp 2.region'), /^ {6}region \|\n {6}South {2}\|/m);
});

test('factor variables, interactions, lags, if, in, by and do-files', async () => {
  const c = await panel(); let t = await ok(c, 'xtlogit war c.gdp##c.gdp i.region c.polity#i.oil'); assert.match(t, /^ c\.gdp#c\.gdp \|/m); assert.match(t, /^oil#c\.polity \|/m); t = await ok(c, 'xtlogit war L.gdp polity, fe'); assert.match(t, /^ {9}gdp \|\n {9}L1\. \|/m); assert.match(await ok(c, 'xtlogit war i.year, fe'), /LR chi2\(24\)/);
  assert.match(await ok(c, 'xtlogit war gdp if country > 3'), /Number of groups = {5}12/); assert.match(await ok(c, 'xtlogit war gdp in 1/100'), /Number of groups = {6}5/); assert.equal(((await ok(c, 'bysort oil: xtlogit war gdp')).match(/^Random-effects logistic regression {10}/gm) || []).length, 2);
  const c2 = await data(T), r = await runDo(c2, '* a do-file\nxtset country year\nquietly xtlogit war gdp polity, fe\nestimates store fe\nforeach v of varlist gdp polity {\n  xtlogit war `v\', pa nolog\n}\nxtpoisson events gdp /// the control\n  polity, exposure(pop) irr\npredict n0, nu0\n'); assert.equal(r.error, ''); assert.equal((r.text.match(/GEE population-averaged model/g) || []).length, 2); assert.match(r.text, /IRR/);
  // one panel, a panel of one row, a variance of zero
  assert.match(await ok(c, 'xtlogit war gdp if country == 3'), /chibar2\(01\) = 0\.00 +Prob >= chibar2 = 1\.000/); t = await ok(c, 'xtpoisson events gdp if country < 5 | year == 1990, fe'); assert.match(t, /note: 10 groups \(10 obs\) dropped because of only one obs per group/);
  // an indicator that separates the outcomes within the groups: a large coefficient with a huge standard error, as Stata reports it
  await ok(c, 'generate byte sep = 0'); await ok(c, 'replace sep = 1 if war == 1 & country == 5'); await ok(c, 'xtlogit war gdp sep, fe'); const bs = await val(c, '_b[sep]'), ss = await val(c, '_se[sep]'); assert.ok(bs > 8 && bs < 40 && ss > 20, 'separation: ' + bs + ' ' + ss); assert.ok(Math.abs(await val(c, '_b[gdp]')) < 2);
  assert.match(await ok(c, 'xtlogit war gdp polity, lrmodel'), /LR chi2\(2\)/); assert.match(await ok(c, 'xtlogit war gdp, noconstant'), /Wald chi2\(1\)/); assert.match(await ok(c, 'xtlogit war'), /Wald chi2\(0\) {5}= {6}\./);
});

test('refusals: Stata\'s words and what to do', async () => {
  const c = await data(T.split('\n').map((l, i) => l && (i ? l + ',' + (Number(l.split(',')[2]) ? 'yes' : 'no') : l + ',txt')).join('\n')), no = async (cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read|NaN/, cmd); };
  await no('xtlogit war gdp', /panel variable not set; use xtset varname/); await no('xtlogit', /last estimates not found/); await ok(c, 'xtset country'); await no('xtgee war gdp, corr(ar1)', /time variable not set/); await ok(c, 'xtset country year');
  await no('xtlogit txt gdp', /no observations\n\(txt is text/); await no('xtlogit war txt', /text/); await no('xtlogit war gdp, fe re', /only one of re, fe, and pa/); await no('xtprobit war gdp, fe', /option fe not allowed/); await no('xtlogit war gdp, fe vce(robust)', /vcetype 'robust' not allowed\n\(xtlogit, fe takes vce\(oim\); clogit/);
  await no('xtlogit war gdp, vce(cluster year)', /panels are not nested within clusters/); await no('xtlogit war gdp, vce(bootstrap)', /vce\(bootstrap\) is not available/); await no('xtlogit war gdp, constraints(1)', /option constraints\(\) is not available/); await no('xtlogit war gdp, iterate(5)', /option iterate\(\)/); await no('xtlogit war gdp, intmethod(laplace)', /intmethod\(laplace\)/); await no('xtlogit war gdp, intpoints(1)', /between 2 and 195/); await no('xtpoisson events gdp, intpoints(7)', /goes with {2}normal/);
  await no('clogit war gdp', /option group\(\) required/); await no('clogit war oil, group(country)', /oil omitted because of no within-group variance\.\nno predictor is left/); await no('xtlogit oil gdp, fe', /omitted because of all positive or\n {6}all negative outcomes\.\noutcome does not vary/); await no('xtlogit war gdp if country == 99', /no observations/); await ok(c, 'generate neg = 1 - events'); await no('xtpoisson neg polity', /neg must be greater than or equal to zero/);
  await no('xtgee war gdp, corr(stationary 2)', /corr\(stationary 2\) is not available here/); await no('xtgee war gdp, family(foo)', /unknown family\(\)/); await no('xtgee war gdp, link(opower 2) family(binomial)', /link\(opower\)/); await no('xtgee gdp polity, scale(phi)', /scale\(phi\)/); await no('xtlogit war gdp, nosuch', /option nosuch/); await ok(c, 'quietly xtlogit war gdp'); await no('xtlogit, irr', /option irr is not available/); await no('predict war', /already defined/); await no('predict z1, pc1', /^option pc1 not allowed\n\(after xtlogit, re: xb, pr, pu0, stdp\)/); await no('margins, predict(pc1)', /available after xtlogit|is not available/); await no('xtcloglog war gdp', /xtlogit, xtprobit, xtpoisson, clogit and xtgee/);
});

test('the logged R code names the model that gives these numbers', async () => {
  const c = await panel(), code = async cmd => { const n = c.state.conLog.length; await ok(c, cmd); return c.state.conLog.slice(n).map(d => d.r).join('\n'); };
  assert.match(await code('xtlogit war gdp polity if country > 2'), /^d <- subset\(df, .*country > 2.*\)\nm0 <- lme4::glmer\(war ~ gdp \+ polity \+ \(1 \| country\), data = d, family = binomial, nAGQ = 0\)[^]*^Q <- 12;[^]*^m <- fit\(l, b0, k \+ 1\)$/m); assert.match(await code('xtlogit war gdp polity, fe'), /^library\(survival\)\nm <- clogit\(war ~ gdp \+ polity \+ strata\(country\), data = df, method = "exact"\)$/m);
  assert.match(await code('xtpoisson events gdp, exposure(pop) fe'), /fixest::fepois\(events ~ gdp \| country, data = df, offset = ~ log\(pop\), glm\.tol = 1e-12/); assert.match(await code('xtpoisson events gdp'), /^m0 <- glm\(events ~ gdp, data = df, family = poisson\)[^]*^m <- fit\(l, c\(coef\(m0\), lnalpha = 0\)\)$/m); assert.match(await code('xtlogit war gdp, pa'), /^m0 <- glm\(war ~ gdp, data = d, family = binomial\(link = "logit"\)[^]*the working correlation: exchangeable$/m);
});
