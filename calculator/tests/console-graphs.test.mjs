// Build .146: graphs typed in the console, drawn as Stata draws them, on the shipped bundle:
//   node --test calculator/tests/console-graphs.test.mjs
// histogram (Stata's bars, discrete, width(), start(), normal, kdensity), kdensity (Stata's kernels and half-width,
// normal), lowess, qnorm, pnorm, ac, pac, graph dot and twoway pcspike. The numbers are checked against what Stata's
// manuals print for its auto data ([R] histogram: bin=8, start=12, width=3.625; [R] kdensity: bandwidth = 295.7504),
// against the manuals' formulas written out again here, and the code each page prints is run back through the console.
// Data: the auto data's mpg and weight (Stata's public example data, typed in) and made-up rows.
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

async function fresh(csv) {
  const b = Buffer.from(csv), raw = await E.parseCSV(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {}), c = new C();
  c._E = E; c._raw = raw; c.jumpArm = () => {}; c.scrollToLabel = () => {}; c.flash = () => {}; c.notePush = () => {};
  c.state = { ...c.state, screen: 'work', nRows: raw.n, cols: raw.names.map((_, i) => E.profileCol(raw, i)), autoScreen: false, tab: 'one', conLog: [], cpErrs: [], cpOpen: true };
  return c;
}
// the errors and the log of this call only (the component keeps those of earlier calls)
async function run(c, text) {
  const e0 = (c.state.cpErrs || []).length, l0 = (c.state.conLog || []).length;
  c.cpRunMany(text); const t0 = Date.now();
  await new Promise(res => { const tick = () => { if (!c._cpBatch || Date.now() - t0 > 60000) return res(); setTimeout(tick, 30); }; setTimeout(tick, 30); });
  await new Promise(r => setTimeout(r, 150));
  return { errs: (c.state.cpErrs || []).slice(e0).filter(e => e.kind === 'err' && e.msg && !/^end of do-file/.test(e.msg)).map(e => e.cmd + ' → ' + e.msg), text: c.state.conLog.slice(l0).map(d => d.tbl || '').join('\n') };
}
const page0 = c => (c.state.csPages || {})[c.state.plotKind] || {};
const model = c => { const r = c.cbBuild(c.state.plotKind); return r.models[0]; };

// the auto data (sysuse auto): mpg and weight, 74 cars
const MPG = [22, 17, 22, 20, 15, 18, 26, 20, 16, 19, 14, 14, 21, 29, 16, 22, 22, 24, 19, 30, 18, 16, 17, 28, 21, 12, 12, 14, 22, 14, 15, 18, 14, 20, 21, 19, 19, 18, 19, 24, 16, 28, 34, 25, 26, 18, 18, 18, 19, 19, 19, 24, 17, 23, 25, 23, 35, 24, 21, 21, 25, 28, 30, 14, 26, 35, 18, 31, 18, 23, 41, 25, 25, 17];
const WEIGHT = [2930, 3350, 2640, 3250, 4080, 3670, 2230, 3280, 3880, 3400, 4330, 3900, 4290, 2110, 3690, 3180, 3220, 2750, 3430, 2120, 3600, 3600, 3740, 1800, 2650, 4840, 4720, 3830, 2580, 4060, 3720, 3370, 4130, 2830, 4060, 3310, 3300, 3690, 3370, 2730, 4030, 3260, 1800, 2200, 2520, 3330, 3700, 3470, 3210, 3200, 3420, 2690, 2830, 2070, 2650, 2370, 2020, 2280, 2750, 2130, 2240, 1760, 1980, 3420, 1830, 2050, 2410, 2200, 2670, 2160, 2040, 1930, 1990, 3170];
const AUTO = 'mpg,weight\n' + MPG.map((m, i) => m + ',' + WEIGHT[i]).join('\n') + '\n';

