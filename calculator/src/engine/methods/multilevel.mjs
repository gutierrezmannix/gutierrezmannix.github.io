// Multilevel and panel models: lme4::lmer (mixed), lme4::glmer / glmer.nb (glmm), plm within / random with
// panel-clustered HC1 inference (panel_fe, panel_re) and plm::pgmm two-step difference GMM (panel_dynamic) —
// ports of the corresponding blocks in src/analysis-methods.R and of the R engine's fitout() merMod branch.
import { register } from '../registry.mjs';
import * as L from '../lib/linalg.mjs';
import * as D from '../lib/dist.mjs';
import { need, isFactor, modelMatrix } from '../lib/frame.mjs';
import { design, fitout } from '../lib/models.mjs';
import { printCoefmat, fmtSig } from '../lib/print.mjs';
import { mixedSetup, lmmFit, lmmDeviance, glmmFamily, pirls, glmerSetup, glmerStage2, glmmUnsc, nelderMead, deriv12, checkConv, minimize, brentFmin, thetaML, thetaLower, thetaStart, thetaT } from '../lib/multilevel-mixed.mjs';
import { panelFit, pgmmFit, xtregStata, uniqueCheck } from '../lib/multilevel-panel.mjs';

// the shared prelude of the R regression block: clean(); ff <- formula(); exposure check
function prelude(ctx) {
  ctx.clean(); ctx.rhs();
  if (ctx.fields('offset').length) { const ee = ctx.value('offset'); need(ee.every(v => v > 0), 'Exposure must be positive.'); return ee.map(Math.log); }
  return null;
}
const fixedTerms = ctx => ctx.x.map(v => ({ vars: [v] }));
// lme4's chkRank.drop.cols: keep the pivot columns of qr(X) (LINPACK, tol 1e-7)
function dropRank(des) {
  const Q = L.qrR(des.X, 1e-7); if (Q.rank === des.names.length) return des;
  const keep = Q.pivot.slice(0, Q.rank).sort((a, b) => a - b);
  return { ...des, X: des.X.map(r => keep.map(j => r[j])), names: keep.map(j => des.names[j]) };
}
// lme4::checkScaleX
function scaleWarn(ctx, X) {
  const sds = X[0].map((_, j) => j).filter(j => !X.every(r => r[j] === 0 || r[j] === 1)).map(j => L.sd(X.map(r => r[j])));
  const lg = sds.map(s => Math.abs(Math.log(s))); for (let i = 0; i < sds.length; i++) for (let j = 0; j < i; j++) lg.push(Math.abs(Math.log(sds[i] / sds[j])));
  if (lg.some(v => v > Math.log(1e3))) ctx.warn('Some predictor variables are on very different scales: consider rescaling');
}
// as.data.frame(VarCorr(m))
const varCorrRows = (grp, names, Sig, sigma2) => {
  const q = names.length, rows = names.map((nm, a) => [grp, nm, null, Sig[a][a], Math.sqrt(Sig[a][a])]);
  for (let j = 0; j < q; j++) for (let i = j + 1; i < q; i++) rows.push([grp, names[j], names[i], Sig[i][j], Sig[i][j] / Math.sqrt(Sig[i][i] * Sig[j][j])]);
  if (sigma2 !== null) rows.push(['Residual', null, null, sigma2, Math.sqrt(sigma2)]);
  return rows;
};
// build .132: what Stata's mixed prints, from the fit: the fixed effects with z, the Wald test of the slopes, the group
// sizes, the variance components with standard errors and intervals, and the LR test against the linear model.
// Standard errors: the observed information of the log likelihood in Stata's parameters (ln sd, atanh corr, ln sd of the
// residual), with the fixed effects profiled out (ML) or the restricted likelihood (REML), from a Richardson-extrapolated
// numerical Hessian; then the delta method. Intervals: log scale for variances, normal for covariances. LR test: the
// deviance at theta = 0 is the linear model's (chibar2(01) with one variance component, else chi2(k), conservative).
// build .154: each column's variable and level, so the console prints Stata's factor blocks; an interaction gives grp#c.x and
// its levels ("1 2", or "B#C" when one is a label)
function termLevel(des, j) {
  const names = des.names, tl = des.termLabels || [], a = des.assign ? des.assign[j] : 0, t = a > 0 ? tl[a - 1] || '' : '', nm = names[j]; if (!t || nm === t) return [nm, ''];
  if (!t.includes(':')) return nm.startsWith(t) ? [t, nm.slice(t.length)] : [nm, ''];
  const T = t.split(':'), N = nm.split(':'); if (T.length !== N.length || !T.every((v, i) => N[i].startsWith(v))) return [nm, ''];
  const lv = T.map((v, i) => N[i].slice(v.length)), L = lv.filter(Boolean); return [T.map((v, i) => (lv[i] ? '' : 'c.') + v).join('#'), L.join(L.length > 1 && L.every(x => /^\d+$/.test(x)) ? ' ' : '#')];
}
// the search of the linear mixed model. S: mixedSetup of the model with the variables as they are, Zr: the rows of its random part
// build .162: a function of its own, for the console too (src/console-me.js)
export function lmmSearch(S, Zr, { reml, indep = false, tight = false }) {
  const { q, X, y, G } = S, lower = thetaLower(q), ex = z => indep ? [z[0], 0, z[1]] : z;
  // build .154: a random slope is fitted with its variable scaled (and centred, when the covariance is free: the same model),
  // from several starting points, and its variances are carried back at the end. On the variable as it is, calendar years
  // (2001, 2002 …) or ages stopped far short or did not converge, and one start could end at a variance of 0 that is not the maximum
  const xs = q === 2 ? Zr.map(r => r[1]) : null, mx = xs && !indep ? xs.reduce((t, v) => t + v, 0) / xs.length : 0, sx = xs ? Math.sqrt(xs.reduce((t, v) => t + (v - mx) ** 2, 0) / xs.length) : 1, sc = xs && sx > 0;
  const Sf = sc ? mixedSetup(X, y, Zr.map(r => [1, (r[1] - mx) / sx]), S.gid, G) : S, f0 = lmmDeviance(Sf, reml), f = z => f0(ex(z));
  const lowZ = indep ? [0, 0] : lower, opt = minimize(f, indep ? [1, 1] : thetaStart(q), lowZ);
  if (sc) { const gr = [0.03, 0.1, 0.3, 1, 3], cand = []; for (const a of gr) for (const b of gr) for (const r of indep ? [0] : [-0.6, 0, 0.6]) { const z = indep ? [a, b] : [a, r * b, b * Math.sqrt(1 - r * r)], v = f(z); if (Number.isFinite(v)) cand.push([v, z]); }
    cand.sort((p1, p2) => p1[0] - p2[0]); const st = cand.slice(0, 1); { const o = cand.find(c => c[1].some((v, i) => Math.abs(v - cand[0][1][i]) > 0.5)); if (o) st.push(o); }
    for (const [, z0] of st) { const o2 = minimize(f, z0, lowZ); if (o2.value < opt.value - 1e-9) { opt.par = o2.par; opt.value = o2.value; } } }
  // Stata's mixed iterates to full convergence; the console asks for Newton steps from the optimizer's answer (tight)
  if (tight) { let z = opt.par.slice(), fz = opt.value;
    for (let it = 0; it < 30; it++) { const dd = deriv12(f, z, fz, 1e-5); let st; try { st = L.solve(dd.Hessian, dd.gradient); } catch (e) { break; } const zn = z.map((v, i) => Math.max(lowZ[i], v - st[i])), fn = f(zn); if (!(fn <= fz + 1e-9 * Math.abs(fz))) break;   /* the deviance is flat to rounding there: a Newton step that keeps it is taken */ const small = st.every((v, i) => Math.abs(v) < 1e-11 * (1 + Math.abs(z[i]))); z = zn; fz = fn; if (small) break; }
    opt.par = z; opt.value = fz; }
  const th = ex(opt.par), fit = lmmFit(Sf, th, reml);
  return { Sf, f0, f, lowZ, opt, th, fit, mx, sx, sc };
}
// build .162: the information of the variance parameters phi = (ln sd, ln sd of the slope, atanh corr, ln sd of the residual), and what is
// worked out from it: v, the variances and the covariance on the variables' own scales, g, their derivatives in phi, and qse(g), the
// delta-method error
export function lmmInfo({ S, m0, s0, reml, th, s2, covk }) {
  const { q, n, p } = S;
  const T = thetaT(th, q), Sig = L.scale(L.mul(T, L.t(T)), s2);
  const sd = Array.from({ length: q }, (_, a) => Math.sqrt(Sig[a][a])), rho = covk === 'unstructured' ? Sig[1][0] / (sd[0] * sd[1]) : 0;
  // a variance on the boundary (0) is held there, with the correlation, and the information is taken over the rest
  const phi0 = [...sd.map(v => v > 1e-12 ? Math.log(v) : -Infinity), ...(covk === 'unstructured' ? [sd.every(v => v > 1e-12) ? Math.atanh(rho) : 0] : []), Math.log(Math.sqrt(s2))], kE = phi0.length - 1;
  const free = phi0.map((v, i) => i).filter(i => Number.isFinite(phi0[i]) && !(covk === 'unstructured' && i === 2 && !sd.every(v => v > 1e-12)));
  const toTheta = ph => { const se = Math.exp(ph[kE]), s0 = Math.exp(ph[0]) / se; if (q === 1) return [s0]; const s1 = Math.exp(ph[1]) / se, r = covk === 'unstructured' ? Math.tanh(ph[2]) : 0; return [s0, r * s1, s1 * Math.sqrt(1 - r * r)]; };
  const m2ll = ph => { const r = lmmFit(S, toTheta(ph), reml); if (!r) return NaN; const v = Math.exp(2 * ph[kE]), nn = reml ? n - p : n; return r.ldL2 + (reml ? r.ldRX2 : 0) + nn * Math.log(2 * Math.PI * v) + r.pwrss / v; };
  const hess = (f, x) => { const k = x.length, H = Array.from({ length: k }, () => new Array(k).fill(0)), fx = f(x);
    const D2 = (i, j, h) => { if (i === j) { const a = x.slice(), b = x.slice(); a[i] += h; b[i] -= h; return (f(a) - 2 * fx + f(b)) / (h * h); }
      const e = (si, sj) => { const z = x.slice(); z[i] += si * h; z[j] += sj * h; return f(z); }; return (e(1, 1) - e(1, -1) - e(-1, 1) + e(-1, -1)) / (4 * h * h); };
    for (let i = 0; i < k; i++) for (let j = i; j < k; j++) { const h = 2e-3, v = (4 * D2(i, j, h / 2) - D2(i, j, h)) / 3; H[i][j] = H[j][i] = v; } return H; };
  // build .154: with a correlation of 1 or -1 the likelihood is flat in atanh(corr): Stata prints missing standard errors
  const flat = covk === 'unstructured' && 1 - Math.abs(rho) < 1e-7;
  let C = null; if (!flat) try { const sub = z => { const ph = phi0.slice(); free.forEach((i, a) => { ph[i] = z[a]; }); return m2ll(ph); };
    const H = hess(sub, free.map(i => phi0[i])); if (H.every(r => r.every(Number.isFinite))) { const Cs = L.scale(L.inv(H), 2);
      if (Cs.every((r, a) => r[a] > 0)) { C = phi0.map(() => phi0.map(() => NaN)); free.forEach((i, a) => free.forEach((j, b) => { C[i][j] = Cs[a][b]; })); } } } catch (e) { C = null; }
  // build .154: the information is taken on the scaled (and centred) slope variable; the variances and the covariance are
  // carried back to its own scale, x = m0 + s0 z, with the delta method
  const k0 = m0 / s0, S00 = Sig[0][0], S10 = q > 1 ? Sig[1][0] : 0, S11 = q > 1 ? Sig[1][1] : 0, dr = q > 1 && covk === 'unstructured' && sd.every(v => v > 1e-12) ? sd[0] * sd[1] * (1 - rho * rho) : 0;
  const d00 = [2 * S00, 0, 0, 0], d11 = [0, 2 * S11, 0, 0], d10 = [S10, S10, dr, 0], mix = (a, b, c) => d00.map((v, i) => a * v + b * d10[i] + c * d11[i]);
  const qse = g => { if (!C) return NaN; let t = 0; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (g[a] && g[b]) t += g[a] * C[a][b] * g[b]; return Math.sqrt(t); };
  const v = { slope: S11 / (s0 * s0), cons: S00 - 2 * k0 * S10 + k0 * k0 * S11, cov: (S10 - k0 * S11) / s0, res: Math.exp(2 * phi0[kE]) };
  const g = { slope: mix(0, 0, 1 / (s0 * s0)), cons: mix(1, -2 * k0, k0 * k0), cov: mix(0, 1 / s0, -k0 / s0), res: phi0.map((_, i) => (i === kE ? 2 * v.res : 0)) };
  return { phi0, C, kE, v, g, dr, qse };
}
function stataMixed(ctx, o) {
  const { S, m0, s0, reml, th, fit, s2, V, q, slope, indep, des, n, p, G, gf, opt, f0, ntheta, yname, sub } = o, lvl = ctx.level || 0.95, zc = D.qnorm(1 - (1 - lvl) / 2);
  const covk = !slope ? 'identity' : indep ? 'independent' : 'unstructured', { v, g, dr, qse } = lmmInfo({ S, m0, s0, reml, th, s2, covk });
  const vrow = (label, v, se) => { const sl = se / v; return v > 0 ? [label, v, se, v * Math.exp(-zc * sl), v * Math.exp(zc * sl)] : [label, 0, NaN, NaN, NaN]; };
  const re = [];
  if (slope) re.push(vrow('var(' + slope + ')', v.slope, qse(g.slope)));
  re.push(vrow('var(_cons)', v.cons, qse(g.cons)));
  if (covk === 'unstructured') { const c = v.cov, se = dr ? qse(g.cov) : NaN; re.push(['cov(' + slope + ',_cons)', c, se, c - zc * se, c + zc * se]); }
  re.push(vrow('var(Residual)', v.res, qse(g.res)));
  ctx.table('Stata mixed variance components', ['Parameter', 'Estimate', 'Std. err.', 'Lower', 'Upper'], re);
  // the fixed effects: z and normal intervals, as Stata
  const names = des.names, se = V.map((r, i) => Math.sqrt(r[i])), rows = names.map((nm, j) => { const b = fit.beta[j], z = b / se[j]; return [nm, b, se[j], z, 2 * D.pnorm(-Math.abs(z)), b - zc * se[j], b + zc * se[j], ...termLevel(des, j)]; });
  ctx.table('Stata mixed', ['Term', 'b', 'se', 'z', 'p', 'lo', 'hi', 'var', 'level'], rows);
  const js = names.map((nm, j) => j).filter(j => names[j] !== '(Intercept)'); let W = NaN;
  if (js.length) { try { const Vs = js.map(a => js.map(b => V[a][b])), bs = js.map(a => fit.beta[a]), z = L.solve(Vs, bs); W = z.reduce((t, v, a) => t + v * bs[a], 0); } catch (e) { W = NaN; } }
  const Tn = new Array(G).fill(0); for (const c of gf.codes) if (c >= 0) Tn[c]++;
  const lin = f0(new Array(ntheta).fill(0)), lr = Math.max(0, lin - opt.value), lrDf = covk === 'identity' ? 1 : covk === 'independent' ? 2 : 3;
  const head = { N: n, G, Tmin: Math.min(...Tn.filter(v => v > 0)), Tavg: n / G, Tmax: Math.max(...Tn), wald: W, waldDf: js.length, waldP: D.pchisq(W, js.length, false), ll: -opt.value / 2, reml: reml ? 1 : 0, cov: covk, lr, lrDf, lrP: lrDf === 1 ? (lr > 0 ? 0.5 * D.pchisq(lr, 1, false) : 1) : D.pchisq(lr, lrDf, false), depvar: yname, groupvar: sub, level: lvl };
  ctx.table('Stata mixed header', ['Statistic', 'Value'], Object.entries(head).map(([k, v]) => [k, typeof v === 'number' ? v : String(v)]));
}
// build .142: what Stata's melogit / mepoisson fit and print for a random intercept. The marginal likelihood by
// Gauss–Hermite quadrature: mvaghermite (Stata's default: nodes centred and scaled at each cluster's posterior mean and
// standard deviation, iterated to their fixed point; 7 points), mcaghermite (mode and curvature), ghermite (not
// adaptive) or laplace (mode and curvature, 1 point). Newton–Raphson on (b, ln sd) from the Laplace fit, the observed
// information (Richardson-extrapolated numerical Hessian), var(_cons) by the delta method with a log-scale interval, the
// Wald test of the slopes and the LR test against the model without the random intercept (chibar2(01)).
function gaussHermite(n) {
  const x = new Array(n).fill(0), w = new Array(n).fill(0), m = (n + 1) >> 1, PIM4 = 0.7511255444649425; let z = 0, z1, pp = 0;
  for (let i = 0; i < m; i++) {
    if (i === 0) z = Math.sqrt(2 * n + 1) - 1.85575 * Math.pow(2 * n + 1, -0.16667); else if (i === 1) z -= 1.14 * Math.pow(n, 0.426) / z; else if (i === 2) z = 1.86 * z - 0.86 * x[0]; else if (i === 3) z = 1.91 * z - 0.91 * x[1]; else z = 2 * z - x[i - 2];
    for (let it = 0; it < 200; it++) { let p1 = PIM4, p2 = 0; for (let j = 0; j < n; j++) { const p3 = p2; p2 = p1; p1 = z * Math.sqrt(2 / (j + 1)) * p2 - Math.sqrt(j / (j + 1)) * p3; } pp = Math.sqrt(2 * n) * p2; z1 = z; z = z1 - p1 / pp; if (Math.abs(z - z1) <= 1e-15) break; }
    x[i] = z; x[n - 1 - i] = -z; w[i] = 2 / (pp * pp); w[n - 1 - i] = w[i];
  }
  return { x, w };
}
function stataME(ctx, o) {
  const { des, aff, y, gf, G, fam, n, sub, yname, start } = o, X = aff ? aff.X : des.X, p = X[0].length, lvl = ctx.level || 0.95, zc = D.qnorm(1 - (1 - lvl) / 2);
  const meth = String(ctx.opt('intmethod', 'mvaghermite')), q = meth === 'laplace' ? 1 : Math.max(1, Math.round(Number(ctx.opt('intpoints', 7)) || 7));
  const GH = gaussHermite(q), lg = fam === 'poisson' ? y.map(v => D.lgamma(v + 1)) : null;
  const members = Array.from({ length: G }, () => []); gf.codes.forEach((c, i) => { if (c >= 0) members[c].push(i); });
  const ll1 = (i, eta) => fam === 'poisson' ? y[i] * eta - Math.exp(eta) - lg[i] : y[i] * eta - (eta > 0 ? eta + Math.log1p(Math.exp(-eta)) : Math.log1p(Math.exp(eta)));
  const dd1 = (i, eta) => { if (fam === 'poisson') { const mu = Math.exp(eta); return [y[i] - mu, mu]; } const mu = 1 / (1 + Math.exp(-eta)); return [y[i] - mu, mu * (1 - mu)]; };
  const lse = a => { const m = Math.max(...a); return m === -Infinity ? m : m + Math.log(a.reduce((t, v) => t + Math.exp(v - m), 0)); };
  const loglik = th => {
    const beta = th.slice(0, p), sig = Math.exp(th[p]), v = sig * sig; if (!Number.isFinite(sig) || sig <= 0) return -Infinity;
    const eta0 = X.map(r => r.reduce((t, x, j) => t + x * beta[j], 0)); let tot = 0;
    for (const M of members) {
      if (!M.length) continue;
      const h = b => { let t = -b * b / (2 * v) - 0.5 * Math.log(2 * Math.PI * v); for (const i of M) t += ll1(i, eta0[i] + b); return t; };
      let b = 0; for (let it = 0; it < 100; it++) { let g = -b / v, H = -1 / v; for (const i of M) { const [d1, d2] = dd1(i, eta0[i] + b); g += d1; H -= d2; } let st = g / H; const h0 = h(b); for (let k = 0; k < 40 && !(h(b - st) >= h0 - 1e-12 * (1 + Math.abs(h0))); k++) st /= 2; b -= st; if (Math.abs(st) < 1e-12) break; }   // build .154: a step that passes the mode is halved (a rare outcome and a large variance sent it off to infinity)
      let c = b, sc; { let H = 1 / v; for (const i of M) H += dd1(i, eta0[i] + b)[1]; sc = 1 / Math.sqrt(H); }
      if (meth === 'ghermite') { c = 0; sc = sig; }
      const terms = (c0, s0) => GH.x.map((x, k) => Math.log(GH.w[k]) + x * x + Math.log(Math.SQRT2 * s0) + h(c0 + Math.SQRT2 * s0 * x));
      let tk = terms(c, sc);
      if (meth === 'mvaghermite' && q > 1) {
        for (let it = 0; it < 200; it++) {
          const L0 = lse(tk), wk = tk.map(t => Math.exp(t - L0)), bk = GH.x.map(x => c + Math.SQRT2 * sc * x);
          const mu = wk.reduce((t, wv, k) => t + wv * bk[k], 0), s2 = Math.max(1e-300, wk.reduce((t, wv, k) => t + wv * bk[k] * bk[k], 0) - mu * mu), sn = Math.sqrt(s2);
          const done = Math.abs(mu - c) < 1e-12 * (1 + Math.abs(mu)) && Math.abs(sn - sc) < 1e-12 * sn; c = mu; sc = sn; tk = terms(c, sc); if (done) break;
        }
      }
      tot += lse(tk);
    }
    return tot;
  };
  // Newton–Raphson from the Laplace estimates, step halving on a fall in the log likelihood
  // build .154: on the standardized predictors the steps are wide and extrapolated (h, h/2, h/4): with a variance near 0 the likelihood
  // is almost flat in ln sd, and the rounding noise of narrow steps reached the sixth digit of the standard errors
  const grad = (f, x) => x.map((_, i) => { const D1 = hh => { const a = x.slice(), b2 = x.slice(); a[i] += hh; b2[i] -= hh; return (f(a) - f(b2)) / (2 * hh); }; return aff ? (4 * D1(1e-3) - D1(2e-3)) / 3 : D1(1e-5 * Math.max(1, Math.abs(x[i]))); });
  const hess = (f, x, last) => { const k = x.length, H = Array.from({ length: k }, () => new Array(k).fill(0)), fx = f(x);
    const D2 = (i, j, hh) => { if (i === j) { const a = x.slice(), b2 = x.slice(); a[i] += hh; b2[i] -= hh; return (f(a) - 2 * fx + f(b2)) / (hh * hh); }
      const e = (si, sj) => { const zz = x.slice(); zz[i] += si * hh; zz[j] += sj * hh; return f(zz); }; return (e(1, 1) - e(1, -1) - e(-1, 1) + e(-1, -1)) / (4 * hh * hh); };
    for (let i = 0; i < k; i++) for (let j = i; j < k; j++) { const hh = aff ? 0.04 : 2e-3, d2 = D2(i, j, hh / 2), a1 = (4 * d2 - D2(i, j, hh)) / 3, v = aff && last ? (16 * (4 * D2(i, j, hh / 4) - d2) / 3 - a1) / 15 : a1; H[i][j] = H[j][i] = v; } return H; };
  let th = start.slice(); if (!Number.isFinite(th[p]) || th[p] < Math.log(1e-3)) th[p] = Math.log(0.3);
  let ll = loglik(th);
  for (let it = 0; it < 100; it++) {
    const g = grad(loglik, th), H = hess(loglik, th); let st; try { st = L.solve(H, g); } catch (e) { break; }
    let t = 1, moved = false; for (let k = 0; k < 40; k++) { const cand = th.map((v, i) => v - t * st[i]), lc = loglik(cand); if (Number.isFinite(lc) && lc >= ll - 1e-12) { th = cand; moved = Math.abs(lc - ll) > 0 || t < 1; ll = lc; break; } t /= 2; }
    if (!moved || Math.max(...st.map(Math.abs)) < 1e-9) break;
  }
  const Hf = hess(loglik, th, true); let C = null; const edge = Math.exp(2 * th[p]) < 1e-6 || !(-Hf[p][p] > 1e-5);
  // build .153: a variance at its lower limit, 0: the likelihood is flat in ln sd, and inverting the whole matrix spoiled
  // the standard errors of the coefficients; the model is then the one without the random intercept, and so are they
  try { if (edge) { const B = L.inv(Hf.slice(0, p).map(r => r.slice(0, p))); C = Hf.map((r, i) => r.map((_, j) => i < p && j < p ? -B[i][j] : NaN)); } else C = L.inv(Hf).map(r => r.map(v => -v)); } catch (e) { C = null; }
  if (aff && C) { const B = L.mul(L.mul(aff.A, C.slice(0, p).map(r => r.slice(0, p))), L.t(aff.A)); C = C.map((r, i) => r.map((v, j) => i < p && j < p ? B[i][j] : v)); }
  const beta = aff ? aff.b(th.slice(0, p)) : th.slice(0, p), sig = Math.exp(th[p]), names = des.names, se = beta.map((_, j) => C ? Math.sqrt(C[j][j]) : NaN);
  ctx.table('Stata me', ['Term', 'b', 'se', 'z', 'p', 'lo', 'hi', 'var', 'level'], names.map((nm, j) => { const b = beta[j], z = b / se[j]; return [nm, b, se[j], z, 2 * D.pnorm(-Math.abs(z)), b - zc * se[j], b + zc * se[j], ...termLevel(des, j)]; }));
  const vv = sig * sig, sl = C ? 2 * Math.sqrt(C[p][p]) : NaN;
  ctx.table('Stata me variance components', ['Parameter', 'Estimate', 'Std. err.', 'Lower', 'Upper'], [['var(_cons)', vv, vv * sl, vv * Math.exp(-zc * sl), vv * Math.exp(zc * sl)]]);
  const js = names.map((nm, j) => j).filter(j => names[j] !== '(Intercept)'); let W = NaN;
  if (js.length && C) { try { const Vs = js.map(a => js.map(b2 => C[a][b2])), bs = js.map(a => beta[a]), zz = L.solve(Vs, bs); W = zz.reduce((t, v, a) => t + v * bs[a], 0); } catch (e) { W = NaN; } }
  // the model without the random intercept: logit / Poisson regression by IRLS
  let b0 = new Array(p).fill(0), ll0 = -Infinity;
  for (let it = 0; it < 100; it++) { const XtW = Array.from({ length: p }, () => new Array(p).fill(0)), Xz = new Array(p).fill(0); let l = 0;
    for (let i = 0; i < n; i++) { const eta = X[i].reduce((t, x, j) => t + x * b0[j], 0); l += ll1(i, eta); const [d1, d2] = dd1(i, eta); for (let a = 0; a < p; a++) { Xz[a] += X[i][a] * (d2 * eta + d1); for (let c2 = 0; c2 < p; c2++) XtW[a][c2] += X[i][a] * d2 * X[i][c2]; } }
    const bn = L.solve(XtW, Xz), ch = Math.max(...bn.map((v, j) => Math.abs(v - b0[j]))); b0 = bn; if (Math.abs(l - ll0) < 1e-12 && ch < 1e-10) { ll0 = l; break; } ll0 = l; }
  ll0 = X.reduce((t, r, i) => t + ll1(i, r.reduce((a, x, j) => a + x * b0[j], 0)), 0);
  const Tn = members.map(M => M.length).filter(v => v > 0), lr = Math.max(0, 2 * (ll - ll0));
  const head = { N: n, G: Tn.length, Tmin: Math.min(...Tn), Tavg: n / Tn.length, Tmax: Math.max(...Tn), intmethod: meth, intpoints: q, wald: W, waldDf: js.length, waldP: D.pchisq(W, js.length, false), ll, family: fam, lr, lrP: lr > 0 ? 0.5 * D.pchisq(lr, 1, false) : 1, depvar: yname, groupvar: sub, level: lvl };
  ctx.table('Stata me header', ['Statistic', 'Value'], Object.entries(head).map(([k, v]) => [k, typeof v === 'number' ? v : String(v)]));
}
const NOTE_MIXED = 'Mixed-model fixed-effect intervals are asymptotic Wald intervals. Linear mixed-model t statistics have no automatically assigned finite-sample p-values.';

