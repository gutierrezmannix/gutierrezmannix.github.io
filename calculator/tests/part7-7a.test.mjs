// Build .157: the answers of the Stata 19 run of part 7 on data of our own: collinearity by the raw sum of squares, contrasts of margins with at(),
// over() and joint tests, options that change nothing, weights in xtpcse and xtgls. node --test calculator/tests/part7-7a.test.mjs
// Made-up data (24 units, 1996 to 2015, gaps); reference numbers from R 4.3: marginaleffects 1.0.0, and L b with L V L' for the double differences.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run } from './validation/runner.mjs';

function panel() {
  let s = 20156; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), r = (v, d) => String(+v.toFixed(d)), L = ['id,year,y,x,arm,sex,site,d,k,three'];
  for (let i = 1; i <= 24; i++) { const a = 0.7 * z(), site = 1 + i % 6; for (let t = 1996; t <= 2015; t++) { if (u() < 0.12) continue; const x = z() + 0.3 * a, arm = 1 + Math.floor(u() * u() * 3), sex = u() < 0.4 ? 1 : 0, y = 3 + a + 0.6 * x + 0.5 * arm - 0.4 * sex + 0.3 * arm * sex + 0.04 * (t - 2005) + z(), l = 0.4 * x + 0.3 * arm - 1 + 0.5 * a, d = Math.log(1 / u() - 1) < l ? 1 : 0, m = Math.exp(0.2 + 0.2 * x); let k = 0, p = Math.exp(-m), q = u(); while (q > p && k < 30) { q -= p; k++; p *= m / k; } L.push([i, t, r(y, 3), r(x, 3), arm, sex, site, d, k, 1 + (l > -0.6) + (l > 0.2 && u() < 0.7 ? 1 : 0)].join(',')); } }
  return L.join('\n') + '\n';
}
const CSV = panel(), ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text + (r.notes ? '\n' + r.notes : ''); };
const fresh = async () => { const c = await open(Buffer.from(CSV), 'six.csv'); await ok(c, 'xtset id year'); return c; };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read|NaN/, cmd); };
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
// the numbers of the rows whose label matches, in the last table of the output
const last = t => t.slice(t.lastIndexOf('Delta-method')), nums = (t, re) => t.split('\n').filter(l => /\|/.test(l) && re.test(l.split('|')[0])).map(l => l.split('|')[1].trim().split(/\s+/).map(Number));
const pairs = (t, want, what) => { const g = nums(last(t), /\)/); assert.equal(g.length, want.length, what); want.forEach(([b, s], k) => { near(g[k][0], b, 2e-5, what + ' contrast ' + k); near(g[k][1], s, 2e-5, what + ' se ' + k); }); };
const joint = (t, df, st, what) => { const j = nums(t, /^ +Joint/)[0]; assert.equal(j[0], df, what); assert.ok(Math.abs(j[1] - st) <= 0.0051, what + ' joint: ' + j[1] + ' for ' + st); };

test('_rmcoll: a term goes when what is left of it is under 1e-9 of its raw sum of squares; regress keeps it', async () => {
  // z is 1000 with a spread of s, so what the constant leaves of it is s^2/1e6 of its squares: 4e-10 for s = .02, 2.5e-9 for s = .05
  const c = await fresh(); await ok(c, 'egen double q = std(x)'); await ok(c, 'generate double lo = 1000 + .02*q'); await ok(c, 'generate double hi = 1000 + .05*q');
  for (const [m, o] of [['logit d', ''], ['probit d', ''], ['poisson k', ''], ['ologit three', ''], ['glm y', ''], ['xtreg y', ', re'], ['xtlogit d', '']]) {
    assert.match(await ok(c, m + ' lo' + o), /^note: lo omitted because of collinearity\.$/m, m); assert.doesNotMatch(await ok(c, m + ' hi' + o), /omitted/, m); }
  assert.doesNotMatch(await ok(c, 'regress y lo'), /omitted/); assert.doesNotMatch(await ok(c, 'xtreg y lo, fe'), /omitted/);
});