// made-up rows: a time series with some memory, a skewed number, x and y with ties, two groups
function made() {
  let s = 777; const U = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  let csv = 't,y,x,g,a,b,k\n', ar = 0;
  for (let i = 1; i <= 90; i++) { ar = 0.5 * ar + (U() - 0.5) * 2; csv += i + ',' + ar.toFixed(4) + ',' + (Math.round(U() * 20) / 2) + ',' + (U() < 0.5 ? 'A' : 'B') + ',' + (U() * 5 + 1).toFixed(2) + ',' + (U() * 5 + 2).toFixed(2) + ',' + Math.floor(U() * 6) + '\n'; }
  return csv;
}
const MADE = made();
const col = (c, v) => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

test('histogram: Stata\'s bars on the auto data ([R] histogram), discrete, width(), start() and the errors Stata gives', async () => {
  const c = await fresh(AUTO);
  let r = await run(c, 'histogram mpg');
  assert.deepEqual(r.errs, []); assert.equal(c.state.plotKind, 'hist');
  let m = model(c); assert.deepEqual([m.binSpec.k, m.binSpec.start, m.binSpec.width], [8, 12, 3.625], 'the manual prints (bin=8, start=12, width=3.625)');
  assert.equal(m.yTitle, 'Density', 'density is the default height'); assert.equal(m.bins.reduce((t, b) => t + b.c * (b.b - b.a), 0).toFixed(9), '1.000000000');
  r = await run(c, 'histogram mpg, discrete frequency'); m = model(c);
  assert.deepEqual([m.binSpec.discrete, m.binSpec.start, m.binSpec.width, m.binSpec.k], [true, 12, 1, 30], 'the manual prints (start=12, width=1)');
  assert.equal(m.bins.find(b => b.a === 17.5).c, MPG.filter(v => v === 18).length, 'the bar centred on 18 counts the cars with 18 mpg');
  assert.equal(m.bins.reduce((t, b) => t + b.c, 0), 74);
  r = await run(c, 'histogram mpg, width(5) start(10) percent'); m = model(c);
  assert.deepEqual([m.binSpec.k, m.binSpec.start, m.binSpec.width], [7, 10, 5]); assert.ok(near(m.bins.reduce((t, b) => t + b.c, 0), 100));
  // mpg 15, 20, 25 … sit on edges: they count in the bar to their right; 41 (the maximum) in the last bar
  const want = [0, 0, 0, 0, 0, 0, 0]; MPG.forEach(v => { want[Math.min(6, Math.floor((v - 10) / 5))]++; }); assert.deepEqual(m.bins.map(b => Math.round(b.c * 74 / 100)), want);
  r = await run(c, 'histogram mpg, bin(5) width(2)'); assert.ok(m = (() => { try { model(c); return null; } catch (e) { return e.message; } })(), 'bin() and width() together is an error'); assert.match(m, /may not be combined/);
  r = await run(c, 'histogram mpg, start(15)'); assert.match((() => { try { model(c); return ''; } catch (e) { return e.message; } })(), /start\(\) must be less than or equal to the smallest value/);
  // the code the page prints: Stata's own options; R with the same breaks
  r = await run(c, 'histogram mpg, discrete frequency normal'); const k = c.cpChartCmd('hist', page0(c));
  assert.equal(k.stata, 'histogram mpg, frequency discrete normal'); assert.match(k.r, /breaks = seq\(11\.5, 41\.5, length\.out = 31\), closed = "left"/); assert.match(k.r, /dnorm\(z, mean\(df\$mpg, na\.rm = TRUE\), sd\(df\$mpg, na\.rm = TRUE\)\) \* 74,/);
});

