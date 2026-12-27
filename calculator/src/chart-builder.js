  // ---- GM26 chart builder (Design A): say what to show, see it at once, adjust it underneath
  cbHandles(id) { const E = this._E; return !!(id && E && E.cbFamilyOf && !['__directory', '__gallery', 'map', 'geomap'].includes(id) && E.cbFamilyOf(id)); }
  cbC() { return ((this.state.csPages || {})[this.state.plotKind]) || {}; }
  cbSet(p) { this.csSet(typeof p === 'function' ? p(this.cbC()) : p); }
  cbSwitch(k) {
    const S = this.state, cur = this.cbC(), next = (S.csPages || {})[k] || {}, keep = {};
    ['x', 'y', 'group', 'facet', 'lo', 'hi', 'vars', 'stat', 'sel', 'ys', 't0', 't1', 'title', 'subtitle', 'source', 'ans', 'drop', 'smooth', 'raw', 'rev', 'axis', 'ci', 'tstep'].forEach(f => { if (cur[f] != null && next[f] == null) keep[f] = cur[f]; });
    this.setState(s => ({ csPages: Object.assign({}, s.csPages, { [k]: Object.assign({}, keep, next) }) }), () => this.csOpen(k));
  }
  cbNumeric() { return (this.state.cols || []).filter(v => { const m = this.effMeta(v.name); return m && (m.type === 'numeric' || m.treatAs === 'numeric'); }); }
  cbVarSel(key, label, type, optional, extra) {
    const h = React.createElement, c = this.cbC(), list = type === 'num' ? this.cbNumeric() : type === 'time' ? this.cbTimeVars() : (this.state.cols || []);
    const opts = [['', optional ? 'None' : 'Pick a variable…']].concat(list.map(v => [v.name, v.name + (type === 'time' && this.cbIsDate(v.name) ? ' (dates)' : '') + (v.label ? ' — ' + String(v.label).slice(0, 40) : '')]));
    return this.tlField(label, this.tlSelect(c[key] || '', opts, val => this.cbSet(Object.assign({ [key]: val }, extra || {})), label, { className: 'tl-select cb-vsel' }));
  }
  cbChoice(key, label, options, def) { const c = this.cbC(); return this.tlField(label, this.tlSelect(c[key] != null ? c[key] : def, options, val => this.cbSet({ [key]: val }), label)); }
  cbSeg(key, options, def, aria) { const c = this.cbC(); return this.tlSeg(options, c[key] != null ? c[key] : def, val => this.cbSet({ [key]: val }), { 'aria-label': aria }); }
  cbCheck(key, label, def) { const h = React.createElement, c = this.cbC(); return h('label', { className: 'cb-check' }, h('input', { type: 'checkbox', checked: c[key] != null ? !!c[key] : !!def, onChange: e => this.cbSet({ [key]: e.target.checked }) }), label); }
  cbText(key, label, placeholder, width) { const c = this.cbC(); return this.tlField(label, this.tlText(c[key] || '', val => this.cbSet({ [key]: val }), { k: key + '|' + this.state.plotKind, placeholder, aria: label, width })); }
  cbLevels(v, cap) {
    if (!v || !this.effMeta(v)) return []; const c = this.cbC(), id = this.state.plotKind, mx = this.cbCatCap(id, v, c), mode = this.cbCatMode(v, c), info = this.cbCatInfo(v);
    const grouped = mode && mode !== 'each' || !mode && info.distinct > 40;
    return this.memo('cbLv|' + v + '|' + mode + '|' + mx + '|' + (this.state.dver || 0), () => { const r = this._E.freqOf(this.cbCatLab(v, c, mx), null).rows.map(q => String(q.label)); return grouped ? r.sort(this._E.cbNatural) : r; }).slice(0, cap || 400);
  }
  // ---- many categories: number variables go into ranges (15–19, 20–24 …), text into the largest ones plus “Other”
  cbCatMode(v, c) { return String(((c || {}).grp || {})[v] || ''); }
  cbCatCap(id, v, c) { return id === 'heatmap' && v === c.x ? 120 : id === 'heatmap' && v === c.group ? 60 : 40; }
  cbCatInfo(v) {
    return this.memo('cbci|' + v + '|' + (this.state.dver || 0), () => {
      const raw = this._raw, idx = this.colIdx(v), col = idx >= 0 ? raw.cols[idx] : null, vl = raw && raw.vlabs && raw.vlabs[v], m = this.effMeta(v) || {};
      const labelled = vl instanceof Map ? vl.size > 0 : !!(vl && Object.keys(vl).length);
      const cv = this.vals(v);
      if (cv && cv.kind === 'num' && !labelled && col && col.k === 'n') {
        const a = cv.a, seen = new Set(); let lo = Infinity, hi = -Infinity, allInt = true;
        for (let i = 0; i < a.length; i++) { const x = a[i]; if (!isFinite(x)) continue; if (x < lo) lo = x; if (x > hi) hi = x; if (allInt && !Number.isInteger(x)) allInt = false; if (seen.size <= 5000) seen.add(x); }
        return { num: true, lo, hi, allInt, distinct: seen.size > 5000 ? Math.max(m.distinct || 0, 5001) : seen.size };
      }
      const L = this.groupLab(v) || [], counts = new Map(); for (let i = 0; i < L.length; i++) { const x = L[i]; if (x == null || x === '') continue; const k = String(x); counts.set(k, (counts.get(k) || 0) + 1); }
      return { num: false, counts, distinct: counts.size };
    });
  }
  cbBins(info, w) { const start = Math.floor(info.lo / w + 1e-9) * w; return { start, n: Math.floor((info.hi - start) / w + 1e-9) + 1 }; }
  cbWidths(info) {
    if (!(info.hi > info.lo)) return [];
    const out = []; for (let e = -4; e <= 9; e++) for (const k of [1, 2, 2.5, 5]) { const w = Number((k * Math.pow(10, e)).toPrecision(6)); if (info.allInt && !Number.isInteger(w)) continue; const n = this.cbBins(info, w).n; if (n >= 3 && n <= 60) out.push({ w, n }); }
    return out;
  }
  cbAutoWidth(info) { const ws = this.cbWidths(info); const ok = ws.filter(x => x.n <= 20); return ok.length ? ok[0].w : ws.length ? ws[ws.length - 1].w : 1; }
  cbRangeLab(a, w, allInt) {
    const r = x => { const v = Number(x.toPrecision(10)); return Math.abs(v) >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(v); };
    return allInt ? (w === 1 ? r(a) : r(a) + '–' + r(a + w - 1)) : r(a) + '–' + r(a + w);
  }
  // build .133: categories of a numeric (labelled) variable in code order, as Stata's over() draws them; null keeps the natural order
  cbCodeOrder(v, lx) {
    const raw = this._raw, i = raw ? raw.names.indexOf(v) : -1, col = i >= 0 ? raw.cols[i] : null; if (!col || col.k !== 'n' || !lx) return null;
    const lo = new Map(); for (let r = 0; r < lx.length && r < col.a.length; r++) { const k = lx[r], x = col.a[r]; if (k == null || k === '' || !Number.isFinite(x)) continue; const key = String(k); if (!lo.has(key) || x < lo.get(key)) lo.set(key, x); }
    return lo.size ? [...lo.keys()].sort((a, b) => lo.get(a) - lo.get(b)) : null;
  }
  cbCatLab(v, c, cap) {
    const base = this.groupLab(v) || [], mode = this.cbCatMode(v, c), info = this.cbCatInfo(v), mx = cap || 40;
    if (mode === 'each' || (!mode && info.distinct <= 40)) return base;  // automatic: group above 40 values; “each value” allowed up to the chart’s limit
    const dv = this.state.dver || 0;
    if (info.num) {
      const w = mode && isFinite(+mode) && +mode > 0 ? +mode : this.cbAutoWidth(info);
      return this.memo('cbbin|' + v + '|' + w + '|' + dv, () => { const a = this.vals(v).a, { start } = this.cbBins(info, w), out = new Array(a.length), seen = new Map();
        for (let i = 0; i < a.length; i++) { const x = a[i]; if (!isFinite(x)) { out[i] = null; continue; } const lo = start + Math.floor((x - start) / w + 1e-9) * w; let l = seen.get(lo); if (l === undefined) { l = this.cbRangeLab(lo, w, info.allInt); seen.set(lo, l); } out[i] = l; }
        return out; });
    }
    const top = mode && isFinite(+mode) && +mode > 0 ? +mode : 20;
    return this.memo('cbtop|' + v + '|' + top + '|' + dv, () => { const keep = new Set([...info.counts].sort((p, q) => q[1] - p[1]).slice(0, top).map(e => e[0]));
      return Array.from(base, x => x == null || x === '' ? null : keep.has(String(x)) ? x : this._E.CB_OTHER); });
  }
  // the control in the data sentence: shown for a category variable with more than 12 values
  cbCatKeys(id, c) {
    if (['coefficient', 'modelcompare', 'prediction', 'marginal', 'interaction', 'event', 'conjoint', 'hist', 'box', 'scatter', 'matrix', 'corrmap', 'paired', 'hexbin', 'qnorm', 'pnorm', 'ac', 'pac'].includes(id)) return ['facet'];
    return { pie: ['x', 'facet'], donut: ['x', 'facet'], bar: ['x'], dot: ['x'], groupbar: ['x', 'y'], stackcount: ['x', 'y'], stack: ['x', 'y'], likert: ['x'], gbox: ['x'], violin: ['x', 'facet'], line: ['group'], area: ['group'], panel: ['group'], multiline: ['group'], mean: ['x', 'facet'], proportion: ['x', 'facet'], dumbbell: ['x', 'facet'], slope: ['x', 'facet'], heatmap: ['x', 'group', 'facet'], density: ['group', 'facet'], scatterplain: ['group', 'facet'], smooth: ['group', 'facet'], survival: ['group', 'facet'] }[id] || [];
  }
  cbCatControl(id, k) {
    const c = this.cbC(), v = c[k]; if (!v || !this.effMeta(v)) return null;
    const info = this.cbCatInfo(v), mode = this.cbCatMode(v, c), mx = this.cbCatCap(id, v, c);
    if (info.distinct <= 12 && !mode) return null;
    const set = val => this.cbSet(cc => ({ grp: Object.assign({}, cc.grp, { [v]: val }), sel: k === 'group' ? [] : cc.sel }));
    const many = info.distinct > 40, nTxt = info.distinct > 5000 ? 'more than 5,000' : info.distinct.toLocaleString('en-US');
    let opts;
    if (info.num) {
      const aw = this.cbAutoWidth(info), ws = this.cbWidths(info), nb = w => this.cbBins(info, w).n;
      opts = many ? [['', 'Ranges of ' + this.cbRangeW(aw) + ' (' + nb(aw) + ' groups) — automatic']] : [['', 'Each value (' + nTxt + ')']];
      opts = opts.concat(ws.filter(x => !(many && x.w === aw)).map(x => [String(x.w), 'Ranges of ' + this.cbRangeW(x.w) + ' (' + x.n + ' groups)']));
      if (many && info.distinct <= mx) opts.push(['each', 'Each value (' + nTxt + ')']);
    } else {
      const autoTop = 20;
      opts = many ? [['', 'The ' + autoTop + ' largest, the rest as Other — automatic']] : [['', 'All ' + nTxt + ' categories']];
      opts = opts.concat([5, 8, 10, 15, 20, 25, 30, 39].filter(n => n < info.distinct && n < mx && !(many && n === autoTop)).map(n => [String(n), 'The ' + n + ' largest, the rest as Other']));
      if (many && info.distinct <= mx) opts.push(['each', 'All ' + nTxt + ' categories']);
    }
    const seen = new Set(); opts = opts.filter(o => { if (seen.has(o[0]) && o[0] !== '') return false; seen.add(o[0]); return true; });
    const cur = opts.some(o => o[0] === mode) ? mode : '';
    return this.tlField(v + ' has ' + nTxt + ' values', this.tlSelect(cur, opts.filter((o, i) => !(o[0] === '' && i > 0)), set, 'Group ' + v));
  }
  cbRangeW(w) { return Math.abs(w) >= 1000 ? w.toLocaleString('en-US') : String(w); }

  // ---- Timeline (GM26 .95): a coded question is counted by its answers. Show → the % giving each answer, the % giving one
  // answer, the mean score (answers in order) or the number giving each answer; Leave out drops answers from the chart and
  // from the 100% (nothing by default: No aplica and No sabe are lines too); Smooth pools each time with its neighbours.
  cbCoded(v) {
    const raw = this._raw, idx = raw && v ? raw.names.indexOf(v) : -1; if (idx < 0 || !this.effMeta(v)) return null;
    return this.memo('cbcoded|' + v + '|' + (this.state.dver || 0) + '|' + this.filterSig(), () => {
      const col = raw.cols[idx], a = col.a, mk = this.mask(), vl = raw.vlabs && raw.vlabs[v], numeric = col.k === 'n';
      const labOf = k => vl instanceof Map ? vl.get(k) : vl ? vl[k] : undefined, labelled = !!(vl && (vl instanceof Map ? vl.size : Object.keys(vl).length));
      const cnt = new Map(), key = new Array(a.length), codeOf = new Map(), X = col.x, xk = new Map(), UM = col.um, umk = new Set();
      for (let i = 0; i < a.length; i++) {
        key[i] = null; if (mk && !mk[i]) continue; const x = a[i];
        // Stata's .a … .z (often No aplica, No sabe): missing for Stata's tab, but an answer here, which Leave out can drop
        if (X && X[i] && typeof x === 'number' && !isFinite(x)) { const k = this._E.dtaXName(X[i]); key[i] = k; cnt.set(k, (cnt.get(k) || 0) + 1); xk.set(k, X[i]); continue; }
        // SPSS user-missing codes (e.g. 8 = No aplica, 9 = No sabe): the same, kept with their number
        if (UM && typeof x === 'number' && !isFinite(x) && isFinite(UM[i])) { const k = this._E.numLab(UM[i]); key[i] = k; cnt.set(k, (cnt.get(k) || 0) + 1); if (!codeOf.has(k)) codeOf.set(k, UM[i]); umk.add(k); continue; }
        if (x == null || x === '' || (typeof x === 'number' && !isFinite(x))) continue;
        const k = numeric ? this._E.numLab(x) : String(x); key[i] = k; cnt.set(k, (cnt.get(k) || 0) + 1); if (numeric && !codeOf.has(k)) codeOf.set(k, x);
        if (cnt.size > (labelled ? 60 : 30)) return null;
      }
      if (!cnt.size) return null;
      const MISS = /no aplica|no sabe|no respond|ns\s*\/\s*nr|no contest|no recuerda|no especificad|sin respuesta|not applicable|n\/a\b|don.?t know|dk\b|refus|no answer|missing|prefer not|not asked|no se (le )?pregunt|skipped|legitimate skip|not shown/i;
      // build .125: “Not asked” (Nationscape's 888, a question not put to that respondent or wave) is not an answer at all:
      // left out of the % by default, put back with Leave out → nothing
      const SKIP = /not asked|no se (le )?pregunt|skipped|legitimate skip|not shown/i;
      const codes = [...cnt.keys()].map(k => { const xm = xk.get(k), code = numeric && !xm ? codeOf.get(k) : null, l = xm ? labOf(this._E.dtaXCode(xm)) : numeric ? labOf(code) : null, label = l != null && String(l).trim() !== '' ? String(l) : k; return { key: k, code, label, n: cnt.get(k), miss: !!xm || umk.has(k) || MISS.test(label), skip: SKIP.test(label), ext: xm || 0 }; });
      codes.sort((p, q) => (p.ext - q.ext) || (numeric ? p.code - q.code : this._E.cbNatural(p.key, q.key)));
      const subst = codes.filter(k => !k.miss);
      return { numeric, labelled, prefer: labelled || !numeric, ordered: numeric && subst.length >= 3, codes, keyArr: key };
    });
  }
  cbOneName(c) { const cd = this.cbCoded(c.y); if (!cd) return ''; const st = this.cbTlStat(c, cd), dr = this.cbDropSet(cd, c, st); return this.cbAns(cd, c, cd.codes.filter(k => !dr.has(k.key))).map(k => k.label).join(' + '); }
  cbRawWeight() { const wv = this.state.weightVar, raw = this._raw, i = raw && wv ? raw.names.indexOf(wv) : -1; if (i < 0) return null; const col = raw.cols[i], mk = this.mask(), a = new Float64Array(raw.n); for (let r = 0; r < raw.n; r++) { const v = col.k === 'n' ? col.a[r] : Number(col.a[r]); a[r] = (mk && !mk[r]) || !(isFinite(v) && v > 0) ? NaN : v; } return a; }
  cbTlStat(c, cd) { return c.stat || (cd && cd.prefer ? 'each' : 'mean'); }
  cbTlCoded(st) { return st === 'each' || st === 'one' || st === 'eachn' || st === 'score'; }
  cbDropDefault(cd) { return cd.codes.filter(k => k.skip).map(k => k.key); }
  cbDropSet(cd, c, st) { const keys = new Set(cd.codes.map(k => k.key)), d = new Set((c.drop == null ? this.cbDropDefault(cd) : c.drop).map(String).filter(k => keys.has(k))); if (st === 'score') cd.codes.forEach(k => { if (k.miss) d.add(k.key); }); return d; }
  cbAns(cd, c, kept) { const ks = new Set(kept.map(k => k.key)), a = (c.ans || []).map(String).filter(k => ks.has(k)); if (a.length) return kept.filter(k => a.includes(k.key)); if ((c.ans || []).length) return []; const first = kept.find(k => !k.miss) || kept[0]; return first ? [first] : []; }
  cbScore(cd, c, kept) { const sub = kept.filter(k => k.code != null), lo = Math.min(...sub.map(k => k.code)), hi = Math.max(...sub.map(k => k.code)), m = new Map(); sub.forEach(k => m.set(k.key, c.rev ? lo + hi - k.code : k.code)); return { map: m, lo, hi, sub }; }
  cbTimeUnit(v) {
    return this.memo('cbtu|' + v + '|' + (this.state.dver || 0), () => { const a = v ? this.nvA(v) : null; if (!a) return 'time'; const ts = new Set(); for (const x of a) if (isFinite(x)) { ts.add(x); if (ts.size > 400) break; } const s = [...ts].sort((p, q) => p - q); return s.length && s.every(x => Number.isInteger(x) && x >= 1000 && x <= 3000) ? 'year' : 'time'; });
  }
  // build .125: dates on the time axis. A text variable whose values read as dates (2019-07-18, 7/18/2019, Jul 18 2019,
  // 2019m7, 2019q3, 2019, ns20190718 …) or a number variable written yyyymmdd (20190718) gives Stata's date codes:
  // { kind: 'day' | 'month' | 'quarter' | 'year', codes, n, invalid, bad, from }; null when the variable does not hold dates.
  // At most 5% of the values that are not blank may fail to read (they are left out and said in the note).
  cbDateOf(v) {
    if (!v) return null;
    return this.memo('cbdate|' + v + '|' + (this.state.dver || 0), () => {
      const E = this._E, m = this.effMeta(v), raw = this._raw, at = raw && raw.names ? raw.names.indexOf(v) : -1, col = at >= 0 ? raw.cols[at] : null;
      if (!m || !col || !E.tsdReadText) return null;
      const KIND = { daily: 'day', monthly: 'month', quarterly: 'quarter', yearly: 'year' };
      if (m.type !== 'numeric' && m.treatAs !== 'numeric') {
        const a = col.a, probe = []; for (let i = 0; i < a.length && probe.length < 300; i++) if (a[i] != null && String(a[i]).trim() !== '') probe.push(a[i]);
        if (!probe.length) return null; const p = E.tsdReadText(probe); if (!KIND[p.freq] || p.invalid > probe.length * 0.05) return null;
        const r = E.tsdReadText(a), n = a.length - r.blank; if (!KIND[r.freq] || !n || r.invalid > n * 0.05) return null;
        return { kind: KIND[r.freq], codes: r.codes, n: n - r.invalid, invalid: r.invalid, bad: r.bad, from: 'text', ambiguous: !!r.ambiguous, order: r.order };
      }
      const core = this.numCore ? this.numCore(v) : this.numVals(v); if (!core || !E.tsdDayCode) return null;
      // Stata dates kept as numbers, told by the display format the file gives them (%td, %tc, %tw, %tm, %tq, %ty)
      const fk = this.cbDateFmt(v);
      if (fk) { const a = core.a, codes = new Float64Array(a.length).fill(NaN); let n = 0;
        const dayOfWeek = w => E.tsdDayCode(1960 + Math.floor(w / 52), 1, 1) + 7 * (((w % 52) + 52) % 52);
        for (let i = 0; i < a.length; i++) { const x = a[i]; if (!isFinite(x)) continue; codes[i] = fk === 'c' ? Math.floor(x / 86400000) : fk === 'w' ? dayOfWeek(Math.round(x)) : Math.round(x); n++; }
        return n ? { kind: { d: 'day', c: 'day', w: 'day', m: 'month', q: 'quarter', y: 'year' }[fk], codes, n, invalid: 0, bad: [], from: 'format', fmt: String((raw.vfmts || {})[v] || (raw.fmts || {})[v] || '').trim(), fk } : null; }
      // numbers written yyyymmdd: every value a calendar day from 1800 to 2200, and more than one day
      const a = core.a, codes = new Float64Array(a.length).fill(NaN), seen = new Map(); let n = 0;
      for (let i = 0; i < a.length; i++) { const x = a[i]; if (!isFinite(x)) continue; if (!Number.isInteger(x) || x < 18000101 || x > 22001231) return null;
        let c = seen.get(x); if (c === undefined) { c = E.tsdDayCode(Math.floor(x / 10000), Math.floor(x / 100) % 100, x % 100); if (!isFinite(c)) return null; seen.set(x, c); } codes[i] = c; n++; }
      return n && seen.size > 1 ? { kind: 'day', codes, n, invalid: 0, bad: [], from: 'yyyymmdd' } : null;
    });
  }
  // the kind of Stata date a number variable's display format names: d (%td, %d), c (%tc), w (%tw), m, q, y; '' for none
  // build .145: a format typed in the console (format x %tm) counts as much as one the file gives
  cbDateFmt(v) { const raw = this._raw || {}, f = String((raw.vfmts || {})[v] || (raw.fmts || {})[v] || '').trim().replace(/^%-?/, '%'); return /^%t[cC]/.test(f) ? 'c' : /^%t[wmqy]/.test(f) ? f[2] : /^%t?d/.test(f) ? 'd' : ''; }
  // a quick “is it dates” for the picker: text that reads as dates, or a number with a Stata date format (no data read)
  cbIsDate(v) { const m = this.effMeta(v); return !!m && (m.type === 'numeric' || m.treatAs === 'numeric' ? !!this.cbDateFmt(v) : !!this.cbDateOf(v)); }
  // the variables a timeline can run over: numbers, and text that holds dates
  cbTimeVars() { return (this.state.cols || []).filter(v => { const m = this.effMeta(v.name); return m && (m.type === 'numeric' || m.treatAs === 'numeric' || !!this.cbDateOf(v.name)); }); }
  // the steps a date can be counted in, and the one chosen when none is: the finest step with at most 120 points
  // and 100 or more rows a point on average (a % from 100 people moves about ±10 points by chance), so a survey
  // fielded every day is not drawn as daily noise
  cbDateSteps(d) { return { day: ['day', 'week', 'month', 'quarter', 'year'], month: ['month', 'quarter', 'year'], quarter: ['quarter', 'year'], year: ['year'] }[d.kind]; }
  cbBucketFn(d, step) {
    const E = this._E, ymd = d.kind === 'day' ? (c => { const x = new Date(Date.UTC(1960, 0, 1) + c * 86400000); return [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()]; })
      : d.kind === 'month' ? (c => [1960 + Math.floor(c / 12), ((c % 12) + 12) % 12 + 1, 1]) : d.kind === 'quarter' ? (c => [1960 + Math.floor(c / 4), (((c % 4) + 4) % 4) * 3 + 1, 1]) : (c => [c, 1, 1]);
    const of = (y, m, dd) => step === 'year' ? y : step === 'quarter' ? (y - 1960) * 4 + Math.floor((m - 1) / 3) : step === 'month' ? (y - 1960) * 12 + m - 1 : (() => { const c = E.tsdDayCode(y, m, dd); return step === 'week' ? c - ((((c + 4) % 7) + 7) % 7) : c; })();
    const cache = new Map();
    return { of, ymd, at: c => { if (!isFinite(c)) return NaN; let b = cache.get(c); if (b === undefined) { const [y, m, dd] = ymd(c); b = of(y, m, dd); cache.set(c, b); } return b; } };
  }
  cbAutoStep(v, d) {
    return this.memo('cbstep|' + v + '|' + (this.state.dver || 0), () => {
      const steps = this.cbDateSteps(d);
      for (const st of steps) { const B = this.cbBucketFn(d, st), seen = new Set(); for (let i = 0; i < d.codes.length; i++) { const c = d.codes[i]; if (isFinite(c)) seen.add(B.at(c)); }
        if (seen.size <= 120 && d.n / Math.max(1, seen.size) >= 100) return st; if (seen.size < 4) return st; }
      return steps[steps.length - 1];
    });
  }
  // the time variable as the numbers on the axis: { t, unit, xd (the calendar axis, null for years and plain numbers), d, step, steps }
  cbTimeOf(v, c) {
    const d = this.cbDateOf(v);
    if (!d) return { t: null, unit: this.cbTimeUnit(v), xd: null, d: null };
    const steps = this.cbDateSteps(d), step = steps.includes(c.tstep) ? c.tstep : this.cbAutoStep(v, d);
    const t = this.memo('cbtime|' + v + '|' + step + '|' + (this.state.dver || 0), () => { const B = this.cbBucketFn(d, step); return Float64Array.from(d.codes, x => B.at(x)); });
    const xd = step === 'year' ? null : { kind: step === 'day' || step === 'week' ? 'day' : step, step };
    return { t, unit: step, xd, d, step, steps, auto: step !== c.tstep };
  }
  // From / To typed as dates (2020-03-01, 3/1/2020, 2020-03, 2020q1, 2020): the step that holds that day; To counts the
  // whole month, quarter or year it names
  cbTimeBound(str, tm, end, label) {
    if (str == null || String(str).trim() === '') return '';
    if (!tm.d) return str;
    const E = this._E, s = String(str).trim(), B = this.cbBucketFn(tm.d, tm.step), r = E.tsdReadText([s], 'mdy'), c = r.codes[0];
    if (!isFinite(c)) throw Error(label + ': “' + s + '” is not a date. Write it as 2020-03-01, 2020-03, 2020q1 or 2020.');
    const last = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
    let y, m, dd;
    if (r.freq === 'daily') { const x = new Date(Date.UTC(1960, 0, 1) + c * 86400000); y = x.getUTCFullYear(); m = x.getUTCMonth() + 1; dd = x.getUTCDate(); }
    else if (r.freq === 'monthly') { y = 1960 + Math.floor(c / 12); m = ((c % 12) + 12) % 12 + 1; dd = end ? last(y, m) : 1; }
    else if (r.freq === 'quarterly') { y = 1960 + Math.floor(c / 4); m = (((c % 4) + 4) % 4) * 3 + (end ? 3 : 1); dd = end ? last(y, m) : 1; }
    else { y = c; m = end ? 12 : 1; dd = end ? 31 : 1; }
    return B.of(y, m, dd);
  }
  cbTlFields(id, c) {
    const h = React.createElement, f = [], cd = c.y ? this.cbCoded(c.y) : null, st = this.cbTlStat(c, cd), coded = this.cbTlCoded(st);
    const yLab = cd && cd.prefer, opts = [];
    if (!c.y || cd) opts.push(['each', 'the % giving each answer'], ['one', 'the % giving one answer…']);
    if (!c.y || (cd && cd.ordered)) opts.push(['score', 'the mean score of (answers in order)']);
    if (!c.y || cd) opts.push(['eachn', 'the number giving each answer']);
    opts.push(['mean', yLab ? 'the mean of the codes' : 'the mean of'], ['sum', yLab ? 'the sum of the codes' : 'the sum of'], ['pct', 'the % equal to 1 of'], ['count', 'the number of rows']);
    if (!opts.some(o => o[0] === st)) opts.unshift([st, st]);
    f.push(this.tlField('Show', this.tlSelect(st, opts, val => this.cbSet({ stat: val }), 'Show')));
    if (st !== 'count') f.push(this.cbVarSel('y', 'Variable', 'any', false, { ans: [], drop: null }));
    f.push(this.cbVarSel('x', 'Over (time)', 'time', false, { tstep: null, t0: '', t1: '' }), this.cbVarSel('group', id === 'panel' ? 'One panel per' : 'Compare groups', 'any', id !== 'panel', { sel: [] }));
    if (c.group) { const lv = this.cbLevels(c.group, 60), auto = lv.slice(0, id === 'panel' ? 24 : 10), sel0 = (c.sel || []).filter(k => lv.includes(k)), sel = sel0.length ? sel0 : auto, max = id === 'panel' ? 24 : 12;
      f.push(this.tlField('Which ' + c.group + ' (' + sel.length + ' of ' + lv.length + ')', h('div', { className: 'tl-row cb-sel' }, lv.map(k => this.tlChip(this.cbDisplay(this.cbKeySetsLite(c.group), 'series', k), sel.includes(k), () => { const cur = sel; this.cbSet({ sel: cur.includes(k) ? cur.filter(x => x !== k) : cur.length >= max ? cur : [...cur, k] }); }, { key: k }))))); }
    if (coded && cd) {
      const drop = this.cbDropSet(cd, c, st), kept = cd.codes.filter(k => !drop.has(k.key));
      if (st === 'one') { const ans = this.cbAns(cd, c, kept), on = new Set(ans.map(k => k.key));
        f.push(this.tlField('Answer (click more than one to add them up)', h('div', { className: 'tl-row cb-sel' }, kept.map(k => this.tlChip(k.label + (k.code != null ? ' (' + k.key + ')' : ''), on.has(k.key), () => { const cur = [...on]; this.cbSet({ ans: on.has(k.key) ? (cur.length > 1 ? cur.filter(x => x !== k.key) : cur) : [...cur, k.key] }); }, { key: k.key }))))); }
      if (st === 'score' && kept.some(k => k.code != null)) { const sc = this.cbScore(cd, c, kept), first = sc.sub[0], last = sc.sub[sc.sub.length - 1];
        f.push(this.tlField('The score', h('div', { className: 'tl-row cb-score' }, sc.sub.slice().sort((p, q) => sc.map.get(q.key) - sc.map.get(p.key)).map(k => h('span', { key: k.key, className: 'cb-scorev' }, k.label + ' = ' + this._E.numLab(sc.map.get(k.key)))))),
          this.tlField('Direction', this.cbSeg('rev', [['', 'as coded (' + first.key + ' = ' + first.label + ')'], ['1', 'reversed (' + last.key + ' = ' + first.label + ')']], '', 'Direction of the score')),
          this.tlField('Axis', this.cbSeg('axis', [['', 'zoomed'], ['full', 'whole scale ' + this._E.numLab(sc.lo) + '–' + this._E.numLab(sc.hi)]], '', 'Axis'))); }
      f.push(this.cbDropCtl(cd, c, st, drop, kept));
      if (st === 'each' && (id === 'line' || id === 'area')) f.push(this.tlField('Style', this.tlSeg([['line', 'Lines'], ['area', 'Stacked 100%']], id, k => { if (k !== id) this.cbSwitch(k); }, { 'aria-label': 'Style' })));
    }
    const tm = this.cbTimeOf(c.x, c), unit = tm.unit;
    // build .125: dates are counted by day, week, month, quarter or year
    if (tm.d && tm.steps.length > 1) f.push(this.tlField('Time step', this.cbSeg('tstep', tm.steps.map(k => [k, k[0].toUpperCase() + k.slice(1) + (k === tm.step && tm.auto ? ' (auto)' : '')]), tm.step, 'Time step')));
    f.push(this.tlField('Smooth', this.cbSeg('smooth', [['', 'Each ' + unit], ['3', unit === 'time' ? '3 times pooled' : '3-' + unit + ' average'], ['5', unit === 'time' ? '5 times pooled' : '5-' + unit + ' average']], '', 'Smooth')));
    if (+c.smooth > 1) f.push(this.tlField('Single ' + unit + 's', this.cbSeg('raw', [['', 'faint dots'], ['hide', 'hide']], '', 'Single ' + unit + 's')));
    f.push(this.cbText('t0', 'From', tm.d ? 'e.g. 2020-01-01' : 'first', tm.d ? 120 : 80), this.cbText('t1', 'To', tm.d ? 'e.g. 2020-12-31' : 'last', tm.d ? 120 : 80));
    if (['mean', 'pct', 'each', 'one', 'score'].includes(st)) f.push(this.cbCheck('ci', 'Shade the ' + Math.round(100 * (1 - this.alpha())) + '% interval'));
    if (['mean', 'sum', 'pct'].includes(st)) { const ys = c.ys || []; f.push(this.tlField('More outcomes (optional)', this.tlSelect('', [['', '+ add an outcome']].concat(this.cbNumeric().filter(v => v.name !== c.y && !ys.includes(v.name)).map(v => [v.name, v.name])), val => { if (val) this.cbSet({ ys: [...ys, val] }); }, 'Add an outcome'), ys.length ? h('div', { className: 'tl-row' }, ys.map(v => this.tlChip(v + ' ×', true, () => this.cbSet({ ys: ys.filter(x => x !== v) }), { key: v }))) : null)); }
    return f;
  }
  cbDropCtl(cd, c, st, drop, kept) {
    const h = React.createElement, forced = st === 'score' ? new Set(cd.codes.filter(k => k.miss).map(k => k.key)) : new Set();
    const names = cd.codes.filter(k => drop.has(k.key)).map(k => k.label), txt = names.length ? names.join(', ') : 'nothing';
    const toggle = k => { if (forced.has(k)) return; const cur = new Set((c.drop == null ? this.cbDropDefault(cd) : c.drop).map(String)); if (cur.has(k)) cur.delete(k); else cur.add(k); this.cbSet({ drop: [...cur] }); };
    const miss = cd.codes.filter(k => k.miss), quick = [];
    if (miss.length && st !== 'score') quick.push([miss.map(k => k.label.replace(/\s*\/.*$/, '')).join(' + '), miss.map(k => k.key)]);
    if (miss.length > 1 && st !== 'score') miss.forEach(k => quick.push(['only ' + k.label.replace(/\s*\/.*$/, ''), [k.key]]));
    quick.push(['nothing', []]);
    const base = st === 'score' ? (forced.size ? 'can’t be scored · shown under the chart' : '') : !drop.size ? '100% = everyone who answered' : '100% = ' + (kept.length <= 3 ? 'those answering ' + kept.map(k => k.label).join(' / ') : 'the other answers');
    return this.tlField('Leave out',
      h('details', { className: 'cb-drop' + (drop.size ? ' set' : '') },
        h('summary', { title: txt }, txt.length > 42 ? txt.slice(0, 41) + '…' : txt),
        h('div', { className: 'cb-drop-pop' },
          h('div', { className: 'cb-drop-h' }, st === 'score' ? 'Leave out of the score' : 'Leave out of the chart and of the 100%'),
          cd.codes.map(k => h('label', { key: k.key, className: 'cb-drop-row' + (forced.has(k.key) ? ' lock' : '') },
            h('input', { type: 'checkbox', checked: drop.has(k.key), disabled: forced.has(k.key), onChange: () => toggle(k.key), 'aria-label': 'Leave out ' + k.label }),
            h('span', { className: 'c' }, k.code != null || k.ext ? k.key : ''), h('span', { className: 'l' }, k.label), h('span', { className: 'n' }, k.n.toLocaleString('en-US')))),
          h('div', { className: 'cb-drop-q' }, quick.map(([t, keys]) => h('button', { type: 'button', key: t, className: 'tl-chip', onClick: e => { this.cbSet({ drop: keys }); const d = e.currentTarget && e.currentTarget.closest && e.currentTarget.closest('details'); if (d) d.open = false; } }, t))))),
      base ? h('span', { className: 'tl-hint cb-drop-note' }, base) : null);
  }

  // the data sentence for each chart
  cbFields(id) {
    const h = React.createElement, c = this.cbC(), f = [], E = this._E, est = ['coefficient', 'modelcompare', 'prediction', 'marginal', 'interaction', 'event', 'conjoint'].includes(id);
    if (id === 'pie' || id === 'donut') f.push(this.cbVarSel('x', 'Show the share of each', 'any'), this.cbVarSel('facet', 'One per', 'any', true), this.cbChoice('sort', 'Slice order', [['size', 'Largest first'], ['category', 'Category order']], 'size'), this.cbText('other', 'Combine slices under (%)', '0', 90), this.cbCheck('missing', 'Include missing as a slice'));
    else if (id === 'bar' || id === 'dot') { const st = c.stat || 'count'; f.push(this.cbChoice('stat', 'Show', [['count', 'the number of rows'], ['percent', 'the % of rows'], ['mean', 'the mean of'], ['sum', 'the sum of']], 'count')); if (st === 'mean' || st === 'sum') f.push(this.cbVarSel('y', 'Variable', 'num')); f.push(this.cbVarSel('x', 'For each category of', 'any')); }
    else if (id === 'groupbar' || id === 'stackcount') f.push(this.cbVarSel('x', 'For each category of', 'any'), this.cbVarSel('y', 'Split by', 'any'), this.cbChoice('stat', 'Show', [['count', 'Counts'], ['percent', '% within each category']], id === 'stackcount' ? 'count' : 'count'));
    else if (id === 'stack') f.push(this.cbVarSel('x', 'For each category of', 'any'), this.cbVarSel('y', 'Show the % of each', 'any'));
    else if (id === 'likert') { f.push(this.cbVarSel('x', 'Groups', 'any'), this.cbVarSel('y', 'Responses', 'any')); const lv = this.cbLevels(c.y, 9); f.push(this.cbText('order', 'Response order (low → high, separated by |)', lv.join('|'), 320), this.cbText('neutral', 'Neutral response (centered)', 'optional', 160)); }
    // build .146: Stata's bars (discrete, width(), start()) and the curves histogram, normal / kdensity draws over them
    else if (id === 'hist') f.push(this.cbVarSel('x', 'Numeric variable', 'num'), this.cbChoice('discrete', 'Bars', [['', 'Automatic'], ['yes', 'One bar per value (discrete)'], ['no', 'Equal-width bars']], ''), this.cbText('bins', 'Number of bars (blank = automatic)', 'auto', 120), this.cbText('width', 'Bar width (blank = automatic)', 'auto', 120), this.cbText('start', 'First bar starts at (blank = the smallest value)', 'min', 120), this.cbChoice('stat', 'Height', [['density', 'Density (Stata default)'], ['count', 'Count'], ['percent', 'Percent'], ['fraction', 'Fraction']], 'count'), this.cbChoice('curve', 'Curve over the bars', [['', 'None'], ['normal', 'Normal density (normal)'], ['kdensity', 'Kernel density (kdensity)'], ['both', 'Both']], ''));
    else if (id === 'qnorm' || id === 'pnorm') f.push(this.cbVarSel('x', 'Numeric variable', 'num'));
    else if (id === 'ac' || id === 'pac') { f.push(this.cbVarSel('x', 'Time series (tsset the data first)', 'num'), this.cbText('lags', 'Lags (blank = min(n/2 − 2, 40))', 'auto', 120), this.cbText('level', 'Confidence level (%)', String(+(100 * (1 - this.alpha())).toFixed(4)), 90)); if (id === 'pac') f.push(this.cbCheck('yw', 'Yule–Walker estimates (yw)')); }
    else if (id === 'box') f.push(this.cbVarSel('x', 'Numeric variable', 'num'));
    else if (id === 'gbox' || id === 'violin') { f.push(this.cbVarSel('x', 'Groups', 'any'), this.cbVarSel('y', 'Numeric variable', 'num')); if (id === 'violin') f.push(this.cbCheck('points', 'Show individual points')); }
    else if (id === 'density') { f.push(this.cbVarSel('x', 'Numeric variable', 'num'), this.cbVarSel('group', 'Compare groups', 'any', true), this.cbChoice('kernel', 'Kernel', [['', 'Epanechnikov (Stata’s default)'], ['gaussian', 'Gaussian (R’s default)'], ['biweight', 'Biweight'], ['triangle', 'Triangle'], ['rectangle', 'Rectangle'], ['cosine', 'Cosine'], ['parzen', 'Parzen'], ['epan2', 'Epanechnikov, other form (epan2)']], ''), this.cbText('bw', 'Half-width (blank = Stata’s rule)', 'auto', 120)); if (!c.group) f.push(this.cbCheck('normal', 'Add the normal density (normal)')); }
    else if (['line', 'area', 'panel', 'multiline'].includes(id)) f.push(...this.cbTlFields(id, c));
    else if (['scatterplain', 'smooth', 'hexbin', 'scatter'].includes(id)) { f.push(this.cbVarSel('x', 'Across (X)', 'num'), this.cbVarSel('y', 'Up (Y)', 'num')); if (id !== 'hexbin' && id !== 'scatter') f.push(this.cbVarSel('group', 'Color by', 'any', true)); if (id === 'scatter') f.push(this.cbCheck('labels', 'Label points with')); if (id === 'scatter' && c.labels) f.push(this.cbVarSel('labVar', 'Label variable', 'any')); if (id === 'smooth') f.push(this.cbText('lbw', 'Bandwidth: share of the data in each window (blank = 0.8)', '0.8', 120), this.cbCheck('lmean', 'Running mean instead of a line (mean)')); }
    else if (id === 'matrix' || id === 'corrmap') { const vars = c.vars || [], max = id === 'matrix' ? 6 : 12; f.push(this.tlField('Numeric variables (' + (id === 'matrix' ? '2–6' : '2–12') + ')', this.tlSelect('', [['', vars.length >= max ? 'Maximum reached' : '+ add a variable']].concat(this.cbNumeric().filter(v => !vars.includes(v.name)).map(v => [v.name, v.name])), val => { if (val && vars.length < max) this.cbSet({ vars: [...vars, val] }); }, 'Add a variable'), vars.length ? h('div', { className: 'tl-row' }, vars.map(v => this.tlChip(v + ' ×', true, () => this.cbSet({ vars: vars.filter(x => x !== v) }), { key: v }))) : null)); }
    else if (id === 'heatmap') f.push(this.cbVarSel('x', 'Columns', 'any'), this.cbVarSel('group', 'Rows', 'any'), this.cbVarSel('y', 'Mean of', 'num'));
    else if (id === 'mean' || id === 'proportion') f.push(this.cbVarSel('x', 'Groups', 'any'), this.cbVarSel('y', id === 'mean' ? 'Mean of' : 'Share equal to 1 of (0/1 variable)', 'num'));
    else if (id === 'dumbbell' || id === 'slope') f.push(this.cbVarSel('x', 'Categories', 'any'), this.cbVarSel('lo', 'First value (e.g. 2016)', 'num'), this.cbVarSel('y', 'Second value (e.g. 2020)', 'num'));
    else if (id === 'paired') f.push(this.cbVarSel('x', 'Before', 'num'), this.cbVarSel('y', 'After', 'num'));
    else if (id === 'survival') f.push(this.cbVarSel('x', 'Time to event (0 or more)', 'num'), this.cbVarSel('y', 'Event happened (1) or censored (0)', 'num'), this.cbVarSel('group', 'Compare groups', 'any', true));
    else if (est) {
      const sources = [['columns', 'Estimate columns in the dataset']].concat(['coefficient', 'prediction', 'interaction'].includes(id) ? [['current', 'The regression I just ran']] : []).concat(id === 'modelcompare' ? [['saved', 'Models saved in the regression table']] : []);
      f.push(this.cbChoice('source', 'Results from', sources, 'columns'));
      if ((c.source || 'columns') === 'columns') { const catE = ['coefficient', 'modelcompare', 'marginal', 'conjoint'].includes(id); f.push(this.cbVarSel('x', catE ? 'Term or level' : 'X value', catE ? 'any' : 'num'), this.cbVarSel('y', 'Estimate', 'num'), this.cbVarSel('lo', 'Lower bound', 'num', id === 'conjoint'), this.cbVarSel('hi', 'Upper bound', 'num', id === 'conjoint'), this.cbVarSel('group', id === 'modelcompare' ? 'Model' : 'Group', 'any', true)); if (id === 'conjoint') f.push(this.cbVarSel('attr', 'Attribute (feature)', 'any', true), this.cbChoice('refLine', 'Reference line at', [['0', '0 (AMCE)'], ['0.5', '0.5 (marginal means)']], '0')); }
    }
    const canFacet = !['corrmap', 'matrix', 'paired', 'panel', 'hist', 'box', 'bar', 'dot', 'stack', 'gbox', 'line', 'area', 'multiline', 'scatter', 'pie', 'donut', 'qnorm', 'pnorm', 'ac', 'pac'].includes(id) && !(est && c.source && c.source !== 'columns');
    if (canFacet) f.push(this.cbVarSel('facet', 'One chart per (optional)', 'any', true));
    for (const k of this.cbCatKeys(id, c)) { const el = this.cbCatControl(id, k); if (el) f.push(el); }
    return f;
  }

  cbTlCompute(id, c, w, mask, need, num, lab, roles) {
    const E = this._E, cd = c.y ? this.cbCoded(c.y) : null, st = this.cbTlStat(c, cd), coded = this.cbTlCoded(st);
    need('x'); const tm = this.cbTimeOf(c.x, c), unit = tm.unit, xd = tm.xd, tLab = x => xd ? E.cbDateLab(x, xd) : x, t0 = this.cbTimeBound(c.t0, tm, false, 'From'), t1 = this.cbTimeBound(c.t1, tm, true, 'To'); if (st !== 'count') need('y');
    if (coded && !cd) throw Error('“' + c.y + '” has too many different values to count its answers. Pick a question with a few answers (or value labels), or show the mean of it.');
    const t = tm.t || num(c.x), g = c.group ? lab(c.group) : null, lvAll = c.group ? this.cbLevels(c.group, 400) : [];
    const sel0 = c.group ? (c.sel || []).filter(v => lvAll.includes(v)) : [], sel = c.group ? (sel0.length ? sel0 : lvAll.slice(0, id === 'panel' ? 24 : 10)) : null;
    let outs, drop = null, kept = null, sc = null;
    if (coded) {
      drop = this.cbDropSet(cd, c, st); kept = cd.codes.filter(k => !drop.has(k.key));
      if (!kept.length) throw Error('Every answer of ' + c.y + ' is left out: untick some under “Leave out”.');
      const K = cd.keyArr, keep = new Set(kept.map(k => k.key));
      const ind = (hit, v1) => { const a = new Float64Array(K.length); for (let i = 0; i < K.length; i++) { const k = K[i]; a[i] = k == null || !keep.has(k) ? NaN : hit(k) ? v1 : 0; } return a; };
      if (st === 'each' || st === 'eachn') outs = kept.map(k => ({ name: k.label, a: ind(q => q === k.key, st === 'each' ? 100 : 1), st: st === 'each' ? 'mean' : 'sum' }));
      else if (st === 'one') { const ans = this.cbAns(cd, c, kept); if (!ans.length) throw Error('The answer to show is left out: pick another answer, or untick it under “Leave out”.'); const as = new Set(ans.map(k => k.key)); outs = [{ name: ans.map(k => k.label).join(' + '), a: ind(q => as.has(q), 100), st: 'mean' }]; }
      else { sc = this.cbScore(cd, c, kept); if (sc.sub.length < 2) throw Error('The score needs at least two answers that are not left out.'); outs = [{ name: c.y, a: Float64Array.from(K, k => k == null || !sc.map.has(k) ? NaN : sc.map.get(k)), st: 'mean' }]; }
    } else outs = (st === 'count' ? [null] : [c.y, ...(c.ys || [])].filter(Boolean)).map(yv => ({ name: yv, a: yv ? num(yv) : new Float64Array(t.length), st }));
    const series = []; let n = 0, excl = 0, k = 1;
    // GM26 .70: when no time has both the outcome and the split, say which times each one has (merged surveys)
    const why = () => { const cov = (get, isLab) => { const ys = new Set(); for (let i = 0; i < t.length; i++) { if (mask && !mask[i]) continue; const tv = t[i]; if (!isFinite(tv)) continue; const v = get(i); if (isLab ? (v != null && v !== '') : isFinite(v)) ys.add(tv); } return [...ys].sort((a2, b2) => a2 - b2); }, list = a2 => a2.length ? (a2.length > 12 ? a2.slice(0, 5).map(tLab).join(', ') + ' … ' + a2.slice(-3).map(tLab).join(', ') + ' (' + a2.length + ' ' + unit + 's)' : a2.map(tLab).join(', ')) : 'none';
      const yA = outs[0] && outs[0].name && st !== 'count' ? outs[0].a : null, yc = yA ? cov(i => yA[i], false) : null, gc = g ? cov(i => g[i], true) : null, yv0 = c.y;
      if (yc && gc) { const both = yc.filter(x => gc.includes(x)); if (!both.length) return 'No ' + c.x + ' has both ' + yv0 + ' and ' + c.group + ': ' + yv0 + ' has data in ' + list(yc) + '; ' + c.group + ' in ' + list(gc) + '. Compare by another variable, or by none.'; }
      if (yc && !yc.length) return yv0 + ' has no values with a ' + c.x + ' here.';
      return 'No rows with both a time and an outcome for these selections.'; };
    try {
      // the number giving each answer counts the people represented: the weight as stored, not rescaled to a mean of 1
      const wN = st === 'eachn' && w ? this.cbRawWeight() || w : w;
      outs.forEach(O => { const r = E.cbTimeAgg(t, O.a, g, O.st === 'sum' && coded ? wN : w, mask, { stat: O.st, sel, t0, t1, ci: !!c.ci, alpha: this.alpha(), smooth: c.smooth }); k = r.smooth || 1;
        if (coded) { n = Math.max(n, r.n); excl = Math.max(excl, r.excluded); } else { n += r.n; excl += r.excluded; }
        r.series.forEach(s => series.push(Object.assign({}, s, { key: st === 'each' || st === 'eachn' ? (g ? s.key + ' · ' + O.name : O.name) : outs.length > 1 ? (O.name + (g ? ' · ' + s.key : '')) : s.key, group: s.key, outcome: O.name }))); });
    } catch (e0) { if (/No rows with both a time/.test(e0.message)) throw Error(why()); throw e0; }
    if (!series.length) throw Error(why());
    roles.series = st === 'each' || st === 'eachn' || outs.length > 1 ? null : (c.group || null);
    const pct = st === 'pct' || st === 'each' || st === 'one', ciOn = !!c.ci && ['mean', 'pct', 'each', 'one', 'score'].includes(st);
    const statT = st === 'each' ? '% giving each answer' : st === 'one' ? '% answering ' + outs[0].name : st === 'eachn' ? 'Number giving each answer' : st === 'score' ? 'Mean score of ' + c.y : ({ mean: 'Mean of ', sum: 'Sum of ', pct: '% equal to 1 of ', count: 'Number of rows' }[st] + (st === 'count' ? '' : outs.map(o => o.name).join(', ')));
    // the subtitle says what the 100% is, what was smoothed and how the score runs
    const sub = [], lev = Math.round(100 * (1 - this.alpha()));
    if (coded && st !== 'score') sub.push(drop.size ? 'left out: ' + cd.codes.filter(q => drop.has(q.key)).map(q => q.label).join(', ') : 'all answers, nothing left out');
    if (st === 'score') { const byV = sc.sub.slice().sort((p, q) => sc.map.get(p.key) - sc.map.get(q.key)), a0 = byV[0], a1 = byV[byV.length - 1]; sub.push('mean score, ' + E.numLab(sc.map.get(a0.key)) + ' = ' + a0.label + ' … ' + E.numLab(sc.map.get(a1.key)) + ' = ' + a1.label); if (drop.size) sub.push('left out of the score: ' + cd.codes.filter(q => drop.has(q.key)).map(q => q.label).join(', ')); }
    if (k > 1) sub.push('line: ' + (unit !== 'time' ? k + '-' + unit + ' moving average' : 'moving average of ' + k + ' times') + (c.raw === 'hide' ? '' : ' · dots: single ' + unit + 's'));
    if (ciOn) sub.push('shaded: ' + lev + '% interval');
    if (st === 'score' && c.axis !== 'full') sub.push('axis zoomed (scale runs ' + E.numLab(sc.lo) + '–' + E.numLab(sc.hi) + ')');
    const notes = [];
    if (st === 'mean' && cd && cd.prefer) notes.push('These are means of the codes (' + cd.codes.slice(0, 4).map(q => q.key + ' = ' + q.label).join(', ') + (cd.codes.length > 4 ? ' …' : '') + '): to count the answers, choose Show → “the % giving each answer”' + (cd.ordered ? ' or “the mean score of”' : '') + '.');
    if (st === 'each' || st === 'one') notes.push('Each point is the ' + (w ? 'weighted ' : '') + '% of the people at that ' + unit + ' who gave the answer, out of ' + (drop.size ? 'those whose answer is not left out' : 'everyone who answered') + '.');
    if (st === 'eachn') notes.push('Each point is the ' + (w ? 'number of people represented (the sum of ' + this.state.weightVar + ')' : 'number of rows') + ' giving that answer.');
    if (st === 'score') notes.push('The score is the answer’s code' + (c.rev ? ', reversed so that ' + sc.sub[0].label + ' is highest' : '') + '; answers that are left out are not scored.');
    if (st === 'mean') notes.push('Each point is the ' + (w ? 'weighted ' : '') + 'mean at that ' + unit + '.');
    if (st === 'sum') notes.push('Each point is the ' + (w ? 'weighted ' : '') + 'sum at that ' + unit + '.');
    if (k > 1) notes.push('Smoothed: each point pools the people of that ' + unit + ' with the ' + (k - 1) / 2 + ' before and after (a pooled ' + (['sum', 'count', 'eachn'].includes(st) ? 'total divided by the number of ' + unit + 's' : 'estimate, not an average of the ' + ({ day: 'daily', week: 'weekly', month: 'monthly', quarter: 'quarterly', year: 'yearly' }[unit] || 'single-time') + ' values') + '); hollow points pool fewer ' + unit + 's because the window reaches the first or last one.');
    if (ciOn && w) notes.push('Intervals use the weight as a sampling weight, as Stata’s mean [pw=] and R’s survey::svymean.');
    if (tm.d) { const d = tm.d, how = { day: 'day', week: 'week (Monday to Sunday, labelled by its Monday)', month: 'calendar month', quarter: 'calendar quarter', year: 'calendar year' }[tm.step];
      notes.push(c.x + ' is read as ' + (d.from === 'yyyymmdd' ? 'dates written yyyymmdd' : d.from === 'format' ? 'Stata dates (' + d.fmt + ')' : 'text dates') + ' and counted by ' + how + '.' + (d.invalid ? ' ' + d.invalid.toLocaleString('en-US') + ' value' + (d.invalid === 1 ? '' : 's') + ' could not be read as a date and ' + (d.invalid === 1 ? 'is' : 'are') + ' left out (for example “' + d.bad[0] + '”).' : '') + (d.ambiguous ? ' Dates like 01/02/2020 are read month first.' : '')); }
    notes.push('Lines break where a series has no observation.');
    // build .125: say when the outcome covers only part of the time variable (a question dropped or added between waves),
    // and when points rest on few people
    { const lL = x => xd ? E.cbDateLab(x, xd, 'long') : String(x), xs = series.flatMap(s => s.pts.map(p => p.x)).filter(isFinite);
      let tLo = Infinity, tHi = -Infinity; for (let i = 0; i < t.length; i++) { if (mask && !mask[i]) continue; const v = t[i]; if (isFinite(v)) { if (v < tLo) tLo = v; if (v > tHi) tHi = v; } }
      if (t0 !== '' && isFinite(+t0)) tLo = Math.max(tLo, +t0); if (t1 !== '' && isFinite(+t1)) tHi = Math.min(tHi, +t1);
      if (st !== 'count' && xs.length && isFinite(tLo) && (Math.min(...xs) > tLo || Math.max(...xs) < tHi)) notes.push((c.y || 'The outcome') + ' has values only from ' + lL(Math.min(...xs)) + ' to ' + lL(Math.max(...xs)) + ', while ' + c.x + ' runs from ' + lL(tLo) + ' to ' + lL(tHi) + ': the rows outside have no answer and are left out.');
      if (['mean', 'pct', 'each', 'one', 'score'].includes(st)) { const few = new Map(); series.forEach(s => s.pts.forEach(p => { if (p.n < 30 && (!few.has(p.x) || p.n < few.get(p.x))) few.set(p.x, p.n); }));
        if (few.size) { const ks = [...few.keys()].sort((a2, b2) => a2 - b2), ex = ks.slice(0, 3).map(x => lL(x) + ' (n = ' + few.get(x) + ')').join(', ');
          notes.push((ks.length === 1 ? 'The point for ' + ex + ' rests' : ks.length + ' points rest') + ' on fewer than 30 people' + (ks.length > 1 ? ', for example ' + ex : '') + ': read ' + (ks.length === 1 ? 'it' : 'them') + ' with care' + (tm.d && tm.step !== tm.steps[tm.steps.length - 1] ? ', or choose a longer Time step, which pools more people in each point' : +c.smooth > 1 ? '' : ', or smooth the line') + '.'); } } }
    if (c.group && !(c.sel && c.sel.length) && lvAll.length > sel.length) notes.push('Showing the ' + sel.length + ' most frequent of ' + lvAll.length + ' groups — pick others above.');
    const smoothCols = k > 1, xHead = xd ? ({ day: 'Day', week: 'Week of', month: 'Month', quarter: 'Quarter' }[tm.step] + ' (' + c.x + ')') : c.x, xCell = x => xd ? E.cbDateIso(x, xd) : x;
    const M0 = { type: 'xy', xTime: true, xDate: xd, pct, zero: !(st === 'mean' || st === 'score'), yTitle: statT, xTitle: xd ? c.x + ({ day: ', by day', week: ', by week', month: ', by month', quarter: ', by quarter' }[tm.step]) : tm.d ? c.x + ', by year' : c.x, n, excluded: excl, weighted: !!w, rawDots: k > 1 && c.raw !== 'hide', subtitle: sub.join(' · '),
      headers: ['Series', xHead, statT, 'n'].concat(ciOn ? ['Lower', 'Upper'] : []).concat(smoothCols ? ['Single ' + unit, unit === 'time' ? 'Times pooled' : unit[0].toUpperCase() + unit.slice(1) + 's pooled'] : []), note: notes.join(' ') };
    if (st === 'score' && c.axis === 'full') M0.yr = [sc.lo, sc.hi];
    const mk = ss => Object.assign({}, M0, { series: ss.map(s => Object.assign({}, s, { style: id === 'area' ? 'area' : 'line', band: ciOn && id !== 'area' })), seriesKeys: ss.map(s => s.key), table: ss.flatMap(s => s.pts.map(p => [s.key, xCell(p.x), p.y, p.n].concat(ciOn ? [p.lo, p.hi] : []).concat(smoothCols ? [p.single, p.win] : []))) });
    const autoColors = {}; if (coded) { const greys = ['#A79E8C', '#5D5648', '#C9C0AE', '#8C8372']; cd.codes.filter(q => q.miss).forEach((q, i) => { autoColors[q.label] = greys[i % greys.length]; }); }
    let strip = null;
    if (st === 'score' && drop.size) { // the answers left out of the score, as a % of everyone who answered, each time
      const K = cd.keyArr, outD = cd.codes.filter(q => drop.has(q.key)), ss = [];
      outD.forEach(q => { const a = Float64Array.from(K, x => x == null ? NaN : x === q.key ? 100 : 0); const r = E.cbTimeAgg(t, a, null, w, mask, { stat: 'mean', t0, t1 }); r.series.forEach(s => ss.push(Object.assign({}, s, { key: q.label, style: 'line' }))); });
      if (ss.length) strip = { type: 'xy', xTime: true, xDate: xd, pct: true, zero: true, series: ss, seriesKeys: ss.map(s => s.key), yTitle: '% left out', xTitle: '', n, excluded: 0, weighted: !!w, table: ss.flatMap(s => s.pts.map(p => [s.key, xCell(p.x), p.y, p.n])), headers: ['Left out', xHead, '% of those who answered', 'n'] };
    }
    if (id === 'panel') { if (!c.group) throw Error('Choose the variable that makes one panel per category.'); const groupsP = [...new Set(series.map(s => s.group))]; roles.panels = c.group; roles.series = null; return { models: groupsP.map(gk => Object.assign(mk(series.filter(s => s.group === gk).map(s => Object.assign({}, s, { key: s.outcome || 'All' }))), { panel: gk })), data: null, roles, sel, levels: lvAll, strip, autoColors }; }
    let ss = series; if (id === 'area' && (st === 'sum' || st === 'count' || st === 'each' || st === 'eachn')) ss = E.cbStackSeries(series);
    return { models: [mk(ss)], data: null, roles, sel, levels: lvAll, strip, autoColors };
  }
  // compute the chart model(s) — memoized on everything that changes the numbers, so restyling is instant
  cbBuild(id) {
    const S = this.state, E = this._E, c = this.cbC(), w = this.wRawArr(), mask = this.mask();   // build .117: weighted counts and sums in the weights' units
    const dataKey = JSON.stringify([id, ['x', 'y', 'group', 'facet', 'lo', 'hi', 'vars', 'stat', 'sel', 'ys', 't0', 't1', 'tstep', 'ci', 'ans', 'drop', 'smooth', 'raw', 'rev', 'axis', 'order', 'neutral', 'sort', 'other', 'missing', 'bins', 'points', 'source', 'attr', 'refLine', 'labVar', 'labels', 'grp', 'discrete', 'width', 'start', 'curve', 'kernel', 'bw', 'normal', 'npts', 'tw', 'lbw', 'lmean', 'noweight', 'lags', 'level', 'yw'].map(k => c[k]), S.weightVar, this.filterSig(), S.dver || 0, this.alpha()]);
    return this.memo('cb|' + dataKey, () => {
      // build .117: labelled codes keep their code order in bars, stacks and Likert charts
      const vl = this._raw.vlabs || {}, rank = new Map(); ['x', 'group', 'y', 'facet'].forEach(k => { const v = c[k], L = v && vl[v]; if (L) for (const [code, lab] of (L instanceof Map ? L.entries() : L)) { const n = Number(code); if (isFinite(n) && !rank.has(String(lab))) rank.set(String(lab), n); } });
      E.cbSetRank(rank); try { return this.cbCompute(id, c, w, mask); } finally { E.cbSetRank(null); }
    });
  }
  cbCompute(id, c, w, mask) {
    const E = this._E, need = (...ks) => { for (const k of ks) if (!c[k] || !this.effMeta(c[k])) throw Error('Choose the variables above to draw the chart.'); };
    const num = v => { const nv = v ? this.numVals(v) : null; if (!nv) throw Error('“' + v + '” is not a number variable.'); return nv.a; };
    const lab = v => this.cbCatLab(v, c, this.cbCatCap(id, v, c));
    const roles = { series: null, cats: null, panels: null };
    const crit = df => E.ttCritical(this.alpha(), df);
    const prep = (kind, o) => E.csPrepare(kind, Object.assign({ mask, w }, o));
    // pies and donuts: one panel per category of the split variable, one legend
    if (id === 'pie' || id === 'donut') { need('x'); const d = prep(id, { x: lab(c.x), facet: c.facet ? lab(c.facet) : [], missing: !!c.missing, facetRequired: !!c.facet }); roles.series = c.x; roles.panels = c.facet || null; return { models: [E.cbModel(id, d, { sort: c.sort, other: +c.other || 0 })], data: d, roles }; }
    if (id === 'bar' || id === 'dot') { need('x'); const st = c.stat || 'count'; if (st === 'mean' || st === 'sum') need('y'); const lx = lab(c.x), a = E.cbAggCat(lx, null, st === 'mean' || st === 'sum' ? num(c.y) : null, w, mask, { stat: st, catOrder: this.cbCodeOrder(c.x, lx) }); roles.cats = c.x;
      return { models: [{ type: 'cat', mode: id === 'dot' ? 'dot' : 'single', colorBy: 'cat', cats: a.cats, series: ['All'], seriesKeys: ['All'], vals: a.vals, pct: a.pct, table: a.table, headers: ['Category', st, 'n'], n: a.n, excluded: a.excluded, weighted: !!w }], data: a, roles }; }
    if (['groupbar', 'stackcount', 'stack', 'likert'].includes(id)) { need('x', 'y'); const kind = id === 'stack' ? 'stackcount' : id, d = prep(kind, { x: lab(c.x), y: lab(c.y), facet: c.facet ? lab(c.facet) : [], facetRequired: !!c.facet }); roles.cats = c.x; roles.series = c.y; roles.panels = c.facet || null;
      return { models: this.cbPanels(d, rr => E.cbModel(kind, rr, { stat: id === 'stack' ? 'percent' : c.stat, order: c.order, neutral: c.neutral })), data: d, roles }; }
    if (id === 'hist' || id === 'box') { need('x'); const d = E.descNum(this.nvA(c.x), w); if (!(d.n >= 2)) throw Error('Not enough valid values.'); roles.series = null;
      if (id === 'box') return { models: [{ type: 'box', groups: [E.cbBoxStats(c.x, d)], seriesKeys: [c.x], xTitle: c.x, n: d.n, excluded: d.missing, table: [[c.x, d.n, d.mn, d.q1, d.med, d.q3, d.mx, d.mean]], headers: ['Variable', 'n', 'Min', 'Q1', 'Median', 'Q3', 'Max', 'Mean'], note: 'Box = middle half of the values (Q1 to Q3); line = median; diamond = mean; whiskers reach 1.5 × the box length.' }], data: d, roles };
      // build .133: Stata's histogram heights: density (its default), fraction, percent or frequency
      // build .146: Stata's bars (its default number, discrete, width(), start()), and histogram, normal / kdensity: the
      // normal density (the data's mean and sd) and the kernel density (twoway kdensity: Epanechnikov, 300 points over the
      // data's range), each scaled to the bars' heights (× width for fractions, × 100 × width for percents, × N × width for counts)
      const bins = E.cbHistBins(d, +c.bins || 0, { discrete: c.discrete === 'yes' ? true : c.discrete === 'no' ? false : undefined, width: c.width, start: c.start }), spec = bins.spec, st = c.stat || 'count', pct = st === 'percent', tot = bins.reduce((t, b) => t + b.c, 0);
      bins.forEach(b => { b.c = st === 'percent' ? 100 * b.c / tot : st === 'fraction' ? b.c / tot : st === 'density' ? b.c / (tot * ((b.b - b.a) || 1)) : b.c; });
      const yT = { percent: 'Percent', fraction: 'Fraction', density: 'Density' }[st] || (w ? 'Weighted count' : 'Frequency');
      const scale = st === 'density' ? 1 : st === 'fraction' ? spec.width : st === 'percent' ? 100 * spec.width : tot * spec.width, series = [], cv = c.curve || '';
      if (cv === 'normal' || cv === 'both') series.push({ key: 'Normal density', pts: E.cbNormalPts(d.mean, d.sd, E.cbGrid(bins[0].a, bins[bins.length - 1].b, 300), scale), style: 'line', markers: false });
      let kdeH = null; if (cv === 'kdensity' || cv === 'both') { const k = E.cbKdeStata(E.cbWStats(d.xs, w ? d.ws : null), { n: 300 }); kdeH = k.h; series.push({ key: 'Kernel density', pts: k.pts.map(q => ({ x: q.x, y: q.y * scale })), style: 'line', markers: false }); }
      const f6 = v => String(+(+v).toPrecision(8)), how = spec.discrete ? 'One bar per value (discrete), ' + f6(spec.width) + ' wide, from ' + f6(spec.start) : spec.k + ' bars ' + f6(spec.width) + ' wide from ' + f6(spec.start) + (spec.rule ? ' (Stata’s rule: min(√N, 10·log₁₀N) bars)' : '');
      return { models: [{ type: 'xy', bins, series, seriesKeys: ['All', ...series.map(q => q.key)], binSpec: spec, kdeH, zero: true, pct, xTitle: c.x, yTitle: yT, n: d.n, excluded: d.missing, table: bins.map(b => [b.a, b.b, b.c]), headers: ['From', 'To', yT], note: how + '. A value on an edge counts in the bar to its right.' + (series.length ? ' The curve' + (series.length > 1 ? 's are' : ' is') + ' scaled to the bars, as Stata’s histogram, ' + (cv === 'both' ? 'normal kdensity' : cv) + ' draws ' + (series.length > 1 ? 'them' : 'it') + '.' : '') }], data: d, roles }; }
    // build .146: qnorm and pnorm ([R] Diagnostic plots), with the 45-degree line
    if (id === 'qnorm' || id === 'pnorm') { need('x'); const D = E.gmLib.dist, q = E.cbQnormPts(this.nvA(c.x), p => D.qnorm(p), z => D.pnorm(z), id); roles.series = null;
      const stride = Math.max(1, Math.ceil(q.pts.length / 4000)), pts = q.pts.filter((p, i) => i % stride === 0 || i === q.pts.length - 1).map(p => ({ x: p.x, y: p.y, k: 'All', t: (id === 'qnorm' ? 'Inverse Normal ' : 'P[i] ') + E.cbFmt(p.x) + ' · ' + E.cbFmt(p.y) }));
      const lo = id === 'qnorm' ? Math.min(pts[0].x, pts[0].y) : 0, hi = id === 'qnorm' ? Math.max(pts[pts.length - 1].x, pts[pts.length - 1].y) : 1;
      return { models: [{ type: 'xy', points: pts, series: [{ key: '45-degree line', pts: [{ x: lo, y: lo }, { x: hi, y: hi }], style: 'fit' }], seriesKeys: ['All'], xTitle: id === 'qnorm' ? 'Inverse Normal' : 'Empirical P[i] = i/(N+1)', yTitle: id === 'qnorm' ? c.x : 'Normal F[(' + c.x + '-m)/s]', n: q.n, excluded: 0, table: q.pts.map((p, i) => [i + 1, p.x, p.y]), headers: ['i', id === 'qnorm' ? 'Inverse Normal' : 'P[i] = i/(N+1)', id === 'qnorm' ? c.x : 'Normal F'], note: id === 'qnorm' ? 'Each value, sorted, against the normal quantile with the same mean (' + E.cbFmt(q.mean) + ') and SD (' + E.cbFmt(q.sd) + '): Φ⁻¹(i/(N+1)). On the line = normal; bends at the ends = heavier or lighter tails.' : 'The normal probability of each value, Φ((x − mean)/SD), against i/(N+1). It is most sensitive in the middle of the distribution; qnorm shows the tails.' }], data: q, roles }; }
    // build .146: ac and pac ([TS] corrgram): spikes with Bartlett's MA(q) bands (ac) or ±z/√n (pac), on the tsset order
    if (id === 'ac' || id === 'pac') { need('x'); const x = this.cbTsValues(c.x), n = x.length; roles.series = null;
      let K = +c.lags > 0 ? Math.round(+c.lags) : Math.min(Math.floor(n / 2) - 2, 40); if (K > n - 1) K = n - 1; if (!(K >= 1)) throw Error('Too few observations (' + n + ') for autocorrelations.');
      const r = this.ctAcf(x, K, id === 'pac' && !!c.yw), lvl = +c.level > 0 && +c.level < 100 ? +c.level : +(100 * (1 - this.alpha())).toFixed(4), z = E.gmLib.dist.qnorm(1 - (1 - lvl / 100) / 2);
      const vals = id === 'ac' ? r.ac : r.pac; let cum = 0; const se = vals.map((_, i) => { if (id === 'pac') return 1 / Math.sqrt(n); const v = Math.sqrt((1 + 2 * cum) / n); cum += r.ac[i] ** 2; return v; });
      const series = [{ key: 'band', band: true, pts: vals.map((_, i) => ({ x: i + 1, y: 0, lo: -z * se[i], hi: z * se[i] })) }, { key: c.x, pts: vals.map((v, i) => ({ x: i + 1, y: v, lo: 0, hi: v })).filter(p => Number.isFinite(p.y)), ciBars: true }];
      return { models: [{ type: 'xy', series, seriesKeys: [c.x], xr: [0, K], xTitle: 'Lag', yTitle: (id === 'ac' ? 'Autocorrelations of ' : 'Partial autocorrelations of ') + c.x, subtitle: id === 'ac' ? 'Bartlett’s formula for MA(q) ' + lvl + '% confidence bands' : lvl + '% Confidence bands [se = 1/sqrt(n)]', n, excluded: 0, table: vals.map((v, i) => [i + 1, v, -z * se[i], z * se[i]]), headers: ['Lag', id === 'ac' ? 'AC' : 'PAC', 'Band from', 'Band to'], note: id === 'ac' ? 'Autocorrelation at each lag (R(v)/R(0)); the band is ± z × √((1 + 2·Σ earlier AC²)/n), Bartlett’s formula.' : (c.yw ? 'Yule–Walker' : 'Regression-based (Stata’s default)') + ' partial autocorrelations; the band is ± z/√n.' }], data: null, roles }; }
    if (id === 'gbox') { need('x', 'y'); const G = E.groupsOf(lab(c.x), this.nvA(c.y), w, 40), L = G.levels.filter(g => g.n >= 2 && isFinite(g.sd)).sort((a, b) => E.cbNatural(a.label, b.label)); if (L.length < 1) throw Error('Need at least one group with 2 or more values.'); roles.series = c.x;
      return { models: [{ type: 'box', groups: L.map(g => E.cbBoxStats(String(g.label), g)), seriesKeys: L.map(g => String(g.label)), showN: true, yTitle: c.y, xTitle: c.x, n: L.reduce((t, g) => t + g.n, 0), excluded: 0, table: L.map(g => [g.label, g.n, g.q1, g.med, g.q3, g.mean]), headers: ['Group', 'n', 'Q1', 'Median', 'Q3', 'Mean'], note: [G.capped ? 'Showing the 40 largest of ' + G.totalLevels + ' groups.' : '', (() => { const dr = G.levels.filter(g => !(g.n >= 2 && isFinite(g.sd))); return dr.length ? (dr.length === 1 ? 'Not drawn: "' + dr[0].label + '" has a single value.' : 'Not drawn: ' + dr.length + ' groups with a single value (' + dr.slice(0, 4).map(g => g.label).join(', ') + (dr.length > 4 ? '…' : '') + ').') : ''; })()].filter(Boolean).join(' ') }], data: G, roles }; }   /* build .117: dropped groups are named */
    if (['line', 'area', 'panel', 'multiline'].includes(id)) return this.cbTlCompute(id, c, w, mask, need, num, lab, roles);
    if (id === 'scatter') {
      need('x', 'y'); const cr = this.bgMemo('pcorr|' + c.x + '|' + c.y, 'corr', () => [this.nvA(c.x), this.nvA(c.y), w], 'Computing the scatterplot');
      if (cr.pending) return { pending: true }; if (cr.error) throw Error(cr.error);
      const stride = Math.max(1, Math.ceil(cr.xs.length / 4000)), pts = [], labs = c.labels && c.labVar ? (this.groupLab(c.labVar) || []) : null;
      for (let i = 0; i < cr.xs.length; i += stride) pts.push({ x: cr.xs[i], y: cr.ys[i], k: 'All' });
      const xr = [Math.min(...cr.xs), Math.max(...cr.xs)];
      const M = { type: 'xy', points: pts, series: [{ key: 'Fitted line', pts: xr.map(x => ({ x, y: cr.fit.icept + cr.fit.slope * x })), style: 'fit' }], seriesKeys: ['All'], xTitle: c.x, yTitle: c.y, subtitle: 'r = ' + cr.pearson.r.toFixed(2) + ' · n = ' + cr.n.toLocaleString('en-US') + ' · fitted line: ' + c.y + ' = ' + E.cbFmt(cr.fit.icept) + (cr.fit.slope >= 0 ? ' + ' : ' − ') + E.cbFmt(Math.abs(cr.fit.slope)) + ' × ' + c.x, n: cr.n, excluded: 0, weighted: !!w, table: [['Pearson r', cr.pearson.r], ['Spearman rho', cr.spearman.r], ['Slope', cr.fit.slope], ['Intercept', cr.fit.icept], ['n', cr.n]], headers: ['Statistic', 'Value'], note: stride > 1 ? 'Showing ' + pts.length.toLocaleString('en-US') + ' of ' + cr.n.toLocaleString('en-US') + ' points; r and the line use all of them.' : '' };
      if (labs) { const xa = this.nvA(c.x), ya = this.nvA(c.y); M.points = []; for (let i = 0; i < xa.length && M.points.length < 400; i++) if (isFinite(xa[i]) && isFinite(ya[i]) && (!mask || mask[i])) M.points.push({ x: xa[i], y: ya[i], k: 'All', lab: labs[i] == null ? '' : String(labs[i]), t: labs[i] == null ? '' : String(labs[i]) }); M.pointLabels = true; }
      return { models: [M], data: cr, roles };
    }
    if (id === 'matrix') {
      const vars = (c.vars || []).filter(v => this.numVals(v)); if (vars.length < 2) throw Error('Add at least two number variables.');
      const arrs = vars.map(v => this.numVals(v).a), cm = E.corrMatrix(arrs, w), ranges = arrs.map(a => { let lo = Infinity, hi = -Infinity; for (const v of a) if (isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; });
      const cells = vars.map((_, i) => vars.map((__, j) => { if (i === j) return null; if (i > j) { const pts = [], n = arrs[0].length, st = Math.max(1, Math.ceil(n / 600)); for (let r = 0; r < n; r += st) if (isFinite(arrs[j][r]) && isFinite(arrs[i][r])) pts.push([arrs[j][r], arrs[i][r]]); return { pts }; } const q = cm[i][j] || cm[j][i]; return q ? { r: q.r, n: q.n } : null; }));
      return { models: [{ type: 'matrix', vars, cells, ranges, seriesKeys: ['All'], n: arrs[0].length, excluded: 0, table: vars.flatMap((v, i) => vars.map((u, j) => i < j && cells[i][j] ? [v, u, cells[i][j].r, cells[i][j].n] : null).filter(Boolean)), headers: ['Variable', 'Variable', 'r', 'n'], note: 'Below the diagonal: scatterplots (up to 600 points each). Above: Pearson correlations.' }], data: null, roles };
    }
    if (id === 'corrmap') {
      const vars = (c.vars || []).filter(v => this.numVals(v)); if (vars.length < 2) throw Error('Add at least two number variables.');
      const m = E.corrMatrix(vars.map(v => this.numVals(v).a), w), rows = []; vars.forEach((vi, i) => vars.forEach((vj, j) => { const q = i === j ? { r: 1, n: null } : (m[i][j] || m[j][i]); if (q && isFinite(q.r)) rows.push({ x: vj, g: vi, y: q.r, w: 1, n: q.n }); }));
      return { models: [E.cbModel('corrmap', { rows, n: this._raw.n, excluded: 0 }, {})], data: null, roles };
    }
    if (['coefficient', 'modelcompare', 'prediction', 'marginal', 'interaction', 'event', 'conjoint'].includes(id)) {
      const d = this.cbEstimates(id, c); roles.series = c.group || null; roles.cats = ['coefficient', 'modelcompare', 'marginal'].includes(id) ? (c.source && c.source !== 'columns' ? null : c.x) : null;
      if (id === 'conjoint') { if (c.attr) { const al = this.groupLab(c.attr) || []; d.rows.forEach(r => { r.a = al[r.i] == null ? '' : String(al[r.i]); }); } return { models: [E.cbConjoint(d, { refLine: +(c.refLine || 0), xmin: c.xmin, xmax: c.xmax, ylabel: c.ylabel, font: { s: 11, m: 12, l: 14 }[c.text] || 12 })], data: d, roles }; }
      return { models: [E.cbModel(d.kind || id, d, {})], data: d, roles };
    }
    // the remaining chart-suite pages: same preparation as before (weights, subgroup, facets)
    const catX = ['violin', 'mean', 'proportion', 'dumbbell', 'slope', 'heatmap'].includes(id);
    const needs = { density: ['x'], violin: ['x', 'y'], mean: ['x', 'y'], proportion: ['x', 'y'], dumbbell: ['x', 'lo', 'y'], slope: ['x', 'lo', 'y'], paired: ['x', 'y'], heatmap: ['x', 'group', 'y'], scatterplain: ['x', 'y'], smooth: ['x', 'y'], hexbin: ['x', 'y'], survival: ['x', 'y'] }[id] || ['x'];
    need(...needs);
    const getN = k => c[k] ? num(c[k]) : [];
    const d = prep(id, { x: catX ? lab(c.x) : getN('x'), y: getN('y'), lo: getN('lo'), g: c.group ? lab(c.group) : [], facet: c.facet ? lab(c.facet) : [], groupRequired: !!c.group, facetRequired: !!c.facet, w: ['survival', 'paired'].includes(id) ? null : w });   // build .117: means and proportions are weighted (Stata's mean / proportion [pw] intervals)
    roles.panels = c.facet || null;
    if (['density', 'scatterplain', 'smooth', 'survival'].includes(id)) roles.series = c.group || null;
    if (id === 'violin') roles.series = c.x; if (id === 'slope') roles.series = c.x; if (id === 'heatmap') { roles.cats = c.x; roles.series = c.group; roles.rows = c.group; }
    if (['mean', 'proportion', 'dumbbell'].includes(id)) roles.cats = c.x;
    const models = this.cbPanels(d, rr => E.cbModel(id, rr, { critical: crit, points: !!c.points, lo: c.lo, y: c.y, x: c.x, firstLabel: c.lo, secondLabel: c.y, grouped: !!c.group, tw: !!c.tw, kernel: c.kernel, bw: c.bw, normal: !!c.normal && !c.group, npts: c.npts, nobs: this._raw ? this._raw.n : 0, lbw: c.lbw, lmean: !!c.lmean, noweight: !!c.noweight }));
    if (id === 'heatmap') models.forEach(m => { m.xTitle = c.x; m.yTitle = c.group; m.valueTitle = 'Mean of ' + c.y; });
    return { models, data: d, roles };
  }
  // build .146: the series ac and pac draw: the tsset time order, the page's rows, no gaps (as corrgram here)
  cbTsValues(v) {
    const I = this.ctIndex(); if (I.ts.u) throw Error('ac and pac draw one time series; the data are tsset with a panel variable.');
    if (I.rep) throw Error('repeated time values in sample');
    const a = this.nvA(v), rows = []; for (let i = 0; i < I.N; i++) if (Number.isFinite(I.ta[i]) && Number.isFinite(a[i])) rows.push(i);
    rows.sort((p, q) => I.ta[p] - I.ta[q]); if (rows.length < 4) throw Error('Not enough observations.');
    for (let k = 1; k < rows.length; k++) if (I.ta[rows[k]] - I.ta[rows[k - 1]] > I.ts.d * 1.0000001) throw Error('The series has gaps in time (missing periods or rows left out); ac and pac need it without gaps here.');
    return Float64Array.from(rows, i => a[i]);
  }
  cbPanels(d, fn) {
    if (!d.panels || d.panels.size <= 1) return [fn(d)];
    return [...d.panels].map(([panel, rr]) => Object.assign(fn(Object.assign({}, d, { rows: rr, n: rr.length, panels: null })), { panel }));
  }
  // model results: from estimate columns, the current regression, or saved models (as the chart suite did)
  cbEstimates(id, c) {
    const S = this.state, E = this._E, src = c.source || 'columns';
    if (src === 'current') {
      const snap = this._csModel; if (!snap || snap.spec !== this.regSpec() || snap.dver !== (S.dver || 0) || snap.data !== this.dataSig()) throw Error('Run the current specification in Tests → Regression first.');
      if (id === 'coefficient') { const crit = E.ttCritical(this.alpha(), snap.model.dfR || snap.model.n - 1); const rows = snap.model.coefs.filter(q => q.term !== '(constant)').map((q, i) => ({ x: (this.regLab || this.termLab).call(this, q.term), y: q.b, lo: q.b - crit * q.se, hi: q.b + crit * q.se, g: 'Current model', w: 1, i })); return { rows, n: snap.model.n, excluded: 0, panels: new Map([['All', rows]]) }; }
      const mg = this._csMargins; if (!mg || mg.spec !== snap.spec || mg.dver !== snap.dver) throw Error('Generate predictions in Tests → Regression first, then come back here.');
      if (id === 'interaction' && !mg.by) throw Error('Pick a grouping variable in the regression predictions to show an interaction.');
      const rows = mg.result.series.flatMap(s => s.pts.map((p, i) => ({ x: p.x, y: p.y, lo: p.lo, hi: p.hi, g: s.label || 'Prediction', w: 1, i })));
      return { rows, n: snap.model.n, excluded: 0, panels: new Map([['All', rows]]), kind: mg.result.xCat ? 'coefficient' : null };
    }
    if (src === 'saved') {
      const models = S.regTab || []; if (!models.length) throw Error('Add models to the regression table in Tests → Regression first.');
      if (new Set(models.map(m => m.mdl)).size > 1) throw Error('Compare models from the same model family, or import estimates on a common scale.');
      const rows = models.flatMap((m, mi) => m.rows.filter(q => !q.tail).map((q, i) => { const z = E.ttCritical(this.alpha(), m.df || 1e9); return { x: this.termLab ? this.termLab(q.term) : q.term, y: q.b, lo: q.b - z * q.se, hi: q.b + z * q.se, g: m.name || 'Model ' + (mi + 1), w: 1, i }; })).filter(r => isFinite(r.y) && isFinite(r.lo) && isFinite(r.hi));
      return { rows, n: rows.length, excluded: 0, panels: new Map([['All', rows]]) };
    }
    const catE = ['coefficient', 'modelcompare', 'marginal', 'conjoint'].includes(id);
    for (const k of id === 'conjoint' ? ['x', 'y'] : ['x', 'y', 'lo', 'hi']) if (!c[k] || !this.effMeta(c[k])) throw Error('Choose the variables above to draw the chart.');
    const get = (k, cat) => c[k] ? (cat ? this.groupLab(c[k]) : (this.numVals(c[k]) || {}).a) : [];
    return E.csPrepare(id, { x: get('x', catE), y: get('y'), lo: get('lo') || [], hi: get('hi') || [], g: c.group ? this.groupLab(c.group) : [], mask: this.mask(), groupRequired: !!c.group });
  }

  // names and colors: shared by variable (value labels for number codes), or kept with this chart
  cbNameMap(v) { return v ? Object.assign({}, (this.state.cbNames || {})[v] || {}) : {}; }
  cbColorMap(v) { return v ? Object.assign({}, (this.state.cbColors || {})[v] || {}) : {}; }
  cbRename(v, key, name, everywhere) {
    name = String(name || '').trim(); const raw = this._raw, c = this.cbC();
    if (!v || !everywhere) { this.cbSet(cc => ({ names: Object.assign({}, cc.names, { [key]: name }) })); return; }
    const idx = this.colIdx(v), col = idx >= 0 ? raw.cols[idx] : null;
    if (col && col.k === 'n' && name) {
      let code = Number(key); const vm = raw.vlabs && raw.vlabs[v];
      if (!isFinite(code)) { const R = this._E.labRev(raw, v); if (R.has(String(key))) code = Number(R.get(String(key))); }
      if (isFinite(code)) {
        this.snap('label ' + v); raw.vlabs = raw.vlabs || {}; const mp = new Map(vm instanceof Map ? vm : []); mp.set(code, name); raw.vlabs[v] = mp; this.rememberLabels([v]); this.clearMemo();
        // keep this category's color under its new name
        this.setState(s => { const cm = Object.assign({}, (s.cbColors || {})[v] || {}); if (cm[key]) { cm[name] = cm[key]; delete cm[key]; } return { dver: (s.dver || 0) + 1, cbColors: Object.assign({}, s.cbColors, { [v]: cm }) }; });
        this.stataLog('label define ' + v + '_lb ' + code + ' "' + name.replace(/"/g, "'") + '", modify'); this.stataLog('label values ' + v + ' ' + v + '_lb');
        return;
      }
    }
    this.setState(s => ({ cbNames: Object.assign({}, s.cbNames, { [v]: Object.assign({}, (s.cbNames || {})[v] || {}, { [key]: name }) }) }));
  }
  cbRecolor(v, key, hex) {
    if (!v) { this.cbSet(cc => ({ colors: Object.assign({}, cc.colors, { [key]: hex }) })); return; }
    this.setState(s => ({ cbColors: Object.assign({}, s.cbColors, { [v]: Object.assign({}, (s.cbColors || {})[v] || {}, { [key]: hex }) }) }));
  }
  cbOptions(id, res, c) {
    const S = this.state, E = this._E, roles = res.roles || {}, pal = E.CB_PALETTES[c.palette || this.gmCbPal()] || E.CB_PALETTES.sendero;
    const pal2 = c.palette ? pal : [S.chartColor || pal[0], ...pal.filter(x => x.toLowerCase() !== String(S.chartColor || pal[0]).toLowerCase())];
    const merge = (v, own) => Object.assign({}, this.cbNameMap(v), own || {});
    const statT = { count: 'Number of rows', percent: '% of rows', mean: 'Mean of ' + (c.y || ''), sum: 'Sum of ' + (c.y || '') }[c.stat || 'count'];
    const auto = this.cbAutoTitle(id, c);
    const src = [];
    const m0 = (res.models || [])[0] || {};
    if (m0.n != null) src.push('n = ' + Number(m0.n).toLocaleString('en-US') + (m0.excluded ? ' (' + Number(m0.excluded).toLocaleString('en-US') + ' left out)' : ''));
    if (S.weightVar && this.wArr() && !['survival', 'paired'].includes(id)) src.push('weighted by ' + S.weightVar);   // build .117: only charts that use the weight say so
    const cs = this.conds(); if (cs.length) src.push('rows: ' + cs.map(q => this.condLabel(q)).join(' & '));
    if (S.fileName) src.unshift(String(S.fileName).replace(/\.[^.]+$/, ''));
    return {
      title: c.title != null && c.title !== '' ? c.title : auto, subtitle: c.subtitle || undefined, source: c.source2 != null && c.source2 !== '' ? c.source2 : src.join(' · '),
      xTitle: c.xlabel ? c.xlabel : undefined, yTitle: c.ylabel ? c.ylabel : (id === 'bar' || id === 'dot' ? statT : undefined), description: c.description || '',
      names: Object.assign({}, merge(roles.series, null), c.names || {}), catNames: Object.assign({}, merge(roles.cats, null), c.names || {}), panelNames: Object.assign({}, merge(roles.panels, null), c.names || {}),
      colors: Object.assign({}, res.autoColors || {}, this.cbColorMap(roles.series), c.colors || {}), catColors: Object.assign({}, this.cbColorMap(roles.cats), c.colors || {}),
      palette: pal2, highlight: c.highlight || '', eachColor: !!c.eachColor, patterns: !!c.patterns,
      values: c.values || 'none', valueKeys: c.valueKeys || null, fmt: c.fmt || 'auto', decimals: c.decimals === '' || c.decimals == null ? null : +c.decimals,
      legend: c.legend || 'auto', size: c.size || 'auto', text: c.text || (c.font ? (+c.font <= 11 ? 's' : +c.font >= 14 ? 'l' : 'm') : 'm'), zero: c.zero === '1' || c.zero === true ? true : c.zero === '0' || c.zero === false ? false : undefined, log: !!c.log, grid: c.grid !== false,
      xmin: c.xmin, xmax: c.xmax, xStep: c.xstep, ymin: c.ymin, ymax: c.ymax, sort: c.barSort || 'none', horizontal: c.horizontal || 'auto', everyX: c.everyX === '1' || c.everyX === true ? true : undefined,
      lineWidth: c.lineWidth || 'normal', markers: c.markers !== false, dashes: Object.assign({}, ((S.cbDash || {})[roles.series || ''] || {}), c.dashes || {}), sliceLabels: c.sliceLabels || (['count', 'both'].includes(c.labels) ? c.labels : undefined)
    };
  }
  cbAutoTitle(id, c) {
    const st = c.stat || (['line', 'area', 'panel', 'multiline'].includes(id) ? 'mean' : 'count'), y = [c.y, ...(c.ys || [])].filter(Boolean).join(', ');
    if (id === 'pie' || id === 'donut') return 'Share of ' + (c.x || '…') + (c.facet ? ' by ' + c.facet : '');
    if (id === 'bar' || id === 'dot') return ({ count: 'Number of rows', percent: '% of rows', mean: 'Mean of ' + (c.y || '…'), sum: 'Sum of ' + (c.y || '…') }[st]) + ' by ' + (c.x || '…');
    if (['groupbar', 'stackcount', 'stack', 'likert'].includes(id)) return (c.y || '…') + ' by ' + (c.x || '…');
    if (['line', 'area', 'panel', 'multiline'].includes(id)) { const cd = c.y && !c.stat ? this.cbCoded(c.y) : null, s2 = this.cbTlStat(c, cd), lb = c.y ? (this.effMeta(c.y) || {}).label : '', q = lb ? String(lb) : (y || '…'), xw = c.x ? (this.cbDateOf(c.x) ? this.cbTimeOf(c.x, c).unit : c.x) : '…';   // build .125: dates by their step (“, by week”)
      if (this.cbTlCoded(s2)) return (s2 === 'score' ? 'Mean score: ' : s2 === 'eachn' ? 'Number giving each answer: ' : s2 === 'one' ? '% answering ' + this.cbOneName(c) + ': ' : '') + q + ', by ' + xw + (c.group ? ' and ' + c.group : '');
      return ({ mean: 'Mean of ', sum: 'Sum of ', pct: '% equal to 1 of ', count: 'Number of rows' }[s2]) + (s2 === 'count' ? '' : y || '…') + ' by ' + xw + (c.group ? ' and ' + c.group : ''); }
    if (id === 'hist' || id === 'box') return 'Distribution of ' + (c.x || '…');
    if (id === 'qnorm') return 'Normal quantile plot of ' + (c.x || '…'); if (id === 'pnorm') return 'Normal probability plot of ' + (c.x || '…');
    if (id === 'ac') return 'Autocorrelations of ' + (c.x || '…'); if (id === 'pac') return 'Partial autocorrelations of ' + (c.x || '…');
    if (['gbox', 'violin', 'mean', 'proportion'].includes(id)) return (id === 'proportion' ? '% equal to 1 of ' : id === 'mean' ? 'Mean of ' : '') + (c.y || '…') + ' by ' + (c.x || '…');
    if (['scatter', 'scatterplain', 'smooth', 'hexbin'].includes(id)) return (c.y || '…') + ' and ' + (c.x || '…');
    if (id === 'density') return 'Distribution of ' + (c.x || '…') + (c.group ? ' by ' + c.group : '');
    if (id === 'dumbbell' || id === 'slope') return (c.lo || '…') + ' and ' + (c.y || '…') + ' by ' + (c.x || '…');
    if (id === 'heatmap') return 'Mean of ' + (c.y || '…') + ' by ' + (c.x || '…') + ' and ' + (c.group || '…');
    return this._E.cbTitleOf(id);
  }

  // ---- the page
  cbRender() {
    const h = React.createElement, S = this.state, E = this._E, id = S.plotKind, fam = E.cbFamilyOf(id), c = this.cbC(), kindId = id === 'multiline' ? 'line' : id;
    const top = h('div', { className: 'cb-top' },
      h('button', { type: 'button', className: 'tl-link', onClick: () => this.csOpen('__gallery') }, '← All charts'),
      this.cbIcon(fam.icon, 40), h('h2', null, fam.q),
      h('div', { className: 'tl-row cb-kinds', role: 'group', 'aria-label': 'Chart type' }, fam.kinds.filter(k => !['map', 'geomap'].includes(k[0])).map(([k, t]) => this.tlChip(t, k === kindId, () => this.cbSwitch(k), { key: k }))));
    // GM26 .70: 1 the variables (searchable boxes: type part of a name or of its label), 2 the chart, 3 customize
    const fields = h('section', { className: 'tl-panel cb-data' }, h('div', { className: 'tl-ptitle' }, h('h3', null, '1 · Variables'), h('span', null, (fam.d ? fam.d + ' ' : '') + 'Type part of a name or a label to find a variable.')), h('div', { className: 'cb-fields' }, ...this.cbFields(id)));
    let res = null, err = '';
    try { res = this.cbBuild(id); } catch (e) { err = e.message; }
    let chart;
    if (err) chart = h('section', { className: 'tl-panel cb-chart' }, this.tlBanner(/Choose the variables|Pick a|Add at least/.test(err) ? 'info' : 'warn', err));
    else if (res.pending) chart = h('section', { className: 'tl-panel cb-chart' }, this.tlPending('Computing in the background'));
    else {
      let o; try { o = this.cbOptions(id, res, c); } catch (e) { o = {}; }
      const figs = [], errs = [];
      // shared scales across panels unless asked otherwise
      // build .155: the panels of one variable over time share the time axis too (a panel with one year ran from 2000 to 2100)
      const xT = id === 'panel' && res.models.length > 1 && c.scales !== 'independent' && res.models.every(m => m.type === 'xy' && m.xTime && !m.xr) ? res.models.flatMap(m => m.series.flatMap(q => q.pts.map(z => z.x))).filter(isFinite) : [], models = xT.length ? res.models.map(m => Object.assign({}, m, { xr: [Math.min(...xT), Math.max(...xT)] })) : res.models;
      if (models.length > 1 && c.scales !== 'independent') { const vals = []; models.forEach(m => { if (m.type === 'xy') m.series.forEach(s => s.pts.forEach(p => { vals.push(p.y); if (isFinite(p.lo)) vals.push(p.lo); if (isFinite(p.hi)) vals.push(p.hi); })); if (m.type === 'cat' && m.mode !== 'stack100' && m.mode !== 'diverge') m.vals.forEach(r => r.forEach(q => { if (q) [q.v, q.lo, q.hi].forEach(v => { if (isFinite(v)) vals.push(v); }); })); }); if (vals.length && o.ymin == null && o.ymax == null) { const lo = Math.min(...vals), hi = Math.max(...vals); if (models[0].type === 'xy') { o.ymin = models[0].zero || o.zero ? Math.min(0, lo) : lo - (hi - lo) * 0.06; o.ymax = hi + (hi - lo) * 0.06; } } }
      models.forEach((m, i) => {
        const key = 'cb-' + id + '-' + i, oo = Object.assign({}, o, { clipId: 'cbc' + i + id.replace(/\W/g, '') });
        if (m.panel != null) oo.subtitle = (oo.panelNames && oo.panelNames[m.panel]) || String(m.panel);
        if (m.type === 'xy' && m.subtitle && !c.subtitle) oo.subtitle = m.subtitle;
        try {
          const sc = E.cbScene(m, oo); (this._plotName || (this._plotName = {}))[key] = (oo.title || 'Chart') + (m.panel != null ? ' — ' + m.panel : '');
          figs.push(h('figure', { key, className: 'cb-fig' }, h('svg', { viewBox: '0 0 ' + sc.width + ' ' + sc.height, role: 'img', 'aria-label': oo.description || oo.title || 'Chart', 'data-gm-own': this.gmOwn(c, (res.roles || {}).series, (res.roles || {}).cats), ref: this.svgRef(key), dangerouslySetInnerHTML: { __html: sc.markup } }), this.tlExportRow(key, String(oo.title || 'chart').replace(/[^\w\-áéíóúñÁÉÍÓÚÑ ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) + (models.length > 1 ? '-' + (i + 1) : ''))));
        } catch (e) { errs.push(e.message); }
      });
      // GM26 .95: under a mean score, the answers left out of it, as a % each time (they are not hidden)
      if (res.strip && figs.length) { const key = 'cb-' + id + '-strip'; try { const sc = E.cbScene(res.strip, Object.assign({}, o, { clipId: 'cbcs' + id.replace(/\W/g, ''), title: 'Left out of the score: % of those who answered', subtitle: '', source: '', xTitle: '', yTitle: '', short: true, values: 'none', ymin: undefined, ymax: undefined, zero: true, log: false, names: {}, legend: 'auto' })); (this._plotName || (this._plotName = {}))[key] = 'Left out of the score: % of those who answered'; figs.push(h('figure', { key, className: 'cb-fig cb-strip' }, h('svg', { viewBox: '0 0 ' + sc.width + ' ' + sc.height, role: 'img', 'aria-label': 'Answers left out of the score', ref: this.svgRef(key), dangerouslySetInnerHTML: { __html: sc.markup } }))); /* build .143: also in the Plots pane */ } catch (e) { errs.push(e.message); } }
      const m0 = models[0] || {}, table = models.length > 1 ? models.flatMap(m => (m.table || []).map(r => [m.panel, ...r])) : (m0.table || []), headers = (models.length > 1 ? ['Panel'] : []).concat(m0.headers || []);
      const fmtCell = v => typeof v === 'number' ? (Number.isInteger(v) ? v.toLocaleString('en-US') : Number(v.toPrecision(6)).toLocaleString('en-US', { maximumFractionDigits: 6 })) : v == null ? '' : String(v);
      chart = h('section', { className: 'tl-panel cb-chart' },
        errs.length ? this.tlBanner('warn', errs[0]) : null,
        h('div', { className: models.length > 1 ? 'cb-figs multi' : 'cb-figs' }, ...figs),
        m0.note || (models[1] || {}).note ? h('p', { className: 'tl-hint cb-note' }, m0.note) : null,
        table.length ? h('details', { className: 'cb-table' }, h('summary', null, 'Data behind the chart (' + table.length.toLocaleString('en-US') + ' rows' + (Number.isFinite(m0.n) && m0.n > table.length ? ', summarizing ' + m0.n.toLocaleString('en-US') + ' observations' : '') + ')'),   // build .133: a smoother's 5 bins come from all 195 points
          h('div', { className: 'tl-row' }, this.tlBtn('Copy data', () => { const tsv = [headers.join('\t')].concat(table.map(r => r.map(fmtCell).join('\t'))).join('\n'); try { navigator.clipboard.writeText(tsv).then(() => this.flash('Copied ' + table.length + ' rows'), () => this.flash('Could not copy')); } catch (e) { this.flash('Could not copy'); } })),
          h('div', { className: 'tl-tblwrap' }, h('table', { className: 'tl-tbl' }, h('thead', null, h('tr', null, headers.map((t, i) => h('th', { key: i }, t)))), h('tbody', null, table.slice(0, 500).map((r, i) => h('tr', { key: i }, r.map((v, j) => h('td', { key: j, className: typeof v === 'number' ? 'n' : '' }, fmtCell(v))))))))) : null);
    }
    const custom = err || (res && res.pending) ? null : this.cbCustomize(id, res, c);
    return h('div', { className: 'tl cb' }, top, fields, chart, custom);
  }

  // ---- Customize: Labels · Values · Colors · Axes & size
  cbCustomize(id, res, c) {
    const h = React.createElement, S = this.state, E = this._E, tab = c.ctab || 'labels', roles = res.roles || {}, models = res.models || [], m0 = models[0] || {};
    const tabs = h('div', { className: 'tl-subtabs', role: 'tablist', 'aria-label': 'Customize the chart' }, [['labels', 'Labels'], ['values', 'Values'], ['colors', 'Colors'], ['axes', 'Axes & size']].map(([k, t]) => h('button', { key: k, type: 'button', role: 'tab', 'aria-selected': tab === k ? 'true' : 'false', className: tab === k ? 'on' : '', onClick: () => this.cbSet({ ctab: k }) }, t)));
    const sets = this.cbKeySets(id, res);
    const everywhere = c.namesHere !== true;
    let body;
    if (tab === 'labels') {
      const nameRows = sets.filter(s => s.keys.length).map(s => h('div', { key: s.role, className: 'tl-col' }, h('span', { className: 'tl-lbl' }, s.title + (s.v ? ' (' + s.v + ')' : '')),
        h('div', { className: 'cb-names' }, s.keys.slice(0, 40).map(k => { const cur = (s.map || {})[k]; return h('div', { key: k, className: 'cb-name' }, h('code', null, String(k).length > 18 ? String(k).slice(0, 17) + '…' : String(k)), h('span', { 'aria-hidden': 'true' }, '→'), h('input', { className: 'tl-input', key: 'nm|' + s.role + '|' + k + '|' + (cur || ''), defaultValue: cur && cur !== String(k) ? cur : '', placeholder: String(k), 'aria-label': 'Name for ' + k, onBlur: e => { if (e.target.value.trim() !== (cur && cur !== String(k) ? cur : '')) this.cbRename(s.v, String(k), e.target.value, everywhere && !!s.v); }, onKeyDown: e => { if (e.key === 'Enter') e.target.blur(); } })); }))));
      body = h('div', { className: 'cb-pane' },
        h('div', { className: 'tl-col' }, nameRows.length ? nameRows : h('p', { className: 'tl-hint' }, 'This chart has no categories to name.'),
          nameRows.length ? h('label', { className: 'cb-check' }, h('input', { type: 'checkbox', checked: everywhere, onChange: e => this.cbSet({ namesHere: !e.target.checked }) }), 'Use these names in every chart and table (number codes are saved as value labels)') : null),
        h('div', { className: 'tl-col' }, this.cbText('title', 'Title', this.cbAutoTitle(id, c), 340), this.cbText('subtitle', 'Subtitle', 'optional', 340), this.cbText('source2', 'Source line', 'automatic: file · n · weight · rows', 340),
          h('div', { className: 'tl-row' }, this.cbText('xlabel', 'X-axis title', 'automatic', 160), this.cbText('ylabel', 'Y-axis title', 'automatic', 160)),
          this.tlField('Legend', this.cbSeg('legend', [['auto', 'Automatic'], ['end', 'Names at the line ends'], ['top', 'On top'], ['bottom', 'Below'], ['none', 'None']], 'auto', 'Legend')),
          this.cbText('description', 'Description for screen readers', 'optional', 340)));
    } else if (tab === 'values') {
      const lineish = models.some(m => m.type === 'xy' && m.series && m.series.some(s => s.style === 'line' || s.style === 'area')), pie = m0.type === 'pie', stack = m0.type === 'cat' && (m0.mode === 'stack' || m0.mode === 'stack100' || m0.mode === 'diverge');
      const opts = lineish ? [['none', 'None'], ['all', 'Every point'], ['last', 'Last point'], ['firstlast', 'First and last']] : stack ? [['none', 'None'], ['all', 'Every segment'], ['total', 'Totals only']] : [['none', 'None'], ['all', 'On every bar or point']];
      const ser = lineish ? (sets.find(s => s.role === 'series') || { keys: [] }).keys : [];
      body = h('div', { className: 'cb-pane' },
        h('div', { className: 'tl-col' },
          pie ? this.tlField('On each slice', this.cbSeg('sliceLabels', [['percent', 'Percent'], ['count', 'Count'], ['both', 'Both'], ['name', 'Name and percent'], ['none', 'None']], 'percent', 'Slice labels')) : this.tlField('Values on the chart', this.cbSeg('values', opts, 'none', 'Values on the chart')),
          lineish && ser.length > 1 && (c.values || 'none') !== 'none' ? this.tlField('Which lines get values', h('div', { className: 'tl-row' }, ser.map(k => { const on = !c.valueKeys || c.valueKeys.includes(String(k)); return h('label', { key: k, className: 'cb-check' }, h('input', { type: 'checkbox', checked: on, onChange: e => { const cur = c.valueKeys || ser.map(String); this.cbSet({ valueKeys: e.target.checked ? [...new Set([...cur, String(k)])] : cur.filter(x => x !== String(k)) }); } }), this.cbDisplay(sets, 'series', k)); }))) : null,
          ['bar', 'dot', 'mean', 'proportion', 'groupbar', 'stackcount'].includes(id) ? this.tlField('Order of the categories', this.cbSeg('barSort', [['none', 'As in the data'], ['desc', 'Largest first'], ['asc', 'Smallest first'], ['name', 'By name']], 'none', 'Order')) : null),
        h('div', { className: 'tl-col' },
          this.tlField('Number format', this.cbSeg('fmt', [['auto', 'Automatic'], ['full', '17,500'], ['k', '17.5k']], 'auto', 'Number format')),
          this.tlField('Decimals', this.cbSeg('decimals', [['', 'Auto'], ['0', '0'], ['1', '1'], ['2', '2'], ['3', '3']], '', 'Decimals')),
          lineish ? this.tlField('Years on the axis', this.cbSeg('everyX', [['', 'Automatic'], ['1', 'Every year with data']], '', 'Years on the axis')) : null));
    } else if (tab === 'colors') {
      const sw = sets.filter(s => s.colorable && s.keys.length);
      body = h('div', { className: 'cb-pane' },
        h('div', { className: 'tl-col' }, sw.length ? sw.map(s => h('div', { key: s.role, className: 'tl-col' }, h('span', { className: 'tl-lbl' }, 'A color for each ' + s.unit + (s.v ? ' (' + s.v + ')' : '')),
          h('div', { className: 'cb-swatches' }, s.keys.slice(0, 40).map((k, i) => h('label', { key: k, className: 'cb-swatch' }, h('input', { type: 'color', value: this.cbColorOf(s, k, i, c), 'aria-label': 'Color for ' + k, onChange: e => this.cbRecolor(s.v, String(k), e.target.value) }), h('span', null, this.cbDisplay(sets, s.role, k))))),
          s.role === 'cats' && s.keys.length > 1 ? h('label', { className: 'cb-check' }, h('input', { type: 'checkbox', checked: !!c.eachColor, onChange: e => this.cbSet({ eachColor: e.target.checked }) }), 'A different color for each bar') : null)) : h('p', { className: 'tl-hint' }, 'This chart uses one color — pick it from a palette, or set the main color in Settings.'),
          sw.length ? h('span', { className: 'tl-hint' }, 'Colors are kept for each variable, so the same category has the same color in every chart.') : null),
        h('div', { className: 'tl-col' },
          this.tlField('Palette', h('div', { className: 'tl-row' }, [['sendero', 'GM26'], ['okabe', 'Colorblind-safe'], ['gray', 'Grays for printing'], ['bold', 'Bold']].map(([k, t]) => h('button', { key: k, type: 'button', className: 'tl-chip cb-pal' + ((c.palette || this.gmCbPal()) === k ? ' on' : ''), 'aria-pressed': (c.palette || this.gmCbPal()) === k ? 'true' : 'false', onClick: () => this.cbSet({ palette: k }) }, E.CB_PALETTES[k].slice(0, 4).map((col, j) => h('i', { key: j, style: { background: col } })), t)))),
          sw.length ? this.tlField('Highlight one', this.tlSelect(c.highlight || '', [['', 'Nothing — all in color']].concat(sw[0].keys.slice(0, 40).map(k => [String(k), this.cbDisplay(sets, sw[0].role, k)])), v => this.cbSet({ highlight: v }), 'Highlight one')) : null,
          sw.length && sw.some(s => s.role === 'series') && models.some(m => m.type === 'xy') ? this.tlField('Line style', h('div', { className: 'tl-row' }, this.cbSeg('lineWidth', [['thin', 'Thin'], ['normal', 'Normal'], ['thick', 'Thick']], 'normal', 'Line width'), this.cbCheck('markers', 'Dots on the lines', true))) : null,
          this.cbCheck('patterns', 'Add patterns to filled areas (for black-and-white printing)')));
    } else {
      const xy = models.some(m => m.type === 'xy'), cat = m0.type === 'cat';
      body = h('div', { className: 'cb-pane' },
        h('div', { className: 'tl-col' },
          cat || xy ? this.tlField('Start the value axis at zero', this.cbSeg('zero', [['', 'Automatic'], ['1', 'Yes'], ['0', 'No']], '', 'Start at zero')) : null,
          xy ? this.cbCheck('log', 'Log scale for the values') : null,
          this.cbCheck('grid', 'Light grid lines', true),
          cat && m0.mode !== 'diverge' ? this.tlField('Bars', this.cbSeg('horizontal', [['auto', 'Automatic'], ['no', 'Vertical'], ['yes', 'Horizontal']], 'auto', 'Bars')) : null,
          models.length > 1 ? this.tlField('Panels', this.cbSeg('scales', [['shared', 'Same scale'], ['independent', 'Own scale each']], 'shared', 'Panel scales')) : null,
          h('div', { className: 'tl-row' }, this.cbText('ymin', 'Y minimum', 'auto', 90), this.cbText('ymax', 'Y maximum', 'auto', 90), xy && !m0.xDate ? this.cbText('xmin', 'X minimum', 'auto', 90) : null, xy && !m0.xDate ? this.cbText('xmax', 'X maximum', 'auto', 90) : null, xy && !m0.xDate ? this.cbText('xstep', 'X interval', 'auto', 90) : null),
          xy ? h('span', { className: 'tl-hint' }, m0.xDate ? 'The date axis labels days, weeks, months or years to fit the width. To show fewer dates, set From and To above.' : m0.xTime ? 'X interval: the years between labels — 1 = every year, 2 = every two years. Years without data are shown too.' : 'X interval: the distance between labels on the X axis, e.g. 5 or 10.') : null),
        h('div', { className: 'tl-col' },
          this.tlField('Size', this.cbSeg('size', [['auto', 'Automatic'], ['report', 'Report (3:2)'], ['slide', 'Slide (16:9)'], ['square', 'Square']], 'auto', 'Size')),
          this.tlField('Text', this.cbSeg('text', [['s', 'Small'], ['m', 'Normal'], ['l', 'Large']], 'm', 'Text size'))));
    }
    return h('section', { className: 'tl-panel cb-custom' }, h('div', { className: 'cb-ctitle' }, h('h3', null, 'Customize')), tabs, body);
  }
  cbKeySets(id, res) {
    const models = res.models || [], m0 = models[0] || {}, roles = res.roles || {}, c = this.cbC(), out = [];
    const uniq = a => [...new Set(a.map(String))];
    let series = [], cats = [], panels = [];
    models.forEach(m => {
      if (m.type === 'cat') { cats = cats.concat(m.cats); if (m.series && !(m.series.length === 1 && m.series[0] === 'All')) series = series.concat(m.series); }
      else if (m.type === 'pie') { series = series.concat(m.seriesKeys); panels = panels.concat(m.panels.length > 1 ? m.panels.map(p => p.key) : []); }
      else if (m.type === 'xy') series = series.concat((m.series || []).filter(s => s.style !== 'fit').map(s => s.key)).concat(m.points && !(m.series || []).length ? [...new Set(m.points.map(p => p.k))] : []);
      else if (m.type === 'box') series = series.concat(m.groups.map(g => g.key));
      else if (m.type === 'grid') { cats = cats.concat(m.xs); series = series.concat(m.ys); }
      else if (m.type === 'pair') { if (m.kind === 'slope') series = series.concat(m.pts.map(p => p.label)); else if (m.kind === 'dumbbell') { cats = cats.concat(m.pts.map(p => p.label)); series = series.concat(['__first', '__second']); } }
      if (m.panel != null) panels.push(m.panel);
    });
    series = uniq(series).filter(k => k !== 'All' || !roles.series); cats = uniq(cats); panels = uniq(panels);
    const fam = id === 'dumbbell' ? { series: 'dot', cats: 'row' } : {};
    const sNames = Object.assign({}, this.cbNameMap(roles.series), c.names || {}), cNames = Object.assign({}, this.cbNameMap(roles.cats), c.names || {}), pNames = Object.assign({}, this.cbNameMap(roles.panels), c.names || {});
    if (m0.seriesNames) Object.keys(m0.seriesNames).forEach(k => { if (sNames[k] == null) sNames[k] = m0.seriesNames[k]; });
    if (series.length && !(series.length === 1 && series[0] === 'All')) out.push({ role: 'series', title: m0.type === 'pie' ? 'Slices' : m0.type === 'box' ? 'Groups' : m0.type === 'xy' ? 'Lines and groups' : 'Groups', unit: m0.type === 'pie' ? 'slice' : m0.type === 'xy' ? 'line or group' : fam.series || 'group', v: roles.series, keys: series, map: sNames, colorable: true });
    if (cats.length) out.push({ role: 'cats', title: m0.type === 'grid' ? 'Columns' : 'Categories', unit: fam.cats || 'bar or point', v: roles.cats, keys: cats, map: cNames, colorable: m0.type === 'cat' && (m0.colorBy === 'cat') });
    if (panels.length) out.push({ role: 'panels', title: 'Panels', unit: 'panel', v: roles.panels, keys: panels, map: pNames, colorable: false });
    if (!out.some(s => s.colorable)) out.push({ role: 'single', title: '', unit: 'chart', v: null, keys: ['All'], map: {}, colorable: m0.type !== 'raw' && m0.type !== 'grid', hidden: true });
    return out;
  }
  cbKeySetsLite(v) { return [{ role: 'series', map: this.cbNameMap(v) }]; }
  cbDisplay(sets, role, k) { const s = sets.find(x => x.role === role) || sets[0]; const n = s && s.map && s.map[k]; return n != null && String(n).trim() !== '' ? String(n) : (k === 'All' ? 'All' : String(k)); }
  cbColorOf(s, k, i, c) {
    const E = this._E, pal = E.CB_PALETTES[c.palette || this.gmCbPal()] || E.CB_PALETTES.sendero, S = this.state;
    const own = Object.assign({}, this.cbColorMap(s.v), c.colors || {}); if (own[k]) return own[k];
    const base = c.palette ? pal : [S.chartColor || pal[0], ...pal.filter(x => x.toLowerCase() !== String(S.chartColor || pal[0]).toLowerCase())];
    if (s.role === 'cats') return base[(c.eachColor ? i : 0) % base.length];
    return base[i % base.length];
  }

  // ---- the gallery: nine questions
  // GM26 .70: small pictures of each chart type (gallery and menu)
  cbIcon(k, size) {
    const h = React.createElement, kids = [], G = '#2E7D58', D = '#1F5C44', O = '#E5912A';
    const R = (x, y, w, hh, f) => kids.push(h('rect', { key: 'r' + kids.length, x, y, width: w, height: hh, fill: f || G }));
    if (k === 'bars') [[6, 18, 10, 18], [20, 8, 10, 28], [34, 24, 10, 12], [48, 14, 10, 22]].forEach(r => R(...r));
    else if (k === 'hist') [[6, 28, 9, 8], [15, 16, 9, 20], [24, 6, 9, 30], [33, 14, 9, 22], [42, 26, 9, 10]].forEach(r => R(...r));
    else if (k === 'acf') { R(2, 14, 60, 12, '#C9D6CE'); kids.push(h('line', { key: 'z', x1: 2, x2: 62, y1: 20, y2: 20, stroke: '#9A917F' })); [[8, 3], [18, 9], [28, 15], [38, 25], [48, 17], [58, 23]].forEach((q, i) => kids.push(h('line', { key: 'l' + i, x1: q[0], x2: q[0], y1: 20, y2: q[1], stroke: D, strokeWidth: 2 }), h('circle', { key: 'c' + i, cx: q[0], cy: q[1], r: 2.6, fill: D }))); }
    else if (k === 'pie') kids.push(h('circle', { key: 'a', cx: 32, cy: 20, r: 16, fill: '#C9D6CE' }), h('path', { key: 'b', d: 'M32,20 L32,4 A16,16 0 0 1 47.2,25 Z', fill: D }));
    else if (k === 'line') kids.push(h('polyline', { key: 'a', points: '4,30 16,27 28,28 40,16 52,12 60,8', fill: 'none', stroke: G, strokeWidth: 3 }), h('polyline', { key: 'b', points: '4,34 16,33 28,33 40,26 52,24 60,20', fill: 'none', stroke: O, strokeWidth: 3 }));
    else if (k === 'scatter') { [[8, 30], [16, 26], [22, 28], [30, 20], [38, 18], [46, 12], [54, 10]].forEach((q, i) => kids.push(h('circle', { key: i, cx: q[0], cy: q[1], r: 2.6, fill: G }))); kids.push(h('line', { key: 'l', x1: 4, y1: 32, x2: 60, y2: 8, stroke: O, strokeWidth: 2 })); }
    else if (k === 'ci') [[14, 8, 30, 19], [32, 14, 34, 24], [50, 4, 22, 13]].forEach((q, i) => kids.push(h('line', { key: 'l' + i, x1: q[0], x2: q[0], y1: q[1], y2: q[2], stroke: D, strokeWidth: 2 }), h('circle', { key: 'c' + i, cx: q[0], cy: q[3], r: 4, fill: D })));
    else if (k === 'likert') [['#B0572F', 4, 14], ['#E5912A', 18, 10], ['#DDD6C8', 28, 8], ['#80B79B', 36, 12], ['#2E7D58', 48, 12]].forEach(q => R(q[1], 12, q[2], 14, q[0]));
    else if (k === 'coef') kids.push(h('line', { key: 'z', x1: 32, y1: 2, x2: 32, y2: 38, stroke: '#9A917F', strokeDasharray: '3 3' }), ...[[36, 56, 9, 46], [14, 30, 20, 22], [28, 46, 31, 37]].flatMap((q, i) => [h('line', { key: 'l' + i, x1: q[0], x2: q[1], y1: q[2], y2: q[2], stroke: D, strokeWidth: 2 }), h('circle', { key: 'c' + i, cx: q[3], cy: q[2], r: 3.5, fill: D })]));
    else if (k === 'map') kids.push(h('path', { key: 'm', d: 'M6,10 L22,6 L30,14 L44,8 L58,14 L54,30 L36,34 L20,30 L8,24 Z', fill: '#80B79B', stroke: D }));
    else if (k === 'heat') [['#1F5C44', '#80B79B', '#EFE7D6'], ['#80B79B', '#1F5C44', '#E5912A'], ['#EFE7D6', '#E5912A', '#1F5C44']].forEach((row, i) => row.forEach((f, j) => R(14 + j * 12, 4 + i * 11, 11, 10, f)));
    else if (k === 'dumbbell') [[8, 40, 9], [18, 52, 20], [12, 30, 31]].forEach((q, i) => kids.push(h('line', { key: 'l' + i, x1: q[0], x2: q[1], y1: q[2], y2: q[2], stroke: '#9A917F', strokeWidth: 2 }), h('circle', { key: 'a' + i, cx: q[0], cy: q[2], r: 4, fill: O }), h('circle', { key: 'b' + i, cx: q[1], cy: q[2], r: 4, fill: D })));
    else if (k === 'step') kids.push(h('polyline', { key: 'a', points: '4,6 16,6 16,12 28,12 28,20 40,20 40,26 60,26', fill: 'none', stroke: G, strokeWidth: 3 }), h('polyline', { key: 'b', points: '4,6 12,6 12,16 22,16 22,28 36,28 36,34 60,34', fill: 'none', stroke: O, strokeWidth: 3 }));
    const w = size || 64; return h('svg', { viewBox: '0 0 64 40', width: w, height: w * 40 / 64, 'aria-hidden': 'true', focusable: 'false' }, kids);
  }
  cbGallery() {
    const h = React.createElement, E = this._E;
    return h('div', { className: 'tl cb' },
      h('div', { className: 'cb-top' }, h('h2', null, 'Charts'), h('span', { className: 'tl-hint' }, 'Pick a chart type, then the variables.'), h('button', { type: 'button', className: 'tl-link', style: { marginLeft: 'auto' }, onClick: () => this.csOpen('__directory') }, 'Output — everything you have run →')),
      h('div', { className: 'cb-gallery' }, E.CB_FAMILIES.map(f => h('section', { key: f.id, className: 'cb-fam', 'aria-label': f.q },
        h('div', { className: 'cb-famtop' }, this.cbIcon(f.icon), h('div', null, h('h3', null, f.q), f.d ? h('p', null, f.d) : null)),
        h('div', { className: 'cb-famkinds' }, f.kinds.map(([k, t]) => h('button', { key: k, type: 'button', className: 'tl-chip', onClick: () => this.csOpen(k) }, t)))))));
  }
  cbVals(out) {
    const S = this.state, E = this._E; if (E && E.cbFamilyOf && !out.isPlots) this.cbTabLinks(out); if (!out.isPlots || !E || !E.cbFamilyOf) return;
    if (S.plotKind === '__gallery') { out.isChartSuite = true; out.isPlotsLegacy = false; out.plotEmpty = false; out.chartSuiteEl = this.cbGallery(); return; }
    if (!this.cbHandles(S.plotKind)) return;
    out.isChartSuite = true; out.isPlotsLegacy = false; out.plotEmpty = false; out.chartPageHeader = null;
    out.chartSuiteEl = this.cbRender();
  }
  cbMenu(R) {
    const E = this._E, h = R.createElement;
    // GM26 .70: every chart type at once, grouped under its name — no folded questions
    return h('nav', { 'aria-label': 'Chart types', className: 'cs-menu cb-menu' },
      h('div', { className: 'cb-mtop' }, h('button', { type: 'button', onClick: () => this.csOpen('__gallery') }, 'All charts'), h('button', { type: 'button', onClick: () => this.csOpen('__directory') }, 'Output — everything you have run')),
      ...E.CB_FAMILIES.map(f => h('div', { key: f.id, className: 'cb-mgroup', role: 'group', 'aria-label': f.q },
        h('div', { className: 'cb-mhead' }, this.cbIcon(f.icon, 28), h('span', null, f.q)),
        h('div', { className: 'cb-mitems' }, ...f.kinds.map(([id, t]) => h('button', { type: 'button', key: id, className: 'cb-mitem', onClick: () => this.csOpen(id) }, t))))));
  }
  // ---- the same Customize panel, compact, under charts in other tabs (Univariate breakdown)
  // o: { cfg, set(patch), sets: [{ role, title, v, keys, map, colorable }], lineish, open() }
  cbMini(o) {
    const h = React.createElement, E = this._E, cfg = o.cfg || {}, tab = cfg.tab || 'labels', set = o.set;
    const tabs = h('div', { className: 'tl-subtabs', role: 'tablist', 'aria-label': 'Customize this chart' }, [['labels', 'Labels'], ['values', 'Values'], ['colors', 'Colors']].map(([k, t]) => h('button', { key: k, type: 'button', role: 'tab', 'aria-selected': tab === k ? 'true' : 'false', className: tab === k ? 'on' : '', onClick: () => set({ tab: k }) }, t)));
    const seg = (key, opts, def, aria) => this.tlSeg(opts, cfg[key] != null ? cfg[key] : def, v => set({ [key]: v }), { 'aria-label': aria });
    const txt = (key, label, ph) => this.tlField(label, this.tlText(cfg[key] || '', v => set({ [key]: v }), { k: 'mini|' + key + '|' + (o.id || ''), placeholder: ph, aria: label, width: 300 }));
    let body;
    if (tab === 'labels') body = h('div', { className: 'cb-pane' },
      h('div', { className: 'tl-col' }, o.sets.filter(s => s.keys.length && s.role !== 'single').map(s => h('div', { key: s.role, className: 'tl-col' }, h('span', { className: 'tl-lbl' }, s.title + (s.v ? ' (' + s.v + ')' : '')),
        h('div', { className: 'cb-names' }, s.keys.slice(0, 40).map(k => { const cur = s.map[k]; return h('div', { key: k, className: 'cb-name' }, h('code', null, String(k).length > 18 ? String(k).slice(0, 17) + '…' : String(k)), h('span', { 'aria-hidden': 'true' }, '→'), h('input', { className: 'tl-input', key: 'mn|' + k + '|' + (cur || ''), defaultValue: cur && cur !== String(k) ? cur : '', placeholder: String(k), 'aria-label': 'Name for ' + k, onBlur: e => { const val = e.target.value.trim(); if (val === (cur && cur !== String(k) ? cur : '')) return; if (s.v) this.cbRename(s.v, String(k), val, true); else set({ names: Object.assign({}, cfg.names, { [k]: val }) }); }, onKeyDown: e => { if (e.key === 'Enter') e.target.blur(); } })); })))),
        o.sets.some(s => s.v && s.keys.length) ? h('span', { className: 'tl-hint' }, 'Names for coded values are saved as value labels, so tables and every chart use them.') : null),
      h('div', { className: 'tl-col' }, txt('title', 'Title', o.autoTitle || ''), txt('subtitle', 'Subtitle', 'optional'), txt('source', 'Source line', 'automatic'), this.tlField('Legend', seg('legend', [['auto', 'Automatic'], ['end', 'Names at the line ends'], ['top', 'On top'], ['none', 'None']], 'auto', 'Legend'))));
    else if (tab === 'values') body = h('div', { className: 'cb-pane' },
      h('div', { className: 'tl-col' }, this.tlField('Values on the chart', seg('values', o.lineish ? [['none', 'None'], ['all', 'Every point'], ['last', 'Last point'], ['firstlast', 'First and last']] : [['none', 'None'], ['all', 'On every bar']], 'none', 'Values on the chart')),
        o.lineish ? this.tlField('Years on the axis', seg('everyX', [['', 'Automatic'], ['1', 'Every year with data']], '', 'Years on the axis')) : null,
        this.tlField('Axis starts at', seg('zero', [['', 'Automatic'], ['1', 'Zero'], ['0', 'Near the data']], '', 'Axis starts at'))),
      h('div', { className: 'tl-col' }, this.tlField('Number format', seg('fmt', [['auto', 'Automatic'], ['full', '17,500'], ['k', '17.5k']], 'auto', 'Number format')), this.tlField('Decimals', seg('decimals', [['', 'Auto'], ['0', '0'], ['1', '1'], ['2', '2']], '', 'Decimals'))));
    else body = h('div', { className: 'cb-pane' },
      h('div', { className: 'tl-col' }, o.sets.filter(s => s.colorable && s.keys.length).map(s => h('div', { key: s.role, className: 'cb-swatches' }, s.keys.slice(0, 40).map((k, i) => h('label', { key: k, className: 'cb-swatch' }, h('input', { type: 'color', value: (s.colors && s.colors[k]) || o.colorOf(k, i), 'aria-label': 'Color for ' + k, onChange: e => { if (s.v && k !== 'Total') this.cbRecolor(s.v, String(k), e.target.value); else set({ colors: Object.assign({}, cfg.colors, { [k]: e.target.value }) }); } }), h('span', null, (s.map[k] && String(s.map[k]).trim()) || String(k))))))),
      h('div', { className: 'tl-col' }, this.tlField('Palette', h('div', { className: 'tl-row' }, [['sendero', 'GM26'], ['okabe', 'Colorblind-safe'], ['gray', 'Grays for printing'], ['bold', 'Bold']].map(([k, t]) => h('button', { key: k, type: 'button', className: 'tl-chip cb-pal' + ((cfg.palette || this.gmCbPal()) === k ? ' on' : ''), 'aria-pressed': (cfg.palette || this.gmCbPal()) === k ? 'true' : 'false', onClick: () => set({ palette: k }) }, E.CB_PALETTES[k].slice(0, 4).map((c, j) => h('i', { key: j, style: { background: c } })), t))))));
    return h('div', { className: 'tl cb cb-mini' }, h('section', { className: 'tl-panel cb-custom' }, h('div', { className: 'cb-ctitle' }, h('h3', null, 'Customize this chart'), o.open ? h('button', { type: 'button', className: 'tl-link', style: { marginLeft: 'auto' }, onClick: o.open }, 'More options in Charts →') : null), tabs, body));
  }
  // ---- charts in the analysis tabs: a link under each opens the same chart in the Charts tab, ready to customize
  cbOpenWith(id, page) { this.setState(s => ({ csPages: Object.assign({}, s.csPages, { [id]: Object.assign({}, (s.csPages || {})[id] || {}, page) }) }), () => { this.csOpen(id); try { window.scrollTo({ top: 0 }); } catch (e) {} }); }
  cbTabLinks(out) {
    const h = React.createElement, S = this.state, isNum = v => { const m = v && this.effMeta(v); return !!m && m.treatAs === 'numeric'; };
    const wrap = (slot, id, page, what) => { if (!out[slot] || !id) return; out[slot] = h('div', { className: 'cb-under' }, out[slot], h('button', { type: 'button', className: 'cb-more', onClick: () => this.cbOpenWith(id, page), title: 'Open this chart in the Charts tab with the same variables' }, h('span', { 'aria-hidden': 'true' }, '✎ '), 'Names, values at each point, colors — customize ' + (what || 'this chart') + ' in Charts →')); };
    const v = S.exploreVar;
    if (S.tab === 'one' && v) { wrap('barChartEl', 'bar', { x: v, stat: 'count' }, 'the bar chart'); wrap('histChart', 'hist', { x: v }, 'the histogram'); wrap('boxChart', 'box', { x: v }, 'the box plot'); }
    if (S.tab === 'two' && S.xVar && S.yVar) {
      wrap('scatterChartEl', 'scatter', { x: S.xVar, y: S.yVar }, 'the scatter plot');
      wrap('stackChartEl', 'stackcount', { x: S.xVar, y: S.yVar, stat: 'percent' }, 'the stacked bars');
      const cat = isNum(S.xVar) ? S.yVar : S.xVar, num = cat === S.xVar ? S.yVar : S.xVar; wrap('gboxChartEl', 'gbox', { x: cat, y: num }, 'the group box plot');
    }
    if (S.tab === 'ttest' && out.ttChartEl) {
      if (S.ttMode === 'paired' && S.exploreVar && S.ttY2) wrap('ttChartEl', 'paired', { x: S.exploreVar, y: S.ttY2 }, 'the paired chart');
      else if (S.ttMode === 'groups' && S.ttG && S.exploreVar) wrap('ttChartEl', 'mean', { x: S.ttG, y: S.exploreVar }, 'the group means');
    }
    if (S.tab === 'reg') { wrap('coefPlotEl', 'coefficient', { source: 'current' }, 'the coefficient plot'); wrap('mgChartEl', 'prediction', { source: 'current' }, 'the predictions'); }
    if (S.tab === 'ts' && S.tsT && isNum(S.tsT) && (S.tsY || S.tsAggregate === 'count')) wrap('tsChartEl', 'line', { x: S.tsT, y: S.tsY || '', stat: S.tsAggregate === 'sum' ? 'sum' : S.tsAggregate === 'count' ? 'count' : 'mean' }, 'the series');
  }

