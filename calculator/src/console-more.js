  // GM26 console more begin
  // Build .106: more of everyday Stata in the console. Macros (local, global, scalar) and display with text and
  // formats; loops (foreach, forvalues) typed line by line or in the do-file box; the prefixes quietly, capture,
  // noisily and by / bysort; housekeeping commands that change nothing here (set more off, log using …); and
  // inspection and statistics commands printed as Stata prints them: lookfor, ds, levelsof, isid, label list,
  // table, proportion, ci, spearman, sdtest, swilk, egen, encode, decode, xtile, return list, preserve / restore,
  // kdensity and graph pie. Statistics follow Stata's definitions (checked against R in tests/console-more.test.mjs).
  cqStore(k) { const key = '_cq' + k; if (!this[key]) this[key] = {}; return this[key]; }
  cqBraces(s) { let d = 0, q = false; for (const ch of String(s)) { if (ch === '"') q = !q; else if (!q && ch === '{') d++; else if (!q && ch === '}') d--; } return d; }
  // `name' (local), $name and ${name} (global; only names that are defined, so R's df$x is left alone). build .153: also
  // `=exp', `:function …', `++i' `--i' `i++' `i--', `r(x)' `e(x)' `c(x)', and names built from names (`x`i''), read from
  // the inside out as Stata does
  cqExpand(s) {
    const L = this.cqStore('L'), G = this.cqStore('G'), keep = []; let out = String(s), k = 0, m;
    const one = b => {
      let q; if (b[0] === '=') { const r = this.cqEval(b.slice(1)); if (r.err) throw new Error(r.err); return this.cqMac(r); } if (b[0] === ':') return this.exMacFn(b.slice(1).trim());
      if ((q = b.match(/^(\+\+|--)\s*(\w+)$/))) return (L[q[2]] = String((Number(L[q[2]]) || 0) + (q[1] === '++' ? 1 : -1))); if ((q = b.match(/^(\w+)(\+\+|--)$/))) { const v = String(L[q[1]] != null ? L[q[1]] : 0); L[q[1]] = String((Number(v) || 0) + (q[2] === '++' ? 1 : -1)); return v; }
      if ((q = b.match(/^([rec])\(\s*(\w+)\s*\)$/))) { const v = q[1] === 'r' ? (this._cpR || {})[q[2]] : q[1] === 'e' ? this.exE(q[2]) : this.exC(q[2]); return v === undefined ? '' : typeof v === 'number' ? this.cqMac({ v }) : String(v); }
      return /^[\p{L}\p{M}\p{N}_]+$/u.test(b) ? (L[b] != null ? String(L[b]) : '') : null;
    };
    while (k++ < 2000 && (m = out.match(/`([^`'"][^`']*)'/))) { const v = one(m[1]); if (v === null) { keep.push(m[0]); out = out.slice(0, m.index) + '\uE000' + (keep.length - 1) + '\uE001' + out.slice(m.index + m[0].length); } else out = out.slice(0, m.index) + v + out.slice(m.index + m[0].length); }
    if (keep.length) out = out.replace(/\uE000(\d+)\uE001/g, (x, i) => keep[+i]).replace(/`'/g, ''); else out = out.replace(/`'/g, '');
    return out.replace(/\$\{(\w+)\}|\$([A-Za-z_]\w*)/g, (mm, a, b) => { const n = a || b; return G[n] != null ? String(G[n]) : /^S_(DATE|TIME|FN)$/.test(n) ? String((n === 'S_DATE' ? this.exC('current_date') : n === 'S_TIME' ? this.exC('current_time') : this.exC('filename')) || '') : mm; });   // build .154: the date and time a do-file prints in its header
  }
  // a value as a macro holds it: up to 16 digits (local r = 1/3 is .3333333333333333)
  cqMac(r) { return r.str !== undefined ? r.str : r.mx ? '.' + String.fromCharCode(96 + r.mx) : !Number.isFinite(r.v) ? '.' : Number.isInteger(r.v) && Math.abs(r.v) < 1e16 ? String(r.v) : this.cqG0(r.v, 18); }
  // build .153: the macro functions (local n : word count …; `:variable label x'), the ones do-files use most
  exWords(t) { return (String(t).match(/`"[\s\S]*?"'|"[^"]*"|\S+/g) || []).map(w => w.replace(/^`"([\s\S]*)"'$/, '$1').replace(/^"([\s\S]*)"$/, '$1')); }
  exMacFn(t) {
    const raw = this._raw, L = this.cqStore('L'), G = this.cqStore('G'), W = x => this.exWords(x), J = a => a.map(w => /\s/.test(w) ? '"' + w + '"' : w).join(' '); let m;
    const V = n => { const v = raw ? this.cxVarFind(n) : null; if (!v) throw new Error(this.cxMissing(n)); return v; };
    if ((m = t.match(/^word\s+count\s*([\s\S]*)$/i))) return String(W(m[1]).length);
    if ((m = t.match(/^word\s+(-?\d+)\s+of\s*([\s\S]*)$/i))) return W(m[2])[+m[1] - 1] || '';
    if ((m = t.match(/^(?:(strlen|length|ustrlen|ulength)|(strupper|upper)|(strlower|lower)|(strproper|proper))\s+(local|global)\s+(\w+)\s*$/i))) { const v = String((/^g/i.test(m[5]) ? G : L)[m[6]] || ''); return m[1] ? String(/^u/i.test(m[1]) ? Array.from(v).length : this.exBytes(v)) : m[2] ? v.toUpperCase() : m[3] ? v.toLowerCase() : v.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (q, a, b) => a + b.toUpperCase()); }
    if ((m = t.match(/^length\s+(local|global)\s+(\w+)/i))) return String((/^g/i.test(m[1]) ? G : L)[m[2]] || '').length + '';
    if ((m = t.match(/^var(?:i|ia|iab|iabl|iable)?\s+lab(?:e|el)?\s+(\S+)\s*$/i))) return raw.labels[raw.names.indexOf(V(m[1]))] || '';
    if ((m = t.match(/^val(?:u|ue)?\s+lab(?:e|el)?\s+(\S+)\s*$/i))) { const v = V(m[1]); return (raw.vlabNames && raw.vlabNames[v]) || (raw.vlabs && raw.vlabs[v] && raw.vlabs[v].size ? v : ''); }
    if ((m = t.match(/^type\s+(\S+)\s*$/i))) return this.cqStorage(V(m[1]))[0]; if ((m = t.match(/^format\s+(\S+)\s*$/i))) return this.cqStorage(V(m[1]))[1];
    if (/^data\s+label\s*$/i.test(t)) return raw && raw.dlabel || ''; if (/^sortedby\s*$/i.test(t)) return this.exSortedBy();
    if ((m = t.match(/^label\s+(\(\s*\S+?\s*\)|\w+)\s+(-?\d+|\.[a-z])\s*(?:,\s*strict\s*)?$/i))) { const S = m[1][0] === '(' ? (raw.vlabs && raw.vlabs[V(m[1].slice(1, -1).trim())]) : this.exLabelSet(m[1]), c = m[2][0] === '.' ? 2147483621 + m[2].charCodeAt(1) - 96 : +m[2]; return S && S.has(c) ? S.get(c) : /strict/.test(t) ? '' : m[2]; }
    if ((m = t.match(/^di(?:s|sp|spl|spla|splay)?\s+([\s\S]*)$/i))) { const r = this.cqDisplay(m[1]); if (r.err) throw new Error(r.err); return r.text; }
    if ((m = t.match(/^subinstr\s+(local|global)\s+(\w+)\s+([\s\S]*)$/i))) { const ci = this.cxTopComma(m[3]), o = ci >= 0 ? m[3].slice(ci + 1) : '', [a, b] = W(ci >= 0 ? m[3].slice(0, ci) : m[3]); let v = String((/^g/i.test(m[1]) ? G : L)[m[2]] || ''), hit = false; if (!a) return v; if (/\bword\b/.test(o)) return J(W(v).map(w => w === a && (/\ball\b/.test(o) || !hit) ? (hit = true, b || '') : w).filter(w => w !== '')); return /\ball\b/.test(o) ? v.split(a).join(b || '') : v.replace(a, () => b || ''); }
    if ((m = t.match(/^list\s+([\s\S]*)$/i))) {
      const g = n => { if (!/^(local|global)?\s*\w+$|^global\(\w+\)$|^local\(\w+\)$/.test(n)) throw new Error('invalid syntax'); return W(/^global\((\w+)\)$/.test(n) ? G[n.slice(7, -1)] || '' : L[n.replace(/^local\((\w+)\)$/, '$1')] || ''); }; let q; const b = m[1].trim();
      if ((q = b.match(/^(sizeof|uniq|dups|sort|clean|retokenize)\s+(\S+)$/i))) { const a = g(q[2]), o = q[1].toLowerCase(); return o === 'sizeof' ? String(a.length) : J(o === 'uniq' ? [...new Set(a)] : o === 'dups' ? a.filter((w, i) => a.indexOf(w) < i) : o === 'sort' ? a.slice().sort() : a); }
      if ((q = b.match(/^posof\s+("[^"]*"|\S+)\s+in\s+(\S+)$/i))) return String(g(q[2]).indexOf(q[1].replace(/^"|"$/g, '')) + 1);
      if ((q = b.match(/^(\S+)\s*(\||&|-|===|==|\bin\b)\s*(\S+)$/i))) { const a = g(q[1]), c = g(q[3]); return q[2] === '|' ? J([...a, ...c.filter(w => !a.includes(w))]) : q[2] === '&' ? J(a.filter(w => c.includes(w))) : q[2] === '-' ? J(a.filter(w => !c.includes(w))) : q[2] === '===' ? (J(a) === J(c) ? '1' : '0') : q[2] === '==' ? (J(a.slice().sort()) === J(c.slice().sort()) ? '1' : '0') : a.every(w => c.includes(w)) ? '1' : '0'; }
    }
    throw new Error('the macro function ": ' + t.split(/\s+/).slice(0, 2).join(' ') + '" is not available here. Nothing was run.');
  }
  // numbers as Stata's display shows them: %10.0g (build .154: as the Stata 19 run prints 27 numbers, 1.235e+08 and .00012346 too)
  cqNum(v) { return typeof v !== 'number' ? String(v) : Number.isFinite(v) ? this.cqG0(v, 10) : '.'; }
  // build .152: %w.0g shows as many digits as the width holds: w - 2 significant ones, at most 16 (%9.0g: .6666667,
  // %21.0g: 3333333333.333333), and an exponent when the number is too large or too small for that
  cqG0(v, w) {
    if (v === 0) return '0'; const a = Math.abs(v), cap = Math.max(1, w - 2), p = Math.min(16, cap), ex = () => { let q = Math.max(0, Math.min(15, w - 7)), x; do { x = v.toExponential(q).replace(/e([+-])(\d)$/, 'e$10$2'); } while (x.replace(/^-/, '').length > w - 1 && q-- > 0); return x; };
    if (Number(a.toPrecision(p)) >= Math.pow(10, cap)) return ex(); let t;
    if (a >= 1) t = String(Number(v.toPrecision(p))); else { const lead = -Math.floor(Math.log10(a)) - 1, dec = Math.min(cap, lead + p); if (cap - lead < Math.max(1, w - 6)) return ex(); t = v.toFixed(Math.min(100, dec)).replace(/\.?0+$/, ''); }
    return t.replace(/^(-?)0\./, '$1.');
  }
  // build .154: a fixed number of decimals; a value exactly halfway goes to the even digit, as in Stata (-.25 in %9.1f is -0.2)
  cqFix(v, d) { const t = v.toFixed(d); if (d > 60 || !/^-?\d+\.\d*50*$/.test(String(v)) || Math.abs(v) >= 1e15) return t; const x = Math.abs(v).toFixed(Math.min(100, d + 40)), i = x.length - (Math.min(100, d + 40) - d); if (!/^50*$/.test(x.slice(i))) return t; const lo = x.slice(0, d ? i : i - 1); return /[02468]\.?$/.test(lo) ? (v < 0 ? '-' : '') + lo : t; }
  cqFmt(v, f) {
    if (this.cdIsDateFmt && this.cdIsDateFmt(f)) return typeof v === 'string' ? v : this.cdFmtDate(v, f, true);
    const m = String(f || '').match(/^%([-~])?(0)?(\d*)(?:\.(\d+))?([fgec])(c)?$/); if (!m) return this.cqNum(v); const w = +m[3] || 0, side = t => m[1] ? t.padEnd(w) : m[2] && w ? (t[0] === '-' ? '-' + t.slice(1).padStart(w - 1, '0') : t.padStart(w, '0')) : t.padStart(w);
    if (typeof v !== 'number') return side(String(v)); if (!Number.isFinite(v)) return side('.');
    // build .154, from the Stata 19 run: an exponent has two digits (3.333e-01) and gives up decimals to fit (1.00e-300); a
    // number too wide for %w.df goes without its commas, then to an exponent (12345678.9 in %9.2f is 1.23e+07); %w.0gc has
    // commas when they and a decimal point fit in w - 1 (6,072.4 but 178391 in %8.0gc). A width too small for an exponent as
    // well prints the number in full: 0.517 in %4.3f, 1000.00 in %4.2f ([D] export delimited)
    const d = +(m[4] || 0), W = w || 9, len = x => x.replace(/^-/, '').length, commas = x => x.replace(/^(-?)(\d+)/, (y, g, q) => g + q.replace(/\B(?=(\d{3})+$)/g, ',')), ex = d0 => { let q = d0, x; do { x = v.toExponential(q).replace(/e([+-])(\d)$/, 'e$10$2'); } while (w && len(x) > W - 1 && q-- > 0); return x; }; let t;
    if (m[5] === 'e') t = ex(Math.min(d, 100));
    else if (m[5] === 'f') { t = Math.abs(v) < 1e21 ? this.cqFix(v, Math.min(d, 100)) : '9'.repeat(400); if (m[6]) { const c = commas(t); if (!w || c.length <= W) t = c; } if (w && t.length > W) { const x = ex(d); if (len(x) <= W - 1 && (!d || /\./.test(x))) t = x; } }
    else if (d) t = this.cqG0(+v.toPrecision(d), W); else t = this.cqG0(v, W);
    if (m[5] === 'g' && m[6] && !/e/.test(t)) { const k = Math.floor((String(Math.trunc(Math.abs(Number(t)))).length - 1) / 3), c = this.cqG0(v, W - k); if (k && !/e/.test(c)) { const nd = String(Math.trunc(Math.abs(Number(c)))).length; if (nd + Math.floor((nd - 1) / 3) + 1 <= W - 1) t = commas(c); } }
    return side(t);
  }
  // normal, t, chi2 and F tails and their inverses (Stata's names), from the engine's distribution functions
  cqPhi(z) { const p = this._E.pZ(z) / 2; return z < 0 ? p : 1 - p; }
  cqInv(f, p, lo, hi, inc) { let a = lo, b = hi; for (let i = 0; i < 200; i++) { const m = (a + b) / 2; if ((f(m) < p) === inc) a = m; else b = m; } return (a + b) / 2; }
  cqFn(name, x) {
    const E = this._E, n = name.toLowerCase(), A = x.length;
    const tt = (df, t) => { const p = E.pT(t, df) / 2; return t > 0 ? p : 1 - p; }, D = E.gmLib && E.gmLib.dist || {};
    const F = {
      normal: () => this.cqPhi(x[0]), invnormal: () => x[0] > 0 && x[0] < 1 ? this.cqInv(z => this.cqPhi(z), x[0], -40, 40, true) : NaN,
      ttail: () => tt(x[0], x[1]), invttail: () => x[1] > 0 && x[1] < 1 ? this.cqInv(t => tt(x[0], t), x[1], -1e4, 1e4, false) : NaN,
      chi2tail: () => x[1] <= 0 ? 1 : E.pChi2(x[1], x[0]), invchi2tail: () => this.cqInv(c => E.pChi2(c, x[0]), x[1], 0, 1e5, false),
      chi2: () => x[1] <= 0 ? 0 : 1 - E.pChi2(x[1], x[0]),
      ftail: () => E.pF(x[2], x[0], x[1]), invftail: () => this.cqInv(f => E.pF(f, x[0], x[1]), x[2], 0, 1e6, false),
      max: () => Math.max(...x.filter(Number.isFinite)), min: () => Math.min(...x.filter(Number.isFinite)),
      round: () => { const y = A > 1 ? x[1] : 1, q = x[0] / y; return Math.sign(q) * Math.round(Math.abs(q)) * y; }, mod: () => x[0] - x[1] * Math.floor(x[0] / x[1]),
      comb: () => { let r = 1; for (let i = 1; i <= x[1]; i++) r = r * (x[0] - x[1] + i) / i; return Math.round(r); },
      floor: () => Math.floor(x[0]), ceil: () => Math.ceil(x[0]), int: () => Math.trunc(x[0]), trunc: () => Math.trunc(x[0]),
      logit: () => Math.log(x[0] / (1 - x[0])), invlogit: () => 1 / (1 + Math.exp(-x[0])), log10: () => Math.log10(x[0]),
      sqrt: () => Math.sqrt(x[0]), ln: () => Math.log(x[0]), log: () => Math.log(x[0]), exp: () => Math.exp(x[0]), abs: () => Math.abs(x[0]),
      // build .150: the trigonometric and hyperbolic functions, sign() and normalden() (the planning pages' display lines use asin and atanh)
      asin: () => Math.asin(x[0]), acos: () => Math.acos(x[0]), atan: () => Math.atan(x[0]), atan2: () => Math.atan2(x[0], x[1]), sin: () => Math.sin(x[0]), cos: () => Math.cos(x[0]), tan: () => Math.tan(x[0]),
      atanh: () => Math.atanh(x[0]), tanh: () => Math.tanh(x[0]), sinh: () => Math.sinh(x[0]), cosh: () => Math.cosh(x[0]), sign: () => Math.sign(x[0]),
      normalden: () => { const [z, m, sd] = A === 1 ? [x[0], 0, 1] : A === 2 ? [x[0], 0, x[1]] : x; return Math.exp(-0.5 * ((z - m) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI)); },
      // build .151: Tukey's studentized range: tukeyprob(k, df, x) and its inverse (Games–Howell)
      tukeyprob: () => A !== 3 || !(x[0] >= 2) || !(x[1] >= 2) ? NaN : x[2] <= 0 ? 0 : E.gmLib.dist.ptukey(x[2], 1, x[0], x[1]), invtukeyprob: () => A === 3 && x[0] >= 2 && x[1] >= 2 && x[2] > 0 && x[2] < 1 ? E.gmLib.dist.qtukey(x[2], 1, x[0], x[1]) : NaN,
      missing: () => x.some(v => !Number.isFinite(v)) ? 1 : 0, lnfactorial: () => { if (!(x[0] >= 0 && Number.isInteger(x[0]))) return NaN; let s = 0; for (let i = 2; i <= x[0]; i++) s += Math.log(i); return s; },
      // build .153: more of [FN]: the t, F, binomial, Poisson and gamma functions, reldif(), irecode(), recode() and the like
      t: () => 1 - tt(x[0], x[1]), f: () => 1 - E.pF(x[2], x[0], x[1]), tden: () => D.dt(x[1], x[0]), chi2den: () => x[1] < 0 ? 0 : D.dgamma(x[1], x[0] / 2, 2), invt: () => D.qt(x[1], x[0]), invf: () => D.qf(x[2], x[0], x[1]), invchi2: () => D.qchisq(x[1], x[0]),
      binomial: () => D.pbinom(Math.floor(x[1]), x[0], x[2]), binomialp: () => D.dbinom(x[1], x[0], x[2]), binomialtail: () => x[1] <= 0 ? 1 : 1 - D.pbinom(Math.floor(x[1]) - 1, x[0], x[2]), poisson: () => D.ppois(Math.floor(x[1]), x[0]), poissonp: () => D.dpois(x[1], x[0]), poissontail: () => x[1] <= 0 ? 1 : 1 - D.ppois(Math.floor(x[1]) - 1, x[0]),
      lngamma: () => D.lgamma(x[0]), gammap: () => D.pgamma(x[1], x[0]), digamma: () => D.digamma(x[0]), ibeta: () => D.pbeta(x[2], x[0], x[1]), lnnormal: () => Math.log(this.cqPhi(x[0])), lnnormalden: () => { const [z, u, sd] = A === 1 ? [x[0], 0, 1] : A === 2 ? [x[0], 0, x[1]] : x; return -0.5 * ((z - u) / sd) ** 2 - Math.log(sd * Math.sqrt(2 * Math.PI)); },
      asinh: () => Math.asinh(x[0]), acosh: () => Math.acosh(x[0]), expm1: () => Math.expm1(x[0]), ln1m: () => Math.log1p(-x[0]), log1m: () => Math.log1p(-x[0]), log1p: () => Math.log1p(x[0]), cloglog: () => Math.log(-Math.log(1 - x[0])), invcloglog: () => 1 - Math.exp(-Math.exp(x[0])),
      reldif: () => x[0] === x[1] ? 0 : Math.abs(x[0] - x[1]) / (Math.abs(x[1]) + 1), clip: () => !Number.isFinite(x[0]) ? NaN : x[0] < x[1] ? x[1] : x[0] > x[2] ? x[2] : x[0],
      irecode: () => { if (A < 2 || !Number.isFinite(x[0])) return NaN; const c = x.slice(1).map(v => Number.isNaN(v) ? Infinity : v); if (c.some((v, i) => i && v < c[i - 1])) return NaN; let k = 0; while (k < c.length && x[0] > c[k]) k++; return k; },
      recode: () => { if (A < 2 || !Number.isFinite(x[0])) return NaN; const c = x.slice(1); if (c.some((v, i) => i && v < c[i - 1])) return NaN; for (const v of c) if (x[0] <= v) return v; return c[c.length - 1]; },
    };
    if (!F[n]) return undefined; const v = F[n](); return typeof v === 'number' ? v : NaN;
  }
  // an expression worked out once, as display, local x = …, scalar x = … and if … do: r(), e(), _b[], scalars and macros
  // first, then every function generate has (build .153: text and dates too; a variable is read in the first row in use)
  cqEval(ex) { const r = this.cqNext(String(ex || '').trim()); if (r.err) return r; if (r.rest.trim()) return { err: 'invalid syntax\n(could not read "' + r.rest.trim().slice(0, 20) + '")' }; return r; }
  // the next expression of a line, and what is left after it (display puts several on one line)
  cqNext(s) {
    if (!s) return { err: 'invalid syntax\n(nothing to evaluate)' };
    let t; try { t = this.exFill(s); } catch (e) { return { err: String(e && e.message || e) }; }
    const r = this.stataCond(t, { prefix: true, values: true }); if (r.error) return { err: r.error };
    if (r.str) return { str: r.v, rest: r.rest }; const k = this.exMissK(r.v); return k < 0 ? { v: r.v, rest: r.rest } : { v: NaN, mx: k, rest: r.rest };
  }
  // build .151: the numbers of the last model as e(): Stata's names; {} when no model is in memory
  // build .154: the sum of the weights as typed (e(sum_w)); the engines keep analytic weights scaled to add up to N
  cqSumW(e) {
    if (!e.w || !e.sample) return e.N; const m = /\[\s*\w+\s*=\s*([^\]]+)\]/.exec(e.cmdline || (this._lastModel && this._lastModel.body) || ''); if (!m || !this.stataCond) return undefined;
    const r = this.stataCond(m[1].trim(), { values: true }); if (r.error || !r.vals) return undefined; let t = 0; for (let i = 0; i < e.sample.length; i++) if (e.sample[i] && Number.isFinite(r.vals[i])) t += r.vals[i]; return t;
  }
  cqEres() {
    let e = null; try { e = this.ceE ? this.ceE() : null; } catch (x) {} if (!e) return {};
    if (e.xl) return this.xlEres(e);   // build .155: src/console-xtl.js
    if (e.xe) return Object.assign({}, e.xe.num);   // build .155: xtpcse and xtgls keep the numbers their manual entries list (src/console-xtd.js)
    const o = { N: e.N }, cons = (e.cols || []).some(c => c.parts && !c.parts.length && !c.omit), put = (k, v) => { if (typeof v === 'number' && Number.isFinite(v)) o[k] = v; };
    if (e.eres) { delete o.N; Object.entries(e.eres()).forEach(([k, v]) => { if (k === 'df_r' && e.cmd === 'ivregress') o[k] = v; else put(k, v); }); if (e.svy) { ['ll', 'll_0', 'r2_p', 'chi2', 'p'].forEach(k => delete o[k]); this.cqSvyE(e, put); } return o; }   // build .155: a model that lists its own e() (xtreg)
    if (e.minimal) { put('ll', e.ll); put('ll_0', e.ll0); put('rank', e.rank); return o; }
    if (e.cmd === 'qreg') { delete o.N; Object.entries({ rank: e.rank, sparsity: e.sparsity, bwidth: e.bwidth, df_m: e.rank - (cons ? 1 : 0), df_r: e.df_r, f_r: 1 / e.sparsity, N: e.N, sum_w: e.N, q_v: e.q_v, q: e.q, sum_rdev: e.sum_rdev, sum_adev: e.sum_adev, convcode: 0, r2_p: 1 - e.sum_adev / e.sum_rdev }).forEach(([k, v]) => put(k, v)); return o; }   // build .154
    if (e.family === 'mlogit') { Object.entries({ rank: e.rank, N: e.N, k: e.cols.length * (e.J - 1) / e.J, ic: e.it, k_dv: 1, converged: 1, rc: 0, ll: e.ll, ll_0: e.ll0, df_m: e.chi2df, chi2: e.chi2, p: this._E.pChi2(e.chi2, e.chi2df), N_cd: 0, ibaseout: e.base + 1, baseout: e.ylev[e.base], k_eq: e.J, k_eq_model: e.J, k_eq_base: e.base + 1, r2_p: 1 - e.ll / e.ll0, k_out: e.J, ...(e.G && e.G.length ? { N_clust: e.G[0] } : {}) }).forEach(([k, v]) => { delete o[k]; put(k, v); }); if (e.svy) { ['ll', 'll_0', 'r2_p', 'chi2', 'p'].forEach(k => delete o[k]); put('df_r', e.df_r); put('F', e.F); if (e.svyD) Object.entries({ N_strata: e.svyD.L, N_psu: e.svyD.nP, N_pop: e.svyD.pop }).forEach(([k, v]) => put(k, v)); } return o; }   // build .154
    const cuts = (e.cols || []).filter(c => !c.parts).length, dfm = e.rank - cuts - (cons ? 1 : 0); put('df_m', dfm); if (e.df_r > 0) put('df_r', e.df_r);
    if (e.family === 'gaussian' && e.link === 'identity' && e.rss !== undefined) {
      put('mss', e.mss); put('rss', e.rss); put('r2', e.mss / (e.mss + e.rss)); put('rmse', e.rmse);
      if (!e.svy) put('sum_w', this.cqSumW(e)); if (e.vce === 'ols') { put('F', (e.mss / dfm) / (e.rss / e.df_r)); } else if (!e.svy && this.ceWaldAll) { const q = this.ceWaldAll(e); if (q.q > 0) put('F', q.W / q.q); } if (e.df_r > 0) put('r2_a', 1 - (e.rss / (e.N - dfm - 1)) / ((e.mss + e.rss) / (e.N - 1)));
    } else if (Number.isFinite(e.ll0)) { put('r2_p', 1 - e.ll / e.ll0); if (e.vce === 'oim') put('chi2', 2 * (e.ll - e.ll0)); else if (!e.svy) put('chi2', Number.isFinite(e.chi2) ? e.chi2 : this.ceWaldAll ? this.ceWaldAll(e).W : NaN); }
    put('ll', e.ll); put('ll_0', e.ll0); put('rank', e.rank); if (e.G && Number.isFinite(e.G[0])) put('N_clust', e.G[0]);
    // build .154: the terms of an anova, and nbreg's alpha and its test
    if (e.aov) e.aov.T.forEach((t, k) => { put('ss_' + (k + 1), t[1]); put('df_' + (k + 1), t[2]); put('F_' + (k + 1), t[3]); });
    if (o.chi2 !== undefined && o.df_m > 0) put('p', this._E.pChi2(o.chi2, o.df_m)); if (/^(logit|logistic|probit|poisson|nbreg)$/.test(e.cmd) && !e.svy) { const nb = e.cmd === 'nbreg'; put('k', e.cols.length); put('k_eq', nb ? 2 : 1); put('k_dv', 1); put('converged', 1); put('rc', 0); put('k_eq_model', 1); if (nb) { put('rank0', 2); put('k_aux', 1); } } if (e.svy && e.svyD) this.cqSvyE(e, put); if (Number.isFinite(e.alpha)) put('alpha', e.alpha); if (Number.isFinite(e.ll_c)) { put('ll_c', e.ll_c); put('chi2_c', Math.max(0, 2 * (e.ll - e.ll_c))); }
    return o;
  }
  // build .163: the survey design in e(), after every svy: model
  cqSvyE(e, put) {
    const D = e.svyD, W = Number.isFinite(e.F) && this.ceWaldAll ? this.ceWaldAll(e) : null, q = W ? W.q : 0; put('df_r', e.df_r);
    Object.entries({ stages: 1, N_strata: D.L, N_psu: D.nP, N_pop: D.pop, ...(Number.isFinite(e.N_sub) && e.N_sub < D.N ? { N_sub: e.N_sub } : {}), F: e.F, p: q > 0 ? this._E.pF(e.F, q, D.df - q + 1) : NaN, census: 0, singleton: 0 }).forEach(([k, v]) => put(k, v));
  }
  cqCoef(ref, se) { let e = null; try { e = this.ceE ? this.ceE() : null; } catch (x) {} if (!e || !e.b || !e.cols) return undefined; const j = this.ceCoefIdx(e, String(ref).trim()); return j < 0 ? undefined : se ? Math.sqrt(e.V[j][j]) : e.b[j]; }
  // build .151: r(), e(), _b[], _se[] and scalars in the expression of generate, replace and egen and in any if, as Stata
  // reads them (generate z = (x - r(mean))/r(sd); keep if n == r(max); generate w = y*scalar(a)). A variable wins over a
  // scalar of the same name, as in Stata. The log keeps the command as it was typed (_cqShown, read by pushLog).
  cqInline(s) {
    const raw = this._raw; if (!raw) return s;
    const Sc = this.cqStore('S'), names = Object.keys(Sc).filter(k => !raw.names.includes(k));
    if (!/\b(r|e|c|scalar)\(\s*\w+\s*\)|\b_(b|se)\[/.test(s) && !names.length) return s;
    const w0 = (s.match(/^[a-z]+/i) || [''])[0].toLowerCase(), gen = /^(g|ge|gen|gene|gener|genera|generat|generate|replace|egen)$/.test(w0);
    if (/^(di|dis|disp|displ|displa|display|sca|scal|scala|scalar|loc|loca|local|gl|glo|glob|globa|global)$/.test(w0)) return s;
    // where the expressions are: after generate's =, or after if, up to the options
    let i = 0, d = 0, q = false, from = w0 === 'assert' ? w0.length : -1, to = s.length;   // build .155: assert too (assert abs(b1 - _b[x]) < 1e-5)
    for (; i < s.length; i++) { const ch = s[i]; if (ch === '"') { q = !q; continue; } if (q) continue; if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; else if (d === 0 && ch === ',') { to = i; break; }
      if (from < 0 && d === 0 && ((gen && ch === '=') || (/\s/.test(ch) && /^\s+if[\s(]/i.test(s.slice(i))))) from = ch === '=' ? i + 1 : i + s.slice(i).match(/^\s+if/i)[0].length; }
    if (from < 0) return s;
    const body = this.exFill(s.slice(from, to));
    return s.slice(0, from) + body + s.slice(to);
  }
  // build .155: regress y x* and regress y a-b: the models of the Regression page read whole names, so the varlist is written out
  // (xtreg, areg and quietly regress read it themselves; regress y age* said that age* was not found)
  cqWild(s) {
    const m = /^((?:regress|regres|regre|reg|logit|logistic|ologit|poisson)\s+)([\s\S]*)$/.exec(s); if (!m || !this._raw) return s; const c = this.cxTopComma(m[2]), body = c >= 0 ? m[2].slice(0, c) : m[2], k = body.search(/\s+(?:if|in)\s|\s*\[/), vl = k >= 0 ? body.slice(0, k) : body;
    const T = vl.split(/(\s+)/).map(t => /^[A-Za-z_*?][\w*?~]*$/.test(t) && /[*?~]/.test(t) || /^[A-Za-z_]\w*-[A-Za-z_]\w*$/.test(t) ? (L => L.bad.length || !L.vars.length ? t : L.vars.join(' '))(this.cxVarlist(t)) : t).join(''); if (T === vl) return s; const to = m[1] + T + m[2].slice(vl.length); this._cwT = { typed: s, to }; return to;
  }
  // build .151: r() after ttest, with Stata's names (the t-test page prints the test). Under quietly nothing is printed, so
  // the numbers are worked out here and the page stays where it is.
  cqTtest(s) {
    const c = this.cxTopComma ? this.cxTopComma(s) : s.indexOf(','), O = this.cxOpts(c >= 0 ? s.slice(c + 1) : ''), head = (c >= 0 ? s.slice(0, c) : s).replace(/^\w+\s+/, ''), im = head.match(/^([\s\S]*?)(?:\s+if\s+([\s\S]+))?$/i), raw = this._raw;
    let conds = []; if (im[2]) { const r = this.stataConds(im[2]); if (r.err) throw new Error(r.err); conds = r.conds; } const mk = this.cxMaskFor(conds);
    const num = v => { const x = this.cxVarFind(v); if (!x) throw new Error('variable ' + v + ' not found'); const a = this.cxNum(x, mk); if (!a) throw new Error(x + ' is not numeric'); return a; };
    const st = a => { const n = a.length, m = a.reduce((u, v) => u + v, 0) / n; return { n, m, v: n > 1 ? a.reduce((u, v) => u + (v - m) * (v - m), 0) / (n - 1) : NaN }; }, lvl = O.level !== undefined ? Number(O.level) : +(100 * (1 - this.alpha())).toFixed(2);
    // build .154: r() of ttest with every name Stata 19 leaves, in its order (r(sd) is the combined sample's)
    const ci = (n, m, se, df) => { const h = this._E.critInv(1 - lvl / 100, df === undefined ? n - 1 : df) * se; return [m + h, m - h]; };
    const fin = (t, df, o, pre) => { const p = this._E.pT(t, df); const z = Object.assign({}, pre, { level: lvl, sd: o.sd, sd_2: o.sd_2, sd_1: o.sd_1, se: o.se, p_u: t > 0 ? p / 2 : 1 - p / 2, p_l: t > 0 ? 1 - p / 2 : p / 2, p, t, df_t: df, mu_2: o.mu_2, N_2: o.N_2, mu_1: o.mu_1, N_1: o.N_1 }); for (const k of Object.keys(z)) if (z[k] === undefined) delete z[k]; return z; };
    const pair = (A, B, D, se, df, C) => { const o = {}, put = (k, X, s, d0) => { const [u, l] = ci(X.n, X.m, s, d0); o['ub_' + k] = u; o['lb_' + k] = l; }; put('diff', { m: D.m }, se, df); o.mu_diff = D.m; if (C) { const s = Math.sqrt(C.v / C.n); put('combined', C, s); o.se_combined = s; o.mu_combined = C.m; o.N_combined = C.n; } const s2 = Math.sqrt(B.v / B.n), s1 = Math.sqrt(A.v / A.n); put('2', B, s2); o.se_2 = s2; put('1', A, s1); o.se_1 = s1; return o; };
    const two = (A, B) => { const uneq = O.unequal || O.welch || O.une || O.uneq, sd = Math.sqrt(((A.n - 1) * A.v + (B.n - 1) * B.v) / (A.n + B.n - 2)), a = A.v / A.n, b = B.v / B.n, se = uneq ? Math.sqrt(a + b) : sd * Math.sqrt(1 / A.n + 1 / B.n);
      const df = O.welch ? -2 + (a + b) ** 2 / (a * a / (A.n + 1) + b * b / (B.n + 1)) : uneq ? (a + b) ** 2 / (a * a / (A.n - 1) + b * b / (B.n - 1)) : A.n + B.n - 2;
      const N = A.n + B.n, M = (A.n * A.m + B.n * B.m) / N, C = { n: N, m: M, v: ((A.n - 1) * A.v + (B.n - 1) * B.v + A.n * (A.m - M) ** 2 + B.n * (B.m - M) ** 2) / (N - 1) }; return fin((A.m - B.m) / se, df, { N_1: A.n, N_2: B.n, mu_1: A.m, mu_2: B.m, sd_1: Math.sqrt(A.v), sd_2: Math.sqrt(B.v), sd: Math.sqrt(C.v), se }, pair(A, B, { m: A.m - B.m }, se, df, C)); };
    const e2 = im[1].match(/^\s*([A-Za-z_]\w*)\s*==?\s*(\S+)\s*$/);
    if (e2 && Number.isFinite(Number(e2[2]))) { const A = st(Array.from(num(e2[1])).filter(Number.isFinite)); if (A.n < 2) throw new Error('insufficient observations'); const se = Math.sqrt(A.v / A.n); const [u, l] = ci(A.n, A.m, se); return fin((A.m - Number(e2[2])) / se, A.n - 1, { N_1: A.n, mu_1: A.m, sd_1: Math.sqrt(A.v), se }, { ub_1: u, lb_1: l }); }
    if (e2) { const x = num(e2[1]), y = num(e2[2]); if (O.unpaired || O.unp) return two(st(Array.from(x).filter(Number.isFinite)), st(Array.from(y).filter(Number.isFinite)));
      const d = []; const a = [], b = []; for (let i = 0; i < raw.n; i++) if (Number.isFinite(x[i]) && Number.isFinite(y[i])) { d.push(x[i] - y[i]); a.push(x[i]); b.push(y[i]); } if (d.length < 2) throw new Error('insufficient observations');
      const D = st(d), A = st(a), B = st(b), se = Math.sqrt(D.v / D.n); const p = pair(A, B, D, se, D.n - 1); return fin(D.m / se, D.n - 1, { N_1: D.n, N_2: D.n, mu_1: A.m, mu_2: B.m, sd_1: Math.sqrt(A.v), sd_2: Math.sqrt(B.v), se }, { ub_diff: p.ub_diff, lb_diff: p.lb_diff, sd_diff: Math.sqrt(D.v), ...Object.fromEntries(Object.entries(p).filter(q => !/_diff$/.test(q[0]) || q[0] === 'mu_diff')) }); }
    if (!O.by) throw new Error('by() option required'); const y = num(im[1].trim()), g = this.cxVarFind(String(O.by).trim()); if (!g) throw new Error('variable ' + O.by + ' not found');
    const gc = raw.cols[raw.names.indexOf(g)].a, lv = this.cqGroups([g], Uint8Array.from(y, v => Number.isFinite(v) ? 1 : 0)).map(x => x[0]).filter(x => x != null);
    if (lv.length !== 2) throw new Error(lv.length > 2 ? 'more than 2 groups found, only 2 allowed' : '1 group found, 2 required');
    const part = v => { const out = []; for (let i = 0; i < raw.n; i++) if (gc[i] === v && Number.isFinite(y[i])) out.push(y[i]); return st(out); }; return two(part(lv[0]), part(lv[1]));
  }
  // display "text" exp %fmt exp , ,, _n _col(#) _skip(#) _dup(#) _char(#) as style _continue ([P] display; build .153: every
  // directive after a number too, text and date functions, date formats, text formats)
  cqDisplay(rest) {
    let s = String(rest || ''), out = '', fmt = '', k = 0, dup = 1, more = false, sep = false; const put = t => { out += (sep && out !== '' ? ' ' : '') + t.repeat(dup); dup = 1; sep = false; };
    while (s.trim() && k++ < 400) {
      s = s.replace(/^\s+/, ''); let m;
      if ((m = s.match(/^,,/))) { s = s.slice(2); continue; } if (s[0] === ',') { sep = true; s = s.slice(1); continue; }
      if ((m = s.match(/^(?:as\s+(?:text|txt|result|res|error|err|input|inp)|in\s+smcl|_asis)(?=[\s"`%]|$)/))) { s = s.slice(m[0].length); continue; }
      // build .154: a quoted text is a directive of its own, shown as it is, so "a" + "b" is the text a and then +"b", which
      // Stata 19 refuses; in parentheses it is one expression
      if ((m = s.match(/^`"([\s\S]*?)"'/)) || (m = s.match(/^"([^"]*)"/))) { put(this.cqPad(this.cqSmcl(m[1], out), fmt)); fmt = ''; s = s.slice(m[0].length); const q = s.match(/^\s*(\+|\*|\/|\^|[=!~<>]=|[<>&|])\s*((?:`"[\s\S]*?"'|"[^"]*"|[^\s"]+)?)/); if (q && !(q[1] === '+' && /^[\w.(]/.test(q[2]))) return { err: out + q[1].replace(/^=(?==)/, '') + q[2] + ' invalid name\n(a quoted text stands on its own in display; put the expression in parentheses:  display ("a" + "b"))' }; if (q) s = s.replace(/^\s*\+/, ''); continue; }
      if ((m = s.match(/^%[-~0]*\d*(?:\.\d+)?[fgec]c?(?![A-Za-z])|^%(?:-?t[cCdwmqhyg]|d)[^\s"]*|^%[-~]?\d+s/))) { fmt = m[0]; s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^(_n|_newline)(?:\((\d+)\))?(?![\w\[])/))) { out += '\n'.repeat(m[2] ? +m[2] : 1); s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^(_col|_colu|_colum|_column|_skip|_s|_sk|_ski|_dup|_du|_char|_c|_ch|_cha)\(([^()]*(?:\([^()]*\))*[^()]*)\)/))) { const a = this.cqEval(m[2]); if (a.err) return a; const w = Math.max(0, Math.trunc(a.v) || 0), d = m[1]; s = s.slice(m[0].length); if (/^_col/.test(d)) { const line = out.split('\n').pop(); out += ' '.repeat(Math.max(0, w - 1 - line.length)); } else if (/^_s/.test(d)) out += ' '.repeat(w); else if (/^_d/.test(d)) dup = w; else put(String.fromCharCode(w)); continue; }
      if ((m = s.match(/^(_c|_co|_con|_cont|_conti|_contin|_continu|_continue)(?=\s|$)/))) { more = true; s = s.slice(m[0].length); continue; }
      if (/^_request\s*\(/.test(s)) return { err: 'display _request() is not available here. Nothing was shown.' };
      const r = this.cqNext(s.replace(/^=/, '')); if (r.err) return { err: r.err }; s = r.rest;
      put(r.str !== undefined ? this.cqPad(r.str, fmt) : fmt ? this.cqFmt(r.mx ? '.' + String.fromCharCode(96 + r.mx) : r.v, fmt) : r.mx ? '.' + String.fromCharCode(96 + r.mx) : this.cqNum(r.v)); fmt = '';
    }
    return { text: out, more };
  }
  // text under %10s (right), %-10s (left), %~10s (centred)
  cqPad(t, f) { const m = String(f || '').match(/^%([-~]?)(\d+)s$/); if (!m) return t; const w = +m[2], L = Array.from(t).length; return m[1] === '-' ? t.padEnd(w) : m[1] === '~' ? ' '.repeat(Math.max(0, Math.floor((w - L) / 2))) + t + ' '.repeat(Math.max(0, Math.ceil((w - L) / 2))) : t.padStart(w); }
  // the SMCL marks do-files use in display: {hline 20}, {col 10}, {space 3}, {c |}; styles ({txt}, {res}, {bf:…}) are left out
  cqSmcl(t, before) {
    if (!/\{/.test(t)) return t; let o = ''; const line = () => (before + o).split('\n').pop().length;
    for (const p of t.split(/(\{[^{}]*\})/)) { let m; if (!/^\{.*\}$/.test(p)) { o += p; continue; } if ((m = p.match(/^\{hline(?:\s+(\d+))?\}$/))) o += '-'.repeat(m[1] ? +m[1] : Math.max(1, 79 - line())); else if ((m = p.match(/^\{col\s+(\d+)\}$/))) o += ' '.repeat(Math.max(0, +m[1] - 1 - line())); else if ((m = p.match(/^\{space\s+(\d+)\}$/))) o += ' '.repeat(+m[1]); else if ((m = p.match(/^\{c\s+(\S+)\}$/))) o += { '|': '|', '-': '-', '+': '+', TT: '+', BT: '+', TLC: '+', TRC: '+', BLC: '+', BRC: '+', LT: '|', RT: '|', 'S|': '$', "'g": '`' }[m[1]] || m[1]; else if ((m = p.match(/^\{(?:bf|it|sf|ul|txt|text|res|result|err|error|inp|input|cmd):([^{}]*)\}$/))) o += m[1]; else if (/^\{(?:txt|text|res|result|err|error|inp|input|cmd|bf|it|sf|reset|p|p_end|smcl|\.\.\.|ul (?:on|off)|com)\}$/.test(p)) o += ''; else o += p; }
    return o;
  }
  cqPrint(s, text, r) { this.pushLog({ t: 'stata', stata: s, r: r || '# (no R code for this)', tbl: text || '', res: '' }); }
  cqErr(s, msg, then) { this.cpNote(s, msg, 'err'); if (then) then(); return true; }
  // add a condition to a command's if (before its weight and options)
  cqAddIf(cmd, cond) {
    let i = 0, d = 0, q = false; for (; i < cmd.length; i++) { const ch = cmd[i]; if (ch === '"') q = !q; else if (q) continue; else if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; else if (ch === ',' && d === 0) break; }
    let head = cmd.slice(0, i), tail = cmd.slice(i), w = ''; const wm = head.match(/\[[^\]]*\]/); if (wm) { w = ' ' + wm[0]; head = head.replace(wm[0], ' ').replace(/\s+$/, ''); }
    head = /\sif\s/.test(head) ? head.replace(/\s+$/, '') + ' & ' + cond : head.replace(/\s+$/, '') + ' if ' + cond;
    return head + w + (tail ? tail : '');
  }
  cqValText(v, x) { if (x == null) return '.'; if (typeof x === 'number') { const l = this.vlabel(v, x); return l === String(x) ? this.cqNum(x) : l; } return String(x); }
  cqCondFor(v, x) { const st = this.stBadNames ? this.stBadNames().find(q => q[0] === v) : null; if (st) v = st[1];   // build .154: a heading such as vota? goes into the condition as vota
    return x == null ? 'missing(' + v + ')' : typeof x === 'number' ? v + ' == ' + x : v + ' == "' + String(x).replace(/"/g, '') + '"'; }
  // the groups of a varlist among the rows in use, in Stata's sort order (missing last)
  cqGroups(vars, mk) {
    const raw = this._raw, cols = vars.map(v => raw.cols[raw.names.indexOf(v)]), keys = new Map();
    for (let i = 0; i < raw.n; i++) { if (mk && !mk[i]) continue; const vals = cols.map(c => { const x = c.a[i]; return x == null || x === '' || (typeof x === 'number' && !Number.isFinite(x)) ? null : x; }); const k = JSON.stringify(vals); if (!keys.has(k)) keys.set(k, vals); }
    const cmp = (a, b) => { for (let j = 0; j < a.length; j++) { const x = a[j], y = b[j]; if (x === y) continue; if (x == null) return 1; if (y == null) return -1; if (typeof x === 'number' && typeof y === 'number') return x - y; return String(x) < String(y) ? -1 : 1; } return 0; };
    return [...keys.values()].sort(cmp);
  }
  // ---- before the command reaches the parser: loops, macros, prefixes, housekeeping (the console page only)
  cqPre(s, then) {
    const fin = () => { if (then) then(); };
    if (this._cqLoop) {
      const L = this._cqLoop, close = /^\}/.test(s) && L.depth === 1; L.lines.push(s); L.depth += this.cqBraces(s);
      if (L.depth <= 0 || (close && L.depth === 1)) { this._cqLoop = null; this.setState({ cpLoopN: 0 }); if (!/^\}\s*$/.test(s) && !/\}\s*$/.test(s)) return this.cqErr(L.lines.join('\n'), 'program error:  code follows on the same line as close brace', then); this.cqBlockRun(L.lines, then); }
      else { this.setState({ cpLoopN: L.lines.length }); fin(); }
      return true;
    }
    // build .153: if, else, while and quietly / capture / noisily { … } besides foreach and forvalues
    const prevIf = this._cqIf; this._cqIf = null;
    if (/^(foreach|forvalues|forvalue|forvalu|forval|forva|forv|while)\b/i.test(s) || /^(if\b|else\b|quietly|quietl|quiet|quie|qui|capture|captur|captu|capt|cap|noisily|noisil|noisi|nois|noi)[\s\S]*\{\s*$/i.test(s)) {
      if (!/\{\s*$/.test(s)) return this.cqErr(s, 'program error: open brace required — the loop body goes on the next lines, closed by } on a line of its own', then);
      this._cqIf = prevIf; this._cqLoop = { lines: [s], depth: this.cqBraces(s) }; this.setState({ cpLoopN: 1 }); fin(); return true;
    }
    if (/^\}\s*$/.test(s)) return this.cqErr(s, 'unexpected } — no loop is open', then);
    const typed0 = s; try { s = this.cqExpand(s); } catch (e) { return this.cqErr(s, String(e && e.message || e), then); } let m;
    // build .154: Stata's own short names that were missing (regr, cou, desc, so, te, on, enc …), and vce(rob), vce(clus g)
    { const A = { regr: 'regress', regre: 'regress', regres: 'regress', cou: 'count', coun: 'count', summa: 'summarize', summar: 'summarize', summari: 'summarize', summariz: 'summarize', tabula: 'tabulate', tabulat: 'tabulate', tabst: 'tabstat', tabsta: 'tabstat', histo: 'histogram', histog: 'histogram', histogr: 'histogram', histogra: 'histogram', corre: 'correlate', correl: 'correlate', correla: 'correlate', correlat: 'correlate', desc: 'describe', descr: 'describe', descri: 'describe', describ: 'describe', prob: 'probit', probi: 'probit', oprob: 'oprobit', oprobi: 'oprobit', olog: 'ologit', ologi: 'ologit', mlog: 'mlogit', mlogi: 'mlogit', logi: 'logit', pois: 'poisson', poiss: 'poisson', poisso: 'poisson', on: 'oneway', one: 'oneway', onew: 'oneway', onewa: 'oneway', so: 'sort', sor: 'sort', te: 'test', tes: 'test', en: 'encode', enc: 'encode', enco: 'encode', encod: 'encode', dec: 'decode', deco: 'decode', decod: 'decode', ord: 'order', orde: 'order' }, w = (s.match(/^[a-z]+(?=\s|,|$)/) || [''])[0]; if (w && Object.prototype.hasOwnProperty.call(A, w)) s = A[w] + s.slice(w.length); }
    s = s.replace(/(,[^"]*\bvce\(\s*)(?:ro|rob|robu|robus)(?=\s*\))/i, '$1robust').replace(/(,[^"]*\bvce\(\s*)(?:clu|clus|clust|cluste)(?=\s+\w)/i, '$1cluster');
    // build .154: graph twoway … is twoway …; sc is scatter, alone and inside twoway; la is label; vif, hettest … are the older forms of estat vif …, which Stata still runs; version 16: command is the command
    s = s.replace(/^vers(i|io|ion)?\s+[\d.]+\s*:\s*(?=\S)/i, '').replace(/^gr(aph|ap|a)?\s+(?=(tw|two|twow|twowa|twoway)\b)/i, '').replace(/^sc(a|at|att|atte)?\s+(?=\S)/i, 'scatter ').replace(/^la(b|be)?\s+(?=\S)/, 'label ').replace(/^label\s+de\s+(?=\S)/, 'label define ').replace(/^(vif|hettest|ovtest|imtest|szroeter|dwstat|bgodfrey|archlm|durbina)\b/, (q, w) => 'estat ' + (w === 'dwstat' ? 'dwatson' : w === 'durbina' ? 'durbinalt' : w)); if (/^(tw|two|twow|twowa|twoway)\b/i.test(s)) s = s.replace(/((?:^\w+|\(|\|\|)\s*)sc(a|at|att|atte)?\s+/gi, '$1scatter ');
    // scatter y x, options || lfit y x is twoway (scatter y x, options) (lfit y x): the options hid the plots after them
    if (/\|\|/.test(s) && /^(tw|two|twow|twowa|twoway|scatter|line|lfit|connected)\b/i.test(s)) { const b = s.replace(/^(tw|two|twow|twowa|twoway)\s+/i, ''), P = ['']; let q = false, d = 0;
      for (let i = 0; i < b.length; i++) { const ch = b[i]; if (ch === '"') q = !q; else if (!q && ch === '(') d++; else if (!q && ch === ')') d--; if (!q && !d && ch === '|' && b[i + 1] === '|') { P.push(''); i++; continue; } P[P.length - 1] += ch; }
      const T = P.map(x => x.trim()).filter(Boolean), g = T.length > 1 && T[T.length - 1][0] === ',' ? T.pop() : ''; if (T.length > 1 && !T.some(x => /^[(,]/.test(x))) s = 'twoway ' + T.map(x => '(' + x + ')').join(' ') + g; }
    if (/^if\s/i.test(s) || /^else\b/i.test(s)) {   // if exp command, else command, on one line
      const el = /^else\b/i.test(s); if (el && !prevIf) return this.cqErr(typed0, 'invalid syntax\n(else goes right after an if)', then); let rest = el ? s.replace(/^else\s*/i, '') : s;
      if (el && prevIf.ran) { this._cqIf = prevIf; this.cpNote(typed0, '', 'note'); fin(); return true; }
      if (/^if\s/i.test(rest)) { const c = this.cqIfSplit(rest.replace(/^if\s+/i, '')); if (c.err) return this.cqErr(typed0, c.err, then); if (!c.yes) { this._cqIf = { ran: false }; this.cpNote(typed0, '', 'note'); fin(); return true; } rest = c.cmd; }
      if (!rest.trim()) return this.cqErr(typed0, 'invalid syntax', then); this.cpNote(typed0, '', 'note'); this.cpRun(rest, () => { this._cqIf = { ran: true }; fin(); }, true); return true;
    }
    if ((m = s.match(/^(local|loca|loc|global|globa|glob|glo|gl)\s+(\+\+|--)\s*([\p{L}\p{M}\p{N}_]+)\s*$/iu))) { const st = /^g/i.test(m[1]) ? this.cqStore('G') : this.cqStore('L'); st[m[3]] = String((Number(st[m[3]]) || 0) + (m[2] === '++' ? 1 : -1)); this.cpNote(s, '', 'note'); fin(); return true; }
    if ((m = s.match(/^(local|loca|loc|global|globa|glob|glo|gl)\s+([\p{L}\p{M}\p{N}_]+)\s*(=|:)?\s*([\s\S]*)$/iu))) {
      const st = /^g/i.test(m[1]) ? this.cqStore('G') : this.cqStore('L'); let v = m[4];
      if (m[3] === '=') { const r = this.cqEval(v); if (r.err) return this.cqErr(s, r.err, then); v = this.cqMac(r); }
      else if (m[3] === ':') { try { v = this.exMacFn(v.trim()); } catch (e) { return this.cqErr(s, String(e && e.message || e), then); } }
      else { v = v.trim(); const q = v.match(/^`"([\s\S]*)"'$/) || (v.match(/^"([^"]*)"$/)); if (q) v = q[1]; }
      st[m[2]] = v; this.cpNote(s, '', 'note'); fin(); return true;
    }
    if ((m = s.match(/^token(?:ize|iz|i)?\b\s*([\s\S]*)$/i))) { const L = this.cqStore('L'), W = this.exWords(m[1].replace(/,.*$/, '')); if (/,/.test(m[1])) return this.cqErr(s, 'tokenize, parse() is not available here. Nothing was run.', then); for (const k of Object.keys(L)) if (/^\d+$/.test(k)) delete L[k]; const one = W.length === 1 ? this.exWords(W[0]) : W; one.forEach((w, i) => { L[i + 1] = w; }); this.cpNote(s, '', 'note'); fin(); return true; }
    if ((m = s.match(/^temp(var|name)\s+(.+)$/i))) { const L = this.cqStore('L'); for (const n of m[2].trim().split(/\s+/)) L[n] = '__' + String(this._cqTmp = (this._cqTmp || 0) + 1).padStart(6, '0'); this.cpNote(s, '', 'note'); fin(); return true; }
    if ((m = s.match(/^contin(?:u|ue)?\s*(,\s*break)?\s*$/i))) { if (!this._cqInLoop) return this.cqErr(s, 'continue is used inside foreach, forvalues and while', then); this._cqCont = m[1] ? 'break' : 'next'; fin(); return true; }
    if (/^exit\b/i.test(s)) { if (/^exit\s*,?\s*(clear|STATA)?/i.test(s) && (this._cpBatch || this._cqInLoop)) this._cqExit = true; this.cpNote(s, '', 'note'); fin(); return true; }
    if ((m = s.match(/^(?:sca|scal|scala|scalar)\s+(?!(?:list|li|dir|drop)\b)(?:def(?:i|in|ine)?\s+)?([A-Za-z_]\w*)\s*=\s*(.+)$/i))) {
      const r = this.cqEval(m[2]); if (r.err) return this.cqErr(s, r.err, then);
      this.cqStore('S')[m[1]] = r.str !== undefined ? r.str : r.v; this.cpNote(s, '', 'note'); fin(); return true;
    }
    if ((m = s.match(/^(sca(?:l|la|lar)?|ma(?:c|cr|cro)?)\s+(list|li|dir|drop)\b\s*(.*)$/i))) {
      const sc = /^s/i.test(m[1]), st = sc ? this.cqStore('S') : null, G = this.cqStore('G'), L = this.cqStore('L'), names = m[3].trim().split(/\s+/).filter(Boolean);
      if (/^drop$/i.test(m[2])) { const all = !names.length || names.includes('_all'); for (const o of sc ? [st] : [G, L]) for (const k of Object.keys(o)) if (all || (o === L ? names.includes('_' + k) : names.includes(k))) delete o[k]; this.cpNote(s, '', 'note'); fin(); return true; }
      const text = sc ? Object.keys(st).filter(k => !names.length || names.includes(k)).reverse().map(k => k.padStart(10) + ' = ' + (typeof st[k] === 'number' ? this.cqNum(st[k]).padStart(10) : st[k])).join('\n')
        : [...Object.keys(G).map(k => (k + ':').padEnd(16) + G[k]), ...Object.keys(L).map(k => ('_' + k + ':').padEnd(16) + L[k])].join('\n');
      this.cqPrint(s, text); fin(); return true;
    }
    if ((m = s.match(/^(di|dis|disp|displ|displa|display)(?:\s+([\s\S]*))?$/i))) {
      const pre = this._cqDispBuf || ''; this._cqDispBuf = ''; const r = m[2] ? this.cqDisplay(m[2]) : { text: '' }; if (r.err) return this.cqErr(s, r.err, then);
      if (r.more) { this._cqDispBuf = pre + r.text; fin(); return true; }   // _continue: the next display goes on with this line
      this.cqPrint(s, pre + r.text, 'cat(' + JSON.stringify(pre + r.text) + ')'); fin(); return true;
    }
    if (this._cqDispBuf) { const b = this._cqDispBuf; this._cqDispBuf = ''; this.cqPrint('display', b); }
    if (/^conf(i|ir|irm)?\s/i.test(s)) { let r; try { r = this._raw || /^\w+\s+(integer\s+)?n/i.test(s) ? this.exConfirm(s) : 'no variables defined'; } catch (e) { r = String(e && e.message || e); } if (typeof r === 'string') return this.cqErr(s, r, then); fin(); return true; }
    // build .150: power and ciwidth need no data (src/console-power.js)
    if (this.cwRun && /^(power|ciwidth)(\s|,|$)/i.test(s)) return this.cwRun(s, then);
    if ((m = s.match(/^(quietly|quietl|quiet|quie|qui|capture|captur|captu|capt|cap|noisily|noisil|noisi|nois|noi)\s*:?\s+([\s\S]+)$/i))) {
      const kind = /^q/i.test(m[1]) ? 'q' : /^c/i.test(m[1]) ? 'c' : 'n'; let inner = m[2], noisy = false, mm;
      // build .154: noisily inside quietly { } or capture { }: what it prints stays in the log (cqMuted keeps the entries marked noi)
      if (kind === 'n') { if (!(this._cqMute > 0)) return inner; const L0 = this.state.conLog.length, q0 = this._cqQuiet, m0 = this._cqMute; this._cqQuiet = 0; this._cqMute = 0; this.cpRun(inner, () => { this._cqQuiet = q0; this._cqMute = m0; this.setState(S => ({ conLog: S.conLog.map((d, i) => i >= L0 && !d.noi ? Object.assign({}, d, { noi: true }) : d) })); fin(); }, true); return true; }
      if (kind === 'c' && (mm = inner.match(/^(noisily|noisil|noisi|nois|noi)\s*:?\s+([\s\S]+)$/i))) { noisy = true; inner = mm[2]; }
      this.cqMuted(kind, noisy, s, cb => this.cpRun(inner, cb, true), fin); return true;
    }
    if ((m = s.match(/^(by|bys|byso|bysor|bysort)\s+([^:]+?)\s*:\s*([\s\S]+)$/i))) {
      const inner = m[3].trim(); let H; try { if (!this._raw) throw new Error('no variables defined'); if (this.exParts(inner).inr) throw new Error("'in' may not be combined with 'by'"); H = this.exByHead(m[2], /^bys/i.test(m[1])); } catch (e) { return this.cqErr(s, String(e && e.message || e), then); }
      // build .153: generate, replace, egen, assert and drop / keep if work within the groups in one pass: _n, _N, x[1] and
      // x[_n-1] are the group's, in the data's order
      if (this.exByOne(inner)) { let t; try { this._byCtx = this.exByCtx(H.vars); t = this.cqInline(inner); } catch (e) { this._byCtx = null; return this.cqErr(s, String(e && e.message || e), then); } this._byNext = { ctx: this._byCtx, shown: s }; this._byCtx = null; this._cqShown = null; return t; }
      if (/^(by|bys|bysort|quietly|qui|capture|cap)\b/i.test(inner)) return this.cqErr(s, 'by … : ' + inner.split(/\s/)[0] + ' cannot be nested here', then);
      if (/^(sort|gsort|order|merge|append|reshape|collapse|preserve|restore|recode|encode|decode|destring|tostring|rename|label|format|set|tsset|xtset|hausman|xttest0|xtile|replace|isid)\b/i.test(inner)) return this.cqErr(s, inner.split(/\s/)[0] + ' may not be combined with by', then);
      const C = this.exByCtx(H.vars), raw = this._raw, cols = H.vars.map(v => raw.cols[raw.names.indexOf(v)]); const groups = C.size.map(() => []); for (const r of C.rows) groups[C.gid[r]].push(r);
      if (groups.length > 60) return this.cqErr(s, 'by … : ' + groups.length + ' groups — too many to print one by one here (60 at most); use tabstat …, by() or table', then);
      // build .132: ci's total option (by only) adds the combined sample after the groups, as Stata ("-> Total"); the group
      // rule spans the 80-column line as Stata's {hline} in a log, the Total one 79 dashes as Stata prints it
      let body = inner, total = false; { const tm = inner.match(/^(ci|cii)\b([^,]*),(.*)$/i); if (tm && /(^|\s)total(\s|$)/i.test(tm[3])) { total = true; const rest = tm[3].replace(/(^|\s)total(?=\s|$)/i, ' ').trim(); body = tm[1] + tm[2] + (rest ? ', ' + rest : ''); } }
      this.cpNote(s, '', 'note'); let i = 0;
      const next = () => { const e0 = this._cqErrN || 0; this._grpPos = null; if (i >= groups.length) { if (!total) return fin(); total = false; this.cpNote('', '-'.repeat(79) + '\n-> Total', 'note'); return this.cpRun(body, () => this.cpTick(fin), true); } const rows = groups[i++], r0 = rows[0], pos = new Int32Array(raw.n); rows.forEach((r, k) => { pos[r] = k + 1; }); this._grpPos = { N: rows.length, idx: rows, pos };
        const val = cols.map(c => { const x = c.a[r0]; return c.k === 'n' ? (Number.isFinite(x) ? x : { m: c.x ? c.x[r0] : 0 }) : x == null ? '' : String(x); });
        this.cpNote('', '-'.repeat(80) + '\n-> ' + H.vars.map((v, j) => v + ' = ' + (val[j] && val[j].m !== undefined ? this.cqXText(v, val[j].m) : this.cqValText(v, val[j]))).join(', '), 'note');
        this.cpRun(this.cqAddIf(body, H.vars.map((v, j) => val[j] && val[j].m !== undefined ? v + ' == .' + (val[j].m ? String.fromCharCode(96 + val[j].m) : '') : this.cqCondFor(v, val[j])).join(' & ')), () => this.cpTick(() => { if ((this._cqErrN || 0) > e0 && !H.rc0) { this._grpPos = null; return fin(); } next(); }), true); };
      next(); return true;
    }
    // housekeeping that changes nothing here
    if ((m = s.match(/^set\s+type\s+(byte|int|long|float|double)\b/i))) { this._cqType = m[1].toLowerCase(); this.cpNote(s, '', 'note'); fin(); return true; }   // build .153: generate's default type
    if (/^set\s+(more|linesize|varabbrev|rmsg|trace|tracedepth|matsize|maxvar|scheme|graphics|output|showbaselevels|showemptycells|cformat|pformat|sformat|emptycells|fvlabel|dp|autotabgraphs|niceness|max_memory|segmentsize|charset|locale_ui)\b/i.test(s) || /^(version|vers)\s+[\d.]+\s*$/i.test(s) || /^(pause|discard|timer\s+(clear|on|off)\b.*|program\s+drop\b.*|macro\s+shift|creturn\s+list|query\b.*)\s*$/i.test(s)) { this.cpNote(s, '', 'note'); fin(); return true; }
    if ((m = s.match(/^set\s+seed\s+(\d+)\s*$/i))) { this._cqSeed = +m[1]; this._cqRng = +m[1] >>> 0; this._ckR = null; this.cpNote(s, '', 'note'); fin(); return true; }
    // build .154: the set-up lines of a do-file that have nothing to do in a browser are noted and the do-file goes on; saving a graph too
    if (/^set\s+(logtype|mem|memory|virtual|processors|adosize|maxiter|iterlog|reventries|scrollbufsize|pagesize|update_\w+|showomitted|coeftabresults|lstretch|revkeyboard|doublebuffer|smoothfonts|copycolor|printcolor|matastrict|searchdefault|notifyuser|playsnd|haverdir|locale_functions)\b/i.test(s) || /^(sleep\s+\d+|more|beep|window\s+manage\s.*|(matrix|matri|matr|mat|mata)\s+(drop\s+_all|clear)|gr(aph|ap|a)?\s+(close|drop|display|set|dir|describe)\b.*)\s*$/i.test(s)) { this.cpNote(s, '', 'note'); fin(); return true; }
    if (/^(cd|chdir|pwd|mkdir|rmdir|ls|dir)\b/i.test(s)) { this.cpNote(s, 'note: folders are not used here — data are opened with File → Open another dataset', 'note'); fin(); return true; }
    if (/^(ssc|adopath|net|ado|update|which|findit)\b/i.test(s)) { this.cpNote(s, 'note: packages cannot be installed here; this line is left out', 'note'); fin(); return true; }
    if ((m = s.match(/^gr(?:aph|ap|a)?\s+(export|save)\b/i))) { this.cpNote(s, 'note: a command does not write a graph to a file here — the Plots pane keeps every graph, and its Download menu saves the one shown as PNG or SVG', 'note'); fin(); return true; }
    if ((m = s.match(/^gr(?:aph|ap|a)?\s+(combine|use)\b/i))) return this.cqErr(s, 'graph ' + m[1].toLowerCase() + ' is not available here: each graph is kept on its own in the Plots pane. Nothing was drawn.', then);
    if (/^#\s*d(e|el|eli|elim|elimi|elimit)?\b/i.test(s)) return this.cqErr(s, '#delimit works in a do-file (the do-file box), not on a line typed alone', then);
    if (/^(log|cmdlog)\s+(using|close|off|on|query)\b/i.test(s)) { this.cpNote(s, /close|off|query/i.test(s) ? '' : 'note: the console keeps the whole session — Save log (.log) and Save do-file (.do) above save it', 'note'); fin(); return true; }
    if (/^clear\s+(results|matrix|mata|programs|ado|rngstream|frames|collect)\s*$/i.test(s)) { this.cpNote(s, '', 'note'); fin(); return true; }
    // build .154: the first lines of a do-file, clear all and the use, sysuse or import of the file that is open, are noted and the
    // do-file goes on with the data as they are; a do-file that makes its own data after clear is stopped, not mixed with them
    if (this._cpBatch) {
      if (/^clear(\s+(all|\*))?\s*$/i.test(s)) { this._cpCleared = true; this.cpNote(s, 'note: the open data stay — the calculator works on the dataset opened with File → Open another dataset', 'note'); fin(); return true; }
      const f = this.cpOpenName(s); if (f) { this._cpCleared = false; this.cpNote(s, 'note: ' + f + ' is open already and is used as it is now', 'note'); fin(); return true; }
      if (this._cpCleared && /^(set\s+obs|input)\b/i.test(s)) return this.cqErr(s, 'this do-file makes a new dataset, and clear does not empty the open one here: open a small file of your own first (File → Open another dataset), then run the do-file from this line', then);
    }
    if (/^clear(\s+all)?\s*$/i.test(s)) return this.cqErr(s, 'clear would remove the data from the calculator — open another file with File ▸ Open, or use Clear above to clear the console', then);
    const typed = s; try { s = this.cqInline(this.cqInRange(this.cqWild(s))); } catch (e) { return this.cqErr(typed, String(e && e.message || e), then); } this._cqShown = s === typed ? null : [s, typed]; return s;
  }
  // the name of the open file when a line (use, sysuse, webuse, insheet, import) opens that same file, whatever its folder; else ''
  cpOpenName(s) {
    const m = /^(?:use|sysuse|webuse|insheet|import\s+(?:delimited|delimite|delimit|delimi|delim|excel|spss|sas))\b\s*([\s\S]*)$/i.exec(s), open = String(this.state.fileName || ''); if (!m || !open) return ''; const ci = this.cxTopComma(m[1]), r = (ci >= 0 ? m[1].slice(0, ci) : m[1]).trim(), q = /"([^"]+)"\s*$/.exec(r);
    const u = /(^|\s)using\s+/i.exec(r), before = q ? r.slice(0, q.index).replace(/(^|\s)using\s*$/i, '').trim() : u ? r.slice(0, u.index).trim() : '', nm = q ? q[1] : u ? r.slice(u.index + u[0].length).trim() : r; if (before || (!q && /\s/.test(nm))) return '';
    const base = t => t.split(/[\\/]/).pop().replace(/\.[A-Za-z0-9]{1,8}$/, '').toLowerCase(); return base(nm) && base(nm) === base(open) ? open : '';
  }
  // build .154: what to do about a command the console does not have: the nearest command it has, for a typing error, for the
  // commands of packages (esttab, outreg2, asdoc) and for the ones courses use most
  cqNoCmd(v0) {
    const v = String(v0 || '').toLowerCase().replace(/:$/, ''), xh = this.xtNoCmd ? this.xtNoCmd(v) : ''; if (xh) return '(' + xh + ')';   // build .155: the panel commands (src/console-xt.js)
    const H = [
      [/^predictnl$/, 'predict yhat  and  predict se, stdp  save the prediction and its standard error;  nlcom  has functions of the coefficients'],
      [/^compare$/, 'count if x != y  counts the rows where the two differ,  summarize x y  shows both'], [/^(distinct|unique)$/, 'codebook x, compact  shows how many different values x has'], [/^(mdesc|misschk|missings|nmissing)$/, 'misstable summarize  counts the missing values'],
      [/^carryforward$/, 'bysort id (year): replace x = x[_n-1] if missing(x)'], [/^winsor2?$/, 'summarize x, detail  and then  replace x = r(p99) if x > r(p99) & !missing(x)'], [/^fillin$/, 'after  xtset id year ,  tsfill, full  adds a row for every missing period of every panel'], [/^center$/, 'egen m = mean(x), by(id)  and  gen cx = x - m'],
      [/^(est(tab|out|post)|eststo|outreg2?|modelsummary|etable|collect)$/, 'here:  estimates store m1  after each model, then  estimates table m1 m2, b(%9.3f) se stats(N r2)'],
      [/^(asdoc|tab2xl|tabout|putexcel|putdocx|putpdf|dyndoc|dyntext|markstat|translate)$/, 'tables leave the console with the Copy and Save log buttons above it'],
      [/^(cs|cc|csi|cci|mhodds|tabodds|binreg)$/, 'logistic y x  gives the odds ratio;  tabulate x y, row chi2 exact  the two risks and the tests'],
      [/^(xtcloglog|xttobit|xtintreg|xtmlogit|xtologit|xtoprobit)$/, 'the panel models of a limited outcome here are xtlogit, xtprobit, xtpoisson, clogit and xtgee (after  xtset id year)'], [/^jb$/, 'swilk x  and  sktest x  test normality'],
      [/^sampsi$/, 'power twomeans m1 m2, sd(#)  or  power twoproportions p1 p2'], [/^cstat$/, 'lroc  draws the ROC curve of the last model and prints its area;  lsens  and  estat classification  have the sensitivity and specificity'], [/^(reghdfe|areg2)$/, 'areg y x, absorb(group)  or  xtreg y x, fe'], [/^ivreg2?$/, 'ivregress 2sls y x (z = w1 w2)  fits the model with instruments;  estat firststage, estat endogenous  and  estat overid  test them'], [/^(ivreghdfe|ivpoisson|treatreg|etregress|reg3)$/, 'the models with instruments here are ivregress, ivprobit and ivtobit:  ivregress 2sls y x (z = w1 w2)'], [/^(meprobit|meologit|meoprobit|mecloglog)$/, 'the multilevel models here are mixed, melogit, mepoisson and menbreg'], [/^xtnbreg$/, 'xtpoisson y x, re  has a gamma random effect for the overdispersion;  xtpoisson y x, fe vce(robust)  the fixed-effects model with robust standard errors'], [/^(sq|bsq|iq)reg$/, 'qreg y x, quantile(.25)  fits one quantile at a time'], [/^stpower$/, 'power  has the comparisons of means, proportions and correlations'],
      [/^(input|infile|infix|insobs)$/, 'type the data in a spreadsheet or a text file and open it with File → Open another dataset'], [/^(program|args|syntax|end|mata|ado)$/, 'programs cannot be defined here; foreach and forvalues loops can'], [/^(do|run|include)$/, 'paste the lines of the do-file into the do-file box'],
      [/^tempfile$/, 'files cannot be kept for later here; preserve … restore and  egen m = mean(x), by(group)  do what most do-files need them for'], [/^xi$/, 'xi: is not needed: write i.x in the command itself'], [/^statsby$/, 'bysort group: command  prints the results of each group'], [/^screeplot$/, 'pca  and  factor  list the eigenvalues'], [/^(inspect|summtab|table1|table1_mc|baselinetable)$/, 'summarize, codebook and  tabstat x y, by(group) stat(mean sd n)']].find(h => h[0].test(v));
    let t = H ? H[1] : ''; const real = /^(biprobit|hetprobit|intreg|cnsreg|eivreg|mprobit|scobit|sdtesti|hausman|pperron|varsoc|vargranger|xtdescribe|stdescribe|ztest|ztesti|stsum|stir|strate|stcurve|xtsum|xttab|matrix|contrast|manova|pcorr|partcorr|mvtest|hotelling|robvar|symplot|spineplot|compare|sampsi)$/;
    // build .154: a command that Stata does have is no typing error (ivregress was answered with regress)
    const more = /^(blogit|bstat|cmclogit|dfactor|eregress|etpoisson|eprobit|exlogistic|expoisson|gnbreg|gsem|loneway|nestreg|nlogit|npregress|pkcollapse|rologit|rreg|scatteri|slogit|spregress|stcrreg|stem|sureg|tsrtest|xcorr|xtregar|zioprobit|makespline|cvplot|coefpath|bicplot|probitfe|logitfe|stsplit|tsfill|tsappend|xtgls|xtpcse)$/;
    if (!t && v.length > 3 && /^[a-z]+$/.test(v) && !real.test(v) && !more.test(v)) {
      const W = [...new Set([...this.cpVerbs().map(x => x.split(/[\s:]/)[0]), 'reg', 'corr', 'tab', 'gen', 'sum', 'list', 'sort', 'label'])], D = (a, b) => { const M = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) M[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { M[i][j] = Math.min(M[i - 1][j] + 1, M[i][j - 1] + 1, M[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) M[i][j] = Math.min(M[i][j], M[i - 2][j - 2] + 1); } return M[a.length][b.length]; };
      const best = W.map(w => [D(v, w), w]).filter(q => q[0] <= (v.length > 6 ? 2 : 1)).sort((a, b) => a[0] - b[0] || b[1].length - a[1].length)[0]; if (best) t = 'did you mean  ' + best[1] + ' ?';
    }
    return '(' + (t || 'this calculator does not run it; type help for the commands it has') + ')';
  }
  // a missing by-value as its heading shows it: . or .a, or its value label
  cqXText(v, k) { const m = k && this._raw.vlabs && this._raw.vlabs[v]; return m && m.has(2147483621 + k) ? m.get(2147483621 + k) : '.' + (k ? String.fromCharCode(96 + k) : ''); }
  // quietly / capture around a command or a block: what it printed is taken back; capture keeps the error's code in _rc
  // (build .153: Stata's code, 110, 111, 109 …; it was 198 for every error)
  cqMuted(kind, noisy, shown, run, fin) {
    const n0 = this.state.conLog.length, e0 = (this.state.cpErrs || []).length, k0 = this._cqErrN || 0, rid = this._cpRunId, rtx = this._cpRunText; if (kind === 'q') this._cqQuiet = (this._cqQuiet || 0) + 1; if (kind === 'c') this._cqRc = 0; this._cqMute = (this._cqMute || 0) + 1;
    run(() => {
      this._cqMute--; const noi = l => l.slice(n0).filter(d => d.noi); if (kind === 'q') this._cqQuiet--; if (kind === 'c') this._cqDispBuf = '';
      const S = this.state, base = (S.cpErrs || []).slice(0, e0), added = (S.cpErrs || []).slice(e0), errs = added.filter(e => e.kind === 'err'), patch = {}, echo = { at: n0, cmd: shown, msg: '', kind: 'note', run: rid, typed: rtx };
      if (kind === 'q' || !noisy) { const r = this.crQuiet(S.conLog.slice(n0).filter(d => !d.noi), added); if (r) echo.r = r; }   // build .158: what it does to the data and the models, for the R script
      if (kind === 'c') { this._cqRc = errs.length ? this._cqRc || this.exRc(errs[0].msg) : 0; this._cqErrN = k0; }
      if (kind === 'q') { patch.conLog = [...S.conLog.slice(0, n0), ...noi(S.conLog)]; patch.cpErrs = [...base, echo, ...errs.map(e => Object.assign({}, e, { at: n0 }))]; }
      else if (!noisy) { patch.conLog = [...S.conLog.slice(0, n0), ...noi(S.conLog)]; patch.cpErrs = [...base, echo]; }
      else patch.cpErrs = [...base, echo, ...added.filter(e => e.kind === 'err' || e.cmd === '').map(e => e.kind === 'err' ? Object.assign({}, e, { kind: 'caught' }) : e)];
      if (kind === 'c' && noisy && this._cqMute > 0) patch.conLog = S.conLog.map((d, i) => i >= n0 && !d.noi ? Object.assign({}, d, { noi: true }) : d);
      this.setState(patch, fin);
    });
  }
  // the condition of an if that has its command on the same line: the shortest start that reads as an expression and is
  // followed by a word
  cqIfSplit(t) {
    let d = 0, q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (ch === '"') { q = !q; continue; } if (q) continue; if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; else if (!d && /\s/.test(ch) && /^\s+[A-Za-z]/.test(t.slice(i)) && !/[-+*\/^&|=<>!~]\s*$/.test(t.slice(0, i))) { const c = this.cqTruth(t.slice(0, i)); return c.err ? c : { yes: c.yes, cmd: t.slice(i).trim() }; } }
    return { err: 'invalid syntax\n(if needs a command after its condition, or { and the commands on the next lines)' };
  }
  cqTruth(ex) { const r = this.cqEval(ex); if (r.err) return r; if (r.str !== undefined) return { err: 'type mismatch\n(the condition of an if must be a number)' }; return { yes: r.v !== 0 }; }
  // a closed block { … }: the loops, if / else, while and quietly / capture blocks. The first error in it stops it, as in Stata
  cqBlockRun(lines, then) {
    const head = lines[0], fin = () => { if (then) then(); }; if (/^for/i.test(head)) return this.cqLoopRun(lines, then);
    const body = lines.slice(1, -1), last = lines[lines.length - 1].replace(/\}\s*$/, '').trim(); if (last) body.push(last); const cond = head.replace(/\{\s*$/, '').trim(), prev = this._cqIf; this._cqIf = null; let m;
    const echo = err => { this.cpNote(lines.join('\n'), err || '', err ? 'err' : 'note', lines.join('\n')); };
    const steps = done => { const e0 = this._cqErrN || 0; let li = 0; const step = () => { if (li >= body.length || (this._cqErrN || 0) > e0 || this._cqCont || this._cqExit) { if (this._cqLoop) this.cqLoopCancel(''); return done(); } const l = body[li++].trim(); if (!l) return step(); this.cpRun(l, () => this.cpTick(step), true); }; step(); };
    if (/^(if|else)\b/i.test(cond)) {
      let c = cond; if (/^else\b/i.test(c)) { if (!prev) { echo('invalid syntax\n(else goes right after an if)'); return fin(); } c = c.replace(/^else\s*/i, ''); if (prev.ran) { echo(); this._cqIf = prev; return fin(); } }
      if (c) { let t; try { t = this.cqTruth(this.cqExpand(c.replace(/^if\s*/i, ''))); } catch (e) { t = { err: String(e && e.message || e) }; } if (t.err) { echo(t.err); return fin(); } if (!t.yes) { echo(); this._cqIf = { ran: false }; return fin(); } }
      echo(); return steps(() => { this._cqIf = { ran: true }; fin(); });
    }
    if (/^while\b/i.test(cond)) {
      const ex = cond.replace(/^while\s*/i, ''); echo(); let n = 0; const was = this._cqInLoop; this._cqInLoop = true; const end = () => { this._cqInLoop = was; this._cqCont = ''; fin(); };
      const iter = () => { if (this._cqExit) return end(); let t; try { t = this.cqTruth(this.cqExpand(ex)); } catch (e) { t = { err: String(e && e.message || e) }; } if (t.err) { this.cpNote('', t.err, 'err'); return end(); } if (!t.yes) return end();
        if ((n += Math.max(1, body.length)) > 3000) { this.cpNote('', 'this while loop has run 3,000 commands and its condition is still true: stopped here', 'err'); return end(); } const e0 = this._cqErrN || 0;
        steps(() => { const c = this._cqCont; this._cqCont = ''; if ((this._cqErrN || 0) > e0 || c === 'break') return end(); this.cpTick(iter); }); };
      return iter();
    }
    if ((m = cond.match(/^(quietly|quietl|quiet|quie|qui|capture|captur|captu|capt|cap|noisily|noisil|noisi|nois|noi)(?:\s+(noisily|noisil|noisi|nois|noi))?\s*:?$/i))) { if (/^n/i.test(m[1])) { echo(); return steps(fin); } this.cqMuted(/^q/i.test(m[1]) ? 'q' : 'c', !!m[2], lines.join('\n'), steps, fin); return; }
    echo('invalid syntax'); fin();
  }
  // build .151: in 1/20, in f/10, in -5/l after a command that reads if: the range becomes a condition on _n (generate,
  // replace, list and the commands after a model read in themselves)
  cqInRange(s) {
    const raw = this._raw; if (!raw || !/\sin\s/i.test(s)) return s;
    if (!/^(su|sum|summ|summa|summar|summari|summariz|summarize|mean|total|ta|tab|tabu|tabul|tabula|tabulat|tabulate|tab1|tab2|tabstat|table|count|keep|drop|pwcorr|cor|corr|correlate|spearman|ttest|oneway|anova|ranksum|signrank|kwallis|regress|reg|logit|logistic|probit|ologit|oprobit|poisson|nbreg|mlogit|qreg|glm|egen|histogram|hist|scatter|kdensity|codebook|ci|proportion|swilk|sdtest|sktest|centile|signtest|median|esize|contract|cloglog|truncreg|zip|zinb|ivprobit|ivtobit|tobit|ivregress)\b/i.test(s)) return s;
    let i = 0, d = 0, q = false, at = null, end = s.length; for (; i < s.length; i++) { const ch = s[i]; if (ch === '"') { q = !q; continue; } if (q) continue; if (ch === '(' || ch === '[') { if (ch === '[' && d === 0 && /\s$/.test(s.slice(0, i))) { end = Math.min(end, i); } d++; } else if (ch === ')' || ch === ']') d--; else if (d === 0 && ch === ',') { end = Math.min(end, i); break; }
      if (!at && d === 0 && /\s/.test(ch)) { const m = s.slice(i).match(/^\s+in\s+(-?\d+|f|l)(?:\s*\/\s*(-?\d+|f|l))?(?=\s|,|$)/i); if (m) at = { i, m }; } }
    if (!at) return s; const N = this.obsN(), num = x => /^f$/i.test(x) ? 1 : /^l$/i.test(x) ? N : +x < 0 ? N + 1 + +x : +x, a = num(at.m[1]), b = at.m[2] ? num(at.m[2]) : a;
    const cond = a === b ? '_n == ' + a : '_n >= ' + a + ' & _n <= ' + b, cut = s.slice(0, at.i) + ' '.repeat(at.m[0].length) + s.slice(at.i + at.m[0].length), head = cut.slice(0, end).trimEnd(), rest = cut.slice(end), im = head.match(/^([\s\S]*?\sif\s+)([\s\S]+)$/i);
    return (im ? im[1] + '(' + im[2].trim() + ') & ' + cond : head.replace(/\s{2,}/g, ' ') + ' if ' + cond) + (rest.startsWith(',') ? '' : rest ? ' ' : '') + rest;
  }
  // foreach / forvalues: the body runs once per value, with the loop's local set; nested loops run when reached
  cqLoopRun(lines, then) {
    const fin = () => { if (then) then(); }, head = lines[0], body = lines.slice(1, -1), last = lines[lines.length - 1].replace(/\}\s*$/, '').trim();
    if (last) body.push(last);
    const echo = [head, ...body.map((l, i) => '  ' + (i + 2) + '. ' + l), '  ' + (body.length + 2) + '. }'].join('\n');
    let m, name, vals;
    try {
      if ((m = head.match(/^foreach\s+([\p{L}_][\p{L}\p{M}\p{N}_]*)\s+(in|of\s+(varlist|varl|newlist|newl|numlist|numl|local|loc|global|glo))\s+([\s\S]*?)\s*\{\s*$/iu))) {
        name = m[1]; const how = (m[3] || 'in').toLowerCase(), list = this.cqExpand(m[4]).trim();
        if (how === 'in' || /^newl/.test(how)) vals = (list.match(/"[^"]*"|\S+/g) || []).map(x => x.replace(/^"|"$/g, ''));
        else if (/^varl/.test(how)) { const L = this.cxVarlist(list); if (L.bad.length) throw new Error(this.cxMissing(L.bad[0])); vals = L.vars.map(v => this.cxImpName(v)); }
        else if (/^numl/.test(how)) vals = this.cqNumlist(list);
        else { const st = /^loc/.test(how) ? this.cqStore('L') : this.cqStore('G'); vals = String(st[list] || '').match(/"[^"]*"|\S+/g) || []; vals = vals.map(x => x.replace(/^"|"$/g, '')); }
      } else if ((m = head.match(/^forv(?:a|al|alu|alue|alues)?\s+([A-Za-z_]\w*)\s*=\s*([\s\S]*?)\s*\{\s*$/i))) { name = m[1]; vals = this.cqNumlist(this.cqExpand(m[2]), true); }
      else if (/^while\b/i.test(head)) throw new Error('while loops are not available here — use foreach or forvalues');
      else throw new Error('could not read the loop: use  foreach v of varlist a b c {   or   forvalues i = 1/5 {');
    } catch (e) { this.cpNote(echo, e.message, 'err'); return fin(); }
    if (vals.length * Math.max(1, body.length) > 600) { this.cpNote(echo, 'this loop would run ' + vals.length * body.length + ' commands — 600 at most here', 'err'); return fin(); }
    this.cpNote(echo, '', 'note', lines.join('\n')); const L = this.cqStore('L'), was = this._cqInLoop, e0 = this._cqErrN || 0; let vi = 0; this._cqInLoop = true;
    // build .153: the first error in the loop stops it, as in Stata; continue and continue, break; the loop's macro is gone after it
    const end = () => { if (this._cqLoop) this.cqLoopCancel(''); this._cqInLoop = was; this._cqCont = ''; delete L[name]; fin(); };
    const iter = () => {
      if (vi >= vals.length || this._cqExit) return end(); L[name] = vals[vi++]; let li = 0;
      const step = () => { if ((this._cqErrN || 0) > e0) return end(); if (this._cqCont === 'break') return end(); if (li >= body.length || this._cqCont || this._cqExit) { this._cqCont = ''; return this.cpTick(iter); } const l = body[li++]; if (!l.trim()) return step(); this.cpRun(l, () => this.cpTick(step), true); };
      step();
    };
    iter();
  }
  // an open loop is dropped (Esc in the command line, or a do-file that ends before its })
  cqLoopCancel(err) { const L = this._cqLoop; if (!L) return; this._cqLoop = null; this.setState({ cpLoopN: 0 }); this.cpNote(L.lines.join('\n'), err || '(loop cancelled — nothing ran)', err ? 'err' : 'note'); }
  cqNumlist(s, range) {
    // build .154: forvalues counts up from #1 to #2, zero times when #1 is larger ([P] forvalues); also #1 #t to #2 and #1 #t : #2
    if (range) { const N = '(-?(?:\\d+\\.?\\d*|\\.\\d+))', tt = String(s).trim().match(new RegExp('^' + N + '\\s+' + N + '\\s*(?:\\bto\\b|:)\\s*' + N + '$')); if (tt) s = tt[1] + '(' + (+tt[2] - +tt[1]) + ')' + tt[3]; else { const q = String(s).trim().match(new RegExp('^' + N + '\\s*/\\s*' + N + '$')); if (q && +q[1] > +q[2]) return []; } }
    const out = [], toks = String(s).trim().replace(/\s*\/\s*/g, '/').replace(/\s*\(\s*/g, '(').replace(/\s*\)\s*/g, ')').split(/\s+/).filter(Boolean);
    for (const t of toks) { let m;
      if ((m = t.match(/^(-?[\d.]+)\/(-?[\d.]+)$/))) { const a = +m[1], b = +m[2], st = a <= b ? 1 : -1; for (let x = a; st > 0 ? x <= b + 1e-9 : x >= b - 1e-9; x += st) out.push(+x.toFixed(10)); }
      else if ((m = t.match(/^(-?[\d.]+)\((-?[\d.]+)\)(-?[\d.]+)$/))) { const a = +m[1], d = +m[2], b = +m[3]; if (!d) throw new Error('invalid numlist'); for (let x = a; d > 0 ? x <= b + 1e-9 : x >= b - 1e-9; x += d) out.push(+x.toFixed(10)); }
      else if (/^-?[\d.]+$/.test(t)) out.push(+t); else throw new Error('invalid numlist: ' + t);
      if (out.length > 10000) throw new Error('numlist too long');
    }
    if (range && toks.length !== 1) throw new Error('forvalues takes one range: 1/5 or 1(2)9');
    return out.map(String);
  }
  // ---- commands read by the parser (console page and the command bar)
  cqRun(s) {
    const w0 = ((s.match(/^[a-z_]\w*/i) || [''])[0]).toLowerCase(), raw = this._raw;
    if (/^(tte|ttes|ttest)$/.test(w0) && raw) { let r = null, err = ''; try { r = this.cqTtest(s); } catch (e) { err = String(e && e.message || e); }
      if (r) this._cpR = r; if (this._cqQuiet > 0) { this.setState(r ? { mfCmdErr: '', mfCmdOk: '✓ ' + s } : { mfCmdErr: err, mfCmdOk: '' }); return true; } }   // build .151
    if (this.cdRun && this.cdRun(s, w0)) return true;   // build .145: preserve, restore, collapse, reshape, xtline, twoway line (src/console-data.js)
    if (this.ckRun && this.ckRun(s, w0)) return true;   // build .147: the refused Tests ▾ pages' commands (src/console-tests.js)
    if (/^(save|sav|saveold)$/.test(w0) || /^export\s+(delimited|delim|del)\b/i.test(s)) return this.cqSave(s, w0);   // build .133
    // build .133: list prints the rows, tabi tabulates typed counts, table …, statistic() as Stata 17
    if (/^(l|li|lis|list)$/.test(w0) && raw) return this.cqGuard(() => this.cqList(s));
    if (w0 === 'tabi') return this.cqGuard(() => this.cqTabi(s));
    if (this.tqRun && this.tqRun(s, w0)) return true;   // build .153: table, codebook, spearman, ktau, alpha (src/console-tables.js)
    const known = /^(recode|recod|reco|rec|lookfor|lookf|ds|levelsof|levelso|levels|isid|label|lab|labe|la|proportion|proportio|proporti|proport|propor|propo|prop|ci|cii|sdtest|swilk|egen|encode|decode|xtile|mvencode|conf|confi|confir|confirm|return|ereturn|preserve|restore|kdensity|kdens|graph|gr|order|sort|gsort|format|compress|notes|collapse|reshape|merge|append|qnorm|pnorm|set)$/;
    if (!known.test(w0) || /^[A-Za-z_][\w.]*\(/.test(s)) return false; // R calls (table(df$x)) are not Stata
    if (/^(label|lab|labe|la)$/.test(w0) && raw && !/^\w+\s+(list|li|lis|dir)\b/i.test(s)) return this.cqGuard(() => this.exLabelCmd(s));
    if (/^(sort|so|sor|gsort)$/.test(w0) && raw) return this.cqGuard(() => this.exSortCmd(s, w0 === 'gsort' ? w0 : 'sort'));   // build .153: sort, gsort and order do what they say
    if (/^(order|ord|orde|or)$/.test(w0) && raw) return this.cqGuard(() => this.exOrderCmd(s));
    if (w0 === 'mvencode' && raw) return this.cqGuard(() => this.exMvencode(s));
    if (/^conf(i|ir|irm)?$/.test(w0) && raw) return this.cqGuard(() => this.exConfirm(s));
    if (/^(graph|gr)$/.test(w0) && !/^\w+\s+pie\b/i.test(s)) return false;
    if (w0 === 'set' && !/^set\s+obs\b/i.test(s)) return false;
    const fail = msg => { this.setState({ mfCmdErr: msg, mfCmdOk: '' }); return true; };
    const ok = msg => { this.setState({ mfCmdErr: '', mfCmdOk: '✓ ' + (msg || s) }); return true; };
    try { return this.cqRunOne(s, w0, fail, ok); } catch (e) { return fail(String(e && e.message || e)); }
  }
  // build .133: save [filename] [, replace] downloads the data as a Stata .dta file (variable and value labels kept);
  // export delimited [using] filename downloads a CSV. The browser saves to Downloads, so replace changes nothing.
  cqSave(s, w0) {
    const fail = msg => { this.setState({ mfCmdErr: msg, mfCmdOk: '' }); return true; };
    if (!this._raw) return fail('no data in memory');
    const ci = this.cxTopComma ? this.cxTopComma(s) : s.indexOf(','), opt = ci >= 0 ? s.slice(ci + 1).trim() : '', body = (ci >= 0 ? s.slice(0, ci) : s).trim();
    const csv = /^export/i.test(body), name = body.replace(csv ? /^export\s+\w+\s*(using\s+)?/i : /^\w+\s*/, '').trim();
    if (/\s/.test(name.replace(/^"[^"]*"$/, 'x'))) return fail('invalid file specification — put a file name with spaces in quotes');
    const bad = opt.split(/\s+/).filter(Boolean).find(o => !/^(replace|replac|repla|repl|nolabel|nol|version\(\d+\)|nolab)$/i.test(o)); if (bad) return fail('option ' + bad + ' not allowed');
    // build .154: the file has the observations in memory (what drop and keep left), in their order; every row of the file was written
    let fname; const used = this.state.flt && this.state.flt.on ? Array.from(this.exRows()) : false;
    if (csv) fname = this.saveCsv(false, name || '', used);
    else fname = this.saveDta(false, used, name || '');
    this.pushLog({ t: 'stata', stata: s, r: csv ? 'write.csv(df, ' + JSON.stringify(fname) + ', row.names = FALSE)' : 'haven::write_dta(df, ' + JSON.stringify(fname) + ')', tbl: 'file ' + fname + ' saved\n(your browser puts it in its Downloads folder)', res: '' });
    this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s });
    return true;
  }
  cqGuard(f) { try { const m = f(); if (typeof m === 'string') { this.setState({ mfCmdErr: m, mfCmdOk: '' }); return true; } return true; } catch (e) { this.setState({ mfCmdErr: String(e && e.message || e), mfCmdOk: '' }); return true; } }
  cqList(s) { return this.tqList(s); }   // build .154: every option of list and its two formats (src/console-tables.js)
  // build .133: tabi #11 #12 [...] \ #21 #22 [...] [, options of tabulate] — a two-way table of typed counts, as Stata;
  // build .153: without an option, Fisher's exact test for a 2 × 2 table and chi2 for a larger one ([R] tabulate twoway)
  cqTabi(s) {
    const ci = this.cxTopComma(s), O = this.tqTab2Opts(ci >= 0 ? s.slice(ci + 1).replace(/(^|[\s,])replace(?=[\s,]|$)/i, (m, a) => { throw new Error('tabi, replace is not available here (it would replace the data in memory). Nothing was run.'); }) : '', 'tabi'), body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\s*tabi\s*/i, '');
    if (O.summarize !== undefined || O.missing || O.firstonly) return 'option ' + (O.missing ? 'missing' : O.firstonly ? 'firstonly' : 'summarize()') + ' not allowed';
    const rows = body.split('\\').map(r => r.trim().split(/\s+/).filter(Boolean).map(Number)); if (rows.length < 1 || !rows[0].length) return 'tabi needs counts, e.g.  tabi 10 20 \\ 30 40';
    if (rows.some(r => r.length !== rows[0].length)) return 'each row of tabi needs the same number of counts';
    if (rows.flat().some(x => !(Number.isInteger(x) && x >= 0))) return 'tabi takes whole counts of 0 or more';
    const nR = rows.length, nC = rows[0].length, n = nR * nC, rr = new Float64Array(n), cc = new Float64Array(n), ww = new Float64Array(n); let k = 0;
    rows.forEach((r, i) => r.forEach((x, j) => { rr[k] = i + 1; cc[k] = j + 1; ww[k] = x; k++; }));
    if (ci < 0 || !s.slice(ci + 1).trim()) O[nR === 2 && nC === 2 ? 'exact' : 'chi2'] = true;
    const keep = this._raw, keepCols = this.state.cols, keepMemo = this._memo, keepTreat = this.state.treat; let res;
    try { this._raw = { names: ['row', 'col'], labels: ['', ''], cols: [{ k: 'n', a: rr }, { k: 'n', a: cc }], n, vlabs: Object.create(null) }; this._memo = {}; this.state.treat = {}; this.state.cols = [0, 1].map(i => this._E.profileCol(this._raw, i)); res = this.tqTab2('row', 'col', null, { kind: 'fw', a: ww }, O); }
    finally { this._raw = keep; this._memo = keepMemo; this.state.cols = keepCols; this.state.treat = keepTreat; }
    if (res.error) return res.error;
    return this.tqDone(s, res.tbl, res.r, '', this.crTab2('', '', O, '', '', 'matrix(c(' + rows.flat().join(', ') + '), nrow = ' + nR + ', byrow = TRUE)'));
  }
  // build .133: what Stata's tsset / xtset print (time range, delta, gaps, panel balance), for the console log
  cqTsText(t, u) {
    const raw = this._raw, ti = raw.names.indexOf(t), ui = u ? raw.names.indexOf(u) : -1, tc = raw.cols[ti]; if (!tc || tc.k !== 'n') return '';
    const vis = this.cxNum(t, null) || tc.a, idv = ui >= 0 ? raw.cols[ui].a : null, by = new Map();
    for (let i = 0; i < raw.n; i++) { const x = vis[i]; if (!Number.isFinite(x)) continue; const k = idv ? String(idv[i]) : ''; if (idv && (idv[i] == null || (typeof idv[i] === 'number' && !Number.isFinite(idv[i])))) continue; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
    const all = [...by.values()].flat(); if (!all.length) return ''; const lo = Math.min(...all), hi = Math.max(...all);
    let dup = false, gaps = false, d = 0; const gcd = (a, b) => b < 1e-9 ? a : gcd(b, a % b);
    for (const a of by.values()) { a.sort((x, y) => x - y); for (let i = 1; i < a.length; i++) { const s0 = a[i] - a[i - 1]; if (s0 === 0) dup = true; else d = d ? gcd(d, s0) : s0; } }
    d = d || 1; for (const a of by.values()) for (let i = 1; i < a.length; i++) if (a[i] - a[i - 1] > d * 1.0000001) gaps = true;
    const G = x => this.cqNum(x), out = [];
    if (u) { const sets = [...by.values()].map(a => a.join(',')), strong = sets.every(x => x === sets[0]), weak = [...by.values()].every(a => a.length === by.values().next().value.length); out.push('Panel variable: ' + u + ' (' + (strong ? 'strongly balanced' : weak ? 'weakly balanced' : 'unbalanced') + ')'); }
    out.push((u ? ' ' : '') + 'Time variable: ' + t + ', ' + G(lo) + ' to ' + G(hi) + (gaps ? ', but with gaps' : ''), (u ? '         ' : '        ') + 'Delta: ' + G(d) + ' unit' + (d === 1 ? '' : 's'));
    if (dup) out.push('', 'note: ' + t + ' repeats within ' + (u ? 'a panel' : 'the data') + '. Stata stops here with "repeated time values in sample" (r(451)); the Time series page averages the repeats instead.');
    return out.join('\n');
  }
  // build .133: storage type and display format as describe and codebook show them. New variables from generate are
  // float %9.0g, as in Stata (generate double keeps double); a .dta file's own types are kept.
  cqStorage(name) {
    const raw = this._raw, i = raw.names.indexOf(name); if (i < 0) return ['', '']; const c = raw.cols[i], a = c.a, n = a.length, step = Math.max(1, Math.floor(n / 20000));
    const fmt = (raw.vfmts && raw.vfmts[name]) || (raw.fmts && raw.fmts[name] && /^%/.test(raw.fmts[name]) ? String(raw.fmts[name]) : ''), st = raw.stype && raw.stype[name];
    if (c.k === 's') { if (st && !/^str/.test(st)) return [st, fmt || '%9.0g']; const w = Math.max(1, this.tqBytes(a)), d = st && /^str\d+$/.test(st) ? Math.max(w, +st.slice(3)) : w; let L = st === 'strL' || d > 2045;   // build .154: the file's own str# and format; %9s (right-aligned) by default; a date the reader turned into text keeps its number type
      if (!L && !st && w > 45 && !(this.state.genTags || {})[name]) { let t = 0; for (let r = 0; r < n; r++) t += (a[r] == null ? 0 : String(a[r]).length) + 48; L = t < n * w; }   // import delimited keeps long texts as strL when that takes less room
      return [L ? 'strL' : 'str' + d, /s$/.test(fmt) ? fmt : L ? '%9s' : '%' + Math.max(9, d) + 's']; }
    const FM = { float: '%9.0g', double: '%10.0g', byte: '%8.0g', int: '%8.0g', long: '%12.0g' };
    if (st && FM[st]) return [st, fmt || FM[st]];
    if (a instanceof Float32Array) return ['float', fmt || '%9.0g'];
    let allInt = true, lo = Infinity, hi = -Infinity; for (let r = 0; r < n; r += step) { const v = a[r]; if (!Number.isFinite(v)) continue; if (v % 1) { allInt = false; break; } if (v < lo) lo = v; if (v > hi) hi = v; }
    if (!allInt) return ['double', fmt || '%10.0g']; if (lo >= -127 && hi <= 100) return ['byte', fmt || '%8.0g']; if (lo >= -32767 && hi <= 32740) return ['int', fmt || '%8.0g']; return lo >= -2147483647 && hi <= 2147483620 ? ['long', fmt || '%12.0g'] : ['double', fmt || '%10.0g'];
  }
  // build .133: auto-screen (Settings) treats survey codes such as 66, 77, 88 and 99 as missing. When it does, the console
  // says so once for the dataset, with the Stata and R lines that do the same, so the change is never silent.
  cqAutoNote() {
    const S = this.state; if (!S.autoScreen || !this._raw) return; const hit = (S.cols || []).filter(c => c.autoCodes && c.autoCodes.length && c.autoCodeN > 0); if (!hit.length) return;
    const ST = hit.map(c => 'mvdecode ' + c.name + ', mv(' + c.autoCodes.join(' ') + ')'), R = hit.map(c => 'df$' + c.name + '[df$' + c.name + ' %in% c(' + c.autoCodes.join(', ') + ')] <- NA');
    const tbl = ['Auto-screen treats these codes as missing (Settings > auto-screen turns it off):', '', 'Variable          Codes             Rows', '-'.repeat(44), ...hit.map(c => c.name.padEnd(18).slice(0, 18) + c.autoCodes.join(' ').padEnd(18).slice(0, 18) + this.fmtN(c.autoCodeN).padStart(8))].join('\n');
    this.pushLog({ t: 'stata', stata: ST.join('\n'), r: R.join('\n'), tbl, res: 'Auto-screen: ' + hit.length + ' variable' + (hit.length === 1 ? '' : 's') + ' had codes such as ' + hit[0].autoCodes.join(', ') + ' treated as missing', auto: true });
  }
  // build .133: generate's storage type. Numbers default to float, as Stata's  set type float : the values are rounded to
  // float precision now and by every later replace; byte, int and long keep whole numbers; double keeps full precision.
  cqSetType(name, ty) {
    const raw = this._raw, i = raw.names.indexOf(name); if (i < 0 || !ty || /^str/.test(ty)) return; const c = raw.cols[i]; if (c.k !== 'n') return;
    raw.stype = raw.stype || {}; raw.stype[name] = ty;
    if (ty === 'float') for (let r = 0; r < c.a.length; r++) { const v = c.a[r]; if (Number.isFinite(v)) c.a[r] = Math.fround(v); }
    else if (/^(byte|int|long)$/.test(ty)) for (let r = 0; r < c.a.length; r++) { const v = c.a[r]; if (Number.isFinite(v)) c.a[r] = Math.trunc(v); }
    this.reprofile && this.reprofile([i]); this.clearMemo && this.clearMemo();
  }
  // build .137: replace promotes the storage type as Stata does. Decimals into a byte, int or long variable make it
  // float (double for long), and whole numbers past the type's range move it up to int, long or double, so the
  // values are kept, not cut. Stata says so on its own line: variable age was byte now float.
  cqPromote(name, vals, mk) {
    const raw = this._raw, st = raw.stype && raw.stype[name]; if (!/^(byte|int|long)$/.test(st || '')) return '';
    let frac = false, lo = Infinity, hi = -Infinity;
    for (let i = 0; i < vals.length; i++) { if (mk && !mk[i]) continue; const v = vals[i]; if (!Number.isFinite(v)) continue; if (v % 1) { frac = true; break; } if (v < lo) lo = v; if (v > hi) hi = v; }
    const R = { byte: [-127, 100], int: [-32767, 32740], long: [-2147483647, 2147483620] }, fits = t => lo >= R[t][0] && hi <= R[t][1];
    let ty = st;
    if (frac) ty = st === 'long' ? 'double' : 'float';
    else if (lo <= hi && !fits(st)) ty = st === 'byte' && fits('int') ? 'int' : st !== 'long' && fits('long') ? 'long' : 'double';
    if (ty === st) return '';
    raw.stype[name] = ty; return 'variable ' + name + ' was ' + st + ' now ' + ty;
  }
  // build .133: codebook in Stata's layout (type, label, range and units, unique values, missing, then a tabulation for
  // up to 9 values, or mean, sd and percentiles for numbers, or examples for text)
  // build .153: the rows of an if, any number of variables, tabulate(#), mv; statistics with %8.0g as Stata's; .a … .z
  cqCodebook(name, o = {}) {
    const raw = this._raw, i = raw.names.indexOf(name); if (i < 0) return ''; const c = raw.cols[i], use = [], G = x => this.cqG0(x, 10), G8 = x => this.cqG0(x, 8), out = [], TB = o.tab || 9; for (let r = 0; r < raw.n; r++) if (!o.mk || o.mk[r]) use.push(r); const N = use.length;
    // mv: which other variables are missing whenever this one is (-->), and the reverse as well (<->)
    const isM = (cc, r) => cc.k === 'n' ? !Number.isFinite(cc.a[r]) : cc.a[r] == null || cc.a[r] === '', mvL = () => { if (!o.mv) return []; const mine = use.filter(r => isM(c, r)); if (!mine.length) return []; const L = []; for (const v of o.mv) { if (v === name) continue; const cc = raw.cols[raw.names.indexOf(v)], th = use.filter(r => isM(cc, r)); if (!th.length || !th.every(r => isM(c, r))) continue; L.push((v + '==mv').padStart(14) + (mine.every(r => isM(cc, r)) ? ' <-> ' : ' --> ') + name + '==mv'); } return L.length ? ['', ...L.map((t, j) => (j ? '' : 'Missing values: ').padStart(24) + t)] : []; };
    const vlab = (raw.labels[i] || '').trim(), dash = '-'.repeat(80), L = (k, v) => (k + ': ').padStart(24) + v, LR = (k, v, k2, v2) => (L(k, v)).padEnd(k2 === 'Missing .*' ? 49 : 50) + (k2 + ':').padStart(10) + ' ' + v2;
    out.push(dash, name + (vlab || '(unlabeled)').padStart(Math.max(1, 80 - name.length)), dash, '');
    const [ty] = this.cqStorage(name);
    if (c.k === 's') {
      const cnt = new Map(); let miss = 0; let long = 0; for (const r of use) { const v = c.a[r] == null ? '' : String(c.a[r]); if (v.length > long) long = v.length; if (v === '') { miss++; continue; } cnt.set(v, (cnt.get(v) || 0) + 1); }
      out.push(L('Type', 'String (' + ty + ')' + (/^str\d+$/.test(ty) && +ty.slice(3) > long && long ? ', but longest is str' + long : '')), '', LR('Unique values', this.fmtN(cnt.size), 'Missing ""', this.fmtN(miss) + '/' + this.fmtN(N)));
      const lv = [...cnt.keys()].sort();
      if (cnt.size && cnt.size <= TB) { out.push('', L('Tabulation', 'Freq.  Value')); lv.forEach(v => { const w = this.cxWrap('"' + v + '"', 39); out.push(this.fmtN(cnt.get(v)).padStart(29) + '  ' + (/\s\s|^\s|\s$/.test(v) && v.length < 38 ? '"' + v + '"' : w[0])); if (!(/\s\s|^\s|\s$/.test(v) && v.length < 38)) out.push(...w.slice(1).map(x => ' '.repeat(31) + x)); }); if (miss) out.push(this.fmtN(miss).padStart(29) + '  ""'); }   // build .154: a long text over several lines
      else if (cnt.size) { const pick = [1, 2, 3, 4].map(k => lv[Math.max(0, Math.floor(k * lv.length / 5) - 1)]); out.push('', L('Examples', '"' + pick[0] + '"'), ...pick.slice(1).map(v => ' '.repeat(24) + '"' + v + '"')); }   // build .154: the values one, two, three and four fifths down the sorted list
      { const w = [[/^\s/, 'leading'], [/\S\s+\S/, 'embedded'], [/\s$/, 'trailing']].filter(q => lv.some(v => q[0].test(v))).map(q => q[1]); if (w.length) out.push('', L('Warning', 'Variable has ' + (w.length > 1 ? w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1] : w[0]) + ' blanks.')); }
      out.push(...mvL()); return out.join('\n');
    }
    const a = c.a, xs = [], ext = new Map(); let miss = 0, nx = 0; for (const r of use) { const v = a[r]; if (Number.isFinite(v)) xs.push(v); else if (c.x && c.x[r]) { ext.set(c.x[r], (ext.get(c.x[r]) || 0) + 1); nx++; } else miss++; }
    const extL = [...ext.keys()].sort((p, q) => p - q).map(k => { const big = 2147483621 + k, l = this.vlabel(name, big); return [ext.get(k), '.' + String.fromCharCode(96 + k), l !== String(big) ? l : '']; });
    xs.sort((p, q) => p - q); const uq = []; for (const v of xs) if (!uq.length || uq[uq.length - 1] !== v) uq.push(v);
    const vm = raw.vlabs && raw.vlabs[name] && raw.vlabs[name].size ? raw.vlabs[name] : null, lname = vm ? ((this._lblNames && this._lblNames[name]) || (raw.vlabNames && raw.vlabNames[name]) || name) : '';
    const df = this.cqStorage(name)[1], dk = !vm && this.cdIsDateFmt && this.cdIsDateFmt(df) ? { d: ['daily date', 'days'], w: ['weekly date', 'weeks'], m: ['monthly date', 'months'], q: ['quarterly date', 'quarters'], h: ['half-yearly date', 'half-years'], y: ['yearly date', 'years'], c: ['daily date/time', 'milliseconds'], C: ['daily date/time', 'milliseconds'] }[(/^%-?t?([dwmqhycC])/.exec(df) || [])[1]] : null, D = x => String(this.cdFmtDate(x, df)).trim();   // build .154: a date shows its dates too
    out.push(L('Type', 'Numeric ' + (dk ? dk[0] + ' ' : '') + '(' + ty + ')')); if (vm) out.push(L('Label', lname + (uq.some(v => !vm.has(v)) ? ', but ' + this.fmtN(uq.filter(v => !vm.has(v)).length) + ' nonmissing value' + (uq.filter(v => !vm.has(v)).length === 1 ? ' is' : 's are') + ' not labeled' : '')));
    let unit = '.', u0 = 0; if (xs.length) { const tol = ty === 'float' ? 1e-6 : 1e-9; for (let k = 6; k >= -9; k--) { const u = Math.pow(10, k); if (k === -9 || xs.every(v => Math.abs(v / u - Math.round(v / u)) < tol * Math.max(1, Math.abs(v / u)))) { unit = G(u); u0 = u; break; } } } const RU = x => G(u0 && u0 < 1 ? Math.round(x / u0) * u0 : x);
    out.push('', LR('Range', xs.length ? '[' + RU(xs[0]) + ',' + RU(xs[xs.length - 1]) + ']' : '[.,.]', 'Units', unit), ...(dk && xs.length ? [LR('Or equivalently', '[' + D(xs[0]) + ',' + D(xs[xs.length - 1]) + ']', 'Units', dk[1])] : []), LR('Unique values', this.fmtN(uq.length), 'Missing .', this.fmtN(miss) + '/' + this.fmtN(N)), ...(nx ? [LR('Unique mv codes', String(ext.size + (miss ? 1 : 0)), 'Missing .*', this.fmtN(nx) + '/' + this.fmtN(N))] : []));
    if (uq.length && uq.length <= TB) {
      const f = new Map(); xs.forEach(v => f.set(v, (f.get(v) || 0) + 1));
      if (vm) { out.push('', L('Tabulation', 'Freq.   Numeric  Label')); uq.forEach(v => out.push(this.fmtN(f.get(v)).padStart(29) + G(v).padStart(10) + '  ' + (vm.has(v) ? vm.get(v) : ''))); if (miss) out.push(this.fmtN(miss).padStart(29) + '.'.padStart(10) + '  '); extL.forEach(q => out.push(this.fmtN(q[0]).padStart(29) + q[1].padStart(10) + '  ' + q[2])); }
      else { const wv = dk ? Math.max(...uq.map(v => G(v).length)) : 0; out.push('', L('Tabulation', 'Freq.  Value')); uq.forEach(v => out.push(this.fmtN(f.get(v)).padStart(29) + '  ' + (dk ? G(v).padEnd(wv) + '  ' + D(v) : G(v)))); if (miss) out.push(this.fmtN(miss).padStart(29) + '  .' + (dk ? '.'.padStart(wv + 1 + D(uq[0]).length) : '')); extL.forEach(q => out.push(this.fmtN(q[0]).padStart(29) + '  ' + q[1])); }
    } else if (xs.length) {
      const n = xs.length, mean = xs.reduce((p, q) => p + q, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((p, q) => p + (q - mean) ** 2, 0) / (n - 1)) : NaN;
      const pct = p => { const P = n * p / 100, k = Math.floor(P); return P === k ? (k < 1 ? xs[0] : k >= n ? xs[n - 1] : (xs[k - 1] + xs[k]) / 2) : xs[Math.min(n - 1, k)]; };   // summarize's definition
      const m8 = G8(mean), s8 = Number.isFinite(sd) ? G8(sd) : '.', p8 = [10, 25, 50, 75, 90].map(p => G8(pct(p))), w8 = Math.max(m8.length, s8.length, p8[0].length);
      out.push('', L('Mean', m8.padStart(w8)), L('Std. dev.', s8.padStart(w8)), '', L('Percentiles', '') + ['10%', '25%', '50%', '75%', '90%'].map((h, k) => h.padStart(k ? 10 : w8)).join(''), ' '.repeat(24) + p8.map((x, k) => x.padStart(k ? 10 : w8)).join(''));   // build .154: the first column as wide as the mean
    }
    out.push(...mvL()); return out.join('\n');
  }
  cqRunOne(s, w0, fail, ok) {
    const raw = this._raw, E = this._E, P = this.cxSplit(s), O = this.cxOpts(P.opt), T = P.toks, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v);
    const list = toks => { const L = this.cxVarlist(toks.join(' ')); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); return L.vars; };
    const maskOf = () => { let conds = []; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) throw new Error(r.err); conds = r.conds; } return this.cxMaskFor(conds); };
    const say = (msg, okMsg) => { this.pushLog({ t: 'stata', stata: s, r: '# ' + w0 + ' changes nothing in R', tbl: msg || '', res: '' }); return ok(okMsg); };
    const meta = v => this.effMeta(v) || {}, rcode = v => 'df$' + (/^[A-Za-z.][\w.]*$/.test(v) ? v : '`' + v + '`');
    if (P.wt && !(w0 === 'ci' && /^\S+\s+(mean|means)\b/i.test(P.body || s) && /^(aw|fw)$/.test(P.wt) && !/,.*\b(poisson|exposure)/i.test(s))) return fail(w0 + ' runs unweighted here — drop [' + P.wt + '=' + P.wv + ']');   // build .161: ci means takes aweights and fweights
    switch (w0) {
      case 'lookfor': case 'lookf': {
        const terms = T.map(t => t.toLowerCase()); if (!terms.length) return fail('lookfor needs a word, e.g.  lookfor age');
        const hit = raw.names.filter((n, i) => terms.some(t => n.toLowerCase().includes(t) || String(raw.labels[i] || '').toLowerCase().includes(t)));
        this.cqPrint(s, hit.length ? this.cpDescribe({ vars: hit }) : '', 'grep(' + JSON.stringify(terms.join('|')) + ', c(names(df), sapply(df, function(v) attr(v, "label") %||% "")), ignore.case = TRUE, value = TRUE)'); return ok();
      }
      case 'ds': {
        let vars = T.length ? list(T) : raw.names.slice(); const has = String(O.has || '').toLowerCase(), not = String(O.not || '').toLowerCase();
        const isStr = v => raw.cols[raw.names.indexOf(v)].k !== 'n';
        if (/^type\s+str|^type\s+string/.test(has)) vars = vars.filter(isStr); else if (/^type\s+num/.test(has)) vars = vars.filter(v => !isStr(v)); else if (/^vall/.test(has)) vars = vars.filter(v => raw.vlabs && raw.vlabs[v] && raw.vlabs[v].size); else if (/^varl/.test(has)) vars = vars.filter(v => raw.labels[raw.names.indexOf(v)]);
        if (/^type\s+str/.test(not)) vars = vars.filter(v => !isStr(v)); else if (/^type\s+num/.test(not)) vars = vars.filter(isStr);
        const w = Math.min(32, Math.max(8, ...vars.map(v => v.length)) + 2), per = Math.max(1, Math.floor(78 / w)), rows = [];
        for (let i = 0; i < vars.length; i += per) rows.push(vars.slice(i, i + per).map(v => v.padEnd(w)).join('').replace(/\s+$/, ''));
        this._cpR = { varlist: vars.map(v => this.cxImpName(v)).join(' ') }; this.cqPrint(s, rows.join('\n'), 'names(df)'); return ok();
      }
      case 'levelsof': case 'levelso': case 'levels': {
        if (T.length !== 1) return fail('levelsof takes one variable'); const v = list(T)[0], c = raw.cols[raw.names.indexOf(v)], mk = maskOf();
        const g = this.cqGroups([v], mk).map(x => x[0]).filter(x => x != null || (O.missing && c.k !== 'n')); if (O.missing && c.k === 'n') { const z = new Set(); for (let i = 0; i < raw.n; i++) if ((!mk || mk[i]) && !Number.isFinite(c.a[i])) z.add(c.x ? c.x[i] : 0); g.push(...[...z].sort((a, b) => a - b).map(k => '.' + (k ? String.fromCharCode(96 + k) : ''))); }   // build .154: . .a .b
        const txt = g.map(x => x == null ? '' : typeof x === 'number' ? this.cqNum(x) : (/[\s"]/.test(String(x)) ? '`"' + x + '"\'' : String(x))).join(' ');
        const out = c.k === 'n' ? txt : g.map(x => '`"' + x + '"\'').join(' ');
        if (O.local) this.cqStore('L')[String(O.local).trim()] = c.k === 'n' ? txt : g.map(x => /\s/.test(x) ? '"' + x + '"' : x).join(' ');
        this._cpR = { levels: out, r: g.length }; this.cqPrint(s, O.local ? out : out, 'sort(unique(' + rcode(v) + '))'); return ok();
      }
      case 'isid': {
        const vars = list(T); if (!vars.length) return fail('isid needs a varlist'); const mk = maskOf(), seen = new Set(), cols = vars.map(v => raw.cols[raw.names.indexOf(v)]);
        for (let i = 0; i < raw.n; i++) { if (mk && !mk[i]) continue; const k = cols.map(c => { const x = c.a[i]; return x == null || (typeof x === 'number' && !Number.isFinite(x)) ? null : x; }); if (!O.missok && k.some(x => x == null)) return fail('variable' + (vars.length > 1 ? 's ' : ' ') + vars.join(' ') + ' should never be missing'); const key = JSON.stringify(k); if (seen.has(key)) return fail('variable' + (vars.length > 1 ? 's ' : ' ') + vars.join(' ') + (vars.length > 1 ? ' do' : ' does') + ' not uniquely identify the observations'); seen.add(key); }
        this.cqPrint(s, '', 'stopifnot(!anyDuplicated(df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]))'); return ok();
      }
      case 'label': case 'lab': case 'labe': case 'la': {
        // build .117: label list takes label-set names (region_lb), as Stata does; a variable name works for sets named after it
        const VN = raw.vlabNames || {}, setOf = v => VN[v] || v, sets = this.exLabelSets();
        if (/^dir$/i.test(T[0])) { this.cqPrint(s, [...sets.keys()].join('\n')); return ok(); }
        const want = T.slice(1).length ? T.slice(1) : [...sets.keys()], out = [], names = [];
        for (const t of want) { let key = sets.has(t) ? t : null; if (!key) { const L = this.cxVarlist(t); if (L.vars.length === 1 && raw.vlabs && raw.vlabs[L.vars[0]] && raw.vlabs[L.vars[0]].size) key = setOf(L.vars[0]); } if (!key) return fail('value label ' + t + ' not found'); names.push(raw.names.find(v => setOf(v) === key) || t); const m = sets.get(key); out.push(key + ':', ...[...m.entries()].sort((a, b) => a[0] - b[0]).map(([k, l]) => R(this.cqXName(k), 12) + ' ' + l)); }
        this.cqPrint(s, out.join('\n'), names.length === 1 ? 'attr(' + rcode(names[0]) + ', "labels")' : 'Filter(Negate(is.null), lapply(df[c(' + names.map(n => JSON.stringify(n)).join(', ') + ')], attr, "labels"))'); return ok();
      }
      case 'proportion': case 'proportio': case 'proporti': case 'proport': case 'propor': case 'propo': case 'prop': {
        if (!T.length) return fail('proportion needs a variable'); const vars = list(T), mk = maskOf(), lv = this.cqLevel(O); if (lv.err) return fail(lv.err);
        { const bad = Object.keys(O).find(k => !['level', 'percent', 'missing', 'over'].includes(k)); if (bad) return fail('proportion, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.'); }
        if (O.missing) return fail('proportion, missing is not available here. Nothing was run.');
        // build .132: over(g [h]) — each group's proportions, as Stata's proportion, over()
        const ov = O.over ? list(String(O.over).trim().split(/\s+/)) : []; if (O.over && (!ov.length || O.over === true)) return fail('proportion, over() needs a variable');
        this.cqPrint(s, this.cqProportion(vars, mk, lv.a, !!O.percent, ov), this.crIf(this.crProportion(vars, ov, !!O.percent, lv.a), P.ifs)); return ok();
      }
      case 'ci': case 'cii': return this.cqCi(s, w0, T, O, maskOf, list, fail, ok);
      case 'sdtest': return this.cqSdtest(s, T, O, maskOf, list, fail, ok);
      case 'egen': return this.cqEgen(s, fail, ok);
      case 'recode': case 'recod': case 'reco': case 'rec': return this.cqRecode(s, fail, ok);
      case 'encode': case 'decode': {
        if (T.length !== 1) return fail(T.length ? 'too many variables specified' : 'varlist required'); const v = list(T)[0], gen = String(O.generate || O.generat || O.genera || O.gener || O.gene || O.gen || O.ge || O.g || '').trim(); if (!gen || gen === 'true') return fail('option generate() required');
        { const e = this.exBadName(gen); if (e) return fail(gen + ' invalid varname'); } if (raw.names.includes(gen)) return fail('variable ' + gen + ' already defined'); { const bad = Object.keys(O).find(k => !/^g/.test(k) && !(w0 === 'encode' ? /^(l|la|lab|labe|label|noe\w*)$/ : /^(maxl\w*)$/).test(k)); if (bad) return fail('option ' + bad + ' not allowed'); }
        const i0 = raw.names.indexOf(v), c = raw.cols[i0], mk = maskOf();
        if (w0 === 'encode') {
          if (c.k === 'n') return fail('not possible with numeric variable\n(' + v + ' already holds numbers; encode makes numbers from text)');
          // build .153: label(name) names the value label; codes a set of that name already has are used, new texts are added
          const nm = String(O.label || O.labe || O.lab || O.la || O.l || gen).trim(), old = this.exLabelSet(nm), code = new Map(old ? [...old.entries()].map(([k, l]) => [l, k]) : []), noex = Object.keys(O).some(k => /^noe/.test(k));
          const levels = [...new Set(Array.from(c.a).filter((x, i) => x != null && x !== '' && (!mk || mk[i])))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0); let top = old && old.size ? Math.max(0, ...[...old.keys()].filter(k => k < 2147483621)) : 0;
          if (noex && levels.some(l => !code.has(l))) return fail('label ' + nm + ' does not hold every text of ' + v + ' (noextend). Nothing was made.');
          for (const l of levels) if (!code.has(l)) code.set(l, ++top);
          const a = Float64Array.from(c.a, (x, i) => (!mk || mk[i]) && code.has(x) ? code.get(x) : NaN);
          raw.stype = raw.stype || {}; raw.stype[gen] = 'long'; (raw.vfmts = raw.vfmts || {})[gen] = '%8.0g'; this.addDerivedCol(gen, { k: 'n', a }, raw.labels[i0] || '', 'gen'); this.exLabelPut(nm, new Map([...(old || []), ...levels.map(l => [code.get(l), String(l)])])); this.exAttach([gen], nm); this.clearMemo();
          this.pushLog({ t: 'stata', stata: s, r: rcode(gen) + ' <- as.integer(factor(' + rcode(v) + '))', tbl: '', res: '' }); return ok(gen + ' created: ' + levels.length + ' levels, labelled');
        }
        if (c.k !== 'n') return fail('not possible with string variable\n(' + v + ' is text already; decode makes text from value labels)');
        const vl = raw.vlabs && raw.vlabs[v]; if (!vl || !vl.size) return fail(v + ' not labeled\n(it has no value label)'); const cutAt = Number(O.maxlength || 0);
        const a = Array.from(c.a, (x, i) => { if (mk && !mk[i]) return ''; const k = Number.isFinite(x) ? x : c.x && c.x[i] ? 2147483621 + c.x[i] : NaN; const l = vl.has(k) ? String(vl.get(k)) : ''; return cutAt ? l.slice(0, cutAt) : l; });
        this.addDerivedCol(gen, { k: 's', a }, raw.labels[i0] || '', 'gen'); this.clearMemo();
        this.pushLog({ t: 'stata', stata: s, r: (vl.size > 60 ? 'l <- attr(' + rcode(v) + ', "labels"); ' : '') + rcode(gen) + ' <- ' + (cutAt ? 'substr(' : '') + (vl.size > 60 ? 'names(l)[match(as.numeric(' + rcode(v) + '), l)]' : (L => 'c(' + L.map(([, t]) => this.crStr(String(t))).join(', ') + ')[match(as.numeric(' + rcode(v) + '), c(' + L.map(([k]) => k).join(', ') + '))]')([...vl.entries()].filter(([k]) => k < 2147483621))) + (cutAt ? ', 1, ' + cutAt + ')' : '') + (mk ? (z => (z ? '; ' + rcode(gen) + '[!(' + (/\bdf\$/.test(z) ? z : 'with(df, ' + z + ')') + ')] <- NA' : ''))(this.crCond(P.ifs, P.inr)) : '') + '   # the value label of each number', tbl: '', res: '' }); return ok(gen + ' created as text');
      }
      case 'xtile': {
        const m = s.match(/^xtile\s+([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)/i); if (!m) return fail('xtile: use  xtile newvar = var, nquantiles(4)');
        const gen = m[1], v = list([m[2]])[0]; if (raw.names.includes(gen)) return fail('variable ' + gen + ' already defined');
        const nq = O.nquantiles !== undefined ? Number(O.nquantiles) : O.nq !== undefined ? Number(O.nq) : O.n !== undefined ? Number(O.n) : 2; if (!(Number.isInteger(nq) && nq >= 2 && nq <= 1000)) return fail('nquantiles() takes a whole number of 2 or more');
        const mk = maskOf(), a = this.cxNum(v, mk); if (!a) return fail(v + ' is not numeric');
        const st = E.descNum(a, null); if (!st.n) return fail('no observations');
        const cut = Array.from({ length: nq - 1 }, (_, k) => this.cxPct(st, (k + 1) / nq));
        const out = Float64Array.from(a, x => { if (!Number.isFinite(x)) return NaN; let k = 0; while (k < cut.length && x > cut[k]) k++; return k + 1; });
        this.addDerivedCol(gen, { k: 'n', a: out }, nq + ' quantiles of ' + v, 'gen'); this.clearMemo();
        const miss = out.reduce((n, x) => n + (Number.isFinite(x) ? 0 : 1), 0);
        this.pushLog({ t: 'stata', stata: s, r: rcode(gen) + ' <- cut(' + rcode(v) + ', c(-Inf, quantile(' + rcode(v) + ', (1:' + (nq - 1) + ')/' + nq + ', type = 2, na.rm = TRUE), Inf), labels = FALSE)', tbl: '', res: '' }); return ok();
      }
      case 'return': case 'ereturn': {
        if (!/^(list|li)$/i.test(T[0] || '')) return fail(w0 + ': use  ' + w0 + ' list');
        if (w0 === 'ereturn') { const e = this.cqEres(), ke = Object.keys(e); if (!ke.length) return fail('no model results in memory — run regress, logit, poisson … first');
          return this.tqEreturn(s, e, ok); }
        const out = this.tqRetList('r', this._cpR || {});
        this.cqPrint(s, out.join('\n'), this.crRet() || '# r(): R has no such list; a call returns its numbers, e.g. s <- summary(x); s[["Mean"]]'); return ok();
      }
      case 'kdensity': case 'kdens': {
        if (T.length !== 1) return fail('kdensity takes one variable'); const v = list(T)[0]; if (raw.cols[raw.names.indexOf(v)].k !== 'n') return fail(v + ' is not numeric');
        this.cpArm('typed'); this.setState({ tab: 'plots', plotKind: 'density', pX: v, pY: '', mfMobile: 'analysis', mfCmdErr: '', mfCmdOk: '✓ ' + s }); return true;
      }
      case 'graph': case 'gr': {
        const ov = O.over || T[1]; if (!ov) return fail('graph pie: use  graph pie, over(x)'); const v = list([String(ov).split(/[\s,]/)[0]])[0];
        this.cpArm('typed'); this.setState({ tab: 'plots', plotKind: 'pie', pX: v, pY: '', mfMobile: 'analysis', mfCmdErr: '', mfCmdOk: '✓ ' + s }); return true;
      }
      case 'set': {
        const m = s.match(/^set\s+obs\s+(\d[\d,]*)\s*$/i); if (!m) return fail('set obs: use  set obs 100');
        const N = Number(m[1].replace(/,/g, '')), n0 = this.obsN();
        if (N < n0) return fail('obs was ' + this.fmtN(n0) + ', now ' + this.fmtN(N) + ' — set obs cannot drop observations; keep the ones you want with  keep if …');
        if (N * Math.max(1, raw.cols.length) > 4e6) return fail(this.fmtN(N) + ' observations × ' + raw.cols.length + ' variables is more than the browser can hold here (4 million cells)');
        if (N > n0) this.addRows(N - n0, { quiet: true });   // build .133: one line, Stata's (addRows logged a second one)
        const fillNote = N > n0 && raw.names.length ? '\nnote: the ' + this.fmtN(N - n0) + ' new observations are missing (.) on every variable — fill them with, e.g.,  replace ' + raw.names[0] + ' = 0' : '';
        this.pushLog({ t: 'stata', stata: s, r: N > n0 ? 'df[(nrow(df) + 1):' + N + ', ] <- NA' : '# nrow(df) is already ' + N, tbl: 'Number of observations (_N) was ' + this.fmtN(n0) + ', now ' + this.fmtN(N) + '.' + fillNote, res: '' });
        return ok('set obs ' + N);
      }
      case 'qnorm': case 'pnorm': return fail(w0 + ' (normal probability plot) is not drawn here — swilk ' + (T[0] || 'x') + ' tests normality, and histogram ' + (T[0] || 'x') + ', normal compares the shape');
      case 'format': { const fm = T[T.length - 1] || ''; if (!/^%/.test(fm)) return fail('format: use  format varlist %fmt'); list(T.slice(0, -1)); return say('note: the console prints numbers in Stata\'s default formats; display formats are not stored'); }
      case 'compress': return say('  (0 bytes saved)');
      case 'notes': return say('');
      case 'merge': case 'append': return fail(w0 + ': the console cannot open other files — use Tests ▾ → Data management → ' + (w0 === 'merge' ? 'Merge' : 'Append') + ' and pick the second file there');
    }
    return false;
  }
  cqSig(v, d) { return Number.isFinite(v) ? (Math.abs(v) >= 1000 ? String(Math.round(v)) : String(+v.toPrecision(d))) : '.'; }
  cqLevel(O) { if (O.level === undefined) return { a: this.alpha ? this.alpha() : 0.05, lv: 100 * (1 - (this.alpha ? this.alpha() : 0.05)) }; const lv = Number(O.level); if (!(lv >= 10 && lv <= 99.99)) return { err: 'level() takes a confidence level between 10 and 99.99' }; return { a: 1 - lv / 100, lv }; }
  // proportion: SE = sqrt(p(1-p)/(n-1)), logit-transformed CI with t(n-1), as Stata's proportion
  // build .132: proportion y, over(g [h]) as Stata prints it: within each group p = n_lg / n_g, SE sqrt(p(1-p)/n_g), the
  // logit interval with t on the whole sample's N - 1 degrees of freedom; a level absent from a group prints (no observations)
  cqPropOver(vars, labs, ov, olabs, use, alpha, pct) {
    const E = this._E, R = (x, n) => String(x).padStart(n), G = v => pct ? v.toFixed(2) : this.stataG(v), n = use.length, t = E.critInv(alpha, n - 1), k = pct ? 100 : 1, out = [];
    const order = ov.map((v, j) => this.descOrder(v, [...new Set(use.map(i => olabs[j][i]))].map(label => ({ label }))).map(r => r.label));
    const cells = order.reduce((acc, lv) => acc.flatMap(a => lv.map(b => [...a, b])), [[]]), key = i => olabs.map(a => a[i]).join('\u0001');
    const ng = new Map(); for (const i of use) ng.set(key(i), (ng.get(key(i)) || 0) + 1);
    const blocks = vars.map((v, j) => { const lv = this.descOrder(v, [...new Set(use.map(i => labs[j][i]))].map(label => ({ label }))).map(r => r.label), cnt = new Map();
      for (const i of use) { const kk = labs[j][i] + '\u0002' + key(i); cnt.set(kk, (cnt.get(kk) || 0) + 1); }
      const rows = lv.flatMap(l => cells.filter(c => ng.get(c.join('\u0001'))).map(c => { const m = ng.get(c.join('\u0001')), x = cnt.get(l + '\u0002' + c.join('\u0001')) || 0, p = x / m, se = Math.sqrt(p * (1 - p) / m); let lo = NaN, hi = NaN;
        if (p > 0 && p < 1) { const g = Math.log(p / (1 - p)), sg = se / (p * (1 - p)); lo = 1 / (1 + Math.exp(-(g - t * sg))); hi = 1 / (1 + Math.exp(-(g + t * sg))); }
        return { lab: String(l) + ' ' + c.join('#'), p, se, lo, hi }; }));
      return { head: v + '@' + ov.join('#'), rows }; });
    const W = Math.min(33, Math.max(13, ...blocks.map(b => b.head.length + 1), ...blocks.flatMap(b => b.rows.map(r => r.lab.length + 2)))), TW = W + 49, nS = this.fmtN(n);
    out.push((pct ? 'Percent' : 'Proportion') + ' estimation'.padEnd(TW - 16 - nS.length - (pct ? 7 : 10)) + 'Number of obs = ' + nS, '', '-'.repeat(TW), ' '.repeat(W) + '|' + ' '.repeat(35) + 'Logit', ' '.repeat(W) + '|' + R(pct ? 'Percent' : 'Proportion', 11) + '   Std. err.     [' + +(100 * (1 - alpha)).toFixed(2) + '% conf. interval]', '-'.repeat(W) + '+' + '-'.repeat(48));
    for (const b of blocks) { out.push(R(this.abbr(b.head, W - 1), W - 1) + ' |');
      for (const r of b.rows) out.push(R(this.abbr(r.lab, W - 2), W - 2) + '  |' + R(G(k * r.p), 11) + (r.p > 0 ? R(G(k * r.se), 11) + R(Number.isFinite(r.lo) ? G(k * r.lo) : '.', 14) + R(Number.isFinite(r.hi) ? G(k * r.hi) : '.', 12) : '  (no observations)')); }
    out.push('-'.repeat(TW)); return out.join('\n');
  }
  cqProportion(vars, mk, alpha, pct, ov = []) {
    const E = this._E, R = (x, n) => String(x).padStart(n), G = v => pct ? v.toFixed(2) : this.stataG(v), out = [];
    let n = Infinity; const labs = vars.map(v => this.cxLab(v, mk)), olabs = ov.map(v => this.cxLab(v, mk));
    // casewise deletion across the varlist (and the over() variables), as Stata
    const use = []; for (let i = 0; i < (labs[0] || []).length; i++) if (labs.every(a => a[i] != null) && olabs.every(a => a[i] != null)) use.push(i); n = use.length;
    if (ov.length && n) return this.cqPropOver(vars, labs, ov, olabs, use, alpha, pct);
    if (!n) return 'no observations';
    // build .132: Stata's layout — the level labels sit one column left of the variable name, the label column widens for
    // long labels (up to 32), the header ends at the table's edge
    const t = E.critInv(alpha, n - 1), groups = vars.map((v, j) => { const cnt = new Map(); for (const i of use) { const l = labs[j][i]; cnt.set(l, (cnt.get(l) || 0) + 1); } return this.descOrder(v, [...cnt.entries()].map(([label, c]) => ({ label, c }))); });
    const W = Math.min(33, Math.max(13, ...groups.flat().map(r => String(r.label).length + 2))), TW = W + 49, nS = this.fmtN(n);
    out.push((pct ? 'Percent' : 'Proportion') + ' estimation'.padEnd(TW - 16 - nS.length - (pct ? 7 : 10)) + 'Number of obs = ' + nS, '', '-'.repeat(TW), ' '.repeat(W) + '|' + ' '.repeat(35) + 'Logit', ' '.repeat(W) + '|' + R(pct ? 'Percent' : 'Proportion', 11) + '   Std. err.     [' + +(100 * (1 - alpha)).toFixed(2) + '% conf. interval]', '-'.repeat(W) + '+' + '-'.repeat(48));
    vars.forEach((v, j) => {
      const rows = groups[j];
      out.push(R(this.abbr(v, W - 1), W - 1) + ' |');
      // build .122: Stata 19's standard error is sqrt(p(1 - p)/n) (Methods and formulas); n - 1 was used. percent: × 100
      for (const r of rows) { const p = r.c / n, se = Math.sqrt(p * (1 - p) / n), k = pct ? 100 : 1; let lo = 0, hi = 1;
        if (p > 0 && p < 1) { const l = Math.log(p / (1 - p)), sl = se / (p * (1 - p)); lo = 1 / (1 + Math.exp(-(l - t * sl))); hi = 1 / (1 + Math.exp(-(l + t * sl))); }
        out.push(R(this.abbr(String(r.label), W - 2), W - 2) + '  |' + R(G(k * p), 11) + R(G(k * se), 11) + R(G(k * lo), 14) + R(G(k * hi), 12)); }
    });
    out.push('-'.repeat(TW)); return out.join('\n');
  }
  cqCi(s, w0, T, O, maskOf, list, fail, ok) {
    const ifs = this.cxSplit(s).ifs, E = this._E, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), lv = this.cqLevel(O); if (lv.err) return fail(lv.err);
    let kind = 'means', toks = T; if (T[0] && /^(mean|means|prop|propo|propor|proport|proporti|proportio|proportion|proportions|var|vari|varia|varian|varianc|variance|variances|pois|poiss|poisso|poisson)$/i.test(T[0])) { kind = /^m/i.test(T[0]) ? 'means' : /^p(r|$)/i.test(T[0]) && !/^pois/i.test(T[0]) ? 'props' : /^v/i.test(T[0]) ? 'vars' : 'pois'; toks = T.slice(1); }
    if (O.binomial || O.b) kind = 'props';
    if (w0 === 'cii') return this.cqCii(s, kind, toks, O, lv, fail, ok); const PW = this.cxSplit(s), wm = PW.wt ? maskOf() : null, wv = PW.wt ? list([PW.wv])[0] : '', WT = PW.wt ? this.tqRaw(wv, PW.wt, wm) : null;
    if (kind === 'pois') return fail('ci ' + T[0] + ' is not available here — use ci means, poisson');
    if (kind === 'vars') { if (O.bonett || O.bon || O.bone || O.bonet) return fail('ci variances, bonett is not available here; cii variances #obs #variance #kurtosis, bonett takes the kurtosis');
      const sdo = !!(O.sd || O.sds || O.stddev), vars = list(toks); if (!vars.length) return fail('ci needs a variable'); const mk = maskOf(), lvl = +lv.lv.toFixed(2), rows = [];
      for (const v of vars) { const a = this.cxNum(v, mk); const x = a ? Array.from(a).filter(Number.isFinite) : [], n = x.length; if (n < 2) { rows.push(R(this.abbr(v, 12), 12) + ' |' + R(n, 11)); continue; }
        const m = x.reduce((u, z) => u + z, 0) / n, va = x.reduce((u, z) => u + (z - m) ** 2, 0) / (n - 1), [lo, hi] = this.cqVarCi(n, va, 0, false, sdo, lv);
        rows.push(R(this.abbr(v, 12), 12) + ' |' + R(this.fmtN(n), 11) + R(G(sdo ? Math.sqrt(va) : va), 14) + R(G(lo), 15) + R(G(hi), 12)); }
      this.cqPrint(s, ['    Variable |        Obs' + (sdo ? '      Std. dev.' : '      Variance ') + '      [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(52), ...rows].join('\n'), this.crIf(vars.map(v => 'x <- na.omit(df$' + this.cdRq(v) + ')\n' + this.crVarI('length(x)', 'var(x)', 0, false, sdo, lv.a)).join('\n'), ifs)); return ok(); }
    const vars = list(toks); if (!vars.length) return fail('ci needs a variable'); const mk = maskOf(), rows = [], lvl = +lv.lv.toFixed(2);
    // build .122: ci means, poisson / exposure(): Stata's exact Poisson interval for the rate (total count / exposure), from
    // gamma quantiles; a zero count gives the one-sided upper bound, starred. It printed the t interval before.
    if (kind === 'means' && (O.poisson || O.exposure)) {
      const ex = O.exposure ? this.cxNum(list([String(O.exposure)])[0], mk) : null; if (O.exposure && !ex) return fail('exposure() needs a numeric variable');
      const qg = (pr, a) => { if (a <= 0) return 0; let lo = 0, hi = a + 60 * Math.sqrt(a) + 60; for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (1 - E.pChi2(2 * mid, 2 * a) < pr) lo = mid; else hi = mid; } return (lo + hi) / 2; };
      let star = false;
      for (const v of vars) {
        const a = this.cxNum(v, mk); if (!a) { rows.push(R(this.abbr(v, 12), 12) + ' |' + R(0, 11)); continue; }
        let S = 0, Ex = 0, n = 0; for (let i = 0; i < a.length; i++) { if (!Number.isFinite(a[i]) || (ex && !Number.isFinite(ex[i]))) continue; if (a[i] < 0) return fail(v + ' has negative values; Poisson counts must be 0 or more'); S += a[i]; Ex += ex ? ex[i] : 1; n++; }
        if (!n) { rows.push(R(this.abbr(v, 12), 12) + ' |' + R(0, 11)); continue; }
        const m = S / Ex, se = Math.sqrt(S) / Ex, lo = S > 0 ? qg(lv.a / 2, S) / Ex : 0, hi = qg(1 - lv.a / 2, S + 1) / Ex; if (S === 0) star = true;
        this._cpR = { N: n, mean: m, se, lb: lo, ub: hi, level: lvl };
        rows.push(R(this.abbr(v, 12), 12) + ' |' + R(ex ? G(Ex) : this.fmtN(n), 11) + R(G(m), 12) + R(G(se), 12) + R(G(lo), 16) + R(G(hi), 12) + (S === 0 ? '*' : ''));
      }
      this.cqPrint(s, [' '.repeat(60) + 'Poisson exact', '    Variable |   Exposure        Mean    Std. err.       [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(63), ...rows, ...(star ? ['(*) one-sided, ' + +(100 - lv.a * 50).toFixed(2) + '% confidence interval'] : [])].join('\n'),
        this.crIf(vars.map(v => 'd <- na.omit(' + this.crCols([v, ...(O.exposure ? [list([String(O.exposure)])[0]] : [])]) + '); k <- sum(d[[1]]); t <- ' + (O.exposure ? 'sum(d[[2]])' : 'nrow(d)') + '; i <- poisson.test(k, t, conf.level = ' + this.crNum(1 - lv.a) + ')$conf.int   # exact\nc(exposure = t, mean = k / t, SE = sqrt(k) / t, lower = i[1], upper = i[2])').join('\n'), ifs));
      return ok();
    }
    const head = kind === 'props' ? [(O.wald ? ' '.repeat(65) + 'Wald' : O.wilson ? ' '.repeat(64) + 'Wilson' : O.agresti ? ' '.repeat(60) + 'Agresti–Coull' : O.jeffreys ? ' '.repeat(63) + 'Jeffreys' : ' '.repeat(60) + 'Binomial exact'), '    Variable |        Obs  Proportion    Std. err.       [' + lvl + '% conf. interval]'] : ['    Variable |        Obs        Mean    Std. err.       [' + lvl + '% conf. interval]'];
    for (const v of vars) { const G = this.cxOwnFmt(v);   // build .153: ci follows the variable's display format
      const a = this.cxNum(v, mk); if (!a) { rows.push(R(this.abbr(v, 12), 12) + ' |' + R(0, 11)); continue; }
      const x = Array.from(a).filter(Number.isFinite), n = x.length; if (!n) { rows.push(R(this.abbr(v, 12), 12) + ' |' + R(0, 11)); continue; }
      // build .161: analytic weights (N counts the rows) and frequency weights (N is their sum)
      if (WT) { let sw = 0, q = 0, m = 0, ss = 0; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && Number.isFinite(WT.a[i])) { q++; sw += WT.a[i]; m += WT.a[i] * a[i]; } if (!q) { rows.push(R(this.abbr(v, 12), 12) + ' |' + R(0, 11)); continue; } m /= sw; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && Number.isFinite(WT.a[i])) ss += WT.a[i] * (a[i] - m) ** 2; const N = PW.wt === 'fw' ? sw : q, se = Math.sqrt(ss / sw / (N - 1)), t = N > 1 ? E.critInv(lv.a, N - 1) : NaN; this._cpR = { N, mean: m, se, lb: m - t * se, ub: m + t * se, level: lvl };
        rows.push(R(this.abbr(v, 12), 12) + ' |' + R(this.fmtN(N), 11) + R(G(m), 12) + R(G(se), 12) + R(G(m - t * se), 16) + R(G(m + t * se), 12)); continue; }
      if (kind === 'means') { const st = E.descNum(Float64Array.from(x), null), se = st.sd / Math.sqrt(n), t = n > 1 ? E.critInv(lv.a, n - 1) : NaN; this._cpR = { N: n, mean: st.mean, se, lb: st.mean - t * se, ub: st.mean + t * se, level: lvl };
        rows.push(R(this.abbr(v, 12), 12) + ' |' + R(this.fmtN(n), 11) + R(G(st.mean), 12) + R(G(se), 12) + R(G(st.mean - t * se), 16) + R(G(st.mean + t * se), 12)); }
      else { if (x.some(z => z !== 0 && z !== 1)) return fail(v + ' is not a 0/1 variable'); const k = x.reduce((u, z) => u + z, 0), r = this.cqPropCi(k, n, lv.a, O); this._cpR = { N: n, proportion: k / n, se: Math.sqrt(k / n * (1 - k / n) / n), lb: r[0], ub: r[1], level: lvl };
        rows.push(R(this.abbr(v, 12), 12) + ' |' + R(this.fmtN(n), 11) + R(G(k / n), 12) + R(G(Math.sqrt(k / n * (1 - k / n) / n)), 12) + R(G(r[0]), 16) + R(G(r[1]), 12) + (r[2] ? r[2] : '')); }
    }
    if (rows.some(r => /\*$/.test(r))) rows.push('', '(*) one-sided, ' + +(100 - lv.a * 50).toFixed(2) + '% confidence interval');
    const tbl = [...head, '-------------+---------------------------------------------------------------', ...rows].join('\n');
    this.cqPrint(s, tbl, this.crIf(kind === 'means' && WT ? this.crCiF(lvl, PW.wt) + '\nt(sapply(' + this.crCols(vars) + ', function(x) ci(as.numeric(x), df$' + this.cdRq(wv) + ')))' : kind === 'means' ? this.crCiF(lvl) + '\nt(sapply(' + this.crCols(vars) + ', function(x) ci(as.numeric(x))))' : vars.map(v => this.crPropI('sum(df$' + this.cdRq(v) + ', na.rm = TRUE)', 'sum(!is.na(df$' + this.cdRq(v) + '))', O, lv.a)).join('\n'), ifs)); return ok();
  }
  // build .132: interval for a variance (or, with sd, a standard deviation): chi-squared, or Bonett (2006) given the kurtosis
  cqVarCi(n, v, k, bon, sdo, lv) {
    const E = this._E, df = n - 1; let lo, hi;
    if (bon) { const z = E.critInv(lv.a, 0), c = n / (n - z), se = c * Math.sqrt((k - (n - 3) / n) / df), l = Math.log(c * v); lo = Math.exp(l - z * se); hi = Math.exp(l + z * se); }
    else { const qc = pr => { let a = 0, b = df + 60 * Math.sqrt(df) + 60; for (let i = 0; i < 200; i++) { const mid = (a + b) / 2; if (E.pChi2(mid, df) > pr) a = mid; else b = mid; } return (a + b) / 2; }; lo = df * v / qc(lv.a / 2); hi = df * v / qc(1 - lv.a / 2); }
    return sdo ? [Math.sqrt(lo), Math.sqrt(hi)] : [lo, hi];
  }
  cqCii(s, kind, toks, O, lv, fail, ok) {
    const E = this._E, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), x = toks.map(Number), lvl = +lv.lv.toFixed(2); if (x.some(v => !Number.isFinite(v))) return fail('cii takes numbers');
    // cii means #exposure #events, poisson: Stata's exact Poisson interval (gamma quantiles), as ci means, poisson
    if ((kind === 'means' && (O.poisson || O.exposure)) || kind === 'pois') { if (x.length !== 2) return fail('cii means #exposure #events, poisson'); const [ex, S] = x; if (!(ex > 0 && S >= 0)) return fail('#exposure must be positive and #events 0 or more');
      const qg = (pr, a) => { if (a <= 0) return 0; let lo = 0, hi = a + 60 * Math.sqrt(a) + 60; for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (1 - E.pChi2(2 * mid, 2 * a) < pr) lo = mid; else hi = mid; } return (lo + hi) / 2; };
      const m = S / ex, se = Math.sqrt(S) / ex, lo = S > 0 ? qg(lv.a / 2, S) / ex : 0, hi = qg(1 - lv.a / 2, S + 1) / ex;
      this.cqPrint(s, [' '.repeat(60) + 'Poisson exact', '    Variable |   Exposure        Mean    Std. err.       [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(63), '             |' + R(G(ex), 11) + R(G(m), 12) + R(G(se), 12) + R(G(lo), 16) + R(G(hi), 12) + (S === 0 ? '*' : ''), ...(S === 0 ? ['(*) one-sided, ' + +(100 - lv.a * 50).toFixed(2) + '% confidence interval'] : [])].join('\n'), 'k <- ' + S + '; t <- ' + ex + '; i <- poisson.test(k, t, conf.level = ' + this.crNum(1 - lv.a) + ')$conf.int   # exact\nc(exposure = t, mean = k / t, SE = sqrt(k) / t, lower = i[1], upper = i[2])'); return ok(); }
    // cii variances #obs #variance (#sd with sd): the chi-squared interval, or Bonett's (2006) with bonett and the kurtosis
    if (kind === 'vars') { const bon = !!(O.bonett || O.bon || O.bone || O.bonet); if (x.length !== (bon ? 3 : 2)) return fail(bon ? 'cii variances #obs #variance #kurtosis, bonett' : 'cii variances #obs #variance'); const [n, v0, k] = x; if (!(Number.isInteger(n) && n > 1 && v0 >= 0)) return fail('#obs must be a whole number above 1 and the variance 0 or more');
      const sdo = !!(O.sd || O.sds || O.stddev), v = sdo ? v0 * v0 : v0, [lo, hi] = this.cqVarCi(n, v, k, bon, sdo, lv);
      this.cqPrint(s, [...(bon ? [' '.repeat(53) + 'Bonett'] : []), '    Variable |        Obs' + (sdo ? '      Std. dev.' : '      Variance ') + '      [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(52), '             |' + R(this.fmtN(n), 11) + R(G(v0), 14) + R(G(lo), 15) + R(G(hi), 12)].join('\n'), this.crVarI(n, this.crNum(v), k, bon, sdo, lv.a)); return ok(); }
    if (kind === 'means') { if (x.length !== 3) return fail('cii means #obs #mean #sd'); const [n, m, sd] = x, se = sd / Math.sqrt(n), t = E.critInv(lv.a, n - 1);
      this.cqPrint(s, ['    Variable |        Obs        Mean    Std. err.       [' + lvl + '% conf. interval]', '-------------+---------------------------------------------------------------', '             |' + R(this.fmtN(n), 11) + R(G(m), 12) + R(G(se), 12) + R(G(m - t * se), 16) + R(G(m + t * se), 12)].join('\n'), 'm <- ' + m + '; s <- ' + sd + '; n <- ' + n + '; h <- qt(' + this.crNum(1 - lv.a / 2) + ', n - 1) * s / sqrt(n)\nc(n = n, mean = m, SE = s / sqrt(n), lower = m - h, upper = m + h)'); return ok(); }
    if (kind === 'props') { if (x.length !== 2) return fail('cii proportions #obs #successes'); const [n, k] = x; if (!(Number.isInteger(n) && Number.isInteger(k) && k >= 0 && k <= n && n > 0)) return fail('#successes must be a whole number from 0 to #obs'); const r = this.cqPropCi(k, n, lv.a, O);
      this.cqPrint(s, [(O.wald ? ' '.repeat(65) + 'Wald' : O.wilson ? ' '.repeat(64) + 'Wilson' : O.agresti ? ' '.repeat(60) + 'Agresti–Coull' : O.jeffreys ? ' '.repeat(63) + 'Jeffreys' : ' '.repeat(60) + 'Binomial exact'), '    Variable |        Obs  Proportion    Std. err.       [' + lvl + '% conf. interval]', '-------------+---------------------------------------------------------------', '             |' + R(this.fmtN(n), 11) + R(G(k / n), 12) + R(G(Math.sqrt(k / n * (1 - k / n) / n)), 12) + R(G(r[0]), 16) + R(G(r[1]), 12) + (r[2] || '')].join('\n'), this.crPropI(k, n, O, lv.a)); return ok(); }
    return fail('cii: use  cii means #obs #mean #sd,  cii proportions #obs #successes  or  cii variances #obs #variance');
  }
  // proportion intervals: exact (Clopper–Pearson, Stata's default), Wald, Wilson, Agresti–Coull, Jeffreys
  cqPropCi(k, n, a, O) {
    const p = k / n, z = this.cqInv(t => this.cqPhi(t), 1 - a / 2, -40, 40, true);
    if (O.wald) { const se = Math.sqrt(p * (1 - p) / n); return [p - z * se, p + z * se]; }
    if (O.wilson) { const d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [c - h, c + h]; }
    if (O.agresti) { const nn = n + z * z, pp = (k + z * z / 2) / nn, h = z * Math.sqrt(pp * (1 - pp) / nn); return [pp - h, pp + h]; }
    const qb = (q, A, B) => this.cqInv(x => this.cqBetai(A, B, x), q, 0, 1, true);
    if (O.jeffreys) return [k === 0 ? 0 : qb(a / 2, k + 0.5, n - k + 0.5), k === n ? 1 : qb(1 - a / 2, k + 0.5, n - k + 0.5)];
    const lo = k === 0 ? 0 : qb(a / 2, k, n - k + 1), hi = k === n ? 1 : qb(1 - a / 2, k + 1, n - k);
    return [lo, hi, k === 0 || k === n ? '*' : ''];
  }
  // the regularized incomplete beta I_x(A, B) from the engine's F tail: I_x(A, B) = Ftail(2B, 2A, A(1-x)/(Bx))
  cqBetai(A, B, x) { if (x <= 0) return 0; if (x >= 1) return 1; return this._E.pF(A * (1 - x) / (B * x), 2 * B, 2 * A); }
  cqSdtest(s, T, O, maskOf, list, fail, ok) {
    const ifs = this.cxSplit(s).ifs, E = this._E, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), lv = this.cqLevel(O); if (lv.err) return fail(lv.err); const mk = maskOf(), lvl = +lv.lv.toFixed(2);
    const stat = (x, lab) => { const st = E.descNum(Float64Array.from(x), null), n = st.n, se = st.sd / Math.sqrt(n), t = E.critInv(lv.a, n - 1); return { n, sd: st.sd, line: R(this.abbr(String(lab), 8), 8) + ' |' + R(this.fmtN(n), 8) + R(G(st.mean), 12) + R(G(se), 12) + R(G(st.sd), 12) + R(G(st.mean - t * se), 12) + R(G(st.mean + t * se), 12) }; };
    const head = (w) => ['', w, '-'.repeat(78), (w === 'One-sample test of variance' || !O.by ? 'Variable' : '   Group') + ' |     Obs        Mean    Std. err.   Std. dev.   [' + lvl + '% conf. interval]', '---------+' + '-'.repeat(68)];
    const tails = (lo, hi) => [lo, hi, 2 * Math.min(lo, hi)];
    const joined = T.join(' '); let m;
    if ((m = joined.match(/^(\S+)\s*==\s*(-?[\d.]+)$/))) {
      const v = list([m[1]])[0], sd0 = Number(m[2]), a = this.cxNum(v, mk); if (!a) return fail(v + ' is not numeric'); const x = Array.from(a).filter(Number.isFinite); if (x.length < 2) return fail('insufficient observations'); if (!(sd0 > 0)) return fail('the hypothesized standard deviation must be positive');
      const A = stat(x, v), df = A.n - 1, c = df * A.sd * A.sd / (sd0 * sd0), up = E.pChi2(c, df), [lo, hi, two] = tails(1 - up, up);
      this._cpR = { N: A.n, sd: A.sd, chi2: c, df, p_l: lo, p_u: hi, p: Math.min(1, two) };
      this.cqPrint(s, [...head('One-sample test of variance'), A.line, '-'.repeat(78), '    sd = sd(' + v + ')' + ' '.repeat(Math.max(1, 42 - v.length)) + 'c = chi2 = ' + R(c.toFixed(4), 8), 'H0: sd = ' + this.cqNum(sd0) + ' '.repeat(Math.max(1, 39 - this.cqNum(sd0).length)) + 'Degrees of freedom = ' + R(df, 8), '', '    Ha: sd < ' + this.cqNum(sd0) + '                 Ha: sd != ' + this.cqNum(sd0) + '                   Ha: sd > ' + this.cqNum(sd0), ' Pr(C < c) = ' + lo.toFixed(4) + '         2*(C < c) = ' + Math.min(1, two).toFixed(4) + '           Pr(C > c) = ' + hi.toFixed(4)].join('\n'), this.crIf(this.crSd({ v, s0: sd0 }, lvl), ifs)); return ok();
    }
    let g1, g2, l1, l2, v;
    if (O.by) { if (T.length !== 1) return fail('sdtest: use  sdtest y, by(group)'); v = list(T)[0]; const gv = list([O.by])[0], a = this.cxNum(v, mk); if (!a) return fail(v + ' is not numeric'); const groups = this.cqGroups([gv], mk).filter(x => x[0] != null); if (groups.length !== 2) return fail(groups.length > 2 ? 'more than 2 groups found, only 2 allowed' : 'only one group found'); const col = this._raw.cols[this._raw.names.indexOf(gv)].a;
      [g1, g2] = groups.map(gg => { const out = []; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && col[i] === gg[0]) out.push(a[i]); return out; }); [l1, l2] = groups.map(gg => this.cqValText(gv, gg[0])); }
    else if ((m = joined.match(/^(\S+)\s*==\s*(\S+)$/))) { const [x1, x2] = list([m[1], m[2]]), a = this.cxNum(x1, mk), b = this.cxNum(x2, mk); if (!a || !b) return fail('sdtest needs numeric variables'); g1 = Array.from(a).filter(Number.isFinite); g2 = Array.from(b).filter(Number.isFinite); l1 = x1; l2 = x2; }
    else return fail('sdtest: use  sdtest y, by(group)   or   sdtest y == #   or   sdtest y1 == y2');
    if (g1.length < 2 || g2.length < 2) return fail('insufficient observations');
    const A = stat(g1, l1), B = stat(g2, l2), C = stat(g1.concat(g2), 'Combined'), f = (A.sd * A.sd) / (B.sd * B.sd), d1 = A.n - 1, d2 = B.n - 1, up = E.pF(f, d1, d2), [lo, hi, two] = tails(1 - up, up);
    this._cpR = { N_1: A.n, N_2: B.n, sd_1: A.sd, sd_2: B.sd, F: f, df_1: d1, df_2: d2, p_l: lo, p_u: hi, p: Math.min(1, two) };
    const ratio = O.by ? 'ratio = sd(' + l1 + ') / sd(' + l2 + ')' : 'ratio = sd(' + l1 + ') / sd(' + l2 + ')';
    this.cqPrint(s, [...head('Variance ratio test'), A.line, B.line, '---------+' + '-'.repeat(68), C.line, '-'.repeat(78), '    ' + ratio + ' '.repeat(Math.max(1, 62 - ratio.length)) + 'f = ' + R(f.toFixed(4), 8), 'H0: ratio = 1' + ' '.repeat(36) + 'Degrees of freedom = ' + R(d1 + ', ' + d2, 8), '', '    Ha: ratio < 1               Ha: ratio != 1                 Ha: ratio > 1', '  Pr(F < f) = ' + lo.toFixed(4) + '         2*Pr(F ' + (f < 1 ? '<' : '>') + ' f) = ' + Math.min(1, two).toFixed(4) + '           Pr(F > f) = ' + hi.toFixed(4)].join('\n'),
      this.crIf(this.crSd(O.by ? { v, by: list([O.by])[0] } : { v: l1, v2: l2 }, lvl), ifs)); return ok();
  }
  // egen newvar = fcn(arguments) [if] [, by(varlist)]
  // build .123: recode as Stata runs it — rules in parentheses or written out (min/69=1 70/72=2 73/max=3), numbers, ranges
  // a/b with min and max, missing, nonmissing, else (*), the missing literals, labels in quotes; the first rule a value
  // fits decides; values no rule covers stay as they are; generate() / prefix() make new variables (out-of-sample rows
  // missing unless copyrest), label() names the value label; if restricts the rows changed
  cqRecode(s, fail, ok) {
    const raw = this._raw, rcode = v => 'df$' + (/^[A-Za-z.][\w.]*$/.test(v) ? v : '`' + v + '`');
    let body = s.replace(/^\s*rec\w*\s+/i, ''), opt = '';
    const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const O = this.cxOpts(opt.replace(/"[^"]*"/g, m => m.replace(/[()]/g, ' ')));
    const bad = Object.keys(O).find(k => !/^(g|ge|gen|gene|gener|genera|generat|generate|pre|pref|prefi|prefix|l|la|lab|labe|label|copy|copyr|copyre|copyres|copyrest|t|te|tes|test)$/.test(k)); if (bad) return fail('option ' + bad + ' not allowed');
    const XP = this.exParts('recode ' + body), ifs = XP.ifs, inr = XP.inr; body = XP.body.replace(/^recode\s*/, '');   // build .154: in as well as if
    // the variables, then the rules
    let vtxt = '', rules = [];
    const lex = t => { const out = []; String(t).replace(/"([^"]*)"|=|[^\s="]+/g, (m, qs) => { out.push(qs !== undefined ? { q: qs } : m); return ''; }); return out; };
    const ruleOf = toks => { const k = toks.indexOf('='); if (k < 1) return null; const lhs = toks.slice(0, k), rhs = toks.slice(k + 1); if (!rhs.length || typeof rhs[0] !== 'string') return null; const tv = rhs[0], lab = rhs[1] && rhs[1].q !== undefined ? rhs[1].q : null; if (rhs.length > (lab !== null ? 2 : 1)) return null;
      const to = /^\.[a-z]?$/.test(tv) ? NaN : Number(tv), tx = tv.length === 2 && tv[0] === '.' && Number.isNaN(to) ? tv.charCodeAt(1) - 96 : 0; if (!/^\.[a-z]?$/.test(tv) && !Number.isFinite(to)) return null;
      const items = []; for (const it of lhs) { if (typeof it !== 'string') return null; const w = it.toLowerCase();
        if (/^(else|\*)$/.test(w)) items.push({ k: 'else' }); else if (/^miss(i|in|ing)?$|^missing$/.test(w)) items.push({ k: 'miss' }); else if (/^nonmiss(i|in|ing)?$|^nonmissing$/.test(w)) items.push({ k: 'nonmiss' });
        else if (/^\.[a-z]?$/.test(w)) items.push({ k: 'mv', x: w.length > 1 ? w.charCodeAt(1) - 96 : 0 });
        else if (w.includes('/')) { const [a, b] = w.split('/'); const lo = a === 'min' ? -Infinity : Number(a), hi = b === 'max' ? Infinity : Number(b); if (Number.isNaN(lo) || Number.isNaN(hi) || a === '' || b === '') return null; items.push({ k: 'rng', lo, hi, a, b }); }
        else { const n = Number(w); if (!Number.isFinite(n) || w === '') return null; items.push({ k: 'num', v: n }); } }
      return { items, to, tx, tv, lab }; };
    if (/\(/.test(body)) { const at = body.indexOf('('); vtxt = body.slice(0, at); const rest = body.slice(at); let m; const re = /\(((?:"[^"]*"|[^()"])*)\)/g;   // build .154: a label may hold brackets, "Q1 (lowest)"
      while ((m = re.exec(rest))) { const r = ruleOf(lex(m[1])); if (!r) return fail('invalid syntax\n(recode: rule (' + m[1].trim() + ') is not understood, e.g. (1 2 = 1 "low") (3/max = 2))'); rules.push(r); }
      if (rest.replace(re, '').trim()) return fail('invalid syntax\n(recode: put each rule in parentheses, e.g.  recode x (1/3 = 1) (4/5 = 2))'); }
    else { const tk = lex(body); let i = 0; const isRuleTok = t => typeof t !== 'string' || t === '=' || /^[\d.\-*\/]/.test(t) || /\//.test(t) || /^(min|max|else|miss(ing)?|nonmiss(ing)?)$/i.test(t) || (tk[tk.indexOf(t) + 1] === '=');
      while (i < tk.length && !isRuleTok(tk[i])) i++; vtxt = tk.slice(0, i).join(' ');
      let cur = []; for (let j = i; j < tk.length; j++) { cur.push(tk[j]); const k = cur.indexOf('='); if (k >= 0 && cur.length > k + 1) { const nx = tk[j + 1]; if (nx && typeof nx !== 'string' && cur.length === k + 2) continue; const r = ruleOf(cur); if (!r) return fail('recode: rule ' + cur.map(t => typeof t === 'string' ? t : '"' + t.q + '"').join(' ') + ' is not understood'); rules.push(r); cur = []; } }
      if (cur.length) return fail('recode: rule ' + cur.map(t => typeof t === 'string' ? t : '"' + t.q + '"').join(' ') + ' has no = new value'); }
    if (!rules.length) return fail('recode needs rules, e.g.  recode x (1/3 = 1) (4/5 = 2), generate(x3)');
    if (rules.some((r, k) => r.items.some(it => it.k === 'else') && (k !== rules.length - 1 || r.items.length > 1))) return fail('recode: else (or *) must be the last rule, alone on its side of =');
    const L = this.cxVarlist(vtxt.trim()); if (!vtxt.trim()) return fail('varlist required'); if (L.bad.length) return fail(this.cxMissing(L.bad[0])); const vars = L.vars;
    for (const v of vars) if (raw.cols[raw.names.indexOf(v)].k !== 'n') return fail('recode only allows numeric variables\n(' + v + ' is text: use  replace … if …)');
    const gen = O.generate || O.gen || O.g || O.gener || O.genera || O.generat || O.ge || O.gene || null, pre = O.prefix || O.pre || O.pref || O.prefi || null;
    if (gen === true || pre === true) return fail('generate() and prefix() need names');
    if (gen && pre) return fail('generate() and prefix() cannot be combined');
    const outs = gen ? String(gen).trim().split(/\s+/) : pre ? vars.map(v => pre + v) : vars.slice();
    if (outs.length !== vars.length) return fail('generate() needs one new name for each variable (' + vars.length + ')');
    if (gen || pre) for (const o of outs) { const e = this.exBadName(o); if (e) return fail(e); if (raw.names.includes(o)) return fail('variable ' + o + ' already defined'); }
    if (rules.some(r => r.lab !== null) && !gen && !pre && vars.length > 1 && !O.label) return fail('labels in the rules need generate() or label() with several variables');
    let mk = null; if (ifs || inr || this.mask()) { try { mk = this.cdRows(ifs, inr); } catch (e) { return fail(String(e && e.message || e)); } }
    const fits = (it, x, k) => it.k === 'else' ? true : it.k === 'miss' ? Number.isNaN(x) : it.k === 'mv' ? Number.isNaN(x) && k === it.x : it.k === 'nonmiss' ? !Number.isNaN(x) : Number.isNaN(x) ? false : it.k === 'num' ? x === it.v : x >= it.lo && x <= it.hi;
    const copy = !!(O.copyrest || O.copy || O.copyr || O.copyre || O.copyres), msgs = [], rl = [];
    this.snap('recode ' + vars.join(' ')); this.clearMemo();
    vars.forEach((v, j) => { const i0 = raw.names.indexOf(v), c0 = raw.cols[i0], nc = this.numCore ? this.numCore(v) : null, src = Float64Array.from(c0.k === 'n' ? c0.a : nc.a, x => x == null || !Number.isFinite(x) ? NaN : x), out = new Float64Array(src.length); let ch = 0, ox = null; const st0 = this.cqStorage(v)[0], hit = [];
      for (let i = 0; i < src.length; i++) { const x = src[i], xk = c0.x && x !== x ? c0.x[i] : 0; let y = x, yk = xk; if (mk && !mk[i]) { if ((gen || pre) && !copy) { y = NaN; yk = 0; } } else { for (const r of rules) if (r.items.some(it => fits(it, x, xk))) { y = r.to; yk = r.tx; break; } if (!(y === x || (y !== y && x !== x && yk === xk))) ch++; } out[i] = y; hit.push(i); if (yk) (ox || (ox = new Uint8Array(src.length)))[i] = yk; }
      // build .154: the storage type is the source's, or the next one that holds the new values; a new variable shows with %9.0g
      const tgt = outs[j], ty = this.exPromote(st0, hit, out) || st0, col = ox ? { k: 'n', a: out, x: ox } : { k: 'n', a: out }; raw.stype = raw.stype || {}; raw.stype[tgt] = ty; if (gen || pre) (raw.vfmts = raw.vfmts || {})[tgt] = '%9.0g'; if (ty === 'float') for (let i = 0; i < out.length; i++) out[i] = Math.fround(out[i]);
      if (gen || pre) this.addDerivedCol(tgt, col, 'RECODE of ' + v + (raw.labels[i0] ? ' (' + raw.labels[i0] + ')' : ''), 'gen');
      else { raw.cols[i0] = col; this.clearMemo(); this.setState(st => ({ cols: st.cols.map((c, k) => k === i0 ? this._E.profileCol(raw, i0, st.autoScreen) : c) })); }
      const labs = rules.filter(r => r.lab !== null && (Number.isFinite(r.to) || r.tx)).map(r => r.tx ? { ...r, to: 2147483621 + r.tx } : r); if (labs.length) { raw.vlabs = raw.vlabs || {}; const prev = !(gen || pre) && raw.vlabs[tgt] ? new Map(raw.vlabs[tgt]) : new Map(); labs.forEach(r => prev.set(r.to, r.lab)); raw.vlabs[tgt] = prev; const ln = O[Object.keys(O).find(k => /^lab?e?l?$|^l$/.test(k))]; raw.vlabNames = raw.vlabNames || {}; if (ln && ln !== true) raw.vlabNames[tgt] = String(ln).trim(); else if (gen || pre) delete raw.vlabNames[tgt]; }
      msgs.push(gen || pre ? '(' + this.fmtN(ch) + ' differences between ' + v + ' and ' + tgt + ')' : '(' + this.fmtN(ch) + ' changes made to ' + v + ')');
      // R: the same rules, first fit wins, values no rule covers left as they are
      const xv = rcode(v), cond = it => it.k === 'else' ? 'TRUE' : it.k === 'miss' ? 'is.na(x)' : it.k === 'mv' ? (it.x ? 'haven::is_tagged_na(x, "' + String.fromCharCode(96 + it.x) + '")' : 'is.na(x)') : it.k === 'nonmiss' ? '!is.na(x)' : it.k === 'num' ? 'x %in% ' + it.v : it.lo === -Infinity && it.hi === Infinity ? '!is.na(x)' : it.lo === -Infinity ? 'x <= ' + it.hi : it.hi === Infinity ? 'x >= ' + it.lo : '(x >= ' + it.lo + ' & x <= ' + it.hi + ')';
      rl.push('x <- ' + xv + '; y <- ' + (gen || pre ? (mk ? (copy ? 'x' : 'ifelse(keep, x, NA)') : 'x') : 'x') + '; todo <- ' + (mk ? 'keep' : 'rep(TRUE, length(x))'), ...rules.map(r => 'i <- todo & (' + r.items.map(cond).join(' | ') + ') %in% TRUE; y[i] <- ' + (Number.isNaN(r.to) ? 'NA' : r.to) + '; todo <- todo & !i'), rcode(tgt) + ' <- y');
      if (labs.length) rl.push('# value labels: ' + labs.map(r => r.to + ' = "' + r.lab + '"').join(', ')); });
    this._dataRev = (this._dataRev || 0) + 1; this.clearMemo(); this.setState(st => ({ dver: (st.dver || 0) + 1 }));   // build .154: the old values were kept in memory for the next table (tabulate after recode in place)
    if (mk) rl.unshift('keep <- ' + (ifs ? 'with(df, ' + (this.rIf ? this.rIf(ifs) : ifs) + ') %in% TRUE' : 'rep(TRUE, nrow(df))'));
    this.pushLog({ t: 'stata', stata: s, r: rl.join('\n'), tbl: msgs.join('\n'), res: '' });
    return ok(msgs.join(' '));
  }
  // build .153: egen reads its argument, if and options as Stata does ([D] egen): several arguments inside the brackets
  // (rank(y) if !missing(y, x1, x2)), an expression of any kind, by: or by(); options it cannot carry out are refused
  cqEgen(s, fail, ok) {
    const raw = this._raw, E = this._E, n = raw.n, shown = this._byShown || s, P = this.exParts(s), O = this.cxOpts(P.opt.replace(/"[^"]*"/g, q => q.replace(/[()]/g, ' '))), m = P.body.match(/^egen\s+(?:(byte|int|long|float|double|str\d*)\s+)?([^\s=]+)\s*=\s*([A-Za-z]\w*)\s*\(([\s\S]*)\)\s*$/);
    if (!m) return fail('invalid syntax\n(use  egen newvar = mean(x), by(group)   or   by group: egen newvar = mean(x))');
    const gen = m[2], fn = m[3] === 'sum' ? 'total' : m[3], arg = m[4].trim(), typ = m[1] || '';
    { const e = this.exBadName(gen); if (e) return fail(e); } if (raw.names.includes(gen)) return fail('variable ' + gen + ' already defined');
    const OPT = { max: ['missing'], min: ['missing'], total: ['missing'], rowtotal: ['missing'], tag: ['missing'], group: ['missing', 'autotype', 'label', 'lname', 'truncate'], rank: ['field', 'track', 'unique'], std: ['mean', 'sd', 'std'], pctile: ['p', 'autotype'], median: ['autotype'], iqr: ['autotype'], rowpctile: ['p'], mode: ['minmode', 'maxmode', 'nummode', 'missing'], pc: ['prop'], cut: ['at', 'group', 'icodes', 'label'], concat: ['format', 'decode', 'maxlength', 'punct'], ends: ['punct', 'trim', 'head', 'last', 'tail'], seq: ['from', 'to', 'block'], anycount: ['values'], anymatch: ['values'], anyvalue: ['values'], rownonmiss: ['strok'] };
    const BY = ['count', 'iqr', 'kurt', 'mad', 'max', 'mdev', 'mean', 'median', 'min', 'mode', 'pc', 'pctile', 'rank', 'sd', 'seq', 'skew', 'std', 'total'], ROW = ['rowmean', 'rowtotal', 'rowmin', 'rowmax', 'rowmiss', 'rownonmiss', 'rowsd', 'rowfirst', 'rowlast', 'rowmedian', 'rowpctile'], OTH = ['group', 'tag', 'cut', 'concat', 'diff', 'ends', 'anycount', 'anymatch', 'anyvalue'];
    if (![...BY, ...ROW, ...OTH].includes(fn)) return fail('unknown egen function ' + fn + '()\n(available here: ' + [...BY, ...ROW, ...OTH].sort().join(' ') + ')');
    const o = {}; for (const k of Object.keys(O)) { if (k === 'by') { o.by = O.by; continue; } const h = (OPT[fn] || []).find(q => q === k) || (OPT[fn] || []).filter(q => q.startsWith(k) && k.length >= 3)[0]; if (!h) return fail('option ' + k + ' not allowed'); o[h] = O[k]; }
    { const ps = P.opt.match(/punct\(\s*(?:"([^"]*)"|([^)]*))\s*\)/i); if (ps) o.punct = ps[1] !== undefined ? ps[1] : ps[2]; }
    let by = this._byCtx ? this._byCtx.vars : []; if (o.by) { if (by.length) return fail('option by() may not be combined with by'); const L = this.cxVarlist(String(o.by)); if (L.bad.length) return fail(this.cxMissing(L.bad[0])); by = L.vars; } if (by.length && !BY.includes(fn)) return fail('egen ' + fn + '() may not be combined with by');
    const vl = t => { const L = this.cxVarlist(t.replace(/,/g, ' ')); if (L.bad.length) throw new Error(this.cxMissing(L.bad[0])); if (!L.vars.length) throw new Error('varlist required'); return L.vars; }, colOf = v => raw.cols[raw.names.indexOf(v)], q = v => this.cdRq(v), lev = (c, i) => { const x = c.a[i]; return c.k === 'n' ? (Number.isFinite(x) ? x : this.exMiss(c.x ? c.x[i] : 0)) : x == null ? '' : String(x); }, isMs = x => typeof x === 'number' ? this.exMissK(x) >= 0 : x === '';
    let out = new Float64Array(n).fill(NaN), text = null, rcode = '', rwhole = '', ty = typ || 'float', label = '', lab = null;
    try {
      const mk = this.cdRows(P.ifs, P.inr), use = i => !mk || mk[i], rows = this.exRows().filter(use), num = v => { const a = this.cxNum(v, null); if (!a) throw new Error('type mismatch\n(' + v + ' is text; egen ' + fn + '() needs numbers)'); return a; };
      const vals = ex => { if (!ex) throw new Error('invalid syntax\n(' + fn + '() needs an argument)'); const r = this.stataCond(ex, { values: true, mask: mk }); if (r.error) throw new Error(r.error); if (r.str) throw new Error('type mismatch\n(egen ' + fn + '() needs a number)'); return r.vals; };
      // the group of each row: the by: prefix, or by()
      const gi = new Int32Array(n); let ng = 1; if (by.length) { const cs = by.map(colOf), map = new Map(); for (const i of rows) { const k = cs.map(c => lev(c, i)).join('\u0001'); if (!map.has(k)) map.set(k, map.size); gi[i] = map.get(k); } ng = map.size; }
      const bins = a => { const B = Array.from({ length: ng }, () => []); for (const i of rows) if (Number.isFinite(a[i])) B[gi[i]].push(i); return B; }, each = (a, f) => { const V = bins(a).map(b => f(b.map(i => a[i]))); for (const i of rows) out[i] = V[gi[i]]; };
      const pct = (b, p) => b.length ? this.cxPct(E.descNum(Float64Array.from(b), null), p) : NaN, mean = b => b.length ? b.reduce((t, v) => t + v, 0) / b.length : NaN, mom = (b, k) => { const u = mean(b); return b.reduce((t, v) => t + (v - u) ** k, 0) / b.length; }, sd = b => b.length > 1 ? Math.sqrt(mom(b, 2) * b.length / (b.length - 1)) : NaN;
      const mn = b => { let z = Infinity; for (const v of b) if (v < z) z = v; return b.length ? z : NaN; }, mx = b => { let z = -Infinity; for (const v of b) if (v > z) z = v; return b.length ? z : NaN; }, P1 = d => { const p = d === undefined || d === true ? 50 : Number(d); if (!(p > 0 && p < 100)) throw new Error('p() must be between 0 and 100'); return p / 100; };
      const RF = { mean: 'mean(v, na.rm = TRUE)', sd: 'sd(v, na.rm = TRUE)', total: o.missing ? 'if (all(is.na(v))) NA else sum(v, na.rm = TRUE)' : 'sum(v, na.rm = TRUE)', min: 'if (all(is.na(v))) NA else min(v, na.rm = TRUE)', max: o.missing ? 'max(v)' : 'if (all(is.na(v))) NA else max(v, na.rm = TRUE)', median: 'quantile(v, 0.5, type = 2, na.rm = TRUE)', count: 'sum(!is.na(v))', pctile: 'quantile(v, ' + (Number(o.p || 50) / 100) + ', type = 2, na.rm = TRUE)', iqr: 'IQR(v, na.rm = TRUE, type = 2)', mad: 'median(abs(v - median(v, na.rm = TRUE)), na.rm = TRUE)', mdev: 'mean(abs(v - mean(v, na.rm = TRUE)), na.rm = TRUE)', rank: 'rank(' + (o.field ? '-v' : 'v') + ', na.last = "keep"' + (o.field || o.track ? ', ties.method = "min"' : o.unique ? ', ties.method = "first"' : '') + ')', std: (o.mean !== undefined ? this.crNum(Number(o.mean)) + ' + ' : '') + (o.sd !== undefined || o.std !== undefined ? this.crNum(Number(o.sd !== undefined ? o.sd : o.std)) + ' * ' : '') + '(v - mean(v, na.rm = TRUE)) / sd(v, na.rm = TRUE)', pc: (o.prop ? '' : '100 * ') + 'v / sum(v, na.rm = TRUE)', skew: 'mean((v - mean(v, na.rm = TRUE))^3, na.rm = TRUE) / mean((v - mean(v, na.rm = TRUE))^2, na.rm = TRUE)^1.5', kurt: 'mean((v - mean(v, na.rm = TRUE))^4, na.rm = TRUE) / mean((v - mean(v, na.rm = TRUE))^2, na.rm = TRUE)^2' };
      if (fn === 'seq') { const f = o.from === undefined ? 1 : Number(o.from), b = o.block === undefined ? 1 : Number(o.block), cnt = new Int32Array(ng), size = new Int32Array(ng); for (const i of rows) size[gi[i]]++; for (const i of rows) { const g = gi[i], t = o.to === undefined ? size[g] : Number(o.to), len = Math.abs(t - f) + 1, k = Math.floor(cnt[g]++ / b) % len; out[i] = f + (t < f ? -k : k); } rcode = 'seq_len(nrow(df))   # egen seq()'; }
      else if (fn === 'mode') { const v = vl(arg)[0], c = colOf(v), str = c.k !== 'n', B = Array.from({ length: ng }, () => new Map()); for (const i of rows) { const x = lev(c, i); if (isMs(x) && !o.missing) continue; const M = B[gi[i]]; M.set(x, (M.get(x) || 0) + 1); } const V = B.map(M => { if (!M.size) return null; const hi = Math.max(...M.values()), L = [...M.entries()].filter(e => e[1] === hi).map(e => e[0]).sort((a, b) => a < b ? -1 : a > b ? 1 : 0); return L.length === 1 || o.minmode ? L[0] : o.maxmode ? L[L.length - 1] : o.nummode ? (L[Number(o.nummode) - 1] === undefined ? null : L[Number(o.nummode) - 1]) : null; }); if (str) { text = new Array(n).fill(''); for (const i of rows) text[i] = V[gi[i]] == null ? '' : V[gi[i]]; } else for (const i of rows) { const z = V[gi[i]]; out[i] = z == null || isMs(z) ? NaN : z; } rcode = 'ave(df$' + q(v) + ', FUN = function(v) as.numeric(names(which.max(table(v)))))'; }
      else if (BY.includes(fn)) { const a = fn === 'count' && (() => { const L = this.cxVarlist(arg); return !L.bad.length && L.vars.length === 1 && colOf(L.vars[0]).k !== 'n'; })() ? Float64Array.from(colOf(this.cxVarlist(arg).vars[0]).a, x => x == null || x === '' ? NaN : 1) : vals(arg);
        if (fn === 'mean') each(a, mean); else if (fn === 'sd') each(a, sd); else if (fn === 'total') each(a, b => b.length || !o.missing ? b.reduce((t, v) => t + v, 0) : NaN); else if (fn === 'count') each(a, b => b.length); else if (fn === 'median') each(a, b => pct(b, 0.5)); else if (fn === 'pctile') { const p = P1(o.p); each(a, b => pct(b, p)); } else if (fn === 'iqr') each(a, b => pct(b, 0.75) - pct(b, 0.25));
        else if (fn === 'min') each(a, mn); else if (fn === 'max') { each(a, mx); if (o.missing) { const any = new Uint8Array(ng); for (const i of rows) if (!Number.isFinite(a[i])) any[gi[i]] = 1; for (const i of rows) if (any[gi[i]]) out[i] = NaN; } }
        else if (fn === 'skew') each(a, b => b.length ? mom(b, 3) / mom(b, 2) ** 1.5 : NaN); else if (fn === 'kurt') each(a, b => b.length ? mom(b, 4) / mom(b, 2) ** 2 : NaN); else if (fn === 'mdev') each(a, b => { const u = mean(b); return mean(b.map(v => Math.abs(v - u))); }); else if (fn === 'mad') each(a, b => { const u = pct(b, 0.5); return pct(b.map(v => Math.abs(v - u)), 0.5); });
        else if (fn === 'pc') { const T = bins(a).map(b => b.reduce((t, i) => t + a[i], 0)); for (const i of rows) if (Number.isFinite(a[i])) out[i] = (o.prop ? 1 : 100) * a[i] / T[gi[i]]; }
        else if (fn === 'std') { const M = o.mean !== undefined ? Number(o.mean) : 0, S = o.sd !== undefined ? Number(o.sd) : o.std !== undefined ? Number(o.std) : 1; for (const b of bins(a)) { const x = b.map(i => a[i]), u = mean(x), z = sd(x); for (const i of b) out[i] = M + S * (a[i] - u) / z; } }
        else if (fn === 'rank') for (const b of bins(a)) { const idx = b.slice().sort((p, r) => o.field ? a[r] - a[p] : a[p] - a[r]); for (let k = 0; k < idx.length;) { let j = k; while (j + 1 < idx.length && a[idx[j + 1]] === a[idx[k]]) j++; for (let w = k; w <= j; w++) out[idx[w]] = o.field || o.track ? k + 1 : o.unique ? w + 1 : (k + j) / 2 + 1; k = j + 1; } }
        if (fn === 'rank') label = (o.field ? 'field ' : o.track ? 'track ' : o.unique ? 'unique ' : '') + 'rank of (' + arg + ')'; else if (fn === 'std') label = 'Standardized values of ' + arg;   // build .154: Stata's labels
        rcode = 'ave(' + (/^[A-Za-z_]\w*$/.test(arg) ? (colOf(this.cxVarFind(arg) || arg).k === 'n' ? 'df$' + q(this.cxVarFind(arg) || arg) : 'ifelse(df$' + q(this.cxVarFind(arg) || arg) + ' %in% c("", NA), NA, 1)') : 'with(df, ' + (this.stataCond(arg, { values: true, rOnly: true }).r || arg) + ')') + by.map(v => { const c = colOf(v), na = c.k === 'n' ? rows.some(i => !Number.isFinite(c.a[i])) : false; return na ? ', factor(df$' + q(v) + ', exclude = NULL)' : ', df$' + q(v); }).join('') + ', FUN = function(v) ' + RF[fn] + ')'; }
      else if (fn === 'group' || fn === 'tag') {
        const vars = vl(arg), cs = vars.map(colOf), key = i => cs.map(c => lev(c, i)), seen = new Map(), in0 = [];
        for (const i of rows) { const k = key(i); if (!o.missing && k.some(isMs)) continue; in0.push(i); const t = k.join('\u0001'); if (!seen.has(t)) seen.set(t, { k, i }); }
        if (fn === 'tag') { ty = typ || 'byte'; for (const i of this.exRows()) out[i] = 0; for (const z of seen.values()) out[z.i] = 1; label = 'tag(' + vars.join(' ') + ')'; rcode = 'as.integer(!duplicated(df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')])' + (o.missing ? ')' : ' & complete.cases(df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]))'); }
        else { const G = [...seen.entries()].sort((a, b) => { for (let j = 0; j < cs.length; j++) { const x = a[1].k[j], y = b[1].k[j]; if (x !== y) return x < y ? -1 : 1; } return 0; }); const id = new Map(G.map((g, k) => [g[0], k + 1])); for (const i of in0) out[i] = id.get(key(i).join('\u0001')); label = 'group(' + vars.join(' ') + ')';
          if (o.autotype) ty = G.length <= 100 ? 'byte' : G.length <= 32740 ? 'int' : 'long';
          if (o.label || o.lname) { const cut = Number((String(P.opt).match(/truncate\(\s*(\d+)\s*\)/i) || [])[1]) || 0, nm = String(o.lname || (o.label === true ? gen : String(o.label).split(/[\s,]/)[0]) || gen).trim() || gen; if (this.exLabelSet(nm) && !/\breplace\b/i.test(P.opt)) throw new Error('value label ' + nm + ' already defined'); lab = { nm, map: new Map(G.map((g, k) => [k + 1, g[1].k.map((x, j) => { const L = raw.vlabs && raw.vlabs[vars[j]], mk2 = typeof x === 'number' ? this.exMissK(x) : -1; const t = typeof x !== 'number' ? x : L && L.has(mk2 > 0 ? 2147483621 + mk2 : x) ? L.get(mk2 > 0 ? 2147483621 + mk2 : x) : mk2 >= 0 ? '.' + (mk2 ? String.fromCharCode(96 + mk2) : '') : this.cqNum(x); return cut ? t.slice(0, cut) : t; }).join(' ')])) }; }
          const cols = 'df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]', nm = rows.some(i => cs.some(c => isMs(lev(c, i))));   // build .158: missing, and text that is empty
          rcode = 'as.integer(interaction(' + (o.missing && nm ? 'lapply(' + cols + ', ' + (cs.some(c => c.k === 's') ? 'function(v) if (is.character(v)) factor(replace(v, is.na(v), "")) else addNA(v)' : 'addNA') + ')' : nm && cs.some(c => c.k === 's') ? 'lapply(' + cols + ', function(v) replace(v, v %in% "", NA))' : cols) + ', drop = TRUE, lex.order = TRUE))'; }
      }
      else if (fn === 'cut') { const a = num(vl(arg)[0]); let cuts; if ((o.at === undefined) === (o.group === undefined)) throw new Error('either at() or group() is required'); if (o.at !== undefined) { cuts = this.cqNumlist(String(o.at).replace(/,/g, ' ')).map(Number); if (cuts.some((x, k) => k && x <= cuts[k - 1])) throw new Error('invalid numlist has elements out of order'); }
        const code = o.icodes || o.label || o.group !== undefined;
        if (o.group !== undefined) { const g = Number(o.group), ok2 = rows.filter(i => Number.isFinite(a[i])).sort((p, r) => a[p] - a[r]), N = ok2.length; if (!(Number.isInteger(g) && g >= 2)) throw new Error('group() must be 2 or more'); const lo = []; for (let k = 0; k < g; k++) { const z = Math.ceil(N * k / g); lo.push(a[ok2[Math.min(N - 1, z)]]); } cuts = [...new Set(lo), Infinity]; }
        for (const i of rows) { const x = a[i]; if (!Number.isFinite(x) || x < cuts[0] || x >= cuts[cuts.length - 1]) continue; let k = 0; while (k + 1 < cuts.length && x >= cuts[k + 1]) k++; out[i] = code ? k : cuts[k]; } if (o.label) lab = { nm: gen, map: new Map(cuts.slice(0, -1).map((x, k) => [k, this.cqNum(x) + '-'])) };
        rcode = 'cut(df$' + q(vl(arg)[0]) + ', c(' + cuts.join(', ') + '), right = FALSE' + (code ? ', labels = FALSE) - 1' : ')'); }
      else if (fn === 'concat') { const vars = vl(arg), F = o.format ? (String(P.opt).match(/format\(\s*([^)]+?)\s*\)/i) || [])[1] : '', pn = o.punct || '', mxl = Number(o.maxlength) || 0; text = new Array(n).fill(''); for (const i of rows) text[i] = vars.map(v => { const c = colOf(v), x = lev(c, i); if (typeof x === 'string') return x; const L = o.decode && raw.vlabs && raw.vlabs[v]; if (L && L.has(x)) return mxl ? L.get(x).slice(0, mxl) : L.get(x); const k = this.exMissK(x); return k >= 0 ? '.' + (k ? String.fromCharCode(96 + k) : '') : F ? this.cqFmt(x, F).trim() : this.cqNum(x); }).join(pn); rcode = 'paste(' + vars.map(v => 'df$' + q(v)).join(', ') + ', sep = ' + JSON.stringify(pn) + ')'; }
      else if (fn === 'ends') { const c = colOf(vl(arg)[0]), pn = o.punct || ' '; if (c.k === 'n') throw new Error('type mismatch\n(ends() needs a text variable)'); text = new Array(n).fill(''); for (const i of rows) { let t = String(c.a[i] == null ? '' : c.a[i]); if (o.trim) t = t.trim(); const f = t.indexOf(pn), l = t.lastIndexOf(pn); t = o.last ? (l < 0 ? t : t.slice(l + pn.length)) : o.tail ? (f < 0 ? '' : t.slice(f + pn.length)) : f < 0 ? t : t.slice(0, f); text[i] = o.trim ? t.trim() : t; } rcode = 'sub(' + JSON.stringify(pn + '.*') + ', "", df$' + q(vl(arg)[0]) + ')'; }
      else if (/^any/.test(fn)) { if (o.values === undefined || o.values === true) throw new Error('option values() required'); const set = new Set(this.cqNumlist(String(o.values).replace(/,/g, ' ')).map(Number)), vars = vl(arg), cs = vars.map(num); if (fn !== 'anyvalue') { if (!typ) ty = 'byte'; for (const i of this.exRows()) out[i] = 0; } for (const i of rows) { const k = cs.filter(a => set.has(a[i])).length; out[i] = fn === 'anycount' ? k : fn === 'anymatch' ? (k ? 1 : 0) : k ? cs[0][i] : NaN; } const df = 'sapply(df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')], `%in%`, c(' + [...set].join(', ') + '))'; rcode = fn === 'anyvalue' ? 'ifelse(df$' + q(vars[0]) + ' %in% c(' + [...set].join(', ') + '), df$' + q(vars[0]) + ', NA)' : (fn === 'anymatch' ? 'as.integer(rowSums(' + df + ') > 0)' : 'rowSums(' + df + ')'); }
      else if (fn === 'diff') { const cs = vl(arg).map(colOf); for (const i of rows) { const a = cs.map(c => lev(c, i)); out[i] = a.some(x => x !== a[0]) ? 1 : 0; } if (!typ) ty = 'byte'; rcode = 'as.integer(apply(df[c(' + vl(arg).map(v => JSON.stringify(v)).join(', ') + ')], 1, function(v) length(unique(v)) > 1))'; }
      else {   // the row functions
        const vars = vl(arg), miss = /miss$/.test(fn), cs = vars.map(v => { const c = colOf(v); if (c.k !== 'n') { if (fn === 'rowmiss' || (fn === 'rownonmiss' && o.strok)) return Float64Array.from(c.a, x => x == null || x === '' ? NaN : 0); if (/^row(first|last)$/.test(fn)) throw new Error('egen ' + fn + '() takes numeric variables here'); throw new Error('type mismatch\n(' + v + ' is text; egen ' + fn + '() needs numbers' + (fn === 'rownonmiss' ? ', or the option strok' : '') + ')'); } return num(v); });
        for (const i of rows) { const v = cs.map(c => c[i]).filter(Number.isFinite), k = v.length; out[i] = fn === 'rowmiss' ? cs.length - k : fn === 'rownonmiss' ? k : fn === 'rowtotal' ? (k || !o.missing ? v.reduce((t, x) => t + x, 0) : NaN) : !k ? NaN : fn === 'rowmean' ? mean(v) : fn === 'rowmin' ? mn(v) : fn === 'rowmax' ? mx(v) : fn === 'rowsd' ? sd(v) : fn === 'rowfirst' ? v[0] : fn === 'rowlast' ? v[k - 1] : pct(v, fn === 'rowmedian' ? 0.5 : P1(o.p)); }
        const D = 'df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]', A = f => 'apply(' + D + ', 1, function(v) ' + f + ')'; rcode = { rowmean: 'rowMeans(' + D + ', na.rm = TRUE)', rowtotal: 'rowSums(' + D + ', na.rm = TRUE)' + (o.missing ? ' * ifelse(rowSums(!is.na(' + D + ')) > 0, 1, NA)' : ''), rowmiss: 'rowSums(is.na(' + D + '))', rownonmiss: 'rowSums(!is.na(' + D + '))' }[fn] || A({ rowmin: 'if (all(is.na(v))) NA else min(v, na.rm = TRUE)', rowmax: 'if (all(is.na(v))) NA else max(v, na.rm = TRUE)', rowsd: 'sd(v, na.rm = TRUE)', rowfirst: 'na.omit(v)[1]', rowlast: 'tail(na.omit(v), 1)', rowmedian: 'median(v, na.rm = TRUE)', rowpctile: 'quantile(v, ' + Number(o.p || 50) / 100 + ', type = 2, na.rm = TRUE)' }[fn]);
        if (miss && !typ) ty = 'float';
      }
      if (P.ifs || P.inr) rwhole = 'i <- which(' + [P.ifs ? 'with(df, ' + (this.stataCond(P.ifs, { rOnly: true }).r || P.ifs) + ')' : '', P.inr ? 'seq_len(nrow(df)) %in% ' + this.exIn(P.inr, this.exRows().length).join(':') : ''].filter(Boolean).join(' & ') + '); d <- df[i, ]   # egen works on these rows only\ndf$' + q(gen) + ' <- ' + (text ? '""' : /^(anymatch|anycount|tag|diff)$/.test(fn) ? '0' : 'NA') + '; df$' + q(gen) + '[i] <- ' + rcode.replace(/\bdf\b(?! = )/g, 'd');
    } catch (e) { return fail(String(e && e.message || e)); }
    let miss = 0; for (const i of this.exRows()) { if (text) { if (text[i] === '') miss++; continue; } const z = this.exFit(Number.isFinite(out[i]) ? out[i] : this.exMiss(0), ty), k = this.exMissK(z); out[i] = k < 0 ? z : NaN; if (k >= 0) miss++; }
    raw.stype = raw.stype || {}; if (text) delete raw.stype[gen]; else raw.stype[gen] = ty; this.addDerivedCol(gen, text ? { k: 's', a: text } : { k: 'n', a: out }, label, 'gen'); if (lab) { this.exLabelPut(lab.nm, lab.map); this.exAttach([gen], lab.nm); } this.clearMemo();
    this.pushLog({ t: 'stata', stata: shown, r: rwhole || 'df$' + q(gen) + ' <- ' + rcode, tbl: miss ? '(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)' : '', res: '' });
    return ok(gen + ' created');
  }
  // ---- build .111: ranksum, signrank, kwallis, prtest and bitest computed and printed as Stata does. Stata's
  // normal approximations carry no continuity correction (R's wilcox.test default does), and signrank keeps the zero
  // differences in the ranking with their own variance adjustment, as Stata documents.
  cqRank(xs) {
    const idx = xs.map((_, i) => i).sort((i, j) => xs[i] - xs[j]), r = new Array(xs.length); let ties = 0;
    for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && xs[idx[j + 1]] === xs[idx[i]]) j++; const t = j - i + 1, avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k]] = avg; ties += t * t * t - t; i = j + 1; }
    return { r, ties };
  }
  // build .122: prtesti as Stata prints it — the z test with the Wald interval (it printed R's prop.test, whose interval
  // is Wilson's); x is the one sample, x and y the two
  // r() after prtest and prtesti, with Stata's names (build .163)
  cqPrRes(n, p, s, sd, s0, z, z0, level) {
    const P = { z, p_l: this.cqPhi(z), p: 2 * this.cqPhi(-Math.abs(z)), p_u: this.cqPhi(-z), level }; if (n.length === 1) return { N: n[0], P: p[0], se: s[0], lb: p[0] - z0 * s[0], ub: p[0] + z0 * s[0], ...P };
    const d = p[0] - p[1]; return { N1: n[0], N2: n[1], P1: p[0], P2: p[1], P_diff: d, se1: s[0], se2: s[1], se_diff0: s0, se_diff: sd, lb1: p[0] - z0 * s[0], ub1: p[0] + z0 * s[0], lb2: p[1] - z0 * s[1], ub2: p[1] + z0 * s[1], lb_diff: d - z0 * sd, ub_diff: d + z0 * sd, ...P };
  }
  cqPrtestI(body, x, O, fail) {
    const R = (a, n) => String(a).padStart(n), G = v => this.stataG(v), p4 = v => v.toFixed(4), pz = z => 2 * (1 - this.cqPhi(Math.abs(z)));
    const lv = this.cqLevel(O); if (lv.err) return fail(lv.err); const z0 = this.cqInv(t => this.cqPhi(t), 1 - lv.a / 2, -40, 40, true), lvl = +lv.lv.toFixed(2);
    const N = (n, k) => { if (!(Number.isInteger(n) && n >= 1)) throw new Error('#obs' + k + ' must be a whole number of 1 or more'); return n; };
    const P = (n, v) => { if (O.count) { if (!Number.isInteger(v) || v < 0 || v > n) throw new Error('the count ' + v + ' must be a whole number from 0 to ' + n); return v / n; } if (!(v >= 0 && v <= 1)) throw new Error('the proportion ' + v + ' must be between 0 and 1 (or add , count)'); return v; };
    const tails = z => [' Pr(Z < z) = ' + p4(this.cqPhi(z)) + '         Pr(|Z| > |z|) = ' + p4(pz(z)) + '          Pr(Z > z) = ' + p4(1 - this.cqPhi(z))];
    const row = (l, m, s) => R(l, 12) + ' |' + R(G(m), 11) + R(G(s), 11) + ' '.repeat(17) + R(G(m - z0 * s), 13) + R(G(m + z0 * s), 12);   // build .132: the interval under Stata's columns
    const out = r => { this.pushLog({ t: 'stata', stata: body, r, tbl: out.t, res: '' }); this.setState({ mfCmdOk: '✓ prtesti' }); return true; };
    try {
      if (x.length === 3) {
        const n = N(x[0], ''), ph = P(n, x[1]), p0 = x[2]; if (!(p0 > 0 && p0 < 1)) return fail('the hypothesized proportion must be between 0 and 1');
        const se = Math.sqrt(ph * (1 - ph) / n), z = (ph - p0) / Math.sqrt(p0 * (1 - p0) / n); this._cpR = this.cqPrRes([n], [ph], [se], 0, 0, z, z0, lvl);
        const h0 = String(p0);   // build .132: Stata writes the hypothesized share with its leading zero (0.7)
        out.t = ['', 'One-sample test of proportion' + R('x: Number of obs = ' + R(this.fmtN(n), 8), 49), '-'.repeat(78), '             |       Mean   Std. err.                     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64),
          row('x', ph, se), '-'.repeat(78), '    p = proportion(x)' + R('z = ' + R(z.toFixed(4), 8), 57), 'H0: p = ' + h0, '', '     Ha: p < ' + h0 + '                 Ha: p != ' + h0 + '                   Ha: p > ' + h0, ...tails(z)].join('\n');
        return out(this.crPr({ k: this.crNum(ph) + ' * ' + n, n, p0 }, lvl));
      }
      if (x.length === 4) {
        const n1 = N(x[0], '1'), p1 = P(n1, x[1]), n2 = N(x[2], '2'), p2 = P(n2, x[3]), d = p1 - p2, pp = (p1 * n1 + p2 * n2) / (n1 + n2);
        const s1 = Math.sqrt(p1 * (1 - p1) / n1), s2 = Math.sqrt(p2 * (1 - p2) / n2), sd = Math.sqrt(s1 * s1 + s2 * s2), s0 = Math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2)), z = d / s0; this._cpR = this.cqPrRes([n1, n2], [p1, p2], [s1, s2], sd, s0, z, z0, lvl);
        out.t = ['', 'Two-sample test of proportions' + R('x: Number of obs = ' + R(this.fmtN(n1), 8), 48), R('y: Number of obs = ' + R(this.fmtN(n2), 8), 78), '-'.repeat(78),
          '             |       Mean   Std. err.      z    P>|z|     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64), row('x', p1, s1), row('y', p2, s2), '-------------+' + '-'.repeat(64), row('diff', d, sd),
          '             |  under H0:' + R(G(s0), 11) + R(z.toFixed(2), 9) + R(pz(z).toFixed(3), 8), '-'.repeat(78), '        diff = prop(x) - prop(y)' + R('z = ' + R(z.toFixed(4), 8), 46), '    H0: diff = 0', '',
          '    Ha: diff < 0                 Ha: diff != 0                 Ha: diff > 0', ...tails(z)].join('\n');
        return out(this.crPr({ k: 'c(' + this.crNum(p1) + ', ' + this.crNum(p2) + ') * c(' + n1 + ', ' + n2 + ')', n: 'c(' + n1 + ', ' + n2 + ')' }, lvl));
      }
    } catch (e) { return fail(e.message); }
    return fail('prtesti: use  prtesti #obs #p #p0   (one sample)   or   prtesti #obs1 #p1 #obs2 #p2   (two samples); add , count for counts');
  }
  // build .142: factor, rotate and pca as Stata 19 computes and prints them ([MV] factor, [MV] rotate, [MV] pca).
  // factor ran the Tests page's psych::fa principal-axis fit, which stops ("subscript out of bounds") when an
  // iteration gives a negative eigenvalue (four variables, two factors); Stata keeps the factors whose eigenvalues
  // are positive. The tables were R's.
  cqMvData(body, fail, verb) {
    const P = this.cxSplit(body), O = this.cxOpts(P.opt), T = P.toks;
    let conds = []; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) { fail(r.err); return null; } conds = r.conds; }
    const L = this.cxVarlist(T.join(' ')); if (L.bad.length) { fail('variable ' + L.bad[0] + ' not found'); return null; }
    const vars = L.vars, mk = this.cxMaskFor(conds), cols = [];
    for (const v of vars) { const a = this.cxNum(v, mk); if (!a) { fail(v + ' is not numeric — ' + verb + ' needs numeric variables'); return null; } cols.push(a); }
    const rows = []; for (let i = 0; i < this._raw.n; i++) if (cols.every(c => Number.isFinite(c[i]))) rows.push(cols.map(c => c[i]));
    return { vars, X: rows, N: rows.length, O, P };
  }
  cqCorr(X, cov) {
    const n = X.length, p = X[0].length, mu = new Array(p).fill(0); X.forEach(r => r.forEach((v, j) => { mu[j] += v / n; }));
    const S = Array.from({ length: p }, () => new Array(p).fill(0)); X.forEach(r => { for (let i = 0; i < p; i++) for (let j = i; j < p; j++) S[i][j] += (r[i] - mu[i]) * (r[j] - mu[j]); });
    for (let i = 0; i < p; i++) for (let j = i; j < p; j++) { S[i][j] /= (n - 1); S[j][i] = S[i][j]; }
    if (cov) return S; const sd = S.map((r, i) => Math.sqrt(r[i])); return S.map((r, i) => r.map((v, j) => i === j ? 1 : v / (sd[i] * sd[j])));
  }
  // build .154: pca and factor are estimation commands: they take the place of the last model in e(), and predict after them makes
  // the scores ([MV] pca postestimation, factor postestimation) from the variables standardized with the sample's means and deviations
  cqMvLast(cmd, vars, X, W, cov) {
    const n = X.length, mu = vars.map((_, j) => X.reduce((t, r) => t + r[j], 0) / n), sd = vars.map((_, j) => Math.sqrt(X.reduce((t, r) => t + (r[j] - mu[j]) ** 2, 0) / (n - 1)));
    this._ceE = null; this._ceLast = { kind: 'mv', cmd, vars, mu, sd: cov ? vars.map(() => 1) : sd, W, cov };
  }
  cqMvPredict(s) {
    const L = this._ceLast, F = this._cpFaN, LA = this._E.gmLib.la, pc = L.cmd === 'pca'; let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const inm = this.ceInMask(body); if (inm) body = body.replace(inm.text, ' '); let ifs = ''; { const m = body.match(/\s+if\s+(.+)$/); if (m) { ifs = m[1]; body = body.slice(0, m.index); } }
    let T = body.trim().split(/\s+/).filter(Boolean), typ = 'float'; if (/^(double|float)$/i.test(T[0] || '')) typ = T.shift().toLowerCase();
    T = T.flatMap(t => { const q = t.match(/^(.*?)(\d+)-\1(\d+)$/); return q && q[1] && +q[3] > +q[2] && q[3] - q[2] < 100 ? Array.from({ length: q[3] - q[2] + 1 }, (_, k) => q[1] + (+q[2] + k)) : [t]; });
    const O = Object.keys(this.cxOpts(opt)), ok = pc ? /^(sc(o(r(es?)?)?)?|center|cen|cente|cent)$/ : /^(r(e(g(r(e(s(s(i(on?)?)?)?)?)?)?)?)?|b(a(r(t(l(e(tt?)?)?)?)?)?)?|norotated)$/, bad = O.find(k => !ok.test(k)); if (bad) return this.ceFail('predict, ' + bad + ' is not available after ' + L.cmd + ' here (' + (pc ? 'score is' : 'regression and bartlett are') + '). Nothing was run.');
    let B, lab, head = [];
    if (pc) { B = L.W; lab = 'Scores for component '; if (!O.length) head.push('(score assumed)'); }
    else { const rot = O.includes('norotated') ? null : L.rot, Ld = rot ? rot.L : F.Ld, bt = O.some(k => k[0] === 'b'); lab = 'Scores for factor ';
      if (bt) { if (F.psi.some(v => !(v > 1e-10))) return this.ceFail('Bartlett scores need uniquenesses above 0 (a Heywood case)'); const PL = Ld.map((r, i) => r.map(v => v / F.psi[i])); B = LA.mul(PL, LA.inv(LA.mul(LA.t(Ld), PL))); } else B = LA.mul(LA.inv(F.Rm), rot && rot.Phi ? LA.mul(Ld, rot.Phi) : Ld);
      if (!O.some(k => /^[rb]/.test(k))) head.push('(option regression assumed; regression scoring)'); head.mt = '(method = ' + (bt ? 'Bartlett' : 'regression') + (rot ? '; based on ' + rot.by + ' rotated factors' : '') + ')'; }
    const k = B[0].length; if (T.length === 1 && /\*$/.test(T[0])) T = B[0].map((_, j) => T[0].slice(0, -1) + (j + 1)); if (!T.length) return this.ceFail('predict needs a new variable name, e.g.  predict ' + (pc ? 'pc1' : 'f1'));
    if (T.length > k) return this.ceFail('too many variables specified: the last ' + L.cmd + ' kept ' + k + (pc ? ' component' : ' factor') + (k === 1 ? '' : 's'));
    for (const nm of T) { if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(nm)) return this.ceFail(nm + ' is not a valid variable name'); if (this._raw.names.includes(nm)) return this.ceFail('variable ' + nm + ' already defined'); }
    const mk = this.ceIfMask(ifs, null), N = this._raw.n, X = L.vars.map(v => this.ceNumA(v)), mem = this.ceRowsMask(), miss = []; if (inm) for (let i = 0; i < N; i++) mk[i] &= inm.mk[i];
    T.forEach((nm, j) => { const a = new Float64Array(N).fill(NaN); let m = 0; for (let i = 0; i < N; i++) { if (mk[i]) { let t = 0; for (let v = 0; v < X.length; v++) t += B[v][j] * (X[v][i] - (L.cov && !O.some(q => q[0] === 'c') ? 0 : L.mu[v])) / L.sd[v]; a[i] = t; } if (!Number.isFinite(a[i]) && (!mem || mem[i])) m++; } this.addDerivedCol(nm, { k: 'n', a }, lab + (j + 1), 'gen'); if (this.cqSetType) this.cqSetType(nm, typ); miss.push(m); });
    this.clearMemo(); if (T.length < k) head.push('(' + (k - T.length) + (pc ? ' component' : ' factor') + (k - T.length === 1 ? '' : 's') + ' skipped)');
    const cn = B[0].map((_, j) => (pc ? 'Comp' : 'Factor') + (j + 1)), out = [...head, '', 'Scoring coefficients ' + (pc ? '' : head.mt), ...(pc ? ['    sum of squares(column-loading) = 1'] : []), '', ...this.cqMvTable(L.vars, cn, B, null, v => v.toFixed(pc ? 4 : 5), 0, pc ? 9 : 10), ...(miss[0] ? ['(' + this.fmtN(miss[0]) + ' missing value' + (miss[0] === 1 ? '' : 's') + ' generated)'] : [])], c = v => 'c(' + v.map(q => JSON.stringify(q)).join(', ') + ')';
    return this.ceDone(s, out.map(l => l.trimEnd()).join('\n'), this.crMvScore(L.vars, T, { pc, cov: L.cov, center: O.some(q => q[0] === 'c'), rot: !pc && !!L.rot && !O.includes('norotated'), bart: !pc && O.some(q => q[0] === 'b'), cond: this.crCond(ifs, inm) }), 'predict ' + T.join(' '));
  }
  // Stata's sign convention for eigenvectors and loadings: each column sums to a positive number
  cqSignCols(A) { const k = A[0] ? A[0].length : 0; for (let j = 0; j < k; j++) { let s = 0; for (const r of A) s += r[j]; if (s < 0) for (const r of A) r[j] = -r[j]; } return A; }
  cqG6(v) { if (!Number.isFinite(v)) return '.'; if (v === 0) return '0'; let t = Number(v.toPrecision(6)).toString(); if (/e/.test(t)) t = v.toExponential(5); return t.replace(/^(-?)0\./, '$1.'); }
  cqG4(v) { if (!Number.isFinite(v)) return '.'; return Number(v.toPrecision(4)).toString().replace(/^(-?)0\./, '$1.'); }   // %8.4g, the Unexplained column
  // the header block of factor / pca / rotate: the left lines, and the right lines from column 50 (build .154: as in the Stata 19 log)
  cqMvHead(left, right) {
    const w = 49, out = [];
    for (let i = 0; i < Math.max(left.length, right.length); i++) { const l = left[i] || '', r = right[i]; out.push(r ? l.padEnd(w) + r[0].padEnd(17) + '=' + String(r[1]).padStart(11) : l); }
    return out.map(l => l.replace(/\s+$/, ''));
  }
  // a matrix table as factor / pca print them: Variable | columns | last column. build .154: indented by four, the last column 13 wide
  // (Unexplained) or 14 (Uniqueness), the rotation matrix in columns of nine, all as in the Stata 19 log
  cqMvTable(rowNames, colNames, rows, last, fmt, blanks, cwid) {
    const R = (x, n) => String(x).padStart(n), out = [], cw = cwid || (last ? 10 : 9), lw = last && last.name === 'Uniqueness' ? 14 : 13, per = last ? 6 : 7;
    // Stata's blocks: six columns to a block (a 78-character line); the last column (Uniqueness, Unexplained) goes
    // with the final block when it fits there, else in a block of its own
    const blocks = []; for (let c0 = 0; c0 < colNames.length; c0 += per) blocks.push([c0, Math.min(colNames.length, c0 + per)]);
    if (last && blocks.length && 18 + (blocks[blocks.length - 1][1] - blocks[blocks.length - 1][0]) * 10 + 1 + lw > 79) blocks.push([colNames.length, colNames.length]);
    blocks.forEach(([c0, c1], bi) => {
      const cs = colNames.slice(c0, c1), final = bi === blocks.length - 1, withLast = last && final;
      const nc = cs.length, w = 14 + nc * cw + (withLast ? (nc ? 1 : 0) + lw : 0), sep = nc ? '|' : '', rule = '    ' + '-'.repeat(w);
      out.push(rule, '    ' + R(last ? 'Variable' : '', 12) + ' |' + cs.map(c => R(c, cw - 1) + ' ').join('') + (withLast ? sep + R(last.name, lw - 1) + ' ' : ''), '    -------------+' + '-'.repeat(nc * cw) + (withLast ? (nc ? '+' : '') + '-'.repeat(lw) : ''));
      rowNames.forEach((nm, i) => out.push('    ' + R(this.abbr(nm, 12), 12) + ' |' + cs.map((c, j) => { const v = rows[i][c0 + j]; return R(blanks && Math.abs(v) < blanks ? '' : fmt(v), cw - 1) + ' '; }).join('') + (withLast ? sep + R(last.fmt(last.vals[i]), 12) + ' '.repeat(lw - 12) : '')));
      out.push(rule); if (!final) out.push('');
    });
    return out.map(l => l.replace(/\s+$/, ''));
  }
  // ML factor analysis: the loadings that go with uniquenesses psi (the canonical solution), and the discrepancy F
  cqMlLoad(Rm, k, psi) {
    const LA = this._E.gmLib.la, sc = psi.map(v => 1 / Math.sqrt(v)), E = LA.eigenSym(Rm.map((r, i) => r.map((v, j) => sc[i] * v * sc[j])));
    return E.vectors.map((r, i) => r.slice(0, k).map((v, j) => v * Math.sqrt(Math.max(E.values[j] - 1, 0)) * Math.sqrt(psi[i])));
  }
  cqMlF(Rm, k, psi) { const LA = this._E.gmLib.la, sc = psi.map(v => 1 / Math.sqrt(v)), e = LA.eigenSym(Rm.map((r, i) => r.map((v, j) => sc[i] * v * sc[j]))).values.slice(k); return -(e.reduce((s, v) => s + Math.log(v) - v, 0) - k + Rm.length); }
  // psych's optimizer stops early (loadings off in the 4th decimal); BFGS on log(psi) to the optimum Stata reports
  // build .154: a uniqueness at the optimizer's lower limit (0.005) is a Heywood case: Stata goes on to 0, with the other uniquenesses fitted again
  cqMlPolish(Rm, k, psi0) {
    let x = this.cqMlBfgs(Rm, k, psi0, 0.005, []); const Z = [];
    for (let t = 0; t < psi0.length; t++) { const hit = x.map((v, i) => i).filter(i => !Z.includes(i) && x[i] <= 0.005 * 1.0000001); if (!hit.length) break; Z.push(...hit); const s = x.slice(); Z.forEach(i => { s[i] = 1e-8; }); x = this.cqMlBfgs(Rm, k, s, 0.005, Z); }
    if (Z.length) { const y = this.cqMlBfgs(Rm, k, x.map((v, i) => (Z.includes(i) ? 0.002 : v)), 1e-8, []); if (this.cqMlF(Rm, k, y) < this.cqMlF(Rm, k, x) - 1e-9) x = y; }
    return x;
  }
  cqMlBfgs(Rm, k, psi0, lo, Z) {
    const p = psi0.length, F = x => this.cqMlF(Rm, k, x.map(Math.exp)), G = x => { const psi = x.map(Math.exp), L = this.cqMlLoad(Rm, k, psi); return psi.map((v, i) => ((L[i].reduce((s, q) => s + q * q, 0) + v - Rm[i][i]) / (v * v)) * v); };
    const lb = psi0.map((_, i) => Math.log(Z.includes(i) ? 1e-8 : lo)), ub = psi0.map((_, i) => (Z.includes(i) ? Math.log(1e-8) : 0));
    let x = psi0.map((v, i) => Math.min(ub[i], Math.max(lb[i], Math.log(v)))), f = F(x), g = G(x), H = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => (i === j ? 1 : 0)));
    for (let it = 0; it < 500; it++) {
      const gn = Math.sqrt(g.reduce((s, v) => s + v * v, 0)); if (gn < 1e-12) break;
      const d = H.map(r => -r.reduce((s, v, j) => s + v * g[j], 0)); let a = 1, xn, fn;
      for (let ls = 0; ls < 60; ls++) { xn = x.map((v, i) => Math.min(ub[i], Math.max(lb[i], v + a * d[i]))); fn = F(xn); if (fn <= f + 1e-4 * a * d.reduce((s, v, i) => s + v * g[i], 0)) break; a /= 2; }
      if (!(fn < f) && it > 0 && Math.abs(fn - f) < 1e-15) break;
      const gnw = G(xn), sv = xn.map((v, i) => v - x[i]), yv = gnw.map((v, i) => v - g[i]), sy = sv.reduce((s, v, i) => s + v * yv[i], 0);
      x = xn; f = fn; g = gnw; if (sy <= 1e-20) continue;
      const Hy = H.map(r => r.reduce((s, v, j) => s + v * yv[j], 0)), yHy = yv.reduce((s, v, i) => s + v * Hy[i], 0);
      H = H.map((r, i) => r.map((v, j) => v + ((sy + yHy) * sv[i] * sv[j]) / (sy * sy) - (Hy[i] * sv[j] + sv[i] * Hy[j]) / sy));
    }
    return x.map(Math.exp);
  }
  cqFactor(body, fail) {
    const D0 = this.cqMvData(body, fail, 'factor'); if (!D0) return true;
    const { vars, X, N, O } = D0, p = vars.length, LA = this._E.gmLib.la, R = (x, n) => String(x).padStart(n);
    const okO = ['pf', 'pcf', 'ipf', 'ml', 'factors', 'mineigen', 'citerate', 'blanks', 'altdivisor', 'nolog', 'level'], bad = Object.keys(O).find(k => !okO.some(a => a === k || (k.length >= 3 && a.startsWith(k))));
    if (bad) return fail('factor, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.');
    if (p < 2) return fail('factor needs at least two variables');
    const meth = O.ml ? 'ml' : O.ipf ? 'ipf' : O.pcf ? 'pcf' : 'pf'; if ([O.ml, O.ipf, O.pcf, O.pf].filter(Boolean).length > 1) return fail('specify only one of pf, pcf, ipf and ml');
    if (meth === 'ml' && p < 3) return fail('at least three variables must be specified with method ml');
    if (N <= p) return fail('insufficient observations');
    const Rm = this.cqCorr(X), num = (k, d) => { if (O[k] === undefined) return d; const v = Number(O[k]); if (!Number.isFinite(v)) throw new Error(k + '() takes a number'); return v; };
    const fmax = Math.min(p, Math.max(1, Math.floor(num('factors', p)))), mine = Math.max(5e-6, num('mineigen', meth === 'pcf' ? 1 : 0)), blanks = O.blanks !== undefined ? num('blanks', 0) : 0;
    let Ri; try { Ri = LA.inv(Rm); } catch (e) { if (meth !== 'pcf') return fail('the correlation matrix is singular — ' + meth + ' needs an invertible correlation matrix'); }
    const smc = Ri ? Ri.map((r, i) => 1 - 1 / r[i]) : null, logdet = LA.logdet(Rm);
    const reduced = h => Rm.map((r, i) => r.map((v, j) => i === j ? h[i] : v)), eig = A => LA.eigenSym(A);
    const keepK = vals => { let k = 0; while (k < fmax && k < vals.length && vals[k] > mine) k++; return k; };
    const loadOf = (E, k) => E.vectors.map(r => r.slice(0, k).map((v, j) => v * Math.sqrt(Math.max(0, E.values[j]))));
    let E, k, Ld, psi, heywood = false, ml = null;
    if (meth === 'pf' || meth === 'pcf') { E = eig(meth === 'pf' ? reduced(smc) : Rm); k = keepK(E.values); Ld = loadOf(E, k); }
    else if (meth === 'ipf') {
      let h = smc.slice(); const cit = O.citerate !== undefined ? Math.max(0, Math.floor(num('citerate', 0))) : null;
      // Stata's stopping rule (it reproduces [MV] factor's examples): stop when the communalities move by less than
      // 1e-4 (Euclidean norm), and report that iteration's eigenvalues and loadings
      for (let it = 0; ; it++) { E = eig(reduced(h)); k = keepK(E.values); Ld = loadOf(E, k); if (cit !== null && it >= cit) break; const hn = Ld.map(r => r.reduce((s, v) => s + v * v, 0)), d = Math.sqrt(hn.reduce((s, v, i) => s + (v - h[i]) ** 2, 0)); if (cit === null && (d < 1e-4 || it > 10000)) break; h = hn; }
    } else {
      // ML: the number of factors defaults to those with positive principal-factor eigenvalues, at most as many as the data identify
      let kmax = 0; while (kmax < p && ((p - kmax - 1) ** 2 - (p + kmax + 1)) >= 0) kmax++;
      const Epf = eig(reduced(smc)); k = Math.min(O.factors !== undefined ? fmax : keepK(Epf.values), Math.max(1, kmax));
      const fit = this._E.gmLib.fa.faFit(Rm, k, 'ml', { diag() {}, warn() {} }); psi = this.cqMlPolish(Rm, k, fit.par.slice()); Ld = this.cqMlLoad(Rm, k, psi);
      const Sig = Rm.map((r, i) => r.map((_, j) => Ld[i].reduce((s, v, q) => s + v * Ld[j][q], 0) + (i === j ? psi[i] : 0)));
      const Fmin = LA.logdet(Sig) - logdet + LA.inv(Sig).reduce((s, r, i) => s + r.reduce((t, v, j) => t + v * Rm[j][i], 0), 0) - p;
      // Stata's divisor is N (not N - 1) in the log likelihood and in Bartlett's correction: it reproduces the manual
      const df1 = ((p - k) ** 2 - (p + k)) / 2, chi1 = (N - (2 * p + 5) / 6 - 2 * k / 3) * Fmin, ll = -(N / 2) * Fmin;
      ml = { Fmin, df1, chi1, ll, p1: df1 > 0 ? this._E.gmLib.dist.pchisq(chi1, df1, false) : NaN };
    }
    this.cqSignCols(Ld);
    if (!psi) psi = Ld.map(r => 1 - r.reduce((s, v) => s + v * v, 0));
    heywood = psi.some(v => v <= 1e-8);
    const dfm = Math.min(p * k - k * (k - 1) / 2, p * (p - 1) / 2), dfi = p * (p - 1) / 2, chiI = -(N - (2 * p + 5) / 6) * logdet, pI = this._E.gmLib.dist.pchisq(chiI, dfi, false);
    const MT = { pf: 'principal factors', pcf: 'principal-component factors', ipf: 'iterated principal factors', ml: 'maximum likelihood' }[meth];
    // the eigenvalues: all of them (pf, pcf, ipf) or the variance of each retained factor (ml)
    const ev = meth === 'ml' ? Ld[0].map((_, j) => Ld.reduce((s, r) => s + r[j] * r[j], 0)) : E.values.slice();
    const evsum = O.altdivisor ? p : ev.reduce((s, v) => s + v, 0);
    this._cpFaN = { vars, Rm, N, meth, MT, k, Ld: Ld.map(r => r.slice()), psi: psi.slice(), dfm, dfi, chiI, pI, ml, ev, evsum }; this.cqMvLast('factor', vars, X, null, false);
    const left = ['Factor analysis/correlation', '    Method: ' + MT, '    Rotation: (unrotated)'], right = [['Number of obs', this.fmtN(N)], ['Retained factors', k], ['Number of params', dfm]];
    if (ml) { left.push('', '    Log likelihood = ' + this.stataG(ml.ll)); right.push(['Schwarz\'s BIC', this.cqG6(-2 * ml.ll + Math.log(N) * dfm)], ['(Akaike\'s) AIC', this.cqG6(-2 * ml.ll + 2 * dfm)]); }
    const f82 = v => { const t = v.toFixed(2); return t.length > 8 ? v.toExponential(1).replace(/e\+(\d)$/, 'e+0$1') : t; };   // %8.2f: 1.0e+05 when it does not fit
    const out = ['(obs=' + this.fmtN(N) + ')', '', ...this.cqMvHead(left, right), '', ...(heywood ? ['', 'Warning: Solution is a Heywood case; that is, invalid or boundary values of', '         uniqueness.', ''] : []), '    ' + '-'.repeat(74), '         Factor  |   Eigenvalue   Difference        Proportion   Cumulative', '    -------------+' + '-'.repeat(60)];
    let cum = 0; ev.forEach((v, j) => { cum += v; out.push('    ' + R('Factor' + (j + 1), 11) + '  |' + R(v.toFixed(5), 13) + R(j + 1 < ev.length ? (v - ev[j + 1]).toFixed(5) : '.', 13) + R((v / evsum).toFixed(4), 18) + R((cum / evsum).toFixed(4), 13)); });
    const chiT = (df, c, p) => ('  chi2(' + df + ')').padEnd(10) + ' =' + R(f82(c), 8) + ' Prob>chi2 = ' + p.toFixed(4);
    out.push('    ' + '-'.repeat(74), '    LR test: independent vs. saturated:' + chiT(dfi, chiI, pI));
    if (ml) out.push(ml.df1 > 0 ? '    LR test: ' + (k + ' factor' + (k === 1 ? '' : 's') + ' vs. saturated:').padStart(26) + chiT(ml.df1, ml.chi1, ml.p1) : '    (the model with ' + k + ' factors is saturated)');
    if (!k) { out.push('', 'note: no factors were retained (no eigenvalue is above the minimum)'); }
    else {
      out.push('', 'Factor loadings (pattern matrix) and unique variances', '');
      out.push(...this.cqMvTable(vars, Ld[0].map((_, j) => 'Factor' + (j + 1)), Ld, { name: 'Uniqueness', vals: psi, fmt: v => v.toFixed(4) }, v => v.toFixed(4), blanks));
      if (blanks) out.push('    (blanks represent abs(loading)<' + String(blanks).replace(/^0\./, '.') + ')');
    }
    if (ml && heywood && ml.df1 > 0) out.push('Note: test formally not valid because a Heywood case was encountered');
    this._cpR = { N, f: k, df_m: dfm, chi2_i: chiI, df_i: dfi, p_i: pI, evsum, ...(ml ? { ll: ml.ll, chi2_1: ml.chi1, df_1: ml.df1, aic: -2 * ml.ll + 2 * dfm, bic: -2 * ml.ll + Math.log(N) * dfm } : {}) };
    const rCode = this.crIf(this.crFactor(vars, this._cpFaN, { meth, mine, fmax, cit: O.citerate !== undefined ? Math.max(0, Math.floor(num('citerate', 0))) : null, alt: !!O.altdivisor, blanks }), D0.P.ifs);
    this.pushLog({ t: 'stata', stata: body, r: rCode, tbl: out.join('\n'), res: '' }); this.setState({ mfCmdOk: '✓ factor' });
    return true;
  }
  cqRotate(body, fail) {
    const F = this._cpFaN; if (!F) return fail('rotate works after factor here — run factor first, e.g.  factor x1-x6, factors(2)');
    const P = this.cxSplit(body), O = this.cxOpts(P.opt), LA = this._E.gmLib.la, FA = this._E.gmLib.fa, R = (x, n) => String(x).padStart(n);
    if (P.toks.length) return fail('rotate takes no variables; options only, e.g.  rotate, promax');
    const okO = ['varimax', 'promax', 'oblimin', 'quartimin', 'orthogonal', 'oblique', 'normalize', 'blanks'], bad = Object.keys(O).find(k => !okO.includes(k));
    if (bad) return fail('rotate, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here — varimax, promax, oblimin and quartimin are. Nothing was run.');
    if (F.k < 2) return fail('rotation needs at least two retained factors');
    const crit = O.promax !== undefined ? 'promax' : O.oblimin !== undefined ? 'oblimin' : O.quartimin !== undefined ? 'quartimin' : 'varimax';
    const oblique = crit === 'promax' || (!!O.oblique && !O.orthogonal);
    if ((crit === 'oblimin' || crit === 'quartimin') && !oblique) return fail('rotate, ' + crit + ' is fitted here as an oblique rotation — type  rotate, ' + crit + ' oblique');
    if (crit === 'varimax' && O.oblique) return fail('varimax is an orthogonal rotation');
    const A = F.Ld, p = A.length, k = A[0].length, h = A.map(r => Math.sqrt(r.reduce((s, v) => s + v * v, 0))), kai = !!O.normalize;
    const An = kai ? A.map((r, i) => r.map(v => v / h[i])) : A.map(r => r.slice());
    // P = A·rot (rot is the same with Kaiser normalization: rows are rescaled before and after); Stata shows
    // T = (rot⁻¹)′, which is rot itself for an orthogonal rotation and has unit columns for an oblique one.
    // promax as Stata does it ([MV] rotate's example 6 to the last digit): the target from the (normalized) varimax
    // loadings raised to the power, fitted by least squares on the varimax loadings in their own scale
    let rot, T, Phi = null;
    if (crit === 'varimax' || crit === 'promax') {
      const vm = FA.varimax(An, false, 1e-13); rot = vm.rotmat;
      if (crit === 'promax') {
        const pw = O.promax === true ? 3 : Number(O.promax); if (!(pw > 1)) return fail('promax() takes a power above 1 (default 3)');
        const X = vm.loadings, Xd = kai ? X.map((r, i) => r.map(v => v * h[i])) : X, Q = X.map(r => r.map(v => v * Math.pow(Math.abs(v), pw - 1)));
        let U = LA.solve(LA.crossprod(Xd), LA.mul(LA.t(Xd), Q)); const dd = LA.inv(LA.mul(LA.t(U), U)).map((r, i) => r[i]);
        U = U.map(r => r.map((v, j) => v * Math.sqrt(dd[j]))); rot = LA.mul(rot, U);
      }
      T = oblique ? LA.t(LA.inv(rot)) : rot;
    } else {
      const g = crit === 'quartimin' ? 0 : (O.oblimin === true ? 0 : Number(O.oblimin)); if (!Number.isFinite(g)) return fail('oblimin() takes a number (0 is quartimin)');
      const ob = FA.oblimin(An, g, 1e-10, 20000); T = ob.T; rot = LA.t(LA.inv(T));
    }
    let Pm = LA.mul(A, rot);
    if (oblique) Phi = LA.mul(LA.t(T), T);
    // signs (columns sum to a positive number) and order (decreasing explained variance), as Stata reports them
    for (let j = 0; j < k; j++) { const s = Pm.reduce((t, r) => t + r[j], 0); if (s < 0) { Pm.forEach(r => { r[j] = -r[j]; }); T.forEach(r => { r[j] = -r[j]; }); if (Phi) { Phi.forEach(r => { r[j] = -r[j]; }); Phi[j] = Phi[j].map(v => -v); } } }
    const S = Phi ? LA.mul(Pm, Phi) : Pm, vv = S[0].map((_, j) => S.reduce((t, r) => t + r[j] * r[j], 0)), ord = vv.map((v, j) => j).sort((a, b) => vv[b] - vv[a]);
    const pick = M => M.map(r => ord.map(j => r[j])); Pm = pick(Pm); T = pick(T); const V = ord.map(j => vv[j]); if (Phi) Phi = ord.map(i => ord.map(j => Phi[i][j]));
    const tot = F.evsum;   // build .153: the sum of all the eigenvalues, negative ones included ([MV] factor, altdivisor), as in the unrotated table; it was the sum of the retained ones
    const rotT = (oblique ? 'oblique ' : 'orthogonal ') + (crit === 'quartimin' ? 'quartimin' : crit) + ' (Kaiser ' + (kai ? 'on' : 'off') + ')';
    const left = ['Factor analysis/correlation', '    Method: ' + F.MT, '    Rotation: ' + rotT], right = [['Number of obs', this.fmtN(F.N)], ['Retained factors', F.k], ['Number of params', F.dfm]];
    const out = ['', ...this.cqMvHead(left, right), '', '    ' + '-'.repeat(74)];
    if (!oblique) { out.push('         Factor  |     Variance   Difference        Proportion   Cumulative', '    -------------+' + '-'.repeat(60)); let cum = 0; V.forEach((v, j) => { cum += v; out.push('    ' + R('Factor' + (j + 1), 11) + '  |' + R(v.toFixed(5), 13) + R(j + 1 < V.length ? (v - V[j + 1]).toFixed(5) : '.', 13) + R((v / tot).toFixed(4), 18) + R((cum / tot).toFixed(4), 13)); }); }
    else { out.push('         Factor  |     Variance   Proportion    Rotated factors are correlated', '    -------------+' + '-'.repeat(60)); V.forEach((v, j) => out.push('    ' + R('Factor' + (j + 1), 11) + '  |' + R(v.toFixed(5), 13) + R((v / tot).toFixed(4), 13))); }
    const f82 = v => { const t = v.toFixed(2); return t.length > 8 ? v.toExponential(1).replace(/e\+(\d)$/, 'e+0$1') : t; };
    const chiT = (df, c, p) => ('  chi2(' + df + ')').padEnd(10) + ' =' + R(f82(c), 8) + ' Prob>chi2 = ' + p.toFixed(4);
    out.push('    ' + '-'.repeat(74), '    LR test: independent vs. saturated:' + chiT(F.dfi, F.chiI, F.pI));
    if (F.ml) out.push(F.ml.df1 > 0 ? '    LR test: ' + (F.k + ' factors vs. saturated:').padStart(26) + chiT(F.ml.df1, F.ml.chi1, F.ml.p1) : '    (the model with ' + F.k + ' factors is saturated)');
    const blanks = O.blanks !== undefined ? Number(O.blanks) : 0;
    out.push('', 'Rotated factor loadings (pattern matrix) and unique variances', '', ...this.cqMvTable(F.vars, Pm[0].map((_, j) => 'Factor' + (j + 1)), Pm, { name: 'Uniqueness', vals: F.psi, fmt: v => v.toFixed(4) }, v => v.toFixed(4), blanks));
    if (blanks) out.push('    (blanks represent abs(loading)<' + String(blanks).replace(/^0\./, '.') + ')');
    out.push('', 'Factor rotation matrix', '', ...this.cqMvTable(T.map((_, i) => 'Factor' + (i + 1)), T[0].map((_, j) => 'Factor' + (j + 1)), T, null, v => v.toFixed(4)));
    this._cpR = { r_f: k };
    if (this._ceLast && this._ceLast.kind === 'mv') this._ceLast.rot = { L: Pm.map(r => r.slice()), Phi, by: (crit === 'promax' ? 'promax(' + (O.promax === true ? 3 : Number(O.promax)) + ')' : crit) };
    this.pushLog({ t: 'stata', stata: body, r: this.crRotate({ crit, kai, oblique, pw: O.promax === undefined || O.promax === true ? 3 : Number(O.promax), g: crit === 'quartimin' || O.oblimin === true ? 0 : Number(O.oblimin), blanks, ml: !!(F.ml && F.ml.df1 > 0) }), tbl: out.join('\n'), res: '' }); this.setState({ mfCmdOk: '✓ rotate' });
    return true;
  }
  cqPca(body, fail) {
    const D0 = this.cqMvData(body, fail, 'pca'); if (!D0) return true;
    const { vars, X, N, O } = D0, p = vars.length, LA = this._E.gmLib.la, R = (x, n) => String(x).padStart(n), G6 = v => this.cqG6(v);
    const okO = ['components', 'mineigen', 'covariance', 'correlation', 'blanks', 'nolog', 'level'], bad = Object.keys(O).find(k => !okO.some(a => a === k || (k.length >= 3 && a.startsWith(k))));
    if (bad) return fail('pca, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.');
    if (p < 2) return fail('pca needs at least two variables'); if (N < 2) return fail('insufficient observations');
    const cov = Object.keys(O).some(k => 'covariance'.startsWith(k) && k.length >= 3), M = this.cqCorr(X, cov), E = LA.eigenSym(M);
    const comp = Object.keys(O).find(k => k.length >= 3 && 'components'.startsWith(k)), cmax = comp ? Math.min(p, Math.max(1, Math.floor(Number(O[comp])))) : p, mine = O.mineigen !== undefined ? Number(O.mineigen) : -Infinity;
    let k = 0; while (k < cmax && E.values[k] > mine) k++; if (!k) return fail('no component has an eigenvalue above mineigen()');
    const V = this.cqSignCols(E.vectors.map(r => r.slice(0, k))), tr = E.values.reduce((s, v) => s + v, 0), rho = E.values.slice(0, k).reduce((s, v) => s + v, 0) / tr;
    const unexp = M.map((r, i) => r[i] - V[i].reduce((s, v, j) => s + E.values[j] * v * v, 0));
    const left = ['Principal components/' + (cov ? 'covariance' : 'correlation'), '', '', '    Rotation: (unrotated = principal)'], right = [['Number of obs', this.fmtN(N)], ['Number of comp.', k], ['Trace', G6(tr)], ['Rho', rho.toFixed(4)]];
    const out = ['', ...this.cqMvHead(left, right), '', '    ' + '-'.repeat(74), '       Component |   Eigenvalue   Difference         Proportion   Cumulative', '    -------------+' + '-'.repeat(60)], blk = O.blanks !== undefined ? Number(O.blanks) : 0;
    let cum = 0; E.values.forEach((v, j) => { cum += v; out.push('    ' + R('Comp' + (j + 1), 12) + ' |' + R(G6(v), 13) + R(j + 1 < p ? G6(v - E.values[j + 1]) : '.', 13) + R((v / tr).toFixed(4), 19) + R((cum / tr).toFixed(4), 13)); });
    out.push('    ' + '-'.repeat(74), '', 'Principal components (eigenvectors)' + (blk ? '  (blanks are abs(loading)<' + String(blk).replace(/^0\./, '.') + ')' : ''), '', ...this.cqMvTable(vars, V[0].map((_, j) => 'Comp' + (j + 1)), V, { name: 'Unexplained', vals: unexp, fmt: v => Math.abs(v) < 1e-10 ? '0' : this.cqG4(v) }, v => v.toFixed(4), blk));
    this._cpR = { N, f: k, trace: tr, rho };
    this._cpFaN = null; this.cqMvLast('pca', vars, X, V, cov);   // build .154: the last estimates, for predict (and rotate no longer turns an older factor)
    this.pushLog({ t: 'stata', stata: body, r: this.crIf(this.crPca(vars, k, cov, blk), D0.P.ifs), tbl: out.join('\n'), res: '' }); this.setState({ mfCmdOk: '✓ pca' });
    return true;
  }
  // build .142: mcc and mcci as Stata computes and prints them ([R] Epitab, Methods and formulas): McNemar's chi2,
  // the exact McNemar p-value, the proportions with the factor, their difference (continuity-corrected interval),
  // ratio, relative difference and the odds ratio with its exact interval. mcc ran the exact-McNemar Tests page.
  cqMcc(body, fail, immediate) {
    const P = this.cxSplit(body), O = this.cxOpts(P.opt), T = P.toks, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v);
    const bad = Object.keys(O).find(k => !(k.length >= 1 && 'level'.startsWith(k))); if (bad) return fail((immediate ? 'mcci' : 'mcc') + ', ' + bad + ' is not available here');
    let lvl = 95; const lk = Object.keys(O)[0]; if (lk) { lvl = Number(O[lk]); if (!(lvl >= 10 && lvl <= 99.99)) return fail('level() takes a confidence level between 10 and 99.99'); } else { const al = Number(this.state.alphaSel); if (al > 0 && al < 1) lvl = Math.round((1 - al) * 10000) / 100; }
    let a = 0, b = 0, c = 0, d = 0;
    if (immediate) { const v = T.map(Number); if (v.length !== 4 || v.some(x => !(Number.isInteger(x) && x >= 0))) return fail('mcci: use  mcci #a #b #c #d  (four counts)'); [a, b, c, d] = v; }
    else {
      if (T.length !== 2) return fail('mcc: use  mcc exposed_case exposed_control');
      let conds = []; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) return fail(r.err); conds = r.conds; }
      const mk = this.cxMaskFor(conds), vs = T.map(t => this.cpVar(t)); for (const v of vs) if (!this._raw.names.includes(v)) return fail('variable ' + v + ' not found');
      const xs = vs.map(v => this.cxNum(v, mk)); if (xs.some(x => !x)) return fail('mcc needs numeric 0/1 variables');
      let w = null; if (P.wt) { if (!/^(fw|fweight)$/i.test(P.wt)) return fail('only fweights are allowed with mcc'); w = this.cxNum(this.cpVar(P.wv), mk); if (!w) return fail('weight ' + P.wv + ' not found'); }
      for (let i = 0; i < this._raw.n; i++) { const e1 = xs[0][i], e0 = xs[1][i]; if (!Number.isFinite(e1) || !Number.isFinite(e0)) continue; if ((e1 !== 0 && e1 !== 1) || (e0 !== 0 && e0 !== 1)) return fail(vs[e1 !== 0 && e1 !== 1 ? 0 : 1] + ' must be 0 or 1 (exposed = 1)'); const k = w ? w[i] : 1; if (!(k > 0)) continue; if (e1 && e0) a += k; else if (e1) b += k; else if (e0) c += k; else d += k; }
    }
    const N = a + b + c + d; if (!N) return fail('no observations');
    const z = this._E.gmLib.dist.qnorm(1 - (1 - lvl / 100) / 2), D = this._E.gmLib.dist;
    const chi2 = b + c > 0 ? (b - c) ** 2 / (b + c) : NaN, pchi = Number.isFinite(chi2) ? D.pchisq(chi2, 1, false) : NaN;
    let pex = 0; { const nn = b + c; let bin = 1; for (let k = 0; k <= Math.min(b, c); k++) { pex += nn <= 1000 ? bin * 2 ** -nn : Math.exp(D.lchoose(nn, k) - nn * Math.LN2); bin = bin * (nn - k) / (k + 1); } }   /* build .154: whole binomial coefficients, so the sum has no rounding */ pex = Math.min(1, 2 * pex);
    const p2 = (a + b) / N, p1 = (a + c) / N, Pd = p2 - p1, sPd = Math.sqrt((a + d) * (b + c) + 4 * b * c) / Math.pow(N, 1.5), hw = z * sPd + 1 / N;
    const Pr = p2 / p1, sLr = Math.sqrt((b + c) / ((a + b) * (a + c))), Pe = (b - c) / (b + d), sPe = Math.sqrt((b + c + d) * (b * c + b * d + c * d) - b * c * d) / ((b + d) ** 2);
    const psi = b / c, cp = (x, n2, lo) => { if (lo ? x === 0 : x === n2) return lo ? 0 : 1; return lo ? D.qbeta((1 - lvl / 100) / 2, x, n2 - x + 1) : D.qbeta(1 - (1 - lvl / 100) / 2, x + 1, n2 - x); };
    const pl = cp(b, b + c, true), pu = cp(b, b + c, false), orL = pl / (1 - pl), orU = pu < 1 ? pu / (1 - pu) : Infinity;
    const cell = v => R(this.fmtN(v), 10);
    const out = ['', '                 |        Controls        |', 'Cases            |   Exposed   Unexposed  |      Total', '-----------------+------------------------+-----------',
      '         Exposed |' + cell(a) + R(this.fmtN(b), 12) + '  |' + R(this.fmtN(a + b), 11), '       Unexposed |' + cell(c) + R(this.fmtN(d), 12) + '  |' + R(this.fmtN(c + d), 11), '-----------------+------------------------+-----------',
      '           Total |' + cell(a + c) + R(this.fmtN(b + d), 12) + '  |' + R(this.fmtN(N), 11), '',
      'McNemar\'s chi2(1) = ' + R(Number.isFinite(chi2) ? chi2.toFixed(2) : '.', 9) + '    Prob > chi2 = ' + (Number.isFinite(pchi) ? pchi.toFixed(4) : '     .'),
      'Exact McNemar significance probability       = ' + pex.toFixed(4), '', 'Proportion with factor',
      // build .154: the columns, r()'s names and the odds ratio without discordant pairs as in the Stata 19 log
      '        Cases'.padEnd(19) + R(G(p2), 9), '        Controls'.padEnd(19) + R(G(p1), 9) + '     [' + lvl + '% conf. interval]', ' '.repeat(19) + '---------     --------------------',
      '        difference'.padEnd(19) + R(G(Pd), 9) + R(G(Pd - hw), 14) + R(G(Pd + hw), 11),
      '        ratio'.padEnd(19) + R(G(Pr), 9) + R(G(Pr * Math.exp(-z * sLr)), 14) + R(G(Pr * Math.exp(z * sLr)), 11),
      '        rel. diff.'.padEnd(19) + R(G(Pe), 9) + R(G(Pe - z * sPe), 14) + R(G(Pe + z * sPe), 11), '',
      '        odds ratio'.padEnd(19) + R(G(psi), 9) + R(b + c ? G(orL) : '.', 14) + R(Number.isFinite(orU) && b + c ? G(orU) : '.', 11) + '   (exact)'];
    this._cpR = { p_exact: pex, ub_RD_f: Pe + z * sPe, lb_RD_f: Pe - z * sPe, RD_f: Pe, ub_R_f: Pr * Math.exp(z * sLr), lb_R_f: Pr * Math.exp(-z * sLr), R_f: Pr, ub_D_f: Pd + hw, lb_D_f: Pd - hw, D_f: Pd, ub_or: b + c ? orU : NaN, lb_or: b + c ? orL : NaN, or: psi, chi2 };
    this.pushLog({ t: 'stata', stata: body, r: this.crMcc(a, b, c, d, lvl), tbl: out.join('\n'), res: '' });
    this.setState({ mfCmdOk: '✓ ' + (immediate ? 'mcci' : 'mcc') }); return true;
  }
  // build .142: estat bootstrap after bootstrap: the observed value, bias, bootstrap standard error and the intervals
  // asked for — bc (Stata's default), normal, percentile, bca or all — in Stata's layout. The replicates are drawn with
  // the calculator's random numbers, so the values differ from Stata's run with the same seed.
  cqEstatBoot(s) {
    if (this._ckBoot && (this._ckBoot.asRes === this._asResult || !(this._asResult && this._asResult.packet && this._asResult.packet.id === 'bootstrap'))) return this.cdGuard(() => this.ckEstatBoot(s));   // build .153: after a typed bootstrap; what follows serves the Bootstrap page
    const fail = msg => { this.setState({ mfCmdErr: msg, mfCmdOk: '' }); return true; }, A = this._asResult, R = (x, n) => String(x).padStart(n);
    if (!A || !A.packet || A.packet.id !== 'bootstrap' || !A.result) return fail('estat bootstrap works after bootstrap here — e.g.  bootstrap r(mean), reps(999) rseed(1729): summarize y');
    const ci = s.indexOf(','), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), bad = Object.keys(O).find(k => !['bc', 'bca', 'normal', 'percentile', 'all', 'noheader', 'nolegend'].includes(k));
    if (bad) return fail('estat bootstrap, ' + bad + ' is not available here');
    const T = (A.result.tables || []).find(t => t.title === 'Bootstrap estimate'), IV = (A.result.tables || []).find(t => t.title === 'Bootstrap intervals'); if (!T) return fail('the last bootstrap has no estimate');
    const [est, se, bias, , , reps] = T.rows[0], iv = {}; (IV ? IV.rows : [['percentile', T.rows[0][3], T.rows[0][4]]]).forEach(r => { iv[r[0]] = [r[1], r[2]]; });
    const want = O.all ? ['normal', 'percentile', 'bc', 'bca'] : ['normal', 'percentile', 'bc', 'bca'].filter(k => O[k]); if (!want.length) want.push('bc');
    const miss = want.find(k => !iv[k]); if (miss) return fail('estat bootstrap, ' + miss + ' is not available for this bootstrap (block resampling has the percentile interval only)');
    const tag = { normal: '(N)', percentile: '(P)', bc: '(BC)', bca: '(BCa)' }, key = { normal: 'N: Normal', percentile: 'P: Percentile', bc: 'BC: Bias-corrected', bca: 'BCa: Bias-corrected and accelerated' };
    const g8 = v => { for (let d = 10; d >= 1; d--) { const t = Number(v.toPrecision(d)).toString().replace(/^(-?)0\./, '$1.'); if (!/e/.test(t) && t.length <= (v < 0 ? 10 : 9)) return t; } return this.stataG(v); }, G = v => this.stataG(v), lvl = Math.round((1 - (A.packet.alpha ?? 0.05)) * 1000) / 10, B = this._cpBoot || { cmd: 'summarize', exp: 'r(mean)' };
    const out = [];
    if (!O.noheader) out.push('Bootstrap results'.padEnd(48) + 'Number of obs'.padEnd(18) + '=' + R(this.fmtN(A.result.analysisN || 0), 11), ' '.repeat(48) + 'Replications'.padEnd(18) + '=' + R(this.fmtN(reps), 11), '', '      Command: ' + B.cmd, '        _bs_1: ' + B.exp, '');
    out.push('-'.repeat(78), '             |    Observed               Bootstrap', '             | coefficient       Bias    std. err.  [' + lvl + '% conf. interval]', '-------------+----------------------------------------------------------------');
    want.forEach((k, i) => out.push((i ? R('', 12) + ' |' + R('', 12) + R('', 11) + R('', 12) : R('_bs_1', 12) + ' |' + R(g8(est), 12) + R(G(bias), 11) + R(g8(se), 12)) + R(G(iv[k][0]), 12) + R(G(iv[k][1]), 11) + R(tag[k], 6)));
    out.push('-'.repeat(78));
    if (!O.nolegend) { const ks = want.map(k => key[k]), w = Math.max(...ks.map(k => k.indexOf(':'))); ks.forEach((k, i) => out.push((i ? '     ' : 'Key: ') + ' '.repeat(w - k.indexOf(':')) + k)); }
    this.pushLog({ t: 'stata', stata: s, r: this.ckBootCi(want, lvl), tbl: out.join('\n'), res: '' });
    this.setState({ mfCmdOk: '✓ estat bootstrap' }); return true;
  }
  // build .142: pwmean as Stata computes it — every comparison uses the pooled variance of the one-way model (MSE,
  // df = N − k), with Stata's mcompare() adjustments ([R] pwcompare, Methods and formulas). It ran Welch tests per
  // pair for bonferroni / noadjust (R's pairwise.t.test, pool.sd = FALSE) and printed R's tables.
  cqPwmean(body, fail) {
    const raw = this._raw, P = this.cxSplit(body), O = this.cxOpts(P.opt), T = P.toks, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v);
    const okO = ['over', 'mcompare', 'effects', 'cieffects', 'pveffects', 'cimeans', 'groups', 'group', 'sort', 'level'], bad = Object.keys(O).find(k => !okO.includes(k));
    if (bad) return fail('pwmean, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.');
    if (T.length !== 1 || !O.over || O.over === true) return fail('pwmean: use  pwmean y, over(group) [mcompare(tukey) effects]');
    const ov = String(O.over).trim().split(/\s+/); if (ov.length !== 1) return fail('pwmean with more than one over() variable is not available here. Nothing was run.');
    let conds = []; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) return fail(r.err); conds = r.conds; }
    const bm = ov[0].match(/^i?b(\d+)\.(.+)$/i), y = this.cpVar(T[0]), g = this.cpVar(bm ? bm[2] : ov[0].replace(/^i\./i, '')); if (!raw.names.includes(y)) return fail('variable ' + T[0] + ' not found'); if (!raw.names.includes(g)) return fail('variable ' + ov[0] + ' not found');
    const mk = this.cxMaskFor(conds), a = this.cxNum(y, mk); if (!a) return fail(y + ' is not numeric');
    const MC = this.czMcName(O.mcompare); if (!MC) return fail('mcompare(' + O.mcompare + ') is not a method pwmean knows: noadjust, bonferroni, sidak, scheffe, tukey, snk, duncan or dunnett');
    let lvl = 95; if (O.level !== undefined) { lvl = Number(O.level); if (!(lvl >= 10 && lvl <= 99.99)) return fail('level() takes a confidence level between 10 and 99.99'); } else { const al = Number(this.state.alphaSel); if (al > 0 && al < 1) lvl = Math.round((1 - al) * 10000) / 100; }
    const alpha = 1 - lvl / 100;
    const gc = raw.cols[raw.names.indexOf(g)].a, lev = this.cqGroups([g], mk).map(x => x[0]).filter(x => x != null), idx = new Map(lev.map((x, i) => [JSON.stringify(x), i]));
    const n = lev.map(() => 0), s1 = lev.map(() => 0);
    for (let i = 0; i < raw.n; i++) { if (!Number.isFinite(a[i])) continue; const x = gc[i]; if (x == null || x === '' || (typeof x === 'number' && !Number.isFinite(x))) continue; const j = idx.get(JSON.stringify(x)); if (j === undefined) continue; n[j]++; s1[j] += a[i]; }
    const keep = lev.map((_, j) => n[j] > 0), L = lev.filter((_, j) => keep[j]), N = n.filter((_, j) => keep[j]), M = s1.filter((_, j) => keep[j]).map((v, j) => v / N[j]), k = L.length, NT = N.reduce((s, v) => s + v, 0);
    if (k < 2) return fail('pwmean needs at least two groups with observations');
    let sse = 0; for (let i = 0; i < raw.n; i++) { if (!Number.isFinite(a[i])) continue; const x = gc[i]; if (x == null || x === '' || (typeof x === 'number' && !Number.isFinite(x))) continue; const j = idx.get(JSON.stringify(x)); if (j === undefined || !keep[j]) continue; const jj = L.indexOf(lev[j]); sse += (a[i] - M[jj]) ** 2; }
    const df = NT - k; if (df < 1) return fail('insufficient observations');
    const mse = sse / df, levLab = x => typeof x === 'number' ? this.cqValText(g, x) : String(x);
    // every pair (j vs i, i < j), or each level against the control (Dunnett: the lowest level, or over(b#.g)); czPairs and
    // czPairTable (src/console-models.js) also serve pwcompare
    const base = bm ? L.indexOf(Number(bm[1])) : 0; if (base < 0) return fail('level ' + bm[1] + ' of ' + g + ' has no observations');
    const rows = this.czPairs({ M, se: (j, i) => Math.sqrt(mse * (1 / N[j] + 1 / N[i])), df, mc: MC, alpha, base }), grp = !!(O.groups || O.group), show = O.effects ? 'effects' : O.pveffects ? 'pv' : (O.cimeans || grp) && !O.cieffects ? '' : 'ci', m = rows.length;
    const ML = { noadjust: 'Unadjusted', bonferroni: 'Bonferroni', sidak: 'Sidak', scheffe: 'Scheffe', tukey: 'Tukey', snk: 'SNK', duncan: 'Duncan', dunnett: 'Dunnett' }[MC];
    const out = ['', 'Pairwise comparisons of means with equal variances', '', 'Over: ' + g, ...this.czPairTable({ rows, lab: L.map(levLab), g, y, mc: MC, lvl, alpha, show, groups: grp, sort: !!O.sort, means: O.cimeans || grp ? { M, se: N.map(v => Math.sqrt(mse / v)), crit: this._E.critInv(alpha, df), mean: 'Mean', hide: !O.cimeans } : null })];
    // build .154: e() after pwmean: the groups' means, for test and lincom (they were the last regression's)
    { const smp = new Uint8Array(raw.n); for (let i = 0; i < raw.n; i++) { const x = gc[i]; if (Number.isFinite(a[i]) && x != null && x !== '' && idx.has(JSON.stringify(x))) smp[i] = 1; }
      this._ceE = { cmd: 'pwmean', title: 'Pairwise comparisons of means', depvar: y, cols: L.map((x, j) => ({ name: x + (j ? '' : 'bn') + '.' + g, parts: [{ v: g, f: true, code: x }], omit: '' })), b: Float64Array.from(M), V: M.map((_, j) => Float64Array.from(M, (_2, q) => j === q ? mse / N[j] : 0)), N: NT, df_r: df, ll: NaN, ll0: NaN, rank: k, family: '', link: 'identity', sample: smp, w: null, wtype: '', vce: 'ols', vcetype: '', level: lvl, notes: [], head: [], est: true }; this._ceLast = { kind: 'ce', cmd: 'pwmean' }; }
    this._cpR = { N: NT, df_r: df, k: k, m: m };
const qy = this.cdRq(y), qg = this.cdRq(g); this._ceE.rcode = 'm <- lm('; this._ceE.cols.forEach((c, j) => { c.rn = 'factor(' + qg + ')' + L[j]; });   // build .158
    const rq = this.crIf('m <- lm(' + qy + ' ~ 0 + factor(' + qg + '), data = df)   # the means of the groups, with the pooled variance\nM <- coef(m); S <- vcov(m); names(M) <- c(' + L.map(x => JSON.stringify(levLab(x))).join(', ') + ')\n' + this.crPairs({ k, df, lvl, mc: MC, base, lab: levLab(L[base]), show: !!show, means: O.cimeans || grp }), P.ifs);
    this.pushLog({ t: 'stata', stata: body, r: rq, tbl: out.join('\n'), res: '' }); this.setState({ mfCmdOk: '✓ pwmean' });
    return true;
  }
  cqTests(typed, v0, fail) {
    let body = typed, inr = ''; if (/\sin\s+-?(\d|[fl]\b)/i.test(typed)) { const Q = this.cdSplit(typed); inr = Q.inr; if (inr) body = Q.body.trim() + (Q.ifs ? ' if ' + Q.ifs : '') + (Q.opt ? ', ' + Q.opt : ''); }   // build .163: in
    const raw = this._raw, P = this.cxSplit(body), O = this.cxOpts(P.opt), T = P.toks, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v);
    let conds = []; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) return fail(r.err); conds = r.conds; }
    const mk = inr ? this.cdRows(P.ifs, inr) : this.cxMaskFor(conds), V = t => this.cpVar(t), num = v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is not numeric'); return a; };
    const sum = a => a.reduce((s, v) => s + v, 0), pz = z => 2 * (1 - this.cqPhi(Math.abs(z))), p4 = x => x.toFixed(4);
    const lab = (g, x) => typeof x === 'string' ? g + '=="' + x + '"' : g + '==' + this.cqNum(x);
    const print = (tbl, r) => { this.pushLog({ t: 'stata', stata: typed, r: inr ? this.ntIf(r, { ifs: P.ifs, inr }) : this.crIf(r, P.ifs), tbl, res: '' }); this.setState({ mfCmdOk: '✓ ' + v0 }); return true; };
    // build .123: options each test carries out; others are refused (they were accepted and ignored, e.g. bitest, detail)
    { const OKO = { ranksum: ['by'], signrank: [], kwallis: ['by'], bitest: ['detail'] }[v0]; if (OKO) { const bad = Object.keys(O).find(k => !OKO.includes(k)); if (bad) return fail(v0 + ', ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.'); } }
    // build .132: Stata's layout (the values end at column 31) and its rounding of an exact half to even (-1.625 → -1.62)
    const f2 = v => { const x = Math.abs(v) * 100, fl = Math.floor(x); if (x - fl === 0.5) { const q = (fl % 2 ? fl + 1 : fl) / 100; return (v < 0 && q ? '-' : '') + q.toFixed(2); } return v.toFixed(2); };
    const varLines = rows => rows.map(([l, v]) => l.padEnd(21) + R(f2(v), 10));
    // build .132: the exact p-value Stata 17+ prints when the sample has at most 200 observations: the permutation
    // distribution of the statistic with midranks (twice the ranks, so the sums are integers), two-sided as
    // P(|T - E| >= |t - E|); ranksum over the smaller group (the same p), signrank with each nonzero difference's sign
    const twice = r => r.map(v => Math.round(2 * v)), exactP = (dist, t, E) => { let p = 0, tot = 0; for (let s2 = 0; s2 < dist.length; s2++) { if (!dist[s2]) continue; tot += dist[s2]; if (Math.abs(s2 - E) >= Math.abs(t - E)) p += dist[s2]; } return Math.min(1, p / tot); };
    const rsExact = (r2, inG) => { const n1 = inG.filter(Boolean).length, S = r2.reduce((a, b) => a + b, 0), grp = new Map(); r2.forEach(v => grp.set(v, (grp.get(v) || 0) + 1));
      const dp = Array.from({ length: n1 + 1 }, () => new Float64Array(S + 1)), lo = new Array(n1 + 1).fill(Infinity), hi = new Array(n1 + 1).fill(-1); dp[0][0] = 1; lo[0] = hi[0] = 0;
      for (const [v, t] of grp) { const C = [1]; for (let k = 1; k <= t; k++) C[k] = C[k - 1] * (t - k + 1) / k;
        for (let c = n1 - 1; c >= 0; c--) { if (hi[c] < 0) continue; const src = dp[c], a = lo[c], b = hi[c];
          for (let k = 1; k <= t && c + k <= n1; k++) { const dst = dp[c + k], off = k * v, ck = C[k]; for (let s2 = a; s2 <= b; s2++) { const x = src[s2]; if (x) dst[s2 + off] += x * ck; } if (a + off < lo[c + k]) lo[c + k] = a + off; if (b + off > hi[c + k]) hi[c + k] = b + off; } } }
      return exactP(dp[n1], r2.reduce((a, v, i) => a + (inG[i] ? v : 0), 0), n1 * (r2.length + 1)); };
    const srExact = (r2, d) => { const nz = d.map((x, i) => [x, r2[i]]).filter(q => q[0] !== 0), S = nz.reduce((a, q) => a + q[1], 0); let dp = new Float64Array(S + 1); dp[0] = 1;
      for (const [, v] of nz) { const nd = new Float64Array(S + 1); for (let s2 = 0; s2 <= S; s2++) if (dp[s2]) { nd[s2] += dp[s2] / 2; nd[s2 + v] += dp[s2] / 2; } dp = nd; }
      return exactP(dp, nz.reduce((a, q) => a + (q[0] > 0 ? q[1] : 0), 0), S / 2); };
    const twoGroups = (gv, a) => { const gc = raw.cols[raw.names.indexOf(gv)].a, groups = this.cqGroups([gv], mk).filter(x => x[0] != null && !(typeof x[0] === 'number' && !Number.isFinite(x[0]))), out = [[], []];
      if (groups.length !== 2) throw new Error(groups.length > 2 ? 'more than 2 groups found, only 2 allowed' : 'only one group found');
      for (let i = 0; i < raw.n; i++) { if (!Number.isFinite(a[i])) continue; const j = gc[i] === groups[0][0] ? 0 : gc[i] === groups[1][0] ? 1 : -1; if (j >= 0) out[j].push(a[i]); }
      return { groups: groups.map(x => x[0]), out }; };
    if (v0 === 'ranksum') {
      if (T.length !== 1 || !O.by) return fail('ranksum: use  ranksum y, by(group)');
      const y = V(T[0]), g = V(O.by), { groups, out } = twoGroups(g, num(y)), xs = [...out[0], ...out[1]], n1 = out[0].length, n2 = out[1].length, n = n1 + n2;
      if (!n1 || !n2) return fail('insufficient observations');
      const { r, ties } = this.cqRank(xs), T1 = sum(r.slice(0, n1)), T2 = n * (n + 1) / 2 - T1, E1 = n1 * (n + 1) / 2, E2 = n2 * (n + 1) / 2;
      const vu = n1 * n2 * (n + 1) / 12, adj = n > 1 ? -n1 * n2 * ties / (12 * n * (n - 1)) : 0, va = vu + adj, z = (T1 - E1) / Math.sqrt(va), p = pz(z);
      this._cpR = { N_1: n1, N_2: n2, z, Var_a: va, sum_obs: T1, sum_exp: E1, p };
      const gl = x => this.abbr(this.cqValText(g, x), 12), small = n1 <= n2, pe = n <= 200 ? rsExact(twice(r), r.map((_, i) => small ? i < n1 : i >= n1)) : NaN; if (Number.isFinite(pe)) this._cpR.p_exact = pe;
      const hl = x => typeof x === 'string' ? lab(g, x) : g + '==' + this.cqValText(g, x);   // value labels, as Stata's H0 line
      return print(['', 'Two-sample Wilcoxon rank-sum (Mann–Whitney) test', '', R(this.abbr(g, 12), 12) + ' |      Obs    Rank sum    Expected', '-------------+---------------------------------',
        R(gl(groups[0]), 12) + ' |' + R(this.fmtN(n1), 9) + R(G(T1), 12) + R(G(E1), 12), R(gl(groups[1]), 12) + ' |' + R(this.fmtN(n2), 9) + R(G(T2), 12) + R(G(E2), 12), '-------------+---------------------------------',
        R('Combined', 12) + ' |' + R(this.fmtN(n), 9) + R(G(T1 + T2), 12) + R(G(E1 + E2), 12), '', ...varLines([['Unadjusted variance', vu], ['Adjustment for ties', adj]]), ' '.repeat(21) + '----------', ...varLines([['Adjusted variance', va]]), '',
        'H0: ' + y + '(' + hl(groups[0]) + ') = ' + y + '(' + hl(groups[1]) + ')', '         z = ' + z.toFixed(3).padStart(6), 'Prob > |z| = ' + p4(p), ...(Number.isFinite(pe) ? ['Exact prob = ' + p4(pe)] : [])].join('\n'),
        this.crRanksum(y, g, Number.isFinite(pe)));
    }
    if (v0 === 'signrank') {
      const mm = T.join(' ').match(/^(\S+)\s*=\s*(\S+)$/); if (!mm) return fail('signrank: use  signrank before = after   or   signrank y = #');
      const a = num(V(mm[1])), isC = /^-?(\d+\.?\d*|\.\d+)$/.test(mm[2]), b = isC ? null : num(V(mm[2])), c = isC ? Number(mm[2]) : 0, d = [];
      for (let i = 0; i < raw.n; i++) { const x = a[i], w = isC ? c : b[i]; if (Number.isFinite(x) && Number.isFinite(w)) d.push(x - w); }
      const n = d.length; if (!n) return fail('no observations');
      const { r } = this.cqRank(d.map(Math.abs)), nz = d.filter(x => x !== 0), { ties } = this.cqRank(nz.map(Math.abs));
      let sp = 0, sn = 0, s0 = 0, np = 0, nn = 0, n0 = 0; d.forEach((x, i) => { if (x > 0) { sp += r[i]; np++; } else if (x < 0) { sn += r[i]; nn++; } else { s0 += r[i]; n0++; } });
      const tot = n * (n + 1) / 2, E = (tot - s0) / 2, vu = n * (n + 1) * (2 * n + 1) / 24, ta = -ties / 48, za = -n0 * (n0 + 1) * (2 * n0 + 1) / 24, va = vu + ta + za, z = va > 0 ? (sp - E) / Math.sqrt(va) : NaN, p = pz(z);
      this._cpR = { N_pos: np, N_neg: nn, N_tie: n0, sum_pos: sp, sum_neg: sn, z, Var_a: va, p }; const pe = n <= 200 && nz.length ? srExact(twice(r), d) : NaN; if (Number.isFinite(pe)) this._cpR.p_exact = pe;
      const row = (l, k, s, e) => R(l, 12) + ' |' + R(this.fmtN(k), 9) + R(G(s), 12) + R(G(e), 12);
      return print(['', 'Wilcoxon signed-rank test', '', '        Sign |      Obs   Sum ranks    Expected', '-------------+---------------------------------', row('Positive', np, sp, E), row('Negative', nn, sn, E), row('Zero', n0, s0, s0), '-------------+---------------------------------', row('All', n, tot, tot), '',
        ...varLines([['Unadjusted variance', vu], ['Adjustment for ties', ta], ['Adjustment for zeros', za]]), ' '.repeat(21) + '----------', ...varLines([['Adjusted variance', va]]), '', 'H0: ' + mm[1] + ' = ' + mm[2], '         z = ' + z.toFixed(3).padStart(6), 'Prob > |z| = ' + p4(p), ...(Number.isFinite(pe) ? ['Exact prob = ' + p4(pe)] : [])].join('\n'),
        this.crSignrank(V(mm[1]), isC ? '' : V(mm[2]), c, Number.isFinite(pe)));
    }
    if (v0 === 'kwallis') {
      if (T.length !== 1 || !O.by) return fail('kwallis: use  kwallis y, by(group)');
      const y = V(T[0]), g = V(O.by), a = num(y), gc = raw.cols[raw.names.indexOf(g)].a, groups = this.cqGroups([g], mk).filter(x => x[0] != null), xs = [], gi = [];
      for (let i = 0; i < raw.n; i++) { if (!Number.isFinite(a[i])) continue; const j = groups.findIndex(x => x[0] === gc[i]); if (j >= 0) { xs.push(a[i]); gi.push(j); } }
      const n = xs.length, k = groups.length; if (k < 2) return fail('only one group found');
      const { r, ties } = this.cqRank(xs), Rs = new Array(k).fill(0), ns = new Array(k).fill(0); r.forEach((v, i) => { Rs[gi[i]] += v; ns[gi[i]]++; });
      const H = 12 / (n * (n + 1)) * Rs.reduce((s, v, j) => s + v * v / ns[j], 0) - 3 * (n + 1), Ht = H / (1 - ties / (n * n * n - n)), df = k - 1, E = this._E;
      const p = E.pChi2(H, df), pt = E.pChi2(Ht, df); const pk = p => p < 0.00005 ? ' 0.0001' : p4(p);   // build .161: Stata prints 0.0001, with one space more, where four decimals would be 0
      this._cpR = { df, chi2: H, chi2_adj: Ht };
      const labs = groups.map(x => this.abbr(this.cqValText(g, x[0]), 20)), w1 = Math.max(g.length, ...labs.map(l => l.length)), w2 = Math.max(3, ...ns.map(v => this.fmtN(v).length)), w3 = Math.max(8, ...Rs.map(v => v.toFixed(2).length));
      const left = /^%-/.test(String((raw.vfmts && raw.vfmts[g]) || (raw.fmts && raw.fmts[g]) || ''));   // build .154: as the variable's display format aligns it
      const line = '  +' + '-'.repeat(w1 + 2) + '-' + '-'.repeat(w2 + 2) + '-' + '-'.repeat(w3 + 2) + '+', mid = '  |' + '-'.repeat(w1 + 2) + '+' + '-'.repeat(w2 + 2) + '+' + '-'.repeat(w3 + 2) + '|';
      return print(['', 'Kruskal–Wallis equality-of-populations rank test', '', line, '  | ' + (left ? g.padEnd(w1) : R(g, w1)) + ' | ' + R('Obs', w2) + ' | ' + R('Rank sum', w3) + ' |', mid, ...labs.map((l, j) => '  | ' + (left ? l.padEnd(w1) : R(l, w1)) + ' | ' + R(this.fmtN(ns[j]), w2) + ' | ' + R(Rs[j].toFixed(2), w3) + ' |'), line, '',
        '  chi2(' + df + ') = ' + H.toFixed(3), R('Prob', ('  chi2(' + df + ')').length) + ' = ' + pk(p), '', '  chi2(' + df + ') with ties = ' + Ht.toFixed(3), R('Prob', ('  chi2(' + df + ') with ties').length) + ' = ' + pk(pt)].join('\n'),   // build .153: as Stata 19's log
        this.crKwallis(y, g));
    }
    const lv = this.cqLevel(O); if (lv.err) return fail(lv.err); const z0 = this.cqInv(t => this.cqPhi(t), 1 - lv.a / 2, -40, 40, true), lvl = +lv.lv.toFixed(2);
    const tails = (z, l) => ['', l[0], ' Pr(Z < z) = ' + p4(this.cqPhi(z)) + '         Pr(|Z| > |z|) = ' + p4(pz(z)) + '          Pr(Z > z) = ' + p4(1 - this.cqPhi(z))];
    if (v0 === 'prtest') {
      // build .122: cluster() with rho(): the variance times Stata's design effect 1 + ((CV² + 1)·m − 1)·rho, with m the
      // average cluster size and CV the (population) coefficient of variation of the sizes, in each group
      { const bad = Object.keys(O).find(k => !['by', 'cluster', 'rho', 'level'].includes(k)); if (bad) return fail('option ' + bad + ' is not available with prtest here. Nothing was run.'); }
      if (O.cluster && O.rho === undefined) return fail('prtest with cluster() needs rho(#), the intraclass correlation (Stata requires it too)');
      const rho = O.cluster ? Number(O.rho) : 0; if (O.cluster && !(rho >= 0 && rho <= 1)) return fail('rho() must be between 0 and 1');
      const clV = O.cluster ? V(O.cluster) : null, clA = clV ? raw.cols[raw.names.indexOf(clV)].a : null, yAll = T.length ? (() => { try { return num(V((T[0] || '').split('==')[0].trim())); } catch (e) { return null; } })() : null;
      const DE = keep => { if (!clA) return { D: 1 }; const cnt = new Map(); for (let i = 0; i < raw.n; i++) { if (!keep(i)) continue; const c = clA[i]; if (c == null || (typeof c === 'number' && !Number.isFinite(c)) || c === '') continue; cnt.set(c, (cnt.get(c) || 0) + 1); } const sz = [...cnt.values()], k = sz.length, m = sz.reduce((t, v) => t + v, 0) / k, cv = Math.sqrt(sz.reduce((t, v) => t + (v - m) ** 2, 0) / k) / m; return { D: 1 + ((cv * cv + 1) * m - 1) * rho, k, m, cv }; };
      const clLines = d => ['Number of clusters = ' + R(this.fmtN(d.k), 9), 'Avg. cluster size  = ' + R(d.m.toFixed(2), 9), 'CV cluster size    = ' + R(d.cv.toFixed(4), 9), 'Intraclass corr.   = ' + R(rho.toFixed(4), 9)];   // build .153: Stata 19's columns
      if (O.by) {
        if (T.length !== 1) return fail('prtest: use  prtest y, by(group)'); const y = V(T[0]), g = V(O.by), { groups, out } = twoGroups(g, num(y));
        if (out.some(x => x.some(v => v !== 0 && v !== 1))) return fail(y + ' is not a 0/1 variable');
        const [a1, a2] = out, n1 = a1.length, n2 = a2.length, p1 = sum(a1) / n1, p2 = sum(a2) / n2, d = p1 - p2, pp = (sum(a1) + sum(a2)) / (n1 + n2);
        const gc = raw.cols[raw.names.indexOf(g)].a, inG = j => i => (!mk || mk[i]) && Number.isFinite(yAll[i]) && gc[i] === groups[j], D1 = DE(inG(0)), D2 = DE(inG(1));
        const s1 = Math.sqrt(p1 * (1 - p1) / n1 * D1.D), s2 = Math.sqrt(p2 * (1 - p2) / n2 * D2.D), sd = Math.sqrt(s1 * s1 + s2 * s2), s0 = Math.sqrt(pp * (1 - pp) * (D1.D / n1 + D2.D / n2)), z = d / s0;
        this._cpR = this.cqPrRes([n1, n2], [p1, p2], [s1, s2], sd, s0, z, z0, lvl);
        const l1 = this.cqValText(g, groups[0]), l2 = this.cqValText(g, groups[1]), row = (l, m, s) => R(this.abbr(l, 12), 12) + ' |' + R(G(m), 11) + R(G(s), 11) + ' '.repeat(17) + R(G(m - z0 * s), 13) + R(G(m + z0 * s), 12);
        const head2 = clA ? ['', 'Two-sample test of proportions', 'Cluster variable: ' + clV, ('Group: ' + this.abbr(l1, 12)).padEnd(46) + 'Group: ' + this.abbr(l2, 12), ...[['Number of obs      = ' + R(this.fmtN(n1), 9), 'Number of obs      = ' + R(this.fmtN(n2), 9)], ...clLines(D1).map((x, i) => [x, clLines(D2)[i]])].map(([a, b]) => ('  ' + a).padEnd(48) + b), '', '-'.repeat(78)]
          : ['', 'Two-sample test of proportions' + R(this.abbr(l1, 12) + ': Number of obs = ' + R(this.fmtN(n1), 8), 48), R(this.abbr(l2, 12) + ': Number of obs = ' + R(this.fmtN(n2), 8), 78), '-'.repeat(78)];
        return print([...head2,
          '       Group |       Mean   Std. err.      z    P>|z|     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64), row(l1, p1, s1), row(l2, p2, s2), '-------------+' + '-'.repeat(64), row('diff', d, sd),
          '             |  under H0:' + R(G(s0), 11) + R(z.toFixed(2), 9) + R(pz(z).toFixed(3), 8), '-'.repeat(78), ('        diff = prop(' + l1 + ') - prop(' + l2 + ')').padEnd(66) + 'z = ' + R(z.toFixed(4), 8), '    H0: diff = 0', '',
          '    Ha: diff < 0                 Ha: diff != 0                 Ha: diff > 0', ...tails(z, ['']).slice(2)].join('\n'), this.crPr({ pre: 'd <- na.omit(' + this.crCols([y, g, ...(clV ? [clV] : [])]) + ')\n', k: 'c(tapply(d$' + this.cdRq(y) + ', d$' + this.cdRq(g) + ', sum))', n: 'c(table(d$' + this.cdRq(g) + '))', ...(clV ? { rho, cl: 'd$' + this.cdRq(clV) + ', d$' + this.cdRq(g) } : {}) }, lvl));
      }
      // build .162: prtest y1 == y2, the proportions of two variables, each with its own observations
      const m2 = T.join(' ').match(/^(\S+?)\s*==\s*([\p{L}_]\S*)$/u); if (m2) { if (clA) return fail('prtest y1 == y2 with cluster() is not available here. Nothing was run.'); const vs = [V(m2[1]), V(m2[2])], X = vs.map(v => Array.from(num(v)).filter(Number.isFinite)), k = X.findIndex(x => x.some(v => v !== 0 && v !== 1)); if (k >= 0) return fail(vs[k] + ' is not a 0/1 variable'); if (X.some(x => !x.length)) return fail('no observations'); const sh = vs.map(v => v.slice(0, 12));
        const [n1, n2] = X.map(x => x.length), [p1, p2] = X.map(x => sum(x) / x.length), d = p1 - p2, pp = (sum(X[0]) + sum(X[1])) / (n1 + n2), s1 = Math.sqrt(p1 * (1 - p1) / n1), s2 = Math.sqrt(p2 * (1 - p2) / n2), sd = Math.hypot(s1, s2), s0 = Math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2)), z = d / s0, row = (l, m, s) => R(this.abbr(l, 12), 12) + ' |' + R(G(m), 11) + R(G(s), 11) + ' '.repeat(17) + R(G(m - z0 * s), 13) + R(G(m + z0 * s), 12); this._cpR = this.cqPrRes([n1, n2], [p1, p2], [s1, s2], sd, s0, z, z0, lvl);
        return print(['', 'Two-sample test of proportions' + R(sh[0] + ': Number of obs = ' + R(this.fmtN(n1), 8), 48), R(sh[1] + ': Number of obs = ' + R(this.fmtN(n2), 8), 78), '-'.repeat(78), '    Variable |       Mean   Std. err.      z    P>|z|     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64), row(sh[0], p1, s1), row(sh[1], p2, s2), '-------------+' + '-'.repeat(64), row('diff', d, sd), '             |  under H0:' + R(G(s0), 11) + R(z.toFixed(2), 9) + R(pz(z).toFixed(3), 8), '-'.repeat(78), ('        diff = prop(' + sh[0] + ') - prop(' + sh[1] + ')').padEnd(66) + 'z = ' + R(z.toFixed(4), 8), '    H0: diff = 0', '', '    Ha: diff < 0                 Ha: diff != 0                 Ha: diff > 0', ...tails(z, ['']).slice(2)].join('\n'), this.crPr({ k: 'c(' + vs.map(v => this.cdRq(v) + ' = sum(df$' + this.cdRq(v) + ', na.rm = TRUE)').join(', ') + ')', n: 'c(' + vs.map(v => 'sum(!is.na(df$' + this.cdRq(v) + '))').join(', ') + ')' }, lvl)); }
      const mm = T.join(' ').match(/^(\S+)\s*==\s*(\d*\.?\d+)$/); if (!mm) return fail('prtest: use  prtest y == 0.5,  prtest y, by(group)  or  prtest y1 == y2');
      const y = V(mm[1]), p0 = Number(mm[2]); if (!(p0 > 0 && p0 < 1)) return fail('the hypothesized proportion must be between 0 and 1');
      const x = Array.from(num(y)).filter(Number.isFinite); if (x.some(v => v !== 0 && v !== 1)) return fail(y + ' is not a 0/1 variable'); const n = x.length; if (!n) return fail('no observations');
      const D0 = DE(i => (!mk || mk[i]) && Number.isFinite(yAll[i])), ph = sum(x) / n, se = Math.sqrt(ph * (1 - ph) / n * D0.D), z = (ph - p0) / Math.sqrt(p0 * (1 - p0) / n * D0.D);
      this._cpR = this.cqPrRes([n], [ph], [se], 0, 0, z, z0, lvl);
      const head1 = clA ? ['', 'One-sample test of proportion'.padEnd(48) + 'Number of obs      = ' + R(this.fmtN(n), 9), ('Cluster variable: ' + clV).padEnd(48) + clLines(D0)[0], ...clLines(D0).slice(1).map(x => ' '.repeat(48) + x), '', '-'.repeat(78)]
        : ['', 'One-sample test of proportion'.padEnd(48) + 'Number of obs      = ' + R(this.fmtN(n), 9), '', '-'.repeat(78)];
      return print([...head1, '    Variable |       Mean   Std. err.                     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64),
        R(this.abbr(y, 12), 12) + ' |' + R(G(ph), 11) + R(G(se), 11) + ' '.repeat(17) + R(G(ph - z0 * se), 13) + R(G(ph + z0 * se), 12), '-'.repeat(78), ('    p = proportion(' + y + ')').padEnd(66) + 'z = ' + R(z.toFixed(4), 8), 'H0: p = ' + p0, '',
        '     Ha: p < ' + p0 + '                 Ha: p != ' + p0 + '                   Ha: p > ' + p0, ...tails(z, ['']).slice(2)].join('\n'), this.crPr({ k: 'sum(df$' + this.cdRq(y) + ', na.rm = TRUE)', n: 'sum(!is.na(df$' + this.cdRq(y) + '))', p0, ...(clV ? { rho, cl: 'df$' + this.cdRq(clV) + '[!is.na(df$' + this.cdRq(y) + ')]' } : {}) }, lvl));
    }
    if (v0 === 'bitest') {
      const mm = T.join(' ').match(/^(\S+)\s*==\s*(\d*\.?\d+)$/); if (!mm) return fail('bitest: use  bitest y == 0.5');
      const y = V(mm[1]), p0 = Number(mm[2]); if (!(p0 > 0 && p0 < 1)) return fail('the hypothesized probability must be between 0 and 1');
      const x = Array.from(num(y)).filter(Number.isFinite); if (x.some(v => v !== 0 && v !== 1)) return fail(y + ' is not a 0/1 variable'); const n = x.length, k = sum(x); if (!n) return fail('no observations');
      const r = this.cqBinom(n, k, p0); this._cpR = { N: n, k, p_l: r.lo, p_u: r.hi, p: r.two };
      const L = this.cqBiText(this.abbr(y, 12), n, k, p0, r, O.detail);
      return print(L.join('\n'), 'k <- sum(df$' + y + ', na.rm = TRUE); n <- sum(!is.na(df$' + y + ')); binom.test(k, n, p = ' + p0 + ')\n' + this.crBinom('k', 'n', p0, O.detail));
    }
    return false;
  }
  // build .111: a weight that came from a typed svyset applies to svy: commands only, as in Stata; other analyses run
  // unweighted (the weight comes back with the next command). A weight chosen in Settings still applies everywhere.
  cqSvyScope(text) {
    if (this._cqSvyRerun) { this._cqSvyRerun = false; return false; }
    const S = this.state, s = String(text || '').trim().replace(/^[.>]\s*/, '');
    if (!S.weightVar || S.weightVar !== this._svysetW || /^svy/i.test(s)) return false;
    if (!/^(su|sum|summ|summa|summar|summari|summariz|summarize|mean|total|ta|tab|tabu|tabul|tabula|tabulat|tabulate|tab1|tab2|tabstat|table|pwcorr|cor|corr|correlate|ttest|oneway|anova|regress|reg|logit|logistic|ologit|oprobit|poisson|histogram|hist|graph|gr|scatter|twoway|tw|line|kdensity|ci|proportion|prop|spearman|sdtest|swilk)\b|^(summary|table|lm|glm|aov|t\.test|cor\.test|cor|hist|plot|boxplot|barplot)\s*\(/i.test(s)) return false;
    this._cxW = { prev: S.weightVar, prevAuto: S.weightAuto, val: '' }; this.clearMemo(); this._cxQuiet = true;
    this.setState({ weightVar: '', weightAuto: false }, () => { this._cxQuiet = false; this._cqSvyRerun = true; try { this.runCmdLine(text); } finally { this._cqSvyRerun = false; }
      // build .117: the svyset weight comes back at once after a command that only prints (summarize, mean, tabstat,
      // ci, proportion, count); after one that fills a tab (regress, tabulate, a graph) it comes back when you leave
      // that tab or type the next command, so the menus never stay unweighted without saying so
      const A = { prev: S.weightVar, prevAuto: S.weightAuto }, printOnly = /^(su|sum|summ|summa|summar|summari|summariz|summarize|mean|total|tabstat|ci|proportion|prop|count)\b/i.test(s);
      this.setState({}, () => {
        if (this.state.weightVar) return;
        if (printOnly) { this._cxW = null; this.clearMemo(); this._cxQuiet = true; this.setState({ weightVar: A.prev, weightAuto: A.prevAuto }, () => { this._cxQuiet = false; }); }
        else this._svyAside = { tab: this.state.tab, prev: A.prev, prevAuto: A.prevAuto };
      });
    });
    return true;
  }
  // margins as Stata prints them (predictive margins with delta-method standard errors), from the Regression page's result
  cqMarginsText(mg, want) {
    const S = this.state, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), fam = mg.family, ols = fam === 'ols';
    const lvl = +(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2), st = ols ? 't' : 'z';
    const expr = ols ? 'Linear prediction, predict()' : fam === 'poisson' ? 'Predicted number of events, predict()' : 'Pr(' + S.depVar + '), predict()';
    const vce = S.regVce === 'svy' ? 'Linearized' : S.regVce === 'robust' || S.regVce === 'cluster' ? 'Robust' : ols ? 'OLS' : 'OIM';
    // build .122: after regress, Stata's t statistics, p-values and intervals use the model's residual df (the worker uses z)
    const M0 = this._rgCtx && this._rgCtx.M, dfR = ols && M0 ? (M0.dfT != null && M0.dfT > 0 ? M0.dfT : M0.df2) : Infinity, E = this._E;
    const crit = Number.isFinite(dfR) && dfR > 0 ? E.critInv(1 - lvl / 100, dfR) : E.critInv(1 - lvl / 100, 0);
    const fix = q => { if (!Number.isFinite(dfR) || !(dfR > 0) || !Number.isFinite(q.se)) return q; const t = q.y / q.se; return { ...q, t, p: E.pT(t, dfR), lo: q.y - crit * q.se, hi: q.y + crit * q.se }; };
    const row = (lab, q0) => { const q = fix(q0); return R(this.abbr(String(lab), 12), 12) + ' |' + R(G(q.y), 11) + R(G(q.se), 11) + R(Number.isFinite(q.t) ? q.t.toFixed(2) : '.', 9) + R(Number.isFinite(q.p) ? q.p.toFixed(3) : '.', 8) + R(G(q.lo), 13) + R(G(q.hi), 12); };
    const out = [(want.atmeans ? 'Adjusted predictions' : 'Predictive margins') + ('Number of obs = ' + this.fmtN(mg.n)).padStart(78 - (want.atmeans ? 20 : 18)), 'Model VCE: ' + vce, '', 'Expression: ' + expr];
    // build .123: atmeans — Stata's At: legend, the other covariates at their means in the estimation sample (each level
    // of a factor as the share of rows in it, named code.variable)
    if (want.atmeans && this._rgCtx && this._rgCtx.bp && this._rgCtx.yM) { const C = this._rgCtx, raw = this._raw, at = [];
      const rows = []; for (let i = 0; i < C.yM.length; i++) { if (!Number.isFinite(C.yM[i])) continue; if (C.bp.some(pr => pr.kind === 'num' ? !Number.isFinite(pr.a[i]) : pr.a[i] == null)) continue; rows.push(i); }
      const code = (v, L) => { const R = this._E.labRev(raw, v); return R.has(String(L)) ? R.get(String(L)) : L; };
      for (const pr of C.bp) { if (pr.name === want.x || pr.name === want.by) continue;
        if (pr.kind === 'num') { let t = 0; rows.forEach(i => { t += pr.a[i]; }); at.push([pr.name, t / rows.length]); }
        else for (const L of pr.levels) { let k = 0; rows.forEach(i => { if (pr.a[i] === L) k++; }); at.push([code(pr.name, L) + '.' + pr.name, k / rows.length]); } }
      if (at.length && rows.length) { const wN = Math.max(...at.map(a2 => a2[0].length)); at.forEach((a2, k) => out.push((k ? '    ' : 'At: ') + a2[0].padEnd(wN) + ' = ' + G(a2[1]) + ' (mean)')); } }
    const body = [];
    if (mg.xCat) {
      body.push(R(this.abbr(want.by ? want.x + '#' + want.by : want.x, 12), 12) + ' |');
      // Stata's order: the first factor's levels outermost (Male#1, Male#2, … Female#1)
      const nx = Math.max(0, ...mg.series.map(s => s.pts.length));
      for (let i = 0; i < nx; i++) for (const s of mg.series) { const q = s.pts[i]; if (q) body.push(row(this.abbr(String(want.by ? q.x + '#' + s.label : q.x), 11) + ' ', q)); }
    } else {
      const legend = []; let k = 0;
      for (const s of mg.series) for (const q of s.pts) { k++; legend.push(R(k + '._at: ', 9) + want.x + ' = ' + G(q.x) + (want.by ? ', ' + want.by + ' = ' + s.label : '')); body.push(row(k + ' ', q)); }
      out.push('', ...legend); body.unshift(R('_at', 12) + ' |');
    }
    if (mg.sampled) out.push('', 'note: averaged over a random sample of ' + this.fmtN(mg.sampN) + ' rows (large data)');
    return [...out, '', '-'.repeat(78), '             |            Delta-method', '             |     Margin   std. err.      ' + st + '    P>|' + st + '|     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64), ...body, '-'.repeat(78)].join('\n');
  }
  // a graph of variables with no values answers as Stata does (no observations), instead of an empty chart
  cqNoObs(s) {
    const raw = this._raw; if (!raw || !raw.n) return '';
    if (!/^(histogram|histogra|histogr|histog|histo|hist|kdensity|kdensit|kdensi|kdens|scatter|sc|twoway|tw|line|tsline|(graph|gr)\s+(h?bar|h?box|dot|pie))\b/i.test(s)) return '';
    const im = s.match(/\sif\s+([^,]+)/), head = im ? s.slice(0, im.index) + ' ' + s.slice(im.index + im[0].length) : s;
    const names = [...new Set((head.match(/[A-Za-z_]\w*/g) || []).map(t => raw.names.find(n => n.toLowerCase() === t.toLowerCase())).filter(Boolean))];
    if (!names.length) return '';
    let mk = null; if (im) { const r = this.stataConds(im[1]); if (r.err) return ''; try { mk = this.cxMaskFor(r.conds); } catch (e) { return ''; } } else mk = this.mask();
    const cols = names.map(n => raw.cols[raw.names.indexOf(n)]);
    for (let i = 0; i < raw.n; i++) { if (mk && !mk[i]) continue; if (cols.every(c => c.k === 'n' ? Number.isFinite(c.a[i]) : c.a[i] != null && c.a[i] !== '')) return ''; }
    return 'no observations — ' + names.join(' and ') + (names.length > 1 ? ' have' : ' has') + ' no values' + (im || mk ? ' in these rows' : '') + ' (all missing)';
  }
  // build .112: a chart opened by a command is drawn at once — its variables go to the chart builder's settings
  // (csPages[kind]); the page's older pX / pY settings alone left the builder asking for variables
  cqPlotSig() { const S = this.state; return JSON.stringify([S.tab, S.plotKind, S.pX, S.pY, S.pYs, S.pG]); }
  // s: the typed command; its options (bin(), percent, (mean) y …) set the chart as Stata would draw it; returns a note
  cqChartSync(s) {
    const S = this.state, k = S.plotKind, x = S.pX, y = S.pY; if (S.tab !== 'plots' || !k || !x) return '';
    const p = ['hist', 'box', 'density', 'pie', 'donut', 'bar', 'dot'].includes(k) ? { x } : ['gbox', 'violin', 'scatter', 'scatterplain', 'line', 'area', 'stack', 'groupbar'].includes(k) ? (y ? { x, y } : { x }) : null;
    if (!p) return ''; let note = '';
    if (s) {
      if (k === 'line' || k === 'area') p.ys = S.pYs || [];
      const ci = s.indexOf(','), o = ci >= 0 ? this.cxOpts(s.slice(ci + 1)) : {};
      // build .133: a histogram's height follows its option; density is Stata's default
      if (k === 'hist') { const bn = o.bin || o.bins, has = (...a) => Object.keys(o).some(q => a.some(([full, min]) => full.startsWith(q) && q.length >= min)), key = (full, min) => Object.keys(o).find(q => full.startsWith(q) && q.length >= min); p.bins = bn && bn !== true ? String(bn) : ''; p.stat = has(['percent', 4]) ? 'percent' : has(['frequency', 4]) ? 'count' : has(['fraction', 4]) ? 'fraction' : 'density'; if (o.by) note = 'note: by() is not drawn as separate panels here — the histogram uses every row; for groups use  graph box ' + x + ', over(' + String(o.by).trim() + ')';
        // build .146: Stata's bars: continuous unless discrete (its default number of bars, or bin() / width() from start()),
        // and the normal and kernel density curves over them (normal, kdensity)
        const wk = key('width', 1), sk = key('start', 2); p.width = wk && o[wk] !== true ? String(o[wk]).trim() : ''; p.start = sk && o[sk] !== true ? String(o[sk]).trim() : ''; p.discrete = has(['discrete', 4]) ? 'yes' : 'no';
        if (this._cdHNote) { note = this._cdHNote + (note ? '\n' + note : ''); this._cdHNote = ''; }   // build .154: Stata's line under histogram, (bin=8, start=12, width=3.625)
        const nrm = has(['normal', 4]), kd = has(['kdensity', 5]); p.curve = nrm && kd ? 'both' : nrm ? 'normal' : kd ? 'kdensity' : ''; }
      if (k === 'bar') { p.horizontal = /^gr(?:aph)?\s+hbar\b/i.test(s) ? 'yes' : 'no'; p.barSort = /\bsort\s*\(/i.test(s) ? (/\bdesc/i.test(s) ? 'desc' : 'asc') : 'none';   // build .133: graph bar is vertical, in code order, as typed
        const m = s.match(/^gr(?:aph)?\s+h?bar\s+(?:\(\s*(\w+)\s*\)\s*)?([A-Za-z_]\w*)?/i), yv = m && m[2] ? (this.cxVarlist(m[2]).vars[0] || null) : null;
        if (yv) { const st = (m[1] || 'mean').toLowerCase(); p.y = yv; p.stat = st === 'sum' ? 'sum' : st === 'count' ? 'count' : st === 'percent' ? 'percent' : 'mean'; if (!['mean', 'sum', 'count', 'percent'].includes(st)) note = 'note: (' + st + ') is drawn as the mean here'; } else p.stat = m && m[1] && m[1].toLowerCase() === 'count' ? 'count' : 'percent';   // build .142: (count) with no variable drew percentages
        { const mv = s.match(/^gr(?:aph)?\s+h?bar\s+(?:\(\s*\w+\s*\)\s*)?([^,]*)/i), vl = mv ? mv[1].replace(/\s+(if|in)\s.*$/i, '').replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(Boolean) : [];
          const stk = s.includes(',') && /\bstack\b/i.test(s.slice(s.indexOf(',') + 1));
          if (vl.length > 1) note = (note ? note + '\n' : '') + 'note: one variable is drawn here (' + vl[0] + '); ' + vl.slice(1).join(' ') + (stk ? ' and stack' : '') + (vl.length > 2 || stk ? ' are' : ' is') + ' left out'; } }
      // build .142: options these charts cannot draw say so (they were accepted without a word)
      { const hasO = (full, min) => Object.keys(o).some(q => full.startsWith(q) && q.length >= min), add = t => { note = note ? note + '\n' + t : t; };
        if ((k === 'scatter' || k === 'scatterplain') && o.by) add('note: by() is not drawn as separate panels here — the scatter uses every row');
        if (['bar', 'box', 'gbox', 'pie', 'density'].includes(k) && o.by) add('note: by() is not drawn as separate panels here — the graph uses every row');
        // what a twoway, scatter or line command asks for and the chart does not show is named
        if (['line', 'area', 'scatter', 'scatterplain'].includes(k) && this.cdTwPlots && /^(tw|two|twow|twowa|twoway|scatter|line)\b/i.test(s)) { const T = this.cdTwPlots(/^t/i.test(s) ? s : 'twoway ' + s), YS = [y, ...(k === 'line' ? S.pYs || [] : [])], out = []; let main = 0, fit = 0;
          if (T) for (const p of T.plots) { const w = p.P.body.trim().split(/\s+/), V = this.cxVarlist(w.slice(1).join(' ')).vars, xv = V[V.length - 1], ys = V.slice(0, -1), ln = /^(line|connected|area)$/.test(p.type), sc = /^(scatter|sc)$/.test(p.type); if (!ys.length) continue;
            const isM = v => xv === x && YS.includes(v) && (k === 'line' || k === 'area' ? ln : sc), f1 = p.type === 'lfit' && k === 'scatter' && xv === x && ys[0] === y && !fit++; if (f1) continue; const lost = ys.filter(v => !isM(v)); if (ys.some(isM)) main++; if (lost.length) out.push(p.type + ' ' + lost.join(' ') + ' ' + xv); }
          if (out.length && main) add('note: the chart here shows ' + YS.join(', ') + ' against ' + x + '; left out: ' + out.join(', ')); }
        if (k === 'box' || k === 'gbox') { const vl = (s.match(/^gr\w*\s+h?box\s+([^,]*)/i) || ['', ''])[1].replace(/\s+(if|in)\s.*$/i, '').replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(Boolean); if (vl.length > 1) add('note: one variable is drawn here (' + vl[0] + '); ' + vl.slice(1).join(' ') + (vl.length > 2 ? ' are' : ' is') + ' left out'); }
        if (['bar', 'box', 'gbox', 'pie'].includes(k) && ci >= 0) { const ov = [...s.slice(ci).matchAll(/\bover\s*\(\s*([^\s,()]+)/gi)].map(q => q[1]); if (ov.length > 1) add('note: the graph is drawn over one variable here (' + ov[ov.length - 1] + '); over(' + ov.slice(0, -1).join('), over(') + ') is left out'); }
        if ((k === 'box' || k === 'gbox') && /^gr\w*\s+hbox\b/i.test(s)) add('note: the boxes are drawn upright here, as graph box draws them'); }
    }
    const cur = (S.csPages || {})[k] || {}; if (Object.keys(p).every(q => cur[q] === p[q])) return note;
    this.setState(st => ({ csPages: { ...(st.csPages || {}), [k]: { ...((st.csPages || {})[k] || {}), ...p } } }));
    return note;
  }
  // build .112: Stata's random-number functions for generate / replace (set seed makes them repeatable; Stata's own
  // generator differs, so the numbers are not Stata's, but their distribution is)
  cqUnif() { let s = this._cqRng; if (s == null) s = this._cqRng = (this._cqSeed != null ? this._cqSeed : Math.floor(Math.random() * 4294967296)) >>> 0;
    s = (s + 0x6D2B79F5) >>> 0; this._cqRng = s; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); const u = ((x ^ (x >>> 14)) >>> 0) / 4294967296; return u || 0.5 / 4294967296; }
  cqNorm() { const u = this.cqUnif(), v = this.cqUnif(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  cqRandom(f, a, n) {
    if (a.some(x => !Number.isFinite(x))) return null; const out = new Float64Array(n), U = () => this.cqUnif(), Z = () => this.cqNorm();
    const gen = { runiform: () => a.length >= 2 ? a[0] + (a[1] - a[0]) * U() : U(), rnormal: () => (a.length ? a[0] : 0) + (a.length > 1 ? a[1] : 1) * Z(), runiformint: () => Math.floor(a[0] + (a[1] - a[0] + 1) * U()),
      rbinomial: () => { let k = 0; for (let j = 0; j < a[0]; j++) if (U() < a[1]) k++; return k; }, rexponential: () => -(a.length ? a[0] : 1) * Math.log(U()),
      rpoisson: () => { const m = a[0]; if (m > 60) return Math.max(0, Math.round(m + Math.sqrt(m) * Z())); let k = 0, p = 1; const L = Math.exp(-m); do { k++; p *= U(); } while (p > L); return k - 1; },
      rchi2: () => { let s = 0; for (let j = 0; j < a[0]; j++) { const z = Z(); s += z * z; } return s; }, rt: () => { let s = 0; for (let j = 0; j < a[0]; j++) { const z = Z(); s += z * z; } return Z() / Math.sqrt(s / a[0]); } }[f];
    if (!gen || (f === 'runiformint' && a.length < 2) || (f === 'rbinomial' && a.length < 2) || ((f === 'rpoisson' || f === 'rchi2' || f === 'rt') && !a.length)) return null;
    for (let i = 0; i < n; i++) out[i] = gen(); return out;
  }
  // Stata's extended missing values: labels are stored under 2147483621 + k (.a = 2147483622 … .z); print them as .a … .z
  cqXName(k) { const n = Number(k); return n >= 2147483622 && n <= 2147483647 ? '.' + String.fromCharCode(96 + n - 2147483621) : this.cqNum(n); }
  // binomial tails; the two-sided p sums every outcome no more likely than the one observed (as Stata and R)
  // build .132: Stata 19's bitest / bitesti layout. The probability labels share one width (the longest label), as in Stata
  cqBiText(name, n, k, p0, r, detail) {
    const R = (x, w) => String(x).padStart(w), lab = [('Pr(k >= ' + k + ')'), ('Pr(k <= ' + k + ')'), r.label], ex = [];
    if (detail) { ex.push(['Pr(k == ' + k + ')', r.pm[k], '  (observed)']); if (r.other != null) { const nx = r.up ? r.other + 1 : r.other - 1; if (nx >= 0 && nx <= n && nx !== k) ex.push(['Pr(k == ' + nx + ')', r.pm[nx], '']); ex.push(['Pr(k == ' + r.other + ')', r.pm[r.other], '  (opposite extreme)']); } }
    const w = Math.max(...lab.map(t => t.length), ...ex.map(e => e[0].length)), ln = (t, v, tail) => '  ' + t.padEnd(w) + ' = ' + v.toFixed(6) + tail, pre = name == null ? '' : R(name, 12) + ' |';
    const L = ['', 'Binomial probability test', '', (name == null ? '' : '    Variable |') + '            N   Observed k   Expected k   Assumed p   Observed p', (name == null ? '' : '-------------+') + '-'.repeat(64),
      pre + R(this.fmtN(n), 13) + R(k, 13) + R(this.cqNum(+(n * p0).toFixed(2)), 13) + R(p0.toFixed(5), 12) + R((k / n).toFixed(5), 13), '',
      ln(lab[0], r.hi, '  (one-sided test)'), ln(lab[1], r.lo, '  (one-sided test)'), ln(lab[2], r.two, '  (two-sided test)')];
    if (ex.length) L.push('', ...ex.map(e => ln(e[0], e[1], e[2])));
    return L;
  }
  cqBitestI(body, x, O, fail) {
    const [n, k, p0] = x; if (!(Number.isInteger(n) && n >= 1)) return fail('#N must be a whole number of 1 or more'); if (!(Number.isInteger(k) && k >= 0 && k <= n)) return fail('#successes must be a whole number from 0 to ' + n); if (!(p0 > 0 && p0 < 1)) return fail('#p must be between 0 and 1');
    const r = this.cqBinom(n, k, p0); this._cpR = { N: n, k, p_l: r.lo, p_u: r.hi, p: r.two };
    this.pushLog({ t: 'stata', stata: body, r: 'binom.test(' + k + ', ' + n + ', p = ' + p0 + ')\n' + this.crBinom(k, n, p0, O.detail), tbl: this.cqBiText(null, n, k, p0, r, O.detail).join('\n'), res: '' }); this.setState({ mfCmdOk: '✓ bitesti' }); return true;
  }
  cqBinom(n, k, p) {
    const lf = new Float64Array(n + 1); for (let i = 2; i <= n; i++) lf[i] = lf[i - 1] + Math.log(i);
    const pm = new Float64Array(n + 1); for (let i = 0; i <= n; i++) pm[i] = Math.exp(lf[n] - lf[i] - lf[n - i] + i * Math.log(p) + (n - i) * Math.log(1 - p));
    let lo = 0, hi = 0; for (let i = 0; i <= n; i++) { if (i <= k) lo += pm[i]; if (i >= k) hi += pm[i]; }
    const d = pm[k] * (1 + 1e-7), m = n * p; let two = 0, other = null;
    for (let i = 0; i <= n; i++) if (pm[i] <= d) two += pm[i];
    if (k >= m) { for (let i = 0; i < m; i++) if (pm[i] <= d) other = i; } else { for (let i = n; i > m; i--) if (pm[i] <= d) other = i; }
    const label = other == null ? (k >= m ? 'Pr(k >= ' + k + ')' : 'Pr(k <= ' + k + ')') : k >= m ? 'Pr(k <= ' + other + ' or k >= ' + k + ')' : 'Pr(k <= ' + k + ' or k >= ' + other + ')';
    return { lo: Math.min(1, lo), hi: Math.min(1, hi), two: Math.min(1, two), label, pm, other, up: k >= m };
  }
  // GM26 console more end
