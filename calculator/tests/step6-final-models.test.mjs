// Build .154: the last look at the statistics of the console before it is published. What a student types after a model,
// on made-up data; the numbers are R's.        node --test calculator/tests/step6-final-models.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import * as V from './validation/runner.mjs';
const csv = 'id,g,grp,x,y,b,c\n' + Array.from({ length: 60 }, (_, i) => [i + 1, i % 2, 1 + Math.floor(i / 6), (i * 7) % 13, ((i * 5) % 17) + (i % 2) + (i * 7) % 13 / 2, (i * 7 % 13 + i * 5 % 11) > 11 ? 1 : 0, (i * 3) % 5].join(',')).join('\n') + '\n';
const open = () => V.open(Buffer.from(csv), 'a.csv'), col = (c, v) => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);
const out = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); assert.equal(r.error || '', '', s + ': ' + r.error); return (r.added || []).map(d => V.logText(c, d)).join('\n'); };
const no = async (c, s, re) => { const r = await V.run(c, s); assert.match(r.error || '', re, s); };

test('regress … if keeps its results: ereturn list, e(sample), test and margins in the next line', async () => {
  const c = await open(); await out(c, 'regress y x if g==1'); assert.match(await out(c, 'ereturn list'), /e\(N\) =\s+30/);
  await out(c, 'regress y x if g==1'); await out(c, 'gen s = e(sample)'); assert.equal(col(c, 's').reduce((a, v) => a + v, 0), 30);
  await out(c, 'logit b x if g==1'); assert.match(await out(c, 'ereturn list'), /e\(N\) =\s+30/);
});
test('estat gof after poisson', async () => {
  const c = await open(); await out(c, 'poisson c x'); const t = await out(c, 'estat gof'); assert.match(t, /Deviance goodness-of-fit =\s+78\.81291/); assert.match(t, /Prob > chi2\(58\)/);
});
test('mlogit without baseoutcome() takes the most frequent outcome as its base, in the table and in what follows it', async () => {
  // 200 made-up rows: outcome 1 on 40, 2 on 60, 3 on 100; R: nnet::multinom with outcome 3 as the reference
  const c = await V.open(Buffer.from('m,x,f\n' + Array.from({ length: 200 }, (_, i) => [i % 10 < 2 ? 1 : i % 10 < 5 ? 2 : 3, (i * 7) % 11 + (i % 10 < 5 ? 1 : 0), i % 3 ? 1 : 0].join(',')).join('\n') + '\n'), 'm.csv');
  const t = await out(c, 'mlogit m x i.f'); assert.match(t, /\n3 +\|  \(base outcome\)/); assert.match(t, /\n +1\.f \|/); const b = t.match(/\n1 +\|\n +x \| +(\S+)/)[1];
  const r = await V.run(c, 'lincom [1]x'); assert.match(V.logText(c, r.added.at(-1)), new RegExp('\\| +' + b.replace(/[.]/g, '\\.').slice(0, 6)));
  assert.match(await out(c, 'mlogit m x, baseoutcome(1)'), /\n1 +\|  \(base outcome\)/);
  // the code kept in the log names the base that was used (it always said baseoutcome(1))
  const code = async s => { const r = await V.run(c, s), d = r.added.at(-1); return c.cmdText(d, 'stata') + '\n' + c.cmdText(d, 'r'); }; assert.match(await code('mlogit m x'), /baseoutcome\(3\)[\s\S]*ref = "3"/); assert.match(await code('mlogit m x, base(2) rrr'), /baseoutcome\(2\) rrr/);
});
test('mixed: a random slope on calendar years reaches the maximum, and its variances are those of the same model on years since the first', async () => {
  // made-up panel of 20 persons and 8 years, no random numbers; the two forms are the same model when the covariance is free
  const rows = []; for (let i = 0; i < 20; i++) for (let t = 0; t < 8; t++) rows.push([i + 1, t, 2010 + t, (3 + Math.sin(i * 7.1) * 1.4 + (.2 + .25 * Math.sin(i * 3.3 + 1)) * t + .8 * Math.sin(i * 12.9 + t * 78.2)).toFixed(3)].join(','));
  const c = await V.open(Buffer.from('id,t,year,y\n' + rows.join('\n') + '\n'), 'p.csv'), row = (t, k) => t.split('\n').find(l => l.trim().startsWith(k)).split('|')[1].trim().split(/ +/).map(Number);
  const a = await out(c, 'mixed y t || id: t, covariance(unstructured)'), b = await out(c, 'mixed y year || id: year, covariance(unstructured)');
  assert.equal(a.match(/Log likelihood = (\S+)/)[1], b.match(/Log likelihood = (\S+)/)[1]); row(a, 'var(t)').forEach((v, i) => assert.ok(Math.abs(row(b, 'var(year)')[i] - v) <= 2e-6)); assert.ok(row(b, 'var(_cons)')[0] > 1000);
});
test('predict after arima has the ARMA terms (one step ahead), and residuals are the innovations', async () => {
  // y = 0.6 of the value before + a made-up wave; R: arima(y, order = c(1, 0, 0), method = "ML"), y - residuals(m) from the 2nd row on
  let u = 0; const y = Array.from({ length: 60 }, (_, i) => { u = .6 * u + Math.sin(i * 12.9898) * 1.3; return +(2 + u).toFixed(4); }), c = await V.open(Buffer.from('t,y\n' + y.map((v, i) => (i + 1) + ',' + v).join('\n') + '\n'), 't.csv');
  await out(c, 'tsset t'); const t = await out(c, 'arima y, ar(1)'), n = k => +t.match(new RegExp(k + ' \\| +(-?[\\d.]+)'))[1], b = n('_cons'), r = n('L1\\.');
  await out(c, 'predict xb'); await out(c, 'predict e, resid'); await out(c, 'predict s, xb structural'); await out(c, 'predict d, dynamic(50)'); const X = col(c, 'xb'), E = col(c, 'e'), D = col(c, 'd');
  for (let i = 1; i < 60; i++) { assert.ok(Math.abs(X[i] - (b + r * (y[i - 1] - b))) < 2e-5); assert.ok(Math.abs(E[i] - (y[i] - X[i])) < 1e-6); } assert.ok(Math.abs(X[0] - b) < 1e-6 && col(c, 's').every(v => Math.abs(v - b) < 1e-6));
  assert.ok(Math.abs(D[49] - X[49]) < 1e-6 && Math.abs(D[51] - (b + r * (D[50] - b))) < 2e-5);
});
test('commands after a model answer for that model, not for an older regress', async () => {
  const c = await open(); await out(c, 'regress y x'); await out(c, 'nbreg c x'); await no(c, 'estat vif', /last model is nbreg/); await no(c, 'regress', /last estimates not found/);
  await out(c, 'regress y x'); await no(c, 'regress y x nothere', /variable nothere not found/); assert.match(await out(c, 'regress'), /\n +x \|/);
  // the chosen base makes the console fit it: the VIFs are its own (R: car::vif of lm(y ~ relevel(factor(c), "2") + x))
  await out(c, 'regress y ib2.c x'); const t = await out(c, 'estat vif'); assert.match(t, /^ +c \|\n +0 +\| +\d/m); assert.match(t, /^ +4 +\| +\d/m);
  await out(c, 'svyset _n'); await out(c, 'svy: mean y x'); assert.match(await out(c, 'lincom y - x'), /\(1\) \|/); await no(c, 'estat vif', /last model is mean/);
});
test('predict after pca and factor makes the scores; rotate and predict follow the last one', async () => {
  const rows = Array.from({ length: 50 }, (_, i) => { const f = Math.sin(i * 7.3), g = Math.sin(i * 3.1 + 1); return [f + .5 * Math.sin(i * 12.9), f + .6 * Math.sin(i * 78.2), g + .5 * Math.sin(i * 37.7), g + .4 * Math.sin(i * 5.7 + 2)].map(v => v.toFixed(4)).join(','); });
  const c = await V.open(Buffer.from('a,b,d,e\n' + rows.join('\n') + '\n'), 'q.csv'), sd = v => { const a = col(c, v), m = a.reduce((p, q) => p + q, 0) / a.length; return [m, a.reduce((p, q) => p + (q - m) ** 2, 0) / (a.length - 1)]; };
  const t = await out(c, 'pca a b d e'); assert.match(await out(c, 'predict pc1 pc2'), /2 components skipped/); const ev = [...t.matchAll(/Comp[12] \| +(\S+)/g)].map(m => +m[1]);
  // a score of a correlation matrix has mean 0 and the component's eigenvalue as its variance
  ['pc1', 'pc2'].forEach((v, j) => { const [m, s2] = sd(v); assert.ok(Math.abs(m) < 1e-6 && Math.abs(s2 - ev[j]) < 1e-4); }); await no(c, 'rotate', /after factor/); await no(c, 'test a', /not available after pca/);
  await out(c, 'factor a b d e, ml factors(1)'); assert.match(await out(c, 'predict f1'), /method = regression\)/); await no(c, 'predict g1 g2', /too many variables/);
});
test('mixed, xtreg and mlogit list one unlabelled level as 1.g and an interaction under its variables', async () => {
  const c = await open(); await out(c, 'xtset grp'); await out(c, 'gen m = mod(id, 3)');
  for (const m of ['mixed y i.g##c.x || grp:', 'xtreg y i.g##c.x, fe', 'mlogit m i.g##c.x', 'regress y i.g##c.x']) { const t = await out(c, m); assert.match(t, /\n +1\.g \| /, m); assert.match(t, /\n +g#c\.x \|\n +1  \| /, m); assert.doesNotMatch(t, /1\.g#/, m); }
  await out(c, 'label define yn 0 "No" 1 "Yes"'); await out(c, 'label values g yn'); assert.match(await out(c, 'mlogit m i.g x'), /\n +g \|\n +Yes  \| /);
});
test('a bare regress after estimates restore, a drop or a replace shows the stored results', async () => {
  const c = await open(), a = (await out(c, 'regress y c.x##i.g')).trim(); await out(c, 'estimates store m'); await out(c, 'nbreg c x'); await out(c, 'estimates restore m'); assert.equal((await out(c, 'regress')).trim(), a);
  await out(c, 'drop in 1/10'); assert.equal((await out(c, 'regress')).trim(), a); await out(c, 'logit b x'); const l = (await out(c, 'logit')).trim(); await out(c, 'replace x = x + 1'); assert.equal((await out(c, 'logit')).trim(), l); assert.match(await out(c, 'logit, or'), /Odds ratio/);
});
test('analytic weights are scaled to the rows used; a large sum of squares prints as 1.7147e+09', async () => {
  // the row without y has a weight far above the others: it must not count. R: lm(y ~ x, weights = w * n / sum(w)), summary()$sigma
  const c = await V.open(Buffer.from('y,x,w\n' + Array.from({ length: 12 }, (_, i) => [i === 5 ? '' : 1e5 * ((i * 7) % 5 + i), i, i === 5 ? 90 : 1 + i % 3].join(',')).join('\n') + '\n'), 'w.csv'), t = await out(c, 'regress y x [aw=w]');
  const rows = Array.from({ length: 12 }, (_, i) => [1e5 * ((i * 7) % 5 + i), i, 1 + i % 3]).filter((_, i) => i !== 5), W = rows.reduce((s, r) => s + r[2], 0) / rows.length, sw = rows.reduce((s, r) => s + r[2], 0), mx = rows.reduce((s, r) => s + r[2] * r[1], 0) / sw, my = rows.reduce((s, r) => s + r[2] * r[0], 0) / sw;
  const b = rows.reduce((s, r) => s + r[2] * (r[1] - mx) * (r[0] - my), 0) / rows.reduce((s, r) => s + r[2] * (r[1] - mx) ** 2, 0), rss = rows.reduce((s, r) => s + r[2] / W * (r[0] - my - b * (r[1] - mx)) ** 2, 0);
  assert.ok(Math.abs(+t.match(/Root MSE +=\s+(\S+)/)[1] / Math.sqrt(rss / 9) - 1) < 0.05, 'Root MSE, two digits with an exponent'); assert.match(t, new RegExp('Residual \\| +' + rss.toExponential(4).replace('+', '\\+').replace('.', '\\.') + ' ')); assert.ok(Math.abs(+(await out(c, 'di e(rmse)')).trim() / Math.sqrt(rss / 9) - 1) < 1e-5);
});
test('the code kept for a model is that of the model printed: mixed independent, ologit with robust errors, ib3., if, svy', async () => {
  const c = await open(), code = async s => { const r = await V.run(c, s), d = r.added.at(-1); assert.equal(r.error || '', '', s); return c.cmdText(d, 'stata') + '\n' + c.cmdText(d, 'r'); };
  assert.match(await code('mixed y x || grp: x'), /covariance\(independent\)[\s\S]*\(1 \| grp\) \+ \(0 \+ I\(x \/ k1\) \| grp\)/); assert.match(await code('mixed y x || grp: x, covariance(unstructured)'), /covariance\(unstructured\)[\s\S]*\(1 \+ I\(\(x - k0\) \/ k1\) \| grp\)/);
  for (const s of ['ologit c x, vce(robust)', 'ologit c x, vce(cluster grp)', 'ologit c x']) { const t = (await code(s)).replace(/#.*$/gm, '').replace(/"[^"]*"/g, ''); assert.equal((t.match(/\(/g) || []).length, (t.match(/\)/g) || []).length, s + ': ' + t); }
  assert.match(await code('regress y ib3.c x if g==1'), /factor\(c, c\(3, 0, 1, 2, 4\)\)[\s\S]*subset\(df, g == 1\)/); assert.match(await code('probit b x, vce(cluster grp)'), /S <- rowsum\(u\(x\) \* X, expand\.model\.frame\(m, ~ grp/);
  await V.run(c, 'svyset grp'); assert.match(await code('svy, subpop(g): logit b x'), /svyglm\(b ~ x, design = subset\(des, g != 0\), family = quasibinomial\(\)\)/);
});