register(['mixed', 'glmm'], ctx => {
  prelude(ctx);
  need(ctx.subject.length === 1, 'Choose a grouping identifier.');
  const sub = ctx.subject[0], gf = ctx.group(ctx.value('subject')); ctx.d.set(sub, gf);
  const slope = ctx.opt('randomSlope', ''); need(!slope || ctx.x.includes(slope), 'Random slope must be a selected predictor.');
  const fam = ctx.id === 'glmm' ? ctx.opt('family', 'binomial') : null;
  if (ctx.id === 'glmm') need(['binomial', 'poisson', 'negbin'].includes(fam), 'argument is of length zero');
  const yname = ctx.y[0], yraw = ctx.d.get(yname);
  if (ctx.id === 'mixed') need(!isFactor(yraw), 'response must be numeric');
  const y = isFactor(yraw) ? yraw.codes.map(c => fam === 'binomial' ? (c > 0 ? 1 : 0) : c + 1) : Array.from(yraw);
  const des = dropRank(design(ctx.d, null, fixedTerms(ctx)));
  const zmm = modelMatrix(ctx.d, slope ? [{ vars: [slope] }] : [], { intercept: true }), znames = zmm.names, q = znames.length;
  const n = y.length, G = gf.nlevels, term = (slope ? '1 + ' + slope : '1') + ' | ' + sub;
  if (ctx.id === 'mixed') {
    need(G < n, 'number of levels of each grouping factor must be < number of observations (problems: ' + sub + ')');
    need(n > G * q, 'number of observations (=' + n + ') <= number of random effects (=' + G * q + ') for term (' + term + '); the random-effects parameters and the residual variance (or scale parameter) are probably unidentifiable');
  } else {
    need(G <= n, 'number of levels of each grouping factor must be <= number of observations (problems: ' + sub + ')');
    need(n >= G * q, 'number of observations (=' + n + ') < number of random effects (=' + G * q + ') for term (' + term + '); the random-effects parameters are probably unidentifiable');
    if (fam === 'binomial') need(y.every(v => v >= 0 && v <= 1), 'y values must be 0 <= y <= 1');
    else need(y.every(v => v >= 0), "negative values not allowed for the 'Poisson' family");
    need(!y.every(v => v === y[0]), 'Response is constant');
  }
  // build .154: for the console's melogit, mepoisson and menbreg the predictors are standardized for the search and the results carried
  // back, b = A b*: with an income in thousands the search did not converge (Stata's does)
  const aff = ctx.id === 'glmm' && ctx.opt('stata', false) ? (() => { const c0 = des.names.indexOf('(Intercept)'), P = des.names.length, m = new Array(P).fill(0), sd = new Array(P).fill(1); for (let j = 0; j < P; j++) if (j !== c0) { let a = 0, b = 0; for (const r of des.X) a += r[j] / n; if (c0 < 0) a = 0; for (const r of des.X) b += (r[j] - a) ** 2 / n; m[j] = a; sd[j] = Math.sqrt(b) || 1; }
    return { X: des.X.map(r => r.map((v, j) => (v - m[j]) / sd[j])), b: z => { const o = z.map((v, j) => v / sd[j]); if (c0 >= 0) o[c0] = z[c0] - z.reduce((t, v, j) => j === c0 ? t : t + v * m[j] / sd[j], 0); return o; }, A: des.names.map((_, i) => des.names.map((_2, j) => i === j ? 1 / sd[j] : i === c0 ? -m[j] / sd[j] : 0)) }; })() : null;
  const S = mixedSetup(aff ? aff.X : des.X, y, zmm.X, gf.codes, G), lower = thetaLower(q), ntheta = S.ntheta, p = des.names.length;
  scaleWarn(ctx, des.X);
  const formula = yname + ' ~ ' + ctx.x.join(' + ') + ' + (' + term + ')';
  let m;
  if (ctx.id === 'mixed') {
    const reml = ctx.opt('reml', true) === true;
    // build .122: covariance 'independent' (Stata's default for a random slope; R's (1 | g) + (0 + x | g)): the
    // intercept–slope covariance is held at 0, i.e. theta = [a, 0, b]; 'unstructured' (lme4's default) frees it
    const indep = !!slope && ctx.opt('covariance', 'unstructured') === 'independent';
    const { Sf, f0, f, lowZ, opt, th, fit, mx, sx, sc } = lmmSearch(S, zmm.X, { reml, indep, tight: ctx.opt('tight', false) });
    need(!!fit, 'Downdated VtV is not positive definite');
    const msgs = checkConv(deriv12(f, opt.par, opt.value), opt.par, lowZ, indep ? 2 : ntheta);
    const s2 = fit.sigma2, V = L.scale(L.cholInv(L.mul(fit.RX, L.t(fit.RX))), s2), T = thetaT(th, q);
    const TA = sc ? [T[0].map((v, i) => v - mx / sx * T[1][i]), T[1].map(v => v / sx)] : T;   // the slope's variable back on its own scale
    const vc = varCorrRows(sub, znames, L.scale(L.mul(TA, L.t(TA)), s2), s2);
    m = mixedModel({ n, des, beta: fit.beta, se: V.map((r, i) => Math.sqrt(r[i])), lmm: true, msgs, th, lower, vc, logLik: -opt.value / 2, dfLL: p + ntheta - (indep ? 1 : 0) + 1, pred: fit.fitted, sub, G,
      header: [reml ? "Linear mixed model fit by REML ['lmerMod']" : "Linear mixed model fit by maximum likelihood  ['lmerMod']", 'Formula: ' + formula, (reml ? 'REML criterion at convergence: ' : 'Deviance: ') + fmtSig(opt.value, 6)] });
    ctx.note(NOTE_MIXED);
    if (!slope) ctx.table('Intraclass correlation', ['ICC'], [[vc[0][3] / (vc[0][3] + vc[1][3])]]);
    // printed after the random-effect variances (m.mixedHook); a failure there leaves the lme4-style tables in place
    m.stata = c2 => stataMixed(c2, { S: Sf, m0: sc ? mx : 0, s0: sc ? sx : 1, reml, th, fit, s2, V, T, q, slope, indep, des, n, p, G, gf, opt, f0, ntheta, yname, sub });
  } else {
    const lowerAll = [...lower, ...new Array(p).fill(-Infinity)];
    // a glmer fit: stage 1 (nAGQ = 0, bobyqa → exact minimum) over theta, then lme4's Nelder_Mead on the Laplace
    // deviance over (theta, beta) with optwrap's adjusted steps, then check.boundary
    const glmer = family => {
      const st = glmerSetup(S, family), o1 = minimize(st.dev0, thetaStart(q), lower), s1 = pirls(S, family, o1.par, null, st.lp0init, false);
      const unsc = L.cholInv(L.mul(s1.RX, L.t(s1.RX))), xst = [...new Array(ntheta).fill(0.02), ...unsc.map((r, i) => 0.2 * Math.min(Math.sqrt(r[i]), 10))];
      const r = stage2(family, s1.eta, [...o1.par, ...s1.beta], xst, xst.map(v => v * 5e-4));
      r.boundary = true; return r;
    };
    // build .119: the stage-2 PIRLS now converges tightly (as lme4 2.x does), so the Laplace deviance is the true one
    // and the fit reaches lme4 2.x's optimum (before, logLik fell 1e-5 to 7e-4 short and ordinary data could read "did
    // not converge"). When Nelder–Mead still stops short (lme4's gradient check fails), a few Newton steps on that
    // deviance (finite differences, step halving, bounds kept) finish the job.
    const polish = (f, opt) => {
      let par = opt.par.slice(), val = opt.value;
      for (let it = 0; it < 25; it++) {
        const dv = deriv12(f, par, val), g = dv.gradient; if (Math.max(...g.map(Math.abs)) < 1e-8) break;
        let step = null; try { step = L.solve(dv.Hessian, g); } catch (e) { step = null; }
        if (!step || !step.every(Number.isFinite) || step.reduce((a, v, i) => a + v * g[i], 0) <= 0) { const gn = Math.sqrt(g.reduce((a, v) => a + v * v, 0)); step = g.map(v => v * 1e-3 / gn); }
        let t = 1, moved = false;
        for (let h = 0; h < 40; h++) { const cand = par.map((v, i) => Math.max(lowerAll[i], v - t * step[i])), fv = f(cand); if (Number.isFinite(fv) && fv < val) { par = cand; val = fv; moved = true; break; } t /= 2; }
        if (!moved) break;
      }
      return { ...opt, par, value: val };
    };
    const stage2 = (family, lp0, start, xst, xt) => { const s2 = glmerStage2(S, family, lp0); let opt = nelderMead(s2.f, start, lowerAll, xst, xt); if (opt.status === 'evals') { ctx.warn('failure to converge in 10000 evaluations'); ctx.warn('convergence code 4 from Nelder_Mead: failure to converge in 10000 evaluations'); } if (checkConv(deriv12(s2.f, opt.par, opt.value), opt.par, lower, ntheta).some(m => /failed to converge with max/.test(m))) opt = polish(s2.f, opt);
      // build .158: a singular fit with a random slope (correlation -1 or 1) can stop at a poor point of the edge: search again from there, and from no slope
      if (q > 1 && lower.some((lo, i) => lo === 0 && opt.par[i] < 1e-4)) for (let k = 0; k < 6; k++) { const v0 = opt.value; for (const from of k ? [opt.par] : [opt.par, opt.par.map((v, i) => (i < ntheta ? (lower[i] === 0 ? Math.max(v, 0.1) : 0) : v))]) { const o = polish(s2.f, nelderMead(s2.f, from, lowerAll, xst, xt)); if (o.value < opt.value) opt = o; } if (v0 - opt.value < 1e-7) break; }
      return { opt, s2, family }; };
    const finish = r => {
      let par = r.opt.par; const derivs = deriv12(r.s2.f, par, r.opt.value), msgs = checkConv(derivs, par, lower, ntheta);
      if (r.boundary) { const pp = par.slice(); lower.forEach((lo, i) => { if (lo === 0 && par[i] > 0 && par[i] < 1e-5) { const tp = pp.slice(); tp[i] = 0; if (r.s2.f(tp) < r.opt.value) pp[i] = 0; } }); par = pp; r.opt.value = r.s2.f(par); }
      const full = r.s2.evalAt(par);
      let V = null, bad = false;
      try { const Hi = L.inv(derivs.Hessian), idx = par.map((_, i) => i).slice(ntheta); V = idx.map(a => idx.map(b => Hi[a][b] + Hi[b][a])); bad = V.some(row => row.some(v => !Number.isFinite(v))) || Math.min(...L.eigenSym(V).values) <= 0; } catch (e) { bad = true; }
      if (bad) { ctx.warn('variance-covariance matrix computed from finite-difference Hessian is\nnot positive definite or contains NA values: falling back to var-cov estimated from RX'); V = glmmUnsc(S, r.family, par, full); }
      return { par, value: r.opt.value, msgs, V, full };
    };
    let res, famLabel, nbTheta = null;
    if (fam !== 'negbin') { res = finish(glmer(glmmFamily(fam))); famLabel = fam + '  ( ' + (fam === 'binomial' ? 'logit' : 'log') + ' )'; }
    else {
      // glmer.nb: Poisson GLMM → theta.ml on its fitted means → glmer(negative.binomial(theta)) → optimize() over
      // log(theta) of −2 logLik of refit(), each refit starting its PIRLS from the previous fit's random effects only
      const pois = finish(glmer(glmmFamily('poisson'))); pois.msgs.filter(s => !/singular/.test(s)).forEach(s => ctx.warn(s));
      const tm = thetaML(y, pois.full.mu, { limit: 20, eps: 1e-4 }); tm.warnings.forEach(w => ctx.warn(w));
      let last = glmer(glmmFamily('negbin', tm.theta)), lastT = Math.log(tm.theta);
      const refit = t => { const family = glmmFamily('negbin', Math.exp(t)), par = last.opt.par, eta0 = y.map(v => family.linkfun(family.mustart(v))), lp0 = pirls(S, family, par.slice(0, ntheta), null, eta0, true).eta; last = stage2(family, lp0, par, par.map(() => 0.02), par.map(() => 1e-5)); lastT = t; return last.opt.value; };
      const o = brentFmin(refit, Math.log(tm.theta) - 3, Math.log(tm.theta) + 3, 5e-5); refit(o.minimum); // optimize() re-evaluates f at the minimum
      need(Math.abs(o.minimum - lastT) <= 1.5e-8 * Math.abs(o.minimum), 'all.equal(optval$minimum, log(getNBdisp(lastfit))) is not TRUE');
      nbTheta = Math.exp(lastT); res = finish(last); famLabel = 'Negative Binomial(' + fmtSig(nbTheta, 4) + ')  ( log )';
    }
    const th = res.par.slice(0, ntheta), T = thetaT(th, q), vc = varCorrRows(sub, znames, L.mul(T, L.t(T)), null);
    const bz = res.par.slice(ntheta), Vz = aff ? L.mul(L.mul(aff.A, res.V), L.t(aff.A)) : res.V;
    m = mixedModel({ n, des, beta: aff ? aff.b(bz) : bz, se: Vz.map((r, i) => Math.sqrt(r[i])), lmm: false, msgs: res.msgs, th, lower, vc, logLik: -res.value / 2, dfLL: p + ntheta + (nbTheta === null ? 0 : 1), pred: res.full.mu, sub, G,
      header: ['Generalized linear mixed model fit by maximum likelihood (Laplace Approximation) [glmerMod]', ' Family: ' + famLabel, 'Formula: ' + formula] });
    if (ctx.opt('stata', false) && !slope && fam !== 'negbin') m.stata = c2 => stataME(c2, { des, aff, y, gf, G, fam, n, sub, yname, start: [...res.par.slice(ntheta), Math.log(Math.max(1e-8, Math.abs(th[0])))] });
    ctx.note(NOTE_MIXED);
  }
  fitout(ctx, m);
});

