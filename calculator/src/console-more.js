  // GM26 console more begin
  // Build .106: more of everyday Stata in the console. Macros (local, global, scalar) and display with text and
  // formats; loops (foreach, forvalues) typed line by line or in the do-file box; the prefixes quietly, capture,
  // noisily and by / bysort; housekeeping commands that change nothing here (set more off, log using …); and
  // inspection and statistics commands printed as Stata prints them: lookfor, ds, levelsof, isid, label list,
  // table, proportion, ci, spearman, sdtest, swilk, egen, encode, decode, xtile, return list, preserve / restore,
  // kdensity and graph pie. Statistics follow Stata's definitions (checked against R in tests/console-more.test.mjs).
  cqStore(k) { const key = '_cq' + k; if (!this[key]) this[key] = {}; return this[key]; }
  cqBraces(s) { let d = 0, q = false; for (const ch of String(s)) { if (ch === '"') q = !q; else if (!q && ch === '{') d++; else if (!q && ch === '}') d--; } return d; }
  // `name' (local), $name and ${name} (global; only names that are defined, so R's df$x is left alone)
  cqExpand(s) {
    const L = this.cqStore('L'), G = this.cqStore('G'); let out = String(s), k = 0;
    while (/`(\w+)'/.test(out) && k++ < 20) out = out.replace(/`(\w+)'/g, (m, n) => L[n] != null ? String(L[n]) : '');
    return out.replace(/\$\{(\w+)\}|\$([A-Za-z_]\w*)/g, (m, a, b) => { const n = a || b; return G[n] != null ? String(G[n]) : m; });
  }
  // numbers as Stata's display shows them (8 significant digits, no leading zero)
  cqNum(v) {
    if (typeof v !== 'number') return String(v); if (!Number.isFinite(v)) return '.';
    if (Number.isInteger(v) && Math.abs(v) < 1e15) return String(v);
    let t = Math.abs(v) >= 1e15 || (Math.abs(v) < 1e-5 && v !== 0) ? v.toExponential(7).replace(/\.?0+e/, 'e').replace(/e([+-])(\d)$/, 'e$10$2') : String(+v.toPrecision(8));
    return t.replace(/^(-?)0\./, '$1.');
  }
  // build .152: %w.0g shows as many digits as the width holds: w - 2 significant ones, at most 16 (%9.0g: .6666667,
  // %21.0g: 3333333333.333333), and an exponent when the number is too large or too small for that
  cqG0(v, w) {
    if (v === 0) return '0'; const a = Math.abs(v), cap = Math.max(1, w - 2), p = Math.min(16, cap), ex = () => v.toExponential(Math.max(0, Math.min(15, w - 7))).replace(/e([+-])(\d)$/, 'e$10$2');
    if (Number(a.toPrecision(p)) >= Math.pow(10, cap)) return ex(); let t;
    if (a >= 1) t = String(Number(v.toPrecision(p))); else { const lead = -Math.floor(Math.log10(a)) - 1, dec = Math.min(cap, lead + p); if (cap - lead < Math.max(1, w - 6)) return ex(); t = v.toFixed(Math.min(100, dec)).replace(/\.?0+$/, ''); }
    return t.replace(/^(-?)0\./, '$1.');
  }
  cqFmt(v, f) {
    const m = String(f || '').match(/^%(-)?(\d+)\.(\d+)([fgec])(c)?$/); if (!m || typeof v !== 'number') return this.cqNum(v);
    if (!Number.isFinite(v)) return '.'.padStart(+m[2]);
    const d = +m[3]; let t = m[4] === 'f' ? v.toFixed(d) : m[4] === 'e' ? v.toExponential(d) : d ? this.cqNum(+v.toPrecision(d)) : this.cqG0(v, +m[2]);
    if (m[5]) t = t.replace(/^(-?\d+)/, x => Number(x).toLocaleString('en-US'));
    return m[1] ? t.padEnd(+m[2]) : t.padStart(+m[2]);
  }
  // normal, t, chi2 and F tails and their inverses (Stata's names), from the engine's distribution functions
  cqPhi(z) { const p = this._E.pZ(z) / 2; return z < 0 ? p : 1 - p; }
  cqInv(f, p, lo, hi, inc) { let a = lo, b = hi; for (let i = 0; i < 200; i++) { const m = (a + b) / 2; if ((f(m) < p) === inc) a = m; else b = m; } return (a + b) / 2; }
  cqFn(name, x) {
    const E = this._E, n = name.toLowerCase(), A = x.length;
    const tt = (df, t) => { const p = E.pT(t, df) / 2; return t > 0 ? p : 1 - p; };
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
      missing: () => Number.isFinite(x[0]) ? 0 : 1, lnfactorial: () => { let s = 0; for (let i = 2; i <= x[0]; i++) s += Math.log(i); return s; },
    };
    return F[n] ? F[n]() : undefined;
  }
  // an expression: r(), e(), _b[], scalars and macros first, then Stata's functions, then arithmetic
  cqEval(ex) {
    let s = String(ex || '').trim(); if (!s) return { err: 'nothing to evaluate' };
    if (/^"[^"]*"$/.test(s)) return { str: s.slice(1, -1) };
    const R = this._cpR || {}, Sc = this.cqStore('S'), raw = this._raw;
    const num = v => '(' + (Number.isFinite(v) ? String(v) : 'NaN') + ')';
    // build .151: e(), _b[], _se[] and scalar() as well
    { let bad = ''; s = s.replace(/\b(_b|_se)\[([^\]]*)\]/g, (m, k, t) => { const v = this.cqCoef(t, k === '_se'); if (v === undefined) { bad = bad || (this.ceE && this.ceE() ? '[' + t.trim() + '] not found' : 'last estimates not found'); return m; } return num(v); }); if (bad) return { err: bad }; }
    s = s.replace(/\be\((\w+)\)/g, (m, k) => { const v = this.cqEres()[k]; return num(typeof v === 'number' ? v : NaN); }).replace(/\bscalar\(\s*([A-Za-z_]\w*)\s*\)/g, '$1');
    s = s.replace(/\br\((\w+)\)/g, (m, k) => R[k] !== undefined ? num(R[k]) : num(NaN));
    if (raw && /\w\[\s*(\d+|_N)\s*\]/.test(s)) { s = this.cqSubscript(s); if (/^\s*"[^"]*"\s*$/.test(s)) return { str: s.trim().slice(1, -1) }; s = s.replace(/(^|[^\w.])\.(?![\d])/g, '$1NaN'); }
    s = s.replace(/\b_N\b/g, raw ? String(this.obsN()) : 'NaN').replace(/\b_rc\b/g, String(this._cqRc || 0)).replace(/\b_pi\b|\bc\(pi\)/g, String(Math.PI));
    s = s.replace(/\bc\(level\)/g, String(+(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2)));
    for (const k of Object.keys(Sc)) if (typeof Sc[k] === 'number') s = s.replace(new RegExp('(^|[^\\w.])' + k + '(?![\\w(])', 'g'), (m, a) => a + num(Sc[k]));
    // innermost functions with numeric arguments, until none are left
    for (let k = 0; k < 40; k++) {
      // build .150: a number argument is bare or in balanced parentheses (ceil((384.1)/1) was read as ceil((384.1) …)
      const m = s.match(/\b([A-Za-z]\w*)\(\s*((?:\(\s*-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?\s*\)|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?|NaN|\(NaN\))(?:\s*,\s*(?:\(\s*-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?\s*\)|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?|NaN|\(NaN\)))*)\s*\)/i);
      if (m) {
        const args = m[2].split(',').map(a => Number(a.replace(/[()\s]/g, ''))), v = this.cqFn(m[1], args);
        if (v === undefined) return { err: 'unknown function ' + m[1] + '()' };
        s = s.slice(0, m.index) + num(v) + s.slice(m.index + m[0].length); continue;
      }
      // build .150: then the innermost call of a function this list knows whose arguments are arithmetic, such as
      // atanh(sqrt(2^2/(2^2+48))) (the formula parser has no asin, atanh or invttail): each argument is worked out first
      const E0 = this._E, m2 = [...s.matchAll(/\b([A-Za-z]\w*)\(((?:[^()A-Za-z_]|\((?:[^()A-Za-z_]|\((?:[^()A-Za-z_]|\([^()A-Za-z_]*\))*\))*\))*)\)/g)].find(x => this.cqFn(x[1], [NaN, NaN, NaN]) !== undefined);
      if (!m2) break;
      const vals = m2[2].split(',').map(a => { const p = E0.parseFormula(a.trim(), []); return p.error || !a.trim() ? NaN : E0.evalRPN(p.rpn, () => NaN); });
      s = s.slice(0, m2.index) + num(this.cqFn(m2[1], vals)) + s.slice(m2.index + m2[0].length);
    }
    if (/NaN/.test(s)) return { v: NaN };
    const E = this._E, p = E.parseFormula(s.replace(/\(\s*(-?[\d.]+(?:e[-+]?\d+)?)\s*\)/gi, '($1)'), []);
    if (p.error) return { err: p.error.replace(/unknown variable/, 'not found:') };
    return { v: E.evalRPN(p.rpn, () => NaN) };
  }
  // build .151: the numbers of the last model as e(): Stata's names; {} when no model is in memory
  cqEres() {
    let e = null; try { e = this.ceE ? this.ceE() : null; } catch (x) {} if (!e) return {};
    const o = { N: e.N }, cons = (e.cols || []).some(c => c.parts && !c.parts.length && !c.omit), put = (k, v) => { if (typeof v === 'number' && Number.isFinite(v)) o[k] = v; };
    if (e.minimal) { put('ll', e.ll); put('ll_0', e.ll0); put('rank', e.rank); return o; }
    const cuts = (e.cols || []).filter(c => !c.parts).length, dfm = e.rank - cuts - (cons ? 1 : 0); put('df_m', dfm); if (e.df_r > 0) put('df_r', e.df_r);
    if (e.family === 'gaussian' && e.link === 'identity' && e.rss !== undefined) {
      put('mss', e.mss); put('rss', e.rss); put('r2', e.mss / (e.mss + e.rss)); put('rmse', e.rmse);
      if (e.vce === 'ols') { put('F', (e.mss / dfm) / (e.rss / e.df_r)); } if (e.df_r > 0) put('r2_a', 1 - (e.rss / (e.N - dfm - 1)) / ((e.mss + e.rss) / (e.N - 1)));
    } else if (Number.isFinite(e.ll0)) { put('r2_p', 1 - e.ll / e.ll0); if (e.vce === 'oim') put('chi2', 2 * (e.ll - e.ll0)); }
    put('ll', e.ll); put('ll_0', e.ll0); put('rank', e.rank); if (e.G && Number.isFinite(e.G[0])) put('N_clust', e.G[0]);
    return o;
  }
  cqCoef(ref, se) { let e = null; try { e = this.ceE ? this.ceE() : null; } catch (x) {} if (!e || !e.b || !e.cols) return undefined; const j = this.ceCoefIdx(e, String(ref).trim()); return j < 0 ? undefined : se ? Math.sqrt(e.V[j][j]) : e.b[j]; }
  // build .151: r(), e(), _b[], _se[] and scalars in the expression of generate, replace and egen and in any if, as Stata
  // reads them (generate z = (x - r(mean))/r(sd); keep if n == r(max); generate w = y*scalar(a)). A variable wins over a
  // scalar of the same name, as in Stata. The log keeps the command as it was typed (_cqShown, read by pushLog).
  cqInline(s) {
    const raw = this._raw; if (!raw) return s;
    const Sc = this.cqStore('S'), names = Object.keys(Sc).filter(k => typeof Sc[k] === 'number' && !raw.names.includes(k)), R = this._cpR || {};
    if (!/\b(r|e|scalar)\(\s*\w+\s*\)|\b_(b|se)\[|\w\[\s*(\d+|_N)\s*\]/.test(s) && !names.length) return s;
    const w0 = (s.match(/^[a-z]+/i) || [''])[0].toLowerCase(), gen = /^(g|ge|gen|gene|gener|genera|generat|generate|replace|egen)$/.test(w0);
    if (/^(di|dis|disp|displ|displa|display|sca|scal|scala|scalar|loc|loca|local|gl|glo|glob|globa|global)$/.test(w0)) return s;
    // where the expressions are: after generate's =, or after if, up to the options
    let i = 0, d = 0, q = false, from = -1, to = s.length;
    for (; i < s.length; i++) { const ch = s[i]; if (ch === '"') { q = !q; continue; } if (q) continue; if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; else if (d === 0 && ch === ',') { to = i; break; }
      if (from < 0 && d === 0 && ((gen && ch === '=') || (/\s/.test(ch) && /^\s+if[\s(]/i.test(s.slice(i))))) from = ch === '=' ? i + 1 : i + s.slice(i).match(/^\s+if/i)[0].length; }
    if (from < 0) return s;
    const lit = v => typeof v === 'number' && Number.isFinite(v) ? (v < 0 ? '(' + v + ')' : String(v)) : '.';
    const body = s.slice(from, to).split(/("[^"]*")/).map((t, k) => {
      if (k % 2) return t;
      t = t.replace(/\b(_b|_se)\[([^\]]*)\]/g, (m, kd, x) => { const v = this.cqCoef(x, kd === '_se'); if (v === undefined) throw new Error(this.ceE && this.ceE() ? '[' + x.trim() + '] not found' : 'last estimates not found'); return lit(v); })
        .replace(/\bscalar\(\s*([A-Za-z_]\w*)\s*\)/g, (m, k2) => typeof Sc[k2] === 'number' ? lit(Sc[k2]) : m).replace(/\be\(\s*(\w+)\s*\)/g, (m, k2) => lit(this.cqEres()[k2])).replace(/\br\(\s*(\w+)\s*\)/g, (m, k2) => typeof R[k2] === 'string' ? m : lit(R[k2]));
      t = this.cqSubscript(t);
      for (const nm of names) t = t.replace(new RegExp('(^|[^\\w.])' + nm + '(?![\\w(\\[])', 'g'), (m, a) => a + lit(Sc[nm]));
      return t;
    }).join('');
    return s.slice(0, from) + body + s.slice(to);
  }
  // x[3] and x[_N]: the value of x in one observation (a row number, not _n)
  cqSubscript(t) {
    const raw = this._raw, P = raw ? this.obsPos() : null; if (!raw) return t;
    return t.replace(/\b([A-Za-z_]\w*)\[\s*(\d+|_N)\s*\]/g, (m, v, k) => { const j = raw.names.indexOf(v); if (j < 0) return m; const h = (k === '_N' ? (P ? P.N : raw.n) : +k) - 1, x = raw.cols[j].a[P ? P.idx[h] : h]; return typeof x === 'number' && Number.isFinite(x) ? (x < 0 ? '(' + x + ')' : String(x)) : raw.cols[j].k === 'n' ? '.' : '"' + (x == null ? '' : String(x).replace(/"/g, '')) + '"'; });
  }
  // build .151: r() after ttest, with Stata's names (the t-test page prints the test). Under quietly nothing is printed, so
  // the numbers are worked out here and the page stays where it is.
  cqTtest(s) {
    const c = this.cxTopComma ? this.cxTopComma(s) : s.indexOf(','), O = this.cxOpts(c >= 0 ? s.slice(c + 1) : ''), head = (c >= 0 ? s.slice(0, c) : s).replace(/^\w+\s+/, ''), im = head.match(/^([\s\S]*?)(?:\s+if\s+([\s\S]+))?$/i), raw = this._raw;
    let conds = []; if (im[2]) { const r = this.stataConds(im[2]); if (r.err) throw new Error(r.err); conds = r.conds; } const mk = this.cxMaskFor(conds);
    const num = v => { const x = this.cxVarFind(v); if (!x) throw new Error('variable ' + v + ' not found'); const a = this.cxNum(x, mk); if (!a) throw new Error(x + ' is not numeric'); return a; };
    const st = a => { const n = a.length, m = a.reduce((u, v) => u + v, 0) / n; return { n, m, v: n > 1 ? a.reduce((u, v) => u + (v - m) * (v - m), 0) / (n - 1) : NaN }; }, lvl = O.level !== undefined ? Number(O.level) : +(100 * (1 - this.alpha())).toFixed(2);
    const fin = (t, df, o) => { const p = this._E.pT(t, df); return Object.assign({ level: lvl, t, df_t: df, p, p_u: t > 0 ? p / 2 : 1 - p / 2, p_l: t > 0 ? 1 - p / 2 : p / 2 }, o); };
    const two = (A, B) => { const uneq = O.unequal || O.welch || O.une || O.uneq, sd = Math.sqrt(((A.n - 1) * A.v + (B.n - 1) * B.v) / (A.n + B.n - 2)), a = A.v / A.n, b = B.v / B.n, se = uneq ? Math.sqrt(a + b) : sd * Math.sqrt(1 / A.n + 1 / B.n);
      const df = O.welch ? -2 + (a + b) ** 2 / (a * a / (A.n + 1) + b * b / (B.n + 1)) : uneq ? (a + b) ** 2 / (a * a / (A.n - 1) + b * b / (B.n - 1)) : A.n + B.n - 2;
      return fin((A.m - B.m) / se, df, { N_1: A.n, N_2: B.n, mu_1: A.m, mu_2: B.m, sd_1: Math.sqrt(A.v), sd_2: Math.sqrt(B.v), sd, se }); };
    const e2 = im[1].match(/^\s*([A-Za-z_]\w*)\s*==?\s*(\S+)\s*$/);
    if (e2 && Number.isFinite(Number(e2[2]))) { const A = st(Array.from(num(e2[1])).filter(Number.isFinite)); if (A.n < 2) throw new Error('insufficient observations'); const se = Math.sqrt(A.v / A.n); return fin((A.m - Number(e2[2])) / se, A.n - 1, { N_1: A.n, mu_1: A.m, sd_1: Math.sqrt(A.v), se }); }
    if (e2) { const x = num(e2[1]), y = num(e2[2]); if (O.unpaired || O.unp) return two(st(Array.from(x).filter(Number.isFinite)), st(Array.from(y).filter(Number.isFinite)));
      const d = []; const a = [], b = []; for (let i = 0; i < raw.n; i++) if (Number.isFinite(x[i]) && Number.isFinite(y[i])) { d.push(x[i] - y[i]); a.push(x[i]); b.push(y[i]); } if (d.length < 2) throw new Error('insufficient observations');
      const D = st(d), A = st(a), B = st(b), se = Math.sqrt(D.v / D.n); return fin(D.m / se, D.n - 1, { N_1: D.n, N_2: D.n, mu_1: A.m, mu_2: B.m, sd_1: Math.sqrt(A.v), sd_2: Math.sqrt(B.v), se }); }
    if (!O.by) throw new Error('by() option required'); const y = num(im[1].trim()), g = this.cxVarFind(String(O.by).trim()); if (!g) throw new Error('variable ' + O.by + ' not found');
    const gc = raw.cols[raw.names.indexOf(g)].a, lv = this.cqGroups([g], Uint8Array.from(y, v => Number.isFinite(v) ? 1 : 0)).map(x => x[0]).filter(x => x != null);
    if (lv.length !== 2) throw new Error(lv.length > 2 ? 'more than 2 groups found, only 2 allowed' : '1 group found, 2 required');
    const part = v => { const out = []; for (let i = 0; i < raw.n; i++) if (gc[i] === v && Number.isFinite(y[i])) out.push(y[i]); return st(out); }; return two(part(lv[0]), part(lv[1]));
  }
  // display "text" exp %fmt exp _n _col(#)
  cqDisplay(rest) {
    let s = String(rest || ''), out = '', fmt = '', k = 0;
    while (s.trim() && k++ < 200) {
      s = s.replace(/^\s+/, ''); let m;
      if ((m = s.match(/^"([^"]*)"/)) || (m = s.match(/^`"(.*?)"'/))) { out += m[1]; s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^%-?\d+\.\d+[fgec]c?/))) { fmt = m[0]; s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^(_n|_newline)(?:\((\d+)\))?/))) { out += '\n'.repeat(m[2] ? +m[2] : 1); s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^(_col|_column)\((\d+)\)/))) { const line = out.split('\n').pop(); out += ' '.repeat(Math.max(0, +m[2] - 1 - line.length)); s = s.slice(m[0].length); continue; }
      if ((m = s.match(/^_skip\((\d+)\)/))) { out += ' '.repeat(+m[1]); s = s.slice(m[0].length); continue; }
      // an expression runs to the next quote at depth 0
      let i = 0, d = 0; for (; i < s.length; i++) { const ch = s[i]; if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; else if (ch === '"' && d === 0) break; else if (ch === '%' && d === 0 && /^%-?\d+\.\d+[fgec]/.test(s.slice(i))) break; }
      const ex = s.slice(0, i).trim(); s = s.slice(i); if (!ex) continue;
      const r = this.cqEval(ex); if (r.err) return { err: r.err };
      out += r.str !== undefined ? r.str : fmt ? this.cqFmt(r.v, fmt) : this.cqNum(r.v); fmt = '';
    }
    return { text: out };
  }
  cqPrint(s, text, r) { this.pushLog({ t: 'stata', stata: s, r: r || '# (no R code for this)', tbl: text || '', res: '' }); }
  cqErr(s, msg, then) { this.cpNote(s, msg, 'err'); this._cqRc = 198; if (then) then(); return true; }
  // add a condition to a command's if (before its weight and options)
  cqAddIf(cmd, cond) {
    let i = 0, d = 0, q = false; for (; i < cmd.length; i++) { const ch = cmd[i]; if (ch === '"') q = !q; else if (q) continue; else if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; else if (ch === ',' && d === 0) break; }
    let head = cmd.slice(0, i), tail = cmd.slice(i), w = ''; const wm = head.match(/\[[^\]]*\]/); if (wm) { w = ' ' + wm[0]; head = head.replace(wm[0], ' ').replace(/\s+$/, ''); }
    head = /\sif\s/.test(head) ? head.replace(/\s+$/, '') + ' & ' + cond : head.replace(/\s+$/, '') + ' if ' + cond;
    return head + w + (tail ? tail : '');
  }
  cqValText(v, x) { if (x == null) return '.'; if (typeof x === 'number') { const l = this.vlabel(v, x); return l === String(x) ? this.cqNum(x) : l; } return String(x); }
  cqCondFor(v, x) { return x == null ? 'missing(' + v + ')' : typeof x === 'number' ? v + ' == ' + x : v + ' == "' + String(x).replace(/"/g, '') + '"'; }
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
      const L = this._cqLoop; L.lines.push(s); L.depth += this.cqBraces(s);
      if (L.depth <= 0) { this._cqLoop = null; this.setState({ cpLoopN: 0 }); this.cqLoopRun(L.lines, then); }
      else { this.setState({ cpLoopN: L.lines.length }); fin(); }
      return true;
    }
    if (/^(foreach|forvalues|forvalue|forvalu|forval|forva|forv|while)\b/i.test(s)) {
      if (!/\{\s*$/.test(s)) return this.cqErr(s, 'program error: open brace required — the loop body goes on the next lines, closed by } on a line of its own', then);
      this._cqLoop = { lines: [s], depth: this.cqBraces(s) }; this.setState({ cpLoopN: 1 }); fin(); return true;
    }
    if (/^\}\s*$/.test(s)) return this.cqErr(s, 'unexpected } — no loop is open', then);
    s = this.cqExpand(s); let m;
    if ((m = s.match(/^(local|loca|loc|global|globa|glob|glo|gl)\s+([A-Za-z_]\w*)\s*(=|:)?\s*([\s\S]*)$/i))) {
      const st = /^g/i.test(m[1]) ? this.cqStore('G') : this.cqStore('L'); let v = m[4];
      if (m[3] === '=') { const r = this.cqEval(v); if (r.err) return this.cqErr(s, r.err, then); v = r.str !== undefined ? r.str : this.cqNum(r.v); }
      else if (m[3] === ':') return this.cqErr(s, 'extended macro functions (local x : …) are not available here', then);
      else { const q = v.match(/^`?"([\s\S]*)"'?$/); if (q) v = q[1]; }
      st[m[2]] = v; this.cpNote(s, '', 'note'); fin(); return true;
    }
    if ((m = s.match(/^sca(?:l|la|lar)?\s+(?:def(?:i|in|ine)?\s+)?([A-Za-z_]\w*)\s*=\s*(.+)$/i))) {
      const r = this.cqEval(m[2]); if (r.err) return this.cqErr(s, r.err, then);
      this.cqStore('S')[m[1]] = r.str !== undefined ? r.str : r.v; this.cpNote(s, '', 'note'); fin(); return true;
    }
    if ((m = s.match(/^(sca(?:l|la|lar)?|ma(?:c|cr|cro)?)\s+(list|li|dir|drop)\b\s*(.*)$/i))) {
      const sc = /^s/i.test(m[1]), st = sc ? this.cqStore('S') : null, G = this.cqStore('G'), L = this.cqStore('L'), names = m[3].trim().split(/\s+/).filter(Boolean);
      if (/^drop$/i.test(m[2])) { const all = !names.length || names.includes('_all'); for (const o of sc ? [st] : [G, L]) for (const k of Object.keys(o)) if (all || names.includes(k) || names.includes('_' + k)) delete o[k]; this.cpNote(s, '', 'note'); fin(); return true; }
      const text = sc ? Object.keys(st).filter(k => !names.length || names.includes(k)).map(k => k.padStart(13) + ' = ' + (typeof st[k] === 'number' ? this.cqNum(st[k]).padStart(10) : st[k])).join('\n')
        : [...Object.keys(G).map(k => (k + ':').padEnd(16) + G[k]), ...Object.keys(L).map(k => ('_' + k + ':').padEnd(16) + L[k])].join('\n');
      this.cqPrint(s, text); fin(); return true;
    }
    if ((m = s.match(/^(di|dis|disp|displ|displa|display)(?:\s+([\s\S]*))?$/i))) {
      if (!m[2]) { this.cqPrint(s, ''); fin(); return true; }
      const r = this.cqDisplay(m[2]); if (r.err) return this.cqErr(s, r.err, then); this.cqPrint(s, r.text, 'cat(' + JSON.stringify(r.text) + ')'); fin(); return true;
    }
    // build .150: power and ciwidth need no data (src/console-power.js)
    if (this.cwRun && /^(power|ciwidth)(\s|,|$)/i.test(s)) return this.cwRun(s, then);
    if ((m = s.match(/^(quietly|quietl|quiet|quie|qui|capture|captur|captu|capt|cap|noisily|noisil|noisi|nois|noi)\s*:?\s+([\s\S]+)$/i))) {
      const kind = /^q/i.test(m[1]) ? 'q' : /^c/i.test(m[1]) ? 'c' : 'n'; let inner = m[2], noisy = false, mm;
      if (kind === 'n') return inner;
      if (kind === 'c' && (mm = inner.match(/^(noisily|noisil|noisi|nois|noi)\s*:?\s+([\s\S]+)$/i))) { noisy = true; inner = mm[2]; }
      const n0 = this.state.conLog.length, e0 = (this.state.cpErrs || []).length; if (kind === 'q') this._cqQuiet = (this._cqQuiet || 0) + 1;
      this.cpRun(inner, () => {
        if (kind === 'q') this._cqQuiet--;
        const S = this.state, base = (S.cpErrs || []).slice(0, e0), added = (S.cpErrs || []).slice(e0), errs = added.filter(e => e.kind === 'err');
        this._cqRc = errs.length ? 198 : 0;
        const echo = { at: n0, cmd: s, msg: '', kind: 'note', run: this._cpRunId, typed: this._cpRunText }, patch = {};
        if (kind === 'q') { patch.conLog = S.conLog.slice(0, n0); patch.cpErrs = [...base, echo, ...errs.map(e => Object.assign({}, e, { at: n0 }))]; }
        else if (!noisy) { patch.conLog = S.conLog.slice(0, n0); patch.cpErrs = [...base, echo]; }
        else patch.cpErrs = [...base, echo, ...added.filter(e => e.kind === 'err' || e.cmd === '')];
        this.setState(patch, fin);
      }, true);
      return true;
    }
    if ((m = s.match(/^(by|bys|byso|bysor|bysort)\s+([^:]+?)\s*:\s*([\s\S]+)$/i))) {
      const vs = m[2].replace(/\([^)]*\)/g, ' ').replace(/,\s*(sort|stable|rc0)\s*$/i, '').trim(), inner = m[3].trim();
      const L = this.cxVarlist(vs); if (L.bad.length) return this.cqErr(s, 'variable ' + L.bad[0] + ' not found', then); if (!L.vars.length) return this.cqErr(s, 'varlist required', then);
      if (/^egen\s/i.test(inner)) { try { return this.cqInline(inner) + (/,/.test(inner) ? ' by(' + L.vars.join(' ') + ')' : ', by(' + L.vars.join(' ') + ')'); } catch (e) { return this.cqErr(s, String(e && e.message || e), then); } }
      // build .148: by …: assert without _n, _N or subscripts checks every row the same way, groups or not, silently
      if (/^assert\s/i.test(inner)) return /\b_[nN]\b|[\w)\]]\s*\[/.test(inner) ? this.cqErr(s, 'by …: assert with _n, _N or subscripts is not available here yet (Stata evaluates them within each group)', then) : inner;
      if (/^(g|ge|gen|gene|gener|genera|generat|generate|replace)\s/i.test(inner)) return this.cqErr(s, 'by …: generate is not available here (it needs _n / _N within groups) — for group statistics use  egen newvar = mean(x), by(' + L.vars.join(' ') + ')', then);
      if (/^(by|bys|bysort|quietly|qui|capture|cap)\b/i.test(inner)) return this.cqErr(s, 'by … : ' + inner.split(/\s/)[0] + ' cannot be nested here', then);
      const groups = this.cqGroups(L.vars, this.mask()); if (groups.length > 60) return this.cqErr(s, 'by … : ' + groups.length + ' groups — too many to print one by one here (60 at most); use tabstat …, by() or table', then);
      // build .132: ci's total option (by only) adds the combined sample after the groups, as Stata ("-> Total"); the group
      // rule spans the 80-column line as Stata's {hline} in a log, the Total one 79 dashes as Stata prints it
      let body = inner, total = false; { const tm = inner.match(/^(ci|cii)\b([^,]*),(.*)$/i); if (tm && /(^|\s)total(\s|$)/i.test(tm[3])) { total = true; const rest = tm[3].replace(/(^|\s)total(?=\s|$)/i, ' ').trim(); body = tm[1] + tm[2] + (rest ? ', ' + rest : ''); } }
      this.cpNote(s, '', 'note'); let i = 0;
      const next = () => { if (i >= groups.length) { if (!total) return fin(); total = false; this.cpNote('', '-'.repeat(79) + '\n-> Total', 'note'); return this.cpRun(body, () => setTimeout(fin, 40), true); } const g = groups[i++];
        this.cpNote('', '-'.repeat(80) + '\n-> ' + L.vars.map((v, j) => v + ' = ' + this.cqValText(v, g[j])).join(', '), 'note');
        this.cpRun(this.cqAddIf(body, L.vars.map((v, j) => this.cqCondFor(v, g[j])).join(' & ')), () => setTimeout(next, 40), true); };
      next(); return true;
    }
    // housekeeping that changes nothing here
    if (/^set\s+(more|linesize|varabbrev|type|rmsg|trace|tracedepth|matsize|maxvar|scheme|graphics|output|showbaselevels|showemptycells|cformat|pformat|sformat|emptycells|fvlabel|dp|autotabgraphs|niceness|max_memory|segmentsize|charset|locale_ui)\b/i.test(s) || /^(version|vers)\s+[\d.]+\s*$/i.test(s) || /^(pause|discard|exit|timer\s+(clear|on|off)\b.*|program\s+drop\b.*|macro\s+shift|creturn\s+list|query\b.*)\s*$/i.test(s)) { this.cpNote(s, '', 'note'); fin(); return true; }
    if ((m = s.match(/^set\s+seed\s+(\d+)\s*$/i))) { this._cqSeed = +m[1]; this._cqRng = +m[1] >>> 0; this._ckR = null; this.cpNote(s, '', 'note'); fin(); return true; }
    if (/^(log|cmdlog)\s+(using|close|off|on|query)\b/i.test(s)) { this.cpNote(s, /close|off|query/i.test(s) ? '' : 'note: the console keeps the whole session — Save log (.log) and Save do-file (.do) above save it', 'note'); fin(); return true; }
    if (/^clear(\s+all)?\s*$/i.test(s)) return this.cqErr(s, 'clear would remove the data from the calculator — open another file with File ▸ Open, or use Clear above to clear the console', then);
    const typed = s; try { s = this.cqInline(this.cqInRange(s)); } catch (e) { return this.cqErr(typed, String(e && e.message || e), then); } this._cqShown = s === typed ? null : [s, typed]; return s;
  }
  // build .151: in 1/20, in f/10, in -5/l after a command that reads if: the range becomes a condition on _n (generate,
  // replace, list and the commands after a model read in themselves)
  cqInRange(s) {
    const raw = this._raw; if (!raw || !/\sin\s/i.test(s)) return s;
    if (!/^(su|sum|summ|summa|summar|summari|summariz|summarize|mean|ta|tab|tabu|tabul|tabula|tabulat|tabulate|tab1|tab2|tabstat|table|count|keep|drop|pwcorr|cor|corr|correlate|spearman|ttest|oneway|anova|ranksum|signrank|kwallis|regress|reg|logit|logistic|probit|ologit|oprobit|poisson|nbreg|mlogit|qreg|xtreg|glm|egen|histogram|hist|scatter|kdensity|codebook|ci|proportion|swilk|sdtest)\b/i.test(s)) return s;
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
      if ((m = head.match(/^foreach\s+([A-Za-z_]\w*)\s+(in|of\s+(varlist|varl|newlist|newl|numlist|numl|local|loc|global|glo))\s+([\s\S]*?)\s*\{\s*$/i))) {
        name = m[1]; const how = (m[3] || 'in').toLowerCase(), list = this.cqExpand(m[4]).trim();
        if (how === 'in' || /^newl/.test(how)) vals = (list.match(/"[^"]*"|\S+/g) || []).map(x => x.replace(/^"|"$/g, ''));
        else if (/^varl/.test(how)) { const L = this.cxVarlist(list); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); vals = L.vars; }
        else if (/^numl/.test(how)) vals = this.cqNumlist(list);
        else { const st = /^loc/.test(how) ? this.cqStore('L') : this.cqStore('G'); vals = String(st[list] || '').match(/"[^"]*"|\S+/g) || []; vals = vals.map(x => x.replace(/^"|"$/g, '')); }
      } else if ((m = head.match(/^forv(?:a|al|alu|alue|alues)?\s+([A-Za-z_]\w*)\s*=\s*([\s\S]*?)\s*\{\s*$/i))) { name = m[1]; vals = this.cqNumlist(this.cqExpand(m[2]), true); }
      else if (/^while\b/i.test(head)) throw new Error('while loops are not available here — use foreach or forvalues');
      else throw new Error('could not read the loop: use  foreach v of varlist a b c {   or   forvalues i = 1/5 {');
    } catch (e) { this.cpNote(echo, e.message, 'err'); return fin(); }
    if (vals.length * Math.max(1, body.length) > 600) { this.cpNote(echo, 'this loop would run ' + vals.length * body.length + ' commands — 600 at most here', 'err'); return fin(); }
    this.cpNote(echo, '', 'note', lines.join('\n')); const L = this.cqStore('L'); let vi = 0;
    const iter = () => {
      if (vi >= vals.length) return fin(); L[name] = vals[vi++]; let li = 0;
      const step = () => { if (li >= body.length) return setTimeout(iter, 20); const l = body[li++]; if (!l.trim()) return step(); this.cpRun(l, () => setTimeout(step, 30), true); };
      step();
    };
    iter();
  }
  // an open loop is dropped (Esc in the command line, or a do-file that ends before its })
  cqLoopCancel(err) { const L = this._cqLoop; if (!L) return; this._cqLoop = null; this.setState({ cpLoopN: 0 }); this.cpNote(L.lines.join('\n'), err || '(loop cancelled — nothing ran)', err ? 'err' : 'note'); }
  cqNumlist(s, range) {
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
    if (w0 === 'table' && raw && /,\s*.*\bstat/i.test(s)) return this.cqGuard(() => this.cqTableStat(s));
    const known = /^(recode|recod|reco|rec|lookfor|lookf|ds|levelsof|levelso|levels|isid|label|lab|labe|table|proportion|proportio|proporti|proport|propor|propo|prop|ci|cii|spearman|spearma|spearm|spear|sdtest|swilk|egen|encode|decode|xtile|return|ereturn|preserve|restore|kdensity|kdens|graph|gr|order|sort|gsort|format|compress|notes|collapse|reshape|merge|append|qnorm|pnorm|set)$/;
    if (!known.test(w0) || /^[A-Za-z_][\w.]*\(/.test(s)) return false; // R calls (table(df$x)) are not Stata
    if (/^(label|lab|labe)$/.test(w0) && !/^\w+\s+(list|li|lis|dir)\b/i.test(s)) return false;
    if (/^(graph|gr)$/.test(w0) && !/^\w+\s+pie\b/i.test(s)) return false;
    if (w0 === 'set' && !/^set\s+obs\b/i.test(s)) return false;
    if (w0 === 'table' && /,/.test(s)) return false;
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
    let fname;
    if (csv) fname = this.saveCsv(false, name || '');
    else fname = this.saveDta(false, false, name || '');
    this.pushLog({ t: 'stata', stata: s, r: csv ? 'write.csv(df, ' + JSON.stringify(fname) + ', row.names = FALSE)' : 'haven::write_dta(df, ' + JSON.stringify(fname) + ')', tbl: 'file ' + fname + ' saved\n(your browser puts it in its Downloads folder)', res: '' });
    this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s });
    return true;
  }
  cqGuard(f) { try { const m = f(); if (typeof m === 'string') { this.setState({ mfCmdErr: m, mfCmdOk: '' }); return true; } return true; } catch (e) { this.setState({ mfCmdErr: String(e && e.message || e), mfCmdOk: '' }); return true; } }
  // build .133: list [varlist] [if] [in], Stata's boxed layout with a rule every 5 rows; at most 2,000 rows are printed
  // build .133: a number as list prints it under a %w.0g format: w - 2 significant digits (%9.0g: .3333333, 4.666667)
  cqListNum(x, f) { if (this.cdIsDateFmt && this.cdIsDateFmt(f)) return this.cdFmtDate(x, f);   // build .148: dates as their format shows them (19jul2019, 2019m7 …)
    const m = /^%-?(\d+)\.0g$/.exec(f || ''); if (!m) return this.cqFmt(x, f).trim(); if (Number.isInteger(x) && Math.abs(x) < 1e9) return String(x); const p = Math.max(1, +m[1] - 2); let t = Math.abs(x) >= 1e9 || (Math.abs(x) < 1e-5 && x !== 0) ? x.toExponential(Math.max(0, p - 4)).replace(/e([+-])(\d)$/, 'e$10$2') : String(+x.toPrecision(p)); return t.replace(/^(-?)0\./, '$1.'); }
  cqList(s) {
    const raw = this._raw; let body = s, m; const ci = this.cxTopComma(body), opt = ci >= 0 ? body.slice(ci + 1) : ''; if (ci >= 0) body = body.slice(0, ci);
    const O = this.cxOpts(opt), bad = Object.keys(O).find(k => !/^(noobs|noo|clean|cl|sepby|sep|separator|nolabel|nol|abbreviate|ab|abb|abbr|table|t|compress)$/.test(k)); if (bad) return 'list, ' + bad + ' is not available here';
    const P = this.obsPos(), nObs = P ? P.N : raw.n; let lo = 1, hi = nObs; if ((m = body.match(/\s+in\s+(-?\d+|f|first|l|last)\s*(?:\/\s*(-?\d+|l|last))?\s*$/i))) { const num = x => /^f/i.test(x) ? 1 : /^l/i.test(x) ? nObs : +x < 0 ? nObs + 1 + +x : +x; lo = num(m[1]); hi = m[2] ? num(m[2]) : lo; body = body.slice(0, m.index); if (lo < 1 || hi > nObs || lo > hi) return 'Obs. nos. out of range'; }
    const im = body.match(/\s+if\s+(.+)$/); let mk = null; if (im) { const r = this.stataConds(im[1].trim()); if (r.err) return r.err; mk = this.cxMaskFor(r.conds); body = body.slice(0, im.index); }
    const toks = body.trim().split(/\s+/).slice(1), L = toks.length ? this.cxVarlist(toks.join(' ')) : { vars: raw.names.slice(), bad: [] }; if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
    const vars = L.vars, idx = vars.map(v => raw.names.indexOf(v)), noLab = !!(O.nolabel || O.nol), rows = [];
    for (let k = lo - 1; k < hi; k++) { const i = P ? P.idx[k] : k; if (mk && !mk[i]) continue; rows.push(i); }   // build .151: the rows in use, numbered as Stata numbers them after keep
    const cap = 2000, shown = rows.slice(0, cap);
    const fm = vars.map(v => this.cqStorage(v)[1]);
    const cell = (j, i) => { const col = raw.cols[idx[j]], x = col.a[i]; if (col.k !== 'n') return { t: x == null ? '' : String(x), left: true }; if (!Number.isFinite(x)) return { t: col.x && col.x[i] ? '.' + col.x[i] : '.', left: false }; const vl = !noLab && raw.vlabs && raw.vlabs[vars[j]]; if (vl && vl.has(x)) return { t: vl.get(x), left: false }; return { t: this.cqListNum(x, fm[j]), left: false }; };   // build .133: each variable's display format (%9.0g for float)
    const C = shown.map(i => vars.map((_, j) => cell(j, i))), wd = vars.map((v, j) => Math.max(this.abbr(v, 8).length, ...C.map(r => r[j].t.length).slice(0, 4000), 1));
    const nob = !!(O.noobs || O.noo), nw = nob ? 1 : String(hi).length + 2, pad = (c, j) => c.left ? c.t.padEnd(wd[j]) : c.t.padStart(wd[j]), inner = wd.reduce((a, b) => a + b, 0) + 2 * (vars.length - 1) + 2;
    const out = [' '.repeat(nw) + ' +' + '-'.repeat(inner) + '+', ' '.repeat(nw) + ' | ' + vars.map((v, j) => { const h = this.abbr(v, 8); return C.length && C[0][j].left ? h.padEnd(wd[j]) : h.padStart(wd[j]); }).join('  ') + ' |', ' '.repeat(nw) + ' |' + '-'.repeat(inner) + '|'];
    shown.forEach((i, r) => { if (r && r % 5 === 0) out.push(' '.repeat(nw) + ' |' + '-'.repeat(inner) + '|'); out.push((nob ? ' ' : ((P ? P.pos[i] : i + 1) + '.').padStart(nw)) + ' | ' + C[r].map(pad).join('  ') + ' |'); });
    out.push(' '.repeat(nw) + ' +' + '-'.repeat(inner) + '+');
    if (rows.length > cap) out.push('', 'note: ' + this.fmtN(rows.length - cap) + ' more rows not printed here; Browse shows every row');
    const sel = (mk ? 'with(df, ' + (im ? this.rIf ? this.rIf(im[1].trim()) : 'TRUE' : 'TRUE') + ')' : '') ;
    this.pushLog({ t: 'stata', stata: s, r: 'df[' + (lo > 1 || hi < nObs ? lo + ':' + hi : '') + (sel && lo === 1 && hi === nObs ? 'which(' + sel + ')' : '') + ', ' + (toks.length ? 'c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')' : '') + ']', tbl: rows.length ? out.join('\n') : '', res: '' });
    this.setState({ mfCmdErr: '', mfCmdOk: '✓ ' + s }); return true;
  }
  // build .133: tabi #11 #12 [...] \ #21 #22 [...] [, chi2 row column cell V] — a two-way table of typed counts, as Stata
  cqTabi(s) {
    const ci = this.cxTopComma(s), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), body = (ci >= 0 ? s.slice(0, ci) : s).replace(/^\s*tabi\s*/i, '');
    const bad = Object.keys(O).find(k => !['chi2', 'chi', 'row', 'column', 'col', 'cell', 'v', 'nofreq', 'replace'].includes(k)); if (bad) return 'tabi, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.';
    if (O.chi) O.chi2 = true;
    const rows = body.split('\\').map(r => r.trim().split(/\s+/).filter(Boolean).map(Number)); if (rows.length < 1 || !rows[0].length) return 'tabi needs counts, e.g.  tabi 10 20 \\ 30 40';
    if (rows.some(r => r.length !== rows[0].length)) return 'each row of tabi needs the same number of counts';
    if (rows.flat().some(x => !(Number.isInteger(x) && x >= 0))) return 'tabi takes whole counts of 0 or more';
    const nR = rows.length, nC = rows[0].length, n = nR * nC, rr = new Float64Array(n), cc = new Float64Array(n), ww = new Float64Array(n); let k = 0;
    rows.forEach((r, i) => r.forEach((x, j) => { rr[k] = i + 1; cc[k] = j + 1; ww[k] = x; k++; }));
    if (O.replace) return 'tabi, replace is not available here (it would replace the data in memory). Nothing was run.';
    const keep = this._raw, keepCols = this.state.cols, keepMemo = this._memo, keepTreat = this.state.treat; let res;
    try { this._raw = { names: ['row', 'col'], labels: ['', ''], cols: [{ k: 'n', a: rr }, { k: 'n', a: cc }], n, vlabs: Object.create(null) }; this._memo = {}; this.state.treat = {}; this.state.cols = [0, 1].map(i => this._E.profileCol(this._raw, i)); res = this.cxTab2('row', 'col', null, ww, O); }
    finally { this._raw = keep; this._memo = keepMemo; this.state.cols = keepCols; this.state.treat = keepTreat; }
    if (res.error) return res.error;
    const tbl = res.tbl;
    this.pushLog({ t: 'stata', stata: s, r: 'm <- matrix(c(' + rows.flat().join(', ') + '), nrow = ' + nR + ', byrow = TRUE)' + (O.chi2 ? '\nchisq.test(m, correct = FALSE)' : '\naddmargins(m)'), tbl, res: '' });
    this.setState({ mfCmdErr: '', mfCmdOk: '✓ ' + s }); return true;
  }
  // build .133: table rowvar [colvar] [if], statistic(stat varlist) … (Stata 17): frequency, mean, sd, median, min, max, count, sum, percent
  cqTableStat(s) {
    const raw = this._raw, ci = this.cxTopComma(s), opt = s.slice(ci + 1), P = this.cxSplit(s.slice(0, ci)), G = v => this.stataG(v), R = (x, n) => String(x).padStart(n), E = this._E;
    const NAMES = { frequency: 'Frequency', freq: 'Frequency', mean: 'Mean', sd: 'Standard deviation', median: 'Median', p50: 'Median', min: 'Minimum value', max: 'Maximum value', count: 'Number of nonmissing observations', sum: 'Total', total: 'Total', percent: 'Percent', variance: 'Variance', var: 'Variance' };
    const st = []; let m; const re = /\b(?:statistic|statisti|statist|statis|stati|stat)\s*\(([^)]*)\)/gi; while ((m = re.exec(opt))) { const p = m[1].trim().split(/\s+/); const k = p[0].toLowerCase(); if (!NAMES[k]) return 'statistic(' + k + ') is not available here — use frequency, mean, sd, median, min, max, count, sum, percent or variance'; const vs = p.slice(1); if (['frequency', 'freq', 'percent'].includes(k)) st.push({ k, v: null }); else { if (!vs.length) return 'statistic(' + k + ') needs a variable, e.g.  statistic(' + k + ' income)'; const L = this.cxVarlist(vs.join(' ')); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found'; L.vars.forEach(v => st.push({ k, v })); } }
    const rest = opt.replace(re, '').trim(); if (rest) return 'table, ' + rest.split(/\s+/)[0] + ' is not available here. Nothing was run.';
    if (!st.length) return 'table: add statistic(), e.g.  table region, statistic(mean income)';
    const L = this.cxVarlist(P.toks.join(' ')); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found'; if (L.vars.length !== 1) return 'table …, statistic() takes one row variable here (table rowvar, statistic(mean y))';
    let mk = null; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) return r.err; mk = this.cxMaskFor(r.conds); }
    const gv = L.vars[0], ga = this.cxLab(gv, mk), lv = this.cxOrder(gv, [...new Set(ga.filter(x => x != null && x !== ''))]);
    const ofMask = sub => st.map(q => { let nn = 0; for (let i = 0; i < ga.length; i++) if (sub[i]) nn++; if (q.k === 'frequency' || q.k === 'freq') return String(nn); if (q.k === 'percent') { let tot = 0; for (let i = 0; i < ga.length; i++) if (ga[i] != null && ga[i] !== '') tot++; return (100 * nn / tot).toFixed(2); }
      const a = this.cxNum(q.v, sub); if (!a) throw new Error(q.v + ' is text'); const d = E.descNum(a, null); if (!d.n && q.k !== 'count') return '.';
      return q.k === 'count' ? String(d.n) : q.k === 'mean' ? G(d.mean) : q.k === 'sd' ? G(d.sd) : q.k === 'median' || q.k === 'p50' ? G(d.med) : q.k === 'min' ? G(d.mn) : q.k === 'max' ? G(d.mx) : q.k === 'sum' || q.k === 'total' ? G(d.mean * d.n) : G(d.sd * d.sd); });
    const subOf = l => { const u = new Uint8Array(ga.length); for (let i = 0; i < ga.length; i++) u[i] = ga[i] === l ? 1 : 0; return u; }, all = new Uint8Array(ga.length); for (let i = 0; i < ga.length; i++) all[i] = ga[i] != null && ga[i] !== '' ? 1 : 0;
    const body = lv.map(l => [String(l), ofMask(subOf(l))]); body.push(['Total', ofMask(all)]);
    const multiV = new Set(st.map(q => q.v).filter(Boolean)).size > 1, heads = st.map(q => NAMES[q.k] + (multiV && q.v ? ': ' + q.v : '')), cw = heads.map((h, j) => Math.max(h.length, ...body.map(b => b[1][j].length)) + 2);
    const lw = Math.max(10, gv.length, ...body.map(b => b[0].length + 2)), line = '-'.repeat(lw + 1 + cw.reduce((a, b) => a + b, 0) + 1);
    const out = [line, ' '.repeat(lw) + ' |' + heads.map((h, j) => R(h, cw[j])).join(''), '-'.repeat(lw + 1) + '+' + '-'.repeat(cw.reduce((a, b) => a + b, 0)), gv.padEnd(lw) + ' |', ...body.map(b => ('  ' + b[0]).padEnd(lw) + ' |' + b[1].map((x, j) => R(x, cw[j])).join('')), line];
    this.pushLog({ t: 'stata', stata: s, r: st.filter(q => q.v).map(q => 'aggregate(' + q.v + ' ~ ' + gv + ', data = df, FUN = ' + ({ sd: 'sd', median: 'median', p50: 'median', min: 'min', max: 'max', count: 'length', sum: 'sum', total: 'sum', variance: 'var', var: 'var' }[q.k] || 'mean') + ')').join('\n') || 'table(df$' + gv + ')', tbl: out.join('\n'), res: '' });
    this.setState({ mfCmdErr: '', mfCmdOk: '✓ ' + s }); return true;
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
    if (c.k === 's') { let mx = 1; for (let r = 0; r < n; r += step) { const v = a[r]; if (v != null) { const l = String(v).length; if (l > mx) mx = l; } } return mx > 2045 ? ['strL', '%9s'] : ['str' + mx, '%-' + Math.min(mx, 30) + 's']; }
    const fmt = (raw.vfmts && raw.vfmts[name]) || (raw.fmts && raw.fmts[name] && /^%/.test(raw.fmts[name]) ? String(raw.fmts[name]) : ''), st = raw.stype && raw.stype[name];
    const FM = { float: '%9.0g', double: '%10.0g', byte: '%8.0g', int: '%8.0g', long: '%12.0g' };
    if (st && FM[st]) return [st, fmt || FM[st]];
    if (a instanceof Float32Array) return ['float', fmt || '%9.0g'];
    let allInt = true, lo = Infinity, hi = -Infinity; for (let r = 0; r < n; r += step) { const v = a[r]; if (!Number.isFinite(v)) continue; if (v % 1) { allInt = false; break; } if (v < lo) lo = v; if (v > hi) hi = v; }
    if (!allInt) return ['double', fmt || '%10.0g']; if (lo >= -127 && hi <= 100) return ['byte', fmt || '%8.0g']; if (lo >= -32767 && hi <= 32740) return ['int', fmt || '%8.0g']; return ['long', fmt || '%12.0g'];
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
  cqCodebook(name) {
    const raw = this._raw, i = raw.names.indexOf(name); if (i < 0) return ''; const c = raw.cols[i], N = raw.n, G = x => this.cqNum(x), out = [];
    const vlab = (raw.labels[i] || '').trim(), dash = '-'.repeat(79), L = (k, v) => (k + ': ').padStart(24) + v, LR = (k, v, k2, v2) => (L(k, v)).padEnd(50) + (k2 + ':').padStart(10) + ' ' + v2;
    out.push(dash, name + (vlab || '(unlabeled)').padStart(Math.max(1, 79 - name.length)), dash, '');
    const [ty] = this.cqStorage(name);
    if (c.k === 's') {
      const cnt = new Map(); let miss = 0; for (let r = 0; r < N; r++) { const v = c.a[r] == null ? '' : String(c.a[r]); if (v === '') { miss++; continue; } cnt.set(v, (cnt.get(v) || 0) + 1); }
      out.push(L('Type', 'String (' + ty + ')'), '', LR('Unique values', this.fmtN(cnt.size), 'Missing ""', this.fmtN(miss) + '/' + this.fmtN(N)));
      const lv = [...cnt.keys()].sort();
      if (cnt.size && cnt.size <= 9) { out.push('', L('Tabulation', 'Freq.  Value')); lv.forEach(v => out.push(this.fmtN(cnt.get(v)).padStart(29) + '  "' + v + '"')); if (miss) out.push(this.fmtN(miss).padStart(29) + '  ""'); }
      else if (cnt.size) { const pick = [0, 1, 2, 3].map(k => lv[Math.min(lv.length - 1, Math.floor((k + 0.5) * lv.length / 4))]); out.push('', L('Examples', '"' + pick[0] + '"'), ...pick.slice(1).map(v => ' '.repeat(24) + '"' + v + '"')); }
      return out.join('\n');
    }
    const a = c.a, xs = []; let miss = 0; for (let r = 0; r < N; r++) { const v = a[r]; if (Number.isFinite(v)) xs.push(v); else miss++; }
    xs.sort((p, q) => p - q); const uq = []; for (const v of xs) if (!uq.length || uq[uq.length - 1] !== v) uq.push(v);
    const vm = raw.vlabs && raw.vlabs[name] && raw.vlabs[name].size ? raw.vlabs[name] : null, lname = vm ? ((this._lblNames && this._lblNames[name]) || (raw.vlabNames && raw.vlabNames[name]) || name) : '';
    out.push(L('Type', 'Numeric (' + ty + ')')); if (vm) out.push(L('Label', lname + (uq.some(v => !vm.has(v)) ? ', but ' + this.fmtN(uq.filter(v => !vm.has(v)).length) + ' nonmissing value' + (uq.filter(v => !vm.has(v)).length === 1 ? ' is' : 's are') + ' not labeled' : '')));
    let unit = '.'; if (xs.length) { for (let k = 6; k >= -7; k--) { const u = Math.pow(10, k); if (xs.every(v => Math.abs(v / u - Math.round(v / u)) < 1e-6 * Math.max(1, Math.abs(v / u)))) { unit = k >= 0 ? String(u) : G(u); break; } } if (unit === '.') unit = G(1e-7); }
    out.push('', LR('Range', xs.length ? '[' + G(xs[0]) + ',' + G(xs[xs.length - 1]) + ']' : '[.,.]', 'Units', unit), LR('Unique values', this.fmtN(uq.length), 'Missing .', this.fmtN(miss) + '/' + this.fmtN(N)));
    if (uq.length && uq.length <= 9) {
      const f = new Map(); xs.forEach(v => f.set(v, (f.get(v) || 0) + 1));
      if (vm) { out.push('', L('Tabulation', 'Freq.   Numeric  Label')); uq.forEach(v => out.push(this.fmtN(f.get(v)).padStart(29) + G(v).padStart(10) + '  ' + (vm.has(v) ? vm.get(v) : ''))); if (miss) out.push(this.fmtN(miss).padStart(29) + '.'.padStart(10) + '  '); }
      else { out.push('', L('Tabulation', 'Freq.  Value')); uq.forEach(v => out.push(this.fmtN(f.get(v)).padStart(29) + '  ' + G(v))); if (miss) out.push(this.fmtN(miss).padStart(29) + '  .'); }
    } else if (xs.length) {
      const n = xs.length, mean = xs.reduce((p, q) => p + q, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((p, q) => p + (q - mean) ** 2, 0) / (n - 1)) : NaN;
      const pct = p => { const P = n * p / 100, k = Math.floor(P); return P === k ? (k < 1 ? xs[0] : k >= n ? xs[n - 1] : (xs[k - 1] + xs[k]) / 2) : xs[Math.min(n - 1, k)]; };   // summarize's definition
      out.push('', L('Mean', G(mean)), L('Std. dev.', Number.isFinite(sd) ? G(sd) : '.'), '', L('Percentiles', '') .replace(/\s+$/, ' ') + ['10%', '25%', '50%', '75%', '90%'].map((h, k) => h.padStart(k ? 10 : 7)).join(''), ' '.repeat(23) + [10, 25, 50, 75, 90].map((p, k) => G(pct(p)).padStart(k ? 10 : 8)).join(''));
    }
    return out.join('\n');
  }
  cqRunOne(s, w0, fail, ok) {
    const raw = this._raw, E = this._E, P = this.cxSplit(s), O = this.cxOpts(P.opt), T = P.toks, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v);
    const list = toks => { const L = this.cxVarlist(toks.join(' ')); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); return L.vars; };
    const maskOf = () => { let conds = []; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) throw new Error(r.err); conds = r.conds; } return this.cxMaskFor(conds); };
    const say = (msg, okMsg) => { this.pushLog({ t: 'stata', stata: s, r: '# ' + w0 + ' changes nothing in R', tbl: msg || '', res: '' }); return ok(okMsg); };
    const meta = v => this.effMeta(v) || {}, rcode = v => 'df$' + (/^[A-Za-z.][\w.]*$/.test(v) ? v : '`' + v + '`');
    if (P.wt) return fail(w0 + ' runs unweighted here — drop [' + P.wt + '=' + P.wv + ']');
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
        this._cpR = { varlist: vars.join(' ') }; this.cqPrint(s, rows.join('\n'), 'names(df)'); return ok();
      }
      case 'levelsof': case 'levelso': case 'levels': {
        if (T.length !== 1) return fail('levelsof takes one variable'); const v = list(T)[0], c = raw.cols[raw.names.indexOf(v)], mk = maskOf();
        const g = this.cqGroups([v], mk).map(x => x[0]).filter(x => x != null || O.missing);
        const txt = g.map(x => x == null ? '.' : typeof x === 'number' ? this.cqNum(x) : (/[\s"]/.test(String(x)) ? '`"' + x + '"\'' : String(x))).join(' ');
        const out = c.k === 'n' ? txt : g.map(x => '`"' + x + '"\'').join(' ');
        if (O.local) this.cqStore('L')[String(O.local).trim()] = c.k === 'n' ? txt : g.map(x => /\s/.test(x) ? '"' + x + '"' : x).join(' ');
        this._cpR = { levels: out, r: g.length }; this.cqPrint(s, O.local ? out : out, 'sort(unique(' + rcode(v) + '))'); return ok();
      }
      case 'isid': {
        const vars = list(T); if (!vars.length) return fail('isid needs a varlist'); const mk = maskOf(), seen = new Set(), cols = vars.map(v => raw.cols[raw.names.indexOf(v)]);
        for (let i = 0; i < raw.n; i++) { if (mk && !mk[i]) continue; const k = cols.map(c => { const x = c.a[i]; return x == null || (typeof x === 'number' && !Number.isFinite(x)) ? null : x; }); if (!O.missok && k.some(x => x == null)) return fail('variable' + (vars.length > 1 ? 's ' : ' ') + vars.join(' ') + ' should never be missing'); const key = JSON.stringify(k); if (seen.has(key)) return fail('variable' + (vars.length > 1 ? 's ' : ' ') + vars.join(' ') + (vars.length > 1 ? ' do' : ' does') + ' not uniquely identify the observations'); seen.add(key); }
        this.cqPrint(s, '', 'stopifnot(!anyDuplicated(df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]))'); return ok();
      }
      case 'label': case 'lab': case 'labe': {
        // build .117: label list takes label-set names (region_lb), as Stata does; a variable name works for sets named after it
        const VN = raw.vlabNames || {}, setOf = v => VN[v] || v, sets = new Map(); raw.names.forEach(v => { const m = raw.vlabs && raw.vlabs[v]; if (m && m.size && !sets.has(setOf(v))) sets.set(setOf(v), m); });
        if (/^dir$/i.test(T[0])) { this.cqPrint(s, [...sets.keys()].join('\n')); return ok(); }
        const want = T.slice(1).length ? T.slice(1) : [...sets.keys()], out = [], names = [];
        for (const t of want) { let key = sets.has(t) ? t : null; if (!key) { const L = this.cxVarlist(t); if (L.vars.length === 1 && raw.vlabs && raw.vlabs[L.vars[0]] && raw.vlabs[L.vars[0]].size) key = setOf(L.vars[0]); } if (!key) return fail('value label ' + t + ' not found'); names.push(raw.names.find(v => setOf(v) === key) || t); const m = sets.get(key); out.push(key + ':', ...[...m.entries()].sort((a, b) => a[0] - b[0]).map(([k, l]) => R(this.cqXName(k), 12) + ' ' + l)); }
        this.cqPrint(s, out.join('\n'), names.length === 1 ? 'attr(' + rcode(names[0]) + ', "labels")' : 'Filter(Negate(is.null), lapply(df[c(' + names.map(n => JSON.stringify(n)).join(', ') + ')], attr, "labels"))'); return ok();
      }
      case 'table': {
        if (T.length < 1 || T.length > 2) return fail('table takes one or two variables here (Stata 17: table rowvar colvar)'); const vars = list(T), mk = maskOf();
        this.cqPrint(s, this.cqTable(vars, mk), vars.length === 1 ? 'table(' + rcode(vars[0]) + ')' : 'addmargins(table(' + rcode(vars[0]) + ', ' + rcode(vars[1]) + '))'); return ok();
      }
      case 'proportion': case 'proportio': case 'proporti': case 'proport': case 'propor': case 'propo': case 'prop': {
        if (!T.length) return fail('proportion needs a variable'); const vars = list(T), mk = maskOf(), lv = this.cqLevel(O); if (lv.err) return fail(lv.err);
        { const bad = Object.keys(O).find(k => !['level', 'percent', 'missing', 'over'].includes(k)); if (bad) return fail('proportion, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.'); }
        if (O.missing) return fail('proportion, missing is not available here. Nothing was run.');
        // build .132: over(g [h]) — each group's proportions, as Stata's proportion, over()
        const ov = O.over ? list(String(O.over).trim().split(/\s+/)) : []; if (O.over && (!ov.length || O.over === true)) return fail('proportion, over() needs a variable');
        this.cqPrint(s, this.cqProportion(vars, mk, lv.a, !!O.percent, ov), vars.map(v => ov.length ? 'prop.table(table(' + rcode(v) + ', interaction(' + ov.map(rcode).join(', ') + ')), 2)' : 'prop.table(table(' + rcode(v) + '))').join('\n')); return ok();
      }
      case 'ci': case 'cii': return this.cqCi(s, w0, T, O, maskOf, list, fail, ok);
      case 'spearman': case 'spearma': case 'spearm': case 'spear': {
        const vars = list(T); if (vars.length !== 2) return fail('spearman takes two variables here'); const mk = maskOf(), a = this.cxNum(vars[0], mk), b = this.cxNum(vars[1], mk);
        if (!a || !b) return fail('spearman needs numeric variables'); const r = this.cqSpearman(a, b); if (r.n < 3) return fail('insufficient observations');
        this._cpR = { N: r.n, rho: r.rho, p: r.p };
        const tbl = [' Number of obs = ' + R(this.fmtN(r.n), 7), "Spearman's rho = " + R(r.rho.toFixed(4), 11), '', 'Test of H0: ' + vars[0] + ' and ' + vars[1] + ' are independent', '    Prob > |t| = ' + R(r.p.toFixed(4), 11)].join('\n');
        this.cqPrint(s, tbl, 'cor.test(' + rcode(vars[0]) + ', ' + rcode(vars[1]) + ', method = "spearman", exact = FALSE)'); return ok();
      }
      case 'sdtest': return this.cqSdtest(s, T, O, maskOf, list, fail, ok);
      case 'swilk': {
        const vars = list(T); if (!vars.length) return fail('swilk needs a variable'); const mk = maskOf(), rows = [], notes = [];
        for (const v of vars) { const a = this.cxNum(v, mk); if (!a) { notes.push(v + ' is text'); continue; } const x = Array.from(a).filter(Number.isFinite); const r = this.cqSwilk(x); if (r.err) { notes.push(v + ': ' + r.err); continue; } this._cpR = { N: r.n, W: r.w, V: r.v, z: r.z, p: r.p };
          rows.push(R(this.abbr(v, 12), 12) + ' |' + R(this.fmtN(r.n), 11) + R(r.w.toFixed(5), 10) + R(this.cqSig(r.v, 4), 11) + R(r.z.toFixed(3), 10) + R(r.p.toFixed(5), 11)); }
        const tbl = ['', '                   Shapiro–Wilk W test for normal data', '', '    Variable |        Obs       W           V         z       Prob>z', '-------------+------------------------------------------------------', ...rows, ...notes.map(n => 'note: ' + n)].join('\n');
        this.cqPrint(s, tbl, vars.map(v => 'shapiro.test(' + rcode(v) + ')').join('\n')); return ok();
      }
      case 'egen': return this.cqEgen(s, fail, ok);
      case 'recode': case 'recod': case 'reco': case 'rec': return this.cqRecode(s, fail, ok);
      case 'encode': case 'decode': {
        if (T.length !== 1) return fail(w0 + ' takes one variable'); const v = list(T)[0], gen = String(O.generate || O.gen || O.g || '').trim(); if (!gen) return fail('option generate() required');
        if (!/^[A-Za-z_]\w{0,31}$/.test(gen)) return fail(gen + ' invalid name'); if (raw.names.includes(gen)) return fail('variable ' + gen + ' already defined');
        const i0 = raw.names.indexOf(v), c = raw.cols[i0], mk = maskOf();
        if (w0 === 'encode') {
          if (c.k === 'n') return fail(v + ': not a string variable (encode makes numbers from text)');
          const levels = [...new Set(Array.from(c.a).filter((x, i) => x != null && x !== '' && (!mk || mk[i])))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0), code = new Map(levels.map((l, j) => [l, j + 1]));
          const a = Float64Array.from(c.a, (x, i) => (!mk || mk[i]) && code.has(x) ? code.get(x) : NaN);
          raw.vlabs = raw.vlabs || {}; raw.vlabs[gen] = new Map(levels.map((l, j) => [j + 1, String(l)]));
          this.addDerivedCol(gen, { k: 'n', a }, raw.labels[i0] || '', 'gen'); this.clearMemo();
          this.pushLog({ t: 'stata', stata: s, r: rcode(gen).replace(/^df\$/, 'df$') + ' <- as.integer(factor(' + rcode(v) + '))', tbl: '', res: '' }); return ok(gen + ' created: ' + levels.length + ' levels, labelled');
        }
        if (c.k !== 'n') return fail(v + ': not a numeric variable (decode makes text from value labels)');
        const vl = raw.vlabs && raw.vlabs[v]; if (!vl || !vl.size) return fail(v + ' has no value label attached');
        const a = Array.from(c.a, (x, i) => (!mk || mk[i]) && Number.isFinite(x) && vl.has(x) ? vl.get(x) : '');
        this.addDerivedCol(gen, { k: 's', a }, raw.labels[i0] || '', 'gen'); this.clearMemo();
        this.pushLog({ t: 'stata', stata: s, r: rcode(gen) + ' <- as.character(haven::as_factor(' + rcode(v) + '))', tbl: '', res: '' }); return ok(gen + ' created as text');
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
        this.pushLog({ t: 'stata', stata: s, r: rcode(gen) + ' <- cut(' + rcode(v) + ', c(-Inf, quantile(' + rcode(v) + ', (1:' + (nq - 1) + ')/' + nq + ', type = 2, na.rm = TRUE), Inf), labels = FALSE)', tbl: miss ? '(' + this.fmtN(miss) + ' missing values generated)' : '', res: '' }); return ok();
      }
      case 'return': case 'ereturn': {
        if (!/^(list|li)$/i.test(T[0] || '')) return fail(w0 + ': use  ' + w0 + ' list');
        if (w0 === 'ereturn') { const e = this.cqEres(), ke = Object.keys(e); if (!ke.length) return fail('no model results in memory — run regress, logit, poisson … first');
          let mod = null; try { mod = this.ceE(); } catch (x) {} const mac = mod ? [['cmd', mod.cmd], ['depvar', mod.depvar], ['vce', mod.vce]].filter(q => q[1]) : [];
          this.cqPrint(s, ['', 'scalars:', ...ke.map(k => R('e(' + k + ')', 17) + ' =  ' + String(+e[k].toPrecision(15))), ...(mac.length ? ['', 'macros:', ...mac.map(q => R('e(' + q[0] + ')', 17) + ' : "' + q[1] + '"')] : [])].join('\n'), '# e(): keep the model object in R, e.g. m <- lm(…); summary(m)'); return ok(); }
        const r = this._cpR || {}, ks = Object.keys(r), sc = ks.filter(k => typeof r[k] === 'number'), mc = ks.filter(k => typeof r[k] !== 'number');
        const out = []; if (sc.length) out.push('', 'scalars:', ...sc.map(k => R('r(' + k + ')', 17) + ' =  ' + (Number.isFinite(r[k]) ? String(+r[k].toPrecision(15)) : '.'))); if (mc.length) out.push('', 'macros:', ...mc.map(k => R('r(' + k + ')', 17) + ' : "' + r[k] + '"'));
        this.cqPrint(s, out.join('\n'), '# r(): in R, keep the result object, e.g. s <- summary(x)'); return ok();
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
      case 'order': { const vars = list(T); if (!vars.length) return fail('order needs a varlist'); return say('note: the calculator keeps the file\'s variable order; the console accepts order and changes nothing'); }
      case 'sort': case 'gsort': { list(T.map(t => t.replace(/^[+-]/, ''))); return say('note: row order does not change any result here; Browse shows the file\'s order'); }
      case 'format': { const fm = T[T.length - 1] || ''; if (!/^%/.test(fm)) return fail('format: use  format varlist %fmt'); list(T.slice(0, -1)); return say('note: the console prints numbers in Stata\'s default formats; display formats are not stored'); }
      case 'compress': return say('  (0 bytes saved)');
      case 'notes': return say('');
      case 'merge': case 'append': return fail(w0 + ': the console cannot open other files — use Tests ▾ → Data management → ' + (w0 === 'merge' ? 'Merge' : 'Append') + ' and pick the second file there');
    }
    return false;
  }
  cqSig(v, d) { return Number.isFinite(v) ? (Math.abs(v) >= 1000 ? String(Math.round(v)) : String(+v.toPrecision(d))) : '.'; }
  cqLevel(O) { if (O.level === undefined) return { a: this.alpha ? this.alpha() : 0.05, lv: 100 * (1 - (this.alpha ? this.alpha() : 0.05)) }; const lv = Number(O.level); if (!(lv >= 10 && lv <= 99.99)) return { err: 'level() takes a confidence level between 10 and 99.99' }; return { a: 1 - lv / 100, lv }; }
  // Stata 17 table: frequencies, one or two variables, with totals
  cqTable(vars, mk) {
    const E = this._E, R = (x, n) => String(x).padStart(n), f = x => this.fmtN(x);
    if (vars.length === 1) {
      const v = vars[0], a = this.cxLab(v, mk), fr = E.freqOf(a, null), rows = this.descOrder(v, fr.rows), lw = Math.max(9, v.length, ...rows.map(r => String(r.label).length + 2), 7);
      const line = '-'.repeat(lw + 13);
      return [line, ' '.repeat(lw) + ' |  Frequency', '-'.repeat(lw + 1) + '+' + '-'.repeat(11), v.padEnd(lw) + ' |', ...rows.map(r => ('  ' + r.label).padEnd(lw) + ' |' + R(f(r.c), 11)), '  Total'.padEnd(lw) + ' |' + R(f(fr.totalW), 11), line].join('\n');
    }
    const [yv, xv] = vars, ya = this.cxLab(yv, mk), xa = this.cxLab(xv, mk), yl = this.descOrder(yv, E.freqOf(ya, null).rows).map(r => r.label), xl = this.descOrder(xv, E.freqOf(xa, null).rows).map(r => r.label);
    const cell = new Map(); let tot = 0; const rt = new Map(), ct = new Map();
    for (let i = 0; i < ya.length; i++) { const y = ya[i], x = xa[i]; if (y == null || x == null) continue; const k = y + '\u0001' + x; cell.set(k, (cell.get(k) || 0) + 1); rt.set(y, (rt.get(y) || 0) + 1); ct.set(x, (ct.get(x) || 0) + 1); tot++; }
    const lw = Math.max(9, yv.length, ...yl.map(l => String(l).length + 2)), cw = Math.max(9, ...xl.map(l => String(l).length + 1), 6), cols = [...xl, 'Total'];
    const width = lw + 2 + cols.length * (cw + 1), line = '-'.repeat(width);
    const head2 = ' '.repeat(lw) + ' |' + cols.map(c => R(String(c).slice(0, cw), cw + 1)).join('');
    const head1 = ' '.repeat(lw) + ' |' + R(xv, Math.min(width - lw - 2, Math.floor((cols.length * (cw + 1) + xv.length) / 2)));
    const body = yl.map(y => ('  ' + y).padEnd(lw) + ' |' + xl.map(x => R(cell.get(y + '\u0001' + x) ? f(cell.get(y + '\u0001' + x)) : '', cw + 1)).join('') + R(f(rt.get(y) || 0), cw + 1));
    const totRow = '  Total'.padEnd(lw) + ' |' + xl.map(x => R(f(ct.get(x) || 0), cw + 1)).join('') + R(f(tot), cw + 1);
    return [line, head1, head2, '-'.repeat(lw + 1) + '+' + '-'.repeat(width - lw - 2), yv.padEnd(lw) + ' |', ...body, totRow, line].join('\n');
  }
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
    const E = this._E, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), lv = this.cqLevel(O); if (lv.err) return fail(lv.err);
    let kind = 'means', toks = T; if (T[0] && /^(mean|means|prop|propo|propor|proport|proporti|proportio|proportion|proportions|var|vari|varia|varian|varianc|variance|variances|pois|poiss|poisso|poisson)$/i.test(T[0])) { kind = /^m/i.test(T[0]) ? 'means' : /^p(r|$)/i.test(T[0]) && !/^pois/i.test(T[0]) ? 'props' : /^v/i.test(T[0]) ? 'vars' : 'pois'; toks = T.slice(1); }
    if (O.binomial || O.b) kind = 'props';
    if (w0 === 'cii') return this.cqCii(s, kind, toks, O, lv, fail, ok);
    if (kind === 'pois') return fail('ci ' + T[0] + ' is not available here — use ci means, poisson');
    if (kind === 'vars') { if (O.bonett || O.bon || O.bone || O.bonet) return fail('ci variances, bonett is not available here; cii variances #obs #variance #kurtosis, bonett takes the kurtosis');
      const sdo = !!(O.sd || O.sds || O.stddev), vars = list(toks); if (!vars.length) return fail('ci needs a variable'); const mk = maskOf(), lvl = +lv.lv.toFixed(2), rows = [];
      for (const v of vars) { const a = this.cxNum(v, mk); const x = a ? Array.from(a).filter(Number.isFinite) : [], n = x.length; if (n < 2) { rows.push(R(this.abbr(v, 12), 12) + ' |' + R(n, 11)); continue; }
        const m = x.reduce((u, z) => u + z, 0) / n, va = x.reduce((u, z) => u + (z - m) ** 2, 0) / (n - 1), [lo, hi] = this.cqVarCi(n, va, 0, false, sdo, lv);
        rows.push(R(this.abbr(v, 12), 12) + ' |' + R(this.fmtN(n), 11) + R(G(sdo ? Math.sqrt(va) : va), 14) + R(G(lo), 15) + R(G(hi), 12)); }
      this.cqPrint(s, ['    Variable |        Obs' + (sdo ? '      Std. dev.' : '      Variance ') + '      [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(52), ...rows].join('\n'), vars.map(v => 'x <- na.omit(df$' + v + '); ' + (sdo ? 'sqrt(' : '') + '(length(x) - 1) * var(x) / qchisq(c(' + (1 - lv.a / 2) + ', ' + lv.a / 2 + '), length(x) - 1)' + (sdo ? ')' : '')).join('\n')); return ok(); }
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
        vars.map(v => 'x <- na.omit(df$' + v + '); poisson.test(sum(x), ' + (O.exposure ? 'sum(df$' + O.exposure + '[!is.na(df$' + v + ')])' : 'length(x)') + ', conf.level = ' + (1 - lv.a) + ')$conf.int   # exact, as Stata').join('\n'));
      return ok();
    }
    const head = kind === 'props' ? [(O.wald ? ' '.repeat(65) + 'Wald' : O.wilson ? ' '.repeat(64) + 'Wilson' : O.agresti ? ' '.repeat(60) + 'Agresti–Coull' : O.jeffreys ? ' '.repeat(63) + 'Jeffreys' : ' '.repeat(60) + 'Binomial exact'), '    Variable |        Obs  Proportion    Std. err.       [' + lvl + '% conf. interval]'] : ['    Variable |        Obs        Mean    Std. err.       [' + lvl + '% conf. interval]'];
    for (const v of vars) {
      const a = this.cxNum(v, mk); if (!a) { rows.push(R(this.abbr(v, 12), 12) + ' |' + R(0, 11)); continue; }
      const x = Array.from(a).filter(Number.isFinite), n = x.length; if (!n) { rows.push(R(this.abbr(v, 12), 12) + ' |' + R(0, 11)); continue; }
      if (kind === 'means') { const st = E.descNum(Float64Array.from(x), null), se = st.sd / Math.sqrt(n), t = n > 1 ? E.critInv(lv.a, n - 1) : NaN; this._cpR = { N: n, mean: st.mean, se, lb: st.mean - t * se, ub: st.mean + t * se, level: lvl };
        rows.push(R(this.abbr(v, 12), 12) + ' |' + R(this.fmtN(n), 11) + R(G(st.mean), 12) + R(G(se), 12) + R(G(st.mean - t * se), 16) + R(G(st.mean + t * se), 12)); }
      else { if (x.some(z => z !== 0 && z !== 1)) return fail(v + ' is not a 0/1 variable'); const k = x.reduce((u, z) => u + z, 0), r = this.cqPropCi(k, n, lv.a, O); this._cpR = { N: n, proportion: k / n, se: Math.sqrt(k / n * (1 - k / n) / n), lb: r[0], ub: r[1], level: lvl };
        rows.push(R(this.abbr(v, 12), 12) + ' |' + R(this.fmtN(n), 11) + R(G(k / n), 12) + R(G(Math.sqrt(k / n * (1 - k / n) / n)), 12) + R(G(r[0]), 16) + R(G(r[1]), 12) + (r[2] ? r[2] : '')); }
    }
    const tbl = [...head, '-------------+---------------------------------------------------------------', ...rows].join('\n');
    this.cqPrint(s, tbl, kind === 'means' ? vars.map(v => 't.test(df$' + v + ', conf.level = ' + (1 - lv.a) + ')$conf.int').join('\n') : vars.map(v => 'binom.test(sum(df$' + v + ', na.rm = TRUE), sum(!is.na(df$' + v + ')), conf.level = ' + (1 - lv.a) + ')$conf.int').join('\n')); return ok();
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
      this.cqPrint(s, [' '.repeat(60) + 'Poisson exact', '    Variable |   Exposure        Mean    Std. err.       [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(63), '             |' + R(G(ex), 11) + R(G(m), 12) + R(G(se), 12) + R(G(lo), 16) + R(G(hi), 12) + (S === 0 ? '*' : ''), ...(S === 0 ? ['(*) one-sided, ' + +(100 - lv.a * 50).toFixed(2) + '% confidence interval'] : [])].join('\n'), 'poisson.test(' + S + ', ' + ex + ', conf.level = ' + (1 - lv.a) + ')$conf.int   # exact, as Stata'); return ok(); }
    // cii variances #obs #variance (#sd with sd): the chi-squared interval, or Bonett's (2006) with bonett and the kurtosis
    if (kind === 'vars') { const bon = !!(O.bonett || O.bon || O.bone || O.bonet); if (x.length !== (bon ? 3 : 2)) return fail(bon ? 'cii variances #obs #variance #kurtosis, bonett' : 'cii variances #obs #variance'); const [n, v0, k] = x; if (!(Number.isInteger(n) && n > 1 && v0 >= 0)) return fail('#obs must be a whole number above 1 and the variance 0 or more');
      const sdo = !!(O.sd || O.sds || O.stddev), v = sdo ? v0 * v0 : v0, [lo, hi] = this.cqVarCi(n, v, k, bon, sdo, lv);
      this.cqPrint(s, [...(bon ? [' '.repeat(53) + 'Bonett'] : []), '    Variable |        Obs' + (sdo ? '      Std. dev.' : '      Variance ') + '      [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(52), '             |' + R(this.fmtN(n), 11) + R(G(v0), 14) + R(G(lo), 15) + R(G(hi), 12)].join('\n'), bon ? '# Bonett (2006): c = n/(n - z), se = c*sqrt((kurtosis - (n - 3)/n)/(n - 1)), exp(log(c*s^2) +/- z*se)' : 'n <- ' + n + '; v <- ' + v + '\n' + (sdo ? 'sqrt(' : '') + '(n - 1) * v / qchisq(c(' + (1 - lv.a / 2) + ', ' + lv.a / 2 + '), n - 1)' + (sdo ? ')' : '')); return ok(); }
    if (kind === 'means') { if (x.length !== 3) return fail('cii means #obs #mean #sd'); const [n, m, sd] = x, se = sd / Math.sqrt(n), t = E.critInv(lv.a, n - 1);
      this.cqPrint(s, ['    Variable |        Obs        Mean    Std. err.       [' + lvl + '% conf. interval]', '-------------+---------------------------------------------------------------', '             |' + R(this.fmtN(n), 11) + R(G(m), 12) + R(G(se), 12) + R(G(m - t * se), 16) + R(G(m + t * se), 12)].join('\n'), 'm <- ' + m + '; s <- ' + sd + '; n <- ' + n + '\nm + c(-1, 1) * qt(' + (1 - lv.a / 2) + ', n - 1) * s / sqrt(n)'); return ok(); }
    if (kind === 'props') { if (x.length !== 2) return fail('cii proportions #obs #successes'); const [n, k] = x; if (!(Number.isInteger(n) && Number.isInteger(k) && k >= 0 && k <= n && n > 0)) return fail('#successes must be a whole number from 0 to #obs'); const r = this.cqPropCi(k, n, lv.a, O);
      this.cqPrint(s, [(O.wald ? ' '.repeat(65) + 'Wald' : O.wilson ? ' '.repeat(64) + 'Wilson' : O.agresti ? ' '.repeat(60) + 'Agresti–Coull' : O.jeffreys ? ' '.repeat(63) + 'Jeffreys' : ' '.repeat(60) + 'Binomial exact'), '    Variable |        Obs  Proportion    Std. err.       [' + lvl + '% conf. interval]', '-------------+---------------------------------------------------------------', '             |' + R(this.fmtN(n), 11) + R(G(k / n), 12) + R(G(Math.sqrt(k / n * (1 - k / n) / n)), 12) + R(G(r[0]), 16) + R(G(r[1]), 12) + (r[2] || '')].join('\n'), 'binom.test(' + k + ', ' + n + ', conf.level = ' + (1 - lv.a) + ')$conf.int'); return ok(); }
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
  cqSpearman(a, b) {
    const xs = [], ys = []; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && Number.isFinite(b[i])) { xs.push(a[i]); ys.push(b[i]); }
    const rank = v => { const idx = v.map((x, i) => i).sort((i, j) => v[i] - v[j]), r = new Array(v.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && v[idx[j + 1]] === v[idx[i]]) j++; const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k]] = avg; i = j + 1; } return r; };
    const n = xs.length; if (n < 3) return { n };
    const rx = rank(xs), ry = rank(ys), mx = rx.reduce((s, v) => s + v, 0) / n, my = ry.reduce((s, v) => s + v, 0) / n; let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { const dx = rx[i] - mx, dy = ry[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    const rho = sxy / Math.sqrt(sxx * syy), t = rho * Math.sqrt((n - 2) / Math.max(1e-300, 1 - rho * rho)), p = Math.abs(rho) >= 1 ? 0 : this._E.pT(t, n - 2);
    return { n, rho, p };
  }
  cqSdtest(s, T, O, maskOf, list, fail, ok) {
    const E = this._E, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v), lv = this.cqLevel(O); if (lv.err) return fail(lv.err); const mk = maskOf(), lvl = +lv.lv.toFixed(2);
    const stat = (x, lab) => { const st = E.descNum(Float64Array.from(x), null), n = st.n, se = st.sd / Math.sqrt(n), t = E.critInv(lv.a, n - 1); return { n, sd: st.sd, line: R(this.abbr(String(lab), 8), 8) + ' |' + R(this.fmtN(n), 8) + R(G(st.mean), 12) + R(G(se), 12) + R(G(st.sd), 12) + R(G(st.mean - t * se), 12) + R(G(st.mean + t * se), 12) }; };
    const head = (w) => ['', w, '-'.repeat(78), (w === 'One-sample test of variance' ? 'Variable' : '   Group') + ' |     Obs        Mean    Std. err.   Std. dev.   [' + lvl + '% conf. interval]', '---------+' + '-'.repeat(68)];
    const tails = (lo, hi) => [lo, hi, 2 * Math.min(lo, hi)];
    const joined = T.join(' '); let m;
    if ((m = joined.match(/^(\S+)\s*==\s*(-?[\d.]+)$/))) {
      const v = list([m[1]])[0], sd0 = Number(m[2]), a = this.cxNum(v, mk); if (!a) return fail(v + ' is not numeric'); const x = Array.from(a).filter(Number.isFinite); if (x.length < 2) return fail('insufficient observations'); if (!(sd0 > 0)) return fail('the hypothesized standard deviation must be positive');
      const A = stat(x, v), df = A.n - 1, c = df * A.sd * A.sd / (sd0 * sd0), up = E.pChi2(c, df), [lo, hi, two] = tails(1 - up, up);
      this._cpR = { N: A.n, sd: A.sd, chi2: c, df, p_l: lo, p_u: hi, p: Math.min(1, two) };
      this.cqPrint(s, [...head('One-sample test of variance'), A.line, '-'.repeat(78), '    sd = sd(' + v + ')' + ' '.repeat(Math.max(1, 42 - v.length)) + 'c = chi2 = ' + R(c.toFixed(4), 8), 'H0: sd = ' + this.cqNum(sd0) + ' '.repeat(Math.max(1, 39 - this.cqNum(sd0).length)) + 'Degrees of freedom = ' + R(df, 8), '', '    Ha: sd < ' + this.cqNum(sd0) + '                 Ha: sd != ' + this.cqNum(sd0) + '                   Ha: sd > ' + this.cqNum(sd0), ' Pr(C < c) = ' + lo.toFixed(4) + '         2*(C < c) = ' + Math.min(1, two).toFixed(4) + '           Pr(C > c) = ' + hi.toFixed(4)].join('\n'), 'var.test is two-sample; one sample: pchisq((n - 1) * var(x) / ' + sd0 + '^2, n - 1)'); return ok();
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
    this.cqPrint(s, [...head('Variance ratio test'), A.line, B.line, '---------+' + '-'.repeat(68), C.line, '-'.repeat(78), '    ' + ratio + ' '.repeat(Math.max(1, 62 - ratio.length)) + 'f = ' + R(f.toFixed(4), 8), 'H0: ratio = 1' + ' '.repeat(35) + 'Degrees of freedom = ' + R(d1 + ', ' + d2, 8), '', '    Ha: ratio < 1               Ha: ratio != 1                 Ha: ratio > 1', '  Pr(F < f) = ' + lo.toFixed(4) + '         2*Pr(F > f) = ' + Math.min(1, two).toFixed(4) + '           Pr(F > f) = ' + hi.toFixed(4)].join('\n'),
      O.by ? 'var.test(' + v + ' ~ ' + O.by + ', data = df)' : 'var.test(df$' + l1 + ', df$' + l2 + ')'); return ok();
  }
  // Shapiro–Wilk W (Royston 1992, as Stata's swilk and R's shapiro.test); V = (1 − W) relative to its median under normality
  cqSwilk(x) {
    const n = x.length; if (n < 4) return { err: 'needs at least 4 observations' }; if (n > 5000) return { err: 'more than 5,000 observations — too many for the Shapiro–Wilk approximation (Stata suggests sfrancia)' };
    x = x.slice().sort((a, b) => a - b); if (x[n - 1] - x[0] < 1e-19) return { err: 'all values are identical' };
    const poly = (c, v) => { let r = 0; for (let i = c.length - 1; i >= 0; i--) r = r * v + c[i]; return r; };
    const qn = p => this.cqInv(z => this.cqPhi(z), p, -40, 40, true), nn2 = Math.floor(n / 2), a = new Array(nn2 + 1).fill(0);
    const c1 = [0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056], c2 = [0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633];
    const m = [0]; let summ2 = 0; for (let i = 1; i <= nn2; i++) { m[i] = qn((i - 0.375) / (n + 0.25)); summ2 += m[i] * m[i]; }
    summ2 *= 2; const ssumm2 = Math.sqrt(summ2), rsn = 1 / Math.sqrt(n), a1 = poly(c1, rsn) - m[1] / ssumm2; let i1, fac;
    if (n > 5) { i1 = 3; const a2 = -m[2] / ssumm2 + poly(c2, rsn); fac = Math.sqrt((summ2 - 2 * m[1] * m[1] - 2 * m[2] * m[2]) / (1 - 2 * a1 * a1 - 2 * a2 * a2)); a[2] = a2; }
    else { i1 = 2; fac = Math.sqrt((summ2 - 2 * m[1] * m[1]) / (1 - 2 * a1 * a1)); }
    a[1] = a1; for (let i = i1; i <= nn2; i++) a[i] = -m[i] / fac;
    const mean = x.reduce((s, v) => s + v, 0) / n; let ss = 0; for (const v of x) ss += (v - mean) * (v - mean);
    let num = 0; for (let i = 1; i <= nn2; i++) num += a[i] * (x[n - i] - x[i - 1]);
    let w = num * num / ss; if (w > 1) w = 1;
    const y0 = Math.log(1 - w), ln = Math.log(n); let mu, sg, y = y0;
    if (n <= 11) { const gamma = poly([-2.273, 0.459], n); if (y >= gamma) return { n, w, v: NaN, z: Infinity, p: 1e-99 }; y = -Math.log(gamma - y); mu = poly([0.544, -0.39978, 0.025054, -6.714e-4], n); sg = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n)); }
    else { mu = poly([-1.5861, -0.31082, -0.083751, 0.0038915], ln); sg = Math.exp(poly([-0.4803, -0.082676, 0.0030302], ln)); }
    const z = (y - mu) / sg, p = 1 - this.cqPhi(z);
    return { n, w, v: Math.exp(y - mu), z, p };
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
    const bad = Object.keys(O).find(k => !/^(g|ge|gen|gene|gener|genera|generat|generate|pre|pref|prefi|prefix|l|la|lab|labe|label|copy|copyr|copyre|copyres|copyrest|t|te|tes|test)$/.test(k)); if (bad) return fail('option ' + bad + ' not allowed with recode');
    let ifs = ''; { let dep = 0, q = false; for (let i = 0; i < body.length; i++) { const ch = body[i]; if (ch === '"') q = !q; else if (q) continue; else if (ch === '(') dep++; else if (ch === ')') dep--; else if (!dep && /\sif\s/.test(body.slice(i - 1, i + 3)) && body.slice(i, i + 2) === 'if') { ifs = body.slice(i + 2).trim(); body = body.slice(0, i); break; } } }
    if (/\sin\s+-?\d/.test(' ' + body)) return fail('in ranges are not available with recode here — use if');
    // the variables, then the rules
    let vtxt = '', rules = [];
    const lex = t => { const out = []; String(t).replace(/"([^"]*)"|=|[^\s="]+/g, (m, qs) => { out.push(qs !== undefined ? { q: qs } : m); return ''; }); return out; };
    const ruleOf = toks => { const k = toks.indexOf('='); if (k < 1) return null; const lhs = toks.slice(0, k), rhs = toks.slice(k + 1); if (!rhs.length || typeof rhs[0] !== 'string') return null; const tv = rhs[0], lab = rhs[1] && rhs[1].q !== undefined ? rhs[1].q : null; if (rhs.length > (lab !== null ? 2 : 1)) return null;
      const to = /^\.[a-z]?$/.test(tv) ? NaN : Number(tv); if (!/^\.[a-z]?$/.test(tv) && !Number.isFinite(to)) return null;
      const items = []; for (const it of lhs) { if (typeof it !== 'string') return null; const w = it.toLowerCase();
        if (/^(else|\*)$/.test(w)) items.push({ k: 'else' }); else if (/^miss(i|in|ing)?$|^missing$/.test(w)) items.push({ k: 'miss' }); else if (/^nonmiss(i|in|ing)?$|^nonmissing$/.test(w)) items.push({ k: 'nonmiss' });
        else if (/^\.[a-z]?$/.test(w)) items.push({ k: 'miss' });
        else if (w.includes('/')) { const [a, b] = w.split('/'); const lo = a === 'min' ? -Infinity : Number(a), hi = b === 'max' ? Infinity : Number(b); if (Number.isNaN(lo) || Number.isNaN(hi) || a === '' || b === '') return null; items.push({ k: 'rng', lo, hi, a, b }); }
        else { const n = Number(w); if (!Number.isFinite(n) || w === '') return null; items.push({ k: 'num', v: n }); } }
      return { items, to, tv, lab }; };
    if (/\(/.test(body)) { const at = body.indexOf('('); vtxt = body.slice(0, at); const rest = body.slice(at); let m; const re = /\(([^()]*)\)/g, seen = [];
      while ((m = re.exec(rest))) { seen.push(m.index, m.index + m[0].length); const r = ruleOf(lex(m[1])); if (!r) return fail('recode: rule (' + m[1].trim() + ') is not understood — e.g. (1 2 = 1 "low") (3/max = 2)'); rules.push(r); }
      if (rest.replace(/\(([^()]*)\)/g, '').trim()) return fail('recode: put each rule in parentheses, e.g.  recode x (1/3 = 1) (4/5 = 2)'); }
    else { const tk = lex(body); let i = 0; const isRuleTok = t => typeof t !== 'string' || t === '=' || /^[\d.\-*\/]/.test(t) || /\//.test(t) || /^(min|max|else|miss(ing)?|nonmiss(ing)?)$/i.test(t) || (tk[tk.indexOf(t) + 1] === '=');
      while (i < tk.length && !isRuleTok(tk[i])) i++; vtxt = tk.slice(0, i).join(' ');
      let cur = []; for (let j = i; j < tk.length; j++) { cur.push(tk[j]); const k = cur.indexOf('='); if (k >= 0 && cur.length > k + 1) { const nx = tk[j + 1]; if (nx && typeof nx !== 'string' && cur.length === k + 2) continue; const r = ruleOf(cur); if (!r) return fail('recode: rule ' + cur.map(t => typeof t === 'string' ? t : '"' + t.q + '"').join(' ') + ' is not understood'); rules.push(r); cur = []; } }
      if (cur.length) return fail('recode: rule ' + cur.map(t => typeof t === 'string' ? t : '"' + t.q + '"').join(' ') + ' has no = new value'); }
    if (!rules.length) return fail('recode needs rules, e.g.  recode x (1/3 = 1) (4/5 = 2), generate(x3)');
    if (rules.some((r, k) => r.items.some(it => it.k === 'else') && (k !== rules.length - 1 || r.items.length > 1))) return fail('recode: else (or *) must be the last rule, alone on its side of =');
    const L = this.cxVarlist(vtxt.trim()); if (!vtxt.trim()) return fail('recode needs a variable'); if (L.bad.length) return fail('variable ' + L.bad[0] + ' not found'); const vars = L.vars;
    for (const v of vars) if (raw.cols[raw.names.indexOf(v)].k !== 'n') return fail(v + ' is text — recode works on numeric variables (use replace … if … for text)');
    const gen = O.generate || O.gen || O.g || O.gener || O.genera || O.generat || O.ge || O.gene || null, pre = O.prefix || O.pre || O.pref || O.prefi || null;
    if (gen === true || pre === true) return fail('generate() and prefix() need names');
    if (gen && pre) return fail('generate() and prefix() cannot be combined');
    const outs = gen ? String(gen).trim().split(/\s+/) : pre ? vars.map(v => pre + v) : vars.slice();
    if (outs.length !== vars.length) return fail('generate() needs one new name for each variable (' + vars.length + ')');
    if (gen || pre) for (const o of outs) { if (!/^[A-Za-z_]\w{0,31}$/.test(o)) return fail(o + ' invalid name'); if (raw.names.includes(o)) return fail('variable ' + o + ' already defined'); }
    if (rules.some(r => r.lab !== null) && !gen && !pre && vars.length > 1 && !O.label) return fail('labels in the rules need generate() or label() with several variables');
    let mk = null; if (ifs) { const r = this.stataCond(ifs); if (r.error) return fail('recode if: ' + r.error); mk = r.mask || null; if (!mk && this.cxMaskFor) { const c = this.stataConds(ifs); if (c.err) return fail(c.err); mk = this.cxMaskFor(c.conds); } }
    const fits = (it, x) => it.k === 'else' ? true : it.k === 'miss' ? Number.isNaN(x) : it.k === 'nonmiss' ? !Number.isNaN(x) : Number.isNaN(x) ? false : it.k === 'num' ? x === it.v : x >= it.lo && x <= it.hi;
    const copy = !!(O.copyrest || O.copy || O.copyr || O.copyre || O.copyres), msgs = [], rl = [];
    this.snap('recode ' + vars.join(' ')); this.clearMemo();
    vars.forEach((v, j) => { const i0 = raw.names.indexOf(v), src = Float64Array.from(raw.cols[i0].a, x => x == null ? NaN : x), out = new Float64Array(src.length); let ch = 0;
      for (let i = 0; i < src.length; i++) { const x = src[i]; if (mk && !mk[i]) { out[i] = gen || pre ? (copy ? x : NaN) : x; continue; } let y = x; for (const r of rules) if (r.items.some(it => fits(it, x))) { y = r.to; break; } out[i] = y; if (!(y === x || (Number.isNaN(y) && Number.isNaN(x)))) ch++; }
      const tgt = outs[j];
      if (gen || pre) this.addDerivedCol(tgt, { k: 'n', a: out }, 'RECODE of ' + v + (raw.labels[i0] ? ' (' + raw.labels[i0] + ')' : ''), 'gen');
      else { raw.cols[i0] = { k: 'n', a: out }; this.setState(st => ({ cols: st.cols.map((c, k) => k === i0 ? this._E.profileCol(raw, i0, st.autoScreen) : c) })); }
      const labs = rules.filter(r => r.lab !== null && Number.isFinite(r.to)); if (labs.length) { raw.vlabs = raw.vlabs || {}; const prev = !(gen || pre) && raw.vlabs[tgt] ? new Map(raw.vlabs[tgt]) : new Map(); labs.forEach(r => prev.set(r.to, r.lab)); raw.vlabs[tgt] = prev; }
      msgs.push(gen || pre ? '(' + this.fmtN(ch) + ' difference' + (ch === 1 ? '' : 's') + ' between ' + v + ' and ' + tgt + ')' : '(' + v + ': ' + this.fmtN(ch) + ' change' + (ch === 1 ? '' : 's') + ' made)');
      // R: the same rules, first fit wins, values no rule covers left as they are
      const xv = rcode(v), cond = it => it.k === 'else' ? 'TRUE' : it.k === 'miss' ? 'is.na(x)' : it.k === 'nonmiss' ? '!is.na(x)' : it.k === 'num' ? 'x %in% ' + it.v : it.lo === -Infinity && it.hi === Infinity ? '!is.na(x)' : it.lo === -Infinity ? 'x <= ' + it.hi : it.hi === Infinity ? 'x >= ' + it.lo : '(x >= ' + it.lo + ' & x <= ' + it.hi + ')';
      rl.push('x <- ' + xv + '; y <- ' + (gen || pre ? (mk ? (copy ? 'x' : 'ifelse(keep, x, NA)') : 'x') : 'x') + '; todo <- ' + (mk ? 'keep' : 'rep(TRUE, length(x))'), ...rules.map(r => 'i <- todo & (' + r.items.map(cond).join(' | ') + ') %in% TRUE; y[i] <- ' + (Number.isNaN(r.to) ? 'NA' : r.to) + '; todo <- todo & !i'), rcode(tgt) + ' <- y');
      if (labs.length) rl.push('# value labels: ' + labs.map(r => r.to + ' = "' + r.lab + '"').join(', ')); });
    if (mk) rl.unshift('keep <- with(df, ' + (this.rIf ? this.rIf(ifs) : ifs) + ') %in% TRUE');
    this.pushLog({ t: 'stata', stata: s, r: rl.join('\n'), tbl: msgs.join('\n'), res: '' });
    return ok(msgs.join(' '));
  }
  cqEgen(s, fail, ok) {
    const raw = this._raw, E = this._E;
    const m = s.match(/^egen\s+(?:(byte|int|long|float|double|str\d*)\s+)?([A-Za-z_]\w*)\s*=\s*([A-Za-z]\w*)\(([^)]*)\)\s*(?:if\s+([^,]+?))?\s*(?:,\s*(.*))?$/i);
    if (!m) return fail('egen: use  egen newvar = mean(x), by(group)   (mean sd sum total min max median count rank std pctile iqr group tag rowmean rowtotal rowmin rowmax rowmiss rownonmiss rowsd)');
    const gen = m[2], fn = m[3].toLowerCase(), arg = m[4].trim(), ifs = (m[5] || '').trim(), O = this.cxOpts(m[6] || '');
    if (!/^[A-Za-z_]\w{0,31}$/.test(gen)) return fail(gen + ' invalid name'); if (raw.names.includes(gen)) return fail('variable ' + gen + ' already defined');
    let conds = []; if (ifs) { const r = this.stataConds(ifs); if (r.err) return fail(r.err); conds = r.conds; }
    const mk = this.cxMaskFor(conds), n = raw.n, use = i => !mk || mk[i];
    const byL = O.by ? this.cxVarlist(String(O.by)) : { vars: [], bad: [] }; if (byL.bad.length) return fail('variable ' + byL.bad[0] + ' not found');
    const vl = t => { const L = this.cxVarlist(t); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); return L.vars; };
    // the argument: a variable or an expression of numeric variables
    const valsOf = ex => { const L = this.cxVarlist(ex); if (!L.bad.length && L.vars.length === 1) { const a = this.cxNum(L.vars[0], null); if (!a) throw new Error(L.vars[0] + ' is not numeric'); return a; } const r = this.evalExprAll(ex); if (r.error) throw new Error(r.error); return r.a; };
    // group index of each row (by() variables; one group without by())
    let gi = new Int32Array(n), ng = 1;
    if (byL.vars.length) { const cols = byL.vars.map(v => raw.cols[raw.names.indexOf(v)].a), map = new Map(); for (let i = 0; i < n; i++) { const k = JSON.stringify(cols.map(c => { const x = c[i]; return x == null || (typeof x === 'number' && !Number.isFinite(x)) ? null : x; })); if (!map.has(k)) map.set(k, map.size); gi[i] = map.get(k); } ng = map.size; }
    const out = new Float64Array(n).fill(NaN); let rcode = '';
    const perGroup = (a, f) => { const bins = Array.from({ length: ng }, () => []); for (let i = 0; i < n; i++) if (use(i) && Number.isFinite(a[i])) bins[gi[i]].push(a[i]); const val = bins.map(b => f(b)); for (let i = 0; i < n; i++) if (use(i)) out[i] = val[gi[i]]; };
    const pct = (b, p) => { if (!b.length) return NaN; const st = E.descNum(Float64Array.from(b), null); return this.cxPct(st, p); };
    const mean = b => b.length ? b.reduce((s, v) => s + v, 0) / b.length : NaN, sd = b => { if (b.length < 2) return NaN; const mu = mean(b); return Math.sqrt(b.reduce((s, v) => s + (v - mu) * (v - mu), 0) / (b.length - 1)); };
    const R = 'df$' + gen + ' <- ', by = byL.vars.length ? ', ' + (byL.vars.length === 1 ? 'df$' + byL.vars[0] : 'interaction(' + byL.vars.map(v => 'df$' + v).join(', ') + ')') : '';
    try {
      if (['mean', 'sd', 'sum', 'total', 'min', 'max', 'median', 'count', 'pctile', 'iqr', 'std', 'rank', 'mode', 'kurt', 'skew', 'mad', 'mdev'].includes(fn)) {
        if (!arg) return fail(fn + '() needs an argument'); const a = valsOf(arg);
        if (fn === 'mean') perGroup(a, mean); else if (fn === 'sd') perGroup(a, sd); else if (fn === 'sum' || fn === 'total') perGroup(a, b => b.reduce((s, v) => s + v, 0));
        else if (fn === 'min') perGroup(a, b => b.length ? Math.min(...b) : NaN); else if (fn === 'max') perGroup(a, b => b.length ? Math.max(...b) : NaN);
        else if (fn === 'median') perGroup(a, b => pct(b, 0.5)); else if (fn === 'count') perGroup(a, b => b.length);
        else if (fn === 'pctile') { const p = O.p !== undefined ? Number(O.p) : 50; if (!(p > 0 && p < 100)) return fail('p() takes a number between 0 and 100'); perGroup(a, b => pct(b, p / 100)); }
        else if (fn === 'iqr') perGroup(a, b => pct(b, 0.75) - pct(b, 0.25));
        else if (fn === 'std') { const mu = new Float64Array(ng), sdv = new Float64Array(ng), bins = Array.from({ length: ng }, () => []); for (let i = 0; i < n; i++) if (use(i) && Number.isFinite(a[i])) bins[gi[i]].push(a[i]); bins.forEach((b, k) => { mu[k] = mean(b); sdv[k] = sd(b); }); const M = O.mean !== undefined ? Number(O.mean) : 0, S = O.sd !== undefined ? Number(O.sd) : O.std !== undefined ? Number(O.std) : 1; for (let i = 0; i < n; i++) if (use(i) && Number.isFinite(a[i])) out[i] = M + S * (a[i] - mu[gi[i]]) / sdv[gi[i]]; }
        else if (fn === 'rank') { const bins = Array.from({ length: ng }, () => []); for (let i = 0; i < n; i++) if (use(i) && Number.isFinite(a[i])) bins[gi[i]].push(i); for (const b of bins) { const idx = b.slice().sort((p, q) => O.field ? a[q] - a[p] : a[p] - a[q]); for (let k = 0; k < idx.length;) { let j = k; while (j + 1 < idx.length && a[idx[j + 1]] === a[idx[k]]) j++; const r = O.field || O.track ? k + 1 : O.unique ? null : (k + j) / 2 + 1; for (let q = k; q <= j; q++) out[idx[q]] = r === null ? q + 1 : r; k = j + 1; } } }
        else return fail('egen ' + fn + '() is not available here');
        rcode = fn === 'rank' ? R + 'ave(df$' + arg + by + ', FUN = rank)' : fn === 'std' ? R + 'ave(df$' + arg + by + ', FUN = function(v) (v - mean(v, na.rm = TRUE)) / sd(v, na.rm = TRUE))' : R + 'ave(df$' + arg + by + ', FUN = function(v) ' + ({ mean: 'mean', sd: 'sd', sum: 'sum', total: 'sum', min: 'min', max: 'max', median: 'median', count: 'length', iqr: 'IQR' }[fn] === 'length' ? 'sum(!is.na(v))' : ({ mean: 'mean', sd: 'sd', sum: 'sum', total: 'sum', min: 'min', max: 'max', median: 'median', iqr: 'IQR' }[fn] || 'quantile') + '(v, na.rm = TRUE)') + ')';
        if (fn === 'count') { for (let i = 0; i < n; i++) if (use(i) && !Number.isFinite(out[i])) out[i] = 0; }
      } else if (fn === 'group' || fn === 'tag') {
        const vars = vl(arg); if (!vars.length) return fail(fn + '() needs a varlist'); const cols = vars.map(v => raw.cols[raw.names.indexOf(v)].a), key = i => cols.map(c => { const x = c[i]; return x == null || (typeof x === 'number' && !Number.isFinite(x)) ? null : x; });
        if (fn === 'group') { const groups = this.cqGroups(vars, mk), idx = new Map(groups.map((g, k) => [JSON.stringify(g), k + 1])); for (let i = 0; i < n; i++) { if (!use(i)) continue; const k = key(i); if (!O.missing && k.some(x => x == null)) continue; out[i] = idx.get(JSON.stringify(k)); } rcode = R + 'as.integer(interaction(' + vars.map(v => 'df$' + v).join(', ') + ', drop = TRUE, lex.order = TRUE))'; }
        else { const seen = new Set(); for (let i = 0; i < n; i++) { if (!use(i)) continue; const k = JSON.stringify(key(i)); out[i] = seen.has(k) ? 0 : 1; seen.add(k); } rcode = R + 'as.integer(!duplicated(df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]))'; }
      } else if (/^row(mean|total|min|max|miss|nonmiss|sd)$/.test(fn)) {
        const vars = vl(arg); if (!vars.length) return fail(fn + '() needs a varlist'); const cols = vars.map(v => { const a = this.cxNum(v, null); if (!a && !/miss/.test(fn)) throw new Error(v + ' is not numeric'); return a || Float64Array.from(raw.cols[raw.names.indexOf(v)].a, x => x == null || x === '' ? NaN : 0); });
        for (let i = 0; i < n; i++) { if (!use(i)) continue; const v = cols.map(c => c[i]).filter(Number.isFinite), k = v.length;
          out[i] = fn === 'rowmean' ? (k ? v.reduce((s, x) => s + x, 0) / k : NaN) : fn === 'rowtotal' ? v.reduce((s, x) => s + x, 0) : fn === 'rowmin' ? (k ? Math.min(...v) : NaN) : fn === 'rowmax' ? (k ? Math.max(...v) : NaN) : fn === 'rowmiss' ? cols.length - k : fn === 'rownonmiss' ? k : sd(v); }
        rcode = R + ({ rowmean: 'rowMeans', rowtotal: 'rowSums', rowmin: 'apply', rowmax: 'apply', rowmiss: 'rowSums(is.na', rownonmiss: 'rowSums(!is.na', rowsd: 'apply' }[fn]) + '(df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]' + (/miss/.test(fn) ? '))' : /min|max|sd/.test(fn) ? ', 1, ' + fn.slice(3) + ', na.rm = TRUE)' : ', na.rm = TRUE)');
      } else return fail('egen ' + fn + '() is not available here — mean sd sum total min max median count rank std pctile iqr group tag rowmean rowtotal rowmin rowmax rowmiss rownonmiss rowsd');
    } catch (e) { return fail(String(e.message || e)); }
    this.addDerivedCol(gen, { k: 'n', a: out }, '', 'gen'); this.clearMemo();
    const oP = this.obsPos(), miss = out.reduce((k, x, i) => k + ((!oP || oP.pos[i]) && !Number.isFinite(x) ? 1 : 0), 0);
    this.pushLog({ t: 'stata', stata: s, r: rcode, tbl: miss ? '(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)' : '', res: '' });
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
        const se = Math.sqrt(ph * (1 - ph) / n), z = (ph - p0) / Math.sqrt(p0 * (1 - p0) / n); this._cpR = { N: n, P: ph, z, p: pz(z) };
        const h0 = String(p0);   // build .132: Stata writes the hypothesized share with its leading zero (0.7)
        out.t = ['', 'One-sample test of proportion' + R('x: Number of obs = ' + R(this.fmtN(n), 8), 49), '-'.repeat(78), '             |       Mean   Std. err.                     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64),
          row('x', ph, se), '-'.repeat(78), '    p = proportion(x)' + R('z = ' + R(z.toFixed(4), 8), 57), 'H0: p = ' + h0, '', '     Ha: p < ' + h0 + '                 Ha: p != ' + h0 + '                   Ha: p > ' + h0, ...tails(z)].join('\n');
        return out('prop.test(' + Math.round(ph * n) + ', ' + n + ', p = ' + p0 + ', correct = FALSE)   # z = sqrt(X-squared); the Wald interval is p ± z·sqrt(p(1 − p)/n)');
      }
      if (x.length === 4) {
        const n1 = N(x[0], '1'), p1 = P(n1, x[1]), n2 = N(x[2], '2'), p2 = P(n2, x[3]), d = p1 - p2, pp = (p1 * n1 + p2 * n2) / (n1 + n2);
        const s1 = Math.sqrt(p1 * (1 - p1) / n1), s2 = Math.sqrt(p2 * (1 - p2) / n2), sd = Math.sqrt(s1 * s1 + s2 * s2), s0 = Math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2)), z = d / s0; this._cpR = { N_1: n1, N_2: n2, P_1: p1, P_2: p2, z, p: pz(z) };
        out.t = ['', 'Two-sample test of proportions' + R('x: Number of obs = ' + R(this.fmtN(n1), 8), 48), R('y: Number of obs = ' + R(this.fmtN(n2), 8), 78), '-'.repeat(78),
          '             |       Mean   Std. err.      z    P>|z|     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64), row('x', p1, s1), row('y', p2, s2), '-------------+' + '-'.repeat(64), row('diff', d, sd),
          '             |  under H0:' + R(G(s0), 11) + R(z.toFixed(2), 9) + R(pz(z).toFixed(3), 8), '-'.repeat(78), '        diff = prop(x) - prop(y)' + R('z = ' + R(z.toFixed(4), 8), 46), '    H0: diff = 0', '',
          '    Ha: diff < 0                 Ha: diff != 0                 Ha: diff > 0', ...tails(z)].join('\n');
        return out('prop.test(c(' + Math.round(p1 * n1) + ', ' + Math.round(p2 * n2) + '), c(' + n1 + ', ' + n2 + '), correct = FALSE)');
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
  // Stata's sign convention for eigenvectors and loadings: each column sums to a positive number
  cqSignCols(A) { const k = A[0] ? A[0].length : 0; for (let j = 0; j < k; j++) { let s = 0; for (const r of A) s += r[j]; if (s < 0) for (const r of A) r[j] = -r[j]; } return A; }
  cqG6(v) { if (!Number.isFinite(v)) return '.'; if (v === 0) return '0'; let t = Number(v.toPrecision(6)).toString(); if (/e/.test(t)) t = v.toExponential(5); return t.replace(/^(-?)0\./, '$1.'); }
  // the header block of factor / pca / rotate: the left lines, and the right lines from column 45 (or after the longest left line)
  cqMvHead(left, right) {
    const w = Math.max(44, ...left.map(l => l.length + 3)), out = [];
    for (let i = 0; i < Math.max(left.length, right.length); i++) { const l = left[i] || '', r = right[i]; out.push(r ? l.padEnd(w) + r[0].padEnd(17) + '=' + String(r[1]).padStart(10) : l); }
    return out.map(l => l.replace(/\s+$/, ''));
  }
  // a matrix table as factor / pca print them: Variable | columns | last column
  cqMvTable(rowNames, colNames, rows, last, fmt, blanks) {
    const R = (x, n) => String(x).padStart(n), out = [];
    // Stata's blocks: six columns to a block (a 79-character line); the last column (Uniqueness, Unexplained) goes
    // with the final block when it fits there, else in a block of its own
    const blocks = []; for (let c0 = 0; c0 < colNames.length; c0 += 6) blocks.push([c0, Math.min(colNames.length, c0 + 6)]);
    if (last && blocks.length && 14 + (blocks[blocks.length - 1][1] - blocks[blocks.length - 1][0]) * 10 - 1 + 14 > 79) blocks.push([colNames.length, colNames.length]);
    blocks.forEach(([c0, c1], bi) => {
      const cs = colNames.slice(c0, c1), final = bi === blocks.length - 1, withLast = last && final;
      const nc = cs.length, w = 14 + Math.max(0, nc * 10 - 1) + (withLast ? (nc ? 14 : 13) : 0), sep = nc ? ' |' : '';
      out.push('-'.repeat(w), R('Variable', 12) + ' |' + cs.map((c, j) => R(c, j ? 10 : 9)).join('') + (withLast ? sep + ' ' + last.name + ' ' : ' '), '-------------+' + '-'.repeat(Math.max(0, nc * 10 - 1)) + (withLast ? (nc ? '+' : '') + '-'.repeat(13) : ''));
      rowNames.forEach((nm, i) => out.push(R(this.abbr(nm, 12), 12) + ' |' + cs.map((c, j) => { const v = rows[i][c0 + j]; return R(blanks && Math.abs(v) < blanks ? '' : fmt(v), j ? 10 : 9); }).join('') + (withLast ? sep + R(last.fmt(last.vals[i]), last.name.length + 1) + ' ' : ' ')));
      out.push('-'.repeat(w)); if (!final) out.push('');
    });
    return out;
  }
  // ML factor analysis: the loadings that go with uniquenesses psi (the canonical solution), and the discrepancy F
  cqMlLoad(Rm, k, psi) {
    const LA = this._E.gmLib.la, sc = psi.map(v => 1 / Math.sqrt(v)), E = LA.eigenSym(Rm.map((r, i) => r.map((v, j) => sc[i] * v * sc[j])));
    return E.vectors.map((r, i) => r.slice(0, k).map((v, j) => v * Math.sqrt(Math.max(E.values[j] - 1, 0)) * Math.sqrt(psi[i])));
  }
  cqMlF(Rm, k, psi) { const LA = this._E.gmLib.la, sc = psi.map(v => 1 / Math.sqrt(v)), e = LA.eigenSym(Rm.map((r, i) => r.map((v, j) => sc[i] * v * sc[j]))).values.slice(k); return -(e.reduce((s, v) => s + Math.log(v) - v, 0) - k + Rm.length); }
  // psych's optimizer stops early (loadings off in the 4th decimal); BFGS on log(psi) to the optimum Stata reports
  cqMlPolish(Rm, k, psi0) {
    const p = psi0.length, F = x => this.cqMlF(Rm, k, x.map(Math.exp)), G = x => { const psi = x.map(Math.exp), L = this.cqMlLoad(Rm, k, psi); return psi.map((v, i) => ((L[i].reduce((s, q) => s + q * q, 0) + v - Rm[i][i]) / (v * v)) * v); };
    let x = psi0.map(v => Math.log(Math.min(1, Math.max(0.005, v)))), f = F(x), g = G(x), H = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => (i === j ? 1 : 0)));
    for (let it = 0; it < 500; it++) {
      const gn = Math.sqrt(g.reduce((s, v) => s + v * v, 0)); if (gn < 1e-12) break;
      const d = H.map(r => -r.reduce((s, v, j) => s + v * g[j], 0)); let a = 1, xn, fn;
      for (let ls = 0; ls < 60; ls++) { xn = x.map((v, i) => Math.min(0, Math.max(Math.log(0.005), v + a * d[i]))); fn = F(xn); if (fn <= f + 1e-4 * a * d.reduce((s, v, i) => s + v * g[i], 0)) break; a /= 2; }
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
    this._cpFaN = { vars, Rm, N, meth, MT, k, Ld: Ld.map(r => r.slice()), psi: psi.slice(), dfm, dfi, chiI, pI, ml, ev, evsum };
    const left = ['Factor analysis/correlation', '    Method: ' + MT, '    Rotation: (unrotated)'], right = [['Number of obs', this.fmtN(N)], ['Retained factors', k], ['Number of params', dfm]];
    if (ml) { left.push('', '    Log likelihood = ' + this.stataG(ml.ll)); right.push(['Schwarz\'s BIC', (-2 * ml.ll + Math.log(N) * dfm).toFixed(4).replace(/^(-?)0\./, '$1.')], ['(Akaike\'s) AIC', (-2 * ml.ll + 2 * dfm).toFixed(4).replace(/^(-?)0\./, '$1.')]); }
    const out = ['(obs=' + this.fmtN(N) + ')', '', ...this.cqMvHead(left, right), '', '-'.repeat(74), '      Factor |   Eigenvalue   Difference        Proportion   Cumulative', '-------------+' + '-'.repeat(60)];
    let cum = 0; ev.forEach((v, j) => { cum += v; out.push(R('Factor' + (j + 1), 12) + ' |' + R(v.toFixed(5), 13) + R(j + 1 < ev.length ? (v - ev[j + 1]).toFixed(5) : '.', 13) + R((v / evsum).toFixed(4), 18) + R((cum / evsum).toFixed(4), 13)); });
    out.push('-'.repeat(74), '    LR test: independent vs. saturated:  chi2(' + dfi + ') = ' + R(chiI.toFixed(2), 8) + ' Prob>chi2 = ' + pI.toFixed(4));
    if (ml) out.push('    LR test: ' + (k + ' factor' + (k === 1 ? '' : 's') + ' vs. saturated:').padStart(26) + '  chi2(' + ml.df1 + ') = ' + R(ml.chi1.toFixed(2), 8) + ' Prob>chi2 = ' + (Number.isFinite(ml.p1) ? ml.p1.toFixed(4) : '     .'));
    if (!k) { out.push('', 'note: no factors were retained (no eigenvalue is above the minimum)'); }
    else {
      out.push('', 'Factor loadings (pattern matrix) and unique variances', '');
      out.push(...this.cqMvTable(vars, Ld[0].map((_, j) => 'Factor' + (j + 1)), Ld, { name: 'Uniqueness', vals: psi, fmt: v => v.toFixed(4) }, v => v.toFixed(4), blanks));
      if (blanks) out.push('    (blanks represent abs(loading)<' + String(blanks).replace(/^0\./, '.') + ')');
    }
    if (heywood) out.push('Beware: solution is a Heywood case', '        (i.e., invalid or boundary values of uniqueness)');
    if (ml && heywood) out.push('note: test formally not valid because a Heywood case was encountered');
    this._cpR = { N, f: k, df_m: dfm, chi2_i: chiI, df_i: dfi, p_i: pI, evsum, ...(ml ? { ll: ml.ll, chi2_1: ml.chi1, df_1: ml.df1, aic: -2 * ml.ll + 2 * dfm, bic: -2 * ml.ll + Math.log(N) * dfm } : {}) };
    const rCode = 'psych::fa(df[, c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')], nfactors = ' + k + ', fm = "' + ({ pf: 'pa', pcf: 'pa', ipf: 'pa', ml: 'ml' }[meth]) + '", rotate = "none")  # Stata\'s ' + MT;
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
    const tot = F.ev.slice(0, k).reduce((s, v) => s + v, 0);
    const rotT = (oblique ? 'oblique ' : 'orthogonal ') + (crit === 'quartimin' ? 'quartimin' : crit) + ' (Kaiser ' + (kai ? 'on' : 'off') + ')';
    const left = ['Factor analysis/correlation', '    Method: ' + F.MT, '    Rotation: ' + rotT], right = [['Number of obs', this.fmtN(F.N)], ['Retained factors', F.k], ['Number of params', F.dfm]];
    const out = ['', ...this.cqMvHead(left, right), '', '-'.repeat(74)];
    if (!oblique) { out.push('      Factor |     Variance   Difference        Proportion   Cumulative', '-------------+' + '-'.repeat(60)); let cum = 0; V.forEach((v, j) => { cum += v; out.push(R('Factor' + (j + 1), 12) + ' |' + R(v.toFixed(5), 13) + R(j + 1 < V.length ? (v - V[j + 1]).toFixed(5) : '.', 13) + R((v / tot).toFixed(4), 18) + R((cum / tot).toFixed(4), 13)); }); }
    else { out.push('      Factor |     Variance   Proportion    Rotated factors are correlated', '-------------+' + '-'.repeat(60)); V.forEach((v, j) => out.push(R('Factor' + (j + 1), 12) + ' |' + R(v.toFixed(5), 13) + R((v / tot).toFixed(4), 13))); }
    out.push('-'.repeat(74), '    LR test: independent vs. saturated:  chi2(' + F.dfi + ') = ' + R(F.chiI.toFixed(2), 8) + ' Prob>chi2 = ' + F.pI.toFixed(4));
    if (F.ml) out.push('    LR test: ' + (F.k + ' factors vs. saturated:').padStart(26) + '  chi2(' + F.ml.df1 + ') = ' + R(F.ml.chi1.toFixed(2), 8) + ' Prob>chi2 = ' + (Number.isFinite(F.ml.p1) ? F.ml.p1.toFixed(4) : '     .'));
    const blanks = O.blanks !== undefined ? Number(O.blanks) : 0;
    out.push('', 'Rotated factor loadings (pattern matrix) and unique variances', '', ...this.cqMvTable(F.vars, Pm[0].map((_, j) => 'Factor' + (j + 1)), Pm, { name: 'Uniqueness', vals: F.psi, fmt: v => v.toFixed(4) }, v => v.toFixed(4), blanks));
    out.push('', 'Factor rotation matrix', '', ...this.cqMvTable(T.map((_, i) => 'Factor' + (i + 1)), T[0].map((_, j) => 'Factor' + (j + 1)), T, null, v => v.toFixed(4)).map(l => l.replace(/^    Variable/, '            ')));
    this._cpR = { r_f: k };
    this.pushLog({ t: 'stata', stata: body, r: '# rotation of the last factor solution (' + rotT + ')', tbl: out.join('\n'), res: '' }); this.setState({ mfCmdOk: '✓ rotate' });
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
    const out = ['', ...this.cqMvHead(left, right), '', '-'.repeat(74), '   Component |   Eigenvalue   Difference         Proportion   Cumulative', '-------------+' + '-'.repeat(60)];
    let cum = 0; E.values.forEach((v, j) => { cum += v; out.push(R('Comp' + (j + 1), 12) + ' |' + R(G6(v), 13) + R(j + 1 < p ? G6(v - E.values[j + 1]) : '.', 13) + R((v / tr).toFixed(4), 19) + R((cum / tr).toFixed(4), 13)); });
    out.push('-'.repeat(74), '', 'Principal components (eigenvectors)', '', ...this.cqMvTable(vars, V[0].map((_, j) => 'Comp' + (j + 1)), V, { name: 'Unexplained', vals: unexp, fmt: v => Math.abs(v) < 1e-10 ? '0' : G6(v) }, v => v.toFixed(4), O.blanks !== undefined ? Number(O.blanks) : 0));
    this._cpR = { N, f: k, trace: tr, rho };
    this.pushLog({ t: 'stata', stata: body, r: 'prcomp(df[, c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')], scale. = ' + (cov ? 'FALSE' : 'TRUE') + ')', tbl: out.join('\n'), res: '' }); this.setState({ mfCmdOk: '✓ pca' });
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
    let pex = 0; for (let k = 0; k <= Math.min(b, c); k++) pex += Math.exp(D.lchoose(b + c, k) - (b + c) * Math.LN2); pex = Math.min(1, 2 * pex);
    const p2 = (a + b) / N, p1 = (a + c) / N, Pd = p2 - p1, sPd = Math.sqrt((a + d) * (b + c) + 4 * b * c) / Math.pow(N, 1.5), hw = z * sPd + 1 / N;
    const Pr = p2 / p1, sLr = Math.sqrt((b + c) / ((a + b) * (a + c))), Pe = (b - c) / (b + d), sPe = Math.sqrt((b + c + d) * (b * c + b * d + c * d) - b * c * d) / ((b + d) ** 2);
    const psi = b / c, cp = (x, n2, lo) => { if (lo ? x === 0 : x === n2) return lo ? 0 : 1; return lo ? D.qbeta((1 - lvl / 100) / 2, x, n2 - x + 1) : D.qbeta(1 - (1 - lvl / 100) / 2, x + 1, n2 - x); };
    const pl = cp(b, b + c, true), pu = cp(b, b + c, false), orL = pl / (1 - pl), orU = pu < 1 ? pu / (1 - pu) : Infinity;
    const cell = v => R(this.fmtN(v), 10);
    const out = ['', '                 | Controls               |', 'Cases            |   Exposed   Unexposed  |      Total', '-----------------+------------------------+-----------',
      '         Exposed |' + cell(a) + R(this.fmtN(b), 12) + '  |' + R(this.fmtN(a + b), 11), '       Unexposed |' + cell(c) + R(this.fmtN(d), 12) + '  |' + R(this.fmtN(c + d), 11), '-----------------+------------------------+-----------',
      '           Total |' + cell(a + c) + R(this.fmtN(b + d), 12) + '  |' + R(this.fmtN(N), 11), '',
      'McNemar\'s chi2(1) = ' + R(Number.isFinite(chi2) ? chi2.toFixed(2) : '.', 9) + '    Prob > chi2 = ' + (Number.isFinite(pchi) ? pchi.toFixed(4) : '.'),
      'Exact McNemar significance probability       = ' + pex.toFixed(4), '', 'Proportion with factor',
      '        Cases'.padEnd(20) + R(G(p2), 9), '        Controls'.padEnd(20) + R(G(p1), 9) + '    [' + lvl + '% conf. interval]', ' '.repeat(20) + '---------    --------------------',
      '        difference'.padEnd(20) + R(G(Pd), 9) + R(G(Pd - hw), 13) + R(G(Pd + hw), 11),
      '        ratio'.padEnd(20) + R(G(Pr), 9) + R(G(Pr * Math.exp(-z * sLr)), 13) + R(G(Pr * Math.exp(z * sLr)), 11),
      '        rel. diff.'.padEnd(20) + R(G(Pe), 9) + R(G(Pe - z * sPe), 13) + R(G(Pe + z * sPe), 11), '',
      '        odds ratio'.padEnd(20) + R(G(psi), 9) + R(G(orL), 13) + R(Number.isFinite(orU) ? G(orU) : '.', 11) + '   (exact)'];
    this._cpR = { N, chi2, p_exact: pex, D_f: Pd, R_f: Pr, P_f: Pe, OR: psi, lb_D_f: Pd - hw, ub_D_f: Pd + hw, lb_OR: orL, ub_OR: orU };
    this.pushLog({ t: 'stata', stata: body, r: 'mcnemar.test(matrix(c(' + [a, c, b, d].join(', ') + '), 2), correct = FALSE)  # Stata reports chi2 without the continuity correction', tbl: out.join('\n'), res: '' });
    this.setState({ mfCmdOk: '✓ ' + (immediate ? 'mcci' : 'mcc') }); return true;
  }
  // build .142: estat bootstrap after bootstrap: the observed value, bias, bootstrap standard error and the intervals
  // asked for — bc (Stata's default), normal, percentile, bca or all — in Stata's layout. The replicates are drawn with
  // the calculator's random numbers, so the values differ from Stata's run with the same seed.
  cqEstatBoot(s) {
    const fail = msg => { this.setState({ mfCmdErr: msg, mfCmdOk: '' }); return true; }, A = this._asResult, R = (x, n) => String(x).padStart(n);
    if (!A || !A.packet || A.packet.id !== 'bootstrap' || !A.result) return fail('estat bootstrap works after bootstrap here — e.g.  bootstrap r(mean), reps(999) rseed(1729): summarize y');
    const ci = s.indexOf(','), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), bad = Object.keys(O).find(k => !['bc', 'bca', 'normal', 'percentile', 'all', 'noheader', 'nolegend'].includes(k));
    if (bad) return fail('estat bootstrap, ' + bad + ' is not available here');
    const T = (A.result.tables || []).find(t => t.title === 'Bootstrap estimate'), IV = (A.result.tables || []).find(t => t.title === 'Bootstrap intervals'); if (!T) return fail('the last bootstrap has no estimate');
    const [est, se, bias, , , reps] = T.rows[0], iv = {}; (IV ? IV.rows : [['percentile', T.rows[0][3], T.rows[0][4]]]).forEach(r => { iv[r[0]] = [r[1], r[2]]; });
    const want = O.all ? ['normal', 'percentile', 'bc', 'bca'] : ['normal', 'percentile', 'bc', 'bca'].filter(k => O[k]); if (!want.length) want.push('bc');
    const miss = want.find(k => !iv[k]); if (miss) return fail('estat bootstrap, ' + miss + ' is not available for this bootstrap (block resampling has the percentile interval only)');
    const tag = { normal: '(N)', percentile: '(P)', bc: '(BC)', bca: '(BCa)' }, key = { normal: 'N: Normal', percentile: 'P: Percentile', bc: 'BC: Bias-corrected', bca: 'BCa: Bias-corrected and accelerated' };
    const g8 = v => { let t = Number(v.toPrecision(8)).toString(); return t.replace(/^(-?)0\./, '$1.'); }, G = v => this.stataG(v), lvl = Math.round((1 - (A.packet.alpha ?? 0.05)) * 1000) / 10, B = this._cpBoot || { cmd: 'summarize', exp: 'r(mean)' };
    const out = [];
    if (!O.noheader) out.push('Bootstrap results'.padEnd(48) + 'Number of obs'.padEnd(18) + '=' + R(this.fmtN(A.result.analysisN || 0), 11), ' '.repeat(48) + 'Replications'.padEnd(18) + '=' + R(this.fmtN(reps), 11), '', '      Command: ' + B.cmd, '        _bs_1: ' + B.exp, '');
    out.push('-'.repeat(78), '             |    Observed               Bootstrap', '             | coefficient       Bias    std. err.  [' + lvl + '% conf. interval]', '-------------+----------------------------------------------------------------');
    want.forEach((k, i) => out.push((i ? R('', 12) + ' |' + R('', 12) + R('', 11) + R('', 12) : R('_bs_1', 12) + ' |' + R(g8(est), 12) + R(G(bias), 11) + R(g8(se), 12)) + R(G(iv[k][0]), 12) + R(G(iv[k][1]), 12) + R(tag[k], 6)));
    out.push('-'.repeat(78));
    if (!O.nolegend) { const ks = want.map(k => key[k]), w = Math.max(...ks.map(k => k.indexOf(':'))); ks.forEach((k, i) => out.push((i ? '     ' : 'Key: ') + ' '.repeat(w - k.indexOf(':')) + k)); }
    this.pushLog({ t: 'stata', stata: s, r: 'boot::boot.ci(bt, conf = ' + lvl / 100 + ', type = c(' + want.map(k => JSON.stringify({ normal: 'norm', percentile: 'perc', bc: 'bca', bca: 'bca' }[k])).join(', ') + '))', tbl: out.join('\n'), res: '' });
    this.setState({ mfCmdOk: '✓ estat bootstrap' }); return true;
  }
  // build .142: pwmean as Stata computes it — every comparison uses the pooled variance of the one-way model (MSE,
  // df = N − k), with Stata's mcompare() adjustments ([R] pwcompare, Methods and formulas). It ran Welch tests per
  // pair for bonferroni / noadjust (R's pairwise.t.test, pool.sd = FALSE) and printed R's tables.
  cqPwmean(body, fail) {
    const raw = this._raw, P = this.cxSplit(body), O = this.cxOpts(P.opt), T = P.toks, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v);
    const okO = ['over', 'mcompare', 'effects', 'cieffects', 'pveffects', 'cimeans', 'sort', 'level'], bad = Object.keys(O).find(k => !okO.includes(k));
    if (bad) return fail('pwmean, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was run.');
    if (T.length !== 1 || !O.over || O.over === true) return fail('pwmean: use  pwmean y, over(group) [mcompare(tukey) effects]');
    const ov = String(O.over).trim().split(/\s+/); if (ov.length !== 1) return fail('pwmean with more than one over() variable is not available here. Nothing was run.');
    let conds = []; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) return fail(r.err); conds = r.conds; }
    const y = this.cpVar(T[0]), g = this.cpVar(ov[0]); if (!raw.names.includes(y)) return fail('variable ' + T[0] + ' not found'); if (!raw.names.includes(g)) return fail('variable ' + ov[0] + ' not found');
    const mk = this.cxMaskFor(conds), a = this.cxNum(y, mk); if (!a) return fail(y + ' is not numeric');
    const mcs = String(O.mcompare && O.mcompare !== true ? O.mcompare : 'noadjust').toLowerCase().trim();
    const MC = /^noadj/.test(mcs) ? 'noadjust' : /^bon/.test(mcs) ? 'bonferroni' : /^sid/.test(mcs) ? 'sidak' : /^sch/.test(mcs) ? 'scheffe' : /^tuk/.test(mcs) ? 'tukey' : /^snk$/.test(mcs) ? 'snk' : /^dunc/.test(mcs) ? 'duncan' : /^dunn/.test(mcs) ? 'dunnett' : '';
    if (!MC) return fail('mcompare(' + mcs + ') is not a method pwmean knows: noadjust, bonferroni, sidak, scheffe, tukey, snk, duncan or dunnett');
    let lvl = 95; if (O.level !== undefined) { lvl = Number(O.level); if (!(lvl >= 10 && lvl <= 99.99)) return fail('level() takes a confidence level between 10 and 99.99'); } else { const al = Number(this.state.alphaSel); if (al > 0 && al < 1) lvl = Math.round((1 - al) * 10000) / 100; }
    const alpha = 1 - lvl / 100, D = this._E.gmLib.dist, MV = this._E.gmLib.mvt;
    const gc = raw.cols[raw.names.indexOf(g)].a, lev = this.cqGroups([g], mk).map(x => x[0]).filter(x => x != null), idx = new Map(lev.map((x, i) => [JSON.stringify(x), i]));
    const n = lev.map(() => 0), s1 = lev.map(() => 0);
    for (let i = 0; i < raw.n; i++) { if (!Number.isFinite(a[i])) continue; const x = gc[i]; if (x == null || x === '' || (typeof x === 'number' && !Number.isFinite(x))) continue; const j = idx.get(JSON.stringify(x)); if (j === undefined) continue; n[j]++; s1[j] += a[i]; }
    const keep = lev.map((_, j) => n[j] > 0), L = lev.filter((_, j) => keep[j]), N = n.filter((_, j) => keep[j]), M = s1.filter((_, j) => keep[j]).map((v, j) => v / N[j]), k = L.length, NT = N.reduce((s, v) => s + v, 0);
    if (k < 2) return fail('pwmean needs at least two groups with observations');
    let sse = 0; for (let i = 0; i < raw.n; i++) { if (!Number.isFinite(a[i])) continue; const x = gc[i]; if (x == null || x === '' || (typeof x === 'number' && !Number.isFinite(x))) continue; const j = idx.get(JSON.stringify(x)); if (j === undefined || !keep[j]) continue; const jj = L.indexOf(lev[j]); sse += (a[i] - M[jj]) ** 2; }
    const df = NT - k; if (df < 1) return fail('insufficient observations');
    const mse = sse / df, levLab = x => typeof x === 'number' ? this.cqValText(g, x) : String(x);
    // the comparisons: every pair (j vs i, i < j), or each level against the base level (Dunnett)
    const pairs = []; if (MC === 'dunnett') { for (let j = 1; j < k; j++) pairs.push([j, 0]); } else { for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) pairs.push([j, i]); }
    const m = pairs.length, rank = M.map((v, j) => j).sort((p, q) => M[p] - M[q]), pos = new Array(k); rank.forEach((j, r) => { pos[j] = r; });
    const tQ = p => D.qt(p, df), pT2 = t => 2 * D.pt(Math.abs(t), df, false);
    let dun = null; if (MC === 'dunnett') dun = MV.dunnettSetup(new Array(k - 1).fill(Math.SQRT1_2), df);
    const rows = pairs.map(([j, i]) => {
      const c = M[j] - M[i], se = Math.sqrt(mse * (1 / N[j] + 1 / N[i])), t = c / se, pu = pT2(t), r = Math.abs(pos[j] - pos[i]) - 1;
      let p, crit;
      if (MC === 'noadjust') { p = pu; crit = tQ(1 - alpha / 2); }
      else if (MC === 'bonferroni') { p = Math.min(1, m * pu); crit = tQ(1 - alpha / (2 * m)); }
      else if (MC === 'sidak') { p = Math.min(1, 1 - Math.pow(1 - pu, m)); crit = tQ(1 - (1 - Math.pow(1 - alpha, 1 / m)) / 2); }
      else if (MC === 'scheffe') { const d = k - 1; p = D.pf(t * t / d, d, df, false); crit = Math.sqrt(d * D.qf(1 - alpha, d, df)); }
      else if (MC === 'tukey') { p = D.ptukey(Math.abs(t) * Math.SQRT2, 1, k, df, false); crit = D.qtukey(1 - alpha, 1, k, df) / Math.SQRT2; }
      else if (MC === 'snk' || MC === 'duncan') { const ps = D.ptukey(Math.abs(t) * Math.SQRT2, 1, r + 2, df, false); if (MC === 'snk') { p = ps; crit = D.qtukey(1 - alpha, 1, r + 2, df) / Math.SQRT2; } else { p = 1 - Math.pow(1 - ps, 1 / (r + 1)); crit = D.qtukey(Math.pow(1 - alpha, r + 1), 1, r + 2, df) / Math.SQRT2; } }
      else { p = Math.min(1, Math.max(0, 1 - MV.pDunnett(dun, Math.abs(t)))); if (!dun.crit) dun.crit = MV.qDunnett(dun, 1 - alpha); crit = dun.crit; }
      return { j, i, c, se, t, p, lo: c - crit * se, hi: c + crit * se };
    });
    if (O.sort) rows.sort((p, q) => p.c - q.c);
    const ML = { noadjust: 'Unadjusted', bonferroni: 'Bonferroni', sidak: 'Sidak', scheffe: 'Scheffe', tukey: 'Tukey', snk: 'SNK', duncan: 'Duncan', dunnett: 'Dunnett' }[MC];
    const show = O.effects ? 'effects' : O.pveffects ? 'pv' : O.cimeans && !O.cieffects ? '' : 'ci', ylab = R(this.abbr(y, 12), 12), gl = R(this.abbr(g, 12), 12);
    const out = ['', 'Pairwise comparisons of means with equal variances', '', 'Over: ' + g];
    if (MC !== 'noadjust') out.push('', '---------------------------', '             |    Number of', '             |  comparisons', '-------------+-------------', gl + ' |' + R(this.fmtN(m), 13), '---------------------------');
    const cen = (s, w) => { const l = Math.max(0, Math.floor((w - s.length) / 2)); return (' '.repeat(l) + s).padEnd(w); };
    const ciH = '     [' + lvl + '% conf. interval]';
    // the table of means (cimeans): unadjusted intervals for each group mean
    if (O.cimeans) {
      const cm = tQ(1 - alpha / 2), w = 14 + 11 + 12 + 25, line = '-'.repeat(w - 1);
      out.push('', line, ('             |' + ' '.repeat(23) + '     ' + cen('Unadjusted', 20)).replace(/\s+$/, ''), ylab + ' |       Mean   Std. err.' + ciH, '-------------+' + '-'.repeat(w - 15), gl + ' |');
      L.forEach((x, j) => { const se = Math.sqrt(mse / N[j]); out.push(R(this.abbr(levLab(x), 11), 11) + '  |' + R(G(M[j]), 11) + R(G(se), 11) + R(G(M[j] - cm * se), 13) + R(G(M[j] + cm * se), 12)); });
      out.push(line);
    }
    if (show) {
      const wide = show === 'effects' ? 78 : show === 'ci' ? 63 : 53, line = '-'.repeat(wide);
      // the method's name over the p-values (ending under P>|t|) and centred over the interval
      let lab1 = '             |' + ' '.repeat(23);
      if (show !== 'ci') lab1 = lab1.padEnd(46 - Math.floor(ML.length / 2)) + ML;
      if (show !== 'pv') lab1 = lab1.padEnd(53 + (show === 'ci' ? -16 : 0)) + '     ' + cen(ML, 20);
      const head = ylab + ' |   Contrast   Std. err.' + (show !== 'ci' ? '      t    P>|t|' : '') + (show !== 'pv' ? ciH : '');
      out.push('', line, lab1.replace(/\s+$/, ''), head, '-------------+' + '-'.repeat(wide - 14), gl + ' |');
      for (const q of rows) {
        const A = this.abbr(levLab(L[q.j]), 11), B = this.abbr(levLab(L[q.i]), 11), one = A + ' vs ' + B;
        const nums = R(G(q.c), 11) + R(G(q.se), 11) + (show !== 'ci' ? R(Number.isFinite(q.t) ? q.t.toFixed(2) : '.', 9) + R(Number.isFinite(q.p) ? q.p.toFixed(3) : '.', 8) : '') + (show !== 'pv' ? R(G(q.lo), 13) + R(G(q.hi), 12) : '');
        if (one.length <= 11) out.push(R(one, 11) + '  |' + nums); else out.push(R(A, 11) + '  |', R('vs', 11) + '  |', R(B, 11) + '  |' + nums);
      }
      out.push(line);
    }
    // e(): Stata's pwmean results, so a later display or test can use them
    this._cpR = { N: NT, df_r: df, k: k, m: m };
    const rq = MC === 'tukey' ? 'TukeyHSD(aov(' + y + ' ~ factor(' + g + '), data = df)' + (lvl !== 95 ? ', conf.level = ' + lvl / 100 : '') + ')' : MC === 'noadjust' || MC === 'bonferroni' ? 'pairwise.t.test(df$' + y + ', factor(df$' + g + '), p.adjust.method = "' + (MC === 'noadjust' ? 'none' : 'bonferroni') + '", pool.sd = TRUE)' : '# ' + ML + ' comparisons of ' + y + ' over ' + g + ' (pooled variance, as Stata\'s pwmean)';
    this.pushLog({ t: 'stata', stata: body, r: rq, tbl: out.join('\n'), res: '' }); this.setState({ mfCmdOk: '✓ pwmean' });
    return true;
  }
  cqTests(body, v0, fail) {
    const raw = this._raw, P = this.cxSplit(body), O = this.cxOpts(P.opt), T = P.toks, R = (x, n) => String(x).padStart(n), G = v => this.stataG(v);
    let conds = []; if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) return fail(r.err); conds = r.conds; }
    const mk = this.cxMaskFor(conds), V = t => this.cpVar(t), num = v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is not numeric'); return a; };
    const sum = a => a.reduce((s, v) => s + v, 0), pz = z => 2 * (1 - this.cqPhi(Math.abs(z))), p4 = x => x.toFixed(4);
    const lab = (g, x) => typeof x === 'string' ? g + '=="' + x + '"' : g + '==' + this.cqNum(x);
    const print = (tbl, r) => { this.pushLog({ t: 'stata', stata: body, r, tbl, res: '' }); this.setState({ mfCmdOk: '✓ ' + v0 }); return true; };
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
        'H0: ' + y + '(' + hl(groups[0]) + ') = ' + y + '(' + hl(groups[1]) + ')', '         z = ' + z.toFixed(3), 'Prob > |z| = ' + p4(p), ...(Number.isFinite(pe) ? ['Exact prob = ' + p4(pe)] : [])].join('\n'),
        'wilcox.test(' + y + ' ~ ' + g + ', data = df, exact = FALSE, correct = FALSE)  # Stata: no continuity correction');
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
        ...varLines([['Unadjusted variance', vu], ['Adjustment for ties', ta], ['Adjustment for zeros', za]]), ' '.repeat(21) + '----------', ...varLines([['Adjusted variance', va]]), '', 'H0: ' + mm[1] + ' = ' + mm[2], '         z = ' + z.toFixed(3), 'Prob > |z| = ' + p4(p), ...(Number.isFinite(pe) ? ['Exact prob = ' + p4(pe)] : [])].join('\n'),
        isC ? 'wilcox.test(df$' + mm[1] + ', mu = ' + c + ', exact = FALSE, correct = FALSE)' : 'wilcox.test(df$' + mm[1] + ', df$' + mm[2] + ', paired = TRUE, exact = FALSE, correct = FALSE)  # R drops zero differences; Stata keeps them');
    }
    if (v0 === 'kwallis') {
      if (T.length !== 1 || !O.by) return fail('kwallis: use  kwallis y, by(group)');
      const y = V(T[0]), g = V(O.by), a = num(y), gc = raw.cols[raw.names.indexOf(g)].a, groups = this.cqGroups([g], mk).filter(x => x[0] != null), xs = [], gi = [];
      for (let i = 0; i < raw.n; i++) { if (!Number.isFinite(a[i])) continue; const j = groups.findIndex(x => x[0] === gc[i]); if (j >= 0) { xs.push(a[i]); gi.push(j); } }
      const n = xs.length, k = groups.length; if (k < 2) return fail('only one group found');
      const { r, ties } = this.cqRank(xs), Rs = new Array(k).fill(0), ns = new Array(k).fill(0); r.forEach((v, i) => { Rs[gi[i]] += v; ns[gi[i]]++; });
      const H = 12 / (n * (n + 1)) * Rs.reduce((s, v, j) => s + v * v / ns[j], 0) - 3 * (n + 1), Ht = H / (1 - ties / (n * n * n - n)), df = k - 1, E = this._E;
      const p = E.pChi2(H, df), pt = E.pChi2(Ht, df);
      this._cpR = { df, chi2: H, chi2_adj: Ht };
      const labs = groups.map(x => this.abbr(this.cqValText(g, x[0]), 20)), w1 = Math.max(g.length, ...labs.map(l => l.length)), w2 = Math.max(3, ...ns.map(v => this.fmtN(v).length)), w3 = Math.max(8, ...Rs.map(v => v.toFixed(2).length));
      const line = '  +' + '-'.repeat(w1 + 2) + '-' + '-'.repeat(w2 + 2) + '-' + '-'.repeat(w3 + 2) + '+', mid = '  |' + '-'.repeat(w1 + 2) + '+' + '-'.repeat(w2 + 2) + '+' + '-'.repeat(w3 + 2) + '|';
      return print(['', 'Kruskal–Wallis equality-of-populations rank test', '', line, '  | ' + R(g, w1) + ' | ' + R('Obs', w2) + ' | ' + R('Rank sum', w3) + ' |', mid, ...labs.map((l, j) => '  | ' + R(l, w1) + ' | ' + R(this.fmtN(ns[j]), w2) + ' | ' + R(Rs[j].toFixed(2), w3) + ' |'), line, '',
        'chi2(' + df + ') = ' + R(H.toFixed(3), 9), 'Prob = ' + R(p4(p), 11), '', 'chi2(' + df + ') with ties = ' + R(Ht.toFixed(3), 9), 'Prob = ' + R(p4(pt), 11)].join('\n'),
        'kruskal.test(' + y + ' ~ ' + g + ', data = df)  # = the "with ties" line');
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
      const clLines = (d, ind) => [ind + 'Number of clusters = ' + R(this.fmtN(d.k), 13), ind + 'Avg. cluster size = ' + R(d.m.toFixed(2), 14), ind + 'CV cluster size    = ' + R(d.cv.toFixed(4), 13), ind + 'Intraclass corr.   = ' + R(rho.toFixed(4), 13)];
      if (O.by) {
        if (T.length !== 1) return fail('prtest: use  prtest y, by(group)'); const y = V(T[0]), g = V(O.by), { groups, out } = twoGroups(g, num(y));
        if (out.some(x => x.some(v => v !== 0 && v !== 1))) return fail(y + ' is not a 0/1 variable');
        const [a1, a2] = out, n1 = a1.length, n2 = a2.length, p1 = sum(a1) / n1, p2 = sum(a2) / n2, d = p1 - p2, pp = (sum(a1) + sum(a2)) / (n1 + n2);
        const gc = raw.cols[raw.names.indexOf(g)].a, inG = j => i => (!mk || mk[i]) && Number.isFinite(yAll[i]) && gc[i] === groups[j], D1 = DE(inG(0)), D2 = DE(inG(1));
        const s1 = Math.sqrt(p1 * (1 - p1) / n1 * D1.D), s2 = Math.sqrt(p2 * (1 - p2) / n2 * D2.D), sd = Math.sqrt(s1 * s1 + s2 * s2), s0 = Math.sqrt(pp * (1 - pp) * (D1.D / n1 + D2.D / n2)), z = d / s0;
        this._cpR = { N_1: n1, N_2: n2, P_1: p1, P_2: p2, z, p: pz(z) };
        const l1 = this.cqValText(g, groups[0]), l2 = this.cqValText(g, groups[1]), row = (l, m, s) => R(this.abbr(l, 12), 12) + ' |' + R(G(m), 11) + R(G(s), 11) + ' '.repeat(22) + R(G(m - z0 * s), 11) + R(G(m + z0 * s), 12);
        const head2 = clA ? ['', 'Two-sample test of proportions', 'Cluster variable: ' + clV, ('Group: ' + this.abbr(l1, 12)).padEnd(52) + 'Group: ' + this.abbr(l2, 12), ...[['Number of obs      = ' + R(this.fmtN(n1), 14), 'Number of obs      = ' + R(this.fmtN(n2), 13)], ...clLines(D1, '').map((x, i) => [x, clLines(D2, '')[i]])].map(([a, b]) => ('  ' + a).padEnd(54) + b), '-'.repeat(78)]
          : ['', 'Two-sample test of proportions' + R(this.abbr(l1, 12) + ': Number of obs = ' + R(this.fmtN(n1), 8), 48), R(this.abbr(l2, 12) + ': Number of obs = ' + R(this.fmtN(n2), 8), 78), '-'.repeat(78)];
        return print([...head2,
          '       Group |       Mean   Std. err.      z    P>|z|     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64), row(l1, p1, s1), row(l2, p2, s2), '-------------+' + '-'.repeat(64), row('diff', d, sd),
          '             |  under H0:' + R(G(s0), 11) + R(z.toFixed(2), 8) + R(pz(z).toFixed(3), 8), '-'.repeat(78), '        diff = prop(' + l1 + ') - prop(' + l2 + ')' + R('z = ' + R(z.toFixed(4), 8), Math.max(12, 74 - 23 - l1.length - l2.length)), '    H0: diff = 0', '',
          '    Ha: diff < 0                 Ha: diff != 0                 Ha: diff > 0', ...tails(z, ['']).slice(2)].join('\n'), 'prop.test(table(df$' + g + ', df$' + y + ')[, 2:1], correct = FALSE)');
      }
      const mm = T.join(' ').match(/^(\S+)\s*==\s*(\d*\.?\d+)$/); if (!mm) return fail('prtest: use  prtest y == 0.5   or   prtest y, by(group)');
      const y = V(mm[1]), p0 = Number(mm[2]); if (!(p0 > 0 && p0 < 1)) return fail('the hypothesized proportion must be between 0 and 1');
      const x = Array.from(num(y)).filter(Number.isFinite); if (x.some(v => v !== 0 && v !== 1)) return fail(y + ' is not a 0/1 variable'); const n = x.length; if (!n) return fail('no observations');
      const D0 = DE(i => (!mk || mk[i]) && Number.isFinite(yAll[i])), ph = sum(x) / n, se = Math.sqrt(ph * (1 - ph) / n * D0.D), z = (ph - p0) / Math.sqrt(p0 * (1 - p0) / n * D0.D);
      this._cpR = { N: n, P: ph, z, p: pz(z) };
      const head1 = clA ? ['', 'One-sample test of proportion'.padEnd(56) + 'Number of obs      = ' + R(this.fmtN(n), 12), ('Cluster variable: ' + clV).padEnd(56) + clLines(D0, '')[0].replace(/ {13}$/, '').replace(/= +/, '= ').replace(/= (\S+)$/, (_, v) => '= ' + R(v, 12)), ...clLines(D0, '').slice(1).map(x => ' '.repeat(56) + x.replace(/= +(\S+)$/, (_, v) => '= ' + R(v, 12))), '-'.repeat(78)]
        : ['', 'One-sample test of proportion' + R('Number of obs      = ' + R(this.fmtN(n), 9), 49), '-'.repeat(78)];
      return print([...head1, '    Variable |       Mean   Std. err.                     [' + lvl + '% conf. interval]', '-------------+' + '-'.repeat(64),
        R(this.abbr(y, 12), 12) + ' |' + R(G(ph), 11) + R(G(se), 11) + ' '.repeat(22) + R(G(ph - z0 * se), 11) + R(G(ph + z0 * se), 12), '-'.repeat(78), '    p = proportion(' + y + ')' + R('z = ' + R(z.toFixed(4), 8), 61 - y.length), 'H0: p = ' + this.cqNum(p0), '',
        '     Ha: p < ' + this.cqNum(p0) + '                 Ha: p != ' + this.cqNum(p0) + '                   Ha: p > ' + this.cqNum(p0), ...tails(z, ['']).slice(2)].join('\n'), 'prop.test(sum(df$' + y + ', na.rm = TRUE), sum(!is.na(df$' + y + ')), p = ' + p0 + ', correct = FALSE)');
    }
    if (v0 === 'bitest') {
      const mm = T.join(' ').match(/^(\S+)\s*==\s*(\d*\.?\d+)$/); if (!mm) return fail('bitest: use  bitest y == 0.5');
      const y = V(mm[1]), p0 = Number(mm[2]); if (!(p0 > 0 && p0 < 1)) return fail('the hypothesized probability must be between 0 and 1');
      const x = Array.from(num(y)).filter(Number.isFinite); if (x.some(v => v !== 0 && v !== 1)) return fail(y + ' is not a 0/1 variable'); const n = x.length, k = sum(x); if (!n) return fail('no observations');
      const r = this.cqBinom(n, k, p0); this._cpR = { N: n, k, p_l: r.lo, p_u: r.hi, p: r.two };
      const L = this.cqBiText(this.abbr(y, 12), n, k, p0, r, O.detail);
      return print(L.join('\n'), 'binom.test(sum(df$' + y + ', na.rm = TRUE), sum(!is.na(df$' + y + ')), p = ' + p0 + ')');
    }
    return false;
  }
  // build .111: a weight that came from a typed svyset applies to svy: commands only, as in Stata; other analyses run
  // unweighted (the weight comes back with the next command). A weight chosen in Settings still applies everywhere.
  cqSvyScope(text) {
    if (this._cqSvyRerun) { this._cqSvyRerun = false; return false; }
    const S = this.state, s = String(text || '').trim().replace(/^[.>]\s*/, '');
    if (!S.weightVar || S.weightVar !== this._svysetW || /^svy/i.test(s)) return false;
    if (!/^(su|sum|summ|summa|summar|summari|summariz|summarize|mean|ta|tab|tabu|tabul|tabula|tabulat|tabulate|tab1|tab2|tabstat|table|pwcorr|cor|corr|correlate|ttest|oneway|anova|regress|reg|logit|logistic|ologit|oprobit|poisson|histogram|hist|graph|gr|scatter|twoway|tw|line|kdensity|ci|proportion|prop|spearman|sdtest|swilk)\b|^(summary|table|lm|glm|aov|t\.test|cor\.test|cor|hist|plot|boxplot|barplot)\s*\(/i.test(s)) return false;
    this._cxW = { prev: S.weightVar, prevAuto: S.weightAuto, val: '' }; this.clearMemo(); this._cxQuiet = true;
    this.setState({ weightVar: '', weightAuto: false }, () => { this._cxQuiet = false; this._cqSvyRerun = true; try { this.runCmdLine(text); } finally { this._cqSvyRerun = false; }
      // build .117: the svyset weight comes back at once after a command that only prints (summarize, mean, tabstat,
      // ci, proportion, count); after one that fills a tab (regress, tabulate, a graph) it comes back when you leave
      // that tab or type the next command, so the menus never stay unweighted without saying so
      const A = { prev: S.weightVar, prevAuto: S.weightAuto }, printOnly = /^(su|sum|summ|summa|summar|summari|summariz|summarize|mean|tabstat|ci|proportion|prop|count)\b/i.test(s);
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
      const code = (v, L) => { const vl = raw.vlabs && raw.vlabs[v]; if (vl) for (const [k, t] of vl) if (String(t) === String(L)) return k; return L; };
      for (const pr of C.bp) { if (pr.name === want.x || pr.name === want.by) continue;
        if (pr.kind === 'num') { let t = 0; rows.forEach(i => { t += pr.a[i]; }); at.push([pr.name, t / rows.length]); }
        else for (const L of pr.levels) { let k = 0; rows.forEach(i => { if (pr.a[i] === L) k++; }); at.push([code(pr.name, L) + '.' + pr.name, k / rows.length]); } }
      if (at.length && rows.length) { const wN = Math.max(...at.map(a2 => a2[0].length)); at.forEach((a2, k) => out.push((k ? '    ' : 'At: ') + a2[0].padEnd(wN) + ' = ' + G(a2[1]) + ' (mean)')); } }
    const body = [];
    if (mg.xCat) {
      body.push(R(this.abbr(want.by ? want.x + '#' + want.by : want.x, 12), 12) + ' |');
      // Stata's order: the first factor's levels outermost (Male#1, Male#2, … Female#1)
      const nx = Math.max(0, ...mg.series.map(s => s.pts.length));
      for (let i = 0; i < nx; i++) for (const s of mg.series) { const q = s.pts[i]; if (q) body.push(row(want.by ? q.x + '#' + s.label : q.x, q)); }
    } else {
      const legend = []; let k = 0;
      for (const s of mg.series) for (const q of s.pts) { k++; legend.push(R(k + '._at: ', 9) + want.x + ' = ' + G(q.x) + (want.by ? ', ' + want.by + ' = ' + s.label : '')); body.push(row(k, q)); }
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
      const ci = s.indexOf(','), o = ci >= 0 ? this.cxOpts(s.slice(ci + 1)) : {};
      // build .133: a histogram's height follows its option; density is Stata's default
      if (k === 'hist') { const bn = o.bin || o.bins, has = (...a) => Object.keys(o).some(q => a.some(([full, min]) => full.startsWith(q) && q.length >= min)), key = (full, min) => Object.keys(o).find(q => full.startsWith(q) && q.length >= min); p.bins = bn && bn !== true ? String(bn) : ''; p.stat = has(['percent', 4]) ? 'percent' : has(['frequency', 4]) ? 'count' : has(['fraction', 4]) ? 'fraction' : 'density'; if (o.by) note = 'note: by() is not drawn as separate panels here — the histogram uses every row; for groups use  graph box ' + x + ', over(' + String(o.by).trim() + ')';
        // build .146: Stata's bars: continuous unless discrete (its default number of bars, or bin() / width() from start()),
        // and the normal and kernel density curves over them (normal, kdensity)
        const wk = key('width', 1), sk = key('start', 2); p.width = wk && o[wk] !== true ? String(o[wk]).trim() : ''; p.start = sk && o[sk] !== true ? String(o[sk]).trim() : ''; p.discrete = has(['discrete', 4]) ? 'yes' : 'no';
        const nrm = has(['normal', 4]), kd = has(['kdensity', 5]); p.curve = nrm && kd ? 'both' : nrm ? 'normal' : kd ? 'kdensity' : ''; }
      if (k === 'bar') { p.horizontal = /^gr(?:aph)?\s+hbar\b/i.test(s) ? 'yes' : 'no'; p.barSort = /\bsort\s*\(/i.test(s) ? (/\bdesc/i.test(s) ? 'desc' : 'asc') : 'none';   // build .133: graph bar is vertical, in code order, as typed
        const m = s.match(/^gr(?:aph)?\s+h?bar\s+(?:\(\s*(\w+)\s*\)\s*)?([A-Za-z_]\w*)?/i), yv = m && m[2] ? (this.cxVarlist(m[2]).vars[0] || null) : null;
        if (yv) { const st = (m[1] || 'mean').toLowerCase(); p.y = yv; p.stat = st === 'sum' ? 'sum' : st === 'count' ? 'count' : st === 'percent' ? 'percent' : 'mean'; if (!['mean', 'sum', 'count', 'percent'].includes(st)) note = 'note: (' + st + ') is drawn as the mean here'; } else p.stat = m && m[1] && m[1].toLowerCase() === 'count' ? 'count' : 'percent';   // build .142: (count) with no variable drew percentages
        { const mv = s.match(/^gr(?:aph)?\s+h?bar\s+(?:\(\s*\w+\s*\)\s*)?([^,]*)/i), vl = mv ? mv[1].replace(/\s+(if|in)\s.*$/i, '').replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(Boolean) : [];
          const stk = s.includes(',') && /\bstack\b/i.test(s.slice(s.indexOf(',') + 1));
          if (vl.length > 1) note = (note ? note + '\n' : '') + 'note: one variable is drawn here (' + vl[0] + '); ' + vl.slice(1).join(' ') + (stk ? ' and stack' : '') + (vl.length > 2 || stk ? ' are' : ' is') + ' left out'; } }
      // build .142: options these charts cannot draw say so (they were accepted without a word)
      { const hasO = (full, min) => Object.keys(o).some(q => full.startsWith(q) && q.length >= min), add = t => { note = note ? note + '\n' + t : t; };
        if ((k === 'scatter' || k === 'scatterplain') && o.by) add('note: by() is not drawn as separate panels here — the scatter uses every row'); }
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
    this.pushLog({ t: 'stata', stata: body, r: 'binom.test(' + k + ', ' + n + ', p = ' + p0 + ')', tbl: this.cqBiText(null, n, k, p0, r, O.detail).join('\n'), res: '' }); this.setState({ mfCmdOk: '✓ bitesti' }); return true;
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
