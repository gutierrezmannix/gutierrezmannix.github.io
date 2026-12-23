// Build .147: the Tests ▾ pages whose logged Stata the console refused now run there, on the shipped bundle:
//   node --test calculator/tests/console-tests.test.mjs
// markout, splitsample, lasso / elasticnet with lassocoef and lassogof (the Lasso, Ridge and Elastic net pages), mi set /
// register / impute chained / estimate (the Multiple imputation page), xtreg, re vce(robust), cluster linkage and cluster
// generate, permute and repeated-measures anova. Each page's own code is run back through the console and must give the
// page's numbers; the numbers are also checked against R (glmnet 4.x/5.x, mice 3.19 with pool(), plm, hclust), run on
// the same rows (the R code each command logs), and against Stata's formulas for the mi estimate header (checked on the
// manual's examples: [MI] mi estimate examples 1 and 2 give Average RVI .0312/.0685, Largest FMI .1355/.2075 and
// F(7, 103.9) = 67.50 with these formulas). The Stata manuals' own examples (t43, fish, labtech, permute2) are in
// tests/validation (R-anova-15, R-zinb-1, R-zip-1, MV-clustergenerate-1, R-permute-1). Data: made-up rows only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
class Base { props = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
globalThis.React = { createElement: (tag, props, ...children) => ({ tag, props, children }) }; globalThis.window = { innerWidth: 1440 }; globalThis.document = { documentElement: { style: { zoom: '' } } };
const C = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);

// made-up data: 30 subjects × 5 periods (the round-trip test's rows); nothing real
function synth() {
  let s = 12345; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, nrm = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const rows = []; let t = 0;
  for (let id = 1; id <= 30; id++) for (let time = 1; time <= 5; time++) {
    t++; const x1 = +(nrm() * 2 + 5).toFixed(3), x2 = +(nrm() + time * 0.3).toFixed(3), grp = ['A', 'B', 'C'][id % 3], grp2 = id % 2 ? 'ctl' : 'trt', u = nrm() * 0.5 + (id % 5) * 0.2;
    const y = +(2 + 0.8 * x1 - 0.5 * x2 + (grp === 'B' ? 1 : grp === 'C' ? 2 : 0) + u + nrm()).toFixed(3), y2 = +(y + 0.4 + nrm() * 0.7).toFixed(3), p = 1 / (1 + Math.exp(-(-3 + 0.5 * x1 - 0.3 * x2)));
    const bin = r() < p ? 1 : 0, bin2 = r() < (bin ? 0.7 : 0.3) ? 1 : 0, lam = Math.exp(-0.5 + 0.2 * x1 - 0.1 * x2); let cnt = 0, L = Math.exp(-lam), P = r(); while (P > L) { cnt++; P *= r(); } if (r() < 0.25) cnt = 0;
    const ord = Math.min(4, Math.max(1, Math.round(y / 3))), dur = +(-Math.log(r() + 1e-9) * Math.exp(0.5 - 0.1 * x1) * 10 + 0.1).toFixed(3), event = r() < 0.75 ? 1 : 0, w = +(0.5 + r() * 2).toFixed(3), f = nrm(), item = k => +(3 + f * (0.6 + 0.1 * k) + nrm() * 0.6).toFixed(2);
    rows.push([id, time, t, y, y2, x1, x2, grp, grp2, bin, bin2, cnt, ord, dur, event, w, id, (id % 4) + 1, item(1), item(2), item(3), item(4), +p.toFixed(4)]);
  }
  return 'id,time,t,y,y2,x1,x2,grp,grp2,bin,bin2,cnt,ord,dur,event,w,psu,strata,item1,item2,item3,item4,prob\n' + rows.map(r2 => r2.join(',')).join('\n') + '\n';
}
const CSV = synth();
// the same rows with some y, x1 and grp cells blank, for the imputation tests
const CSV_MI = (() => { const L0 = CSV.trim().split('\n'), H = L0[0].split(','), bl = (r, nm) => { r[H.indexOf(nm)] = ''; }; return [L0[0], ...L0.slice(1).map((l, i) => { const r = l.split(','); if (i % 13 === 4) bl(r, 'y'); if (i % 11 === 2) bl(r, 'x1'); if (i % 9 === 5) bl(r, 'grp'); return r.join(','); })].join('\n') + '\n'; })();

