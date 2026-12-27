  // GM26 console panel limited begin
  // build .155: panel models of binary and count outcomes — xtlogit, clogit, xtprobit, xtpoisson, and the population-averaged
  // models, xtgee ([XT] xtlogit, xtprobit, xtpoisson, xtgee; [R] clogit, Methods and formulas). Each fit is an ordinary last
  // model (e(), src/console-post.js); what is special to it is in e.xl: the panels, the numbers under the table, the prediction
  // statistics (e.mg, which margins reads too). Called from ceRun (src/console-post.js).
  xlRun(s, w0) {
    if (!this._raw) return false;
    if (/^(xtlogit|xtprobit|xtpois(son)?|xtgee|clogit)$/.test(w0)) return this.xlModel(s, w0 === 'xtpois' ? 'xtpoisson' : w0);
    if (w0 !== 'predict' && w0 !== 'estat') return false;
    const e = this._ceLast && this._ceLast.kind === 'ce' ? this._ceE : null; if (!e || !e.xl) return false;
    if (w0 === 'predict') return this.xlPredict(s, e);
    if (/^estat\s+wcor(r(e(l(a(t(i(on?)?)?)?)?)?)?)?\b/i.test(s)) return this.xlWcorr(s, e);
    if (/^estat\s+ic\b/i.test(s) && e.model === 'pa') return this.ceFail('estat ic is not appropriate after a population-averaged model: it has no likelihood (GEE). Nothing was run.');
    return false;
  }
  // build .155: the options of each model as its entry of the manual abbreviates them
  xlNames(sp, cmd, md) {
    const mx = ' DIFficult TECHnique() ITERate() TRace GRADient showstep HESSian SHOWTOLerance TOLerance() LTOLerance() NRTOLerance() NONRTOLerance from() log nolog', L = ' vce() Robust CLuster() Level()' + (/^(xtlogit|clogit)$/.test(cmd) ? ' or' : cmd === 'xtpoisson' ? ' IRr eform' : '') + ' NOCNSReport CONStraints() COLlinear', cnt = cmd === 'xtpoisson' ? ' EXPosure()' : '';
    if (cmd === 'clogit') return this.ceOptNames(sp, 'GRoup() STRATa() OFFset() NONEst' + L + mx);
    if (md === 'pa') return this.ceOptNames(sp, (cmd === 'xtgee' ? 'Family() LInk() EXPosure() rgf' : 'pa' + cnt + (cmd === 'xtreg' ? ' rgf' : '')) + ' NOCONStant OFFset() Corr() force vce() Robust CLuster() Level() nmp Scale() EForm NODISplay ITERate() TOLerance() TRace log nolog' + (cmd === 'xtlogit' ? ' or' : cmd === 'xtpoisson' ? ' IRr' : ''));
    if (md === 'fe') return this.ceOptNames(sp, 'fe OFFset()' + cnt + L + ' NODISplay' + mx);
    return this.ceOptNames(sp, 're NOCONStant OFFset() lrmodel asis INTMethod() INTPoints() NODISplay' + cnt + (cmd === 'xtpoisson' ? ' normal' : '') + L + mx);
  }
  xlModel(s, cmd) {
    const sp = this.ceSpecOf(s.replace(/^(\w+),/, '$1 ,'));
    if (!sp.toks.length) { if (sp.ifs || sp.inm || sp.wv) throw new Error('varlist required'); return this.xlReplay(s, sp, cmd); }
    this.ceNoText(sp.toks[0], cmd); this.ceFvCheck(sp.toks.slice(1), sp.ifs);
    if (cmd === 'clogit') { this.xlNames(sp, cmd); return this.xlFe(s, sp, cmd); }
    if (cmd === 'xtgee') return this.xlPa(s, 'gee');
    const on = k => sp.OL.some(o => o.k === k), md = ['re', 'fe', 'pa', 'be', 'mle'].filter(on); if (md.length > 1) throw new Error('only one of re, fe, and pa may be specified');
    if (md[0] === 'be' || md[0] === 'mle') throw new Error('option ' + md[0] + ' not allowed\n(' + cmd + ' has re, the default' + (cmd === 'xtprobit' ? '' : ', fe') + ' and pa)');
    if (cmd === 'xtprobit' && md[0] === 'fe') throw new Error('option fe not allowed\n(there is no conditional fixed-effects probit: use  xtlogit …, fe)');
    if (md[0] === 'pa') return this.xlPa(s, { xtlogit: 'logit', xtprobit: 'probit', xtpoisson: 'poisson' }[cmd]);
    this.xlNames(sp, cmd, md[0]); return md[0] === 'fe' ? this.xlFe(s, sp, cmd) : this.xlRe(s, sp, cmd);
  }
  // the command alone shows the last results again, with other display options. build .155: or, irr and eform are display options: the
  // command alone shows the coefficients unless they are typed again, as logit does
  xlReplay(s, sp, cmd) {
    const e = this._ceLast && this._ceLast.kind === 'ce' ? this._ceE : null; if (!e || !e.xl || (e.cmd2 || e.cmd) !== cmd && e.cmd !== cmd) throw new Error('last estimates not found\n(run the model first, for example  ' + cmd + ' y x1 x2' + (cmd === 'clogit' ? ', group(id)' : '') + ')');
    const bad = sp.OL.find(o => !(this.xlEfOpt(e, o.k) || /^(level|leve|lev|le|l|nolog|re|fe|pa)$/.test(o.k))); if (bad) throw new Error('option ' + bad.k + (bad.v === true ? '' : '()') + ' is not available when ' + cmd + ' shows its results again');
    this.ceLevelOf(sp); return this.ceDone(s, this.xlShow({ ...e, eform: '' }, sp.OL).join('\n'), e.rcode, e.title);
  }
  // or, irr, eform: which of them the model has
  xlEfOpt(e, k) { return k === 'eform' && (e.model === 'pa' || e.link === 'log') || k === 'or' && e.link === 'logit' && e.cmd2 !== 'xtgee' || k === 'irr' && e.link === 'log' && e.family === 'poisson'; }

  // ---------- numerics ----------
  // the normal lower tail as a ratio: P(Z < -a) / exp(-a²/2), a ≥ 0 (Hart 1968, 15 digits; a continued fraction past 7)
  xlTail(a) {
    if (a < 7.07106781186547) return ((((((3.52624965998911e-02 * a + 0.700383064443688) * a + 6.37396220353165) * a + 33.912866078383) * a + 112.079291497871) * a + 221.213596169931) * a + 220.206867912376) / (((((((8.83883476483184e-02 * a + 1.75566716318264) * a + 16.064177579207) * a + 86.7807322029461) * a + 296.564248779674) * a + 637.333633378831) * a + 793.826512519948) * a + 440.413735824752);
    let b = a + 0.65; for (let k = 12; k > 0; k--) b = a + k / b; return 1 / (b * 2.5066282746310002);
  }
  // ln f(y | z) of one observation and its first two derivatives in z, into o[0], o[1], o[2] (poisson without ln y!)
  xlObs(fam, y, z, o) {
    if (fam === 'logit') { const p = 1 / (1 + Math.exp(-z)); o[0] = y ? (z < -700 ? z : -Math.log1p(Math.exp(-z))) : (z > 700 ? -z : -Math.log1p(Math.exp(z))); o[1] = y - p; o[2] = -p * (1 - p); return; }
    if (fam === 'poisson') { const m = Math.exp(z); o[0] = y * z - m; o[1] = y - m; o[2] = -m; return; }
    const q = y ? 1 : -1, t = q * z; let r; if (t < 0) { const m = this.xlTail(-t); o[0] = -0.5 * t * t + Math.log(m); r = 0.3989422804014327 / m; } else { const e = Math.exp(-0.5 * t * t), p = 1 - e * this.xlTail(t); o[0] = Math.log(p); r = 0.3989422804014327 * e / p; }
    o[1] = q * r; o[2] = -r * (r + t);
  }
  // the points and weights of Gauss–Hermite quadrature with M points (Newton's method on the orthonormal polynomials)
  xlHermite(M) {
    const c = this._xlGh || (this._xlGh = {}); if (c[M]) return c[M]; const x = new Float64Array(M), lw = new Float64Array(M), xs = []; let z = 0;
    for (let i = 0; i < (M + 1) >> 1; i++) { z = i === 0 ? Math.sqrt(2 * M + 1) - 1.85575 * Math.pow(2 * M + 1, -0.16667) : i === 1 ? z - 1.14 * Math.pow(M, 0.426) / z : i === 2 ? 1.86 * z - 0.86 * xs[0] : i === 3 ? 1.91 * z - 0.91 * xs[1] : 2 * z - xs[i - 2];
      let ld = 0; for (let it = 0; it < 200; it++) { let p1 = 0.7511255444649425, p2 = 0, sc = 0; for (let j = 0; j < M; j++) { const p3 = p2; p2 = p1; p1 = z * Math.sqrt(2 / (j + 1)) * p2 - Math.sqrt(j / (j + 1)) * p3; if (Math.abs(p1) > 1e100) { p1 /= 1e100; p2 /= 1e100; sc += Math.log(1e100); } }
        const pp = Math.sqrt(2 * M) * p2, z1 = z; z = z1 - p1 / pp; ld = Math.log(Math.abs(pp)) + sc; if (Math.abs(z - z1) <= 3e-15 * (1 + Math.abs(z))) break; }
      xs[i] = z; x[i] = z; x[M - 1 - i] = -z; lw[i] = lw[M - 1 - i] = Math.LN2 - 2 * ld; }
    return (c[M] = { x, lw });
  }
  // the estimation rows in the order of the panels (and of time, when tv is given), as flat arrays: { n, k, G, st (where each panel
  // starts), T, X, y, off, ord }
  xlPack(D, id, offR, fam, tv) {
    const g = this.xtGroups(id, D.rows), n = D.rows.length, k = D.est.length, ord = D.rows.map((_, r) => r).sort((a, b) => g.gi[a] - g.gi[b] || (tv ? tv[D.rows[a]] - tv[D.rows[b]] : 0) || a - b), st = new Int32Array(g.G + 1), X = new Float64Array(n * k), y = new Float64Array(n), off = offR ? new Float64Array(n) : null;
    g.T.forEach((t, j) => { st[j + 1] = st[j] + t; }); ord.forEach((r, q) => { const x = D.X[r]; for (let j = 0; j < k; j++) X[q * k + j] = x[j]; y[q] = D.y[r]; if (off) off[q] = offR[r]; });
    return { n, k, G: g.G, st, T: g.T, X, y, off, ord, code: g.code, fam, me: this };
  }
  xlEta(P, th) { const { n, k, X, off } = P, e = new Float64Array(n); for (let i = 0; i < n; i++) { let t = off ? off[i] : 0; for (let j = 0, q = i * k; j < k; j++) t += X[q + j] * th[j]; e[i] = t; } return e; }

  // Newton's method to full convergence. Where an indicator separates the outcomes its coefficient grows without end while the log
  // likelihood gains next to nothing: the iterate is then the first one that meets Stata's own rules ([R] Maximize: a gradient scaled
  // by the inverse Hessian below 1e-5, and the log likelihood or the coefficients changing by less than 1e-7 and 1e-6), as Stata
  // reports it — a large coefficient with a huge standard error. edge(θ): the variance at its limit, 0
  xlNewton(f, th0, edge, O) {
    let th = Float64Array.from(th0), cur = f(th, true), first = null, left = 9, dll = Infinity, db = Infinity; const K = th.length, no = () => { throw new Error('convergence not achieved'); }; if (!Number.isFinite(cur.ll)) no();
    for (let it = 0; it < 200; it++) {
      const iv = this.ceInvsym(cur.H.map(r => Array.from(r, v => -v))), step = new Float64Array(K); let dec = 0; for (let a = 0; a < K; a++) { let t = 0; for (let c = 0; c < K; c++) t += iv.inv[a][c] * cur.g[c]; step[a] = iv.on[a] ? t : 1e-3 * Math.sign(cur.g[a] || 0); dec += step[a] * cur.g[a]; }
      if (!first && iv.rank === K && dec >= 0 && dec < 1e-5 && (dll < 1e-7 || db < 1e-6 || it === 0)) first = { th, ...cur, it }; if (first && !left--) return { ...first, conv: true, sep: true };
      let lam = 1, nx = null, t2 = null; for (let h = 0; h < 50; h++, lam /= 2) { t2 = th.map((v, j) => v + lam * step[j]); const q = f(t2, true); if (Number.isFinite(q.ll) && q.ll >= cur.ll - 1e-12 * (1 + Math.abs(cur.ll))) { nx = q; break; } }
      if (!nx) { if (first) return { ...first, conv: true }; if (Math.max(...Array.from(cur.g, Math.abs)) < 1e-6 * (1 + Math.abs(cur.ll))) return { th, ...cur, conv: true, it }; no(); }
      const big = Math.max(0, ...step.map((d, j) => Math.abs(lam * d) / (1 + Math.abs(t2[j])))), gain = nx.ll - cur.ll; dll = Math.abs(gain) / (1 + Math.abs(cur.ll)); db = big; if (O && O.on) { const d0 = O.back(step), b0 = O.back(t2); db = Math.max(0, ...Array.from(d0, (d, j) => Math.abs(lam * d) / (1 + Math.abs(b0[j])))); } th = t2; cur = nx;
      if (big < 1e-11 || gain >= 0 && gain < 1e-15 * (1 + Math.abs(cur.ll)) && big < 1e-7 || edge && dll < 1e-9 && edge(th)) return { th, ...cur, conv: true, it };
    }
    if (first) return { ...first, conv: true, sep: true }; return no();
  }
  // build .156: Stata's own road to the maximum, for the models with random effects and the conditional ones. A Newton step; if the log
  // likelihood rises, longer ones (1.125, 1.375, 1.875 … times the step) as long as each does better than the one before; if it does
  // not, halves (13 at most: the last one is then taken, as small as it is). It ends when g'(-H)⁻¹g < 1e-5 and either the log likelihood changes by less than 1e-7 or no coefficient by more than
  // 1e-6 (relative differences). f(θ, Hessian?, move the points?) gives ll, g and H. The points move, at every evaluation of adaptive
  // quadrature points, until the log likelihood changes by less than 1e-6 of itself from one iteration to the next. Where the log
  // likelihood is not concave (Stata's log says so) the step is Newton's along the eigenvectors of -H with positive eigenvalues, and
  // along the others steepest ascent, as far as g'step is 0.0025 of the log likelihood. edge(θ): a variance at its limit, 0. null:
  // there, or without convergence; the caller then maximizes in its own way
  xlMax(f, th0, O, edge) {
    const K = th0.length, dot = (a, b) => { let t = 0; for (let j = 0; j < K; j++) t += a[j] * b[j]; return t; }, inv = H => { const v = this.ceInvsym(H.map(r => Array.from(r, x => -x))); return v.rank === K ? v.inv : null; }, stp = (iv, g) => Float64Array.from(iv, r => dot(r, g)), bk = v => O && O.on ? O.back(v) : v;
    const hyb = c => {
      // in the coefficients themselves, not in the orthogonal columns of xtOrth: eigenvectors depend on the scale
      const on = O && O.on, R = on ? Array.from({ length: K }, (_, j) => O.to(Float64Array.from({ length: K }, (_2, i) => i === j ? 1 : 0))) : null, g = on ? Float64Array.from(R, r => dot(r, c.g)) : c.g;
      const A = on ? R.map(p => { const q = Float64Array.from(c.H, h => -dot(h, p)); return Float64Array.from(R, r => dot(r, q)); }) : c.H.map(h => Float64Array.from(h, v => -v)), E = this.xlEig(A), top = Math.max(...E.l), st = new Float64Array(K), up = new Float64Array(K); let gg = 0;
      E.l.forEach((l, m) => { const v = E.V.map(r => r[m]), q = dot(v, g); if (l > 0 && l > 1e-14 * top) for (let j = 0; j < K; j++) st[j] += q / l * v[j]; else { gg += q * q; for (let j = 0; j < K; j++) up[j] += q * v[j]; } });
      if (gg > 0) for (let j = 0; j < K; j++) st[j] += 0.0025 * Math.abs(c.ll) / gg * up[j]; return st.every(Number.isFinite) ? on ? O.to(st) : st : null; };
    let th = Float64Array.from(th0), ad = true, bad = 0, cur = f(th, true, ad); if (!Number.isFinite(cur.ll)) return null; let iv = inv(cur.H); if (iv && dot(stp(iv, cur.g), cur.g) < 1e-20) return { th, ...cur, conv: true, it: 0 };
    for (let it = 1; it <= 300; it++) {
      const st = iv ? stp(iv, cur.g) : hyb(cur); if (!st) return null; const at = l => th.map((v, j) => v + l * st[j]), ev = l => f(at(l), false, ad).ll; let l = 1, ll = ev(1);
      if (ll > cur.ll) for (let d = 0.125; d < 1e6; d *= 2) { const q = ev(l + d); if (!(q > ll)) break; l += d; ll = q; }
      else for (let h = 0; !(ll > cur.ll) && h < 13; h++) { l /= 2; ll = ev(l); }
      const p = cur.ll, b0 = bk(th), db = bk(st); th = at(l); cur = f(th, true, ad); if (!Number.isFinite(cur.ll) || edge && edge(th)) return null; iv = inv(cur.H); const was = ad, none = !(ll > p); bad = none ? bad + 1 : 0; if (bad > 4) return null;   // five steps in a row that led nowhere: the points and the coefficients chase each other
      if (Math.abs(cur.ll - p) < 1e-6 * Math.abs(p)) ad = false; if (!iv) continue;
      let tol = 0; for (let j = 0; j < K; j++) tol = Math.max(tol, Math.abs(l * db[j]) / (1 + Math.abs(b0[j]))); const nr = dot(stp(iv, cur.g), cur.g);
      if ((Math.abs(cur.ll - p) < 1e-7 * (1 + Math.abs(p)) || tol < 1e-6) && nr < 1e-5) return { th, ...cur, conv: true, it }; if (none && !was) return null;   // no step helps although the points stay
    }
    return null;
  }
  // the eigenvalues l and, in the columns of V, the eigenvectors of a symmetric matrix (Jacobi's rotations)
  xlEig(A) {
    const n = A.length, M = A.map(r => Float64Array.from(r)), V = M.map((_, i) => Float64Array.from({ length: n }, (_2, j) => i === j ? 1 : 0));
    for (let s = 0; s < 100; s++) { let off = 0, all = 0; for (let p = 0; p < n; p++) for (let q = 0; q < n; q++) { all += M[p][q] ** 2; if (p !== q) off += M[p][q] ** 2; } if (!(off > 1e-30 * all)) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) { if (!M[p][q]) continue; const h = (M[q][q] - M[p][p]) / (2 * M[p][q]), t = (h < 0 ? -1 : 1) / (Math.abs(h) + Math.sqrt(h * h + 1)), c = 1 / Math.sqrt(t * t + 1), u = t * c;
        for (let k = 0; k < n; k++) { const a = M[k][p], b = M[k][q]; M[k][p] = c * a - u * b; M[k][q] = u * a + c * b; }
        for (let k = 0; k < n; k++) { const a = M[p][k], b = M[q][k]; M[p][k] = c * a - u * b; M[q][k] = u * a + c * b; const x = V[k][p], y = V[k][q]; V[k][p] = c * x - u * y; V[k][q] = u * x + c * y; } } }
    return { l: M.map((r, i) => r[i]), V };
  }
  // the pooled fit of the same family: logit, probit or poisson (also where an indicator separates the outcomes)
  xlPool(D, fam, offR, O) {
    if (!D.est.length) return { b: new Float64Array(0), ll: this.xlLl0(fam, D.y, offR) }; const gf = fam === 'poisson' ? 'poisson' : 'binomial', f = this.ceGlmF(D, gf, fam === 'poisson' ? 'log' : fam, null, null, offR, false, 0), th = new Float64Array(D.est.length), c = D.est.findIndex(j => !D.cols[j].parts || !D.cols[j].parts.length); let m = 0, w = 0; D.y.forEach((v, i) => { m += v; w += offR && fam === 'poisson' ? Math.exp(offR[i]) : 1; }); if (c >= 0) th[c] = fam === 'poisson' ? Math.log(m / w) : fam === 'probit' ? this.ceQnorm(m / w) : Math.log(m / (w - m));
    const r = this.xlNewton(f, O ? O.to(th) : th, null, O); return { b: r.th, ll: r.ll };   // O: D.X holds the orthogonal columns of xtOrth (src/console-xt.js), and so do the coefficients returned
  }

  // the log likelihood of a model with a normal random effect, by adaptive (mvaghermite) or nonadaptive (ghermite) Gauss–Hermite
  // quadrature with M points, with its gradient and Hessian: θ = the coefficients and ln σ²_u. adapt: the points of every panel
  // are first moved to the mean and the standard deviation of its random effect given its outcomes (Naylor and Smith 1982)
  // exact, build .156: M equally spaced points over the whole range where the panel's integrand counts (it has one peak): the integral
  // itself, for panel effects so large that a few points cannot follow it
  xlQuadF(P, M, plain, exact) {
    const { k, G, st, X, y, fam, me } = P, K = k + 1, Q = exact ? { x: new Float64Array(M), lw: new Float64Array(M) } : this.xlHermite(M), S2 = Math.SQRT2, C0 = 0.5 * Math.log(2 * Math.PI), mu = new Float64Array(G), sd = new Float64Array(G).fill(1), lp = new Float64Array(M), tau = new Float64Array(M), Gm = Array.from({ length: M }, () => new Float64Array(K)), hm = new Float64Array(M), mean = new Float64Array(K), o = [0, 0, 0], lgt = fam === 'logit', aw = Q.lw.map((v, m) => v + Q.x[m] * Q.x[m]);
    const gw = P.gw, lim = Math.max(6e7, 600 * P.n * M); let cst = 0; if (fam === 'poisson') for (let q = 0; q < G; q++) for (let i = st[q]; i < st[q + 1]; i++) cst -= (gw ? gw[q] : 1) * me.ceLgam(y[i] + 1);   // lim: points that never settle (a few seconds of them) end the search
    const f = (th, wantH, adapt, wantS) => {
      const ls = th[k], s2 = Math.exp(ls), sg = Math.sqrt(s2), g = new Float64Array(K), H = wantH ? Array.from({ length: K }, () => new Float64Array(K)) : null, eta = me.xlEta(P, th), S = wantS ? [] : null, i2 = 0.5 / s2; let LL = cst; if (adapt && !exact && f.work > lim) return { ll: NaN, g, H, S };
      for (let q = 0; q < G; q++) {
        const a = st[q], b = st[q + 1]; let mx = -Infinity;
        if (exact) { // the peak, where the slope changes its sign, and on both sides the place where the integrand is e^-32 of it
          const at = t => { let l = -t * t * i2, d = -2 * t * i2; for (let i = a; i < b; i++) { me.xlObs(fam, y[i], eta[i] + t, o); l += o[0]; d += o[1]; } o[0] = l; o[1] = d; return o; }; let lo = -1, hi = 1; while (at(lo)[1] < 0 && lo > -1e6) lo *= 2; while (at(hi)[1] > 0 && hi < 1e6) hi *= 2;
          for (let i = 0; i < 40; i++) { const c = (lo + hi) / 2; if (at(c)[1] > 0) lo = c; else hi = c; } const c = (lo + hi) / 2, top = at(c)[0], side = s => { let u = 0, v = 1; while (at(c + s * v)[0] > top - 32 && v < 1e7) { u = v; v *= 2; } for (let i = 0; i < 12; i++) { const z = (u + v) / 2; if (at(c + s * z)[0] > top - 32) u = z; else v = z; } return c + s * v; };
          const l1 = side(-1), h = (side(1) - l1) / (M - 1); for (let m = 0; m < M; m++) tau[m] = l1 + m * h; sd[q] = h / S2; }
        else if (plain) for (let m = 0; m < M; m++) tau[m] = S2 * sg * Q.x[m];
        else { let m2 = NaN, d2 = NaN; if (adapt) for (let it = 0; it < 200; it++) { let s0 = 0, s1 = 0, sq = 0; mx = -Infinity; f.work += (b - a) * M;
            for (let m = 0; m < M; m++) { const t = tau[m] = S2 * sd[q] * Q.x[m] + mu[q]; let l = aw[m] - t * t * i2; if (lgt) for (let i = a; i < b; i++) { const z = eta[i] + t; l -= Math.log1p(Math.exp(y[i] ? -z : z)); } else for (let i = a; i < b; i++) { me.xlObs(fam, y[i], eta[i] + t, o); l += o[0]; } lp[m] = l; if (l > mx) mx = l; }
            for (let m = 0; m < M; m++) { const p = Math.exp(lp[m] - mx); s0 += p; s1 += p * tau[m]; sq += p * tau[m] * tau[m]; }
            const nm = s1 / s0; let ns = Math.sqrt(Math.max(0, sq / s0 - nm * nm)); if (!Number.isFinite(nm) || !Number.isFinite(ns)) break;
            // many or large counts make a panel's integrand far narrower than the distance between the points: all the weight is then on one of them. That is no spread of 0: the points close in on it step by step
            if (ns < 1e-5 * sd[q]) ns = sd[q] / 8; const dm = Math.abs(nm - mu[q]), ds = Math.abs(ns - sd[q]);
            // with a very large panel effect the points can go back and forth between two places for ever: the rounds left are then even or odd, and need not be made
            const two = it > 8 && it < 190 && Math.abs(nm - m2) < 1e-12 * (1 + Math.abs(nm)) && Math.abs(ns - d2) < 1e-12 * (1 + ns); m2 = mu[q]; d2 = sd[q]; mu[q] = nm; sd[q] = ns; if (dm < 1e-8 * (1 + Math.abs(nm)) && ds < 1e-8 * (1 + ns)) break; if (two) it = 199 - (199 - it) % 2; }
          for (let m = 0; m < M; m++) tau[m] = S2 * sd[q] * Q.x[m] + mu[q]; }
        mx = -Infinity;
        for (let m = 0; m < M; m++) { const t = tau[m], gm = Gm[m]; let l = plain ? Q.lw[m] : aw[m] - t * t * i2, ss = 0; gm.fill(0);
          for (let i = a; i < b; i++) { me.xlObs(fam, y[i], eta[i] + t, o); l += o[0]; const s = o[1]; ss += s; for (let j = 0, r = i * k; j < k; j++) gm[j] += s * X[r + j]; }
          gm[k] = plain ? ss * t / 2 : t * t * i2 - 0.5; hm[m] = ss; lp[m] = l; if (l > mx) mx = l; }
        let s0 = 0; for (let m = 0; m < M; m++) { lp[m] = Math.exp(lp[m] - mx); s0 += lp[m]; } for (let m = 0; m < M; m++) lp[m] /= s0;
        const w0 = gw ? gw[q] : 1; LL += w0 * (mx + Math.log(s0) + (plain ? -0.5723649429247001 : Math.log(S2 * sd[q]) - C0 - 0.5 * ls));
        mean.fill(0); for (let m = 0; m < M; m++) { const gm = Gm[m], p = lp[m]; for (let j = 0; j < K; j++) mean[j] += p * gm[j]; } for (let j = 0; j < K; j++) g[j] += w0 * mean[j]; if (S) S.push(Float64Array.from(mean, v => w0 * v));
        if (H) {
          for (let m = 0; m < M; m++) { const p = w0 * lp[m], gm = Gm[m]; for (let j = 0; j < K; j++) { const v = p * gm[j], h = H[j]; for (let l = 0; l <= j; l++) h[l] += v * gm[l]; } if (!plain) H[k][k] -= p * tau[m] * tau[m] * i2; else H[k][k] += p * hm[m] * tau[m] / 4; }
          for (let j = 0; j < K; j++) { const h = H[j]; for (let l = 0; l <= j; l++) h[l] -= w0 * mean[j] * mean[l]; }
          for (let i = a; i < b; i++) { let hb = 0, hs = 0, hh = 0; for (let m = 0; m < M; m++) { me.xlObs(fam, y[i], eta[i] + tau[m], o); const v = w0 * lp[m] * o[2]; hb += v; if (plain) { hs += v * tau[m] / 2; hh += v * tau[m] * tau[m] / 4; } }
            for (let j = 0, r = i * k; j < k; j++) { const v = hb * X[r + j], h = H[j]; for (let l = 0; l <= j; l++) h[l] += v * X[r + l]; if (plain) H[k][j] += hs * X[r + j]; } if (plain) H[k][k] += hh; }
        }
      }
      if (H) for (let j = 0; j < K; j++) for (let l = 0; l < j; l++) H[l][j] = H[j][l]; return { ll: LL, g, H, S };
    };
    // build .156: the log likelihood with the points moved to where θ wants them, and how far a Newton step would still go there (the
    // points are then put back). For a θ that is the maximum only of the likelihood with the points kept where they were
    f.work = 0; f.moved = th => { f.work = 0; const a = mu.slice(), b = sd.slice(), u = f(th, true, !plain), v = me.ceInvsym(u.H.map(r => Array.from(r, x => -x))); mu.set(a); sd.set(b); let d = 0; for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) d += u.g[i] * v.inv[i][j] * u.g[j]; return { ll: u.ll, dec: d }; };
    return f;
  }
  // the fit. build .156: from the pooled coefficients and sigma²_u = tau/(1 - tau), with tau = 0.1, 0.2 … 0.8 as long as the log
  // likelihood (nonadaptive points; ll0, the pooled one, at 0) grows, and then one back, the way Stata takes (xlMax). Where that finds no maximum: the best
  // share of variance rho among 0.1, 0.2 …, and Newton's method to full convergence with the points moved until they stay
  xlQuadFit(P, b0, M, plain, O, ll0) {
    // build .156: the maximum with the points kept in place is trusted only where moving them once more leaves it a maximum; the ordinary model moves by 0.002 at most, one whose panel effect is too large for its points by 0.1 or more
    const far = (f, r) => { if (plain || r.th[r.th.length - 1] < -10) return null; const u = f.moved(r.th), a = 1e-10 * Math.abs(r.ll); return Math.abs(u.ll - r.ll) > 0.01 + a || Math.abs(u.dec) > 0.005 + a ? u : null; }; let r1 = null;
    { const f = this.xlQuadF(P, M, plain), fg = this.xlQuadF(P, M, true), K = P.k + 1; let t = 0, top = ll0 === undefined ? -Infinity : ll0; for (let r = 1; r < 9; r++) { const u = fg([...b0, Math.log(r / (10 - r))], false).ll; t = r; if (!(u > top)) break; top = u; } t = Math.max(t - 1, 1);
      const r0 = this.xlMax((th, h, ad) => f(th, h, ad && !plain), Float64Array.from([...b0, Math.log(t / (10 - t))]), O, x => x[K - 1] < -14); if (r0) { r1 = { ...r0, S: () => f(r0.th, false, false, true).S }; r1.far = far(f, r1); } }
    // an outcome that never changes within a panel: the log likelihood rises with sigma_u for ever, and there is nothing to look for
    if (P.fam !== 'poisson') { let same = true; for (let q = 0; q < P.G && same; q++) for (let i = P.st[q] + 1; i < P.st[q + 1]; i++) if (P.y[i] !== P.y[P.st[q]]) { same = false; break; } if (same && P.n > P.G) { if (r1) return { ...r1, same: true }; throw new Error('convergence not achieved\n(the outcome never changes within a panel, so the panel effect has no finite estimate; the model without it has:  ' + P.fam + ' …, vce(cluster …))'); } }
    let err = null; if (!r1 || r1.far) try { const r2 = this.xlQuadOld(P, b0, M, plain, O); r2.far = far(r2.f, r2); if (!r1 || (r2.far ? r2.far.ll : r2.ll) > r1.far.ll) r1 = r2; } catch (er) { err = er; }
    // the integral itself: where the points are too few for the panel effect the reader is told, with the maximum of the integral
    if (r1 && !r1.far && !(r1.th[P.k] > 0.7)) return r1; const nq = s => Math.round(Math.min(600, Math.max(80, 40 * s))), f0 = r1 && this.xlQuadF(P, nq(Math.exp(r1.th[P.k] / 2)), false, true), u0 = r1 ? f0(r1.th, true) : null, g0 = u0 && this.ceInvsym(u0.H.map(r => Array.from(r, v => -v))).inv;
    // how far Newton's step would go on the integral, in standard errors: less than a fifth of one is no matter
    if (r1) { let d = 0; u0.g.forEach((a, i) => u0.g.forEach((b, j) => { d += a * g0[i][j] * b; })); if (Math.abs(d) < 0.04 && Math.abs(u0.ll - r1.ll) < 2) return r1; }
    const fx = this.xlQuadF(P, nq(1.6 * Math.exp((r1 ? r1.th[P.k] : 4) / 2)), false, true), lx = u0 ? u0.ll : NaN; let x = null; try { x = this.xlNewton((t, h) => fx(t, h), r1 ? r1.th : Float64Array.from([...b0, 2]), null, O); } catch (er) { x = null; }
    if (!r1) { if (!x) throw err; return { ...x, S: () => fx(x.th, false, false, true).S, own: x.th[P.k] > -8 }; } r1.few = { ll: x ? x.ll : lx, sg: x ? Math.exp(x.th[P.k] / 2) : NaN }; return r1;
  }
  xlQuadOld(P, b0, M, plain, O) {
    const v1 = P.fam === 'logit' ? Math.PI * Math.PI / 3 : 1, f0 = this.xlQuadF(P, M, true), f = this.xlQuadF(P, M, plain), K = P.k + 1; let best = null;
    for (let r = 1; r < 10; r++) { const s2 = v1 * r / (10 - r), u = f0([...b0, Math.log(s2)], false).ll; if (best && !(u > best.ll)) break; if (Number.isFinite(u)) best = { ll: u, ls: Math.log(s2) }; }
    let th = Float64Array.from([...b0, best ? best.ls : -3]), cur = f(th, true, true), last = -Infinity;
    if (!plain) for (let it = 0; it < 100; it++) {
      const iv = this.ceInvsym(cur.H.map(r => Array.from(r, v => -v))), step = new Float64Array(K); for (let a = 0; a < K; a++) { let t = 0; for (let c = 0; c < K; c++) t += iv.inv[a][c] * cur.g[c]; step[a] = iv.on[a] ? t : 0.5 * Math.sign(cur.g[a] || 0); }
      const big = Math.max(...step.map(Math.abs)); if (big > 5) for (let a = 0; a < K; a++) step[a] *= 5 / big;
      let lam = 1, nx = null; for (let h = 0; h < 30; h++, lam /= 2) { const t2 = th.map((v, j) => v + lam * step[j]), q = f(t2, true, true); if (Number.isFinite(q.ll) && q.ll >= cur.ll - 1e-7 * (1 + Math.abs(cur.ll))) { nx = q; th = t2; break; } }
      if (!nx) break; last = cur.ll; cur = nx; if (Math.abs(cur.ll - last) < 1e-6 * Math.abs(last) || th[K - 1] < -14) break;
    }
    const fz = (t, h) => f(t, h, false), edge = t => t[t.length - 1] < -14, best1 = t => { try { return this.xlNewton(fz, t, edge, O); } catch (er) { throw new Error('convergence not achieved\n(the panels may hold too little information for a random effect: try the pooled model with vce(cluster) or the population-averaged one, pa)'); } };
    // the points are moved once more to where the maximum was found, until that changes nothing: the result then does not depend on the start
    let r = best1(th); for (let it = 0; it < 12 && !plain && !edge(r.th) && !r.sep; it++) { f(r.th, false, true); const q = best1(r.th), d = Math.max(...q.th.map((v, j) => Math.abs(v - r.th[j]) / (1 + Math.abs(r.th[j])))); r = q; if (d < 1e-9) break; }
    return { th: r.th, ll: r.ll, H: r.H, it: r.it, f, S: () => f(r.th, false, false, true).S };
  }

  // xtpoisson, re: the random effect exp(u) is gamma with mean 1 and variance alpha; θ = the coefficients and ln(alpha)
  xlGammaF(P) {
    const { k, G, st, X, y, me } = P, K = k + 1, sy = new Float64Array(G), gw = P.gw; let cst = 0; for (let q = 0; q < G; q++) for (let i = st[q]; i < st[q + 1]; i++) { sy[q] += y[i]; cst -= (gw ? gw[q] : 1) * me.ceLgam(y[i] + 1); }
    return (th, wantH, wantS) => {
      const m = Math.exp(-th[k]), eta = me.xlEta(P, th), g = new Float64Array(K), H = wantH ? Array.from({ length: K }, () => new Float64Array(K)) : null, S = wantS ? [] : null, xl = new Float64Array(k), u = new Float64Array(K); let ll = cst;
      for (let q = 0; q < G; q++) { let sl = 0, ye = 0; const Y = sy[q], w0 = gw ? gw[q] : 1; xl.fill(0); u.fill(0); for (let i = st[q]; i < st[q + 1]; i++) { const l = Math.exp(eta[i]); sl += l; ye += y[i] * eta[i]; for (let j = 0, r = i * k; j < k; j++) { xl[j] += l * X[r + j]; u[j] += y[i] * X[r + j]; } }
        // the gamma functions as sums over the count, exact when alpha is close to 0
        const ms = m + sl; let a0 = 0, a1 = 0, a2 = 0; if (Y === Math.round(Y) && Y <= 5000) for (let c = 0; c < Y; c++) { const v = m + c; a0 += Math.log(v / ms); a1 += 1 / v; a2 -= 1 / (v * v); } else { a0 = me.ceLgam(m + Y) - me.ceLgam(m) - Y * Math.log(ms); a1 = me.ceDigam(m + Y) - me.ceDigam(m); a2 = me.ceTrigam(m + Y) - me.ceTrigam(m); }
        const L1 = Math.log1p(sl / m), A = (m + Y) / ms, d1 = a1 - L1 + (sl - Y) / ms, d2 = a2 + sl / (m * ms) - (sl - Y) / (ms * ms); ll += w0 * (a0 - m * L1 + ye);
        for (let j = 0; j < k; j++) u[j] = w0 * (u[j] - A * xl[j]); u[k] = -w0 * m * d1; for (let j = 0; j < K; j++) g[j] += u[j]; if (S) S.push(Float64Array.from(u));
        if (H) { const c = w0 * (m + Y) / (ms * ms), x1 = w0 * m * (sl - Y) / (ms * ms); for (let i = st[q]; i < st[q + 1]; i++) { const w = -w0 * A * Math.exp(eta[i]); for (let j = 0, r = i * k; j < k; j++) { const v = w * X[r + j], h = H[j]; for (let l = 0; l <= j; l++) h[l] += v * X[r + l]; } }
          for (let j = 0; j < k; j++) { const h = H[j]; for (let l = 0; l <= j; l++) h[l] += c * xl[j] * xl[l]; H[k][j] += x1 * xl[j]; } H[k][k] += w0 * (m * d1 + m * m * d2); } }
      if (H) for (let j = 0; j < K; j++) for (let l = 0; l < j; l++) H[l][j] = H[j][l]; return { ll, g, H, S };
    };
  }
  // xtpoisson, fe: the counts of a panel given their sum are multinomial
  xlPoisFeF(P) {
    const { k, G, st, X, y, me } = P, sy = new Float64Array(G), gw = P.gw; let cst = 0; for (let q = 0; q < G; q++) { let c = 0; for (let i = st[q]; i < st[q + 1]; i++) { sy[q] += y[i]; c -= me.ceLgam(y[i] + 1); } cst += (gw ? gw[q] : 1) * (c + me.ceLgam(sy[q] + 1)); }
    return (th, wantH, wantS) => {
      const eta = me.xlEta(P, th), g = new Float64Array(k), H = wantH ? Array.from({ length: k }, () => new Float64Array(k)) : null, S = wantS ? [] : null, mx = new Float64Array(k), u = new Float64Array(k); let ll = cst;
      for (let q = 0; q < G; q++) { const a = st[q], b = st[q + 1], w0 = gw ? gw[q] : 1, Y = w0 * sy[q]; let top = -Infinity, s0 = 0; for (let i = a; i < b; i++) if (eta[i] > top) top = eta[i]; mx.fill(0); u.fill(0); for (let i = a; i < b; i++) s0 += Math.exp(eta[i] - top); const l0 = top + Math.log(s0);
        for (let i = a; i < b; i++) { const p = Math.exp(eta[i] - l0); ll += w0 * y[i] * (eta[i] - l0); for (let j = 0, r = i * k; j < k; j++) { mx[j] += p * X[r + j]; u[j] += w0 * y[i] * X[r + j]; } }
        for (let j = 0; j < k; j++) { u[j] -= Y * mx[j]; g[j] += u[j]; } if (S) S.push(Float64Array.from(u));
        if (H) { for (let i = a; i < b; i++) { const p = Y * Math.exp(eta[i] - l0); for (let j = 0, r = i * k; j < k; j++) { const v = -p * (X[r + j] - mx[j]), h = H[j]; for (let l = 0; l <= j; l++) h[l] += v * (X[r + l] - mx[l]); } } } }
      if (H) for (let j = 0; j < k; j++) for (let l = 0; l < j; l++) H[l][j] = H[j][l]; return { ll, g, H, S };
    };
  }
  // the conditional logit likelihood: the probability of a group's outcomes given how many are 1. The exact recursion over the
  // observations of a group ([R] clogit), carried as the log of the sum, the mean and the covariance of the covariates of the
  // chosen ones — every step is a weighted average, so nothing overflows or cancels in long groups. wg: a weight for each group
  xlCondF(P, wg) {
    const { k, G, st, X, y, me } = P, KK = k * (k + 1) / 2, k1 = new Int32Array(G); let mm = 1; for (let q = 0; q < G; q++) { for (let i = st[q]; i < st[q + 1]; i++) k1[q] += y[i]; mm = Math.max(mm, Math.min(k1[q], P.T[q] - k1[q])); }
    const L = new Float64Array(mm + 1), Mn = new Float64Array((mm + 1) * k), Cv = new Float64Array((mm + 1) * KK), dl = new Float64Array(k);
    return (th, wantH, wantS) => {
      const eta = me.xlEta(P, th), g = new Float64Array(k), H = wantH ? Array.from({ length: k }, () => new Float64Array(k)) : null, S = wantS ? [] : null, u = new Float64Array(k); let ll = 0;
      for (let q = 0; q < G; q++) { const a = st[q], b = st[q + 1], T = b - a, flip = k1[q] > T - k1[q], sg = flip ? -1 : 1, m = flip ? T - k1[q] : k1[q], w0 = wg ? wg[q] : 1; let l0 = 0; u.fill(0); L.fill(-Infinity, 0, m + 1); Mn.fill(0, 0, (m + 1) * k); if (H) Cv.fill(0, 0, (m + 1) * KK); L[0] = 0;
        for (let i = a, t = 0; i < b; i++, t++) { const e = sg * eta[i], r = i * k; l0 += y[i] ? eta[i] : 0; if (flip) l0 -= eta[i]; for (let j = 0; j < k; j++) { if (y[i]) u[j] += X[r + j]; if (flip) u[j] -= X[r + j]; }
          for (let c = Math.min(t + 1, m), lo = Math.max(1, m - (T - 1 - t)); c >= lo; c--) { const L1 = L[c], L2 = L[c - 1] + e, A = c * k, B = A - k, d = L1 - L2, w = L1 === -Infinity ? 1 : 1 / (1 + Math.exp(d)); L[c] = L1 === -Infinity ? L2 : d > 0 ? L1 + Math.log1p(Math.exp(-d)) : L2 + Math.log1p(Math.exp(d));
            for (let j = 0; j < k; j++) { dl[j] = Mn[B + j] + sg * X[r + j] - Mn[A + j]; Mn[A + j] += w * dl[j]; }
            if (H) { const v = w * (1 - w); for (let j = 0, z = c * KK, zz = z - KK; j < k; j++) { const dj = v * dl[j]; for (let l = 0; l <= j; l++, z++, zz++) Cv[z] = (1 - w) * Cv[z] + w * Cv[zz] + dj * dl[l]; } } } }
        ll += w0 * (l0 - L[m]); for (let j = 0; j < k; j++) { u[j] = w0 * (u[j] - Mn[m * k + j]); g[j] += u[j]; } if (S) S.push(Float64Array.from(u));
        if (H) for (let j = 0, z = m * KK; j < k; j++) for (let l = 0; l <= j; l++, z++) H[j][l] -= w0 * Cv[z]; }
      if (H) for (let j = 0; j < k; j++) for (let l = 0; l < j; l++) H[l][j] = H[j][l]; return { ll, g, H, S };
    };
  }

  // ---------- what the models share ----------
  // vce(): '' (the information matrix), 'robust' or 'cluster' with the variable; the kinds a model does not have are refused by name
  xlVce(sp, cmd, ok, word) {
    const vo = String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim(), rO = this.ceOptGet(sp.OL, 'robust', 1) === true, clO = this.ceOptGet(sp.OL, 'cluster', 2), m = vo.match(/^cl(?:u(?:s(?:t(?:e(?:r)?)?)?)?)?\s+(.+)$/i), cl = m ? m[1].trim() : clO !== undefined && clO !== true ? String(clO).trim() : '';
    if (/^(boot|jack)/i.test(vo)) throw new Error('vce(' + vo.replace(/[,\s].*$/, '') + ') is not available with ' + cmd + ' here (' + ok.join(', ') + '). The model was not run.');
    const kind = cl ? 'cluster' : rO || /^r(o(b(u(st?)?)?)?)?$/i.test(vo) ? 'robust' : !vo || /^(oim|conventional|conv)$/i.test(vo) ? '' : '?';
    if (kind === '?' || kind && !ok.includes(kind === 'cluster' ? 'cluster clustvar' : kind)) throw new Error("vcetype '" + (kind === '?' ? vo : kind) + "' not allowed\n(" + (word || cmd + ' takes vce(' + ok.join('), vce(') + ')') + ')');
    if (kind === 'cluster' && /\s/.test(cl)) throw new Error('vce(cluster ' + cl + '): ' + cmd + ' takes one cluster variable');
    const v = kind === 'cluster' ? this.cxVarFind(cl) : ''; if (kind === 'cluster' && !v) throw new Error('variable ' + cl + ' not found'); return { kind, v };
  }
  // the sandwich from the panels' scores, summed within the clusters (the panels, or the groups of a variable that holds whole panels)
  xlSand(B, S, P, D, v, id, nonest, Gw, noAdj) {   // noAdj, build .156: without the correction G/(G - 1)
    let key = null, G = Gw || P.G; if (v && v !== id) { const a = this.ceFac(v).a; key = P.st.slice(0, P.G).map(() => 0); key = Array.from(key, (_, q) => { const c = a[D.rows[P.ord[P.st[q]]]]; for (let i = P.st[q]; i < P.st[q + 1]; i++) if (!nonest && a[D.rows[P.ord[i]]] !== c) throw new Error('panels are not nested within clusters\n(every ' + id + ' must be in one ' + v + ' only)'); return c; }); G = new Set(key).size; }
    if (G < 2) throw new Error('insufficient observations\n(robust standard errors need at least two clusters)'); return { V: this.ceSand(B, this.ceMeat(S, key).M, noAdj ? 1 : G / (G - 1)), G };
  }
  xlSizes(P) { const T = Array.from(P.T); let mn = Infinity, mx = 0; for (const t of T) { if (t < mn) mn = t; if (t > mx) mx = t; } return { Ng: P.G, gmin: mn, gavg: P.n / P.G, gmax: mx }; }
  // build .156: importance weights, one for each panel, as Stata's random- and fixed-effects models take them
  xlPanelW(D, P, id) { if (!D.w) return null; const w = new Float64Array(P.G); for (let q = 0; q < P.G; q++) { w[q] = D.w[P.ord[P.st[q]]]; for (let i = P.st[q]; i < P.st[q + 1]; i++) if (D.w[P.ord[i]] !== w[q]) throw new Error('weights must be constant within ' + id); } return w; }
  xlNoWeight(sp, cmd, md) { if (sp.wv && sp.wt !== 'iw') { const w = { fw: 'fweight', aw: 'aweight', pw: 'pweight', iw: 'iweight' }[sp.wt] || 'weight'; throw new Error(w + 's not allowed\n(' + cmd + ', ' + md + ' takes iweights that are constant within the panels' + (cmd === 'xtlogit' && md === 'fe' ? '; clogit y x, group(id) takes frequency and sampling weights' : '; the population-averaged model, pa, takes frequency and sampling weights') + '). The model was not run.'); } }
  xlVary(y) { if (y.every(v => v === y[0])) throw new Error('outcome does not vary; remember:\n                                  0 = negative outcome,\n        all other nonmissing values = positive outcome'); }
  // the condition of an if as R writes it, '' without one (or where it has no simple form)
  // build .155: the rows of the if and in, and the lags as columns made before the rows are taken (xdR, src/console-xtd.js)
  xlRrows(e, sp, rc) { const L = [...new Set([e.depvar, ...e.cols.flatMap(c => (c.parts || []).map(p => p.v))])].filter(v => this.ctSplit && this.ctSplit(v)); return /^#[^\n]*$/.test(rc) ? rc : this.xdR({ ifs: sp.ifs, inm: sp.inm && sp.inm.text ? sp.inm : null }, rc, L).replace(/^(d <- (?:subset|df\[)[^\n]*\n[^]*?)^d <- df$/m, '$1d <- d'); }
  // build .156: importance weights in R: each panel as many times as its weight says (whole numbers), under a new number each time
  xlRiw(rc, sp, id) { return '# importance weights that are whole numbers: each panel is repeated that many times\nd <- df\nd <- do.call(rbind, lapply(seq_len(max(d$' + this.cdRq(sp.wv) + ', na.rm = TRUE)), function(k) { u <- d[which(d$' + this.cdRq(sp.wv) + ' >= k), ]; u$' + this.cdRq(id) + ' <- paste(u$' + this.cdRq(id) + ', k); u }))\n' + rc.replace(/data = df\b/, 'data = d'); }
  xlRif(ifs) { if (!ifs) return ''; try { const c = this.stataConds(ifs); return c.err ? '' : c.conds.map(q => this.condExpr(q, 'r')).join(' & '); } catch (er) { return ''; } }
  xlLabel(sp, link, fam) { const on = (f, m) => this.ceOptGet(sp.OL, f, m) !== undefined; return on('or', 2) || on('eform', 3) && link === 'logit' ? 'Odds ratio' : on('irr', 3) || on('eform', 3) && link === 'log' && /^(poisson|nbinomial)$/.test(fam) ? 'IRR' : on('eform', 3) ? 'exp(b)' : ''; }

  // ---------- random effects ----------
  xlRe(s, sp, cmd) {
    this._ceSp = sp; const fam = { xtlogit: 'logit', xtprobit: 'probit', xtpoisson: 'poisson' }[cmd], cnt = fam === 'poisson', on = (f, m) => this.ceOptGet(sp.OL, f, m) !== undefined;
    this.ceCheckOpts(sp, cmd, ['re', 'nolog', 'nolo', 'log', 'level', 'leve', 'lev', 'l', 'vce', 'robust', 'r', 'cluster', 'cl', /^off(s(et?)?)?$/, /^nocon/, 'difficult', 'lrmodel', /^intp/, /^intm/, ...(fam === 'logit' ? ['or'] : []), ...(cnt ? ['irr', 'eform', 'normal', 'norma', 'norm', /^exp/] : [])]);
    this.xlNoWeight(sp, cmd, 're'); const { id } = this.xtPanel(false), nrm = !cnt || on('normal', 4), lvl = this.ceLevelOf(sp), off = this.ceOffsetOf(sp), nocons = on('noconstant', 5), vc = this.xlVce(sp, cmd, ['oim', 'robust', 'cluster clustvar']);
    const im = on('intmethod', 4) ? String(this.ceOptGet(sp.OL, 'intmethod', 4)).trim().toLowerCase() : 'mvaghermite', plain = /^gh(e(r(m(i(te?)?)?)?)?)?$/.test(im), ip = this.ceOptGet(sp.OL, 'intpoints', 4), M = ip === undefined ? 12 : Number(ip);
    if (!plain && !/^m(v(a(g(h(e(r(m(i(te?)?)?)?)?)?)?)?)?)?$/.test(im)) throw new Error('intmethod(' + im + ') is not available with ' + cmd + ' (mvaghermite, the default, or ghermite)'); if (!(Number.isInteger(M) && M >= 2 && M <= 195)) throw new Error('intpoints() must be an integer between 2 and 195');
    if (!nrm && (ip !== undefined || on('intmethod', 4))) throw new Error((ip !== undefined ? 'intpoints()' : 'intmethod()') + ' not allowed\n(the gamma random effect needs no quadrature; the option goes with  normal)');
    const D = this.ceDesign(sp, { rm: true, cons: !nocons, extra: [this.ceFac(id).a, ...(off ? [off.a] : [])] }); this.xlY(D, cnt); if (!cnt) this.cePerfect(D); else this.xlNonCount(D);
    const offR = off ? Float64Array.from(D.rows, i => off.a[i]) : null, O = this.xtOrth(D.X), Dq = O.on ? { ...D, X: O.X } : D, P = this.xlPack(Dq, id, offR, fam), gfam = cnt ? 'poisson' : 'binomial', link = cnt ? 'log' : fam, pool = this.xlPool(Dq, fam, offR, O); if (D.w && vc.kind) throw new Error('vce(' + vc.kind + ') with iweights is not available with ' + cmd + ' here. The model was not run.'); P.gw = this.xlPanelW(D, P, id);
    const fitOf = (P1, b0, O1, ll0) => { if (nrm) return this.xlQuadFit(P1, b0, M, plain, O1, ll0); const f = this.xlGammaF(P1), r0 = this.xlMax(f, [...b0, 0], O1, t => t[t.length - 1] < -16); if (r0) return { ...r0, S: () => f(r0.th, false, true).S };   // build .156: from ln(alpha) = 0, as Stata
      let a = 0, d = 0; const et = this.xlEta(P1, b0); for (let q = 0; q < P1.G; q++) { let r = 0, l = 0; for (let i = P1.st[q]; i < P1.st[q + 1]; i++) { const u = Math.exp(et[i]); r += P1.y[i] - u; l += u; } a += r * r - l; d += l * l; } const r = this.xlNewton(f, [...b0, Math.log(Math.max(0.02, a / d))], t => t[t.length - 1] < -16, O1); return { th: r.th, ll: r.ll, H: r.H, it: r.it, S: () => f(r.th, false, true).S }; };
    const fit = fitOf(P, pool.b, O, pool.ll), k = D.est.length, iv = this.ceInvsym(fit.H.map(r => Array.from(r, v => -v))), lna = nrm ? 'lnsig2u' : 'lnalpha'; let V = iv.inv, G = null, clv = null;
    // build .156: the robust errors of the gamma model are Stata's own, which are odd: the score of ln(alpha), one number for a panel,
    // is counted once for each of its observations, and there is no correction G/(G - 1). build .157: with vce(cluster v) and more than one
    // panel in a cluster, the scores are those of a model whose panels are the clusters (part 7 of the check pack, 9 digits)
    let V0 = null; if (vc.kind) { const S = fit.S(); if (!nrm) { V0 = O.var(this.xlSand(iv.inv, S, P, D, vc.kind === 'cluster' ? vc.v : id, id).V); S.forEach((u, q) => { u[k] *= P.T[q]; }); } const cp = !nrm && vc.kind === 'cluster' && vc.v !== id, P2 = cp ? this.xlPack(Dq, vc.v, offR, fam) : P, S2 = cp ? this.xlGammaF(P2)(fit.th, false, true).S : S; if (cp) S2.forEach((u, q) => { u[k] *= P2.T[q]; });
      const q = this.xlSand(iv.inv, S2, P2, D, vc.kind === 'cluster' ? vc.v : id, cp ? vc.v : id, false, 0, !nrm); V = q.V; if (nrm || vc.kind === 'cluster') { G = [q.G]; clv = [vc.kind === 'cluster' ? vc.v : id]; } }
    const Mk = this.ceMakeE(D, O.back(fit.th), O.var(V), [{ name: '/' + lna, parts: null, eq: lna, omit: '' }]), rob = !!vc.kind, vq = Math.exp(fit.th[k]), nm = { logit: 'logistic', probit: 'probit', poisson: 'Poisson' }[fam];
    const e = { cmd, model: 're', title: 'Random-effects ' + nm + ' regression', depvar: D.dep, ...Mk, N: P.n, df_r: 0, ll: fit.ll, ll0: NaN, rank: iv.rank, family: gfam, link, sample: D.sample, w: null, wtype: '', vce: rob ? vc.kind : 'oim', vcetype: rob ? 'Robust' : '', G, clv, offset: off ? off.a : null, offName: off ? off.name : '', offKind: off ? off.kind : '', level: lvl, notes: D.notes, nocons, ll_c: pool.ll }; if (D.w) { e.w = D.wfull; e.wtype = 'iweight'; }
    e.eform = this.xlLabel(sp, link, gfam); e.xl = { id, ...this.xlSizes(P), normal: nrm, M: nrm ? M : 0, im: plain ? 'ghermite' : 'mvaghermite', v1: fam === 'logit' ? Math.PI * Math.PI / 3 : fam === 'probit' ? 1 : 0, ic: fit.it, ja: e.cols.length - 1, chi2c: rob && nrm ? NaN : Math.max(0, 2 * (fit.ll - pool.ll)), test: nrm ? cnt ? 'sigma_u' : 'rho' : 'alpha', fresh: true };
    // build .156: a panel effect too large for the integration points (xlQuadFit), and the odd robust errors of the gamma model: said under the table
    if (fit.same) e.xl.nt = this.xtWrap('(' + D.dep + ' never changes within a panel, so the panel effect has no finite estimate: do not trust these numbers. The model without it has them:  ' + fam + ' …, vce(cluster ' + id + ') )').map(l => l.replace(/ \)$/, ')'));
    else if (fit.own) e.xl.nt = ['(with ' + M + ' integration points no maximum is found: too few for a panel effect or counts as', ' large as these. The numbers above are those of the integral worked out exactly)'];
    else if (fit.few) e.xl.nt = ['(' + M + ' integration points are too few for a panel effect or counts as large as these: do', ' not trust these numbers. ' + (Number.isFinite(fit.few.sg) ? 'With the integral worked out exactly the maximum is at' : 'The integral worked out exactly, at these coefficients:'), ' log likelihood = ' + Number(fit.few.ll.toPrecision(8)) + (Number.isFinite(fit.few.sg) ? ', sigma_u = ' + this.stataG(fit.few.sg) : '') + ')'];
    if (nrm) e.sigma_u = Math.sqrt(vq); else e.alpha = vq; const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; e.chi2type = 'Wald';
    if (rob && !nrm) { const q = this.ceInvsym(V.map(v => Float64Array.from(v))), b = O.back(fit.th), V1 = O.var(V), i1 = this.ceInvsym(V1); if (q.rank === k + 1) e.chi2 = this.ceQuad(i1.inv, b);   // build .156: Stata's test in the header takes in the constant and ln(alpha), and keeps the degrees of freedom of the slopes
      const w0 = this.ceWaldAll({ ...e, V: this.ceMakeE(D, b, V0, [{ name: '', parts: null, eq: lna, omit: '' }]).V }), se = D.est.map((j, a) => [D.cols[j], Math.sqrt(V0[a][a])]).filter(z => z[0].parts.length);
      e.xl.nt = this.xtWrap('(Stata\'s own robust errors of this model, copied here, ' + (vc.kind === 'cluster' && vc.v !== id ? 'take each ' + vc.v + ' for one panel and ' : '') + 'count the score of ln(alpha) once for every observation of a panel, and its Wald test takes in _cons and ln(alpha) too. ' + (vc.kind === 'cluster' && vc.v !== id ? 'With the real panels, each counted once: ' : 'Counted once for each panel: ') + (Number.isFinite(w0.W) ? 'Wald chi2(' + w0.q + ') = ' + w0.W.toFixed(2) + (se.length < 7 ? '; ' : '') : '') + (se.length < 7 ? 'std. err. ' + se.map(z => z[0].name + ' ' + this.stataG(z[1])).join(', ') : '') + '. The model xtpoisson, normal vce(robust) has the usual ones)'); }
    if (on('lrmodel', 7)) { if (rob || nocons) throw new Error('option lrmodel not allowed with ' + (rob ? 'robust standard errors' : 'noconstant')); const D0 = { X: D.X.map(() => Float64Array.of(1)), y: D.y, w: D.w, rows: D.rows, est: [0], cols: [{ parts: [] }] }, p0 = this.xlPool(D0, fam, offR), P0 = this.xlPack(D0, id, offR, fam); P0.gw = P.gw; const f0 = fitOf(P0, p0.b, null, p0.ll); e.ll0 = f0.ll; e.chi2 = 2 * (e.ll - e.ll0); e.chi2df = k - 1; e.chi2type = 'LR'; }
    e.mg = this.xlStats(e); const rf = D.dep + ' ~ ' + this.ceRhs(D) + (nocons ? ' - 1' : ''), of = off ? ' + offset(' + (off.kind === 'exposure' ? 'log(' + off.v + ')' : off.v) + ')' : '';
    const Rw = t => D.w && /^m <-/.test(t) ? this.xlRiw(t, sp, id) : t, Rr = rob ? '\n# ' + (nrm ? 'summary() has the ordinary standard errors, not the robust ones' : 'summary() has the ordinary standard errors. Stata\'s robust ones ' + (vc.kind === 'cluster' && vc.v !== id ? 'take each cluster for one panel, ' : '') + 'count the score of ln(alpha) once for every observation of a\n# panel and can be far too large: xtpoisson, normal vce(robust) and xtpoisson, fe vce(robust) are better choices') : '';
    return this.ceFinish(s, e, this.xlRrows(e, sp, Rw(nrm ? 'm <- lme4::glmer(' + rf + of + ' + (1 | ' + id + '), data = df, family = ' + (cnt ? 'poisson' : 'binomial(link = "' + link + '")') + ', nAGQ = ' + M + ')\nsummary(m)   # lme4 places its points at the mode of each random effect: the last digits differ a little' + Rr
      : off ? '# Stata: ' + s + '   (a Poisson model with a gamma random effect: pglm::pglm(model = "random") without the ' + off.kind + ')' : 'm <- pglm::pglm(' + rf + ', data = df, index = "' + id + '", family = poisson, model = "random")\nsummary(m)' + Rr)));
  }
  // build .156: Stata's remark on an outcome that is no count
  xlNonCount(D) { if (D.y.some(v => v !== Math.floor(v))) D.notes.push('note: you are responsible for interpretation of non-count dep. variable'); }
  // the outcome: nonzero counts as 1 in a binary model; a count may not be negative
  xlY(D, cnt) { if (cnt) { if (D.y.some(v => v < 0)) throw new Error(D.dep + ' must be greater than or equal to zero'); if (D.y.every(v => v === 0)) throw new Error(D.dep + ' is zero for all observations'); } else { for (let i = 0; i < D.y.length; i++) D.y[i] = D.y[i] !== 0 ? 1 : 0; this.xlVary(D.y); } }
  xlLl0(fam, y, off) { const o = [0, 0, 0]; let t = 0; y.forEach((v, i) => { this.xlObs(fam, v, off ? off[i] : 0, o); t += o[0] - (fam === 'poisson' ? this.ceLgam(v + 1) : 0); }); return t; }

  // ---------- fixed effects: xtlogit, fe and clogit; xtpoisson, fe ----------
  xlFe(s, sp, cmd) {
    this._ceSp = sp; const cl = cmd === 'clogit', cnt = cmd === 'xtpoisson', on = (f, m) => this.ceOptGet(sp.OL, f, m) !== undefined;
    this.ceCheckOpts(sp, cmd + (cl ? '' : ', fe'), ['nolog', 'nolo', 'log', 'level', 'leve', 'lev', 'l', 'vce', 'robust', 'r', 'cluster', 'cl', /^off(s(et?)?)?$/, 'difficult', ...(cl ? [/^gr(o(up?)?)?$/, 'strata', 'nonest'] : ['fe']), ...(cnt ? ['irr', 'eform', /^exp/] : ['or'])]);
    if (cl && this.ceOptGet(sp.OL, 'group', 2) === undefined && this.ceOptGet(sp.OL, 'strata', 6) === undefined) throw new Error('option group() required\n(the variable that identifies the groups:  clogit y x, group(id))');
    let id; if (cl) { const g = String(this.ceOptGet(sp.OL, 'group', 2) || this.ceOptGet(sp.OL, 'strata', 6)).trim(); if (/\s/.test(g)) throw new Error('group():  too many variables specified'); id = this.cxVarFind(g); if (!id) throw new Error('variable ' + g + ' not found'); } else { this.xlNoWeight(sp, cmd, 'fe'); id = this.xtPanel(false).id; }
    const lvl = this.ceLevelOf(sp), off = this.ceOffsetOf(sp), vc = this.xlVce(sp, cmd + (cl ? '' : ', fe'), cl ? ['oim', 'robust', 'cluster clustvar'] : cnt ? ['oim', 'robust'] : ['oim'], cl ? '' : cnt ? 'xtpoisson, fe takes vce(oim) and vce(robust), which clusters on ' + id : 'xtlogit, fe takes vce(oim); clogit …, group(' + id + ') vce(robust) has robust standard errors');
    if (sp.toks.length < 2) throw new Error('too few variables specified\n(a fixed-effects model needs a predictor that changes within ' + id + ')');
    const D = this.ceDesign(sp, { rm: true, cons: false, cutCons: true, extra: [this.ceFac(id).a, ...(off ? [off.a] : [])] }), notes = [], note = t => { let l = ''; `note: ${t}`.split(' ').forEach(w => { if ((l + ' ' + w).length > 78) { notes.push(l); l = '      ' + w; } else l = l ? l + ' ' + w : w; }); notes.push(l); }, pl = (n, w) => this.fmtN(n) + ' ' + w + (n === 1 ? '' : 's');
    if (sp.wt === 'aw' || sp.wt === 'iw' && cl) throw new Error((sp.wt === 'aw' ? 'aweights not allowed' : 'iweights are not available with clogit here') + ' (use fweights or pweights)'); const iw = sp.wv && sp.wt === 'iw', fw = sp.wv && sp.wt !== 'pw' && !iw; if (iw && vc.kind) throw new Error('vce(' + vc.kind + ') with iweights is not available with ' + cmd + ', fe here. The model was not run.'); if (sp.wv && !sp.wt) notes.push('(frequency weights assumed)');
    if (cnt) { this.xlY(D, true); this.xlNonCount(D); } else for (let i = 0; i < D.y.length; i++) D.y[i] = D.y[i] !== 0 ? 1 : 0;
    // the groups that say nothing: all outcomes alike (logit), a single observation or no events (poisson)
    const g0 = this.xtGroups(id, D.rows), sum = new Float64Array(g0.G); D.y.forEach((v, r) => { sum[g0.gi[r]] += v; }); const kept = new Uint8Array(g0.G).fill(1); let multi = false;
    const w1 = fw ? (() => { const a = new Float64Array(g0.G).fill(1); D.rows.forEach((_, r) => { a[g0.gi[r]] = D.w[r]; }); return a; })() : null;   // build .156: frequency weights count in the note
    const cut = (why, f) => { let g = 0, n = 0; for (let q = 0; q < g0.G; q++) if (kept[q] && f(q)) { kept[q] = 0; g += w1 ? w1[q] : 1; n += (w1 ? w1[q] : 1) * g0.T[q]; } if (g) notes.push(...('note: ' + pl(g, 'group') + ' (' + this.fmtN(n) + ' obs) ' + (cnt ? 'dropped' : 'omitted') + ' because of ' + why).split('\n')); return [g, n]; }; let dropG = 0, dropN = 0;
    if (cnt) { const a = cut('only one obs per group', q => g0.T[q] === 1), b = cut('all zero outcomes', q => sum[q] === 0); dropG = a[0] + b[0]; dropN = a[1] + b[1]; }
    else { for (let q = 0; q < g0.G; q++) if (sum[q] > 1) multi = true; if (multi) note('multiple positive outcomes within groups encountered.'); [dropG, dropN] = cut('all positive or\n      all negative outcomes.', q => sum[q] === 0 || sum[q] === g0.T[q]); }
    const keep = D.rows.map((_, r) => !!kept[g0.gi[r]]); if (!keep.some(Boolean)) throw new Error((notes.length ? notes.join('\n') + '\n' : '') + (cnt ? 'no observations' : 'outcome does not vary in any group'));
    D.rows.forEach((i, r) => { if (!keep[r]) D.sample[i] = 0; }); D.rows = D.rows.filter((_, r) => keep[r]); D.y = D.y.filter((_, r) => keep[r]); D.X = D.X.filter((_, r) => keep[r]); if (D.w) D.w = D.w.filter((_, r) => keep[r]);
    // a predictor that does not change within any group is omitted; so is one that others give, once the groups' means are taken away
    { const g = this.xtGroups(id, D.rows), k0 = D.est.length, mn = Array.from({ length: g.G }, () => new Float64Array(k0)), drop = new Set(), gone = new Set(), omit = (a, why) => { const c = D.cols[D.est[a]], out = cnt && /constant within/.test(why); drop.add(a); note(c.name + (out ? ' dropped' : ' omitted') + ' because ' + why); if (out) { gone.add(c); return; } c.omit = 'o'; c.name = this.fvOname(c.name); };   // build .156: xtpoisson, fe drops what is constant within the panels for good, without a row in the table
      D.X.forEach((x, r) => { const m = mn[g.gi[r]]; for (let j = 0; j < k0; j++) m[j] += x[j] / g.T[g.gi[r]]; });
      for (let j = 0; j < k0; j++) { let d = 0, z = 0; D.X.forEach((x, r) => { d = Math.max(d, Math.abs(x[j] - mn[g.gi[r]][j])); z = Math.max(z, Math.abs(x[j])); }); if (d <= 1e-10 * z) omit(j, cnt ? 'it is constant within group' : 'of no within-group variance.'); }
      const rest = D.est.map((_, j) => j).filter(j => !drop.has(j)), qr = this._E.lsqQR(rest.length); if (rest.length) { D.X.forEach((x, r) => qr.add(rest.map(j => x[j] - mn[g.gi[r]][j]), 0, 1)); (qr.solve(1e-9).aliased || []).slice().sort((a, b) => a - b).forEach(a => omit(rest[a], 'of collinearity.')); }
      const kp = D.est.map((_, j) => j).filter(j => !drop.has(j)); D.est = kp.map(j => D.est[j]); D.X = D.X.map(x => Float64Array.from(kp, j => x[j])); if (gone.size) { const at = D.est.map(j => D.cols[j]); D.cols = D.cols.filter(c => !gone.has(c)); D.est = at.map(c => D.cols.indexOf(c)); } if (!kp.length) throw new Error([...D.notes, ...notes].join('\n') + '\nno predictor is left: none of them changes within the groups of ' + id); }
    // what does not change within a group plays no part in the likelihood: the columns are taken around the groups' means before they are made orthogonal
    const offR = off ? Float64Array.from(D.rows, i => off.a[i]) : null, O = (() => { const g = this.xtGroups(id, D.rows), k1 = D.est.length, m = Array.from({ length: g.G }, () => new Float64Array(k1)); D.X.forEach((x, r) => { for (let j = 0; j < k1; j++) m[g.gi[r]][j] += x[j] / g.T[g.gi[r]]; }); return this.xtOrth(D.X.map((x, r) => Float64Array.from(x, (v, j) => v - m[g.gi[r]][j]))); })();
    const P = this.xlPack(O.on ? { ...D, X: O.X } : D, id, offR, cnt ? 'poisson' : 'logit'), k = D.est.length; let wg = null;
    if (iw) P.gw = wg = this.xlPanelW(D, P, id); else if (D.w) { wg = new Float64Array(P.G); for (let q = 0; q < P.G; q++) { wg[q] = D.w[P.ord[P.st[q]]]; for (let i = P.st[q]; i < P.st[q + 1]; i++) if (D.w[P.ord[i]] !== wg[q]) throw new Error('weights must be the same for all observations in a group'); } }
    const f = cnt ? this.xlPoisFeF(P) : this.xlCondF(P, wg);
    // build .156: Stata starts xtpoisson, fe at 0, and the conditional logit at the logit without the groups
    let b0 = new Float64Array(k); if (!cnt) try { const X1 = D.X.map(x => Float64Array.of(...x, 1)), O1 = this.xtOrth(X1), p = this.xlPool({ X: O1.X, y: D.y, w: D.w, rows: D.rows, est: Array.from({ length: k + 1 }, (_, j) => j), cols: Array.from({ length: k + 1 }, (_, j) => ({ parts: j < k ? [j] : [] })) }, 'logit', offR, O1), b = O.to(O1.back(p.b).slice(0, k)); if (b.every(Number.isFinite)) b0 = b; } catch (er) { b0 = new Float64Array(k); }
    const r = this.xlMax(f, b0, O) || this.xlNewton(f, new Float64Array(k), null, O);
    const iv = this.ceInvsym(r.H.map(q => Array.from(q, v => -v))), N = fw ? D.w.reduce((t, v) => t + v, 0) : P.n, kind = vc.kind || (sp.wt === 'pw' ? 'robust' : ''); let V = iv.inv, G = null, clv = null; if (iv.rank < k) throw new Error('convergence not achieved\n(the information matrix has no inverse: the predictors are collinear within the groups or separate the outcomes)');
    if (kind) { const sc = f(r.th, false, true).S; if (fw && wg) sc.forEach((u, q) => { for (let j = 0; j < k; j++) u[j] /= Math.sqrt(wg[q]); }); const q = this.xlSand(iv.inv, sc, P, D, kind === 'cluster' ? vc.v : id, id, on('nonest', 6), fw && wg ? wg.reduce((t, v) => t + v, 0) : 0, cnt); V = q.V; G = [q.G];   // build .156: xtpoisson, fe without G/(G - 1)
      clv = [kind === 'cluster' ? vc.v : id]; }
    const e = { cmd: cnt ? 'xtpoisson' : 'clogit', ...(cmd === 'xtlogit' ? { cmd2: 'xtlogit' } : {}), model: cl ? '' : 'fe', title: cl ? 'Conditional (fixed-effects) logistic regression' : cnt ? 'Conditional fixed-effects Poisson regression' : 'Conditional fixed-effects logistic regression', depvar: D.dep, ...this.ceMakeE(D, O.back(r.th), O.var(V)), N, df_r: 0, ll: r.ll, ll0: cnt ? NaN : f(new Float64Array(k), false).ll, rank: iv.rank, family: cnt ? 'poisson' : 'binomial', link: cnt ? 'log' : 'logit', sample: D.sample, w: D.w ? D.wfull : null, wtype: fw ? 'fweight' : iw ? 'iweight' : D.w ? 'pweight' : '', vce: kind || 'oim', vcetype: kind ? 'Robust' : '', G: cl && kind === 'robust' ? null : G, clv: cl && kind === 'robust' ? null : clv, offset: off ? off.a : null, offName: off ? off.name : '', offKind: off ? off.kind : '', level: lvl, notes: [...D.notes, ...notes], N_drop: dropN, N_group_drop: dropG, multiple: multi ? 'multiple' : '' };
    e.eform = this.xlLabel(sp, e.link, e.family); e.xl = { id, ...this.xlSizes(P), fe: true, clogit: cl, ic: r.it, fresh: true }; if (fw && wg) e.xl.Ng = wg.reduce((t, v) => t + v, 0);
    if (cnt || kind) { const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; e.chi2type = 'Wald'; } else { e.chi2 = 2 * (e.ll - e.ll0); e.chi2df = k; e.chi2type = 'LR'; }
    e.mg = this.xlStats(e); const rf = D.dep + ' ~ ' + this.ceRhs(D), of = off ? ' + offset(' + (off.kind === 'exposure' ? 'log(' + off.v + ')' : off.v) + ')' : '';
    return this.ceFinish(s, e, this.xlRrows(e, sp, iw && !cnt ? this.xlRiw('library(survival)\nm <- clogit(' + rf + of + ' + strata(' + id + '), data = df, method = "exact")\nsummary(m)', sp, id) : cnt ? 'm <- fixest::fepois(' + rf + ' | ' + id + ', data = df' + (off ? ', offset = ~' + (off.kind === 'exposure' ? 'log(' + off.v + ')' : off.v) : '') + ')\nsummary(m, vcov = ' + (kind ? '~' + id + ', ssc = fixest::ssc(adj = FALSE, cluster.adj = FALSE)' : '"iid", ssc = fixest::ssc(adj = FALSE)') + ')' : 'library(survival)\nm <- clogit(' + rf + of + ' + strata(' + id + '), data = df' + (D.w ? ', weights = ' + sp.wv : '') + ', method = "' + (D.w ? 'efron' : 'exact') + '")\nsummary(m)' + (kind ? '   # the standard errors here are robust, clustered on ' + clv[0] : '')));
  }

  // ---------- population-averaged models: xtlogit, xtprobit, xtpoisson and xtreg with pa, and xtgee ----------
  // generalized estimating equations (Liang and Zeger 1986; [XT] xtgee, Methods and formulas): from the fit that takes the
  // observations as independent, each step estimates the working correlation from the Pearson residuals and moves the
  // coefficients once; it ends when no coefficient changes by more than 1e-6 (relative difference), as the iteration log shows
  xlPa(s, kind) {
    const sp = this.ceSpecOf(s), cmd = { logit: 'xtlogit', probit: 'xtprobit', poisson: 'xtpoisson', regress: 'xtreg', gee: 'xtgee' }[kind], gee = kind === 'gee', on = (f, m) => this.ceOptGet(sp.OL, f, m) !== undefined, str = (f, m) => { const v = this.ceOptGet(sp.OL, f, m); return v === undefined || v === true ? '' : String(v).trim(); }; this._ceSp = sp;
    if (!sp.toks.length) throw new Error('varlist required'); this.xlNames(sp, cmd, 'pa'); this.ceNoText(sp.toks[0], cmd); this.ceFvCheck(sp.toks.slice(1), sp.ifs);
    this.ceCheckOpts(sp, cmd + (gee ? '' : ', pa'), ['nolog', 'nolo', 'log', 'level', 'leve', 'lev', 'l', 'vce', 'robust', 'r', 'corr', 'force', 'nmp', /^off(s(et?)?)?$/, /^nocon/, 'eform', 'iterate', 'tolerance', 'scale', ...(gee ? [/^fam(i(ly?)?)?$/, /^link?$/, /^exp/, 'rgf'] : ['pa']), ...(kind === 'logit' ? ['or'] : []), ...(kind === 'poisson' ? ['irr', /^exp/] : []), ...(kind === 'regress' ? ['rgf'] : [])]);
    // the family, the link and the correlation
    const FM = { gaussian: 3, normal: 3, igaussian: 2, binomial: 1, poisson: 1, nbinomial: 2, gamma: 3 }, LK = { identity: 1, logit: 4, probit: 1, cloglog: 2, power: 3, reciprocal: 3, opower: 3, nbinomial: 2 };
    let fam = { logit: 'binomial', probit: 'binomial', poisson: 'poisson', regress: 'gaussian', gee: 'gaussian' }[kind], link = { logit: 'logit', probit: 'probit', poisson: 'log', regress: 'identity', gee: '' }[kind], pw = null, k0 = 0, nt = null, trials = '';
    if (gee) { const fs = str('family', 3).toLowerCase().split(/\s+/), f1 = fs[0] ? Object.keys(FM).find(q => q.startsWith(fs[0]) && fs[0].length >= FM[q]) : 'gaussian'; if (!f1) throw new Error('unknown family() ' + str('family', 3) + '\n(gaussian, igaussian, binomial, poisson, nbinomial and gamma)'); fam = f1 === 'normal' ? 'gaussian' : f1;
      if (fam === 'nbinomial') { k0 = fs[1] === undefined ? 1 : Number(fs[1]); if (!(k0 > 0)) throw new Error('family(nbinomial #) takes a positive number'); } else if (fam === 'binomial' && fs[1] !== undefined) { trials = str('family', 3).split(/\s+/)[1]; if (!Number.isFinite(Number(trials))) { const v = this.cxVarFind(trials); if (!v) throw new Error('variable ' + trials + ' not found'); trials = v; } if (trials === '1') trials = ''; } else if (fs[1] !== undefined) throw new Error('family(' + str('family', 3) + ') is not valid');
      const ls = str('link', 1).toLowerCase().split(/\s+/); link = ls[0] === 'log' ? 'log' : ls[0] ? Object.keys(LK).find(q => q.startsWith(ls[0]) && ls[0].length >= LK[q]) : { gaussian: 'identity', igaussian: 'power', binomial: 'logit', poisson: 'log', nbinomial: 'log', gamma: 'reciprocal' }[fam];
      if (!link) throw new Error('unknown link() ' + ls[0] + '\n(identity, log, logit, probit, cloglog, power # and reciprocal)'); if (link === 'opower' || link === 'nbinomial') throw new Error('link(' + link + ') is not available with xtgee here (identity, log, logit, probit, cloglog, power #, reciprocal). The model was not run.');
      if (link === 'power') { pw = ls[1] === undefined ? (ls[0] ? 1 : -2) : Number(ls[1]); if (!Number.isFinite(pw)) throw new Error('link(power #) takes a number'); if (pw === 0) { link = 'log'; pw = null; } } if (link === 'reciprocal') { link = 'power'; pw = -1; } if (/^(logit|probit|cloglog)$/.test(link) && fam !== 'binomial') throw new Error('link(' + link + ') is not allowed with family(' + fam + ')'); }
    const cs = str('corr').toLowerCase().replace(/\s+/g, ' '), ab = (f, m) => cs.length >= m && f.startsWith(cs), corr = !cs || ab('exchangeable', 3) ? 'exchangeable' : ab('independent', 3) ? 'independent' : ab('unstructured', 3) ? 'unstructured' : /^ar ?1?$/.test(cs) ? 'ar1' : ''; if (!corr) throw new Error('corr(' + cs + ') is not available here (exchangeable, independent, ar1, unstructured). The model was not run.');
    const { id, t } = this.xtPanel(corr === 'ar1' || corr === 'unstructured'), lvl = this.ceLevelOf(sp), off = this.ceOffsetOf(sp), nocons = on('noconstant', 5), vc = this.xlVce(sp, cmd + (gee ? '' : ', pa'), ['conventional', 'robust'], 'the population-averaged model takes vce(conventional) and vce(robust), which clusters on ' + id), rob = !!vc.kind || sp.wt === 'pw';
    const maxit = on('iterate', 4) ? Number(str('iterate', 4)) : 100, tol = on('tolerance', 3) ? Number(str('tolerance', 3)) : 1e-6; if (!(maxit >= 1) || !(tol > 0)) throw new Error('iterate() and tolerance() take positive numbers');
    if (sp.wt === 'aw' || sp.wt === 'iw' && sp.wv) throw new Error((sp.wt === 'aw' ? 'aweights not allowed' : 'iweights are not available here') + '\n(the population-averaged model takes fweights and pweights that are constant within the panels). The model was not run.');
    if (on('rgf', 3) && (fam !== 'gaussian' || !rob)) throw new Error('option rgf goes with family(gaussian) and vce(robust)');
    const cont = /^(gaussian|igaussian|gamma)$/.test(fam), sc0 = str('scale', 5).toLowerCase(), sc = !sc0 ? cont ? 'x2' : '1' : sc0; if (sc !== 'x2' && !(Number(sc) > 0)) throw new Error('scale(' + sc0 + ') is not available here (x2 or a number). The model was not run.');
    const tv = t && (corr === 'ar1' || corr === 'unstructured') ? this.ceNumA(t) : null, ntA = trials && !Number.isFinite(Number(trials)) ? this.ceNumA(trials) : null, dz = () => this.ceDesign(sp, { rm: true, cons: !nocons, extra: [this.ceFac(id).a, ...(off ? [off.a] : []), ...(tv ? [tv] : []), ...(ntA ? [ntA] : [])] }), notes = []; let D = dz();
    // the panels a lagged correlation can use: two observations or more, one unit of time apart; without the others the design is made anew
    if (corr === 'ar1') { const g = this.xtGroups(id, D.rows), by = D.rows.map((_, r) => r).sort((a, b) => g.gi[a] - g.gi[b] || tv[D.rows[a]] - tv[D.rows[b]]), gaps = new Map(), bad = new Uint8Array(g.G), each = f => by.forEach((r, q) => { if (q && g.gi[by[q - 1]] === g.gi[r]) f(tv[D.rows[r]] - tv[D.rows[by[q - 1]]], g.gi[r]); }); each(d => gaps.set(d, (gaps.get(d) || 0) + 1));
      if (gaps.has(0)) throw new Error('repeated time values within panel'); let md = NaN; for (const [d, c] of gaps) if (!(gaps.get(md) >= c)) md = d; if (!on('force', 5)) each((d, q) => { if (d !== md) bad[q] = 1; });
      const n1 = g.T.filter((T, q) => T < 2 && !bad[q]).length, n2 = bad.reduce((a, v) => a + v, 0), ng = (n, one) => '       ' + this.fmtN(n) + ' group' + (n === 1 && one ? '' : 's') + ' omitted from estimation'; if (n2) notes.push('note:  observations not equally spaced', '       modal spacing is delta ' + t + ' = ' + this.stataG(md) + ' unit' + (md === 1 ? '' : 's'), ng(n2, true)); if (n1) notes.push('note:  some groups have fewer than 2 observations', '       not possible to estimate correlations for those groups', ng(n1));   // build .156: Stata's wording, '1 groups' too
      if (n1 + n2 === g.G) throw new Error(notes.join('\n') + '\nno observations\n(corr(ar1) needs panels observed at equally spaced times; force takes the observations as they follow one another)');
      if (n1 + n2) { const mk = new Uint8Array(this._raw.n); D.rows.forEach((i, r) => { if (!bad[g.gi[r]] && g.T[g.gi[r]] >= 2) mk[i] = 1; }); sp.inm = { mk, text: '' }; D = dz(); } }
    if (sp.wv && !sp.wt) notes.push('(frequency weights assumed)'); const fw = !!sp.wv && sp.wt !== 'pw';
    if (fam === 'binomial' && !trials) { this.xlY(D, false); this.cePerfect(D); } else if (/^(poisson|nbinomial)$/.test(fam)) this.xlY(D, true); else if (/^(gamma|igaussian)$/.test(fam) && D.y.some(v => !(v > 0))) throw new Error(D.dep + ' must be greater than zero with family(' + fam + ')');
    if (trials) { nt = Float64Array.from(D.rows, i => ntA ? ntA[i] : Number(trials)); if (D.y.some((v, r) => v < 0 || v > nt[r])) throw new Error(D.dep + ' must lie between 0 and the number of trials'); }
    const offR = off ? Float64Array.from(D.rows, i => off.a[i]) : null, k = D.est.length, st0 = this.ceGlmFit(D, fam, link, pw, nt, offR, k0); if (!k) throw new Error('too few variables specified'); if (!st0.b || st0.b.some(v => !Number.isFinite(v))) throw new Error('convergence not achieved\n(the starting fit has no solution)');
    const O = this.xtOrth(D.X), P = this.xlPack(O.on ? { ...D, X: O.X } : D, id, offR, fam, tv), { n, G, st, X, y } = P, wg = new Float64Array(G).fill(1); if (D.w) for (let q = 0; q < G; q++) { wg[q] = D.w[P.ord[P.st[q]]]; for (let i = P.st[q]; i < P.st[q + 1]; i++) if (D.w[P.ord[i]] !== wg[q]) throw new Error('weights must be constant within ' + id); }
    const ntP = nt ? Float64Array.from(P.ord, r => nt[r]) : null, tL = tv && corr === 'unstructured' ? [...new Set(Array.from(tv).filter(v => this.ceOk(v)))].sort((a, b) => a - b) : null, tp = tL ? (() => { const m = new Map(tL.map((v, j) => [v, j])); return Int32Array.from(P.ord, r => m.get(tv[D.rows[r]])); })() : null, nR = tL ? tL.length : Math.max(...P.T);
    if (tp) for (let q = 0; q < G; q++) for (let i = st[q] + 1; i < st[q + 1]; i++) if (tp[i] === tp[i - 1]) throw new Error('repeated time values within panel');
    let Nw = 0, pairs = 0, mw = 0; for (let q = 0; q < G; q++) { const T = P.T[q]; Nw += wg[q] * T; pairs += wg[q] * T * (T - 1); mw += wg[q]; }
    const lf = this.ceLinkF(link, pw), vf = (m, a) => fam === 'binomial' ? m * (1 - m / a) : fam === 'poisson' ? m : fam === 'nbinomial' ? m + k0 * m * m : fam === 'gamma' ? m * m : fam === 'igaussian' ? m * m * m : 1;
    const zw = new Float64Array(n), r = new Float64Array(n); let al = null, x2 = 0, b = O.to(st0.b), log = [], dif = Infinity, conv = false, nonpd = false;
    const resid = bb => { const et = this.xlEta(P, bb); x2 = 0; for (let q = 0; q < G; q++) for (let i = st[q]; i < st[q + 1]; i++) { const a = ntP ? ntP[i] : 1, F = lf(et[i]), v = Math.sqrt(vf(a * F[0], a)); zw[i] = a * F[1] / v; r[i] = (y[i] - a * F[0]) / v; x2 += wg[q] * r[i] * r[i]; } if (!Number.isFinite(x2)) throw new Error('estimates diverging\n(a fitted mean left the range that family(' + fam + ') allows)'); };
    // the correlation parameters: one number (exchangeable, ar1) or a matrix over the times (unstructured)
    const alphaOf = () => { if (corr === 'independent') return null; if (corr === 'exchangeable') { let u = 0; for (let q = 0; q < G; q++) { let a = 0, c = 0; for (let i = st[q]; i < st[q + 1]; i++) { a += r[i]; c += r[i] * r[i]; } u += wg[q] * (a * a - c); } return pairs ? u / pairs / (x2 / Nw) : 0; }
      if (corr === 'ar1') { let u = 0, d = 0; for (let q = 0; q < G; q++) { let a = 0; for (let i = st[q] + 1; i < st[q + 1]; i++) a += r[i] * r[i - 1]; u += wg[q] * a; d += wg[q] * (P.T[q] - 1); } return u / d / (x2 / Nw); }   // build .156: the mean product of neighbours over the mean square, as the run shows; the manual's formula divides each panel's sum by n
      const A = Array.from({ length: nR }, () => new Float64Array(nR)), Nn = A.map(() => new Float64Array(nR)); const d = x2 / Nw; for (let q = 0; q < G; q++) for (let i = st[q]; i < st[q + 1]; i++) for (let l = st[q]; l < i; l++) { A[tp[i]][tp[l]] += wg[q] * r[i] * r[l]; Nn[tp[i]][tp[l]] += wg[q]; } for (let i = 0; i < nR; i++) { A[i][i] = 1; for (let l = 0; l < i; l++) A[i][l] = A[l][i] = Nn[i][l] ? Math.max(-1, Math.min(1, A[i][l] / Nn[i][l] / d)) : 0; } return A; };   // build .156: none beyond 1
    const Rat = (a, i, j) => i === j ? 1 : a === null ? 0 : corr === 'ar1' ? Math.pow(a, Math.abs(i - j)) : typeof a === 'number' ? a : a[i][j], inv = new Map();
    const invOf = (q, a) => { const T = P.T[q], key = tp ? tp.subarray(st[q], st[q + 1]).join() : T; let Q = inv.get(key); if (!Q) { const R = Array.from({ length: T }, (_, i) => Float64Array.from({ length: T }, (_, j) => tp ? Rat(a, tp[st[q] + i], tp[st[q] + j]) : Rat(a, i, j))), iv = tp ? this.xlGinv(R) : this.ceInvsym(R, 1e-12); if (tp && iv.rank < T) nonpd = true; else if (iv.rank < T) throw new Error('estimated correlation matrix is not positive definite\n(convergence not achieved: try corr(exchangeable) or corr(independent))'); inv.set(key, Q = iv.inv); } return Q; };
    // the information Σ D'V⁻¹D and the score Σ D'V⁻¹(y - μ), and each panel's score when S is asked for
    const sums = (a, wantS) => { const A = Array.from({ length: k }, () => new Float64Array(k)), u = new Float64Array(k), S = wantS ? [] : null, sx = new Float64Array(k), ui = new Float64Array(k); inv.clear();
      for (let q = 0; q < G; q++) { const s0 = st[q], s1 = st[q + 1], T = P.T[q], w = wg[q]; ui.fill(0);
        if (a === null || typeof a === 'number' && corr === 'exchangeable') { const c1 = a ? 1 / (1 - a) : 1, c2 = a ? a / ((1 - a) * (1 + (T - 1) * a)) : 0; let sr = 0; sx.fill(0); if (a && T > 1 && !(1 + (T - 1) * a > 0)) throw new Error('estimated correlation matrix is not positive definite\n(convergence not achieved: try corr(independent))');
          for (let i = s0; i < s1; i++) { const z = zw[i]; sr += r[i]; for (let j = 0, o = i * k; j < k; j++) { const v = z * X[o + j]; if (!v) continue; sx[j] += v; ui[j] += c1 * v * r[i]; const Aj = A[j], c = w * c1 * v * z; for (let l = 0; l <= j; l++) Aj[l] += c * X[o + l]; } }
          if (c2) for (let j = 0; j < k; j++) { ui[j] -= c2 * sx[j] * sr; const Aj = A[j], c = w * c2 * sx[j]; for (let l = 0; l <= j; l++) Aj[l] -= c * sx[l]; } }
        else { const Q = invOf(q, a); for (let i = 0; i < T; i++) { const zi = zw[s0 + i], oi = (s0 + i) * k, Qi = Q[i]; for (let l = 0; l < T; l++) { const c = Qi[l]; if (!c) continue; const zl = c * zw[s0 + l], ol = (s0 + l) * k, rl = c * r[s0 + l]; for (let j = 0; j < k; j++) { const v = zi * X[oi + j]; if (!v) continue; ui[j] += v * rl; const Aj = A[j], z = w * v * zl; for (let m = 0; m <= j; m++) Aj[m] += z * X[ol + m]; } } } }
        for (let j = 0; j < k; j++) u[j] += w * ui[j]; if (S) S.push(Float64Array.from(ui, v => v * w)); }
      for (let j = 0; j < k; j++) for (let l = 0; l < j; l++) A[l][j] = A[j][l]; return { A, u, S }; };
    let it = 0; for (it = 1; it <= maxit; it++) { resid(b); al = alphaOf(); const q = sums(al), iv = this.ceInvsym(q.A).inv, nb = b.map((v, j) => { let d = 0; for (let l = 0; l < k; l++) d += iv[j][l] * q.u[l]; return v + d; }); dif = 0; const b0 = O.back(b), db = O.back(nb.map((v, j) => v - b[j])); for (let j = 0; j < k; j++) dif = Math.max(dif, Math.abs(db[j]) / (Math.abs(b0[j]) + 1)); if (!Number.isFinite(dif)) throw new Error('estimates diverging\n(convergence not achieved)'); b = nb; log.push('Iteration ' + it + ':  Tolerance = ' + this.cqG0(dif, 10)); if (dif <= tol) { conv = true; break; } }
    nonpd = false; resid(b); const q = sums(al, rob), iv = this.ceInvsym(q.A), p = iv.rank, den = on('nmp', 3) ? Nw - p : Nw, phi = sc === 'x2' ? x2 / den : Number(sc); let V = iv.inv.map(v => Float64Array.from(v, z => z * phi)), Gc = null;
    if (rob) { const S = q.S; if (fw) S.forEach((u, g) => { for (let j = 0; j < k; j++) u[j] /= Math.sqrt(wg[g]); }); Gc = fw ? mw : G; if (G < 2) throw new Error('insufficient observations\n(robust standard errors need at least two panels)'); V = this.ceSand(iv.inv, this.ceMeat(S, null).M, Gc / (Gc - 1) * (on('rgf', 3) ? (Nw - 1) / (Nw - p) : 1)); }
    const canon = fam === 'gaussian' && link === 'identity' || fam === 'binomial' && link === 'logit' || fam === 'poisson' && link === 'log' || fam === 'gamma' && pw === -1 || fam === 'igaussian' && pw === -2, e = { cmd: 'xtgee', cmd2: gee ? '' : cmd, noeq: true, model: 'pa', title: 'GEE population-averaged model', depvar: D.dep, ...this.ceMakeE(D, O.back(b), O.var(V)), N: fw ? Nw : n, df_r: 0, ll: NaN, ll0: NaN, rank: p, family: fam, link, power: pw, k: k0, sample: D.sample, w: D.w ? D.wfull : null, wtype: fw ? 'fweight' : D.w ? 'pweight' : '', vce: rob ? 'robust' : 'conventional', vcetype: rob ? canon ? 'Robust' : 'Semirobust' : '', G: null, clv: null, offset: off ? off.a : null, offName: off ? off.name : '', offKind: off ? off.kind : '', level: lvl, notes: [...D.notes, ...notes], nTrials: ntA || (trials ? new Float64Array(this._raw.n).fill(Number(trials)) : null) }; if (!e.nTrials) delete e.nTrials;
    e.eform = this.xlLabel(sp, link, fam); { const q = this.ceOptGet(sp.OL, 'eform', 2); if (typeof q === 'string' && q) e.eform = q.replace(/^"|"$/g, '').slice(0, 11); }   // build .155: eform(Ratio)
    let dv = 0; { const et = this.xlEta(P, b); for (let g = 0; g < G; g++) for (let i = st[g]; i < st[g + 1]; i++) { const a = ntP ? ntP[i] : 1; dv += wg[g] * this.ceDevI({ family: fam, k: k0 }, y[i], a * lf(et[i])[0], a); } }
    e.xl = { id, ...this.xlSizes(P), pa: true, t: corr === 'ar1' || corr === 'unstructured' ? t : '', corr, phi, x2, dev: dv, dfp: den, al, nR, iter: this.ceOptGet(sp.OL, 'nolog', 4) === undefined ? log : [], tol, dif, sc, trials, k0, nmp: on('nmp', 3), fresh: true, R: Array.from({ length: nR }, (_, i) => Float64Array.from({ length: nR }, (_, j) => Rat(al, i, j))) }; if (fw) e.xl.Ng = mw; if (D.w) e.xl.gavg = Nw / mw; e.xl.nonpd = nonpd;   // build .156: the weighted average with pweights too
    const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; e.chi2type = 'Wald'; e.mg = this.xlStats(e);
    const cs2 = { exchangeable: 'exchangeable', independent: 'independence', ar1: 'ar1', unstructured: 'unstructured' }[corr], fr = { gaussian: 'gaussian', binomial: 'binomial', poisson: 'poisson', gamma: 'Gamma' }[fam], lr = { log: 'log', identity: 'identity', logit: 'logit', probit: 'probit', cloglog: 'cloglog' }[link] || (pw === -1 ? 'inverse' : '');
    const fin = this.ceFinish(s, e, this.xlRrows(e, sp, fr && lr && !trials ? '# geepack: the rows of a panel must follow one another; it estimates the correlation a little differently, so the last digits differ\nd <- df\nd <- d[order(d$' + this.cdRq(id) + (t ? ', d$' + this.cdRq(t) : '') + '), ]\nm <- geepack::geeglm(' + D.dep + ' ~ ' + this.ceRhs(D) + (nocons ? ' - 1' : '') + (off ? ' + offset(' + (off.kind === 'exposure' ? 'log(' + off.v + ')' : off.v) + ')' : '') + ', data = d, id = ' + id + (corr === 'unstructured' ? ', waves = ' + t : '') + ', family = ' + fr + '(link = "' + lr + '"), corstr = "' + cs2 + '"' + (D.w ? ', weights = ' + sp.wv : '') + ')\nsummary(m)   # its standard errors are the robust ones' : '# Stata: ' + s + '   (geepack::geeglm() has no such family or link)')); return conv ? fin : this.ceFail('convergence not achieved');   // build .156: Stata shows the table of the last step and stops, r(430)
  }

  // build .156: the generalized inverse of a working correlation matrix that need not be positive definite: the largest pivot first,
  // and what is left once no pivot is positive is dropped, as Stata's xtgee goes on with it
  xlGinv(R) {
    const n = R.length, M = R.map(r => Float64Array.from(r)), on = new Array(n).fill(false); let rank = 0;
    for (;;) { let k = -1; for (let j = 0; j < n; j++) if (!on[j] && M[j][j] > 1e-12 && (k < 0 || M[j][j] > M[k][k])) k = j; if (k < 0) break; on[k] = true; rank++; const D = M[k][k], rk = M[k]; for (let j = 0; j < n; j++) rk[j] /= D;
      for (let i = 0; i < n; i++) { if (i === k) continue; const B = M[i][k], ri = M[i]; for (let j = 0; j < n; j++) ri[j] -= B * rk[j]; ri[k] = -B / D; } rk[k] = 1 / D; }
    for (let i = 0; i < n; i++) if (!on[i]) for (let j = 0; j < n; j++) M[i][j] = M[j][i] = 0; return { inv: M, rank, on };
  }

  // ---------- the output ----------
  xlShow(e, OL) {
    this.ceRtab(e, OL); if (!e.emat && !e.xl.pa) e.emat = () => ({ ilog: { rows: 1, cols: 20 }, gradient: { rows: 1, cols: e.cols.length } });   // build .156
    const x = e.xl, R = (v, w) => String(v).padStart(w), G = v => this.stataG(v), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', rob = !!e.vcetype, lO = OL ? this.ceOptGet(OL, 'level', 1) : undefined, lvl = lO !== undefined ? Number(lO) : e.level;
    const ef = OL && OL.some(o => this.xlEfOpt(e, o.k)) ? e.link === 'logit' ? 'Odds ratio' : e.link === 'log' && /^(poisson|nbinomial)$/.test(e.family) ? 'IRR' : 'exp(b)' : e.eform, fresh = x.fresh; x.fresh = false; const out = [];
    if (fresh) { out.push(...e.notes); if (x.iter && x.iter.length) out.push(...(e.notes.length ? [''] : []), ...x.iter); if (out.length) out.push(''); }
    if (x.clogit) { out.push(...this.ceMLHead(e, e.title)); if (e.vce === 'robust') out.push(('(Std. err. adjusted for clustering on ' + x.id + ')').padStart(78)); }   // build .156: vce(robust) stays robust in e(vce)
    else { const L = [], put = (l, k, v) => L.push([l, k, v]), chi = Number.isFinite(e.chi2) && e.chi2df ? e.chi2.toFixed(2) : '.', ck = e.chi2type + ' chi2(' + e.chi2df + ')', pr = Number.isFinite(e.chi2) && e.chi2df ? this._E.pChi2(e.chi2, e.chi2df).toFixed(4) : '.', av = x.gavg.toFixed(1).replace(/^(\d+)/, d => this.fmtN(Number(d)));
      put(e.title, 'Number of obs', this.fmtN(e.N)); put(x.t ? 'Group and time vars: ' + this.abbr(x.id, 12) + ' ' + this.abbr(x.t, 12) : 'Group variable: ' + this.abbr(x.id, 32), 'Number of groups', this.fmtN(x.Ng));
      if (x.pa) { const fl = { gaussian: 'Gaussian', igaussian: 'Inverse Gaussian', binomial: x.trials ? 'Binomial(N=' + x.trials + ')' : 'Binomial', poisson: 'Poisson', nbinomial: 'Negative binomial(k=' + G(x.k0) + ')', gamma: 'Gamma' }[e.family], ll = { identity: 'Identity', log: 'Log', logit: 'Logit', probit: 'Probit', cloglog: 'Complementary log-log' }[e.link] || (e.power === -1 ? 'Reciprocal' : 'Power(' + G(e.power) + ')');
        put('Family: ' + fl, 'Obs per group:  ', null); put('Link:   ' + ll, 'min', this.fmtN(x.gmin)); put('Correlation: ' + (x.corr === 'ar1' ? 'AR(1)' : x.corr), 'avg', av); put('', 'max', this.fmtN(x.gmax)); put('', ck, chi); put('Scale parameter = ' + G(x.phi), 'Prob > chi2', pr);
        if (x.corr === 'independent') { put(null); put(('Pearson chi2(' + Math.round(x.dfp) + ')').padEnd(21) + '= ' + R(x.x2.toFixed(2), 8), 'Deviance', x.dev.toFixed(2)); put('Dispersion (Pearson) = ' + G(x.x2 / x.dfp), 'Dispersion', G(x.dev / x.dfp)); } }
      else { put(null); put(e.model === 're' ? 'Random effects u_i ~ ' + (x.normal ? 'Gaussian' : 'Gamma') : '', 'Obs per group:', null); put('', 'min', this.fmtN(x.gmin)); put('', 'avg', av); put('', 'max', this.fmtN(x.gmax)); put(null); if (x.normal) { put('Integration method: ' + x.im, 'Integration pts.', String(x.M)); put(null); } put('', ck, chi); put((rob ? 'Log pseudolikelihood = ' : 'Log likelihood = ') + Number(e.ll.toPrecision(8)), 'Prob > chi2', pr); }
      const W = Math.max(6, ...L.map(l => l[2] ? l[2].length : 0)), C = 59 - W; for (const [l, k, v] of L) out.push(l === null ? '' : v === null ? l.padEnd(C) + k : /^(min|avg|max)$/.test(k) ? l.padEnd(C) + R(k, 16) + ' = ' + R(v, W) : l.padEnd(C) + k.padEnd(17) + '= ' + R(v, W)); out.push('');
      if (rob) out.push((e.model === 're' && e.G ? '(Std. err. adjusted for ' + this.fmtN(e.G[0]) + ' clusters in ' + e.clv[0] + ')' : '(Std. err. adjusted for clustering on ' + x.id + ')').padStart(78)); }
    out.push(...this.ceCoefTable(e, { level: lvl, eform: ef, after: x.ja !== undefined ? W => this.xlAnc(e, lvl, W) : null }));
    const note = t => { let l = ''; t.split(' ').forEach(w => { if ((l + ' ' + w).length > 78) { out.push(l); l = '      ' + w; } else l = l ? l + ' ' + w : w; }); out.push(l); }, base = { 'Odds ratio': 'odds', IRR: 'incidence rate' }[ef];
    if (ef && x.ja !== undefined) note('Note: Estimates are transformed only in the first equation to ' + ({ 'Odds ratio': 'odds ratios', IRR: 'incidence-rate ratios' }[ef] || 'exponentiated coefficients') + '.');
    if (base && e.cols.some(c => c.parts && !c.parts.length && !c.omit)) note('Note: _cons estimates baseline ' + base + ' (conditional on zero random effects).');
    if (x.ja !== undefined && Number.isFinite(x.chi2c)) { const c = x.chi2c, z = !(c > 0) || e.b[x.ja] <= -14, l = 'LR test of ' + x.test + '=0: chibar2(01) = ' + (z ? '0.00' : c > 0.005 && c < 1e4 ? c.toFixed(2) : c.toExponential(1).replace(/e([+-])(\d)$/, 'e$10$2')); out.push(l + ('Prob >= chibar2 = ' + (z ? 1 : this._E.pChi2(c, 1) / 2).toFixed(3)).padStart(78 - l.length)); }
    if (x.nt) out.push(...x.nt); return this.ceAdjPad(out);
  }
  // the rows under /lnsig2u and /lnalpha: sigma_u and rho, or alpha, with their delta-method errors and transformed intervals
  xlAnc(e, lvl, W) {
    const x = e.xl, a = e.b[x.ja], s = Math.sqrt(Math.max(0, e.V[x.ja][x.ja])), cr = this._E.critInv(1 - lvl / 100, 0), R = (v, n) => String(v).padStart(n), G = v => this.stataG(v), row = (l, v, se, lo, hi) => R(l, W) + ' |' + R(G(v), 11) + R(s > 0 ? G(se) : '.', 11) + R('', 17) + R(s > 0 ? G(lo) : '.', 13) + R(s > 0 ? G(hi) : '.', 12), out = ['-'.repeat(W + 1) + '+' + '-'.repeat(64)];
    if (!x.normal) { const v = Math.exp(a); return [...out, row('alpha', v, v * s, Math.exp(a - cr * s), Math.exp(a + cr * s))]; }
    const sg = t => Math.exp(t / 2), rh = t => { const v = Math.exp(t); return v / (v + x.v1); }; out.push(row('sigma_u', sg(a), sg(a) / 2 * s, sg(a - cr * s), sg(a + cr * s)));
    if (x.v1) { const r = rh(a); out.push(row('rho', r, r * (1 - r) * s, rh(a - cr * s), rh(a + cr * s))); } return out;
  }
  // estat wcorrelation after a population-averaged model: the working correlation matrix
  xlWcorr(s, e) {
    if (!e.xl.pa) return this.ceFail('estat wcorrelation goes with the population-averaged models (xtgee and , pa). Nothing was run.');
    const ci = this.cxTopComma(s), O = {}; for (const o of this.ceOptList(ci >= 0 ? s.slice(ci + 1) : '')) O['compact'.startsWith(o.k) ? 'compact' : 'format'.startsWith(o.k) ? 'format' : o.k] = o.v; const bad = Object.keys(O).find(k => !/^(compact|format)$/.test(k)); if (bad) return this.ceFail('estat wcorrelation, ' + bad + ' is not available here');
    // build .156: laid out as Stata's own logs show it: columns of the format's width + 2, as many as fit in 72, each number followed by a blank
    const f = O.format && O.format !== true ? String(O.format).trim() : '', F = v => f ? this.cqFmt(v, f).trim() : this.stataG(v), w = f ? Math.max(4, Number((f.match(/%-?(\d+)/) || [])[1]) || 9) + 2 : 11, R = (v, n) => String(v).padStart(n), n = e.xl.nR, out = ['', 'Estimated within-' + e.xl.id + ' correlation matrix R:', ''], per = Math.max(1, Math.floor(72 / w));
    if (O.compact !== undefined) { const a = e.xl.al, ar = e.xl.corr === 'ar1'; out.pop(); if (typeof a !== 'number' && a !== null) return this.ceFail('estat wcorrelation, compact shows the parameters of the exchangeable and ar1 correlations; without it the whole matrix is shown'); out[1] = 'Error structure: ' + (ar ? 'AR(1)' : e.xl.corr); if (a !== null) out.push('Estimated within-' + e.xl.id + (ar ? ' autocorrelation: ' : ' correlation: ') + (f ? F(a) : this.cqG0(a, 10))); return this.ceDone(s, out.join('\n'), '# the correlation parameter is in summary(m)', 'estat wcorrelation'); }
    for (let c0 = 0; c0 < n; c0 += per) { const c1 = Math.min(n, c0 + per), row = (l, g) => R(l, 5) + ' |' + Array.from({ length: c1 - c0 }, (_, j) => R(g(c0 + j), w - 1) + ' ').join(''); if (c0) out.push(''); out.push(row('', j => 'c' + (j + 1)), '-'.repeat(6) + '+' + '-'.repeat(w * (c1 - c0))); for (let i = c0; i < n; i++) out.push(row('r' + (i + 1), j => j <= i ? F(e.xl.R[i][j]) : '')); }
    this._cpR = { R: { rows: n, cols: n, r: n, c: n, M: e.xl.R } }; return this.ceDone(s, out.join('\n'), '# the working correlation: summary(m)$corr', 'estat wcorrelation');
  }

  // ---------- predictions ----------
  // the statistics of a model, for predict and margins: { ok (margins), def, opt, lab, vce, f(stat, η without the offset, η with it)
  // → { F: [value, first and second derivative in η], a: [derivative in the variance parameter, and of the first derivative] } }
  xlStats(e) {
    const x = e.xl, y = e.depvar, lf = this.ceLinkF(e.link, e.power), me = this, sv = () => Math.exp(e.b[x.ja]), bin = e.family === 'binomial', dg = { xb: eta => [eta, 1, 0] };
    const plain = (stat, eta, etaO, i) => { const q = lf(stat === 'rate' || stat === 'iru0' ? eta : etaO), t = e.nTrials && stat === 'mu' ? e.nTrials[i] : 1; return { F: t === 1 ? q : [q[0] * t, q[1] * t, q[2] * t] }; };
    if (e.model === 'pa') return { def: 'mu', opt: '', ok: ['mu', 'rate', 'xb'], vce: e.vcetype || 'Conventional', lab: { mu: bin ? x.trials ? 'Predicted mean ' + y : 'Pr(' + y + ' != 0)' : e.link === 'log' && /^(poisson|nbinomial)$/.test(e.family) ? 'Exponentiated linear prediction' : e.link === 'identity' ? 'Linear prediction' : 'Predicted mean ' + y, rate: bin ? 'Pr(' + y + ' != 0)' : e.link === 'log' && /^(poisson|nbinomial)$/.test(e.family) ? 'Predicted incidence rate' : 'Predicted mean ' + y, xb: 'Linear prediction' }, f: plain };
    if (x.fe) return bin ? { def: 'pu0', opt: 'pu0', ok: ['pu0', 'xb'], lab: { pu0: 'Pr(' + y + '|fixed effect is 0)', pc1: 'Pr(' + y + '|single outcome w/i ' + x.id + ')', xb: 'Linear prediction' }, f: plain } : { def: 'xb', opt: '', ok: ['xb', 'nu0', 'iru0'], lab: { xb: 'Linear prediction', nu0: 'Predicted number of events (assuming u_i=0)', iru0: 'Predicted incidence rate (assuming u_i=0)' }, f: plain };
    if (!bin) return { def: x.normal ? 'n' : 'xb', opt: x.normal ? 'n' : '', ok: ['xb', ...(x.normal ? ['n'] : []), 'nu0', 'iru0'], lab: { xb: 'Linear prediction', n: 'Marginal predicted mean (' + y + ')', nu0: 'Predicted number of events (assuming u_i=0)', iru0: 'Predicted incidence rate (assuming u_i=0)' }, f: (stat, eta, etaO, i) => { if (stat !== 'n') return plain(stat, eta, etaO, i); const s2 = sv(), m = Math.exp(etaO + s2 / 2); return { F: [m, m, m], a: [m * s2 / 2, m * s2 / 2] }; } };
    // build .156: the probability averaged over the random effect, by Gauss–Hermite quadrature with the integration points of the model,
    // as predict says: (using 12 quadrature points). a: the derivatives in ln sigma²_u
    const Q = this.xlHermite(x.M), hw = Float64Array.from(Q.lw, v => Math.exp(v) / Math.sqrt(Math.PI)), pr = eta => { const sg = Math.SQRT2 * Math.sqrt(sv()); let m = 0, d1 = 0, d2 = 0, a1 = 0, a2 = 0;
      for (let q = 0; q < x.M; q++) { const t = sg * Q.x[q], L = lf(eta + t), w = hw[q]; m += w * L[0]; d1 += w * L[1]; d2 += w * L[2]; a1 += w * L[1] * t / 2; a2 += w * L[2] * t / 2; } return { F: [m, d1, d2], a: [a1, a2] }; };
    // how far these points are from the integral itself, over the linear predictions of the sample: with a large panel effect they miss it, in Stata too. '' or the remark
    const few = () => { if (few.t !== undefined) return few.t; const s = Math.sqrt(sv()); if (!(s > 1.5)) return (few.t = ''); let lo = Infinity, hi = -Infinity; for (let i = 0; i < e.sample.length; i++) if (e.sample[i]) { let t = e.offset ? e.offset[i] : 0; this.ceRow(e, i).forEach((v, j) => { t += v * e.b[j]; }); if (t < lo) lo = t; if (t > hi) hi = t; }
      const h = Math.min(0.05, 0.25 / s); let g = 0, r = 0; for (let k = 0; k <= 40; k++) { const eta = lo + (hi - lo) * k / 40, a = pr(eta).F; let m = 0, d = 0; for (let z = -8.5; z <= 8.5; z += h) { const L = lf(eta + s * z), w = h * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI); m += w * L[0]; d += w * L[1]; } g = Math.max(g, Math.abs(a[0] - m)); r = Math.max(r, Math.abs(a[1] / d - 1)); }
      return (few.t = g > 0.01 || r > 0.1 ? this.xtWrap('(with a panel effect this large the average over ' + x.M + ' points, Stata\'s way, is not accurate: these probabilities can be off by ' + this.stataG(Number(g.toPrecision(1))) + ' and effects on them by ' + Math.round(100 * r) + ' percent. ' + e.cmd + ' …, pa  models the averaged probabilities directly)').join('\n') : ''); };
    return { few, def: 'pr', opt: 'pr', ok: ['pr', 'pu0', 'xb'], lab: { pr: 'Pr(' + y + '=1)', pu0: 'Pr(' + y + '=1 | u_i=0)', xb: 'Linear prediction' }, f: (stat, eta, etaO, i) => stat === 'pr' ? pr(etaO) : plain(stat, eta, etaO, i) };
  }
  xlPredict(s, e) {
    const x = e.xl, cn = e.cmd2 || e.cmd, md = e.model || '', cap = cn + (md ? ', ' + md : ''); let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const inm = this.ceInMask(body); if (inm) body = body.replace(inm.text, ' '); let ifs = ''; { const m = body.match(/\s+if\s+(.+)$/); if (m) { ifs = m[1]; body = body.slice(0, m.index); } }
    const toks = body.trim().split(/\s+/).filter(Boolean); let typ = 'float'; if (/^(double|float|long|int|byte)$/i.test(toks[0] || '')) typ = toks.shift().toLowerCase();
    if (!toks.length) return this.ceFail('predict needs a new variable name, for example  predict yhat'); if (toks.length > 1) return this.ceFail('predict creates one variable at a time here: predict ' + toks[0]);
    const nm = toks[0]; if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(nm)) return this.ceFail(nm + ' is not a valid variable name'); if (this._raw.names.includes(nm)) return this.ceFail('variable ' + nm + ' already defined');
    const bin = e.family === 'binomial', pois = e.family === 'poisson' && e.link === 'log', av = e.model === 'pa' ? ['mu', 'rate', 'xb', 'stdp', ...(pois ? ['pr()'] : [])] : x.fe ? bin ? ['pc1', 'pu0', 'xb', 'stdp'] : ['xb', 'stdp', 'nu0', 'iru0'] : bin ? ['xb', 'pr', 'pu0', 'stdp'] : ['xb', 'stdp', ...(x.normal ? ['n'] : []), 'nu0', 'iru0', 'pr0()'], def = av[0];
    const OL = this.ceOptList(opt), noOff = OL.some(o => /^nooff/.test(o.k)), st0 = OL.filter(o => !/^nooff/.test(o.k)); { const q = OL.find(o => o.cap); if (q) return this.ceFail('option ' + q.cap + ' not allowed\n(the names of options are written in small letters:  ' + q.k + ')'); } if (st0.length > 1) return this.ceFail('only one statistic may be specified (' + st0.map(o => o.k).join(', ') + ')');
    const st = st0.length ? st0[0].k + (st0[0].v === true ? '' : '()') : def; if (!av.includes(st)) return this.ceFail((/^sc(o(re?)?)?$/.test(st) || x.clogit && /^(db|dx|gdb|gdx|h|r|rsta)/.test(st) ? 'predict, ' + st + ' is not available after ' + cap + ' here' : 'option ' + st + ' not allowed') + '\n(after ' + cap + ': ' + av.map(k => k.replace('()', '(#)')).join(', ') + '). Nothing was run.');
    const N = this._raw.n, mem = this.ceRowsMask(), mk = this.ceIfMask(ifs, e, true), out = new Float64Array(N).fill(NaN), etaA = new Float64Array(N).fill(NaN); if (inm) for (let i = 0; i < N; i++) mk[i] &= inm.mk[i]; const grp = st === 'pc1' ? this.ceFac(x.id).a : null, sum = new Map();
    let pa = null; if (st === 'pr()' || st === 'pr0()') { const q = String(st0[0].v).split(',').map(t => t.trim()); if (!q[0] || q.length > 2 || q[0] === '.') return this.ceFail(st.slice(0, -1) + st0[0].v + ') is not valid: a count, or two (a,b) with b = . for no upper limit'); pa = q.map(t => { if (t === '.') return () => Infinity; const v = Number(t); if (Number.isFinite(v)) return () => v; const nmV = this.cxVarFind(t); if (!nmV) throw new Error('variable ' + t + ' not found'); const a = this.ceNumA(nmV); return i => a[i]; }); }
    const cdf = (m, c) => { if (c < 0) return 0; if (c === Infinity) return 1; let t = Math.exp(-m), u = t; for (let j = 1; j <= c && j < 1e6; j++) { t *= m / j; u += t; } return m > 700 ? this._E.pChi2(2 * m, 2 * (c + 1)) : Math.min(1, u); };
    for (let i = 0; i < N; i++) {
      if (!mk[i]) continue; const r = this.ceRow(e, i); if (r.some(v => !Number.isFinite(v))) continue; if (e.offset && !noOff && st !== 'iru0' && st !== 'rate' && !Number.isFinite(e.offset[i])) continue;
      let eta = 0; for (let j = 0; j < r.length; j++) eta += r[j] * e.b[j]; const etaO = e.offset && !noOff ? eta + e.offset[i] : eta;
      if (st === 'xb') out[i] = etaO; else if (st === 'stdp') out[i] = Math.sqrt(this.ceQuad(e.V, r)); else if (grp) { if (!this.ceOk(grp[i])) continue; etaA[i] = etaO; const g = sum.get(grp[i]); sum.set(grp[i], g === undefined ? etaO : Math.max(g, etaO)); }
      else if (pa) { const m = Math.exp(etaO), a = pa[0](i), b2 = pa[1] ? pa[1](i) : a; if (!Number.isFinite(a) || a !== Math.floor(a) || a < 0) continue; const b3 = Number.isNaN(b2) ? Infinity : b2; out[i] = pa[1] ? Math.max(0, cdf(m, b3) - cdf(m, a - 1)) : Math.exp(a * etaO - m - this.ceLgam(a + 1)); }
      else out[i] = e.mg.f(st, eta, etaO, i).F[0];
    }
    if (grp) { const tot = new Map(); for (let i = 0; i < N; i++) if (Number.isFinite(etaA[i])) tot.set(grp[i], (tot.get(grp[i]) || 0) + Math.exp(etaA[i] - sum.get(grp[i]))); for (let i = 0; i < N; i++) if (Number.isFinite(etaA[i])) out[i] = Math.exp(etaA[i] - sum.get(grp[i])) / tot.get(grp[i]); }
    const lab = st === 'stdp' ? 'S.E. of the prediction' : pa ? 'Pr(' + e.depvar + (pa.length > 1 ? ' in ' + String(st0[0].v).replace(/\s/g, '') : '=' + st0[0].v) + ')' : e.mg.lab[st] || st, notes = []; let miss = 0; for (let i = 0; i < N; i++) if ((!mem || mem[i]) && !Number.isFinite(out[i])) miss++;
    if (!st0.length) notes.push('(option ' + def + ' assumed; ' + (def === 'pc1' ? 'probability of success given one success within group' : def === 'xb' ? 'linear prediction' : /^(Pr\(|Expon)/.test(lab) ? lab : lab.charAt(0).toLowerCase() + lab.slice(1)) + ')');
    if (st === 'pr' && x.normal) notes.push('(using ' + x.M + ' quadrature points)', ...(e.mg.few && e.mg.few() ? [e.mg.few()] : []));   // build .156
    this.addDerivedCol(nm, { k: 'n', a: out }, lab, 'gen'); if (this.cqSetType) this.cqSetType(nm, typ); if (miss) notes.push('(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)'); this.clearMemo();
    const q = 'df$' + this.cdRq(nm) + ' <- ', id = 'df$' + this.cdRq(x.id), glmer = x.normal, P1 = t => 'predict(m, newdata = df, ' + (glmer ? 're.form = NA, ' : '') + 'type = "' + t + '"' + (x.fe && bin ? ', reference = "zero"' : '') + ')', lp = x.fe && bin ? 'lp' : 'link';
    const rl = pa || st === 'stdp' || noOff || e.offset && /^(iru0|rate)$/.test(st) || !glmer && !x.fe && e.model !== 'pa' ? '' : st === 'xb' ? q + P1(lp) : st === 'pc1' ? 'eta <- ' + P1('lp') + '; ' + q + 'exp(eta) / ave(exp(eta), ' + id + ', FUN = function(z) sum(z, na.rm = TRUE))' : x.fe && bin ? q + 'plogis(' + P1('lp') + ')' : st === 'n' ? q + P1('response') + ' * exp(as.numeric(lme4::VarCorr(m)) / 2)' : st === 'pr' ? 'eta <- ' + P1('link') + '; su <- sqrt(as.numeric(lme4::VarCorr(m))); J <- matrix(0, ' + x.M + ', ' + x.M + '); J[cbind(1:' + (x.M - 1) + ', 2:' + x.M + ')] <- J[cbind(2:' + x.M + ', 1:' + (x.M - 1) + ')] <- sqrt(1:' + (x.M - 1) + '); g <- eigen(J, symmetric = TRUE); ' + q + 'drop(sapply(g$values, function(z) ' + (e.link === 'probit' ? 'pnorm' : 'plogis') + '(eta + su * z)) %*% g$vectors[1, ]^2)' : q + P1('response');
    const rif = rl && ifs && !/e\(\s*sample/i.test(ifs) ? this.xlRif(ifs) : ''; return this.ceDone(s, notes.join('\n'), rl ? rl + (rif ? '; df$' + this.cdRq(nm) + '[!with(df, ' + rif + ')] <- NA' : '') : '# Stata: ' + s + '   (no one-line equivalent in R is written here)', 'predict ' + nm);
  }

  // ---------- e() ----------
  xlEres(e) {
    const x = e.xl, K = e.cols.length, o = {}, put = (k, v) => { if (typeof v === 'number' && Number.isFinite(v)) o[k] = v; }, re = e.model === 're';
    if (e.model === 'pa') { put('N', e.N); put('N_g', x.Ng); put('df_m', e.chi2df); put('chi2', e.chi2); put('p', this._E.pChi2(e.chi2, e.chi2df)); put('df_pear', x.dfp); put('deviance', x.dev); put('dispers', x.dev / x.dfp); put('chi2_dev', x.x2); put('chi2_dis', x.x2 / x.dfp); if (x.nonpd) put('nonpdcorr', 1);   // build .156: the last three
      put('phi', x.phi); put('g_min', x.gmin); put('g_avg', x.gavg); put('g_max', x.gmax); put('rank', e.rank); put('tol', x.tol); put('dif', x.dif); put('rc', 0); return o; }
    put('rank', e.rank); put('N', e.N); put('ic', x.ic); put('k', K); put('k_eq', re ? 2 : 1); put('k_dv', 1); put('converged', 1); put('rc', 0); if (e.G && (re || e.cmd === 'clogit')) put('N_clust', e.G[0]); put('ll', e.ll); put('k_eq_model', 1); put('ll_0', e.ll0); put('df_m', e.chi2df); put('chi2', e.chi2); put('p', this._E.pChi2(e.chi2, e.chi2df)); if (!re && e.family === 'binomial') { put('r2_p', 1 - e.ll / e.ll0); put('N_drop', e.N_drop); put('N_group_drop', e.N_group_drop); }
    if (re) { put('ll_c', e.ll_c); put('chi2_c', x.chi2c); put('k_aux', 1); if (x.normal) { put('n_quad', x.M); put('sigma_u', e.sigma_u); if (x.v1) put('rho', e.sigma_u ** 2 / (e.sigma_u ** 2 + x.v1)); } else put('alpha', e.alpha); }
    if (!x.clogit) { put('N_g', x.Ng); put('g_min', x.gmin); put('g_avg', x.gavg); put('g_max', x.gmax); } return o;
  }
  xlEmac(e, line) {
    const x = e.xl, o = {}, put = (k, v) => { if (v) o[k] = String(v); }, pa = e.model === 'pa', re = e.model === 're', wt = e.w ? /\[\s*(\w+)\s*=\s*([^\]]+)\]/.exec(line || '') : null;
    // build .156: the names Stata lists: predict, user, technique …
    const nok = 'default Pc1 STDP DBeta DX2 GDBeta GDX2 Hat Residuals RSTAndard SCore', ct = e.cmd === 'xtpoisson', bin = e.family === 'binomial', usr = pa ? '' : x.fe ? bin ? 'clogit_lf' : ct ? 'xtps_fe' : '' : !ct || x.normal ? e.cmd + '_d2' : 'xtps_lf';
    put('cmdline', line); put('cmd', e.cmd); put('cmd2', e.cmd2); if (pa) put('marginsnotok', 'SCore STDP'); else if (x.fe && bin) { put('marginsnotok', nok); put('marginsok', 'PU0 XB'); } put('predict', pa ? 'xtgee_p' : x.clogit ? 'clogit_p' : (e.cmd2 || e.cmd) + (re ? '_re_p' : '_fe_p')); if (pa) put('estat_cmd', 'xtgee_estat');
    if (!pa) { if (ct && !x.normal) put('method', 'ml'); put('ml_method', x.fe && bin ? 'e2' : 'd2'); put('deriv_useminbound', 'off'); put('opt', 'moptimize'); put('user', usr); put('technique', 'nr'); put('which', 'max'); }
    if (!pa && e.mg.opt) put('marginsdefault', 'predict(' + e.mg.opt + ')'); put('model', e.model); if (re) { put('distrib', x.normal ? 'Gaussian' : 'Gamma'); if (x.normal) put('intmethod', x.im); }
    if (pa) { put('family', { gaussian: 'Gaussian', igaussian: 'inverse Gaussian', binomial: 'binomial', poisson: 'Poisson', nbinomial: 'negative binomial', gamma: 'gamma' }[e.family]); put('link', e.link === 'power' ? e.power === -1 ? 'reciprocal' : 'power' : e.link); put('corr', x.corr === 'ar1' ? 'AR(1)' : x.corr); put('scale', x.sc); put('tvar', x.t); if (x.nmp) put('nmp', 'nmp'); }
    if (!x.clogit) put('ivar', x.id); if (e.cmd === 'clogit') { put('group', x.id); put('multiple', e.multiple); } put('chi2type', e.chi2type); if (re && Number.isFinite(x.chi2c)) put('chi2_ct', 'LR'); if (wt) { put('wtype', e.wtype); put('wexp', '= ' + wt[2].trim()); } put('offset', e.offName); put('vce', e.vce); put('vcetype', e.vcetype); if (e.clv && !(e.cmd === 'xtpoisson' && !re)) put('clustvar', e.clv[0]); if (!pa) put('title', e.title); put('depvar', e.depvar); put('properties', 'b V'); return o;
  }
  // GM26 console panel limited end
