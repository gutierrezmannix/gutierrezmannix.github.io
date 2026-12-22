  // GM26 SEM run begin
  runSem(cmd) {
    const S = this.state, E = this._E, spec = this.semSpec(S.semF || [], S.semP || []);
    const runId = this._semRunId = (this._semRunId || 0) + 1;
    // build .115: a typed  sem  logs once (the console waits for the fit), with its coefficient table
    const done = () => { if (cmd) this._cpWaitUntil = 0; };
    const noteErr = msg => { if (cmd) { done(); this._cpSkipNote = true; this.cpNote(cmd, msg, 'err'); } };
    const fail = semErr => { this.setState({ semFit: null, semBusy: false, semErr }); noteErr(semErr); };
    if (spec.err) return fail(spec.err);
    const names = spec.factors.flatMap(f => f.items), cols = [];
    for (const v of names) {
      const cv = this.numVals(v);
      if (!cv) return fail('"' + v + '" is not numeric — SEM items must be numbers (e.g. a 0–10 scale)');
      cols.push(cv.a);
    }
    let k = 0;
    const fs = spec.factors.map(f => ({ name: f.name, items: f.items.map(() => k++), marker: f.marker }));
    const method = S.semMethod || 'ml', key = this.semFitKey(), raw = this._raw;
    this.setState({ semBusy: true, semFit: null, semErr: '' });
    setTimeout(() => {
      if (this._semRunId !== runId) return done();
      if (this._raw !== raw || this.semFitKey() !== key) return fail('Data or model changed. Run SEM again to update the results.');
      let fit;
      try { fit = E.semFit(cols, names, { factors: fs, paths: spec.paths, zero: spec.zero, method }); }
      catch (e) { fit = { error: String(e && e.message || e) }; }
      this._semFitKey = fit.error ? null : key;
      this.setState({ semBusy: false, semFit: fit.error ? null : fit, semErr: fit.error || '' });
      if (fit.error) return noteErr(fit.error);
      // the console shows the unstandardized table, so its Stata line leaves out  standardized
      (this._plotCmd || (this._plotCmd = {})).sem = { stata: spec.stata, r: spec.r };   // build .143: the path diagram in the Plots pane shows the model's syntax
      const stata = spec.stata.replace(/ standardized\b/, '').replace(/,\n/, '\n');
      let tblStata = '', tblR = '';
      try { tblStata = this.semStataText(fit); tblR = this.semRText(fit); } catch (e) {}
      if (cmd) { done(); this.cpArm('typed'); }
      this.pushLog({ t: 'sem', r: spec.r, stata, tbl: tblStata, tblStata, tblR, res: 'N = ' + this.fmtN(fit.N) + ' · CFI ' + this.fmt(fit.cfi, 3) + ' · RMSEA ' + this.fmt(this.state.dialect === 'r' ? fit.rmsea : fit.rmseaStata, 3) + ' · SRMR ' + this.fmt(fit.srmr, 3) });
    }, 30);
  }
  // Stata-style  sem  output plus  estat gof  (unstandardized; variances get log-scale intervals, as Stata prints them)
  // build .132: Stata 19's layout: a label column 14 wide (79 in all), numbers as %9.0g, "std. err.", the variances
  // right against the bar with long names shortened (var(e.anom~67)), a thin rule between the equations of a block
  semStataText(fit) {
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1), Fn = fit.factors.map(cap), Nm = fit.names, est = fit.est;
    const g = v => this.stataCoef(v), pad = (s, w) => String(s).padStart(w);
    // Stata's abbreviation: the trailing digits (or the last letter) kept after the ~
    const abv = (s, n) => { s = String(s); if (s.length <= n) return s; const m = s.match(/\d+$/), suf = m && m[0].length <= n - 2 ? m[0] : s.slice(-1); return s.slice(0, n - 1 - suf.length) + '~' + suf; };
    // build .153: the label column is 13 wide when every label fits, else 14 (all 36 sem tables of the Stata 19 runs)
    const vn = est.filter(r => r.type === 'theta').map(r => 'var(e.' + Nm[r.i] + ')').concat(est.filter(r => r.type === 'psi' && r.i === r.j).map(r => (fit.endo[r.i] ? 'var(e.' : 'var(') + Fn[r.i] + ')'), est.filter(r => r.type === 'psi' && r.i !== r.j).map(r => 'cov(' + Fn[r.j] + ',' + Fn[r.i] + ')'));
    const W = vn.some(t => t.length > 13) || Nm.concat(Fn).some(t => t.length > 12) ? 14 : 13;
    const lab = s => pad(abv(s, W - 1), W - 1) + ' |', vlab = (pre, nm) => pad(pre + abv(nm, W - pre.length - 1) + ')', W) + '|';
    const zc = v => !isFinite(v) ? '.' : v.toFixed(2), pc = v => !isFinite(v) ? '.' : v.toFixed(3);
    const z975 = 1.959964;
    const vals = (r, variance) => {
      const lo = variance ? (r.est > 0 ? r.est * Math.exp(-z975 * r.se / r.est) : NaN) : r.est - z975 * r.se, hi = variance ? (r.est > 0 ? r.est * Math.exp(z975 * r.se / r.est) : NaN) : r.est + z975 * r.se;
      return pad(g(r.est), 11) + pad(g(r.se), 11) + (variance ? ' '.repeat(17) : pad(zc(r.z), 9) + pad(pc(r.p), 8)) + pad(g(lo), 13) + pad(g(hi), 12);
    };
    const line = (term, r) => r.fixed ? lab(term) + pad('1', 11) + '  (constrained)' : lab(term) + vals(r);
    const bar = '-'.repeat(W) + '+' + '-'.repeat(64), thin = '  ' + '-'.repeat(W - 2) + '+' + '-'.repeat(64), L = [];
    // the variables by role, as Stata lists them before the fit (wrapped at 79, continued under the first name)
    const roles = (title, parts) => { parts = parts.filter(([, v]) => v.length); if (!parts.length) return; const w = Math.max(...parts.map(([k]) => k.length)) + 1; L.push(title);
      parts.forEach(([k, v]) => { let cur = '  ' + (k + ':').padEnd(w + 1); const ind = ' '.repeat(cur.length); let first = true; v.forEach(nm => { if (!first && cur.length + 1 + nm.length > 79) { L.push(cur); cur = ind + nm; } else cur += (first ? '' : ' ') + nm; first = false; }); L.push(cur); }); L.push(''); };
    // build .153: the rows left out for a missing value, first, as Stata
    { const used = this.obsN ? this.obsN() : fit.N; if (fit.method !== 'mlmv' && used > fit.N && !(this.state.subg && (this.state.subg.sem || []).length)) L.push('(' + this.fmtN(used - fit.N) + ' observation' + (used - fit.N === 1 ? '' : 's') + ' with missing values excluded)', ''); }
    roles('Endogenous variables', [['Measurement', Nm], ['Latent', Fn.filter((_, t) => fit.endo[t])]]);
    roles('Exogenous variables', [['Latent', Fn.filter((_, t) => !fit.endo[t])]]);
    // the log likelihood as %10.0g
    const g10 = v => { for (let k = 9; k >= 1; k--) { const t = String(Number(v.toPrecision(k))); if (t.length <= 10 && !/e/.test(t)) return t; } return v.toExponential(3); };
    L.push('Structural equation model' + pad('Number of obs = ' + this.fmtN(fit.N), 53), 'Estimation method: ' + ({ ml: 'ml', mlmv: 'mlmv', adf: 'adf' }[fit.method] || 'ml'), '');
    if (isFinite(fit.ll)) L.push('Log likelihood = ' + g10(fit.ll), '');
    let c = 0; est.filter(r => r.type === 'lam' && r.fixed).forEach(r => L.push(' (' + pad(++c, 2) + ')  [' + Nm[r.i] + ']' + Fn[r.f] + ' = 1'));
    L.push('-'.repeat(W + 65), ' '.repeat(W) + '|' + (fit.method === 'adf' ? '' : ' '.repeat(17) + 'OIM'), ' '.repeat(W) + '| Coefficient  std. err.      z    P>|z|     [95% conf. interval]', bar);
    const head = nm => ('  ' + abv(nm, W - 2)).padEnd(W) + '|';
    const betas = est.filter(r => r.type === 'beta');
    if (betas.length) {
      L.push('Structural'.padEnd(W) + '|'); let first = true;
      fit.factors.forEach((_, t) => { const bs = betas.filter(r => r.to === t); if (!bs.length) return; if (!first) L.push(thin); first = false; L.push(head(Fn[t])); bs.forEach(r => L.push(line(Fn[r.from], r))); });
      L.push(bar);
    }
    L.push('Measurement'.padEnd(W) + '|');
    Nm.forEach((nm, i) => { if (i) L.push(thin); L.push(head(nm)); est.filter(r => r.type === 'lam' && r.i === i).forEach(r => L.push(line(Fn[r.f], r))); const nu = est.find(r => r.type === 'nu' && r.i === i); if (nu) L.push(line('_cons', nu)); });
    L.push(bar);
    est.filter(r => r.type === 'theta').forEach(r => L.push(vlab('var(e.', Nm[r.i]) + vals(r, true)));
    est.filter(r => r.type === 'psi' && r.i === r.j).forEach(r => L.push(vlab(fit.endo[r.i] ? 'var(e.' : 'var(', Fn[r.i]) + vals(r, true)));
    const cov = est.filter(r => r.type === 'psi' && r.i !== r.j);
    if (cov.length) { L.push(bar); cov.forEach(r => { const one = 'cov(' + Fn[r.j] + ',' + Fn[r.i] + ')';
      if (one.length <= W) L.push(pad(one, W) + '|' + vals(r)); else L.push(('cov(' + abv(Fn[r.j], 9) + ',').padEnd(W) + '|', pad(abv(Fn[r.i], W - 1) + ')', W) + '|' + vals(r)); }); }
    L.push('-'.repeat(W + 65));
    L.push(fit.df > 0 ? ('LR test of model vs. saturated: chi2(' + fit.df + ') = ' + fit.chisq.toFixed(2)).padEnd(W + 45) + 'Prob > chi2 = ' + fit.pv.toFixed(4) : 'LR test of model vs. saturated: chi2(0) = 0.00'.padEnd(W + 45) + 'Prob > chi2 = .');
    L.push('', '-'.repeat(21) + '+' + '-'.repeat(11), 'Fit statistic'.padEnd(21) + '|      Value', '-'.repeat(21) + '+' + '-'.repeat(11));
    const fr = (k, v, d) => L.push(k.padEnd(21) + '| ' + pad(isFinite(v) ? v.toFixed(d) : '.', 10));
    fr('chi2_ms(' + fit.df + ')', fit.chisq, 3); if (fit.df > 0) fr('p > chi2', fit.pv, 3); fr('RMSEA', fit.rmseaStata, 3); fr('CFI', fit.cfi, 3); fr('TLI', fit.tli, 3); fr('SRMR', fit.srmr, 3);
    L.push('-'.repeat(21) + '+' + '-'.repeat(11));
    return L.join('\n');
  }
  // lavaan-style  summary(fit, fit.measures = TRUE, standardized = TRUE)  with the Std.all column
  semRText(fit) {
    const Fn = fit.factors, Nm = fit.names, est = fit.est, L = [];
    const n3 = v => isFinite(v) ? v.toFixed(3) : '', w = (s, k) => String(s).padStart(k);
    const head = '                   Estimate  Std.Err  z-value  P(>|z|)   Std.all';
    const row = (term, r) => (term.length > 16 ? term.slice(0, 15) + '~' : term).padEnd(18) + w(n3(r.est), 9) + (r.fixed ? ' '.repeat(27) : w(n3(r.se), 9) + w(n3(r.z), 9) + w(n3(r.p), 9)) + w(n3(r.std), 10);
    const kv = (k, v) => L.push('  ' + k.padEnd(44) + w(v, 10));
    kv('Estimator', fit.method === 'adf' ? 'WLS' : 'ML'); kv('Number of observations', String(fit.N)); if (fit.method === 'mlmv') kv('Number of missing patterns', String(fit.patterns));
    L.push('', 'Model Test User Model:', ''); kv('Test statistic', fit.chisq.toFixed(3)); kv('Degrees of freedom', String(fit.df)); if (fit.df > 0) kv('P-value (Chi-square)', fit.pv.toFixed(3));
    L.push(''); kv('Comparative Fit Index (CFI)', n3(fit.cfi)); kv('Tucker-Lewis Index (TLI)', n3(fit.tli)); kv('RMSEA', n3(fit.rmsea)); kv('SRMR (srmr_bentler_nomean)', n3(fit.srmr));
    if (isFinite(fit.ll)) kv('Loglikelihood user model (H0)', fit.ll.toFixed(3));
    L.push('', 'Latent Variables:', head);
    Fn.forEach((f, fi) => { L.push('  ' + f + ' =~'); est.filter(r => r.type === 'lam' && r.f === fi).sort((a, b) => a.i - b.i).forEach(r => L.push(row('    ' + Nm[r.i], r))); });
    const betas = est.filter(r => r.type === 'beta');
    if (betas.length) { L.push('', 'Regressions:', head); Fn.forEach((f, t) => { const bs = betas.filter(r => r.to === t); if (!bs.length) return; L.push('  ' + f + ' ~'); bs.forEach(r => L.push(row('    ' + Fn[r.from], r))); }); }
    const cov = est.filter(r => r.type === 'psi' && r.i !== r.j);
    if (cov.length) { L.push('', 'Covariances:', head); cov.forEach(r => { L.push('  ' + Fn[r.j] + ' ~~'); L.push(row('    ' + Fn[r.i], r)); }); }
    const nus = est.filter(r => r.type === 'nu'); if (nus.length) { L.push('', 'Intercepts:', head); nus.forEach(r => L.push(row('   .' + Nm[r.i], r))); }
    L.push('', 'Variances:', head);
    est.filter(r => r.type === 'theta').forEach(r => L.push(row('   .' + Nm[r.i], r)));
    est.filter(r => r.type === 'psi' && r.i === r.j).forEach(r => L.push(row((fit.endo[r.i] ? '   .' : '    ') + Fn[r.i], r)));
    return L.join('\n');
  }
  // GM26 SEM run end
