  // GM26 console panel data begin
  // build .155: describing a panel — xtsum, xttab, xttrans, xtdescribe ([XT]) — and the two estimators for time-series
  // cross-section data: xtpcse, linear regression with panel-corrected standard errors (Beck and Katz 1995; [XT] xtpcse), and
  // xtgls, feasible generalized least squares ([XT] xtgls). Called from ceRun (src/console-post.js). The layouts are those of
  // the worked examples in the Stata 19 manual.
  xdRun(s, w0) {
    if (!this._raw) return false;
    if (w0 === 'xtsum') return this.xdSum(s);
    if (w0 === 'xttab') return this.xdTab(s);
    if (w0 === 'xttrans') return this.xdTrans(s);
    if (w0.length > 4 && 'xtdescribe'.startsWith(w0)) return this.xdDescribe(s);
    if (w0 === 'xtpcse') return this.xdPcse(s);
    if (w0 === 'xtgls') return this.xdGls(s);
    if (/^mat(r(ix?)?)?$/.test(w0)) return this.xdMatList(s);
    return false;
  }

  // ---------- what the four commands share ----------
  // the line in its parts, its rows (if, in, keep and drop, the Subgroup bar) and the panel: { sp, rows, id, t }. i(var) and t(var),
  // which older versions of Stata had, name the panel and the time variable for this command only
  xdHead(s, cmd, needT, ok) {
    const sp = this.xdSpec(s); if (sp.wv) throw new Error('weights not allowed\n(' + cmd + ' has no weights)');
    const bad = sp.OL.find(o => !/^[it]$/.test(o.k) && !ok.some(f => f.test(o.k))); if (bad) throw new Error('option ' + bad.k + (bad.v === true ? '' : '()') + ' not allowed');
    const own = k => { const o = sp.OL.find(q => q.k === k); if (!o) return ''; if (o.v === true) throw new Error('option ' + k + '() needs a variable'); const v = this.cxVarFind(o.v); if (!v) throw new Error('variable ' + o.v + ' not found'); return v; };
    const i1 = own('i'), t1 = own('t'), P = i1 ? { id: i1, t: t1 || (this.ctXt() || {}).t || '' } : this.xtPanel(false), id = P.id, t = t1 || P.t;
    if (needT && !t) throw new Error('time variable not set, use xtset panelvar timevar ...');
    let e = null; if (/e\(\s*sample/i.test(sp.ifs)) { try { e = this.ceE(() => {}); } catch (er) { e = null; } }
    const mk = this.ceIfMask(sp.ifs, e), N = this._raw.n, ia = this.ceFac(id).a, ta = needT ? this.xdTimeA(t) : null, rows = [];
    for (let i = 0; i < N; i++) if (mk[i] && (!sp.inm || sp.inm.mk[i]) && this.ceOk(ia[i]) && (!ta || Number.isFinite(ta[i]))) rows.push(i);
    if (!rows.length) throw new Error('no observations');
    return { sp, rows, id, t };
  }
  // the parts of a line; a comma right after the command (xtpcse, level(90)) is no part of its name
  xdSpec(s) { return this.ceSpecOf(s.replace(/^(\w+)\s*,/, '$1 ,')); }
  // the time variable as numbers, a .dta file's dates too (ctDateNum, src/console-ts.js)
  xdTimeA(t) { return this.ctDateNum(t) || this.ceNumA(t); }
  // the time step of xtset (delta) and the date format of the time variable
  xdTime(t) { const q = this.ctXt ? this.ctXt() : null; return { d: q && q.t === t && q.d > 0 ? q.d : 1, fmt: this.ctFmtOf ? this.ctFmtOf(t) : '' }; }
  // the R lines on the rows of the if and in: d is the data the command used; names: columns with time-series operators (L.x, D.x),
  // made first as columns of their own
  xdR(sp, rc, names) {
    let pre = '', cond = '', base = 'df'; const P = names && names.length ? this.xtPanel(false) : null, q = v => this.cdRq(v), ops = (names || []).map(v => ({ v, o: this.ctSplit(v) })).filter(x => x.o);
    if (ops.length && P.t) { const one = o => { const m = o.op.match(/^([LFDS])(\d*)$/), k = m && Number(m[2] || 1), l = n => 'lag(P$' + q(o.v) + ', ' + n + ', shift = "time")'; return !m || m[1] === 'D' && k > 1 ? '' : m[1] === 'L' ? l(k) : m[1] === 'F' ? l(-k) : 'P$' + q(o.v) + ' - ' + l(k); };
      pre = 'library(plm); df <- df[order(df$' + q(P.id) + ', df$' + q(P.t) + '), ]; P <- pdata.frame(df, index = c("' + P.id + '", "' + P.t + '"))\n' + ops.map(x => { const r = one(x.o); return r ? 'df$' + q(x.v) + ' <- as.numeric(' + r + ')' : '# make the column ' + x.v + ' first'; }).join('\n') + '\n'; }
    if (sp.ifs) { if (/^\s*e\(\s*sample\s*\)\s*(==\s*1\s*)?$/i.test(sp.ifs)) { base = this.xdSampleR(); if (!base) { base = 'df[rownames(model.matrix(m)), ]'; pre += '# m: the model before, whose rows these are\n'; } } else { try { const c = this.stataConds(sp.ifs); if (!c.err) cond = c.conds.map(z => this.condExpr(z, 'r')).join(' & '); } catch (er) { cond = ''; } if (!cond) pre += '# only the rows of  if ' + sp.ifs + '\n'; } }
    if (sp.inm) { const m = sp.inm.text.match(/(\d+)\s*(?:\/\s*(\d+))?/), a = sp.inm.text.match(/^\s+in\s+\d+(\s*\/\s*\d+)?\s*$/); if (a) base = 'df[' + m[1] + ':' + (m[2] || m[1]) + ', ]'; else pre += '# only the rows ' + sp.inm.text.trim() + '\n'; }
    return cond || base !== 'df' ? pre + 'd <- ' + (cond ? 'subset(' + base + ', ' + cond + ')' : base) + '\n' + rc.replace(/\bdf(?=[$[])/g, 'd').replace(/data = df\b/g, 'data = d') : pre + rc;
  }
  // build .155: the rows of the last model in R: the complete rows of its variables, when that is what they are ('' when not)
  xdSampleR() {
    const e = this.ceLastSample('e(sample)'), V = e ? [...new Set([e.depvar, ...e.cols.flatMap(c => (c.dparts || c.parts || []).map(p => p.v)), ...(e.clv || []), ...(e.xt ? [e.xt.id] : e.xl ? [e.xl.id] : [])])] : []; if (!V.length || V.some(v => !this._raw.names.includes(v))) return '';
    const A = V.map(v => this.ceFac(v).a), ok = (a, i) => this.ceOk(a[i]) && !(typeof a[i] === 'number' && !Number.isFinite(a[i])); for (let i = 0; i < e.sample.length; i++) if (A.every(a => ok(a, i)) !== !!e.sample[i]) return ''; return 'df[complete.cases(df[, c(' + V.map(v => JSON.stringify(v)).join(', ') + ')]), ]';
  }
  // %10.0g, which keeps one digit more than %9.0g where it fits
  xdG10(x) { return !Number.isFinite(x) ? '.' : this.cqG0(x, 10); }

  // build .155: i.x, a#b (and L.x where one variable of the data is wanted) in a command that takes the variables as they are
  xdNoFv(toks, cmd, what) { const t = toks.find(q => /#|^(?:i|c|o|i?b)[\w()]*\.|^\d+\./i.test(q) && !/^(?:[LFDS]\d*)+\.\w+$/i.test(q) || /time/.test(what) && /^(?:[LFDS]\d*)+\./i.test(q)); if (t) throw new Error(what + ' operators not allowed\n(' + cmd + ' takes the variable as it is:  ' + cmd + ' ' + t.replace(/^[^.#]*\./, '').split('#')[0] + ')'); }

  // ---------- xtsum [varlist] [if] [in] ----------
  // the overall standard deviation, that of the panels' means (between), and that of x_it − mean_i + mean (within)
  xdSum(s) {
    const { sp, rows, id } = this.xdHead(s, 'xtsum', false, []), raw = this._raw, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), text = v => { const c = raw.cols[raw.names.indexOf(v)]; return !!c && c.k !== 'n' && !this.ctDateNum(v); };
    this.xdNoFv(sp.toks, 'xtsum', 'factor-variable'); let vars = []; for (const tk of sp.toks) { if (this.ctRef && /^(?:[LFDS]\d*)+\.[A-Za-z_]\w*$/i.test(tk)) { vars.push(this.ctRef(tk)); continue; } const L = this.cxVarlist(tk); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); vars.push(...L.vars); }
    if (!sp.toks.length) vars = raw.names.slice(); if (!vars.length) throw new Error('no variables defined');   // build .156: text variables too, with N = 0
    const { G: m, gi } = this.xtGroups(id, rows), out = ['', 'Variable         |      Mean   Std. dev.       Min        Max |    Observations', '-----------------+--------------------------------------------+----------------']; let r = {};
    vars.forEach((v, q) => {
      const a = text(v) ? null : this.ceNumA(v), n = new Float64Array(m), sx = new Float64Array(m), lo = new Float64Array(m).fill(Infinity), hi = new Float64Array(m).fill(-Infinity), cs = new Float64Array(m); let N = 0, tot = 0, ct = 0;
      // build .156: compensated sums (what each addition loses is kept), so the means are right to the last digit
      const lost = (s0, x, s1) => Math.abs(s0) >= Math.abs(x) ? s0 - s1 + x : x - s1 + s0;
      if (a) rows.forEach((i, k) => { const x = a[i], g = gi[k]; if (!Number.isFinite(x)) return; n[g]++; N++; let z = sx[g] + x; cs[g] += lost(sx[g], x, z); sx[g] = z; z = tot + x; ct += lost(tot, x, z); tot = z; if (x < lo[g]) lo[g] = x; if (x > hi[g]) hi[g] = x; });
      const mean = (tot + ct) / N, mu = []; for (let g = 0; g < m; g++) if (n[g]) { sx[g] = lo[g] === hi[g] ? lo[g] : (sx[g] + cs[g]) / n[g]; mu.push(sx[g]); }   // a panel that does not vary has its own value as its mean, to the last digit
      const np = mu.length, mb = mu.reduce((t, x) => t + x, 0) / np; let so = 0, sw = 0, wl = Infinity, wh = -Infinity, mn = Infinity, mx = -Infinity;
      if (a) rows.forEach((i, k) => { const x = a[i]; if (!Number.isFinite(x)) return; const d = x - sx[gi[k]], w = d + mean; so += (x - mean) * (x - mean); sw += d * d; if (w < wl) wl = w; if (w > wh) wh = w; if (x < mn) mn = x; if (x > mx) mx = x; });
      let sb = 0, bl = Infinity, bh = -Infinity; for (const x of mu) { sb += (x - mb) * (x - mb); if (x < bl) bl = x; if (x > bh) bh = x; }
      const Ts = [...n].filter(x => x > 0), bal = Ts.every(x => x === Ts[0]), Tb = N / np, sd = x => N > 1 ? Math.sqrt(x / (N - 1)) : NaN, sdb = np > 1 ? Math.sqrt(sb / (np - 1)) : NaN, c4 = (p, x) => (p === null ? ' '.repeat(10) : R(G(p), 10)) + x.map(y => R(G(y), 11)).join('');
      const z = N ? { max_w: wh, min_w: wl, sd_w: sd(sw), max_b: bh, min_b: bl, sd_b: sdb, max: mx, min: mn, sd: sd(so), mean, Tbar: Tb, n: np, N } : { n: 0, N: 0 }; r = z;
      if (q) out.push(' '.repeat(17) + '|' + ' '.repeat(44) + '|');
      out.push(this.abbr(v, 8).padEnd(9) + 'overall |' + c4(N ? mean : NaN, [z.sd, z.min, z.max]) + ' |     N = ' + R(N, 7), ' '.repeat(9) + 'between |' + c4(null, [z.sd_b, z.min_b, z.max_b]) + ' |     n = ' + R(np, 7), ' '.repeat(9) + 'within  |' + c4(null, [z.sd_w, z.min_w, z.max_w]) + ' | ' + (N && !bal ? 'T-bar' : '    T') + ' = ' + R(N ? this.cqG0(Tb, 8) : '.', 7));
    });
    const v = vars[vars.length - 1], q1 = x => 'df$' + this.cdRq(x);
    return this.tqDone(s, out.join('\n'), r, '', this.xdR(sp, '# for ' + v + ':\nx <- ' + q1(v) + '; g <- ' + q1(id) + '; k <- !is.na(x) & !is.na(g); x <- x[k]; g <- g[k]\nm <- tapply(x, g, mean); w <- x - m[as.character(g)] + mean(x)\nc(overall = sd(x), between = sd(m), within = sd(w), N = length(x), n = length(m), T.bar = length(x)/length(m))', [v]));
  }

  // ---------- xttab varname [if] ----------
  // the rows, the panels that ever have each value, and the average share of their rows that has it
  xdTab(s) {
    const { sp, rows, id } = this.xdHead(s, 'xttab', false, []), R = (x, n) => String(x).padStart(n); if (sp.toks.length !== 1) throw new Error(sp.toks.length ? 'too many variables specified\n(xttab takes one variable)' : 'varlist required\n(xttab takes one variable, e.g.  xttab party)');
    this.xdNoFv(sp.toks, 'xttab', 'factor-variable and time-series'); const v = this.cxVarFind(sp.toks[0]); if (!v) throw new Error('variable ' + sp.toks[0] + ' not found');
    const mk = new Uint8Array(this._raw.n); rows.forEach(i => { mk[i] = 1; }); const C = this.tqCat(v, mk, {}), use = rows.filter(i => C.code[i] >= 0), K = C.lv.length; if (!use.length) throw new Error('no observations'); if (K > 12000) throw new Error('too many values');
    const { G: m, gi, T } = this.xtGroups(id, use), f = new Float64Array(K), np = new Float64Array(K), wi = new Float64Array(K), own = new Map(); use.forEach((i, q) => { const k = C.code[i], h = gi[q] * K + k; f[k]++; own.set(h, (own.get(h) || 0) + 1); });
    own.forEach((c, h) => { const k = h % K, g = (h - k) / K; np[k]++; wi[k] += c / T[g]; });
    const N = use.length, tp = np.reduce((a, b) => a + b, 0), p2 = x => (100 * x).toFixed(2), row = (l, a, b, c, d) => R(l, 9) + ' |' + R(a, 8) + R(p2(b), 10) + R(c, 10) + R(p2(d[0]), 10) + R(p2(d[1]), 15), sep = '----------+-----------------------------------------------------';
    const out = ['', ' '.repeat(18) + 'Overall             Between            Within', R(this.abbr(v, 8), 9) + ' |    Freq.  Percent      Freq.  Percent        Percent', sep, ...C.lv.map((l, k) => row(l.t.slice(0, 8), f[k], f[k] / N, np[k], [np[k] / m, wi[k] / np[k]])), sep, row('Total', N, 1, tp, [tp / m, m / tp]), ('(n = ' + m + ')').padStart(40)];
    return this.tqDone(s, out.join('\n'), { n_panels: m, results: { rows: K + 1, cols: 6 } }, '', this.xdR(sp, 'tab <- table(df$' + this.cdRq(id) + ', df$' + this.cdRq(v) + '); tab <- tab[rowSums(tab) > 0, ]; sh <- prop.table(tab, 1)\ncbind(overall = colSums(tab), percent = 100 * colSums(tab)/sum(tab), between = colSums(tab > 0), percent = 100 * colSums(tab > 0)/nrow(tab), within = 100 * colSums(sh)/colSums(tab > 0))'));
  }

  // ---------- xttrans varname [if] [, freq] ----------
  // from each row of a panel to its next one in the order of time, whatever the time between them; a missing value ends the pair.
  // build .156: the table shows the codes of a labelled variable (xttab shows its labels)
  xdTrans(s) {
    const { sp, rows, id, t } = this.xdHead(s, 'xttrans', true, [/^f(r(eq?)?)?$/]); if (sp.toks.length !== 1) throw new Error(sp.toks.length ? 'too many variables specified\n(xttrans takes one variable)' : 'varlist required\n(xttrans takes one variable, e.g.  xttrans party)');
    this.xdNoFv(sp.toks, 'xttrans', 'factor-variable and time-series'); const v = this.cxVarFind(sp.toks[0]); if (!v) throw new Error('variable ' + sp.toks[0] + ' not found'); const freq = sp.OL.some(o => /^f/.test(o.k));
    const mk = new Uint8Array(this._raw.n); rows.forEach(i => { mk[i] = 1; }); const C = this.tqCat(v, mk, { nolabel: true }), { gi } = this.xtGroups(id, rows), ta = this.xdTimeA(t), ord = rows.map((_, q) => q).sort((a, b) => gi[a] - gi[b] || ta[rows[a]] - ta[rows[b]] || a - b), K = C.lv.length;
    const F = Array.from({ length: K }, () => new Float64Array(K)); let N = 0; for (let q = 1; q < ord.length; q++) { if (gi[ord[q]] !== gi[ord[q - 1]]) continue; const a = C.code[rows[ord[q - 1]]], b = C.code[rows[ord[q]]]; if (a >= 0 && b >= 0) { F[a][b]++; N++; } }
    if (!N) throw new Error('no observations\n(no panel has two rows in a row with ' + v + ')');
    const yi = C.lv.map((_, k) => k).filter(k => F[k].some(x => x > 0)), xi = C.lv.map((_, k) => k).filter(k => F.some(f => f[k] > 0)); if (yi.length > 1200 || xi.length > 80) throw new Error('too many values\n(' + v + ' has ' + K + ' values; group them first with recode)');
    const rt = yi.map(a => F[a].reduce((x, y) => x + y, 0)), ct = xi.map(b => F.reduce((x, f) => x + f[b], 0)), pc = (a, b) => (100 * a / b).toFixed(2), n = x => this.fmtN(x), S = [];
    if (freq) S.push(['frequency', (p, q) => n(F[yi[p]][xi[q]]), p => n(rt[p]), q => n(ct[q]), () => n(N)]);
    S.push(['row percentage', (p, q) => pc(F[yi[p]][xi[q]], rt[p]), () => '100.00', q => pc(ct[q], N), () => '100.00']);
    const out = this.tqGrid(v, v, yi.map(k => C.lv[k].t), xi.map(k => C.lv[k].t), S, freq, 0, false), x = 'o$' + this.cdRq(v);
    return this.tqDone(s, ['', ...out].map(l => l.replace(/\s+$/, '')).join('\n'), { n_trans: N, n_rows: yi.length, n_cols: xi.length }, '', this.xdR(sp, 'o <- df[order(df$' + this.cdRq(id) + ', df$' + this.cdRq(t) + '), ]\nnxt <- ave(as.numeric(factor(' + x + ')), o$' + this.cdRq(id) + ', FUN = function(z) c(z[-1], NA))\ntab <- table(' + x + ', nxt); ' + (freq ? 'print(tab); ' : '') + '100 * prop.table(tab, 1)   # nxt numbers the values in order'));
  }

  // ---------- xtdescribe [if] [in] [, patterns(#) width(#)] ----------
  xdDescribe(s) {
    const { sp, rows, id, t } = this.xdHead(s, 'xtdescribe', true, [/^p(a(t(t(e(r(ns?)?)?)?)?)?)?$/, /^w(i(d(th?)?)?)?$/]), R = (x, n) => String(x).padStart(n); if (sp.toks.length) throw new Error('varlist not allowed\n(xtdescribe describes the panels of the data as xtset; type it with if, in and options only)');
    const num = (k, d, z) => { const o = sp.OL.find(q => q.k[0] === k); if (!o) return d; const x = Number(o.v); if (o.v === true || !Number.isInteger(x) || x < z) throw new Error('option ' + o.k + '() takes a whole number of ' + z + ' or more'); return x; }, pmax = num('p', 9, 0), wmax = num('w', 100, 1);   // build .156: patterns(0) stops after the distribution
    const { d, fmt } = this.xdTime(t), { G: n, gi, T, code } = this.xtGroups(id, rows), ta = this.xdTimeA(t); let lo = Infinity, hi = -Infinity; for (const i of rows) { if (ta[i] < lo) lo = ta[i]; if (ta[i] > hi) hi = ta[i]; }
    const tv = [...new Set(rows.map(i => ta[i]))].sort((a, b) => a - b), span = Math.floor((hi - lo) / d + 1e-9) + 1; if (span > 1e7) throw new Error('the time variable spans ' + this.fmtN(span) + ' periods of delta ' + this.cqNum(d) + '\n(give the time step when you declare the panel, for example  xtset ' + id + ' ' + t + ', delta(1 hour))');
    // build .157: Stata's rule for the periods of a column, from six runs: the span less 1 over the width less 1, cut to a whole number (25 years
    // stay 25 columns with width(14), are 13 with width(10) and 5 with width(5); 32 hours are 16 with width(16))
    const per = wmax > 1 ? Math.max(1, Math.floor((span - 1) / (wmax - 1))) : span, W = Math.ceil(span / per), cnt = Array.from({ length: n }, () => new Map()), seen = new Set(); let dup = false;
    rows.forEach((i, q) => { const p = Math.floor((ta[i] - lo) / d + 1e-9), c = Math.floor(p / per), k = gi[q] * (span + 1) + p; if (seen.has(k)) dup = true; else seen.add(k); cnt[gi[q]].set(c, (cnt[gi[q]].get(c) || 0) + 1); });
    const digit = c => c < 10 ? String(c) : c < 36 ? String.fromCharCode(55 + c) : '*', pats = new Map(), any = new Array(W).fill('.'); let big = false;
    for (const c of cnt) { const p = new Array(W).fill('.'); c.forEach((x, k) => { p[k] = digit(x); any[k] = 'X'; if (x > 9) big = true; }); const key = p.join(''); pats.set(key, (pats.get(key) || 0) + 1); }
    const L = [...pats.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), show = pmax >= 1000 ? L : L.slice(0, pmax), list = (a, f) => f(a[0]) + ', ' + (a.length > 1 ? f(a[1]) : '.') + ', ..., ' + f(a[a.length - 1]);   // build .156: always the first, the second and the last value
    // the values of the panel and of the time variable, broken at a blank where n and T begin
    const G = x => typeof x === 'number' ? this.stataG(x) : String(x), two = (v, a, f, k, z) => { const ls = this.ctWrap(list(a, f).replace(/(\S) (\S+:)/g, '$1\u00a0$2'), 48, 0).split('\n').map(l => l.replace(/\u00a0/g, ' ')); return ls.map((l, q) => q ? ' '.repeat(11) + l : (R(this.abbr(v, 8), 8) + ':  ' + l).padEnd(61) + k + ' = ' + R(z, 10)); };
    const St = this.tqStat(Float64Array.from(T), T.map((_, k) => k), null), g = x => this.cqG0(x, 7), wp = per > 1 ? Math.max(Math.floor(span / per) + 3, 10) : Math.max(W, 7) + 2, line = ' ---------------------------+' + '-'.repeat(wp), F = (c, p, q) => R(c, 9) + R(p.toFixed(2), 10) + (q === null ? ' '.repeat(8) : R(q.toFixed(2), 8));
    const out = ['', ...two(id, code, G, 'n', n), ...two(t, tv, x => fmt ? this.ctFmtTime(x, fmt) : this.stataG(x), 'T', St.max), ' '.repeat(11) + 'Delta(' + t + ') = ' + this.ctUnit(fmt, d), ' '.repeat(11) + 'Span(' + t + ')  = ' + span + (span === 1 ? ' period' : ' periods'), ' '.repeat(11) + '(' + id + '*' + t + (dup ? ' does not uniquely identify observations)' : ' uniquely identifies each observation)'), '',
      'Distribution of T_i:   min      5%     25%       50%       75%     95%     max', R(g(St.min), 26) + R(g(St.pct(5)), 8) + R(g(St.pct(25)), 8) + R(g(St.pct(50)), 10) + R(g(St.pct(75)), 10) + R(g(St.pct(95)), 8) + R(g(St.max), 8), ''];
    if (pmax) out.push('     Freq.  Percent    Cum. |  Pattern' + (per > 1 ? '*' : ''), line); let cum = 0; if (pmax) for (const [p, c] of show) { cum += c; out.push(F(c, 100 * c / n, 100 * cum / n) + ' |  ' + p); } if (pmax && show.length < L.length) out.push(F(n - cum, 100 * (n - cum) / n, 100) + ' | (other patterns)');
    if (pmax) out.push(line, F(n, 100, null) + ' |  ' + any.join('')); if (pmax && per > 1) out.push(' ' + '-'.repeat(28 + wp), ' *Each column represents ' + per + ' periods.' + (big ? '  (A is 10 observations, B is 11, and so on)' : ''));
    const r = { N: n, sum_w: n, mean: St.mean, Var: St.v, sd: St.sd, skewness: St.skew, kurtosis: St.kurt, sum: St.sum, min: St.min, max: St.max }; for (const p of [1, 5, 10, 25, 50, 75, 90, 95, 99]) r['p' + p] = St.pct(p);   // build .156: r() is that of summarize, detail of the T_i
    const q1 = x => 'df$' + this.cdRq(x); return this.tqDone(s, out.join('\n'), r, '', this.xdR(sp, 'tab <- table(' + q1(id) + ', factor(' + q1(t) + ', levels = seq(min(' + q1(t) + ', na.rm = TRUE), max(' + q1(t) + ', na.rm = TRUE), by = ' + this.cqNum(d) + ')))\nquantile(rowSums(tab), c(0, .05, .25, .5, .75, .95, 1), type = 2)\nsort(table(apply(tab, 1, function(z) paste(ifelse(z > 0, z, "."), collapse = ""))), decreasing = TRUE)   # the patterns'));
  }

  // ---------- xtpcse and xtgls: the rows, the autocorrelation, the transformation ----------
  // the sample in the order of panel and time: { D, N, k, m, id, t, d, y, X, g (panel of each row), tt (time), Ti, at (first row of each
  // panel), bal (every panel has the same periods), eqT (the same number), gaps }
  // build .156: with aweights (okW) also wn, the weight of each row over the mean weight of all the rows of the data, as Stata takes them
  xdSample(sp, cmd, needT, okW) {
    if (!sp.toks.length) throw new Error('varlist required\n(for example  ' + cmd + ' y x1 x2)'); if (sp.wv && !okW) throw new Error('weights are not available with ' + cmd + ' here. The model was not run (its results would differ from Stata\'s).');
    const { id, t } = this.xtPanel(needT); this.ceNoText(sp.toks[0]); this.ceFvCheck(sp.toks.slice(1), sp.ifs);
    const nocons = this.ceOptGet(sp.OL, 'noconstant', 6) !== undefined, ia = this.ceFac(id).a, ta = t && needT ? this.xdTimeA(t) : null, D = this.ceDesign(sp, { cons: !nocons, extra: [ia, ...(needT ? [ta] : [])] }), N = D.y.length, k = D.est.length, { d } = this.xdTime(t);
    if (!k) throw new Error('no coefficients to estimate\n(' + cmd + ' needs a predictor or the constant)'); if (N <= k) throw new Error('insufficient observations');
    const { G: m, gi, T: Ti, code } = this.xtGroups(id, D.rows), ord = D.rows.map((_, q) => q).sort((a, b) => gi[a] - gi[b] || (ta ? ta[D.rows[a]] - ta[D.rows[b]] : 0) || a - b);
    const y = Float64Array.from(ord, q => D.y[q]), X = ord.map(q => D.X[q]), g = ord.map(q => gi[q]), tt = ta ? Float64Array.from(ord, q => ta[D.rows[q]]) : null, at = []; g.forEach((v, q) => { if (!q || v !== g[q - 1]) at.push(q); }); at.push(N); let gaps = 0;
    if (needT) for (let q = 1; q < N; q++) if (g[q] === g[q - 1]) { if (tt[q] === tt[q - 1]) throw new Error('repeated time values within panel\n(type  xtset ' + id + ' ' + t + '  again: it says how to make one row per panel and period)'); if (tt[q] - tt[q - 1] > d * 1.0000001) gaps++; }
    const eqT = Ti.every(v => v === Ti[0]); let bal = eqT; if (needT) for (let j = 1; j < m && bal; j++) for (let q = 0; q < Ti[0]; q++) if (tt[at[j] + q] !== tt[q]) { bal = false; break; }
    let wn = null, wo = null, wsum = NaN; if (sp.wv) { wo = Float64Array.from(ord, q => D.w[q]); wo.forEach((v, q) => { if (v !== wo[at[g[q]]]) throw new Error('weight must be constant within ' + id); });
      const all = this.xdAll(id, t).map(i => this.ceNumA(sp.wv)[i]).filter(v => Number.isFinite(v)), mw = all.reduce((a, v) => a + v, 0) / all.length; wsum = all.reduce((a, v) => a + v / mw, 0); wn = wo.map(v => v / mw); }
    return { D, N, k, m, id, t, d, y, X, g, tt, Ti, at, bal, eqT, gaps, code, nocons, ord, wn, wo, wsum };
  }
  // build .156: all the rows of the data in the order of panel and time (no value last), as Stata sorts them
  xdAll(id, t) {
    const ia = this.ceFac(id).a, ta = t ? this.xdTimeA(t) : null, u = i => typeof ia[i] === 'number' && !Number.isFinite(ia[i]) || !this.ceOk(ia[i]) ? null : ia[i], v = i => !ta ? 0 : Number.isFinite(ta[i]) ? ta[i] : Infinity, cmp = (a, b) => a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1;
    return Array.from({ length: this._raw.n }, (_, i) => i).sort((a, b) => cmp(u(a), u(b)) || cmp(v(a), v(b)) || a - b);
  }
  // least squares: { b, inv, res, rss }; w: a weight per row
  xdLs(X, y, w) {
    const k = X[0].length, q = this._E.lsqQR(k); X.forEach((x, i) => q.add(x, y[i], w ? w[i] : 1)); const r = q.solve(1e-13); if (r.aliased && r.aliased.length) return null;
    const b = Float64Array.from(r.b), res = new Float64Array(y.length); let rss = 0; for (let i = 0; i < y.length; i++) { let t = y[i]; const x = X[i]; for (let j = 0; j < k; j++) t -= x[j] * b[j]; res[i] = t; rss += (w ? w[i] : 1) * t * t; } return { b, inv: r.inv.map(v => Float64Array.from(v)), res, rss };
  }
  // the autocorrelation of each panel's residuals by rhotype() ([TS] prais, Options); a pair of rows counts when the second is one
  // period after the first (force: one row after)
  xdRhos(Z, e, type, force) {
    const { at, tt, d, m, k } = Z; return Array.from({ length: m }, (_, j) => { let lag = 0, s0 = 0, s1 = 0, ee = 0, dd = 0, n = 0;
      for (let q = at[j]; q < at[j + 1]; q++) { ee += e[q] * e[q]; if (q > at[j] && (force || Math.abs(tt[q] - tt[q - 1] - d) < 1e-7 * d)) { n++; lag += e[q] * e[q - 1]; s0 += e[q - 1] * e[q - 1]; s1 += e[q] * e[q]; dd += (e[q] - e[q - 1]) ** 2; } }
      const T = at[j + 1] - at[j]; if (!n) return NaN; const dw = 1 - dd / ee / 2; return { regress: lag / s0, freg: lag / s1, tscorr: lag / ee, dw, theil: lag / ee * (T - k) / T, nagar: (dw * T * T + k * k) / (T * T - k * k) }[type]; });
  }
  // build .156: the pairs of consecutive periods in each panel, which weigh its autocorrelation in the common rho of xtpcse
  xdPairs(Z) { const { at, tt, d, m } = Z; return Array.from({ length: m }, (_, j) => { let n = 0; for (let q = at[j] + 1; q < at[j + 1]; q++) if (Math.abs(tt[q] - tt[q - 1] - d) < 1e-7 * d) n++; return n; }); }
  // the Prais–Winsten transformation: x_t − rho x_(t−1), the first row of a panel and every row after a gap times sqrt(1 − rho²). A
  // rho beyond 1 has no such root: that row is lost (use: the rows kept)
  xdPrais(Z, rho, force) {
    const { at, tt, d, y, X, k, N } = Z, Y = new Float64Array(N), W = new Array(N), use = new Uint8Array(N).fill(1);
    rho.forEach((r, j) => { const f = Math.sqrt(1 - r * r); for (let q = at[j]; q < at[j + 1]; q++) { const x = X[q], w = new Float64Array(k); if (q > at[j] && (force || Math.abs(tt[q] - tt[q - 1] - d) < 1e-7 * d)) { const p = X[q - 1]; for (let c = 0; c < k; c++) w[c] = x[c] - r * p[c]; Y[q] = y[q] - r * y[q - 1]; } else if (f >= 0) { for (let c = 0; c < k; c++) w[c] = f * x[c]; Y[q] = f * y[q]; } else use[q] = 0; W[q] = w; } });
    return { Y, W, use };
  }
  // correlation() or corr(): independent, ar1 or psar1
  xdCorr(v, cmd) {
    if (v === undefined) return ''; const t = String(v === true ? '' : v).toLowerCase().trim(), c = [['independent', 1], ['ar1', 1], ['psar1', 1]].find(([w, n]) => t.length >= n && w.startsWith(t)); if (c) return c[0] === 'independent' ? '' : c[0];
    if (cmd === 'xtgls' && t && 'unstructured'.startsWith(t)) throw new Error('corr(unstructured) is not available here (in Stata it is part of StataNow). The model was not run.'); throw new Error('correlation(' + t + ') invalid\n(independent, ar1 or psar1)');
  }
  xdRhoType(v, cmd) { if (v === undefined) return 'regress'; const t = String(v === true ? '' : v).toLowerCase().trim(), L = ['regress', 'freg', 'tscorr', 'dw', ...(cmd === 'xtgls' ? ['theil', 'nagar'] : [])], r = t.length > 1 && L.find(w => w.startsWith(t)); if (!r) throw new Error('rhotype(' + t + ') invalid\n(' + L.slice(0, -1).join(', ') + ' or ' + L[L.length - 1] + ')'); return r; }
  // the options both estimators refuse by name
  xdOpts(sp, cmd, ok) { this.ceOptNames(sp, 'vce() Robust CLuster() NOCONStant Level()' + (cmd === 'xtpcse' ? ' Correlation() RHOtype() np1 HETonly Independent CAsewise Pairwise nmk Detail' : ' Panels() Corr() RHOtype() igls force nmk ITERate() TOLerance() NOLOG LOG')); const low = sp.OL.find(o => /^(vce|robust|r|cluster|cl)$/.test(o.k)); if (low) throw new Error('option ' + low.k + (low.v === true ? '' : '()') + ' not allowed\n(' + cmd + ' has its own standard errors; for cluster-robust ones use  regress y x, vce(cluster panelvar))'); this.ceCheckOpts(sp, cmd, ok); }
  // the lines of the header that both have: labels on the left, numbers on the right
  xdRight(l, k, v) { return String(l).padEnd(48) + k.padEnd(18) + '=' + String(v).padStart(11); }
  xdCount(l, n, r) { return l.padEnd(27) + '=' + String(n).padStart(10) + (r ? ' '.repeat(10) + r : ''); }
  xdObs(k, v, l) { return String(l || '').padEnd(62) + k + ' =' + String(v).padStart(11); }

  // ---------- xtpcse depvar indepvars [if] [in] [, correlation() hetonly independent casewise pairwise rhotype() np1 nmk level()] ----------
  // least squares, or Prais–Winsten with autocorrelation, with V = (X'X)^-1 X'ΩX (X'X)^-1 and Ω from the residuals of the same
  // period: s_ij = sum of e_it e_jt over the periods of both, over their number ([XT] xtpcse, Methods and formulas)
  xdPcse(s) {
    const sp = this.xdSpec(s), has = (f, n) => this.ceOptGet(sp.OL, f, n) !== undefined;
    if (!sp.toks.length) { if (sp.ifs || sp.inm || sp.wv) throw new Error('varlist required'); return this.xdReplay(s, sp, 'xtpcse'); } this._ceSp = sp;
    this.xdOpts(sp, 'xtpcse', [/^nocon(s(t(a(nt?)?)?)?)?$/, /^c(o(r(r(e(l(a(t(i(on?)?)?)?)?)?)?)?)?)?$/, /^rho(t(y(pe?)?)?)?$/, 'np1', /^het(o(n(ly?)?)?)?$/, /^i(n(d(e(p(e(n(d(e(nt?)?)?)?)?)?)?)?)?)?$/, /^ca(s(e(w(i(se?)?)?)?)?)?$/, /^p(a(i(r(w(i(se?)?)?)?)?)?)?$/, 'nmk', /^l(e(v(el?)?)?)?$/, /^d(e(t(a(il?)?)?)?)?$/]);
    const lvl = this.ceLevelOf(sp), corr = this.xdCorr(this.ceOptGet(sp.OL, 'correlation', 1), 'xtpcse'), het = has('hetonly', 3), ind = has('independent', 1), cw = has('casewise', 2), pw = has('pairwise', 1), np1 = has('np1', 3), nmk = has('nmk', 3), type = this.xdRhoType(this.ceOptGet(sp.OL, 'rhotype', 3), 'xtpcse');
    const notes0 = []; if (het && ind) throw new Error('hetonly and independent may not be specified together'); if (cw && pw) throw new Error('casewise and pairwise may not be specified together');
    // build .156: aweights, the same in every period of a panel: the rows are multiplied by the root of the weight
    // build .157: with correlation() too (rho is that of the plain residuals), and iweights: N is the sum of the weights and, as in
    // Stata, the covariances between the panels are those of the plain residuals, so the standard errors depend on the scale of the weights
    if (sp.wv && /^[fp]w$/.test(sp.wt)) throw new Error({ fw: 'fweights', pw: 'pweights' }[sp.wt] + ' not allowed\n(xtpcse takes aweights)');
    const isW = !!sp.wv && sp.wt !== 'aw'; if (isW && (corr || het || ind || pw)) throw new Error('importance weights go with xtpcse here only with its default panels, without ' + (corr ? 'correlation(' + corr + ')' : het ? 'hetonly' : ind ? 'independent' : 'pairwise') + '. The model was not run; with analytic weights, [aw = ' + sp.wv + '], it runs.'); if (isW && !sp.wt) notes0.push('(importance weights assumed)');
    const Z = this.xdSample(sp, 'xtpcse', true, true), { D, N, k, m, id, t, Ti, at, g, tt, bal } = Z, wn = isW ? Z.wo : Z.wn, Nw = isW ? wn.reduce((a, v) => a + v, 0) : N, notes = notes0, pair = pw && !het && !ind && !bal, wrap = x => this.ctWrap(x, 78, 6).split('\n');
    const sw = wn ? Float64Array.from(wn, Math.sqrt) : null; let C = sw; if (wn) { Z.y = Z.y.map((v, q) => v * sw[q]); Z.X = Z.X.map((x, q) => Float64Array.from(x, v => v * sw[q])); } if (Z.gaps && wn) notes.push('');
    if (Z.gaps) notes.push('Number of gaps in sample = ' + this.fmtN(Z.gaps));
    if (Z.gaps && has('detail', 1)) {   // build .156: the rows that come after a gap, with their number in the data sorted by panel and time
      const at0 = new Map(this.xdAll(id, t).map((i, q) => [i, q + 1])), fmt = this.xdTime(t).fmt, R = (x, n) => String(x).padStart(n), ln = '-'.repeat(34), L = [];
      for (let q = 1; q < N; q++) if (g[q] === g[q - 1] && tt[q] - tt[q - 1] > Z.d * 1.0000001) L.push(R(at0.get(D.rows[Z.ord[q]]), 9) + ' |' + R(this.stataG(Z.code[g[q]]), 11) + R(fmt ? this.ctFmtTime(tt[q], fmt) : this.stataG(tt[q]), 12));
      notes.push('', 'Observations with preceding time gaps', ln, '   Record |' + R(this.abbr(id, 10), 11) + R(this.abbr(t, 11), 12), '-'.repeat(10) + '+' + '-'.repeat(23), ...L, ln);
    }
    if (wn && !isW) notes.push('(sum of wgt is ' + this.tqRet(Z.wsum) + ')'); if (Z.gaps && corr) notes.push('note: computations for rho restarted at each gap.'); notes.push(...D.notes);
    let f = this.xdLs(Z.X, Z.y), Y = Z.y, X = Z.X, rhos = [], rho = NaN;
    if (corr) {
      rhos = this.xdRhos(Z, f.res, type, false); const no = rhos.findIndex(r => !Number.isFinite(r)), np = this.xdPairs(Z), usable = rhos.map((r, j) => Number.isFinite(r) ? np1 ? np[j] + 1 : np[j] : 0);   // build .156: weighed by the pairs of consecutive periods
      if (corr === 'psar1' && no >= 0) throw new Error('the autocorrelation of panel ' + id + ' = ' + this.cqNum(Z.code[no]) + ' cannot be estimated\n(correlation(psar1) needs two consecutive periods or more, and residuals that are not all 0, in every panel; use correlation(ar1), or leave the short panels out with if)'); if (rhos.every(r => !Number.isFinite(r))) throw new Error('the autocorrelation cannot be estimated\n(no panel has two consecutive periods; look at the time step with xtset)');
      if (corr === 'ar1' && np1 === false && no >= 0 && Ti[no] > 1) notes.push('note: ' + rhos.filter((r, j) => !Number.isFinite(r) && Ti[j] > 1).length + ' panel(s) without two consecutive periods are left out of the average for rho.');
      if (rhos.some(r => Math.abs(r) > 1)) notes.push('note: estimates of rho outside [-1,1] bounded to be in the range [-1,1].'); rhos = rhos.map(r => Number.isFinite(r) ? Math.max(-1, Math.min(1, r)) : 0);
      if (corr === 'ar1') { const w = usable.reduce((a, b) => a + b, 0); rho = rhos.reduce((a, r, j) => a + usable[j] * r, 0) / w; }
      const ra = corr === 'ar1' ? rhos.map(() => rho) : rhos, q = this.xdPrais(Z, ra, false); Y = q.Y; X = q.W; if (wn) C = this.xdPrais({ ...Z, y: sw }, ra, false).Y; f = this.xdLs(X, Y); if (!f) throw new Error('the predictors are collinear once the data are transformed by rho\n(rho is 1 in every panel, so the constant and the variables that do not change over time drop out; use L.y or D.y in the model instead)');
    }
    const O = this.xtOrth(X), Xq = O.X, Bq = O.on ? f.inv.map((r, a) => r.map((_, b) => a === b ? 1 / N : 0)) : f.inv, e = isW ? f.res.map((v, q) => v / sw[q]) : f.res, meat = Array.from({ length: k }, () => new Float64Array(k)), addX = (x, w) => { for (let a = 0; a < k; a++) { const u = w * x[a]; if (u) for (let b = 0; b < k; b++) meat[a][b] += u * x[b]; } }; let nS = NaN, nSig = NaN, sigma = null;
    if (ind) { const s2 = f.rss / N; Xq.forEach(x => addX(x, s2)); sigma = () => this.xdDiag(m, () => s2); }
    else if (het) { const v = Ti.map((n, j) => { let z = 0; for (let q = at[j]; q < at[j + 1]; q++) z += e[q] * e[q]; return z / n; }); Xq.forEach((x, q) => addX(x, v[g[q]])); sigma = () => this.xdDiag(m, j => v[j]); }
    else {
      // the periods in order; each row's period
      const per = [...new Set(tt)].sort((a, b) => a - b), pi = new Map(per.map((v, q) => [v, q])), P = per.length, pr = Int32Array.from(tt, v => pi.get(v));
      if (!pair) {
        // the periods that every panel has: s_ij = (1/T*) sum over them of e_i e_j, so X'ΩX = (1/T*) sum over s and t of a_st a_st', a_st = sum of e_is x_it
        const c = new Int32Array(P); pr.forEach(p => { c[p]++; }); const all = [...c.keys()].filter(p => c[p] === m); nS = all.length;
        // build .156: a slip of Stata, copied: with the same periods in every panel and no autocorrelation e(n_sigma) counts the rows of the whole data in them
        if (bal && !corr) { const ta = this.xdTimeA(t); let n = 0; for (let i = 0; i < this._raw.n; i++) if (pi.has(ta[i])) n++; nSig = n / m; }
        if (!nS) throw new Error('no time periods are common to all panels, cannot estimate disturbance covariance matrix using casewise inclusion\n(add the option pairwise, or leave the short panels out with if; xtdescribe shows which periods each panel has)');
        const col = new Int32Array(P).fill(-1); all.forEach((p, q) => { col[p] = q; }); const U = Array.from({ length: nS }, () => new Float64Array(m)); e.forEach((v, q) => { if (col[pr[q]] >= 0) U[col[pr[q]]][g[q]] = v; });
        const A = new Float64Array(P * k); for (const u of U) { A.fill(0); for (let q = 0; q < N; q++) { const v = u[g[q]], o = pr[q] * k, x = Xq[q]; if (v) for (let a = 0; a < k; a++) A[o + a] += v * x[a]; } for (let p = 0; p < P; p++) addX(A.subarray(p * k, p * k + k), 1 / nS); }
        sigma = () => Array.from({ length: m }, (_, i) => Float64Array.from({ length: m }, (_2, j) => U.reduce((z, u) => z + u[i] * u[j], 0) / nS));
      } else {
        // every pair over the periods the two have in common; none in common: a covariance of 0
        // (rowOf: panel i's row in each period; u_i = sum over j of s_ij x_jt, row by row, so X'ΩX = sum of x_it u_it')
        const rowOf = new Int32Array(P), F = new Float64Array(N * k), U = new Float64Array(N * k); let few = false; Xq.forEach((x, q) => F.set(x, q * k));
        const cov = j => { let z = 0, n = 0; for (let b = at[j]; b < at[j + 1]; b++) { const a = rowOf[pr[b]]; if (a >= 0) { z += e[a] * e[b]; n++; } } return n ? z / n : NaN; }, setRow = i => { rowOf.fill(-1); for (let q = at[i]; q < at[i + 1]; q++) rowOf[pr[q]] = q; };
        for (let i = 0; i < m; i++) { setRow(i); for (let j = i; j < m; j++) { const z = cov(j); if (z !== z) { few = true; continue; }
          for (let b = at[j]; b < at[j + 1]; b++) { const a = rowOf[pr[b]]; if (a < 0) continue; const o = a * k, w = b * k; for (let c = 0; c < k; c++) U[o + c] += z * F[w + c]; if (i !== j) for (let c = 0; c < k; c++) U[w + c] += z * F[o + c]; } } }
        for (let q = 0; q < N; q++) for (let a = 0; a < k; a++) { const x = F[q * k + a]; if (x) for (let b = 0; b < k; b++) meat[a][b] += x * U[q * k + b]; }
        sigma = () => { const M = Array.from({ length: m }, () => new Float64Array(m)); for (let i = 0; i < m; i++) { setRow(i); for (let j = i; j < m; j++) M[i][j] = M[j][i] = cov(j) || 0; } return M; };
        if (few) notes.push(...wrap('note: at least one disturbance covariance assumed 0, no common time periods between panels.'));
      }
    }
    if (Number.isFinite(nS) && !bal && nS < N / m / 2) notes.push(...wrap('note: the number of observations per panel, e(n_sigma) = ' + nS + ', used to compute the disturbance of covariance matrix e(Sigma) is less than half of the average number of observations per panel, e(n_avg) = ' + this.xdG10(N / m) + '; you may want to consider the pairwise option.'));
    let V = this.ceSand(Bq, meat, nmk ? Nw / (Nw - k) : 1); for (let a = 0; a < k; a++) for (let b = 0; b < a; b++) V[a][b] = V[b][a] = (V[a][b] + V[b][a]) / 2;
    // pairwise covariances need not form a positive definite matrix; when V has a negative direction Stata warns and leaves the standard errors out
    if (pair && this.xdNegative(V)) { V.forEach(r => r.fill(NaN)); notes.push('Warning: variance matrix is nonsymmetric or highly singular', '(with pairwise selection the covariances need not make a positive definite', ' matrix, and here they do not: there are no standard errors. Leave out the', ' panels with few periods and use casewise, or use hetonly)'); } else V = O.var(V);   // xtOrth: worked out in orthogonal columns
    // R-squared is the transformed regression's: around the mean of the transformed outcome with a constant, around 0 without
    let ym = 0; if (!Z.nocons) { for (const v of Y) ym += v; ym /= N; } let tss = 0, r2w = NaN; for (const v of Y) tss += (v - ym) * (v - ym);
    // build .156: with weights Stata's R-squared divides by sum of w y² - (sum of w y)²/N, with w over the mean weight of the whole data, so
    // an if moves it away from the usual weighted R-squared (sum of w in place of N): copied, and the usual one is given under the table
    // build .157: C is the constant's column (the root of the weight, transformed by rho); e(mss) uses the plain sum of the weighted outcome
    let r2d = tss; if (wn) { let s2 = 0, s1 = 0, sc = 0; Y.forEach((v, q) => { s2 += v * v; s1 += C[q] * v; sc += C[q] * C[q]; }); r2d = Z.nocons ? s2 : s2 - s1 * s1 / Nw; r2w = 1 - f.rss / (Z.nocons ? s2 : s2 - s1 * s1 / sc); if (isW) tss = r2d; }
    const rkV = k && Number.isFinite(V[0][0]) ? this.ceInvP(V, 1e-10).rank : 0, M = this.ceMakeE(D, f.b, V), mode = ind ? 'independent' : het ? 'heteroskedastic' : 'correlated', E = { cmd: 'xtpcse', title: (corr ? 'Prais–Winsten' : 'Linear') + ' regression, ' + mode + ' panels corrected standard errors' + (ind || het ? '' : ' (PCSEs)'), depvar: D.dep, ...M, N: Nw, df_r: 0, rank: k, family: 'gaussian', link: 'identity', sample: D.sample, w: wn ? D.wfull : null, wtype: isW ? 'iweight' : wn ? 'aweight' : '', vce: 'xtpcse', vcetype: ind ? 'Indep-corrected' : het ? 'Het-corrected' : 'Panel-corrected', G: null, clv: null, level: lvl, notes, sigma };
    const wa = this.ceWaldAll(E), p = wa.q ? this._E.pChi2(wa.W, wa.q) : NaN, ncv = ind ? 1 : het ? m : m * (m + 1) / 2, ncr = corr === 'ar1' ? 1 : corr ? m : 0, mn = Math.min(...Ti), mx = Math.max(...Ti), nf = v => this.fmtN(v), r2 = (v => Math.abs(v) < 1e-12 ? 0 : v)(1 - f.rss / r2d), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', bt = bal ? 'balanced' : 'unbalanced';
    E.head = [E.title, '', this.xdRight('Group variable:   ' + this.abbr(id, 24), isW ? 'Sum of weights' : 'Number of obs', nf(Nw)), this.xdRight('Time variable:    ' + this.abbr(t, 24), 'Number of groups', nf(m)), ('Panels:           ' + mode + ' (' + bt + ')').padEnd(48) + 'Obs per group:', this.xdObs('min', nf(mn), 'Autocorrelation:  ' + (corr === 'ar1' ? 'common AR(1)' : corr ? 'panel-specific AR(1)' : 'no autocorrelation')), this.xdObs('avg', bal || Number.isInteger(N / m) ? nf(N / m) : this.xdG10(N / m), bal || ind || het ? '' : 'Sigma computed by ' + (pair ? 'pairwise' : 'casewise') + ' selection'), this.xdObs('max', nf(mx)),
      this.xdCount('Estimated covariances', ncv, this.xdRight('', 'R-squared', f4(r2)).slice(48)), this.xdCount('Estimated autocorrelations', ncr, this.xdRight('', 'Wald chi2(' + wa.q + ')', wa.q && Number.isFinite(wa.W) ? wa.W.toFixed(2) : '.').slice(48)), this.xdCount('Estimated coefficients', k, this.xdRight('', 'Prob > chi2', f4(p)).slice(48)), ''];
    const show = rhos.length > 6 ? rhos.slice(0, 5) : rhos;   // Stata prints the first five and, after the dots, the sixth (example 3 of [XT] xtpcse)
    if (corr) E.after = [corr === 'ar1' ? '-------------+' + '-'.repeat(64) : '-'.repeat(78), corr === 'ar1' ? '         rho |' + this.stataG(rho).padStart(11) : '        rhos =' + show.map(r => this.stataG(r).padStart(10)).join('') + (rhos.length > 6 ? ' ...' + this.stataG(rhos[5]).padStart(10) : '')];
    if (isW) E.foot = this.ctWrap('(importance weights: as in Stata, the standard errors change with the scale of the weights. For weights that say how reliable each panel is use analytic weights, [aw = ' + sp.wv + '])', 78, 1).split('\n'); else if (wn && Math.abs(r2w - r2) > 1e-9) E.foot = this.ctWrap(corr ? 'Note: R-squared above is Stata\'s. With weights and correlation() it does not compare the model with one that has only the constant, so it can be far off; compared with that model it is ' + f4(r2w) + '.' : 'Note: R-squared above is Stata\'s, whose weights are relative to the mean weight of the whole data. The weighted R-squared of the rows used is ' + f4(r2w) + '.', 78, 6).split('\n');
    // build .156: Stata's names, values and order
    const g16 = x => this.tqRet(x), rs = corr === 'ar1' ? g16(rho) : rhos.map(g16).join(' '), nu = { n_cv: ncv, N_g: m, N_gaps: Z.gaps, n_cr: ncr, p, chi2: wa.W, df: wa.q, rank: rkV, N: Nw, n_sigma: Number.isFinite(nSig) ? nSig : nS, g_max: mx, g_avg: N / m, g_min: mn, n_cf: k, rss: f.rss, mss: tss - f.rss, rmse: Math.sqrt(f.rss / (Nw - k)), r2, df_m: wa.q, sum_w: Nw, rc: 0 };
    E.xe = { num: Object.fromEntries(Object.entries(nu).filter(q => Number.isFinite(q[1]))), mac: { cmdline: s, cmd: 'xtpcse', ...(wn ? { wtype: E.wtype, wexp: '= ' + sp.wv } : {}), marginsnotok: 'stdp', marginsok: 'XB default', predict: 'xtpcse_p', title: E.title, panels: mode, depvar: D.dep, tvar: t, ivar: id, vcetype: E.vcetype, ...(corr ? { rho: rs } : {}), corr: corr || 'independent', ...(corr ? { rhotype: type } : {}), ...(Z.nocons ? { cons: 'noconstant' } : {}), chi2type: 'Wald', properties: 'b V', ...(ind || het ? {} : { missmeth: pair ? 'pairwise' : 'casewise' }), balance: bt }, mat: { ...(corr ? { rhomat: { rows: 1, cols: ncr } } : {}), Sigma: { rows: m, cols: m }, beta: { rows: 1, cols: M.cols.length - (corr || wn || Z.nocons ? 0 : 1) } } }; E.rhos = corr === 'ar1' ? [rho] : rhos;
    if (!corr && !wn && !Z.nocons) E.beta0 = { X: Z.X, y: Z.y };   // for matrix list e(beta)
    const F = D.dep + ' ~ ' + (Z.nocons ? '0 + ' : '') + this.ceRhs(D), pl = 'library(plm)\nm <- plm(' + F + ', data = df, index = c("' + id + '", "' + t + '"), model = "pooling")\n';
    return this.xdFinish(s, E, corr ? '# Prais–Winsten with panel-corrected standard errors: panelAR::panelAR(' + F + ', data = df, panelVar = "' + id + '", timeVar = "' + t + '", autoCorr = "' + corr + '", panelCorrMethod = "' + (ind ? 'none' : het ? 'phet' : 'pcse') + '")\n# (panelAR is in the CRAN archive; it was not run against these numbers)' : mode === 'correlated' && bal && !nmk && !wn ? pl + 'lmtest::coeftest(m, vcov = vcovBK(m, cluster = "time"), df = Inf)' : this.xdRcode(F, id, t, ind ? 'ind' : het ? 'het' : pair ? 'pair' : 'case', nmk, wn ? sp.wv : ''));
  }
  // has a symmetric matrix a direction with a negative variance? (a pivot below 0 beyond rounding)
  xdNegative(V) { const n = V.length, A = V.map(r => Float64Array.from(r)), d = A.map((r, i) => r[i]); for (let i = 0; i < n; i++) { const p = A[i][i]; if (d[i] < 0 || p < -1e-9 * Math.abs(d[i])) return true; if (!(p > 1e-11 * d[i])) continue; for (let a = i + 1; a < n; a++) { const f = A[a][i] / p; if (f) for (let b = i + 1; b < n; b++) A[a][b] -= f * A[i][b]; } } return false; }
  xdDiag(m, f) { return Array.from({ length: m }, (_, i) => { const r = new Float64Array(m); r[i] = f(i); return r; }); }
  // the formula written out in R, for what plm's vcovBK() does not do (casewise and pairwise selection, hetonly, independent, nmk)
  // build .156: w: the aweights' variable (the rows times its root; a constant factor changes nothing)
  xdRcode(F, id, t, kind, nmk, w) {
    return ['m <- lm(' + F + ', data = df' + (w ? ', weights = ' + this.cdRq(w) : '') + '); X <- model.matrix(m); r <- residuals(m); u <- df[rownames(X), ]', ...(w ? ['s <- sqrt(u$' + this.cdRq(w) + '); X <- X * s; r <- r * s'] : []), 'E <- tapply(r, list(factor(u$' + this.cdRq(t) + '), factor(u$' + this.cdRq(id) + ')), sum)   # residuals, periods by panels',
      kind === 'case' ? 'S <- crossprod(na.omit(E))/nrow(na.omit(E))' : kind === 'pair' ? 'E0 <- replace(E, is.na(E), 0); S <- crossprod(E0)/pmax(1, crossprod(!is.na(E)))' : kind === 'het' ? 'S <- diag(colMeans(E^2, na.rm = TRUE))' : 'S <- diag(mean(r^2), ncol(E))',
      'i <- as.integer(factor(u$' + this.cdRq(id) + ')); O <- S[i, i] * outer(u$' + this.cdRq(t) + ', u$' + this.cdRq(t) + ', "==")', 'V <- solve(crossprod(X)) %*% t(X) %*% O %*% X %*% solve(crossprod(X))' + (nmk ? ' * nobs(m)/df.residual(m)' : ''), 'lmtest::coeftest(m, vcov = V, df = Inf)'].join('\n');
  }
  // the notes and the iteration log are of the fit: the command alone, and estimates restore, show the results without them
  xdFinish(s, E, rc) { let rc1 = rc; try { rc1 = this.xdR(this._ceSp, rc, [...new Set([E.depvar, ...E.cols.flatMap(c => (c.parts || []).map(p => p.v))])]); } catch (er) { rc1 = rc; } const r = this.ceFinish(s, E, rc1); E.rcode = rc1; E.notes = []; return r; }
  // the command alone shows the last fit again, with another level()
  xdReplay(s, sp, cmd) {
    if (/\S/.test(sp.ifs) || sp.inm) throw new Error('varlist required\n(for example  ' + cmd + ' y x1 x2)'); const e = this._ceLast && this._ceLast.kind === 'ce' ? this._ceE : null; if (!e || e.cmd !== cmd) throw new Error('last estimates not found\n(run the model first, for example  ' + cmd + ' y x1 x2)');
    const bad = sp.OL.find(o => !/^l(e(v(el?)?)?)?$/.test(o.k)); if (bad) throw new Error(cmd + ' alone shows the last results; option ' + bad.k + (bad.v === true ? '' : '()') + ' is not available with it here'); const lv = this.ceLevelOf(sp);
    return this.ceDone(s, this.ceShow(e, sp.OL.length ? [{ k: 'level', v: lv }] : null).join('\n'), e.rcode, e.title + ' · N = ' + this.fmtN(e.N));
  }

  // ---------- xtgls depvar indepvars [if] [in] [, panels() corr() rhotype() igls force nmk level()] ----------
  // the residuals of least squares (after the Prais–Winsten transformation with corr()) give Σ; b = (X'Ω^-1 X)^-1 X'Ω^-1 y and V its
  // inverse; igls repeats it with the new residuals until the coefficients settle ([XT] xtgls, Methods and formulas)
  xdGls(s) {
    const sp = this.xdSpec(s), has = (f, n) => this.ceOptGet(sp.OL, f, n) !== undefined, R = (x, n) => String(x).padStart(n);
    if (!sp.toks.length) { if (sp.ifs || sp.inm || sp.wv) throw new Error('varlist required'); return this.xdReplay(s, sp, 'xtgls'); } this._ceSp = sp;
    this.xdOpts(sp, 'xtgls', [/^nocon(s(t(a(nt?)?)?)?)?$/, /^p(a(n(e(ls?)?)?)?)?$/, /^c(o(rr?)?)?$/, /^rho(t(y(pe?)?)?)?$/, 'igls', 'force', 'nmk', /^l(e(v(el?)?)?)?$/, /^iter(a(te?)?)?$/, /^tol(e(r(a(n(ce?)?)?)?)?)?$/, 'log', 'nolog']);
    const lvl = this.ceLevelOf(sp), corr = this.xdCorr(this.ceOptGet(sp.OL, 'corr', 1), 'xtgls'), pv = this.ceOptGet(sp.OL, 'panels', 1), pt = String(pv === undefined ? 'iid' : pv === true ? '' : pv).toLowerCase().trim(), mode = pt && ['iid', 'heteroskedastic', 'correlated'].find(w => w.startsWith(pt)); if (!mode) throw new Error('panels(' + pt + ') invalid\n(iid, heteroskedastic or correlated)');
    const type = this.xdRhoType(this.ceOptGet(sp.OL, 'rhotype', 3), 'xtgls'), igls = has('igls', 4), force = has('force', 5), nmk = has('nmk', 3), cor = mode === 'correlated', het = mode === 'heteroskedastic', needT = cor || !!corr, num = (f, n, d) => { const v = this.ceOptGet(sp.OL, f, n); if (v === undefined) return d; const x = Number(v); if (v === true || !(x >= 0)) throw new Error('option ' + f + '() takes a number'); return x; }, maxit = num('iterate', 4, 300), tol = num('tolerance', 3, 1e-7);   // build .156: Stata 19 stops at iterate(300)
    const wn0 = []; if (sp.wv && !sp.wt) { sp.wt = 'aw'; wn0.push('(analytic weights assumed)'); } if (sp.wv && sp.wt !== 'aw') throw new Error((sp.wt === 'fw' ? 'fweights' : sp.wt === 'pw' ? 'pweights' : 'iweights') + ' not allowed\n(xtgls takes aweights)');
    if (sp.wv && (cor || corr || igls)) throw new Error('weights go with xtgls here only with panels(iid) or panels(heteroskedastic), without ' + (cor ? 'panels(correlated)' : corr ? 'corr(' + corr + ')' : 'igls') + '. The model was not run.');
    // build .157: aweights (over the mean weight of the whole data): the rows times the root of the weight; the log likelihood is that of these rows, as in Stata
    const Z = this.xdSample(sp, 'xtgls', needT, true); if (Z.wn) { const r = Z.wn.map(Math.sqrt); Z.y = Z.y.map((v, q) => v * r[q]); Z.X = Z.X.map((x, q) => Float64Array.from(x, v => v * r[q])); }
    const { D, N, k, m, id, t, Ti, at, g } = Z, T = Ti[0];
    if (cor && !Z.bal) throw new Error('panels must be balanced\n(panels(correlated) needs the same periods in every panel; xtpcse, pairwise  works with panels that differ)');
    if (cor && m > T && igls) throw new Error('xtgls, panels(correlated) igls with more panels than periods (here ' + m + ' and ' + T + ') is not available here: the covariance matrix of the panels is singular at every step. The model was not run; without igls it runs, and Beck and Katz advise  xtpcse  with such data');
    if (corr && Z.gaps && !force) throw new Error(t + ' is not regularly spaced or does not have intervals of delta -- use \nthe force option to treat the intervals as though they were regular\n(' + this.fmtN(Z.gaps) + (Z.gaps === 1 ? ' gap' : ' gaps') + ' in the panels;  xtpcse, correlation(' + corr + ')  starts again after each gap)');   // build .156: in Stata's words
    let Y = Z.y, X = Z.X, use = null, rhos = [], f = this.xdLs(X, Y);
    if (corr) {
      rhos = this.xdRhos(Z, f.res, type, force); const no = rhos.findIndex(r => !Number.isFinite(r)); if (no >= 0) throw new Error('the autocorrelation of panel ' + id + ' = ' + this.cqNum(Z.code[no]) + ' cannot be estimated\n(corr(' + corr + ') needs two periods or more in every panel)');
      // the panels' own values, not cut at 1, are averaged (example 4 of [XT] xtgls); build .156: each panel counts as many times as it has rows
      if (corr === 'ar1') { const r = Z.eqT ? rhos.reduce((a, b) => a + b, 0) / m : rhos.reduce((a, b, j) => a + b * Ti[j], 0) / N; rhos = rhos.map(() => r); }
      const q = this.xdPrais(Z, rhos, force); Y = q.Y; X = q.W; const off = q.use.indexOf(0); if (off >= 0) { if (cor) throw new Error('the autocorrelation of panel ' + id + ' = ' + this.cqNum(Z.code[g[off]]) + ' is ' + this.stataG(rhos[g[off]]) + ', beyond 1\n(panels(correlated) corr(' + corr + ') is not available here for such data; use  xtpcse, correlation(' + corr + '), which bounds it)'); use = q.use; }
      const on = use ? Array.from(use) : null; f = this.xdLs(on ? X.filter((_, q2) => on[q2]) : X, on ? Y.filter((_, q2) => on[q2]) : Y); if (!f) throw new Error('the predictors are collinear once the data are transformed by rho');
    }
    // the rows that count, in panel and time order; one step from the residuals of b: Σ, then the new b and its variance
    const J = use ? [...use.keys()].filter(q => use[q]) : null, Xs = J ? J.map(q => X[q]) : X, Ys = J ? Float64Array.from(J, q => Y[q]) : Y, gs = J ? J.map(q => g[q]) : g, Nu = Ys.length, nu = new Float64Array(m); gs.forEach(v => { nu[v]++; });
    let kept = 0, keptAt = []; const step = e => {
      if (cor) {
        const C = Array.from({ length: m }, () => new Float64Array(m)); for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) { let z = 0; for (let q = 0; q < T; q++) z += e[at[i] + q] * e[at[j] + q]; C[i][j] = C[j][i] = z / T; }
        // build .156: a singular matrix (always with more panels than periods) is inverted as Stata's syminv() does: the panel with the
        // largest variance left enters next, and those with nothing left stay out, so the fit is that of the panels that entered
        let L = m > T ? null : this.xdChol(C), pn = null; if (!L) { if (igls) throw new Error('the covariance matrix of the panels is singular, so xtgls, panels(correlated) igls has no solution here. The model was not run; use  xtpcse'); const on = this.ceInvP(C, 1e-10).on; pn = on.map((v, i) => i).filter(i => on[i]); kept = pn.length; keptAt = pn; L = kept && this.xdChol(pn.map(i => Float64Array.from(pn, j => C[i][j]))); if (!L) throw new Error('the residuals are all 0, so xtgls has no covariance matrix to work with. The model was not run'); }
        if (pn) { const A = [], B = []; for (let q = 0; q < T; q++) { const o = A.length; pn.forEach((i, a) => { const x = Float64Array.from(X[at[i] + q]); let yy = Y[at[i] + q]; for (let j = 0; j < a; j++) { const l = L[a][j]; yy -= l * B[o + j]; for (let c = 0; c < k; c++) x[c] -= l * A[o + j][c]; } const h = L[a][a]; A.push(x.map(v => v / h)); B.push(yy / h); }); }
          const r = A.length < k ? null : this.xdLs(A, Float64Array.from(B)); if (!r) throw new Error('the coefficients cannot be estimated from the ' + kept + (kept === 1 ? ' panel' : ' panels') + ' that the generalized inverse keeps. The model was not run; use  xtpcse'); return { b: r.b, V: r.inv, C, ld: NaN }; }
        const A = new Array(N), B = new Float64Array(N); for (let q = 0; q < T; q++) for (let i = 0; i < m; i++) { const u = at[i] + q, x = Float64Array.from(X[u]); let yy = Y[u]; for (let j = 0; j < i; j++) { const l = L[i][j], w = A[at[j] + q]; if (!l) continue; yy -= l * B[at[j] + q]; for (let a = 0; a < k; a++) x[a] -= l * w[a]; } const h = L[i][i]; for (let a = 0; a < k; a++) x[a] /= h; A[u] = x; B[u] = yy / h; }
        const r = this.xdLs(A, B); return r && { b: r.b, V: r.inv, C, ld: T * 2 * L.reduce((z, l, i) => z + Math.log(l[i]), 0) };
      }
      const v = new Float64Array(m); if (het) { e.forEach((x, q) => { v[gs[q]] += x * x; }); v.forEach((x, j) => { v[j] = x / nu[j]; }); if (v.some(x => !(x > 0))) throw new Error('the error variance of a panel is 0 (' + id + ' = ' + this.cqNum(Z.code[v.findIndex(x => !(x > 0))]) + '): panels(heteroskedastic) has no solution. The model was not run.'); } else v.fill(e.reduce((z, x) => z + x * x, 0) / Nu);
      const r = this.xdLs(Xs, Ys, Float64Array.from(gs, j => 1 / v[j])); return r && { b: r.b, V: r.inv, C: null, v, ld: v.reduce((z, x, j) => z + nu[j] * Math.log(x), 0) };
    }, resid = b => Float64Array.from(Ys, (yy, q) => { let z = yy; const x = Xs[q]; for (let a = 0; a < k; a++) z -= x[a] * b[a]; return z; });
    let S = step(f.res), e = resid(S.b), it = 0; const log = [], nolog = has('nolog', 5), t0 = Date.now();
    // build .156: iterate(300) shows 299 steps
    let rc = 0; if (igls) for (;;) { if (it >= maxit - 1) { log.push('convergence not achieved'); rc = 430; break; } const S1 = step(e); let dl = 0; if (!S1) throw new Error('convergence not achieved\n(the error variance of ' + id + ' = ' + this.cqNum(Z.code[S.v ? S.v.indexOf(Math.min(...S.v)) : 0]) + ' goes to 0 from one iteration to the next: such short panels are fitted without error. Leave them out with if, or fit the model without igls)'); if (cor || het) for (let a = 0; a < k; a++) dl = Math.max(dl, Math.abs(S1.b[a] - S.b[a]) / (Math.abs(S.b[a]) + 1)); it++; S = S1; e = resid(S.b); if (!nolog) log.push(('Iteration ' + it + ':').padEnd(13) + ' Tolerance = ' + this.xdG10(dl)); if (dl <= tol) break; if (Date.now() - t0 > 30000) throw new Error('convergence not achieved after ' + this.fmtN(it) + ' iterations\n(stopped after 30 seconds; fit it without igls)'); }
    let ll = NaN; if ((igls || mode === 'iid') && !corr) { let q = 0, ld = 0; const S1 = step(e); ld = S1.ld; q = N; ll = -0.5 * (N * Math.log(2 * Math.PI) + ld + q); }   // the log likelihood at the last residuals, where the quadratic form is N
    const V = S.V.map(r => Float64Array.from(r, v => v * (nmk ? N / (N - k) : 1))), M = this.ceMakeE(D, S.b, V), E = { cmd: 'xtgls', title: 'Cross-sectional time-series FGLS regression', depvar: D.dep, ...M, N, df_r: 0, rank: k, family: 'gaussian', link: 'identity', sample: D.sample, w: Z.wn ? D.wfull : null, wtype: Z.wn ? 'aweight' : '', vce: 'xtgls', vcetype: '', G: null, clv: null, level: lvl, notes: [...wn0, ...(Z.wn ? ['(sum of wgt is ' + this.tqRet(Z.wo.reduce((a, v) => a + v, 0)) + ')'] : []), ...D.notes, ...log], ll, ll0: NaN, sigma: () => cor ? S.C : this.xdDiag(m, j => S.v[j]) };
    const wa = this.ceWaldAll(E), p = wa.q ? this._E.pChi2(wa.W, wa.q) : NaN, ncv = cor ? m * (m + 1) / 2 : het ? m : 1, ncr = corr === 'ar1' ? 1 : corr ? m : 0, nf = v => this.fmtN(v), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', mn = Math.min(...Ti), mx = Math.max(...Ti), rt = (a, b) => this.xdRight('', a, b).slice(48), ctx = corr === 'ar1' ? 'common AR(1) coefficient for all panels' : corr ? 'panel-specific AR(1)' : 'no autocorrelation', ptx = cor ? 'heteroskedastic with cross-sectional correlation' : het ? 'heteroskedastic' : 'homoskedastic', chi = wa.q && Number.isFinite(wa.W) ? wa.W.toFixed(2) : '.';
    E.head = [E.title, '', 'Coefficients:  generalized least squares', 'Panels:        ' + ptx, 'Correlation:   ' + ctx + (corr === 'ar1' ? '  (' + rhos[0].toFixed(4) + ')' : ''), '', this.xdCount('Estimated covariances', ncv, rt('Number of obs', nf(N))), this.xdCount('Estimated autocorrelations', ncr, rt('Number of groups', nf(m))),
      this.xdCount('Estimated coefficients', k, Z.eqT ? rt('Time periods', nf(T)) : 'Obs per group:'), ...(Z.eqT ? [] : [this.xdObs('min', nf(mn)), this.xdObs('avg', Number.isInteger(N / m) ? nf(N / m) : this.stataG(N / m)), this.xdObs('max', nf(mx))]), this.xdRight('', 'Wald chi2(' + wa.q + ')', chi), Number.isFinite(ll) ? 'Log likelihood'.padEnd(27) + '=' + R(this.stataG(ll), 10) + ' '.repeat(10) + rt('Prob > chi2', f4(p)) : this.xdRight('', 'Prob > chi2', f4(p)), ''];
    // build .156: Stata's names, values and order; df_pear and df_ic count the variances and autocorrelations too
    const g16 = x => this.tqRet(x), rs = corr === 'ar1' ? g16(rhos[0]) : rhos.map(g16).join(' '), nb = { rank: this.ceInvP(V, 1e-10).rank, ...(igls && !corr ? { N_ic: N, df_ic: k + ncv } : {}), rc, N, N_g: m, N_t: Z.eqT ? T : mx, g_min: mn, g_avg: N / m, g_max: mx, n_cf: k, n_cv: ncv, n_cr: ncr, df_pear: N - k - ncv - ncr, N_miss: this._raw.n - N, ll, df: wa.q, chi2: wa.W };
    E.xe = { num: Object.fromEntries(Object.entries(nb).filter(q => Number.isFinite(q[1]))), mac: { cmdline: s, cmd: 'xtgls', predict: 'xtgls_p', chi2type: 'Wald', corr: ctx, vt: ptx, ...(needT ? { tvar: t } : {}), ivar: id, depvar: D.dep, ...(corr ? { rho: rs } : {}), rhotype: type, coefftype: 'generalized least squares', title: E.title, properties: 'b V' }, mat: { Sigma: { rows: m, cols: m } } }; E.rhos = corr === 'ar1' ? [rhos[0]] : rhos;
    // build .156: Stata's notes under the table, and one of our own
    const ft = []; if (cor && m >= T) ft.push('Note: when the number of panels is greater than or equal to the number', '      of periods, results are based on a generalized inverse of a', '      singular matrix.');
    if (ncv + ncr + k >= N) ft.push('Note: you estimated at least as many quantities as you have observations.'); if (kept) ft.push('(the covariance matrix of the panels is singular: only ' + kept + ' of the ' + m + ' panels count;', ' Beck and Katz advise  xtpcse  with such data)'); if (ft.length) E.foot = ft;
    const F = D.dep + ' ~ ' + (Z.nocons ? '0 + ' : '') + this.ceRhs(D), q1 = x => this.cdRq(x);
    return this.xdFinish(s, E, cor && igls ? '# no R function iterates this estimator; without igls the log has the two-step one in R' : corr ? '# R has no function for this estimator; nlme::gls(' + F + ', data = df, correlation = corAR1(form = ~ ' + t + ' | ' + id + ')) is the maximum likelihood fit of a similar model' : cor ? 'm0 <- lm(' + F + ', data = df); X <- model.matrix(m0); y <- model.response(model.frame(m0)); u <- df[rownames(X), ]\nE <- tapply(residuals(m0), list(u$' + q1(t) + ', u$' + q1(id) + '), sum); ' + (kept ? 'S <- crossprod(E)/nrow(E); k <- c(' + keptAt.map(i => i + 1).join(', ') + ')   # the panels that the generalized inverse keeps\nW <- 0 * S; W[k, k] <- solve(S[k, k]); i <- as' : 'W <- solve(crossprod(E)/nrow(E)); i <- as') + '.integer(factor(u$' + q1(id) + '))\nO <- W[i, i] * outer(u$' + q1(t) + ', u$' + q1(t) + ', "=="); V <- solve(t(X) %*% O %*% X); b <- V %*% t(X) %*% O %*% y\ncbind(b, sqrt(diag(V)))' : igls && het ? 'm <- nlme::gls(' + F + ', data = df, weights = nlme::varIdent(form = ~ 1 | ' + id + '), method = "ML", na.action = na.omit); summary(m)   # its standard errors use N - k' : het ? 'm0 <- lm(' + F + ', data = df); g <- df[rownames(model.matrix(m0)), "' + id + '"]; df$w <- NA; df[rownames(model.matrix(m0)), "w"] <- 1/ave(residuals(m0)^2, g)\nm <- lm(' + F + ', data = df, weights = w)\nlmtest::coeftest(m, vcov = vcov(m)/sigma(m)^2, df = Inf)' : 'm <- lm(' + F + ', data = df)\nlmtest::coeftest(m, vcov = vcov(m)' + (nmk ? '' : ' * df.residual(m)/nobs(m)') + ', df = Inf)');
  }
  // the lower Cholesky factor, null when the matrix is not positive definite
  xdChol(A) { const n = A.length, L = Array.from({ length: n }, () => new Float64Array(n)); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let z = A[i][j]; for (let q = 0; q < j; q++) z -= L[i][q] * L[j][q]; if (i === j) { if (!(z > 1e-12 * A[i][i])) return null; L[i][i] = Math.sqrt(z); } else L[i][j] = z / L[j][j]; } return L; }

  // ---------- matrix list e(Sigma), e(b), e(V), e(rhomat) after xtpcse and xtgls ----------
  xdMatList(s) {
    const m = s.match(/^\w+\s+l(?:i(?:st?)?)?\s+e\(\s*(\w+)\s*\)\s*$/i); let e = null; if (m) { try { e = this.ceE(() => {}); } catch (er) { e = null; } } if (!m || !e || !e.xe || !e.sigma) return false;
    const nm = m[1], eq = Array.from({ length: e.xe.num.N_g }, (_, j) => '_ee' + (j ? j + 1 : '')), cn = e.cols.map(c => c.name); let A, rn, kn, sym = false;
    if (nm === 'Sigma') { if (eq.length > 400) throw new Error('e(Sigma) has ' + eq.length + ' rows: too many to print here'); A = e.sigma(); rn = kn = eq; sym = true; } else if (nm === 'V') { A = e.V; rn = kn = cn; sym = true; } else if (nm === 'b') { A = [e.b]; rn = ['y1']; kn = cn; } else if (nm === 'rhomat' && e.rhos && e.rhos.length) { A = [e.rhos]; rn = ['r1']; kn = e.rhos.map((_, j) => 'c' + (j + 1)); } else if (nm === 'beta' && e.beta0 && cn.length > 1) {   // build .157: the coefficients in standard deviations, without the constant
      const { X, y } = e.beta0, n = y.length, sd = f => { let a = 0, z = 0; for (let i = 0; i < n; i++) a += f(i); a /= n; for (let i = 0; i < n; i++) z += (f(i) - a) ** 2; return Math.sqrt(z); }, sy = sd(i => y[i]), js = e.cols.map((c, j) => j).filter(j => cn[j] !== '_cons'); let q = -1; const at = e.cols.map(c => c.omit ? -1 : ++q);
      A = [Float64Array.from(js, j => at[j] < 0 ? 0 : e.b[j] * sd(i => X[i][at[j]]) / sy)]; rn = ['r1']; kn = js.map(j => cn[j]);
    } else if (e.xe.mat[nm]) throw new Error('matrix list e(' + nm + ') is not available here (e(b), e(V), e(Sigma) and e(rhomat) are)'); else throw new Error('matrix e(' + nm + ') not found');
    const g = x => this.xdG10(x), w0 = Math.max(...rn.map(x => x.length)), out = ['', (sym ? 'symmetric ' : '') + 'e(' + nm + ')[' + A.length + ',' + A[0].length + ']'], w1 = Math.max(...kn.map((x, j) => Math.max(x.length, ...A.map((r, i) => sym && i < j ? 0 : g(r[j]).length)))) + 2, W = kn.map(() => w1);
    for (let a = 0; a < kn.length;) { let b = a, w = w0; while (b < kn.length && (b === a || w + W[b] <= 79)) w += W[b++]; if (a) out.push(''); out.push(' '.repeat(w0) + kn.slice(a, b).map((x, j) => x.padStart(W[a + j])).join('')); rn.forEach((l, i) => { if (sym && i < a) return; out.push(l.padStart(w0) + kn.slice(a, b).map((_, j) => sym && i < a + j ? '' : g(A[i][a + j]).padStart(W[a + j])).join('')); }); a = b; }
    return this.ceDone(s, out.join('\n'), nm === 'V' ? 'vcov(m)' : nm === 'b' ? 'coef(m)' : '# e(' + nm + ') of ' + e.cmd, '');
  }
  // GM26 console panel data end
