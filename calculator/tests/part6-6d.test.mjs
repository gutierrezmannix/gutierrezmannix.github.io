// Build .156: the rules shared by all models that the Stata 19 run of part 6 settled: collinearity as _rmcoll sees it, long value labels, empty
// cells, i(2/3).x, contrast, several cluster variables, margins' test of estimability. node --test calculator/tests/part6-6d.test.mjs
// Made-up data (24 units, 1996 to 2015, gaps); the reference numbers come from R 4.3 (lm, emmeans, sandwich).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run, runDo } from './validation/runner.mjs';

function panel() {
  let s = 20156; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), r = (v, d) => String(+v.toFixed(d)), L = ['id,year,y,x,arm,sex,site,d,k,three'];
  for (let i = 1; i <= 24; i++) { const a = 0.7 * z(), site = 1 + i % 6; for (let t = 1996; t <= 2015; t++) { if (u() < 0.12) continue; const x = z() + 0.3 * a, arm = 1 + Math.floor(u() * u() * 3), sex = u() < 0.4 ? 1 : 0, y = 3 + a + 0.6 * x + 0.5 * arm - 0.4 * sex + 0.3 * arm * sex + 0.04 * (t - 2005) + z(), l = 0.4 * x + 0.3 * arm - 1 + 0.5 * a, d = Math.log(1 / u() - 1) < l ? 1 : 0, m = Math.exp(0.2 + 0.2 * x); let k = 0, p = Math.exp(-m), q = u(); while (q > p && k < 30) { q -= p; k++; p *= m / k; } L.push([i, t, r(y, 3), r(x, 3), arm, sex, site, d, k, 1 + (l > -0.6) + (l > 0.2 && u() < 0.7 ? 1 : 0)].join(',')); } }
  return L.join('\n') + '\n';
}
const CSV = panel(), ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text + (r.notes ? '\n' + r.notes : ''); };
const fresh = async () => { const c = await open(Buffer.from(CSV), 'six.csv'); await ok(c, 'xtset id year'); return c; };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read|NaN/, cmd); };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
// the numbers of a table's rows whose label matches
const rowsOf = (t, re) => t.split('\n').filter(l => /\|/.test(l) && re.test(l.split('|')[0])).map(l => l.split('|')[1].trim().split(/\s+/).map(Number));
// s printed as %9.0g against a full number
const shown = (got, want, what) => assert.ok(Math.abs(got - want) <= 6e-7 * Math.max(Math.abs(want), 1e-3) + 5e-8, what + ': ' + got + ' for ' + want);

test('a calendar year and its square: the models that run _rmcoll leave the square out, regress and xtreg, fe keep it', async () => {
  const c = await fresh(), Q = ' x c.year##c.year', out = /^note: c\.year#c\.year omitted because of collinearity\.$/m, row = /^c\.year#c\.year \| +\d {2}\(omitted\)$/m; await ok(c, 'generate double t = year - 2005');
  for (const [m, o] of [['logit d', ''], ['logistic d', ''], ['probit d', ''], ['poisson k', ''], ['nbreg k', ''], ['glm y', ''], ['ologit three', ''], ['oprobit three', ''], ['xtreg y', ', re'], ['xtreg y', ', mle'], ['xtlogit d', ''], ['xtlogit d', ', fe'], ['xtpoisson k', ''], ['xtpoisson k', ', fe'], ['clogit d', ', group(id)'], ['xtgee y', ''], ['mlogit three', ''], ['mixed y', ' || id:']]) {
    const t = await ok(c, m + Q + o); assert.match(t, out, m + o); assert.match(t, row, m + o); assert.match(t, /centre year first:\n {11}generate year_c = year - 2005\n/, m + o); assert.doesNotMatch(await ok(c, m + ' x c.t##c.t' + o), /omitted/, m + o + ', centred'); }
  for (const [m, o] of [['regress y', ''], ['regress y', ', vce(cluster id)'], ['xtreg y', ', fe'], ['areg y', ', absorb(id)']]) assert.doesNotMatch(await ok(c, m + Q + o), /omitted/, m + o);
  // what is left is the model with the year alone
  await ok(c, 'logit d' + Q); const b = await val(c, '_b[year]'), ll = await val(c, 'e(ll)'); await ok(c, 'logit d x year'); near(await val(c, '_b[year]'), b, 1e-9, 'b'); near(await val(c, 'e(ll)'), ll, 1e-12, 'll');
  // without a constant the predictors are not centred: a column of ones is no repetition then
  await ok(c, 'generate one = 1'); assert.match(await ok(c, 'logit d x one'), /note: one omitted because of collinearity\./); assert.doesNotMatch(await ok(c, 'logit d x one, noconstant'), /omitted/); const b1 = await val(c, '_b[one]'); await ok(c, 'logit d x'); near(await val(c, '_b[_cons]'), b1, 1e-9, 'one is the constant');
});

