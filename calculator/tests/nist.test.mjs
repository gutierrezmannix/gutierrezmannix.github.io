// NIST Statistical Reference Datasets (StRD): every result is scored as the log relative error (LRE), the number of
// correct significant digits against NIST's certified values (capped at 15). Each floor below is what the calculator
// reached in build .121, rounded down; R 4.3's own scores on the same data are in NIST-BENCHMARK.md
// (tests/r/nist-reference.R). A build that loses digits fails here.
// Data: https://www.itl.nist.gov/div898/strd/ (U.S. government work, public domain), in tests/data/nist.
// node --test calculator/tests/nist.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + zlib.gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const { gmRun } = await import('../src/engine/index.mjs');

const num = s => /^Infinity$/i.test(String(s)) ? Infinity : Number(String(s).replace(/E/i, 'e'));
const LRE = (est, cert) => { if (cert === Infinity) return est === Infinity || est > 1e15 ? 15 : 0; if (!Number.isFinite(est)) return 0; if (est === cert) return 15; const e = cert === 0 ? Math.abs(est) : Math.abs(est - cert) / Math.abs(cert); return Math.max(0, Math.min(15, -Math.log10(e))); };
const lines = f => fs.readFileSync(new URL('./data/nist/' + f + '.dat', import.meta.url), 'utf8').split(/\r?\n/);
const atLeast = (got, floor, what) => assert.ok(got >= floor, what + ': ' + got.toFixed(2) + ' correct digits, expected at least ' + floor);

// ---------- univariate summary statistics: mean, SD (Descriptives), lag-1 autocorrelation (Time series) ----------
const UNIV = { PiDigits: [14, 14, 12], Lottery: [14, 14, 14], Lew: [14, 14, 14], Mavro: [14, 13, 13], Michelso: [14, 13, 13], NumAcc1: [14, 14, null], NumAcc2: [14, 14, 14], NumAcc3: [14, 9, 14], NumAcc4: [14, 8, 14] };
for (const [f, [fm, fs_, fr]] of Object.entries(UNIV)) test('NIST univariate ' + f, () => {
  const L = lines(f), get = re => num(L.find(l => re.test(l)).split(':').pop().trim().match(/^[-+]?[0-9.]+(E[-+]?\d+)?/i)[0]);
  const d0 = L.findIndex(l => /^Data:\s*Y/.test(l)), y = Float64Array.from(L.slice(d0 + 1).map(s => s.trim()).filter(s => /^[-+]?[0-9.]/.test(s)).map(num));
  const d = E.descNum(y);
  atLeast(LRE(d.mean, get(/Sample Mean/)), fm, 'mean'); atLeast(LRE(d.sd, get(/Sample Standard Deviation/)), fs_, 'SD');
  if (fr != null) { const ts = E.tsAnalyze({ t: Float64Array.from(y, (_, i) => i + 1), y, unit: null, sel: null, step: 1 }); atLeast(LRE(ts.acf[0].r, get(/Autocorrelation/)), fr, 'lag-1 autocorrelation'); }
});

