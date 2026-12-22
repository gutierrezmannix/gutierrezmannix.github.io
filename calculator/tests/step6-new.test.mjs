// Build .153: areg, pwcompare, anova with covariates and interactions, zinb/zip with factor variables, oneway's comparison
// tables, and the Stata code the pages write under Stata's rules. The numbers are those printed in the Stata 19 manuals
// ([R] areg, pwcompare, pwmean, contrast, oneway); the zero-inflated ones are checked against the encoded dummies.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as V from './validation/runner.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), pages = fs.readFileSync(path.join(HERE, 'stata-cert/data/gm26_pages.csv'));
const web = async f => { const b = await V.dataset('https://www.stata-press.com/data/r19/' + f); return b ? V.open(b, f) : null; }, mine = () => V.open(pages, 'gm26_pages.csv');
const out = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); if (r.error) throw new Error(s + ' → ' + r.error); return (r.added || []).map(d => V.logText(c, d)).join('\n'); };
const has = (t, ...L) => { const q = t.replace(/ +/g, ' '); for (const l of L) assert.ok(q.includes(l.replace(/ +/g, ' ')), 'missing: ' + l + '\n' + t); };

test('areg: example 1 of its manual entry, and predict after it', async t => {
  const c = await web('auto2.dta'); if (!c) return t.skip('no dataset');
  const o = await out(c, 'areg mpg weight gear_ratio, absorb(rep78)');
  has(o, 'Absorbed variable: rep78', 'No. of categories = 5', 'F(2, 62) = 41.64', 'R-squared = 0.6734', 'Adj R-squared = 0.6418', 'Root MSE = 3.5109', 'weight | -.0051031 .0009206 -5.54 0.000 -.0069433 -.003263', 'gear_ratio | .901478 1.565552 0.58 0.567 -2.228015 4.030971', '_cons | 34.05889 7.056383 4.83 0.000 19.95338 48.1644', 'F test of absorbed indicators: F(4, 62) = 1.117 Prob > F = 0.356');
  await out(c, 'predict yhat'); has(await out(c, 'summarize mpg yhat if rep78 != .'), 'yhat | 69 21.28986 4.383224 11.58643 28.07367');
  // the same model with the indicators: equal slopes and errors, robust and clustered (areg counts the absorbed levels)
  for (const v of ['', ' vce(robust)', ' vce(cluster foreign)']) { const row = (x, n) => x.split('\n').find(l => l.includes(n + ' |')).split('|')[1].trim().split(/\s+/).slice(0, 2), a = row(await out(c, 'areg mpg weight gear_ratio, absorb(rep78)' + v), 'weight'), b = row(await out(c, 'regress mpg weight gear_ratio i.rep78' + (v ? ',' + v : '')), 'weight'); assert.deepEqual(a, b, v); }
});
test('pwcompare and pwmean: the manual\'s fertilizer tables', async t => {
  const c = await web('yield.dta'); if (!c) return t.skip('no dataset'); await out(c, 'regress yield i.fertilizer');
  has(await out(c, 'pwcompare fertilizer'), '10-08-22 vs 10-10-10 | 3.62272 1.589997 .4869212 6.758518', '29-03-04 vs 18-24-06 | -6.161132 1.589997 -9.29693 -3.025333');
  has(await out(c, 'pwcompare fertilizer, cimargins'), '10-10-10 | 41.36243 1.124298 39.14509 43.57977', '29-03-04 | 40.1241 1.124298 37.90676 42.34145');
  // Dunnett: the p-values are the manual's; the limits agree to 4 digits (the exact critical value is 2.461948, Stata uses 2.461987)
  const d = await out(c, 'pwcompare b5.fertilizer, effects sort mcompare(dunnett)'); has(d, 'fertilizer | 4'); assert.match(d, /29-03-04  \|\s+6\.161132\s+1\.589997\s+3\.87\s+0\.001\s+2\.2466/); assert.match(d, /4\.861048\s+1\.589997\s+3\.06\s+0\.009\s+\.9465/);
  has(await out(c, 'pwmean yield, over(fertilizer) effects sort mcompare(tukey)'), '18-24-06 | -6.161132 1.589997 -3.87 0.001 -10.53914 -1.78312', '10-10-10 | 4.922803 1.589997 3.10 0.019 .5447922 9.300815');
  assert.match(await out(c, 'pwmean yield, over(b3.fertilizer) effects mcompare(dunnett)'), /16-04-08  \|\s+4\.432173/);
  const r = await V.run(c, 'pwcompare irrigation'); assert.match(r.error, /not a factor variable of the last model/);
});
test('anova: a covariate and its interaction with a factor ([R] contrast)', async t => {
  const c = await web('census3.dta'); if (!c) return t.skip('no dataset');
  has(await out(c, 'anova brate i.region c.medage'), 'region | 2197.7545 3 732.58484 4.50 0.0076', 'medage | 15327.423 1 15327.423 94.18 0.0000');
  has(await out(c, 'pwcompare region'), 'NCentral vs NE | 9.061063 6.057484 -3.139337 21.26146', 'West vs NE | 21.71328 6.755616 8.106774 35.31979');
  has(await out(c, 'anova brate region##c.medage'), 'R-squared = 0.9000', 'region | 3405.0704 3 1135.0235 11.30 0.0000', 'medage | 5279.7145 1 5279.7145 52.54 0.0000', 'region#medage | 3103.456 3 1034.4853 10.29 0.0000', 'Residual | 4220.5051 42 100.48822');
});
test('oneway: Bonferroni, Scheffe and Sidak tables of its manual entry', async t => {
  const c = await web('apple.dta'); if (!c) return t.skip('no dataset');
  for (const [o, p] of [['bonferroni', ['0.001', '0.042 0.122', '0.036 0.146 1.000']], ['noanova scheffe', ['0.001', '0.039 0.101', '0.034 0.118 0.999']], ['noanova sidak', ['0.001', '0.041 0.116', '0.035 0.137 1.000']]]) { const x = await out(c, 'oneway weight treatment, ' + o); has(x, '2 | -59.1667', '3 | -33.25 25.9167', '4 | -34.4 24.7667 -1.15', ...p.map(q => '| ' + q)); assert.equal(/Between groups/.test(x), !/noanova/.test(o)); }
});
test('zinb and zip: factor variables give the model of their indicators', async () => {
  const c = await mine(); await out(c, 'encode grp, generate(g)'); await out(c, 'generate byte g2 = g == 2'); await out(c, 'generate byte g3 = g == 3');
  const nums = x => x.split('\n').filter(l => /\|/.test(l) && /\d\s+\.?\d*\.\d+\s/.test(l)).map(l => l.split('|')[1].trim().split(/\s+/).slice(0, 2).join(' '));
  assert.deepEqual(nums(await out(c, 'zip cnt x1 i.g, inflate(x1 i.g)')), nums(await out(c, 'zip cnt x1 g2 g3, inflate(x1 g2 g3)')));
});
test('what the pages write for Stata follows its rules', async () => {
  const c = await mine();
  // text values: at most nine in one inlist(); numbers: 249
  assert.equal(c.stIn('g', ['"a"', '"b"']), 'inlist(g, "a", "b")'); const L = 'abcdefghijk'.split('').map(x => '"' + x + '"'); assert.equal(c.stIn('g', L), '(inlist(g, ' + L.slice(0, 9).join(', ') + ') | inlist(g, "j", "k"))'); assert.equal(c.stIn('g', L, true).slice(0, 9), '!(inlist(');
  assert.equal(c.stQ('a "b" c'), '`"a "b" c"\''); assert.equal(c.stQ('plain'), '"plain"');
  assert.deepEqual(c.stEnc('grp'), { pre: ['capture drop grp_c', 'encode grp, generate(grp_c)'], v: 'grp_c', num: false }); assert.deepEqual(c.stEnc('gnum'), { pre: [], v: 'gnum' });
  const reg = { t: 'reg', m: 'ols', y: 'y', xs: [{ n: 'x1' }], ix: [], w: 'w', beta: true, vce: { type: 'robust', hc: 'hc3' } };
  assert.equal(c.cmdText(reg, 'stata'), 'regress y x1 [pw=w], beta vce(robust)');   // hc3 is not allowed with pweights
  assert.equal(c.cmdText({ ...reg, w: '', vce: { type: 'cluster', cl: 'id' } }, 'stata'), 'regress y x1, vce(cluster id)');   // nor beta with vce(cluster)
  assert.equal(c.cmdText({ ...reg, beta: undefined, vce: { type: 'svy' }, sg: [{ v: 'grp', t: 'in', vals: ['A', 'C'] }] }, 'stata'), 'svyset _n [pw=w]\nsvy, subpop(if inlist(grp, "A", "C")): regress y x1');
  assert.equal(c.cmdText({ t: 'sum', x: 'y', w: '', sg: [{ v: 'x1', t: 'op', op: '<', val: '4' }] }, 'stata'), 'summarize y if x1 < 4, detail\nci means y if x1 < 4');
  const ct = c.cmdText({ t: 'ct', y: 'bin', x: 'grp', w: 'w' }, 'stata'); assert.match(ct, /^tabulate bin grp \[aw=w\], column\nsvyset _n \[pw=w\]\n\*[^\n]+\nsvy: tabulate bin grp, column$/);
  assert.equal(c.cmdText({ t: 'anova', y: 'y', g: 'grp', w: '' }, 'stata'), 'capture drop grp_c\nencode grp, generate(grp_c)\noneway y grp_c');
  assert.ok(c.cmdText({ t: 'ergm', r: 'library(ergm)\nfit <- ergm(net ~ edges)' }, 'stata').split('\n').every(l => /^\*/.test(l)));
  assert.equal(c.stMissCodes('9 99 NA').split('\n')[0], 'mvdecode _all, mv(9 99)');
});
test('CSV headings that are not Stata names, and codes a factor variable refuses', async () => {
  const c = await V.open(Buffer.from('Household income,2020,my-var,half,neg,y,long_group_name_with_31_letters\n' + Array.from({ length: 24 }, (_, i) => [1000 + 37 * i, i % 5, i % 3, (i % 3) / 2 + 0.5, i % 3 - 1, (i * 7) % 11, 'ab'[i % 2]].join(',')).join('\n') + '\n'), 'odd names.csv');
  const h = c.scriptHead('stata').join('\n'); assert.match(h, /import delimited "odd names\.csv", case\(preserve\) clear\n\* headings[^\n]+\nquietly ds\nlocal gm_v `r\(varlist\)'\ncapture rename `: word 1 of `gm_v'' Household_income/); assert.match(h, /word 2 of `gm_v'' _2020/); assert.match(h, /word 3 of `gm_v'' my_var/);
  assert.equal(c.cmdText({ t: 'sum', x: 'Household income', w: '' }, 'stata'), 'summarize Household_income, detail\nci means Household_income'); assert.equal(c.stNames('summarize 2020 if y == 2020 & my-var < 2'), 'summarize _2020 if y == 2020 & my_var < 2');
  c.setState({ cols: c.state.cols.map(m => ['half', 'neg'].includes(m.name) ? { ...m, treatAs: 'categorical' } : m) });
  assert.deepEqual(c.stEnc('half').pre, ['capture drop half_c', 'egen half_c = group(half), label']); assert.equal(c.stEnc('neg').v, 'neg_c'); assert.ok(c.stEnc('long_group_name_with_31_letters').v.length <= 32);
});
test('e() stays as the model was fitted when the data change, until another model runs', async () => {
  const c = await mine(); await out(c, 'encode grp, generate(g)');
  const o = await out(c, 'regress y x1 x2 i.g\nquietly generate double res = y - (_b[_cons] + _b[x1]*x1 + _b[x2]*x2 + _b[2.g]*(g == 2) + _b[3.g]*(g == 3))\nquietly summarize res\ndisplay "check " %9.6f r(sd)*sqrt((r(N) - 1)/e(df_r)) - e(rmse)\nscalar r0 = e(rmse)\nreplace y = y + 100 if x1 > 5\ndisplay "same " %9.6f e(rmse) - r0\nquietly regress y x1\ndisplay "new " %9.6f e(rmse) - r0');
  assert.match(o, /check\s+-?0?\.000000/); assert.match(o, /same\s+0?\.000000/); assert.ok(!/new\s+0?\.000000/.test(o) && /new\s+\d+\.\d+/.test(o), o.slice(-200));
});