test('the Regression page says when Stata would leave a term out that the page keeps', async () => {
  const c = await fresh(), d = { t: 'reg', m: 'logistic', y: 'd', xs: [{ n: 'x', c: false }, { n: 'year', c: false }], ix: [{ a: 'year', b: 'year', ca: false, cb: false }] };
  assert.match(c.regFix('logit d x c.year##c.year', d, 'stata'), /^\* Stata's logit leaves out c\.year#c\.year here .*\nlogit d x c\.year##c\.year$/); assert.equal(c.regFix('regress y x c.year##c.year', { ...d, m: 'ols', y: 'y' }, 'stata'), 'regress y x c.year##c.year');
  assert.equal(c.regFix('logit d x year', { ...d, ix: [] }, 'stata'), 'logit d x year');
});

test('margins: a prediction counts as not estimable by a relative difference, as [R] margins has it', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x c.year##c.year, re'); const t = await ok(c, 'margins, at(year = (1998 2005 2060))'), L = t.split('\n').filter(l => /^ +[123] {2}\|/.test(l)); assert.equal(L.length, 3);
  assert.doesNotMatch(L[0], /not estimable/); assert.match(L[2], /\. {2}\(not estimable\)/); await ok(c, 'generate double t = year - 2005'); await ok(c, 'xtreg y x c.t##c.t, re'); assert.doesNotMatch(await ok(c, 'margins, at(t = (-7 0 55))'), /not estimable/);
});

test('long value labels: a column of 13 at most, an interaction split at #, numbers in line', async () => {
  const c = await fresh(); for (const l of ['label define a 1 "Control condition" 2 "Low dose" 3 "Very high dose"', 'label values arm a', 'label define s 0 "Not a woman" 1 "Woman aged 18+"', 'label values sex s']) await ok(c, l);
  const has = (t, L) => { const T = t.split('\n').map(x => x.replace(/ +$/, '')); let at = -1; for (const l of L) { const k = T.findIndex((x, i) => i > at && x.startsWith(l)); assert.ok(k > at, 'line |' + l + '| after ' + at + ' in\n' + t); at = k; } };
  for (const m of ['regress y x i.arm##i.sex', 'xtreg y x i.arm##i.sex, re', 'logit d x i.arm##i.sex']) has(await ok(c, m), ['--------------+---', '          arm |', '    Low dose  | ', 'Very high ..  | ', '              |', '          sex |', 'Woman aged..  | ', '              |', '      arm#sex |', '    Low dose #|', 'Woman aged..  | ', 'Very high .. #|', 'Woman aged..  | ', '              |', '        _cons | ']);
  await ok(c, 'regress y x i.arm##i.sex'); has(await ok(c, 'margins arm#sex'), ['      arm#sex |', 'Control co.. #|', ' Not a woman  | ', 'Control co.. #|', 'Woman aged..  | ', '    Low dose #|', ' Not a woman  | ']);
  await ok(c, 'estimates store m'); has(await ok(c, 'estimates table m, varwidth(20)'), ['                 arm |', '           Low dose  | ', '     Very high dose  | ', '                     |', '                 sex |', '     Woman aged 18+  | ', '                     |', '             arm#sex |', '           Low dose #|', '     Woman aged 18+  | ', '                     |', '             arm#sex |', '     Very high dose #|', '     Woman aged 18+  | ']);
  // short labels stay on one line, and numbers stand one under another
  await ok(c, 'label values arm'); has(await ok(c, 'regress y i.arm##i.sex'), ['      arm#sex |', '           2 #|', 'Woman aged..  | ']); await ok(c, 'label define s 0 "Man" 1 "Woman", modify'); has(await ok(c, 'regress y i.arm##i.sex'), ['     arm#sex |', '    2#Woman  | ', '    3#Woman  | ']);
  await ok(c, 'generate big = cond(site > 3, 10, 5)'); await ok(c, 'label values sex'); has(await ok(c, 'regress y i.big#i.sex x'), ['     big#sex |', '        5 1  | ', '       10 0  | ', '       10 1  | ']);
});