async function fresh(csv = CSV) {
  const b = Buffer.from(csv), raw = await E.parseCSV(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {}), c = new C();
  c._E = E; c._raw = raw; c.jumpArm = () => {}; c.scrollToLabel = () => {}; c.flash = () => {}; c.notePush = () => {};
  c.state = { ...c.state, screen: 'work', nRows: raw.n, cols: raw.names.map((_, i) => E.profileCol(raw, i)), autoScreen: false, tab: 'one', conLog: [], cpErrs: [], cpOpen: true };
  return c;
}
// the errors and the log of this call only
async function run(c, text) {
  const e0 = (c.state.cpErrs || []).length, l0 = (c.state.conLog || []).length;
  c.cpRunMany(text); const t0 = Date.now();
  await new Promise(res => { const tick = () => { if (!c._cpBatch || Date.now() - t0 > 120000) return res(); setTimeout(tick, 30); }; setTimeout(tick, 30); });
  await new Promise(r => setTimeout(r, 150));
  const added = c.state.conLog.slice(l0);
  return { errs: (c.state.cpErrs || []).slice(e0).filter(e => e.kind === 'err' && e.msg && !/^end of do-file/.test(e.msg)).map(e => e.cmd + ' → ' + e.msg), text: added.map(d => d.tbl || '').join('\n'), r: added.map(d => d.r || '').join('\n') };
}
// a table row's numbers (the text after its label and |)
const rowNums = (text, label, nth = 1) => { for (const ln of text.split('\n')) { const i = ln.indexOf('|'); if (i < 0 || ln.slice(0, i).trim() !== label) continue; if (--nth) continue; return (ln.slice(i + 1).match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).map(Number); } return null; };
const after = (text, marker) => text.slice(text.lastIndexOf(marker));
const coefRows = text => coefRows0(text).filter(q => q.nums.length > 1);   // build .154: a category's name is a row without numbers
const coefRows0 = text => { const t = after(text, 'Coefficient  Std. err.'), out = []; for (const ln of t.split('\n').slice(2)) { if (/^-+$/.test(ln.trim())) break; const i = ln.indexOf('|'); if (i > 0) out.push({ lab: ln.slice(0, i).trim(), nums: (ln.slice(i + 1).match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).map(Number) }); } return out; };
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), what + ': ' + a + ' vs ' + b);
// the page's logged Stata and its own result
function pageOf(c, id, fields, options) { const info = c.asCatalog().find(i => i.id === id); c.asOpen(id); c.asSet({ fields }); if (options) c.asSet({ options }); const pk = c.asPacket(info, c.state.analysisPages[id]); return { stata: c.asCmdIf(info, pk).stata, res: E.gmRun(pk) }; }
const tab = (res, title, colName) => { const t = res.tables.find(x => x.title === title); const j = t.columns.indexOf(colName); return t.rows.map(r => r[j]); };

