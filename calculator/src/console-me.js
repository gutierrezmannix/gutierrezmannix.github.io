  // GM26 console mixed models begin
  // build .162: mixed, melogit and mepoisson with one grouping variable as ordinary last models (e(), src/console-post.js), so that
  // test, lincom, margins, contrast, pwcompare, predict, estat icc, estat recovariance, estat sd, lrtest and the rest run after them.
  // [ME] mixed, melogit, mepoisson, and their postestimation entries. What is special to these models is in e.me: the group, the
  // variances and their information, the predicted random effects. mixed is fitted by the search of the Tests engine
  // (src/engine/methods/multilevel.mjs); melogit and mepoisson by adaptive quadrature with its exact derivatives (meQuadF).
  // melogit and mepoisson with a random slope, and menbreg, still run in the engine (src/console-page.js). Called from ceRun
  // (src/console-post.js).
  meRun(s, w0) {
    if (!this._raw) return false;
    if (/^(mixed|xtmixed|melogit|mepoisson)$/.test(w0)) return this.meModel(s, w0 === 'xtmixed' ? 'mixed' : w0);
    if (w0 !== 'predict' && w0 !== 'estat') return false;
    const e = this._ceLast && this._ceLast.kind === 'ce' ? this._ceE : null; if (!e || !e.me) return false;
    if (w0 === 'predict') return this.mePredict(s, e);
    const sub = (/^estat\s+(\w+)/i.exec(s) || ['', ''])[1].toLowerCase();
    if (sub === 'icc') return this.meIcc(s, e);
    if (sub === 'sd') return this.meSd(s, e);
    if (sub.length >= 5 && 'recovariance'.startsWith(sub)) return this.meRecov(s, e);
    if (sub.length >= 4 && 'wcorrelation'.startsWith(sub)) return this.ceFail('estat wcorrelation is not available here (estat recovariance, estat sd and estat icc are). Nothing was run.');
    return false;
  }
  // the parts of the command: the model, then the random part after ||
  meModel(s, cmd) {
    const lin = cmd === 'mixed', k = s.indexOf('||'), a = k < 0 ? s : s.slice(0, k), sp = this.ceSpecOf(a.trim().replace(/^(\w+),/, '$1 ,'));
    if (!sp.toks.length) { if (k >= 0 || sp.ifs || sp.inm || sp.wv) throw new Error('varlist required'); return this.meReplay(s, sp, cmd); }
    if (k < 0) throw new Error(cmd + ' needs the group after ||, e.g.  ' + cmd + ' y x || id:' + '\n(without a random effect the model is  ' + { mixed: 'regress', melogit: 'logit', mepoisson: 'poisson' }[cmd] + ')');
    let re = s.slice(k + 2).trim(), opt = ''; const ci = this.cxTopComma(re); if (ci >= 0) { opt = re.slice(ci + 1); re = re.slice(0, ci).trim(); }
    if (re.includes('||') || opt.includes('||')) throw new Error(cmd + ' takes one grouping variable here: a second level (|| a: || b:) is not available. Nothing was run.');
    const m = /^(\w+)\s*:\s*([\s\S]*)$/.exec(re); if (!m) throw new Error(cmd + ': write the group as  || id:   (e.g.  ' + cmd + ' y x || id:)');
    if (/^_all$/i.test(m[1]) || /^R\./.test(m[2])) throw new Error('crossed random effects (_all: R.x) are not available here. Nothing was run.');
    if (/\sif\s|\[/.test(' ' + m[2])) throw new Error('an if, an in or a weight belongs before the ||');
    const sl = m[2].trim().split(/\s+/).filter(Boolean); if (sl.length > 1) throw new Error('one random slope at most here:  || id: x'); if (sl.length && !lin) return false;   // the engine's Laplace fit (src/console-page.js)
    const id = this.cxVarFind(m[1]); if (!id) throw new Error('variable ' + m[1] + ' not found'); let slope = '';
    if (sl.length) { slope = this.cxVarFind(sl[0].replace(/^c\./i, '')); if (!slope) throw new Error(/[.#]/.test(sl[0]) ? 'a factor variable as random slope (' + sl[0] + ') is not available here; make the 0/1 variable with generate' : 'variable ' + sl[0] + ' not found'); this.ceNoText(slope); }
    const reO = this.ceOptList(opt); if (reO.some(o => /^nocon/.test(o.k))) throw new Error('noconstant in the random part (a random slope without a random intercept) is not available here. Nothing was run.'); sp.OL = [...sp.OL, ...reO]; this._ceSp = sp;
    const cm = 'NOCONStant COVariance() vce() Level() NOLRtest NOGRoup NOHEADer NOFETable NORETable DIFficult TECHnique() ITERate() TRace GRADient showstep HESSian SHOWTOLerance TOLerance() LTOLerance() NRTOLerance() NONRTOLerance from() log nolog COLlinear';
    this.ceOptNames(sp, cm + (lin ? ' MLe REml dfmethod() VARiance STDDEViations RESiduals() pweight() pwscale() EMIterate() EMTOLerance() EMONly EMLOg EMDots' : ' OFFset() asis INTMethod() INTPoints() CONSTraints() STARTValues() STARTGrid NOESTimate' + (cmd === 'melogit' ? ' or BINomial()' : ' IRr EXPosure()')));
    this.ceCheckOpts(sp, cmd, ['noconstant', 'covariance', 'level', 'nolrtest', 'noheader', 'nofetable', 'noretable', 'difficult', 'log', 'nolog', ...(lin ? ['mle', 'reml', 'variance', 'stddeviations'] : ['offset', 'exposure', 'intmethod', 'intpoints', 'or', 'irr'])]);
    if (sp.wv) throw new Error(cmd + ' runs unweighted here — drop [' + (sp.wt || 'weight') + '=' + sp.wv + ']  (for survey weights: svyset, then svy: …)');
    this.ceNoText(sp.toks[0], cmd); this.ceFvCheck(sp.toks.slice(1), sp.ifs); const get = n => this.ceOptGet(sp.OL, n), cv = String(get('covariance') || '').trim().toLowerCase();
    const cov = !slope ? 'identity' : !cv || 'independent'.startsWith(cv) && cv.length > 2 ? 'independent' : 'unstructured'.startsWith(cv) && cv.length > 1 ? 'unstructured' : ''; if (!cov) throw new Error('covariance(' + cv + ') is not available here — use covariance(independent) (Stata\'s default) or covariance(unstructured). Nothing was run.');
    return lin ? this.meMixed(s, sp, { id, slope, cov }) : this.meGlm(s, sp, cmd, { id });
  }
  // the estimation sample, the design and the groups
  meData(sp, id, more) {
    const nocons = this.ceOptGet(sp.OL, 'noconstant') !== undefined, D = this.ceDesign(sp, { rm: true, cons: !nocons, extra: [this.ceFac(id).a, ...more] }); return { D, nocons };
  }
  meSizes(g, n) { let a = Infinity, b = 0; for (const t of g.T) { if (t < a) a = t; if (t > b) b = t; } return { Ng: g.G, gmin: a, gavg: n / g.G, gmax: b }; }
  meMixed(s, sp, { id, slope, cov }) {
    const get = n => this.ceOptGet(sp.OL, n) !== undefined, reml = get('reml'), lvl = this.ceLevelOf(sp), { D, nocons } = this.meData(sp, id, slope ? [this.ceNumA(slope)] : []), g = this.xtGroups(id, D.rows), n = D.rows.length, p = D.est.length, q = slope ? 2 : 1, L = this._E.gmLib, ME = L.me;
    if (!p) throw new Error('mixed needs a constant or a predictor in the fixed part'); if (D.y.every(v => v === D.y[0])) throw new Error(D.dep + ' does not vary in the estimation sample');
    if (!(n > g.G * q)) throw new Error('mixed: ' + this.fmtN(n) + ' observations in ' + this.fmtN(g.G) + ' groups of ' + id + ' are too few to tell the ' + (slope ? 'random effects' : 'random intercepts') + ' from the residual. Nothing was run.'); if (g.G < 2) throw new Error('mixed needs at least two groups of ' + id);
    // the predictors in orthogonal columns when they are nearly collinear (a year and its square); a: ln|A| for the restricted likelihood
    const O = this.xtOrth(D.X), X = Array.from(O.X, r => Array.from(r)), za = slope ? this.ceNumA(slope) : null, Z = D.rows.map(i => (slope ? [1, za[i]] : [1])), la = O.on && reml ? D.est.reduce((t, _, j) => t + Math.log(Math.abs(O.back(Float64Array.from({ length: p }, (_2, c) => (c === j ? 1 : 0)))[j])), 0) : 0;
    const S = ME.mixedSetup(X, Array.from(D.y), Z, g.gi, g.G), R = ME.lmmSearch(S, Z, { reml, indep: cov === 'independent', tight: true }); if (!R.fit) throw new Error('convergence not achieved');
    const fit = R.fit, s2 = fit.sigma2, LA = L.la, V = LA.scale(LA.cholInv(LA.mul(fit.RX, LA.t(fit.RX))), s2), m0 = R.sc ? R.mx : 0, s0 = R.sc ? R.sx : 1, info = ME.lmmInfo({ S: R.Sf, m0, s0, reml, th: R.th, s2, covk: cov }), { v, C } = info, dv = info.g; if (v.slope > 0 && v.slope * s0 * s0 < 1e-13 * s2) { v.slope = 0; v.cov = 0; } if (v.cons > 0 && v.cons < 1e-13 * s2) v.cons = 0;   // a variance that is nothing beside the residual's is 0
    // ln sd of the slope, of the intercept, atanh of the correlation, ln sd of the residual, as Stata names them in e(b)
    const has = v.cons > 0 && (!slope || v.slope > 0), rho = cov === 'unstructured' && has ? v.cov / Math.sqrt(v.slope * v.cons) : 0, sum = (...t) => dv.res.map((_, i) => t.reduce((a, [w, u]) => a + (w ? w * u[i] : 0), 0)), lnsd = k => (v[k] > 0 ? Math.log(v[k]) / 2 : -20), dln = k => (v[k] > 0 ? sum([0.5 / v[k], dv[k]]) : null);
    const ps = [...(slope ? [['lns1_1_1', lnsd('slope'), dln('slope')], ['lns1_1_2', lnsd('cons'), dln('cons')]] : [['lns1_1_1', lnsd('cons'), dln('cons')]]), ...(cov === 'unstructured' ? [['atr1_1_1_2', Math.abs(rho) < 1 ? Math.atanh(rho) : 0, has && Math.abs(rho) < 1 ? sum([1 / (Math.sqrt(v.slope * v.cons) * (1 - rho * rho)), dv.cov], [-rho / (2 * v.slope * (1 - rho * rho)), dv.slope], [-rho / (2 * v.cons * (1 - rho * rho)), dv.cons]) : null]] : []), ['lnsig_e', lnsd('res'), dln('res')]];
    const cq = (a, b) => { if (!C || !a || !b) return 0; let t = 0; for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) if (a[i] && b[j]) t += a[i] * C[i][j] * b[j]; return Number.isFinite(t) ? t : 0; };
    const b = O.back(Float64Array.from(fit.beta)), Vb = O.var(V.map(r => Float64Array.from(r))), Mk = this.ceMakeE(D, [...b, ...ps.map(t => t[1])], [...Vb.map(r => [...r, ...ps.map(() => 0)]), ...ps.map(t => [...new Array(p).fill(0), ...ps.map(u => cq(t[2], u[2]))])], ps.map(t => ({ name: '/' + t[0], parts: null, eq: t[0], omit: '', hide: true })));
    const kr = cov === 'identity' ? 1 : cov === 'independent' ? 2 : 3, llc = -R.f0(new Array(slope ? 3 : 1).fill(0)) / 2 + la, ll = -R.opt.value / 2 + la, md = reml ? 'REML' : 'ML';
    const e = { cmd: 'mixed', title: 'Mixed-effects ' + md + ' regression', depvar: D.dep, ...Mk, N: n, df_r: 0, ll, ll0: NaN, ll_c: llc, rank: p + (C ? kr + 1 : 0), family: 'gaussian', link: 'identity', sample: D.sample, w: null, wtype: '', vce: 'conventional', vcetype: '', level: lvl, notes: D.notes, nocons, head: [] };
    // the predicted random effects of each group (BLUPs), on the variable's own scale
    const bl = new Map(); g.code.forEach((c, j) => { const u = fit.b[j]; bl.set(c, slope ? [v.slope ? u[1] / s0 : 0, v.cons ? u[0] - m0 / s0 * u[1] : 0] : [v.cons ? u[0] : 0]); });
    e.me = { id, ...this.meSizes(g, n), lin: true, reml, slope, cov, terms: slope ? [slope, '_cons'] : ['_cons'], v, dv, C, qse: info.qse, dr: info.dr, rho, re: bl, sigma: Math.sqrt(s2), kr, chi2c: Math.max(0, 2 * (ll - llc)), nolr: get('nolrtest'), sd: get('stddeviations') && !get('variance'), fresh: true };
    e.mg = { def: 'xb', opt: '', ok: ['xb'], vce: '', lab: { xb: 'Linear prediction, fixed portion' } };
    const wa = this.ceWaldAll(e); e.chi2 = wa.q ? wa.W : NaN; e.chi2df = wa.q; e.chi2type = 'Wald';
    const rhs = this.ceRhs(D) + (nocons ? ' - 1' : ''); e.rx = { f: rhs, off: '', rows: 'df[rownames(model.frame(m)), ]' }; e.eres = () => this.meEres(e); e.emac = l => this.meEmac(e, l);
    return this.ceFinish(s, e, this.xlRrows(e, sp, this.crMixed(this.cdRq(D.dep), rhs, this.cdRq(id), slope ? this.cdRq(slope) : '', cov === 'identity' ? 'unstructured' : cov, reml, lvl)));
  }

  // ---------- melogit and mepoisson with a random intercept ----------
  // the log likelihood by quadrature and its exact gradient in θ = (b, ln sd). Each group's integral over its random intercept t is a
  // Gauss–Hermite sum at t = m + √2 s x: m and s are the group's posterior mean and standard deviation (mvaghermite), the mode and its
  // curvature (mcaghermite; laplace with one point), or 0 and sd (ghermite). m and s change with θ, and the gradient has that part too
  meQuadF(P, M, meth) {
    const { k, G, st, X, y, fam } = P, K = k + 1, Q = this.xlHermite(M), S2 = Math.SQRT2, C0 = 0.5 * Math.log(2 * Math.PI), aw = Q.lw.map((v, m) => v + Q.x[m] * Q.x[m]), mu = new Float64Array(G), sd = new Float64Array(G).fill(1), tau = new Float64Array(M), lp = new Float64Array(M), d = new Float64Array(M), lgt = fam === 'logit', mv = meth === 'mvaghermite' && M > 2, gh = meth === 'ghermite';
    let mxT = 0; for (let q = 0; q < G; q++) mxT = Math.max(mxT, st[q + 1] - st[q]); const s1 = new Float64Array(mxT * M); let cst = 0; if (!lgt) for (let i = 0; i < P.n; i++) cst -= this.ceLgam(y[i] + 1);
    const f = (th, want) => {
      const lam = th[k], v = Math.exp(2 * lam), i2 = 0.5 / v, sg = Math.exp(lam), eta = this.xlEta(P, th), g = want ? new Float64Array(K) : null; let LL = cst; if (!(v > 0) || !Number.isFinite(v)) return { ll: NaN, g };
      const at = (a, b, t) => { let l = -t * t * i2, d1 = -2 * t * i2, d2 = -2 * i2, d3 = 0; for (let i = a; i < b; i++) { const z = eta[i] + t; if (lgt) { const p = 1 / (1 + Math.exp(-z)), w = p * (1 - p); l -= Math.log1p(Math.exp(y[i] ? -z : z)); d1 += y[i] - p; d2 -= w; d3 -= w * (1 - 2 * p); } else { const m = Math.exp(z); l += y[i] * z - m; d1 += y[i] - m; d2 -= m; d3 -= m; } } return [l, d1, d2, d3]; };
      for (let q = 0; q < G; q++) {
        const a = st[q], b = st[q + 1]; let S3 = 0, Hq = 0;
        if (gh) { mu[q] = 0; sd[q] = sg; }
        else if (!mv || M < 5 || !(f.seen && sd[q] > 0)) { // the mode: Newton's method, halving a step that passes it
          let t = f.seen && !(mv && M < 5) ? mu[q] : 0, h = at(a, b, t); for (let it = 0; it < 200; it++) { let u = -h[1] / h[2], n1 = at(a, b, t + u); for (let c = 0; c < 60 && !(n1[0] >= h[0] - 1e-12 * (1 + Math.abs(h[0]))); c++) { u /= 2; n1 = at(a, b, t + u); } t += u; h = n1; if (Math.abs(u) < 1e-13 * (1 + Math.abs(t))) break; }
          Hq = -h[2]; S3 = h[3]; mu[q] = t; sd[q] = 1 / Math.sqrt(Hq); }
        const run = () => { let mx = -Infinity; for (let m = 0; m < M; m++) { const t = tau[m] = mu[q] + S2 * sd[q] * Q.x[m]; let l = aw[m] - t * t * i2; if (lgt) for (let i = a; i < b; i++) { const z = eta[i] + t; l -= Math.log1p(Math.exp(y[i] ? -z : z)); } else for (let i = a; i < b; i++) { const z = eta[i] + t; l += y[i] * z - Math.exp(z); } lp[m] = l; if (l > mx) mx = l; } let s0 = 0; for (let m = 0; m < M; m++) { lp[m] = Math.exp(lp[m] - mx); s0 += lp[m]; } for (let m = 0; m < M; m++) lp[m] /= s0; return mx + Math.log(s0); };
        let L = run(), ok = true;
        if (mv) { ok = false; for (let it = 0; it < 200; it++) { let e1 = 0, e2 = 0; for (let m = 0; m < M; m++) { e1 += lp[m] * tau[m]; e2 += lp[m] * tau[m] * tau[m]; } let ns = Math.sqrt(Math.max(0, e2 - e1 * e1)); if (!Number.isFinite(e1) || !Number.isFinite(ns)) break; if (ns < 1e-5 * sd[q]) ns = sd[q] / 8;   // all the weight on one point: close in on it
            const dm = Math.abs(e1 - mu[q]), ds = Math.abs(ns - sd[q]); if (it < 12) { mu[q] = e1; sd[q] = ns; } else { mu[q] = (mu[q] + e1) / 2; sd[q] = Math.sqrt(sd[q] * ns); } L = run(); if (dm < 1e-13 * (1 + Math.abs(e1)) + 1e-300 && ds < 1e-13 * ns || it > 30 && dm < 1e-11 * (1 + Math.abs(e1)) && ds < 1e-11 * ns) { ok = true; break; } } }
        LL += L + Math.log(S2 * sd[q]) - C0 - lam; if (!want) continue;
        d.fill(0); for (let i = a, r = 0; i < b; i++, r += M) for (let m = 0; m < M; m++) { const z = eta[i] + tau[m], u = y[i] - (lgt ? 1 / (1 + Math.exp(-z)) : Math.exp(z)); s1[r + m] = u; d[m] += u; }
        let M1 = 0, M2 = 0, Ed = 0, Ee = 0, Td = 0, Te = 0, Qd = 0, Qe = 0, Ex = 0, Tx = 0, G0 = 0, G1 = 0, G2 = 0; const s = sd[q];
        for (let m = 0; m < M; m++) { const t = tau[m], p = lp[m], x = S2 * Q.x[m], h = d[m] - 2 * t * i2, gl = 2 * t * t * i2 - 1; M1 += p * t; M2 += p * t * t; Ed += p * h; Ee += p * h * x; Td += p * t * h; Te += p * t * h * x; Qd += p * t * t * h; Qe += p * t * t * h * x; Ex += p * x; Tx += p * t * x; G0 += p * gl; G1 += p * t * gl; G2 += p * t * t * gl; }
        const Ls = Ee + 1 / s; let c1 = 0, c2 = 0, cm = 0, cs = 0;
        if (gh) g[k] += G0 + Ls * s;
        else if (mv) { if (ok) { const A = Td - M1 * Ed, B = Te - M1 * Ee + Ex, C = Qd - M2 * Ed + 2 * M1 - 2 * mu[q], E = Qe - M2 * Ee + 2 * Tx - 2 * s, D = A * E - B * C; if (Math.abs(D) > 1e-14 * (Math.abs(A * E) + Math.abs(B * C)) && D !== 0) { c1 = (E * Ed - C * Ls) / D; c2 = (A * Ls - B * Ed) / D; } } g[k] += G0 - c1 * (G1 - M1 * G0) - c2 * (G2 - M2 * G0); }
        else { cs = 0.5 * Ls * Math.pow(Hq, -1.5); cm = Ed / Hq + cs * S3 / Hq; g[k] += G0 + cm * 4 * mu[q] * i2 + cs * 4 * i2; }
        for (let i = a, r = 0; i < b; i++, r += M) { let A0 = 0, A1 = 0, A2 = 0; for (let m = 0; m < M; m++) { const u = lp[m] * s1[r + m], t = tau[m]; A0 += u; A1 += u * t; A2 += u * t * t; } let w = c1 || c2 ? A0 - c1 * (A1 - M1 * A0) - c2 * (A2 - M2 * A0) : A0;
          if (cm || cs) { const z = eta[i] + mu[q]; if (lgt) { const p = 1 / (1 + Math.exp(-z)), v1 = p * (1 - p); w -= cm * v1 + cs * v1 * (1 - 2 * p); } else { const m = Math.exp(z); w -= (cm + cs) * m; } } for (let j = 0, o = i * k; j < k; j++) g[j] += w * X[o + j]; }
      }
      f.seen = Number.isFinite(LL); return { ll: LL, g };
    };
    f.mu = mu; f.sd = sd; f.seen = false; return f;
  }
  // mvaghermite as Stata's melogit and mepoisson end it: the derivatives are those of the sum with its points held still at t/sd, and the
  // points are placed anew after each step. The estimates are where that gradient is 0, the standard errors come from that Hessian; with
  // few points for the data they differ a little from those of the maximum of the sum ([ME] melogit postestimation, example 1: a standard
  // error of .5802, .5844 at the maximum)
  meQuadHold(P, M, f, th) {
    const { k, st, X, y } = P, K = k + 1, Q = this.xlHermite(M), lgt = P.fam === 'logit', aw = Q.lw.map((v, m) => v + Q.x[m] * Q.x[m]), i2 = 0.5 * Math.exp(-2 * th[k]), eta = this.xlEta(P, th), ll = f(th).ll, g = new Float64Array(K), H = Array.from({ length: K }, () => new Float64Array(K)), tau = new Float64Array(M), lp = new Float64Array(M), d = new Float64Array(M), w2 = new Float64Array(M), gm = Array.from({ length: M }, () => new Float64Array(K));
    for (let q = 0; q < P.G; q++) {
      const a = st[q], b = st[q + 1], gq = new Float64Array(K); let mx = -Infinity, s0 = 0; d.fill(0); w2.fill(0); for (const v of gm) v.fill(0);
      for (let m = 0; m < M; m++) { const t = tau[m] = f.mu[q] + Math.SQRT2 * f.sd[q] * Q.x[m]; let l = aw[m] - t * t * i2; for (let i = a; i < b; i++) { const z = eta[i] + t; l += lgt ? -Math.log1p(Math.exp(y[i] ? -z : z)) : y[i] * z - Math.exp(z); } lp[m] = l; if (l > mx) mx = l; }
      for (let m = 0; m < M; m++) { lp[m] = Math.exp(lp[m] - mx); s0 += lp[m]; } for (let m = 0; m < M; m++) lp[m] /= s0;
      for (let i = a; i < b; i++) { const o = i * k; let W = 0, Wt = 0; for (let m = 0; m < M; m++) { const z = eta[i] + tau[m], u = lgt ? 1 / (1 + Math.exp(-z)) : Math.exp(z), s = y[i] - u, w = lgt ? u * (1 - u) : u, v = gm[m]; d[m] += s; w2[m] += w; W += lp[m] * w; Wt += lp[m] * w * tau[m]; for (let j = 0; j < k; j++) v[j] += s * X[o + j]; }
        for (let j = 0; j < k; j++) { H[k][j] -= Wt * X[o + j]; for (let c = 0; c <= j; c++) H[j][c] -= W * X[o + j] * X[o + c]; } }
      for (let m = 0; m < M; m++) { const v = gm[m], p = lp[m]; v[k] = tau[m] * d[m]; H[k][k] += p * (v[k] - tau[m] * tau[m] * w2[m]); for (let j = 0; j < K; j++) { gq[j] += p * v[j]; for (let c = 0; c <= j; c++) H[j][c] += p * v[j] * v[c]; } }
      for (let j = 0; j < K; j++) { g[j] += gq[j]; for (let c = 0; c <= j; c++) H[j][c] -= gq[j] * gq[c]; }
    }
    for (let j = 0; j < K; j++) for (let c = 0; c < j; c++) H[c][j] = H[j][c]; return { ll, g, H };
  }
  // the maximum: Newton's method with the Hessian from differences of the exact gradient. null: the variance goes to its limit, 0
  meQuadFit(P, M, meth, b0, llc) {
    const K = P.k + 1, f = this.meQuadF(P, M, meth), grad = th => f(th, true), lgt = P.fam === 'logit';
    const hess = (th, fine) => { const H = Array.from({ length: K }, () => new Float64Array(K)), D1 = (j, h) => { const a = Float64Array.from(th), b = Float64Array.from(th); a[j] += h; b[j] -= h; const u = grad(a).g, w = grad(b).g; return u.map((v, i) => (v - w[i]) / (2 * h)); }; for (let j = 0; j < K; j++) { let r = D1(j, 1e-3); if (fine) { const r2 = D1(j, 2e-3); r = r.map((v, i) => (4 * v - r2[i]) / 3); } H[j] = r; } for (let i = 0; i < K; i++) for (let j = 0; j < i; j++) H[i][j] = H[j][i] = (H[i][j] + H[j][i]) / 2; return H; };
    let th = null, top = -Infinity; for (const sg of [0.05, 0.15, 0.3, 0.6, 1, 1.6, 2.5, 4]) { const c = lgt ? Math.sqrt(1 + 0.35 * sg * sg) : 1, t = Float64Array.from([...b0.map(v => v * c), Math.log(sg)]); f.seen = false; const l = f(t).ll; if (Number.isFinite(l) && l > top) { top = l; th = t; } } if (!th) throw new Error('convergence not achieved');
    f.seen = false; let cur = grad(th), conv = false, it = 0, flat = 0; const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);
    for (; it < 100; it++) {
      const H = hess(th), E = this.xlEig(H.map(r => Float64Array.from(r, v => -v))), mx = Math.max(...E.l.map(Math.abs)); let step = new Float64Array(K);
      E.l.forEach((l, m) => { const v = E.V.map(r => r[m]), a = Math.max(Math.abs(l), 1e-9 * mx), c = dot(v, cur.g) / a; for (let j = 0; j < K; j++) step[j] += c * v[j]; }); const pd = E.l.every(l => l > 0), big = Math.abs(step[K - 1]); if (big > 2) step = step.map(v => v * 2 / big);
      const dec = Math.abs(dot(step, cur.g)); let l = 1, nx = null; for (let c = 0; c < 40; c++, l /= 2) { const t = th.map((v, j) => v + l * step[j]), u = grad(t); if (Number.isFinite(u.ll) && u.ll >= cur.ll - 1e-13 * Math.abs(cur.ll)) { nx = { t, u }; break; } }
      if (!nx) { conv = pd && dec < 1e-7; break; } const mv = Math.max(...step.map(v => Math.abs(l * v))); flat = nx.u.ll - cur.ll < 1e-11 * (1 + Math.abs(cur.ll)) ? flat + 1 : 0; th = nx.t; cur = nx.u; if (th[K - 1] < Math.log(1e-3)) return { edge: true }; if (pd && (dec < 1e-18 * (1 + Math.abs(cur.ll)) || mv < 1e-10)) { conv = true; break; } if (flat > 7) { conv = pd && dec < 1e-6; break; }
    }
    if (llc !== undefined && cur.ll < llc - 1e-7 * (1 + Math.abs(llc)) && th[K - 1] < -3) return { edge: true };
    let H = hess(th, true); if (!(-H[K - 1][K - 1] > 1e-5) && th[K - 1] < 0) return { edge: true };
    if (meth === 'mvaghermite' && M > 2 && conv) { let t = th; for (let c = 0; c < 60; c++) { const u = this.meQuadHold(P, M, f, t), iv = this.ceInvsym(u.H.map(r => Array.from(r, v => -v))).inv, s = iv.map(r => dot(r, u.g)), big = Math.max(...s.map(Math.abs)); if (!Number.isFinite(big) || big > 1 || iv.some((r, j) => !(r[j] > 0))) break; t = t.map((v, j) => v + s[j]); if (big < 1e-9) { const e = this.meQuadHold(P, M, f, t); th = t; cur = e; H = e.H; break; } } }
    f(th); return { th, ll: cur.ll, H, conv, it, mu: Float64Array.from(f.mu), sd: Float64Array.from(f.sd) };
  }
  meGlm(s, sp, cmd, { id }) {
    const cnt = cmd === 'mepoisson', fam = cnt ? 'poisson' : 'logit', get = n => this.ceOptGet(sp.OL, n), lvl = this.ceLevelOf(sp), off = this.ceOffsetOf(sp), im = String(get('intmethod') || '').trim().toLowerCase();
    const meth = !im ? 'mvaghermite' : im.length > 1 && 'mvaghermite'.startsWith(im) ? 'mvaghermite' : im.length > 1 && 'mcaghermite'.startsWith(im) ? 'mcaghermite' : im.length > 1 && 'ghermite'.startsWith(im) ? 'ghermite' : im.length > 2 && 'laplace'.startsWith(im) ? 'laplace' : ''; if (!meth) throw new Error('intmethod(' + im + ') is not one of mvaghermite, mcaghermite, ghermite or laplace');
    const ip = get('intpoints'); let M = 7; if (ip !== undefined) { M = Number(ip); if (!(Number.isInteger(M) && M >= 1 && M <= 128)) throw new Error('intpoints() takes a whole number from 1 to 128'); if (meth === 'laplace' && M !== 1) throw new Error('intpoints() must be 1 with intmethod(laplace)'); } if (meth === 'laplace') M = 1;
    const { D, nocons } = this.meData(sp, id, off ? [off.a] : []); this.xlY(D, cnt); if (!cnt) this.cePerfect(D); else this.xlNonCount(D); if (!D.est.length) throw new Error(cmd + ' needs a constant or a predictor in the fixed part');
    const offR = off ? Float64Array.from(D.rows, i => off.a[i]) : null, O = this.xtOrth(D.X, true), Dq = O.on ? { ...D, X: O.X } : D, P = this.xlPack(Dq, id, offR, fam), pool = this.xlPool(Dq, fam, offR, O), k = D.est.length; if (P.G < 2) throw new Error(cmd + ' needs at least two groups of ' + id);
    if (!cnt) { let same = true; for (let q = 0; q < P.G && same; q++) for (let i = P.st[q] + 1; i < P.st[q + 1]; i++) if (P.y[i] !== P.y[P.st[q]]) { same = false; break; } if (same && P.n > P.G) throw new Error('convergence not achieved\n(the outcome never changes within ' + id + ', so the variance of the random intercept has no finite estimate; the model without it has:  logit …, vce(cluster ' + id + '))'); }
    const F = this.meQuadFit(P, M, meth, Array.from(pool.b), pool.ll), edge = !!F.edge; let V, th, ll;
    // a variance at its limit, 0: the model is the one without the random intercept, and so are its estimates and standard errors
    if (edge) { const u = this.ceGlmF(Dq, cnt ? 'poisson' : 'binomial', cnt ? 'log' : 'logit', null, null, offR, false, 0)(pool.b, true), iv = this.ceInvsym(u.H.map(r => Array.from(r, v => -v))).inv; th = Float64Array.from([...pool.b, 0]); ll = pool.ll; V = [...iv.map(r => [...r, 0]), new Array(k + 1).fill(0)].map(r => Float64Array.from(r)); }
    else { const iv = this.ceInvsym(F.H.map(r => Array.from(r, v => -v))); V = iv.inv.map(r => Float64Array.from(r)); th = F.th; ll = F.ll; }
    // the variance itself is the last parameter of e(b), as in Stata
    const va = edge ? 0 : Math.exp(2 * th[k]), b = O.back(th), V1 = O.var(V), J = i => (i === k ? 2 * va : 1); b[k] = va; const V2 = V1.map((r, i) => Float64Array.from(r, (v, j) => v * J(i) * J(j)));
    const Mk = this.ceMakeE(D, b, V2, [{ name: '/var(_cons[' + id + '])', parts: null, eq: '/', omit: '', hide: true }]), sz = this.xlSizes(P), nm = cnt ? 'Poisson' : 'logistic';
    const e = { cmd, title: 'Mixed-effects ' + nm + ' regression', depvar: D.dep, ...Mk, N: P.n, df_r: 0, ll, ll0: NaN, ll_c: pool.ll, rank: k + (edge ? 0 : 1), family: cnt ? 'poisson' : 'binomial', link: cnt ? 'log' : 'logit', sample: D.sample, w: null, wtype: '', vce: 'oim', vcetype: '', offset: off ? off.a : null, offName: off ? off.name : '', offKind: off ? off.kind : '', level: lvl, notes: D.notes, nocons, head: [] };
    e.eform = get('or') !== undefined ? 'Odds ratio' : get('irr') !== undefined ? 'IRR' : ''; const re = new Map(), rs = new Map(); P.code.forEach((c, q) => { re.set(c, [edge ? 0 : F.mu[q]]); rs.set(c, [edge ? 0 : F.sd[q]]); });
    e.me = { id, ...sz, slope: '', cov: 'identity', terms: ['_cons'], M, im: meth, v: va, se: edge ? NaN : 2 * va * Math.sqrt(V1[k][k]), sl: edge ? NaN : 2 * Math.sqrt(V1[k][k]), edge, re, rs, ja: e.cols.length - 1, chi2c: Math.max(0, 2 * (ll - pool.ll)), kr: 1, ic: F.it || 0, nolr: get('nolrtest') !== undefined, fresh: true };
    if (!edge && !F.conv) e.me.nt = ['convergence not achieved']; if (M === 2 && meth === 'mvaghermite') e.notes.push('note: 2 quadrature points have no unique position with intmethod(mvaghermite); they are', '      placed by the mode and curvature of each group. Use intpoints(7), the default.'); const wa = this.ceWaldAll(e); e.chi2 = wa.q ? wa.W : NaN; e.chi2df = wa.q; e.chi2type = 'Wald'; e.mg = this.meStats(e);
    const rhs = this.ceRhs(D) + (nocons ? ' - 1' : ''), of = off ? ' + offset(' + (off.kind === 'exposure' ? 'log(' + this.cdRq(off.v) + ')' : this.cdRq(off.v)) + ')' : ''; e.rx = { f: rhs, off: off ? (off.kind === 'exposure' ? 'log(' + this.cdRq(off.v) + ')' : this.cdRq(off.v)) : '', rows: 'df[rownames(model.frame(m0)), ]' }; e.eres = () => this.meEres(e); e.emac = l => this.meEmac(e, l);
    return this.ceFinish(s, e, this.xlRrows(e, sp, this.crQuad({ y: this.cdRq(D.dep), rhs: rhs + of, S: this.cdRq(id), fam: cnt ? 'poisson' : 'binomial', Q: M, method: meth === 'mvaghermite' && M !== 2 ? '' : meth === 'ghermite' ? meth : 'mode', lvl, ef: this.crEf(e.eform), big: P.n > 5000, cen: this.crFar(e), me: true })));
  }
  // the statistics of predict and margins: mu averaged over the random intercept (quadrature with the model's points), mu with the
  // random intercept at 0, and the linear prediction. a: the derivatives in the variance, the last parameter
  meStats(e) {
    const x = e.me, lf = this.ceLinkF(e.link), Q = this.xlHermite(x.M), w = Float64Array.from(Q.lw, v => Math.exp(v) / Math.sqrt(Math.PI));
    const pr = eta => { const sg = Math.SQRT2 * Math.sqrt(x.v); let m = 0, d1 = 0, d2 = 0, a1 = 0, a2 = 0; if (!(x.v > 1e-10)) { const L = lf(eta); return { F: L, a: [0, 0] }; } for (let q = 0; q < x.M; q++) { const t = sg * Q.x[q], L = lf(eta + t); m += w[q] * L[0]; d1 += w[q] * L[1]; d2 += w[q] * L[2]; a1 += w[q] * L[1] * t / (2 * x.v); a2 += w[q] * L[2] * t / (2 * x.v); } return { F: [m, d1, d2], a: [a1, a2] }; };
    const parse = t => { const q = t.toLowerCase().replace(/\s+/g, ' ').trim(), fx = /(^| )(conditional\( ?fixed(only)? ?\)|fixed(only)?)( |$)/.test(q), r = q.replace(/conditional\( ?fixed(only)? ?\)|fixed(only)?|marginal/g, '').trim(); return r === '' || r === 'mu' ? (fx ? 'mufx' : 'mu') : r === 'eta' ? (fx ? 'xb' : 'eta') : ''; };
    return { def: 'mu', opt: '', ok: ['mu', 'mufx', 'eta', 'xb'], show: 'mu, mu conditional(fixedonly), eta, xb', la: x.ja, vce: 'OIM', parse, lab: { mu: 'Marginal predicted mean', mufx: 'Predicted mean, fixed portion only', eta: 'Marginal linear prediction', xb: 'Linear prediction, fixed portion' }, f: (st, eta, etaO) => (st === 'mu' ? pr(etaO) : { F: st === 'eta' ? [etaO, 1, 0] : lf(etaO) }) };
  }

  // ---------- output ----------
  meReplay(s, sp, cmd) {
    const e = this._ceLast && this._ceLast.kind === 'ce' ? this._ceE : null; if (!e || !e.me || e.cmd !== cmd) throw new Error('last estimates not found\n(run the model first, for example  ' + cmd + ' y x1 || id:)');
    const ok = /^(level|leve|lev|le|l|nolog|noheader|noheade|nohead|nofetable|nofet|noretable|noret|nolrtest|nolr)$/, ex = e.me.lin ? /^(var(iance)?|stddev(iations)?|mle?|reml?)$/ : cmd === 'melogit' ? /^or$/ : /^irr?$/, bad = sp.OL.find(o => !ok.test(o.k) && !ex.test(o.k)); if (bad) throw new Error('option ' + bad.k + (bad.v === true ? '' : '()') + ' is not available when ' + cmd + ' shows its results again');
    this.ceLevelOf(sp); const OL = sp.OL.map(o => (/^l(e(v(el?)?)?)?$/.test(o.k) ? { k: 'level', v: o.v } : o)); return this.ceDone(s, this.meShow({ ...e, eform: '' }, OL).join('\n'), this.crAgain({ ...e, eform: '', rc0: '' }, OL), e.title);
  }
  // a chi2 as Stata prints it: 2.4e-04 when it is below 0.005 and not 0
  meChi(v) { return !Number.isFinite(v) ? '.' : v === 0 || v > 0.005 && v < 1e4 ? v.toFixed(2) : v.toExponential(1).replace(/e([+-])(\d)$/, 'e$10$2'); }
  // the lines of the random part: [label, estimate, standard error, lower, upper]; sd: as standard deviations and correlations
  meRows(e, lvl, sd) {
    const x = e.me, z = this._E.critInv(1 - lvl / 100, 0), pos = (l, v, se) => { const r = se / v; return v > 0 ? [l, v, se, v * Math.exp(-z * r), v * Math.exp(z * r)] : [l, 0, NaN, NaN, NaN]; }; if (!x.lin) { const v = sd ? Math.sqrt(x.v) : x.v; return [pos((sd ? 'sd' : 'var') + '(_cons)', v, v * x.sl / (sd ? 2 : 1))]; }
    const { v, dv } = x, one = (k, l) => { const se = x.qse(dv[k]); return sd ? pos('sd(' + l + ')', Math.sqrt(v[k]), se / (2 * Math.sqrt(v[k]))) : pos('var(' + l + ')', v[k], se); }, out = [...(x.slope ? [one('slope', x.slope)] : []), one('cons', '_cons')];
    if (x.cov === 'unstructured') { if (!sd) { const se = x.dr ? x.qse(dv.cov) : NaN; out.push(['cov(' + x.slope + ',_cons)', v.cov, se, v.cov - z * se, v.cov + z * se]); } else { const j = e.cols.findIndex(c => c.name === '/atr1_1_1_2'), a = e.b[j], se = x.dr && x.C ? Math.sqrt(e.V[j][j]) : NaN; out.push(['corr(' + x.slope + ',_cons)', x.rho, se * (1 - x.rho * x.rho), Math.tanh(a - z * se), Math.tanh(a + z * se)]); } }
    out.push(one('res', 'Residual')); return out;
  }
  // the table of the random part of mixed, as asMixedText (src/analysis-suite.js) prints it on the Tests page
  meReText(e, lvl, sd) {
    const x = e.me, R = (v, w) => String(v).padStart(w), G = v => (Number.isFinite(v) ? this.stataG(v) : '.'), sep = '-----------------------------+' + '-'.repeat(48), d = '-'.repeat(78), row = r => R(r[0].length > 28 ? r[0].slice(0, 26) + '..' : r[0], 28) + ' |' + R(G(r[1]), 11) + R(G(r[2]), 11) + R(G(r[3]), 14) + R(G(r[4]), 12), T = this.meRows(e, lvl, sd), res = T.pop();
    return [d, '  Random-effects parameters  |   Estimate   Std. err.' + ('[' + lvl + '% conf. interval]').padStart(25), sep, (this.abbr(x.id, 14) + ': ' + { identity: 'Identity', independent: 'Independent', unstructured: 'Unstructured' }[x.cov]).padEnd(29) + '|', ...T.map(row), sep, row(res), d];
  }
  meShow(e, OL) {
    const x = e.me, on = n => !!OL && this.ceOptGet(OL, n, n === 'level' ? 1 : n === 'noheader' ? 6 : n.startsWith('nor') || n.startsWith('nof') ? 5 : 4) !== undefined, R = (v, w) => String(v).padStart(w), N = v => this.fmtN(v), f4 = v => (Number.isFinite(v) ? v.toFixed(4) : '.'), lvl = on('level') ? Number(this.ceOptGet(OL, 'level', 1)) : e.level, out = [], fresh = x.fresh; x.fresh = false;
    const SO = fresh ? (this._ceSp && this._ceSp.OL) || [] : OL || [], has = n => SO.some(o => n.startsWith(o.k) && o.k.length > 4), chi = Number.isFinite(e.chi2) ? e.chi2.toFixed(2) : '.', p = Number.isFinite(e.chi2) ? this._E.pChi2(e.chi2, e.chi2df).toFixed(4) : '.', ll = String(Number(e.ll.toPrecision(8))).replace(/^(-?)0\./, '$1.'), av = x.gavg.toFixed(1).replace(/^(\d+)/, q => N(Number(q)));
    if (fresh) { out.push(...e.notes); if (out.length) out.push(''); }
    if (x.lin) {
      if (!has('noheader')) { const r = [['Number of obs', N(e.N)], ['Number of groups', N(x.Ng)], ['Obs per group:', null], ['             min', N(x.gmin)], ['             avg', av], ['             max', N(x.gmax)], ['Wald chi2(' + e.chi2df + ')', chi], ['Prob > chi2', p]], w = Math.max(...r.map(q => (q[1] === null ? 0 : q[1].length))), c = 78 - (18 + w + 1), l = [e.title, 'Group variable: ' + x.id, '', '', '', '', '', x.reml ? 'Log restricted-likelihood = ' + ll : 'Log likelihood = ' + ll.padStart(10)];
        out.push(...l.map((t, i) => t.padEnd(c) + (r[i][1] === null ? r[i][0] : r[i][0].padEnd(17) + '=' + R(r[i][1], w + 1))), ''); }
      // build .154: one column wider with a free covariance and REML, or when cov(x,_cons) has 13 characters
      const wide = x.cov === 'unstructured' && (x.reml || ('cov(' + x.slope + ',_cons)').length === 13); if (!has('nofetable')) out.push(...this.ceCoefTable(e, { level: lvl, minW: wide ? 13 : 0 }), ''); if (!has('noretable')) out.push(...this.meReText(e, lvl, SO.some(o => /^stddev/.test(o.k)) || fresh && x.sd));
      if (!x.nolr && !has('nolrtest')) { const c = x.chi2c, a = 'LR test vs. linear model: ' + (x.kr === 1 ? 'chibar2(01)' : 'chi2(' + x.kr + ')') + ' = ' + this.meChi(c), b = x.kr === 1 ? 'Prob >= chibar2 = ' + f4(c > 0 ? this._E.pChi2(c, 1) / 2 : 1) : 'Prob > chi2 = ' + f4(this._E.pChi2(c, x.kr)); out.push(a + ' '.repeat(Math.max(1, 78 - a.length - b.length)) + b); if (x.kr > 1) out.push('', 'Note: LR test is conservative and provided only for reference.'); }
      return this.ceAdjPad(out);
    }
    const H = (l, k, v) => (l.padEnd(48) + (k ? k.padEnd(18) + (v === null ? '' : '=' + R(v, 11)) : '')).replace(/\s+$/, ''), cnt = e.family === 'poisson', nm = cnt ? 'Poisson' : 'logistic', ef = OL && OL.some(o => o.k === 'or') ? 'Odds ratio' : OL && OL.some(o => /^irr?$/.test(o.k)) ? 'IRR' : e.eform;
    if (!has('noheader')) out.push(H(e.title, 'Number of obs', N(e.N)), H('Group variable: ' + x.id, 'Number of groups', N(x.Ng)), '', H('', 'Obs per group:', null), H('', '              min', N(x.gmin)), H('', '              avg', av), H('', '              max', N(x.gmax)), '', x.im === 'laplace' ? 'Integration method: laplace' : H('Integration method: ' + x.im, 'Integration pts.', String(x.M)), '', H('', 'Wald chi2(' + e.chi2df + ')', chi), H('Log likelihood = ' + ll, 'Prob > chi2', p));
    const v = this.meRows(e, lvl)[0], G = u => (Number.isFinite(u) ? this.stataG(u) : '.'); out.push(...this.ceCoefTable(e, { level: lvl, eform: ef, minW: x.id.length > 12 ? 13 : 0, after: has('noretable') ? null : W => ['-'.repeat(W + 1) + '+' + '-'.repeat(64), this.abbr(x.id, W + 1).padEnd(W + 1) + '|', R('var(_cons)', W + 1) + '|' + R(G(v[1]), 11) + R(G(v[2]), 11) + R('', 17) + R(G(v[3]), 13) + R(G(v[4]), 12)] }));
    if (ef) { out.push(...(cnt ? ['Note: Estimates are transformed only in the first equation to incidence-rate', '      ratios.'] : ['Note: Estimates are transformed only in the first equation to odds ratios.'])); if (e.cols.some(c => c.parts && !c.parts.length && !c.omit)) out.push('Note: _cons estimates baseline ' + (cnt ? 'incidence rate' : 'odds') + ' (conditional on zero random effects).'); }
    if (!x.nolr && !has('nolrtest')) { const a = 'LR test vs. ' + nm + ' model: ' + (x.edge ? 'chi2(0) = 0.00' : 'chibar2(01) = ' + this.meChi(x.chi2c)), b = x.edge ? 'Prob > chi2 =      .' : 'Prob >= chibar2 = ' + f4(x.chi2c > 0 ? this._E.pChi2(x.chi2c, 1) / 2 : 1); out.push(a + ' '.repeat(Math.max(1, 78 - a.length - b.length)) + b); if (x.edge) out.push('', 'Note: LR test is conservative and provided only for reference.'); }   // a variance of 0 takes no degree of freedom
    if (x.nt) out.push(...x.nt); return this.ceAdjPad(out);
  }

  // ---------- estat icc, estat sd, estat recovariance ----------
  meOpts(s, e, ok) { const ci = this.cxTopComma(s), OL = ci < 0 ? [] : this.ceOptList(s.slice(ci + 1)), bad = OL.find(o => !ok.test(o.k)); if (bad) throw new Error('option ' + bad.k + (bad.v === true ? '' : '()') + ' is not available with ' + s.split(/[\s,]+/).slice(0, 2).join(' ') + ' here'); const rl = OL.find(o => o.k === 'relevel'); if (rl && this.cxVarFind(String(rl.v).trim()) !== e.me.id) throw new Error('relevel(' + rl.v + '): the level of this model is ' + e.me.id); return OL; }
  meIcc(s, e) {
    const x = e.me, OL = this.meOpts(s, e, /^l(e(v(el?)?)?)?$/), lo = OL[0], lvl = lo ? Number(lo.v) : e.level; if (!(lvl >= 10 && lvl <= 99.99)) throw new Error('level() must be between 10 and 99.99 inclusive'); if (e.family === 'poisson') throw new Error('estat icc is not available after ' + e.cmd + '\n(a count has no residual variance of its own; estat icc goes with mixed and melogit)');
    let r, se; if (x.lin) { const t = x.v.cons + x.v.res; r = x.v.cons / t; se = x.C ? x.qse(x.dv.res.map((_, i) => ((x.v.res * (x.dv.cons[i] || 0) - x.v.cons * x.dv.res[i]) / (t * t)))) : 0; if (!Number.isFinite(se) || !(x.v.cons > 0)) se = 0; } else { const v1 = Math.PI * Math.PI / 3; r = x.v / (x.v + v1); se = x.edge ? NaN : r * (1 - r) * x.sl; }
    const z = this._E.critInv(1 - lvl / 100, 0), lg = Math.log(r / (1 - r)), h = z * se / (r * (1 - r)), il = u => 1 / (1 + Math.exp(-u)), ci = se === 0 ? [r, r] : [il(lg - h), il(lg + h)], R = (v, w) => String(v).padStart(w), G = v => (Number.isFinite(v) ? this.stataG(v) : '.'), d = '-'.repeat(78);
    const ttl = (x.slope ? 'Conditional' : e.cols.some(c => c.parts && c.parts.length && !c.omit) ? 'Residual' : '') + ' intraclass correlation', out = ['', ttl.trim().replace(/^i/, 'I'), '', d, R('Level', 28) + ' |        ICC   Std. err.' + ('[' + lvl + '% conf. interval]').padStart(25), '-----------------------------+' + '-'.repeat(48), R(this.abbr(x.id, 28), 28) + ' |' + R(G(r), 11) + R(G(se), 11) + R(G(ci[0]), 14) + R(G(ci[1]), 12), d];
    if (x.slope) out.push('Note: ICC is conditional on zero values of random-effects covariates.'); if (x.lin && !(se > 0)) out.push(...this.xtWrap(x.v.cons > 0 ? '(the variances have no standard errors, so the ICC has none either: Stata prints 0 and an interval of one point)' : '(the variance of the intercepts is 0, and so is the ICC)'));
    this._cpR = { level: lvl, icc2: r, ...(Number.isFinite(se) ? { se2: se } : {}), label2: x.id, ci2: { r: 1, c: 2, rows: 1, cols: 2, M: [ci] } }; return this.ceDone(s, out.join('\n'), this.crMeIcc(e, lvl), 'estat icc');
  }
  meSd(s, e) {
    const OL = this.meOpts(s, e, /^(var(iance)?|l(e(v(el?)?)?)?)$/), lo = OL.find(o => /^l/.test(o.k)), va = OL.some(o => /^v/.test(o.k)), lvl = lo ? Number(lo.v) : e.level; if (!(lvl >= 10 && lvl <= 99.99)) throw new Error('level() must be between 10 and 99.99 inclusive');
    if (!e.me.lin) { const [l, v, se, a, b] = this.meRows(e, lvl, true)[0], R = (t, w) => String(t).padStart(w), G = t => (Number.isFinite(t) ? this.stataG(t) : '.'), W = e.me.id.length > 12 ? 13 : 12, d = '-'.repeat(W + 66); return this.ceDone(s, ['', d, R(this.abbr(e.depvar, W), W) + ' |   Estimate   Std. err.' + ('[' + lvl + '% conf. interval]').padStart(42), '-'.repeat(W + 1) + '+' + '-'.repeat(64), this.abbr(e.me.id, W + 1).padEnd(W + 1) + '|', R(l, W + 1) + '|' + R(G(v), 11) + R(G(se), 11) + R('', 17) + R(G(a), 13) + R(G(b), 12), d].join('\n'), 'q <- m$coefficients[["lnsig2u"]] / 2; s <- sqrt(m$V["lnsig2u", "lnsig2u"]) / 2; a <- qnorm(' + this.crNum(0.5 + lvl / 200) + ') * s; c("sd(_cons)" = exp(q), SE = exp(q) * s, lower = exp(q - a), upper = exp(q + a))', 'estat sd'); }
    return this.ceDone(s, ['', ...this.meReText(e, lvl, !va)].join('\n'), this.crMeSd(e, lvl, !va), 'estat sd');
  }
  meRecov(s, e) {
    const x = e.me, OL = this.meOpts(s, e, /^(relevel|corr(e(l(a(t(i(on?)?)?)?)?)?)?)$/), cr = OL.some(o => /^corr/.test(o.k)), M = this.meCov(e), k = M.length, V = cr ? M.map((r, i) => r.map((v, j) => (i === j ? 1 : v / Math.sqrt(M[i][i] * M[j][j])))) : M, R = (v, w) => String(v).padStart(w), w = j => (j ? 11 : 10);
    const out = ['', 'Random-effects ' + (cr ? 'correlation' : 'covariance') + ' matrix for level ' + x.id, '', ' '.repeat(13) + '|' + x.terms.map((t, j) => R(this.abbr(t, 9), w(j))).join('') + ' ', '-'.repeat(13) + '+' + '-'.repeat(11 * k), ...x.terms.map((t, i) => R(this.abbr(t, 12), 12) + ' |' + x.terms.map((_, j) => R(j > i ? '' : this.stataG(V[i][j]), w(j))).join('') + ' ')];
    this._cpR = { relevels: 1, [cr ? 'Corr2' : 'Cov2']: { r: k, c: k, rows: k, cols: k, M: V } }; return this.ceDone(s, out.join('\n'), this.crMeCov(e, cr), 'estat recovariance');
  }
  // the covariance matrix of the random effects, the slope first as Stata lists them
  meCov(e) { const x = e.me; if (!x.lin) return [[x.v]]; return x.slope ? [[x.v.slope, x.cov === 'unstructured' ? x.v.cov : 0], [x.cov === 'unstructured' ? x.v.cov : 0, x.v.cons]] : [[x.v.cons]]; }

  // ---------- predict ----------
  mePredict(s, e) {
    const x = e.me; let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const inm = this.ceInMask(body); if (inm) body = body.replace(inm.text, ' '); let ifs = ''; { const m = body.match(/\s+if\s+(.+)$/); if (m) { ifs = m[1]; body = body.slice(0, m.index); } }
    let toks = body.trim().split(/\s+/).filter(Boolean), typ = 'float'; if (/^(double|float|long|int|byte)$/i.test(toks[0] || '')) typ = toks.shift().toLowerCase(); if (!toks.length) throw new Error('predict needs a new variable name, for example  predict yhat');
    const OL = this.ceOptList(opt), cap = OL.find(o => o.cap); if (cap) throw new Error('option ' + cap.cap + ' not allowed\n(the names of options are written in small letters:  ' + cap.k + ')');
    const full = x.lin ? { xb: 2, stdp: 4, fitted: 3, residuals: 1, rstandard: 4, reffects: 4, relevel: 7 } : { mu: 2, eta: 3, xb: 2, stdp: 4, conditional: 4, marginal: 4, nooffset: 5, fixedonly: 5, reffects: 4, ebmeans: 6, reses: 5, intpoints: 4 };
    for (const o of OL) { const f = Object.keys(full).find(n => n === o.k) || Object.keys(full).find(n => n.startsWith(o.k) && o.k.length >= full[n]); if (!f) throw new Error((/^(sco|rese|den|dis|pea|dev|ans)/.test(o.k) ? 'predict, ' + o.k + ' is not available after ' + e.cmd + ' here' : 'option ' + o.k + ' not allowed') + '\n(after ' + e.cmd + ': ' + (x.lin ? 'xb, stdp, fitted, residuals, rstandard, reffects' : 'mu, mu conditional(fixedonly), mu marginal, eta, xb, stdp, reffects, reses()') + '). Nothing was run.'); o.k = f; }
    const g = n => { const o = OL.find(q => q.k === n); return o ? o.v : undefined; }, sts = OL.filter(o => /^(xb|stdp|fitted|residuals|rstandard|reffects|mu|eta)$/.test(o.k)); if (sts.length > 1) throw new Error('only one statistic may be specified (' + sts.map(o => o.k).join(', ') + ')');
    if (g('relevel') !== undefined && this.cxVarFind(String(g('relevel')).trim()) !== x.id) throw new Error('relevel(' + g('relevel') + '): the level of this model is ' + x.id); if (g('intpoints') !== undefined && Number(g('intpoints')) !== x.M) throw new Error('predict, intpoints() is not available here: the ' + x.M + ' points of the model are used');
    let st = sts.length ? sts[0].k : g('reses') !== undefined ? 'reffects' : x.lin ? 'xb' : 'mu'; const cond = g('conditional') === undefined ? '' : String(g('conditional')).trim().toLowerCase(), fx = g('fixedonly') !== undefined || /^fixed(only)?$/.test(cond), mar = g('marginal') !== undefined, noOff = g('nooffset') !== undefined;
    if (cond && !fx && !/^ebm(eans?)?$/.test(cond)) throw new Error('conditional(' + cond + ') is not available here (ebmeans, the default, and fixedonly are)'); if (fx && mar) throw new Error('options conditional() and marginal may not be combined'); if ((fx || mar) && !/^(mu|eta)$/.test(st)) throw new Error('option ' + (fx ? 'conditional()' : 'marginal') + ' not allowed with ' + st);
    // the new names: one, or one for each random effect (a stub* numbers them)
    const k = x.terms.length, stub = (t, n) => (t.length === 1 && /\*$/.test(t[0]) ? Array.from({ length: n }, (_, i) => t[0].slice(0, -1) + (i + 1)) : t), rsN = g('reses') === undefined ? null : stub(String(g('reses')).trim().split(/\s+/).filter(Boolean), k); toks = stub(toks, st === 'reffects' ? k : 1);
    if (st === 'reffects' ? toks.length !== k : toks.length > 1) throw new Error(st === 'reffects' ? 'incorrect number of new variables: the model has ' + k + ' random effect' + (k > 1 ? 's (' + x.terms.join(', ') + '), in this order' : '') : 'predict creates one variable at a time here: predict ' + toks[0]); if (rsN && rsN.length !== k) throw new Error('reses(): incorrect number of new variables');
    for (const nm of [...toks, ...(rsN || [])]) { if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(nm)) throw new Error(nm + ' is not a valid variable name'); if (this._raw.names.includes(nm)) throw new Error('variable ' + nm + ' already defined'); }
    const N = this._raw.n, mem = this.ceRowsMask(), mk = this.ceIfMask(ifs, e, true); if (inm) for (let i = 0; i < N; i++) mk[i] &= inm.mk[i]; const gr = this.ceFac(x.id).a, za = x.slope ? this.ceNumA(x.slope) : null, y = st === 'residuals' || st === 'rstandard' ? this.ceNumA(e.depvar) : null, lf = this.ceLinkF(e.link), outs = Array.from({ length: st === 'reffects' ? k : 1 }, () => new Float64Array(N).fill(NaN)), ses = rsN ? rsN.map(() => new Float64Array(N).fill(NaN)) : [];
    for (let i = 0; i < N; i++) { if (!mk[i] || mem && !mem[i]) continue; const u = this.ceOk(gr[i]) ? x.re.get(gr[i]) : undefined;
      if (st === 'reffects') { if (!u || !e.sample[i]) continue; u.forEach((v, j) => { outs[j][i] = v; }); if (rsN) x.rs.get(gr[i]).forEach((v, j) => { ses[j][i] = v; }); continue; }
      const r = this.ceRow(e, i); if (r.some(v => !Number.isFinite(v))) continue; let eta = 0; for (let j = 0; j < r.length; j++) if (e.cols[j].parts) eta += r[j] * e.b[j]; if (st === 'stdp') { outs[0][i] = Math.sqrt(this.ceQuad(e.V, r)); continue; }
      if (e.offset && !noOff) { if (!Number.isFinite(e.offset[i])) continue; eta += e.offset[i]; } if (st === 'xb') { outs[0][i] = eta; continue; }
      if (fx || mar) { outs[0][i] = st === 'eta' ? eta : fx ? lf(eta)[0] : e.mg.f('mu', eta, eta, i).F[0]; continue; }
      if (!u) continue; const f = eta + (x.slope ? za[i] * u[0] + u[1] : u[0]); outs[0][i] = st === 'fitted' || st === 'eta' ? f : st === 'mu' ? lf(f)[0] : st === 'rstandard' && !e.sample[i] ? NaN : (y[i] - f) / (st === 'rstandard' ? x.sigma : 1); }
    const lab = { xb: 'Linear prediction, fixed portion', stdp: 'S.E. of the linear prediction, fixed portion', fitted: 'Fitted values: xb + Zu', residuals: 'Residuals', rstandard: 'Standardized residuals', mu: fx ? 'Predicted mean, fixed portion only' : mar ? 'Marginal predicted mean' : 'Predicted mean', eta: fx ? 'Linear prediction, fixed portion' : 'Linear prediction' }[st], notes = [];
    if (!sts.length && !rsN) notes.push('(option ' + st + ' assumed)'); if (!x.lin && !fx) { if (st === 'reffects') notes.push('(calculating posterior means of random effects)'); else if (/^(mu|eta)$/.test(st) && !mar) notes.push('(predictions based on fixed effects and posterior means of random effects)'); if (st === 'reffects' || /^(mu|eta)$/.test(st)) notes.push('(using ' + x.M + ' quadrature point' + (x.M > 1 ? 's' : '') + ')'); }
    const put = (nm, a, l) => { this.addDerivedCol(nm, { k: 'n', a }, l, 'gen'); if (this.cqSetType) this.cqSetType(nm, typ); let miss = 0; for (let i = 0; i < N; i++) if ((!mem || mem[i]) && !Number.isFinite(a[i])) miss++; if (miss) notes.push('(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)'); };
    toks.forEach((nm, j) => put(nm, outs[j], st === 'reffects' ? (x.lin ? 'BLUP r.e. for ' + x.id + ': ' + x.terms[j] : 'EB means for ' + x.terms[j] + '[' + x.id + ']') : lab)); if (rsN) rsN.forEach((nm, j) => put(nm, ses[j], 'S.E. of EB means for ' + x.terms[j] + '[' + x.id + ']')); this.clearMemo();
    let rl = ''; try { rl = this.crMePred(e, { st, fx, mar, noOff, names: toks, ses: rsN, cond: ifs && !/e\(\s*sample/i.test(ifs) ? this.xlRif(ifs) || null : '' }); } catch (er) { rl = ''; }
    return this.ceDone(s, notes.join('\n'), rl || '# Stata: ' + s + '   (no one-line equivalent in R is written here)', 'predict ' + toks.join(' '));
  }

  // ---------- e() ----------
  meEres(e) {
    const x = e.me, o = {}, K = e.cols.length, kf = e.cols.filter(c => c.parts).length, p = Number.isFinite(e.chi2) ? this._E.pChi2(e.chi2, e.chi2df) : NaN, pc = x.edge ? NaN : x.kr === 1 ? (x.chi2c > 0 ? this._E.pChi2(x.chi2c, 1) / 2 : 1) : this._E.pChi2(x.chi2c, x.kr);
    return x.lin ? { rank: e.rank, k_f: kf, k_r: x.kr + 1, k: K, k_rs: x.slope ? 3 : 2, k_rc: x.cov === 'unstructured' ? 1 : 0, k_res: 0, converged: 1, rc: 0, ll: e.ll, ll_c: e.ll_c, df_c: x.kr, chi2_c: x.chi2c, p_c: pc, N: e.N, nrgroups: 1, p, chi2: e.chi2, df_m: e.chi2df } : { rank: e.rank, N: e.N, ic: x.ic, k: K, k_eq: 2, k_dv: 1, converged: x.nt ? 0 : 1, rc: x.nt ? 430 : 0, ll: e.ll, k_eq_model: 1, k_f: kf, k_r: 1, k_rs: 1, k_rc: 0, ll_c: e.ll_c, df_c: x.edge ? 0 : 1, chi2_c: x.chi2c, p_c: pc, df_m: e.chi2df, chi2: e.chi2, p, N_groups: 1 };
  }
  meEmac(e, line) {
    const x = e.me, cnt = e.family === 'poisson', o = { cmdline: line, cmd: x.lin ? 'mixed' : 'meglm' }; if (x.lin) return { ...o, predict: 'mixed_p', marginsok: 'XB default', marginsnotok: 'STDP Fitted Residuals RSTAndard REFfects SCores', estat_cmd: 'mixed_estat', method: x.reml ? 'REML' : 'ML', opt: 'lf', optmetric: 'matsqrt', vartypes: { identity: 'Identity', independent: 'Independent', unstructured: 'Unstructured' }[x.cov], revars: x.terms.join(' '), ivars: x.id, chi2type: 'Wald', vce: 'oim', title: e.title, depvar: e.depvar, properties: 'b V' };
    return { ...o, cmd2: e.cmd, predict: 'meglm_p', estat_cmd: 'meglm_estat', marginsok: 'default Mu Eta', marginsnotok: 'STDP Pearson Deviance Anscombe Density Distribution REffects SCores', family: cnt ? 'poisson' : 'bernoulli', link: cnt ? 'log' : 'logit', model: cnt ? 'Poisson' : 'logistic', intmethod: x.im, ivars: x.id, offset: e.offName, chi2type: 'Wald', vce: 'oim', title: e.title, depvar: e.depvar, properties: 'b V' };
  }

  // ---------- the R code ----------
  // m: the lmer fit (mixed) or the fitted list of crQuad, whose posterior means are left in M in units of the random intercept's sd
  crMeIcc(e, lvl) {
    const x = e.me, h = 'qnorm(' + this.crNum(0.5 + lvl / 200) + ')'; if (!x.lin) return 'q <- m$coefficients[["lnsig2u"]]; r <- plogis(q - log(pi^2 / 3)); a <- sqrt(m$V["lnsig2u", "lnsig2u"]); c(ICC = r, SE = r * (1 - r) * a, lower = plogis(qlogis(r) - ' + h + ' * a), upper = plogis(qlogis(r) + ' + h + ' * a))   # the residual of a logistic model has variance pi^2 / 3';
    if (!x.C || !(x.v.cons > 0)) return x.slope ? this.crMeV(e) + '; c(ICC = v0 / (v0 + sigma(m)^2))' : 'v <- as.data.frame(lme4::VarCorr(m)); c(ICC = v$vcov[1] / sum(v$vcov))';
    const f = x.cov === 'unstructured' ? 'v <- exp(2 * q[c(1, 2, 4)]); k <- k0 / k1; a <- v[1] - 2 * k * tanh(q[3]) * exp(q[1] + q[2]) + k^2 * v[2]; log(a / v[3])' : '2 * (q[1] - q[length(q)])'; return 'f <- function(q) { ' + f + ' }; r <- f(q); J <- numDeriv::grad(f, q); a <- sqrt(drop(J %*% W %*% J)); c(ICC = plogis(r), SE = dlogis(r) * a, lower = plogis(r - ' + h + ' * a), upper = plogis(r + ' + h + ' * a))   # q and W: the log sds and their covariance, from the model above';
  }
  // the covariance matrix of the random effects, x in its own units
  crMeV(e) { const x = e.me, un = x.cov === 'unstructured'; return 'v <- as.matrix(Matrix::bdiag(lme4::VarCorr(m)))' + (x.slope ? '; ' + (un ? 'k <- matrix(c(1, 0, -k0 / k1, 1 / k1), 2)' : 'k <- diag(c(1, 1 / k1))') + '; v <- k %*% v %*% t(k)' : '') + '; v0 <- v[1, 1]'; }
  crMeCov(e, cr) { const x = e.me, n = 'c(' + x.terms.map(t => JSON.stringify(t)).join(', ') + ')'; if (!x.lin) return cr ? 'matrix(1, 1, 1, dimnames = list("_cons", "_cons"))' : 'matrix(exp(m$coefficients[["lnsig2u"]]), 1, 1, dimnames = list("_cons", "_cons"))'; return this.crMeV(e) + (x.slope ? '; v <- v[2:1, 2:1]' : '') + '; dimnames(v) <- list(' + n + ', ' + n + '); ' + (cr ? 'cov2cor(v)' : 'v'); }
  crMeSd(e, lvl, sd) { const x = e.me, h = 'qnorm(' + this.crNum(0.5 + lvl / 200) + ')', un = x.cov === 'unstructured', f = un ? 'v <- exp(2 * q[c(1, 2, 4)]); r <- tanh(q[3]) * exp(q[1] + q[2]); k <- k0 / k1; a <- v[1] - 2 * k * r + k^2 * v[2]; b <- v[2] / k1^2; c(log(b) / 2, log(a) / 2, ' + (sd ? 'atanh((r / k1 - k * v[2] / k1) / sqrt(a * b))' : '0') + ', q[4])' : x.slope ? 'c(q[2] - log(k1), q[1], q[3])' : 'q', n = 'c(' + [...x.terms.map(t => (sd ? 'sd(' : 'var(') + t + ')'), ...(un ? [(sd ? 'corr(' : 'cov(') + x.slope + ',_cons)'] : []), (sd ? 'sd' : 'var') + '(Residual)'].map(t => JSON.stringify(t)).join(', ') + ')'; if (un && !sd) return this.crAgain({ ...e, rc0: '' }, []);
    return 'f <- function(q) { ' + f + ' }; x <- f(q); J <- numDeriv::jacobian(f, q); s <- sqrt(diag(J %*% W %*% t(J))); a <- ' + h + ' * s; g <- list(' + Array.from({ length: x.kr + 1 }, (_, i) => (un && i === 2 ? 'tanh' : sd ? 'exp' : 'function(z) exp(2 * z)')).join(', ') + '); d <- ' + (un ? 'c(exp(x[1:2]), 1 - tanh(x[3])^2, exp(x[4]))' : sd ? 'exp(x)' : '2 * exp(2 * x)') + '\nr <- t(sapply(seq_along(x), function(i) c(est = g[[i]](x[i]), SE = d[i] * s[i], lower = g[[i]](x[i] - a[i]), upper = g[[i]](x[i] + a[i])))); rownames(r) <- ' + n + '; r'; }
  crMePred(e, o) {
    const x = e.me, q = v => 'df$' + this.cdRq(v), nm = q(o.names[0]), L = [], id = this.cdRq(x.id), cut = o.cond === null ? null : o.cond ? o.names.concat(o.ses || []).map(v => q(v) + '[!(with(df, ' + o.cond + ') %in% TRUE)] <- NA').join('; ') : ''; if (cut === null) return '';
    const X = () => 'F_ <- model.frame(~ ' + e.rx.f + ', df, na.action = na.pass); X_ <- model.matrix(~ ' + e.rx.f + ', F_); b <- ' + (x.lin ? 'lme4::fixef(m)' : 'm$coefficients') + '; k_ <- intersect(names(b), colnames(X_)); X_ <- X_[, k_, drop = FALSE]; x <- drop(X_ %*% b[k_])' + (e.rx.off && !o.noOff ? ' + with(df, ' + e.rx.off + ')' : '');
    // the predicted random effects of each row's group
    const U = x.lin ? 'u <- as.matrix(lme4::ranef(m, condVar = FALSE)' + '[["' + x.id + '"]])' + (x.slope ? '; u <- cbind(u[, 2] / k1, u[, 1]' + (x.cov === 'unstructured' ? ' - k0 / k1 * u[, 2]' : '') + ')' : '') + '; u <- u[match(as.character(df$' + id + '), rownames(u)), , drop = FALSE]' : 'i <- as.character(df$' + id + '); u <- cbind(m$u[i])' + (o.ses ? '; v <- m$s[i]' : '');
    const F = e.link === 'logit' ? 'plogis' : 'exp';
    if (o.st === 'reffects') { L.push(U, 'k <- rownames(df) %in% rownames(model.frame(' + (x.lin ? 'm' : 'm0') + '))', ...o.names.map((v, j) => q(v) + ' <- ifelse(k, u[, ' + (j + 1) + '], NA)'), ...(o.ses || []).map(v => q(v) + ' <- ifelse(k, v, NA)')); if (cut) L.push(cut); return L.join('\n'); }
    L.push(X()); const xb = 'x', full = x.slope ? 'x + df$' + this.cdRq(x.slope) + ' * u[, 1] + u[, 2]' : 'x + u[, 1]'; let v = '';
    if (o.st === 'xb' || o.st === 'eta' && (o.fx || o.mar)) v = xb; else if (o.st === 'stdp') v = 'sqrt(rowSums((X_ %*% ' + (x.lin ? 'as.matrix(vcov(m))' : 'm$V') + '[k_, k_]) * X_))'; else if (o.st === 'mu' && o.fx) v = F + '(x)'; else if (o.st === 'mu' && o.mar && x.edge) v = F + '(x)'; else if (o.st === 'mu' && o.mar) { L.push(this.crRxH({ xl: { M: x.M } })); v = 'drop(' + F + '(outer(x, exp(m$coefficients[["lnsig2u"]] / 2) * h$values, "+")) %*% h$vectors[1, ]^2)'; }
    else { L.push(U); v = o.st === 'mu' ? F + '(' + full + ')' : o.st === 'residuals' ? 'df$' + this.cdRq(e.depvar) + ' - (' + full + ')' : o.st === 'rstandard' ? '(df$' + this.cdRq(e.depvar) + ' - (' + full + ')) / sigma(m)' : full; }
    L.push(nm + ' <- ' + v); if (o.st === 'rstandard') L.push(nm + '[!(rownames(df) %in% rownames(model.frame(m)))] <- NA'); if (cut) L.push(cut); return L.join('\n');
  }
  // GM26 console mixed models end
