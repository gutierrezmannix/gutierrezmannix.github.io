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
      const stata = spec.stata.replace(/ standardized\b/, '').replace(/,\n/, '\n');
      let tblStata = '', tblR = '';
      try { tblStata = this.semStataText(fit); tblR = this.semRText(fit); } catch (e) {}
      if (cmd) { done(); this.cpArm('typed'); }
      this.pushLog({ t: 'sem', r: spec.r, stata, tbl: tblStata, tblStata, tblR, res: 'N = ' + this.fmtN(fit.N) + ' · CFI ' + this.fmt(fit.cfi, 3) + ' · RMSEA ' + this.fmt(this.state.dialect === 'r' ? fit.rmsea : fit.rmseaStata, 3) + ' · SRMR ' + this.fmt(fit.srmr, 3) });
    }, 30);
  }
  // Stata-style  sem  output plus  estat gof  (unstandardized; variances get log-scale intervals, as Stata prints them)
  semStataText(fit) {
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1), Fn = fit.factors.map(cap), Nm = fit.names, est = fit.est;
    const g = v => { if (!isFinite(v)) return '.'; if (Math.abs(v) >= 1e6 || (v !== 0 && Math.abs(v) < 1e-4)) return v.toExponential(2); const ip = Math.abs(v) >= 1 ? String(Math.trunc(Math.abs(v))).length : 0; return v.toFixed(Math.max(0, 7 - ip)).replace(/^(-?)0\./, '$1.'); };
    const pad = (s, w) => String(s).padStart(w), lab = s => (s.length > 12 ? s.slice(0, 11) + '~' : s).padStart(12);
    const zc = v => !isFinite(v) ? '.' : v.toFixed(2), pc = v => !isFinite(v) ? '.' : v.toFixed(3);
    const z975 = 1.959964;
    const line = (term, r, variance) => {
      if (r.fixed) return lab(term) + ' | ' + pad('1', 10) + '  (constrained)';
      const lo = variance ? (r.est > 0 ? r.est * Math.exp(-z975 * r.se / r.est) : NaN) : r.est - z975 * r.se, hi = variance ? (r.est > 0 ? r.est * Math.exp(z975 * r.se / r.est) : NaN) : r.est + z975 * r.se;
      return lab(term) + ' | ' + pad(g(r.est), 10) + ' ' + pad(g(r.se), 10) + (variance ? ' '.repeat(18) : ' ' + pad(zc(r.z), 8) + ' ' + pad(pc(r.p), 8)) + '    ' + pad(g(lo), 9) + '   ' + pad(g(hi), 9);
    };
    const bar = '-'.repeat(13) + '+' + '-'.repeat(64), L = [];
    L.push('Structural equation model'.padEnd(48) + 'Number of obs = ' + pad(this.fmtN(fit.N), 10), 'Estimation method: ' + ({ ml: 'ml', mlmv: 'mlmv', adf: 'adf' }[fit.method] || 'ml'));
    if (isFinite(fit.ll)) L.push('Log likelihood = ' + fit.ll.toFixed(4));
    L.push('');
    let c = 0; est.filter(r => r.type === 'lam' && r.fixed).forEach(r => L.push(' (' + pad(++c, 2) + ')  [' + Nm[r.i] + ']' + Fn[r.f] + ' = 1'));
    L.push('-'.repeat(78), ' '.repeat(13) + '|' + (fit.method === 'adf' ? '' : ' '.repeat(17) + 'OIM'), ' '.repeat(13) + '| Coefficient  Std. err.      z    P>|z|     [95% conf. interval]', bar);
    const betas = est.filter(r => r.type === 'beta');
    if (betas.length) {
      L.push('Structural'.padEnd(13) + '|');
      fit.factors.forEach((_, t) => { const bs = betas.filter(r => r.to === t); if (!bs.length) return; L.push(('  ' + Fn[t]).padEnd(13) + '|'); bs.forEach(r => L.push(line(Fn[r.from], r))); });
      L.push(bar);
    }
    L.push('Measurement'.padEnd(13) + '|');
    Nm.forEach((nm, i) => { L.push(('  ' + (nm.length > 10 ? nm.slice(0, 9) + '~' : nm)).padEnd(13) + '|'); est.filter(r => r.type === 'lam' && r.i === i).forEach(r => L.push(line(Fn[r.f], r))); const nu = est.find(r => r.type === 'nu' && r.i === i); if (nu) L.push(line('_cons', nu)); L.push(bar); });
    est.filter(r => r.type === 'theta').forEach(r => L.push(line('var(e.' + Nm[r.i] + ')', r, true)));
    est.filter(r => r.type === 'psi' && r.i === r.j).forEach(r => L.push(line((fit.endo[r.i] ? 'var(e.' : 'var(') + Fn[r.i] + ')', r, true)));
    const cov = est.filter(r => r.type === 'psi' && r.i !== r.j);
    if (cov.length) { L.push(bar); cov.forEach(r => { L.push(('cov(' + Fn[r.j] + ',').padEnd(13) + '|'); L.push(line(Fn[r.i] + ')', r)); }); }
    L.push('-'.repeat(78));
    L.push(fit.df > 0 ? 'LR test of model vs. saturated: chi2(' + fit.df + ') = ' + fit.chisq.toFixed(2) + '   Prob > chi2 = ' + fit.pv.toFixed(4) : 'LR test of model vs. saturated: chi2(0) = 0.00   Prob > chi2 = .');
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
