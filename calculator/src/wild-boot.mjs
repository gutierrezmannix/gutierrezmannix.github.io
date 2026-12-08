// ---- GM26 wild cluster bootstrap (build .126) ----
// The wild cluster restricted bootstrap (WCR) for one coefficient of a linear regression, as Cameron, Gelbach and
// Miller (2008) proposed it and as Stata's boottest (Roodman, MacKinnon, Nielsen and Webb 2019), Stata 18's
// wildbootstrap and R's fwildclusterboot compute it. It is the check that clustered standard errors need when the
// clusters are few (states, countries, schools): with 10–40 clusters the usual clustered t test rejects too often.
//
// For the hypothesis b_k = r the model is refitted with b_k fixed at r; each bootstrap sample keeps that fit and
// multiplies the residuals of every cluster by one random weight v_g (Rademacher ±1, Webb's six points, Mammen's two
// points or a standard normal). The t statistic of each sample uses the clustered (CR1) standard error, as the
// original one does. Conventions, as boottest and fwildclusterboot:
//   - B draws, the original sample not among them; with Rademacher weights and 2^G <= B, all 2^G sign patterns are
//     used instead (full enumeration), so the result is exact and needs no seed
//   - symmetric p = share of draws with |t*| > |t|; equal-tailed p = 2 min(share t* > t, share t* < t)
//   - the confidence interval is every r whose p-value is above 1 − level (the test inverted), found with the same draws
//   - weights (aweight, pweight) enter as weighted least squares: rows multiplied by sqrt(w)
// Everything is written as a function of r: each draw keeps five numbers, so p(r) for a new r costs one pass over the
// draws and the interval is found by bisection on p(r). One draw costs O(G·k) (or O(G²) when the clusters are fewer
// than the coefficients), so 9,999 draws of a model with 50 clusters and 20 coefficients take a fraction of a second.

const WB_WEBB = [-Math.sqrt(1.5), -1, -Math.sqrt(0.5), Math.sqrt(0.5), 1, Math.sqrt(1.5)];
const WB_M1 = (1 - Math.sqrt(5)) / 2, WB_M2 = (1 + Math.sqrt(5)) / 2, WB_MP = (Math.sqrt(5) + 1) / (2 * Math.sqrt(5));

// xoshiro128** seeded through splitmix32: the same seed gives the same draws in every browser
export function wbRng(seed) {
  let s = (Math.floor(Math.abs(Number(seed) || 0)) >>> 0) || 0x2545F491;
  const sm = () => { s = (s + 0x9E3779B9) >>> 0; let z = s; z = Math.imul(z ^ (z >>> 16), 0x85EBCA6B) >>> 0; z = Math.imul(z ^ (z >>> 13), 0xC2B2AE35) >>> 0; return (z ^ (z >>> 16)) >>> 0; };
  let a = sm(), b = sm(), c = sm(), d = sm();
  const rotl = (x, k) => ((x << k) | (x >>> (32 - k))) >>> 0;
  const u32 = () => { const r = Math.imul(rotl(Math.imul(b, 5) >>> 0, 7), 9) >>> 0, t = (b << 9) >>> 0; c ^= a; d ^= b; b ^= c; a ^= d; c ^= t; d = rotl(d, 11); return r; };
  return { u32, unif: () => (u32() + 0.5) / 4294967296 };
}

export const WB_TYPES = { rademacher: 'Rademacher', webb: 'Webb', mammen: 'Mammen', normal: 'normal' };

// the draws: a function that fills v (length G) for draw b, and how many draws there are
export function wbDraws(G, B, type, seed) {
  type = WB_TYPES[type] ? type : 'rademacher';
  if (type === 'rademacher' && G <= 30 && Math.pow(2, G) <= B) {
    const n = Math.pow(2, G);
    return { B: n, type, enumerated: true, fill: (v, b) => { for (let g = 0; g < G; g++) v[g] = Math.floor(b / Math.pow(2, g)) % 2 ? -1 : 1; } };
  }
  const R = wbRng(seed);
  const one = type === 'rademacher' ? () => (R.u32() >>> 31 ? 1 : -1)
    : type === 'webb' ? () => WB_WEBB[Math.floor(R.unif() * 6)]
      : type === 'mammen' ? () => (R.unif() < WB_MP ? WB_M1 : WB_M2)
        : (() => { let spare = null; return () => { if (spare != null) { const z = spare; spare = null; return z; } const u1 = R.unif(), u2 = R.unif(), m = Math.sqrt(-2 * Math.log(u1)); spare = m * Math.sin(2 * Math.PI * u2); return m * Math.cos(2 * Math.PI * u2); }; })();
  return { B, type, enumerated: false, fill: v => { for (let g = 0; g < G; g++) v[g] = one(); } };
}