test('margins r.arm, with over(): the contrasts and standard errors of marginaleffects::avg_predictions()', async () => {
  const c = await fresh(); await ok(c, 'logit d x i.arm##i.sex');
  const R = [[0.00307774146, 0.0541369089], [0.06833892888, 0.1128707669]], t = await ok(c, 'margins r.arm'); pairs(t, R, 'r.arm'); assert.match(t, /^Contrasts of predictive margins +Number of obs = 403\nModel VCE: OIM\n\nExpression: Pr\(d\), predict\(\)\n/); joint(t, 2, 0.367, 'r.arm');
  assert.equal(await ok(c, 'margins r.arm, contrast'), t, 'the option contrast changes nothing'); const eff = await ok(c, 'margins arm, contrast(effects)'); pairs(eff, R, 'contrast(effects)'); assert.match(eff, /^\(2 vs base\) {2}\|/m); assert.doesNotMatch(await ok(c, 'margins arm, contrast'), /Delta-method/);
  pairs(await ok(c, 'margins r.arm, over(sex)'), [[0.03977770105, 0.0686435760], [-0.04671401659, 0.0872326968], [0.11190548147, 0.1596856421], [0.00923109145, 0.1536107388]], 'over(sex)');
  pairs(await ok(c, 'margins a.arm'), [[-0.0030777415, 0.054136909], [-0.0652611874, 0.118788129]], 'a.arm'); pairs(await ok(c, 'margins ar.arm'), [[0.00307774146, 0.0541369089], [0.06526118742, 0.1187881286]], 'ar.arm');
  pairs(await ok(c, 'margins g.arm'), [[-0.0238055568, 0.0437551398], [-0.0207278153, 0.0486975231], [0.0445333721, 0.0751073706]], 'g.arm'); pairs(await ok(c, 'margins p.arm'), [[0.027899251, 0.046079298], [0.014656779, 0.034434349]], 'p.arm');
  await ok(c, 'regress y x i.arm##i.sex'); const h = await ok(c, 'margins h.arm'); pairs(h, [[-0.727013819, 0.171554441], [-0.261410751, 0.307839483]], 'h.arm'); joint(h, 2, 22.5499345 / 2, 'h.arm: F'); assert.match(h, /^ Denominator \| +396$/m);
  pairs(await ok(c, 'margins p.arm, over(sex)'), [[0.0626061642, 0.168167217], [0.7402971635, 0.162426215], [-0.1192585582, 0.121608525], [-0.0242297089, 0.134460369]], 'p.arm, over(sex)');
});

test('differences between the contrasts: an operator in over(), contrast(atcontrast()), and the joint tests overjoint and atjoint', async () => {
  const c = await fresh(); await ok(c, 'logit d x i.arm##i.sex'); const DD = [[-0.0864917176, 0.111017740], [-0.0161826724, 0.234156978]];
  const o = await ok(c, 'margins ar.arm, over(r.sex)'); pairs(o, DD, 'over(r.sex)'); joint(o, 2, 0.740478193, 'over(r.sex)'); assert.match(o, /^ +sex#arm \|$/m); assert.match(o, /^\(1 vs 0\) \(2 vs 1\) {2}\|/m);
  const a = await ok(c, 'margins g.arm, at(x=(-1 1)) contrast(atcontrast(r))'); pairs(a, [[-0.00508097550, 0.00748119682], [-0.00320496424, 0.00882212796], [0.00828593974, 0.01025596963]], 'atcontrast(r)'); joint(a, 2, 0.734734897, 'atcontrast(r)'); assert.match(a, /^1\._at: x = -1\n2\._at: x = {2}1$/m); assert.match(a, /^ +_at#arm \|$/m);
  // tested together, not shown one by one: the same joint test, no table of contrasts
  const j = await ok(c, 'margins g.arm, at(x=(-1 1)) contrast(atjoint)'); joint(j, 2, 0.734734897, 'atjoint'); assert.match(j, /^\(joint\) \(1 vs mean\) {2}\|/m); assert.doesNotMatch(j, /Delta-method/); const v = await ok(c, 'margins ar.arm, over(sex) contrast(overjoint)'); joint(v, 2, 0.740478193, 'overjoint'); assert.match(v, /^\(joint\) \(2 vs 1\) {2}\|/m);
  // each value of at() on its own, and the at() values themselves compared
  const k = await ok(c, 'margins r.arm, at(x=(-1 1))'); assert.match(k, /^ +arm@_at \|$/m); assert.equal(nums(last(k), /\) [12]/).length, 4); await ok(c, 'margins, at(x=(-1 1)) post'); const w = nums(await ok(c, 'lincom 2._at - 1._at'), /^ +\(1\)/)[0];
  await ok(c, 'logit d x i.arm##i.sex'); const at = nums(last(await ok(c, 'margins, at(x=(-1 1)) contrast(atcontrast(r))')), /\)/)[0]; near(at[0], w[0], 1e-5, 'at levels'); near(at[1], w[1], 1e-5, 'at levels se');
});