test('histogram, normal / kdensity: the curves, scaled to the bars as Stata scales them', async () => {
  const c = await fresh(AUTO), mean = MPG.reduce((a, b) => a + b, 0) / 74, sd = Math.sqrt(MPG.reduce((a, b) => a + (b - mean) ** 2, 0) / 73);
  for (const [opt, scale] of [['', 1], ['fraction', 3.625], ['percent', 362.5], ['frequency', 74 * 3.625]]) {
    const r = await run(c, 'histogram mpg, normal kdensity ' + opt); assert.deepEqual(r.errs, []);
    const m = model(c), nr = m.series.find(s => s.key === 'Normal density'), kd = m.series.find(s => s.key === 'Kernel density');
    assert.ok(nr && kd, opt + ': both curves'); assert.equal(nr.pts.length, 300); assert.equal(kd.pts.length, 300);
    const p = nr.pts[137]; assert.ok(near(p.y, scale * Math.exp(-0.5 * ((p.x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI))), opt + ': normal × ' + scale);
    // twoway kdensity: 300 points from the smallest to the largest value, Epanechnikov, Stata's half-width
    assert.equal(kd.pts[0].x, 12); assert.equal(kd.pts[299].x, 41);
    const q = [...MPG].sort((a, b) => a - b), iqr = q[55] - q[18], h = 0.9 * Math.min(sd, iqr / 1.349) / Math.pow(74, 0.2), x0 = kd.pts[150].x;
    const f = MPG.reduce((t, v) => { const z = (x0 - v) / h; return t + (Math.abs(z) < Math.sqrt(5) ? 0.75 * (1 - z * z / 5) / Math.sqrt(5) : 0); }, 0) / (74 * h);
    assert.ok(near(kd.pts[150].y, scale * f, 1e-12), opt + ': kernel density × ' + scale); assert.ok(near(m.kdeH, h, 1e-12));
  }
  const r = await run(c, 'histogram mpg'); assert.deepEqual(model(c).series, [], 'a later histogram without the options draws no curve');
});

test('kdensity: the auto data\'s half-width ([R] kdensity: 295.7504), kdensity\'s points, kernels, bwidth(), n(), normal', async () => {
  const c = await fresh(AUTO);
  let r = await run(c, 'kdensity weight'); assert.deepEqual(r.errs, []); assert.equal(c.state.plotKind, 'density');
  let m = model(c); assert.equal(m.subtitle, 'kernel = epanechnikov, bandwidth = 295.7504', 'as the manual\'s graph notes it');
  const kd = m.series[0].pts, h = m.kde.h[0]; assert.equal(kd.length, 50, 'min(N, 50) points'); assert.ok(near(kd[0].x, 1760 - h) && near(kd[49].x, 4840 + h), 'from min − h to max + h');
  // every kernel of the manual's table, against the formula written out here
  const K = { epanechnikov: z => Math.abs(z) < Math.sqrt(5) ? 0.75 * (1 - z * z / 5) / Math.sqrt(5) : 0, epan2: z => Math.abs(z) < 1 ? 0.75 * (1 - z * z) : 0, biweight: z => Math.abs(z) < 1 ? 15 / 16 * (1 - z * z) ** 2 : 0, cosine: z => Math.abs(z) < 0.5 ? 1 + Math.cos(2 * Math.PI * z) : 0, gaussian: z => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI), parzen: z => { const a = Math.abs(z); return a <= 0.5 ? 4 / 3 - 8 * z * z + 8 * a ** 3 : a <= 1 ? 8 * (1 - a) ** 3 / 3 : 0; }, rectangle: z => Math.abs(z) < 1 ? 0.5 : 0, triangle: z => Math.abs(z) < 1 ? 1 - Math.abs(z) : 0 };
  for (const kn of Object.keys(K)) {
    // kernel(epan) is the Epanechnikov kernel, as in Stata, so epan2 is typed in full
    r = await run(c, 'kdensity weight, kernel(' + (kn === 'epan2' ? kn : kn.slice(0, 4)) + ') bwidth(400) n(31)'); assert.deepEqual(r.errs, []); m = model(c); const p = m.series[0].pts;
    assert.equal(p.length, 31); assert.equal(m.subtitle, 'kernel = ' + kn + ', bandwidth = 400');
    for (const i of [3, 15, 27]) { const f = WEIGHT.reduce((t, v) => t + K[kn]((p[i].x - v) / 400), 0) / (74 * 400); assert.ok(near(p[i].y, f, 1e-12), kn + ' at point ' + i); }
  }
  r = await run(c, 'kdensity weight, gaussian normal'); m = model(c); assert.equal(m.series.length, 2); assert.match(m.subtitle, /^kernel = gaussian/);
  const nr = m.series[1], mean = WEIGHT.reduce((a, b) => a + b, 0) / 74, sd = Math.sqrt(WEIGHT.reduce((a, b) => a + (b - mean) ** 2, 0) / 73);
  assert.deepEqual(nr.pts.map(q => q.x), m.series[0].pts.map(q => q.x), 'the normal at the same points'); assert.ok(near(nr.pts[20].y, Math.exp(-0.5 * ((nr.pts[20].x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI))));
  const k = c.cpChartCmd('density', page0(c)); assert.equal(k.stata, 'kdensity weight, kernel(gaussian) normal'); assert.match(k.r, /geom_density\(kernel = "gaussian", bw = [\d.]+\)/);
  r = await run(c, 'kdensity weight, kernel(foo)'); assert.match(r.errs.join(), /kernel\(foo\) invalid/);
  r = await run(c, 'kdensity weight, by(mpg)'); assert.match(r.errs.join(), /option by\(\) not allowed/);
  r = await run(c, 'kdensity weight [pw=mpg]'); assert.match(r.errs.join(), /pweights not allowed/);
  r = await run(c, 'kdensity weight, generate(x d)'); assert.match(r.errs.join(), /generate\(\) is not available here/);
});

test('kdensity if and weights apply to that command only; twoway kdensity, by() draws a curve per group', async () => {
  const c = await fresh(MADE);
  let r = await run(c, 'kdensity a if g == "A" [aw=b]'); assert.deepEqual(r.errs, []);
  assert.deepEqual((c.state.subg.all || []).map(q => q.v), ['g']); assert.equal(c.state.weightVar, 'b');
  const nA = col(c, 'g').filter(v => v === 'A').length; assert.equal(model(c).n, nA);
  r = await run(c, 'summarize a'); assert.deepEqual(c.state.subg.all || [], [], 'the next command has no if'); assert.notEqual(c.state.weightVar, 'b');
  r = await run(c, 'twoway kdensity a, by(g)'); assert.deepEqual(r.errs, []); const m = model(c);
  assert.deepEqual(m.series.map(s => s.key).sort(), ['A', 'B']); assert.equal(m.series[0].pts.length, 300);
  assert.equal(c.cpChartCmd('density', page0(c)).stata, 'twoway kdensity a, by(g, note(""))');
});

test('lowess: Stata\'s running-line smoother ([R] lowess, Methods and formulas), its options and refusals', async () => {
  const c = await fresh(MADE), xs = col(c, 'x'), ys = col(c, 'y');
  // the manual's rule written out: rows i−k … i+k, k = ⌊(N·bwidth − 0.5)/2⌋, tricube weights, Δ = 1.0001·max distance
  const ref = (bw, mean, now) => { const o = xs.map((v, i) => i).sort((p, q) => xs[p] - xs[q] || p - q), X = o.map(i => xs[i]), Y = o.map(i => ys[i]), N = X.length, k = Math.floor((N * bw - 0.5) / 2);
    return X.map((xi, i) => { const lo = Math.max(0, i - k), hi = Math.min(N - 1, i + k), D = 1.0001 * Math.max(X[hi] - xi, xi - X[lo]); let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (let j = lo; j <= hi; j++) { const w = now ? 1 : (1 - (Math.abs(X[j] - xi) / D) ** 3) ** 3; sw += w; sx += w * X[j]; sy += w * Y[j]; }
      const mx = sx / sw, my = sy / sw; if (mean) return my; for (let j = lo; j <= hi; j++) { const w = now ? 1 : (1 - (Math.abs(X[j] - xi) / D) ** 3) ** 3; sxx += w * (X[j] - mx) ** 2; sxy += w * (X[j] - mx) * (Y[j] - my); } return my + sxy / sxx * (xi - mx); }); };
  for (const [cmd, bw, mean, now] of [['lowess y x', 0.8], ['lowess y x, bwidth(.3)', 0.3], ['lowess y x, mean', 0.8, true], ['lowess y x, noweight bw(.5)', 0.5, false, true], ['twoway (scatter y x) (lowess y x, bwidth(0.3))', 0.3]]) {
    const r = await run(c, cmd); assert.deepEqual(r.errs, [], cmd); assert.equal(c.state.plotKind, 'smooth');
    const got = model(c).series[0].pts.map(p => p.y), want = ref(bw, mean, now); assert.equal(got.length, want.length);
    assert.ok(got.every((v, i) => near(v, want[i], 1e-10)), cmd + ': the smoothed values');
  }
  let r = await run(c, 'twoway (scatter y x) (lowess y x), by(g)'); assert.equal(page0(c).group, 'g'); assert.equal(model(c).series.length, 2);
  r = await run(c, 'lowess y x, logit'); assert.match(r.errs.join(), /lowess, logit is not available here/);
  r = await run(c, 'lowess y x, bwidth(1.5)'); assert.match(r.errs.join(), /bwidth\(\) must be greater than 0 and at most 1/);
  r = await run(c, 'lowess y'); assert.match(r.errs.join(), /lowess needs two variables/);
  r = await run(c, 'lowess y g'); assert.match(r.errs.join(), /string variables not allowed/);
});

test('qnorm and pnorm: the manual\'s plotting positions i/(N+1) and the 45-degree line', async () => {
  const c = await fresh(AUTO), v = [...MPG].sort((a, b) => a - b), mean = v.reduce((a, b) => a + b, 0) / 74, sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / 73), D = E.gmLib.dist;
  let r = await run(c, 'qnorm mpg'); assert.deepEqual(r.errs, []); let m = model(c);
  assert.equal(m.points.length, 74); assert.ok(m.points.every((p, i) => near(p.y, v[i]) && near(p.x, mean + sd * D.qnorm((i + 1) / 75))));
  assert.equal(m.xTitle, 'Inverse Normal'); assert.equal(m.series[0].style, 'fit');
  r = await run(c, 'pnorm mpg if mpg > 15, grid'); assert.deepEqual(r.errs, []); m = model(c); const w = v.filter(x => x > 15), mw = w.reduce((a, b) => a + b, 0) / w.length, sw = Math.sqrt(w.reduce((a, b) => a + (b - mw) ** 2, 0) / (w.length - 1));
  assert.equal(m.points.length, w.length); assert.ok(m.points.every((p, i) => near(p.x, (i + 1) / (w.length + 1)) && near(p.y, D.pnorm((w[i] - mw) / sw))));
  assert.equal(m.yTitle, 'Normal F[(mpg-m)/s]'); assert.equal(c.cpChartCmd('pnorm', page0(c)).stata, 'pnorm mpg if mpg > 15');
  r = await run(c, 'qnorm mpg weight'); assert.match(r.errs.join(), /too many variables specified/);
  r = await run(c, 'qnorm mpg [fw=weight]'); assert.match(r.errs.join(), /weights not allowed/);
});

