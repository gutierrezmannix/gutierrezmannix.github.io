// Build .134: time series in the console (tsset, L. F. D. S. operators, newey, prais, arima, dfuller, corrgram, var,
// estat dwatson) and the weight fix (a column named weight is not a survey weight).
// The reference numbers come from Python statsmodels 0.15 on the same data (SARIMAX with OPG standard errors, VAR,
// adfuller, acf / pacf(ols) / q_stat, HAC with the small-sample correction) and from a direct Prais–Winsten iteration.
// node --test calculator/tests/ts-console-cmds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, run } from './validation/runner.mjs';

// 120 periods: x is AR(1), y = 0.6 y(-1) + 0.5 x + e + 0.3 e(-1), from a fixed generator
function series() {
  let seed = 12345; const u = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const nr = () => { const a = u() || 1e-9, b = u(); return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b); };
  let csv = 't,y,x,weight\n', y = 0, x = 0, e0 = 0;
  for (let i = 1; i <= 120; i++) { x = 0.5 * x + nr(); const e = nr(); y = 0.6 * y + 0.5 * x + e + 0.3 * e0; e0 = e; csv += `${i},${y.toFixed(4)},${x.toFixed(4)},${1 + i % 3}\n`; }
  return csv;
}
const page = async () => { const c = await open(Buffer.from(series()), 'ts.csv'); await run(c, 'tsset t'); return c; };
const out = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd + ': ' + r.error); return r.text; };
const err = async (c, cmd) => (await run(c, cmd)).error;
const row = (txt, lab) => { const l = txt.split('\n').find(q => q.startsWith(lab.padStart(12) + ' |')); assert.ok(l, 'no row ' + lab + ' in\n' + txt); return l.slice(14).trim().split(/\s+/).map(Number); };
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, what + ': ' + a + ' vs ' + b);

test('tsset prints Stata\'s summary, with the date format and delta', async () => {
  const c = await page();
  assert.equal(await out(c, 'tsset'), 'Time variable: t, 1 to 120\n        Delta: 1 unit');
  const p = await open(Buffer.from('id,yr,v\n1,2000,1\n1,2001,2\n1,2003,3\n2,2000,4\n2,2001,5\n2,2003,6\n'), 'p.csv');
  assert.equal(await out(p, 'xtset id yr'), 'Panel variable: id (strongly balanced)\n Time variable: yr, 2000 to 2003, but with gaps\n         Delta: 1 unit');
  const q = await open(Buffer.from('q,v\n160,1\n161,2\n162,3\n'), 'q.csv');
  assert.equal(await out(q, 'tsset q, quarterly'), 'Time variable: q, 2000q1 to 2000q3\n        Delta: 1 quarter');
});

test('operators in generate follow the time variable and the panel (a gap gives missing)', async () => {
  const p = await open(Buffer.from('id,yr,v\n1,2000,10\n1,2001,11\n1,2003,13\n2,2000,20\n2,2001,21\n2,2003,23\n'), 'p.csv');
  assert.match((await run(p, 'generate a = L.v')).error, /time variable not set/);
  await out(p, 'xtset id yr');
  await out(p, 'generate lv = L.v'); await out(p, 'generate dv = D.v'); await out(p, 'generate f = F2.v - 1');
  const col = v => Array.from(p._raw.cols[p._raw.names.indexOf(v)].a).map(x => Number.isFinite(x) ? x : null);
  assert.deepEqual(col('lv'), [null, 10, null, null, 20, null]);
  assert.deepEqual(col('dv'), [null, 1, null, null, 1, null]);
  assert.deepEqual(col('f'), [null, 12, null, null, 22, null]);
});

test('regress with lags: Stata\'s operator blocks and OLS numbers', async () => {
  const c = await page(), t = await out(c, 'regress y L.y x L.x');
  assert.match(t, /Number of obs   = +119\n/);
  assert.match(t, /\n {11}y \|\n {9}L1\. \|/);
  assert.match(t, /\n {11}x \|\n {9}--\. \|/);
  near(row(t, 'L1.')[0], 0.6913417, 1e-6, 'L.y');
  near(row(t, '--.')[0], 0.5984886, 1e-6, 'x'); near(row(t, '--.')[1], 0.0962563, 1e-6, 'se x');
  near(row(t, '_cons')[0], 0.1008787, 1e-6, '_cons');
  const t2 = await out(c, 'regress y L(1/2).y');
  assert.match(t2, /L2\. \|/);
});

