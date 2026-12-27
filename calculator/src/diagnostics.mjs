// ---- GM26 regression diagnostics (build .130) ----
// Stata's regress postestimation diagnostics, computed from the design of a fitted linear model (the kept columns,
// constant included). Formulas as in the Stata 19 manual ([R] regress postestimation, Methods and formulas) and checked
// against Stata 19's stored results (tests/stata-cert) and R (stats::influence.measures, lmtest::bptest, resettest):
//   dgInfluence   leverage, standardized and studentized residuals, Cook's distance, DFITS, COVRATIO, Welsch distance,
//                 DFBETA (scaled, Stata's dfbeta()), the residual's standard error (stdr)
//   dgHettest     estat hettest: Breusch–Pagan / Cook–Weisberg, normal (ESS/2), iid (N·R²) or F; one test per
//                 variable for mtest()
//   dgSzroeter    estat szroeter: Szroeter's rank test, ranks standardized by their own variance (ties included)
//   dgOvtest      estat ovtest: Ramsey's RESET, powers 2–4 of the fitted values (or of each regressor, rhs)
//   dgImtest      estat imtest: Cameron & Trivedi's decomposition (White's test is its first term)
//   dgAvplot      the added-variable plot of one column; dgMtest the p-value adjustments of mtest()
// Uses lsqQR, pChi2 and pF of the engine.

// least squares (weighted with w, if given) with the collinear columns dropped (later ones first, as Stata omits
// them): kept column indices, b, (X'WX)^-1, the residual sum of squares
export function dgLs(X, y, cols0, w) {
  let cols = cols0 ? cols0.slice() : (X.length ? Array.from(X[0], (_, j) => j) : []);
  for (let guard = 0; guard < 200; guard++) {
    const q = lsqQR(cols.length);
    for (let i = 0; i < X.length; i++) q.add(cols.map(j => X[i][j]), y[i], w ? w[i] : 1);
    const s = q.solve(1e-9);
    if (!s.aliased || !s.aliased.length) return { cols, b: s.b, inv: s.inv, rss: s.rss };
    const drop = new Set(s.aliased); cols = cols.filter((_, a) => !drop.has(a));
    if (!cols.length) return { cols, b: new Float64Array(0), inv: [], rss: y.reduce((t, v, i) => t + (w ? w[i] : 1) * v * v, 0) };
  }
  throw new Error('dgLs: the design could not be reduced to full rank');
}
const dgSum = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };
const dgTss = (y, w) => { let sw = 0, m = 0; for (let i = 0; i < y.length; i++) { const wi = w ? w[i] : 1; sw += wi; m += wi * y[i]; } m /= sw; let s = 0; for (let i = 0; i < y.length; i++) s += (w ? w[i] : 1) * (y[i] - m) * (y[i] - m); return s; };
// an auxiliary regression of v on Z with a constant (weighted with w, if given): the explained sum of squares, R², the
// residual sum of squares and the number of Z columns kept (collinear ones dropped)
function dgAux(v, Z, w) {
  const n = v.length, X = Z.map(z => { const r = new Float64Array(z.length + 1); r[0] = 1; for (let j = 0; j < z.length; j++) r[j + 1] = z[j]; return r; });
  const f = dgLs(X, v, null, w), tss = dgTss(v, w), q = f.cols.filter(j => j > 0).length;
  return { ess: tss - f.rss, r2: tss > 0 ? 1 - f.rss / tss : 0, rss: f.rss, df: q, n, keep: f.cols.filter(j => j > 0).map(j => j - 1) };
}

