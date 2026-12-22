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
    const Y = subs.map(s => levs.map(l => cell.get(s + '\u0001' + String(l)))); if (Y.some(r => r.some(v => v === undefined))) return { err: 'every ' + d.subj + ' needs a value in every level of ' + d.rv + ' for the repeated-measures corrections, as on the Tests ▾ page — keep the complete ones:  bysort ' + d.subj + ': egen n = count(' + d.y + ')  then  anova … if n == ' + k + ', repeated(' + d.rv + ')' };
    const m = levs.map((_, j) => Y.reduce((t, r) => t + r[j], 0) / n), rm = Y.map(r => r.reduce((t, v) => t + v, 0) / k), M = m.reduce((t, v) => t + v, 0) / k;
    let ssR = 0, ssE = 0; m.forEach(v => { ssR += n * (v - M) ** 2; }); Y.forEach((r, i) => r.forEach((v, j) => { ssE += (v - rm[i] - m[j] + M) ** 2; }));
    const df1 = k - 1, df2 = (n - 1) * (k - 1), F = (ssR / df1) / (ssE / df2);
    // the covariance matrix of the k levels across the subjects, double centred: Greenhouse and Geisser's epsilon
    const S = levs.map((_, a) => levs.map((__, b) => Y.reduce((t, r) => t + (r[a] - m[a]) * (r[b] - m[b]), 0) / (n - 1)));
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
    this.setState(st => { const L = (st.conLog || []).slice(); for (let i = L.length - 1; i >= Math.max(0, L.length - 4); i--) { if (/^anova\b/.test(String(L[i].stata || '').trim())) { L[i] = { ...L[i], tbl: String(L[i].tbl || '').replace(/\s+$/, '') + '\n\n' + txt + '\n', r: String(L[i].r || '') + rr, res: 'Repeated-measures ANOVA · ' + d.rv + ': F(' + r.df1 + ', ' + r.df2 + ') = ' + r.F.toFixed(2) }; return { conLog: L }; } } return null; });
    this._ckRepeated = r;
  }

  // the commands of this module, from the console (cqRun, after the data commands)
  ckRun(s, w0) {
    if (!this._raw) return false;
    if (w0 === 'zinb' || w0 === 'zip') return this.cdGuard(() => this.ckZinb(s, w0));
    if (/^(permute|permut|permu|perm)$/.test(w0)) return this.cdGuard(() => this.ckPermute(s));
    if (w0 === 'markout') return this.cdGuard(() => this.ckMarkout(s));
    if (w0 === 'mi') return this.cdGuard(() => this.ckMi(s));
    if (w0 === 'splitsample') return this.cdGuard(() => this.ckSplitsample(s));
    if (w0 === 'lasso' || w0 === 'elasticnet') return this.cdGuard(() => this.ckLasso(s, w0));
    if (w0 === 'lassocoef') return this.cdGuard(() => this.ckLassocoef(s));
    if (w0 === 'lassogof') return this.cdGuard(() => this.ckLassogof(s));
    if (/^(cluster|clust|clus|clu|cl)$/.test(w0)) { const sub = ((s.match(/^\w+\s+(\w+)/) || [])[1] || '').toLowerCase(); if (/^gen/.test(sub)) return this.cdGuard(() => this.ckClusterGen(s)); if (this.ckLinkageOf(sub)) return this.cdGuard(() => this.ckClusterRun(s, sub)); }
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
    const infl = String(O[ik]).trim(), zt = /^_cons$/i.test(infl) ? [] : this.ceParseTerms(infl.split(/\s+/)), vs = [...new Set([...xt, ...zt].flatMap(t => t.parts.map(p => p.v)))];
    const bad = Object.keys(O).find(k => !['inflate', 'level', 'nolog', 'nocons'].some(a => a.startsWith(k) && k.length >= 2)); if (bad) return 'option ' + bad + ' is not available with ' + w0 + ' here (irr, vce(), exposure(), offset(), probit and zip are not); nothing was run';
    if (this.cdHas(O, 'nocons', 4)) return 'noconstant is not available with ' + w0 + ' here; nothing was run';
    const lk = this.cdHas(O, 'level', 3), lvl = lk ? Number(O[lk]) : +(100 * (1 - this.alpha())).toFixed(4); if (!(lvl >= 10 && lvl <= 99.99)) return 'level() must be between 10 and 99.99 inclusive';
    const facV = new Set([...xt, ...zt].flatMap(t => t.parts.filter(p => p.f).map(p => p.v))), rows = this.ckRowsOf(P, [y, ...vs.filter(v => !facV.has(v))]).filter(i => [...facV].every(v => this.ceOk(this.ceFac(v).a[i]))); if (!rows.length) return 'no observations';
    const ya = this.ceNumA(y), Y = rows.map(i => ya[i]); if (Y.some(v => v < 0 || v !== Math.floor(v))) return y + ' must be a count (nonnegative whole numbers)';
    if (!Y.some(v => v === 0)) return 'invalid dependent variable, minimum count is not zero';
    const smp = new Uint8Array(this._raw.n); rows.forEach(i => { smp[i] = 1; });
    const xc = this.ceColumns(xt, smp).cols, zc = this.ceColumns(zt, smp).cols, xs = xc.filter(c => !c.omit), zs = zc.filter(c => !c.omit), X = rows.map(i => [1, ...xs.map(c => this.ceColVal(c, i))]), Z = rows.map(i => [1, ...zs.map(c => this.ceColVal(c, i))]), off = rows.map(() => 0);
    for (const [A, cs] of [[X, xs], [Z, zs]]) { const q = E.lsqQR(cs.length + 1); A.forEach(r => q.add(r, 0, 1)); const al = (q.solve(1e-9).aliased || [])[0]; if (al) return cs[al - 1].name + ' is collinear with the other predictors; ' + w0 + ' here needs it left out. Nothing was run.'; }
    const zf = (A, B2, C2, d1, d2, dist) => E.gmLib.count.zeroinfl(A, B2, C2, d1, d2, dist, { polish: true }), m = zf(X, Z, Y, off, off, nb ? 'negbin' : 'poisson');   // polished to the maximum Stata reports
    if (![...m.coefc, ...m.coefz].every(Number.isFinite) || ![...m.seC, ...m.seZ].every(v => Number.isFinite(v) && v > 0)) throw new Error('the model is not identified (the estimates or their standard errors are not finite); nothing was printed');
    const m0 = xs.length ? zf(rows.map(() => [1]), Z, Y, off, off, nb ? 'negbin' : 'poisson') : null, lr = m0 ? 2 * (m.loglik - m0.loglik) : NaN;
    const R = (v, w) => String(v).padStart(w), N = v => this.fmtN ? this.fmtN(v) : String(v), H = (l, k, v) => l.padEnd(56) + k.padEnd(14) + '= ' + R(v, 7), nz = Y.filter(v => v > 0).length;
    const kx = X[0].length;
    const head = [H((nb ? 'Zero-inflated negative binomial regression' : 'Zero-inflated Poisson regression'), 'Number of obs', N(rows.length)), H('Inflation model: logit', 'Nonzero obs', N(nz)), H('', 'Zero obs', N(rows.length - nz))];
    if (m0) head.push(H('', 'LR chi2(' + xs.length + ')', lr.toFixed(2))); head.push(H('Log likelihood = ' + this.stataG(m.loglik).replace(/^(-?)0\./, '$1.'), m0 ? 'Prob > chi2' : '', m0 ? E.pChi2(lr, xs.length).toFixed(4) : '').replace(/\s+=\s+$/, ''));
    // the two equations: each one's coefficient table (factor blocks included) under the equation's name
    const eq = (cs, bb, se) => { const cols = [...cs, { name: '_cons', parts: [], omit: '' }], est = cols.map((c, j) => j).filter(j => !cols[j].omit), b = new Float64Array(cols.length), V = cols.map(() => new Float64Array(cols.length)); est.forEach((j, a) => { const at = a === est.length - 1 ? 0 : a + 1; b[j] = bb[at]; V[j][j] = se[at] * se[at]; }); return { depvar: y, cols, b, V, df_r: 0 }; };
    const tc = this.ceCoefTable(eq(xc, m.coefc, m.seC), { level: lvl }), tz = this.ceCoefTable(eq(zc, m.coefz, m.seZ), { level: lvl }), wide = tc[0].length > 78 || tz[0].length > 78, W = wide ? 13 : 12, grow = t => wide && t[0].length === 78 ? t.map(l => /^-+$/.test(l) || /^-+\+/.test(l) ? '-' + l : ' ' + l) : t, C = grow(tc), Zt = grow(tz), sep = C[2], rule = C[0];
    const G0 = v => this.stataG(v), cr = E.critInv(1 - lvl / 100, 0), anc = (lab, b, se, lo, hi) => R(lab, W) + ' |' + R(G0(b), 11) + R(G0(se), 11) + ' '.repeat(17) + R(G0(lo), 13) + R(G0(hi), 12);
    const tbl = [rule, C[1], sep, this.abbr(y, 12).padEnd(W + 1) + '|', ...C.slice(3, -1), sep, 'inflate'.padEnd(W + 1) + '|', ...Zt.slice(3, -1)];
    if (nb) { const la = -Math.log(m.theta), sl = m.seC[kx], t = la / sl, al = Math.exp(la);   // Stata tests /lnalpha too in this table
      tbl.push(sep, R('/lnalpha', W) + ' |' + R(G0(la), 11) + R(G0(sl), 11) + R(t.toFixed(2), 9) + R(E.pZ(t).toFixed(3), 8) + R(G0(la - cr * sl), 13) + R(G0(la + cr * sl), 12), sep, anc('alpha', al, al * sl, Math.exp(la - cr * sl), Math.exp(la + cr * sl))); }
    tbl.push(rule);
    const notes = [!m.converged ? 'convergence not achieved' : '', ...(m.warnings || [])].filter(Boolean).map(t => 'note: ' + t);
    const txt = [...notes, ...head, '', ...tbl].join('\n');
    this._ceLast = null;   // predict and test after zinb are not available here; the earlier model's are cleared
    const rx = ts => ts.map(t => t.parts.map(p => p.f ? 'factor(' + p.v + ')' : p.v).join(':')).join(' + ') || '1', rr = 'summary(pscl::zeroinfl(' + y + ' ~ ' + rx(xt) + ' | ' + rx(zt) + ', data = df, dist = "' + (nb ? 'negbin' : 'poisson') + '"))   # R reports log(theta) = −lnalpha';
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: txt + '\n', res: (nb ? 'Zero-inflated negative binomial' : 'Zero-inflated Poisson') + ' · N = ' + rows.length });
    this.cdOk(s);
  }

  // ---------- permute permvar [name =] exp …, reps(#) rseed(#): ttest y, by(g) | ranksum y, by(g) ([R] permute): the
  // permutation variable is shuffled among the sample's rows reps times; the console's own random numbers (set seed /
  // rseed() repeat them; seed(), the older name, too), so the p-values differ from Stata's by simulation error, as the
  // bootstrap's do
  ckPermute(s) {
    const ci = s.indexOf(':'); if (ci < 0) return 'permute: use  permute g r(t), reps(1000) rseed(1): ttest y, by(g)';
    const pre = s.slice(0, ci), inner = s.slice(ci + 1).trim(), cm = pre.indexOf(','), opt = cm >= 0 ? this.cxOpts(pre.slice(cm + 1)) : {}, head = (cm >= 0 ? pre.slice(0, cm) : pre).trim().replace(/^permute\s+/i, '');
    const pm = head.match(/^([A-Za-z_]\w*)\s+(.+)$/); if (!pm) return 'permute: name the permutation variable and the statistic:  permute g r(t), reps(1000): ttest y, by(g)';
    const pv = this.cxVarFind(pm[1]); if (!pv) return 'variable ' + pm[1] + ' not found';
    const bad = Object.keys(opt).find(k => !['reps', 'rseed', 'seed', 'nodots', 'dots', 'nowarning', 'left', 'right', 'noisily', 'nolegend'].some(a => a.startsWith(k) && k.length >= Math.min(a.length, 3))); if (bad) return 'option ' + bad + ' is not available with permute here (strata() and saving() are not); nothing was run';
    const reps = opt.reps !== undefined ? Number(opt.reps) : 100; if (!(Number.isInteger(reps) && reps >= 1)) return 'reps() must be a positive integer';
    // the statistics: [name =] (expression) or r(name), separated by spaces
    const exps = []; let rest = pm[2].trim();
    while (rest) { const nm = rest.match(/^([A-Za-z_]\w*)\s*=\s*/); let name = ''; if (nm) { name = nm[1]; rest = rest.slice(nm[0].length); }
      let e = ''; if (rest[0] === '(') { let d = 0, j = 0; for (; j < rest.length; j++) { if (rest[j] === '(') d++; else if (rest[j] === ')') { d--; if (!d) break; } } if (d) return 'permute: unbalanced parentheses in ' + rest; e = rest.slice(0, j + 1); rest = rest.slice(j + 1).trim(); }
      else { const m = rest.match(/^[re]\(\w+\)|^_b\[\w+\]/); if (!m) return 'permute: the statistic must be  r(name)  or an expression in parentheses, e.g.  diff = (r(mu_1) - r(mu_2))'; e = m[0]; rest = rest.slice(e.length).trim(); }
      exps.push({ name: name || '_pm_' + (exps.length + 1), e }); }
    // the command: ttest y, by(g) [unequal] or ranksum y, by(g); the permutation variable is its by() variable
    const im = inner.match(/^(ttest|ttes|tte|ranksum|ranksu|ranks)\s+([A-Za-z_]\w*)\s*(?:if\s+([^,]+))?,\s*(.+)$/i); if (!im) return 'permute runs  ttest y, by(g)  and  ranksum y, by(g)  here; other commands are not available. Nothing was run.';
    const kind = /^t/i.test(im[1]) ? 'ttest' : 'ranksum', io = this.cxOpts(im[4]), y = this.cxVarFind(im[2]), by = io.by ? this.cxVarFind(String(io.by).trim()) : null;
    if (!y) return 'variable ' + im[2] + ' not found'; if (!by) return kind + ' needs by(group)';
    if (by !== pv) return 'permute here shuffles the by() variable of ' + kind + ' (' + by + '); you named ' + pv;
    const mk = this.cdRows(im[3] ? im[3].trim() : '', ''), ya = this.ceNumA(y), ga = this.ceFac(by).a, rows = [];
    for (let i = 0; i < this._raw.n; i++) if ((!mk || mk[i]) && Number.isFinite(ya[i]) && this.ceOk(ga[i])) rows.push(i);
    const lv = [...new Set(rows.map(i => ga[i]))].sort((a, b) => typeof a === 'number' && typeof b === 'number' ? a - b : String(a) < String(b) ? -1 : 1); if (lv.length !== 2) return 'more than 2 groups found, only 2 allowed';
    const Y = rows.map(i => ya[i]), unequal = Object.keys(io).some(k => /^une/.test(k) || k === 'welch'), E = this._E;
    const stats = g1 => {   // g1[i]: row i is in the first group
      const r = {}; let n1 = 0, n2 = 0, s1 = 0, s2 = 0; Y.forEach((v, i) => { if (g1[i]) { n1++; s1 += v; } else { n2++; s2 += v; } });
      const m1 = s1 / n1, m2 = s2 / n2; let q1 = 0, q2 = 0; Y.forEach((v, i) => { if (g1[i]) q1 += (v - m1) ** 2; else q2 += (v - m2) ** 2; });
      Object.assign(r, { N_1: n1, N_2: n2, mu_1: m1, mu_2: m2, sd_1: Math.sqrt(q1 / (n1 - 1)), sd_2: Math.sqrt(q2 / (n2 - 1)) });
      if (kind === 'ttest') { const v1 = q1 / (n1 - 1), v2 = q2 / (n2 - 1), se = unequal ? Math.sqrt(v1 / n1 + v2 / n2) : Math.sqrt(((q1 + q2) / (n1 + n2 - 2)) * (1 / n1 + 1 / n2)), df = unequal ? (v1 / n1 + v2 / n2) ** 2 / ((v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1)) : n1 + n2 - 2, t = (m1 - m2) / se;
        const p2 = E.pT(t, df); Object.assign(r, { t, se, df_t: df, p: p2, p_l: t > 0 ? 1 - p2 / 2 : p2 / 2 }); r.p_u = 1 - r.p_l; }
      else { const ord = Y.map((v, i) => i).sort((a, b) => Y[a] - Y[b]), rk = new Array(Y.length); let tie = 0;
        for (let a = 0; a < ord.length;) { let b = a; while (b + 1 < ord.length && Y[ord[b + 1]] === Y[ord[a]]) b++; const rr = (a + b + 2) / 2, t = b - a + 1; for (let c = a; c <= b; c++) rk[ord[c]] = rr; tie += t * t * t - t; a = b + 1; }
        let so = 0; rk.forEach((v, i) => { if (g1[i]) so += v; }); const N = n1 + n2, se = (n1 + 1 + n2) * n1 / 2, va = n1 * n2 * (N + 1) / 12 - n1 * n2 * tie / (12 * N * (N - 1)), z = (so - se) / Math.sqrt(va);
        Object.assign(r, { sum_obs: so, sum_exp: se, Var_a: va, z, p: E.pZ(z) }); }
      return r;
    };
    // an expression of r() values: numbers, + − * / ^ and parentheses
    const evalE = (e, r) => { const src = e.replace(/[re]\((\w+)\)/g, (a, k) => { if (!(k in r)) throw new Error(a + ' is not set by ' + kind); return '(' + r[k] + ')'; });
      let i = 0; const sp = () => { while (src[i] === ' ') i++; }, num = () => { sp(); if (src[i] === '(') { i++; const v = add(); sp(); if (src[i] !== ')') throw new Error('permute: cannot read ' + e); i++; return v; } if (src[i] === '-') { i++; return -num(); } const m = /^\d*\.?\d+(?:e[-+]?\d+)?/i.exec(src.slice(i)); if (!m) throw new Error('permute: cannot read ' + e); i += m[0].length; return +m[0]; };
      const pow = () => { let v = num(); sp(); while (src[i] === '^') { i++; v = Math.pow(v, num()); sp(); } return v; }, mul = () => { let v = pow(); sp(); while (src[i] === '*' || src[i] === '/') { const o = src[i++]; const w = pow(); v = o === '*' ? v * w : v / w; sp(); } return v; }, add = () => { let v = mul(); sp(); while (src[i] === '+' || src[i] === '-') { const o = src[i++]; const w = mul(); v = o === '+' ? v + w : v - w; sp(); } return v; };
      const v = add(); sp(); if (i < src.length) throw new Error('permute: cannot read ' + e); return v; };
    const g0 = rows.map(i => ga[i] === lv[0]), obs = stats(g0), T0 = exps.map(x => evalE(x.e, obs));
    const sdv = opt.rseed !== undefined ? opt.rseed : opt.seed; if (sdv !== undefined) { const sd = Number(sdv); if (!(Number.isInteger(sd) && sd >= 0)) return 'rseed() must be a nonnegative integer'; this._cqSeed = sd; this._cqRng = sd >>> 0; }
    const lo = T0.map(() => 0), hi = T0.map(() => 0), perm = g0.slice(), tol = v => 1e-7 * Math.max(1, Math.abs(v));
    for (let r = 0; r < reps; r++) {
      for (let a = perm.length - 1; a > 0; a--) { const b = Math.floor(this.cqUnif() * (a + 1)), t = perm[a]; perm[a] = perm[b]; perm[b] = t; }
      const st = stats(perm); exps.forEach((x, j) => { const T = evalE(x.e, st); if (T <= T0[j] + tol(T0[j])) lo[j]++; if (T >= T0[j] - tol(T0[j])) hi[j]++; });
    }
    // Stata's table: one-sided p = c/n with exact binomial intervals; two-sided p = 2·min, with normal-approximation SE and CI
    const R = (v, w) => String(v).padStart(w), f4 = v => v.toFixed(4).replace(/^0\./, '.'), z = E.critInv(0.05, 0), B = this._E.gmLib.dist;
    const cp = c => [c === 0 ? 0 : B.qbeta(0.025, c, reps - c + 1), c === reps ? 1 : B.qbeta(0.975, c + 1, reps - c)];
    const side = opt.left ? 'lower' : opt.right ? 'upper' : '', W = 78, N = v => this.fmtN ? this.fmtN(v) : String(v);
    const out = ['(running ' + kind + ' on estimation sample)'];
    if (!opt.nowarning) out.push('', 'warning: ' + kind + ' does not set e(sample), so no observations will be excluded', '         from the permutations because of missing values or other reasons. To', '         exclude observations, press Break, save the data, drop any', '         observations that are to be excluded, and rerun permute.');
    if (!opt.nodots) { const st = Number.isInteger(Number(opt.dots)) && Number(opt.dots) > 0 ? Number(opt.dots) : 1; let line = 'Permutations (' + N(reps) + '): ', k = 0; const L = [];   // dots(#): a dot every # permutations, the count every ten dots
      for (let r = st; r <= reps; r += st) { k++; line += k % 10 === 0 ? N(r) : '.'; if (k % 50 === 0 && r + st <= reps) { L.push(line); line = '> '; } } L.push(line + ' done'); out.push('', ...L); }
    out.push('', 'Monte Carlo permutation results'.padEnd(56) + 'Number of observations = ' + R(N(rows.length), 6), ('Permutation variable: ' + pv).padEnd(56) + 'Number of permutations = ' + R(N(reps), 6), '', '      Command: ' + inner);
    exps.forEach(x => out.push(R(x.name, 13) + ': ' + x.e.replace(/^\((.*)\)$/, '$1')));
    out.push('', '-'.repeat(W), '             |' + ' '.repeat(47) + 'Monte Carlo error', '             |' + ' '.repeat(46) + '-------------------', R('T', 12) + ' |' + R('T(obs)', 10) + R('Test', 11) + R('c', 8) + R('n', 8) + R('p', 7) + R('SE(p)', 8) + R('[95% CI(p)]', 14), '-------------+' + '-'.repeat(64));
    exps.forEach((x, j) => {
      const pL = lo[j] / reps, pU = hi[j] / reps, se = p => Math.sqrt(p * (1 - p) / reps), cL = cp(lo[j]), cU = cp(hi[j]), p2 = Math.min(1, 2 * Math.min(pL, pU)), s2 = se(p2), G = v => this.stataG(v);
      const rowL = (lab, t, c, p, s, iv) => R(lab, 12) + ' |' + R(t, 10) + R(c[0], 11) + R(c[1], 8) + R(c[2], 8) + R(f4(p), 7) + R(f4(s), 8) + R(f4(Math.max(0, iv[0])), 7) + R(f4(Math.min(1, iv[1])), 7);
      if (side !== 'upper') out.push(rowL(this.abbr(x.name, 12), G(T0[j]), ['lower', lo[j], reps], pL, se(pL), cL));
      if (side !== 'lower') out.push(rowL(side ? this.abbr(x.name, 12) : '', side ? G(T0[j]) : '', ['upper', hi[j], reps], pU, se(pU), cU));
      if (!side) out.push(R('', 12) + ' |' + R('', 10) + R('two-sided', 11) + R('', 16) + R(f4(p2), 7) + R(f4(s2), 8) + R(f4(Math.max(0, p2 - z * s2)), 7) + R(f4(Math.min(1, p2 + z * s2)), 7));
    });
    const notes = [side !== 'upper' ? 'For lower one-sided test, c = #{T <= T(obs)} and p = p_lower = c/n.' : '', side !== 'lower' ? 'For upper one-sided test, c = #{T >= T(obs)} and p = p_upper = c/n.' : '', !side ? 'For two-sided test, p = 2*min(p_lower, p_upper); SE and CI approximate.' : ''].filter(Boolean);
    out.push('-'.repeat(W), ...notes.map((t, i) => (i ? '       ' : (notes.length > 1 ? 'Notes: ' : 'Note: ')) + t));
    const rr = 'coin::independence_test(' + y + ' ~ factor(' + by + '), data = df, distribution = coin::approximate(nresample = ' + reps + '))   # the same permutation idea; its own random numbers';
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: out.join('\n') + '\n', res: 'Permutation test · ' + reps + ' permutations' });
    this._ckPermute = { T0, lo, hi, reps, n: rows.length }; this.cdOk(s);
  }

  // ---------- cluster <method>linkage varlist [if] [in] [, measure() name()] ([MV] cluster linkage): agglomerative
  // clustering by the Lance–Williams updates, with Stata's default measures (L2 for single, complete, average and
  // weighted-average linkage; L2squared for Ward's, centroid and median linkage). Like Stata it prints nothing; it keeps
  // the tree for cluster generate (the _id, _ord and _hgt variables Stata adds are not made here).
  ckLinkageOf(sub) { return [['singlelinkage', 'single'], ['completelinkage', 'complete'], ['averagelinkage', 'average'], ['waveragelinkage', 'waverage'], ['wardslinkage', 'ward'], ['centroidlinkage', 'centroid'], ['medianlinkage', 'median']].find(([full]) => sub.length >= 4 && full.startsWith(sub)) || null; }
  ckClusterRun(s, sub) {
    const m = this.ckLinkageOf(sub);
    const P = this.cdSplit(s), O = P.O, vars = this.ckNumList(P.body.split(/\s+/).slice(2).join(' '), 'cluster'); if (!vars.length) return 'varlist required';
    const bad = Object.keys(O).find(k => !['measure', 'name', 'generate'].some(a => a.startsWith(k) && k.length >= 2)); if (bad) return 'option ' + bad + ' is not available with cluster here; nothing was run';
    if (this.cdHas(O, 'generate', 3)) return 'cluster ' + m[0] + ', generate() is not available here; nothing was run';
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
    const nm = String(O.name || O.nam || O.na || '').trim() || '_clus_' + ((this._ckClusN = (this._ckClusN || 0) + 1));
    this._ckClus = this._ckClus || {}; this._ckClus[nm] = { method: m[1], cmd: m[0], measure: meas, rows, merges, n, vars }; this._ckClusLast = nm;
    const hc = { single: 'single', complete: 'complete', average: 'average', waverage: 'mcquitty', ward: 'ward.D2', centroid: 'centroid', median: 'median' }[m[1]];
    this.pushLog({ t: 'stata', stata: s, r: 'h <- hclust(dist(na.omit(df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')])' + (meas === 'L1' ? ', method = "manhattan"' : meas === 'Linfinity' ? ', method = "maximum"' : '') + ')' + (['centroid', 'median'].includes(m[1]) ? '^2' : '') + ', method = "' + hc + '")', tbl: '', res: '' });
    this.cdOk(s);
  }
  // cluster generate newvar = groups(#) | cut(#) [, name(clname) ties(error|skip|fewer|more)]: the groups numbered in the
  // order their first observation appears in the data (Stata numbers them left to right in its dendrogram, so the numbers
  // can differ from Stata's; the groups are the same)
  ckClusterGen(s) {
    const P = this.cdSplit(s), m = P.body.match(/^\w+\s+gen\w*\s+([A-Za-z_]\w*)\s*=\s*(groups?|cut)\s*\(\s*([^)]*)\)\s*$/i);
    if (!m) return 'cluster generate: use  cluster generate g = groups(3)  or  cut(#)';
    const nm = String(P.O.name || P.O.nam || '').trim() || this._ckClusLast, C = nm && this._ckClus && this._ckClus[nm]; if (!C) return nm ? 'cluster ' + nm + ' not found' : 'no cluster analysis found';
    const raw = this._raw; if (raw.names.includes(m[1])) return 'variable ' + m[1] + ' already defined';
    const n = C.n, par = Int32Array.from({ length: n }, (_, i) => i), find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    let k, use;
    if (/^cut$/i.test(m[2])) { const h = Number(m[3]); if (!Number.isFinite(h)) return 'cut() needs a number'; use = C.merges.filter(x => x.h <= h).length; k = n - use; }
    else { k = Number(m[3]); if (!(Number.isInteger(k) && k >= 1 && k <= n)) return 'groups() must be an integer from 1 to ' + n; use = n - k;
      const ties = String(P.O.ties || 'error').toLowerCase(), H = C.merges.map(x => x.h);
      if (use > 0 && use < H.length && Math.abs(H[use] - H[use - 1]) <= 1e-12 * Math.max(1, Math.abs(H[use]))) { if (/^e/.test(ties)) return 'cannot create ' + k + ' groups because of ties'; const tie = u => u > 0 && u < H.length && Math.abs(H[u] - H[u - 1]) <= 1e-12 * Math.max(1, Math.abs(H[u]));
        // fewer groups: the tied merges go in too; more groups: they all stay out
        if (/^f/.test(ties)) { while (tie(use)) use++; } else if (/^m/.test(ties)) { while (tie(use)) use--; } else return 'ties(skip) is not available here; nothing was made'; k = n - use; } }
    for (let t = 0; t < use; t++) { const a = find(C.merges[t].a), b = find(C.merges[t].b); par[b] = a; }
    const lab = new Map(), a = new Float64Array(raw.n).fill(NaN); C.rows.forEach((r, i) => { const root = find(i); if (!lab.has(root)) lab.set(root, lab.size + 1); a[r] = lab.get(root); });
    this.addDerivedCol(m[1], { k: 'n', a }, '', 'gen'); this.clearMemo();
    this.pushLog({ t: 'stata', stata: s, r: 'df$' + m[1] + ' <- NA; df$' + m[1] + '[complete.cases(df[c(' + C.vars.map(v => JSON.stringify(v)).join(', ') + ')])] <- cutree(h, ' + (/^cut$/i.test(m[2]) ? 'h = ' + m[3] : 'k = ' + k) + ')', tbl: '', res: '' });
    this._ckClusGen = { k, sizes: [...lab.keys()].map(r => C.rows.filter((_, i) => find(i) === r).length) };
    this.cdOk(s);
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
  ckPutCol(nm, a, stype, keepLab) {
    const raw = this._raw, j0 = raw.names.indexOf(nm);
    if (j0 < 0) this.addDerivedCol(nm, { k: 'n', a }, '', 'gen');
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
  // page's split is the same here. cluster(), balance() and rround are not available.
  ckSplitsample(s) {
    const P = this.cdSplit(s), O = P.O, raw = this._raw, key = (full, min) => this.cdHas(O, full, min);
    if (P.wv) return 'weights not allowed';
    const known = [['generate', 3], ['nsplit', 3], ['split', 5], ['values', 3], ['rseed', 5], ['show', 4], ['percent', 3], ['strok', 5], ['cluster', 2], ['balance', 3], ['rround', 6]];
    const bad = Object.keys(O).find(k => !known.some(([f, m]) => f.startsWith(k) && k.length >= m)); if (bad) return 'option ' + bad + ' not allowed';
    for (const [f, m] of [['cluster', 2], ['balance', 3], ['rround', 6]]) if (key(f, m)) return f + (f === 'rround' ? '' : '()') + ' is not available with splitsample here; nothing was made';
    const gk = key('generate', 3); if (!gk || O[gk] === true) return 'option generate() required';
    const gm = String(O[gk]).match(/^\s*([A-Za-z_]\w*)\s*(?:,\s*(replace))?\s*$/); if (!gm) return 'generate(): use  generate(newvar)  or  generate(newvar, replace)';
    const nm = gm[1]; if (nm.length > 32) return nm + ' invalid name'; const ex = raw.names.indexOf(nm); if (ex >= 0 && !gm[2]) return 'variable ' + nm + ' already defined';
    const sk = key('split', 5), nk = key('nsplit', 3); if (sk && nk) return 'options split() and nsplit() may not be combined';
    let r;
    if (sk) { r = String(O[sk] === true ? '' : O[sk]).trim().split(/[\s,]+/).filter(Boolean).map(Number); if (r.length < 2 || !r.every(v => Number.isFinite(v) && v > 0)) return 'split() takes two or more positive numbers, e.g.  split(0.8 0.2)  or  split(1 1 2)'; }
    else if (nk) { const k = Number(O[nk]); if (!(Number.isInteger(k) && k >= 2)) return 'nsplit() must be an integer greater than 1'; r = new Array(k).fill(1); }
    else r = [1, 1];
    const K = r.length, vk = key('values', 3); let vals = r.map((_, k) => k + 1);
    if (vk) { vals = String(O[vk]).trim().split(/[\s,]+/).filter(Boolean).map(Number); if (vals.length !== K) return 'values() needs ' + K + ' numbers, one for each sample'; if (!vals.every((v, k) => Number.isInteger(v) && v >= 0 && (!k || v > vals[k - 1]))) return 'values() must be ascending nonnegative integers'; }
    const rk = key('rseed', 5); let seed; if (rk) { seed = Number(O[rk]); if (!(Number.isInteger(seed) && seed >= 0)) return 'rseed() must be a nonnegative integer'; }
    if (key('percent', 3) && !key('show', 4)) return 'option percent may only be specified with option show';
    // the rows: if, in, and (with a varlist) no missing value in it; string variables only with strok
    const toks = P.body.split(/\s+/).slice(1), all = toks.length === 1 && /^(_all|all|\*)$/.test(toks[0]);
    const L = !toks.length ? { vars: [], bad: [] } : all ? { vars: raw.names.slice(), bad: [] } : this.cxVarlist(toks.join(' ')); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
    const strok = !!key('strok', 5), mk = this.cdRows(P.ifs, P.inr), cols = L.vars.map(v => raw.cols[raw.names.indexOf(v)]).filter(c => c.k === 'n' || strok), el = [];
    for (let i = 0; i < raw.n; i++) { if (mk && !mk[i]) continue; if (cols.every(c => c.k === 'n' ? c.a[i] != null && Number.isFinite(c.a[i]) : c.a[i] != null && c.a[i] !== '')) el.push(i); }
    const N = el.length; if (!N) return 'no observations';
    const R = r.reduce((t, v) => t + v, 0), M = []; let cum = 0; r.forEach(v => { cum += v; M.push(Math.floor(N * cum / R + 0.5)); }); M[K - 1] = N;
    const fresh = seed !== undefined ? seed : !this._ckR ? (this._cqSeed !== undefined ? this._cqSeed : 123456789) : null;
    const rng = this.ckRng(seed), drawn = M[K - 2], pick = drawn > 0 ? rng.sampleInt(N, drawn) : [], a = new Float64Array(raw.n).fill(NaN);
    el.forEach(i => { a[i] = vals[K - 1]; }); pick.forEach((j, t) => { let k = 0; while (t >= M[k]) k++; a[el[j - 1]] = vals[k]; });
    const mx = vals[K - 1]; this.ckPutCol(nm, a, mx <= 100 ? 'byte' : mx <= 32740 ? 'int' : 'long', false);
    this._ckSplit = { v: nm, seed: fresh, N, drawn, part1: el.filter(i => a[i] === vals[0]) };
    // R: the same draws, sample.int() over the rows splitsample uses
    const okR = [P.ifs ? 'with(df, ' + this.ckRCond(P.ifs) + ') %in% TRUE' : '', cols.length ? 'complete.cases(df[c(' + L.vars.filter((v, k) => raw.cols[raw.names.indexOf(v)].k === 'n' || strok).map(v => JSON.stringify(v)).join(', ') + ')])' : ''].filter(Boolean).join(' & ') || 'rep(TRUE, nrow(df))';
    const q = this.cdRq(nm), rr = ['ok <- which(' + okR + ')' + (P.inr ? '   # and the rows of in ' + P.inr : ''), (seed !== undefined ? 'set.seed(' + seed + '); ' : '') + 's <- sample.int(length(ok), ' + drawn + ')' + (seed !== undefined ? '' : '   # R\'s random numbers continue from the last set.seed()'),
      'df$' + q + ' <- NA; df$' + q + '[ok] <- ' + vals[K - 1], ...M.slice(0, K - 1).map((m2, k) => 'df$' + q + '[ok[s[' + ((k ? M[k - 1] : 0) + 1) + ':' + m2 + ']]] <- ' + vals[k]).filter((_, k) => M[k] > (k ? M[k - 1] : 0))].join('\n');
    let tbl = '';
    if (key('show', 4)) { const Rp = (v, w) => String(v).padStart(w), f2 = v => v.toFixed(2), sz = M.map((m2, k) => m2 - (k ? M[k - 1] : 0)); let c2 = 0;
      tbl = [Rp(this.abbr(nm, 10), 11) + ' |' + Rp('Freq.', 11) + Rp('Percent', 12) + Rp('Cum.', 12), '-'.repeat(12) + '+' + '-'.repeat(35), ...sz.map((z, k) => { c2 += z; return Rp(vals[k], 11) + ' |' + Rp(this.fmtN(z), 11) + Rp(f2(100 * z / N), 12) + Rp(f2(100 * c2 / N), 12); }), '-'.repeat(12) + '+' + '-'.repeat(35), Rp('Total', 11) + ' |' + Rp(this.fmtN(N), 11) + Rp('100.00', 12)].join('\n') + '\n'; }
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl, res: '' }); this.cdOk(s);
  }

  // ---------- lasso linear|logit y x… [if] [in] [, selection(cv[, folds(#) serule alllambdas]) rseed(#)] and elasticnet …,
  // alpha(#) ([LASSO] lasso, elasticnet): glmnet's path and cross-validation (cv.glmnet), as the Lasso, Ridge and Elastic net
  // pages fit them, in Stata's layout. The folds are drawn with R's random numbers. On the first sample of splitsample …,
  // rseed(#), the same rseed(#) continues the split's stream, as the page's R code does (set.seed, sample.int, then
  // cv.glmnet), so the page's logged code gives the page's numbers; Stata draws its own folds, so its numbers differ. A
  // factor variable i.x enters as R's model.matrix makes it, its first level left out (Stata's lasso keeps every level).
  ckLasso(s, w0) {
    const P = this.cdSplit(s), O = this.ckOpts(P.opt), E = this._E, en = w0 === 'elasticnet';
    if (P.wv) return w0 + ' runs unweighted here — drop [' + P.wt + '=' + P.wv + ']';
    const T = P.body.split(/\s+/).slice(1), fam = (T[0] || '').toLowerCase(), lg = fam === 'logit';
    if (!/^(linear|logit)$/.test(fam)) return /^(probit|poisson|cox)$/.test(fam) ? w0 + ' ' + fam + ' is not available here (linear and logit are); nothing was run' : w0 + ': use  ' + w0 + ' linear y x1 x2 …  or  ' + w0 + ' logit y x1 x2 …';
    if (T.length < 3) return 'too few variables specified';
    if (T.some(t => /[()]/.test(t))) return 'variables in parentheses (always included) are not available here; nothing was run';
    const y = this.ckNumList(T[1], w0)[0], terms = [];
    for (const t of T.slice(2)) { if (/#/.test(t) || /^(ib\w*|b\w*)\./i.test(t)) return 'interactions and ib#. bases are not available with ' + w0 + ' here; nothing was run';
      const fm = t.match(/^(i|c)\.(\w+)$/i);
      if (fm) { const v = this.cxVarFind(fm[2]); if (!v) return 'variable ' + fm[2] + ' not found'; if (!this.cdNum(v)) return 'string variables not allowed in varlist; ' + v + ' is a string variable (encode it first)'; terms.push({ v, fac: fm[1].toLowerCase() === 'i' }); }
      else this.ckNumList(t, w0).forEach(v => terms.push({ v, fac: false })); }
    const okO = ['selection', 'rseed', ...(en ? ['alpha'] : [])], bad = Object.keys(O).find(k => !okO.some(a => a.startsWith(k) && k.length >= 3));
    if (bad) return /^folds?$/.test(bad) ? 'option folds() not allowed — the folds go in selection():  selection(cv, folds(5))' : 'option ' + bad + ' is not available with ' + w0 + ' here; nothing was run';
    const sk = Object.keys(O).find(k => 'selection'.startsWith(k) && k.length >= 3), sm = String(sk && O[sk] !== true ? O[sk] : 'cv').match(/^\s*(\w+)\s*(?:,(.*))?$/);
    if (!sm) return 'selection(): use  selection(cv, folds(5) serule)'; if (!/^cv$/i.test(sm[1])) return 'selection(' + sm[1] + ') is not available here (selection(cv) is); nothing was run';
    const so = sm[2] ? this.ckOpts(sm[2]) : {}, sbad = Object.keys(so).find(k => !['folds', 'serule', 'alllambdas'].some(a => a.startsWith(k) && k.length >= 4)); if (sbad) return 'selection(cv, ' + sbad + ') is not available here (folds(), serule and alllambdas are); nothing was run';
    const fk = Object.keys(so).find(k => 'folds'.startsWith(k) && k.length >= 4), K = fk ? Number(so[fk]) : 10, serule = Object.keys(so).some(k => 'serule'.startsWith(k) && k.length >= 4);
    if (!(Number.isInteger(K) && K >= 3)) return 'folds() must be an integer, 3 or more here';
    let alpha = 1;
    if (en) { const ak = Object.keys(O).find(k => 'alpha'.startsWith(k) && k.length >= 3), av = ak && O[ak] !== true ? String(O[ak]).trim().split(/[\s,]+/).filter(Boolean) : [];
      if (av.length !== 1) return 'elasticnet here takes one alpha(#): the Ridge page logs alpha(0), the Elastic net page alpha(0.5) (Stata\'s default grid of 0.5 0.75 1 is not available). Nothing was run.';
      alpha = Number(av[0]); if (!(alpha >= 0 && alpha <= 1)) return 'alpha() must be between 0 and 1'; }
    const rk = Object.keys(O).find(k => 'rseed'.startsWith(k) && k.length >= 5); let seed; if (rk) { seed = Number(O[rk]); if (!(Number.isInteger(seed) && seed >= 0)) return 'rseed() must be a nonnegative integer'; }
    const uv = [...new Set(terms.map(t => t.v))].filter(v => v !== y), rows = this.ckRowsOf(P, [y, ...uv]); if (!rows.length) return 'no observations';
    const spec = [];
    for (const v of uv) { const t = terms.find(z => z.v === v && z.fac) || { v, fac: false };
      if (!t.fac) { spec.push({ v, lab: v }); continue; }
      const a = this.ceNumA(v), lv = [...new Set(rows.map(i => a[i]))].sort((p, q) => p - q); if (lv.some(l => l < 0 || l !== Math.floor(l))) return 'factor variables may not contain negative or noninteger values; ' + v;
      lv.slice(1).forEach(l => spec.push({ v, l, lab: l + '.' + v })); }
    if (spec.length < 2) return w0 + ' needs two or more covariates here (glmnet\'s rule); nothing was run';
    if (rows.length < K) return 'folds(' + K + ') is more than the number of observations (' + rows.length + ')';
    const cols = this.ckLassoCols(spec), ya = this.ceNumA(y), Y = rows.map(i => lg ? (ya[i] !== 0 ? 1 : 0) : ya[i]), X = rows.map(i => cols.map(c => c(i)));
    if (lg && new Set(Y).size < 2) return 'outcome does not vary';
    // the random numbers: on splitsample's first sample with its rseed(#), the folds continue the split's stream
    const sp = this._ckSplit, replay = seed !== undefined && !!sp && sp.seed === seed && sp.part1.length === rows.length && sp.part1.every((r2, k) => r2 === rows[k]), rng = this.ckRng(seed);
    if (replay && sp.drawn > 0) rng.sampleInt(sp.N, sp.drawn);
    const G = E.gmLib.glmnet, warns = []; let m;
    try { m = G.cvGlmnet(X, Y, { family: lg ? 'binomial' : 'gaussian', alpha, nfolds: K, rng, warn: w => warns.push(w) }); } catch (e) { return w0 + ': ' + (e && e.message || e); }
    const fit = m.fit, lamAll = fit.lambda, star = serule ? m.lambda1se : m.lambdaMin, sId = lamAll.indexOf(star) + 1, lastId = lamAll.indexOf(m.lambda[m.lambda.length - 1]) + 1;
    const nz = id => fit.beta[id - 1].reduce((t, b) => t + (b !== 0 ? 1 : 0), 0), cvAt = id => m.cvm[m.lambda.indexOf(lamAll[id - 1])];
    const my = Y.reduce((t, v) => t + v, 0) / Y.length, d0 = lg ? -2 * (my * Math.log(my) + (1 - my) * Math.log(1 - my)) : Y.reduce((t, v) => t + (v - my) ** 2, 0) / Y.length;
    const Rp = (v, w) => String(v).padStart(w), G9 = v => this.stataG(v), W0 = en ? 14 : 8;
    const ids = [...new Set([1, sId - 1, sId, sId + 1, lastId])].filter(id => id >= 1 && id <= lastId && Number.isFinite(cvAt(id))).sort((p, q) => p - q);
    const desc = id => id === sId ? 'selected lambda' : id === 1 ? 'first lambda' : id === lastId ? 'last lambda' : id < sId ? 'lambda before' : 'lambda after';
    const H = (l, k, v) => l.padEnd(W0 + 36) + k.padEnd(18) + '= ' + Rp(v, 10), rule = '-'.repeat(W0 + 66);
    const out = [...warns.map(w => 'note: ' + w), ...(en ? ['alpha 1 of 1: alpha = ' + alpha] : []), K + '-fold cross-validation with ' + (lastId) + ' lambdas ...', '... cross-validation complete', '',
      H((en ? 'Elastic net ' : 'Lasso ') + fam + ' model', 'No. of obs', this.fmtN(rows.length)), H('', 'No. of covariates', String(spec.length)), H('Selection: Cross-validation', 'No. of CV folds', String(K)), '', rule,
      ' '.repeat(W0) + ' |' + ' '.repeat(28) + Rp('No. of', 10) + Rp('Out-of-', 13) + Rp(lg ? '' : 'CV mean', 13),
      ' '.repeat(W0) + ' |' + ' '.repeat(28) + Rp('nonzero', 10) + Rp('sample', 13) + Rp(lg ? 'CV mean' : 'prediction', 13),
      (en ? 'alpha' + Rp('ID', W0 - 5) : Rp('ID', W0)) + ' |' + Rp('Description', 16) + Rp('lambda', 12) + Rp('coef.', 10) + Rp(lg ? 'dev. ratio' : 'R-squared', 13) + Rp(lg ? 'deviance' : 'error', 13), '-'.repeat(W0 + 1) + '+' + '-'.repeat(64)];
    if (en) out.push(alpha.toFixed(3).padEnd(W0) + ' |');
    ids.forEach(id => { const cv = cvAt(id); out.push(Rp((id === sId ? '* ' : '') + id, W0) + ' |' + Rp(desc(id), 16) + Rp(G9(lamAll[id - 1]), 12) + Rp(nz(id), 10) + Rp((1 - cv / d0).toFixed(4), 13) + Rp(G9(cv), 13)); });
    out.push(rule, '* ' + (en ? 'alpha and lambda' : 'lambda') + ' selected by ' + (serule ? 'the one-standard-error rule.' : 'cross-validation.'));
    const b = G.coefAt(fit, star), sdx = cols.map((_, j) => { const xs = X.map(r2 => r2[j]), mu = xs.reduce((t, v) => t + v, 0) / xs.length; return Math.sqrt(xs.reduce((t, v) => t + (v - mu) ** 2, 0) / xs.length); });
    this._ckLasso = { w0, fam, y, spec, rows, b, sdx, alpha, lambda: star, serule, K, sId, ifs: P.ifs };
    this._ceLast = null;   // predict and test after lasso are not available here; the earlier model's are cleared
    const rf = [...new Set(spec.map(z => z.v))].map(v => spec.some(z => z.v === v && z.l !== undefined) ? 'factor(' + this.cdRq(v) + ')' : this.cdRq(v));
    const rr = ['library(glmnet)', 'd <- na.omit(' + (P.ifs ? 'subset(df, ' + this.ckRCond(P.ifs) + ')' : 'df') + '[c(' + [y, ...uv].map(v => JSON.stringify(v)).join(', ') + ')])', 'X <- model.matrix(~ ' + rf.join(' + ') + ', d)[, -1, drop = FALSE]',
      seed !== undefined ? 'set.seed(' + seed + ')' + (replay ? '; invisible(sample.int(' + sp.N + ', ' + sp.drawn + '))   # splitsample\'s draws first: the folds continue the same random numbers, as the page\'s R code' : '') : '# the folds continue R\'s random numbers from the last set.seed()',
      'm <- cv.glmnet(X, ' + (lg ? 'as.numeric(d[["' + y + '"]] != 0)' : 'd[["' + y + '"]]') + ', family = "' + (lg ? 'binomial' : 'gaussian') + '", alpha = ' + alpha + ', nfolds = ' + K + ')', 'm   # ' + (serule ? 'lambda.1se: the one-standard-error rule' : 'lambda.min: the cross-validation minimum')].join('\n');
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: out.join('\n') + '\n', res: (en ? 'Elastic net' : 'Lasso') + ' · λ = ' + G9(star) + ' · ' + nz(sId) + ' nonzero' });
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
    if (L.fam !== 'logit') { const one = Y.map(() => 1), b = solve(xtwx(one), xtwz(one, Y)); return b || 'postselection: the selected variables are collinear'; }
    let b = new Array(p).fill(0);
    for (let it = 0; it < 50; it++) { const eta = X.map(r2 => r2.reduce((t, v, k) => t + v * b[k], 0)), pr = eta.map(e => 1 / (1 + Math.exp(-e))), w = pr.map(q => Math.max(q * (1 - q), 1e-10)), z = eta.map((e, i) => e + (Y[i] - pr[i]) / w[i]);
      const nb = solve(xtwx(w), xtwz(w, z)); if (!nb) return 'postselection: the selected variables are collinear'; const d = Math.max(...nb.map((v, k) => Math.abs(v - b[k]))); b = nb; if (d < 1e-10) return b; }
    return 'postselection: the logit did not converge (perfect prediction?)';
  }
  // ---------- lassocoef [, display(x | coef[, standardized penalized postselection eform]) nolegend] ([LASSO] lassocoef):
  // the variables the last lasso selected (nonzero at the selected lambda) and _cons. standardized multiplies each
  // coefficient by its covariate's standard deviation (the N divisor glmnet standardizes with)
  ckLassocoef(s) {
    const L = this._ckLasso; if (!L) return 'last estimates not found';
    const P = this.cdSplit(s), O = P.O, toks = P.body.split(/\s+/).slice(1); if (toks.length && !(toks.length === 1 && toks[0] === '.')) return 'lassocoef here lists the last lasso (stored results by name are not available)';
    if (P.ifs || P.inr) return 'if not allowed';
    const bad = Object.keys(O).find(k => !['display', 'nolegend'].some(a => a.startsWith(k) && k.length >= 4)); if (bad) return 'option ' + bad + ' is not available with lassocoef here';
    const dk = Object.keys(O).find(k => 'display'.startsWith(k) && k.length >= 4), dm = String(dk && O[dk] !== true ? O[dk] : 'x').trim().match(/^(x|u|coef)\s*(?:,(.*))?$/i);
    if (!dm) return 'display(): use  display(x)  or  display(coef, penalized)';
    const dsub = (dm[2] || '').trim().split(/[\s,]+/).filter(Boolean).map(t => t.toLowerCase()); let kind = /coef/i.test(dm[1]) ? 'standardized' : 'x', ef = false;
    if (kind === 'x' && dsub.length) return 'display(' + dm[1] + ') takes no options';
    for (const t of dsub) { if ('standardized'.startsWith(t) && t.length >= 3) kind = 'standardized'; else if ('penalized'.startsWith(t) && t.length >= 3) kind = 'penalized'; else if ('postselection'.startsWith(t) && t.length >= 4) kind = 'postselection'; else if (t === 'eform') ef = true; else return 'display(coef, ' + t + ') is not available here (standardized, penalized, postselection and eform are)'; }
    const sel = L.b.slice(1).map((v, j) => v !== 0 ? j : -1).filter(j => j >= 0); let vals = null;
    if (kind === 'penalized') vals = [...sel.map(j => L.b[j + 1]), L.b[0]];
    else if (kind === 'standardized') vals = [...sel.map(j => L.b[j + 1] * L.sdx[j]), 0];
    else if (kind === 'postselection') { const ps = this.ckPostsel(L, sel); if (typeof ps === 'string') return ps; vals = [...ps.slice(1), ps[0]]; }
    const labs = [...sel.map(j => L.spec[j].lab), '_cons'], Rp = (v, w) => String(v).padStart(w), G9 = v => this.stataG(v);
    const T = ['-'.repeat(24), Rp('', 12) + ' | ' + Rp('active', 9), '-'.repeat(13) + '+' + '-'.repeat(10), ...labs.map((l, k) => Rp(this.abbr(l, 12), 12) + ' | ' + (vals ? Rp(G9(ef ? Math.exp(vals[k]) : vals[k]), 9) : Rp('x', 6))), '-'.repeat(24)];
    if (!O.nolegend && !O.nolegen && !O.nolege) T.push('Legend:', '  b - base level', '  e - empty cell', '  o - omitted', ...(vals ? [] : ['  x - estimated']));
    const at = '"' + (L.serule ? 'lambda.1se' : 'lambda.min') + '"', rr = kind === 'postselection' ? 'coef(' + (L.fam === 'logit' ? 'glm' : 'lm') + '(' + L.y + ' ~ ' + (sel.map(j => '`' + L.spec[j].lab + '`').join(' + ') || '1') + ', data = data.frame(d[1], X)' + (L.fam === 'logit' ? ', family = binomial' : '') + '))   # the selected columns of X'
      : kind === 'standardized' ? 'b <- coef(m, s = ' + at + ')[-1, 1]; b * apply(X, 2, function(x) sqrt(mean((x - mean(x))^2)))   # glmnet standardizes with the N divisor' : 'coef(m, s = ' + at + ')';
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: T.join('\n') + '\n', res: '' }); this.cdOk(s);
  }
  // ---------- lassogof [if] [in] [, over(varname) postselection] ([LASSO] lassogof): the fit of the last lasso's predictions,
  // MSE and R-squared (linear) or deviance and deviance ratio (logit), in each sample of over() or in the estimation sample;
  // a row counts when the outcome and the selected covariates are there
  ckLassogof(s) {
    const L = this._ckLasso; if (!L) return 'last estimates not found';
    const P = this.cdSplit(s), O = P.O, toks = P.body.split(/\s+/).slice(1); if (toks.length && !(toks.length === 1 && toks[0] === '.')) return 'lassogof here takes the last lasso (stored results by name are not available)';
    if (P.wv) return 'weights not allowed';
    const bad = Object.keys(O).find(k => !['penalized', 'postselection', 'over', 'noweights'].some(a => a.startsWith(k) && k.length >= 4)); if (bad) return 'option ' + bad + ' not allowed';
    const post = Object.keys(O).some(k => 'postselection'.startsWith(k) && k.length >= 4), sel = L.b.slice(1).map((v, j) => v !== 0 ? j : -1).filter(j => j >= 0);
    const b = post ? this.ckPostsel(L, sel) : [L.b[0], ...sel.map(j => L.b[j + 1])]; if (typeof b === 'string') return b;
    const cols = this.ckLassoCols(L.spec), ya = this.ceNumA(L.y), ok = i => Number.isFinite(ya[i]) && sel.every(j => Number.isFinite(cols[j](i))), raw = this._raw, mk = P.ifs || P.inr ? this.cdRows(P.ifs, P.inr) : null;
    let ov = '', groups;
    if (O.over !== undefined) { ov = this.cxVarFind(String(O.over).trim()); if (!ov) return 'variable ' + O.over + ' not found'; const ga = this.ceFac(ov).a, by = new Map();
      for (let i = 0; i < raw.n; i++) { if ((mk && !mk[i]) || !this.ceOk(ga[i]) || !ok(i)) continue; const g = ga[i]; if (!by.has(g)) by.set(g, []); by.get(g).push(i); }
      groups = [...by.keys()].sort((p, q) => typeof p === 'number' && typeof q === 'number' ? p - q : String(p) < String(q) ? -1 : 1).map(g => ({ lab: typeof g === 'number' && this.vlabel ? this.vlabel(ov, g) : String(g), rows: by.get(g) })); }
    else groups = [{ lab: '', rows: mk ? Array.from({ length: raw.n }, (_, i) => i).filter(i => mk[i] && ok(i)) : L.rows.filter(ok) }];
    if (groups.every(g => !g.rows.length)) return 'no observations';
    const lg = L.fam === 'logit', sp = x => x > 30 ? x : Math.log1p(Math.exp(x));
    const gof = rows => { const xb = rows.map(i => b[0] + sel.reduce((t, j, k) => t + b[k + 1] * cols[j](i), 0)), n = rows.length;
      if (lg) { const yt = rows.map(i => ya[i] !== 0 ? 1 : 0), m1 = yt.reduce((t, v) => t + v, 0) / n, D = -2 / n * yt.reduce((t, v, k) => t + v * xb[k] - sp(xb[k]), 0), D0 = -2 / n * yt.reduce((t, v) => t + (v ? Math.log(m1) : Math.log(1 - m1)), 0); return [D, (D0 - D) / D0, n]; }
      const yv = rows.map(i => ya[i]), my = yv.reduce((t, v) => t + v, 0) / n, rss = yv.reduce((t, v, k) => t + (v - xb[k]) ** 2, 0), tss = yv.reduce((t, v) => t + (v - my) ** 2, 0); return [rss / n, 1 - rss / tss, n]; };
    const Rp = (v, w) => String(v).padStart(w), G9 = v => this.stataG(v), cells = g => { const r = gof(g.rows); return Rp(G9(r[0]), 12) + Rp(Number.isFinite(r[1]) ? r[1].toFixed(4) : '.', 13) + Rp(this.fmtN(r[2]), 11); };
    const h1 = Rp(lg ? 'Deviance' : 'MSE', 12) + Rp(lg ? 'ratio' : 'R-squared', 13) + Rp('Obs', 11), h0 = Rp('', 12) + Rp('Deviance', 13), T = [post ? 'Postselection coefficients' : 'Penalized coefficients'];
    if (ov) T.push('-'.repeat(50), ...(lg ? [Rp('', 12) + ' |' + h0] : []), Rp(this.abbr(ov, 12), 12) + ' |' + h1, '-'.repeat(13) + '+' + '-'.repeat(36), ...groups.map(g => Rp(this.abbr(g.lab, 12), 12) + ' |' + cells(g)), '-'.repeat(50));
    else T.push('-'.repeat(36), ...(lg ? [h0] : []), h1, '-'.repeat(36), cells(groups[0]), '-'.repeat(36));
    const at = '"' + (L.serule ? 'lambda.1se' : 'lambda.min') + '"', ycol = 'dd[["' + L.y + '"]]', fit = lg ? 'eta' : 'p';
    const rr = ['dd <- na.omit(df[c(' + [L.y, ...new Set(L.spec.map(z => z.v)), ...(ov ? [ov] : [])].map(v => JSON.stringify(v)).join(', ') + ')])', 'XX <- model.matrix(~ ' + [...new Set(L.spec.map(z => z.v))].map(v => L.spec.some(z => z.v === v && z.l !== undefined) ? 'factor(' + this.cdRq(v) + ')' : this.cdRq(v)).join(' + ') + ', dd)[, -1, drop = FALSE]',
      fit + ' <- as.numeric(predict(m, newx = XX, s = ' + at + '))' + (post ? '   # lassogof, postselection: refit on the selected columns first' : ''),
      'f <- function(i) ' + (lg ? 'c(Deviance = -2 * mean(' + ycol + '[i] * eta[i] - log1p(exp(eta[i]))), Obs = length(i))' : 'c(MSE = mean((' + ycol + '[i] - p[i])^2), R2 = 1 - sum((' + ycol + '[i] - p[i])^2) / sum((' + ycol + '[i] - mean(' + ycol + '[i]))^2), Obs = length(i))'),
      ov ? 'sapply(split(seq_len(nrow(dd)), dd[["' + ov + '"]]), f)' : 'f(seq_len(nrow(dd)))'].join('\n');
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: T.join('\n') + '\n', res: '' }); this.cdOk(s);
  }
  // ---------- mi set, mi register, mi impute chained, mi estimate ([MI] mi set, mi impute chained, mi estimate): the
  // Multiple imputation page's mice() and pooling from the console. mi impute chained checks the specification and prints
  // Stata's summary; the imputations are drawn by R's mice (the page's engine and random numbers) when mi estimate first
  // uses them, the model's variables first (y, its covariates, then the other chained variables), as the page orders
  // them, so the page's logged code gives the page's estimates. The methods are mice's defaults: (pmm, knn(5)) for
  // numbers, (logit) for two categories, (mlogit) for more. mi estimate pools with Rubin's rules (Barnard–Rubin degrees
  // of freedom, n − k complete-data df for every model, as mice's pool() does) and prints Stata's header: the average
  // RVI, the largest FMI and the equal-FMI model F test with Reiter's (2007) degrees of freedom.
  ckMi(s) {
    const m = s.match(/^mi\s+(\w+)\b\s*([\s\S]*)$/i); if (!m) return 'mi: use  mi set wide,  mi register imputed …,  mi impute chained …  or  mi estimate: …';
    const sub = m[1].toLowerCase(), rest = m[2];
    if (sub === 'set') return this.ckMiSet(s, rest);
    if (sub === 'unset') { if (!this._ckMi) return 'data not mi set'; this._ckMi = null; this.pushLog({ t: 'stata', stata: s, r: '# mi unset: an ordinary data set again', tbl: '', res: '' }); this.cdOk(s); return; }
    if (/^reg(i|is|ist|iste|ister)?$/.test(sub)) return this.ckMiRegister(s, rest);
    if (/^imp(u|ut|ute)?$/.test(sub)) return this.ckMiImpute(s, rest);
    if (/^est(i|im|ima|imat|imate)?$/.test(sub)) return this.ckMiEstimate(s);
    return 'mi ' + sub + ' is not available here (mi set, mi register, mi impute chained, mi estimate and mi unset are)';
  }
  ckMiSet(s, rest) {
    const t = rest.trim().split(/\s+/).filter(Boolean), st = (t[0] || '').toLowerCase();
    if (/^m$/i.test(t[0] || '')) return 'mi set M and mi set m are not available here';
    if (!/^(wide|mlong|flong|flongsep)$/.test(st)) return 'mi set: use  mi set wide  (mlong, flong and flongsep name work the same here)';
    if (st === 'flongsep' && !t[1]) return 'mi set flongsep: name required';
    if (this._ckMi) return 'data already mi set — type  mi unset  first';
    this._ckMi = { style: st, imputed: [], regular: [], spec: null };
    this.pushLog({ t: 'stata', stata: s, r: '# mi set ' + st + ': R keeps the data frame as it is; mice() returns the imputations', tbl: '', res: '' }); this.cdOk(s);
  }
  ckMiRegister(s, rest) {
    const M = this._ckMi; if (!M) return 'data not mi set — type  mi set wide  first';
    const t = rest.trim().split(/\s+/).filter(Boolean), kind = (t[0] || '').toLowerCase();
    if (kind === 'passive') return 'mi register passive is not available here';
    if (!/^(imputed|regular)$/.test(kind)) return 'mi register: use  mi register imputed varlist  (or regular varlist)';
    if (t.length < 2) return 'varlist required';
    const L = this.cxVarlist(t.slice(1).join(' ')); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
    for (const v of L.vars) { if (!this.cdNum(v)) return v + ' is a string variable; encode it first (encode ' + v + ', generate(' + v + '_c))'; const other = kind === 'imputed' ? 'regular' : 'imputed'; if (M[other].includes(v)) return 'variable ' + v + ' is registered as ' + other; }
    const inc = vs => { const cols = vs.map(v => this.ceNumA(v)); let k = 0; for (let i = 0; i < this._raw.n; i++) if (cols.some(a => !Number.isFinite(a[i]))) k++; return k; };
    const before = kind === 'imputed' ? inc(M.imputed) : 0; L.vars.forEach(v => { if (!M[kind].includes(v)) M[kind].push(v); }); const now = kind === 'imputed' ? inc(M.imputed) - before : 0;
    this.pushLog({ t: 'stata', stata: s, r: '# ' + (kind === 'imputed' ? 'the variables mice() imputes: ' : 'complete variables: ') + L.vars.join(' '), tbl: now ? '(' + this.fmtN(now) + ' m=0 obs now marked as incomplete)\n' : '', res: '' }); this.cdOk(s);
  }
  // the first position of a pattern outside parentheses
  ckAt0(str, re) { let d = 0; for (let i = 0; i < str.length; i++) { const ch = str[i]; if (!d && re.test(str.slice(i))) return i; if (ch === '(') d++; else if (ch === ')') d--; } return -1; }
  ckMiImpute(s, rest) {
    const M = this._ckMi; if (!M) return 'data not mi set — type  mi set wide  first';
    const mm = rest.match(/^(\w+)\s*([\s\S]*)$/), meth = mm ? mm[1].toLowerCase() : '';
    if (!/^chain(e|ed)?$/.test(meth)) return 'mi impute ' + meth + ' is not available here (mi impute chained is)';
    const txt = mm[2], at = this.ckAt0(txt, /^,/), body = (at < 0 ? txt : txt.slice(0, at)).trim(), O = this.ckOpts(at < 0 ? '' : txt.slice(at + 1));
    const bad = Object.keys(O).find(k => !['add', 'burnin', 'rseed', 'dots', 'noisily'].some(a => a.startsWith(k) && k.length >= Math.min(3, a.length))); if (bad) return 'option ' + bad + ' is not available with mi impute chained here; nothing was imputed';
    const ia = this.ckAt0(body, /^\s+if\s/), spec = (ia < 0 ? body : body.slice(0, ia)).trim(), ifs = ia < 0 ? '' : body.slice(ia).replace(/^\s+if\s+/, '').trim();
    const eq = this.ckAt0(spec, /^=/), lhs = (eq < 0 ? spec : spec.slice(0, eq)).trim(), rhs = eq < 0 ? '' : spec.slice(eq + 1).trim();
    // (method[, options]) varlist … : mice's methods only
    const vars = [], seen = new Set(); let i = 0;
    while (i < lhs.length) {
      while (lhs[i] === ' ') i++; if (i >= lhs.length) break;
      if (lhs[i] !== '(') return 'mi impute chained: each group starts with its method in parentheses, e.g.  (pmm, knn(5)) y x1  (logit) x2_c';
      let d = 0, j = i; for (; j < lhs.length; j++) { if (lhs[j] === '(') d++; else if (lhs[j] === ')') { d--; if (!d) break; } } if (d) return 'mi impute chained: unbalanced parentheses';
      const inside = lhs.slice(i + 1, j).trim(), nx = this.ckAt0(lhs.slice(j + 1), /^\(/), vtxt = nx < 0 ? lhs.slice(j + 1) : lhs.slice(j + 1, j + 1 + nx); i = nx < 0 ? lhs.length : j + 1 + nx;
      const im = inside.match(/^(\w+)\s*(?:,([\s\S]*))?$/); if (!im || /\sif\s/.test(' ' + inside + ' ')) return 'mi impute chained: (' + inside + ') — per-method if conditions are not available here';
      const md = im[1].toLowerCase(), mo = this.ckOpts(im[2] || ''), mob = Object.keys(mo).filter(k => !(md === 'pmm' && k === 'knn'));
      if (!['pmm', 'logit', 'mlogit'].includes(md)) return '(' + md + ') is not available here: the console imputes with R\'s mice, as the Multiple imputation page does — its methods are (pmm, knn(5)) for numbers, (logit) for two categories and (mlogit) for more';
      if (mob.length) return '(' + md + ', ' + mob[0] + ') is not available here; nothing was imputed';
      if (md === 'pmm' && Number(mo.knn) !== 5) return '(pmm) here draws from 5 donors, as R\'s mice does: type  (pmm, knn(5))' + (mo.knn === undefined ? '  (Stata\'s own default is knn(1))' : '');
      const L = this.cxVarlist(vtxt.trim()); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found'; if (!L.vars.length) return 'mi impute chained: (' + inside + ') has no variables';
      for (const v of L.vars) { if (seen.has(v)) return 'variable ' + v + ' is listed twice'; if (!M.imputed.includes(v)) return 'variable ' + v + ' is not registered as imputed; type  mi register imputed ' + v; seen.add(v); vars.push({ v, imp: true, fac: md !== 'pmm', md }); }
    }
    if (!vars.length) return 'mi impute chained: name the variables to impute, e.g.  (pmm, knn(5)) y x1 = x2';
    for (const t of rhs.split(/\s+/).filter(Boolean)) { const fm = t.match(/^(i|c)\.(\w+)$/i);
      if (/#/.test(t) || /^ib/i.test(t)) return 'interactions and ib#. bases are not available after = here';
      const L = fm ? { vars: [this.cxVarFind(fm[2])].filter(Boolean), bad: this.cxVarFind(fm[2]) ? [] : [fm[2]] } : this.cxVarlist(t); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
      for (const v of L.vars) { if (seen.has(v)) return 'variable ' + v + ' is listed twice'; if (!this.cdNum(v)) return v + ' is a string variable; encode it first'; seen.add(v); vars.push({ v, imp: false, fac: !!fm && fm[1].toLowerCase() === 'i' }); } }
    // add(), burnin(), rseed(); the rows: if, and the page's rows
    const ak = Object.keys(O).find(k => 'add'.startsWith(k)); if (!ak || O[ak] === true) return 'option add() required';
    const m = Number(O[ak]); if (!(Number.isInteger(m) && m >= 2 && m <= 100)) return 'add() takes 2 to 100 imputations here (Rubin\'s rules need two or more)';
    const bk = Object.keys(O).find(k => 'burnin'.startsWith(k) && k.length >= 3), maxit = bk ? Number(O[bk]) : 10; if (!(Number.isInteger(maxit) && maxit >= 1 && maxit <= 100)) return 'burnin() takes 1 to 100 iterations here';
    const rk = Object.keys(O).find(k => 'rseed'.startsWith(k) && k.length >= 3); let seed = rk ? Number(O[rk]) : (this._cqSeed !== undefined ? this._cqSeed : 123456789); if (!(Number.isInteger(seed) && seed >= 0)) return 'rseed() must be a nonnegative integer';
    if (rk) { this._cqSeed = seed; this._cqRng = seed >>> 0; }
    const mk = this.cdRows(ifs, ''), rows = []; for (let r = 0; r < this._raw.n; r++) if (!mk || mk[r]) rows.push(r); if (!rows.length) return 'no observations';
    const snap = {}; vars.forEach(o => { const a = this.ceNumA(o.v); snap[o.v] = Float64Array.from(rows, r => a[r]); });
    for (const o of vars) { const a = snap[o.v], nm = a.filter(x => !Number.isFinite(x)).length; o.nmis = nm;
      if (!o.imp && nm) return 'missing values found in ' + o.v + ', a complete predictor (after =); register and impute it, or leave those rows out with if';
      if (o.fac) { const lv = [...new Set(Array.from(a).filter(Number.isFinite))]; if (lv.some(x => x < 0 || x !== Math.floor(x))) return o.v + ': categories must be nonnegative whole numbers (codes)'; if (o.md === 'logit' && lv.length !== 2) return o.v + ': (logit) needs a variable with two categories; it has ' + lv.length + (lv.length > 2 ? ' — use (mlogit)' : ''); if (o.md === 'mlogit' && lv.length < 2) return o.v + ': (mlogit) needs two or more categories'; } }
    if (!vars.some(o => o.imp && o.nmis)) return 'nothing to impute: ' + vars.filter(o => o.imp).map(o => o.v).join(' ') + ' ha' + (vars.filter(o => o.imp).length > 1 ? 've' : 's') + ' no missing values in the sample';
    M.spec = { vars, m, maxit, seed, rows, snap, ifs, cache: null };
    // Stata's summary (the conditional models in the order listed; mice visits them in the model's order, see above)
    const R = (v, w) => String(v).padStart(w), N = rows.length, mname = { pmm: 'predictive mean matching', logit: 'logistic regression', mlogit: 'multinomial logistic regression' }, iv = o => (o.fac ? 'i.' : '') + o.v;
    const H = (l, k, v) => l.padEnd(44) + R(k, 11) + ' = ' + R(v, 8), imp = vars.filter(o => o.imp);
    const out = ['Conditional models:', ...imp.map(o => R(o.v, 16) + ': ' + o.md + ' ' + o.v + ' ' + vars.filter(q => q !== o).map(iv).join(' ') + (o.md === 'pmm' ? ', knn(5)' : '')), '', 'Performing chained iterations ...', '',
      H('Multivariate imputation', 'Imputations', m), H('Chained equations', 'added', m), H('Imputed: m=1 through m=' + m, 'updated', 0), '', H('Initialization: monotone', 'Iterations', m * maxit), H('', 'burn-in', maxit), '',
      ...imp.map(o => R(o.v, 16) + ': ' + mname[o.md]), '', '-'.repeat(66), ' '.repeat(19) + '|' + ' '.repeat(14) + 'Observations per m', ' '.repeat(19) + '|' + '-'.repeat(46),
      R('Variable', 18) + ' |' + R('Complete', 11) + R('Incomplete', 13) + R('Imputed', 10) + ' |' + R('Total', 10), '-'.repeat(19) + '+' + '-'.repeat(35) + '+' + '-'.repeat(10),
      ...imp.map(o => R(this.abbr(o.v, 18), 18) + ' |' + R(this.fmtN(N - o.nmis), 11) + R(this.fmtN(o.nmis), 13) + R(this.fmtN(o.nmis), 10) + ' |' + R(this.fmtN(N), 10)), '-'.repeat(66),
      '(Complete + Incomplete = Total; Imputed is the minimum across m', ' of the number of filled-in observations.)', 'note: R\'s mice draws the imputations (as the Multiple imputation page does) when mi estimate first uses them'];
    this.pushLog({ t: 'stata', stata: s, r: '# the imputations: mice(), in the R code of mi estimate', tbl: out.join('\n') + '\n', res: 'mi impute chained · ' + m + ' imputations' }); this.cdOk(s);
  }
  ckMiEstimate(s) {
    const M = this._ckMi, E = this._E, LA = E.gmLib.la; if (!M) return 'data not mi set — type  mi set wide  first';
    const ci = s.indexOf(':'); if (ci < 0) return 'mi estimate: use  mi estimate: regress y x1 x2';
    const pre = s.slice(0, ci), inner = s.slice(ci + 1).trim(), pc = pre.indexOf(','), po = pc >= 0 ? this.ckOpts(pre.slice(pc + 1)) : {};
    const pbad = Object.keys(po).find(k => !['level', 'dots', 'noisily'].some(a => a.startsWith(k) && k.length >= 3)); if (pbad) return 'option ' + pbad + ' is not available with mi estimate here';
    const S = M.spec; if (!S) return 'no imputations — run  mi impute chained …, add(#)  first';
    const P = this.cdSplit(inner), w = (P.body.match(/^\w+/) || [''])[0].toLowerCase(), cmd = /^(regress|regres|regre|regr|reg)$/.test(w) ? 'regress' : w === 'logit' ? 'logit' : /^(poisson|poisso|poiss|pois)$/.test(w) ? 'poisson' : '';
    if (!cmd) return 'mi estimate here runs regress, logit and poisson (the Multiple imputation page\'s models); nothing was run';
    if (P.wv) return 'weights are not available with mi estimate here';
    const ob = Object.keys(P.O).find(k => !(k.length >= 3 && 'level'.startsWith(k))); if (ob) return 'option ' + ob + ' is not available with mi estimate: ' + cmd + ' here; nothing was run';
    const lraw = po.level !== undefined ? po.level : Object.values(P.O)[0], lvl = lraw !== undefined ? Number(lraw) : +(100 * (1 - this.alpha())).toFixed(4); if (!(lvl >= 10 && lvl <= 99.99)) return 'level() must be between 10 and 99.99 inclusive';
    // the model's variables: each one of mi impute chained's, a category written i.x as it was imputed or given
    const T = P.body.split(/\s+/).slice(1); if (T.length < 1) return 'varlist required';
    const find = v => S.vars.find(o => o.v === v), terms = [];
    for (const t of T) { if (/#/.test(t) || /^ib/i.test(t)) return 'interactions and ib#. bases are not available with mi estimate here';
      const fm = t.match(/^(i|c)\.(\w+)$/i), L = fm ? { vars: [this.cxVarFind(fm[2])].filter(Boolean), bad: this.cxVarFind(fm[2]) ? [] : [fm[2]] } : this.cxVarlist(t); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
      for (const v of L.vars) { const o = find(v), isF = !!fm && fm[1].toLowerCase() === 'i'; if (!o) return v + ' is not in mi impute chained; the console imputes the model with the chained variables, as the page does — add it there (after = if it is complete)';
        if (terms.length && isF !== o.fac) return o.fac ? v + ' is a category in mi impute chained; write i.' + v : v + ' was imputed as a number ((pmm)); write ' + v + ' (or impute it with (logit) or (mlogit))'; terms.push(v); } }
    const y = terms[0], xs = [...new Set(terms.slice(1))].filter(v => v !== y), yo = find(y); if (!xs.length) return 'too few variables specified';
    if (/^i\./i.test(T[0])) return 'depvar may not be a factor variable';
    const ys = Array.from(S.snap[y]).filter(Number.isFinite); if (cmd === 'logit' && !yo.fac && ys.some(v => v !== 0 && v !== 1)) return 'outcome must be coded 0/1 for logit here, as on the page'; if (cmd === 'logit' && yo.fac && new Set(ys).size !== 2) return 'outcome does not have two categories'; if (cmd === 'poisson' && ys.some(v => v < 0)) return 'poisson: the outcome must be 0 or more';
    if (cmd !== 'logit' && yo.fac) return y + ' is a category in mi impute chained; ' + cmd + ' needs a number';
    // the imputations: drawn once, the first model's variables first (the page's order); later models reuse them
    if (!S.cache) {
      const order = [y, ...xs, ...S.vars.map(o => o.v).filter(v => v !== y && !xs.includes(v))];
      const cols = order.map(v => { const o = find(v), a = S.snap[v]; if (!o.fac) return { name: v, type: 'num', vals: Array.from(a, x => Number.isFinite(x) ? x : NaN) }; const lv = [...new Set(Array.from(a).filter(Number.isFinite))].sort((p, q) => p - q); return { name: v, type: 'fac', levels: lv.map(String), vals: Array.from(a, x => Number.isFinite(x) ? lv.indexOf(x) : null) }; });
      let mi; try { mi = E.gmLib.mice.mice(new E.gmLib.rng.RRNG(S.seed), cols, S.m, S.maxit, S.seed); } catch (e) { return 'mi impute: ' + (e && e.message || e); }
      S.cache = { cols, mi, order };
    }
    const { cols, mi } = S.cache, mk = this.cdRows(P.ifs, P.inr), keep = mk ? S.rows.map(r => !!mk[r]) : null, fits = [], warns = new Set();
    try { for (let i = 0; i < S.m; i++) { const g = E.gmLib.mice.miceFit(cols, mi, i, y, xs, cmd === 'logit' ? 'binomial' : cmd === 'poisson' ? 'poisson' : 'gaussian', keep); (g.warnings || []).forEach(x => warns.add(x)); fits.push(g); } } catch (e) { return 'mi estimate: ' + (e && e.message || e); }
    const names = fits[0].names; if (fits.some(g => g.names.join('|') !== names.join('|'))) return 'mi estimate: the model has different terms in different imputations (a category is empty in some); nothing was printed';
    if (fits.some(g => g.coef.some(v => !Number.isFinite(v)))) return 'mi estimate: a coefficient is not estimable (collinear or perfect prediction); nothing was printed';
    // Rubin's rules, as mice's pool() (dfcom = the first fit's residual df) and Stata's header statistics
    const m = S.m, k = names.length, dfc = fits[0].dfResidual, Q = fits.map(g => g.coef), qb = names.map((_, j) => Q.reduce((t, q) => t + q[j], 0) / m);
    const Ub = names.map((_, a) => names.map((__, b) => fits.reduce((t, g) => t + g.V[a][b], 0) / m)), B = names.map((_, a) => names.map((__, b) => Q.reduce((t, q) => t + (q[a] - qb[a]) * (q[b] - qb[b]), 0) / (m - 1)));
    const lamf = u => (u + 1) / (u + 3), rowsT = names.map((nm, j) => { const ub = Ub[j][j], b = B[j][j], tt = ub + (1 + 1 / m) * b, riv = (1 + 1 / m) * b / ub; let lam = (1 + 1 / m) * b / tt; if (lam < 1e-4) lam = 1e-4;
      const dfo = (m - 1) / lam ** 2, dfb = (dfc + 1) / (dfc + 3) * dfc * (1 - lam), df = dfo * dfb / (dfo + dfb); return { nm, b: qb[j], se: Math.sqrt(tt), df, riv, fmi: 1 - lamf(df) / lamf(dfc) * ub / tt }; });
    const trace = idx => { const Ui = LA.inv(idx.map(a => idx.map(b => Ub[a][b]))), Bs = idx.map(a => idx.map(b => B[a][b])); let t = 0; idx.forEach((_, a) => idx.forEach((__, b) => { t += Bs[a][b] * Ui[b][a]; })); return { t, Ui }; };
    const all = names.map((_, j) => j), ravg = (1 + 1 / m) * trace(all).t / k, sl = all.filter(j => names[j] !== '(Intercept)');
    let Ft = null; if (sl.length) { const { t, Ui } = trace(sl), ks = sl.length, r = (1 + 1 / m) * t / ks, q = sl.map(j => qb[j]); let W = 0; q.forEach((x, a) => q.forEach((z, b) => { W += x * Ui[a][b] * z; })); W /= ks * (1 + r);
      const tt = ks * (m - 1); let v;
      if (tt > 4) { const a = r * tt / (tt - 2), vs = (dfc + 1) / (dfc + 3) * dfc, c0 = 1 / (tt - 4), c1 = vs - 2 * (1 + a), c2 = vs - 4 * (1 + a); v = 4 + 1 / (1 / c2 + c0 * (a * a * c1 / ((1 + a) ** 2 * c2)) + c0 * (8 * a * a * c1 / ((1 + a) * c2 * c2) + 4 * a * a / ((1 + a) * c2)) + c0 * (4 * a * a / (c2 * c1) + 16 * a * a * c1 / c2 ** 3) + c0 * (8 * a * a / (c2 * c2))); }
      else { const vl = (m - 1) * (1 + 1 / r) ** 2, g = r / (1 + r), vo = dfc * (dfc + 1) * (1 - g) / (dfc + 3); v = (ks + 1) * (1 / (1 / vl + 1 / vo)) / 2; }
      Ft = { W, k: ks, v, p: E.pF(W, ks, v) }; }
    // the layout: Stata's header, then the coefficients (factor levels as 2.x, _cons last)
    const R = (x, n) => String(x).padStart(n), G = x => this.stataG(x), dfs = rowsT.map(r => r.df), f2c = x => x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const H = (l, kk, v) => l.padEnd(48) + kk.padEnd(18) + '= ' + R(v, 10), L2 = (a, b) => a + R(b, 29 - a.length), nObs = fits[0].n;
    const lab = nm => { if (nm === '(Intercept)') return '_cons'; if (xs.includes(nm)) return nm; const v = xs.filter(x => find(x).fac && nm.startsWith(x)).sort((p, q) => q.length - p.length)[0]; return v ? nm.slice(v.length) + '.' + v : nm; };
    const crit = df => E.critInv(1 - lvl / 100, df), title = cmd === 'regress' ? 'Linear regression' : cmd === 'logit' ? 'Logistic regression' : 'Poisson regression';
    const head = [H('Multiple-imputation estimates', 'Imputations', String(m)), H(title, 'Number of obs', this.fmtN(nObs)), H('', 'Average RVI', ravg.toFixed(4)), H('', 'Largest FMI', Math.max(...rowsT.map(r => r.fmi)).toFixed(4)), H('', 'Complete DF', this.fmtN(dfc)),
      H(L2('DF adjustment:', 'Small sample'), 'DF:     min', f2c(Math.min(...dfs))), H('', '        avg', f2c(dfs.reduce((t, x) => t + x, 0) / dfs.length)), H('', '        max', f2c(Math.max(...dfs))),
      ...(Ft ? [H(L2('Model F test:', 'Equal FMI'), 'F(' + R(Ft.k, 4) + ',' + R(Ft.v.toFixed(1), 7) + ')', Ft.W.toFixed(2)), H(L2('Within VCE type:', cmd === 'regress' ? 'OLS' : 'OIM'), 'Prob > F', Ft.p.toFixed(4))] : [L2('Within VCE type:', cmd === 'regress' ? 'OLS' : 'OIM')])];
    const ord = [...rowsT.filter(r => r.nm !== '(Intercept)'), ...rowsT.filter(r => r.nm === '(Intercept)')], sep = '-'.repeat(13) + '+' + '-'.repeat(64);
    const tbl = ['-'.repeat(78), R(this.abbr(y, 12), 12) + ' | Coefficient  Std. err.      t    P>|t|' + ('[' + lvl + '% conf. interval]').padStart(25), sep,
      ...ord.map(r => { const t = r.b / r.se, cr = crit(r.df); return R(this.abbr(lab(r.nm), 12), 12) + ' |' + R(G(r.b), 11) + R(G(r.se), 11) + R(t.toFixed(2), 9) + R(E.pT(t, r.df).toFixed(3), 8) + R(G(r.b - cr * r.se), 13) + R(G(r.b + cr * r.se), 12); }), '-'.repeat(78)];
    const notes = [...[...warns].map(x => 'note: ' + x), ...(cmd !== 'regress' ? ['note: complete-data df = n − k (' + dfc + '), as R\'s mice pool() uses for every model; Stata\'s ' + cmd + ' uses large-sample df, so its t, df and p differ slightly'] : [])];
    const fam = cmd === 'logit' ? 'binomial' : cmd === 'poisson' ? 'poisson' : 'gaussian', fac = S.cache.cols.filter(c => c.type === 'fac').map(c => JSON.stringify(c.name)), J = a => 'c(' + a.map(v => JSON.stringify(v)).join(', ') + ')';
    const rr = ['library(mice)', 'd <- ' + (S.ifs ? 'subset(df, ' + this.ckRCond(S.ifs) + ')' : 'df') + '[' + J(S.cache.order) + ']', fac.length ? 'd[c(' + fac.join(', ') + ')] <- lapply(d[c(' + fac.join(', ') + ')], factor)   # categories' : null,
      'imp <- mice(d, m = ' + m + ', maxit = ' + S.maxit + ', seed = ' + S.seed + ', printFlag = FALSE)', 'fit <- with(imp, glm(' + y + ' ~ ' + xs.join(' + ') + ', family = ' + fam + '()' + (P.ifs ? ', subset = ' + this.ckRCond(P.ifs) : '') + '))', 'summary(pool(fit), conf.int = TRUE' + (lvl !== 95 ? ', conf.level = ' + lvl / 100 : '') + ')'].filter(Boolean).join('\n');
    this._ceLast = null;   // predict and test after mi estimate are not available here; the earlier model's are cleared
    this._ckMiEst = { rows: rowsT, ravg, Ft, dfc, n: nObs };
    this.pushLog({ t: 'stata', stata: s, r: rr, tbl: [...notes, ...head, '', ...tbl].join('\n') + '\n', res: 'Multiple imputation · ' + m + ' imputations · ' + title });
    this.cdOk(s);
  }
  // GM26 console tests end
