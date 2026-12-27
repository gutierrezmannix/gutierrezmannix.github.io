  // GM26 console R code begin
  // build .158 (step 7): the R code beside what the console runs. One writer for the terms of a model, which knows the name R gives to
  // every coefficient, so test, lincom, testparm and margins name them as R does; one ending for the models (robust standard errors as V,
  // the confidence limits and the test of the whole model), and margins, test and lincom with marginaleffects and car.
  crLit(x) { return typeof x === 'number' ? String(x) : JSON.stringify(String(x)); }
  crStr(t) { return String(t).includes('"') ? "'" + String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'" : JSON.stringify(String(t)); }
  crNum(v) { return String(+(+v).toPrecision(12)); }
  // the terms of a model's columns as an R formula, and the name of each column's coefficient ('' when R has none). A factor is
  // factor(g), or factor(g, c(2, 1, 3)) when its base is not the lowest level; x squared is I(x^2); the cells of a#b without a and b
  // are interaction(a, b); single levels (2.g) and whatever R would code in another way are columns of 0 and 1
  crTerms(cols, nocons) {
    const q = v => this.cdRq(v), lit = this.crLit, key = ps => ps.map(p => (p.f ? 'i.' : 'c.') + p.v).sort().join('#'), G = new Map(), LV = new Map(), BS = new Map(), names = cols.map(c => c.parts && !c.parts.length ? '(Intercept)' : '');
    cols.forEach((c, j) => {
      if (!c.parts || !c.parts.length) return; const k = key(c.parts); if (!G.has(k)) G.set(k, []); G.get(k).push(j);
      for (const p of c.parts) if (p.f) { if (!LV.has(p.v)) LV.set(p.v, new Set()); LV.get(p.v).add(p.code); if (p.bs !== undefined && !BS.has(p.v)) BS.set(p.v, p.bs); }
      if (c.omit === 'b' && c.parts.length === 1 && c.parts[0].f) BS.set(c.parts[0].v, c.parts[0].code);
    });
    const lev = v => [...LV.get(v)].sort((a, b) => typeof a === 'number' && typeof b === 'number' ? a - b : String(a) < String(b) ? -1 : 1), bas = v => BS.has(v) && LV.get(v).has(BS.get(v)) ? BS.get(v) : lev(v)[0];
    const fx = v => { const L = lev(v), b = bas(v); return 'factor(' + q(v) + (b === L[0] ? '' : ', c(' + [b, ...L.filter(x => x !== b)].map(lit).join(', ') + ')') + ')'; };
    const pw = ps => { const m = new Map(); ps.forEach(p => m.set(p.v, (m.get(p.v) || 0) + 1)); return [...m].map(([v, k]) => k > 1 ? 'I(' + q(v) + '^' + k + ')' : q(v)); };
    const pos = new Map(), seat = t => { if (!pos.has(t)) pos.set(t, pos.size); return t; }, out = [], odd = new Set(), on = ps => { const k = key(ps); return G.has(k) && !odd.has(k) && G.get(k).some(j => !cols[j].omit); }; let first = !!nocons;
    // the names of an interaction's parts follow the order in which the formula first shows them
    const nm = L => L.slice().sort((a, b) => pos.get(a[0]) - pos.get(b[0])).map(x => x[0] + (x[1] === undefined ? '' : x[1])).join(':');
    for (const [k, js] of G) {
      if (!js.some(j => !cols[j].omit)) continue; const P = cols[js[0]].parts, nums = pw(P.filter(p => !p.f)), fs = P.filter(p => p.f);
      if (!fs.length) { nums.forEach(seat); out.push(nums.join(':')); js.forEach(j => { names[j] = nm(nums.map(t => [t])); }); continue; }
      const fo = j => cols[j].parts.filter(p => p.f), code = j => fo(j).map(p => lit(p.code)).join('|'), est = new Set(js.filter(j => cols[j].omit !== 'b').map(code)), has = ps => ps.length ? on(ps) : !nocons;
      const ok = !js.some(j => cols[j].term && cols[j].term.parts.some(p => p.only)) && new Set(fs.map(f => f.v)).size === fs.length, cf = fs.map(f => has(P.filter(p => p !== f))); if (P.length === 1 && nocons) { cf[0] = !first; first = false; }
      const cells = z => fs.reduce((A, f, i) => A.flatMap(a => lev(f.v).filter(x => !z[i] || x !== bas(f.v)).map(x => [...a, lit(x)])), [[]]).map(a => a.join('|')), same = A => A.length === est.size && A.every(x => est.has(x)), ex = fs.map(f => fx(f.v)), b0 = fs.map(f => lit(bas(f.v))).join('|');
      if (ok && same(cells(cf))) { [...ex, ...nums].forEach(seat); out.push([...ex, ...nums].join(':')); js.forEach(j => { names[j] = cols[j].omit === 'b' ? '' : nm([...fo(j).map((p, i) => [ex[i], String(p.code)]), ...nums.map(t => [t])]); }); }
      else if (ok && fs.length > 1 && has(P.filter(p => !p.f)) && same(cells(fs.map(() => false)).filter(x => x !== b0))) { const t = 'interaction(' + ex.join(', ') + ')'; [t, ...nums].forEach(seat); out.push([t, ...nums].join(':')); js.forEach(j => { names[j] = cols[j].omit === 'b' ? '' : nm([[t, fo(j).map(p => String(p.code)).join('.')], ...nums.map(z => [z])]); }); }
      else { odd.add(k); const m = new Map(); P.filter(p => !p.f).forEach(p => m.set(p.v, (m.get(p.v) || 0) + 1)); js.forEach(j => { if (cols[j].omit) return; const t = 'I(1 * ' + [...fo(j).map(p => '(' + q(p.v) + ' == ' + lit(p.code) + ')'), ...[...m].map(([v, n]) => q(v) + (n > 1 ? '^' + n : ''))].join(' * ') + ')'; seat(t); out.push(t); names[j] = t; }); }
    }
    return { rhs: out.join(' + ') || '1', names };
  }
  // the lags, leads and differences among the names (L.x, D.y) as columns of the data, by the value of the time variable
  crTs(vs) {
    const L = []; for (const v of new Set(vs)) { const s = this.ctSplit && this.ctSplit(v); if (!s) continue; let r = ''; try { r = this.ctRx(this.ctOps(s.op), s.v); } catch (er) { r = ''; } L.push(r ? 'df$' + this.cdRq(v) + ' <- with(df, ' + r + ')' : '# make the column ' + v + ' first'); }
    return L.length ? L.join('\n') + '\n' : '';
  }
  // the rows of a time-series command, in time order: d holds the time variable and the columns named; at: the period of each row, from 1
  crSer(names, sp, at) {
    const ts = this.ctNeed(), q = this.cdRq(ts.t), c = ts.d / (this.ctDateNum(ts.t) && /^%tc$/i.test(this.ctKind(ts.fmt)) ? 1000 : 1), src = sp.ifs ? 'subset(df, ' + this.ckRCond(sp.ifs) + ')' : 'df', inm = sp.inm ? '[' + (sp.inm.lo || 1) + ':' + (sp.inm.hi || 'nrow(df)') + ', ]' : '';
    return this.crTs(names) + 'd <- na.omit(' + src + inm + '[' + this.crNames2([...new Set([ts.t, ...names])]) + ']); d <- d[order(d$' + q + '), ]; t <- as.numeric(d$' + q + ')' + (at ? '; at <- round((t - min(t)) / ' + this.crNum(c) + ') + 1' : '');
  }
  crNames2(v) { return 'c(' + v.map(x => JSON.stringify(x)).join(', ') + ')'; }
  crStep() { const ts = this.ctNeed(); return this.crNum(ts.d / (this.ctDateNum(ts.t) && /^%tc$/i.test(this.ctKind(ts.fmt)) ? 1000 : 1)); }
  crPrais(D, sp, o) {
    const nm = [...new Set(D.cols.flatMap(c => (c.parts || []).map(p => p.v)))], it = o.nolog ? '' : '; cat("rho =", round(rho, 4), "\\n")';
    return this.crSer([D.dep, ...nm], sp) + '\n' + ['y <- d$' + this.cdRq(D.dep) + '; X <- model.matrix(~ ' + (o.nocons ? '0 + ' : '') + this.ceRhs(D) + ', d); n <- nrow(X); s0 <- c(TRUE, diff(t) > ' + this.crStep() + ' * 1.0000001)   # s0: where the series starts, and starts again after a gap',
      o.corc ? 'g <- function(r, Z) (Z - r * rbind(0, Z[-n, , drop = FALSE]))[!s0, , drop = FALSE]   # the Cochrane–Orcutt transformation' : 'g <- function(r, Z) { W <- Z - r * rbind(0, Z[-n, , drop = FALSE]); W[s0, ] <- sqrt(1 - r^2) * Z[s0, ]; W }   # the Prais–Winsten transformation',
      'rho <- 0; for (i in 1:' + (o.two ? 1 : o.maxit + 1) + ') { b <- if (i == 1) qr.coef(qr(X), y) else qr.coef(qr(g(rho, X)), g(rho, cbind(y))); e <- drop(y - X %*% b); r <- sum((e[-1] * e[-n])[!s0[-1]]) / sum((e[-n]^2)[!s0[-1]]); z <- abs(r - rho); rho <- r' + it + '; if (z < ' + this.crNum(o.tol) + ') break }',
      'm <- lm(g(rho, cbind(y)) ~ 0 + g(rho, X)); names(m$coefficients) <- colnames(X); e <- drop(y - X %*% qr.coef(qr(X), y)); u <- residuals(m)', this.crTab('coef(m)', 'sqrt(diag(vcov(m)))', o.lvl, o.dfR, ''),
      'Y <- g(rho, cbind(y)); R <- sum(u^2); T <- sum(' + (o.nocons ? 'Y^2' : '(Y - mean(Y))^2') + '); F <- (T - R) / ' + o.dfM + ' / (R / ' + o.dfR + ')', 'rbind(Model = c(SS = T - R, df = ' + o.dfM + ', MS = (T - R) / ' + o.dfM + '), Residual = c(R, ' + o.dfR + ', R / ' + o.dfR + '), Total = c(T, ' + (o.dfM + o.dfR) + ', T / ' + (o.dfM + o.dfR) + '))',
      'c(n = length(Y), F = F, p = pf(F, ' + o.dfM + ', ' + o.dfR + ', lower.tail = FALSE), R2 = 1 - R / T, adjR2 = 1 - (R / T) * ' + (o.dfM + o.dfR) + ' / ' + o.dfR + ', RMSE = sqrt(R / ' + o.dfR + '), rho = rho)', 's2 <- ' + (o.corc ? 's0[which(!s0) - 1]' : 's0') + '; c(DW = sum(diff(e)[!s0[-1]]^2) / sum(e^2), DW_transformed = sum(diff(u)[!s2[-1]]^2) / sum(u^2))'].join('\n');
  }
  crDf(sp, dn, names, o) {
    const ts = this.ctNeed(), vs = names.filter(n => !/^_/.test(n)), tr = names.includes('_trend'), q = this.cdRq(ts.t), P = { n: [-1.04, [0.6344, 1.2378, 0.032496], [0.4797, 0.93557, -0.06999, 0.033066]], c: [-1.61, [2.1659, 1.4412, 0.038269], [1.7339, 0.93202, -0.12745, -0.010368]], ct: [-2.89, [3.2512, 1.6047, 0.049588], [2.5261, 0.61654, -0.37956, -0.060285]] }[o.kind], c = o.Zt <= P[0] ? P[1] : P[2];
    return this.crTs([dn, ...vs]) + (tr ? 'df$trend <- match(df$' + q + ', sort(unique(df$' + q + '))) - 1\n' : '') + ['m <- lm(' + dn + ' ~ ' + [...(o.nocons ? ['0'] : []), ...vs, ...(tr ? ['trend'] : [])].join(' + ') + ', data = ' + (sp.ifs ? 'subset(df, ' + this.ckRCond(sp.ifs) + ')' : 'df') + '); z <- coef(summary(m))[' + JSON.stringify(vs[0]) + ', "t value"]',
      o.drift ? 'c(n = nobs(m), `Z(t)` = z, qt(c(`1%` = .01, `5%` = .05, `10%` = .1), df.residual(m)), p = pt(z, df.residual(m)))' : 'c(n = nobs(m), `Z(t)` = z, ' + ['1%', '5%', '10%'].map((l, j) => '`' + l + '` = ' + this.crNum(+o.cv[j].toFixed(3))).join(', ') + (o.nocons ? '' : ', p = pnorm(sum(c(' + c.join(', ') + ') * z^(0:' + (c.length - 1) + ')))') + ')   # critical values: Fuller (1976), interpolated at this n' + (o.nocons ? '' : '; p: MacKinnon (1994)'), ...(o.reg ? [this.crTab('coef(m)', 'sqrt(diag(vcov(m)))', 95, 0, '').replace(/pnorm\(-abs\(b \/ s\)\)/, 'pt(-abs(b / s), df.residual(m))').replace(/qnorm\(([\d.]+)\)/g, 'qt($1, df.residual(m))')] : [])].join('\n');
  }
  crCg(v, sp, K, yw) {
    return this.crSer([v], sp, true) + '\n' + ['x <- rep(NA, max(at)); x[at] <- d$' + this.cdRq(v) + '; n <- nrow(d); N <- length(x); u <- x - mean(x, na.rm = TRUE); K <- ' + K, 'AC <- sapply(1:K, function(k) sum(u[-(1:k)] * u[1:(N - k)], na.rm = TRUE) / sum(u^2, na.rm = TRUE)); Q <- n * (n + 2) * cumsum(AC^2 / (n - 1:K))',
      yw ? 'PAC <- sapply(1:K, function(k) solve(toeplitz(c(1, AC[seq_len(k - 1)])), AC[1:k])[k])' : 'PAC <- sapply(1:K, function(k) { Z <- na.omit(embed(x, k + 1)); if (nrow(Z) > k + 1) lm.fit(cbind(1, Z[, -1]), Z[, 1])$coefficients[[k + 1]] else NA })', 'cbind(lag = 1:K, AC, PAC, Q, p = pchisq(Q, 1:K, lower.tail = FALSE))'].join('\n');
  }
  crArima(sp, y, xs, o) {
    const p = Math.max(0, ...o.arL), q = Math.max(0, ...o.maL), kb = xs.length + (o.nocons ? 0 : 1), na = o.arL.length, nm = o.maL.length, P = kb + na + nm + 1, c = v => v.length ? 'c(' + v.join(', ') + ')' : 'numeric()', full = p === na && q === nm, r2 = v => String(+(+v).toPrecision(2)), slot = (L, m, at) => Array.from({ length: m }, (_, j) => L.includes(j + 1) ? 'th[' + (at + L.indexOf(j + 1) + 1) + ']' : '0');
    const fx = full ? '' : ', transform.pars = FALSE, fixed = ' + c([...Array.from({ length: p }, (_, j) => o.arL.includes(j + 1) ? 'NA' : '0'), ...Array.from({ length: q }, (_, j) => o.maL.includes(j + 1) ? 'NA' : '0'), ...Array(kb).fill('NA')]);
    const cf = [...(xs.length ? [(o.nocons ? p + q + 1 : p + q + 2) + ':' + (p + q + kb)] : []), ...(o.nocons ? [] : [p + q + 1]), ...o.arL, ...o.maL.map(l => p + l)], nms = [...xs, ...(o.nocons ? [] : ['_cons']), ...o.arL.map(l => 'ar.L' + l), ...o.maL.map(l => 'ma.L' + l), 'sigma'], W = [...Array(P - 1).keys()].filter(j => o.nocons || j !== kb - 1).map(j => j + 1);
    return this.crSer([y, ...xs], sp, true) + '\n' + ['N <- max(at); y <- rep(NA, N); y[at] <- d$' + this.cdRq(y) + (xs.length ? '; X <- matrix(NA, N, ' + xs.length + '); X[at, ] <- as.matrix(d[' + this.crNames2(xs) + '])' : ''),
      'm <- arima(y, order = c(' + p + ', 0, ' + q + ')' + (xs.length ? ', xreg = X' : '') + (o.nocons ? ', include.mean = FALSE' : '') + fx + (nm && o.th ? ', init = ' + c([...Array.from({ length: p }, (_, j) => o.arL.includes(j + 1) ? r2(o.th[kb + o.arL.indexOf(j + 1)]) : '0'), ...Array.from({ length: q }, (_, j) => o.maL.includes(j + 1) ? r2(o.th[kb + na + o.maL.indexOf(j + 1)] * 0.99) : '0'), ...(o.nocons ? [] : [r2(o.th[kb - 1])]), ...xs.map((_, j) => r2(o.th[j]))]) : '') + ', method = "ML", optim.control = list(reltol = 1e-15, maxit = 1000))', 'th <- setNames(c(coef(m)[' + c(cf) + '], sqrt(m$sigma2)), ' + this.crNames2(nms) + ')',
      '# the log likelihood of each period, for ' + (o.vo === 'opg' ? 'Stata\'s default standard errors (the outer product of the gradients; arima() has the inverse Hessian)' : 'the observed information'), 'f <- function(th) { phi <- ' + c(slot(o.arL, p, kb)) + '; tht <- ' + c(slot(o.maL, q, kb + na)) + '; g <- makeARIMA(phi, tht, numeric())$Pn[1, 1] * ARMAacf(phi, tht, N - 1)',
      '  U <- chol(toeplitz(as.numeric(g))[at, at]); z <- backsolve(U, y[at]' + (kb ? ' - ' + (xs.length ? 'X[at, , drop = FALSE] %*% th[1:' + xs.length + ']' : '') + (o.nocons ? '' : (xs.length ? ' - ' : '') + 'th[' + kb + ']') : '') + ', transpose = TRUE) / th[' + P + ']; drop(dnorm(z, log = TRUE)) - log(diag(U) * th[' + P + ']) }',
      ...(o.sing ? [] : ['for (i in 1:4) th <- th - solve(numDeriv::hessian(function(z) sum(f(z)), th), numDeriv::grad(function(z) sum(f(z)), th))   # to the exact maximum: optim() stops a little before it']),
      o.vo === 'opg' ? 'G <- sapply(seq_along(th), function(j) { h <- numeric(length(th)); h[j] <- 1e-5 * max(1, abs(th[j])); (f(th + h) - f(th - h)) / (2 * h[j]) }); V <- solve(crossprod(G))' : 'V <- solve(-numDeriv::hessian(function(z) sum(f(z)), th))', this.crTab('th', 'sqrt(diag(V))', o.lvl, 0, ''),
      ...(W.length ? ['j <- ' + c(W) + '; W <- sum(th[j] * solve(V[j, j], th[j])); c(n = nrow(d), ll = sum(f(th)), Wald = W, p = pchisq(W, ' + W.length + ', lower.tail = FALSE))'] : ['c(n = nrow(d), ll = sum(f(th)))'])].join('\n');
  }
  crVar(sp, Y, X, o) {
    const q = v => this.cdRq(v);
    return this.crSer([...Y, ...X], sp) + '\n' + ['m <- lm(cbind(' + Y.map(q).join(', ') + ') ~ ' + [...(o.nocons ? ['0'] : []), ...X.map(q)].join(' + ') + ', data = d); b <- coef(m); E <- residuals(m); n <- nrow(E); k <- nrow(b); K <- ncol(b); S <- crossprod(E) / n; Z <- solve(crossprod(model.matrix(m)))' + (o.dfk ? ' * n / (n - k)   # dfk: the small-sample divisor' : ''),
      'll <- -n / 2 * (K * (log(2 * pi) + 1) + log(det(S))); p <- k * K; c(n = n, ll = ll, FPE = det(S) * ((n + k) / (n - k))^K, `Det(Sigma)` = det(S), AIC = (-2 * ll + 2 * p) / n, HQIC = (-2 * ll + 2 * log(log(n)) * p) / n, SBIC = (-2 * ll + log(n) * p) / n)',
      'i <- ' + (o.nocons ? '1:k' : '2:k') + '; for (j in 1:K) { V <- S[j, j] * Z; s <- sqrt(diag(V)); a <- b[, j]; W <- sum(a[i] * solve(V[i, i], a[i]))' + (o.small ? ' / length(i)' : '') + '; y <- model.response(model.frame(m))[, j]; cat("\\n", colnames(b)[j], "\\n")',
      '  print(c(RMSE = sqrt(sum(E[, j]^2) / (n - k)), R2 = 1 - sum(E[, j]^2) / sum(' + (o.nocons ? 'y^2' : '(y - mean(y))^2') + '), ' + (o.small ? 'F = W, p = pf(W, length(i), n - k, lower.tail = FALSE)' : 'chi2 = W, p = pchisq(W, length(i), lower.tail = FALSE)') + '))',
      '  h <- ' + (o.small ? 'qt(' : 'qnorm(') + this.crNum(0.5 + o.lvl / 200) + (o.small ? ', n - k' : '') + ') * s; print(cbind(b = a, SE = s, ' + (o.small ? 't' : 'z') + ' = a / s, p = 2 * ' + (o.small ? 'pt(-abs(a / s), n - k)' : 'pnorm(-abs(a / s))') + ', lower = a - h, upper = a + h)) }'].join('\n');
  }
  // estimates b with standard errors s as Stata's table has them: the statistic, its p-value and the confidence limits
  crTab(b, s, lvl, df, ef) {
    const h = this.crNum(0.5 + lvl / 200), q = df > 0 ? 'qt(' + h + ', ' + this.crNum(df) + ')' : 'qnorm(' + h + ')', p = df > 0 ? '2 * pt(-abs(b / s), ' + this.crNum(df) + ')' : '2 * pnorm(-abs(b / s))';
    return 'b <- ' + b + '; s <- ' + s + '\n' + (ef ? 'cbind(' + ef + ' = exp(b), SE = exp(b) * s, z = b / s, p = ' + p + ', lower = exp(b - ' + q + ' * s), upper = exp(b + ' + q + ' * s))' : 'cbind(b, SE = s, ' + (df > 0 ? 't' : 'z') + ' = b / s, p = ' + p + ', lower = b - ' + q + ' * s, upper = b + ' + q + ' * s)');
  }
  crEf(t) { return { 'Odds ratio': 'OR', IRR: 'IRR', RRR: 'RRR', 'Haz. ratio': 'HR', 'Haz. Ratio': 'HR' }[t] || (t ? 'expb' : ''); }
  // the argument after name = in a call, its brackets balanced
  crArg(t, name) { const m = new RegExp('\\b' + name + '\\.? = ').exec(t); if (!m) return ''; let d = 0, q = '', i = m.index + m[0].length; const i0 = i; for (; i < t.length; i++) { const c = t[i]; if (q) { if (c === q) q = ''; continue; } if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') { if (!d) break; d--; } else if (c === ',' && !d) break; } return t.slice(i0, i).trim(); }
  // the end of a model's R code: what is printed. V holds the robust or clustered covariance matrix, for the commands that follow too
  crTail(e, rc) {
    const M = [...rc.matchAll(/(?:^|\n|; ?)m <- ([\w.:]+)\(/g)].pop(); if (!M) return rc; const cls = M[1].replace(/^\w+::/, ''), L = rc.split('\n'), D = []; while (L.length > 1 && /^(summary\(m\)|(lmtest::)?coeftest\(m\b.*\))\s*(#.*)?$/.test(L[L.length - 1])) D.unshift(L.pop()); if (!D.length || !/^(lm|glm|glm\.nb|polr)$/.test(cls)) return rc;
    const note = D.map(t => (t.match(/\s+(#[^"]*)$/) || [])[1]).filter(Boolean).join(' '), lvl = e.level || 95, lv = lvl === 95 ? '' : ', level = ' + this.crNum(lvl / 100), lm = cls === 'lm', rob = /^(robust|cluster|hc[23])$/.test(e.vce);
    let Vx = this.crArg(D[D.length - 1].replace(/\s+#[^"]*$/, ''), 'vcov'); if (!Vx && rob) { const hc = /HC([23])/i.exec(e.vcetype || ''); Vx = e.vce === 'cluster' ? 'sandwich::vcovCL(m, cluster = ~' + (e.clv || []).join(' + ') + (lm ? '' : ', type = "HC0"') + ')' : lm ? 'sandwich::vcovHC(m, type = "HC' + (hc ? hc[1] : 1) + '")' : 'sandwich::vcovCL(m, type = "HC0")'; if (cls === 'polr' && e.w) Vx += ' * (nrow(m$model) / nobs(m))^2   # nobs() of a weighted polr is the sum of the weights'; }
    // glm() stops at 1e-8 and keeps the weights of the step before, which shows in the sixth digit; polr's Hessian is numerical
    const mi = L.findIndex(t => /(^|; ?)m <- /.test(t)), tight = t => { const i = t.lastIndexOf(')'); return cls === 'glm' && !/epsilon/.test(t) ? t.slice(0, i) + ', epsilon = 1e-12, maxit = 100' + t.slice(i) : cls === 'glm.nb' && !/control/.test(t) ? t.slice(0, i) + ', control = glm.control(epsilon = 1e-12, maxit = 100)' + t.slice(i) : cls === 'polr' && !/reltol/.test(t) ? t.slice(0, i) + ', control = list(reltol = 1e-14, ndeps = rep(1e-5, ' + e.rank + '))' + t.slice(i) : t; }; L[mi] = tight(L[mi]);
    // the links that are not the family's own: Stata's standard errors take the observed information, R's the expected one
    const obs = cls === 'glm' && !/EIM|Semirobust/.test(e.vcetype || '') && !({ binomial: 'logit', poisson: 'log', gaussian: 'identity' }[e.family] === e.link || e.family === 'gamma' && e.link === 'power' && e.power === -1) || cls === 'glm' && e.vce === 'opg', oim = [];
    if (obs) { const K = e.cols.some(c => c.omit === 'o' || c.omit === 'empty' || c.empty) ? '[, !is.na(coef(m))]' : '', disc = /^(binomial|poisson|nbinomial)$/.test(e.family); oim.push('f <- family(m); x <- m$linear.predictors; X <- model.matrix(m)' + K + '; u <- function(x) { mu <- f$linkinv(x); m$prior.weights * (m$y - mu) * f$mu.eta(x) / f$variance(mu) }   # u: the score of each row');
      const H = 'V <- solve(crossprod(X, (u(x - 1e-4) - u(x + 1e-4)) / 2e-4 * X))'; if (e.vce === 'opg') oim.push('n <- nobs(m); V <- ' + (disc ? '' : 'summary(m)$dispersion^2 * ') + 'solve(crossprod(u(x) * X)) * (n - 1) / n   # the outer product of the scores'); else if (!rob) oim.push(H + (disc ? '' : ' * summary(m)$dispersion') + '   # Stata\'s standard errors take the observed information, summary(m) the expected one'); else oim.push(H + '; S <- ' + (e.vce === 'cluster' ? 'rowsum(u(x) * X, expand.model.frame(m, ~ ' + this.cdRq(e.clv[0]) + ')$' + this.cdRq(e.clv[0]) + ')' : 'u(x) * X') + '; n <- nrow(S); V <- n / (n - 1) * V %*% crossprod(S) %*% V   # with the observed information, as Stata');
      Vx = ' '; }
    if (cls === 'glm.nb') { const ya = 'X <- model.matrix(m); y <- m$y; k <- ncol(X); ofs <- m$linear.predictors - drop(X %*% coef(m))'; oim.push(ya, 'f <- function(b) sum(' + (e.w ? 'm$prior.weights * ' : '') + 'dnbinom(y, size = exp(-b[k + 1]), mu = exp(drop(X %*% b[1:k]) + ofs), log = TRUE)); b <- c(coef(m), lnalpha = -log(m$theta))', 'Va <- solve(-numDeriv::hessian(f, b))   # with ln(alpha) among the parameters, as Stata');
      if (rob) oim.push('mu <- exp(drop(X %*% b[1:k]) + ofs); a <- 1 / m$theta; g <- cbind((y - mu) / (1 + a * mu) * X, (digamma(1 / a) - digamma(y + 1 / a) + log(1 + a * mu)) / a + (y - mu) / (1 + a * mu))' + (e.w ? ' * m$prior.weights' : ''), 'S <- ' + (e.vce === 'cluster' ? 'rowsum(g, expand.model.frame(m, ~ ' + this.cdRq(e.clv[0]) + ')$' + this.cdRq(e.clv[0]) + ')' : 'g') + '; n <- nrow(S); Va <- n / (n - 1) * Va %*% crossprod(S) %*% Va'); oim.push('dimnames(Va) <- list(names(b), names(b)); V <- Va[1:k, 1:k]'); Vx = ' '; }
    const V = Vx ? 'V' : '', W = V || 'vcov(m)', out = [...L], cons = e.cols.some(c => c.parts && !c.parts.length && !c.omit), sl = e.cols.filter(c => c.parts && c.parts.length && !c.omit).length, na = e.cols.some(c => c.omit === 'o' || c.omit === 'empty' || c.empty), wa = V && rob && sl ? this.ceWaldAll(e) : null, all = 'names(' + (na ? 'na.omit(coef(m))' : 'coef(m)') + ')' + (cons ? '[-1]' : '') + (na ? ', singular.ok = TRUE' : ''), ef = this.crEf(e.eform || (e.cmd === 'logistic' ? 'Odds ratio' : ''));
    if (oim.length) out.push(...oim); else if (V) out.push('V <- ' + Vx);
    if (lm) { const n0 = Math.round(e.N), df = V && e.df_r > 0 && Math.abs(e.df_r - (n0 - e.rank)) > 1e-9 ? e.df_r : 0, dfo = df ? ', df = ' + this.crNum(df) : '';
      if (!V) { out.push('summary(m); confint(m' + lv + ')' + (note ? '   ' + note : '')); if (e.cmd === 'regress' && (cons || e.noc0) && sl) out.push('a <- anova(m); k <- nrow(a); a <- rbind(Model = colSums(a[-k, 1:2]), Residual = unlist(a[k, 1:2]), Total = colSums(a[, 1:2])); cbind(a, MS = a[, 2] / a[, 1])   # Stata\'s table of the sums of squares'); }
      else { out.push('lmtest::coeftest(m, vcov. = V' + dfo + '); lmtest::coefci(m, vcov. = V' + dfo + lv + ')' + (df && e.vce === 'cluster' ? '   # t with ' + df + ' degrees of freedom: the clusters less 1' : '')); out.push('c(R2 = summary(m)$r.squared, RMSE = sigma(m))' + (wa && wa.q === sl ? '; car::linearHypothesis(m, ' + all + ', vcov. = V' + (df ? ', error.df = ' + this.crNum(df) : '') + ')   # the F test of the model' : '')); } }
    else if (cls === 'polr') { out.push('summary(m)' + (note ? '   ' + note : ''), this.crTab('c(coef(m), m$zeta)', 'sqrt(diag(' + W + '))', lvl, 0, '')); if (ef) out.push('exp(coef(m))   # the odds ratios');
      const k = 'n <- ' + (e.w ? 'tapply(m$model[["(weights)"]], m$model[[1]], sum)' : 'table(m$model[[1]])') + '; ll0 <- sum(n * log(n / sum(n))); ll <- c(logLik(m)); '; out.push(k + (V ? 'c(ll = ll, pseudoR2 = 1 - ll / ll0)' : 'c(ll = ll, LR = 2 * (ll - ll0), p = pchisq(2 * (ll - ll0), ' + sl + ', lower.tail = FALSE), pseudoR2 = 1 - ll / ll0)')); if (wa && wa.q === sl) out.push('i <- names(coef(m)); w <- drop(coef(m) %*% solve(V[i, i], coef(m))); c(Wald = w, p = pchisq(w, ' + sl + ', lower.tail = FALSE))'); }
    else {
      const nb0 = cls === 'glm.nb'; if (nb0) { out.push(this.crTab('b', 'sqrt(diag(Va))', lvl, 0, '')); if (ef) out.push(this.crTab('coef(m)', 'sqrt(diag(V))', lvl, 0, ef)); out.push('c(alpha = 1 / m$theta, SE = sqrt(Va[k + 1, k + 1]) / m$theta)'); }
      else if (!V) out.push('summary(m)' + (ef ? '' : '; confint.default(m' + lv + ')') + (note ? '   ' + note : '')); else if (!ef) out.push('lmtest::coeftest(m, vcov. = V); lmtest::coefci(m, vcov. = V' + lv + ', df = Inf)'); if (ef && !nb0) out.push(this.crTab('coef(m)', 'sqrt(diag(' + W + '))', lvl, 0, ef));
      const nb = cls === 'glm.nb', dt = this.crArg(rc.slice(M.index), 'data') || 'df';
      if (e.cmd === 'glm') out.push('D <- deviance(m); P <- sum(residuals(m, "pearson")^2); c(ll = logLik(m), deviance = D, D / df.residual(m), Pearson = P, P / df.residual(m), AIC = (-2 * c(logLik(m)) + 2 * m$rank) / nobs(m), BIC = deviance(m) - df.residual(m) * log(nobs(m)))');
      else if (cons && !e.nocons && sl) { const t = nb ? 'd0 <- ' + dt + '[rownames(model.frame(m)), ]; m0 <- update(m, . ~ 1' + (/offset\(/.test(rc) ? ' + ' + rc.match(/offset\((?:log\([^()]*\)|[^()]*)\)/)[0] : '') + ', data = d0); mp <- glm(formula(m), family = poisson, data = d0); ll <- c(logLik(m)); LR <- 2 * (ll - c(logLik(m0)))' : 'LR <- m$null.deviance - m$deviance; ll <- ' + (e.family === 'binomial' ? '-m$deviance / 2' : 'c(logLik(m))');
        out.push(t + '; c(ll = ll, ' + (rob ? '' : 'LR = LR, p = pchisq(LR, ' + sl + ', lower.tail = FALSE), ') + 'pseudoR2 = LR / (LR - 2 * ll)' + (nb && !rob ? ', LRalpha = 2 * (ll - c(logLik(mp)))' : '') + ')'); }
      if (wa && wa.q === sl) out.push('car::linearHypothesis(m, ' + all + ', vcov. = V)   # the Wald test of the model');
      else if (!V && e.nocons && sl) out.push('car::linearHypothesis(m, ' + all + ', test = "Chisq")   # the Wald test of the model'); }
    return out.join('\n');
  }
  // the same for a model of the Regression page: it comes as  m <- lm(…)  and  summary(m); for the numbers beside the coefficients
  // the counts are taken from m, since the page writes the code before the model is fitted
  crPage(s, d) {
    if (d.vce && d.vce.type === 'svy' || !/\nsummary\(m\)/.test(s)) return s; const i = s.lastIndexOf('\nsummary(m)'), note = (s.slice(i).match(/\s+(#.*)$/) || [])[1] || '', L = s.slice(0, i).split('\n'), v = d.vce, lm = d.m === 'ols', po = d.m === 'ologit', lv = d.level && d.level !== 95 ? ', level = ' + this.crNum(d.level / 100) : '', ef = d.eform ? (d.m === 'poisson' ? 'IRR' : 'OR') : '';
    const mi = L.findIndex(t => /^m <- /.test(t)); L[mi] = L[mi].replace(/\)$/, lm ? ')' : po ? (Mo => Mo && Mo.cuts ? ', Hess = TRUE, control = list(reltol = 1e-14, ndeps = rep(1e-5, ' + (Mo.coefs.length + Mo.cuts.length) + ')))' : ', Hess = TRUE, control = list(reltol = 1e-14))')(this.crMo(d)) : ', epsilon = 1e-12, maxit = 100)'); if (po) L[mi] = L[mi].replace(', Hess = TRUE, control = list(reltol = 1e-12)', ''); L.splice(mi, 0, ...(v ? ['library(sandwich); library(lmtest)'] : po ? [] : ['library(lmtest)'])); const cl = v && v.type === 'cluster' ? this.cdRq(v.cl) : '', dfo = lm && cl ? ', df = G - 1' : '';
    if (v) { if (dfo) L.push('G <- length(unique(expand.model.frame(m, ~ ' + cl + ')$' + cl + '))   # the number of clusters'); L.push('V <- ' + (cl ? 'vcovCL(m, cluster = ~' + cl + (lm ? '' : ', type = "HC0"') + ')' : lm ? 'vcovHC(m, type = "' + (v.hc && !d.w ? v.hc.toUpperCase() : 'HC1') + '")' : 'vcovCL(m, type = "HC0")') + (po && d.w ? ' * (nrow(m$model) / nobs(m))^2   # nobs() of a weighted polr is the sum of the weights' : '')); }   // build .154: without the factor R's standard errors were too large by the mean weight
    const Mo = this.crMo(d), na = !!(Mo && (Mo.omitted || []).length), all = na ? 'names(na.omit(coef(m)))[-1], singular.ok = TRUE' : 'names(coef(m))[-1]', lvl = d.level || 95, W = v ? 'V' : 'vcov(m)', vc = v ? ', vcov. = V' : '';
    if (lm) { L.push('coeftest(m' + vc + dfo + ')', v ? 'coefci(m, vcov. = V' + dfo + lv + ')' : 'confint(m' + lv + ')', v ? 'c(R2 = summary(m)$r.squared, RMSE = sigma(m))' + (d.xs.length ? '; car::linearHypothesis(m, ' + all + ', vcov. = V' + (cl ? ', error.df = G - 1' : '') + ')   # the F test of the model' : '') : 'summary(m)$fstatistic; c(R2 = summary(m)$r.squared, adjR2 = summary(m)$adj.r.squared, RMSE = sigma(m))', ...(d.xs.length ? ['a <- anova(m); k <- nrow(a); a <- rbind(Model = colSums(a[-k, 1:2]), Residual = unlist(a[k, 1:2]), Total = colSums(a[, 1:2])); cbind(a, MS = a[, 2] / a[, 1])   # Stata\'s table of the sums of squares'] : [])); if (d.beta) L.push('mf <- model.frame(m); coef(m)[-1] * apply(model.matrix(m)[, -1, drop = FALSE], 2, sd) / sd(mf[[1]])   # beta'); }
    else if (po) { L.push('summary(m)' + (note ? '   ' + note : ''), this.crTab('c(coef(m), m$zeta)', 'sqrt(diag(' + W + '))', lvl, 0, '')); if (ef) L.push(this.crTab('coef(m)', 'sqrt(diag(' + W + '))[names(coef(m))]', lvl, 0, ef)); L.push('n <- ' + (d.w ? 'tapply(m$model[["(weights)"]], m$model[[1]], sum)' : 'table(m$model[[1]])') + '; ll0 <- sum(n * log(n / sum(n))); ll <- c(logLik(m)); c(ll = ll, LR = 2 * (ll - ll0), pseudoR2 = 1 - ll / ll0)'); }
    else { L.push('coeftest(m' + vc + ')', ef ? this.crTab('coef(m)', 'sqrt(diag(' + W + '))', lvl, 0, ef) : v ? 'coefci(m, vcov. = V' + lv + ', df = Inf)' : 'confint.default(m' + lv + ')', 'LR <- m$null.deviance - m$deviance; ll <- ' + (d.m === 'logistic' ? '-m$deviance / 2' : 'c(logLik(m))') + '; c(ll = ll, ' + (v ? '' : 'LR = LR, p = pchisq(LR, m$df.null - m$df.residual, lower.tail = FALSE), ') + 'pseudoR2 = LR / (LR - 2 * ll))'); if (v && d.xs.length) L.push('car::linearHypothesis(m, ' + all + ', vcov. = V)   # the Wald test of the model'); }
    return L.join('\n');
  }
  crMo(d) { try { return this.regModelFor(d) || null; } catch (er) { return null; } }
  // what R holds after the code of the last model: the class of m, V when the errors are robust, and the names of the coefficients
  crM(e) {
    if (!e || !e.cols) return null; const reg = e.src === 'reg', rc = reg ? '' : e.rcode || '';
    const cls = reg ? (e.svy ? (e.cmd === 'ologit' ? 'svyolr' : 'svyglm') : { regress: 'lm', logit: 'glm', logistic: 'glm', poisson: 'glm', ologit: 'polr' }[e.cmd]) : (([...rc.matchAll(/(?:^|\n|; ?)m <- ([\w.:]+)\(/g)].pop() || [])[1] || '').replace(/^\w+::/, ''); if (!cls) return null;
    const V = reg ? (/^(robust|cluster|hc[23])$/.test(e.vce) ? 'V' : '') : /(^|\n|; )V <- /.test(rc) ? 'V' : ''; if (!e.cols.some(c => c.rn)) { const T = this.crTerms(e.cols, !!e.nocons); e.cols.forEach((c, j) => { if (T.names[j]) c.rn = T.names[j]; }); }
    const fam = e.family === 'binomial' ? e.link : '', L = e.ylev || [], lab = k => String(L[k]), names = e.cols.map(c => c.omit === 'b' ? '' : c.cut !== undefined ? lab(c.cut) + '|' + lab(c.cut + 1) : c.parts ? (c.parts.length ? c.rn || '' : cls === 'survreg' || cls === 'plm' && /model = "within"/.test(rc) ? '' : '(Intercept)') : '');
    return { cls, V, names, fam, b: /^(g?lmer|glmer\.nb)$/.test(cls) ? 'lme4::fixef(m)' : cls === 'polr' || cls === 'svyolr' ? 'c(coef(m), m$zeta)' : 'coef(m)', vm: V || (/^(g?lmer|glmer\.nb)$/.test(cls) ? 'as.matrix(vcov(m))' : 'vcov(m)'), df: e.df_r > 0 ? e.df_r : 0 };
  }
  // a combination of coefficients in R's names; bt: in backticks, as marginaleffects reads them. '' when one of them is not in R's model
  crCon(M, e, g, bt) {
    const L = []; for (let j = 0; j < g.length; j++) { if (!g[j] || e.cols[j].omit) continue; const n = M.names[j]; if (!n) return ''; const a = Math.abs(g[j]), t = (a === 1 ? '' : this.crNum(a) + '*') + (bt ? '`' + n + '`' : n); L.push(L.length ? (g[j] < 0 ? '- ' : '+ ') + t : (g[j] < 0 ? '-' + (a === 1 ? '1*' : '') : '') + t); } return L.join(' ');
  }
  // estimates store and restore: the model, and its robust covariance matrix beside it
  crStore(e, name, back) { const M = this.crM(e); return !M ? '# in R: ' + (back ? 'use the model kept as ' + name : name + ' <- m, with the model kept as m') : back ? 'm <- ' + name + (M.V ? '; V <- ' + name + '_V' : '') : name + ' <- m' + (M.V ? '; ' + name + '_V <- V' : '') + '   # keep the fitted model'; }
  // the model shown again, with other options: what is printed, not the fit
  crAgain(e, OL) {
    if (!e.rc0) return e.rcode; const lv = OL.find(o => /^(level|l)$/.test(o.k)), ef = OL.some(o => /^(eform|irr|or)$/.test(o.k)) ? (e.family === 'binomial' && e.link === 'logit' ? 'Odds ratio' : e.link === 'log' ? 'IRR' : 'expb') : OL.some(o => o.k === 'coef') ? '' : e.eform;
    const t = this.crTail(Object.assign({}, e, { level: lv ? Number(lv.v) : e.level, eform: ef, cmd: e.cmd === 'logistic' && !ef ? 'logit' : e.cmd }), e.rc0).split('\n'), i = t.findIndex(l => /(^|; ?)m <- /.test(l)); return t.slice(i + 1).join('\n') || 'summary(m)';
  }
  // quietly and capture: of the R code of the commands that printed nothing, the statements that change the data, keep a model or load
  // a package; the ones that only print are left out
  crQuiet(L, notes) {
    const out = []; (notes || []).forEach(n => { if (n.r) out.push(n.r); }); const tmp = /^(a|k|b|s|t|d|D|P|LR|ll|ll0|W|i|j|h|w|x|n|r|z|f|u|e|o|ok|t0|R|N|G|X|Z|S|J|K|O|E|se|th|m0|mp|d0|tb|mf)$/;
    for (const d of L) { let t = ''; try { t = this.cmdText(d, 'r') || ''; } catch (er) { t = ''; } if (!t || /^#[^\n]*$/.test(t)) continue;
      const st = this.crSplit(t), last = st.reduce((q, x, j) => /^(m|V) <- /.test(x) || /^names\(m\$/.test(x) ? j : q, -1), keep = []; let later = '';
      for (let j = st.length - 1; j >= 0; j--) { const x = st[j], as = /^`?([\w.]+)`?((?:\$|\[)[^\n]*?)? <- /.exec(x), own = as && !as[2] && tmp.test(as[1]) && !(j <= last && /^(m|V)$/.test(as[1]));
        if (/^(library|options|set\.seed|rm\(|for \()/.test(x) && !/^for \([\s\S]*(print|cat)\(/.test(x) || (as ? !own || new RegExp('(^|[^\\w.$])' + as[1].replace(/\./g, '\\.') + '([^\\w.(]|$)').test(later) : /^(names|levels|attr|dimnames|colnames)\([^\n]*\) ?(\[[^\n]*\] ?)?<- /.test(x))) { keep.unshift(x); later += '\n' + x; } }
      out.push(...keep); }
    return out.join('\n');
  }
  // the lags a typed command names (list L.y, summarize D.y …), made as columns first when its R code uses them
  crLags(t, st) {
    if (!t || !this.ctSplit || !/\b[LFDS]\d*(?:[LFDS]\d*)*\.\w/i.test(String(st || '')) || !/^(?!\s*#)/.test(t)) return t; let x = String(t); const got = new Set(), NM = new Set((this._raw && this._raw.names) || []);
    x = x.replace(/\b((?:[LFDS]\d*)+)([._])([A-Za-z]\w*)\b/g, (m, op, dot, v) => { if (!NM.has(v) || NM.has(m) || !this.ctOps(op)) return m; const nm = op + '.' + v; if (x.includes('df$' + nm + ' <- ')) return m; got.add(nm); return nm; });
    if (!got.size) return t; let pre = ''; try { pre = this.crTs([...got]); } catch (er) { return t; } return pre + x;
  }
  // names that R reads only in backticks: a leading underscore (_t, _merge) or one of R's own words (function, for) used as a column
  crNames(t) {
    const rw = /^(if|else|repeat|while|function|for|in|next|break|TRUE|FALSE|NULL|Inf|NaN|NA)$/, own = new Set(((this._raw && this._raw.names) || []).filter(n => rw.test(n))); if (!own.size && !/(^|[^\w.`])_\w/.test(t)) return t;
    return String(t).replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`[^`\n]*`|#[^\n]*)|([A-Za-z_.][\w.]*)(\s*\()?/g, (m, q, w, par, at, all) => q !== undefined ? m : w[0] === '_' ? (w === '_n' ? 'seq_len(nrow(df))' : w === '_N' ? 'nrow(df)' : '`' + w + '`') + (par || '') : own.has(w) && !par && !(w === 'in' && /for \(\w+ $/.test(all.slice(0, at))) && !(/^(TRUE|FALSE|NA|NULL|else|next|break|Inf|NaN)$/.test(w) && !/[$~]\s*$/.test(all.slice(0, at))) ? '`' + w + '`' : m);
  }
  // the statements of R code (brackets and quotes balanced), comments dropped
  crSplit(t) {
    const out = []; let d = 0, q = '', cur = ''; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { cur += c; if (c === '\\') { cur += t[++i] || ''; continue; } if (c === q) q = ''; continue; }
      if (c === '"' || c === "'" || c === '`') { q = c; cur += c; continue; } if (c === '#') { while (i < t.length && t[i] !== '\n') i++; i--; continue; } if (/[([{]/.test(c)) d++; if (/[)\]}]/.test(c)) d--;
      if (!d && (c === ';' || c === '\n') && !(c === '\n' && /(<-|[-+*\/,~&|]|%>%|\|>)\s*$/.test(cur))) { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; } cur += c; }
    if (cur.trim()) out.push(cur.trim()); return out;
  }
  // test and testparm: the Wald test with car; the constraints Stata drops are left out
  crTest(e, cons, on) {
    const M = this.crM(e), C = cons.filter((c, k) => on[k]); if (!C.length) return '# nothing to test: the coefficients were omitted from the model'; if (!M) return '';
    const t = C.map(c => this.crCon(M, e, c.g)); if (t.includes('')) return ''; const q = C.length, L = t.map((x, k) => this.crStr(x + ' = ' + this.crNum(C[k].r))), one = !C.some(c => c.r) && C.every(c => c.g.filter((v, j) => v && !e.cols[j].omit).length === 1 && c.g.some(v => v === 1));
    const F = 'c(' + L.join(', ') + ')', sing = e.cols.some(c => c.omit === 'o' || c.omit === 'empty' || c.empty) && /^(lm|glm)$/.test(M.cls) ? ', singular.ok = TRUE' : '';
    if (e.svy) { const d = this.crNum(e.df_r); return 'W <- car::linearHypothesis(m, ' + F + ', test = "Chisq")$Chisq[2]; d <- ' + d + '   # d: the design\'s degrees of freedom\nF <- W * (d - ' + (q - 1) + ') / (d * ' + q + '); c(F = F, df1 = ' + q + ', df2 = d - ' + (q - 1) + ', p = pf(F, ' + q + ', d - ' + (q - 1) + ', lower.tail = FALSE))'; }
    if (/^(survreg|multinom|zeroinfl|hurdle|pglm|maxLik|rq|gls|lme|geeglm|polr)$/.test(M.cls) || M.cls === 'plm' && !M.V && M.df) { const nm = C.map(c => M.names[c.g.findIndex((v, j) => v && !e.cols[j].omit)]);
      const st = M.df ? 'c(F = W / ' + q + ', p = pf(W / ' + q + ', ' + q + ', ' + this.crNum(M.df) + ', lower.tail = FALSE))' : 'c(chi2 = W, p = pchisq(W, ' + q + ', lower.tail = FALSE))';
      if (one) return 'i <- c(' + nm.map(x => this.crStr(x)).join(', ') + '); b <- ' + M.b + '; W <- drop(b[i] %*% solve(' + M.vm + '[i, i], b[i])); ' + st;
      const js = [...new Set(C.flatMap(c => c.g.map((v, j) => v && !e.cols[j].omit ? j : -1).filter(j => j >= 0)))]; return 'i <- c(' + js.map(j => this.crStr(M.names[j])).join(', ') + '); R <- rbind(' + C.map(c => 'c(' + js.map(j => this.crNum(c.g[j])).join(', ') + ')').join(', ') + ')\nd <- drop(R %*% (' + M.b + ')[i])' + (C.some(c => c.r) ? ' - c(' + C.map(c => this.crNum(c.r)).join(', ') + ')' : '') + '; W <- drop(d %*% solve(R %*% ' + M.vm + '[i, i] %*% t(R), d)); ' + st; }
    return 'car::linearHypothesis(m, ' + F + (M.V ? ', vcov. = V' : '') + (M.df ? (M.cls === 'lm' ? '' : ', test = "F"') + (M.V || M.cls !== 'lm' ? ', error.df = ' + this.crNum(M.df) : '') : ', test = "Chisq"') + sing + ')';
  }
  // lincom: the combination, its standard error, test and limits
  crLincom(e, L, lvl, ef) {
    const M = this.crM(e), t = M ? this.crCon(M, e, L.g, true) : ''; if (!t) return ''; const lv = lvl === 95 ? '' : ', conf_level = ' + this.crNum(lvl / 100), df = M.df ? ', df = ' + this.crNum(M.df) : '';
    if (/^(zeroinfl|hurdle|pglm|maxLik|multinom|survreg|gls)$/.test(M.cls)) { const js = [...L.g].map((v, j) => v && !e.cols[j].omit ? j : -1).filter(j => j >= 0); return 'i <- c(' + js.map(j => this.crStr(M.names[j])).join(', ') + '); k <- c(' + js.map(j => this.crNum(L.g[j])).join(', ') + ')\n' + this.crTab('sum(k * (' + M.b + ')[i])' + (L.k ? ' + ' + this.crNum(L.k) : ''), 'sqrt(drop(k %*% ' + M.vm + '[i, i] %*% k))', lvl, M.df, ef); }
    const h = 'marginaleffects::hypotheses(m, ' + this.crStr(t + (L.k ? ' + ' + this.crNum(L.k) : '') + ' = 0') + (M.V ? ', vcov = V' : '') + df + lv + ')';
    return ef ? 'h <- ' + h + '\nwith(h, c(' + ef + ' = exp(estimate), SE = exp(estimate) * std.error, z = statistic, p = p.value, lower = exp(conf.low), upper = exp(conf.high)))' : 'print(' + h + ', digits = 7)';
  }
  // margins: averages of predictions and slopes over the rows of the model, with marginaleffects. A factor of the list and the values of
  // at() take each value in turn, for all the rows; over() takes the rows of each group
  crMargins(e, o) {
    const M = this.crM(e); if (!M) return ''; const q = v => this.cdRq(v), num = x => typeof x === 'number' ? this.crNum(x) : this.crLit(x), ord = /^(polr|multinom|svyolr)$/.test(M.cls), ix = /^(lm|glm|glm\.nb|svyglm)$/.test(M.cls), how = o.atSets.some(a => Object.keys(a.how).length), resv = [...o.mvars.keys(), e.depvar].some(v => /^(group|term|contrast|estimate|rowid|type|by)$/.test(v));
    const df = o.df ? ', df = ' + this.crNum(o.df) : '', cl = o.lvl === 95 ? '' : ', conf_level = ' + this.crNum(o.lvl / 100), wt = e.w && e.wname ? ', wts = ' + JSON.stringify(e.wname) : '', st = o.preds[0].stat, ty = st === 'xb' && !/^(lm|plm|lmer|rq)$/.test(M.cls) ? ', type = "link"' : '', tl = (M.V ? ', vcov = V' : '') + ty + wt + df + cl;
    if (o.preds.some(p => p.stat === 'cm' || p.stat === 'ir') || !/^(lm|glm|glm\.nb|polr|multinom|svyglm|svyolr|plm|g?lmer|glmer\.nb|rq|geeglm)$/.test(M.cls)) return '';
    // the rows
    let base = '', pre = ''; { const own = o.ifR ? o.ifR : '', all = '(' + (/^svy/.test(M.cls) ? 'm$model' : M.cls === 'plm' ? 'm$model' : 'model.frame(m)') + ')'; base = M.cls === 'plm' ? this.crRowsOf(e) : 'df[rownames(' + (/^svy/.test(M.cls) ? 'm$model' : 'model.frame(m)') + '), ]'; if (!base) return ''; if (own) base = 'subset(' + base + ', ' + own + ')'; void all; }
    const sets = o.atSets, over = o.overCells.filter(c => c.c), lists = o.mterms;
    const setT = (s, rows, extra) => { const L = [...Object.entries(s.over).map(([v, x]) => q(v) + ' = ' + num(x)), ...Object.entries(s.how).filter(([v]) => o.mvars.get(v) === 'c').map(([v, h]) => q(v) + ' = ' + (h === 'mean' ? (wt ? 'weighted.mean(' + q(v) + ', ' + q(e.wname) + ')' : 'mean(' + q(v) + ')') : h === 'median' ? 'median(' + q(v) + ')' : h === 'min' || h === 'max' ? h + '(' + q(v) + ')' : 'quantile(' + q(v) + ', ' + this.crNum(+h.slice(1) / 100) + ', type = 2)')), ...(extra || [])]; return L.length ? 'transform(' + rows + ', ' + L.join(', ') + ')' : rows; };
    const facHow = sets.some(s => Object.entries(s.how).some(([v]) => o.mvars.get(v) !== 'c')), bal = sets.some(s => Object.values(s.how).includes('asbalanced')), linear = st === 'xb' || M.cls === 'lm' || M.cls === 'plm' || M.cls === 'lmer'; if (bal) return '';
    const rowsV = 'd', head = 'd <- ' + base + '   # the rows of the model' + (o.ifR ? ' that margins uses' : ''), cr = o.dvars.length;
    const fn = nd => cr ? (() => { const c = o.dvars.filter(v => o.mvars.get(v) === 'c'), f = o.dvars.filter(v => o.mvars.get(v) !== 'c'); return [...(c.length ? ['marginaleffects::avg_slopes(m, variables = c(' + c.map(v => JSON.stringify(v)).join(', ') + '), newdata = ' + nd + tl + ')'] : []), ...(f.length ? ['marginaleffects::avg_comparisons(m, variables = list(' + f.map(v => q(v) + ' = "reference"').join(', ') + '), newdata = ' + nd + tl.replace(/type = "link"/, 'type = "link"') + ')'] : [])]; })() : ['marginaleffects::avg_predictions(m, newdata = ' + nd + tl + ')'];
    // a mean of the 0/1 columns of a factor (atmeans) has no single row of data: the prediction at the means of the columns, by hand
    if (facHow && !linear || resv) { if (!ix || cr || lists.length > 1 || o.preds.length > 1) return ''; return this.crMgHand(e, M, o, head, setT, facHow); }
    const cellsOf = t => t.cells.map(c => t.vars.map((v, k) => q(v) + ' = ' + num(c[k])));
    // one table where it can be: the levels of factors and the values of at() in one call
    const plain = !ord && M.cls !== 'plm' && !cr && !over.length && sets.every(s => !Object.keys(s.how).length), at0 = Object.keys(sets[0].over), vals = v => [...new Set(sets.map(s => s.over[v]))], grid = sets.every(s => Object.keys(s.over).join() === at0.join()) && at0.reduce((n, v) => n * vals(v).length, 1) === sets.length;
    if (plain && grid && lists.length <= 1 && (lists.length || at0.length) && !(lists.length && lists[0].vars.some(v => at0.includes(v)))) { const t = lists[0], L = [...at0.map(v => q(v) + ' = c(' + vals(v).map(num).join(', ') + ')'), ...(t ? t.vars.map((v, k) => q(v) + ' = c(' + [...new Set(t.cells.map(c => c[k]))].map(num).join(', ') + ')') : [])];
      if (!t || t.vars.reduce((n, v, k) => n * new Set(t.cells.map(c => c[k])).size, 1) === t.cells.length) return (o.ifR || wt ? head + '\n' : '') + 'print(marginaleffects::avg_predictions(m, variables = list(' + L.join(', ') + ')' + (o.ifR || wt ? ', newdata = d' : '') + tl + '), digits = 7)'; }
    if (!lists.length && !over.length && sets.length === 1 && !at0.length && !Object.keys(sets[0].how).length) return (o.ifR || wt ? head + '\n' : '') + fn(o.ifR || wt ? 'd' : 'NULL').map(t => 'print(' + t.replace(/, newdata = NULL/, '') + ', digits = 7)').join('\n');
    // one call for each cell, in Stata's order: the values of at(), the groups of over(), the levels
    const calls = [], T = lists.length ? lists : [null]; for (const t of T) for (const s of sets) for (const oc of over.length ? over : [null]) for (const c of t ? cellsOf(t) : [null]) { const rows = oc ? 'subset(d, ' + o.overVars.map((v, k) => q(v) + ' == ' + num(oc.c[k])).join(' & ') + ')' : rowsV; calls.push({ lab: [...Object.entries(s.over).map(([v, x]) => v + ' = ' + x), ...(oc ? o.overVars.map((v, k) => v + ' ' + oc.c[k]) : []), ...(c || [])].join(', '), f: fn(setT(s, rows, c)) }); }
    if (calls.length > 60) return '# in R: marginaleffects::avg_predictions(m, newdata = transform(d, …)) for each of the ' + calls.length + ' cells'; void pre;
    return head + '\n' + (calls.length === 1 ? calls[0].f.map(t => 'print(' + t + ', digits = 7)').join('\n') : 'options(marginaleffects_print_digits = 7)\n' + calls.map(c => c.f.join('; ') + (c.lab ? '   # ' + c.lab : '')).join('\n'));
  }
  // the same margins by hand: the mean prediction and its delta-method standard error
  crMgHand(e, M, o, head, setT, atm) {
    const q = v => this.cdRq(v), num = x => typeof x === 'number' ? this.crNum(x) : this.crLit(x), st = o.preds[0].stat, id = st === 'xb' || M.cls === 'lm', inv = id ? 'x' : 'm$family$linkinv(x)', der = id ? '1 + 0 * x' : 'm$family$mu.eta(x)', w = e.w && e.wname ? 'd$' + q(e.wname) : '';
    const crit = o.df ? 'qt(' + this.crNum(0.5 + o.lvl / 200) + ', ' + this.crNum(o.df) + ')' : 'qnorm(' + this.crNum(0.5 + o.lvl / 200) + ')', pv = o.df ? '2 * pt(-abs(p / s), ' + this.crNum(o.df) + ')' : '2 * pnorm(-abs(p / s))';
    const f = 'mg <- function(d) {\n  X <- model.matrix(delete.response(terms(m)), d, xlev = m$xlevels); b <- coef(m); k <- !is.na(b); X <- X[, k, drop = FALSE]' + (atm ? '\n  X <- rbind(' + (w ? 'apply(X, 2, weighted.mean, ' + w + ')' : 'colMeans(X)') + ')   # the means of the columns' : '') + '\n  x <- drop(X %*% b[k]); p <- ' + (w && !atm ? 'weighted.mean(' + inv + ', ' + w + ')' : 'mean(' + inv + ')') + '; g <- ' + (w && !atm ? 'colSums(' + w + ' * (' + der + ') * X) / sum(' + w + ')' : 'colMeans((' + der + ') * X)') + '; s <- sqrt(drop(g %*% ' + (M.V || 'vcov(m)[names(b)[k], names(b)[k]]') + ' %*% g))\n  c(margin = p, SE = s, ' + (o.df ? 't' : 'z') + ' = p / s, p = ' + pv + ', lower = p - ' + crit + ' * s, upper = p + ' + crit + ' * s)\n}';
    const calls = [], over = o.overCells.filter(c => c.c), t = o.mterms[0]; for (const s of o.atSets) for (const oc of over.length ? over : [null]) for (const c of t ? t.cells : [null]) calls.push('mg(' + setT(s, oc ? 'subset(d, ' + o.overVars.map((v, k) => q(v) + ' == ' + num(oc.c[k])).join(' & ') + ')' : 'd', c ? t.vars.map((v, k) => q(v) + ' = ' + num(c[k])) : []) + ')');
    return calls.length > 60 ? '' : head + '\n' + f + '\n' + (calls.length === 1 ? calls[0] : 'rbind(' + calls.join(',\n  ') + ')');
  }
  // the rows of the last model as R code: the complete rows of its variables ('' when that is not what they are)
  crRowsOf(e) { const L0 = this._ceSampE; this._ceSampE = e; try { return this.xdSampleR(); } catch (er) { return ''; } finally { this._ceSampE = L0; } }
  // ---------- describing data: summarize, mean, tabstat, correlate and the tables, with the numbers Stata prints ----------
  // the weighted parts: w is the weight column; n counts rows with analytic weights and sums them with frequency weights
  crW(wv, wt) { return wv ? { w: 'df$' + this.cdRq(wv), n: wt === 'fw' ? 'sum(w)' : 'length(x)' } : null; }
  crCols(vs) { return 'df[c(' + vs.map(v => JSON.stringify(v)).join(', ') + ')]'; }
  crSummarize(vars, T, wv, wt) {
    const num = vars.filter(v => this.cdNum(v) || /^[LFDS]\d*\w*\./.test(v)), txt = vars.filter(v => !num.includes(v)), W = this.crW(wv, wt), note = txt.length ? '\n# text, so without statistics: ' + txt.join(', ') : '';
    if (!num.length) return 'summary(' + this.crCols(vars) + ')';
    if (T && T.detail) return num.map(v => this.crDetail('df$' + this.cdRq(v), W)).join('\n') + note;
    if (!W) return 't(sapply(' + this.crCols(num) + ', function(x) { x <- as.numeric(x[!is.na(x)]); c(n = length(x), mean = mean(x), sd = sd(x), min = min(x), max = max(x)) }))' + note;
    return 't(sapply(' + this.crCols(num) + ', function(x) { w <- ' + W.w + '; i <- !is.na(x) & !is.na(w) & w > 0; x <- as.numeric(x[i]); w <- w[i]; n <- ' + W.n + '; m <- sum(w * x) / sum(w)\n  c(n = n, weight = sum(w), mean = m, sd = sqrt(sum(w * (x - m)^2) / sum(w) * n / (n - 1)), min = min(x), max = max(x)) }))' + note;
  }
  crDetail(x, W) {
    const p = 'c(.01, .05, .1, .25, .5, .75, .9, .95, .99)';
    return W ? 'x <- as.numeric(' + x + '); w <- ' + W.w + '; i <- which(!is.na(x) & !is.na(w) & w > 0); i <- i[order(x[i])]; x <- x[i]; w <- w[i]; n <- ' + W.n + '; m <- sum(w * x) / sum(w)\nsapply(' + p + ', function(p) { C <- cumsum(w); P <- p * sum(w); j <- which(C > P * (1 + 1e-12))[1]; if (j > 1 && abs(C[j - 1] - P) < 1e-9 * P) (x[j - 1] + x[j]) / 2 else x[j] })   # percentiles 1 5 10 25 50 75 90 95 99\nrbind(smallest = head(x, 4), largest = tail(x, 4))\nh <- function(k) sum(w * (x - m)^k) / sum(w); v <- h(2) * n / (n - 1); c(n = n, weight = sum(w), mean = m, sd = sqrt(v), variance = v, skewness = h(3) / h(2)^1.5, kurtosis = h(4) / h(2)^2)'
      : 'x <- sort(as.numeric(' + x + ')); n <- length(x); m <- mean(x)\nquantile(x, ' + p + ', type = 2)\nrbind(smallest = head(x, 4), largest = tail(x, 4))\nc(n = n, mean = m, sd = sd(x), variance = var(x), skewness = mean((x - m)^3) / mean((x - m)^2)^1.5, kurtosis = mean((x - m)^4) / mean((x - m)^2)^2)';
  }
  crMeans(vars, ov, wv, wt, lvl, tot) {
    const cs = [...new Set([...vars, ...ov, ...(wv ? [wv] : [])])], pw = wv && wt === 'pw', fw = wv && wt === 'fw', w = wv ? 'd$' + this.cdRq(wv) : 'rep(1, nrow(d))';
    const se = tot ? (fw ? 'z <- y * i; s <- sqrt(n / (n - 1) * sum(w * (z - sum(w * z) / n)^2))' : 's <- sqrt(n * var(w * y * i))') : pw ? 's <- sqrt(n / (n - 1) * sum((w * i * (y - m))^2)) / sum(w * i)' : 's <- sqrt(sum(w * i * (y - m)^2) / (' + (fw ? 'sum(w * i)' : 'sum(i)') + ' - 1) / sum(w * i))';
    return ['d <- na.omit(' + this.crCols(cs) + '); w <- ' + w + '; n <- ' + (fw ? 'sum(w)' : 'nrow(d)') + '; g <- ' + (ov.length ? 'interaction(d[c(' + ov.map(v => JSON.stringify(v)).join(', ') + ')], drop = TRUE, lex.order = TRUE)' : 'factor(rep("all", nrow(d)))') + '; n',
      'for (v in c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')) { cat(v, "\\n"); print(t(sapply(levels(g), function(k) { y <- as.numeric(d[[v]]); i <- g == k; m <- ' + (tot ? 'sum(w * y * i)' : 'sum(w * y * i) / sum(w * i)') + '; ' + se, '  h <- qt(' + this.crNum(0.5 + lvl / 200) + ', n - 1) * s; c(' + (tot ? 'total' : 'mean') + ' = m, SE = s, lower = m - h, upper = m + h) }))) }'].join('\n');
  }
  crTabstat(vars, O, wv, wt) {
    const st = { mean: 'mean = m', sd: 'sd = sqrt(v)', n: 'N = n', count: 'N = n', sum: 'sum = sum(w * x)', min: 'min = min(x)', max: 'max = max(x)', range: 'range = max(x) - min(x)', var: 'variance = v', variance: 'variance = v', cv: 'cv = sqrt(v) / m', semean: 'se = sqrt(v / n)', median: 'p50 = q(.5)', iqr: 'iqr = q(.75) - q(.25)', skewness: 'skewness = h(3) / h(2)^1.5', kurtosis: 'kurtosis = h(4) / h(2)^2' };
    const want = String(O.statistics || O.stats || 'mean').toLowerCase().split(/[\s,]+/).filter(Boolean).flatMap(x => x === 'q' ? ['p25', 'p50', 'p75'] : [x]).map(x => st[x] || /^p\d+$/.test(x) ? x : Object.keys(st).find(k => k.startsWith(x)) || 'mean'), L = want.map(x => st[x] || x + ' = q(' + Number(x.slice(1)) / 100 + ')'), by = O.by ? this.cxVarFind(String(O.by).trim()) : '', need = r => L.some(l => r.test(l));
    const body = ['i <- !is.na(x) & !is.na(w); x <- as.numeric(x[i]); w <- w[i]; n <- ' + (wt === 'fw' ? 'sum(w)' : 'length(x)'), ...(need(/\bm\b|\bv\b|h\(/) ? ['m <- sum(w * x) / sum(w)'] : []), ...(need(/h\(/) || need(/\bv\b/) ? ['h <- function(k) sum(w * (x - m)^k) / sum(w)'] : []), ...(need(/\bv\b/) ? ['v <- h(2) * n / (n - 1)'] : [])].join('; '), qf = need(/q\(/) ? (wv ? '\n  q <- function(p) { o <- order(x); C <- cumsum(w[o]); P <- p * sum(w); j <- which(C > P * (1 + 1e-12))[1]; if (j > 1 && abs(C[j - 1] - P) < 1e-9 * P) (x[o][j - 1] + x[o][j]) / 2 else x[o][j] }' : '\n  q <- function(p) quantile(x, p, type = 2, names = FALSE)') : '';
    const cs = 'c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')', src = O.casewise || by ? 'd <- ' + (by && !O.missing ? 'df[!is.na(df$' + this.cdRq(by) + '), ]' : 'df') + (O.casewise ? '; d <- d[complete.cases(d[' + cs + ']), ]' : '') + '\n' : '', D = src ? 'd' : 'df', wd = z => wv ? z + '$' + this.cdRq(wv) : 'rep(1, nrow(' + z + '))';
    return 's <- function(x, w) { ' + body + qf + '\n  c(' + L.join(', ') + ') }\n' + src + (by ? 'by(d, ' + (O.missing ? 'addNA(factor(d$' + this.cdRq(by) + '))' : 'd$' + this.cdRq(by)) + ', function(z) print(sapply(z[' + cs + '], s, ' + wd('z') + '))) -> r\n' : '') + (by && O.nototal ? '' : 'sapply(' + D + '[' + cs + '], s, ' + wd(D) + ')' + (by ? '   # total' : ''));
  }
  crCorrelate(vars, T, wv, wt, pair) {
    const W = !!wv, dd = pair && !(T.listwise || T.casewise) && !W ? 'd <- ' + this.crCols(vars) : 'd <- na.omit(' + this.crCols([...vars, ...(W ? [wv] : [])]) + ')';
    if (W) return dd + '; w <- d[[' + JSON.stringify(wv) + ']]; X <- as.matrix(d[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]); n <- ' + (wt === 'fw' ? 'sum(w)' : 'nrow(d)') + '; V <- cov.wt(X, w, method = "ML")$cov * n / (n - 1); n\n' + (T.covariance ? 'V' : 'cov2cor(V)') + (pair && T.sig ? '\nr <- cov2cor(V); 2 * pt(-abs(r) * sqrt((n - 2) / (1 - r^2)), n - 2)' : '');
    if (!pair) return dd + '; nrow(d)\n' + (T.means ? 't(sapply(d, function(x) c(mean = mean(x), sd = sd(x), min = min(x), max = max(x))))\n' : '') + (T.covariance ? 'cov(d)' : 'cor(d)');
    const m = vars.length * (vars.length - 1) / 2, sg = T.sig || T.star || T.print || T.bonferroni || T.sidak;
    return dd + '; r <- cor(d, use = "pairwise.complete.obs"); r' + (T.obs || sg ? '\nn <- crossprod(!is.na(d))' + (T.obs ? '; n   # the rows of each pair' : '') : '') + (sg ? '\np <- 2 * pt(-abs(r) * sqrt((n - 2) / (1 - r^2)), n - 2)' + (T.bonferroni ? '; p <- pmin(p * ' + m + ', 1)   # Bonferroni' : T.sidak ? '; p <- 1 - (1 - p)^' + m + '   # Sidak' : '') + '\nround(p, 4)' : '');
  }
  crTab1(v, T, wv, wt) {
    const x = 'df$' + this.cdRq(v), na = T.missing ? ', useNA = "ifany"' : '', w = 'df$' + this.cdRq(wv || '');
    return (wv ? 'n <- tapply(' + w + ', ' + (T.missing ? 'addNA(factor(' + x + '), ifany = TRUE)' : x) + ', sum, na.rm = TRUE)' + (wt === 'aw' ? '; n <- n * sum(!is.na(' + w + ')' + (T.missing ? '' : ' & !is.na(' + x + ')') + ') / sum(n)   # analytic weights: rescaled to the number of rows' : '') : 'n <- table(' + x + na + ')') + (T.sort ? '; n <- sort(n, decreasing = TRUE)' : '') + '\nn <- c(n); cbind(Freq = n, Percent = 100 * n / sum(n), Cum = 100 * cumsum(n) / sum(n)); sum(n)';
  }
  crTab2(a, b, T, wv, wt) {
    const q = v => 'df$' + this.cdRq(v), na = T.missing ? ', useNA = "ifany"' : '', L = ['n <- ' + (wv ? 'unclass(xtabs(' + this.cdRq(wv) + ' ~ ' + this.cdRq(a) + ' + ' + this.cdRq(b) + ', data = df' + (T.missing ? ', addNA = TRUE' : '') + '))' + (wt === 'aw' ? '; n <- n * sum(complete.cases(' + this.crCols([a, b, wv]) + ')) / sum(n)' : '') : 'table(' + q(a) + ', ' + q(b) + na + ')') + '; N <- sum(n)'], z = [];
    if (!T.nofreq) L.push('m <- addmargins(n); m'); else if (T.row || T.column || T.cell) L.push('m <- addmargins(n)'); if (T.row) L.push('100 * m / m[, ncol(m)]   # row percentages'); if (T.column) L.push('100 * sweep(m, 2, m[nrow(m), ], "/")   # column percentages'); if (T.cell) L.push('100 * m / N   # cell percentages');
    if (T.chi2 || T.lrchi2 || T.v || T.all || T.expected || T.cchi2 || T.clrchi2) L.push('e <- outer(rowSums(n), colSums(n)) / N; k <- (nrow(n) - 1) * (ncol(n) - 1)' + (T.expected ? '; e' : '') + (T.cchi2 ? '; (n - e)^2 / e' : ''));
    if (T.chi2 || T.all) L.push('X <- sum((n - e)^2 / e); c(chi2 = X, df = k, p = pchisq(X, k, lower.tail = FALSE))'); if (T.lrchi2 || T.all) L.push('X <- 2 * sum(n * log(n / e), na.rm = TRUE); c(LRchi2 = X, df = k, p = pchisq(X, k, lower.tail = FALSE))');
    if (T.v || T.all) L.push('X <- sum((n - e)^2 / e); if (all(dim(n) == 2)) (n[1, 1] * n[2, 2] - n[1, 2] * n[2, 1]) / sqrt(prod(rowSums(n), colSums(n))) else sqrt(X / (N * (min(dim(n)) - 1)))   # Cramér\'s V');
    if (T.gamma || T.taub || T.all) L.push('r <- row(n); s <- col(n); C <- D <- n * 0; for (i in seq_len(nrow(n))) for (j in seq_len(ncol(n))) { C[i, j] <- sum(n[(r < i & s < j) | (r > i & s > j)]); D[i, j] <- sum(n[(r < i & s > j) | (r > i & s < j)]) }; P <- sum(n * C); Q <- sum(n * D)');
    if (T.gamma || T.all) L.push('c(gamma = (P - Q) / (P + Q), ASE = 4 * sqrt(sum(n * (Q * C - P * D)^2)) / (P + Q)^2)'); if (T.taub || T.all) L.push('a <- N^2 - sum(rowSums(n)^2); b <- N^2 - sum(colSums(n)^2); w <- sqrt(a * b); t <- (P - Q) / w; v <- outer(rowSums(n) * b, colSums(n) * a, "+"); c(taub = t, ASE = sqrt(sum(n * (2 * w * (C - D) + t * v)^2) - N^3 * t^2 * (a + b)^2) / w^2)');
    if (T.exact) L.push('p <- fisher.test(n)$p.value; c(exact = p' + ', one_sided = if (all(dim(n) == 2)) min(fisher.test(n, alternative = "less")$p.value, fisher.test(n, alternative = "greater")$p.value))'); return L.join('\n');
  }
  crTabSum(y, vs, wv, wt) {
    const f = wv ? 's <- function(z) { x <- z$' + this.cdRq(y) + '; w <- z$' + this.cdRq(wv) + '; n <- ' + (wt === 'fw' ? 'sum(w)' : 'length(x)') + '; m <- sum(w * x) / sum(w); c(mean = m, sd = sqrt(sum(w * (x - m)^2) / sum(w) * n / (n - 1)), n = ' + (wt === 'fw' ? 'n' : 'sum(w)') + ', obs = length(x)) }' : 's <- function(z) c(mean = mean(z$' + this.cdRq(y) + '), sd = sd(z$' + this.cdRq(y) + '), n = nrow(z))', g = vs.map(v => 'd$' + this.cdRq(v));
    return 'd <- na.omit(' + this.crCols([y, ...vs, ...(wv ? [wv] : [])]) + '); ' + f + '\nt(sapply(split(d, ' + (g.length > 1 ? 'interaction(' + g.join(', ') + ', drop = TRUE, lex.order = TRUE)' : g[0]) + '), s))' + (g.length > 1 ? '\n' + g.map(x => 't(sapply(split(d, ' + x + '), s))').join('; ') + '   # the totals' : '') + '\ns(d)';
  }
  // GM26 console R code end
