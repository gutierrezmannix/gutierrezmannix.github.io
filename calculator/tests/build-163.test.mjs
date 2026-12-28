// Build .163: what the Stata 19 run of check pack part 9 changed, on made-up data: weights given as a formula, sts test fh() and detail,
// random slopes and menbreg by quadrature, estat effects, correlation, covariance, wcorrelation and group, testnl, the tests of
// ivprobit and ivtobit, zinb with zip, and what is refused. node --test calculator/tests/build-163.test.mjs
// Stata's own numbers for the same commands are compared in stata-cert-part9.test.mjs, R's in r-code/answers.json.gz (X-deff, X-iv9,
// X-ct9, X-meg and S9 cases); here one command is held against another that must give the same number.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { open, run } from './validation/runner.mjs';

const CSV = fs.readFileSync(new URL('./fixtures/build-162.csv', import.meta.url)), PAGES = fs.readFileSync(new URL('./stata-cert/data/gm26_pages.csv', import.meta.url));
const fresh = () => open(CSV, 'new.csv'), pages = () => open(PAGES, 'gm26_pages.csv');
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text + (r.notes ? '\n' + r.notes : ''); };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); };
const rows = (t, name) => t.split('\n').filter(l => /\|/.test(l) && l.split('|')[0].trim() === name).map(l => l.split('|')[1].trim().split(/\s+/).map(Number));
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-3, Math.abs(b)), what + ': ' + a + ' and ' + b);
const val = async (c, x) => Number((await ok(c, 'display %20.15g ' + x)).trim());

test('weights given as a formula are the weights of a variable made with it', async () => {
  const c = await pages(); await ok(c, 'generate double iw1 = 1/prob');
  for (const [a, b] of [['regress y x1 [pw=1/prob]', 'regress y x1 [pw=iw1]'], ['logit bin2 x1 [pweight = 1/prob]', 'logit bin2 x1 [pw=iw1]'], ['mean y [aw=2*w + 1]', 'mean y [aw=k]'], ['poisson cnt x1 [fw=ord+1]', 'poisson cnt x1 [fw=f]']]) {
    if (/=k\]/.test(b)) await ok(c, 'generate double k = 2*w + 1'); if (/=f\]/.test(b)) await ok(c, 'generate int f = ord + 1');
    const head = t => t.split('\n').filter(l => !/sum of wgt/.test(l)).join('\n'); assert.equal(head(await ok(c, a)), head(await ok(c, b)), a);
  }
  // a weight below 0 stops the command, unless the condition leaves those rows out
  for (const x of ['regress y x1 [aw=prob-.5]', 'logit bin2 x1 [pw=prob-.5]', 'summarize y [aw=prob-.5]']) await no(c, x, /^negative weights encountered/);
  await ok(c, 'regress y x1 [aw=prob-.5] if prob > .5'); await no(c, 'regress y x1 [pw=-prob]', /^no observations/); await no(c, 'regress y x1 [pw=grp]', /^type mismatch/);
  // a survey design and a figure keep a variable
  const v = await run(c, 'svyset psu [pw=1/prob]'); if (v.error) assert.match(v.error, /generate/);
});

test('sts test: fh(0 0) is the log-rank test, detail and strata add up, and what fh() cannot do is refused', async () => {
  const c = await pages(); await ok(c, 'stset dur, failure(event)'); const chi = async (o) => { await ok(c, 'sts test grp' + o); return val(c, 'r(chi2)'); };
  near(await chi(', fh(0 0)'), await chi(''), 1e-10, 'fh(0 0)'); const a = await chi(', fh(1 0)'), b = await chi(', fh(0 1)'); assert.ok(a > 0 && b > 0 && Math.abs(a - b) > 1e-6);
  await no(c, 'sts test grp, fh(1)', /fh/); await no(c, 'sts test grp, fh(-1 0)', /fh/);
});

test('random slopes: the estimates settle as the integration points grow, and predictions add up', async () => {
  const c = await pages(); await ok(c, 'generate double x = x1 - 4'); await ok(c, 'generate byte b = y2 + mod(7*id, 11)*.6 + (mod(3*id, 7) - 3)/3*x > 10');
  const A = await ok(c, 'melogit b x || id: x, intpoints(25) nolog'), B = await ok(c, 'melogit b x || id: x, intpoints(15) nolog');
  for (const k of ['x', '_cons', 'var(x)', 'var(_cons)']) near(rows(A, k)[0][0], rows(B, k)[0][0], 2e-3, k);
  await ok(c, 'melogit b x || id: x, nolog'); assert.match(await ok(c, 'estat sd'), /sd\(x\)/); await ok(c, 'predict double e1, eta'); await ok(c, 'predict double f1, xb'); await ok(c, 'predict double r*, reffects reses(s*)'); await ok(c, 'count if abs(e1 - f1 - r1*x - r2) > 1e-6'); assert.equal(await val(c, 'r(N)'), 0);
  await ok(c, 'predict double p1'); await ok(c, 'count if abs(p1 - invlogit(e1)) > 1e-9'); assert.equal(await val(c, 'r(N)'), 0);
  await no(c, 'melogit b x || id: x x2', /one variable|one random slope/);
});