test('the Lasso page: its logged code runs and gives its numbers, and R glmnet\'s', async () => {
  const c = await fresh(), P = pageOf(c, 'lasso', { y: ['y'], predictors: ['x1', 'x2'] });
  assert.match(P.stata, /markout gm_ok y x1 x2\nsplitsample if gm_ok, generate\(gm_split\) split\(0\.8 0\.2\) rseed\(1729\)\nlasso linear y x1 x2 if gm_split == 1, selection\(cv, folds\(5\) serule\) rseed\(1729\)\nlassocoef, display\(coef, penalized\)\nlassogof, over\(gm_split\)/);
  const c2 = await fresh(), r = await run(c2, P.stata); assert.deepEqual(r.errs, []);
  const lam = tab(P.res, 'Penalty selection', 'Lambda.1se')[0], co = tab(P.res, 'Penalized coefficients at lambda.1se', 's1'), rmse = tab(P.res, 'Holdout evaluation', 'RMSE')[0];
  // the selected lambda, its CV error and out-of-sample R-squared; R: cv.glmnet's lambda.1se = 0.47970748 (index 14), cvm 2.569
  const sel = rowNums(r.text, '* 14'); near(sel[0], lam, 1e-6, 'lambda'); near(lam, 0.47970748, 1e-7, 'R lambda.1se'); near(sel[3], 2.56879, 1e-5, 'CV error'); assert.equal(sel[1], 1, 'nonzero');
  // build .154: the wording and the iteration log are those of Stata 19's own log (check pack, part 5)
  assert.match(r.text, /Lasso linear model {26}No\. of obs {8}= {8}120\n {44}No\. of covariates = {10}2\nSelection: Cross-validation one s\.e\. rule {3}No\. of CV folds {3}= {10}5/); assert.match(r.text, /5-fold cross-validation with 100 lambdas \.\.\.\nGrid value 1: {5}lambda = 1\.607789 {3}no\. of nonzero coef\. = 0\nFolds: 1\.\.\.5 {3}CVF = 4\.872843\n/);
  assert.match(r.text, /\* lambda selected by cross-validation one s\.e\. rule\./);
  near(rowNums(r.text, 'x1')[0], co[1], 1e-6, 'x1'); near(rowNums(r.text, '_cons')[0], co[0], 1e-6, '_cons'); assert.equal(co[2], 0); assert.equal(rowNums(r.text, 'x2'), null, 'x2 is not selected, so lassocoef leaves it out');
  near(co[1], 0.5589937, 1e-6, 'R x1'); near(co[0], 4.2374798, 1e-6, 'R _cons');
  // lassogof over(gm_split): MSE and R-squared in the training and holdout samples (R: 2.4767533 0.4873865 / 2.1495197 0.5910031)
  const gof = after(r.text, 'Penalized coefficients'), g1 = rowNums(gof, '1'), g2 = rowNums(gof, '2'); near(g1[0], 2.4767533, 1e-6, 'MSE 1'); near(g1[1], 0.4874, 1e-4, 'R2 1'); assert.equal(g1[2], 120); near(g2[0], rmse * rmse, 1e-6, 'holdout MSE = the page\'s RMSE²'); near(g2[1], 0.5910, 1e-4, 'R2 2'); assert.equal(g2[2], 30);
  // standardized and postselection coefficients (R: 1.128081; lm on x1: 3.0286715, 0.7967013)
  const r2 = await run(c2, 'lassocoef, display(coef, standardized)\nlassocoef, display(coef, postselection)\nlassogof, over(gm_split) postselection'); assert.deepEqual(r2.errs, []);
  near(rowNums(r2.text, 'x1')[0], 1.128081, 1e-6, 'standardized'); assert.equal(rowNums(r2.text, '_cons')[0], 0);
  near(rowNums(r2.text, 'x1', 2)[0], 0.7967013, 1e-6, 'postselection x1'); near(rowNums(r2.text, '_cons', 2)[0], 3.0286715, 1e-6, 'postselection _cons');
  assert.match(r2.text, /Postselection coefficients/);
  // the R code it logs: the split's draws first, so the folds continue the same random numbers
  assert.match(r.r, /set\.seed\(1729\); s <- sample\.int\(length\(ok\), 120\)/); assert.match(r.r, /set\.seed\(1729\); invisible\(sample\.int\(150, 120\)\)/); assert.match(r.r, /cv\.glmnet\(X, d\[\["y"\]\], family = "gaussian", alpha = 1, nfolds = 5\)/);
});