function mixedModel(o) {
  const { n, des, beta, se, lmm, msgs, th, lower, vc } = o, isSing = lower.some((lo, i) => lo === 0 && th[i] < 1e-4);
  const rows = beta.map((b, j) => lmm ? [b, se[j], b / se[j]] : [b, se[j], b / se[j], 2 * D.pnorm(-Math.abs(b / se[j]))]);
  const columns = lmm ? ['Estimate', 'Std. Error', 't value'] : ['Estimate', 'Std. Error', 'z value', 'Pr(>|z|)'];
  const m = { kind: 'merMod', n, nobs: n, coefTable: { rownames: des.names, columns, rows }, crit: 'z', logLik: o.logLik, AIC: -2 * o.logLik + 2 * o.dfLL, BIC: -2 * o.logLik + Math.log(n) * o.dfLL };
  m.summaryText = () => [...o.header, '', 'Random effects:', ...vc.map(r => '  ' + [r[0], r[1] ?? '', r[2] ?? '', fmtSig(r[3], 5), fmtSig(r[4], 5)].join('  ')), 'Number of obs: ' + n + ', groups:  ' + o.sub + ', ' + o.G, '', 'Fixed effects:', ...printCoefmat(des.names, columns, rows), ...msgs];
  m.mixedHook = ctx => {
    need(!msgs.length || msgs.every(s => /singular/.test(s)), 'The mixed model did not converge.');
    ctx.table('Random-effect variances', ['grp', 'var1', 'var2', 'vcov', 'sdcor'], vc);
    if (m.stata) { try { m.stata(ctx); } catch (e) { /* the console then prints the lme4-style summary */ } }
    ctx.note('Singular fit: ' + (isSing ? 'TRUE' : 'FALSE'));
  };
  m.predictions = () => ({ columns: ['Prediction'], rows: o.pred.map(v => [v]) });
  return m;
}

// ---------- panels ----------
register(['panel_fe', 'panel_re', 'panel_dynamic'], ctx => {
  prelude(ctx); if (!ctx.opt('noTime', false)) uniqueCheck(ctx);   // build .154: noTime = the panel variable alone (xtset id), for xtreg
  if (ctx.id === 'panel_dynamic') pgmmFit(ctx); else if (ctx.opt('stata', false)) xtregStata(ctx); else panelFit(ctx);   // build .122: Stata's xtreg (console)
});
