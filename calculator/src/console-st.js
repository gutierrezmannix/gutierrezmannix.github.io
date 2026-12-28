  // GM26 console st begin
  // Build .153: survival-time data in the console, as Stata 19 keeps and uses them. stset works out which records count
  // (_st, _d, _t, _t0, kept as variables, as in Stata) with if, weights, failure(event==numlist), id(), time0(), origin(),
  // enter(), exit() and scale(); every st command then uses those records and no others. sts list (by(), failure, cumhaz,
  // enter, risktable(), tmin(), tmax(), compare, adjustfor(), strata()), sts test (log-rank, Wilcoxon, Tarone–Ware, Peto,
  // Cox, trend, strata()), stcox (Breslow and Efron ties, strata(), tvc() texp(), robust and clustered
  // errors) and streg (six distributions, ancillary(), strata()) are computed here on (_t0, _t] records, with factor
  // variables, and leave Stata's e(). A .dta file that was saved stset is read as stset. Layouts: Stata 19's own logs.
  // Tests: tests/step6-tsst.test.mjs (the manual's examples and R's survival package).

  // ---------- the settings ----------
  // the setting in use: typed, or stored in the .dta file (its _dta characteristics); null when the data are not st
  cvSet() {
    const raw = this._raw; if (!raw) return null; const has = v => raw.names.includes(v);
    if (!raw.st && !raw.stOff && raw.chars && raw.chars._dta && raw.chars._dta._dta === 'st') {
      const c = raw.chars._dta, bd = String(c.st_bd || ''), fm = bd.match(/^(\w+)\s*==\s*(.+)$/), tx = k => String(c[k] || '').trim();
      if (tx('st_bt')) { const ex = tx('st_exit');
        raw.st = { t: tx('st_bt'), t0: tx('st_bt0'), d: fm ? fm[1] : bd, codes: fm ? fm[2].trim() : (tx('st_ev') || ''), id: tx('st_id'), origin: tx('st_orig'), enter: tx('st_enter'), exit: ex === 'failure' ? '' : ex, scale: Number(tx('st_s')) || 1, wt: tx('st_wt'), wv: tx('st_wv') || tx('st_w').replace(/^\[\w+=|\]$/g, ''), show: tx('st_show') !== 'noshow' }; }
    }
    return raw.st && ['_st', '_d', '_t', '_t0'].every(has) ? raw.st : null;
  }
  cvNeed() { const st = this.cvSet(); if (!st) throw new Error('data not st\n  use stset first:  stset time, failure(event)'); return st; }
  cvFailText(st) { return !st.d ? '1 (meaning all fail)' : st.d + (st.codes ? '==' + st.codes : ''); }
  cvScaleText(st) { return (st.origin || st.scale !== 1) ? '(' + st.t + (st.origin ? '-origin' : '') + ')' + (st.scale !== 1 ? '/' + this.cqNum(st.scale) : '') : st.t; }
  // the lines every st command prints first (stset, noshow turns them off)
  cvHead(st, off) {
    if (off || !st.show) return []; const L = (k, v) => k.padStart(20) + v;
    return ['', L('Failure _d: ', this.cvFailText(st)), L('Analysis time _t: ', this.cvScaleText(st)), ...(st.origin ? [L('Origin: ', st.origin)] : []), ...(st.enter ? [L('Enter on or after: ', st.enter)] : []), ...(st.exit ? [L('Exit on or before: ', st.exit)] : []), ...(st.id ? [L('ID variable: ', st.id)] : []), ...(st.wt ? [L('Weight: ', '[' + st.wt + '=' + st.wv + ']')] : [])];
  }
  cvCmdText(st) { return 'stset ' + st.t + (st.wt ? ' [' + st.wt + '=' + st.wv + ']' : '') + (() => { const o = [st.id ? 'id(' + st.id + ')' : '', st.d ? 'failure(' + this.cvFailText(st) + ')' : '', st.t0 ? 'time0(' + st.t0 + ')' : '', st.origin ? 'origin(' + st.origin + ')' : '', st.enter ? 'enter(' + st.enter + ')' : '', st.exit ? 'exit(' + st.exit + ')' : '', st.scale !== 1 ? 'scale(' + this.cqNum(st.scale) + ')' : '', st.show ? '' : 'noshow'].filter(Boolean); return o.length ? ', ' + o.join(' ') : ''; })(); }
  // a number as Stata's %9.0gc: seven digits, commas
  cvNum(v) { if (!Number.isFinite(v)) return '.'; const x = Number(v.toPrecision(7)); if (Number.isInteger(+v.toPrecision(10)) && Math.abs(v) < 1e9) return this.fmtN(+v.toPrecision(10)); const t = String(x); if (/e/.test(t)) return this.cqNum(x); const [a, b] = t.split('.'); return (Math.abs(x) < 1 ? a.replace(/0$/, '') : Number(a).toLocaleString('en-US')) + (b ? '.' + b : ''); }
  // rows in memory: a dropped row is not there (obsPos is null when nothing is set aside)
  cvIn() { const P = this.obsPos ? this.obsPos() : null; return P ? i => !!P.pos[i] : () => true; }
  // time [exp] of origin(), enter() and exit(), or varname==numlist: one time per record (NaN: does not say)
  cvTimeExp(txt, what, T) {
    let s = String(txt).trim(), m; const n = this._raw.n, out = new Float64Array(n); out.fill(NaN); let exp = '';
    const tm = s.match(/(?:^|\s)time\s+(.+)$/i); if (tm) { exp = tm[1].trim(); s = s.slice(0, tm.index).trim(); }
    const ev = new Float64Array(n); ev.fill(NaN); let hasEv = false;
    if ((m = s.match(/^([A-Za-z_]\w*)\s*==\s*(.+)$/))) { const v = this.cxVarFind(m[1]); if (!v) throw new Error('variable ' + m[1] + ' not found'); const set = this.cvCodes(m[2]), a = this.cvRaw(v); hasEv = true; for (let i = 0; i < n; i++) if (Number.isFinite(a[i]) ? set.nums.has(a[i]) : set.miss) ev[i] = T[i]; }
    else if (s && !exp) exp = s; else if (s) throw new Error(what + '() invalid: use ' + what + '(time exp) or ' + what + '(event==#)');
    const te = new Float64Array(n); te.fill(NaN);
    if (exp && exp !== '.') { const r = this.stataCond(exp, { values: true }); if (r.error) throw new Error(what + '(): ' + r.error); if (r.str) throw new Error(what + '() needs a number: ' + exp + ' is text'); for (let i = 0; i < n; i++) te[i] = Number.isFinite(r.vals[i]) ? r.vals[i] : NaN; }
    return { ev, te, hasEv, hasTe: !!exp && exp !== '.', never: exp === '.' };
  }
  cvCodes(nl) { const nums = new Set(); let miss = false; for (const t of String(nl).replace(/,/g, ' ').trim().split(/\s+/).filter(Boolean)) { if (t === '.') miss = true; else this.ceNumlist(t).forEach(x => nums.add(x)); } if (!nums.size && !miss) throw new Error('invalid numlist'); return { nums, miss }; }
  // a variable's stored numbers (Stata's stset reads what is in the data: no missing-code setting of the page applies)
  cvRaw(v) { const c = this._raw.cols[this._raw.names.indexOf(v)]; if (!c || c.k !== 'n') throw new Error('string variables not allowed in varlist;\n' + v + ' is a string variable'); return c.a; }
  // write variables into the data (made by stset, replaced when they are there)
  cvPut(list, label) {
    const raw = this._raw, E = this._E, ch = new Set(), old = list.map(q => raw.names.indexOf(q.name)).filter(i => i >= 0); this._snapT = 0; this.snap(label, old);
    raw.stype = raw.stype || {}; raw.vfmts = raw.vfmts || {};
    for (const q of list) { let i = raw.names.indexOf(q.name); if (i < 0) { raw.names.push(q.name); raw.labels.push(q.label || ''); raw.cols.push(null); i = raw.names.length - 1; } raw.cols[i] = { k: 'n', a: q.a }; raw.stype[q.name] = q.ty || 'double'; raw.vfmts[q.name] = q.fmt || (q.ty === 'byte' ? '%8.0g' : '%10.0g'); if (raw.vlabs) delete raw.vlabs[q.name]; ch.add(q.name); }
    const by = new Map(this.state.cols.map(c => [c.name, c])); this._dataRev = (this._dataRev || 0) + 1; this.clearMemo();
    this.setState({ cols: raw.names.map((n, i) => !ch.has(n) && by.has(n) ? Object.assign({}, by.get(n), { idx: i }) : Object.assign(E.profileCol(raw, i, false), { idx: i })), dver: (this.state.dver || 0) + 1 });
  }

  // ---------- stset ----------
  cvStset(s, w0) {
    const raw = this._raw, ci = this.cxTopComma(s), opt = ci >= 0 ? s.slice(ci + 1) : ''; let body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '');
    const OL = this.ceOptList(opt), abb = (k, full, min) => full.startsWith(k) && k.length >= min;
    let wt = '', wv = ''; { const wm = body.match(/\[\s*(\w+)\s*=\s*([^\]]+)\]/); if (wm) { const k = wm[1].toLowerCase(); wt = /^f/.test(k) || k === 'w' || k === 'weight' ? 'fweight' : /^p/.test(k) ? 'pweight' : /^i/.test(k) ? 'iweight' : ''; if (!wt) throw new Error(k + 's not allowed'); wv = this.ceWtVar(wm[2]); body = body.replace(wm[0], ' '); } }
    const inm = this.ceInMask(' ' + body); if (inm) body = (' ' + body).replace(inm.text, ' ');
    let ifs = ''; { const im = body.match(/(?:^|\s+)if\s+(.+)$/); if (im) { ifs = im[1].trim(); body = body.slice(0, im.index); } }
    const toks = body.trim().split(/\s+/).filter(Boolean);
    if (!toks.length) {   // stset alone (or st) shows the setting; noshow, show and clear change it
      if (OL.some(o => o.k === 'clear')) { const st = this.cvSet(); raw.st = null; raw.stOff = true; const gone = ['_st', '_d', '_t', '_t0'].filter(v => st && raw.names.includes(v)); if (gone.length) { this.snap('stset, clear'); gone.forEach(v => this.deleteCol(v, { quiet: true })); } return this.ceDone(s, '', '# no survival setting', ''); }
      const st = this.cvSet(); if (!st) return this.ceFail('data not st\n  use stset first:  stset time, failure(event)');
      const bad = OL.find(o => !/^(noshow|show|nocmd|notable)$/.test(o.k)); if (bad) return this.ceFail('option ' + bad.k + (bad.v === true ? '' : '()') + ' needs the time variable: stset time, …');
      if (OL.some(o => /show$/.test(o.k))) { st.show = !OL.some(o => o.k === 'noshow'); return this.ceDone(s, '', '# display only', ''); }
      const r = this.cvWork(st, null); return this.ceDone(s, ['-> ' + this.cvCmdText(st), '', ...r.text].join('\n'), this.cvSurvR(st), '');
    }
    if (toks.length > 1) return this.ceFail(toks.length === 2 && this.cxVarFind(toks[1]) ? 'too many variables specified: the event goes in failure(), as in  stset ' + toks[0] + ', failure(' + toks[1] + ')' : 'too many variables specified');
    const t = this.cxVarFind(toks[0]); if (!t) return this.ceFail('variable ' + toks[0] + ' not found');
    const st = { t, t0: '', d: '', codes: '', id: '', origin: '', enter: '', exit: '', scale: 1, wt, wv, show: true, keep: ifs };
    const cleanT = x => String(x).trim().replace(/\s*==\s*/g, '==').replace(/\s+/g, ' ');
    for (const o of OL) { const k = o.k, v = o.v === true ? '' : String(o.v).trim(), need = what => { if (!v) throw new Error('option ' + what + '() needs a value'); };
      if (abb(k, 'failure', 1)) { if (!v) return this.ceFail('add the event:  stset ' + t + ', failure(event)   (the event variable is 1 for a failure, 0 for censored)'); const m = cleanT(v).match(/^([A-Za-z_]\w*)(?:==(.+))?$/); if (!m) return this.ceFail('failure() takes  failure(event)  or  failure(event==1 2)'); st.d = this.cxVarFind(m[1]); if (!st.d) return this.ceFail('variable ' + m[1] + ' not found'); st.codes = m[2] ? m[2].trim() : ''; if (st.codes) this.cvCodes(st.codes); }
      else if (k === 'id') { need('id'); st.id = this.cxVarFind(v); if (!st.id) return this.ceFail('variable ' + v + ' not found'); }
      else if (k === 't0' || abb(k, 'time0', 4)) { need('time0'); st.t0 = this.cxVarFind(v); if (!st.t0) return this.ceFail('variable ' + v + ' not found'); }
      else if (abb(k, 'origin', 1)) { need('origin'); st.origin = cleanT(v); }
      else if (abb(k, 'enter', 2)) { need('enter'); st.enter = cleanT(v); }
      else if (abb(k, 'exit', 2)) { need('exit'); st.exit = /^f(a|ai|ail|ailu|ailur|ailure)?$/i.test(v) ? '' : cleanT(v); }
      else if (abb(k, 'scale', 2)) { const x = this.cqEval(v), sc = x.err ? NaN : x.v; if (!(sc > 0)) return this.ceFail('scale() takes a positive number'); st.scale = sc; }
      else if (k === 'noshow') st.show = false; else if (k === 'show' || k === 'nocmd' || k === 'notable') { /* the default */ }
      else return this.ceFail(/^(if|ever|never|after|before)$/.test(k) ? 'stset, ' + k + '() is not available here. Nothing was set. (stset ' + t + ' if … selects records before the times are worked out.)' : 'option ' + k + (o.v === true ? '' : '()') + ' not allowed'); }
    const mk = ifs || inm ? this.cvMask(ifs, inm) : null, r = this.cvWork(st, mk);
    this.cvPut([{ name: '_st', a: r.S, ty: 'byte' }, { name: '_d', a: r.D, ty: 'byte' }, { name: '_t', a: r.T, ty: 'double' }, { name: '_t0', a: r.T0, ty: 'double' }], 'stset');
    raw.st = st; raw.stOff = false; this._cvDist = this._cvDist || '';
    return this.ceDone(s, r.text.join('\n'), this.cvSurvR(st, ifs), '');
  }
  cvSurvR(st, ifs) {
    const q = x => 'df$' + this.cdRq(x), T = v => { const m = /^(?:time\s+)?([\w.+-]+)$/i.exec(String(v).trim()); return !m ? null : Number.isFinite(Number(m[1])) ? m[1] : this._raw.names.includes(m[1]) ? q(m[1]) : null; }, L = ['library(survival)'], or = st.origin ? T(st.origin) : '', en = st.enter ? T(st.enter) : '', ex = st.exit ? (/^time\s+\.$/.test(st.exit) ? '' : T(st.exit)) : '';
    if (or === null || en === null || ex === null) return '# in R: the analysis times of stset with origin(), enter() or exit() on an event are worked out here; save the data (_t0, _t, _d, _st) and use  subset(df, `_st` == 1)';
    L.push('t <- as.numeric(' + q(st.t) + '); d <- ' + (st.d ? (st.codes ? 'as.integer(' + q(st.d) + ' %in% c(' + st.codes.replace(/\s+/g, ', ').replace(/\//g, ':') + '))' : 'as.integer(!is.na(' + q(st.d) + ') & ' + q(st.d) + ' != 0)') : 'rep(1L, nrow(df))') + (st.d ? '' : '   # every record fails'));
    L.push('ok <- !is.na(t)' + (ifs ? ' & with(df, ' + this.ckRCond(ifs) + ') %in% TRUE' : '') + (st.id ? ' & !is.na(' + q(st.id) + ')' : '') + (st.wv ? ' & ' + q(st.wv) + ' %in% ' + q(st.wv) + '[' + q(st.wv) + ' > 0]' : '') + (st.t0 ? ' & !is.na(' + q(st.t0) + ')' : ''));
    L.push(st.t0 ? 't0 <- as.numeric(' + q(st.t0) + ')' : 't0 <- rep(0, nrow(df))');
    if (st.id) { L.push('i <- which(ok); i <- i[order(' + q(st.id) + '[i], t[i])]' + (st.t0 ? '' : '; t0[i] <- c(0, head(t[i], -1)) * duplicated(' + q(st.id) + '[i])   # a record starts where the one before it ended')); if (!st.exit) L.push('ok[i[ave(d[i], ' + q(st.id) + '[i], FUN = function(x) cumsum(x) - x) > 0]] <- FALSE   # nothing after the first failure'); }
    if (or) L.push('t0 <- pmax(t0, ' + or + ')'); if (en) L.push('t0 <- pmax(t0, ' + en + ')'); if (ex) L.push('d[ok & t > ' + ex + '] <- 0L; t <- pmin(t, ' + ex + ')');
    const sh = x => (or ? '(' + x + ' - ' + or + ')' : x) + (st.scale !== 1 ? ' / ' + st.scale : '');
    L.push('ok <- ok & t > t0; df$`_st` <- as.integer(ok); df$`_d` <- ifelse(ok, d, NA); df$`_t` <- ifelse(ok, ' + sh('t') + ', NA); df$`_t0` <- ifelse(ok, ' + sh('t0') + ', NA)');
    const w = st.wt === 'fweight' ? this.cdRq(st.wv) : ''; L.push('with(subset(df, `_st` == 1), c(' + (st.id ? 'subjects = length(unique(' + this.cdRq(st.id) + ')), ' : '') + 'obs = ' + (w ? 'sum(' + w + ')' : 'length(`_t`)') + ', failures = sum(' + (w ? w + ' * ' : '') + '`_d`), at_risk = sum(' + (w ? w + ' * (`_t` - `_t0`)' : '`_t` - `_t0`') + '), last_exit = max(`_t`)))');
    return L.join('\n');
  }
  // R: the records in use, and the ending of a Cox or parametric survival model
  cvSubR(ifs) { return 'subset(df, `_st` == 1' + (ifs ? ' & ' + this.ckRCond(ifs) : '') + ')'; }
  cvTailR(e) {
    if (e.cmd === 'stcox' && e.wtype === 'fweight' && e.vce !== 'cluster' && e.cv && e.cv.ties !== 'efron') e.fwx = true;   // the rows repeated (crFwSplit)
    const c = e.cv, lvl = e.level || 95, rob = e.vce !== 'oim', d = 'd <- ' + 'model.frame(m)', n = e.cols.filter(x => x.parts && x.parts.length && !x.omit && (!x.eq || x.eq === 'tvc')).length, out = [], ty = '(N <- length(unique(' + (e.clv ? 'expand.model.frame(m, ~ ' + this.cdRq(e.clv[0]) + ', na.expand = TRUE)$' + this.cdRq(e.clv[0]) : 'seq_len(m$n)') + ')))';
    if (e.cmd === 'stcox') { out.push(rob ? 'N <- ' + (e.G && e.G[0] ? e.G[0] : 'm$n') + '; V <- vcov(m) * N / (N - 1)   # Stata\'s robust standard errors have this factor' : 'V <- vcov(m)', this.crTab('coef(m)', 'sqrt(diag(V))', lvl, 0, e.eform ? 'HR' : ''));
      out.push(rob ? 'W <- sum(coef(m) * solve(V, coef(m))); c(ll = m$loglik[2], Wald = W, p = pchisq(W, ' + n + ', lower.tail = FALSE))' : 'LR <- 2 * diff(m$loglik); c(ll = m$loglik[2], LR = LR, p = pchisq(LR, ' + n + ', lower.tail = FALSE))', (e.cols.some(x => x.eq === 'tvc') ? 'd <- df[df$`_st` == 1, ]; d <- d[complete.cases(d[c(' + [...new Set(e.cols.flatMap(x => (x.parts || []).map(p => p.v)))].map(v => JSON.stringify(v)).join(', ') + ')]), ]; with(d, c(failures = sum(`_d`), at_risk = sum(`_t` - `_t0`)))' : e.wtype === 'fweight' && !e.fwx ? 'with(as.data.frame(unclass(m$y)), c(failures = sum(m$weights * status), at_risk = sum(m$weights * (stop - start))))' : 'with(as.data.frame(unclass(m$y)), c(failures = sum(status), at_risk = sum(stop - start)))')); }
    return out.join('\n');
  }
  cvMask(ifs, inm) { const mk = Uint8Array.from(this.ceIfMask(ifs, null)); if (inm) for (let i = 0; i < mk.length; i++) mk[i] &= inm.mk[i]; return mk; }
  // the records in use and their analysis times, worked out as [ST] stset describes, with the summary it prints
  cvWork(st, mk) {
    const raw = this._raw, n = raw.n, inM = this.cvIn(), T = Float64Array.from(this.cvRaw(st.t)), ida = st.id ? this.ceFac(st.id).a : null, W = st.wv ? this.cvRaw(st.wv) : null, da = st.d ? this.cvRaw(st.d) : null, cd = st.codes ? this.cvCodes(st.codes) : null, t0a = st.t0 ? this.cvRaw(st.t0) : null;
    const S = new Float64Array(n), D = new Float64Array(n), TT = new Float64Array(n), T0 = new Float64Array(n); [S, D, TT, T0].forEach(a => a.fill(NaN));
    const fails = i => !da ? 1 : cd ? (Number.isFinite(da[i]) ? cd.nums.has(da[i]) : cd.miss) ? 1 : 0 : Number.isFinite(da[i]) && da[i] !== 0 ? 1 : 0;
    const why = new Map(), put = (k, i) => { if (!why.has(k)) why.set(k, 0); why.set(k, why.get(k) + 1); S[i] = 0; };
    let total = 0; const live = [];
    for (let i = 0; i < n; i++) { if (!inM(i)) continue; total++;
      if (mk && !mk[i]) { put('ignored at outset because of if exp', i); continue; }
      if (ida && !this.ceOk(ida[i])) { put('ignored because ' + st.id + ' missing', i); continue; }
      if (!Number.isFinite(T[i])) { put('event time missing (' + st.t + '>=.)|P', i); continue; }
      if (W && !(W[i] > 0)) { put('weights invalid|P', i); continue; }
      if (t0a && !Number.isFinite(t0a[i])) { put('entry time missing (' + st.t0 + '>=.)|P', i); continue; }
      if (t0a && t0a[i] >= T[i]) { put('entry on or after exit (' + st.t0 + '>=' + st.t + ')|P', i); continue; }
      live.push(i); }
    if (W && st.wt === 'fweight') for (const i of live) if (W[i] !== Math.round(W[i])) throw new Error('may not use noninteger frequency weights');
    const O = st.origin && !/^min$/i.test(st.origin) ? this.cvTimeExp(st.origin, 'origin', T) : null, N = st.enter ? this.cvTimeExp(st.enter, 'enter', T) : null, X = st.exit ? this.cvTimeExp(st.exit, 'exit', T) : null;
    let mn = Infinity; if (/^min$/i.test(st.origin)) for (const i of live) if (T[i] < mn) mn = T[i];
    const groups = new Map(); live.forEach((i, k) => { const g = ida ? ida[i] : k; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(i); });
    const least = (a, g) => { let m = NaN; for (const i of g) if (Number.isFinite(a[i]) && !(a[i] >= m)) m = a[i]; return m; };
    const late = (q, g) => { if (!q) return -Infinity; const e = q.hasEv ? least(q.ev, g) : -Infinity, x = q.hasTe ? least(q.te, g) : -Infinity; return Number.isNaN(e) || Number.isNaN(x) ? NaN : Math.max(e, x); };   // the later of the two; NaN: it never happens
    for (const g of groups.values()) {
      if (ida) g.sort((a, b) => T[a] - T[b] || a - b);
      if (W && ida && g.some(i => W[i] !== W[g[0]])) throw new Error('weights are not constant within ' + st.id + '; nothing was set');
      const o = st.origin ? (O ? late(O, g) : mn - 1) : 0, en = N ? late(N, g) : -Infinity;
      let xt = Infinity; if (X && !X.never) { const e = X.hasEv ? least(X.ev, g) : NaN, x = X.hasTe ? least(X.te, g) : NaN; xt = Math.min(Number.isNaN(e) ? Infinity : e, Number.isNaN(x) ? Infinity : x); }
      let prev = -Infinity, dead = false;
      for (const i of g) {
        if (Number.isNaN(o) || Number.isNaN(en)) { put('ignored because never entered', i); continue; }
        if (ida && T[i] === prev) { put('multiple records at same instant|P|(' + st.t + '[_n-1]==' + st.t + ')', i); continue; }
        if (ida && t0a && t0a[i] < prev) { put('overlapping records|P|(' + st.t + '[_n-1]>' + st.t0 + ')', i); continue; }
        const b0 = t0a ? t0a[i] : prev, lo = Math.max(b0, o, en); prev = T[i];
        if (!(T[i] > lo)) { put(T[i] <= o && st.origin && !(N && en > o) ? 'observation~ on or before origin()' : 'observation~ on or before enter()', i); continue; }
        if (dead) { put('observation^ on or after (first) failure', i); continue; }
        if (lo >= xt) { put('observation^ on or after exit', i); continue; }
        let end = T[i], f = fails(i); if (end > xt) { end = xt; f = 0; }
        S[i] = 1; TT[i] = (end - o) / st.scale; T0[i] = (lo - o) / st.scale; D[i] = f; if (!Number.isFinite(T0[i])) T0[i] = 0; if (f && !st.exit) dead = true;
      }
    }
    // the summary
    let nIn = 0, nf = 0, risk = 0, e0 = Infinity, last = -Infinity, wsum = 0; const subj = new Set(), fw = st.wt === 'fweight', perSub = new Map();
    for (let i = 0; i < n; i++) { if (S[i] !== 1) continue; nIn++; const w = fw ? W[i] : 1; wsum += w; if (ida) { subj.add(ida[i]); perSub.set(ida[i], (perSub.get(ida[i]) || 0) + 1); } nf += w * D[i]; risk += w * (TT[i] - T0[i]); if (T0[i] < e0) e0 = T0[i]; if (TT[i] > last) last = TT[i]; }
    const f = v => this.cvNum(v).padStart(11), rule = '-'.repeat(74), L = (k, v) => (k + ':').padStart(23) + ' ' + v, multi = !!st.exit;
    const text = ['Survival-time data settings', '', ...(st.id ? [L('ID variable', st.id)] : []), L('Failure event', !st.d ? '(assumed to fail at time=' + st.t + ')' : st.codes ? st.d + '==' + st.codes : st.d + '!=0 & ' + st.d + '<.'),
      L('Observed time interval', '(' + (st.t0 ? st.t0 : st.id ? st.t + '[_n-1]' : st.origin ? 'origin' : '0') + ', ' + st.t + ']'), ...(st.enter ? [L('Enter on or after', st.enter)] : []), L('Exit on or before', st.exit || 'failure'),
      ...(st.origin || st.scale !== 1 ? [L('Time for analysis', '(time' + (st.origin ? '-origin' : '') + ')' + (st.scale !== 1 ? '/' + this.cqNum(st.scale) : ''))] : []), ...(st.origin ? [L('Origin', st.origin)] : []), ...(st.wt ? [L('Weight', '[' + st.wt + '=' + st.wv + ']')] : []), ...(st.keep ? ['      Keep observations ', L('if exp', st.keep)] : []), '', rule, f(total) + '  total observations'];
    const keys = [...why.keys()]; if (!keys.length) text.push(f(0) + '  exclusions');
    for (const k of keys) { const one = why.get(k) === 1, [a, p, b] = k.replace('~', one ? ' ends' : 's end').replace('^', one ? ' begins' : 's begin').split('|'); const l = f(why.get(k)) + '  ' + a;   // build .154: 1  observation ends …
      text.push(p ? l.padEnd(60) + 'PROBABLE ERROR' : l); if (b) text.push(' '.repeat(13) + b); }
    text.push(rule, f(nIn) + (fw ? '  physical observations remaining, equal to' : '  observations remaining, representing')); if (fw) text.push(f(wsum) + '  weighted observations, representing'); if (!nIn) text.push('');
    if (ida) text.push(f(subj.size) + '  subjects');
    text.push(f(nf) + '  failures in ' + (ida ? (multi ? 'multiple' : 'single') + '-failure-per-subject data' : 'single-record/single-failure data'), f(risk) + '  total analysis time at risk and under observation',
      ' '.repeat(48) + 'At risk from t = ' + this.cvNum(0).padStart(9), ' '.repeat(37) + 'Earliest observed entry t = ' + this.cvNum(nIn ? e0 : NaN).padStart(9), ' '.repeat(42) + 'Last observed exit t = ' + this.cvNum(nIn ? last : NaN).padStart(9));
    return { S, D, T: TT, T0, text, nIn };
  }
  // the records a command uses: _st == 1, in memory, and its if and in
  cvRows(mk) {
    const st = this.cvNeed(), raw = this._raw, S = this.cvRaw('_st'), T = this.cvRaw('_t'), T0 = this.cvRaw('_t0'), D = this.cvRaw('_d'), W = st.wv ? this.cvRaw(st.wv) : null, inM = this.cvIn(), rows = [];
    for (let i = 0; i < raw.n; i++) if (S[i] === 1 && inM(i) && (!mk || mk[i]) && Number.isFinite(T[i])) rows.push(i);
    return { st, rows, T, T0, D, W, S };
  }

  // ---------- Kaplan–Meier and Nelson–Aalen ----------
  // every time a record ends or begins: at risk, failures, lost, entered, S(t) with Greenwood's error, H(t); w: weights
  cvCurve(rows, R) {
    const w = i => R.W && R.st.wt !== 'pweight' ? R.W[i] : R.W ? R.W[i] : 1, ev = new Map(), at = t => { let q = ev.get(t); if (!q) ev.set(t, q = { t, d: 0, c: 0, e: 0 }); return q; };
    for (const i of rows) { const q = at(R.T[i]); if (R.D[i]) q.d += w(i); else q.c += w(i); at(R.T0[i]).e += w(i); }
    const L = [...ev.values()].sort((a, b) => a.t - b.t); let n = 0, S = 1, v = 0, H = 0, vH = 0, ls = 0;
    for (const q of L) { q.n = n; if (q.d > 0) { S *= (n - q.d) / n; v += n > q.d ? q.d / (n * (n - q.d)) : NaN; ls += Math.log((n - q.d) / n); H += q.d / n; vH += q.d / (n * n); } if (S < 1e-14) S = 0; q.S = S; q.v = v; q.ls = ls; q.H = H; q.vH = vH; n += q.e - q.d - q.c; if (Math.abs(n) < 1e-9) n = 0; }
    return L;
  }
  // the function a table shows at a point of the curve: [value, std. error, lower, upper]
  cvFun(q, kind, z) {
    if (kind === 'cumhaz') { const H = q.H, se = Math.sqrt(q.vH), p = se / H; return H > 0 ? [H, se, H * Math.exp(-z * p), H * Math.exp(z * p)] : [0, NaN, NaN, NaN]; }
    const S = q.S; if (!(S > 0 && S < 1)) return kind === 'failure' ? [1 - S, NaN, NaN, NaN] : [S, NaN, NaN, NaN];
    const sg = Math.sqrt(q.v) / Math.abs(q.ls), lo = S ** Math.exp(z * sg), hi = S ** Math.exp(-z * sg), se = S * Math.sqrt(q.v); return kind === 'failure' ? [1 - S, se, 1 - hi, 1 - lo] : [S, se, lo, hi];
  }
  // groups of by() or strata(), in code order: [{ label, key: [codes], rows }]
  cvGroups(vars, rows) {
    const F = vars.map(v => this.ceFac(v)), by = new Map(); for (const i of rows) { const c = F.map(f => f.a[i]); if (c.some(x => !this.ceOk(x))) continue; const k = c.join('\u0001'); let g = by.get(k); if (!g) by.set(k, g = { key: c, rows: [] }); g.rows.push(i); }
    const cmp = (a, b) => { for (let j = 0; j < a.key.length; j++) { const x = a.key[j], y = b.key[j]; if (x !== y) return typeof x === 'number' && typeof y === 'number' ? x - y : String(x) < String(y) ? -1 : 1; } return 0; };
    return [...by.values()].sort(cmp).map(g => Object.assign(g, { labs: g.key.map((c, j) => this.ceLevLab(vars[j], c)) }));
  }
  cvVars(txt, what) { const L = this.cxVarlist(String(txt || '')); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); if (!L.vars.length) throw new Error(what + '() needs a variable'); return L.vars; }
  // a numlist with to: 10 40 to 170, 0 5 10 to 100 200 (the step is the one before to)
  cvNumTo(txt) { const t = String(txt).replace(/,/g, ' ').trim().split(/\s+/), out = []; for (let k = 0; k < t.length; k++) { if (/^(to|:)$/i.test(t[k])) { const b = Number(t[++k]), a = out[out.length - 1], st = a - out[out.length - 2]; if (!(st > 0) || !Number.isFinite(b)) throw new Error('invalid numlist'); for (let x = a + st, j = 1; x <= b + 1e-9 * st; j++, x = +(a + (j + 0) * st).toPrecision(12)) out.push(x); } else this.ceNumlist(t[k]).forEach(x => out.push(x)); } return [...new Set(out)].sort((a, b) => a - b); }
  cvStsList(s, sp, OL) {
    const get = (full, min) => this.ceOptGet(OL, full, min), known = [['by', 2], ['level', 1], ['failure', 1], ['survival', 1], ['cumhaz', 2], ['na', 2], ['enter', 2], ['noshow', 4], ['risktable', 4], ['at', 2], ['tmin', 4], ['tmax', 4], ['compare', 1], ['adjustfor', 3], ['strata', 3], ['atrisk0', 7]];
    const bad = OL.find(o => !known.some(([f, m]) => f.startsWith(o.k) && o.k.length >= m)); if (bad) throw new Error(/^sav/.test(bad.k) ? 'sts list, saving() is not available here. Nothing was run.' : 'option ' + bad.k + (bad.v === true ? '' : '()') + ' not allowed');
    if (sp.toks.length) throw new Error('sts list takes no variables; groups go in by()');
    const R = this.cvRows(sp.ifs || sp.inm ? this.cvMask(sp.ifs, sp.inm) : null), st = R.st; if (!R.rows.length) throw new Error('no observations');
    const lv = this.ceLevelOf({ OL }), z = this._E.critInv(1 - lv / 100, 0), kind = get('cumhaz', 2) !== undefined || get('na', 2) !== undefined ? 'cumhaz' : get('failure', 1) !== undefined ? 'failure' : 'survival', enter = get('enter', 2) !== undefined, comp = get('compare', 1) !== undefined;
    const byT = get('by', 2), strT = get('strata', 3), adj = get('adjustfor', 3), rt = get('risktable', 4), RI = v => (v === undefined ? NaN : Number(v)), tmin = RI(get('tmin', 4)), tmax = RI(get('tmax', 4));
    if (byT !== undefined && strT !== undefined) throw new Error('by() and strata() may not be combined'); if (strT !== undefined && adj === undefined) throw new Error('strata() requires adjustfor()'); if (adj !== undefined && kind === 'cumhaz') throw new Error('adjustfor() is not available with cumhaz');
    const gv = byT !== undefined ? this.cvVars(byT, 'by') : strT !== undefined ? this.cvVars(strT, 'strata') : [], groups = gv.length ? this.cvGroups(gv, R.rows) : [{ labs: [], rows: R.rows }]; if (comp && !gv.length) throw new Error('compare requires by() or strata()');
    if (!groups.length) throw new Error('no observations'); let A = null; if (adj !== undefined) { A = this.cvAdjust(adj, R, groups, strT !== undefined); }
    groups.forEach((g, k) => { g.L = this.cvCurve(g.rows, R); if (A) g.L.forEach(q => { q.S = A.S[k](q.t); }); });
    const times = R.rows.map(i => R.T[i]), tLast = times.reduce((m, x) => Math.max(m, x), -Infinity), tFirst = times.reduce((m, x) => Math.min(m, x), Infinity), at = (L, t) => { let q = null; for (const x of L) { if (x.t > t) break; q = x; } return q; }, zero = { t: 0, n: 0, d: 0, c: 0, e: 0, S: 1, H: 0, v: 0, ls: 0, vH: 0 };
    // build .154: a time as Stata's %6.0g shows it: 4 digits (49.254 → 49.25), 9.7e+04 from 10000 on
    const TF = t => Math.abs(t) >= 9999.5 ? (() => { const e = Math.floor(Math.log10(Math.abs(t)) + 1e-12), m = Math.round(t / 10 ** (e - 1) + 1e-9) / 10; return (m >= 10 ? (m / 10).toFixed(1) + 'e+' + String(e + 1).padStart(2, '0') : m.toFixed(1) + 'e+' + String(e).padStart(2, '0')); })() : this.cqNum(+t.toPrecision(4));
    const pts = N => { const lo = Number.isFinite(tmin) ? tmin : tFirst, hi = Number.isFinite(tmax) ? tmax : tLast; let step = (hi - lo) / (N - 2); if (step >= 1) step = Math.floor(step); const a = step >= 1 ? Math.floor(lo) : lo, w = []; for (let k = 0; k < 4 * N; k++) { const x = +(a + k * step).toPrecision(10); w.push(x); if (x >= hi || !(step > 0)) break; } return w; };
    const title = (A ? (strT !== undefined ? 'Stratified covariate-adjusted ' : 'Covariate-adjusted ') : kind === 'cumhaz' ? 'Nelson–Aalen ' : 'Kaplan–Meier ') + (kind === 'cumhaz' ? 'cumulative hazard function' : kind === 'failure' ? 'failure function' : 'survivor function');
    const out = [...this.cvHead(st, get('noshow', 4) !== undefined), '', title, ...(gv.length ? [(strT !== undefined ? 'Strata' : 'By') + ' variable' + (gv.length > 1 ? 's' : '') + ': ' + gv.join(' ')] : []), ...(A ? ['Adjusted for: ' + A.text] : []), ''], pr = (v, w) => (Number.isFinite(v) ? v.toFixed(4) : '.').padStart(w), P = (v, w) => String(v).padStart(w);
    let want = rt !== undefined && rt !== true ? this.cvNumTo(rt) : null; const rf = (st.wt === 'pweight' || !!A);
    if (want && want[want.length - 1] > tLast) throw new Error('maximum number in risktable(numlist) should be less than or equal to ' + this.cqNum(+tLast.toPrecision(7)));
    // build .154: at(), which Stata 19 still takes, with its own table: the number at risk at the last time up to each point
    const atO = get('at', 2); let atL = null; if (atO !== undefined) { if (want) throw new Error('options at() and risktable() may not be combined'); atL = this.cvNumTo(atO === true ? '' : atO); if (atL.length === 1 && atL[0] >= 3 && Number.isInteger(atL[0])) atL = pts(atL[0]); if (!atL.length || atL.some(x => !Number.isFinite(x))) throw new Error('at() invalid'); }
    const fw0 = kind === 'cumhaz' ? ['Cumulative', 'hazard'] : [kind === 'failure' ? 'Failure' : 'Survivor', 'function'];
    if (comp) {
      if (atO !== undefined) want = atL; if (!want) want = pts(10);
      const lab = groups.map(g => g.labs.join(' ').slice(0, 9)), rule = '-'.repeat(12 + 11 * groups.length); out.push(this.abbr(gv.join(' '), 12).padEnd(12) + lab.map(l => P(l, 11)).join(''), rule);
      want.forEach((t, k) => out.push((k ? '    ' : 'Time') + P(this.cqNum(+t.toPrecision(7)), 8) + groups.map(g => { const last = g.L[g.L.length - 1].t, q = t > last ? null : at(g.L, t) || zero; return pr(q ? this.cvFun(q, kind, z)[0] : NaN, 11); }).join('')));
      out.push(rule); return this.ceDone(s, out.join('\n'), this.cvKmR(gv, sp.ifs, lv, { kind, want, A }), title);
    }
    // the name of a group: a value label alone, else variable=value
    const gname = g => gv.map((v, j) => g.labs[j] !== String(g.key[j]) && typeof g.key[j] === 'number' ? g.labs[j] : v + '=' + g.labs[j]).join(' ') + ' ';
    if (atL) {
      out.push(P('Beg.', 18) + P(fw0[0], 21) + (rf ? '' : P('Std.', 10)), '    Time     total     Fail' + P(fw0[1], 12) + (rf ? '' : P('error', 10) + ('[' + +lv + '% conf. int.]').padStart(21)), '-'.repeat(rf ? 39 : 70));
      for (const g of groups) { if (gv.length) out.push(gname(g)); let pv = 0; const last = g.L[g.L.length - 1].t; for (const t of atL) { const q = at(g.L, t) || Object.assign({}, zero, { n: g.rows.length }), f = t > last ? [NaN, NaN, NaN, NaN] : this.cvFun(q, kind, z), d = g.L.reduce((a, x) => a + (x.t > pv && x.t <= t ? x.d : 0), 0); pv = t; out.push(P(TF(t), 8) + P(this.cvNum(t > last ? 0 : q.n), 10) + P(this.cvNum(d), 9) + pr(f[0], 12) + (rf ? '' : pr(f[1], 10) + pr(f[2], 11) + pr(f[3], 10))); } }
      out.push('-'.repeat(rf ? 39 : 70), 'Note: ' + ({ cumhaz: 'Cumulative hazard', failure: 'Failure' }[kind] || 'Survivor') + ' function is calculated over full data and evaluated at', '      indicated times; it is not calculated from aggregates shown at left.'); return this.ceDone(s, out.join('\n'), this.cvKmR(gv, sp.ifs, lv, { kind, want: atL, A }), title);
    }
    const net = !enter && (gv.length > 0 || R.rows.some(i => R.T0[i] > 0)), hw = enter ? 7 : 0, fw = kind === 'cumhaz' ? ['Cumulative', 'hazard'] : [kind === 'failure' ? 'Failure' : 'Survivor', 'function'];
    out.push(P('At', 15) + (net ? P('Net', 14) : P('', 14)) + P('', hw) + P(fw[0], 12) + (rf ? '' : P('Std.', 10)), '  Time     risk   Fail' + (net ? '   lost' : '   Lost') + (enter ? '  Enter' : '') + P(fw[1], 12) + (rf ? '' : P('error', 10) + ('[' + +lv + '% conf. int.]').padStart(21)), '-'.repeat((rf ? 41 : 72) + hw));
    const num = v => this.cvNum(v), row = (t, q, n, d, c, e) => { const f = q ? this.cvFun(q, kind, z) : [NaN, NaN, NaN, NaN]; const ts = TF(t); out.push((ts.length > 6 ? ' ' + ts : P(ts, 6)) + P(num(n), 9) + P(num(d), 7) + P(num(net ? c - e : c), 7) + (enter ? P(num(e), 7) : '') + pr(f[0], 12) + (rf ? '' : pr(f[1], 10) + pr(f[2], 11) + pr(f[3], 10))); };
    for (const g of groups) {
      if (gv.length) out.push(gname(g));
      if (!want) { for (const q of g.L) { if (q.t === 0 && !enter && !(q.d || q.c)) continue; if ((Number.isFinite(tmin) && q.t < tmin) || (Number.isFinite(tmax) && q.t > tmax)) continue; row(q.t, q, q.n, q.d, q.c, q.e); } continue; }
      const last = g.L[g.L.length - 1].t, cap = Number.isFinite(tmax) ? tmax : Infinity;
      want.forEach((t, k) => { const nx = k + 1 < want.length ? want[k + 1] : Infinity, I = g.L.filter(q => q.t >= t && q.t < nx && q.t <= cap), sum = f => I.reduce((a, q) => a + q[f], 0); let nr = 0; for (const i of g.rows) if (R.T0[i] < t && R.T[i] >= t) nr += R.W && st.wt !== 'pweight' ? R.W[i] : 1; row(t, t > last ? null : at(g.L, t) || zero, t === 0 && get('atrisk0', 7) !== undefined ? (g.L[0].t === 0 ? g.L[0].e : 0) : nr, sum('d'), sum('c'), sum('e')); });
    }
    out.push('-'.repeat((rf ? 41 : 72) + hw)); const notes = [...(want || Number.isFinite(tmin) || Number.isFinite(tmax) ? ['Survival-time summaries shown for specified times in (' + this.cqNum(Number.isFinite(tmin) ? tmin : 0) + ', ' + this.cqNum(+(Number.isFinite(tmax) ? tmax : tLast).toPrecision(7)) + '].'] : []), ...(net ? ['Net lost equals the number lost minus the number who entered.'] : [])];
    if (notes.length) out.push((notes.length > 1 ? 'Notes: ' : 'Note: ') + notes[0], ...notes.slice(1).map(x => '       ' + x));
    { const q = groups[groups.length - 1].L; this._cpR = { N: R.rows.length, S: q[q.length - 1].S }; }
    return this.ceDone(s, out.join('\n'), this.cvKmR(gv, sp.ifs, lv, { kind, want, A, risk: !!want }), title);
  }
  // build .158: with failure, cumhaz, adjustfor(), and the times of compare, risktable() and at(), too
  cvKmR(gv, ifs, lvl, o) {
    const st = this.cvSet(), fw = st && st.wt ? ', weights = ' + this.cdRq(st.wv) : '', kd = (o && o.kind) || 'survival', A = o && o.A, tm = o && o.want ? 'times = c(' + o.want.map(t => this.crNum(+t.toPrecision(10))).join(', ') + ')' : 'censored = TRUE', sf = 'survival::Surv(`_t0`, `_t`, `_d`) ~ ', by = gv.map(v => this.cdRq(v));
    const lh = kd === 'failure' ? ', lower = 1 - x$upper, upper = 1 - x$lower' : ', lower = x$lower, upper = x$upper', z = 'qnorm(' + this.crNum(0.5 + (lvl || 95) / 200) + ')', S = kd === 'failure' ? 'failure = 1 - x$surv' : 'survivor = x$surv';
    if (A) { const V = A.V.map(v => this.cdRq(v)), nd = A.means ? 'as.data.frame(t(colMeans(na.omit(d[c(' + A.V.map(v => this.crStr(v)).join(', ') + ')]))))' : 'data.frame(' + A.V.map((v, j) => V[j] + ' = ' + this.crNum(A.at[v] !== undefined ? A.at[v] : 0)).join(', ') + ')', mix = A.means && Object.keys(A.at).length ? '; ' + Object.keys(A.at).map(v => 'n$' + this.cdRq(v) + ' <- ' + this.crNum(A.at[v])).join('; ') : '';
      const one = (e, more, grp) => 'm <- survival::coxph(' + sf + V.join(' + ') + more + ', data = ' + e + ', ties = "breslow"); x <- summary(survival::survfit(m, newdata = n, stype = 1, ctype = 1), ' + tm + '); data.frame(' + grp + 'time = x$time, ' + S + ')', k = by.length > 1 ? 'interaction(d$' + by.join(', d$') + ', drop = TRUE, lex.order = TRUE)' : 'd$' + by[0];
      return 'd <- ' + this.cvSubR(ifs) + '; n <- ' + nd + mix + '   # the values it is adjusted to\n' + (A.strat ? one('d', ' + strata(' + by.join(', ') + ')', 'group = x$strata, ') : by.length ? 'do.call(rbind, lapply(split(d, ' + k + '), function(e) { ' + one('e', '', '') + ' }))   # a Cox model for each group' : one('d', '', '')); }
    const fit = 'survival::survfit(' + sf + (by.join(' + ') || '1') + ', data = ' + this.cvSubR(ifs) + fw + ', conf.type = "log-log"' + (lvl && lvl !== 95 ? ', conf.int = ' + lvl / 100 : '') + ')';
    if (kd !== 'survival') return 'x <- summary(' + fit + ', ' + tm + ')\ndata.frame(' + (by.length ? 'group = x$strata, ' : '') + 'time = x$time, at_risk = x$n.risk, fail = x$n.event, ' + (kd === 'failure' ? S + ', SE = x$std.err' + lh : 'cumhaz = x$cumhaz, SE = x$std.chaz, lower = x$cumhaz * exp(-' + z + ' * x$std.chaz / x$cumhaz), upper = x$cumhaz * exp(' + z + ' * x$std.chaz / x$cumhaz)') + ')';
    const t0 = o && o.risk ? o.want.map(t => this.crNum(+t.toPrecision(10))).join(', ') : '';   // risktable(): Stata's Fail and Lost run from each time to the next one, R's n.event from the time before
    if (t0) return 'f <- ' + fit + '; print(summary(f, ' + tm + '), digits = 5)\ny <- summary(f, censored = TRUE); aggregate(cbind(fail = y$n.event, lost = y$n.censor), list(from = c(0, ' + t0 + ')[findInterval(y$time, c(' + t0 + ')) + 1]' + (by.length ? ', group = y$strata' : '') + '), sum)   # the failures and losses from each time to the next';
    return 'print(summary(' + fit + ', ' + tm + '), digits = 5)';
  }
  // adjustfor(x …, at(x=#) | atmeans): the baseline survivor function of a Cox model on x at those values, one model per
  // by() group or one stratified model (strata())
  cvAdjust(txt, R, groups, strat) {
    const ci = this.cxTopComma(txt), vars = ci >= 0 ? txt.slice(0, ci) : txt, OL = this.ceOptList(ci >= 0 ? txt.slice(ci + 1) : ''), bad = OL.find(o => !/^(at|atmeans|atzeros)$/.test(o.k)); if (bad) throw new Error('adjustfor(…, ' + bad.k + ') is not available here (at(), atmeans and atzeros are). Nothing was run.');
    const V = this.cvVars(vars, 'adjustfor'), at = {}; for (const o of OL) if (o.k === 'at' && o.v !== true) for (const m of String(o.v).matchAll(/([A-Za-z_]\w*)\s*=\s*(-?[\d.]+)/g)) { const v = this.cxVarFind(m[1]); if (!v || !V.includes(v)) throw new Error('at(): ' + m[1] + ' is not in adjustfor()'); at[v] = Number(m[2]); }
    const means = OL.some(o => o.k === 'atmeans'), rows = R.rows.filter(i => V.every(v => Number.isFinite(this.ceNumA(v)[i]))), X = i => V.map(v => this.ceNumA(v)[i]);
    const x0 = V.map(v => at[v] !== undefined ? at[v] : means ? rows.reduce((t, i) => t + this.ceNumA(v)[i], 0) / rows.length : 0);
    const one = (rs, str) => { const M = this.cvCoxFit({ t: rs.map(i => R.T[i]), t0: rs.map(i => R.T0[i]), d: rs.map(i => R.D[i]), w: null, X: rs.map(X), str }, 'breslow'); return b => this.cvBase({ t: rs.map(i => R.T[i]), t0: rs.map(i => R.T0[i]), d: rs.map(i => R.D[i]), r: rs.map(i => Math.exp(X(i).reduce((s, x, j) => s + M.b[j] * (x - x0[j]), 0))) }, b); };
    const fun = B => t => { let S = 1; for (const q of B) { if (q.t > t) break; S = q.S; } return S; };
    let S; if (strat) { const code = new Map(); groups.forEach((g, k) => g.rows.forEach(i => code.set(i, k))); const rs = rows.filter(i => code.has(i)), F = one(rs, rs.map(i => code.get(i))); S = groups.map((g, k) => fun(F(j => code.get(rs[j]) === k))); }
    else S = groups.map(g => fun(one(rows.filter(i => new Set(g.rows).has(i)), null)(() => true)));
    return { S, V, at, means, strat, text: Object.keys(at).length ? V.join(' ') + ' at at() values' : V.map(v => v + ' = ' + (means ? 'mean' : '0')).join(', ') + ' ' };
  }
  // the baseline survivor function (Kalbfleisch and Prentice's product limit), cumulative hazard (Breslow) and hazard contributions; keep(j): the stratum
  cvBase(o, keep) {
    const J = o.t.map((_, j) => j).filter(j => keep(j)), ts = [...new Set(J.filter(j => o.d[j]).map(j => o.t[j]))].sort((a, b) => a - b), out = []; let S = 1, H = 0;
    for (const t of ts) { const risk = J.filter(j => o.t0[j] < t && o.t[j] >= t), dead = risk.filter(j => o.d[j] && o.t[j] === t), s0 = risk.reduce((a, j) => a + o.r[j], 0); let al;
      if (dead.length === 1) { const r = o.r[dead[0]]; al = Math.pow(Math.max(0, 1 - r / s0), 1 / r); }
      else { const f = a => dead.reduce((u, j) => u + o.r[j] / (1 - Math.pow(a, o.r[j])), 0) - s0; let lo = 0, hi = 1 - 1e-16; if (f(0) >= 0) al = 0; else { for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; } al = (lo + hi) / 2; } }
      S *= al; H += dead.length / s0; out.push({ t, S, H, h: 1 - al }); }
    return out;
  }

  // ---------- sts test ----------
  cvStsTest(s, sp, OL) {
    const get = (full, min) => this.ceOptGet(OL, full, min), bad = OL.find(o => !/^(logrank|cox|wilcoxon|w|wi|wil|tware|tw|peto|p|pe|pet|fh|trend|strata|str|stra|strat|noshow|notitle|d|de|det|deta|detai|detail)$/.test(o.k)); if (bad) throw new Error('option ' + bad.k + (bad.v === true ? '' : '()') + ' not allowed');
    if (!sp.toks.length) throw new Error('sts test: use  sts test group'); const det = get('detail', 1) !== undefined, fhv = get('fh', 2); let fh = null;
    if (fhv !== undefined) { const v = String(fhv === true ? '' : fhv).trim().split(/[\s,]+/).filter(Boolean); if (v.some(x => !isFinite(+x))) throw new Error('fh() invalid -- invalid numlist'); if (v.length !== 2) throw new Error('fh() invalid -- invalid numlist has too ' + (v.length < 2 ? 'few' : 'many') + ' elements'); fh = v.map(Number); if (fh.some(x => x < 0)) throw new Error('p = ' + v[0] + ' and q = ' + v[1] + ' must be nonnegative numbers in option fh(p q)'); }
    const gv = this.cvVars(sp.toks.join(' '), 'varlist'), R = this.cvRows(sp.ifs || sp.inm ? this.cvMask(sp.ifs, sp.inm) : null), st = R.st, sv = get('strata', 3) !== undefined ? this.cvVars(get('strata', 3), 'strata') : [];
    if (fh && (st.wt === 'pweight' || get('cox', 3) !== undefined)) throw new Error('sts test, fh() does not go with ' + (st.wt === 'pweight' ? 'pweights' : 'cox'));
    const cox = get('cox', 3) !== undefined || st.wt === 'pweight', kind = fh ? 'fh' : cox ? 'cox' : get('wilcoxon', 1) !== undefined ? 'w' : get('tware', 2) !== undefined ? 't' : get('peto', 1) !== undefined ? 'p' : 'l';
    let rows = R.rows.filter(i => gv.every(v => this.ceOk(this.ceFac(v).a[i])) && sv.every(v => this.ceOk(this.ceFac(v).a[i]))); if (!rows.length) throw new Error('no observations'); const groups = this.cvGroups(gv, rows), k = groups.length; if (k < 2) throw new Error('only one group found; the test needs two or more');
    const gi = new Map(); groups.forEach((g, j) => g.rows.forEach(i => gi.set(i, j))); const strata = sv.length ? this.cvGroups(sv, rows).map(g => g.rows) : [rows];
    const blank = () => ({ obs: new Array(k).fill(0), exp: new Array(k).fill(0), u: new Array(k).fill(0), V: Array.from({ length: k }, () => new Array(k).fill(0)) }), all = blank(), parts = [], { obs, exp, u, V } = all, w = i => R.W ? R.W[i] : 1;
    // build .163: Stata's own numbers follow the manual's S(t-)^p (1 - S(t-))^q for one record per person, and for q = 0 with any records; with split records and q > 0 they do not
    if (fh && fh[1] > 0 && rows.some(i => R.T0[i] > 0)) throw new Error('sts test, fh(p q) with q above 0 is not available here when a person has several records or enters late: Stata 19’s numbers then do not follow the formula in its manual, and could not be matched. fh(p 0), logrank, wilcoxon, tware, peto and cox are available. Nothing was run.');
    if (det && (cox || get('trend', 5) !== undefined)) throw new Error('sts test, detail with ' + (cox ? 'cox' : 'trend') + ' is not available here (the overall test is). Nothing was run.');
    for (const rs of strata) { const z = blank(); parts.push(z); let St = 1, Sl = 1; const ts = [...new Set(rs.filter(i => R.D[i]).map(i => R.T[i]))].sort((a, b) => a - b);
      for (const t of ts) { const n = new Array(k).fill(0), d = new Array(k).fill(0); for (const i of rs) { if (!(R.T0[i] < t && R.T[i] >= t)) continue; const g = gi.get(i); n[g] += w(i); if (R.D[i] && R.T[i] === t) d[g] += w(i); }
        const N = n.reduce((a, b) => a + b, 0), Dt = d.reduce((a, b) => a + b, 0); St *= 1 - Dt / (N + 1); const W = kind === 'fh' ? Math.pow(Sl, fh[0]) * Math.pow(1 - Sl, fh[1]) : kind === 'w' ? N : kind === 't' ? Math.sqrt(N) : kind === 'p' ? St : 1;
        Sl *= 1 - Dt / N;
        for (let a = 0; a < k; a++) { const e = n[a] * Dt / N; z.obs[a] += d[a]; z.exp[a] += e; z.u[a] += W * (d[a] - e); if (N > 1) for (let b = 0; b < k; b++) z.V[a][b] += W * W * n[a] * Dt * (N - Dt) / (N * (N - 1)) * ((a === b ? 1 : 0) - n[b] / N); }
      }
      for (let a = 0; a < k; a++) { obs[a] += z.obs[a]; exp[a] += z.exp[a]; u[a] += z.u[a]; for (let b = 0; b < k; b++) V[a][b] += z.V[a][b]; } }
    const ti = { l: 'Log-rank test', w: 'Wilcoxon–Breslow–Gehan test', t: 'Tarone–Ware test', p: 'Peto–Peto–Prentice test', fh: 'Fleming–Harrington test', cox: 'Cox regression-based test' }[kind], ttl = sv.length ? 'Stratified ' + (kind === 'l' || kind === 'cox' ? ti.replace(/^L/, 'l').replace(/^Cox r/, 'Cox r') : ti) : ti;
    const third = kind === 'l' ? null : kind === 'cox' ? ['Relative', 'hazard'] : ['Sum of', 'ranks'], str = sv.length ? '*' : '', labs = groups.map(g => g.labs.join(' ')), gw = Math.max(5, gv.join(' ').length, ...labs.map(l => l.length)), P = (v, x) => String(v).padStart(x), line = '-'.repeat(gw + 1) + '+' + '-'.repeat(third ? 38 : 25), pw = st.wt === 'pweight', oN = v => pw ? v.toFixed(2) : this.fmtN(v);
    let col3 = null, chi, df, coxNote = null, rank = g8 => { if (Math.abs(g8) < 1e-9) return '0'; const t = String(Number(g8.toPrecision(8))); return t.replace(/^(-?)0\./, '$1.'); };
    if (kind === 'cox') { const rob = pw, code = new Map(); strata.forEach((rs, q) => rs.forEach(i => code.set(i, q))); const o = { t: rows.map(i => R.T[i]), t0: rows.map(i => R.T0[i]), d: rows.map(i => R.D[i]), w: R.W ? rows.map(i => R.W[i]) : null, X: rows.map(i => groups.slice(1).map((_, j) => gi.get(i) === j + 1 ? 1 : 0)), str: sv.length ? rows.map(i => code.get(i)) : null }, M = this.cvCoxFit(o, 'breslow'), b = [0, ...M.b];
      df = k - 1; if (rob) { const vr = this.cvRobust(M, o, st.id ? rows.map(i => this.ceFac(st.id).a[i]) : null).V, iv = this.ceInvsym(vr, 1e-12).inv; chi = M.b.reduce((a, x, p) => a + M.b.reduce((c, y, q) => c + x * iv[p][q] * y, 0), 0); } else chi = 2 * (M.ll - M.ll0);
      const Dt = obs.reduce((a, c) => a + c, 0), K = b.reduce((a, x, j) => a + exp[j] * x / Dt, 0); col3 = b.map(x => Math.exp(x - K).toFixed(4)); coxNote = rob ? ['Note: Reporting Wald model test from Cox', '      regression on ' + gv.join(' ') + '.'] : ['Note: Reporting LR model test from Cox regression', '      on ' + gv.join(' ') + '.']; }
    const quad = z => { const iv = this.ceInvsym(z.V, 1e-10); let c = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) c += z.u[a] * iv.inv[a][b] * z.u[b]; return [c, iv.rank]; }; if (kind !== 'cox') { [chi, df] = quad(all); if (third) col3 = u.map(rank); }
    const ind = gw + 11 + (third ? 13 : 0), w2 = pw ? 'Wald ' : 'LR ', cl = v => P(v.toFixed(2), 7);
    const detail = (z, q) => { const [c, dv] = quad(z), sg = this.cvGroups(sv, strata[q])[0].labs, has = j => strata[q].some(i => gi.get(i) === j), sum = a => a.reduce((x, y) => x + y, 0); return ['', '-> ' + sv.map((v, j) => v + ' = ' + sg[j]).join(', '), '', ' '.repeat(gw) + ' |  Observed       Expected' + (third ? P(third[0], 13) : ''), gv.join(' ').padEnd(gw) + ' |    events         events' + (third ? P(third[1], 13) : ''), line, ...groups.flatMap((g, j) => has(j) ? [P(labs[j], gw) + ' |' + P(oN(z.obs[j]), 10) + P(z.exp[j].toFixed(2), 15) + (third ? P(rank(z.u[j]), 13) : '')] : []), line, P('Total', gw) + ' |' + P(oN(sum(z.obs)), 10) + P(sum(z.exp).toFixed(2), 15) + (third ? P('0', 13) : ''), '', ' '.repeat(ind) + 'chi2(' + dv + ') =' + cl(c), ' '.repeat(ind) + 'Pr>chi2 = ' + this._E.pChi2(c, dv).toFixed(4)]; };
    const out = [...this.cvHead(st, get('noshow', 4) !== undefined), '', ...(get('notitle', 7) !== undefined ? [] : ['Equality of survivor functions', ttl]), ...(fh ? ['Powers: p = ' + fh.map(x => String(x).replace(/^0\./, '.')).join(', q = ')] : []), ...(sv.length ? ['Strata: ' + sv.join(' ')] : []), ...(det && sv.length ? parts.flatMap((z, q) => detail(z, q)) : []), ...(det && sv.length ? ['', '-> Total'] : []), '',
      ' '.repeat(gw) + ' |  Observed       Expected' + (third ? P(third[0], 13) : ''), gv.join(' ').padEnd(gw) + ' |    events         events' + (third ? (str || ' ') + P(third[1] + (kind === 'cox' ? '' : str), kind === 'cox' || !str ? 12 : 13) : str), line,
      ...groups.map((g, j) => P(labs[j], gw) + ' |' + P(oN(obs[j]), 10) + P(exp[j].toFixed(2), 15) + (third ? P(col3[j], 13) : '')), line, P('Total', gw) + ' |' + P(oN(obs.reduce((a, b) => a + b, 0)), 10) + P(exp.reduce((a, b) => a + b, 0).toFixed(2), 15) + (third ? P(kind === 'cox' ? '1.0000' : '0', 13) : ''), ...(sv.length ? ['* aggregated over stratum-specific results'] : []), ''];
    if (kind === 'cox') out.push(' '.repeat(Math.max(0, ind - w2.length)) + w2 + 'chi2(' + df + ') =' + cl(chi), ' '.repeat(Math.max(0, ind - w2.length)) + 'Pr>chi2'.padEnd(w2.length + 6 + String(df).length) + ' = ' + this._E.pChi2(chi, df).toFixed(4), ...coxNote);
    else out.push(' '.repeat(ind) + 'chi2(' + df + ') =' + cl(chi), ' '.repeat(ind) + 'Pr>chi2 = ' + this._E.pChi2(chi, df).toFixed(4));
    if (get('trend', 5) !== undefined) { if (kind === 'cox') throw new Error('trend is not available with the Cox test'); if (k < 3) throw new Error('trend needs three or more groups'); if (gv.length > 1 || groups.some(g => typeof g.key[0] !== 'number')) throw new Error('trend needs one numeric group variable'); const a = groups.map(g => g.key[0]); let nu = 0, de = 0; a.forEach((x, i) => { nu += x * u[i]; a.forEach((y, j) => { de += x * V[i][j] * y; }); }); const c2 = nu * nu / de; out.push('', 'Test for trend in survivor functions', '', ' '.repeat(ind) + 'chi2(1) =' + cl(c2), ' '.repeat(ind) + 'Pr>chi2 = ' + this._E.pChi2(c2, 1).toFixed(4)); this._cpR = { chi2: chi, df, chi2_tr: c2, df_tr: 1 }; }
    else this._cpR = { chi2: chi, df };
    const qv = gv.map(v => this.cdRq(v)), qs = sv.map(v => this.cdRq(v)), sd = this.cvSubR(sp.ifs), gx = qv.length > 1 ? 'interaction(' + qv.join(', ') + ', drop = TRUE, lex.order = TRUE)' : 'factor(' + qv[0] + ')', t0s = R.rows.some(i => R.T0[i] > 0) || !!R.W; let rc = '';
    if (kind === 'l' && !t0s && !det) rc = 'r <- survival::survdiff(survival::Surv(`_t`, `_d`) ~ ' + qv.join(' + ') + (qs.length ? ' + strata(' + qs.join(', ') + ')' : '') + ', data = ' + sd + ')\ncbind(observed = rowSums(as.matrix(r$obs)), expected = rowSums(as.matrix(r$exp))); c(total = sum(r$obs), chi2 = r$chisq, p = pchisq(r$chisq, ' + df + ', lower.tail = FALSE))' + (get('trend', 5) !== undefined ? '\nu <- rowSums(as.matrix(r$obs - r$exp)); a <- c(' + groups.map(g => this.crNum(g.key[0])).join(', ') + '); X <- sum(a * u)^2 / drop(a %*% r$var %*% a); c(trend = X, p = pchisq(X, 1, lower.tail = FALSE))' : '');
    else if (kind === 'cox') rc = 'm <- survival::coxph(survival::Surv(`_t0`, `_t`, `_d`) ~ ' + gx + (qs.length ? ' + strata(' + qs.join(', ') + ')' : '') + ', data = ' + sd + (R.W ? ', weights = ' + this.cdRq(st.wv) + ', robust = TRUE' : '') + ', ties = "breslow")\nsummary(m); summary(m)$logtest   # the test: the likelihood ratio\nd <- ' + sd + '; g <- ' + gx.replace(/^(\w+)\(/, 'with(d, $1(') + '); w <- ' + (R.W ? 'd$' + this.cdRq(st.wv) : '1') + '; m0 <- update(m, data = d, init = 0 * coef(m), iter.max = 0)   # the expected failures: the model without a difference\nO <- c(tapply(w * d$`_d`, g, sum)); E <- c(tapply(w * (d$`_d` - resid(m0)), g, sum)); h <- c(0, coef(m)); cbind(observed = O, expected = E, relative_hazard = exp(h - sum(E * h) / sum(O)))';
    else rc = (det ? 'tst <- function(d) { ' : 'd <- ' + sd + '; ') + 'g <- ' + gx.replace(/^(\w+)\(/, 'with(d, $1(') + '); w <- ' + (R.W ? 'd$' + this.cdRq(st.wv) : 'rep(1, nrow(d))') + '; O <- E <- u <- numeric(nlevels(g)); V <- 0\nfor (z in split(seq_len(nrow(d)), ' + (qs.length ? 'with(d, interaction(' + qs.join(', ') + ', drop = TRUE))' : 'rep(1, nrow(d))') + ')) { e <- d[z, ]; S <- 1\n  for (t in sort(unique(e$`_t`[e$`_d` == 1]))) { r <- c(tapply(w[z] * (e$`_t0` < t & e$`_t` >= t), g[z], sum)); f <- c(tapply(w[z] * (e$`_t` == t & e$`_d` == 1), g[z], sum)); r[is.na(r)] <- 0; f[is.na(f)] <- 0; n <- sum(r); ' + (kind === 'p' ? 'S <- S * (1 - sum(f) / (n + 1))' : kind === 'fh' ? 'S0 <- S; S <- S * (1 - sum(f) / n)' : '') + '\n    a <- ' + { l: '1', w: 'n', t: 'sqrt(n)', p: 'S', fh: fh && 'S0^' + this.crNum(fh[0]) + ' * (1 - S0)^' + this.crNum(fh[1]) }[kind] + '   # the weight of this failure time\n    O <- O + f; E <- E + r * sum(f) / n; u <- u + a * (f - r * sum(f) / n); if (n > 1) V <- V + a^2 * sum(f) * (n - sum(f)) / (n - 1) * (diag(r / n) - tcrossprod(r / n)) } }\n' + (det ? 'print(' : '') + 'cbind(observed = O, expected = E, sum_of_ranks = u)' + (det ? ')' : '') + '; k <- length(u) - 1; X <- sum(u[1:k] * solve(V[1:k, 1:k], u[1:k])); c(total = sum(O), chi2 = X, p = pchisq(X, k, lower.tail = FALSE))' + (det ? ' }\nd <- ' + sd + (qs.length ? '; for (z in split(d, with(d, interaction(' + qs.join(', ') + ', drop = TRUE)))) print(tst(z))' : '') + '\ntst(d)   # all strata together' : '') + (get('trend', 5) !== undefined ? '\na <- c(' + groups.map(g => this.crNum(g.key[0])).join(', ') + '); X <- sum(a * u)^2 / drop(a %*% V %*% a); c(trend = X, p = pchisq(X, 1, lower.tail = FALSE))' : '');
    return this.ceDone(s, out.join('\n'), rc, ttl);
  }

  // ---------- the Cox partial likelihood on (t0, t] records ----------
  // o: { t, t0, d, w, X (rows of covariates), str (stratum codes or null), tv (time-varying part: { Z rows, g(t) } or null) }
  cvCoxPrep(o) {
    const n = o.t.length, k = o.X[0].length, kz = o.tv ? o.tv.Z[0].length : 0, m = new Float64Array(k); let sw = 0; for (let i = 0; i < n; i++) { const w = o.w ? o.w[i] : 1; sw += w; for (let j = 0; j < k; j++) m[j] += w * o.X[i][j]; } for (let j = 0; j < k; j++) m[j] /= sw;
    const X = o.X.map(x => Float64Array.from(x, (v, j) => v - m[j])), by = new Map(); for (let i = 0; i < n; i++) { const c = o.str ? o.str[i] : 0; if (!by.has(c)) by.set(c, []); by.get(c).push(i); }
    const S = [...by.values()].map(rs => ({ end: rs.slice().sort((a, b) => o.t[b] - o.t[a]), beg: rs.slice().sort((a, b) => o.t0[b] - o.t0[a]) })); return { n, k, kz, K: k + kz, X, S, m };
  }
  cvCoxLik(o, Q, b, ties, each) {
    const { K, k, kz, X, S } = Q, g = new Float64Array(K), H = Array.from({ length: K }, () => new Float64Array(K)); let ll = 0; const w = i => o.w ? o.w[i] : 1, tv = o.tv;
    const xb = new Float64Array(Q.n); for (let i = 0; i < Q.n; i++) { let s = 0; for (let j = 0; j < k; j++) s += X[i][j] * b[j]; xb[i] = s; if (o.off) xb[i] += o.off[i]; }
    for (const { end, beg } of S) {
      let s0 = 0; const s1 = new Float64Array(K), s2 = Array.from({ length: K }, () => new Float64Array(K)); let p = 0, q = 0; const n = end.length, z = new Float64Array(K);
      const add = (i, sg) => { const r = sg * w(i) * Math.exp(xb[i]), x = X[i]; s0 += r; for (let a = 0; a < k; a++) { const v = r * x[a]; s1[a] += v; for (let c = 0; c <= a; c++) s2[a][c] += v * x[c]; } };
      while (p < n) { const t = o.t[end[p]], tie = []; let dead = [];
        while (p < n && o.t[end[p]] === t) { const i = end[p++]; tie.push(i); if (o.d[i]) dead.push(i); if (!tv) add(i, 1); }
        if (!dead.length) continue;
        if (!tv) while (q < n && o.t0[beg[q]] >= t) add(beg[q++], -1);
        else {   // the covariates change with time: the sums are taken afresh over the risk set
          s0 = 0; s1.fill(0); s2.forEach(r => r.fill(0)); const gt = tv.g(t);
          for (let h = 0; h < p; h++) { const i = end[h]; if (o.t0[i] >= t) continue; let e = xb[i]; for (let a = 0; a < k; a++) z[a] = X[i][a]; for (let a = 0; a < kz; a++) { z[k + a] = tv.Z[i][a] * gt; e += z[k + a] * b[k + a]; } const r = w(i) * Math.exp(e); s0 += r; for (let a = 0; a < K; a++) { const v = r * z[a]; s1[a] += v; for (let c = 0; c <= a; c++) s2[a][c] += v * z[c]; } }
        }
        const xv = i => { if (!tv) return X[i]; const v = new Float64Array(K), gt = tv.g(t); for (let a = 0; a < k; a++) v[a] = X[i][a]; for (let a = 0; a < kz; a++) v[k + a] = tv.Z[i][a] * gt; return v; }, et = i => { let e = xb[i]; if (tv) { const gt = tv.g(t); for (let a = 0; a < kz; a++) e += tv.Z[i][a] * gt * b[k + a]; } return e; };
        let dw = 0; const dx = new Float64Array(K); for (const i of dead) { const v = xv(i), wi = w(i); dw += wi; ll += wi * et(i); for (let a = 0; a < K; a++) { dx[a] += wi * v[a]; g[a] += wi * v[a]; } }
        const m = ties === 'efron' ? dead.length : 1; let d0 = 0; const d1 = new Float64Array(K), d2 = Array.from({ length: K }, () => new Float64Array(K)); if (m > 1) for (const i of dead) { const v = xv(i), r = w(i) * Math.exp(et(i)); d0 += r; for (let a = 0; a < K; a++) { d1[a] += r * v[a]; for (let c = 0; c <= a; c++) d2[a][c] += r * v[a] * v[c]; } }
        const steps = [];
        for (let h = 0; h < m; h++) { const f = h / m, n0 = s0 - f * d0, wt = dw / m, mu = Float64Array.from(s1, (v, a) => (v - f * d1[a]) / n0); ll -= wt * Math.log(n0); for (let a = 0; a < K; a++) { g[a] -= wt * mu[a]; for (let c = 0; c <= a; c++) H[a][c] -= wt * ((s2[a][c] - f * d2[a][c]) / n0 - mu[a] * mu[c]); } steps.push({ f, n0, wt, mu }); }
        if (each) each({ t, dead, steps, n: p, end, xv, et });
      }
    }
    for (let a = 0; a < K; a++) for (let c = 0; c < a; c++) H[c][a] = H[a][c];
    return { ll, g, H };
  }
  cvCoxFit(o, ties) {
    const Q = this.cvCoxPrep(o), f = b => this.cvCoxLik(o, Q, b, ties), z = new Float64Array(Q.K), ll0 = f(z).ll; if (!o.d.some(Boolean)) throw new Error('no failures in the data; nothing to estimate');
    const r = this.ceNewton(f, z, 100), I = r.H.map(h => Array.from(h, v => -v)), iv = this.ceInvsym(I, 1e-11); return { b: r.th, ll: r.ll, ll0, V: iv.inv, I, conv: r.conv, Q, ties, rank: iv.rank };
  }
  // the efficient score residuals (Lin and Wei 1989; Efron's tied failures share their steps as in R's coxph)
  cvScores(M, o) {
    const U = o.t.map(() => new Float64Array(M.Q.K)), K = M.Q.K;
    this.cvCoxLik(o, M.Q, M.b, M.ties, ({ t, dead, steps, n, end, xv, et }) => {
      const isD = new Set(dead), mb = new Float64Array(K); for (const q of steps) for (let a = 0; a < K; a++) mb[a] += q.mu[a] / steps.length;
      for (const i of dead) { const v = xv(i); for (let a = 0; a < K; a++) U[i][a] += v[a] - mb[a]; }
      for (let h = 0; h < n; h++) { const i = end[h]; if (o.t0[i] >= t) continue; const v = xv(i), r = Math.exp(et(i)); for (const q of steps) { const c = r * q.wt / q.n0 * (isD.has(i) ? 1 - q.f : 1); for (let a = 0; a < K; a++) U[i][a] -= c * (v[a] - q.mu[a]); } }
    }); return U;
  }
  // build .158: fw: frequency weights without clusters are repeated rows, the weight times u'u and the sum of the weights as N
  cvRobust(M, o, cl, fw) { fw = fw && !cl && o.w; let U = this.cvScores(M, o); if (o.w) U = U.map((u, i) => u.map(v => v * (fw ? Math.sqrt(o.w[i]) : o.w[i]))); const mt = this.ceMeat(U, cl), G = fw ? o.w.reduce((a, v) => a + v, 0) : mt.G; return { V: this.ceSand(M.V, mt.M, G / (G - 1)), G }; }

  // ---------- stcox ----------
  cvStcox(s, sp) {
    const OL = sp.OL, get = (full, min) => this.ceOptGet(OL, full, min);
    if (!sp.toks.length && get('estimate', 3) === undefined) return this.cvReplay(s, 'stcox', OL);
    const st = this.cvNeed(), no = (k, w) => { if (get(k, k.length > 5 ? 3 : k.length) !== undefined) throw new Error('stcox, ' + w + ' is not available here. Nothing was run.'); }; no('shared', 'shared() (shared frailty)'); no('exactm', 'exactm'); no('exactp', 'exactp');
    const bad = OL.find(o => ![['efron', 3], ['breslow', 3], ['nohr', 4], ['level', 1], ['nolog', 4], ['log', 3], ['noshow', 4], ['strata', 3], ['vce', 3], ['robust', 1], ['cluster', 2], ['tvc', 3], ['texp', 4], ['noadjust', 5], ['offset', 3], ['estimate', 3]].some(([f, m]) => f.startsWith(o.k) && o.k.length >= m)); if (bad) throw new Error('option ' + bad.k + (bad.v === true ? '' : '()') + ' not allowed');
    if (!sp.toks.length) throw new Error('stcox, estimate (a model with no covariates) is not available here. Nothing was run.');
    if (get('noadjust', 5) !== undefined) throw new Error('stcox, noadjust is not available here. Nothing was run.');
    const lvl = this.ceLevelOf(sp), ties = get('efron', 3) !== undefined ? 'efron' : 'breslow', sv = get('strata', 3) !== undefined ? this.cvVars(get('strata', 3), 'strata') : [], tvT = get('tvc', 3), tx = get('texp', 4), offT = get('offset', 3), off = offT !== undefined ? this.cvVars(offT, 'offset')[0] : '';
    const Z = tvT !== undefined ? this.cvVars(tvT, 'tvc') : [], C = this.cvClust(sp, st), R = this.cvRows(null), ok = Float64Array.from(R.S, (v, i) => v === 1 && Number.isFinite(R.T[i]) ? 1 : NaN), D = this.cvDesign(sp, false, [ok, R.D, R.T0, ...(R.W ? [R.W] : []), ...sv.map(v => this.ceFac(v).a), ...Z.map(v => this.ceNumA(v)), ...(C.v ? [this.ceFac(C.v).a] : []), ...(off ? [this.ceNumA(off)] : [])], true);
    if (!D.est.length) throw new Error('no covariates left to estimate'); const rows = D.rows, pick = a => rows.map(i => a[i]), gexp = tx !== undefined ? this.cvTexp(String(tx)) : t => t;
    const code = sv.length ? (() => { const m = new Map(); return rows.map(i => { const k = sv.map(v => this.ceFac(v).a[i]).join('\u0001'); if (!m.has(k)) m.set(k, m.size); return m.get(k); }); })() : null;
    const o = { t: pick(R.T), t0: pick(R.T0), d: pick(R.D), w: R.W ? pick(R.W) : null, X: D.X, str: code, tv: Z.length ? { Z: rows.map(i => Z.map(v => this.ceNumA(v)[i])), g: gexp } : null, off: off ? pick(this.ceNumA(off)) : null }, M = this.cvCoxFit(o, ties); if (!M.conv) throw new Error('convergence not achieved');
    let V = M.V, G = null; if (C.on) { const r = this.cvRobust(M, o, C.v ? rows.map(i => this.ceFac(C.v).a[i]) : null, st.wt === 'fweight'); V = r.V; G = r.G; }
    const xc = Z.map(v => ({ name: v, parts: [{ v, f: false }], omit: '', eq: 'tvc' })), Mk = this.ceMakeE(D, M.b, V, xc), q = M.b.length, e = { cmd: 'stcox', depvar: '', ...Mk, df_r: 0, ll: M.ll, ll0: M.ll0, rank: q, family: 'cox', link: 'log', sample: D.sample, w: null, wtype: st.wt, vce: C.on ? (C.v ? 'cluster' : 'robust') : 'oim', vcetype: C.on ? 'Robust' : '', G: C.v ? [G] : null, clv: C.v ? [C.v] : null, offset: off ? this.ceNumA(off) : null, offName: off, offKind: 'offset', level: lvl, notes: D.notes, title: (sv.length ? 'Stratified Cox' : 'Cox') + ' regression with ' + (ties === 'efron' ? 'Efron' : 'Breslow') + ' method for ties', eform: get('nohr', 4) !== undefined ? '' : 'Haz. ratio', yv: '_t', cv: { ties, strata: sv, o, M, rows, st, tvc: Z } };
    { const seen = new Set(); let tie = false; o.t.forEach((t, i) => { if (!o.d[i]) return; const k = (code ? code[i] : 0) + '|' + t; if (seen.has(k) || (o.w && st.wt === 'fweight' && o.w[i] > 1)) tie = true; seen.add(k); }); if (!tie) e.title = e.title.replace(/ with (Efron|Breslow) method for ties$/, ' with no ties'); }   // build .154
    e.sub = sv.length ? ['Strata variable' + (sv.length > 1 ? 's' : '') + ': ' + sv.join(' ')] : []; if (Z.length) e.end = ['Note: Variables in tvc equation interacted with ' + (tx !== undefined ? String(tx).replace(/\s+/g, '') : '_t') + '.'];
    this.cvStats(e, R, rows, st); if (C.on) { const wa = this.cvWald(e); e.chi2 = wa.W; e.chi2df = wa.q; } else { e.chi2 = 2 * (e.ll - e.ll0); e.chi2df = q; }
    const rhs = this.ceRhs(D) + sv.map(v => ' + strata(' + v + ')').join('') + Z.map(v => ' + tt(' + v + ')').join(''), TX = tx !== undefined ? this.rExpr(String(tx).replace(/\b_t\b/g, 't')) : 't', rc = 'm <- survival::coxph(survival::Surv(`_t0`, `_t`, `_d`) ~ ' + rhs + (off ? ' + offset(' + this.cdRq(off) + ')' : '') + ', data = ' + this.cvSubR(sp.ifs) + (R.W ? ', weights = ' + this.cdRq(st.wv) : '') + ', ties = "' + ties + '"' + (C.on ? ', ' + (C.v ? 'cluster = ' + this.cdRq(C.v) : 'cluster = seq_along(`_t`)') : '') + (Z.length ? ', tt = function(x, t, ...) as.numeric(x) * ' + (/^\w+$/.test(TX) ? TX : '(' + TX + ')') : '') + ', control = survival::coxph.control(eps = 1e-12, iter.max = 50))\n' + this.cvTailR(e);
    return this.cvFinish(s, e, e.fwx ? (this.crFwSplit(rc) || [rc]).join('\n') : rc, this.cvHead(st, get('noshow', 4) !== undefined));
  }
  // texp(): a function of _t
  cvTexp(tx) { const e = tx.trim(); if (!/\b_t\b/.test(e)) throw new Error('texp() needs a function of _t, e.g. texp(ln(_t))'); return t => { const r = this.cqEval(e.replace(/\b_t\b/g, '(' + t + ')')); if (r.err || !Number.isFinite(r.v)) throw new Error('texp(' + e + ') could not be worked out at _t = ' + t); return r.v; }; }
  // robust or clustered standard errors: vce(robust), robust, vce(cluster x), pweights; records of one id() belong together
  cvClust(sp, st) {
    const vo = String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim(), cO = this.ceOptGet(sp.OL, 'cluster', 2), vm = vo.match(/^cl(?:u(?:s(?:t(?:e(?:r)?)?)?)?)?\s+(\w+)$/i), rob = this.ceOptGet(sp.OL, 'robust', 1) === true || /^r(o(b(u(s(t)?)?)?)?)?$/i.test(vo) || st.wt === 'pweight';
    if (vo && !vm && !rob && !/^oim$/i.test(vo)) throw new Error('vce(' + vo + ') is not available here (oim, robust and cluster are). Nothing was run.');
    const c = vm ? vm[1] : cO !== undefined && cO !== true ? String(cO).trim() : ''; let v = ''; if (c) { v = this.cxVarFind(c); if (!v) throw new Error('variable ' + c + ' not found'); } else if (rob && st.id) v = st.id; return { on: !!c || rob, v };
  }
  // the design of a model on _t: the terms typed, on the st records
  cvDesign(sp, cons, extra, cut) { const q = Object.assign({}, sp, { toks: ['_t', ...sp.toks], wt: '', wv: '', OL: [] }); return this.ceDesign(q, { rm: true, cons, cutCons: !!cut, extra }); }
  // the linear prediction of the main equation (tvc and ancillary equations are not part of it)
  cvXb(e, i) { let s = e.offset ? e.offset[i] : 0; e.cols.forEach((c, j) => { if (c.omit || !c.parts || c.eq || !e.b[j]) return; s += this.ceColVal(c, i) * e.b[j]; }); return s; }
  // subjects, failures and time at risk of the estimation sample
  cvStats(e, R, rows, st) { const w = i => R.W ? R.W[i] : 1; let nf = 0, risk = 0, N = 0; const sub = new Map(), ia = st.id ? this.ceFac(st.id).a : null; rows.forEach(i => { nf += w(i) * R.D[i]; risk += w(i) * (R.T[i] - R.T0[i]); N += st.wt === 'fweight' ? w(i) : 1; sub.set(ia ? ia[i] : 'r' + i, w(i)); }); e.N = N; e.N_fail = nf; e.risk = risk; e.N_sub = [...sub.values()].reduce((a, b) => a + b, 0); }
  cvWald(e) { const js = e.cols.map((c, j) => j).filter(j => { const c = e.cols[j]; return c.parts && c.parts.length && !c.omit && (!c.eq || c.eq === 'tvc'); }); if (!js.length) return { W: 0, q: 0 }; const iv = this.ceInvP(js.map(a => js.map(b => e.V[a][b])), 1e-12); let W = 0; js.forEach((a, x) => js.forEach((b, y) => { W += e.b[a] * iv.inv[x][y] * e.b[b]; })); return { W, q: iv.rank }; }
  cvFinish(s, e, rcode, head) { this._ceE = e; this._ceLast = { kind: 'ce', cmd: e.cmd }; e.rcode = rcode; this._cvE = e; return this.ceDone(s, [...head, ...(head.length ? [''] : []), ...this.cvShow(e, {})].join('\n'), rcode, e.title + ' · N = ' + this.fmtN(e.N)); }
  cvReplay(s, cmd, OL) {
    const e = this._ceE; if (!e || e.cmd !== cmd || !this._ceLast || this._ceLast.kind !== 'ce') return this.ceFail(this.cvSet() ? 'last estimates not found\n  ' + cmd + ' needs covariates, e.g.  ' + cmd + ' x1 x2' : 'data not st\n  use stset first:  stset time, failure(event)');
    const bad = OL.find(o => !/^(nohr|level|l|nolog|tratio|tr|noshow)$/.test(o.k)); if (bad) return this.ceFail('replaying ' + cmd + ' takes only display options (nohr, level()); option ' + bad.k + ' needs the variables again');
    const hr = e.cmd === 'stcox' || e.ph, noexp = e.anceq, ef = OL.some(o => o.k === 'nohr') || noexp ? '' : OL.some(o => /^tr/.test(o.k)) && !hr ? 'Time ratio' : hr ? 'Haz. ratio' : e.eform;
    return this.ceDone(s, this.cvShow(e, { eform: ef, level: this.ceOptGet(OL, 'level', 1) !== undefined ? this.ceLevelOf({ OL }) : e.level }).join('\n'), this.crEfm(this.crAgain(Object.assign({}, e, { rc0: '' }), OL.filter(o => /^(level|l)$/.test(o.k))), ef ? { 'Haz. ratio': 'HR', 'Time ratio': 'TR' }[ef] || 'expb' : ''), e.title);
  }
  // the results: Stata's st header, then the table (one equation, or several with their names)
  cvShow(e, o) {
    const P = (v, w) => String(v).padStart(w), N = v => this.fmtN(v), ef = o.eform !== undefined ? o.eform : e.eform, lvl = o.level || e.level, rob = e.vce !== 'oim', risk = this.cvNum(e.risk), sb = this.cvNum(e.N_sub), nf = this.cvNum(e.N_fail), lw = Math.max(3, sb.length, nf.length, risk.length), chi = Number.isFinite(e.chi2) ? e.chi2.toFixed(2) : '.', rw = Math.max(6, N(e.N).length, chi.length), ll = String(Number(e.ll.toPrecision(8))).replace(/^(-?)0\./, '$1.');
    const out = [...(e.notes || []), ...(e.notes && e.notes.length ? [''] : []), e.title, ...(e.sub || []), '', ('No. of subjects = ' + P(sb, lw)).padEnd(56) + 'Number of obs = ' + P(N(e.N), rw), 'No. of failures = ' + P(nf, lw), 'Time at risk    = ' + P(risk, lw),
      ' '.repeat(56) + ((rob ? 'Wald' : 'LR') + ' chi2(' + e.chi2df + ')').padEnd(14) + '= ' + P(chi, rw), ('Log ' + (rob ? 'pseudo' : '') + 'likelihood = ' + ll).padEnd(56) + 'Prob > chi2   = ' + P(e.chi2df && Number.isFinite(e.chi2) ? this._E.pChi2(e.chi2, e.chi2df).toFixed(4) : '.', rw), ''];
    if (e.G) out.push(('(Std. err. adjusted for ' + N(e.G[0]) + ' clusters in ' + e.clv[0] + ')').padStart(78));
    out.push(...this.cvTable(e, ef, lvl)); if (ef && e.cons) out.push('Note: _cons estimates baseline ' + (ef === 'Haz. ratio' ? 'hazard' : 'survival time') + '.'); if (e.end) out.push(...e.end); return out;
  }
  cvTable(e, ef, lvl) {
    const eqs = [...new Set(e.cols.filter(c => c.parts).map(c => c.eq || ''))], pick = eq => { const js = e.cols.map((c, j) => j).filter(j => e.cols[j].parts && (e.cols[j].eq || '') === eq); return { depvar: '_t', cols: js.map(j => Object.assign({}, e.cols[j], { eq: undefined })), b: Float64Array.from(js, j => e.b[j]), V: js.map(a => Float64Array.from(js, b => e.V[a][b])), df_r: 0, vcetype: e.vcetype, offName: eq ? '' : e.offName, offKind: e.offKind }; };
    const T = eqs.map(q => this.ceCoefTable(pick(q), { level: lvl, eform: ef })), nh = e.vcetype ? 4 : 3, w0 = T[0][0].length - 66, sep = '-'.repeat(w0 + 1) + '+' + '-'.repeat(64), out = T[0].slice(0, nh);
    const nm = q => q === '' ? (e.cmd === 'stcox' ? 'main' : '_t') : q; eqs.forEach((q, k) => { if (eqs.length > 1) { if (k) out.push(sep); out.push(nm(q).padEnd(w0 + 1) + '|'); } out.push(...T[k].slice(nh, -1)); });
    // ancillary parameters: /ln_p … with a test, then the same on their own scale (p, 1/p, sigma, gamma)
    const crit = this._E.critInv(1 - lvl / 100, 0), R = (v, w) => String(v).padStart(w), G = v => this.stataG(v), anc = e.cols.map((c, j) => ({ c, j })).filter(q => !q.c.parts);
    if (anc.length) { out.push(sep); for (const { c, j } of anc) { const b = e.b[j], s = Math.sqrt(e.V[j][j]), z = b / s; out.push(R(c.name, w0) + ' |' + R(G(b), 11) + R(G(s), 11) + R(z.toFixed(2), 9) + R(this._E.pZ(z).toFixed(3), 8) + R(G(b - crit * s), 13) + R(G(b + crit * s), 12)); }
      const aux = anc.flatMap(({ c, j }) => (c.aux || []).map(([n, sg]) => { const b = sg * e.b[j], s = Math.sqrt(e.V[j][j]), x = Math.exp(b); return R(n, w0) + ' |' + R(G(x), 11) + R(G(x * s), 11) + ' '.repeat(17) + R(G(Math.exp(b - crit * s)), 13) + R(G(Math.exp(b + crit * s)), 12); })); if (aux.length) out.push(sep, ...aux); }
    out.push(T[0][0]); return out;
  }

  // ---------- streg ----------
  // the log likelihood of one record (with ln t added for a failure, Stata's scale) and its derivatives in the linear
  // prediction and the ancillary parameters a, k: [ll, d/dxb, d/da, d/dk]
  cvPar(dist, aft) {
    const E = this._E, L2 = Math.log(2 * Math.PI) / 2, lpn = z => { if (z > 30) return -0.5 * z * z - Math.log(z) - L2 + Math.log1p(-1 / (z * z)); return this.ceLnPhi(-z); }, mills = z => Math.exp(-0.5 * z * z - L2 - lpn(z)), l1e = z => z > 0 ? z + Math.log1p(Math.exp(-z)) : Math.log1p(Math.exp(z)), sig = z => 1 / (1 + Math.exp(-z));
    if (dist === 'exponential' || dist === 'weibull') return (x, a, k0, t, t0, d) => { const p = Math.exp(a), eta = aft ? -p * x : x, lt = Math.log(t), l0 = t0 > 0 ? Math.log(t0) : 0, A = Math.exp(eta + p * lt), B = t0 > 0 ? Math.exp(eta + p * l0) : 0, u = d - (A - B), q1 = A * lt - B * l0, da = d * (1 + p * lt) - p * q1, ll = d * (eta + a + p * lt) - (A - B), ee = -(A - B), ea = -p * q1, aa = d * p * lt - p * q1 - p * p * (A * lt * lt - B * l0 * l0);
      return aft ? [ll, -p * u, da - p * x * u, 0, p * p * ee, -p * u - p * ea + p * p * x * ee, aa - 2 * p * x * ea - p * x * u + p * p * x * x * ee] : [ll, u, da, 0, ee, ea, aa]; };
    if (dist === 'gompertz') return (x, g, k0, t, t0, d) => { const ee = Math.exp(x), F = y => { const v = g * y; return Math.abs(v) < 1e-5 ? y * (1 + v / 2 + v * v / 6) : Math.expm1(v) / g; }, F1 = y => { const v = g * y; return Math.abs(v) < 1e-2 ? y * y * (1 / 2 + v / 3 + v * v / 8 + v ** 3 / 30 + v ** 4 / 144) : (y * Math.exp(v) - Math.expm1(v) / g) / g; }, F2 = y => { const v = g * y; return Math.abs(v) < 0.05 ? y ** 3 * (1 / 3 + v / 4 + v * v / 10 + v ** 3 / 36 + v ** 4 / 168 + v ** 5 / 960) : (y * y * Math.exp(v) - 2 * (y * Math.exp(v) - Math.expm1(v) / g) / g) / g; }, H = ee * (F(t) - F(t0)), H1 = ee * (F1(t) - F1(t0)); return [d * (x + g * t + Math.log(t)) - H, d - H, d * t - H1, 0, -H, -H1, -ee * (F2(t) - F2(t0))]; };
    // location and scale (z = (ln t - xb)/s): c, c' and c'' of the record's term in z, less those at its entry time
    const loc = c => (x, a, k0, t, t0, d) => { const s = Math.exp(a), r = [-d * a, 0, -d, 0, 0, 0, 0], put = (z, [v, g, h], sg) => { r[0] += sg * v; r[1] -= sg * g / s; r[2] -= sg * g * z; r[4] += sg * h / (s * s); r[5] += sg * (h * z + g) / s; r[6] += sg * (h * z * z + g * z); }; const z1 = (Math.log(t) - x) / s; put(z1, c(z1, d), 1); if (t0 > 0) { const z0 = (Math.log(t0) - x) / s; put(z0, c(z0, 0), -1); } return r; };
    if (dist === 'lognormal') return loc((z, d) => { if (d) return [-0.5 * z * z - L2, -z, -1]; const m = mills(z); return [lpn(z), -m, -m * (m - z)]; });
    if (dist === 'loglogistic') return loc((z, d) => { const q = sig(z); return d ? [z - 2 * l1e(z), 1 - 2 * q, -2 * q * (1 - q)] : [-l1e(z), -q, -q * (1 - q)]; });
    // generalized gamma (sigma, kappa); the derivatives in the prediction and sigma follow from f and S, that in kappa is taken numerically
    const lgam = q => this.ceLgam(q), lnS = (z, k) => { if (Math.abs(k) < 1e-6) return lpn(z); const g = 1 / (k * k), u = g * Math.exp(k * z), P = this.cvGamP(g, u); return k > 0 ? Math.log(Math.max(1e-300, 1 - P)) : Math.log(Math.max(1e-300, P)); }, lnf = (z, k) => { if (Math.abs(k) < 1e-6) return -0.5 * z * z - L2; const g = 1 / (k * k); return Math.log(Math.abs(k)) + g * Math.log(g) - lgam(g) + z * k * g - g * Math.exp(k * z); }, dlf = (z, k) => Math.abs(k) < 1e-6 ? -z : (1 - Math.exp(k * z)) / k;
    return (x, a, k, t, t0, d, only) => { const s = Math.exp(a), z = (Math.log(t) - x) / s, z0 = t0 > 0 ? (Math.log(t0) - x) / s : null, val = kk => (d ? lnf(z, kk) - a : lnS(z, kk)) - (z0 !== null ? lnS(z0, kk) : 0), ll = val(k); if (only) return [ll]; const h = (y) => Math.exp(lnf(y, k) - lnS(y, k)); const gz = d ? dlf(z, k) : -h(z); let gx = -gz / s, ga = -gz * z - (d ? 1 : 0); if (z0 !== null) { const m0 = h(z0); gx -= m0 / s; ga -= m0 * z0; } const e = 1e-3, D1 = (val(k + e) - val(k - e)) / (2 * e), D2 = (val(k + 2 * e) - val(k - 2 * e)) / (4 * e), D3 = (val(k + 3 * e) - val(k - 3 * e)) / (6 * e); return [ll, gx, ga, 1.5 * D1 - 0.6 * D2 + 0.1 * D3]; };
  }
  // the regularized lower incomplete gamma P(a, x)
  cvGamP(a, x) { if (!(x > 0)) return 0; const l = a * Math.log(x) - x - this.ceLgam(a); if (x < a + 1) { let s = 1 / a, t = s; for (let n = 1; n < 5000; n++) { t *= x / (a + n); s += t; if (Math.abs(t) < Math.abs(s) * 1e-17) break; } return Math.min(1, s * Math.exp(l)); } let b = x + 1 - a, c = 1e300, d = 1 / b, h = d; for (let i = 1; i < 5000; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const q = d * c; h *= q; if (Math.abs(q - 1) < 1e-16) break; } return Math.max(0, 1 - h * Math.exp(l)); }
  cvStreg(s, sp) {
    const OL = sp.OL, get = (full, min) => this.ceOptGet(OL, full, min), dO = get('distribution', 1);
    if (!sp.toks.length && dO === undefined) return this.cvReplay(s, 'streg', OL);
    const st = this.cvNeed(), bad0 = OL.find(o => [['frailty', 2], ['shared', 3], ['anc2', 4], ['constraints', 3]].some(([f, m]) => f.startsWith(o.k) && o.k.length >= m)); if (bad0) throw new Error('streg, ' + bad0.k + '() is not available here. Nothing was run.');
    const bad = OL.find(o => ![['distribution', 1], ['time', 1], ['tratio', 2], ['nohr', 4], ['level', 1], ['nolog', 4], ['log', 3], ['noshow', 4], ['vce', 3], ['robust', 1], ['cluster', 2], ['ancillary', 3], ['strata', 3], ['noconstant', 5], ['offset', 3], ['nolrtest', 5]].some(([f, m]) => f.startsWith(o.k) && o.k.length >= m)); if (bad) throw new Error('option ' + bad.k + (bad.v === true ? '' : '()') + ' not allowed');
    // [ST] streg: a distribution() is remembered from one estimation to the next
    const dm = String(dO !== undefined ? dO : this._cvDist || '').toLowerCase().trim(); if (!dm) throw new Error('distribution() is needed the first time, e.g.  streg ' + (sp.toks.join(' ') || 'x') + ', distribution(weibull)\n  (exponential, weibull, gompertz, lognormal, loglogistic or ggamma; later streg commands remember it)');
    const dist = 'exponential'.startsWith(dm) ? 'exponential' : 'weibull'.startsWith(dm) ? 'weibull' : 'gompertz'.startsWith(dm) && dm.length >= 2 ? 'gompertz' : 'lognormal'.startsWith(dm) && dm.length >= 4 || 'lnormal'.startsWith(dm) && dm.length >= 2 ? 'lognormal' : 'loglogistic'.startsWith(dm) && dm.length >= 4 || 'llogistic'.startsWith(dm) && dm.length >= 2 ? 'loglogistic' : 'ggamma'.startsWith(dm) && dm.length >= 2 || dm === 'gamma' ? 'ggamma' : ''; if (!dist) throw new Error('distribution(' + dm + ') is not one of exponential, weibull, gompertz, lognormal, loglogistic or ggamma');
    const time = get('time', 1) !== undefined, both = dist === 'exponential' || dist === 'weibull', tr = get('tratio', 2) !== undefined, aft = !both ? dist !== 'gompertz' : time || tr, ph = !aft, nohr = get('nohr', 4) !== undefined; if (time && dist === 'gompertz') throw new Error('the Gompertz model has no accelerated failure-time form; leave out time'); if (nohr && aft && both) throw new Error('nohr goes with the hazard metric (leave out time)'); if (nohr && !ph) throw new Error('nohr goes with the hazard metric (exponential, weibull or gompertz)'); if (tr && ph) throw new Error('tratio goes with the accelerated failure-time metric');
    const lvl = this.ceLevelOf(sp), nocons = get('noconstant', 5) !== undefined, offT = get('offset', 3), off = offT !== undefined ? this.cvVars(offT, 'offset')[0] : '', C = this.cvClust(sp, st), R = this.cvRows(null), ok = Float64Array.from(R.S, (v, i) => v === 1 && Number.isFinite(R.T[i]) ? 1 : NaN);
    const aT = get('ancillary', 3), sT = get('strata', 3); if ((aT !== undefined || sT !== undefined) && dist === 'exponential') throw new Error('the exponential model has no ancillary parameter for ancillary() or strata()'); if (aT !== undefined && sT !== undefined) throw new Error('only one of strata() and ancillary() can be used'); if ((aT !== undefined || sT !== undefined) && dist === 'ggamma') throw new Error('ancillary() and strata() with ggamma are not available here. Nothing was run.');
    const aToks = aT !== undefined ? String(aT).trim().split(/\s+/) : sT !== undefined ? this.cvVars(sT, 'strata').map(v => 'i.' + v) : [], A0 = aToks.length ? this.ceParseTerms(aToks) : [], aux = A0.flatMap(t => t.parts.map(p => p.f ? this.ceFac(p.v).a : this.ceNumA(p.v)));
    const extra = [ok, R.D, R.T0, ...(R.W ? [R.W] : []), ...aux, ...(C.v ? [this.ceFac(C.v).a] : []), ...(off ? [this.ceNumA(off)] : [])], D = this.cvDesign(Object.assign({}, sp, { toks: [...sp.toks, ...(sT !== undefined ? aToks : [])] }), !nocons, extra), rows = D.rows, n = rows.length;
    const AD = aToks.length ? (() => { const q = this.cvDesign({ toks: aToks, ifs: '', inm: null, wt: '', wv: '', OL: [] }, true, [Float64Array.from(D.sample, v => v ? 1 : NaN)]); return q; })() : null;
    const nm = { weibull: 'ln_p', gompertz: 'gamma', lognormal: 'lnsigma', loglogistic: 'lngamma', ggamma: 'lnsigma' }[dist], P = this.cvPar(dist, aft), t = rows.map(i => R.T[i]), t0 = rows.map(i => R.T0[i]), d = rows.map(i => R.D[i]), w = R.W ? rows.map(i => R.W[i]) : null, of = off ? rows.map(i => this.ceNumA(off)[i]) : null, kx = D.est.length;
    if (t.some(x => !(x > 0))) throw new Error('survival times must be above 0');
    const lik = (X, Aw) => { const p = X[0].length, na = dist === 'exponential' ? 0 : Aw ? Aw[0].length : 1, nk = dist === 'ggamma' ? 1 : 0, K = p + na + nk; const ONE = [1], NONE = [], each = (th, i) => { let x = of ? of[i] : 0, a = 0; for (let j = 0; j < p; j++) x += X[i][j] * th[j]; if (na) { if (Aw) for (let j = 0; j < na; j++) a += Aw[i][j] * th[p + j]; else a = th[p]; } return P(x, a, nk ? th[p + na] : 0, t[i], t0[i], d[i]); }, scr = (th, i) => { const r = each(th, i), u = new Float64Array(K); for (let j = 0; j < p; j++) u[j] = r[1] * X[i][j]; if (na) { if (Aw) for (let j = 0; j < na; j++) u[p + j] = r[2] * Aw[i][j]; else u[p] = r[2]; } if (nk) u[p + na] = r[3]; return { ll: r[0], u }; };
      const f = th => { let ll = 0; const g = new Float64Array(K), H = nk ? null : Array.from({ length: K }, () => new Float64Array(K));
        for (let i = 0; i < n; i++) { const r = each(th, i), wi = w ? w[i] : 1, Xi = X[i], Ai = na ? (Aw ? Aw[i] : ONE) : NONE; ll += wi * r[0]; for (let j = 0; j < p; j++) g[j] += wi * r[1] * Xi[j]; for (let j = 0; j < na; j++) g[p + j] += wi * r[2] * Ai[j]; if (nk) { g[p + na] += wi * r[3]; continue; }
          for (let j = 0; j < p; j++) { for (let c = 0; c <= j; c++) H[j][c] += wi * r[4] * Xi[j] * Xi[c]; for (let c = 0; c < na; c++) H[p + c][j] += wi * r[5] * Xi[j] * Ai[c]; } for (let j = 0; j < na; j++) for (let c = 0; c <= j; c++) H[p + j][p + c] += wi * r[6] * Ai[j] * Ai[c]; }
        if (H) for (let j = 0; j < K; j++) for (let c = 0; c < j; c++) H[c][j] = H[j][c]; return H ? { ll, g, H } : { ll, g }; }; return { f, scr, K, p }; };
    // the constant-only model first, then the whole one from its estimates
    const sumD = d.reduce((a, x, i) => a + (w ? w[i] : 1) * x, 0), sumT = t.reduce((a, x, i) => a + (w ? w[i] : 1) * (x - t0[i]), 0); if (!(sumD > 0)) throw new Error('no failures in the data; nothing to estimate'); const h0 = Math.log(sumD / sumT), mlt = t.reduce((a, x) => a + Math.log(x), 0) / n;
    const c0 = ph ? (dist === 'gompertz' ? h0 : h0) : both ? -h0 : mlt, st0 = m => { const v = new Float64Array(m.K); return v; }, L0 = lik(rows.map(() => [1]), AD ? AD.X : null), s0 = st0(L0); s0[0] = c0; const acons = AD ? AD.est.length - 1 : 0; if (!both && dist !== 'gompertz') s0[1 + acons] = dist === 'loglogistic' ? -0.5 : 0; if (dist === 'ggamma') s0[2] = 0.5;
    const f0 = nocons ? null : this.ceNewton(L0.f, s0, 300), L = lik(D.X, AD ? AD.X : null), s1 = st0(L); let cj = -1; D.est.forEach((j, a) => { if (!D.cols[j].parts.length) cj = a; }); if (f0) { if (cj >= 0) s1[cj] = f0.th[0]; for (let j = 1; j < L0.K; j++) s1[kx + j - 1] = f0.th[j]; }
    const F = kx === 1 && cj === 0 && f0 ? f0 : this.ceNewton(L.f, s1, 300); if (!F.conv) throw new Error('convergence not achieved');
    // build .154: generalized gamma has a numerical Hessian; a fourth-order difference of the gradient gives its standard errors to 7 digits
    if (dist === 'ggamma') { const Kq = F.th.length, H = Array.from({ length: Kq }, () => new Float64Array(Kq)); for (let j = 0; j < Kq; j++) { const h = 2e-3 / (j < kx ? D.X.reduce((m, x) => Math.max(m, Math.abs(x[j])), 1) : 1), at = q => { const v = Float64Array.from(F.th); v[j] += q * h; return L.f(v).g; }, a1 = at(1), b1 = at(-1), a2 = at(2), b2 = at(-2); for (let a = 0; a < Kq; a++) H[a][j] = (8 * (a1[a] - b1[a]) - (a2[a] - b2[a])) / (12 * h); } for (let a = 0; a < Kq; a++) for (let c = 0; c < a; c++) H[a][c] = H[c][a] = (H[a][c] + H[c][a]) / 2; F.H = H; }
    const I = F.H.map(h => Array.from(h, v => -v)), iv = this.ceInvsym(I, 1e-12); let V = iv.inv, G = null; if (C.on) { const fr = w && !C.v && st.wt === 'fweight', U = rows.map((_, i) => { const u = L.scr(F.th, i).u; return w ? u.map(v => v * (fr ? Math.sqrt(w[i]) : w[i])) : u; }), mt = this.ceMeat(U, C.v ? rows.map(i => this.ceFac(C.v).a[i]) : null); G = fr ? rows.reduce((a, _, i) => a + w[i], 0) : mt.G; V = this.ceSand(iv.inv, mt.M, G / (G - 1)); }
    const xcols = [...(dist === 'exponential' ? [] : AD ? AD.est.map(j => Object.assign({}, AD.cols[j], { eq: nm })) : [{ name: '/' + nm, parts: null, omit: '', aux: dist === 'weibull' ? [['p', 1], ['1/p', -1]] : dist === 'lognormal' || dist === 'ggamma' ? [['sigma', 1]] : dist === 'loglogistic' ? [['gamma', 1]] : [] }]), ...(dist === 'ggamma' ? [{ name: '/kappa', parts: null, omit: '' }] : [])];
    const Mk = this.ceMakeE(D, F.th, V, xcols); if (AD) { const bs = AD.cols.filter(c => c.omit).map(c => Object.assign({}, c, { eq: nm })); if (bs.length) { const at = D.cols.length; Mk.cols.splice(at, 0, ...bs); const ex = a => { const x = Array.from(a); x.splice(at, 0, ...bs.map(() => 0)); return Float64Array.from(x); }; Mk.b = ex(Mk.b); const VV = Mk.V.map(ex); VV.splice(at, 0, ...bs.map(() => new Float64Array(Mk.cols.length))); Mk.V = VV; } }
    const dn = { weibull: 'Weibull', exponential: 'Exponential', lognormal: 'Lognormal', loglogistic: 'Loglogistic', gompertz: 'Gompertz', ggamma: 'Generalized gamma' }[dist];
    const e = { cmd: 'streg', depvar: '_t', ...Mk, df_r: 0, ll: F.ll, ll0: f0 ? f0.ll : NaN, rank: F.th.length, family: 'survival', link: 'log', sample: D.sample, w: null, wtype: st.wt, vce: C.on ? (C.v ? 'cluster' : 'robust') : 'oim', vcetype: C.on ? 'Robust' : '', G: C.v ? [G] : null, clv: C.v ? [C.v] : null, offset: off ? this.ceNumA(off) : null, offName: off, offKind: 'offset', level: lvl, notes: D.notes, title: dn + (ph ? ' PH' : ' AFT') + ' regression', sub: sT !== undefined ? ['Strata variable: ' + this.cvVars(sT, 'strata').join(' ')] : [], ph, anceq: !!AD, cons: cj >= 0, eform: AD || nohr ? '' : ph ? 'Haz. ratio' : tr ? 'Time ratio' : '', cv: { dist, aft, rows, st, kx, nm, AD } };
    this.cvStats(e, R, rows, st); const slopes = D.est.filter(j => D.cols[j].parts.length).length; if (C.on || nocons) { const wa = this.cvWald(e); e.chi2 = wa.W; e.chi2df = wa.q; if (nocons) e.vceWald = true; } else { e.chi2 = slopes ? 2 * (e.ll - e.ll0) : 0; e.chi2df = slopes; } if (!slopes) e.chi2 = NaN;
    this._cvDist = dist;
    const rc = this.cvStregR(e, D, sp, st, R, { dist, aft, ph, AD, C, off, nocons, lvl });
    return this.cvFinish(s, e, rc, this.cvHead(st, get('noshow', 4) !== undefined));
  }

  // R: streg's parameters from survreg (accelerated failure time; the hazard metric is -b/scale), or from flexsurv where survreg has no such model
  cvStregR(e, D, sp, st, R, o) {
    const { dist, ph, AD, C, off, nocons, lvl } = o, rhs = (nocons ? '0 + ' : '') + this.ceRhs(D) + (off ? ' + offset(' + this.cdRq(off) + ')' : ''), fx = R.W && st.wt === 'fweight' && C.on && !C.v, w = R.W && !fx ? ', weights = ' + this.cdRq(st.wv) : '', dat = fx ? 'dw' : this.cvSubR(sp.ifs), ld = { exponential: '', weibull: 'ln_p', gompertz: 'gamma', lognormal: 'lnsigma', loglogistic: 'lngamma', ggamma: 'lnsigma' }[dist], L = [], K = D.est.length, rob = C.on, ef = e.eform;
    if (!AD && /^(exponential|weibull|lognormal|loglogistic)$/.test(dist) && !R.rows.some(i => R.T0[i] > 0)) {
      if (fx) { e.fwx = true; L.push(this.crFw(st.wv, this.cvSubR(sp.ifs))); }
      L.push('m <- survival::survreg(survival::Surv(`_t`, `_d`) ~ ' + rhs + ', data = ' + dat + w + ', dist = "' + dist + '"' + (rob ? C.v ? ', cluster = ' + this.cdRq(C.v) : ', robust = TRUE' : '') + ', control = survival::survreg.control(rel.tolerance = 1e-12, maxiter = 100))', 'b <- coef(m); k <- length(b); s <- m$scale; V <- vcov(m)' + (rob ? (e.G && e.G[0] ? '; N <- ' + e.G[0] : '; N <- nrow(m$y)') + '; V <- V * N / (N - 1)' : ''));
      if (dist === 'exponential') { if (ph) L.push('b <- -b   # the hazard metric'); }
      else L.push(ph ? 'J <- rbind(cbind(-diag(k) / s, b / s), c(rep(0, k), -1)); b <- c(-b / s, ln_p = -log(s)); V <- J %*% V %*% t(J)   # the hazard metric is -b/scale' : dist === 'weibull' ? 'J <- diag(c(rep(1, k), -1)); b <- c(b, ln_p = -log(s)); V <- J %*% V %*% t(J)' : 'b <- c(b, ' + ld + ' = log(s))');
      L.push('d <- as.data.frame(unclass(m$y)); w <- ' + (R.W && !fx ? 'm$weights' : '1') + '; ll <- m$loglik[2] + sum(w * d[, 2] * log(d[, 1]))   # Stata\'s log likelihood is that of ln(t)');
      L.push('se <- sqrt(diag(V))');
    } else { L.push(...this.cvStregMl(e, D, sp, st, R, o)); L.ml = 1; }   // build .158: the likelihood itself, to Stata's digits (flexsurv stops early)
    L.push(this.crTab('b', 'se', lvl, 0, ''));
    { const z = 'qnorm(' + (0.5 + lvl / 200) + ')', x = { weibull: 'p', lognormal: 'sigma', loglogistic: 'gamma', ggamma: 'sigma' }[dist]; if (x && !AD) L.push('a <- b[k + 1]; h <- ' + z + ' * se[k + 1]; rbind(' + x + ' = c(exp(a), exp(a) * se[k + 1], exp(a - h), exp(a + h))' + (dist === 'weibull' ? ', `1/p` = c(exp(-a), exp(-a) * se[k + 1], exp(-a - h), exp(-a + h))' : '') + ')'); }
    if (ef) L.push(this.crTab('b[1:k]', 'se[1:k]', lvl, 0, ef === 'Haz. ratio' ? 'HR' : 'TR'));
    if (L.ml) { L.push(this._cvMl); L.push(st.wt === 'fweight' ? 'c(failures = sum(w * d$`_d`), at_risk = sum(w * (d$`_t` - d$`_t0`)))' : 'with(d, c(failures = sum(`_d`), at_risk = sum(`_t` - `_t0`)))'); return L.join('\n'); }
    const sl = D.est.filter(j => D.cols[j].parts.length).length, r2 = rob || nocons;
    L.push(r2 && sl ? 'i <- ' + (nocons ? '1:k' : '2:k') + '; W <- sum(b[i] * solve(V[i, i], b[i])); c(ll = ll, Wald = W, p = pchisq(W, ' + sl + ', lower.tail = FALSE))' : sl ? 'll0 <- update(m, . ~ 1' + (off ? ' + offset(' + this.cdRq(off) + ')' : '') + ')$loglik[2]; LR <- 2 * (m$loglik[2] - ll0); c(ll = ll, LR = LR, p = pchisq(LR, ' + sl + ', lower.tail = FALSE))' : 'c(ll = ll)');
    { const u = st.wt === 'fweight' && !fx ? this.cdRq(st.wv) + ' * ' : ''; L.push('with(' + (fx ? 'dw' : 'subset(df, `_st` == 1)') + ', c(failures = sum(' + u + '`_d`), at_risk = sum(' + (u ? u + '(`_t` - `_t0`)' : '`_t` - `_t0`') + ')))'); } return L.join('\n');
  }
  // build .158: the R code of a parametric model with late entry, an ancillary equation or the generalized gamma: the log
  // likelihood of each record (that of ln(t), as Stata) maximized with fit(); then the same tables as the other models
  cvStregMl(e, D, sp, st, R, o) {
    const { dist, ph, AD, C, off, nocons } = o, q = v => this.cdRq(v), rhs = this.ceRhs(D) || '1', zr = AD ? this.ceRhs(AD, false) || '1' : '', K = D.est.length, sl = D.est.filter(j => D.cols[j].parts.length).length, vs = [...new Set([...D.terms, ...(AD ? AD.terms : [])].flatMap(t => t.parts.map(p => p.v)).concat(off || [], C.v || []))], na = dist === 'exponential' ? 0 : dist === 'ggamma' ? 2 : AD ? AD.est.length : 1, an = { weibull: 'ln_p', gompertz: 'gamma', lognormal: 'lnsigma', loglogistic: 'lngamma', ggamma: 'lnsigma' }[dist], rob = C.on, sm = /^(lognormal|loglogistic)$/.test(dist);
    const L = ['d <- ' + this.cvSubR(sp.ifs) + (vs.length ? '; d <- d[complete.cases(d[c(' + vs.map(v => JSON.stringify(v)).join(', ') + ')]), ]' : '') + (R.W && st.wt === 'fweight' && rob && !C.v ? '; d <- d[rep(seq_len(nrow(d)), d$' + q(st.wv) + '), ]   # one row for each observation of the frequency weights' : ''), 'X <- model.matrix(~ ' + (nocons ? '0 + ' : '') + rhs + ', d); X <- X[, sort(qr(X)$pivot[seq_len(qr(X)$rank)]), drop = FALSE]; k <- ncol(X)' + (AD ? '; Z <- model.matrix(~ ' + zr + ', d); Z <- Z[, sort(qr(Z)$pivot[seq_len(qr(Z)$rank)]), drop = FALSE]' : ''), 't <- d$`_t`; t0 <- d$`_t0`; i <- d$`_d`; w <- ' + (R.W ? (st.wt === 'fweight' && rob && !C.v ? '1' : 'd$' + q(st.wv)) : '1') + '; o <- ' + (off ? 'd$' + q(off) : '0')];
    const f = { exponential: ph ? 'i * (x + log(t)) - exp(x) * (t - t0)' : 'i * (log(t) - x) - exp(-x) * (t - t0)', weibull: ph ? 'p <- exp(a); i * (x + a + p * log(t)) - exp(x) * (t^p - t0^p)' : 'p <- exp(a); i * (a + p * (log(t) - x)) - exp(-p * x) * (t^p - t0^p)', gompertz: 'i * (x + a * t + log(t)) - exp(x) * (expm1(a * t) - expm1(a * t0)) / a', lognormal: 'z <- (log(t) - x) / exp(a); ifelse(i == 1, dnorm(z, log = TRUE) - a, pnorm(-z, log.p = TRUE)) - pnorm((x - log(t0)) / exp(a), log.p = TRUE)', loglogistic: 'z <- (log(t) - x) / exp(a); ifelse(i == 1, dlogis(z, log = TRUE) - a, plogis(-z, log.p = TRUE)) - plogis((x - log(t0)) / exp(a), log.p = TRUE)', ggamma: 'c <- b[["kappa"]]; g <- c^-2; u <- function(t) g * exp(sign(c) * abs(c) * (log(t) - x) / exp(a)); S <- function(t) pgamma(u(t), g, lower.tail = c < 0, log.p = TRUE); ifelse(i == 1, g * log(g) - a - log(g) / 2 - lgamma(g) + (log(t) - x) / exp(a) / c - u(t), S(t)) - ifelse(t0 > 0, S(t0), 0)' }[dist];
    const at = na ? (AD ? 'a <- drop(Z %*% b[ncol(X) + 1:ncol(Z)]); ' : 'a <- b[["' + an + '"]]; ') : '', s0 = na ? (AD ? 'setNames(c(' + (dist === 'gompertz' ? '0.01 / mean(t)' : dist === 'loglogistic' ? '-0.5' : '0') + ', rep(0, ncol(Z) - 1)), paste0("' + an + ':", colnames(Z)))' : an + ' = ' + (dist === 'gompertz' ? '0.01 / mean(t)' : dist === 'loglogistic' ? '-0.5' : '0') + (dist === 'ggamma' ? ', kappa = 0.5' : '')) : '', c0 = (ph ? '' : sm || dist === 'ggamma' ? '' : '-') + (sm || dist === 'ggamma' ? 'mean(log(t))' : 'log(sum(w * i) / sum(w * (t - t0)))');
    L.push('l <- function(b) { x <- o + drop(X %*% b[seq_len(ncol(X))]); ' + at + f.replace(/^((?:[\w$]+ <- (?:[^;{}]|\{[^}]*\})*; )*)([\s\S]*)$/, (m, p, r) => p + 'w * (' + r + ')') + ' }   # each record: d ln h(t) + ln S(t) - ln S(t0), that of ln(t)', this.crFit(R.rows.length * (K + na) > 6000));
    if (!nocons && sl) L.push('X1 <- X; X <- X1[, 1, drop = FALSE]; m0 <- fit(l, c(' + ['`(Intercept)` = ' + c0, s0].filter(Boolean).join(', ') + '))   # the constant alone', 'X <- X1; m <- fit(l, c(m0$coefficients[1], setNames(rep(0, k - 1), colnames(X)[-1]), m0$coefficients[-1]))');
    else L.push('m <- fit(l, c(' + (nocons ? 'setNames(rep(0, k), colnames(X))' : '`(Intercept)` = ' + c0) + (s0 ? ', ' + s0 : '') + '))');
    if (rob) L.push((C.v ? 'S <- rowsum(m$S, d$' + q(C.v) + ')' : 'S <- m$S') + '; n <- nrow(S); m$V <- n / (n - 1) * m$V %*% crossprod(S) %*% m$V   # ' + (C.v ? 'clustered' : 'robust'));
    L.push('b <- m$coefficients; V <- m$V; se <- sqrt(diag(V)); ll <- m$ll');
    this._cvMl = rob || nocons ? (sl ? 'i <- ' + (nocons ? '1:k' : '2:k') + '; W <- sum(b[i] * solve(V[i, i], b[i])); c(ll = ll, Wald = W, p = pchisq(W, ' + sl + ', lower.tail = FALSE))' : 'c(ll = ll)') : sl ? 'LR <- 2 * (ll - m0$ll); c(ll = ll, LR = LR, p = pchisq(LR, ' + sl + ', lower.tail = FALSE))' : 'c(ll = ll)'; return L;
  }
  // ---------- after stcox and streg ----------
  cvPredict(s) {
    const e = this._ceE; let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const inm = this.ceInMask(body); if (inm) body = body.replace(inm.text, ' '); let ifs = ''; { const m = body.match(/\s+if\s+(.+)$/); if (m) { ifs = m[1]; body = body.slice(0, m.index); } }
    const toks = body.trim().split(/\s+/).filter(Boolean); let ty = 'float'; if (/^(double|float)$/i.test(toks[0] || '')) ty = toks.shift().toLowerCase(); if (toks.length !== 1) throw new Error('predict needs one new variable name, e.g.  predict h, ' + (e.cmd === 'stcox' ? 'hr' : 'surv')); const nm = toks[0];
    if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(nm)) throw new Error(nm + ' is not a valid variable name'); if (this._raw.names.includes(nm)) throw new Error('variable ' + nm + ' already defined');
    const cox = e.cmd === 'stcox', LS = cox ? ['hr', 'xb', 'stdp', 'basesurv', 'basechazard', 'basehc', 'csnell', 'mgale', 'deviance'] : ['median', 'time', 'lntime', 'mean', 'hr', 'xb', 'stdp', 'hazard', 'surv', 'csnell', 'mgale', 'deviance'], ks = this.ceOptList(opt).map(o => o.k), of = k => ({ mg: 'mgale', cs: 'csnell', csn: 'csnell', s: 'surv', survival: 'surv', haz: 'hazard', basec: 'basechazard', bases: 'basesurv' })[k] || LS.find(x => x === k) || LS.find(x => x.startsWith(k) && k.length >= 3), sel = ks.map(k => { const x = of(k); if (!x) throw new Error('predict, ' + k + ' is not available after ' + e.cmd + ' here (available: ' + LS.join(', ') + '). Nothing was run.'); return x; });
    const mean = sel.includes('mean'), ln = sel.includes('lntime'), what = cox ? sel[0] || 'hr' : sel.find(x => !['median', 'time', 'lntime', 'mean'].includes(x)) || 'time', starred = /^(base|csnell|mgale|deviance)/.test(what) || (!cox && /^(surv|hazard|csnell|mgale|deviance)$/.test(what));
    if (cox && e.cv.tvc.length && what !== 'hr' && what !== 'xb' && what !== 'stdp') throw new Error('predict, ' + what + ' is not available after stcox with tvc(), as in Stata (split the records with stsplit there). Nothing was run.'); if (!cox && e.cv.AD) throw new Error('predict after streg with ancillary() or strata() gives xb and stdp only here'); if (what === 'hr' && !cox && !e.ph) throw new Error('hr goes with the hazard metric');
    const n = this._raw.n, out = new Float64Array(n), mk = this.ceIfMask(ifs, e); out.fill(NaN); const st = e.cv.st, T = this.cvRaw('_t'), T0 = this.cvRaw('_t0'), Dv = this.cvRaw('_d'), xb = i => this.cvXb(e, i);
    const base = cox && starred ? (() => { const o = e.cv.o, rs = e.cv.rows, r = rs.map(i => Math.exp(xb(i))), by = new Map(), codes = o.str ? [...new Set(o.str)] : [0]; for (const c of codes) by.set(c, this.cvBase({ t: o.t, t0: o.t0, d: o.d, r }, j => !o.str || o.str[j] === c)); return { by, at: new Map(rs.map((i, j) => [i, o.str ? o.str[j] : 0])) }; })() : null;
    const step = (L, t, f, z) => { let v = z; for (const q of L) { if (q.t > t) break; v = q[f]; } return v; }, sf = cox ? null : this.cvSurvF(e), H = i => { if (cox) { const L = base.by.get(base.at.get(i)); return Math.exp(xb(i)) * (step(L, T[i], 'H', 0) - step(L, T0[i], 'H', 0)); } return -(sf(xb(i), T[i])[0] - (T0[i] > 0 ? sf(xb(i), T0[i])[0] : 0)); };
    for (let i = 0; i < n; i++) { if (!mk[i] || (inm && !inm.mk[i]) || (starred && !e.sample[i])) continue; const x = xb(i); if (!Number.isFinite(x)) continue;
      if (what === 'xb') out[i] = x; else if (what === 'hr') { let y = x; if (!cox) { const c = e.cols.findIndex(q => q.parts && !q.parts.length && !q.eq); if (c >= 0) y -= e.b[c]; } out[i] = Math.exp(y); }
      else if (what === 'stdp') { const g = e.cols.map(c => c.omit || !c.parts || c.eq ? 0 : this.ceColVal(c, i)); out[i] = Math.sqrt(this.ceQuad(e.V, g)); }
      else if (what === 'basesurv') out[i] = step(base.by.get(base.at.get(i)), T[i], 'S', 1); else if (what === 'basechazard') out[i] = step(base.by.get(base.at.get(i)), T[i], 'H', 0); else if (what === 'basehc') { const q = Dv[i] ? base.by.get(base.at.get(i)).find(z => z.t === T[i]) : null; out[i] = q ? q.h : NaN; }
      else if (what === 'surv') out[i] = Math.exp(sf(x, T[i])[0] - (T0[i] > 0 ? sf(x, T0[i])[0] : 0)); else if (what === 'hazard') out[i] = Math.exp(sf(x, T[i])[1]); else if (what === 'time') { const v = this.cvTimeOf(e, x, mean); out[i] = ln ? Math.log(v) : v; }
      else out[i] = H(i); }
    if (/^(csnell|mgale|deviance)$/.test(what)) {   // one value per subject, on its last record, as Stata's default
      const ia = st.id ? this.ceFac(st.id).a : null, last = new Map(), sm = new Map(), dd = new Map(); for (let i = 0; i < n; i++) { if (!Number.isFinite(out[i])) continue; const k = ia ? ia[i] : i; sm.set(k, (sm.get(k) || 0) + out[i]); dd.set(k, (dd.get(k) || 0) + Dv[i]); if (!last.has(k) || T[i] > T[last.get(k)]) last.set(k, i); }
      const v = new Float64Array(n); v.fill(NaN); for (const [k, i] of last) { const c = sm.get(k), d = dd.get(k), m = d - c; v[i] = what === 'csnell' ? c : what === 'mgale' ? m : Math.sign(m) * Math.sqrt(Math.max(0, -2 * (m + (d > 0 ? d * Math.log(d - m) : 0)))); } out.set(v); }
    const lab = { hr: cox ? 'Hazard ratio' : 'Hazard ratio', xb: 'Linear prediction', stdp: 'S.E. of the prediction', basesurv: 'Baseline survivor', basechazard: 'Cumulative baseline hazard', basehc: 'Baseline hazard contribution', csnell: 'Cox–Snell residual', mgale: 'Martingale residual', deviance: 'Deviance residual', surv: 'Survivor', hazard: 'Hazard', time: 'Predicted ' + (mean ? 'mean' : 'median') + (ln ? ' log' : '') + ' time' }[what];
    if (ty === 'float') for (let i = 0; i < n; i++) out[i] = Number.isFinite(out[i]) ? Math.fround(out[i]) : NaN; const inM = this.cvIn(); let miss = 0; for (let i = 0; i < n; i++) if (inM(i) && !Number.isFinite(out[i])) miss++;
    this.addDerivedCol(nm, { k: 'n', a: out }, lab, 'gen'); this._raw.stype = this._raw.stype || {}; this._raw.stype[nm] = ty; this.clearMemo();
    const notes = []; if (cox && !sel.length) notes.push('(option hr assumed; hazard ratio)'); if (!cox && what === 'time' && !(sel.includes('median') || mean)) notes.push(ln ? '(option median lntime assumed; predicted median log time)' : '(option median time assumed; predicted median time)'); if (miss) notes.push('(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)');
    return this.ceDone(s, notes.join('\n'), cox ? 'df$' + nm + ' <- predict(m, newdata = df, type = "' + (what === 'hr' ? 'risk", reference = "zero' : 'lp", reference = "zero') + '")' : '# predict(m, …)', 'predict ' + nm);
  }
  // streg: [ln S(t), ln h(t)] at a linear prediction
  cvSurvF(e) {
    const { dist, aft } = e.cv, P = this.cvPar(dist, aft), an = e.cols.map((c, j) => j).filter(j => !e.cols[j].parts), a = an.length ? e.b[an[0]] : 0, k = an.length > 1 ? e.b[an[1]] : 0; return (x, t) => { const S = P(x, a, k, t, 0, 0, true)[0], f = P(x, a, k, t, 0, 1, true)[0] - Math.log(t); return [S, f - S]; };
  }
  // the median (or mean) survival time
  cvTimeOf(e, x, mean) {
    const { dist, aft } = e.cv, j = e.cols.findIndex(c => !c.parts), a = j >= 0 ? e.b[j] : 0; const m = Math.log(2);
    if (dist === 'exponential' || dist === 'weibull') { const p = dist === 'weibull' ? Math.exp(a) : 1, lam = aft ? x : -x / p; return Math.exp(lam) * (mean ? Math.exp(this.ceLgam(1 + 1 / p)) : Math.pow(m, 1 / p)); }
    if (dist === 'lognormal') return Math.exp(x + (mean ? Math.exp(2 * a) / 2 : 0)); if (dist === 'loglogistic') { const g = Math.exp(a); return mean ? (g < 1 ? Math.exp(x) * g * Math.PI / Math.sin(g * Math.PI) : NaN) : Math.exp(x); }
    if (dist === 'gompertz' && !mean) { const v = 1 + a * m * Math.exp(-x); return v > 0 ? Math.log(v) / a : NaN; } if (mean) throw new Error('predict, mean time is not available after ' + dist + ' here');
    const F = this.cvSurvF(e); let lo = -50, hi = 50; for (let i = 0; i < 200; i++) { const q = (lo + hi) / 2; if (F(x, Math.exp(q))[0] > -m) lo = q; else hi = q; } return Math.exp((lo + hi) / 2);
  }
  // estat phtest [, log km rank time(var) detail]: the test on scaled Schoenfeld residuals (Grambsch and Therneau 1994)
  cvPhtest(s) {
    const e = this._ceE; if (!e || e.cmd !== 'stcox') return this.ceFail('estat phtest is available after stcox'); const OL = this.ceOptList((() => { const c = this.cxTopComma(s); return c >= 0 ? s.slice(c + 1) : ''; })()), bad = OL.find(o => !/^(log|km|rank|detail|det|d)$/.test(o.k)); if (bad) return this.ceFail('estat phtest, ' + bad.k + (bad.v === true ? '' : '()') + ' is not available here (log, km, rank and detail are). Nothing was run.');
    if (e.cv.tvc.length) return this.ceFail('estat phtest is not available after stcox with tvc()'); const { o, M, ties } = e.cv, K = M.b.length, R0 = []; this.cvCoxLik(o, M.Q, M.b, ties, q => { const mb = new Float64Array(K); for (const z of q.steps) for (let a = 0; a < K; a++) mb[a] += z.mu[a] / q.steps.length; for (const i of q.dead) { const v = q.xv(i); R0.push({ t: q.t, f: e.wtype === 'fweight' && o.w ? o.w[i] : 1, r: Float64Array.from(v, (x, a) => x - mb[a]) }); } });   // build .158: f: a failure with a frequency weight counts that many times R0.sort((a, b) => a.t - b.t);
    const has = k => OL.some(x => x.k === k), nd = R0.reduce((a, q) => a + q.f, 0), fn = has('log') ? ['Log(t)', t => Math.log(t)] : has('rank') ? ['Rank(t)', null] : has('km') ? ['1 – KM(t)', null] : ['Analysis time', t => t]; let g = R0.map(q => fn[1] ? fn[1](q.t) : 0);
    if (has('rank')) { const at = new Map(); R0.forEach(q => at.set(q.t, (at.get(q.t) || 0) + q.f)); let c = 0; for (const [t, n] of [...at].sort((a, b) => a[0] - b[0])) { at.set(t, c + (n + 1) / 2); c += n; } g = R0.map(q => at.get(q.t)); } if (has('km')) { const rs = e.cv.rows, RR = this.cvRows(null), L = this.cvCurve(rs, RR); g = R0.map(q => { let S = 1; for (const z of L) { if (z.t >= q.t) break; S = z.S; } return 1 - S; }); }
    const gm = g.reduce((a, b, i) => a + R0[i].f * b, 0) / nd, sg = g.reduce((a, b, i) => a + R0[i].f * (b - gm) ** 2, 0), VV = M.V, sc = R0.map(q => VV.map(r => nd * r.reduce((a, v, j) => a + v * q.r[j], 0))), u = new Float64Array(K); R0.forEach((q, i) => { for (let a = 0; a < K; a++) u[a] += q.f * (g[i] - gm) * q.r[a]; });
    const est = e.cols.map((c, j) => j).filter(j => e.cols[j].parts && !e.cols[j].omit), rows = est.map((j, a) => { const y = sc.map(r => r[a]), ym = y.reduce((p, q, i) => p + R0[i].f * q, 0) / nd; let sxy = 0, syy = 0; y.forEach((v, i) => { sxy += R0[i].f * (g[i] - gm) * (v - ym); syy += R0[i].f * (v - ym) ** 2; }); const c2 = y.reduce((p, v, i) => p + R0[i].f * (g[i] - gm) * v, 0) ** 2 / (nd * VV[a][a] * sg); return { j, rho: sxy / Math.sqrt(sg * syy), c2 }; }); let gl = 0; for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) gl += nd * u[a] * VV[a][b] * u[b]; gl /= sg;
    const P = (v, w) => String(v).padStart(w), det = has('detail') || has('det') || has('d'), pv = (c, d) => this._E.pChi2(c, d).toFixed(4), cl = c => (c.parts.length === 1 && c.parts[0].f ? c.name : c.name), out = ['', 'Test of proportional-hazards assumption', '', 'Time function: ' + fn[0]];
    const w = det ? 56 : 46, rule = '-'.repeat(13) + '+' + '-'.repeat(w - 14);   // build .154: Stata 19's table
    if (det) { out.push('-'.repeat(w), ' '.repeat(13) + '|' + P('rho', 11) + P('chi2', 9) + P('df', 9) + P('Prob>chi2', 13), rule); for (const c of e.cols) { if (!c.parts || c.eq) continue; const j = e.cols.indexOf(c), r = rows.find(x => x.j === j); out.push(P(this.abbr(cl(c), 12), 12) + ' |' + (r ? P(r.rho.toFixed(5), 11) + P(r.c2.toFixed(2), 9) + P(1, 9) + P(pv(r.c2, 1), 13) : P('.', 11) + P('.', 9) + P(1, 9) + P('.', 12))); } out.push(rule, ' Global test |' + P('', 11) + P(gl.toFixed(2), 9) + P(K, 9) + P(pv(gl, K), 13), '-'.repeat(w)); }
    else out.push('-'.repeat(w), ' '.repeat(13) + '|' + P('chi2', 10) + P('df', 9) + P('Prob>chi2', 13), rule, ' Global test |' + P(gl.toFixed(2), 10) + P(K, 9) + P(pv(gl, K), 13), '-'.repeat(w));
    this._cpR = { chi2: gl, df: K, p: this._E.pChi2(gl, K) }; return this.ceDone(s, out.join('\n'), 'r <- as.matrix(residuals(m, "schoenfeld")); x <- as.numeric(rownames(r)); n <- nrow(r); Vn <- if (is.null(m$naive.var)) m$var else m$naive.var\ng <- ' + (has('log') ? 'log(x)' : has('km') ? '{ z <- survival::survfit(survival::Surv(`_t0`, `_t`, `_d`) ~ 1, data = ' + (e.fwx ? 'dw' : 'subset(df, `_st` == 1)') + '); 1 - c(1, z$surv)[findInterval(x, z$time, left.open = TRUE) + 1] }' : has('rank') ? 'rank(x)' : 'x') + '; g <- g - mean(g); R <- n * r %*% Vn   # scaled Schoenfeld residuals\n' + (det ? 'z <- colSums(g * R)^2 / (n * diag(Vn) * sum(g^2)); cbind(rho = drop(cor(g, R)), chi2 = z, df = 1, p = pchisq(z, 1, lower.tail = FALSE))\n' : '') + 'u <- colSums(g * r); X <- n * sum(u * (Vn %*% u)) / sum(g^2); c(global = X, df = ' + K + ', p = pchisq(X, ' + K + ', lower.tail = FALSE))   # survival::cox.zph(m) has the exact score test (R 3.0 and later): close, not identical', 'estat phtest');
  }

  // stgen newvar = function (build .154, [ST] stgen): a value for a subject's whole history, over the records stset uses
  cvStgen(s) {
    const st = this.cvNeed(), m = s.match(/^\w+\s+(?:(byte|int|long|float|double)\s+)?([A-Za-z_]\w*)\s*=\s*(\w+)\s*\((.*)\)\s*$/i); if (!m) throw new Error('stgen: use  stgen newvar = nfailures()  or  stgen newvar = ever(exp)'); const nm = m[2], fn = m[3].toLowerCase(), ex = m[4].trim();
    if (!/^(ever|never|always|min|max|when|when0|count|count0|minage|maxage|avgage|nfailures|ngaps|gaplen|hasgap)$/.test(fn)) throw new Error('unknown function ' + fn + '()'); if (this._raw.names.includes(nm)) throw new Error('variable ' + nm + ' already defined'); const no = /^(nfailures|ngaps|gaplen|hasgap)$/.test(fn); if (no ? ex : !ex) throw new Error(fn + '() ' + (no ? 'takes no expression' : 'needs an expression'));
    const n = this._raw.n, R = this.cvRows(null), ia = st.id ? this.ceFac(st.id).a : null, V = no ? null : (() => { const r = /^(min|max|minage|maxage|avgage)$/.test(fn) ? this.stataCond(ex, { values: true }) : this.stataCond(ex); if (r.error) throw new Error(r.error); return r.vals || r.mask; })(), tv = this.cvRaw(st.t), out = new Float64Array(n).fill(NaN), by = new Map(); for (const i of R.rows) { const k = ia ? ia[i] : i; if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
    for (const g of by.values()) { g.sort((a, b) => R.T[a] - R.T[b]); const vs = V ? g.map(i => V[i]) : [], ok = vs.filter(Number.isFinite), first = vs.findIndex(v => v), all = x => g.forEach(i => { out[i] = x; }); let c = 0, p = null;
      if (fn === 'ever') all(first >= 0 ? 1 : 0); else if (fn === 'never') all(first >= 0 ? 0 : 1); else if (fn === 'always') all(vs.every(Boolean) ? 1 : 0); else if (fn === 'min' || fn === 'minage') all(ok.length ? Math.min(...ok) : NaN); else if (fn === 'max' || fn === 'maxage') all(ok.length ? Math.max(...ok) : NaN); else if (fn === 'avgage') all(ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : NaN);
      else if (fn === 'when') all(first >= 0 ? tv[g[first]] : NaN); else if (fn === 'when0') all(first >= 0 ? tv[g[first]] - (R.T[g[first]] - R.T0[g[first]]) * st.scale : NaN);
      else g.forEach((i, k) => { const gap = p !== null && R.T0[i] > R.T[p]; if (fn === 'count0') { c += vs[k] ? 1 : 0; out[i] = c; } else if (fn === 'count') { out[i] = c; c += vs[k] ? 1 : 0; } else if (fn === 'nfailures') { out[i] = c; c += R.D[i]; } else if (fn === 'ngaps') { c += gap ? 1 : 0; out[i] = c; } else if (fn === 'gaplen') out[i] = gap ? R.T0[i] - R.T[p] : 0; else { c = c || gap ? 1 : 0; out[i] = c; } p = i; });
      if (fn === 'hasgap') all(c); }
    this.addDerivedCol(nm, { k: 'n', a: out }, '', 'gen'); this._raw.stype = this._raw.stype || {}; this._raw.stype[nm] = (m[1] || 'float').toLowerCase(); this.clearMemo(); const inM = this.cvIn(); let miss = 0; for (let i = 0; i < n; i++) if (inM(i) && !Number.isFinite(out[i])) miss++;
    return this.ceDone(s, miss ? '(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)' : '', this.crStgen(st, nm, fn, ex && this.stataCond(ex, { values: true, rOnly: true }).r || '', !/^(min|max|minage|maxage|avgage)$/.test(fn)), '');
  }

  // ---------- dispatch ----------
  cvRun(s, w0) {
    const after = () => this._ceLast && this._ceLast.kind === 'ce' && this._ceE && /^(stcox|streg)$/.test(this._ceE.cmd), run = f => { try { return f(); } catch (er) { return this.ceFail(String(er && er.message || er)); } };
    if (w0 === 'predict' && after()) return run(() => this.cvPredict(s));
    if (w0 === 'margins' && after()) return this.ceFail('margins after ' + this._ceE.cmd + ' is not available here (predict, test, testparm, lincom and estat ic are). Nothing was run.');
    if (w0 === 'estat' && /^estat\s+phtest\b/i.test(s)) return run(() => this.cvPhtest(s));
    if (w0 === 'stset' || w0 === 'st') return run(() => this.cvStset(s, w0)); if (w0 === 'stgen') return run(() => this.cvStgen(s));
    if (w0 === 'streset') return this.ceFail('streset is not available here; type stset again with the changed options. Nothing was run.');
    if (w0 !== 'stcox' && w0 !== 'streg' && w0 !== 'sts') return false;
    return run(() => {
      if (w0 === 'sts') { const m = s.match(/^sts\s*(\w*)(.*)$/i), sub = m[1].toLowerCase(), one = (full, min) => full.startsWith(sub) && sub.length >= min;
        if (one('graph', 1) && sub) return this.cvGraph(s); if (!((one('list', 1) || one('test', 1)) && sub)) { this.cvNeed(); throw new Error(one('generate', 3) && sub ? 'sts generate is not available here. After stcox, predict s, basesurv gives a survivor function.' : 'sts: use  sts list, sts graph, by(group)  or  sts test group'); }
        const sp = this.ceSpecOf('sts ' + m[2]); if (sp.wv) throw new Error('weights go in stset'); this.cvNeed(); return one('list', 1) ? this.cvStsList(s, sp, sp.OL) : this.cvStsTest(s, sp, sp.OL); }
      const sp = this.ceSpecOf(s.replace(/^(\w+),/, '$1 ,')); if (sp.wv) throw new Error('weights go in stset, as in Stata:  stset time [' + (sp.wt || 'fw') + '=' + sp.wv + '], failure(event)'); this._ceSp = sp; return w0 === 'stcox' ? this.cvStcox(s, sp) : this.cvStreg(s, sp);
    });
  }
  // sts graph draws on the Tests page's Kaplan–Meier plot (one record per subject, everyone from time 0)
  cvGraph(s) {
    const st = this.cvNeed(), sp = this.ceSpecOf('sts ' + s.replace(/^sts\s*\w+/i, '')), bad = sp.OL.find(o => !/^(by|survival|sur|level|noshow)$/.test(o.k)); if (bad) throw new Error('sts graph, ' + bad.k + (bad.v === true ? '' : '()') + ' is not available here (by() and level() are). Nothing was drawn.'); if (sp.toks.length) throw new Error('sts graph takes no variables; groups go in by()');
    const R = this.cvRows(null); if (R.rows.some(i => R.T0[i] > 0)) throw new Error('sts graph with delayed entry or several records per subject is not available here; sts list gives the curve. Nothing was drawn.'); if (st.wt) throw new Error('sts graph with weights is not available here; sts list gives the curve. Nothing was drawn.');
    const by = this.ceOptGet(sp.OL, 'by', 2), g = by !== undefined ? this.cvVars(by, 'by') : []; if (g.length > 1) throw new Error('sts graph takes one by() variable here'); const O = this.ceOptGet(sp.OL, 'level', 1) !== undefined ? { level: this.ceOptGet(sp.OL, 'level', 1) } : {};
    this._cvText = { stata: s, tbl: this.cvHead(st, this.ceOptGet(sp.OL, 'noshow', 6) !== undefined).join('\n') };
    return this.cpEngRun('km', Object.assign({ time: ['_t'], event: ['_d'] }, g.length ? { group: g } : {}), { stata: 'graph' }, { ifs: sp.ifs, O });
  }
  // GM26 console st end