test('the Ridge and Elastic net pages, and lasso logit (R glmnet)', async () => {
  for (const [id, a] of [['ridge', 0], ['elastic', 0.5]]) {
    const c = await fresh(), P = pageOf(c, id, { y: ['y'], predictors: ['x1', 'x2'] }), c2 = await fresh(), r = await run(c2, P.stata); assert.deepEqual(r.errs, [], id);
    assert.match(P.stata, new RegExp('elasticnet linear y x1 x2 if gm_split == 1, alpha\\(' + a + '\\) selection'));
    const lam = tab(P.res, 'Penalty selection', 'Lambda.1se')[0], co = tab(P.res, 'Penalized coefficients at lambda.1se', 's1');
    const sel = r.text.split('\n').find(l => / selected lambda /.test(l)); near(Number(sel.split('|')[1].trim().split(/\s+/)[2]), lam, 1e-6, id + ' lambda');
    near(rowNums(r.text, 'x1')[0], co[1], 1e-6, id + ' x1'); near(rowNums(r.text, 'x2')[0], co[2], 1e-6, id + ' x2'); near(rowNums(r.text, '_cons')[0], co[0], 1e-6, id + ' _cons');
    assert.match(r.text, a ? /5-fold cross-validation with 100 lambdas/ : /Evaluating up to 100 lambdas in grid \.\.\.\nGrid value 1: {5}lambda = 1\.61e\+08 {3}no\. of nonzero coef\. = 2\n/); assert.match(r.text, /Elastic net linear model/); assert.match(r.text, /\* alpha and lambda selected by cross-validation one s\.e\. rule\./);
    assert.match(r.text, new RegExp('\\n' + a.toFixed(3) + ' {10}\\|\\n'));
  }
  // lasso logit: R cv.glmnet(binomial): lambda.1se 0.156058456 (index 3); coefficients -1.19552407, 0.07534128; deviances 1.183243, 1.326662
  const c = await fresh(), r = await run(c, 'gen byte gm_ok = 1\nmarkout gm_ok bin x1 x2\nsplitsample if gm_ok, generate(gm_split) split(0.8 0.2) rseed(1729)\nlasso logit bin x1 x2 if gm_split == 1, selection(cv, folds(5) serule) rseed(1729)\nlassocoef, display(coef, penalized)\nlassogof, over(gm_split)');
  assert.deepEqual(r.errs, []); const sel = rowNums(r.text, '* 3'); near(sel[0], 0.156058456, 1e-6, 'logit lambda'); near(sel[2], 0.0083, 2e-4, 'dev. ratio'); near(sel[3], 1.225212, 1e-6, 'CV deviance');
  near(rowNums(r.text, 'x1')[0], 0.07534128, 1e-6, 'logit x1'); near(rowNums(r.text, '_cons')[0], -1.19552407, 1e-6, 'logit _cons');
  const gof = after(r.text, 'Penalized coefficients'); near(rowNums(gof, '1')[0], 1.183243, 1e-6, 'deviance 1'); near(rowNums(gof, '2')[0], 1.326662, 1e-6, 'deviance 2');
  assert.match(r.text, / {9}\| {32}No\. of {6}Out-of-\n/); assert.match(r.text, /dev\. ratio {5}deviance/);
});

test('splitsample: Stata\'s sample sizes, R\'s sample.int draws, and its options', async () => {
  const csv = 'id\n' + Array.from({ length: 101 }, (_, i) => i + 1).join('\n') + '\n', c = await fresh(csv);
  // [D] splitsample example 1: 101 rows in two are 51 and 50; in three 34, 33, 34; split(.25 .25 .5) 25, 26, 50
  const sizes = (nm, k) => { const a = c._raw.cols[c._raw.names.indexOf(nm)].a, n = new Map(); for (const v of a) n.set(v, (n.get(v) || 0) + 1); return [...n.entries()].sort((p, q) => p[0] - q[0]).map(e => e[1]).slice(0, k); };
  let r = await run(c, 'splitsample, generate(s2) rseed(1)\nsplitsample, generate(s3) nsplit(3) rseed(1)\nsplitsample, generate(s4) split(0.25 0.25 0.50) show rseed(1)'); assert.deepEqual(r.errs, []);
  assert.deepEqual(sizes('s2', 2), [51, 50]); assert.deepEqual(sizes('s3', 3), [34, 33, 34]); assert.deepEqual(sizes('s4', 3), [25, 26, 50]);
  assert.match(r.text, / {9}s4 \| {6}Freq\. {5}Percent {8}Cum\.\n-{12}\+-{35}\n {10}1 \| {9}25 {7}24\.75 {7}24\.75\n {10}2 \| {9}26 {7}25\.74 {7}50\.50\n {10}3 \| {9}50 {7}49\.50 {6}100\.00\n-{12}\+-{35}\n {6}Total \| {8}101 {6}100\.00/);
  // the first sample is R's set.seed(1); sample.int(101, 51)
  const a = c._raw.cols[c._raw.names.indexOf('s2')].a, want = new E.gmLib.rng.RRNG(1).sampleInt(101, 51).map(i => i - 1).sort((p, q) => p - q), got = []; a.forEach((v, i) => { if (v === 1) got.push(i); });
  assert.deepEqual(got, want);
  r = await run(c, 'splitsample, generate(s2) rseed(1)'); assert.match(r.errs[0], /variable s2 already defined/);
  r = await run(c, 'splitsample, generate(s2, replace) values(0 7) rseed(1)\nsplitsample if id > 50, generate(s5) rseed(1)'); assert.deepEqual(r.errs, []); assert.deepEqual([...new Set(c._raw.cols[c._raw.names.indexOf('s2')].a)].sort(), [0, 7]);
  const s5 = c._raw.cols[c._raw.names.indexOf('s5')].a; assert.ok(Number.isNaN(s5[0]) && Number.isFinite(s5[60]), 'rows outside if are missing');
  for (const [cmd, msg] of [['splitsample, nsplit(2)', /option generate\(\) required/], ['splitsample, generate(z) split(0.8 0.2) nsplit(2)', /may not be combined/], ['splitsample, generate(z) rround', /rround is not available/], ['splitsample, generate(z) values(1 2 3)', /values\(\) needs 2 numbers/], ['splitsample, generate(z) percent', /percent must be specified with option show/]]) {
    r = await run(c, cmd); assert.match(r.errs[0] || '', msg, cmd);
  }
});

