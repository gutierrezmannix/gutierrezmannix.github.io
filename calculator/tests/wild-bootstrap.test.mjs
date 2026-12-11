// The wild cluster bootstrap and the robustness table (build .126): node --test calculator/tests/wild-bootstrap.test.mjs
// tests/r/wild-bootstrap-reference.R computes the wild cluster restricted bootstrap (WCR) by brute force — every
// bootstrap sample refitted with lm.wfit, its clustered standard error from the definition (checked against
// sandwich::vcovCL), the interval by inverting the brute-force p-value — and, where it is installed, with
// fwildclusterboot (boottest's R port). Rademacher weights with 8 clusters are enumerated (256 sign patterns), so
// those p-values and intervals are exact; Webb and Mammen cases use the same explicit draws in R and here.
// tests/data/robustness-states.csv is the same synthetic 8-cluster data (d1) with names, for the console.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { wildClusterBoot, wbDraws, wbRng } from '../src/wild-boot.mjs';
import * as V from './validation/runner.mjs';
const R = JSON.parse(fs.readFileSync(new URL('./data/wild-bootstrap-reference.json', import.meta.url), 'utf8'));
const WEBB = [-Math.sqrt(1.5), -1, -Math.sqrt(0.5), Math.sqrt(0.5), 1, Math.sqrt(1.5)], MAM = [(1 - Math.sqrt(5)) / 2, (1 + Math.sqrt(5)) / 2];
const design = d => Array.from({ length: d.y.length }, (_, i) => [1, d.x1[i], d.x2[i], d.x3[i]]);
const near = (a, b, tol, tag) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), tag + ': ' + a + ' vs ' + b);

test('the bootstrap matches the brute-force refits and fwildclusterboot: p-values exactly, intervals to 1e-7', () => {
  for (const cs of R.cases) {
    const d = R.data[cs.data], draws = Array.isArray(cs.codes) ? cs.codes.map(row => row.map(c => cs.type === 'webb' ? WEBB[c] : MAM[c])) : null;
    const out = wildClusterBoot({ X: design(d), y: d.y, w: cs.w ? d.w : null, cl: d.cl, coefs: [cs.k - 1], r: cs.r, B: 9999, type: cs.type, ptype: cs.ptype, draws }), x = out.results[0];
    assert.equal(out.B, cs.B, cs.id + ' draws'); assert.equal(out.enumerated, cs.type === 'rademacher', cs.id + ' enumerated');
    near(x.b, cs.b, 1e-12, cs.id + ' b'); near(x.se, cs.se, 1e-10, cs.id + ' CR1 se'); near(x.t, cs.t, 1e-10, cs.id + ' t');
    const cnt = p => Math.round(p * cs.B * (cs.ptype === 'equaltail' ? 0.5 : 1));   // the p-value as a count of draws (the JSON rounds the share)
    assert.equal(cnt(x.p), cnt(cs.p), cs.id + ' p'); near(x.ci[0], cs.ci[0], 1e-7, cs.id + ' lower'); near(x.ci[1], cs.ci[1], 1e-7, cs.id + ' upper');
    if (cs.fw) { assert.equal(cnt(x.p), cnt(cs.fw.p), cs.id + ' p = fwildclusterboot'); near(x.ci[0], cs.fw.ci[0], 1e-6, cs.id + ' fw lower'); near(x.ci[1], cs.fw.ci[1], 1e-6, cs.id + ' fw upper'); }
  }
});

test('draws: full enumeration for few clusters, the same seed gives the same draws, Webb takes six values', () => {
  const e = wbDraws(5, 999, 'rademacher', 1), seen = new Set(), v = new Float64Array(5);
  for (let b = 0; b < e.B; b++) { e.fill(v, b); seen.add(v.join(',')); }
  assert.equal(e.B, 32); assert.equal(seen.size, 32, 'every sign pattern once');
  const a = wbRng(42), b = wbRng(42), c = wbRng(43); const sa = Array.from({ length: 5 }, () => a.u32()), sb = Array.from({ length: 5 }, () => b.u32()), sc = Array.from({ length: 5 }, () => c.u32());
  assert.deepEqual(sa, sb); assert.notDeepEqual(sa, sc);
  const w = wbDraws(40, 2000, 'webb', 9), vals = new Set(), u = new Float64Array(40); for (let k = 0; k < 2000; k++) { w.fill(u, k); u.forEach(x => vals.add(x.toFixed(6))); }
  assert.equal(vals.size, 6); assert.equal(w.enumerated, false);
  const d = R.data.d2, run = seed => wildClusterBoot({ X: design(d), y: d.y, cl: d.cl, coefs: [1], B: 999, type: 'webb', seed }).results[0].p;
  assert.equal(run(5), run(5), 'reproducible with a seed');
});

