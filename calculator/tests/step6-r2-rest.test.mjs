// Build .154, the second round on time series, graphs' numbers and resampling. The expected values are those Stata 19 printed
// for the check pack, part 5 (the case is named in each test), unless the test names the manual.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as V from './validation/runner.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), CASES = JSON.parse(fs.readFileSync(path.join(HERE, 'stata-cert/part5-cases.json'), 'utf8'));
const web = async f => { const b = await V.dataset('https://www.stata-press.com/data/r19/' + f); return b ? V.open(b, f) : null; }, csv = t => V.open(Buffer.from(t), 'data.csv');
const data = id => { const q = CASES.find(c => c.id === id); return csv(q.csv); };
const go = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); return { error: r.error || '', notes: String(r.notes || ''), text: (r.added || []).map(d => V.logText(c, d)).join('\n') }; };
const out = async (c, s) => { const r = await go(c, s); if (r.error) throw new Error(s + ' → ' + r.error); return r.text; }, no = async (c, s, re) => assert.match((await go(c, s)).error, re, s);
const lines = (t, L) => assert.deepEqual(t.split('\n').map(l => l.replace(/\s+$/, '')).filter(Boolean), L), near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, a + ' ' + b);
const has = (t, ...L) => { const q = t.replace(/ +/g, ' '); for (const l of L) assert.ok(q.includes(l.replace(/ +/g, ' ')), 'missing: ' + l + '\n' + t); };
const col = (c, v) => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);