// influence statistics of the rows of a linear fit. X: rows of the kept columns (constant included), y; o.w: frequency
// weights, each row standing for w equal rows (build .159): the statistics of one of them
export function dgInfluence(X, y, o = {}) {
  const m = X.length, n = o.w ? dgSum(o.w) : m, f = dgLs(X, y, null, o.w || null); if (f.cols.length !== (X[0] ? X[0].length : 0)) throw new Error('the design is collinear');
  const k = f.cols.length, inv = f.inv, b = f.b, df = n - k, s2 = f.rss / df, s = Math.sqrt(s2);
  const h = new Float64Array(m), e = new Float64Array(m), fit = new Float64Array(m), rsta = new Float64Array(m), rstu = new Float64Array(m), cook = new Float64Array(m), dfits = new Float64Array(m), cov = new Float64Array(m), wel = new Float64Array(m), stdr = new Float64Array(m), si = new Float64Array(m);
  for (let i = 0; i < m; i++) {
    const x = X[i]; let xb = 0, hi = 0;
    for (let a = 0; a < k; a++) { xb += x[a] * b[a]; let t = 0; const ra = inv[a]; for (let c = 0; c < k; c++) t += ra[c] * x[c]; hi += x[a] * t; }
    const ei = y[i] - xb, om = 1 - hi; fit[i] = xb; e[i] = ei; h[i] = hi;
    const s2i = (df * s2 - ei * ei / om) / (df - 1); si[i] = s2i > 0 ? Math.sqrt(s2i) : NaN;
    stdr[i] = s * Math.sqrt(om); rsta[i] = om > 1e-12 ? ei / (s * Math.sqrt(om)) : NaN; rstu[i] = om > 1e-12 ? ei / (si[i] * Math.sqrt(om)) : NaN;
    cook[i] = om > 1e-12 ? ei * ei * hi / (k * s2 * om * om) : NaN; dfits[i] = rstu[i] * Math.sqrt(hi / om);
    cov[i] = om > 1e-12 ? Math.pow(s2i / s2, k) / om : NaN; wel[i] = dfits[i] * Math.sqrt((n - 1) / om);
  }
  // DFBETA of column j (Stata's dfbeta(), R's dfbetas): (b - b(i))_j scaled by the standard error of b_j without row i
  // (computed per column when asked: ((X'X)^-1 x_i)_j e_i / (1 - h_i), in standard errors without row i)
  const dfbeta = j => { const sj = Math.sqrt(inv[j][j]), rj = inv[j], out = new Float64Array(m); for (let i = 0; i < m; i++) { const om = 1 - h[i], x = X[i]; let t = 0; for (let c = 0; c < k; c++) t += rj[c] * x[c]; out[i] = om > 1e-12 ? t * e[i] / (om * si[i] * sj) : NaN; } return out; };
  return { n, k, b, inv, rss: f.rss, s, h, e, fit, rstandard: rsta, rstudent: rstu, cooksd: cook, dfits, covratio: cov, welsch: wel, stdr, dfbeta };
}

// p-values of several tests adjusted for multiple testing, as Stata's mtest(): bonferroni, holm, sidak, noadjust
export function dgMtest(ps, how) {
  const m = ps.length, h = String(how || 'noadjust').toLowerCase();
  if (/^b/.test(h)) return ps.map(p => Math.min(1, m * p));
  if (/^s/.test(h)) return ps.map(p => 1 - Math.pow(1 - p, m));
  if (/^h/.test(h)) { const ord = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = new Array(m); let run = 0; ord.forEach(([p, i], r) => { run = Math.max(run, Math.min(1, (m - r) * p)); out[i] = run; }); return out; }
  return ps.slice();
}

// estat hettest: e residuals, Z rows of the variables of the variance (fitted values by default). o.mode: 'normal'
// (Breusch–Pagan / Cook–Weisberg, ESS/2 of e²/σ̂² on Z), 'iid' (Koenker: N·R² of e² on Z) or 'fstat' (F of Z in e² on Z).
// o.w: analytic weights (summing to n), as Stata after regress [aw=]: σ̂² = Σ w e² / n and the auxiliary regression
// weighted (checked against Stata 19 for the normal form only); or frequency weights, summing to the observations (the sum is a whole number in both)
export function dgHettest(e, Z, o = {}) {
  const w = o.w || null, n = w ? Math.round(dgSum(w)) : e.length, mode = o.mode || 'normal'; let ss = 0; for (let i = 0; i < e.length; i++) ss += (w ? w[i] : 1) * e[i] * e[i];
  const s2 = ss / n, v = Float64Array.from(e, x => mode === 'normal' ? x * x / s2 : x * x), A = dgAux(v, Z, w);
  if (mode === 'fstat') { const df2 = n - A.df - 1, F = (A.ess / A.df) / (A.rss / df2); return { F, df: A.df, df_r: df2, p: pF(F, A.df, df2), keep: A.keep }; }
  const chi2 = mode === 'normal' ? A.ess / 2 : n * A.r2;
  return { chi2, df: A.df, p: pChi2(chi2, A.df), keep: A.keep };
}

// average ranks (ties share the mean of their ranks)
export function dgRanks(x) {
  const n = x.length, ix = Array.from({ length: n }, (_, i) => i).sort((a, b) => x[a] - x[b]), r = new Float64Array(n);
  for (let i = 0; i < n;) { let j = i; while (j + 1 < n && x[ix[j + 1]] === x[ix[i]]) j++; const m = (i + j) / 2 + 1; for (let q = i; q <= j; q++) r[ix[q]] = m; i = j + 1; }
  return r;
}
// estat szroeter, one variable: h = ranks of x; Q² = n (Σh e²/Σe² - h̄)² / (2 var(h)), var(h) the variance of the
// ranks (divisor n), which is (n² - 1)/12 without ties
export function dgSzroeter(e, x) {
  const n = e.length, h = dgRanks(x); let se2 = 0, she2 = 0, hb = 0; for (let i = 0; i < n; i++) { const e2 = e[i] * e[i]; se2 += e2; she2 += h[i] * e2; hb += h[i]; }
  hb /= n; let vh = 0; for (let i = 0; i < n; i++) vh += (h[i] - hb) * (h[i] - hb); vh /= n;
  if (!(vh > 0)) return { chi2: NaN, df: 1, p: NaN };
  const d = she2 / se2 - hb, chi2 = n * d * d / (2 * vh);
  return { chi2, df: 1, p: pChi2(chi2, 1) };
}

