// Build .159: [fw=] in regress, logit, logistic, poisson and ologit; mlogit with weights, robust and clustered errors and svy:. A frequency
// weight is that many rows ([U] 20.24.1), so every table and every command after the model must say what the repeated rows say.
// The numbers of the mlogit tests come from R 4.3 (nnet::multinom with a sandwich by hand, survey::svytotal of the scores; tests/r-code, X-w-5 and X-w-6).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as V from './validation/runner.mjs';
const T = fs.readFileSync(new URL('./stata-cert/data/gm26_pages.csv', import.meta.url), 'utf8').trim().split('\n'), io = T[0].split(',').indexOf('ord');
const big = [T[0], ...T.slice(1).flatMap(r => Array(Number(r.split(',')[io])).fill(r))].join('\n') + '\n', open = t => V.open(Buffer.from(t), 'data.csv');
const run = async (c, s) => { const r = await V.run(c, s); assert.equal(r.error || '', '', s); return r.text; };
const nums = t => String(t).replace(/\[fw=\w+\]/g, '').replace(/·.*$/gm, '').match(/-?\d*\.?\d+(?:e[-+]\d+)?/g).map(Number);
const same = (a, b, s) => { const x = nums(a), y = nums(b); assert.equal(x.length, y.length, s + '\n' + a + '\n' + b); x.forEach((v, i) => assert.ok(Math.abs(v - y[i]) <= 3e-6 * Math.max(1e-3, Math.abs(v)) + 1e-9 || Math.abs(v - y[i]) < 0.0101 && /\.\d\d$/.test(v.toFixed(2)) && Math.abs(v) >= 10, s + ': ' + v + ' and ' + y[i])); };
const pairs = (name, models) => test(name, async () => {
  const w = await open(T.join('\n') + '\n'), r = await open(big);
  for (const [m, ...after] of models) for (const q of [m, ...after]) same(await run(w, q.replace('#', '[fw=ord]')), await run(r, q.replace(/ ?#/, '')), m + ' → ' + q);
});

pairs('regress with frequency weights: the table and the commands after it, as with the repeated rows', [
  ['regress y x1 x2 i.gnum #, beta', 'test x1 x2', 'lincom x1 + x2', 'margins gnum', 'margins, dydx(x1)', 'estat ic', 'estat hettest', 'estat hettest, rhs iid', 'estat hettest x1, fstat', 'estat ovtest', 'estat ovtest, rhs', 'linktest'],
  ['regress y x1 x2 #, vce(robust)', 'test x1 = x2'], ['regress y x1 x2 #, vce(cluster id)', 'test x1'], ['regress y x1 x2 #, vce(hc2)'], ['regress y x1 x2 #, vce(hc3)', 'margins, at(x1=(3 5))'],
  ['regress y x1 x2 #, noconstant'], ['regress y x1 if time < 4 #, level(90)'], ['regress y #']]);
pairs('logit, logistic, poisson and ologit with frequency weights: as with the repeated rows', [
  ['logit bin x1 x2 #', 'margins, dydx(*)', 'estat ic'], ['logit bin x1 x2 #, or vce(robust)', 'test x1'], ['logistic bin x1 i.gnum #, vce(cluster id)', 'testparm i.gnum'],
  ['poisson cnt x1 x2 #, irr', 'estat gof', 'margins, at(x1=(3 5))'], ['poisson cnt x1 #, vce(robust)'], ['poisson cnt x1 #, exposure(dur)'],
  ['ologit gnum x1 x2 #', 'margins, predict(outcome(2))'], ['ologit gnum x1 #, or vce(robust)', 'test x1'], ['ologit gnum x1 #, vce(cluster id)']]);
pairs('mlogit with frequency weights: as with the repeated rows', [
  ['mlogit gnum x1 x2 #', 'test x1', 'test [2]x1 = [3]x1', 'lincom [3]x1 - [2]x1', 'margins, predict(outcome(2))', 'estat ic'], ['mlogit gnum x1 i.bin #, rrr vce(robust)', 'testparm i.bin'], ['mlogit gnum x1 x2 #, vce(cluster id) base(1)'], ['mlogit gnum #']]);

test('after regress with frequency weights: leverage, studentized residuals, Cook’s distance and DFBETA are those of the repeated rows', async () => {
  const w = await open(T.join('\n') + '\n'), r = await open(big);
  for (const c of [w, r]) { await run(c, 'regress y x1 x2' + (c === w ? ' [fw=ord]' : '')); for (const q of ['leverage', 'rstandard', 'rstudent', 'cooksd', 'dfits', 'stdp', 'stdf']) await run(c, 'predict double ' + q.slice(0, 6) + 'v, ' + q); await run(c, 'dfbeta x1'); }
  const L = 'leverav rstandv rstudev cooksdv dfitsv stdpv stdfv _dfbeta_1'; same(await run(w, 'summarize ' + L + ' [fw=ord]'), await run(r, 'summarize ' + L), 'summarize');
  for (const q of ['estat imtest', 'estat szroeter x1']) { await run(w, 'regress y x1 x2 [fw=ord]'); const z = await V.run(w, q); assert.match(z.error || '', /weight/, q); }   // [R] regress postestimation: no weights there
});
test('mlogit, vce(oim) prints what the plain mlogit prints', async () => {
  const c = await open(T.join('\n') + '\n'), lines = t => t.split('\n').filter(l => l.trim()).join('\n'); for (const o of ['', ' rrr', ' base(2)', ' level(90)']) assert.equal(lines(await run(c, 'mlogit gnum x1 i.bin, vce(oim)' + o)), lines(await run(c, 'mlogit gnum x1 i.bin' + (o ? ',' + o : ''))), o);
});
const row = (t, eq, v) => { const L = t.split('\n'), i = L.findIndex(l => l.startsWith(eq + ' ')); return nums(L.slice(i).find(l => new RegExp('^ *' + v + ' \\|').test(l)).split('|')[1]); };
const near = (a, b, tol = 2e-6) => b.forEach((v, i) => assert.ok(Math.abs(a[i] - v) <= tol * Math.max(1, Math.abs(v)), a.join(' ') + ' ≠ ' + b.join(' ')));
test('mlogit: robust, clustered, weighted and survey standard errors', async () => {
  const c = await open(T.join('\n') + '\n'), G = [];
  G.push(['vce(robust)', await run(c, 'mlogit gnum x1 x2, vce(robust) base(1)')], ['vce(cluster id)', await run(c, 'mlogit gnum x1 x2, vce(cluster id) base(1)')], ['pw', await run(c, 'mlogit gnum x1 x2 [pw=w], base(1)')], ['iw', await run(c, 'mlogit gnum x1 x2 [iw=w], base(1)')], ['opg', await run(c, 'mlogit gnum x1 x2, vce(opg) base(1)')]);
  await run(c, 'svyset psu [pw=w], strata(strata)'); G.push(['svy', await run(c, 'svy: mlogit gnum x1 x2, base(1)')]);
  const R = { 'vce(robust)': [[-0.071015026, 0.10319557], [0.051362945, 0.17417783]], 'vce(cluster id)': [[-0.071015026, 0.1066844], [0.051362945, 0.13598304]], opg: [[-0.071015026, 0.10229089], [0.051362945, 0.16211674]], pw: [[-0.024716903, 0.1088298], [-0.027003135, 0.18573352]], iw: [[-0.024716903, 0.080786437], [-0.027003135, 0.14113559]], svy: [[-0.024716903, 0.112251], [-0.027003135, 0.16455079]] }; for (const [k, t] of G) { near(row(t, '2', 'x1').slice(0, 2), R[k][0]); near(row(t, '3', 'x2').slice(0, 2), R[k][1]); }
  assert.match(G[1][1], /\(Std\. err\. adjusted for 30 clusters in id\)/); assert.match(G[0][1], /Wald chi2\(4\)/); assert.match(G[5][1], /F\(4, 23\) +=/); assert.match(await run(c, 'test x1'), /Adjusted Wald test[\s\S]*F\( +2, +25\)/);
});
test('mlogit: what Stata refuses, and the notes', async () => {
  const c = await open(T.join('\n') + '\n'), no = async (s, re) => assert.match((await V.run(c, s)).error || '', re, s);
  await no('mlogit gnum x1 [aw=w]', /aweights not allowed/); await no('mlogit gnum x1, base(9) vce(robust)', /baseoutcome\(\) not found/); await no('mlogit gnum x1, vce(cluster id time)', /one cluster variable/); await no('regress y x1 [fw=w]', /may not use noninteger frequency weights/);
  assert.match(await run(c, 'mlogit gnum [fw=ord], base(2)'), /LR chi2\(0\) +=   0\.00[\s\S]*Pseudo R2 +=  ?0\.0000/); const t = await run(c, 'mlogit gnum x1 x2 [pw=w]'); assert.match(t, /\n2 +\|  \(base outcome\)[\s\S]*sum of weights;\n the one with the most rows is 1:  baseoutcome\(1\)\)/); assert.ok(t.split('\n').every(l => l.length < 80)); await run(c, 'mlogit gnum x1 x2 [pw=w], base(1)');
  assert.match(await run(c, 'mlogit, rrr'), /RRR +std\. err\.[\s\S]*Note: _cons estimates baseline relative risk for each outcome\./);
});
test('the replay of logit and poisson shows coefficients again, that of logistic odds ratios', async () => {
  const c = await open(T.join('\n') + '\n'); await run(c, 'logit bin x1 [fw=ord], or'); assert.match(await run(c, 'logit'), /Coefficient/); assert.match(await run(c, 'logit, or'), /Odds ratio/);
  await run(c, 'poisson cnt x1 [fw=ord], irr'); assert.match(await run(c, 'poisson'), /Coefficient/); await run(c, 'logistic bin x1 [fw=ord]'); assert.match(await run(c, 'logistic'), /Odds ratio/);
});
test('the coefficients of the page’s model come in the order typed, and estat vif counts the interactions', async () => {
  const c = await open(T.join('\n') + '\n'); await run(c, 'regress y c.x1##c.x2 i.gnum');
  const v = await run(c, 'estat vif'); assert.match(v, /c\.x1#c\.x2 \| +9\.11 +0\.109751/); assert.match(v, /x2 \| +8\.32 +0\.120152/); assert.match(v, /^ +gnum \|\n +2 +\| +1\.36 +0\.736184/m);   // R: diag(solve(cor(model.matrix(m)[, -1])))
  await run(c, 'estimates store A'); const t = await run(c, 'estimates table A'); assert.ok(t.indexOf('c.x1#c.x2') < t.indexOf('gnum'), t); assert.match(await run(c, 'dfbeta'), /_dfbeta_3: DFBETA c\.x1#c\.x2/);
});