test('markout: Stata\'s rules for missing numbers and string variables', async () => {
  const c = await fresh('m,a,s\n1,1,u\n1,,v\n1,3,\n.,4,w\n'), col = () => Array.from(c._raw.cols[c._raw.names.indexOf('m')].a);
  let r = await run(c, 'markout m a'); assert.deepEqual(r.errs, []); assert.deepEqual(col().map(v => Number.isNaN(v) ? '.' : v), [1, 0, 1, '.']);
  r = await run(c, 'replace m = 1\nmarkout m a s'); assert.deepEqual(col(), [0, 0, 0, 0], 'rule 6: a string variable marks out every row');
  r = await run(c, 'replace m = 1\nmarkout m a s, strok'); assert.deepEqual(col(), [1, 0, 0, 1], 'strok: its empty cells');
  r = await run(c, 'markout m a if a > 1'); assert.match(r.errs[0], /if not allowed/);
  r = await run(c, 'markout s a'); assert.match(r.errs[0], /type mismatch/);
});

test('lasso and elasticnet: what is not available says so', async () => {
  const c = await fresh();
  // build .154: one covariate, elasticnet's default alphas and stored names run (tests/step6-power.test.mjs)
  for (const [cmd, msg] of [['elasticnet linear y x1 x2, alphas(2)', /alphas\(\) must contain numbers between 0 and 1/], ['lasso linear y x1 x2, folds(5)', /the folds go in selection\(\)/],
    ['lasso linear y x1 x2, selection(adaptive)', /selection\(adaptive\) is not available/], ['lasso probit bin x1 x2', /lasso probit is not available/], ['lasso linear y x1 x2 x1#x2', /interactions/],
    ['lassocoef', /last estimates \(\.\) not found/], ['lasso linear y x1 x2, selection(cv, stopok)', /selection\(cv, stopok\) is not available/]]) { const r = await run(c, cmd); assert.match(r.errs[0] || '', msg, cmd); }
  // i.x: an indicator for every level, as in Stata 19's log (build .154; R's model.matrix leaves the first one out), under the variable's name
  const r = await run(c, 'lasso linear y i.ord x1 x2, selection(cv, folds(4)) rseed(3)\nlassocoef, display(coef, penalized)'); assert.deepEqual(r.errs, []);
  assert.match(r.text, /No\. of covariates = {10}6/); assert.match(r.text, /\n {9}ord \|\n {10}\d  \| /);
});