test('tsset w, yearly on the numbers 1 to 8 (S5-ts-units): years below 100 print as they are', async () => {
  const c = await csv('w\n1\n2\n3\n4\n5\n6\n7\n8\n'); await out(c, 'tsset w, halfyearly');
  lines(await out(c, 'tsset w, yearly'), ['warning: Variable w had been formatted %th (a halfyearly period), and you', '         asked for a yearly period. Are you sure that is what you want? Format', '         has been changed. w is now formatted %ty.', 'Time variable: w, 1 to 8', '        Delta: 1 year']);
});
test('list: operators stand on a line of their own, with every option of list (S5-ts-ops)', async () => {
  const c = await data('S5-ts-ops'); await out(c, 'tsset yr');
  assert.deepEqual((await out(c, 'list yr y L.y D.y')).split('\n').slice(0, 11), ['     +-------------------------+', '     |                L.     D.|', '     |   yr     y     y      y |', '     |-------------------------|', '  1. | 2001   2.1     .      . |', '  2. | 2002   2.5   2.1     .4 |', '  3. | 2003   3.7   2.5    1.2 |', '  4. | 2004   3.1   3.7    -.6 |', '  5. | 2006   4.4     .      . |', '     |-------------------------|', '  6. | 2007   4.9   4.4     .5 |']);
  has(await out(c, 'list yr L.y if yr > 2010, noobs sum'), '| 2013 6.1 |', '|-', '12.1 |'); await out(c, 'list yr L(1/2).y, clean separator(3)'); await no(c, 'list L.nope', /variable nope not found/); assert.ok(!c.ctList, 'one list only');
  await out(c, 'sort y'); await no(c, 'list yr L.y', /not sorted/);
});
test('clock() and date(): a mask that does not fit the text gives missing values (S5-ts-clock)', async () => {
  const c = await csv('a,b\n2021-03-01 08,2021-03-01 08:00:00\n2021-03-01 09,2021-03-01 09:00:00\n');
  has(await out(c, 'generate double t = clock(a, "YMDhms")'), '(2 missing values generated)'); await out(c, 'format t %tc'); lines(await out(c, 'tsset t, delta(1 hour)'), ['Time variable: t, . to .', '        Delta: 1 hour']);
  has(await out(c, 'generate double u = clock(b, "DMYhms")'), '(2 missing values generated)'); assert.equal((await out(c, 'generate double v = clock(b, "YMDhms")')).trim(), ''); assert.equal(col(c, 'v')[0], 1930204800000);
});
test('collapse: by() variables in the order of the data, formats kept (S5-ts-chart-time, S5-ts-chart-answers, S5-dat-14)', async () => {
  const c = await csv('region,m,y\nNorth,1,1\nNorth,1,0\nNorth,1,0\nSouth,1,1\nSouth,1,0\nSouth,1,0\nSouth,1,0\nSouth,1,0\nSouth,1,0\nSouth,1,0\n'); await out(c, 'collapse (mean) y (count) n=y, by(m region)');
  assert.deepEqual(c._raw.names, ['region', 'm', 'y', 'n']); has(await out(c, 'list'), '| North 1 .333333 3 |', '| South 1 .142857 7 |');
});
test('names are shortened as Stata does: the number at the end is kept, and list tells names apart (S5-ts-codes, S5-pow-cluster)', async () => {
  const c = await csv('id,_clus_1_id,_clus_1_ord,_clus_1_hgt,a_variable_name_longer_than_12\n1,4,1,1.234567,999\n'); assert.deepEqual([c.abbr('a_variable_name_longer_than_12', 12), c.abbr('gdp_per_capita_total', 13), c.abbr('displacement', 8)], ['a_variabl~12', 'gdp_per_cap~l', 'displa~t']);
  has(await out(c, 'list id _clus_1_id _clus_1_ord _clus_1_hgt'), '| id _clus~id _clus~rd _clus_1~t |'.replace('_clus_1~t', c.abbr('_clus_1_hgt', 8))); has(await out(c, 'mvdecode a_variable_name_longer_than_12, mv(999)'), 'a_variabl~12: 1 missing value generated');
});
test('twoway__histogram_gen: heights, midpoints and r() of the auto data (S5-pow-hist)', async t => {
  const c = await web('auto.dta'); if (!c) return t.skip('no dataset');
  assert.equal((await out(c, 'twoway__histogram_gen mpg, width(5) start(10) frequency generate(h x)')).trim(), ''); assert.deepEqual([col(c, 'h').slice(0, 7), col(c, 'x').slice(0, 7)], [[8, 27, 20, 12, 4, 2, 1], [12.5, 17.5, 22.5, 27.5, 32.5, 37.5, 42.5]]); assert.ok(Number.isNaN(col(c, 'h')[7]));
  assert.deepEqual(['n_x', 'N', 'bin', 'width', 'start', 'min', 'max', 'area'].map(k => c._cpR[k]), [8, 74, 7, 5, 10, 10, 45, 370]);
  lines(await out(c, 'twoway__histogram_gen mpg, generate(h2 x2) display'), ['(bin=8, start=12, width=3.625)']); has(await out(c, 'list h2 x2 if !missing(h2)'), '1. | .0372787 13.8125 |', '4. | .055918 24.6875 |', '8. | .0037279 39.1875 |');
  await no(c, 'twoway__histogram_gen mpg, generate(h2 x9)', /variable h2 already defined/); await no(c, 'twoway__histogram_gen mpg, generate(q)', /too few/);
});
test('bars whose edges are not exact in binary (S5-pow-histdec): the same counts in the console and in the chart', async () => {
  const c = await data('S5-pow-histdec'); await out(c, 'twoway__histogram_gen x, width(0.1) start(0) frequency generate(h x1)'); assert.deepEqual(col(c, 'h').slice(0, 9), [1, 3, 1, 3, 1, 1, 1, 1, 2]); has(await out(c, 'list h x1 if !missing(h)'), '1. | 1 .15000001 |', '3. | 1 .44999999 |', '9. | 2 1.15 |');
  await out(c, 'twoway__histogram_gen x, width(0.3) start(0) frequency generate(h3 x3)'); assert.deepEqual(col(c, 'h3').slice(0, 4), [2, 4, 4, 4]);
  const E = c._E, d = E.descNum(Float64Array.from(col(c, 'x')), null); assert.deepEqual(E.cbHistBins(d, 0, { width: 0.1, start: 0 }).map(b => b.c), [0, 1, 3, 0, 1, 3, 1, 0, 1, 1, 1, 2]);
});
test('histogram: the line under the command and its errors (S5-pow-hist)', async t => {
  const c = await web('auto.dta'); if (!c) return t.skip('no dataset');
  for (const [s, w] of [['histogram mpg', '(bin=8, start=12, width=3.625)'], ['histogram price, bins(7) percent', '(bin=7, start=3291, width=1802.1429)'], ['histogram gear_ratio, width(0.25) start(2) normal', '(bin=8, start=2, width=.25)'], ['histogram rep78, discrete fraction', '(start=1, width=1)']]) { const r = await go(c, s); assert.equal(r.error, ''); assert.ok((r.notes + r.text).includes(w), s + ': ' + r.notes); }
  await no(c, 'histogram mpg, bin(5) width(2)', /^(error: )?options bins\(\) and width\(\) may not be combined$/); await no(c, 'histogram mpg, start(20)', /option start\(\) may not be larger than minimum of mpg/); await no(c, 'histogram make', /string variables not allowed in varlist;\nmake is a string variable/);
});
test('kdensity, generate(): points and density, n(), kernel(), bwidth() and at() (S5-pow-smooth)', async t => {
  const c = await web('auto.dta'); if (!c) return t.skip('no dataset');
  await out(c, 'kdensity weight, generate(kx kd) nograph'); near(c._cpR.bwidth, 295.7504150380606802, 1e-10); has(await out(c, 'list kx kd in 1/3'), '1. | 1464.2496 .00007997 |', '3. | 1614.1068 .00015874 |'); has(await out(c, 'list kx kd in 48/51'), '50. | 5135.7504 .00002153 |', '51. | . . |');
  await out(c, 'kdensity weight, generate(gx gd) n(10) kernel(gaussian) bwidth(200) nograph'); has(await out(c, 'list gx gd in 1/10'), '1. | 1560 .00007222 |', '3. | 2333.3333 .0003681 |', '6. | 3493.3333 .000491 |', '10. | 5040 .00002392 |');
  // at(): the density at a variable's values equals the one at the same points made by the command itself
  await out(c, 'kdensity weight, generate(d2) at(kx) bwidth(295.7504150380607) nograph'); const a = col(c, 'kd'), b = col(c, 'd2'); for (let i = 0; i < 50; i++) near(a[i], b[i], 1e-12); assert.ok(Number.isNaN(b[60]));
  await no(c, 'kdensity weight, generate(z) nograph', /too few/); await no(c, 'kdensity weight, generate(kx k9) nograph', /variable kx already defined/);
});
test('lowess, generate(): Stata\'s smooth in each row, only where it was used (S5-pow-smooth)', async t => {
  const c = await web('auto.dta'); if (!c) return t.skip('no dataset');
  await out(c, 'lowess mpg weight, generate(low1) nograph'); await out(c, 'lowess mpg weight, generate(low2) bwidth(0.3) nograph'); await out(c, 'lowess mpg weight, generate(low3) mean noweight nograph');
  has(await out(c, 'list mpg weight low1 low2 low3 in 1/8'), '1. | 22 2,930 20.980941 20.689936 21.728814 |', '5. | 15 4,080 16.035768 16.153591 17.371429 |', '8. | 20 3,280 19.164087 19.613833 19.711864 |');
  await out(c, 'lowess mpg weight if foreign, generate(lf) nograph'); assert.equal(col(c, 'lf').filter(Number.isFinite).length, 22);
  // adjust: the mean of the smooth is the mean of y; logit: its log odds ([R] lowess, Options)
  await out(c, 'lowess foreign weight, generate(ad) adjust nograph'); near(col(c, 'ad').reduce((s, x) => s + x, 0) / 74, 22 / 74, 1e-12); await out(c, 'lowess foreign weight, generate(p) nograph'); await out(c, 'lowess foreign weight, generate(lo) logit nograph'); const p = col(c, 'p')[0]; near(col(c, 'lo')[0], Math.log(p / (1 - p)), 1e-12);
});
test('ac and pac, generate(): lag 1 in the first row (S5-pow-acpac)', async t => {
  const c = await web('air2.dta'); if (!c) return t.skip('no dataset'); await out(c, 'tsset t'); for (const s of ['ac air, lags(12) generate(a1) nograph', 'pac air, lags(12) generate(p1) nograph', 'pac air, lags(12) yw generate(p2)']) assert.equal((await go(c, s)).error, '', s);
  has(await out(c, 'list a1 p1 p2 in 1/13'), '1. | .94804734 .95893198 .94804734 |', '9. | .67094833 .56860841 .23248854 |', '12. | .76039504 .61268285 -.1354311 |', '13. | . . . |'); await no(c, 'ac air, nograph', /nograph requires option generate/);
});
test('cluster kmeans: the group variable is made, named by generate() or by the analysis (S5-pow-cluster)', async () => {
  const c = await data('S5-pow-cluster'); assert.ok(!/cluster name/.test(await out(c, 'cluster kmeans a b, k(3) start(firstk) name(km)'))); assert.deepEqual(col(c, 'km').map(x => Number.isFinite(x) ? x : '.'), [2, 3, 3, 2, 1, 3, 2, 1, '.']);
  assert.match(await out(c, 'cluster kmeans a b, k(3) start(random(1729)) generate(g2)'), /^cluster name: _clus_1$/m); assert.equal(new Set(col(c, 'g2').filter(Number.isFinite)).size, 3); await no(c, 'cluster kmeans a b', /option k\(\) required/);
});
test('permute: the table is 79 columns wide, a blank row between statistics, no limits when SE is 0 (S5-pow-permfix)', async () => {
  const c = await data('S5-pow-permfix'), L = (await out(c, 'permute g diff=(r(mu_1)-r(mu_2)) a_long_statistic=r(t), reps(100) rseed(1) nowarning: ttest y, by(g)')).split('\n');
  for (const l of ['Monte Carlo permutation results                    Number of observations =  24', 'Permutation variable: g                            Number of permutations = 100', 'a_long_stat~c: r(t)', '-'.repeat(79), '           T |    T(obs)       Test       c       n      p  SE(p)   [95% CI(p)]', '        diff |     -1000      lower       0     100  .0000  .0000  .0000  .0362', '             |                upper     100     100 1.0000  .0000  .9638 1.0000', '             |            two-sided                  .0000  .0000      .      .', '             |', 'a_long_sta~c | -679.3662      lower       0     100  .0000  .0000  .0000  .0362']) assert.ok(L.includes(l), l + '\n' + L.join('\n'));
});
test('estat bootstrap: the columns of the limits (S5-pow-boot); power, log is refused in words', async () => {
  const c = await csv('y\n' + Array.from({ length: 40 }, (_, i) => 10 + (i * 7) % 13).join('\n') + '\n'); await out(c, 'bootstrap r(mean), reps(50) rseed(1) nodots: summarize y'); const L = (await out(c, 'estat bootstrap, all')).split('\n');
  const w = L.filter(l => /\((N|P|BC)\)$/.test(l)); assert.equal(w.length, 3); for (const l of w) { assert.equal(l.length, 78); assert.match(l.slice(49, 61), /^ +\S+$/); assert.match(l.slice(61, 72), /^ +\S+$/); }
  await no(c, 'power onemean 0 0.5, log', /option log \(the iteration log\) is not available here/);
});