// the inverse of a symmetric positive definite matrix (Cholesky); null when it is singular
function wbSpdInv(A, p) {
  const L = Array.from({ length: p }, () => new Float64Array(p));
  for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) {
    let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
    if (i === j) { if (!(s > 1e-12 * Math.max(1, Math.abs(A[i][i])))) return null; L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j];
  }
  const Li = Array.from({ length: p }, () => new Float64Array(p));
  for (let i = 0; i < p; i++) { Li[i][i] = 1 / L[i][i]; for (let j = 0; j < i; j++) { let s = 0; for (let k = j; k < i; k++) s -= L[i][k] * Li[k][j]; Li[i][j] = s / L[i][i]; } }
  const out = Array.from({ length: p }, () => new Float64Array(p));
  for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) { let s = 0; for (let k = i; k < p; k++) s += Li[k][i] * Li[k][j]; out[i][j] = s; out[j][i] = s; }
  return out;
}

// the p-value of r from the stored draws. The data's t(r) is computed as the draw with every weight 1 (that draw
// reproduces the sample), so the draws with all weights +1 and all −1 tie with it exactly and are not counted, as in
// boottest and fwildclusterboot; a tie closer than 1e-12 of t counts as one too
function wbPval(D, r, ptype) {
  const tOf = (n0, n1, q0, q1, q2) => (n0 - r * n1) / Math.sqrt(D.f * (q0 - 2 * r * q1 + r * r * q2));
  const O = D.one, t = tOf(O[0], O[1], O[2], O[3], O[4]), tol = 1e-12 * Math.max(1, Math.abs(t)), at = Math.abs(t);
  let gt = 0, lt = 0, ab = 0, valid = 0;
  for (let i = 0; i < D.B; i++) {
    const den = D.f * (D.Q0[i] - 2 * r * D.Q1[i] + r * r * D.Q2[i]); if (!(den > 0)) continue;
    const ts = (D.n0[i] - r * D.n1[i]) / Math.sqrt(den); valid++;
    if (ts > t + tol) gt++; else if (ts < t - tol) lt++;
    if (Math.abs(ts) > at + tol) ab++;
  }
  if (!valid) return { p: NaN, t, valid };
  const p = ptype === 'equaltail' ? Math.min(1, 2 * Math.min(gt, lt) / valid) : ptype === 'upper' ? gt / valid : ptype === 'lower' ? lt / valid : ab / valid;
  return { p, t, valid };
}