test('a cell without observations has its own note and reads (empty)', async () => {
  const c = await fresh(); await ok(c, 'replace arm = 1 if arm == 3 & sex == 1'); const N = /^note: 3\.arm#1\.sex identifies no observations in the sample\.$/m;
  for (const m of ['regress y i.arm##i.sex x', 'logit d i.arm##i.sex x', 'xtreg y i.arm##i.sex x, fe', 'xtreg y i.arm##i.sex x', 'poisson k i.arm##i.sex x']) { const t = await ok(c, m); assert.match(t, N, m); assert.match(t, /^ +3 1 {2}\| +0 {2}\(empty\)$/m, m); assert.doesNotMatch(t, /omitted/, m); }
  for (const m of ['mixed y i.arm##i.sex x || id:, nolog', 'melogit d i.arm##i.sex x || id:, nolog']) { const t = await ok(c, m); assert.match(t, N, m); assert.match(t, /^ +2 1 {2}\| .*\n +3 1 {2}\| +0 {2}\(empty\)$/m, m); }
  await ok(c, 'regress y i.arm##i.sex x'); await ok(c, 'estimates store a'); assert.match(await ok(c, 'estimates table a'), /3 1 {2}\| +\(empty\)/); assert.match(await ok(c, 'margins arm#sex'), /^ +3 1 {2}\| +\. {2}\(not estimable\)$/m);
});

