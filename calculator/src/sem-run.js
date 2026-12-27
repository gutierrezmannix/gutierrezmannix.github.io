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
      (this._plotCmd || (this._plotCmd = {})).sem = { stata: spec.stata, r: spec.r };   // build .143: the path diagram in the Plots pane shows the model's syntax
      // build .154: the page's line is the code it copies, sem … [standardized] and estat gof, stats(all), with the output of
      // both; a typed sem prints its own table, and estat gof is typed after it, as in Stata
      const std = S.semShow === 'std', stata = cmd || spec.stata; this._ceLast = { kind: 'sem', cmd: 'sem', fit };
      let tblStata = '', tblR = '';
      try { tblStata = this.semStataText(fit, std) + (cmd ? '' : '\n\n' + this.semGofText(fit, ['all'])); tblR = this.semRText(fit); } catch (e) {}
      if (cmd) { done(); this.cpArm('typed'); }
      this.pushLog({ t: 'sem', r: spec.r.replace(/\nfitMeasures\(.*$/, '') + '\n' + this.semRTab(fit, std) + (cmd ? '' : '\n' + this.semRGof(fit)), stata, tbl: tblStata, tblStata, tblR, res: 'N = ' + this.fmtN(fit.N) + ' · CFI ' + this.fmt(fit.cfi, 3) + ' · RMSEA ' + this.fmt(this.state.dialect === 'r' ? fit.rmsea : fit.rmseaStata, 3) + ' · SRMR ' + this.fmt(fit.srmr, 3) });
    }, 30);
  }
  // Stata-style  sem  output plus  estat gof  (unstandardized; variances get log-scale intervals, as Stata prints them)
  // build .132: Stata 19's layout: a label column 14 wide (79 in all), numbers as %9.0g, "std. err.", the variances
  // right against the bar with long names shortened (var(e.anom~67)), a thin rule between the equations of a block
  semStataText(fit, std) {
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1), Fn = fit.factors.map(cap), Nm = fit.names, X = fit.stx || {}, est = fit.est.map((r, k) => { const q = X.rows && X.rows[k]; if (!q) return r; const e = std ? q.std : q.est, s = std ? q.sse : q.se, z = e / s; return { ...r, fixed: r.fixed && !std, est: e, se: s, z, p: this._E.pZ(z), one: std && r.type === 'psi' && r.i === r.j && !fit.endo[r.i] }; }), chisq = X.rows ? X.chisq : fit.chisq;
    const g = v => this.stataCoef(v), pad = (s, w) => String(s).padStart(w);
    // Stata's abbreviation: the trailing digits (or the last letter) kept after the ~
    const abv = (s, n) => { s = String(s); if (s.length <= n) return s; const m = s.match(/\d+$/), suf = m && m[0].length <= n - 2 ? m[0] : s.slice(-1); return s.slice(0, n - 1 - suf.length) + '~' + suf; };
    // build .153: the label column is 13 wide when every label fits, else 14 (all 36 sem tables of the Stata 19 runs)
    const vn = est.filter(r => r.type === 'theta').map(r => 'var(e.' + Nm[r.i] + ')').concat(est.filter(r => r.type === 'psi' && r.i === r.j).map(r => (fit.endo[r.i] ? 'var(e.' : 'var(') + Fn[r.i] + ')'), est.filter(r => r.type === 'psi' && r.i !== r.j).flatMap(r => { const c = ['cov(' + Fn[r.j] + ',', Fn[r.i] + ')']; return c.join('').length <= 13 ? [c.join('')] : c; }));   // build .154: a covariance too long for one line takes two, each against the bar
    const W = vn.some(t => t.length > 13) || Nm.concat(Fn).some(t => t.length > 12) ? 14 : 13;
    const lab = s => pad(abv(s, W - 1), W - 1) + ' |', vlab = (pre, nm) => pad(pre + abv(nm, W - pre.length - 1) + ')', W) + '|';
    const zc = v => !isFinite(v) ? '.' : v.toFixed(2), pc = v => !isFinite(v) ? '.' : v.toFixed(3);
    const z975 = 1.959963984540054;
    const vals = (r, variance) => {
      if (r.one) return pad('1', 11) + pad('.', 11) + ' '.repeat(17) + pad('.', 13) + pad('.', 12);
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
    if (isFinite(fit.ll)) L.push('Log likelihood = ' + g10(fit.ll), ''); else if (fit.method === 'adf') L.push('Discrepancy = ' + g10(chisq / fit.N).replace(/^0\./, '.'), '');
    let c = 0; const mk = fit.est.filter(r => r.type === 'lam' && r.fixed); [...mk.filter(r => fit.endo[r.f]), ...mk.filter(r => !fit.endo[r.f])].forEach(r => L.push(' (' + pad(++c, 2) + ')  [' + Nm[r.i] + ']' + Fn[r.f] + ' = 1'));
    L.push('-'.repeat(W + 65), ...(fit.method === 'adf' ? [] : [' '.repeat(W) + '|' + ' '.repeat(17) + 'OIM']), (std ? pad('Standardized ', W) : ' '.repeat(W)) + '| Coefficient  ' + (fit.method === 'adf' ? 'S' : 's') + 'td. err.      z    P>|z|     [95% conf. interval]', bar);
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
      if (one.length <= W) L.push(pad(one, W) + '|' + vals(r)); else L.push(pad('cov(' + abv(Fn[r.j], 9) + ',', W) + '|', pad(abv(Fn[r.i], W - 1) + ')', W) + '|' + vals(r)); }); }
    L.push('-'.repeat(W + 65));
    { const ts = (fit.method === 'adf' ? 'Discr.' : 'LR') + ' test of model vs. saturated: chi2(' + fit.df + ') = ' + (fit.df > 0 ? chisq : 0).toFixed(2), pr = 'Prob > chi2 = ' + (fit.df > 0 ? this._E.pChi2(chisq, fit.df).toFixed(4) : '.'); L.push(ts + pad(pr, W + 65 - ts.length)); }
    return L.join('\n');
  }
  // build .158: Stata's own table in R: seven digits, confidence limits, the variances' limits on the log scale; for method(adf) the
  // estimates of the discrepancy with the covariances over N and their errors from its second derivatives, which lavaan does not have
  semRTab(fit, std) {
    const adf = fit.method === 'adf', L = [];
    if (std) L.push('e <- standardizedSolution(fit); names(e)[4] <- "est"; v <- e$op == "~~" & e$lhs == e$rhs   # Stata\'s standardized table');
    else if (adf) L.push('# Stata\'s ADF: the covariances have divisor N, and the errors come from the second derivatives of the discrepancy', 'N <- nobs(fit); s <- lavInspect(fit, "sampstat"); s <- c(s$mean, s$cov[lower.tri(s$cov, TRUE)] * (N - 1) / N)', 'W <- lavInspect(fit, "WLS.V"); G <- lavInspect(fit, "free"); E <- lavInspect(fit, "est")', 'f <- function(p) { for (k in names(E)) E[[k]][G[[k]] > 0] <- p[G[[k]]]; A <- E$lambda; if (!is.null(E$beta)) A <- A %*% solve(diag(ncol(A)) - E$beta)', '  S <- A %*% E$psi %*% t(A) + E$theta; d <- s - c(E$nu, S[lower.tri(S, TRUE)]); drop(d %*% W %*% d) }', 'o <- optim(coef(fit), f, method = "BFGS", control = list(reltol = 1e-15, maxit = 500, ndeps = rep(1e-5, length(coef(fit)))))', 'b <- o$par; se <- sqrt(diag(2 * solve(numDeriv::hessian(f, b)) / N)); e <- data.frame(est = b, se = se, z = b / se, pvalue = 2 * pnorm(-abs(b / se)), ci.lower = b - qnorm(0.975) * se, ci.upper = b + qnorm(0.975) * se)', 'k <- strsplit(names(b), "~~", fixed = TRUE); v <- sapply(k, function(x) length(x) == 2 && x[1] == x[2])', 'c(discrepancy = o$value, chi2 = N * o$value, df = unname(fitMeasures(fit, "df")), p = pchisq(N * o$value, fitMeasures(fit, "df")[[1]], lower.tail = FALSE))');
    else L.push('e <- parameterEstimates(fit); v <- e$op == "~~" & e$lhs == e$rhs   # Stata\'s table: the limits of a variance are on the log scale');
    if (!adf) L.push('print(c(logLik(fit)), digits = 8)'); L.push('i <- which(v & e$se > 0); r <- exp(qnorm(0.975) * e$se[i] / e$est[i]); e$ci.lower[i] <- e$est[i] / r; e$ci.upper[i] <- e$est[i] * r'); L.push('class(e) <- "data.frame"; print(e, digits = 7)'); return L.join('\n');
  }
  semRGof(fit) {
    const c = fit.method === 'adf' ? ' * (nobs(fit) - 1) / nobs(fit)' : '';
    return ['m <- fitMeasures(fit); x <- m[["chisq"]]' + c + '; x0 <- m[["baseline.chisq"]]' + c + '; d <- m[["df"]]; d0 <- m[["baseline.df"]]; n <- (nobs(fit) - 1) * d   # Stata divides by N - 1 in the RMSEA' + (c ? ' and by N in the covariances' : ''),
      'c(chi2_ms = x, df = d, p = pchisq(x, d, lower.tail = FALSE), chi2_bs = x0, df = d0, p = pchisq(x0, d0, lower.tail = FALSE))',
      'nc <- function(p) if (pchisq(x, d) <= p) 0 else uniroot(function(l) pchisq(x, d, l) - p, c(0, 10 * x + 10), extendInt = "downX", tol = 1e-10)$root',
      'if (d > 0) c(RMSEA = sqrt(max(0, x - d) / n), lower = sqrt(nc(0.95) / n), upper = sqrt(nc(0.05) / n), pclose = 1 - pchisq(x, d, n * 0.05^2))', ...(c ? [] : ['m[c("aic", "bic")]']),
      't <- max(x0 - d0, x - d, 0); c(CFI = if (t > 0) 1 - max(0, x - d) / t else 1, TLI = if (d > 0) (x0 / d0 - x / d) / (x0 / d0 - 1) else 1' + (fit.method === 'mlmv' && fit.patterns > 1 ? ')' : ', SRMR = m[["srmr_bentler_nomean"]])'),
      'E <- lavInspect(fit, "est"); k <- if (!is.null(E$beta)) colnames(E$beta)[rowSums(E$beta != 0) > 0]; a <- c(rownames(E$lambda), k); S <- lavInspect(fit, "cov.all")[a, a]', 'c(CD = 1 - exp(sum(log(diag(E$theta))) + sum(log(diag(E$psi)[k])) - c(determinant(S)$modulus)))   # the coefficient of determination'].join('\n');
  }
  // estat gof [, stats(chi2 rmsea ic indices residuals | all)] ([SEM] estat gof): Stata's own table, also after the page's Run
  semGofText(fit, stats) {
    const X = fit.stx || { chisq: fit.chisq, chi0: NaN, npar: NaN, cd: NaN }, D = this._E.gmLib.dist, pad = (s, w) => String(s).padStart(w), f3 = v => Number.isFinite(v) ? v.toFixed(3) : '.', on = k => stats.includes('all') || stats.includes(k), N = fit.N, df = fit.df, c = df > 0 ? X.chisq : 0, bar = '-'.repeat(21) + '+' + '-'.repeat(54), L = ['', '-'.repeat(76), 'Fit statistic        |      Value   Description'];
    const pc = (x, d) => d > 0 ? this._E.pChi2(x, d) : NaN, row = (l, v, d) => L.push(pad(l, 20) + ' | ' + pad(f3(v), 10) + (d ? '   ' + d : '')), head = h => L.push(bar, h.padEnd(21) + '|');
    // the bounds are the noncentralities at which chi2_ms is the 95th and the 5th percentile
    const nc = p => { if (!(df > 0) || pc(c, df) >= 1 - p) return 0; let lo = 0, hi = Math.max(10, 4 * c); while (D.pnchisq(c, df, hi) > p) hi *= 2; for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (D.pnchisq(c, df, m) > p) lo = m; else hi = m; } return (lo + hi) / 2; }, rm = l => df > 0 ? Math.sqrt(l / ((N - 1) * df)) : 0;
    const cen = Math.max(0, c - df), cen0 = Math.max(X.chi0 - X.df0, cen, 0), r = {};
    if (on('chi2')) { head(fit.method === 'adf' ? 'Discrepancy' : 'Likelihood ratio'); row('chi2_ms(' + df + ')', c, 'model vs. saturated'); row('p > chi2', pc(c, df)); row('chi2_bs(' + X.df0 + ')', X.chi0, 'baseline vs. saturated'); row('p > chi2', pc(X.chi0, X.df0)); Object.assign(r, { p_bs: pc(X.chi0, X.df0), df_bs: X.df0, chi2_bs: X.chi0, ...(df > 0 ? { p_ms: pc(c, df) } : {}), df_ms: df, chi2_ms: c }); }
    if (on('rmsea')) { const v = rm(cen), lb = rm(nc(0.95)), ub = rm(nc(0.05)), pcl = df > 0 ? 1 - D.pnchisq(c, df, (N - 1) * df * 0.0025) : 1; head('Population error'); row('RMSEA', v, 'Root mean squared error of approximation'); row('90% CI, lower bound', lb); row('upper bound', ub); row('pclose', pcl, 'Probability RMSEA <= 0.05'); Object.assign(r, { pclose: pcl, ub90_rmsea: ub, lb90_rmsea: lb, rmsea: v }); }
    if (on('ic') && Number.isFinite(fit.ll)) { const k = X.npar, aic = -2 * fit.ll + 2 * k, bic = -2 * fit.ll + Math.log(N) * k; head('Information criteria'); row('AIC', aic, "Akaike's information criterion"); row('BIC', bic, 'Bayesian information criterion'); Object.assign(r, { bic, aic }); }
    if (on('indices')) { const cfi = cen0 > 1.5e-8 ? 1 - cen / cen0 : 1, tli = df > 0 ? (X.chi0 / X.df0 - c / df) / (X.chi0 / X.df0 - 1) : 1; head('Baseline comparison'); row('CFI', cfi, 'Comparative fit index'); row('TLI', tli, 'Tucker\u2013Lewis index'); Object.assign(r, { tli, cfi }); }
    if (on('residuals')) { const no = fit.method === 'mlmv' && fit.patterns > 1; head('Size of residuals'); if (!no) row('SRMR', fit.srmr, 'Standardized root mean squared residual'); row('CD', X.cd, 'Coefficient of determination'); Object.assign(r, { cd: X.cd, ...(no ? {} : { srmr: fit.srmr }) }); L.push('-'.repeat(76), ...(no ? ['Note: SRMR is not reported because of missing values.'] : [])); } else L.push('-'.repeat(76));
    this._semGofR = r; return L.join('\n');
  }
  semEstat(s) {
    const L = this._ceLast, m = s.match(/^estat\s+gof\s*(?:,\s*([\s\S]*))?$/i); if (!L || L.kind !== 'sem' || !L.fit || !m) return false;
    const O = this.cxOpts(m[1] || ''), bad = Object.keys(O).find(k => !/^st(a(ts?)?)?$/.test(k)); if (bad) return this.ceFail('estat gof, ' + bad + ' is not available here');
    const all = ['chi2', 'rmsea', 'ic', 'indices', 'residuals', 'all'], T = String(Object.values(O)[0] || 'chi2').trim().split(/\s+/).map(q => all.find(a => a === q || q.length >= 3 && a.startsWith(q)) || q), no = T.find(q => !all.includes(q)); if (no) return this.ceFail('estat gof, stats(' + no + ') is not one of chi2, rmsea, ic, indices, residuals and all');
    const text = this.semGofText(L.fit, T); this._cpR = this._semGofR; return this.ceDone(s, text, this.semRGof(L.fit), 'estat gof');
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