test('the Multiple imputation page: its logged code gives its pooled estimates, and R mice\'s', async () => {
  for (const [fields, options, R] of [
    [{ y: ['y'], predictors: ['x1', 'x2'] }, null, null],
    // R: mice(d, m = 20, maxit = 10, seed = 1729) on d = df[c("y", "x1", "grp_c")] with grp_c a factor; pool(): estimates and
    // standard errors; the header by Stata's formulas: Average RVI .2373464, Largest FMI .2651711, DF 78.075/86.263/90.144,
    // F(3, 125.804) = 86.21814 (Reiter's df)
    [{ y: ['y'], predictors: ['x1', 'grp'] }, null, { b: [1.8872106047, 0.8782720267, 0.7339282802, 1.5490968065], se: [0.36317338434, 0.05704740085, 0.28696348762, 0.28290158029], ravg: 0.2373463650, fmi: 0.2651710508, df: [78.075002, 86.263214, 90.143616], F: 86.21813644, df2: 125.804406 }],
    [{ y: ['bin'], predictors: ['x1', 'grp2'] }, { family: 'binomial' }, null]]) {
    const c = await fresh(CSV_MI), P = pageOf(c, 'impute', fields, options), c2 = await fresh(CSV_MI), r = await run(c2, P.stata);
    assert.deepEqual(r.errs, [], JSON.stringify(fields));
    // the console's coefficients in model order, _cons last; the page's (Intercept) first
    const rows = P.res.tables.find(t => /Rubin/.test(t.title)).rows, cr = coefRows(r.text); assert.equal(cr.length, rows.length); assert.equal(cr[cr.length - 1].lab, '_cons');
    [...rows.slice(1), rows[0]].forEach((row, k) => { near(cr[k].nums[0], row[1], 1e-6, 'b ' + row[0]); near(cr[k].nums[1], row[2], 1e-6, 'se ' + row[0]); });
    if (R) {
      R.b.forEach((v, j) => near(rows[j][1], v, 1e-8, 'R b ' + j)); R.se.forEach((v, j) => near(rows[j][2], v, 1e-8, 'R se ' + j));
      const val = lab => Number((r.text.match(new RegExp(lab + ' *= *([-\\d.,]+)')) || [])[1].replace(/,/g, ''));
      near(val('Average RVI'), R.ravg, 1e-4, 'Average RVI'); near(val('Largest FMI'), R.fmi, 1e-4, 'Largest FMI');
      near(val('DF: {5}min'), R.df[0], 1e-4, 'df min'); near(val(' {8}avg'), R.df[1], 1e-4, 'df avg'); near(val(' {8}max'), R.df[2], 1e-4, 'df max');
      assert.match(r.text, /Model F test: {7}Equal FMI {19}F\( {3}3, {2}125\.8\) {3}= {6}86\.22/); assert.match(r.text, /Complete DF {7}= {8}146/);
      assert.deepEqual(cr.map(q => q.lab), ['x1', 'B', 'C', '_cons']); assert.match(r.text, /\n {7}grp_c \|\n/);   // build .154: the levels under the variable's name, as in Stata 19's log assert.match(P.stata, /mi impute chained \(pmm, knn\(5\)\) y x1 \(mlogit\) grp_c, add\(20\) burnin\(10\) rseed\(1729\)/);
    }
  }
});

test('mi: what is not available says so; a second model uses the same imputations', async () => {
  const c = await fresh(CSV_MI);
  for (const [cmd, msg] of [['mi register imputed y', /data not mi set/], ['mi set wide\nmi set wide', /already mi set/], ['mi unset\nmi set wide\nmi register imputed y\nmi impute chained (truncreg) y = x2, add(5)', /\(truncreg\) is not available/],
    ['mi impute chained (pmm) y = x2, add(5)', /knn\(5\)/], ['mi impute chained (pmm, knn(5)) y = x2', /add\(\) required/], ['mi impute chained (pmm, knn(5)) y = x1, add(5)', /missing values found in x1/],
    ['mi impute chained (pmm, knn(5)) x1 = x2, add(5)', /x1: must be registered as imputed; see mi register/], ['mi estimate: regress y x2', /no imputations/]]) { const r = await run(c, cmd); assert.match(r.errs[0] || '', msg, cmd); }
  let r = await run(c, 'mi register imputed x1\nmi impute chained (pmm, knn(5)) y x1 = x2, add(5) rseed(2)\nmi estimate, dots: regress y x1 x2\nmi estimate: ologit y x2'); assert.match(r.errs[0] || '', /runs regress, logit and poisson/);
  const first = rowNums(r.text, 'x2'); r = await run(c, 'mi estimate: regress y x1 x2'); assert.deepEqual(rowNums(r.text, 'x2'), first, 'the same imputations');
  // build .154: any variable of the data can enter the model (tests/step6-power.test.mjs)
  assert.match(r.text + (await run(c, 'mi estimate: regress y x2')).text, /Imputations {7}= {10}5/);
});