test('the robustness table: classical, HC1, HC3 and clustered columns as lmtest / sandwich; the wild column as above', async () => {
  const { E } = await V.load(), d = R.data.d1, preds = ['x1', 'x2', 'x3'].map(n => ({ name: n, kind: 'num', a: Float64Array.from(d[n]) }));
  const g = E.robustnessTable(Float64Array.from(d.y), preds, null, { model: 'ols', cl: d.cl.map(String), clName: 'cl', alpha: 0.05, hc3: true, wild: { B: 9999, type: 'rademacher', seed: 1 } });
  let r, steps = 0; do { r = g.next(); steps++; } while (!r.done); const T = r.value;
  assert.ok(steps > 4, 'the table reports its progress');
  assert.deepEqual(T.cols.map(c => c.key), ['classical', 'hc1', 'hc3', 'cr1', 'wild']); assert.equal(T.G, 8); assert.equal(T.n, 160);
  for (const row of T.rows) for (const k of ['classical', 'hc1', 'hc3', 'cr1']) { const ref = R.table[k][row.term], x = row.cells[k]; near(x.p, ref.p, 1e-8, row.term + ' ' + k + ' p'); near(x.lo, ref.lo, 1e-8, row.term + ' ' + k + ' lower'); near(x.hi, ref.hi, 1e-8, row.term + ' ' + k + ' upper'); }
  const x1 = T.rows.find(q => q.term === 'x1'), ref = R.cases.find(c => c.id === 'd1-x1-enum');
  assert.equal(x1.cells.wild.p, ref.p); near(x1.cells.wild.lo, ref.ci[0], 1e-7, 'wild lower'); assert.equal(T.wild.enumerated, true);
  // logit: classical, robust and clustered columns, no wild column (it is for linear models)
  const yb = Float64Array.from(d.y, v => v > 1.2 ? 1 : 0), gl = E.robustnessTable(yb, preds, null, { model: 'logistic', cl: d.cl.map(String), clName: 'cl', alpha: 0.05, hc3: true, wild: { B: 999 } });
  let q; do { q = gl.next(); } while (!q.done); assert.deepEqual(q.value.cols.map(c => c.key), ['classical', 'hc1', 'cr1']); assert.equal(q.value.wild, null);
  // weights: no HC3 column (the page offers HC3 for unweighted regression), the wild bootstrap weighted
  const gw = E.robustnessTable(Float64Array.from(d.y), preds, Float64Array.from(d.w), { model: 'ols', cl: d.cl.map(String), clName: 'cl', alpha: 0.05, hc3: true, wild: { B: 9999, type: 'rademacher' } });
  let qw; do { qw = gw.next(); } while (!qw.done); assert.deepEqual(qw.value.cols.map(c => c.key), ['classical', 'hc1', 'cr1', 'wild']);
  const wref = R.cases.find(c => c.id === 'd1-x1-enum-weighted'); assert.equal(qw.value.rows.find(z => z.term === 'x1').cells.wild.p, wref.p, 'weighted wild p');
});

test('the console: boottest after regress and wildbootstrap regress, as Stata prints them', async () => {
  const c = await V.open(fs.readFileSync(new URL('./data/robustness-states.csv', import.meta.url)), 'robustness-states.csv');
  await V.run(c, 'regress approval spending rural incumbent, vce(cluster state)');
  let r = await V.run(c, 'boottest spending, reps(9999)'); const ref = R.cases.find(q => q.id === 'd1-x1-enum');
  assert.match(r.text, /Wild bootstrap-t, null imposed, 256 replications, Rademacher weights:/); assert.match(r.text, /only 2\^8 = 256 Rademacher draws/);
  assert.match(r.text, new RegExp('t\\(7\\) =\\s+' + ref.t.toFixed(4))); assert.match(r.text, new RegExp('Prob>\\|t\\| =\\s+' + ref.p.toFixed(4)));
  const ci = r.text.match(/confidence set for null hypothesis expression: \[(\S+), (\S+)\]/); near(Number(ci[1]), ref.ci[0], 1e-6, 'lower'); near(Number(ci[2]), ref.ci[1], 1e-6, 'upper');
  r = await V.run(c, 'boottest {spending = .5}, reps(9999)'); assert.match(r.text, /spending = \.5/); assert.match(r.text, new RegExp('Prob>\\|t\\| =\\s+' + R.cases.find(q => q.id === 'd1-x1-enum-r').p.toFixed(4)));
  r = await V.run(c, 'boottest spending rural'); assert.match(r.error, /tests the coefficients jointly/);
  r = await V.run(c, 'wildbootstrap regress approval spending rural incumbent, cluster(state) reps(9999)');
  assert.match(r.text, /Number of clusters =\s+8/); assert.match(r.text, /Cluster variable: state/);
  assert.match(r.text, /^constraints {14}\|$/m);   // build .132: Stata 19's layout, a row per hypothesis
  const row = r.text.split('\n').find(l => /^\s+spending = 0 \|/.test(l)).split('|')[1].trim().split(/\s+/); assert.equal(Number(row[2]).toFixed(3), ref.p.toFixed(3));
  // after a weighted regression: the weight typed on regress stays for boottest, as Stata's e() does (build .127)
  const wref = R.cases.find(q => q.id === 'd1-x1-enum-weighted');
  const c2 = await V.open(fs.readFileSync(new URL('./stata-cert/data/gm26_states.dta', import.meta.url)), 'gm26_states.dta');
  await V.run(c2, 'regress approval spending rural incumbent [aw=w], vce(cluster state)');
  r = await V.run(c2, 'boottest spending, reps(9999)'); assert.ok(!r.error, r.error); assert.match(r.text, new RegExp('t\\(7\\) =\\s+' + wref.t.toFixed(4))); assert.match(r.text, new RegExp('Prob>\\|t\\| =\\s+' + wref.p.toFixed(4)));
  await V.run(c, 'regress approval spending rural');
  r = await V.run(c, 'boottest spending'); assert.match(r.error, /boottest needs the clusters/);
});