test('ac and pac: corrgram\'s numbers, Bartlett\'s bands and ±z/√n, lags(), level(), yw; tsset first', async () => {
  const c = await fresh(MADE);
  let r = await run(c, 'ac y'); assert.match(r.errs.join(), /time variable not set/);
  r = await run(c, 'tsset t\nac y, lags(12)'); assert.deepEqual(r.errs, []); let m = model(c);
  const x = col(c, 'y'), n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, c0 = x.reduce((a, b) => a + (b - mx) ** 2, 0), z = E.gmLib.dist.qnorm(0.975);
  const ac = Array.from({ length: 12 }, (_, k) => { let s = 0; for (let t = k + 1; t < n; t++) s += (x[t] - mx) * (x[t - k - 1] - mx); return s / c0; });
  assert.equal(m.table.length, 12); assert.ok(m.table.every((row, i) => near(row[1], ac[i], 1e-12)), 'R(v)/R(0)');
  let cum = 0; m.table.forEach((row, i) => { const se = Math.sqrt((1 + 2 * cum) / n); cum += ac[i] ** 2; assert.ok(near(row[3], z * se, 1e-12), 'Bartlett band at lag ' + (i + 1)); });
  r = await run(c, 'corrgram y, lags(12) noplot'); assert.deepEqual(r.errs, []); assert.ok(r.text.includes(ac[0].toFixed(4)), 'corrgram shows the same AC');
  r = await run(c, 'pac y, lags(6) level(90)'); m = model(c); const z9 = E.gmLib.dist.qnorm(0.95);
  assert.ok(m.table.every(row => near(row[3], z9 / Math.sqrt(n), 1e-12))); assert.match(m.subtitle, /^90% Confidence bands \[se = 1\/sqrt\(n\)\]/);
  // the regression-based PAC: lag 2 is the coefficient on L2 in y on L1 L2 and a constant (written out with the normal equations)
  const pac2 = (() => { const rows = []; for (let t = 2; t < n; t++) rows.push([1, x[t - 1], x[t - 2], x[t]]); const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], bv = [0, 0, 0]; rows.forEach(rw => { for (let i = 0; i < 3; i++) { bv[i] += rw[i] * rw[3]; for (let j = 0; j < 3; j++) A[i][j] += rw[i] * rw[j]; } });
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const f = A[j][i] / A[i][i]; for (let k = i; k < 3; k++) A[j][k] -= f * A[i][k]; bv[j] -= f * bv[i]; } const sol = [0, 0, 0]; for (let i = 2; i >= 0; i--) { let s = bv[i]; for (let k = i + 1; k < 3; k++) s -= A[i][k] * sol[k]; sol[i] = s / A[i][i]; } return sol[2]; })();
  assert.ok(near(m.table[1][1], pac2, 1e-10), 'PAC at lag 2');
  r = await run(c, 'pac y, lags(6) yw'); m = model(c); const phi22 = (ac[1] - ac[0] ** 2) / (1 - ac[0] ** 2);
  assert.ok(near(m.table[0][1], ac[0], 1e-12) && near(m.table[1][1], phi22, 1e-12), 'Yule–Walker: the first PAC is the first AC');
  assert.deepEqual(c.cpChartCmd('pac', page0(c)).stata.split('\n'), ['tsset t', 'pac y, lags(6) yw']);
  // a confidence level set in Settings goes into the code (Stata's default is 95)
  c.setState({ alphaSel: '0.1' }); assert.deepEqual(c.cpChartCmd('ac', { x: 'y' }).stata.split('\n'), ['tsset t', 'ac y, level(90)']); c.setState({ alphaSel: '' });
  r = await run(c, 'ac y, generate(r)'); assert.match(r.errs.join(), /generate\(\) is not available here/);
  r = await run(c, 'ac y, yw'); assert.match(r.errs.join(), /option yw not allowed/);
  r = await run(c, 'corrgram y, lags(4) yw'); assert.deepEqual(r.errs, [], 'corrgram, yw runs now');
});

