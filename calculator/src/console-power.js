  // GM26 console power begin
  // build .150: Stata's power and precision commands, one study at a time ([PSS-2] power onemean, twomeans, pairedmeans,
  // oneproportion, twoproportions, onecorrelation and oneway; [PSS-3] ciwidth onemean). The sample size is computed by
  // default; the power (the CI width, or its probability) when n() is given. The formulas are each entry's Methods and
  // formulas; computed sample sizes are rounded up and given ones rounded down ([PSS-4] Unbalanced designs; nfractional
  // keeps the fractions); the layout is Stata's. No data are needed. The Tests ▾ planning pages log these commands.
  cwRun(s, then) {
    let o; try { o = this.cwCompute(s); } catch (e) { return this.cqErr(s, String(e && e.message || e), then); }
    this._cpR = o.r; this.cqPrint(s, o.text, o.rcode); if (then) then(); return true;
  }
  // a number option: one value (a list makes a table of results in Stata, not available here)
  cwON(O, k, def) {
    if (O[k] === undefined) return def; const v = O[k];
    if (v === true) throw new Error(k + '() requires a value');
    const t = String(v).trim();
    if (/\s|\(/.test(t)) throw new Error(k + '(' + t + '): a list of values makes a table of results in Stata; that is not available here — give one value');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) throw new Error(k + '(' + t + ') invalid -- a number is required');
    return Number(t);
  }
  cwOpts(str, allowed) {
    const O = this.ckOpts(str), out = {}, later = ['table', 'notable', 'graph', 'saving', 'fpc', 'contrast', 'grweights', 'cluster', 'k1', 'k2', 'm1', 'm2', 'rho', 'cvcluster', 'critvalues', 'showgrid', 'showtable'];
    for (const k0 of Object.keys(O)) {
      let k = k0; if (/^nfrac/.test(k) && 'nfractional'.startsWith(k)) k = 'nfractional'; if (k === 'knownsds') k = 'knownsd'; if (k === 'nolog' || k === 'log' || k === 'dots' || k === 'nodots') continue;
      if (!allowed.includes(k)) { if (later.includes(k) || /^n\d+$/.test(k)) throw new Error('option ' + k0 + (O[k0] === true ? '' : '()') + ' is not available here' + (k === 'table' || k === 'graph' ? ' (tables and graphs of several values)' : '')); throw new Error('option ' + k0 + ' not allowed'); }
      out[k] = O[k0];
    }
    return out;
  }
  // a value in Stata's %9.4f, a count in %9.0fc (or %9.4f with nfractional)
  cwF4(v) { return (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4); }
  // a number in R code, without floating-point noise
  cwRn(v) { return String(+(+v).toPrecision(12)); }
  cwRow(k, v) { return String(k).padStart(13) + ' = ' + String(v).padStart(9); }
  cwText(o) {
    const L = [];
    if (o.iter) L.push('Performing iteration ...', '');
    if (!o.notitle) L.push(o.title, ...o.sub, '');
    L.push('Study parameters:', '');
    const c1 = o.params.map(([k, v, x]) => this.cwRow(k, v) + (x || '')), c2 = (o.params2 || []).map(([k, v]) => this.cwRow(k, v));
    for (let i = 0; i < Math.max(c1.length, c2.length); i++) L.push(c2[i] ? (c1[i] || '').padEnd(25) + '  ' + c2[i] : c1[i]);
    L.push('');
    if (o.actual) L.push('Actual sample sizes:', '', ...o.actual.map(([k, v]) => this.cwRow(k, v)), '');
    L.push(o.estHead, '', ...o.est.map(([k, v]) => this.cwRow(k, v)));
    return L.join('\n');
  }
  // the smallest n >= lo where f(n) reaches the target (f rises with n)
  // (a power that cannot be computed, at almost no degrees of freedom, counts as not reached)
  cwSolve(f, target, lo, what) {
    const D = this._E.gmLib.dist, g = x => { const v = f(x); return Number.isFinite(v) ? v - target : -1; };
    let a = lo, fa = g(a); if (fa >= 0) return a;
    let b = Math.max(2 * a, a + 2), fb = g(b), k = 0;
    while (!(fb > 0) && k++ < 80) { a = b; fa = fb; b *= 2; fb = g(b); }
    if (!(fb > 0)) throw new Error('the requested power cannot be reached' + (what ? ' ' + what : '') + ' — check the study parameters');
    return D.uniroot(g, a, b, { tol: 1e-12, maxiter: 5000 }).root;
  }
  cwCompute(s) {
    const ci = this.cxTopComma ? this.cxTopComma(s) : s.indexOf(','), head = (ci >= 0 ? s.slice(0, ci) : s).trim(), ostr = ci >= 0 ? s.slice(ci + 1) : '';
    if (/[()]/.test(head)) throw new Error('a list of values in parentheses makes a table of results in Stata; that is not available here — give one value each');
    const toks = head.split(/\s+/), cmd = toks[0].toLowerCase(), M = (toks[1] || '').toLowerCase();
    const args = toks.slice(2).map(t => { if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) throw new Error(t + ' invalid -- the values after the method are numbers (a matrix name is not available here)'); return Number(t); });
    if (cmd === 'ciwidth') { if (M !== 'onemean') throw new Error(M ? 'ciwidth ' + M + ' is not available here; the console runs ciwidth onemean' : 'ciwidth: a method is required, e.g.  ciwidth onemean, sd(1) width(0.5) knownsd'); return this.cwCiwidth(args, ostr); }
    const methods = ['onemean', 'twomeans', 'pairedmeans', 'oneproportion', 'twoproportions', 'onecorrelation', 'oneway'];
    if (!M) throw new Error('power: a method is required, e.g.  power twomeans 0 0.5');
    if (!methods.includes(M)) throw new Error('power ' + M + ' is not available here; the console runs power ' + methods.join(', ') + ', and ciwidth onemean');
    return this.cwPower(M, args, ostr);
  }

  cwPower(M, args, ostr) {
    const D = this._E.gmLib.dist, common = ['alpha', 'power', 'beta', 'n', 'nfractional', 'onesided', 'notitle', 'init', 'iterate', 'tolerance', 'ftolerance', 'direction', 'parallel'];
    const extra = { onemean: ['sd', 'diff', 'knownsd'], twomeans: ['sd', 'sd1', 'sd2', 'diff', 'knownsd', 'n1', 'n2', 'nratio', 'compute'], pairedmeans: ['altdiff', 'nulldiff', 'sddiff', 'corr', 'sd', 'sd1', 'sd2', 'knownsd'], oneproportion: ['diff', 'test', 'continuity'], twoproportions: ['diff', 'ratio', 'rdiff', 'rrisk', 'oratio', 'effect', 'test', 'continuity', 'n1', 'n2', 'nratio', 'compute'], onecorrelation: ['diff'], oneway: ['ngroups', 'varmeans', 'varerror', 'npergroup'] }[M];
    const O = this.cwOpts(ostr, [...common, ...extra]), num = (k, d) => this.cwON(O, k, d), F4 = v => this.cwF4(v), CI = v => Math.round(v).toLocaleString('en-US');
    const a = num('alpha', 0.05); if (!(a > 0 && a < 1)) throw new Error('alpha() must be between 0 and 1');
    if (O.power !== undefined && O.beta !== undefined) throw new Error('only one of power() or beta() is allowed');
    const p0 = O.beta !== undefined ? 1 - num('beta') : num('power', 0.8); if (!(p0 > 0 && p0 < 1)) throw new Error('power() must be between 0 and 1');
    const one = !!O.onesided, nfrac = !!O.nfractional, two = M === 'twomeans' || M === 'twoproportions';
    const hasN = O.n !== undefined || (two && !O.compute && (O.n1 !== undefined || O.n2 !== undefined)) || (M === 'oneway' && O.npergroup !== undefined);
    if (hasN && (O.power !== undefined || O.beta !== undefined)) throw new Error('with both a sample size and power() Stata computes the effect size, which is not available here — give n() to compute the power, or power() to compute the sample size');
    if (!hasN && !(p0 > a)) throw new Error('power() must be greater than alpha()');
    if (one && M === 'oneway') throw new Error('option onesided not allowed with the overall F test');
    const effMsg = 'the alternative value is required here (computing the effect size, given n() and power(), is not available here)';
    const zc = D.qnorm(one ? 1 - a : 1 - a / 2), Ncol = v => nfrac ? F4(v) : CI(v);
    const zPow = lam => one ? D.pnorm(Math.abs(lam) - zc) : D.pnorm(lam - zc) + D.pnorm(-lam - zc);
    const tPow = (nu, lam) => { if (!(nu >= 1 - 1e-9)) return NaN; const q = D.qt(one ? 1 - a : 1 - a / 2, nu); return one ? D.pnt(q, nu, Math.abs(lam), false) : D.pnt(q, nu, lam, false) + D.pnt(-q, nu, lam, true); };
    const intN = (k, v) => { if (!(v > 0)) throw new Error(k + '() must be positive'); if (!nfrac && v !== Math.floor(v)) throw new Error(k + '() must contain integers; specify nfractional to allow fractional sample sizes'); return v; };
    const up = v => nfrac ? v : Math.ceil(v - 1e-9), down = v => nfrac ? v : Math.floor(v + 1e-9);
    const sign = (x, y) => one ? (x > y ? '>' : '<') : '!=';
    const R = { alpha: a, onesided: one ? 1 : 0, nfractional: nfrac ? 1 : 0 };
    const o = { notitle: !!O.notitle, sub: [] }, ar = String(a), pr = String(+p0.toFixed(6)), alt = one ? ', alternative = "one.sided"' : '';
    // ----- one sample (onemean, pairedmeans, oneproportion, onecorrelation): N, or the power at n(); the search starts
    // where the test has one degree of freedom (t) or just above its minimum (z, Fisher's z)
    const single = (f, start, iter, minN) => {
      if (hasN) {
        const n = intN('n', num('n')); if (!(n >= minN || (nfrac && n > start))) throw new Error('n() must be at least ' + minN);
        const p = f(n); o.params = [['alpha', F4(a)], ['N', Ncol(n)], ...o.params]; o.estHead = 'Estimated power:'; o.est = [['power', F4(p)]];
        Object.assign(R, { N: n, power: p, beta: 1 - p }); o.mode = 'power'; return;
      }
      const nf = this.cwSolve(f, p0, start), N = nfrac ? nf : Math.max(up(nf), minN);
      o.iter = iter; o.params = [['alpha', F4(a)], ['power', F4(p0)], ...o.params]; o.estHead = 'Estimated sample size:'; o.est = [['N', Ncol(N)]];
      Object.assign(R, { N, power: p0, beta: 1 - p0 }); o.mode = 'n'; o.nf = nf;
    };
    // ----- two samples (twomeans, twoproportions): f(n1, n2); lo1(n2, ratio) and lo2(n1) where the search for n1 or n2 starts
    const pair = (f, lo1, lo2, rowsAfter) => {
      const ratio = num('nratio', 1); if (!(ratio > 0)) throw new Error('nratio() must be positive');
      const cmp = O.compute ? String(O.compute).trim().toUpperCase() : '';
      if (cmp && cmp !== 'N1' && cmp !== 'N2') throw new Error('compute() takes N1 or N2');
      if (cmp) {
        const k = cmp === 'N2' ? 'n1' : 'n2', given = O[k] === undefined ? undefined : intN(k, num(k)); if (given === undefined) throw new Error('compute(' + cmp + ') requires ' + k + '()');
        if (O.n !== undefined) throw new Error('n() may not be combined with compute()');
        const g = cmp === 'N2' ? (x => f(given, x)) : (x => f(x, given)), xf = this.cwSolve(g, p0, cmp === 'N2' ? lo2(given) : lo1(given), 'by adding to the other group'), X = up(xf);
        o.iter = true; o.params = [['alpha', F4(a)], ['power', F4(p0)], ...o.params, ...rowsAfter, [cmp === 'N2' ? 'N1' : 'N2', Ncol(given)]];
        o.estHead = 'Estimated sample sizes:'; o.est = [['N', Ncol(given + X)], [cmp, Ncol(X)]];
        const n1 = cmp === 'N2' ? given : X, n2 = cmp === 'N2' ? X : given; Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: n2 / n1, power: p0, beta: 1 - p0 }); o.mode = 'n'; return;
      }
      if (hasN) {
        const gN = O.n !== undefined ? intN('n', num('n')) : undefined, g1 = O.n1 !== undefined ? intN('n1', num('n1')) : undefined, g2 = O.n2 !== undefined ? intN('n2', num('n2')) : undefined;
        if (O.nratio !== undefined && g1 !== undefined && g2 !== undefined) throw new Error('nratio() may not be combined with both n1() and n2()');
        let n1, n2;
        if (g1 !== undefined && g2 !== undefined) { if (gN !== undefined && gN !== g1 + g2) throw new Error('n() must be the sum of n1() and n2()'); n1 = g1; n2 = g2; }
        else if (gN !== undefined && g1 !== undefined) { n1 = g1; n2 = gN - g1; }
        else if (gN !== undefined && g2 !== undefined) { n2 = g2; n1 = gN - g2; }
        else if (gN !== undefined) { n1 = down(gN / (1 + ratio)); n2 = down(gN * ratio / (1 + ratio)); }
        else if (g1 !== undefined) { n1 = g1; n2 = down(g1 * ratio); }
        else { n2 = g2; n1 = down(g2 / ratio); }
        if (!(n1 > 0 && n2 > 0)) throw new Error('the group sizes must be positive');
        const p = f(n1, n2), bal = Math.abs(n1 - n2) < 1e-12, onlyN = gN !== undefined && g1 === undefined && g2 === undefined, ra = n2 / n1;
        const exact = (gN === undefined || Math.abs(n1 + n2 - gN) < 1e-9) && (O.nratio === undefined || Math.abs(ra - ratio) < 1e-9);
        const groups = onlyN && bal ? [['N', Ncol(n1 + n2)], ['N per group', Ncol(n1)]] : [['N', Ncol(n1 + n2)], ['N1', Ncol(n1)], ['N2', Ncol(n2)], ...(bal ? [] : [['N2/N1', F4(ra)]])];
        const givenRows = [...(gN !== undefined ? [['N', Ncol(gN)]] : []), ...(g1 !== undefined ? [['N1', Ncol(g1)]] : []), ...(g2 !== undefined ? [['N2', Ncol(g2)]] : []), ...(O.nratio !== undefined ? [['N2/N1', F4(ratio)]] : [])];
        if (!exact) o.actual = groups;
        o.params = [['alpha', F4(a)], ...(exact ? groups : givenRows), ...o.params, ...rowsAfter.filter(r => r[0] !== 'N2/N1')];
        o.estHead = 'Estimated power:'; o.est = [['power', F4(p)]]; Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: ra, power: p, beta: 1 - p }); o.mode = 'power'; o.n1 = n1; o.n2 = n2; return;
      }
      const n1f = this.cwSolve(x => f(x, ratio * x), p0, lo1(null, ratio)), n1 = up(n1f), n2 = nfrac ? ratio * n1f : Math.ceil(ratio * n1 - 1e-9);
      o.iter = true; o.params = [['alpha', F4(a)], ['power', F4(p0)], ...o.params, ...rowsAfter, ...(ratio !== 1 ? [['N2/N1', F4(ratio)]] : [])];
      o.estHead = 'Estimated sample sizes:'; o.est = ratio === 1 ? [['N', Ncol(n1 + n2)], ['N per group', Ncol(n1)]] : [['N', Ncol(n1 + n2)], ['N1', Ncol(n1)], ['N2', Ncol(n2)]];
      Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: ratio, power: p0, beta: 1 - p0 }); o.mode = 'n'; o.n1f = n1f;
    };

    if (M === 'onemean' || M === 'pairedmeans') {
      const z = !!O.knownsd; let delta, rcall;
      if (M === 'onemean') {
        if (!args.length) throw new Error('m0 is required:  power onemean m0 ma');
        if (args.length > 2) throw new Error('too many values: power onemean m0 ma');
        const m0 = args[0], hasD = O.diff !== undefined; if (hasD && args.length > 1) throw new Error('ma and diff() may not be combined');
        const ma = hasD ? m0 + num('diff') : args[1]; if (ma === undefined) throw new Error(effMsg);
        const sd = num('sd', 1); if (!(sd > 0)) throw new Error('sd() must be positive'); if (ma === m0) throw new Error('the alternative mean ma must differ from the null mean m0');
        delta = (ma - m0) / sd; o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for a one-sample mean test'; o.sub = [z ? 'z test' : 't test', 'H0: m = m0  versus  Ha: m ' + sign(ma, m0) + ' m0'];
        o.params = [['delta', F4(delta)], ['m0', F4(m0)], ['ma', F4(ma)], ...(hasD ? [['diff', F4(ma - m0)]] : []), ['sd', F4(sd)]]; Object.assign(R, { delta, m0, ma, diff: ma - m0, sd, knownsd: z ? 1 : 0 });
        rcall = z ? null : 'power.t.test(' + (hasN ? 'n = ' + num('n') : 'power = ' + pr) + ', delta = ' + this.cwRn(ma - m0) + ', sd = ' + sd + ', sig.level = ' + ar + ', type = "one.sample"' + alt + ', strict = TRUE)';
      } else {
        if (args.length === 1 || args.length > 2) throw new Error('give both means, ma1 and ma2, or the difference in altdiff()');
        const hasM = args.length === 2; if (hasM && O.altdiff !== undefined) throw new Error('ma1 ma2 and altdiff() may not be combined');
        const da = hasM ? args[1] - args[0] : num('altdiff'); if (da === undefined) throw new Error(effMsg);
        const d0 = num('nulldiff', 0); let sdd, c2 = [];
        if (hasM) c2.push(['ma1', F4(args[0])], ['ma2', F4(args[1])]);
        if (O.sddiff !== undefined) { if (O.corr !== undefined) throw new Error('sddiff() and corr() may not be combined'); sdd = num('sddiff'); }
        else if (O.corr !== undefined) {
          const rho = num('corr'); if (!(rho > -1 && rho < 1)) throw new Error('corr() must be between -1 and 1');
          let s1, s2; if (O.sd1 !== undefined || O.sd2 !== undefined) { if (O.sd1 === undefined || O.sd2 === undefined) throw new Error('sd1() and sd2() go together'); s1 = num('sd1'); s2 = num('sd2'); c2.push(['sd1', F4(s1)], ['sd2', F4(s2)]); } else { s1 = s2 = num('sd', 1); c2.push(['sd', F4(s1)]); o.eqsd = true; }
          sdd = Math.sqrt(s1 * s1 + s2 * s2 - 2 * rho * s1 * s2); c2.push(['corr', F4(rho)]);
        } else throw new Error('sddiff() or corr() is required');
        if (!(sdd > 0)) throw new Error('the standard deviation of the differences must be positive'); if (da === d0) throw new Error('the alternative difference must differ from the null difference');
        delta = (da - d0) / sdd; o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for a two-sample paired-means test'; o.sub = [(z ? 'Paired z test' : 'Paired t test') + (o.eqsd ? ' assuming sd1 = sd2 = sd' : ''), 'H0: d = d0  versus  Ha: d ' + sign(da, d0) + ' d0'];
        o.params = [['delta', F4(delta)], ['d0', F4(d0)], ['da', F4(da)], ['sd_d', F4(sdd)]]; o.params2 = c2; Object.assign(R, { delta, d0, da, sd_d: sdd, knownsd: z ? 1 : 0 });
        rcall = z || d0 !== 0 ? null : 'power.t.test(' + (hasN ? 'n = ' + num('n') : 'power = ' + pr) + ', delta = ' + this.cwRn(da) + ', sd = ' + this.cwRn(sdd) + ', sig.level = ' + ar + ', type = "paired"' + alt + ', strict = TRUE)';
      }
      single(n => z ? zPow(delta * Math.sqrt(n)) : tPow(n - 1, delta * Math.sqrt(n)), z ? 1e-6 : 2, !z || !one, z ? 1 : 2);
      const dl = this.cwRn(delta), da0 = this.cwRn(Math.abs(delta)), zr = 'pw <- function(n) ' + (one ? 'pnorm(' + da0 + ' * sqrt(n) - qnorm(1 - ' + ar + '))' : 'pnorm(' + dl + ' * sqrt(n) - qnorm(1 - ' + ar + ' / 2)) + pnorm(-(' + dl + ') * sqrt(n) - qnorm(1 - ' + ar + ' / 2))') + '   # z test: the effect size times sqrt(n)';
      const tr = 'pw <- function(n) { q <- qt(1 - ' + ar + (one ? '' : ' / 2') + ', n - 1); ' + (one ? '1 - pt(q, n - 1, ncp = ' + da0 + ' * sqrt(n))' : '1 - pt(q, n - 1, ncp = ' + dl + ' * sqrt(n)) + pt(-q, n - 1, ncp = ' + dl + ' * sqrt(n))') + ' }';
      o.rcode = rcall || [z ? zr : tr, hasN ? 'pw(' + R.N + ')   # the power' : 'ceiling(uniroot(function(n) pw(n) - ' + pr + ', c(' + (z ? 0.01 : 2) + ', 1e7), tol = 1e-10)$root)   # the sample size'].join('\n');
    } else if (M === 'oneproportion') {
      if (!args.length) throw new Error('p0 is required:  power oneproportion p0 pa'); if (args.length > 2) throw new Error('too many values: power oneproportion p0 pa');
      const p00 = args[0], hasD = O.diff !== undefined; if (hasD && args.length > 1) throw new Error('pa and diff() may not be combined');
      const pa = hasD ? p00 + num('diff') : args[1]; if (pa === undefined) throw new Error(effMsg);
      if (!(p00 > 0 && p00 < 1 && pa > 0 && pa < 1)) throw new Error('proportions must be between 0 and 1'); if (pa === p00) throw new Error('pa must differ from p0');
      const test = String(O.test || 'score').toLowerCase(); if (test === 'binomial') throw new Error('test(binomial) (the exact binomial test) is not available here; test(score) and test(wald) are');
      if (test !== 'score' && test !== 'wald') throw new Error('test(' + O.test + ') invalid -- score, wald or binomial'); const wald = test === 'wald', cont = !!O.continuity;
      const sa = Math.sqrt(pa * (1 - pa)), eta = wald ? 1 : Math.sqrt(p00 * (1 - p00)) / sa, d = Math.abs(pa - p00);
      const f = n => { const c = cont ? 1 / (2 * Math.sqrt(n)) : 0, u = (Math.sqrt(n) * d - c) / sa, v = (-Math.sqrt(n) * d - c) / sa; return one ? D.pnorm(u - zc * eta) : D.pnorm(u - zc * eta) + D.pnorm(v - zc * eta); };
      o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for a one-sample proportion test'; o.sub = [(wald ? 'Wald z test' : 'Score z test') + (cont ? ' with continuity correction' : ''), 'H0: p = p0  versus  Ha: p ' + sign(pa, p00) + ' p0'];
      o.params = [['delta', F4(pa - p00)], ['p0', F4(p00)], ['pa', F4(pa)], ...(hasD ? [['diff', F4(pa - p00)]] : [])]; Object.assign(R, { delta: pa - p00, p0: p00, pa, diff: pa - p00 });
      single(f, 1e-6, !one || cont, 1);
      const s0 = wald ? 'sqrt(' + pa + ' * (1 - ' + pa + '))' : 'sqrt(' + p00 + ' * (1 - ' + p00 + '))', cc = cont ? ' - 1 / (2 * sqrt(n))' : '', zq = 'qnorm(1 - ' + ar + (one ? ')' : ' / 2)');
      o.rcode = ['pw <- function(n) ' + (one ? '' : 'pnorm((-sqrt(n) * ' + this.cwRn(d) + cc + ' - ' + zq + ' * ' + s0 + ') / sqrt(' + pa + ' * (1 - ' + pa + '))) + ') + 'pnorm((sqrt(n) * ' + this.cwRn(d) + cc + ' - ' + zq + ' * ' + s0 + ') / sqrt(' + pa + ' * (1 - ' + pa + ')))   # the ' + (wald ? 'Wald' : 'score') + ' test', hasN ? 'pw(' + R.N + ')   # the power' : 'ceiling(uniroot(function(n) pw(n) - ' + pr + ', c(0.01, 1e7), tol = 1e-10)$root)   # the sample size'].join('\n');
    } else if (M === 'onecorrelation') {
      if (!args.length) throw new Error('r0 is required:  power onecorrelation r0 ra'); if (args.length > 2) throw new Error('too many values: power onecorrelation r0 ra');
      const r0 = args[0], hasD = O.diff !== undefined; if (hasD && args.length > 1) throw new Error('ra and diff() may not be combined');
      const ra = hasD ? r0 + num('diff') : args[1]; if (ra === undefined) throw new Error(effMsg);
      if (!(Math.abs(r0) < 1 && Math.abs(ra) < 1)) throw new Error('correlations must be between -1 and 1'); if (ra === r0) throw new Error('ra must differ from r0');
      const dz = Math.atanh(ra) - Math.atanh(r0);
      o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for a one-sample correlation test'; o.sub = ["Fisher's z test", 'H0: r = r0  versus  Ha: r ' + sign(ra, r0) + ' r0'];
      o.params = [['delta', F4(ra - r0)], ['r0', F4(r0)], ['ra', F4(ra)], ...(hasD ? [['diff', F4(ra - r0)]] : [])]; Object.assign(R, { delta: ra - r0, r0, ra, diff: ra - r0 });
      single(n => zPow(dz * Math.sqrt(n - 3)), 3 + 1e-6, !one, 4);
      o.rcode = ['dz <- atanh(' + ra + ') - atanh(' + r0 + ')   # Fisher\'s z', 'pw <- function(n) ' + (one ? 'pnorm(abs(dz) * sqrt(n - 3) - qnorm(1 - ' + ar + '))' : 'pnorm(dz * sqrt(n - 3) - qnorm(1 - ' + ar + ' / 2)) + pnorm(-dz * sqrt(n - 3) - qnorm(1 - ' + ar + ' / 2))'), hasN ? 'pw(' + R.N + ')   # the power' : 'ceiling(uniroot(function(n) pw(n) - ' + pr + ', c(3.01, 1e7), tol = 1e-10)$root)   # the sample size'].join('\n');
    } else if (M === 'twomeans') {
      if (!args.length) throw new Error('m1 is required:  power twomeans m1 m2'); if (args.length > 2) throw new Error('too many values: power twomeans m1 m2');
      const m1 = args[0], hasD = O.diff !== undefined; if (hasD && args.length > 1) throw new Error('m2 and diff() may not be combined');
      const m2 = hasD ? m1 + num('diff') : args[1]; if (m2 === undefined) throw new Error(effMsg); if (m2 === m1) throw new Error('m2 must differ from m1');
      const uneq = O.sd1 !== undefined || O.sd2 !== undefined; if (uneq && (O.sd1 === undefined || O.sd2 === undefined)) throw new Error('sd1() and sd2() go together'); if (uneq && O.sd !== undefined) throw new Error('sd() may not be combined with sd1() and sd2()');
      const s1 = uneq ? num('sd1') : num('sd', 1), s2 = uneq ? num('sd2') : s1; if (!(s1 > 0 && s2 > 0)) throw new Error('standard deviations must be positive');
      const z = !!O.knownsd, delta = m2 - m1;
      const f = (n1, n2) => { const v1 = s1 * s1 / n1, v2 = s2 * s2 / n2, lam = delta / Math.sqrt(v1 + v2); if (z) return zPow(lam); return tPow(uneq ? (v1 + v2) ** 2 / (v1 * v1 / (n1 - 1) + v2 * v2 / (n2 - 1)) : n1 + n2 - 2, lam); };
      const lo1 = (n2, ratio) => z ? 1e-6 : uneq ? (n2 == null ? Math.max(2, 2 / ratio) : 2) : (n2 == null ? 3 / (1 + ratio) : Math.max(1e-6, 3 - n2)), lo2 = n1 => z ? 1e-6 : uneq ? 2 : Math.max(1e-6, 3 - n1);
      o.title = (hasN ? 'Estimated power' : 'Estimated sample sizes') + ' for a two-sample means test';
      o.sub = [z ? 'z test' + (uneq ? '' : ' assuming sd1 = sd2 = sd') : uneq ? "Satterthwaite's t test assuming unequal variances" : 't test assuming sd1 = sd2 = sd', 'H0: m2 = m1  versus  Ha: m2 ' + sign(m2, m1) + ' m1'];
      o.params = [['delta', F4(delta)], ['m1', F4(m1)], ['m2', F4(m2)], ...(hasD ? [['diff', F4(delta)]] : [])]; Object.assign(R, { delta, m1, m2, diff: delta, sd: uneq ? undefined : s1, sd1: s1, sd2: s2, knownsds: z ? 1 : 0 });
      pair(f, lo1, lo2, uneq ? [['sd1', F4(s1)], ['sd2', F4(s2)]] : [['sd', F4(s1)]]);
      const simple = !uneq && !z && !O.compute && (R.nratio === 1 || R.nratio === undefined) && !(o.mode === 'power' && R.N1 !== R.N2);
      if (simple) o.rcode = 'power.t.test(' + (o.mode === 'power' ? 'n = ' + R.N1 : 'power = ' + pr) + ', delta = ' + this.cwRn(Math.abs(delta)) + ', sd = ' + s1 + ', sig.level = ' + ar + alt + ', strict = TRUE)   # n is per group' + (o.mode === 'n' ? '; Stata rounds it up' : '');
      else {
        const v = 'v1 <- ' + this.cwRn(s1 * s1) + ' / n1; v2 <- ' + this.cwRn(s2 * s2) + ' / n2; lam <- ' + this.cwRn(delta) + ' / sqrt(v1 + v2)';
        const body = z ? (one ? 'pnorm(abs(lam) - qnorm(1 - ' + ar + '))' : 'pnorm(lam - qnorm(1 - ' + ar + ' / 2)) + pnorm(-lam - qnorm(1 - ' + ar + ' / 2))') : 'nu <- ' + (uneq ? '(v1 + v2)^2 / (v1^2 / (n1 - 1) + v2^2 / (n2 - 1))' : 'n1 + n2 - 2') + '; q <- qt(1 - ' + ar + (one ? '' : ' / 2') + ', nu); ' + (one ? '1 - pt(q, nu, ncp = abs(lam))' : '1 - pt(q, nu, ncp = lam) + pt(-q, nu, ncp = lam)');
        const fn = 'pw <- function(n1, n2) { ' + v + '; ' + body + ' }';
        o.rcode = [fn, o.mode === 'power' ? 'pw(' + R.N1 + ', ' + R.N2 + ')   # the power' : O.compute ? 'ceiling(uniroot(function(x) pw(' + (String(O.compute).toUpperCase() === 'N2' ? R.N1 + ', x' : 'x, ' + R.N2) + ') - ' + pr + ', c(2, 1e7), tol = 1e-10)$root)   # the computed group' : 'n1 <- uniroot(function(x) pw(x, ' + R.nratio + ' * x) - ' + pr + ', c(2, 1e7), tol = 1e-10)$root; c(N1 = ceiling(n1), N2 = ceiling(' + R.nratio + ' * ceiling(n1)))'].join('\n');
      }
    } else if (M === 'twoproportions') {
      if (!args.length) throw new Error('p1 is required:  power twoproportions p1 p2'); if (args.length > 2) throw new Error('too many values: power twoproportions p1 p2');
      const p1 = args[0], alts = ['diff', 'ratio', 'rdiff', 'rrisk', 'oratio'].filter(k => O[k] !== undefined); if (alts.length > 1 || (alts.length && args.length > 1)) throw new Error('give the second proportion one way: p2, diff(), ratio(), rdiff(), rrisk() or oratio()');
      const ak = alts[0], av = ak ? num(ak) : undefined;
      const p2 = args.length > 1 ? args[1] : ak === 'diff' || ak === 'rdiff' ? p1 + av : ak === 'ratio' || ak === 'rrisk' ? p1 * av : ak === 'oratio' ? av * p1 / (1 - p1 + av * p1) : undefined;
      if (p2 === undefined) throw new Error(effMsg); if (!(p1 > 0 && p1 < 1 && p2 > 0 && p2 < 1)) throw new Error('proportions must be between 0 and 1'); if (p2 === p1) throw new Error('p2 must differ from p1');
      const test = String(O.test || 'chi2').toLowerCase(); if (test === 'lrchi2' || test === 'fisher') throw new Error('test(' + test + ') is not available here; the console computes Pearson\'s chi-squared test, test(chi2)'); if (test !== 'chi2') throw new Error('test(' + O.test + ') invalid -- chi2, lrchi2 or fisher');
      const cont = !!O.continuity, eff = String(O.effect || ({ ratio: 'ratio', rrisk: 'rrisk', oratio: 'oratio', rdiff: 'rdiff' })[ak] || 'diff').toLowerCase();
      const effs = { diff: [p2 - p1, '(difference)'], rdiff: [p2 - p1, '(risk difference)'], ratio: [p2 / p1, '(ratio)'], rrisk: [p2 / p1, '(relative risk)'], oratio: [p2 * (1 - p1) / (p1 * (1 - p2)), '(odds ratio)'] }; if (!effs[eff]) throw new Error('effect(' + O.effect + ') invalid -- diff, ratio, rdiff, rrisk or oratio');
      const f = (n1, n2) => { const pb = (n1 * p1 + n2 * p2) / (n1 + n2), sp = Math.sqrt(pb * (1 - pb) * (1 / n1 + 1 / n2)), sD = Math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2), c = cont ? (1 / n1 + 1 / n2) / 2 : 0, d = Math.abs(p2 - p1); return one ? D.pnorm((d - c - zc * sp) / sD) : D.pnorm((d - c - zc * sp) / sD) + D.pnorm((-d - c - zc * sp) / sD); };
      o.title = (hasN ? 'Estimated power' : 'Estimated sample sizes') + ' for a two-sample proportions test'; o.sub = ["Pearson's chi-squared test" + (cont ? ' with continuity correction' : ''), 'H0: p2 = p1  versus  Ha: p2 ' + sign(p2, p1) + ' p1'];
      const lab = { diff: 'diff', rdiff: 'risk diff', ratio: 'ratio', rrisk: 'rel. risk', oratio: 'odds ratio' };
      o.params = [['delta', F4(effs[eff][0]), '   ' + effs[eff][1]], ['p1', F4(p1)], ['p2', F4(p2)], ...(ak ? [[lab[ak], F4(av)]] : [])]; Object.assign(R, { delta: effs[eff][0], p1, p2, diff: p2 - p1, ratio: p2 / p1, oratio: effs.oratio[0] });
      pair(f, () => 1e-6, () => 1e-6, []);
      o.iter = o.mode === 'n' && (!one || cont);
      const simple = !cont && (R.nratio === 1) && !O.compute;
      if (simple) o.rcode = 'power.prop.test(' + (o.mode === 'power' ? 'n = ' + R.N1 : 'power = ' + pr) + ', p1 = ' + p1 + ', p2 = ' + this.cwRn(p2) + ', sig.level = ' + ar + alt + ', strict = TRUE)   # Pearson\'s chi-squared (pooled variance under H0); n is per group' + (o.mode === 'n' ? ', Stata rounds it up' : '');
      else o.rcode = ['pw <- function(n1, n2) { pb <- (n1 * ' + p1 + ' + n2 * ' + this.cwRn(p2) + ') / (n1 + n2); sp <- sqrt(pb * (1 - pb) * (1 / n1 + 1 / n2)); sd <- sqrt(' + p1 + ' * ' + this.cwRn(1 - p1) + ' / n1 + ' + this.cwRn(p2) + ' * ' + this.cwRn(1 - p2) + ' / n2); cc <- ' + (cont ? '(1 / n1 + 1 / n2) / 2' : '0') + '; d <- ' + this.cwRn(Math.abs(p2 - p1)) + '; q <- qnorm(1 - ' + ar + (one ? '' : ' / 2') + '); ' + (one ? 'pnorm((d - cc - q * sp) / sd)' : 'pnorm((d - cc - q * sp) / sd) + pnorm((-d - cc - q * sp) / sd)') + ' }', o.mode === 'power' ? 'pw(' + R.N1 + ', ' + R.N2 + ')   # the power' : O.compute ? 'ceiling(uniroot(function(x) pw(' + (String(O.compute).toUpperCase() === 'N2' ? R.N1 + ', x' : 'x, ' + R.N2) + ') - ' + pr + ', c(1, 1e8), tol = 1e-10)$root)   # the computed group' : 'n1 <- uniroot(function(x) pw(x, ' + R.nratio + ' * x) - ' + pr + ', c(1, 1e8), tol = 1e-10)$root; c(N1 = ceiling(n1), N2 = ceiling(' + R.nratio + ' * ceiling(n1)))'].join('\n');
    } else {
      if (args.length === 1) throw new Error('give two or more group means, or ngroups() and varmeans()');
      if (args.length && (O.varmeans !== undefined || O.ngroups !== undefined)) throw new Error('the group means may not be combined with ngroups() or varmeans()');
      const J = args.length || num('ngroups'); if (!(J >= 2 && J === Math.floor(J))) throw new Error(args.length ? 'two or more group means are needed' : 'ngroups() (an integer of 2 or more) and varmeans() are required, or give the group means');
      const mb = args.length ? args.reduce((t, v) => t + v, 0) / J : 0, Vm = args.length ? args.reduce((t, v) => t + (v - mb) ** 2, 0) / J : num('varmeans'), Ve = num('varerror', 1);
      if (Vm === undefined) throw new Error('varmeans() is required with ngroups()'); if (!(Vm > 0)) throw new Error('the group means must differ (the variance of the means must be positive)'); if (!(Ve > 0)) throw new Error('varerror() must be positive');
      const delta = Math.sqrt(Vm / Ve), f = N => { const d2 = N - J; if (!(d2 > 0)) return 0; return D.pnf(D.qf(1 - a, J - 1, d2), J - 1, d2, N * delta * delta, false); };
      o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for one-way ANOVA'; o.sub = ['F test for group effect', 'H0: delta = 0  versus  Ha: delta != 0'];
      const after = [['N_g', String(J)], ...args.map((m, i) => ['m' + (i + 1), F4(m)]), ['Var_m', F4(Vm)], ['Var_e', F4(Ve)]];
      Object.assign(R, { delta, N_g: J, Var_m: Vm, Var_e: Ve });
      if (hasN) {
        if (O.n !== undefined && O.npergroup !== undefined) throw new Error('n() and npergroup() may not be combined');
        const gN = O.n !== undefined ? intN('n', num('n')) : undefined, per = O.npergroup !== undefined ? intN('npergroup', num('npergroup')) : down(gN / J), N = J * per;
        if (!(per >= 1) || !(N > J)) throw new Error('the sample size must be larger than the number of groups');
        const p = f(N), exact = gN === undefined || Math.abs(N - gN) < 1e-9, groups = [['N', Ncol(N)], ['N per group', Ncol(per)]];
        if (!exact) o.actual = groups;
        o.params = [['alpha', F4(a)], ...(exact ? groups : [['N', Ncol(gN)]]), ['delta', F4(delta)], ...after]; o.estHead = 'Estimated power:'; o.est = [['power', F4(p)]]; Object.assign(R, { N, N_per_group: per, power: p, beta: 1 - p }); o.mode = 'power';
      } else {
        const Nf = this.cwSolve(f, p0, J + 1), per = up(Nf / J), N = J * per;
        o.iter = true; o.params = [['alpha', F4(a)], ['power', F4(p0)], ['delta', F4(delta)], ...after]; o.estHead = 'Estimated sample sizes:'; o.est = [['N', Ncol(N)], ['N per group', Ncol(per)]]; Object.assign(R, { N, N_per_group: per, power: p0, beta: 1 - p0 }); o.mode = 'n';
      }
      o.rcode = 'power.anova.test(groups = ' + J + ', ' + (o.mode === 'power' ? 'n = ' + R.N_per_group : 'power = ' + pr) + ', between.var = ' + +(Vm * J / (J - 1)).toPrecision(12) + ', within.var = ' + Ve + ', sig.level = ' + ar + ')   # between.var is var() of the means (divisor groups - 1); n is per group' + (o.mode === 'n' ? ', Stata rounds it up' : '');
    }
    return { text: this.cwText(o), rcode: o.rcode, r: R };
  }

  // ----- ciwidth onemean [, sd() width() probwidth() n() knownsd level() upper lower nfractional] ([PSS-3] ciwidth onemean)
  cwCiwidth(args, ostr) {
    const D = this._E.gmLib.dist, O = this.cwOpts(ostr, ['sd', 'width', 'probwidth', 'n', 'knownsd', 'level', 'upper', 'lower', 'nfractional', 'notitle', 'init', 'iterate', 'tolerance', 'ftolerance', 'parallel']);
    if (args.length) throw new Error('ciwidth onemean takes no values before the comma; give sd(), width() and probwidth() or n()');
    const num = (k, d) => this.cwON(O, k, d), F4 = v => this.cwF4(v), nfrac = !!O.nfractional, one = !!(O.upper || O.lower), z = !!O.knownsd;
    if (O.upper && O.lower) throw new Error('upper and lower may not be combined');
    const lvl = num('level', this.alpha ? +(100 * (1 - this.alpha())).toFixed(4) : 95); if (!(lvl > 10 && lvl < 99.99)) throw new Error('level() must be between 10 and 99.99');
    const a = 1 - lvl / 100, sd = num('sd', 1); if (!(sd > 0)) throw new Error('sd() must be positive');
    if (z && O.probwidth !== undefined) throw new Error('probwidth() may not be combined with knownsd');
    const w = num('width'), pw = num('probwidth'), hasN = O.n !== undefined;
    if (w !== undefined && !(w > 0)) throw new Error('width() must be positive'); if (pw !== undefined && !(pw > 0 && pw < 1)) throw new Error('probwidth() must be between 0 and 1');
    const n = hasN ? num('n') : undefined; if (hasN && (!(n > 1) || (!nfrac && n !== Math.floor(n)))) throw new Error(n > 1 ? 'n() must contain integers; specify nfractional to allow fractional sample sizes' : 'n() must be at least 2');
    const zq = D.qnorm(one ? 1 - a : 1 - a / 2), k = one ? 1 : 2, tq = m => D.qt(one ? 1 - a : 1 - a / 2, m - 1);
    const prW = (m, ww) => D.pchisq(m * (m - 1) * ww * ww / (k * k * sd * sd * tq(m) ** 2), m - 1, true);
    const kind = (z ? 'Normal ' : "Student's t ") + (one ? (O.upper ? 'upper' : 'lower') + ' one-sided CI' : 'two-sided CI'), o = { notitle: !!O.notitle, sub: [kind] }, R = { level: lvl, sd, knownsd: z ? 1 : 0 };
    const lev = ['level', lvl.toFixed(2)], Ncol = v => nfrac ? F4(v) : Math.round(v).toLocaleString('en-US');
    if (!hasN) {
      if (w === undefined) throw new Error('width() is required to compute the sample size');
      if (!z && pw === undefined) throw new Error('probwidth() is required to compute the sample size (or specify knownsd for a normal CI)');
      const nf = z ? (k * zq * sd / w) ** 2 : this.cwSolve(m => prW(m, w), pw, 1 + 1e-9), N = nfrac ? nf : Math.max(2, Math.ceil(nf - 1e-9));
      o.iter = !z; o.title = 'Estimated sample size for a one-mean CI'; o.params = [lev, ...(z ? [] : [['Pr_width', F4(pw)]]), ['width', F4(w)], ['sd', F4(sd)]]; o.estHead = 'Estimated sample size:'; o.est = [['N', Ncol(N)]];
      Object.assign(R, { N, width: w, Pr_width: pw });
      o.rcode = z ? 'ceiling((' + k + ' * qnorm(1 - ' + +a.toFixed(6) + (one ? '' : ' / 2') + ') * ' + sd + ' / ' + w + ')^2)   # normal CI, known sd' : 'pr <- function(n) pchisq(n * (n - 1) * ' + w + '^2 / (' + k * k + ' * ' + sd + '^2 * qt(1 - ' + +a.toFixed(6) + (one ? '' : ' / 2') + ', n - 1)^2), n - 1)   # Kupper and Hafner\nceiling(uniroot(function(n) pr(n) - ' + pw + ', c(2, 1e7), tol = 1e-10)$root)';
    } else if (w === undefined) {
      if (!z && pw === undefined) throw new Error('probwidth() is required to compute the CI width (or specify knownsd)');
      const ww = z ? k * zq * sd / Math.sqrt(n) : k * sd * tq(n) * Math.sqrt(D.qchisq(pw, n - 1, true) / (n * (n - 1)));
      o.title = 'Estimated width for a one-mean CI'; o.params = [lev, ['N', Ncol(n)], ...(z ? [] : [['Pr_width', F4(pw)]]), ['sd', F4(sd)]]; o.estHead = 'Estimated width:'; o.est = [['width', F4(ww)]];
      Object.assign(R, { N: n, width: ww, Pr_width: pw });
      o.rcode = z ? k + ' * qnorm(1 - ' + +a.toFixed(6) + (one ? '' : ' / 2') + ') * ' + sd + ' / sqrt(' + n + ')   # normal CI, known sd' : k + ' * ' + sd + ' * qt(1 - ' + +a.toFixed(6) + (one ? '' : ' / 2') + ', ' + (n - 1) + ') * sqrt(qchisq(' + pw + ', ' + (n - 1) + ') / (' + n + ' * ' + (n - 1) + '))';
    } else {
      if (z) throw new Error('with knownsd the width is fixed by n(); give n() or width(), not both');
      if (pw !== undefined) throw new Error('give two of n(), width() and probwidth()');
      const p = prW(n, w); o.title = 'Estimated probability of width for a one-mean CI'; o.params = [lev, ['N', Ncol(n)], ['width', F4(w)], ['sd', F4(sd)]]; o.estHead = 'Estimated probability of width:'; o.est = [['Pr_width', F4(p)]];
      Object.assign(R, { N: n, width: w, Pr_width: p });
      o.rcode = 'pchisq(' + n + ' * ' + (n - 1) + ' * ' + w + '^2 / (' + k * k + ' * ' + sd + '^2 * qt(1 - ' + +a.toFixed(6) + (one ? '' : ' / 2') + ', ' + (n - 1) + ')^2), ' + (n - 1) + ')';
    }
    return { text: this.cwText(o), rcode: o.rcode, r: R };
  }
  // GM26 console power end