// estat ovtest: X rows (constant included), y, the fitted values; adds powers 2–4 of the standardized fitted values
// (rhs: of each non-constant column) and tests them with F; o.w: analytic weights (weighted least squares, as Stata)
// or frequency weights (o.fw: the standardization counts them too)
export function dgOvtest(X, y, fit, o = {}) {
  const n = o.w ? Math.round(dgSum(o.w)) : X.length, k0 = X[0].length, std = a => { let m = 0, v = 0; const c = i => o.fw ? o.w[i] : 1; for (let i = 0; i < a.length; i++) m += c(i) * a[i] / n; for (let i = 0; i < a.length; i++) v += c(i) * (a[i] - m) * (a[i] - m); const sd = Math.sqrt(v / (n - 1)) || 1; return Float64Array.from(a, t => (t - m) / sd); };
  let add;
  if (o.rhs) { const cons = o.cons != null ? o.cons : -1; add = []; for (let j = 0; j < k0; j++) { if (j === cons) continue; const z = std(X.map(r => r[j])); add.push(z.map(t => t * t), z.map(t => t * t * t), z.map(t => t * t * t * t)); } }
  else { const z = std(fit); add = [z.map(t => t * t), z.map(t => t * t * t), z.map(t => t * t * t * t)]; }
  const w = o.w || null, f0 = dgLs(X, y, null, w), XX = X.map((r, i) => { const a = new Float64Array(k0 + add.length); a.set(r); add.forEach((c, j) => { a[k0 + j] = c[i]; }); return a; });
  const f1 = dgLs(XX, y, null, w), q = f1.cols.length - f0.cols.length, df2 = n - f1.cols.length, F = ((f0.rss - f1.rss) / q) / (f1.rss / df2);
  return { F, df: q, df_r: df2, p: pF(F, q, df2) };
}

// estat imtest: X1 rows (constant included; cons = its column), e residuals. Cameron & Trivedi's decomposition:
// heteroskedasticity N·R² of e² on the distinct products of the regressors (White's test), skewness N·uncentered R² of
// He3(e/σ̂) on X1, kurtosis (Σ He4)²/Σ He4², with σ̂² = Σe²/N
export function dgImtest(X1, e, cons) {
  const n = X1.length, k = X1[0].length, xs = []; for (let j = 0; j < k; j++) if (j !== cons) xs.push(j);
  const Z = X1.map(r => { const z = []; for (const j of xs) z.push(r[j]); for (let a = 0; a < xs.length; a++) for (let b = a; b < xs.length; b++) z.push(r[xs[a]] * r[xs[b]]); return z; });
  const e2 = Float64Array.from(e, x => x * x), H = dgAux(e2, Z), het = { chi2: n * H.r2, df: H.df };
  let ss = 0; for (const x of e) ss += x * x; const sd = Math.sqrt(ss / n), z = Float64Array.from(e, x => x / sd);
  const h3 = Float64Array.from(z, t => t * t * t - 3 * t), h4 = Float64Array.from(z, t => t * t * t * t - 6 * t * t + 3);
  const fS = dgLs(X1, h3), s3 = dgSum(h3.map(t => t * t)), skew = { chi2: n * (s3 - fS.rss) / s3, df: xs.length };
  const s4 = dgSum(h4), kurt = { chi2: s4 * s4 / dgSum(h4.map(t => t * t)), df: 1 };
  const all = [het, skew, kurt]; all.forEach(c => { c.p = pChi2(c.chi2, c.df); });
  const total = { chi2: het.chi2 + skew.chi2 + kurt.chi2, df: het.df + skew.df + kurt.df }; total.p = pChi2(total.chi2, total.df);
  return { het, skew, kurt, total, white: het };
}

// the added-variable plot of column j: y and x_j each purged of the other columns; the slope is b_j
export function dgAvplot(X, y, j) {
  const n = X.length, k = X[0].length, others = []; for (let a = 0; a < k; a++) if (a !== j) others.push(a);
  const O = X.map(r => others.map(a => r[a])), xj = X.map(r => r[j]);
  const res = v => { const f = dgLs(O, v), out = new Float64Array(n); for (let i = 0; i < n; i++) { let t = 0; f.cols.forEach((c, q) => { t += O[i][c] * f.b[q]; }); out[i] = v[i] - t; } return out; };
  const ey = res(y), ex = res(xj); let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += ex[i] * ey[i]; sxx += ex[i] * ex[i]; }
  return { ex, ey, b: sxx > 0 ? sxy / sxx : NaN };
}