// the edge of the interval on one side: the r where p(r) first falls to alpha or below, moving away from the estimate
function wbEdge(D, alpha, ptype, dir) {
  const inside = r => wbPval(D, r, ptype).p > alpha;
  let lo = D.b, step = D.se, hi = null;
  for (let j = 0; j < 200; j++) { const r = D.b + dir * step * Math.pow(2, j / 2); if (!inside(r)) { hi = r; break; } lo = r; }
  if (hi == null) return dir * Infinity;
  const tol = 1e-13 * (Math.abs(D.b) + D.se);
  for (let it = 0; it < 300 && Math.abs(hi - lo) > tol; it++) { const m = (lo + hi) / 2; if (inside(m)) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// o: { X: rows (array of arrays, the constant included as a column), y, w (or null), cl (cluster of each row),
//      coefs: indices to test, r: the value under the null (0), B (9999), type ('rademacher'), seed, level (0.95),
//      ptype ('symmetric' | 'equaltail' | 'upper' | 'lower'), ci (true), draws (an explicit G×B list, for checks) }
export function wildClusterBoot(o) {
  const X0 = o.X || [], n = X0.length, p = n ? X0[0].length : 0, w = o.w || null;
  if (!n || !p) return { error: 'no rows to bootstrap.' };
  const gid = new Int32Array(n), gmap = new Map();
  for (let i = 0; i < n; i++) { const key = String(o.cl[i]); let g = gmap.get(key); if (g === undefined) { g = gmap.size; gmap.set(key, g); } gid[i] = g; }
  const G = gmap.size;
  if (G < 2) return { error: 'the wild cluster bootstrap needs at least 2 clusters.' };
  if (n <= p) return { error: 'more coefficients than rows.' };
  // rows times sqrt(w); columns scaled to unit root mean square (t statistics do not change; estimates are scaled back)
  const sc = new Float64Array(p);
  for (let j = 0; j < p; j++) { let s = 0; for (let i = 0; i < n; i++) { const x = X0[i][j] * (w ? Math.sqrt(w[i]) : 1); s += x * x; } sc[j] = s > 0 ? Math.sqrt(s / n) : 1; }
  const X = new Float64Array(n * p), y = new Float64Array(n);
  for (let i = 0; i < n; i++) { const sw = w ? Math.sqrt(w[i]) : 1; y[i] = o.y[i] * sw; for (let j = 0; j < p; j++) X[i * p + j] = X0[i][j] * sw / sc[j]; }
  const A = Array.from({ length: p }, () => new Float64Array(p)), Xy = new Float64Array(p);
  for (let i = 0; i < n; i++) { const o2 = i * p; for (let a = 0; a < p; a++) { const xa = X[o2 + a]; Xy[a] += xa * y[i]; for (let c = 0; c <= a; c++) A[a][c] += xa * X[o2 + c]; } }
  for (let a = 0; a < p; a++) for (let c = 0; c < a; c++) A[c][a] = A[a][c];
  const Ai = wbSpdInv(A, p); if (!Ai) return { error: 'the predictors are collinear.' };
  const b = new Float64Array(p); for (let a = 0; a < p; a++) { let s = 0; for (let c = 0; c < p; c++) s += Ai[a][c] * Xy[c]; b[a] = s; }
  // CR1 standard errors, as Stata's regress, vce(cluster): f = G/(G−1) · (N−1)/(N−k)
  const f = (G / (G - 1)) * ((n - 1) / (n - p)), S = Array.from({ length: G }, () => new Float64Array(p));
  for (let i = 0; i < n; i++) { const o2 = i * p; let fit = 0; for (let a = 0; a < p; a++) fit += X[o2 + a] * b[a]; const u = y[i] - fit, Sg = S[gid[i]]; for (let a = 0; a < p; a++) Sg[a] += X[o2 + a] * u; }
  const seOf = k => { let s = 0; for (let g = 0; g < G; g++) { let q = 0; for (let a = 0; a < p; a++) q += Ai[k][a] * S[g][a]; s += q * q; } return Math.sqrt(f * s); };
  const level = o.level > 0 && o.level < 1 ? o.level : 0.95, alpha = 1 - level, ptype = o.ptype || 'symmetric';
  const dr = o.draws ? { B: o.draws.length, type: o.type || 'explicit', enumerated: false, fill: (v, bi) => { for (let g = 0; g < G; g++) v[g] = o.draws[bi][g]; } } : wbDraws(G, Math.max(1, Math.round(o.B || 9999)), o.type || 'rademacher', o.seed == null ? 1 : o.seed);
  const coefs = (o.coefs && o.coefs.length ? o.coefs : Array.from({ length: p }, (_, k) => k)).filter(k => k >= 0 && k < p);
  const results = [], v = new Float64Array(G);
  for (const k of coefs) {
    // the fit with b_k fixed: residuals u(r) = u0 − r·ux, from the regression of y and of x_k on the other columns
    const keep = []; for (let j = 0; j < p; j++) if (j !== k) keep.push(j);
    const m = keep.length, Ak = Array.from({ length: m }, (_, a) => Float64Array.from(keep, (jj) => Ai[keep[a]][jj] - Ai[keep[a]][k] * Ai[k][jj] / Ai[k][k]));
    const cy = new Float64Array(m), cx = new Float64Array(m);
    for (let a = 0; a < m; a++) { let sy = 0, sx = 0; for (let c = 0; c < m; c++) { sy += Ak[a][c] * Xy[keep[c]]; sx += Ak[a][c] * A[keep[c]][k]; } cy[a] = sy; cx[a] = sx; }
    const a = Float64Array.from({ length: p }, (_, j) => Ai[j][k]);
    const S0 = Array.from({ length: G }, () => new Float64Array(p)), Sx = Array.from({ length: G }, () => new Float64Array(p)), H = Array.from({ length: G }, () => new Float64Array(p));
    for (let i = 0; i < n; i++) {
      const o2 = i * p; let u0 = y[i], ux = X[o2 + k], xa = 0;
      for (let c = 0; c < m; c++) { const xj = X[o2 + keep[c]]; u0 -= xj * cy[c]; ux -= xj * cx[c]; }
      for (let j = 0; j < p; j++) xa += X[o2 + j] * a[j];
      const g = gid[i], s0 = S0[g], sx = Sx[g], hg = H[g];
      for (let j = 0; j < p; j++) { const xj = X[o2 + j]; s0[j] += xj * u0; sx[j] += xj * ux; hg[j] += xj * xa; }
    }
    const al0 = new Float64Array(G), alx = new Float64Array(G), M = Array.from({ length: G }, () => new Float64Array(p));
    for (let g = 0; g < G; g++) { let s0 = 0, sx = 0; for (let j = 0; j < p; j++) { s0 += a[j] * S0[g][j]; sx += a[j] * Sx[g][j]; } al0[g] = s0; alx[g] = sx; for (let j = 0; j < p; j++) { let s = 0; for (let c = 0; c < p; c++) s += Ai[j][c] * H[g][c]; M[g][j] = s; } }
    const small = G <= 2 * p; let M0 = null, Mx = null;
    if (small) { M0 = Array.from({ length: G }, () => new Float64Array(G)); Mx = Array.from({ length: G }, () => new Float64Array(G)); for (let g = 0; g < G; g++) for (let j = 0; j < G; j++) { let s0 = 0, sx = 0; for (let c = 0; c < p; c++) { s0 += M[g][c] * S0[j][c]; sx += M[g][c] * Sx[j][c]; } M0[g][j] = s0; Mx[g][j] = sx; } }
    const B = dr.B, D = { b: b[k], se: seOf(k), f, B, n0: new Float64Array(B), n1: new Float64Array(B), Q0: new Float64Array(B), Q1: new Float64Array(B), Q2: new Float64Array(B) };
    const u0 = new Float64Array(p), ux = new Float64Array(p), fresh = o.draws || dr.enumerated ? null : wbDraws(G, B, dr.type, o.seed == null ? 1 : o.seed);
    const oneDraw = () => {
      let n0 = 0, n1 = 0, q0 = 0, q1 = 0, q2 = 0;
      for (let g = 0; g < G; g++) { n0 += v[g] * al0[g]; n1 += v[g] * alx[g]; }
      if (small) for (let g = 0; g < G; g++) { let c0 = v[g] * al0[g], c1 = v[g] * alx[g]; const r0 = M0[g], r1 = Mx[g]; for (let j = 0; j < G; j++) { c0 -= r0[j] * v[j]; c1 -= r1[j] * v[j]; } q0 += c0 * c0; q1 += c0 * c1; q2 += c1 * c1; }
      else {
        u0.fill(0); ux.fill(0); for (let g = 0; g < G; g++) { const vg = v[g]; if (!vg) continue; const s0 = S0[g], sx = Sx[g]; for (let j = 0; j < p; j++) { u0[j] += vg * s0[j]; ux[j] += vg * sx[j]; } }
        for (let g = 0; g < G; g++) { const mg = M[g]; let d0 = 0, d1 = 0; for (let j = 0; j < p; j++) { d0 += mg[j] * u0[j]; d1 += mg[j] * ux[j]; } const c0 = v[g] * al0[g] - d0, c1 = v[g] * alx[g] - d1; q0 += c0 * c0; q1 += c0 * c1; q2 += c1 * c1; }
      }
      return [n0, n1, q0, q1, q2];
    };
    v.fill(1); D.one = oneDraw();   // the sample itself
    for (let bi = 0; bi < B; bi++) {
      (fresh || dr).fill(v, bi);   // the same draws for every coefficient, as boottest
      const q = oneDraw(); D.n0[bi] = q[0]; D.n1[bi] = q[1]; D.Q0[bi] = q[2]; D.Q1[bi] = q[3]; D.Q2[bi] = q[4];
    }
    const r0 = (o.r == null ? 0 : Number(o.r)) * sc[k], P = wbPval(D, r0, ptype);
    const res = { k, b: b[k] / sc[k], se: D.se / sc[k], t: (D.b - r0) / D.se, p: P.p, r: r0 / sc[k], valid: P.valid };
    if (o.ci !== false) { const lo = wbEdge(D, alpha, ptype, -1), hi = wbEdge(D, alpha, ptype, 1); res.ci = [lo / sc[k], hi / sc[k]]; }
    res.pAt = r => wbPval(D, Number(r) * sc[k], ptype).p;   // p-value of another null value, with the same draws
    results.push(res);
  }
  return { G, n, k: p, B: dr.B, type: dr.type, enumerated: dr.enumerated, level, ptype, seed: o.seed == null ? 1 : o.seed, f, results };
}