test('graph dot, twoway pcspike: the dot chart, the dumbbell, the slope chart of group means and the paired chart', async () => {
  const c = await fresh(MADE);
  let r = await run(c, 'graph dot (mean) a, over(g)'); assert.deepEqual(r.errs, []); assert.equal(c.state.plotKind, 'dot'); assert.deepEqual([page0(c).x, page0(c).stat, page0(c).y], ['g', 'mean', 'a']);
  const g = col(c, 'g'), a = col(c, 'a'), b = col(c, 'b'), mA = a.filter((_, i) => g[i] === 'A').reduce((p, q) => p + q, 0) / g.filter(v => v === 'A').length;
  const m = model(c); assert.ok(m.cats.map(String).includes('A'));
  r = await run(c, 'graph dot (mean) a b, over(g)'); assert.deepEqual(r.errs, []); assert.equal(c.state.plotKind, 'dumbbell'); const pa = model(c).pts.find(p => p.label === 'A'); assert.ok(near(pa.before, mA));
  r = await run(c, 'graph dot (count), over(g)'); assert.equal(page0(c).stat, 'count');
  r = await run(c, 'graph dot (mean) a'); assert.match(r.errs.join(), /graph dot is drawn here with over\(\)/);
  // the slope chart's code: preserve, collapse, the pcspike lines, restore — run back, it opens the same chart
  c.setState({ plotKind: 'slope', csPages: { slope: { x: 'g', lo: 'a', y: 'b' } } }); const code = c.cpChartCmd('slope', { x: 'g', lo: 'a', y: 'b' });
  assert.match(code.stata, /^preserve\ncollapse \(mean\) a b, by\(g\)\ngenerate _first = 0\ngenerate _second = 1\ntwoway \(pcspike a _first b _second\)/);
  const c2 = await fresh(MADE); r = await run(c2, code.stata); assert.deepEqual(r.errs, []); assert.equal(c2.state.plotKind, 'slope'); assert.deepEqual(page0(c2), { x: 'g', lo: 'a', y: 'b' });
  assert.equal(c2._raw.n, 90, 'restore put the rows back'); assert.ok(near(model(c2).pts.find(p => p.label === 'A').before, mA));
  const c3 = await fresh(MADE); r = await run(c3, c.cpChartCmd('paired', { x: 'a', y: 'b' }).stata); assert.deepEqual(r.errs, []); assert.equal(c3.state.plotKind, 'paired'); assert.ok(!c3._raw.names.includes('_before'));
  r = await run(c3, 'twoway (pcspike a x b x)'); assert.match(r.errs.join(), /A spike at each row's own x is not drawn/);
});

test('every new or changed chart: the page\'s Stata code, run in the console, opens the same chart', async () => {
  const cases = [['hist', { x: 'y', stat: 'density', curve: 'both' }], ['hist', { x: 'k', stat: 'fraction', discrete: 'yes', curve: 'kdensity' }], ['hist', { x: 'y', stat: 'percent', width: '0.5', start: '-3' }], ['hist', { x: 'y', stat: 'count', bins: '7' }],
    ['density', { x: 'y' }], ['density', { x: 'y', normal: true, kernel: 'triangle', bw: '0.4' }], ['density', { x: 'y', group: 'g' }], ['smooth', { x: 'x', y: 'y', lbw: '0.5', lmean: true }], ['smooth', { x: 'x', y: 'y', group: 'g' }],
    ['qnorm', { x: 'y' }], ['pnorm', { x: 'a' }], ['ac', { x: 'y', lags: '9' }], ['pac', { x: 'y', yw: true, level: '90' }], ['slope', { x: 'g', lo: 'a', y: 'b' }], ['dumbbell', { x: 'g', lo: 'a', y: 'b' }], ['paired', { x: 'a', y: 'b' }], ['dot', { x: 'g', stat: 'mean', y: 'a' }]];
  const keys = { hist: ['x', 'stat', 'bins', 'width', 'start', 'curve'], density: ['x', 'group', 'kernel', 'bw', 'normal'], smooth: ['x', 'y', 'group', 'lbw', 'lmean'], qnorm: ['x'], pnorm: ['x'], ac: ['x', 'lags', 'level'], pac: ['x', 'lags', 'level', 'yw'], slope: ['x', 'lo', 'y'], dumbbell: ['x', 'lo', 'y'], paired: ['x', 'y'], dot: ['x', 'stat', 'y'] };
  const norm = v => v === undefined || v === false || v === '' || v === null ? '' : String(v), problems = [];
  const c = await fresh(MADE); await run(c, 'tsset t');
  for (const [k, cfg] of cases) {
    c.setState({ tab: 'plots', plotKind: k, csPages: { [k]: cfg } }); c.clearMemo();
    const code = c.cpChartCmd(k, c.cbC()), d = await fresh(MADE), r = await run(d, 'tsset t\n' + code.stata), got = page0(d);
    if (r.errs.length) { problems.push(k + ': ' + r.errs[0]); continue; }
    if (d.state.plotKind !== k) { problems.push(k + ': opened ' + d.state.plotKind); continue; }
    for (const q of keys[k]) if (norm(got[q]) !== norm(cfg[q])) problems.push(k + ' ' + JSON.stringify(cfg) + ': ' + q + ' ' + norm(got[q]) + ' ≠ ' + norm(cfg[q]));
    // the same numbers: the chart's table
    try { const t1 = JSON.stringify(c.cbBuild(k).models[0].table), t2 = JSON.stringify(d.cbBuild(k).models[0].table); if (t1 !== t2) problems.push(k + ' ' + JSON.stringify(cfg) + ': the chart\'s numbers differ'); } catch (e) { problems.push(k + ': ' + e.message); }
  }
  assert.deepEqual(problems, []);
});
