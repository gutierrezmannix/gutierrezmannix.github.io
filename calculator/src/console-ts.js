  // GM26 console ts begin
  // Build .134: time series in the console, as Stata 19 runs them. tsset (delta(), the date formats, replay, clear);
  // the time-series operators L. F. D. S. (L2., LD., L(1/3)., L.(x z) …) in models, generate and replace; newey, prais
  // (corc, twostep), arima (arima(p,d,q), ar(), ma(), covariates), dfuller (lags(), trend, drift, noconstant, regress),
  // corrgram, estat dwatson and var. An operator is looked up on the time variable (and the panel), so a lag across a
  // gap is missing, as in Stata. Each command keeps Stata's e() where Stata does (predict and test work after them).

  // ---------- the time structure ----------
  // build .154: typed, or stored in the .dta file that was saved tsset or xtset (its _dta characteristics); ctXt() also
  // gives a panel variable set without a time variable (xtset id)
  ctXt() {
    const S = this.state, raw = this._raw; if (!raw) return null; const has = v => v && raw.names.includes(v) ? v : '', C = raw.chars && raw.chars._dta;
    let t = has(S.tsT), u = has(S.tsU), d = Number(S.tsDelta) > 0 ? Number(S.tsDelta) : 1;
    if (!t && !u && C && !raw.tsOff) { t = has(C._TStvar || C.tis); u = has(C._TSpanel || C.iis); const m = String(C._TSdelta || '').match(/^\+?([0-9a-f])\.([0-9a-f]+)X([+-])([0-9a-f]+)$/i); d = m ? (parseInt(m[1], 16) + parseInt(m[2], 16) / 16 ** m[2].length) * 2 ** ((m[3] === '-' ? -1 : 1) * parseInt(m[4], 16)) : 1; if (!(d > 0)) d = 1; }
    return t || u ? { t, u, d, fmt: t ? this.ctFmtOf(t) : '' } : null;
  }
  // build .155: the %td, %tc and %tm dates of a .dta file are kept as text for the tabs (2007-03-09, 2007-03); in Stata they are
  // numbers. Here they are Stata's numbers again (days, milliseconds, months since 1960), for xtset, L.x and the expressions; null
  // for every other variable. Text that only looks like dates (a CSV column, a str# variable) stays text, as in Stata
  ctDateNum(v) {
    const raw = this._raw, c = raw && raw.cols[raw.names.indexOf(v)], ty = raw && raw.stype && raw.stype[v]; if (!c || c.k === 'n' || !ty || /^str/.test(ty)) return null;
    const k = this.ctKind(this.ctFmtOf(v)); if (!/^%t[dcCm]$/.test(k)) return null;
    return this.memo('ctdate|' + v, () => Float64Array.from(c.a, x => { const m = String(x == null ? '' : x).match(/^(\d{4})-(\d\d)(?:-(\d\d))?(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?/); if (!m) return NaN; return k === '%tm' ? (+m[1] - 1960) * 12 + (+m[2] - 1) : (Date.UTC(+m[1], +m[2] - 1, +(m[3] || 1), +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - Date.UTC(1960, 0, 1)) / (k === '%td' ? 86400000 : 1); }));
  }
  // the same number in R: haven reads %td as a Date and %tc as a date-time, %tm as the number itself
  ctDateR(v, q) { const k = this.ctKind(this.ctFmtOf(v)); return k === '%td' ? '(as.numeric(' + q + ') + 3653)' : k === '%tm' ? q : '((as.numeric(' + q + ') + 315619200) * 1000)'; }
  ctSet() { const x = this.ctXt(); return x && x.t ? x : null; }
  ctNeed() { const ts = this.ctSet(); if (!ts) throw new Error('time variable not set, use tsset varname ...'); return ts; }
  // the row of every (panel, time): a lag looks up time − k·delta in the same panel
  ctIndex() {
    const ts = this.ctNeed();
    return this.memo('ctidx|' + ts.t + '|' + ts.u + '|' + ts.d, () => {
      // build .154: a row removed by drop or keep is not there: no lag reads it, no gap or repeat counts it
      const N = this._raw.n, inM = this.ctIn(), ta = Float64Array.from(this.ceNumA(ts.t), (x, i) => inM(i) ? x : NaN), ua = ts.u ? this.ceFac(ts.u).a : null, map = new Map(), K = (u, x) => (u == null ? '' : String(u)) + '\u0001' + Math.round(x / ts.d * 1e6);
      let rep = false;
      for (let i = 0; i < N; i++) { const x = ta[i]; if (!Number.isFinite(x) || (ua && !this.ceOk(ua[i]))) continue; const k = K(ua ? ua[i] : null, x); if (map.has(k)) rep = true; else map.set(k, i); }
      return { ts, ta, ua, map, K, rep, N };
    });
  }
  ctIn() { const P = this.obsPos ? this.obsPos() : null; return P ? i => !!P.pos[i] : () => true; }
  // build .148: Stata's words when a time repeats (r(451)): "within panel" once a panel variable is set
  ctRepMsg(I) { return 'repeated time values ' + (I && I.ts && I.ts.u ? 'within panel' : 'in sample'); }
  ctShift(a, k) {
    const I = this.ctIndex(), out = new Float64Array(I.N); out.fill(NaN); if (!k) { for (let i = 0; i < I.N; i++) out[i] = Number.isFinite(I.ta[i]) ? a[i] : NaN; return out; }
    for (let i = 0; i < I.N; i++) { const x = I.ta[i]; if (!Number.isFinite(x)) continue; const j = I.map.get(I.K(I.ua ? I.ua[i] : null, x - k * I.ts.d)); if (j !== undefined) out[i] = a[j]; }
    return out;
  }
  // the same values in R, for the log of generate, replace and if (build .155: it printed the name __ts0): the row whose time is k
  // steps before, in the same panel, so a gap gives NA as in Stata
  ctRx(o, v) {
    const ts = this.ctNeed(), q = n => this.cdRq(n), d = ts.d / (this.ctDateNum(ts.t) && /^%tc$/i.test(this.ctKind(ts.fmt)) ? 1000 : 1), key = s => ts.u ? 'paste(' + q(ts.u) + ', ' + q(ts.t) + s + ')' : q(ts.t) + s;
    const lag = (x, k) => (/^[\w.`]+$/.test(x) ? x : '(' + x + ')') + '[match(' + key((k > 0 ? ' - ' : ' + ') + Math.abs(k) * d) + ', ' + key('') + ')]'; let x = q(v);
    for (let k = 0; k < o.D; k++) x = '(' + x + ' - ' + lag(x, 1) + ')'; for (const s of o.S) x = '(' + x + ' - ' + lag(x, s) + ')'; return o.L === o.F ? x : lag(x, o.L - o.F);
  }
  // an operator string (L2D, LD, S12, F, D2 …) → { L, F, D, S: [] } and its canonical form, as Stata writes it
  ctOps(str) {
    const o = { L: 0, F: 0, D: 0, S: [] }; let m; const re = /([LFDS])(\d*)/gi, s = String(str);
    if (!/^(?:[LFDS]\d*)+$/i.test(s)) return null;
    while ((m = re.exec(s))) { const L = m[1].toUpperCase(), n = m[2] === '' ? 1 : Number(m[2]); if (L === 'S') o.S.push(n); else o[L] += n; }
    const one = (L, n) => n ? L + (n > 1 ? n : '') : ''; o.S = o.S.filter(Boolean); { const k = o.L - o.F; o.L = Math.max(0, k); o.F = Math.max(0, -k); }
    o.canon = one('L', o.L) + one('F', o.F) + one('D', o.D) + o.S.map(n => 'S' + (n > 1 ? n : '')).join('');
    if (!o.canon) return Object.assign(o, { level: '--.' });   // build .154: L0.x and LF.x are x itself
    o.level = /^[LFDS]$/.test(o.canon) ? o.canon + '1.' : o.canon + '.';
    return o;
  }
  // a token with operators (L.x, L2D.y, D.ln_gdp) → the name of its values ('L.x'); the values are kept for the model
  ctRef(tok) {
    const m = this.ctChain(tok).match(/^((?:[LFDS]\d*)+)\.([A-Za-z_]\w*)$/i); if (!m) return null;
    const o = this.ctOps(m[1]); if (!o) return null;
    const v = this.cxVarFind(m[2]); if (!v) throw new Error('variable ' + m[2] + ' not found');
    if (!this._ctV) this._ctV = {}; if (!o.canon) { this._ctV[v] = this.ceNumA(v); return v; }
    const name = o.canon + '.' + v;
    this._ctV[name] = this.ctArr(o, v);
    return name;
  }
  ctArr(o, v) {
    const ts = this.ctNeed(); if (!this.ctSorted()) throw new Error('not sorted\n(L., F., D. and S. need the data in time order: type tsset or xtset again)');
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
    const o = this.ctOps(m[1]); return o && o.canon ? { v: m[2], level: o.level, op: o.canon } : null;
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
  // L(1/3).x → L.x L2.x L3.x; L(0/2).x → x L.x L2.x; L.(x z) → L.x L.z; D.(x z), L2.(…) the same; build .154:
  // L(1/2).(y x) → L.y L2.y L.x L2.x, and operators before the numbers too (DL(1/2).x)
  ctExpand(body) {
    let s = this.ctChain(body); const names = vl => vl.trim().split(/\s+/).filter(Boolean).flatMap(v => /[*?~]|^\w+-\w+$/.test(v) ? this.cxVarlist(v).vars : [v]);
    s = s.replace(/(^|\s)((?:[LFDS]\d*)+)\.\(([^()]*)\)/gi, (m0, a, op, vl) => a + names(vl).map(v => op + '.' + v).join(' '));
    s = s.replace(/(^|\s)((?:[LFDS]\d*)*?)([LFDS])\(\s*(-?[-\d\s/]+)\s*\)((?:[LFDS]\d*)*)\.(?:([A-Za-z_]\w*)|\(([^()]*)\))/gi, (m0, a, pre, op, nl, rest, v, vl) => {
      const ks = this.ceNumlist(nl), opp = { L: 'F', F: 'L' }[op.toUpperCase()]; if (!opp && ks.some(k => k < 0)) return m0;   // build .155: L(-1/1).x is F.x x L.x
      const one = (k, x) => { const o = pre + (k ? (k < 0 ? opp : op) + (Math.abs(k) > 1 ? Math.abs(k) : '') : '') + rest; return o ? o + '.' + x : x; }; return a + (v ? [v] : names(vl)).flatMap(x => ks.map(k => one(k, x))).join(' ');
    });
    return s;
  }
  // build .154: L1.x and LF2.x in a coefficient's name are L.x and F.x (test L1.x L2.x)
  ctCanon(t) { return String(t).replace(/(^|[^\w.])((?:[LFDS]\d*)+)\.(?=[A-Za-z_])/gi, (m0, a, op) => { const o = this.ctOps(op); return o ? a + (o.canon ? o.canon + '.' : '') : m0; }); }
  // build .137: also L(1/2)D.x; build .148 (.149): after any operator or bracket (y-L.y, 100*(y/L.y-1)), never inside "text"
  ctHasOps(s) { return /(^|[^\w.])(?:[LFDS]\d*)+(\([\d\s/]+\))?(?:[LFDS]\d*)*\.[A-Za-z_(]/i.test(String(s).replace(/"[^"]*"/g, '""')); }
  // a variable's Stata date format as it is shown (from the file, format or tsset's daily … yearly); '' for a generic one
  ctFmtOf(t) {
    const S = this.state, raw = this._raw, ok = f => /^%-?(t[cCdwmqhy]|d)/.test(String(f || '').trim()), f = (raw.vfmts && raw.vfmts[t]) || (raw.fmts && raw.fmts[t]) || '';
    return ok(f) ? String(f).trim() : S.tsFmtVar === t && ok(S.tsFmt) ? S.tsFmt : '';
  }
  // its kind: %td, %tw, %tm, %tq, %th, %ty, %tc; '' for a generic one
  ctKind(f) { const m = String(f || '').trim().match(/^%-?(?:t([cCdwmqhy])|(d))/); return m ? '%t' + (m[2] || m[1]) : ''; }
  // a time value as the format shows it: 1960q1, 1990m12, 01jan1960, 15mar2007 10:00:00, 1995
  ctFmtTime(x, fmt) { return !Number.isFinite(x) ? '.' : this.ctKind(fmt) ? this.cdFmtDate(x, fmt) : this.cqNum ? this.cqNum(x) : String(x); }
  // Stata's formatted delta: 7 days, 1 quarter; for clock times the largest unit that divides it (1 hour, 30 minutes)
  ctUnit(fmt, d) {
    const k = this.ctKind(fmt); let n = d, u = { '%td': 'day', '%tw': 'week', '%tm': 'month', '%tq': 'quarter', '%th': 'halfyear', '%ty': 'year' }[k] || 'unit';
    if (/^%tc$/i.test(k)) { const q = [['day', 86400000], ['hour', 3600000], ['minute', 60000], ['second', 1000]].find(([, ms]) => d >= ms && Number.isInteger(d / ms)) || ['second', 1000]; u = q[0]; n = d / q[1]; }
    return this.cqNum(n) + ' ' + u + (n === 1 ? '' : 's');
  }

  // ---------- tsset and xtset ----------
  // build .154: xtset panelvar alone, both commands alone (the setting in use), delta((exp)), delta(1 hour) on clock times,
  // the format a unit option leaves on the variable, and Stata's messages, from its Stata 19 run
  // as: iis or tis as typed, which set the same and print nothing
  ctTsset(s, as) {
    const ci = this.cxTopComma(s), opt = ci >= 0 ? s.slice(ci + 1) : '', body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '').trim(), OL = this.ceOptList(opt), xt = /^xt/i.test(s), S = this.state, raw = this._raw;
    const toks = body.split(/\s+/).filter(Boolean), sort = L => { if (this.exSort) this.exSort(L.filter(Boolean).map(v => ({ v }))); };
    if (OL.some(o => o.k === 'clear')) { if (toks.length) return this.ceFail('option clear may not be combined with a varlist'); raw.tsOff = true; this._cpXt = null; this.setState({ tsT: '', tsU: '', tsDelta: 1, tsFmt: '', tsFmtVar: '' }); return this.ceDone(s, '', 'df <- df  # no time structure', ''); }
    const fmts = { clocktime: '%tc', daily: '%td', weekly: '%tw', monthly: '%tm', quarterly: '%tq', halfyearly: '%th', yearly: '%ty', generic: '%tg' }, per = { '%tc': 'clocktime', '%tC': 'clocktime', '%td': 'daily', '%tw': 'weekly', '%tm': 'monthly', '%tq': 'quarterly', '%th': 'halfyearly', '%ty': 'yearly', '%tg': 'generic' };
    let fmt = '', unit = false, dt = null, quiet = !!as;
    for (const o of OL) {
      const w = Object.keys(fmts).find(f => f.startsWith(o.k));
      if (w && o.v === true) { if (fmt) return this.ceFail('only one of ' + Object.keys(fmts).join(', ') + ' or format() allowed'); fmt = fmts[w]; unit = true; }
      else if ('format'.startsWith(o.k) && o.v !== true) { fmt = String(o.v).trim(); if (!/^%-?(t[cCdwmqhyg]|d|\d+\.\d+[fge]c?)/.test(fmt)) return this.ceFail('invalid %format'); }
      else if ('delta'.startsWith(o.k) && o.v !== true) dt = String(o.v).trim();
      else if (o.k === 'noquery') quiet = true;
      else return this.ceFail('option ' + o.k + (o.v === true ? '' : '()') + ' not allowed');
    }
    if (!toks.length) {   // the setting in use; the data are put back in its order
      const x = this.ctXt(); if (!x || (xt ? !x.u : !x.t)) return this.ceFail(xt ? 'panel variable not set; use xtset varname ...' : 'time variable not set, use tsset varname ...');
      if (!x.t) { const px = this.ctPanelText(x.u); this.ctStored(x.u, '', 1, '', px); return this.ceDone(s, px, '', ''); }
      const tx = this.ctTsText(x.t, x.u, x.d, x.fmt); if (this._ctTsDup) return this.ceFail('repeated time values ' + (x.u ? 'within panel' : 'in sample') + this.ctDupHint(x.t, x.u, x.fmt));
      sort([x.u, x.t]); this.ctStored(x.u, x.t, x.d, x.fmt, tx); return this.ceDone(s, tx, '', '');
    }
    if (toks.length > 2) return this.ceFail('too many variables specified');
    const V = toks.map(t => this.cxVarFind(t)); const bad = toks.find((t, k) => !V[k]); if (bad) return this.ceFail('variable ' + bad + ' not found');
    const [u, t] = V.length === 2 ? V : xt ? [V[0], ''] : ['', V[0]];
    // build .148: a string time or panel variable stops here, as in Stata (r(109)), with the lines that make a numeric one
    for (const v of [u, t]) if (v && this.cdNum && !this.cdNum(v) && !this.ctDateNum(v)) return this.ceFail('string variables not allowed in varlist;\n' + v + ' is a string variable' + this.ctStrHint(v, v === u ? t || 'year' : '', v === u ? '' : u));
    if (!t) {   // xtset panelvar: panels without a time variable
      if (OL.length) return this.ceFail(dt !== null ? 'option delta() not allowed; it needs a time variable' : 'option ' + OL[0].k + ' needs a time variable');
      this._cpXt = { id: u, t: '' }; sort([u]); this.ctStored(u, '', 1, '', this.ctPanelText(u)); this.pushLog({ t: 'stata', stata: as || s, r: 'pdf <- plm::pdata.frame(df, index = "' + u + '")', tbl: as ? '' : this.ctPanelText(u), res: '' });
      this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + (as || s), tsT: '', tsU: u, tsDelta: 1, tsFmt: '', tsFmtVar: '' }); return true;
    }
    const dn = this.ctDateNum(t), tc = dn ? { a: dn } : this.numCore(t), inM = this.ctIn(); if (!tc) return this.ceFail('time variable must contain only integer values'); for (let i = 0; i < raw.n; i++) if (inM(i) && Number.isFinite(tc.a[i]) && !Number.isInteger(tc.a[i])) return this.ceFail('time variable must contain only integer values');
    const old = this.ctFmtOf(t) || (/^%-?tg/.test(raw.vfmts && raw.vfmts[t] || '') ? '%tg' : ''), okd = this.ctKind(old) || (old ? '%tg' : ''); let warn = '';
    if (unit && this.ctKind(old) && this.ctKind(old).toLowerCase() !== fmt.toLowerCase()) warn = this.ctWrap('warning: Variable ' + t + ' had been formatted ' + old + ' (a ' + per[okd] + ' period), and you asked for a ' + per[fmt] + ' period. Are you sure that is what you want? Format has been changed. ' + t + ' is now formatted ' + fmt + '.', 78, 9) + '\n\n';
    if (fmt) { raw.vfmts = raw.vfmts || {}; raw.vfmts[t] = fmt; if (raw.fmts) delete raw.fmts[t]; this.clearMemo(); this._dataRev = (this._dataRev || 0) + 1; } else fmt = old;
    const kind = this.ctKind(fmt); let d = 1; if (dt !== null) { const r = this.ctDelta(dt, kind); if (r.err) return this.ceFail(r.err); d = r.d; }
    if (!kind) fmt = '';
    const text = this.ctTsText(t, u, d, fmt);
    // build .148: repeated times stop tsset and xtset, as in Stata (r(451)); the hint says how to make one row per period
    if (this._ctTsDup) return this.ceFail('repeated time values ' + (u ? 'within panel' : 'in sample') + this.ctDupHint(t, u, fmt));
    if (this._ctTsClose) return this.ceFail('time values with period less than delta() found');
    // build .148: the Time series tab reads the dates in their format (%td days, %tm months …), not as integer periods
    const patch = { tsInputMode: 'existing', tsFreq: ({ '%td': 'daily', '%tm': 'monthly', '%tq': 'quarterly', '%ty': 'yearly' })[kind] || 'generic', tsTarget: 'same', tsAggregate: 'none', tsT: t, tsU: u, tsDelta: d, tsFmt: fmt, tsFmtVar: t };
    this._cpXt = u ? { id: u, t } : null; sort([u, t]); this.ctStored(u, t, d, fmt, text);
    this.pushLog({ t: 'stata', stata: as || s, r: 'df <- df[order(' + [u, t].filter(Boolean).map(x => 'df$' + this.cdRq(x)).join(', ') + '), ]   # in time order; the lags and models below use the time variable itself\n' + (u ? 'length(unique(df$' + this.cdRq(u) + ')); ' : '') + 'range(df$' + this.cdRq(t) + ', na.rm = TRUE)', tbl: quiet ? '' : warn + text, res: '' });
    this.setState(Object.assign({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s, tab: 'ts', mfMobile: 'analysis' }, patch));
    return true;
  }
  // build .156: iis and tis, the names of before Stata 10, still run (S6-refusals:20-22): alone they say what is set, with a variable they
  // set it, without output, and keep the other one (iis drops a time variable that repeats within the new panels)
  ctIis(s, w0) {
    const pan = w0 === 'iis', rest = s.replace(/^\w+\s*/, '').trim(), q = this.ctXt(), id = (this._cpXt && this._cpXt.id) || (q && q.u) || '', t = (q && q.t) || (this._cpXt && this._cpXt.t) || '', v0 = pan ? id : t;
    if (/^,\s*clear$/.test(rest)) return this.ctTsset(pan ? (t ? 'tsset ' + t : 'xtset, clear') : id ? 'xtset ' + id : 'xtset, clear', s); if (!rest) return v0 ? this.ceDone(s, (pan ? 'i() is ' : 't() is ') + v0, '', '') : this.ceFail(pan ? 'panel variable not set; use xtset varname ...' : 'time variable not set, use tsset varname ...');
    if (/\s|,/.test(rest)) return this.ceFail(/,/.test(rest) ? 'option ' + rest.split(',')[1].trim() + ' not allowed' : 'too many variables specified'); const v = this.cxVarFind(rest); if (!v) return this.ceFail('variable ' + rest + ' not found');
    if (this.cdNum && !this.cdNum(v) && !this.ctDateNum(v)) return this.ceFail('string variables not allowed in varlist;\n' + v + ' is a string variable'); if (!pan) return this.ctTsset(id && id !== v ? 'xtset ' + id + ' ' + v : 'tsset ' + v, s);
    if (t && t !== v && this._raw) { const a = this.ceFac(v).a, b = this.ceNumA(t), inM = this.ctIn(), seen = new Set(); let dup = false; for (let i = 0; i < a.length && !dup; i++) { if (!inM(i) || !this.ceOk(a[i]) || !Number.isFinite(b[i])) continue; const k = a[i] + '|' + b[i]; dup = seen.has(k); seen.add(k); } if (!dup) return this.ctTsset('xtset ' + v + ' ' + t, s); }
    return this.ctTsset('xtset ' + v, s);
  }
  // build .155: r() of xtset and tsset ([XT] xtset, Stored results), read off what it printed
  ctStored(u, t, d, fmt, text) {
    const r = Object.fromEntries('tdelta tmax tmin gaps imax imin panelvar'.split(' ').map(k => [k, undefined])), inM = this.ctIn(),   // build .156: in Stata's order (S6-stored:0)
      rng = v => { const a = this.numCore(v), z = [Infinity, -Infinity]; if (a) for (let i = 0; i < a.a.length; i++) { const x = a.a[i]; if (inM(i) && Number.isFinite(x)) { if (x < z[0]) z[0] = x; if (x > z[1]) z[1] = x; } } return z; };
    if (u) [r.imin, r.imax] = rng(u); if (t) { [r.tmin, r.tmax] = rng(t); r.tdelta = d; r.gaps = /, but with /.test(text) ? 1 : 0; } if (u) r.panelvar = u;
    if (t) { const k = this.ctKind(fmt), U = { '%tC': ['Clock', 'C'], '%tc': ['clock', 'c'], '%td': ['daily', 'd'], '%tw': ['weekly', 'w'], '%tm': ['monthly', 'm'], '%tq': ['quarterly', 'q'], '%th': ['halfyearly', 'h'], '%ty': ['yearly', 'y'] }[k] || ['', '.']; Object.assign(r, { timevar: t, ...(U[0] ? { unit: U[0] } : {}), unit1: U[1], tsfmt: fmt || this.cqStorage(t)[1], tdeltas: this.ctUnit(fmt, d), tmaxs: this.ctFmtTime(r.tmax, fmt), tmins: this.ctFmtTime(r.tmin, fmt) }); }
    if (u) r.balanced = (/\((strongly balanced|weakly balanced|unbalanced|balanced)\)/.exec(text) || ['', ''])[1]; this._cpR = r;
  }
  // words set in lines of at most w characters, the later lines indented
  ctWrap(tx, w, ind) { const out = []; let l = ''; for (const q of tx.split(' ')) { if (l.trim() && l.length + 1 + q.length > w) { out.push(l); l = ' '.repeat(ind) + q; } else l += (l ? ' ' : '') + q; } out.push(l); return out.join('\n'); }
  // delta(7), delta(7 days), delta((7*24)), delta((2+3) weeks), delta(1 hour), delta(7 days 15 minutes): clock times take
  // seconds to weeks, the other formats their own unit only
  ctDelta(tx, kind) {
    const MS = { second: 1000, sec: 1000, minute: 60000, min: 60000, hour: 3600000, day: 86400000, week: 604800000 }, own = { '%td': 'day', '%tw': 'week', '%tm': 'month', '%tq': 'quarter', '%th': 'halfyear', '%ty': 'year' }[kind], clk = /^%tc$/i.test(kind), no = { err: 'option delta(' + tx + ') invalid' + (kind ? ' for ' + kind + ' time variable' : '') };
    let s = tx, d = 0, n = 0, m; if (!s) return { err: 'option delta() invalid' };
    while (s) {
      let v; if (s[0] === '(') { let k = 0, e = 0; for (; e < s.length; e++) { if (s[e] === '(') k++; if (s[e] === ')' && !--k) break; } const r = this.cqEval(s.slice(1, e)); if (r.err || !Number.isFinite(r.v)) return no; v = r.v; s = s.slice(e + 1).trim(); }
      else if ((m = s.match(/^[-+]?(\d+\.?\d*|\.\d+)\s*/))) { v = Number(m[0]); s = s.slice(m[0].length); } else return no;
      if ((m = s.match(/^([a-z]+)\s*/i))) { const w = m[1].toLowerCase(), one = w.replace(/s$/, ''), f = clk ? MS[one] : own === one ? 1 : 0; if (!f) return no; v *= f; s = s.slice(m[0].length); } else if (s || n) return no;
      d += v; n++;
    }
    if (d === 0) return { err: 'delta(' + tx + ') evaluates to zero' }; if (!(d > 0) || !Number.isInteger(d)) return no; return { d };
  }
  ctPanelText(u) { const F = this.ceFac(u).a, inM = this.ctIn(), n = new Map(); for (let i = 0; i < this._raw.n; i++) if (inM(i) && this.ceOk(F[i])) n.set(F[i], (n.get(F[i]) || 0) + 1); return 'Panel variable: ' + u + ' (' + (new Set(n.values()).size <= 1 ? 'balanced' : 'unbalanced') + ')'; }
  // what tsset and xtset print: Stata 19's layout (checked on the check runs' logs), delta 1 unless delta() says
  // otherwise, the range in the variable's date format, and "but with gaps" when a step is missing
  ctTsText(t, u, d, fmt) {
    const raw = this._raw, dn = this.ctDateNum(t), tc = dn ? { a: dn } : this.numCore(t); this._ctTsDup = null; this._ctTsClose = false; if (!tc) return ''; const vis = tc.a, inM = this.ctIn(), idv = u ? this.ceFac(u).a : null, by = new Map();
    for (let i = 0; i < raw.n; i++) { const x = vis[i]; if (!inM(i) || !Number.isFinite(x)) continue; if (idv && !this.ceOk(idv[i])) continue; const k = idv ? String(idv[i]) : ''; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
    const all = [...by.values()].flat(), F = x => this.ctFmtTime(x, fmt), tail = (u ? '         ' : '        ') + 'Delta: ' + this.ctUnit(fmt, d); let lo = Infinity, hi = -Infinity; for (const x of all) { if (x < lo) lo = x; if (x > hi) hi = x; }
    if (!all.length) return (u ? 'Panel variable: ' + u + ' (balanced)\n ' : '') + 'Time variable: ' + t + ', . to .\n' + tail;
    let dup = false, gaps = 0, close = false; const out = [];
    for (const a of by.values()) { a.sort((x, y) => x - y); for (let i = 1; i < a.length; i++) { const s0 = a[i] - a[i - 1]; if (s0 === 0) dup = true; else if (Math.abs(s0 / d - Math.round(s0 / d)) > 1e-7) close = true; else if (s0 > d * 1.0000001) gaps++; } }
    if (u) { const sets = [...by.values()].map(a => a.join(',')), strong = sets.every(x => x === sets[0]), first = by.values().next().value.length, weak = [...by.values()].every(a => a.length === first); out.push('Panel variable: ' + u + ' (' + (strong ? 'strongly balanced' : weak ? 'weakly balanced' : 'unbalanced') + ')'); }
    out.push((u ? ' ' : '') + 'Time variable: ' + t + ', ' + F(lo) + ' to ' + F(hi) + (gaps ? (gaps === 1 ? ', but with a gap' : ', but with gaps') : ''), tail);
    // build .148: repeated times are no longer a note: tsset stops (ctTsset), as Stata does
    this._ctTsDup = dup ? { rows: all.length, keys: [...by.values()].reduce((n, a) => n + new Set(a).size, 0) } : null;
    this._ctTsClose = close && !dup;   // build .135: Stata stops here (r(451)), so tsset does too
    return out.join('\n');
  }
  // tsfill [, full]: a row for every missing period between a series' first and last (with full, between the first and last
  // of all panels), with the other variables missing
  ctTsfill(s) {
    const ci = this.cxTopComma(s), OL = this.ceOptList(ci >= 0 ? s.slice(ci + 1) : ''), bad = OL.find(o => !'full'.startsWith(o.k)); if (bad) throw new Error('option ' + bad.k + ' not allowed'); if ((ci >= 0 ? s.slice(0, ci) : s).trim().split(/\s+/).length > 1) throw new Error('invalid syntax');
    const I = this.ctIndex(), full = OL.length > 0, { t, u, d } = I.ts; if (full && !u) throw new Error('option full requires a panel variable'); if (I.rep) throw new Error(this.ctRepMsg(I));
    const raw = this._raw, P = this.obsPos(), rows = P ? P.idx.slice() : Array.from({ length: raw.n }, (_, i) => i), by = new Map(); let lo = Infinity, hi = -Infinity;
    for (const i of rows) { const x = I.ta[i]; if (!Number.isFinite(x) || (I.ua && !this.ceOk(I.ua[i]))) continue; const k = I.ua ? I.ua[i] : null; if (!by.has(k)) by.set(k, new Map()); by.get(k).set(Math.round(x / d * 1e6), i); if (x < lo) lo = x; if (x > hi) hi = x; }
    const keys = [...by.keys()].sort((a, b) => typeof a === 'number' ? a - b : String(a) < String(b) ? -1 : 1), L = [], rest = rows.filter(i => !Number.isFinite(I.ta[i]) || (I.ua && !this.ceOk(I.ua[i])));
    for (const k of keys) { const m = by.get(k), xs = [...m.values()].map(i => I.ta[i]), a = full ? lo : Math.min(...xs), b = full ? hi : Math.max(...xs); for (let x = a; x <= b + 1e-9; x += d) { const i = m.get(Math.round(x / d * 1e6)); L.push(i !== undefined ? { i } : { i: -1, x, k }); } }
    rest.forEach(i => L.push({ i })); const add = L.filter(q => q.i < 0).length; if (!add) return this.ceDone(s, '', '# no missing periods', '');
    const ti = raw.names.indexOf(t), ui = u ? raw.names.indexOf(u) : -1, ex = new Map(); if (ui >= 0) for (const i of rows) if (I.ua && this.ceOk(I.ua[i])) ex.set(I.ua[i], i);
    const cols = raw.cols.map((c, j) => { const o = Object.assign({}, c), val = q => q.i >= 0 ? c.a[q.i] : j === ti ? q.x : j === ui ? c.a[ex.get(q.k)] : c.k === 'n' ? NaN : ''; o.a = c.k === 'n' && ArrayBuffer.isView(c.a) ? Float64Array.from(L, val) : L.map(val); for (const f of ['x', 'um']) if (c[f] && c[f].length === raw.n) o[f] = ArrayBuffer.isView(c[f]) ? c[f].constructor.from(L, q => q.i >= 0 ? c[f][q.i] : 0) : L.map(q => q.i >= 0 ? c[f][q.i] : 0); return o; });
    const keep = raw.chars; this.cdReplace({ n: L.length, names: raw.names.slice(), labels: raw.labels.slice(), cols, stype: raw.stype, vfmts: raw.vfmts, fmts: raw.fmts, vlabs: raw.vlabs, sortBy: [u, t].filter(Boolean) }, 'tsfill'); raw.chars = keep;
    return this.ceDone(s, '', 'df <- tidyr::complete(' + (u ? 'dplyr::group_by(df, ' + u + ')' : 'df') + ', ' + t + ' = tidyr::full_seq(' + t + ', ' + this.cqNum(d) + '))', '');
  }
  // build .148: after "repeated time values": how many rows share each time, and the collapse that makes one row per
  // period (or per panel and period) — survey responses, one row per person, are the usual cause
  ctDupHint(t, u, fmt) {
    const D = this._ctTsDup || { rows: 0, keys: 0 }, per = ({ '%td': 'day', '%tw': 'week', '%tm': 'month', '%tq': 'quarter', '%th': 'half-year', '%ty': 'year' })[this.ctKind(fmt)] || 'period';
    const w = this.state.weightVar && this._raw.names.includes(this.state.weightVar) ? this.state.weightVar : '', n = x => Number(x).toLocaleString('en-US');
    const each = D.keys ? Math.round(D.rows / D.keys) : 0;
    // build .155: a few repeats (a country-year entered twice) are rows to look at, not survey responses to average
    const ex = D.rows - D.keys, by = (u ? u + ' ' : '') + t; if (ex > 0 && ex <= 0.2 * D.keys) return '\n  ' + (ex === 1 ? '1 row repeats a ' : n(ex) + ' rows repeat a ') + (u ? u + '–' + t + ' pair' : 'value of ' + t) + ' that is already there: ' + (u ? 'xtset' : 'tsset') + ' needs one row per ' + per + (u ? ' in each panel' : '') + '. See them:\n    duplicates list ' + by
      + '\n  then drop the wrong ones ( duplicates drop ' + by + ', force  keeps the first of each), or average them:\n    collapse (mean) y' + (w ? ' [pw=' + w + ']' : '') + ', by(' + by + ')';
    return '\n  ' + n(D.rows) + ' rows share ' + n(D.keys) + (u ? ' ' + u + '–' + t + ' pairs' : ' values of ' + t) + (each > 1 ? ' (about ' + n(each) + ' rows per ' + (u ? u + ' and ' + per : per) + ')' : '') + ': ' + (u ? 'xtset' : 'tsset') + ' needs one row per ' + per + (u ? ' in each panel' : '') + '.'
      + '\n  For survey responses, make one row per ' + per + ' first (y = the variable to follow):\n    collapse (mean) y' + (w ? ' [pw=' + w + ']' : '') + ', by(' + (u ? u + ' ' : '') + t + ')'
      + '\n  or use the Time series tab with EACH ROW IS: One person / record (survey) → collapse.';
  }
  // build .148: after "string variables not allowed": the lines that make a numeric date from the text, read the way
  // the Time series tab reads text dates (ISO dates with a clock time, yyyymmdd inside a wave name such as ns20190718,
  // 07/18/2019, 2019m7, 2019q3, years); for a panel variable, encode. When the dates repeat (one row per respondent),
  // the collapse that makes one row per period follows.
  ctStrHint(v, tvar, id) {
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
    // build .155: with a panel variable (xtset id t) the periods repeat across the panels: only a repeat within one is a problem
    const ga = id ? this.ceFac(id).a : null, by = (id ? id + ' ' : '') + nm; let rep = 0; if (r && r.codes) { const seen = new Set(); let n = 0; r.codes.forEach((c, i) => { if (!Number.isFinite(c)) return; n++; seen.add(ga ? ga[i] + '|' + c : c); }); rep = seen.size && n > seen.size ? n / seen.size : 0; }
    const ts = (id ? 'xtset ' : 'tsset ') + by + (step > 1 ? ', delta(' + step + ')' : '');
    let out = '\n  ' + v + ' holds dates as text (e.g. ' + q + '). Make a numeric date first:\n    ' + L.join('\n    ');
    if (rep > 1) { const w = this.state.weightVar && raw.names.includes(this.state.weightVar) ? this.state.weightVar : '';
      out += '\n  It has about ' + N(Math.round(rep)) + ' rows per ' + (id ? id + ' and ' : '') + (step > 1 ? 'date (' + step + ' days apart: weekly)' : per) + ' — survey responses? — so make one row per ' + (step > 1 ? 'week' : per) + (id ? ' in each ' + id + ' before xtset' : ' before tsset') + '\n  (y = the variable to follow):\n    collapse (mean) y' + (w ? ' [pw=' + w + ']' : '') + ', by(' + by + ')\n    ' + ts; }
    else out += '\n    ' + ts;
    return out;
  }

  // ---------- generate / replace: operators become their values ----------
  // returns { ex, extra } with __ts# names in place of L.x, or { error }
  // build .153: live = the values replace is writing: L.y inside  replace y = 0.5*L.y + e  reads the row before as it is by
  // then, so the series builds up from row to row, as in Stata
  ctExprOps(ex, extra, live) {
    if (!this.ctHasOps(ex)) return { ex };
    ex = this.ctChain(ex); let err = '';
    const swap = seg => seg.replace(/(^|[^\w.])((?:[LFDS]\d*)+)\.([A-Za-z_]\w*)/gi, (m0, a, op, v) => {
      if (err) return m0;
      try { const nm = this.ctRef(op + '.' + v); if (!nm) return m0; const k = '__ts' + Object.keys(extra).filter(x => /^__ts/.test(x)).length; extra[k] = live && this.cxVarFind(v) === live.name ? { f: this.ctLive(this.ctOps(op), live) } : this._ctV[nm]; (this._tsR || (this._tsR = {}))[k] = this.ctRx(this.ctOps(op), this.cxVarFind(v)); return a + k; }
      catch (er) { err = String(er.message || er); return m0; }
    });
    const out = String(ex).split(/("[^"]*")/).map((seg, i) => i % 2 ? seg : swap(seg)).join('');   // build .149: text in quotes is left alone
    return err ? { error: err } : { ex: out };
  }

  ctLive(o, live) {
    const I = this.ctIndex(), at = (r, k) => { const x = I.ta[r]; if (!Number.isFinite(x)) return -1; const j = I.map.get(I.K(I.ua ? I.ua[r] : null, x - k * I.ts.d)); return j === undefined ? -1 : j; };
    const ev = (r, D, S) => r < 0 ? NaN : D ? ev(r, D - 1, S) - ev(at(r, 1), D - 1, S) : S.length ? ev(r, 0, S.slice(1)) - ev(at(r, S[0]), 0, S.slice(1)) : live.a[r];
    return r => { const j = o.L === o.F ? r : at(r, o.L - o.F); return ev(j, o.D, o.S); };
  }
  // build .153: tsset and xtset sort the data by panel and time, as in Stata; a later sort on something else stops the
  // operators with "not sorted" (r(5))
  ctSorted() { const ts = this.ctSet(); if (!ts || !this.exOrder || !this.exOrder()) return true; const b = this._raw.sortBy || []; return [ts.u, ts.t].filter(Boolean).every((v, i) => b[i] === v); }

  // ---------- operators in the varlist of list, summarize, correlate, pwcorr and mean (build .154) ----------
  // the names of a varlist that has operators (L.y, D.(x z), L(1/3).gnp and plain names), or null when it has none
  ctVars(body) {
    if (!this.ctHasOps(' ' + body)) return null; const vars = [], bad = [];
    for (const t of this.ctExpand(' ' + body).split(/\s+/).filter(Boolean)) { const r = /^(?:[LFDS]\d*)+\./i.test(t) ? this.ctRef(t) : null; if (r) vars.push(r); else { const L = this.cxVarlist(t); vars.push(...L.vars); bad.push(...L.bad); } }
    return { vars: [...new Set(vars)], bad };
  }
  // the rows of a table (a variable to a row, its name in the first column) with the operators shown as Stata does: the
  // variable on a line of its own, then --. L1. D1.; and over the columns of a correlation the operator above the name
  ctTable(tbl, vars) {
    if (!tbl || !vars.some(v => this.ctSplit(v))) return tbl; const R = (x, n) => String(x).padStart(n), of = v => { const q = this.ctSplit(v); return q ? { v: q.v, l: q.level, op: q.op + '.' } : { v, l: '--.', op: '' }; }, out = []; let k = 0;
    for (const line of String(tbl).split('\n')) {
      const hd = ' '.repeat(13) + '|' + vars.map(v => R(this.abbr(v, 8), 9)).join('');
      if (line.replace(/\s+$/, '') === hd) { out.push(vars.reduce((t, v, j) => of(v).op ? t.padEnd(24 + 9 * j - of(v).op.length) + of(v).op : t, ' '.repeat(13) + '|'), ' '.repeat(13) + '|' + vars.map(v => R(this.abbr(of(v).v, 8), 9)).join('')); continue; }
      const lab = k < vars.length ? R(this.abbr(vars[k], 12), 12) + ' |' : null; if (lab === null || !line.startsWith(lab)) { out.push(line); continue; }
      const q = of(vars[k]), same = j => j >= 0 && j < vars.length && of(vars[j]).v === q.v; if (!q.op && !(same(k + 1) && of(vars[k + 1]).op) && !(same(k - 1) && of(vars[k - 1]).op)) { out.push(line); k++; continue; }
      if (!same(k - 1)) out.push(R(this.abbr(q.v, 12), 12) + ' |'); out.push(R(q.l, 12) + ' |' + line.slice(lab.length)); k++;
    }
    return out.join('\n');
  }
  // ---------- the commands ----------
  ctRun(s, w0) {
    if (this.cvRun) { const r = this.cvRun(s, w0); if (r !== false) return r; }   // build .153: survival-time data (src/console-st.js)
    if (/^(tsset|xtset)$/.test(w0)) return this.ctTsset(s); if (/^[it]is$/.test(w0)) return this.ctIis(s, w0);
    if (w0 === 'tsfill') { try { return this.ctTsfill(s); } catch (er) { return this.ceFail(String(er && er.message || er)); } }
    // build .135: format varlist %tq (and the other date formats) is kept, so tsset reads the dates as Stata does
    // build .153: and number formats (%9.2f, %12.0gc), before or after the names; list, describe, ci and summarize, format use them
    if (/^(format|forma|form|for|fo)$/.test(w0)) { const F = '(%-?(?:(?:t[cCdwmqhyg]|d)\\S*|0?\\d+\\.\\d+[fge]c?|\\d+s))', a = s.match(new RegExp('^\\w+\\s+(.+?)\\s+' + F + '\\s*$')), b = s.match(new RegExp('^\\w+\\s+' + F + '\\s+(.+?)\\s*$')), m = a || (b && [b[0], b[2], b[1]]); if (!m) return false;
      const L = this.cxVarlist(m[1]), vs = L.vars; if (L.bad.length || !vs.length) return false;
      const raw = this._raw; raw.vfmts = raw.vfmts || {}; for (const v of vs) raw.vfmts[v] = m[2]; this.clearMemo && this.clearMemo();
      return this.ceDone(s, '', '# a Stata display format (no R equivalent)', ''); }
    const sub = w0 === 'estat' ? ((s.match(/^estat\s+(\w+)/i) || [])[1] || '').toLowerCase() : '';
    const run = f => { try { return f(); } catch (er) { return this.ceFail(String(er && er.message || er)); } };
    if (w0 === 'estat' && /^(dwatson|dwat|dwa|dw)$/.test(sub)) return run(() => this.ctDwatson(s));
    if (w0 === 'estat' && /^(durbinalt|durbina|durbin|bgodfrey|bgodfre|bgodfr|bgodf|bgod|bgo|archlm|archl)$/.test(sub)) return run(() => this.ctSerial(s, sub[0]));
    if (w0 === 'newey') return run(() => this.ctNewey(s));
    if (/^(prais|prai)$/.test(w0)) return run(() => this.ctPrais(s));
    if (/^(arima|arim)$/.test(w0)) return run(() => this.ctArima(s));
    if (/^(dfuller|dfulle|dfull|dful|dfu)$/.test(w0)) return run(() => this.ctDfuller(s));
    if (/^(corrgram|corrgra|corrgr|corrg|corr)$/.test(w0) && w0 !== 'corr') return run(() => this.ctCorrgram(s));
    if (w0 === 'var') return run(() => this.ctVar(s));
    return false;
  }
  // the rows of a single series in time order (if / in, the sample of every array given); of panel data, the rows of one panel
  // (build .155: dfuller y if id == 1 was refused; Stata refuses only a sample with several panels)
  ctSeries(sp, arrs, cmd) {
    const I = this.ctIndex();
    if (I.rep) throw new Error(this.ctRepMsg(I));
    const mk = this.ceIfMask(sp.ifs, null); if (sp.inm) for (let i = 0; i < mk.length; i++) mk[i] &= sp.inm.mk[i];
    const rows = []; for (let i = 0; i < I.N; i++) if (mk[i] && Number.isFinite(I.ta[i]) && arrs.every(a => Number.isFinite(a[i]))) rows.push(i);
    if (I.ua && rows.some(i => I.ua[i] !== I.ua[rows[0]])) throw new Error('sample may not include multiple panels\n(' + cmd + ' takes one series: choose a panel with  if ' + I.ts.u + ' == ' + (this.ceFac(I.ts.u).num ? this.cqNum(I.ua[rows[0]]) : JSON.stringify(I.ua[rows[0]])) + ')');
    rows.sort((a, b) => I.ta[a] - I.ta[b]); if (!rows.length) throw new Error('no observations');
    let nGap = 0; for (let k = 1; k < rows.length; k++) if (I.ta[rows[k]] - I.ta[rows[k - 1]] > I.ts.d * 1.0000001) nGap++; const at = rows.map(i => Math.round((I.ta[i] - I.ta[rows[0]]) / I.ts.d));   // at: the period of each row, counted from the first
    return { rows, gaps: nGap > 0, nGap, at, t0: I.ta[rows[0]], t1: I.ta[rows[rows.length - 1]], fmt: I.ts.fmt, I };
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
    const R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), E = this._E, lvl = o.level || 95, df = o.df || 0, crit = E.critInv(1 - lvl / 100, df), zc = df ? 't' : 'z', W = o.eqs.some(q => q.items.some(it => it.rows && String(it.lab).length > 12)) ? 13 : 12;   // build .154: 13 columns for a long name with operators, as Stata
    const BL = ' '.repeat(W + 1) + '|', sep = '-'.repeat(W + 1) + '+' + '-'.repeat(64), out = ['-'.repeat(W + 66)];
    const row = (lab, r) => { if (r.omit) return lab + ' |' + R('0', 11) + '  (omitted)'; const t = r.b / r.se, p = df ? E.pT(t, df) : E.pZ(t) / (r.half ? 2 : 1), lo = r.b - crit * r.se;
      if (r.bonly) return lab + ' |' + R(G(r.b), 11);
      return lab + ' |' + R(G(r.b), 11) + R(G(r.se), 11) + R(this.ctZ(t), 9) + R(Number.isFinite(p) ? p.toFixed(3) : '.', 8) + R(G(r.half ? Math.max(0, lo) : lo), 13) + R(G(r.b + crit * r.se), 12); };
    if (o.vcetype) { const c = 13 + 1 + 11 + 11 - Math.floor(o.vcetype.length / 2) - 5; out.push(BL + ' '.repeat(Math.max(1, c - 13)) + o.vcetype); }
    let dv = o.depvar || ''; { const q = dv.length > W ? this.ctSplit(dv) : null; if (q) { out.push((q.op + '.').padEnd(W + 1) + '|'); dv = q.v; } }
    out.push(R(this.abbr(dv, W), W) + ' | Coefficient  ' + (o.vcetype ? 'std. err.' : 'Std. err.') + '      ' + zc + '    P>|' + zc + '|' + ('[' + lvl + '% conf. interval]').padStart(25), sep);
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
  // t or z as Stata's %8.2f: one too wide for the column becomes 1.3e+15 (build .154)
  ctZ(t) { if (!Number.isFinite(t)) return '.'; const x = t.toFixed(2); return x.length > 8 ? t.toExponential(1).replace(/e([+-])(\d)$/, 'e$10$2') : x; }
  ctHead(l, k, v) { return String(l).padEnd(48) + String(k).padEnd(18) + '=' + String(v).padStart(11); }
  ctSampleLine(S) { return 'Sample: ' + this.ctFmtTime(S.t0, S.fmt) + ' thru ' + this.ctFmtTime(S.t1, S.fmt) + (S.gaps ? ', but with gaps' : ''); }
  ctF4(v) { return Number.isFinite(v) ? v.toFixed(4) : '.'; }
  // Wald test that the coefficients js are zero
  ctWald(b, V, js) { if (!js.length) return { W: 0, q: 0 }; const Q = js.map(a => js.map(c => V[a][c])), iv = this.ceInvP(Q, 1e-12); let W = 0; js.forEach((a, x) => js.forEach((c, y) => { W += b[a] * iv.inv[x][y] * b[c]; })); return { W, q: iv.rank }; }

  // the tests of one series take a model fitted on one panel (regress y x if id == 1), as in Stata (build .155)
  ctOnePanel(I, sm) { if (!I.ua) return; let k; for (let i = 0; i < I.N; i++) if (sm[i]) { if (k === undefined) k = I.ua[i]; else if (I.ua[i] !== k) throw new Error('sample may not include multiple panels'); } }

  // ---------- estat dwatson ----------
  ctDwatson(s) {
    const e = this.ceE(m => { throw new Error(m); });
    if (e && /^(newey|prais)$/.test(e.cmd)) throw new Error('estat dwatson not valid');   // build .154: r(321), as in Stata
    if (!e || !/^regress$/.test(e.cmd || 'regress') || e.minimal) throw new Error('estat dwatson is only allowed after regress');
    const I = this.ctIndex(); this.ctOnePanel(I, e.sample);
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

  // build .154: estat durbinalt, estat bgodfrey and estat archlm ([R] regress postestimation time series): the residuals on
  // the regressors and their own lags (missing first lags set to 0 unless nomiss0), a test for each order of lags()
  // its R code: lmtest and FinTS where they give Stata's test, else the regression of the residuals written out
  crSerial(w, lags, o) {
    const one = lags.length === 1, K = one ? String(lags[0]) : 'k', all = t => one ? t : 'for (k in c(' + lags.join(', ') + ')) print(' + t + ')';
    if (w === 'a') return all('FinTS::ArchTest(resid(m), lags = ' + K + ')'); if (w === 'b' && !o.small) return all('lmtest::bgtest(m, order = ' + K + (o.nomiss ? ', fill = NA' : '') + ')'); const F = o.small || o.rob;
    return 'e <- unname(resid(m)); X <- model.matrix(m)\nfor (k in c(' + lags.join(', ') + ')) { L <- sapply(1:k, function(j) c(rep(' + (o.nomiss ? 'NA' : '0') + ', j), head(e, -j))); a <- lm(e ~ 0 + L + X); ' + (w === 'b' ? 'W <- nobs(a) * (1 - deviance(a) / sum(model.response(model.frame(a))^2))' : 'V <- ' + (o.rob ? 'sandwich::vcovHC(a, type = "HC1")' : 'vcov(a)') + '; W <- drop(coef(a)[1:k] %*% solve(V[1:k, 1:k], coef(a)[1:k]))') + '\n  print(c(lags = k, ' + (F ? 'F = W / k, p = pf(W / k, k, df.residual(a), lower.tail = FALSE)' : 'chi2 = W, p = pchisq(W, k, lower.tail = FALSE)') + ')) }   # the residuals on their own lags and the regressors';
  }
  ctSerial(s, w) {
    const e = this.ceE(m => { throw new Error(m); }), name = { d: 'durbinalt', b: 'bgodfrey', a: 'archlm' }[w], ci = this.cxTopComma(s), OL = this.ceOptList(ci >= 0 ? s.slice(ci + 1) : ''), has = (f, n) => this.ceOptGet(OL, f, n) !== undefined;
    const ok = [['lags', 3], ...(w === 'a' ? [['force', 5]] : [['nomiss0', 6], ['small', 2]]), ...(w === 'd' ? [['robust', 1], ['force', 5]] : [])], bad = OL.find(o => !ok.some(([f, n]) => f.startsWith(o.k) && o.k.length >= n)); if (bad) throw new Error('option ' + bad.k + (bad.v === true ? '' : '()') + ' not allowed');
    const force = has('force', 5), rob = has('robust', 1), small = has('small', 2), nomiss = has('nomiss0', 6);
    if (!e || e.minimal || !(e.cmd === 'regress' || !e.cmd || (w === 'd' && e.cmd === 'newey' && force)) || (e.G && e.G.length)) throw new Error('estat ' + name + ' not valid'); if (rob && small) throw new Error('options robust and small may not be combined');
    if (e.vce && !/^(ols|newey)$/.test(e.vce) && !(force && w !== 'b')) throw new Error('estat ' + name + ' not valid after regress, vce(robust)' + (w === 'b' ? '' : '; specify force to override')); if (e.wtype) throw new Error('estat ' + name + ' is not allowed after a weighted regression');
    const I = this.ctIndex(); this.ctOnePanel(I, e.sample); if (I.rep) throw new Error(this.ctRepMsg(I));
    const N = this._raw.n, r = new Float64Array(N); r.fill(NaN); const y = this.ceNumA(e.depvar), rows = []; for (let i = 0; i < N; i++) if (e.sample[i]) { r[i] = y[i] - this.ceXb(e, i); rows.push(i); } if (w === 'a') for (const i of rows) r[i] *= r[i];
    rows.sort((a, b) => I.ta[a] - I.ta[b]); const nGap = rows.filter((i, k) => k && I.ta[i] - I.ta[rows[k - 1]] > I.ts.d * 1.0000001).length; if (nGap && w !== 'a') throw new Error('there may not be gaps in the sample');
    const lagT = this.ceOptGet(OL, 'lags', 3), lags = lagT === undefined ? [1] : this.ceNumlist(String(lagT)); if (!lags.length || lags.some(q => !(q >= 1 && Number.isInteger(q)))) throw new Error('lags() invalid');
    const js = e.cols.map((c, j) => j).filter(j => !e.cols[j].omit && e.cols[j].parts), k = js.length, res = [], R = (v, n) => String(v).padStart(n);
    for (const p of lags) {
      const L = Array.from({ length: p }, (_, q) => this.ctShift(r, q + 1)), use = rows.filter(i => (w !== 'a' && !nomiss) || L.every(a => Number.isFinite(a[i])));
      const X = use.map(i => Float64Array.from([...L.map(a => Number.isFinite(a[i]) ? a[i] : 0), ...(w === 'a' ? [1] : js.map(j => this.ceColVal(e.cols[j], i)))])), yy = Float64Array.from(use, i => r[i]); if (X.length <= X[0].length) throw new Error('insufficient observations');
      const f = this.ctOls(yy, X), n = X.length, kk = X[0].length, dfr = n - kk, s2 = f.rss / dfr; let c;
      if (w === 'd') { let V = f.inv.map(q => Float64Array.from(q, v => v * s2)); if (rob) { const M = this.ceMeat(X.map((x, i) => x.map(v => v * f.e[i])), null).M; V = this.ceSand(f.inv.map(q => Float64Array.from(q)), M, n / dfr); } c = this.ctWald(f.b, V, L.map((_, q) => q)).W; }
      else c = n * (1 - f.rss / (w === 'a' ? f.tss : yy.reduce((t, v) => t + v * v, 0)));
      const F = small || rob; res.push({ p, st: F ? c / p : c, df2: dfr, pv: F ? this._E.pF(c / p, p, dfr) : this._E.pChi2(c, p), F });
    }
    const F0 = res[0].F, bar = '-'.repeat(75), ttl = { d: 'Durbin\'s alternative test for autocorrelation', b: 'Breusch–Godfrey LM test for autocorrelation', a: 'LM test for autoregressive conditional heteroskedasticity (ARCH)' }[w];
    const out = ['', ttl, bar, F0 ? '    lags(p)  |          F                  df                 Prob > F' : '    lags(p)  |          chi2               df                 Prob > chi2', '-'.repeat(13) + '+' + '-'.repeat(61), ...res.map(q => R(q.p, 8) + '     |' + R(q.st.toFixed(3), 15) + (F0 ? '         (' + R(q.p, 3) + ',' + R(q.df2, 6) + ' )' + R(q.pv.toFixed(4), 19) : R(q.p, 16) + R(q.pv.toFixed(4), 25))), bar, w === 'a' ? '         H0: no ARCH effects      vs.  H1: ARCH(p) disturbance' : ' '.repeat(24) + 'H0: no serial correlation'];
    this._cpR = { N: rows.length, k, N_gaps: nGap }; return this.ceDone(s, out.join('\n'), this.crSerial(w, lags, { small, rob, nomiss }), ttl);
  }

  // ---------- newey ----------
  ctNewey(s) {
    const sp = this.ceSpecOf(s); this._ceSp = sp;
    this.ceCheckOpts(sp, 'newey', [/^lag/, 'force', /^nocon/, 'level', 'l']);
    if (sp.wv && sp.wt && sp.wt !== 'aw') throw new Error(({ fw: 'fweight', pw: 'pweight', iw: 'iweight' })[sp.wt] + 's not allowed');
    const lagO = this.ceOptGet(sp.OL, 'lag', 3); if (lagO === undefined || lagO === true) throw new Error('option lag() required');
    const m = Number(lagO); if (!(m >= 0 && m === Math.round(m))) throw new Error('lag() must be a nonnegative integer');
    const I = this.ctIndex(); if (I.rep) throw new Error(this.ctRepMsg(I));
    const nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, force = sp.OL.some(o => o.k === 'force'), lvl = this.ceLevelOf(sp);
    const D = this.ceDesign(Object.assign({}, sp, { wt: sp.wv ? 'aw' : '' }), { cons: !nocons }), n = D.y.length, k = D.est.length;
    // aweights, scaled to add up to the number of observations
    const w = D.w ? (() => { const t = D.w.reduce((a, v) => a + v, 0) / n; return D.w.map(v => v / t); })() : null, rw = i => w ? Math.sqrt(w[i]) : 1, f = this.ctOls(w ? D.y.map((v, i) => v * rw(i)) : D.y, w ? D.X.map((x, i) => x.map(v => v * rw(i))) : D.X), e = w ? f.e.map((v, i) => v * rw(i)) : f.e;
    // the pairs l steps apart are looked up by time: a gap leaves none (also with force; checked on Stata 19's run, build .154)
    const pos = new Map(); D.rows.forEach((i, q) => pos.set(i, q));
    let gaps = false; { const byU = new Map(); D.rows.forEach(i => { const u = I.ua ? String(I.ua[i]) : ''; if (!byU.has(u)) byU.set(u, []); byU.get(u).push(I.ta[i]); }); gaps = byU.size > 1; for (const a of byU.values()) { a.sort((x, y) => x - y); for (let q = 1; q < a.length; q++) if (a[q] - a[q - 1] > I.ts.d * 1.0000001) gaps = true; } }
    if (gaps && !force && m > 0) throw new Error(I.ts.t + ' is not regularly spaced\n  (add  force  to run it: the sums then use the pairs of periods that are both observed)');
    const prev = (q, l) => { const i = D.rows[q], j = I.map.get(I.K(I.ua ? I.ua[i] : null, I.ta[i] - l * I.ts.d)); return j !== undefined && pos.has(j) ? pos.get(j) : -1; };
    const Sm = Array.from({ length: k }, () => new Float64Array(k));
    for (let q = 0; q < n; q++) { const x = D.X[q], w = e[q] * e[q]; for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) Sm[a][c] += w * x[a] * x[c]; }
    for (let l = 1; l <= m; l++) { const wl = 1 - l / (m + 1);
      for (let q = 0; q < n; q++) { const p = prev(q, l); if (p < 0) continue; const x = D.X[q], z = D.X[p], w = wl * e[q] * e[p];
        for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) Sm[a][c] += w * (x[a] * z[c] + z[a] * x[c]); } }
    const V = this.ceSand(f.inv.map(r => Float64Array.from(r)), Sm, n / (n - k));
    const M = this.ceMakeE(D, f.b, V);
    const ev = { cmd: 'newey', title: 'Regression with Newey–West standard errors', depvar: D.dep, ...M, N: n, df_r: n - k, rank: k, family: 'gaussian', link: 'identity', sample: D.sample, w: null, wtype: '', vce: 'newey', vcetype: 'Newey–West', level: lvl, notes: D.notes, lag: m };
    const js = ev.cols.map((c, j) => j).filter(j => ev.cols[j].parts && ev.cols[j].parts.length && !ev.cols[j].omit), wa = this.ctWald(ev.b, ev.V, js), q = wa.q, F = q ? wa.W / q : NaN;
    ev.F = F; ev.df_m = q; if (w) { ev.wtype = 'aweight'; ev.w = D.wfull; }
    ev.head = [...(w ? ['(sum of wgt is ' + this.fmtN(n) + ')', ''] : []), this.ctHead('Regression with Newey–West standard errors', 'Number of obs', this.fmtN(n)), this.ctHead('Maximum lag = ' + m, 'F(' + String(q).padStart(3) + ',' + String(n - k).padStart(10) + ')', Number.isFinite(F) ? F.toFixed(2) : '.'), this.ctHead('', 'Prob > F', this.ctF4(this._E.pF(F, q, n - k))), ''];
    // build .158: sandwich's NeweyWest takes the rows as they stand, one step apart; with gaps, panels or rows out of order the pairs are looked up by time
    const own = gaps || D.rows.some((i, q) => q && I.ta[i] < I.ta[D.rows[q - 1]]), tq = this.cdRq(I.ts.t), uq = I.ua ? this.cdRq(I.ts.u) : '', id = l => (uq ? 'paste(d$' + uq + ', ' : '') + 'd$' + tq + (l ? ' - l' + (I.ts.d === 1 ? '' : ' * ' + this.crNum(I.ts.d)) : '') + (uq ? ')' : '');
    const mr = 'm <- lm(' + this.cdRq(D.dep) + ' ~ ' + (nocons ? '0 + ' : '') + this.ceRhs(D) + ', data = df' + (w ? ', weights = ' + this.cdRq(sp.wv) : '') + ')';
    if (own) return this.ceFinish(s, ev, mr + '\nd <- expand.model.frame(m, ~ ' + (uq ? uq + ' + ' : '') + tq + ', na.expand = TRUE); u <- resid(m) * ' + (w ? 'm$weights * ' : '') + 'model.matrix(m); S <- crossprod(u)\nfor (l in seq_len(' + m + ')) { i <- match(' + id(1) + ', ' + id(0) + '); k <- !is.na(i); G <- crossprod(u[k, , drop = FALSE], u[i[k], , drop = FALSE]); S <- S + (1 - l / ' + (m + 1) + ') * (G + t(G)) }   # the pairs of rows l periods apart; a gap has none\nB <- summary(m)$cov.unscaled; V <- nrow(u) / (nrow(u) - ncol(u)) * B %*% S %*% B\nlmtest::coeftest(m, vcov. = V)');
    return this.ceFinish(s, ev, mr + '\nlmtest::coeftest(m, vcov. = sandwich::NeweyWest(m, lag = ' + m + ', prewhite = FALSE, adjust = TRUE))');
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
    // build .154: a gap starts the series again (its first row is rescaled, or dropped with corc), as in Stata
    const start = ord.map((q, z) => !z || I.ta[D.rows[q]] - I.ta[D.rows[ord[z - 1]]] > I.ts.d * 1.0000001), nGap = start.filter(Boolean).length - 1;
    const y = ord.map(q => D.y[q]), X = ord.map(q => D.X[q]), n = y.length, k = X[0].length;
    const ols = this.ctOls(y, X), dw = (r, st) => { let a = 0, c = 0; for (let t = 0; t < r.length; t++) { c += r[t] * r[t]; if (t && !st[t]) a += (r[t] - r[t - 1]) ** 2; } return a / c; };
    const rhoOf = b => { const r = y.map((v, t) => v - X[t].reduce((a, x, j) => a + x * b[j], 0)); let a = 0, c = 0; for (let t = 1; t < n; t++) { if (start[t]) continue; a += r[t] * r[t - 1]; c += r[t - 1] * r[t - 1]; } return a / c; };
    const trans = rho => { const yy = [], XX = []; for (let t = 0; t < n; t++) { if (start[t]) { if (corc) continue; const g = Math.sqrt(1 - rho * rho); yy.push(g * y[t]); XX.push(Float64Array.from(X[t], v => g * v)); continue; } yy.push(y[t] - rho * y[t - 1]); XX.push(Float64Array.from(X[t], (v, j) => v - rho * X[t - 1][j])); } return { yy, XX }; };
    const log = ['Iteration 0:  rho = 0.0000']; let rho = rhoOf(ols.b), it = 1, fit; log.push('Iteration 1:  rho = ' + rho.toFixed(4));
    if (!two) { for (; it < maxit; it++) { const T = trans(rho); fit = this.ctOls(T.yy, T.XX); const r2 = rhoOf(fit.b); log.push('Iteration ' + (it + 1) + ':  rho = ' + r2.toFixed(4)); const done = Math.abs(r2 - rho) < tol; rho = r2; if (done) break; } }
    const T = trans(rho); fit = this.ctOls(T.yy, T.XX); const nE = T.yy.length, dfR = nE - k, s2 = fit.rss / dfR;
    const V = fit.inv.map(r => Float64Array.from(r, v => v * s2));
    const back = new Array(n); ord.forEach((q, t) => { back[q] = t; });
    const M = this.ceMakeE(D, fit.b, V), c = nocons ? 0 : 1, dfM = k - c, tss = nocons ? T.yy.reduce((a, v) => a + v * v, 0) : fit.tss, mss = tss - fit.rss, F = (mss / dfM) / s2, R2 = mss / tss, aR2 = 1 - (1 - R2) * (nE - c) / dfR;   // build .154: without a constant, sums of squares about 0
    const rT = T.yy.map((v, t) => v - T.XX[t].reduce((a, x, j) => a + x * fit.b[j], 0));
    const how = two ? 'twostep' : 'iterated', ttl = (corc ? 'Cochrane–Orcutt' : 'Prais–Winsten') + ' AR(1) regression with ' + how + ' estimates';
    const ev = { cmd: 'prais', title: ttl, depvar: D.dep, ...M, N: nE, df_r: dfR, rank: k, family: 'gaussian', link: 'identity', sample: D.sample, w: null, wtype: '', vce: 'ols', vcetype: '', level: lvl, notes: D.notes, rho, dw0: dw(ols.e, start), dw: dw(rT, corc ? [true, ...ord.map((q, z) => z).filter(z => z && !start[z]).slice(1).map(z => start[z - 1])] : start), rmse: Math.sqrt(s2), r2: R2 };
    if (corc) { ev.sample = Uint8Array.from(D.sample); ord.forEach((q, z) => { if (start[z]) ev.sample[D.rows[q]] = 0; }); }
    const R = (x, w2) => String(x).padStart(w2), ss = v => { if (Math.abs(v) >= 999999999.5) return this.ssE(v); for (let kk = 9; kk >= 1; kk--) { const t = String(Number(v.toPrecision(kk))).replace(/^(-?)0\./, '$1.'); if (!t.includes('e') && t.length <= 10) return t; } return this.stataG(v); };
    const H = (l, kk, v) => l + '   ' + kk.padEnd(16) + '=' + R(v, 10), top = '-------------+----------------------------------';
    ev.head = [...(nGap ? ['', 'Number of gaps in sample = ' + nGap, 'note: computations for rho restarted at each gap.', ''] : []), ...(nolog ? [] : [...log, '']), ttl, '',
      H('      Source |       SS           df       MS   ', 'Number of obs', this.fmtN(nE)), H(top, 'F(' + dfM + ', ' + dfR + ')', Number.isFinite(F) ? F.toFixed(2) : '.'),
      H('       Model |' + R(ss(mss), 12) + R(dfM, 10) + R(ss(mss / dfM), 12), 'Prob > F', this.ctF4(this._E.pF(F, dfM, dfR))), H('    Residual |' + R(ss(fit.rss), 12) + R(dfR, 10) + R(ss(s2), 12), 'R-squared', this.ctF4(R2)),
      H(top, 'Adj R-squared', this.ctF4(aR2)), H('       Total |' + R(ss(tss), 12) + R(nE - c, 10) + R(ss(tss / (nE - c)), 12), 'Root MSE', this.ceRmse(Math.sqrt(s2))), ''];
    ev.after = ['-------------+----------------------------------------------------------------', R('rho', 12) + ' |' + R(this.stataG(rho), 11)];
    ev.foot = ['Durbin–Watson statistic (original)    = ' + ev.dw0.toFixed(6), 'Durbin–Watson statistic (transformed) = ' + ev.dw.toFixed(6)];
    return this.ceFinish(s, ev, this.crPrais(D, sp, { corc, two, nocons, nolog, lvl, maxit, tol, dfR, dfM, n: nE }));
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
    let pos = null; if (trend) { const tv = S.I.ta, ord = [...Array(this._raw.n).keys()].filter(i => Number.isFinite(tv[i])).sort((a2, b2) => tv[a2] - tv[b2]); pos = new Map(ord.map((i, j) => [i, j])); }   // build .135: Stata's _trend counts from 0 at the first time (from its Stata 19 run: _cons matches only so)
    const X = rows.map(i => { const r = cols.map(a => a[i]); if (trend) r.push(pos.get(i)); if (!nocons) r.push(1); return Float64Array.from(r); });
    if (trend) names.push('_trend'); if (!nocons) names.push('_cons');
    const y = Float64Array.from(rows, i => yv[i]), f = this.ctOls(y, X), k = X[0].length, dfR = n - k, s2 = f.rss / dfR, se = f.inv.map((r, j) => Math.sqrt(r[j] * s2)), Zt = f.b[0] / se[0];
    const kind = nocons ? 'n' : trend ? 'ct' : 'c';
    let cv, p, pLine;
    if (drift) { cv = [0.01, 0.05, 0.10].map(a => -this._E.critInv(2 * a, dfR)); p = this._E.pT(Zt, dfR) / 2; if (Zt > 0) p = 1 - p; pLine = 'p-value for Z(t) = ' + p.toFixed(4); }
    else { cv = this.ctFullerCV(n, kind); p = this.ctMacKinnon(Zt, kind); pLine = nocons ? '' : 'MacKinnon approximate p-value for Z(t) = ' + p.toFixed(4) + '.'; }
    const R = (x, w) => String(x).padStart(w), nw = Math.max(String(n).length, String(L).length);
    const H0 = nocons ? 'H0: Random walk without drift, a = 0, d = 0' : trend ? 'H0: Random walk with or without drift' : drift ? 'H0: Random walk with drift, d = 0' : 'H0: Random walk without drift, d = 0';
    // from the Stata 19 runs: the header ends with the table (column 62); with lags, the title on its own line; names of at
    // most 16 characters
    const c0 = 62 - 17 - nw, vn = 'Variable: ' + this.abbr(vlab, 16), out = L ? ['Augmented Dickey–Fuller test for unit root', '', vn.padEnd(c0) + 'Number of obs  = ' + R(n, nw), ' '.repeat(c0) + 'Number of lags = ' + R(L, nw), '', H0, '']
      : ['Dickey–Fuller test for unit root'.padEnd(c0) + 'Number of obs  = ' + R(n, nw), vn.padEnd(c0) + 'Number of lags = ' + R(L, nw), '', H0, ''];
    out.push(drift ? ' '.repeat(38) + 't-distribution' : ' '.repeat(39) + 'Dickey–Fuller', '                   Test      -------- critical value ---------', '              statistic           1%           5%          10%',
      '--------------------------------------------------------------', ' Z(t)' + R(Zt.toFixed(3), 18) + cv.map(c => R(c.toFixed(3), 13)).join(''), '--------------------------------------------------------------'); if (pLine) out.push(pLine);
    if (reg) { const tb = this.ctEqTable({ depvar: Dn, df: dfR, level: 95, eqs: [{ name: '', items: this.ctItems(names.map((nm, j) => nm), f.b, se) }] }); out.push('', 'Regression table', ...tb); }
    this._ctDf = { Zt, p, cv, n, lags: L };
    return this.ceDone(s, out.join('\n'), this.crDf(sp, Dn, names, { nocons, trend, drift, reg, Zt, cv, kind }), 'Z(t) = ' + Zt.toFixed(3) + ', p = ' + p.toFixed(4));
  }

  // ---------- corrgram ----------
  // build .146: autocorrelations R(v)/R(0) (the full-sample mean), partial autocorrelations (the coefficient on lag v in the
  // OLS regression of x on its v lags and a constant, Stata's default; with yw the Yule–Walker / Durbin–Levinson
  // recursion) and the Ljung–Box Q, for corrgram, ac and pac ([TS] corrgram, Methods and formulas)
  // build .154: x holds NaN for a period that is not observed: only pairs (and, for the partial ones, runs) of observed periods count
  ctAcf(x, K, yw) {
    const N = x.length, has = Array.from(x, v => Number.isFinite(v)), n = has.filter(Boolean).length; let mx = 0; x.forEach((v, t) => { if (has[t]) mx += v / n; });
    let c0 = 0; x.forEach((v, t) => { if (has[t]) c0 += (v - mx) ** 2; });
    const ac = [], pac = [], Q = []; let q = 0;
    for (let k = 1; k <= K; k++) {
      let ck = 0; for (let t = k; t < N; t++) if (has[t] && has[t - k]) ck += (x[t] - mx) * (x[t - k] - mx); ac.push(ck / c0); q += ac[k - 1] ** 2 / (n - k); Q.push(n * (n + 2) * q);
      if (yw) continue;
      const yy = [], XX = []; for (let t = k; t < N; t++) { let ok = has[t]; for (let j = 1; j <= k && ok; j++) ok = has[t - j]; if (!ok) continue; yy.push(x[t]); const r = [1]; for (let j = 1; j <= k; j++) r.push(x[t - j]); XX.push(Float64Array.from(r)); }
      if (yy.length > k + 1) { try { pac.push(this.ctOls(yy, XX).b[k]); } catch (er) { pac.push(NaN); } } else pac.push(NaN);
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
    const n = S.rows.length, x = new Float64Array(S.at[n - 1] + 1).fill(NaN); S.rows.forEach((i, k) => { x[S.at[k]] = a[i]; });
    let K = this.ceOptGet(sp.OL, 'lags', 3); K = K === undefined ? Math.min(Math.floor(n / 2) - 2, 40) : Number(K);
    if (!(K >= 1)) throw new Error('lags() must be at least 1'); if (K > n - 1) K = n - 1;
    const { ac, pac, Q } = this.ctAcf(x, K, sp.OL.some(o => /^yw/.test(o.k)));
    const bar = r => { const f = new Array(17).fill(' '); f[8] = '|'; if (Number.isFinite(r)) { const m = Math.min(8, Math.trunc(Math.abs(r) * 8)); for (let j = 1; j <= m; j++) f[8 + (r < 0 ? -j : j)] = '-'; } return f.join(''); };
    const R = (x2, w) => String(x2).padStart(w), noplot = sp.OL.some(o => /^noplot/.test(o.k));
    const out = noplot ? ['', ' LAG       AC       PAC      Q     Prob>Q', '-----------------------------------------'] : ['', ' '.repeat(42) + '-1       0       1 -1       0       1', ' LAG       AC       PAC      Q     Prob>Q  [Autocorrelation]  [Partial autocor]', '-'.repeat(79)];
    for (let k = 1; k <= K; k++) { const p = this._E.pChi2(Q[k - 1], k), line = String(k).padEnd(6) + R(ac[k - 1].toFixed(4), 9) + R(Number.isFinite(pac[k - 1]) ? pac[k - 1].toFixed(4) : '.', 9) + R(this.ctQ(Q[k - 1]), 9) + R(p.toFixed(4), 8);
      out.push(noplot ? line.padEnd(62) : (line + '  ' + bar(ac[k - 1]) + '  ' + (Number.isFinite(pac[k - 1]) ? bar(pac[k - 1]) : '')).padEnd(79)); }
    if (S.gaps) out.unshift('(note: time series has ' + S.nGap + ' gap' + (S.nGap === 1 ? '' : 's') + ')');
    this._ctCg = { ac, pac, Q };
    return this.ceDone(s, out.join('\n'), this.crCg(v, sp, K, sp.OL.some(o => /^yw/.test(o.k))), 'Q(' + K + ') = ' + Q[K - 1].toFixed(2));
  }

  // ---------- arima ----------
  // the exact Gaussian log likelihood of an ARMA error (Kalman filter, stationary start), each period's term
  ctKalman(u, phi, th, s2, out) {   // out: { a, F } receives each period's prediction and its variance (build .154, predict)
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
      const F = P[0][0]; if (!(F > 0)) return null; const obs = u[t] === u[t], v = obs ? u[t] - a[0] : 0; if (out) { out.a[t] = a[0]; out.F[t] = F; }   // build .154: a period that is not observed (NaN) is predicted, not updated
      llt[t] = obs ? -0.5 * (L2P + Math.log(F) + v * v / F) : 0;
      const K = P.map(row => obs ? row[0] / F : 0), au = a.map((x, i) => x + K[i] * v), Pu = P.map((row, i) => row.map((x, j) => x - K[i] * K[j] * F));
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
    const rows = S.rows, n = rows.length, grid = S.at[n - 1] + 1, y = Float64Array.from(rows, i => ya[i]), X = rows.map(i => Float64Array.from([...xa.map(a => a[i]), ...(nocons ? [] : [1])])), kb = X[0].length;
    const p = arL.length ? Math.max(...arL) : 0, q = maL.length ? Math.max(...maL) : 0, na = arL.length, nm = maL.length, P = kb + na + nm + 1;
    if (n <= P) throw new Error('insufficient observations');
    const unpack = th => { const b = th.slice(0, kb), phi = new Array(p).fill(0), tht = new Array(q).fill(0); arL.forEach((l, j) => { phi[l - 1] = th[kb + j]; }); maL.forEach((l, j) => { tht[l - 1] = th[kb + na + j]; }); return { b, phi, tht, sig: th[P - 1] }; };
    // the search stays where the AR part is stationary (the exact likelihood starts from the stationary distribution).
    // Build .135: the MA part is not held invertible: Stata's arima does not, and its Stata 19 run found MA(1) = -1 on an
    // over-differenced series (arima(1,1,1)), a higher likelihood than any invertible MA
    const llt = (th, sigScale) => { const U = unpack(th), sig = sigScale ? Math.exp(U.sig) : U.sig; if (!(sig > 0)) return null; if (sigScale && !this.ctStable(U.phi)) return null; const u = new Float64Array(grid).fill(NaN); for (let t = 0; t < n; t++) u[S.at[t]] = y[t] - (kb ? X[t].reduce((a, x, j) => a + x * U.b[j], 0) : 0); const l = this.ctKalman(u, U.phi, U.tht, sig * sig); return l && grid > n ? Float64Array.from(S.at, t => l[t]) : l; };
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
    const head = [...(S.gaps ? ['Number of gaps in sample = ' + S.nGap, '(note: filtering over missing observations)', ''] : []), 'ARIMA regression', '', this.ctHead(this.ctSampleLine(S), 'Number of obs', this.fmtN(n)), this.ctHead('', 'Wald chi2(' + wa.q + ')', wa.W.toFixed(2)), this.ctHead('Log likelihood = ' + this.stataG(ll), 'Prob > chi2', this.ctF4(this._E.pChi2(wa.W, wa.q))), ''];
    const tbl = this.ctEqTable({ depvar: yN, vcetype: vo === 'opg' ? 'OPG' : 'OIM', level: lvl, eqs, anc: [{ lab: '/sigma', b: th[P - 1], se: se[P - 1], half: true }] });
    const foot = ['Note: The test of the variance against zero is one sided, and the two-sided', '      confidence interval is truncated at zero.'];
    // e(): a linear model in the regression part, so predict xb works after it
    const cols = bN.map(nm2 => nm2 === '_cons' ? { name: '_cons', parts: [], omit: '' } : { name: nm2, parts: [{ v: nm2, f: false }], omit: '' });
    const sample = new Uint8Array(this._raw.n); rows.forEach(i => { sample[i] = 1; });
    this._ceE = { cmd: 'arima', title: 'ARIMA regression', depvar: yN, cols, b: Float64Array.from(th.slice(0, kb)), V: V.slice(0, kb).map(r => Float64Array.from(r.slice(0, kb))), N: n, df_r: 0, ll, rank: P, sample, w: null, wtype: '', vce: vo, vcetype: vo.toUpperCase(), level: lvl, family: 'gaussian', link: 'identity', notes: [], sigma: th[P - 1], ar: arL, ma: maL, phi: unpack(th).phi, tht: unpack(th).tht };
    this._ceLast = { kind: 'ce', cmd: 'arima' };
    return this.ceDone(s, [...head, ...tbl, ...foot].join('\n'), this.crArima(sp, yN, xN, { arL, maL, nocons, vo, lvl, th: Array.from(th), sing: se.some(x => !Number.isFinite(x)) }), 'ARIMA regression · N = ' + this.fmtN(n));
  }
  // build .154: predict after arima as [TS] arima postestimation has it: one step ahead, with the ARMA terms (it gave the
  // regression part alone, a constant when there are no covariates). what: xb, y, mse, residuals, yresiduals; o.structural: without
  // the ARMA terms; o.dynamic: from that time on, predictions stand for the values. The recursion starts at the sample's first period
  ctArimaPredict(e, what, o) {
    const I = this.ctIndex(), N = I.N, out = new Float64Array(N).fill(NaN), dy = this.ceNumA(e.depvar), xb = new Float64Array(N).fill(NaN), d = I.ts.d; let t0 = Infinity, t1 = -Infinity;
    for (let i = 0; i < N; i++) { if (!Number.isFinite(I.ta[i])) continue; const x = this.ceRow(e, i); if (x.every(Number.isFinite)) { xb[i] = 0; for (let j = 0; j < x.length; j++) xb[i] += x[j] * e.b[j]; } if (e.sample[i] && I.ta[i] < t0) t0 = I.ta[i]; if (I.ta[i] > t1) t1 = I.ta[i]; }
    let dyn = Infinity; if (o.dynamic !== undefined) { const q = String(o.dynamic).trim(); dyn = q === '.' ? t0 + d * Math.max(e.phi.length + e.tht.length, 0) : Number.isFinite(Number(q)) && q !== '' ? Number(q) : Number(this.cdLiterals(q)); if (!Number.isFinite(dyn)) throw new Error('dynamic(' + q + ') invalid: give a time, a number such as dynamic(100)'); }
    const T = Math.round((t1 - t0) / d) + 1, at = i => Math.round((I.ta[i] - t0) / d), u = new Float64Array(T).fill(NaN), K = { a: new Float64Array(T), F: new Float64Array(T).fill(e.sigma * e.sigma) };
    for (let i = 0; i < N; i++) { const k = at(i); if (k >= 0 && k < T && I.ta[i] < dyn && Number.isFinite(dy[i]) && Number.isFinite(xb[i])) u[k] = dy[i] - xb[i]; }
    if (!o.structural) this.ctKalman(u, e.phi, e.tht, e.sigma * e.sigma, K);
    const f = new Float64Array(N).fill(NaN); for (let i = 0; i < N; i++) { const k = at(i); if (Number.isFinite(xb[i])) f[i] = xb[i] + (k >= 0 && k < T && !o.structural ? K.a[k] : 0); }
    if (what === 'xb') return f; if (what === 'mse') { for (let i = 0; i < N; i++) { const k = at(i); if (k >= 0 && k < T) out[i] = K.F[k]; } return out; }
    if (what === 'residuals') { for (let i = 0; i < N; i++) out[i] = dy[i] - f[i]; return out; }
    // y: the operators of the dependent variable undone. With D. the level before (the predicted one once dynamic() has begun)
    const sq = this.ctSplit(e.depvar); if (!sq) { if (what === 'y') return f; for (let i = 0; i < N; i++) out[i] = dy[i] - f[i]; return out; }
    const lv = this.ceNumA(sq.v), ord = [...I.ta.keys()].filter(i => Number.isFinite(I.ta[i])).sort((a, b) => I.ta[a] - I.ta[b]);
    if (sq.op === 'D') { let pi = -1; for (const i of ord) { if (pi >= 0 && Math.round((I.ta[i] - I.ta[pi]) / d) === 1) out[i] = f[i] + (I.ta[pi] >= dyn ? out[pi] : lv[pi]); pi = i; } }
    else { if (dyn < Infinity) throw new Error('dynamic() with y needs a dependent variable without operators or with D. here'); for (let i = 0; i < N; i++) out[i] = f[i] + lv[i] - dy[i]; }
    if (what === 'y') return out; for (let i = 0; i < N; i++) out[i] = lv[i] - out[i]; return out;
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
      const js = names.map((_, j) => j).filter(j => names[j] !== '_cons'), wa = this.ctWald(f.b, V, js), r2 = 1 - f.rss / (nocons ? rows.reduce((t, i) => t + ya[e][i] ** 2, 0) : f.tss), rmse = Math.sqrt(f.rss / (N - m));
      eqs.push({ name: Y[e].replace('.', '_'), items: this.ctItems(names, f.b, se) });   // build .154: D.y is the equation D_y
      sum.push(this.abbr(Y[e].replace('.', '_'), 16).padEnd(16) + R(m, 7) + R(this.ctG(rmse, 7), 12) + R(r2.toFixed(4), 9) + R(this.ctG(small ? wa.W / wa.q : wa.W, 8), 11) + R(this.ctF4(small ? this._E.pF(wa.W / wa.q, wa.q, dfR) : this._E.pChi2(wa.W, wa.q)), 9));
    });
    const head = ['Vector autoregression', '', this.ctHead(this.ctSampleLine(S), 'Number of obs', this.fmtN(N)), this.ctHead('Log likelihood = ' + R(G(ll), 10), 'AIC', G(aic)), this.ctHead('FPE            = ' + R(G(fpe), 10), 'HQIC', G(hqic)), this.ctHead('Det(Sigma_ml)  = ' + R(G(det), 10), 'SBIC', G(sbic)), '',
      'Equation'.padEnd(19) + 'Parms' + R('RMSE', 10) + R('R-sq', 9) + (small ? R('F', 9) + R('P > F', 12) : R('chi2', 10) + R('P>chi2', 11)), '-'.repeat(64), ...sum, '-'.repeat(64), ''];
    const tbl = this.ctEqTable({ depvar: '', df: dfR, level: lvl, eqs });
    if (dfk) tbl.push('Note: Small-sample degrees-of-freedom adjustment applied when estimating', '      covariance matrix of residuals.');
    this._ceE = null; this._ceLast = { kind: 'var', cmd: 'var' };
    this._ctVarE = { Y, names, fits, Sig, N, ll, aic, hqic, sbic, fpe, det };
    return this.ceDone(s, [...head, ...tbl].join('\n'), this.crVar(sp, Y, [...lagN, ...exo], { nocons, dfk, small, lvl }), 'Vector autoregression · N = ' + this.fmtN(N));
  }
  // corrgram's Q: five significant digits (%8.5g)
  ctQ(v) { if (!Number.isFinite(v)) return '.'; const t = String(Number(v.toPrecision(5))); return t.includes('e') ? v.toFixed(0) : t; }
  // %#.0g of width w (Stata's g format: as many significant digits as fit)
  ctG(v, w) { if (!Number.isFinite(v)) return '.'; for (let d = w; d >= 1; d--) { const t = String(Number(v.toPrecision(d))).replace(/^(-?)0\./, '$1.'); if (!t.includes('e') && t.length <= w) return t; } return v.toExponential(2).replace(/e([+-])(\d)$/, 'e$10$2'); }
  // GM26 console ts end
