// Build .154, second round: collapse, duplicates, ereturn list, fvset, display and the do-file rules. The expected values are
// those Stata 19 printed for the check pack, part 5 (the case is named; its data are in tests/stata-cert/part5-cases.json),
// unless the test names the manual or R.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as V from './validation/runner.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), CASES = JSON.parse(fs.readFileSync(path.join(HERE, 'stata-cert/part5-cases.json'), 'utf8'));
const web = async f => { const b = await V.dataset('https://www.stata-press.com/data/r19/' + f); return b ? V.open(b, f) : null; }, mine = () => V.open(fs.readFileSync(path.join(HERE, 'stata-cert/data/gm26_pages.csv')), 'gm26_pages.csv');
const data = id => { const q = CASES.find(c => c.id === id); return V.open(q.csv ? Buffer.from(q.csv) : fs.readFileSync(path.join(HERE, 'stata-cert/data', q.data)), 'data.csv'); };
const go = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); return { error: r.error || '', text: (r.added || []).map(d => V.logText(c, d)).join('\n') }; };
const out = async (c, s) => { const r = await go(c, s); if (r.error) throw new Error(s + ' → ' + r.error); return r.text; }, no = async (c, s, re) => assert.match((await go(c, s)).error, re, s);
const has = (t, ...L) => { for (const l of L) assert.ok(t.includes(l), 'missing:\n' + l + '\n--- in\n' + t); };

