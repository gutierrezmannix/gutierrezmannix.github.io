  // GM26 console models begin
  // build .152: lincom, tnbreg, tpoisson, roctab, brier and mkspline; build .153: areg, pwcompare, anova with covariates and
  // interactions, and oneway's comparison tables, with the formulas of their entries in Stata's Base
  // Reference Manual (Methods and formulas) and Stata's layout. The Tests ▾ pages planned contrasts, hurdle, classification
  // and natural spline log these commands. Called from ceRun (src/console-post.js).
  czRun(s, w0) {
    if (!this._raw) return false;
    if (/^linco(m)?$/.test(w0)) return this.czLincom(s);
    if (w0 === 'tnbreg' || w0 === 'tpoisson') return this.czTrunc(s, w0);
    if (w0 === 'roctab') return this.czRoctab(s);
    if (w0 === 'brier') return this.czBrier(s);
    if (/^mkspli(ne?)?$/.test(w0)) return this.czMkspline(s);
    if (w0 === 'areg') return this.czAreg(s);
    if (/^mlog(it?)?$/.test(w0)) return this.czMlogit(s);   // build .159: weights, vce(robust), vce(cluster id)
    if (/^pwcomp(a(re?)?)?$/.test(w0)) return this.czPwcompare(s);
    if (/^contr(a(st?)?)?$/.test(w0)) return this.czContrast(s);   // build .156
    if (/^reg(r(e(ss?)?)?)?$/.test(w0) && /^\w+\s*(,\s*(level\([^)]*\)|nohead\w*)\s*)?$/.test(s)) { let e = null; try { e = this.ceE(() => {}); } catch (er) { e = null; } if (e && e.cmd === 'anova') { const OL = this.ceOptList(s.split(',')[1] || ''); return this.ceDone(s, this.ceShow(e, OL).join('\n'), this.crAgain(e, OL), 'regress · N = ' + this.fmtN(e.N)); } }   // build .154: regress alone after anova shows its coefficients
    return false;
  }
  czR(x, n) { return String(x).padStart(n); }

  // ---------- lincom exp [, or irr rrr hr eform level(#)] ----------
  czLincom(s) {
    let msg = ''; const e = this.ceE(m => { msg = m; }); if (!e || !e.b) return this.ceFail(msg || 'last estimates not found');
    const ci = this.cxTopComma(s), OL = this.ceOptList(ci >= 0 ? s.slice(ci + 1) : ''), ex = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '').trim(), R = this.czR;
    if (!ex) return this.ceFail('lincom: type the combination, for example  lincom 2.group - 3.group'); if (/=/.test(ex)) return this.ceFail('lincom: the expression has no = sign (use test for a hypothesis)');
    const bad = OL.find(o => !/^(or|irr|rrr|hr|shr|eform|coef|level|l)$/.test(o.k)); if (bad) return this.ceFail('lincom, ' + bad.k + ' is not available here');
    const L = this.ceLinExpr(e, ex), P = e.b.length, lvO = OL.find(o => /^(level|l)$/.test(o.k)), lvl = lvO ? Number(lvO.v) : +(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2);
    if (!(lvl >= 10 && lvl <= 99.99)) return this.ceFail('level() takes a confidence level between 10 and 99.99');
    let est = L.k, v = 0; for (let a = 0; a < P; a++) { if (!L.g[a]) continue; est += L.g[a] * e.b[a]; for (let c = 0; c < P; c++) if (L.g[c]) v += L.g[a] * L.g[c] * e.V[a][c]; }
    const HD = { or: 'Odds ratio', irr: 'IRR', rrr: 'RRR', hr: 'Haz. ratio', shr: 'SHR', eform: 'exp(b)' }, eo = OL.find(o => HD[o.k]), ef = eo ? HD[eo.k] : e.cmd === 'logistic' && !OL.some(o => o.k === 'coef') ? 'Odds ratio' : '';
    if (ef && L.k) return this.ceFail('additive constant term not allowed with ' + (eo ? eo.k : 'or') + ' option');
    const se = Math.sqrt(Math.max(0, v)), df = e.df_r > 0 ? e.df_r : 0, zc = df ? 't' : 'z', t = est / se, p = df ? this._E.pT(t, df) : this._E.pZ(t), cr = this._E.critInv(1 - lvl / 100, df), G = x => this.stataG(x), X = x => ef ? Math.exp(x) : x;
    const lo = est - cr * se, hi = est + cr * se, line = '-'.repeat(78), out = ['', ' ( 1)  ' + this.ceShowCon(e, L.g, L.k ? -L.k : 0, true), '', line,
      R(this.abbr(e.depvar || (/^st(cox|reg)$/.test(e.cmd) ? '_t' : ''), 12), 12) + ' | ' + (ef ? R(ef, 10) + ' ' : 'Coefficient') + '  Std. err.      ' + zc + '    P>|' + zc + '|' + ('[' + lvl + '% conf. interval]').padStart(25), '-------------+' + '-'.repeat(64)];
    if (!(se > 0)) out.push(R('(1)', 12) + ' |' + R(G(X(est)), 11) + '  (omitted)');
    else out.push(R('(1)', 12) + ' |' + R(G(X(est)), 11) + R(G(ef ? Math.exp(est) * se : se), 11) + R(t.toFixed(2), 9) + R(p.toFixed(3), 8) + R(G(X(lo)), 13) + R(G(X(hi)), 12));
    out.push(line); this._cpR = Object.assign(df ? { df } : {}, { ub: X(hi), lb: X(lo), p, [zc]: t, level: lvl, se: ef ? Math.exp(est) * se : se, estimate: X(est) });
    return this.ceDone(s, out.join('\n'), this.crLincom(e, L, lvl, ef ? { 'Odds ratio': 'OR', 'Haz. ratio': 'HR', 'exp(b)': 'expb' }[ef] || ef : '') || '# in R: marginaleffects::hypotheses(m, "' + this.ceShowCon(e, L.g, L.k ? -L.k : 0) + '") with the names R gives the coefficients', 'lincom · ' + this.fmt(X(est)));
  }

  // ---------- mlogit's results: e(b) with one equation per outcome ----------
  // build .154: the Tests page fits and prints mlogit; for test, lincom, predict, margins and ereturn list the same model is
  // fitted here by Newton's method to full convergence, with Stata's e(b): an equation per outcome named by its label, the
  // base outcome's coefficients 0 and omitted ([R] mlogit, Methods and formulas)
  // the outcome mlogit takes as its base when baseoutcome() is not typed: the most frequent one in the rows used ([R] mlogit); null = unknown
  czMlogitBase(line) { try { const D = this.ceDesign(this.ceSpecOf(line), { cons: true, ycodes: true }), m = new Map(); for (const v of D.y) m.set(v, (m.get(v) || 0) + 1); let b = null; for (const v of [...m.keys()].sort((p, q) => p - q)) if (b === null || m.get(v) > m.get(b)) b = v; return b; } catch (er) { return null; } }
  czMlogitLazy(line) { try { return this.czMlogitFit(line); } catch (er) { return null; } }
  // build .159: sp0 = the command already read, with its weights and vce() (czMlogit): the log likelihood, the gradient and the
  // information with the weights ([R] mlogit, Methods and formulas), and the scores of each row for the robust variance
  czMlogitFit(line, sp0) {
    const sp = sp0 || this.ceSpecOf(line), bo = sp.OL.find(o => o.k === 'b' || o.k.length >= 2 && 'baseoutcome'.startsWith(o.k)), D = this.ceDesign(sp, { rm: true, cons: true, ycodes: true }), w = D.w || null, ylev = [...new Set(D.y)].sort((a, b) => a - b), J = ylev.length, n = D.y.length; if (J < 2 || J > 50) throw new Error(J < 2 ? 'outcome does not vary' : D.dep + ' has ' + J + ' values — too many outcomes for mlogit');
    const yi = D.y.map(v => ylev.indexOf(v)), cnt = new Array(J).fill(0), cn1 = new Array(J).fill(0); yi.forEach((j, i) => { cnt[j] += w ? w[i] : 1; cn1[j]++; }); const sw = cnt.reduce((a, b) => a + b, 0), most = c => c.indexOf(Math.max(...c)), base = bo ? ylev.indexOf(Number(String(bo.v).replace(/^#/, ''))) : most(cnt); if (base < 0) throw new Error('baseoutcome() not found');
    const k = D.est.length, K = D.cols.length, eqs = ylev.map((_, j) => j).filter(j => j !== base), M = eqs.length * k, at = new Array(J).fill(-1); eqs.forEach((j, q) => { at[j] = q * k; });
    // predictors that nearly repeat one another (a year and its square): fitted in orthogonal columns, one block to an equation, and brought back
    const O = sp0 && k ? this.xtOrth(D.X) : { on: false }, X = O.on ? O.X : D.X, blk = (f, v) => { const o = new Float64Array(M); eqs.forEach((_, q) => { o.set(f(v.slice(q * k, (q + 1) * k)), q * k); }); return o; };
    const pr = (x, th, eta, p) => { let mx = 0; for (const j of eqs) { let t = 0; for (let a = 0; a < k; a++) t += x[a] * th[at[j] + a]; eta[j] = t; if (t > mx) mx = t; } eta[base] = 0; let s = 0; for (let j = 0; j < J; j++) { p[j] = Math.exp(eta[j] - mx); s += p[j]; } for (let j = 0; j < J; j++) p[j] /= s; return mx + Math.log(s); };
    const f = (th, wantH) => { let ll = 0; const g = new Float64Array(M), H = wantH ? Array.from({ length: M }, () => new Float64Array(M)) : null, eta = new Float64Array(J), p = new Float64Array(J);
      for (let i = 0; i < n; i++) { const x = X[i], wi = w ? w[i] : 1, ls = pr(x, th, eta, p); ll += wi * (eta[yi[i]] - ls);
        for (const j of eqs) { const r = wi * ((yi[i] === j ? 1 : 0) - p[j]); for (let a = 0; a < k; a++) g[at[j] + a] += r * x[a]; if (H) for (const l of eqs) { if (l > j) continue; const v = -wi * p[j] * ((l === j ? 1 : 0) - p[l]); for (let a = 0; a < k; a++) { const u = v * x[a], row = H[at[j] + a]; if (u) for (let b = 0; b < k; b++) row[at[l] + b] += u * x[b]; } } } }
      if (H) for (let a = 0; a < M; a++) for (let b = 0; b < a; b++) H[b][a] = H[a][b]; return { ll, g, H }; };
    let th0 = new Float64Array(M); const ic = D.est.findIndex(j => !D.cols[j].parts.length); if (ic >= 0) eqs.forEach(j => { th0[at[j] + ic] = Math.log(cnt[j] / cnt[base]); }); if (O.on) th0 = blk(O.to, th0);
    const fit = this.ceNewton(f, th0, 100); if (!fit.conv) throw new Error('convergence not achieved'); const info = fit.H.map(r => Array.from(r, v => -v));
    if (sp0 && k === 1 && ic === 0) eqs.forEach(j => { fit.th[at[j]] = Math.log(cnt[j] / cnt[base]); });   // the constants alone: the log of the ratio of the counts
    let vc = null, Vk = null; if (sp0) { const eta = new Float64Array(J), p = new Float64Array(J), N0 = w && sp.wt === 'fw' ? sw : n, scores = X.map((x, i) => { const u = new Float64Array(M), wi = w ? w[i] : 1; pr(x, fit.th, eta, p); for (const j of eqs) { const r = wi * ((yi[i] === j ? 1 : 0) - p[j]); for (let a = 0; a < k; a++) u[at[j] + a] = r * x[a]; } return u; });
      vc = this.ceVce({ info, scores, sp, D, kind: 'oim', n: N0, robFactor: N0 / (N0 - 1), clFactor: G => G / (G - 1) }); }
    const iv = vc ? { inv: vc.V, rank: vc.rank } : this.ceInvsym(info, 1e-14); Vk = iv.inv; let th = fit.th; if (O.on) { th = blk(O.back, th); const T = Vk.map(r => blk(O.back, Float64Array.from(r))); Vk = Array.from({ length: M }, () => new Float64Array(M)); for (let c = 0; c < M; c++) { const u = blk(O.back, Float64Array.from(T, r => r[c])); for (let a = 0; a < M; a++) Vk[a][c] = u[a]; } }
    const cols = [], b = new Float64Array(J * K), V = Array.from({ length: J * K }, () => new Float64Array(J * K)), map = new Array(M), num = !(this._raw.vlabs && this._raw.vlabs[D.dep]), eqn = ylev.map(v => (num ? String(v) : String(this.ceLevLab(D.dep, v))).replace(/\s+/g, '_').slice(0, 32)); eqn.forEach((t, j) => { if (eqn.indexOf(t) < j) eqn[j] = '_eq_' + (j + 1); });   // build .161: a label used twice names the first equation only, _eq_3
    ylev.forEach((v, j) => D.cols.forEach((c, q) => cols.push({ ...c, name: c.name, eq: eqn[j], eqk: j, omit: j === base ? c.omit || 'o' : c.omit, ...(j === base && c.omit !== 'b' ? { show: c.name.split('#').map(z => /^\d+b?\./.test(z) ? z.replace(/^(\d+)\./, '$1o.') : /^c\./.test(z) ? 'co' + z.slice(1) : /^c?o\./.test(z) ? z : 'o.' + z).join('#') } : {}) })));
    for (const j of eqs) D.est.forEach((q, a) => { map[at[j] + a] = j * K + q; }); map.forEach((r, a) => { b[r] = th[a]; map.forEach((c, d) => { V[r][c] = Vk[a][d]; }); });
    const ll0 = sp0 && k === 1 && ic === 0 ? fit.ll : cnt.reduce((t, c) => t + (c > 0 ? c * Math.log(c / sw) : 0), 0), lv = sp.OL.find(o => o.k === 'level' || o.k === 'l');
    const nm = this.crTerms(D.cols, false).names; cols.forEach((c, q) => { c.rn = c.eqk === base ? '' : (J > 2 ? ylev[c.eqk] + ':' : '') + (nm[q % K] || ''); });   // build .158: the names in vcov(m) of R's multinom
    const far = this.crFarV(D.cols.filter(k => !k.omit && k.parts && k.parts.length === 1 && !k.parts[0].f).map(k => k.parts[0].v));   // the page's R code keeps its own V then
    const e = { rcode: 'm <- nnet::multinom(' + (far ? '\nV <- ' : ''), cmd: 'mlogit', title: 'Multinomial logistic regression', depvar: D.dep, cols, b, V, N: w && sp.wt === 'fw' ? sw : n, df_r: 0, ll: fit.ll, it: fit.it, ll0, rank: iv.rank, family: 'mlogit', link: 'logit', J, K, ylev, base, eqn, ref: eqs[0] * K, sample: D.sample, w: w ? D.wfull : null, wtype: w ? { fw: 'fweight', pw: 'pweight' }[sp.wt] || 'iweight' : '', vce: vc ? vc.vce : 'oim', vcetype: vc && /^(robust|cluster)$/.test(vc.vce) ? 'Robust' : vc && vc.vce === 'opg' ? 'OPG' : '', G: vc ? vc.G : null, clv: vc ? vc.clv : null, level: lv ? Number(lv.v) : 95, notes: D.notes, head: [], chi2: 2 * (fit.ll - ll0), chi2df: iv.rank - (ic >= 0 ? J - 1 : 0) };
    if (sp0) Object.assign(e, { D, far, base1: !bo && w && sp.wt !== 'fw' && most(cn1) !== base ? most(cn1) : -1 }); return e;
  }
  // build .159: mlogit with weights, vce(robust), vce(cluster id), vce(opg), svy:, or without predictors: fitted here and printed as the
  // page's mlogit is; the plain model stays with the Tests page's method (false = not mine)
  czMlogit(s, spS) {
    const ci = this.cxTopComma(s), OL0 = this.ceOptList(ci >= 0 ? s.slice(ci + 1) : ''), body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '').trim(), ab = (o, full, m) => o.k.length >= m && full.startsWith(o.k);
    if (!body && !spS) { const e = this._ceLast && this._ceLast.kind === 'ce' ? this._ceE : null; if (!e || e.cmd !== 'mlogit' || !e.b) return false;
      const bad = OL0.find(o => !/^(rrr|level|l|nolog|nohead|noheader)$/.test(o.k)); if (bad) return this.ceFail('replaying mlogit takes only display options (rrr, level()); option ' + bad.k + ' needs the variables again');
      const O2 = OL0.slice(); if (e.eform && !O2.some(o => o.k === 'rrr')) O2.push({ k: 'coef', v: true }); return this.ceDone(s, this.ceShow(e, O2).join('\n'), this.crAgain(e, O2), e.title); }
    try {
      const sp = spS || this.ceSpecOf(s), mine = spS || sp.wt || sp.toks.length === 1 || sp.OL.some(o => /^(vce|robust|r|rob|robu|robus|cluster|cl|clu|clus|clust|cluste)$/.test(o.k)); if (!mine || !sp.toks.length) return false;
      this.ceNoText(sp.toks[0], 'mlogit'); this.ceFvCheck(sp.toks.slice(1), sp.ifs); if (sp.wt === 'aw') throw new Error('aweights not allowed\n(mlogit takes [fw=], [iw=] and [pw=], as in Stata)');
      const no = sp.OL.find(o => ab(o, 'noconstant', 5) || ab(o, 'constraints', 5) || o.k === 'const' || o.k === 'collinear'); if (no) throw new Error('mlogit, ' + no.k + (no.v === true ? '' : '()') + ' is not available here. The model was not run.');
      this.ceCheckOpts(sp, 'mlogit', [/^noh(e|$)/, 'nolog', 'nolo', 'log', 'level', 'l', 'vce', 'robust', 'r', 'cluster', 'cl', 'iterate', 'difficult', 'rrr', 'b', /^ba(s(e(o(u(t(c(o(me?)?)?)?)?)?)?)?)?$/]);
      const lvl = this.ceLevelOf(sp), bo = sp.OL.find(o => o.k === 'b' || ab(o, 'baseoutcome', 2)), cl = this.ceOptGet(sp.OL, 'cluster', 2), vm = String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim().match(/^cl\w*\s+(.+)$/i); if (bo && (bo.v === true || !Number.isFinite(Number(String(bo.v).trim() || 'x')))) throw new Error('baseoutcome() takes the outcome\'s numeric value, e.g. base(2)');
      if ((vm ? vm[1] : cl && cl !== true ? String(cl) : '').trim().split(/\s+/).length > 1) throw new Error('mlogit takes one cluster variable:  vce(cluster id)');
      this._ceSp = sp; const e = this.czMlogitFit(s, sp), D = e.D, plain = !/^(robust|cluster|linearized)$/.test(e.vce); e.level = lvl; delete e.D;
      if (!D.est.some(j => D.cols[j].parts.length)) { e.chi2 = 0; e.chi2df = 0; }
      if (!plain) { const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; } if (sp.OL.some(o => o.k === 'rrr')) e.eform = 'RRR';
      if (sp.svy) this.ceSvyFinish(e, sp); else e.head = this.ceMLHead(e, e.title);
      if (e.base1 >= 0) e.foot = [...(e.foot || []), '(calculator note: the base is the outcome with the largest sum of weights;', ' the one with the most rows is ' + e.eqn[e.base1] + ':  baseoutcome(' + e.ylev[e.base1] + '))'];
      let rc = ''; try { rc = this.crMlogitW(e, D, sp); } catch (er) { rc = ''; }
      this._ceE = e; this._ceLast = { kind: 'ce', cmd: 'mlogit' }; this._cpMlLast = null; e.rcode = rc || '# in R: nnet::multinom()'; e.cmdline = s; if (e.w && sp.wv) e.wname = sp.wv;
      const nh = sp.OL.filter(o => /^noh(e|$)/.test(o.k)); return this.ceDone(s, this.ceShow(e, nh.length ? nh : null).join('\n'), e.rcode, e.title + ' · N = ' + this.fmtN(e.N));
    } catch (er) { return this.ceFail(String(er && er.message || er)); }
  }
  // the table: a part for each outcome in the order of their codes, the base outcome with one line
  czMlTable(e, opt) {
    const sub = j => ({ ...e, family: '', eqs: null, src: '', cols: e.cols.slice(j * e.K, (j + 1) * e.K).map(c => ({ ...c, eq: undefined })), b: e.b.slice(j * e.K, (j + 1) * e.K), V: Array.from({ length: e.K }, (_, a) => e.V[j * e.K + a].slice(j * e.K, (j + 1) * e.K)) }), eqs = e.ylev.map((_, j) => j).filter(j => j !== e.base), isS = l => /^-+\+-+$/.test(l);
    let T = eqs.map(j => this.ceCoefTable(sub(j), { ...opt, after: null })); const w = Math.max(...T.map(t => t[0].length)); if (T.some(t => t[0].length !== w)) T = eqs.map(j => this.ceCoefTable(sub(j), { ...opt, after: null, minW: w - 66 }));
    const W = w - 66, a0 = T[0].findIndex(isS), out = T[0].slice(0, a0), sep = T[0][a0], lab = j => String(e.eqn && /^_eq_\d+$/.test(e.eqn[j]) ? e.eqn[j] : e.ylabs ? e.ylabs[j] : this.ceLevLab(e.depvar, e.ylev[j])).slice(0, W).padEnd(W) + ' |';
    e.ylev.forEach((_, j) => { out.push(sep); if (j === e.base) { out.push(lab(j) + '  (base outcome)'); return; } const t = T[eqs.indexOf(j)]; out.push(lab(j), ...t.slice(t.findIndex(isS) + 1, -1)); }); out.push('-'.repeat(w)); return out;
  }
  // ereturn list after qreg, nbreg and mlogit: the numbers in the order they are stored, then the names Stata keeps ([R] qreg,
  // nbreg and mlogit, Stored results, and the Stata 19 logs)
  czEret(r) {
    let e = null; try { e = this.ceE(() => {}); } catch (er) { e = null; } if (!e || !/^(qreg|mlogit|nbreg)$/.test(e.cmd)) return r;
    const o = {}, L = this._ceLast || {}, line = e.cmdline || L.line || r.cmdline, K = e.cols.length; (e.cmd === 'mlogit' ? Object.keys(this.cqEres()) : Object.keys(r)).forEach(k => { if (typeof r[k] === 'number') o[k] = r[k]; });
    if (e.cmd === 'nbreg') { const rob = e.vcetype === 'Robust', v = { rank: e.rank, N: e.N, k: K, k_eq: 2, k_dv: 1, converged: 1, rc: 0, ...(e.G && e.G.length ? { N_clust: e.G[0] } : {}), ll: e.ll, k_eq_model: 1, ll_0: e.ll0, rank0: 2, df_m: e.chi2df, chi2: e.chi2, p: this._E.pChi2(e.chi2, e.chi2df), ll_c: e.ll_c, chi2_c: Number.isFinite(e.ll_c) ? Math.max(0, 2 * (e.ll - e.ll_c)) : NaN, alpha: e.alpha, k_aux: 1, r2_p: 1 - e.ll / e.ll0 }, wm = String(line || '').match(/\[\s*(\w)\w*\s*=\s*([^\]]+)\]/);
      Object.keys(o).forEach(k => delete o[k]); Object.keys(v).forEach(k => { if (Number.isFinite(v[k])) o[k] = v[k]; });
      return Object.assign(o, { ...(line ? { cmdline: line } : {}), cmd: 'nbreg', predict: 'nbreg_p', dispers: 'mean', ...(rob ? {} : { chi2_ct: 'LR' }), chi2type: rob || e.nocons ? 'Wald' : 'LR', deriv_useminbound: 'off', opt: 'moptimize', ...(e.wtype ? { wtype: e.wtype, ...(wm ? { wexp: '= ' + wm[2].trim() } : {}) } : {}), vce: e.vce, title: e.title, user: 'nbreg_lf', ml_method: 'e2', technique: 'nr', which: 'max', ...(rob ? { vcetype: 'Robust' } : {}), ...(e.clv && e.clv.length ? { clustvar: e.clv.join(' ') } : {}), depvar: e.depvar, properties: 'b V' }, { b: { rows: 1, cols: K }, V: { rows: K, cols: K }, ilog: { rows: 1, cols: 20 }, gradient: { rows: 1, cols: K } }, rob ? { V_modelbased: { rows: K, cols: K } } : {}); }
    if (e.cmd === 'qreg') Object.assign(o, { cmd: 'qreg', ...(line ? { cmdline: line } : {}), predict: 'qreg_p', properties: 'b V', marginsnotok: 'stdp stddp residuals', vce: e.vce, ...(e.vce === 'robust' ? { vcetype: 'Robust' } : {}), denmethod: 'fitted', bwmethod: 'hsheather', depvar: e.depvar });
    else { const rob = e.vcetype === 'Robust', wm = String(line || '').match(/\[\s*(\w)\w*\s*=\s*([^\]]+)\]/); Object.assign(o, { ...(line ? { cmdline: line } : {}), cmd: 'mlogit', predict: 'mlogit_p', marginsnotok: 'stdp stddp SCores', marginsdefault: e.ylev.map(v => 'predict(pr outcome(' + v + '))').join(' '), eqnames: e.eqn.join(' '), chi2type: rob ? 'Wald' : 'LR', title: e.title, deriv_useminbound: 'off', opt: 'moptimize', user: 'mopt__mlogit_e2()', ml_method: 'e2', technique: 'nr', which: 'max', ...(e.wtype ? { wtype: e.wtype, ...(wm ? { wexp: '= ' + wm[2].trim() } : {}) } : {}), vce: e.vce, ...(e.vcetype ? { vcetype: e.vcetype } : {}), ...(e.clv && e.clv.length ? { clustvar: e.clv.join(' ') } : {}), depvar: e.depvar, properties: 'b V' }); }
    return Object.assign(o, { b: { rows: 1, cols: K }, V: { rows: K, cols: K } }, e.cmd === 'mlogit' ? { gradient: { rows: 1, cols: K }, ...(e.vcetype === 'Robust' ? { V_modelbased: { rows: K, cols: K } } : {}), out: { rows: 1, cols: e.J }, ilog: { rows: 1, cols: 20 } } : {});
  }
  // the outcomes' probabilities at a row x of one equation, and x'b of each equation
  czMlP(e, x) { const eta = new Float64Array(e.J); let mx = -Infinity; for (let j = 0; j < e.J; j++) { let t = 0; for (let a = 0; a < e.K; a++) if (x[a]) t += x[a] * e.b[j * e.K + a]; eta[j] = t; if (t > mx) mx = t; } const p = eta.map(t => Math.exp(t - mx)), s = p.reduce((a, b) => a + b, 0); return { p: p.map(v => v / s), eta }; }
  // the outcome named in [eq] or outcome(): its label, its value or #k; -1 when there is none
  czMlEq(e, t) { t = String(t).trim(); const m = t.match(/^#(\d+)$/); if (m) return Number(m[1]) <= e.J ? Number(m[1]) - 1 : -1; let j = e.eqn.indexOf(t.replace(/\s+/g, '_')); if (j < 0) j = e.ylev.findIndex(v => String(v) === t || String(this.ceLevLab(e.depvar, v)) === t); return j; }
  // the constraints of  test varlist | [eq] | [eq]: varlist | [eq1=eq2] | [eq1=eq2]: varlist  after mlogit ([R] mlogit
  // postestimation, example 5): a varlist alone is tested in every equation, [eq] alone tests all its coefficients but the constant
  czMlTest(e, body) {
    const P = e.cols.length, K = e.K, m = body.match(/^\[([^\]]+)\]\s*(?::\s*([\s\S]+))?$/), cons = []; if (!m && /[\[\]=()]/.test(body)) return null;
    const con = (a, c) => { const g = new Float64Array(P); g[a] = 1; if (c >= 0) g[c] = -1; cons.push({ g, r: 0 }); };
    const find = t => { const w = this.ceCanon(t), q = e.cols.slice(0, K).findIndex(c => c.parts.length ? this.ceCanon(c.name) === w : /^_cons$/.test(t)); if (q < 0) throw new Error(t + ' not found'); return q; };
    const list = m && !m[2] ? e.cols.slice(0, K).map((c, q) => q).filter(q => e.cols[q].parts.length) : (m ? m[2] : body).trim().split(/\s+/).map(find);
    if (!m) { for (const q of list) for (let j = 0; j < e.J; j++) con(j * K + q, -1); return cons; }
    const eq = m[1].split('=').map(t => { const j = this.czMlEq(e, t); if (j < 0) throw new Error('equation [' + t.trim() + '] not found'); return j; });
    if (eq.length === 1) list.forEach(q => con(eq[0] * K + q, -1)); else for (let a = 1; a < eq.length; a++) list.forEach(q => con(eq[0] * K + q, eq[a] * K + q)); return cons;
  }

  // ---------- tnbreg / tpoisson depvar indepvars [, ll(#) exposure() offset() vce() irr] ----------
  // the count model of the values above a truncation point: ln f(y) - ln Pr(Y > ll), by maximum likelihood
  czTrunc(s, cmd) {
    const nb = cmd === 'tnbreg', sp = this.ceSpecOf(s); this._ceSp = sp;
    this.ceCheckOpts(sp, cmd, ['nolog', 'nolo', 'log', 'level', 'l', 'll', 'vce', 'robust', 'r', 'cluster', 'cl', /^exp/, /^off/, 'irr', /^nocon/, /^nolr/, 'iterate', 'difficult', ...(nb ? [/^disp/] : [])]);
    const dsp = this.ceOptGet(sp.OL, 'dispersion', 4); if (dsp !== undefined && !/^m(e(a(n)?)?)?$/i.test(String(dsp).trim())) throw new Error('dispersion(constant) is not available here — tnbreg fits dispersion(mean)');
    if (sp.wt === 'aw') throw new Error('aweights are not allowed with ' + cmd);
    const llo = this.ceOptGet(sp.OL, 'll', 2), llt = llo === undefined || llo === true ? '0' : String(llo).trim(), llv = /^[A-Za-z_]\w*$/.test(llt) ? this.cxVarFind(llt) : null, llA = llv ? this.ceNumA(llv) : null, T0 = llv ? llv : Number(llt);
    if (/^[A-Za-z_]/.test(llt) && !llv) throw new Error('variable ' + llt + ' not found'); if (!llv && !(Number.isInteger(T0) && T0 >= 0 && T0 <= 1000)) throw new Error('ll() takes a whole number of 0 or more, or a variable that holds one');
    const lvl = this.ceLevelOf(sp), off = this.ceOffsetOf(sp), nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined;
    const D = this.ceDesign(sp, { rm: true, cons: !nocons, extra: [...(off ? [off.a] : []), ...(llA ? [llA] : [])] }), offR = off ? Float64Array.from(D.rows, i => off.a[i]) : null;
    if (D.y.some(v => v < 0 || v !== Math.round(v))) throw new Error(D.dep + ' must be a nonnegative count');
    const LL = D.rows.map(i => llA ? llA[i] : T0); if (LL.some(v => !(Number.isInteger(v) && v >= 0 && v <= 1000))) throw new Error('ll(' + T0 + ') must hold whole numbers of 0 or more');
    if (D.y.some((v, i) => v <= LL[i])) { const mn = Math.min(...D.y); throw new Error(llv ? D.dep + ' has values at or below the truncation point ll(' + T0 + ') — keep the rows above it with  if ' + D.dep + ' > ' + T0 : 'truncation value specified in ll() must be less than ' + mn + ', the smallest value in ' + D.dep + ' — keep the rows above it with  if ' + D.dep + ' > ' + T0); }   // Stata's message
    // one observation: ln f(y) - ln Pr(Y > ll), with its first and second derivatives in eta = x'b and (tnbreg) ln alpha.
    // The gamma functions are written as sums over the count, exact and stable when alpha is close to 0
    const lg = x => this.ceLgam(x), dg = x => this.ceDigam(x), tg = x => this.ceTrigam(x);
    const one1 = (y, eta, mu, m) => { if (m === null) return [y * eta - mu - lg(y + 1), y - mu, 0, -mu, 0, 0];
      const mp = m + mu, L1 = Math.log1p(mu / m); let a = 0, b = 0, c = 0; if (y <= 400) for (let q = 0; q < y; q++) { a += Math.log((m + q) / mp); b += 1 / (m + q); c -= 1 / ((m + q) * (m + q)); } else { a = lg(y + m) - lg(m) - y * Math.log(mp); b = dg(y + m) - dg(m); c = tg(y + m) - tg(m); }
      const lm = b - L1 + (mu - y) / mp, lmm = c + mu / (m * mp) - (mu - y) / (mp * mp);
      return [a - lg(y + 1) + y * eta - m * L1, m * (y - mu) / mp, -m * lm, -mu * m * (m + y) / (mp * mp), -m * (y - mu) * mu / (mp * mp), m * lm + m * m * lmm]; };
    const obs = (y, eta, m, t) => { const mu = Math.exp(eta), o = one1(y, eta, mu, m); let S = 0, e1 = 0, a1 = 0, ee = 0, ea = 0, aa = 0, q = 1;
      for (let j = 0; j <= t; j++) { const z = one1(j, eta, mu, m), f = Math.exp(z[0]); S += f; if (t === 0) q = -Math.expm1(z[0]); e1 += f * z[1]; a1 += f * z[2]; ee += f * (z[1] * z[1] + z[3]); ea += f * (z[1] * z[2] + z[4]); aa += f * (z[2] * z[2] + z[5]); }
      if (t > 0) q = 1 - S; e1 /= q; a1 /= q; return { ll: o[0] - Math.log(q), e: o[1] + e1, l: o[2] + a1, ee: o[3] + ee / q + e1 * e1, ea: o[4] + ea / q + e1 * a1, aa: o[5] + aa / q + a1 * a1 }; };
    const mk = (X, k, disp) => th => { let ll = 0; const P = k + (disp ? 1 : 0), g = new Float64Array(P), H = Array.from({ length: P }, () => new Float64Array(P)), m = disp ? Math.exp(-th[k]) : null;
      for (let i = 0; i < X.length; i++) { const x = X[i], w = D.w ? D.w[i] : 1; let eta = offR ? offR[i] : 0; for (let j = 0; j < k; j++) eta += x[j] * th[j]; const o = obs(D.y[i], eta, m, LL[i]); ll += w * o.ll;
        for (let j = 0; j < k; j++) { g[j] += w * o.e * x[j]; const c = w * o.ee * x[j]; for (let l = 0; l <= j; l++) H[j][l] += c * x[l]; if (disp) H[k][j] += w * o.ea * x[j]; } if (disp) { g[k] += w * o.l; H[k][k] += w * o.aa; } }
      for (let j = 0; j < P; j++) for (let l = 0; l < j; l++) H[l][j] = H[j][l]; return { ll, g, H }; };
    const k = D.est.length, one = D.X.map(() => Float64Array.of(1)), D0 = { X: one, y: D.y, w: D.w };
    const fitP = this.ceNewton(mk(D.X, k, false), this.ceGlmFit(D, 'poisson', 'log', null, null, offR, 0).b, 300), b00 = nocons ? null : Float64Array.from(this.ceGlmFit(D0, 'poisson', 'log', null, null, offR, 0).b), fitP0 = nocons ? null : nb ? this.ceNewton(mk(one, 1, false), b00, 300) : mk(one, 1, false)(b00);   // Stata's tpoisson takes e(ll_0) at the ordinary Poisson mean (both examples of its manual entry)
    // the dispersion starts from several values: the likelihood can be flat far from the maximum
    const best = (X, kk, b0) => { let r = null; for (const a of [0, -1, 1, -3]) { let q = null; try { q = this.ceNewton(mk(X, kk, true), [...b0, a], 300, th => th[kk] < -20); } catch (e) { continue; } if (q && q.conv && Number.isFinite(q.ll) && (!r || q.ll > r.ll + 1e-9)) r = q; } return r; };
    const fit = nb ? best(D.X, k, fitP.th) : fitP, fit0 = nocons ? null : nb ? best(one, 1, fitP0.th) : fitP0; if (!fit || !fit.conv) throw new Error('convergence not achieved');
    const zero = nb && fit.th[k] < -20; if (zero) this.ceAlpha0(fit.H);
    const N = D.w && sp.wt === 'fw' ? D.w.reduce((t, v) => t + v, 0) : D.y.length, mA = nb ? Math.exp(-fit.th[k]) : null;
    const scores = D.X.map((x, i) => { let eta = offR ? offR[i] : 0; for (let j = 0; j < k; j++) eta += x[j] * fit.th[j]; const o = obs(D.y[i], eta, mA, LL[i]), w = D.w ? D.w[i] : 1, z = new Float64Array(k + (nb ? 1 : 0)); for (let j = 0; j < k; j++) z[j] = w * o.e * x[j]; if (nb && !zero) z[k] = w * o.l; return z; });
    const vc = this.ceVce({ info: fit.H.map(r => Array.from(r, v => -v)), hq: (X, O) => { const h = mk(X, k, nb)(O.to(fit.th)).H; if (zero) this.ceAlpha0(h); return h.map(r => Array.from(r, v => -v)); }, scores, sp, D, kind: 'oim', n: N, robFactor: N / (N - 1), clFactor: Gs => Gs / (Gs - 1) }), rob = vc.vce === 'robust' || vc.vce === 'cluster';
    const M = this.ceMakeE(D, fit.th, vc.V, nb ? [{ name: '/lnalpha', parts: null, eq: 'lnalpha', omit: '' }] : null);
    const e = { cmd, title: nb ? 'Truncated negative binomial regression' : 'Truncated Poisson regression', depvar: D.dep, ...M, N, df_r: 0, ll: fit.ll, ll0: fit0 ? fit0.ll : NaN, rank: k + (nb && !zero ? 1 : 0), family: 'truncated', link: 'log', sample: D.sample, w: D.w ? D.wfull : null, wtype: sp.wt === 'fw' ? 'fweight' : sp.wt === 'pw' ? 'pweight' : sp.wt ? 'iweight' : '', vce: vc.vce, vcetype: rob ? 'Robust' : '', G: vc.G, clv: vc.clv, offset: off ? off.a : null, offName: off ? off.name : '', offKind: off ? off.kind : '', level: lvl, notes: D.notes };
    e.trunc = T0; e.condMean = (mu, i, la) => { const m1 = la === undefined ? mA : Math.exp(-la); const t = llA ? llA[i] : T0; if (!(t >= 0)) return NaN; let S = 0, M1 = 0; for (let j = 0; j <= t; j++) { const f = Math.exp(one1(j, Math.log(mu), mu, m1)[0]); S += f; M1 += j * f; } return (mu - M1) / (t === 0 ? -Math.expm1(one1(0, Math.log(mu), mu, m1)[0]) : 1 - S); };
    if (nb) e.alpha = 1 / mA; e.eform = this.ceOptGet(sp.OL, 'irr', 3) !== undefined ? 'IRR' : '';
    e.nocons = nocons; if (rob || nocons) { const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; } else { e.chi2 = 2 * (e.ll - e.ll0); e.chi2df = k - 1; }
    const R = this.czR, G = v => this.stataG(v), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', cs = (rob || nocons ? 'Wald' : 'LR') + ' chi2(' + e.chi2df + ')', pr = this._E.pChi2(e.chi2, e.chi2df), pl = (rob ? 'Log pseudolikelihood = ' : 'Log likelihood = ') + Number(e.ll.toPrecision(8)), r2 = f4(e.ll0 < 0 ? 1 - e.ll / e.ll0 : NaN);
    if (nb) { const H = (l, a, v) => l.padEnd(56) + a.padEnd(14) + '= ' + R(v, 6); e.head = [H(e.title, 'Number of obs', this.fmtN(N)), H(llv ? 'Truncation points: ' + llv : 'Truncation point = ' + T0, cs, e.chi2.toFixed(2)), H('Dispersion: mean', 'Prob > chi2', f4(pr)), nocons ? pl : H(pl, 'Pseudo R2', r2), '']; }   // build .153: no pseudo-R2 without a constant
    // build .154: the header as in the Stata 19 log: the limits 6 columns further in with robust errors; without a constant the block starts a line lower
    else { const H = (l, a, v) => l.padEnd(48) + a.padEnd(18) + '=' + R(v, 11), g = ' '.repeat(rob ? 6 : 0), L1 = 'Limits:  ' + g + 'lower = ' + R(T0, 10), L2 = '         ' + g + 'upper = ' + R('+inf', 10), pl0 = (rob ? 'Log pseudolikelihood = ' : 'Log likelihood = ') + R(Number(e.ll.toPrecision(8)), 10);
      e.head = nocons ? [e.title, H(L1, 'Number of obs', this.fmtN(N)), H(L2, cs, e.chi2.toFixed(2)), H(pl0, 'Prob > chi2', f4(pr)), ''] : [H(e.title, 'Number of obs', this.fmtN(N)), H(L1, cs, e.chi2.toFixed(2)), H(L2, 'Prob > chi2', f4(pr)), H(pl0, 'Pseudo R2', r2), '']; }
    if (e.vce === 'cluster' && e.G) e.clv.forEach((v, j) => e.head.push(('(Std. err. adjusted for ' + this.fmtN(e.G[j]) + ' clusters in ' + v + ')').padStart(78)));
    if (nb) { const ja = e.cols.length - 1, la = e.b[ja], sla = Math.sqrt(e.V[ja][ja]), cr = this._E.critInv(1 - lvl / 100, 0);
      e.after = this.ceAlphaRow(la, sla, cr);
      if (!rob && this.ceOptGet(sp.OL, 'nolrtest', 4) === undefined) { const lr = Math.max(0, 2 * (fit.ll - fitP.ll)), pv = lr > 0 ? this._E.pChi2(lr, 1) / 2 : 1; e.foot = [this.ceLrAlpha(lr, pv, la)]; } }
    return this.ceFinish(s, e, 'm <- glm(' + D.dep + ' ~ ' + (nocons ? '0 + ' : '') + this.ceRhs(D) + (off ? ' + offset(' + (off.kind === 'exposure' ? 'log(' + off.v + ')' : off.v) + ')' : '') + ', family = poisson, data = df)\nsummary(m)');
  }

  // the two variables of roctab and brier: a 0/1 outcome and a number, on the rows with both
  czTwo(s, cmd) {
    const ci = this.cxTopComma(s), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), b0 = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, ''), wm = b0.match(/\[\s*([a-z]*)\s*=\s*([^\]]+?)\s*\]/i), inm = this.ceInMask(b0), body = (wm ? b0.replace(wm[0], ' ') : b0).replace(inm ? inm.text : '\u0000', ' ').trim(), im = body.match(/^([\s\S]*?)(?:\s+if\s+([\s\S]+))?$/i), T = im[1].trim().split(/\s+/).filter(Boolean);
    // build .154: roctab counts frequency weights (each row as often as its weight); brier takes none, as in Stata; in #/#
    if (/\[/.test(body)) throw new Error('weight not understood; roctab takes [fweight=n]'); if (wm && cmd !== 'roctab') throw new Error('weights not allowed'); if (wm && !/^(f(w(e(i(g(h(ts?)?)?)?)?)?)?|freq\w*)?$/i.test(wm[1])) throw new Error(wm[1] + ' not allowed with roctab; it takes frequency weights: [fweight=n]');
    const fw = wm ? this.cxVarFind(wm[2]) : null, fa = wm ? fw && this.ceNumA(fw) : null; if (wm && !fw) throw new Error('variable ' + wm[2] + ' not found'); if (T.length !== 2) throw new Error(cmd + ' takes two variables: the 0/1 outcome and ' + (cmd === 'brier' ? 'the forecast probability' : 'the rating or probability'));
    const V = T.map(v => { const r = this.cxVarFind(v); if (!r) throw new Error('variable ' + v + ' not found'); return r; }); let conds = []; if (im[2]) { const r = this.stataConds(im[2]); if (r.err) throw new Error(r.err); conds = r.conds; }
    const mk = this.cxMaskFor(conds), A = V.map(v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is not numeric'); return a; }), y = [], x = [];
    for (let i = 0; i < this._raw.n; i++) if ((!inm || inm.mk[i]) && Number.isFinite(A[0][i]) && Number.isFinite(A[1][i])) { const k = fa ? fa[i] : 1; if (!(k > 0)) continue; if (k !== Math.round(k)) throw new Error('may not use noninteger frequency weights'); if (y.length + k > 2e6) throw new Error('the frequency weights add up to more than 2,000,000 observations — too many here'); for (let q = 0; q < k; q++) { y.push(A[0][i]); x.push(A[1][i]); } }
    if (!y.length) throw new Error('no observations'); const lv = [...new Set(y)].sort((a, b) => a - b); if (lv.length !== 2 || lv[0] !== 0 || lv[1] !== 1) throw new Error(cmd === 'brier' ? V[0] + ' must be 0/1' : 'true status variable ' + V[0] + ' cannot take on ' + (lv.length < 2 ? 'only one value' : 'values other than 0 or 1'));
    const cd = im[2] || inm ? this.crCond(im[2], inm) : '', ds = 'd <- na.omit(' + (cd ? 'subset(df, ' + cd + ')' : 'df') + '[c(' + V.concat(fw ? [fw] : []).map(v => JSON.stringify(v)).join(', ') + ')])' + (fw ? '; d <- d[rep(seq_len(nrow(d)), pmax(0, d[[3]])), ]' : '');   // build .158: the rows and frequencies in R
    return { O, V, y, x, ds };
  }
  // ---------- roctab refvar classvar [, detail summary table binomial hanley bamber level(#)] ----------
  czRoctab(s) {
    let q; try { q = this.czTwo(s, 'roctab'); } catch (e) { return this.ceFail(String(e.message || e)); }
    const { O, V, y, x, ds } = q, R = this.czR, bad = Object.keys(O).find(k => !/^(detail|det|d|summary|sum|table|tab|binomial|bin|hanley|han|bamber|bam|level|l|graph|gr|title|subtitle|note|xtitle|ytitle|norefline|noref)$/.test(k)); if (bad) return this.ceFail('roctab, ' + bad + ' is not available here');
    const N = y.length, pos = x.filter((_, i) => y[i] === 1), neg = x.filter((_, i) => y[i] === 0), m = pos.length, n = neg.length, lvl = Number(O.level || O.l || +(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2)), z = this._E.critInv(1 - lvl / 100, 0);
    // DeLong, DeLong and Clarke-Pearson (1988): each value's placement among the other group, by midranks
    const { r } = this.cqRank(x), rp = this.cqRank(pos).r, rn = this.cqRank(neg).r, ip = [], iq = []; y.forEach((v, i) => (v === 1 ? ip : iq).push(i));
    const V10 = ip.map((i, a) => (r[i] - rp[a]) / n), V01 = iq.map((i, a) => 1 - (r[i] - rn[a]) / m), area = V10.reduce((a, b) => a + b, 0) / m, vr = v => { const mu = v.reduce((a, b) => a + b, 0) / v.length; return v.reduce((a, b) => a + (b - mu) ** 2, 0) / (v.length - 1); };
    let se = Math.sqrt(vr(V10) / m + vr(V01) / n), lab = 'Std. err.', l2 = '';
    if (O.hanley || O.han) { // Hanley and McNeil (1982), table II: Q1 and Q2 from the counts, a tie of both values counting one third
      const A = area, cnt = (a, v) => { let lt = 0, eq = 0; for (const u of a) { if (u < v) lt++; else if (u === v) eq++; } return [lt, eq, a.length - lt - eq]; }, un = new Map(), up = new Map(), cn1 = v => { if (!un.has(v)) un.set(v, cnt(neg, v)); return un.get(v); }, cp1 = v => { if (!up.has(v)) up.set(v, cnt(pos, v)); return up.get(v); };
      const q1 = neg.reduce((t, v) => { const c = cp1(v); return t + c[2] * c[2] + c[2] * c[1] + c[1] * c[1] / 3; }, 0) / (n * m * m), q2 = pos.reduce((t, v) => { const c = cn1(v); return t + c[0] * c[0] + c[0] * c[1] + c[1] * c[1] / 3; }, 0) / (m * n * n); se = Math.sqrt((A * (1 - A) + (m - 1) * (q1 - A * A) + (n - 1) * (q2 - A * A)) / (m * n)); l2 = 'Hanley'; }
    else if (O.bamber || O.bam) { // Bamber (1975): the unbiased estimate from the pairs of negatives and of positives on each side of a value
      const vals = [...new Set(x)].sort((a, b) => a - b), cp = new Map(), cn = new Map(); pos.forEach(v => cp.set(v, (cp.get(v) || 0) + 1)); neg.forEach(v => cn.set(v, (cn.get(v) || 0) + 1));
      let lp = 0, ln = 0, byy = 0, bxx = 0, tie = 0; const tp = m, tn = n; for (const v of vals) { const a = cp.get(v) || 0, b = cn.get(v) || 0, hp = tp - lp - a, hn = tn - ln - b; byy += a * (ln * (ln - 1) + hn * (hn - 1) - 2 * ln * hn); bxx += b * (lp * (lp - 1) + hp * (hp - 1) - 2 * lp * hp); tie += a * b; lp += a; ln += b; }
      const Bnna = byy / (m * n * (n - 1)), Baan = bxx / (n * m * (m - 1)), Pne = 1 - tie / (m * n), A = area; se = Math.sqrt((Pne + (n - 1) * Bnna + (m - 1) * Baan - 4 * (m + n - 1) * (A - 0.5) ** 2) / (4 * (m - 1) * (n - 1))); l2 = 'Bamber'; }
    let lo = area - z * se, hi = area + z * se, cl = 'Asymptotic normal'; if (O.binomial || O.bin) { const D = this._E.gmLib.dist, k = Math.round(area * N), a = (1 - lvl / 100) / 2; lo = k === 0 ? 0 : D.qbeta(a, k, N - k + 1); hi = k === N ? 1 : D.qbeta(1 - a, k + 1, N - k); cl = 'Binomial exact'; }
    lo = Math.max(0, lo); hi = Math.min(1, hi); const out = [], vals = [...new Set(x)].sort((a, b) => a - b);
    if (O.table || O.tab) { if (vals.length > 12) return this.ceFail('roctab, table: ' + V[1] + ' has ' + vals.length + ' values — too many columns to print'); // build .154: Stata's tabulate: the true status under its variable label (words wrapped at the column), counts 11 wide
      const l0 = this.cqValText(V[0], 0), l1 = this.cqValText(V[0], 1), W = Math.min(16, Math.max(10, l0.length, l1.length)), lb = v => this.cqValText(V[1], v).slice(0, 9), ln = '-'.repeat(W + 1) + '+' + '-'.repeat(11 * vals.length) + '+' + '-'.repeat(10), row = (l, f, t) => R(l.slice(0, W), W) + ' |' + vals.map((v, j) => R(typeof f(v) === 'number' ? this.fmtN(f(v)) : f(v), j ? 11 : 10)).join('') + ' |' + R(typeof t === 'number' ? this.fmtN(t) : t, 10);
      const ttl = String((this._raw.labels || [])[this._raw.names.indexOf(V[0])] || V[0]).split(/\s+/).reduce((a, w) => { const q = a[a.length - 1]; if (q && (q + ' ' + w).length <= W) a[a.length - 1] = q + ' ' + w; else a.push(w.slice(0, W)); return a; }, []).filter(Boolean), ct = V[1], cnt = (a, v) => a.reduce((t, u) => t + (u === v), 0);
      ttl.slice(0, -2).forEach(t => out.push(R(t, W) + ' |')); out.push(R(ttl.length > 1 ? ttl[ttl.length - 2] : '', W) + ' |' + ' '.repeat(Math.max(0, Math.ceil((11 * vals.length - ct.length) / 2))) + ct, row(ttl[ttl.length - 1], lb, 'Total'), ln, row(l0, v => cnt(neg, v), n), row(l1, v => cnt(pos, v), m), ln, row('Total', v => cnt(x, v), N), '', ''); }
    if (O.detail || O.det || O.d) {
      const P = v => (100 * v).toFixed(2) + '%', c7 = v => { const t = this.cqValText(V[1], v); return t.length > 7 ? t.slice(0, 5) + '..' : t; }, rows = [...vals.map(v => ['( >= ' + c7(v) + ' )', u => u >= v]), ['( >  ' + c7(vals[vals.length - 1]) + ' )', () => false]].map(([l, f]) => { const a = pos.filter(f).length / m, b = 1 - neg.filter(f).length / n, c = (a * m + b * n) / N, lp = a / (1 - b), ln = (1 - a) / b; return l.padEnd(14) + R(P(a), 11) + R(P(b), 14) + R(P(c), 13) + R(1 - b > 0 ? lp.toFixed(4) : '', 13) + R(b > 0 ? ln.toFixed(4) : '', 13); });
      if (rows.length > 400) return this.ceFail('roctab, detail: ' + V[1] + ' has ' + this.fmtN(vals.length) + ' values — too many cutpoints to print');
      out.push('', 'Detailed report of sensitivity and specificity', '-'.repeat(78), R('Correctly', 52), 'Cutpoint      Sensitivity   Specificity   classified          LR+          LR-', '-'.repeat(78), ...rows, '-'.repeat(78), '', ''); }
    out.push('                      ROC      ' + l2.padEnd(6) + ' '.repeat(cl[0] === 'B' ? 11 : 9) + cl, '           Obs       area     ' + (l2 ? 'std. err.' : lab) + '      [' + lvl + '% conf. interval]', '     ' + '-'.repeat(60), R(this.fmtN(N), 14) + R(area.toFixed(4), 11) + R(se.toFixed(4), 13) + R(lo.toFixed(5), 15) + R(hi.toFixed(5), 12));
    this._cpR = { N, area, se, lb: lo, ub: hi, level: lvl };
    const rc = this.crRoc({ d: ds, table: !!(O.table || O.tab), detail: !!(O.detail || O.det || O.d), kind: l2, binom: !!(O.binomial || O.bin), lvl }), cap = 'ROC area = ' + area.toFixed(4), gr = !!(O.graph || O.gr);
    if (!gr) return this.ceDone(s, out.join('\n'), rc, cap);
    // build .160: roctab, graph draws the curve of lroc; with graph Stata prints the table only when summary, detail or table is asked for
    const show = O.summary || O.sum || O.detail || O.det || O.d || O.table || O.tab, tx = k => typeof O[k] === 'string' ? O[k].replace(/^`?"([\s\S]*?)"'?$/, '$1') : '', pt = [[0, 0], ...vals.slice().reverse().map(v => [neg.reduce((t, u) => t + (u >= v), 0) / n, pos.reduce((t, u) => t + (u >= v), 0) / m])];
    const draw = rc + '\nv <- sort(unique(d[[2]]), decreasing = TRUE); y <- d[[1]] == max(d[[1]]); plot(c(0, sapply(v, function(k) mean(d[[2]][!y] >= k))), c(0, sapply(v, function(k) mean(d[[2]][y] >= k))), type = "o", pch = 19, xlab = "1 - Specificity", ylab = "Sensitivity"); abline(0, 1)';
    this.ceDone(s, show ? out.join('\n') : '', draw, cap); this.ivPlot(s, {}, 'roctab', 'ROC-' + V[1], this.bcRocSvg(pt, { title: tx('title'), sub: tx('subtitle'), x: tx('xtitle') || '1 - Specificity', y: tx('ytitle') || 'Sensitivity', note: tx('note') || 'Area under ROC curve = ' + area.toFixed(4), noref: !!(O.norefline || O.noref) }), 560, 540, draw); return true;
  }
  // ---------- brier outcome forecast [, group(#)] ----------
  czBrier(s) {
    let q; try { q = this.czTwo(s, 'brier'); } catch (e) { return this.ceFail(String(e.message || e)); }
    const { O, V, y, x: f, ds } = q, R = this.czR, gk = Object.keys(O).find(k => /^g(r(o(up?)?)?)?$/.test(k)), bad = Object.keys(O).find(k => k !== gk); if (bad) return this.ceFail('brier, ' + bad + ' is not available here');
    if (f.some(v => v < 0 || v > 1)) return this.ceFail('second variable must be probability — ' + V[1] + ' has values below 0 or above 1'); const K = gk ? Number(O[gk]) : 10; if (!(Number.isInteger(K) && K >= 2 && K <= 1000)) return this.ceFail('group() takes a whole number of 2 or more');
    const N = y.length, mean = a => a.reduce((t, v) => t + v, 0) / a.length, S = g => y.reduce((t, v, i) => t + g(v, f[i], i), 0) / N, d = mean(y), fb = mean(f), f1 = mean(f.filter((_, i) => y[i] === 1)), f0 = mean(f.filter((_, i) => y[i] === 0)), m = y.filter(v => v === 1).length, n = N - m;
    const st = this._E.descNum(Float64Array.from(f), null), cut = Array.from({ length: K - 1 }, (_, k) => this.cxPct(st, (k + 1) / K)), grp = f.map(v => { let k = 0; while (k < cut.length && v > cut[k]) k++; return k; }), gs = new Map(); grp.forEach((g, i) => { const o = gs.get(g) || { n: 0, f: 0, d: 0 }; o.n++; o.f += f[i]; o.d += y[i]; gs.set(g, o); });
    const gl = [...gs.values()].map(o => ({ n: o.n, f: o.f / o.n, d: o.d / o.n })), GS = h => gl.reduce((t, o) => t + o.n * h(o), 0) / N;
    const brier = S((a, b) => (a - b) ** 2), Eb = S((a, b) => b * (1 - b)), Vb = S((a, b) => b * (1 - b) * (1 - 2 * b) ** 2) / N, z = (brier - Eb) / Math.sqrt(Vb), up = v => 1 - this.cqPhi(v), oiv = d * (1 - d), vf = S((a, b) => (b - fb) ** 2), vmin = (f1 - f0) ** 2 * oiv, cov2 = 2 * (f1 - f0) * oiv;
    const { r, ties } = this.cqRank(f), W = r.reduce((t, v, i) => t + (y[i] === 1 ? v : 0), 0), area = (W - m * (m + 1) / 2) / (m * n), vW = m * n * (N + 1) / 12 - (N > 1 ? m * n * ties / (12 * N * (N - 1)) : 0), pr = up((W - m * (N + 1) / 2) / Math.sqrt(vW)), corr = cov2 / 2 / Math.sqrt(vf * oiv);
    const bs = S((a, b, i) => { const o = gs.get(grp[i]); return (a - o.f / o.n) ** 2; }), sand = GS(o => o.d * (1 - o.d)), mur = GS(o => (o.d - d) ** 2), rs = GS(o => (o.d - o.f) ** 2), rl = (fb - d) ** 2, f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', L = (l, v, p) => l.padEnd(29) + R(f4(v), 7) + (p === undefined ? '' : '  p = ' + R(f4(p), 6));
    this._cpR = { p_roc: pr, roc_area: area, p: up(z), z, brier, brier_s: bs, sanders: sand, oiv, murphy: mur, relinsm: rs, Var_f: vf, Var_fex: vf - vmin, Var_fmin: vmin, relinla: rl, cov_2f: cov2 };
    return this.ceDone(s, ['', L('Mean probability of outcome', d), L('                 of forecast', fb), '', L('Correlation', corr), L('ROC area', area, pr), '', L('Brier score', brier), L('Spiegelhalter\'s z-statistic', z, up(z)), L('Sanders-modified Brier score', bs), L('Sanders resolution', sand), L('Outcome index variance', oiv), L('Murphy resolution', mur), L('Reliability-in-the-small', rs), L('Forecast variance', vf), L('Excess forecast variance', vf - vmin), L('Minimum forecast variance', vmin), L('Reliability-in-the-large', rl), L('2*Forecast-Outcome-Covar', cov2)].join('\n'), this.crBrier(ds, K), 'Brier score = ' + brier.toFixed(4));
  }
  // ---------- mkspline: linear splines at given knots or in # pieces, and restricted cubic splines ----------
  czMkspline(s) {
    const ci = this.cxTopComma(s), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), b0 = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, ''), inm = this.ceInMask(b0), body = inm ? b0.replace(inm.text, ' ') : b0, im = body.match(/^([^=]+)=\s*([A-Za-z_]\w*)(?:\s+if\s+([\s\S]+))?\s*$/i), raw = this._raw, E = this._E;
    if (!im) return this.ceFail('mkspline: use  mkspline stub = x, cubic nknots(4)   ·   mkspline stub 4 = x   ·   mkspline x1 20 x2 40 x3 = x');
    const bad = Object.keys(O).find(k => !/^(cubic|cub|c|nknots|nk|knots|k|marginal|m|pctile|p|displayknots|dis|d)$/.test(k)); if (bad) return this.ceFail('mkspline, ' + bad + ' is not available here');
    const v = this.cxVarFind(im[2]); if (!v) return this.ceFail('variable ' + im[2] + ' not found'); let conds = []; if (im[3]) { const r = this.stataConds(im[3]); if (r.err) return this.ceFail(r.err); conds = r.conds; }
    let mk = this.cxMaskFor(conds); if (inm) { const m2 = mk ? Uint8Array.from(mk) : new Uint8Array(raw.n).fill(1); for (let i = 0; i < raw.n; i++) m2[i] &= inm.mk[i]; mk = m2; }   // build .154: in #/#
    const a0 = this.cxNum(v, mk); if (!a0) return this.ceFail(v + ' is not numeric'); const a = inm ? Float64Array.from(a0, (x, i) => mk[i] ? x : NaN) : a0, xs = Array.from(a).filter(Number.isFinite); if (!xs.length) return this.ceFail('no observations');
    // build .154: Stata takes these percentiles as its centile command does, between the order statistics around (n + 1)p
    const st = E.descNum(Float64Array.from(xs), null), sx = xs.slice().sort((p, q) => p - q), pc = p => { const h = p * (sx.length + 1), k = Math.floor(h + 1e-10); return k < 1 ? sx[0] : k >= sx.length ? sx[sx.length - 1] : sx[k - 1] + (h - k) * (sx[k] - sx[k - 1]); }, L = im[1].trim().split(/\s+/), cubic = !!(O.cubic || O.cub || O.c), marg = !!(O.marginal || O.m); let names, F, kn;
    if (cubic) {
      if (L.length !== 1) return this.ceFail('mkspline, cubic takes one stub:  mkspline ' + L[0] + ' = ' + v + ', cubic'); const ks = O.knots || O.k, nk = O.nknots || O.nk;
      if (ks) { try { kn = this.cqNumlist(String(ks)).map(Number); } catch (e) { return this.ceFail(e.message); } if (nk && Number(nk) !== kn.length) return this.ceFail('nknots() and knots() must give the same number of knots'); }
      else { const PC = { 3: [10, 50, 90], 4: [5, 35, 65, 95], 5: [5, 27.5, 50, 72.5, 95], 6: [5, 23, 41, 59, 77, 95], 7: [2.5, 18.33, 34.17, 50, 65.83, 81.67, 97.5] }[nk ? Number(nk) : 5]; if (!PC) return this.ceFail('Restricted cubic splines with ' + nk + ' knots at default values not implemented. Number of knots specified in nknots() must be between 3 and 7.'); kn = PC.map(p => pc(p / 100)); const so = xs.slice().sort((p, q) => p - q); if (so.length >= 10) { kn[0] = Math.max(kn[0], so[4]); kn[kn.length - 1] = Math.min(kn[kn.length - 1], so[so.length - 5]); } }
      if (kn.length < 3) return this.ceFail('a restricted cubic spline needs at least 3 knots'); if (ks ? kn.some((k, i) => i && !(k > kn[i - 1])) : !(kn[kn.length - 1] > kn[kn.length - 2] && kn[0] < kn[kn.length - 1])) return this.ceFail('Knots must be in increasing order.' + (ks ? '' : ' ' + v + ' has too few different values for this many knots'));   // equal default knots are kept, as in Stata
      // V1 = x; V(i+1) = [(x - ki)+^3 - {(x - k(n-1))+^3 (kn - ki) - (x - kn)+^3 (k(n-1) - ki)}/(kn - k(n-1))] / (kn - k1)^2
      // build .154: each x - k is held in a float before it is cubed: Stata's variables, and regress on them, to the last digit
      const n = kn.length, p3 = w => { const u = Math.fround(w); return u > 0 ? u * u * u : 0; }, kN = kn[n - 1], kM = kn[n - 2], den = (kN - kn[0]) ** 2; names = Array.from({ length: n - 1 }, (_, i) => L[0] + (i + 1)); F = Array.from({ length: n - 1 }, (_, i) => i === 0 ? x => x : x => (p3(x - kn[i - 1]) - (p3(x - kM) * (kN - kn[i - 1]) - p3(x - kN) * (kM - kn[i - 1])) / (kN - kM)) / den);
    } else {
      if (L.length === 2 && /^\d+$/.test(L[1])) { const g = +L[1]; if (g < 2 || g > 50) return this.ceFail('mkspline stub #: # must be 2 or more'); kn = Array.from({ length: g - 1 }, (_, i) => O.pctile || O.p ? pc((i + 1) / g) : st.mn + (st.mx - st.mn) * (i + 1) / g); names = Array.from({ length: g }, (_, i) => L[0] + (i + 1)); }
      else { if (L.length % 2 === 0 || L.some((t, i) => i % 2 ? !Number.isFinite(Number(t)) : !/^[A-Za-z_]\w*$/.test(t))) return this.ceFail('mkspline: names and knots alternate:  mkspline x1 20 x2 40 x3 = x'); names = L.filter((_, i) => i % 2 === 0); kn = L.filter((_, i) => i % 2).map(Number); }
      if (!kn.length || kn.some((k, i) => i && !(k > kn[i - 1]))) return this.ceFail('knots must be in increasing order');
      F = names.map((_, i) => marg ? (i === 0 ? x => x : x => Math.max(0, x - kn[i - 1])) : i === 0 ? x => Math.min(x, kn[0]) : i === kn.length ? x => Math.max(0, x - kn[i - 1]) : x => Math.max(Math.min(x, kn[i]), kn[i - 1]) - kn[i - 1]);
    }
    for (const nm of names) { if (!/^[A-Za-z_]\w{0,31}$/.test(nm)) return this.ceFail(nm + ' invalid name'); if (raw.names.includes(nm)) return this.ceFail('variable ' + nm + ' already defined'); }
    const ends = i => '(' + (i === 0 ? '.' : this.stataG(kn[i - 1])) + ',' + (marg || i === kn.length ? '.' : this.stataG(kn[i])) + ')';   // the label of a linear piece: x1: (3,6.5)
    names.forEach((nm, i) => this.addDerivedCol(nm, { k: 'n', a: Float64Array.from(a, x => Number.isFinite(x) ? F[i](x) : NaN) }, cubic ? '' : v + ': ' + ends(i), 'gen')); this.clearMemo(); if (this.cqSetType) names.forEach(nm => this.cqSetType(nm, 'float'));   // build .154: float, as Stata stores them
    this._cpR = { N_knots: kn.length, knots: { r: 1, c: kn.length, rows: 1, cols: kn.length, m: [kn.slice()] } }; const G = x => this.stataG(x), R = this.czR; let text = '';
    if (O.displayknots || O.dis || O.d) { const B = []; for (let q = 0; q < kn.length; q += 6) { const K = kn.slice(q, q + 6); B.push('', ' '.repeat(13) + '|' + K.map((_, i) => R('knot' + (q + i + 1), 10) + ' ').join(''), '-'.repeat(13) + '+' + '-'.repeat(11 * K.length), R(this.abbr(v, 12), 12) + ' |' + K.map(k => R(G(k), 10) + ' ').join('')); } text = B.map(l => l.trimEnd()).join('\n'); }   // six knots to a block
    // build .158: the same columns in R (knots at percentiles: quantile's type 6 is Stata's centile)
    const rq = n => 'df$' + this.cdRq(n), x0 = conds.length || inm ? 'ifelse(' + [conds.length ? 'with(df, ' + this.ckRCond(im[3]) + ') %in% TRUE' : '', inm ? 'seq_len(nrow(df)) %in% ' + (inm.lo || 1) + ':' + (inm.hi || raw.n) : ''].filter(Boolean).join(' & ') + ', ' + rq(v) + ', NA)' : rq(v), rl = ['x <- as.numeric(' + x0 + '); k <- c(' + kn.map(z => this.crNum(z)).join(', ') + ')   # the knots'];
    if (cubic) rl.push(rq(names[0]) + ' <- x; p <- function(u) pmax(u, 0)^3; n <- length(k)', 'for (i in 1:(n - 2)) df[[paste0("' + L[0] + '", i + 1)]] <- (p(x - k[i]) - (p(x - k[n - 1]) * (k[n] - k[i]) - p(x - k[n]) * (k[n - 1] - k[i])) / (k[n] - k[n - 1])) / (k[n] - k[1])^2');
    else rl.push(...names.map((nm, i) => rq(nm) + ' <- ' + (marg ? (i === 0 ? 'x' : 'pmax(0, x - k[' + i + '])') : i === 0 ? 'pmin(x, k[1])' : i === kn.length ? 'pmax(0, x - k[' + i + '])' : 'pmax(pmin(x, k[' + (i + 1) + ']), k[' + i + ']) - k[' + i + ']')));
    if (text) rl.push('k');
    return this.ceDone(s, text, rl.join('\n'), names.join(', ') + ' created');
  }
  // ---------- areg depvar indepvars, absorb(var) [vce() level(#)] ([R] areg) ----------
  // build .153: least squares after removing the absorbed variable's group means (the overall means added back, so _cons is
  // the prediction at the means), with regress's degrees of freedom for the absorbed indicators
  czAreg(s) {
    const sp = this.ceSpecOf(s), R = this.czR, E = this._E; this._ceSp = sp;
    this.ceCheckOpts(sp, 'areg', [/^abs(o(r(b)?)?)?$/, 'vce', 'robust', 'r', 'cluster', 'cl', 'level', 'l', /^noabs/, 'nolog']);
    const ab = this.ceOptGet(sp.OL, 'absorb', 3); if (ab === undefined || ab === true) throw new Error('option absorb() required');
    const abs = String(ab).trim(); if (/[\s#]|^c\./i.test(abs)) throw new Error('absorb() takes one categorical variable here (Stata 19 also absorbs several, and interactions). Nothing was run.');
    const av = this.cxVarFind(abs.replace(/^i\./i, '')); if (!av) throw new Error('variable ' + abs + ' not found');
    if (sp.wt === 'iw') throw new Error('iweights are not allowed with areg');
    const lvl = this.ceLevelOf(sp), ga = this.ceFac(av).a, D = this.ceDesign(sp, { cons: true, extra: [ga] }), n = D.y.length, wt = sp.wv ? (sp.wt || 'aw') : '';
    let w = D.w; if (w && wt !== 'fw') { const sw = w.reduce((t, v) => t + v, 0); w = Float64Array.from(w, v => v * n / sw); }
    const N = w && wt === 'fw' ? w.reduce((t, v) => t + v, 0) : n, wi = i => w ? w[i] : 1;
    // the group means and the overall means of y and of every column
    const code = D.rows.map(i => ga[i]), gk = [...new Set(code)], gi = new Map(gk.map((g, q) => [g, q])), m = gk.length, k0 = D.est.length;
    const sw = new Float64Array(m), gy = new Float64Array(m), gx = Array.from({ length: m }, () => new Float64Array(k0)); let SW = 0, sy = 0; const sx = new Float64Array(k0);
    for (let i = 0; i < n; i++) { const g = gi.get(code[i]), v = wi(i); sw[g] += v; gy[g] += v * D.y[i]; SW += v; sy += v * D.y[i]; for (let j = 0; j < k0; j++) { gx[g][j] += v * D.X[i][j]; sx[j] += v * D.X[i][j]; } }
    for (let g = 0; g < m; g++) { gy[g] /= sw[g]; for (let j = 0; j < k0; j++) gx[g][j] /= sw[g]; }
    const yb = sy / SW; for (let j = 0; j < k0; j++) sx[j] /= SW;
    const Y = Float64Array.from(D.y, (v, i) => v - gy[gi.get(code[i])] + yb), X0 = D.X.map((x, i) => { const g = gi.get(code[i]); return Float64Array.from(x, (v, j) => v - gx[g][j] + sx[j]); });
    // a predictor that does not vary within the groups is omitted, as regress with the indicators would
    { const size = j => { let t = 0; for (let i = 0; i < n; i++) t += wi(i) * (D.X[i][j] - sx[j]) ** 2; return t; }, drop = [];
      const q0 = E.lsqQR(k0), ord = [...D.est.map((c, j) => j).filter(j => !D.cols[D.est[j]].parts.length), ...D.est.map((c, j) => j).filter(j => D.cols[D.est[j]].parts.length)];
      X0.forEach((x, i) => q0.add(ord.map(j => x[j]), 0, wi(i))); (q0.solve(1e-9).aliased || []).forEach(a => drop.push(ord[a]));
      for (let j = 0; j < k0; j++) if (D.cols[D.est[j]].parts.length && !drop.includes(j)) { let t = 0; for (let i = 0; i < n; i++) t += wi(i) * (X0[i][j] - sx[j]) ** 2; if (t <= 1e-12 * size(j)) drop.push(j); }
      drop.sort((a, b) => a - b).forEach(j => { const c = D.cols[D.est[j]]; c.omit = 'o'; D.notes.push('note: ' + c.name + ' omitted because of collinearity.'); c.name = c.name.replace(/^(\d+)\./, '$1o.').replace(/^(?!\d)/, 'o.'); });
      if (drop.length) { const keep = D.est.map((c, j) => j).filter(j => !drop.includes(j)); D.keepA = keep; } }
    const kp = D.keepA || D.est.map((c, j) => j), k = kp.length; D.est = kp.map(j => D.est[j]); const X = X0.map(x => Float64Array.from(kp, j => x[j])), XR = D.X.map(x => Float64Array.from(kp, j => x[j])), xg = gx.map(x => kp.map(j => x[j]));
    const fit = (A, y) => { const q = E.lsqQR(k); A.forEach((x, i) => q.add(x, y[i], wi(i))); const r = q.solve(1e-13), b = Float64Array.from(r.b); let rss = 0; const res = A.map((x, i) => { let t = y[i]; for (let j = 0; j < k; j++) t -= x[j] * b[j]; rss += wi(i) * t * t; return t; }); return { b, inv: r.inv, res, rss }; };
    const f = fit(X, Y), f0 = fit(XR, D.y), b = f.b, rss = f.rss, dfA = m - 1, dfR = N - k - dfA; if (!(dfR > 0)) throw new Error('insufficient observations');
    let tss = 0; for (let i = 0; i < n; i++) tss += wi(i) * (D.y[i] - yb) ** 2;
    const s2 = rss / dfR, r2 = 1 - rss / tss, ar2 = 1 - (1 - r2) * (N - 1) / dfR, scores = X.map((x, i) => Float64Array.from(x, v => v * wi(i) * f.res[i]));
    const info = Array.from({ length: k }, () => new Float64Array(k)); X.forEach((x, i) => { for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) info[a][c] += wi(i) * x[a] * x[c]; });
    const vc = this.ceVce({ info, bread: f.inv.map(r => Float64Array.from(r)), X, hq: Q => this.xtCross(Q, Float64Array.from(Q, (_, i) => wi(i))), scores, sp, D, kind: 'ols', n: N, robFactor: N / dfR, clFactor: Gs => Gs / (Gs - 1) * (N - 1) / dfR });
    if (vc.vce === 'ols') vc.V = f.inv.map(r => Float64Array.from(r, v => v * s2));
    const M = this.ceMakeE(D, b, vc.V), rob = vc.vce !== 'ols', wf = w ? (() => { const a = new Float64Array(this._raw.n); D.rows.forEach((i, q) => { a[i] = w[q]; }); return a; })() : null;
    const e = { cmd: 'areg', title: 'Linear regression, absorbing indicators', depvar: D.dep, ...M, N, df_r: vc.G ? Math.min(...vc.G) - 1 : dfR, rank: k, family: 'gaussian', link: 'identity', sample: D.sample, w: wf, wtype: wt === 'fw' ? 'fweight' : wt === 'pw' ? 'pweight' : wt ? 'aweight' : '', vce: vc.vce, vcetype: rob ? 'Robust' : '', G: vc.G, clv: vc.clv, level: lvl, notes: D.notes, rss, mss: tss - rss, rmse: Math.sqrt(s2) };
    e.ll = -0.5 * N * (Math.log(2 * Math.PI) + Math.log(rss / N) + 1); { let tw = 0; Y.forEach((v, i) => { tw += wi(i) * (v - yb) ** 2; }); e.ll0 = -0.5 * N * (Math.log(2 * Math.PI) + Math.log(tw / N) + 1); }   // build .154: Stata's null model of areg keeps the absorbed groups
    e.absorb = { v: av, eff: new Map(gk.map((g, q) => [g, gy[q] - xg[q].reduce((t, v, j) => t + v * b[j], 0)])) };   // predict, d: the group's own intercept less _cons
    const wa = this.ceWaldAll(e), F = wa.q ? wa.W / wa.q : NaN, Fa = (f0.rss - rss) / dfA / s2, f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', rm = Math.sqrt(s2).toFixed(4);
    const right = [['Number of obs', this.fmtN(N)], ['No. of categories', this.fmtN(m)], ['F(' + wa.q + ', ' + this.fmtN(e.df_r) + ')', Number.isFinite(F) ? F.toFixed(2) : '.'], ['Prob > F', f4(E.pF(F, wa.q, e.df_r))], ['R-squared', f4(r2)], ['Adj R-squared', f4(ar2)], ['Root MSE', rm]], rw = Math.max(6, ...right.map(x => x[1].length)), left = [e.title, 'Absorbed variable: ' + this.abbr(av, 24)];
    e.head = [...right.map((x, q) => (left[q] || '').padEnd(58 - rw) + x[0].padEnd(18) + '= ' + R(x[1], rw)), ''];
    if (vc.G) vc.clv.forEach((v, j) => e.head.push(('(Std. err. adjusted for ' + this.fmtN(vc.G[j]) + ' clusters in ' + v + ')').padStart(78)));
    if (wt === 'aw' || wt === 'pw') { const t = D.w.reduce((a, v) => a + v, 0); if (wt === 'aw') e.head.unshift('(sum of wgt is ' + this.tqWgt(t) + ')', ''); }
    if (!rob && dfA > 0) { const l = 'F test of absorbed indicators: F(' + dfA + ', ' + this.fmtN(dfR) + ') = ' + (Fa >= 0 ? Fa.toFixed(3) : '.'); e.foot = [l + ('Prob > F = ' + (Fa >= 0 ? E.pF(Fa, dfA, dfR).toFixed(3) : '.')).padStart(78 - l.length)]; }
    return this.ceFinish(s, e, 'm <- lm(' + D.dep + ' ~ ' + this.ceRhs(D) + ' + factor(' + av + '), data = df' + (w ? ', weights = ' + this.cdRq(sp.wv) : '') + ')   # areg reports these slopes without the indicators\n' + (vc.clv ? 'lmtest::coeftest(m, vcov = sandwich::vcovCL(m, cluster = ~ ' + vc.clv.join(' + ') + '))' : rob ? 'lmtest::coeftest(m, vcov = sandwich::vcovHC(m, type = "HC1"))' : 'summary(m)'));
  }

  // ---------- comparisons of means or margins, for pwmean and pwcompare ----------
  // every pair (level j minus level i, i before j), or each level against the control (Dunnett), with the adjustments of
  // [R] pwcompare (Methods and formulas). o: { M, se(j, i), df, mc, alpha, base }
  czMcName(t) { t = String(t === undefined || t === true ? 'noadjust' : t).toLowerCase().trim(); return /^noadj/.test(t) ? 'noadjust' : /^bon/.test(t) ? 'bonferroni' : /^sid/.test(t) ? 'sidak' : /^sch/.test(t) ? 'scheffe' : /^tuk/.test(t) ? 'tukey' : /^snk$/.test(t) ? 'snk' : /^dunc/.test(t) ? 'duncan' : /^dunn/.test(t) ? 'dunnett' : ''; }
  czPairs(o) {
    const D = this._E.gmLib.dist, MV = this._E.gmLib.mvt, { M, df, mc, alpha } = o, k = M.length, pairs = [], b0 = o.base || 0, Dn = df > 0;
    if (mc === 'dunnett') { for (let j = 0; j < k; j++) if (j !== b0) pairs.push([j, b0]); } else for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) pairs.push([j, i]);
    const m = pairs.length, rank = M.map((v, j) => j).sort((p, q) => M[p] - M[q]), pos = new Array(k); rank.forEach((j, r) => { pos[j] = r; });
    const tQ = p => Dn ? D.qt(p, df) : D.qnorm(p), pT2 = t => Dn ? 2 * D.pt(Math.abs(t), df, false) : 2 * D.pnorm(-Math.abs(t)), dun = mc === 'dunnett' ? MV.dunnettSetup(new Array(k - 1).fill(Math.SQRT1_2), df) : null;
    return pairs.map(([j, i]) => {
      const c = M[j] - M[i], se = o.se(j, i), t = c / se, pu = pT2(t), r = Math.abs(pos[j] - pos[i]) - 1; let p, crit;
      if (mc === 'noadjust') { p = pu; crit = tQ(1 - alpha / 2); }
      else if (mc === 'bonferroni') { p = Math.min(1, m * pu); crit = tQ(1 - alpha / (2 * m)); }
      else if (mc === 'sidak') { p = Math.min(1, -Math.expm1(m * Math.log1p(-pu))); crit = tQ(1 - (1 - Math.pow(1 - alpha, 1 / m)) / 2); }
      else if (mc === 'scheffe') { const d = k - 1; p = Dn ? D.pf(t * t / d, d, df, false) : this._E.pChi2(t * t, d); crit = Dn ? Math.sqrt(d * D.qf(1 - alpha, d, df)) : Math.sqrt(D.qchisq(1 - alpha, d)); }
      else if (mc === 'tukey') { p = D.ptukey(Math.abs(t) * Math.SQRT2, 1, k, df, false); crit = D.qtukey(1 - alpha, 1, k, df) / Math.SQRT2; }
      else if (mc === 'snk' || mc === 'duncan') { const ps = D.ptukey(Math.abs(t) * Math.SQRT2, 1, r + 2, df, false); if (mc === 'snk') { p = ps; crit = D.qtukey(1 - alpha, 1, r + 2, df) / Math.SQRT2; } else { p = 1 - Math.pow(1 - ps, 1 / (r + 1)); crit = D.qtukey(Math.pow(1 - alpha, r + 1), 1, r + 2, df) / Math.SQRT2; } }
      else { p = Math.min(1, Math.max(0, 1 - MV.pDunnett(dun, Math.abs(t)))); if (!dun.crit) dun.crit = MV.qDunnett(dun, 1 - alpha); crit = dun.crit; }
      return { j, i, c, se, t, p, lo: c - crit * se, hi: c + crit * se };
    });
  }
  // the tables: o = { rows (of czPairs), lab (levels), g (the factor), y (the outcome's label or ''), eq (the equation's name or ''),
  // mc, lvl, alpha, show ('effects' | 'pv' | 'ci' | ''), sort, groups, z, means: { M, se, crit, mean } or null }
  // build .154: Stata 19's own columns: an interval without the tests stands one place further in, a label column as wide as its
  // labels need while the line keeps 79 characters (29 with intervals, 13 with intervals and tests), a longer label cut with ..
  czPairTable(o) {
    const R = this.czR, G = v => this.stataG(v), ML = { noadjust: 'Unadjusted', bonferroni: 'Bonferroni', sidak: 'Sidak', scheffe: 'Scheffe', tukey: 'Tukey', snk: 'SNK', duncan: 'Duncan', dunnett: 'Dunnett' }[o.mc], out = [], zc = o.z ? 'z' : 't';
    const cen = (t, w) => ' '.repeat(Math.max(0, Math.floor((w - t.length) / 2))) + t, ciH = '     [' + o.lvl + '% conf. interval]', cut = (t, w) => t.length <= w ? t : t.slice(0, w - 2) + '..', mxl = Math.max(...o.lab.map(t => t.length)), g = o.g;
    const top = (W, body, l1, l2) => { const line = '-'.repeat(W + 2 + body); out.push('', line, ...(l1 ? [' '.repeat(W + 1) + '|' + l1] : []), R(this.czNm(o.y, W), W) + ' |' + l2, '-'.repeat(W + 1) + '+' + '-'.repeat(body), ...(o.eq ? [this.czNm(o.eq, W).padEnd(W + 1) + '|'] : []), R(this.czNm(g, W), W) + ' |'); return line; };
    if (o.mc !== 'noadjust' && (o.show || o.groups)) { const W = Math.max(12, g.length), line = '-'.repeat(W + 15), sp0 = ' '.repeat(W + 1) + '|'; out.push('', line, sp0 + '    Number of', sp0 + '  comparisons', '-'.repeat(W + 1) + '+' + '-'.repeat(13), ...(o.eq ? [o.eq.padEnd(W + 1) + '|'] : []), R(g, W) + ' |' + R(this.fmtN(o.rows.length), 13), line); }
    const ord = o.means ? o.means.M.map((_, j) => j) : []; if (o.sort) ord.sort((p, q) => o.means.M[p] - o.means.M[q]);
    if (o.means && !o.means.hide) { const W = Math.max(12, Math.min(29, Math.max(mxl + 1, g.length))), line = top(W, 48, ' '.repeat(23) + '     ' + cen('Unadjusted', 20), R(o.means.mean, 11) + '   Std. err.' + ciH);
      ord.forEach(j => { const m = o.means.M[j], se = o.means.se[j], c = o.means.crit; out.push(R(cut(o.lab[j], W - 1), W - 1) + '  |' + R(G(m), 11) + R(G(se), 11) + R(G(m - c * se), 14) + R(G(m + c * se), 12)); }); out.push(line); }
    if (o.groups) { const { M, se } = o.means, let0 = this.czGroups(M, o.rows, o.alpha), nl = let0.n, gw = Math.max(10, nl + 1), W = Math.max(12, Math.min(29, Math.max(mxl + 1, g.length))), line = top(W, 22 + gw, R(ML, 22 + gw), R(o.means.mean, 11) + '   Std. err.' + R('groups', 9));
      ord.forEach(j => out.push(R(cut(o.lab[j], W - 1), W - 1) + '  |' + R(G(M[j]), 11) + R(G(se[j]), 11) + R(let0.t[j], gw))); out.push(line);
      const words = ('Note: ' + (o.means.mean === 'Mean' ? 'Means' : 'Margins') + ' sharing a letter in the group label are not significantly different at the ' + +(100 * o.alpha).toFixed(2) + '% level.').split(' '), note = ['']; for (const w of words) { const q = note[note.length - 1]; if (q && (q + ' ' + w).length > line.length) note.push('      ' + w); else note[note.length - 1] = q ? q + ' ' + w : w; } out.push(...note); }
    if (o.show) {
      const rows = o.sort ? o.rows.slice().sort((p, q) => p.c - q.c) : o.rows, ps = t => t.includes('#') ? '(' + t + ')' : t, full = rows.map(q => ps(o.lab[q.j]) + ' vs ' + ps(o.lab[q.i])), mx = Math.max(...full.map(t => t.length)), body = o.show === 'effects' ? 64 : o.show === 'ci' ? 48 : 39, maxW = 77 - body;
      // "A vs B" on one line where the table stays within 79 characters; else a long pair is written on three lines
      const W = Math.max(12, Math.min(maxW, Math.max(g.length, mx + 1 <= maxW ? mx + 1 : mxl + 1)));
      let l1 = ' '.repeat(23); if (o.show !== 'ci') l1 = l1.padEnd(33 - Math.ceil(ML.length / 2)) + ML; if (o.show !== 'pv') l1 = l1.padEnd(o.show === 'ci' ? 28 : 44) + cen(ML, 20);
      const X = v => o.ef ? Math.exp(v) : v, line = top(W, body, l1, R(o.ef || 'Contrast', 11) + '   Std. err.' + (o.show !== 'ci' ? '      ' + zc + '    P>|' + zc + '|' : '') + (o.show !== 'pv' ? ciH : ''));
      rows.forEach((q, r) => { const nums = R(G(X(q.c)), 11) + R(G(o.ef ? Math.exp(q.c) * q.se : q.se), 11) + (o.show !== 'ci' ? R(Number.isFinite(q.t) ? q.t.toFixed(2) : '.', 9) + R(Number.isFinite(q.p) ? q.p.toFixed(3) : '.', 8) : '') + (o.show !== 'pv' ? R(G(X(q.lo)), o.show === 'ci' ? 14 : 13) + R(G(X(q.hi)), 12) : ''), ab = t => R(cut(ps(t), W - 1), W - 1) + '  |';
        if (full[r].length < W) out.push(R(full[r], W - 1) + '  |' + nums); else out.push(ab(o.lab[q.j]), R('vs', W - 1) + '  |', ab(o.lab[q.i]) + nums); });
      out.push(line);
    }
    return out;
  }
  // build .154: pwcompare, groups: a letter for every set of margins, next to one another in size, of which no two differ at the
  // level; the letters go to the largest sets first, then by size of the margins (the examples of [R] pwcompare and pwmean)
  czGroups(M, rows, alpha) {
    const k = M.length, o = M.map((_, j) => j).sort((p, q) => M[p] - M[q]), pv = new Map(); rows.forEach(q => { pv.set(q.j + ',' + q.i, q.p); pv.set(q.i + ',' + q.j, q.p); });
    let sets = []; for (let a = 0; a < k; a++) { let b = a; while (b + 1 < k && o.slice(a, b + 1).every(j => !(pv.get(j + ',' + o[b + 1]) <= alpha))) b++; if (b > a && !(sets.length && sets[sets.length - 1].b >= b)) sets.push({ a, b }); }
    sets = sets.map((q, i) => ({ ...q, i })).sort((p, q) => (q.b - q.a) - (p.b - p.a) || p.i - q.i); const t = M.map((_, j) => { const r = o.indexOf(j); return sets.map((q, i) => r >= q.a && r <= q.b ? String.fromCharCode(65 + i % 26) : ' ').join(''); });
    return { n: sets.length, t };
  }
  // pwcompare factor [, mcompare() effects cieffects pveffects cimargins sort level(#)] after a model ([R] pwcompare): the
  // factor's margins with the other factors balanced, and every difference between them
  czPwcompare(s) {
    let msg = ''; const e = this.ceE(m => { msg = m; }); if (!e || !e.b || e.minimal) return this.ceFail(msg || 'pwcompare after ' + (e ? e.cmd : 'that model') + ' is not available here. Nothing was run.');
    const ci = this.cxTopComma(s), OL = this.ceOptList(ci >= 0 ? s.slice(ci + 1) : ''), body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '').trim(), has = r => OL.some(o => r.test(o.k));
    const bad = OL.find(o => !/^(mcomp(a(re?)?)?|eff(e(c(ts?)?)?)?|cieff(e(c(ts?)?)?)?|pveff(e(c(ts?)?)?)?|cimargins?|gr(o(u(ps?)?)?)?|sort|level|asbal(anced)?|or|irr|rrr|hr|efor(m)?)$/.test(o.k)); if (bad) return this.ceFail('pwcompare, ' + bad.k + (bad.v === true ? '' : '()') + ' is not available here (mcompare(), effects, cieffects, pveffects, cimargins, groups, sort, level(), or, irr and eform are). Nothing was run.');
    if (!body || /\s|##|\|/.test(body.replace(/\([\d\s,/]+\)/g, '()'))) return this.ceFail('pwcompare takes one term of the model here:  pwcompare group, effects  or  pwcompare a#b. Nothing was run.');
    let tp; try { tp = this.ceSelTerms(/#/.test(body) || /\./.test(body) ? body : 'i.' + body)[0].parts; } catch (er) { return this.ceFail(String(er.message || er)); }
    // build .154: a term may be an interaction of factors (its cells are compared); a factor that also interacts with a continuous
    // variable is compared where that variable is 0, as Stata's marginal linear predictions are
    const p = tp[0], vs = tp.map(q => q.v), v = vs.join('#'), own = e.cols.filter(c => c.parts && c.parts.some(q => vs.includes(q.v))); if (tp.some(q => !q.f || !own.some(c => c.parts.some(r => r.f && r.v === q.v)))) return this.ceFail(v + ' is not a factor variable of the last model');
    const atZero = own.some(c => c.parts.some(q => !q.f));
    if (e.family === 'ordinal' || e.family === 'mlogit') return this.ceFail('pwcompare after ' + e.cmd + ' is not available here. Nothing was run.');
    const mc = this.czMcName((OL.find(o => /^mcomp/.test(o.k)) || {}).v); if (!mc) return this.ceFail('mcompare(' + OL.find(o => /^mcomp/.test(o.k)).v + ') is not a method pwcompare knows: noadjust, bonferroni, sidak, scheffe, tukey, snk, duncan or dunnett');
    if (/^(tukey|snk|duncan|dunnett)$/.test(mc) && (!/^(regress|anova)$/.test(e.cmd) || e.vce !== 'ols')) return this.ceFail('mcompare(' + mc + ') is allowed only after regress and anova without vce(robust) or vce(cluster)');
    const lvO = OL.find(o => o.k === 'level'), lvl = lvO ? Number(lvO.v) : +(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2); if (!(lvl >= 10 && lvl <= 99.99)) return this.ceFail('level() takes a confidence level between 10 and 99.99');
    const levOf = x => { const a = this.ceFac(x).a, t = new Set(); for (let i = 0; i < a.length; i++) if (e.sample[i] && this.ceOk(a[i])) t.add(a[i]); return [...t].sort((q, r) => typeof q === 'number' && typeof r === 'number' ? q - r : String(q) < String(r) ? -1 : 1); }, cache = {}, L = x => cache[x] || (cache[x] = levOf(x)), lev = tp.reduce((t, q) => t.flatMap(a => L(q.v).filter(b => !q.only || q.only.includes(b)).map(b => [...a, b])), [[]]), k = lev.length;
    if (k < 2) return this.ceFail(tp.some(q => q.only) ? 'pwcompare ' + body + ': there are not two of these levels in the estimation sample' : v + ' has one level in the estimation sample');
    if (own.some(c => c.parts.length > 1 && c.empty) || own.some(c => c.parts.length > 1 && c.omit === 'o')) return this.ceFail('pwcompare: a combination of ' + v + ' with another factor has no observations, so its margins are not estimable. Nothing was run.');
    const contX = e.cols.some(c => c.parts && c.parts.some(q => !q.f)), cim = has(/^cimarg/), grp = has(/^gr/); if ((cim || grp) && contX) return this.ceFail('pwcompare, ' + (cim ? 'cimargins' : 'groups') + ' with continuous predictors in the model is not available here (use margins ' + v + '). Nothing was run.');
    // the margins as combinations of the coefficients: the factor at a level, every other factor's levels weighing the same
    const P = e.cols.length, Lm = lev.map(x => { const g = new Float64Array(P); e.cols.forEach((c, r) => { if (!c.parts || c.omit || c.parts.some(q => !q.f)) return; g[r] = c.parts.reduce((t, q) => { const at = vs.indexOf(q.v); return t * (at >= 0 ? (q.code === x[at] ? 1 : 0) : 1 / L(q.v).length); }, 1); }); return g; });
    const M = Lm.map(g => g.reduce((t, q, r) => t + q * e.b[r], 0)), seOf = g => Math.sqrt(Math.max(0, this.ceQuad(e.V, g))), df = e.df_r > 0 ? e.df_r : 0;
    const lev0 = vs.length > 1 ? L(p.v) : lev.map(x => x[0]), bs = x => (x < 0 || vs.length > 1 ? 0 : x); let base = bs(lev0.indexOf(this.ceBaseOf(e, p.v, lev0))); if (p.base != null && vs.length === 1) { base = p.base === 'first' ? 0 : p.base === 'last' ? k - 1 : p.base[0] === '#' ? Number(p.base.slice(1)) - 1 : lev0.indexOf(Number(p.base)); if (!(base >= 0 && base < k)) return this.ceFail('level ' + p.base + ' of ' + v + ' not found in the estimation sample'); } if (base < 0) base = 0;
    const alpha = 1 - lvl / 100, rows = this.czPairs({ M, se: (j, i) => seOf(Lm[j].map((q, r) => q - Lm[i][r])), df, mc, alpha, base }), show = has(/^eff/) ? 'effects' : has(/^pveff/) ? 'pv' : (cim || grp) && !has(/^cieff/) ? '' : 'ci', lab = lev.map(x => x.map((c, j) => this.ceLevLab(vs[j], c)).join('#'));
    const out = ['', 'Pairwise comparisons of marginal linear predictions', '', 'Margins: asbalanced', ...this.czPairTable({ rows, lab, g: v, y: '', eq: e.noeq || /^(regress|anova|areg)$/.test(e.cmd) ? '' : e.depvar, mc, lvl, alpha, show, ef: has(/^or$/) ? 'Odds ratio' : has(/^irr$/) ? 'IRR' : has(/^rrr$/) ? 'RRR' : has(/^hr$/) ? 'Haz. ratio' : has(/^eform?$/) ? 'exp(b)' : '', groups: grp, sort: has(/^sort$/), z: !df, means: cim || grp ? { M, se: Lm.map(seOf), crit: this._E.critInv(alpha, df), mean: 'Margin', hide: !cim } : null })];
    this._cpR = Object.assign({ k_terms: 1, level: lvl }, df ? { df_r: df } : {});
    return this.ceDone(s, out.join('\n'), this.czPwR(e, Lm, lab, { k, mc, lvl, df, base, show: !!show, means: cim || grp, ef: has(/^or$/) ? 'Odds ratio' : has(/^irr$/) ? 'IRR' : has(/^rrr$/) ? 'RRR' : has(/^hr$/) ? 'Haz. ratio' : has(/^eform?$/) ? 'exp(b)' : '' }), 'pwcompare ' + v + ' · ' + rows.length + ' comparisons' + (atZero ? ', at 0 of the continuous variable it interacts with (at another value: margins ' + v + ', at(…))' : ''));
  }

  // ---------- contrast ([R] contrast) ----------
  // build .156: tests and estimates of contrasts of the marginal linear predictions of a factor (a), an interaction (a#b), the effects of a
  // at each level of b (a@b, or a|b when a is nested in b) and of a on the slope of x (a#c.x). An operator splits a factor into single
  // contrasts: r. a. ar. g. h. j. p. q. and, with the sample's frequencies as weights, gw. hw. jw. pw. qw.; it may name the base
  // (rb3.a) or some of the contrasts (p(2 3).a, r3.a); {a -1 .5 .5} is a contrast of one's own. The other factors are balanced (each level
  // counts the same) unless asobserved is typed. Columns and labels as in the manual's outputs and the Stata 19 run
  czCoTerm(tk, find) {
    const part = (t0, right) => {
      const t = t0.trim(); if (!t) throw new Error(tk + ':  operator invalid');
      let m = /^c\.(.+)$/i.exec(t); if (m) return { v: find(m[1]), c: true }; if (/^_eqns$/i.test(t.replace(/^[a-z]+\./i, ''))) throw new Error('_eqns (contrasts between the equations of a model) is not available here');
      const nl = z => this.ceNumlist(String(z).replace(/[(),]/g, ' '));
      if (!right && (m = /^i?(\([\d\s,/]+\)|\d+)\.(.+)$/i.exec(t))) throw new Error('contrast ' + t + ': chosen levels stand to the right of @ only. Nothing was run.\n(contrast r(' + nl(m[1]).join(' ') + ').' + m[2] + '  compares these levels with the base;  testparm ' + t + '  tests their coefficients)');
      if ((m = /^i(\([\d\s,/]+\)|\d+)?\.(.+)$/i.exec(t))) return { v: find(m[2]), only: m[1] ? nl(m[1]) : null };
      if ((m = /^(\d+)\.(.+)$/.exec(t))) return { v: find(m[2]), only: [Number(m[1])] };
      if ((m = /^(rb?|ar|a|gw?|hw?|jw?|pw?|qw?)(\([^()]*\)|#?\d+)?\.(.+)$/i.exec(t))) {
        if (right) throw new Error(t + ': a contrast operator cannot stand to the right of @ or |'); const op = m[1].toLowerCase(), p = { v: find(m[3]), op: op === 'rb' ? 'r' : op };
        if (op === 'rb') { if (!m[2]) throw new Error(t + ': name the base level, as in  rb3.' + p.v); p.base = m[2].replace(/[()\s]/g, '').toLowerCase(); } else if (m[2]) p.sel = nl(m[2].replace('#', '')); return p; }
      if (/^[a-z]+\d*\.[A-Za-z_]/i.test(t) && !/^(?:[LFDS]\d*)+\./i.test(t)) throw new Error(t + ': the operator ' + t.split('.')[0] + '. is not one contrast knows (r a ar g h j p q, gw hw jw pw qw)');
      return { v: find(t) };
    };
    if (/[{}]/.test(tk)) { const m = /^\{\s*([^\s{}]+)\s+([^{}]+)\}$/.exec(tk); if (!m) throw new Error('a contrast of your own stands alone here:  {group -1 .5 .5}  or  {a#b 1 -1 -1 1}');
      const w = m[2].trim().split(/[\s,]+/).map(Number); if (w.some(x => !Number.isFinite(x))) throw new Error('{' + m[1] + ' …} takes numbers only'); const lhs = m[1].split('#').map(t => part(t, true)); return [{ lhs: lhs.filter(p => !p.c), rhs: [], cv: lhs.filter(p => p.c).map(p => p.v), user: [w] }]; }
    const at = tk.split(/[@|]/); if (at.length > 2) throw new Error(tk + ':  only one @ or | in a term'); const nest = /[@|]/.exec(tk), rhs = at[1] === undefined ? [] : at[1].split('#').map(t => part(t, true)); if (rhs.some(p => p.c)) throw new Error(tk + ': only factors stand to the right of @ or |');
    const seg = at[0].split('##').map(g => g.split('#').map(t => part(t, false))), out = [], n = seg.length;
    for (let mk = 1; mk < 1 << n; mk++) { const ps = seg.filter((_, i) => mk >> i & 1).flat(), lhs = ps.filter(p => !p.c), cv = ps.filter(p => p.c).map(p => p.v); if (!lhs.length) { if (n > 1) continue; throw new Error(tk + ': a term needs a factor (test the slope of ' + cv.join('#') + ' with  test)'); } out.push({ lhs, rhs, cv, nest: nest ? nest[0] : '' }); }
    return out;
  }
  // the contrasts of one factor by an operator: one row of coefficients over its levels lv (codes) for each, with its label
  czCoOp(p, lv, lab, wt, base) {
    const k = lv.length, op = p.op || 'r', out = [], unit = (f, key, l) => out.push({ c: Float64Array.from({ length: k }, (_, j) => f(j)), key, l }), W = /w$/.test(op) ? wt : lv.map(() => 1), sum = (a, b) => { let t = 0; for (let j = a; j < b; j++) t += W[j]; return t; }, vs = (i, t) => '(' + lab[i] + ' vs ' + t + ')';
    if (op === 'r') { const b = lv.indexOf(base); if (b < 0) throw new Error('level ' + base + ' of ' + p.v + ' not found in the estimation sample'); lv.forEach((c, i) => { if (i !== b) unit(j => (j === i ? 1 : j === b ? -1 : 0), c, vs(i, p.op ? lab[b] : 'base')); }); }
    else if (op === 'a' || op === 'ar') for (let i = 0; i + 1 < k; i++) { if (op === 'a') unit(j => (j === i ? 1 : j === i + 1 ? -1 : 0), lv[i], vs(i, lab[i + 1])); else unit(j => (j === i + 1 ? 1 : j === i ? -1 : 0), lv[i + 1], vs(i + 1, lab[i])); }
    else if (op[0] === 'g') { const s = sum(0, k); lv.forEach((c, i) => unit(j => (j === i ? 1 : 0) - W[j] / s, c, vs(i, 'mean'))); }
    else if (op[0] === 'h') for (let i = 0; i + 1 < k; i++) { const s = sum(i + 1, k); unit(j => (j === i ? 1 : j > i ? -W[j] / s : 0), lv[i], vs(i, i + 2 === k ? lab[i + 1] : '>' + lab[i])); }
    else if (op[0] === 'j') for (let i = 1; i < k; i++) { const s = sum(0, i); unit(j => (j === i ? 1 : j < i ? -W[j] / s : 0), lv[i], vs(i, i === 1 ? lab[0] : '<' + lab[i])); }
    else { // orthogonal polynomials in the levels (p) or in their order (q): Gram-Schmidt with the weights, Q'WQ = I/w.
      const s = sum(0, k), x = lv.map((c, i) => (op[0] === 'p' ? Number(c) : i + 1)), mx = x.reduce((t, v) => t + v, 0) / k, sc = Math.max(...x.map(v => Math.abs(v - mx))) || 1, Q = [];
      for (let d = 0; d < k; d++) { const v = x.map(z => ((z - mx) / sc) ** d); for (let g = 0; g < 2; g++) for (const q of Q) { let t = 0; for (let j = 0; j < k; j++) t += W[j] * q[j] * v[j]; for (let j = 0; j < k; j++) v[j] -= t * q[j]; } let t = 0; for (let j = 0; j < k; j++) t += W[j] * v[j] * v[j]; t = Math.sqrt(t); for (let j = 0; j < k; j++) v[j] /= t; Q.push(v); }
      for (let d = 1; d < k; d++) unit(j => W[j] * Q[d][j] / Math.sqrt(s), d, '(' + (['linear', 'quadratic', 'cubic', 'quartic', 'quintic'][d - 1] || 'degree ' + d) + ')'); }
    if (!p.sel) return out; const s = out.filter(r => p.sel.includes(r.key)); if (!s.length) throw new Error(op + p.sel.join(' ') + '.' + p.v + ': no such contrast'); return s;
  }
  czContrast(s) {
    let msg = ''; const e = this.ceE(m => { msg = m; }); if (!e || !e.b || e.minimal) return this.ceFail(msg || 'contrast after ' + (e ? e.cmd : 'that model') + ' is not available here. Nothing was run.');
    if (e.svy || e.family === 'mlogit' || e.eqs) return this.ceFail('contrast after ' + (e.svy ? 'svy' : e.cmd) + ' is not available here (margins and test are). Nothing was run.');
    const ci = this.cxTopComma(s), OL = this.ceOptList(ci >= 0 ? s.slice(ci + 1) : ''), body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '').trim(), get = (f, m) => this.ceOptGet(OL, f, m), on = (f, m) => get(f, m) !== undefined;
    const known = [['effects', 3], ['cieffects', 2], ['pveffects', 2], ['noeffects', 5], ['nowald', 6], ['wald', 4], ['mcompare', 5], ['asobserved', 5], ['asbalanced', 5], ['emptycells', 5], ['noestimcheck', 5], ['overall', 4], ['noatlevels', 4], ['lincom', 4], ['sort', 4], ['level', 1], ['df', 2], ['or', 2], ['irr', 3], ['rrr', 3], ['hr', 2], ['eform', 4], ['vsquish', 3]], bad = OL.find(o => !known.some(([f, m]) => f.startsWith(o.k) && o.k.length >= m));
    if (bad) return this.ceFail('contrast, ' + bad.k + (bad.v === true ? '' : '()') + ' is not available here (effects, cieffects, pveffects, noeffects, nowald, mcompare(), asobserved, emptycells(reweight), overall, noatlevels, sort, level(), df(), or, irr and eform are). Nothing was run.');
    if (!body) return this.ceFail('contrast takes the terms to test:  contrast group   ·   contrast r.group, effects   ·   contrast a#b. Nothing was run.');
    if (/(^|\s)\/|\/(\s|$)/.test(body.replace(/\([^)]*\)|\{[^}]*\}/g, ' '))) return this.ceFail('another term as the denominator ( / ) is not available with contrast here. Nothing was run.');
    try {
      const mcV = String(get('mcompare', 5) === undefined ? 'noadjust' : get('mcompare', 5)), all = /\badjustall\b/.test(mcV), mc = this.czMcName(mcV.replace(/\badjustall\b/, '')); if (!/^(noadjust|bonferroni|sidak|scheffe)$/.test(mc)) throw new Error('mcompare(' + mcV.trim() + '): contrast takes noadjust, bonferroni, sidak or scheffe'); if (all && mc === 'scheffe') throw new Error('adjustall goes with bonferroni or sidak');
      const ec = String(get('emptycells', 5) || 'strict').trim().toLowerCase(), rew = /^rew/.test(ec); if (!rew && !/^strict$/.test(ec)) throw new Error('emptycells() takes strict or reweight');
      const lvO = get('level', 1), lvl = lvO !== undefined ? Number(lvO) : e.level || +(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2); if (!(lvl >= 10 && lvl <= 99.99)) throw new Error('level() takes a confidence level between 10 and 99.99');
      const dfO = get('df', 2), df = dfO !== undefined ? Number(dfO) : e.df_r > 0 ? e.df_r : 0; if (dfO !== undefined && !(df > 0)) throw new Error('df() takes a positive number');
      const obs = on('asobserved', 5), P = e.cols.length, E = this._E, facs = [...new Set(e.cols.flatMap(c => (c.parts || []).filter(p => p.f).map(p => p.v)))], cts = new Set(e.cols.flatMap(c => (c.parts || []).filter(p => !p.f).map(p => p.v)));
      const find = t => this.ceMvar(t) || t, memo = {}, lev = v => memo[v] || (memo[v] = (() => { const a = this.ceFac(v).a, t = new Set(); for (let i = 0; i < a.length; i++) if (e.sample[i] && this.ceOk(a[i])) t.add(a[i]); return [...t].sort((q, r) => (typeof q === 'number' && typeof r === 'number' ? q - r : String(q) < String(r) ? -1 : 1)); })());
      const cut = []; { let d = 0, t = ''; for (const ch of body) { if (/[({]/.test(ch)) d++; if (/[)}]/.test(ch)) d--; if (/\s/.test(ch) && !d) { if (t) cut.push(t); t = ''; } else t += ch; } if (d) throw new Error('the parentheses or braces do not match'); if (t) cut.push(t); }
      const nameOf = t => [t.lhs.map(p => p.v).join('#'), ...t.cv.map(v => this.fvName(v))].join('#') + (t.nest ? t.nest + t.rhs.map(p => p.v).join('#') : ''), T = [], ops = new Map();
      for (const tk of cut) for (const t of this.czCoTerm(tk.replace(/\s*([@|]|#+)\s*/g, '$1'), find)) {
        for (const p of [...t.lhs, ...t.rhs]) if (!facs.includes(p.v)) throw new Error(cts.has(p.v) ? p.v + ' is continuous in the model\n(test ' + p.v + '  tests its slope;  contrast group#c.' + p.v + '  tests whether its slope differs between the groups)' : 'factor ' + p.v + ' not found in list of covariates');
        for (const v of t.cv) if (!cts.has(v)) throw new Error('covariate ' + v + ' not found in list of covariates');
        // build .157: gw.region@conflict pw.region is an error in Stata 19: one operator for each factor
        for (const p of t.lhs) if (p.op) { if (ops.has(p.v) && ops.get(p.v) !== p.op) throw new Error(p.v + ':  factor variable coding operator conflict\n(one contrast command takes one operator for each factor: type the contrasts as two commands)'); ops.set(p.v, p.op); }
        t.key = nameOf(t); const last = T[T.length - 1]; if (t.user && last && last.user && last.key === t.key) { last.user.push(...t.user); continue; } T.push(t);
      }
      // the margin of a cell (x: a level for each factor of the term) as a combination of the coefficients; cv: of the intercepts, or of the slope of the variables in cv
      const rows0 = []; for (let i = 0; i < e.sample.length; i++) if (e.sample[i]) rows0.push(i); const wOf = i => (e.w ? e.w[i] : 1), empt = !rew ? [] : e.cols.filter(c => { const F = (c.parts || []).filter(p => p.f).map(p => [this.ceFac(p.v).a, p.code]); return F.length > 1 && !rows0.some(i => F.every(([a, z]) => a[i] === z)); }), cvk = ps => ps.filter(p => !p.f).map(p => p.v).sort().join('#'), cache = new Map();
      const frq = (ps, sub) => { const k = ps.map(p => p.v + '=' + p.code).sort().join('|') + (sub ? '@' + sub.k : ''); if (cache.has(k)) return cache.get(k); const A = ps.map(p => [this.ceFac(p.v).a, p.code]); let t = 0, n = 0; for (const i of sub ? sub.r : rows0) { const w = wOf(i); n += w; if (A.every(([a, z]) => a[i] === z)) t += w; } const o = n ? t / n : NaN; cache.set(k, o); return o; };
      const cross = L => L.reduce((t, l) => t.flatMap(a => l.map(b => [...a, b])), [[]]), hits = (c, x) => c.parts.every(p => !p.f || x[p.v] === p.code);
      const margin = (x, cv) => { const g = new Float64Array(P), own = c => c.parts.filter(p => p.f && x[p.v] === undefined); let grid = null, sub = null;
        if (rew && empt.length) { if (obs) { const F = Object.keys(x).map(v => [this.ceFac(v).a, x[v]]); sub = { k: Object.keys(x).map(v => v + x[v]).join('|'), r: rows0.filter(i => F.every(([a, z]) => a[i] === z)) }; }
          else { const O = [...new Set(empt.flatMap(c => own(c).map(p => p.v)))]; grid = cross(O.map(lev)).map(q => { const z = { ...x }; O.forEach((v, i) => { z[v] = q[i]; }); return z; }).filter(z => !empt.some(c => hits(c, z))); grid.O = O; if (!grid.length) grid = null; } }
        e.cols.forEach((c, r) => { if (!c.parts || c.eq || cvk(c.parts) !== cv || c.parts.some(p => p.f && x[p.v] !== undefined && x[p.v] !== p.code)) return; const o = own(c); if (!o.length) { g[r] = 1; return; }
          if (obs) { g[r] = frq(o, sub); return; } const inG = grid ? o.filter(p => grid.O.includes(p.v)) : [], ou = grid ? o.filter(p => !grid.O.includes(p.v)) : o; g[r] = ou.reduce((t, p) => t / lev(p.v).length, 1) * (inG.length ? grid.filter(z => inG.every(p => z[p.v] === p.code)).length / grid.length : 1); });
        return g; };
      const alias = on('noestimcheck', 5) ? [] : this.ceAlias(e), est = g => alias.every(q => { let z = 0; for (const [r, a] of q.a) z += a * g[r]; return Math.abs(g[q.j] - z) <= 1e-5 * (1 + Math.abs(z)); });
      const wald = R => this.czCoTest(e, R, df);
      let m0 = 0; for (const t of T) {
        const cv = t.cv.slice().sort().join('#'), rl = t.rhs.map(p => { const L = lev(p.v); if (!p.only) return L; const o = L.filter(c => p.only.includes(c)); if (!o.length) throw new Error(p.only.join(' ') + ' is not a level of ' + p.v + ' in the estimation sample'); return o; }), RC = cross(rl), lab = (v, c) => String(this.ceLevLab(v, c)); t.rows = [];
        const add = (g, atoms, unit, one) => { const b = g.reduce((a, v, r) => a + v * e.b[r], 0); t.rows.push({ g, b, ok: est(g), atoms, unit, one }); };
        if (t.user) { const L = cross(t.lhs.map(p => lev(p.v))), M = L.map(q => { const x = {}; t.lhs.forEach((p, i) => { x[p.v] = q[i]; }); return margin(x, cv); });
          t.user.forEach((w, i) => { if (w.length > L.length) throw new Error('{' + t.key + ' …} has ' + w.length + ' numbers for ' + L.length + (t.lhs.length > 1 ? ' cells' : ' levels')); const sm = w.reduce((a, b) => a + b, 0); if (!on('lincom', 4) && Math.abs(sm) > 1e-6 * Math.max(...w.map(Math.abs), 1e-300)) throw new Error('the numbers of {' + t.key + ' …} sum to ' + this.stataG(sm) + ', not to 0 (option lincom allows it)');
            const g = new Float64Array(P); w.forEach((c, j) => { if (c) for (let r = 0; r < P; r++) g[r] += c * M[j][r]; }); add(g, t.lhs.map(() => '(' + (i + 1) + ')'), i, true); }); t.ind = true; }
        else { t.ind = t.lhs.every(p => p.op); const some = t.lhs.some(p => p.op), OP = q0 => t.lhs.map((p, k) => { const L = q0 ? q0[k] : lev(p.v), wt = L.map(c => frq([{ v: p.v, code: c }])); let bs = this.ceBaseOf(e, p.v, lev(p.v)); if (p.base !== undefined) bs = p.base === 'first' ? L[0] : p.base === 'last' ? L[L.length - 1] : p.base[0] === '#' ? L[Number(p.base.slice(1)) - 1] : Number(p.base); else if (!L.includes(bs)) bs = L[0]; if (L.length < 2) return { L, C: [] }; return { L, C: this.czCoOp(p, L, L.map(c => lab(p.v, c)), wt, bs) }; }), full = OP(null);
          if (t.nest !== '|' && full.some(o => !o.C.length)) throw new Error(t.lhs[full.findIndex(o => !o.C.length)].v + ' has one level in the estimation sample');
          // nested: the levels of a that b holds; the rows run over the contrasts first, then over the levels of b
          const S = RC.map(rc => { const x0 = {}; t.rhs.forEach((p, i) => { x0[p.v] = rc[i]; }); let O = full; if (t.nest === '|') { const F = t.rhs.map((p, i) => [this.ceFac(p.v).a, rc[i]]), rr = rows0.filter(i => F.every(([a, z]) => a[i] === z)); O = OP(t.lhs.map(p => { const a = this.ceFac(p.v).a, st = new Set(rr.map(i => a[i])); return lev(p.v).filter(c => st.has(c)); })); }
            const cells = cross(O.map(o => o.L.map((c, i) => i))), M = cells.map(q => { const x = { ...x0 }; t.lhs.forEach((p, k) => { x[p.v] = O[k].L[q[k]]; }); return margin(x, cv); }); return { O, cells, M, rc }; });
          const combos = t.nest === '|' ? null : cross(full.map(o => o.C.map((_, i) => i))), emit = (z, q, zi) => { const g = new Float64Array(P); z.cells.forEach((cl, j) => { let c = 1; for (let k = 0; k < q.length && c; k++) c *= z.O[k].C[q[k]].c[cl[k]]; if (c) for (let r = 0; r < P; r++) g[r] += c * z.M[j][r]; });
            const rl2 = z.rc.map((c, i) => lab(t.rhs[i].v, c)), un = t.lhs.map((p, k) => (p.op ? z.O[k].C[q[k]].l : some ? '(joint)' : '')).filter(Boolean); add(g, [...q.map((i, k) => z.O[k].C[i].l), ...rl2], t.lhs.map((p, k) => (p.op ? q[k] : '')).join(',') + '|' + zi, t.ind); t.rows[t.rows.length - 1].ua = [...un, ...rl2]; };
          if (combos) for (const q of combos) S.forEach((z, zi) => emit(z, q, zi)); else S.forEach((z, zi) => cross(z.O.map(o => o.C.map((_, i) => i))).forEach(q => emit(z, q, zi))); }
        if (!t.rows.length) throw new Error(t.key + ': nothing to compare'); if (t.rows.every(r => r.g.every(v => Math.abs(v) < 1e-12))) throw new Error(t.key + ' is not a term of the last model, so there is no effect of it to test'); m0 += t.rows.length;
        t.units = []; const at = new Map(); for (const r of t.rows) { if (!at.has(r.unit)) { at.set(r.unit, t.units.length); t.units.push({ atoms: r.ua || r.atoms, R: [], one: r.one }); } t.units[at.get(r.unit)].R.push(r); }
        for (const u of t.units) u.w = wald(u.R); t.joint = t.units.length > 1 ? wald(t.rows) : null;
      }
      // the adjusted tests and intervals of the single contrasts
      const D = E.gmLib.dist, al = 1 - lvl / 100, tQ = p => (df ? D.qt(p, df) : D.qnorm(p)); for (const t of T) { const m = all ? m0 : t.rows.length, d = mc === 'scheffe' ? (t.joint || t.units[0].w).df || 1 : 0, crit = mc === 'bonferroni' ? tQ(1 - al / (2 * m)) : mc === 'sidak' ? tQ(1 - (1 - Math.pow(1 - al, 1 / m)) / 2) : mc === 'scheffe' ? Math.sqrt(df ? d * D.qf(1 - al, d, df) : D.qchisq(1 - al, d)) : tQ(1 - al / 2);
        const adj = (p, st) => (mc === 'bonferroni' ? Math.min(1, m * p) : mc === 'sidak' ? Math.min(1, -Math.expm1(m * Math.log1p(-p))) : mc === 'scheffe' ? df ? E.pF(st * st / d, d, df) : E.pChi2(st * st, d) : p);
        for (const r of t.rows) { r.se = Math.sqrt(this.ceQuad(e.V, r.g)); r.t = r.b / r.se; r.p = adj(df ? E.pT(r.t, df) : E.pZ(r.t), r.t); r.lo = r.b - crit * r.se; r.hi = r.b + crit * r.se; } for (const u of t.units) if (u.one && !u.w.nt) u.pa = u.R[0].p; }
      const allR = T.flatMap(t => t.rows), ov = on('overall', 4) ? wald(allR) : null, ef = [['or', 2, 'Odds ratio'], ['irr', 3, 'IRR'], ['rrr', 3, 'RRR'], ['hr', 2, 'Haz. ratio'], ['eform', 4, 'exp(b)']].find(q => on(q[0], q[1])), show = on('noeffects', 5) ? '' : on('pveffects', 2) ? 'pv' : on('cieffects', 2) ? 'ci' : on('effects', 3) ? 'effects' : mc !== 'noadjust' || T.some(t => t.ind) ? 'ci' : '', typed = on('effects', 3) || on('pveffects', 2) || on('cieffects', 2) || mc !== 'noadjust';
      const TE = T.filter(t => typed || t.ind), out = ['', 'Contrasts of marginal linear predictions', '', ...(rew ? ['Margins:     as' + (obs ? 'observed' : 'balanced'), 'Empty cells: reweight'] : ['Margins: as' + (obs ? 'observed' : 'balanced')]), ...(on('nowald', 6) ? [] : this.czCoWald(T, { df, ov, mc, noat: on('noatlevels', 4), eq: e.me ? e.depvar : '' })), ...(show ? this.czCoEff(TE, { df, mc, lvl, show, ef: ef ? ef[2] : '', sort: on('sort', 4), eq: e.me ? e.depvar : '' }) : [])];
      const hole = c => { const F = (c.parts || []).filter(p => p.f).map(p => [this.ceFac(p.v).a, p.code]); return F.length > 1 && !rows0.some(i => F.every(([a, z]) => a[i] === z)); }, nt = rew || !e.cols.some(hole) ? null : T.find(t => t.lhs.length === 1 && !t.rhs.length && !t.cv.length && t.units.some(u => u.w.nt)); if (nt) out.push(...this.xtWrap('(not testable: a combination of levels has no observations, so its share of the averages is unknown.  contrast ' + nt.key + ', emptycells(reweight)  averages the combinations there are)'));
      const e0 = this._cpR = { k_terms: T.length, level: lvl, ...(df ? { df_r: df } : {}), cmd: 'contrast', cmdline: s, est_cmd: e.cmd, title: 'Contrasts of marginal linear predictions', ...(rew ? { emptycells: 'reweight' } : {}), ...(mc !== 'noadjust' ? { mcmethod: mc } : {}), margin_method: obs ? 'asobserved' : 'asbalanced' }; if (e.cmdline) e0.est_cmdline = e.cmdline;
      const simple = T.every(t => !t.user && !t.cv.length && !t.rhs.length && t.lhs.every(p => !p.op)), v1 = T[0].lhs.map(p => p.v).join(' * ') + (T[0].rhs.length ? ' | ' + T[0].rhs.map(p => p.v).join(' * ') : ''), M1 = { r: 'trt.vs.ctrl', a: 'consec', ar: 'consec', g: 'eff', h: 'helmert', p: 'poly' }[T[0].lhs[0].op];
      const Mr = this.crM(e), KW = Mr && T.every(t => t.rows.every(r => r.ok !== false)) ? this.crKw(T, { ov }, r => Array.from(r.g).some((x, j) => Math.abs(x) > 1e-12 && !Mr.names[j] && !e.cols[j].omit) ? null : Array.from(r.g, (x, j) => [j, x]).filter(x => Math.abs(x[1]) > 1e-12 && Mr.names[x[0]])) : null, dS = T.map(t => (t.joint || (t.units[0] || {}).w || {}).df || 1);
      const rc = KW ? this.crKt(KW.rows, Mr.names, Mr.b, Mr.vm, { df, lvl, show: !!show && !(T.length > 1 && mc !== 'noadjust' && !all), mc, m: all ? m0 : T[0].rows.length, d: dS[0], ef: ef ? ef[2] : '', tests: KW.tests }) : '# in R: emmeans::contrast(emmeans::emmeans(m, …), …)';   // build .158
      return this.ceDone(s, out.join('\n'), rc, 'contrast ' + body);
    } catch (er) { return this.ceFail(String(er && er.message || er)); }
  }
  // the joint Wald test of some contrasts: R = [{ g, b, ok }]
  czCoTest(e, R, df) { const P = e.cols.length, E = this._E; if (!R.length || R.some(r => !r.ok)) return { nt: true }; const c = R.map(r => r.b), V = R.map(p => { const u = new Float64Array(P); for (let a = 0; a < P; a++) if (p.g[a]) for (let b = 0; b < P; b++) u[b] += p.g[a] * e.V[a][b]; return R.map(q => q.g.reduce((t, v, b) => t + v * u[b], 0)); }), iv = this.ceInvsym(V, 1e-10); let W = 0; for (let i = 0; i < c.length; i++) for (let j = 0; j < c.length; j++) W += c[i] * iv.inv[i][j] * c[j]; const q = iv.rank, st = df ? W / q : W; return { df: q, st: q ? st : NaN, p: q ? df ? E.pF(st, q, df) : E.pChi2(W, q) : NaN }; }
  // build .157: contrasts of margins, margins r.region or margins region, contrast ([R] margins, contrast; the layout of the Stata 19 run). The margins
  // are those of the same command without the operators; the at() values and the over() groups are kept apart (r.a@_at, r.a@g) unless they carry an
  // operator themselves, over(r.g) and contrast(atcontrast(r)), or are tested together, contrast(overjoint) and contrast(atjoint)
  czMgContrast(s, body, opt, e) {
    try {
      const OL = this.ceOptList(opt), no = w => { throw new Error(w + ' is not available with contrasts of margins here. Nothing was run.\n(margins region, at(x=(1 2)) prints the margins themselves;  margins r.region, at(x=(1 2)) compares the groups at each value)'); }, co = OL.find(o => /^contr(a(st?)?)?$/.test(o.k)), sub = co && co.v !== true ? this.ceOptList(String(co.v)) : [], has = re => sub.some(o => re.test(o.k));
      for (const k of ['dydx', 'post']) if (OL.some(o => o.k === k)) no(k + (k === 'post' ? '' : '()')); if (OL.some(o => /^mcomp/.test(o.k))) no('mcompare()'); if (e.svy) no('svy');
      const bad = sub.find(o => !/^(eff(e(c(ts?)?)?)?|cieff(e(c(ts?)?)?)?|pveff(e(c(ts?)?)?)?|nowald|overall|noatlevels|overjoint|atjoint|predictjoint|atcontr(a(st?)?)?)$/.test(o.k)); if (bad) no('contrast(' + bad.k + ')'); const term = k => this.czCoTerm(k, v => this.ceMvar(v) || v), weighted = p => { if (/w$/.test(p.op || '')) no(p.op + '.'); return p; };
      // over(): its variables, each with its operator; at() sets with contrast(atcontrast(op))
      const ovO = OL.find(o => o.k === 'over'), over = ovO && ovO.v !== true ? String(ovO.v).trim().split(/\s+/).map(k => { const q = term(k); if (q.length !== 1 || q[0].lhs.length !== 1 || q[0].rhs.length || q[0].cv.length || q[0].user) throw new Error('over(' + ovO.v + ') invalid'); return weighted(q[0].lhs[0]); }) : [], atO = OL.some(o => o.k === 'at'), acO = sub.find(o => /^atcontr/.test(o.k)); if (over.length && atO) no('at() together with over()');
      if (has(/^overjoint$/) && !over.length) throw new Error('contrast(overjoint) needs over()'); if ((has(/^atjoint$/) || acO) && !atO) throw new Error('contrast(' + (acO ? 'atcontrast()' : 'atjoint') + ') needs at()'); let atOp = null; if (acO) { const x = String(acO.v === true ? '' : acO.v).trim().replace(/\._at$/, '').replace(/\.$/, ''); if (!x) throw new Error('atcontrast() needs an operator, as in  contrast(atcontrast(r))'); atOp = weighted(this.czCoTerm(x + '._at', () => '_at')[0].lhs[0]); }
      const im = body.match(/(^|\s)(if|in)\s[\s\S]*$/), tail = im ? im[0] : '', toks = body.slice(0, body.length - tail.length).trim().split(/\s+/).filter(Boolean); if (!toks.length && !atOp && !has(/^atjoint$/) && !over.some(p => p.op) && !has(/^overjoint$/)) throw new Error('margins, contrast needs the factors to compare, as in  margins r.region');
      const T = toks.length ? toks.flatMap(term) : [{ lhs: [], rhs: [], cv: [] }]; for (const t of T) { if (t.cv.length || t.user || t.nest === '|') no(t.user ? '{ }' : t.nest === '|' ? '|' : 'c.' + t.cv[0]); if (t.rhs.some(p => p.only)) no('a chosen level after @'); t.lhs.forEach(weighted); }
      const plain = 'margins ' + (toks.length ? T.map(t => [...t.lhs, ...t.rhs].map(p => 'i.' + p.v).join('#')).join(' ') : '') + tail, oth = OL.filter(o => o !== co).map(o => o === ovO ? 'over(' + over.map(p => p.v).join(' ') + ')' : o.k + (o.v === true ? '' : '(' + o.v + ')')).join(' ');
      return this.ceMargins(plain + (oth ? ', ' + oth : ''), (e1, o) => {
        const df = o.df, E = this._E, P = e.cols.length, nAt = o.atSets.length, nPr = o.preds.length, lab = (p, c) => p.at || p.pr ? String(c) : String(this.ceLevLab(p.v, c)), cross = L => L.reduce((a, l) => a.flatMap(x => l.map(y => [...x, y])), [[]]), crit = E.critInv(1 - o.lvl / 100, df), uniq = a => [...new Set(a)];
        const lev = p => p.at || p.pr ? Array.from({ length: p.at ? nAt : nPr }, (_, i) => i + 1) : p.ov !== undefined ? uniq(o.overCells.map(c => c.c[p.ov])).sort((x, y) => typeof x === 'number' && typeof y === 'number' ? x - y : String(x) < String(y) ? -1 : 1) : o.mterms.flatMap(m => m.vars.includes(p.v) ? [uniq(m.cells.map(c => c[m.vars.indexOf(p.v)]))] : [])[0];
        const atD = nAt > 1 ? { v: '_at', at: true, ...(atOp ? { op: atOp.op, base: atOp.base } : {}) } : null; if (!atD && (atOp || has(/^atjoint$/))) throw new Error('contrast(' + (atOp ? 'atcontrast()' : 'atjoint') + ') needs two or more sets of values in at()'); const ovD = over.map((p, i) => ({ ...p, ov: i })), jo = has(/^overjoint$/), ja = has(/^atjoint$/), jp = has(/^predictjoint$/), prD = nPr > 1 ? { v: '_predict', pr: true } : null; if (jp && !prD) throw new Error('contrast(predictjoint) needs several outcomes or predict() options');
        T.forEach((t, ti) => { const mt = toks.length ? o.mterms[ti] : null, mv = [...t.lhs, ...t.rhs], res = o.results.filter(q => (q.mt || null) === mt);
          // the dimensions of the contrast: those compared (or tested together) first, then those that are kept apart
          const A = [...(prD && jp ? [prD] : []), ...(atD && (atOp || ja) ? [atD] : []), ...ovD.filter(p => p.op || jo), ...t.lhs], B = [...(prD && !jp ? [prD] : []), ...(atD && !(atOp || ja) ? [atD] : []), ...ovD.filter(p => !(p.op || jo)), ...t.rhs], some = A.some(p => p.op), k = A.length, all = [...A, ...B];
          const get = c => { const ai = all.findIndex(p => p.at), pi = all.findIndex(p => p.pr), oc = ovD.map(p => c[all.indexOf(p)]), cell = mv.map(p => c[all.indexOf(p)]); return res.find(q => (ai < 0 || q.ai === c[ai] - 1) && (pi < 0 || q.pi === c[pi] - 1) && (!oc.length || o.overCells[q.oi].c.every((x, i) => x === oc[i])) && (!mt || q.cell.every((x, i) => x === cell[i]))); };
          t.key = A.map(p => p.v).join('#') + (B.length ? '@' + B.map(p => p.v).join('#') : ''); t.ind = A.every(p => p.op); t.rows = []; t.units = [];
          const O = A.map(p => { const L = lev(p); if (L.length < 2) throw new Error(p.v + ' has one level in the estimation sample'); let bs = p.at || p.pr || p.ov !== undefined && !e.cols.some(c => (c.parts || []).some(q => q.f && q.v === p.v)) ? L[0] : this.ceBaseOf(e, p.v, L); if (p.base !== undefined) bs = p.base === 'first' ? L[0] : p.base === 'last' ? L[L.length - 1] : p.base[0] === '#' ? L[Number(p.base.slice(1)) - 1] : Number(p.base); if (!L.includes(bs)) throw new Error('level ' + p.base + ' of ' + p.v + ' not found'); return { L, C: this.czCoOp(p, L, L.map(c => lab(p, c)), L.map(() => 1), bs) }; });
          const Z = cross(B.map(lev)).filter(z => !ovD.length || o.overCells.some(oc => ovD.every((p, i) => { const q = B.indexOf(p); return q < 0 || oc.c[i] === z[q]; })));
          for (const q of cross(O.map(x => x.C.map((_, i) => i)))) Z.forEach((z, zi) => { const g = new Float64Array(P), ks = []; let b = 0, ok = true; for (const cl of cross(O.map(x => x.L.map((_, i) => i)))) { let c = 1; for (let i = 0; i < k; i++) c *= O[i].C[q[i]].c[cl[i]]; if (!c) continue; const m = get([...cl.map((x, i) => O[i].L[x]), ...z]); if (!m || m.ne) { ok = false; continue; } b += c * m.m; ks.push([m, c]); for (let r = 0; r < P; r++) g[r] += c * m.g[r]; }
            const rl = z.map((c, i) => lab(B[i], c)), se = Math.sqrt(this.ceQuad(e.V, g)), tv = b / se, unit = A.map((p, i) => (p.op ? q[i] : '')).join(',') + '|' + zi, row = { ks, g, b, ok, atoms: [...q.map((i, j) => O[j].C[i].l), ...rl], z, se, t: tv, p: df ? E.pT(tv, df) : E.pZ(tv), lo: b - crit * se, hi: b + crit * se }; t.rows.push(row);
            let u = t.units.find(x => x.k === unit); if (!u) { u = { k: unit, atoms: [...A.map((p, i) => (p.op ? O[i].C[q[i]].l : some ? '(joint)' : '')).filter(Boolean), ...rl], R: [], one: t.ind }; t.units.push(u); } u.R.push(row); });
          for (const u of t.units) u.w = this.czCoTest(e, u.R, df); t.joint = t.units.length > 1 ? this.czCoTest(e, t.rows, df) : null; t.rhs = B; t.A = A; t.O = O; });
        const show = has(/^eff/) ? 'effects' : has(/^pv/) ? 'pv' : has(/^ci/) || T.some(t => t.ind) ? 'ci' : '', typed = has(/eff/), title = 'Contrasts of ' + (/^Adjusted/.test(o.title) ? 'adjusted predictions' : 'predictive margins'), pr = o.preds[0], vce = this.ceMarginsText(e, o).split('\n')[1] || '', ov = has(/^overall$/) ? this.czCoTest(e, T.flatMap(t => t.rows), df) : null, TE = T.filter(t => typed || t.ind);
        const out = [title + ('Number of obs = ' + this.fmtN(o.nObs)).padStart(78 - title.length), ...(vce ? [vce] : []), '', ...(nPr > 1 ? o.preds.map((p, k) => String(k + 1).padStart(String(nPr).length) + '._predict: ' + p.lab + ', predict(' + p.opt + ')') : ['Expression: ' + pr.lab + ', predict(' + pr.opt + ')']), ...(o.overVars.length ? ['Over:       ' + o.overVars.join(' ')] : []), ...this.ceAtLegend(o), ...(has(/^nowald$/) ? [] : this.czCoWald(T, { df, ov, mc: 'noadjust', noat: has(/^noatlevels$/) })), ...(show ? this.czCoEff(TE, { df, mc: 'noadjust', lvl: o.lvl, show, ef: '', delta: true }) : [])];
        this._cpR = { k_terms: T.length, level: o.lvl, ...(df ? { df_r: df } : {}), N: o.nObs, cmd: 'contrast', cmdline: s, est_cmd: e.cmd, title };
        // what marginsplot draws: the contrasts, not the margins of an earlier command
        const t0 = T[0], ai = t0.rhs.findIndex(p => p.at), pi = t0.rhs.findIndex(p => p.pr), dm = [...t0.A.map((p, i) => [p, i]), ...t0.rhs.map((p, i) => [p, t0.A.length + i])].filter(([p, i]) => !(p.at || p.pr) || i < t0.A.length), cdims = dm.map(([p, i]) => ({ n: p.v, fac: true, f: q => q.atoms[i], l: x => String(x).replace(/^\((.*)\)$/, '$1') })); cdims.key = t0.A.map(p => p.v).join('#'); cdims.atOp = ai < 0; cdims.prOp = pi < 0;
        this._mgNative = s; this._mgNativeL = this._ceLast; this._mgData = { s, e, o: { ...o, title, cdims, mterms: T.map(t => ({ vars: t.A.map(p => p.v) })), results: t0.rows.map(r => ({ m: r.b, se: r.se, lo: r.lo, hi: r.hi, ne: !r.ok, atoms: r.atoms, ai: ai < 0 ? 0 : r.z[ai] - 1, pi: pi < 0 ? 0 : r.z[pi] - 1 })) } };
        return this.ceDone(s, out.join('\n'), this.czMgR(T, o, e, ov) || '# contrasts of margins: marginaleffects::avg_predictions(m, variables = …, hypothesis = …) in R (this one is not written out here)', title);
      });
    } catch (er) { return this.ceFail(String(er && er.message || er)); }
  }
  // the same contrasts in R: the margins they compare, their combinations and the tests (build .158: src/console-r.js)
  czMgR(T, o, e, ov) {
    const use = [...new Set(T.flatMap(t => t.rows.flatMap(r => r.ks.map(k => k[0]))))]; if (use.some(m => m.ne) || T.some(t => t.rows.some(r => !r.ok))) return ''; const F = this.crMgF(e, o, use), W = F && this.crKw(T, { ov }, r => r.ks.map(([m, c]) => [use.indexOf(m), c]));
    return W ? [...F.L, this.crKt(W.rows, null, 'f(b)', 'Vm', { df: o.df, lvl: o.lvl, show: true, tests: W.tests })].join('\n') : '';
  }
  // pwcompare in R: the margins as combinations of the coefficients, then the pairs
  czPwR(e, Lm, lab, o) {
    const M = this.crM(e), use = e.cols.map((_, j) => j).filter(j => Lm.some(g => Math.abs(g[j]) > 1e-14)); if (!M || use.some(j => !M.names[j]) || Lm.length > 60) return '# in R: pairs(emmeans::emmeans(m, …))';
    const S = 'L[, j] %*% (' + M.vm + ')[j, j] %*% t(L[, j])';
    return ['# the margins: every other factor of the model with equal weights', 'L <- rbind(' + Lm.map((g, i) => JSON.stringify(lab[i]) + ' = c(' + use.map(j => this.crFr(g[j])).join(', ') + ')').join(', ') + '); j <- colnames(L) <- c(' + use.map(j => JSON.stringify(M.names[j])).join(', ') + ')', 'M <- drop(L %*% (' + M.b + ')[j]); S <- L %*% (' + M.vm + ')[j, j] %*% t(L)', this.crPairs({ ...o, lab: lab[o.base] })].join('\n').replace(S, S);
  }
  // the table of the tests. A label is measured in bytes there, as Stata does (an en dash counts 3), so the column may be wider than it needs to be
  czCoWald(T, o) {
    const R = this.czR, f4 = v => (Number.isFinite(v) ? v.toFixed(4) : '.'), by = t => { let n = 0; for (const c of String(t)) { const k = c.codePointAt(0); n += k < 128 ? 1 : k < 2048 ? 2 : k < 65536 ? 3 : 4; } return n; }, cut = (t, w) => (t.length <= w ? t : t.slice(0, w - 2) + '..'), one = t => t.units.length === 1, adj = o.mc !== 'noadjust' && T.some(t => t.units.some(u => u.one));
    const W = Math.max(12, Math.min(adj ? 32 : 43, Math.max(...T.flatMap(t => [by(t.key), ...(one(t) || o.noat && t.rhs.length ? [] : t.units.map(u => by(u.atoms.join(' ')) + 1))])))), body = adj ? 45 : 34, line = '-'.repeat(W + 2 + body), sep = '-'.repeat(W + 1) + '+' + '-'.repeat(body), BL = ' '.repeat(W + 1) + '|', ML = { bonferroni: 'Bonferroni', sidak: 'Sidak', scheffe: 'Scheffe' }[o.mc];
    const num = (w, pa) => (w.nt ? '  (not testable)' : R(w.df, 11) + R(Number.isFinite(w.st) ? w.st.toFixed(2) : '.', 12) + R(f4(w.p), 11) + (pa !== undefined && adj ? R(f4(pa), 11) : '')), row = (l, x) => R(cut(l, W - 1), W - 1) + '  |' + x, out = ['', line, ...(adj ? [BL + R(ML, body)] : []), BL + R('df', 11) + R(o.df ? 'F' : 'chi2', 12) + R(o.df ? 'P>F' : 'P>chi2', 11) + (adj ? R(o.df ? 'P>F' : 'P>chi2', 11) : ''), sep, ...(o.eq ? [this.czNm(o.eq, W).padEnd(W + 1) + '|'] : [])];
    T.forEach((t, k) => { if (k) out.push(BL); if (one(t)) { out.push(R(cut(t.key, W), W) + ' |' + num(t.units[0].w, t.units[0].pa)); return; } if (o.noat && t.rhs.length) { out.push(R(cut(t.key, W), W) + ' |' + num(t.joint)); return; }
      out.push(R(cut(t.key, W), W) + ' |'); for (const u of t.units) out.push(row(u.atoms.join(' '), num(u.w, u.pa))); out.push(row('Joint', num(t.joint))); });
    if (o.ov) out.push(BL, R('Overall', W) + ' |' + num(o.ov)); if (o.df) out.push(BL, R('Denominator', W) + ' |' + R(Number.isInteger(o.df) ? o.df : this.stataG(o.df), 11)); out.push(line);
    if (o.mc !== 'noadjust') { let l = 'Note:'; for (const w of (ML + '-adjusted p-values are reported for tests on individual contrasts only.').split(' ')) { if ((l + ' ' + w).length > line.length) { out.push(l); l = '      ' + w; } else l += ' ' + w; } out.push(l); }
    return out;
  }
  // build .163: the name of a variable that is too long for its column is shortened as Stata does, party_ident~y (a level's label ends in ..)
  czNm(t, w) { const m = /^(.*?)([#@|]*)$/.exec(t); return t.length <= w ? t : this.abbr(m[1], w - m[2].length) + m[2]; }
  // the table of the single contrasts. A row's label on one line where the table stays within 79 characters, else a line for each part
  czCoEff(T, o) {
    const R = this.czR, G = v => this.stataG(v), cut = (t, w) => (t.length <= w ? t : t.slice(0, w - 2) + '..'), body = o.show === 'effects' ? 64 : o.show === 'ci' ? 48 : 39, maxW = 77 - body, ML = { noadjust: '', bonferroni: 'Bonferroni', sidak: 'Sidak', scheffe: 'Scheffe' }[o.mc], cen = (t, w) => ' '.repeat(Math.max(0, Math.floor((w - t.length) / 2))) + t, X = v => (o.ef ? Math.exp(v) : v), out = [];
    if (ML) { const W = Math.max(12, ...T.map(t => t.key.length)), line = '-'.repeat(W + 15), sp0 = ' '.repeat(W + 1) + '|'; out.push('', line, sp0 + '    Number of', sp0 + '  comparisons', '-'.repeat(W + 1) + '+' + '-'.repeat(13), ...T.map(t => R(t.key, W) + ' |' + R(this.fmtN(t.rows.length), 13)), line); }
    const full = T.flatMap(t => t.rows.map(r => r.atoms.join(' ').length + 1)), heads = T.map(t => t.key.length), mx = Math.max(...full), fit = Math.max(mx, ...heads) <= maxW, atom = Math.max(...T.flatMap(t => t.rows.flatMap(r => r.atoms.map(a => a.length + 1 <= maxW ? a.length + 1 : Math.max(...a.split(/ (?=vs )|(?<=vs) /).map(q => q.length + 1))))));
    const hs = t => t.key.split(/(?<=[#@|])/), W = Math.max(12, fit ? Math.max(mx, ...heads) : Math.min(maxW, Math.max(mx <= maxW ? mx : atom, ...T.map(t => t.key.length <= maxW ? t.key.length : Math.max(...hs(t).map(q => q.length)))))), line = '-'.repeat(W + 2 + body), sep = '-'.repeat(W + 1) + '+' + '-'.repeat(body), BL = ' '.repeat(W + 1) + '|', zc = o.df ? 't' : 'z';
    let l1 = ''; if (ML) { l1 = ' '.repeat(23); if (o.show !== 'ci') l1 = l1.padEnd(33 - Math.ceil(ML.length / 2)) + ML; if (o.show !== 'pv') l1 = l1.padEnd(o.show === 'ci' ? 28 : 44) + cen(ML, 20); }
    out.push('', line, ...(l1 ? [BL + l1] : []), ...(o.delta ? [BL + '            Delta-method'] : []), BL + R(o.ef || 'Contrast', 11) + (o.delta ? '   std. err.' : '   Std. err.') + (o.show !== 'ci' ? '      ' + zc + '    P>|' + zc + '|' : '') + (o.show !== 'pv' ? '     [' + o.lvl + '% conf. interval]' : ''), sep, ...(o.eq ? [this.czNm(o.eq, W).padEnd(W + 1) + '|'] : []));
    T.forEach((t, k) => { if (k) out.push(BL); if (t.key.length <= W) out.push(R(t.key, W) + ' |'); else { const q = hs(t); q.slice(0, -1).forEach(z => out.push(R(this.czNm(z, W + 1), W + 1) + '|')); out.push(R(this.czNm(q[q.length - 1], W), W) + ' |'); }
      // build .157: a label that is cut keeps its closing bracket (S7-labels2:3)
      for (const r of o.sort ? t.rows.slice().sort((a, b) => a.b - b.b) : t.rows) { const L = r.atoms.join(' '), one = z => R(z.length < W || !z.endsWith(')') ? cut(z, W - 1) : z.slice(0, W - 4) + '..)', W - 1) + '  |'; let last = L; if (L.length >= W) { const q = r.atoms.flatMap(a => (a.length < W ? [a] : a.split(/ (?=vs )|(?<=vs) /))); q.slice(0, -1).forEach(z => out.push(one(z))); last = q[q.length - 1]; }
        out.push(one(last) + (!r.ok ? R('.', 11) + '  (not estimable)' : R(G(X(r.b)), 11) + R(G(o.ef ? Math.exp(r.b) * r.se : r.se), 11) + (o.show !== 'ci' ? R(Number.isFinite(r.t) ? r.t.toFixed(2) : '.', 9) + R(Number.isFinite(r.p) ? r.p.toFixed(3) : '.', 8) : '') + (o.show !== 'pv' ? R(G(X(r.lo)), o.show === 'ci' ? 14 : 13) + R(G(X(r.hi)), 12) : ''))); } });
    out.push(line); return out;
  }

  // ---------- anova with covariates and interactions (anova y a##c.x, anova y a##b c.x) ([R] anova) ----------
  // partial sums of squares: each term's columns (factors in effect coding, so a main effect averages over the levels of the
  // factors it interacts with) tested in the full model, as Stata does; with a#c.x in the model, a is compared at x = 0
  czAnova(s, toks) {
    const f = this.czAnovaFit(s), sp0 = this.ceSpecOf(s), { e, T, tss, rss, K, dfR, D } = f, txt = this.asAnovaText(T, tss - rss, K - 1, rss, dfR); this._ceE = e; this._ceLast = { kind: 'ce', cmd: 'anova' }; this._cpR = null;
    return this.ceDone(s, (e.sumw ? '(sum of wgt is ' + e.sumw + ')\n' : '') + txt.replace(/\n+$/, ''), this.crIf(this.crAnova(D.dep, D.terms.map(t => { const n = new Map(); for (const p of t.parts) { const x = p.f ? 'factor(' + this.cdRq(p.v) + ')' : this.cdRq(p.v); n.set(x, (n.get(x) || 0) + (p.f ? 0 : 1)); } return [...n].map(([x, c]) => (c > 1 ? 'I(' + x + '^' + c + ')' : x)).join(':'); }), sp0 && sp0.wv ? { w: sp0.wv, wt: sp0.wt, mw: f.mw } : {}), sp0.ifs), 'Analysis of variance · N = ' + this.fmtN(e.N));
  }
  // build .154: the sums of squares with their terms, kept in e() for test after anova and for regress, which shows the same model;
  // analytic and frequency weights
  czAnovaFit(s) {
    const sp = this.ceSpecOf(s); if (sp.wt === 'pw' || sp.wt === 'iw') throw new Error((sp.wt === 'pw' ? 'p' : 'i') + 'weights not allowed');
    const pre = t => t.split(/(##?)/).map(q => /^#/.test(q) || /^[a-z]+\w*\./i.test(q) ? q : 'i.' + q).join('');
    sp.toks = [sp.toks[0], ...sp.toks.slice(1).flatMap(t => /[*?~]|^[A-Za-z_]\w*-[A-Za-z_]\w*$/.test(t) ? this.cxVarlist(t).vars : [t]).map(pre)]; sp.OL = [];
    const D = this.ceDesign(sp, { cons: true }), n = D.y.length, terms = D.terms, lv = {}, f2 = v => this.ceFac(v).a, sw = D.w ? D.w.reduce((t, v) => t + v, 0) : n, W = D.w ? Float64Array.from(D.w, v => sp.wt === 'fw' ? v : v * n / sw) : null, wi = i => W ? W[i] : 1, N = sp.wt === 'fw' ? sw : n;
    for (const t of terms) for (const p of t.parts) if (p.f && !lv[p.v]) { const st = new Set(D.rows.map(i => f2(p.v)[i])); lv[p.v] = [...st].sort((a, b) => typeof a === 'number' && typeof b === 'number' ? a - b : String(a) < String(b) ? -1 : 1); }
    const cols = [{ t: -1, f: () => 1 }]; terms.forEach((t, ti) => { let cs = [() => 1]; for (const p of t.parts) { const old = cs; if (!p.f) { const a = this.ceNumA(p.v); cs = old.map(g => i => g(i) * a[i]); } else { const a = f2(p.v), L = lv[p.v], last = L[L.length - 1]; cs = L.slice(0, -1).flatMap(x => old.map(g => i => g(i) * (a[i] === x ? 1 : a[i] === last ? -1 : 0))); } } cs.forEach(f => cols.push({ t: ti, f })); });
    const K = cols.length, qr = this._E.lsqQR(K), Z = D.rows.map(i => Float64Array.from(cols, c => c.f(i))); Z.forEach((x, i) => qr.add(x, D.y[i], wi(i))); const q = qr.solve(1e-10);
    if (q.aliased && q.aliased.length) throw new Error('this design has empty cells or terms that repeat one another; partial sums of squares for it are not available here. Nothing was run.');
    let yb = 0; D.y.forEach((v, i) => { yb += wi(i) * v / N; }); let rss = 0, tss = 0; Z.forEach((x, i) => { let t = D.y[i]; for (let j = 0; j < K; j++) t -= x[j] * q.b[j]; rss += wi(i) * t * t; tss += wi(i) * (D.y[i] - yb) ** 2; });
    const dfR = N - K; if (!(dfR > 0)) throw new Error('insufficient observations'); const s2 = rss / dfR;
    const T = terms.map((t, ti) => { const js = cols.map((c, j) => j).filter(j => cols[j].t === ti), iv = this.ceInvsym(js.map(a => js.map(b => q.inv[a][b])), 1e-12); let ss = 0; js.forEach((a, x) => js.forEach((b, y) => { ss += q.b[a] * iv.inv[x][y] * q.b[b]; })); const F = ss / js.length / s2; return [t.parts.map(p => p.v).join('#'), ss, js.length, F, this._E.pF(F, js.length, dfR)]; });
    const e = this.czAnovaE(s, sp, D, W, N); e.aov = { T, terms: terms.map(t => t.parts.map(p => p.v)) };
    if (sp.wt && sp.wt !== 'fw') e.sumw = (v => Number.isInteger(v) ? this.fmtN(v) : this.stataG(v))(Number(sw.toPrecision(Math.max(4, Math.floor(Math.log10(sw)) + 1))));   // build .154: anova prints the sum in 6 columns (228.1, 5,419), regress with 9 digits
    return { e, T, tss, rss, K, dfR, D, mw: sw / n };
  }
  // the model behind an anova as e(), for pwcompare, margins, lincom, predict and regress
  czAnovaE(s, sp, D, W, N) {
    const k = D.est.length, n = N || D.y.length, wi = i => W ? W[i] : 1, qr = this._E.lsqQR(k); D.X.forEach((x, i) => qr.add(x, D.y[i], wi(i))); const q = qr.solve(1e-11); let rss = 0, yb = 0, tss = 0; D.y.forEach((v, i) => { yb += wi(i) * v / n; });
    D.X.forEach((x, i) => { let t = D.y[i]; for (let j = 0; j < k; j++) t -= x[j] * q.b[j]; rss += wi(i) * t * t; tss += wi(i) * (D.y[i] - yb) ** 2; }); const s2 = rss / (n - k);
    const e = { cmd: 'anova', rcode: 'm <- lm(', rc0: 'm <- lm(y ~ 1, data = df)\nsummary(m)', wname: sp.wv || '', title: 'Analysis of variance', depvar: D.dep, ...this.ceMakeE(D, Float64Array.from(q.b), q.inv.map(r => Float64Array.from(r, v => v * s2))), N: n, df_r: n - k, rank: k, family: 'gaussian', link: 'identity', sample: D.sample, w: W ? (() => { const a = new Float64Array(this._raw.n); D.rows.forEach((i, r) => { a[i] = W[r]; }); return a; })() : null, wtype: sp.wt === 'fw' ? 'fweight' : sp.wt ? 'aweight' : '', vce: 'ols', vcetype: '', level: 95, notes: [], rss, mss: tss - rss, rmse: Math.sqrt(s2), ll: -0.5 * n * (Math.log(2 * Math.PI) + Math.log(rss / n) + 1), ll0: -0.5 * n * (Math.log(2 * Math.PI) + Math.log(tss / n) + 1) };
    e.head = this.ceAovHead(e.mss, rss, k - 1, n - k, n); return e;
  }
  // an anova fitted by the Tests page: its e() is worked out when a later command asks for it
  czAnovaLazy(cmdline) { try { return this.czAnovaFit(cmdline).e; } catch (er) { return null; } }
  // build .154: test term after anova prints the term's row of the anova table ([R] anova postestimation); false: not whole terms
  czAnovaTest(s, e) {
    const body = s.replace(/^\w+\s*/, '').trim(); if (!e.aov || !body || /[=(),\[\]]|\d\.|\bo\./.test(body)) return false;
    const T = body.split(/\s+/), key = t => t.split('#').map(q => this.cxVarFind(q.replace(/^[ic]\./i, '')) || q).sort().join('#'), hit = T.map(t => e.aov.terms.findIndex(p => p.slice().sort().join('#') === key(t))); if (hit.some(j => j < 0)) throw new Error(T[hit.findIndex(j => j < 0)] + ' is not a term of the last anova: ' + e.aov.T.map(t => t[0]).join(', '));
    if (T.length > 1) throw new Error('test after anova takes one term at a time here:  test ' + T[0] + '. Nothing was run.');
    const t = e.aov.T[hit[0]], all = this.asAnovaText([t], e.mss, e.rank - 1, e.rss, e.df_r).split('\n'), at = all.findIndex(l => /^\s+Source \|/.test(l)), pick = r => all.find(l => l.startsWith(r)), nm = String(t[0]).padStart(24) + ' |', re = 'Residual'.padStart(24) + ' |';
    this._cpR = { p: t[4], F: t[3], df: t[2], ss: t[1], rss: e.rss, df_r: e.df_r };
    return this.ceDone(s, ['', all[at], all[at + 1], pick(nm), pick(re)].join('\n'), this.crAnTest(e, hit[0]), 'test ' + t[0]);
  }

  // ---------- misstable summarize | patterns [varlist] [if], all showzeros frequency asis ([R] misstable) ----------
  // build .154: Stata's own tables (they were the Missing-data page's)
  czMisstable(s) {
    const raw = this._raw, R = this.czR, G = v => this.stataG(v), P = this.cxSplit(s), O = this.cxOpts(P.opt), T = P.toks, sub = String(T[0] || '').toLowerCase();
    const sum = /^sum(m(a(r(i(ze?)?)?)?)?)?$/.test(sub), pat = /^pat(t(e(r(ns?)?)?)?)?$/.test(sub); if (!sum && !pat) return this.ceFail('misstable: use  misstable summarize [varlist]  or  misstable patterns [varlist]' + (/^(tree|nest)/.test(sub) ? ' (' + sub + ' is not available here)' : '') + '. Nothing was run.');
    const okO = sum ? ['all', 'showzeros'] : ['frequency', 'freq', 'asis', 'bypatterns', 'bypat'], bad = Object.keys(O).find(k => !okO.includes(k)); if (bad) return this.ceFail('misstable ' + sub + ', ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.');
    const L = T.length > 1 ? this.cxVarlist(T.slice(1).join(' ')) : { vars: raw.names.slice(), bad: [] }; if (L.bad.length) return this.ceFail('variable ' + L.bad[0] + ' not found');
    let conds = []; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) return this.ceFail(r.err); conds = r.conds; }
    const mk = this.cxMaskFor(conds), rows = []; for (let i = 0; i < raw.n; i++) if (!mk || mk[i]) rows.push(i);
    const num = L.vars.filter(v => { const c = raw.cols[raw.names.indexOf(v)]; return c && c.k === 'n'; }), A = num.map(v => { const a = this.ceNumA(v), u = new Set(); let m = 0, lo = Infinity, hi = -Infinity; for (const i of rows) { const x = a[i]; if (!Number.isFinite(x)) { m++; continue; } u.add(x); if (x < lo) lo = x; if (x > hi) hi = x; } return { v, a, m, u: u.size, lo, hi, n: rows.length - m }; }), miss = A.filter(q => q.m), out = [];
    const rr = 'colSums(is.na(df[c(' + num.map(v => JSON.stringify(v)).join(', ') + ')]))';
    if (sum) {
      const show = O.all ? A : miss; if (!show.length) return this.ceDone(s, '(variables nonmissing or string)', rr, 'misstable summarize');
      const c = v => v ? this.fmtN(v) : O.showzeros ? '0' : '', q9 = v => R(v > 500 ? '>500' : this.fmtN(v), 7);
      out.push(' '.repeat(63) + 'Obs<.', ' '.repeat(48) + '+' + '-'.repeat(30), ' '.repeat(15) + '|' + ' '.repeat(32) + '| Unique', '      Variable |     Obs=.     Obs>.     Obs<.  | values        Min         Max', '  -------------+--------------------------------+' + '-'.repeat(30));
      for (const x of show) out.push(R(this.abbr(x.v, 12), 14) + ' |' + R(c(x.m), 10) + R(c(0), 10) + R(c(x.n), 10) + '  |' + q9(x.u) + R(x.n ? G(x.lo) : '', 11) + R(x.n ? G(x.hi) : '', 12)); out.push('  ' + '-'.repeat(77));
      return this.ceDone(s, out.join('\n'), rr, 'misstable summarize · ' + miss.length + ' of ' + num.length + ' with missing values');
    }
    if (!miss.length) return this.ceDone(s, '(no missing values)', rr, 'misstable patterns');
    const V = O.asis ? miss : miss.slice().sort((a, b) => a.m - b.m), cnt = new Map(); for (const i of rows) { const k = V.map(q => Number.isFinite(q.a[i]) ? 1 : 0).join(''); cnt.set(k, (cnt.get(k) || 0) + 1); }
    const fq = !!(O.frequency || O.freq), all1 = '1'.repeat(V.length), by = O.bypatterns || O.bypat, zeros = k => k.split('0').length - 1, pt = [...cnt.entries()].filter(e => e[0] !== all1).sort((a, b) => by ? zeros(a[0]) - zeros(b[0]) || b[1] - a[1] : b[1] - a[1] || (a[0] < b[0] ? 1 : -1)), full = cnt.get(all1) || 0, n = rows.length;
    const pc = k => { const v = 100 * k / n; return k && v < 1 ? '<1' : String(Math.round(v)); }, val = (k, pct) => fq ? this.fmtN(k) : pc(k) + (pct ? '%' : ''), cell = k => k.split('').map(x => '  ' + x).join(''), W = Math.max(13, 3 * V.length + 4), line = '  ------------+' + '-'.repeat(W), row = (k, m, pct) => (fq ? R(val(k), 11) + '   ' : R(val(k, pct), pct ? 10 : 9) + (pct ? '    ' : '     ')) + '|' + m;
    out.push('    Missing-value patterns', '      (1 means complete)', '', '              |   Pattern', (fq ? '  Frequency   ' : '    Percent   ') + '|' + V.map((_, j) => R(j + 1, 3)).join(''), line, row(full, cell(all1), true), '              |', ...pt.map(e => row(e[1], cell(e[0]))), line, row(n, '', true), '');
    let ln = '  Variables are  '; V.forEach((q, j) => { const t = '(' + (j + 1) + ') ' + q.v; if (ln.length + t.length + 2 > 78) { out.push(ln.replace(/\s+$/, '')); ln = ' '.repeat(17); } ln += t + '  '; }); out.push(ln.replace(/\s+$/, ''));
    return this.ceDone(s, out.join('\n'), 'mice::md.pattern(df[c(' + V.map(q => JSON.stringify(q.v)).join(', ') + ')])', 'misstable patterns · ' + (pt.length + (full ? 1 : 0)) + ' patterns');
  }

  // oneway y g, bonferroni scheffe sidak: the row mean less the column mean over its adjusted p-value ([R] oneway)
  czOnewayMc(y, g, kinds) {
    const mk = this.mask(), a = this.cxNum(y, mk), ga = this.ceFac(g).a, st = new Map(), R = this.czR; if (!a) return '';
    for (let i = 0; i < this._raw.n; i++) { if (!Number.isFinite(a[i]) || !this.ceOk(ga[i])) continue; let q = st.get(ga[i]); if (!q) st.set(ga[i], q = { n: 0, s: 0, ss: 0 }); q.n++; q.s += a[i]; }
    const lev = [...st.keys()].sort((p, q) => typeof p === 'number' && typeof q === 'number' ? p - q : String(p) < String(q) ? -1 : 1), k = lev.length; if (k < 2) return '';
    let sse = 0, N = 0; for (const q of st.values()) N += q.n; for (let i = 0; i < this._raw.n; i++) { if (!Number.isFinite(a[i]) || !this.ceOk(ga[i])) continue; const q = st.get(ga[i]); sse += (a[i] - q.s / q.n) ** 2; }
    const df = N - k, mse = sse / df, M = lev.map(x => st.get(x).s / st.get(x).n), n = lev.map(x => st.get(x).n), vl = v => (this._raw.labels || [])[this._raw.names.indexOf(v)] || v, cut8 = (x, t) => t.length <= 8 ? t : typeof x === 'number' ? t.slice(0, 8) : t.slice(0, 6) + '..', lab = lev.map(x => cut8(x, this.ceLevLab(g, x))), cen = t => ' '.repeat(Math.max(0, Math.floor((78 - t.length) / 2))) + t, out = [];   // build .154: Stata cuts a value label at 8 letters, a text with ..
    const f6 = v => String(Number(v.toPrecision(6))).replace(/^(-?)0\./, '$1.');
    for (const mc of kinds) {
      const P = new Map(this.czPairs({ M, se: (j, i) => Math.sqrt(mse * (1 / n[j] + 1 / n[i])), df, mc, alpha: 0.05 }).map(q => [q.j + ',' + q.i, q]));
      out.push('', cen('Comparison of ' + vl(y) + ' by ' + vl(g)), { bonferroni: ' '.repeat(32) + '(Bonferroni)', scheffe: ' '.repeat(34) + '(Scheffe)', sidak: ' '.repeat(35) + '(Sidak)' }[mc]);
      for (let c0 = 0; c0 < k - 1; c0 += 6) { const cs = []; for (let c = c0; c < Math.min(k - 1, c0 + 6); c++) cs.push(c);
        out.push(...(c0 ? [''] : []), 'Row Mean-|', 'Col Mean |' + cs.map(c => R(lab[c], 11)).join(''), '---------+' + '-'.repeat(11 * cs.length));
        for (let r = c0 + 1; r < k; r++) { const q = cs.filter(c => c < r).map(c => P.get(r + ',' + c)); if (r > c0 + 1) out.push('         |'); out.push(R(lab[r], 8) + ' |' + q.map(x => R(f6(x.c), 11)).join(''), '         |' + q.map(x => R(Number.isFinite(x.p) ? x.p.toFixed(3) : '.', 11)).join('')); } }
    }
    return out.join('\n');
  }

  // GM26 console models end
