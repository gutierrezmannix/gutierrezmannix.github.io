  // GM26 console ts begin
  // Build .134: time series in the console, as Stata 19 runs them. tsset (delta(), the date formats, replay, clear);
  // the time-series operators L. F. D. S. (L2., LD., L(1/3)., L.(x z) …) in models, generate and replace; newey, prais
  // (corc, twostep), arima (arima(p,d,q), ar(), ma(), covariates), dfuller (lags(), trend, drift, noconstant, regress),
  // corrgram, estat dwatson and var. An operator is looked up on the time variable (and the panel), so a lag across a
  // gap is missing, as in Stata. Each command keeps Stata's e() where Stata does (predict and test work after them).

  // ---------- the time structure ----------
  ctSet() {
    const S = this.state, t = S.tsT && this._raw.names.includes(S.tsT) ? S.tsT : '';
    if (!t) return null;
    const u = S.tsU && this._raw.names.includes(S.tsU) ? S.tsU : '', d = Number(S.tsDelta) > 0 ? Number(S.tsDelta) : 1;
    return { t, u, d, fmt: this.ctFmtOf(t) };
  }
  ctNeed() { const ts = this.ctSet(); if (!ts) throw new Error('time variable not set, use tsset varname ...'); return ts; }
  // the row of every (panel, time): a lag looks up time − k·delta in the same panel
  ctIndex() {
    const ts = this.ctNeed();
    return this.memo('ctidx|' + ts.t + '|' + ts.u + '|' + ts.d, () => {
      const N = this._raw.n, ta = this.ceNumA(ts.t), ua = ts.u ? this.ceFac(ts.u).a : null, map = new Map(), K = (u, x) => (u == null ? '' : String(u)) + '\u0001' + Math.round(x / ts.d * 1e6);
      let rep = false;
      for (let i = 0; i < N; i++) { const x = ta[i]; if (!Number.isFinite(x) || (ua && !this.ceOk(ua[i]))) continue; const k = K(ua ? ua[i] : null, x); if (map.has(k)) rep = true; else map.set(k, i); }
      return { ts, ta, ua, map, K, rep, N };
    });
  }
  // build .148: Stata's words when a time repeats (r(451)): "within panel" once a panel variable is set
  ctRepMsg(I) { return 'repeated time values ' + (I && I.ts && I.ts.u ? 'within panel' : 'in sample'); }
  ctShift(a, k) {
    const I = this.ctIndex(), out = new Float64Array(I.N); out.fill(NaN); if (!k) { for (let i = 0; i < I.N; i++) out[i] = Number.isFinite(I.ta[i]) ? a[i] : NaN; return out; }
    for (let i = 0; i < I.N; i++) { const x = I.ta[i]; if (!Number.isFinite(x)) continue; const j = I.map.get(I.K(I.ua ? I.ua[i] : null, x - k * I.ts.d)); if (j !== undefined) out[i] = a[j]; }
    return out;
  }
  // an operator string (L2D, LD, S12, F, D2 …) → { L, F, D, S: [] } and its canonical form, as Stata writes it
  ctOps(str) {
    const o = { L: 0, F: 0, D: 0, S: [] }; let m; const re = /([LFDS])(\d*)/gi, s = String(str);
    if (!/^(?:[LFDS]\d*)+$/i.test(s)) return null;
    while ((m = re.exec(s))) { const L = m[1].toUpperCase(), n = m[2] === '' ? 1 : Number(m[2]); if (L === 'S') o.S.push(n); else o[L] += n; }
    const one = (L, n) => n ? L + (n > 1 ? n : '') : '';
    o.canon = one('L', o.L) + one('F', o.F) + one('D', o.D) + o.S.map(n => 'S' + (n > 1 ? n : '')).join('');
    if (!o.canon) return null;
    o.level = /^[LFDS]$/.test(o.canon) ? o.canon + '1.' : o.canon + '.';
    return o;
  }
  // a token with operators (L.x, L2D.y, D.ln_gdp) → the name of its values ('L.x'); the values are kept for the model
  ctRef(tok) {
    const m = this.ctChain(tok).match(/^((?:[LFDS]\d*)+)\.([A-Za-z_]\w*)$/i); if (!m) return null;
    const o = this.ctOps(m[1]); if (!o) return null;
    const v = this.cxVarFind(m[2]); if (!v) throw new Error('variable ' + m[2] + ' not found');
    const name = o.canon + '.' + v;
    if (!this._ctV) this._ctV = {};
    this._ctV[name] = this.ctArr(o, v);
    return name;
  }
  ctArr(o, v) {
    const ts = this.ctNeed();
    { const I = this.ctIndex(); if (I.rep) throw new Error(this.ctRepMsg(I)); }   // build .148: no lag across repeated times, as in Stata
    return this.memo('ctarr|' + ts.t + '|' + ts.u + '|' + ts.d + '|' + o.canon + '|' + v, () => {
      const base = this.ceNumA(v); let a = Float64Array.from(base);
      for (let k = 0; k < o.D; k++) { const l = this.ctShift(a, 1); a = Float64Array.from(a, (x, i) => x - l[i]); }
      for (const s of o.S) { const l = this.ctShift(a, s); a = Float64Array.from(a, (x, i) => x - l[i]); }
      return this.ctShift(a, o.L - o.F);
    });
  }
  // the base variable and the level label of a column name (L.x → x, L1.; x → x, --.)
  ctSplit(name) {
    const m = String(name).match(/^((?:[LFDS]\d*)+)\.([A-Za-z_]\w*)$/); if (!m) return null;
    const o = this.ctOps(m[1]); return o ? { v: m[2], level: o.level, op: o.canon } : null;
  }
  // the values of an operator name (ceNumA asks here for L.x, D2.y …)
  ctRefArr(v) { const nm = this.ctRef(v); return this._ctV[nm]; }
  // ceCoefTable: consecutive rows of one variable with operators (x, L.x, L2.x) become Stata's block (x | --. L1. L2.)
  ctGroup(items, e) {
    const base = it => { if (it.t !== 'plain') return null; const c = e.cols[it.j]; if (!c || !c.parts || c.parts.length !== 1 || c.parts[0].f) return null; const v = c.parts[0].v, sp = this.ctSplit(v); return sp ? sp : { v, level: '--.', plain: true }; };
    const out = [];
    for (let i = 0; i < items.length;) {
      const b = base(items[i]); if (!b) { out.push(items[i++]); continue; }
      const rows = [{ l: b.level, j: items[i].j }]; let any = !b.plain, j = i + 1;
      for (; j < items.length; j++) { const c = base(items[j]); if (!c || c.v !== b.v) break; rows.push({ l: c.level, j: items[j].j }); any = any || !c.plain; }
      if (any) out.push({ t: 'ts', lab: b.v, rows }); else for (let k = i; k < j; k++) out.push(items[k]);
      i = j;
    }
    items.splice(0, items.length, ...out);
  }
  // build .137: chained operators read as their compact form, as in Stata: L.D.x → LD.x, D.L.x → DL.x (the same values),
  // L(1/2).D.x → L(1/2)D.x, L.D.(x z) → LD.(x z). Text inside quotes is left alone.
  ctChain(str) {
    const re = /(^|[^\w.])((?:[LFDS]\d*)+(?:\(\s*[\d\s/]+\s*\))?(?:[LFDS]\d*)*)\.((?:[LFDS]\d*)+)(?=\.)/gi;
    return String(str).split(/("[^"]*")/).map((part, i) => {
      if (i % 2) return part; let prev; do { prev = part; part = part.replace(re, (m0, a, op1, op2) => a + op1 + op2); } while (part !== prev); return part;
    }).join('');
  }
  // L(1/3).x → L.x L2.x L3.x; L(0/2).x → x L.x L2.x; L.(x z) → L.x L.z; D.(x z), L2.(…) the same
  ctExpand(body) {
    let s = this.ctChain(body);
    s = s.replace(/(^|\s)((?:[LFDS]\d*)+)\.\(([^()]*)\)/gi, (m0, a, op, vl) => a + vl.trim().split(/\s+/).filter(Boolean).map(v => op + '.' + v).join(' '));
    s = s.replace(/(^|\s)([LFDS])\(\s*([\d\s/]+)\s*\)((?:[LFDS]\d*)*)\.([A-Za-z_]\w*)/gi, (m0, a, op, nl, rest, v) => {
      const ks = this.ceNumlist(nl); return a + ks.map(k => k === 0 ? (rest ? rest + '.' + v : v) : op + (k > 1 ? k : '') + rest + '.' + v).join(' ');
    });
    return s;
  }
  // build .137: also L(1/2)D.x; build .148 (.149): after any operator or bracket (y-L.y, 100*(y/L.y-1)), never inside "text"
  ctHasOps(s) { return /(^|[^\w.])(?:[LFDS]\d*)+(\([\d\s/]+\))?(?:[LFDS]\d*)*\.[A-Za-z_(]/i.test(String(s).replace(/"[^"]*"/g, '""')); }
  // a variable's Stata date format (from the file, or tsset's daily … yearly)
  ctFmtOf(t) {
    const S = this.state; if (S.tsFmtVar === t && S.tsFmt) return S.tsFmt;
    const raw = this._raw, f = (raw.vfmts && raw.vfmts[t]) || (raw.fmts && raw.fmts[t]) || '';
    const g = String(f).trim().replace(/^%-?/, '%'), m = g.match(/^%t([dwmqhy])/i) || g.match(/^%(d)/i); return m ? '%t' + m[1].toLowerCase() : '';
  }
  // a time value as the format shows it: 1960q1, 1990m12, 01jan1960, 1995
  ctFmtTime(x, fmt) {
    if (!Number.isFinite(x)) return '.';
    const fl = Math.floor;
    switch (fmt) {
      case '%tq': return (1960 + fl(x / 4)) + 'q' + (((x % 4) + 4) % 4 + 1);
      case '%tm': return (1960 + fl(x / 12)) + 'm' + (((x % 12) + 12) % 12 + 1);
      case '%th': return (1960 + fl(x / 2)) + 'h' + (((x % 2) + 2) % 2 + 1);
      case '%tw': return (1960 + fl(x / 52)) + 'w' + (((x % 52) + 52) % 52 + 1);
      case '%ty': return String(x);
      case '%td': { const d = new Date(Date.UTC(1960, 0, 1) + x * 86400000); return String(d.getUTCDate()).padStart(2, '0') + ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'][d.getUTCMonth()] + d.getUTCFullYear(); }
      default: return this.cqNum ? this.cqNum(x) : String(x);
    }
  }
  ctUnit(fmt, d) { const u = { '%td': 'day', '%tw': 'week', '%tm': 'month', '%tq': 'quarter', '%th': 'halfyear', '%ty': 'year' }[fmt] || 'unit'; return this.cqNum(d) + ' ' + u + (d === 1 ? '' : 's'); }

  // ---------- tsset ----------
  ctTsset(s) {
    const ci = this.cxTopComma(s), opt = ci >= 0 ? s.slice(ci + 1) : '', body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '').trim(), OL = this.ceOptList(opt), xt = /^xt/i.test(s);
    const toks = body.split(/\s+/).filter(Boolean);
    if (xt && toks.length < 2 && !OL.some(o => o.k === 'clear')) return false;   // xtset panelvar: the panel page's own reading
    const S = this.state;
    if (OL.some(o => o.k === 'clear')) { if (toks.length) return this.ceFail('option clear may not be combined with a varlist'); this.setState({ tsT: '', tsU: '', tsDelta: 1, tsFmt: '', tsFmtVar: '' }); return this.ceDone(s, '', 'df <- df  # no time structure', ''); }
    const fmts = { daily: '%td', weekly: '%tw', monthly: '%tm', quarterly: '%tq', halfyearly: '%th', yearly: '%ty', generic: '%tg' };
    let fmt = '', d = 1;
    for (const o of OL) {
      if (fmts[o.k] && o.v === true) fmt = fmts[o.k];
      else if (o.k === 'format' && o.v !== true) { const m = String(o.v).match(/^%t([dwmqhyg])/i); fmt = m ? '%t' + m[1].toLowerCase() : ''; }
      else if (/^del/.test(o.k) && o.v !== true) { const m = String(o.v).trim().match(/^([\d.]+)\s*(\w*)$/); if (!m || !(Number(m[1]) > 0)) return this.ceFail('delta() invalid'); d = Number(m[1]); }
      else return this.ceFail('option ' + o.k + (o.v === true ? '' : '()') + ' not allowed');
    }
    if (!toks.length) {   // replay
      const ts = this.ctSet(); if (!ts) return this.ceFail('time variable not set, use tsset varname ...');
      const tx = this.ctTsText(ts.t, ts.u, ts.d, ts.fmt); if (this._ctTsDup) return this.ceFail('repeated time values ' + (ts.u ? 'within panel' : 'in sample') + this.ctDupHint(ts.t, ts.u, ts.fmt));
      return this.ceDone(s, tx, '', '');
    }
    if (toks.length > 2) return this.ceFail('too many variables specified');
    const V = toks.map(t => this.cxVarFind(t)); const bad = toks.find((t, k) => !V[k]); if (bad) return this.ceFail('variable ' + bad + ' not found');
    const [u, t] = V.length === 2 ? V : ['', V[0]];
    // build .148: a string time or panel variable stops here, as in Stata (r(109)), with the lines that make a numeric one
    for (const v of [u, t]) if (v && this.cdNum && !this.cdNum(v)) return this.ceFail('string variables not allowed in varlist;\n' + v + ' is a string variable' + this.ctStrHint(v, v === u ? t : ''));
    const tc = this.numCore(t); if (!tc) return this.ceFail('time variable must contain only integer values');
    if (!fmt) fmt = this.ctFmtOf(t) || ''; if (fmt === '%tg') fmt = '';
    const text = this.ctTsText(t, u, d, fmt);
    // build .148: repeated times stop tsset and xtset, as in Stata (r(451)); the hint says how to make one row per period
    if (this._ctTsDup) return this.ceFail('repeated time values ' + (u ? 'within panel' : 'in sample') + this.ctDupHint(t, u, fmt));
    if (this._ctTsClose) return this.ceFail('time values with period less than delta() found');
    // build .148: the Time series tab reads the dates in their format (%td days, %tm months …), not as integer periods
    const patch = { tsInputMode: 'existing', tsFreq: ({ '%td': 'daily', '%tm': 'monthly', '%tq': 'quarterly', '%ty': 'yearly' })[fmt] || 'generic', tsTarget: 'same', tsAggregate: 'none', tsT: t, tsU: u, tsDelta: d, tsFmt: fmt, tsFmtVar: t };
    this._cpXt = u ? { id: u, t } : null;
    this.pushLog({ t: 'stata', stata: s, r: u ? 'pdata.frame(df, index = c("' + u + '", "' + t + '"))' : 'ts(df, start = min(df$' + t + '))', tbl: text, res: '' });
    this.setState(Object.assign({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s, tab: 'ts', mfMobile: 'analysis' }, patch));
    return true;
  }
  // what tsset and xtset print: Stata 19's layout (checked on the check runs' logs), delta 1 unless delta() says
  // otherwise, the range in the variable's date format, and "but with gaps" when a step is missing
  ctTsText(t, u, d, fmt) {
    const raw = this._raw, tc = this.numCore(t); if (!tc) return ''; const vis = tc.a, idv = u ? this.ceFac(u).a : null, by = new Map();
    for (let i = 0; i < raw.n; i++) { const x = vis[i]; if (!Number.isFinite(x)) continue; if (idv && !this.ceOk(idv[i])) continue; const k = idv ? String(idv[i]) : ''; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
    const all = [...by.values()].flat(); if (!all.length) return ''; let lo = Infinity, hi = -Infinity; for (const x of all) { if (x < lo) lo = x; if (x > hi) hi = x; }
    let dup = false, gaps = 0, close = false;
    for (const a of by.values()) { a.sort((x, y) => x - y); for (let i = 1; i < a.length; i++) { const s0 = a[i] - a[i - 1]; if (s0 === 0) dup = true; else if (s0 < d * 0.9999999) close = true; else if (s0 > d * 1.0000001) gaps++; } }
    const F = x => this.ctFmtTime(x, fmt), out = [];
    if (u) { const sets = [...by.values()].map(a => a.join(',')), strong = sets.every(x => x === sets[0]), first = by.values().next().value.length, weak = [...by.values()].every(a => a.length === first); out.push('Panel variable: ' + u + ' (' + (strong ? 'strongly balanced' : weak ? 'weakly balanced' : 'unbalanced') + ')'); }
    out.push((u ? ' ' : '') + 'Time variable: ' + t + ', ' + F(lo) + ' to ' + F(hi) + (gaps ? (gaps === 1 ? ', but with a gap' : ', but with gaps') : ''), (u ? '         ' : '        ') + 'Delta: ' + this.ctUnit(fmt, d));
    // build .148: repeated times are no longer a note: tsset stops (ctTsset), as Stata does
    this._ctTsDup = dup ? { rows: all.length, keys: [...by.values()].reduce((n, a) => n + new Set(a).size, 0) } : null;
    this._ctTsClose = close && !dup;   // build .135: Stata stops here (r(451)), so tsset does too
    return out.join('\n');
  }
  // build .148: after "repeated time values": how many rows share each time, and the collapse that makes one row per
  // period (or per panel and period) — survey responses, one row per person, are the usual cause
  ctDupHint(t, u, fmt) {
    const D = this._ctTsDup || { rows: 0, keys: 0 }, per = ({ '%td': 'day', '%tw': 'week', '%tm': 'month', '%tq': 'quarter', '%th': 'half-year', '%ty': 'year' })[fmt] || 'period';
    const w = this.state.weightVar && this._raw.names.includes(this.state.weightVar) ? this.state.weightVar : '', n = x => Number(x).toLocaleString('en-US');
    const each = D.keys ? Math.round(D.rows / D.keys) : 0;
    return '\n  ' + n(D.rows) + ' rows share ' + n(D.keys) + (u ? ' ' + u + '–' + t + ' pairs' : ' values of ' + t) + (each > 1 ? ' (about ' + n(each) + ' rows per ' + (u ? u + ' and ' + per : per) + ')' : '') + ': ' + (u ? 'xtset' : 'tsset') + ' needs one row per ' + per + (u ? ' in each panel' : '') + '.'
      + '\n  For survey responses, make one row per ' + per + ' first (y = the variable to follow):\n    collapse (mean) y' + (w ? ' [pw=' + w + ']' : '') + ', by(' + (u ? u + ' ' : '') + t + ')'
      + '\n  or use the Time series tab with EACH ROW IS: One person / record (survey) → collapse.';
  }
  // build .148: after "string variables not allowed": the lines that make a numeric date from the text, read the way
  // the Time series tab reads text dates (ISO dates with a clock time, yyyymmdd inside a wave name such as ns20190718,
  // 07/18/2019, 2019m7, 2019q3, years); for a panel variable, encode. When the dates repeat (one row per respondent),
  // the collapse that makes one row per period follows.
  ctStrHint(v, tvar) {
    const raw = this._raw, col = raw.cols[raw.names.indexOf(v)], vals = col ? col.a : [], E = this._E || {}, N = x => Number(x).toLocaleString('en-US');
    const free = base => { let k = 2, nm = base.slice(0, 32); while (raw.names.includes(nm)) nm = base.slice(0, 29) + k++; return nm; };
    if (tvar) { const id = free(v + '_id'); return '\n  ' + v + ' is text: make a numeric panel id first, then xtset it:\n    encode ' + v + ', generate(' + id + ')\n    xtset ' + id + ' ' + tvar; }
    let ex = ''; for (let i = 0; i < vals.length && !ex; i++) { const x = vals[i]; if (x != null && String(x).trim() !== '') ex = String(x).trim(); }
    const sample = Array.from(vals).slice(0, 20000), r = E.tsdReadText ? E.tsdReadText(sample) : null, q = JSON.stringify(ex.length > 40 ? ex.slice(0, 40) + '…' : ex);
    const nm = free(v + '_d'), L = [];
    let fmt = '', step = 1, per = 'date';
    if (r && r.freq === 'daily') {
      const cmp = ex.match(/^([A-Za-z_]{0,12})(\d{8})(?!\d)/), isoPad = /^\d{4}-\d{2}-\d{2}/.test(ex), iso = /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(ex), clock = /\d[ T]\d{1,2}:\d{2}/.test(ex);
      const src = cmp && cmp[1] ? 'substr(' + v + ', ' + (cmp[1].length + 1) + ', 8)' : isoPad && ex.length > 10 ? 'substr(' + v + ', 1, 10)' : clock ? 'word(' + v + ', 1)' : v;
      const mask = cmp || iso ? 'YMD' : /^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}/.test(ex) ? (r.order === 'dmy' ? 'DMY' : 'MDY') : /^[A-Za-z]/.test(ex) ? 'MDY' : 'DMY';
      L.push('gen ' + nm + ' = date(' + src + ', "' + mask + '")'); fmt = '%td'; per = 'day';
      const kind = E.tsdDailyKind ? E.tsdDailyKind(r.codes, null, null) : 'daily'; if (kind === 'weekly') { step = 7; per = 'week'; }
    } else if (r && r.freq === 'monthly') { L.push('gen ' + nm + ' = monthly(' + v + ', "' + (/^\d{4}/.test(ex) ? 'YM' : 'MY') + '")'); fmt = '%tm'; per = 'month'; }
    else if (r && r.freq === 'quarterly') { L.push('gen ' + nm + ' = quarterly(' + v + ', "' + (/^\d{4}/.test(ex) ? 'YQ' : 'QY') + '")'); fmt = '%tq'; per = 'quarter'; }
    else if (r && r.freq === 'yearly') { L.push('gen ' + nm + ' = real(' + v + ')'); per = 'year'; }
    else return '\n  ' + v + ' holds text that is not a date (e.g. ' + q + '). If it labels periods in time order, number them first:\n    encode ' + v + ', generate(' + free(v + '_n') + ')\n  (encode numbers the labels alphabetically; check that this is their time order).';
    if (fmt) L.push('format ' + nm + ' ' + fmt);
    let rep = 0; if (r && r.codes) { const seen = new Set(); let n = 0; for (const c of r.codes) { if (!Number.isFinite(c)) continue; n++; seen.add(c); } rep = seen.size && n > seen.size ? n / seen.size : 0; }
    const ts = 'tsset ' + nm + (step > 1 ? ', delta(' + step + ')' : '');
    let out = '\n  ' + v + ' holds dates as text (e.g. ' + q + '). Make a numeric date first:\n    ' + L.join('\n    ');
    if (rep > 1) { const w = this.state.weightVar && raw.names.includes(this.state.weightVar) ? this.state.weightVar : '';
      out += '\n  It has about ' + N(Math.round(rep)) + ' rows per ' + (step > 1 ? 'date (' + step + ' days apart: weekly)' : per) + ' — survey responses? — so make one row per ' + (step > 1 ? 'week' : per) + ' before tsset\n  (y = the variable to follow):\n    collapse (mean) y' + (w ? ' [pw=' + w + ']' : '') + ', by(' + nm + ')\n    ' + ts; }
    else out += '\n    ' + ts;
    return out;
  }

  // ---------- generate / replace: operators become their values ----------
  // returns { ex, extra } with __ts# names in place of L.x, or { error }
  ctExprOps(ex, extra) {
    if (!this.ctHasOps(ex)) return { ex };
    ex = this.ctChain(ex); let err = '';
    const swap = seg => seg.replace(/(^|[^\w.])((?:[LFDS]\d*)+)\.([A-Za-z_]\w*)/gi, (m0, a, op, v) => {
      if (err) return m0;
      try { const nm = this.ctRef(op + '.' + v); if (!nm) return m0; const k = '__ts' + Object.keys(extra).filter(x => /^__ts/.test(x)).length; extra[k] = this._ctV[nm]; return a + k; }
      catch (er) { err = String(er.message || er); return m0; }
    });
    const out = String(ex).split(/("[^"]*")/).map((seg, i) => i % 2 ? seg : swap(seg)).join('');   // build .149: text in quotes is left alone
    return err ? { error: err } : { ex: out };
  }

  // ---------- the commands ----------
  ctRun(s, w0) {
    if (/^(tsset|xtset)$/.test(w0)) return this.ctTsset(s);
    // build .135: format varlist %tq (and the other date formats) is kept, so tsset reads the dates as Stata does
    // build .153: and number formats (%9.2f, %12.0gc), before or after the names; list, describe, ci and summarize, format use them
    if (/^(format|forma|form|for|fo)$/.test(w0)) { const F = '(%-?(?:(?:t[cCdwmqhyg]|d)\\S*|0?\\d+\\.\\d+[fge]c?|\\d+s))', a = s.match(new RegExp('^\\w+\\s+(.+?)\\s+' + F + '\\s*$')), b = s.match(new RegExp('^\\w+\\s+' + F + '\\s+(.+?)\\s*$')), m = a || (b && [b[0], b[2], b[1]]); if (!m) return false;
      const L = this.cxVarlist(m[1]), vs = L.vars; if (L.bad.length || !vs.length) return false;
      const raw = this._raw; raw.vfmts = raw.vfmts || {}; for (const v of vs) raw.vfmts[v] = m[2]; this.clearMemo && this.clearMemo();
      return this.ceDone(s, '', '# a Stata display format (no R equivalent)', ''); }
    const sub = w0 === 'estat' ? ((s.match(/^estat\s+(\w+)/i) || [])[1] || '').toLowerCase() : '';
    const run = f => { try { return f(); } catch (er) { return this.ceFail(String(er && er.message || er)); } };
    if (w0 === 'estat' && /^(dwatson|dwat|dwa|dw)$/.test(sub)) return run(() => this.ctDwatson(s));
    if (w0 === 'newey') return run(() => this.ctNewey(s));
    if (/^(prais|prai)$/.test(w0)) return run(() => this.ctPrais(s));
    if (/^(arima|arim)$/.test(w0)) return run(() => this.ctArima(s));
    if (/^(dfuller|dfulle|dfull|dful|dfu)$/.test(w0)) return run(() => this.ctDfuller(s));
    if (/^(corrgram|corrgra|corrgr|corrg|corr)$/.test(w0) && w0 !== 'corr') return run(() => this.ctCorrgram(s));
    if (w0 === 'var') return run(() => this.ctVar(s));
    return false;
  }
  // the rows of a single series in time order (if / in, the sample of every array given); a panel is refused
  ctSeries(sp, arrs, cmd) {
    const I = this.ctIndex(); if (I.ts.u) throw new Error(cmd + ' is not allowed with panel data (tsset with a panel variable)');
    if (I.rep) throw new Error(this.ctRepMsg(I));
    const mk = this.ceIfMask(sp.ifs, null); if (sp.inm) for (let i = 0; i < mk.length; i++) mk[i] &= sp.inm.mk[i];
    const rows = []; for (let i = 0; i < I.N; i++) if (mk[i] && Number.isFinite(I.ta[i]) && arrs.every(a => Number.isFinite(a[i]))) rows.push(i);
    rows.sort((a, b) => I.ta[a] - I.ta[b]); if (!rows.length) throw new Error('no observations');
    let gaps = false; for (let k = 1; k < rows.length; k++) if (I.ta[rows[k]] - I.ta[rows[k - 1]] > I.ts.d * 1.0000001) gaps = true;
    return { rows, gaps, t0: I.ta[rows[0]], t1: I.ta[rows[rows.length - 1]], fmt: I.ts.fmt, I };
  }
  ctArg(sp, cmd) { const toks = sp.toks; if (!toks.length) throw new Error('varlist required'); return toks.map(t => this.ctRef(t) || this.cxVarFind(t) || (() => { throw new Error('variable ' + t + ' not found'); })()); }
  // least squares on the given columns (rows × k), with (X'X)⁻¹, residuals and sums of squares
  ctOls(y, X) {
    const k = X[0].length, qr = this._E.lsqQR(k); X.forEach((x, i) => qr.add(x, y[i], 1)); const sol = qr.solve(1e-11);
    if (sol.aliased && sol.aliased.length) throw new Error('the regressors are collinear');
    const b = Float64Array.from(sol.b), e = Float64Array.from(X, (x, i) => y[i] - x.reduce((t, v, j) => t + v * b[j], 0));
    let rss = 0, ym = 0; e.forEach(v => { rss += v * v; }); y.forEach(v => { ym += v / y.length; }); let tss = 0; y.forEach(v => { tss += (v - ym) * (v - ym); });
    return { b, inv: sol.inv, e, rss, tss, n: y.length, k };
  }
  // a Stata coefficient table with equations, operator blocks and ancillary rows (arima, var, dfuller's regression).
  // eqs: [{ name ('' for none), items: [{ lab, b, se } | { lab, rows: [{ l, b, se }] }] }]; anc: [{ lab, b, se, half }]
  ctEqTable(o) {
    const R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), E = this._E, lvl = o.level || 95, df = o.df || 0, crit = E.critInv(1 - lvl / 100, df), zc = df ? 't' : 'z', W = 12;
    const BL = ' '.repeat(W + 1) + '|', sep = '-'.repeat(W + 1) + '+' + '-'.repeat(64), out = ['-'.repeat(W + 66)];
    const row = (lab, r) => { if (r.omit) return lab + ' |' + R('0', 11) + '  (omitted)'; const t = r.b / r.se, p = df ? E.pT(t, df) : E.pZ(t) / (r.half ? 2 : 1), lo = r.b - crit * r.se;
      if (r.bonly) return lab + ' |' + R(G(r.b), 11);
      return lab + ' |' + R(G(r.b), 11) + R(G(r.se), 11) + R(Number.isFinite(t) ? t.toFixed(2) : '.', 9) + R(Number.isFinite(p) ? p.toFixed(3) : '.', 8) + R(G(r.half ? Math.max(0, lo) : lo), 13) + R(G(r.b + crit * r.se), 12); };
    if (o.vcetype) { const c = 13 + 1 + 11 + 11 - Math.floor(o.vcetype.length / 2) - 5; out.push(BL + ' '.repeat(Math.max(1, c - 13)) + o.vcetype); }
    out.push(R(this.abbr(o.depvar || '', W), W) + ' | Coefficient  ' + (o.vcetype ? 'std. err.' : 'Std. err.') + '      ' + zc + '    P>|' + zc + '|' + ('[' + lvl + '% conf. interval]').padStart(25), sep);
    o.eqs.forEach((q, qi) => {
      if (qi) out.push(sep);
      if (q.name) out.push(this.abbr(q.name, W).padEnd(W + 1) + '|');
      let after = false, n = 0;
      for (const it of q.items) {
        if (it.rows) { if (n) out.push(BL); out.push(R(this.abbr(it.lab, W), W) + ' |'); it.rows.forEach(r => out.push(row(R(r.l, W), r))); after = true; }
        else { if (after) out.push(BL); out.push(row(R(this.abbr(it.lab, W), W), it)); after = false; }
        n++;
      }
    });
    if (o.anc && o.anc.length) { out.push(sep); o.anc.forEach(a => out.push(row(R(this.abbr(a.lab, W), W), a))); }
    out.push('-'.repeat(W + 66));
    return out;
  }
  // the items of an equation from column names: x, L.x, L2.x … grouped under their variable, as Stata shows them
  ctItems(names, b, se) {
    const items = [];
    names.forEach((nm, j) => {
      const sp = this.ctSplit(nm), base = sp ? sp.v : nm, r = { b: b[j], se: se[j] };
      const last = items[items.length - 1], nextSame = j + 1 < names.length && ((this.ctSplit(names[j + 1]) || { v: names[j + 1] }).v === base);
      if (last && last.rows && last.lab === base && (sp || nextSame)) { last.rows.push({ l: sp ? sp.level : '--.', ...r }); return; }
      if (sp || (nextSame && nm !== '_cons')) items.push({ lab: base, rows: [{ l: sp ? sp.level : '--.', ...r }] });
      else items.push({ lab: nm, ...r });
    });
    return items;
  }
  ctHead(l, k, v) { return String(l).padEnd(48) + String(k).padEnd(18) + '=' + String(v).padStart(11); }
  ctSampleLine(S) { return 'Sample: ' + this.ctFmtTime(S.t0, S.fmt) + ' thru ' + this.ctFmtTime(S.t1, S.fmt) + (S.gaps ? ', but with gaps' : ''); }
  ctF4(v) { return Number.isFinite(v) ? v.toFixed(4) : '.'; }
  // Wald test that the coefficients js are zero
  ctWald(b, V, js) { if (!js.length) return { W: 0, q: 0 }; const Q = js.map(a => js.map(c => V[a][c])), iv = this.ceInvsym(Q, 1e-12); let W = 0; js.forEach((a, x) => js.forEach((c, y) => { W += b[a] * iv.inv[x][y] * b[c]; })); return { W, q: iv.rank }; }

  // ---------- estat dwatson ----------
  ctDwatson(s) {
    const e = this.ceE(m => { throw new Error(m); });
    if (!e || !/^(regress|newey)$/.test(e.cmd || 'regress') || e.minimal) throw new Error('estat dwatson is only allowed after regress');
    const I = this.ctIndex(); if (I.ts.u) throw new Error('sample may not include multiple panels');
    if (I.rep) throw new Error(this.ctRepMsg(I));
    if (e.wtype) throw new Error('estat dwatson is not allowed after a weighted regression');
    const N = this._raw.n, r = new Float64Array(N); r.fill(NaN);
    const y = this.ceNumA(e.depvar);
    for (let i = 0; i < N; i++) if (e.sample[i]) r[i] = y[i] - this.ceXb(e, i);
    const l = this.ctShift(r, 1); let num = 0, den = 0;
    for (let i = 0; i < N; i++) { if (!e.sample[i]) continue; den += r[i] * r[i]; if (Number.isFinite(l[i])) num += (r[i] - l[i]) * (r[i] - l[i]); }
    const k = e.rank != null ? e.rank : e.cols.filter(c => !c.omit).length, d = num / den;
    const txt = ['', 'Durbin–Watson d-statistic(' + String(k).padStart(3) + ',' + String(e.N).padStart(6) + ') = ' + String(this.stataG(d)).padStart(9)];
    return this.ceDone(s, txt.join('\n'), 'lmtest::dwtest(m)', 'Durbin–Watson d = ' + d.toFixed(4));
  }

  // ---------- newey ----------
  ctNewey(s) {
    const sp = this.ceSpecOf(s); this._ceSp = sp;
    this.ceCheckOpts(sp, 'newey', [/^lag/, 'force', /^nocon/, 'level', 'l']);
    if (sp.wv) throw new Error('weights are not available with newey here. Nothing was run.');
    const lagO = this.ceOptGet(sp.OL, 'lag', 3); if (lagO === undefined || lagO === true) throw new Error('option lag() required');
    const m = Number(lagO); if (!(m >= 0 && m === Math.round(m))) throw new Error('lag() must be a nonnegative integer');
    const I = this.ctIndex(); if (I.rep) throw new Error(this.ctRepMsg(I));
    const nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, force = sp.OL.some(o => o.k === 'force'), lvl = this.ceLevelOf(sp);
    const D = this.ceDesign(sp, { cons: !nocons });
    const n = D.y.length, k = D.est.length, f = this.ctOls(D.y, D.X), e = f.e;
    // the pairs l steps apart: by the time variable (a gap leaves no pair), or by position with force
    const pos = new Map(); D.rows.forEach((i, q) => pos.set(i, q));
    let gaps = false; { const byU = new Map(); D.rows.forEach(i => { const u = I.ua ? String(I.ua[i]) : ''; if (!byU.has(u)) byU.set(u, []); byU.get(u).push(I.ta[i]); }); for (const a of byU.values()) { a.sort((x, y) => x - y); for (let q = 1; q < a.length; q++) if (a[q] - a[q - 1] > I.ts.d * 1.0000001) gaps = true; } }
    if (gaps && !force) throw new Error(I.ts.t + ' is not regularly spaced -- use the force option to override');
    const prev = (q, l) => { if (force) { const ord = this._ctOrd || (this._ctOrd = D.rows.map((i, qq) => qq).sort((a, b) => I.ta[D.rows[a]] - I.ta[D.rows[b]])); const at = ord.indexOf(q); return at - l >= 0 && (!I.ua || I.ua[D.rows[ord[at - l]]] === I.ua[D.rows[q]]) ? ord[at - l] : -1; }
      const i = D.rows[q], j = I.map.get(I.K(I.ua ? I.ua[i] : null, I.ta[i] - l * I.ts.d)); return j !== undefined && pos.has(j) ? pos.get(j) : -1; };
    this._ctOrd = null;
    const Sm = Array.from({ length: k }, () => new Float64Array(k));
    for (let q = 0; q < n; q++) { const x = D.X[q], w = e[q] * e[q]; for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) Sm[a][c] += w * x[a] * x[c]; }
    for (let l = 1; l <= m; l++) { const wl = 1 - l / (m + 1);
      for (let q = 0; q < n; q++) { const p = prev(q, l); if (p < 0) continue; const x = D.X[q], z = D.X[p], w = wl * e[q] * e[p];
        for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) Sm[a][c] += w * (x[a] * z[c] + z[a] * x[c]); } }
    const V = this.ceSand(f.inv.map(r => Float64Array.from(r)), Sm, n / (n - k));
    const M = this.ceMakeE(D, f.b, V);
    const ev = { cmd: 'newey', title: 'Regression with Newey–West standard errors', depvar: D.dep, ...M, N: n, df_r: n - k, rank: k, family: 'gaussian', link: 'identity', sample: D.sample, w: null, wtype: '', vce: 'newey', vcetype: 'Newey–West', level: lvl, notes: D.notes, lag: m };
    const js = ev.cols.map((c, j) => j).filter(j => ev.cols[j].parts && ev.cols[j].parts.length && !ev.cols[j].omit), wa = this.ctWald(ev.b, ev.V, js), q = wa.q, F = q ? wa.W / q : NaN;
    ev.F = F; ev.df_m = q;
    ev.head = [this.ctHead('Regression with Newey–West standard errors', 'Number of obs', this.fmtN(n)), this.ctHead('Maximum lag = ' + m, 'F(' + String(q).padStart(3) + ',' + String(n - k).padStart(10) + ')', Number.isFinite(F) ? F.toFixed(2) : '.'), this.ctHead('', 'Prob > F', this.ctF4(this._E.pF(F, q, n - k))), ''];
    return this.ceFinish(s, ev, 'm <- lm(' + this.ctRName(D.dep) + ' ~ ' + this.ceRhs(D) + ', data = df)\nlmtest::coeftest(m, vcov. = sandwich::NeweyWest(m, lag = ' + m + ', prewhite = FALSE, adjust = TRUE))');
  }
  ctRName(v) { return String(v).replace(/^([A-Z0-9]+)\.(\w+)$/, (m0, o, x) => o + '_' + x); }

  // ---------- prais ----------
  ctPrais(s) {
    const sp = this.ceSpecOf(s); this._ceSp = sp;
    this.ceCheckOpts(sp, 'prais', ['corc', 'twostep', 'two', 'twos', /^rho/, /^nocon/, 'level', 'l', /^iter/, /^tol/, 'nolog', 'nolo', 'log']);
    if (sp.wv) throw new Error('weights are not available with prais here. Nothing was run.');
    const corc = sp.OL.some(o => o.k === 'corc'), two = sp.OL.some(o => /^two/.test(o.k)), nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, lvl = this.ceLevelOf(sp), nolog = sp.OL.some(o => /^nolo/.test(o.k));
    const rt = String(this.ceOptGet(sp.OL, 'rhotype', 4) || 'regress').toLowerCase(); if (!/^reg/.test(rt)) throw new Error('rhotype(' + rt + ') is not available here (rhotype(regress), Stata\'s default, is). Nothing was run.');
    const maxit = Number(this.ceOptGet(sp.OL, 'iterate', 4) || 100), tol = Number(this.ceOptGet(sp.OL, 'tolerance', 3) || 1e-6);
    const I = this.ctIndex(); if (I.ts.u) throw new Error('prais is not allowed with panel data here. Nothing was run.'); if (I.rep) throw new Error(this.ctRepMsg(I));
    const D = this.ceDesign(sp, { cons: !nocons }); const ord = D.rows.map((i, q) => q).sort((a, b) => I.ta[D.rows[a]] - I.ta[D.rows[b]]);
    for (let z = 1; z < ord.length; z++) if (I.ta[D.rows[ord[z]]] - I.ta[D.rows[ord[z - 1]]] > I.ts.d * 1.0000001) throw new Error('prais: the sample has gaps in ' + I.ts.t + '. Nothing was run (the transformation needs consecutive times).');
    const y = ord.map(q => D.y[q]), X = ord.map(q => D.X[q]), n = y.length, k = X[0].length;
    const ols = this.ctOls(y, X), dw = r => { let a = 0, c = 0; for (let t = 0; t < r.length; t++) { c += r[t] * r[t]; if (t) a += (r[t] - r[t - 1]) ** 2; } return a / c; };
    const rhoOf = b => { const r = y.map((v, t) => v - X[t].reduce((a, x, j) => a + x * b[j], 0)); let a = 0, c = 0; for (let t = 1; t < n; t++) { a += r[t] * r[t - 1]; c += r[t - 1] * r[t - 1]; } return a / c; };
    const trans = rho => { const yy = [], XX = []; for (let t = 0; t < n; t++) { if (!t) { if (corc) continue; const g = Math.sqrt(1 - rho * rho); yy.push(g * y[0]); XX.push(Float64Array.from(X[0], v => g * v)); continue; } yy.push(y[t] - rho * y[t - 1]); XX.push(Float64Array.from(X[t], (v, j) => v - rho * X[t - 1][j])); } return { yy, XX }; };
    const log = ['Iteration 0:  rho = 0.0000']; let rho = rhoOf(ols.b), it = 1, fit; log.push('Iteration 1:  rho = ' + rho.toFixed(4));
    if (!two) { for (; it < maxit; it++) { const T = trans(rho); fit = this.ctOls(T.yy, T.XX); const r2 = rhoOf(fit.b); log.push('Iteration ' + (it + 1) + ':  rho = ' + r2.toFixed(4)); const done = Math.abs(r2 - rho) < tol; rho = r2; if (done) break; } }
    const T = trans(rho); fit = this.ctOls(T.yy, T.XX); const nE = T.yy.length, dfR = nE - k, s2 = fit.rss / dfR;
    const V = fit.inv.map(r => Float64Array.from(r, v => v * s2));
    const back = new Array(n); ord.forEach((q, t) => { back[q] = t; });
    const M = this.ceMakeE(D, fit.b, V), c = nocons ? 0 : 1, dfM = k - c, mss = fit.tss - fit.rss, F = (mss / dfM) / s2, R2 = mss / fit.tss, aR2 = 1 - (1 - R2) * (nE - 1) / dfR;
    const rT = T.yy.map((v, t) => v - T.XX[t].reduce((a, x, j) => a + x * fit.b[j], 0));
    const how = two ? 'twostep' : 'iterated', ttl = (corc ? 'Cochrane–Orcutt' : 'Prais–Winsten') + ' AR(1) regression with ' + how + ' estimates';
    const ev = { cmd: 'prais', title: ttl, depvar: D.dep, ...M, N: nE, df_r: dfR, rank: k, family: 'gaussian', link: 'identity', sample: D.sample, w: null, wtype: '', vce: 'ols', vcetype: '', level: lvl, notes: D.notes, rho, dw0: dw(ols.e), dw: dw(rT), rmse: Math.sqrt(s2), r2: R2 };
    if (corc) { const first = D.rows[ord[0]]; ev.sample = Uint8Array.from(D.sample); ev.sample[first] = 0; }
    const R = (x, w2) => String(x).padStart(w2), ss = v => { for (let kk = 9; kk >= 1; kk--) { const t = String(Number(v.toPrecision(kk))).replace(/^(-?)0\./, '$1.'); if (!t.includes('e') && t.length <= 10) return t; } return this.stataG(v); };
    const H = (l, kk, v) => l + '   ' + kk.padEnd(16) + '=' + R(v, 10), top = '-------------+----------------------------------';
    ev.head = [...(nolog ? [] : [...log, '']), ttl, '',
      H('      Source |       SS           df       MS   ', 'Number of obs', this.fmtN(nE)), H(top, 'F(' + dfM + ', ' + dfR + ')', Number.isFinite(F) ? F.toFixed(2) : '.'),
      H('       Model |' + R(ss(mss), 12) + R(dfM, 10) + R(ss(mss / dfM), 12), 'Prob > F', this.ctF4(this._E.pF(F, dfM, dfR))), H('    Residual |' + R(ss(fit.rss), 12) + R(dfR, 10) + R(ss(s2), 12), 'R-squared', this.ctF4(R2)),
      H(top, 'Adj R-squared', this.ctF4(aR2)), H('       Total |' + R(ss(fit.tss), 12) + R(nE - 1, 10) + R(ss(fit.tss / (nE - 1)), 12), 'Root MSE', this.cqNum ? String(Number(Math.sqrt(s2).toPrecision(5))).replace(/^(-?)0\./, '$1.') : Math.sqrt(s2).toFixed(4)), ''];
    ev.after = ['-------------+----------------------------------------------------------------', R('rho', 12) + ' |' + R(this.stataG(rho), 11)];
    ev.foot = ['Durbin–Watson statistic (original)    = ' + ev.dw0.toFixed(6), 'Durbin–Watson statistic (transformed) = ' + ev.dw.toFixed(6)];
    return this.ceFinish(s, ev, 'orcutt::cochrane.orcutt(lm(' + this.ctRName(D.dep) + ' ~ ' + this.ceRhs(D) + ', data = df))  # prais::prais_winsten for Prais–Winsten');
  }

  // ---------- dfuller ----------
  // MacKinnon (1994) approximate p-value of the Dickey–Fuller t, one series (the coefficients statsmodels uses)
  ctMacKinnon(tau, kind) {
    const P = { n: [Infinity, -19.04, -1.04, [0.6344, 1.2378, 0.032496], [0.4797, 0.93557, -0.06999, 0.033066]], c: [2.74, -18.83, -1.61, [2.1659, 1.4412, 0.038269], [1.7339, 0.93202, -0.12745, -0.010368]], ct: [0.7, -16.18, -2.89, [3.2512, 1.6047, 0.049588], [2.5261, 0.61654, -0.37956, -0.060285]] }[kind];
    if (tau > P[0]) return 1; if (tau < P[1]) return 0;
    const c = tau <= P[2] ? P[3] : P[4]; let z = 0; for (let j = c.length - 1; j >= 0; j--) z = z * tau + c[j];
    const tail = this._E.pZ(z) / 2; return z >= 0 ? 1 - tail : tail;   // Φ(z)
  }
  // Fuller (1976, table 8.5.2) critical values, interpolated in N as Stata's dfuller does
  ctFullerCV(N, kind) {
    const n = [25, 50, 100, 250, 500, Infinity], T = {
      n: [[-2.66, -2.62, -2.60, -2.58, -2.58, -2.58], [-1.95, -1.95, -1.95, -1.95, -1.95, -1.95], [-1.60, -1.61, -1.61, -1.62, -1.62, -1.62]],
      c: [[-3.75, -3.58, -3.51, -3.46, -3.44, -3.43], [-3.00, -2.93, -2.89, -2.88, -2.87, -2.86], [-2.63, -2.60, -2.58, -2.57, -2.57, -2.57]],
      ct: [[-4.38, -4.15, -4.04, -3.99, -3.98, -3.96], [-3.60, -3.50, -3.45, -3.43, -3.42, -3.41], [-3.24, -3.18, -3.15, -3.13, -3.13, -3.12]] }[kind];
    return T.map(r => { if (N <= n[0]) return r[0]; for (let j = 1; j < n.length; j++) if (N <= n[j]) { if (!Number.isFinite(n[j])) return r[j]; return r[j - 1] + (N - n[j - 1]) / (n[j] - n[j - 1]) * (r[j] - r[j - 1]); } return r[r.length - 1]; });
  }
  ctDfuller(s) {
    const sp = this.ceSpecOf(s);
    this.ceCheckOpts(sp, 'dfuller', [/^nocon/, 'trend', 'drift', /^reg/, /^lag/]);
    if (sp.toks.length !== 1) throw new Error(sp.toks.length ? 'too many variables specified' : 'varlist required');
    const trend = sp.OL.some(o => o.k === 'trend'), drift = sp.OL.some(o => o.k === 'drift'), nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, reg = sp.OL.some(o => /^reg/.test(o.k));
    if ([trend, drift, nocons].filter(Boolean).length > 1) throw new Error('may only specify one of noconstant, trend, and drift');
    const L = Number(this.ceOptGet(sp.OL, 'lags', 3) || 0); if (!(L >= 0 && L === Math.round(L))) throw new Error('lags() must be a nonnegative integer');
    const v = this.ctRef(sp.toks[0]) || this.cxVarFind(sp.toks[0]); if (!v) throw new Error('variable ' + sp.toks[0] + ' not found');
    const vs = this.ctSplit(v), vb = vs ? vs.v : v, op0 = vs ? vs.op : '', vlab = v, nmOf = op => this.ctRef(op + op0 + '.' + vb);
    // D.y on L.y, LD.y … L(k)D.y, [_trend], [_cons]
    const names = [], cols = [], Dn = nmOf('D'), yv = this._ctV[Dn];
    for (let k = 0; k <= L; k++) { const nm = nmOf(k === 0 ? 'L' : 'L' + (k > 1 ? k : '') + 'D'); names.push(nm); cols.push(this._ctV[nm]); }
    const S = this.ctSeries(sp, [yv, ...cols], 'dfuller');
    const rows = S.rows, n = rows.length;
    let pos = null; if (trend) { const tv = this.numCore(S.I.ts.t).a, ord = [...Array(this._raw.n).keys()].filter(i => Number.isFinite(tv[i])).sort((a2, b2) => tv[a2] - tv[b2]); pos = new Map(ord.map((i, j) => [i, j])); }   // build .135: Stata's _trend counts from 0 at the first time (from its Stata 19 run: _cons matches only so)
    const X = rows.map(i => { const r = cols.map(a => a[i]); if (trend) r.push(pos.get(i)); if (!nocons) r.push(1); return Float64Array.from(r); });
    if (trend) names.push('_trend'); if (!nocons) names.push('_cons');
    const y = Float64Array.from(rows, i => yv[i]), f = this.ctOls(y, X), k = X[0].length, dfR = n - k, s2 = f.rss / dfR, se = f.inv.map((r, j) => Math.sqrt(r[j] * s2)), Zt = f.b[0] / se[0];
    const kind = nocons ? 'n' : trend ? 'ct' : 'c';
    let cv, p, pLine;
    if (drift) { cv = [0.01, 0.05, 0.10].map(a => -this._E.critInv(2 * a, dfR)); p = this._E.pT(Zt, dfR) / 2; if (Zt > 0) p = 1 - p; pLine = 'p-value for Z(t) = ' + p.toFixed(4); }
    else { cv = this.ctFullerCV(n, kind); p = this.ctMacKinnon(Zt, kind); pLine = nocons ? '' : 'MacKinnon approximate p-value for Z(t) = ' + p.toFixed(4) + '.'; }
    const R = (x, w) => String(x).padStart(w), nw = Math.max(String(n).length, String(L).length);
    const H0 = nocons ? 'H0: Random walk without drift, a = 0, d = 0' : trend ? 'H0: Random walk with or without drift' : drift ? 'H0: Random walk with drift, d = 0' : 'H0: Random walk without drift, d = 0';
    // build .135, from the Stata 19 run: the header at column 42; with lags, the title on its own line
    const out = L ? ['Augmented Dickey–Fuller test for unit root', '', ('Variable: ' + vlab).padEnd(42) + 'Number of obs  = ' + R(n, nw), ' '.repeat(42) + 'Number of lags = ' + R(L, nw), '', H0, '']
      : ['Dickey–Fuller test for unit root'.padEnd(42) + 'Number of obs  = ' + R(n, nw), ('Variable: ' + vlab).padEnd(42) + 'Number of lags = ' + R(L, nw), '', H0, ''];
    out.push(drift ? ' '.repeat(38) + 't-distribution' : ' '.repeat(39) + 'Dickey–Fuller', '                   Test      -------- critical value ---------', '              statistic           1%           5%          10%',
      '--------------------------------------------------------------', ' Z(t)' + R(Zt.toFixed(3), 18) + cv.map(c => R(c.toFixed(3), 13)).join(''), '--------------------------------------------------------------'); if (pLine) out.push(pLine);
    if (reg) { const tb = this.ctEqTable({ depvar: Dn, df: dfR, level: 95, eqs: [{ name: '', items: this.ctItems(names.map((nm, j) => nm), f.b, se) }] }); out.push('', 'Regression table', ...tb); }
    this._ctDf = { Zt, p, cv, n, lags: L };
    return this.ceDone(s, out.join('\n'), 'tseries::adf.test(df$' + this.ctRName(vlab) + ', k = ' + L + ')  # urca::ur.df(df$' + vb + ', type = "' + (nocons ? 'none' : trend ? 'trend' : 'drift') + '", lags = ' + L + ')', 'Z(t) = ' + Zt.toFixed(3) + ', p = ' + p.toFixed(4));
  }

  // ---------- corrgram ----------
  // build .146: autocorrelations R(v)/R(0) (the full-sample mean), partial autocorrelations (the coefficient on lag v in the
  // OLS regression of x on its v lags and a constant, Stata's default; with yw the Yule–Walker / Durbin–Levinson
  // recursion) and the Ljung–Box Q, for corrgram, ac and pac ([TS] corrgram, Methods and formulas)
  ctAcf(x, K, yw) {
    const n = x.length; let mx = 0; x.forEach(v => { mx += v / n; });
    let c0 = 0; x.forEach(v => { c0 += (v - mx) ** 2; });
    const ac = [], pac = [], Q = []; let q = 0;
    for (let k = 1; k <= K; k++) {
      let ck = 0; for (let t = k; t < n; t++) ck += (x[t] - mx) * (x[t - k] - mx); ac.push(ck / c0); q += ac[k - 1] ** 2 / (n - k); Q.push(n * (n + 2) * q);
      if (yw) continue;
      if (n - k > k + 1) { const yy = [], XX = []; for (let t = k; t < n; t++) { yy.push(x[t]); const r = [1]; for (let j = 1; j <= k; j++) r.push(x[t - j]); XX.push(Float64Array.from(r)); } try { pac.push(this.ctOls(yy, XX).b[k]); } catch (er) { pac.push(NaN); } } else pac.push(NaN);
    }
    if (yw) { let phi = []; for (let v = 1; v <= K; v++) { let num = ac[v - 1], den = 1; for (let j = 1; j < v; j++) { num -= phi[j - 1] * ac[v - j - 1]; den -= phi[j - 1] * ac[j - 1]; } const pvv = num / den; phi = phi.map((p, j0) => p - pvv * phi[v - j0 - 2]).concat([pvv]); pac.push(pvv); } }
    return { ac, pac, Q, n };
  }
  ctCorrgram(s) {
    const sp = this.ceSpecOf(s);
    this.ceCheckOpts(sp, 'corrgram', [/^lag/, /^noplot/, /^yw/]);
    if (sp.toks.length !== 1) throw new Error(sp.toks.length ? 'too many variables specified' : 'varlist required');
    const v = this.ctRef(sp.toks[0]) || this.cxVarFind(sp.toks[0]); if (!v) throw new Error('variable ' + sp.toks[0] + ' not found');
    const a = this.ceNumA(v), S = this.ctSeries(sp, [a], 'corrgram');
    if (S.gaps) throw new Error('corrgram: the series has gaps. Nothing was run.');
    const x = Float64Array.from(S.rows, i => a[i]), n = x.length;
    let K = this.ceOptGet(sp.OL, 'lags', 3); K = K === undefined ? Math.min(Math.floor(n / 2) - 2, 40) : Number(K);
    if (!(K >= 1)) throw new Error('lags() must be at least 1'); if (K > n - 1) K = n - 1;
    const { ac, pac, Q } = this.ctAcf(x, K, sp.OL.some(o => /^yw/.test(o.k)));
    const bar = r => { const f = new Array(17).fill(' '); f[8] = '|'; if (Number.isFinite(r)) { const m = Math.min(8, Math.trunc(Math.abs(r) * 8)); for (let j = 1; j <= m; j++) f[8 + (r < 0 ? -j : j)] = '-'; } return f.join(''); };
    const R = (x2, w) => String(x2).padStart(w), noplot = sp.OL.some(o => /^noplot/.test(o.k));
    const out = noplot ? ['', ' LAG       AC       PAC      Q     Prob>Q', '-----------------------------------------'] : ['', ' '.repeat(42) + '-1       0       1 -1       0       1', ' LAG       AC       PAC      Q     Prob>Q  [Autocorrelation]  [Partial autocor]', '-'.repeat(79)];
    for (let k = 1; k <= K; k++) { const p = this._E.pChi2(Q[k - 1], k), line = String(k).padEnd(6) + R(ac[k - 1].toFixed(4), 9) + R(Number.isFinite(pac[k - 1]) ? pac[k - 1].toFixed(4) : '.', 9) + R(this.ctQ(Q[k - 1]), 9) + R(p.toFixed(4), 8);
      out.push(noplot ? line.padEnd(62) : (line + '  ' + bar(ac[k - 1]) + '  ' + bar(pac[k - 1])).padEnd(79)); }
    this._ctCg = { ac, pac, Q };
    return this.ceDone(s, out.join('\n'), 'acf(df$' + v + ', lag.max = ' + K + ', plot = FALSE); Box.test(df$' + v + ', lag = ' + K + ', type = "Ljung-Box")', 'Q(' + K + ') = ' + Q[K - 1].toFixed(2));
  }

  // ---------- arima ----------
  // the exact Gaussian log likelihood of an ARMA error (Kalman filter, stationary start), each period's term
  ctKalman(u, phi, th, s2) {
    const p = phi.length, q = th.length, r = Math.max(p, q + 1), n = u.length;
    const Tm = Array.from({ length: r }, (_, i) => Array.from({ length: r }, (_, j) => (j === 0 && i < p ? phi[i] : 0) + (j === i + 1 ? 1 : 0)));
    const Rv = Array.from({ length: r }, (_, i) => i === 0 ? 1 : (i - 1 < q ? th[i - 1] : 0));
    // P0: P = T P T' + s2 R R' (vec form)
    const m = r * r, A = Array.from({ length: m }, () => new Float64Array(m + 1));
    for (let i = 0; i < r; i++) for (let j = 0; j < r; j++) { const row = A[i * r + j]; row[i * r + j] += 1; for (let k = 0; k < r; k++) for (let l = 0; l < r; l++) row[k * r + l] -= Tm[i][k] * Tm[j][l]; row[m] = s2 * Rv[i] * Rv[j]; }
    for (let c = 0; c < m; c++) { let pv = c; for (let i = c + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[pv][c])) pv = i; if (Math.abs(A[pv][c]) < 1e-12) return null; [A[c], A[pv]] = [A[pv], A[c]]; for (let i = 0; i < m; i++) if (i !== c) { const f = A[i][c] / A[c][c]; if (f) for (let k = c; k <= m; k++) A[i][k] -= f * A[c][k]; } }
    let P = Array.from({ length: r }, (_, i) => Array.from({ length: r }, (_, j) => A[i * r + j][m] / A[i * r + j][i * r + j]));
    for (let i = 0; i < r; i++) if (!(P[i][i] >= -1e-10)) return null;
    let a = new Array(r).fill(0); const llt = new Float64Array(n), L2P = Math.log(2 * Math.PI);
    for (let t = 0; t < n; t++) {
      const F = P[0][0]; if (!(F > 0)) return null; const v = u[t] - a[0];
      llt[t] = -0.5 * (L2P + Math.log(F) + v * v / F);
      const K = P.map(row => row[0] / F), au = a.map((x, i) => x + K[i] * v), Pu = P.map((row, i) => row.map((x, j) => x - K[i] * K[j] * F));
      a = Tm.map(row => row.reduce((t2, x, j) => t2 + x * au[j], 0));
      const TP = Tm.map(row => Pu[0].map((_, j) => row.reduce((t2, x, k) => t2 + x * Pu[k][j], 0)));
      P = TP.map(row => Tm.map(trow => row.reduce((t2, x, k) => t2 + x * trow[k], 0))).map((row, i) => row.map((x, j) => x + s2 * Rv[i] * Rv[j]));
    }
    return llt;
  }
  ctArima(s) {
    const sp = this.ceSpecOf(s); this._ceSp = sp;
    this.ceCheckOpts(sp, 'arima', [/^arima$/, /^ar$/, /^ma$/, /^nocon/, 'vce', 'level', 'l', 'nolog', 'nolo', 'log', /^iter/, 'technique', /^diff/]);
    if (sp.wv) throw new Error('weights are not available with arima here. Nothing was run.');
    const g = k => this.ceOptGet(sp.OL, k, k.length);
    let d = 0, arL = [], maL = [];
    const ao = g('arima'); if (ao !== undefined) { const m = String(ao).match(/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*$/); if (!m) throw new Error('arima() must be arima(#p,#d,#q)'); d = +m[2]; for (let j = 1; j <= +m[1]; j++) arL.push(j); for (let j = 1; j <= +m[3]; j++) maL.push(j); }
    if (g('ar') !== undefined) { if (ao !== undefined) throw new Error('arima() may not be combined with ar() or ma()'); arL = this.ceNumlist(g('ar')); }
    if (g('ma') !== undefined) { if (ao !== undefined) throw new Error('arima() may not be combined with ar() or ma()'); maL = this.ceNumlist(g('ma')); }
    if ([...arL, ...maL].some(x => !(x >= 1 && x === Math.round(x)))) throw new Error('ar() and ma() take positive integer lags');
    const vo = String(g('vce') || 'opg').trim().toLowerCase(); if (!/^(opg|oim)$/.test(vo)) throw new Error('vce(' + vo + ') is not available with arima here (opg, oim). Nothing was run.');
    const nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, lvl = this.ceLevelOf(sp);
    if (!sp.toks.length) throw new Error('varlist required');
    const dOp = d ? 'D' + (d > 1 ? d : '') : '', ref = t => { if (!dOp) return this.ctRef(t) || this.cxVarFind(t); const m = String(t).match(/^((?:[LFDS]\d*)+)\.(\w+)$/i); return this.ctRef((m ? m[1] : '') + dOp + '.' + (m ? m[2] : t)); };
    const yN = ref(sp.toks[0]); if (!yN) throw new Error('variable ' + sp.toks[0] + ' not found');
    const xN = this.ctExpand(sp.toks.slice(1).join(' ')).split(/\s+/).filter(Boolean).map(t => { const r = ref(t); if (!r) throw new Error('variable ' + t + ' not found'); return r; });
    const ya = this.ceNumA(yN), xa = xN.map(v => this.ceNumA(v)), S = this.ctSeries(sp, [ya, ...xa], 'arima');
    if (S.gaps) throw new Error('arima: the sample has gaps in ' + S.I.ts.t + '. Nothing was run (the likelihood here needs consecutive times).');
    const rows = S.rows, n = rows.length, y = Float64Array.from(rows, i => ya[i]), X = rows.map(i => Float64Array.from([...xa.map(a => a[i]), ...(nocons ? [] : [1])])), kb = X[0].length;
    const p = arL.length ? Math.max(...arL) : 0, q = maL.length ? Math.max(...maL) : 0, na = arL.length, nm = maL.length, P = kb + na + nm + 1;
    if (n <= P) throw new Error('insufficient observations');
    const unpack = th => { const b = th.slice(0, kb), phi = new Array(p).fill(0), tht = new Array(q).fill(0); arL.forEach((l, j) => { phi[l - 1] = th[kb + j]; }); maL.forEach((l, j) => { tht[l - 1] = th[kb + na + j]; }); return { b, phi, tht, sig: th[P - 1] }; };
    // the search stays where the AR part is stationary (the exact likelihood starts from the stationary distribution).
    // Build .135: the MA part is not held invertible: Stata's arima does not, and its Stata 19 run found MA(1) = -1 on an
    // over-differenced series (arima(1,1,1)), a higher likelihood than any invertible MA
    const llt = (th, sigScale) => { const U = unpack(th), sig = sigScale ? Math.exp(U.sig) : U.sig; if (!(sig > 0)) return null; if (sigScale && !this.ctStable(U.phi)) return null; const u = Float64Array.from(y, (v, t) => v - (kb ? X[t].reduce((a, x, j) => a + x * U.b[j], 0) : 0)); return this.ctKalman(u, U.phi, U.tht, sig * sig); };
    const LL = (th, sc) => { const l = llt(th, sc); if (!l) return -Infinity; let s2 = 0; for (const v of l) s2 += v; return Number.isFinite(s2) ? s2 : -Infinity; };
    // start: least squares for β, an AR fit of its residuals for φ, θ = 0
    const st = new Array(P).fill(0); let res = y;
    if (kb) { const f = this.ctOls(y, X); for (let j = 0; j < kb; j++) st[j] = f.b[j]; res = f.e; }
    if (p) { const yy = [], XX = []; for (let t = p; t < n; t++) { yy.push(res[t]); XX.push(Float64Array.from(arL, l => res[t - l])); } try { const f = this.ctOls(yy, XX); arL.forEach((l, j) => { st[kb + j] = Math.max(-0.9, Math.min(0.9, f.b[j])); }); } catch (er) {} }
    let sd = 0; res.forEach(v => { sd += v * v / n; }); st[P - 1] = Math.log(Math.sqrt(sd) || 1);
    // several starts for the MA part (0, ±0.5, -0.95), keeping the highest likelihood: one start can stop at a local maximum
    let best = null;
    for (const m0 of nm ? [0, -0.5, 0.5, -0.95] : [0]) { const s0 = st.slice(); for (let j = 0; j < nm; j++) s0[kb + na + j] = j === 0 ? m0 : 0; const b = this.ctMaximize(th => LL(th, true), s0); if (!b || !Number.isFinite(b.f)) continue;
      // θ and 1/θ give the same likelihood: on a tie, the invertible one (Stata's answer on its Stata 19 run)
      const inv = this.ctStable(unpack(b.x).tht.map(v => -v)); b.inv = inv;
      if (!best || b.f > best.f + 1e-6 || (b.f > best.f - 1e-6 && inv && !best.inv)) best = b; }
    if (!best || !Number.isFinite(best.f)) throw new Error('convergence not achieved');
    const th = best.x.slice(); th[P - 1] = Math.exp(th[P - 1]);
    const ll = LL(th, false);
    // OPG (default) or OIM covariance on the reported scale (sigma itself)
    let V;
    if (vo === 'opg') { const h = th.map(v => 1e-5 * Math.max(1, Math.abs(v))), G = Array.from({ length: n }, () => new Float64Array(P));
      for (let j = 0; j < P; j++) { const a = th.slice(), b2 = th.slice(); a[j] += h[j]; b2[j] -= h[j]; const la = llt(a, false), lb = llt(b2, false); if (!la || !lb) throw new Error('the standard errors could not be computed'); for (let t = 0; t < n; t++) G[t][j] = (la[t] - lb[t]) / (2 * h[j]); }
      const M = Array.from({ length: P }, () => new Float64Array(P)); for (const gt of G) for (let a = 0; a < P; a++) for (let c = 0; c < P; c++) M[a][c] += gt[a] * gt[c]; V = this.ceInvsym(M).inv; }
    else { const H = this.ctHess(x => LL(x, false), th); V = this.ceInvsym(H.map(r => Array.from(r, v => -v))).inv; }
    const se = th.map((_, j) => V[j][j] > 0 ? Math.sqrt(V[j][j]) : NaN);   // a singular information matrix (an MA root on the unit circle) leaves '.'
    // e(): the regression part, ARMA, sigma (eq names as Stata's: the dependent variable's own name, ARMA, sigma)
    const yb = (this.ctSplit(yN) || { v: yN }).v, bN = [...xN, ...(nocons ? [] : ['_cons'])];
    const eqs = [];
    if (kb) eqs.push({ name: yb, items: this.ctItems(bN, th.slice(0, kb), se.slice(0, kb)) });
    const arma = []; if (na) arma.push({ lab: 'ar', rows: arL.map((l, j) => ({ l: 'L' + l + '.', b: th[kb + j], se: se[kb + j] })) });
    if (nm) arma.push({ lab: 'ma', rows: maL.map((l, j) => ({ l: 'L' + l + '.', b: th[kb + na + j], se: se[kb + na + j] })) });
    if (arma.length) eqs.push({ name: 'ARMA', items: arma });
    const js = [...Array(P - 1).keys()].filter(j => !(j === kb - 1 && !nocons)), wa = this.ctWald(th, V, js);
    const head = ['ARIMA regression', '', this.ctHead(this.ctSampleLine(S), 'Number of obs', this.fmtN(n)), this.ctHead('', 'Wald chi2(' + wa.q + ')', wa.W.toFixed(2)), this.ctHead('Log likelihood = ' + this.stataG(ll), 'Prob > chi2', this.ctF4(this._E.pChi2(wa.W, wa.q))), ''];
    const tbl = this.ctEqTable({ depvar: yN, vcetype: vo === 'opg' ? 'OPG' : 'OIM', level: lvl, eqs, anc: [{ lab: '/sigma', b: th[P - 1], se: se[P - 1], half: true }] });
    const foot = ['Note: The test of the variance against zero is one sided, and the two-sided', '      confidence interval is truncated at zero.'];
    // e(): a linear model in the regression part, so predict xb works after it
    const cols = bN.map(nm2 => nm2 === '_cons' ? { name: '_cons', parts: [], omit: '' } : { name: nm2, parts: [{ v: nm2, f: false }], omit: '' });
    const sample = new Uint8Array(this._raw.n); rows.forEach(i => { sample[i] = 1; });
    this._ceE = { cmd: 'arima', title: 'ARIMA regression', depvar: yN, cols, b: Float64Array.from(th.slice(0, kb)), V: V.slice(0, kb).map(r => Float64Array.from(r.slice(0, kb))), N: n, df_r: 0, ll, rank: P, sample, w: null, wtype: '', vce: vo, vcetype: vo.toUpperCase(), level: lvl, family: 'gaussian', link: 'identity', notes: [], sigma: th[P - 1], ar: arL, ma: maL };
    this._ceLast = { kind: 'ce', cmd: 'arima' };
    return this.ceDone(s, [...head, ...tbl, ...foot].join('\n'), 'm <- arima(df$' + yb + ', order = c(' + p + ', ' + d + ', ' + q + ')' + (xN.length ? ', xreg = df[, c(' + xN.map(v => '"' + v + '"').join(', ') + ')]' : '') + ', method = "ML")', 'ARIMA regression · N = ' + this.fmtN(n));
  }
  // whether 1 − a1 z − … − ap z^p has all its roots outside the unit circle (the step-down recursion)
  ctStable(a) {
    let c = a.slice(); while (c.length && c[c.length - 1] === 0) c.pop();
    for (let k = c.length; k >= 1; k--) { const kap = c[k - 1]; if (!(Math.abs(kap) < 1)) return false; const d = 1 - kap * kap, nc = []; for (let j = 0; j < k - 1; j++) nc.push((c[j] + kap * c[k - 2 - j]) / d); c = nc; }
    return true;
  }
  // quasi-Newton (BFGS) with a numerical gradient, then Newton steps with the numerical Hessian
  ctMaximize(f, x0) {
    const n = x0.length, grad = x => x.map((_, j) => { const h = 1e-6 * Math.max(1, Math.abs(x[j])), a = x.slice(), b = x.slice(); a[j] += h; b[j] -= h; return (f(a) - f(b)) / (2 * h); });
    let x = x0.slice(), fx = f(x); if (!Number.isFinite(fx)) return null;
    let H = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j ? 1 : 0)), g = grad(x);
    for (let it = 0; it < 500; it++) {
      const dir = H.map(r => r.reduce((t, v, j) => t + v * g[j], 0)); let step = 1, xn, fn;
      for (let k = 0; k < 60; k++) { xn = x.map((v, j) => v + step * dir[j]); fn = f(xn); if (Number.isFinite(fn) && fn >= fx + 1e-4 * step * dir.reduce((t, v, j) => t + v * g[j], 0)) break; step /= 2; }
      if (!(Number.isFinite(fn) && fn >= fx)) break;
      const gn = grad(xn), sv = xn.map((v, j) => v - x[j]), yv = gn.map((v, j) => g[j] - v), sy = sv.reduce((t, v, j) => t + v * yv[j], 0);
      const conv = Math.abs(fn - fx) < 1e-12 * (1 + Math.abs(fx)) && Math.max(...sv.map(Math.abs)) < 1e-9;
      x = xn; fx = fn; g = gn;
      if (sy > 1e-14) { const Hy = H.map(r => r.reduce((t, v, j) => t + v * yv[j], 0)), yHy = yv.reduce((t, v, j) => t + v * Hy[j], 0);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) H[i][j] += ((sy + yHy) * sv[i] * sv[j]) / (sy * sy) - (Hy[i] * sv[j] + sv[i] * Hy[j]) / sy; }
      if (conv || Math.max(...g.map(Math.abs)) < 1e-9) break;
    }
    for (let k = 0; k < 8; k++) { const Hs = this.ctHess(f, x), iv = this.ceInvsym(Hs.map(r => Array.from(r, v => -v))); if (iv.rank < n) break; const gg = grad(x), stp = iv.inv.map(r => r.reduce((t, v, j) => t + v * gg[j], 0)); let a = 1, xn, fn;
      for (let j = 0; j < 30; j++) { xn = x.map((v, i) => v + a * stp[i]); fn = f(xn); if (Number.isFinite(fn) && fn >= fx - 1e-12) break; a /= 2; }
      if (!(Number.isFinite(fn) && fn >= fx - 1e-12)) break; const small = Math.max(...stp.map(Math.abs)) * a < 1e-10; x = xn; fx = fn; if (small) break; }
    return { x, f: fx };
  }

  // the numerical Hessian of a scalar function (central differences)
  ctHess(f, x) {
    const n = x.length, h = Array.from(x, v => 1e-4 * Math.max(1, Math.abs(v))), H = Array.from({ length: n }, () => new Float64Array(n)), at = (i, a, j, b) => { const z = Array.from(x); z[i] += a * h[i]; if (j >= 0) z[j] += b * h[j]; return f(z); }, f0 = f(Array.from(x));
    for (let i = 0; i < n; i++) { H[i][i] = (at(i, 2, -1, 0) - 2 * f0 + at(i, -2, -1, 0)) / (4 * h[i] * h[i]);
      for (let j = 0; j < i; j++) H[i][j] = H[j][i] = (at(i, 1, j, 1) - at(i, 1, j, -1) - at(i, -1, j, 1) + at(i, -1, j, -1)) / (4 * h[i] * h[j]); }
    return H;
  }

  // ---------- var ----------
  ctVar(s) {
    const sp = this.ceSpecOf(s);
    this.ceCheckOpts(sp, 'var', [/^lag/, /^nocon/, /^exog/, 'level', 'l', /^dfk/, /^small/]);
    if (sp.wv) throw new Error('weights not allowed');
    const lags = this.ceOptGet(sp.OL, 'lags', 3) !== undefined ? this.ceNumlist(this.ceOptGet(sp.OL, 'lags', 3)) : [1, 2];
    if (!lags.length || lags.some(l => !(l >= 1 && l === Math.round(l)))) throw new Error('lags() must be positive integers');
    const nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, dfk = sp.OL.some(o => /^dfk/.test(o.k)), small = sp.OL.some(o => /^small/.test(o.k)), lvl = this.ceLevelOf(sp);
    const Y = this.ctExpand(sp.toks.join(' ')).split(/\s+/).filter(Boolean).map(t => this.ctRef(t) || this.cxVarFind(t) || (() => { throw new Error('variable ' + t + ' not found'); })());
    if (Y.length < 2) throw new Error('var needs at least two dependent variables (for one, use regress with lags)');
    const exo = this.ceOptGet(sp.OL, 'exog', 3) !== undefined ? this.ctExpand(String(this.ceOptGet(sp.OL, 'exog', 3))).split(/\s+/).filter(Boolean).map(t => this.ctRef(t) || this.cxVarFind(t) || (() => { throw new Error('variable ' + t + ' not found'); })()) : [];
    const lagN = [], lagA = []; for (const v of Y) { const b = (this.ctSplit(v) || { v }).v, op = this.ctSplit(v) ? v.split('.')[0] : ''; for (const l of lags) { const o = this.ctOps('L' + (l > 1 ? l : '') + op); const nm = this.ctRef(o.canon + '.' + b); lagN.push(nm); lagA.push(this._ctV[nm]); } }
    const ya = Y.map(v => this.ceNumA(v)), xa = exo.map(v => this.ceNumA(v)), S = this.ctSeries(sp, [...ya, ...lagA, ...xa], 'var');
    const rows = S.rows, N = rows.length, K = Y.length, X = rows.map(i => Float64Array.from([...lagA.map(a => a[i]), ...xa.map(a => a[i]), ...(nocons ? [] : [1])])), m = X[0].length;
    if (N <= m) throw new Error('insufficient observations');
    const fits = ya.map(a => this.ctOls(Float64Array.from(rows, i => a[i]), X));
    const Sig = fits.map(f1 => fits.map(f2 => f1.e.reduce((t, v, i) => t + v * f2.e[i], 0) / N));
    const det = (() => { const A = Sig.map(r => r.slice()); let dt = 1; for (let c = 0; c < K; c++) { let pv = c; for (let i = c + 1; i < K; i++) if (Math.abs(A[i][c]) > Math.abs(A[pv][c])) pv = i; if (pv !== c) { [A[c], A[pv]] = [A[pv], A[c]]; dt = -dt; } dt *= A[c][c]; for (let i = c + 1; i < K; i++) { const f = A[i][c] / A[c][c]; for (let k = c; k < K; k++) A[i][k] -= f * A[c][k]; } } return dt; })();
    const ll = -N / 2 * (K * (Math.log(2 * Math.PI) + 1) + Math.log(det)), tp = K * m;
    const aic = -2 * ll / N + 2 * tp / N, sbic = -2 * ll / N + Math.log(N) / N * tp, hqic = -2 * ll / N + 2 * Math.log(Math.log(N)) / N * tp, fpe = det * Math.pow((N + m) / (N - m), K);
    const sc = dfk ? N / (N - m) : 1, dfR = small ? N - m : 0, G = v => this.stataG(v), R = (x, w) => String(x).padStart(w);
    const names = [...lagN, ...exo, ...(nocons ? [] : ['_cons'])], eqs = [], sum = [];
    fits.forEach((f, e) => {
      const s2 = Sig[e][e] * sc, se = f.inv.map((r, j) => Math.sqrt(r[j] * s2)), V = f.inv.map(r => r.map(v => v * s2));
      const js = names.map((_, j) => j).filter(j => names[j] !== '_cons'), wa = this.ctWald(f.b, V, js), r2 = 1 - f.rss / f.tss, rmse = Math.sqrt(f.rss / (N - m));
      eqs.push({ name: Y[e], items: this.ctItems(names, f.b, se) });
      sum.push(this.abbr(Y[e], 12).padEnd(15) + R(m, 8) + R(this.ctG(rmse, 7), 12) + R(r2.toFixed(4), 9) + R(this.ctG(small ? wa.W / wa.q : wa.W, 8), 11) + R(this.ctF4(small ? this._E.pF(wa.W / wa.q, wa.q, dfR) : this._E.pChi2(wa.W, wa.q)), 9));
    });
    const head = ['Vector autoregression', '', this.ctHead(this.ctSampleLine(S), 'Number of obs', this.fmtN(N)), this.ctHead('Log likelihood = ' + R(G(ll), 10), 'AIC', G(aic)), this.ctHead('FPE            = ' + R(G(fpe), 10), 'HQIC', G(hqic)), this.ctHead('Det(Sigma_ml)  = ' + R(G(det), 10), 'SBIC', G(sbic)), '',
      'Equation'.padEnd(19) + 'Parms' + R('RMSE', 10) + R('R-sq', 9) + (small ? R('F', 9) + R('P > F', 12) : R('chi2', 10) + R('P>chi2', 11)), '-'.repeat(64), ...sum, '-'.repeat(64), ''];
    const tbl = this.ctEqTable({ depvar: '', df: dfR, level: lvl, eqs });
    if (dfk) tbl.push('Note: Small-sample degrees-of-freedom adjustment applied when estimating', '      covariance matrix of residuals.');
    this._ceE = null; this._ceLast = { kind: 'var', cmd: 'var' };
    this._ctVarE = { Y, names, fits, Sig, N, ll, aic, hqic, sbic, fpe, det };
    return this.ceDone(s, [...head, ...tbl].join('\n'), 'vars::VAR(df[, c(' + Y.map(v => '"' + this.ctRName(v) + '"').join(', ') + ')], p = ' + Math.max(...lags) + ', type = "' + (nocons ? 'none' : 'const') + '")', 'Vector autoregression · N = ' + this.fmtN(N));
  }
  // corrgram's Q: five significant digits (%8.5g)
  ctQ(v) { if (!Number.isFinite(v)) return '.'; const t = String(Number(v.toPrecision(5))); return t.includes('e') ? v.toFixed(0) : t; }
  // %#.0g of width w (Stata's g format: as many significant digits as fit)
  ctG(v, w) { if (!Number.isFinite(v)) return '.'; for (let d = w; d >= 1; d--) { const t = String(Number(v.toPrecision(d))).replace(/^(-?)0\./, '$1.'); if (!t.includes('e') && t.length <= w) return t; } return v.toExponential(2).replace(/e([+-])(\d)$/, 'e$10$2'); }
  // GM26 console ts end