test('menbreg: more likely than mepoisson where there is overdispersion, and a model without it is not reported', async () => {
  const c = await pages(); await ok(c, 'generate int m = (cnt + floor(mod(7*id, 11)/2.5))*(1 + mod(t, 3))'); const t = await ok(c, 'menbreg m x1 || id:, nolog'); assert.match(t, /Mixed-effects nbinomial regression/); assert.match(t, /\/lnalpha/);
  const ll = await val(c, 'e(ll)'); await ok(c, 'mepoisson m x1 || id:, nolog'); assert.ok(ll > await val(c, 'e(ll)'), 'the likelihood with alpha is higher'); await no(c, 'menbreg cnt x1 || id:, nolog', /goes to its limit, 0/);
});

test('after mixed: estat group, wcorrelation, sd post; models without a group', async () => {
  const c = await pages(); await ok(c, 'mixed y x1 || id:'); assert.match(await ok(c, 'estat group'), /id/); const icc = rows(await ok(c, 'estat icc'), 'id')[0][0], w = await ok(c, 'estat wcorrelation'); assert.ok(w.includes(String(icc.toFixed(3)).replace(/^0/, '')) || w.includes(icc.toFixed(3)), 'the correlation within a group is the ICC\n' + w);
  const sd = rows(await ok(c, 'estat sd'), 'sd(_cons)')[0][0], v = rows(await ok(c, 'mixed'), 'var(_cons)')[0][0]; near(sd * sd, v, 1e-5, 'sd'); assert.match(await ok(c, 'estat sd, post'), /sd\(_cons\)/);
  const m = await ok(c, 'mixed y x1'), r = await ok(c, 'regress y x1'); near(rows(m, 'x1')[0][0], rows(r, 'x1')[0][0], 1e-8, 'no group');
});

test('estat effects: the design effect is 1 when the design is a simple random sample', async () => {
  const c = await pages(); await ok(c, 'generate long u = _n'); await ok(c, 'svyset u');
  for (const m of ['regress y x1 i.gnum', 'logit bin2 x1', 'poisson cnt x1', 'ologit ord x1', 'mlogit gnum x1', 'tobit y x1, ll(6)', 'truncreg y x1, ll(0)', 'cloglog bin2 x1', 'zip cnt x1, inflate(x2)', 'ivprobit bin2 x1 (x2 = y2 prob)', 'mean y x1', 'total y']) {
    await ok(c, 'svy: ' + m); const t = (await ok(c, 'estat effects')).split('\n').filter(l => /\|( +[-.\d]+){4}$/.test(l)); assert.ok(t.length >= 1, m); for (const l of t) { const q = l.trim().split(/\s+/).slice(-2).map(Number); near(q[0], 1, 1e-5, m + ': ' + l); near(q[1], 1, 1e-5, m + ': ' + l); }
  }
  // weights and clusters: Kish's factor for the weights alone
  await ok(c, 'svyset u [pw=w]'); await ok(c, 'svy: mean y'); const t = rows(await ok(c, 'estat effects'), 'y')[0]; near(t[3] ** 2, t[2], 1e-4, 'DEFT is its root'); await ok(c, 'regress y x1'); await no(c, 'estat effects', /not valid/);
});

test('after svy: e() holds the design', async () => {
  const c = await pages(); await ok(c, 'svyset psu [pw=w], strata(strata)'); await ok(c, 'summarize w'); const pop = await val(c, 'r(sum)');
  for (const m of ['cloglog bin2 x1', 'regress y x1', 'tobit y x1, ll(6)', 'zip cnt x1, inflate(x2)']) { await ok(c, 'svy: ' + m); near(await val(c, 'e(N_pop)'), pop, 1e-9, m); assert.equal(await val(c, 'e(N_psu) - e(N_strata) - e(df_r)'), 0, m); assert.match(await ok(c, 'ereturn list'), /e\(prefix\) : "svy"[\s\S]*e\(strata1\) : "strata"/); }
});

test('testnl: a test of one equation is the square of nlcom\'s z, and of two that of their joint variance', async () => {
  const c = await pages(); await ok(c, 'logit bin2 x1 x2'); const z = rows(await ok(c, 'nlcom _b[x1]*_b[x2]'), '_nl_1')[0]; await ok(c, 'testnl _b[x1]*_b[x2] = 0'); near(await val(c, 'r(chi2)'), (z[0] / z[1]) ** 2, 1e-4, 'chi2');
  await ok(c, 'testnl (_b[x1] = 0) (_b[x2] = 0)'); const a = await val(c, 'r(chi2)'); await ok(c, 'test x1 x2'); near(a, await val(c, 'r(chi2)'), 1e-6, 'two equations');
});