test('contrasts of margins after ologit and mlogit: every outcome, as marginaleffects gives them after polr and multinom', async () => {
  const c = await fresh(); await ok(c, 'ologit three x i.arm'); const t = await ok(c, 'margins r.arm'); assert.match(t, /^1\._predict: Pr\(three==1\), predict\(pr outcome\(1\)\)\n2\._predict: [^\n]+\n3\._predict: /m); assert.match(t, /^arm@_predict \|$/m);
  pairs(t, [[-0.172880354, 0.039710237], [0.127723752, 0.029350278], [0.045156602, 0.013515939], [-0.327186479, 0.064076738], [0.203008734, 0.029900544], [0.124177746, 0.044543514]], 'ologit'); joint(t, 4, 957.457, 'ologit');
  pairs(await ok(c, 'margins r.arm, predict(outcome(2))'), [[0.127723752, 0.029350278], [0.203008734, 0.029900544]], 'outcome(2)'); assert.match(await ok(c, 'margins r.arm, contrast(predictjoint)'), /^\(joint\) \(2 vs 1\) {2}\| +2 /m); await ok(c, 'margins r.arm'); assert.match(await ok(c, 'marginsplot'), /margins: arm _outcome$/m);
  await ok(c, 'mlogit three x i.arm'); pairs(await ok(c, 'margins r.arm'), [[-0.174470268, 0.042743087], [0.124487314, 0.047931365], [0.049982954, 0.025536543], [-0.300241944, 0.072200505], [0.121232923, 0.109013400], [0.179009021, 0.090468184]], 'mlogit');
});

test('marginsplot after contrasts of margins draws the contrasts, not the margins of an earlier command', async () => {
  const c = await fresh(); await ok(c, 'logit d x i.arm##i.sex'); await ok(c, 'margins arm'); await ok(c, 'margins r.arm, over(sex)'); assert.match(await ok(c, 'marginsplot'), /^Variables that uniquely identify margins: arm sex$/m);
  let x = c._plots[c._plots.length - 1].xml; assert.match(x, />Contrasts of predictive margins of arm with 95% CIs</); assert.match(x, />2 vs 1</); assert.match(x, />3 vs 1</); assert.match(x, />Contrasts of Pr\(d\)</);
  await ok(c, 'margins r.arm, at(x=(-1 0 1))'); assert.match(await ok(c, 'marginsplot'), /margins: x arm$/m); await ok(c, 'margins, at(x=(-1 0 1)) contrast(atcontrast(r))'); assert.match(await ok(c, 'marginsplot'), /margins: _at$/m); await ok(c, 'margins r.arm r.sex'); await no(c, 'marginsplot', /draws margins of one term at a time/);
});

