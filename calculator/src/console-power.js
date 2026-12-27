  // GM26 console power begin
  // build .150: Stata's power and precision commands ([PSS-2] power onemean, twomeans, pairedmeans, oneproportion,
  // twoproportions, onecorrelation and oneway; [PSS-3] ciwidth onemean). build .153: onevariance, twovariances and
  // twocorrelations; lists of values, which give Stata's table ([PSS-2] power, table); the effect size, from n() with
  // power(); the likelihood-ratio, Fisher and binomial tests of proportions. The sample size is computed by default; the
  // power (the CI width, or its probability) when n() is given. The formulas are each entry's Methods and
  // formulas; computed sample sizes are rounded up and given ones rounded down ([PSS-4] Unbalanced designs; nfractional
  // keeps the fractions); the layout is Stata's. No data are needed. The Tests ▾ planning pages log these commands.
  cwRun(s, then) {
    // build .154: _rc is Stata's return code (cwE), and a computation that fails says what Stata says (r(498))
    let o; try { o = this.cwCompute(s); } catch (e) { this.cpNote(s, String(e && e.message || e), 'err'); this._cqRc = e && e.rc || 198; if (then) then(); return true; }
    this._cpR = o.r; this.cqPrint(s, o.text, o.rcode); if (then) then(); return true;
  }
  cwE(msg, rc) { const e = new Error(msg); e.rc = rc; return e; }
  cwFail(what) { return this.cwE('failure to compute ' + (what || 'sample size') + ';\n    Missing values encountered when evaluating the power function.  It is\n    likely that the estimate is not achievable.', 498); }
  // a number option: one value (a list makes a table of results in Stata, not available here)
  cwON(O, k, def) {
    if (O[k] === undefined) return def; const v = O[k];
    if (v === true) throw new Error(k + '() requires a value');
    const t = String(v).trim();
    if (/\s|\(/.test(t)) throw new Error(k + '(' + t + ') takes one number');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) throw new Error(k + '(' + t + ') invalid -- a number is required');
    return Number(t);
  }
  cwOpts(str, allowed) {
    const O = this.ckOpts(str), out = {}, later = ['graph', 'saving', 'fpc', 'cluster', 'k1', 'k2', 'm1', 'm2', 'rho', 'cvcluster', 'critvalues', 'showgrid', 'showtable'];
    for (const k0 of Object.keys(O)) {
      let k = k0; if (/^nfrac/.test(k) && 'nfractional'.startsWith(k)) k = 'nfractional'; if (k === 'knownsds') k = 'knownsd'; if (k === 'nolog' || k === 'nodots') continue;
      if (k === 'log' || k === 'dots') throw new Error('option ' + k + ' (the iteration log) is not available here: the solution is found without Stata\'s iterations. Nothing was run.');
      if (!allowed.includes(k)) { if (later.includes(k) || /^n\d+$/.test(k)) throw new Error('option ' + k0 + (O[k0] === true ? '' : '()') + ' is not available here' + (k === 'graph' ? ' — lists of values print the table of results without it' : '') + '. Nothing was run.'); throw new Error('option ' + k0 + ' not allowed'); }
      out[k] = O[k0];
    }
    return out;
  }
  // a value in Stata's %9.4f, a count in %9.0fc (or %9.4f with nfractional)
  // build .154: a number wider than nine columns is shown as 1.23e+05, a count first loses its commas (Stata 19's log)
  cwF4(v) { if (!Number.isFinite(v)) return '.'; const t = (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4); return t.length <= 9 ? t : this.cwE2(v); }
  cwE2(v) { return v.toExponential(2).replace(/e([+-])(\d)$/, 'e$10$2'); }
  cwCnt(v) { const r = Math.round(v), t = r.toLocaleString('en-US'); return t.length <= 9 ? t : String(r).length <= 9 ? String(r) : this.cwE2(r); }
  // a number in R code, without floating-point noise
  cwRn(v) { return String(+(+v).toPrecision(12)); }
  cwRow(k, v) { return String(k).padStart(13) + ' = ' + String(v).padStart(9); }
  cwText(o) {
    const L = [];
    if (o.iter) L.push('Performing iteration ...', '');
    if (!o.notitle) L.push(o.title, ...o.sub, '');
    L.push('Study parameters:', '');
    const c1 = o.params.map(([k, v, x]) => this.cwRow(k, v) + (x || '')), c2 = (o.params2 || []).map(([k, v]) => this.cwRow(k, v));
    for (let i = 0; i < Math.max(c1.length, c2.length); i++) L.push(c2[i] ? (c1[i] || '').padEnd(25) + c2[i] : c1[i]);
    L.push('');
    if (o.actual) L.push('Actual sample sizes:', '', ...o.actual.map(([k, v]) => this.cwRow(k, v)), '');
    L.push(o.estHead, '', ...o.est.map(([k, v, x]) => this.cwRow(k, v) + (x || '')));
    return L.join('\n');
  }
  // the smallest n >= lo where f(n) reaches the target (f rises with n)
  // (a power that cannot be computed, at almost no degrees of freedom, counts as not reached)
  cwSolve(f, target, lo, what) {
    const D = this._E.gmLib.dist, g = x => { const v = f(x); return Number.isFinite(v) ? v - target : -1; };
    let a = lo, fa = g(a); if (fa >= 0) return a;
    // build .153: the search ends at 10^15: a power that no n reaches (3 in one group, however many in the other) was
    // answered with a sample size of 3e16, where the distributions no longer have digits
    let b = Math.max(2 * a, a + 2), fb = g(b);
    while (!(fb > 0) && b < 1e15) { a = b; fa = fb; b *= 2; fb = g(b); }
    if (!(fb > 0)) throw this.cwFail(what);
    return D.uniroot(g, a, b, { tol: 1e-12, maxiter: 5000 }).root;
  }
  // the smallest departure d > 0 from the null value whose power g(d) reaches p0; lim: where the parameter's range ends
  cwEffect(g, p0, st, lim) {
    const D = this._E.gmLib.dist, f = x => { const v = g(x); return Number.isFinite(v) ? v - p0 : -1; }, end = lim * (1 - 1e-9);
    let a = Math.min(st, end) * 1e-9, b = Math.min(st, end), k = 0; while (!(f(b) > 0) && b < end && k++ < 400) { a = b; b = Math.min(b * 1.5, end); }
    if (!(f(b) > 0)) throw new Error('no effect size gives the requested power with this sample size. Nothing was computed.');
    return D.uniroot(f, a, b, { tol: 1e-14, maxiter: 5000 }).root;
  }
  // a numlist: 1 2 3, 1/5, 20(10)60 or 20[10]60; the values without floating-point noise
  cwNl(t, what) {
    const out = [], bad = () => { throw new Error(what + ' invalid -- invalid numlist: ' + t); }, nu = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?', T = String(t).replace(/,/g, ' ').trim().split(/\s+/).filter(Boolean); if (!T.length) bad();
    for (const k of T) { let m; if (new RegExp('^' + nu + '$', 'i').test(k)) { out.push(Number(k)); continue; }
      if (!(m = k.match(new RegExp('^(' + nu + ')(?:\\((' + nu + ')\\)|\\[(' + nu + ')\\]|/)(' + nu + ')$', 'i')))) bad();
      const a = +m[1], b = +m[4]; let d = m[2] !== undefined ? +m[2] : m[3] !== undefined ? +m[3] : (b >= a ? 1 : -1); if (!d || (b - a) / d < -1e-9) bad();
      for (let q = 0; q <= Math.floor((b - a) / d + 1e-9); q++) { out.push(+(a + q * d).toPrecision(12)); if (out.length > 1000) throw new Error('too many values: 1,000 studies at most here'); } }
    return out;
  }
  cwCompute(s) {
    const ci = this.cxTopComma ? this.cxTopComma(s) : s.indexOf(','), head = (ci >= 0 ? s.slice(0, ci) : s).trim(), ostr = ci >= 0 ? s.slice(ci + 1) : '';
    const hm = head.match(/^(\S+)(?:\s+([A-Za-z]\w*))?\s*([\s\S]*)$/), cmd = hm[1].toLowerCase(); let M = (hm[2] || '').toLowerCase();
    // the arguments: a number, or (a list)
    const A = []; let rest = hm[3].trim(); while (rest) { const m = rest.match(/^\(((?:[^()]|\([^()]*\))*)\)\s*/) || rest.match(/^([^\s()]+)\s*/); if (!m) throw new Error('unbalanced parentheses in ' + rest); rest = rest.slice(m[0].length);
      if (m[0][0] !== '(' && !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(m[1])) throw new Error(m[1] + ' invalid -- the values after the method are numbers, a list of them in parentheses (a matrix name is not available here)'); A.push(this.cwNl(m[1], m[1])); }
    const ciw = cmd === 'ciwidth', methods = ciw ? ['onemean'] : ['onemean', 'twomeans', 'pairedmeans', 'oneproportion', 'twoproportions', 'onecorrelation', 'twocorrelations', 'onevariance', 'twovariances', 'oneway'];
    if (!M) throw new Error(ciw ? 'ciwidth: a method is required, e.g.  ciwidth onemean, sd(1) width(0.5) knownsd' : 'power: a method is required, e.g.  power twomeans 0 0.5');
    M = methods.find(k => k === M) || methods.find(k => k.startsWith(M) && M.length >= 6) || M;   // power oneprop, twocorr …
    if (!methods.includes(M)) throw new Error(ciw ? 'ciwidth ' + M + ' is not available here; the console runs ciwidth onemean' : 'power ' + M + ' is not available here; the console runs power ' + methods.join(', ') + ', and ciwidth onemean');
    // build .153: Stata's starred options take lists; several values anywhere give a table with one row for each study
    const O = this.ckOpts(ostr), star = ['alpha', 'power', 'beta', 'n', 'n1', 'n2', 'nratio', 'sd', 'sd1', 'sd2', 'diff', 'corr', 'sddiff', 'altdiff', 'nulldiff', 'ratio', 'rdiff', 'rrisk', 'oratio', 'varmeans', 'varerror', 'npergroup', ...(ciw ? ['level', 'width', 'probwidth'] : [])];
    const par = !!O.parallel, tk = Object.keys(O).find(k => /^tab(l(e)?)?$/.test(k)), tb = tk ? O[tk] : undefined, not = !!O.notable; for (const k of ['parallel', 'notable', tk]) delete O[k];
    // the order in which the values vary: the arguments first, then n() and power(), then alpha(), then the method's options
    const rank = k => /^n/.test(k) && k !== 'nulldiff' ? 0 : /^(power|beta|probwidth)$/.test(k) ? 1 : /^(alpha|level)$/.test(k) ? 2 : 3, L = [...A.map((v, i) => ({ i, v })), ...Object.keys(O).filter(k => star.includes(k) && O[k] !== true && !(k === 'sd' && /var/.test(M))).sort((a, b) => rank(a) - rank(b)).map(k => ({ k, v: this.cwNl(O[k], k + '()') }))];
    const total = par ? Math.max(1, ...L.map(z => z.v.length)) : L.reduce((t, z) => t * z.v.length, 1); if (total > 1000) throw new Error('too many studies (' + total + '); 1,000 at most here');
    const os = X => Object.keys(X).map(k => X[k] === true ? k : k + '(' + X[k] + ')').join(' '), one = (args, X) => ciw ? this.cwCiwidth(args, os(X), true) : this.cwPower(M, args, os(X), true);
    if (O.critvalues && total === 1 && !tk) throw new Error('critvalues: the critical values are shown in the table of results here; add the option table');
    if (total === 1 && !tk) { const X = { ...O }; L.forEach(z => { if (z.k) X[z.k] = String(z.v[0]); }); const o = one(A.map(v => v[0]), X); return { text: this.cwText(o), rcode: o.rcode, r: o.r }; }
    const res = []; for (let q = 0; q < total; q++) { let t = q; const args = [], X = { ...O }; for (const z of L) { const v = par ? z.v[Math.min(q, z.v.length - 1)] : z.v[t % z.v.length]; if (!par) t = Math.floor(t / z.v.length); if (z.k) X[z.k] = String(v); else args[z.i] = v; } res.push(one(args, X)); }
    if (new Set(res.map(o => o.sub.join('|'))).size > 1) throw new Error('with onesided, every alternative value must lie on the same side of the null value. Nothing was computed.');
    const o0 = res[0], T = this.cwTable(M, ciw, O, A, res, tb), top = [...(o0.iter ? ['Performing iteration ...', ''] : []), ...(o0.notitle ? [] : [o0.title, ...o0.sub, ''])];
    return { text: [...top, ...(not ? [] : T)].join('\n').replace(/\n+$/, ''), rcode: res.length > 60 ? o0.rcode + '\n# … the same for the other ' + (res.length - 1) + ' studies' : res.map((o, i) => (res.length > 1 ? '# study ' + (i + 1) + '\n' : '') + o.rcode).join('\n'), r: res[res.length - 1].r };
  }
  // a number in one of Stata's formats: %7.4g, %7.0gc, %7.3f, %14.0fc …
  cwFmt(v, fmt) {
    const m = String(fmt).match(/^%-?(\d+)\.(\d+)([fg])(c?)$/i); if (!m) throw new Error('formats(): ' + fmt + ' is not a numeric format that is available here (%7.4g, %7.0gc, %7.3f …)');
    if (!Number.isFinite(v)) return '.'; const w = +m[1], d = +m[2], com = t => m[4] ? t.replace(/^(-?)(\d+)/, (a, s0, n) => s0 + n.replace(/\B(?=(\d{3})+$)/g, ',')) : t, z = t => t.replace(/^(-?)0\./, '$1.');
    if (/f/i.test(m[3])) { const t = com(v.toFixed(d)); return t.length > w && m[4] ? v.toFixed(d) : t; }
    if (v === 0) return '0'; const a = Math.abs(v);
    if (Number.isInteger(v) && String(v).length <= w) { const t = com(String(v)); return t.length <= w ? t : String(v); }
    if (a >= 1e-4) for (let p = Math.max(d || w, Math.floor(Math.log10(a)) + 1 > (d || w) ? Math.floor(Math.log10(a)) + 1 : 1); p >= 1; p--) { if (p < Math.floor(Math.log10(a)) + 1) break; const t = z(String(Number(v.toPrecision(Math.min(p, 17))))); if (!/e/i.test(t) && t.length <= w) return t; }
    for (let p = Math.max(0, w - 6 - (v < 0 ? 1 : 0)); p >= 0; p--) { const t = v.toExponential(p).replace(/e([+-])(\d)$/, 'e$10$2'); if (t.length <= w) return t; } return v.toExponential(0);
  }
  // build .153: Stata's table of results ([PSS-2] power, table): %7.0gc for counts and %7.4g for the rest, each column one
  // wider than its format or its label; table(columns[, add labels() widths() formats() separator()])
  cwTable(M, ciw, O, A, res, tb) {
    const has = (...k) => k.some(q => O[q] !== undefined), am = A.length, pb = O.beta !== undefined ? 'beta' : 'power', two = /^two/.test(M), bin = /^binomial$/i.test(String(O.test || '')), fis = /^fisher$/i.test(String(O.test || ''));
    const J = M === 'oneway' ? Math.max(...res.map(o => (o.r.m || []).length)) : 0, ms = Array.from({ length: J }, (_, i) => 'm' + (i + 1)), opt = (...k) => k.filter(q => O[q] !== undefined), sdv = O.sd !== undefined && /variance/.test(M);
    const D = ciw ? [has('alpha') ? 'alpha' : 'level', 'N', ...(has('probwidth') || !O.knownsd ? ['Pr_width'] : []), 'width', 'sd']
      : ['alpha', ...(bin || fis ? ['alpha_a'] : []), pb, 'N', ...(two ? ['N1', 'N2', ...opt('nratio')] : M === 'oneway' ? (res[0].r.N_per_group === undefined ? ['N_avg', ...ms.map((k, i) => 'N' + (i + 1))] : ['N_per_group']) : []), 'delta',
        ...({ onemean: ['m0', 'ma', ...opt('diff'), 'sd'], twomeans: ['m1', 'm2', ...opt('diff'), ...(has('sd1', 'sd2') ? ['sd1', 'sd2'] : ['sd'])], pairedmeans: ['d0', 'da', ...(am ? ['ma1', 'ma2'] : []), 'sd_d', ...opt('sd', 'sd1', 'sd2', 'corr')], oneproportion: ['p0', 'pa', ...opt('diff'), ...(O.critvalues ? ['C_l', 'C_u'] : [])],
          twoproportions: ['p1', 'p2', ...opt('diff', 'ratio', 'rdiff', 'rrisk', 'oratio')], onecorrelation: ['r0', 'ra'], twocorrelations: ['r1', 'r2', ...opt('diff')], onevariance: [...(sdv ? ['s0', 'sa'] : ['v0', 'va']), ...opt('ratio')], twovariances: [...(sdv ? ['s1', 's2'] : ['v1', 'v2']), ...opt('ratio')], oneway: ['N_g', ...ms, ...(O.contrast !== undefined ? ['Cm', 'c0', 'Var_Cm'] : ['Var_m']), 'Var_e'] })[M]];
    const target = { onemean: 'ma', twomeans: 'm2', pairedmeans: 'da', oneproportion: 'pa', twoproportions: 'p2', onecorrelation: 'ra', twocorrelations: 'r2', onevariance: sdv ? 'sa' : 'va', twovariances: sdv ? 's2' : 'v2', oneway: 'Var_m' }[M];
    const val = (o, k) => { const r = o.r; if (k === 'target') k = target; if (k === 'target' && O.contrast !== undefined) k = 'Var_Cm'; if (/^m\d+$/.test(k) && M === 'oneway') return (r.m || [])[+k.slice(1) - 1]; if (k === 'rdiff') return r.diff; if (k === 'rrisk') return r.ratio; return r[k]; };
    const all = [...new Set([...D.filter(k => !/^(alpha|level|alpha_a|power|beta|N)$/.test(k) || k !== pb), ...(ciw ? ['level', 'alpha'] : ['beta', 'power']), 'diff', 'ratio', 'oratio', 'nratio', 'sd', ...(sdv || !/variance/.test(M) ? [] : ['s0', 'sa', 's1', 's2']), 'target'])];
    // table([col[:label] …][, options])
    let cols = D.slice(); const lab = {}, W = {}, F = {}; let sep = 0, head = true, tail = true, un = s2 => String(s2).replace(/^[`"“”]+|["'“”]+$/g, '');
    if (tb && tb !== true) {
      let q = 0, dep = 0, at = -1; for (let i = 0; i < tb.length; i++) { const c = tb[i]; if (c === '"') q ^= 1; if (q) continue; if (c === '(') dep++; else if (c === ')') dep--; else if (c === ',' && !dep) { at = i; break; } }
      const cs = (at < 0 ? tb : tb.slice(0, at)).trim(), to = at < 0 ? {} : this.ckOpts(tb.slice(at + 1)), list = [];
      let rs = cs; while (rs) { const m = rs.match(/^([A-Za-z_]\w*)(?::(?:`"([^"]*)"'|"([^"]*)"|(\S+)))?\s*/); if (!m) throw new Error('table(): cannot read ' + rs); rs = rs.slice(m[0].length); if (m[1] === '_all') { const pw = ciw ? [] : ['power', 'beta']; ['alpha', ...(ciw ? ['level'] : []), ...pw, ...D, ...all].forEach(k => { if (k !== 'target' && val(res[0], k) !== undefined && !list.includes(k)) list.push(k); });
          const rk = k => { const i = ['alpha', 'level', 'alpha_a', 'power', 'beta', 'N'].indexOf(k); return i >= 0 ? i : /^(diff|ratio|rdiff|rrisk|oratio)$/.test(k) ? 50 : /^(sd|sd1|sd2|sd_d|corr|C_l|C_u|width)$/.test(k) ? 60 : 20; }; list.sort((x, y) => rk(x) - rk(y)); continue; }
        if (val(res[0], m[1]) === undefined) throw new Error('table(): column ' + m[1] + ' is not available with ' + (ciw ? 'ciwidth ' : 'power ') + M + ' here'); if (!list.includes(m[1])) list.push(m[1]); const l = m[2] ?? m[3] ?? m[4]; if (l !== undefined) lab[m[1]] = l; }
      const bt = Object.keys(to).find(k => !/^(add|lab(el|els)?|wid(th|ths)?|form(at|ats)?|sep(arator)?|noheader|continue)$/.test(k)); if (bt) throw new Error('table(, ' + bt + ') is not available here (add, labels(), widths(), formats(), separator(), noheader and continue are)');
      if (list.length) cols = to.add ? [...cols, ...list.filter(k => !cols.includes(k))] : list;
      const get = re => { const k = Object.keys(to).find(z => re.test(z)); return k ? to[k] : undefined; };
      // labels(), widths() and formats(): pairs (column value …), or a list of values in the columns' order
      const pairs = (t, dst, num) => { if (t === undefined) return; const tk2 = String(t).match(/`"[^"]*"'|"[^"]*"|“[^”]*”|”[^”]*”|\S+/g) || []; if (tk2.length && cols.includes(tk2[0])) { for (let i = 0; i < tk2.length; i += 2) { if (!cols.includes(tk2[i]) || tk2[i + 1] === undefined) throw new Error('table(): ' + tk2[i] + ' is not one of the displayed columns'); dst[tk2[i]] = num ? Number(tk2[i + 1]) : un(tk2[i + 1]); } }
        else { if (tk2.length > cols.length) throw new Error('table(): more values than columns'); cols.forEach((c, i) => { const v = tk2[Math.min(i, tk2.length - 1)]; if (v === undefined || v === '.' || un(v) === '') return; dst[c] = num ? Number(v) : un(v); }); } };
      pairs(get(/^lab/), lab); pairs(get(/^form/), F); pairs(get(/^wid/), W, true); const sp = get(/^sep/); if (sp !== undefined) { sep = Number(sp); if (!(Number.isInteger(sep) && sep >= 0)) throw new Error('separator() takes a nonnegative integer'); } head = !to.noheader; tail = !to.continue;
    }
    const isN = k => /^(N|N\d+|N_per_group|N_g|C_l|C_u)$/.test(k), rows = res.map(o => cols.map(k => { const v = val(o, k); return this.cwFmt(isN(k) ? v : +(+v).toPrecision(14), F[k] || (isN(k) && Number.isInteger(v) ? '%7.0gc' : '%7.4g')); }));
    const w = cols.map((k, i) => Math.max((lab[k] || k).length + 1, (F[k] ? +F[k].match(/%-?(\d+)/)[1] : 7) + 1, W[k] || 0, ...rows.map(r => r[i].length + 1))), tot = w.reduce((t, v) => t + v, 0) + 1, bar = c => '  ' + c + '-'.repeat(tot) + c;
    return [...(head ? [bar('+'), '  |' + cols.map((k, i) => (lab[k] || k).padStart(w[i])).join('') + ' |', bar('|')] : []), ...rows.flatMap((r, i) => [...(sep && i && i % sep === 0 ? [bar('|')] : []), '  |' + r.map((t, j) => t.padStart(w[j])).join('') + ' |']), ...(tail ? [bar('+')] : [])];
  }

  cwPower(M, args, ostr) {
    const D = this._E.gmLib.dist, common = ['alpha', 'power', 'beta', 'n', 'nfractional', 'onesided', 'notitle', 'init', 'iterate', 'tolerance', 'ftolerance', 'direction', 'parallel'];
    const extra = { onemean: ['sd', 'diff', 'knownsd'], twomeans: ['sd', 'sd1', 'sd2', 'diff', 'knownsd', 'n1', 'n2', 'nratio', 'compute'], pairedmeans: ['altdiff', 'nulldiff', 'sddiff', 'corr', 'sd', 'sd1', 'sd2', 'knownsd'], oneproportion: ['diff', 'test', 'continuity', 'critvalues'], twoproportions: ['diff', 'ratio', 'rdiff', 'rrisk', 'oratio', 'effect', 'test', 'continuity', 'n1', 'n2', 'nratio', 'compute'], onecorrelation: ['diff'], twocorrelations: ['diff', 'n1', 'n2', 'nratio', 'compute'], onevariance: ['ratio', 'sd'], twovariances: ['ratio', 'sd', 'n1', 'n2', 'nratio', 'compute'], oneway: ['ngroups', 'varmeans', 'varerror', 'npergroup', 'contrast', 'grweights', ...Array.from({ length: 60 }, (_, i) => 'n' + (i + 1))] }[M];
    const O = this.cwOpts(ostr, [...common, ...extra]), num = (k, d) => this.cwON(O, k, d), F4 = v => this.cwF4(v), CI = v => this.cwCnt(v);
    const a = num('alpha', 0.05); if (!(a > 0 && a < 1)) throw this.cwE('option alpha() must contain numbers between 0 and 1', 121);
    if (O.power !== undefined && O.beta !== undefined) throw new Error('only one of power() or beta() is allowed');
    const p0 = O.beta !== undefined ? 1 - num('beta') : num('power', 0.8); if (!(p0 > 0 && p0 < 1)) throw this.cwE('option ' + (O.beta !== undefined ? 'beta' : 'power') + '() must contain numbers between 0 and 1', 121);
    const pRow = O.beta !== undefined ? ['beta', F4(1 - p0)] : ['power', F4(p0)];   // build .154: beta() is listed as beta
    const one = !!O.onesided, nfrac = !!O.nfractional, two = /^two/.test(M);
    const hasN = O.n !== undefined || (two && !O.compute && (O.n1 !== undefined || O.n2 !== undefined)) || (M === 'oneway' && (O.npergroup !== undefined || Object.keys(O).some(k => /^n\d+$/.test(k))));
    // build .153: n() with power() (or beta()) computes the smallest effect size that has the power, in direction()
    const eff = hasN && (O.power !== undefined || O.beta !== undefined), dirT = String(O.direction === undefined ? 'upper' : O.direction).toLowerCase(), low = 'lower'.startsWith(dirT), sg = low ? -1 : 1;
    if (O.direction !== undefined && !('upper'.startsWith(dirT) || low)) throw new Error('direction() takes upper or lower'); if (O.direction !== undefined && !eff) throw new Error('direction() is used only when the effect size is computed, from n() and power(). Nothing was run.');
    if ((!hasN || eff) && !(p0 > a)) throw this.cwFail(eff ? 'effect size' : 'sample size');
    if (one && M === 'oneway') throw new Error('option onesided not allowed with the overall F test');
    if (hasN && O.nfractional && !two && M !== 'oneway' && O.n !== undefined && Number.isInteger(Number(O.n))) throw new Error('nfractional is allowed only when the sample size is computed (leave out n(), or leave out nfractional). Nothing was run.');
    const word = { onemean: ['mean', 'null and alternative means'], twomeans: ['mean', 'control-group and experimental-group means'], pairedmeans: ['mean difference', 'null and alternative mean differences'], oneproportion: ['proportion', 'null and alternative proportions'], twoproportions: ['proportion', 'control-group and experimental-group proportions'], onecorrelation: ['correlation', 'null and alternative correlations'], twocorrelations: ['correlation', 'control-group and experimental-group correlations'] }[M] || ['value', 'the two values'];
    const sdPair = () => new Error(O.sd2 === undefined ? 'option sd2() must be specified with option sd1()' : 'option sd1() must be specified with option sd2()');
    const same = () => new Error(word[1] + ' are equal; this is not allowed'), effMsg = (two ? 'experimental-group ' : 'alternative ') + word[0] + ' is required to compute ' + (hasN ? 'power' : 'sample size'), need = v => { if (eff ? v !== undefined : v === undefined) throw new Error(eff ? 'n() and power() together compute the effect size: leave out the alternative value, or leave out power() to compute the power' : effMsg); };
    const both = (nul, alt2) => (one ? (low ? '<' : '>') + ' ' + nul : '!= ' + nul) + '; ' + alt2 + (low ? ' < ' : ' > ') + nul;   // Ha of the effect-size output
    const zc = D.qnorm(one ? 1 - a : 1 - a / 2), Ncol = v => nfrac ? F4(v) : CI(v);
    const zPow = lam => one ? D.pnorm(Math.abs(lam) - zc) : D.pnorm(lam - zc) + D.pnorm(-lam - zc);
    const tPow = (nu, lam) => { if (!(nu >= 1 - 1e-9)) return NaN; if (nu > 1e9) return zPow(lam); const q = D.qt(one ? 1 - a : 1 - a / 2, nu); return one ? D.pnt(q, nu, Math.abs(lam), false) : D.pnt(q, nu, lam, false) + D.pnt(-q, nu, lam, true); };
    const intN = (k, v) => { if (!(v > 0) || (v !== Math.floor(v) && !(nfrac && (two || M === 'oneway')))) throw this.cwE('option ' + k + '() must contain positive integers', 121); return v; };
    const up = v => nfrac ? v : Math.ceil(v - 1e-9), down = v => nfrac ? v : Math.floor(v + 1e-9);
    const sign = (x, y) => one ? (x > y ? '>' : '<') : '!=';
    const R = { alpha: a, onesided: one ? 1 : 0, nfractional: nfrac ? 1 : 0 };
    const o = { notitle: !!O.notitle, sub: [] }, ar = String(a), pr = String(+p0.toFixed(6)), alt = one ? ', alternative = "one.sided"' : '';
    // R code of an effect size: the power as a function of x, solved for x
    const rEff = (body, back) => ['zp <- function(lam) ' + (one ? 'pnorm(lam - qnorm(1 - ' + ar + '))' : 'pnorm(lam - qnorm(1 - ' + ar + ' / 2)) + pnorm(-lam - qnorm(1 - ' + ar + ' / 2))'), 'x <- uniroot(function(x) ' + body + ' - ' + pr + ', c(1e-9, 100), tol = 1e-12)$root', back].join('\n');
    const oneN = minN => { const n = intN('n', num('n')); if (eff && !(n >= minN)) throw this.cwFail('effect size'); return n; };   // build .154: too small an n() gives a missing power
    // the output of the effect-size computation: title, H0/Ha line, the given values, delta and the target
    const effOut = (what, H, rows, est, est2, iter) => { o.title = 'Estimated ' + what[0]; o.sub.push(H); o.params = [['alpha', F4(a)], pRow, ...rows]; o.estHead = 'Estimated effect size and ' + what[1] + ':'; o.est = [est, ...est2]; o.iter = iter; Object.assign(R, { power: p0, beta: 1 - p0 }); o.mode = 'effect'; };
    // R code of a two-sample size or power from its power function
    const two2R = (fn, lo) => [fn, o.mode === 'power' ? 'pw(' + R.N1 + ', ' + R.N2 + ')   # the power' : O.compute ? 'ceiling(uniroot(function(x) pw(' + (String(O.compute).toUpperCase() === 'N2' ? R.N1 + ', x' : 'x, ' + R.N2) + ') - ' + pr + ', c(' + lo + ', 1e7), extendInt = "upX", tol = 1e-10)$root)   # the computed group' : 'n1 <- uniroot(function(x) pw(x, ' + R.nratio + ' * x) - ' + pr + ', c(' + this.cwRn(Math.max(lo, lo / R.nratio)) + ', 1e7), extendInt = "upX", tol = 1e-10)$root; c(N1 = ceiling(n1), N2 = ceiling(' + R.nratio + ' * ceiling(n1)))'].join('\n');
    // ----- one sample (onemean, pairedmeans, oneproportion, onecorrelation): N, or the power at n(); the search starts
    // where the test has one degree of freedom (t) or just above its minimum (z, Fisher's z)
    const single = (f, start, iter, minN) => {
      if (hasN) {
        const n = oneN(minN);
        const p = n >= minN ? f(n) : NaN; o.params = [['alpha', F4(a)], ['N', Ncol(n)], ...o.params]; o.estHead = 'Estimated power:'; o.est = [['power', F4(p)]];
        Object.assign(R, { N: n, power: p, beta: 1 - p }); o.mode = 'power'; return;
      }
      const nf = this.cwSolve(f, p0, start); if (iter && nf < 1) throw this.cwFail(); const N = nfrac ? nf : Math.max(up(nf), minN);
      o.iter = iter; o.params = [['alpha', F4(a)], pRow, ...o.params]; o.estHead = 'Estimated sample size:'; o.est = [['N', Ncol(N)]];
      Object.assign(R, { N, power: p0, beta: 1 - p0 }); o.mode = 'n'; o.nf = nf;
    };
    // the group sizes from n(), n1(), n2() and nratio(), and the rows that show them
    const sizes = ratio => {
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
      const bal = Math.abs(n1 - n2) < 1e-12, onlyN = gN !== undefined && g1 === undefined && g2 === undefined, ra = n2 / n1;
      const exact = (gN === undefined || Math.abs(n1 + n2 - gN) < 1e-9) && (O.nratio === undefined || Math.abs(ra - ratio) < 1e-9);
      const groups = onlyN && bal ? [['N', Ncol(n1 + n2)], ['N per group', Ncol(n1)]] : [['N', Ncol(n1 + n2)], ['N1', Ncol(n1)], ['N2', Ncol(n2)], ...(bal ? [] : [['N2/N1', F4(ra)]])];
      const givenRows = [...(gN !== undefined ? [['N', Ncol(gN)]] : []), ...(g1 !== undefined ? [['N1', Ncol(g1)]] : []), ...(g2 !== undefined ? [['N2', Ncol(g2)]] : []), ...(O.nratio !== undefined ? [['N2/N1', F4(ratio)]] : [])];
      return { n1, n2, ra, exact, groups, givenRows };
    };
    // ----- two samples (twomeans, twoproportions …): f(n1, n2); lo1(n2, ratio) and lo2(n1) where the search for n1 or n2 starts
    const pair = (f, lo1, lo2, rowsAfter) => {
      const ratio = num('nratio', 1); if (!(ratio > 0)) throw new Error('nratio() must be positive');
      const cmp = O.compute ? String(O.compute).trim().toUpperCase() : '';
      if (cmp && cmp !== 'N1' && cmp !== 'N2') throw new Error('compute() takes N1 or N2');
      if (cmp) {
        const k = cmp === 'N2' ? 'n1' : 'n2', given = O[k] === undefined ? undefined : intN(k, num(k)); if (given === undefined) throw new Error('compute(' + cmp + ') requires ' + k + '()');
        if (O.n !== undefined) throw new Error('n() may not be combined with compute()');
        const g = cmp === 'N2' ? (x => f(given, x)) : (x => f(x, given)), xf = this.cwSolve(g, p0, cmp === 'N2' ? lo2(given) : lo1(given), 'sample size'), X = up(xf);
        o.iter = true; o.params = [['alpha', F4(a)], pRow, ...o.params, ...rowsAfter, [cmp === 'N2' ? 'N1' : 'N2', Ncol(given)]];
        o.estHead = 'Estimated sample sizes:'; o.est = [['N', Ncol(given + X)], [cmp, Ncol(X)]];
        const n1 = cmp === 'N2' ? given : X, n2 = cmp === 'N2' ? X : given; Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: n2 / n1, power: p0, beta: 1 - p0 }); o.mode = 'n'; return;
      }
      if (hasN) {
        const Z = sizes(ratio), { n1, n2, ra, exact, groups, givenRows } = Z, p = f(n1, n2); if (!exact) o.actual = groups;
        o.params = [['alpha', F4(a)], ...(exact ? groups : givenRows), ...o.params, ...rowsAfter.filter(r => r[0] !== 'N2/N1')];
        o.estHead = 'Estimated power:'; o.est = [['power', F4(p)]]; Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: ra, power: p, beta: 1 - p }); o.mode = 'power'; o.n1 = n1; o.n2 = n2; return;
      }
      const n1f = this.cwSolve(x => f(x, ratio * x), p0, lo1(null, ratio)), n1 = up(n1f), n2 = nfrac ? ratio * n1f : Math.ceil(ratio * n1 - 1e-9);
      o.iter = true; o.params = [['alpha', F4(a)], pRow, ...o.params, ...rowsAfter, ...(ratio !== 1 ? [['N2/N1', F4(ratio)]] : [])];
      o.estHead = 'Estimated sample sizes:'; o.est = ratio === 1 ? [['N', Ncol(n1 + n2)], ['N per group', Ncol(n1)]] : [['N', Ncol(n1 + n2)], ['N1', Ncol(n1)], ['N2', Ncol(n2)], ...(Math.abs(n2 / n1 - ratio) > 1e-9 ? [['N2/N1', F4(n2 / n1)]] : [])];   // build .154: the ratio that rounding up leaves
      Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: n2 / n1, power: p0, beta: 1 - p0 }); o.mode = 'n'; o.n1f = n1f;
    };

    if (M === 'onemean' || M === 'pairedmeans') {
      const z = !!O.knownsd; let delta, rcall;
      if (M === 'onemean') {
        if (!args.length) throw new Error('m0 is required:  power onemean m0 ma');
        if (args.length > 2) throw new Error('too many values: power onemean m0 ma');
        const m0 = args[0], hasD = O.diff !== undefined; if (hasD && args.length > 1) throw new Error('ma and diff() may not be combined');
        let ma = hasD ? m0 + num('diff') : args[1]; need(ma);
        const sd = num('sd', 1); if (!(sd > 0)) throw new Error('sd() must contain positive numbers');
        if (eff) { const n = oneN(z ? 1 : 2), rn = Math.sqrt(n), lam = this.cwEffect(x => z ? zPow(x) : tPow(n - 1, x), p0, 1, Infinity); delta = sg * lam / rn; ma = m0 + delta * sd;
          o.sub.push(z ? 'z test' : 't test'); effOut(['target mean for a one-sample mean test', 'target mean'], 'H0: m = m0  versus  Ha: m ' + both('m0', 'ma'), [['N', Ncol(n)], ['m0', F4(m0)], ['sd', F4(sd)]], ['delta', F4(delta)], [['ma', F4(ma)]], !z || !one);
          Object.assign(R, { N: n, delta, m0, ma, diff: ma - m0, sd, knownsd: z ? 1 : 0, target: ma }); o.rcode = z ? rEff('zp(x)', 'x / sqrt(' + n + ')   # delta; the target mean is ' + m0 + (low ? ' - ' : ' + ') + 'delta * ' + sd) : 'power.t.test(n = ' + n + ', power = ' + pr + ', sd = ' + sd + ', sig.level = ' + ar + ', type = "one.sample"' + alt + ', strict = TRUE)$delta   # |ma - m0|'; return { ...o, r: R }; }
        if (ma === m0) throw same();
        delta = (ma - m0) / sd; o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for a one-sample mean test'; o.sub = [z ? 'z test' : 't test', 'H0: m = m0  versus  Ha: m ' + sign(ma, m0) + ' m0'];
        o.params = [['delta', F4(delta)], ['m0', F4(m0)], ['ma', F4(ma)], ...(hasD ? [['diff', F4(ma - m0)]] : []), ['sd', F4(sd)]]; Object.assign(R, { delta, m0, ma, diff: ma - m0, sd, knownsd: z ? 1 : 0 });
        rcall = z ? null : 'power.t.test(' + (hasN ? 'n = ' + num('n') : 'power = ' + pr) + ', delta = ' + this.cwRn(Math.abs(ma - m0)) + ', sd = ' + sd + ', sig.level = ' + ar + ', type = "one.sample"' + alt + ', strict = TRUE)';
      } else {
        if (args.length > 2 || (args.length === 1 && !eff)) throw new Error('give both means, ma1 and ma2, or the difference in altdiff()');
        const hasM = args.length === 2; if (args.length && O.altdiff !== undefined) throw new Error('ma1 ma2 and altdiff() may not be combined');
        let da = hasM ? args[1] - args[0] : num('altdiff'); need(da);
        const d0 = num('nulldiff', 0); let sdd, c2 = [];
        if (args.length) c2.push(['ma1', F4(args[0])], ...(hasM ? [['ma2', F4(args[1])]] : []));
        if (O.sddiff !== undefined) { if (O.corr !== undefined) throw new Error('sddiff() and corr() may not be combined'); sdd = num('sddiff'); }
        else if (O.corr !== undefined) {
          const rho = num('corr'); if (!(rho > -1 && rho < 1)) throw new Error('corr() must be between -1 and 1');
          let s1, s2; if (O.sd1 !== undefined || O.sd2 !== undefined) { if (O.sd1 === undefined || O.sd2 === undefined) throw sdPair(); s1 = num('sd1'); s2 = num('sd2'); c2.push(['sd1', F4(s1)], ['sd2', F4(s2)]); } else { s1 = s2 = num('sd', 1); c2.push(['sd', F4(s1)]); o.eqsd = true; }
          sdd = Math.sqrt(s1 * s1 + s2 * s2 - 2 * rho * s1 * s2); c2.push(['corr', F4(rho)]);
        } else throw new Error('one of corr() or sddiff() must be specified');
        if (!(sdd > 0)) throw new Error('the standard deviation of the differences must be positive');
        const c2r = { ...(O.sd !== undefined || o.eqsd ? { sd: num('sd', 1) } : {}), ...(O.sd1 !== undefined ? { sd1: num('sd1'), sd2: num('sd2') } : {}), ...(O.corr !== undefined ? { corr: num('corr') } : {}) }; Object.assign(R, c2r);
        if (eff) { const n = oneN(z ? 1 : 2), rn = Math.sqrt(n), lam = this.cwEffect(x => z ? zPow(x) : tPow(n - 1, x), p0, 1, Infinity); delta = sg * lam / rn; da = d0 + delta * sdd; const ma2 = args.length ? args[0] + da : undefined;
          o.sub.push((z ? 'Paired z test' : 'Paired t test') + (o.eqsd ? ' assuming sd1 = sd2 = sd' : '')); effOut(['target parameters for a two-sample paired-means test', 'target parameters'], 'H0: d = d0  versus  Ha: d ' + both('d0', 'da'), [['N', Ncol(n)], ['d0', F4(d0)], ['sd_d', F4(sdd)]], ['delta', F4(delta)], [['da', F4(da)], ...(args.length ? [['ma2', F4(ma2)]] : [])], !z || !one); o.params2 = c2;
          Object.assign(R, { N: n, delta, d0, da, sd_d: sdd, knownsd: z ? 1 : 0, ma1: args[0], ma2 }); o.rcode = z ? rEff('zp(x)', 'x / sqrt(' + n + ')   # delta; da = d0 ' + (low ? '-' : '+') + ' delta * ' + this.cwRn(sdd)) : 'power.t.test(n = ' + n + ', power = ' + pr + ', sd = ' + this.cwRn(sdd) + ', sig.level = ' + ar + ', type = "paired"' + alt + ', strict = TRUE)$delta   # |da - d0|'; return { ...o, r: R }; }
        if (da === d0) throw same();
        delta = (da - d0) / sdd; o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for a two-sample paired-means test'; o.sub = [(z ? 'Paired z test' : 'Paired t test') + (o.eqsd ? ' assuming sd1 = sd2 = sd' : ''), 'H0: d = d0  versus  Ha: d ' + sign(da, d0) + ' d0'];
        o.params = [['delta', F4(delta)], ['d0', F4(d0)], ['da', F4(da)], ['sd_d', F4(sdd)]]; o.params2 = c2; Object.assign(R, { delta, d0, da, sd_d: sdd, knownsd: z ? 1 : 0, ma1: args[0], ma2: args[1] });
        rcall = z || d0 !== 0 ? null : 'power.t.test(' + (hasN ? 'n = ' + num('n') : 'power = ' + pr) + ', delta = ' + this.cwRn(Math.abs(da)) + ', sd = ' + this.cwRn(sdd) + ', sig.level = ' + ar + ', type = "paired"' + alt + ', strict = TRUE)';
      }
      single(n => z ? zPow(delta * Math.sqrt(n)) : tPow(n - 1, delta * Math.sqrt(n)), z ? 1e-6 : 2, !z || !one, z ? 1 : 2);
      const dl = this.cwRn(delta), da0 = this.cwRn(Math.abs(delta)), zr = 'pw <- function(n) ' + (one ? 'pnorm(' + da0 + ' * sqrt(n) - qnorm(1 - ' + ar + '))' : 'pnorm(' + dl + ' * sqrt(n) - qnorm(1 - ' + ar + ' / 2)) + pnorm(-(' + dl + ') * sqrt(n) - qnorm(1 - ' + ar + ' / 2))') + '   # z test: the effect size times sqrt(n)';
      const tr = 'pw <- function(n) { q <- qt(1 - ' + ar + (one ? '' : ' / 2') + ', n - 1); ' + (one ? '1 - pt(q, n - 1, ncp = ' + da0 + ' * sqrt(n))' : '1 - pt(q, n - 1, ncp = ' + dl + ' * sqrt(n)) + pt(-q, n - 1, ncp = ' + dl + ' * sqrt(n))') + ' }';
      o.rcode = rcall || [z ? zr : tr, hasN ? 'pw(' + R.N + ')   # the power' : 'ceiling(uniroot(function(n) pw(n) - ' + pr + ', c(' + (z ? 0.01 : 2) + ', 1e7), extendInt = "upX", tol = 1e-10)$root)   # the sample size'].join('\n');
    } else if (M === 'oneproportion') {
      if (!args.length) throw new Error('p0 is required:  power oneproportion p0 pa'); if (args.length > 2) throw new Error('too many values: power oneproportion p0 pa');
      const p00 = args[0], hasD = O.diff !== undefined; if (hasD && args.length > 1) throw new Error('pa and diff() may not be combined');
      const pa = hasD ? p00 + num('diff') : args[1]; need(pa);
      if (!(p00 > 0 && p00 < 1)) throw new Error('null proportion must be between 0 and 1'); if (!eff && !(pa > 0 && pa < 1)) throw new Error('alternative proportion must be between 0 and 1'); if (pa === p00) throw same();
      const test = String(O.test || 'score').toLowerCase(), bin = test === 'binomial'; if (O.critvalues && !bin) throw new Error('critvalues is allowed only with test(binomial)');
      if (bin) {   // build .153: the exact binomial test: the power, the actual significance level and the critical values
        if (!hasN || eff) throw new Error('test(binomial) computes the power only: give n() and both proportions (Stata has no sample size or effect size for it, because the power is not a smooth function of n)');
        if (O.continuity) throw new Error('continuity is not allowed with test(binomial)'); if (O.nfractional) throw new Error('nfractional is not allowed with test(binomial)');
        const n = oneN(1), al = one ? a : a / 2, cdf = (k, p) => k < 0 ? 0 : D.pbinom(k, n, p), up2 = !one || pa > p00, lo2 = !one || pa < p00, e9 = 1e-12; let kl = -1, ku = n + 1;
        if (lo2) while (kl + 1 <= n && cdf(kl + 1, p00) <= al * (1 + e9)) kl++; if (up2) while (ku - 1 >= 0 && 1 - cdf(ku - 2, p00) <= al * (1 + e9)) ku--;
        const at = p => (lo2 ? cdf(kl, p) : 0) + (up2 ? 1 - cdf(ku - 1, p) : 0), pw = at(pa), aa = at(p00);
        o.title = 'Estimated power for a one-sample proportion test'; o.sub = ['Binomial test', 'H0: p = p0  versus  Ha: p ' + sign(pa, p00) + ' p0'];
        o.params = [['alpha', F4(a)], ['N', Ncol(n)], ['delta', F4(pa - p00)], ['p0', F4(p00)], ['pa', F4(pa)], ...(hasD ? [['diff', F4(pa - p00)]] : [])]; o.estHead = 'Estimated power and alpha:'; o.est = [['power', F4(pw)], ['actual alpha', F4(aa)]];
        Object.assign(R, { N: n, delta: pa - p00, p0: p00, pa, diff: pa - p00, power: pw, beta: 1 - pw, alpha_a: aa, ...(lo2 && kl >= 0 ? { C_l: kl } : {}), ...(up2 && ku <= n ? { C_u: ku } : {}) }); o.mode = 'power'; o.crit = !!O.critvalues;
        o.rcode = [...(lo2 ? ['cl <- max(c(-1, which(pbinom(0:' + n + ', ' + n + ', ' + p00 + ') <= ' + al + ') - 1))   # the lower critical value'] : []), ...(up2 ? ['cu <- min(c(' + (n + 1) + ', which(pbinom(0:' + n + ' - 1, ' + n + ', ' + p00 + ', lower.tail = FALSE) <= ' + al + ') - 1))   # the upper critical value'] : []), 'rej <- function(p) ' + [...(lo2 ? ['pbinom(cl, ' + n + ', p)'] : []), ...(up2 ? ['pbinom(cu - 1, ' + n + ', p, lower.tail = FALSE)'] : [])].join(' + '), 'c(power = rej(' + this.cwRn(pa) + '), actual.alpha = rej(' + p00 + '))'].join('\n');
        return { ...o, r: R };
      }
      if (test !== 'score' && test !== 'wald') throw new Error('test(' + O.test + ') invalid -- score, wald or binomial'); const wald = test === 'wald', cont = !!O.continuity;
      if (eff) { const n = oneN(1), c = cont ? 1 / (2 * Math.sqrt(n)) : 0, g = x => { const p = p00 + sg * x, sa2 = Math.sqrt(p * (1 - p)), et = wald ? 1 : Math.sqrt(p00 * (1 - p00)) / sa2, u = (Math.sqrt(n) * x - c) / sa2 - zc * et, v = (-Math.sqrt(n) * x - c) / sa2 - zc * et; return one ? D.pnorm(u) : D.pnorm(u) + D.pnorm(v); };
        const x = this.cwEffect(g, p0, 0.01, low ? p00 : 1 - p00), pt = p00 + sg * x; o.sub.push(wald ? 'Wald z test' : 'Score z test'); effOut(['target proportion for a one-sample proportion test', 'target proportion'], 'H0: p = p0  versus  Ha: p ' + both('p0', 'pa'), [['N', Ncol(n)], ['p0', F4(p00)]], ['delta', F4(sg * x)], [['pa', F4(pt)]], true);
        Object.assign(R, { N: n, delta: sg * x, p0: p00, pa: pt, diff: sg * x }); const s1 = wald ? 'sa' : 'sqrt(' + p00 + ' * ' + this.cwRn(1 - p00) + ')', cc = cont ? ' - 1 / (2 * sqrt(' + n + '))' : '', q = 'qnorm(1 - ' + ar + (one ? ')' : ' / 2)');
        o.rcode = 'pw <- function(x) { p <- ' + p00 + (low ? ' - x' : ' + x') + '; sa <- sqrt(p * (1 - p)); pnorm((sqrt(' + n + ') * x' + cc + ' - ' + q + ' * ' + s1 + ') / sa)' + (one ? '' : ' + pnorm((-sqrt(' + n + ') * x' + cc + ' - ' + q + ' * ' + s1 + ') / sa)') + ' }\nuniroot(function(x) pw(x) - ' + pr + ', c(1e-6, ' + this.cwRn((low ? p00 : 1 - p00) - 1e-6) + '), tol = 1e-12)$root   # |pa - p0|'; return { ...o, r: R }; }
      const sa = Math.sqrt(pa * (1 - pa)), eta = wald ? 1 : Math.sqrt(p00 * (1 - p00)) / sa, d = Math.abs(pa - p00);
      const f = n => { const c = cont ? 1 / (2 * Math.sqrt(n)) : 0, u = (Math.sqrt(n) * d - c) / sa, v = (-Math.sqrt(n) * d - c) / sa; return one ? D.pnorm(u - zc * eta) : D.pnorm(u - zc * eta) + D.pnorm(v - zc * eta); };
      o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for a one-sample proportion test'; o.sub = [wald ? 'Wald z test' : 'Score z test', 'H0: p = p0  versus  Ha: p ' + sign(pa, p00) + ' p0'];
      o.params = [['delta', F4(pa - p00)], ['p0', F4(p00)], ['pa', F4(pa)], ...(hasD ? [['diff', F4(pa - p00)]] : [])]; Object.assign(R, { delta: pa - p00, p0: p00, pa, diff: pa - p00 });
      single(f, 1e-6, !one || cont, 1);
      const s0 = wald ? 'sqrt(' + pa + ' * (1 - ' + pa + '))' : 'sqrt(' + p00 + ' * (1 - ' + p00 + '))', cc = cont ? ' - 1 / (2 * sqrt(n))' : '', zq = 'qnorm(1 - ' + ar + (one ? ')' : ' / 2)');
      o.rcode = ['pw <- function(n) ' + (one ? '' : 'pnorm((-sqrt(n) * ' + this.cwRn(d) + cc + ' - ' + zq + ' * ' + s0 + ') / sqrt(' + pa + ' * (1 - ' + pa + '))) + ') + 'pnorm((sqrt(n) * ' + this.cwRn(d) + cc + ' - ' + zq + ' * ' + s0 + ') / sqrt(' + pa + ' * (1 - ' + pa + ')))   # the ' + (wald ? 'Wald' : 'score') + ' test', hasN ? 'pw(' + R.N + ')   # the power' : 'ceiling(uniroot(function(n) pw(n) - ' + pr + ', c(0.01, 1e7), extendInt = "upX", tol = 1e-10)$root)   # the sample size'].join('\n');
    } else if (M === 'onecorrelation') {
      if (!args.length) throw new Error('r0 is required:  power onecorrelation r0 ra'); if (args.length > 2) throw new Error('too many values: power onecorrelation r0 ra');
      const r0 = args[0], hasD = O.diff !== undefined; if (hasD && args.length > 1) throw new Error('ra and diff() may not be combined');
      const ra = hasD ? r0 + num('diff') : args[1]; need(ra);
      if (!(Math.abs(r0) < 1)) throw new Error('power onecorrelation:  null correlation must be between -1 and 1'); if (eff) { const n = oneN(4), x = this.cwEffect(zPow, p0, 1, Infinity), rt = Math.tanh(Math.atanh(r0) + sg * x / Math.sqrt(n - 3));
        o.sub.push("Fisher's z test"); effOut(['target correlation for a one-sample correlation test', 'target correlation'], 'H0: r = r0  versus  Ha: r ' + both('r0', 'ra'), [['N', Ncol(n)], ['r0', F4(r0)]], ['delta', F4(rt - r0)], [['ra', F4(rt)]], !one); Object.assign(R, { N: n, delta: rt - r0, r0, ra: rt, diff: rt - r0 });
        o.rcode = rEff('zp(x)', 'tanh(atanh(' + r0 + ')' + (low ? ' - ' : ' + ') + 'x / sqrt(' + n + ' - 3))   # the target correlation'); return { ...o, r: R }; }
      if (!(Math.abs(ra) < 1)) throw new Error('power onecorrelation:  alternative correlation must be between -1 and 1'); if (ra === r0) throw same();
      const dz = Math.atanh(ra) - Math.atanh(r0);
      o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for a one-sample correlation test'; o.sub = ["Fisher's z test", 'H0: r = r0  versus  Ha: r ' + sign(ra, r0) + ' r0'];
      o.params = [['delta', F4(ra - r0)], ['r0', F4(r0)], ['ra', F4(ra)], ...(hasD ? [['diff', F4(ra - r0)]] : [])]; Object.assign(R, { delta: ra - r0, r0, ra, diff: ra - r0 });
      single(n => zPow(dz * Math.sqrt(n - 3)), 3 + 1e-6, !one, 4);
      o.rcode = ['dz <- atanh(' + ra + ') - atanh(' + r0 + ')   # Fisher\'s z', 'pw <- function(n) ' + (one ? 'pnorm(abs(dz) * sqrt(n - 3) - qnorm(1 - ' + ar + '))' : 'pnorm(dz * sqrt(n - 3) - qnorm(1 - ' + ar + ' / 2)) + pnorm(-dz * sqrt(n - 3) - qnorm(1 - ' + ar + ' / 2))'), hasN ? 'pw(' + R.N + ')   # the power' : 'ceiling(uniroot(function(n) pw(n) - ' + pr + ', c(3.01, 1e7), extendInt = "upX", tol = 1e-10)$root)   # the sample size'].join('\n');
    } else if (M === 'twomeans') {
      if (!args.length) throw new Error('m1 is required:  power twomeans m1 m2'); if (args.length > 2) throw new Error('too many values: power twomeans m1 m2');
      const m1 = args[0], hasD = O.diff !== undefined; if (hasD && args.length > 1) throw new Error('m2 and diff() may not be combined');
      const m2 = hasD ? m1 + num('diff') : args[1]; need(m2); if (m2 === m1) throw same();
      const uneq = O.sd1 !== undefined || O.sd2 !== undefined; if (uneq && (O.sd1 === undefined || O.sd2 === undefined)) throw sdPair(); if (uneq && O.sd !== undefined) throw new Error('sd() may not be combined with sd1() and sd2()');
      const s1 = uneq ? num('sd1') : num('sd', 1), s2 = uneq ? num('sd2') : s1; if (!(s1 > 0 && s2 > 0)) throw new Error((uneq ? (s1 > 0 ? 'sd2' : 'sd1') : 'sd') + '() must contain positive numbers');
      const z = !!O.knownsd, delta = m2 - m1, sdRows = uneq ? [['sd1', F4(s1)], ['sd2', F4(s2)]] : [['sd', F4(s1)]], tName = z ? 'z test' + (uneq ? '' : ' assuming sd1 = sd2 = sd') : uneq ? "Satterthwaite's t test assuming unequal variances" : 't test assuming sd1 = sd2 = sd';
      if (eff) { const Z = sizes(num('nratio', 1)), { n1, n2 } = Z, v1 = s1 * s1 / n1, v2 = s2 * s2 / n2, se = Math.sqrt(v1 + v2), nu = uneq ? (v1 + v2) ** 2 / (v1 * v1 / (n1 - 1) + v2 * v2 / (n2 - 1)) : n1 + n2 - 2, x = sg * se * this.cwEffect(q => z ? zPow(q) : tPow(nu, q), p0, 1, Infinity);
        o.sub.push(tName); effOut(['experimental-group mean for a two-sample means test', 'experimental-group mean'], 'H0: m2 = m1  versus  Ha: m2 ' + both('m1', 'm2'), [...(Z.exact ? Z.groups : Z.givenRows), ['m1', F4(m1)], ...sdRows], ['delta', F4(x)], [['m2', F4(m1 + x)]], !z || !one); if (!Z.exact) o.actual = Z.groups;
        Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: Z.ra, delta: x, m1, m2: m1 + x, diff: x, sd: uneq ? undefined : s1, sd1: s1, sd2: s2, knownsds: z ? 1 : 0 });
        o.rcode = !z && !uneq && n1 === n2 ? 'power.t.test(n = ' + n1 + ', power = ' + pr + ', sd = ' + s1 + ', sig.level = ' + ar + alt + ', strict = TRUE)$delta   # |m2 - m1|' : z ? rEff('zp(x)', 'x * sqrt(' + this.cwRn(s1 * s1) + ' / ' + n1 + ' + ' + this.cwRn(s2 * s2) + ' / ' + n2 + ')   # |m2 - m1|') : 'nu <- ' + this.cwRn(nu) + '; q <- qt(1 - ' + ar + (one ? '' : ' / 2') + ', nu)\nx <- uniroot(function(x) pt(q, nu, ncp = x, lower.tail = FALSE)' + (one ? '' : ' + pt(-q, nu, ncp = x)') + ' - ' + pr + ', c(1e-9, 37), tol = 1e-12)$root\nx * sqrt(' + this.cwRn(s1 * s1) + ' / ' + n1 + ' + ' + this.cwRn(s2 * s2) + ' / ' + n2 + ')   # |m2 - m1|';
        return { ...o, r: R }; }
      const f = (n1, n2) => { const v1 = s1 * s1 / n1, v2 = s2 * s2 / n2, lam = delta / Math.sqrt(v1 + v2); if (z) return zPow(lam); return tPow(uneq ? (v1 + v2) ** 2 / (v1 * v1 / (n1 - 1) + v2 * v2 / (n2 - 1)) : n1 + n2 - 2, lam); };
      const lo1 = (n2, ratio) => z ? 1e-6 : uneq ? (n2 == null ? Math.max(2, 2 / ratio) : 2) : (n2 == null ? 3 / (1 + ratio) : Math.max(1e-6, 3 - n2)), lo2 = n1 => z ? 1e-6 : uneq ? 2 : Math.max(1e-6, 3 - n1);
      o.title = (hasN ? 'Estimated power' : 'Estimated sample sizes') + ' for a two-sample means test';
      o.sub = [tName, 'H0: m2 = m1  versus  Ha: m2 ' + sign(m2, m1) + ' m1'];
      o.params = [['delta', F4(delta)], ['m1', F4(m1)], ['m2', F4(m2)], ...(hasD ? [['diff', F4(delta)]] : [])]; Object.assign(R, { delta, m1, m2, diff: delta, sd: uneq ? undefined : s1, sd1: s1, sd2: s2, knownsds: z ? 1 : 0 });
      pair(f, lo1, lo2, sdRows);
      const simple = !uneq && !z && !O.compute && (R.nratio === 1 || R.nratio === undefined) && !(o.mode === 'power' && R.N1 !== R.N2);
      if (simple) o.rcode = 'power.t.test(' + (o.mode === 'power' ? 'n = ' + R.N1 : 'power = ' + pr) + ', delta = ' + this.cwRn(Math.abs(delta)) + ', sd = ' + s1 + ', sig.level = ' + ar + alt + ', strict = TRUE)   # n is per group' + (o.mode === 'n' ? '; Stata rounds it up' : '');
      else {
        const v = 'v1 <- ' + this.cwRn(s1 * s1) + ' / n1; v2 <- ' + this.cwRn(s2 * s2) + ' / n2; lam <- ' + this.cwRn(delta) + ' / sqrt(v1 + v2)';
        const body = z ? (one ? 'pnorm(abs(lam) - qnorm(1 - ' + ar + '))' : 'pnorm(lam - qnorm(1 - ' + ar + ' / 2)) + pnorm(-lam - qnorm(1 - ' + ar + ' / 2))') : 'nu <- ' + (uneq ? '(v1 + v2)^2 / (v1^2 / (n1 - 1) + v2^2 / (n2 - 1))' : 'n1 + n2 - 2') + '; q <- qt(1 - ' + ar + (one ? '' : ' / 2') + ', nu); ' + (one ? '1 - pt(q, nu, ncp = abs(lam))' : '1 - pt(q, nu, ncp = lam) + pt(-q, nu, ncp = lam)');
        const fn = 'pw <- function(n1, n2) { ' + v + '; ' + body + ' }';
        o.rcode = [fn, o.mode === 'power' ? 'pw(' + R.N1 + ', ' + R.N2 + ')   # the power' : O.compute ? 'ceiling(uniroot(function(x) pw(' + (String(O.compute).toUpperCase() === 'N2' ? R.N1 + ', x' : 'x, ' + R.N2) + ') - ' + pr + ', c(2, 1e7), extendInt = "upX", tol = 1e-10)$root)   # the computed group' : 'n1 <- uniroot(function(x) pw(x, ' + R.nratio + ' * x) - ' + pr + ', c(2, 1e7), extendInt = "upX", tol = 1e-10)$root; c(N1 = ceiling(n1), N2 = ceiling(' + R.nratio + ' * ceiling(n1)))'].join('\n');
      }
    } else if (M === 'twoproportions') {
      if (!args.length) throw new Error('p1 is required:  power twoproportions p1 p2'); if (args.length > 2) throw new Error('too many values: power twoproportions p1 p2');
      const p1 = args[0], alts = ['diff', 'ratio', 'rdiff', 'rrisk', 'oratio'].filter(k => O[k] !== undefined); if (alts.length > 1 || (alts.length && args.length > 1)) throw new Error('give the second proportion one way: p2, diff(), ratio(), rdiff(), rrisk() or oratio()');
      const ak = alts[0], av = ak ? num(ak) : undefined;
      const p2 = args.length > 1 ? args[1] : ak === 'diff' || ak === 'rdiff' ? p1 + av : ak === 'ratio' || ak === 'rrisk' ? p1 * av : ak === 'oratio' ? av * p1 / (1 - p1 + av * p1) : undefined;
      need(p2); if (!(p1 > 0 && p1 < 1)) throw new Error('control-group proportion must be between 0 and 1'); if (!eff && !(p2 > 0 && p2 < 1)) throw new Error('experimental-group proportion must be between 0 and 1'); if (p2 === p1) throw same();
      const test = String(O.test || 'chi2').toLowerCase(), lr = test === 'lrchi2', fis = test === 'fisher'; if (test !== 'chi2' && !lr && !fis) throw new Error('test(' + O.test + ') invalid -- chi2, lrchi2 or fisher');
      const cont = !!O.continuity, eff2 = String(O.effect || ({ ratio: 'ratio', rrisk: 'rrisk', oratio: 'oratio', rdiff: 'rdiff' })[ak] || 'diff').toLowerCase();
      const effs = { diff: [p2 - p1, '(difference)'], rdiff: [p2 - p1, '(risk difference)'], ratio: [p2 / p1, '(ratio)'], rrisk: [p2 / p1, '(relative risk)'], oratio: [p2 * (1 - p1) / (p1 * (1 - p2)), '(odds ratio)'] }; if (!effs[eff2]) throw new Error('effect(' + O.effect + ') invalid -- diff, ratio, rdiff, rrisk or oratio');
      // R code of the power at n1, n2 (and p2)
      const pwR = v => { const q2 = v ? 'p2' : this.cwRn(p2), q = '; q <- qnorm(1 - ' + ar + (one ? '' : ' / 2') + '); '; return 'pw <- function(n1, n2' + (v ? ', p2' : '') + ') { pb <- (n1 * ' + p1 + ' + n2 * ' + q2 + ') / (n1 + n2); ' + (lr ? 'L <- function(x, y) x * log(x / y); G <- sqrt(2 * (n1 * (L(' + p1 + ', pb) + L(' + this.cwRn(1 - p1) + ', 1 - pb)) + n2 * (L(' + q2 + ', pb) + L(1 - ' + q2 + ', 1 - pb))))' + q + (one ? 'pnorm(G - q)' : 'pnorm(G - q) + pnorm(-G - q)')
        : 'sp <- sqrt(pb * (1 - pb) * (1 / n1 + 1 / n2)); sd <- sqrt(' + p1 + ' * ' + this.cwRn(1 - p1) + ' / n1 + ' + q2 + ' * (1 - ' + q2 + ') / n2); cc <- ' + (cont ? '(1 / n1 + 1 / n2) / 2' : '0') + '; d <- ' + (v ? 'abs(p2 - ' + p1 + ')' : this.cwRn(Math.abs(p2 - p1))) + q + (one ? 'pnorm((d - cc - q * sp) / sd)' : 'pnorm((d - cc - q * sp) / sd) + pnorm((-d - cc - q * sp) / sd)')) + ' }'; };
      if (cont && (lr || fis)) throw new Error('continuity is allowed only with test(chi2)');
      // the power at n1, n2 and p2: Pearson's test, or (build .153) the likelihood-ratio test
      const G = (n1, n2, q2) => { const n = n1 + n2, pb = (n1 * p1 + n2 * q2) / n, L = (x, y) => x * Math.log(x / y); return Math.sqrt(Math.max(0, 2 * (n1 * (L(p1, pb) + L(1 - p1, 1 - pb)) + n2 * (L(q2, pb) + L(1 - q2, 1 - pb))))); };
      const f3 = (n1, n2, p2) => { if (lr) return zPow(G(n1, n2, p2)); const pb = (n1 * p1 + n2 * p2) / (n1 + n2), sp = Math.sqrt(pb * (1 - pb) * (1 / n1 + 1 / n2)), sD = Math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2), c = cont ? (1 / n1 + 1 / n2) / 2 : 0, d = Math.abs(p2 - p1); return one ? D.pnorm((d - c - zc * sp) / sD) : D.pnorm((d - c - zc * sp) / sD) + D.pnorm((-d - c - zc * sp) / sD); }, f = (n1, n2) => f3(n1, n2, p2);
      const tName = fis ? "Fisher's exact test" : lr ? 'Likelihood-ratio test' : "Pearson's chi-squared test", noteOf = { diff: '(difference)', rdiff: '(risk difference)', ratio: '(ratio)', rrisk: '(relative risk)', oratio: '(odds ratio)' }[eff2];
      if (eff) { if (fis) throw new Error('test(fisher) computes the power only: give both proportions and the sample size'); const Z = sizes(num('nratio', 1)), { n1, n2 } = Z, x = sg * this.cwEffect(q => f3(n1, n2, p1 + sg * q), p0, 0.01, low ? p1 : 1 - p1), q2 = p1 + x, or = q2 * (1 - p1) / (p1 * (1 - q2)), dl = /^r?diff$/.test(eff2) ? x : eff2 === 'oratio' ? or : q2 / p1;
        o.sub.push(tName); effOut(['experimental-group proportion for a two-sample proportions test', 'experimental-group proportion'], 'H0: p2 = p1  versus  Ha: p2 ' + both('p1', 'p2'), [...(Z.exact ? Z.groups : Z.givenRows), ['p1', F4(p1)]], ['delta', F4(dl), '  ' + noteOf], [['p2', F4(q2)]], true); if (!Z.exact) o.actual = Z.groups;
        Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: Z.ra, delta: dl, p1, p2: q2, diff: x, ratio: q2 / p1, oratio: or });
        o.rcode = [pwR(true), 'uniroot(function(p2) pw(' + n1 + ', ' + n2 + ', p2) - ' + pr + ', c(' + (low ? '1e-9, ' + this.cwRn(p1 - 1e-6) : this.cwRn(p1 + 1e-6) + ', 1 - 1e-9') + '), tol = 1e-12)$root   # p2'].join('\n'); return { ...o, r: R }; }
      if (fis) {   // build .153: Fisher's exact conditional test (Casagrande, Pike and Smith 1978), the power and the actual alpha
        if (!hasN) throw new Error('test(fisher) computes the power only: give n(), or n1() and n2() (Stata has no sample size for it)'); if (O.nfractional) throw new Error('nfractional is not allowed with test(fisher)');
        const Z = sizes(num('nratio', 1)), { n1, n2 } = Z, n = n1 + n2, al = one ? a : a / 2; if (n > 4000) throw new Error('test(fisher) runs on 4,000 subjects or fewer here');
        const lf = new Float64Array(n + 2); for (let i = 2; i <= n + 1; i++) lf[i] = lf[i - 1] + Math.log(i); const lc = (N, k) => lf[N] - lf[k] - lf[N - k], up2 = !one || p2 > p1, lo2 = !one || p2 < p1;
        const l2 = q => Math.log(q), pw = [0, 0], P = [p2, p1];   // the power at p2, and the actual alpha at p2 = p1
        for (let m = 0; m <= n; m++) { const L = Math.max(0, m - n1), U = Math.min(n2, m), h = []; for (let k = L; k <= U; k++) h.push(Math.exp(lc(n2, k) + lc(n1, m - k) - lc(n, m))); let kl = L - 1, ku = U + 1, c = 0;
          if (lo2) for (let k = L; k <= U; k++) { c += h[k - L]; if (c > al * (1 + 1e-12)) break; kl = k; } if (up2) { c = 0; for (let k = U; k >= L; k--) { c += h[k - L]; if (c > al * (1 + 1e-12)) break; ku = k; } }
          for (let k = L; k <= U; k++) if (k <= kl || k >= ku) P.forEach((q, j) => { pw[j] += Math.exp(lc(n2, k) + k * l2(q) + (n2 - k) * l2(1 - q) + lc(n1, m - k) + (m - k) * l2(p1) + (n1 - m + k) * l2(1 - p1)); }); }
        o.title = 'Estimated power for a two-sample proportions test'; o.sub = [tName, 'H0: p2 = p1  versus  Ha: p2 ' + sign(p2, p1) + ' p1']; if (!Z.exact) o.actual = Z.groups; const dl = /^r?diff$/.test(eff2) ? p2 - p1 : eff2 === 'oratio' ? p2 * (1 - p1) / (p1 * (1 - p2)) : p2 / p1, lab2 = { diff: 'diff', rdiff: 'rdiff', ratio: 'ratio', rrisk: 'rrisk', oratio: 'odds ratio' };
        o.params = [['alpha', F4(a)], ...(Z.exact ? Z.groups : Z.givenRows), ['delta', F4(dl), '  ' + noteOf], ['p1', F4(p1)], ['p2', F4(p2)], ...(ak ? [[lab2[ak], F4(av)]] : [])]; o.estHead = 'Estimated power and alpha:'; o.est = [['power', F4(pw[0])], ['actual alpha', F4(pw[1])]];
        Object.assign(R, { N: n, N1: n1, N2: n2, nratio: Z.ra, delta: dl, p1, p2, diff: p2 - p1, ratio: p2 / p1, oratio: p2 * (1 - p1) / (p1 * (1 - p2)), power: pw[0], beta: 1 - pw[0], alpha_a: pw[1] }); o.mode = 'power';
        o.rcode = ['rej <- function(p2) sum(outer(0:' + n1 + ', 0:' + n2 + ', Vectorize(function(x, k) { m <- x + k; lo <- phyper(k, ' + n2 + ', ' + n1 + ', m); hi <- phyper(k - 1, ' + n2 + ', ' + n1 + ', m, lower.tail = FALSE); (' + [...(lo2 ? ['lo <= ' + al] : []), ...(up2 ? ['hi <= ' + al] : [])].join(' | ') + ') * dbinom(x, ' + n1 + ', ' + p1 + ') * dbinom(k, ' + n2 + ', p2) })))', 'c(power = rej(' + this.cwRn(p2) + '), actual.alpha = rej(' + p1 + '))   # Fisher\'s exact test'].join('\n'); return { ...o, r: R };
      }
      o.title = (hasN ? 'Estimated power' : 'Estimated sample sizes') + ' for a two-sample proportions test'; o.sub = [tName, 'H0: p2 = p1  versus  Ha: p2 ' + sign(p2, p1) + ' p1'];
      const lab = { diff: 'diff', rdiff: 'rdiff', ratio: 'ratio', rrisk: 'rrisk', oratio: 'odds ratio' };
      o.params = [['delta', F4(effs[eff2][0]), '  ' + effs[eff2][1]], ['p1', F4(p1)], ['p2', F4(p2)], ...(ak ? [[lab[ak], F4(av)]] : [])]; Object.assign(R, { delta: effs[eff2][0], p1, p2, diff: p2 - p1, ratio: p2 / p1, oratio: effs.oratio[0] });
      pair(f, () => 1e-6, () => 1e-6, []);
      o.iter = o.mode === 'n' && (!one || cont);
      const simple = !cont && !lr && (R.nratio === 1) && !O.compute;
      if (simple) o.rcode = 'power.prop.test(' + (o.mode === 'power' ? 'n = ' + R.N1 : 'power = ' + pr) + ', p1 = ' + p1 + ', p2 = ' + this.cwRn(p2) + ', sig.level = ' + ar + alt + ', strict = TRUE)   # Pearson\'s chi-squared (pooled variance under H0); n is per group' + (o.mode === 'n' ? ', Stata rounds it up' : '');
      else o.rcode = [pwR(false), o.mode === 'power' ? 'pw(' + R.N1 + ', ' + R.N2 + ')   # the power' : O.compute ? 'ceiling(uniroot(function(x) pw(' + (String(O.compute).toUpperCase() === 'N2' ? R.N1 + ', x' : 'x, ' + R.N2) + ') - ' + pr + ', c(1, 1e8), tol = 1e-10)$root)   # the computed group' : 'n1 <- uniroot(function(x) pw(x, ' + R.nratio + ' * x) - ' + pr + ', c(1, 1e8), tol = 1e-10)$root; c(N1 = ceiling(n1), N2 = ceiling(' + R.nratio + ' * ceiling(n1)))'].join('\n');
    } else if (M === 'twocorrelations') {
      if (!args.length) throw new Error('r1 is required:  power twocorrelations r1 r2'); if (args.length > 2) throw new Error('too many values: power twocorrelations r1 r2');
      const r1 = args[0], hasD = O.diff !== undefined; if (hasD && args.length > 1) throw new Error('r2 and diff() may not be combined'); const r2 = hasD ? r1 + num('diff') : args[1]; need(r2);
      if (!(Math.abs(r1) < 1 && (eff || Math.abs(r2) < 1))) throw new Error('correlations must be between -1 and 1'); if (r2 === r1) throw same();
      const se = (n1, n2) => Math.sqrt(1 / (n1 - 3) + 1 / (n2 - 3)), rf = 'pw <- function(n1, n2) { lam <- abs(atanh(' + this.cwRn(r2) + ') - atanh(' + r1 + ')) / sqrt(1 / (n1 - 3) + 1 / (n2 - 3)); ' + (one ? 'pnorm(lam - qnorm(1 - ' + ar + '))' : 'pnorm(lam - qnorm(1 - ' + ar + ' / 2)) + pnorm(-lam - qnorm(1 - ' + ar + ' / 2))') + ' }';
      if (eff) { const Z = sizes(num('nratio', 1)), { n1, n2 } = Z; if (!(n1 > 3 && n2 > 3)) throw new Error('each group needs more than 3 observations'); const rt = Math.tanh(Math.atanh(r1) + sg * this.cwEffect(zPow, p0, 1, Infinity) * se(n1, n2));
        o.sub.push("Fisher's z test"); effOut(['experimental-group correlation for a two-sample correlations test', 'experimental-group correlation'], 'H0: r2 = r1  versus  Ha: r2 ' + both('r1', 'r2'), [...(Z.exact ? Z.groups : Z.givenRows), ['r1', F4(r1)]], ['delta', F4(rt - r1)], [['r2', F4(rt)]], !one); if (!Z.exact) o.actual = Z.groups;
        Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: Z.ra, delta: rt - r1, r1, r2: rt, diff: rt - r1 }); o.rcode = rEff('zp(x)', 'tanh(atanh(' + r1 + ')' + (low ? ' - ' : ' + ') + 'x * sqrt(1 / (' + n1 + ' - 3) + 1 / (' + n2 + ' - 3)))   # r2'); return { ...o, r: R }; }
      o.title = (hasN ? 'Estimated power' : 'Estimated sample sizes') + ' for a two-sample correlations test'; o.sub = ["Fisher's z test", 'H0: r2 = r1  versus  Ha: r2 ' + sign(r2, r1) + ' r1']; o.params = [['delta', F4(r2 - r1)], ['r1', F4(r1)], ['r2', F4(r2)], ...(hasD ? [['diff', F4(r2 - r1)]] : [])]; Object.assign(R, { delta: r2 - r1, r1, r2, diff: r2 - r1 });
      const dz = Math.abs(Math.atanh(r2) - Math.atanh(r1)); if (hasN) { const Z = sizes(num('nratio', 1)); if (!(Z.n1 > 3 && Z.n2 > 3)) throw new Error('each group needs more than 3 observations'); }
      pair((n1, n2) => n1 > 3 && n2 > 3 ? zPow(dz / se(n1, n2)) : NaN, (n2, ratio) => (n2 == null ? Math.max(3, 3 / ratio) : 3) + 1e-9, () => 3 + 1e-9, []); if (o.mode === 'n') o.iter = !one; o.rcode = two2R(rf, 4);
    } else if (M === 'onevariance') {
      const sdm = O.sd === true, S = sdm ? 's' : 'v', nm = sdm ? 'standard-deviation' : 'variance'; if (O.sd !== undefined && !sdm) throw new Error('sd takes no value with power onevariance: it says that the arguments are standard deviations');
      if (!args.length) throw new Error(S + '0 is required:  power onevariance v0 va'); if (args.length > 2) throw new Error('too many values: power onevariance v0 va'); const v0 = args[0], rt = num('ratio'); if (rt !== undefined && args.length > 1) throw new Error(S + 'a and ratio() may not be combined');
      const va = rt !== undefined ? v0 * rt : args[1]; need(va); if (!(v0 > 0 && (eff || va > 0))) throw new Error((sdm ? 'standard deviations' : 'variances') + ' must be positive'); if (va === v0) throw new Error(S + 'a must differ from ' + S + '0');
      const pq = (n, dl, up) => { const df = n - 1; if (!(df > 0)) return 0; const c = v => D.pchisq(v / dl, df, true); return one ? (up ? 1 - c(D.qchisq(1 - a, df, true)) : c(D.qchisq(a, df, true))) : 1 - c(D.qchisq(1 - a / 2, df, true)) + c(D.qchisq(a / 2, df, true)); }, e2 = x => sdm ? x * x : x, base = 'Chi-squared test';
      const rb = up => 'pw <- function(n, r) ' + (one ? (up ? 'pchisq(qchisq(1 - ' + ar + ', n - 1) / r, n - 1, lower.tail = FALSE)' : 'pchisq(qchisq(' + ar + ', n - 1) / r, n - 1)') : 'pchisq(qchisq(1 - ' + ar + ' / 2, n - 1) / r, n - 1, lower.tail = FALSE) + pchisq(qchisq(' + ar + ' / 2, n - 1) / r, n - 1)') + '   # r: the ratio of the variances';
      if (eff) { const n = oneN(2), x = this.cwEffect(q => pq(n, Math.exp(sg * q), !low), p0, 0.5, Infinity), dl = Math.exp(sg * x / (sdm ? 2 : 1)); o.sub.push(base); effOut(['target ' + (sdm ? 'standard deviation' : 'variance') + ' for a one-sample ' + nm + ' test', 'target ' + (sdm ? 'standard deviation' : 'variance')], 'H0: ' + S + ' = ' + S + '0  versus  Ha: ' + S + ' ' + both(S + '0', S + 'a'), [['N', Ncol(n)], [S + '0', F4(v0)]], ['delta', F4(dl)], [[S + 'a', F4(v0 * dl)]], !one);
        Object.assign(R, { N: n, delta: dl, [S + '0']: v0, [S + 'a']: v0 * dl, ratio: dl }); o.rcode = [rb(!low), 'uniroot(function(r) pw(' + n + ', r) - ' + pr + ', c(' + (low ? '1e-9, 1' : '1, 1e6') + '), tol = 1e-12)$root   # the ratio of the variances' + (sdm ? '; its square root is delta' : '')].join('\n'); return { ...o, r: R }; }
      const dl = va / v0; o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for a one-sample ' + nm + ' test'; o.sub = [base, 'H0: ' + S + ' = ' + S + '0  versus  Ha: ' + S + ' ' + sign(va, v0) + ' ' + S + '0']; o.params = [['delta', F4(dl)], [S + '0', F4(v0)], [S + 'a', F4(va)], ...(rt !== undefined ? [['ratio', F4(rt)]] : [])]; Object.assign(R, { delta: dl, [S + '0']: v0, [S + 'a']: va, ratio: dl });
      single(n => pq(n, e2(dl), dl > 1), 2, true, 2); o.rcode = [rb(dl > 1), hasN ? 'pw(' + R.N + ', ' + this.cwRn(e2(dl)) + ')   # the power' : 'ceiling(uniroot(function(n) pw(n, ' + this.cwRn(e2(dl)) + ') - ' + pr + ', c(2, 1e7), extendInt = "upX", tol = 1e-10)$root)   # the sample size'].join('\n');
    } else if (M === 'twovariances') {
      const sdm = O.sd === true, S = sdm ? 's' : 'v', nm = sdm ? 'standard-deviations' : 'variances', tg = 'experimental-group ' + (sdm ? 'standard deviation' : 'variance'); if (O.sd !== undefined && !sdm) throw new Error('sd takes no value with power twovariances: it says that the arguments are standard deviations');
      if (!args.length) throw new Error(S + '1 is required:  power twovariances v1 v2'); if (args.length > 2) throw new Error('too many values: power twovariances v1 v2'); const v1 = args[0], rt = num('ratio'); if (rt !== undefined && args.length > 1) throw new Error(S + '2 and ratio() may not be combined');
      const v2 = rt !== undefined ? v1 * rt : args[1]; need(v2); if (!(v1 > 0 && (eff || v2 > 0))) throw new Error((sdm ? 'standard deviations' : 'variances') + ' must be positive'); if (v2 === v1) throw new Error(S + '2 must differ from ' + S + '1');
      // the manual's formula (1), with n1 − 1 numerator and n2 − 1 denominator degrees of freedom: its examples with nratio(2) and compute(N2) are reproduced
      const pq = (n1, n2, dl, up) => { const d1 = n1 - 1, d2 = n2 - 1; if (!(d1 > 0 && d2 > 0)) return 0; const c = v => D.pf(v / dl, d1, d2, true); return one ? (up ? 1 - c(D.qf(1 - a, d1, d2)) : c(D.qf(a, d1, d2))) : 1 - c(D.qf(1 - a / 2, d1, d2)) + c(D.qf(a / 2, d1, d2)); }, e2 = x => sdm ? x * x : x;
      const rb = up => 'pw <- function(n1, n2, r' + (eff ? '' : ' = ' + this.cwRn(e2(v2 / v1))) + ') ' + (one ? (up ? 'pf(qf(1 - ' + ar + ', n1 - 1, n2 - 1) / r, n1 - 1, n2 - 1, lower.tail = FALSE)' : 'pf(qf(' + ar + ', n1 - 1, n2 - 1) / r, n1 - 1, n2 - 1)') : 'pf(qf(1 - ' + ar + ' / 2, n1 - 1, n2 - 1) / r, n1 - 1, n2 - 1, lower.tail = FALSE) + pf(qf(' + ar + ' / 2, n1 - 1, n2 - 1) / r, n1 - 1, n2 - 1)');
      if (eff) { const Z = sizes(num('nratio', 1)), { n1, n2 } = Z; if (!(n1 >= 2 && n2 >= 2)) throw new Error('each group needs 2 or more observations'); const x = this.cwEffect(q => pq(n1, n2, Math.exp(sg * q), !low), p0, 0.5, Infinity), dl = Math.exp(sg * x / (sdm ? 2 : 1)); o.sub.push('F test'); effOut([tg + ' for a two-sample ' + nm + ' test', tg], 'H0: ' + S + '2 = ' + S + '1  versus  Ha: ' + S + '2 ' + both(S + '1', S + '2'), [...(Z.exact ? Z.groups : Z.givenRows), [S + '1', F4(v1)]], ['delta', F4(dl)], [[S + '2', F4(v1 * dl)]], !one); if (!Z.exact) o.actual = Z.groups;
        Object.assign(R, { N: n1 + n2, N1: n1, N2: n2, nratio: Z.ra, delta: dl, [S + '1']: v1, [S + '2']: v1 * dl, ratio: dl }); o.rcode = [rb(!low), 'uniroot(function(r) pw(' + n1 + ', ' + n2 + ', r) - ' + pr + ', c(' + (low ? '1e-9, 1' : '1, 1e6') + '), tol = 1e-12)$root   # the ratio of the variances' + (sdm ? '; its square root is delta' : '')].join('\n'); return { ...o, r: R }; }
      const dl = v2 / v1; o.title = (hasN ? 'Estimated power' : 'Estimated sample sizes') + ' for a two-sample ' + nm + ' test'; o.sub = ['F test', 'H0: ' + S + '2 = ' + S + '1  versus  Ha: ' + S + '2 ' + sign(v2, v1) + ' ' + S + '1']; o.params = [['delta', F4(dl)], [S + '1', F4(v1)], [S + '2', F4(v2)], ...(rt !== undefined ? [['ratio', F4(rt)]] : [])]; Object.assign(R, { delta: dl, [S + '1']: v1, [S + '2']: v2, ratio: dl });
      pair((n1, n2) => pq(n1, n2, e2(dl), dl > 1), (n2, ratio) => n2 == null ? Math.max(2, 2 / ratio) : 2, () => 2, []); o.rcode = two2R(rb(dl > 1), 2);
    } else {
      if (args.length === 1) throw new Error('give two or more group means, or ngroups() and varmeans()');
      if (args.length && (O.varmeans !== undefined || O.ngroups !== undefined)) throw new Error('the group means may not be combined with ngroups() or varmeans()');
      // build .154: group weights (grweights()) or one size for each group (n1(), n2(), …), and a contrast of the means ([PSS-2] power oneway)
      const nl = k => String(O[k]).replace(/[()]/g, ' ').trim().split(/[\s,]+/).map(Number), gk = Object.keys(O).filter(k => /^n\d+$/.test(k)); let wg = O.grweights !== undefined && O.grweights !== true ? nl('grweights') : null;
      if (gk.length && (wg || O.n !== undefined || O.npergroup !== undefined)) throw new Error('n1(), n2(), … may not be combined with n(), npergroup() or grweights()'); if (wg && O.npergroup !== undefined) throw new Error('npergroup() may not be combined with grweights()');
      const J = args.length || num('ngroups') || (eff && (wg ? wg.length : gk.length)); if (!(J >= 2 && J === Math.floor(J))) throw new Error(args.length ? 'two or more group means are needed' : 'ngroups() (an integer of 2 or more) and varmeans() are required, or give the group means');
      let gs = null; if (gk.length) { gs = Array.from({ length: J }, (_, i) => { if (O['n' + (i + 1)] === undefined) throw new Error('all group sizes are needed: n1() to n' + J + '()'); return intN('n' + (i + 1), num('n' + (i + 1))); }); if (gk.length !== J) throw new Error('n1() to n' + J + '() give the sizes of the ' + J + ' groups'); wg = gs; }
      if (wg && (wg.length !== J || wg.some(v => !(v > 0) || (!nfrac && !gs && v !== Math.floor(v))))) throw new Error('grweights() must contain ' + J + ' positive ' + (nfrac ? 'numbers' : 'integers'));
      const W = wg || Array(J).fill(1), sw = W.reduce((t, v) => t + v, 0), bal = W.every(v => v === W[0]), Ve = num('varerror', 1); if (!(Ve > 0)) throw new Error('varerror() must contain positive numbers');
      // the sizes for a multiplier nc: the rows of Stata's list
      const rowsOf = nc => { const g = gs || W.map(v => v * nc), N = g.reduce((t, v) => t + v, 0); return { g, N, rows: bal ? [['N', Ncol(N)], ['N per group', Ncol(g[0])]] : [['N', Ncol(N)], ['Average N', F4(N / J)], ...g.map((v, i) => ['N' + (i + 1), Ncol(v)])] }; };
      const given = () => { if (O.n !== undefined && O.npergroup !== undefined) throw new Error('n() and npergroup() may not be combined'); const gN = O.n !== undefined ? intN('n', num('n')) : undefined, Z = rowsOf(gs ? 1 : O.npergroup !== undefined ? intN('npergroup', num('npergroup')) / W[0] : down(gN / sw)); if (!(Z.N > J) || !Z.g.every(v => v > 0)) throw new Error('the sample size must be larger than the number of groups'); Z.exact = gN === undefined || Math.abs(Z.N - gN) < 1e-9; Z.show = Z.exact ? Z.rows : [['N', Ncol(gN)]]; return Z; };
      const keep = Z => Object.assign(R, { N: Z.N, N_per_group: bal ? Z.g[0] : undefined, N_avg: Z.N / J }, Object.fromEntries(Z.g.map((v, i) => ['N' + (i + 1), v])));
      if (eff) {
        if (args.length || O.varmeans !== undefined) throw new Error('n() and power() together compute the effect size: give ngroups() instead of the group means, or leave out power() to compute the power'); if (O.contrast !== undefined) throw new Error('the effect size is not available with contrast()');
        const Z = given(), N = Z.N, q = D.qf(1 - a, J - 1, N - J), delta = this.cwEffect(x => D.pnf(q, J - 1, N - J, N * x * x, false), p0, 1 / Math.sqrt(N), Infinity), Vm = delta * delta * Ve;
        o.sub.push('F test for group effect'); effOut(['between-group variance for one-way ANOVA', 'between-group variance'], 'H0: delta = 0  versus  Ha: delta != 0', [...Z.show, ['N_g', String(J)], ['Var_e', F4(Ve)]], ['delta', F4(delta)], [['Var_m', F4(Vm)]], true); if (!Z.exact) o.actual = Z.rows; keep(Z);
        Object.assign(R, { delta, N_g: J, Var_m: Vm, Var_e: Ve }); o.rcode = bal ? 'power.anova.test(groups = ' + J + ', n = ' + Z.g[0] + ', within.var = ' + Ve + ', power = ' + pr + ', sig.level = ' + ar + ')$between.var * ' + (J - 1) + ' / ' + J + '   # Var_m: R divides by groups - 1, Stata by groups' : 'uniroot(function(d) pf(qf(1 - ' + ar + ', ' + (J - 1) + ', ' + (N - J) + '), ' + (J - 1) + ', ' + (N - J) + ', ncp = ' + N + ' * d^2, lower.tail = FALSE) - ' + pr + ', c(1e-6, 100), tol = 1e-12)$root   # delta; Var_m = delta^2 * ' + Ve; return { ...o, r: R };
      }
      let con = null; if (O.contrast !== undefined && O.contrast !== true) { const q = String(O.contrast).split(','), co = this.ckOpts(q.slice(1).join(',')), bad = Object.keys(co).find(k => !/^(null|onesided)$/.test(k)); if (bad) throw new Error('contrast(, ' + bad + ') not allowed'); if (!args.length) throw new Error('contrast() needs the group means');
        const c = q[0].trim().split(/\s+/).map(Number); if (c.length !== J || c.some(v => !Number.isFinite(v))) throw new Error('contrast() must contain ' + J + ' coefficients, one for each group mean'); if (Math.abs(c.reduce((t, v) => t + v, 0)) > 1e-8) throw new Error('contrast coefficients must sum to zero'); con = { c, c0: co.null === undefined ? 0 : this.cwON(co, 'null'), one: !!co.onesided }; }
      const mb = args.length ? args.reduce((t, v, i) => t + W[i] * v, 0) / sw : 0, Vm = args.length ? args.reduce((t, v, i) => t + W[i] * (v - mb) ** 2, 0) / sw : num('varmeans');
      if (Vm === undefined) throw new Error('varmeans() is required with ngroups()'); const small = () => this.cwE('failure to compute ' + (hasN ? 'power' : 'sample size') + ';\n    A domain error has been detected.  Delta is too small.', 498); if (!con && !(Vm > 0)) throw small();
      const Cm = con ? con.c.reduce((t, v, i) => t + v * args[i], 0) : 0, Vc = con ? (Cm - con.c0) ** 2 / con.c.reduce((t, v, i) => t + v * v * sw / W[i], 0) : 0; if (con && !(Vc > 0)) throw small();
      const d1 = con ? 1 : J - 1, dn = con && Cm < con.c0, delta = con ? Math.sqrt(Vc / Ve) * (con.one && dn ? -1 : 1) : Math.sqrt(Vm / Ve), f = N => { const d2 = N - J; if (!(d2 > 0)) return 0; return con && con.one ? D.pnt(D.qt(1 - a, d2), d2, Math.sqrt(N) * Math.abs(delta), false) : D.pnf(D.qf(1 - a, d1, d2), d1, d2, N * delta * delta, false); };
      o.title = (hasN ? 'Estimated power' : 'Estimated sample size') + ' for one-way ANOVA'; o.sub = con ? [(con.one ? 't' : 'F') + ' test for contrast of means', 'H0: Cm = ' + this.cwRn(con.c0) + '  versus  Ha: Cm ' + (con.one ? (dn ? '<' : '>') : '!=') + ' ' + this.cwRn(con.c0)] : ['F test for group effect', 'H0: delta = 0  versus  Ha: delta != 0'];
      const after = [['N_g', String(J)], ...args.map((m, i) => ['m' + (i + 1), F4(m)]), ...(con ? [['C*m', F4(Cm)], ['c0', F4(con.c0)], ['Var_Cm', F4(Vc)]] : [['Var_m', F4(Vm)]]), ['Var_e', F4(Ve)]];
      Object.assign(R, { delta, N_g: J, ...(con ? { Cm, c0: con.c0, Var_Cm: Vc } : { Var_m: Vm }), Var_e: Ve, m: args }, Object.fromEntries((O.grweights !== undefined ? W : []).map((v, i) => ['grwgt' + (i + 1), v])));
      if (hasN) { const Z = given(), p = f(Z.N); if (!Z.exact) o.actual = Z.rows; o.params = [['alpha', F4(a)], ...Z.show, ['delta', F4(delta)], ...after]; o.estHead = 'Estimated power:'; o.est = [['power', F4(p)]]; keep(Z); Object.assign(R, { power: p, beta: 1 - p }); o.mode = 'power'; }
      else {
        const Nf = this.cwSolve(f, p0, J + 1), Z = rowsOf(up(Nf / sw));
        o.iter = args.length > 0;   // build .153: the manual's examples with ngroups() and varmeans() do not print the "Performing iteration" line
        o.params = [['alpha', F4(a)], pRow, ['delta', F4(delta)], ...after]; o.estHead = 'Estimated sample sizes:'; o.est = Z.rows; keep(Z); Object.assign(R, { power: p0, beta: 1 - p0 }); o.mode = 'n';
      }
      if (!con && bal) o.rcode = 'power.anova.test(groups = ' + J + ', ' + (o.mode === 'power' ? 'n = ' + R.N_per_group : 'power = ' + pr) + ', between.var = ' + +(Vm * J / (J - 1)).toPrecision(12) + ', within.var = ' + Ve + ', sig.level = ' + ar + ')   # between.var is var() of the means (divisor groups - 1); n is per group' + (o.mode === 'n' ? ', Stata rounds it up' : '');
      else { const dl = this.cwRn(delta), df = 'N - ' + J; o.rcode = ['pw <- function(N) ' + (con && con.one ? 'pt(qt(1 - ' + ar + ', ' + df + '), ' + df + ', ncp = sqrt(N) * ' + this.cwRn(Math.abs(delta)) + ', lower.tail = FALSE)' : 'pf(qf(1 - ' + ar + ', ' + d1 + ', ' + df + '), ' + d1 + ', ' + df + ', ncp = N * ' + this.cwRn(Math.abs(delta)) + '^2, lower.tail = FALSE)') + '   # the effect size: ' + dl, o.mode === 'power' ? 'pw(' + R.N + ')   # the power' : 'n <- uniroot(function(N) pw(N) - ' + pr + ', c(' + (J + 1) + ', 1e7), extendInt = "upX", tol = 1e-10)$root; ' + (sw === 1 ? '' : 'c(' + W.join(', ') + ') * ') + 'ceiling(n / ' + sw + ')   # the group sizes'].join('\n'); }
    }
    return { ...o, r: R };
  }

  // ----- ciwidth onemean [, sd() width() probwidth() n() knownsd level() upper lower nfractional] ([PSS-3] ciwidth onemean)
  cwCiwidth(args, ostr) {
    const D = this._E.gmLib.dist, O = this.cwOpts(ostr, ['sd', 'width', 'probwidth', 'n', 'knownsd', 'level', 'alpha', 'upper', 'lower', 'onesided', 'nfractional', 'notitle', 'init', 'iterate', 'tolerance', 'ftolerance', 'parallel']);
    if (args.length) throw new Error('ciwidth onemean takes no values before the comma; give sd(), width() and probwidth() or n()');
    const num = (k, d) => this.cwON(O, k, d), F4 = v => this.cwF4(v), nfrac = !!O.nfractional, one = !!(O.upper || O.lower || O.onesided), z = !!O.knownsd;
    // build .153: onesided is a synonym of upper, alpha() an alternative to level() ([PSS-3] ciwidth onemean, Syntax)
    if (O.lower && (O.upper || O.onesided)) throw new Error((O.upper ? 'upper' : 'onesided') + ' and lower may not be combined'); if (O.alpha !== undefined && O.level !== undefined) throw new Error('only one of level() or alpha() is allowed');
    const al = num('alpha'); if (al !== undefined && !(al > 0 && al < 1)) throw this.cwE('option alpha() must contain numbers between 0 and 1', 121);
    const lvl = al !== undefined ? +(100 * (1 - al)).toPrecision(12) : num('level', this.alpha ? +(100 * (1 - this.alpha())).toFixed(4) : 95); if (al === undefined && !(lvl > 10 && lvl < 99.99)) throw new Error('level() must be between 10 and 99.99');
    const a = 1 - lvl / 100, sd = num('sd', 1); if (!(sd > 0)) throw new Error('sd() must contain positive numbers');
    if (z && O.probwidth !== undefined) throw new Error('probwidth() may not be combined with knownsd');
    const w = num('width'), pw = num('probwidth'), hasN = O.n !== undefined;
    if (w !== undefined && !(w > 0)) throw this.cwE('option width() must contain positive numbers', 121); if (pw !== undefined && !(pw > 0 && pw < 1)) throw this.cwE('option probwidth() must contain numbers between 0 and 1', 121);
    const n = hasN ? num('n') : undefined; if (hasN && (!(n > 0) || n !== Math.floor(n))) throw this.cwE('option n() must contain positive integers', 121); if (hasN && n < 2) throw new Error('n() must be at least 2');
    const zq = D.qnorm(one ? 1 - a : 1 - a / 2), k = one ? 1 : 2, tq = m => D.qt(one ? 1 - a : 1 - a / 2, m - 1);
    const prW = (m, ww) => D.pchisq(m * (m - 1) * ww * ww / (k * k * sd * sd * tq(m) ** 2), m - 1, true);
    const kind = (z ? 'Normal ' : "Student's t ") + (one ? (O.lower ? 'lower' : 'upper') + ' CI' : 'two-sided CI'), o = { notitle: !!O.notitle, sub: [kind] }, R = { level: lvl, alpha: +a.toPrecision(12), sd, knownsd: z ? 1 : 0 };
    if (hasN && O.nfractional) throw new Error('nfractional is allowed only when the sample size is computed (leave out n(), or leave out nfractional). Nothing was run.');
    const lev = al !== undefined ? ['alpha', F4(al)] : ['level', lvl.toFixed(2)], Ncol = v => nfrac ? F4(v) : this.cwCnt(v);
    if (!hasN) {
      if (!z && (w === undefined || pw === undefined)) throw new Error('both options width() and probwidth() are required to compute sample size for the\ndefault Student\'s t-based CI');
      if (w === undefined) throw new Error('option width() is required to compute sample size');
      const nf = z ? (k * zq * sd / w) ** 2 : this.cwSolve(m => prW(m, w), pw, 1 + 1e-9), N = nfrac ? nf : Math.max(2, Math.ceil(nf - 1e-9));
      o.iter = !z; o.title = 'Estimated sample size for a one-mean CI'; o.params = [lev, ...(z ? [] : [['Pr_width', F4(pw)]]), ['width', F4(w)], ['sd', F4(sd)]]; o.estHead = 'Estimated sample size:'; o.est = [['N', Ncol(N)]];
      Object.assign(R, { N, width: w, Pr_width: pw });
      o.rcode = z ? 'ceiling((' + k + ' * qnorm(1 - ' + +a.toFixed(6) + (one ? '' : ' / 2') + ') * ' + sd + ' / ' + w + ')^2)   # normal CI, known sd' : 'pr <- function(n) pchisq(n * (n - 1) * ' + w + '^2 / (' + k * k + ' * ' + sd + '^2 * qt(1 - ' + +a.toFixed(6) + (one ? '' : ' / 2') + ', n - 1)^2), n - 1)   # Kupper and Hafner\nceiling(uniroot(function(n) pr(n) - ' + pw + ', c(2, 1e7), extendInt = "upX", tol = 1e-10)$root)';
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
    return { ...o, r: R };
  }
  // GM26 console power end
