  // GM26 console tables begin
  // build .153: tables and descriptives as Stata 19 prints them: tabulate with every measure of association and cell
  // statistic, tabulate …, summarize(), table with row, column and separate-table variables, tabstat, codebook, list's
  // display options, spearman and ktau, alpha, svy: tabulate. The layouts are the ones of the real Stata 19 logs in
  // tests/stata-cert and of the examples printed in the Stata 19 manuals (tests/step6-tables.test.mjs).
  // ---- options: name, name(value) with balanced parentheses, in the order typed
  tqOpts(str) {
    const s = String(str || ''), out = []; let i = 0;
    while (i < s.length) {
      if (/[\s,]/.test(s[i])) { i++; continue; }
      const m = /^[A-Za-z_]\w*/.exec(s.slice(i)); if (!m) throw new Error('invalid syntax: ' + s.slice(i).trim());
      i += m[0].length; let v = true, j = i; while (s[j] === ' ') j++;
      if (s[j] === '(') { let d = 0, q = false, k = j; for (; k < s.length; k++) { const ch = s[k]; if (ch === '"') q = !q; else if (!q && ch === '(') d++; else if (!q && ch === ')' && --d === 0) break; } if (k >= s.length) throw new Error('too few )'); v = s.slice(j + 1, k).trim(); i = k + 1; }
      out.push({ k: m[0], v });
    }
    return out;
  }
  // spec: Stata's names, capitals for the shortest abbreviation (CHi2 = chi2 from ch on), all small letters when the full
  // name is needed; a trailing * keeps every one typed. no: options Stata has and the calculator does not
  tqSpec(str, spec, no, cmd) {
    const O = {}, hit = (k, list) => list.find(sp => { const nm = sp.replace(/\*$/, ''), full = nm.toLowerCase(), up = (nm.match(/^[A-Z0-9]+/) || [''])[0].length, min = up || full.length; return full.startsWith(k) && k.length >= min; });
    for (const { k, v } of this.tqOpts(str)) {
      const l = k.toLowerCase(), h = hit(l, spec); if (h) { const nm = h.replace(/\*$/, '').toLowerCase(); if (/\*$/.test(h)) (O[nm] = O[nm] || []).push(v); else O[nm] = v; continue; }
      const n = hit(l, no || []); throw new Error(n ? cmd + ', ' + n.toLowerCase() + (v === true ? '' : '()') + ' is not available here. Nothing was run.' : 'option ' + k + (v === true ? '' : '()') + ' not allowed');
    }
    return O;
  }
  tqMask(ifs) { let conds = []; if (ifs) { const r = this.stataConds(ifs); if (r.err) throw new Error(r.err); conds = r.conds; } return this.cxMaskFor(conds); }
  tqVars(str, min, cmd) { const L = this.cxVarlist(str); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); if (L.vars.length < (min || 0)) throw new Error(cmd + ' needs ' + (min === 1 ? 'a variable' : 'at least ' + ({ 2: 'two', 3: 'three' }[min] || min) + ' variables')); return L.vars; }
  // the weight typed on a command, as given (not rescaled); rows without a positive weight are out, as in Stata
  tqWeight(P, allow, mk) {
    if (!P.wv) return null; const long = { fw: 'fweight', aw: 'aweight', pw: 'pweight', iw: 'iweight' };
    if (!allow.includes(P.wt)) throw new Error(long[P.wt] + 's not allowed');
    const v = this._raw.names.find(n => n === P.wv) || this.cxVarFind(P.wv); if (!v) throw new Error(P.wv + ' not found');
    return this.tqRaw(v, P.wt, mk);
  }
  tqRaw(v, kind, mk) {
    const c = this._raw.cols[this._raw.names.indexOf(v)], n = this._raw.n, a = new Float64Array(n);
    for (let i = 0; i < n; i++) { const x = c.k === 'n' ? c.a[i] : Number(c.a[i]); if (!(!mk || mk[i]) || !Number.isFinite(x)) { a[i] = NaN; continue; } if (x < 0 && kind !== 'iw') throw new Error('negative weights encountered'); if (kind === 'fw' && x !== Math.round(x)) throw new Error('may not use noninteger frequency weights (' + v + ' = ' + x + ')'); a[i] = x > 0 || kind === 'iw' ? x : NaN; }
    return { kind, a, name: v };
  }
  tqCommas(t) { return t.replace(/^(-?)(\d+)/, (m, s, d) => s + d.replace(/\B(?=(\d{3})+(?!\d))/g, ',')); }
  // a number in a display format; the commas of %w.0gc take the place of digits (6072.423 in %8.0gc is 6,072.4)
  tqNum(x, f) {
    if (!Number.isFinite(x)) return '.'; const m = /^%-?0?(\d+)\.0gc$/.exec(f || '');
    if (m) { const k = Math.floor((String(Math.trunc(Math.abs(x))).length - 1) / 3), t = this.cqG0(x, Math.max(4, +m[1] - k)); return /e/.test(t) ? this.cqG0(x, +m[1]) : this.tqCommas(t); }   // build .154: without the commas when they do not fit (178391 in %8.0gc)
    if (this.cdIsDateFmt && this.cdIsDateFmt(f)) return String(this.cdFmtDate(x, f)).trim();
    const g = /^%-?0?(\d+)\.0g$/.exec(f || ''); if (g) return this.cqG0(x, +g[1]);
    return this.cqFmt(x, f || '%9.0g').trim();
  }
  // a value as tabulate, table and tabstat show it: its label, or the number in the variable's display format
  tqText(v, x, nolab) { const vl = !nolab && this._raw.vlabs && this._raw.vlabs[v]; return vl && vl.has(x) ? String(vl.get(x)) : this.tqNum(x, this.tqFmtOf(v)); }
  // the display format of the variable whose values are being written, looked up once for a command (build .154: once for every
  // value, tabulate and levelsof of 60,000 different numbers took 12 seconds)
  tqFmtOf(v) { const M = this._tqFm || (this._tqFm = new Map(), Promise.resolve().then(() => { this._tqFm = null; }), this._tqFm); if (!M.has(v)) M.set(v, this.cqStorage(v)[1]); return M.get(v); }
  tqLabel(v) { return (this.effMeta(v) || {}).label || v; }
  // the categories of a variable by value, in Stata's order; missing: . and .a … .z (or empty text) as categories
  tqCat(v, mk, o = {}) {
    const raw = this._raw, c = raw.cols[raw.names.indexOf(v)], N = raw.n, code = new Int32Array(N).fill(-1), idx = new Map(), lv = [];
    const at = (k, make) => { let j = idx.get(k); if (j === undefined) { j = lv.length; idx.set(k, j); lv.push(make()); } return j; };
    if (c.k === 'n') {
      const nc = this.numCore(v), a = nc ? nc.a : c.a;
      for (let i = 0; i < N; i++) { if (mk && !mk[i]) continue; const x = a[i];
        if (Number.isFinite(x)) code[i] = at(x, () => ({ x, t: this.tqText(v, x, o.nolabel) }));
        else if (o.missing) { const e = c.x && c.x[i] && !Number.isFinite(c.a[i]) ? c.x[i] : 0; code[i] = at('m' + e, () => { const big = 2147483621 + e, l = e && !o.nolabel ? this.vlabel(v, big) : ''; return { x: NaN, miss: true, e, t: !e ? '.' : l && l !== String(big) ? l : '.' + String.fromCharCode(96 + e) }; }); } }
      lv.forEach((l, j) => { l.j = j; }); lv.sort((p, q) => p.miss ? (q.miss ? p.e - q.e : 1) : q.miss ? -1 : p.x - q.x);
    } else {
      const vc = this.valsCore(v), a = vc && vc.kind !== 'num' ? vc.a : c.a;
      for (let i = 0; i < N; i++) { if (mk && !mk[i]) continue; const x = a[i] == null ? '' : String(a[i]); if (x !== '') code[i] = at(x, () => ({ x, t: x })); else if (o.missing) code[i] = at('', () => ({ x: '', miss: true, t: '' })); }
      lv.forEach((l, j) => { l.j = j; }); lv.sort((p, q) => p.x < q.x ? -1 : p.x > q.x ? 1 : 0);
    }
    const to = new Int32Array(lv.length); lv.forEach((l, j) => { to[l.j] = j; }); for (let i = 0; i < N; i++) if (code[i] >= 0) code[i] = to[code[i]];
    return { code, lv, text: c.k !== 'n' };
  }
  // means, variances, percentiles … of the values in idx, with Stata's rules for each weight
  tqStat(a, idx, W) {
    const xs = [], ws = []; for (const i of idx) if (Number.isFinite(a[i]) && (!W || Number.isFinite(W.a[i]))) { xs.push(a[i]); ws.push(W ? W.a[i] : 1); }
    const n = xs.length; let sw = 0, sx = 0; for (let i = 0; i < n; i++) { sw += ws[i]; sx += ws[i] * xs[i]; }
    const m = sx / sw; let m2 = 0, m3 = 0, m4 = 0; for (let i = 0; i < n; i++) { const d = xs[i] - m; m2 += ws[i] * d * d; m3 += ws[i] * d * d * d; m4 += ws[i] * d * d * d * d; } m2 /= sw; m3 /= sw; m4 /= sw;
    const N = W && W.kind === 'fw' ? sw : n, v = N > 1 ? m2 * N / (N - 1) : NaN; let ord = null;
    const pct = p => { if (!n) return NaN; if (!ord) ord = xs.map((x, i) => i).sort((i, j) => xs[i] - xs[j]); const t = p / 100 * sw, eps = 1e-9 * Math.max(1, sw); let cum = 0; for (let k = 0; k < n; k++) { cum += ws[ord[k]]; if (cum >= t - eps) return Math.abs(cum - t) < eps && k + 1 < n ? (xs[ord[k]] + xs[ord[k + 1]]) / 2 : xs[ord[k]]; } return xs[ord[n - 1]]; };
    const mn = xs.reduce((p, q) => Math.min(p, q), Infinity), mx = xs.reduce((p, q) => Math.max(p, q), -Infinity);
    return { n, N, sw, sum: sx, rawsum: xs.reduce((p, q) => p + q, 0), mean: n ? m : NaN, v, sd: Math.sqrt(v), m2, skew: m3 / Math.pow(m2, 1.5), kurt: m4 / (m2 * m2), min: n ? mn : NaN, max: n ? mx : NaN, pct, first: n ? xs[0] : NaN, last: n ? xs[n - 1] : NaN };
  }
  tqDone(s, tbl, r, res, rc) { this._cpR = r === undefined ? null : r; this.pushLog({ t: 'stata', stata: s, r: rc || '# (no R code for this)', tbl: tbl || '', res: res || '' }); this.setState({ mfCmdErr: '', mfCmdOk: '✓ ' + s }); return true; }
  // the commands of this file; false when the line belongs to another one
  tqRun(s, w0) {
    if (!this._raw) return false; const go = f => this.cqGuard(f);
    if (/^(spearman|spearma|spearm|spear|ktau)$/.test(w0)) return go(() => this.tqRank(this.tqIn(s, w0), w0 === 'ktau', s));
    if (w0 === 'alpha') return go(() => this.tqAlpha(this.tqIn(s, w0), s));
    if (w0 === 'table' && !/^table\(/.test(s)) return go(() => this.tqTable(s));
    if (/^(codebook|codeb|codebo|codeboo)$/.test(w0)) return go(() => this.tqCodebook(s));
    if (w0 === 'ds') return go(() => this.tqDs(s)); if (/^notes?$/.test(w0)) return go(() => this.tqNotes(s)); if (w0 === 'compress') return go(() => this.tqCompress(s)); if (/^level(s|so|sof)$/.test(w0)) return go(() => this.tqLevels(s));   // build .154
    return false;
  }
  // in 1/20 on the commands the console's own in-range rewriting does not know
  tqIn(s, w0) { if (!/\sin\s/i.test(s)) return s; const t = this.cqInRange('su' + s.slice(w0.length)); return w0 + t.slice(2); }
  tqR(v) { return 'df$' + (/^[A-Za-z.][\w.]*$/.test(v) ? v : '`' + v + '`'); }

  // ---- tabulate ----
  tqTabSpec() { return ['Missing', 'NOFreq', 'NOLabel', 'sort', 'subpop', 'Generate', 'SUmmarize', 'NOMeans', 'NOStandard', 'NOObs', 'MEans', 'STandard', 'Freq', 'Obs', 'Wrap']; }
  // tabulate x: frequencies, percent, cumulative percent; missing, nolabel, sort, subpop()
  tqTab1(v, mk, W, O) {
    const R = (x, n) => String(x).padStart(n), C = this.tqCat(v, mk, O), sub = O.subpop ? this.cxNum(this.tqVars(String(O.subpop), 1, 'subpop()')[0], null) : null, c = C.lv.map(() => 0);
    if (C.lv.length > 12000) throw new Error('too many values\n(' + v + ' has ' + this.fmtN(C.lv.length) + ' different values; tabulate takes up to 12,000 — group them first with recode or  egen g = cut(' + v + '), group(10)' + ')');   // build .154: the limit of [R] tabulate oneway
    let n = 0, sw = 0; for (let i = 0; i < C.code.length; i++) { const k = C.code[i]; if (k < 0) continue; const w = W ? W.a[i] : 1; if (!Number.isFinite(w) || (sub && sub[i] === 0)) continue; c[k] += w; n++; sw += w; }
    if (!C.lv.length || !n) return { tbl: 'no observations', r: { N: 0 } };
    if (W && W.kind === 'aw') { for (let k = 0; k < c.length; k++) c[k] *= n / sw; sw = n; }   // aweights sum to the number of observations
    const T = +sw.toPrecision(12), cnt = x => { const y = +x.toPrecision(12); return W && !Number.isInteger(y) ? this.cqG0(y, 11) : this.fmtN(y); }; let ord = C.lv.map((_, k) => k).filter(k => c[k] > 0 || sub || !W); if (O.sort) ord.sort((p, q) => c[q] - c[p] || p - q);
    const r = { N: W && W.kind === 'fw' ? T : n, r: ord.length }; if (O.nofreq) return { tbl: '', r };
    const lw = Math.min(43, Math.max(11, ...ord.map(k => C.lv[k].t.length))), stub = this.cxStub(v, lw), line = '-'.repeat(lw + 1) + '+-----------------------------------'; let cum = 0;   // build .154: up to what an 80-column line holds (it was 24)
    const out = [...stub.slice(0, -1).map(t => R(t, lw) + ' |'), R(stub[stub.length - 1], lw) + ' |      Freq.     Percent        Cum.', line];
    for (const k of ord) { cum += c[k]; out.push(R(C.lv[k].t.slice(0, lw), lw) + ' |' + R(cnt(c[k]), 11) + R((100 * c[k] / sw).toFixed(2), 12) + R((100 * cum / sw).toFixed(2), 12)); }
    out.push(line, R('Total', lw) + ' |' + R(cnt(T), 11) + R('100.00', 12)); return { tbl: out.join('\n'), r };
  }
  // tabulate a b: the counts, and whatever the options ask for in each cell and under the table
  tqTab2Spec() { return ['CHi2', 'Exact', 'Gamma', 'LRchi2', 'Taub', 'V', 'CCHi2', 'COlumn', 'Row', 'CLRchi2', 'CEll', 'EXPected', 'NOFreq', 'rowsort', 'colsort', 'Missing', 'Wrap', 'key', 'nokey', 'NOLabel', 'nolog', 'All', 'nochi2', 'nolrchi2', 'nov', 'nogamma', 'notaub', 'noexact', 'Firstonly', 'SUmmarize', 'NOMeans', 'NOStandard', 'NOObs', 'MEans', 'STandard', 'Freq', 'Obs']; }
  tqTab2Opts(str, cmd) {
    const O = this.tqSpec(str, this.tqTab2Spec(), ['matcell', 'matrow', 'matcol', 'collect', 'replace', 'subpop', 'plot', 'Generate', 'sort'], cmd);
    if (O.all) for (const k of ['chi2', 'lrchi2', 'v', 'gamma', 'taub']) if (!O['no' + k]) O[k] = true;
    if (O.exact !== undefined && O.exact !== true && !(+O.exact >= 1)) throw new Error('exact() takes a whole number of 1 or more'); return O;
  }
  tqTab2(yv, xv, mk, W, O) {
    const R = (x, n) => String(x).padStart(n), A = this.tqCat(yv, mk, O), B = this.tqCat(xv, mk, O), nm = W && (W.kind === 'aw' || W.kind === 'iw') && ['chi2', 'lrchi2', 'v', 'gamma', 'taub', 'exact', 'cchi2', 'clrchi2'].find(k => O[k]);
    if (nm) return { error: (nm === 'v' ? 'V' : nm) + ' not allowed with ' + W.kind + 'eights\n(for survey weights:  svyset [pw=' + W.name + ']  and then  svy: tabulate ' + yv + ' ' + xv + ')' };
    let C = A.lv.map(() => new Float64Array(B.lv.length)), n = 0, sw = 0;
    for (let i = 0; i < A.code.length; i++) { const p = A.code[i], q = B.code[i]; if (p < 0 || q < 0) continue; const w = W ? W.a[i] : 1; if (!Number.isFinite(w)) continue; C[p][q] += w; n++; sw += w; }
    if (!n) return { tbl: 'no observations', r: { N: 0 }, res: 'no observations' };
    if (W && W.kind === 'aw') for (const r of C) for (let q = 0; q < r.length; q++) r[q] *= n / sw;
    let yi = A.lv.map((_, k) => k), xi = B.lv.map((_, k) => k); const sumR = p => C[p].reduce((a, b) => a + b, 0), sumC = q => C.reduce((a, r) => a + r[q], 0);
    yi = yi.filter(p => C[p].some(x => x > 0)); xi = xi.filter(q => C.some(r => r[q] > 0));
    if (O.rowsort) yi.sort((p, q) => sumR(q) - sumR(p) || p - q); if (O.colsort) xi.sort((p, q) => sumC(q) - sumC(p) || p - q);
    if (yi.length > 1200 || xi.length > 80) return { error: 'too many values (' + yi.length + ' × ' + xi.length + '): tabulate takes up to 1,200 rows and 80 columns — group the values first with recode' };
    const yt = yi.map(p => A.lv[p].t), xt = xi.map(q => B.lv[q].t); C = yi.map(p => xi.map(q => +C[p][q].toPrecision(13)));
    const M = this.tqAssoc(C, O), { rT, cT, tot } = M, I = yi.length, J = xi.length, ex = (p, q) => rT[p] * cT[q] / tot, lr = (p, q) => C[p][q] > 0 ? 2 * C[p][q] * Math.log(C[p][q] / ex(p, q)) : 0, all = [...Array(I).keys()], allC = [...Array(J).keys()], add = (L, f) => L.reduce((a, x) => a + f(x), 0);
    const big = this.fmtN(tot).length > 10 && W, cf = x => W && !(Number.isInteger(x) && Math.abs(x) < 1e15) ? this.cqG0(x, 10) : big ? String(x) : this.fmtN(x), pc = (a, b) => b > 0 ? (100 * a / b).toFixed(2) : '.', f1 = x => x.toFixed(1);
    // each cell statistic: its line in the key, and its value for a cell, a row total, a column total and the corner
    const S = []; if (!O.nofreq) S.push(['frequency', (p, q) => cf(C[p][q]), p => cf(rT[p]), q => cf(cT[q]), () => cf(tot)]);
    if (O.expected) S.push(['expected frequency', (p, q) => f1(ex(p, q)), p => f1(rT[p]), q => f1(cT[q]), () => f1(tot)]);
    if (O.cchi2) { const h = (p, q) => (C[p][q] - ex(p, q)) ** 2 / ex(p, q); S.push(['chi2 contribution', (p, q) => f1(h(p, q)), p => f1(add(allC, q => h(p, q))), q => f1(add(all, p => h(p, q))), () => f1(add(all, p => add(allC, q => h(p, q))))]); }
    if (O.clrchi2) S.push(['lrchi2 contribution', (p, q) => f1(lr(p, q)), p => f1(add(allC, q => lr(p, q))), q => f1(add(all, p => lr(p, q))), () => f1(add(all, p => add(allC, q => lr(p, q))))]);
    if (O.row) S.push(['row percentage', (p, q) => pc(C[p][q], rT[p]), p => pc(rT[p], rT[p]), q => pc(cT[q], tot), () => pc(tot, tot)]);
    if (O.column) S.push(['column percentage', (p, q) => pc(C[p][q], cT[q]), p => pc(rT[p], tot), q => pc(cT[q], cT[q]), () => pc(tot, tot)]);
    if (O.cell) S.push(['cell percentage', (p, q) => pc(C[p][q], tot), p => pc(rT[p], tot), q => pc(cT[q], tot), () => pc(tot, tot)]);
    const out = [];
    if ((S.length > 1 && !O.nokey) || (O.key && S.length)) { const kw = Math.max(...S.map(k => k[0].length)) + 2; out.push('+' + '-'.repeat(kw) + '+', '| Key' + ' '.repeat(kw - 4) + '|', '|' + '-'.repeat(kw) + '|', ...S.map(k => { const pad = kw - k[0].length, l = Math.floor(pad / 2); return '|' + ' '.repeat(l) + k[0] + ' '.repeat(pad - l) + '|'; }), '+' + '-'.repeat(kw) + '+', ''); }
    if (M.log && !O.nolog) out.push('Enumerating sample-space combinations:', ...M.log.map((k, j) => 'stage ' + (M.log.length - j) + ':  enumerations = ' + k), '');
    if (S.length) out.push(...this.tqGrid(yv, xv, yt, xt, S, S.length > 1, 0, O.wrap));
    const T = [], z = (lab, txt) => T.push(lab.padStart(25) + ' = ' + txt), ph = p => p.toFixed(3);
    if (I > 1 && J > 1) {
      if (O.chi2) z('Pearson chi2(' + M.df + ')', R(M.chi2.toFixed(4), 8) + '   Pr = ' + ph(M.p)); if (O.lrchi2) z('Likelihood-ratio chi2(' + M.df + ')', R(M.g2.toFixed(4), 8) + '   Pr = ' + ph(M.pl));
      if (O.v) z("Cramér's V", R(M.V.toFixed(4), 8)); if (O.gamma) z('gamma', R(M.gamma.toFixed(4), 8) + '  ASE = ' + ph(M.aseG)); if (O.taub) z("Kendall's tau-b", R(M.taub.toFixed(4), 8) + '  ASE = ' + ph(M.aseT));
      if (O.exact) { if (M.pe === null) return { error: 'Fisher\'s exact test is too large for this table (Stata stops too, with error 910 or 1401, when the memory or the integers run out). Nothing was run.' }; z("Fisher's exact", R(ph(M.pe), 21)); if (M.p1 !== undefined) z("1-sided Fisher's exact", R(ph(M.p1), 21)); }
    } else if (O.chi2 || O.v || O.lrchi2 || O.exact || O.gamma || O.taub) T.push('note: ' + (O.chi2 ? 'chi2' : O.v ? "Cramér's V" : 'the test') + ' needs at least 2 rows and 2 columns with data; this table is ' + I + ' × ' + J + ', so no test was run');   // build .133
    if (T.length) out.push(...(S.length ? [''] : []), ...T);
    const small = O.chi2 && !O.exact && I > 1 && J > 1 ? add(all, p => add(allC, q => ex(p, q) < 5 ? 1 : 0)) / (I * J) : 0;
    if (small > 0) out.push('', 'note: ' + Math.round(100 * small) + '% of cells have an expected count below 5 — the chi-square p-value may be inaccurate; add  exact  for Fisher\'s exact test.');
    const r = { N: W && W.kind === 'fw' ? tot : n, r: I, c: J }; if (I > 1 && J > 1) { if (O.chi2) Object.assign(r, { chi2: M.chi2, p: M.p }); if (O.lrchi2) Object.assign(r, { chi2_lr: M.g2, p_lr: M.pl }); if (O.v) r.CramersV = M.V; if (O.gamma) Object.assign(r, { gamma: M.gamma, ase_gam: M.aseG }); if (O.taub) Object.assign(r, { taub: M.taub, ase_taub: M.aseT }); if (O.exact) { r.p_exact = M.pe; if (M.p1 !== undefined) r.p1_exact = M.p1; } }
    return { tbl: out.map(x => x.replace(/\s+$/, '')).join('\n'), r, res: I + ' × ' + J + ' table · n ' + cf(tot) + (O.chi2 && I > 1 && J > 1 ? ' · chi2(' + M.df + ') = ' + M.chi2.toFixed(2) + ' · p = ' + this.fmtP(M.p) : '') };
  }
  // the two-way grid: the row variable's label down the first column, the column variable's label centred over the cells
  tqGrid(yv, xv, yt, xt, S, rules, sm, wrap) {
    // build .154: a table wider than the line comes in pieces, each with the row totals, unless wrap is given
    const lw0 = Math.max(10, Math.min(16, Math.max(this.abbr(yv, 16).length, ...yt.map(l => l.length)))), per = Math.max(1, Math.floor((80 - lw0 - 13) / 11)); if (!wrap && xt.length > per) { const out = []; for (let a = 0; a < xt.length; a += per) { if (a) out.push('', ''); out.push(...this.tqGrid(yv, xv, yt, xt.slice(a, a + per), S.map(k => [k[0], (p, q) => k[1](p, q + a), k[2], q => k[3](q + a), k[4]]), rules, sm, true)); } return out; }
    const R = (x, n) => String(x).padStart(n), cw = 11, lw = Math.max(10, Math.min(16, Math.max(this.abbr(yv, 16).length, ...yt.map(l => l.length)))), J = xt.length, block = cw * J, sep = '-'.repeat(lw + 1) + '+' + '-'.repeat(block) + '+' + '-'.repeat(cw - 1);
    const yT = this.cxWrap(this.tqLabel(yv), lw), xT = this.cxWrap(this.tqLabel(xv), block - 1), H = Math.max(yT.length, xT.length + 1), out = [], cells = cs => cs.map((v, j) => R(v, j ? cw : cw - 1)).join('');
    for (let q = 0; q < H; q++) { const yl = yT[q - (H - yT.length)], xl = q < H - 1 ? xT[q - (H - 1 - xT.length)] : null; out.push(R(yl || '', lw) + ' |' + (q < H - 1 ? (xl ? ' '.repeat(Math.max(0, Math.ceil((block - xl.length) / 2) - (sm || 0))) + xl : '') : cells(xt.map(l => l.slice(0, 9))) + ' |' + R('Total', cw - 1))); }
    out.push(sep); const cj = [...Array(J).keys()];
    yt.forEach((l, p) => { S.forEach((k, h) => out.push(R(h ? '' : l.slice(0, lw), lw) + ' |' + cells(cj.map(q => k[1](p, q))) + ' |' + R(k[2](p), cw - 1))); if (rules) out.push(sep); });
    if (!rules) out.push(sep); S.forEach((k, h) => out.push(R(h ? '' : 'Total', lw) + ' |' + cells(cj.map(q => k[3](q))) + ' |' + R(k[4](), cw - 1))); return out;
  }
  // chi-squared statistics, Cramér's V (signed for 2 × 2), gamma and tau-b with their asymptotic errors, Fisher's test:
  // the formulas of [R] tabulate twoway, Methods and formulas
  tqAssoc(C, O) {
    const I = C.length, J = C[0].length, E = this._E, rT = C.map(r => r.reduce((a, b) => a + b, 0)), cT = C[0].map((_, q) => C.reduce((a, r) => a + r[q], 0)), n = rT.reduce((a, b) => a + b, 0), M = { rT, cT, tot: +n.toPrecision(13) }; if (I < 2 || J < 2) return M;
    let x2 = 0, g2 = 0; for (let p = 0; p < I; p++) for (let q = 0; q < J; q++) { const e = rT[p] * cT[q] / n; x2 += (C[p][q] - e) ** 2 / e; if (C[p][q] > 0) g2 += 2 * C[p][q] * Math.log(C[p][q] / e); }
    M.df = (I - 1) * (J - 1); M.chi2 = x2; M.p = E.pChi2(x2, M.df); M.g2 = g2; M.pl = E.pChi2(g2, M.df); M.V = I === 2 && J === 2 ? (C[0][0] * C[1][1] - C[0][1] * C[1][0]) / Math.sqrt(rT[0] * rT[1] * cT[0] * cT[1]) : Math.sqrt(x2 / n / Math.min(I - 1, J - 1));
    if (O.gamma || O.taub) {
      const A = C.map(r => r.map(() => 0)), D = C.map(r => r.map(() => 0)); let P = 0, Q = 0;
      for (let p = 0; p < I; p++) for (let q = 0; q < J; q++) { for (let k = 0; k < I; k++) for (let l = 0; l < J; l++) { const s = (k - p) * (l - q); if (s > 0) A[p][q] += C[k][l]; else if (s < 0) D[p][q] += C[k][l]; } P += C[p][q] * A[p][q]; Q += C[p][q] * D[p][q]; }
      const wr = n * n - rT.reduce((a, b) => a + b * b, 0), wc = n * n - cT.reduce((a, b) => a + b * b, 0), w = Math.sqrt(wr * wc), t = (P - Q) / w; let sg = 0, st = 0;
      for (let p = 0; p < I; p++) for (let q = 0; q < J; q++) { sg += C[p][q] * (Q * A[p][q] - P * D[p][q]) ** 2; st += C[p][q] * (2 * w * (A[p][q] - D[p][q]) + t * (rT[p] * wc + cT[q] * wr)) ** 2; }
      M.gamma = (P - Q) / (P + Q); M.aseG = 4 * Math.sqrt(sg) / (P + Q) ** 2; M.taub = t; M.aseT = Math.sqrt(Math.max(0, st - n ** 3 * t * t * (wr + wc) ** 2)) / (wr * wc);
    }
    if (O.exact) { const F = this.tqFisher(C); M.pe = F.p; M.p1 = F.p1; M.log = F.log; }
    return M;
  }
  // Fisher's exact test for a table of any size: the network method of Mehta and Patel (1986) that Stata runs, with the
  // columns taken from the smallest total up; log counts the ways of getting
  // to a node (distinct sums, node by node) still open at each stage, as Stata prints them
  tqFisher(C) {
    const Z = C.length > C[0].length ? C[0].map((_, q) => C.map(r => r[q])) : C.map(r => Array.from(r)), I = Z.length, J = Z[0].length, sum = a => a.reduce((x, y) => x + y, 0), rs = Z.map(sum), cs0 = Z[0].map((_, q) => sum(Z.map(r => r[q]))), n = sum(rs); if (n > 1e6) return { p: null };
    const LF = new Float64Array(n + 1); for (let k = 2; k <= n; k++) LF[k] = LF[k - 1] + Math.log(k); const lf = k => LF[k];
    const K = sum(rs.map(lf)) + sum(cs0.map(lf)) - lf(n), obs = K - sum(Z.map(r => sum(r.map(lf)))), thr = obs + 1e-7;
    if (I === 2 && J === 2) { const lo = Math.max(0, rs[0] - cs0[1]), hi = Math.min(rs[0], cs0[0]), pr = a => Math.exp(K - lf(a) - lf(rs[0] - a) - lf(cs0[0] - a) - lf(cs0[1] - rs[0] + a)); let p = 0, l = 0, u = 0; for (let a = lo; a <= hi; a++) { const x = pr(a); if (Math.log(x) <= thr) p += x; if (a <= Z[0][0]) l += x; if (a >= Z[0][0]) u += x; } return { p: Math.min(1, p), p1: Math.min(1, l, u) }; }
    const cs = cs0.slice().sort((a, b) => a - b), memo = new Map(), LIMIT = 6e6; let work = 0; class Big extends Error {}
    // the splits of one column over the rows: the sorted room left, and the sum of -log(x!)
    const split = (c, Rm, f) => { const x = new Array(I), rec = (i, left, v) => { if (++work > LIMIT) throw new Big(); if (i === I - 1) { if (left <= Rm[i]) { x[i] = left; f(Rm.map((r, k) => r - x[k]).sort((a, b) => b - a), v - lf(left)); } return; } let rest = 0; for (let k = i + 1; k < I; k++) rest += Rm[k]; for (let t = Math.max(0, left - rest); t <= Math.min(Rm[i], left); t++) { x[i] = t; rec(i + 1, left - t, v - lf(t)); } }; rec(0, c, 0); };
    const ends = (k, Rm) => { if (k === J) return [0, 0]; const key = k + ':' + Rm.join(','), h = memo.get(key); if (h) return h; let mx = -Infinity, mn = Infinity; split(cs[k], Rm, (ch, v) => { const e = ends(k + 1, ch); if (v + e[0] > mx) mx = v + e[0]; if (v + e[1] < mn) mn = v + e[1]; }); const r = [mx, mn]; memo.set(key, r); return r; };
    const total = (k, Rm) => { let N = 0, d = 0; for (const r of Rm) { N += r; d += lf(r); } let c = 0; for (let q = k; q < J; q++) c += lf(cs[q]); return lf(N) - d - c; };   // log of the sum of exp(rest) over every way to finish
    try {
      let lev = new Map([[rs.slice().sort((a, b) => b - a).join(','), new Map([[0, 1]])]]), p = 0; const log = [];
      for (let k = 0; k < J; k++) { log.push([...lev.values()].reduce((a, m) => a + m.size, 0)); const nx = new Map();
        for (const [key, pasts] of lev) split(cs[k], key.split(',').map(Number), (ch, v) => { const [mx, mn] = ends(k + 1, ch), tl = total(k + 1, ch);
          for (const [past, w] of pasts) { const t = K + past + v; if (t + mx <= thr) { p += w * Math.exp(t + tl); continue; } if (t + mn > thr) continue; const ck = ch.join(','), pk = Math.round((past + v) * 1e8) / 1e8; let m = nx.get(ck); if (!m) nx.set(ck, m = new Map()); m.set(pk, (m.get(pk) || 0) + w); } });
        lev = nx; }
      return { p: Math.min(1, p), log };
    } catch (e) { if (!(e instanceof Big)) throw e; }
    // too many nodes for the exact bounds: the Tests page's engine, whose looser bounds go further (no log of the stages)
    const col = { a: [], b: [] }; Z.forEach((r, i) => r.forEach((x, j) => { for (let t = 0; t < x; t++) { col.a.push('r' + i); col.b.push('c' + j); } }));
    const res = this._E.gmRun ? this._E.gmRun({ id: 'fisher', fields: { group: ['a'], group2: ['b'] }, options: { inputMode: 'raw' }, alpha: 0.05, data: { a: { name: 'a', type: 'categorical', values: col.a }, b: { name: 'b', type: 'categorical', values: col.b } } }) : null;
    const T = res && !res.error && !JSON.stringify(res.tables).includes('simulated') ? res.tables.find(t => t.columns.includes('P')) : null; return { p: T ? Number(T.rows[0][T.columns.indexOf('P')]) : null };
  }
  // tabulate a [b], summarize(y): means, standard deviations and frequencies of y in each cell
  tqSumWhat(O, W) { const on = { mean: O.means, sd: O.standard, freq: O.freq, obs: O.obs }, any = Object.values(on).some(Boolean), W1 = {}; for (const k of Object.keys(on)) W1[k] = any ? !!on[k] : k !== 'obs' || !!W; if (O.nomeans) W1.mean = false; if (O.nostandard) W1.sd = false; if (O.nofreq) W1.freq = false; if (O.noobs) W1.obs = false; return W1; }
  tqTabSum(vs, yv, mk, W, O) {
    const R = (x, n) => String(x).padStart(n), ya = this.cxNum(yv, mk); if (!ya) throw new Error(yv + ' is text — summarize() needs a numeric variable'); const Q = this.tqSumWhat(O, W), yc = /c$/.test(this.cqStorage(yv)[1]) ? 'c' : '', g8 = x => !Number.isFinite(x) ? '.' : W ? x.toFixed(2) : this.tqNum(x, '%10.0g' + yc), yl = this.tqLabel(yv);
    const cats = vs.map(v => this.tqCat(v, mk, O)), N = ya.length, use = []; for (let i = 0; i < N; i++) if (cats.every(c => c.code[i] >= 0) && Number.isFinite(ya[i]) && (!W || Number.isFinite(W.a[i]))) use.push(i);
    if (!use.length) return { tbl: 'no observations', r: {} };
    const st = idx => { const s = this.tqStat(ya, idx, W); return { mean: g8(s.mean), sd: s.n === 1 ? '0' : g8(s.sd), freq: W ? (Number.isInteger(+s.sw.toPrecision(12)) ? String(+s.sw.toPrecision(12)) : this.stataG(s.sw)) : this.fmtN(s.n), obs: this.fmtN(s.n), n: s.n }; };
    if (vs.length === 1) {
      const C = cats[0], by = C.lv.map(() => []); for (const i of use) by[C.code[i]].push(i); const lw = Math.min(24, Math.max(11, ...C.lv.map(l => l.t.length))), K = [['mean', '        Mean'], ['sd', '   Std. dev.'], ['freq', '       Freq.'], ['obs', '         Obs']].filter(k => Q[k[0]]), hdr = K.map(k => k[1]).join(''), wd = hdr.length, line = '-'.repeat(lw + 1) + '+' + '-'.repeat(wd);
      const tt = 'Summary of ' + yl, stub = this.cxStub(vs[0], lw), H = Math.max(2, stub.length), top = i => R(stub[i - (H - stub.length)] || '', lw) + ' |', row = (l, idx) => { const s = st(idx); return R(l.slice(0, lw), lw) + ' |' + K.map(k => R(s[k[0]], 12)).join(''); };
      const out = [...Array.from({ length: H - 1 }, (_, i) => top(i) + (i === H - 2 ? ' '.repeat(Math.max(1, Math.ceil((wd - tt.length) / 2))) + tt : '')), top(H - 1) + hdr, line, ...C.lv.map((l, k) => by[k].length ? row(l.t, by[k]) : null).filter(Boolean), line, row('Total', use)];
      return { tbl: out.join('\n'), r: {} };
    }
    if (W) throw new Error('tabulate with two variables and summarize() takes no weights here. Nothing was run; table ' + vs.join(' ') + ', statistic(mean ' + yv + ') takes them.');
    const [A, B] = cats, by = new Map(), get = (p, q) => by.get(p + '|' + q) || []; for (const i of use) for (const k of [A.code[i] + '|' + B.code[i], A.code[i] + '|T', 'T|' + B.code[i], 'T|T']) { if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
    const yi = A.lv.map((_, k) => k).filter(k => get(k, 'T').length), xi = B.lv.map((_, k) => k).filter(k => get('T', k).length), memo = new Map(), S1 = (p, q) => { const k = p + '|' + q; if (!memo.has(k)) memo.set(k, get(p, q).length ? st(get(p, q)) : { mean: '.', sd: '.', freq: '0', obs: '0' }); return memo.get(k); };
    const names = [['mean', 'Means'], ['sd', 'Standard Deviations'], ['freq', 'Frequencies'], ['obs', 'Number of Observations']].filter(k => Q[k[0]]), S = names.map(k => [k[1], (p, q) => S1(yi[p], xi[q])[k[0]], p => S1(yi[p], 'T')[k[0]], q => S1('T', xi[q])[k[0]], () => S1('T', 'T')[k[0]]]);
    const ti = names.map(k => k[1]), title = (ti.length > 1 ? ti.slice(0, -1).join(', ') + ' and ' + ti[ti.length - 1] : ti[0]) + ' of ' + yl;
    return { tbl: [' '.repeat(Math.max(0, Math.floor((75 - title.length) / 2))) + title, '', ...this.tqGrid(vs[0], vs[1], yi.map(k => A.lv[k].t), xi.map(k => B.lv[k].t), S, S.length > 1, 1, O.wrap)].join('\n'), r: {} };
  }

  // ---- table (Stata 17 and later) ----
  // Rows, columns and separate tables from variables and the keywords result and var; statistic() as in [R] table summary;
  // the keywords left out are placed by the rules of [R] table, Specifying the table layout
  tqTable(s) {
    const ci = this.cxTopComma(s), P = this.cxSplit(ci < 0 ? s : s.slice(0, ci)), E1 = m => { throw new Error(m); };
    const O = this.tqSpec(ci < 0 ? '' : s.slice(ci + 1), ['STATistic*', 'NFORmat*', 'SFORmat*', 'TOTals', 'NOTOTals', 'Missing', 'ZEROcounts', 'LISTwise'], ['COMmand', 'TItle', 'TITLEStyles', 'NOTE', 'NOTEStyles', 'EXPORT', 'SHOWcounts', 'NOWRAPnotes', 'WRAPnotes', 'NAME', 'APPend', 'REPlace', 'LABel', 'STYle', 'MARKvar', 'CIDelimiter', 'STARs', 'Contents'], 'table');
    // the layout: up to three specifications, in parentheses or as bare names
    const head = P.toks.join(' ').trim(), spec = []; { let i = 0; while (i < head.length) { if (head[i] === ' ') { i++; continue; } if (head[i] === '(') { const j = head.indexOf(')', i); if (j < 0) E1('too few )'); spec.push(head.slice(i + 1, j).trim()); i = j + 1; } else { const m = /^[^\s(]+/.exec(head.slice(i)); spec.push(m[0]); i += m[0].length; } } }
    if (!head.includes('(') && spec.length > 2) spec.splice(0, spec.length - 1, spec.slice(0, -1).join(' '));   // build .154: table a b c, without parentheses: a and b down the rows, c across
    if (spec.length > 3) E1('table takes up to three specifications: table (rows) (columns) (separate tables)'); while (spec.length < 3) spec.push('');
    const dims = spec.map(t => t.split(/\s+/).filter(Boolean).flatMap(k => /^(result|var)$/.test(k) && !this._raw.names.includes(k) ? [{ t: k }] : /^(across|colname|command|statcmd)$/.test(k) && !this._raw.names.includes(k) ? E1('table, ' + k + ' is not available here. Nothing was run.') : this.tqVars(k.replace(/^i\./, ''), 1, 'table').map(v => ({ t: 'v', v }))));
    const gv = [...new Set(dims.flat().filter(d => d.t === 'v').map(d => d.v))]; if (gv.length > 5) E1('table takes up to 5 categorical variables here');
    const W = this.tqWeight(P, ['fw', 'aw', 'pw', 'iw'], null), mk = this.tqMask(P.ifs);
    // the statistics
    const NAMES = { frequency: 'Frequency', sumw: 'Sum of weights', mean: 'Mean', semean: 'Standard error of the mean', sebinomial: 'Standard error of the mean, binomial', sepoisson: 'Standard error of the mean, Poisson', variance: 'Variance', sd: 'Standard deviation', skewness: 'Skewness', kurtosis: 'Kurtosis', cv: 'Coefficient of variation', count: 'Number of nonmissing values', median: 'Median', q1: 'First quartile', q2: 'Second quartile', q3: 'Third quartile', iqr: 'Interquartile range', min: 'Minimum value', max: 'Maximum value', range: 'Range', first: 'First value', last: 'Last value', firstnm: 'First nonmissing value', lastnm: 'Last nonmissing value', total: 'Total', rawtotal: 'Unweighted total', fvfrequency: 'Factor-variable frequency', fvrawfrequency: 'Factor-variable unweighted frequency', fvproportion: 'Factor-variable proportion', fvrawproportion: 'Factor-variable unweighted proportion', fvpercent: 'Factor-variable percent', fvrawpercent: 'Factor-variable unweighted percent', proportion: 'Proportion', percent: 'Percent', rawproportion: 'Unweighted proportion', rawpercent: 'Unweighted percent' }, SYN = { freq: 'frequency', var: 'variance', fvfreq: 'fvfrequency' };
    const RATIO = /^(raw)?(proportion|percent)$/, st = [], resOf = k => { k = SYN[k] || k; if (NAMES[k]) return k; const m = /^p(\d{1,2}(?:\.\d+)?)$/.exec(k); return m && +m[1] > 0 && +m[1] < 100 ? k : null; };
    for (const t of O.statistic || [W ? 'sumw' : 'frequency']) {   // build .161: with any weight the table has the sum of the weights
      const c = this.cxTopComma(String(t)), body = (c < 0 ? String(t) : t.slice(0, c)).trim().split(/\s+/).filter(Boolean), so = c < 0 ? '' : t.slice(c + 1), k = resOf((body.shift() || '').toLowerCase()); if (!k) E1('statistic(' + t + '): unknown statistic');
      if (k === 'frequency' || k === 'sumw') { if (body.length) E1('statistic ' + k + ' incorrectly specified;\nvarlist not allowed'); if (k === 'frequency' && W && W.kind !== 'fw') E1('statistic(frequency) with ' + W.kind + 'eights is not available here; statistic(sumw) gives the sum of the weights. Nothing was run.'); st.push({ k, v: null }); continue; }
      if (RATIO.test(k)) { let ac = null; if (so) { const S2 = this.tqSpec(so, ['across', 'total'], [], 'statistic(' + k + ')'); if (S2.total) E1('statistic(' + k + ', total()) is not available here. Nothing was run.'); if (S2.across) ac = String(S2.across).split(/[\s#]+/).filter(Boolean).map(v => { const x = this.cxVarFind(v); if (!x || !gv.includes(x)) E1('across(): ' + v + ' is not in the table\'s rows, columns or tables'); return x; }); } if (body.length) this.tqVars(body.join(' '), 1, 'statistic()').forEach(v => st.push({ k, v, ac })); else st.push({ k, v: null, ac }); continue; }
      if (so) E1('statistic(' + k + '): option not allowed'); if (!body.length) E1('statistic(' + k + ') needs a variable, e.g.  statistic(' + k + ' income)');
      for (const v of this.tqVars(body.join(' ').replace(/\bi\./g, ''), 1, 'statistic()')) { if (/^fv/.test(k)) this.tqCat(v, mk, {}).lv.forEach(l => st.push({ k, v, fv: l.x, lab: this.tqLabel(v) + '=' + l.t })); else st.push({ k, v }); }
    }
    if (W && W.kind !== 'fw') { const bad = st.find(q => W.kind === 'pw' ? /^(sd|variance|semean|sebinomial|sepoisson|cv|skewness|kurtosis)$/.test(q.k) : q.k === 'total' || W.kind === 'iw' && !/^(mean|sumw|percent|proportion|count)$/.test(q.k)); if (bad) E1('statistic(' + bad.k + ') with ' + W.kind + 'eights is not available here. Nothing was run.'); }
    if (new Set(st.filter(q => q.ac).map(q => q.k + '|' + q.ac.join('#'))).size > new Set(st.filter(q => q.ac).map(q => q.k)).size) E1('table with two across() specifications of one statistic is not available here. Nothing was run.');
    const results = [...new Set(st.map(q => q.k))], keyV = q => q.v == null ? '' : q.fv !== undefined ? q.v + '=' + q.fv : q.v, svars = [...new Set(st.map(keyV))];   // build .154: '' for a statistic of no variable (frequency), a level of its own next to the others
    // place the keywords that the layout needs and does not name
    const has = t => dims.some(d => d.some(x => x.t === t)), need = []; if (results.length > 1 && !has('result')) need.push('result'); if (svars.length > (svars.includes('') && (dims[1].length || !dims[0].length) ? 2 : 1) && !has('var')) need.push('var');
    if (!need.length && !has('result') && (!dims[0].length || !dims[1].length) && !(has('var') && dims[0].length + dims[1].length > 1)) need.push('result');
    if (need.length) { const t = need.map(k => ({ t: k })); if (!dims[0].length) dims[0] = t; else if (!dims[1].length) dims[1] = t; else dims[0].push(...t); }
    if (results.length === 1 && has('var')) dims.forEach((d, i) => { dims[i] = d.filter(x => x.t !== 'result'); });   // one statistic: the variables say it all
    // the rows in use, and the observations of every combination of levels and totals
    const cat = gv.map(v => this.tqCat(v, mk, { missing: O.missing })), N = this._raw.n, use = []; const lwv = O.listwise ? [...new Set(st.filter(q => q.v).map(q => q.v))].map(v => this.cxNum(v, mk)).filter(Boolean) : [];
    for (let i = 0; i < N; i++) if ((!mk || mk[i]) && cat.every(c => c.code[i] >= 0) && (!W || Number.isFinite(W.a[i])) && lwv.every(a => Number.isFinite(a[i]))) use.push(i); if (!use.length) E1('no observations');
    const cells = new Map(), nk = 1 << gv.length; for (const i of use) for (let m = 0; m < nk; m++) { let k = ''; for (let j = 0; j < gv.length; j++) k += (m >> j & 1 ? 'T' : cat[j].code[i]) + '|'; let a = cells.get(k); if (!a) cells.set(k, a = []); a.push(i); }
    const keyOf = L => L.map(x => x + '|').join(''), cache = new Map(), numA = new Map(), arr = v => { if (!numA.has(v)) numA.set(v, this.cxNum(v, mk)); const a = numA.get(v); if (!a) E1(v + ' is text; statistic() needs a numeric variable'); return a; };
    // totals to show: the variables that keep their level (the others are totals)
    const tset = O.totals !== undefined && O.totals !== true ? String(O.totals).trim().split(/\s+/).map(t => t.split('#').map(v => this.cxVarFind(v.replace(/^i\./, '')) || E1('totals(): variable ' + v + ' not found')).sort().join('#')) : null;
    const shown = L => { if (!L.includes('T')) return true; if (O.nototals) return false; return !tset || tset.includes(gv.filter((v, j) => L[j] !== 'T').sort().join('#')); };
    const wsum = (idx, rawW) => !W || rawW ? idx.length : idx.reduce((a, i) => a + W.a[i], 0), sumOf = (q, idx) => { if (!q.v) return wsum(idx, /^raw/.test(q.k)); const a = arr(q.v); return idx.reduce((t, i) => t + (Number.isFinite(a[i]) ? a[i] * (W && !/^raw/.test(q.k) ? W.a[i] : 1) : 0), 0); };
    const value = (q, L) => { const idx = cells.get(keyOf(L)); if (!idx) return null; const k = q.k;
      if (k === 'frequency' || k === 'sumw') return wsum(idx); if (RATIO.test(k)) { const D = (q.ac ? L.map((x, j) => q.ac.includes(gv[j]) ? 'T' : x) : L.map(() => 'T')), den = cells.get(keyOf(D)); return (/percent/.test(k) ? 100 : 1) * sumOf(q, idx) / sumOf(q, den); }
      if (/^fv/.test(k)) { const c = this._raw.cols[this._raw.names.indexOf(q.v)], nc = c.k === 'n' ? arr(q.v) : c.a, hit = idx.filter(i => nc[i] === q.fv), all = idx.filter(i => c.k === 'n' ? Number.isFinite(nc[i]) : nc[i] != null && nc[i] !== ''), rw = /^fvraw/.test(k), a = wsum(hit, rw), b = wsum(all, rw); return /frequency/.test(k) ? a : (/percent/.test(k) ? 100 : 1) * a / b; }
      if (k === 'first' || k === 'last') return arr(q.v)[idx[k === 'first' ? 0 : idx.length - 1]];
      const ck = q.v + '|' + keyOf(L); if (!cache.has(ck)) cache.set(ck, this.tqStat(arr(q.v), idx, W)); const x = cache.get(ck);
      return k === 'mean' ? x.mean : k === 'sd' ? x.sd : k === 'variance' ? x.v : k === 'semean' ? x.sd / Math.sqrt(x.N) : k === 'sebinomial' ? Math.sqrt(x.mean * (1 - x.mean) / x.N) : k === 'sepoisson' ? Math.sqrt(x.mean / x.N) : k === 'skewness' ? x.skew : k === 'kurtosis' ? x.kurt : k === 'cv' ? x.sd / x.mean : k === 'count' ? x.N : k === 'median' || k === 'q2' ? x.pct(50) : k === 'q1' ? x.pct(25) : k === 'q3' ? x.pct(75) : k === 'iqr' ? x.pct(75) - x.pct(25) : k === 'min' ? x.min : k === 'max' ? x.max : k === 'range' ? x.max - x.min : k === 'firstnm' ? x.first : k === 'lastnm' ? x.last : k === 'total' ? x.sum : k === 'rawtotal' ? x.rawsum : x.pct(+k.slice(1)); };
    // formats: whole numbers with commas for counts, %9.2f for percentages, %9.0g for the rest, then nformat() and sformat()
    const fmtOf = {}, sfOf = {}, rlist = t => t.split(/\s+/).filter(Boolean).map(x => resOf(x.toLowerCase()) || E1('format: ' + x + ' is not a statistic of this table'));
    for (const t of O.nformat || []) { const m = /^(%\S+?)(?:\s+([^,]*))?(?:,\s*(basestyle))?$/.exec(String(t).trim()); if (!m || !/^%-?0?\d+(\.\d+)?[fgec]c?$/.test(m[1])) E1('nformat(' + t + '): invalid format'); const L = rlist(m[2] || ''); (L.length ? L : results).forEach(k => { fmtOf[k] = m[1]; }); }
    for (const t of O.sformat || []) { const m = /^"([^"]*)"\s*(.*)$/.exec(String(t).trim()); if (!m || !m[1].includes('%s')) E1('sformat() takes a text with %s in quotes, e.g.  sformat("(%s)" sd)'); const L = rlist(m[2] || ''); (L.length ? L : results).forEach(k => { sfOf[k] = m[1]; }); }
    const cnt = k => k === 'frequency' || k === 'count' || /^fv(raw)?frequency$/.test(k), show = (q, x) => { if (x === null) return cnt(q.k) && O.zerocounts ? '0' : ''; let t = !Number.isFinite(x) ? '.' : fmtOf[q.k] ? this.tqNum(x, fmtOf[q.k]) : cnt(q.k) ? this.tqCommas(String(+x.toPrecision(15)).includes('.') ? this.stataG(x) : String(+x.toPrecision(15))) : /percent$/.test(q.k) ? this.tqCommas(x.toFixed(2)) : /^(raw)?total$/.test(q.k) ? this.tqTotal(x) : this.stataG(x); return sfOf[q.k] ? sfOf[q.k].replace(/%s/g, t).replace(/%%/g, '%').replace(/\\\\/g, '\\') : t; };
    // walk a specification: every leaf with its levels, and the lines of titles and levels that lead to it
    const levels = d => d.t === 'v' ? [...cat[gv.indexOf(d.v)].lv.map((l, j) => ({ c: j, t: l.t })), { c: 'T', t: 'Total' }] : d.t === 'result' ? results.map(k => ({ k, t: NAMES[k] || k.slice(1) + (/1$/.test(k) && !/11$/.test(k) ? 'st' : /2$/.test(k) && !/12$/.test(k) ? 'nd' : /3$/.test(k) && !/13$/.test(k) ? 'rd' : 'th') + ' percentile' })) : svars.map(v => ({ v, t: v === '' ? '' : (st.find(q => keyV(q) === v) || {}).lab || this.tqLabel(v) }));
    const leaves = D => { const out = [], rec = (i, sel, path) => { if (i === D.length) { out.push({ sel, path }); return; } for (const l of levels(D[i])) { const x = { ...sel }; if (D[i].t === 'v') x[D[i].v] = l.c; else if (D[i].t === 'result') x._k = l.k; else x._v = l.v; rec(i + 1, x, [...path, { d: D[i], l }]); } }; rec(0, {}, []); return out; };
    const cellOf = (...S1) => { const x = Object.assign({}, ...S1), L = gv.map(v => x[v]); if (!shown(L)) return undefined; const q = st.find(z => (x._k === undefined || z.k === x._k) && (x._v === undefined || keyV(z) === x._v)); return q ? show(q, value(q, L)) : undefined; };
    const tabs = leaves(dims[2]), rows = leaves(dims[0]), cols = leaves(dims[1]), blocks = [];
    for (const tb of tabs) {
      const G = rows.map(r => cols.map(c => cellOf(tb.sel, r.sel, c.sel))), rk = rows.map((_, i) => i).filter(i => G[i].some(x => x !== undefined && x !== '')), ck = cols.map((_, j) => j).filter(j => rk.some(i => G[i][j] !== undefined && G[i][j] !== '')); if (!rk.length) continue;
      const head = tb.path.map(p => (p.d.t === 'v' ? this.tqLabel(p.d.v) + ' = ' : '') + p.l.t).join(', '); blocks.push((head ? head + '\n' : '') + this.tqLayout(rk.map(i => rows[i].path), ck.map(j => cols[j].path), rk.map(i => ck.map(j => G[i][j] || ''))));
    }
    const sets = Array.from({ length: nk }, (_, m) => gv.filter((v, j) => !(m >> j & 1))).filter(S => shown(gv.map(v => S.includes(v) ? 0 : 'T'))), rc = this.crIf(this.crTable(gv, st, W ? this._raw.names.find(n => n.toLowerCase() === String(P.wv).toLowerCase()) || P.wv : '', W ? W.kind : '', O, sets), P.ifs);   // build .158: src/console-r.js
    return this.tqDone(s, blocks.join('\n\n'), { N: W && W.kind === 'fw' ? use.reduce((a, i) => a + W.a[i], 0) : use.length }, '', rc);
  }
  // a total as table prints it: commas, and 6 digits when it has decimals (781.276, 1,618.89)
  tqTotal(x) { if (Number.isInteger(x) && Math.abs(x) < 1e7) return this.tqCommas(String(x)); const t = this.cqG0(x, 8); return /e/.test(t) ? this.stataG(x) : this.tqCommas(t); }
  // the grid of table: titles and levels of the rows down the left (two spaces for each level down), the columns' own titles
  // centred over them; a column is as wide as its widest text, two blanks before the first and three before the others
  tqLayout(rows, cols, G) {
    const R = (x, n) => String(x).padStart(n), stub = [], body = []; let prev = [];
    rows.forEach((path, i) => { let ind = 0, k = 0; while (k < path.length - 1 && prev[k] && prev[k].l === path[k].l && prev.slice(0, k).every((p, z) => p.l === path[z].l)) k++;
      path.forEach((p, d) => { const title = p.d.t === 'v', newTitle = title && (d > k || (d === k && !(prev.length && prev.slice(0, d).every((q, z) => q.l === path[z].l) && prev[d] && prev[d].d === p.d))); if (title) { if (newTitle) { stub.push('  '.repeat(ind) + this.tqLabel(p.d.v)); body.push(null); } ind++; } if (d >= k) { stub.push('  '.repeat(ind) + p.l.t); body.push(d === path.length - 1 ? i : null); } ind++; }); prev = path; });
    const J = cols.length, w = cols.map((c, j) => Math.max(...G.map(r => r[j].length), 1)), nd = cols.length ? cols[0].length : 0, heads = [];
    for (let d = 0; d < nd; d++) { const D = cols[0][d].d, same = (a, b, m) => a.slice(0, m).every((p, z) => p.l === b[z].l), spans = m => { const S = []; cols.forEach((c, j) => { const l = S[S.length - 1]; if (l && same(cols[l.a], c, m)) l.b = j; else S.push({ a: j, b: j }); }); return S; };
      if (D.t === 'v') heads.push(spans(d).map(z => ({ ...z, t: this.tqLabel(D.v), mid: true }))); heads.push(spans(d + 1).map(z => ({ ...z, t: cols[z.a][d].l.t, mid: d < nd - 1 }))); }
    const gap = j => j ? 3 : 2, inner = z => { let t = 0; for (let j = z.a; j <= z.b; j++) t += w[j] + (j > z.a ? gap(j) : 0); return t; };
    for (const h of heads.slice().reverse()) for (const z of h) { let more = z.t.length - inner(z); for (let j = z.b; more > 0; j = j > z.a ? j - 1 : z.b) { w[j]++; more--; } }
    const line = h => h.map(z => { const n = inner(z), l = z.mid ? Math.ceil((n - z.t.length) / 2) : n - z.t.length; return ' '.repeat(gap(z.a) + l) + z.t + ' '.repeat(n - l - z.t.length); }).join(''), sw = Math.max(...stub.map(t => t.length)) + 1, TW = w.reduce((a, x, j) => a + x + gap(j), 0), rule = '-'.repeat(sw + 1 + TW);
    const plain = heads.length === 1 && heads[0].every(z => z.t === ''), out = [rule]; if (heads.length && !plain) out.push(...heads.map(h => ' '.repeat(sw) + '|' + line(h)), '-'.repeat(sw) + '+' + '-'.repeat(TW));
    stub.forEach((t, i) => out.push(t.padEnd(sw) + '|' + (body[i] === null ? ' '.repeat(TW) : G[body[i]].map((x, j) => ' '.repeat(gap(j)) + R(x, w[j])).join('')))); out.push(rule); return out.map(x => x.replace(/\s+$/, '')).join('\n');
  }

  // ---- tabstat ----
  tqTabstat(vars, mk, W, opt) {
    const R = (v, n) => String(v).padStart(n), O = this.tqSpec(opt, ['BY', 'STATistics', 'STATS', 'Statistics', 'LAbelwidth', 'VArwidth', 'Columns', 'Format', 'CAsewise', 'NOTotal', 'Missing', 'NOSEParator', 'LOngstub', 'save'], [], 'tabstat');
    const NAMES = { mean: 'Mean', sd: 'SD', n: 'N', count: 'N', sum: 'Sum', min: 'Min', max: 'Max', range: 'Range', var: 'Variance', variance: 'Variance', cv: 'CV', semean: 'se(mean)', median: 'p50', iqr: 'IQR', skewness: 'Skewness', kurtosis: 'Kurtosis' }, PC = ['p1', 'p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p95', 'p99']; PC.forEach(p => { NAMES[p] = p; });
    const want = String(O.statistics || O.stats || 'mean').toLowerCase().split(/[\s,]+/).filter(Boolean).flatMap(x => x === 'q' ? ['p25', 'p50', 'p75'] : [x]).map(x => NAMES[x] ? x : Object.keys(NAMES).find(k => k.startsWith(x) && x.length >= (k === 'kurtosis' ? 1 : 2)) || x), bad = want.filter(x => !NAMES[x]);
    if (bad.length) throw new Error('unknown statistic: ' + bad.join(', ') + ' — tabstat has mean sd n sum min max range variance cv semean median p1 p5 p10 p25 p50 p75 p90 p95 p99 iqr q skewness kurtosis');
    const A = vars.map(v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is text — tabstat needs numeric variables'); return a; }), N = this._raw.n;
    const fm = vars.map(v => O.format === true ? this.cqStorage(v)[1] : O.format ? String(O.format) : ''); if (O.format && O.format !== true && !/^%-?0?\d+(\.\d+)?[fgec]c?$|^%-?t[cCdwmqhy]/.test(O.format)) throw new Error('invalid %format');
    const num = (x, j) => fm[j] ? this.tqNum(x, fm[j]) : this.stataG(x), wd = 1 + Math.max(9, ...fm.map(f => +(/^%-?0?(\d+)/.exec(f) || [0, 9])[1]));
    const cv = String(O.columns || (vars.length > 1 ? 'variables' : 'statistics')).toLowerCase(), stc = 'statistics'.startsWith(cv); if (!stc && !'variables'.startsWith(cv)) throw new Error('columns() takes variables or statistics');
    const val = (q, k) => k === 'mean' ? q.mean : k === 'sd' ? q.sd : k === 'n' || k === 'count' ? q.N : k === 'sum' ? q.sum : k === 'min' ? q.min : k === 'max' ? q.max : k === 'range' ? q.max - q.min : k === 'var' || k === 'variance' ? q.v : k === 'cv' ? q.sd / q.mean : k === 'semean' ? q.sd / Math.sqrt(q.N) : k === 'iqr' ? q.pct(75) - q.pct(25) : k === 'skewness' ? q.skew : k === 'kurtosis' ? q.kurt : q.pct(k === 'median' ? 50 : +k.slice(1));
    let by = null, C = null; if (O.by !== undefined) { if (O.by === true) throw new Error('by() needs a variable'); const g = this.tqVars(String(O.by), 1, 'by()'); if (g.length !== 1) throw new Error('by() takes one variable'); by = g[0]; C = this.tqCat(by, mk, { missing: O.missing }); if (C.lv.length > 1000) throw new Error(by + ' has ' + C.lv.length + ' groups; tabstat, by() takes at most 1,000 here'); }
    // the sample: rows with a by() value (or missing, when asked), and complete rows only with casewise
    const all = []; for (let i = 0; i < N; i++) if ((!mk || mk[i]) && (!C || C.code[i] >= 0) && (!W || Number.isFinite(W.a[i])) && (!O.casewise || A.every(a => Number.isFinite(a[i])))) all.push(i); if (!all.length) throw new Error('no observations');
    const cells = idx => { const Q = A.map(a => this.tqStat(a, idx, W)), f = (q, k, j) => k === 'n' || k === 'count' ? (fm[j] && O.format !== true ? num(val(q, k), j) : String(val(q, k))) : num(val(q, k), j); return stc ? vars.map((v, j) => want.map(k => f(Q[j], k, j))) : want.map(k => Q.map((q, j) => f(q, k, j))); };
    const vw = O.varwidth ? Math.max(8, Math.min(32, +O.varwidth || 12)) : 12, cols = stc ? want.map(k => NAMES[k]) : vars.map(v => this.abbr(v, 8)), sub = stc ? vars.map(v => this.abbr(v, vw)) : want.map(k => NAMES[k]), sw2 = stc ? vw : 8, nC = cols.length, line = r => r.map(x => R(x, wd)).join(''), out = [], r = {};
    const res = want.length + ' statistic' + (want.length === 1 ? '' : 's') + ' for ' + vars.length + ' variable' + (vars.length === 1 ? '' : 's') + (by ? ' by ' + by : '');
    if (!by) { const X = cells(all), w0 = stc ? vw : 8; out.push(R(stc ? 'Variable' : 'Stats', w0) + ' |' + line(cols), '-'.repeat(w0 + 1) + '+' + '-'.repeat(wd * nC), ...X.map((x, i) => R(sub[i], w0) + ' |' + line(x)), '-'.repeat(w0 + 2 + wd * nC)); if (O.save) r.StatTotal = { rows: want.length, cols: vars.length }; return { tbl: out.join('\n'), res, r }; }
    const grp = C.lv.map(() => []); for (const i of all) grp[C.code[i]].push(i);
    const byT = C.text || !!(this._raw.vlabs && this._raw.vlabs[by] && this._raw.vlabs[by].size), lab = +O.labelwidth || 16, bw = Math.min(Math.max(8, Math.min(32, lab)), Math.max(byT ? 6 : 8, ...C.lv.map(l => l.t.length), byT ? Math.min(8, by.length) : 0)), long = !!O.longstub || O.varwidth !== undefined, B = [...C.lv.map((l, k) => [l.t.slice(0, bw), grp[k]]), ...(O.nototal ? [] : [['Total', all]])], sep = (long ? '-'.repeat(bw + sw2 + 2) : '-'.repeat(bw + 1)) + '+' + '-'.repeat(wd * nC);
    if (!long) { const gl = (this.effMeta(by) || {}).label; out.push(stc ? 'Summary for variables: ' + vars.join(' ') : 'Summary statistics: ' + want.map(k => NAMES[k]).join(', '), 'Group variable: ' + by + (gl && gl !== by ? ' (' + gl + ')' : '') + ' ', '', R(this.abbr(by, bw), bw) + ' |' + line(cols), sep); }
    else out.push(this.abbr(by, bw).padEnd(bw) + ' ' + R(stc ? 'Variable' : 'Stats', sw2) + ' |' + line(cols), sep);
    B.forEach(([t, idx], k) => { const X = cells(idx), tot = k === B.length - 1 && !O.nototal; if (k && !O.noseparator && (X.length > 1 || long || tot)) out.push(sep); else if (tot) out.push(sep); X.forEach((x, i) => out.push((long ? (i ? '' : t).padEnd(bw) + ' ' + R(sub[i], sw2) : R(i ? '' : t, bw)) + ' |' + line(x))); if (O.save) { if (tot) r.StatTotal = { rows: want.length, cols: vars.length }; else { r['name' + (k + 1)] = t; r['Stat' + (k + 1)] = { rows: want.length, cols: vars.length }; } } });
    out.push('-'.repeat((long ? bw + sw2 + 3 : bw + 2) + wd * nC)); return { tbl: out.join('\n'), res, r };
  }

  // ---- correlate and pwcorr: one pair, with Stata's degrees of freedom for each weight ----
  tqCorr(a, b, W, use) {
    let n = 0, sw = 0, ma = 0, mb = 0; const ok = []; for (let i = 0; i < a.length; i++) if ((!use || use[i]) && Number.isFinite(a[i]) && Number.isFinite(b[i]) && (!W || Number.isFinite(W.a[i]))) { ok.push(i); const w = W ? W.a[i] : 1; n++; sw += w; ma += w * a[i]; mb += w * b[i]; } ma /= sw; mb /= sw;
    let saa = 0, sbb = 0, sab = 0; for (const i of ok) { const w = W ? W.a[i] : 1, p = a[i] - ma, q = b[i] - mb; saa += w * p * p; sbb += w * q * q; sab += w * p * q; }
    const N = W && W.kind === 'fw' ? sw : n, rho = saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : NaN, r1 = Number.isFinite(rho) ? Math.max(-1, Math.min(1, rho)) : NaN;
    return { n: N, r: r1, p: N > 2 && Number.isFinite(r1) ? (Math.abs(r1) >= 1 - 1e-15 ? 0 : this._E.pT(r1 * Math.sqrt((N - 2) / (1 - r1 * r1)), N - 2)) : NaN, cov: N > 1 ? sab / sw * N / (N - 1) : NaN, ma, sa: Math.sqrt(saa / sw * N / (N - 1)) };
  }

  // the three alternatives of a t test, each centred over its probability
  tqHa(a, b, c) { let l = ''; [[a, 21], [b, 79], [c, 139]].forEach(([t, w]) => { t = t.trim(); l = l.padEnd(Math.floor((w - t.length) / 2)) + t; }); return l; }

  // Bartlett's test under oneway: the groups with a variance; aweights are scaled to sum to the number of observations
  tqBartlett(d) {
    const L = this.meansGroups(d); if (!L) return ''; const N = L.reduce((t, x) => t + x.n, 0), sc = d.w ? N / L.reduce((t, x) => t + x.sw, 0) : 1, U = L.filter(x => x.n > 1 && x.ssw > 0), k = U.length; if (k < 2) return ''; const v = U.reduce((t, x) => t + x.n, 0) - k, sp = sc * U.reduce((t, x) => t + x.ssw, 0) / v;
    const b = (v * Math.log(sp) - U.reduce((t, x) => t + (x.n - 1) * Math.log(sc * x.ssw / (x.n - 1)), 0)) / (1 + (U.reduce((t, x) => t + 1 / (x.n - 1), 0) - 1 / v) / (3 * (k - 1))), one = L.filter(x => x.n === 1).length, zero = L.length - k - one;
    return "\n\nBartlett's equal-variances test: chi2(" + (k - 1) + ') = ' + b.toFixed(4).padStart(8) + '    Prob>chi2 = ' + this._E.pChi2(b, k - 1).toFixed(3) + (one || zero ? "\n\nnote: Bartlett's test performed on cells with positive variance:" + (one ? '\n      ' + one + ' single-observation cells not used' : '') + (zero ? '\n      ' + zero + ' multiple-observation cells not used' : '') : '');
  }

  // ---- spearman and ktau ----
  // Stata 19: the p-value of Spearman's rho comes from a beta distribution with the first four moments of the exact
  // permutation distribution ([R] spearman, Methods and formulas); it was the t approximation of older releases
  tqRho(x, y) {
    const n = x.length, rank = v => { const o = v.map((_, i) => i).sort((i, j) => v[i] - v[j]), r = new Array(n); for (let i = 0; i < n;) { let j = i; while (j + 1 < n && v[o[j + 1]] === v[o[i]]) j++; for (let k = i; k <= j; k++) r[o[k]] = (i + j) / 2 + 1; i = j + 1; } return r; }, c = v => { const m = (n + 1) / 2; return v.map(z => z - m); };
    const a = c(rank(x)), b = c(rank(y)), ps = (v, k) => v.reduce((t, z) => t + z ** k, 0), a2 = ps(a, 2), b2 = ps(b, 2); let T = 0; for (let i = 0; i < n; i++) T += a[i] * b[i]; if (!(a2 > 0 && b2 > 0)) return { n, rho: NaN, p: NaN, lo: NaN, hi: NaN };
    const rho = T / Math.sqrt(a2 * b2), a3 = ps(a, 3), b3 = ps(b, 3), a4 = ps(a, 4), b4 = ps(b, 4), v = a2 * b2 / (n - 1);
    // the sums over distinct indexes, from power sums (the ranks have mean 0)
    const E3 = a3 * b3 / n + 3 / (n * (n - 1)) * a3 * b3 + (n > 2 ? 36 / (n * (n - 1) * (n - 2)) * (a3 / 3) * (b3 / 3) : 0);
    const E4 = a4 * b4 / n + 4 / (n * (n - 1)) * a4 * b4 + 12 / (n * (n - 1)) * ((a2 * a2 - a4) / 2) * ((b2 * b2 - b4) / 2) + (n > 2 ? 24 / (n * (n - 1) * (n - 2)) * (a4 - a2 * a2 / 2) * (b4 - b2 * b2 / 2) : 0) + (n > 3 ? 576 / (n * (n - 1) * (n - 2) * (n - 3)) * (a2 * a2 / 8 - a4 / 4) * (b2 * b2 / 8 - b4 / 4) : 0);
    const g3 = E3 / Math.pow(v, 1.5), g4 = E4 / (v * v), r = 6 * (g4 - g3 * g3 - 1) / (6 + 3 * g3 * g3 - 2 * g4), d2 = 1 - 24 * (r + 1) / ((r + 2) * (r + 3) * g4 - 3 * (r - 6) * (r + 1)), d = Math.sqrt(Math.max(0, d2)), s1 = r * (1 - d) / 2, s2 = r * (1 + d) / 2, al = g3 > 0 ? s1 : s2, be = g3 > 0 ? s2 : s1, h = Math.sqrt(v * (al + be + 1) / (al * be)), l = -al * h, u = be * h, z = (T - l) / (u - l), D = this._E.gmLib.dist;
    const lo = z <= 0 ? 0 : z >= 1 ? 1 : D.pbeta(z, al, be, true), hi = z <= 0 ? 1 : z >= 1 ? 0 : D.pbeta(z, al, be, false); return { n, rho, p: Math.min(1, 2 * Math.min(lo, hi)), lo, hi };
  }
  tqTau(x, y) {
    const n = x.length; let S = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) S += Math.sign(x[i] - x[j]) * Math.sign(y[i] - y[j]);
    const ties = v => { const m = new Map(); v.forEach(z => m.set(z, (m.get(z) || 0) + 1)); return [...m.values()]; }, u = ties(x), w = ties(y), s = (t, f) => t.reduce((a, z) => a + f(z), 0), N = n * (n - 1) / 2, U = s(u, z => z * (z - 1) / 2), V = s(w, z => z * (z - 1) / 2);
    const vr = (n * (n - 1) * (2 * n + 5) - s(u, z => z * (z - 1) * (2 * z + 5)) - s(w, z => z * (z - 1) * (2 * z + 5))) / 18 + (n > 2 ? s(u, z => z * (z - 1) * (z - 2)) * s(w, z => z * (z - 1) * (z - 2)) / (9 * n * (n - 1) * (n - 2)) : 0) + s(u, z => z * (z - 1)) * s(w, z => z * (z - 1)) / (2 * n * (n - 1));
    const se = Math.sqrt(vr), p = S === 0 ? 1 : Math.min(1, this._E.pZ((Math.abs(S) - 1) / se)); return { n, S, a: S / N, b: S / Math.sqrt((N - U) * (N - V)), se, p };
  }
  tqRank(s, tau, typed) {
    const cmd = tau ? 'ktau' : 'spearman', P = this.cxSplit(s); if (P.wv) throw new Error('weights not allowed'); const O = this.tqSpec(P.opt, ['STats', 'Print', 'STAr', 'Bonferroni', 'Sidak', 'pw', 'MATrix', ...(tau ? [] : ['exact'])], ['collect'], cmd);
    if (O.exact) throw new Error('spearman, exact (a permutation test) is not available here. Nothing was run; spearman without it gives the approximate p-value.');
    const vars = P.toks.length ? this.tqVars(P.toks.join(' '), 2, cmd) : this._raw.names.filter((n, i) => this._raw.cols[i].k === 'n'), mk = this.tqMask(P.ifs), A = vars.map(v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is text; ' + cmd + ' needs numeric variables'); return a; }), K = vars.length, N = A[0].length, whole = i => A.every(a => Number.isFinite(a[i]));
    const known = tau ? { taua: 'tau_a', taub: 'tau_b', score: 'score', se: 'se of score', obs: 'Number of obs', p: 'p-value' } : { rho: 'rho', obs: 'Number of obs', p: 'p-value' }, stats = String(O.stats === undefined ? (tau ? 'taua' : 'rho') : O.stats).toLowerCase().split(/\s+/).filter(Boolean); { const o = Object.keys(known); stats.sort((x, y) => o.indexOf(x) - o.indexOf(y)); } { const b = stats.find(k => !known[k]); if (b) throw new Error('stats(' + b + ') is not one of ' + Object.keys(known).join(', ')); }
    const pair = (i, j) => { const x = [], y = []; for (let k = 0; k < N; k++) if (O.pw ? Number.isFinite(A[i][k]) && Number.isFinite(A[j][k]) : whole(k)) { x.push(A[i][k]); y.push(A[j][k]); } if (x.length < 2) return { n: x.length, rho: NaN, a: NaN, b: NaN, p: NaN, S: NaN, se: NaN }; if (tau && x.length > 20000) throw new Error('ktau compares every pair of observations; ' + this.fmtN(x.length) + ' are too many here (20,000 at most)'); return tau ? this.tqTau(x, y) : this.tqRho(x, y); };
    const kp = K * (K - 1) / 2, adj = p => O.bonferroni ? Math.min(1, p * kp) : O.sidak ? Math.min(1, 1 - Math.pow(1 - p, kp)) : p, f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', R = (v, n) => String(v).padStart(n), M = vars.map((_, i) => vars.slice(0, i + 1).map((_2, j) => pair(i, j))), last = M[K - 1][K - 2] || M[1][0], q = M[1][0];
    if (M.some(r => r.some(c => c.n < 2))) throw new Error('insufficient observations');
    const rc = this.crIf(this.crRho(vars, O, tau), P.ifs);   // build .158: src/console-r.js
    const mat = { rows: K, cols: K }, ret = tau ? { p: last.p, se_score: last.se, score: last.S, tau_b: last.b, tau_a: last.a, N: last.n, P: mat, Se_Score: mat, Score: mat, Tau_b: mat, Tau_a: mat, Nobs: mat } : { p_u: last.hi, p_l: last.lo, p: last.p, rho: last.rho, N: last.n, P: mat, Rho: mat, Nobs: mat };
    if (K === 2 && !O.matrix) {
      const L = (k, v) => R(k, 22) + ' = ' + v, tx = tau ? [R('Number of observations', 24) + ' = ' + R(this.fmtN(q.n), 6), R("Kendall's tau-a", 24) + ' = ' + R(f4(q.a), 11), R("Kendall's tau-b", 24) + ' = ' + R(f4(q.b), 11), R("Kendall's score", 24) + ' = ' + R(this.stataG(q.S), 7), R('SE of score', 24) + ' = ' + R(q.se.toFixed(3), 11) + (new Set(A[0]).size < q.n || new Set(A[1]).size < q.n ? '   (corrected for ties)' : ''), '', 'Test of H0: ' + vars[0] + ' and ' + vars[1] + ' are independent', R('Prob > |z|', 24) + ' = ' + R(f4(q.p), 11) + '  (continuity corrected)'] : [L('Number of observations', R(this.fmtN(q.n), 6)), L("Spearman's rho", f4(q.rho)), '', 'Test of H0: ' + vars[0] + ' and ' + vars[1] + ' are independent', L('Prob', f4(q.p))];
      return this.tqDone(typed, tx.join('\n'), ret, '', rc);
    }
    const ns = M.flatMap((r, i) => r.slice(0, i).map(c => c.n)), out = O.pw && Math.min(...ns) !== Math.max(...ns) ? ['Number of observations:', ...[['min', Math.min(...ns, ...M.map((r, i) => r[i].n))], ['avg', Math.round((2 * ns.reduce((a, b) => a + b, 0) + M.reduce((a, r, i) => a + r[i].n, 0)) / (K * K))], ['max', Math.max(...ns, ...M.map((r, i) => r[i].n))]].map(q => q[0].padStart(25) + ' = ' + this.fmtN(q[1]))] : ['Number of observations = ' + this.fmtN(q.n)]; out.push('');
    if (stats.length > 1) { const names = stats.map(k => known[k]), kw = Math.max(11, ...names.map(k => k.length)) + 4; out.push('+' + '-'.repeat(kw) + '+', '|  Key' + ' '.repeat(kw - 5) + '|', '|' + '-'.repeat(kw) + '|', ...names.map(k => '|   ' + k.padEnd(kw - 3) + '|'), '+' + '-'.repeat(kw) + '+', ''); }
    const star = O.star !== undefined ? Number(O.star) : NaN, prn = O.print !== undefined ? Number(O.print) : NaN, one = (k, c) => k === 'rho' ? f4(c.rho) : k === 'taua' ? f4(c.a) : k === 'taub' ? f4(c.b) : k === 'score' ? f4(c.S) : k === 'se' ? f4(c.se) : k === 'obs' ? String(c.n) : '';
    const per = 7, wd = 9; for (let a = 0; a < K; a += per) { const js = vars.map((_, j) => j).slice(a, a + per); if (a) out.push(''); out.push(R('', 13) + '|' + js.map(j => R(this.abbr(vars[j], 8), wd)).join(''), '-'.repeat(13) + '+' + '-'.repeat(wd * js.length));
      for (let i = a; i < K; i++) { const cs = js.filter(j => j <= i), hide = j => j !== i && Number.isFinite(prn) && !(adj(M[i][j].p) <= prn); stats.forEach((k, h) => { out.push(R(h ? '' : this.abbr(vars[i], 12), 12) + ' | ' + cs.map(j => { const c = M[i][j]; if (hide(j)) return ' '.repeat(9); return R(k === 'p' ? (j === i ? '.' : f4(adj(c.p))) : one(k, c), 8) + (/^(rho|taua|taub)$/.test(k) && j !== i && Number.isFinite(star) && adj(c.p) <= star ? '*' : ' '); }).join('')); }); if (stats.length > 1) out.push(R('', 13) + '|'); } }
    return this.tqDone(typed, out.map(t => t.replace(/\s+$/, '')).join('\n'), ret, '', rc);
  }

  // ---- alpha ----
  // Cronbach's alpha as [MV] alpha computes it: pairwise covariances (casewise on request) averaged with the number of
  // observations of each pair, an item reversed when it enters the first principal factor negatively, unless asis or reverse()
  tqAlpha(s, typed) {
    const P = this.cxSplit(s); if (P.wv) throw new Error('weights not allowed'); const O = this.tqSpec(P.opt, ['asis', 'CAsewise', 'Detail', 'Generate', 'Item', 'Label', 'MIN', 'Reverse', 'Std'], ['collect'], 'alpha'), vars = this.tqVars(P.toks.join(' '), 2, 'alpha'), k = vars.length, mk = this.tqMask(P.ifs), R = (v, n) => String(v).padStart(n);
    const A0 = vars.map(v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is text; alpha needs numeric variables'); return a; }), N = A0[0].length, min = O.casewise ? k : O.min !== undefined ? Number(O.min) : 1, use = new Uint8Array(N); let nu = 0;
    for (let i = 0; i < N; i++) { let c = 0; for (const a of A0) if (Number.isFinite(a[i])) c++; if (c >= min && c > 0) { use[i] = 1; nu++; } } if (nu < 2) throw new Error('insufficient observations');
    if (O.item && k < 3) throw new Error('item is valid only with more than two variables');
    const rv = O.reverse ? this.tqVars(String(O.reverse), 1, 'reverse()').filter(v => vars.includes(v)) : [], C = vars.map((_, i) => vars.map((_2, j) => this.tqCorr(A0[i], A0[j], null, use)));
    { const z = vars.find((_, i) => !(C[i][i].cov > 0)); if (z) throw new Error(z + ' does not vary in the sample'); }
    const sg = O.asis || rv.length ? vars.map(v => rv.includes(v) ? -1 : 1) : this.tqSigns(A0, use, C);
    const std = !!O.std, avg = L => { let a = 0, w = 0, v = 0, nv = 0; for (const i of L) { v += C[i][i].n * C[i][i].cov; nv += C[i][i].n; for (const j of L) if (j < i) { const c = C[i][j]; a += sg[i] * sg[j] * c.n * (std ? c.r : c.cov); w += c.n; } } const m = a / w, q = L.length; const al = std ? q * m / (1 + (q - 1) * m) : q * m / (v / nv + (q - 1) * m); return { m, a: al < 0 ? NaN : al }; }, all = vars.map((_, i) => i), T = avg(all);
    // the scale: the mean of the items an observation has (standardized with std)
    const Z = A0.map((a, i) => { const m = C[i][i].ma, sd = Math.sqrt(C[i][i].cov); return Float64Array.from(a, x => std ? (x - m) / sd : x); }), scale = L => { const o = new Float64Array(N); for (let i = 0; i < N; i++) { let t = 0, c = 0; if (use[i]) for (const j of L) if (Number.isFinite(Z[j][i])) { t += sg[j] * Z[j][i]; c++; } o[i] = c ? t / c : NaN; } return o; };
    const what = 'mean(' + (std ? 'standardized' : 'unstandardized') + ' items)', neg = vars.filter((_, i) => sg[i] < 0), out = ['Test scale = ' + what], word = std ? 'correlation' : 'covariance', r = { alpha: T.a, k }, G = v => std ? v.toFixed(4) : this.stataG(v), a4 = v => Number.isFinite(v) ? v.toFixed(4) : '.';   // build .154: a negative alpha is missing, as in Stata
    if (std) r.rho = T.m; else r.cov = T.m;
    if (!O.item) { if (neg.length) out.push('Reversed item' + (neg.length > 1 ? 's' : '') + ': ' + neg.join(' ')); out.push('', ('Average interitem ' + word + ':').padEnd(30) + R(G(T.m), 12), 'Number of items in the scale:'.padEnd(30) + R(k, 12), 'Scale reliability coefficient:'.padEnd(30) + R(a4(T.a), 12)); }
    else {
      const sc = scale(all), rows = all.map(i => { const x = Float64Array.from(A0[i], v => sg[i] * v), rest = all.filter(j => j !== i), a = avg(rest); return { n: C[i][i].n, it: this.tqCorr(x, sc, null, use).r, ir: this.tqCorr(x, scale(rest), null, use).r, m: a.m, a: a.a }; });
      if (O.label) { const f3 = v => Number.isFinite(v) ? v.toFixed(3) : '.'; out.push('', 'Items'.padEnd(12) + ' | S  it-cor  ir-cor' + R(std ? 'ii-cor' : 'ii-cov', std ? 8 : 10) + '   alpha   Label', '-'.repeat(13) + '+' + '-'.repeat(66), ...rows.map((q, i) => this.abbr(vars[i], 12).padEnd(12) + ' | ' + (sg[i] < 0 ? '-' : '+') + R(f3(q.it), 8) + R(f3(q.ir), 8) + R(std ? f3(q.m) : this.stataG(q.m), std ? 8 : 10) + R(f3(q.a), 8) + '   ' + (this.effMeta(vars[i]) || {}).label), '-'.repeat(13) + '+' + '-'.repeat(66), 'Test scale'.padEnd(12) + ' |' + ' '.repeat(18) + R(std ? f3(T.m) : this.stataG(T.m), std ? 8 : 10) + R(f3(T.a), 8) + '   ' + what); }
      else out.push('', ' '.repeat(60) + 'Average', ' '.repeat(29) + 'Item-test     Item-rest       interitem', 'Item'.padEnd(12) + ' |  Obs  Sign   correlation   correlation     ' + word + '      alpha', '-'.repeat(13) + '+' + '-'.repeat(65), ...rows.map((q, i) => this.abbr(vars[i], 12).padEnd(12) + ' |' + R(q.n, 5) + R(sg[i] < 0 ? '-' : '+', 5) + R(q.it.toFixed(4), 13) + R(q.ir.toFixed(4), 14) + R(G(q.m), 16) + R(a4(q.a), 13)), '-'.repeat(13) + '+' + '-'.repeat(65), 'Test scale'.padEnd(12) + ' |' + ' '.repeat(37) + R(G(T.m), 16) + R(a4(T.a), 13), '-'.repeat(79));
      Object.assign(r, { Alpha: { rows: 1, cols: k }, ItemTestCorr: { rows: 1, cols: k }, ItemRestCorr: { rows: 1, cols: k }, ['MeanInterItem' + (std ? 'Corr' : 'Cov')]: { rows: 1, cols: k } });
    }
    if (O.detail) { const same = C.every(q => q.every(c => c.n === C[0][0].n)), mat = (t, f) => { out.push('', t, ''); for (let a = 0; a < k; a += 4) { const js = all.slice(a, a + 4); if (a) out.push(''); out.push(R('', 13) + '|' + js.map(j => R(this.abbr(vars[j], 12), 14)).join(''), '-'.repeat(13) + '+' + '-'.repeat(14 * js.length)); for (let i = a; i < k; i++) out.push(R(this.abbr(vars[i], 12), 12) + ' |' + js.filter(j => j <= i).map(j => R(f(i, j), 14)).join('')); } };
      mat('Interitem ' + word + 's' + (O.asis && !rv.length ? '' : ' (reverse applied)') + ' (obs=' + (same ? this.fmtN(C[0][0].n) + ' in all pairs' : 'pairwise, see below') + ')', (i, j) => std ? (i === j ? '1.0000' : (sg[i] * sg[j] * C[i][j].r).toFixed(4)) : this.stataG(sg[i] * sg[j] * C[i][j].cov)); if (!same) mat('Pairwise number of observations', (i, j) => C[i][j].n); }
    if (O.generate) { const g = String(O.generate).trim(), bad = this.validName ? this.validName(g) : ''; if (bad) throw new Error(bad); this.addDerivedCol(g, { k: 'n', a: scale(all) }, 'mean(' + (std ? 'standardized' : 'unstandardized') + ' items)', 'gen'); if (this.cqSetType) this.cqSetType(g, 'float'); this.clearMemo(); }
    return this.tqDone(typed, out.map(t => t.replace(/\s+$/, '')).join('\n'), r, 'alpha = ' + a4(T.a), this.crAlpha({ vars, sg, std, item: !!O.item, min: O.casewise ? k : min, miss: C.some(q => q.some(z => z.n !== C[0][0].n)) || nu < N, gen: O.generate ? String(O.generate).trim() : '', cond: P.ifs ? this.crCond(P.ifs, P.inm) : '' }));
  }
  // the sign of each item: its correlation with the score of the first principal factor
  tqSigns(A, use, C) {
    const k = A.length, la = this._E.gmLib.la, full = []; for (let i = 0; i < use.length; i++) if (use[i] && A.every(a => Number.isFinite(a[i]))) full.push(i);
    const Rm = full.length > k + 1 ? A.map(a => A.map(b => this.tqCorr(a, b, null, Uint8Array.from(use, (u, i) => u && A.every(z => Number.isFinite(z[i])) ? 1 : 0)).r)) : C.map(r => r.map(c => c.r)); if (Rm.some(r => r.some(x => !Number.isFinite(x)))) return A.map(() => 1);
    let H = null; try { const inv = la.inv(Rm); H = Rm.map((_, i) => 1 - 1 / inv[i][i]); if (H.some(h => !(h >= 0 && h <= 1))) H = null; } catch (e) { H = null; } const S = Rm.map((r, i) => r.map((x, j) => i === j ? (H ? H[i] : 1) : x));
    let v = new Array(k).fill(0).map((_, i) => 1 + i * 1e-3); const shift = k; for (let t = 0; t < 2000; t++) { const u = S.map((r, i) => r.reduce((a, x, j) => a + x * v[j], 0) + shift * v[i]), m = Math.sqrt(u.reduce((a, x) => a + x * x, 0)); let d = 0; u.forEach((x, i) => { d = Math.max(d, Math.abs(x / m - v[i])); v[i] = x / m; }); if (d < 1e-13) break; }
    let w = v; try { const inv = la.inv(Rm); w = inv.map(r => r.reduce((a, x, j) => a + x * v[j], 0)); } catch (e) {} let c = Rm.map(r => r.reduce((a, x, j) => a + x * w[j], 0)); if (v.reduce((a, x) => a + x, 0) < 0) c = c.map(x => -x); return c.map(x => x < 0 ? -1 : 1);
  }

  // ---- codebook ----
  tqCodebook(s) {
    const ci = this.cxTopComma(s), P = this.cxSplit(ci < 0 ? s : s.slice(0, ci)), O = this.tqSpec(ci < 0 ? '' : s.slice(ci + 1), ['Compact', 'mv', 'Tabulate', 'dots', 'Notes'], ['All', 'Header', 'Problems', 'DETail', 'LANGuages', 'collect'], 'codebook'), vars = P.toks.length ? this.tqVars(P.toks.join(' '), 1, 'codebook') : this._raw.names.slice(), mk = P.ifs ? this.tqMask(P.ifs) : null;
    if (P.wv) throw new Error('weights not allowed'); const base = this.mask(), m2 = mk || base;
    if (O.compact) {
      const G = x => this.stataG(x), rows = vars.map(v => { const c = this._raw.cols[this._raw.names.indexOf(v)], u = new Set(); let n = 0; const xs = []; for (let i = 0; i < c.a.length; i++) { if (m2 && !m2[i]) continue; const x = c.a[i]; if (c.k === 'n' ? !Number.isFinite(x) : x == null || x === '') continue; n++; u.add(x); if (c.k === 'n') xs.push(x); } const q = c.k === 'n' && n ? xs.reduce((a, b) => a + b, 0) / n : NaN; return [v, String(n), String(u.size), G(q), n && c.k === 'n' ? G(xs.reduce((a, b) => Math.min(a, b))) : '.', n && c.k === 'n' ? G(xs.reduce((a, b) => Math.max(a, b))) : '.', (this.effMeta(v) || {}).label || '']; });
      const H = ['Variable', 'Obs', 'Unique', 'Mean', 'Min', 'Max', 'Label'], w = H.map((h, j) => Math.max(h.length, ...rows.map(r => (j === 0 ? this.abbr(r[0], 12) : r[j]).length))), ln = r => r.map((x, j) => j === 0 ? this.abbr(x, 12).padEnd(w[0]) : j === 6 ? '  ' + x : ' '.repeat(j === 2 ? 1 : 2) + String(x).padStart(w[j])).join('').replace(/\s+$/, ''), rule = '-'.repeat(80);
      return this.tqDone(s, [ln(H), rule, ...rows.map(ln), rule].join('\n'), {}, '', 'summary(df[, c(' + vars.map(v => '"' + v + '"').join(', ') + ')])');
    }
    const tb = O.tabulate !== undefined ? Number(O.tabulate) : 9; if (!(Number.isInteger(tb) && tb >= 1)) throw new Error('tabulate() takes a whole number');
    return this.tqDone(s, vars.map(v => this.cqCodebook(v, { mk: m2, tab: tb, mv: O.mv ? vars : null })).join('\n\n'), {}, '', vars.map(v => 'str(' + this.tqR(v) + '); summary(' + this.tqR(v) + ')').join('\n'));
  }

  // ---- list ----
  // build .154: list as Stata 19 prints it: the table format with every option of [D] list that shapes it, and the display
  // format (a block for each observation) when the table is wider than the line. Text is right-aligned unless its format
  // says otherwise (%-18s); a text wider than the line is cut and ends in ..
  tqWide(t) { let n = 0; for (const ch of String(t)) { const c = ch.codePointAt(0); n += c >= 0x1100 && (c <= 0x115f || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe6f) || (c >= 0xff00 && c <= 0xff60)) ? 2 : c >= 0x300 && c <= 0x36f ? 0 : 1; } return n; }
  tqPad(t, w, left) { const s = ' '.repeat(Math.max(0, w - this.tqWide(t))); return left ? t + s : s + t; }
  tqCutTo(t, w) { if (this.tqWide(t) <= w) return t; let o = '', n = 0; for (const ch of t) { const k = this.tqWide(ch); if (n + k > Math.max(0, w - 2)) break; o += ch; n += k; } return o + '..'; }
  // the parts of  verb … [if exp] [in range] [, options], in either order of if and in
  tqParts(s) {
    const ci = this.cxTopComma(s), opt = ci >= 0 ? s.slice(ci + 1) : ''; let body = ci >= 0 ? s.slice(0, ci) : s, lo = 1, N = this.obsN(), hi = N, has = false; const m = /\s+in\s+(-?\d+|f|first|l|last)\s*(?:\/\s*(-?\d+|f|first|l|last))?(?=\s+if\s|\s*$)/i.exec(body);
    if (m) { const num = x => /^f/i.test(x) ? 1 : /^l/i.test(x) ? N : +x < 0 ? N + 1 + +x : +x; lo = num(m[1]); hi = m[2] ? num(m[2]) : lo; has = true; body = body.slice(0, m.index) + body.slice(m.index + m[0].length); if (lo < 1 || hi > N || lo > hi) throw new Error('observation numbers out of range'); }
    const im = /\s+if\s+([\s\S]+)$/i.exec(body), ifs = im ? im[1].trim() : ''; if (im) body = body.slice(0, im.index); return { body: body.trim(), ifs, lo, hi, has, opt, N };
  }
  // X: the rows and the leading columns of another command (duplicates list, build .154)
  tqList(s, X) {
    const raw = this._raw, P = X ? { body: 'list', ifs: '', lo: 1, hi: 0, has: false, opt: X.opt, N: this.obsN() } : this.tqParts(s), O = this.tqSpec(P.opt, ['COMpress', 'NOCompress', 'fast', 'ABbreviate', 'STRing', 'NOObs', 'Table', 'Display', 'Header', 'NOHeader', 'FOOTer', 'CLean', 'DIVider', 'SEParator', 'sepby', 'sepbyexp', 'ds', 'NOLabel', 'Mean', 'SUm', 'N', 'LABVar', 'NOTrim', 'RELative', 'ABSolute', 'NODOTZ', 'Linesize'], ['CONstant', 'fvall', 'subvarname'], 'list');
    const toks = P.body.split(/\s+/).slice(1).join(' '), L = toks ? (this.ctVars && this.ctVars(toks)) || this.cxVarlist(toks) : { vars: raw.names.slice(), bad: [] }; if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); const np = X ? X.pre.length : 0, vars = X ? X.pre.map(p => p[0]).concat(X.vars) : L.vars; if (!vars.length) throw new Error('no variables defined'); if (X) O.noobs = true;
    // build .154: time-series operators (list yr y L.y D.y): the operator stands on a line of its own above the name, its full stop one place to the right of the column
    const TS = vars.map((v, j) => j >= np && this.ctSplit && !raw.names.includes(v) ? this.ctSplit(v) : null), bn = vars.map((v, j) => TS[j] ? TS[j].v : v), ops = TS.map(q => q ? q.op + '.' : ''), anyOp = ops.some(Boolean);
    const num = (k, d) => { if (O[k] === undefined) return d; const x = Number(O[k]); if (O[k] === true || !Number.isInteger(x) || x < 0) throw new Error('option ' + k + '() incorrectly specified'); return x; };
    const clean = !!(O.clean || O.notrim), ab = Math.max(5, num('abbreviate', 8)), LS = num('linesize', 80), sepN = O.separator === undefined ? (clean ? 0 : 5) : num('separator', 5), full = O.nocompress || O.fast, mk = P.ifs ? this.tqMask(P.ifs) : null, U = this.obsPos(), rows = [];
    for (let k = P.lo - 1; k < P.hi; k++) { const i = U ? U.idx[k] : k; if (!mk || mk[i]) rows.push([i, k + 1]); } if (X) rows.push(...X.rows); if (O.relative) rows.forEach((r, k) => { r[1] = k + 1; });
    const rc = X ? X.rc : 'df[' + (P.has ? P.lo + ':' + P.hi : '') + (P.ifs && !P.has ? 'which(with(df, ' + (this.rIf ? this.rIf(P.ifs) : 'TRUE') + '))' : '') + ', ' + (toks ? 'c(' + vars.map((v, j) => JSON.stringify(TS[j] ? this.ctRName(v) : v)).join(', ') + ')' : '') + ']'; if (!rows.length) return this.tqDone(s, '', X ? X.r : this._cpR, '', rc);
    const cap = 2000, shown = rows.slice(0, cap), K = vars.length, C = vars.map((v, j) => j < np ? { k: 'n', a: X.pre[j][1] } : TS[j] || this.ctDateNum(v) ? { k: 'n', a: this.ceNumA(v) } : raw.cols[raw.names.indexOf(v)]), F = bn.map((v, j) => j < np ? '%12.0g' : this.cqStorage(v)[1]), left = F.map((f, j) => j >= np && (/^%-/.test(f) || this.cqStorage(bn[j])[0] === 'strL')), nd = Math.max(3, String(shown[shown.length - 1][1]).length), nob = !!O.noobs, pre = nob ? 2 : nd + 2;
    const inMax = LS - pre - 2, sMax = O.string !== undefined ? num('string', 0) : clean ? Infinity : inMax - 2, vl = vars.map((v, j) => j >= np && !TS[j] && !O.nolabel && raw.vlabs && raw.vlabs[v]), lw = bn.map((v, j) => { const f = vl[j] && ((raw.vfmts && raw.vfmts[v]) || (raw.fmts && raw.fmts[v])), m = /^%-?0?(\d+)/.exec(f || ''); return m && +m[1] > 0 ? +m[1] : Infinity; });   // build .161: a value label is cut to the width of the variable's own display format, as in Stata (Duplicat with %8.0g)
    const text = (j, i) => { const c = C[j], x = c.a[i]; if (c.k !== 'n') return this.tqCutTo(x == null ? '' : String(x), sMax); if (!Number.isFinite(x)) { const e = c.x ? c.x[i] : 0, l = e && vl[j] && vl[j].get(2147483621 + e); return l ? this.tqCutTo(l, sMax) : e === 26 && O.nodotz ? '' : e ? '.' + String.fromCharCode(96 + e) : '.'; } return vl[j] && vl[j].has(x) ? (t => t.length > lw[j] && lw[j] <= sMax ? t.slice(0, lw[j]) : this.tqCutTo(t, sMax))(String(vl[j].get(x))) : this.tqNum(x, F[j]); };
    const G = shown.map(r => vars.map((_, j) => text(j, r[0]))), wc = vars.map((_, j) => Math.max(full ? Math.min(sMax, +(/^%-?0?(\d+)/.exec(F[j]) || [0, 9])[1]) : 0, ...G.map(g => this.tqWide(g[j])))), H = bn.map((v, j) => j < np ? v : O.compress ? this.abbr(v, Math.max(5, Math.min(ab, wc[j]))) : this.abbr(v, Math.max(ab, wc[j]))); for (let k = 2; k < 6; k++) H.map((h, j) => j >= np && H.some((g, i) => i !== j && g === h && bn[i] !== bn[j])).forEach((d, j) => { if (d) H[j] = this.abbr(bn[j], H[j].length, k); }); const w = wc.map((x, j) => Math.max(x, this.tqWide(H[j]), ops[j].length - 1, 1));
    // the rows that end the table: means, sums and numbers of values of the numeric variables
    const sums = ['mean', 'sum', 'n'].filter(k => O[k]).map(k => { const on = O[k] === true ? vars.filter((_, j) => C[j].k === 'n') : this.tqVars(String(O[k]), 1, k + '()'), nm = k === 'n' ? 'N' : k === 'sum' ? 'Sum' : 'Mean', lab = O.labvar ? this.tqVars(String(O.labvar), 1, 'labvar()')[0] : ''; return { nm: lab ? '' : nm, c: vars.map((v, j) => { if (v === lab) return nm; if (!on.includes(v) || C[j].k !== 'n') return ''; let n = 0, t = 0; for (const r of rows) { const x = C[j].a[r[0]]; if (Number.isFinite(x)) { n++; t += x; } } return k === 'n' ? String(n) : n ? this.tqNum(k === 'sum' ? t : t / n, F[j]) : '.'; }) }; });
    for (const z of sums) z.c.forEach((t, j) => { w[j] = Math.max(w[j], this.tqWide(t)); });
    const inner = w.reduce((a, b) => a + b, 0) + 3 * (K - 1) + 2, note = rows.length > cap ? ['', 'note: ' + this.fmtN(rows.length - cap) + ' more observations not printed here; Browse shows every row'] : [], pad = (t, j) => this.tqPad(t, w[j], left[j]), ob = n => nob ? '' : n === '' ? ' '.repeat(nd + 2) : (/^\d/.test(n) ? n + '.' : n).padStart(nd + 1) + ' ';
    if (O.display || !(O.table || clean || O.divider || inner <= inMax)) {
      if (sums.length || O.footer || O.header) throw new Error('list, ' + (sums.length ? sums[0].nm.toLowerCase() || 'labvar()' : O.footer ? 'footer' : 'header') + ' is not available here in the display format (a block for each observation). Nothing was run; list fewer variables, or add  table');
      // as many variables on a line as fit; the lines share the width of the widest, the room left over goes around the values
      if (anyOp) ops.forEach((o, j) => { w[j] = Math.max(w[j], (o + H[j]).length); }); const lines = []; let cur = [], used = -1; for (let j = 0; j < K; j++) { if (cur.length && used + w[j] + 3 > inMax) { lines.push(cur); cur = []; used = -1; } cur.push(j); used += w[j] + 3; } lines.push(cur);
      const wid = l => l.reduce((a, j) => a + w[j] + 3, -1), B = Math.max(...lines.map(wid)), room = lines.map(l => { const x = B - wid(l), e = Math.floor(x / l.length), r = x % l.length; return l.map((_, q) => { const t = e + (q >= l.length - r ? 1 : 0); return [Math.floor(t / 2), t - Math.floor(t / 2)]; }); });
      const put = (q, f) => '|' + lines[q].map((j, z) => ' '.repeat(room[q][z][0] + 1) + pad(f(j), j) + ' '.repeat(room[q][z][1] + 1)).join('|') + '|', bars = q => { const at = new Set(); let p = 0; lines[q].forEach((j, z) => { p += room[q][z][0] + room[q][z][1] + w[j] + 3; at.add(p); }); return at; }, bar = lines.map((_, q) => bars(q)), rule = q => { let t = '|'; for (let p = 1; p <= B; p++) t += bar[q].has(p) && bar[q + 1].has(p) ? '+' : '-'; return t + '|'; }, edge = '+' + '-'.repeat(B) + '+', out = [], sp = ' '.repeat(pre);
      shown.forEach((r, a) => { if (a) out.push(''); out.push(sp + edge); lines.forEach((l, q) => { if (!O.noheader) out.push((q ? sp : nob ? sp : ob(String(r[1]))) + put(q, j => ops[j] + H[j])); out.push((q || !O.noheader || nob ? sp : ob(String(r[1]))) + put(q, j => G[a][j])); if (q < lines.length - 1) out.push(sp + rule(q)); }); out.push(sp + edge); });
      return this.tqDone(s, (X ? X.top : '') + out.concat(note).map(t => t.replace(/\s+$/, '')).join('\n'), X ? X.r : this._cpR, '', rc);
    }
    const by = O.sepby ? this.tqVars(String(O.sepby), 1, 'sepby()').map(v => raw.cols[raw.names.indexOf(v)]) : null, ex = O.sepbyexp ? this.stataCond(String(O.sepbyexp), { values: true }) : null; if (ex && ex.error) throw new Error(ex.error); const val = (a, i) => { const x = a[i]; return x == null || x !== x ? null : x; };
    const cut = a => { if (!a) return false; const p = shown[a - 1][0], q = shown[a][0]; if (by) return by.some(c => val(c.a, p) !== val(c.a, q)); if (ex) return (ex.vals ? val(ex.vals, p) : ex.mask[p]) !== (ex.vals ? val(ex.vals, q) : ex.mask[q]); return O.ds && O.separator === undefined ? true : sepN > 0 && a % sepN === 0; };
    const sp = ' '.repeat(pre), dv = O.divider && !clean, gap = dv ? ' | ' : '   ', line = c => c.map(pad).join(gap), opl = anyOp ? ops.reduce((t, o, j) => { const e = w.slice(0, j + 1).reduce((a, x) => a + x, 0) + 3 * j + 2; return t.padEnd(e - o.length) + o; }, '').padEnd(inner) : '', rule = dv ? w.map(x => '-'.repeat(x + 2)).join('+') : '-'.repeat(inner), out = [], hdr = Number(O.header) > 0 ? Number(O.header) : 0;
    if (clean) {
      const ind = nob ? '    ' : ' '.repeat(nd + 4), hd = (anyOp ? ind + opl.slice(1) + '\n' : '') + ind + line(H); if (!O.noheader) out.push(hd); shown.forEach((r, a) => { if (cut(a)) out.push(''); if (hdr && a && a % hdr === 0) out.push('', hd); out.push((nob ? ind : (r[1] + '.').padStart(nd + 1) + '   ') + line(G[a])); }); sums.forEach((z, a) => { if (!a) out.push(''); out.push((nob ? ind : z.nm.padStart(nd + 1) + '   ') + line(z.c)); }); if (O.footer) out.push('', hd);
      return this.tqDone(s, (X ? X.top : '') + out.concat(note).map(t => t.replace(/\s+$/, '')).join('\n'), X ? X.r : this._cpR, '', rc);
    }
    const hd = (anyOp ? sp + '|' + opl + '|\n' : '') + sp + '| ' + line(H) + ' |', sep = sp + (O.ds ? '|' + ' '.repeat(inner) + '|' : '|' + rule + '|'), edge = sp + '+' + '-'.repeat(inner) + '+'; out.push(edge); if (!O.noheader) out.push(hd, sp + '|' + rule + '|');
    shown.forEach((r, a) => { if (hdr && a && a % hdr === 0) out.push(sp + '|' + rule + '|', hd, sp + '|' + rule + '|'); else if (cut(a)) out.push(sep); out.push((nob ? sp : ob(String(r[1]))) + '| ' + line(G[a]) + ' |'); });
    if (sums.length) { out.push(sp + '|' + rule + '|'); for (const z of sums) out.push((nob ? sp : ob(z.nm)) + '| ' + line(z.c) + ' |'); } if (O.footer) out.push(sp + '|' + rule + '|', hd); out.push(edge);
    return this.tqDone(s, (X ? X.top : '') + out.concat(note).join('\n'), X ? X.r : this._cpR, '', rc);
  }

  // ---- describe, ds, notes, compress, levelsof ----
  // build .154: describe as Stata 19 prints it, with what a .dta file says about itself: the data's label, when it was
  // saved, how it is sorted, its notes and the names of its value labels
  tqSorted() { const raw = this._raw; return (this.exSortedBy && raw.ord ? String(this.exSortedBy()).split(' ') : raw.sortBy || []).filter(v => raw.names.includes(v)); }
  tqDescribe(d) {
    const raw = this._raw, S = this.state, hid = S.hiddenVars || [], cols = d.vars ? d.vars.slice() : raw.names.filter(n => !hid.includes(n)); if (d.simple) return this.tqNames(cols);
    const dta = /\.dta$/i.test(S.fileName || '') && !!raw.stype, NT = raw.notes || {}, N = this.obsN(), n0 = raw.n0 === undefined ? (raw.n0 = raw.n) : raw.n0, saved = dta && !this._dirty && !(this._undo || []).length && N === raw.n && raw.n === n0, from = dta && raw.n >= n0 && !raw.noFile, row = (k, v, x) => (k.padStart(14) + v.padStart(14) + (x ? ' '.repeat(18) + x : '')), sort = this.tqSorted(), DL = raw.dlabel ? this.cxWrap(raw.dlabel, 33) : [];
    const head = ['Contains data' + (from ? ' from ' + S.fileName : ''), row(' Observations:', this.fmtN(N), DL[0] || ''), ...DL.slice(1).map(t => ' '.repeat(46) + t), row('    Variables:', this.fmtN(raw.names.length), from && raw.dstamp ? raw.dstamp : ''), ...((NT._dta || []).length && !d.short ? [' '.repeat(46) + '(_dta has notes)'] : [])], tail = ['Sorted by: ' + sort.join('  '), ...(saved ? [] : ['     Note: Dataset has changed since last saved.'])];
    if (d.short) return [...head, ...tail].join('\n'); const dash = '-'.repeat(80), out = ['Variable      Storage   Display    Value', '    name         type    format    label      Variable label', dash]; let star = false;
    for (const v of cols) { const [ty, f0] = this.cqStorage(v), f = /^%-?t?[cCdwmqhy][^%]*$/.test(f0) && /^%-?t[cCdwmqhy]./.test(f0) ? f0.match(/^%-?t./)[0] + '..' : f0, vl = (raw.vlabNames && raw.vlabNames[v]) || (raw.vlabs && raw.vlabs[v] && raw.vlabs[v].size ? v : ''), c = S.cols.find(q => q.name === v) || {}, lb = this.cxWrap(c.label || raw.labels[raw.names.indexOf(v)] || '', 34), nt = (NT[v] || []).length > 0; if (nt) star = true;
      out.push(this.abbr(v, 15).padEnd(16) + ty.padEnd(8) + f.padEnd(11) + this.abbr(vl, 9).padEnd(9) + (nt ? '* ' : '  ') + lb[0], ...lb.slice(1).map(t => ' '.repeat(48) + t)); }
    if (star) out.push(' '.repeat(44) + '* indicated variables have notes');
    return (d.vars ? out : [...head, dash, ...out, dash, ...tail]).join('\n');
  }
  // names in columns, read downwards, as ds and describe, simple print them
  tqNames(vs) { const t = vs.map(v => this.abbr(v, 12)), w = Math.max(...t.map(x => x.length), 1) + 2, nc = Math.max(1, Math.floor(82 / w)), nr = Math.ceil(t.length / nc), out = []; for (let i = 0; i < nr; i++) { let l = ''; for (let j = i; j < t.length; j += nr) l += t[j].padEnd(w); out.push(l.replace(/\s+$/, '')); } return out.join('\n'); }
  tqDs(s) {
    const P = this.cxSplit(s), raw = this._raw, O = this.tqSpec(P.opt, ['Alpha', 'Detail', 'NOT', 'has', 'INSENSitive'], ['Varwidth', 'Skip'], 'ds'); if (P.ifs || P.wv) throw new Error((P.wv ? 'weights' : 'if') + ' not allowed');
    let vars = P.toks.length ? this.tqVars(P.toks.join(' '), 1, 'ds') : raw.names.slice(); const col = v => raw.cols[raw.names.indexOf(v)], like = (t, ps) => ps.some(p => new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', O.insensitive ? 'i' : '').test(t));
    if (O.has !== undefined && O.not !== undefined && O.not !== true) throw new Error('has() and not() may not be combined');
    const T = { numeric: v => col(v).k === 'n', string: v => col(v).k !== 'n' }, spec = String(O.has !== undefined ? O.has : O.not === true || O.not === undefined ? '' : O.not).trim();
    if (spec) {
      const m = /^(\w+)\s*([\s\S]*)$/.exec(spec), k = m[1].toLowerCase(), a = m[2].trim().split(/\s+/).filter(Boolean).map(x => x.replace(/"/g, '')); let f;
      if (/^type?$/.test(k)) f = v => { const ty = this.cqStorage(v)[0]; return a.some(x => T[x] ? T[x](v) : /^(byte|int|long|float|double|strL)$/.test(x) ? ty === x : /^str[#\d]*$/.test(x) ? (/\d/.test(x) ? ty === x : col(v).k !== 'n') : false); };
      else if (/^form(at?)?$/.test(k)) f = v => like(this.cqStorage(v)[1], a); else if (/^varl(abel?)?$/.test(k)) f = v => { const l = (this.effMeta(v) || {}).label || raw.labels[raw.names.indexOf(v)] || ''; return !!l && (!a.length || like(l, a)); };
      else if (/^vall(abel?)?$/.test(k)) f = v => { const m2 = raw.vlabs && raw.vlabs[v]; return !!(m2 && m2.size) && (!a.length || like((raw.vlabNames && raw.vlabNames[v]) || v, a)); }; else throw new Error('ds, ' + (O.has !== undefined ? 'has' : 'not') + '(' + k + ') is not available here; it takes type, format, varlabel or vallabel');
      vars = vars.filter(v => f(v) === (O.has !== undefined));
    } else if (O.not === true) { const on = new Set(vars); vars = raw.names.filter(v => !on.has(v)); }
    if (O.alpha) vars.sort(); this._cpR = { varlist: vars.map(v => this.cxImpName(v)).join(' ') }; this.cqPrint(s, !vars.length ? '' : O.detail ? this.tqDescribe({ vars }) : this.tqNames(vars), 'names(df)'); return true;
  }
  // notes: list, add, drop ([D] notes)
  tqNotes(s) {
    const raw = this._raw, own = o => { raw.notes = Object.assign(Object.create(null), raw.notes || {}, o); for (const k of Object.keys(raw.notes)) if (!raw.notes[k] || !raw.notes[k].length) delete raw.notes[k]; }, NT = raw.notes || {}, body = s.replace(/^\w+\s*/, '');
    const add = /^(?:([A-Za-z_]\w*)\s*)?:\s*([\s\S]+)$/.exec(body); if (add) { const v = add[1] && add[1] !== '_dta' ? this.tqVars(add[1], 1, 'notes')[0] : '_dta', L = NT[v] || [], d = new Date(), p2 = x => String(x).padStart(2, '0'), ts = p2(d.getDate()) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); own({ [v]: [...L, [L.length ? L[L.length - 1][0] + 1 : 1, add[2].trim().replace(/(^|\s)TS(?=\s|$)/g, (m, a) => a + ts)]] }); this._dirty = true; return this.tqDone(s, '', undefined, '', '# a note about the data: comment(df)'); }
    const dr = /^drop\s+(\S[\s\S]*?)(?:\s+in\s+(\d+)(?:\s*\/\s*(\d+|l))?)?\s*$/i.exec(body); if (dr) { const T = dr[1] === '_all' ? Object.keys(NT) : dr[1].split(/\s+/).flatMap(t => t === '_dta' ? ['_dta'] : this.tqVars(t, 1, 'notes')), lo = dr[2] ? +dr[2] : 1, hi = !dr[2] || /^l$/i.test(dr[3] || '') ? Infinity : +(dr[3] || dr[2]); let k = 0; const o = {}; for (const v of T) { o[v] = (NT[v] || []).filter(q => q[0] < lo || q[0] > hi); k += (NT[v] || []).length - o[v].length; } own(o); return this.tqDone(s, '  (' + k + ' note' + (k === 1 ? '' : 's') + ' dropped)', undefined, '', '# a note about the data'); }
    if (/^(search|replace|renumber|drop)\b/i.test(body)) throw new Error('notes ' + body.split(/\s/)[0] + ' is not available here' + (/^drop/i.test(body) ? ' like that; use  notes drop _dta in 2' : ''));
    const t = body.replace(/^(list|lis|li|l)\b\s*/i, '').replace(/\s+in\s+[\s\S]*$/i, '').trim(), W = t ? t.split(/\s+/).flatMap(x => x === '_dta' ? ['_dta'] : this.tqVars(x, 1, 'notes')) : ['_dta', ...raw.names], out = [];
    for (const v of W) { const L = NT[v]; if (!L || !L.length) continue; out.push('', v + ':'); for (const [k, x] of L) { const w = this.cxWrap(x, 74); out.push(('  ' + k + '.').padEnd(6) + w[0], ...w.slice(1).map(q => '      ' + q)); } } return this.tqDone(s, out.join('\n'), undefined, '', 'comment(df)');
  }
  // compress: each variable in the smallest storage type that holds its values exactly
  tqCompress(s) {
    const P = this.cxSplit(s); this.tqSpec(P.opt, ['nocoalesce'], [], 'compress'); const raw = this._raw, vars = P.toks.length ? this.tqVars(P.toks.join(' '), 1, 'compress') : raw.names, B = { byte: 1, int: 2, long: 4, float: 4, double: 8 }, R = { byte: [-127, 100], int: [-32767, 32740], long: [-2147483647, 2147483620] }, out = []; let saved = 0, snap = false; const use = this.obsPos(), N = this.obsN();
    for (const v of vars) { const c = raw.cols[raw.names.indexOf(v)], ty = this.cqStorage(v)[0]; let to = '', gain = 0; if (c.k !== 'n') { if (!/^str\d+$/.test(ty)) continue; const w = this.tqBytes(c.a, use && use.idx) || 1; if (w >= +ty.slice(3)) continue; to = 'str' + w; gain = +ty.slice(3) - w; } else { let lo = Infinity, hi = -Infinity, ok = true; for (let k = 0; k < N; k++) { const x = c.a[use ? use.idx[k] : k]; if (!Number.isFinite(x)) continue; if (x % 1) { ok = false; break; } if (x < lo) lo = x; if (x > hi) hi = x; } if (!ok) continue; if (lo > hi) lo = hi = 0; to = ['byte', 'int', 'long'].find(t => lo >= R[t][0] && hi <= R[t][1]); if (!to || B[to] >= B[ty]) continue; gain = B[ty] - B[to]; }
      if (!snap) { this.snap('compress'); snap = true; } raw.vfmts = raw.vfmts || {}; if (!raw.vfmts[v]) raw.vfmts[v] = this.cqStorage(v)[1]; raw.stype = raw.stype || {}; raw.stype[v] = to; saved += gain * N; out.push('  variable ' + v + ' was ' + ty + ' now ' + to); }
    out.push('  (' + this.fmtN(saved) + ' byte' + (saved === 1 ? '' : 's') + ' saved)'); return this.tqDone(s, out.join('\n'), undefined, '', '# compress changes nothing in R');
  }
  // the longest text of a column in bytes (UTF-8), as str# counts it
  tqBytes(a, idx) { let mx = 0; const n = idx ? idx.length : a.length; for (let k = 0; k < n; k++) { const v = a[idx ? idx[k] : k]; if (v == null || v === '') continue; const t = String(v); if (t.length * 3 <= mx) continue; let b = t.length; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); if (c > 127) b += c < 0x800 ? 1 : c >= 0xD800 && c < 0xE000 ? 1 : 2; } if (b > mx) mx = b; } return mx; }
  tqLevels(s) {
    const P = this.cxSplit(s), O = this.tqSpec(P.opt, ['Clean', 'Local', 'Missing', 'Separate'], ['MATCell', 'MATRow', 'Hexadecimal', 'local'], 'levelsof'); if (P.wv) throw new Error('weights not allowed'); if (P.toks.length !== 1) throw new Error(P.toks.length ? 'too many variables specified' : 'varlist required');
    const v = this.tqVars(P.toks[0], 1, 'levelsof')[0], mk = this.tqMask(P.ifs), C = this.tqCat(v, mk, { missing: O.missing, nolabel: true }), sep = O.separate === undefined ? ' ' : String(O.separate).replace(/^"([\s\S]*)"$/, '$1'); let n = 0; for (const k of C.code) if (k >= 0) n++;
    const vis = C.lv.map(l => l.miss ? (C.text ? '' : l.e ? '.' + String.fromCharCode(96 + l.e) : '.') : C.text ? String(l.x) : this.cqNum(l.x)), txt = vis.map(x => C.text && !O.clean ? '`"' + x + '"\'' : x).join(sep);
    if (O.local) this.cqStore('L')[String(O.local).trim()] = C.text ? (O.clean ? txt : C.lv.map(l => /[\s"]/.test(String(l.x)) || l.x === '' ? '"' + l.x + '"' : l.x).join(' ')) : txt; this._cpR = { N: n, r: C.lv.length, levels: txt }; this.cqPrint(s, txt, 'sort(unique(' + this.tqR(v) + '))'); return true;
  }

  // ---- mean and total ----
  // build .154: mean and total with level(), over() and weights together ([R] mean and [R] total, Methods and formulas):
  // s²/n (over the group's n) without weights and with fweights, the linearized variance with pweights; t on N - 1
  tqMean(vars, ov, mk, w, wt, o) {
    const R = (v, n) => String(v).padStart(n), G = v => this.stataG(v), E = this._E, tot = !!o.total, what = tot ? 'total' : 'mean', arrs = vars.map(v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is text — ' + what + ' needs numeric variables' + (this.cxTextNumberHint(v) ? '. ' + this.cxTextNumberHint(v) : '')); return a; });
    const cat = ov.map(v => this.tqCat(v, mk, {})), n0 = arrs[0].length, ok = []; for (let i = 0; i < n0; i++) if (arrs.every(a => Number.isFinite(a[i])) && cat.every(c => c.code[i] >= 0) && (!w || Number.isFinite(w[i]))) ok.push(i);
    const n = ok.length, fw = w && wt !== 'pw', aw = w && wt === 'aw', N = fw && !aw ? ok.reduce((t, i) => t + w[i], 0) : n; if (!n) return { error: 'no observations' }; if (N < 2) return { error: what + ': fewer than 2 complete observations' };
    // the groups that have observations, in the variables' order; labelled ones print as a#b, plain codes as a b
    const cells = !ov.length ? [null] : cat.reduce((L, c) => L.flatMap(p => c.lv.map((_, k) => [...p, k])), [[]]).filter(p => ok.some(i => p.every((k, j) => cat[j].code[i] === k))), lab = ov.some((v, j) => cat[j].text || (this._raw.vlabs && this._raw.vlabs[v] && this._raw.vlabs[v].size)) ? '#' : ' ', name = p => p.map((k, j) => cat[j].lv[k].t).join(lab);
    const crit = E.critInv(o.alpha, N - 1), pct = +(100 * (1 - o.alpha)).toFixed(4), head = v => 'c.' + v + '@' + ov.join('#'), W = ov.length ? Math.max(13, ...vars.map(v => head(v).length + 1), ...cells.map(p => name(p).length + 2)) : 13, TW = W + 49, nS = this.fmtN(N), L = [], B = [], est = [];
    for (const [k, v] of vars.entries()) { if (ov.length) L.push(R(head(v), W - 1) + ' |');
      for (const p of cells) { const I = p ? ok.filter(i => p.every((q, j) => cat[j].code[i] === q)) : ok, a = arrs[k]; let sw = 0, sx = 0; for (const i of I) { const q = w ? w[i] : 1; sw += q; sx += q * a[i]; } const m = sx / sw; let b, se;
        if (w && !fw) { let s2 = 0, s1 = 0; if (tot) { const zb = sx / n; for (const i of I) s2 += (w[i] * a[i] - zb) ** 2; s2 += (n - I.length) * zb * zb; b = sx; se = Math.sqrt(n / (n - 1) * s2); } else { for (const i of I) s1 += (w[i] * (a[i] - m)) ** 2; b = m; se = Math.sqrt(n / (n - 1) * s1) / sw; } }
        else if (tot) { let s2 = 0; const zb = sx / N; for (const i of I) s2 += (w ? w[i] : 1) * (a[i] - zb) ** 2; s2 += (N - sw) * zb * zb; b = sx; se = Math.sqrt(N / (N - 1) * s2); }
        else { let s2 = 0; for (const i of I) s2 += (w ? w[i] : 1) * (a[i] - m) ** 2; const q = aw ? I.length : sw; b = m; se = q > 1 ? Math.sqrt(s2 / (q - 1) / sw) : 0; }
        B.push([b, se]); est.push({ v, k, cl: p || [], is: I, m: b, sw, code: ov.map(g => this.ceFac(g).a[I[0]]) }); L.push((p ? R(name(p), W - 2) + '  |' : R(this.abbr(v, 12), 12) + ' |') + R(G(b), 11) + R(se > 0 ? G(se) : ov.length || se !== 0 ? '.' : '0', 11) + R(se > 0 ? G(b - crit * se) : '.', 14) + R(se > 0 ? G(b + crit * se) : '.', 12)); } }
    if (!aw) this.cxMeanE(est, ov, arrs, N, w, fw, tot ? ok : null);   // build .154: the estimates stay for test, lincom and ereturn list
    const tbl = [...(o.noheader ? [] : [((tot ? 'Total' : 'Mean') + ' estimation').padEnd(TW - 16 - nS.length) + 'Number of obs = ' + nS, '']), '-'.repeat(TW), ' '.repeat(W) + '|' + R(tot ? 'Total' : 'Mean', 11) + '   Std. err.     [' + pct + '% conf. interval]', '-'.repeat(W) + '+' + '-'.repeat(48), ...L, '-'.repeat(TW)].join('\n');
    return { tbl, B, res: ov.length ? what + 's of ' + vars.join(', ') + ' over ' + ov.join(' ') + ' · N = ' + nS : 'n = ' + nS };
  }

  // ---- return list and ereturn list ----
  // a stored number as return list shows it: up to 16 digits, no zero before the decimal point
  tqWgt(x) { return this.tqRet(x).replace(/^\d+(?=\.|$)/, m => this.fmtN(+m)); }   // build .163: (sum of wgt is 767.4179099459147)
  tqRet(x) { return !Number.isFinite(x) ? '.' : Number.isInteger(x) && Math.abs(x) < 1e16 ? String(x) : this.cqG0(x, 18); }
  tqRetList(k, r) { if (k === 'e' && this.czEret) r = this.czEret(r);   // build .154: qreg's and mlogit's macros (src/console-models.js)
    const R = (x, n) => String(x).padStart(n), ks = Object.keys(r).filter(q => r[q] !== undefined), sc = ks.filter(q => typeof r[q] === 'number'), mc = ks.filter(q => typeof r[q] === 'string'), mx = ks.filter(q => r[q] && typeof r[q] === 'object'), nm = q => R(k + '(' + q + ')', 22), cut = x => String(x).length > 52 ? String(x).slice(0, 50) + '..' : x, out = [];
    if (sc.length) out.push('', 'scalars:', ...sc.map(q => nm(q) + ' =  ' + this.tqRet(r[q]))); if (mc.length) out.push('', 'macros:', ...mc.map(q => nm(q) + ' : "' + cut(r[q]) + '"')); if (mx.length) out.push('', 'matrices:', ...mx.map(q => nm(q) + ' :  ' + (Array.isArray(r[q]) ? r[q].length + ' x ' + r[q][0].length : (r[q].rows || r[q].r) + ' x ' + (r[q].cols || r[q].c)))); return out;
  }

  // ereturn list: the model's numbers, then its macros, matrices and e(sample), in the order Stata 19 lists them
  // build .154: the macros predict, model, marginsok, estat_cmd … that Stata leaves in e(); e(name) in an expression reads them too
  tqEmac() {
    let m = null; try { m = this.ceE(); } catch (x) {} if (!m) return {}; if (m.xe) return Object.assign({}, m.xe.mac);   // build .155
    const L = this._ceLast || {}, M = this._lastModel, line = m.cmdline || L.line || (L.kind === 'reg' && M ? M.pre + (m.cmd || L.cmd) + ' ' + M.body + (M.opt ? ', ' + M.opt : '') : ''), o = {}, put = (k, v) => { if (v) o[k] = String(v); };
    const wt = m.w ? /\[\s*(\w+)\s*=\s*([^\]]+)\]/.exec(line) : null, w = () => { if (wt) { put('wtype', ({ p: 'pweight', a: 'aweight', f: 'fweight', i: 'iweight' })[wt[1][0]]); put('wexp', '= ' + wt[2].trim()); } }, rob = /^(robust|cluster|hc)/.test(m.vce || ''), clv = (m.clv || []).join(' ');
    const sv = () => { const S = this.state; put('prefix', 'svy'); put('cmdname', m.cmd); put('command', line.replace(/^\s*svy\b[^:]*:\s*/i, '')); put('estat_cmd', 'svy_estat'); put('vcetype', 'Linearized'); if (S.weightVar) { put('wtype', 'pweight'); put('wexp', '= ' + S.weightVar); put('wvar', S.weightVar); } put('su1', S.svyPsu); put('strata1', S.svyStrata); };   // build .163
    if (m.xl) return this.xlEmac(m, line);   // build .155: src/console-xtl.js
    if (m.emac) { Object.entries(m.emac(line)).forEach(([k, v]) => put(k, v)); if (m.svy && m.svyD) { put('cmdline', /^\s*svy\b/i.test(line) ? line : 'svy: ' + line); put('title', 'Survey: ' + String(o.title || '').replace(/^Survey: /, '')); delete o.chi2type; sv(); } return o; }   // build .155
    { const nz = x => String(x).replace(/^reg\w*/, 'regress').replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ').trim(), W = this._cwT; put('cmdline', W && nz(W.to) === nz(line) ? W.typed : line); }   // build .155: regress y x* is kept as it was typed
    if (m.cmd === 'anova' && m.aov) {
      put('depvar', m.depvar); put('cmd', 'anova'); put('varnames', [...new Set(m.aov.terms.flat())].join(' ')); w(); put('estat_cmd', 'anova_estat'); for (let k = m.aov.T.length; k; k--) put('term_' + k, m.aov.T[k - 1][0]);
      put('sstype', 'partial'); put('properties', 'b V'); put('predict', 'regres_p'); put('model', 'ols'); return o;
    }
    if (m.cmd === 'regress') { put('title', m.svy ? 'Survey: Linear regression' : 'Linear regression'); put('marginsok', 'XB default'); put('vce', m.vce); w(); put('depvar', m.depvar); put('cmd', 'regress'); put('properties', 'b V'); put('predict', 'regres_p'); put('model', 'ols'); put('estat_cmd', 'regress_estat'); if (rob) put('vcetype', 'Robust'); put('clustvar', clv); if (m.svy && m.svyD) sv(); return o; }
    if (m.cmd === 'nbreg') { put('cmd', 'nbreg'); put('predict', 'nbreg_p'); put('dispers', 'mean'); if (!rob) put('chi2_ct', 'LR'); put('chi2type', rob || m.nocons ? 'Wald' : 'LR'); w(); put('vce', m.vce); put('title', m.title); if (rob) put('vcetype', 'Robust'); put('clustvar', clv); put('depvar', m.depvar); put('properties', 'b V'); return o; }
    if (m.svy && m.svyD) sv();
    put('cmd', m.cmd); put('title', (m.svy && m.svyD && !/^Survey/.test(m.title || '') ? 'Survey: ' : '') + (m.title || '')); w(); put('vce', m.vce); if (rob) put('vcetype', 'Robust'); put('clustvar', clv); put('depvar', m.depvar); if (m.cols) put('properties', 'b V'); return o;
  }
  tqEreturn(s, e, ok) {
    let m = null; try { m = this.ceE(); } catch (x) {} const reg = m && !m.eres && m.family === 'gaussian' && m.link === 'identity' && m.rss !== undefined, r = {}; let ks = Object.keys(e);
    const ord = reg ? ['N_clust', 'N', 'sum_w', 'df_m', 'df_r', 'F', 'r2', 'rmse', 'mss', 'rss', 'r2_a', 'll', 'll_0', 'rank'] : m && (m.cmd === 'qreg' || m.eres) ? ks : m && m.cmd === 'nlcom' ? ['N', 'df_r', 'rank'] : ['rank', 'N', 'ic', 'k', 'k_eq', 'k_dv', 'converged', 'rc', 'N_clust', 'll', 'k_eq_model', 'll_0', 'rank0', 'df_m', 'df_r', 'chi2', 'p', 'll_c', 'chi2_c', 'alpha', 'k_aux', 'r2_p'];
    if (m && m.cmd === 'nlcom') ks = ks.filter(k => ord.includes(k)); let q = m && m.xe ? ks : [...ord.filter(k => ks.includes(k)), ...ks.filter(k => !ord.includes(k))]; if (m && m.aov && q.length > 20) q = q.slice(0, 20).concat(q.slice(20).reverse());   // as Stata does: past the 20th the last stored come first
    if (m && m.xt && !m.xe) { const i = m.xt.model === 'fe' ? q.indexOf('rank') + 1 : 20; if (m.xt.model === 'fe' && m.vce !== 'cluster') q = [...q.slice(i).reverse(), ...q.slice(0, i)]; else if (m.xt.model === 're') q = [...q.slice(0, i).reverse(), ...q.slice(i)]; }   // build .156: S6-fe:22 and S6-re:12
    q.forEach(k => { r[k] = e[k]; }); Object.assign(r, this.tqEmac());
    if (m && m.cols) { const k = m.cols.length, cons = m.cols.some(c => c.parts && !c.parts.length && !c.omit); Object.assign(r, { b: { rows: 1, cols: k }, V: { rows: k, cols: k } }, m.emat ? m.emat() : {}); if (reg && m.vce === 'ols' && /^(regress|anova)$/.test(m.cmd)) r.beta = { rows: 1, cols: k - (cons ? 1 : 0) }; if (/^(robust|cluster)$/.test(m.vce || '') && !m.svy && !(m.xt && m.xt.model !== 'fe') && !(m.cmd === 'xtpoisson' && m.model === 'fe')) r.V_modelbased = { rows: k, cols: k }; if (m.xl && m.xl.pa) r.R = { rows: m.xl.nR, cols: m.xl.nR }; } if (m && m.xe) Object.assign(r, m.xe.mat);   // build .155: e(Sigma)
    const out = this.tqRetList('e', r); if (m && m.cols) out.push('', 'functions:', 'e(sample)'.padStart(22)); this.cqPrint(s, out.join('\n'), this.crEret(m, e) || '# e(): R keeps these numbers in the model object m: names(m) and names(summary(m)) list them'); return ok();
  }

  // ---- svy: tabulate ----
  // proportions (or counts) with the design's linearized standard errors, and the Pearson statistic with the second-order
  // correction of Rao and Scott: [SVY] svy: tabulate twoway, Methods and formulas
  tqSvyTab(body, typed) {
    const S = this.state, P = this.cxSplit(body), O = this.tqSpec(P.opt, ['CEll', 'COUnt', 'ROW', 'COLumn', 'OBS', 'SE', 'CI', 'CV', 'PROPortion', 'PERcent', 'Missing', 'Level', 'FORmat', 'NOLABel', 'NOMARGinal', 'PEArson', 'LR'], ['stdize', 'stdweight', 'tab', 'DEFF', 'DEFT', 'SRSsubpop', 'CELLWidth', 'CSEPwidth', 'STUBWidth', 'NULl', 'WALd', 'LLWald', 'NOADJust', 'collect'], 'svy: tabulate');
    if (P.wv) throw new Error('weights not allowed with the svy prefix; the weight comes from svyset'); const vs = this.tqVars(P.toks.join(' '), 1, 'svy: tabulate'); if (vs.length > 2) throw new Error('svy: tabulate takes one or two variables'); const two = vs.length === 2, raw = this._raw, N = raw.n, mk = this.tqMask(P.ifs), R = (x, n) => String(x).padStart(n);
    if (!two && (O.row || O.column)) throw new Error('row and column need two variables'); const lv = O.level !== undefined ? Number(O.level) : +(100 * (1 - this.alpha())).toFixed(2); if (!(lv >= 10 && lv <= 99.99)) throw new Error('level() takes a confidence level between 10 and 99.99');
    const items = ['cell', 'count', 'row', 'column'].filter(k => O[k]); if (!items.length && !(O.obs && !O.se && !O.ci && !O.cv)) items.push('cell'); if ((O.se || O.ci || O.cv) && items.length > 1) throw new Error('only one of cell, count, row or column can be shown with se, ci or cv');
    const W = S.weightVar ? this.tqRaw(S.weightVar, 'pw', mk) : null, cat = vs.map(v => this.tqCat(v, mk, { missing: O.missing, nolabel: O.nolabel })), key = v => { const c = v && raw.cols[raw.names.indexOf(v)]; return c ? i => c.k === 'n' ? (Number.isFinite(c.a[i]) ? c.a[i] : null) : c.a[i] == null || c.a[i] === '' ? null : c.a[i] : null; }, kp = key(S.svyPsu), ks = key(S.svyStrata);
    const use = []; for (let i = 0; i < N; i++) if ((!mk || mk[i]) && cat.every(c => c.code[i] >= 0) && (!W || Number.isFinite(W.a[i])) && (!kp || kp(i) !== null) && (!ks || ks(i) !== null)) use.push(i); if (!use.length) throw new Error('no observations');
    const strata = new Map(); for (const i of use) { const h = ks ? ks(i) : 0, p = kp ? kp(i) : i; if (!strata.has(h)) strata.set(h, new Map()); const m = strata.get(h); if (!m.has(p)) m.set(p, []); m.get(p).push(i); }
    const H = strata.size, nP = [...strata.values()].reduce((a, m) => a + m.size, 0), df = nP - H, single = [...strata.values()].some(m => m.size < 2), w = i => W ? W.a[i] : 1, n = use.length, WT = use.reduce((a, i) => a + w(i), 0), A = cat[0], B = two ? cat[1] : null;
    const ri = A.lv.map((_, k) => k).filter(k => use.some(i => A.code[i] === k)), qi = two ? B.lv.map((_, k) => k).filter(k => use.some(i => B.code[i] === k)) : [0], I = ri.length, J = qi.length, rp = new Map(ri.map((k, a) => [k, a])), cp = new Map(qi.map((k, a) => [k, a])), rw = i => rp.get(A.code[i]), cl = i => two ? cp.get(B.code[i]) : 0;
    const Nrc = Array.from({ length: I }, () => new Float64Array(J)), nrc = Array.from({ length: I }, () => new Float64Array(J)); for (const i of use) { Nrc[rw(i)][cl(i)] += w(i); nrc[rw(i)][cl(i)]++; } const Nr = Nrc.map(r => r.reduce((a, b) => a + b, 0)), Nc = qi.map((_, q) => Nrc.reduce((a, r) => a + r[q], 0));
    // variance of a total of scores z(i): between PSUs within strata
    const vr = z => { if (single) return NaN; let v = 0; for (const m of strata.values()) { const t = [...m.values()].map(L => L.reduce((a, i) => a + z(i), 0)), mu = t.reduce((a, b) => a + b, 0) / t.length; v += t.length / (t.length - 1) * t.reduce((a, b) => a + (b - mu) ** 2, 0); } return v; };
    const what = items[0], cellOf = (a, b) => { const ind = i => (a === null || rw(i) === a) && (b === null || cl(i) === b), num = a === null ? (b === null ? WT : Nc[b]) : b === null ? Nr[a] : Nrc[a][b], base = what === 'row' && a !== null ? i => rw(i) === a : what === 'column' && b !== null ? i => cl(i) === b : null, den = what === 'row' && a !== null ? Nr[a] : what === 'column' && b !== null ? Nc[b] : WT;
      if (what === 'count') return { b: num, v: () => vr(i => ind(i) ? w(i) : 0) }; const p = num / den; return { b: p, v: () => p >= 1 - 1e-15 ? 0 : vr(i => !base || base(i) ? w(i) * ((ind(i) ? 1 : 0) - p) / den : 0) }; };
    const fx = O.format ? String(O.format) : '%6.0g', F = x => this.tqNum(x, fx), sc = O.percent && what !== 'count' ? 100 : 1, crit = df > 0 ? this._E.critInv(1 - lv / 100, df) : NaN, plain = (k, a, b) => { const num = a === null ? (b === null ? WT : Nc[b]) : b === null ? Nr[a] : Nrc[a][b]; return k === 'count' ? F(num) : F((O.percent ? 100 : 1) * num / (k === 'row' ? (a === null ? WT : Nr[a]) : k === 'column' ? (b === null ? WT : Nc[b]) : WT)); };
    const lines = (a, b) => { if (O.se || O.ci || O.cv) { const c = cellOf(a, b), edge = what === 'count' ? a === null && b === null && false : c.b >= 1 - 1e-15, se = Math.sqrt(c.v()), L = [F(sc * c.b)]; const mt = edge || !(se >= 0); if (O.se) L.push(mt ? '' : '(' + F(sc * se) + ')'); if (O.ci) { let lo, hi; if (what === 'count') { lo = c.b - crit * se; hi = c.b + crit * se; } else { const g = Math.log(c.b / (1 - c.b)), d = crit * se / (c.b * (1 - c.b)), f = y => 1 / (1 + Math.exp(-y)); lo = f(g - d); hi = f(g + d); } L.push(mt || !(c.b > 0) ? '' : '[' + F(sc * lo) + ',' + F(sc * hi) + ']'); } if (O.cv) L.push(mt || !(c.b > 0) ? '' : F(100 * se / c.b)); if (O.obs) L.push(F(a === null ? (b === null ? n : nrc.reduce((t, r) => t + r[b], 0)) : b === null ? nrc[a].reduce((x, y) => x + y, 0) : nrc[a][b])); return L; }
      const L = items.map(k => plain(k, a, b)); if (O.obs) L.push(F(a === null ? (b === null ? n : nrc.reduce((t, r) => t + r[b], 0)) : b === null ? nrc[a].reduce((x, y) => x + y, 0) : nrc[a][b])); return L; };
    const pw = O.percent ? 'percentage' : 'proportion', long = { cell: 'Cell ' + pw, count: 'Weighted count', row: 'Row ' + pw, column: 'Column ' + pw }, low = k => long[k].charAt(0).toLowerCase() + long[k].slice(1);
    const pop = this.tqPop(WT), L2 = [['Number of strata', this.fmtN(H)], ['Number of PSUs', this.fmtN(nP)]], R2 = [['Number of obs', this.fmtN(n)], ['Population size', pop], ['Design df', this.fmtN(df)]], lw = Math.max(...L2.map(x => x[1].length)), rwd = Math.max(...R2.map(x => x[1].length)), out = ['(running tabulate on estimation sample)', '', ...R2.map((x, k) => (L2[k] ? L2[k][0].padEnd(17) + '= ' + R(L2[k][1], lw) : '').padEnd(78 - 18 - rwd) + x[0].padEnd(16) + '= ' + R(x[1], rwd)), ''];
    const r = { N: n }; const stubW = Math.max(9, ...ri.map(k => Math.min(16, A.lv[k].t.length)));
    if (two) {
      const T = [...ri.map((_, a) => [...qi.map((_2, b) => lines(a, b)), lines(a, null)]), ...(O.nomarginal ? [] : [[...qi.map((_2, b) => lines(null, b)), lines(null, null)]])], heads = [...qi.map(k => B.lv[k].t.slice(0, 16)), 'Total'], cw = Math.max(4, ...heads.map(h => h.length), ...T.flat(2).map(t => t.length)) + 2, ti = this.cxWrap(this.tqLabel(vs[1]), Math.max(8, cw * heads.length - 2)), stub = this.cxWrap(this.tqLabel(vs[0]), stubW), hh = Math.max(ti.length + 1, stub.length), tw = cw * heads.length - 1, rule = '-'.repeat(stubW + 2 + tw), cj = L => L.map((x, j) => R(x, j ? cw : cw - 1)).join('');   // build .154: two blanks between the columns, one before the first
      out.push(rule); for (let q = 0; q < hh; q++) { const st = stub[q - (hh - stub.length)] || '', t = q < hh - 1 ? ti[q - (hh - 1 - ti.length)] || '' : null; out.push(R(st, stubW) + ' |' + (t === null ? cj(heads) : t ? ' '.repeat(Math.ceil((tw - t.length) / 2)) + t : '')); } out.push('-'.repeat(stubW + 1) + '+' + '-'.repeat(tw));
      const put = (l, row) => { for (let q = 0; q < row[0].length; q++) out.push(R(q ? '' : l, stubW) + ' |' + cj(row.map(c => c[q]))); }; ri.forEach((k, a) => { put(A.lv[k].t.slice(0, stubW), T[a]); if (T[a][0].length > 1) out.push(R('', stubW) + ' |'); }); if (T[0][0].length === 1) out.push(R('', stubW) + ' |'); if (!O.nomarginal) put('Total', T[I]); out.push(rule);
      const K = [...items.map(k => long[k])]; if (O.se) K.push('(Linearized standard error of ' + low(what) + ')'); if (O.ci) K.push('[' + lv + '% confidence interval for ' + low(what) + ']'); if (O.cv) K.push('Coefficient of variation of ' + low(what)); if (O.obs) K.push('Number of observations'); out.push(...K.map((k, q) => (q ? '     ' : 'Key: ') + k));
      if (I > 1 && J > 1) { const C1 = [], p = (a, b) => Nrc[a][b] / WT, D = (I - 1) * (J - 1); for (let a = 0; a < I - 1; a++) for (let b = 0; b < J - 1; b++) C1.push((x, y) => ((x === a ? 1 : 0) - (x === I - 1 ? 1 : 0)) * ((y === b ? 1 : 0) - (y === J - 1 ? 1 : 0)));
        let x2 = 0, g2 = 0; for (let a = 0; a < I; a++) for (let b = 0; b < J; b++) { const e = Nr[a] * Nc[b] / WT / WT; x2 += n * (p(a, b) - e) ** 2 / e; if (p(a, b) > 0) g2 += 2 * n * p(a, b) * Math.log(p(a, b) / e); }
        // C'D^-1 V D^-1 C is the design covariance of the scores s_k = sum over cells of c_k / p; with simple random sampling it is sum c_k c_l / p over m
        const z = C1.map(c => { const m = Array.from({ length: I }, (_, a) => Array.from({ length: J }, (_2, b) => p(a, b) > 0 ? c(a, b) / p(a, b) : 0)); return i => w(i) / WT * (m[rw(i)][cl(i)] - C0(c)); }); function C0(c) { let t = 0; for (let a = 0; a < I; a++) for (let b = 0; b < J; b++) if (p(a, b) > 0) t += c(a, b); return t; }
        const V1 = z.map((zk, k) => z.map((zl, l) => l > k ? 0 : k === l ? vr(zk) : (vr(i => zk(i) + zl(i)) - vr(zk) - vr(zl)) / 2)); for (let k = 0; k < D; k++) for (let l = k + 1; l < D; l++) V1[k][l] = V1[l][k];
        const V0 = C1.map((c, k) => C1.map((e, l) => { let t = 0; for (let a = 0; a < I; a++) for (let b = 0; b < J; b++) if (p(a, b) > 0) t += c(a, b) * e(a, b) / p(a, b); return (t - C0(c) * C0(e)) / n; })), la = this._E.gmLib.la; let Dl = null; try { Dl = la.mul(la.inv(V0), V1); } catch (e) {}
        const tr = Dl ? Dl.reduce((t, q, k) => t + q[k], 0) : NaN, tr2 = Dl ? Dl.reduce((t, q, k) => t + q.reduce((u, x, l) => u + x * Dl[l][k], 0), 0) : NaN, dn = tr * tr / tr2, g2d = x => !Number.isFinite(x) ? '.' : D === 1 ? String(Math.round(x)) : x.toFixed(2), one = (t, X) => { const Fs = X / tr, d1 = Math.abs(dn - Math.round(dn)) < 1e-9 ? Math.round(dn) : dn, pv = Fs >= 0 ? this._E.pF(Fs, dn, df * dn) : NaN, f = 'F(' + g2d(d1) + ', ' + g2d(df * dn) + ')', w1 = Math.max(15, f.length, ('chi2(' + D + ')').length) + 1, nf = (x, k) => Number.isFinite(x) ? R(x.toFixed(4), k) : R('.', k); out.push('', '  ' + t + ':', '    Uncorrected   ' + ('chi2(' + D + ')').padEnd(w1) + '= ' + nf(X, 9), '    Design-based  ' + f.padEnd(w1) + '= ' + nf(Fs, 9) + '     P = ' + (Number.isFinite(pv) ? pv.toFixed(4) : '.')); return [Fs, dn, df * dn, pv]; };
        if (O.pearson || !O.lr) one('Pearson', x2); if (O.lr) one('Likelihood ratio', g2); }
    } else {
      const nm = { cell: pw, count: 'count' }, heads = [...items.map(k => nm[k]), ...(O.se ? ['se'] : []), ...(O.ci ? ['lb', 'ub'] : []), ...(O.cv ? ['cv'] : []), ...(O.obs ? ['obs'] : [])], split = L => L.flatMap(t => /^\[.*,.*\]$/.test(t) ? t.slice(1, -1).split(',') : [t.replace(/^\((.*)\)$/, '$1')]), fill = L => { const q = split(L); if (O.ci && L[1 + (O.se ? 1 : 0)] === '') q.splice(1 + (O.se ? 1 : 0), 1, '', ''); return q; }, T = [...ri.map((_, a) => fill(lines(a, null))), fill(lines(null, null))], cw = Math.max(11, ...heads.map(h => h.length + 1), ...T.flat().map(t => t.length + 1)), stub = this.cxWrap(this.tqLabel(vs[0]), stubW), tw = (cw + 1) * heads.length, rule = '-'.repeat(stubW + 2 + tw);
      out.push(rule, ...stub.slice(0, -1).map(t => R(t, stubW) + ' |'), R(stub[stub.length - 1], stubW) + ' |' + heads.map((h, j) => R(h, j ? cw + 1 : cw)).join(''), '-'.repeat(stubW + 1) + '+' + '-'.repeat(tw), ...ri.map((k, a) => R(A.lv[k].t.slice(0, stubW), stubW) + ' |' + T[a].map((x, j) => R(x, j ? cw + 1 : cw)).join('')), R('', stubW) + ' |', ...(O.nomarginal ? [] : [R('Total', stubW) + ' |' + T[I].map((x, j) => R(x, j ? cw + 1 : cw)).join('')]), rule);
      const K = [...items.map(k => [nm[k], long[k]])]; if (O.se) K.push(['se', 'Linearized standard error of ' + low(what)]); if (O.ci) K.push(['lb', 'Lower ' + lv + '% confidence bound for ' + low(what)], ['ub', 'Upper ' + lv + '% confidence bound for ' + low(what)]); if (O.cv) K.push(['cv', 'Coefficient of variation of ' + low(what)]); if (O.obs) K.push(['obs', 'Number of observations']); const kw = Math.max(...K.map(k => k[0].length)); out.push(...K.map((k, q) => (q ? '     ' : 'Key: ') + R(k[0], kw) + ' = ' + k[1]));
    }
    if (single) out.push('', 'note: missing standard errors because of stratum with single sampling unit');
    const f0 = 'svydesign(ids = ~' + (S.svyPsu || '1') + (S.svyStrata ? ', strata = ~' + S.svyStrata : '') + (S.weightVar ? ', weights = ~' + S.weightVar : '') + ', data = df, nest = TRUE)';
    return this.tqDone(typed, out.map(t => t.replace(/\s+$/, '')).join('\n'), r, '', this.crSvyTab(vs, items, O, P.ifs, lv, f0));
  }
  // a population size as Stata prints it: whole numbers with commas, others with 9 digits (228.08, 889.062959)
  tqPop(x) { return Math.abs(x - Math.round(x)) < 1e-6 * Math.max(1, Math.abs(x)) ? this.fmtN(Math.round(x)) : this.tqCommas(this.cqG0(x, 11)); }
  // GM26 console tables end