test('contrasts of margins: what is not available says so, and nothing is run', async () => {
  const c = await fresh(); await ok(c, 'regress y x i.arm##i.sex');
  await no(c, 'margins r.arm, dydx(x)', /^dydx\(\) is not available with contrasts of margins here\. Nothing was run\./); await no(c, 'margins r.arm, contrast(marginswithin)', /^contrast\(marginswithin\) is not available/); await no(c, 'margins r.arm, over(sex) at(x=1)', /at\(\) together with over\(\) is not available/);
  await no(c, 'margins r.arm, contrast(atcontrast(r))', /needs at\(\)/); await no(c, 'margins r.arm, at(x=1) contrast(atcontrast(r))', /needs two or more sets of values/); await no(c, 'margins r.arm, contrast(overjoint)', /needs over\(\)/); await no(c, 'margins r.arm, at(x=(1 2)) contrast(atcontrast())', /atcontrast\(\) needs an operator/);
  await no(c, 'margins rb9.arm', /level 9 of arm not found/); await no(c, 'margins gw.arm', /gw\. is not available/); await no(c, 'margins r.site', /site/); await no(c, 'margins, contrast', /needs the factors to compare/);
});

test('the R code of a contrast of margins: the margins as a function of the coefficients, and the matrix of the contrasts', async () => {
  const c = await fresh(); await ok(c, 'logit d x i.arm##i.sex'); const code = async cmd => (await run(c, cmd)).added.map(d => d.r).join('');
  const K = async cmd => /^K <- (rbind\(.*?\)\)); j/m.exec(await code(cmd))[1]; assert.equal(await K('margins r.arm'), 'rbind("(2 vs 1)" = c(-1, 1, 0), "(3 vs 1)" = c(-1, 0, 1))'); assert.equal(await K('margins ar.arm'), 'rbind("(2 vs 1)" = c(-1, 1, 0), "(3 vs 2)" = c(0, -1, 1))');
  assert.match(await code('margins r.arm, over(sex)'), /"sex 1, arm 3" = P\(b, transform\(subset\(d, sex == 1\), arm = 3\)\)/); assert.equal(await K('margins a.arm'), 'rbind("(1 vs 2)" = c(1, -1, 0), "(2 vs 3)" = c(0, 1, -1))'); assert.match(await code('margins r.arm, at(x=(0 1))'), /"x = 1, arm 3" = P\(b, transform\(d, x = 1, arm = 3\)\)/);
});

test('poisson with an outcome that is no count says so; trace says that it prints steps only', async () => {
  const c = await fresh(); await ok(c, 'generate double yy = y^2 + 0.5'); const a = await ok(c, 'poisson yy x'), b = await ok(c, 'poisson yy x, vce(robust)');
  assert.match(a, /^note: noncount dependent variable encountered; if you are fitting an\n {6}exponential-mean model, consider using robust standard errors\.$/m); assert.match(b, /^note: noncount dependent variable encountered; results correspond to an\n {6}exponential-mean model rather than a poisson model\.$/m); assert.doesNotMatch(await ok(c, 'poisson k x'), /noncount/);
  // R: coef(glm(yy ~ x, quasipoisson)) and sandwich::vcovHC(m, "HC0") * n/(n - 1)
  const r = nums(b, /^ +(x|_cons) /); near(r[0][0], 0.3158254339664, 1e-6, 'b'); near(r[0][1], 0.0301972759656, 2e-6, 'robust se'); near(nums(a, /^ +x /)[0][0], r[0][0], 1e-9, 'same coefficient');
  await no(c, 'logit d x, trace', /^option trace prints the steps of the maximization, which are not shown here/);
});