test('the Multiple imputation page with nothing missing logs a comment, not broken commands', async () => {
  const c = await fresh(), P = pageOf(c, 'impute', { y: ['y'], predictors: ['x1', 'x2'] });
  assert.match(P.stata, /\* there are no missing values in y x1 x2, so there is nothing to impute/); assert.doesNotMatch(P.stata, /mi register imputed *\n/);
});

test('xtreg, re vce(robust): the GLS regression\'s sandwich clustered by panel (R plm vcovHC type "sss")', async () => {
  const c = await fresh(); let r = await run(c, 'xtset id time\nxtreg y x1 x2, re vce(robust)'); assert.deepEqual(r.errs, []);
  // R: plm(model = "random") with vcovHC(m, type = "sss", cluster = "group"): .3605954 .0506899 .0919884; Wald chi2(2) = 309.58
  near(rowNums(r.text, 'x1')[1], 0.0506899, 2e-6, 'se x1'); near(rowNums(r.text, 'x2')[1], 0.0919884, 2e-6, 'se x2'); near(rowNums(r.text, '_cons')[1], 0.3605954, 2e-6, 'se _cons');
  assert.match(r.text, /Wald chi2\(2\) +=? +309\.58/); assert.match(r.text, /\(Std\. err\. adjusted for 30 clusters in id\)/);
  r = await run(c, 'xtreg y x1 x2, re vce(cluster id)'); near(rowNums(r.text, 'x1')[1], 0.0506899, 2e-6, 'vce(cluster id)');
});

