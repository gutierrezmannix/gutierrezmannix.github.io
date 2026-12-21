  // GM26 console models begin
  // build .152: lincom, tnbreg, tpoisson, roctab, brier and mkspline, with the formulas of their entries in Stata's Base
  // Reference Manual (Methods and formulas) and Stata's layout. The Tests ▾ pages planned contrasts, hurdle, classification
  // and natural spline log these commands. Called from ceRun (src/console-post.js).
  czRun(s, w0) {
    if (!this._raw) return false;
    if (/^linco(m)?$/.test(w0)) return this.czLincom(s);
    if (w0 === 'tnbreg' || w0 === 'tpoisson') return this.czTrunc(s, w0);
    if (w0 === 'roctab') return this.czRoctab(s);
    if (w0 === 'brier') return this.czBrier(s);
    if (/^mkspli(ne?)?$/.test(w0)) return this.czMkspline(s);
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
    if (ef && L.k) return this.ceFail('additive constant term not allowed with ' + (eo ? eo.k : 'odds ratios') + ' option');
    const se = Math.sqrt(Math.max(0, v)), df = e.df_r > 0 ? e.df_r : 0, zc = df ? 't' : 'z', t = est / se, p = df ? this._E.pT(t, df) : this._E.pZ(t), cr = this._E.critInv(1 - lvl / 100, df), G = x => this.stataG(x), X = x => ef ? Math.exp(x) : x;
    const lo = est - cr * se, hi = est + cr * se, line = '-'.repeat(78), out = ['', ' ( 1)  ' + this.ceShowCon(e, L.g, L.k ? -L.k : 0, true), '', line,
      R(this.abbr(e.depvar, 12), 12) + ' | ' + (ef ? R(ef, 11) : 'Coefficient') + '  Std. err.      ' + zc + '    P>|' + zc + '|' + ('[' + lvl + '% conf. interval]').padStart(25), '-------------+' + '-'.repeat(64)];
    if (!(se > 0)) out.push(R('(1)', 12) + ' |' + R(G(X(est)), 11) + '  (omitted)');
    else out.push(R('(1)', 12) + ' |' + R(G(X(est)), 11) + R(G(ef ? Math.exp(est) * se : se), 11) + R(t.toFixed(2), 9) + R(p.toFixed(3), 8) + R(G(X(lo)), 13) + R(G(X(hi)), 12));
    out.push(line); this._cpR = Object.assign({ estimate: X(est), se: ef ? Math.exp(est) * se : se }, df ? { df } : {}, { [zc]: t, p, lb: X(lo), ub: X(hi), level: lvl });
    return this.ceDone(s, out.join('\n'), 'car::linearHypothesis(m, ' + JSON.stringify(this.ceShowCon(e, L.g, L.k ? -L.k : 0)) + ')   # the estimate and its SE: multcomp::glht()', 'lincom · ' + this.fmt(X(est)));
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
    const D = this.ceDesign(sp, { cons: !nocons, extra: [...(off ? [off.a] : []), ...(llA ? [llA] : [])] }), offR = off ? Float64Array.from(D.rows, i => off.a[i]) : null;
    if (D.y.some(v => v < 0 || v !== Math.round(v))) throw new Error(D.dep + ' must be a nonnegative count');
    const LL = D.rows.map(i => llA ? llA[i] : T0); if (LL.some(v => !(Number.isInteger(v) && v >= 0 && v <= 1000))) throw new Error('ll(' + T0 + ') must hold whole numbers of 0 or more');
    if (D.y.some((v, i) => v <= LL[i])) throw new Error(D.dep + ' has values at or below the truncation point ll(' + T0 + ') — keep the rows above it with  if ' + D.dep + ' > ' + T0);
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
    const best = (X, kk, b0) => { let r = null; for (const a of [0, -1, 1, -3]) { let q = null; try { q = this.ceNewton(mk(X, kk, true), [...b0, a], 300, th => th[kk] < -14); } catch (e) { continue; } if (q && q.conv && Number.isFinite(q.ll) && (!r || q.ll > r.ll + 1e-9)) r = q; } return r; };
    const fit = nb ? best(D.X, k, fitP.th) : fitP, fit0 = nocons ? null : nb ? best(one, 1, fitP0.th) : fitP0; if (!fit || !fit.conv) throw new Error('convergence not achieved');
    const N = D.w && sp.wt === 'fw' ? D.w.reduce((t, v) => t + v, 0) : D.y.length, mA = nb ? Math.exp(-fit.th[k]) : null;
    const scores = D.X.map((x, i) => { let eta = offR ? offR[i] : 0; for (let j = 0; j < k; j++) eta += x[j] * fit.th[j]; const o = obs(D.y[i], eta, mA, LL[i]), w = D.w ? D.w[i] : 1, z = new Float64Array(k + (nb ? 1 : 0)); for (let j = 0; j < k; j++) z[j] = w * o.e * x[j]; if (nb) z[k] = w * o.l; return z; });
    const vc = this.ceVce({ info: fit.H.map(r => Array.from(r, v => -v)), scores, sp, D, kind: 'oim', n: N, robFactor: N / (N - 1), clFactor: Gs => Gs / (Gs - 1) }), rob = vc.vce === 'robust' || vc.vce === 'cluster';
    const M = this.ceMakeE(D, fit.th, vc.V, nb ? [{ name: '/lnalpha', parts: null, eq: 'lnalpha', omit: '' }] : null);
    const e = { cmd, title: nb ? 'Truncated negative binomial regression' : 'Truncated Poisson regression', depvar: D.dep, ...M, N, df_r: 0, ll: fit.ll, ll0: fit0 ? fit0.ll : NaN, rank: k + (nb ? 1 : 0), family: 'truncated', link: 'log', sample: D.sample, w: D.w ? D.wfull : null, wtype: sp.wt === 'fw' ? 'fweight' : sp.wt === 'pw' ? 'pweight' : sp.wt ? 'iweight' : '', vce: vc.vce, vcetype: rob ? 'Robust' : '', G: vc.G, clv: vc.clv, offset: off ? off.a : null, offName: off ? off.name : '', offKind: off ? off.kind : '', level: lvl, notes: D.notes };
    e.trunc = T0; e.condMean = (mu, i) => { const t = llA ? llA[i] : T0; if (!(t >= 0)) return NaN; let S = 0, M1 = 0; for (let j = 0; j <= t; j++) { const f = Math.exp(one1(j, Math.log(mu), mu, mA)[0]); S += f; M1 += j * f; } return (mu - M1) / (t === 0 ? -Math.expm1(one1(0, Math.log(mu), mu, mA)[0]) : 1 - S); };
    if (nb) e.alpha = 1 / mA; e.eform = this.ceOptGet(sp.OL, 'irr', 3) !== undefined ? 'IRR' : '';
    if (rob) { const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; } else { e.chi2 = 2 * (e.ll - e.ll0); e.chi2df = nocons ? k : k - 1; }
    const R = this.czR, G = v => this.stataG(v), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', cs = (rob ? 'Wald' : 'LR') + ' chi2(' + e.chi2df + ')', pr = this._E.pChi2(e.chi2, e.chi2df), pl = (rob ? 'Log pseudolikelihood = ' : 'Log likelihood = ') + Number(e.ll.toPrecision(8)), r2 = f4(e.ll0 < 0 ? 1 - e.ll / e.ll0 : NaN);
    if (nb) { const H = (l, a, v) => l.padEnd(56) + a.padEnd(14) + '= ' + R(v, 6); e.head = [H(e.title, 'Number of obs', this.fmtN(N)), H(llv ? 'Truncation points: ' + llv : 'Truncation point = ' + T0, cs, e.chi2.toFixed(2)), H('Dispersion: mean', 'Prob > chi2', f4(pr)), H(pl, 'Pseudo R2', r2), '']; }
    else { const H = (l, a, v) => l.padEnd(49) + a.padEnd(17) + '=' + R(v, 11); e.head = [H(e.title, 'Number of obs', this.fmtN(N)), H('Limits: lower = ' + R(T0, 10), cs, e.chi2.toFixed(2)), H('        upper = ' + R('+inf', 10), 'Prob > chi2', f4(pr)), H(pl, 'Pseudo R2', r2), '']; }
    if (e.vce === 'cluster' && e.G) e.clv.forEach((v, j) => e.head.push(('(Std. err. adjusted for ' + this.fmtN(e.G[j]) + ' clusters in ' + v + ')').padStart(78)));
    if (nb) { const ja = e.cols.length - 1, la = e.b[ja], sla = Math.sqrt(e.V[ja][ja]), cr = this._E.critInv(1 - lvl / 100, 0);
      e.after = ['-------------+----------------------------------------------------------------', R('alpha', 12) + ' |' + R(G(Math.exp(la)), 11) + R(G(Math.exp(la) * sla), 11) + R('', 17) + R(G(Math.exp(la - cr * sla)), 13) + R(G(Math.exp(la + cr * sla)), 12)];
      if (!rob && this.ceOptGet(sp.OL, 'nolrtest', 4) === undefined) { const lr = Math.max(0, 2 * (fit.ll - fitP.ll)), pv = lr > 0 ? this._E.pChi2(lr, 1) / 2 : 1; e.foot = ['LR test of alpha=0: chibar2(01) = ' + lr.toFixed(2) + ' '.repeat(Math.max(1, 21 - lr.toFixed(2).length)) + 'Prob >= chibar2 = ' + pv.toFixed(3)]; } }
    return this.ceFinish(s, e, nb ? '# the count part of pscl::hurdle(' + D.dep + ' ~ ' + this.ceRhs(D) + ', data = df, dist = "negbin"); Log(theta) = -/lnalpha' : '# the count part of pscl::hurdle(' + D.dep + ' ~ ' + this.ceRhs(D) + ', data = df, dist = "poisson")');
  }

  // the two variables of roctab and brier: a 0/1 outcome and a number, on the rows with both
  czTwo(s, cmd) {
    const ci = this.cxTopComma(s), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, ''), im = body.match(/^([\s\S]*?)(?:\s+if\s+([\s\S]+))?$/i), T = im[1].trim().split(/\s+/).filter(Boolean);
    if (/\[/.test(body)) throw new Error('weights with ' + cmd + ' are not available here'); if (T.length !== 2) throw new Error(cmd + ' takes two variables: the 0/1 outcome and ' + (cmd === 'brier' ? 'the forecast probability' : 'the rating or probability'));
    const V = T.map(v => { const r = this.cxVarFind(v); if (!r) throw new Error('variable ' + v + ' not found'); return r; }); let conds = []; if (im[2]) { const r = this.stataConds(im[2]); if (r.err) throw new Error(r.err); conds = r.conds; }
    const mk = this.cxMaskFor(conds), A = V.map(v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is not numeric'); return a; }), y = [], x = [];
    for (let i = 0; i < this._raw.n; i++) if (Number.isFinite(A[0][i]) && Number.isFinite(A[1][i])) { y.push(A[0][i]); x.push(A[1][i]); }
    if (!y.length) throw new Error('no observations'); const lv = [...new Set(y)].sort((a, b) => a - b); if (lv.length !== 2 || lv[0] !== 0 || lv[1] !== 1) throw new Error(cmd === 'brier' ? V[0] + ' must be 0/1' : 'true status variable ' + V[0] + ' cannot take on ' + (lv.length < 2 ? 'only one value' : 'values other than 0 or 1'));
    return { O, V, y, x };
  }
  // ---------- roctab refvar classvar [, detail summary table binomial hanley bamber level(#)] ----------
  czRoctab(s) {
    let q; try { q = this.czTwo(s, 'roctab'); } catch (e) { return this.ceFail(String(e.message || e)); }
    const { O, V, y, x } = q, R = this.czR, bad = Object.keys(O).find(k => !/^(detail|det|d|summary|sum|table|tab|binomial|bin|hanley|han|bamber|bam|level|l|graph|gr)$/.test(k)); if (bad) return this.ceFail('roctab, ' + bad + ' is not available here');
    if (O.graph || O.gr) return this.ceFail('roctab, graph: the ROC curve is drawn by Tests ▾ Classification check; roctab without graph prints its area');
    const N = y.length, pos = x.filter((_, i) => y[i] === 1), neg = x.filter((_, i) => y[i] === 0), m = pos.length, n = neg.length, lvl = Number(O.level || O.l || 95), z = this._E.critInv(1 - lvl / 100, 0);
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
    if (O.table || O.tab) { if (vals.length > 12) return this.ceFail('roctab, table: ' + V[1] + ' has ' + vals.length + ' values — too many columns to print'); const W = 10, lb = v => this.abbr(this.cqValText(V[1], v), W - 1), row = (l, f, t) => R(l, 11) + ' |' + vals.map(v => R(this.fmtN(f(v)), W)).join('') + ' |' + R(this.fmtN(t), 10);
      out.push(R('', 11) + ' |' + ' '.repeat(Math.max(0, Math.floor((W * vals.length - V[1].length) / 2))) + V[1], R(this.abbr(V[0], 11), 11) + ' |' + vals.map(v => R(lb(v), W)).join('') + ' |' + R('Total', 10), '-'.repeat(12) + '+' + '-'.repeat(W * vals.length + 1) + '+' + '-'.repeat(10), row(this.cqValText(V[0], 0), v => neg.filter(u => u === v).length, n), row(this.cqValText(V[0], 1), v => pos.filter(u => u === v).length, m), '-'.repeat(12) + '+' + '-'.repeat(W * vals.length + 1) + '+' + '-'.repeat(10), row('Total', v => x.filter(u => u === v).length, N), '', ''); }
    if (O.detail || O.det || O.d) {
      const P = v => (100 * v).toFixed(2) + '%', rows = [...vals.map(v => ['( >= ' + this.cqValText(V[1], v) + ' )', u => u >= v]), ['(  > ' + this.cqValText(V[1], vals[vals.length - 1]) + ' )', () => false]].map(([l, f]) => { const a = pos.filter(f).length / m, b = 1 - neg.filter(f).length / n, c = (a * m + b * n) / N, lp = a / (1 - b), ln = (1 - a) / b; return l.padEnd(12) + R(P(a), 14) + R(P(b), 14) + R(P(c), 13) + R(1 - b > 0 ? lp.toFixed(4) : '', 13) + R(b > 0 ? ln.toFixed(4) : '', 13); });
      if (rows.length > 400) return this.ceFail('roctab, detail: ' + V[1] + ' has ' + this.fmtN(vals.length) + ' values — too many cutpoints to print');
      out.push('', 'Detailed report of sensitivity and specificity', '-'.repeat(79), R('Correctly', 53), 'Cutpoint      Sensitivity   Specificity   classified          LR+          LR-', '-'.repeat(79), ...rows, '-'.repeat(79), '', ''); }
    out.push('                      ROC       ' + l2.padEnd(12) + cl.padStart(24), '           Obs       area     ' + (l2 ? 'std. err.' : lab) + '      [' + lvl + '% conf. interval]', '     ' + '-'.repeat(60), R(this.fmtN(N), 14) + R(area.toFixed(4), 11) + R(se.toFixed(4), 13) + R(lo.toFixed(5), 15) + R(hi.toFixed(5), 12));
    this._cpR = { N, area, se, lb: lo, ub: hi, level: lvl };
    return this.ceDone(s, out.join('\n'), 'pROC::ci.auc(pROC::roc(df$' + V[0] + ', df$' + V[1] + ', direction = "<"))', 'ROC area = ' + area.toFixed(4));
  }
  // ---------- brier outcome forecast [, group(#)] ----------
  czBrier(s) {
    let q; try { q = this.czTwo(s, 'brier'); } catch (e) { return this.ceFail(String(e.message || e)); }
    const { O, V, y, x: f } = q, R = this.czR, gk = Object.keys(O).find(k => /^g(r(o(up?)?)?)?$/.test(k)), bad = Object.keys(O).find(k => k !== gk); if (bad) return this.ceFail('brier, ' + bad + ' is not available here');
    if (f.some(v => v < 0 || v > 1)) return this.ceFail(V[1] + ' must be between 0 and 1'); const K = gk ? Number(O[gk]) : 10; if (!(Number.isInteger(K) && K >= 2 && K <= 1000)) return this.ceFail('group() takes a whole number of 2 or more');
    const N = y.length, mean = a => a.reduce((t, v) => t + v, 0) / a.length, S = g => y.reduce((t, v, i) => t + g(v, f[i], i), 0) / N, d = mean(y), fb = mean(f), f1 = mean(f.filter((_, i) => y[i] === 1)), f0 = mean(f.filter((_, i) => y[i] === 0)), m = y.filter(v => v === 1).length, n = N - m;
    const st = this._E.descNum(Float64Array.from(f), null), cut = Array.from({ length: K - 1 }, (_, k) => this.cxPct(st, (k + 1) / K)), grp = f.map(v => { let k = 0; while (k < cut.length && v > cut[k]) k++; return k; }), gs = new Map(); grp.forEach((g, i) => { const o = gs.get(g) || { n: 0, f: 0, d: 0 }; o.n++; o.f += f[i]; o.d += y[i]; gs.set(g, o); });
    const gl = [...gs.values()].map(o => ({ n: o.n, f: o.f / o.n, d: o.d / o.n })), GS = h => gl.reduce((t, o) => t + o.n * h(o), 0) / N;
    const brier = S((a, b) => (a - b) ** 2), Eb = S((a, b) => b * (1 - b)), Vb = S((a, b) => b * (1 - b) * (1 - 2 * b) ** 2) / N, z = (brier - Eb) / Math.sqrt(Vb), up = v => 1 - this.cqPhi(v), oiv = d * (1 - d), vf = S((a, b) => (b - fb) ** 2), vmin = (f1 - f0) ** 2 * oiv, cov2 = 2 * (f1 - f0) * oiv;
    const { r, ties } = this.cqRank(f), W = r.reduce((t, v, i) => t + (y[i] === 1 ? v : 0), 0), area = (W - m * (m + 1) / 2) / (m * n), vW = m * n * (N + 1) / 12 - (N > 1 ? m * n * ties / (12 * N * (N - 1)) : 0), pr = up((W - m * (N + 1) / 2) / Math.sqrt(vW)), corr = cov2 / 2 / Math.sqrt(vf * oiv);
    const bs = S((a, b, i) => { const o = gs.get(grp[i]); return (a - o.f / o.n) ** 2; }), sand = GS(o => o.d * (1 - o.d)), mur = GS(o => (o.d - d) ** 2), rs = GS(o => (o.d - o.f) ** 2), rl = (fb - d) ** 2, L = (l, v, p) => l.padEnd(29) + R(v.toFixed(4), 7) + (p === undefined ? '' : '  p = ' + p.toFixed(4));
    this._cpR = { p_roc: pr, roc_area: area, z, p: up(z), brier, brier_s: bs, sanders: sand, oiv, murphy: mur, relinsm: rs, Var_f: vf, Var_fex: vf - vmin, Var_fmin: vmin, relinla: rl, cov_2f: cov2 };
    return this.ceDone(s, ['', L('Mean probability of outcome', d), L('                 of forecast', fb), '', L('Correlation', corr), L('ROC area', area, pr), '', L('Brier score', brier), L('Spiegelhalter\'s z-statistic', z, up(z)), L('Sanders-modified Brier score', bs), L('Sanders resolution', sand), L('Outcome index variance', oiv), L('Murphy resolution', mur), L('Reliability-in-the-small', rs), L('Forecast variance', vf), L('Excess forecast variance', vf - vmin), L('Minimum forecast variance', vmin), L('Reliability-in-the-large', rl), L('2*Forecast-Outcome-Covar', cov2)].join('\n'), 'with(na.omit(df[c("' + V[0] + '", "' + V[1] + '")]), mean((' + V[1] + ' - ' + V[0] + ')^2))   # the Brier score', 'Brier score = ' + brier.toFixed(4));
  }
  // ---------- mkspline: linear splines at given knots or in # pieces, and restricted cubic splines ----------
  czMkspline(s) {
    const ci = this.cxTopComma(s), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, ''), im = body.match(/^([^=]+)=\s*([A-Za-z_]\w*)(?:\s+if\s+([\s\S]+))?\s*$/i), raw = this._raw, E = this._E;
    if (!im) return this.ceFail('mkspline: use  mkspline stub = x, cubic nknots(4)   ·   mkspline stub 4 = x   ·   mkspline x1 20 x2 40 x3 = x');
    const bad = Object.keys(O).find(k => !/^(cubic|cub|c|nknots|nk|knots|k|marginal|m|pctile|p|displayknots|dis|d)$/.test(k)); if (bad) return this.ceFail('mkspline, ' + bad + ' is not available here');
    const v = this.cxVarFind(im[2]); if (!v) return this.ceFail('variable ' + im[2] + ' not found'); let conds = []; if (im[3]) { const r = this.stataConds(im[3]); if (r.err) return this.ceFail(r.err); conds = r.conds; }
    const mk = this.cxMaskFor(conds), a = this.cxNum(v, mk); if (!a) return this.ceFail(v + ' is not numeric'); const xs = Array.from(a).filter(Number.isFinite); if (!xs.length) return this.ceFail('no observations');
    const st = E.descNum(Float64Array.from(xs), null), pc = p => this.cxPct(st, p), L = im[1].trim().split(/\s+/), cubic = !!(O.cubic || O.cub || O.c), marg = !!(O.marginal || O.m); let names, F, kn;
    if (cubic) {
      if (L.length !== 1) return this.ceFail('mkspline, cubic takes one stub:  mkspline ' + L[0] + ' = ' + v + ', cubic'); const ks = O.knots || O.k, nk = O.nknots || O.nk;
      if (ks) { try { kn = this.cqNumlist(String(ks)).map(Number); } catch (e) { return this.ceFail(e.message); } if (nk && Number(nk) !== kn.length) return this.ceFail('nknots() and knots() must give the same number of knots'); }
      else { const PC = { 3: [10, 50, 90], 4: [5, 35, 65, 95], 5: [5, 27.5, 50, 72.5, 95], 6: [5, 23, 41, 59, 77, 95], 7: [2.5, 18.33, 34.17, 50, 65.83, 81.67, 97.5] }[nk ? Number(nk) : 5]; if (!PC) return this.ceFail('nknots() must be between 3 and 7'); kn = PC.map(p => pc(p / 100)); const so = xs.slice().sort((p, q) => p - q); if (so.length >= 10) { kn[0] = Math.max(kn[0], so[4]); kn[kn.length - 1] = Math.min(kn[kn.length - 1], so[so.length - 5]); } }
      if (kn.length < 3) return this.ceFail('a restricted cubic spline needs at least 3 knots'); if (kn.some((k, i) => i && !(k > kn[i - 1]))) return this.ceFail('knots() must be in increasing order; ' + v + ' may have too few different values for this many knots');
      // V1 = x; V(i+1) = [(x - ki)+^3 - {(x - k(n-1))+^3 (kn - ki) - (x - kn)+^3 (k(n-1) - ki)}/(kn - k(n-1))] / (kn - k1)^2
      const n = kn.length, p3 = u => u > 0 ? u * u * u : 0, kN = kn[n - 1], kM = kn[n - 2], den = (kN - kn[0]) ** 2; names = Array.from({ length: n - 1 }, (_, i) => L[0] + (i + 1)); F = Array.from({ length: n - 1 }, (_, i) => i === 0 ? x => x : x => (p3(x - kn[i - 1]) - (p3(x - kM) * (kN - kn[i - 1]) - p3(x - kN) * (kM - kn[i - 1])) / (kN - kM)) / den);
    } else {
      if (L.length === 2 && /^\d+$/.test(L[1])) { const g = +L[1]; if (g < 2 || g > 50) return this.ceFail('mkspline stub #: # must be 2 or more'); kn = Array.from({ length: g - 1 }, (_, i) => O.pctile || O.p ? pc((i + 1) / g) : st.mn + (st.mx - st.mn) * (i + 1) / g); names = Array.from({ length: g }, (_, i) => L[0] + (i + 1)); }
      else { if (L.length % 2 === 0 || L.some((t, i) => i % 2 ? !Number.isFinite(Number(t)) : !/^[A-Za-z_]\w*$/.test(t))) return this.ceFail('mkspline: names and knots alternate:  mkspline x1 20 x2 40 x3 = x'); names = L.filter((_, i) => i % 2 === 0); kn = L.filter((_, i) => i % 2).map(Number); }
      if (!kn.length || kn.some((k, i) => i && !(k > kn[i - 1]))) return this.ceFail('knots must be in increasing order');
      F = names.map((_, i) => marg ? (i === 0 ? x => x : x => Math.max(0, x - kn[i - 1])) : i === 0 ? x => Math.min(x, kn[0]) : i === kn.length ? x => Math.max(0, x - kn[i - 1]) : x => Math.max(Math.min(x, kn[i]), kn[i - 1]) - kn[i - 1]);
    }
    for (const nm of names) { if (!/^[A-Za-z_]\w{0,31}$/.test(nm)) return this.ceFail(nm + ' invalid name'); if (raw.names.includes(nm)) return this.ceFail('variable ' + nm + ' already defined'); }
    names.forEach((nm, i) => this.addDerivedCol(nm, { k: 'n', a: Float64Array.from(a, x => Number.isFinite(x) ? F[i](x) : NaN) }, '', 'gen')); this.clearMemo(); if (this.cqSetType) names.forEach(nm => this.cqSetType(nm, 'double'));
    this._cpR = { N_knots: kn.length }; const G = x => this.stataG(x), R = this.czR; let text = '';
    if (O.displayknots || O.dis || O.d) { const w = kn.map(k => Math.max(9, G(k).length) + 1); text = [' '.repeat(13) + '|' + kn.map((_, i) => R('knot' + (i + 1), w[i])).join(' '), '-'.repeat(13) + '+' + '-'.repeat(w.reduce((t, x) => t + x + 1, 0)), R(this.abbr(v, 12), 12) + ' |' + kn.map((k, i) => R(G(k), w[i])).join(' ')].join('\n'); }
    return this.ceDone(s, text, cubic ? '# the same fits as splines::ns(' + v + ', knots = c(' + kn.slice(1, -1).join(', ') + '), Boundary.knots = c(' + kn[0] + ', ' + kn[kn.length - 1] + ')), in another basis (Hmisc::rcspline.eval, norm = 2)' : names.map((nm, i) => 'df$' + nm + ' <- ' + (marg ? (i === 0 ? 'df$' + v : 'pmax(0, df$' + v + ' - ' + kn[i - 1] + ')') : i === 0 ? 'pmin(df$' + v + ', ' + kn[0] + ')' : i === kn.length ? 'pmax(0, df$' + v + ' - ' + kn[i - 1] + ')' : 'pmax(pmin(df$' + v + ', ' + kn[i] + '), ' + kn[i - 1] + ') - ' + kn[i - 1])).join('\n'), names.join(', ') + ' created');
  }
  // GM26 console models end