// ---------- one-way ANOVA: the two-variable page (One-way ANOVA) and the Tests menu engine ----------
const ANOVA = { SiRstv: [13, 13, 12, 13, 13, 12], SmLs01: [14, 14, 14, 14, 14, 14], SmLs02: [14, 14, 14, 14, 13, 13], SmLs03: [14, 13, 13, 13, 12, 12], AtmWtAg: [10, 10, 11, 11, 10, 10], SmLs04: [9, 10, 9, 9, 10, 10], SmLs05: [9, 10, 9, 9, 9, 10], SmLs06: [9, 10, 9, 9, 9, 10], SmLs07: [3, 4, 3, 3, 3, 4], SmLs08: [3, 4, 3, 3, 3, 2], SmLs09: [3, 4, 3, 3, 2, 0] };
for (const [f, [fb, fw, fF, fR, tb, tw]] of Object.entries(ANOVA)) test('NIST one-way ANOVA ' + f, () => {
  const L = lines(f), row = re => L.find(l => re.test(l)).trim().split(/\s+/).filter(t => /^[-+0-9.]/.test(t)).map(num);
  const B = row(/^Between/), W = row(/^Within/), R2 = num(L.find(l => /Certified R-Squared/.test(l)).trim().split(/\s+/).pop());
  const d0 = L.findIndex(l => /^Data:/.test(l) && !/Factor/.test(l)), pts = L.slice(d0 + 1).map(s => s.trim()).filter(Boolean).map(s => s.split(/\s+/));
  const g = pts.map(p => p[0]), y = Float64Array.from(pts.map(p => num(p[1])));
  const lv = E.groupsOf(g, y, null, 1e9).levels, a = E.anova(lv);
  let SW = 0, WM = 0; lv.forEach(v => { SW += v.sw; WM += v.sw * v.mean; }); const M = WM / SW; let SSB = 0, SSW = 0; lv.forEach(v => { SSB += v.sw * (v.mean - M) ** 2; SSW += v.ssw; });
  atLeast(LRE(SSB, B[1]), fb, 'page: between SS'); atLeast(LRE(SSW, W[1]), fw, 'page: within SS'); atLeast(LRE(a.F, B[3]), fF, 'page: F'); atLeast(LRE(a.eta2, R2), fR, 'page: R-squared');
  const r = gmRun({ id: 'factorial', alpha: .05, options: { ss: 'II', interactions: false }, fields: { y: ['v1'], factors: ['v2'] }, data: { v1: { name: 'y', type: 'numeric', values: Array.from(y) }, v2: { name: 'g', type: 'categorical', values: g } } });
  const jt = r.tables.find(t => t.title === 'Joint effect tests'), eb = jt.rows.find(x => x[0] !== 'Residuals'), er = jt.rows.find(x => x[0] === 'Residuals');
  atLeast(LRE(eb[1], B[1]), tb, 'Tests menu: between SS'); atLeast(LRE(er[1], W[1]), tw, 'Tests menu: within SS');
});

// ---------- linear regression: the Regression page ----------
// Filip (degree-10 polynomial, condition number ~1e15) is left out: the page, like R's lm, drops x^10 as collinear.
// NoInt1/NoInt2 need a model without a constant, which the Regression page does not offer yet.
const REG = { Norris: [1, 12, 13], Pontius: [2, 12, 13], Wampler1: [5, 10, 9], Wampler2: [5, 13, 14], Wampler3: [5, 10, 13], Wampler4: [5, 8, 13], Wampler5: [5, 6, 13], Longley: [0, 14, 12] };
for (const [f, [deg, fb, fse]] of Object.entries(REG)) test('NIST linear regression ' + f, () => {
  const L = lines(f), pr = L.filter(l => /^\s*B\d+\s/.test(l)).map(l => l.trim().split(/\s+/)).map(t => ({ b: num(t[1]), se: num(t[2]) }));
  const rsd = num(L.find(l => /Standard Deviation\s+[-0-9]/.test(l) && !/of Estimate/.test(l)).trim().split(/\s+/).pop()), r2 = num(L.find(l => /R-Squared/.test(l)).trim().split(/\s+/).pop());
  const d0 = L.findIndex(l => /^Data:\s+y/.test(l)), hdr = L[d0].trim().split(/\s+/).slice(1), rows = L.slice(d0 + 1).map(s => s.trim()).filter(Boolean).map(s => s.split(/\s+/).map(num));
  const y = Float64Array.from(rows.map(r => r[0]));
  const X = deg === 0 ? hdr.slice(1).map((h, j) => ({ kind: 'num', name: h, a: Float64Array.from(rows.map(r => r[j + 1])) })) : Array.from({ length: deg }, (_, k) => ({ kind: 'num', name: 'x' + (k + 1), a: Float64Array.from(rows.map(r => r[1] ** (k + 1))) }));
  const R = E.regress(y, X, null, null); assert.ok(!R.error, R.error);
  const est = [R.coefs.find(c => c.term === '(constant)'), ...X.map(x => R.coefs.find(c => c.term === x.name))];
  atLeast(Math.min(...est.map((c, j) => LRE(c.b, pr[j].b))), fb, 'coefficients'); atLeast(Math.min(...est.map((c, j) => LRE(c.se, pr[j].se))), Math.min(fse, 13), 'standard errors');
  atLeast(LRE(R.rmse, rsd), Math.min(fse, 12), 'residual SD'); atLeast(LRE(R.R2, r2), 12, 'R-squared');
});