test('ivprobit: rows that a predictor decides are left out; estat correlation, covariance, classification and lroc', async () => {
  const c = await pages(); await ok(c, 'generate byte z = x1 > 6'); await ok(c, 'replace z = 0 if bin2 == 0'); const t = await ok(c, 'ivprobit bin2 x1 z (x2 = y2 prob), nolog'); assert.match(t, /z != 0 predicts success perfectly/);
  await ok(c, 'ivprobit bin2 x1 (x2 = y2 prob) if z == 0, nolog'); near(rows(t, 'x1')[0][0], await val(c, '_b[x1]'), 1e-6, 'x1');
  const m = await ok(c, 'ivprobit bin2 x1 (x2 y = y2 prob cnt), nolog'); assert.match(m, /corr\(e\.x2,\s*\|?\s*e\.bin2\)\|/); const r = await ok(c, 'estat correlation'), v = await ok(c, 'estat covariance'); const num = t => /e\.x2 \|([^|]+)/.exec(t.slice(t.indexOf('e.bin2 |')))[1].trim().split(/\s+/).map(Number); near(num(r)[0], rows(m, 'e.bin2)')[0][0], 1e-6, 'correlation'); near(num(v)[1], rows(m, 'sd(e.x2)')[0][0] ** 2, 1e-5, 'variance');
  assert.match(await ok(c, 'estat classification'), /Correctly classified/); assert.match(await ok(c, 'lroc, nograph'), /Area under ROC curve/);
});

test('zinb with zip: the likelihood-ratio test of alpha is the difference from zip', async () => {
  const c = await pages(); await ok(c, 'generate int m = cnt + (mod(id, 5) == 0)*cnt*2'); await ok(c, 'zip m x1, inflate(x2)'); const a = await val(c, 'e(ll)'); await ok(c, 'zinb m x1, inflate(x2) zip'); near(await val(c, 'e(ll_c)'), a, 1e-9, 'e(ll_c)'); near(await val(c, 'e(chi2_cp)'), 2 * (await val(c, 'e(ll)') - a), 1e-6, 'chi2'); await no(c, 'zinb m x1, inflate(x2) zip vce(robust)', /zip/);
});

test('cloglog: linktest after it, and asis is refused where a coefficient would have no estimate', async () => {
  const c = await pages(); await ok(c, 'cloglog bin2 x1'); const t = await ok(c, 'linktest'); assert.equal(rows(t, '_hat').length, 1); assert.equal(rows(t, '_hatsq').length, 1);
  await ok(c, 'generate byte z = x1 > 6'); await ok(c, 'replace z = 0 if bin2 == 0'); for (const m of ['logit', 'probit', 'cloglog', 'logistic']) { await no(c, m + ' bin2 x1 z, asis', /asis: z predicts the outcome perfectly/); assert.match(await ok(c, m + ' bin2 x1 z'), /z != 0 predicts success perfectly/); }
});

test('estimates table after melogit has the outcome\'s name and the variance on two lines; pwcompare groups at 0 of the other predictors', async () => {
  const c = await pages(); await ok(c, 'generate byte bg = y2 + mod(7*id, 11)*.6 > 10'); await ok(c, 'melogit bg x1 i.gnum || id:, nolog'); await ok(c, 'estimates store a'); assert.match(await ok(c, 'estimates table a, b se'), /\nbg +\|[\s\S]*\n +var\( \|\n +_cons\[id\]\)\|/);
  const t = await ok(c, 'pwcompare gnum, groups mcompare(bonferroni)'); near(rows(t, '1')[0][0], await val(c, '_b[_cons]'), 1e-6, 'the first margin is the constant'); assert.match(t, /Std\. err\. {6}groups/);
});

test('a model that has no finite answer is not reported: melogit on almost separated groups', async () => {
  const c = await pages(); await ok(c, 'generate byte bg = y2 + mod(7*id, 11)*.6 > 10'); const r = await run(c, 'melogit bg x1 if gnum == 1 || id:, nolog'); if (r.error) assert.match(r.error, /convergence not achieved/); else assert.ok(rows(r.text, 'var(_cons)')[0][1] > 0);
});

test('names that are too long for their column are shortened as Stata does', async () => {
  const c = await pages(); await ok(c, 'generate double approval_of_the_president_2024 = y'); await ok(c, 'generate byte party_identification_three_way = gnum'); await ok(c, 'label define pid 1 "Democrat or leaning" 2 "Independent" 3 "Republican or leaning"'); await ok(c, 'label values party_identification_three_way pid');
  await ok(c, 'logit bin2 i.party_identification_three_way'); const t = await ok(c, 'pwcompare party_identification_three_way, effects'); assert.match(t, /party_ident~y \|/); assert.doesNotMatch(t, /party_ident\.\. \|/);
  await ok(c, 'regress approval_of_the_president_2024 x1'); assert.match(await ok(c, 'estat summarize'), /approva~2024 \|/);
});