test('xtpcse and xtgls with weights: equal weights change nothing, and a multiple of the weights gives the same table', async () => {
  const c = await fresh(); await ok(c, 'generate byte one = 1'); await ok(c, 'generate double w = 1 + (id > 12) + id/10'); await ok(c, 'generate double w3 = 3*w'); const T = t => t.slice(t.search(/^-{60,}/m)).split('\n').filter(l => !/^(Note:| {6})/.test(l) || /\|/.test(l)).join('\n');
  for (const cor of ['', ' correlation(ar1)', ' correlation(psar1)']) { const o = ', pairwise' + cor; assert.equal(T(await ok(c, 'xtpcse y x [aw=one]' + o)), T(await ok(c, 'xtpcse y x' + o)), 'one' + cor); assert.equal(T(await ok(c, 'xtpcse y x [aw=w]' + o)), T(await ok(c, 'xtpcse y x [aw=w3]' + o)), 'multiple' + cor); }
  // with correlation() Stata's R-squared for weighted rows is not the one without weights: copied, and explained under the table
  const r2 = t => Number(/R-squared += +([\d.]+)/.exec(t)[1]), u = await ok(c, 'xtpcse y x, pairwise correlation(ar1)'), v = await ok(c, 'xtpcse y x [aw=one], pairwise correlation(ar1)'); assert.ok(r2(v) > 2 * r2(u)); assert.match(v, /^Note: R-squared above is Stata's\. With weights and correlation\(\)[^]*with that model it is 0\.\d{4}\.$/m); assert.doesNotMatch(await ok(c, 'xtpcse y x [aw=w], pairwise'), /Note: R-squared/);
  for (const p of ['iid', 'heteroskedastic']) { const o = ', panels(' + p + ')', a = await ok(c, 'xtgls y x [aw=w]' + o); assert.equal(T(await ok(c, 'xtgls y x [aw=one]' + o)), T(await ok(c, 'xtgls y x' + o)), p); assert.equal(T(await ok(c, 'xtgls y x [aw=w3]' + o)), T(a), p); assert.match(a, /^\(sum of wgt is [\d,.]+\)$/m); }
  await no(c, 'xtpcse y x [iw=w], pairwise correlation(ar1)', /^importance weights go with xtpcse here only with its default/); await no(c, 'xtgls y x [aw=w], panels(correlated)', /./);
});

test('e(beta) after xtpcse: the standardized coefficients', async () => {
  const c = await fresh(); await ok(c, 'xtpcse y x arm, hetonly'); const m = await ok(c, 'matrix list e(beta)'); assert.match(m, /^e\(beta\)\[1,2\]$/m); await ok(c, 'regress y x arm, beta'); const g = m.split('\n').find(l => /^r1/.test(l)).trim().split(/\s+/).slice(1).map(Number);
  near(g[0], 0.479568495600, 1e-7, 'x'); near(g[1], 0.210721979917, 1e-7, 'arm');
});

test('xtdescribe, width(): periods share a column, and every period is counted once', async () => {
  const c = await fresh(), P = t => t.split('\n').filter(l => /^ +\d+ +[\d.]+ +[\d.]+ \| +\S+$/.test(l)).map(l => [Number(l.trim().split(/\s+/)[0]), l.trim().split(/\s+/).pop()]), full = await ok(c, 'xtdescribe, patterns(100)');
  const five = await ok(c, 'xtdescribe, width(5) patterns(100)'); assert.match(five, /^ \*Each column represents 4 periods\.$/m); assert.doesNotMatch(full, /Each column represents/); for (const [, p] of P(five)) assert.equal(p.length, 5);
  // the digits of a column count the observed periods: together the 403 observations
  assert.equal(P(five).reduce((s, [n, p]) => s + n * [...p].reduce((a, x) => a + (x === '.' ? 0 : Number(x)), 0), 0), 403); assert.equal(P(full).reduce((s, [n, p]) => s + n * p.replace(/\./g, '').length, 0), 403);
  const at = async w => Number((await ok(c, 'xtdescribe, width(' + w + ')')).match(/represents (\d+) periods/)?.[1] || 1); assert.deepEqual([await at(20), await at(19), await at(11), await at(10), await at(2)], [1, 1, 1, 2, 19]);
});