test('newey: Newey–West standard errors (statsmodels HAC, small-sample corrected)', async () => {
  const c = await page(), t = await out(c, 'newey y x, lag(3)');
  assert.match(t, /^Regression with Newey–West standard errors +Number of obs +=  +120\nMaximum lag = 3/);
  assert.match(t, /\| +Newey–West\n/);
  near(row(t, 'x')[0], 0.8879776, 1e-6, 'b'); near(row(t, 'x')[1], 0.1020907, 1e-6, 'se');
  near(row(t, '_cons')[1], 0.2244974, 1e-6, 'se cons');
  assert.match((await run(c, 'newey y x')).error, /option lag\(\) required/);
});

test('prais: iterated Prais–Winsten and Cochrane–Orcutt', async () => {
  const c = await page(), t = await out(c, 'prais y x');
  assert.match(t, /Prais–Winsten AR\(1\) regression with iterated estimates/);
  near(row(t, 'rho')[0], 0.7515743, 2e-6, 'rho');
  near(row(t, 'x')[0], 0.5100978, 2e-6, 'b'); near(row(t, 'x')[1], 0.0969061, 2e-6, 'se');
  assert.match(t, /Durbin–Watson statistic \(original\)    = \d\.\d{6}\nDurbin–Watson statistic \(transformed\) = \d\.\d{6}/);
  assert.match(await out(c, 'prais y x, corc'), /Cochrane–Orcutt AR\(1\) regression[\s\S]*Number of obs   = +119\n/);
});

test('arima: exact ML with OPG standard errors (statsmodels SARIMAX)', async () => {
  const c = await page();
  const t = await out(c, 'arima y, arima(1,0,1)');
  assert.match(t, /^ARIMA regression\n\nSample: 1 thru 120 +Number of obs +=  +120/);
  assert.match(t, /Log likelihood = -183\.6657/);
  near(row(t, '_cons')[0], 0.0692048 / (1 - 0.6111711), 2e-4, 'mean');
  const L = t.split('\n').filter(l => l.startsWith('         L1. |')).map(l => l.slice(14).trim().split(/\s+/).map(Number));
  near(L[0][0], 0.6111711, 2e-4, 'ar'); near(L[0][1], 0.1027655, 2e-4, 'se ar');
  near(L[1][0], 0.4181295, 2e-4, 'ma'); near(L[1][1], 0.1139600, 2e-4, 'se ma');
  near(row(t, '/sigma')[0], Math.sqrt(1.23851365), 2e-4, 'sigma');
  assert.match(t, /\|                 OPG\n/);
  assert.match(t, /Note: The test of the variance against zero is one sided/);
  const t2 = await out(c, 'arima y x, ar(1) ma(1)');
  assert.match(t2, /Log likelihood = -175\.1955/);
  near(row(t2, 'x')[0], 0.43184323, 2e-4, 'x');
  const t3 = await out(c, 'arima y x, arima(1,1,1)');
  assert.match(t3, /^ +D\.y \| Coefficient/m); assert.match(t3, /^y {12}\|$/m); assert.match(t3, /Log likelihood = -177\.2932/);   // build .135: Stata 19's maximum (MA(1) = -1, over-differenced), not the invertible local one (-183.2026)
});

test('dfuller: Dickey–Fuller statistic, Fuller\'s critical values, MacKinnon p-value', async () => {
  const c = await page(), t = await out(c, 'dfuller y, lags(1)');
  assert.match(t, /^Augmented Dickey–Fuller test for unit root\n\nVariable: y +Number of obs  = 118\n +Number of lags =   1/);
  assert.match(t, / Z\(t\) +-5\.099 +-3\.504 +-2\.889 +-2\.579/);
  assert.match(t, /MacKinnon approximate p-value for Z\(t\) = 0\.0000\./);
  const t2 = await out(c, 'dfuller y, lags(2) trend regress');
  assert.match(t2, /H0: Random walk with or without drift/); assert.match(t2, /_trend \|/);
});

test('corrgram: AC, PAC (regression), Ljung–Box Q', async () => {
  const c = await page(), t = await out(c, 'corrgram y, lags(4)');
  const rows = t.split('\n').filter(l => /^\d/.test(l)).map(l => l.split(/\s+/).slice(1, 5).map(Number));
  [[0.7701, 0.7701, 72.96], [0.4636, -0.3157, 99.62], [0.2235, -0.0086, 105.87], [0.0043, -0.2026, 105.87]].forEach((r, k) => { near(rows[k][0], r[0], 1e-4, 'ac'); near(rows[k][1], r[1], 1e-4, 'pac'); near(rows[k][2], r[2], 0.01, 'Q'); });
});