test('i(2/3).x: the lowest level typed is the base; 2.x and i2.x are one column; a##b##c in Stata\'s order', async () => {
  const c = await fresh(); await ok(c, 'regress y x 3.arm'); const b = await val(c, '_b[3.arm]'), k = await val(c, '_b[_cons]');
  for (const f of ['i(2/3).arm', 'i(2 3).arm', 'i(3 2).arm']) { const t = await ok(c, 'regress y x ' + f); near(await val(c, '_b[3.arm]'), b, 1e-10, f); near(await val(c, '_b[_cons]'), k, 1e-10, f); assert.match(t, /^ +3\.arm \| /m, f); assert.doesNotMatch(t, /2\.arm/, f); }
  assert.match(await ok(c, 'xtreg y x i2.arm, re'), /^ +2\.arm \| /m); assert.match(await ok(c, 'regress y x i(1/3).arm'), /^ +arm \|\n +2 {2}\| .*\n +3 {2}\| /m);
  await ok(c, 'regress y i.arm x'); assert.match(await ok(c, 'testparm i(2/3).arm'), /\( 1\) {2}2\.arm = 0\n \( 2\) {2}3\.arm = 0/);
  const t = await ok(c, 'xtreg y i.arm##i.sex##c.x, re'), at = [/^ +arm \|$/m, /^ +1\.sex \| /m, /^ +arm#sex \|$/m, /^ +x \| /m, /^ +arm#c\.x \|$/m, /^ +sex#c\.x \|$/m, /^ *arm#sex#c\.x \|$/m].map(r => t.search(r)); assert.deepEqual(at, at.slice().sort((p, q) => p - q)); assert.ok(at[0] > 0);
});

test('mlogit with two outcomes left by an if is the logit of the same rows', async () => {
  const c = await fresh(); await ok(c, 'generate d2 = three == 3'); await ok(c, 'logit d2 x i.arm if three != 2'); const b = await val(c, '_b[x]'), se = await val(c, '_se[x]'), ll = await val(c, 'e(ll)');
  assert.match(await ok(c, 'mlogit three x i.arm if three != 2, baseoutcome(1)'), /Multinomial logistic regression/); await ok(c, 'lincom [3]x'); near(await val(c, 'r(estimate)'), b, 1e-7, 'b'); near(await val(c, 'r(se)'), se, 1e-6, 'se'); near(await val(c, 'e(ll)'), ll, 1e-10, 'll');
  await no(c, 'mlogit three x if three == 1', /./);
});

test('contrast: joint tests, operators, simple effects, slopes and adjusted intervals, against emmeans', async () => {
  const c = await fresh(); await ok(c, 'regress y i.arm##i.sex x'); let t = await ok(c, 'contrast arm##sex');
  assert.match(t, /^Contrasts of marginal linear predictions\n\nMargins: asbalanced\n\n-{48}\n {13}\| {9}df {11}F {8}P>F\n-{13}\+-{34}\n {9}arm \| {10}2 {7}13\.41 {5}0\.0000\n {13}\|\n {9}sex \| {10}1 {8}6\.93 {5}0\.0088\n {13}\|\n {5}arm#sex \| {10}2 {8}5\.70 {5}0\.0036\n {13}\|\n Denominator \| {8}396\n-{48}$/m);
  const eff = async (cmd, re, est, se) => { const R = rowsOf((await ok(c, cmd)).split('Std. err.')[1], re); assert.equal(R.length, est.length, cmd); R.forEach((r, i) => { shown(r[0], est[i], cmd + ' ' + i); shown(r[1], se[i], cmd + ' se ' + i); }); };
  await eff('contrast r.arm', /vs/, [0.64386815642, 0.9833517328], [0.14932518714, 0.28681130645]); await eff('contrast g.arm', /mean/, [-0.54240662974, 0.10146152668, 0.44094510306], [0.11363600033, 0.12829381007, 0.19091064149]);
  await eff('contrast r.arm@sex', /vs/, [0.32966218419, 0.95807412865, 0.15335315704, 1.8133503086], [0.18519373068, 0.23431556948, 0.41192387255, 0.39786134681]); await eff('contrast r.sex, asobserved', /vs/, [0.036290243659], [0.12770514163]);
  t = await ok(c, 'contrast ar.arm#sex'); assert.match(t, /^\(2 vs 1\) \(joint\) {2}\|/m); assert.match(t, /^ +Joint {2}\| +2 +5\.70/m); assert.doesNotMatch(t, /Contrast {3}Std/);
  await ok(c, 'regress y i.site'); await eff('contrast p.site', /\((linear|quadratic|cubic|quartic|quintic)\)/, [-0.12965586795, 0.14148605918, 0.089924008931, 0.21031067102, -0.12826521961], [0.073745626014, 0.073278047349, 0.072263080433, 0.071543406196, 0.071216758143]);
  await eff('contrast gw.site', /mean/, [0.41861437655, -0.19534334404, 0.34969423766, -0.25340194808, -0.45503115916, 0.16361538462], [0.16645079325, 0.16052547152, 0.15506856065, 0.16196017764, 0.1577426396, 0.16961230331]);
  // a contrast of one's own, and the operator that gives the same
  const own = rowsOf((await ok(c, 'contrast {site 1 -.2 -.2 -.2 -.2 -.2}')).split('Std. err.')[1], /\(1\)/)[0], h = rowsOf((await ok(c, 'contrast h1.site')).split('Std. err.')[1], /vs/)[0]; assert.deepEqual(own, h);
  const col = async (cmd, k) => rowsOf((await ok(c, cmd)).split('Std. err.')[1], /vs/).map(r => r[k]);
  (await col('contrast r.site, mcompare(bonferroni) effects', 4)).forEach((v, i) => shown(v, [-1.2684139383, -0.71450196326, -1.3288362745, -1.5235529148, -0.92463302314][i], 'bonferroni, lower')); (await col('contrast r.site, mcompare(sidak) effects', 5)).forEach((v, i) => shown(v, [0.038688164431, 0.57487590083, -0.017013245893, -0.22553590644, 0.41278272229][i], 'sidak, upper'));
  (await col('contrast r.site, mcompare(scheffe) pveffects', 3)).forEach((v, i) => assert.ok(Math.abs(v - [0.31863321713, 0.99991586367, 0.22230527578, 0.035206871661, 0.96464140822][i]) < 6e-4, 'scheffe'));
  await ok(c, 'regress y i.arm##c.x'); await eff('contrast r.arm#c.x', /vs/, [-0.086719298823, 0.41581221123], [0.13490706715, 0.28377355224]); assert.match(await ok(c, 'contrast arm#c.x'), /^ +arm#c\.x \| +2 +1\.45 /m);
});

test('contrast after other models, with empty cells, and bad input', async () => {
  const c = await fresh(); await ok(c, 'logit d x i.arm'); const W = await ok(c, 'testparm i.arm'), chi = Number(/chi2\( *2\) = +([\d.]+)/.exec(W)[1]); assert.match(await ok(c, 'contrast arm'), new RegExp('df {8}chi2 {5}P>chi2\\n-+\\+-+\\n +arm \\| +2 +' + chi.toFixed(2).replace('.', '\\.') + ' ')); assert.match(await ok(c, 'contrast r.arm, nowald or'), /Odds ratio {3}Std\. err\./);
  const b = await val(c, '_b[3.arm]'), R = rowsOf(await ok(c, 'contrast r.arm, nowald'), /3 vs 1/)[0]; shown(R[0], b, 'the coefficient'); await ok(c, 'xtreg y x i.arm, fe'); assert.match(await ok(c, 'contrast arm'), /Denominator \|/); await ok(c, 'xtreg y x i.arm'); assert.match(await ok(c, 'contrast a.arm'), /^ +\(1 vs 2\) {2}\|/m);
  await no(c, 'contrast d', /^factor d not found in list of covariates/); await no(c, 'contrast x', /^x is continuous in the model/); await no(c, 'contrast z.arm', /the operator z\./); await no(c, 'contrast', /^contrast takes the terms to test/); await no(c, 'contrast {arm 1 1 0}', /sum to 2, not to 0/); await no(c, 'contrast arm, nonsense', /nonsense is not available/); await no(c, 'contrast arm / sex', /denominator/); await no(c, 'contrast r9.arm', /no such contrast/);
  await ok(c, 'replace arm = 1 if arm == 3 & sex == 1'); await ok(c, 'regress y i.arm##i.sex'); let t = await ok(c, 'contrast arm'); assert.match(t, /^ +arm \| {2}\(not testable\)$/m); t = await ok(c, 'contrast arm, emptycells(reweight)'); assert.match(t, /^Margins: {5}asbalanced\nEmpty cells: reweight$/m); assert.match(t, /^ +arm \| +2 /m);
  await ok(c, 'mlogit three x i.arm'); await no(c, 'contrast arm', /not available/);
});

test('two cluster variables whose matrix is not positive semidefinite: the note, and the part with positive eigenvalues', async () => {
  const c = await fresh(); await ok(c, 'generate t = year - 2005'); const t = await ok(c, 'regress y x t, vce(cluster site sex)'); assert.match(t, /^note: multiway-cluster variance–covariance matrix is not positive\n {6}semidefinite\.\n\nLinear regression/m);
  for (const [v, se] of [['_cons', 0.089015172616], ['x', 0.061667040938], ['t', 0.0084269690162]]) near(await val(c, '_se[' + v + ']'), se, 1e-8, v); assert.doesNotMatch(await ok(c, 'regress y x, vce(cluster site year)'), /semidefinite/); near(await val(c, '_se[x]'), 0.081033447168, 1e-8, 'positive definite: as it was');
});

test('small things of the run: F(0, .), sdtest with two variables, r(unit1), the clusters line over a wide table', async () => {
  const c = await fresh(); assert.match(await ok(c, 'regress y, vce(robust)'), /F\(0, 402\) +=       0\.00\n +Prob > F +=          \.$/m); const t = await ok(c, 'sdtest y == x'); assert.match(t, /^Variable \| {5}Obs/m); assert.match(t, /^H0: ratio = 1 {36}Degrees of freedom = 402, 402$/m);
  await ok(c, 'xtset id year'); const r = await ok(c, 'return list'); assert.match(r, /r\(unit1\) : "\."/); assert.doesNotMatch(r, /r\(unit\) :/);
  await ok(c, 'generate double t = year - 2005'); await ok(c, 'rename t trend'); const w = (await ok(c, 'regress y c.x##c.x c.trend##c.trend c.year, vce(cluster id)')).split('\n'), i = w.findIndex(l => /adjusted for/.test(l)); assert.equal(w[i].length, w[i + 1].length);
});