test('collapse: by() variables in the order of the data, results in the format of their variable (S5-dat-14)', async t => {
  const c = await web('auto.dta'); if (!c) return t.skip('no dataset');
  await out(c, 'preserve'); await out(c, 'collapse (sum) price (percent) pc=price (semean) se=mpg (first) make (lastnm) tr=trunk, by(foreign rep78)');
  assert.deepEqual(c._raw.names, ['rep78', 'foreign', 'price', 'pc', 'se', 'make', 'tr']);
  has(await out(c, 'list in 1/2'), '     | rep78    foreign    price        pc        se   make            tr |\n', '  1. |     1   Domestic    9,129    2.7027         3   Olds Starfire    7 |\n');
  const d = await out(c, 'describe'); assert.match(d, /^Contains data\n/); assert.doesNotMatch(d, /auto\.dta|2024/); has(d, 'Sorted by: foreign  rep78');
  await out(c, 'restore'); has(await out(c, 'describe, short'), 'Contains data from auto.dta');
  // the mean of a byte keeps its %8.0g
  await out(c, 'collapse (mean) rep78, by(foreign)'); has(await out(c, 'list'), '  1. | Domestic   3.02083 |\n', '  2. |  Foreign   4.28571 |\n');
});
test('duplicates list and examples print as list does (S5-dat-13)', async () => {
  const c = await data('S5-dat-13');
  has(await out(c, 'duplicates list x y'), 'Duplicates in terms of x y\n\n  +---------------------+\n  | Group   Obs   x   y |\n  |---------------------|\n  |     1     1   2   3 |\n  |     1     3   2   3 |\n  |     1     4   2   3 |\n  |     1     6   2   3 |\n  |     2     5   .   1 |\n  |---------------------|\n  |     2     7   .   1 |\n  +---------------------+');
  has(await out(c, 'duplicates examples'), '  | Group   #   e.g. obs   id   x   y   name |\n  |------------------------------------------|\n  |     1   3          1    1   2   3    Ann |\n  |     2   2          5    4   .   1    Dee |\n');
  has(await out(c, 'duplicates list x y, sepby(x) clean'), '1     1   2   3'); await no(c, 'duplicates list x y, bogus', /option bogus not allowed/); assert.equal(c._cpR.N, 8);
});
test('ereturn list after regress and anova: names and order (S5-dat-27, S5-mod-ereturn, S5-mod-anova)', async () => {
  const c = await mine(), names = t => [...t.matchAll(/^ +e\((\w+)\)/gm)].map(m => m[1]).join(' ');
  await out(c, 'regress y x1 x2'); let t = await out(c, 'ereturn list');
  assert.equal(names(t), 'N sum_w df_m df_r F r2 rmse mss rss r2_a ll ll_0 rank cmdline title marginsok vce depvar cmd properties predict model estat_cmd b V beta sample');
  has(t, '         e(marginsok) : "XB default"\n', '          e(estat_cmd) : "regress_estat"\n', '               e(beta) :  1 x 2\n', '\nfunctions:\n             e(sample)');
  await out(c, 'regress y x1 x2, vce(cluster id)'); t = await out(c, 'ereturn list');
  assert.equal(names(t), 'N_clust N sum_w df_m df_r F r2 rmse mss rss r2_a ll ll_0 rank cmdline title marginsok vce depvar cmd properties predict model estat_cmd vcetype clustvar b V V_modelbased sample');
  assert.match(t, /e\(F\) =  126\.55521015/); assert.equal(await out(c, 'display e(clustvar) " " e(vcetype) " " e(sum_w)'), 'id Robust 150');
  await out(c, 'anova y gnum c.x1'); t = await out(c, 'ereturn list');
  assert.equal(names(t), 'N sum_w df_m df_r F r2 rmse mss rss r2_a ll ll_0 rank ss_1 df_1 F_1 ss_2 df_2 F_2 cmdline depvar cmd varnames estat_cmd term_2 term_1 sstype properties predict model b V beta sample');
  has(t, '           e(varnames) : "gnum x1"\n', '               e(beta) :  1 x 4\n');
});
test('fvset: the declared base is used by every model; lasso takes iweights (S5-tab-pr-1, S5-tab-pr-2)', async () => {
  const c = await mine();
  await out(c, 'egen g3 = group(gnum)'); assert.equal((await out(c, 'fvset base frequent g3')).trim(), '');
  // the most frequent level is counted with the weights: 3 in Stata's log (30 cases in each group, the largest sum of weights)
  const o = await out(c, 'regress y i.g3 c.x1 c.x2 if time < 4 [pw=w]'); has(o, '(sum of wgt is 134.966)', 'F(4, 85)          =      49.45', '          1  |  -1.965837   .3166216    -6.21   0.000    -2.595365   -1.336308\n          2  |   -1.46489    .336562    -4.35   0.000    -2.134066    -.795715\n'); assert.doesNotMatch(o, /Adj R-squared/);
  await out(c, 'estimates store m1');
  const l = await out(c, 'lasso linear y i.g3 c.x1 c.x2 if time < 4 [iw=w], selection(cv, folds(5) serule) rseed(2611)'); has(l, '1b.g3 omitted\n', 'Grid value 1:     lambda = 1.817345   no. of nonzero coef. = 0', 'Grid value 5:     lambda = 1.252625   no. of nonzero coef. = 1', 'No. of covariates =          4');
  assert.equal(await out(c, 'estimates restore m1'), '(results m1 are active now)'); await no(c, 'lasso linear y x1 x2 [pw=w]', /pweights not allowed/);
  has(await out(c, 'fvset report'), ' g3              frequent'); assert.equal(c._cpR.varlist, 'g3');
  // a level, the last one, no base, and interactions; ib#. in the command wins
  const lev = async s => (await out(c, s)).split('\n').filter(x => /^ +\w+  \|/.test(x)).map(x => x.trim().split(/ +/)[0]).join(' ');
  await out(c, 'fvset base 2 gnum'); assert.equal(await lev('regress y i.gnum'), '1 3'); assert.equal(await lev('regress y ib1.gnum'), '2 3'); assert.equal(await lev('logit bin i.gnum x1'), '1 3'); assert.equal(await lev('ologit ord i.gnum'), '1 3'); assert.equal(await lev('regress y gnum##c.x1'), '1 3 1 3');
  has(await out(c, 'mixed y i.gnum x1 || id:'), '          1  |', '          3  |'); await out(c, 'fvset base last gnum'); assert.equal(await lev('poisson cnt i.gnum'), '1 2'); await out(c, 'fvset base none gnum'); assert.equal(await lev('regress y i.gnum, noconstant'), '1 2 3');
  await out(c, 'fvset clear _all'); assert.equal(await lev('regress y i.gnum'), '2 3'); await no(c, 'fvset base 1 grp', /string variables not allowed in varlist/); await no(c, 'fvset base foo gnum', /invalid base specification/);
  // a second coding of the same groups is left out with a note, the later one stays
  has(await out(c, 'lasso logit bin i.gnum i.g3 x1, rseed(1)'), 'note: 1.gnum omitted because of collinearity with another variable.');
});
test('display, forvalues, recode in place and the names of headings Stata cannot take', async () => {
  const c = await mine();
  // a quoted text is a directive of its own (S5-dat-23); functions and brackets make an expression
  await no(c, 'display "a" + "b"', /a\+"b" invalid name/); assert.equal(await out(c, 'display ("a" + "b")'), 'ab'); assert.equal(await out(c, 'display upper("abc") " " strlen("abc") " x = " 3+4'), 'ABC 3 x = 7'); assert.equal(await out(c, 'display upper("a") + "b"'), 'Ab'); assert.equal(await out(c, 'display "x" = 3'), 'x3');
  // zero times over an empty range ([P] forvalues; S5-tab-cor-3 counts from 4 to 3)
  assert.equal((await out(c, 'forvalues i = 4/3 {\ndisplay "no"\n}')).trim(), ''); assert.match(await out(c, 'forvalues i = 1 3 to 7 {\ndisplay "`i\'"\n}'), /1\n3\n5\n7/); assert.match(await out(c, 'forvalues i = 5(-2)1 {\ndisplay "`i\'"\n}'), /5\n3\n1/);
  // the table after recode in place shows the new values (S5-tab-ed-2)
  await out(c, 'tabulate ord'); await out(c, 'recode ord (2=3)'); has(await out(c, 'tabulate ord'), '          3 |        128       85.33       94.67\n');
  const d = await data('S5-tab-nm-2'); await out(d, 'quietly ds'); assert.equal(d._cpR.varlist, 'Householdincome v2 myvar v4 Y v6 año');
  const o = await out(d, 'quietly ds\nlocal gm_v `r(varlist)\'\ncapture rename `: word 1 of `gm_v\'\' Household_income\ncapture rename `: word 2 of `gm_v\'\' _2020\ncapture rename `: word 3 of `gm_v\'\' my_var\nsummarize Household_income, detail\nsummarize _2020 my_var');
  has(o, '                      Household income\n', '       _2020 |         12        1.75    1.484771          0          4\n      my_var |         12           1    .8528029          0          2'); has(await out(d, 'summarize v4 v6'), ' |         12          .5     .522233          0          1');
});
test('label columns: a long name or label takes one more place in regress and margins (S5-tab-nm-1, S5-tab-lb-1)', async () => {
  const c = await mine(); await out(c, 'generate a_text_group_with_31_letters__c = gnum == 2');
  has(await out(c, 'regress y a_text_group_with_31_letters__c'), '--------------+----', '\na_text_grou~c | ', '\n        _cons | ');
  await out(c, 'label define L 1 "Norte" 2 "Sur y Sureste" 3 "No responde"\nlabel values gnum L\nregress y i.gnum'); const m = await out(c, 'margins gnum');
  has(m, '\n         gnum |\n       Norte  | ', '\nSur y Sure..  | ', '\n No responde  | '); has(await out(c, 'margins, dydx(gnum)'), '\nSur y Sure..  | ');
});
test('a chosen base level in the models of the Tests pages and after svy', async () => {
  const c = await mine(), rows = async s => (await out(c, s)).split('\n').filter(x => /^( +gnum \|| +\d  \| )/.test(x)).map(x => x.trim().split(/ +/).slice(0, 3).join(' '));
  await out(c, 'xtset id'); assert.deepEqual(await rows('xtreg y ib3.gnum x1, re'), ['gnum |', '1 | -1.821121', '2 | -1.184124']); assert.deepEqual((await rows('mlogit ord ib3.gnum x1, base(1)')).slice(0, 3), ['gnum |', '1 | -2.796703', '2 | -2.215399']);
  // the same fits as with the lowest level as the base: the differences turn round
  await out(c, 'svyset psu [pw=w], strata(strata)'); const a = await rows('svy: regress y i.gnum'), b = await rows('svy: regress y ib3.gnum'); assert.deepEqual(a, ['gnum |', '2 | .4931739', '3 | 1.628679']); assert.deepEqual(b, ['gnum |', '1 | -1.628679', '2 | -1.135506']);
  await out(c, 'fvset base 3 gnum'); assert.deepEqual(await rows('svy: regress y i.gnum'), b); assert.deepEqual(await rows('mixed y i.gnum || id:'), ['gnum |', '1 | -1.44614', '2 | -1.05962']);
});