test('var: Stata\'s statistics (Lütkepohl\'s formulas) and coefficients', async () => {
  const c = await page(), t = await out(c, 'var y x');
  assert.match(t, /Log likelihood =  -325\.9833 +AIC +=   5\.694632/);
  assert.match(t, /FPE            =   1\.019161/);
  assert.match(t, /Det\(Sigma_ml\)  =   \.8601799/);
  // statsmodels' standard errors use Σ with the N − m divisor; Stata's default uses Σ_ml
  const L = t.split('\n').filter(l => l.startsWith('         L1. |')).map(l => l.slice(14).trim().split(/\s+/).map(Number));
  near(L[0][0], 0.94647653, 1e-6, 'y L.y'); near(L[0][1], 0.10350064 * Math.sqrt(113 / 118), 1e-6, 'se');
});

test('estat dwatson after regress', async () => {
  const c = await page(); await out(c, 'regress y x');
  assert.match(await out(c, 'estat dwatson'), /Durbin–Watson d-statistic\(  2,   120\) = /);
});

test('the weight fix: a column named weight is not used as a weight', async () => {
  const c = await page();
  assert.equal(c.state.weightVar, '');
  assert.doesNotMatch(await out(c, 'summarize y'), /\[aw/);
  const e = await open(Buffer.from('y,x,pspwght\n1,2,1\n2,3,2\n3,5,1\n4,4,2\n'), 'e.csv');
  assert.equal(e.state.weightVar, '');
});

// build .135: what the Stata 19 run of the part-4 check showed (tests/stata-cert/results/stata19-2026-12-12-part4)
test('build .135: layouts and results from the Stata 19 run', async () => {
  const c = await page();
  const df = await out(c, 'dfuller y, lags(2) trend regress');
  assert.match(df, /^Augmented Dickey–Fuller test for unit root\n\nVariable: y {31}Number of obs  = 117\n {42}Number of lags =   2\n/);
  assert.match(df, /\nRegression table\n/); near(row(df, '_cons')[0], -0.1509089, 1e-7, '_cons with Stata\'s _trend');
  const dr = await out(c, 'dfuller y, drift');
  assert.match(dr, /^Dickey–Fuller test for unit root {10}Number of obs  = 119\n/); assert.match(dr, /H0: Random walk with drift, d = 0\n\n {38}t-distribution\n/); assert.match(dr, /\np-value for Z\(t\) = 0\.0001(\n|$)/);
  assert.doesNotMatch(await out(c, 'dfuller y, noconstant'), /MacKinnon/);
  const cg = await out(c, 'corrgram y, lags(2)');
  assert.ok(cg.split('\n').some(l => l === '1        0.7701   0.7701   72.959  0.0000          |------            |------  '), cg);
  const v = await out(c, 'var y x, lags(1/3) small dfk');
  assert.match(v, /Equation           Parms      RMSE     R-sq        F       P > F\n/); assert.match(v, /\ny {21}7     1\.14377   0\.6422   32\.90971   0\.0000\n/);
  assert.match(v, /Note: Small-sample degrees-of-freedom adjustment applied when estimating\n      covariance matrix of residuals\.(\n|$)/);
  const nw = await out(c, 'newey y x, lag(3)');
  assert.match(nw, /Maximum lag = 3 {33}F\(  1,       118\) =      75\.65/);
  const a = await out(c, 'arima y, arima(1,0,1)');
  const L = a.split('\n').filter(l => l.startsWith('         L1. |')).map(l => l.slice(14).trim().split(/\s+/).map(Number));
  near(L[1][0], 0.4181353, 2e-6, 'the invertible MA, as Stata reports it');
  assert.equal(await out(c, 'generate ly = L.y'), '(1 missing value generated)');
  const q = await open(Buffer.from('t,y\n' + Array.from({ length: 8 }, (_, i) => (i + 1) + ',' + i).join('\n')), 'q.csv');
  await out(q, 'generate q = 120 + t - 1'); assert.equal(await out(q, 'format q %tq'), '');
  assert.equal(await out(q, 'tsset q'), 'Time variable: q, 1990q1 to 1991q4\n        Delta: 1 quarter');
  assert.match(String(await err(q, 'tsset q, delta(2)')), /time values with period less than delta\(\) found/);
  const p = await open(Buffer.from('id,yr,v\n1,2000,1\n1,2001,2\n1,2003,3\n2,2000,4\n2,2001,5\n2,2002,6\n'), 'p.csv');
  assert.match(await out(p, 'xtset id yr'), /2000 to 2003, but with a gap\n/);
  await out(p, 'regress v L.v'); assert.match(String(await err(p, 'estat dwatson')), /sample may not include multiple panels/);
});
