  // GM26 console panel begin
  // build .155: panel data. xtreg fitted in the console (fe, re, be, mle, cre) as an ordinary last model, so that predict,
  // test, testparm, lincom, margins, estimates and hausman follow it; xttest0, hausman and estat mundlak ([XT] xtreg, xtreg
  // postestimation, [R] hausman). Called from ceRun (src/console-post.js).
  xtRun(s, w0) {
    if (!this._raw) return false;
    if (w0 === 'xtreg') return this.xtXtreg(s);
    if (w0 === 'hausman') return this.xtHausman(s);
    if (w0 === 'xttest0') return this.xtTest0(s);
    if (w0 === 'estat' && /^estat\s+mundlak\b/i.test(s)) return this.xtMundlak(s);
    return false;
  }
  // what to type instead of the panel commands that are not here, Stata's own and the user-written ones (cqNoCmd, console-more.js)
  xtNoCmd(v) {
    const L = (...a) => '\n    ' + a.join('\n    '), T = [
      [/^xttest3$/, 'user-written: do all panels have the same error variance? The same question here, with # = the number of panels less 1:' + L('xtgls y x, igls panels(heteroskedastic)', 'estimates store het', 'xtgls y x, igls', 'lrtest het ., df(#)') + '\n  or report errors that allow for it:  xtreg y x, fe vce(robust)'],
      [/^(xttest2|xtcsd|xtcdf|xtcd2?)$/, 'user-written: are the errors of the panels independent? Standard errors that allow for shared shocks:' + L('xtpcse y x', 'xtreg y x i.year, fe vce(cluster id)') + '\n  The test itself is in R:  plm::pcdtest(m, test = "cd")'],
      [/^xtserial$/, 'user-written: Wooldridge\'s test for serial correlation. By hand, with  id  the panel variable:' + L('regress D.y D.x, noconstant vce(cluster id)', 'predict r, residuals', 'regress r L.r, noconstant vce(cluster id)', 'test L.r = -.5')],
      [/^(xtabond2?|xtdpd|xtdpdsys|xtdpdml|xtdpdgmm|xtlsdvc)$/, 'Tests ▾ → Dynamic panel GMM  fits a model with the outcome\'s own lag (Arellano–Bond).\n  xtreg y L.y x, fe  has the lag too, but with few periods its coefficient is biased downward.\n  In R:  plm::pgmm()'],
      [/^(xtivreg2?|ivreghdfe|xthtaylor)$/, v === 'xthtaylor' ? 'xtreg y x, cre  also keeps the predictors that never vary within a panel; in R:  plm::plm(…, model = "random", random.method = "ht")' : 'models with instruments are not available here; xtreg is not a substitute for them. In R:  fixest::feols(y ~ x | id | endogenous ~ instrument)'],
      [/^(xtscc|xtnewey|newey2)$/, 'Driscoll–Kraay standard errors are not available here; the nearest are' + L('xtpcse y x', 'xtreg y x, fe vce(cluster id)') + '\n  In R:  plm::vcovSCC(m)'],
      [/^(reghdfe|reghdfejl|areg2|felsdvreg|a2reg|twowayfe|xtreg2)$/, 'for  absorb(id year)  type one of these, which give the same coefficients:' + L('xtreg y x, fe absorb(year) vce(cluster id)', 'xtreg y x i.year, fe vce(cluster id)', 'areg y x i.year, absorb(id) vce(cluster id)')],
      [/^xtregar$/, 'errors with AR(1) are in  xtpcse y x, correlation(ar1)  and  xtgls y x, corr(ar1);  xtgee y x, corr(ar1)  is the population-averaged one'],
      [/^(xtunitroot|xtfisher|levinlin|ipshin|xtcips|pescadf)$/, 'panel unit-root tests are not available here.  dfuller y if id == 1  tests one panel at a time;  in R:  plm::purtest()'], [/^(xtcointtest|xtwest|xtpedroni)$/, 'panel cointegration tests are not available here'],
      [/^(xtoverid|rhausman)$/, 'the test for clustered errors, where hausman does not apply, is here:' + L('xtreg y x, re vce(cluster id)', 'estat mundlak')],
      [/^(xtgraph|panelview|xtlineplot)$/, 'xtline y  draws a small graph for each panel,  xtline y, overlay  one graph with a line for each'],
      [/^(x?t?didregress|csdid2?|did_multiplegt(_dyn)?|drdid|did_imputation|eventstudyinteract|eventdd|bacondecomp)$/, 'difference-in-differences by hand, with  treat = 1  for the treated panels and  post = 1  after the treatment:' + L('gen did = treat*post', 'xtreg y did i.year, fe vce(cluster id)') + '\n  This is one effect for all; with treatment at different times it can mislead'],
      [/^xttrans2$/, 'xttrans y, freq'], [/^xtsum2$/, 'xtsum y x'], [/^xtrc$/, 'mixed y x || id: x, covariance(unstructured)  lets the slope of x differ across the panels'],
      [/^(xtmg|xtpmg|xtdcce2?)$/, 'mean-group estimators are not available here;  statsby is not either, but  bysort id: regress y x  prints one regression for each panel. In R:  plm::pmg()'],
      [/^xtqreg$/, 'qreg y x i.id  is the quantile regression with an indicator for each panel'], [/^(xtfrontier|xtstreg|xteregress|xtoprobit|xthreg|xtthres)$/, ''], [/^xtdata$/, 'the deviations from the panel means by hand:' + L('egen mx = mean(x), by(id)', 'gen wx = x - mx')],
      [/^(coefplot)$/, 'coefplot is user-written. Here a plot of the coefficients is' + L('margins, dydx(*)', 'marginsplot') + '\n  and the Regression page draws one too'],
      [/^mat(r(ix?)?)?$/, 'matrices cannot be made here;  _b[x]  and  _se[x]  give a coefficient and its standard error, as in  display _b[x]/_se[x],  and  ereturn list  shows the other results']];
    const h = T.find(q => q[0].test(v)); return h ? h[1] : '';
  }
  // the panel variable (and the time variable, '' without one) that xtset, tsset or the .dta file declared; throws when there is none
  xtPanel(needT) {
    const q = this.ctXt ? this.ctXt() : null, x = this._cpXt || (q && q.u ? { id: q.u, t: q.t } : null);
    if (!x || !x.id || !this._raw.names.includes(x.id)) throw new Error('panel variable not set; use xtset varname ...\n  declare the panel first:  xtset id   or   xtset id year');
    if (needT && !x.t) throw new Error('time variable not set, use xtset panelvar timevar ...');
    return { id: x.id, t: x.t || '' };
  }
  // the panels of the rows given: { G, gi: the panel (0 … G-1, in the panel variable's order) of each row, T: rows in each, code: its value }
  xtGroups(id, rows) {
    const a = this.ceFac(id).a, set = [...new Set(rows.map(i => a[i]))].sort((p, q) => typeof p === 'number' && typeof q === 'number' ? p - q : String(p) < String(q) ? -1 : 1), at = new Map(set.map((v, g) => [v, g])), gi = rows.map(i => at.get(a[i])), T = new Array(set.length).fill(0);
    gi.forEach(g => T[g]++); return { G: set.length, gi, T, code: set };
  }

  // ---------- numbers ----------
  // least squares on columns (X: arrays of the same length): b, (X'X)^-1, residuals and their sum of squares; aliased: the
  // columns that repeat earlier ones (then nothing else)
  xtLs(X, y, w, tol) {
    const k = X.length, n = y.length; if (!k) { let r = 0; for (let i = 0; i < n; i++) r += (w ? w[i] : 1) * y[i] * y[i]; return { b: [], inv: [], res: Float64Array.from(y), rss: r, aliased: [] }; }
    const q = this._E.lsqQR(k), x = new Float64Array(k); for (let i = 0; i < n; i++) { for (let j = 0; j < k; j++) x[j] = X[j][i]; q.add(x, y[i], w ? w[i] : 1); }
    const r = q.solve(tol || 1e-9); if (r.aliased && r.aliased.length) return { aliased: r.aliased, rank: r.rank };
    const b = Float64Array.from(r.b), res = new Float64Array(n); let rss = 0; for (let i = 0; i < n; i++) { let t = y[i]; for (let j = 0; j < k; j++) t -= X[j][i] * b[j]; res[i] = t; rss += (w ? w[i] : 1) * t * t; }
    return { b, inv: r.inv.map(v => Float64Array.from(v)), res, rss, aliased: [], rank: k };
  }
  // columns that nearly repeat one another, such as year, year squared and the constant, lose most digits when their cross products are
  // inverted (the standard errors were wrong in the third digit). Such a model is worked out in orthogonal columns Q = X·A and brought
  // back: b = A·t, V = A·V_t·A'. rows: the data, one array per observation; al(way): also when nothing is close to collinear. Returns the
  // rows to use, to(b), back(t) and var(V); what follows the coefficients (sigma_u, ln alpha …) is passed on as it is
  xtOrth(rows, al) {
    const n = rows.length, k = n ? rows[0].length : 0, same = { X: rows, on: false, to: b => Float64Array.from(b), back: t => Float64Array.from(t), var: V => V }; if (!k || n <= k) return same;
    const q = [], sc = new Float64Array(k), R = Array.from({ length: k }, () => new Float64Array(k)); let low = 1;
    for (let j = 0; j < k; j++) { const v = new Float64Array(n); let s = 0; for (let i = 0; i < n; i++) { v[i] = rows[i][j]; s += v[i] * v[i]; } s = Math.sqrt(s); if (!(s > 0) || !Number.isFinite(s)) return same; sc[j] = s; for (let i = 0; i < n; i++) v[i] /= s;
      for (let g = 0; g < 2; g++) for (let a = 0; a < j; a++) { const u = q[a]; let t = 0; for (let i = 0; i < n; i++) t += u[i] * v[i]; for (let i = 0; i < n; i++) v[i] -= t * u[i]; R[a][j] += t; }
      let d = 0; for (let i = 0; i < n; i++) d += v[i] * v[i]; d = Math.sqrt(d); if (!(d > 1e-13)) return same; R[j][j] = d; if (d < low) low = d; for (let i = 0; i < n; i++) v[i] /= d; q.push(v); }
    if (!al && low > 0.01) return same;
    const f = Math.sqrt(n), A = Array.from({ length: k }, () => new Float64Array(k)); for (let j = 0; j < k; j++) { A[j][j] = 1 / R[j][j]; for (let a = j - 1; a >= 0; a--) { let t = 0; for (let c = a + 1; c <= j; c++) t += R[a][c] * A[c][j]; A[a][j] = -t / R[a][a]; } }
    for (let a = 0; a < k; a++) for (let j = 0; j < k; j++) { A[a][j] *= f / sc[a]; R[a][j] *= sc[j] / f; }
    const mul = (M, t) => { const o = Float64Array.from(t); for (let a = 0; a < k; a++) { let z = 0; for (let j = a; j < k; j++) z += M[a][j] * t[j]; o[a] = z; } return o; }, X = Array.from({ length: n }, (_, i) => { const x = new Float64Array(k); for (let j = 0; j < k; j++) x[j] = q[j][i] * f; return x; });
    const row = u => { const o = Float64Array.from(u); for (let j = 0; j < k; j++) { let z = 0; for (let c = 0; c <= j; c++) z += u[c] * A[c][j]; o[j] = z; } return o; };   // a score, or a row of the design, in the new columns
    return { X, on: true, row, to: b => mul(R, b), back: t => mul(A, t), var: V => { const T = V.map(r => mul(A, r)), m = V.length; for (let c = 0; c < m; c++) { const u = mul(A, T.map(r => r[c])); for (let a = 0; a < m; a++) T[a][c] = u[a]; } for (let a = 0; a < m; a++) for (let c = 0; c < a; c++) T[a][c] = T[c][a] = (T[a][c] + T[c][a]) / 2; return T; } };
  }
  // X'WX of rows of data
  xtCross(X, w) { const k = X[0].length, M = Array.from({ length: k }, () => new Float64Array(k)); X.forEach((x, i) => { const v = w ? w[i] : 1; for (let a = 0; a < k; a++) for (let d = 0; d <= a; d++) M[a][d] += v * x[a] * x[d]; }); for (let a = 0; a < k; a++) for (let d = 0; d < a; d++) M[d][a] = M[a][d]; return M; }
  // the same after leaving out the columns that repeat earlier ones; on: the columns kept
  xtLsR(X, y, w, tol) { let on = X.map((_, j) => j), f = this.xtLs(X, y, w, tol); if (f.aliased.length) { const bad = new Set(f.aliased); on = on.filter(j => !bad.has(j)); f = this.xtLs(on.map(j => X[j]), y, w, 1e-13); } f.on = on; return f; }
  xtCorr(a, b, w) { const n = a.length; let sw = 0, ma = 0, mb = 0; for (let i = 0; i < n; i++) { const v = w ? w[i] : 1; sw += v; ma += v * a[i]; mb += v * b[i]; } ma /= sw; mb /= sw; let ab = 0, aa = 0, bb = 0, A = 0, B = 0; for (let i = 0; i < n; i++) { const v = w ? w[i] : 1, p = a[i] - ma, q = b[i] - mb; ab += v * p * q; aa += v * p * p; bb += v * q * q; A += v * a[i] * a[i]; B += v * b[i] * b[i]; } return aa > 1e-22 * A && bb > 1e-22 * B ? ab / Math.sqrt(aa * bb) : NaN; }
  // the pieces every estimator uses: the slopes' columns (D.X without _cons), their panel means and overall means, the
  // deviations from the panel means. w: weights that are constant within a panel (they leave the panel means as they are)
  xtParts(D, id, w) {
    const n = D.y.length, P = this.xtGroups(id, D.rows), { G, gi, T } = P, js = D.est.map((c, a) => a).filter(a => D.cols[D.est[a]].parts.length), k = js.length, X = js.map(a => { const v = new Float64Array(n); for (let i = 0; i < n; i++) v[i] = D.X[i][a]; return v; });
    let W = 0; const mean = v => { const m = new Float64Array(G); let t = 0; for (let i = 0; i < n; i++) { m[gi[i]] += v[i]; t += (w ? w[i] : 1) * v[i]; } for (let g = 0; g < G; g++) m[g] /= T[g]; return [m, t / W]; };
    for (let i = 0; i < n; i++) W += w ? w[i] : 1;
    const dev = (v, m) => { const d = new Float64Array(n); for (let i = 0; i < n; i++) d[i] = v[i] - m[gi[i]]; return d; }, [gy, yb] = mean(D.y), gx = [], xb = []; X.forEach(v => { const q = mean(v); gx.push(q[0]); xb.push(q[1]); });
    return { ...P, n, k, X, y: D.y, w, W, gx, xb, gy, yb, mean, dev, dX: X.map((v, j) => dev(v, gx[j])), dy: dev(D.y, gy) };
  }
  // the slopes that vary within the panels and do not repeat earlier ones there (the others cannot be estimated with panel effects)
  xtWithinOn(p) {
    const live = p.X.map((v, j) => j).filter(j => { let a = 0, b = 0; for (let i = 0; i < p.n; i++) { a += p.dX[j][i] ** 2; b += (p.X[j][i] - p.xb[j]) ** 2; } return a > 1e-13 * b; });
    const f = this.xtLsR(live.map(j => p.dX[j]), p.dy, p.w); f.on = f.on.map(a => live[a]); return f;
  }
  xtTranspose(X, n) { return Array.from({ length: n }, (_, i) => Float64Array.from(X, v => v[i])); }
  // R2 within, between and overall: squared correlations of the prediction with the outcome ([XT] xtreg, Assessing goodness of fit)
  // build .156: overall without the weights, as Stata 19 prints it (S6-weights)
  xtR2(p, xb) { const [m] = p.mean(xb), sq = v => v * v; return { w: sq(this.xtCorr(p.dev(xb, m), p.dy, p.w)), b: sq(this.xtCorr(m, p.gy)), o: sq(this.xtCorr(xb, p.y)) }; }
  // build .156: xtreg, fe absorb(v …): the effects of other categorical variables taken out beside the panels', by alternating
  // projections ([XT] xtreg, Methods and formulas: Halperin's product of the projections). L: a list of groupings { gi, G }
  xtAbsProj(v, L, w) {
    const n = v.length, z = Float64Array.from(v); let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(z[i])); const W = L.map(g => { const s = new Float64Array(g.G); for (let i = 0; i < n; i++) s[g.gi[i]] += w ? w[i] : 1; return s; }); if (!(top > 0)) return z;
    for (let it = 0; it < 20000; it++) { let mx = 0; L.forEach((g, q) => { const m = new Float64Array(g.G); for (let i = 0; i < n; i++) m[g.gi[i]] += (w ? w[i] : 1) * z[i]; for (let a = 0; a < g.G; a++) { m[a] /= W[q][a]; mx = Math.max(mx, Math.abs(m[a])); } for (let i = 0; i < n; i++) z[i] -= m[g.gi[i]]; }); if (L.length < 2 || mx <= 4e-15 * top) return z; if (it > 200 && mx <= 1e-11 * top) return z; }
    throw new Error('convergence not achieved\n(the effects of the absorbed variables could not be separated)');
  }
  // the effects themselves: r = u of the panels + d of the absorbed variables + e ([XT] xtreg postestimation, Predictions … with absorbed variables)
  xtAbsEff(r, P, L, w) {
    const n = r.length, e = Float64Array.from(r), u = new Float64Array(P.G), d = new Float64Array(n), W = new Float64Array(P.G); let top = 0; for (let i = 0; i < n; i++) { W[P.gi[i]] += w ? w[i] : 1; top = Math.max(top, Math.abs(r[i])); }
    for (let it = 0; it < 20000 && top > 0; it++) { const m = new Float64Array(P.G); let mx = 0; for (let i = 0; i < n; i++) m[P.gi[i]] += (w ? w[i] : 1) * e[i]; for (let g = 0; g < P.G; g++) { m[g] /= W[g]; u[g] += m[g]; mx = Math.max(mx, Math.abs(m[g])); } for (let i = 0; i < n; i++) e[i] -= m[P.gi[i]];
      const z = this.xtAbsProj(e, L, w); for (let i = 0; i < n; i++) { const q = e[i] - z[i];   // what the absorbed variables take
        mx = Math.max(mx, Math.abs(q)); d[i] += q; e[i] = z[i]; } if (mx <= 4e-15 * top || it > 200 && mx <= 1e-11 * top) break; }
    return { u, d, e };
  }
  // a remark of the console's own in lines of 78 characters; \u00a0 holds words together
  xtWrap(t) { const o = []; let l = ''; t.split(' ').forEach(w => { if ((l + ' ' + w).length > 78) { o.push(l); l = ' ' + w; } else l = l ? l + ' ' + w : w; }); return [...o, l].map(v => v.replace(/\u00a0/g, ' ')); }
  // how many effects the panels and the absorbed variables have together (all), and the absorbed variables alone (abs): the rank of their
  // indicators. With two variables, their levels less the number of connected sets; with more, elimination on the cross products
  xtAbsRank(p, L) {
    const n = p.gi.length, sets = (a, b) => { const r = Int32Array.from({ length: a.G + b.G }, (_, i) => i), f = i => { while (r[i] !== i) i = r[i] = r[r[i]]; return i; }; let c = a.G + b.G; for (let i = 0; i < n; i++) { const u = f(a.gi[i]), v = f(a.G + b.gi[i]); if (u !== v) { r[u] = v; c--; } } return c; };
    const rank = A => { if (!A.length) return 1; if (A.length === 1) return A[0].G; if (A.length === 2) return A[0].G + A[1].G - sets(A[0], A[1]); const big = A.slice().sort((a, b) => b.G - a.G), q = big[0], R = big.slice(1), at = []; let m = 0; R.forEach(g => { at.push(m); m += g.G; }); if (m > 1500) return A.reduce((t, g) => t + g.G, 0) - A.length + 1;
      const cn = new Float64Array(q.G), T = Array.from({ length: q.G }, () => new Map()), S = Array.from({ length: m }, () => new Float64Array(m)); for (let i = 0; i < n; i++) { cn[q.gi[i]]++; const J = R.map((g, z) => at[z] + g.gi[i]); J.forEach(j => { T[q.gi[i]].set(j, (T[q.gi[i]].get(j) || 0) + 1); J.forEach(l => { S[j][l]++; }); }); }
      T.forEach((t, g) => { for (const [j, a] of t) for (const [l, b] of t) S[j][l] -= a * b / cn[g]; }); return q.G + this.ceInvsym(S, 1e-9).rank; };
    return { all: rank([p, ...L]), abs: rank(L) };
  }
  // the variables of absorb(): a varlist, then the method (halperin or cimmino: the same estimates by other steps)
  xtAbsVars(sp, id) {
    const o = this.ceOptGet(sp.OL, 'absorb', 3); if (o === undefined) return []; const t = String(o), ci = t.indexOf(','), m = ci >= 0 ? t.slice(ci + 1).trim() : ''; if (m && !/^(halperin|cimmino)$/.test(m)) throw new Error('option ' + m.split(/[\s(]/)[0] + ' not allowed\n(absorb(varlist, halperin) or absorb(varlist, cimmino); both give the same estimates)');
    const L = (ci >= 0 ? t.slice(0, ci) : t).trim(); if (!L) throw new Error('absorb() invalid -- varlist required'); if (/[#.]/.test(L)) throw new Error('factor-variable and time-series operators not allowed\n(absorb() takes the names of categorical variables; continuous ones, c.x, are part of StataNow)');
    const q = this.cxVarlist(L), vs = q.vars; if (q.bad.length) throw new Error('variable ' + q.bad[0] + ' not found'); if (vs.includes(id)) throw new Error(id + ' is the panel variable: its effects are absorbed already'); return [...new Set(vs)];
  }

  // ---------- xtreg ----------
  xtXtreg(s) {
    const ci = this.cxTopComma(s), body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '').trim(), OL = this.ceOptList(ci >= 0 ? s.slice(ci + 1) : ''), MOD = ['fe', 're', 'be', 'mle', 'cre', 'pa'];
    if (!body) return this.xtReplay(s, OL);
    const ms = OL.filter(o => MOD.includes(o.k) && o.v === true).map(o => o.k), model = ms[0] || 're'; if (new Set(ms).size > 1) throw new Error('only one of re, fe, be, mle, cre, or pa can be specified');
    if (model === 'pa') { if (this.xlPa) return this.xlPa(s, 'regress'); throw new Error('xtreg, pa (the population-averaged model) is not available here. Nothing was run.\n(xtreg, re and xtreg, mle fit the same equal-correlation model by other estimators)'); }
    const sp = this.ceSpecOf(s); this._ceSp = sp; this.xtOptions(sp, model);
    const io = sp.OL.find(o => o.k === 'i' && o.v !== true); let id, iw = ''; if (io) { id = this.cxVarFind(String(io.v).trim()); if (!id) throw new Error('variable ' + String(io.v).trim() + ' not found'); { // build .156: Stata warns when i() is not the panel variable that xtset declared, and refuses text (S6-refusals:14)
        const q = this.xtPanelT(); iw = q && q.id !== id ? 'warning: existing panel variable is not ' + id : ''; if (this.cdNum && !this.cdNum(id)) throw new Error((iw ? iw + '\n' : '') + 'string variables not allowed in varlist;\n' + id + ' is a string variable'); } } else id = this.xtPanel(false).id;
    if (!sp.toks.length) throw new Error('varlist required'); this.ceNoText(sp.toks[0], 'xtreg'); this.ceFvCheck(sp.toks.slice(1), sp.ifs);
    const e = this.xtFit(sp, model, id); if (iw) e.notes.unshift(iw); e.rsub = this.ceRowsR(sp) || ''; return this.ceFinish(s, e, this.xtRcode(e, sp));
  }
  // the options of each model: another model's option is refused as Stata refuses it, one that is not here yet by name
  xtOptions(sp, model) {
    const min = { vce: 3, robust: 1, cluster: 2, level: 1, eform: 2, nolog: 5, log: 3, i: 1, absorb: 3, nosigmau: 8, nouitest: 8, sa: 2, theta: 2, nomeans: 6, wls: 1, noconstant: 6, dfabsorb: 5, tolerance: 3, ltolerance: 4, nrtolerance: 5 }, own = { fe: ['nolog', 'log', 'absorb', 'nosigmau', 'nouitest', 'dfabsorb'], re: ['sa', 'theta'], be: ['wls'], mle: ['nolog', 'log', 'noconstant', 'tolerance', 'ltolerance', 'nrtolerance'], cre: ['sa', 'nomeans'] }[model], all = ['vce', 'robust', 'cluster', 'level', 'eform', 'i'];
    const soon = { fe: [/^clustert/, /^iter/, /^tol/, /^apcrit/], mle: [/^iter/, /^from$/, /^trace$/, /^dif/, /^tech/] }[model] || [], disp = /^(noci|nopv\w*|noomit\w*|vsquish|noempty\w*|base\w*|allbase\w*|nofvlab\w*|fvwrap\w*|cformat|pformat|sformat|nolstretch|coefl\w*|dfci|dfpv\w*|nohead\w*|notable)$/;
    for (const o of sp.OL) {
      if (o.cap) throw new Error('option ' + o.cap + (o.v === true ? '' : '()') + ' not allowed\n(the names of options are written in small letters:  ' + o.k + ')');
      if (/^(fe|re|be|mle|cre|pa)$/.test(o.k) && o.v === true) continue; const f = [...all, ...own].find(k => k.startsWith(o.k) && o.k.length >= min[k]); if (f) { o.k = f; this.ceOptArg(o, /^(vce|cluster|level|i|absorb|(l|nr)?tolerance)$/.test(f)); if (/tolerance$/.test(f) && !(Number(o.v) >= 0)) throw new Error('option ' + f + '() incorrectly specified');   // build .157: the fit here always goes on to the maximum, as Stata's does with tolerance(1e-10) ltolerance(1e-12) nrtolerance(1e-12) (S7-mle:2)
        if (o.v !== true && !/^(vce|cluster|level|i|eform|absorb|(l|nr)?tolerance)$/.test(f)) throw new Error('option ' + f + '() not allowed'); continue; }
      const nm = o.k + (o.v === true ? '' : '()'), oth = Object.keys(min).find(k => k.startsWith(o.k) && o.k.length >= min[k]);
      if (disp.test(o.k) || soon.some(r => r.test(o.k))) throw new Error('option ' + nm + ' is not available with xtreg, ' + model + ' here. The model was not run.');
      throw new Error('option ' + nm + ' not allowed' + (oth ? '\n(' + oth + ' goes with xtreg, ' + { sa: 're and cre', theta: 're', nomeans: 'cre', wls: 'be', noconstant: 'mle and pa', nolog: 'fe, mle and pa', log: 'fe, mle and pa', absorb: 'fe', nosigmau: 'fe', nouitest: 'fe', dfabsorb: 'fe', tolerance: 'mle', ltolerance: 'mle', nrtolerance: 'mle' }[oth] + ')' : ''));
    }
    if (sp.wt || sp.wv) { const w = sp.wt || 'aw', ok = { fe: ['aw', 'fw', 'pw'], mle: ['iw'] }[model] || []; if (!ok.includes(w)) throw new Error(ok.length ? { aw: 'aweights', fw: 'fweights', pw: 'pweights', iw: 'iweights' }[w] + ' not allowed\n(xtreg, ' + model + ' takes ' + (model === 'fe' ? 'aweights, fweights and pweights' : 'iweights') + ')' : 'weights not allowed\n(weights go with xtreg, fe; iweights with xtreg, mle)'); sp.wt = w; }
  }
  // vce(): { kind: conventional | cluster, v: the cluster variable, typed: conventional | oim | robust | cluster | hc2 }
  xtVce(sp, model, id) {
    const vo = String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim(), cl = this.ceOptGet(sp.OL, 'cluster', 2), rb = this.ceOptGet(sp.OL, 'robust', 1) === true, m = vo.match(/^cl(?:u(?:s(?:t(?:er?)?)?)?)?\s+(.+)$/i), conv = model === 'mle' ? 'oim' : 'conventional';
    let v = m ? m[1].trim() : cl !== undefined && cl !== true ? String(cl).trim() : ''; const typed = v ? 'cluster' : rb || /^r(o(b(u(st?)?)?)?)?$/i.test(vo) || sp.wt === 'pw' ? 'robust' : conv;
    if (vo && !m && !/^r(o(b(u(st?)?)?)?)?$/i.test(vo)) {
      // build .156: Stata 19 without StataNow stops at vce(dkraay …) and vce(hc3), in these words; vce(hc2 [clustvar]) runs with fe
      const dk = vo.match(/^dkraay\b\s*(\S*)/i); if (dk) throw new Error((model === 'fe' && dk[1] ? /^\d/.test(dk[1]) ? dk[1] + ' invalid name' : 'variable ' + dk[1] + ' not found' : 'vcetype dkraay not allowed') + '\n(Driscoll–Kraay standard errors, vce(dkraay …), are part of StataNow: Stata 19 without it stops here too. In R:  sandwich::vcovPL or plm::vcovSCC)');
      const h2 = model === 'fe' && vo.match(/^hc2\b\s*([^,]*?)\s*(,.*)?$/i); if (h2) { if (h2[2]) throw new Error('vce(' + vo + '): the option ' + h2[2].slice(1).trim() + ' is not available with xtreg here. The model was not run.'); if (sp.wt || sp.wv) throw new Error('vce(hc2) with weights is not available with xtreg here. The model was not run.'); if (this.ceOptGet(sp.OL, 'absorb', 3) !== undefined) throw new Error('vce(hc2) may not be combined with absorb()'); let q = id; if (h2[1]) { q = /\s/.test(h2[1]) ? '' : this.cxVarFind(h2[1].replace(/^i\./i, '')); if (!q) throw new Error(/\s/.test(h2[1]) ? 'vce(hc2) takes one cluster variable' : 'variable ' + h2[1] + ' not found'); } return { kind: 'cluster', v: q, typed: 'hc2', hc2: true }; }
      if (/^hc[23]/i.test(vo)) throw new Error('vcetype ' + vo.split(/[\s,]/)[0] + ' not allowed\n(' + (/^hc3/i.test(vo) && model === 'fe' ? 'vce(hc3) with xtreg, fe is part of StataNow; vce(hc2) and vce(robust) run' : 'vce(hc2) goes with xtreg, fe; vce() takes ' + conv + ', robust or cluster var here') + ')');
      if (/^(boot|jack)/i.test(vo)) throw new Error('vce(' + vo + ') is not available with xtreg here (' + conv + ', robust, cluster var). The model was not run.');
      if (!(model === 'mle' ? /^oim$/i : /^conv(e(n(t(i(o(n(al?)?)?)?)?)?)?)?$/i).test(vo)) throw new Error('vcetype ' + vo.split(/\s/)[0] + ' not allowed\n(vce() takes ' + conv + ', robust or cluster var here)');
    }
    if (typed === conv) return { kind: 'conventional', typed }; if (model === 'be') throw new Error('vcetype ' + typed + ' not allowed\n(xtreg, be takes the conventional standard errors only)');
    if (v) { if (/\s/.test(v)) { // build .156: of several cluster variables each must hold the panels; Stata names the first that does not
        const g = this.ceFac(id).a; for (const t of v.split(/\s+/)) { const r = this.cxVarFind(t.replace(/^i\./i, '')); if (!r) throw new Error('variable ' + t + ' not found'); const a = this.ceFac(r).a, m = new Map(); for (let i = 0; i < a.length; i++) { if (!this.ceOk(a[i]) || !this.ceOk(g[i])) continue; if (!m.has(g[i])) m.set(g[i], a[i]); else if (m.get(g[i]) !== a[i]) throw new Error('panels are not nested within clusters\ncluster variable ' + r); } }
        throw new Error('vce(cluster ' + v + '): one cluster variable at a time with xtreg here. The model was not run.'); } const r = this.cxVarFind(v.replace(/^i\./i, '')); if (!r) throw new Error('variable ' + v + ' not found'); v = r; } else v = id;
    return { kind: 'cluster', v, typed };
  }
  xtFit(sp, model, id) {
    const vc = this.xtVce(sp, model, id), nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, abv = model === 'fe' ? this.xtAbsVars(sp, id) : [], D = this.ceDesign(sp, { cons: !nocons, extra: [this.ceFac(id).a, ...abv.map(v => this.ceFac(v).a)], rm: model !== 'fe' }), lvl = this.ceLevelOf(sp), n = D.y.length; if (n < 2) throw new Error('insufficient observations');
    let w = D.w; const p0 = this.xtGroups(id, D.rows);
    if (w) { const m = new Map(); D.rows.forEach((r, i) => { const g = p0.gi[i]; if (!m.has(g)) m.set(g, w[i]); else if (m.get(g) !== w[i]) throw new Error('weight must be constant within ' + id); }); if (sp.wt === 'aw' || sp.wt === 'pw') { const t = w.reduce((a, v) => a + v, 0); w = Float64Array.from(w, v => v * n / t); } }
    let keys = null, Gc = 0; if (vc.kind === 'cluster') { const a = this.ceFac(vc.v).a; keys = D.rows.map(i => a[i]); if (vc.v !== id) { const m = new Map(); keys.forEach((k, i) => { const g = p0.gi[i]; if (!m.has(g)) m.set(g, k); else if (m.get(g) !== k) throw new Error('panels are not nested within clusters\n(each ' + id + ' must lie in one ' + vc.v + ' at all times)'); }); } Gc = new Set(keys).size; }
    const p = this.xtParts(D, id, w), ctx = { sp, model, id, D, p, w, vc, keys, Gc, lvl, nocons, n, ab: null };
    if (abv.length) { const L = abv.map(v => ({ v, ...this.xtGroups(v, D.rows) })), A = [{ gi: p.gi, G: p.G }, ...L], ax = L.reduce((t, g) => t + g.G - 1, 0); ctx.ab = { L, ax, ty: p.dy }; if (!(n - p.G - ax > 0)) throw new Error('insufficient observations'); p.dX = p.dX.map(v => this.xtAbsProj(v, A, w)); p.dy = this.xtAbsProj(p.dy, A, w); }   // build .156
    ctx.N = w && sp.wt === 'fw' ? w.reduce((a, v) => a + v, 0) : n;
    const e = { fe: () => this.xtFe(ctx), re: () => this.xtRe(ctx), be: () => this.xtBe(ctx), mle: () => this.xtMl(ctx), cre: () => this.xtCre(ctx) }[model]();
    if (this.ceOptGet(sp.OL, 'eform', 5) !== undefined) { const q = this.ceOptGet(sp.OL, 'eform', 5); e.eform = q === true ? 'exp(b)' : String(q).replace(/^"|"$/g, '').slice(0, 11) || 'exp(b)'; }
    return e;
  }
  // a predictor left out: its name as Stata writes it (o.x, 2o.race) and the note
  xtOmit(D, cs, from) { cs.sort((a, b) => a - b).forEach(j => { const c = D.cols[j]; c.omit = 'o'; D.notes.push('note: ' + c.name + ' omitted' + (from || '') + ' because of collinearity.'); if (!from) c.name = this.xtOname(c.name); }); }
  xtOname(t) { return this.fvOname(t); }
  // the sandwich clustered on the panels (or on what holds them) for a regression of the transformed data; f: the finite-sample factor
  xtSand(X, res, B, c, f) {
    const n = res.length, O = this.xtOrth(this.xtTranspose(X, n)), k = X.length, w = c.w; let Bq = B; if (O.on) Bq = this.ceInvsym(this.xtCross(O.X, w)).inv;
    const S = Array.from({ length: n }, (_, i) => { const u = (w ? w[i] : 1) * res[i]; return Float64Array.from(O.X[i], v => v * u); }); return O.var(this.ceSand(Bq, this.ceMeat(S, c.keys).M, f));
  }
  // what every xtreg model keeps
  xtE(c, title, M, more) {
    const { D, p, sp, vc, id, lvl } = c, cl = vc.kind === 'cluster', wt = sp.wv ? sp.wt : '', wf = c.w ? (() => { const a = new Float64Array(this._raw.n); D.rows.forEach((i, q) => { a[i] = c.w[q]; }); return a; })() : null;
    const e = { cmd: 'xtreg', title, title0: '', depvar: D.dep, ...M, N: c.N, df_r: 0, ll: NaN, ll0: NaN, family: 'gaussian', link: 'identity', sample: D.sample, w: wf, wtype: { fw: 'fweight', aw: 'aweight', pw: 'pweight', iw: 'iweight' }[wt] || '', vce: cl ? 'cluster' : c.model === 'mle' ? 'oim' : 'conventional', vcetype: cl ? vc.hc2 ? 'Robust HC2' : 'Robust' : '', G: cl ? [c.Gc] : null, clv: cl ? [vc.v] : null, level: lvl, notes: D.notes, noeq: c.model !== 'mle', lin1: true, head: [], ...more };
    e.xt = { model: c.model, id, vce: vc.typed, toks: sp.toks.slice(), OL: sp.OL.filter(o => /^(vce|robust|cluster|sa)$/.test(o.k)), N_g: p.G, g_min: Math.min(...p.T), g_avg: p.n / p.G, g_max: Math.max(...p.T), Tbar: p.G / p.T.reduce((t, v) => t + 1 / v, 0), wv: sp.wv || '', ...(more && more.xt) };
    e.xt.Tcon = e.xt.g_min === e.xt.g_max ? 1 : 0;
    // ereturn list and e(name): the names [XT] xtreg lists under Stored results
    e.emac = line => { const x = e.xt, m = c.model, w = sp.wv ? { wtype: e.wtype, wexp: '= ' + sp.wv } : {}, v = { ...(cl ? { clustvar: vc.v } : {}), vce: x.vce, ...(cl ? { vcetype: e.vcetype } : {}) };
      // build .156: the names and the order of Stata's own ereturn list (S6-fe:22, S6-re:12, S6-stored:1)
      if (m === 'fe') return { properties: 'b V', depvar: e.depvar, absvar: [x.id, ...(x.abs || []).map(g => g.v)].join(' '), ...(x.abs ? { apm: x.apm } : {}), ivar: x.id, ...v, ...w, model: 'fe', predict: 'xtrefe_p', marginsnotok: 'E U UE SCore STDP XBU XBD D', cmd: 'xtreg', estat_cmd: 'xtreg_estat', cmdline: line };
      if (m === 're' || m === 'cre') return { estat_cmd: 'xtreg_estat', cmdline: line, cmd: 'xtreg', marginsnotok: 'E U UE SCore STDP XBU', ...(m === 'cre' ? { marginsok: 'default xb' } : {}), predict: m === 'cre' ? 'xtrecre_p' : 'xtrere_p', model: m, ivar: x.id, ...v, depvar: e.depvar, chi2type: 'Wald', sa: x.sa ? 'sa' : '', properties: 'b V' };
      if (m === 'be') return { cmdline: line, estat_cmd: 'xtreg_estat', title: e.title, ...(x.typ ? { typ: x.typ } : {}), cmd: 'xtreg', predict: 'xtrefe_p', marginsnotok: 'E U UE SCore STDP XBU', marginstok: 'XB default', model: 'be', ivar: x.id, ...v, ...w, depvar: e.depvar, properties: 'b V' };   // build .157: S7-oldnames:5
      return { ...(m === 'mle' ? { predict: 'xtrefe_p', marginsnotok: 'E U UE SCore STDP XBU' } : {}), cmdline: line, ...(cl ? { clustvar: vc.v } : {}), ...(m === 'be' ? { title: e.title, typ: x.typ } : m === 'mle' ? { title: e.title, distrib: 'Gaussian', chi2_ct: cl ? '' : 'LR' } : {}), ...(sp.wv ? { wtype: e.wtype, wexp: '= ' + sp.wv } : {}), ...(m === 're' || m === 'cre' ? { chi2type: 'Wald', sa: x.sa ? 'sa' : '' } : m === 'mle' ? { chi2type: x.chi2type } : {}), vce: x.vce, vcetype: cl ? 'Robust' : '', depvar: e.depvar, ...(m === 'fe' ? { absvar: x.id } : {}), ivar: x.id, model: m === 'mle' ? 'ml' : m, cmd: 'xtreg', properties: 'b V' }; };
    e.emat = () => { const k = e.cols.length, r = {}; if (c.model === 'be' && k > 1) r.beta = { rows: 1, cols: k - 1 }; if (c.model === 'fe') r.kabsorb = { rows: 1, cols: (e.xt.kab || [1]).length }; if (/^c?re$/.test(c.model)) { if (!e.xt.Tcon) r.theta = { rows: 1, cols: 5 }; r.VCEf = { rows: k, cols: k }; r.bf = { rows: 1, cols: k }; } if (cl && c.model === 'fe') r.V_modelbased = { rows: k, cols: k }; return r; };
    return e;
  }
  // the stored numbers in the order Stata 19 keeps them (tests/stata-cert: the runs' e(), listed as ereturn list prints them); x: name -> value
  xtStored(e, x) {
    const bal = e.xt.Tcon, th = bal ? 'theta' : 'thta_min thta_5 thta_50 thta_95', cl = e.vce === 'cluster', m = e.xt.model, L = m === 'fe' ? cl ? 'N_clust N sum_w df_r r2 rmse mss rss r2_a df_a tss ll ll_0 F df_b df_m r2_w p rank rho sigma sigma_e r2_b r2_o corr sigma_u rc converged k_absorb N_g g_max g_avg g_min Tcon Tbar' : 'F_f p_f Tbar Tcon g_min g_avg g_max N_g k_absorb rc converged sigma_u corr r2_o r2_b sigma_e sigma rho rank p r2_w df_m df_b ll_0 ll tss df_a r2_a rss mss rmse r2 F df_r sum_w N'
      : m === 're' ? 'rank df_m chi2 p sigma_u sigma_e sigma rho rmse N Tbar Tcon N_g g_min g_avg g_max ' + (bal ? 'theta r2_o r2_b r2_w N_clust' : th + ' N_clust r2_w r2_b r2_o thta_max') : m === 'be' ? 'sum_w df_m F r2 rmse mss rss r2_a ll ll_0 df_r rank N_g N Tbar Tcon r2_b r2_o r2_w g_min p g_max g_avg'
        : m === 'mle' ? 'll_0 ll df_m chi2 N_g g_min g_avg g_max N N_clust r2_p rank ll_c chi2_c sigma_u sigma_e rho k_eq_skip k_eq p' : (bal ? th : th + ' thta_max') + ' corr N N_g g_min g_avg g_max chi2 df_m r2_w r2_b r2_o sigma_u sigma_e sigma rho chi2_mundlak df_mundlak p_mundlak Tcon Tbar p rank rmse N_clust';
    const v = { N: e.N, N_g: e.xt.N_g, g_min: e.xt.g_min, g_avg: e.xt.g_avg, g_max: e.xt.g_max, Tcon: e.xt.Tcon, Tbar: e.xt.Tbar, N_clust: cl ? e.G[0] : NaN, rank: e.rank, ...x }, o = {}; L.split(' ').forEach(k => { if (v[k] !== undefined) o[k] = v[k]; }); return o;
  }
  // theta of re and cre: the smallest, the 5th, 50th and 95th percentiles over the panels, and the largest
  xtTheta(th, G) { const so = Float64Array.from(th).sort(), pc = a => { const h = G * a / 100, j = Math.floor(h); return h > j ? so[Math.min(G - 1, j)] : (so[Math.max(0, j - 1)] + so[Math.min(G - 1, j)]) / 2; }; return { theta: so[0], thta_min: so[0], thta_5: pc(5), thta_50: pc(50), thta_95: pc(95), thta_max: so[G - 1] }; }
  // the header shared by fe, re, be and cre
  xtHead(e, mid, corr) {
    const R = (v, k) => String(v).padStart(k), x = e.xt, f4 = v => R(Number.isFinite(v) ? v.toFixed(4) : '.', 6), H = (l, k, v) => l.padEnd(48) + k.padEnd(18) + '=' + R(v, 11), r = (l, k, v) => l.padEnd(48) + R(k, 17) + ' =' + R(v, 11), w = (l, v) => Number.isFinite(v) ? l + f4(v) : '', F =   // build .156: an R2 that does not exist leaves its place empty
      v => !Number.isFinite(v) ? '.' : v < 1e8 ? v.toFixed(2) : v.toExponential(2);
    e.head = [H(e.title, 'Number of obs', this.fmtN(e.N)), H('Group variable: ' + this.abbr(x.id, 12), 'Number of groups', this.fmtN(x.N_g)), '', 'R-squared:'.padEnd(48) + 'Obs per group:', r(w('     Within  = ', x.r2_w), 'min', this.fmtN(x.g_min)), r(w('     Between = ', x.r2_b), 'avg', x.g_avg.toFixed(1)), r(w('     Overall = ', x.r2_o), 'max', this.fmtN(x.g_max)), '', H('', mid[0], F(mid[1])), H(corr, mid[2], Number.isFinite(mid[3]) ? mid[3].toFixed(4) : '.'), ''];
    if (e.vce === 'cluster') e.head.push(('(Std. err. adjusted for ' + this.fmtN(e.G[0]) + ' clusters in ' + e.clv[0] + ')').padStart(78));
  }
  xtSig(e) { const g = v => (Number.isFinite(v) ? this.cqG0(v, 10).trim() : '.').padStart(11), l = (t, v) => t.padStart(12) + ' |' + g(v), x = e.xt; if (x.nosu) return ['-------------+' + '-'.repeat(64), l('sigma_e', x.sigma_e)]; return ['-------------+' + '-'.repeat(64), l('sigma_u', x.sigma_u), l('sigma_e', x.sigma_e), l('rho', x.rho) + '   (fraction of variance due to u_i)']; }

  // fe: least squares on the deviations from the panel means, the overall means added back (_cons is the average intercept);
  // N - n - K degrees of freedom; vce(robust) clusters on the panels with G/(G-1)·(N-1)/(N-K)
  xtFe(c) {
    const { D, p, w, N, vc } = c, E = this._E, f = this.xtWithinOn(p), k = f.on.length, js = D.est.filter(j => D.cols[j].parts.length), jc = D.est.find(j => !D.cols[j].parts.length);
    // build .157: dfabsorb counts only the absorbed effects that the panels, and the variables before them, do not give already (S7-review:4)
    this.xtOmit(D, js.filter((_, a) => !f.on.includes(a))); this.xtOrderNotes(D); const ab = c.ab, dfab = this.ceOptGet(c.sp.OL, 'dfabsorb', 5) !== undefined, G = p.G, adj = dfab && ab ? ab.L.map((_, i) => this.xtAbsRank(p, ab.L.slice(0, i + 1)).all).map((r, i, z) => r - (i ? z[i - 1] : G)) : null, ax = adj ? adj.reduce((t, v) => t + v, 0) : ab ? ab.ax : 0, dfe = N - G - k - ax, opt = q => this.ceOptGet(c.sp.OL, q, 8) !== undefined, noui = opt('nouitest'), nosu = noui || opt('nosigmau') || G < 2; if (dfab && !ab) throw new Error('option dfabsorb requires option absorb()'); if (!(dfe > 0)) throw new Error('insufficient observations\n(' + this.fmtN(N) + ' observations in ' + this.fmtN(G) + (G === 1 ? ' panel' : ' panels') + ' leave no degrees of freedom for the within regression)');
    const b = f.b, xm = f.on.map(a => p.xb[a]), a0 = k ? p.yb - b.reduce((t, v, a) => t + v * xm[a], 0) : this.xtSumK(p.y, w) / p.W, s2 = f.rss / dfe, K = k + 1, B = Array.from({ length: K }, () => new Float64Array(K)); let q = 1 / p.W;
    for (let a = 0; a < k; a++) { let t = 0; for (let d = 0; d < k; d++) { B[a][d] = f.inv[a][d]; t += f.inv[a][d] * xm[d]; } B[a][k] = B[k][a] = -t; q += t * xm[a]; } B[k][k] = q;
    const Xs = vc.kind === 'cluster' ? [...f.on.map((a, r) => { const v = p.dX[a], m = xm[r], o = new Float64Array(p.n); for (let i = 0; i < p.n; i++) o[i] = v[i] + m; return o; }), new Float64Array(p.n).fill(1)] : null;
    const V = vc.hc2 ? this.xtHc2(Xs, f.res, c) : Xs ? this.xtSand(Xs, f.res, B, c, c.Gc / (c.Gc - 1) * (N - 1) / (N - K - ax)) : B.map(r => r.map(v => v * s2));   // build .156: the absorbed categories count in the factor
    D.est = [...f.on.map(a => js[a]), jc]; const M = this.ceMakeE(D, [...b, a0], V);
    const xb = new Float64Array(p.n); f.on.forEach((a, r) => { const v = p.X[a]; for (let i = 0; i < p.n; i++) xb[i] += v[i] * b[r]; }); const [mx] = p.mean(xb), u = ab ? this.xtAbsEff(Float64Array.from(p.y, (v, i) => v - a0 - xb[i]), p, ab.L, w).u : Float64Array.from(p.gy, (v, g) => v - a0 - mx[g]), uo = Float64Array.from(p.gi, g => u[g]);
    let su = NaN; if (G > 1) { let m = 0; for (const v of u) m += v / G; su = Math.sqrt(u.reduce((t, v) => t + (v - m) ** 2, 0) / (G - 1)); }
    const fp = this.xtLsR([...f.on.map(a => p.X[a]), new Float64Array(p.n).fill(1)], p.y, w, 1e-12), Ff = G > 1 ? (fp.rss - f.rss) / (G - 1) / s2 : NaN, r2 = this.xtR2(p, xb), dy0 = ab ? ab.ty : p.dy; let tw = 0, tt = 0; for (let i = 0; i < p.n; i++) { const v = w ? w[i] : 1; tw += v * dy0[i] ** 2; tt += v * (p.y[i] - p.yb) ** 2; }
    // build .156: without predictors the prediction is the constant; the R2 between is then the correlation of the panels' means with the rounding errors of the constant's
    if (!k) { r2.w = 0; r2.o = NaN; const m = Float64Array.from(p.T, T => { let t = 0; for (let i = 0; i < T; i++) t += a0; return t / T; }), mu = v => v.reduce((t, z) => t + z, 0) / G, m1 = mu(m), m2 = mu(p.gy); let s = 0, s1 = 0, s3 = 0; for (let g = 0; g < G; g++) { s += (m[g] - m1) * (p.gy[g] - m2); s1 += (m[g] - m1) ** 2; s3 += (p.gy[g] - m2) ** 2; } r2.b = G > 1 ? s * s / s1 / s3 : NaN; }
    if (G < 2) r2.b = NaN;
    const e = this.xtE(c, 'Fixed-effects (within) regression', M, { df_r: vc.kind === 'cluster' ? c.Gc - 1 : dfe, rank: K }), x = e.xt;
    x.kab = [G, ...(ab ? ab.L.map(g => g.G) : [])]; x.nosu = nosu; if (nosu) su = NaN; Object.assign(x, { r2_w: k ? 1 - f.rss / tw : 0, r2_b: r2.b, r2_o: r2.o, sigma_u: su, sigma_e: Math.sqrt(s2), corr: k && !nosu ? this.xtCorr(uo, xb) : NaN, F_f: vc.kind === 'cluster' ? NaN : Ff, df_a: G - 1, df_e: dfe, rss: f.rss, mss: tw - f.rss, tss: tt, rmse: Math.sqrt(s2) }); x.rho = su * su / (su * su + s2);
    e.rmse = x.rmse; const L = v => -0.5 * N * (Math.log(2 * Math.PI) + Math.log(v / N) + 1); e.ll = L(f.rss); e.ll0 = L(tw);
    const wa = this.ceWaldAll(e), F = wa.q ? wa.W / wa.q : k ? NaN : 0; x.F = F; x.df_b = wa.q; x.p = wa.q ? E.pF(F, wa.q, e.df_r) : NaN; x.p_f = E.pF(Ff, G - 1, dfe);
    this.xtHead(e, ['F(' + wa.q + ', ' + e.df_r + ')', F, 'Prob > F', x.p], nosu ? '' : 'corr(u_i, Xb) = ' + (Number.isFinite(x.corr) ? x.corr.toFixed(4) : '     .')); e.after = this.xtSig(e);
    if (nosu) { const i = e.head.findIndex(l => /Prob > F +=/.test(l)); if (i >= 0) e.head.splice(i, 2); }   // build .156: with one panel Stata prints neither corr() nor the p-value; build .157: nor with nosigmau or nouitest
    if (ab) { x.abs = ab.L.map(g => ({ v: g.v, G: g.G })); x.apm = /,\s*cimmino\b/.test(String(this.ceOptGet(c.sp.OL, 'absorb', 3))) ? 'cimmino' : 'halperin'; const at = vc.kind === 'cluster' ? e.head.length - 1 : e.head.length; const wl = '-'.repeat(adj ? 39 : 26); e.head.splice(at, 0, wl, 'Absorbed variable | Levels' + (adj ? '  Adjusted DF' : ''), '-'.repeat(18) + '+' + '-'.repeat(wl.length - 19), ...x.abs.map((g, i) => this.abbr(g.v, 17).padStart(17) + ' |' + this.fmtN(g.G).padStart(7) + (adj ? this.fmtN(adj[i]).padStart(13) : '')), wl); }
    if (noui) x.F_f = x.p_f = NaN;
    if (vc.kind !== 'cluster' && G > 1 && !noui) e.foot = [('F test that all u_i=0: F(' + (G - 1) + ', ' + dfe + ') = ' + (Number.isFinite(Ff) ? Ff.toFixed(2) : '.')).padEnd(61) + 'Prob > F = ' + (Number.isFinite(x.p_f) ? x.p_f.toFixed(4) : '.')];
    // the effects of the absorbed variables that the panels and the variables before them do not give already: Stata's degrees of freedom take
    // them for independent unless dfabsorb is typed ([R] areg, Methods and formulas)
    const A = ab ? this.xtAbsRank(p, ab.L) : null, dup = ab ? ax - (A.all - G) : 0;
    if (ab && e.foot && k + ax) { // Stata's F compares with a regression without the absorbed variables too, yet counts only the panels: the test that keeps them, for the reader
      const q = this.xtLsR([...f.on.map(a => this.xtAbsProj(p.X[a], ab.L, w))], this.xtAbsProj(p.y, ab.L, w), w, 1e-12), d1 = A.all - A.abs, d2 = dfe + dup, F2 = d1 > 0 ? (q.rss - f.rss) / d1 / (f.rss / d2) : NaN; x.F_f2 = F2;
      e.foot.push(...this.xtWrap('(this test, Stata\'s, leaves out ' + ab.L.map(g => g.v).join(' and ') + ' together with the panels; with ' + (ab.L.length > 1 ? 'them' : ab.L[0].v) + ' in both models the panels have F(' + d1 + ',\u00a0' + d2 + ')\u00a0=\u00a0' + (Number.isFinite(F2) ? F2.toFixed(2) : '.') + ', Prob\u00a0>\u00a0F\u00a0=\u00a0' + (Number.isFinite(F2) ? E.pF(F2, d1, d2).toFixed(4) : '.') + ')')); }
    if (dup > 0) e.dupA = this.xtWrap('(the effects of ' + ab.L.map(g => g.v).join(' and ') + ' overlap with those of the panels' + (ab.L.length > 1 ? ' or with each other' : '') + ', and ' + this.fmtN(dup) + (dup === 1 ? ' degree of freedom is' : ' degrees of freedom are') + ' taken twice, as in Stata. ' + (A.all === G ? 'Without absorb() the coefficients are the same and the standard errors are right)' : 'Counted once, every standard error would be multiplied by ' + Math.sqrt(vc.kind === 'cluster' ? (N - K - ax) / (N - K - ax + dup) : dfe / (dfe + dup)).toFixed(4) + '; option dfabsorb does that)'));
    if (ab && vc.kind === 'cluster') e.foot = ['(the finite-sample factor of these standard errors counts the ' + this.fmtN(ax) + ' effects of', ' ' + ab.L.map(g => g.v).join(' and ') + ', as R\'s fixest does)']; if (e.dupA) e.foot = [...(e.foot || []), ...e.dupA];
    if (!k && G > 1) e.foot = [...(e.foot || []), ...this.xtWrap('(without predictors there is no R-squared between: what Stata prints, and the console copies, comes from rounding errors)')];
    // for margins: an omitted predictor is, within the panels, a constant plus the others (its overall mean is estimable, another value is not)
    e._alias = js.map((j, a) => [j, a]).filter(([, a]) => !f.on.includes(a)).map(([j, a]) => { const r = this.xtLsR(f.on.map(z => p.dX[z]), p.dX[a], w, 1e-12), bb = r.on.map((z, q2) => [D.est[z], r.b[q2]]).filter(z => Math.abs(z[1]) > 1e-9), m = p.xb[a] - bb.reduce((t, [r2j, v]) => t + v * p.xb[js.indexOf(r2j)], 0); return { j, a: [...bb, [jc, m]], c0: 0 }; });
    // with clusters Stata keeps the rank of V without the constant, df_m as that rank less 1, and the root mean squared error of least squares on the deviations
    const cl = vc.kind === 'cluster', dr = cl ? N - k - 1 : dfe; if (cl) e.rank = wa.q;
    e.eres = () => this.xtStored(e, { rc: 0, ...(ab ? { converged: 1 } : {}), df_m: cl ? Math.max(0, wa.q - 1) : G - 1 + k + ax, mss: x.mss, rss: x.rss, df_r: e.df_r, tss: x.tss, corr: x.corr, sigma: Math.sqrt(x.sigma_u ** 2 + x.sigma_e ** 2), sigma_u: x.sigma_u, sigma_e: x.sigma_e, r2: x.r2_w, r2_a: 1 - x.rss / dr / ((x.mss + x.rss) / (N - 1)), r2_w: x.r2_w, r2_o: x.r2_o, r2_b: x.r2_b, ll: e.ll, ll_0: e.ll0, rho: x.rho, F: x.F, F_f: x.F_f, p: x.p, p_f: x.p_f, df_a: x.df_a, df_b: x.df_b, rmse: Math.sqrt(x.rss / dr), Tbar: x.g_avg, k_absorb: G + (ab ? ab.L.reduce((t, g) => t + g.G, 0) : 0), sum_w: this.cqSumW(e) });
    return e;
  }
  // a sum without rounding error to speak of (Neumaier)
  xtSumK(v, w) { let s = 0, c = 0; for (let i = 0; i < v.length; i++) { const x = w ? w[i] * v[i] : v[i], t = s + x; c += Math.abs(s) >= Math.abs(x) ? s - t + x : x - t + s; s = t; } return s + c; }
  // build .156: vce(hc2): each cluster's residuals times (I - H_gg)^(-1/2), H the hat matrix of the within regression, and no other
  // factor ([R] regress, Methods and formulas). H_gg = Q Q' with Q = X_g R^-1, so the root is worked out in as many dimensions as coefficients
  xtHc2(X, res, c) {
    const n = res.length, k = X.length, rows = this.xtTranspose(X, n), O = this.xtOrth(rows, true), Z = O.X, la = this._E.gmLib.la, B = this.ceInvsym(this.xtCross(Z, null)).inv, L = Array.from({ length: k }, () => new Float64Array(k)), M = Array.from({ length: k }, () => new Float64Array(k)), at = new Map();
    for (let a = 0; a < k; a++) for (let d = 0; d <= a; d++) { let t = B[a][d]; for (let q = 0; q < d; q++) t -= L[a][q] * L[d][q]; L[a][d] = a === d ? Math.sqrt(t) : t / L[d][d]; }
    c.keys.forEach((g, i) => { if (!at.has(g)) at.set(g, []); at.get(g).push(i); });
    for (const I of at.values()) { const Q = I.map(i => Float64Array.from({ length: k }, (_, d) => { let t = 0; for (let a = d; a < k; a++) t += Z[i][a] * L[a][d]; return t; })), S = this.xtCross(Q, null), ei = la.eigenSym(S.map(r => Array.from(r))), qu = new Float64Array(k), xu = new Float64Array(k), top = Math.max(...ei.values.map(Math.abs));
      I.forEach((i, r) => { for (let d = 0; d < k; d++) { qu[d] += Q[r][d] * res[i]; xu[d] += Z[i][d] * res[i]; } }); const XQ = Array.from({ length: k }, (_, a) => Float64Array.from({ length: k }, (_2, d) => { let t = 0; I.forEach((i, r) => { t += Z[i][a] * Q[r][d]; }); return t; }));
      ei.values.forEach((l, e) => { if (!(l > 1e-14 * top)) return; const f = ((1 - l > 1e-10 ? 1 / Math.sqrt(1 - l) : 0) - 1) / l; let t = 0; for (let d = 0; d < k; d++) t += ei.vectors[d][e] * qu[d]; for (let a = 0; a < k; a++) { let z = 0; for (let d = 0; d < k; d++) z += XQ[a][d] * ei.vectors[d][e]; xu[a] += z * f * t; } });
      for (let a = 0; a < k; a++) for (let d = 0; d < k; d++) M[a][d] += xu[a] * xu[d]; }
    return O.var(this.ceSand(B, M, 1));
  }
  xtOrderNotes(D) { const at = t => { const m = /^note: (\S+) omitted/.exec(t), k = v => v.replace(/(^|#)(\d*)c?o\./g, (z, a, d) => a + (d ? d + '.' : '')).replace(/(^|#)c\./g, '$1'), i = m ? D.cols.findIndex(c => k(c.name) === k(m[1])) : -1; return i < 0 ? -1 : i; }; const L = []; D.notes.forEach(t => { if (/^ /.test(t) && L.length) L[L.length - 1][0].push(t); else L.push([[t], at(t), L.length]); }); D.notes = L.sort((a, b) => a[1] - b[1] || a[2] - b[2]).flatMap(q => q[0]); }   // build .156: the lines under a note stay with it

  // the variance components of re and cre: sigma_e from the within regression, sigma_u from the regression of the panel means
  // (sa: Swamy and Arora's for unbalanced panels, by Baltagi and Chang)
  xtComp(p, sa) {
    const f = this.xtWithinOn(p), dfe = p.n - p.G - f.on.length; if (!(dfe > 0)) throw new Error('insufficient observations'); const s2e = f.rss / dfe, one = new Float64Array(p.G).fill(1), T = Float64Array.from(p.T), B = this.xtLsR([one, ...p.gx], p.gy, null), K = B.on.length;
    if (!(p.G > K)) throw new Error('insufficient observations\n(the random-effects estimator needs more panels than coefficients: here ' + (p.G === 1 ? 'there is 1 panel' : this.fmtN(p.G) + ' panels for ' + (p.k + 1) + ' coefficients') + '; xtreg, fe and xtreg, mle do not need this)');
    let s2u; if (!sa) s2u = B.rss / (p.G - K) - s2e / (p.G / T.reduce((t, v) => t + 1 / v, 0));
    else { // tr{(Z'TZ)^-1 Z'T²Z}, Z the panel means and the constant: the sum of T times each panel's leverage, from orthogonal columns (with year and its square the cross products lost it)
      const Z = [one, ...p.gx], O = this.xtOrth(Array.from({ length: p.G }, (_, g) => Float64Array.from(B.on, a => Math.sqrt(T[g]) * Z[a][g])), true); let tr = 0; for (let g = 0; g < p.G; g++) { let h = 0; for (const v of O.X[g]) h += v * v; tr += T[g] * h / p.G; }
      // build .156: the regression of the panel means itself is not weighted; only its squared residuals are, by T (the exact sigma_u of S6-re:13 and S6-year2:2; plm weighs the regression too)
      s2u = (B.res.reduce((t, r, g) => t + T[g] * r * r, 0) - (p.G - K) * s2e) / (p.n - tr); }
    s2u = Math.max(0, s2u); const th = Float64Array.from(p.T, t => 1 - Math.sqrt(s2e / (t * s2u + s2e))); return { f, s2e, s2u, th };
  }
  // least squares on the data less theta times their panel means; X: the slopes' columns, gx: their panel means
  xtGls(c, X, gx, th) {
    const p = c.p, n = p.n, tr = (v, m) => { const o = new Float64Array(n); for (let i = 0; i < n; i++) { const g = p.gi[i]; o[i] = v[i] - th[g] * m[g]; } return o; }, Z = [...X.map((v, j) => tr(v, gx[j])), Float64Array.from(p.gi, g => 1 - th[g])], f = this.xtLs(Z, tr(p.y, p.gy), null, 1e-12); if (f.aliased.length) throw new Error('the predictors are collinear after the random-effects transformation');
    const K = Z.length, s2 = f.rss / (n - K); return { b: f.b, rmse: Math.sqrt(s2), V: c.vc.kind === 'cluster' ? this.xtSand(Z, f.res, f.inv, c, c.Gc / (c.Gc - 1) * (n - 1) / (n - K)) : f.inv.map(r => r.map(v => v * s2)), K };
  }
  // the within regression kept beside re and cre (e(bf), e(VCEf))
  xtRe(c) {
    const { D, p } = c, E = this._E, sa = this.ceOptGet(c.sp.OL, 'sa', 2) !== undefined, q = this.xtComp(p, sa), g = this.xtGls(c, p.X, p.gx, q.th), e = this.xtE(c, 'Random-effects GLS regression', this.ceMakeE(D, g.b, g.V), { rank: g.K }), x = e.xt, k = p.k;
    const xb = new Float64Array(p.n); p.X.forEach((v, a) => { for (let i = 0; i < p.n; i++) xb[i] += v[i] * g.b[a]; }); const flat = v => { let m = 0, s = 0; for (const z of v) m += z / p.n; for (const z of v) s += (z - m) ** 2; return Math.sqrt(s); }, r2 = k && flat(xb) > 1e-10 * flat(p.y) ? this.xtR2(p, xb) : { w: 0, b: 0, o: 0 };   // build .156: 0 when the predictions differ by rounding error only
    Object.assign(x, { r2_w: r2.w, r2_b: r2.b, r2_o: r2.o, sigma_u: Math.sqrt(q.s2u), sigma_e: Math.sqrt(q.s2e), rho: q.s2u / (q.s2u + q.s2e), rmse: g.rmse, sa }); e.rmse = g.rmse; const wa = this.ceWaldAll(e); x.chi2 = wa.q ? wa.W : NaN; x.df_m = wa.q; x.p = E.pChi2(x.chi2, wa.q);
    Object.assign(x, this.xtTheta(q.th, p.G));
    this.xtHead(e, ['Wald chi2(' + wa.q + ')', x.chi2, 'Prob > chi2', x.p], 'corr(u_i, X) = 0 (assumed)');
    if (this.ceOptGet(c.sp.OL, 'theta', 3) !== undefined) { const at = e.head.lastIndexOf(''), f4 = v => v.toFixed(4), L = x.Tcon ? ['theta        = ' + this.cqG0(x.thta_50, 9).trim()] : ['', '------------------- theta --------------------', '  min      5%       median        95%      max', f4(x.thta_min) + f4(x.thta_5).padStart(9) + f4(x.thta_50).padStart(11) + f4(x.thta_95).padStart(11) + f4(x.thta_max).padStart(9)]; e.head.splice(at, 0, ...L); }
    e.after = this.xtSig(e);
    e.eres = () => this.xtStored(e, { ...x, sigma: Math.sqrt(q.s2u + q.s2e) });
    return e;
  }
  // be: least squares on the panel means; wls weighs each panel by its number of observations
  xtBe(c) {
    const { D, p } = c, E = this._E, G = p.G, wls = this.ceOptGet(c.sp.OL, 'wls', 3) !== undefined, W = wls && Math.min(...p.T) < Math.max(...p.T) ? Float64Array.from(p.T, t => t * G / p.n) : null, js = D.est.filter(j => D.cols[j].parts.length), jc = D.est.find(j => !D.cols[j].parts.length);
    const Z = [new Float64Array(G).fill(1), ...p.gx], f = this.xtLsR(Z, p.gy, W), on = f.on.filter(a => a > 0).map(a => a - 1), k = on.length, K = k + 1, dfr = G - K; if (!(dfr > 0)) throw new Error('insufficient observations\n(the between regression has ' + this.fmtN(G) + ' panels and ' + K + ' coefficients)');
    this.xtOmit(D, js.filter((_, a) => !on.includes(a))); this.xtOrderNotes(D); D.est = [...on.map(a => js[a]), jc]; const ix = [...on.map((_, a) => a + 1), 0], s2 = f.rss / dfr, b = ix.map(a => f.b[a]), V = ix.map(a => Float64Array.from(ix, d => f.inv[a][d] * s2));
    const e = this.xtE(c, 'Between regression (regression on group means)', this.ceMakeE(D, b, V), { df_r: dfr, rank: K, title0: 'Between regression (regression on group means)' }), x = e.xt, xb = new Float64Array(p.n); on.forEach((a, r) => { const v = p.X[a]; for (let i = 0; i < p.n; i++) xb[i] += v[i] * b[r]; }); const r2 = this.xtR2(p, xb);
    let m = 0, sw = 0, tss = 0; for (let g = 0; g < G; g++) { const v = W ? W[g] : 1; sw += v; m += v * p.gy[g]; } m /= sw; for (let g = 0; g < G; g++) tss += (W ? W[g] : 1) * (p.gy[g] - m) ** 2;
    const mss = tss - f.rss, F = k ? mss / k / s2 : 0, L = v => -0.5 * G * (Math.log(2 * Math.PI) + Math.log(v / G) + 1); Object.assign(x, { r2_w: k ? r2.w : 0, r2_b: mss / tss, r2_o: k ? r2.o : 0, F, p: k ? E.pF(F, k, dfr) : NaN, rmse: Math.sqrt(s2), rss: f.rss, mss, typ: W ? 'WLS' : '' }); e.rmse = x.rmse; e.ll = L(f.rss); e.ll0 = L(tss);
    this.xtHead(e, ['F(' + k + ',' + dfr + ')', F, 'Prob > F', x.p], 'sd(u_i + avg(e_i.)) = ' + this.cqG0(x.rmse, 9).trim());
    e.eres = () => this.xtStored(e, { ...x, mss, rss: f.rss, df_m: k, df_r: dfr, ll: e.ll, ll_0: e.ll0, r2: x.r2_b, r2_a: 1 - s2 / (tss / (G - 1)), F, Tbar: x.g_avg, sum_w: G });
    return e;
  }

  // mle: the normal random-intercept likelihood in (b, sigma_u, sigma_e). It depends on the data only through the cross products
  // within the panels and, for each panel size T, those of the panel means; so each step costs nothing even on large files
  xtMlF(c, X) {
    const { p, w } = c, n = p.n, k = X.length, Z = [...X, p.y], m = k + 1, wg = new Float64Array(p.G).fill(1), S = Array.from({ length: m }, () => new Float64Array(m)), sizes = [...new Set(p.T)].sort((a, b) => a - b), by = sizes.map(T => ({ T, n: 0, B: Array.from({ length: m }, () => new Float64Array(m)) })), at = new Map(sizes.map((T, q) => [T, q]));
    if (w) p.gi.forEach((g, i) => { wg[g] = w[i]; }); const Mn = Z.map(v => p.mean(v)[0]), Dv = Z.map((v, a) => p.dev(v, Mn[a]));
    for (let a = 0; a < m; a++) for (let d = a; d < m; d++) { let t = 0; for (let i = 0; i < n; i++) t += (w ? w[i] : 1) * Dv[a][i] * Dv[d][i]; S[a][d] = S[d][a] = t; }
    let NN = 0, GG = 0; for (let g = 0; g < p.G; g++) { const o = by[at.get(p.T[g])], v = wg[g] * o.T; o.n += wg[g]; NN += v; GG += wg[g]; for (let a = 0; a < m; a++) for (let d = 0; d < m; d++) o.B[a][d] += v * Mn[a][g] * Mn[d][g]; }
    // Q(A) = (y - Xb)'A(y - Xb) and A(y - Xb)
    const quad = (A, b) => { const r = new Float64Array(m); for (let a = 0; a < m; a++) { let t = A[a][k]; for (let d = 0; d < k; d++) t -= A[a][d] * b[d]; r[a] = t; } let q = r[k]; for (let d = 0; d < k; d++) q -= b[d] * r[d]; return [q, r]; };
    const f = (th, wantH) => { const su = th[k], se = th[k + 1], s = se * se, u = su * su, g = new Float64Array(k + 2), H = Array.from({ length: k + 2 }, () => new Float64Array(k + 2)), [A, ra] = quad(S, th); if (!(s > 0)) return { ll: NaN, g, H };
      let ll = A / s + (NN - GG) * Math.log(s) + NN * Math.log(2 * Math.PI), d1u = 0, d1s = -A / (s * s) + (NN - GG) / s, duu = 0, dus = 0, dss = 2 * A / (s * s * s) - (NN - GG) / (s * s); for (let a = 0; a < k; a++) { g[a] += ra[a] / s; H[a][k + 1] += -ra[a] / (s * s); for (let d = 0; d < k; d++) H[a][d] -= S[a][d] / s; }
      for (const o of by) { const v = o.T * u + s, [Q, r] = quad(o.B, th), T = o.T; ll += Q / v + o.n * Math.log(v); const z1 = -Q / (v * v) + o.n / v, z2 = 2 * Q / (v * v * v) - o.n / (v * v); d1u += T * z1; d1s += z1; duu += T * T * z2; dus += T * z2; dss += z2; for (let a = 0; a < k; a++) { g[a] += r[a] / v; H[a][k] += -T * r[a] / (v * v); H[a][k + 1] += -r[a] / (v * v); for (let d = 0; d < k; d++) H[a][d] -= o.B[a][d] / v; } }
      ll *= -0.5; g[k] = -0.5 * d1u * 2 * su; g[k + 1] = -0.5 * d1s * 2 * se; H[k][k] = -0.5 * (duu * 4 * u + d1u * 2); H[k][k + 1] = H[k + 1][k] = -0.5 * dus * 4 * su * se; H[k + 1][k + 1] = -0.5 * (dss * 4 * s + d1s * 2);
      for (let a = 0; a < k; a++) { H[a][k] *= 2 * su; H[k][a] = H[a][k]; H[a][k + 1] *= 2 * se; H[k + 1][a] = H[a][k + 1]; } return { ll, g, H }; };
    return { f, k, by, S };
  }
  xtMl(c) {
    const { D, p, w, vc } = c, E = this._E, one = new Float64Array(p.n).fill(1), X0 = c.nocons ? p.X : [...p.X, one], O = this.xtOrth(this.xtTranspose(X0, p.n)), X = O.on ? X0.map((_, j) => Float64Array.from(O.X, x => x[j])) : X0, M = this.xtMlF(c, X), k = M.k, N = p.n, wrap = q => 'the likelihood could not be maximized (' + q + ')';
    // the start: least squares, its residuals split between and within the panels; at sigma_u = 0 the slope decides whether the maximum lies there
    const fit = (F, Z) => { const o = this.xtLs(Z, p.y, w, 1e-12), [m] = p.mean(o.res), d = p.dev(o.res, m); let a = 0, W = 0; for (let i = 0; i < p.n; i++) { const v = w ? w[i] : 1; a += v * d[i] * d[i]; W += v; } const s2 = o.rss / W, e2 = Math.min(0.99 * s2, Math.max(1e-6 * s2, a / Math.max(1, W * (1 - p.G / p.n)))), z0 = Float64Array.from([...o.b, 0, Math.sqrt(s2)]), at0 = F.f(z0, true), K = Z.length;
      if (!(s2 > 0)) throw new Error('the outcome is fitted without error; there is nothing left to estimate'); if (!(p.G < p.n)) throw new Error('each panel has one observation: sigma_u and sigma_e cannot be told apart');
      const q = this.ceNewton(F.f, [...o.b, Math.sqrt(Math.max(1e-4 * s2, s2 - e2)), Math.sqrt(e2)], 200); q.th[K] = Math.abs(q.th[K]); q.th[K + 1] = Math.abs(q.th[K + 1]); if (!q.conv && !(q.th[K] < 1e-3 * q.th[K + 1])) throw new Error(wrap('no convergence'));
      return { ...q, edge: at0.ll >= q.ll - 1e-9 * Math.abs(q.ll) || q.th[K] < 1e-6 * q.th[K + 1], z0, ll0: at0.ll }; };
    const F1 = { f: M.f }, r = fit(F1, X), edge = r.edge, th = edge ? r.z0 : r.th, ll = edge ? r.ll0 : r.ll, H = M.f(th, true).H.map(v => Array.from(v, z => -z)); if (edge && !(H[k][k] > 0)) for (let a = 0; a < k + 2; a++) { H[k][a] = 0; H[a][k] = 0; }   // build .156: at sigma_u = 0 Stata prints the standard error the curvature of the likelihood gives there
    const iv = this.ceInvsym(H, 1e-14).inv, su = th[k], se = th[k + 1]; let V = iv;
    if (vc.kind === 'cluster') { // the scores of each panel, then the clusters' sums: G/(G-1)
      const u2 = su * su, s2 = se * se, Z = [...X, p.y], Mn = Z.map(v => p.mean(v)[0]), sc = Array.from({ length: p.G }, () => new Float64Array(k + 2)), eb = Float64Array.from({ length: p.G }, (_, g) => { let t = Mn[k][g]; for (let a = 0; a < k; a++) t -= Mn[a][g] * th[a]; return t; }), ss = new Float64Array(p.G), res = Float64Array.from(p.y, (v, i) => { let t = v; for (let a = 0; a < k; a++) t -= X[a][i] * th[a]; return t; }), wg = new Float64Array(p.G).fill(1), cg = new Array(p.G);
      for (let i = 0; i < p.n; i++) { const g = p.gi[i], d = res[i] - eb[g]; if (w) wg[g] = w[i]; cg[g] = c.keys[i]; ss[g] += d * d; for (let a = 0; a < k; a++) sc[g][a] += d * X[a][i] / s2; }
      for (let g = 0; g < p.G; g++) { const T = p.T[g], v = T * u2 + s2, Q = T * eb[g] * eb[g], q = sc[g]; for (let a = 0; a < k; a++) q[a] += T * eb[g] * Mn[a][g] / v; q[k] = -T * (-Q / (v * v) + 1 / v) * su; q[k + 1] = -(-ss[g] / (s2 * s2) + (T - 1) / s2 - Q / (v * v) + 1 / v) * se; for (let a = 0; a < k + 2; a++) q[a] *= wg[g]; }
      V = this.ceSand(iv, this.ceMeat(sc, cg).M, c.Gc / (c.Gc - 1)); }
    const e = this.xtE(c, 'Random-effects ML regression', this.ceMakeE(D, O.back(th), O.var(V), ['sigma_u', 'sigma_e'].map(q => ({ name: '/' + q, parts: null, omit: '', hide: true }))), { N, rank: k + 2, ll, title0: 'Random-effects ML regression' }), x = e.xt, js = p.k;
    // the comparison models: the constant alone, and the same predictors without sigma_u (least squares)
    const r0 = c.nocons ? null : js ? (() => { const Z = [one], q = this.xtMlF(c, Z), z = fit({ f: q.f }, Z); return z.edge ? z.ll0 : z.ll; })() : ll, llc = r.ll0; e.ll0 = r0 === null ? NaN : r0;
    const wald = c.nocons || vc.kind === 'cluster', wa = wald ? this.ceWaldAll(e) : null; x.chi2type = wald ? 'Wald' : 'LR'; x.chi2 = wald ? wa.W : Math.max(0, 2 * (ll - r0)); x.df_m = wald ? wa.q : js; x.p = x.df_m ? E.pChi2(x.chi2, x.df_m) : NaN;
    // the intervals: sigma_u and sigma_e on the log scale, rho on the probit scale (as in the Stata 19 log)
    const t2 = su * su + se * se, rho = su * su / t2, gr = [2 * su * se * se / (t2 * t2), -2 * se * su * su / (t2 * t2)], sr = Math.sqrt(Math.max(0, gr[0] * gr[0] * V[k][k] + 2 * gr[0] * gr[1] * V[k][k + 1] + gr[1] * gr[1] * V[k + 1][k + 1])); Object.assign(x, { nocons: c.nocons, sigma_u: su, sigma_e: se, rho, se_rho: sr, ll_c: llc, chi2_c: Math.max(0, 2 * (ll - llc)), edge });
    const G = v => this.stataG(v), R = (v, q) => String(v).padStart(q), rows = lvl => { const z = E.critInv(1 - lvl / 100, 0), ln = (t, b, s, lo, hi) => R(t, 12) + ' |' + R(G(b), 11) + (s > 0 ? R(G(s), 11) + R('', 17) + R(G(lo), 13) + R(G(hi), 12) : R('.', 11) + R('', 17) + R('.', 13) + R('.', 12)), pos = (t, b, s) => b > 0 ? ln(t, b, s, b * Math.exp(-z * s / b), b * Math.exp(z * s / b)) : ln(t, 0, s, NaN, NaN), l0 = rho > 0 ? this.ceQnorm(rho) : 0, sl = sr / this.ceDnorm(l0), il = v => this.cePhi(v); return ['-------------+' + '-'.repeat(64), pos('/sigma_u', su, Math.sqrt(V[k][k])), pos('/sigma_e', se, Math.sqrt(V[k + 1][k + 1])), edge ? R('rho', 12) + ' |' + R('0', 11) + '  (omitted)' : ln('rho', rho, sr, il(l0 - z * sl), il(l0 + z * sl))]; };
    e.afterOf = rows; e.after = rows(e.level); e.edge = edge;
    const vals = [this.fmtN(N), this.fmtN(x.N_g), this.fmtN(x.g_min), x.g_avg.toFixed(1), this.fmtN(x.g_max), Number.isFinite(x.chi2) ? x.chi2.toFixed(2) : '.', Number.isFinite(x.p) ? x.p.toFixed(4) : '.'], rw = Math.max(6, ...vals.map(v => v.length)), L = 59 - rw, HH = (l, q, v) => l.padEnd(L) + q.padEnd(17) + '= ' + R(v, rw), r3 = (q, v) => ' '.repeat(L) + R(q, 16) + ' = ' + R(v, rw);
    e.head = [HH(e.title, 'Number of obs', vals[0]), HH('Group variable: ' + this.abbr(c.id, 12), 'Number of groups', vals[1]), '', 'Random effects u_i ~ Gaussian'.padEnd(L) + 'Obs per group:', r3('min', vals[2]), r3('avg', vals[3]), r3('max', vals[4]), '', HH('', (wald ? 'Wald' : 'LR') + ' chi2(' + x.df_m + ')', vals[5]), HH((vc.kind === 'cluster' ? 'Log pseudolikelihood = ' : 'Log likelihood = ') + this.cqG0(ll, 10).trim(), 'Prob > chi2', vals[6]), ''];
    if (vc.kind === 'cluster') e.head.push(('(Std. err. adjusted for ' + this.fmtN(c.Gc) + ' clusters in ' + vc.v + ')').padStart(78));
    if (vc.kind !== 'cluster') { const q = x.chi2_c, pv = q > 0 && !edge ? E.pChi2(q, 1) / 2 : 1; x.p_c = pv; e.foot = ['LR test of sigma_u=0: chibar2(01) = ' + (q < 1e5 ? q.toFixed(2) : this.stataG(q)).padEnd(19) + 'Prob >= chibar2 = ' + pv.toFixed(3)]; }
    e.eres = () => this.xtStored(e, { df_m: x.df_m, sigma_u: su, sigma_e: se, ll, ll_0: e.ll0, r2_p: 1 - ll / e.ll0, ll_c: vc.kind === 'cluster' ? NaN : llc, chi2: x.chi2, chi2_c: vc.kind === 'cluster' ? NaN : x.chi2_c, p: x.p, rho, k_eq_skip: 2, k_eq: 3 });
    return e;
  }

  // ---------- cre: the random-effects regression with the panel means of the predictors beside them (Mundlak) ----------
  // the means are columns of their own equation, xt_means; each reads its values from this._xtM (ceNumA), and margins leaves them as they are
  xtCre(c) {
    const { D, p } = c, E = this._E, sa = this.ceOptGet(c.sp.OL, 'sa', 2) !== undefined, js = D.est.filter(j => D.cols[j].parts.length), jc = D.est.find(j => !D.cols[j].parts.length), one = new Float64Array(p.n).fill(1), up = p.gx.map(m => Float64Array.from(p.gi, g => m[g]));
    // a mean that repeats the constant, the predictors or an earlier mean is left out (the predictors that do not vary over time)
    const all = this.xtLsR([one, ...p.X, ...up], p.y, null, 1e-9), kp = all.on.filter(a => a > p.k).map(a => a - p.k - 1), q = this.xtComp(p, sa), g = this.xtGls(c, [...p.X, ...kp.map(a => up[a])], [...p.gx, ...kp.map(a => p.gx[a])], q.th), base = D.cols.filter(x => x.parts.length), P1 = D.cols.length;
    D.notes.push(...js.filter((_, a) => !kp.includes(a)).map(j => 'note: ' + D.cols[j].name + ' omitted from xt_means because of collinearity.'));
    const tag = (this._xtMn = (this._xtMn || 0) + 1), store = this._xtM || (this._xtM = new Map()), live = new Set([this._ceE, ...[...(this._dgEst || new Map()).values()].map(v => v.e)].flatMap(z => z && z.eqs && z.cols ? z.cols.filter(q => q.eqn === 'xt_means').map(q => q.parts[0].v) : [])), id = this.ceFac(c.id).a, mcols = base.map((x, a) => { const nm = '\u0002xtm' + tag + '.' + a, j = D.cols.indexOf(x), s = js.indexOf(j); return { ...x, name: x.name.replace(/(^|#)(\d*)c?o\./g, (z, a1, d) => a1 + (d ? d + '.' : '')), dparts: x.parts, parts: [{ v: nm, f: false, hid: true }], eqn: 'xt_means', omit: x.omit === 'b' ? 'b' : kp.includes(s) ? '' : 'o', of: x }; });
    for (const k of [...store.keys()]) if (!live.has(k)) store.delete(k);   // the means of models that are neither stored nor the last one
    mcols.forEach(m => { if (m.omit === 'o') m.name = this.xtOname(m.name); });
    const cols = [...D.cols.map(x => Object.assign(x, { eqn: 'xit_vars' })), ...mcols], P = cols.length, at = [...js, ...kp.map(a => P1 + base.indexOf(D.cols[js[a]])), jc], b = new Float64Array(P), V = Array.from({ length: P }, () => new Float64Array(P)); at.forEach((r, a) => { b[r] = g.b[a]; at.forEach((s, d) => { V[r][s] = g.V[a][d]; }); });
    const e = this.xtE(c, 'Correlated random-effects regression', { cols, b, V }, { rank: g.K, eqs: ['xit_vars', 'xt_means'] }), x = e.xt; e.nomeans = this.ceOptGet(c.sp.OL, 'nomeans', 6) !== undefined;
    // the panel means at every row: those of the estimation sample, and for the other rows the mean over the panel's complete rows
    mcols.forEach((m, a) => { const s = js.indexOf(D.cols.indexOf(m.of)), memo = {}; store.set(m.parts[0].v, () => { if (memo.sig === this.ceDataSig()) return memo.v; const N0 = this._raw.n, o = new Float64Array(N0).fill(NaN); if (s >= 0) { const mm = new Map(p.code.map((z, g2) => [z, p.gx[s][g2]])), sum = new Map(), ok = new Uint8Array(N0); for (let i = 0; i < N0; i++) { if (D.sample[i]) continue; if (js.some(z => !Number.isFinite(this.ceColVal(D.cols[z], i)))) continue; ok[i] = 1; } for (let i = 0; i < N0; i++) if (D.sample[i] || ok[i]) { const t = sum.get(id[i]) || [0, 0]; t[0] += this.ceColVal(m.of, i); t[1]++; sum.set(id[i], t); } for (let i = 0; i < N0; i++) o[i] = D.sample[i] ? mm.get(id[i]) : ok[i] && sum.has(id[i]) ? sum.get(id[i])[0] / sum.get(id[i])[1] : NaN; } memo.sig = this.ceDataSig(); memo.v = o; return o; }); });
    const xb1 = new Float64Array(p.n), xb2 = new Float64Array(p.n), xm = new Float64Array(p.n); up.forEach(v => { for (let i = 0; i < p.n; i++) xm[i] += v[i]; }); p.X.forEach((v, a) => { for (let i = 0; i < p.n; i++) xb1[i] += v[i] * g.b[a]; }); kp.forEach((s, a) => { for (let i = 0; i < p.n; i++) xb2[i] += up[s][i] * g.b[p.k + a]; }); const r2 = this.xtR2(p, Float64Array.from(xb1, (v, i) => v + xb2[i]));
    const wt = eq => { const J = at.filter(r => cols[r].eqn === eq && cols[r].parts.length); const iv = this.ceInvP(J.map(a => J.map(d => V[a][d])), 1e-10); let W = 0; J.forEach((a, r) => J.forEach((d, s) => { W += b[a] * iv.inv[r][s] * b[d]; })); return { W, q: iv.rank, n: J.length }; }, w1 = wt('xit_vars'), w2 = wt('xt_means');
    // build .157: with fewer clusters than slopes Stata still prints both tests, each for as many slopes as the clusters allow (part 7 of the check pack)
    const few = c.vc.kind === 'cluster' && Math.max(w1.n - w1.q, w2.n - w2.q) > 0 ? this.xtWrap('(' + this.fmtN(c.Gc) + ' clusters allow a joint test of at most ' + (c.Gc - 1) + ' slopes: the two chi2 tests leave out the others, as Stata\'s do, and say little)') : [];
    // build .156: Stata's corr(xit_vars*b, xt_means*γ) is that of x_it b with the plain sum of the panel means of all the predictors; γ is left out (seven headers of its own logs and five exact values)
    const cf = this.xtCorr(xb1, xb2), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.';
    Object.assign(x, { r2_w: r2.w, r2_b: r2.b, r2_o: r2.o, sigma_u: Math.sqrt(q.s2u), sigma_e: Math.sqrt(q.s2e), rho: q.s2u / (q.s2u + q.s2e), rmse: g.rmse, sa, corr: this.xtCorr(xb1, xm), corr_f: cf, chi2: w1.q ? w1.W : NaN, df_m: w1.q, p: E.pChi2(w1.W, w1.q), chi2_m: w2.q ? w2.W : NaN, df_mk: w2.q, p_m: E.pChi2(w2.W, w2.q) }); e.rmse = g.rmse;
    this.xtHead(e, ['Wald chi2(' + w1.q + ')', x.chi2, 'Prob > chi2', x.p], 'corr(xit_vars*b, xt_means*γ) = ' + (Number.isFinite(x.corr) ? x.corr.toFixed(4) : '.')); e.after = this.xtSig(e);
    // for margins: only the predictors' own omitted columns are checked for estimability, not the omitted panel means
    e._alias = cols.some(z => z.eqn === 'xit_vars' && z.omit === 'o') ? this.ceAlias({ ...e, _alias: null, cols: cols.map(z => z.eqn === 'xt_means' ? { ...z, omit: z.omit ? 'b' : '' } : z) }) : [];
    const l = 'Mundlak test (xt_means = 0): chi2(' + w2.q + ') = ' + (Number.isFinite(x.chi2_m) ? x.chi2_m.toFixed(4) : '.'); e.foot = [l + ('Prob > chi2 = ' + (Number.isFinite(x.p_m) ? x.p_m.toFixed(4) : '.')).padStart(78 - l.length), ...(f4(cf) !== f4(x.corr) ? ['(corr() in the header is Stata\'s number: x_it b with the sum of the panel means;', ' the manual\'s formula, x_it b with the means times γ, gives ' + f4(cf) + ')'] : []), ...few];
    e.eres = () => this.xtStored(e, { ...x, ...this.xtTheta(q.th, p.G), sigma: Math.sqrt(q.s2u + q.s2e), chi2_mundlak: x.chi2_m, p_mundlak: x.p_m, df_mundlak: x.df_mk });
    return e;
  }
  // the coefficient table of cre: one part per equation under the same heading
  xtEqTable(e, opt) {
    const eqs = e.nomeans ? e.eqs.slice(0, 1) : e.eqs, sub = q => { const J = e.cols.map((c, j) => j).filter(j => e.cols[j].eqn === q); return { ...e, eqs: null, src: '', cols: J.map(j => ({ ...e.cols[j], parts: e.cols[j].dparts || e.cols[j].parts })), b: J.map(j => e.b[j]), V: J.map(a => J.map(b => e.V[a][b])) }; }, one = (q, minW) => this.ceCoefTable(sub(q), { ...opt, after: null, minW });
    let T = eqs.map(q => one(q)); const w = Math.max(...T.map(t => t[0].length)); if (T.some(t => t[0].length !== w)) T = eqs.map(q => one(q, w - 66));
    const W = w - 66, at = T[0].findIndex(l => /^-+\+-+$/.test(l)), sep = T[0][at], out = T[0].slice(0, at + 1); T.forEach((t, i) => { const k = t.findIndex(l => /^-+\+-+$/.test(l)); if (i) out.push(sep); out.push(eqs[i].padEnd(W + 1) + '|', ...t.slice(k + 1, -1)); }); if (opt.after) out.push(...this.ceAfterW(opt.after, W)); out.push('-'.repeat(w)); return out;
  }

  // xtreg alone shows the last results again
  xtReplay(s, OL) {
    const e = this._ceLast && this._ceLast.kind === 'ce' ? this._ceE : null; if (e && e.xl && e.cmd2 === 'xtreg') return this.xlReplay(s, this.ceSpecOf(s.replace(/^(\w+),/, '$1 ,')), 'xtreg');   // xtreg, pa (src/console-xtl.js)
    if (!e || e.cmd !== 'xtreg' || !e.xt) throw new Error('last estimates not found\n(xtreg alone shows the last xtreg model again; type the model:  xtreg y x1 x2, fe)');
    for (const o of OL) { if (/^l(e(v(el?)?)?)?$/.test(o.k)) { const v = Number(o.v); if (!(v >= 10 && v <= 99.99)) throw new Error('level() takes a confidence level between 10 and 99.99'); continue; } if (o.k === 'eform' || o.k === e.xt.model || o.k === 'nolog' || /^nohead/.test(o.k) || e.xt.model === 'cre' && o.k === 'nomeans') continue; throw new Error(/^(fe|re|be|mle|cre|pa)$/.test(o.k) ? 'last estimates not found\n(the last model is xtreg, ' + e.xt.model + '; type the variables to fit xtreg, ' + o.k + ')' : 'option ' + o.k + (o.v === true ? '' : '()') + ' not allowed'); }
    const text = this.ceShow({ ...e, eform: '', notes: [], nomeans: e.nomeans || OL.some(o => o.k === 'nomeans') }, OL).join('\n');   // the notes belong to the fit
    return this.ceDone(s, text, e.rcode, e.title);
  }

  // ---------- margins of a linear prediction ----------
  // the average of x'b is the average row times b, so margins needs each column's average once; a column that holds none of the
  // variables being set keeps its average (margins, dydx(*) on 28,000 rows took ten seconds row by row). Returns avg() of ceMargins,
  // or null for rows that are not complete, which it then takes one by one
  xtLinAvg(e, alias, wOf) {
    const ids = new WeakMap(), memo = new Map(), P = e.cols.length, id = o => { if (!ids.has(o)) ids.set(o, 'o' + memo.size + '.' + Math.random()); return ids.get(o); }, sum = rows => { const k = 'w' + id(rows); if (!memo.has(k)) { let t = 0; for (const i of rows) t += wOf(i); memo.set(k, t); } return memo.get(k); };
    const one = (c, rows, over, ms, dv) => { let tot = 0; for (const ps of dv ? c.parts.map((p, k) => !p.f && p.v === dv ? c.parts.filter((q, j) => j !== k) : null).filter(Boolean) : [c.parts]) { let k = 1; const F = [], N = [];
        for (const p of ps) { const o = over[p.v]; if (p.f) { if (o !== undefined) k *= o === p.code ? 1 : 0; else if (ms.F[p.v]) k *= ms.F[p.v].get(p.code) || 0; else F.push([this.ceFac(p.v).a, p.code]); } else if (o !== undefined) k *= o; else if (ms.C[p.v] !== undefined) k *= ms.C[p.v]; else N.push(this.ceNumA(p.v)); }
        if (!k) continue; if (!F.length && !N.length) { tot += k; continue; } let s = 0; for (const i of rows) { let x = 1; for (const [a, z] of F) { const q = a[i]; if (!this.ceOk(q)) return NaN; if (q !== z) { x = 0; break; } } if (x) for (const a of N) x *= a[i]; s += wOf(i) * x; } tot += k * s / sum(rows); } return tot; };
    const col = (j, rows, over, ms, dv) => { const c = e.cols[j]; if (dv && !c.parts.some(p => !p.f && p.v === dv)) return 0; const k = id(rows) + '|' + j + '|' + (dv || '') + '|' + c.parts.map(p => over[p.v] !== undefined ? over[p.v] : ms.F[p.v] || ms.C[p.v] !== undefined ? id(ms) : '*').join('#'); if (!memo.has(k)) memo.set(k, one(c, rows, over, ms, dv)); return memo.get(k); };
    return (rows, over, ms, dv) => { const g = new Float64Array(P); let m = 0; for (let j = 0; j < P; j++) { const c = e.cols[j]; if (c.omit || !c.parts) continue; const v = col(j, rows, over, ms, dv); if (!Number.isFinite(v)) return null; g[j] = v; m += v * e.b[j]; }
      const gap = alias.map(q => { let t = col(q.j, rows, over, ms, dv) - (dv ? 0 : q.c0 || 0); for (const [r, a] of q.a) t -= a * g[r]; return t; }).concat(alias.map(q => col(q.j, rows, over, ms, dv))); return { m, g, n: e.wtype === 'fweight' ? sum(rows) : rows.length, gap }; };
  }

  // ---------- predict ----------
  // u: the panel's mean residual (fe, be, and mle: S6-other:10); after re and cre that mean shrunk by T·sigma_u²/(T·sigma_u² + sigma_e²); xbu, ue and e
  // follow. All but ue only in the estimation sample ([XT] xtreg postestimation). null: predict works it out as for any model
  xtStat(e, st) {
    if (!e.xt || !/^(ue|xbu|u|e|d|xbd)$/.test(st)) return null; const N = this._raw.n, y = this.ceNumA(e.depvar), id = this.ceFac(e.xt.id).a, xb = new Float64Array(N), r = new Float64Array(N).fill(NaN), sm = new Map();
    for (let i = 0; i < N; i++) { xb[i] = this.ceXb(e, i); r[i] = y[i] - xb[i]; if (e.sample[i] && Number.isFinite(r[i])) { const t = sm.get(id[i]) || [0, 0]; t[0] += r[i]; t[1]++; sm.set(id[i], t); } } if (st === 'ue' && !e.xt.abs) return r;
    if (e.xt.abs) { // build .156: after absorb() the residuals are split into the panels' effects, those of the absorbed variables and the rest
      const o = new Float64Array(N).fill(NaN), R = []; for (let i = 0; i < N; i++) if (e.sample[i] && Number.isFinite(r[i])) R.push(i); const P = this.xtGroups(e.xt.id, R), q = this.xtAbsEff(Float64Array.from(R, i => r[i]), P, e.xt.abs.map(g => this.xtGroups(g.v, R)), e.w ? Float64Array.from(R, i => e.w[i]) : null);
      R.forEach((i, k) => { const u = q.u[P.gi[k]], d = q.d[k]; o[i] = { u, d, xbu: xb[i] + u, xbd: xb[i] + d, e: q.e[k], ue: r[i] - d }[st]; }); return o; }   // build .157: ue leaves the absorbed effects out: y - xbd (S7-absorb:4)
    if (st === 'd' || st === 'xbd') { const o = new Float64Array(N).fill(NaN); for (let i = 0; i < N; i++) if (e.sample[i]) o[i] = st === 'd' ? 0 : xb[i]; return o; }
    const su = e.xt.sigma_u ** 2, se = e.xt.sigma_e ** 2, sh = /^c?re$/.test(e.xt.model), out = new Float64Array(N).fill(NaN); for (let i = 0; i < N; i++) { if (!e.sample[i]) continue; const t = sm.get(id[i]); if (!t) continue; const u = sh ? t[0] * su / (t[1] * su + se) : t[0] / t[1]; out[i] = st === 'u' ? u : st === 'xbu' ? xb[i] + u : r[i] - u; } return out;
  }
  xtStatLab(e, st) { const v = e.xt.id; return { ue: 'u[' + v + '] + e[' + v + ',t]', xbu: 'Xb + u[' + v + ']', u: 'u[' + v + ']', e: 'e[' + v + ',t]', d: 'd[' + (e.xt.abs || []).map(g => g.v).join(' ') + ']', xbd: 'Xb + d[' + (e.xt.abs || []).map(g => g.v).join(' ') + ']' }[st]; }

  // ---------- xttest0: Breusch and Pagan's test for random effects, for unbalanced panels too (Baltagi and Li) ----------
  xtTest0(s) {
    const rest = s.replace(/^\w+\s*/, '').trim(); if (rest) throw new Error(/^,/.test(rest) ? 'options not allowed' : 'varlist not allowed'); let e = null; try { e = this.ceE(() => {}); } catch (er) { e = null; }
    if (!e || e.cmd !== 'xtreg' || !e.xt || e.xt.model !== 're') throw new Error('last estimates not found\n(xttest0 works right after  xtreg y x1 x2, re' + (e ? '; the last model is ' + (e.cmd2 || e.cmd) + (e.xt ? ', ' + e.xt.model : '') : '') + ')');
    const rows = []; for (let i = 0; i < e.sample.length; i++) if (e.sample[i]) rows.push(i); const X = e.cols.filter(c => !c.omit).map(c => Float64Array.from(rows, i => this.ceColVal(c, i))), y = Float64Array.from(rows, i => this.ceNumA(e.depvar)[i]), f = this.xtLsR(X, y, null, 1e-12), g = this.xtGroups(e.xt.id, rows), sm = new Float64Array(g.G), n = rows.length; f.res.forEach((r, i) => { sm[g.gi[i]] += r; });
    let a = 0, T2 = 0; for (const v of sm) a += v * v; for (const T of g.T) T2 += T * T; if (!(T2 > n)) throw new Error('each panel has one observation: the test is not defined'); const A = 1 - a / f.rss, lm = e.xt.sigma_u > 0 ? n * n / 2 * A * A / (T2 - n) : 0, p = lm > 0 ? this._E.pChi2(lm, 1) / 2 : 1;
    let m = 0; for (const v of y) m += v / n; const vy = y.reduce((t, v) => t + (v - m) ** 2, 0) / (n - 1), R = (v, k) => String(v).padStart(k), G = v => this.stataG(v), row = (t, v) => R(t, 24) + ' |' + R(G(v), 11) + R(G(Math.sqrt(v)), 15), id = this.abbr(e.xt.id, 12), dv = this.abbr(e.depvar, 12), w = Math.max(8, lm.toFixed(2).length);
    this._cpR = { p, df: 1, lm };
    return this.ceDone(s, ['Breusch and Pagan Lagrangian multiplier test for random effects', '', '        ' + dv + '[' + id + ',t] = Xb + u[' + id + '] + e[' + id + ',t]', '', '        Estimated results:', '                         |       Var     SD = sqrt(Var)', '                ---------+-----------------------------', row(this.abbr(e.depvar, 8), vy), row('e', e.xt.sigma_e ** 2), row('u', e.xt.sigma_u ** 2), '', '        Test: Var(u) = 0', '                             chibar2(01) = ' + R(lm.toFixed(2), w), '                          Prob > chibar2 = ' + R(p.toFixed(4), w)].join('\n'), 'library(plm)\nplmtest(plm(' + (e.rform || 'formula(m)') + ', data = ' + (/^d <- /m.test(e.rcode || '') ? 'd' : 'df') + ', index = "' + e.xt.id + '", model = "pooling"), type = "bp")   # two-sided; Stata halves the p-value', 'xttest0 · chibar2 = ' + lm.toFixed(2));
  }

  // ---------- estat mundlak: are the panel means of the predictors jointly 0 beside them ----------
  xtMundlak(s) {
    if (/,\s*\S/.test(s)) throw new Error('option ' + s.split(',')[1].trim().split(/[\s(]/)[0] + ' not allowed\n(reps() and rseed() go with vce(bootstrap))'); let e = null; try { e = this.ceE(() => {}); } catch (er) { e = null; }
    if (!e || e.cmd !== 'xtreg' || !e.xt || !/^(re|fe|cre)$/.test(e.xt.model)) throw new Error('last estimates not found\n(estat mundlak works after xtreg, re, xtreg, fe and xtreg, cre)'); if (e.xt.wv) throw new Error('estat mundlak after a weighted xtreg, fe is not available here. Nothing was run.');
    if (e.xt.abs || e.vcetype === 'Robust HC2') throw new Error('estat mundlak after xtreg, fe with ' + (e.xt.abs ? 'absorb()' : 'vce(hc2)') + ' is not available here. Nothing was run.\n(fit the model without it, or type  xtreg y x, cre)');
    const keep = this._ceSp; let f = e; if (e.xt.model !== 'cre') { try { f = this.xtFit({ toks: e.xt.toks.slice(), ifs: '', inm: { mk: e.sample }, wt: '', wv: '', OL: e.xt.OL.slice(), opt: '' }, 'cre', e.xt.id); } finally { this._ceSp = keep; } }
    const x = f.xt, k = String(x.df_mk); if (!x.df_mk) throw new Error('no predictor varies both within and between the panels; there is nothing to test'); this._cpR = { ...(f.G ? { N_clust: f.G[0] } : {}), p_mundlak: x.p_m, df_mundlak: x.df_mk, chi2_mundlak: x.chi2_m, ...(f.clv ? { clustvar: f.clv[0] } : {}) };
    return this.ceDone(s, ['Mundlak specification test', 'H0: Covariates are uncorrelated with unobserved panel-level effects', '', ('chi2(' + k + ')').padStart(11) + ' = ' + x.chi2_m.toFixed(2).padStart(6), 'Prob > chi2 = ' + x.p_m.toFixed(4), '', 'Notes: Fixed effects and correlated random effects are', '       consistent under H0 and Ha.', '       Random effects are efficient under H0.'].join('\n'), '# the Wald test that the panel means are 0 beside the predictors: add ave(x, id) for each x to the random-effects model, then car::linearHypothesis()', 'estat mundlak · chi2(' + k + ') = ' + x.chi2_m.toFixed(2));
  }

  // ---------- hausman consistent [efficient] [, constant alleqs skipeqs() equations() sigmamore sigmaless force df() tconsistent() tefficient()] ----------
  // reads any two stored models by the names of their coefficients (and of their equations), so it needs only b and V
  xtHausman(s) {
    const ci = this.cxTopComma(s), OL = this.ceOptList(ci >= 0 ? s.slice(ci + 1) : ''), nm = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '').trim().split(/\s+/).filter(Boolean), MIN = { constant: 1, alleqs: 1, skipeqs: 2, equations: 2, force: 5, df: 2, sigmamore: 3, sigmaless: 6, tconsistent: 4, tefficient: 4 }, O = {};
    for (const o of OL) { const f = Object.keys(MIN).find(k => k.startsWith(o.k) && o.k.length >= MIN[k]); if (!f) throw new Error('option ' + o.k + (o.v === true ? '' : '()') + ' not allowed'); O[f] = o.v; }
    if (!nm.length || nm.length > 2) throw new Error('hausman needs the stored consistent model, then the efficient one:\n  xtreg y x, fe  ·  estimates store fixed  ·  xtreg y x, re  ·  estimates store random  ·  hausman fixed random'); if (nm.length === 1) nm.push('.'); if (nm[0] === nm[1]) throw new Error(nm[0] === '.' ? 'hausman needs two different models: store one with  estimates store name  before fitting the other' : nm[0] + ' is named twice');
    if (O.sigmamore && O.sigmaless) throw new Error('sigmamore and sigmaless may not be combined');
    const E0 = this._dgEst || new Map(), get = k => { if (k === '.') { let m = ''; const e = this.ceE(t => { m = t; }); if (!e) throw new Error(m || 'last estimates not found'); return e; } const it = E0.get(k); if (!it) throw new Error('estimation result ' + k + ' not found' + (E0.size ? '\n(stored: ' + [...E0.keys()].join(', ') + ')' : '\n(store a model with  estimates store ' + k + '  after fitting it)')); return it.e; }, A = get(nm[0]), B = get(nm[1]);
    [[nm[0], A], [nm[1], B]].forEach(([k, e]) => { if (!e.b || !e.V || !e.cols) throw new Error('the coefficients of ' + (k === '.' ? 'the last model' : k) + ' are not kept here; hausman cannot compare them'); if (O.force === undefined && (e.svy || /^(robust|cluster|hc[123]?|linearized|jackknife|bootstrap)$/.test(e.vce || '') || e.vcetype === 'Robust' || e.wtype === 'pweight')) throw new Error('hausman cannot be used with vce(robust), vce(cluster cvar), or p-weighted data\n(fit both models without vce(); after xtreg with vce(cluster id) use  estat mundlak)'); });
    // the coefficients by equation and name; a model such as regress or xtreg, fe has one equation without a name
    const plain = e => e.noeq || /^(regress|areg|anova|qreg|margins|mean|total|newey|prais|pwmean)$/.test(e.cmd), list = e => { const out = []; e.cols.forEach((c, j) => { if (c.omit || !c.parts || !(Number.isFinite(e.b[j]))) return; const cons = !c.parts.length; if (cons && O.constant === undefined) return; out.push({ j, eq: c.eqn || c.eq || (plain(e) ? '_' : e.depvar), k: cons ? '_cons' : this.ceCanon((c.dparts || c.parts).map(p => p.f ? p.code + '.' + p.v : p.v).join('#')), c }); }); return out; }, La = list(A), Lb = list(B), eqs = L => [...new Set(L.map(q => q.eq))], ea = eqs(La), eb = eqs(Lb);
    let prs; if (O.equations !== undefined) { prs = String(O.equations).split(/[,\s]+/).filter(Boolean).map(t => { const m = /^#?(\d+):#?(\d+)$/.exec(t); if (!m || !ea[m[1] - 1] || !eb[m[2] - 1]) throw new Error('equations(' + O.equations + ') invalid: pairs of equation numbers such as 1:1, 2:2'); return [ea[m[1] - 1], eb[m[2] - 1]]; }); }
    else if (O.alleqs !== undefined || O.skipeqs !== undefined) { const sk = O.skipeqs === undefined ? [] : String(O.skipeqs).split(/[,\s]+/).filter(Boolean); prs = ea.filter(q => eb.includes(q) && !sk.includes(q)).map(q => [q, q]); } else prs = ea.length && ea[0] === eb[0] ? [[ea[0], ea[0]]] : ea.length && eb.includes(ea[0]) ? [[ea[0], ea[0]]] : [];
    const C = prs.flatMap(([p, q]) => La.filter(a => a.eq === p).map(a => ({ a, b: Lb.find(z => z.eq === q && z.k === a.k) })).filter(z => z.b)); if (!C.length) throw new Error('no coefficients in common; specify equations(matchlist)\nfor problems with different equation names.' + (ea[0] !== eb[0] && ea.length && eb.length ? '\n(here:  hausman ' + nm.join(' ') + ', equations(1:1))' : ''));
    let fa = 1, fb = 1; if (O.sigmamore !== undefined || O.sigmaless !== undefined) { const sg = (e, k) => { const v = e.xt && /^(fe|mle)$/.test(e.xt.model) ? e.xt.sigma_e : e.rmse; if (!(v > 0)) throw new Error('sigma' + (O.sigmamore !== undefined ? 'more' : 'less') + ' needs e(sigma) or e(rmse), and ' + (k === '.' ? 'the last model' : k) + ' (' + e.cmd + ') has neither'); return v; }, sa = sg(A, nm[0]), sb = sg(B, nm[1]); if (O.sigmamore !== undefined) fa = (sb / sa) ** 2; else fb = (sa / sb) ** 2; }
    const K = C.length, d = C.map(q => A.b[q.a.j] - B.b[q.b.j]), V = C.map(p => C.map(q => fa * A.V[p.a.j][q.a.j] - fb * B.V[p.b.j][q.b.j]));
    // the generalized inverse from the eigenvalues; those that are rounding error against the two matrices count as 0. The rounding error of an
    // eigenvalue is measured with the variances of the coefficients in its own eigenvector: a predictor in millions (population, GDP) has a
    // variance near 1e-14 of the others' and still counts, down to Mata's own limit for pinv(), K·2.2e-16 of the largest eigenvalue
    const s2 = C.map(q => Math.max(fa * A.V[q.a.j][q.a.j], fb * B.V[q.b.j][q.b.j])), sc = Math.max(...s2) || 1, eig = M => this._E.gmLib.la.eigenSym(M), ei = eig(V.map(r => r.map(v => v / sc))), mx = Math.max(...ei.values.map(Math.abs)), on = ei.values.map((v, r) => { let t = 0; for (let i = 0; i < K; i++) t += Math.abs(ei.vectors[i][r]) * Math.sqrt(s2[i] / sc); return Math.abs(v) > Math.max(1e-12 * t * t, 2.220446049250313e-16 * K * mx); }), rank = on.filter(Boolean).length; let H = 0;
    if (rank === K) { const h = s2.map(v => Math.sqrt(v)), e1 = eig(V.map((r, i) => r.map((v, j) => v / (h[i] * h[j])))); e1.values.forEach((v, r) => { let t = 0; for (let i = 0; i < K; i++) t += e1.vectors[i][r] * d[i] / h[i]; H += t * t / v; }); }   // the ordinary inverse, worked out with every coefficient on the same scale
    else ei.values.forEach((v, r) => { if (!on[r]) return; let t = 0; for (let i = 0; i < K; i++) t += ei.vectors[i][r] * d[i]; H += t * t / (v * sc); });
    const pd = ei.values.every((v, r) => on[r] && v > 0), df = O.df !== undefined ? Number(O.df) : rank; if (!(df > 0)) throw new Error(O.df !== undefined ? 'df() takes a positive number' : 'the two models have the same variance matrix; there is nothing to test'); const p = H >= 0 ? this._E.pChi2(H, df) : NaN;
    // build .156: the active results are called by the name they are stored under (S6-hausman:7, 13), and xtlogit, fe is xtlogit though e(cmd) is clogit (S6-terms2:18)
    const cN = (k, e) => k === '.' && this.dgNameOf && this.dgNameOf(e) || k;
    const R = (v, k) => String(v).padStart(k), G = v => this.stataG(v), out = [], cen = t => { const u = this.abbr(t, 12), l = Math.floor((12 - u.length) / 2); return (' '.repeat(l) + u).padEnd(12); }, line = '-------------+' + '-'.repeat(64);
    if (rank < K) out.push(...('Note: the rank of the differenced variance matrix (' + rank + ') does not equal the number of coefficients being tested (' + K + '); be sure this is what you expect, or there may be problems computing the test.  Examine the output of your estimators for anything unexpected and possibly consider scaling your variables so that the coefficients are on a similar scale.').split(' ').reduce((L, w) => { const q = L[L.length - 1]; if ((q + ' ' + w).length > 79) L.push('        ' + w); else L[L.length - 1] = q === '' ? w : q + ' ' + w; return L; }, ['']), '');
    out.push('                 ---- Coefficients ----', '             |      (b)          (B)            (b-B)     sqrt(diag(V_b-V_B))', ('             |  ' + cen(O.tconsistent !== undefined ? String(O.tconsistent).replace(/"/g, '') : cN(nm[0], A)) + ' ' + cen(O.tefficient !== undefined ? String(O.tefficient).replace(/"/g, '') : cN(nm[1], B)) + '    Difference       Std. err.'), line);
    const val = i => { const v = V[i][i]; return R(G(A.b[C[i].a.j]), 12) + R(G(B.b[C[i].b.j]), 13) + R(G(d[i]), 16) + R(v >= 0 ? G(Math.sqrt(v)) : '.', 16); }; let lastG = '';
    prs.forEach(([p0], pi) => { if (prs.length > 1) { if (pi) out.push(line); out.push(this.abbr(p0, 12).padEnd(13) + '|'); } lastG = ''; C.forEach((q, i) => { if (q.a.eq !== p0) return; const c = q.a.c, ps = c.dparts || c.parts, fac = ps.some(z => z.f), [g, l] = this.ceColLab({ ...c, parts: ps }), lone = ps.length === 1 && fac && C.filter(z => z.a.eq === p0 && this.ceColLab({ ...z.a.c, parts: z.a.c.dparts || z.a.c.parts })[0] === g).length === 1 && l === String(ps[0].code);
        const lab = t => { if (t.length <= 12) return R(t, 12); if (t.includes('#')) { const z = t.split('#'); z.slice(0, -1).forEach(u => out.push(R(this.abbr(u, 11) + '#', 13) + '|')); return R(this.abbr(z[z.length - 1], 12), 12); } return R(this.abbr(t, 12), 12); };
        if (!fac || lone) { lastG = ''; out.push(lab(lone ? ps[0].code + '.' + ps[0].v : g) + ' |' + val(i)); return; } if (g !== lastG) { out.push(lab(g) + ' |'); lastG = g; } const lv = l.split('#'); out.push(R((ps.length > 1 && lv.every(z => /^-?\d+$/.test(z)) ? lv.join(' ') : l).slice(0, 10), 11) + '  |' + val(i)); }); });
    out.push('-'.repeat(78), ('b = Consistent under H0 and Ha; obtained from ' + (A.cmd2 || A.cmd) + '.').padStart(78), ('B = Inconsistent under Ha, efficient under H0; obtained from ' + (B.cmd2 || B.cmd) + '.').padStart(78), '', 'Test of H0: Difference in coefficients not systematic', '');
    const c2 = 'chi2(' + df + ')', w0 = H >= 0 ? Math.max(11, c2.length) : c2.length; out.push(R(c2, w0) + " = (b-B)'[(V_b-V_B)^(-1)](b-B)", ' '.repeat(w0) + ' = ' + (H >= 0 ? R(H.toFixed(2), 6) : H.toFixed(2))); if (H >= 0) out.push('Prob > chi2 = ' + p.toFixed(4), ...(pd ? [] : ['(V_b-V_B is not positive definite)'])); else out.push('', 'Warning: chi2 < 0 ==> model fitted on these data', '         fails to meet the asymptotic assumptions', '         of the Hausman test; see suest for a', '         generalized test.');
    this._cpR = { rank, p, df, chi2: H }; const q = k => k === '.' ? 'm' : k; return this.ceDone(s, out.join('\n'), A.xt && B.xt && O.sigmamore === undefined && O.sigmaless === undefined && O.constant === undefined ? 'plm::phtest(' + q(nm[0]) + ', ' + q(nm[1]) + ')' + (H < 0 ? '   # phtest() prints the absolute value' : '') : 'i <- intersect(names(coef(' + q(nm[0]) + ')), names(coef(' + q(nm[1]) + ')))' + (O.constant === undefined ? '; i <- setdiff(i, "(Intercept)")' : '') + '\nd <- (coef(' + q(nm[0]) + ') - coef(' + q(nm[1]) + ')[names(coef(' + q(nm[0]) + '))])[i]; V <- ' + (fa !== 1 ? this.cqNum(+fa.toPrecision(12)) + ' * ' : '') + 'vcov(' + q(nm[0]) + ')[i, i] - ' + (fb !== 1 ? this.cqNum(+fb.toPrecision(12)) + ' * ' : '') + 'vcov(' + q(nm[1]) + ')[i, i]' + (fa !== 1 ? '   # sigmamore: the first matrix times the ratio of the two error variances' : fb !== 1 ? '   # sigmaless: the second matrix times the ratio of the two error variances' : '') + '\ndrop(t(d) %*% MASS::ginv(V) %*% d)' + (O.constant !== undefined && [A, B].some(e => e.xt && e.xt.model === 'fe') ? '   # plm keeps no constant for the fixed-effects model, so R leaves it out here' : ''), 'hausman · chi2(' + df + ') = ' + H.toFixed(2));
  }

  // ---------- the same model in R ----------
  // build .155: with an if or in, or a lag used as a factor, the lags are made on all the rows first, as columns of their own (L.x), and then
  // the rows are taken: lag() inside the formula would look for last year among the rows that are left
  xtRcode(e, sp) {
    const L = [...new Set([e.depvar, ...e.cols.flatMap(c => (c.dparts || c.parts || []).map(p => p.v))])].filter(v => this.ctSplit && this.ctSplit(v)), row = !!(sp.ifs || sp.inm && sp.inm.text); this._xtRaw = L.length && (row || e.cols.some(c => (c.dparts || c.parts || []).some(p => p.f && L.includes(p.v)))); this._xtRcols = e.cols;
    let rc; try { rc = this.xtRcode1(e, sp); } finally { const raw = this._xtRaw; this._xtRaw = false; this._xtRcols = null; if (rc && !/^#[^\n]*$/.test(rc) && (row || raw)) rc = this.xdR({ ifs: sp.ifs, inm: sp.inm && sp.inm.text ? sp.inm : null }, rc, raw ? L : []); } return rc;
  }
  xtRterm(c) {
    const ops = v => { if (this._xtRaw && this.ctSplit && this.ctSplit(v)) return v; const m = /^([LFDS])(\d*)\.(\w+)$/.exec(v); return m ? (m[1] === 'L' ? 'lag(' + m[3] + ', ' + (m[2] || 1) + ')' : m[1] === 'F' ? 'lead(' + m[3] + ', ' + (m[2] || 1) + ')' : m[1] === 'D' && !m[2] ? 'diff(' + m[3] + ')' : '') : /^\w+$/.test(v) ? v : ''; }, only = c.term && c.term.parts.some(p => p.only), nums = c.parts.filter(p => !p.f).map(p => ops(p.v)), lv = p => '(' + p.v + ' == ' + (typeof p.code === 'number' ? p.code : JSON.stringify(p.code)) + ')'; if (nums.includes('')) return '';
    if (only) return 'I(' + [...c.parts.filter(p => p.f).map(lv), ...nums].join(' * ') + (c.parts.length === 1 ? ' * 1' : '') + ')'; const num = nums.length > 1 ? 'I(' + nums.join(' * ') + ')' : nums[0], bs = v => { const t = this._xtRcols, b = t && t.find(q => q.omit === 'b' && q.parts && q.parts.length === 1 && q.parts[0].v === v), lo = b && Math.min(...t.filter(q => q.parts && q.parts.length === 1 && q.parts[0].f && q.parts[0].v === v).map(q => q.parts[0].code)); return b && typeof b.parts[0].code === 'number' && b.parts[0].code !== lo ? 'relevel(factor(' + v + '), ref = "' + b.parts[0].code + '")' : c.term && c.term.parts.some(p => p.f && p.v === v && p.base != null && !b) ? '' : 'factor(' + v + ')'; }, fs = c.parts.filter(p => p.f).map(p => bs(p.v)); if (fs.includes('')) return ''; return [...fs, ...(num ? [num] : [])].join(':');
  }
  xtRcode1(e, sp) {
    const x = e.xt, xp = this.xtPanelT(), T = e.cols.filter(c => !c.omit && c.parts && c.parts.length && c.eqn !== 'xt_means').map(c => this.xtRterm(c)), Y = this.xtRterm({ parts: [{ v: e.depvar, f: false }] }); if (T.includes('') || !Y) return '# ' + { fe: 'plm::plm(…, model = "within")', re: 'plm::plm(…, model = "random")', be: 'plm::plm(…, model = "between")', mle: 'nlme::lme(…, random = ~ 1 | ' + x.id + ', method = "ML")', cre: 'plm::plm(…, model = "random") with the panel means as predictors' }[x.model] + ' fits this model in R; one of its terms has no one-line equivalent here';
    const f = Y + ' ~ ' + ([...new Set(T)].join(' + ') || '1'), ix = 'index = ' + (xp && xp.t && xp.id === x.id ? 'c("' + x.id + '", "' + xp.t + '")' : '"' + x.id + '"'), cl = e.vce === 'cluster' ? e.clv[0] : '', bal = x.Tcon === 1; e.rform = f;
    if (x.model === 'fe') { // build .156: vce(hc2) with sandwich on the data less their panel means (the overall means added back); absorb() with fixest
      if (e.vcetype === 'Robust HC2') { const vs = e.cols.filter(c => !c.omit && c.parts && c.parts.length).flatMap(c => c.parts), nm = [...new Set([x.id, e.depvar, ...vs.map(q => q.v), cl])]; if (vs.some(q => q.f) || nm.some(v => !/^\w+$/.test(v)) || T.some(t => !/^\w+$/.test(t))) return '# in R: lm() on the data less their panel means, then sandwich::vcovCL(m, cluster = …, type = "HC2")';
        return 'd <- na.omit(df[, c(' + nm.map(v => '"' + v + '"').join(', ') + ')]); wd <- function(v) v - ave(v, d$' + x.id + ') + mean(v)\nd[, c(' + [e.depvar, ...T].map(v => '"' + v + '"').join(', ') + ')] <- lapply(d[, c(' + [e.depvar, ...T].map(v => '"' + v + '"').join(', ') + ')], wd); m <- lm(' + f + ', data = d)\nlmtest::coeftest(m, vcov = sandwich::vcovCL(m, cluster = d$' + cl + ', type = "HC2"), df = length(unique(d$' + cl + ')) - 1)'; }
      if (sp.wv || cl || x.abs) return (x.abs ? '# the effects of ' + x.abs.map(g => g.v).join(' and ') + ' are absorbed beside those of the panels' : '# plm has no weights and no other clusters than the panels; fixest has both, with Stata\'s finite-sample factor') + '\nm <- fixest::feols(' + f + ' | ' + [x.id, ...(x.abs || []).map(g => g.v)].join(' + ') + ', data = df' + (sp.wv ? ', weights = ~' + sp.wv : '') + (cl ? ', cluster = ~' + cl : ', vcov = "iid"') + (xp && xp.t && xp.id === x.id && /\blag\(|\blead\(|\bdiff\(/.test(f) ? ', panel.id = ~' + x.id + ' + ' + xp.t : '') + ', fixef.rm = "none")\nsummary(m)'; return 'library(plm)\nm <- plm(' + f + ', data = df, ' + ix + ', model = "within")\nsummary(m)   # Stata\'s _cons: within_intercept(m)'; }
    // Stata's own sigma_u of unbalanced panels, and clusters that hold the panels: the quasi-demeaned regression by hand (f0: the predictors, f1: with the panel means)
    const rob = cl ? '\nlmtest::coeftest(m, vcov = vcovHC(m, type = "sss", cluster = "group"))' : '', sah = x.sa && !bal,
      // build .156: Stata's re sa: the regression of the panel means is not weighted, its squared residuals are (plm weighs both)
      s2 = sah ? 'Z <- model.matrix(b); Tb <- as.numeric(Ti); s2u <- max(0, (sum(Tb * residuals(b)^2) - df.residual(b) * s2e) / (sum(Tb) - sum(diag(solve(crossprod(Z, Tb * Z), crossprod(Z, Tb^2 * Z))))))' : 's2u <- max(0, deviance(b) / df.residual(b) - s2e * mean(1 / Ti))', still = !e.cols.some(c => !c.omit && c.parts && c.parts.length && c.eqn !== 'xt_means' && this.xtVaries(e, c)), hand = (f0, f1, dat) => still ? 'library(plm)\n# no predictor varies within the panels: s2e is the outcome\'s own variance within them\np <- plm(' + f1 + ', data = ' + dat + ', ' + ix + ', model = "pooling"); g <- as.character(index(p)[[1]]); y <- as.numeric(pmodel.response(p)); b <- update(p, model = "between")\ns2e <- sum((y - ave(y, g))^2) / (length(y) - length(unique(g))); Ti <- table(index(p)[[1]]); ' + s2 + '; th <- (1 - sqrt(s2e / (Ti * s2u + s2e)))[g]\nqd <- function(v) v - th * ave(v, g); m <- lm(qd(y) ~ 0 + apply(model.matrix(p), 2, qd)); names(m$coefficients) <- colnames(model.matrix(p))\nsummary(m)' + (cl ? '\n' + (cl === x.id ? 'cl <- g' : 'cl <- ' + dat + '$' + cl + '[match(g, ' + dat + '$' + x.id + ')]') + '\nlmtest::coeftest(m, vcov = sandwich::vcovCL(m, cluster = cl))' : '') : 'library(plm)\n# the variance components as Stata estimates them (with panels of different lengths plm\'s own differ a little)\nw <- plm(' + f0 + ', data = ' + dat + ', ' + ix + ', model = "within"); b <- update(w, model = "between")\ns2e <- deviance(w) / df.residual(w); Ti <- table(index(w)[[1]]); ' + s2 + '\np <- plm(' + f1 + ', data = ' + dat + ', ' + ix + ', model = "pooling"); g <- as.character(index(p)[[1]]); th <- (1 - sqrt(s2e / (Ti * s2u + s2e)))[g]\nqd <- function(v) v - th * ave(v, g); m <- lm(qd(as.numeric(pmodel.response(p))) ~ 0 + apply(model.matrix(p), 2, qd)); names(m$coefficients) <- colnames(model.matrix(p))\nsummary(m)' + (cl ? '\n' + (cl === x.id ? 'cl <- g' : 'cl <- ' + dat + '$' + cl + '[match(g, ' + dat + '$' + x.id + ')]   # each panel\'s cluster') + '\nlmtest::coeftest(m, vcov = sandwich::vcovCL(m, cluster = cl))' : '');
    const own = bal && (!cl || cl === x.id); if (x.model === 're') return own ? 'library(plm)\nm <- plm(' + f + ', data = df, ' + ix + ', model = "random")   # Swamy and Arora\nsummary(m)' + rob : hand(f, f, 'df');
    if (x.model === 'be') return x.typ === 'WLS' ? '# the regression of the panel means weighted by the panels\' sizes: lm() on aggregate(' + f + ', data = df, FUN = mean, by the panel), weights = table(' + x.id + ')' : 'library(plm)\nm <- plm(' + f + ', data = df, ' + ix + ', model = "between")\nsummary(m)';
    if (x.model === 'mle') return /\blag\(|\blead\(|\bdiff\(/.test(f) ? '# in R: lme4::lmer(… + (1 | ' + x.id + '), REML = FALSE), with the lags made first' : 'm <- lme4::lmer(' + f + (x.nocons ? ' - 1' : '') + ' + (1 | ' + x.id + '), data = df, REML = FALSE)\nsummary(m)' + (cl ? '   # these are the standard errors without vce(' + (cl === x.id ? 'robust' : 'cluster ' + cl) + ')' : '   # its standard errors take the expected information, Stata\'s the observed one');
    const v0 = [...new Set(e.cols.filter(c => !c.omit && c.eqn === 'xt_means').map(c => c.dparts))]; if (v0.some(p => p.length > 1 || p[0].f || !/^\w+$/.test(p[0].v))) return '# in R: add ave(x, ' + x.id + ') for every predictor x that varies over time to the random-effects model'; const vs = v0.map(p => p[0].v), all = [...new Set([x.id, ...(xp && xp.t && xp.id === x.id ? [xp.t] : []), e.depvar, ...e.cols.filter(c => c.eqn === 'xit_vars').flatMap(c => c.parts.map(p => p.v)), ...(cl ? [cl] : [])])];
    if (all.some(v => !/^\w+$/.test(v))) return '# in R: add ave(x, ' + x.id + ') for every predictor x that varies over time to the random-effects model';
    return 'd <- na.omit(df[, c(' + all.map(v => '"' + v + '"').join(', ') + ')]); ' + vs.map(v => 'd$m_' + v + ' <- ave(d$' + v + ', d$' + x.id + ')').join('; ') + '\n' + hand(f, f + vs.map(v => ' + m_' + v).join(''), 'd');
  }
  // build .155: predict in R after xtreg: x'b with Stata's _cons for every row, then the panels' mean residuals over the model's rows (after
  // re they are shrunk by the variance components, which the logged code of the fit calls s2u and s2e); '' where it takes more than that
  xtPredR(e, st, nm) {
    const x = e.xt, m = x.model, f = (e.rform || '').split(' ~ ')[1], rc = e.rcode || '', q = v => 'df$' + this.cdRq(v), hand = /\ns2e <- /.test(rc); if (!f || !/^(fe|re|be)$/.test(m) || /\b(lag|lead|diff)\(/.test(f) || !/^(xb|ue|u|e|xbu)$/.test(st) || e.cols.some(c => (c.parts || []).some(p => this.ctSplit && this.ctSplit(p.v))) || this.ctSplit && this.ctSplit(e.depvar) || !/(^|\n)m <- |; m <- /.test(rc)) return '';
    if (m === 're' && /^(u|e|xbu)$/.test(st) && !hand || m === 'fe' && !/plm\(/.test(rc)) return ''; const row = /^d <- /m.test(rc) ? 'rownames(df) %in% rownames(d) & ' : '';
    const L = ['X_ <- model.matrix(~ ' + f + ', model.frame(~ ' + f + ', df, na.action = na.pass)); b_ <- ' + (m === 'fe' ? 'c("(Intercept)" = as.numeric(within_intercept(m)), coef(m))' : 'coef(m)') + '; b_ <- b_[!is.na(b_)]; xb_ <- drop(X_[, names(b_), drop = FALSE] %*% b_)'];
    if (st !== 'xb') { L.push('r_ <- ' + q(e.depvar) + ' - xb_'); if (st !== 'ue') L.push('s_ <- ' + row + '!is.na(r_); u_ <- ave(ifelse(s_, r_, NA), ' + q(x.id) + ', FUN = function(z) mean(z, na.rm = TRUE)); u_[!s_] <- NA' + (m === 're' ? '; T_ <- ave(+s_, ' + q(x.id) + ', FUN = sum); u_ <- u_ * T_ * s2u / (T_ * s2u + s2e)' : '')); }
    L.push(q(nm) + ' <- ' + { xb: 'xb_', ue: 'r_', u: 'u_', e: 'r_ - u_', xbu: 'xb_ + u_' }[st]); return L.join('\n');
  }
  // does this column change within a panel of the estimation sample
  xtVaries(e, c) { const id = this.ceFac(e.xt.id).a, M = new Map(); for (let i = 0; i < e.sample.length; i++) if (e.sample[i]) { const v = this.ceColVal({ parts: c.dparts || c.parts }, i); if (!M.has(id[i])) M.set(id[i], v); else if (M.get(id[i]) !== v) return true; } return false; }
  xtPanelT() { try { return this.xtPanel(false); } catch (er) { return null; } }
  // GM26 console panel end
