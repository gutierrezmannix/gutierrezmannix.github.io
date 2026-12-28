  // GM26 console tests begin
  // build .147: the Tests ▾ pages whose logged Stata the console refused now run: anova …, repeated(), xtreg, re
  // vce(robust) (src/engine/lib/multilevel-panel.mjs), zinb, permute, cluster wardslinkage / cluster generate, lasso,
  // elasticnet and ridge with markout and splitsample, and mi. Each prints Stata's layout with the page's numbers.

  // ---------- anova y subject rvar, repeated(rvar) ([R] anova, Repeated-measures ANOVA)
  ckRepeatedSpec(T, O) {
    const rvs = String(O.repeated === true ? '' : O.repeated).trim().split(/\s+/).filter(Boolean);
    if (rvs.length !== 1) return { err: rvs.length ? 'repeated() takes one variable here (designs with two repeated variables are not available). Nothing was run.' : 'repeated() needs the repeated variable, e.g.  repeated(time)' };
    if (T.length !== 3 || T.some(t => /[#|\/]/.test(t))) return { err: 'repeated measures run here for the one-way design:  anova y subject time, repeated(time)  (between-subject factors and nested terms are not available). Nothing was run.' };
    const vs = T.map(t => this.cxVarFind(t.replace(/^i\./i, ''))), bad = T.find((t, i) => !vs[i]); if (bad) return { err: 'variable ' + bad + ' not found' };
    if (!this.cdNum(vs[0])) return { err: vs[0] + ' is a string variable; anova needs a numeric outcome' };
    const rv = this.cxVarFind(rvs[0]); if (!rv || !vs.slice(1).includes(rv)) return { err: 'repeated(' + rvs[0] + '): ' + rvs[0] + ' is not a term in the model' };
    return { y: vs[0], facs: vs.slice(1), rv, subj: vs.slice(1).find(v => v !== rv) };
  }
  // the subjects × levels table, the Greenhouse–Geisser, Huynh–Feldt and Box epsilons, and the adjusted p-values
  ckRepeatedStats(d) {
    const raw = this._raw, mk = this.mask(), ya = this.ceNumA(d.y), sa = this.ceFac(d.subj).a, ra = this.ceFac(d.rv).a, cell = new Map(), subs = [], levs = [], si = new Map(), li = new Map();
    for (let i = 0; i < raw.n; i++) {
      if (mk && !mk[i]) continue; const y = ya[i], s = sa[i], r = ra[i]; if (!Number.isFinite(y) || !this.ceOk(s) || !this.ceOk(r)) continue;
      const ks = String(s), kr = String(r); if (!si.has(ks)) { si.set(ks, subs.length); subs.push(ks); } if (!li.has(kr)) { li.set(kr, levs.length); levs.push(r); }
      const key = ks + '\u0001' + kr; if (cell.has(key)) return { err: 'more than one value for a ' + d.subj + ' in a level of ' + d.rv + ' (' + ks + ', ' + kr + ')' }; cell.set(key, y);
    }
    const n = subs.length, k = levs.length; if (k < 2) return { err: d.rv + ' needs two or more levels' }; if (n < 2) return { err: 'two or more values of ' + d.subj + ' are needed' };
    const Y0 = subs.map(s => levs.map(l => cell.get(s + '\u0001' + String(l)))), full = r => r.every(v => v !== undefined), Y = Y0.filter(full), gap = Y.length < n, nc = Y.length;
    // build .154: subjects with a level missing: Stata tests the terms on all the rows (partial sums of squares) and takes the
    // covariances of the levels from the subjects with every level
    if (nc < 2) return { err: 'the repeated-measures corrections need two or more ' + d.subj + ' with a value in every level of ' + d.rv };
    const m = levs.map((_, j) => Y.reduce((t, r) => t + r[j], 0) / nc), rm = Y.map(r => r.reduce((t, v) => t + v, 0) / k), M = m.reduce((t, v) => t + v, 0) / k;
    let ssR = 0, ssE = 0; m.forEach(v => { ssR += n * (v - M) ** 2; }); Y.forEach((r, i) => r.forEach((v, j) => { ssE += (v - rm[i] - m[j] + M) ** 2; }));
    let df1 = k - 1, df2 = (n - 1) * (k - 1);
    if (gap) { const K = n + k - 1, rows = []; Y0.forEach((r, i) => r.forEach((v, j) => { if (v !== undefined) { const x = new Float64Array(K); x[i] = 1; if (j) x[n + j - 1] = 1; rows.push([x, v]); } })); const rs = q => { const Q = this._E.lsqQR(q); rows.forEach(([x, v]) => Q.add(x.subarray(0, q), v, 1)); const b = Q.solve(1e-11).b; return rows.reduce((t, [x, v]) => { let u = v; for (let j = 0; j < q; j++) u -= x[j] * b[j]; return t + u * u; }, 0); }; ssE = rs(K); ssR = rs(n) - ssE; df2 = rows.length - K; }
    const F = (ssR / df1) / (ssE / df2);
    // the covariance matrix of the k levels across the subjects, double centred: Greenhouse and Geisser's epsilon
    const S = levs.map((_, a) => levs.map((__, b) => Y.reduce((t, r) => t + (r[a] - m[a]) * (r[b] - m[b]), 0) / (nc - 1)));
    const sd = S.reduce((t, r, a) => t + r[a], 0) / k, sAll = S.reduce((t, r) => t + r.reduce((u, v) => u + v, 0), 0) / (k * k), sRow = S.map(r => r.reduce((u, v) => u + v, 0) / k);
    const s2 = S.reduce((t, r) => t + r.reduce((u, v) => u + v * v, 0), 0), gg = k * k * (sd - sAll) ** 2 / ((k - 1) * (s2 - 2 * k * sRow.reduce((t, v) => t + v * v, 0) + k * k * sAll * sAll));
    const hf = (n * (k - 1) * gg - 2) / ((k - 1) * (n - 1 - (k - 1) * gg)), box = 1 / (k - 1), E = this._E, p = e => E.pF(F, e * df1, e * df2);
    return { n, k, df1, df2, F, gg, hf, box, pReg: p(1), pHF: p(Math.min(1, hf)), pGG: p(gg), pBox: p(box) };
  }
  ckRepeatedText(d, r) {
    const R = (v, w) => String(v).padStart(w), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.';
    const L = ['Between-subjects error term:  ' + d.subj, '                     Levels:  ' + String(r.n).padEnd(10) + '(' + (r.n - 1) + ' df)', '     Lowest b.s.e. variable:  ' + d.subj, '', 'Repeated variable: ' + d.rv,
      ' '.repeat(42) + 'Huynh-Feldt epsilon        = ' + R(f4(r.hf), 7)];
    if (r.hf > 1) L.push(' '.repeat(42) + '*Huynh-Feldt epsilon reset to 1.0000');
    L.push(' '.repeat(42) + 'Greenhouse-Geisser epsilon = ' + R(f4(r.gg), 7), ' '.repeat(42) + "Box's conservative epsilon = " + R(f4(r.box), 7), '',
      ' '.repeat(44) + '------------ Prob > F ------------', R('Source', 24) + ' |     df      F    Regular    H-F      G-G      Box', ' '.repeat(14) + '-----------+----------------------------------------------------',
      R(this.abbr(d.rv, 24), 24) + ' |' + R(r.df1, 7) + R(r.F.toFixed(2), 9) + R(f4(r.pReg), 9) + R(f4(r.pHF), 9) + R(f4(r.pGG), 9) + R(f4(r.pBox), 9), R('Residual', 24) + ' |' + R(r.df2, 7), ' '.repeat(14) + '-'.repeat(64));
    return L.join('\n');
  }
  // after anova has logged its table: the repeated-measures part under it (in the same log entry)
  ckRepeatedLog(d) {
    const r = this.ckRepeatedStats(d); if (r.err) throw new Error(r.err);
    const txt = this.ckRepeatedText(d, r), rr = '\n# the repeated-measures corrections (Greenhouse–Geisser, Huynh–Feldt):\nsummary(afex::aov_ez("' + d.subj + '", "' + d.y + '", df, within = "' + d.rv + '"))';
    this.setState(st => { const L = (st.conLog || []).slice(); for (let i = L.length - 1; i >= Math.max(0, L.length - 4); i--) { if (/^anova\b/.test(String(L[i].stata || '').trim())) { L[i] = { ...L[i], ck: undefined, tbl: String(L[i].tbl || '').replace(/\s+$/, '') + '\n\n' + txt + '\n', r: String(L[i].r || '') + rr, res: 'Repeated-measures ANOVA · ' + d.rv + ': F(' + r.df1 + ', ' + r.df2 + ') = ' + r.F.toFixed(2) }; return { conLog: L }; } } return null; });
    this._ckRepeated = r;
  }

  // the commands of this module, from the console (cqRun, after the data commands)
  ckRun(s, w0) {
    if (!this._raw) return false;
    if (this.ntRun) { const r = this.ntRun(s, w0); if (r !== false) return r; }   // build .162: median, signtest, sktest, centile, esize, contract (src/console-nt.js)
    if (w0 === 'zinb' || w0 === 'zip') return this.cdGuard(() => this.ckZinb(s, w0));
    if (/^(permute|permut|permu|perm)$/.test(w0)) return this.cdGuard(() => this.ckPermute(s));
    if (/^(bootstrap|bootstra|bootstr|bootst|boots|bs)$/.test(w0)) return this.cdGuard(() => this.ckBootstrap(s));   // build .153
    if (w0 === 'markout') return this.cdGuard(() => this.ckMarkout(s));
    if (w0 === 'mark') return this.cdGuard(() => this.ckMark(s));   // build .154
    if (w0 === 'mi') return this.cdGuard(() => this.ckMi(s));
    if (w0 === 'splitsample') return this.cdGuard(() => this.ckSplitsample(s));
    if (w0 === 'lasso' || w0 === 'elasticnet') return this.cdGuard(() => this.ckLasso(s, w0));
    if (w0 === 'lassocoef') return this.cdGuard(() => this.ckLassocoef(s));
    if (w0 === 'lassogof') return this.cdGuard(() => this.ckLassogof(s));
    if (w0 === 'lassoknots') return this.cdGuard(() => this.ckLassoknots(s));   // build .154
    if (/^(cluster|clust|clus|clu|cl)$/.test(w0)) { const sub = ((s.match(/^\w+\s+(\w+)/) || [])[1] || '').toLowerCase(), f = /^gen/.test(sub) ? 'ckClusterGen' : /^(k|km|kme|kmea|kmean|kmeans|kmed|kmedi|kmedia|kmedian|kmedians)$/.test(sub) ? 'ckClusterK' : /^(dir|drop|list|use|stop|rename)$/.test(sub) ? 'ckClusterUtil' : ''; if (f) return this.cdGuard(() => { try { return this[f](s, sub); } catch (e) { return this.ckFailRc(s, e); } }); if (this.ckLinkageOf(sub)) return this.cdGuard(() => this.ckClusterRun(s, sub)); }
    return false;
  }
  // build .154: the postestimation commands that also follow a lasso (ceRun asks here first)
  ckPost(s, w0) {
    if (/^pred(i|ic|ict)?$/.test(w0) && this._ckLasso && !this._ceLast) return this.cdGuard(() => this.ckLassoPredict(s));
    if (/^est(i|im|ima|imat|imate|imates)?$/.test(w0)) { const r = this.ckLassoStore(s); if (r) return this.cdGuard(() => r === true ? undefined : r); }
    return false;
  }
  // the rows a command uses: the page's rows, its if and in, and every listed variable present
  ckRowsOf(P, vars) { const mk = this.cdRows(P.ifs, P.inr), cols = vars.map(v => this.ceNumA(v)), rows = []; for (let i = 0; i < this._raw.n; i++) if ((!mk || mk[i]) && cols.every(a => Number.isFinite(a[i]))) rows.push(i); return rows; }
  ckNumList(str, what) {
    const toks = String(str || '').trim().split(/\s+/).filter(Boolean);
    if (toks.some(t => /^(i|c|ib\w*)\.|#/i.test(t))) throw new Error('factor variables (' + toks.find(t => /^(i|c|ib\w*)\.|#/i.test(t)) + ') are not available with ' + what + ' here — generate indicator variables first (tabulate x, generate(d))');
    const L = this.cxVarlist(toks.join(' ')); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found');
    L.vars.forEach(v => { if (!this.cdNum(v)) throw new Error('string variables not allowed in varlist; ' + v + ' is a string variable'); }); return L.vars;
  }

  // ---------- zinb / zip y xvars [if] [in], inflate(zvars | _cons) ([R] zinb, [R] zip): pscl's zero-inflated model, as the
  // Tests ▾ page fits it, in Stata's layout; the LR test is against the model with a constant alone in the count equation
  ckZinb(s, w0) {
    const P = this.cdSplit(s), O = P.O, nb = w0 === 'zinb', E = this._E;
    if (P.wv) return w0 + ' runs unweighted here — drop [' + P.wt + '=' + P.wv + ']';
    const toks = P.body.split(/\s+/).slice(1); if (!toks.length) return 'varlist required';
    const y = this.ckNumList(toks[0], w0)[0], xt = this.ceParseTerms(toks.slice(1)), ik = this.cdHas(O, 'inflate', 2);   // build .153: factor variables and interactions in both equations
    if (!ik || O[ik] === true) return 'option inflate() required';
    const zp = String(O[ik]).split(','), infl = zp[0].trim(), zm = /^\s*off(?:s(?:et?)?)?\s*\(\s*([^()\s]+)\s*\)\s*$/i.exec(zp.slice(1).join(',')); if (zp.length > 1 && !zm) return 'inflate() takes variables and, after a comma, offset(var) here; nothing was run';
    const ek = this.cdHas(O, 'exposure', 3), ok = this.cdHas(O, 'offset', 3); if (ek && ok) return 'only one of offset() and exposure() can be specified';   // build .158: offset() and exposure(), in either equation
    const ov = [ek || ok ? O[ek || ok] : null, zm ? zm[1] : null].map((v, q) => { if (!v) return null; if (v === true) throw new Error('option ' + (ek ? 'exposure' : 'offset') + '() needs a variable'); const n = this.ckNumList(String(v).trim(), w0)[0], a = this.ceNumA(n), ex = !q && ek; return { v: n, a: ex ? Float64Array.from(a, x => (x > 0 ? Math.log(x) : NaN)) : a, name: ex ? 'ln(' + n + ')' : n, kind: ex ? 'exposure' : 'offset', r: ex ? 'log(' + this.cdRq(n) + ')' : this.cdRq(n) }; });
    const zt = /^_cons$/i.test(infl) ? [] : this.ceParseTerms(infl.split(/\s+/)), vs = [...new Set([...xt, ...zt].flatMap(t => t.parts.map(p => p.v)))];
    const bad = Object.keys(O).find(k => !['inflate', 'level', 'nolog', 'nocons', 'exposure', 'offset'].some(a => a.startsWith(k) && k.length >= 2)); if (bad && bad.length > 2 && 'vuong'.startsWith(bad)) return 'Vuong test is not appropriate for testing zero inflation.  Specify option forcevuong to perform the test anyway. (forcevuong is not available here; nothing was run)'; if (bad) return 'option ' + bad + ' is not available with ' + w0 + ' here (irr, vce(), probit and zip are not); nothing was run';
    if (this.cdHas(O, 'nocons', 4)) return 'noconstant is not available with ' + w0 + ' here; nothing was run';
    const lk = this.cdHas(O, 'level', 3), lvl = lk ? Number(O[lk]) : +(100 * (1 - this.alpha())).toFixed(4); if (!(lvl >= 10 && lvl <= 99.99)) return 'level() must be between 10 and 99.99 inclusive';
    const facV = new Set([...xt, ...zt].flatMap(t => t.parts.filter(p => p.f).map(p => p.v))), rows = this.ckRowsOf(P, [y, ...vs.filter(v => !facV.has(v))]).filter(i => [...facV].every(v => this.ceOk(this.ceFac(v).a[i])) && ov.every(o => !o || Number.isFinite(o.a[i]))); if (!rows.length) return 'no observations';
    const ya = this.ceNumA(y), Y = rows.map(i => ya[i]); if (Y.some(v => v < 0 || v !== Math.floor(v))) return y + ' must be a count (nonnegative whole numbers)';
    if (!Y.some(v => v === 0)) return 'invalid dependent variable, minimum count is not zero';
    const smp = new Uint8Array(this._raw.n); rows.forEach(i => { smp[i] = 1; });
    const xc = this.ceColumns(xt, smp).cols, zc = this.ceColumns(zt, smp).cols, xs = xc.filter(c => !c.omit), zs = zc.filter(c => !c.omit), X = rows.map(i => [1, ...xs.map(c => this.ceColVal(c, i))]), Z = rows.map(i => [1, ...zs.map(c => this.ceColVal(c, i))]), [off, ofz] = ov.map(o => rows.map(i => (o ? o.a[i] : 0)));
    for (const [A, cs] of [[X, xs], [Z, zs]]) { const q = E.lsqQR(cs.length + 1); A.forEach(r => q.add(r, 0, 1)); const al = (q.solve(1e-9).aliased || [])[0]; if (al) return cs[al - 1].name + ' is collinear with the other predictors; ' + w0 + ' here needs it left out. Nothing was run.'; }
    const zf = (A, B2, C2, d1, d2, dist, starts) => E.gmLib.count.zeroinfl(A, B2, C2, d1, d2, dist, { polish: true, starts }), m = zf(X, Z, Y, off, ofz, nb ? 'negbin' : 'poisson');   // polished to the maximum Stata reports
    // build .154: alpha at its limit, 0 (no overdispersion): the zip model's estimates, as Stata's, and /lnalpha at -18 with the standard
    // error its flat likelihood gives there, 1/sqrt(-alpha dlnL/dalpha). Stata stops anywhere on that slope (-52 to -16)
    if (nb && m.theta > 1e3) { const z = zf(X, Z, Y, off, ofz, 'poisson'); if (z.loglik >= m.loglik - 1e-6) { const dot = (r, b) => r.reduce((t, v, j) => t + v * b[j], 0); let sc = 0;
      Y.forEach((v, i) => { const mu = Math.exp(off[i] + dot(X[i], z.coefc)), pi = 1 / (1 + Math.exp(-ofz[i] - dot(Z[i], z.coefz))), f0 = (1 - pi) * Math.exp(-mu); sc += v > 0 ? ((v - mu) ** 2 - v) / 2 : f0 / (pi + f0) * mu * mu / 2; });
      if (sc < 0) { const al = Math.exp(-18); Object.assign(m, { coefc: z.coefc, coefz: z.coefz, seZ: z.seZ, seC: [...z.seC, 1 / Math.sqrt(-al * sc)], loglik: z.loglik, theta: 1 / al, converged: z.converged, warnings: z.warnings }); } } }
    if (![...m.coefc, ...m.coefz].every(Number.isFinite) || ![...m.seC, ...m.seZ].every(v => Number.isFinite(v) && v > 0)) throw new Error('the model is not identified (the estimates or their standard errors are not finite); nothing was printed');
    const m0 = xs.length ? zf(rows.map(() => [1]), Z, Y, off, ofz, nb ? 'negbin' : 'poisson', [[Math.log(Y.reduce((a, v) => a + v, 0) / Y.filter(v => v > 0).length) - off.reduce((a, v) => a + v, 0) / off.length, ...m.coefz, ...(nb ? [Math.min(5, Math.log(m.theta))] : [])]]) : null, lr = m0 ? 2 * (m.loglik - m0.loglik) : NaN;
    const R = (v, w) => String(v).padStart(w), N = v => this.fmtN ? this.fmtN(v) : String(v), nz = Y.filter(v => v > 0).length;
    const kx = X[0].length;
    // build .154: the right column as in the Stata 19 log: as wide as its longest value, to column 78; without predictors LR chi2(0) = 0.00
    const HR = [['Number of obs', N(rows.length)], ['Nonzero obs', N(nz)], ['Zero obs', N(rows.length - nz)], ['LR chi2(' + xs.length + ')', (m0 ? Math.max(0, lr) : 0).toFixed(2)], ['Prob > chi2', m0 ? E.pChi2(lr, xs.length).toFixed(4) : '.']], hw = Math.max(...HR.map(r => r[1].length));
    const head = [nb ? 'Zero-inflated negative binomial regression' : 'Zero-inflated Poisson regression', 'Inflation model: logit', '', '', 'Log likelihood = ' + this.stataG(m.loglik).replace(/^(-?)0\./, '$1.')].map((l, i) => l.padEnd(62 - hw) + HR[i][0].padEnd(14) + '= ' + R(HR[i][1], hw));
    // the two equations: each one's coefficient table (factor blocks included) under the equation's name
    const eq = (cs, bb, se, of) => { const cols = [...cs, { name: '_cons', parts: [], omit: '' }], est = cols.map((c, j) => j).filter(j => !cols[j].omit), b = new Float64Array(cols.length), V = cols.map(() => new Float64Array(cols.length)); est.forEach((j, a) => { const at = a === est.length - 1 ? 0 : a + 1; b[j] = bb[at]; V[j][j] = se[at] * se[at]; }); return { depvar: y, cols, b, V, df_r: 0, offName: of && of.name, offKind: of && of.kind }; };
    const tc = this.ceCoefTable(eq(xc, m.coefc, m.seC, ov[0]), { level: lvl }), tz = this.ceCoefTable(eq(zc, m.coefz, m.seZ, ov[1]), { level: lvl }), wide = tc[0].length > 78 || tz[0].length > 78, W = wide ? 13 : 12, grow = t => wide && t[0].length === 78 ? t.map(l => /^-+$/.test(l) || /^-+\+/.test(l) ? '-' + l : ' ' + l) : t, C = grow(tc), Zt = grow(tz), sep = C[2], rule = C[0];
    const G0 = v => this.stataG(v), cr = E.critInv(1 - lvl / 100, 0), anc = (lab, b, se, lo, hi) => R(lab, W) + ' |' + R(G0(b), 11) + R(G0(se), 11) + ' '.repeat(17) + R(G0(lo), 13) + R(G0(hi), 12);
    const tbl = [rule, C[1], sep, this.abbr(y, 12).padEnd(W + 1) + '|', ...C.slice(3, -1), sep, 'inflate'.padEnd(W + 1) + '|', ...Zt.slice(3, -1)];
    if (nb) { const la = -Math.log(m.theta), sl = m.seC[kx], t = la / sl, al = Math.exp(la);   // Stata tests /lnalpha too in this table
      tbl.push(sep, R('/lnalpha', W) + ' |' + R(G0(la), 11) + R(G0(sl), 11) + R(t.toFixed(2), 9) + R(E.pZ(t).toFixed(3), 8) + R(G0(la - cr * sl), 13) + R(G0(la + cr * sl), 12), sep, anc('alpha', al, al * sl, Math.exp(la - cr * sl), Math.exp(la + cr * sl))); }
    tbl.push(rule);
    const notes = [!m.converged ? 'convergence not achieved' : '', ...(m.warnings || [])].filter(Boolean).map(t => 'note: ' + t);
    const txt = [...notes, ...head, '', ...tbl].join('\n');
    this._ceLast = null;   // predict and test after zinb are not available here; the earlier model's are cleared
    const rx = ts => ts.map(t => t.parts.map(p => p.f ? 'factor(' + p.v + ')' : p.v).join(':')).join(' + ') || '1', rr = this.crIf(this.crZi(this.cdRq(y), rx(xt), rx(zt), nb, lvl, xs.length, nb && m.theta > 1e3, ov.map(o => o && o.r), m.from || m0 && m0.from === 1 || m.seZ.some(v => v > 5) ? [m, m0].map(z => z && [...z.coefc, ...z.coefz, ...(nb && !(m.theta > 1e3) ? [-Math.log(z.theta)] : [])]) : null), P.ifs);
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: txt + '\n', res: (nb ? 'Zero-inflated negative binomial' : 'Zero-inflated Poisson') + ' · N = ' + rows.length });
    this.cdOk(s);
  }

  // ---------- build .153: bootstrap and permute with the commands below. ckStat() reads the command after the colon and
  // returns { cmd, esample (Stata's command sets e(sample)), rows (the rows of its if and in), fit(rows, cur) }, where
  // fit() gives r(), e() and the coefficients for any list of rows (with repeats); cur replaces the permuted variable's
  // values. summarize [, detail meanonly] · ttest (by(), x == y, x == #) · ranksum, by() · correlate / pwcorr of two
  // variables · tabulate a b, chi2 · anova (partial sums of squares) · regress, logit, logistic, probit, poisson
  ckStat(inner, pv, nodrop) {
    const w = (inner.match(/^[A-Za-z_]\w*/) || [''])[0].toLowerCase(), P = this.cdSplit(inner), O = P.O, E = this._E, N0 = this._raw.n, toks = P.body.split(/\s+/).slice(1).filter(Boolean), is = (full, min) => full.startsWith(w) && w.length >= min;
    const list = 'summarize, ttest, ranksum, correlate, pwcorr, tabulate, anova, regress, logit, logistic, probit and poisson';
    const cmd = [['summarize', 2], ['ttest', 3], ['ranksum', 5], ['correlate', 3], ['pwcorr', 6], ['tabulate', 2], ['anova', 5], ['regress', 3], ['logit', 5], ['logistic', 8], ['probit', 6], ['poisson', 4]].find(([f, m]) => is(f, m)); if (!cmd) throw new Error((w || 'the command after the colon') + ' cannot be resampled here; the commands are ' + list + '. Nothing was run.');
    if (P.wv) throw new Error('weights not allowed in the command after the colon'); const C = cmd[0], find = v => { const r = this.cxVarFind(v); if (!r) throw new Error('variable ' + v + ' not found'); return r; }, bad = (...ok) => { const k = Object.keys(O).find(k => !ok.some(a => a.startsWith(k) && k.length >= Math.min(3, a.length))); if (k) throw new Error('option ' + k + ' is not available with ' + C + ' here. Nothing was run.'); };
    // the rows: if and in (as if they had been dropped); an if about the permuted variable itself is applied again to its
    // permuted values when nodrop is given
    let dyn = null; const mk = this.cdRows(P.ifs, P.inr), rows = [];
    if (pv && nodrop && P.ifs) { if (new RegExp('\\b' + pv + '\\b').test(P.ifs)) { const ot = (P.ifs.match(/[A-Za-z_]\w*/g) || []).filter(v => v !== pv && this._raw.names.includes(v)); if (ot.length) throw new Error('nodrop with an if about ' + pv + ' and ' + ot[0] + ' is not available here. Nothing was run.');
      const a = this.ceFac(pv).a; dyn = new Map(); for (let i = 0; i < N0; i++) dyn.set(a[i], !!mk[i]); } else { dyn = null; } }
    const base = nodrop ? this.mask() : mk; for (let i = 0; i < N0; i++) if (!base || base[i]) rows.push(i);
    const stat0 = nodrop && P.ifs && !dyn ? mk : null, on = (i, cur) => (!stat0 || stat0[i]) && (!dyn || dyn.get(cur ? cur[i] : this.ceFac(pv).a[i]));
    const num = v => { const a = this.ceNumA(v); return cur => v === pv && cur ? cur : a; }, fac = v => { const a = this.ceFac(v).a; return cur => v === pv && cur ? cur : a; }, S = { cmd: C, word: w, rows, esample: false, vars: [] };
    const mvs = (x) => { const n = x.length; let s = 0; for (let i = 0; i < n; i++) s += x[i]; const m = s / n; let q = 0; for (let i = 0; i < n; i++) q += (x[i] - m) ** 2; return { n, s, m, v: q / (n - 1), q }; };
    if (C === 'summarize') {
      bad('detail', 'meanonly', 'format', 'separator'); if (!toks.length) throw new Error('varlist required'); const L = this.cxVarlist(toks.join(' ')); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); const v = L.vars[L.vars.length - 1], g = num(v), det = this.cdHas(O, 'detail', 1), mo = this.cdHas(O, 'meanonly', 4); S.vars = [v];
      S.fit = (R, cur) => { const a = g(cur), x = []; for (const i of R) if (Number.isFinite(a[i]) && on(i, cur)) x.push(a[i]); const r = { N: x.length, sum_w: x.length }; if (!x.length) return { r }; const t = mvs(x); r.sum = t.s; r.mean = t.m; let lo = x[0], hi = x[0]; for (const z of x) { if (z < lo) lo = z; if (z > hi) hi = z; } r.min = lo; r.max = hi;
        if (!mo) { r.Var = t.v; r.sd = Math.sqrt(t.v); } if (det) { const s = Float64Array.from(x).sort(), n = s.length; for (const p of [1, 5, 10, 25, 50, 75, 90, 95, 99]) { const k = p * n / 100, q = Math.floor(k + 1e-9); r['p' + p] = Math.abs(k - q) < 1e-9 ? (s[q - 1] + s[Math.min(q, n - 1)]) / 2 : s[q]; }
          let m3 = 0, m4 = 0; for (const z of x) { const d = z - t.m; m3 += d ** 3; m4 += d ** 4; } const m2 = t.q / n; r.skewness = m3 / n / m2 ** 1.5; r.kurtosis = m4 / n / m2 ** 2; } return { r }; };
    } else if (C === 'ttest' || C === 'ranksum') {
      const body = toks.join(' '), eq = C === 'ttest' ? body.match(/^(\S+)\s*==\s*(\S+)$/) : null, uneq = Object.keys(O).some(k => /^une/.test(k) || k === 'welch'), wel = !!O.welch, unp = !!this.cdHas(O, 'unpaired', 4);
      if (C === 'ttest') bad('by', 'unequal', 'welch', 'level', 'unpaired', 'reverse'); else bad('by', 'exact', 'porder'); if (O.reverse) throw new Error('option reverse is not available with ttest here. Nothing was run.');
      const two = (x1, x2) => { const a = mvs(x1), b = mvs(x2), r = { N_1: a.n, N_2: b.n, mu_1: a.m, mu_2: b.m, sd_1: Math.sqrt(a.v), sd_2: Math.sqrt(b.v) }, v1 = a.v / a.n, v2 = b.v / b.n, un = uneq || wel, se = un ? Math.sqrt(v1 + v2) : Math.sqrt((a.q + b.q) / (a.n + b.n - 2) * (1 / a.n + 1 / b.n));
        const df = wel ? -2 + (v1 + v2) ** 2 / (v1 ** 2 / (a.n + 1) + v2 ** 2 / (b.n + 1)) : un ? (v1 + v2) ** 2 / (v1 ** 2 / (a.n - 1) + v2 ** 2 / (b.n - 1)) : a.n + b.n - 2; return tt(r, (a.m - b.m) / se, se, df); };
      const tt = (r, t, se, df) => { const p2 = E.pT(t, df); Object.assign(r, { t, se, df_t: df, p: p2, p_l: t > 0 ? 1 - p2 / 2 : p2 / 2 }); r.p_u = 1 - r.p_l; return r; };
      if (eq) { const y1 = find(eq[1]), g1 = num(y1), cst = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(eq[2]) ? Number(eq[2]) : null; S.vars = [y1]; let g2 = null; if (cst === null) { const y2 = find(eq[2]); S.vars.push(y2); g2 = num(y2); }
        S.fit = (R, cur) => { const a = g1(cur); if (cst !== null) { const x = []; for (const i of R) if (Number.isFinite(a[i]) && on(i, cur)) x.push(a[i]); const s = mvs(x), se = Math.sqrt(s.v / s.n); return { r: tt({ N_1: s.n, mu_1: s.m, sd_1: Math.sqrt(s.v) }, (s.m - cst) / se, se, s.n - 1) }; }
          const b = g2(cur); if (unp || uneq) { const x = [], z = []; for (const i of R) if (on(i, cur)) { if (Number.isFinite(a[i])) x.push(a[i]); if (Number.isFinite(b[i])) z.push(b[i]); } return { r: two(x, z) }; }
          const x = [], z = [], d = []; for (const i of R) if (Number.isFinite(a[i]) && Number.isFinite(b[i]) && on(i, cur)) { x.push(a[i]); z.push(b[i]); d.push(a[i] - b[i]); } const s = mvs(d), se = Math.sqrt(s.v / s.n), p = mvs(x), q = mvs(z); return { r: tt({ N_1: s.n, N_2: s.n, mu_1: p.m, mu_2: q.m, sd_1: Math.sqrt(p.v), sd_2: Math.sqrt(q.v), sd: Math.sqrt(s.v) }, s.m / se, se, s.n - 1) }; }; }
      else {
        if (toks.length !== 1 || !O.by) throw new Error(C + ' needs a variable and by(group)' + (C === 'ttest' ? ', or  x == y  or  x == #' : '')); const y = find(toks[0]), by = find(String(O.by).trim()), gy = num(y), gb = fac(by); S.vars = [y, by];
        const lv = [...new Set(rows.filter(i => on(i) && Number.isFinite(gy()[i]) && this.ceOk(gb()[i])).map(i => gb()[i]))].sort((a, b) => typeof a === 'number' && typeof b === 'number' ? a - b : String(a) < String(b) ? -1 : 1); if (lv.length !== 2) throw new Error(lv.length > 2 ? 'more than 2 groups found, only 2 allowed' : lv.length + ' group' + (lv.length === 1 ? '' : 's') + ' found, 2 required');
        S.fit = (R, cur) => { const a = gy(cur), g = gb(cur), x = [], z = []; for (const i of R) if (Number.isFinite(a[i]) && on(i, cur)) { if (g[i] === lv[0]) x.push(a[i]); else if (g[i] === lv[1]) z.push(a[i]); }
          if (C === 'ttest') return { r: two(x, z) }; const n1 = x.length, n2 = z.length, N = n1 + n2, Y = Float64Array.from([...x, ...z]), ord = Array.from({ length: N }, (_, i) => i).sort((p, q) => Y[p] - Y[q]); let so = 0, tie = 0;
          for (let p = 0; p < N;) { let q = p; while (q + 1 < N && Y[ord[q + 1]] === Y[ord[p]]) q++; const rr = (p + q + 2) / 2, t = q - p + 1; for (let c = p; c <= q; c++) if (ord[c] < n1) so += rr; tie += t * t * t - t; p = q + 1; }
          const ex = n1 * (N + 1) / 2, va = n1 * n2 * (N + 1) / 12 - n1 * n2 * tie / (12 * N * (N - 1)), zz = (so - ex) / Math.sqrt(va); return { r: { N: N, N_1: n1, N_2: n2, sum_obs: so, sum_exp: ex, Var_a: va, z: zz, p: E.pZ(zz) } }; }; }
    } else if (C === 'correlate' || C === 'pwcorr') {
      bad('covariance', 'obs', 'sig', 'star', 'print'); if (toks.length !== 2) throw new Error(C + ' takes two variables here (r(rho))'); const a0 = find(toks[0]), b0 = find(toks[1]), ga = num(a0), gb = num(b0); S.vars = [a0, b0];
      S.fit = (R, cur) => { const a = ga(cur), b = gb(cur), x = [], z = []; for (const i of R) if (Number.isFinite(a[i]) && Number.isFinite(b[i]) && on(i, cur)) { x.push(a[i]); z.push(b[i]); } const p = mvs(x), q = mvs(z); let c = 0; for (let i = 0; i < x.length; i++) c += (x[i] - p.m) * (z[i] - q.m); return { r: { N: x.length, rho: c / Math.sqrt(p.q * q.q), Var_1: p.v, Var_2: q.v, cov_12: c / (x.length - 1) } }; };
    } else if (C === 'tabulate') {
      bad('chi2', 'row', 'column', 'cell', 'nofreq', 'expected', 'nolabel'); if (toks.length !== 2 || !this.cdHas(O, 'chi2', 2)) throw new Error('tabulate a b, chi2  is available after the colon here (r(chi2), r(p), r(N))'); const a0 = find(toks[0]), b0 = find(toks[1]), ga = fac(a0), gb = fac(b0); S.vars = [a0, b0];
      S.fit = (R, cur) => { const a = ga(cur), b = gb(cur), A = new Map(), B = new Map(), n = new Map(); let N = 0; for (const i of R) if (this.ceOk(a[i]) && this.ceOk(b[i]) && on(i, cur)) { N++; A.set(a[i], (A.get(a[i]) || 0) + 1); B.set(b[i], (B.get(b[i]) || 0) + 1); let m = n.get(a[i]); if (!m) n.set(a[i], m = new Map()); m.set(b[i], (m.get(b[i]) || 0) + 1); }
        let c = 0; for (const [p, np] of A) for (const [q, nq] of B) { const e = np * nq / N, o = (n.get(p).get(q) || 0); c += (o - e) ** 2 / e; } const df = (A.size - 1) * (B.size - 1); return { r: { N, r: A.size, c: B.size, chi2: c, p: E.pChi2(c, df) } }; };
    } else {
      // the estimation commands: one design from the rows of the command, refitted with each row's count as its weight
      S.esample = true; const an = C === 'anova'; let sp;
      if (an) { bad('partial'); if (toks.length < 2) throw new Error('anova needs the outcome and at least one factor'); if (toks.slice(1).some(t => /[#|/*]/.test(t))) throw new Error('interactions and nested terms are not available with anova after the colon here. Nothing was run.'); sp = this.ceSpecOf('anova ' + toks[0] + ' ' + toks.slice(1).map(t => /^[ic]\./i.test(t) ? t : 'i.' + t).join(' ')); }
      else { sp = this.ceSpecOf(inner); this.ceCheckOpts(sp, C, ['nolog', 'nolo', 'level', 'l', 'or', 'coef', 'irr', /^nohead/, /^nocon/]); if (sp.toks.length < 1) throw new Error('varlist required'); }
      sp.ifs = P.ifs; sp.inm = P.inr ? { mk: this.cdRows('', P.inr) } : null; const nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, D = this.ceDesign(sp, { rm: !/^(regress|anova)$/.test(C), cons: !nocons }), fam = C === 'poisson' ? 'poisson' : /^(regress|anova)$/.test(C) ? 'gaussian' : 'binomial', link = C === 'probit' ? 'probit' : C === 'poisson' ? 'log' : fam === 'binomial' ? 'logit' : 'identity';
      if (fam === 'binomial') { this.cePerfect(D); for (let i = 0; i < D.y.length; i++) D.y[i] = D.y[i] !== 0 ? 1 : 0; if (D.y.every(v => v === D.y[0])) throw new Error('outcome does not vary'); } if (fam === 'poisson' && D.y.some(v => v < 0)) throw new Error(D.dep + ' must be greater than or equal to zero');
      S.rows = D.rows.slice(); S.D = D; S.sp = sp; S.dep = D.dep; S.vars = [D.dep, ...new Set(D.terms.flatMap(t => t.parts.map(p => p.v)))]; const at = new Int32Array(N0).fill(-1); D.rows.forEach((i, r) => { at[i] = r; }); const k = D.est.length, X = D.X, y = D.y, n = X.length, pc = D.est.map((j, a) => D.cols[j].parts.some(p => p.v === pv) ? a : -1).filter(a => a >= 0);
      const chol = (A, b, m) => { const p = b.length, L = A.map(r => Float64Array.from(r)); for (let j = 0; j < p; j++) { let s = L[j][j]; const d0 = s; for (let q = 0; q < j; q++) s -= L[j][q] * L[j][q]; if (!(s > 1e-11 * d0) || !(d0 > 0)) return null; L[j][j] = Math.sqrt(s); for (let i = j + 1; i < p; i++) { let v = L[i][j]; for (let q = 0; q < j; q++) v -= L[i][q] * L[j][q]; L[i][j] = v / L[j][j]; } }
        const sol = v => { const z = Float64Array.from(v); for (let i = 0; i < p; i++) { for (let q = 0; q < i; q++) z[i] -= L[i][q] * z[q]; z[i] /= L[i][i]; } for (let i = p - 1; i >= 0; i--) { for (let q = i + 1; q < p; q++) z[i] -= L[q][i] * z[q]; z[i] /= L[i][i]; } return z; }; return m ? { b: sol(b), inv: Array.from({ length: p }, (_, j) => sol(Float64Array.from({ length: p }, (__, i) => i === j ? 1 : 0))) } : { b: sol(b) }; };
      const ls = (XX, yy, W, idx, inv) => { const p = idx.length, A = Array.from({ length: p }, () => new Float64Array(p)), b = new Float64Array(p); let sw = 0, sy = 0; for (let r = 0; r < n; r++) { const c = W[r]; if (!c) continue; const x = XX[r]; sw += c; sy += c * yy[r]; for (let i = 0; i < p; i++) { const v = c * x[idx[i]]; if (!v) continue; b[i] += v * yy[r]; const Ai = A[i]; for (let q = 0; q <= i; q++) Ai[q] += v * x[idx[q]]; } } for (let i = 0; i < p; i++) for (let q = 0; q < i; q++) A[q][i] = A[i][q];
        const s = chol(A, b, inv); if (!s) return null; let rss = 0, tss = 0; const m = nocons ? 0 : sy / sw; for (let r = 0; r < n; r++) { const c = W[r]; if (!c) continue; let e = yy[r]; const x = XX[r]; for (let i = 0; i < p; i++) e -= x[idx[i]] * s.b[i]; rss += c * e * e; tss += c * (yy[r] - m) ** 2; } return { b: s.b, inv: s.inv, rss, tss, N: sw }; };
      let b0 = null; const all = D.est.map((_, a) => a), consAt = D.est.findIndex(j => !D.cols[j].parts.length), one = n => ({ X: Array.from({ length: n }, () => Float64Array.of(1)) });
      S.fit = (R, cur, withV) => { const W = new Float64Array(n); for (const i of R) if (at[i] >= 0) W[at[i]]++; let XX = X, yy = y;
        if (cur) { if (D.dep === pv) yy = Float64Array.from(D.rows, i => fam === 'binomial' ? (Number(cur[i]) !== 0 ? 1 : 0) : Number(cur[i])); if (pc.length) XX = X.map((x, r) => { const z = Float64Array.from(x), ov = { [pv]: cur[D.rows[r]] }; for (const a of pc) z[a] = this.ceColVal(D.cols[D.est[a]], D.rows[r], ov); return z; }); }
        if (fam === 'gaussian') { const f = ls(XX, yy, W, all, withV || S.needSe); if (!f) return null; const dm = k - (nocons ? 0 : 1), dr = f.N - k, s2 = f.rss / dr, e = { N: f.N, df_m: dm, df_r: dr, rss: f.rss, mss: f.tss - f.rss, r2: 1 - f.rss / f.tss, r2_a: 1 - (f.rss / dr) / (f.tss / (f.N - (nocons ? 0 : 1))), rmse: Math.sqrt(s2), F: (f.tss - f.rss) / dm / s2, ll: -0.5 * f.N * (Math.log(2 * Math.PI) + Math.log(f.rss / f.N) + 1) };
          if (an) D.terms.forEach((t, q) => { const idx = all.filter(a => D.cols[D.est[a]].term !== t), g = idx.length < all.length ? ls(XX, yy, W, idx) : null; const df = all.length - idx.length; e['df_' + (q + 1)] = df; e['ss_' + (q + 1)] = g ? g.rss - f.rss : 0; e['F_' + (q + 1)] = g ? (g.rss - f.rss) / df / s2 : NaN; }); return { e, b: f.b, V: f.inv ? f.inv.map(r => r.map(v => v * s2)) : null }; }
        // Newton from the full-sample estimates; the counts are weights
        const keep = []; for (let r = 0; r < n; r++) if (W[r]) keep.push(r); const Dw = { X: keep.map(r => XX[r]), y: keep.map(r => yy[r]), w: keep.map(r => W[r]) }; if (fam === 'binomial' && Dw.y.every(v => v === Dw.y[0])) return null;
        const f = this.ceGlmF(Dw, fam, link, null, null, null, false, 0); let r; try { if (b0 && !cur) { r = this.ceNewton(f, b0, 60); if (!r.conv) return null; r = { b: r.th, ll: r.ll, H: r.H, conv: true }; } else { r = this.ceGlmFit(Dw, fam, link, null, null, null, 0); if (!r.conv) return null; } } catch (er) { return null; } if (r.b.some(v => !Number.isFinite(v) || Math.abs(v) > 1e6)) return null; if (!b0 && !cur) b0 = r.b;
        const N = Dw.w.reduce((t, v) => t + v, 0), e = { N, ll: r.ll, df_m: k - (nocons ? 0 : 1) }; if (S.needNull || withV) { const f0 = this.ceGlmFit({ X: one(keep.length).X, y: Dw.y, w: Dw.w }, fam, link, null, null, null, 0); e.ll_0 = f0.ll; e.chi2 = 2 * (r.ll - f0.ll); e.r2_p = 1 - r.ll / f0.ll; }
        let V = null; if (withV || S.needSe) { const iv = this.ceInvsym(r.H.map(q => Array.from(q, v => -v))); V = iv.inv; } return { e, b: r.b, V }; };
    }
    return S;
  }
  // the statistics of a bootstrap or a permute: [name =] (expression) or [name =] r(x) | e(x) | _b[x] | _se[x] | exp(…) …;
  // _b and _se alone are every coefficient (or standard error)
  ckExps(txt, S, pre) {
    const out = []; let rest = String(txt || '').trim(), q = 0; const D = S.D, coefs = D ? D.est.map((j, a) => ({ a, c: D.cols[j] })) : [];
    const coefOf = nm => { const t = nm.trim(), v0 = t.replace(/^(c|i)\./i, ''), c = coefs.find(o => o.c.name === t) || coefs.find(o => o.c.name === v0) || coefs.find(o => { const v = this.cxVarFind(v0); return v && o.c.name === v; }); if (!c) throw new Error('[' + t + '] not found'); return c.a; };
    if (!rest) { if (!S.esample || S.cmd === 'anova') throw new Error('an expression list is required with ' + S.cmd + ', e.g.  ' + ({ summarize: 'mean = r(mean)', ttest: 't = r(t)', ranksum: 'z = r(z)', anova: 'F = e(F)' }[S.cmd] || 'rho = r(rho)')); rest = '_b'; }
    while (rest) {
      let m = rest.match(/^\(([A-Za-z_]\w*)\s*:\s*([^()]*(?:\([^()]*\)[^()]*)*)\)\s*/); if (m) throw new Error('equation names, (' + m[1] + ': …), are not available here. Nothing was run.');
      m = rest.match(/^(_b|_se)(?:\[\])?(?=\s|$)\s*/); if (m) { if (!D) throw new Error(m[1] + ' needs an estimation command after the colon'); if (m[1] === '_se') S.needSe = true; coefs.forEach(o => out.push({ name: m[1] + '_' + o.c.name.replace(/\W+/g, '_'), e: m[1] + '[' + o.c.name + ']', f: m[1] === '_b' ? x => x.b[o.a] : x => Math.sqrt(x.V[o.a][o.a]), coef: m[1] === '_b' ? o.a : undefined })); rest = rest.slice(m[0].length); continue; }
      let name = ''; m = rest.match(/^([A-Za-z_]\w*)\s*=\s*/); if (m) { name = m[1]; rest = rest.slice(m[0].length); }
      let d = 0, j = 0; for (; j < rest.length; j++) { const c = rest[j]; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (!d && /\s/.test(c)) break; } if (d || !j) throw new Error('unbalanced parentheses in ' + rest); const e = rest.slice(0, j); rest = rest.slice(j).trim(); q++;
      out.push({ name: name || pre + q, e: e.replace(/^\(([\s\S]*)\)$/, (a, b) => { let k = 0; for (const c of b) { if (c === '(') k++; else if (c === ')' && --k < 0) return a; } return b; }), f: this.ckExpr(e, S, coefOf) });
    }
    if (new Set(out.map(o => o.name)).size < out.length) throw new Error('duplicate names in the expression list'); return out;
  }
  // an expression of r(), e(), _b[] and _se[]: numbers, + − * / ^, parentheses and the functions exp ln log sqrt abs …
  ckExpr(src, S, coefOf) {
    let i = 0; const sp = () => { while (/\s/.test(src[i] || '')) i++; }, err = () => { throw new Error('cannot read the expression ' + src); }, F = { exp: Math.exp, ln: Math.log, log: Math.log, log10: Math.log10, sqrt: Math.sqrt, abs: Math.abs, tanh: Math.tanh, atanh: Math.atanh, invlogit: x => 1 / (1 + Math.exp(-x)), logit: x => Math.log(x / (1 - x)), normal: x => this.cePhi(x) };
    const num = () => { sp(); if (src[i] === '(') { i++; const v = add(); sp(); if (src[i++] !== ')') err(); return v; } if (src[i] === '-') { i++; const v = pow(); return x => -v(x); } if (src[i] === '+') { i++; return pow(); }
      let m = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(src.slice(i)); if (m) { i += m[0].length; const v = +m[0]; return () => v; }
      if ((m = /^([re])\(\s*(\w+)\s*\)/.exec(src.slice(i)))) { i += m[0].length; const k = m[2], w = m[1]; if (w === 'e' && /^(ll_0|chi2|r2_p)$/.test(k)) S.needNull = true; return x => { const o = x[w]; if (!o || !(k in o)) { const z = new Error(w + '(' + k + ') is not set by ' + S.cmd + ' here'); z.ck = 1; throw z; } return o[k]; }; }
      if ((m = /^_(b|se)\[([^\]]+)\]/.exec(src.slice(i)))) { i += m[0].length; if (!S.D) throw new Error('_' + m[1] + '[] needs an estimation command after the colon'); const a = coefOf(m[2]); if (m[1] === 'se') { S.needSe = true; return x => Math.sqrt(x.V[a][a]); } return x => x.b[a]; }
      if ((m = /^([A-Za-z]\w*)\s*\(/.exec(src.slice(i))) && F[m[1]]) { i += m[0].length; const v = add(), g = F[m[1]]; sp(); if (src[i++] !== ')') err(); return x => g(v(x)); } return err(); };
    const pow = () => { let v = num(); sp(); while (src[i] === '^') { i++; const a = v, b = num(); v = x => Math.pow(a(x), b(x)); sp(); } return v; }, mul = () => { let v = pow(); sp(); while (src[i] === '*' || src[i] === '/') { const o = src[i++], a = v, b = pow(); v = o === '*' ? x => a(x) * b(x) : x => a(x) / b(x); sp(); } return v; }, add = () => { let v = mul(); sp(); while (src[i] === '+' || src[i] === '-') { const o = src[i++], a = v, b = mul(); v = o === '+' ? x => a(x) + b(x) : x => a(x) - b(x); sp(); } return v; };
    const v = add(); sp(); if (i < src.length) err(); return v;
  }
  // Stata's dots: one for every replication (or every st), x for one that failed, the number after every tenth, wrapped at
  // the 80th column in the middle of anything
  ckDots(label, reps, st, bad) {
    let t = label + ' (' + this.fmtN(reps) + '): ', k = 0; for (let r = st; r <= reps; r += st) { k++; t += k % 10 === 0 ? this.fmtN(r) : bad && bad[r - 1] ? 'x' : '.'; } if (reps % st) t += '.'; t += ' done';
    const L = [t.slice(0, 80)]; for (let i = 80; i < t.length; i += 78) L.push('> ' + t.slice(i, i + 78)); return L;
  }
  // the parts of  prefix explist, options: command  (the colon outside parentheses)
  ckPrefix(s) { let d = 0, q = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '"') q = !q; if (q) continue; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (c === ':' && !d) { const pre = s.slice(0, i), cm = this.ckAt0(pre, /^,/); return { head: (cm >= 0 ? pre.slice(0, cm) : pre).trim().replace(/^\S+\s*/, ''), O: this.ckOpts(cm >= 0 ? pre.slice(cm + 1) : ''), inner: s.slice(i + 1).trim().replace(/\s+/g, ' ') }; } } return null; }
  // rseed(#) (seed(), the older name) or the random numbers where they are
  ckSeedOf(O, k) { const sd = O.rseed !== undefined ? O.rseed : O.seed; if (sd === undefined) return undefined; const v = Number(sd); if (!(Number.isInteger(v) && v >= 0)) throw new Error('rseed() must be a nonnegative integer'); return v; }
  ckLvl(O) { const l = O.level === undefined ? +(100 * (1 - this.alpha())).toFixed(4) : Number(O.level); if (!(l >= 10 && l <= 99.99)) throw new Error('level() must be between 10 and 99.99 inclusive'); return l; }

  // ---------- bootstrap [explist] [, reps() …]: command ([R] bootstrap): the rows are drawn with replacement as R's boot()
  // draws them (the Bootstrap page's numbers), so the replicates differ from Stata's with the same seed. Standard errors,
  // percentiles and the bias correction follow Methods and formulas; the acceleration (a jackknife) only with bca.
  // regress, logit, logistic, probit or poisson …, vce(bootstrap[, reps(#) rseed(#) strata() cluster() bca …]) is that bootstrap
  ckVceBoot(s) {
    const m = s.match(/^(reg\w*|logit|logistic|probit|pois\w*)\s/i); if (!m || !/\bvce\(\s*boot/i.test(s)) return false; const at = this.ckAt0(s, /^,/); if (at < 0) return false;
    const O = this.ckOpts(s.slice(at + 1)), v = String(O.vce || '').match(/^boot(?:s(?:t(?:r(?:a(?:p)?)?)?)?)?\s*(?:,([\s\S]*))?$/i); if (!v) return false; const rest = Object.keys(O).filter(k => k !== 'vce' && k !== 'level').map(k => k + (O[k] === true ? '' : '(' + O[k] + ')')).join(' ');
    return this.cdGuard(() => this.ckBootstrap('bootstrap, ' + (v[1] || '') + (O.level !== undefined ? ' level(' + O.level + ')' : '') + ': ' + s.slice(0, at).trim() + (rest ? ', ' + rest : ''), s));
  }
  ckBootstrap(s, typed) {
    const U = this.ckPrefix(s); if (!U) return 'bootstrap: use  bootstrap m = r(mean), reps(1000) rseed(1): summarize y   or   bootstrap, reps(100): regress y x';
    const O = U.O, okO = ['reps', 'rseed', 'seed', 'strata', 'cluster', 'size', 'level', 'bca', 'ties', 'mse', 'nodots', 'dots', 'nowarn', 'nowarning', 'noheader', 'nolegend', 'notable', 'title', 'verbose', 'force', 'nodrop', 'eform', 'or', 'irr'], bad = Object.keys(O).find(k => !okO.some(a => a === k || (a.startsWith(k) && k.length >= 3))); if (bad) return 'option ' + bad + (O[bad] === true ? '' : '()') + ' is not available with bootstrap here. Nothing was run.';
    const has = f => Object.keys(O).find(k => k === f || (f.startsWith(k) && k.length >= 3)), get = f => { const k = has(f); return k ? O[k] : undefined; }, S = this.ckStat(U.inner, null, !!has('nodrop')), X = this.ckExps(U.head, S, '_bs_'), D = this._E.gmLib.dist, R = (v, w) => String(v).padStart(w), G = v => Number.isFinite(v) ? this.stataG(v) : '.';
    const reps = get('reps') === undefined ? 50 : Number(get('reps')); if (!(Number.isInteger(reps) && reps >= 2 && reps <= 50000)) return 'reps() must be an integer from 2 to 50,000 here'; const lvl = this.ckLvl(O), sdv = this.ckSeedOf(O), al = 1 - lvl / 100;
    const vl = t => { const L = this.cxVarlist(String(t)); if (L.bad.length || !L.vars.length) throw new Error('variable ' + (L.bad[0] || t) + ' not found'); return L.vars; }, keyOf = vs => { const as = vs.map(v => this.ceFac(v).a); return i => as.map(a => { if (!this.ceOk(a[i])) throw new Error('missing values in ' + vs.join(' ') + ' are not allowed; drop those observations first'); return a[i]; }).join('\u0001'); };
    const stV = get('strata') !== undefined ? vl(get('strata')) : null, clV = get('cluster') !== undefined ? vl(get('cluster')) : null, rows = S.rows, n = rows.length; if (n < 2) return 'insufficient observations';
    // the units drawn: rows, or whole clusters; within strata
    const units = [], strat = []; if (clV) { const k = keyOf(clV), sk = stV ? keyOf(stV) : null, m = new Map(); rows.forEach(i => { const q = (sk ? sk(i) + '\u0002' : '') + k(i); if (!m.has(q)) { m.set(q, units.length); units.push([]); strat.push(sk ? sk(i) : ''); } units[m.get(q)].push(i); }); } else rows.forEach(i => { units.push([i]); strat.push(stV ? keyOf(stV)(i) : ''); });
    const gS = new Map(); units.forEach((_, j) => { const q = strat[j]; if (!gS.has(q)) gS.set(q, []); gS.get(q).push(j); }); const szO = get('size'), sz = szO === undefined ? null : Number(szO); if (sz !== null && !(Number.isInteger(sz) && sz >= 1 && sz <= Math.min(...[...gS.values()].map(a => a.length)))) return 'size() must be a positive integer, at most the number of ' + (clV ? 'clusters' : 'observations') + (stV ? ' in each stratum' : '');
    const o0 = S.fit(rows, null, true); if (!o0) return 'the command could not be fitted to the data'; const T0 = X.map(x => x.f(o0)); if (T0.some(v => !Number.isFinite(v))) return X[T0.findIndex(v => !Number.isFinite(v))].e + ' evaluated to missing in the full sample';
    const rng = this.ckRng(sdv), nu = units.length, simple = !stV && !clV && sz === null && nu * reps <= 3e7, T = [], bd = new Uint8Array(reps); let ix = null;
    if (simple) { ix = nu < 65536 ? new Uint16Array(nu * reps) : new Uint32Array(nu * reps); for (let j = 0; j < nu; j++) for (let r = 0; r < reps; r++) ix[r * nu + j] = rng.unifIndex(nu); }
    for (let r = 0; r < reps; r++) { const pick = []; if (ix) for (let j = 0; j < nu; j++) pick.push(rows[ix[r * nu + j]]); else for (const g of gS.values()) { const m = sz === null ? g.length : sz; for (let j = 0; j < m; j++) for (const i of units[g[rng.unifIndex(g.length)]]) pick.push(i); }
      let v = null; const f = S.fit(pick, null); if (f) v = X.map(x => x.f(f)); if (!v || v.some(z => !Number.isFinite(z))) { bd[r] = 1; continue; } T.push(v); }
    const B = T.length; if (B < 2) return 'insufficient observations to compute bootstrap standard errors; no results will be saved';
    const p = X.length, mean = X.map((_, j) => T.reduce((t, v) => t + v[j], 0) / B), V = X.map((_, a) => X.map((__, b) => T.reduce((t, v) => t + (v[a] - mean[a]) * (v[b] - mean[b]), 0) / (B - 1))), Vm = has('mse') ? X.map((_, a) => X.map((__, b) => T.reduce((t, v) => t + (v[a] - T0[a]) * (v[b] - T0[b]), 0) / B)) : V, se = X.map((_, j) => Math.sqrt(V[j][j])), seT = X.map((_, j) => Math.sqrt(Vm[j][j]));
    // the intervals of estat bootstrap: normal, percentile, bias-corrected and (with the bca option) accelerated
    const zq = D.qnorm(1 - al / 2), sorted = X.map((_, j) => Float64Array.from(T, v => v[j]).sort()), pct = (j, q) => { const a = sorted[j], k = q * B, f = Math.floor(k + 1e-9); return k <= 0 ? a[0] : f >= B ? a[B - 1] : Math.abs(k - f) < 1e-9 ? (a[f - 1] + a[f]) / 2 : a[f]; };
    const z0 = X.map((_, j) => { let c = 0; const e = 1e-12 * Math.max(1, Math.abs(T0[j])); for (const v of sorted[j]) c += v < T0[j] - e ? 1 : v <= T0[j] + e ? (has('ties') ? 0.5 : 1) : 0; return D.qnorm(c / B); });
    const acc = !has('bca') ? null : (() => { const J = units.map((u, j) => { const f = S.fit(units.flatMap((w, q) => q === j ? [] : w), null); return f ? X.map(x => x.f(f)) : null; }).filter(Boolean); return X.map((_, j) => { const m = J.reduce((t, v) => t + v[j], 0) / J.length; let a = 0, b = 0; J.forEach(v => { const d = m - v[j]; a += d ** 3; b += d * d; }); return a / (6 * b ** 1.5); }); })();
    const iv = X.map((_, j) => { const o = { normal: [T0[j] - zq * se[j], T0[j] + zq * se[j]], percentile: [pct(j, al / 2), pct(j, 1 - al / 2)] }, bc = a => [-zq, zq].map(z => pct(j, D.pnorm(z0[j] + (z0[j] + z) / (1 - a * (z0[j] + z))))); o.bc = Number.isFinite(z0[j]) ? bc(0) : [NaN, NaN]; if (acc) o.bca = Number.isFinite(z0[j]) && Number.isFinite(acc[j]) ? bc(acc[j]) : [NaN, NaN]; return o; });
    // ----- what Stata prints
    const L = [], nod = !!has('nodots') || String(get('dots')) === '0', st = Number(get('dots')) >= 1 ? Math.floor(Number(get('dots'))) : 1, isB = S.D && X.length === S.D.est.length && X.every((x, j) => x.coef === j); if (!nod) L.push('(running ' + S.cmd + ' on estimation sample)');
    if (!S.esample && !has('nowarn') && !has('nowarning')) L.push(...(L.length ? [''] : []), 'warning: ' + S.cmd + ' does not set e(sample), so no observations will be excluded', '         from the resampling because of missing values or other reasons. To', '         exclude observations, press Break, save the data, drop any', '         observations that are to be excluded, and rerun bootstrap.');
    if (!nod) L.push('', ...this.ckDots('Bootstrap replications', reps, st, bd)); if (L.length) L.push('');
    const ttl = { regress: 'Linear regression', anova: 'Bootstrap results', logit: 'Logistic regression', logistic: 'Logistic regression', probit: 'Probit regression', poisson: 'Poisson regression' }[S.cmd] || 'Bootstrap results', title = typeof get('title') === 'string' ? get('title').replace(/^"|"$/g, '') : ttl, f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', hd = [['Number of obs', this.fmtN(n)], ['Replications', this.fmtN(B)]]; let e = null;
    if (isB) { const M = this.ceMakeE(S.D, Float64Array.from(T0), Vm.map(r => Float64Array.from(r))), eo = o0.e; e = { cmd: S.cmd, title: ttl, depvar: S.dep, ...M, N: n, df_r: 0, ll: eo.ll, ll0: eo.ll_0, rank: p, family: { regress: 'gaussian', poisson: 'poisson' }[S.cmd] || 'binomial', link: { regress: 'identity', poisson: 'log', probit: 'probit' }[S.cmd] || 'logit', sample: S.D.sample, w: null, wtype: '', vce: 'bootstrap', vcetype: 'Bootstrap', offset: null, level: lvl, notes: S.D.notes, rmse: eo.rmse, rss: eo.rss, mss: eo.mss, y: null };
      const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; hd.push(['Wald chi2(' + wa.q + ')', wa.q ? wa.W.toFixed(2) : '.'], ['Prob > chi2', wa.q ? f4(this._E.pChi2(wa.W, wa.q)) : '.']); if (S.cmd === 'regress') hd.push(['R-squared', f4(eo.r2)], ['Adj R-squared', f4(eo.r2_a)], ['Root MSE', this.ceRmse(eo.rmse)]); else hd.push(['Pseudo R2', f4(eo.r2_p)]); }
    const vw = Math.max(...hd.map(h => h[1].length)), kw = Math.max(...hd.map(h => h[0].length)), left = [title, ...(stV ? ['Number of strata = ' + this.fmtN(gS.size)] : [])], ln = isB && S.cmd !== 'regress' ? hd.length - 1 : -1; if (ln > 0) left[ln] = 'Log likelihood = ' + Number(o0.e.ll.toPrecision(8));
    const H = hd.map((h, i) => (left[i] || '').padEnd(78 - kw - 3 - vw) + h[0].padEnd(kw) + ' = ' + R(h[1], vw)), leg = isB ? [] : ['', R('Command', 13) + ': ' + U.inner, ...X.map(x => R(x.name, 13) + ': ' + x.e)], clT = clV ? [('(Replications based on ' + this.fmtN(nu) + ' clusters in ' + clV.join(' ') + ')').padStart(78)] : [];
    if (!has('noheader')) L.push(...(isB && S.D.notes.length ? [...S.D.notes, ''] : []), ...H, ...(has('nolegend') ? [] : leg), '', ...clT);
    const hl = ['             |   Observed   Bootstrap                         Normal-based', ' | coefficient  std. err.      z    P>|z|     [' + lvl + '% conf. interval]'], ef = has('eform') || has('or') || has('irr');
    if (!has('notable')) {
      if (isB) { const T1 = this.ceCoefTable(e, { level: lvl, eform: ef ? (has('or') ? 'Odds ratio' : has('irr') ? 'IRR' : 'exp(b)') : /^logistic$/.test(S.cmd) ? 'Odds ratio' : '' }), k = T1.findIndex(l => /std\. err\./.test(l)), W = T1[k].indexOf('|'); T1[k - 1] = ' '.repeat(W) + hl[0].slice(13); T1[k] = T1[k].slice(0, W - 1) + (/coefficient|Coefficient/.test(T1[k]) ? hl[1] : T1[k].slice(W - 1)); L.push(...T1); }
      else { L.push('-'.repeat(78), hl[0], ' '.repeat(12) + hl[1], '-------------+' + '-'.repeat(64), ...X.map((x, j) => { const g = ef ? Math.exp : v => v, z = T0[j] / seT[j], miss = !(seT[j] > 0); return R(this.abbr(x.name, 12), 12) + ' |' + R(G(g(T0[j])), 11) + (miss ? R('.', 11) + R('.', 9) + R('.', 8) + R('.', 13) + R('.', 12) : R(G(ef ? g(T0[j]) * seT[j] : seT[j]), 11) + R(z.toFixed(2), 9) + R((2 * D.pnorm(-Math.abs(z))).toFixed(3), 8) + R(G(g(T0[j] - zq * seT[j])), 13) + R(G(g(T0[j] + zq * seT[j])), 12)); }), '-'.repeat(78)); }
      if (reps - B) L.push('Note: One or more parameters could not be estimated in ' + this.fmtN(reps - B) + ' bootstrap', '      replicate' + (reps - B > 1 ? 's' : '') + '; standard-error estimates include only complete', '      replications.'); }
    this._ckBoot = { X, T0, bias: mean.map((m, j) => m - T0[j]), se, iv, lvl, N: n, B, title: title, inner: U.inner, isB, e, dep: S.dep, asRes: this._asResult, T, acc, z0 };
    if (isB) { e.head = H; this._ceE = e; this._ceLast = { kind: 'ce', cmd: S.cmd }; } else this._ceLast = { kind: 'eng', cmd: 'bootstrap' };
    this.pushLog({ t: 'stata', stata: typed || s, r: this.ckBootR(S, U, X, reps, sdv !== undefined ? sdv : 1729, lvl), tbl: L.join('\n') + '\n', res: 'Bootstrap · ' + this.fmtN(B) + ' replications' }); this.cdOk(typed || s);
  }
  // build .158: the statistics of a bootstrap or a permute as one R function of the data, f(d); '' when an expression has no R form here
  ckStatR(S, inner, X) {
    const q = v => this.cdRq(v), P = this.cdSplit(inner), O = P.O, v = S.vars; let pre = '', r = {}, e = {}, b = null, se = null;
    if (S.cmd === 'summarize') { pre = 'x <- d$' + q(v[0]) + '; x <- x[!is.na(x)]'; r = { N: 'length(x)', sum_w: 'length(x)', mean: 'mean(x)', sd: 'sd(x)', Var: 'var(x)', sum: 'sum(x)', min: 'min(x)', max: 'max(x)', skewness: 'mean((x - mean(x))^3) / mean((x - mean(x))^2)^1.5', kurtosis: 'mean((x - mean(x))^4) / mean((x - mean(x))^2)^2' }; [1, 5, 10, 25, 50, 75, 90, 95, 99].forEach(p => { r['p' + p] = p === 50 ? 'median(x)' : 'quantile(x, ' + p / 100 + ', type = 2)[[1]]'; }); }
    else if (S.cmd === 'ttest') {
      if (O.welch) return ''; const eq = P.body.match(/^\S+\s+(\S+)\s*==\s*(\S+)$/), un = Object.keys(O).some(k => /^une/.test(k)), unp = un || Object.keys(O).some(k => /^unp/.test(k)); r = { t: 'a$statistic[[1]]', p: 'a$p.value', df_t: 'a$parameter[[1]]', se: 'a$stderr', p_l: 'pt(a$statistic[[1]], a$parameter[[1]])', p_u: 'pt(-a$statistic[[1]], a$parameter[[1]])' };
      if (eq && v.length < 2) { pre = 'x <- d$' + q(v[0]) + '; x <- x[!is.na(x)]; a <- t.test(x, mu = ' + eq[2] + ')'; Object.assign(r, { mu_1: 'mean(x)', sd_1: 'sd(x)', N_1: 'length(x)' }); }
      else { pre = eq ? (unp ? 'x <- na.omit(d$' + q(v[0]) + '); z <- na.omit(d$' + q(v[1]) + '); ' : 'i <- complete.cases(d$' + q(v[0]) + ', d$' + q(v[1]) + '); x <- d$' + q(v[0]) + '[i]; z <- d$' + q(v[1]) + '[i]; ') : 'g <- split(d$' + q(v[0]) + ', d$' + q(v[1]) + '); x <- na.omit(g[[1]]); z <- na.omit(g[[2]]); '; pre += 'a <- t.test(x, z' + (eq && !unp ? ', paired = TRUE' : un ? '' : ', var.equal = TRUE') + ')'; Object.assign(r, { mu_1: 'mean(x)', mu_2: 'mean(z)', sd_1: 'sd(x)', sd_2: 'sd(z)', N_1: 'length(x)', N_2: 'length(z)', sd: 'sd(x - z)' }); } }
    else if (S.cmd === 'ranksum') { pre = 'd <- na.omit(d[c(' + v.map(x => JSON.stringify(x)).join(', ') + ')]); k <- rank(d[[1]]); i <- d[[2]] == min(d[[2]]); W <- sum(k[i]); E <- sum(i) * (length(k) + 1) / 2; s2 <- sum(i) * sum(!i) * mean((k - mean(k))^2) / (length(k) - 1)'; r = { z: '(W - E) / sqrt(s2)', p: '2 * pnorm(-abs(W - E) / sqrt(s2))', sum_obs: 'W', sum_exp: 'E', Var_a: 's2', N: 'length(k)', N_1: 'sum(i)', N_2: 'sum(!i)' }; }
    else if (/^(correlate|pwcorr)$/.test(S.cmd)) { pre = 'i <- complete.cases(d$' + q(v[0]) + ', d$' + q(v[1]) + '); x <- d$' + q(v[0]) + '[i]; z <- d$' + q(v[1]) + '[i]'; r = { rho: 'cor(x, z)', N: 'length(x)', Var_1: 'var(x)', Var_2: 'var(z)', cov_12: 'cov(x, z)' }; }
    else if (S.cmd === 'tabulate') { pre = 'n <- table(d$' + q(v[0]) + ', d$' + q(v[1]) + '); E <- outer(rowSums(n), colSums(n)) / sum(n); x2 <- sum(((n - E)^2 / E)[E > 0])'; r = { chi2: 'x2', p: 'pchisq(x2, (sum(rowSums(n) > 0) - 1) * (sum(colSums(n) > 0) - 1), lower.tail = FALSE)', N: 'sum(n)' }; }
    else if (S.D) { const f = q(S.dep) + ' ~ ' + this.ceRhs(S.D), lm = /^(regress|anova)$/.test(S.cmd), T = this.crTerms(S.D.cols, false).names; pre = 'm <- ' + (lm ? 'lm(' + f + ', data = d)' : 'glm(' + f + ', data = d, family = ' + (S.cmd === 'poisson' ? 'poisson' : 'binomial(link = "' + (S.cmd === 'probit' ? 'probit' : 'logit') + '")') + ')') + '; s <- summary(m)';
      e = lm ? { N: 'nobs(m)', r2: 's$r.squared', r2_a: 's$adj.r.squared', F: 's$fstatistic[[1]]', rmse: 'sigma(m)', rss: 'deviance(m)', ll: 'c(logLik(m))', df_r: 'df.residual(m)', df_m: 'm$rank - 1' } : { N: 'nobs(m)', ll: 'c(logLik(m))', chi2: 'm$null.deviance - m$deviance', r2_p: '(m$null.deviance - m$deviance) / (m$null.deviance - m$deviance - 2 * c(logLik(m)))', df_m: 'm$rank - 1' };
      const at = t => { const w = t.trim(), v0 = w.replace(/^(c|i)\./i, ''); let j = S.D.cols.findIndex(c => c.name === w); if (j < 0) j = S.D.cols.findIndex(c => c.name === v0); if (j < 0) { const u = this.cxVarFind(v0); j = S.D.cols.findIndex(c => c.name === u); } return j >= 0 && T[j] ? JSON.stringify(T[j]) : null; }; b = t => { const n = at(t); return n && 'coef(m)[[' + n + ']]'; }; se = t => { const n = at(t); return n && 's$coefficients[' + n + ', 2]'; }; }
    else return ''; let ok = true; const no = () => { ok = false; return '0'; };
    const ex = X.map(x => JSON.stringify(x.name).replace(/^"([A-Za-z][\w.]*)"$/, '$1').replace(/^"(_\w*)"$/, '`$1`') + ' = ' + String(x.e).replace(/\b([re])\(\s*(\w+)\s*\)/g, (a, w, k) => (w === 'r' ? r : e)[k] || no()).replace(/_(b|se)\[([^\]]+)\]/g, (a, w, k) => (w === 'b' ? b : se) && (w === 'b' ? b : se)(k) || no()).replace(/\bln\(/g, 'log(').replace(/\bnormal\(/g, 'pnorm(').replace(/\binvlogit\(/g, 'plogis(').replace(/\blogit\(/g, 'qlogis(')).join(', ');
    if (!ok) return ''; const all = S.D && X.every(x => x.coef !== undefined) && X.length === S.D.est.length; return 'f <- function(d) { ' + (all ? pre.replace(/; s <- summary\(m\)$/, '') + '; coef(m)' : pre + '; c(' + ex + ')') + ' }   # the statistic' + (X.length > 1 ? 's' : '') + ' of one sample';
  }
  // the R code of a bootstrap: resampled rows; the table is Stata's, with the normal limits
  ckBootR(S, U, X, reps, seed, lvl) {
    const P = this.cdSplit(U.inner), cd = P.ifs || P.inr ? this.crCond(P.ifs, P.inr ? { text: P.inr, mk: null } : null) : '', dat = cd ? 'subset(df, ' + cd + ')' : 'df', f = this.ckStatR(S, U.inner, X), z = 'qnorm(' + this.crNum(0.5 + lvl / 200) + ')'; if (!f) return '# in R: boot::boot(df, function(d, i) …, R = ' + reps + ') with the statistic of the rows d[i, ]';
    return f + '\nset.seed(' + seed + '); b <- boot::boot(' + dat + ', function(d, i) f(d[i, , drop = FALSE]), R = ' + reps + ')   # R draws its own samples: the standard errors differ a little\ns <- apply(b$t, 2, sd, na.rm = TRUE); cbind(b = b$t0, SE = s, z = b$t0 / s, p = 2 * pnorm(-abs(b$t0 / s)), lower = b$t0 - ' + z + ' * s, upper = b$t0 + ' + z + ' * s)';
  }
  // estat bootstrap: the bias and the intervals of the samples in b
  ckBootCi(want, lvl) {
    const a = this.crNum((1 - lvl / 100) / 2), L = ['a <- c(' + a + ', 1 - ' + a + '); T <- b$t; s <- apply(T, 2, sd, na.rm = TRUE); cbind(b = b$t0, bias = colMeans(T, na.rm = TRUE) - b$t0, SE = s)'], pc = p => 'quantile(T[, j], ' + p + ', type = 2, na.rm = TRUE)';
    if (want.includes('normal')) L.push('cbind(b$t0 + qnorm(a[1]) * s, b$t0 + qnorm(a[2]) * s)   # normal'); if (want.includes('percentile')) L.push('t(sapply(seq_along(s), function(j) ' + pc('a') + '))   # percentile'); if (want.includes('bc')) L.push('t(sapply(seq_along(s), function(j) { z <- qnorm(mean(T[, j] <= b$t0[j], na.rm = TRUE)); ' + pc('pnorm(2 * z + qnorm(a))') + ' }))   # bias-corrected'); if (want.includes('bca')) L.push('t(sapply(seq_along(s), function(j) boot::boot.ci(b, conf = ' + this.crNum(lvl / 100) + ', type = "bca", index = j)$bca[4:5]))   # bias-corrected and accelerated'); return L.join('\n');
  }
  // estat bootstrap [, bc bca normal percentile all] after the bootstrap above ([R] bootstrap postestimation): bc by
  // default; bca (and all with it) only when the bootstrap computed the acceleration, as Stata's help says
  ckEstatBoot(s) {
    const Q = this._ckBoot, ci = s.indexOf(','), O = this.ckOpts(ci >= 0 ? s.slice(ci + 1) : ''), key = { bc: 2, bca: 3, normal: 4, percentile: 4, all: 3, noheader: 6, nolegend: 5, verbose: 4 }, bad = Object.keys(O).find(k => !Object.keys(key).some(f => f.startsWith(k) && k.length >= key[f])); if (bad) return 'option ' + bad + ' not allowed'; const has = f => Object.keys(O).some(k => f.startsWith(k) && k.length >= key[f]);
    if (O.bca && !Q.acc) return 'the BCa interval was not computed: add the bca option to the bootstrap command,  bootstrap …, bca: …';
    const all = !!O.all, want = ['normal', 'percentile', 'bc', 'bca'].filter(k => k === 'bca' ? (all && Q.acc) || O.bca : all || (k === 'bc' ? !!O.bc : has(k))); if (!want.length) want.push('bc');
    const R = (x, n) => String(x).padStart(n), G = v => Number.isFinite(v) ? this.stataG(v) : '.', g8 = v => { for (let d = 10; d >= 1; d--) { const t = Number(v.toPrecision(d)).toString().replace(/^(-?)0\./, '$1.'); if (!/e/.test(t) && t.length <= (v < 0 ? 10 : 9)) return t; } return G(v); }, tag = { normal: '(N)', percentile: '(P)', bc: '(BC)', bca: '(BCa)' }, kt = { normal: 'N: Normal', percentile: 'P: Percentile', bc: 'BC: Bias-corrected', bca: 'BCa: Bias-corrected and accelerated' }, out = [];
    if (!has('noheader')) out.push(Q.title.padEnd(48) + 'Number of obs'.padEnd(18) + '=' + R(this.fmtN(Q.N), 11), ' '.repeat(48) + 'Replications'.padEnd(18) + '=' + R(this.fmtN(Q.B), 11), '', ...(Q.isB || has('nolegend') ? [] : [R('Command', 13) + ': ' + Q.inner, ...Q.X.map(x => R(x.name, 13) + ': ' + x.e), '']));
    out.push('-'.repeat(78), '             |    Observed               Bootstrap', R(Q.isB ? this.abbr(Q.dep, 12) : '', 12) + ' | coefficient       Bias    std. err.  [' + Q.lvl + '% conf. interval]', '-------------+' + '-'.repeat(64));
    const ln = (lab, j) => want.forEach((k, i) => out.push((i ? R('', 12) + ' |' + R('', 35) : R(lab, 12) + ' |' + R(g8(Q.T0[j]), 12) + R(G(Q.bias[j]), 11) + R(g8(Q.se[j]), 12)) + R(G(Q.iv[j][k][0]), 12) + R(G(Q.iv[j][k][1]), 11) + R(tag[k], 6)));
    if (Q.isB) { const names = new Map(Q.X.map((x, j) => [x.e.replace(/^_b\[|\]$/g, ''), j])); let last = ''; for (const c of Q.e.cols) { const j = names.get(c.name); if (j === undefined) continue; const [g, l] = c.parts.length ? this.ceColLab(c) : ['_cons', '']; if (l) { if (g !== last) { if (last !== '') out.push(' '.repeat(13) + '|'); out.push(R(this.abbr(g, 12), 12) + ' |'); } last = g; ln(R(l.slice(0, 11), 11) + ' ', j); } else { if (last && last !== '\u0000') out.push(' '.repeat(13) + '|'); last = '\u0000'; ln(this.abbr(g, 12), j); } } }
    else Q.X.forEach((x, j) => ln(this.abbr(x.name, 12), j));
    out.push('-'.repeat(78)); if (!has('nolegend') && !has('noheader')) { const ks = want.map(k => kt[k]), w = Math.max(...ks.map(k => k.indexOf(':'))); ks.forEach((k, i) => out.push((i ? '     ' : 'Key: ') + ' '.repeat(w - k.indexOf(':')) + k)); }
    this.pushLog({ t: 'stata', stata: s, r: this.ckBootCi(want, Q.lvl), tbl: out.join('\n'), res: '' }); this.cdOk(s);
  }

  // ---------- permute permvar explist [, reps() rseed() strata() enumerate level() …]: command ([R] permute): the permutation
  // variable is shuffled among the sample's rows (within strata) reps times with the console's own random numbers (set seed /
  // rseed() repeat them; seed(), the older name, too), so the p-values differ from Stata's by simulation error; enumerate
  // goes through every distinct arrangement. Rows with missing values stay in, as Stata's warning says.
  ckPermute(s) {
    const U = this.ckPrefix(s); if (!U) return 'permute: use  permute g r(t), reps(1000) rseed(1): ttest y, by(g)';
    const O = U.O, okO = ['reps', 'rseed', 'seed', 'nodots', 'dots', 'nowarning', 'nolegend', 'noheader', 'level', 'strata', 'enumerate', 'nodrop', 'title', 'eps', 'verbose'], bad = Object.keys(O).find(k => !okO.some(a => a.startsWith(k) && k.length >= Math.min(a.length, 3)));
    if (bad) return /^(left|right)$/.test(bad) ? 'option ' + bad + ' not allowed: Stata 19\'s permute has no left or right; its table gives the lower and the upper one-sided test and the two-sided one. Nothing was run.' : 'option ' + bad + (O[bad] === true ? '' : '()') + ' is not available with permute here. Nothing was run.';
    const has = f => Object.keys(O).find(k => f.startsWith(k) && k.length >= Math.min(f.length, 3)), get = f => { const k = has(f); return k ? O[k] : undefined; };
    const pm = U.head.match(/^([A-Za-z_]\w*)\s+([\s\S]+)$/); if (!pm) return 'permute: name the permutation variable and the statistic:  permute g r(t), reps(1000): ttest y, by(g)'; const pv = this.cxVarFind(pm[1]); if (!pv) return 'variable ' + pm[1] + ' not found';
    const S = this.ckStat(U.inner, pv, !!has('nodrop')), X = this.ckExps(pm[2], S, '_pm_'); if (!S.vars.includes(pv) && !new RegExp('\\b' + pv + '\\b').test(U.inner)) return pv + ' is not in the command after the colon, so permuting it changes nothing';
    const en = !!has('enumerate'); if (en && (has('reps') || O.rseed !== undefined || O.seed !== undefined)) return 'reps() and rseed() may not be combined with enumerate'; let reps = get('reps') !== undefined ? Number(get('reps')) : 100; if (!(Number.isInteger(reps) && reps >= 1)) return 'reps() must be a positive integer';
    const lvl = this.ckLvl(O), al = 1 - lvl / 100, eps = get('eps') === undefined ? 1e-7 : Number(get('eps')); if (!(eps >= 0)) return 'eps() must be a nonnegative number';
    const rows = S.rows, n = rows.length, a0 = this.ceFac(pv).a, cur = Array.from(a0), stV = get('strata') !== undefined ? this.cxVarlist(String(get('strata'))) : null; if (stV && stV.bad.length) return 'variable ' + stV.bad[0] + ' not found';
    const gs = new Map(); rows.forEach(i => { const k = stV ? stV.vars.map(v => this.ceFac(v).a[i]).join('\u0001') : ''; if (!gs.has(k)) gs.set(k, []); gs.get(k).push(i); });
    const o0 = S.fit(rows, cur, S.needSe); if (!o0) return 'the command could not be fitted to the data'; const T0 = X.map(x => x.f(o0)); if (T0.some(v => !Number.isFinite(v))) return X[T0.findIndex(v => !Number.isFinite(v))].e + ' evaluated to missing in the full sample';
    const lo = T0.map(() => 0), hi = T0.map(() => 0), tol = v => Math.max(eps, 1e-12 * Math.abs(v)), nn = T0.map(() => 0), take = () => { const f = S.fit(rows, cur, S.needSe); X.forEach((x, j) => { const T = f ? x.f(f) : NaN; if (!Number.isFinite(T)) return; nn[j]++; if (T <= T0[j] + tol(T0[j])) lo[j]++; if (T >= T0[j] - tol(T0[j])) hi[j]++; }); };
    if (en) { const G = [...gs.values()].map(ix => { const lv = [...new Set(ix.map(i => a0[i]))], c = ix.map(i => lv.indexOf(a0[i])).sort((p, q) => p - q); return { ix, lv, c }; }), lf = k => { let t = 0; for (let i = 2; i <= k; i++) t += Math.log(i); return t; };
      const tot = G.reduce((t, g) => t * Math.round(Math.exp(lf(g.c.length) - g.lv.reduce((u, _, q) => u + lf(g.c.filter(v => v === q).length), 0))), 1); if (!(tot <= 2e6)) return 'enumerate: there are ' + (Number.isFinite(tot) ? tot.toPrecision(3) : 'too many') + ' possible permutations, more than the 2,000,000 the console goes through; use reps() instead'; reps = tot;
      const put = g => g.ix.forEach((i, q) => { cur[i] = g.lv[g.c[q]]; }), next = c => { let i = c.length - 2; while (i >= 0 && c[i] >= c[i + 1]) i--; if (i < 0) { c.sort((p, q) => p - q); return false; } let j = c.length - 1; while (c[j] <= c[i]) j--; [c[i], c[j]] = [c[j], c[i]]; for (let p = i + 1, q = c.length - 1; p < q; p++, q--) [c[p], c[q]] = [c[q], c[p]]; return true; };
      G.forEach(put); for (let r = 0; r < tot; r++) { take(); for (const g of G) { const more = next(g.c); put(g); if (more) break; } } }
    else { const sd = this.ckSeedOf(O); if (sd !== undefined) { this._cqSeed = sd; this._cqRng = sd >>> 0; }
      for (let r = 0; r < reps; r++) { for (const ix of gs.values()) for (let a = ix.length - 1; a > 0; a--) { const b = Math.floor(this.cqUnif() * (a + 1)), t = cur[ix[a]]; cur[ix[a]] = cur[ix[b]]; cur[ix[b]] = t; } take(); } }
    // Stata's table: one-sided p = c/n with exact binomial intervals; two-sided p = 2·min, with normal-approximation SE and CI
    const R = (v, w) => String(v).padStart(w), f4 = v => v.toFixed(4).replace(/^0\./, '.'), z = this._E.critInv(al, 0), B = this._E.gmLib.dist, W = 79, N = v => this.fmtN(v), nod = !!has('nodots') || String(get('dots')) === '0', out = [], w0 = S.cmd;
    const cp = (c, m) => [c === 0 ? 0 : B.qbeta(al / 2, c, m - c + 1), c === m ? 1 : B.qbeta(1 - al / 2, c + 1, m - c)];
    if (!nod) out.push('(running ' + w0 + ' on estimation sample)'); if (en && !nod) out.push('(enumerating all ' + N(reps) + ' possible permutations)');
    if (!S.esample && !has('nowarning')) out.push(...(out.length ? [''] : []), 'warning: ' + w0 + ' does not set e(sample), so no observations will be excluded', '         from the permutations because of missing values or other reasons. To', '         exclude observations, press Break, save the data, drop any', '         observations that are to be excluded, and rerun permute.');
    if (!nod) { const st = Number(get('dots')) >= 1 ? Math.floor(Number(get('dots'))) : 1; out.push('', ...this.ckDots('Permutations', reps, st)); } if (out.length) out.push('');
    const ttl = typeof get('title') === 'string' ? get('title').replace(/^"|"$/g, '') : (en ? 'Enumeration' : 'Monte Carlo') + ' permutation results';
    if (!has('noheader')) { if (en) out.push(ttl, 'Number of observations = ' + R(N(n), 6), ...(stV ? ['Number of strata       = ' + R(N(gs.size), 6)] : []), 'Number of permutations = ' + R(N(reps), 6), 'Permutation variable: ' + pv);
      else { const nw = Math.max(N(n).length, N(reps).length), c0 = W - 25 - nw;   // build .154: the numbers end where the table does, as wide as the longer one
        out.push(ttl.padEnd(c0) + 'Number of observations = ' + R(N(n), nw), ...(stV ? [('Permutation variable: ' + pv).padEnd(c0) + 'Number of strata       = ' + R(N(gs.size), nw), ' '.repeat(c0) + 'Number of permutations = ' + R(N(reps), nw)] : [('Permutation variable: ' + pv).padEnd(c0) + 'Number of permutations = ' + R(N(reps), nw)])); }
      if (!has('nolegend')) out.push('', '      Command: ' + U.inner, ...X.map(x => R(this.abbr(x.name, 13), 13) + ': ' + x.e)); out.push(''); }
    const rl = en ? '-'.repeat(13 + 45) : '-'.repeat(W);
    out.push(rl, ...(en ? [] : ['             |' + ' '.repeat(47) + 'Monte Carlo error', '             |' + ' '.repeat(46) + '-------------------']), R('T', 12) + ' |' + R('T(obs)', 10) + R('Test', 11) + R('c', 8) + R('n', 8) + R('p', 7) + (en ? '' : R('SE(p)', 7) + R('[' + lvl + '% CI(p)]', 14)), '-------------+' + '-'.repeat(rl.length - 14));
    X.forEach((x, j) => { const m = nn[j], pL = lo[j] / m, pU = hi[j] / m, se = p => Math.sqrt(p * (1 - p) / m), cL = cp(lo[j], m), cU = cp(hi[j], m), p2 = Math.min(1, 2 * Math.min(pL, pU)), s2 = se(p2);
      const rowL = (lab, t, c, p, iv) => R(lab, 12) + ' |' + R(t, 10) + R(c[0], 11) + R(c[1], 8) + R(c[2], 8) + R(f4(p), 7) + (en ? '' : R(f4(se(p)), 7) + (iv ? R(f4(Math.max(0, iv[0])), 7) + R(f4(Math.min(1, iv[1])), 7) : R('.', 7) + R('.', 7)));
      if (j) out.push('             |'); out.push(rowL(this.abbr(x.name, 12), this.stataG(T0[j]), ['lower', lo[j], m], pL, cL), rowL('', '', ['upper', hi[j], m], pU, cU), rowL('', '', ['two-sided', '', ''], p2, s2 > 0 ? [p2 - z * s2, p2 + z * s2] : null)); });
    out.push(rl, 'Notes: For lower one-sided test, c = #{T <= T(obs)} and p = p_lower = c/n.', '       For upper one-sided test, c = #{T >= T(obs)} and p = p_upper = c/n.', '       For two-sided test, p = 2*min(p_lower, p_upper)' + (en ? '.' : '; SE and CI approximate.'));
    // build .158: the statistic as an R function, the shuffles in base R and Stata's three tests
    const P9 = this.cdSplit(U.inner), nd = !!has('nodrop'), cd = (P9.ifs || P9.inr) && !nd ? this.crCond(P9.ifs, P9.inr ? { text: P9.inr, mk: null } : null) : '', fR = nd && P9.ifs ? '' : this.ckStatR(S, U.inner, X), gq = 'd$' + this.cdRq(pv), two = en && !stV && new Set(rows.map(i => a0[i])).size === 2, si = stV ? 'ave(seq_len(nrow(d)), ' + stV.vars.map(v => 'd$' + this.cdRq(v)).join(', ') + ', FUN = function(k) k[sample.int(length(k))])' : 'sample.int(nrow(d))';
    const rr = !fR || en && !two ? 'coin::independence_test(' + this.cdRq(S.vars[0]) + ' ~ ' + (/^(ttest|ranksum)$/.test(w0) ? 'factor(' + this.cdRq(pv) + ')' : this.cdRq(S.vars[1] || pv)) + ', data = df, distribution = ' + (en ? '"exact"' : 'coin::approximate(nresample = ' + reps + ')') + ')   # the same permutation idea; its own random numbers'
      : fR + '\nd <- ' + (cd ? 'subset(df, ' + cd + ')' : 'df') + '; t0 <- f(d); g <- ' + gq + '; ' + (en ? 'v <- sort(unique(g)); T <- combn(length(g), sum(g == v[1]), function(k) { ' + gq + '[] <- v[2]; ' + gq + '[k] <- v[1]; f(d) }, simplify = FALSE)   # every arrangement' : 'set.seed(' + (get('rseed') !== undefined ? get('rseed') : get('seed') !== undefined ? get('seed') : 1) + ')\nT <- lapply(seq_len(' + reps + '), function(r) { ' + gq + ' <- g[' + si + ']; f(d) })   # R shuffles with its own random numbers') + '\nT <- matrix(unlist(T), length(t0)); n <- ncol(T); lo <- rowSums(T <= t0 + 1e-7); hi <- rowSums(T >= t0 - 1e-7)\ncbind(T_obs = t0, c_lower = lo, c_upper = hi, n, p_lower = lo / n, p_upper = hi / n, p_two = pmin(1, 2 * pmin(lo, hi) / n))';
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: out.join('\n') + '\n', res: 'Permutation test · ' + N(reps) + ' permutations' });
    this._ckPermute = { T0, lo, hi, reps, n }; this.cdOk(s);
  }

  // ---------- cluster <method>linkage varlist [if] [in] [, measure() name()] ([MV] cluster linkage): agglomerative
  // clustering by the Lance–Williams updates, with Stata's default measures (L2 for single, complete, average and
  // weighted-average linkage; L2squared for Ward's, centroid and median linkage). Without name() it prints the name it
  // chose. build .154: it adds Stata's three variables: name_id (1, 2, … in the sample), name_ord (the observations from
  // left to right in the dendrogram) and name_hgt (the height at which each one joins its right neighbour). Where two
  // groups join, the one with the lowest observation number goes left; after single linkage the one whose highest
  // number is lower (the packed representation of Sibson's algorithm): both rules give the dendrograms of the manual.
  ckLinkageOf(sub) { return [['singlelinkage', 'single'], ['completelinkage', 'complete'], ['averagelinkage', 'average'], ['waveragelinkage', 'waverage'], ['wardslinkage', 'ward'], ['centroidlinkage', 'centroid'], ['medianlinkage', 'median']].find(([full]) => sub.length >= 4 && full.startsWith(sub)) || null; }
  ckClusterRun(s, sub) {
    const m = this.ckLinkageOf(sub);
    const P = this.cdSplit(s), O = P.O, vars = this.ckNumList(P.body.split(/\s+/).slice(2).join(' '), 'cluster'); if (!vars.length) return 'varlist required';
    const bad = Object.keys(O).find(k => !['measure', 'name', 'generate'].some(a => a.startsWith(k) && k.length >= 2)); if (bad) return 'option ' + bad + ' is not available with cluster here; nothing was run';
    const gk = this.cdHas(O, 'generate', 3), nm0 = this.ckClusName(O), stub = gk ? String(O[gk]).trim() : nm0.nm; if (nm0.err) return nm0.err; if (!/^[A-Za-z_]\w{0,27}$/.test(stub)) return stub + ' invalid name'; for (const e of ['_id', '_ord', '_hgt']) if (this._raw.names.includes(stub + e)) return this.ckFailRc(s, this.cwE('variable ' + stub + e + ' already defined', 110));
    const sq = ['ward', 'centroid', 'median'].includes(m[1]), ms = String(O.measure || O.measur || O.meas || (sq ? 'L2squared' : 'L2')).trim().toLowerCase();
    const meas = { l2: 'L2', euclidean: 'L2', l2squared: 'L2squared', l1: 'L1', absolute: 'L1', cityblock: 'L1', manhattan: 'L1', linfinity: 'Linfinity', maximum: 'Linfinity' }[ms]; if (!meas) return 'measure(' + ms + ') is not available here (L2, L2squared, L1 and Linfinity are)';
    const rows = this.ckRowsOf(P, vars); if (rows.length < 2) return 'insufficient observations'; if (rows.length > 3000) return 'cluster ' + m[0] + ' runs on 3,000 observations or fewer here (' + rows.length + ' in the sample)';
    const cols = vars.map(v => this.ceNumA(v)), X = rows.map(i => cols.map(a => a[i])), n = X.length;
    const dist = (a, b) => { let t = 0; for (let j = 0; j < a.length; j++) { const d = Math.abs(a[j] - b[j]); t = meas === 'L1' ? t + d : meas === 'Linfinity' ? Math.max(t, d) : t + d * d; } return meas === 'L2' ? Math.sqrt(t) : t; };
    const ix = (i, j) => i < j ? i * (2 * n - i - 1) / 2 + (j - i - 1) : j * (2 * n - j - 1) / 2 + (i - j - 1), D = new Float64Array(n * (n - 1) / 2);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) D[ix(i, j)] = dist(X[i], X[j]);
    const act = new Uint8Array(n).fill(1), size = new Float64Array(n).fill(1), nn = new Int32Array(n), nd = new Float64Array(n), merges = [];
    const nnOf = i => { let b = -1, bd = Infinity; for (let k = 0; k < n; k++) if (k !== i && act[k]) { const d = D[ix(i, k)]; if (d < bd) { bd = d; b = k; } } nn[i] = b; nd[i] = bd; };
    for (let i = 0; i < n; i++) nnOf(i);
    for (let step = 0; step < n - 1; step++) {
      let i = -1, bd = Infinity; for (let k = 0; k < n; k++) if (act[k] && nd[k] < bd) { bd = nd[k]; i = k; }
      let j = nn[i]; if (j < i) { const t = i; i = j; j = t; }
      const dij = D[ix(i, j)], ni = size[i], nj = size[j]; merges.push({ a: i, b: j, h: dij });
      for (let k = 0; k < n; k++) { if (!act[k] || k === i || k === j) continue; const dki = D[ix(k, i)], dkj = D[ix(k, j)], nk = size[k]; let v;
        if (m[1] === 'single') v = Math.min(dki, dkj); else if (m[1] === 'complete') v = Math.max(dki, dkj); else if (m[1] === 'average') v = (ni * dki + nj * dkj) / (ni + nj); else if (m[1] === 'waverage') v = (dki + dkj) / 2;
        else if (m[1] === 'ward') v = ((ni + nk) * dki + (nj + nk) * dkj - nk * dij) / (ni + nj + nk); else if (m[1] === 'centroid') v = (ni * dki + nj * dkj) / (ni + nj) - ni * nj * dij / ((ni + nj) ** 2); else v = dki / 2 + dkj / 2 - dij / 4;
        D[ix(k, i)] = v; }
      act[j] = 0; size[i] = ni + nj; nnOf(i);
      for (let k = 0; k < n; k++) { if (!act[k] || k === i) continue; if (nn[k] === i || nn[k] === j) nnOf(k); else if (D[ix(k, i)] < nd[k]) { nn[k] = i; nd[k] = D[ix(k, i)]; } }
    }
    // the leaves from left to right, and the height of each join between neighbours
    const L = Array.from({ length: n }, (_, k) => [k]), hi = Int32Array.from({ length: n }, (_, k) => k), pos = Array.from({ length: n }, () => []); merges.forEach(x => { const flip = m[1] === 'single' && hi[x.b] < hi[x.a], l = flip ? x.b : x.a, r2 = flip ? x.a : x.b; pos[L[l][L[l].length - 1]] = x.h; L[x.a] = L[l].concat(L[r2]); hi[x.a] = Math.max(hi[x.a], hi[x.b]); });
    const order = L[0], raw = this._raw, put = (e, f, ty, dec) => { const a = new Float64Array(raw.n).fill(NaN); rows.forEach((r2, k) => { a[r2] = f(k); }); this.ckPutCol(stub + e, a, ty, false); }, it = n <= 100 ? 'byte' : 'int'; put('_id', k => k + 1, it); put('_ord', k => order[k] + 1, it); put('_hgt', k => k < n - 1 ? pos[order[k]] : NaN, 'double');
    this.ckClusKeep(nm0, { type: 'hierarchical', method: m[1] === 'ward' ? 'wards' : m[1] === 'waverage' ? 'waverage' : m[1], cmd: m[0], measure: meas, rows, merges, n, vars, order, dvars: [[stub + '_id', 'id variable'], [stub + '_ord', 'order variable'], [stub + '_hgt', 'height variable']], line: s });
    const hc = { single: 'single', complete: 'complete', average: 'average', waverage: 'mcquitty', ward: 'ward.D2', centroid: 'centroid', median: 'median' }[m[1]];
    const cc = 'df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]', cd = P.ifs || P.inr ? this.crCond(P.ifs, P.inr) : '', Rv = e => 'df$' + this.cdRq(stub + e), rr = ['i <- which(complete.cases(' + cc + ')' + (cd ? ' & with(df, ' + cd + ')' : '') + ')', 'h <- hclust(dist(' + cc + '[i, ]' + (meas === 'L1' ? ', method = "manhattan"' : meas === 'Linfinity' ? ', method = "maximum"' : '') + ')' + (meas === 'L2squared' ? '^2' : '') + ', method = "' + (hc === 'ward.D2' && meas === 'L2squared' ? 'ward.D' : hc === 'ward.D2' ? 'ward.D' : hc) + '")', this.crClusOrd(m[1] === 'single'),
      Rv('_id') + ' <- ' + Rv('_ord') + ' <- ' + Rv('_hgt') + ' <- NA_real_; ' + Rv('_id') + '[i] <- 1:n; ' + Rv('_ord') + '[i] <- o; ' + Rv('_hgt') + '[i] <- P[o]; tail(h$height)   # the last merges'].join('\n');
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: nm0.auto ? 'cluster name: ' + nm0.nm : '', res: '' });
    this.cdOk(s);
  }
  // the cluster analyses of the data in memory: this._ckClus by name, the last one first in this._ckClusL
  ckClusAll() { if (this._ckClusRaw !== this._raw) { this._ckClus = {}; this._ckClusL = []; this._ckClusRaw = this._raw; } return this._ckClusL; }
  ckClusName(O) {
    const L = this.ckClusAll(), k = Object.keys(O).find(z => 'name'.startsWith(z) && z.length >= 2); if (k && O[k] !== true) { const nm = String(O[k]).trim(); return !/^[A-Za-z_]\w{0,27}$/.test(nm) ? { err: nm + ' invalid name' } : L.includes(nm) ? { err: nm + ' already defined' } : { nm }; }
    let i = 1; while (L.includes('_clus_' + i) || this._raw.names.some(v => v === '_clus_' + i || v === '_clus_' + i + '_id')) i++; return { nm: '_clus_' + i, auto: true };
  }
  ckClusKeep(q, C) { this._ckClus[q.nm] = C; this._ckClusL.unshift(q.nm); }
  ckClusGet(nm, need) { const L = this.ckClusAll(); if (!L.length) throw this.cwE('no cluster solutions currently defined', 198); const k = nm || L[0], C = this._ckClus[k]; if (!C) throw this.cwE('cluster ' + k + ' not found', 111); if (need && C.type !== 'hierarchical') throw this.cwE('cluster ' + k + ' is not a hierarchical cluster analysis', 198); return { k, C }; }
  // the groups of a hierarchical analysis after its first `use` merges, numbered from left to right in the dendrogram
  ckClusCut(C, use) { const par = Int32Array.from({ length: C.n }, (_, i) => i), find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }; for (let t = 0; t < use; t++) { const a = find(C.merges[t].a), b = find(C.merges[t].b); par[b] = a; } const lab = new Map(); C.order.forEach(i => { const r = find(i); if (!lab.has(r)) lab.set(r, lab.size + 1); }); return Array.from({ length: C.n }, (_, i) => lab.get(find(i))); }
  ckClusTie(C, u) { const H = C.merges; return u > 0 && u < H.length && Math.abs(H[u].h - H[u - 1].h) <= 1e-12 * Math.max(1, Math.abs(H[u].h)); }
  // cluster generate newvar|stub = groups(numlist) | cut(#) [, name(clname) ties(error|skip|fewer|more)]. build .154: the
  // groups are numbered from left to right in the dendrogram, as Stata does
  ckClusterGen(s) {
    const P = this.cdSplit(s), m = P.body.match(/^\w+\s+gen\w*\s+([A-Za-z_]\w*)\s*=\s*(groups?|gr|cut)\s*\(\s*([^)]*(?:\([^)]*\)[^)]*)?)\)\s*$/i);
    if (!m) return 'cluster generate: use  cluster generate g = groups(3)  or  cut(#)';
    const { C } = this.ckClusGet(String(P.O.name || P.O.nam || '').trim(), true), raw = this._raw, n = C.n, cut = /^cut$/i.test(m[2]), made = [];
    const ties = String(P.O.ties || 'error').toLowerCase(), ks = cut ? [null] : this.cwNl(m[3], 'groups()');
    if (!/^(e|er|err|erro|error|s|sk|ski|skip|f|fe|few|fewe|fewer|m|mo|mor|more)$/.test(ties)) return 'ties(): use error, skip, fewer or more'; if (cut && !Number.isFinite(Number(m[3]))) return 'cut() needs a number';
    for (const k0 of ks) { const nm = ks.length > 1 ? m[1] + k0 : m[1]; if (raw.names.includes(nm)) throw this.cwE('variable ' + nm + ' already defined', 110); if (!cut && !(Number.isInteger(k0) && k0 >= 1)) return 'groups() must contain positive integers'; if (!cut && k0 > n) throw this.cwE('insufficient observations to create ' + k0 + ' groups', 2000);
      let use = cut ? C.merges.filter(x => x.h <= Number(m[3])).length : n - k0;
      if (!cut && this.ckClusTie(C, use)) { if (/^e/.test(ties)) throw this.cwE('cannot create ' + k0 + ' groups because of ties', 198); if (/^s/.test(ties)) continue; if (/^f/.test(ties)) while (this.ckClusTie(C, use)) use++; else while (this.ckClusTie(C, use)) use--; }
      made.push({ nm, g: this.ckClusCut(C, use), k: n - use }); }
    made.forEach(q => { const a = new Float64Array(raw.n).fill(NaN); C.rows.forEach((r, i) => { a[r] = q.g[i]; }); this.ckPutCol(q.nm, a, q.k <= 100 ? 'byte' : 'int', false); });
    this.pushLog({ t: 'stata', stata: s, r: made.map(q => { const v = 'df$' + this.cdRq(q.nm); return 'g <- cutree(h, ' + (cut ? 'h = ' + m[3] : 'k = ' + q.k) + '); ' + v + ' <- NA; ' + v + '[i] <- match(g, unique(g[o])); table(' + v + ')'; }).join('\n') + '   # numbered from left to right in the dendrogram, as in Stata', tbl: '', res: '' });
    if (made.length) this._ckClusGen = { k: made[0].k, sizes: Array.from({ length: made[0].k }, (_, k) => made[0].g.filter(v => v === k + 1).length) };
    this.cdOk(s);
  }
  // build .154: cluster kmeans and kmedians varlist [if] [in], k(#) [measure() name() generate() start() iterate(#)] ([MV] cluster
  // kmeans and kmedians): the centers are worked out again after each complete pass over the data, and group g is the one
  // that began at center g. Like Stata it prints nothing but a name it chose; the random starts use R's random numbers.
  ckClusterK(s, sub) {
    const med = /^kmed/.test(sub), cmd = 'cluster ' + (med ? 'kmedians' : 'kmeans'), P = this.cdSplit(s), O = this.ckOpts(P.opt), opt = (full, min) => { const k = Object.keys(O).find(z => full.startsWith(z) && z.length >= min); return k ? O[k] : undefined; };
    const known = [['k', 1], ['measure', 3], ['name', 2], ['generate', 3], ['start', 1], ['iterate', 4], ['keepcenters', 4], ['l2', 2], ['l1', 2], ['l2squared', 3], ['linfinity', 4], ['abs', 3]], bad = Object.keys(O).find(k => !known.some(([f, w]) => f.startsWith(k) && k.length >= w)); if (bad) return 'option ' + bad + ' not allowed'; if (opt('keepcenters', 4)) return 'keepcenters is not available here; nothing was run';
    const vars = this.ckNumList(P.body.split(/\s+/).slice(2).join(' '), 'cluster'); if (!vars.length) return 'varlist required'; if (O.k === undefined) return 'option k() required'; const k = Number(O.k); if (!(Number.isInteger(k) && k >= 1)) return 'k() must be a positive integer';
    const q = this.ckClusName(O), gen = opt('generate', 3), gv = gen !== undefined && gen !== true ? String(gen).trim() : q.nm; if (q.err) return q.err; if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(gv)) return gv + ' invalid name'; if (this._raw.names.includes(gv)) throw this.cwE('variable ' + gv + ' already defined', 110);
    const ms = String(opt('measure', 3) || ['l2squared', 'l1', 'abs', 'linfinity'].find(z => O[z]) || 'L2').trim().toLowerCase(), meas = { l2: 'L2', euclidean: 'L2', l2squared: 'L2squared', l1: 'L1', abs: 'L1', absolute: 'L1', cityblock: 'L1', manhattan: 'L1', linfinity: 'Linfinity', maximum: 'Linfinity' }[ms]; if (!meas) return 'measure(' + ms + ') is not available here (L2, L2squared, L1 and Linfinity are)';
    const rows = this.ckRowsOf(P, vars), n = rows.length, cols = vars.map(v => this.ceNumA(v)), X = rows.map(i => cols.map(a => a[i])), p = vars.length; if (n < k) throw this.cwE('insufficient observations', 2001);
    const dist = (a, b) => { let t = 0; for (let j = 0; j < p; j++) { const d = Math.abs(a[j] - b[j]); t = meas === 'L1' ? t + d : meas === 'Linfinity' ? Math.max(t, d) : t + d * d; } return t; };
    const mid = g => Array.from({ length: k }, (_, c) => { const I = []; g.forEach((v, i) => { if (v === c) I.push(i); }); return I.length ? cols.map((_2, j) => { if (!med) return I.reduce((t, i) => t + X[i][j], 0) / I.length; const v = I.map(i => X[i][j]).sort((a, b) => a - b), h = v.length >> 1; return v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2; }) : null; });
    const st = String(opt('start', 1) || 'krandom').trim(), sm = st.match(/^(\w+)\s*(?:\(\s*([^)]*)\)|\[\s*([^\]]*)\])?\s*$/), so = sm ? sm[1].toLowerCase() : '', arg = sm ? String(sm[2] || sm[3] || '').trim() : ''; let C0 = null, g0 = null;
    const rng = () => { const sd = arg === '' ? undefined : Number(arg); if (sd !== undefined && !(Number.isInteger(sd) && sd >= 0)) throw new Error('start(): the seed must be a nonnegative integer'); return this.ckRng(sd); };
    if (/^kr(a|an|and|ando|andom)?$/.test(so)) C0 = rng().sampleInt(n, k).map(i => X[i - 1].slice()); else if (/^f(i|ir|irs|irst|irstk)?$/.test(so)) C0 = X.slice(0, k).map(r => r.slice()); else if (/^l(a|as|ast|astk)?$/.test(so)) C0 = X.slice(n - k).map(r => r.slice());
    else if (/^r(a|an|and|ando|andom)?$/.test(so)) { const R1 = rng(), lo = cols.map((_, j) => Math.min(...X.map(r => r[j]))), hi = cols.map((_, j) => Math.max(...X.map(r => r[j]))); C0 = Array.from({ length: k }, () => lo.map((v, j) => v + (hi[j] - v) * R1.unif())); }
    else if (/^pr(a|an|and|ando|andom)?$/.test(so)) { const pm = rng().sampleInt(n, n); g0 = new Array(n); pm.forEach((i, t) => { g0[i - 1] = t % k; }); } else if (/^e(v|ve|ver|very|veryk|verykt|verykth)?$/.test(so)) g0 = X.map((_, i) => i % k); else if (/^s(e|eg|egm|egme|egmen|egment|egments)?$/.test(so)) g0 = X.map((_, i) => Math.min(k - 1, Math.floor(i * k / n)));
    else if (/^g(r|ro|rou|roup)?$/.test(so)) { const v = this.cxVarFind(arg); if (!v || !this.cdNum(v)) return 'start(group()): numeric variable required'; const a = this.ceNumA(v), lv = [...new Set(rows.map(i => a[i]).filter(Number.isFinite))].sort((x, y) => x - y); if (lv.length !== k) return 'start(group(' + v + ')) defines ' + lv.length + ' groups, not ' + k; g0 = rows.map(i => lv.indexOf(a[i])); }
    else return 'start(' + st + ') is not available here (krandom, firstk, lastk, random, prandom, everykth, segments and group are)';
    const st0 = C0 ? C0.map(r => r.slice()) : null, g00 = g0; let cen = C0 || mid(g0), g = new Array(n).fill(-1), it = 0; const imax = opt('iterate', 4) !== undefined ? Number(opt('iterate', 4)) : 10000;
    const near = i => { let b = g[i], bd = b >= 0 && cen[b] ? dist(X[i], cen[b]) : Infinity; for (let c = 0; c < k; c++) if (cen[c]) { const d = dist(X[i], cen[c]); if (d < bd) { bd = d; b = c; } } return [b, bd]; };
    while (it++ < imax) { let ch = 0; const nx = X.map((_, i) => near(i)); // a center nobody is closest to moves to the observation farthest from its own center
      for (let c = 0; c < k; c++) if (!nx.some(z => z[0] === c)) { let f = -1; nx.forEach((z, i) => { if ((f < 0 || z[1] > nx[f][1]) && nx.filter(y => y[0] === z[0]).length > 1) f = i; }); if (f < 0) break; cen[c] = X[f].slice(); X.forEach((_, i) => { nx[i] = near(i); }); }
      nx.forEach((z, i) => { if (z[0] !== g[i]) { g[i] = z[0]; ch++; } }); if (!ch) break; cen = mid(g).map((c, j) => c || cen[j]); }
    const a = new Float64Array(this._raw.n).fill(NaN); rows.forEach((r, i) => { a[r] = g[i] + 1; }); this.ckPutCol(gv, a, k <= 100 ? 'byte' : 'int', false, 'Cluster ID');
    this.ckClusKeep(q, { type: 'partition', method: med ? 'kmedians' : 'kmeans', measure: meas, rows, n, vars, k, start: /^kr/.test(so) ? 'krandom' + (arg ? '(' + arg + ')' : '') : st, g: g.map(v => v + 1), dvars: [[gv, 'group variable']], line: s });
    const sizes = cen.map((_, c) => g.filter(v => v === c).length), J = 'na.omit(df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')])';
    const cd = P.ifs || P.inr ? this.crCond(P.ifs, P.inr) : '', gR = 'df$' + this.cdRq(gv), l1 = meas === 'L1', dR = l1 ? 'colSums(abs(t(X) - z))' : meas === 'Linfinity' ? 'apply(abs(t(X) - z), 2, max)' : 'colSums((t(X) - z)^2)', cR = med ? 'median' : 'mean', num = v => this.crNum(v), first = C0 ? (/^f/.test(so) ? 'C <- X[1:' + k + ', , drop = FALSE]' : /^l/.test(so) ? 'C <- X[' + (n - k + 1) + ':' + n + ', , drop = FALSE]' : 'C <- rbind(' + st0.map(z => 'c(' + z.map(num).join(', ') + ')').join(', ') + ')   # the console\'s starting centers') : 'g <- ' + (/^e/.test(so) ? 'rep_len(1:' + k + ', nrow(X))' : /^s/.test(so) ? 'ceiling(seq_len(nrow(X)) * ' + k + ' / nrow(X))' : /^g/.test(so) ? 'as.integer(factor(df$' + this.cdRq(arg) + '[i]))' : 'c(' + g00.map(v => v + 1).join(', ') + ')') + '; C <- apply(X, 2, function(x) tapply(x, g, ' + cR + '))';
    const rr = ['J <- df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]; i <- which(complete.cases(J)' + (cd ? ' & with(df, ' + cd + ')' : '') + '); X <- as.matrix(J[i, ])', first, 'g <- 0; repeat { D <- apply(C, 1, function(z) ' + dR + '); s <- max.col(-D, "first"); if (identical(s, g)) break; g <- s; C <- apply(X, 2, function(x) tapply(x, factor(g, 1:' + k + '), ' + cR + ')) }', gR + ' <- NA; ' + gR + '[i] <- g; C; table(g)   # the centers and the sizes'].join('\n');
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: q.auto ? 'cluster name: ' + q.nm : '', res: (med ? 'K-medians' : 'K-means') + ' · group sizes ' + sizes.join(', ') }); this._ckKm = { g, cen, sizes }; this.cdOk(s);
  }
  // cluster dir, list, drop, use, rename and stop ([MV] cluster utility, cluster stop)
  ckClusterUtil(s, sub) {
    const P = this.cdSplit(s), O = this.ckOpts(P.opt), T = P.body.split(/\s+/).slice(2), L = this.ckClusAll(), say = (t, r) => { this.pushLog({ t: 'stata', stata: s, r: r || '# ' + s.trim(), tbl: t, res: '' }); this.cdOk(s); }, pick = t => { if (t === '_all') return L.slice(); const re = new RegExp('^' + t.replace(/\*/g, '\\w*').replace(/\?/g, '\\w') + '$'), h = L.filter(k => re.test(k)); if (!h.length) throw this.cwE('cluster ' + t + ' not found', 111); return h; };
    if (sub === 'dir') return say(L.join('\n')); if (sub === 'drop') { if (!T.length) return 'cluster drop: name one or more cluster analyses, or _all'; const h = [...new Set(T.flatMap(pick))]; h.forEach(k => { const v = this._ckClus[k].dvars.map(q => q[0]).filter(z => this._raw.names.includes(z)); if (v.length) { this.snap('cluster drop ' + k); v.forEach(z => this.deleteCol(z, { quiet: true })); } delete this._ckClus[k]; }); this._ckClusL = L.filter(k => !h.includes(k)); return say(''); }
    if (sub === 'use') { if (T.length !== 1) return 'cluster use: name one cluster analysis'; const k = this.ckClusGet(T[0]).k; this._ckClusL = [k, ...L.filter(z => z !== k)]; return say(''); }
    if (sub === 'rename') { if (T.length !== 2) return 'cluster rename: use  cluster rename oldname newname'; const k = this.ckClusGet(T[0]).k; if (L.includes(T[1])) return T[1] + ' already defined'; this._ckClus[T[1]] = this._ckClus[k]; delete this._ckClus[k]; this._ckClusL = L.map(z => z === k ? T[1] : z); return say(''); }
    if (sub === 'list') { if (!L.length) throw this.cwE('no cluster solutions currently defined', 198); return say((T.length ? [...new Set(T.flatMap(pick))] : L).flatMap(k => { const C = this._ckClus[k], pad = ' '.repeat(6); return [k + '  (type: ' + C.type + ',  method: ' + C.method + ',  dissimilarity: ' + C.measure + ')', ...C.dvars.map(([v, w], i) => pad + (i ? '      ' : 'vars: ') + v + ' (' + w + ')'), pad.slice(1) + 'other: cmd: ' + C.line.trim(), pad + '      varlist: ' + C.vars.join(' '), ...(C.k ? [pad + '      k: ' + C.k, pad + '      start: ' + C.start] : []), pad + '      range: 0 .']; }).join('\n')); }
    // cluster stop [name] [, rule(calinski | duda) groups(numlist)]
    const { C } = this.ckClusGet(T[0]), ru = String(O.rule || 'calinski').toLowerCase(), duda = ru === 'duda'; if (!duda && !'calinski'.startsWith(ru)) return 'rule(' + ru + ') is not available here (calinski and duda are)'; if (duda && C.type !== 'hierarchical') return 'rule(duda) is allowed only for a hierarchical cluster analysis'; if (C.type !== 'hierarchical' && O.groups) return 'groups() not allowed for a nonhierarchical cluster analysis';
    const cols = C.vars.map(v => this.ceNumA(v)), X = C.rows.map(i => cols.map(a => a[i])), sse = I => cols.reduce((t, _, j) => { const m = I.reduce((q, i) => q + X[i][j], 0) / I.length; return t + I.reduce((q, i) => q + (X[i][j] - m) ** 2, 0); }, 0), N = C.n, tot = sse(X.map((_, i) => i)), by = g => { const M = new Map(); g.forEach((v, i) => { if (!M.has(v)) M.set(v, []); M.get(v).push(i); }); return [...M.values()]; };
    const gl = C.type !== 'hierarchical' ? [C.k] : O.groups ? this.cwNl(O.groups, 'groups()') : Array.from({ length: 15 }, (_, i) => i + 1).filter(k => duda || k > 1), ctr = (t, w) => (' '.repeat(Math.floor((w - t.length) / 2)) + t).padEnd(w), out = [];
    for (const k of gl) { if (!(k >= 1 && k < N) || (C.type === 'hierarchical' && this.ckClusTie(C, N - k)) || (!duda && k < 2)) continue; const G = by(C.type === 'hierarchical' ? this.ckClusCut(C, N - k) : C.g);
      if (!duda) { const W = G.reduce((t, I) => t + sse(I), 0); out.push([k, ((tot - W) / (k - 1) / (W / (N - k))).toFixed(2)]); continue; } if (this.ckClusTie(C, N - k - 1)) continue; const g2 = this.ckClusCut(C, N - k - 1), S2 = G.find(I => new Set(I.map(i => g2[i])).size > 1); if (!S2) continue; const a = by(S2.map(i => g2[i])).map(J => J.map(t => S2[t])), J2 = sse(a[0]) + sse(a[1]), J1 = sse(S2); out.push([k, (J2 / J1).toFixed(4), J2 > 0 ? ((J1 / J2 - 1) * (S2.length - 2)).toFixed(2) : '.']); }
    const w = duda ? [13, 13, 13] : [13, 13], bar = c => c + '-'.repeat(w.reduce((t, v) => t + v, 0) + w.length - 1) + c, line = '|' + w.map(v => '-'.repeat(v)).join('+') + '|';
    return say([bar('+'), ...(duda ? ['|             |         Duda/Hart         |', '|  Number of  |             |  pseudo     |', '|  clusters   | Je(2)/Je(1) |  T-squared  |'] : ['|             |  Calinski/  |', '|  Number of  |  Harabasz   |', '|  clusters   |  pseudo-F   |']), line, ...out.map(r => '|' + r.map((v, i) => i ? v.padStart(9).padEnd(w[i]) : ctr(String(v), w[i])).join('|') + '|'), bar('+')].join('\n'), (C.type === 'hierarchical' ? 'X <- as.matrix(df[i, c(' + C.vars.map(v => JSON.stringify(v)).join(', ') + ')]); ' : '') + 'W <- function(j) sum(scale(X[j, , drop = FALSE], scale = FALSE)^2); k <- c(' + out.map(r => r[0]).join(', ') + ')\n' + (duda ? 't(sapply(k, function(k) { a <- cutree(h, k); b <- cutree(h, k + 1); g <- which(sapply(1:k, function(j) length(unique(b[a == j]))) > 1); j <- which(a == g); q <- sum(sapply(split(j, b[j]), W)) / W(j); c(groups = k, Je2_Je1 = q, pseudo_T2 = (1 / q - 1) * (length(j) - 2)) }))' : 't(sapply(k, function(k) { g <- ' + (C.type === 'hierarchical' ? 'cutree(h, k)' : 'df$' + this.cdRq(C.dvars[0][0]) + '[i]') + '; w <- sum(sapply(split(seq_along(g), g), W)); c(groups = k, pseudo_F = (W(TRUE) - w) / (k - 1) / (w / (nrow(X) - k))) }))'));
  }
  // ---------- R's random numbers for splitsample and lasso: rseed(#) starts them; otherwise set seed # does (before any,
  // Stata's starting seed 123456789). Like the page's R code, a split and the folds after it come from one stream.
  ckRng(seed) {
    const RR = this._E.gmLib.rng.RRNG;
    if (seed !== undefined) { this._ckR = new RR(seed); this._cqSeed = seed; this._cqRng = seed >>> 0; }
    else if (!this._ckR) this._ckR = new RR(this._cqSeed !== undefined ? this._cqSeed : 123456789);
    return this._ckR;
  }
  // a numeric variable written back: a new one goes at the end, an existing one is replaced where it is
  ckPutCol(nm, a, stype, keepLab, label) {
    const raw = this._raw, j0 = raw.names.indexOf(nm);
    if (j0 < 0) this.addDerivedCol(nm, { k: 'n', a }, label || '', 'gen');
    else { this.snap(nm); raw.cols[j0] = { k: 'n', a }; if (!keepLab && raw.vlabs) delete raw.vlabs[nm]; this.setState(st => ({ cols: st.cols.map((c, k) => k === j0 ? Object.assign(this._E.profileCol(raw, j0, st.autoScreen), { idx: j0 }) : c), dver: (st.dver || 0) + 1 })); }
    if (stype) { raw.stype = raw.stype || {}; raw.stype[nm] = stype; }
    this._dataRev = (this._dataRev || 0) + 1; this.clearMemo();
  }
  // options with nested parentheses (the console's parser stops at the first ')'): selection(cv, folds(5) serule) stays whole
  ckOpts(str) {
    const O = {}, t = String(str || ''); let i = 0;
    while (i < t.length) {
      const m = /^[\s,]*([A-Za-z_]\w*)/.exec(t.slice(i)); if (!m) break; i += m[0].length; const k = m[1].toLowerCase(); let j = i; while (t[j] === ' ') j++;
      if (t[j] === '(') { let d = 0, e = j; for (; e < t.length; e++) { if (t[e] === '(') d++; else if (t[e] === ')') { d--; if (!d) break; } } O[k] = t.slice(j + 1, e).trim(); i = e + 1; } else O[k] = true;
    }
    return O;
  }
  // R's form of an if condition (a bare variable is true where it is not 0, as in Stata)
  ckRCond(ifs) { const t = String(ifs || '').trim(); return /^[A-Za-z_]\w*$/.test(t) ? t + ' != 0' : this.rIf ? this.rIf(t) : t; }

  // ---------- mark newmarkvar [if] [in] [weight] ([P] mark): 1 in the rows the command would use, 0 in the others
  ckMark(s) {
    const P = this.cdSplit(s), toks = P.body.split(/\s+/).slice(1), raw = this._raw; if (toks.length !== 1) return toks.length ? 'too many variables specified' : 'newvarname required'; const nm = toks[0]; if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(nm)) return nm + ' invalid name'; if (raw.names.includes(nm)) return 'variable ' + nm + ' already defined';
    const bad = Object.keys(P.O).find(k => !['zeroweight', 'noby'].includes(k)); if (bad) return 'option ' + bad + ' not allowed'; const mk = this.cdRows(P.ifs, P.inr); let w = null; if (P.wv) { const v = this.cxVarFind(P.wv); if (!v || !this.cdNum(v)) return 'the weight must be a numeric variable here'; w = this.ceNumA(v); }
    const a = Float64Array.from({ length: raw.n }, (_, i) => (!mk || mk[i]) && (!w || Number.isFinite(w[i]) && (w[i] > 0 || w[i] === 0 && P.O.zeroweight)) ? 1 : 0); this.ckPutCol(nm, a, 'byte', false);
    this.pushLog({ t: 'stata', stata: s, r: 'df$' + this.cdRq(nm) + ' <- ' + (P.ifs ? 'as.integer(with(df, ' + this.ckRCond(P.ifs) + ') %in% TRUE)' : '1L') + (P.inr ? '   # and 0 outside in ' + P.inr : ''), tbl: '', res: '' }); this.cdOk(s);
  }
  // ---------- markout markvar [varlist] [, strok sysmissok] ([P] mark): markvar becomes 0 in the rows where a variable of
  // varlist is missing. Stata's rule 6: a string variable in the list sets every row to 0, unless strok is given, and then
  // its empty cells do. The Lasso, Ridge and Elastic net pages log it to mark the complete rows before splitsample.
  ckMarkout(s) {
    const P = this.cdSplit(s), O = P.O, raw = this._raw;
    if (P.ifs) return 'if not allowed'; if (P.inr) return 'in range not allowed'; if (P.wv) return 'weights not allowed';
    const toks = P.body.split(/\s+/).slice(1); if (!toks.length) return 'varlist required';
    const mv = this.cxVarFind(toks[0]); if (!mv) return 'variable ' + toks[0] + ' not found'; if (!this.cdNum(mv)) return 'type mismatch: the marker variable ' + mv + ' is a string variable';
    const L = toks.length > 1 ? this.cxVarlist(toks.slice(1).join(' ')) : { vars: [], bad: [] }; if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
    const bad = Object.keys(O).find(k => !['strok', 'sysmissok'].includes(k)); if (bad) return 'option ' + bad + ' not allowed';
    const j0 = raw.names.indexOf(mv), out = Float64Array.from(raw.cols[j0].a, x => x == null ? NaN : x), strs = L.vars.filter(v => !this.cdNum(v));
    if (strs.length && !O.strok) out.fill(0);
    else for (const v of L.vars) { const c = raw.cols[raw.names.indexOf(v)], str = c.k !== 'n';
      for (let i = 0; i < raw.n; i++) { const x = c.a[i]; if (str ? x == null || x === '' : !(x != null && Number.isFinite(x)) && (!O.sysmissok || !!(c.x && c.x[i]))) out[i] = 0; } }
    this.ckPutCol(mv, out, (raw.stype || {})[mv], true);
    const nv = L.vars.filter(v => this.cdNum(v)), q = v => this.cdRq(v), cond = [nv.length ? '!complete.cases(df[c(' + nv.map(v => JSON.stringify(v)).join(', ') + ')])' : '', ...(O.strok ? strs.map(v => '(is.na(df$' + q(v) + ') | df$' + q(v) + ' == "")') : [])].filter(Boolean).join(' | ');
    const rr = strs.length && !O.strok ? 'df$' + q(mv) + ' <- 0   # a string variable in the list marks out every row (Stata\'s rule; strok checks it for "" instead)' : cond ? 'df$' + q(mv) + '[' + cond + '] <- 0' : '# nothing to mark out';
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: '', res: '' }); this.cdOk(s);
  }

  // ---------- splitsample [varlist] [if] [in], generate(newvar[, replace]) [nsplit(#) | split(numlist)] [values(numlist)
  // rseed(#) show] ([D] splitsample): Stata's sample sizes (cumulative sizes round(N·s_k): 101 rows in two give 51 and 50);
  // the rows are drawn with R's random numbers, by sample.int() as the Lasso page's R code draws its training rows, so the
  // page's split is the same here. build .154: balance() splits each group on its own and cluster() whole clusters; rround is
  // not available.
  ckSplitsample(s) {
    const P = this.cdSplit(s), O = P.O, raw = this._raw, key = (full, min) => this.cdHas(O, full, min);
    if (P.wv) return 'weights not allowed';
    const known = [['generate', 3], ['nsplit', 3], ['split', 5], ['values', 3], ['rseed', 5], ['show', 4], ['percent', 3], ['strok', 5], ['cluster', 2], ['balance', 3], ['rround', 6]];
    const bad = Object.keys(O).find(k => !known.some(([f, m]) => f.startsWith(k) && k.length >= m)); if (bad) return 'option ' + bad + ' not allowed';
    if (key('rround', 6)) return 'rround is not available with splitsample here; nothing was made'; const bk = key('balance', 3), ck = key('cluster', 2); if (bk && ck) return 'balance() and cluster() together are not available with splitsample here; nothing was made';
    const BL = bk ? this.cxVarlist(String(O[bk])) : null, cv = ck ? this.cxVarFind(String(O[ck]).trim()) : ''; if (BL && BL.bad.length) return 'variable ' + BL.bad[0] + ' not found'; if (BL && !BL.vars.length) return 'balance(): varlist required'; if (ck && !cv) return 'variable ' + O[ck] + ' not found';
    const gk = key('generate', 3); if (!gk || O[gk] === true) return 'option generate() required';
    const gm = String(O[gk]).match(/^\s*([A-Za-z_]\w*)\s*(?:,\s*(replace))?\s*$/); if (!gm) return 'generate(): use  generate(newvar)  or  generate(newvar, replace)';
    const nm = gm[1]; if (nm.length > 32) return nm + ' invalid name'; const ex = raw.names.indexOf(nm); if (ex >= 0 && !gm[2]) return this.ckFailRc(s, this.cwE('variable ' + nm + ' already defined', 110));
    const sk = key('split', 5), nk = key('nsplit', 3); if (sk && nk) return 'options split() and nsplit() may not be combined';
    let r;
    if (sk) { r = String(O[sk] === true ? '' : O[sk]).trim().split(/[\s,]+/).filter(Boolean).map(Number); if (r.length < 2 || !r.every(v => Number.isFinite(v) && v > 0)) return 'split() takes two or more positive numbers, e.g.  split(0.8 0.2)  or  split(1 1 2)'; }
    else if (nk) { const k = Number(O[nk]); if (!(Number.isInteger(k) && k >= 2)) return 'nsplit() must be an integer greater than 1'; r = new Array(k).fill(1); }
    else r = [1, 1];
    const K = r.length, vk = key('values', 3); let vals = r.map((_, k) => k + 1);
    if (vk) { vals = String(O[vk]).trim().split(/[\s,]+/).filter(Boolean).map(Number); if (vals.some((v, k) => k && v <= vals[k - 1])) return this.ckFailRc(s, this.cwE('values() invalid -- invalid numlist has elements out of order', 124)); if (vals.length !== K) return 'values() needs ' + K + ' numbers, one for each sample'; if (!vals.every(v => Number.isInteger(v) && v >= 0)) return 'values() must be ascending nonnegative integers'; }
    const rk = key('rseed', 5); let seed; if (rk) { seed = Number(O[rk]); if (!(Number.isInteger(seed) && seed >= 0)) return 'rseed() must be a nonnegative integer'; }
    if (key('percent', 3) && !key('show', 4)) return 'percent must be specified with option show';
    // the rows: if, in, and (with a varlist) no missing value in it; string variables only with strok
    const toks = P.body.split(/\s+/).slice(1), all = toks.length === 1 && /^(_all|all|\*)$/.test(toks[0]);
    const L = !toks.length ? { vars: [], bad: [] } : all ? { vars: raw.names.slice(), bad: [] } : this.cxVarlist(toks.join(' ')); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
    const strok = !!key('strok', 5), mk = this.cdRows(P.ifs, P.inr), cols = L.vars.map(v => raw.cols[raw.names.indexOf(v)]).filter(c => c.k === 'n' || strok), el = [];
    for (let i = 0; i < raw.n; i++) { if (mk && !mk[i]) continue; if (cols.every(c => c.k === 'n' ? c.a[i] != null && Number.isFinite(c.a[i]) : c.a[i] != null && c.a[i] !== '')) el.push(i); }
    const n0 = el.length; if (!n0) return 'no observations'; const cellOf = v => { const c = raw.cols[raw.names.indexOf(v)], str = c.k !== 'n'; return i => c.a[i] == null || (!str && !Number.isFinite(c.a[i])) ? (str ? '' : Infinity) : c.a[i]; }, cmp = (x, y) => { for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1; return 0; };
    // the units to be drawn (rows, or whole clusters) and the groups that are split one by one (balance())
    const groupBy = (vs, rows) => { const f = vs.map(cellOf), M2 = new Map(); rows.forEach(i => { const v = f.map(g => g(i)), k = v.join('\u0001'); if (!M2.has(k)) M2.set(k, { v, rows: [] }); M2.get(k).rows.push(i); }); return [...M2.values()].sort((x, y) => cmp(x.v, y.v)); };
    const units = cv ? groupBy([cv], el).map(g => g.rows) : null, N = units ? units.length : n0, parts = BL ? groupBy(BL.vars, el) : [{ v: [], rows: el }], R = r.reduce((t, v) => t + v, 0);
    const sizesOf = n => { const M = []; let cum = 0; r.forEach(v => { cum += v; M.push(Math.floor(n * cum / R + 0.5)); }); M[K - 1] = n; return M; }, M = sizesOf(N);
    const fresh = seed !== undefined ? seed : !this._ckR ? (this._cqSeed !== undefined ? this._cqSeed : 123456789) : null;
    const rng = this.ckRng(seed), drawn = M[K - 2], a = new Float64Array(raw.n).fill(NaN);
    parts.forEach(g => { const U = units || g.rows.map(i => [i]), n = U.length, Mg = sizesOf(n), dr = Mg[K - 2], pick = dr > 0 ? rng.sampleInt(n, dr) : []; U.forEach(q => q.forEach(i => { a[i] = vals[K - 1]; })); pick.forEach((j2, t) => { let k = 0; while (t >= Mg[k]) k++; U[j2 - 1].forEach(i => { a[i] = vals[k]; }); }); g.M = Mg; });
    const mx = vals[K - 1]; this.ckPutCol(nm, a, mx <= 100 ? 'byte' : mx <= 32740 ? 'int' : 'long', false);
    this._ckSplit = BL || cv ? null : { v: nm, seed: fresh, N, drawn, part1: el.filter(i => a[i] === vals[0]) };
    // R: the same draws, sample.int() over the rows splitsample uses
    const okR = [P.ifs ? 'with(df, ' + this.ckRCond(P.ifs) + ') %in% TRUE' : '', cols.length ? 'complete.cases(df[c(' + L.vars.filter((v, k) => raw.cols[raw.names.indexOf(v)].k === 'n' || strok).map(v => JSON.stringify(v)).join(', ') + ')])' : ''].filter(Boolean).join(' & ') || 'rep(TRUE, nrow(df))';
    const q = this.cdRq(nm), rr = BL ? ['# split each group of ' + BL.vars.join(', ') + ' on its own', 'df$' + q + ' <- NA; ok <- which(' + okR + ')', (seed !== undefined ? 'set.seed(' + seed + '); ' : '') + 'for (g in split(ok, df[ok, c(' + BL.vars.map(v => JSON.stringify(v)).join(', ') + ')], drop = TRUE)) { M <- round(length(g) * cumsum(c(' + r.join(', ') + ')) / ' + R + ' + 1e-9); g <- g[sample.int(length(g))]; df$' + q + '[g] <- rep(c(' + vals.join(', ') + '), diff(c(0, M))) }'].join('\n') : cv ? ['# draw whole clusters of ' + cv, (seed !== undefined ? 'set.seed(' + seed + '); ' : '') + 'u <- sort(unique(df$' + this.cdRq(cv) + '[' + okR + '])); u <- u[sample.int(length(u))]', 'df$' + q + ' <- rep(c(' + vals.join(', ') + '), c(' + M.map((m2, k) => m2 - (k ? M[k - 1] : 0)).join(', ') + '))[match(df$' + this.cdRq(cv) + ', u)]'].join('\n') : ['ok <- which(' + okR + ')' + (P.inr ? '   # and the rows of in ' + P.inr : ''), (seed !== undefined ? 'set.seed(' + seed + '); ' : '') + 's <- sample.int(length(ok), ' + drawn + ')' + (seed !== undefined ? '' : '   # R\'s random numbers continue from the last set.seed()'),
      'df$' + q + ' <- NA; df$' + q + '[ok] <- ' + vals[K - 1], ...M.slice(0, K - 1).map((m2, k) => 'df$' + q + '[ok[s[' + ((k ? M[k - 1] : 0) + 1) + ':' + m2 + ']]] <- ' + vals[k]).filter((_, k) => M[k] > (k ? M[k - 1] : 0))].join('\n');
    let tbl = '';
    if (key('show', 4) && BL) {   // build .154: the groups in rows, the samples in columns, as list prints them
      const pc = !!key('percent', 3), S0 = g => g.M.map((m2, k) => m2 - (k ? g.M[k - 1] : 0)), hd = [...BL.vars, ...vals.map(v => nm + ' ' + v), 'Total'], fm = (z, n) => pc ? (100 * z / n).toFixed(2) : this.fmtN(z);
      const B = parts.map(g => [...g.v.map((v, k) => v === Infinity ? '.' : typeof v === 'number' ? (this.vlabel ? this.vlabel(BL.vars[k], v) : String(v)) : v), ...S0(g).map(z => fm(z, g.rows.length)), fm(g.rows.length, g.rows.length)]), W = hd.map((h, k) => Math.max(h.length, ...B.map(b => String(b[k]).length))), line = b => '  | ' + b.map((v, k) => String(v).padStart(W[k])).join('   ') + ' |', dash = '-'.repeat(W.reduce((t, v) => t + v, 0) + 3 * (W.length - 1) + 2);
      const few = parts.some(g => S0(g).some(z => !z)); tbl = [...(few ? ['note: some groups defined by balance() do not contain every sample value.', ''] : []), '  +' + dash + '+', line(hd), '  |' + dash + '|', ...B.flatMap((b, i) => [...(i && BL.vars.length > 1 && parts[i].v[0] !== parts[i - 1].v[0] ? ['  |' + dash + '|'] : []), line(b)]), '  +' + dash + '+'].join('\n') + '\n'; }
    else if (key('show', 4)) { const Rp = (v, w) => String(v).padStart(w), f2 = v => v.toFixed(2), sz = M.map((m2, k) => m2 - (k ? M[k - 1] : 0)); let c2 = 0;
      const hw = nm.length > 11 ? nm.match(/.{1,11}/g) : [nm]; tbl = [...hw.slice(0, -1).map(t => Rp(t, 11) + ' |'), Rp(hw[hw.length - 1], 11) + ' |' + Rp('Freq.', 11) + Rp('Percent', 12) + Rp('Cum.', 12), '-'.repeat(12) + '+' + '-'.repeat(35), ...sz.map((z, k) => { c2 += z; return Rp(vals[k], 11) + ' |' + Rp(this.fmtN(z), 11) + Rp(f2(100 * z / N), 12) + Rp(f2(100 * c2 / N), 12); }), '-'.repeat(12) + '+' + '-'.repeat(35), Rp('Total', 11) + ' |' + Rp(this.fmtN(N), 11) + Rp('100.00', 12)].join('\n') + '\n'; }
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl, res: '' }); this.cdOk(s);
  }

  // ---------- lasso linear|logit y x… [if] [in] [, selection(cv[, folds(#) serule alllambdas]) rseed(#)] and elasticnet …,
  // alpha(#) ([LASSO] lasso, elasticnet): glmnet's path and cross-validation (cv.glmnet), as the Lasso, Ridge and Elastic net
  // pages fit them, in Stata's layout. The folds are drawn with R's random numbers. On the first sample of splitsample …,
  // rseed(#), the same rseed(#) continues the split's stream, as the page's R code does (set.seed, sample.int, then
  // cv.glmnet), so the page's logged code gives the page's numbers; Stata draws its own folds, so its numbers differ. A
  // factor variable i.x enters with an indicator for every level, as Stata's does (build .154; ib#.x leaves the base out).
  ckLasso(s, w0) {
    const P = this.cdSplit(s), O = this.ckOpts(P.opt), E = this._E, en = w0 === 'elasticnet';
    if (P.wv && !/\[\s*iw/i.test(s)) return ({ p: 'p', a: 'a', f: 'f' })[P.wt[0]] + 'weights not allowed' + (P.wt === 'fw' ? '\n(fweights go with selection(bic) or selection(none), which are not available here)' : '\n(' + w0 + ' takes iweights: [iw=' + P.wv + '])');   // build .154: iweights
    const wv = P.wv ? this.ckNumList(P.wv, w0)[0] : '';
    const T = P.body.split(/\s+/).slice(1), fam = (T[0] || '').toLowerCase(), lg = fam === 'logit';
    if (!/^(linear|logit)$/.test(fam)) return /^(probit|poisson|cox)$/.test(fam) ? w0 + ' ' + fam + ' is not available here (linear and logit are); nothing was run' : w0 + ': use  ' + w0 + ' linear y x1 x2 …  or  ' + w0 + ' logit y x1 x2 …';
    if (T.length < 3) return 'too few variables specified';
    if (T.some(t => /[()]/.test(t.replace(/^i?b\((first|last|freq)\)\./i, '')))) return 'variables in parentheses (always included) are not available here; nothing was run';
    const y = this.ckNumList(T[1], w0)[0], terms = [];
    for (const t of T.slice(2)) { if (/#/.test(t)) return 'interactions are not available with ' + w0 + ' here; nothing was run';
      const fm = t.match(/^(i|c|i?bn?|i?b\d+|i?b\((?:first|last|freq)\))\.(\w+)$/i);
      if (fm) { const v = this.cxVarFind(fm[2]); if (!v) return 'variable ' + fm[2] + ' not found'; if (!this.cdNum(v)) return 'string variables not allowed in varlist; ' + v + ' is a string variable (encode it first)'; terms.push({ v, fac: !/^c$/i.test(fm[1]), base: /\d/.test(fm[1]) ? +fm[1].replace(/\D/g, '') : /\(/.test(fm[1]) ? fm[1].replace(/^.*\(|\)$/g, '').toLowerCase() : undefined }); }
      else this.ckNumList(t, w0).forEach(v => terms.push({ v, fac: false })); }
    const okO = ['selection', 'rseed', 'nolog', 'log', 'stop', 'grid', ...(en ? ['alphas'] : [])], bad = Object.keys(O).find(k => !okO.some(a => a.startsWith(k) && k.length >= 3));
    if (bad) return /^folds?$/.test(bad) ? 'option folds() not allowed — the folds go in selection():  selection(cv, folds(5))' : 'option ' + bad + ' is not available with ' + w0 + ' here; nothing was run';
    const sk = Object.keys(O).find(k => 'selection'.startsWith(k) && k.length >= 3), sm = String(sk && O[sk] !== true ? O[sk] : 'cv').match(/^\s*(\w+)\s*(?:,(.*))?$/);
    if (!sm) return 'selection(): use  selection(cv, folds(5) serule)'; if (!/^cv$/i.test(sm[1])) return 'selection(' + sm[1] + ') is not available here (selection(cv) is); nothing was run';
    const so = sm[2] ? this.ckOpts(sm[2]) : {}, sbad = Object.keys(so).find(k => !['folds', 'serule', 'alllambdas'].some(a => a.startsWith(k) && k.length >= 4)); if (sbad) return 'selection(cv, ' + sbad + ') is not available here (folds(), serule and alllambdas are); nothing was run';
    const fk = Object.keys(so).find(k => 'folds'.startsWith(k) && k.length >= 4), K = fk ? Number(so[fk]) : 10, serule = Object.keys(so).some(k => 'serule'.startsWith(k) && k.length >= 4);
    if (!(Number.isInteger(K) && K >= 3)) return 'folds() must be an integer, 3 or more here';
    const g1 = re => { const k = Object.keys(O).find(z => re.test(z)); return k ? O[k] : undefined; }, nolog = !!g1(/^nolog$/), stT = g1(/^stop$/), grT = g1(/^grid$/); let stop = 1e-5, ng = 100, ratio = null;
    if (stT !== undefined) { stop = Number(stT); if (stT === true || !(stop >= 0)) return 'stop() takes a number of 0 or more'; }
    if (grT !== undefined) { const q = String(grT).match(/^\s*(\d+)\s*(?:,\s*ratio\(\s*([\d.eE+-]+)\s*\)\s*)?$/); if (!q || !(+q[1] >= 2)) return 'grid(): use  grid(#)  or  grid(#, ratio(#))'; ng = +q[1]; if (q[2]) ratio = Number(q[2]); }
    let alphas = [1];
    if (en) { const ak = Object.keys(O).find(k => 'alphas'.startsWith(k) && k.length >= 3), av = ak && O[ak] !== true ? String(O[ak]).trim().split(/[\s,]+/).filter(Boolean) : [];
      try { alphas = ak ? this.cwNl(av.join(' '), 'alphas()') : [0.5, 0.75, 1]; } catch (e) { return String(e && e.message || e); } alphas = [...new Set(alphas)].sort((p, q) => q - p);   // build .154: the default grid 0.5 0.75 1
      if (!alphas.length || alphas.some(v => !(v >= 0 && v <= 1))) return 'alphas() must contain numbers between 0 and 1'; }
    const rk = Object.keys(O).find(k => 'rseed'.startsWith(k) && k.length >= 5); let seed; if (rk) { seed = Number(O[rk]); if (!(Number.isInteger(seed) && seed >= 0)) return 'rseed() must be a nonnegative integer'; }
    const uv = [...new Set(terms.map(t => t.v))].filter(v => v !== y), wa = wv ? this.ceNumA(wv) : null, rows = this.ckRowsOf(P, wv ? [y, ...uv, wv] : [y, ...uv]).filter(i => !wa || wa[i] > 0); if (!rows.length) return 'no observations';
    const spec = [], omit = [];
    for (const v of uv) { const t = terms.find(z => z.v === v && z.fac) || { v, fac: false };
      if (!t.fac) { spec.push({ v, lab: v }); continue; }
      const a = this.ceNumA(v), lv = [...new Set(rows.map(i => a[i]))].sort((p, q) => p - q); if (lv.some(l => l < 0 || l !== Math.floor(l))) return 'factor variables may not contain negative or noninteger values; ' + v;
      if (t.base === 'first') t.base = lv[0]; else if (t.base === 'last') t.base = lv[lv.length - 1]; else if (t.base === 'freq') { const n = l => rows.reduce((k, i) => k + (a[i] === l ? 1 : 0), 0); t.base = lv.reduce((m, l) => n(l) > n(m) ? l : m); }   // build .154
      lv.filter(l => l !== t.base).forEach(l => spec.push({ v, l, lab: l + '.' + v })); if (lv.includes(t.base)) omit.push(t.base + 'b.' + v + ' omitted'); }
    if (rows.length < K) return 'folds(' + K + ') is more than the number of observations (' + rows.length + ')';
    // build .154: a covariate that repeats a later one (a second coding of the same groups) is left out, with Stata's note
    const dupN = []; { const vec = z => { const c = this.ckLassoCols([z])[0], x = rows.map(i => c(i)), mu = x.reduce((t, v) => t + v, 0) / x.length, sd = Math.sqrt(x.reduce((t, v) => t + (v - mu) ** 2, 0)); if (!(sd > 0)) return null; const f = x.find(v => Math.abs(v - mu) > 1e-9 * sd) < mu ? -sd : sd; return x.map(v => (v - mu) / f); }, Z = spec.map(vec), key = z => z.slice(0, 40).map(v => v.toFixed(8)).join(' '), last = new Map(); Z.forEach((z, k) => { if (z) last.set(key(z), k); });
      const out = spec.map((q, k) => { const l = Z[k] ? last.get(key(Z[k])) : k; return l > k && spec[l].v !== q.v && Z[l].every((v, i) => Math.abs(v - Z[k][i]) < 1e-9); }); for (let k = spec.length - 1; k >= 0; k--) if (out[k]) { dupN.unshift('note: ' + spec[k].lab + ' omitted because of collinearity with another variable.'); spec.splice(k, 1); } }
    const W0w = wa ? rows.map(i => wa[i]) : null, cols = this.ckLassoCols(spec), ya = this.ceNumA(y), Y = rows.map(i => lg ? (ya[i] !== 0 ? 1 : 0) : ya[i]), X = rows.map(i => cols.map(c => c(i)));
    if (lg && new Set(Y).size < 2) return 'outcome does not vary';
    // the random numbers: on splitsample's first sample with its rseed(#), the folds continue the split's stream
    const sp = this._ckSplit, replay = seed !== undefined && !!sp && sp.seed === seed && sp.part1.length === rows.length && sp.part1.every((r2, k) => r2 === rows[k]), rng = this.ckRng(seed);
    if (replay && sp.drawn > 0) rng.sampleInt(sp.N, sp.drawn);
    // build .154: Stata's path and its choice ([LASSO] lasso, Methods and formulas; Stata 19's log). The CV function is worked
    // out from the largest lambda down and the search ends once three smaller lambdas lie above the minimum by more than
    // 0.001 of it (and, after logit, five have been seen), or where the deviance changes by less than stop(); the ridge
    // (alpha 0) and alllambdas work out every lambda first. Several alphas share the folds and one augmented lambda grid.
    const G = E.gmLib.glmnet, warns = [], fam2 = lg ? 'binomial' : 'gaussian', all = Object.keys(so).some(k => 'alllambdas'.startsWith(k) && k.length >= 4), one = cols.length === 1, XX = one ? X.map(r2 => [r2[0], 0]) : X, multi = alphas.length > 1, own = multi || stop !== 1e-5 || ng !== 100 || ratio !== null, warn = w => { if (!warns.includes(w)) warns.push(w); };
    const paths = []; let foldid = null, first = 1;
    try {
      let grid = null; if (own) { const rt = ratio || (rows.length > cols.length ? 1e-4 : 1e-2), g0 = alphas.map(a => { const mx = G.glmnet(XX, Y, { family: fam2, alpha: a, weights: W0w, warn }).lambda[0]; return Array.from({ length: ng }, (_, i) => mx * Math.pow(rt, i / (ng - 1))); }).sort((p, q) => q[0] - p[0]);
        grid = g0.flatMap((g, i) => i + 1 < g0.length ? g.filter(l => l > g0[i + 1][0] * (1 + 1e-9)) : g); }
      for (const alpha of alphas) {
        const m = G.cvGlmnet(XX, Y, { family: fam2, alpha, nfolds: K, rng, foldid, lambdas: grid, weights: W0w, warn }); foldid = m.foldid; const lam = m.lambda, dev = lam.map(l => m.fit.devRatio[m.fit.lambda.indexOf(l)]), ridge = alpha === 0, full = ridge || all;
        let last = lam.length, stopped = last < (grid ? grid.length : ng), found = false; if (grid && stop > 0) for (let i = 5; i < last; i++) if (!ridge && dev[i] > 0 && (dev[i] - dev[i - 1]) / dev[i] < stop) { last = i + 1; stopped = true; break; }
        if (!full) for (let i = 1; i < last; i++) { let mi = 0; for (let k = 1; k <= i; k++) if (m.cvm[k] < m.cvm[mi]) mi = k; let over = 0; for (let k = mi + 1; k <= i; k++) if ((m.cvm[k] - m.cvm[mi]) / m.cvm[mi] > 1e-3) over++; if (over >= 3 && (!lg || i - mi >= 5)) { last = i + 1; found = true; stopped = false; break; } }
        let mi = 0; for (let k = 1; k < last; k++) if (m.cvm[k] < m.cvm[mi]) mi = k; let se = mi; const lim = m.cvm[mi] + m.cvsd[mi]; for (let k = 0; k <= mi; k++) if (m.cvm[k] <= lim) { se = k; break; }
        const sets = lam.slice(0, last).map(l => { const b = m.fit.beta[m.fit.lambda.indexOf(l)]; return cols.map((_, j) => j).filter(j => b[j] !== 0); });
        paths.push({ alpha, m, lam: lam.slice(0, last), cvm: m.cvm.slice(0, last), sets, last, stopped, found, full, mi, pick: serule ? se : mi, first, ngrid: grid ? grid.length : ng, ridge }); first += last;
      }
    } catch (e) { return w0 + ': ' + (e && e.message || e); }
    const bp = paths.reduce((p, q) => q.cvm[q.pick] < p.cvm[p.pick] ? q : p), alpha = bp.alpha, star = bp.lam[bp.pick], sId = bp.first + bp.pick;
    const wn = W0w ? (q => W0w.map(v => v / q))(W0w.reduce((t, v) => t + v, 0)) : Y.map(() => 1 / Y.length), my = W0w ? Y.reduce((t, v, i) => t + wn[i] * v, 0) : Y.reduce((t, v) => t + v, 0) / Y.length, d0 = lg ? -2 * (my * Math.log(my) + (1 - my) * Math.log(1 - my)) : W0w ? Y.reduce((t, v, i) => t + wn[i] * (v - my) ** 2, 0) : Y.reduce((t, v) => t + (v - my) ** 2, 0) / Y.length;
    const Rp = (v, w) => String(v).padStart(w), G9 = v => this.stataG(v), W0 = en ? 14 : 8, nw = spec.length > 9 ? 2 : 1, cw = en ? 9 : 10;
    // the iteration log: one line for each lambda and one for its folds; the ridge and alllambdas list the lambdas, then the folds
    const gl = (q, i) => 'Grid value ' + (i + 1 + ':').padEnd(7) + 'lambda = ' + Rp(q.ridge && !i ? (q.lam[0] * 1e5 >= 1e7 ? this.cwE2(q.lam[0] * 1e5) : G9(q.lam[0] * 1e5)) : G9(q.lam[i]), 8) + '   no. of nonzero coef. = ' + Rp(q.sets[i].length, nw), tens = (n, w) => { let t = ''; for (let k = 10; k <= n; k += 10) t += k + (k + 2 <= n ? '.'.repeat(Math.min(4, Math.floor((n - k) / 2))) : ''); return t; }, fl = 'Folds: ' + Array.from({ length: K }, (_, i) => i === 0 || i % 5 === 4 ? String(i + 1) : '.').join('') + '   CVF = ';
    const nfnd = !serule && paths.some(q => q.stopped && q.mi === q.last - 1 && q === bp), logL = nolog ? [] : paths.flatMap((q, qi) => [...(multi ? ['alpha ' + (qi + 1) + ' of ' + paths.length + ': alpha = ' + q.alpha, ''] : []),
      ...(q.full ? ['Evaluating up to ' + q.ngrid + ' lambdas in grid ...', ...q.lam.map((_, i) => gl(q, i)), ...(q.stopped ? ['... change in deviance stopping tolerance reached'] : []), '', K + '-fold cross-validation with ' + q.last + ' lambdas ...', ...Array.from({ length: K }, (_, f) => 'Fold ' + Rp(f + 1, 2) + ' of ' + Rp(K, 2) + ':  ' + tens(q.last)), '... cross-validation complete']
        : [K + '-fold cross-validation with ' + q.ngrid + ' lambdas ...', ...q.lam.flatMap((_, i) => [gl(q, i), fl + Rp(G9(q.cvm[i]), 8)]), q.found ? '... cross-validation complete ... minimum found' : q.stopped ? '... change in deviance stopping tolerance reached ... last lambda selected' : '... cross-validation complete', ...(!serule && q.stopped && q.mi === q.last - 1 ? ['Minimum of CV function not found; lambda selected based on stop() stopping', 'criterion.'] : [])]), ...(qi < paths.length - 1 ? [''] : [])]);
    const H = (l, k, v) => l.padEnd(W0 + (en ? 35 : 36)) + k.padEnd(18) + '= ' + Rp(v, 10), rule = '-'.repeat(W0 + (en ? 65 : 66)), sep = '-'.repeat(W0 + 1) + '+' + '-'.repeat(en ? 63 : 64), rul = serule ? 'cross-validation one s.e. rule' : 'cross-validation';
    const out = [...warns.map(w => 'note: ' + w), ...omit, ...dupN, ...logL, '',
      H((en ? 'Elastic net ' : 'Lasso ') + fam + ' model', 'No. of obs', this.fmtN(rows.length)), H('', 'No. of covariates', String(spec.length)), H('Selection: ' + rul[0].toUpperCase() + rul.slice(1), 'No. of CV folds', String(K)), '', rule,
      ' '.repeat(W0) + ' |' + ' '.repeat(28) + Rp('No. of', cw) + Rp('Out-of-', 13) + Rp(lg ? '' : 'CV mean', 13),
      ' '.repeat(W0) + ' |' + ' '.repeat(28) + Rp('nonzero', cw) + Rp('sample', 13) + Rp(lg ? 'CV mean' : 'prediction', 13),
      (en ? 'alpha' + Rp('ID', W0 - 5) : Rp('ID', W0)) + ' |' + Rp('Description', 16) + Rp('lambda', 12) + Rp('coef.', cw) + Rp(lg ? 'dev. ratio' : 'R-squared', 13) + Rp(lg ? 'deviance' : 'error', 13)].map(l => l.replace(/\s+$/, ''));
    for (const q of paths) { out.push(sep); if (en) out.push(q.alpha.toFixed(3).padEnd(W0) + ' |'); const L = [...new Set([0, ...(q === bp ? [q.pick - 1, q.pick, q.pick + 1] : []), q.last - 1])].filter(i => i >= 0 && i < q.last).sort((x, z) => x - z);
      for (const i of L) { const cv = q.cvm[i], sl = q === bp && i === q.pick, desc = sl ? 'selected lambda' : i === 0 ? 'first lambda' : i === q.last - 1 ? 'last lambda' : i < q.pick ? 'lambda before' : 'lambda after'; out.push(Rp((sl ? '* ' : '') + (q.first + i), W0) + ' |' + Rp(desc, 16) + Rp(G9(q.lam[i]), 12) + Rp(q.sets[i].length, cw) + Rp((1 - cv / d0).toFixed(4), 13) + Rp(G9(cv), 13)); } }
    out.push(rule, '* ' + (en ? 'alpha and lambda' : 'lambda') + ' selected by ' + rul + '.', ...(nfnd ? ['Note: Minimum of CV function not found; lambda selected based on stop()', '      stopping criterion.'] : []));
    const fi = bp.m.fit.lambda.indexOf(star), b = [bp.m.fit.a0[fi], ...bp.m.fit.beta[fi]].slice(0, cols.length + 1), sdx = cols.map((_, j) => { const xs = X.map(r2 => r2[j]), mu = xs.reduce((t, v) => t + v, 0) / xs.length; return Math.sqrt(xs.reduce((t, v) => t + (v - mu) ** 2, 0) / xs.length); });
    this._ckLasso = { w0, fam, y, spec, rows, b, sdx, alpha, lambda: star, serule, K, sId, ifs: P.ifs, paths: paths.map(q => ({ alpha: q.alpha, first: q.first, last: q.last, lam: q.lam, cvm: q.cvm, sets: q.sets })), rul };
    this._ceLast = null;   // the earlier model's results are cleared; predict after a lasso is ckLassoPredict
    const at = bp.pick === bp.m.lambda.indexOf(bp.m.lambda1se) && serule ? 'lambda.1se' : bp.pick === bp.m.lambda.indexOf(bp.m.lambdaMin) && !serule ? 'lambda.min' : ''; this._ckLasso.at = at ? '"' + at + '"' : this.cwRn(star);
    const xf = this.crLassoX(spec, uv), yR = lg ? 'as.numeric(d[["' + y + '"]] != 0)' : 'd[["' + y + '"]]', fam3 = 'family = "' + fam2 + '"', wR = wv ? ', weights = d[["' + wv + '"]]' : '', bi = paths.indexOf(bp);
    this._ckLasso.xf = xf; const tab = (o, q) => 'i <- 1:' + q.last + '; cbind(ID = i' + (q.first > 1 ? ' + ' + (q.first - 1) : '') + ', lambda = ' + o + '$lambda[i], nonzero = ' + o + '$nzero[i], CVF = ' + o + '$cvm[i], ratio = 1 - ' + o + '$cvm[i] / (' + o + '$glmnet.fit$nulldev / nrow(X)))';
    const rr = ['library(glmnet)', 'd <- na.omit(' + (P.ifs ? 'subset(df, ' + this.ckRCond(P.ifs) + ')' : 'df') + '[c(' + [y, ...uv, ...(wv ? [wv] : [])].map(v => JSON.stringify(v)).join(', ') + ')])', xf + '; X <- Xf(d)' + (spec.some(z => z.l !== undefined) ? '   # an indicator for every level, as Stata' : cols.length === 1 ? '   # glmnet needs two columns: the second one is constant' : ''),
      seed !== undefined ? 'set.seed(' + seed + ')' + (replay ? '; invisible(sample.int(' + sp.N + ', ' + sp.drawn + '))   # splitsample\'s draws first: the folds continue the same random numbers, as the page\'s R code' : '') : '# the folds continue R\'s random numbers from the last set.seed()',
      ...(own ? ['foldid <- sample(rep(seq_len(' + K + '), length.out = nrow(X))); a <- c(' + alphas.join(', ') + ')', 'g <- sort(sapply(a, function(z) glmnet(X, ' + yR + ', ' + fam3 + ', alpha = z' + wR + ')$lambda[1]), decreasing = TRUE)   # the largest lambda of each alpha, and one grid for all',
        'g <- lapply(g, function(z) z * ' + this.cwRn(ratio || (rows.length > cols.length ? 1e-4 : 1e-2)) + '^((0:' + (ng - 1) + ') / ' + (ng - 1) + ')); g <- unlist(lapply(seq_along(g), function(i) if (i < length(g)) g[[i]][g[[i]] > g[[i + 1]][1] * (1 + 1e-9)] else g[[i]]))',
        'M <- lapply(a, function(z) cv.glmnet(X, ' + yR + ', ' + fam3 + ', alpha = z' + wR + ', lambda = g, foldid = foldid)); m <- M[[' + (bi + 1) + ']]' + (multi ? '   # the alpha with the smallest error' : ''), ...paths.map((q, k) => tab('M[[' + (k + 1) + ']]', q) + (multi ? '   # alpha = ' + q.alpha : ''))]
        : ['m <- cv.glmnet(X, ' + yR + ', ' + fam3 + ', alpha = ' + alpha + wR + ', nfolds = ' + K + ')', tab('m', bp) + '   # ratio: ' + (lg ? 'the deviance ratio' : 'the R-squared') + ' outside the fold']),
      'c(lambda = ' + (at ? 'm$' + at : this.cwRn(star)) + ', N = nrow(X), covariates = ' + spec.length + ')   # ' + (at ? (serule ? 'lambda.1se: the one-standard-error rule' : 'lambda.min: the cross-validation minimum') : 'Stata\'s choice')].join('\n');
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: out.join('\n') + '\n', res: (en ? 'Elastic net' : 'Lasso') + ' · λ = ' + G9(star) + ' · ' + bp.sets[bp.pick].length + ' nonzero' });
    this.cdOk(s);
  }
  // the covariate columns of a lasso: a variable's values, or a factor level's 0/1 indicator (missing where x is)
  ckLassoCols(spec) { return spec.map(z => { const a = this.ceNumA(z.v); return z.l === undefined ? i => a[i] : i => Number.isFinite(a[i]) ? (a[i] === z.l ? 1 : 0) : NaN; }); }
  // the postselection coefficients: regress (lasso linear) or logit (lasso logit) on the selected covariates, the lasso's rows
  ckPostsel(L, sel) {
    const cols = this.ckLassoCols(L.spec), ya = this.ceNumA(L.y), X = L.rows.map(i => [1, ...sel.map(j => cols[j](i))]), Y = L.rows.map(i => L.fam === 'logit' ? (ya[i] !== 0 ? 1 : 0) : ya[i]), p = X[0].length;
    const solve = (A, v) => { const n = A.length, M = A.map((r2, i) => [...r2, v[i]]);
      for (let c = 0; c < n; c++) { let pv = c; for (let r2 = c + 1; r2 < n; r2++) if (Math.abs(M[r2][c]) > Math.abs(M[pv][c])) pv = r2; if (Math.abs(M[pv][c]) < 1e-12 * Math.max(1, Math.abs(M[c][c]))) return null; [M[c], M[pv]] = [M[pv], M[c]];
        for (let r2 = 0; r2 < n; r2++) if (r2 !== c) { const f = M[r2][c] / M[c][c]; for (let k = c; k <= n; k++) M[r2][k] -= f * M[c][k]; } }
      return M.map((r2, i) => r2[n] / M[i][i]); };
    const xtwx = w => Array.from({ length: p }, (_, a) => Array.from({ length: p }, (__, c) => X.reduce((t, r2, i) => t + w[i] * r2[a] * r2[c], 0))), xtwz = (w, z) => Array.from({ length: p }, (_, a) => X.reduce((t, r2, i) => t + w[i] * r2[a] * z[i], 0));
    // build .154: every level of a factor can be selected; the column that the earlier ones and _cons repeat is omitted, as regress does
    { const Q = [X.map(() => 1)], drop = []; Q[0] = Q[0].map(v => v / Math.sqrt(X.length)); for (let j = 1; j < p; j++) { let c = X.map(r2 => r2[j]); const n0 = Math.sqrt(c.reduce((t, v) => t + v * v, 0)); for (let r = 0; r < 2; r++) for (const q of Q) { const d = q.reduce((t, v, i) => t + v * c[i], 0); c = c.map((v, i) => v - d * q[i]); } const n1 = Math.sqrt(c.reduce((t, v) => t + v * v, 0)); if (n1 < 1e-7 * n0) drop.push(j); else Q.push(c.map(v => v / n1)); }
      if (drop.length) { const keep = sel.filter((_, k) => !drop.includes(k + 1)), b2 = this.ckPostsel(L, keep); if (typeof b2 === 'string') return b2; const out = [b2[0]]; sel.forEach(j => { const k = keep.indexOf(j); out.push(k < 0 ? 0 : b2[k + 1]); }); return out; } }
    if (L.fam !== 'logit') { const one = Y.map(() => 1), b = solve(xtwx(one), xtwz(one, Y)); return b || 'postselection: the selected variables are collinear'; }
    let b = new Array(p).fill(0);
    for (let it = 0; it < 50; it++) { const eta = X.map(r2 => r2.reduce((t, v, k) => t + v * b[k], 0)), pr = eta.map(e => 1 / (1 + Math.exp(-e))), w = pr.map(q => Math.max(q * (1 - q), 1e-10)), z = eta.map((e, i) => e + (Y[i] - pr[i]) / w[i]);
      const nb = solve(xtwx(w), xtwz(w, z)); if (!nb) return 'postselection: the selected variables are collinear'; const d = Math.max(...nb.map((v, k) => Math.abs(v - b[k]))); b = nb; if (d < 1e-10) return b; }
    return 'postselection: the logit did not converge (perfect prediction?)';
  }
  // build .154: estimates store and restore keep a lasso under a name, for lassocoef and lassogof
  ckLassoStore(s) {
    const m = s.match(/^\w+\s+(sto|stor|store|res|rest|resto|restor|restore|drop|clear)\b\s*([^,]*)/i); if (!m) return false; const sub = m[1].toLowerCase(), nm = m[2].trim(), M = this._ckLas = this._ckLas || new Map();
    if (sub === 'clear') { M.clear(); return false; } if (sub === 'drop') { nm.split(/\s+/).forEach(k => k === '_all' ? M.clear() : M.delete(k)); return false; }
    if (/^sto/.test(sub)) { if (this._ceLast || !this._ckLasso) { M.delete(nm); return false; } if (!/^[A-Za-z_]\w{0,26}$/.test(nm)) return nm + ' is not a valid name'; M.set(nm, this._ckLasso); this.pushLog({ t: 'stata', stata: s, r: nm + ' <- m   # keep the fitted model', tbl: '', res: '' }); this.cdOk(s); return true; }
    if (!M.has(nm)) return false; this._ckLasso = M.get(nm); this._ceLast = null; this.pushLog({ t: 'stata', stata: s, r: 'm <- ' + nm, tbl: '(results ' + nm + ' are active now)', res: '' }); this.cdOk(s); return true;
  }
  // the lassos a postestimation command names (none, or a dot: the last one)
  ckLassoGet(P) {
    const toks = P.body.split(/\s+/).slice(1), M = this._ckLas || new Map(); if (!toks.length) toks.push('.');
    return toks.map(k => { if (k === '.') { if (!this._ckLasso || this._ceLast) throw this.cwE('last estimates (.) not found', 301); return { k, L: this._ckLasso }; } if (!M.has(k)) throw this.cwE('estimation result ' + k + ' not found', 111); return { k, L: M.get(k) }; });
  }
  // ---------- lassocoef [names] [, display(x | coef[, standardized penalized postselection eform]) sort(none | names |
  // coef[, …]) nolegend nofvlabel] ([LASSO] lassocoef): the variables the lasso selected (nonzero at the selected lambda)
  // and _cons, the levels of a factor under its name. standardized multiplies each coefficient by its covariate's
  // standard deviation (the N divisor lasso standardizes with)
  ckLassocoef(s) {
    const P = this.cdSplit(s), O = this.ckOpts(P.opt); let E; try { E = this.ckLassoGet(P); } catch (e) { return this.ckFailRc(s, e); }
    if (P.ifs || P.inr) return 'if not allowed';
    const bad = Object.keys(O).find(k => !['display', 'nolegend', 'nofvlabel', 'fvlabel', 'sort'].some(a => a.startsWith(k) && k.length >= 4)); if (bad) return 'option ' + bad + ' is not available with lassocoef here';
    const opt = k0 => { const k = Object.keys(O).find(z => k0.startsWith(z) && z.length >= 4); return k ? O[k] : undefined; }, kinds = (t, what) => { let kind = 'standardized', ef = false; for (const w of t.trim().split(/[\s,]+/).filter(Boolean).map(z => z.toLowerCase())) { if ('standardized'.startsWith(w) && w.length >= 3) kind = 'standardized'; else if ('penalized'.startsWith(w) && w.length >= 3) kind = 'penalized'; else if ('postselection'.startsWith(w) && w.length >= 4) kind = 'postselection'; else if (w === 'eform' && what === 'display') ef = true; else throw new Error(what + '(coef, ' + w + ') is not available here (standardized, penalized and postselection are)'); } return { kind, ef }; };
    const dT = opt('display'), dm = String(dT !== undefined && dT !== true ? dT : 'x').trim().match(/^(x|u|coef)\s*(?:,([\s\S]*))?$/i); if (!dm) return 'display(): use  display(x)  or  display(coef, penalized)';
    const sT = opt('sort'), sm = String(sT !== undefined && sT !== true ? sT : 'none').trim().match(/^(none|names|coef)\s*(?:,([\s\S]*))?$/i); if (!sm) return 'sort(): use  sort(none),  sort(names)  or  sort(coef, standardized)';
    let D, SO; try { D = /coef/i.test(dm[1]) ? kinds(dm[2] || '', 'display') : (dm[2] || '').trim() ? (() => { throw new Error('display(' + dm[1] + ') takes no options'); })() : null; SO = /coef/i.test(sm[1]) ? kinds(sm[2] || '', 'sort') : null; } catch (e) { return String(e.message || e); }
    const valsOf = (L, kind) => { const sel = L.b.slice(1).map((v, j) => v !== 0 ? j : -1).filter(j => j >= 0), ps = kind === 'postselection' ? this.ckPostsel(L, sel) : null; if (typeof ps === 'string') throw new Error(ps); return new Map([...sel.map((j, k) => [L.spec[j].lab, kind === 'postselection' ? ps[k + 1] : kind === 'penalized' ? L.b[j + 1] : L.b[j + 1] * L.sdx[j]]), ['_cons', kind === 'postselection' ? ps[0] : kind === 'penalized' ? L.b[0] : 0]]); };
    let V, order; const info = new Map(); E.forEach(({ L }) => L.spec.forEach(z => { if (!info.has(z.lab)) info.set(z.lab, z); }));
    try { V = E.map(({ L }) => valsOf(L, D ? D.kind : 'penalized')); order = [...info.keys()].filter(k => V.some(v => v.has(k)));
      if (/names/i.test(sm[1])) order.sort((a, c) => { const x = info.get(a), z = info.get(c); return x.v < z.v ? -1 : x.v > z.v ? 1 : (x.l || 0) - (z.l || 0); });
      if (SO) { const w = E.map(({ L }) => valsOf(L, SO.kind)), key = k => { const q = w.find(v => v.has(k)); return [w.indexOf(q), -Math.abs(q.get(k))]; }; order.sort((a, c) => { const x = key(a), z = key(c); return x[0] - z[0] || x[1] - z[1]; }); } } catch (e) { return String(e.message || e); }
    const Rp = (v, w) => String(v).padStart(w), G9 = v => this.stataG(v), one = E.length === 1, W = E.map(({ k }) => Math.max(8, one ? 0 : Math.min(k.length, 26)) + 2), num = !!opt('nofvlabel');
    const ctr = (t, w) => (' '.repeat(Math.floor((w - t.length) / 2)) + t).padEnd(w), cell = (v, w) => v === undefined ? ' '.repeat(w) : D ? Rp(G9(D.ef ? Math.exp(v) : v), w) : ctr(' x', w), rule = '-'.repeat(13 + 1 + W.reduce((t, v) => t + v, 0)), T = [rule, Rp('', 12) + ' |' + E.map(({ k }, i) => D ? Rp(k === '.' ? 'active' : this.abbr(k, 26), W[i]) : ctr(k === '.' ? 'active' : this.abbr(k, 26), W[i])).join(''), '-'.repeat(13) + '+' + '-'.repeat(rule.length - 14)], blank = Rp('', 12) + ' |';
    let prev; for (const k of [...order, '_cons']) { const z = info.get(k) || {}, fac = z.l !== undefined, cells = V.map((v, i) => cell(v.get(k), W[i])).join('');
      if (prev !== undefined && (fac ? prev !== z.v : prev !== '')) T.push(blank); if (fac && prev !== z.v) T.push(Rp(this.abbr(z.v, 12), 12) + ' |');
      T.push((fac ? Rp(this.abbr(num || !this.vlabel ? String(z.l) : this.vlabel(z.v, z.l), 11), 11) + '  |' : Rp(this.abbr(k, 12), 12) + ' |') + cells); prev = fac ? z.v : ''; }
    T.push(rule); if (!Object.keys(O).some(k => 'nolegend'.startsWith(k) && k.length >= 4)) T.push('Legend:', '  b - base level', '  e - empty cell', '  o - omitted', ...(D ? [] : ['  x - estimated']));
    const L = E[0].L, sel = L.b.slice(1).map((v, j) => v !== 0 ? j : -1).filter(j => j >= 0), rr = (D && D.kind === 'postselection' ? this.crLassoPost(L) + '\n' : D && D.kind === 'standardized' ? 'b <- coef(m, s = ' + L.at + ')[, 1]; b <- c(b[-1] * apply(X, 2, function(x) sqrt(mean((x - mean(x))^2))), b[1])   # glmnet standardizes with the N divisor\n' : 'b <- coef(m, s = ' + L.at + ')[, 1]; ') + (D && D.ef ? 'exp(b[b != 0])' : D ? 'b[b != 0]' : 'names(b)[b != 0]');
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: T.join('\n') + '\n', res: '' }); this.cdOk(s);
  }
  // an error with its own return code, shown as the command's error (_rc)
  ckFailRc(s, e) { this._cqRc = e && e.rc || 198; return String(e && e.message || e); }
  // ---------- lassoknots [, alllambdas] ([LASSO] lassoknots): the lambdas where covariates enter or leave the model
  ckLassoknots(s) {
    const P = this.cdSplit(s), O = this.ckOpts(P.opt); let E; try { E = this.ckLassoGet(P); } catch (e) { return this.ckFailRc(s, e); } const L = E[0].L, bad = Object.keys(O).find(k => !('alllambdas'.startsWith(k) && k.length >= 4)); if (bad) return 'option ' + bad + ' is not available with lassoknots here (alllambdas is); nothing was run';
    if (L.w0 === 'elasticnet') return 'lassoknots after elasticnet is not available here (after lasso it is); nothing was run';
    const all = Object.keys(O).length > 0, q = L.paths[0], Rp = (v, w) => String(v).padStart(w), G9 = v => this.stataG(v), lg = L.fam === 'logit', nm = j => L.spec[j].lab, rows = [];
    const cols3 = (tag, names) => { const out = []; for (let i = 0; i < names.length; i += 3) out.push((i ? '  ' : tag + ' ') + names.slice(i, i + 3).map(n => n.padEnd(9)).join(' ').replace(/\s+$/, '')); return out; };
    q.sets.forEach((st, i) => { const pv = i ? q.sets[i - 1] : [], A = st.filter(j => !pv.includes(j)).map(nm), D = pv.filter(j => !st.includes(j)).map(nm), id = q.first + i, sel = id === L.sId; if (!all && !A.length && !D.length && !sel && i !== q.last - 1) return;
      const V = [...cols3('A', A), ...cols3('R', D)]; if (!V.length) V.push('U'); V.forEach((t, k) => rows.push((k ? Rp('', 6) + ' |' + ' '.repeat(31) : Rp((sel ? '* ' : '') + id, 6) + ' |' + Rp(G9(q.lam[i]), 9) + Rp(st.length, 11) + Rp(G9(q.cvm[i]), 10) + ' ') + '| ' + t)); });
    const line = '-'.repeat(80), T = [line, '       |              No. of   ' + (lg ? '        ' : 'CV mean ') + '|', '       |             nonzero   ' + (lg ? 'CV mean ' : '  pred. ') + '|      Variables (A)dded, (R)emoved,', '    ID |   lambda      coef.  ' + (lg ? 'deviance ' : '   error ') + '|           or left (U)nchanged', '-------+' + '-'.repeat(31) + '+' + '-'.repeat(40), ...rows, line, '* lambda selected by ' + L.rul + '.'];
    this.pushLog({ t: 'stata', stata: s, r: 'i <- 1:' + q.last + '; cbind(ID = i, lambda = m$lambda[i], nonzero = m$nzero[i], CVF = m$cvm[i]); plot(m)   # m$glmnet.fit$beta: the coefficients along the path', tbl: T.join('\n') + '\n', res: '' }); this.cdOk(s);
  }
  // ---------- predict newvar [if] [in] [, xb | pr penalized postselection] after lasso and elasticnet ([LASSO] lasso postestimation)
  ckLassoPredict(s) {
    const L = this._ckLasso, P = this.cdSplit(s), O = P.O, lg = L.fam === 'logit', toks = P.body.split(/\s+/).slice(1), raw = this._raw; let ty = 'float'; if (/^(double|float)$/i.test(toks[0] || '')) ty = toks.shift().toLowerCase();
    if (toks.length !== 1 || !/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(toks[0])) return 'predict needs one new variable name, e.g.  predict yhat'; const nm = toks[0]; if (raw.names.includes(nm)) return 'variable ' + nm + ' already defined';
    const bad = Object.keys(O).find(k => !['xb', 'pr', 'penalized', 'postselection'].some(a => a === k || a.startsWith(k) && k.length >= 4)); if (bad || O.pr && !lg) return 'option ' + (bad || 'pr') + ' not allowed'; const post = Object.keys(O).some(k => k.length >= 4 && 'postselection'.startsWith(k)), pen = Object.keys(O).some(k => k.length >= 4 && 'penalized'.startsWith(k)); if (post && pen) return 'only one of penalized or postselection is allowed';
    const st = O.xb || !lg ? 'xb' : 'pr', sel = L.b.slice(1).map((v, j) => v !== 0 ? j : -1).filter(j => j >= 0), b = post ? this.ckPostsel(L, sel) : [L.b[0], ...sel.map(j => L.b[j + 1])]; if (typeof b === 'string') return b;
    const cols = this.ckLassoCols(L.spec), mk = this.cdRows(P.ifs, P.inr), a = new Float64Array(raw.n).fill(NaN); let miss = 0; for (let i = 0; i < raw.n; i++) { if (!mk || mk[i]) { const xb = b[0] + sel.reduce((t, j, k) => t + b[k + 1] * cols[j](i), 0); a[i] = st === 'pr' ? 1 / (1 + Math.exp(-xb)) : xb; if (ty === 'float') a[i] = Math.fround(a[i]); } if (!Number.isFinite(a[i])) { a[i] = NaN; miss++; } }
    this.ckPutCol(nm, a, ty, false, st === 'pr' ? 'Pr(' + L.y + ')' : 'Linear prediction');
    const as = [!O.xb && !O.pr ? st : '', !post && !pen ? 'penalized' : ''].filter(Boolean), what = (st === 'pr' ? 'Pr(' + L.y + ')' : 'linear prediction') + ' with ' + (post ? 'postselection' : 'penalized') + ' coefficients', note = as.length ? '(option' + (as.length > 1 ? 's ' : ' ') + as.join(' ') + ' assumed; ' + what + ')' : '';
    this.pushLog({ t: 'stata', stata: s, r: (post ? this.crLassoPost(L) + '\n' : '') + 'df$' + this.cdRq(nm) + ' <- ' + (st === 'pr' ? 'plogis(' : '') + 'drop(cbind(1, Xf(df)) %*% ' + (post ? 'b)' : 'coef(m, s = ' + L.at + ')[, 1])') + (st === 'pr' ? ')' : '') + (P.ifs || P.inr ? '; df$' + this.cdRq(nm) + '[!(with(df, ' + (this.crCond(P.ifs, P.inr) || 'TRUE') + ') %in% TRUE)] <- NA' : ''), tbl: [note, miss ? '(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)' : ''].filter(Boolean).join('\n'), res: '' }); this.cdOk(s);
  }
  // ---------- lassogof [if] [in] [, over(varname) postselection] ([LASSO] lassogof): the fit of the last lasso's predictions,
  // MSE and R-squared (linear) or deviance and deviance ratio (logit), in each sample of over() or in all the data;
  // a row counts when the outcome and the selected covariates are there
  ckLassogof(s) {
    const P = this.cdSplit(s), O = P.O; let E; try { E = this.ckLassoGet(P); } catch (e) { return this.ckFailRc(s, e); }
    if (P.wv) return 'weights not allowed';
    const bad = Object.keys(O).find(k => !['penalized', 'postselection', 'over', 'noweights'].some(a => a.startsWith(k) && k.length >= 4)); if (bad) return 'option ' + bad + ' not allowed';
    const post = Object.keys(O).some(k => 'postselection'.startsWith(k) && k.length >= 4), oneL = E.length === 1 && E[0].k === '.'; let ov = ''; if (O.over !== undefined) { ov = this.cxVarFind(String(O.over).trim()); if (!ov) return 'variable ' + O.over + ' not found'; if (!this.cdNum(ov)) return 'option matrow() not allowed'; }   // build .154: Stata's own error for a string variable in over()
    if (new Set(E.map(q => q.L.fam)).size > 1) return 'the lassos named are of different models (linear and logit); nothing was run'; const res = []; for (const { k, L } of E) { const sel = L.b.slice(1).map((v, j) => v !== 0 ? j : -1).filter(j => j >= 0);
    const b = post ? this.ckPostsel(L, sel) : [L.b[0], ...sel.map(j => L.b[j + 1])]; if (typeof b === 'string') return b;
    const cols = this.ckLassoCols(L.spec), ya = this.ceNumA(L.y), ok = i => Number.isFinite(ya[i]) && sel.every(j => Number.isFinite(cols[j](i))), raw = this._raw, mk = P.ifs || P.inr ? this.cdRows(P.ifs, P.inr) : null;
    let groups;
    if (ov) { const ga = this.ceFac(ov).a, by = new Map();
      for (let i = 0; i < raw.n; i++) { if ((mk && !mk[i]) || !this.ceOk(ga[i]) || !ok(i)) continue; const g = ga[i]; if (!by.has(g)) by.set(g, []); by.get(g).push(i); }
      groups = [...by.keys()].sort((p, q) => typeof p === 'number' && typeof q === 'number' ? p - q : String(p) < String(q) ? -1 : 1).map(g => ({ lab: typeof g === 'number' && this.vlabel ? this.vlabel(ov, g) : String(g), rows: by.get(g) })); }
    else groups = [{ lab: '', rows: Array.from({ length: raw.n }, (_, i) => i).filter(i => (!mk || mk[i]) && ok(i)) }];   // build .158: without an if every row of the data, not only those the lasso was fitted to, as in Stata
    if (groups.every(g => !g.rows.length)) return 'no observations'; res.push({ k, L, sel, b, cols, ya, groups }); }
    const { L } = E[0], lg = L.fam === 'logit', sp = x => x > 30 ? x : Math.log1p(Math.exp(x));
    const gof = (rows, q) => { const { b, sel, cols, ya } = q, xb = rows.map(i => b[0] + sel.reduce((t, j, k) => t + b[k + 1] * cols[j](i), 0)), n = rows.length;
      if (lg) { const yt = rows.map(i => ya[i] !== 0 ? 1 : 0), m1 = yt.reduce((t, v) => t + v, 0) / n, D = -2 / n * yt.reduce((t, v, k) => t + v * xb[k] - sp(xb[k]), 0), D0 = -2 / n * yt.reduce((t, v) => t + (v ? Math.log(m1) : Math.log(1 - m1)), 0); return [D, (D0 - D) / D0, n]; }
      const yv = rows.map(i => ya[i]), my = yv.reduce((t, v) => t + v, 0) / n, rss = yv.reduce((t, v, k) => t + (v - xb[k]) ** 2, 0), tss = yv.reduce((t, v) => t + (v - my) ** 2, 0); return [rss / n, 1 - rss / tss, n]; };
    const Rp = (v, w) => String(v).padStart(w), G9 = v => this.stataG(v), cells = (g, q) => { const r = gof(g.rows, q); return Rp(G9(r[0]), 12) + Rp(Number.isFinite(r[1]) ? r[1].toFixed(4) : '.', 13) + Rp(this.fmtN(r[2]), 11); };
    const h1 = Rp(lg ? 'Deviance' : 'MSE', 12) + Rp(lg ? 'ratio' : 'R-squared', 13) + Rp('Obs', 11), h0 = Rp('', 12) + Rp('Deviance', 13), T = [post ? 'Postselection coefficients' : 'Penalized coefficients'];
    // build .154: named lassos have a Name column; the group column is as wide as in Stata's log
    if (oneL && ov) T.push('-'.repeat(49), ...(lg ? [Rp('', 11) + ' |' + h0] : []), Rp(this.abbr(ov, 11), 11) + ' |' + h1, '-'.repeat(12) + '+' + '-'.repeat(36), ...res[0].groups.map(g => Rp(this.abbr(g.lab, 11), 11) + ' |' + cells(g, res[0])), '-'.repeat(49));
    else if (oneL) T.push('-'.repeat(36), ...(lg ? [h0] : []), h1, '-'.repeat(36), cells(res[0].groups[0], res[0]), '-'.repeat(36));
    else { const lw = ov ? 23 : 12, r1 = '-'.repeat(lw + 38), r2 = '-'.repeat(lw + 1) + '+' + '-'.repeat(36), nmH = ov ? 'Name' + Rp(this.abbr(ov, 12), lw - 4) : 'Name'.padEnd(lw); T.push(r1, ...(lg ? [Rp('', lw) + ' |' + h0] : []), nmH + ' |' + h1);
      if (!ov) T.push(r2, ...res.map(q => this.abbr(q.k === '.' ? 'active' : q.k, 12).padEnd(12) + ' |' + cells(q.groups[0], q))); else res.forEach(q => T.push(r2, (q.k === '.' ? 'active' : q.k).padEnd(lw) + ' |', ...q.groups.map(g => Rp(this.abbr(g.lab, 12), lw) + ' |' + cells(g, q)))); T.push(r1); }
    const yr = 'z[["' + L.y + '"]]', cd = P.ifs || P.inr ? this.crCond(P.ifs, P.inr) : '', vs = [...new Set([L.y, ...L.spec.map(z => z.v), ...(ov ? [ov] : [])])];
    const rr = [post ? this.crLassoPost(L) : 'b <- coef(m, s = ' + L.at + ')[, 1]', 'gof <- function(z) { p <- drop(cbind(1, Xf(z)) %*% b); y <- ' + (lg ? 'as.numeric(' + yr + ' != 0); D <- -2 * mean(y * p - log1p(exp(p))); m <- mean(y); c(Deviance = D, ratio = 1 - D / (-2 * (m * log(m) + (1 - m) * log(1 - m)))' : yr + '; c(MSE = mean((y - p)^2), R2 = 1 - sum((y - p)^2) / sum((y - mean(y))^2)') + ', Obs = length(y)) }',
      'dd <- na.omit(' + (cd ? 'subset(df, ' + cd + ')' : 'df') + '[c(' + vs.map(v => JSON.stringify(v)).join(', ') + ')]); ' + (ov ? 't(sapply(split(dd, dd[["' + ov + '"]]), gof))' : 'gof(dd)')].join('\n');
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: T.join('\n') + '\n', res: '' }); this.cdOk(s);
  }
  // ---------- mi set, mi register, mi impute, mi describe, mi estimate ([MI] mi set, mi impute chained, mi impute regress,
  // mi describe, mi estimate): the Multiple imputation page's mice() and pooling from the console. mi impute chained checks
  // the specification and prints Stata's summary; with mice's own methods, (pmm, knn(5)) for numbers, (logit) for two
  // categories and (mlogit) for more, the imputations are drawn by R's mice (the page's engine and random numbers) when
  // mi estimate first uses them, the model's variables first (y, its covariates, then the other chained variables), as
  // the page orders them, so the page's logged code gives the page's estimates. build .154: (regress) and other knn(),
  // mi impute regress, pmm, logit and mlogit, replace, and mi describe; mi estimate takes any variable of the data and
  // pools as Stata does: Barnard and Rubin's degrees of freedom after regress, the large-sample ones after logit and
  // poisson, the average RVI, the largest FMI and the equal-FMI model F test (Reiter 2007; Li, Raghunathan and Rubin 1991).
  ckMi(s) {
    const m = s.match(/^mi\s+(\w+)\b\s*([\s\S]*)$/i); if (!m) return 'mi: use  mi set wide,  mi register imputed …,  mi impute chained …  or  mi estimate: …';
    const sub = m[1].toLowerCase(), rest = m[2], one = f => { try { return f(); } catch (e) { return this.ckFailRc(s, e); } };
    if (sub === 'set') return this.ckMiSet(s, rest);
    if (sub === 'unset') { if (!this._ckMi) return this.ckMiNo(s); this._ckMi = null; this.pushLog({ t: 'stata', stata: s, r: '# mi unset: an ordinary data set again', tbl: '', res: '' }); this.cdOk(s); return; }
    if (/^conv(e|er|ert)?$/.test(sub)) { const t = (rest.trim().split(/[\s,]+/)[0] || '').toLowerCase(); if (!this._ckMi) return this.ckMiNo(s); if (!/^(wide|mlong|flong)$/.test(t)) return 'mi convert: use  mi convert wide,  mlong  or  flong'; this._ckMi.style = t; this.pushLog({ t: 'stata', stata: s, r: '# the style of the imputed data matters in Stata only', tbl: '', res: '' }); this.cdOk(s); return; }
    if (/^reg(i|is|ist|iste|ister)?$/.test(sub)) return this.ckMiRegister(s, rest);
    if (/^unreg(i|is|ist|iste|ister)?$/.test(sub)) { const M = this._ckMi; if (!M) return this.ckMiNo(s); const L = this.cxVarlist(rest.trim()); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found'; for (const v of L.vars) { M.imputed = M.imputed.filter(x => x !== v); M.regular = M.regular.filter(x => x !== v); M.store.delete(v); } this.pushLog({ t: 'stata', stata: s, r: '# mi unregister ' + L.vars.join(' '), tbl: '', res: '' }); this.cdOk(s); return; }
    if (/^imp(u|ut|ute)?$/.test(sub)) return one(() => this.ckMiImpute(s, rest));
    if (/^d(e|es|esc|escr|escri|escrib|escribe)?$/.test(sub)) return this.ckMiDescribe(s, rest);
    if (/^est(i|im|ima|imat|imate)?$/.test(sub)) return one(() => this.ckMiEstimate(s));
    return 'mi ' + sub + ' is not available here (mi set, mi register, mi impute, mi describe, mi estimate, mi convert and mi unset are)';
  }
  ckMiNo(s) { return this.ckFailRc(s, this.cwE('data not mi set', 119)); }
  ckMiSet(s, rest) {
    const t = rest.trim().split(/\s+/).filter(Boolean), st = (t[0] || '').toLowerCase();
    if (/^m$/i.test(t[0] || '')) return 'mi set M and mi set m are not available here';
    if (!/^(wide|mlong|flong|flongsep)$/.test(st)) return 'mi set: use  mi set wide  (mlong, flong and flongsep name work the same here)';
    if (st === 'flongsep' && !t[1]) return 'mi set flongsep: name required';
    if (this._ckMi) return this.ckFailRc(s, this.cwE('data already mi set ' + this._ckMi.style + (st === this._ckMi.style ? '' : '\n    type mi convert ' + st + ' to convert data to ' + st + ' format'), 459));
    this._ckMi = { style: st, imputed: [], regular: [], spec: null, m: 0, store: new Map() };
    this.pushLog({ t: 'stata', stata: s, r: '# mi set ' + st + ': R keeps the data frame as it is; mice() returns the imputations', tbl: '', res: '' }); this.cdOk(s);
  }
  // the rows with a missing value in any of these variables
  ckMiInc(vs) { const cols = vs.map(v => this.ceNumA(v)); let k = 0; for (let i = 0; i < this._raw.n; i++) if (cols.some(a => !Number.isFinite(a[i]))) k++; return k; }
  ckMiRegister(s, rest) {
    const M = this._ckMi; if (!M) return this.ckMiNo(s);
    const t = rest.trim().split(/\s+/).filter(Boolean), kind = (t[0] || '').toLowerCase();
    if (kind === 'passive') return 'mi register passive is not available here';
    if (!/^(imputed|regular)$/.test(kind)) return 'mi register: use  mi register imputed varlist  (or regular varlist)';
    if (t.length < 2) return 'varlist required';
    const L = this.cxVarlist(t.slice(1).join(' ')); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
    for (const v of L.vars) { if (!this.cdNum(v)) return v + ' is a string variable; encode it first (encode ' + v + ', generate(' + v + '_c))'; const other = kind === 'imputed' ? 'regular' : 'imputed'; if (M[other].includes(v)) return this.ckFailRc(s, this.cwE('variable ' + v + ' already registered as ' + other, 110)); }
    const before = kind === 'imputed' ? this.ckMiInc(M.imputed) : 0; L.vars.forEach(v => { if (!M[kind].includes(v)) M[kind].push(v); }); const now = kind === 'imputed' ? this.ckMiInc(M.imputed) - before : 0;
    this.pushLog({ t: 'stata', stata: s, r: '# ' + (kind === 'imputed' ? 'the variables mice() imputes: ' : 'complete variables: ') + L.vars.join(' '), tbl: now && M.style !== 'wide' ? '(' + this.fmtN(now) + ' m=0 obs now marked as incomplete)\n' : '', res: '' }); this.cdOk(s);
  }
  ckMiDescribe(s, rest) {
    const M = this._ckMi; if (!M) return this.ckMiNo(s); if (/\S/.test(rest)) return 'mi describe takes no options here';
    const R = (v, w) => String(v).padStart(w), n = this._raw.n, inc = this.ckMiInc(M.imputed), t = M.time || new Date(), two = v => String(v).padStart(2, '0'), ago = Math.max(0, Math.floor((Date.now() - t.getTime()) / 1000)), reg = [...M.imputed, ...M.regular], un = this._raw.names.length - reg.length;
    const when = two(t.getDate()) + ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'][t.getMonth()] + t.getFullYear() + ' ' + two(t.getHours()) + ':' + two(t.getMinutes()) + ':' + two(t.getSeconds()) + ', ' + (ago < 60 ? ago + ' second' + (ago === 1 ? '' : 's') : 'approximately ' + Math.round(ago / 60) + ' minute' + (Math.round(ago / 60) === 1 ? '' : 's')) + ' ago', miss = v => this.ckMiInc([v]);
    const sys = M.style === 'wide' ? '1; _mi_miss' : '3; _mi_m _mi_id _mi_miss', T = ['Style: ' + M.style, '       last mi update ' + when, '', 'Observations:', '   Complete   ' + R(this.fmtN(n - inc), 10), '   Incomplete ' + R(this.fmtN(inc), 10) + '  (M = ' + M.m + ' imputation' + (M.m === 1 ? '' : 's') + ')', '   ' + '-'.repeat(21), '   Total      ' + R(this.fmtN(n), 10), '',
      'Variables:', '   Imputed: ' + M.imputed.length + (M.imputed.length ? '; ' + M.imputed.map(v => v + '(' + miss(v) + ')').join(' ') : ''), '', '   Passive: 0', '', '   Regular: ' + M.regular.length + (M.regular.length ? '; ' + M.regular.join(' ') : ''), '', '   System:  ' + sys, '', '   (there ' + (un === 1 ? 'is 1 unregistered variable' : 'are ' + (un ? un : 'no') + ' unregistered variables') + (un && un < 6 ? '; ' + this._raw.names.filter(v => !reg.includes(v)).join(' ') : '') + ')'];
    this.pushLog({ t: 'stata', stata: s, r: 'colSums(is.na(df[' + 'c(' + M.imputed.map(v => JSON.stringify(v)).join(', ') + ')]))   # missing values to impute', tbl: T.join('\n') + '\n', res: '' }); this.cdOk(s);
  }
  // the first position of a pattern outside parentheses
  ckAt0(str, re) { let d = 0; for (let i = 0; i < str.length; i++) { const ch = str[i]; if (!d && re.test(str.slice(i))) return i; if (ch === '(') d++; else if (ch === ')') d--; } return -1; }
  ckMiImpute(s, rest) {
    const M = this._ckMi; if (!M) return this.ckMiNo(s);
    const mm = rest.match(/^(\w+)\s*([\s\S]*)$/); let meth = mm ? mm[1].toLowerCase() : ''; if (/^reg(r|re|res|ress)?$/.test(meth)) meth = 'regress'; const chained = /^chain(e|ed)?$/.test(meth);
    if (!chained && !/^(regress|pmm|logit|mlogit)$/.test(meth)) return 'mi impute ' + meth + ' is not available here (chained, regress, pmm, logit and mlogit are)';
    const txt = mm[2], at = this.ckAt0(txt, /^,/), body = (at < 0 ? txt : txt.slice(0, at)).trim(), O = this.ckOpts(at < 0 ? '' : txt.slice(at + 1));
    const bad = Object.keys(O).find(k => !['add', 'burnin', 'rseed', 'dots', 'noisily', 'replace', ...(chained ? [] : ['knn'])].some(a => a.startsWith(k) && k.length >= Math.min(3, a.length))); if (bad) return 'option ' + bad + ' is not available with mi impute ' + meth + ' here; nothing was imputed';
    const ia = this.ckAt0(body, /^\s+if\s/), spec = (ia < 0 ? body : body.slice(0, ia)).trim(), ifs = ia < 0 ? '' : body.slice(ia).replace(/^\s+if\s+/, '').trim();
    const vars = [], seen = new Set(), M0 = v => { if (!M.imputed.includes(v)) throw this.cwE(chained ? v + ': must be registered as imputed; see mi register\n -- above applies to specification (' + vars._cur + ') ' + v + '\nmi impute chained: invalid specification;\n    see above error messages' : v + ': must be registered as imputed; see mi register', 198); };
    let rhs = '';
    if (chained) {
      const eq = this.ckAt0(spec, /^=/), lhs = (eq < 0 ? spec : spec.slice(0, eq)).trim(); rhs = eq < 0 ? '' : spec.slice(eq + 1).trim(); let i = 0;
      while (i < lhs.length) {
        while (lhs[i] === ' ') i++; if (i >= lhs.length) break;
        if (lhs[i] !== '(') return 'mi impute chained: each group starts with its method in parentheses, e.g.  (pmm, knn(5)) y x1  (logit) x2_c';
        let d = 0, j = i; for (; j < lhs.length; j++) { if (lhs[j] === '(') d++; else if (lhs[j] === ')') { d--; if (!d) break; } } if (d) return 'mi impute chained: unbalanced parentheses';
        const inside = lhs.slice(i + 1, j).trim(), nx = this.ckAt0(lhs.slice(j + 1), /^\(/), vtxt = nx < 0 ? lhs.slice(j + 1) : lhs.slice(j + 1, j + 1 + nx); i = nx < 0 ? lhs.length : j + 1 + nx;
        const im = inside.match(/^(\w+)\s*(?:,([\s\S]*))?$/); if (!im || /\sif\s/.test(' ' + inside + ' ')) return 'mi impute chained: (' + inside + ') — per-method if conditions are not available here';
        const md = /^reg(r|re|res|ress)?$/i.test(im[1]) ? 'regress' : im[1].toLowerCase(), mo = this.ckOpts(im[2] || ''), mob = Object.keys(mo).filter(k => !(md === 'pmm' && k === 'knn'));
        if (!['pmm', 'regress', 'logit', 'mlogit'].includes(md)) return '(' + md + ') is not available here: the methods are (regress) and (pmm, knn(#)) for numbers, (logit) for two categories and (mlogit) for more';
        if (mob.length) return '(' + md + ', ' + mob[0] + ') is not available here; nothing was imputed';
        const knn = md === 'pmm' ? Number(mo.knn) : 0; if (md === 'pmm' && !(Number.isInteger(knn) && knn >= 1)) return 'option knn() required: (pmm, knn(5)) draws from the 5 nearest neighbors';
        const L = this.cxVarlist(vtxt.trim()); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found'; if (!L.vars.length) return 'mi impute chained: (' + inside + ') has no variables';
        vars._cur = md + ' ' + (md === 'pmm' ? ', knn(' + knn + ')' : ''); for (const v of L.vars) { if (seen.has(v)) return 'variable ' + v + ' is listed twice'; M0(v); seen.add(v); vars.push({ v, imp: true, fac: md === 'logit' || md === 'mlogit', md, knn }); }
      }
      if (!vars.length) return 'mi impute chained: name the variables to impute, e.g.  (pmm, knn(5)) y x1 = x2';
    } else {
      const toks = spec.split(/\s+/).filter(Boolean), v = toks.length ? this.cxVarFind(toks[0]) : ''; if (!toks.length) return 'varlist required'; if (!v) return 'variable ' + toks[0] + ' not found'; M0(v);
      const kk = Object.keys(O).find(k => 'knn'.startsWith(k)), knn = meth === 'pmm' ? Number(O[kk]) : 0; if (meth === 'pmm' && !(Number.isInteger(knn) && knn >= 1)) return 'option knn() required'; seen.add(v); vars.push({ v, imp: true, fac: /logit$/.test(meth), md: meth, knn }); rhs = toks.slice(1).join(' ').replace(/^=\s*/, '');
    }
    for (const t of rhs.split(/\s+/).filter(Boolean)) { const fm = t.match(/^(i|c)\.(\w+)$/i);
      if (/#/.test(t) || /^ib/i.test(t)) return 'interactions and ib#. bases are not available after = here';
      const L = fm ? { vars: [this.cxVarFind(fm[2])].filter(Boolean), bad: this.cxVarFind(fm[2]) ? [] : [fm[2]] } : this.cxVarlist(t); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
      for (const v of L.vars) { if (seen.has(v)) return 'variable ' + v + ' is listed twice'; if (!this.cdNum(v)) return v + ' is a string variable; encode it first'; seen.add(v); vars.push({ v, imp: false, fac: !!fm && fm[1].toLowerCase() === 'i' }); } }
    // add(), replace, burnin(), rseed(); the rows: if, and the page's rows
    const ak = Object.keys(O).find(k => 'add'.startsWith(k)), repl = Object.keys(O).some(k => k.length >= 3 && 'replace'.startsWith(k)); if (!ak && !(repl && M.m)) return repl ? 'option replace: there are no imputations yet; use add(#)' : 'option add() required' + (M.m ? ' (or replace, to impute again)' : ''); if (ak && O[ak] === true) return 'option add() required';
    const add = ak ? Number(O[ak]) : 0; if (ak && !(Number.isInteger(add) && add >= 1 && add <= 200)) return 'add() takes 1 to 200 imputations here';
    const from = repl ? 0 : M.m, m = M.m + add;   // the imputations drawn are from + 1 … m
    const bk = Object.keys(O).find(k => 'burnin'.startsWith(k) && k.length >= 3), maxit = bk ? Number(O[bk]) : 10; if (!(Number.isInteger(maxit) && maxit >= 1 && maxit <= 100)) return 'burnin() takes 1 to 100 iterations here';
    const rk = Object.keys(O).find(k => 'rseed'.startsWith(k) && k.length >= 3); let seed = rk ? Number(O[rk]) : (this._cqSeed !== undefined ? this._cqSeed : 123456789); if (!(Number.isInteger(seed) && seed >= 0)) return 'rseed() must be a nonnegative integer';
    if (rk) { this._cqSeed = seed; this._cqRng = seed >>> 0; }
    const mk = this.cdRows(ifs, ''), rows = []; for (let r = 0; r < this._raw.n; r++) if (!mk || mk[r]) rows.push(r); if (!rows.length) return 'no observations';
    if (M.spec && !M.spec.done) this.ckMiDraw(M.spec, []);   // imputations that a later command replaces or uses
    const snap = {}; vars.forEach(o => { const a = this.ceNumA(o.v); snap[o.v] = Float64Array.from(rows, r => a[r]); });
    for (const o of vars) { const a = snap[o.v], nm = a.filter(x => !Number.isFinite(x)).length; o.nmis = nm;
      if (!o.imp && nm && !M.store.has(o.v)) return 'missing values found in ' + o.v + ', a predictor; register and impute it, or leave those rows out with if';
      if (o.fac) { const lv = [...new Set(Array.from(a).filter(Number.isFinite))]; if (lv.some(x => x < 0 || x !== Math.floor(x))) return o.v + ': categories must be nonnegative whole numbers (codes)'; if (o.md === 'logit' && lv.length !== 2) return o.v + ': (logit) needs a variable with two categories; it has ' + lv.length + (lv.length > 2 ? ' — use (mlogit)' : ''); if (o.md === 'mlogit' && lv.length < 2) return o.v + ': (mlogit) needs two or more categories'; } }
    const imp = vars.filter(o => o.imp); if (!imp.some(o => o.nmis)) return 'nothing to impute: ' + imp.map(o => o.v).join(' ') + ' ha' + (imp.length > 1 ? 've' : 's') + ' no missing values in the sample';
    // build .154: the variables are imputed from the fewest missing values to the most; when each one's missing rows are
    // among the next one's (always with one variable) no iteration is needed and each model uses the variables before it
    const seq = imp.slice().sort((p, q) => p.nmis - q.nmis), miss = o => { const a = snap[o.v]; return r => !Number.isFinite(a[r]); }, mono = chained && seq.every((o, k) => !k || rows.every((_, r) => !miss(seq[k - 1])(r) || miss(o)(r))), own = !chained || imp.some(o => o.md === 'regress' || (o.md === 'pmm' && o.knn !== 5));
    // Stata stops when the regression behind an imputation fits perfectly (its variance matrix is zero)
    for (const [k, o] of seq.entries()) if (o.nmis && (o.md === 'pmm' || o.md === 'regress')) { const P = vars.filter(q => q !== o && (!q.imp || !mono || seq.indexOf(q) < k)), X = this.ckMiX(P, snap), y = snap[o.v], use = rows.map((_, r) => r).filter(r => Number.isFinite(y[r]) && X.every(c => Number.isFinite(c[r]))), f = use.length > 2 ? this.ckMiOls(X.map(c => use.map(r => c[r])), use.map(r => y[r])) : null;
      if (f && f.rss <= 1e-20 * Math.max(f.tss, 1e-300)) { M.spec = null; if (!M.m) M.store.clear(); throw this.cwE('mi impute: VCE is not positive definite\n    The posterior distribution from which mi impute drew the imputations for ' + o.v + '\n    is not proper when the VCE estimated from the observed data is not\n    positive definite.  This may happen, for example, when the number of\n    parameters exceeds the number of observations. Choose an alternate\n    imputation model.\nerror occurred during imputation of ' + o.v + ' on m = 1', 498); } }
    const S = { vars, seq, m: m - from, from, maxit, seed, rows, snap, ifs, own, mono, done: false, names: imp.map(o => o.v) }; M.spec = S; const upd = Math.min(M.m, m); M.m = m; M.time = new Date(); if (own) this.ckMiDraw(S, []);
    // Stata's summary
    const R = (v, w) => String(v).padStart(w), N = rows.length, mname = { regress: 'linear regression', pmm: 'predictive mean matching', logit: 'logistic regression', mlogit: 'multinomial logistic regression' }, iv = o => (o.fac ? 'i.' : '') + o.v, cap = t => t[0].toUpperCase() + t.slice(1), ab = v => this.abbr(v, 14);
    const H = (l, k, v) => l.padEnd(39) + R(k, 16) + ' = ' + R(v, 8), wrap = (l, t) => { const out = []; let c = l; for (const w of t.split(' ')) { if ((c + ' ' + w).length > 78 && c.trim() !== '') { out.push(c); c = ' '.repeat(20); } c += ' ' + w; } out.push(c); return out; };
    const model = (o, k) => wrap(R(ab(o.v), 18) + ':', [o.md, o.v, ...[...seq.filter((q, h) => q !== o && (!mono || h < k)), ...vars.filter(q => !q.imp)].map(iv)].join(' ') + (o.md === 'pmm' ? ' , knn(' + o.knn + ')' : ''));
    const out = [...(chained ? [...(mono ? ['note: missing-value pattern is monotone; no iteration performed.', ''] : []), 'Conditional models' + (mono ? ' (monotone):' : ':'), ...seq.flatMap(model), '', 'Performing chained iterations ...', ''] : []),
      H((chained ? 'Multi' : 'Uni') + 'variate imputation', 'Imputations', m), H(chained ? 'Chained equations' : cap(mname[meth]), 'added', add), H('Imputed: m=' + (repl || !upd ? 1 : upd + 1) + (m > 1 ? ' through m=' + m : ''), 'updated', repl ? upd : 0), '', ...(chained ? [H('Initialization: monotone', 'Iterations', mono ? 0 : m * maxit), H('', 'burn-in', mono ? 0 : maxit), '', ...imp.map(o => R(ab(o.v), 18) + ': ' + mname[o.md]), ''] : meth === 'pmm' ? [H('', 'Nearest neighbors', vars[0].knn).replace(/^ /, ''), ''] : []),
      '-'.repeat(66), ' '.repeat(19) + '|' + ' '.repeat(15) + 'Observations per m', ' '.repeat(19) + '|' + '-'.repeat(46),
      R('Variable', 18) + ' |' + R('Complete', 11) + R('Incomplete', 13) + R('Imputed', 10) + ' |' + R('Total', 10), '-'.repeat(19) + '+' + '-'.repeat(35) + '+' + '-'.repeat(10),
      ...imp.map(o => R(ab(o.v), 18) + ' |' + R(this.fmtN(N - o.nmis), 11) + R(this.fmtN(o.nmis), 13) + R(this.fmtN(o.nmis), 10) + ' |' + R(this.fmtN(N), 10)), '-'.repeat(66), '(Complete + Incomplete = Total; Imputed is the minimum across m', ' of the number of filled-in observations.)'];
    this.pushLog({ t: 'stata', stata: s, r: own ? this.ckMiR(S) : '# the imputations: mice(), in the R code of mi estimate', tbl: out.join('\n') + '\n', res: 'mi impute ' + meth + ' · ' + m + ' imputations' }); this.cdOk(s);
  }
  // the design columns of a list of predictors in the sample's order: a number, or a category's indicators without the lowest
  ckMiX(P, dat) { return P.flatMap(q => { const a = dat[q.v]; if (!q.fac) return [Array.from(a)]; const lv = [...new Set(Array.from(a).filter(Number.isFinite))].sort((x, y) => x - y); return lv.slice(1).map(l => Array.from(a, x => Number.isFinite(x) ? (x === l ? 1 : 0) : NaN)); }); }
  // least squares with an intercept; a column the earlier ones repeat is left out (its coefficient is 0)
  ckMiOls(X, y) {
    const LA = this._E.gmLib.la, n = y.length, Q = [new Array(n).fill(1 / Math.sqrt(n))], keep = []; X.forEach((c0, j) => { let c = c0.slice(); const n0 = Math.sqrt(LA.dot(c, c)); for (let r = 0; r < 2; r++) for (const q of Q) { const d = LA.dot(q, c); c = c.map((v, i) => v - d * q[i]); } const n1 = Math.sqrt(LA.dot(c, c)); if (n1 > 1e-8 * n0 && n0 > 0) { keep.push(j); Q.push(c.map(v => v / n1)); } });
    const Z = y.map((_, i) => [1, ...keep.map(j => X[j][i])]), V = LA.inv(LA.crossprod(Z)), b0 = LA.mulVec(V, LA.tmulVec(Z, y)), res = y.map((v, i) => v - LA.dot(Z[i], b0)), my = LA.mean(y); return { keep, V, b: b0, rss: LA.dot(res, res), tss: y.reduce((t, v) => t + (v - my) ** 2, 0), df: n - b0.length };
  }
  // the imputations of a specification: M.store holds, for each variable, its missing rows and their values in every imputation
  ckMiDraw(S, first) {
    const M = this._ckMi, E = this._E, RR = E.gmLib.rng.RRNG, imp = S.vars.filter(o => o.imp), idx = o => S.rows.map((_, r) => r).filter(r => !Number.isFinite(S.snap[o.v][r])), col = (o, a) => { if (!o.fac) return { name: o.v, type: 'num', vals: Array.from(a, x => Number.isFinite(x) ? x : NaN) }; const lv = [...new Set(Array.from(S.snap[o.v]).filter(Number.isFinite))].sort((p, q) => p - q); return { name: o.v, type: 'fac', levels: lv.map(String), lv, vals: Array.from(a, x => Number.isFinite(x) ? lv.indexOf(x) : null) }; };
    const put = (o, k, vals, I) => { if (!M.store.has(o.v) || (k === 0 && !S.from)) M.store.set(o.v, { idx: I.map(r => S.rows[r]), vals: [] }); M.store.get(o.v).vals[S.from + k] = vals; };
    if (!S.own) {   // mice(), the first model's variables first, as the Multiple imputation page orders them
      const order = [...first.filter(v => S.vars.some(o => o.v === v)), ...S.vars.map(o => o.v).filter(v => !first.includes(v))], base = {}; S.vars.forEach(o => { base[o.v] = this.ckMiFill(o.v, S.from, S); });
      const cols = order.map(v => { const o = S.vars.find(q => q.v === v); return col(o, o.imp ? S.snap[v] : base[v]); }), mi = E.gmLib.mice.mice(new RR(S.seed), cols, S.m, S.maxit, S.seed); S.order = order; S.cols = cols;
      cols.forEach((c, j) => { const o = S.vars.find(q => q.v === c.name); if (o.imp && o.nmis && mi.imp[j]) for (let k = 0; k < S.m; k++) put(o, k, Array.from(mi.imp[j][k], x => c.lv ? c.lv[x] : x), mi.misIdx[j]); }); S.done = true; return;
    }
    const rng = new RR(S.seed), uni = (o, P, dat) => { const I = idx(o); if (!I.length) return; const X = this.ckMiX(P, dat), y = S.snap[o.v], use = S.rows.map((_, r) => r).filter(r => Number.isFinite(y[r]) && X.every(c => Number.isFinite(c[r])));
      if (X.some(c => I.some(r => !Number.isFinite(c[r])))) throw this.cwE('mi impute ' + o.md + ': missing imputed values produced\n    This may occur when imputation variables are used as independent variables or when independent variables contain missing values.', 498);
      if (o.md === 'logit' || o.md === 'mlogit') { const c = [col(o, y), ...X.map((x, j) => ({ name: 'x' + j, type: 'num', vals: x }))], q = E.gmLib.mice.mice(new RR(1), c, 1, 1, rng.unifIndex(2147483647)); I.forEach((r, t) => { dat[o.v][r] = c[0].lv[q.imp[0][0][t]]; }); return; }
      const f = this.ckMiOls(X.map(c => use.map(r => c[r])), use.map(r => y[r])), sg = Math.sqrt(f.rss / rng.chisq(Math.max(1, f.df))), Lc = E.gmLib.la.chol(f.V), z = rng.rnorm(f.b.length), up = Lc.length > 1 && Lc[0][1] !== 0, bs = f.b.map((v, a) => v + sg * z.reduce((t, q, b) => t + (up ? Lc[b][a] : Lc[a][b]) * q, 0)), xb = (b, r) => b[0] + f.keep.reduce((t, j, k) => t + b[k + 1] * X[j][r], 0);
      if (o.md === 'regress') { I.forEach(r => { dat[o.v][r] = Math.fround(xb(bs, r) + sg * rng.norm()); }); return; }
      const oh = use.map(r => xb(f.b, r)); I.forEach(r => { const t = xb(bs, r), near = oh.map((h, k) => [Math.abs(h - t), k]).sort((p, q) => p[0] - q[0]).slice(0, o.knn); dat[o.v][r] = y[use[near[rng.unifIndex(near.length)][1]]]; }); };
    for (let k = 0; k < S.m; k++) { const dat = {}; S.vars.forEach(o => { dat[o.v] = Float64Array.from(o.imp ? S.snap[o.v] : this.ckMiFill(o.v, S.from + k, S)); }); const comp = S.vars.filter(o => !o.imp);
      S.seq.forEach((o, h) => uni(o, [...S.seq.slice(0, h), ...comp], dat)); if (!S.mono && S.seq.length > 1) for (let it = 0; it < S.maxit; it++) S.seq.forEach(o => uni(o, [...S.seq.filter(q => q !== o), ...comp], dat));
      imp.forEach(o => { const I = idx(o); if (I.length) put(o, k, I.map(r => dat[o.v][r]), I); }); }
    S.done = true;
  }
  // a variable in imputation k (0 the first), in the specification's rows or in all of them
  ckMiFill(v, k, S) { const M = this._ckMi, a = Float64Array.from(this.ceNumA(v), x => Number.isFinite(x) ? x : NaN), q = M.store.get(v); if (q && q.vals[k]) { if (q.idx.some(i => Number.isFinite(a[i]))) throw new Error('the data were changed or sorted after mi impute (' + v + '); type mi impute …, replace again'); q.idx.forEach((i, t) => { a[i] = q.vals[k][t]; }); } return S ? Float64Array.from(S.rows, r => a[r]) : a; }
  // R code of the imputations drawn here: mice with the nearest methods
  ckMiR(S) { const J = a => 'c(' + a.map(v => JSON.stringify(v)).join(', ') + ')', md = { regress: 'norm', pmm: 'pmm', logit: 'logreg', mlogit: 'polyreg' }, fac = S.vars.filter(o => o.fac).map(o => o.v), don = S.vars.find(o => o.md === 'pmm'); return ['library(mice)', 'd <- ' + (S.ifs ? 'subset(df, ' + this.ckRCond(S.ifs) + ')' : 'df') + '[' + J(S.vars.map(o => o.v)) + ']', fac.length ? 'd[' + J(fac) + '] <- lapply(d[' + J(fac) + '], factor)   # categories' : '', 'imp <- mice(d, m = ' + S.m + ', maxit = ' + (S.mono || S.seq.length < 2 ? 1 : S.maxit) + ', method = c(' + S.vars.map(o => o.v + ' = "' + (o.imp && o.nmis ? md[o.md] : '') + '"').join(', ') + '), seed = ' + S.seed + (don ? ', donors = ' + don.knn : '') + ', printFlag = FALSE)   # the same models; other random draws'].filter(Boolean).join('\n'); }
  ckMiEstimate(s) {
    const M = this._ckMi, E = this._E, LA = E.gmLib.la; if (!M) return this.ckMiNo(s);
    const ci = s.indexOf(':'); if (ci < 0) return 'mi estimate: use  mi estimate: regress y x1 x2';
    const pre = s.slice(0, ci), inner = s.slice(ci + 1).trim(), pc = pre.indexOf(','), po = pc >= 0 ? this.ckOpts(pre.slice(pc + 1)) : {};
    const pbad = Object.keys(po).find(k => !['level', 'dots', 'noisily'].some(a => a.startsWith(k) && k.length >= 3) && !/^(or|irr|eform)$/.test(k)); if (pbad) return 'option ' + pbad + ' is not available with mi estimate here';
    if (!M.m) return this.ckFailRc(s, this.cwE('no imputations', 2000));
    const P = this.cdSplit(inner), w = (P.body.match(/^\w+/) || [''])[0].toLowerCase(), cmd = /^(regress|regres|regre|regr|reg)$/.test(w) ? 'regress' : w === 'logit' || w === 'logistic' ? 'logit' : /^(poisson|poisso|poiss|pois)$/.test(w) ? 'poisson' : '';
    if (!cmd) return 'mi estimate here runs regress, logit and poisson (the Multiple imputation page\'s models); nothing was run';
    if (P.wv) return 'weights are not available with mi estimate here';
    const ob = Object.keys(P.O).find(k => !(k.length >= 3 && 'level'.startsWith(k)) && !/^(or|irr)$/.test(k)); if (ob) return 'option ' + ob + ' is not available with mi estimate: ' + cmd + ' here; nothing was run';
    const ef = !!(po.or || po.irr || po.eform || P.O.or || P.O.irr || w === 'logistic'); if (ef && cmd === 'regress') return 'option ' + (po.or ? 'or' : po.irr ? 'irr' : 'eform') + ' not allowed with regress here';
    const lraw = po.level !== undefined ? po.level : P.O[Object.keys(P.O).find(k => /^lev/.test(k))], lvl = lraw !== undefined ? Number(lraw) : +(100 * (1 - this.alpha())).toFixed(4); if (!(lvl >= 10 && lvl <= 99.99)) return 'level() must be between 10 and 99.99 inclusive';
    // the model's variables, any of the data's: x, or i.x (ib#.x) for a category
    const T = P.body.split(/\s+/).slice(1); if (T.length < 1) return 'varlist required'; if (/^ib?\d*\./i.test(T[0])) return 'depvar may not be a factor variable';
    const terms = [];
    for (const t of T) { if (/#/.test(t)) return 'interactions are not available with mi estimate here';
      const fm = t.match(/^(i|c|ib\d+|b\d+)\.(\w+)$/i), L = fm ? { vars: [this.cxVarFind(fm[2])].filter(Boolean), bad: this.cxVarFind(fm[2]) ? [] : [fm[2]] } : this.cxVarlist(t); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
      for (const v of L.vars) { if (!this.cdNum(v)) return 'string variables not allowed in varlist; ' + v + ' is a string variable'; if (!terms.some(q => q.v === v)) terms.push({ v, fac: !!fm && !/^c$/i.test(fm[1]), base: fm && /\d/.test(fm[1]) ? +fm[1].replace(/\D/g, '') : undefined }); } }
    const y = terms[0].v, xs = terms.slice(1); if (!xs.length) return 'too few variables specified'; if (M.spec && !M.spec.done) this.ckMiDraw(M.spec, terms.map(t => t.v));
    // each imputation's fit, on the rows complete in it
    const m = M.m, mk = this.cdRows(P.ifs, P.inr), names = [], fits = [], warns = new Set(), n = this._raw.n; let lvls = null;
    for (let i = 0; i < m; i++) { const dat = terms.map(t => this.ckMiFill(t.v, i)), keep = []; for (let r = 0; r < n; r++) if ((!mk || mk[r]) && dat.every(a => Number.isFinite(a[r]))) keep.push(r); if (!keep.length) return 'no observations';
      if (!lvls) { lvls = xs.map((t, j) => t.fac ? [...new Set(keep.map(r => dat[j + 1][r]))].sort((p, q) => p - q) : null); const neg = xs.find((t, j) => t.fac && lvls[j].some(l => l < 0 || l !== Math.floor(l))); if (neg) return neg.v + ': factor variables may not contain negative or noninteger values'; xs.forEach((t, j) => { if (!t.fac) { names.push({ v: t.v }); return; } const b = t.base !== undefined && lvls[j].includes(t.base) ? t.base : lvls[j][0]; lvls[j].filter(l => l !== b).forEach(l => names.push({ v: t.v, l })); }); names.forEach((q, j) => { q.key = 'x' + j; }); }
      const yv = keep.map(r => dat[0][r]); if (cmd === 'logit' && new Set(yv.map(v => v !== 0)).size < 2) return 'outcome does not vary; remember:\n                                  0 = negative outcome,\n        all other nonmissing values = positive outcome'; if (cmd === 'poisson' && yv.some(v => v < 0)) return this.ckFailRc(s, this.cwE(y + ' must be greater than or equal to zero', 459));
      const cols = [{ name: 'y', type: 'num', vals: cmd === 'logit' ? yv.map(v => v !== 0 ? 1 : 0) : yv }, ...names.map(q => { const a = dat[1 + xs.findIndex(t => t.v === q.v)]; return { name: q.key, type: 'num', vals: q.l === undefined ? keep.map(r => a[r]) : keep.map(r => a[r] === q.l ? 1 : 0) }; })];
      let g; try { g = E.gmLib.mice.miceFit(cols, { imp: cols.map(() => null), misIdx: [] }, 0, 'y', names.map(q => q.key), cmd === 'logit' ? 'binomial' : cmd === 'poisson' ? 'poisson' : 'gaussian'); } catch (e) { return 'mi estimate: ' + (e && e.message || e); } (g.warnings || []).forEach(x => warns.add(x)); fits.push(g); }
    if (fits.some(g => g.coef.some(v => !Number.isFinite(v)))) return 'mi estimate: a coefficient is not estimable (collinear or perfect prediction); nothing was printed';
    if (fits.some(g => g.n !== fits[0].n)) return this.ckFailRc(s, this.cwE('estimation sample varies between m=1 and m=' + (fits.findIndex(g => g.n !== fits[0].n) + 1), 459)); if (m < 2) return this.ckFailRc(s, this.cwE('insufficient imputations; at least two are required', 2001));
    // Rubin's rules and Stata's header statistics; after logit and poisson the complete-data degrees of freedom are infinite
    const large = cmd !== 'regress', k = names.length + 1, all = Array.from({ length: k }, (_, j) => j), dfc = fits[0].dfResidual, Q = fits.map(g => g.coef), qb = all.map(j => Q.reduce((t, q) => t + q[j], 0) / m);
    const Ub = all.map(a => all.map(b => fits.reduce((t, g) => t + g.V[a][b], 0) / m)), B = all.map(a => all.map(b => Q.reduce((t, q) => t + (q[a] - qb[a]) * (q[b] - qb[b]), 0) / (m - 1)));
    const lamf = u => (u + 1) / (u + 3), rowsT = all.map(j => { const ub = Ub[j][j], b = B[j][j], tt = ub + (1 + 1 / m) * b, riv = (1 + 1 / m) * b / ub; let lam = (1 + 1 / m) * b / tt; if (large) { const df = lam > 0 ? (m - 1) / lam ** 2 : Infinity; return { b: qb[j], se: Math.sqrt(tt), df, riv, fmi: (riv + 2 / (df + 3)) / (riv + 1) }; } if (lam < 1e-4) lam = 1e-4;
      const dfo = (m - 1) / lam ** 2, dfb = (dfc + 1) / (dfc + 3) * dfc * (1 - lam), df = dfo * dfb / (dfo + dfb); return { b: qb[j], se: Math.sqrt(tt), df, riv, fmi: 1 - lamf(df) / lamf(dfc) * ub / tt }; });
    const trace = idx => { const Ui = LA.inv(idx.map(a => idx.map(b => Ub[a][b]))), Bs = idx.map(a => idx.map(b => B[a][b])); let t = 0; idx.forEach((_, a) => idx.forEach((__, b) => { t += Bs[a][b] * Ui[b][a]; })); return { t, Ui }; };
    const ravg = (1 + 1 / m) * trace(all).t / k, sl = all.slice(1);
    let Ft = null; if (sl.length) { const { t, Ui } = trace(sl), ks = sl.length, r = (1 + 1 / m) * t / ks, q = sl.map(j => qb[j]); let W = 0; q.forEach((x, a) => q.forEach((z, b) => { W += x * Ui[a][b] * z; })); W /= ks * (1 + r);
      const tt = ks * (m - 1); let v;
      if (large) v = r <= 0 ? Infinity : tt > 4 ? 4 + (tt - 4) * (1 + (1 - 2 / tt) / r) ** 2 : tt * (1 + 1 / ks) * (1 + 1 / r) ** 2 / 2; else
      if (tt > 4) { const a = r * tt / (tt - 2), vs = (dfc + 1) / (dfc + 3) * dfc, c0 = 1 / (tt - 4), c1 = vs - 2 * (1 + a), c2 = vs - 4 * (1 + a); v = 4 + 1 / (1 / c2 + c0 * (a * a * c1 / ((1 + a) ** 2 * c2)) + c0 * (8 * a * a * c1 / ((1 + a) * c2 * c2) + 4 * a * a / ((1 + a) * c2)) + c0 * (4 * a * a / (c2 * c1) + 16 * a * a * c1 / c2 ** 3) + c0 * (8 * a * a / (c2 * c2))); }
      else { const vl = (m - 1) * (1 + 1 / r) ** 2, g = r / (1 + r), vo = dfc * (dfc + 1) * (1 - g) / (dfc + 3); v = (ks + 1) * (1 / (1 / vl + 1 / vo)) / 2; }
      Ft = { W, k: ks, v, p: E.pF(W, ks, Math.min(v, 1e9)) }; }
    // the layout: Stata's header, then the coefficients (a category's levels under its name)
    const R = (x, n2) => String(x).padStart(n2), G = x => this.stataG(x), dfs = rowsT.map(r => r.df), f2c = x => x < 1e9 ? x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '.';
    const H = (l, kk, v) => l.padEnd(48) + kk.padEnd(18) + '= ' + R(v, 10), L2 = (a, b) => a + R(b, 29 - a.length), nObs = fits[0].n;
    const crit = df => E.critInv(1 - lvl / 100, Math.min(df, 1e9)), title = cmd === 'regress' ? 'Linear regression' : cmd === 'logit' ? 'Logistic regression' : 'Poisson regression';
    const head = [H('Multiple-imputation estimates', 'Imputations', String(m)), H(title, 'Number of obs', this.fmtN(nObs)), H('', 'Average RVI', ravg.toFixed(4)), H('', 'Largest FMI', Math.max(...rowsT.map(r => r.fmi)).toFixed(4)), ...(large ? [] : [H('', 'Complete DF', this.fmtN(dfc))]),
      H(L2('DF adjustment:', (large ? 'Large' : 'Small') + ' sample'), 'DF:     min', f2c(Math.min(...dfs))), H('', '        avg', f2c(dfs.reduce((t, x) => t + x, 0) / dfs.length)), H('', '        max', f2c(Math.max(...dfs))),
      ...(Ft ? [H(L2('Model F test:', 'Equal FMI'), 'F(' + R(Ft.k, 4) + ',' + R(Ft.v < 1e6 ? Ft.v.toFixed(1) : '.', 7) + ')', Ft.W.toFixed(2)), H(L2('Within VCE type:', cmd === 'regress' ? 'OLS' : 'OIM'), 'Prob > F', Ft.p.toFixed(4))] : [L2('Within VCE type:', cmd === 'regress' ? 'OLS' : 'OIM')])];
    const wd = [y, ...names.map(q => q.v)].some(v => v.length > 12) ? 13 : 12, sep = '-'.repeat(wd + 1) + '+' + '-'.repeat(64), blank = R('', wd) + ' |', row = (l, r) => { const t = r.b / r.se, cr = crit(r.df), b = ef ? Math.exp(r.b) : r.b, se = ef ? b * r.se : r.se, lo = r.b - cr * r.se, hi = r.b + cr * r.se; return l + R(G(b), 11) + R(G(se), 11) + R(t.toFixed(2), 9) + R(E.pT(t, Math.min(r.df, 1e9)).toFixed(3), 8) + R(G(ef ? Math.exp(lo) : lo), 13) + R(G(ef ? Math.exp(hi) : hi), 12); };
    const tbl = ['-'.repeat(wd + 66), R(this.abbr(y, wd), wd) + ' |' + (ef ? (cmd === 'logit' ? ' Odds ratio ' : '        IRR ') : ' Coefficient') + '  Std. err.      t    P>|t|' + ('[' + lvl + '% conf. interval]').padStart(25), sep]; let prev = null;
    names.forEach((q, j) => { const lab = q.l !== undefined && this.vlabel ? this.vlabel(q.v, q.l) : '', hd = q.l !== undefined && (names.filter(z => z.v === q.v).length > 1 || (lab && lab !== String(q.l))); if (hd && prev !== q.v) { if (j) tbl.push(blank); tbl.push(R(this.abbr(q.v, wd), wd) + ' |'); } else if (prev && !hd) tbl.push(blank); prev = hd ? q.v : null; tbl.push(row(hd ? R(this.abbr(lab || String(q.l), wd - 1), wd - 1) + '  |' : R(this.abbr(q.l !== undefined ? q.l + '.' + q.v : q.v, wd), wd) + ' |', rowsT[j + 1])); });
    if (prev) tbl.push(blank); tbl.push(row(R('_cons', wd) + ' |', rowsT[0]), '-'.repeat(wd + 66));
    const S = M.spec, notes = [...warns].map(x => 'note: ' + x), fam = cmd === 'logit' ? 'binomial' : cmd === 'poisson' ? 'poisson' : 'gaussian', facT = new Set(xs.filter(t => t.fac).map(t => t.v)), J = a => 'c(' + a.map(v => JSON.stringify(v)).join(', ') + ')', isF = v => (S.vars.find(o => o.v === v) || {}).fac;
    const mice = !S.own && terms.every(t => S.order.includes(t.v)), fac = mice ? S.order.filter(isF) : [], rr = [...(mice ? ['library(mice)', 'd <- ' + (S.ifs ? 'subset(df, ' + this.ckRCond(S.ifs) + ')' : 'df') + '[' + J(S.order) + ']', fac.length ? 'd[c(' + fac.map(v => JSON.stringify(v)).join(', ') + ')] <- lapply(d[c(' + fac.map(v => JSON.stringify(v)).join(', ') + ')], factor)   # categories' : '', 'imp <- mice(d, m = ' + m + ', maxit = ' + S.maxit + ', seed = ' + S.seed + ', printFlag = FALSE)'] : ['# imp: the mice() object of the imputation step']),
      'fit <- with(imp, glm(' + y + ' ~ ' + xs.map(t => t.fac && !isF(t.v) ? 'factor(' + t.v + ')' : t.v).join(' + ') + ', family = ' + fam + '()' + (P.ifs ? ', subset = ' + this.ckRCond(P.ifs) : '') + '))', 'summary(pool(fit' + (large ? ', dfcom = Inf' : '') + '), conf.int = TRUE' + (lvl !== 95 ? ', conf.level = ' + lvl / 100 : '') + ')' + (large ? '   # dfcom = Inf: the large-sample degrees of freedom, as Stata' : ''), 'p <- pool(fit' + (large ? ', dfcom = Inf' : '') + ')$pooled; a <- getfit(fit); U <- Reduce(`+`, lapply(a, vcov)) / length(a); B <- cov(t(sapply(a, coef))); c(average_RVI = (1 + 1 / length(a)) * mean(diag(solve(U, B)))' + ', max_FMI = ' + (large ? 'max(p$fmi)' : 'max(1 - (p$df + 1) / (p$df + 3) / ((p$dfcom + 1) / (p$dfcom + 3)) * p$ubar / p$t)') + ', ' + (large ? '' : 'complete_df = p$dfcom[1], ') + 'min_df = min(p$df), avg_df = mean(p$df), max_df = max(p$df))', names.length ? 'D1(fit' + (large ? ', dfcom = Inf' : '') + ')$result   # the test of the model' : ''].filter(Boolean).join('\n');
    this._ceLast = null;   // predict and test after mi estimate are not available here; the earlier model's are cleared
    this._ckMiEst = { rows: rowsT, ravg, Ft, dfc, n: nObs }; if (this._ckMi) this._ckMi.time = new Date();   // build .154: mi estimate checks the data first (mi update), so mi describe counts from here
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: [...notes, ...head, '', ...tbl].join('\n') + '\n', res: 'Multiple imputation · ' + m + ' imputations · ' + title });
    this.cdOk(s);
  }
  // GM26 console tests end