test('cluster linkage and cluster generate: R hclust\'s groups for every linkage', async () => {
  const x = [1, 2, 2.5, 8, 8.5, 9.2, 4, 4.3, 15, 16, 15.5, 3, 10.1, 6.6], y = [2, 1.5, 3, 8, 7.2, 9, 3.6, 4.4, 2, 1, 3.3, 2.2, 6.1, 5.5], csv = 'x,y\n' + x.map((v, i) => v + ',' + y[i]).join('\n') + '\n';
  // R: hclust(dist(cbind(x, y)), method)$cutree(k = 3 and 4); centroid and median on L2 distances, as the page logs measure(L2)
  const R = { wardslinkage: ['1,1,1,2,2,2,1,1,3,3,3,1,2,1', '1,1,1,2,2,2,3,3,4,4,4,1,2,3'], averagelinkage: ['1,1,1,2,2,2,1,1,3,3,3,1,2,2', '1,1,1,2,2,2,1,1,3,3,3,1,2,4'], completelinkage: ['1,1,1,2,2,2,1,1,3,3,3,1,2,1', '1,1,1,2,2,2,3,3,4,4,4,1,2,3'],
    singlelinkage: ['1,1,1,2,2,2,1,1,3,3,3,1,2,1', '1,1,1,2,2,2,1,1,3,3,3,1,2,4'], centroidlinkage: ['1,1,1,2,2,2,1,1,3,3,3,1,2,2', '1,1,1,2,2,2,1,1,3,3,3,1,2,4'], medianlinkage: ['1,1,1,2,2,2,1,1,3,3,3,1,2,2', '1,1,1,2,2,2,1,1,3,3,3,1,2,4'],
    waveragelinkage: ['1,1,1,2,2,2,1,1,3,3,3,1,2,2', '1,1,1,2,2,2,1,1,3,3,3,1,2,4'] };
  // build .154: Stata numbers the groups in the tree's order (P-hierarchical in the Stata 19 run); the groups are R's
  const canon = a => { const id = new Map(); return Array.from(a, v => { if (!id.has(v)) id.set(v, id.size + 1); return id.get(v); }).join(','); };
  for (const [m, [k3, k4]] of Object.entries(R)) {
    const c = await fresh(csv), ms = /^(ward)/.test(m) ? '' : ' measure(L2)', g = nm => canon(c._raw.cols[c._raw.names.indexOf(nm)].a);
    let r = await run(c, 'cluster ' + m + ' x y, name(h)' + ms + '\ncluster generate g4 = groups(4), name(h)'); assert.deepEqual(r.errs, [], m); assert.equal(g('g4'), k4, m + ' k=4');
    r = await run(c, 'cluster generate g3 = groups(3)');
    // single linkage merges twice at 2.54951 at the 3-group cut: Stata's ties(error) refuses (R's cutree takes its merge order)
    if (m === 'singlelinkage') { assert.match(r.errs[0] || '', /cannot create 3 groups because of ties/); r = await run(c, 'cluster generate gm = groups(3), ties(more)\ncluster generate gf = groups(3), ties(fewer)'); assert.deepEqual(r.errs, []); assert.equal(g('gm'), k4, 'ties(more): four groups'); assert.equal(new Set(g('gf').split(',')).size, 2, 'ties(fewer): two groups'); continue; }
    assert.deepEqual(r.errs, [], m); assert.equal(g('g3'), k3, m + ' k=3');
  }
  // cut(h) on complete linkage's heights (R: cutree(h = 6) gives four groups); the R code it logs
  const c = await fresh(csv), r = await run(c, 'cluster completelinkage x y\ncluster generate gc = cut(6)'); assert.deepEqual(r.errs, []);
  assert.equal(canon(c._raw.cols[c._raw.names.indexOf('gc')].a), '1,1,1,2,2,2,3,3,4,4,4,1,2,3'); assert.match(r.r, /hclust\(dist\(na\.omit\(df\[c\("x", "y"\)\]\)\), method = "complete"\)/); assert.match(r.r, /cutree\(h, h = 6\)/);
  for (const [cmd, msg] of [['cluster generate z = groups(2), name(none)', /cluster none not found/], ['cluster completelinkage x y, measure(Gower)', /measure\(gower\) is not available/]]) { const q = await run(c, cmd); assert.match(q.errs[0] || '', msg, cmd); }
});

test('permute with ttest: T(obs), the counts and the notes; rseed() and seed() both set the random numbers', async () => {
  const c = await fresh(); let r = await run(c, 'encode grp2, generate(g)\npermute g diff = (r(mu_1) - r(mu_2)), reps(200) rseed(5) nodots: ttest y, by(g)'); assert.deepEqual(r.errs, []);
  const m = (v => v[0] - v[1])(['ctl', 'trt'].map(lv => { const L0 = CSV.trim().split('\n').slice(1).map(l => l.split(',')), ys = L0.filter(q => q[8] === lv).map(q => +q[3]); return ys.reduce((t, v) => t + v, 0) / ys.length; }));
  near(rowNums(r.text, 'diff')[0], m, 1e-6, 'T(obs) is the difference in means'); assert.equal(rowNums(r.text, 'diff')[2], 200);
  assert.match(r.text, /Notes: For lower one-sided test, c = #\{T <= T\(obs\)\} and p = p_lower = c\/n\.\n {7}For upper one-sided test/);
  const a = rowNums(r.text, 'diff')[1], r2 = await run(c, 'permute g diff = (r(mu_1) - r(mu_2)), reps(200) seed(5) nodots: ttest y, by(g)'); assert.equal(rowNums(r2.text, 'diff')[1], a, 'seed(5), the older name, gives the same draws');
  // build .153: left and right are not in Stata 19's permute ([R] permute, Syntax); strata() is available, saving() is not
  const r3 = await run(c, 'permute g diff = (r(mu_1) - r(mu_2)), reps(100) rseed(5) nodots left: ttest y, by(g)'); assert.match(r3.errs[0] || '', /option left not allowed/);
  const r4 = await run(c, 'permute g r(t), reps(100) saving(p): ttest y, by(g)'); assert.match(r4.errs[0] || '', /option saving\(\) is not available/);
});
