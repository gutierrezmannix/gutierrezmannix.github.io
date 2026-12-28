  // GM26 console post begin
  // Build .124: estimation results and post-estimation, as Stata keeps and uses them.
  // Every model the console fits leaves Stata's e() behind (ceE): the coefficient names (weight, 2.region,
  // 1.foreign#c.mpg, c.age#c.age, _cons), e(b), e(V), e(N), e(df_r), e(ll), e(ll_0), the estimation sample and the
  // design. The design is kept as factor-variable terms — each coefficient is the product of its parts (a variable's
  // value, or the indicator of one level of a factor) — so a prediction can be formed for any row, and for any values
  // set by margins' at(). predict, test, testparm, estat ic and margins (dydx(), at(), several terms, if) work on it.
  // The console also fits, as Stata does, the models the Regression page does not: probit and oprobit with any
  // factor-variable terms, glm (families and links), poisson and nbreg with exposure() / offset(), and regress with
  // noconstant, hascons, bn. and multiway clustering (ceModel).

  // ---------- numerics ----------
  cePhi(x) { const p = this._E.pZ(x) / 2; return x < 0 ? p : 1 - p; }
  ceLnPhi(x) { const q = this._E.pZ(x) / 2; return x < 0 ? Math.log(q) : Math.log1p(-q); }
  ceDnorm(x) { return 0.3989422804014327 * Math.exp(-0.5 * x * x); }
  // ln Γ(x) (Lanczos, g = 7, about 15 digits) and the digamma function
  ceLgam(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - this.ceLgam(1 - x);
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    x -= 1; let a = c[0]; const t = x + 7.5; for (let i = 1; i < 9; i++) a += c[i] / (x + i);
    return 0.9189385332046727 + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  ceTrigam(x) { let r = 0; while (x < 8) { r += 1 / (x * x); x += 1; } const f = 1 / (x * x); return r + 1 / x + f / 2 + f / x * (1 / 6 - f * (1 / 30 - f * (1 / 42 - f / 30))); }
  ceDigam(x) { let r = 0; while (x < 8) { r -= 1 / x; x += 1; } const f = 1 / (x * x); return r + Math.log(x) - 0.5 / x - f * (1 / 12 - f * (1 / 120 - f * (1 / 252 - f * (1 / 240 - f / 132)))); }
  // inverse of a symmetric matrix by sweeping its pivots in order, as Stata's invsym(): a pivot that is (near) zero
  // once the earlier ones are swept — a column that is a combination of earlier ones — is dropped (its row and column
  // set to 0). Returns { inv, on (pivots kept), rank }.
  ceInvsym(A, tol) {
    const n = A.length, M = A.map(r => Float64Array.from(r)), d0 = M.map((r, i) => r[i]), on = new Array(n).fill(false); tol = tol || 1e-13;
    for (let k = 0; k < n; k++) {
      const D = M[k][k];
      if (!(d0[k] > 0) || !(D > tol * d0[k])) { for (let j = 0; j < n; j++) { M[k][j] = 0; M[j][k] = 0; } continue; }
      on[k] = true; const rk = M[k];
      for (let j = 0; j < n; j++) rk[j] /= D;
      for (let i = 0; i < n; i++) { if (i === k) continue; const B = M[i][k]; if (!B) continue; const ri = M[i]; for (let j = 0; j < n; j++) ri[j] -= B * rk[j]; ri[k] = -B / D; }
      rk[k] = 1 / D;
    }
    return { inv: M, on, rank: on.filter(Boolean).length };
  }
  // build .156: the inverse that Stata's Wald tests use: the largest diagonal left is the next pivot, and what has nothing left is dropped.
  // It differs from ceInvsym only when the matrix has low rank, in which rows are kept. Returns { inv, on, rank }
  ceInvP(A, tol) {
    const n = A.length, M = A.map(r => Float64Array.from(r)), d0 = M.map((r, i) => r[i]), on = new Array(n).fill(false), left = new Set(d0.keys()); tol = tol || 1e-13;
    while (left.size) {
      let k = -1; for (const j of left) if (k < 0 || M[j][j] > M[k][k] * (1 + 1e-9)) k = j;   // build .157: of two equal ones the first (S7-gls:11: with a dummy per period the residuals of a period sum to 0, so the last two panels are always equal)
      const D = M[k][k]; left.delete(k); if (!(d0[k] > 0) || !(D > tol * d0[k])) { for (let j = 0; j < n; j++) { M[k][j] = 0; M[j][k] = 0; } continue; }
      on[k] = true; const rk = M[k]; for (let j = 0; j < n; j++) rk[j] /= D;
      for (let i = 0; i < n; i++) { if (i === k) continue; const B = M[i][k]; if (!B) continue; const ri = M[i]; for (let j = 0; j < n; j++) ri[j] -= B * rk[j]; ri[k] = -B / D; }
      rk[k] = 1 / D;
    }
    return { inv: M, on, rank: on.filter(Boolean).length };
  }
  // build .156: the parameters that AIC and BIC count: xtgls, igls counts the variances it estimates (Stata's e(df_ic))
  ceIcDf(e) { return e.xe && e.xe.num && Number.isFinite(e.xe.num.df_ic) ? e.xe.num.df_ic : e.rank; }
  ceQuad(V, g) { let s = 0; const n = g.length; for (let r = 0; r < n; r++) { if (!g[r]) continue; let t = 0; const Vr = V[r]; for (let c = 0; c < n; c++) t += Vr[c] * g[c]; s += g[r] * t; } return Math.max(0, s); }

  // ---------- data ----------
  // a factor variable's values as Stata reads them: the numeric codes (a labelled variable's codes, not its labels);
  // a text variable gives its text (Stata asks for encode first; the Regression page dummy-codes text)
  ceFac(v) {
    if (this.ctRefArr && /^(?:[LFDS]\d*)+\.[A-Za-z_]\w*$/.test(v)) return { a: this.ctRefArr(v), num: true };   // build .155: iL.region
    return this.memo('cefac|' + v, () => {
      const dt = this.ctDateNum ? this.ctDateNum(v) : null; if (dt) return { a: dt, num: true };
      const n = this.numCore(v); if (n) return { a: n.a, num: true };
      const c = this.valsCore(v); if (!c) throw new Error('variable ' + v + ' not found');
      return { a: c.kind === 'num' ? c.a : c.a.map(x => x == null || x === '' ? null : String(x)), num: c.kind === 'num' };
    });
  }
  ceNumA(v) { if (v.charCodeAt(0) === 2) { const f = this._xtM && this._xtM.get(v); if (!f) throw new Error('the panel means of this model are no longer kept'); return f(); }   // build .155: the panel means of xtreg, cre
    if (this.ctRefArr && /^(?:[LFDS]\d*)+\.[A-Za-z_]\w*$/i.test(v)) return this.ctRefArr(v);   // build .134: L.x, D.y …
    const dt = this.ctDateNum ? this.ctDateNum(v) : null; if (dt) return dt;   // build .155: a date of a .dta file is Stata's number
    return this.memo('cenum|' + v, () => { let c = this.valsCore(v); if (c && c.kind !== 'num') c = this.numCore(v) || c; if (!c) throw new Error('variable ' + v + ' not found'); if (c.kind !== 'num') throw new Error(this.ceTextMsg(v)); return c.a; }); }
  ceOk(x) { return x != null && x === x && x !== ''; }
  ceLevLab(v, code) { return typeof code === 'number' ? String(this.vlabel(String(v).replace(/^(?:[LFDS]\d*)+\./, ''), this._E.numLab(code))) : String(code); }
  // the code of a level the Regression page names by its label
  ceCodeOf(v, lab) {
    const map = this.memo('cecode|' + v, () => { const m = new Map(), F = this.ceFac(v), L = this.cxLab(v, null) || []; for (let i = 0; i < F.a.length; i++) { const l = L[i]; if (l != null && !m.has(l) && this.ceOk(F.a[i])) m.set(l, F.a[i]); } return m; });
    if (map.has(String(lab))) return map.get(String(lab));
    const x = Number(lab); return Number.isFinite(x) ? x : String(lab);
  }
  // the mask of an if (Subgroup bar included); "e(sample)" in it is the last model's estimation sample
  // build .153: the rows in memory (keep / drop and the Subgroup bar) without the if typed on the last model, which stays on
  // for the commands after it: predict fills the rows outside the estimation sample too, as in Stata
  ceRowsMask() {
    const k = this._cxIf, S = this.state; if (!k || JSON.stringify((S.subg && S.subg.all) || []) !== k.sig) return this.mask();
    const cs = [...(S.flt && S.flt.on ? this.fltConds(S.flt) : []), ...((k.prev && k.prev.all) || [])]; let mk = null;
    for (const c of cs) { const m = this.condMask(c); if (!m) continue; if (!mk) mk = Uint8Array.from(m); else for (let i = 0; i < mk.length; i++) mk[i] &= m[i]; }
    return mk;
  }
  ceIfMask(ifs, e, rows) {
    let t = String(ifs || '').trim(), es = false;
    t = t.replace(/(^|&)\s*e\(\s*sample\s*\)\s*(?=&|$)/gi, (m0, a) => { es = true; return a; }).replace(/^\s*&|&\s*$/g, '').replace(/&\s*&/g, '&').trim();
    let mk; const cond = t ? this.stataConds(t) : { conds: [] }; if (cond.err) throw new Error(cond.err);
    if (rows) { const b = this.ceRowsMask(); mk = b ? Uint8Array.from(b) : null; for (const c of cond.conds) { const cm = this.condMask(c); if (!cm) throw new Error(c.v + ' not found'); if (!mk) mk = Uint8Array.from(cm); else for (let i = 0; i < mk.length; i++) mk[i] &= cm[i]; } }
    else mk = this.cxMaskFor(cond.conds);
    if (!mk) { mk = new Uint8Array(this._raw.n); mk.fill(1); }
    if (es) { if (!e) e = this.ceSampleE(); if (!e || !e.sample) throw new Error('no observations\n(there is no model yet, so e(sample) is 0 in every row; fit one first)'); for (let i = 0; i < mk.length; i++) mk[i] &= e.sample[i]; }
    return mk;
  }
  // build .155: the last model, for a new model's  if e(sample)  (null when the if does not name it)
  ceLastSample(ifs) { return /\be\(\s*sample/i.test(String(ifs || '')) ? this.ceSampleE() : null; }
  // in f/l, in #/#: a mask of observation numbers (or null)
  ceInMask(s) {
    const m = String(s).match(/\s+in\s+(-?\d+|f)(?:\s*\/\s*(-?\d+|l))?(?=\s|,|$)/i); if (!m) return null;
    const P = this.obsPos ? this.obsPos() : null, N = P ? P.N : this._raw.n, pos = x => /^f$/i.test(x) ? 1 : /^l$/i.test(x) ? N : Number(x) < 0 ? N + Number(x) + 1 : Number(x), a = pos(m[1]), b = m[2] ? pos(m[2]) : a, mk = new Uint8Array(this._raw.n);
    for (let i = Math.max(1, a); i <= Math.min(N, b); i++) mk[P ? P.idx[i - 1] : i - 1] = 1; return { mk, text: m[0] };
  }

  // Root MSE in the header of a regression: 5 digits, and no more than 5 decimals (.0061564 is printed .00616: [R] estimates replay, estimates title)
  // build .161: past 99,999 and below .0001 as an exponent with one decimal (1.5e+05), as Stata prints it
  ceRmse(v) { const a = Math.abs(v); return a > 0 && (a < 9.95e-5 || a >= 99999.5) && Number.isFinite(v) ? v.toExponential(1).replace(/e([+-])(\d)$/, 'e$10$2').padStart(11) : this.cqG0(v, 7); }   // build .161: 1.5e-05, 1.5e+05
  // a sum of squares or mean square of regress and oneway: ten characters, 4.9504e-06 where that shows more digits
  ceSs(v) { return Number.isFinite(v) ? this.cqG0(v, 11) : '.'; }
  // ---------- factor-variable terms ----------
  // build .156: one term after estimation (margins, pwcompare), where i(2 3).x, i(2/3).x and 2.x name the levels wanted, not a base
  ceSelTerms(tok) {
    const sel = {}, t0 = tok.split('#').map(x => { const m = /^i?(\([\d\s,/]+\)|\d+)\.([^.]+)$/i.exec(x); if (!m) return x; const v = this.cxVarFind(m[2]); if (!v) throw new Error('variable ' + m[2] + ' not found'); sel[v] = this.ceNumlist(m[1].replace(/[(),]/g, ' ')); return 'i.' + v; }).join('#'), T = this.ceParseTerms([t0]);
    for (const t of T) for (const p of t.parts) if (p.f && sel[p.v]) p.only = sel[p.v]; return T;
  }
  // build .155: the rest of Stata's notation ([U] 11.4.3) written out in the plain terms ceParseTerms reads: i2.x is 2.x; i(2 3).x and
  // i(2/3).x are i(2,3).x, whose lowest level is the base (build .156); i.(a b) is i.a i.b; a##(b c.x) is a##b a##c.x; c.(x z)##i.g; cL.x, Lc.x and c.L.x are one thing, and so are
  // iL.g, Li.g and i.L.g; L.g in an interaction is a factor (# implies i.)
  fvExpand(body) {
    const src = String(body); if (!/[()#.]/.test(src)) return src;
    const cut = (t, re) => { const out = ['']; let d = 0; for (const c of String(t)) { if (c === '(') d++; else if (c === ')') d--; if (!d && re.test(c)) out.push(''); else out[out.length - 1] += c; if (d < 0) break; } if (d) throw new Error(d > 0 ? "too many '(' or '['" : "too many ')' or ']'"); return out; };
    const names = v => /[*?~]|^\w+-\w+$|^_all$/.test(v) ? (() => { const L = this.cxVarlist(v); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); return L.vars; })() : [v], nl = t => this.ceNumlist(String(t).replace(/[()]/g, ' ').replace(/,/g, ' '));
    const one = (t, ix) => {
      const q = cut(t, /\./), v = q.pop(); if (!q.length) { return /^\(.*\)$/.test(v) ? cut(v.slice(1, -1), /\s/).filter(Boolean).flatMap(x => term(x, true)).flatMap(x => ix && !/[#.]/.test(x) ? ['i.' + x] : [x]) : /[*?~]|^\w+-\w+$/.test(v) && ix ? names(v) : [v]; }
      const ops = q.map((z, k) => (k && /^\d/.test(z) ? 'i' : '') + z).join('').toLowerCase(), P = { f: false, c: false, lv: null, base: '', o: null, ts: [''] }; let r = ops, m;
      if (/^i?\d+b$/.test(ops)) return [];   // build .156: 1b.x is the base level, a column of zeros ([U] 11.4.3: i.x is 1b.x 2.x 3.x)
      while (r) {
        if ((m = r.match(/^i?(\d+)/))) { P.f = true; P.lv = [Number(m[1])]; }
        else if ((m = r.match(/^i?o(\d+|\([\d\s/]+\))?/))) P.o = m[1] ? nl(m[1]) : true;
        else if ((m = r.match(/^i(\([\d\s/,]+\))/))) { P.f = true; P.lv = [...new Set(nl(m[1]))]; P.set = P.lv.length > 1; }
        else if ((m = r.match(/^i?(b(?:n|\d+|\([^)]*\)))/))) { P.f = true; P.base = m[1]; }
        else if ((m = r.match(/^i/))) P.f = true; else if ((m = r.match(/^c/))) P.c = true;
        else if ((m = r.match(/^([lfds])(\d+|\([\d\s/]+\))?/))) { const L = m[1].toUpperCase(), k = !m[2] ? [1] : /^\(/.test(m[2]) ? nl(m[2]) : [Number(m[2])]; P.ts = P.ts.flatMap(z => k.map(n => z + (n === 1 ? L : L + n))); }
        else return [t];
        r = r.slice(m[0].length);
      }
      if (P.f && P.c) throw new Error(t + ': i. and c. cannot both apply to one variable');
      if (P.lv && P.base || P.o && (P.f || P.o !== true)) throw new Error(t + ': ' + (P.o ? 'the levels to leave out, o' + (P.o === true ? '' : '#') + '.,' : 'levels together with a base level') + ' cannot be given here. Nothing was run.');
      const vs = /^\(.*\)$/.test(v) ? cut(v.slice(1, -1), /\s/).filter(Boolean).flatMap(names) : names(v), ts = P.ts.some(Boolean); if (vs.some(x => /[#.(]/.test(x))) throw new Error(t + ': inside these parentheses only variable names are read here');
      if (ts && !P.c && (P.f || ix) && P.ts.some(z => /[DS]/.test(z))) throw new Error('the D. and S. operators may not be combined with factor variables\n(for the numbers themselves write c., for example  c' + P.ts[0] + '.' + vs[0] + ')');
      const pre = P.o ? 'o.' : P.c ? 'c.' : P.base ? 'i' + P.base.replace(/\s+/g, '') + '.' : P.f || ix && ts ? 'i.' : '';
      return vs.flatMap(x => P.ts.map(z => (z ? z + '.' : '') + x)).flatMap(x => P.set ? ['i(' + P.lv.join(',') + ').' + x] : P.lv ? P.lv.map(k => k + '.' + x) : [pre + x]);
    };
    // one token: the product of its factors; a group that holds interactions is written out term by term
    const term = (t, inner) => {
      const sep = [], fs = []; let d = 0, a = 0; for (let i = 0; i <= t.length; i++) { const c = t[i]; if (c === '(') d++; else if (c === ')') d--; if (i === t.length || (c === '#' && !d)) { fs.push(t.slice(a, i)); if (c === '#') { const k = t[i + 1] === '#' ? 2 : 1; sep.push('#'.repeat(k)); i += k - 1; } a = i + 1; } }
      if (/^[\d.]+$/.test(t)) return [t]; if (fs.length === 1) return one(t, false); const A = fs.map(f => one(f, true));
      const cross = L => L.reduce((ac, l) => ac.flatMap(x => l.map(y => [...x, y])), [[]]); if (!inner && !A.some(l => l.some(x => /#/.test(x.replace(/\([^)]*\)/g, ''))))) return cross(A).map(p => p.map((x, k) => (k ? sep[k - 1] : '') + x).join(''));
      const I = x => /[.#]/.test(x) ? x : 'i.' + x; if (!sep.some(z => z === '##')) return cross(A).map(p => p.map(I).join('#'));
      return cross(A).flatMap(p => { const n = p.length, S = []; for (let mk = 1; mk < 1 << n; mk++) S.push(p.filter((_, i) => mk >> i & 1)); return S.sort((x, y) => x.length - y.length).map(x => x.map(I).join('#')); });
    };
    const typed = cut(src.trim(), /\s/).filter(Boolean), L = typed.flatMap(t => { if (/#$|^#|###|(^|#)(?:[ic]|i?b\d*|[LFDS]\d*)?\.(#|$)/i.test(t)) throw new Error(t + ':  operator invalid'); return /[(#.]/.test(t) ? term(t, false) : [t]; });
    // build .157: levels typed one by one are read together, 2.x 3.x as i(2 3).x, whose lowest level is the base (the Stata 19 run); a base of their own (1b.x) keeps them all
    const lv = /^(\d+)\.([^.#()]+)$/, by = new Map(), own = new Set(L.concat(typed).map(z => (/^i?(?:\d+b|b\w*|b\([^)]*\)|\([^)]*\))?\.([^.#()]+)$/i.exec(z) || [])[1]));
    for (const z of L) { const m = lv.exec(z); if (m && !own.has(m[2])) by.set(m[2], new Set([...(by.get(m[2]) || []), Number(m[1])])); }
    return ' ' + L.flatMap(z => { const m = lv.exec(z), s = m && by.get(m[2]); if (!s || s.size < 2) return [z]; if (s.done) return []; s.done = true; return ['i(' + [...s].join(',') + ').' + m[2]]; }).join(' ');
  }
  // the name of an omitted column: o.x, 2o.region, 1o.a#co.x, oL.x
  fvOname(t) { return String(t).split('#').map(q => /^\d/.test(q) ? q.replace(/^(\d+)[bno]*/, '$1o') : /^co?(?=(?:[LFDS]\d*)*\.)/.test(q) ? q.replace(/^co?/, 'co') : /^o(?=(?:[LFDS]\d*)*\.)/.test(q) ? q : 'o' + (/^(?:[LFDS]\d*)+\./.test(q) ? '' : '.') + q).join('#'); }
  // a level's or a continuous variable's column name: 2.region, 2L.region; c.age, cL.age
  fvName(v, code) { const ts = /^(?:[LFDS]\d*)+\./.test(v); return code === undefined ? 'c' + (ts ? '' : '.') + v : code + (ts ? '' : '.') + v; }
  // a varlist in Stata's factor-variable notation → terms [{ parts: [{ v, f, base, bn, only }] }]. A bare name is
  // continuous; i.x, ib2.x, ib(last).x, ibn.x / bn.x and 2.x (one level) are factors; the names joined by # are factors
  // unless written c.x; a##b is a b a#b (and a##b##c every product of its parts)
  ceParseTerms(toks) {
    const out = [], seen = new Set(), key = ps => ps.map(p => (p.f ? 'i.' : p.om ? 'o.' : 'c.') + p.v + (p.only ? '(' + p.only.join(' ') + ')' : '')).join('#');
    const part = (tk, inIx) => {
      let t = tk.trim(), m; const p = { f: inIx, base: null, bn: false, only: null };
      if ((m = t.match(/^o\.(.+)$/i))) { p.f = false; p.om = true; t = m[1]; }   // build .155: o.x, a predictor left out by name
      if ((m = t.match(/^c\.(.+)$/i))) { p.f = false; t = m[1]; }
      else if ((m = t.match(/^i\.(.+)$/i))) { p.f = true; t = m[1]; }
      else if ((m = t.match(/^i?bn\.(.+)$/i))) { p.f = true; p.bn = true; t = m[1]; }
      else if ((m = t.match(/^i?b\(\s*([#@]?\d+|first|last|freq)\s*\)\.(.+)$/i)) || (m = t.match(/^i?b(\d+)\.(.+)$/i))) { p.f = true; p.base = m[1].toLowerCase().replace('@', '#'); t = m[2]; }
      else if ((m = t.match(/^i\(([\d\s,]+)\)\.(.+)$/i))) { p.f = true; p.only = [...new Set(m[1].trim().split(/[\s,]+/).map(Number))].sort((a, b) => a - b); if (p.only.length > 1) p.own = true; else p.bn = true; t = m[2]; }   // build .156: i(2/3).x is the levels 2 and 3 with the lowest of them as the base (2b.x 3.x in the run); i2.x stays one column
      else if ((m = t.match(/^(\d+)\.(.+)$/))) { p.f = true; p.bn = true; p.only = [Number(m[1])]; t = m[2]; }
      else if (this.ctRef && /^(?:[LFDS]\d*)+\.[A-Za-z_]\w*$/i.test(t)) { p.f = false; p.v = this.ctRef(t); return p; }   // build .134: time-series operators
      else if (/^[a-z]+\./i.test(t)) throw new Error(t + ': the prefix ' + t.split('.')[0] + '. is not available here (use i., c., ib#., ibn. or #.)');
      if (this.ctRef && /^(?:[LFDS]\d*)+\.[A-Za-z_]\w*$/i.test(t)) { p.v = this.ctRef(t); return p; }   // build .155: c.L.x, i.L.g, 2.L.g
      const v = this.cxVarFind(t); if (!v) throw new Error('variable ' + t + ' not found');
      p.v = v; return p;
    };
    // build .154: the factors of an interaction come first, as Stata names it (c.age#i.race is race#c.age)
    const push = ps0 => { const ps = ps0.some(p => p.f) ? [...ps0.filter(p => p.f), ...ps0.filter(p => !p.f)] : ps0, k = key(ps); if (seen.has(k)) return; seen.add(k); out.push({ parts: ps }); };
    for (const tk0 of toks) {
      if (!tk0 || tk0 === '1') continue; const tk = tk0.replace(/\(\s*#\s*(\d+)\s*\)/g, '(@$1)');   // build .155: ib(#2).x has no interaction in it
      if (tk.includes('#')) {
        const full = tk.includes('##'), ps = tk.split(/##?/).map(x => part(x, true));
        if (new Set(ps.map(p => p.v)).size < ps.length && ps.some((p, i) => ps.findIndex(q => q.v === p.v) !== i && (p.f || ps.find(q => q.v === p.v).f))) throw new Error(tk + ': a factor times itself is not a model term — for a square write c.' + ps[0].v + '#c.' + ps[0].v);
        if (!full) { push(ps); continue; }
        const n = ps.length, subs = []; for (let mk = 1; mk < (1 << n); mk++) subs.push(ps.filter((_, i) => mk & (1 << i)));
        subs.forEach(push); continue;   // build .156: a##b##c in Stata's order: a b a#b c a#c b#c a#b#c
      }
      if (/[*?~]|^_all$/.test(tk) || /^[A-Za-z_]\w*-[A-Za-z_]\w*$/.test(tk)) { const L = this.cxVarlist(tk); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); L.vars.forEach(v => push([{ v, f: false, base: null, bn: false, only: null }])); continue; }
      push([part(tk, false)]);
    }
    return out;
  }
  // build .153: Stata's refusals of a factor variable: text (r(109)), a negative or a noninteger code (r(452))
  ceFvBad(v, x) { return v + ':  ' + (x < 0 ? 'factor variables may not contain negative values' : 'factor variables may not contain noninteger values') + ' (it has ' + this.stataG(x) + '; recode it or use  egen g = group(' + v + ')). Nothing was run.'; }
  ceFvText(v) { return v + ':  string variables may not be used as factor variables — make a numeric copy first:  encode ' + v + ', generate(' + v.slice(0, 30) + '_c)  then  i.' + v.slice(0, 30) + '_c. Nothing was run.'; }
  // build .154: a text variable as the outcome or typed without i.: Stata finds no observations (some models here took it as groups)
  // cmd: the command, when v is its outcome — a yes/no outcome of logit is made 0/1 (encode gives 1 and 2, and Stata's logit then
  // says that the outcome does not vary)
  ceTextMsg(v, cmd) {
    const c = this._raw && this._raw.cols[this._raw.names.indexOf(v)], L = c && c.k !== 'n' ? [...new Set(Array.from(c.a, x => x == null ? '' : String(x)))].filter(x => !/^\s*\.?\s*$/.test(x)).sort() : [], b = v.slice(0, 30);
    const fix = L.length && L.every(x => Number.isFinite(Number(x))) ? 'turn it into numbers first:  destring ' + v + ', replace'
      : cmd && L.length === 2 && /^(xt|me)?(logit|logistic|probit|cloglog)$/.test(cmd) ? 'make it 0/1 first:  generate byte ' + b + '_1 = (' + v + ' == "' + L[1] + '") if !missing(' + v + ')  then use  ' + b + '_1'
      : 'make a numeric copy first:  encode ' + v + ', generate(' + b + '_c)  then  ' + (cmd ? 'use  ' + b + '_c' : 'i.' + b + '_c for its groups');
    return 'no observations\n(' + v + ' is text and a model needs numbers — ' + fix + ')';
  }
  ceNoText(t, cmd) { if (cmd && /^(?:i|c|o|i?bn?\d*|i?b\([^)]*\)|\d+)\.|#/i.test(t)) throw new Error('depvar may not be a factor variable');   // build .155: xtreg i.region x
    if (/[.#*?~-]/.test(t)) return; const v = this.cxVarFind(t), c = v && this._raw.cols[this._raw.names.indexOf(v)]; if (c && c.k !== 'n' && !(this.ctDateNum && this.ctDateNum(v))) throw new Error(this.ceTextMsg(v, cmd)); }
  // the factor variables of a typed varlist (i.x, ib2.x, a#b), checked on the rows the command uses; all: bare names are factors too (anova)
  ceFvCheck(toks, ifs, all) {
    let mk = null; const done = new Set();
    for (const t of toks) for (const q of String(t).split(/##?/)) {
      if (!all && !/[#.]/.test(t)) { this.ceNoText(t); continue; }
      if (/^[co]\./i.test(q) || /^(?:[LFDSlfds]\d*)+\./.test(q)) continue;
      const v = this.cxVarFind(q.replace(/^[^.]*\./, '')); if (!v || done.has(v)) continue; done.add(v);
      const col = this._raw.cols[this._raw.names.indexOf(v)]; if (!col) continue; if (col.k !== 'n' && !this.ctDateNum(v)) throw new Error(this.ceFvText(v));
      if (!mk) mk = this.ceIfMask(ifs, this.ceLastSample(ifs)); const a = this.ceFac(v).a; for (let i = 0; i < a.length; i++) if (mk[i] && Number.isFinite(a[i]) && (a[i] < 0 || a[i] !== Math.round(a[i]))) throw new Error(this.ceFvBad(v, a[i]));
    }
  }
  // the columns of the terms on the estimation rows: each factor's levels (from those rows), Stata's base levels, and
  // Stata's rule for an interaction — a cell whose factors are at their base is a base cell when the term without
  // those factors is in the model too (for a##b only the non-base cells are estimated; a#b alone has every cell but
  // one). Returns { cols: [{ name, parts, term, omit ('' | 'b'), lab: [group, level] }], fac }
  ceColumns(terms, sample, w) {
    const fac = {}, keyOf = ps => ps.map(p => (p.f ? 'i.' : 'c.') + p.v).sort().join('#'), have = new Set(terms.map(t => keyOf(t.parts)));
    for (const t of terms) for (const p of t.parts) if (p.f && !fac[p.v]) {
      const F = this.ceFac(p.v), s = new Set();
      for (let i = 0; i < F.a.length; i++) if (sample[i] && this.ceOk(F.a[i])) { const x = F.a[i]; if (typeof x === 'number' && (x < 0 || x !== Math.round(x))) throw new Error(this.ceFvBad(p.v, x)); s.add(x); }
      const levels = [...s].sort((a, b) => typeof a === 'number' && typeof b === 'number' ? a - b : String(a) < String(b) ? -1 : 1);
      if (!levels.length) throw new Error(p.v + ' has no values in the estimation sample');
      fac[p.v] = { levels, base: levels[0], a: F.a, num: F.num };
    }
    // build .156: i(2/3).x: the lowest level typed that the sample holds is the base, unless the variable is also there with all its levels
    for (const t of terms) for (const p of t.parts) if (p.own && !terms.some(q => q.parts.some(r => r.f && r.v === p.v && !r.only))) { const b = p.only.find(c => fac[p.v].levels.includes(c)); if (b !== undefined && !fac[p.v].own) { fac[p.v].base = b; fac[p.v].own = true; } }
    // ib#. / ib(first|last|freq).: the base level (the first such prefix of a variable sets it)
    for (const t of terms) for (const p of t.parts) if (p.f && p.base != null && !fac[p.v].baseSet) {
      const L = fac[p.v].levels; let b;
      if (p.base === 'first') b = L[0]; else if (p.base === 'last') b = L[L.length - 1];
      else if (p.base === 'freq') { const cnt = new Map(); fac[p.v].a.forEach((x, i) => { if (sample[i] && this.ceOk(x)) cnt.set(x, (cnt.get(x) || 0) + (w ? w[i] : 1)); }); b = L.reduce((m, x) => (cnt.get(x) > cnt.get(m) ? x : m), L[0]); }
      else if (p.base[0] === '#') b = L[Number(p.base.slice(1)) - 1];
      else b = L.find(x => x === Number(p.base));
      if (b === undefined) throw new Error('level ' + p.base.replace('#', '') + ' of ' + p.v + ' not found in the estimation sample');
      fac[p.v].base = b; fac[p.v].baseSet = true;
    }
    const cols = [];
    for (const t of terms) {
      const ps = t.parts, fi = ps.map((p, k) => p.f ? k : -1).filter(k => k >= 0);
      const lists = ps.map(p => !p.f ? [null] : p.only ? p.only.filter(c => fac[p.v].levels.includes(c)) : fac[p.v].levels);
      if (lists.some(l => !l.length)) throw new Error(ps.find((p, k) => !lists[k].length).only.join(' ') + ' is not a level of ' + ps.find((p, k) => !lists[k].length).v + ' in the estimation sample');
      const combo = (k, cur) => {
        if (k === ps.length) {
          const atBase = fi.filter(j => !ps[j].bn && cur[j] === fac[ps[j].v].base);
          let base = false;
          for (let mk = 1; mk < (1 << atBase.length) && !base; mk++) { const S = atBase.filter((_, q) => mk & (1 << q)), rest = ps.filter((_, j) => !S.includes(j)); if (!rest.length || have.has(keyOf(rest))) base = true; }
          const multi = ps.length > 1;
          const name = ps.map((p, j) => p.f ? this.fvName(p.v, cur[j] + (base && atBase.includes(j) ? 'b' : '')) : multi ? this.fvName(p.v) : p.v).join('#');
          const parts = ps.map((p, j) => p.f ? { v: p.v, f: true, code: cur[j], bs: fac[p.v].base } : { v: p.v, f: false });
          cols.push({ name, parts, term: t, omit: base ? 'b' : ps.some(p => p.om) ? 'o' : '' });
          return;
        }
        for (const c of lists[k]) { cur[k] = c; combo(k + 1, cur); }
      };
      combo(0, []);
    }
    return { cols, fac };
  }
  // the value of a column for row i; over: values set by at() ({ v: value }), codes for factors
  ceColVal(col, i, over) {
    let x = 1;
    for (const p of col.parts) {
      if (p.f) { const c = over && over[p.v] !== undefined ? over[p.v] : this.ceFac(p.v).a[i]; if (!this.ceOk(c)) return NaN; if (c !== p.code) return 0; }
      else { const y = over && over[p.v] !== undefined ? over[p.v] : this.ceNumA(p.v)[i]; if (!Number.isFinite(y)) return NaN; x *= y; }
    }
    return x;
  }
  // d(column)/d(variable v) for row i (product rule over the parts that are v)
  ceColDer(col, i, v, over) {
    let tot = 0;
    col.parts.forEach((p, k) => {
      if (p.f || p.v !== v) return; let x = 1;
      for (let j = 0; j < col.parts.length && x; j++) { if (j === k) continue; const q = col.parts[j];
        if (q.f) { const c = over && over[q.v] !== undefined ? over[q.v] : this.ceFac(q.v).a[i]; x *= c === q.code ? 1 : 0; }
        else x *= over && over[q.v] !== undefined ? over[q.v] : this.ceNumA(q.v)[i]; }
      tot += x;
    });
    return tot;
  }
  // a column's label in a Stata table: [group (the variables, # between), level (the levels' labels, # between)]
  ceColLab(col) {
    if (!col.parts.length) return ['_cons', ''];
    const fac = col.parts.filter(p => p.f);
    if (!fac.length) return [col.parts.map(p => col.parts.length > 1 ? this.fvName(p.v) : p.v).join('#'), ''];
    const grp = col.parts.map(p => p.f ? p.v : this.fvName(p.v)).join('#'), lev = fac.map(p => this.ceLevLab(p.v, p.code)).join('#');
    return [grp, lev];
  }

  // ---------- e() ----------
  // the last model's results: the console's own fit (ceModel) or the Regression page's (regress, logit, logistic,
  // ologit, poisson typed in the console)
  ceE(fail) {
    const L = this._ceLast;
    if (!L) { if (fail) fail('last estimates not found — fit a model first (for example  regress price mpg weight)'); return null; }
    if (L.kind === 'ce') return this._ceE;
    if (L.kind === 'reg') {
      // build .153: e() is the model as it was fitted. The page fits it again whenever the data change (a generate is enough),
      // so a line right after found no model, and a replace changed e(); a new regress, or Run on the page, starts afresh
      if (!L.e) { const e0 = this.ceFromReg(); if (e0) { L.e = e0; L.dv = this.ceDataSig(); } }
      const e = L.e; if (!e && fail) fail('last estimates not found — the Regression page has no fitted model (run it again)'); return e; }
    // a Tests-engine model (mlogit, mixed …): its log likelihood and parameter count, enough for estat ic
    if (L.kind === 'eng' && L.cmd === 'mlogit' && L.line) { if (L.e === undefined) L.e = this.czMlogitLazy(L.line); if (L.e) return L.e; }   // build .154: test, lincom, predict, margins and ereturn list after mlogit
    if (L.kind === 'eng' && L.ic) { const r = this._asResult && this._asResult.result, T = t => (r && r.tables || []).find(q => q.title === t), MS = T('Model summary'), SH = T('Stata header');
      const get = (tb, k) => { const row = tb && tb.rows.find(q => q[0] === k); return row ? Number(row[1]) : NaN; }, ll = get(MS, 'Log likelihood'), aic = get(MS, 'AIC'), lr = get(SH, 'LR chi2');
      if (Number.isFinite(ll) && Number.isFinite(aic)) return { cmd: L.cmd, minimal: true, N: Number(r.analysisN), ll, ll0: Number.isFinite(lr) ? ll - lr / 2 : NaN, rank: Math.round((aic + 2 * ll) / 2) }; }
    if (L.kind === 'eng' && L.cmd === 'anova' && L.line) { if (L.e === undefined) L.e = this.czAnovaLazy(L.line); if (L.e) return L.e; }   // build .153: pwcompare, margins, lincom and predict after anova
    if (L.kind === 'sem' && L.fit && Number.isFinite(L.fit.ll) && L.fit.stx) return { cmd: 'sem', minimal: true, N: L.fit.N, ll: L.fit.ll, ll0: NaN, rank: L.fit.stx.npar };
    if (fail) fail('this command is not available after ' + (L.cmd || 'that model') + ' here — it works after regress, logit, logistic, probit, ologit, oprobit, poisson, nbreg, glm and the panel models' + (L.cmd === 'xtreg' ? '\n(this one was fitted on a page of the Tests menu: type the same xtreg command here, and predict, test, margins, estimates and hausman follow it)' : '') + (L.ic ? ' (after ' + L.cmd + ', estat ic is)' : '') + (/^(pca|factor)$/.test(L.cmd) ? '\n(predict f1  makes the scores)' : ''));
    return null;
  }
  // build .155: the model whose rows e(sample) means in the line being run: the one in use when the line was typed, for a new
  // model takes its place while the line runs (regress y x if e(sample))
  ceSampleE() { if (this._ceSampE) return this._ceSampE; let e = null; try { e = this.ceE(() => {}); } catch (er) { e = null; } return e && e.sample ? e : null; }
  // e(sample) in R: the rows in the model frame; plm renames its rows, so after xtreg they are the complete rows of its variables
  ceSampR() {
    const lm = '(seq_len(nrow(df)) %in% as.integer(rownames(model.frame(m))))', e = this.ceSampleE(); if (!e || !e.xt) return lm; const raw = this._raw, vs = [...new Set([e.depvar, ...e.cols.flatMap(c => (c.parts || []).map(p => p.v))])].filter(v => v.charCodeAt(0) !== 2), T = vs.map(v => { if (raw.names.includes(v)) return this.cdRq(v); const q = this.ctSplit(v); try { return q ? this.ctRx(this.ctOps(q.op), q.v) : ''; } catch (er) { return ''; } });
    return T.includes('') ? lm : '(complete.cases(' + T.join(', ') + ')' + (e.rsub ? ' & ' + e.rsub : '') + ')';
  }
  // the rows of the if and in of a command as an R condition ('' for all of them); null when it cannot be written
  ceRowsR(sp) {
    const L = []; if (/\S/.test(sp.ifs || '')) { let c = null; try { c = this.stataConds(sp.ifs); } catch (er) { c = null; } if (!c || c.err) return null; const r = c.conds.map(q => this.condExpr(q, 'r')); if (r.some(x => !x)) return null; L.push(...r); }
    if (sp.inm) { const m = sp.inm.text.match(/^\s+in\s+(\d+)(?:\s*\/\s*(\d+))?\s*$/); if (!m) return null; L.push('seq_len(nrow(df)) %in% ' + m[1] + ':' + (m[2] || m[1])); } L.push(...(sp.ruleR || [])); return L.join(' & ');
  }
  // the data as they stand: a bare regress or logit after a drop, replace or restore shows the stored results, as Stata does (build .154)
  ceDataSig() { return (this.state.dver || 0) + '|' + (this.filterSig ? this.filterSig() : '') + '|' + (this._raw ? this._raw.n : 0); }
  // the header of a model the Regression page fitted, for showing it from e() (after estimates restore, or on changed data)
  ceHeadFill(e) {
    const rob = /^(robust|cluster|hc[23])$/.test(e.vce), R = (x, w) => String(x).padStart(w), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', sl = e.cols.filter(c => !c.omit && c.parts && c.parts.length).length; e.notes = e.notes || []; if (!e.level) e.level = Math.round((1 - (Number(this.state.alphaSel) || 0.05)) * 10000) / 100;
    if (e.vcetype === undefined) e.vcetype = e.svy ? 'Linearized' : rob ? 'Robust' + (/^hc/.test(e.vce) ? ' ' + e.vce.toUpperCase() : '') : '';
    const wa = e.svy || rob ? this.ceWaldAll(e) : null, H = (l, k, v) => l.padEnd(48) + k.padEnd(18) + '=' + R(v, 11), cl = e.vce === 'cluster' && e.G ? e.clv.map((v, j) => ('(Std. err. adjusted for ' + this.fmtN(e.G[j]) + ' clusters in ' + v + ')').padStart(78)) : []; e.title = e.title || { regress: 'Linear regression', logit: 'Logistic regression', logistic: 'Logistic regression', poisson: 'Poisson regression', ologit: 'Ordered logistic regression' }[e.cmd] || e.cmd;
    if (e.svy) { const d = e.svyD.df, q = wa.q, d2 = d - q + 1, F = wa.W / q * d2 / d; e.head = this.ceSvyHead(e.svyD, e.title, false, [['F(' + q + ', ' + d2 + ')', F.toFixed(2)], ['Prob > F', f4(this._E.pF(F, q, d2))], ...(e.cmd === 'regress' ? [['R-squared', f4(e.mss / (e.mss + e.rss))]] : [])], 78); }
    else if (e.cmd === 'regress' && !rob) e.head = this.ceAovHead(e.mss, e.rss, sl, e.df_r, e.N);
    else if (e.cmd === 'regress') { const F = wa.q ? wa.W / wa.q : NaN; e.head = [H('Linear regression', 'Number of obs', this.fmtN(e.N)), H('', 'F(' + wa.q + ', ' + e.df_r + ')', Number.isFinite(F) ? F.toFixed(2) : '.'), H('', 'Prob > F', f4(this._E.pF(F, wa.q, e.df_r))), H('', 'R-squared', f4(e.mss / (e.mss + e.rss))), H('', 'Root MSE', this.ceRmse(e.rmse)), '', ...cl]; }
    else { if (e.chi2 === undefined) { e.chi2df = sl; e.chi2 = rob ? wa.W : 2 * (e.ll - e.ll0); } e.head = this.ceMLHead(e, e.title); }
  }
  // the Regression page's fitted model as e(): its terms (in the page's column order), e(b), e(V), the sample
  ceFromReg() {
    const C = this._rgCtx, S = this.state, rO = S.regOrder || [], spec = this.regSpec() + '|' + rO.join(' ') + '|' + (S.regHC || '') + '|' + (S.dver || 0) + '|' + (this._ceLast && this._ceLast.cmd === 'logistic' ? 'or' : '');
    // build .153: while the page fits the same model again (a new variable from predict makes it), the results kept here stand
    if (this._ceRegE && this._ceRegE.spec === spec && this._regRan === this.regSpec() && !(C && C.M && !C.M.error && (C.M.V || C.M.cov))) return this._ceRegE.e;
    if (!C || !C.M || C.M.error || !(C.M.V || C.mdl === 'ologit' && C.M.cov) || this._regRan !== this.regSpec()) return null;   // build .153: ologit keeps its covariance matrix as cov; test, lincom, predict and margins found no model
    const key = this.regSpec() + '|' + rO.join(' ') + '|' + (S.regHC || '') + '|' + (S.dver || 0) + '|' + this.filterSig() + '|' + (C.M.n || 0) + '|' + (this._ceLast && this._ceLast.cmd === 'logistic' ? 'or' : '');   // build .153: logistic after the same logit is another e() (lincom gives odds ratios); build .128: HC2 / HC3 are part of the key (regSpec has no HC type, so e(V) after vce(hc3) kept the vce(robust) one)
    if (this._ceRegE && this._ceRegE.key === key) return this._ceRegE.e;
    const M = C.M, mdl = C.mdl, bp = C.bp, raw = this._raw, N0 = raw.n;
    const part = (pr, L) => pr.kind === 'num' ? { v: pr.name, f: false } : { v: pr.name, f: true, code: this.ceCodeOf(pr.name, L) };
    const enc = pr => pr.kind === 'num' ? [{ lab: '', parts: [part(pr)] }] : pr.levels.slice(1).map(L => ({ lab: ' = ' + L, parts: [part(pr, L)] }));
    const list = [];
    for (const pr of bp) { const k = 'x:' + pr.name; if (pr.kind === 'cat') list.push({ k, label: '', parts: [part(pr, pr.levels[0])], omit: 'b' }); enc(pr).forEach(q => list.push({ k, label: pr.name + q.lab, parts: q.parts, omit: '' })); }
    for (const [ai, bi] of C.ixIdx) { const A = bp[ai], B = bp[bi]; for (const ea of enc(A)) for (const eb of enc(B)) list.push({ k: 'ix:' + [A.name, B.name].sort().join('#'), label: A.name + ea.lab + ' × ' + B.name + eb.lab, parts: ea.parts.concat(eb.parts).sort((p, q) => q.f - p.f), omit: '' }); }   // build .154: the factors first, 1.g#c.x, as Stata names them
    // build .159: the coefficients in the order typed, as the table has them (y c.x##c.z i.g: the interaction before the factor)
    if (list.length && list.every(q => rO.includes(q.k))) list.sort((p, q) => rO.indexOf(p.k) - rO.indexOf(q.k));
    const ord = mdl === 'ologit';
    if (!ord) list.push({ label: '(constant)', parts: [], omit: '' });
    const coefAt = new Map(M.coefs.map((c, j) => [c.term, j])), off = ord ? (M.J || 1) - 1 : 0;
    const cols = list.map(q => { const name = !q.parts.length ? '_cons' : q.parts.map(p => p.f ? this.fvName(p.v, p.code + (q.omit === 'b' ? 'b' : '')) : (q.parts.length > 1 ? this.fvName(p.v) : p.v)).join('#');
      const j = q.omit ? -1 : coefAt.has(q.label) ? coefAt.get(q.label) : -1; return { name, parts: q.parts, omit: q.omit || (j < 0 ? 'o' : ''), ...(j < 0 && (M.omitted || []).some(o => o.why === 'empty' && o.term === q.label) ? { empty: true } : {}), j: j < 0 ? -1 : off + j }; });   // build .156: an empty cell, for estimates table
    if (ord) (M.cuts || []).forEach((c, k) => cols.push({ name: '/cut' + (k + 1), parts: null, cut: k, omit: '', j: k }));
    const P = cols.length, b = new Float64Array(P), Vsrc = ord ? M.cov : M.V, V = Array.from({ length: P }, () => new Float64Array(P));
    const val = j => ord ? (j < off ? M.cuts[j].b : M.coefs[j - off].b) : M.coefs[j].b;
    cols.forEach((c, r) => { if (c.j < 0) return; b[r] = val(c.j); cols.forEach((d, q) => { if (d.j >= 0) V[r][q] = Vsrc[c.j][d.j]; }); });
    // the estimation sample: rows with the outcome, every predictor, the weight and the cluster, as the page fits them
    const sample = new Uint8Array(N0), w = C.w, cl = this._vceObj && this._vceObj.cl;
    for (let i = 0; i < N0; i++) {
      if (!Number.isFinite(C.yM[i]) || (w && !(w[i] > 0)) || (cl && (cl[i] == null || cl[i] !== cl[i]))) continue;
      let ok = true; for (const pr of bp) { const x = pr.a[i]; if (pr.kind === 'num' ? !Number.isFinite(x) : (x == null || !pr.levels.includes(x))) { ok = false; break; } }
      if (ok) sample[i] = 1;
    }
    const fam = { ols: 'gaussian', logistic: 'binomial', poisson: 'poisson', ologit: 'ordinal' }[mdl], link = { ols: 'identity', logistic: 'logit', poisson: 'log', ologit: 'logit' }[mdl];
    const vt = S.regVce || 'classical', svy = vt === 'svy';
    const e = { cmd: { ols: 'regress', logistic: (this._ceLast && this._ceLast.cmd === 'logistic') ? 'logistic' : 'logit', poisson: 'poisson', ologit: 'ologit' }[mdl], depvar: S.depVar, cols, b, V, N: M.n, sample, w: w || null, wtype: S.weightVar ? (mdl === 'ols' ? 'aweight' : 'pweight') : '', wvar: S.weightVar || '',
      df_r: mdl === 'ols' ? (M.dfT > 0 ? M.dfT : M.df2) : (svy && M.dfT > 0 ? M.dfT : 0), family: fam, link, vce: vt === 'classical' ? (mdl === 'ols' ? 'ols' : 'oim') : vt === 'svy' ? 'linearized' : vt, svy, offset: null, src: 'reg' }; if (vt === 'robust' && /^hc[23]$/i.test(S.regHC || '')) e.vcetype = 'Robust ' + S.regHC.toUpperCase();
    if (vt === 'cluster' && S.regCl) { e.clv = [S.regCl]; e.G = [M.vce && M.vce.G]; }   // build .126: boottest finds the clusters
    if (mdl === 'ologit') { e.J = M.J; e.ylev = (M.levels || []).slice(); e.cutAt = cols.findIndex(c => c.cut === 0); }
    if (mdl === 'logistic') { const one = this.regBin(S.depVar).one, oneN = Number(one); e.yOne = Number.isFinite(oneN) ? oneN : one; e.y = Float64Array.from(C.yM); }
    else e.y = Float64Array.from(C.yM);
    if (mdl === 'ols') { // Stata's e(ll) for regress: the normal log likelihood at the ML variance (aweights normalized to sum to N)
      let sw = 0, nS = 0; for (let i = 0; i < N0; i++) if (sample[i]) { sw += w ? w[i] : 1; nS++; }
      let rss = 0, tss = 0, ybar = 0; for (let i = 0; i < N0; i++) if (sample[i]) ybar += (w ? w[i] : 1) * e.y[i]; ybar /= sw;
      for (let i = 0; i < N0; i++) if (sample[i]) { const wi = (w ? w[i] : 1) * nS / sw, r = e.y[i] - this.ceXb(e, i); rss += wi * r * r; tss += wi * (e.y[i] - ybar) * (e.y[i] - ybar); }
      e.ll = -0.5 * nS * (Math.log(2 * Math.PI) + Math.log(rss / nS) + 1); e.ll0 = -0.5 * nS * (Math.log(2 * Math.PI) + Math.log(tss / nS) + 1); e.rmse = M.rmse * Math.sqrt(M.wn || 1); e.rss = rss; e.mss = tss - rss;
    } else { e.ll = M.ll; e.ll0 = M.llNull; }
    if (svy) { e.ll = NaN; e.ll0 = NaN; let pop = 0; for (let i = 0; i < N0; i++) if (sample[i]) pop += w ? w[i] : 1; const wa = S.weightVar && w ? this.ceNumA(S.weightVar) : null; if (wa) { pop = 0; for (let i = 0; i < N0; i++) if (sample[i]) pop += wa[i]; } e.svyD = { L: M.vce && M.vce.H || 1, nP: M.vce && M.vce.G || 0, N: M.n, pop, df: M.vce ? M.vce.df : e.df_r }; }
    // build .154: estat gof after poisson (the page's model had no deviance: it was refused right after the command it is for)
    if (mdl === 'poisson' && !svy) { let D = 0, X2 = 0; for (let i = 0; i < N0; i++) if (sample[i]) { const mu = Math.exp(this.ceXb(e, i)), wi = w ? w[i] : 1; D += wi * this.ceDevI({ family: 'poisson' }, e.y[i], mu, 1); X2 += wi * (e.y[i] - mu) * (e.y[i] - mu) / mu; } e.dev = { D, X2 }; }
    e.rank = cols.filter(c => !c.omit).length;
    this._ceRegE = { key, spec, e }; return e;
  }
  // the linear prediction x'b of row i (offset included unless noOff), with at() values
  ceXb(e, i, over, noOff) {
    let s = 0; for (let r = 0; r < e.cols.length; r++) { const c = e.cols[r]; if (c.omit || !c.parts || !e.b[r]) continue; const x = this.ceColVal(c, i, over); if (x !== 0) s += x * e.b[r]; }
    if (e.offset && !noOff) s += e.offset[i];
    return s;
  }
  // the design row of observation i (0 for base / omitted columns and cutpoints)
  ceRow(e, i, over) { return e.cols.map(c => c.omit || !c.parts ? 0 : this.ceColVal(c, i, over)); }

  // ---------- output ----------
  ceDone(s, text, r, res) { this.pushLog({ t: 'stata', stata: s, r: r || '# (no single R equivalent)', tbl: text || '', res: res || '' }); this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s }); return true; }
  ceFail(msg) { this.setState({ mfCmdErr: msg, mfCmdOk: '' }); return true; }
  ceNumFmt(v) { return this.stataG(v); }

  // ---------- test / testparm ----------
  // a coefficient's name in canonical form (base markers and c. dropped, parts in order of name), for matching what is typed
  ceCanon(name) {
    return String(name).split(/[#@]/).map(q => { q = q.trim().replace(/^i(?=\d)/i, '').replace(/^(c?)o(?=(?:[LFDS]\d*)*\.)/i, '$1').replace(/^\./, '').replace(/^(\d+[bno]*|c)(?=(?:[LFDS]\d*)+\.[A-Za-z_])/i, '$1.'); const m = q.match(/^(\d+)[bno]*\.(.+)$/); if (m) { const v = this.cxVarFind(m[2]) || m[2]; return m[1] + '.' + v; } const t = q.replace(/^c\./i, ''); return this.cxVarFind(t) || t; }).sort().join('#');
  }
  ceCoefIdx(e, ref) {
    let t = String(ref).trim().replace(/^_b\[\s*(.*?)\s*\]$/, '$1'), eq = '', m;
    if ((m = t.match(/^\[([^\]]*)\]\s*(.+)$/))) { eq = m[1].trim(); t = m[2]; }
    if ((m = t.match(/^([^:#]+):(.+)$/))) { eq = m[1].trim(); t = m[2]; }
    if (e.family === 'mlogit') { const j = eq ? this.czMlEq(e, eq) : 0; if (j < 0) return -1; const w = this.ceCanon(t), q = e.cols.slice(0, e.K).findIndex(c => c.parts.length ? this.ceCanon(c.name) === w : /^_cons$/i.test(t)); return q < 0 ? -1 : j * e.K + q; }   // build .154: a name without [eq] is the first equation's
    if (e.lm) return this.lmIdx(e, eq, t);   // build .162: [inflate]x, [/]lnalpha
    if (/^_cons$/i.test(t) && !eq) return e.cols.findIndex(c => c.parts && !c.parts.length);
    if (/^_cons$/i.test(t) && /^\/?cut\d+$/i.test(eq)) return e.cols.findIndex(c => c.name === '/' + eq.replace(/^\//, ''));
    if (/^\/?cut\d+$/i.test(t)) return e.cols.findIndex(c => c.name === '/' + t.replace(/^\//, ''));
    if (eq === '/' || /^\/[a-z]\w*$/i.test(t)) { const q = e.cols.findIndex(c => c.name === '/' + t.replace(/^\//, '')); if (q >= 0) return q; }   // build .155: [/]lnsig2u
    if (/^\/(lnalpha|alpha)$/i.test(t) || /^lnalpha$/i.test(eq)) return e.cols.findIndex(c => c.name === '/lnalpha');
    if (eq === '/' || /^\//.test(t)) { const j = e.cols.findIndex(c => !c.parts && c.name === '/' + t.replace(/^\//, '')); if (j >= 0) return j; }   // build .155: _b[/sigma_u] after xtreg, mle
    if (this.ctCanon) t = this.ctCanon(t); const want = this.ceCanon(t);   // build .154: test L1.x is test L.x
    if (e.eqs) { const q = eq ? e.eqs.find(z => z.toLowerCase() === eq.toLowerCase()) : e.eqs[0]; return e.cols.findIndex(c => c.eqn === q && (c.parts.length ? this.ceCanon(c.name) === want : /^_cons$/i.test(t))); }   // build .155: xtreg, cre: [xit_vars]x, [xt_means]x
    return e.cols.findIndex(c => c.parts && c.parts.length && this.ceCanon(c.name) === want);
  }
  // a linear expression of coefficients → { g (per coefficient), k (constant) }: numbers, coefficient names (weight,
  // 2.region, _b[x], [eq]x), + - * / and parentheses, as Stata's test simplifies them; a product or ratio of two
  // coefficients is not linear ("not possible with test")
  ceLinExpr(e, ex) {
    const P = e.cols.length, src = String(ex).replace(/\s+/g, ''); let i = 0; if (!src) throw new Error('nothing to test');
    const lin = (k, g) => ({ g: g || new Float64Array(P), k: k || 0 }), isC = a => !a.g.some(Boolean);
    const peek = () => src[i];
    const ref = () => { // a coefficient name or a number
      let m = src.slice(i).match(/^(_b\[[^\]]*\]|_coef\[[^\]]*\]|\[[^\]]*\][\p{L}\p{M}0-9_.#~]+|\[[^\]]*\]|\d+[bno]*(?:[LFDSlfds]\d*)*\.[\p{L}_][\p{L}\p{M}\p{N}_.#~@]*|(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|[\p{L}_][\p{L}\p{M}\p{N}_.#~@]*)/u);
      if (!m) throw new Error('could not read the expression at "' + src.slice(i) + '"');
      i += m[0].length; const t = m[0].replace(/^_coef\[/, '_b[');
      if (/^(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return lin(Number(t));
      const j = this.ceCoefIdx(e, t); if (j < 0) { const v = this.cxVarFind(t), fac = v && e.cols.some(c => c.parts && c.parts.some(p => p.f && p.v === v)); throw new Error(t + ' not found' + (fac ? ' — ' + v + ' is a factor variable: name a level (for example  test ' + ((e.cols.find(c => c.parts && c.parts.length === 1 && c.parts[0].f && c.parts[0].v === v && !c.omit) || { name: '2.' + v }).name) + ') or type  testparm i.' + v : '')); }
      const g = new Float64Array(P); g[j] = 1; return lin(0, g);
    };
    const factor = () => { const c = peek(); if (c === '-') { i++; const f = factor(); return lin(-f.k, f.g.map(v => -v)); } if (c === '+') { i++; return factor(); } if (c === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error('unbalanced parentheses'); i++; return v; } return ref(); };
    const term = () => { let a = factor(); while (peek() === '*' || peek() === '/') { const op = src[i++], b = factor();
        if (op === '*') { if (isC(a)) a = lin(a.k * b.k, b.g.map(v => v * a.k)); else if (isC(b)) a = lin(a.k * b.k, a.g.map(v => v * b.k)); else throw new Error('not possible with test — a product of coefficients is not linear (see testnl)'); }
        else { if (!isC(b)) throw new Error('not possible with test — dividing by a coefficient is not linear (see testnl)'); a = lin(a.k / b.k, a.g.map(v => v / b.k)); } }
      return a; };
    const expr = () => { let a = term(); while (peek() === '+' || peek() === '-') { const op = src[i++], b = term(), sg = op === '-' ? -1 : 1; a = lin(a.k + sg * b.k, a.g.map((v, j) => v + sg * b.g[j])); } return a; };
    const out = expr(); if (i < src.length) throw new Error('could not read the expression at "' + src.slice(i) + '"');
    return out;
  }
  // the equation that a model's coefficients belong to in e(b): the outcome after logit, poisson and the like, '' after regress and xtreg
  ceEqOf(e) { return e.cmd === 'truncreg' && e.lm ? 'eq1' : e.depvar && !e.noeq && !e.xe && !/^(regress|areg|anova|qreg|margins|mean|total|newey|prais|pwmean|ivregress)$/.test(e.cmd) ? e.depvar : ''; }
  ceShowName(e, j) { let c = e.cols[j]; if (c.omit === 'o' && c.parts && c.parts.length) c = { ...c, name: this.fvOname(c.name) }; if (c.show) return '[' + c.eq + ']' + c.show; return /^\//.test(c.name) ? '[/]' + c.name.slice(1) : c.eq ? '[' + c.eq + ']' + c.name : c.name; }   // build .153: a free parameter is [/]lnalpha, [/]cut1 ([ME] mixed postestimation, [SEM] estat …)
  // build .152: st = as Stata prints it, where a model with a named equation (logit, poisson …) shows [depvar]x
  ceShowCon(e, g, r, st) {
    const fo = n => { if (/@/.test(n)) return n; const q = n.split('#'), c = z => /^co?\./.test(z); return [...q.filter(z => !c(z)), ...q.filter(c)].join('#'); };   // Stata names the factors of an interaction first: 1.lwd#c.age
    // build .154: ibn.g marks its first level: 1bn.g (Stata's name of that column), the others are 2.g, 3.g
    const bn = j => { const c = e.cols[j], fl = v => { const q = e.cols.find(z => z.parts && z.parts.some(p => p.f && p.v === v)); return q.parts.find(p => p.f && p.v === v).code; }; return c.term && c.parts && c.term.parts.some(p => p.bn) ? c.parts.map((p, k) => { const q = c.term.parts[k]; return p.f ? this.fvName(p.v, p.code + (q && q.bn && p.code === fl(p.v) ? 'bn' : '')) : c.parts.length > 1 ? this.fvName(p.v) : p.v; }).join('#') : this.ceShowName(e, j); };
    const eq = st && this.ceEqOf(e) ? '[' + this.ceEqOf(e) + ']' : '';
    const parts = [], num = v => { const t = String(+(+v).toPrecision(8)); return st ? t.replace(/^(-?)0\./, '$1.') : t; };   // build .153: Stata writes .5*x and = .2
    g.forEach((c, j) => { if (!c) return; const a = Math.abs(c), nm = (e.cols[j].eqn ? '[' + e.cols[j].eqn + ']' : eq && !e.cols[j].eq && e.cols[j].parts ? eq : '') + (st ? fo(bn(j)) : this.ceShowName(e, j)), t = (a === 1 ? '' : num(a) + '*') + nm; parts.push(parts.length ? (c < 0 ? '- ' : '+ ') + t : (c < 0 ? '- ' : '') + t); });
    return (parts.join(' ') || '0') + ' = ' + num(r);
  }
  // the coefficients of a varlist in factor-variable notation (testparm): every estimated column of each term
  ceParmCols(e, toks) {
    toks = toks.map(t => t.replace(/^i\(([^)]*)\)\./i, (m0, nl) => 'i(' + this.ceNumlist(nl.replace(/,/g, ' ')).join(' ') + ').'));
    const inModel = v => e.cols.some(c => c.parts && c.parts.some(p => p.v === v));
    toks = toks.flatMap(t => { if (/[*?~]/.test(t) || /^[A-Za-z_]\w*-[A-Za-z_]\w*$/.test(t)) { const L = this.cxVarlist(t); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); return L.vars.filter(inModel); } return [t]; });
    const none = t => new Error('no such variables;\nthe specified varlist does not identify any testable coefficients' + (t ? '\n(' + t + ')' : '')); if (!toks.length) throw none('none of them is in the model');
    const in1 = e.lm ? new Set(e.lm.eqs[0].js) : null, terms = this.ceParseTerms(toks), keyOf = ps => ps.map(p => (p.f ? 'i.' : 'c.') + p.v).sort().join('#'), out = []; let miss = '';
    for (const t of terms) {
      const k = keyOf(t.parts);
      const hit = e.cols.map((c, j) => ({ c, j })).filter(o => (!in1 || in1.has(o.j)) && o.c.parts && o.c.parts.length && !o.c.omit && keyOf(o.c.parts) === k && (!t.parts.some(p => p.only) || t.parts.every((p, q) => !p.only || p.only.includes(o.c.parts[q].code))));
      if (!hit.length) { const nm = t.parts.map(p => (p.f ? 'i.' : '') + p.v).join('#'); miss = miss || nm + (e.cols.some(c => c.parts && c.parts.length && c.omit === 'o' && keyOf(c.parts) === k) ? ' was omitted from the model' : ' is not in the model'); continue; }   // build .155: as in Stata, what cannot be tested is passed over
      hit.forEach(o => { if (!out.includes(o.j)) out.push(o.j); });
    }
    if (!out.length) throw none(miss);
    return out;
  }
  ceTest(s, parm) {
    const e = this.ceE(m => this.ceFail(m)); if (!e) return true; if (e.minimal) return this.ceFail((parm ? 'testparm' : 'test') + ' after ' + e.cmd + ' is not available here (estat ic is). Nothing was run.');
    if (e.cmd === 'anova' && !parm && this.czAnovaTest) { let r; try { r = this.czAnovaTest(s, e); } catch (er) { return this.ceFail(String(er.message || er)); } if (r !== false) return r; }   // build .154: whole terms
    let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const O = this.cxOpts(opt), bad = Object.keys(O).find(k => !(parm ? ['equal', 'equa', 'equ'] : ['accumulate', 'accum', 'accumu', 'accumul', 'accumula', 'accumulat', 'acc', 'notest', 'notes', 'note']).includes(k));
    const acc = Object.keys(O).some(k => /^acc/.test(k)), notest = Object.keys(O).some(k => /^note/.test(k));
    if (bad) return this.ceFail((parm ? 'testparm' : 'test') + ', ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.');
    body = body.trim(); if (this.ctExpand && !/=/.test(body) && /(^|\s)[LFDS\d]*[LFDS](\d*\.)?\(/i.test(body)) body = this.ctExpand(body).trim();   // build .154: testparm L(0/2).x
    if (parm) { try { body = this.fvExpand(body).trim(); } catch (er) { return this.ceFail(String(er.message || er)); } }   // build .155: testparm i.(a b)
    if (!body && !parm) { const T0 = this._ceTest; if (!T0 || T0.e !== e) return this.ceFail('no test to replay — type the hypothesis, e.g.  test weight foreign'); return this.ceTestShow(s, e, T0.cons, false, false, false); }
    if (!body) return this.ceFail(parm ? 'testparm needs a varlist, e.g.  testparm i.region' : 'test needs coefficients, e.g.  test weight foreign   or  test mpg = weight');
    const P = e.cols.length, cons = acc && this._ceTest && this._ceTest.e === e ? this._ceTest.cons.slice() : [];
    try {
      const mlC = e.family === 'mlogit' && !parm ? this.czMlTest(e, body) : null; if (mlC) cons.push(...mlC); else
      if (parm) {
        const js = this.ceParmCols(e, body.split(/\s+/).filter(Boolean));
        if (O.equal || O.equa || O.equ) { if (js.length < 2) throw new Error('testparm, equal needs at least two coefficients'); for (let q = 1; q < js.length; q++) { const g = new Float64Array(P); g[js[0]] = -1; g[js[q]] = 1; cons.push({ g, r: 0 }); } }
        else js.forEach(j => { const g = new Float64Array(P); g[j] = 1; cons.push({ g, r: 0 }); });
      } else if (/[=()]/.test(body) && !/^\s*\[[^\]]*\]\s*$/.test(body)) {
        const groups = /^\s*\(/.test(body) ? [...body.matchAll(/\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)].map(m => m[1]) : [body];
        // e1 = e2 = e3: Stata's constraints e1 = e2, e1 = e3
        for (const gx of groups) { const sides = gx.split('=').map(x => x.trim()), L = this.ceLinExpr(e, sides[0]);
          const rights = sides.length > 1 ? sides.slice(1) : ['0'];
          for (const rs of rights) { const R = this.ceLinExpr(e, rs), g = L.g.map((v, j) => v - R.g[j]); if (!g.some(Boolean)) throw new Error('the constraint ' + gx.trim() + ' names no coefficients'); cons.push({ g, r: R.k - L.k }); } }
      } else {
        if (e.lm && e.lm.eqs.length > 1) cons.push(...this.lmTestList(e, body)); else   // build .162: a name without [eq] is tested in every equation that has it
        for (const tk of body.split(/\s+/).filter(Boolean)) { const j = this.ceCoefIdx(e, tk); if (j < 0) { this.ceLinExpr(e, tk); throw new Error(tk + ' not found'); } const g = new Float64Array(P); g[j] = 1; cons.push({ g, r: 0 }); }
      }
    } catch (er) { return this.ceFail(String(er.message || er)); }
    this._ceTest = { e, cons };
    return this.ceTestShow(s, e, cons, parm, notest, true);
  }
  ceTestShow(s, e, cons, parm, notest) {
    const P = e.cols.length;
    // the Wald test of R b = r; constraints that are combinations of earlier ones (or of omitted terms) are dropped
    const R = cons.map(c => c.g.map((v, j) => e.cols[j].omit ? 0 : v)), d = cons.map((c, q) => R[q].reduce((t, v, j) => t + v * e.b[j], 0) - c.r);
    const Q = R.map(a => R.map(b2 => { let t = 0; for (let r = 0; r < P; r++) { if (!a[r]) continue; for (let c2 = 0; c2 < P; c2++) if (b2[c2]) t += a[r] * e.V[r][c2] * b2[c2]; } return t; }));
    const iv = this.ceInvP(Q, 1e-10), q = iv.rank; let W = 0; for (let a = 0; a < d.length; a++) for (let b2 = 0; b2 < d.length; b2++) W += d[a] * iv.inv[a][b2] * d[b2];
    // build .153: r(), as [R] test lists it
    const setR = (k, st, p) => { const dr = cons.map((c, j) => iv.on[j] ? 0 : j + 1).filter(Boolean); this._cpR = Object.assign({ drop: dr.length ? 1 : 0 }, Object.fromEntries(dr.map((j, t) => ['dropped_' + (t + 1), j])), k === 'F' ? { df_r: st[2], F: st[0], df: st[1], p } : { chi2: st[0], df: st[1], p }); };
    const lines = [...(e.svy ? ['Adjusted Wald test', ''] : []), ...cons.map((c, k) => ' (' + String(k + 1).padStart(2) + ')  ' + this.ceShowCon(e, c.g, c.r, true))], drop = cons.map((c, k) => iv.on[k] ? '' : '       Constraint ' + (k + 1) + ' dropped').filter(Boolean);
    const R2 = (v, w) => String(v).padStart(w), out = ['', ...lines, ...drop, ''];   // build .155: no blank line before "Constraint 4 dropped", as in Stata's log
    if (notest) { out.pop(); return this.ceDone(s, out.join('\n'), '# test, notest: the constraints are kept for the next test, accumulate', 'test · ' + cons.length + (cons.length === 1 ? ' constraint' : ' constraints') + ' (not tested yet)'); }
    if (!q) out.push(...(e.df_r > 0 ? ['       F(  0,' + R2(Number.isInteger(e.df_r) ? e.df_r : e.df_r.toFixed(1), 6) + ') =       .', '            Prob > F =         .'] : ['           chi2(  0) =       .', '         Prob > chi2 =         .']));   // build .155: every constraint dropped (test of an omitted coefficient)
    else if (e.df_r > 0) {
      let F = W / q, d1 = q, d2 = e.df_r; if (e.svy) { F = (e.df_r - q + 1) / (e.df_r * q) * W; d2 = e.df_r - q + 1; }
      setR('F', [F, d1, d2], this._E.pF(F, d1, d2));
      out.push('       F(' + R2(d1, 3) + ',' + R2(this.fmtN ? (Number.isInteger(d2) ? d2 : d2.toFixed(1)) : d2, 6) + ') =' + R2(F.toFixed(2), 8), '            Prob > F =' + R2(this._E.pF(F, d1, d2).toFixed(4), 10));
    } else { setR('chi2', [W, q], this._E.pChi2(W, q)); out.push('           chi2(' + R2(q, 3) + ') =' + R2(W.toFixed(2), 8), '         Prob > chi2 =' + R2(this._E.pChi2(W, q).toFixed(4), 10)); }
    const rr = this.crTest(e, cons, iv.on) || '# in R: car::linearHypothesis(m, c(' + cons.map(c => JSON.stringify(this.ceShowCon(e, c.g, c.r))).join(', ') + ')' + (e.df_r > 0 ? '' : ', test = "Chisq"') + ')';
    return this.ceDone(s, out.join('\n'), rr, (parm ? 'testparm' : 'test') + ' · ' + q + (q === 1 ? ' constraint' : ' constraints'));
  }

  // ---------- estat ic / gof ----------
  ceEstat(s) {
    const sub = (s.match(/^estat\s+(\w+)/i) || [])[1].toLowerCase();
    if (!/^(ic|gof)$/.test(sub)) return false;
    const e = this.ceE(m => this.ceFail(m)); if (!e) return true;
    const R = (v, w) => String(v).padStart(w), G = v => this.stataG(v);
    if (sub === 'ic') {
      if (!Number.isFinite(e.ll)) return this.ceFail('likelihood information not found in last estimation results\n(estat ic needs a log likelihood; ' + (e.svy ? 'svy estimation has none' : 'this model has none') + ')');
      const O = this.cxOpts((s.split(',')[1]) || ''), N = O.n !== undefined ? Number(O.n) : e.N, k = this.ceIcDf(e), aic = -2 * e.ll + 2 * k, bic = -2 * e.ll + Math.log(N) * k;
      const line = '-'.repeat(77), out = ['', "Akaike's information criterion and Bayesian information criterion", '', line, '       Model |          N   ll(null)  ll(model)      df        AIC        BIC', '-------------+' + '-'.repeat(63),
        R('.', 12) + ' |' + R(this.fmtN(O.n !== undefined ? N : e.N), 11) + R(Number.isFinite(e.ll0) ? G(e.ll0) : '.', 11) + R(G(e.ll), 11) + R(k, 8) + R(G(aic), 11) + R(G(bic), 11), line, ...(O.n !== undefined ? [] : ['Note: BIC uses N = number of observations. See [R] IC note.'])];
      return this.ceDone(s, out.join('\n'), this.crIc([['.', e]], O.n !== undefined ? this.crNum(N) : 0), 'estat ic');
    }
    if (!e.dev || !Number.isFinite(e.dev.D)) return this.ceFail('estat gof not valid\n(it goes after logit, logistic, probit, poisson and glm; the last model is ' + (e.cmd || 'another') + '). Nothing was run.');
    const df = e.N - e.rank, H = (l, v) => ' '.repeat(9) + l.padEnd(25) + '=' + R(v, 10);
    const out = ['', H('Deviance goodness-of-fit', G(e.dev.D)), H('Prob > chi2(' + df + ')', this._E.pChi2(e.dev.D, df).toFixed(4)), '', H('Pearson goodness-of-fit', G(e.dev.X2)), H('Prob > chi2(' + df + ')', this._E.pChi2(e.dev.X2, df).toFixed(4))];
    return this.ceDone(s, out.join('\n'), 'c(deviance = deviance(m), pearson = sum(residuals(m, "pearson")^2))', 'estat gof');
  }

  // ---------- predict ----------
  // the mean function of the model: p(η) and its first two derivatives in η, for a family's link
  ceLinkF(link, pw) {
    switch (link) {
      case 'identity': return eta => [eta, 1, 0];
      case 'log': return eta => { const m = Math.exp(Math.min(700, eta)); return [m, m, m]; };
      case 'logit': return eta => { const p = 1 / (1 + Math.exp(-eta)), d = p * (1 - p); return [p, d, d * (1 - 2 * p)]; };
      case 'probit': return eta => { const d = this.ceDnorm(eta); return [this.cePhi(eta), d, -eta * d]; };
      case 'cloglog': return eta => { const ee = Math.exp(Math.min(700, eta)), d = Math.exp(eta - ee); return [-Math.expm1(-ee), d, d * (1 - ee)]; };
      case 'loglog': return eta => { const ee = Math.exp(Math.min(700, -eta)), d = Math.exp(-eta - ee); return [Math.exp(-ee), d, d * (ee - 1)]; };
      case 'power': return eta => { const a = 1 / pw, m = Math.pow(eta, a); return [m, a * Math.pow(eta, a - 1), a * (a - 1) * Math.pow(eta, a - 2)]; };
      default: return eta => [eta, 1, 0];
    }
  }
  // the default prediction of a model (Stata's predict with no option): its value and derivative in η at η
  cePredF(e) {
    if (e.family === 'ordinal') return null;
    const f = this.ceLinkF(e.link, e.power);
    if (e.family === 'binomial' && e.nTrials) return f;   // glm binomial n: mu is n·p (scaled per row by the caller)
    return f;
  }
  cePredict(s) {
    const e = this.ceE(m => this.ceFail(m)); if (!e) return true; if (e.est || e.cmd === 'margins') return this.ceFail('predict is not available after ' + e.cmd + '. Nothing was run.'); if (e.minimal) return this.ceFail(s.split(/\s/)[0] + ' after ' + e.cmd + ' is not available here (estat ic is). Nothing was run.');
    if (/^(ivregress|tobit)$/.test(e.cmd) || e.cmd === 'regress' && /,[\s\S]*\b(pr|e|ystar)\s*\(/i.test(s)) { try { return this.ivPredict(s, e); } catch (er) { return this.ceFail(String(er.message || er)); } }   // build .160: src/console-iv.js
    let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const inm = this.ceInMask(body); if (inm) body = body.replace(inm.text, ' ');
    let ifs = ''; { const m = body.match(/\s+if\s+(.+)$/); if (m) { ifs = m[1]; body = body.slice(0, m.index); } }
    let toks = body.trim().split(/\s+/).filter(Boolean), typ = 'float'; if (/^(double|float|long|int|byte)$/i.test(toks[0] || '')) typ = toks.shift().toLowerCase();   // build .154: a float unless a type is typed, as Stata stores it
    toks = toks.flatMap(t => { const q = t.match(/^(.*?)(\d+)-\1(\d+)$/); return q && q[1] && +q[3] > +q[2] && q[3] - q[2] < 100 ? Array.from({ length: q[3] - q[2] + 1 }, (_, k) => q[1] + (+q[2] + k)) : [t]; });   // predict p1-p5
    const O = this.cxOpts(opt), SK = ['xb', 'xbd', 'd', 'dresiduals', 'dresidual', 'dresid', 'pr', 'p', 'n', 'ir', 'cm', 'mu', 'residuals', 'residual', 'resid', 'res', 'r', 'stdp', 'stdf', 'eta', 'pearson', 'deviance', 'response', 'stddp', 'index', ...(e.cmd === 'arima' ? ['y', 'mse', 'yresiduals', 'yresid'] : []), ...(e.xt ? ['ue', 'xbu', 'u', 'e'] : [])], xtS = ['xb', 'stdp', 'ue', 'xbu', 'u', 'e', ...(e.xt && e.xt.model === 'fe' ? ['residuals', ...(e.xt.abs ? ['d', 'xbd'] : [])] : [])];
    { const q = this.ceOptList(opt).find(o => o.cap); if (q) return this.ceFail('option ' + q.cap + ' not allowed\n(the names of options are written in small letters:  ' + q.k + ')'); }   // build .155
    const bad = Object.keys(O).find(k => !SK.includes(k) && !['outcome', 'nooffset', 'nooff', 'rules', 'asif', ...(e.cmd === 'arima' ? ['structural', 'dynamic'] : [])].includes(k)); if (/^(u|ue|xbu|e)$/.test(bad || '')) return this.ceFail('option ' + bad + ' not allowed\n(u, e, ue and xbu are predictions after xtreg; the last model is ' + e.cmd + '). Nothing was run.');   // build .155
    if (bad && (e.xt || e.xe) && !/^sc(o(r(es?)?)?)?$/.test(bad)) return this.ceFail('option ' + bad + (O[bad] === true ? '' : '()') + ' not allowed');   // build .155: the manual's table for these models is complete here
    if (bad) return this.ceFail('predict, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here' + (bad === 'scores' || bad === 'score' ? ' (scores)' : '') + '. Nothing was run.');
    const stats = Object.keys(O).filter(k => SK.includes(k)); if (stats.length > 1) return this.ceFail('only one statistic may be specified (' + stats.join(', ') + ')');
    const fam = e.family, mul = fam === 'mlogit', ord = fam === 'ordinal' || mul, bin = fam === 'binomial', cnt = fam === 'poisson' || fam === 'nbinomial' || fam === 'truncated';
    const def = e.cmd === 'glm' ? 'mu' : e.cmd === 'regress' ? 'xb' : ord || bin ? 'pr' : cnt ? 'n' : 'xb';
    let st = stats[0] || def; st = { p: 'pr', residual: 'residuals', resid: 'residuals', res: 'residuals', r: 'residuals', eta: 'xb', index: 'xb', dresidual: 'dresiduals', dresid: 'dresiduals', yresid: 'yresiduals' }[st] || st;
    const okSt = { regress: ['xb', 'residuals', 'stdp', 'stdf'], anova: ['xb', 'residuals', 'stdp', 'stdf'], areg: ['xb', 'xbd', 'd', 'residuals', 'dresiduals', 'stdp'], qreg: ['xb', 'residuals', 'stdp'], logit: ['pr', 'xb', 'stdp'], logistic: ['pr', 'xb', 'stdp'], probit: ['pr', 'xb', 'stdp'], cloglog: ['pr', 'xb', 'stdp'], ologit: ['pr', 'xb', 'stdp'], oprobit: ['pr', 'xb', 'stdp'], mlogit: ['pr', 'xb', 'stdp', 'stddp'], poisson: ['n', 'ir', 'xb', 'stdp'], nbreg: ['n', 'ir', 'xb', 'stdp'], tpoisson: ['n', 'ir', 'cm', 'xb', 'stdp'], tnbreg: ['n', 'ir', 'cm', 'xb', 'stdp'], glm: ['mu', 'xb', 'stdp', 'response', 'pearson', 'deviance'], arima: ['xb', 'stdp', 'y', 'mse', 'residuals', 'yresiduals'], prais: ['xb', 'residuals', 'stdp'], newey: ['xb', 'residuals', 'stdp'], xtreg: xtS }[e.cmd] || ['xb', 'stdp'];
    if (e.xt && !okSt.includes(st)) return this.ceFail('option ' + stats[0] + ' not allowed\n(after xtreg: xb, stdp, ue, xbu, u and e; the residual of the observation is e, with the panel effect in it ue' + (/^x?bd?$|^d$/.test(st) ? '; d and xbd go with xtreg, fe absorb()' : '') + '). Nothing was run.');   // build .155
    // build .156: predict r, residuals runs after xtreg, fe in Stata 19 (S6-fe:14); the run does not show what it holds
    const xtRes = !!e.xt && st === 'residuals'; if (xtRes) st = 'ue';
    if (e.xe && !okSt.includes(st)) return this.ceFail('option ' + stats[0] + ' not allowed\n(after ' + e.cmd + ' predict has xb and stdp; the residual is the outcome minus xb)');   // build .155
    if (!okSt.includes(st)) return this.ceFail('predict, ' + st + ' is not available after ' + e.cmd + ' here (available: ' + okSt.join(', ') + '). Nothing was run.');
    if (mul && !O.outcome && (st !== 'pr' || toks.length === 1 && !/\*$/.test(toks[0]))) { if (st === 'stddp') return this.ceFail('stddp requires outcome(a, b): two outcomes'); O.outcome = '#1'; }   // build .154: mlogit's default is the first outcome
    const nOut = ord && st === 'pr' && !O.outcome ? (toks.length === 1 && /\*$/.test(toks[0]) ? e.J : toks.length) : 1;
    if (!toks.length) return this.ceFail('predict needs a new variable name, e.g.  predict yhat');
    let names = toks; if (ord && st === 'pr' && !O.outcome && toks.length === 1 && /\*$/.test(toks[0])) names = e.ylev.map((_, k) => toks[0].slice(0, -1) + (k + 1));
    if (names.length !== nOut || (!(ord && st === 'pr' && !O.outcome) && names.length > 1)) return this.ceFail(ord && st === 'pr' && !O.outcome ? 'predict after ' + e.cmd + ' needs one new variable per outcome (' + e.J + '), or outcome(#) with one: predict p3, outcome(3)' : 'predict creates one variable at a time here: predict ' + names[0]);
    if (ord && st === 'pr' && !O.outcome && names.length === 1 && e.J > 1) return this.ceFail('predict after ' + e.cmd + ' needs one new variable per outcome (' + e.J + '), or outcome(#)');
    for (const nm of names) { if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(nm)) return this.ceFail(nm + ' is not a valid variable name'); if (this._raw.names.includes(nm)) return this.ceFail('variable ' + nm + ' already defined'); }
    let outK = -1, outK2 = -1; if (ord && O.outcome !== undefined) { let t = String(O.outcome).trim(); if (st === 'stddp') { const q = t.split(','); outK2 = q.length === 2 ? this.czMlEq(e, q[1]) : -1; if (outK2 < 0) return this.ceFail('stddp requires outcome(a, b): two outcomes'); t = q[0].trim(); } outK = mul ? this.czMlEq(e, t) : /^#\d+$/.test(t) ? Number(t.slice(1)) - 1 : e.ylev.findIndex(v => String(v) === t || this.ceLevLab(e.depvar, v) === t); if (!(outK >= 0 && outK < e.J)) return this.ceFail('outcome(' + t + ') not found: ' + e.depvar + ' takes ' + e.ylev.join(', ')); }
    let mk; try { mk = this.ceIfMask(ifs, e, true); } catch (er) { return this.ceFail(String(er.message || er)); } if (inm) for (let i = 0; i < mk.length; i++) mk[i] &= inm.mk[i];
    const mem = this.ceRowsMask(), N = this._raw.n, noOff = !!(O.nooffset || O.nooff), lf = this.ceLinkF(e.link, e.power), outs = names.map(() => { const a = new Float64Array(N); a.fill(NaN); return a; });
    let yA = null; if (st === 'residuals' || st === 'dresiduals' || st === 'response' || st === 'pearson' || st === 'deviance') yA = this.ceNumA(e.depvar);
    const rulesO = !!O.rules, asif = !!O.asif, arP = e.cmd === 'arima' && st !== 'stdp' && e.phi;   // build .154: src/console-ts.js
    if (arP) { try { const v = this.ctArimaPredict(e, st, O); for (let i = 0; i < N; i++) if (mk[i]) outs[0][i] = v[i]; } catch (er) { return this.ceFail(String(er.message || er)); } }
    const xtP = e.xt ? this.xtStat(e, st) : null; if (xtP) for (let i = 0; i < N; i++) if (mk[i]) outs[0][i] = xtP[i];   // build .155: u, e, ue and xbu after xtreg
    for (let i = 0; i < N && !arP && !xtP; i++) {
      if (!mk[i]) continue;
      const x = this.ceRow(e, i); if (x.some(v => !Number.isFinite(v))) continue;
      // Stata's rules from estimation: a row an omitted indicator predicted perfectly is missing (rules: its 0 or 1; asif: ignored)
      if (e.rules && !asif) { const hit = e.rules.find(r => this.ceColVal(r.col, i) === (r.lev === 0 ? 0 : 1)); if (hit) { if (rulesO && st === 'pr') outs[0][i] = hit.y; continue; } }
      if (e.offset && !noOff && !Number.isFinite(e.offset[i])) continue;
      let eta = 0; for (let r = 0; r < x.length; r++) eta += x[r] * e.b[r]; const etaO = e.offset && !noOff ? eta + e.offset[i] : eta;
      if (mul) { const x1 = x.slice(e.ref, e.ref + e.K), q = this.czMlP(e, x1); if (st === 'xb') outs[0][i] = q.eta[outK]; else if (st === 'pr') { if (outK >= 0) outs[0][i] = q.p[outK]; else names.forEach((_, k) => { outs[k][i] = q.p[k]; }); }
        else { const g = new Float64Array(e.b.length); x1.forEach((v, a) => { if (outK !== e.base) g[outK * e.K + a] += v; if (outK2 >= 0 && outK2 !== e.base) g[outK2 * e.K + a] -= v; }); outs[0][i] = Math.sqrt(this.ceQuad(e.V, g)); } continue; }
      if (st === 'xb') { outs[0][i] = etaO; continue; }
      // build .153: after areg, d is the group's own intercept, xbd adds it, residuals take both away (dresiduals = d + residual)
      if (e.absorb && (st === 'xbd' || st === 'd' || st === 'residuals' || st === 'dresiduals')) { const d = e.absorb.eff.get(this.ceFac(e.absorb.v).a[i]), y = yA ? yA[i] : 0; if (st === 'dresiduals') outs[0][i] = y - eta; else if (d !== undefined) outs[0][i] = st === 'd' ? d : st === 'xbd' ? eta + d : y - eta - d; continue; }
      if (st === 'stdp' || st === 'stdf') { const v = this.ceQuad(e.V, x); outs[0][i] = Math.sqrt(st === 'stdf' ? v + e.rmse * e.rmse : v); continue; }
      if (ord) { const cut = k => k < 0 ? -Infinity : k >= e.J - 1 ? Infinity : e.b[e.cutAt + k], F = z => z === Infinity ? 1 : z === -Infinity ? 0 : lf(z)[0];
        const prk = k => F(cut(k) - eta) - F(cut(k - 1) - eta);
        if (outK >= 0) outs[0][i] = prk(outK); else names.forEach((_, k) => { outs[k][i] = prk(k); }); continue; }
      if (st === 'residuals') { const y = yA[i]; if (Number.isFinite(y)) outs[0][i] = y - etaO; continue; }
      const nt = e.nTrials ? e.nTrials[i] : 1, mu = lf(st === 'ir' ? eta : etaO)[0] * (bin && e.cmd === 'glm' ? nt : 1);
      if (st === 'pr' || st === 'n' || st === 'ir' || st === 'mu') { outs[0][i] = mu; continue; }
      if (st === 'cm') { outs[0][i] = e.condMean(mu, i); continue; }   // build .152: E(y | y > ll) of tpoisson and tnbreg
      const y = yA[i]; if (!Number.isFinite(y)) continue;
      if (st === 'response') outs[0][i] = y - mu;
      else if (st === 'pearson') outs[0][i] = (y - mu) / Math.sqrt(this.ceVarF(e, mu, nt));
      else if (st === 'deviance') { const dv = this.ceDevI(e, y, mu, nt); outs[0][i] = Math.sign(y - mu) * Math.sqrt(Math.max(0, dv)); }
    }
    const dep = e.depvar, yl = e.yOne != null ? dep : dep;
    const lab = xtRes ? 'Residuals' : e.xt && /^(xbd|d)$/.test(st) ? this.xtStatLab(e, st) : { xb: mul ? 'Linear prediction, ' + e.depvar + '==' + this.ceLevLab(dep, e.ylev[outK]) : (/^(regress|anova)$/.test(e.cmd) || e.xe) && !stats.length ? 'Fitted values' : 'Linear prediction', stddp: 'S.E. of the difference in linear predictions', xbd: 'Xb + d[' + (e.absorb || {}).v + ']', d: 'd[' + (e.absorb || {}).v + ']', dresiduals: 'd[' + (e.absorb || {}).v + '] + e', residuals: 'Residuals', stdp: 'S.E. of the prediction', stdf: 'S.E. of the forecast', pr: 'Pr(' + yl + ')', n: 'Predicted number of events', ir: 'Predicted incidence rate', cm: 'Conditional mean of n > ll(' + (e.trunc !== undefined ? e.trunc : 0) + ')', mu: 'Predicted mean ' + dep, response: 'response residual', pearson: 'Pearson residual', deviance: 'deviance residual', y: 'y prediction', mse: 'MSE of the prediction', yresiduals: 'y residual' }[st] || (e.xt ? this.xtStatLab(e, st) : undefined);
    const notes = []; if (!stats.length) notes.push('(option ' + st + ' assumed; ' + (ord ? names.length > 1 ? 'predicted probabilities' : 'predicted probability' : st === 'xb' ? e.cmd === 'arima' ? 'predicted values' : 'fitted values' : st === 'pr' ? 'Pr(' + yl + ')' : st === 'n' ? 'predicted number of events' : st === 'mu' ? 'predicted mean ' + dep : lab.toLowerCase()) + ')');
    names.forEach((nm, k) => {
      let miss = 0; for (let i = 0; i < N; i++) if ((!mem || mem[i]) && !Number.isFinite(outs[k][i])) miss++;
      const L = ord && st === 'pr' ? 'Pr(' + dep + '==' + this.ceLevLab(dep, e.ylev[outK >= 0 ? outK : k]) + ')' : lab;
      this.addDerivedCol(nm, { k: 'n', a: outs[k] }, L, 'gen'); if (this.cqSetType) this.cqSetType(nm, typ);
      if (miss) notes.push('(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)');
    });
    if (xtRes) notes.push('(' + names[0] + ' is ' + dep + ' - xb, the option ue: it holds the effect of the panel;  predict ' + names[0] + ', e  gives the residual without it)');
    this.clearMemo();
    // build .154: arima's one-step predictions and residuals in R
    if (arP && /^\w+$/.test(e.depvar) && /^(xb|y|residuals|yresiduals)$/.test(st) && !O.structural && O.dynamic === undefined) return this.ceDone(s, notes.join('\n'), 'df$' + this.cdRq(names[0]) + ' <- ' + (/res/.test(st) ? '' : 'df$' + this.cdRq(e.depvar) + ' - ') + 'residuals(m)', 'predict ' + names.join(' '));
    let rl = ''; if (e.cmd !== 'arima') try { rl = this.crPred(e, st, names, { outK, outK2, noOff, cond: this.crCond(ifs, inm), rules: rulesO, asif }); } catch (er) { rl = ''; }   // build .158: src/console-r.js
    return this.ceDone(s, notes.join('\n'), (e.xt ? this.xtPredR(e, st, names[0], this.crCond(ifs, inm)) : rl) || '# Stata: ' + s + '   (no one-line equivalent in R is written here)', 'predict ' + names.join(' '));
  }
  // the variance function V(mu) and a row's deviance contribution, by family
  ceVarF(e, mu, nt) { switch (e.family) { case 'binomial': return mu * (1 - mu / (nt || 1)); case 'poisson': return mu; case 'nbinomial': return mu + (e.alpha != null ? e.alpha : e.k || 1) * mu * mu; case 'gamma': return mu * mu; case 'igaussian': return mu * mu * mu; default: return 1; } }
  ceDevI(e, y, mu, nt) {
    const xl = (a, b2) => a > 0 ? a * Math.log(a / b2) : 0;
    switch (e.family) {
      case 'binomial': { const n = nt || 1; return 2 * (xl(y, mu) + xl(n - y, n - mu)); }
      case 'poisson': return 2 * (xl(y, mu) - (y - mu));
      case 'nbinomial': { const k = e.alpha != null ? e.alpha : e.k || 1; return 2 * (xl(y, mu) - (y + 1 / k) * Math.log((1 + k * y) / (1 + k * mu))); }
      case 'gamma': return 2 * (-Math.log(y / mu) + (y - mu) / mu);
      case 'igaussian': return (y - mu) * (y - mu) / (mu * mu * y);
      default: return (y - mu) * (y - mu);
    }
  }

  // ---------- margins ----------
  // options in order, nested parentheses kept (at(sex=(0 1)) at(age=40) → two at()s)
  ceOptList(str) {
    const out = []; let i = 0; const s = String(str || '');
    while (i < s.length) {
      while (i < s.length && /[\s,]/.test(s[i])) i++; if (i >= s.length) break;
      const m = s.slice(i).match(/^([A-Za-z_]\w*)/); if (!m) { i++; continue; } const k = m[1].toLowerCase(), cap = k === m[1] ? {} : { cap: m[1] }; i += m[1].length;
      while (i < s.length && s[i] === ' ') i++;
      if (s[i] === '(') { let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '(') d++; else if (s[j] === ')') { d--; if (!d) break; } } out.push({ k, v: s.slice(i + 1, j).trim(), ...cap }); i = j + 1; }
      else out.push({ k, v: true, ...cap });
    }
    return out;
  }
  // a numlist: 1 2 3, 20(10)60, 1/5, 0 .5 1
  ceNumlist(t) {
    const out = []; for (const tk of String(t).trim().split(/\s+/).filter(Boolean)) {
      let m; if ((m = tk.match(/^(-?[\d.]+)\((-?[\d.]+)\)(-?[\d.]+)$/))) { const a = +m[1], st = +m[2], b = +m[3]; if (!(st !== 0)) throw new Error('bad numlist ' + tk); for (let x = a, k = 0; st > 0 ? x <= b + 1e-9 * Math.abs(st) : x >= b - 1e-9 * Math.abs(st); k++, x = +(a + k * st).toPrecision(12)) out.push(x); }
      else if ((m = tk.match(/^(-?\d+)\/(-?\d+)$/))) { for (let x = +m[1]; x <= +m[2]; x++) out.push(x); }
      else { const x = Number(tk); if (!Number.isFinite(x)) throw new Error('"' + tk + '" is not a number'); out.push(x); }
    }
    return out;
  }
  ceMarginsWanted(s) {
    // build .153: every margins typed after a model the console knows is worked out here (Stata's layout, r() and the
    // estimability check); without one, the Regression page's own margins answer as before
    const L = this._ceLast; return !!L && (L.kind === 'ce' || L.kind === 'eng' || L.kind === 'reg' && !!this.ceE());   // build .154: e() as it was fitted (ceE), also while the page fits the model again after predict
  }
  // build .153: the omitted columns (not the base levels) as combinations of the estimated ones over the estimation sample:
  // a row that breaks such a relation has no estimable prediction ("(not estimable)": an empty cell, a level that is
  // collinear with other terms). [{ j, a (per estimated column) }]
  // has the sample rows at a level of the factor that the chosen levels, i(2/3).x, leave out?
  ceOwnGap(e, c) { const a = this.ceFac(c.parts[0].v).a, on = new Set(c.term.parts[0].only); for (let i = 0; i < e.sample.length; i++) if (e.sample[i] && !on.has(a[i])) return true; return false; }
  ceAlias(e) {
    if (e._alias) return e._alias; if (e.lm) return (e._alias = e.lm.eqs.flatMap(q => { const js = new Set(q.js); return this.ceAlias({ ...e, _alias: null, lm: null, family: '', cols: e.cols.map((c, j) => (js.has(j) ? c : { name: '', parts: null, omit: 'b' })) }); }));   // build .162: equation by equation
    const eq1 = j => e.family !== 'mlogit' || j >= e.ref && j < e.ref + e.K, js = e.cols.map((c, j) => j).filter(j => eq1(j) && e.cols[j].parts && e.cols[j].parts.length && e.cols[j].omit && e.cols[j].omit !== 'b'), on = e.cols.map((c, j) => j).filter(j => eq1(j) && e.cols[j].parts && !e.cols[j].omit);
    // build .157: after 2.x 3.x or i(2/3).x the base, level 2, stands for nothing the model estimates (rows at level 1 share its zeros): no margin and no contrast of it is estimable (the Stata 19 run)
    const own = e.cols.map((c, j) => j).filter(j => { const c = e.cols[j]; return c.omit === 'b' && c.parts && c.parts.length === 1 && c.term && c.term.parts[0].own && this.ceOwnGap(e, c); }).map(j => ({ j, a: [], c0: 0, own: true }));
    if (!js.length) return (e._alias = own);
    // build .155: what the panels' own intercepts take away cannot be predicted. build .156: at its mean over the sample it can, as Stata does (S6-omitted:12): a plain margins has a value, at(x = 1) has none
    if (e.xl && e.xl.fe) return (e._alias = js.map(j => { let s = 0, w = 0; for (let i = 0; i < e.sample.length; i++) if (e.sample[i]) { const q = e.w ? e.w[i] : 1; s += q * this.ceColVal(e.cols[j], i); w += q; } return { j, a: [], c0: s / w }; }));
    // with cutpoints the constant is part of the space; a combination may use it
    const ord = !e.cols.some(c => c.parts && !c.parts.length) && e.cutAt >= 0, rows = []; for (let i = 0; i < e.sample.length; i++) if (e.sample[i]) rows.push(i);
    const X = rows.map(i => { const r = Array.from(on, j => this.ceColVal(e.cols[j], i)); if (ord) r.push(1); return r; }), k = on.length + (ord ? 1 : 0), out = own;
    for (const j of js) { const v = rows.map(i => this.ceColVal(e.cols[j], i)); if (v.every(x => x === 0)) { out.push({ j, a: [] }); continue; }
      const q = this._E.lsqQR(k); X.forEach((x, i) => q.add(x, v[i], 1)); const b = q.solve(1e-11).b; out.push({ j, a: on.map((c, t) => [c, b[t]]).filter(z => Math.abs(z[1]) > 1e-12), c0: ord ? b[k - 1] : 0 }); }
    return (e._alias = out);
  }
  // build .155: a variable of the model as margins names it, lags included (dydx(L.x), at(L.x = 5), margins L.g)
  ceMvar(t) { const q = String(t).trim().replace(/^[ic]\./i, '').replace(/^[ic](?=(?:[LFDS]\d*)+\.)/i, ''); if (this.ctRef && /^(?:[LFDS]\d*)+\.[A-Za-z_]\w*$/i.test(q)) { try { return this.ctRef(q); } catch (er) { return null; } } return this.cxVarFind(q); }
  ceMargins(s, want) {   // want: the margins themselves, { e, o }, in place of the output (czMgContrast)
    const e = this.ceE(m => this.ceFail(m)); if (!e) return true; if (e.minimal) return this.ceFail(s.split(/\s/)[0] + ' after ' + e.cmd + ' is not available here (estat ic is). Nothing was run.');
    if (e.est) return this.ceFail('margins is not available after ' + e.cmd + '. Nothing was run.');
    if (e.cmd === 'margins') return this.ceFail('the last results are those of margins, post — fit the model again first (or  estimates restore). Nothing was run.');
    let body = s.replace(/^margins\s*/i, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    if (!want && (/(^|[\s#])(?:rb?|ar|a|gw?|hw?|jw?|pw?|qw?)(?:\([^()]*\)|#?\d+)?\.(?=[A-Za-z_])/i.test(body.replace(/\s(if|in)\s.*$/, '')) || /@/.test(body) || this.ceOptList(opt).some(o => /^contr(a(st?)?)?$/.test(o.k)))) return this.czMgContrast(s, body, opt, e);   // build .157: margins r.region
    const inm = this.ceInMask(body); if (inm) body = body.replace(inm.text, ' ');
    let ifs = ''; { const m = body.match(/(?:^|\s+)if\s+(.+)$/); if (m) { ifs = m[1]; body = body.slice(0, m.index); } }
    if (/\[\s*\w+\s*=/.test(body)) return this.ceFail('margins uses the model\'s own weights here — drop the [weight=] on margins. Nothing was run.');
    const OL = this.ceOptList(opt).filter(o => !/^(vsq|vsqu|vsqui|vsquis|vsquish)$/.test(o.k)), okK = ['dydx', 'at', 'atmeans', 'asbalanced', 'over', 'subpop', 'predict', 'level', 'noatlegend', 'noatlegen', 'vce', 'post', 'noesample'];
    const badO = OL.find(o => !okK.includes(o.k)); if (badO) return this.ceFail('margins, ' + badO.k + (badO.v === true ? '' : '()') + ' is not available here' + ({ eyex: ' (elasticities)', dyex: ' (elasticities)', eydx: ' (semi-elasticities)' }[badO.k] || '') + '. Nothing was run.');
    const vceO = OL.find(o => o.k === 'vce'); if (vceO && !/^delta$/i.test(String(vceO.v))) return this.ceFail('margins, vce(' + vceO.v + ') is not available here — standard errors are the delta method\'s (vce(delta)). Nothing was run.');
    const lvO = OL.find(o => o.k === 'level'); let lvl = 100 * (1 - (this.alpha ? this.alpha() : 0.05)); if (lvO) { lvl = Number(lvO.v); if (!(lvl >= 10 && lvl <= 99.99)) return this.ceFail('level() takes a confidence level between 10 and 99.99'); }
    lvl = +lvl.toFixed(2);
    const N0 = this._raw.n, P = e.cols.length, E = this._E, mul = e.family === 'mlogit', ord = e.family === 'ordinal' || mul;   // build .154: mul = mlogit, one probability per outcome like ologit's
    // subpop() without vce(unconditional) is one more if ([R] margins)
    const subO = OL.find(o => o.k === 'subpop'); let subM = null; if (subO) { const m = String(subO.v).trim().match(/^([A-Za-z_]\w*)?\s*(?:\bif\s+([\s\S]+))?$/i); try { if (!m || !(m[1] || m[2])) throw new Error('subpop() takes a 0/1 variable or an if'); subM = m[2] ? this.ceIfMask(m[2], e) : new Uint8Array(N0).fill(1); if (m[1]) { const v = this.cxVarFind(m[1]); if (!v) throw new Error('variable ' + m[1] + ' not found'); const a = this.ceNumA(v); for (let i = 0; i < N0; i++) if (!(Number.isFinite(a[i]) && a[i] !== 0)) subM[i] = 0; } } catch (er) { return this.ceFail(String(er.message || er)); } }
    let rows0; try { const mk = this.ceIfMask(ifs, e); if (inm) for (let i = 0; i < N0; i++) mk[i] &= inm.mk[i]; rows0 = []; const noes = OL.some(o => o.k === 'noesample'), mv = noes ? [...new Set(e.cols.flatMap(c => (c.parts || []).map(p => (p.f ? 'f' : 'c') + p.v)))].map(q => q[0] === 'f' ? this.ceFac(q.slice(1)).a : this.ceNumA(q.slice(1))) : [];   // build .154: noesample: every row with the covariates
      for (let i = 0; i < N0; i++) if ((noes ? mv.every(a => this.ceOk(a[i]) && !Number.isNaN(a[i])) && (!e.w || Number.isFinite(e.w[i])) : e.sample[i]) && mk[i] && (!subM || subM[i])) rows0.push(i); } catch (er) { return this.ceFail(String(er.message || er)); }
    if (!rows0.length) return this.ceFail('no observations — the if leaves none of the estimation sample');
    const wOf = i => e.w ? e.w[i] : 1;
    // the variables of the model and their levels in the estimation sample
    const mvars = new Map(); (e.lm && /^iv/.test(e.cmd) ? e.lm.eqs[0].js.map(j => e.cols[j]) : e.cols).forEach(c => (c.parts || []).forEach(p => { if (p.hid) return; if (!mvars.has(p.v)) mvars.set(p.v, p.f ? 'f' : 'c'); else if (p.f && mvars.get(p.v) === 'c') mvars.set(p.v, 'fc'); }));
    const levCache = e._lev || (e._lev = {}), levelsOf = v => levCache[v] || (levCache[v] = (() => { const a = this.ceFac(v).a, st = new Set(); for (let i = 0; i < N0; i++) if (e.sample[i] && this.ceOk(a[i])) st.add(a[i]); return [...st].sort((x, y) => typeof x === 'number' && typeof y === 'number' ? x - y : String(x) < String(y) ? -1 : 1); })());   // per model: its own estimation sample
    // predict(): the statistics, one or several; ologit and oprobit without it give every outcome, as Stata does
    const dep = e.depvar, lin = /^(regress|areg|anova|qreg)$/.test(e.cmd), def = e.mg ? e.mg.def : lin ? 'xb' : ord || e.family === 'binomial' && e.cmd !== 'glm' ? 'pr' : e.cmd === 'glm' ? 'mu' : /^(poisson|nbinomial|truncated)$/.test(e.family) ? 'n' : 'xb', preds = [];
    const labOf = (stat, outK) => e.mg ? e.mg.lab[stat] : stat === 'xb' ? (mul ? 'Linear prediction (' + e.eqn[outK] + ')' : 'Linear prediction') : stat === 'cm' ? 'Conditional mean of n > ll(' + e.trunc + ')' : ord ? 'Pr(' + dep + '==' + String(this.ceLevLab(dep, e.ylev[outK])).replace(/\s+/g, '_') + ')' : stat === 'pr' ? 'Pr(' + dep + ')' : stat === 'n' ? 'Predicted number of events' : stat === 'ir' ? 'Predicted incidence rate' : 'Predicted mean ' + dep;
    for (const o of OL.filter(q => q.k === 'predict')) { const t = o.v === true ? '' : String(o.v).trim(), om = t.match(/outcome\(\s*([^)]*)\)/i), rest = t.replace(/outcome\([^)]*\)/i, '').trim().toLowerCase(); let stat = def, outK = -1;
      if (rest) { const k = { xb: 'xb', pr: 'pr', p: 'pr', n: 'n', mu: 'mu', ir: 'ir', cm: 'cm' }[rest] || (e.mg && e.mg.parse && e.mg.parse(t) || (e.mg && e.mg.ok.includes(rest) ? rest : '')), ok = e.mg ? e.mg.ok : ['xb', ...(ord || def === 'pr' ? ['pr'] : []), ...(def === 'n' ? ['n', 'ir'] : []), ...(def === 'mu' ? ['mu'] : []), ...(e.family === 'truncated' ? ['cm'] : [])]; if ((!k || !ok.includes(k)) && (e.xt && /^(stdp|ue|xbu|u|e)$/.test(rest) || (e.xl || e.xe) && rest === 'stdp' || e.mg && e.mg.stoch && e.mg.stoch.test(rest))) return this.ceFail('prediction is a function of possibly stochastic quantities other than e(b)\n(margins after ' + (e.cmd2 || e.cmd) + ' takes predict(' + ok.join('), predict(') + '))'); if (e.xt && !k) return this.ceFail('option ' + rest + ' not allowed'); if (!k || !ok.includes(k)) return this.ceFail('margins, predict(' + t + ') is not available after ' + (e.cmd2 || e.cmd) + ' here (' + (e.mg && e.mg.show || ok.join(', ')) + (ord ? ', outcome(#)' : '') + '). Nothing was run.'); stat = k; }
      if (om) { if (!ord) return this.ceFail('outcome() goes with ologit, oprobit and mlogit'); const x = om[1].trim(); outK = mul ? this.czMlEq(e, x) : /^#\d+$/.test(x) ? Number(x.slice(1)) - 1 : e.ylev.findIndex(v => String(v) === x || String(this.ceLevLab(dep, v)) === x); if (!(outK >= 0 && outK < e.J)) return this.ceFail('outcome(' + x + ') not found: ' + dep + ' takes ' + e.ylev.join(', ')); }
      if ((ord && stat === 'pr' || mul) && outK < 0) outK = 0; preds.push({ stat, outK, lab: e.xe && stat === 'xb' ? 'Fitted values' : labOf(stat, outK), opt: t }); }
    if (!preds.length) { if (ord) e.ylev.forEach((v, k) => preds.push({ stat: 'pr', outK: k, lab: labOf('pr', k), opt: 'pr outcome(' + v + ')' })); else preds.push({ stat: def, outK: -1, lab: e.xe ? 'Fitted values' : labOf(def, -1), opt: e.mg ? e.mg.opt : '' }); }   // build .155: e(marginsdefault); build .156: after xtpcse and xtgls the default is called Fitted values
    const atmeans = OL.some(o => o.k === 'atmeans'), asbal = OL.some(o => o.k === 'asbalanced');
    // at(): sets of values (each at() gives the combinations of its lists, the last one changing fastest; several at()s
    // follow one another). over: the values set; how: a mean, a percentile … worked out later within each over() group
    const statOf = (v, how, rows) => { const xs = []; let sw = 0, sm = 0; for (const i of rows) { const x = this.ceNumA(v)[i]; if (Number.isFinite(x)) { xs.push([x, wOf(i)]); sw += wOf(i); sm += wOf(i) * x; } }
      if (how === 'mean') return sm / sw; xs.sort((a, b2) => a[0] - b2[0]); if (how === 'min') return xs[0][0]; if (how === 'max') return xs[xs.length - 1][0];
      const pq = how === 'median' ? 50 : Number(how.slice(1)), t = sw * pq / 100; let acc = 0; for (let k = 0; k < xs.length; k++) { acc += xs[k][1]; if (Math.abs(acc - t) < 1e-9 * sw && k < xs.length - 1) return (xs[k][0] + xs[k + 1][0]) / 2; if (acc > t) return xs[k][0]; } return xs[xs.length - 1][0]; };
    const new0 = () => ({ over: {}, how: {}, obs: new Set() }); let atSets = [new0()];
    try {
      const ats = OL.filter(o => o.k === 'at'); if (ats.length) atSets = [];
      for (const at of ats) {
        const spec = String(at.v); let sets = [new0()], how = null;
        // the pieces of an at(): (stat), name = value, name = (numlist with its own parentheses, e.g. (20(10)60)), name
        const pieces = []; { let i = 0; const S = spec; while (i < S.length) { if (/\s/.test(S[i])) { i++; continue; }
          if (S[i] === '(') { const j = S.indexOf(')', i); if (j < 0) throw new Error('at(' + spec + '): unbalanced parentheses'); pieces.push({ st: S.slice(i + 1, j).trim().toLowerCase() }); i = j + 1; continue; }
          const m0 = S.slice(i).match(/^(?:[ic]\.)?(?:[ic]?(?:[LFDSlfds]\d*)+\.)?[\p{L}_][\p{L}\p{M}\p{N}_]*/u); if (!m0) throw new Error('at(' + spec + '): could not read "' + S.slice(i) + '"'); i += m0[0].length; let k = i; while (/\s/.test(S[k] || '')) k++;
          if (S[k] === '=') { k++; while (/\s/.test(S[k] || '')) k++; let val; if (S[k] === '(') { let d = 0, j = k; for (; j < S.length; j++) { if (S[j] === '(') d++; else if (S[j] === ')') { d--; if (!d) break; } } if (d) throw new Error('at(' + spec + '): unbalanced parentheses'); val = S.slice(k + 1, j); i = j + 1; } else { const m1 = S.slice(k).match(/^[^\s()]+/); val = m1 ? m1[0] : ''; i = k + val.length; if (S[i] === '(' && /^generate$/i.test(val)) throw new Error('at(' + m0[0] + ' = generate()) is not available here'); } pieces.push({ v: m0[0].replace(/^[ic]\./, ''), val }); }
          else pieces.push({ name: m0[0].replace(/^[ic]\./, '') }); } }
        for (const pc of pieces) {
          if (pc.st !== undefined) { if (!/^(mean|median|min|max|p\d{1,2}|asobserved|asbalanced)$/.test(pc.st)) throw new Error('at(): (' + pc.st + ') is not available (mean, median, min, max, p#, asobserved, asbalanced)'); how = pc.st; continue; }
          if (pc.v !== undefined) { const v = this.ceMvar(pc.v); if (!v || !mvars.has(v)) throw new Error('at(): ' + pc.v + ' is not in the model'); const vals = this.ceNumlist(pc.val); if (!vals.length) throw new Error('at(): ' + pc.v + ' has no value');
            if (mvars.get(v) !== 'c') { const L = levelsOf(v), badv = vals.find(x => !L.includes(x)); if (badv !== undefined) throw new Error('at(): ' + v + ' = ' + badv + ' is not a level of ' + v + ' in the estimation sample'); }
            const nx = []; for (const st of sets) for (const x of vals) nx.push({ over: { ...st.over, [v]: x }, how: st.how, obs: st.obs }); sets = nx; continue; }
          if (!how) throw new Error('at(' + spec + '): write var = value or (mean) var');
          const vs = /^_all$/i.test(pc.name) ? [...mvars.keys()] : /^_continuous$/i.test(pc.name) ? [...mvars.keys()].filter(v => mvars.get(v) === 'c') : /^_factor$/i.test(pc.name) ? [...mvars.keys()].filter(v => mvars.get(v) !== 'c') : [this.ceMvar(pc.name)];
          for (const v of vs) { if (!v || !mvars.has(v)) throw new Error('at(): ' + pc.name + ' is not in the model');
            const h = how; if (h === 'asbalanced' && mvars.get(v) === 'c') { if (vs.length > 1) continue; throw new Error('at(): (asbalanced) takes factor variables, and ' + v + ' is continuous'); } if (mvars.get(v) !== 'c' && !/^(mean|asobserved|asbalanced)$/.test(h)) throw new Error('at(): (' + h + ') of the factor ' + v + ' is not available — set a level, v = #');
            sets = sets.map(st => { const how2 = { ...st.how }, obs = new Set(st.obs), over = { ...st.over }; delete over[v]; if (h === 'asobserved') { delete how2[v]; obs.add(v); } else { how2[v] = h; obs.delete(v); } return { over, how: how2, obs }; }); }
        }
        atSets.push(...sets);
      }
    } catch (er) { return this.ceFail(String(er.message || er)); }
    if (atSets.length > 400) return this.ceFail('at() asks for ' + atSets.length + ' sets of values — at most 400 here');
    for (const st of atSets) for (const v of mvars.keys()) if (st.over[v] === undefined && !st.how[v] && !st.obs.has(v)) { const k = mvars.get(v); if (asbal && k !== 'c') st.how[v] = 'asbalanced'; else if (atmeans) st.how[v] = 'mean'; }
    // the marginlist: factor terms, each a list of cells (one per combination of levels)
    try { body = this.fvExpand(this.ctExpand ? this.ctExpand(body) : body); } catch (er) { return this.ceFail(String(er.message || er)); }
    let mterms = []; const toks = body.trim().split(/\s+/).filter(Boolean);
    try { for (const t of toks.flatMap(x => this.ceSelTerms(x.includes('#') || /^[ic]\./i.test(x) || /^i?b/i.test(x) && /\./.test(x) || /^i?(\d+|\([\d,]+\))\./.test(x) ? x : 'i.' + x))) {
        for (const p of t.parts) { if (!mvars.has(p.v)) throw new Error('factor ' + p.v + ' not found in list of covariates'); if (!p.f || mvars.get(p.v) === 'c') throw new Error('factor ' + p.v + ' not found in list of covariates — it is continuous in the model: use  at(' + p.v + '=(…))  or  dydx(' + p.v + '), or enter it as i.' + p.v); }
        const lists = t.parts.map(p => p.only ? levelsOf(p.v).filter(c => p.only.includes(c)) : levelsOf(p.v)), cells = []; { const k = lists.findIndex(q => !q.length); if (k >= 0) throw new Error('level ' + t.parts[k].only.join(' ') + ' of ' + t.parts[k].v + ' not found in the estimation sample'); } const rec = (k, cur) => { if (k === lists.length) { cells.push(cur.slice()); return; } for (const c of lists[k]) { cur[k] = c; rec(k + 1, cur); } }; rec(0, []);
        mterms.push({ vars: t.parts.map(p => p.v), cells }); } } catch (er) { return this.ceFail(String(er.message || er)); }
    const ovO = OL.find(o => o.k === 'over'); let overVars = [];
    try { overVars = ovO ? String(ovO.v).trim().split(/[\s#]+/).filter(Boolean).map(v => { const r = this.cxVarFind(v.replace(/^i\./i, '')); if (!r) throw new Error('variable ' + v + ' not found'); this.ceFvCheck([r], ifs, true); return r; }) : []; } catch (er) { return this.ceFail(String(er.message || er)); }
    // dydx(): the variables (continuous: the derivative; factor: each level's change from the base)
    const dyO = OL.find(o => o.k === 'dydx'); let dvars = [];
    if (dyO) { const t = String(dyO.v).trim(); try { dvars = /^(\*|_all)$/.test(t) ? [...mvars.keys()] : /^_continuous$/i.test(t) ? [...mvars.keys()].filter(v => mvars.get(v) === 'c') : /^_factor$/i.test(t) ? [...mvars.keys()].filter(v => mvars.get(v) !== 'c') : t.split(/\s+/).map(x => { const v = this.ceMvar(x.replace(/^\d+(?:\.|(?=[LFDSlfds]))/, '')); if (!v || !mvars.has(v)) throw new Error('variable ' + x + ' not found in list of covariates'); return v; }); } catch (er) { return this.ceFail(String(er.message || er)); } }
    const lf = this.ceLinkF(e.link, e.power), off = !!e.offset, alias = this.ceAlias(e);
    // the values of an at() set in one over() group: ms.C (a number), ms.F (weights of the levels: their shares, or equal ones)
    const msOf = (st, rows) => { const C = {}, F = {}; let sw = 0; for (const i of rows) sw += wOf(i);
      for (const v of Object.keys(st.how)) { const h = st.how[v]; if (mvars.get(v) === 'c') { C[v] = statOf(v, h, rows); continue; }
        const L = levelsOf(v), sh = new Map(L.map(c => [c, 0])); if (h === 'asbalanced') L.forEach(c => sh.set(c, 1 / L.length)); else { const a = this.ceFac(v).a; for (const i of rows) sh.set(a[i], (sh.get(a[i]) || 0) + wOf(i) / sw); } F[v] = sh; if (mvars.get(v) === 'fc') C[v] = statOf(v, 'mean', rows); }
      return { C, F }; };
    // one evaluation point: the design row x, the derivative of the row in v (for dydx), and η
    const colAt = (c, i, over, ms) => { let x = 1; for (const p of c.parts) { if (p.f) { if (over[p.v] !== undefined) { if (over[p.v] !== p.code) return 0; } else if (ms.F[p.v]) x *= ms.F[p.v].get(p.code) || 0; else { const q = this.ceFac(p.v).a[i]; if (!this.ceOk(q)) return NaN; if (q !== p.code) return 0; } } else x *= over[p.v] !== undefined ? over[p.v] : ms.C[p.v] !== undefined ? ms.C[p.v] : this.ceNumA(p.v)[i]; } return x; };
    const derAt = (c, i, v, over, ms) => { let tot = 0; c.parts.forEach((p, k) => { if (p.f || p.v !== v) return; const rest = { parts: c.parts.filter((q, j) => j !== k) }; tot += colAt(rest, i, over, ms); }); return tot; };
    // the statistic at a point and its gradient in (b, cuts, ln alpha); dv: the continuous variable to differentiate in, or ''
    const jla = e.mg && e.mg.la >= 0 ? e.mg.la : e.cols.findIndex(c => c.name === '/lnalpha' || c.name === '/lnsig2u');
    // build .154: mlogit: dp_o/dn_j = p_o (d_oj - p_j) for the index n_j of each outcome, and the slope p_o (D_o - sum p_l D_l)
    const mlPoint = (pr, i, over, ms, dv) => {
      const K = e.K, J = e.J, x = new Float64Array(K), dx = dv ? new Float64Array(K) : null, g = new Float64Array(P), o = pr.outK; for (let a = 0; a < K; a++) { const c = e.cols[e.ref + a]; if (c.omit) continue; const xv = colAt(c, i, over, ms); if (!Number.isFinite(xv)) return null; x[a] = xv; if (dv) dx[a] = derAt(c, i, dv, over, ms); }
      const gap = alias.length ? alias.map(q => { let u = dv ? derAt(e.cols[q.j], i, dv, over, ms) : colAt(e.cols[q.j], i, over, ms); for (const [r, a] of q.a) u -= a * (dv ? dx : x)[r - e.ref]; return u; }).concat(alias.map(q => dv ? derAt(e.cols[q.j], i, dv, over, ms) : colAt(e.cols[q.j], i, over, ms))) : null, { p, eta } = this.czMlP(e, x), D = new Float64Array(J); let S1 = 0; if (dv) { for (let j = 0; j < J; j++) { let u = 0; for (let a = 0; a < K; a++) if (dx[a]) u += dx[a] * e.b[j * K + a]; D[j] = u; S1 += p[j] * u; } }
      if (pr.stat === 'xb') { for (let a = 0; a < K; a++) if (o !== e.base) g[o * K + a] = dv ? dx[a] : x[a]; return { m: dv ? D[o] : eta[o], g, gap }; }
      for (let j = 0; j < J; j++) { if (j === e.base) continue; const d = p[o] * ((o === j ? 1 : 0) - p[j]), h = dv ? d * (D[o] - S1) - p[o] * p[j] * (D[j] - S1) : d; for (let a = 0; a < K; a++) g[j * K + a] = h * x[a] + (dv ? d * dx[a] : 0); }
      return { m: dv ? p[o] * (D[o] - S1) : p[o], g, gap };
    };
    const point = (pr, i, over, ms, dv) => {
      const x = new Float64Array(P), dx = dv ? new Float64Array(P) : null; let eta = 0, D = 0, gap = null;
      if (mul) return mlPoint(pr, i, over, ms, dv);
      for (let r = 0; r < P; r++) { const c = e.cols[r]; if (c.omit || !c.parts) continue; const xv = colAt(c, i, over, ms); if (!Number.isFinite(xv)) return null; x[r] = xv; eta += xv * e.b[r]; if (dv) { const d = derAt(c, i, dv, over, ms); dx[r] = d; D += d * e.b[r]; } }
      if (alias.length) gap = alias.map(q => { let t = dv ? derAt(e.cols[q.j], i, dv, over, ms) : colAt(e.cols[q.j], i, over, ms) - (q.c0 || 0); for (const [r, a] of q.a) t -= a * (dv ? dx[r] : x[r]); return t; }).concat(alias.map(q => dv ? derAt(e.cols[q.j], i, dv, over, ms) : colAt(e.cols[q.j], i, over, ms)));   // build .156: the gaps, then the columns' own values
      if (e.mq) return e.mq(pr.stat, x, dx, i, gap);   // build .162: zip, truncreg, ivprobit … (src/console-lm.js)
      const g = new Float64Array(P), { stat, outK } = pr;
      if (ord && stat !== 'xb') {
        const cut = k => k < 0 ? -Infinity : k >= e.J - 1 ? Infinity : e.b[e.cutAt + k], ev = z => Number.isFinite(z) ? lf(z) : [z > 0 ? 1 : 0, 0, 0];
        const A = ev(cut(outK) - eta), Cc = ev(cut(outK - 1) - eta), dmde = -(A[1] - Cc[1]);
        if (!dv) { for (let r = 0; r < P; r++) g[r] = dmde * x[r]; if (outK < e.J - 1) g[e.cutAt + outK] += A[1]; if (outK > 0) g[e.cutAt + outK - 1] -= Cc[1]; return { m: A[0] - Cc[0], g, gap }; }
        for (let r = 0; r < P; r++) g[r] = (A[2] - Cc[2]) * x[r] * D + dmde * dx[r]; if (outK < e.J - 1) g[e.cutAt + outK] += -A[2] * D; if (outK > 0) g[e.cutAt + outK - 1] += Cc[2] * D;
        return { m: dmde * D, g, gap };
      }
      const etaO = off && stat !== 'ir' ? eta + e.offset[i] : eta;
      if (off && !Number.isFinite(etaO)) return null;
      let F = [etaO, 1, 0], Fa = null; if (stat === 'cm') { // the conditional mean of tpoisson and tnbreg: its derivatives numerically (central differences)
        const h = 1e-4, f = (z, la) => e.condMean(Math.exp(z), i, la), la = jla >= 0 ? e.b[jla] : undefined, f0 = f(etaO, la), fp = f(etaO + h, la), fm = f(etaO - h, la); F = [f0, (fp - fm) / (2 * h), (fp - 2 * f0 + fm) / (h * h)];
        if (jla >= 0) Fa = [(f(etaO, la + h) - f(etaO, la - h)) / (2 * h), (f(etaO + h, la + h) - f(etaO - h, la + h) - f(etaO + h, la - h) + f(etaO - h, la - h)) / (4 * h * h)]; }
      else if (stat !== 'xb' && e.mg) { const q = e.mg.f(stat, eta, etaO, i); F = q.F; Fa = q.a || null; }   // build .155: the probability averaged over the random effect
      else if (stat !== 'xb') F = lf(etaO);
      const sc = e.cmd === 'glm' && e.family === 'binomial' && e.nTrials && stat === 'mu' ? e.nTrials[i] : 1;
      if (!dv) { for (let r = 0; r < P; r++) g[r] = sc * F[1] * x[r]; if (Fa) g[jla] += Fa[0]; return { m: sc * F[0], g, gap }; }
      for (let r = 0; r < P; r++) g[r] = sc * (F[2] * x[r] * D + F[1] * dx[r]); if (Fa) g[jla] += Fa[1] * D;
      return { m: sc * F[1] * D, g, gap };
    };
    // the average of the statistic over rows, with its delta-method gradient; where every variable is set, one row stands for all
    const fast = e.lin1 && !off && this.xtLinAvg ? this.xtLinAvg(e, alias, wOf) : null;   // build .155: after xtreg, from the columns' averages
    const avg = (pr, rows, over, ms, dv) => {
      if (fast && pr.stat === 'xb') { const q = fast(rows, over, ms, dv); if (q) return q; }
      const one = !off && !e.eqs && !(e.mq && e.mq.rows(pr.stat)) && !(e.nTrials && pr.stat === 'mu') && !(pr.stat === 'cm') && [...mvars.keys()].every(v => over[v] !== undefined || ms.C[v] !== undefined && mvars.get(v) === 'c' || ms.F[v]), use = one ? [rows[0]] : rows;
      let sw = 0, m = 0, n = 0; const g = new Float64Array(P), gap = new Array(2 * alias.length).fill(0);
      for (const i of use) { const q = point(pr, i, over, ms, dv); if (!q) continue; const w = one ? 1 : wOf(i); sw += w; m += w * q.m; for (let r = 0; r < P; r++) g[r] += w * q.g[r]; if (q.gap) q.gap.forEach((x, k) => { gap[k] += w * x; }); n += e.wtype === 'fweight' ? w : 1; }
      if (!sw) return null; m /= sw; for (let r = 0; r < P; r++) g[r] /= sw; return { m, g, n: !one ? n : e.wtype === 'fweight' ? rows.reduce((t, i) => t + wOf(i), 0) : rows.length, gap: gap.map(x => x / sw) };
    };
    const df = e.df_r > 0 && e.cmd !== 'qreg' && e.cmd !== 'ivregress' && !(e.cmd === 'tobit' && preds.some(q => q.stat !== 'xb')) && !e.xt ? e.df_r : 0, crit   // build .156: z after every xtreg, fe and be too; build .161: and after ivregress, small too; t for the linear prediction of tobit
      = E.critInv(1 - lvl / 100, df), est = (m, g) => { const se = Math.sqrt(this.ceQuad(e.V, g)), t = m / se; return { m, se, t, p: df ? E.pT(t, df) : E.pZ(t), lo: m - crit * se, hi: m + crit * se, g }; };
    // the cells: predict() × at() sets × over() groups × marginlist cells; each estimate is one row of the table
    const ovLev = {}; for (const v of overVars) { const a = this.ceFac(v).a, st = new Set(); for (const i of rows0) if (this.ceOk(a[i])) st.add(a[i]); ovLev[v] = [...st].sort((x, y) => x - y); }
    const overCells = overVars.length ? (() => { const out = [], rec = (k, cur) => { if (k === overVars.length) { out.push(cur.slice()); return; } for (const c of ovLev[overVars[k]]) { cur[k] = c; rec(k + 1, cur); } }; rec(0, []); return out; })().map(c => ({ c, rows: rows0.filter(i => overVars.every((v, k) => this.ceFac(v).a[i] === c[k])) })).filter(o => o.rows.length) : [{ c: null, rows: rows0 }];
    const mlist = mterms.length ? mterms : [null], results = [], MS = atSets.map(st => overCells.map(oc => msOf(st, oc.rows)));
    const dlist = dvars.length ? dvars.flatMap(v => mvars.get(v) === 'c' ? [{ v, c: true }] : levelsOf(v).filter(L => L !== this.ceBaseOf(e, v, levelsOf(v))).map(L => ({ v, c: false, L, base: this.ceBaseOf(e, v, levelsOf(v)) }))) : [null];
    for (const dd of dlist) for (const mt of mlist) for (let pi = 0; pi < preds.length; pi++) for (let ai = 0; ai < atSets.length; ai++) for (let oi = 0; oi < overCells.length; oi++) for (const cell of (mt ? mt.cells : [null])) {
      const st = atSets[ai], oc = overCells[oi], ms = MS[ai][oi], pr = preds[pi], over = { ...st.over }; if (mt) mt.vars.forEach((v, k) => { over[v] = cell[k]; });
      let r = null;
      if (!dd) r = avg(pr, oc.rows, over, ms, '');
      else if (dd.c) r = avg(pr, oc.rows, over, ms, dd.v);
      else { const a1 = avg(pr, oc.rows, { ...over, [dd.v]: dd.L }, ms, ''), a0 = avg(pr, oc.rows, { ...over, [dd.v]: dd.base }, ms, ''); if (a1 && a0) r = { m: a1.m - a0.m, g: a1.g.map((x, k) => x - a0.g[k]), n: a1.n, gap: a1.gap.map((x, k) => x - a0.gap[k]) }; }
      if (!r) continue;
      // build .156: the slope of a predictor the model left out, in every term it is in: Stata prints  0  (omitted)
      if (dd && dd.c) { const C = e.cols.filter(c => c.parts && c.parts.some(p => !p.f && p.v === dd.v)); if (C.length && C.every(c => c.omit)) { results.push({ dd, pi, ai, mt, cell, oc: oc.c, oi, n: r.n, ...est(0, new Float64Array(P)), om: true }); continue; } }
      const nA = alias.length, bad = alias.some((q, k) => q.own ? Math.abs(r.gap[k]) > 1 - 1e-9 : Math.abs(r.gap[k]) > 1e-5 * (1 + Math.abs(r.gap[nA + k] - r.gap[k])));   // build .156: mreldif(z, zH) > 1e-5, relative as in [R] margins
      results.push({ dd, pi, ai, mt, cell, oc: oc.c, oi, n: r.n, ...est(r.m, r.g), ...(bad ? { m: NaN, se: NaN, t: NaN, p: NaN, lo: NaN, hi: NaN, ne: true, g: new Float64Array(P) } : {}) });
    }
    if (!results.length) return this.ceFail('margins: no estimable cells (the values chosen leave no observations)');
    // the legend of what the covariates are set to, in the order of the model
    const inAll = v => mterms.length > 0 && mterms.every(t => t.vars.includes(v)), legend = atSets.map((st, a) => overCells.map((oc, o) => { const L = [];
      for (const v of mvars.keys()) { if (st.over[v] !== undefined) { L.push([v, this.stataG(st.over[v]), '']); continue; } const h = st.how[v]; if (!h || inAll(v)) continue;
        if (h === 'asbalanced') L.push([v, null, 'asbalanced']); else if (mvars.get(v) === 'c') L.push([v, this.stataG(MS[a][o].C[v]), h]); else levelsOf(v).forEach(c => L.push([this.fvName(v, c), this.stataG(MS[a][o].F[v].get(c) || 0), h])); } return L; }));
    // the names' column of the legend is as wide as the longest name, of the variables not shown too (build .154)
    const legendW = Math.max(0, ...atSets.flatMap(st => [...mvars.keys()].filter(v => st.over[v] !== undefined || st.how[v]).flatMap(v => st.over[v] === undefined && st.how[v] !== 'asbalanced' && mvars.get(v) !== 'c' ? levelsOf(v).map(c => this.fvName(v, c).length) : [v.length])));
    const o = { legendW, subN: subM && e.svy ? rows0.length : 0, results, atSets, mterms, overVars, overCells, dvars, dlist, lvl, df, preds, legend, mvars, showAt: !OL.some(q => /^noatlegen/.test(q.k)), nObs: rows0.reduce((t, i) => t + (e.wtype === 'fweight' ? e.w[i] : 1), 0) };
    const subR = !subM ? '' : (() => { const m = String(subO.v).trim().match(/^([A-Za-z_]\w*)?\s*(?:\bif\s+([\s\S]+))?$/i), v = m[1] ? this.cdRq(this.cxVarFind(m[1])) : '', a = m[2] ? this.crCond(m[2]) : ''; return m[2] && !a ? null : [a, v ? '!is.na(' + v + ') & ' + v + ' != 0' : ''].filter(Boolean).join(' & '); })(), andR = (a, b) => a && b ? '(' + a + ') & ' + b : a || b;
    { let ir = [null]; try { ir = [this.ceRowsR({ ifs, inm }), subR]; if (!ir.includes(null)) ir[0] = andR(ir[0], subR); } catch (er) { ir = [null]; } o.ifR = ir.includes(null) || OL.some(q => q.k === 'noesample') || inm ? null : ir[0]; }   // build .158: the rows margins uses, for the R code
    if (want) { this.ceMarginsText(e, o); return want(e, o); }
    const text = this.ceMarginsText(e, o), K = results.length, gm = results.map(q => q.g), V = gm.map(a => gm.map(b2 => { let t = 0; for (let r = 0; r < P; r++) { if (!a[r]) continue; for (let c = 0; c < P; c++) if (b2[c]) t += a[r] * e.V[r][c] * b2[c]; } return t; }));
    // build .153: r(), as Stata leaves it
    // chainrule: the first and last column of each equation and its constant (its first column without one); error: 8 = not estimable
    const eqR = []; e.cols.forEach((c, j) => { const k = c.parts ? c.eq || '' : c.name, L = eqR[eqR.length - 1]; if (!L || L.k !== k) eqR.push(Object.assign([j + 1, j + 1, j + 1], { k })); else L[1] = j + 1; if (c.parts && !c.parts.length) eqR[eqR.length - 1][2] = j + 1; });
    const mat = (r, c, M) => ({ r, c, rows: r, cols: c, M });   // build .154: every name return list shows, in Stata's order
    this._cpR = { level: lvl, k_at: OL.some(q => q.k === 'at') || atmeans || asbal ? atSets.length : 0, k_by: overVars.length ? overCells.length : 1, k_predict: preds.length, k_margins: mterms.length, ...(df && e.svy ? { df_r: df } : {}), N: o.nObs, mcmethod: 'noadjust', cmd: 'margins', cmdline: s, ...(e.cmdline ? { est_cmdline: e.cmdline } : {}), est_cmd: e.cmd, emptycells: 'strict', ...Object.fromEntries(preds.map((p, k) => ['predict' + (k + 1) + '_label', p.lab])), expression: 'predict(' + preds[0].opt + ')', ...(mterms.length ? { margins: mterms.map(t => t.vars.map(v => 'i(' + levelsOf(v).join(' ') + ')b' + this.ceBaseOf(e, v, levelsOf(v)) + '.' + v).join('#')).join(' ') } : {}), vcetype: 'Delta-method', vce: 'delta', ...(e.cmd === 'anova' ? {} : { model_vcetype: { ols: 'OLS', conventional: 'Conventional', oim: 'OIM', robust: 'Robust', cluster: 'Robust', linearized: 'Linearized', iid: 'IID', eim: 'EIM' }[e.vce] || 'OIM' }), model_vce: e.vce || 'oim', title: o.title, ...(dvars.length ? { derivatives: 'dy/dx', xvars: dvars.join(' ') } : {}), ...(overVars.length ? { over: overVars.join(' ') } : {}),
      table: mat(9, K, ['m', 'se', 't', 'p', 'lo', 'hi'].map(k => results.map(q => q[k])).concat([results.map(() => df || NaN), results.map(() => crit), results.map(() => 0)])), chainrule: mat(eqR.length, 3, eqR), V: mat(K, K, V), Jacobian: mat(K, P, gm.map(a => Array.from(a))), error: mat(1, K, [results.map(q => q.ne ? 8 : 0)]), b: mat(1, K, [results.map(q => q.m)]), _N: mat(1, K, [results.map(q => q.n)]) };
    this._mgNative = s; this._mgNativeL = this._ceLast; this._mgData = { s, e, o };   // marginsplot draws the most recent margins, as in Stata
    if (OL.some(q => q.k === 'post')) { // post: the margins take the place of the model, for test, lincom and estimates store
      const multi = { p: preds.length > 1, a: atSets.length > 1 }, cols = results.map((q, k) => { const parts = [...(q.dd ? q.dd.c ? [{ v: q.dd.v, f: false }] : [{ v: q.dd.v, f: true, code: q.dd.L }] : []), ...(multi.p ? [{ v: '_predict', f: true, code: q.pi + 1 }] : []), ...(multi.a ? [{ v: '_at', f: true, code: q.ai + 1 }] : []), ...overVars.map((v, j) => ({ v, f: true, code: q.oc[j] })), ...(q.mt ? q.mt.vars.map((v, j) => ({ v, f: true, code: q.cell[j] })) : [])];
        const first = p => p.v === '_predict' || p.v === '_at' ? p.code === 1 : !(q.dd && p === parts[0]) && p.code === (ovLev[p.v] || levelsOf(p.v))[0]; return { name: parts.map(p => p.f ? this.fvName(p.v, p.code + (first(p) ? 'bn' : '')) : p.v).join('#') || '_cons', parts, omit: '' }; });
      const pe = { cmd: 'margins', title: o.title, depvar: e.depvar, cols, b: Float64Array.from(results, q => q.m), V: V.map(r => Float64Array.from(r)), N: o.nObs, df_r: e.xt ? 0 : e.df_r, ll: NaN, ll0: NaN, rank: K, family: '', link: 'identity', sample: e.sample, w: e.w, wtype: e.wtype, vce: 'delta', vcetype: '', level: lvl, notes: [], head: [] };
      this._ceE = pe; this._ceLast = { kind: 'ce', cmd: 'margins' }; this._mgNativeL = this._ceLast; }
    let rm = ''; try { const ir = [this.ceRowsR({ ifs, inm }), subR], bad = ir.includes(null) || OL.some(q => q.k === 'noesample'); rm = bad ? '' : this.crMargins(e, Object.assign({}, o, { atSets, overCells, overVars, mterms, dvars, preds, mvars, df, lvl, ifR: inm ? '' : andR(ir[0], subR) })) || this.crMgNum(e, o); } catch (er) { rm = ''; }
    return this.ceDone(s, text, rm || '# in R: marginaleffects::' + (dvars.length ? 'avg_slopes()' : 'avg_predictions()') + ' averages the predictions of m over the rows (this one is not written out here)', o.title);
  }
  // the base level of a factor in the model (its b. column), else its lowest level
  ceBaseOf(e, v, levels) { const c = e.cols.find(q => q.parts && q.parts.length === 1 && q.parts[0].f && q.parts[0].v === v && q.omit === 'b'); return c ? c.parts[0].code : levels[0]; }
  // the legend of the at() values
  ceAtLegend(o) {
    const R = (x, n) => String(x).padStart(n), out = [];
    if (o.showAt && o.legend.some(a => a.some(L => L.length))) { const one = o.atSets.length === 1, wk = String(o.atSets.length).length, all = o.legend.flat(2), wn = Math.max(o.legendW || 0, ...all.map(l => l[0].length)), wv = Math.max(0, ...all.map(l => l[1] == null ? 0 : l[1].length));
      const ln = l => l[1] == null ? l[0].padEnd(wn) + '   (' + l[2] + ')' : l[0].padEnd(wn) + ' = ' + R(l[1], wv) + (l[2] ? ' (' + l[2] + ')' : '');
      o.legend.forEach((a, k) => { const pre = one ? 'At: ' : (k + 1 + '._at: ').padEnd(wk + 6), sp = ' '.repeat(pre.length), L = o.overVars.length ? a.flatMap((g, j) => [o.overVars.map((v, q) => this.fvName(v, o.overCells[j].c[q])).join('#'), ...g.map(l => '    ' + ln(l))]) : a[0].length ? a[0].map(ln) : ['(asobserved)']; L.forEach((t, j) => out.push((j ? sp : pre) + t)); }); }
    return out;
  }
  // margins' output, laid out as in the Stata 19 logs and the examples of [R] margins
  ceMarginsText(e, o) {
    const R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), st = o.df ? 't' : 'z', dyd = o.dvars.length > 0, ab = (x, w) => this.abbr(String(x), w);
    const allFixed = o.atSets.every(s2 => [...o.mvars.keys()].every(v => s2.over[v] !== undefined || s2.how[v] || (o.mterms.length > 0 && o.mterms.every(t => t.vars.includes(v))) || o.dlist.some(d => d && !d.c && d.v === v)));   // a continuous dydx() variable still varies over the rows ("Average"); a factor's levels are set
    const title = o.title = dyd ? (allFixed ? 'Conditional marginal effects' : 'Average marginal effects') : (allFixed ? 'Adjusted predictions' : 'Predictive margins');
    const vce = e.me && e.me.lin ? '' : e.mg && e.mg.vce || e.xt && e.vcetype || (/^Robust HC/.test(e.vcetype || '') ? e.vcetype : '') || { ols: 'OLS', conventional: 'Conventional', oim: 'OIM', eim: 'EIM', robust: 'Robust', cluster: 'Robust', linearized: 'Linearized', iid: 'IID', opg: 'OPG', twostep: 'Twostep', hc2: 'Robust HC2', hc3: 'Robust HC3' }[e.vce] || (e.xe ? e.vcetype : 'OIM'), P1 = o.preds;   // build .155: Panel-corrected after xtpcse
    // build .154: after svy the header counts the design: strata, PSUs, the population and the design df, and subpop()'s observations
    const sd = e.svy ? e.svyD : null, svH = () => { const l = [['Number of strata', this.fmtN(sd.L)], ['Number of PSUs', this.fmtN(sd.nP)]], r = [['Number of obs', this.fmtN(sd.N)], ['Population size', this.cePop(sd.pop)], ...(o.subN ? [['Subpop. no. obs', this.fmtN(o.subN)], ['Subpop. size', '.']] : []), ['Design df', this.fmtN(sd.df)]], lw = Math.max(...l.map(x => x[1].length)), rw = Math.max(6, ...r.map(x => x[1].length)); o.nObs = sd.N;
      return [title, '', ...r.map((x, i) => (i < 2 ? l[i][0].padEnd(17) + '= ' + R(l[i][1], lw) : i === r.length - 1 ? 'Model VCE: ' + vce : '').padEnd(60 - rw) + x[0].padEnd(16) + '= ' + R(x[1], rw)), '']; };
    const out = sd ? svH() : [title + ('Number of obs = ' + this.fmtN(o.nObs)).padStart(78 - title.length), ...(e.cmd === 'anova' || !vce ? [''] : ['Model VCE: ' + vce, ''])];
    if (P1.length > 1) P1.forEach((p, k) => out.push(R(k + 1, String(P1.length).length) + '._predict: ' + p.lab + ', predict(' + p.opt + ')')); else { const t = 'Expression: ' + P1[0].lab + ', predict(' + P1[0].opt + ')', k = t.length > 78 ? t.lastIndexOf(' ', 78) : -1; if (k > 12) out.push(t.slice(0, k), ' '.repeat(12) + t.slice(k + 1)); else out.push(t); }   // build .163
    if (dyd) out.push('dy/dx wrt: ' + (P1.length > 1 ? '' : ' ') + o.dlist.map(d => d.c ? d.v : this.fvName(d.v, d.L)).join(' '));
    if (o.overVars.length) out.push('Over:       ' + o.overVars.join(' '));
    // the at() legend: "At: x = v" for one set, "k._at: x = v" for several, the values right-aligned; by over() group when there is one
    out.push(...this.ceAtLegend(o));
    // build .154: the label column is one wider when a name or a level's label needs it, by the rule of the coefficient table
    const multiP = P1.length > 1, multiA = o.atSets.length > 1, labs = q => [...(multiP ? [String(q.pi + 1)] : []), ...(multiA ? [String(q.ai + 1)] : []), ...(q.oc ? o.overVars.map((v, k) => String(this.ceLevLab(v, q.oc[k]))) : []), ...(q.mt ? q.mt.vars.map((v, k) => String(this.ceLevLab(v, q.cell[k]))) : [])], namesOf = mt => [...(multiP ? ['_predict'] : []), ...(multiA ? ['_at'] : []), ...o.overVars, ...(mt ? mt.vars : [])];
    const long1 = t => t.length === 13 || (t.length > 13 && !t.includes('#')), W0 = o.results.some(q => { const l = labs(q); return (l.length === 1 && l[0].length > 11) || (l.length > 1 && this.ceIxLong(l)) || (l.length > 0 && long1(namesOf(q.mt).join('#'))) || (q.dd && (long1(q.dd.v) || (!q.dd.c && !l.length && String(this.ceLevLab(q.dd.v, q.dd.L)).length > 11))); }) ? 13 : 12, W = W0;
    const head = dyd ? '      dy/dx' : '     Margin', line = '-'.repeat(W + 66), sep = '-'.repeat(W + 1) + '+' + '-'.repeat(64), BL = ' '.repeat(W + 1) + '|', body = [], blank = () => { if (body.length && body[body.length - 1] !== BL && body[body.length - 1] !== sep) body.push(BL); };
    const row = (lab, q) => q.ne ? R(lab, W) + ' |' + R('.', 11) + '  (not estimable)' : q.om ? R(lab, W) + ' |' + R('0', 11) + '  (omitted)' : R(lab, W) + ' |' + R(G(q.m), 11) + R(G(q.se), 11) + R(Number.isFinite(q.t) ? q.t.toFixed(2) : '.', 9) + R(Number.isFinite(q.p) ? q.p.toFixed(3) : '.', 8) + R(G(q.lo), 13) + R(G(q.hi), 12);
    // a level's row label ends two spaces before the bar; cells are "1 2" when every part is a plain number, "Male#2" with a label
    const lrow = (l, q) => { const t = String(l); return row((t.length < W ? t : t.slice(0, W - 3) + '..') + ' ', q); }, crow = (lv, q, pad) => { if (lv.length < 2) { body.push(lrow(lv[0], q)); return; } const z = this.ceIxLab(lv, W, pad); body.push(...z.pre, row(z.lab.slice(0, -1), q)); };
    const headOf = names => { const ps = names.join('#').split('#'), t = ps.join('#'); if (t.length <= W) return [R(t, W) + ' |']; return [...ps.slice(0, -1).map(q => R(ab(q, W - 1) + '#', W + 1) + '|'), R(ab(ps[ps.length - 1], W), W) + ' |']; };
    const byTerm = list => { let k = 0; for (const mt of (o.mterms.length ? o.mterms : [null])) { const L = list.filter(q => q.mt === mt), nm = namesOf(mt); if (!nm.length) { L.forEach(q => body.push(row('_cons', q))); continue; } if (k++) blank(); body.push(...headOf(nm)); const pad = this.cePadW(L.map(labs)); L.forEach(q => crow(labs(q), q, pad)); } };
    if (!dyd) byTerm(o.results);
    else if (!namesOf(null).length && !o.mterms.length) { // one effect per variable or level: the rows of a coefficient table
      // build .156: lags stand under the name of their variable, as in a coefficient table (S6-lags:3)
      const lag = v => (mvarC(v) && this.ctSplit && this.ctSplit(v)) || null, mvarC = v => o.results.some(q => q.dd.v === v && q.dd.c), done = new Set();
      let after = false; for (const v of o.dvars) { const L = o.results.filter(q => q.dd.v === v); if (!L.length || done.has(v)) continue;
        if (L[0].dd.c) { const b0 = (lag(v) || { v }).v, G1 = o.dvars.filter(z => mvarC(z) && (lag(z) || { v: z }).v === b0);
          if (G1.some(z => lag(z))) { blank(); body.push(R(ab(b0, W), W) + ' |'); G1.forEach(z => { done.add(z); body.push(row(lag(z) ? lag(z).level : '--.', o.results.find(q => q.dd.v === z))); }); after = true; continue; }
          if (after === true) blank(); body.push(row(ab(v, W), L[0])); after = false; continue; }
        const l0 = String(this.ceLevLab(v, L[0].dd.L)); if (L.length === 1 && l0 === String(L[0].dd.L)) { if (after === true) blank(); body.push(row(ab(this.fvName(v, L[0].dd.L), W), L[0])); after = false; continue; }
        blank(); body.push(R(ab(v, W), W) + ' |'); L.forEach(q => body.push(lrow(this.ceLevLab(v, q.dd.L), q))); after = L.length > 1 ? true : 'one'; } }
    else for (const v of o.dvars) { // with at(), over(), several predictions or a marginlist: a part of the table for each variable or level
      const L = o.results.filter(q => q.dd.v === v); if (!L.length) continue; const eq = t => { if (body.length) body.push(sep); body.push(ab(t, W).padEnd(W) + ' |'); };
      if (L[0].dd.c) { eq(v); byTerm(L); continue; }
      eq(this.fvName(v, L[0].dd.base)); body[body.length - 1] += '  (base outcome)'; for (const c of [...new Set(L.map(q => q.dd.L))]) { eq(this.fvName(v, c)); byTerm(L.filter(q => q.dd.L === c)); } }
    const tail = dyd && o.dlist.some(d => !d.c) ? ['Note: dy/dx for factor levels is the discrete change from the base level.'] : []; if (e.mg && e.mg.few && P1.some(p => p.stat === 'pr') && e.mg.few()) tail.push(e.mg.few());
    return [...out, '', line, BL + '            Delta-method', BL + head + '   std. err.      ' + st + '    P>|' + st + '|     [' + o.lvl + '% conf. interval]', sep, ...body, line, ...tail].join('\n');
  }

  // ---------- marginsplot after margins ----------
  // build .153: marginsplot after any margins of one term or none: at() lists, a marginlist, over(), dydx(). Where the
  // Regression page fitted the model and can show the same margins, it opens there (step 7), set to these values; otherwise
  // the plot is drawn here and kept in the Plots pane. The first at() variable is the x axis, the others make the lines
  ceMarginsplot(s) {
    const G0 = this._mgData; if (!G0 || this._mgNativeL !== this._ceLast) return false;
    const { e, o } = G0, ci = this.cxTopComma(s), OL = this.ceOptList(ci >= 0 ? s.slice(ci + 1) : ''), q0 = v => String(v === true ? '' : v || '').trim().replace(/^"([\s\S]*)"$/, '$1'), pl = { ci: 'bars', draw: 'lp', title: '', xtitle: '', ytitle: '', ymin: '', ymax: '', ystep: '', xstep: '', legend: 'tr', yline: '' }, lost = []; let xd = '';
    for (const { k, v } of OL) { const t = q0(v), nl = String(v).match(/^\s*(-?[\d.]+)\s*\(\s*([\d.]+)\s*\)\s*(-?[\d.]+)\s*$/);
      if (k === 'noci') pl.ci = 'none'; else if (k === 'recastci' && /^rarea$/i.test(t)) pl.ci = 'band'; else if (k === 'recastci' && /^(rcap|rspike|rcapsym)$/i.test(t)) pl.ci = 'bars';
      else if (k === 'recast' && /^(scatter|sc|line|connected)$/i.test(t)) pl.draw = /^s/i.test(t) ? 'p' : /^l/i.test(t) ? 'l' : 'lp'; else if (k === 'title' || k === 'xtitle' || k === 'ytitle') pl[k] = t;
      else if (k === 'ylabel' && nl) { pl.ymin = nl[1]; pl.ystep = nl[2]; pl.ymax = nl[3]; } else if (k === 'xlabel' && nl && !(o.mterms.length === 1 && o.atSets.length === 1)) pl.xstep = nl[2];
      else if (k === 'legend' && /^off$/i.test(t)) pl.legend = 'none'; else if (k === 'legend' && /^pos(?:ition)?\(\s*(\d+)\s*\)(?:\s*ring\(\s*\d+\s*\))?$/i.test(t)) { const c = Number(t.match(/\d+/)[0]); pl.legend = /ring\(\s*0/.test(t) ? 'tr' : c >= 5 && c <= 7 ? 'bottom' : 'right'; }
      else if (k === 'ciopts' && /^(?:(?:f|l)?color\(\s*%\d+\s*\)\s*)+$/i.test(t)) { /* the band is drawn translucent */ } else if (k === 'plotopts' && /^m(?:symbol)?\(\s*(none|i)\s*\)$/i.test(t)) pl.draw = 'l'; else if (/^x(d(im(ension)?)?)?$/.test(k) && v !== true) xd = this.cxVarFind(t) || t;
      // build .155: yline(0), typed under nearly every plot of marginal effects, is drawn; options that only set a look or a name are named and left out
      else if (k === 'yline' && /^-?[\d.]+(\s+-?[\d.]+)*\s*(,.*)?$/.test(t)) { pl.yline = t.replace(/,.*$/, '').trim(); if (/,/.test(t)) lost.push('the style in yline()'); } else if (/^(scheme|graphregion|plotregion|bgcolor|name|xsize|ysize|aspect(ratio)?|scale)$/.test(k) && v !== true) lost.push(k + '()');
      else return this.ceFail('marginsplot, ' + k + (v === true ? '' : '(' + v + ')') + ' is not available here. The plot\'s other settings (colours, size, axes, legend) are on the Regression page, step 7 · Predictions. Nothing was run.'); }
    if (o.mterms.length > 1) return this.ceFail('marginsplot draws margins of one term at a time here:  margins ' + o.mterms[0].vars.join('#') + '  then marginsplot. Nothing was run.');
    const R0 = o.results.filter(q => !q.ne), S0 = o.atSets, keys = Object.keys(S0[0].over), same = S0.every(t => Object.keys(t.over).join() === keys.join() && JSON.stringify(t.how) === JSON.stringify(S0[0].how)), dims = [], num = x => this._E.numLab ? this._E.numLab(x) : String(x), lev = (v, c) => String(this.ceLevLab(v, c));
    // build .157: the contrasts of margins r.a bring their own dimensions: the comparisons and what they are kept apart by
    const cd = o.cdims; if (S0.length > 1 && same && !(cd && cd.atOp)) keys.filter(v => new Set(S0.map(t => t.over[v])).size > 1).forEach(v => dims.push({ n: v, cont: true, f: q => S0[q.ai].over[v], l: x => v + '=' + num(x) }));
    if (cd) dims.push(...cd); if (!cd && o.mterms.length) o.mterms[0].vars.forEach((v, k) => dims.push({ n: v, fac: true, f: q => q.cell[k], l: x => lev(v, x) }));
    if (!cd) o.overVars.forEach((v, k) => dims.push({ n: v, fac: true, f: q => q.oc[k], l: x => lev(v, x) }));
    if (S0.length > 1 && !same && !(cd && cd.atOp)) dims.push({ n: '_atopt', f: q => q.ai + 1, l: x => '_atoption=' + x }); if (o.preds.length > 1 && !(cd && cd.prOp)) dims.push({ n: /\bpredict\(/.test(G0.s) ? '_predict' : '_outcome', f: q => q.pi + 1, l: x => o.preds[x - 1].lab });
    if (o.dvars.length && o.dlist.length > 1) dims.push({ n: '_deriv', f: q => q.dd.c ? q.dd.v : this.fvName(q.dd.v, q.dd.L), l: x => String(x) });
    if (!dims.length || !R0.length) return this.ceFail('marginsplot has one margin to draw — give margins a factor variable or a list of values:  margins group   ·   margins, at(x=(10(10)50)). Nothing was run.');
    const xi = xd ? dims.findIndex(d => d.n === xd) : 0; if (xi < 0) return this.ceFail('marginsplot, xdimension(' + xd + '): the margins vary over ' + dims.map(d => d.n).join(' ') + '. Nothing was run.');
    const text = 'Variables that uniquely identify margins: ' + dims.map(d => d.n).join(' ') + (lost.length ? '\nnote: ' + lost.join(' ') + (lost.length > 1 ? ' are' : ' is') + ' not drawn here — the plot\'s look is set on the Regression page, step 7 · Predictions' : ''), X = dims[xi], rest = dims.filter(d => d !== X), S = this.state, noX = !xd;
    // the Regression page can show it: its own model, no other values set, at most two dimensions
    const fixed = keys.some(v => !dims.some(d => d.n === v)), pageOk = !cd && e.src === 'reg' && this.ceFromReg() === e && noX && !o.dvars.length && !o.overVars.length && !fixed && dims.length <= 2 && o.preds.length === 1 && !/\s(if|in)\s/.test(' ' + G0.s) && !/,.*\blevel\(/.test(G0.s) && dims.every(d => S.predictors.includes(d.n)) && S0.every(t => Object.values(t.how).every(h => h === 'mean')) && [0, o.mvars.size - dims.length].includes(Object.keys(S0[0].how).length) && (o.preds[0].stat === 'xb') === (e.cmd === 'regress') && o.preds[0].stat !== 'ir';
    if (pageOk) { const by = rest[0], vals = d => [...new Set(S0.map(t => t.over[d.n]))].join(' '), g = Object.assign({}, this.rgMg(), { x: X.n, by: by ? by.n : '', at: Object.keys(S0[0].how).length ? 'means' : 'avg', levels: null, from: '', to: '', every: '', mode: X.cont ? 'list' : 'step', list: X.cont ? vals(X) : '', byLevels: null, byMode: by && by.cont ? 'list' : 'auto', byList: by && by.cont ? vals(by) : '' }, e.family === 'ordinal' ? { cat: o.preds[0].outK } : {});
      this.pushLog({ t: 'stata', stata: s, r: '# see the plot', tbl: text, res: '' }); if (this.cpArm) this.cpArm('typed');
      this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ marginsplot — the plot is on the Regression page, step 7 · Predictions', tab: 'reg', rgStep: 7, rgModel: '', mgX: X.n, mgBy: by ? by.n : '', mgAt: g.at === 'means' ? 'means' : 'avg', rgMg: g, rgPlot: Object.assign({}, this.rgPl(), pl), mfMobile: 'analysis', menu: '', mfNav: '' }, () => { if (this.scrollToLabel) this.scrollToLabel('Margins plot'); }); return true; }
    const dy = o.dvars.length > 0, xs = [...new Set(R0.map(X.f))], lines = [...new Set(R0.map(q => rest.map(d => d.f(q)).join('\u0001')))];
    if (xs.length > 60 && !X.cont || lines.length > 12) return this.ceFail('marginsplot: ' + (lines.length > 12 ? lines.length + ' lines are' : xs.length + ' categories are') + ' too many to draw. Nothing was run.');
    const mg = { xCat: !X.cont, grid: X.cont ? xs.slice().sort((a, b) => a - b) : xs.map(x => X.l(x)), series: lines.map(k => { const L = R0.filter(q => rest.map(d => d.f(q)).join('\u0001') === k), pts = L.map(q => ({ x: X.cont ? X.f(q) : X.l(X.f(q)), y: q.m, plo: q.lo, phi: q.hi })); return { label: rest.map(d => d.l(d.f(L[0]))).join(', '), pts: X.cont ? pts.sort((a, b) => a.x - b.x) : pts }; }) };
    const what = o.preds.length === 1 ? o.preds[0].lab : 'Pr', term = cd ? ' of ' + cd.key : o.mterms.length ? ' of ' + o.mterms[0].vars.join('#') : dy ? ' of ' + o.dlist.map(d => d.c ? d.v : this.fvName(d.v, d.L)).join(' ') : '';
    if (!pl.title && !OL.some(q => q.k === 'title')) pl.title = o.title + term + (pl.ci === 'none' ? '' : ' with ' + o.lvl + '% CIs');
    const xl = i => (this._raw.labels || [])[this._raw.names.indexOf(i)] || i, el = this.rgMgSvg(mg, { pl: Object.assign({ pal: 'sendero', w: 720, h: 420 }, pl, pl.xtitle ? {} : { xtitle: xl(X.n) }), xName: '', byName: rest.length ? ' ' : '', bv: null, model: '', ylab: pl.ytitle || (dy ? 'Effects on ' + what : cd ? 'Contrasts of ' + what : what) });
    const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), KEEP = /^(viewBox|preserveAspectRatio|textLength|lengthAdjust|gradientUnits|gradientTransform)$/;
    const ser = n => { if (n == null || n === false || n === true) return ''; if (Array.isArray(n)) return n.map(ser).join(''); if (typeof n !== 'object') return esc(n); const tag = n.type || n.tag, P = n.props || {}, kids = P.children !== undefined ? P.children : n.children; return '<' + tag + Object.keys(P).filter(k => !/^(children|key|ref|style)$/.test(k) && P[k] != null).map(k => ' ' + (KEEP.test(k) || /-/.test(k) ? k : k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())) + '="' + esc(P[k]) + '"').join('') + '>' + ser(kids) + '</' + tag + '>'; };
    const xml = ser(el).replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"').replace(/ width="100%"/, ''), nm = 'marginsplot-' + (X.n + (rest.length ? '-by-' + rest.map(d => d.n).join('-') : '')), now = Date.now(), W = 720, H = 420, L = this._plots || (this._plots = []);
    const cmdS = [e.cmdline || '', G0.s, s].filter(Boolean).join('\n'), entry = { id: now + ':mgplot', key: 'mgplot', name: nm, title: this.plotTitle ? this.plotTitle('mgplot', nm) : nm, tab: 'Regression', src: { tab: 'reg', rgStep: 7 }, cmd: cmdS, cmdS, cmdR: '# marginaleffects::plot_predictions()', sg: '', w: W, h: H, xml, thumb: this.plotThumb ? this.plotThumb(xml) : '', at: now, charts: this.gmCharts ? this.gmCharts(S.view || {}) : '' };
    L.push(entry); this.pushLog({ t: 'stata', stata: s, r: '# marginaleffects::plot_predictions()', tbl: text, res: '' });
    const solo = !(this._cpBatch || this._cpInner > 0 || this._cqQuiet > 0); this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ marginsplot — the plot is in the Plots pane', plotN: L.length, plotCur: L.length - 1, ...(solo ? { mfPane: 'plots', mfDock: true, cpOpen: false, mfNav: '', menu: '' } : {}) });
    if (solo && this.flash) this.flash('marginsplot is in the Plots pane — Ctrl+K returns to the console'); return true;
  }

  // ---------- the models fitted in the console ----------
  // an option by Stata's abbreviation rule: the typed name is a prefix of the full one, at least min letters long
  ceOptGet(OL, full, min) { const o = OL.find(q => full.startsWith(q.k) && q.k.length >= (min || full.length)); return o ? o.v : undefined; }
  // the variable of a weight; Stata also takes an expression there, [pw=1/p]
  ceWtVar(x) { const v = x.trim(), f = this.cxVarFind(v); if (f) return f; throw new Error(/^[\p{L}_][\p{L}\p{N}_.]*$/u.test(v) ? 'variable ' + v + ' not found' : 'a weight is one variable here, not an expression. Make it first:  generate double wt = ' + v + '  and then type the weight as  wt'); }
  ceSpecOf(s) {
    let body = s.replace(/^\S+/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const inm = this.ceInMask(body); if (inm) body = body.replace(inm.text, ' ');
    let wt = '', wv = ''; const wm = body.match(/\[\s*(pw|aw|fw|iw|pweight|aweight|fweight|iweight|w|weight)\s*=\s*([^\]]+)\]/i);
    if (wm) { wt = /^w(eight)?$/i.test(wm[1]) ? '' : wm[1].slice(0, 1).toLowerCase() + 'w'; wv = this.ceWtVar(wm[2]); body = body.replace(wm[0], ' '); }
    let ifs = ''; const im = body.match(/(?:^|\s+)if\s+(.+)$/); if (im) { ifs = im[1]; body = body.slice(0, im.index); }
    if (/(^|\s)(if|in)\s*$/.test(body) || /[\[\]]/.test(body)) throw new Error('invalid syntax' + (/[\[\]]/.test(body) ? '\n(a weight is written  [aw = w])' : ''));   // build .155: an if, an in or a weight with nothing in it
    if (this.ctExpand) body = this.ctExpand(body);   // build .134: L(1/3).x, L.(x z)
    body = this.fvExpand(body);   // build .155: i.(a b), a##(b c.x), i2.x, cL.x
    return { toks: body.trim().split(/\s+/).filter(Boolean), ifs, inm, wt, wv, OL: this.ceOptList(opt), opt };
  }
  // the estimation sample and design: { dep, y, cols (Stata order, _cons last), est (indices of the estimated columns),
  // rows, X (one row per estimation row, the estimated columns), w, off, notes }
  ceDesign(sp, o) {
    const dep = (this.ctRef && /^(?:[LFDS]\d*)+\.[A-Za-z_]\w*$/i.test(sp.toks[0]) ? this.ctRef(sp.toks[0]) : this.cxVarFind(sp.toks[0])); if (!dep) throw new Error('variable ' + sp.toks[0] + ' not found');
    const terms = this.ceParseTerms(sp.toks.slice(1)), N0 = this._raw.n, mk = this.ceIfMask(sp.ifs, this.ceLastSample(sp.ifs)); if (sp.inm) for (let i = 0; i < N0; i++) mk[i] &= sp.inm.mk[i]; if (sp.keep) for (let i = 0; i < N0; i++) mk[i] &= sp.keep.mk[i]; if (sp.svy) for (let i = 0; i < N0; i++) mk[i] &= sp.svy.DS[i] & (sp.svy.mem ? sp.svy.mem[i] : 1);
    const y = o.ycodes ? this.ceFac(dep).a : this.ceNumA(dep);
    let w = null; if (sp.wv) { const a = this.ceNumA(sp.wv); w = new Float64Array(N0); for (let i = 0; i < N0; i++) { const v = a[i]; w[i] = Number.isFinite(v) && v > 0 ? v : NaN; if (!mk[i]) continue; if (sp.wt === 'fw' && Number.isFinite(w[i]) && w[i] !== Math.round(w[i])) throw new Error('may not use noninteger frequency weights'); if (Number.isFinite(v) && v < 0) throw new Error('negative weights encountered'); } }
    const extra = (o.extra || []).map(a => a);
    { const vo = String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim(), clO = this.ceOptGet(sp.OL, 'cluster', 2), vm = vo.match(/^cl(?:u(?:s(?:t(?:e(?:r)?)?)?)?)?\s+(.+)$/i), names = vm ? vm[1].trim().split(/\s+/) : clO !== undefined && clO !== true ? String(clO).trim().split(/\s+/) : [];
      for (const v of names) { const r = this.cxVarFind(v); if (!r) throw new Error('variable ' + v + ' not found'); extra.push(this.ceFac(r).a); } }
    const sample = new Uint8Array(N0);
    for (let i = 0; i < N0; i++) {
      if (!mk[i] || !this.ceOk(y[i]) || (typeof y[i] === 'number' && !Number.isFinite(y[i])) || (w && !Number.isFinite(w[i]))) continue;
      let ok = true; for (const t of terms) { for (const p of t.parts) { const x = p.f ? this.ceFac(p.v).a[i] : this.ceNumA(p.v)[i]; if (!this.ceOk(x) || (typeof x === 'number' && !Number.isFinite(x))) { ok = false; break; } } if (!ok) break; }
      if (ok) for (const a of extra) { const x = a[i]; if (!this.ceOk(x) || (typeof x === 'number' && !Number.isFinite(x))) { ok = false; break; } }
      if (ok) sample[i] = 1;
    }
    const nS = sample.reduce((t, v) => t + v, 0); if (!nS) throw new Error('no observations');
    const { cols } = this.ceColumns(terms, sample, w);   // build .154: ib(freq). counts the weights, as Stata does
    if (o.cons !== false) cols.push({ name: '_cons', parts: [], omit: '' });
    // collinearity, as Stata's _rmcoll: the constant first, then the terms in order; a column in the span of earlier
    // ones is omitted ("note: x omitted because of collinearity")
    const rows = []; for (let i = 0; i < N0; i++) if (sample[i]) rows.push(i);
    const cand = cols.map((c, j) => j).filter(j => !cols[j].omit), ordC = o.cons === false && o.cutCons ? [-1, ...cand] : [...cand.filter(j => !cols[j].parts.length), ...cand.filter(j => cols[j].parts.length)];
    // build .156: a cell of an interaction that holds no row of the sample: "identifies no observations", and (empty) in the table
    const notes = this.ceEmpty(cols, rows);
    const nears = [], cand2 = ordC.filter(j => j < 0 || !cols[j].omit), al = o.rm ? this.ceRmcoll(cand2, cols, rows, w) : this.ceSpan(cand2, cols, rows, w); let near = '';
    for (const a of al) { const j = cand2[a]; if (j < 0) continue; cols[j].omit = 'o'; notes.push('note: ' + cols[j].name + ' omitted because of collinearity.'); if (al.near && al.near.includes(a)) { cols[j].near = true; nears.push(cols[j].name); } if (cols[j].near && !near) near = this.ceNearHint(cols[j], rows, cols); }
    if (near) notes.push(near);
    cols.forEach(c => { if (c.omit === 'o' && c.parts.length) c.name = this.fvOname(c.name); });
    const est = cols.map((c, j) => j).filter(j => !cols[j].omit);
    const X = rows.map(i => Float64Array.from(est, j => this.ceColVal(cols[j], i)));
    const yv = Float64Array.from(rows, i => Number(y[i])), wv = w ? Float64Array.from(rows, i => w[i]) : null;
    return { dep, terms, cols, est, rows, X, y: yv, yraw: y, w: wv, wfull: w, sample, notes, nS, near: nears };
  }
  // the columns (their places in js) that repeat earlier ones; j < 0 is the constant
  ceSpan(js, cols, rows, w) { const qr = this._E.lsqQR(js.length); for (const i of rows) qr.add(js.map(j => j < 0 ? 1 : this.ceColVal(cols[j], i)), 0, w ? w[i] : 1); return qr.solve(1e-9).aliased || []; }
  // build .157: _rmcoll, which logit, probit, poisson, xtreg re, xtlogit and Stata's other models by maximum likelihood or GLS run first. A
  // column goes when what the earlier ones leave of it is less than 1e-9 of its sum of squares, the mean not taken out (1e-9 is the tolerance of
  // Stata's matrix inversion: W. Gould, Statalist, 9 July 2003). Part 7 of the check pack settled it: 9.7e-10 goes and 1.3e-9 stays, in 14
  // commands, whatever share of the variance is left. So a year and its square lose the square over 41 years or fewer around 2000, and
  // i.treated##c.year keeps its slope. near: the ones regress would have kept
  ceRmcoll(js, cols, rows, w) {
    const cons = js.some(j => j < 0 || !cols[j].parts.length), n = rows.length, out = [], near = [], Q = []; let sw = 0; const wi = rows.map(i => { const v = w ? w[i] : 1; sw += v; return Math.sqrt(v); });
    js.forEach((j, a) => {
      if (j < 0 || !cols[j].parts.length) return; const v = new Float64Array(n); let m = 0, s0 = 0; rows.forEach((i, r) => { v[r] = this.ceColVal(cols[j], i); m += wi[r] * wi[r] * v[r]; }); m = cons ? m / sw : 0;
      let raw = 0; for (let r = 0; r < n; r++) { raw += (v[r] * wi[r]) ** 2; v[r] = (v[r] - m) * wi[r]; s0 += v[r] * v[r]; }
      if (!(s0 > 1e-18 * raw)) { out.push(a); return; }
      for (let g = 0; g < 2; g++) for (const q of Q) { let t = 0; for (let r = 0; r < n; r++) t += q[r] * v[r]; for (let r = 0; r < n; r++) v[r] -= t * q[r]; }
      let s = 0; for (let r = 0; r < n; r++) s += v[r] * v[r];
      if (!(s > 1e-9 * raw)) { out.push(a); if (s > 1e-18 * raw && s > 1e-12 * s0) near.push(a); return; }
      s = Math.sqrt(s); for (let r = 0; r < n; r++) v[r] /= s; Q.push(v);
    });
    out.near = near; return out;
  }
  // a line of the calculator's own under Stata's note: how to keep a square or a product that is nearly collinear. A square made by hand
  // (generate year2 = year^2) is recognized
  ceNearHint(c, rows, cols) {
    const mean = x => { let m = 0; const a = this.ceNumA(x); for (const i of rows) m += a[i]; return m / rows.length; }, far = x => { if (!/^\w+$/.test(x)) return false; const a = this.ceNumA(x), m = mean(x); let s = 0; for (const i of rows) s += (a[i] - m) ** 2; return s > 0 && Math.abs(m) > 5 * Math.sqrt(s / rows.length); };
    let v = '', k = 0; if (c.parts.length > 1) v = [...new Set(c.parts.filter(p => !p.f).map(p => p.v))].find(far) || '';
    else { const x = this.ceNumA(c.parts[0].v), ps = [...new Set((cols || []).filter(q => q !== c && q.parts.length === 1 && !q.parts[0].f).map(q => q.parts[0].v))]; for (const u of ps) { const a = this.ceNumA(u); k = [2, 3].find(e => rows.every(i => Math.abs(x[i] - a[i] ** e) <= 1e-6 * Math.abs(x[i]))) || 0; if (k && far(u)) { v = u; break; } } }
    const wrap = s => { const L = ['      (']; for (const w of s.split(' ')) { const l = L[L.length - 1]; if ((l + ' ' + w).length > 78) L.push('       ' + w); else L[L.length - 1] = /\($/.test(l) ? l + w : l + ' ' + w; } return L.join('\n'); };
    if (!v) return wrap('it is nearly the same as the terms before it together; regress keeps such a term, this command does not') + ')';
    const m = Number(mean(v).toPrecision(4)), t = this._raw.names.includes('t') ? v + '_c' : 't', x = c.parts[0].v;
    return wrap(v + ' is far from 0, so its ' + (k === 2 ? 'square' : k === 3 ? 'cube' : 'square or product') + ' nearly repeats it. To keep both, centre ' + v + ' first:')
      + '\n           generate ' + t + ' = ' + v + ' - ' + (m < 0 ? '(' + m + ')' : m) + (k ? '\n           generate ' + t + k + ' = ' + t + '^' + k : '') + '\n' + wrap('and use ' + t + (k ? ' and ' + t + k : '') + ' in place of ' + v + (k ? ' and ' + x : '')).replace('(', ' ') + ')';
  }
  // the cells without a row: marked in cols; returns Stata's notes
  ceEmpty(cols, rows) {
    const notes = []; for (const c of cols) { if (c.omit || c.parts.length < 2 || !c.parts.some(p => p.f)) continue; const F = c.parts.filter(p => p.f).map(p => [this.ceFac(p.v).a, p.code]); if (F.length < 2 || rows.some(i => F.every(([a, k]) => a[i] === k))) continue;
      c.omit = 'o'; c.empty = true; notes.push('note: ' + c.name + ' identifies no observations in the sample.'); }
    return notes;
  }
  // Stata's rule for a binary outcome: an indicator whose rows (x = 1) all fail or all succeed predicts perfectly —
  // those rows leave the sample and the indicator is omitted ("note: 1.repair != 0 predicts failure perfectly")
  cePerfect(D) {
    // build .161: the base level too: its rows leave, it is shown as empty, and with a constant the last level left is collinear
    const drop = (keep, hit) => { D.rows.forEach((i, r) => { if (!keep[r]) D.sample[i] = 0; }); D.rows = D.rows.filter((_, r) => keep[r]); D.y = D.y.filter((_, r) => keep[r]); if (D.w) D.w = D.w.filter((_, r) => keep[r]); D.X = D.X.filter((_, r) => keep[r]); if (hit >= 0) D.X = D.X.map(x => Float64Array.from(x.filter((_, q) => q !== hit))); };
    const gone = [], alone = v => !D.cols.some(c => c.parts && c.parts.length > 1 && c.parts.some(p => p.v === v));
    for (const c of D.cols) { if (c.omit !== 'b' || !c.parts || c.parts.length !== 1 || !c.parts[0].f || !alone(c.parts[0].v)) continue; const p = c.parts[0], a = this.ceFac(p.v).a, on = D.rows.map(i => a[i] === p.code), ys = D.y.filter((_, r) => on[r]).map(v => (v ? 1 : 0)), nm = this.fvName(p.v, p.code); if (!ys.length || ys.length === D.y.length || ys.some(v => v !== ys[0])) continue;
      D.notes.push('note: ' + nm + ' != 0 predicts ' + (ys[0] ? 'success' : 'failure') + ' perfectly;', '      ' + nm + ' omitted and ' + this.fmtN(ys.length) + ' obs not used.'); drop(on.map(v => !v), -1); c.name = nm; c.omit = 'o'; c.empty = true; (D.rules = D.rules || []).push({ col: c, y: ys[0], lev: 1 }); gone.push(p.v); }
    this.cePerfectX(D);
    if (D.cols.some((c, j) => !c.parts.length && D.est.includes(j))) for (const v of gone) { let hit = -1; D.est.forEach((j, a) => { const c = D.cols[j]; if (c.parts.length === 1 && c.parts[0].v === v) hit = a; }); if (hit < 0) continue; const c = D.cols[D.est[hit]]; D.notes.push('', 'note: ' + c.name + ' omitted because of collinearity.'); D.X = D.X.map(x => Float64Array.from(x.filter((_, q) => q !== hit))); c.omit = 'o'; D.est.splice(hit, 1); }
  }
  cePerfectX(D) {
    for (let pass = 0; pass < 50; pass++) {
      let hit = -1, y1 = 0, cnt = 0, lev = 1;
      for (let a = 0; a < D.est.length && hit < 0; a++) { const c = D.cols[D.est[a]]; if (!c.parts.length) continue;
        let bin = true, first = null, same = true, k = 0, f0 = null, same0 = true, k0 = 0; for (let r = 0; r < D.X.length; r++) { const x = D.X[r][a]; if (x !== 0 && x !== 1) { bin = false; break; } const yy = D.y[r] ? 1 : 0; if (x === 1) { k++; if (first === null) first = yy; else if (yy !== first) same = false; } else { k0++; if (f0 === null) f0 = yy; else if (yy !== f0) same0 = false; } }
        if (bin && k && same && k < D.X.length) { hit = a; y1 = first; cnt = k; lev = 1; }
        else if (bin && k0 && same0 && k0 < D.X.length) { hit = a; y1 = f0; cnt = k0; lev = 0; } }   // build .133: the 0 rows too ("x == 0 predicts failure perfectly")
      if (hit < 0) return;
      const c = D.cols[D.est[hit]], keep = D.X.map(x => x[hit] !== lev);
      D.notes.push('note: ' + c.name + (lev ? ' != 0' : ' == 0') + ' predicts ' + (y1 ? 'success' : 'failure') + ' perfectly;', '      ' + c.name + ' omitted and ' + this.fmtN(cnt) + ' obs not used.');
      D.rows.forEach((i, r) => { if (!keep[r]) D.sample[i] = 0; });
      D.rows = D.rows.filter((_, r) => keep[r]); D.y = D.y.filter((_, r) => keep[r]); if (D.w) D.w = D.w.filter((_, r) => keep[r]);
      D.X = D.X.filter((_, r) => keep[r]).map(x => Float64Array.from(x.filter((_, q) => q !== hit)));
      c.omit = 'o'; c.empty = true; c.gone = lev === 1; D.est.splice(hit, 1); (D.rules = D.rules || []).push({ col: c, y: y1, lev });
    }
  }
  // the clusters of each row of the estimation sample (codes), for one or several cluster variables
  ceClusters(names, rows) { return names.map(v => { const a = this.ceFac(v).a; return rows.map(i => a[i]); }); }
  // the sandwich (meat): scores s_i (per estimation row), clustered by keys; returns Σ_g u_g u_g' and the cluster count
  ceMeat(S, keys) {
    const k = S[0].length, M = Array.from({ length: k }, () => new Float64Array(k));
    const add = u => { for (let a = 0; a < k; a++) { if (!u[a]) continue; for (let b2 = 0; b2 < k; b2++) M[a][b2] += u[a] * u[b2]; } };
    if (!keys) { S.forEach(add); return { M, G: S.length }; }
    const sums = new Map(); S.forEach((s2, i) => { const kk = keys[i]; let u = sums.get(kk); if (!u) sums.set(kk, u = new Float64Array(k)); for (let a = 0; a < k; a++) u[a] += s2[a]; });
    for (const u of sums.values()) add(u); return { M, G: sums.size };
  }
  ceSand(B, M, c) { const k = B.length, T = B.map(r => Float64Array.from({ length: k }, (_, j) => { let t = 0; for (let a = 0; a < k; a++) t += r[a] * M[a][j]; return t; })); return T.map(r => Float64Array.from({ length: k }, (_, j) => { let t = 0; for (let a = 0; a < k; a++) t += r[a] * B[a][j]; return t * c; })); }
  // Newton's method for a log likelihood f(θ) → { ll, g, H? } (H omitted: the Hessian is taken numerically from the
  // gradient); step halving keeps the log likelihood from falling; converges to the exact maximum (relative 1e-12)
  ceNumHess(f, th) {
    const k = th.length, H = Array.from({ length: k }, () => new Float64Array(k));
    for (let j = 0; j < k; j++) { const h = 1e-5 * (1 + Math.abs(th[j])), tp = Float64Array.from(th), tm = Float64Array.from(th); tp[j] += h; tm[j] -= h; const gp = f(tp, false).g, gm = f(tm, false).g; for (let a = 0; a < k; a++) H[a][j] = (gp[a] - gm[a]) / (2 * h); }
    for (let a = 0; a < k; a++) for (let b2 = 0; b2 < a; b2++) { const m = (H[a][b2] + H[b2][a]) / 2; H[a][b2] = m; H[b2][a] = m; }
    return H;
  }
  // flat(th): build .152 — where the maximum lies at the edge (alpha going to 0), each step gains next to nothing without end; the caller says where that may count as the end
  ceNewton(f, th0, maxit, flat) {
    let th = Float64Array.from(th0), cur = f(th, true), conv = false, it = 0;
    if (!Number.isFinite(cur.ll)) throw new Error('the starting values give a log likelihood that is not finite');
    for (; it < (maxit || 300); it++) {
      const H = cur.H || this.ceNumHess(f, th), iv = this.ceInvsym(H.map(r => Array.from(r, v => -v)));
      const k = th.length, step = new Float64Array(k); for (let a = 0; a < k; a++) { let t = 0; for (let b2 = 0; b2 < k; b2++) t += iv.inv[a][b2] * cur.g[b2]; step[a] = t; }
      if (iv.rank < k) { for (let a = 0; a < k; a++) if (!iv.on[a]) step[a] = 1e-3 * Math.sign(cur.g[a] || 0); }
      let lam = 1, nxt = null, t2 = null;
      for (let h = 0; h < 60; h++) { t2 = th.map((v, j) => v + lam * step[j]); const q = f(t2, true); if (Number.isFinite(q.ll) && q.ll >= cur.ll - 1e-12 * (1 + Math.abs(cur.ll))) { nxt = q; break; } lam /= 2; }
      if (!nxt) { conv = Math.max(...cur.g.map(Math.abs)) < 1e-6 * (1 + Math.abs(cur.ll)); break; }
      const big = Math.max(0, ...step.map((d, j) => Math.abs(lam * d) / (1 + Math.abs(t2[j])))), dll = nxt.ll - cur.ll;
      th = t2; cur = nxt;
      if (big < 1e-11 || (dll >= 0 && dll < 1e-15 * (1 + Math.abs(cur.ll)) && big < 1e-7) || (flat && Math.abs(dll) < 1e-9 * (1 + Math.abs(cur.ll)) && flat(th))) { conv = true; break; }
    }
    const H = cur.H || this.ceNumHess(f, th);
    return { th, ll: cur.ll, g: cur.g, H, conv, it };
  }
  // ln p and ln(1 - p) of a binary model's link, kept accurate in the tails
  ceLogP(link, eta) {
    if (link === 'logit') return [-Math.log1p(Math.exp(-eta)), -Math.log1p(Math.exp(eta))];
    if (link === 'probit') return [this.tbLnPhi(eta), this.tbLnPhi(-eta)];
    if (link === 'cloglog') { const ee = Math.exp(Math.min(700, eta)); return [ee < 1e-12 ? eta : Math.log(-Math.expm1(-ee)), -ee]; }
    if (link === 'loglog') { const q = this.ceLogP('cloglog', -eta); return [q[1], q[0]]; }
    const p = this.ceLinkF(link)(eta)[0]; return [Math.log(p), Math.log1p(-p)];
  }
  // the first and second derivatives, by the predictor, of y ln p + (m - y) ln(1 - p), and minus the expected information: exact in the tails, where p is
  // 1 to sixteen digits (build .162: a large offset with cloglog). r = c / (e^c - 1) with c = e^eta
  ceBinD(link, eta, y, m, F) {
    if (F && F[0] > 1e-9 && F[0] < 1 - 1e-9) { const p = F[0], a = y / p - (m - y) / (1 - p), b = -y / (p * p) - (m - y) / ((1 - p) * (1 - p)); return [a * F[1], b * F[1] * F[1] + a * F[2], -m * F[1] * F[1] / (p * (1 - p))]; }   // away from the tails: by the link's own derivatives F
    if (link === 'loglog') { const q = this.ceBinD('cloglog', -eta, m - y, m); return [-q[0], q[1], q[2]]; }
    if (link === 'cloglog') { const c = Math.exp(Math.min(700, eta)), r = c < 1e-12 ? 1 : c / Math.expm1(c); return [y * r - (m - y) * c, y * r * (1 - c - r) - (m - y) * c, -m * c * r]; }
    if (link === 'logit') { const p = 1 / (1 + Math.exp(-eta)), q = 1 / (1 + Math.exp(eta)); return [y * q - (m - y) * p, -m * p * q, -m * p * q]; }
    const R = z => { const l = this.tbLnPhi(z); return Math.exp(-0.5 * z * z - 0.9189385332046728 - l); }, a = R(eta), b = R(-eta); return [y * a - (m - y) * b, -y * a * (eta + a) - (m - y) * b * (b - eta), -m * a * b];
  }
  // a generalized linear model's log likelihood, score and observed (or expected) information at θ
  ceGlmF(D, fam, link, pw, nt, off, eim, k0) {
    const lf = this.ceLinkF(link, pw), X = D.X, y = D.y, w = D.w, n = X.length, k = X[0] ? X[0].length : 0, me = this;
    const varF = mu => fam === 'binomial' ? null : fam === 'poisson' ? mu : fam === 'nbinomial' ? mu + k0 * mu * mu : fam === 'gamma' ? mu * mu : fam === 'igaussian' ? mu * mu * mu : 1;
    const varD = mu => fam === 'poisson' ? 1 : fam === 'nbinomial' ? 1 + 2 * k0 * mu : fam === 'gamma' ? 2 * mu : fam === 'igaussian' ? 3 * mu * mu : 0;
    return (th, wantH) => {
      let ll = 0; const g = new Float64Array(k), H = wantH ? Array.from({ length: k }, () => new Float64Array(k)) : null;
      for (let i = 0; i < n; i++) {
        const x = X[i]; let eta = off ? off[i] : 0; for (let j = 0; j < k; j++) eta += x[j] * th[j];
        const wi = w ? w[i] : 1, yi = y[i]; let s, h;
        if (fam === 'binomial') {
          const m = nt ? nt[i] : 1, lp = me.ceLogP(link, eta);
          ll += wi * ((m > 1 ? me.ceLgam(m + 1) - me.ceLgam(yi + 1) - me.ceLgam(m - yi + 1) : 0) + (yi > 0 ? yi * lp[0] : 0) + (m - yi > 0 ? (m - yi) * lp[1] : 0));
          const d = me.ceBinD(link, eta, yi, m, lf(eta)); s = wi * d[0]; h = wi * d[eim ? 2 : 1];
        } else {
          const F = lf(eta), mu = F[0], V = varF(mu), r = yi - mu;
          if (fam === 'poisson') ll += wi * (yi * (link === 'log' ? eta : Math.log(mu)) - mu - me.ceLgam(yi + 1));
          else if (fam === 'nbinomial') ll += wi * (me.ceLgam(yi + 1 / k0) - me.ceLgam(yi + 1) - me.ceLgam(1 / k0) + yi * Math.log(k0 * mu / (1 + k0 * mu)) - Math.log(1 + k0 * mu) / k0);
          else ll += wi * (-0.5 * r * r / V);   // the quasi log likelihood (the scale enters afterwards)
          s = wi * r * F[1] / V; h = eim ? -wi * F[1] * F[1] / V : wi * (-F[1] * F[1] / V + r * (F[2] / V - F[1] * F[1] * varD(mu) / (V * V)));
        }
        for (let j = 0; j < k; j++) { g[j] += s * x[j]; if (H && x[j]) { const hx = h * x[j], Hj = H[j]; for (let q = 0; q <= j; q++) Hj[q] += hx * x[q]; } }
      }
      if (H) for (let j = 0; j < k; j++) for (let q = 0; q < j; q++) H[q][j] = H[j][q];
      return { ll, g, H };
    };
  }
  // fit a GLM: start from iteratively reweighted least squares, finish with Newton (observed information); returns
  // { b, ll, mu (per row), conv }
  ceGlmFit(D, fam, link, pw, nt, off, k0) {
    const X = D.X, y = D.y, n = X.length, k = X[0] ? X[0].length : 0, lf = this.ceLinkF(link, pw);
    if (!k) return { b: new Float64Array(0), conv: true };
    const O = this.xtOrth(X); if (O.on) { const r = this.ceGlmFit({ ...D, X: O.X }, fam, link, pw, nt, off, k0), b = O.back(r.b), f = this.ceGlmF(D, fam, link, pw, nt, off, false, k0), q = f(b, true); return { b, ll: r.ll, H: q.H, g: q.g, conv: r.conv, f }; }   // build .155
    // IRLS from μ0 = (y + ȳ)/2 (binomial: (y + 0.5)/(n + 1)), a few steps, as a start
    let ybar = 0, sw = 0; for (let i = 0; i < n; i++) { const wi = D.w ? D.w[i] : 1; ybar += wi * y[i] / (nt ? nt[i] : 1); sw += wi; } ybar /= sw;
    const ginv = mu => link === 'identity' ? mu : link === 'log' ? Math.log(mu) : link === 'logit' ? Math.log(mu / (1 - mu)) : link === 'probit' ? this.ceQnorm(mu) : link === 'cloglog' ? Math.log(-Math.log(1 - mu)) : link === 'loglog' ? -Math.log(-Math.log(mu)) : link === 'power' ? Math.pow(mu, pw) : mu;
    let eta = Float64Array.from(y, (v, i) => { const m = nt ? nt[i] : 1; let mu = fam === 'binomial' ? (v + 0.5) / (m + 1) : fam === 'poisson' || fam === 'nbinomial' ? (v + ybar) / 2 + 0.1 : (v + ybar) / 2; if (fam !== 'binomial' && link !== 'identity' && !(mu > 0)) mu = Math.max(0.1, ybar); return ginv(mu) - (off ? off[i] : 0); });
    let b = new Float64Array(k);
    for (let it = 0; it < 12; it++) {
      const qr = this._E.lsqQR(k);
      for (let i = 0; i < n; i++) { const F = lf(eta[i] + (off ? off[i] : 0)), m = nt ? nt[i] : 1, mu = (fam === 'binomial' ? m : 1) * F[0], d = (fam === 'binomial' ? m : 1) * F[1], V = fam === 'binomial' ? mu * (1 - mu / m) : fam === 'poisson' ? mu : fam === 'nbinomial' ? mu + k0 * mu * mu : fam === 'gamma' ? mu * mu : fam === 'igaussian' ? mu * mu * mu : 1;
        if (!(d !== 0) || !(V > 0)) continue; const z = eta[i] + (y[i] - mu) / d, wz = (D.w ? D.w[i] : 1) * d * d / V; qr.add(X[i], z, wz); }
      const sol = qr.solve(); if (!sol || !sol.b || sol.b.some(v => !Number.isFinite(v))) break; b = Float64Array.from(sol.b);
      for (let i = 0; i < n; i++) { let t = 0; for (let j = 0; j < k; j++) t += X[i][j] * b[j]; eta[i] = t; }
    }
    const f = this.ceGlmF(D, fam, link, pw, nt, off, false, k0); if (fam === 'binomial') { const z = new Float64Array(k), l = f(b, false).ll; if (!(l >= f(z, false).ll)) b = z; }   // a start worse than 0 (a large offset)
    const r = this.ceNewton(f, b, 300); if (r.conv && r.H && r.g) { const iv = this.ceInvsym(r.H.map(q => Array.from(q, v => -v))).inv; let t = 0; for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) t += r.g[a] * iv[a][c] * r.g[c]; if (Math.abs(t) > 1e-3 || r.H.every((q, j) => q[j] === 0)) r.conv = false; }   // build .163: huge offsets, where every probability is 0 or 1
    return { b: r.th, ll: r.ll, H: r.H, g: r.g, conv: r.conv, f };
  }
  ceQnorm(p) { // the normal quantile (Acklam's algorithm, refined by one Halley step)
    if (!(p > 0 && p < 1)) return p <= 0 ? -Infinity : Infinity;
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155211639], c = [-7.784894002430293e-3, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [7.784695709041462e-3, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    let x; if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p > 1 - 0.02425) { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else { const q = p - 0.5, r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    const e = this.cePhi(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2); return x - u / (1 + x * u / 2);
  }
  // the variance of the estimates: OIM / EIM (minus the inverse information), robust, clustered (one or several
  // variables, Cameron–Gelbach–Miller) or OPG; returns { V, vce, vcetype, G (cluster counts), df_r adjustment }
  ceVce(o) {
    // build .155: predictors that nearly repeat one another (year, its square and the constant): the information and the scores in orthogonal
    // columns, and the variance brought back (xtOrth, src/console-xt.js); hq(rows): the information of the model with those rows as its design
    if (o.hq) { const O = o.O || this.xtOrth(o.X || o.D.X); if (O.on) { const r = this.ceVce({ ...o, hq: null, bread: null, info: o.hq(O.X, O), scores: o.scores.map(u => O.row(u)), inner: true }); if (r.G && r.G.length > 1) { const f = this.cePsd(r.V); r.V = O.var(r.V); if (f) { const g = this.cePsd(r.V); r.pos = f.pos; r.V = g ? g.V : r.V; r.lost = !g || g.lost; } } else r.V = O.var(r.V); if (r.B) r.B = O.var(r.B); if (r.srs) r.srs = o.sp.svy.srs = O.var(r.srs); return r; } }
    const { info, scores, sp, D, kind, n } = o, k = info.length, iv = o.bread ? { inv: o.bread, rank: k, on: new Array(k).fill(true) } : this.ceInvsym(info);
    if (sp.svy) { const D0 = sp.svy.D0 = this.ceSvyDesign(sp.svy, D.rows), srs = sp.svy.srs = this.ceSand(iv.inv, this.ceSrsMeat(D0, D.rows, scores, sp.svy.wA), 1); return { V: this.ceSand(iv.inv, this.ceSvyMeat(D0, D.rows, scores), 1), srs, B: iv.inv, vce: 'linearized', vcetype: 'Linearized', G: null, clv: null, rank: iv.rank, on: iv.on }; }   // build .153
    const B = iv.inv; let V = B, vt = { oim: 'OIM', eim: 'EIM', ols: '' }[kind] || '', vce = kind, G = null, clv = null;
    const vo = String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim(), rob = this.ceOptGet(sp.OL, 'robust', 1) === true || /^r(o(b(u(s(t)?)?)?)?)?$/i.test(vo) || sp.wt === 'pw';
    const clO = this.ceOptGet(sp.OL, 'cluster', 2); let cl = clO !== undefined && clO !== true ? String(clO).trim().split(/\s+/) : null;
    const vm = vo.match(/^cl(?:u(?:s(?:t(?:e(?:r)?)?)?)?)?\s+(.+)$/i); if (vm) cl = vm[1].trim().split(/\s+/);
    // build .158: a frequency weight is that many rows: the weight times u'u, not its square ([P] _robust)
    const each = () => (sp.wt === 'fw' && D && D.w ? scores.map((u, i) => (D.w[i] > 0 ? Float64Array.from(u, v => v / Math.sqrt(D.w[i])) : u)) : scores);
    if (/^opg$/i.test(vo)) { const M = this.ceMeat(each(), null).M; V = this.ceInvsym(M).inv; if (o.opgFactor) V = V.map(r => r.map(v => v * o.opgFactor)); vt = 'OPG'; vce = 'opg'; }
    else if (cl) {
      clv = cl.map(v => { const r = this.cxVarFind(v); if (!r) throw new Error('variable ' + v + ' not found'); return r; });
      const keysOf = cs => { const arrs = this.ceClusters(cs, D.rows); return D.rows.map((_, i) => arrs.map(a => a[i]).join('\u0001')); };
      const one = this.ceClusters(clv, D.rows);
      if (one.some(a => a.some(x => !this.ceOk(x)))) throw new Error('missing values in the cluster variable');
      G = clv.map(v => new Set(this.ceClusters([v], D.rows)[0]).size);
      V = Array.from({ length: k }, () => new Float64Array(k)); const m = clv.length;
      for (let mk = 1; mk < (1 << m); mk++) { const S = clv.filter((_, j) => mk & (1 << j)), mt = this.ceMeat(scores, keysOf(S)), Gs = mt.G, c = o.clFactor(Gs, Math.min(...G)), sg = (S.length % 2) ? 1 : -1, Vs = this.ceSand(B, mt.M, c);
        for (let a = 0; a < k; a++) for (let b2 = 0; b2 < k; b2++) V[a][b2] += sg * Vs[a][b2]; }
      vt = 'Robust'; vce = 'cluster';
    } else if (rob) { const mt = this.ceMeat(each(), null); V = this.ceSand(B, mt.M, o.robFactor); vt = 'Robust'; vce = 'robust'; }
    else if (vo && !/^(oim|eim|ols|conventional)$/i.test(vo)) throw new Error('vce(' + vo + ') is not available here (oim, eim, robust, cluster var [var2 …], opg)');
    const o2 = { V, B, vce, vcetype: vt, G, clv, rank: iv.rank, on: iv.on }; if (!o.inner && clv && clv.length > 1) { const f = this.cePsd(V); if (f) Object.assign(o2, { V: f.V, pos: f.pos, lost: f.lost }); }
    return o2;
  }
  // build .156: the variance of several cluster variables is a sum and difference of matrices and may have negative eigenvalues; Stata says so
  // and keeps the part with the positive ones (Cameron, Gelbach and Miller). null when there is none; pos: how many are positive; lost:
  // what is left is no more than rounding error of what was taken away
  cePsd(V) {
    const k = V.length, d = V.map((r, j) => Math.sqrt(Math.abs(r[j])) || 1), es = this._E.gmLib.la.eigenSym, a = es(V.map((r, i) => Array.from(r, (v, j) => v / (d[i] * d[j])))).values, mx = Math.max(...a.map(Math.abs));
    if (!(Math.min(...a) < -1e-9 * mx)) return null;
    const q = es(V.map(r => Array.from(r))), m2 = Math.max(...q.values.map(Math.abs)), O = Array.from({ length: k }, () => new Float64Array(k)); let any = false;
    q.values.forEach((v, r) => { if (!(v > 1e-12 * m2)) return; any = true; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) O[i][j] += v * q.vectors[i][r] * q.vectors[j][r]; });
    return { V: O, pos: a.filter(v => v > 1e-9 * mx).length, lost: !any };
  }

  // the Stata coefficient table of an e(): factor groups, omitted terms, _cons last, offsets, ancillary rows
  // build .132: the layout rules of Stata's coefficient table (checked on every Stata 19 table of the check runs): a label of
  // 13 characters widens the label column by one (lstretch at line size 80), longer interactions wrap at #; a blank line
  // before every factor block and interaction and after it, except after a one-level factor followed by a plain variable;
  // interaction cells read "1 2" ("Female#2" when a value label is involved)
  // build .155: the rows under a table (sigma_u, rho …) move with its first column when a long name makes that wider
  // build .156: a line without a + (above the rhos of xtpcse, correlation(psar1)) too
  ceAfterW(L, W) { return W > 12 ? L.map(l => /^-+\+-+$/.test(l) ? '-'.repeat(W + 1) + '+' + '-'.repeat(64) : /^-+$/.test(l) ? '-'.repeat(W + 66) : ' '.repeat(W - 12) + l) : L; }
  ceCoefTable(e, opt) {
    const R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), E = this._E, lvl = opt.level || 95, df = e.df_r > 0 ? e.df_r : 0, crit = E.critInv(1 - lvl / 100, df), zc = df || e.cmd === 'regress' ? 't' : 'z';
    const ef = opt.eform || '', X = v => ef ? Math.exp(v) : v, out = [];
    const se = j => Math.sqrt(Math.max(0, e.V[j][j]));
    const row = (lab, j, anc) => { if (opt.row) return lab + ' |' + opt.row(j); const c = e.cols[j]; if (c.omit === 'c') return lab + ' |' + R(G(X(e.b[j])), 11) + R('.', 11) + R('.', 9) + R('.', 8) + R('.', 13) + R('.', 12); if (c.omit === 'o') return lab + ' |' + R(ef ? '1' : '0', 11) + '  (' + (c.empty && (!c.parts || c.parts.some(p => p.f)) ? 'empty' : 'omitted') + ')'; const b = e.b[j], s = se(j), t = b / s, p = df ? E.pT(t, df) : E.pZ(t);
      if (anc && !(s > 0)) return lab + ' |' + R(G(b), 11) + R('.', 11) + R('', 17) + R('.', 13) + R('.', 12);
      if (anc) return lab + ' |' + R(G(b), 11) + R(G(s), 11) + R('', 17) + R(G(b - crit * s), 13) + R(G(b + crit * s), 12);
      return lab + ' |' + R(G(X(b)), 11) + R(G(ef ? Math.exp(b) * s : s), 11) + R(this.ctZ ? this.ctZ(t) : t.toFixed(2), 9) + R(Number.isFinite(p) ? p.toFixed(3) : '.', 8) + (opt && opt.beta ? R(Number.isFinite(opt.beta[j]) ? G(opt.beta[j]) : '.', 25) : R(G(X(b - crit * s)), 13) + R(G(X(b + crit * s)), 12)); };
    const main = e.cols.map((c, j) => ({ c, j })).filter(o => o.c.parts && o.c.parts.length && o.c.omit !== 'b' && !o.c.eq);
    // the items: a plain row (a variable, or a factor's compact 2.race), an interaction of numbers (c.age#c.age), a factor block
    const items = [], keyOf = c => c.parts.map(p => (p.f ? 'i.' : 'c.') + p.v).join('#'); let i = 0;
    while (i < main.length) {
      // build .156: 2.x 3.x typed one by one are lines of one block, as after i.x: the table is made from the names of the coefficients
      const o0 = main[i], gk = keyOf(o0.c), fac = o0.c.parts.some(p => p.f);
      if (!fac) { const lab = this.ceColLab(o0.c)[0]; items.push({ t: o0.c.parts.length > 1 ? 'ix1' : 'plain', lab, j: o0.j }); i++; continue; }
      const grp = []; while (i < main.length && keyOf(main[i].c) === gk) grp.push(main[i++]);
      const inB = e.cols.filter(c => c.parts && c.parts.length && keyOf(c) === gk).length;
      const shown = grp.filter(o => o.c.omit !== 'b'), lone = o0.c.parts.length === 1 && shown.length === 1, plain = lone && (() => { const p = o0.c.parts[0]; return typeof p.code !== 'number' || this.ceLevLab(p.v, p.code) === String(p.code); })();
      // Stata's compact label: one level shown and no value label (1.south, 2.race); build .155: with a value label it is a block (race | Black), typed alone or not
      if (inB === 1 && o0.c.parts.length > 1 && e.src !== 'reg' || (lone && plain)) { const c = shown[0].c; items.push({ t: 'plain', lab: c.name.replace(/^(\d+)o?\./, '$1.'), j: shown[0].j }); continue; }
      const ix = o0.c.parts.length > 1;
      items.push({ t: 'block', ix, lab: this.ceColLab(grp[0].c)[0], rows: grp.map(o => ({ l: String(this.ceColLab(o.c)[1]), lv: o.c.parts.filter(p => p.f).map(p => String(this.ceLevLab(p.v, p.code))), j: o.j })) });
    }
    if (this.ctGroup) this.ctGroup(items, e);   // build .134: x, L.x, L2.x as Stata's block
    const W = opt.fixW ? opt.fixW : opt.minW > 12 || items.some(it => it.lab.length === 13 || (it.lab.length > 13 && !it.lab.includes('#')) || (it.t === 'block' && !it.ix && it.rows.some(r => r.l.length > 11)) || (it.t === 'block' && it.ix && it.rows.some(r => r.lv.length > 1 ? this.ceIxLong(r.lv) : r.l.length > 11)) || (it.t === 'ts' && it.lab.length > 12)) ? Math.max(13, opt.minW || 0) : 12, cutL = t => t.length < W ? t : t.slice(0, W - 3) + '..',   // build .154: a level's label takes 11 letters, 12 when one is longer, and past that it is cut to 10 and ..
      TW = W + 66, BL = ' '.repeat(W + 1) + '|', sep = '-'.repeat(W + 1) + '+' + '-'.repeat(64);
    out.push('-'.repeat(TW));
    if (e.vcetype) { const t = e.vcetype, c = 13 + 1 + 11 + 11 - Math.floor(t.length / 2) - 5; out.push(BL + ' '.repeat(Math.max(1, c - 13)) + t); }
    const colh = ef ? R(ef, 10) + ' ' : 'Coefficient';   // build .153: Stata's column (|        IRR   Std. err.)
    let dv = e.depvar || (/^st(cox|reg)$/.test((this._ceE || {}).cmd || '') ? '_t' : ''); { const q = this.ctSplit && String(dv).length > W ? this.ctSplit(dv) : null; if (q) { out.push((q.op + '.').padEnd(W + 1) + '|'); dv = q.v; } }   // build .154: D.long_name on two lines
    out.push(R(this.abbr(dv, W), W) + ' | ' + colh + '  ' + (e.vcetype ? 'std. err.' : 'Std. err.') + '      ' + zc + '    P>|' + zc + '|' + (opt && opt.beta ? 'Beta' : '[' + lvl + '% conf. interval]').padStart(25), sep);
    // a label longer than the column: an interaction wraps at # (the leading parts end against the bar), else abbreviated
    const lab = t => { t = String(t); if (t.length <= W) return R(t, W); if (t.includes('#')) { const ps = t.split('#'); ps.slice(0, -1).forEach(q => out.push(R(this.abbr(q, W - 1) + '#', W + 1) + '|')); return R(this.abbr(ps[ps.length - 1], W), W); } return R(this.abbr(t, W), W); };
    let n0 = 0, after = false; const blank = () => { if (n0 && out[out.length - 1] !== BL) out.push(BL); };
    for (const it of items) {
      const block = it.t !== 'plain'; if (block || after === true) blank();
      if (it.t === 'ts') { out.push(lab(it.lab) + ' |'); it.rows.forEach(r => out.push(row(R(r.l, W), r.j))); after = true; }
      else if (it.t === 'block') { out.push(lab(it.lab) + ' |'); const pd = it.ix ? this.cePadW(it.rows.map(r => r.lv)) : null; it.rows.forEach(r => { if (it.ix && r.lv.length > 1) { const z = this.ceIxLab(r.lv, W, pd); out.push(...z.pre, row(z.lab.slice(0, -1), r.j)); } else out.push(row(R(cutL(r.l), W - 1) + ' ', r.j)); }); after = it.ix || it.rows.length > 1 ? true : 'one'; }
      else { out.push(row(lab(it.lab), it.j)); after = block; }
      n0++;
    }
    const cons = e.cols.findIndex(c => c.parts && !c.parts.length && !c.eq);
    if (cons >= 0) { if (after === true) blank();   // build .154: no blank line between a one-level factor and _cons
      out.push(row(R('_cons', W), cons)); }
    if (e.offName) out.push(R(e.offName.length > W && /^ln\(.+\)$/.test(e.offName) ? 'ln(' + this.abbr(e.offName.slice(3, -1), W - 4) + ')' : this.abbr(e.offName, W), W) + ' |' + R('1', 11) + '  (' + (e.offKind || 'offset') + ')');
    const anc = e.cols.map((c, j) => ({ c, j })).filter(o => (!o.c.parts || o.c.eq) && !o.c.hide);
    if (anc.length) { out.push(sep); anc.forEach(o => out.push(row(R(this.abbr(o.c.name, W), W), o.j, true))); }
    if (opt.after) (typeof opt.after === 'function' ? opt.after(W) : this.ceAfterW(opt.after, W)).forEach(l => out.push(l));
    out.push('-'.repeat(TW));
    return out;
  }
  // build .154: alpha at its limit, 0 (ln(alpha) below -20): the likelihood is flat in ln(alpha), which has no standard error (Stata
  // prints . for it); the other rows are the Poisson model's
  ceAlpha0(H) { const k = H.length - 1; for (let j = 0; j <= k; j++) { H[k][j] = 0; H[j][k] = 0; } }
  ceAlphaRow(la, s, cr) { const R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), z = !(s > 0); return ['-------------+----------------------------------------------------------------', R('alpha', 12) + ' |' + R(G(Math.exp(la)), 11) + R(z ? '.' : G(Math.exp(la) * s), 11) + R('', 17) + R(z ? '.' : G(Math.exp(la - cr * s)), 13) + R(z ? '.' : G(Math.exp(la + cr * s)), 12)]; }
  // build .154: the line under nbreg and tnbreg. As in the Stata 19 log a chi2 below 0.005 is printed with an exponent (1.0e-05);
  // with ln(alpha) below -20 alpha counts as 0, the chi2 as 0.00 and its p-value as 1
  ceLrAlpha(lr, pv, la) { const z = la < -20, t = z ? '0.00' : lr > 0.005 && lr < 1e4 ? lr.toFixed(2) : lr.toExponential(1).replace(/e([+-])(\d)$/, 'e$10$2'), p = z ? 1 : lr > 0 ? pv : 0.5; return 'LR test of alpha=0: chibar2(01) = ' + t + ' '.repeat(Math.max(1, 21 - t.length)) + 'Prob >= chibar2 = ' + p.toFixed(3); }
  // the header of a maximum-likelihood fit (probit, oprobit, poisson, nbreg)
  ceMLHead(e, title, extra) {
    const R = (x, n) => String(x).padStart(n), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', H = (l, k, v) => l.padEnd(56) + k.padEnd(14) + '= ' + R(v, 6), rob = e.vce === 'robust' || e.vce === 'cluster';
    const L = [H(title, 'Number of obs', this.fmtN(e.N))];
    const q = e.chi2df; let mid = extra || '';
    // build .153: without a constant Stata has no constant-only model to compare with: a Wald test of every coefficient and no pseudo-R2
    if (e.nocons) { const L2 = [H(title, 'Number of obs', this.fmtN(e.N)), H(mid, 'Wald chi2(' + q + ')', Number.isFinite(e.chi2) ? e.chi2.toFixed(2) : '.'), H((rob ? 'Log pseudolikelihood = ' : 'Log likelihood = ') + Number(e.ll.toPrecision(8)), 'Prob > chi2', f4(this._E.pChi2(e.chi2, q))), '']; if (e.vce === 'cluster' && e.G) e.clv.forEach((v, j) => L2.push(('(Std. err. adjusted for ' + this.fmtN(e.G[j]) + ' clusters in ' + v + ')').padStart(78))); return L2; }
    if (!rob) L.push(H('', 'LR chi2(' + q + ')', e.chi2.toFixed(2)), H(mid, 'Prob > chi2', f4(this._E.pChi2(e.chi2, q))));
    else L.push(H('', 'Wald chi2(' + q + ')', Number.isFinite(e.chi2) ? e.chi2.toFixed(2) : '.'), H(mid, 'Prob > chi2', f4(this._E.pChi2(e.chi2, q))));
    L.push(H((rob ? 'Log pseudolikelihood = ' : 'Log likelihood = ') + Number(e.ll.toPrecision(8)), 'Pseudo R2', f4(e.ll0 < 0 ? 1 - e.ll / e.ll0 : NaN)), '');
    if (e.vce === 'cluster' && e.G) e.clv.forEach((v, j) => L.push(('(Std. err. adjusted for ' + this.fmtN(e.G[j]) + ' clusters in ' + v + ')').padStart(78)));
    return L;
  }
  // the Wald test that the slopes are 0 (the model test with robust standard errors)
  // build .154: with no more clusters than coefficients the variance matrix has too low a rank for the test: Stata prints . with the degrees left
  // build .156: xtreg, fe, re and cre count the slopes only: with 4 clusters F(3, 3) of 3 slopes exists, and with more slopes the dot stands beside 3 (S6-terms:9, 11, 12)
  ceWaldAll(e) { const ml = e.family === 'mlogit', slope = c => !c.omit && c.parts && c.parts.length && (ml || !c.eq); if (e.vce === 'cluster' && e.G && e.G.length === 1 && !e.svy) { const k = e.cols.filter(c => !c.omit).length, sl = e.cols.filter(slope).length, rk = e.G[0] - 1, xt = e.xt && /^(fe|c?re)$/.test(e.xt.model); if (xt && (rk < sl || e.vcetype === 'Robust HC2' && rk < k)) return { W: NaN, q: Math.min(rk, sl) }; if (sl && !xt && rk < k) return { W: NaN, q: Math.max(0, rk - (ml ? e.cols.filter(c => c.parts && !c.parts.length && !c.omit).length : e.cols.some(c => c.parts && !c.parts.length && !c.omit) ? 1 : 0)) }; }
    const js = e.cols.map((c, j) => j).filter(j => slope(e.cols[j])); if (!js.length) return { W: 0, q: 0 };
    const Q = js.map(a => js.map(b2 => e.V[a][b2])), iv = this.ceInvP(Q, 1e-10); let W = 0; js.forEach((a, x) => js.forEach((b2, y) => { W += e.b[a] * iv.inv[x][y] * e.b[b2]; })); return { W, q: iv.rank }; }
  // e() from a fit: the columns with their estimates (omitted and base columns at 0)
  ceMakeE(D, b, V, extraCols) {
    const cols = D.cols.slice(), P = cols.length + (extraCols ? extraCols.length : 0), bb = new Float64Array(P), VV = Array.from({ length: P }, () => new Float64Array(P)), map = D.est.slice();
    if (extraCols) extraCols.forEach((c, k) => { cols.push(c); map.push(D.cols.length + k); });
    map.forEach((j, a) => { bb[j] = b[a]; map.forEach((q, c) => { VV[j][q] = V[a][c]; }); });
    return { cols, b: bb, V: VV };
  }

  ceModel(s, w0) {
    const W = { probit: 'probit', oprobit: 'oprobit', glm: 'glm', nbreg: 'nbreg', poisson: 'poisson', regress: 'regress', reg: 'regress', regres: 'regress', regre: 'regress', ologit: 'ologit', logit: 'logit', logistic: 'logistic', qreg: 'qreg' }[w0];
    if (!W) return false;
    const ci = this.cxTopComma(s), opt = ci >= 0 ? s.slice(ci + 1) : '', OL = this.ceOptList(opt), has = (full, min) => this.ceOptGet(OL, full, min) !== undefined;
    const body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\S+\s*/, '').trim();
    // build .153: a factor variable Stata refuses (text, a negative or a noninteger code) is refused before anything runs
    { let sp0 = null; try { sp0 = this.ceSpecOf(s); } catch (er) { sp0 = null; } if (sp0 && sp0.toks.length) { try { this.ceNoText(sp0.toks[0], W); this.ceFvCheck(sp0.toks.slice(1), sp0.ifs); if (W === 'regress' && sp0.ifs && !this.ceIfMask(sp0.ifs, this.ceLastSample(sp0.ifs)).some(Boolean)) throw new Error('no observations'); } catch (er) { return this.ceFail(String(er.message || er)); } } }
    // build .153: the command alone after a model fitted here (also under quietly) shows it again, with or, irr, coef or level()
    if (!body.replace(/\s+if\s.*$/, '').trim() && this._ceLast && this._ceLast.kind === 'ce' && this._ceE && this._ceE.b && (this._ceE.cmd === W || /^logi(t|stic)$/.test(W) && /^logi(t|stic)$/.test(this._ceE.cmd))) {
      const e = this._ceE, bad = OL.find(o => !(/^(eform|level|l|irr|or|coef|nolog|nohead|noheader)$/.test(o.k) || e.betas && /^bet?a?$/.test(o.k))); if (bad) return this.ceFail(W + ' replay: option ' + bad.k + (bad.v === true ? '' : '()') + ' is not available here');
      const O2 = OL.slice(); if (W === 'logistic' && !O2.some(o => o.k === 'coef') && !O2.some(o => o.k === 'or')) O2.push({ k: 'or', v: true }); if (W !== 'logistic' && e.eform && !O2.some(o => /^(or|irr|eform|coef)$/.test(o.k))) O2.push({ k: 'coef', v: true });   // build .159: every command shows its coefficients again unless or, irr or eform is typed again
      return this.ceDone(s, this.ceShow(e, O2).join('\n'), this.crAgain(e, O2), e.title); }
    // build .152: under quietly the model is fitted here, so a do-file or a loop does not open the Regression page each time
    if (this._cqQuiet > 0 && /^(regress|logit|logistic|poisson)$/.test(W) && !/^\s*svy\b/i.test(s) && body.replace(/\s+if\s.*$/, '').trim()) { const vq = String(this.ceOptGet(OL, 'vce', 3) || '').trim(); if (!/^(hc2|hc3|bootstrap|boot|jackknife|jack)\b/i.test(vq)) { try { const sp = this.ceSpecOf(s); this._ceSp = sp; return W === 'regress' ? this.ceFitLS(s, sp) : this.ceFitML(s, sp, W); } catch (er) { return this.ceFail(String(er && er.message || er)); } } }
    // build .159: frequency weights: each row is that many rows ([U] 20.24.1). The Regression page takes none, so the model is fitted here, with everything that follows it
    if ((/^(regress|logit|logistic|poisson|ologit)$/.test(W) && /\[\s*fw\w*\s*=/i.test(body) || W === 'regress' && /\[\s*iw\w*\s*=/i.test(body)) && !/^\s*svy\b/i.test(s) && !(this.ctHasOps && this.ctHasOps(body.replace(/\s+if\s.*$/, '')) && W === 'ologit')) { try { const sp = this.ceSpecOf(s); if (sp.toks.length) { this._ceSp = sp; return W === 'regress' ? this.ceFitLS(s, sp) : W === 'ologit' ? this.ceFitOrd(s, sp, 'logit') : this.ceFitML(s, sp, W); } } catch (er) { return this.ceFail(String(er && er.message || er)); } }
    if (W === 'regress' && /\[\s*pw\w*\s*=/i.test(body) && !/^\s*svy\b/i.test(s) && /^ols$/i.test(String(this.ceOptGet(OL, 'vce', 3) || '').trim())) return this.ceFail('pweights not allowed with option vce(ols)');   // build .161
    // build .154: regress y, logit y …: the model with the constant alone (it asked for a predictor; Stata fits it)
    if (/^(regress|logit|logistic|probit|poisson)$/.test(W) && !/^\s*svy\b/i.test(s) && /^[^\s\[]+(\s+(if|in)\s.*|\s*\[.*)?$/.test(body) && !has('noconstant', 5)) { let sp = null; try { sp = this.ceSpecOf(s); } catch (er) { sp = null; } if (sp && sp.toks.length === 1) { this._ceSp = sp; try { return W === 'regress' ? this.ceFitLS(s, sp) : this.ceFitML(s, sp, W); } catch (er) { return this.ceFail(String(er && er.message || er)); } } }
    // what the Regression page does not fit comes here: base levels other than the lowest (ib2., ibn., bn.), single
    // levels (2.race), noconstant, offsets, multiway clustering
    // build .155: the rest of Stata's notation (i.(a b), a##(b c.x), i2.x, o.x, cL.x), and an interaction without its own terms (a#b)
    // build .155: and what the page has no room for: a factor of more than 60 levels (regress y x i.country) and three-way terms
    const many = v => { const q = new Set(), A = this.ceFac(v).a; for (let i = 0; i < A.length && q.size <= 60; i++) if (typeof A[i] === 'number' && Number.isFinite(A[i])) q.add(A[i]); return q.size > 60; };
    const vl0 = body.replace(/\s+(if|in)\s.*$/, '').replace(/\[[^\]]*\]/, ' ').replace(/^\S+/, ''), lone = () => { if (!/#|(^|\s)i\./i.test(vl0)) return false; try { const L = this.ceParseTerms(this.fvExpand(this.ctExpand ? this.ctExpand(vl0) : vl0).trim().split(/\s+/)), K = ps => ps.map(p => p.v).sort().join('#'), H = new Set(L.map(t => K(t.parts))); return L.some(t => t.parts.length > 2 || t.parts.length > 1 && t.parts.some(p => !H.has(p.v)) || t.parts.some(p => p.f && many(p.v))); } catch (er) { return false; } };
    // and  if e(sample), which reads the rows of the model before: the page would have put it aside by then
    const fvBase = /(^|\s|#)(i?b(\d+|\([^)]*\)|n)|i?\d+|i\([\d\s]+\))\./i.test(body) || /\(|(^|\s)_all(\s|$)|(^|[\s#])[ic]\.\w*[*?]|(^|[\s#])(i?o(\d+)?|[ic]\.?(?:[LFDS]\d*)+|(?:[LFDS]\d*)+\.?[ic])\./i.test(vl0) || /^(regress|logit|logistic|poisson)$/.test(W) && !/^\s*svy\b/i.test(s) && lone() || /\sif\s[^]*\be\(\s*sample\s*\)/i.test(body), vo0 = String(this.ceOptGet(OL, 'vce', 3) || '').trim(), clO0 = this.ceOptGet(OL, 'cluster', 2), multi = /^cl\w*\s+\S+\s+\S/i.test(vo0) || (clO0 && clO0 !== true && /\s/.test(String(clO0).trim()));
    // build .133: a logit, poisson or ologit that the Regression page fits is checked here first, so a model Stata refuses
    // prints Stata's error in the console (it printed nothing and opened an empty page)
    // build .134: a model with time-series operators (regress y L.y x) is fitted here; the Regression page has no lags
    if (this.ctHasOps && this.ctHasOps(body.replace(/\s+if\s.*$/, '')) && !/^\s*svy\b/i.test(s)) {
      if (W === 'ologit') return this.ceFail('ologit with time-series operators is not available here. Nothing was run.');
      if (/^(regress|logit|logistic|probit|poisson)$/.test(W)) { try { const sp = this.ceSpecOf(s); this._ceSp = sp; return W === 'regress' ? this.ceFitLS(s, sp) : this.ceFitML(s, sp, W); } catch (er) { return this.ceFail(String(er && er.message || er)); } }
    }
    if (/^(logit|logistic|poisson|ologit)$/.test(W) && !/^\s*svy\b/i.test(s) && body.replace(/\s+if\s.*$/, '').trim()) { const why = this.cePageCheck(s, W);
      if (why === 'console') { try { const sp = this.ceSpecOf(s); this._ceSp = sp; return W === 'ologit' ? this.ceFitOrd(s, sp, 'logit') : this.ceFitML(s, sp, W); } catch (er) { return this.ceFail(String(er && er.message || er)); } }
      if (why) return this.ceFail(why); }
    // build .155: regress on no rows, or on 1, stops with Stata's message (the page's note was printed as if the command had worked,
    // so a do-file went on, and a bysort loop waited 4 seconds in every such group); with as many coefficients as rows the fit is made here
    if (W === 'regress' && !/^\s*svy\b/i.test(s) && body.replace(/\s+(if|in)\s.*$/, '').trim()) { const few = this.ceFewRows(s); if (few === 'fit') { try { const sp1 = this.ceSpecOf(s); this._ceSp = sp1; return this.ceFitLS(s, sp1); } catch (er) { return this.ceFail(String(er && er.message || er)); } } if (few) return this.ceFail(few); }
    // build .155: noheader is carried out here (the Regression page took the option and printed the header)
    const nohd = has('noheader', 3) && !/^\s*svy\b/i.test(s) && !!body.replace(/\s+(if|in)\s.*$/, '').trim(); if (nohd && has('beta', 4)) return this.ceFail('noheader together with beta is not available here. The model was not run.');
    if (W === 'regress' && !(nohd || has('noconstant', 5) || has('hascons', 7) || has('clustertable', 8) || fvBase || multi)) return false;
    if (W === 'poisson' && !(nohd || has('exposure', 3) || has('offset', 3) || has('noconstant', 5) || fvBase || multi || !/^\s*svy\b/i.test(s) && this.ceNonCount(body.trim().split(/[\s,]+/)[0]))) return false;
    if ((W === 'logit' || W === 'logistic') && !(nohd || has('offset', 3) || has('noconstant', 5) || fvBase || multi)) return false;
    if ((W === 'logit' || W === 'logistic') && /^\s*svy\b/i.test(s)) return false;
    if (W === 'ologit' && !fvBase && !nohd) return false;
    if (W === 'ologit' && /^\s*svy\b/i.test(s)) return this.ceFail('svy: ologit with a base level other than the lowest is not available here. Nothing was run.');
    // replay: the last model of this command with new display options (glm, eform · probit, level(90))
    if (!body.replace(/\s+if\s.*$/, '').trim() && !/^(regress|poisson)$/.test(W)) {
      const e = this._ceE; if (!e || e.cmd !== W || !this._ceLast || this._ceLast.kind !== 'ce') return this.ceFail('last estimates not found — run the model first, e.g.  ' + W + ' y x1 x2');
      const bad = OL.find(o => !['eform', 'level', 'irr', 'nolog', 'nohead', 'noheader', 'or'].includes(o.k)); if (bad) return this.ceFail(W + ' replay: option ' + bad.k + ' is not available here');
      return this.ceDone(s, this.ceShow(e, OL).join('\n'), this.crAgain(e, OL), e.title);
    }
    let sp; try { sp = this.ceSpecOf(s); } catch (er) { return this.ceFail(String(er.message || er)); }
    this._ceSp = sp;
    try {
      if (W === 'regress') return this.ceFitLS(s, sp);
      if (W === 'probit') return this.ceFitML(s, sp, 'probit');
      if (W === 'logit' || W === 'logistic') return this.ceFitML(s, sp, W);
      if (W === 'poisson') return this.ceFitML(s, sp, 'poisson');
      if (W === 'nbreg') return this.ceFitNB(s, sp);
      if (W === 'oprobit' || W === 'ologit') return this.ceFitOrd(s, sp, W.slice(1));
      if (W === 'glm') return this.ceFitGlm(s, sp);
      if (W === 'qreg') return this.ceFitQreg(s, sp);
    } catch (er) { return this.ceFail(String(er && er.message || er)); }
    return false;
  }
  // build .155: the options of the panel commands by Stata's own names: an abbreviation becomes the full name; one that Stata does not
  // have for the command (or in capital letters) is refused in Stata's words. own: names with the letters Stata needs in capitals, () after those that take an argument
  ceOptNames(sp, own) {
    const all = ('noCI NOPValues NOOMITted vsquish NOEMPTYcells BASElevels ALLBASElevels NOFVLABel fvwrap() fvwrapon() cformat() pformat() sformat() nolstretch COEFLegend ' + own).replace('noCI', 'NOCI').trim().split(/\s+/).map(t0 => { const t = t0.replace('()', ''); return { n: t.toLowerCase(), m: /[A-Z]/.test(t) ? t.replace(/[a-z]+$/, '').length : t.length, arg: t !== t0 }; });
    for (const o of sp.OL) { const nm = (o.cap || o.k) + (o.v === true ? '' : '()'); if (o.cap) throw new Error('option ' + nm + ' not allowed\n(the names of options are written in small letters:  ' + o.k + ')');
      const f = all.find(q => q.n === o.k) || all.find(q => q.n.startsWith(o.k) && o.k.length >= q.m); if (!f || !f.arg && o.v !== true && f.n !== 'eform') throw new Error('option ' + nm + ' not allowed'); o.k = f.n; this.ceOptArg(o, f.arg); }
  }
  // an option that takes an argument, typed without one
  ceOptArg(o, arg) { if (arg && (o.v === true || !String(o.v).trim())) throw new Error('option ' + o.k + '() incorrectly specified'); }
  // the complete rows of a typed regression: none, one, or no more than its coefficients ('fit'); '' when there are enough
  ceFewRows(s) {
    try {
      const sp = this.ceSpecOf(s), vs = new Set(); for (const t of sp.toks) for (const q of t.split(/##?/)) { const L = this.cxVarlist(q.replace(/^[^.]*\./, '')); if (L.bad.length) return ''; L.vars.forEach(v => vs.add(v)); } if (!vs.size) return '';
      const mk = this.ceIfMask(sp.ifs, null), A = [...vs].map(v => { const f = this.ceFac(v); return f.num ? f.a : null; }).filter(Boolean); if (sp.inm) for (let i = 0; i < mk.length; i++) mk[i] &= sp.inm.mk[i];
      if (A.length < vs.size) return ''; let n = 0; for (let i = 0; i < mk.length && n < 400; i++) if (mk[i] && A.every(a => Number.isFinite(a[i]))) n++;
      if (!n) return 'no observations'; if (n < 2) return sp.wv ? '' : 'insufficient observations'; return n < 400 && n < this.ceDesign(sp, { cons: true }).cols.filter(c => c.omit !== 'b').length + 1 ? 'fit' : '';
    } catch (er) { return ''; }
  }
  // options a model refuses rather than ignores
  // build .157: trace, hessian, gradient and showstep only print the steps of the maximization: the results are the same without them
  ceCheckOpts(sp, cmd, ok) { const it = ok.includes('difficult'); /* build .161: the steps go on until nothing changes, so any tolerance is met */ const bad = sp.OL.find(o => !(it && /^(tol(e(r(a(n(ce?)?)?)?)?)?|ltol(e(r(a(n(ce?)?)?)?)?)?|nrtol(e(r(a(n(ce?)?)?)?)?)?)$/.test(o.k) && Number(o.v) >= 0) && !ok.some(f => typeof f === 'string' ? f === o.k : f.test(o.k))); if (bad && /^(trace|grad(i(e(nt?)?)?)?|hess(i(an?)?)?|showstep)$/.test(bad.k)) throw new Error('option ' + bad.k + ' prints the steps of the maximization, which are not shown here. The model was not run; leave the option out: the results are the same.'); if (bad) throw new Error('option ' + bad.k + (bad.v === true ? '' : '()') + ' is not available with ' + cmd + ' here. The model was not run (its results would differ from Stata\'s).'); }
  ceLevelOf(sp, min) { const v = this.ceOptGet(sp.OL, 'level', min || 1); if (v === undefined) return +(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2); const lv = Number(v); if (!(lv >= 10 && lv <= 99.99)) throw new Error('level() takes a confidence level between 10 and 99.99'); return lv; }
  // an offset: offset(var) as it is, exposure(var) as ln(var)
  ceOffsetOf(sp) {
    const ex = this.ceOptGet(sp.OL, 'exposure', 3), of = this.ceOptGet(sp.OL, 'offset', 3); if (ex === undefined && of === undefined) return null;
    if (ex !== undefined && of !== undefined) throw new Error('only one of offset() and exposure() can be specified');
    const v = this.cxVarFind(String(ex !== undefined ? ex : of).trim()); if (!v) throw new Error('variable ' + String(ex !== undefined ? ex : of).trim() + ' not found');
    const a = this.ceNumA(v), N0 = a.length, o = new Float64Array(N0); for (let i = 0; i < N0; i++) o[i] = ex !== undefined ? (a[i] > 0 ? Math.log(a[i]) : NaN) : a[i];
    return { a: o, name: ex !== undefined ? 'ln(' + v + ')' : v, kind: ex !== undefined ? 'exposure' : 'offset', v };
  }
  // build .155: what an estimation command, and the command alone, leaves in r(): the level and r(table); what was in r() before is gone
  ceRtab(e, OL) { const l = OL ? Number(this.ceOptGet(OL, 'level', 1)) : NaN; if (e.cols) this._cpR = { level: Number.isFinite(l) ? l : e.level || +(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2), table: { rows: 9, cols: e.cols.length } }; }
  // what the console shows for a model (and on replay)
  ceShow(e, OL) {
    const beta = e.betas && OL && OL.some(o => /^bet?a?$/.test(o.k)) ? e.betas() : null;   // build .159: regress, beta
    this.ceRtab(e, OL); if (e.me) return this.meShow(e, OL); if (e.xl) return this.xlShow(e, OL);   // build .155: the panel models of src/console-xtl.js
    if (!e.head) this.ceHeadFill(e);   // build .154: a model of the Regression page, brought back by estimates restore
    const lvl = OL ? (this.ceOptGet(OL, 'level', 1) !== undefined ? Number(this.ceOptGet(OL, 'level', 1)) : e.level) : e.level;
    const ef = OL && OL.some(o => o.k === 'coef') ? '' : OL && OL.some(o => o.k === 'rrr') ? 'RRR' : OL && (OL.some(o => o.k === 'eform' || o.k === 'irr' || o.k === 'or')) ? /^(logit|logistic|ologit)$/.test(e.cmd) ? 'Odds ratio' : /^(tn?|zi)/.test(e.cmd) ? 'IRR' : (e.cmd === 'glm' ? (e.family === 'binomial' && e.link === 'logit' ? 'Odds ratio' : e.link === 'log' && (e.family === 'poisson' || e.family === 'nbinomial') ? 'IRR' : e.link === 'log' ? 'exp(b)' : 'exp(b)') : e.cmd === 'poisson' || e.cmd === 'nbreg' ? 'IRR' : 'exp(b)') : e.eform;
    const nohead = OL && OL.some(o => /^noh(e|$)/.test(o.k));
    // build .153: Stata's notes under a table of ratios
    const bn = ef && e.cols.some(c => c.parts && !c.parts.length && !c.eq && !c.omit) ? { IRR: 'incidence rate', 'Odds ratio': 'odds' }[ef] : '', en = ef && e.cols.some(c => c.eq) ? { IRR: 'incidence-rate\n      ratios.', 'Odds ratio': 'odds ratios.' }[ef] : '';
    const rn = [...(en ? ['Note: Estimates are transformed only in the first equation to ' + en] : []), ...(bn ? ['Note: _cons estimates baseline ' + bn + '.'] : []), ...(ef === 'RRR' && e.family === 'mlogit' ? ['Note: _cons estimates baseline relative risk for each outcome.'] : [])];
    return this.ceAdjPad([...(e.notes || []), ...(e.notes && e.notes.length ? [''] : []), ...(nohead ? [] : e.head), ...(e.family === 'mlogit' ? this.czMlTable(e, { level: lvl, eform: ef }) : e.lm ? this.lmTable(e, { level: lvl, eform: ef }) : e.eqs ? this.xtEqTable(e, { level: lvl, eform: ef, after: e.after }) : this.ceCoefTable(e, { level: lvl, eform: ef, beta, minW: e.minW, after: e.afterOf ? e.afterOf(lvl) : e.after })), ...rn, ...(e.foot || [])]);
  }
  // build .156: "(Std. err. adjusted for …)" ends where the table under it ends
  ceAdjPad(L) { return L.map((t, i) => { if (!/^ *\(Std\. err\. adjusted for .*\)$/.test(t)) return t; const w = (L.slice(i + 1).find(x => /^-{70,}$/.test(x)) || '').length; return w > 78 ? t.trim().padStart(w) : t; }); }
  ceFinish(s, e, rcode) {
    if (this._ceSp && this._ceSp.svy) this.ceSvyFinish(e, this._ceSp);   // build .153
    try { rcode = this.ceRcode(e, this._ceSp, rcode); } catch (er) {}   // build .154
    this._ceE = e; this._ceLast = { kind: 'ce', cmd: e.cmd }; e.rcode = rcode; e.cmdline = s; if (e.w && this._ceSp && this._ceSp.wv) e.wname = this._ceSp.wv;
    const OL = (this._ceSp && this._ceSp.OL || []).filter(o => /^noh(e|$)/.test(o.k) || e.betas && /^bet?a?$/.test(o.k));
    return this.ceDone(s, this.ceShow(e, OL.length ? OL : null).join('\n'), rcode, e.title + ' · N = ' + this.fmtN(e.N));
  }
  // build .154: the R line kept beside a model fitted here: the rows of the if, the weights, the design of svy: or robust errors
  ceRcode(e, sp, rc) {
    if (!rc || !sp || !/^m <- /.test(rc)) return rc; const sub = this.ceRowsR(sp) || '', ts = this.crTs([e.depvar, ...e.cols.flatMap(c => (c.parts || []).map(p => p.v))]);   // build .155: and the in
    const S = this.state, o = sp.svy;
    if (o && /^(regress|logit|logistic|probit|cloglog|poisson|ologit|oprobit)$/.test(e.cmd)) { const f = (rc.match(/^m <- \S+?\((.*?), (?:family|data) = /) || [])[1]; if (!f) return rc; let mb = ''; const so = o.cmdline.match(/subpop\(\s*(if\s+)?([^:]*?)\)\s*(?:,[^:]*)?:/i); if (so) mb = so[1] ? this.rIf(so[2]) : so[2] + ' != 0';
      const fam = { logit: ', family = quasibinomial()', logistic: ', family = quasibinomial()', probit: ', family = quasibinomial(link = "probit")', cloglog: ', family = quasibinomial(link = "cloglog")', poisson: ', family = quasipoisson()' }[e.cmd] || (e.cmd === 'oprobit' ? ', method = "probit"' : '');
      const rs0 = 'library(survey)\ndes <- svydesign(ids = ~' + (S.svyPsu || '1') + (S.svyStrata ? ', strata = ~' + S.svyStrata : '') + ', weights = ' + (S.weightVar ? '~' + S.weightVar : '~1') + ', data = ' + (sub ? 'subset(df, ' + sub + ')' : 'df') + ', nest = TRUE)\nm <- svy' + (/^o/.test(e.cmd) ? 'olr' : 'glm') + '(' + f + ', design = ' + (mb ? 'subset(des, ' + mb + ')' : 'des') + fam + (/^(probit|cloglog)$/.test(e.cmd) ? ', epsilon = 1e-12, maxit = 100' : '') + ')\nsummary(m)', rs = this.crSvy(rs0, { lvl: e.level || 95, ef: this.crEf(e.eform || (e.cmd === 'logistic' ? 'Odds ratio' : '')), olr: /^o/.test(e.cmd), reg: e.cmd === 'regress', obs: /^(probit|cloglog)$/.test(e.cmd), sub: mb ? 'subset(des, ' + mb + ')' : '', xs: e.cols.filter(c => c.parts && c.parts.length && !c.omit).length }); return rs; }
    if (sub) rc = rc.replace(/data = df\b/, 'data = subset(df, ' + sub.replace(/\$/g, '$$$$') + ')'); if (sp.wv && !/weights = /.test(rc)) rc = rc.replace(/(data = (?:df|subset\(df, .*\)))(\)(?:\n|$)|, method)/, '$1, weights = ' + this.cdRq(sp.wv) + '$2');
    // build .158: the rows without a cluster are left out, the lags are made first, and the end prints what Stata's table has (crTail)
    if (e.vce === 'cluster' && (e.clv || []).some(v => { const a = this.ceFac(v).a; for (let i = 0; i < a.length; i++) if (!this.ceOk(a[i])) return true; return false; })) rc = rc.replace(/data = (df\b|subset\(df, )/, (m, d) => 'data = ' + (d === 'df' ? 'subset(df, ' : d) + e.clv.map(v => '!is.na(' + this.cdRq(v) + ')').join(' & ') + (d === 'df' ? ')' : ' & '));
    e.rc0 = rc; rc = ts + this.crTail(e, rc);
    return rc;
  }
  // the right-hand side as R writes it, and beside each column the name R gives to its coefficient (build .158: src/console-r.js);
  // nc: the model has no constant, which changes how R codes a factor
  ceRhs(D, nc) { if (nc === undefined) nc = !!(this._ceSp && this.ceOptGet(this._ceSp.OL || [], 'noconstant', 5) !== undefined); const T = this.crTerms(D.cols, nc); D.cols.forEach((c, j) => { c.rn = T.names[j]; }); return T.rhs; }

  // probit, and poisson with exposure() / offset(): maximum likelihood with the observed information
  // has a numeric outcome values that are not whole numbers? (poisson then shows Stata's note)
  ceNonCount(v) { let a = null; try { a = this._raw.names.includes(v) ? this.ceNumA(v) : null; } catch (e) { a = null; } if (!a) return false; for (const x of a) if (Number.isFinite(x) && x !== Math.floor(x)) return true; return false; }
  ceFitML(s, sp, cmd) {
    const lgt = cmd === 'logit' || cmd === 'logistic';
    this.ceCheckOpts(sp, cmd, [/^noh(e|$)/, 'nolog', 'nolo', 'log', 'level', 'l', 'vce', 'robust', 'r', 'cluster', 'cl', ...(cmd === 'poisson' ? [/^exp/, 'irr'] : []), /^off/, /^nocon/, 'asis', 'iterate', 'difficult', ...(cmd === 'logit' ? ['or'] : cmd === 'logistic' ? ['coef'] : cmd === 'cloglog' ? [/^ef(o(rm?)?)?$/] : [])]);
    const lvl = this.ceLevelOf(sp), off = this.ceOffsetOf(sp), nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, cll = cmd === 'cloglog';   // build .162: cloglog
    const D = this.ceDesign(sp, { rm: true, cons: !nocons, extra: off ? [off.a] : [] });
    if (sp.wt === 'aw') throw new Error('aweights not allowed\n(' + cmd + ' takes [fw=], [pw=] and [iw=], as in Stata)');
    const fam = cmd === 'poisson' ? 'poisson' : 'binomial', link = cmd === 'probit' ? 'probit' : lgt ? 'logit' : cll ? 'cloglog' : 'log';
    const D1 = cll && !nocons ? { rows: D.rows, y: D.y, w: D.w, n: D.y.length } : null, asis = fam === 'binomial' && this.ceOptGet(sp.OL, 'asis', 4) !== undefined;
    if (fam === 'binomial') { const n0 = D.y.length; this.cePerfect(D); if (asis && D.y.length < n0) { const g = D.cols.filter(c => c.empty).map(c => c.name); throw new Error('asis: ' + g.join(', ') + (g.length > 1 ? ' predict' : ' predicts') + ' the outcome perfectly in ' + this.fmtN(n0 - D.y.length) + ' rows, so ' + (g.length > 1 ? 'their coefficients have' : 'its coefficient has') + ' no finite estimate: with asis Stata prints the number where its\niterations stop, without a standard error. Without asis the predictor and those rows are left out. The model was not run.'); } }   // build .163
    const offR = off ? Float64Array.from(D.rows, i => off.a[i]) : null;
    if (fam === 'binomial') { for (let i = 0; i < D.y.length; i++) D.y[i] = D.y[i] !== 0 ? 1 : 0; if (D.y.every(v => v === D.y[0])) throw new Error('outcome does not vary; remember:\n                                  0 = negative outcome,\n        all other nonmissing values = positive outcome'); }
    else if (D.y.some(v => v < 0)) throw new Error(D.dep + ' must be greater than or equal to zero');
    else if (D.y.some(v => v !== Math.floor(v))) D.notes.push(...(this.ceOptGet(sp.OL, 'vce', 3) || this.ceOptGet(sp.OL, 'robust', 1) || this.ceOptGet(sp.OL, 'cluster', 2) || sp.wt === 'pw' ? ['note: noncount dependent variable encountered; results correspond to an', '      exponential-mean model rather than a poisson model.'] : ['note: noncount dependent variable encountered; if you are fitting an', '      exponential-mean model, consider using robust standard errors.']));   // build .157: Stata 19's note (S7-gamma:6; with vce(robust): [R] margins, contrast)
    const fit = this.ceGlmFit(D, fam, link, null, null, offR, 0);
    if (!fit.conv) throw new Error('convergence not achieved — the model may be separated (a predictor perfectly predicts the outcome)');
    const N = D.w && sp.wt === 'fw' ? D.w.reduce((t, v) => t + v, 0) : D.y.length, k = D.est.length;
    // the constant-only model, for the LR test and pseudo R2
    const D0 = { X: D.X.map(() => Float64Array.of(1)), y: D.y, w: D.w }, f0 = nocons ? null : this.ceGlmFit(D0, fam, link, null, null, offR, 0);
    const scores = D.X.map((x, i) => { const eta = D.X[i].reduce((t, v, j) => t + v * fit.b[j], offR ? offR[i] : 0), wi = D.w ? D.w[i] : 1, r = fam === 'binomial' ? this.ceBinD(link, eta, D.y[i], 1, this.ceLinkF(link)(eta))[0] : D.y[i] - this.ceLinkF(link)(eta)[0]; return Float64Array.from(x, v => v * wi * r); });
    const vc = this.ceVce({ info: fit.H.map(r => Array.from(r, v => -v)), hq: (X, O) => this.ceGlmF({ ...D, X }, fam, link, null, null, offR, false, 0)(O.to(fit.b), true).H.map(r => Array.from(r, v => -v)), scores, sp, D, kind: 'oim', n: N, robFactor: N / (N - 1), clFactor: (Gs) => Gs / (Gs - 1) });
    const M = this.ceMakeE(D, fit.b, vc.V);
    // build .163: after perfect prediction Stata's cloglog takes the constant alone at the share of all rows, those left out included
    let ll0 = f0 ? f0.ll : NaN, llT = NaN; if (D1 && f0 && D1.n > D.y.length) { const y1 = Array.from(D1.y, v => (v ? 1 : 0)), a = this.ceGlmFit({ X: y1.map(() => Float64Array.of(1)), y: y1, w: D1.w }, fam, link, null, null, off ? Float64Array.from(D1.rows, i => off.a[i]) : null, 0).b[0]; llT = ll0; ll0 = D.y.reduce((t, v, i) => { const x = Math.exp(a + (offR ? offR[i] : 0)); return t + (D.w ? D.w[i] : 1) * (v ? Math.log(-Math.expm1(-x)) : -x); }, 0); }
    const e = { cmd, title: cmd === 'probit' ? 'Probit regression' : cll ? 'Complementary log\u2013log regression' : lgt ? 'Logistic regression' : 'Poisson regression', depvar: D.dep, ...M, N, df_r: 0, ll: fit.ll, ll0, rank: k, family: fam, link, sample: D.sample, w: D.w ? D.wfull : null, wtype: sp.wt === 'fw' ? 'fweight' : sp.wt === 'pw' ? 'pweight' : sp.wt ? 'iweight' : '', vce: vc.vce, vcetype: vc.vce === 'robust' || vc.vce === 'cluster' ? 'Robust' : '', G: vc.G, clv: vc.clv, offset: off ? off.a : null, offName: off ? off.name : '', offKind: off ? off.kind : '', level: lvl, notes: D.notes };
    e.rules = D.rules || null; sp.ruleR = (D.rules || []).map(r => { const P = r.col.parts, q = p => this.cdRq(p.v), L = P.map(p => q(p) + ' == ' + (p.f ? this.crLit(p.code) : '1')); return P.length > 1 ? (r.lev ? '!(' + L.join(' & ') + ')' : L.join(' & ')) : P[0].f ? q(P[0]) + (r.lev ? ' != ' : ' == ') + this.crLit(P[0].code) : q(P[0]) + ' != ' + r.lev; }); sp.ruleR.forEach((t, j) => { D.rules[j].r = t; });   // the perfect-prediction rules, for predict (missing, rules, asif), and the rows they leave out, for R
    e.eform = cmd === 'poisson' && this.ceOptGet(sp.OL, 'irr', 3) !== undefined ? 'IRR' : (cmd === 'logistic' && this.ceOptGet(sp.OL, 'coef', 4) === undefined) || (cmd === 'logit' && this.ceOptGet(sp.OL, 'or', 2) !== undefined) ? 'Odds ratio' : cll && sp.OL.some(o => /^ef(o(rm?)?)?$/.test(o.k)) ? 'exp(b)' : '';
    if (fam === 'poisson') { let Dv = 0, X2 = 0; D.X.forEach((x, i) => { const mu = Math.exp(x.reduce((t, v, j) => t + v * fit.b[j], offR ? offR[i] : 0)), wi = D.w ? D.w[i] : 1; Dv += wi * this.ceDevI({ family: 'poisson' }, D.y[i], mu, 1); X2 += wi * (D.y[i] - mu) * (D.y[i] - mu) / mu; }); e.dev = { D: Dv, X2 }; }
    e.nocons = nocons; if (nocons || vc.vce === 'robust' || vc.vce === 'cluster') { const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; } else { e.chi2 = 2 * (e.ll - e.ll0); e.chi2df = k - 1; }
    if (Number.isFinite(llT) && !/^(robust|cluster|linearized)$/.test(vc.vce)) { const x = 2 * (e.ll - llT); e.foot = ['(Stata compares with the share of ones in all ' + this.fmtN(D1.n) + ' rows. In the ' + this.fmtN(D.y.length) + ' rows of the', ' model the test is LR chi2(' + e.chi2df + ') = ' + x.toFixed(2) + ', Prob > chi2 = ' + this._E.pChi2(x, e.chi2df).toFixed(4) + ')']; }
    e.head = cll ? this.lmCllHead(e, D, sp) : this.ceMLHead(e, e.title);
    return this.ceFinish(s, e, 'm <- glm(' + D.dep + ' ~ ' + (nocons ? '0 + ' : '') + this.ceRhs(D) + (off ? ' + offset(' + (off.kind === 'exposure' ? 'log(' + off.v + ')' : off.v) + ')' : '') + ', family = ' + (fam === 'binomial' ? 'binomial(link = "' + link + '")' : 'poisson') + ', data = df' + (D.w ? ', weights = ' + this.cdRq(sp.wv) : '') + ')\nsummary(m)');
  }

  // regress with noconstant, hascons, bn. factors or multiway clustering (vce(cluster a b)), as Stata's regress
  ceFitLS(s, sp) {
    if (sp.wt === 'iw' && (this.ceOptGet(sp.OL, 'robust', 1) !== undefined || this.ceOptGet(sp.OL, 'cluster', 2) !== undefined || !/^(ols)?$/i.test(String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim()))) throw new Error('iweights go with the ordinary standard errors here; for robust ones use [pw=] (sampling weights) or [fw=] (frequency weights). The model was not run.');   // build .161
    this.ceCheckOpts(sp, 'regress', [/^noh(e|$)/, /^nocon/, 'hascons', 'vce', 'robust', 'r', 'cluster', 'cl', /^clustert/, 'level', 'l', ...(sp.wt === 'fw' ? [/^bet?a?$/] : [])]);
    const beta = this.ceOptGet(sp.OL, 'beta', 1) !== undefined, hcM = String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim().match(/^hc([23])$/i), hc = hcM && sp.wt === 'fw' ? Number(hcM[1]) : 0; if (beta && (this.ceOptGet(sp.OL, 'cluster', 2) !== undefined || /^cl/i.test(String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim()))) throw new Error('options vce(cluster clustvar) and beta may not be combined. The model was not run.');
    const nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined, hascons = this.ceOptGet(sp.OL, 'hascons', 7) !== undefined, ctab = this.ceOptGet(sp.OL, 'clustertable', 8) !== undefined;
    if (nocons && hascons) throw new Error('noconstant and hascons are mutually exclusive');
    const lvl = this.ceLevelOf(sp); let D = this.ceDesign(sp, { cons: !nocons && !hascons }), hcFalse = false;
    if (hascons) { const q1 = this._E.lsqQR(D.est.length); D.X.forEach((x, i) => q1.add(x, 1, D.w ? D.w[i] : 1)); const r1 = q1.solve(1e-11); if (!(r1.rss < 1e-10 * D.X.length)) { hcFalse = true; D = this.ceDesign(sp, { cons: true }); D.notes.unshift('note: option hascons false.'); } }
    if (D.y.length < 2 && !(sp.wv && sp.wt === 'fw')) throw new Error('insufficient observations');   // build .154: r(2001), as in Stata
    const n = D.y.length, k = D.est.length, wt = sp.wv ? (sp.wt || 'aw') : '';
    let w = D.w; if (w && (wt === 'aw' || wt === 'pw')) { const sw = w.reduce((t, v) => t + v, 0); w = Float64Array.from(w, v => v * n / sw); }
    const N = w && wt === 'fw' ? w.reduce((t, v) => t + v, 0) : w && wt === 'iw' ? Math.floor(w.reduce((t, v) => t + v, 0) + 1e-9) : n, qr = this._E.lsqQR(k);   // build .161: importance weights: N is their sum without its decimals
    D.X.forEach((x, i) => qr.add(x, D.y[i], w ? w[i] : 1)); const sol = qr.solve(1e-11);
    if (sol.aliased && sol.aliased.length) throw new Error('the design is collinear');
    const b = Float64Array.from(sol.b), res = D.X.map((x, i) => D.y[i] - x.reduce((t, v, j) => t + v * b[j], 0));
    let rss = 0, sw = 0, swy = 0; res.forEach((r, i) => { const wi = w ? w[i] : 1; rss += wi * r * r; sw += wi; swy += wi * D.y[i]; }); if (N <= k) rss = 0;
    const c = nocons ? 0 : 1, ybar = swy / sw; let tss = 0; D.y.forEach((y, i) => { const wi = w ? w[i] : 1, d = c ? y - ybar : y; tss += wi * d * d; });
    const dfR = N - k, s2 = rss / (wt === 'iw' ? sw - k : dfR), dfM = k - c, mss = tss - rss, R2 = mss / tss, aR2 = 1 - s2 / (tss / (N - c));   // build .161: with iweights the variance divides by the sum of the weights as it is, less k
    const scores = D.X.map((x, i) => Float64Array.from(x, v => v * (w ? w[i] : 1) * res[i]));
    const XtWX = Array.from({ length: k }, () => new Float64Array(k)); D.X.forEach((x, i) => { const wi = w ? w[i] : 1; for (let a = 0; a < k; a++) { if (!x[a]) continue; for (let b2 = 0; b2 < k; b2++) XtWX[a][b2] += wi * x[a] * x[b2]; } });
    // build .159: hc2 and hc3 with frequency weights: h the leverage of a row of the expanded data ([R] regress, Methods and formulas (10) and (12))
    const hcS = hc ? D.X.map((x, i) => { let h = 0; for (let a = 0; a < k; a++) for (let b2 = 0; b2 < k; b2++) h += x[a] * sol.inv[a][b2] * x[b2]; const q = 1 - h, f = q > 1e-12 ? (hc === 3 ? 1 / q : 1 / Math.sqrt(q)) : 0; return Float64Array.from(scores[i], v => v * f); }) : scores;
    const vc = this.ceVce({ info: XtWX, bread: sol.inv.map(r => Float64Array.from(r)), hq: hc ? null : X => this.xtCross(X, w), scores: hcS, sp: hc ? { ...sp, OL: [...sp.OL.filter(o => !/^vce$/.test(o.k)), { k: 'vce', v: 'robust' }] } : sp, D, kind: 'ols', n: N, robFactor: hc ? 1 : N / (N - k), clFactor: Gs => Gs / (Gs - 1) * (N - 1) / (N - k) });
    if (vc.vce === 'ols') vc.V = sol.inv.map(r => Float64Array.from(r, v => v * s2)); if (hc) vc.vce = 'hc' + hc;
    const M = this.ceMakeE(D, b, vc.V), rob = vc.vce !== 'ols';
    const e = { cmd: 'regress', title: 'Linear regression', depvar: D.dep, ...M, N, df_r: vc.G ? Math.min(...vc.G) - 1 : dfR, rank: k, family: 'gaussian', link: 'identity', sample: D.sample, w: w ? (() => { const a = new Float64Array(this._raw.n); D.rows.forEach((i, q) => { a[i] = w[q]; }); return a; })() : null, wtype: wt === 'fw' ? 'fweight' : wt === 'pw' ? 'pweight' : wt === 'iw' ? 'iweight' : wt ? 'aweight' : '', vce: vc.vce, vcetype: rob ? 'Robust' + (hc ? ' HC' + hc : '') : '', G: vc.G, clv: vc.clv, level: lvl, notes: D.notes, rmse: Math.sqrt(s2) };
    e.bt = beta; e.betas = () => { const at = a => { let m = 0, v = 0; D.X.forEach((x, i) => { m += (w ? w[i] : 1) * (a < 0 ? D.y[i] : x[a]) / sw; }); D.X.forEach((x, i) => { v += (w ? w[i] : 1) * ((a < 0 ? D.y[i] : x[a]) - m) ** 2; }); return Math.sqrt(v); }, sy = at(-1), B = new Float64Array(e.cols.length).fill(NaN); D.est.forEach((j, a) => { if (D.cols[j].parts.length) B[j] = b[a] * at(a) / sy; }); return B; };
    e.rss = rss; e.mss = mss; e.rmse = Math.sqrt(s2); e.noc0 = nocons;   // build .152: e(rss), e(mss), e(rmse), e(r2), e(F) of a model fitted here
    e.ll = -0.5 * N * (Math.log(2 * Math.PI) + Math.log(rss / N) + 1); e.ll0 = c ? -0.5 * N * (Math.log(2 * Math.PI) + Math.log(tss / N) + 1) : NaN;
    const R = (x, w2) => String(x).padStart(w2), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', head = [];
    if (!rob) head.push(...this.ceAovHead(mss, rss, dfM, dfR, N, aR2, s2));
    else if (vc.G && vc.G.length > 1) {
      // build .132: multiway clustering as Stata 19 prints it — the clusters per combination of the cluster variables
      // (each subset: idcode, grade, idcode#grade) with min / avg / max, the combinations table under clustertable, and
      // the note naming the variables under the table
      const wa = this.ceWaldAll(e); if (vc.pos !== undefined && (vc.lost || vc.pos < dfM)) { wa.q = Math.min(dfM, vc.pos); wa.W = NaN; }
      if (vc.pos !== undefined) e.notes = [...(e.notes || []), 'note: multiway-cluster variance–covariance matrix is not positive', '      semidefinite.', ...(vc.lost ? ['      (its positive part is lost in rounding: these standard errors say nothing;', '       centre the predictors, or cluster by one variable)'] : [])];
      const F = wa.q ? wa.W / wa.q : NaN, m = vc.clv.length, combos = [];
      for (let sz = 1; sz <= m; sz++) { const pick = (st, acc) => { if (acc.length === sz) { combos.push(acc); return; } for (let j = st; j < m; j++) pick(j + 1, [...acc, j]); }; pick(0, []); }
      const cnt = combos.map(cb => { const arrs = this.ceClusters(cb.map(j => vc.clv[j]), D.rows); return new Set(D.rows.map((_, q) => arrs.map(a => a[q]).join('\u0001'))).size; });
      const mn = this.fmtN(Math.min(...cnt)), av = this.fmtN(Math.round(cnt.reduce((t, v) => t + v, 0) / cnt.length)), mx = this.fmtN(Math.max(...cnt)), lw = Math.max(mn.length, av.length, mx.length);
      const rmse = Math.sqrt(s2), right = [['Number of obs', this.fmtN(N)], ['Cluster comb.', String(combos.length)], ['F(' + wa.q + ', ' + e.df_r + ')', Number.isFinite(F) ? F.toFixed(2) : '.'], ['Prob > F', f4(this._E.pF(F, wa.q, e.df_r))], ['R-squared', f4(R2)], ['Adj R-squared', f4(aR2)], ['Root MSE', rmse.toFixed(4).length <= 6 ? rmse.toFixed(4) : String(Number(rmse.toPrecision(5)))]];
      const left = ['Linear regression', 'Clusters per comb.:', '  min = ' + R(mn, lw), '  avg = ' + R(av, lw), '  max = ' + R(mx, lw)], rw = Math.max(6, ...right.map(x => x[1].length));
      right.forEach((x, q) => head.push((left[q] || '').padEnd(62 - rw) + x[0].padEnd(14) + '= ' + R(x[1], rw)));
      if (ctab) head.push('-'.repeat(31), '                    |  Clusters', 'Cluster combination | per comb.', '--------------------+----------', ...combos.map((cb, q) => R(cb.map(j => vc.clv[j]).join('#'), 19) + ' |' + R(this.fmtN(cnt[q]), 10)), '-'.repeat(31));
      head.push('', '(Std. err. adjusted for multiway clustering)'.padStart(78));
      const nm = vc.clv; e.foot = ['Cluster combinations formed by ' + (nm.length === 2 ? nm.join(' and ') : nm.slice(0, -1).join(', ') + ', and ' + nm[nm.length - 1]) + '.'];
    }
    else { const H = (l, kk, v) => l.padEnd(48) + kk.padEnd(18) + '=' + R(v, 11), wa = this.ceWaldAll(e), F = wa.q ? wa.W / wa.q : NaN;
      head.push(H('Linear regression', 'Number of obs', this.fmtN(N)));
      head.push(H('', 'F(' + wa.q + ', ' + e.df_r + ')', Number.isFinite(F) ? F.toFixed(2) : dfM ? '.' : '0.00'), H('', 'Prob > F', f4(this._E.pF(F, wa.q, e.df_r))), H('', 'R-squared', f4(R2)), H('', 'Root MSE', this.ceRmse(Math.sqrt(s2))), '');   // build .154: no adjusted R-squared with robust errors, as Stata 19
      if (vc.G) head.push(('(Std. err. adjusted for ' + this.fmtN(vc.G[0]) + ' clusters in ' + vc.clv[0] + ')').padStart(78)); }
    // build .132: Stata reports the total of analytic weights first
    if ((wt === 'aw' || wt === 'pw') && D.w) { const t = D.w.reduce((a, v) => a + v, 0); head.unshift('(sum of wgt is ' + this.tqWgt(t) + ')', ''); }
    e.head = head;
    if (ctab && vc.G && vc.G.length === 1) { e.foot = ['', 'Cluster variable |   Clusters', '-----------------+-----------', ...vc.clv.map((v, j) => R(v, 16) + ' |' + R(this.fmtN(vc.G[j]), 11))]; }
    return this.ceFinish(s, e, 'm <- lm(' + D.dep + ' ~ ' + (nocons || hascons && !hcFalse ? '0 + ' : '') + this.ceRhs(D, nocons || hascons && !hcFalse) + ', data = df' + (w ? ', weights = ' + this.cdRq(sp.wv) : '') + ')\n' + (vc.clv ? 'lmtest::coeftest(m, vcov = sandwich::vcovCL(m, cluster = ~ ' + vc.clv.join(' + ') + '))' : 'summary(m)'));
  }
  // regress's header: the analysis of variance and the fit statistics (also regress alone after anova, build .154)
  ceAovHead(mss, rss, dfM, dfR, N, ar2, v2) {
    const R = (x, w2) => String(x).padStart(w2), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', ss = v => (Number.isFinite(v) ? this.cqG0(v, 11) : '.');   // build .161: 9 digits, 5 with an exponent
    const tss = mss + rss, s2 = v2 !== undefined ? v2 : rss / dfR, R2 = mss / tss, aR2 = ar2 !== undefined ? ar2 : 1 - (1 - R2) * (N - 1) / dfR, R2f = (l, kk, v) => l + '   ' + kk.padEnd(16) + '=' + R(v, 10), top = '-------------+----------------------------------', F = (mss / dfM) / s2;
    return [R2f('      Source |       SS           df       MS   ', 'Number of obs', this.fmtN(N)), R2f(top, 'F(' + dfM + ', ' + dfR + ')', Number.isFinite(F) ? F.toFixed(2) : dfM ? '.' : '0.00'), R2f('       Model |' + R(ss(mss), 12) + R(dfM, 10) + R(dfM ? ss(mss / dfM) : '.', 12), 'Prob > F', dfM ? f4(this._E.pF(F, dfM, dfR)) : '.'),
      R2f('    Residual |' + R(ss(rss), 12) + R(this.fmtN(dfR), 10) + R(ss(rss / dfR), 12), 'R-squared', f4(R2)), R2f(top, 'Adj R-squared', f4(aR2)), R2f('       Total |' + R(ss(tss), 12) + R(this.fmtN(dfM + dfR), 10) + R(ss(tss / (dfM + dfR)), 12), 'Root MSE', Number.isFinite(s2) ? this.ceRmse(Math.sqrt(s2)) : '.'), ''];
  }
  // negative binomial (mean dispersion, NB2): Newton on (b, ln alpha), the observed information
  ceFitNB(s, sp) {
    if (sp.wt === 'aw') throw new Error('aweights not allowed\n(' + 'nbreg' + ' takes [fw=], [pw=] and [iw=], as in Stata)');   // build .161
    this.ceCheckOpts(sp, 'nbreg', [/^noh(e|$)/, 'nolog', 'nolo', 'log', 'level', 'l', 'vce', 'robust', 'r', 'cluster', 'cl', /^exp/, /^off/, 'irr', /^nocon/, /^disp/, 'iterate', 'difficult']);
    const dsp = this.ceOptGet(sp.OL, 'dispersion', 4); if (dsp !== undefined && !/^m(e(a(n)?)?)?$/i.test(String(dsp).trim())) throw new Error('dispersion(constant) is not available here — nbreg fits dispersion(mean)');
    const lvl = this.ceLevelOf(sp), off = this.ceOffsetOf(sp), nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined;
    const D = this.ceDesign(sp, { rm: true, cons: !nocons, extra: off ? [off.a] : [] }), offR = off ? Float64Array.from(D.rows, i => off.a[i]) : null;
    if (D.y.some(v => v < 0 || v !== Math.round(v))) throw new Error(D.dep + ' must be a nonnegative count');
    const me = this, nbF = (Dx) => { const X = Dx.X, y = Dx.y, w = Dx.w, n = X.length, k = X[0].length;
      return (th, wantH) => { let ll = 0; const g = new Float64Array(k + 1), H = wantH ? Array.from({ length: k + 1 }, () => new Float64Array(k + 1)) : null, la = th[k], al = Math.exp(la), m = 1 / al;
        for (let i = 0; i < n; i++) { const x = X[i]; let eta = offR ? offR[i] : 0; for (let j = 0; j < k; j++) eta += x[j] * th[j]; const mu = Math.exp(eta), yi = y[i], wi = w ? w[i] : 1, lmm = Math.log(m + mu);
          // build .154: the gamma functions as sums over the count, exact when alpha is close to 0 (their differences lost all digits)
          let sl = 0, sd = 0, st = 0; const L1 = Math.log1p(mu / m); if (yi <= 400) for (let q = 0; q < yi; q++) { const v = m + q; sl += Math.log(v / (m + mu)); sd += 1 / v; st -= 1 / (v * v); } else { sl = me.ceLgam(yi + m) - me.ceLgam(m) - yi * lmm; sd = me.ceDigam(yi + m) - me.ceDigam(m); st = me.ceTrigam(yi + m) - me.ceTrigam(m); }
          ll += wi * (sl - me.ceLgam(yi + 1) + yi * eta - m * L1);
          const sb = wi * (yi - mu) / (1 + al * mu); for (let j = 0; j < k; j++) g[j] += sb * x[j];
          const dm = sd - L1 + (mu - yi) / (m + mu); g[k] += -m * wi * dm;
          if (wantH) { const mp = m + mu, hee = -m * mu * (m + yi) / (mp * mp), hmm = st + mu / (m * mp) - (mu - yi) / (mp * mp), hme = (yi - mu) * mu / (mp * mp), htt = m * dm + m * m * hmm, hte = -m * hme;
            for (let a = 0; a < k; a++) { if (!x[a]) continue; const xa = wi * x[a]; for (let b2 = 0; b2 <= a; b2++) H[a][b2] += xa * hee * x[b2]; H[k][a] += xa * hte; } H[k][k] += wi * htt; } }
        if (H) for (let a = 0; a <= k; a++) for (let b2 = 0; b2 < a; b2++) H[b2][a] = H[a][b2];
        return { ll, g, H }; }; };
    const start = (Dx) => { const pf = this.ceGlmFit(Dx, 'poisson', 'log', null, null, offR, 0); let a = 0, d = 0; Dx.X.forEach((x, i) => { const mu = Math.exp(x.reduce((t, v, j) => t + v * pf.b[j], offR ? offR[i] : 0)); a += (Dx.y[i] - mu) * (Dx.y[i] - mu) - Dx.y[i]; d += mu * mu; }); return { th: [...pf.b, Math.log(Math.max(0.05, a / d))], pois: pf }; };
    const s1 = start(D), edge = th => th[th.length - 1] < -20, O = this.xtOrth(D.X), fit = this.ceNewton(nbF(O.on ? { ...D, X: O.X } : D), O.to(s1.th), 300, edge); if (!fit.conv) throw new Error('convergence not achieved'); if (O.on) { fit.th = O.back(fit.th); fit.H = nbF(D)(fit.th, true).H; }
    const zero = fit.th[fit.th.length - 1] < -20; if (zero) this.ceAlpha0(fit.H);
    const D0 = { X: D.X.map(() => Float64Array.of(1)), y: D.y, w: D.w }, s0 = start(D0), fit0 = nocons ? null : this.ceNewton(nbF(D0), s0.th, 300, edge);
    const k = D.est.length, N = D.w && sp.wt === 'fw' ? D.w.reduce((t, v) => t + v, 0) : D.y.length;
    const f = nbF(D), eps = 1e-6, scores = D.X.map((x, i) => { const one = { X: [x], y: [D.y[i]], w: D.w ? [D.w[i]] : null }; const gi = (th => { const al = Math.exp(th[k]), m = 1 / al; let eta = offR ? offR[i] : 0; for (let j = 0; j < k; j++) eta += x[j] * th[j]; const mu = Math.exp(eta), yi = D.y[i], wi = D.w ? D.w[i] : 1, lmm = Math.log(m + mu), out = new Float64Array(k + 1); const sb = wi * (yi - mu) / (1 + al * mu); for (let j = 0; j < k; j++) out[j] = sb * x[j]; out[k] = -m * wi * (this.ceDigam(yi + m) - this.ceDigam(m) + Math.log(m) - lmm + (mu - yi) / (m + mu)); if (zero) out[k] = 0; return out; })(fit.th); return gi; });
    const vc = this.ceVce({ info: fit.H.map(r => Array.from(r, v => -v)), hq: (X, O) => { const h = nbF({ ...D, X })(O.to(fit.th), true).H; if (zero) this.ceAlpha0(h); return h.map(r => Array.from(r, v => -v)); }, scores, sp, D, kind: 'oim', n: N, robFactor: N / (N - 1), clFactor: Gs => Gs / (Gs - 1) });
    const lnaCol = { name: '/lnalpha', parts: null, eq: 'lnalpha', omit: '' }, M = this.ceMakeE(D, fit.th, vc.V, [lnaCol]);
    const e = { cmd: 'nbreg', title: 'Negative binomial regression', depvar: D.dep, ...M, N, df_r: 0, ll: fit.ll, ll0: fit0 ? fit0.ll : NaN, rank: zero ? k : k + 1, family: 'nbinomial', link: 'log', alpha: Math.exp(fit.th[k]), sample: D.sample, w: D.w ? D.wfull : null, wtype: sp.wt === 'fw' ? 'fweight' : sp.wt === 'pw' ? 'pweight' : sp.wt ? 'iweight' : '', vce: vc.vce, vcetype: vc.vce === 'robust' || vc.vce === 'cluster' ? 'Robust' : '', G: vc.G, clv: vc.clv, offset: off ? off.a : null, offName: off ? off.name : '', offKind: off ? off.kind : '', level: lvl, notes: D.notes };
    e.eform = this.ceOptGet(sp.OL, 'irr', 3) !== undefined ? 'IRR' : '';
    e.nocons = nocons; if (nocons || vc.vce === 'robust' || vc.vce === 'cluster') { const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; } else { e.chi2 = 2 * (e.ll - e.ll0); e.chi2df = k - 1; }
    e.head = this.ceMLHead(e, e.title, 'Dispersion: mean');
    const ja = e.cols.length - 1, la = e.b[ja], sla = Math.sqrt(e.V[ja][ja]), cr = this._E.critInv(1 - lvl / 100, 0), R = (x, w2) => String(x).padStart(w2), G = v => this.stataG(v);
    e.after = this.ceAlphaRow(la, sla, cr);
    if (vc.vce !== 'robust' && vc.vce !== 'cluster') { e.ll_c = s1.pois.ll; const lr = Math.max(0, 2 * (fit.ll - s1.pois.ll)), pv = lr > 0 ? this._E.pChi2(lr, 1) / 2 : 1; e.foot = [this.ceLrAlpha(lr, pv, e.b[e.cols.length - 1])]; }
    return this.ceFinish(s, e, 'm <- MASS::glm.nb(' + D.dep + ' ~ ' + (nocons ? '0 + ' : '') + this.ceRhs(D) + (off ? ' + offset(' + (off.kind === 'exposure' ? 'log(' + off.v + ')' : off.v) + ')' : '') + ', data = df)\nsummary(m)');
  }
  // build .142: qreg as Stata 19 fits and prints it. The linear-programming solution (Barrodale–Roberts, as R's rq);
  // standard errors under Stata's default vce(iid): V = s² τ(1 − τ)(X′X)⁻¹ with the sparsity s from the fits at
  // τ ± h at the mean of the predictors and the Hall–Sheather bandwidth h at the confidence level ([R] qreg,
  // Methods and formulas). It ran the Tests page (R's se = "nid") and printed R's table.
  ceFitQreg(s, sp) {
    this.ceCheckOpts(sp, 'qreg', [/^q(u(a(n(t(i(le?)?)?)?)?)?)?$/, 'level', 'l', 'vce', 'nolog', 'nolo', 'log', 'iterate', /^wls/]);
    const lvl = this.ceLevelOf(sp), vo = String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim();
    const rb = /^r(o(b(u(s(t)?)?)?)?)?$/i.test(vo); if (vo && !rb && !/^iid$/i.test(vo)) throw new Error('qreg, vce(' + vo + ') is not available here yet — vce(iid), the default, and vce(robust) are, with the fitted density and the Hall–Sheather bandwidth. Nothing was run.');
    if (sp.wv) throw new Error('weights with qreg are not available here yet. Nothing was run.');
    const qo = sp.OL.find(o => /^q(u(a(n(t(i(le?)?)?)?)?)?)?$/.test(o.k)); let q = qo ? Number(qo.v) : 0.5; if (q >= 1) q /= 100;
    if (!(q > 0 && q < 1)) throw new Error('quantile() must be between 0 and 1 (or 1 and 99)');
    const D = this.ceDesign(sp, { cons: true }), X = D.X.map(r => Array.from(r)), y = Array.from(D.y), n = y.length, k = X[0].length;
    if (n <= k) throw new Error('insufficient observations');
    const RQ = this._E.gmLib.rq, LA = this._E.gmLib.la, warn = [], fit = RQ.rqFit(X, y, q, warn), alt = this.ceRqAlt(X, y, q, fit.coef); if (alt) { fit.coef = alt; warn.push('Solution may be nonunique'); }
    let h = RQ.bandwidthRq(q, n, true, 1 - lvl / 100); while (q - h <= 0 || q + h >= 1) h /= 2;
    const bh = RQ.rqFit(X, y, q + h).coef, bl = RQ.rqFit(X, y, q - h).coef, xbar = X[0].map((_, j) => X.reduce((t, r) => t + r[j], 0) / n);
    const sps = xbar.reduce((t, v, j) => t + v * (bh[j] - bl[j]), 0) / (2 * h), XtXi = LA.inv(LA.crossprod(X)), fi = rb ? X.map(r => Math.max(0, 2 * h / (r.reduce((t, v, j) => t + v * (bh[j] - bl[j]), 0) - 1.4901161193847656e-8))) : null;
    // build .154: vce(robust): the densities at each row from the fits at q + h and q - h, 2h/x'(b(q+h) - b(q-h)) ([R] qreg; Koenker 2005, 4.2)
    const V = rb ? (() => { const A = LA.inv(LA.crossprod(X.map((r, i) => r.map(v => v * Math.sqrt(fi[i])))));   return LA.mul(LA.mul(A, LA.crossprod(X)), A).map(r => r.map(v => v * q * (1 - q))); })() : XtXi.map(r => r.map(v => v * sps * sps * q * (1 - q)));
    // the raw sum of deviations is about the floor(nτ)-th smallest value, as Stata reports it ("about 4187" for τ = .25
    // in the auto data: not the value that minimizes the sum, 4195)
    // (build .154: above the median it counts from the top: "about 6342", the 56th of 74, for tau = .75)
    const ys = y.slice().sort((a, b) => a - b), qv = ys[Math.max(0, (q <= 0.5 ? Math.floor(n * q + 1e-9) : n - Math.floor(n * (1 - q) + 1e-9)) - 1)], raw = y.reduce((t, v) => t + (v - qv) * (q - (v < qv ? 1 : 0)), 0), f0 = { coef: [qv] };
    const mn = fit.rho, R = (x, w) => String(x).padStart(w), G = v => this.stataG(v);
    const e = { cmd: 'qreg', title: (q === 0.5 ? 'Median' : G(q) + ' Quantile') + ' regression', depvar: D.dep, ...this.ceMakeE(D, fit.coef, V), N: n, df_r: n - k, level: lvl, q, sample: D.sample, notes: D.notes,
      sum_adev: mn, sum_rdev: raw, q_v: f0.coef[0], sparsity: sps, bwidth: h, rank: k, vce: rb ? 'robust' : 'iid', vcetype: rb ? 'Robust' : '', family: 'gaussian', link: 'identity' };
    e.head = [e.title.padEnd(52) + 'Number of obs =' + R(this.fmtN(n), 11), '  Raw sum of deviations ' + R(G(raw), 8) + ' (about ' + G(f0.coef[0]) + ')', ('  Min sum of deviations ' + R(G(mn), 8)).padEnd(52) + 'Pseudo R2     =' + R((1 - mn / raw).toFixed(4), 11), ''];
    if (warn.some(w => /nonunique/.test(w))) e.notes = [...(e.notes || []), 'note: alternate solutions exist.'];
    return this.ceFinish(s, e, 'm <- quantreg::rq(' + D.dep + ' ~ ' + this.ceRhs(D) + ', tau = ' + this.crNum(q) + ', data = df)' + (alt ? '\nm$coefficients[] <- c(' + [(D.cols.some(c => !c.parts.length) ? fit.coef[k - 1] : 0), ...fit.coef.slice(0, k - 1)].map(v => this.crNum(v)).join(', ') + ')   # several solutions fit equally well: the one that Stata takes' : '') + '\nsummary(m)');
  }
  // build .154: when several lines fit equally well (a zero residual whose dual value is at its bound) Stata ends on the solution with the
  // larger constant in both cases of its log; the simplex here may end on another. Returns that solution, or null when there is one only
  ceRqAlt(X, y, q, b0) {
    const n = y.length, k = b0.length, LA = this._E.gmLib.la, sc = Math.max(1, ...y.map(Math.abs)), eps = 1e-9 * sc, dot = (r, b) => r.reduce((t, v, j) => t + v * b[j], 0), seen = [b0.slice()];
    for (let at = 0; at < seen.length && seen.length < 40; at++) { const b = seen[at], r = X.map((x, i) => y[i] - dot(x, b)), H = r.map((v, i) => Math.abs(v) <= eps ? i : -1).filter(i => i >= 0); if (H.length !== k) continue;
      const g = new Array(k).fill(0); r.forEach((v, i) => { if (Math.abs(v) > eps) { const w = q - (v < 0 ? 1 : 0); X[i].forEach((x, j) => { g[j] += w * x; }); } }); let inv; try { inv = LA.inv(H.map(i => X[i])); } catch (e) { continue; }
      const z = H.map((_, a) => -g.reduce((t, v, j) => t + v * inv[j][a], 0));   // the zero residuals' dual values, between q - 1 and q
      z.forEach((v, a) => { const s = Math.abs(v - q) < 1e-7 ? -1 : Math.abs(v - q + 1) < 1e-7 ? 1 : 0; if (!s) return; const d = inv.map(row => s * row[a]); let t = Infinity; r.forEach((e, i) => { if (Math.abs(e) <= eps) return; const m = dot(X[i], d); if (e * m > 0 && e / m < t) t = e / m; }); if (!(t < Infinity)) return; const c = b.map((v2, j) => v2 + t * d[j]); if (!seen.some(o => o.every((v2, j) => Math.abs(v2 - c[j]) <= 1e-8 * (1 + Math.abs(v2))))) seen.push(c); }); }
    if (seen.length < 2) return null; return seen.reduce((m, c) => c[k - 1] > m[k - 1] + 1e-12 * sc ? c : m, seen[0]);
  }
  // the columns of an ordered model for xtOrth: the cutpoints stand for the constant, so the columns are taken around their means m and
  // each cutpoint gives up m'b; to, back, var and row follow
  ceOrdO(X) {
    const n = X.length, k = n ? X[0].length : 0, same = this.xtOrth([]); same.X = X; if (!k || n <= k) return same; const m = new Float64Array(k); X.forEach(x => { for (let j = 0; j < k; j++) m[j] += x[j] / n; });
    const O = this.xtOrth(X.map(x => Float64Array.of(1, ...x))); if (!O.on) return same; const Q = this.xtOrth(X.map(x => Float64Array.from(x, (v, j) => v - m[j])), true); if (!Q.on) return same;
    const dot = b => { let t = 0; for (let j = 0; j < k; j++) t += m[j] * b[j]; return t; }, sh = (v, s) => { const o = Float64Array.from(v), t = s * dot(v); for (let j = k; j < o.length; j++) o[j] += t; return o; };
    return { X: Q.X, on: true, to: b => Q.to(sh(b, -1)), back: t => sh(Q.back(t), 1), row: u => { const o = Float64Array.from(u); let t = 0; for (let j = k; j < o.length; j++) t += u[j]; for (let j = 0; j < k; j++) o[j] += t * m[j]; return Q.row(o); },
      var: V => { const T = Q.var(V).map(r => sh(r, 1)), c = T.length; for (let j = 0; j < c; j++) { const q = sh(T.map(r => r[j]), 1); for (let i = 0; i < c; i++) T[i][j] = q[i]; } for (let i = 0; i < c; i++) for (let j = 0; j < i; j++) T[i][j] = T[j][i] = (T[i][j] + T[j][i]) / 2; return T; } };
  }
  // ordered probit: Newton on (b, cutpoints), the observed information
  ceFitOrd(s, sp, link) {
    if (sp.wt === 'aw') throw new Error('aweights not allowed\n(' + 'o' + link + ' takes [fw=], [pw=] and [iw=], as in Stata)');   // build .161
    this.ceCheckOpts(sp, 'o' + link, [/^noh(e|$)/, 'nolog', 'nolo', 'log', 'level', 'l', 'vce', 'robust', 'r', 'cluster', 'cl', 'iterate', 'difficult', ...(link === 'logit' ? ['or'] : [])]);
    const lvl = this.ceLevelOf(sp), D = this.ceDesign(sp, { rm: true, cons: false, cutCons: true, ycodes: true });
    const ylev = [...new Set(D.y)].sort((a, b2) => a - b2), J = ylev.length; if (J < 2) throw new Error('outcome does not vary'); if (J > 50) throw new Error(D.dep + ' has ' + J + ' values — too many outcomes for an ordered model');
    const yi = D.y.map(v => ylev.indexOf(v)), lf = this.ceLinkF(link), k = D.est.length, n = D.y.length;
    const Fc = z => z === Infinity ? [1, 0, 0] : z === -Infinity ? [0, 0, 0] : lf(z), Fbar = z => z === Infinity ? 0 : z === -Infinity ? 1 : lf(-z)[0];
    const fOf = DX => (th, wantH) => { let ll = 0; const g = new Float64Array(k + J - 1), K = k + J - 1, H = wantH ? Array.from({ length: K }, () => new Float64Array(K)) : null;
      for (let i = 0; i < n; i++) { const x = DX[i], j = yi[i], wi = D.w ? D.w[i] : 1; let eta = 0; for (let q = 0; q < k; q++) eta += x[q] * th[q];
        const a = j < J - 1 ? th[k + j] - eta : Infinity, c = j > 0 ? th[k + j - 1] - eta : -Infinity, A = Fc(a), C = Fc(c);
        const P = (a > 0 && c > 0) ? Fbar(c) - Fbar(a) : A[0] - C[0]; if (!(P > 0)) return { ll: -Infinity, g };
        ll += wi * Math.log(P); const dE = -(A[1] - C[1]) / P;
        for (let q = 0; q < k; q++) g[q] += wi * dE * x[q]; if (j < J - 1) g[k + j] += wi * A[1] / P; if (j > 0) g[k + j - 1] -= wi * C[1] / P;
        if (H) { // ∂²lnP = ∂²P/P − ∂P∂P'/P², in η (then x), κ_j and κ_{j−1}
          const pE = -(A[1] - C[1]), pA = j < J - 1 ? A[1] : 0, pC = j > 0 ? -C[1] : 0, ia = k + j, ic = k + j - 1;
          const hEE = (A[2] - C[2]) / P - pE * pE / (P * P), hEA = -A[2] / P - pE * pA / (P * P), hEC = C[2] / P - pE * pC / (P * P), hAA = A[2] / P - pA * pA / (P * P), hCC = -C[2] / P - pC * pC / (P * P), hAC = -pA * pC / (P * P);
          for (let a = 0; a < k; a++) { if (!x[a]) continue; const xa = wi * x[a]; for (let b2 = 0; b2 <= a; b2++) H[a][b2] += xa * hEE * x[b2]; if (j < J - 1) H[ia][a] += xa * hEA; if (j > 0) H[ic][a] += xa * hEC; }
          if (j < J - 1) H[ia][ia] += wi * hAA; if (j > 0) H[ic][ic] += wi * hCC; if (j > 0 && j < J - 1) H[ia][ic] += wi * hAC; } }
      if (H) for (let a = 0; a < K; a++) for (let b2 = 0; b2 < a; b2++) { if (b2 < k && a < k) H[b2][a] = H[a][b2]; else { const v = H[a][b2] || H[b2][a]; H[a][b2] = v; H[b2][a] = v; } }
      return { ll, g, H }; };
    const cnt = new Array(J).fill(0); yi.forEach((j, i) => { cnt[j] += D.w ? D.w[i] : 1; }); const tot = cnt.reduce((t, v) => t + v, 0);
    let acc = 0; const cut0 = []; for (let j = 0; j < J - 1; j++) { acc += cnt[j]; const p = acc / tot; cut0.push(link === 'probit' ? this.ceQnorm(p) : Math.log(p / (1 - p))); }
    const O = this.ceOrdO(D.X), f = fOf(D.X), fit = this.ceNewton(fOf(O.X), O.to([...new Array(k).fill(0), ...cut0]), 300); if (!fit.conv) throw new Error('convergence not achieved');
    if (O.on) { fit.th = O.back(fit.th); fit.H = f(fit.th, true).H; }
    const ll0 = cnt.reduce((t, c2) => t + (c2 > 0 ? c2 * Math.log(c2 / tot) : 0), 0), N = D.w && sp.wt === 'fw' ? tot : n;
    const scores = D.X.map((x, i) => { const out = new Float64Array(k + J - 1), j = yi[i], wi = D.w ? D.w[i] : 1, th = fit.th; let eta = 0; for (let q = 0; q < k; q++) eta += x[q] * th[q]; const a = j < J - 1 ? th[k + j] - eta : Infinity, c = j > 0 ? th[k + j - 1] - eta : -Infinity, A = Fc(a), C = Fc(c), P = (a > 0 && c > 0) ? Fbar(c) - Fbar(a) : A[0] - C[0], dE = -(A[1] - C[1]) / P; for (let q = 0; q < k; q++) out[q] = wi * dE * x[q]; if (j < J - 1) out[k + j] += wi * A[1] / P; if (j > 0) out[k + j - 1] -= wi * C[1] / P; return out; });
    const vc = this.ceVce({ info: fit.H.map(r => Array.from(r, v => -v)), O, hq: X => fOf(X)(O.to(fit.th), true).H.map(r => Array.from(r, v => -v)), scores, sp, D, kind: 'oim', n: N, robFactor: N / (N - 1), clFactor: Gs => Gs / (Gs - 1) });
    const cutCols = ylev.slice(0, -1).map((_, j) => ({ name: '/cut' + (j + 1), parts: null, cut: j, eq: 'cut' + (j + 1), omit: '' })), M = this.ceMakeE(D, fit.th, vc.V, cutCols);
    const e = { cmd: 'o' + link, title: 'Ordered ' + (link === 'logit' ? 'logistic' : link) + ' regression', depvar: D.dep, ...M, N, df_r: 0, ll: fit.ll, ll0, rank: k + J - 1, family: 'ordinal', link, J, ylev, cutAt: M.cols.findIndex(c => c.cut === 0), sample: D.sample, w: D.w ? D.wfull : null, wtype: sp.wt === 'fw' ? 'fweight' : sp.wt === 'pw' ? 'pweight' : sp.wt ? 'iweight' : '', vce: vc.vce, vcetype: vc.vce === 'robust' || vc.vce === 'cluster' ? 'Robust' : '', G: vc.G, clv: vc.clv, level: lvl, notes: D.notes };
    if (link === 'logit' && this.ceOptGet(sp.OL, 'or', 2) !== undefined) e.eform = 'Odds ratio';
    if (vc.vce === 'robust' || vc.vce === 'cluster') { const wa = this.ceWaldAll(e); e.chi2 = wa.W; e.chi2df = wa.q; } else { e.chi2 = 2 * (e.ll - e.ll0); e.chi2df = k; }
    e.head = this.ceMLHead(e, e.title);
    return this.ceFinish(s, e, 'm <- MASS::polr(factor(' + D.dep + ') ~ ' + this.ceRhs(D) + ', data = df, method = "' + (link === 'logit' ? 'logistic' : link) + '", Hess = TRUE)\nsummary(m)');
  }
  // glm: families and links as Stata's glm; ML (Newton, the observed information) by default, irls for Fisher scoring
  ceFitGlm(s, sp) {
    this.ceCheckOpts(sp, 'glm', [/^f(a(m(i(l(y)?)?)?)?)?$/, /^l(i(n(k)?)?)?$/, 'irls', 'vce', 'robust', 'r', 'cluster', 'cl', /^exp/, /^off/, 'eform', 'nolog', 'nolo', 'log', /^nohead/, 'ltol', 'iterate', 'tolerance', 'level', /^nocon/, 'scale']);
    const famS = String(this.ceOptGet(sp.OL, 'family', 1) || 'gaussian').trim().split(/\s+/), linkS = this.ceOptGet(sp.OL, 'link', 1);
    const fn = famS[0].toLowerCase(), fam = /^gau|^nor/.test(fn) ? 'gaussian' : /^ig|^inv/.test(fn) ? 'igaussian' : /^b/.test(fn) ? 'binomial' : /^p/.test(fn) ? 'poisson' : /^nb|^neg/.test(fn) ? 'nbinomial' : /^gam/.test(fn) ? 'gamma' : null;
    if (!fam) throw new Error('family(' + famS.join(' ') + ') is not available here (gaussian, binomial [n], poisson, nbinomial #, gamma, igaussian)');
    let k0 = 1, ntS = null; if (fam === 'nbinomial' && famS[1]) { if (/^ml$/i.test(famS[1])) throw new Error('family(nbinomial ml) is not available here — use nbreg, or give k: family(nbinomial 1)'); k0 = Number(famS[1]); if (!(k0 > 0)) throw new Error('family(nbinomial #): # must be positive'); }
    if (fam === 'binomial' && famS[1]) ntS = famS[1];
    const ls = linkS == null ? null : String(linkS).trim().toLowerCase(); let link, pw = null;
    if (ls == null) link = { gaussian: 'identity', binomial: 'logit', poisson: 'log', nbinomial: 'log', gamma: 'power', igaussian: 'power' }[fam], pw = fam === 'gamma' ? -1 : fam === 'igaussian' ? -2 : null;
    else if (/^i(d(e(n(t(i(t(y)?)?)?)?)?)?)?$/.test(ls)) link = 'identity'; else if (ls === 'log') link = 'log'; else if (/^(l|lo|logi|logit)$/.test(ls)) link = 'logit'; else if (/^p(r(o(b(i(t)?)?)?)?)?$/.test(ls)) link = 'probit';
    else if (/^(c|cl|clo|clog|clogl|cloglo|cloglog)$/.test(ls)) link = 'cloglog'; else if (/^(logl|loglo|loglog)$/.test(ls)) link = 'loglog'; else if (/^(rec|reci|recip|recipr|recipro|reciproc|reciproca|reciprocal)$/.test(ls)) { link = 'power'; pw = -1; }
    else if (/^pow(e(r)?)?\s+-?[\d.]+$/.test(ls)) { link = 'power'; pw = Number(ls.split(/\s+/)[1]); if (pw === 0) link = 'log'; else if (pw === 1) link = 'identity'; }
    else throw new Error('link(' + linkS + ') is not available here (identity, log, logit, probit, cloglog, loglog, power #, reciprocal)');
    if ((fam === 'binomial') !== /^(logit|probit|cloglog|loglog)$/.test(link) && /^(logit|probit|cloglog|loglog)$/.test(link)) throw new Error('link(' + link + ') goes with family(binomial)');
    const irls = this.ceOptGet(sp.OL, 'irls', 4) !== undefined, lvl = this.ceLevelOf(sp, 3), off = this.ceOffsetOf(sp), nocons = this.ceOptGet(sp.OL, 'noconstant', 5) !== undefined;
    let ntA = null; if (ntS != null) { const x = Number(ntS); if (Number.isFinite(x)) { if (!(x >= 1)) throw new Error('family(binomial #): # must be 1 or more'); ntA = new Float64Array(this._raw.n).fill(x); } else { const v = this.cxVarFind(ntS); if (!v) throw new Error('variable ' + ntS + ' not found'); ntA = this.ceNumA(v); } }
    const D = this.ceDesign(sp, { rm: true, cons: !nocons, extra: [...(off ? [off.a] : []), ...(ntA ? [ntA] : [])] }), offR = off ? Float64Array.from(D.rows, i => off.a[i]) : null, nt = ntA ? Float64Array.from(D.rows, i => ntA[i]) : null;
    if (fam === 'binomial' && D.y.some((v, i) => v < 0 || v > (nt ? nt[i] : 1))) throw new Error(D.dep + ' has values outside 0…' + (nt ? 'n' : '1') + ' (family binomial' + (nt ? ' n' : '') + ')');
    if ((fam === 'poisson' || fam === 'nbinomial') && D.y.some(v => v < 0)) throw new Error(D.dep + ' has negative values (family ' + fam + ')');
    if ((fam === 'gamma' || fam === 'igaussian') && D.y.some(v => !(v > 0))) throw new Error(D.dep + ' must be positive (family ' + fam + ')');
    const fit = this.ceGlmFit(D, fam, link, pw, nt, offR, k0); if (!fit.conv) throw new Error('convergence not achieved');
    const n = D.y.length, N = D.w && sp.wt === 'fw' ? D.w.reduce((t, v) => t + v, 0) : n, k = D.est.length, lf = this.ceLinkF(link, pw);
    const ef = { family: fam, k: k0 }; let Dv = 0, X2 = 0; const mus = D.X.map((x, i) => { const eta = x.reduce((t, v, j) => t + v * fit.b[j], offR ? offR[i] : 0), m = nt ? nt[i] : 1, mu = (fam === 'binomial' ? m : 1) * lf(eta)[0], wi = D.w ? D.w[i] : 1; Dv += wi * this.ceDevI(ef, D.y[i], mu, m); X2 += wi * (D.y[i] - mu) * (D.y[i] - mu) / this.ceVarF(ef, mu, m); return mu; });
    const disc = /^(binomial|poisson|nbinomial)$/.test(fam), scO = this.ceOptGet(sp.OL, 'scale', 2); let phi = disc ? 1 : X2 / (N - k);
    if (scO !== undefined) { const t = String(scO).trim().toLowerCase(); phi = t === 'x2' ? X2 / (N - k) : t === 'dev' ? Dv / (N - k) : Number(t); if (!(phi > 0)) throw new Error('scale(' + scO + '): x2, dev or a positive number'); }
    const oimAsked = /^oim$/i.test(String(this.ceOptGet(sp.OL, 'vce', 3) || '').trim()), eimI = irls && !oimAsked;
    const info = (eimI ? this.ceGlmF(D, fam, link, pw, nt, offR, true, k0)(fit.b, true).H : fit.H).map(r => Array.from(r, v => -v / phi));
    const scores = D.X.map((x, i) => { const eta = x.reduce((t, v, j) => t + v * fit.b[j], offR ? offR[i] : 0), F = lf(eta), m = nt ? nt[i] : 1, mu = (fam === 'binomial' ? m : 1) * F[0], d = (fam === 'binomial' ? m : 1) * F[1], wi = D.w ? D.w[i] : 1, r = wi * (fam === 'binomial' ? this.ceBinD(link, eta, D.y[i], m, F)[0] : (D.y[i] - mu) * d / this.ceVarF(ef, mu, m)) / phi; return Float64Array.from(x, v => v * r); });
    const vc = this.ceVce({ info, hq: (X, O) => this.ceGlmF({ ...D, X }, fam, link, pw, nt, offR, eimI, k0)(O.to(fit.b), true).H.map(r => Array.from(r, v => -v / phi)), scores, sp, D, kind: eimI ? 'eim' : 'oim', n: N, robFactor: N / (N - 1), clFactor: Gs => Gs / (Gs - 1), opgFactor: (N - 1) / N });
    const M = this.ceMakeE(D, fit.b, vc.V);
    let ll; if (fam === 'gaussian') ll = -0.5 * N * (Math.log(2 * Math.PI * Dv / N) + 1); else if (fam === 'gamma') { ll = 0; D.y.forEach((y, i) => { const mu = mus[i], wi = D.w ? D.w[i] : 1; ll += wi * ((1 / phi) * Math.log(y / (mu * phi)) - y / (mu * phi) - Math.log(y) - this.ceLgam(1 / phi)); }); } else if (fam === 'igaussian') { ll = 0; D.y.forEach((y, i) => { const mu = mus[i], wi = D.w ? D.w[i] : 1; ll += wi * (-0.5 * ((y - mu) * (y - mu) / (y * mu * mu * phi) + Math.log(phi * y * y * y) + Math.log(2 * Math.PI))); }); } else ll = fit.ll;
    const e = { cmd: 'glm', title: 'Generalized linear models', depvar: D.dep, ...M, N, df_r: 0, ll, ll0: NaN, rank: k, family: fam, link, power: pw, k: k0, nTrials: ntA, sample: D.sample, w: D.w ? D.wfull : null, wtype: sp.wt === 'fw' ? 'fweight' : sp.wt === 'pw' ? 'pweight' : sp.wt === 'aw' ? 'aweight' : sp.wt ? 'iweight' : '', vce: vc.vce, vcetype: vc.vcetype || (eimI ? 'EIM' : 'OIM'), G: vc.G, clv: vc.clv, offset: off ? off.a : null, offName: off ? off.name : '', offKind: off ? off.kind : '', level: lvl, notes: D.notes, dev: { D: Dv, X2 } };
    e.eform = this.ceOptGet(sp.OL, 'eform', 2) !== undefined ? (fam === 'binomial' && link === 'logit' ? 'Odds ratio' : link === 'log' && (fam === 'poisson' || fam === 'nbinomial') ? 'IRR' : 'exp(b)') : '';
    const R = (x, w2) => String(x).padStart(w2), dfR = N - k, g10 = v => String(Number(v.toPrecision(10))), g7 = v => this.stataG(v), Rt = (kk, v) => kk.padEnd(16) + '= ' + R(v, 10), Lf = (l, r) => l.padEnd(50) + r;
    const vfun = { binomial: nt ? 'u*(1-u/' + ntS + ')' : 'u*(1-u)', poisson: 'u', gaussian: '1', gamma: 'u^2', igaussian: 'u^3', nbinomial: 'u+(' + k0 + ')u^2' }[fam], vlab = { binomial: nt ? 'Binomial' : 'Bernoulli', poisson: 'Poisson', gaussian: 'Gaussian', gamma: 'Gamma', igaussian: 'Inverse Gaussian', nbinomial: 'Neg. Binomial' }[fam];
    const u = nt ? 'u/' + ntS : 'u', lfun = { identity: 'u', log: 'ln(u)', logit: nt ? 'ln(u/(' + ntS + '-u))' : 'ln(u/(1-u))', probit: 'invnorm(' + u + ')', cloglog: 'ln(-ln(1-' + u + '))', loglog: '-ln(-ln(' + u + '))', power: 'u^(' + pw + ')' }[link], llab = { identity: 'Identity', log: 'Log', logit: 'Logit', probit: 'Probit', cloglog: 'Complementary log–log', loglog: 'Log–log', power: pw === -1 ? 'Reciprocal' : 'Power' }[link];
    const aic = (-2 * ll + 2 * k) / N, bic = Dv - dfR * Math.log(N);
    e.head = [Lf('Generalized linear models', Rt('Number of obs', this.fmtN(N))), Lf('Optimization     : ' + (irls ? 'MQL Fisher scoring' : 'ML'), Rt('Residual df', this.fmtN(dfR))), Lf(irls ? '                   (IRLS EIM)' : '', Rt('Scale parameter', g7(phi))),
      Lf('Deviance         = ' + R(g10(Dv), 12), Rt('(1/df) Deviance', g7(Dv / dfR))), Lf('Pearson          = ' + R(g10(X2), 12), Rt('(1/df) Pearson', g7(X2 / dfR))), '', Lf('Variance function: V(u) = ' + vfun, '[' + vlab + ']'), Lf('Link function    : g(u) = ' + lfun, '[' + llab + ']'), '',
      ...(irls ? [] : [Lf('', Rt('AIC', g7(aic)))]), Lf((Number.isFinite(ll) && !irls ? 'Log likelihood   = ' + R(g10(ll), 12) : ''), Rt('BIC', g7(bic))), ''];
    if (irls && e.vcetype === 'Robust') e.vcetype = 'Semirobust';
    if (vc.vce === 'cluster' && vc.G) vc.clv.forEach((v, j) => e.head.push(('(Std. err. adjusted for ' + this.fmtN(vc.G[j]) + ' clusters in ' + v + ')').padStart(78)));
    const famR = { gaussian: 'gaussian', binomial: 'binomial', poisson: 'poisson', gamma: 'Gamma', igaussian: 'inverse.gaussian', nbinomial: 'MASS::negative.binomial(' + (1 / k0) }[fam], linkR = link === 'power' ? (pw === -1 ? 'inverse' : 'power(' + pw + ')') : link;
    return this.ceFinish(s, e, 'm <- glm(' + (nt ? 'cbind(' + D.dep + ', ' + ntS + ' - ' + D.dep + ')' : D.dep) + ' ~ ' + (nocons ? '0 + ' : '') + this.ceRhs(D) + (off ? ' + offset(' + (off.kind === 'exposure' ? 'log(' + off.v + ')' : off.v) + ')' : '') + ', family = ' + famR + (fam === 'nbinomial' ? ', ' : '(') + 'link = "' + linkR + '"), data = df)\nsummary(m)');
  }

  // ---------- the svy prefix ----------
  // build .153: svy, subpop() …: a model or a mean / total fitted on the subpopulation with the whole design's variance (Taylor
  // linearization, first stage), as Stata does: strata without members leave the sample, every PSU of the others counts.
  // The commands without options that the Regression page or the Tests engine already run stay there
  // svyset _n: a simple random sample, a design without weight, PSU or strata (it belongs to the file it was set for)
  ceSvySrs() { return !!this._svySrs && this._svySrs === (this.state.fileName || 'data'); }
  ceSvy(s) {
    const S = this.state; let i = 3, d = 0, q = false; for (; i < s.length; i++) { const c = s[i]; if (c === '"') q = !q; else if (!q && c === '(') d++; else if (!q && c === ')') d--; else if (!q && !d && c === ':') break; }
    if (i >= s.length) return this.ceFail('svy: type the design first (svyset psu [pweight = w], strata(s)), then for example  svy: regress y x   or  svy, subpop(female): regress y x');
    const pre = s.slice(3, i).trim(), cmd = s.slice(i + 1).trim(), w0 = (cmd.match(/^[A-Za-z_]\w*/) || [''])[0].toLowerCase(), pc = pre.indexOf(','), vt = (pc >= 0 ? pre.slice(0, pc) : pre).trim(), PO = this.ceOptList(pc >= 0 ? pre.slice(pc + 1) : '');
    const W = { regress: 'regress', reg: 'regress', regres: 'regress', regre: 'regress', logit: 'logit', logistic: 'logistic', probit: 'probit', poisson: 'poisson', ologit: 'ologit', oprobit: 'oprobit', mlogit: 'mlogit', mlogi: 'mlogit', mlog: 'mlogit', mean: 'mean', total: 'total', tobit: 'tobit', cloglog: 'cloglog', truncreg: 'truncreg', zip: 'zip', zinb: 'zinb', ivprobit: 'ivprobit', ivtobit: 'ivtobit' }[w0], own = /^(tobit|cloglog|truncreg|zinb|zip|ivprobit|ivtobit)$/.test(W || '');   // build .162: own: fitted here only
    if (vt && !/^lin(e(a(r(i(z(ed?)?)?)?)?)?)?$/i.test(vt)) return this.ceFail('svy ' + vt + ' is not available here — the standard errors are linearized ones (svy: or svy linearized:). Nothing was run.');
    if (!S.weightVar && !S.svyPsu && !S.svyStrata && !this.ceSvySrs()) return this.ceFail('data not set up for svy, use svyset — for example  svyset psu [pweight = w], strata(s)');   // build .154: a model ran without a design
    if (/^(xt(reg|logit|probit|poisson|gee|pcse|gls)|areg|qreg|mixed|newey|prais|anova)$/.test(w0)) return this.ceFail(w0 + ' is not supported by svy with vce(linearized)\n(see help svy estimation in Stata for the commands that are; here svy: takes regress, logit, logistic, probit, cloglog, poisson, ologit, oprobit, mlogit, tobit, truncreg, zip, zinb, ivprobit, ivtobit, mean, total and proportion)');   // build .155
    const over = /^(mean|total)$/.test(W || '') && /,.*\bover\s*\(/i.test(cmd), page = /^(regress|logit|logistic|poisson|ologit)$/.test(W || '');
    let eOnly = false;
    if (!this._svOwn && !PO.length && !over && !(/^(mean|total)$/.test(W || '') && !S.weightVar) && !(this._cqQuiet > 0 && page) && !/^(probit|oprobit|mlogit)$/.test(W || '') && !own && !(page && /(^|\s|#)(i?b(\d+|\([^)]*\)|n)|\d+|i\([\d\s]+\))\./i.test(cmd)) && !(page && W !== 'regress' && this.ceSvyNear(cmd))) eOnly = true;   // build .154: a chosen base level is fitted here; build .156: and a model Stata's logit would fit without a term
    // the Tests page's method prints these; the means and totals go to e() for test and lincom, and a proportion clears the older model there
    if (eOnly) { if (/^prop/.test(w0)) this._ceLast = { kind: 'svy', cmd: 'svy: proportion' }; if (!/^(mean|total)$/.test(W || '')) return false; }
    if (!W) return this.ceFail('svy, ' + (PO[0] || { k: 'subpop' }).k + '(): ' + (w0 || '…') + ' is not available here (regress, logit, logistic, probit, cloglog, poisson, ologit, oprobit, mlogit, tobit, truncreg, zip, zinb, ivprobit, ivtobit, mean and total are). Nothing was run.');
    const bad = PO.find(o => !/^(subpop|dofsubpop|level|l|or|irr|rrr|eform|coef|noheader|nohead)$/.test(o.k)); if (bad) return this.ceFail('svy, ' + bad.k + (bad.v === true ? '' : '()') + ' is not available here (subpop(), dofsubpop and level() are). Nothing was run.');
    try {
      const iv = /^iv/.test(W) ? this.lmIvSpec(cmd, W) : null, sp = iv ? iv.sp : this.ceSpecOf(cmd); if (sp.wv) throw new Error('weights not allowed with the svy prefix: the weight comes from svyset');
      { const badV = sp.OL.find(o => /^(vce|robust|r|cluster|cl)$/.test(o.k)); if (badV) throw new Error('option ' + badV.k + (badV.v === true ? '' : '()') + ' is not allowed with the svy prefix'); if (sp.OL.some(o => o.k === 'beta')) throw new Error('option beta not allowed with the svy prefix. The model was not run.'); }
      PO.filter(o => /^(level|l|or|irr|rrr|eform|coef|noheader|nohead)$/.test(o.k)).forEach(o => sp.OL.push(o));
      if (/^(regress|logit|logistic|probit|poisson|ologit|oprobit|tobit|cloglog|truncreg|zip|zinb)$/.test(W)) { if (sp.toks.length) this.ceNoText(sp.toks[0], W); this.ceFvCheck(sp.toks.slice(1), sp.ifs); }
      const n = this._raw.n, wA = S.weightVar ? this.ceNumA(S.weightVar) : null, psu = S.svyPsu ? this.ceFac(S.svyPsu).a : null, str = S.svyStrata ? this.ceFac(S.svyStrata).a : null, DS = this.ceIfMask(sp.ifs, null); let mem = null;
      for (let k = 0; k < n; k++) if ((sp.inm && !sp.inm.mk[k]) || (wA && !(wA[k] > 0)) || (psu && !this.ceOk(psu[k])) || (str && !this.ceOk(str[k]))) DS[k] = 0;
      const so = PO.find(o => o.k === 'subpop'); if (so) { const t = String(so.v === true ? '' : so.v).trim(), m = t.match(/^([A-Za-z_]\w*)?\s*(?:\bif\s+([\s\S]+))?$/i); if (!t || !m || (/^if$/i.test(m[1] || ''))) throw new Error('subpop() takes a 0/1 variable or an if:  subpop(female)   ·   subpop(if age >= 18)');
        mem = new Uint8Array(n).fill(1); if (m[1]) { const v = this.cxVarFind(m[1]); if (!v) throw new Error('variable ' + m[1] + ' not found'); const a = this.ceNumA(v); for (let k = 0; k < n; k++) { if (!Number.isFinite(a[k])) { DS[k] = 0; mem[k] = 0; } else mem[k] = a[k] !== 0 ? 1 : 0; } }
        if (m[2]) { const c = this.ceIfMask(m[2], null); for (let k = 0; k < n; k++) mem[k] &= c[k]; } if (!mem.some((x, k) => x && DS[k])) throw new Error('no observations in the subpopulation'); }
      sp.svy = { DS, mem, wA, psu, str, dofsub: PO.some(o => o.k === 'dofsubpop'), cmdline: s }; sp.wt = wA ? 'pw' : ''; sp.wv = wA ? S.weightVar : ''; sp.OL = sp.OL.filter(o => !/^(or|irr|eform|coef)$/.test(o.k) || !/^(regress|mean|total)$/.test(W));
      this._ceSp = sp; if (eOnly) { this.ceSvyMean(s, sp, W, true); return false; } if (/^(mean|total)$/.test(W)) return this.ceSvyMean(s, sp, W);
      const r = iv ? this.lmIv(cmd, W, iv) : W === 'tobit' ? this.tbFit(cmd, sp) : own && W !== 'cloglog' ? this.lmCmd(cmd, sp, W) : W === 'regress' ? this.ceFitLS(s, sp) : W === 'mlogit' ? this.czMlogit(cmd, sp) : /^o(logit|probit)$/.test(W) ? this.ceFitOrd(s, sp, W.slice(1)) : this.ceFitML(s, sp, W); return r;
    } catch (er) { if (eOnly) return false; return this.ceFail(String(er && er.message || er)); }
  }
  // whether _rmcoll leaves a term out of this logit, poisson or ologit, or may do so (a year and its square)
  ceSvyNear(cmd) { try { const D = this.ceDesign(this.ceSpecOf(cmd), { rm: true, cons: true, ycodes: true }); return D.near.length > 0; } catch (er) { return false; } }
  // the design left once the rows used by the estimator are known (rows: the members with complete data): the sample, its
  // strata and PSUs; and the variance of a sum of scores over that design
  ceSvyDesign(o, rows) {
    const n = this._raw.n, used = new Uint8Array(n); rows.forEach(i => { used[i] = 1; }); const st = i => o.str ? o.str[i] : 0, ps = i => o.psu ? st(i) + '\u0001' + o.psu[i] : i, live = new Set(rows.map(st)), all = new Set(), sample = new Uint8Array(n), strata = new Map(), sub = new Set(), w = i => o.wA ? o.wA[i] : 1; let N = 0, pop = 0, Ns = 0, pops = 0;
    for (let i = 0; i < n; i++) { if (!o.DS[i] || (!used[i] && (!o.mem || o.mem[i]))) continue; all.add(st(i)); if (!live.has(st(i))) continue; sample[i] = 1; N++; pop += w(i); if (!strata.has(st(i))) strata.set(st(i), new Set()); strata.get(st(i)).add(ps(i)); if (used[i]) { Ns++; pops += w(i); sub.add(ps(i)); } }
    let nP = 0, single = false; for (const x of strata.values()) { nP += x.size; if (x.size < 2) single = true; }
    return { sample, N, pop, Ns, pops, L: strata.size, nP, nPs: sub.size, omit: all.size - strata.size, strata, st, ps, single, df: o.dofsub ? sub.size - strata.size : nP - strata.size };
  }
  ceSvyMeat(D0, rows, scores) {
    const k = scores[0].length, M = Array.from({ length: k }, () => new Float64Array(k)), sums = new Map(); if (D0.single) return M.map(r => r.fill(NaN));
    rows.forEach((i, r) => { const key = D0.ps(i); let u = sums.get(key); if (!u) sums.set(key, u = new Float64Array(k)); for (let a = 0; a < k; a++) u[a] += scores[r][a]; });
    for (const P of D0.strata.values()) { const nh = P.size, mu = new Float64Array(k), U = []; for (const key of P) { const u = sums.get(key); if (u) { U.push(u); for (let a = 0; a < k; a++) mu[a] += u[a] / nh; } }
      for (const u of U) for (let a = 0; a < k; a++) for (let b2 = 0; b2 < k; b2++) M[a][b2] += nh / (nh - 1) * u[a] * u[b2]; for (let a = 0; a < k; a++) for (let b2 = 0; b2 < k; b2++) M[a][b2] -= nh / (nh - 1) * nh * mu[a] * mu[b2]; }
    return M;
  }
  // build .163: the same sum under simple random sampling with replacement ([SVY] estat, Methods and formulas), for estat effects: the
  // scores hold the weights; the rows of the design outside the model count with a score of 0
  ceSrsMeat(D0, rows, scores, wA) {
    const k = scores[0].length, M = Array.from({ length: k }, () => new Float64Array(k)), t = new Float64Array(k), c = D0.pop / (D0.N - 1); rows.forEach((i, r) => { const u = scores[r], w = wA ? wA[i] : 1; for (let a = 0; a < k; a++) { t[a] += u[a]; for (let b = 0; b < k; b++) M[a][b] += u[a] * u[b] / w; } });
    return M.map((r, a) => r.map((v, b) => c * (v - t[a] * t[b] / D0.pop)));
  }
  // Stata's survey header: strata, PSUs and the subpopulation on the left, the sizes, design df and model test on the right
  ceSvyHead(D0, title, sub, extra, TW) {
    const R = (x, n) => String(x).padStart(n), pop = v => this.cePop(v);
    const left = [['Number of strata', this.fmtN(D0.L)], ['Number of PSUs', this.fmtN(D0.nP)], ...(sub ? [['Subpop. no. PSUs', this.fmtN(D0.nPs)]] : [])], right = [['Number of obs', this.fmtN(D0.N)], ['Population size', pop(D0.pop)], ...(sub ? [['Subpop. no. obs', this.fmtN(D0.Ns)], ['Subpop. size', pop(D0.pops)]] : []), ['Design df', this.fmtN(D0.df)], ...extra], lw = Math.max(...left.map(x => x[1].length)), rw = Math.max(...right.map(x => x[1].length));
    return ['Survey: ' + title, '', ...right.map((x, i) => (left[i] ? left[i][0].padEnd(17) + '= ' + R(left[i][1], lw) : '').padEnd(TW - 18 - rw) + x[0].padEnd(16) + '= ' + R(x[1], rw)), ''];
  }
  // the design effects of the coefficients in the table: the variance over that of a simple random sample
  ceDeff(e, srs) { const j = e.cols.map((_, a) => a).filter(a => !e.cols[a].omit); return srs && j.length === srs.length ? j.map((a, k) => e.V[a][a] / srs[k][k]) : null; }
  ceSvyFinish(e, sp) {
    const o = sp.svy, D0 = o.D0, f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.'; Object.assign(e, { svy: true, vce: 'linearized', vcetype: 'Linearized', df_r: D0.df, N: D0.N, N_sub: D0.Ns, N_strata: D0.L, N_psu: D0.nP, svyD: { L: D0.L, nP: D0.nP, N: D0.N, pop: D0.pop, df: D0.df }, G: null, clv: null, ll: NaN, ll0: NaN, chi2: undefined, sample: D0.sample, w: o.wA, wtype: o.wA ? 'pweight' : '', foot: [], after: null });
    e.deff = this.ceDeff(e, o.srs);   // build .163
    const wa = this.ceWaldAll(e), q = wa.q, d2 = D0.df - q + 1, F = q ? d2 / (D0.df * q) * wa.W : NaN, r2 = e.cmd === 'regress' ? e.mss / (e.mss + e.rss) : NaN; e.F = F;
    e.head = ['(running ' + e.cmd + ' on estimation sample)', '', ...this.ceSvyHead(D0, e.title, !!o.mem, [...(q ? [['F(' + q + ', ' + d2 + ')', D0.single ? '.' : F.toFixed(2)], ['Prob > F', D0.single ? '.' : f4(this._E.pF(F, q, d2))]] : []), ...(Number.isFinite(r2) ? [['R-squared', f4(r2)]] : [])], 78)];
    if (e.tb || e.lm && e.lm.cens) e.head = this.lmSvyCens(e, D0, !!o.mem, F, q, d2);   // build .162
    e.foot = [...(e.lm && e.lm.names || []), ...this.ceSvyNotes(D0)];
  }
  // a population size as Stata's %10.0gc: 78,106.773
  // build .156: the row of an interaction in a label column W wide, as the Stata 19 run prints it. The levels stand on one line when they
  // fit (Male#2; numbers as 2  6 and 2 12, each factor in a column of its own: pad, from cePadW), else each on a line of its own,
  // "Republican.. #|" and then "College de..  |". lv: the levels' labels. pre: the lines before the row, bar included; lab: the row's label
  ceIxLab(lv, W, pad) {
    lv = lv.map(String); const num = lv.every(x => /^-?\d+$/.test(x)), t = num ? lv.map((x, k) => x.padStart(pad && pad[k] || 0)).join(' ') : lv.join('#'), cut = x => (x.length < W ? x : x.slice(0, W - 3) + '..').padStart(W - 1);
    return t.length < W ? { pre: [], lab: t.padStart(W - 1) + '  ' } : { pre: lv.slice(0, -1).map(x => cut(x) + ' #|'), lab: cut(lv[lv.length - 1]) + '  ' };
  }
  cePadW(L) { const w = []; for (const lv of L) if (lv.every(x => /^-?\d+$/.test(String(x)))) lv.forEach((x, k) => { w[k] = Math.max(w[k] || 0, String(x).length); }); return w; }
  // whether the levels of an interaction ask for a column of 13: like a level of a single factor, one text of 12 letters or more that is not split
  ceIxLong(lv) { const n = lv.map(String).join('#').length; return n === 12 || (n > 12 && lv.some(x => String(x).length > 11)); }
  cePop(v) { if (!Number.isFinite(v)) return '.'; if (Math.abs(v - Math.round(v)) < 1e-6 * Math.max(1, Math.abs(v))) return this.fmtN(Math.round(v)); for (let k = 9; k > 1; k--) { const t = String(Number(v.toPrecision(k))).replace(/^\d+/, m => this.fmtN(+m)); if (t.length <= 10) return t.replace(/^0\./, '.'); } return this.fmtN(Math.round(v)); }
  ceSvyNotes(D0) { return [...(D0.omit ? ['Note: ' + D0.omit + (D0.omit === 1 ? ' stratum' : ' strata') + ' omitted because ' + (D0.omit === 1 ? 'it contains' : 'they contain') + ' no subpopulation members.'] : []), ...(D0.single ? ['Note: Missing standard errors because of stratum with single sampling unit.'] : [])]; }
  // svy: mean / total varlist [, over(g [h])]: ratios (or sums) with their linearized covariances
  ceSvyMean(s, sp, W, eOnly) {
    const bad = sp.OL.find(o => !/^(over|level|l|noheader|nohead)$/.test(o.k)); if (bad) throw new Error('svy: ' + W + ', ' + bad.k + ' is not available here (over() and level() are). Nothing was run.');
    const L0 = this.cxVarlist(sp.toks.slice(0).join(' ')); if (L0.bad.length) throw new Error('variable ' + L0.bad[0] + ' not found'); const vars = L0.vars; if (!vars.length) throw new Error('svy: ' + W + ' needs a variable');
    const ov = this.ceOptGet(sp.OL, 'over', 4), ovs = ov ? String(ov).trim().split(/\s+/).map(v => { const r = this.cxVarFind(v.replace(/^i\./i, '')); if (!r) throw new Error('variable ' + v + ' not found'); return r; }) : [], o = sp.svy, n = this._raw.n; if (o.dofsub && ovs.length) throw new Error('dofsubpop with over() is not available here (each group has its own degrees of freedom). Nothing was run.'); const Y = vars.map(v => this.ceNumA(v)), G = ovs.map(v => this.ceFac(v).a), lvl = this.ceLevelOf(sp); if (ovs.length) this.ceFvCheck(ovs, sp.ifs, true);
    // a row outside the subpopulation needs no values; one inside it with a value missing leaves the design
    const rows = []; for (let i = 0; i < n; i++) { if (!o.DS[i]) continue; if (G.some(a => !this.ceOk(a[i]))) { o.DS[i] = 0; continue; } if (o.mem && !o.mem[i]) continue; if (Y.every(a => Number.isFinite(a[i]))) rows.push(i); else o.DS[i] = 0; } if (!rows.length) throw new Error('no observations');
    const D0 = o.D0 = this.ceSvyDesign(o, rows), w = i => o.wA ? o.wA[i] : 1, cells = !ovs.length ? [null] : (() => { const m = new Map(); rows.forEach(i => { const c = G.map(a => a[i]); m.set(c.join('\u0001'), c); }); return [...m.values()].sort((a, b2) => { for (let k = 0; k < a.length; k++) if (a[k] !== b2[k]) return a[k] < b2[k] ? -1 : 1; return 0; }); })();
    const cols = [], est = [], sc = rows.map(() => []); vars.forEach((v, j) => cells.forEach((c, ci) => { let sw = 0, sy = 0; const inC = i => !c || G.every((a, k) => a[i] === c[k]); for (const i of rows) if (inC(i)) { sw += w(i); sy += w(i) * Y[j][i]; } const b = W === 'mean' ? sy / sw : sy; est.push(b); rows.forEach((i, r) => sc[r].push(inC(i) ? (W === 'mean' ? w(i) * (Y[j][i] - b) / sw : w(i) * Y[j][i]) : 0));
      cols.push({ name: c ? 'c.' + v + '@' + ovs.map((g, k) => c[k] + (ci === 0 ? 'bn' : '') + '.' + g).join('#') : v, parts: [{ v, f: false }, ...ovs.map((g, k) => ({ v: g, f: true, code: c[k] }))], omit: '', v, c }); }));
    const V = this.ceSvyMeat(D0, rows, sc), R = (x, m) => String(x).padStart(m), Gf = v => this.stataG(v), cr = this._E.critInv(1 - lvl / 100, D0.df), items = []; vars.forEach(v => { const g = cols.map((c, j) => [c, j]).filter(z => z[0].v === v); if (!ovs.length) items.push([v, g[0][1], true]); else { items.push(['c.' + v + '@' + ovs.join('#'), -1, true]); g.forEach(([c, j]) => { const ps = ovs.map((h, k) => String(this.ceLevLab(h, c.c[k]))); items.push([ps.every(x => /^-?\d+$/.test(x)) ? ps.join(' ') : ps.join('#'), j, false]); }); } });
    const LW = Math.max(12, ...items.map(it => it[0].length + (it[2] ? 0 : 1))), TW = LW + 50, body = items.map(([l, j, h]) => (h ? R(l, LW) + ' |' : R(l, LW - 1) + '  |') + (j < 0 ? '' : R(Gf(est[j]), 11) + R(Gf(Math.sqrt(V[j][j])), 11) + R(Gf(est[j] - cr * Math.sqrt(V[j][j])), 14) + R(Gf(est[j] + cr * Math.sqrt(V[j][j])), 12)));
    const out = ['(running ' + W + ' on estimation sample)', '', ...this.ceSvyHead(D0, { mean: 'Mean', total: 'Total' }[W] + ' estimation', !!o.mem, [], TW), '-'.repeat(TW), ' '.repeat(LW + 1) + '|             Linearized', ' '.repeat(LW + 1) + '|' + R({ mean: 'Mean', total: 'Total' }[W], 11) + '   std. err.     [' + lvl + '% conf. interval]', '-'.repeat(LW + 1) + '+' + '-'.repeat(48), ...body, '-'.repeat(TW), ...this.ceSvyNotes(D0)];
    const e = { cmd: W, title: { mean: 'Mean', total: 'Total' }[W] + ' estimation', depvar: { mean: 'Mean', total: 'Total' }[W], cols: cols.map(({ name, parts, omit }) => ({ name, parts, omit })), b: Float64Array.from(est), V, N: D0.N, df_r: D0.df, svy: true, ll: NaN, ll0: NaN, rank: est.length, family: '', link: 'identity', sample: D0.sample, w: o.wA, wtype: 'pweight', vce: 'linearized', vcetype: 'Linearized', level: lvl, notes: [], head: [], est: true };
    e.deff = this.ceDeff(e, this.ceSrsMeat(D0, rows, sc, o.wA)); e.svRows = { items, LW, est, V, hd: { mean: 'Mean', total: 'Total' }[W] };   // build .163: for estat effects
    this._ceE = e; this._ceLast = { kind: 'ce', cmd: W }; if (eOnly) return; const S = this.state;
    // build .158: the subpopulation's condition, the rows with every value, the design's counts and limits on its degrees of freedom
    let mb = ''; const so = o.mem ? String(o.cmdline).match(/subpop\(\s*([A-Za-z_]\w*)?\s*(?:\bif\s+)?([^:]*?)\)\s*(?:,[^:]*)?:/i) : null; if (so) mb = [so[1] && !/^if$/i.test(so[1]) ? this.cdRq(so[1]) + ' != 0' : '', so[2] ? this.rIf(so[2]) : ''].filter(Boolean).join(' & '); const q = v => this.cdRq(v), rs = this.ceRowsR(sp) || '', cc = [...vars, ...ovs].some(v => { const a = this.ceFac(v).a; for (let i = 0; i < n; i++) if (!this.ceOk(a[i])) return true; return false; }) ? [...vars, ...ovs].map(v => '!is.na(' + q(v) + ')').join(' & ') : '', dat = !mb && cc ? [rs, cc].filter(Boolean).join(' & ') : rs, zc = mb ? [mb, cc].filter(Boolean).join(' & ') : '';
    return this.ceDone(s, out.join('\n'), 'library(survey)\ndes <- svydesign(ids = ~' + (S.svyPsu ? q(S.svyPsu) : '1') + (S.svyStrata ? ', strata = ~' + q(S.svyStrata) : '') + ', weights = ~' + (S.weightVar ? q(S.weightVar) : '1') + ', data = ' + (dat ? 'subset(df, ' + dat + ')' : 'df') + ', nest = TRUE)' + (zc ? '\nz <- subset(des, ' + zc + ')' : '') + '\nc(strata = length(unique(des$strata[[1]])), PSUs = nrow(unique(des$cluster[1])), N = nrow(des), population = sum(weights(des))' + (zc ? ', subpop_N = nrow(z), subpop_size = sum(weights(z))' : '') + ', design_df = degf(des))\na <- ' + (ovs.length ? 'svyby(~' + vars.map(q).join(' + ') + ', ~' + ovs.map(q).join(' + ') + ', ' + (zc ? 'z' : 'des') + ', svy' + W + ')' : 'svy' + W + '(~' + vars.map(q).join(' + ') + ', ' + (zc ? 'z' : 'des') + ')') + '; a; confint(a' + (lvl === 95 ? '' : ', level = ' + this.crNum(lvl / 100)) + ', df = degf(des))', 'svy: ' + W);
  }

  // build .133: what Stata says when it cannot fit a logit, poisson or ologit (r(2000) and friends); '' when it can
  cePageCheck(s, W) {
    let sp, D; try { sp = this.ceSpecOf(s); D = this.ceDesign(sp, { rm: true, cons: true }); } catch (er) { return /^no observations$/.test(String(er && er.message)) ? 'no observations' : ''; }
    if (D.cols.some(c => c.near)) return 'console';   // build .156: Stata leaves out a term that the page's model would keep
    const y = Array.from(D.y);
    if (W === 'ologit') return new Set(y).size < 2 ? 'outcome does not vary' : '';
    if (W === 'poisson') return y.some(v => v < 0) ? D.dep + ' must be greater than or equal to zero' : '';
    const NV = 'outcome does not vary; remember:\n                                  0 = negative outcome,\n        all other nonmissing values = positive outcome';
    for (let i = 0; i < D.y.length; i++) D.y[i] = D.y[i] !== 0 ? 1 : 0;
    if (D.y.every(v => v === D.y[0])) return NV;
    // one continuous predictor that splits the outcome: "outcome = x > 3 predicts data perfectly"
    for (let a = 0; a < D.est.length; a++) { const c = D.cols[D.est[a]]; if (!c.parts.length) continue;
      let lo0 = Infinity, hi0 = -Infinity, lo1 = Infinity, hi1 = -Infinity, bin = true;
      for (let r = 0; r < D.X.length; r++) { const x = D.X[r][a]; if (x !== 0 && x !== 1) bin = false; if (D.y[r]) { lo1 = Math.min(lo1, x); hi1 = Math.max(hi1, x); } else { lo0 = Math.min(lo0, x); hi0 = Math.max(hi0, x); } }
      if (bin) continue;
      if (hi0 < lo1) return 'outcome = ' + c.name + ' > ' + this.stataG(hi0) + ' predicts data perfectly';
      if (hi1 < lo0) return 'outcome = ' + c.name + ' <= ' + this.stataG(hi1) + ' predicts data perfectly'; }
    this.cePerfect(D);
    if (!D.y.length || D.y.every(v => v === D.y[0])) return [...D.notes, NV].join('\n');
    if (D.rules && D.rules.length) return 'console';   // Stata drops the rows and fits the rest: the console's own fit prints that
    let fit = null; try { fit = this.ceGlmFit(D, 'binomial', 'logit', null, null, null, 0); } catch (er) { fit = null; }
    if (fit && !fit.conv) return 'convergence not achieved';
    return '';
  }

  // build .154: estat vif reads e(), as in Stata: after a regress the console fitted itself (ib3., noconstant …) it answered for the
  // regress before it, and after any other model for an old regress too. false = the Regression page's model (component.js prints it).
  // build .159: that one lists no interactions, so with factors or interactions the page's model is read as e() too
  ceVif(s) {
    const L = this._ceLast; if (L === undefined) return false; let e = L && L.kind === 'ce' ? this._ceE : null; if (L && L.kind === 'reg') { e = this.ceFromReg(); if (!e || e.cmd === 'regress' && e.cols.every(c => c.parts.length < 2 && c.parts.every(p => !p.f))) return false; }
    if (!L) return this.ceFail('last estimates not found — fit a model first (for example  regress price mpg weight)');
    if (!e || e.cmd !== 'regress') return this.ceFail('estat vif not valid\n(the variance inflation factors go after regress; the last model is ' + (L.cmd || 'another') + ')');
    const o = s.replace(/^estat\s+vif\b/i, '').replace(/^\s*,\s*/, '').trim(), unc = /^unc(e|en|ent|ente|enter|entere|entered)?$/i.test(o); if (o && !unc) return this.ceFail('estat vif takes only the uncentered option');
    const c0 = e.cols.findIndex(c => !c.parts.length && !c.omit), use = e.cols.map((c, j) => j).filter(j => !e.cols[j].omit && (unc || j !== c0)); if (c0 < 0 && !unc) return this.ceFail('estat vif is not appropriate after regress, noconstant; use option uncentered to get uncentered VIFs. Nothing was run.');
    const k = use.length, m = new Float64Array(k), A = Array.from({ length: k }, () => new Float64Array(k)), X = []; let sw = 0; for (let i = 0; i < e.sample.length; i++) if (e.sample[i]) { const x = this.ceRow(e, i), w = e.w ? e.w[i] : 1; if (!(w > 0)) continue; const r = Float64Array.from(use, j => x[j]); X.push([r, w]); sw += w; if (!unc) r.forEach((v, a) => { m[a] += w * v; }); }
    if (!k || !X.length) return this.ceFail('no predictors: there is nothing to compare'); for (const [r, w] of X) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) A[a][b] += w * (r[a] - m[a] / sw) * (r[b] - m[b] / sw);
    const I = this.ceInvsym(A.map(r => Array.from(r)), 1e-14).inv, T0 = use.map((j, a) => ({ j, t: e.cols[j].name, v: Math.max(1, A[a][a] * I[a][a]) })), fv = e.cols.some(c => c.parts && (c.parts.length > 1 || c.parts.some(p => p.f))), T = fv ? T0 : T0.slice().sort((p, q) => q.v - p.v), R = (x, n) => String(x).padStart(n), ln = '-------------+----------------------';
    // build .161: with i. or # in the model the rows stand in its order, the levels under the name of their factor, as in the table of the coefficients
    if (fv) { const f = { ...e, eform: '', vcetype: '', b: Float64Array.from(e.cols, (_, j) => j + 1), V: e.cols.map((_, j) => Float64Array.from(e.cols, (_, i) => (i === j ? 1 : 0))) }, C = (() => { this.ceLevLab = (v, c) => String(c); try { return this.ceCoefTable(f, { level: 95 }); } finally { delete this.ceLevLab; } })(), i0 = C.findIndex(l => /^-+\+-+$/.test(l)), w = C[i0].indexOf('+'), at = new Map(T.map(q => [q.j, q])), rows = C.slice(i0 + 1, -1).flatMap(l => { const h = l.slice(0, w + 1), m = l.slice(w + 1).trim().split(/\s+/); if (!m[0]) return h.trim() === '|' ? [] : [h]; if (/\((omitted|empty)\)/.test(l)) return []; const q = at.get(Number(m[0]) - 1); return q ? [h + R(q.v.toFixed(2), 10) + R((1 / q.v).toFixed(6), 12)] : []; }), l2 = '-'.repeat(w) + '+----------------------'; return this.ceDone(s, [R('Variable', w - 1) + ' |       VIF       1/VIF', l2, ...rows, l2, R('Mean VIF', w - 1) + ' |' + R((T.reduce((t, q) => t + q.v, 0) / k).toFixed(2), 10)].join('\n'), this.crVif(e, unc).replace('v <- sort(v, decreasing = TRUE); ', ''), 'estat vif'); }
    return this.ceDone(s, ['    Variable |       VIF       1/VIF', ln, ...T.map(q => R(this.abbr(q.t, 12), 12) + ' |' + R(q.v.toFixed(2), 10) + R((1 / q.v).toFixed(6), 12)), ln, '    Mean VIF |' + R((T.reduce((t, q) => t + q.v, 0) / k).toFixed(2), 10)].join('\n'), this.crVif(e, unc), 'estat vif');
  }

  // ---------- dispatch ----------
  // runs before the console's other routes: the post-estimation commands, then the models fitted here (ceModel)
  ceRun(s) {
    const w0 = (String(s).match(/^[A-Za-z_]\w*/) || [''])[0].toLowerCase();
    try {
      if (this.meRun) { const r = this.meRun(s, w0); if (r !== false) return r; }   // build .162: mixed, melogit, mepoisson (src/console-me.js)
      if (this.ntPost) { const r = this.ntPost(s, w0); if (r !== false) return r; }   // build .162: nlcom, lsens, estat esize, estat summarize (src/console-nt.js)
      if (this.lmRun) { const r = this.lmRun(s, w0); if (r !== false) return r; }   // build .162: zip, zinb, truncreg, cloglog, ivprobit, ivtobit and predict after them (src/console-lm.js)
      if (this.ckPost) { const r = this.ckPost(s, w0); if (r !== false) return r; }   // build .154: predict and estimates store after a lasso (src/console-tests.js)
      if (this.ctRun) { const r = this.ctRun(s, w0); if (r !== false) return r; }   // build .134: time series (src/console-ts.js)
      if (this.dgRun) { const r = this.dgRun(s, w0); if (r !== false) return r; }   // build .130: regression diagnostics (src/diagnostics.js)
      if (this.xtRun) { const r = this.xtRun(s, w0); if (r !== false) return r; }   // build .155: xtreg, hausman, xttest0 (src/console-xt.js)
      if (this.xdRun) { const r = this.xdRun(s, w0); if (r !== false) return r; }   // build .155: xtsum, xttab, xtdescribe, xtpcse (src/console-xtd.js)
      if (this.xlRun) { const r = this.xlRun(s, w0); if (r !== false) return r; }   // build .155: xtlogit, xtprobit, xtpoisson, clogit (src/console-xtl.js)
      if (this.ivRun) { const r = this.ivRun(s, w0); if (r !== false) return r; }   // build .160: ivregress, tobit, lroc, estat classification … (src/console-iv.js)
      if (this.czRun) { const r = this.czRun(s, w0); if (r !== false) return r; }   // build .152: lincom, tnbreg, roctab … (src/console-models.js)
      if (w0 === 'svy') { const r = this.ceSvy(s); if (r !== false) return r; }   // build .153: subpop(), probit and oprobit, mean with over()
      if (w0 === 'predict' && this._ceLast && this._ceLast.kind === 'mv') return this.cqMvPredict(s);   // build .154: the scores after pca and factor
      if (w0 === 'predict') return this.cePredict(s);
      if (w0 === 'test') return this.ceTest(s, false);
      if (w0 === 'testparm') return this.ceTest(s, true);
      if (w0 === 'estat' && this.semEstat) { const r = this.semEstat(s); if (r !== false) return r; }   // build .154: estat gof after sem (src/sem-run.js)
      if (w0 === 'estat' && /^estat\s+(ic|gof)\b/i.test(s)) return this.ceEstat(s);
      if (w0 === 'estat' && /^estat\s+vif\b/i.test(s)) { const r = this.ceVif(s); if (r !== false) return r; }
      if (w0 === 'estat' && /^estat\s+boot(s(t(r(ap?)?)?)?)?\b/i.test(s) && this.cqEstatBoot) return this.cqEstatBoot(s);   // build .142
      if (w0 === 'margins' && this.ceMarginsWanted(s)) return this.ceMargins(s);
      if (w0 === 'marginsplot') { const r = this.ceMarginsplot(s); if (r !== false) return r; }   // build .153
      if (w0 === 'boottest' && this.rbBoottest) return this.rbBoottest(s);   // build .126: the wild cluster bootstrap (src/robustness.js)
      if (w0 === 'wildbootstrap' && this.rbWildboot) return this.rbWildboot(s);
      if (this.ceModel) { const r = this.ceModel(s, w0); if (r !== false) return r; }
    } catch (er) { return this.ceFail(String(er && er.message || er)); }
    return false;
  }
  // GM26 console post end
