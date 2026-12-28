  // GM26 diagnostics begin
  // ---- build .130: regression diagnostics. The math is in src/diagnostics.mjs (engine: dgInfluence, dgHettest …).
  // Console: estat hettest / szroeter / ovtest / imtest; predict's influence statistics (cooksd, leverage, rstandard,
  // rstudent, dfbeta(), dfits, covratio, welsch, stdr); dfbeta; linktest; estimates store / restore / dir / drop /
  // clear; lrtest; rvfplot, rvpplot, lvr2plot, avplot, avplots (they open Regression → 6 · Checks → Influence).
  // Regression page: the Breusch–Pagan, RESET and influence checks of step 6 and the Influence panel (dgPanel).
  dgRun(s, w0) {
    if (w0 === 'estat') { const m = s.match(/^estat\s+(\w+)/i), sub = m ? m[1].toLowerCase() : ''; if (/^(hettest|szroeter|ovtest|imtest)$/.test(sub)) return this.dgEstat(s, sub); if (sub === 'hett' || sub === 'het') return this.dgEstat(s, 'hettest'); return false; }
    if (w0 === 'predict') return this.dgPredict(s);
    if (w0 === 'dfbeta') return this.dgDfbeta(s);
    if (w0 === 'linktest') return this.dgLinktest(s);
    if (/^est(i(m(a(t(e(s)?)?)?)?)?)?$/.test(w0)) return this.dgEstimates(s);
    if (w0 === 'lrtest') return this.dgLrtest(s);
    if (/^(rvfplot|rvpplot|lvr2plot|avplot|avplots)$/.test(w0)) return this.dgPlotCmd(s, w0);
    return false;
  }
  // the design of a fitted linear model: the rows of e(sample), the kept columns (constant included), y
  // o.weights: keep analytic weights (D.w, scaled to sum to the rows) instead of refusing a weighted model
  // build .159: frequency weights are always kept (D.w as they are, D.fw): each row is that many rows
  dgDesign(e, what, o = {}) {
    if (!e || e.minimal) throw new Error(what + ' needs a model fitted with regress first');
    if (e.cmd !== 'regress') throw new Error(what + ' is available after regress here (the last model is ' + e.cmd + '). Nothing was run.');
    if (e.svy) throw new Error(what + ' is not available after svy estimation. Nothing was run.');
    const fw = !!e.w && e.wtype === 'fweight'; if (e.w && !fw && !(o.weights && e.wtype === 'aweight')) throw new Error(o.wmsg || (what + ' after a weighted regression is not available here. Nothing was run.'));
    const js = e.cols.map((c, j) => j).filter(j => !e.cols[j].omit && e.cols[j].parts), cons = js.findIndex(j => !e.cols[j].parts.length);
    const yA = e.y || this.ceNumA(e.depvar), rows = [], X = [], y = [];
    // each column's value in row i, as ceColVal, with the variables read once (fast on large data)
    const cols = js.map(j => { const c = e.cols[j]; if (!c.parts.length) return null; return c.parts.map(p => p.f ? { f: true, a: this.ceFac(p.v).a, code: p.code } : { f: false, a: this.ceNumA(p.v) }); });
    const val = (ps, i) => { if (!ps) return 1; let x = 1; for (const p of ps) { if (p.f) { const v = p.a[i]; if (!this.ceOk(v)) return NaN; if (v !== p.code) return 0; } else { const v = p.a[i]; if (!Number.isFinite(v)) return NaN; x *= v; } } return x; };
    const k = js.length;
    for (let i = 0; i < e.sample.length; i++) {
      if (!e.sample[i] || !Number.isFinite(yA[i])) continue;
      const x = new Float64Array(k); let ok = true; for (let a = 0; a < k; a++) { const v = val(cols[a], i); if (!Number.isFinite(v)) { ok = false; break; } x[a] = v; } if (!ok) continue;
      rows.push(i); X.push(x); y.push(yA[i]);
    }
    if ((fw ? e.N : rows.length) <= js.length + 1) throw new Error(what + ': too few observations');
    let w = null; if (e.w) { let sw = 0; for (const i of rows) sw += e.w[i]; w = Float64Array.from(rows, i => fw ? e.w[i] : e.w[i] * rows.length / sw); }
    return { e, js, cons, rows, X, y: Float64Array.from(y), w, fw };
  }
  // the influence statistics of e, kept while e is the same model
  dgInf(e, what) { if (this._dgInf && this._dgInf.e === e) return this._dgInf; const D = this.dgDesign(e, what), I = this._E.dgInfluence(D.X, D.y, { dfbeta: true, w: D.w }); this._dgInf = { e, D, I }; return this._dgInf; }
  // a column of e by Stata name (weight, 1.foreign, 1.foreign#c.mpg) or by variable (foreign → its one indicator)
  dgCol(e, D, t) {
    const at = D.js.findIndex(j => e.cols[j].name === t); if (at >= 0) return at;
    const v = this.cxVarFind(t); if (!v) return -1;
    const hits = D.js.map((j, q) => q).filter(q => { const c = e.cols[D.js[q]]; return c.parts.length === 1 && c.parts[0].v === v; });
    return hits.length === 1 ? hits[0] : -1;
  }
  // the label lines of a table of model columns, as Stata lays out factor variables (foreign / Foreign; foreign# /
  // c.mpg / Foreign): items [{ q (index into D.js), right (the rest of the line) }]
  dgVarRows(e, D, items) {
    const R = (x, n) => String(x).padStart(n), out = [];
    // a label line with its bar: a name too long for 12 characters splits at #, the # against the bar (     foreign#|)
    const lab12 = t => { t = String(t); if (t.length <= 12) return [R(t, 12) + ' |']; if (t.includes('#')) { const ps = t.split('#'); return ps.map((q, i) => i < ps.length - 1 ? R(this.abbr(q, 12) + '#', 13) + '|' : R(this.abbr(q, 12), 12) + ' |'); } return [R(this.abbr(t, 12), 12) + ' |']; };
    const key = c => c.term || c.parts.map(p => (p.f ? 'i.' : 'c.') + p.v).join('#');
    let i = 0;
    while (i < items.length) {
      const c0 = e.cols[D.js[items[i].q]];
      if (!c0.parts.some(p => p.f)) { const L = lab12(this.ceColLab(c0)[0]); L.slice(0, -1).forEach(l => out.push(l)); out.push(L[L.length - 1] + items[i].right); i++; continue; }
      const gk = key(c0), grp = []; while (i < items.length && key(e.cols[D.js[items[i].q]]) === gk) grp.push(items[i++]);
      const inB = e.cols.filter(c => c.parts && c.parts.length && key(c) === gk).length, lone = c0.parts.length === 1 && grp.length === 1;
      const plain = lone && (() => { const p = c0.parts[0]; return typeof p.code !== 'number' || this.ceLevLab(p.v, p.code) === String(p.code); })();
      if (c0.parts.length === 1 && (inB === 1 || (lone && plain))) { out.push(R(this.abbr(c0.name.replace(/^(\d+)o?\./, '$1.'), 12), 12) + ' |' + grp[0].right); continue; }
      lab12(this.ceColLab(c0)[0]).forEach(l => out.push(l));
      grp.forEach(it => out.push(R(String(this.ceColLab(e.cols[D.js[it.q]])[1]).slice(0, 10), 11) + '  |' + it.right));
    }
    return out;
  }
  // "    chi2(1) =   6.50" / "Prob > chi2 = 0.0108": labels aligned on the right
  dgKV(pairs) { const w = Math.max(...pairs.map(p => p[0].length)); return pairs.map(([k, v]) => k.padStart(w) + ' = ' + v); }
  dgP(p) { return Number.isFinite(p) ? p.toFixed(4) : '.'; }
  dgMtestName(o) { if (o === undefined) return null; const t = String(o === true ? '' : o).trim().toLowerCase(); if (!t || /^no/.test(t)) return 'noadjust'; if (/^b/.test(t)) return 'bonferroni'; if (/^h/.test(t)) return 'holm'; if (/^s/.test(t)) return 'sidak'; throw new Error('mtest(' + t + '): the adjustments are bonferroni, holm, sidak and noadjust'); }
  dgAdjName(mt) { return { bonferroni: 'Bonferroni', holm: 'Holm', sidak: 'Šidák', noadjust: 'Unadjusted' }[mt]; }
  dgRobust(e) { return /^(robust|cluster|hc[123]?)$/.test(String(e.vce || '')) || e.vcetype === 'Robust'; }
  dgTitle(e) { return e.title0 !== undefined ? e.title0 : e.title || { regress: 'Linear regression', logit: 'Logistic regression', logistic: 'Logistic regression', probit: 'Probit regression', poisson: 'Poisson regression', nbreg: 'Negative binomial regression', ologit: 'Ordered logistic regression', oprobit: 'Ordered probit regression', glm: 'Generalized linear models' }[e.cmd] || ''; }
  // the number of columns of Stata's e(b): the Regression page's model lists an interaction's cells without its base
  // cells, which e(b) has (0b.foreign#co.mpg)
  dgNpar(e) {
    let k = (e.cols || []).length; const C = this._rgCtx;
    if (e.src === 'reg' && C && C.bp && C.ixIdx) for (const [ai, bi] of C.ixIdx) { const A = C.bp[ai], B = C.bp[bi], L = v => v.kind === 'cat' ? v.levels.length : 1, L1 = v => v.kind === 'cat' ? v.levels.length - 1 : 1; k += L(A) * L(B) - L1(A) * L1(B); }
    return k;
  }

  // ---------- estat hettest / szroeter / ovtest / imtest ----------
  dgEstat(s, sub) {
    const e = this.ceE(m => this.ceFail(m)); if (!e) return true;
    let body = s.replace(/^estat\s+\w+\s*/i, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const O = this.cxOpts(opt), toks = body.trim().split(/\s+/).filter(Boolean);
    const okO = { hettest: ['rhs', 'normal', 'iid', 'fstat', 'mtest'], szroeter: ['rhs', 'mtest'], ovtest: ['rhs'], imtest: ['white', 'preserve'] }[sub];
    const bad = Object.keys(O).find(k => !okO.includes(k)); if (bad) return this.ceFail('estat ' + sub + ', ' + bad + ' is not available here. Nothing was run.');
    // as Stata 19: the heteroskedasticity tests are refused after robust or clustered standard errors (ovtest runs);
    // with analytic weights hettest and ovtest run (weighted), imtest is refused
    if (sub !== 'ovtest' && this.dgRobust(e)) return this.ceFail(sub + ' not appropriate after estimation using robust or clustered VCE');
    if (e.w) { if (sub === 'imtest') return this.ceFail('imtest does not support weights'); if (sub === 'szroeter') return this.ceFail('estat szroeter after a weighted regression is not available here. Nothing was run.'); if (sub === 'hettest' && e.wtype !== 'fweight' && (O.iid !== undefined || O.fstat !== undefined)) return this.ceFail('estat hettest, ' + (O.iid !== undefined ? 'iid' : 'fstat') + ' after a weighted regression is not available here. Nothing was run.'); }
    let D, I;
    try {
      if (e.w) { D = this.dgDesign(e, 'estat ' + sub, { weights: true }); const f = this._E.dgLs(D.X, D.y, null, D.w); if (f.cols.length !== D.X[0].length) throw new Error('the design is collinear'); const fit = Float64Array.from(D.X, r => r.reduce((t, v, a) => t + v * f.b[a], 0)); I = { fit, e: Float64Array.from(D.y, (y, i) => y - fit[i]) }; }
      else ({ D, I } = this.dgInf(e, 'estat ' + sub));
    } catch (er) { return this.ceFail(String(er.message || er)); }
    const E = this._E, dep = e.depvar, line38 = '-'.repeat(38), sep38 = '-------------+------------------------', R = (x, w) => String(x).padStart(w);
    const foot = mt => mt === 'noadjust' ? '* Unadjusted p-values' : '* ' + this.dgAdjName(mt) + '-adjusted p-values';
    // the variables named: model columns (weight, 1.foreign) or variables of the data
    const pick = () => toks.map(t => { const q = this.dgCol(e, D, t); if (q >= 0) return { name: t, q, a: D.X.map(r => r[q]) }; const v = this.cxVarFind(t); if (!v) throw new Error('variable ' + t + ' not found'); const a0 = this.ceNumA(v), a = D.rows.map(i => a0[i]); if (a.some(x => !Number.isFinite(x))) throw new Error(v + ' has missing values in the estimation sample'); return { name: v, q: -1, a }; });
    const rhs = () => D.js.map((j, q) => q).filter(q => q !== D.cons).map(q => ({ q, a: D.X.map(r => r[q]) }));
    // a table of one test per variable, with Stata's factor-variable labels
    const varTable = (vars, cells) => { const lines = []; let run = []; const flush = () => { if (run.length) lines.push(...this.dgVarRows(e, D, run)); run = []; };
      vars.forEach((v, k) => { if (v.q >= 0) run.push({ q: v.q, right: cells[k] }); else { flush(); lines.push(R(this.abbr(v.name, 12), 12) + ' |' + cells[k]); } }); flush(); return lines; };
    try {
      if (sub === 'hettest') {
        if ([O.normal, O.iid, O.fstat].filter(v => v !== undefined).length > 1) throw new Error('only one of normal, iid and fstat may be specified');
        if (O.rhs !== undefined && toks.length) throw new Error('varlist and rhs may not be combined');
        const mode = O.iid !== undefined ? 'iid' : O.fstat !== undefined ? 'fstat' : 'normal', mt = this.dgMtestName(O.mtest);
        const vars = O.rhs !== undefined ? rhs() : toks.length ? pick() : null;
        const Z = vars ? D.rows.map((_, i) => vars.map(v => v.a[i])) : D.rows.map((_, i) => [I.fit[i]]);
        const all = E.dgHettest(I.e, Z, { mode, w: D.w }), val = r => mode === 'fstat' ? r.F : r.chi2;
        const head = ['', 'Breusch–Pagan/Cook–Weisberg test for heteroskedasticity ', 'Assumption: ' + (mode === 'normal' ? 'Normal error terms' : 'i.i.d. error terms')];
        let out;
        if (mt && vars && vars.length > 1) {
          const one = vars.map(v => E.dgHettest(I.e, D.rows.map((_, i) => [v.a[i]]), { mode, w: D.w })), adj = E.dgMtest(one.map(r => r.p), mt), star = '*';
          const lines = varTable(vars, one.map((r, k) => R(val(r).toFixed(2), 10) + R(r.df, 5) + R(this.dgP(adj[k]), 9) + star));
          out = [...head, 'H0: Constant variance', '', line38, '    Variable |      ' + (mode === 'fstat' ? '   F' : 'chi2') + '   df        p', sep38, ...lines, sep38, 'Simultaneous |' + R(val(all).toFixed(2), 10) + R(all.df, 5) + R(this.dgP(all.p), 9), line38];
          out.push(foot(mt));
        } else {
          head.push(vars ? 'Variable' + (vars.length > 1 ? 's' : '') + ': ' + (O.rhs !== undefined ? 'All independent variables' : vars.map(v => v.name).join(' ')) : 'Variable: Fitted values of ' + dep);
          out = [...head, '', 'H0: Constant variance', '', ...(mode === 'fstat' ? this.dgKV([['F(' + all.df + ', ' + all.df_r + ')', all.F.toFixed(2).padStart(6)], ['Prob > F', this.dgP(all.p)]]) : this.dgKV([['chi2(' + all.df + ')', all.chi2.toFixed(2).padStart(6)], ['Prob > chi2', this.dgP(all.p)]]))];
        }
        const rr = this.crHettest(e, D, vars, mode, mt);
        return this.ceDone(s, out.join('\n'), rr, 'Breusch–Pagan ' + (mode === 'fstat' ? 'F ' : 'chi2 ') + val(all).toFixed(2) + ', p ' + this.dgP(all.p));
      }
      if (sub === 'szroeter') {
        if (O.rhs === undefined && !toks.length) throw new Error('estat szroeter needs a varlist or the rhs option');
        if (O.rhs !== undefined && toks.length) throw new Error('varlist and rhs may not be combined');
        const mt = this.dgMtestName(O.mtest) || 'noadjust', vars = O.rhs !== undefined ? rhs() : pick();
        const one = vars.map(v => E.dgSzroeter(I.e, v.a)), adj = E.dgMtest(one.map(r => r.p), mt), star = '*';
        const lines = varTable(vars, one.map((r, k) => R(Number.isFinite(r.chi2) ? r.chi2.toFixed(2) : '.', 10) + R(1, 5) + R(this.dgP(adj[k]), 9) + (Number.isFinite(adj[k]) ? star : '')));
        const out = ['', "Szroeter's test for homoskedasticity", '', 'H0: Variance constant', 'Ha: Variance monotonic in variables', '', line38, '    Variable |      chi2   df        p', sep38, ...lines, line38];
        out.push(foot(mt));
        return this.ceDone(s, out.join('\n'), this.crSzroeter(e, D, vars, mt), "Szroeter's test");
      }
      if (sub === 'ovtest') {
        const r = E.dgOvtest(D.X, D.y, I.fit, { rhs: O.rhs !== undefined, cons: D.cons, w: D.w, fw: D.fw });
        const out = ['', 'Ramsey RESET test for omitted variables', 'Omitted: Powers of ' + (O.rhs !== undefined ? 'independent variables' : 'fitted values of ' + dep), '', 'H0: Model has no omitted variables', '', ...this.dgKV([['F(' + r.df + ', ' + r.df_r + ')', r.F.toFixed(2).padStart(6)], ['Prob > F', this.dgP(r.p)]])];
        return this.ceDone(s, out.join('\n'), this.crOvtest(e, D, O.rhs !== undefined), 'RESET F ' + r.F.toFixed(2) + ', p ' + this.dgP(r.p));
      }
      const r = E.dgImtest(D.X, I.e, D.cons), L50 = '-'.repeat(50), S50 = '---------------------+----------------------------';
      const row = (lab, c) => R(lab, 20) + ' |' + R(c.chi2.toFixed(2), 11) + R(c.df, 7) + R(this.dgP(c.p), 10), out = [''];
      if (O.white !== undefined) out.push("White's test", 'H0: Homoskedasticity', 'Ha: Unrestricted heteroskedasticity', '', ...this.dgKV([['chi2(' + r.white.df + ')', r.white.chi2.toFixed(2).padStart(6)], ['Prob > chi2', this.dgP(r.white.p)]]), '');
      out.push("Cameron & Trivedi's decomposition of IM-test", '', L50, '              Source |       chi2     df         p', S50, row('Heteroskedasticity', r.het), row('Skewness', r.skew), row('Kurtosis', r.kurt), S50, row('Total', r.total), L50);
      return this.ceDone(s, out.join('\n'), this.crImtest(e, D, O.white !== undefined), 'IM test chi2 ' + r.total.chi2.toFixed(2) + ', p ' + this.dgP(r.total.p));
    } catch (er) { return this.ceFail(String(er.message || er)); }
  }

  // ---------- predict, cooksd / leverage / rstandard / rstudent / dfbeta() / dfits / covratio / welsch / stdr ----------
  dgPredict(s) {
    let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const O = this.cxOpts(opt), ST = { cooksd: 'cooksd', cooks: 'cooksd', leverage: 'leverage', lev: 'leverage', hat: 'leverage', rstandard: 'rstandard', rsta: 'rstandard', rstudent: 'rstudent', rstu: 'rstudent', dfbeta: 'dfbeta', dfits: 'dfits', covratio: 'covratio', welsch: 'welsch', stdr: 'stdr' };
    const mine = Object.keys(O).filter(k => ST[k]); if (!mine.length) return false;
    if (Object.keys(O).length > 1) return this.ceFail('only one statistic may be specified (' + Object.keys(O).join(', ') + ')');
    const st = ST[mine[0]], e = this.ceE(m => this.ceFail(m)); if (!e) return true;
    const inm = this.ceInMask(body); if (inm) body = body.replace(inm.text, ' ');
    let ifs = ''; { const m = body.match(/\s+if\s+(.+)$/); if (m) { ifs = m[1]; body = body.slice(0, m.index); } }
    const toks = body.trim().split(/\s+/).filter(Boolean); let typ = 'float'; if (/^(double|float|long|int|byte)$/i.test(toks[0] || '')) typ = toks.shift().toLowerCase();
    if (toks.length !== 1) return this.ceFail(toks.length ? 'predict creates one variable at a time here: predict ' + toks[0] + ', ' + mine[0] : 'predict needs a new variable name, e.g.  predict cd, cooksd');
    const nm = toks[0]; if (!/^[A-Za-z_]\w{0,31}$/.test(nm)) return this.ceFail(nm + ' is not a valid variable name'); if (this._raw.names.includes(nm)) return this.ceFail('variable ' + nm + ' already defined');
    // as Stata 19: refused after robust standard errors; with weights only leverage runs in Stata (not here yet)
    if (e.cmd === 'regress' && this.dgRobust(e)) return this.ceFail('option ' + mine[0] + ' not allowed after robust estimation');
    if (e.cmd === 'regress' && e.w && e.wtype !== 'fweight') return this.ceFail(st === 'leverage' ? 'predict, ' + mine[0] + ' after a weighted regression is not available here yet. Nothing was run.' : 'not possible with weighted data');
    let F; try { F = this.dgInf(e, 'predict, ' + st); } catch (er) { return this.ceFail(String(er.message || er)); }
    const { D, I } = F; let src, lab, q = -1;
    if (st === 'dfbeta') { const t = String(O.dfbeta === true ? '' : O.dfbeta).trim(); if (!t) return this.ceFail('dfbeta() needs the coefficient, e.g.  predict dfw, dfbeta(weight)'); q = this.dgCol(e, D, t); if (q < 0 || q === D.cons) return this.ceFail(t + ' is not a coefficient of the model'); src = I.dfbeta(q); lab = 'Dfbeta ' + e.cols[D.js[q]].name; }
    else { src = st === 'leverage' ? I.h : I[st]; lab = { cooksd: "Cook's D", leverage: 'Leverage', rstandard: 'Standardized residuals', rstudent: 'Studentized residuals', dfits: 'Dfits', covratio: 'Covratio', welsch: 'Welsch distance', stdr: 'S.E. of residual' }[st]; }
    let mk; try { mk = this.ceIfMask(ifs, e); } catch (er) { return this.ceFail(String(er.message || er)); } if (inm) for (let i = 0; i < mk.length; i++) mk[i] &= inm.mk[i];
    const N = this._raw.n, a = new Float64Array(N); a.fill(NaN); D.rows.forEach((i, r) => { if (mk[i]) a[i] = src[r]; });
    let miss = 0; for (const i of this.exRows()) if (!Number.isFinite(a[i])) miss++;   // build .154: the rows drop if took out are not counted
    this.addDerivedCol(nm, { k: 'n', a }, lab, 'gen'); this.clearMemo(); if (this.cqSetType) this.cqSetType(nm, typ);   // build .154: a float unless a type is typed
    const rr = { cooksd: 'cooks.distance(m)', leverage: 'hatvalues(m)', rstandard: 'rstandard(m)', rstudent: 'rstudent(m)', dfits: 'dffits(m)', covratio: 'covratio(m)', welsch: 'dffits(m) * sqrt((nobs(m) - 1) / (1 - hatvalues(m)))', stdr: 'sigma(m) * sqrt(1 - hatvalues(m))', dfbeta: q >= 0 ? 'dfbetas(m)[, ' + JSON.stringify((this.crM(e) || { names: [] }).names[D.js[q]] || e.cols[D.js[q]].name) + ']' : '' }[st];
    return this.ceDone(s, miss ? '(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)' : '', this.crPut(nm, rr, this.crCond(ifs, inm), e.fwx), 'predict ' + nm + ', ' + st);
  }
  // dfbeta [varlist] [, stub(name)]: one DFBETA variable per coefficient
  dgDfbeta(s) {
    const e = this.ceE(m => this.ceFail(m)); if (!e) return true;
    let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const O = this.cxOpts(opt), bad = Object.keys(O).find(k => k !== 'stub'); if (bad) return this.ceFail('dfbeta, ' + bad + ' is not available here');
    if (e.cmd === 'regress' && this.dgRobust(e)) return this.ceFail('option dfbeta not allowed after robust estimation');
    if (e.cmd === 'regress' && e.w && e.wtype !== 'fweight') return this.ceFail('not possible with weighted data');
    let F; try { F = this.dgInf(e, 'dfbeta'); } catch (er) { return this.ceFail(String(er.message || er)); }
    const { D, I } = F, stub = O.stub !== undefined ? String(O.stub).trim() : '_dfbeta_', toks = body.trim().split(/\s+/).filter(Boolean);
    if (!/^[A-Za-z_]\w{0,28}$/.test(stub)) return this.ceFail('stub(' + stub + ') is not a valid name');
    let qs = D.js.map((j, q) => q).filter(q => q !== D.cons);
    if (toks.length) { qs = []; for (const t of toks) { const q = this.dgCol(e, D, t); if (q < 0 || q === D.cons) return this.ceFail(t + ' is not a coefficient of the model'); qs.push(q); } }
    let k0 = 1; const taken = new Set(this._raw.names), names = [];
    for (let k = 0; k < qs.length; k++) { while (taken.has(stub + k0)) k0++; names.push(stub + k0); taken.add(stub + k0); k0++; }
    const N = this._raw.n, lines = ['Generating DFBETA variables ...', ''];
    qs.forEach((q, k) => { const src = I.dfbeta(q), a = new Float64Array(N); a.fill(NaN); D.rows.forEach((i, r) => { a[i] = src[r]; }); const lab = 'DFBETA ' + e.cols[D.js[q]].name; this.addDerivedCol(names[k], { k: 'n', a }, lab, 'gen'); if (this.cqSetType) this.cqSetType(names[k], 'float'); lines.push(names[k].padStart(13) + ': ' + lab); });
    this.clearMemo();
    return this.ceDone(s, lines.join('\n'), 'D <- dfbetas(m)' + (e.fwx ? '; D <- D[rownames(D) %in% rownames(df), , drop = FALSE]   # the first of the repeated rows' : '') + '\n' + qs.map((q, k) => 'df[rownames(D), ' + JSON.stringify(names[k]) + '] <- D[, ' + JSON.stringify((this.crM(e) || { names: [] }).names[D.js[q]] || e.cols[D.js[q]].name) + ']').join('; '), 'dfbeta · ' + names.length + ' variable' + (names.length === 1 ? '' : 's'));
  }

  // ---------- linktest: the model refitted on its prediction and the prediction squared ----------
  dgLinktest(s) {
    const e = this.ceE(m => this.ceFail(m)); if (!e) return true;
    const cmd = e.cmd; if (!['regress', 'logit', 'logistic', 'probit', 'poisson', 'cloglog'].includes(cmd)) return this.ceFail('linktest after ' + cmd + ' is not available here (it is after regress, logit, logistic, probit, cloglog and poisson). Nothing was run.');
    if (e.svy) return this.ceFail('linktest is not available after svy estimation. Nothing was run.');
    if (e.offset) return this.ceFail('linktest after a model with an offset or exposure is not available here. Nothing was run.');
    let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const inm = this.ceInMask(body); if (inm) body = body.replace(inm.text, ' ');
    let ifs = ''; { const m = body.match(/(?:^|\s+)if\s+(.+)$/); if (m) { ifs = m[1]; body = body.slice(0, m.index); } }
    if (body.trim()) return this.ceFail('linktest takes no variables: type  linktest  after the model');
    let wexp = ''; if (e.w) { const wv = e.src === 'reg' ? this.state.weightVar : (this._ceSp && this._ceSp.wv); if (!wv) return this.ceFail('linktest after this weighted model is not available here. Nothing was run.'); wexp = ' [' + ({ aweight: 'aw', pweight: 'pw', fweight: 'fw', iweight: 'iw' }[e.wtype] || 'aw') + '=' + wv + ']'; }
    let mk; try { mk = this.ceIfMask(ifs, e); } catch (er) { return this.ceFail(String(er.message || er)); } if (inm) for (let i = 0; i < mk.length; i++) mk[i] &= inm.mk[i];
    const N = this._raw.n, hat = new Float64Array(N), sq = new Float64Array(N); hat.fill(NaN); sq.fill(NaN);
    for (let i = 0; i < N; i++) { if (!e.sample[i] || !mk[i]) continue; const v = this.ceXb(e, i); if (Number.isFinite(v)) { hat[i] = v; sq[i] = v * v; } }
    const fit = cmd + ' ' + e.depvar + ' _hat _hatsq' + wexp + (opt.trim() ? ', ' + opt.trim() : '');
    // _hat and _hatsq exist for the fit only, as in Stata (no variables are added to the data)
    const own = k => Object.prototype.hasOwnProperty.call(this, k), keep = { find: own('cxVarFind') ? this.cxVarFind : null, num: own('ceNumA') ? this.ceNumA : null }, f0 = this.cxVarFind, n0 = this.ceNumA, self = this;
    this.cxVarFind = function (v) { return v === '_hat' || v === '_hatsq' ? v : f0.call(self, v); };
    this.ceNumA = function (v) { return v === '_hat' ? hat : v === '_hatsq' ? sq : n0.call(self, v); };
    // as Stata 19, the model's own results are current again afterwards (estat ic after linktest describes the model)
    const prev = { E: this._ceE, L: this._ceLast, Sp: this._ceSp }, done = this.ceDone, cond = this.crCond(ifs, inm); this.ceDone = function (a, b, r, d) { return done.call(self, a, b, self.crLink(e, r, cond), d); };
    try { const sp = this.ceSpecOf(fit); this._ceSp = sp; this._dgInf = null; return cmd === 'regress' ? this.ceFitLS(s, sp) : this.ceFitML(s, sp, cmd); }
    catch (er) { return this.ceFail(String(er.message || er)); }
    finally { delete this.ceDone; if (keep.find) this.cxVarFind = keep.find; else delete this.cxVarFind; if (keep.num) this.ceNumA = keep.num; else delete this.ceNumA; this._ceE = prev.E; this._ceLast = prev.L; this._ceSp = prev.Sp; this._dgInf = null; }
  }

  // ---------- estimates store / restore / dir / drop / clear ----------
  // build .155: a stored model that is not there: which ones are, or how to store one
  dgNoEst(k) { const E0 = this._dgEst; return 'estimation result ' + k + ' not found' + (E0 && E0.size ? '\n(stored: ' + [...E0.keys()].join(', ') + ')' : '\n(store a model with  estimates store ' + k + '  after fitting it)'); }
  dgEstimates(s) {
    const m = s.match(/^\w+\s+(\w+)\s*(.*)$/); if (!m) return this.ceFail('estimates store name · estimates restore name · estimates dir · estimates drop name · estimates clear');
    const sub = m[1].toLowerCase(), rest = m[2].trim(), E0 = this._dgEst || (this._dgEst = new Map());
    if (/^sto(r(e)?)?$/.test(sub)) {
      const name = rest.replace(/,.*$/, '').trim(); if (!/^[A-Za-z_]\w{0,26}$/.test(name)) return this.ceFail(name ? name + ' is not a valid name' : 'estimates store needs a name, e.g.  estimates store full');
      const e = this.ceE(mm => this.ceFail(mm)); if (!e) return true;
      E0.delete(name); E0.set(name, { e, npar: this.dgNpar(e) });
      return this.ceDone(s, '', this.crStore(e, name), '');
    }
    if (/^res(t(o(r(e)?)?)?)?$/.test(sub)) {
      const name = rest.trim(), it = E0.get(name); if (!it) return this.ceFail(this.dgNoEst(name));
      this._ceE = it.e; this._ceLast = { kind: 'ce', cmd: it.e.cmd }; this._dgInf = null;
      return this.ceDone(s, '(results ' + name + ' are active now)', this.crStore(it.e, name, true), '');   // build .154: Stata 19's line
    }
    if (sub === 'dir') {
      // Stata 19's layout: name, command, dependent variable, the columns of e(b) and the title
      // build .156: in the order they were stored; a title of more than 33 characters goes on below, and the lines are as wide as the titles, 8 at least (S6-table:9, S7-stored:2)
      const R = (x, w) => String(x).padStart(w), L = (x, w) => String(x).padEnd(w), T = [...E0.values()].map(v => this.dgTitle(v.e)), tw = Math.min(33, Math.max(8, ...T.map(t => t.length))), line = '-'.repeat(47 + tw), wrap = t => { const o = ['']; t.split(' ').forEach(w => { const q = o[o.length - 1]; if (q && (q + ' ' + w).length > 33) o.push(w); else o[o.length - 1] = q ? q + ' ' + w : w; }); return o; };
      const rows = [...E0.entries()].flatMap(([k, v], i) => { const t = wrap(T[i]); return [R(this.abbr(k, 12), 12) + ' | ' + L(v.e.cmd2 || v.e.cmd, 7) + R(this.abbr(v.e.depvar || '', 12), 12) + R(v.npar != null ? v.npar : (v.e.cols || []).length, 11) + '  ' + t[0], ...t.slice(1).map(x => ' '.repeat(13) + '|' + ' '.repeat(33) + x)]; });
      return this.ceDone(s, ['', line, '             |           Dependent  Number of        ', '        Name | Command    variable     param.  Title ', '-------------+' + '-'.repeat(33 + tw), ...rows, line].join('\n'), 'ls()', 'estimates dir');
    }
    // build .156: estimates replay [names]: each model's output again under its name; the active results stay as they are
    if (/^rep(l(ay?)?)?$/.test(sub)) {
      const nms = (rest ? rest.split(/\s+/) : ['.']).flatMap(n => n === '*' || n === '_all' ? [...E0.keys()] : /[*?]/.test(n) ? [...E0.keys()].filter(k => new RegExp('^' + n.replace(/\*/g, '.*').replace(/\?/g, '.') + '$').test(k)) : [n]), out = [], line = '-'.repeat(80); if (rest.includes(',')) return this.ceFail('estimates replay takes only the names of stored models here'); if (!nms.length) return this.ceFail('no stored models: store one with  estimates store name');
      for (const n of nms) { let e = null; if (n === '.') { e = this.ceE(m => this.ceFail(m)); if (!e) return true; } else { const it = E0.get(n); if (!it) return this.ceFail(this.dgNoEst(n)); e = it.e; } const nm = n === '.' ? this.dgNameOf(e) : n; out.push('', line, nm ? 'Model ' + nm : 'Active results', line, ...(L => L[0] === '' ? L : ['', ...L])(this.dgAgain(e))); }
      return this.ceDone(s, out.join('\n'), this.crReplay(nms.map(n => [n, n === '.' ? this.ceE(() => {}) : E0.get(n).e])), 'estimates replay');
    }
    if (/^tab(l(e)?)?$/.test(sub)) return this.dgEstTable(s, rest);
    // build .154: estimates stats m1 m2: the information criteria side by side, estat ic's table with a row for each model
    if (/^stat(s)?$/.test(sub)) { const c0 = this.cxTopComma(rest), nn = c0 >= 0 ? Number((/^\s*n\(\s*(\d+)\s*\)\s*$/i.exec(rest.slice(c0 + 1)) || [])[1]) : 0; if (c0 >= 0 && !(nn > 0)) return this.ceFail('estimates stats takes only the option n(#) here');
      const nm0 = (c0 >= 0 ? rest.slice(0, c0) : rest).trim().split(/\s+/).filter(Boolean), nms = nm0.length ? nm0.flatMap(n => n === '_all' || n === '*' ? [...E0.keys()] : [n]) : ['.'], R = (x, w) => String(x).padStart(w), G = v => this.stataG(v), T = [];
      for (const k of nms) { const e = k === '.' ? this.ceE(m => this.ceFail(m)) : (E0.get(k) || {}).e; if (!e) return k === '.' ? true : this.ceFail(this.dgNoEst(k)); if (!Number.isFinite(e.ll)) return this.ceFail((k === '.' ? 'the current model' : k) + ' has no log likelihood; estimates stats needs one'); const N = nn || e.N, ic = -2 * e.ll, kd = this.ceIcDf(e); T.push(R(this.abbr(k, 12), 12) + ' |' + R(this.fmtN(e.N), 11) + R(Number.isFinite(e.ll0) ? G(e.ll0) : '.', 11) + R(G(e.ll), 11) + R(kd, 8) + R(G(ic + 2 * kd), 11) + R(G(ic + Math.log(N) * kd), 11)); }
      const line = '-'.repeat(77); return this.ceDone(s, ['', "Akaike's information criterion and Bayesian information criterion", '', line, '       Model |          N   ll(null)  ll(model)      df        AIC        BIC', '-------------+' + '-'.repeat(63), ...T, line, 'Note: BIC uses N = ' + (nn ? this.fmtN(nn) : 'number of observations') + '. See [R] IC note.'].join('\n'), this.crIc(nms.map(k => [k, k === '.' ? this.ceE(() => {}) : E0.get(k).e, k]), nn || 0), 'estimates stats'); }
    if (sub === 'drop') { const names = rest.split(/\s+/).filter(Boolean); if (!names.length) return this.ceFail('estimates drop needs names'); for (const k of names) { if (k === '_all') { E0.clear(); continue; } if (!E0.has(k)) return this.ceFail(this.dgNoEst(k)); E0.delete(k); } return this.ceDone(s, '', 'rm(' + names.map(n => this.crNm(n)).join(', ') + ')', ''); }
    if (sub === 'clear') { E0.clear(); return this.ceDone(s, '', '# remove the stored models', ''); }
    return this.ceFail('estimates ' + sub + ' is not available here (store, restore, replay, table, stats, dir, drop and clear are)');
  }
  // the name a model is stored under, the last one if there are several ('' when it is not stored); Stata calls the active results by it
  dgNameOf(e) { const h = [...(this._dgEst || new Map()).entries()].reverse().find(([, v]) => v.e === e); return h ? h[0] : ''; }
  // the lines a model's command alone prints, for a model that need not be the active one
  dgAgain(e) {
    const keep = [this._ceE, this._ceLast, this._dgInf, this._cpR], L = []; let bad = '';
    this.pushLog = o => { L.push(o.tbl || ''); }; this.setState = o => { if (o && o.mfCmdErr) bad = o.mfCmdErr; }; this._ceE = e; this._ceLast = { kind: 'ce', cmd: e.cmd };
    try { if (this.ceRun(e.cmd2 || e.cmd) === false) bad = 'x'; } catch (er) { bad = 'x'; } finally { delete this.pushLog; delete this.setState; [this._ceE, this._ceLast, this._dgInf, this._cpR] = keep; }
    return (bad || !L.join('').trim() ? this.ceShow({ ...e, notes: [] }, []) : L.join('\n').split('\n'));
  }
  // build .154: estimates table [names] [, b() se() t() p() star stats() keep() drop() eform varlabel title()] ([R] estimates table): the
  // stored models side by side, a coefficient's statistics under one another, 13 columns to a model
  dgEstTable(s, rest) {
    const ci = this.cxTopComma(rest), O = this.cxOpts(ci >= 0 ? rest.slice(ci + 1) : ''), names0 = (ci >= 0 ? rest.slice(0, ci) : rest).trim().split(/\s+/).filter(Boolean), E0 = this._dgEst || new Map(), R = (x, w) => String(x).padStart(w);
    const bad = Object.keys(O).find(k => !/^(b|se|t|p|star|stats|stat|stfmt|keep|drop|eform|varlabel|title|varwidth|modelwidth)$/.test(k)); if (bad) return this.ceFail('estimates table, ' + bad + (O[bad] === true ? '' : '()') + ' is not available here. Nothing was printed.');
    { const q = ['b', 'se', 't', 'p', 'stfmt'].find(k => O[k] !== undefined && O[k] !== true && !/^%-?0?\d+(\.\d+)?[efg]c?$/.test(String(O[k]).trim())); if (q) return this.ceFail('invalid %format\n(' + q + '(' + O[q] + '): a number format such as %9.3f)'); }   // build .156: the format sets the width of the columns
    if (O.star !== undefined && (O.se !== undefined || O.t !== undefined || O.p !== undefined)) return this.ceFail('option star may not be combined with options se, t, or p');
    let names = names0.flatMap(n => n === '*' || n === '_all' ? [...E0.keys()] : /[*?]/.test(n) ? (q => q.length ? q : [n])([...E0.keys()].filter(k => new RegExp('^' + n.replace(/\*/g, '.*').replace(/\?/g, '.') + '$').test(k))) : [n]); const Ms = []; if (!names.length) names = ['.'];
    for (const n of names) { if (n === '.') { const e = this.ceE(m => this.ceFail(m)); if (!e) return true; Ms.push({ n: 'Active', e }); } else { const it = E0.get(n); if (!it) return this.ceFail(this.dgNoEst(n)); Ms.push({ n, e: it.e }); } }
    if (Ms.some(m => m.e.eqs)) return this.ceFail('estimates table after xtreg, cre is not available here (its panel means are an equation of their own). Nothing was printed.');
    if (Ms.some(m => !m.e.cols || !m.e.b)) return this.ceFail('estimates table: the coefficients of ' + Ms.find(m => !m.e.cols || !m.e.b).n + ' are not kept here. Nothing was printed.');
    // the rows: the first model's coefficients in its order, then what the later ones add; constants, then other equations, last
    const canon = c => c.eq || !c.parts ? c.name : c.parts.length ? c.parts.map(p => p.f ? p.code + '.' + p.v : p.v).sort().join('#') : '_cons', rows = [], at = new Map(), eqN = (m, c) => c && m.e.family === 'mlogit' ? c.eq : this.ceEqOf(m.e) || '_', isEq = (m, c) => c.eq && m.e.family !== 'mlogit', eqs = [...new Set(Ms.flatMap(m => m.e.cols.filter(c => c.parts && !isEq(m, c)).map(c => eqN(m, c))))], multi = eqs.length > 1 || Ms.some(m => m.e.cmd === 'tobit' || m.e.me && !m.e.me.lin),   // build .161: after mlogit a part for each outcome, after tobit the outcome's name over the coefficients
      star = O.star === undefined ? null : O.star === true ? [0.05, 0.01, 0.001] : String(O.star).trim().split(/[\s,]+/).map(Number);
    if (star && (star.length > 3 || star.some(v => !(v > 0 && v < 1)))) return this.ceFail('star() takes one to three significance levels, e.g.  star(.05 .01 .001)');
    Ms.forEach(m => m.e.cols.forEach((c0, j) => { if (c0.omit === 'b') return; const c = isEq(m, c0) ? c0 : { ...c0, eq: undefined }, k = canon(c), q = multi && !c.eq && c.parts ? eqN(m, c0) : '', key = q + ':' + k; if (!at.has(key)) { at.set(key, { k, c, q, cell: new Map() }); rows.push(at.get(key)); } at.get(key).cell.set(m, j); }));   // build .157: coefficients of different equations are different rows
    const rank = r => r.c.eq || !r.c.parts ? 3 : r.c.parts.length ? 1 : 2; let list = rows.map((r, i) => [r, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(q => q[0]);
    const pick = t => String(t).trim().split(/\s+/).flatMap(x => { const v = x.replace(/^i\./i, ''), hit = list.filter(r => r.k === v || (r.c.parts || []).length === 1 && r.c.parts[0].v === v || r.c.name === v); if (!hit.length) throw new Error('coefficient ' + x + ' not found'); return hit; });
    try { if (O.keep) list = pick(O.keep); if (O.drop) { const d = new Set(pick(O.drop)); list = list.filter(r => !d.has(r)); } } catch (er) { return this.ceFail(String(er.message || er)); }
    const ef = O.eform !== undefined; if (ef) list = list.filter(r => r.k !== '_cons');
    // build .157: varlabel fails in Stata 19 on a factor whose levels have no value label (S7-levels:9); with one it prints both labels ([R] estimates table, example 3)
    if (O.varlabel !== undefined) for (const m of Ms) { const c = m.e.cols.find(z => !z.eq && (z.parts || []).some(p => p.f && String(this.ceLevLab(p.v, p.code)) === String(p.code))); if (c) return this.ceFail(c.parts.map(p => this.fvName(p.v, p.f ? p.code : undefined)).join('#') + ' invalid name\n(varlabel needs a value label for every level of a factor: label define, then label values; Stata stops here too)'); }
    // build .156: varlabel makes the first column as wide as the labels, and calls _cons Constant ([R] estimates table, example 3)
    const vlab = O.varlabel !== undefined, labOf = v => vlab ? v === '_cons' ? 'Constant' : (this._raw.labels || [])[this._raw.names.indexOf(v)] || v : v, vw = Math.max(5, Number(O.varwidth) || (vlab ? Math.max(12, Math.min(34, 2 + Math.max(0, ...list.map(r => { const p = r.c.parts || []; return r.k === '_cons' ? 8 : p.length === 1 ? labOf(p[0].v).length : 0; })))) : 12)),
      // build .157: a column is as wide as its widest format, 7 at least, and 3 more (%10.0g: 13), and 3 more again with stars; the statistics
      // take the format of b(). A number too long for it moves the rest of its line
      fw = Math.max(...['b', 'se', 't', 'p', 'stfmt'].map(k => { const q = /^%-?0?(\d+)/.exec(String(O[k] === undefined || O[k] === true ? k === 'b' ? '%10.0g' : '' : O[k]).trim()); return q ? +q[1] : 0; }), 7), mw = Math.max(5, Number(O.modelwidth) || fw + 2), pad = star ? 5 : 2, cw = fw + 1 + pad, F = (k, d) => { const f = O[k]; return f !== undefined && f !== true ? v => this.cqFmt(v, String(f).trim()).trim() : d; };
    const g10 = v => this.cqG0(v, 10), fb = F('b', g10), fse = F('se', g10), ft = F('t', v => v.toFixed(2)), fp = F('p', v => v.toFixed(4)), stat = [['b', fb], ...(O.se !== undefined ? [['se', fse]] : []), ...(O.t !== undefined ? [['t', ft]] : []), ...(O.p !== undefined ? [['p', fp]] : [])];
    const cell = (r, what, f) => Ms.map(m => { const j = r.cell.get(m), e = m.e; if (j === undefined) return ' '.repeat(cw); if (e.cols[j].omit) return (R(what === 'b' ? e.cols[j].empty ? '(empty)' : '(omitted)' : '', cw - pad) + ' '.repeat(pad)); const b = e.b[j], se = Math.sqrt(Math.max(0, e.V[j][j])), t = b / se, p = e.df_r > 0 ? this._E.pT(t, e.df_r) : this._E.pZ(t), v = what === 'b' ? (ef ? Math.exp(b) : b) : what === 'se' ? (ef ? Math.exp(b) * se : se) : what === 't' ? t : p;
      return R(Number.isFinite(v) ? f(v) : '.', cw - pad) + (star ? '*'.repeat(star.filter(q => p < q).length) : '').padEnd(pad); }).join('');
    const line = '-'.repeat(vw + 2 + cw * Ms.length), sep = '-'.repeat(vw + 1) + '+' + '-'.repeat(cw * Ms.length), BL = ' '.repeat(vw + 1) + '|', cen = t => { const w = cw - 1, x = Math.max(0, Math.floor((w - t.length) / 2)); return (' '.repeat(x) + t).padEnd(cw); };
    const out = ['', ...(O.title ? [String(O.title).replace(/^"|"$/g, '')] : []), line, R('Variable', vw) + ' |' + Ms.map(m => cen(this.abbr(m.n, mw))).join(''), sep]; let grp = null, n0 = 0, split = false;   // build .156: split: the levels took a line each; then the name of the term is printed again over the next ones
    const put = (lab, r) => stat.forEach(([w, f], q) => out.push((q ? BL : lab + '|') + cell(r, w, f)));
    // build .156: as in a coefficient table: one level shown and no value label is 1.colony, and x, L.x, L2.x stand under x
    const lone = r => { const c = r.c, p = (c.parts || [])[0]; return !c.eq && c.parts && c.parts.length === 1 && p.f && this.ceLevLab(p.v, p.code) === String(p.code) && list.filter(q => !q.c.eq && (q.c.parts || []).length === 1 && q.c.parts[0].f && q.c.parts[0].v === p.v).length === 1; }, tsv = r => { const c = r && r.c; if (!c || c.eq || (c.parts || []).length !== 1 || c.parts[0].f) return null; const v = c.parts[0].v; return (this.ctSplit && this.ctSplit(v)) || { v, level: '--.', plain: true }; };
    const full = list, parts = multi ? [...eqs.map(q => full.filter(r => r.q === q)), full.filter(r => !r.q)].filter(g => g.length) : [full];
    parts.forEach((g, gi) => { list = g; if (multi) { if (gi && rank(g[0]) < 3) out.push(sep); if (g[0].q) out.push(this.abbr(g[0].q, vw).padEnd(vw + 1) + '|'); grp = null; split = false; n0 = rank(g[0]) === 3 ? n0 : 0; }   // build .157: an equation's name stands over its coefficients when the models have different ones
    for (let ri = 0; ri < list.length; ri++) { const r = list[ri];
      if (lone(r)) { if (grp !== null && n0 && out[out.length - 1] !== BL) out.push(BL); grp = null; put(R(this.abbr(this.fvName(r.c.parts[0].v, r.c.parts[0].code), vw), vw) + ' ', r); n0++; continue; }
      { const b0 = tsv(r); if (b0) { let j = ri + 1; while (j < list.length && tsv(list[j]) && tsv(list[j]).v === b0.v) j++; const g = list.slice(ri, j); if (g.some(q => !tsv(q).plain)) { if (n0 && out[out.length - 1] !== BL) out.push(BL); out.push(R(this.abbr(labOf(b0.v), vw), vw) + ' |'); g.forEach(q => put(R(tsv(q).level, vw) + ' ', q)); grp = ''; n0++; ri = j - 1; continue; } } }
      const ps = (r.c.parts || []).slice().sort((a, b) => (b.f ? 1 : 0) - (a.f ? 1 : 0)), fac = !r.c.eq && ps.some(p => p.f), ix = ps.length > 1, g = fac ? ps.map(p => p.f ? p.v : this.fvName(p.v)).join('#') : null;
      if (g !== null) { const lv = q => q.slice().sort((a, b) => (b.f ? 1 : 0) - (a.f ? 1 : 0)).filter(p => p.f).map(p => this.ceLevLab(p.v, p.code)), key = q => q.map(p => p.v).join('#'), z = this.ceIxLab(lv(r.c.parts), vw, this.cePadW(list.filter(q => q.c.parts && !q.c.eq && key(q.c.parts) === key(r.c.parts)).map(q => lv(q.c.parts))));
        if (g !== grp || split || z.pre.length) { if (n0 && out[out.length - 1] !== BL) out.push(BL); const q = g.split('#'); if (g.length > vw) { q.slice(0, -1).forEach(x => out.push(R(this.abbr(x, vw - 1) + '#', vw + 1) + '|')); out.push(R(this.abbr(q[q.length - 1], vw), vw) + ' |'); } else out.push(R(ix ? g : this.abbr(labOf(g), vw), vw) + ' |'); }
        out.push(...z.pre); put(z.lab, r); grp = g; split = z.pre.length > 0; n0++; continue; }
      if ((grp !== null || ix) && !(vlab && r.k === '_cons')) { if (n0 && out[out.length - 1] !== BL) out.push(BL); } if (rank(r) === 3 && n0 && !list.slice(0, list.indexOf(r)).some(q => rank(q) === 3)) out.push(sep);
      grp = ix ? '' : null; if (/^\/\w+\(/.test(r.k) && r.k.length - 1 > vw + 1) { const q = r.k.slice(1), h = q.indexOf('(') + 1; out.push(R(q.slice(0, h), vw) + ' |'); put(R(this.abbr(q.slice(h), vw + 1), vw + 1), r); n0++; continue; }   // build .163
      if (/^\/var\(/.test(r.k)) { put(R(this.abbr(r.k.slice(1), vw + 1), vw + 1), r); n0++; continue; } put(R(this.abbr(ps.length === 1 ? labOf(ps[0].v) : ix ? ps.map(p => this.fvName(p.v)).join('#') : labOf(r.k), vw), vw) + ' ', r); n0++; } }); list = full;
    const st = O.stats !== undefined ? O.stats : O.stat; if (st !== undefined && st !== true) { const keep = this._ceE, kl = this._ceLast, fst = O.stfmt === undefined ? fb : F('stfmt', g10); out.push(sep); if (multi) out.push('Statistics'.padEnd(vw + 1) + '|');
      const S = Ms.map(m => { this._ceE = m.e; this._ceLast = { kind: 'ce', cmd: m.e.cmd }; const o = this.cqEres(), k = this.ceIcDf(m.e); if (Number.isFinite(m.e.ll)) { o.aic = -2 * m.e.ll + 2 * k; o.bic = -2 * m.e.ll + Math.log(m.e.N) * k; } return o; }); this._ceE = keep; this._ceLast = kl;
      String(st).trim().split(/\s+/).forEach(k => out.push(R(this.abbr(k, vw), vw) + ' |' + S.map(o => R(Number.isFinite(o[k]) ? k === 'N' ? g10(o[k]) : fst(o[k]) : '', cw - pad) + ' '.repeat(pad)).join(''))); }
    out.push(line); const lg = star ? 'Legend: ' + star.map((v, k) => '*'.repeat(k + 1) + ' p<' + (O.star === true ? String(v) : String(v).replace(/^0/, ''))).join('; ') : stat.length > 1 ? 'Legend: ' + stat.map(q => q[0]).join('/') : ''; if (lg) out.push(lg.padStart(line.length));
    this._cpR = { names: names.join(' ') };
    return this.ceDone(s, out.map(l => l.replace(/\s+$/, '')).join('\n'), this.crEstTab(Ms, O) || 'modelsummary::modelsummary(list(' + Ms.map(m => m.n + ' = ' + (m.n === 'Active' ? 'm' : m.n)).join(', ') + '))', 'estimates table · ' + Ms.length + ' model' + (Ms.length === 1 ? '' : 's'));
  }
  // ---------- lrtest A [B] [, stats force df(#)] ----------
  dgLrtest(s) {
    let body = s.replace(/^\w+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const O = this.cxOpts(opt), bad = Object.keys(O).find(k => !['stats', 'force', 'df'].includes(k)); if (bad) return this.ceFail('lrtest, ' + bad + ' is not available here');
    const names = body.trim().split(/\s+/).filter(Boolean); if (!names.length || names.length > 2) return this.ceFail('lrtest needs one or two stored results:  lrtest full   or  lrtest full reduced  (. is the current model)'); if (names.length === 1) names.push('.');
    const E0 = this._dgEst || new Map(), get = k => { if (k === '.') { const e = this.ceE(); if (!e) throw new Error('last estimates not found'); return e; } const it = E0.get(k); if (!it) throw new Error(this.dgNoEst(k)); return it.e; };
    let A, B; try { A = get(names[0]); B = get(names[1]); } catch (er) { return this.ceFail(String(er.message || er)); }
    // the current model is named by the name it was stored under, as Stata does
    for (let q = 0; q < 2; q++) if (names[q] === '.') { const cur = q ? B : A, hit = [...E0.entries()].reverse().find(([, v]) => v.e === cur); if (hit) names[q] = hit[0]; }
    for (const [k, e] of [[names[0], A], [names[1], B]]) {
      if (e.svy) return this.ceFail('lrtest is not appropriate with survey estimation results');
      if (!Number.isFinite(e.ll)) return this.ceFail((k === '.' ? 'the current model' : k) + ' has no log likelihood; lrtest needs one');
      if (O.force === undefined && (e.vce === 'robust' || e.vce === 'cluster' || /^hc/.test(e.vce || '') || e.wtype === 'pweight')) return this.ceFail('LR test likely invalid for models with robust vce');
    }
    // build .155: models of two commands, or of two outcomes, only with force ([R] lrtest, Options): xtreg, mle against regress, say
    if (O.force === undefined) { const kind = e => ({ logistic: 'logit', xtmixed: 'mixed' }[e.cmd] || e.cmd); if (kind(A) !== kind(B)) return this.ceFail('test involves different estimators: ' + A.cmd + ' vs. ' + B.cmd + '\n(lrtest compares two fits of the same command; the test of the random effects stands under the table of the panel model. Option force compares them anyway)');
      if (A.depvar && B.depvar && A.depvar !== B.depvar) return this.ceFail('the dependent variables differ: ' + A.depvar + ' vs. ' + B.depvar + '\n(option force compares them anyway)'); }
    if (O.force === undefined && A.me && B.me && A.me.reml && B.me.reml) { const fx = e => e.cols.filter(c => c.parts && !c.omit).map(c => c.name).sort().join(' '); if (fx(A) !== fx(B)) return this.ceFail('REML criterion is not comparable under different fixed-effects specifications\n(fit both with ml to compare them)'); }   // build .163
    if (A.N !== B.N && O.force === undefined) return this.ceFail('observations differ: ' + this.fmtN(A.N) + ' vs. ' + this.fmtN(B.N));
    const kA = A.rank, kB = B.rank, df = O.df !== undefined ? Number(O.df) : Math.abs(kA - kB);
    if (!(df > 0)) return this.ceFail('df(unrestricted) = df(restricted) = ' + kA);
    const [U, Rr, nu, nr] = kA >= kB ? [A, B, names[0], names[1]] : [B, A, names[1], names[0]], chi2 = 2 * (U.ll - Rr.ll);
    if (chi2 < -1e-7 * Math.abs(U.ll)) return this.ceFail('the model with more parameters (' + nu + ') has the smaller likelihood: the models are not nested');
    const c2 = Math.max(0, chi2), p = this._E.pChi2(c2, df), out = ['', 'Likelihood-ratio test', 'Assumption: ' + nr + ' nested within ' + nu, '', ...this.dgKV([['LR chi2(' + df + ')', c2.toFixed(2).padStart(6)], ['Prob > chi2', this.dgP(p)]])];
    if (O.stats !== undefined) {
      const R = (v, w) => String(v).padStart(w), G = v => this.stataG(v), line = '-'.repeat(77);
      out.push('', "Akaike's information criterion and Bayesian information criterion", '', line, '       Model |          N   ll(null)  ll(model)      df        AIC        BIC', '-------------+' + '-'.repeat(63));
      for (const [k, e] of [[nr, Rr], [nu, U]]) { const kd = this.ceIcDf(e), aic = -2 * e.ll + 2 * kd, bic = -2 * e.ll + Math.log(e.N) * kd; out.push(R(this.abbr(k, 12), 12) + ' |' + R(this.fmtN(e.N), 11) + R(Number.isFinite(e.ll0) ? G(e.ll0) : '.', 11) + R(G(e.ll), 11) + R(kd, 8) + R(G(aic), 11) + R(G(bic), 11)); }
      out.push(line, 'Note: BIC uses N = number of observations. See [R] IC note.');
    }
    return this.ceDone(s, out.join('\n'), this.crLr(nr, nu, df, [[nr, Rr], [nu, U]], O.stats !== undefined), 'LR chi2(' + df + ') ' + c2.toFixed(2) + ', p ' + this.dgP(p));
  }

  // ---------- rvfplot / rvpplot / lvr2plot / avplot / avplots: the Influence panel of the Regression page ----------
  dgPlotCmd(s, w0) {
    const e = this.ceE(m => this.ceFail(m)); if (!e) return true;
    if (e.cmd === 'regress' && e.wtype === 'fweight') return this.ceFail(w0 + ' after a regression with frequency weights is not available here. Nothing was drawn. (Its numbers are:  predict r, residuals  ·  predict h, leverage)');
    if (e.src !== 'reg' || e.cmd !== 'regress') return this.ceFail(w0 + ' draws the plot of the Regression page’s model: fit it with regress first (without noconstant or multiway clustering)');
    if (e.w || e.svy) return this.ceFail(w0 + ' after a weighted or survey regression is not available here. Nothing was drawn.');
    let body = s.replace(/^\w+\s*/, ''); const ci = this.cxTopComma(body); if (ci >= 0) body = body.slice(0, ci);
    const v = body.trim().split(/\s+/).filter(Boolean)[0] || '', S = this.state;
    if ((w0 === 'avplot' || w0 === 'rvpplot') && !v) return this.ceFail(w0 + ' needs a variable, e.g.  ' + w0 + ' ' + ((S.predictors || [])[0] || 'x'));
    const x = v ? this.cxVarFind(v) : ''; if (v && !x) return this.ceFail('variable ' + v + ' not found');
    if (x && !(S.predictors || []).includes(x)) return this.ceFail(x + ' is not a predictor of the model');
    const plot = { rvfplot: 'rvf', rvpplot: 'rvf', lvr2plot: 'lvr2', avplot: 'av', avplots: 'av' }[w0], o = this.dgOpts();
    this.setState({ tab: 'reg', rgStep: 6, mfMobile: 'analysis', dg: Object.assign({}, o, { plot, x: x || o.x }) }, () => { if (this.scrollToLabel) this.scrollToLabel('Influence'); });
    const rr = { rvf: 'plot(fitted(m), resid(m)); abline(h = 0)', lvr2: 'plot(resid(m)^2 / sum(resid(m)^2), hatvalues(m))', av: 'car::avPlots(m' + (x ? ', ~ ' + x : '') + ')' }[plot];
    return this.ceDone(s, '(the plot is on the Regression page: 6 · Checks → Influence)' + (w0 === 'rvpplot' ? '\n(residuals are drawn against the fitted values there)' : w0 === 'avplots' ? '\n(one added-variable plot at a time there: pick the variable in the panel)' : ''), rr, w0);
  }

  // ---------- the Influence panel (Regression → 6 · Checks) ----------
  dgOpts() { return Object.assign({ plot: 'lvr2', x: '', lab: '' }, this.state.dg || {}); }
  dgSet(p) { this.setState({ dg: Object.assign({}, this.dgOpts(), p) }); }
  // the page model's diagnostics: influence, Breusch–Pagan, RESET, the fit without the influential rows
  dgPage() {
    const ctx = this._rgCtx, M = ctx && ctx.M, S = this.state; if (!ctx || !M || M.error || ctx.mdl !== 'ols' || S.regVce === 'svy' || S.weightVar) return null;
    const e = this.ceFromReg(); if (!e) return null;
    if (this._dgPage && this._dgPage.e === e) return this._dgPage.r;
    // on large data the checks take seconds: they wait for a click (dgGo)
    if ((M.n || 0) > 250000 && this._dgGo !== e) return { lazy: true, n: M.n, e };
    let r;
    try {
      const { D, I } = this.dgInf(e, 'diagnostics'), E = this._E, n = D.rows.length;
      const bp = E.dgHettest(I.e, D.rows.map((_, i) => [I.fit[i]]), { mode: 'normal' });
      let reset = null; try { reset = E.dgOvtest(D.X, D.y, I.fit); } catch (er) { reset = null; }
      const cut = 4 / n, big = []; for (let q = 0; q < n; q++) if (I.cooksd[q] > cut) big.push(q);
      const top = []; for (let q = 0; q < n; q++) { const d = I.cooksd[q]; if (!Number.isFinite(d)) continue; if (top.length < 8 || d > I.cooksd[top[top.length - 1]]) { top.push(q); top.sort((a, b) => I.cooksd[b] - I.cooksd[a]); if (top.length > 8) top.pop(); } }
      // refit without the rows above 4/N: the same columns, classical standard errors for both fits
      let drop = null;
      if (big.length && n - big.length > D.X[0].length + 1) {
        const keep = D.X.map((_, q) => q).filter(q => !(I.cooksd[q] > cut));
        try { const f = E.dgLs(keep.map(q => D.X[q]), keep.map(q => D.y[q])); if (f.cols.length === D.X[0].length) { const dfr = keep.length - f.cols.length, s2 = f.rss / dfr; drop = { n: keep.length, b: f.b, se: f.cols.map((_, a) => Math.sqrt(f.inv[a][a] * s2)), df: dfr }; } } catch (er) { drop = null; }
      }
      const s2a = I.rss / (n - I.k), all = { b: I.b, se: D.js.map((_, a) => Math.sqrt(I.inv[a][a] * s2a)), df: n - I.k };
      r = { e, D, I, n, bp, reset, cut, big, top, drop, all };
    } catch (er) { r = { error: String(er.message || er) }; }
    this._dgPage = { e, r }; return r;
  }
  dgGo(G) { this._dgGo = G.e; this.setState({ dgTick: Date.now() }); }
  dgGoBtn(G) { return this.tlBtn('Run them (' + this.fmtN(G.n) + ' rows: a few seconds)', () => this.dgGo(G), 'primary'); }
  // the terms whose significance changes without the influential rows

  dgFlips(G) { if (!G || G.error || !G.drop) return []; const a = this.alpha(), E = this._E, out = []; G.D.js.forEach((j, q) => { if (q === G.D.cons) return; const p1 = E.pT(G.all.b[q] / G.all.se[q], G.all.df), p2 = E.pT(G.drop.b[q] / G.drop.se[q], G.drop.df); if ((p1 < a) !== (p2 < a)) out.push({ q, p1, p2 }); }); return out; }
  dgTermLab(G, q) { const c = G.e.cols[G.D.js[q]], C = this._rgCtx; if (C && C.M && c.j >= 0 && C.M.coefs[c.j]) return this.coefLab(C.M.coefs[c.j].term); return c.name; }
  // the column that names the points (state, country …): chosen, or found by its name, or a text column with a value
  // for almost every row
  dgLabelCol() {
    const S = this.state, o = this.dgOpts(); if (o.lab === '_n') return ''; if (o.lab && (S.cols || []).some(c => c.name === o.lab)) return o.lab;
    const used = new Set([S.depVar, ...(S.predictors || [])]), nR = S.nRows || 0, cs = (S.cols || []).filter(c => !used.has(c.name));
    const byName = cs.find(c => /^(state|country|cname|country_?name|name|county|district|province|region_?name|iso3?|ccode|stateabb|state_?name|id)$/i.test(c.name));
    return byName ? byName.name : ((cs.find(c => c.kind === 'cat' && c.distinct >= 0.9 * nR) || {}).name || '');
  }
  dgRowLab(G, q, col) { const i = G.D.rows[q]; if (col) { const v = this.vals(col).a[i]; if (v != null && v === v && v !== '') return String(typeof v === 'number' ? this.vlabel(col, this._E.numLab(v)) : v); } return 'row ' + (i + 1); }
  dgPanel(now, out) {
    const h = React.createElement, S = this.state; if (!out.regRan) return null;
    const G = this.dgPage(); if (!G) return null;
    if (G.error) return this.rgPanel(0, 'Influence', 'do a few rows drive the result?', this.tlBanner('warn', G.error));
    if (G.lazy) return this.rgPanel(0, 'Influence', 'do a few rows drive the result? leverage, Cook’s distance and the added-variable plot', this.tlBanner('info', 'With ' + this.fmtN(G.n) + ' rows the influence statistics take a few seconds. '), h('div', { className: 'rb-act' }, this.dgGoBtn(G)));
    const o = this.dgOpts(), preds = (S.predictors || []).filter(p => G.D.js.some(j => { const c = G.e.cols[j]; return c.parts.length === 1 && c.parts[0].v === p; }));
    const x = o.x && preds.includes(o.x) ? o.x : preds[0] || '', col = this.dgLabelCol(), nR = S.nRows || 0;
    const labCands = (S.cols || []).filter(c => c.kind === 'cat' || c.distinct >= 0.5 * nR);
    const ctl = h('div', { className: 'rb-ctl' },
      this.tlField('Plot', this.tlSeg([['lvr2', 'Leverage × residual²'], ['av', 'Added variable'], ['rvf', 'Residuals × fitted']], o.plot, v => this.dgSet({ plot: v }), { 'aria-label': 'Diagnostic plot' })),
      preds.length ? this.tlField('Predictor', this.tlSelect(x, preds.map(p => [p, p]), v => this.dgSet({ x: v }), 'Predictor of the added-variable plot and of the DFBETA column', { combo: true, comboId: 'dg|x' })) : null,
      this.tlField('Name the points by', this.tlSelect(o.lab === '_n' ? '_n' : col || '_n', [['_n', 'row number']].concat(labCands.map(c => [c.name, c.name])), v => this.dgSet({ lab: v }), 'Name the points by', { combo: true, comboId: 'dg|lab' })));
    const q = x ? G.D.js.findIndex(j => { const c = G.e.cols[j]; return c.parts.length === 1 && c.parts[0].v === x; }) : -1;
    return this.rgPanel(0, 'Influence', 'do a few rows drive the result? leverage, Cook’s distance and the added-variable plot, and the model refitted without the most influential rows', ctl, this.dgPlot(G, o.plot, q, col), this.dgTable(G, q, col));
  }
  dgPlot(G, kind, q, col) {
    const h = React.createElement, { I, n } = G, W = 640, H = 300, L = 62, Rr = 16, T = 14, B = 40;
    let xs, ys, xl, yl, refX = null, refY = null, line = null, note = '';
    if (kind === 'av' && q >= 0) { const A = this._E.dgAvplot(G.D.X, G.D.y, q); xs = Array.from(A.ex); ys = Array.from(A.ey); xl = 'e( ' + this.dgTermLab(G, q) + ' | X )'; yl = 'e( ' + G.e.depvar + ' | X )'; line = A.b; note = 'Stata: avplot ' + G.e.cols[G.D.js[q]].name + ' · the slope is the coefficient, ' + this.stataG(G.all.b[q]) + '; points far from the others pull the line'; }
    else if (kind === 'rvf') { xs = Array.from(I.fit); ys = Array.from(I.e); xl = 'Fitted values'; yl = 'Residuals'; refY = 0; note = 'Stata: rvfplot · a fan or a curve means the spread is not constant or the form is wrong'; }
    else { let ss = 0; for (const v of I.e) ss += v * v; xs = Array.from(I.e, v => v * v / ss); ys = Array.from(I.h); xl = 'Normalized residual squared'; yl = 'Leverage'; refX = 1 / n; refY = I.k / n; note = 'Stata: lvr2plot · the lines are the means; rows high up have unusual predictors, rows to the right unusual outcomes'; }
    const fin = v => Number.isFinite(v), lo = a => { let m = Infinity; for (const v of a) if (fin(v) && v < m) m = v; return m; }, hi = a => { let m = -Infinity; for (const v of a) if (fin(v) && v > m) m = v; return m; };
    const pad = (a, b) => { const d = (b - a) || Math.abs(a) || 1; return [a - 0.05 * d, b + 0.05 * d]; };
    const [x0, x1] = pad(Math.min(lo(xs), refX != null ? refX : Infinity), hi(xs)), [y0, y1] = pad(Math.min(lo(ys), refY != null ? refY : Infinity), Math.max(hi(ys), refY != null ? refY : -Infinity));
    const X = v => L + (v - x0) / (x1 - x0) * (W - L - Rr), Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B), hot = G.top.slice(0, 8).filter(r => I.cooksd[r] > G.cut), hotS = new Set(hot);
    const ticks = (a, b) => { const st = Math.pow(10, Math.floor(Math.log10((b - a) / 4))), m = [1, 2, 5, 10].find(k => (b - a) / (k * st) <= 5) * st, out = []; for (let v = Math.ceil(a / m) * m; v <= b + 1e-12 && out.length < 12; v += m) out.push(+v.toPrecision(12)); return out; };
    const K = [h('rect', { key: 'bg', x: L, y: T, width: W - L - Rr, height: H - T - B, fill: '#FBFAF6', stroke: '#D9D3C4' })];
    ticks(x0, x1).forEach((v, i) => K.push(h('text', { key: 'xt' + i, x: X(v), y: H - B + 15, textAnchor: 'middle', fontSize: 10.5, fill: '#6B6455' }, this.stataG(v))));
    ticks(y0, y1).forEach((v, i) => K.push(h('text', { key: 'yt' + i, x: L - 6, y: Y(v) + 3.5, textAnchor: 'end', fontSize: 10.5, fill: '#6B6455' }, this.stataG(v))));
    if (refX != null) K.push(h('line', { key: 'rx', x1: X(refX), x2: X(refX), y1: T, y2: H - B, stroke: '#8C8372', strokeDasharray: '4 3' }));
    if (refY != null) K.push(h('line', { key: 'ry', x1: L, x2: W - Rr, y1: Y(refY), y2: Y(refY), stroke: '#8C8372', strokeDasharray: '4 3' }));
    if (line != null) K.push(h('line', { key: 'fit', x1: X(x0), x2: X(x1), y1: Y(line * x0), y2: Y(line * x1), stroke: '#194F39', strokeWidth: 1.5 }));
    const step = n > 4000 ? Math.ceil(n / 4000) : 1;
    for (let r = 0; r < n; r += step) if (fin(xs[r]) && fin(ys[r]) && !hotS.has(r)) K.push(h('circle', { key: 'p' + r, cx: X(xs[r]), cy: Y(ys[r]), r: 2.6, fill: '#194F39', fillOpacity: 0.45 }));
    // the names of the marked rows, each moved up or down until it does not cover one already placed
    const placed = [];
    for (const r of hot) if (fin(xs[r]) && fin(ys[r])) {
      const px = X(xs[r]), py = Y(ys[r]), right = px > W - 130, txt = this.dgRowLab(G, r, col).slice(0, 24), w = txt.length * 6.7 + 4, x0b = right ? px - 6 - w : px + 6;
      let ty = py - 5; for (const dy of [-5, 14, -18, 27, -31, 40]) { ty = py + dy; if (!placed.some(b => x0b < b.x + b.w && b.x < x0b + w && Math.abs(b.y - ty) < 12) && ty > T + 8 && ty < H - B - 2) break; }
      placed.push({ x: x0b, y: ty, w });
      K.push(h('circle', { key: 'h' + r, cx: px, cy: py, r: 3.8, fill: '#A8521A' }), h('text', { key: 'hl' + r, x: right ? px - 6 : px + 6, y: ty, textAnchor: right ? 'end' : 'start', fontSize: 11, fill: '#934425' }, txt));
    }
    K.push(h('text', { key: 'xl', x: L + (W - L - Rr) / 2, y: H - 6, textAnchor: 'middle', fontSize: 11.5, fill: '#2B271E' }, xl), h('text', { key: 'yl', x: 13, y: T + (H - T - B) / 2, textAnchor: 'middle', fontSize: 11.5, fill: '#2B271E', transform: 'rotate(-90 13 ' + (T + (H - T - B) / 2) + ')' }, yl));
    const aria = xl + ' against ' + yl + (hot.length ? '; marked: ' + hot.map(r => this.dgRowLab(G, r, col)).join(', ') : '');
    // build .143: the Influence panel's plot goes to the Plots pane too, its own command after the model's
    const kk = kind === 'av' && q >= 0 ? 'av' : kind === 'rvf' ? 'rvf' : 'lvr2', vn = kk === 'av' ? G.e.cols[G.D.js[q]].name : '', key = 'dg-' + kk + (vn ? '-' + vn : '');
    (this._plotName || (this._plotName = {}))[key] = kk === 'av' ? 'Added-variable plot: ' + this.dgTermLab(G, q) : kk === 'rvf' ? 'Residuals against fitted values' : 'Leverage against normalized residual squared';
    (this._plotCmd || (this._plotCmd = {}))[key] = { add: true, stata: kk === 'av' ? 'avplot ' + vn : kk === 'rvf' ? 'rvfplot' : 'lvr2plot', r: kk === 'av' ? 'car::avPlots(m' + (/^[A-Za-z_]\w*$/.test(vn) ? ', ~ ' + vn : '') + ')' : kk === 'rvf' ? 'plot(fitted(m), resid(m)); abline(h = 0)' : 'plot(resid(m)^2 / sum(resid(m)^2), hatvalues(m))' };
    return h('div', { className: 'dg-plot' }, h('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': aria, ref: this.svgRef(key) }, ...K), h('div', { className: 'rb-foot' }, note + (hot.length ? ' · marked: Cook’s distance above 4/N' : '') + (step > 1 ? ' · every ' + step + 'th row drawn' : '')));
  }
  dgTable(G, q, col) {
    const h = React.createElement, { I, n } = G, E = this._E, a = this.alpha(), f3 = v => Number.isFinite(v) ? (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toPrecision(3).replace(/^(-?)0\./, '$1.')) : '—';
    const rows = G.top.slice(0, 6), xn = q >= 0 ? this.dgTermLab(G, q) : '', dfb = q >= 0 ? I.dfbeta(q) : null;
    const tbl = h('table', { className: 'rg-tbl rb-tbl dg-tbl' }, h('thead', null, h('tr', null, ...['Row', 'Cook’s D', 'Leverage', 'Studentized residual', q >= 0 ? 'DFBETA ' + xn : null].filter(Boolean).map((c, i) => h('th', { key: i, className: i ? 'n' : '' }, c)))),
      h('tbody', null, ...rows.map(r => h('tr', { key: r, className: I.cooksd[r] > G.cut ? 'dg-hot' : '' }, h('td', null, this.dgRowLab(G, r, col)), h('td', { className: 'n' }, f3(I.cooksd[r])), h('td', { className: 'n' }, f3(I.h[r])), h('td', { className: 'n' }, f3(I.rstudent[r])), dfb ? h('td', { className: 'n' }, f3(dfb[r])) : null))));
    const flips = this.dgFlips(G), kids = [];
    if (!G.big.length) kids.push(this.tlBanner('info', 'No row has a Cook’s distance above 4/N = ' + f3(G.cut) + ': no single row stands out.'));
    else if (G.drop) {
      const cmp = h('table', { className: 'rg-tbl rb-tbl dg-tbl' }, h('thead', null, h('tr', null, h('th', null, ''), h('th', { className: 'n' }, 'All ' + this.fmtN(n) + ' rows'), h('th', { className: 'n' }, 'Without the ' + this.fmtN(G.big.length) + ' above 4/N'))),
        h('tbody', null, ...G.D.js.map((j, k) => k).filter(k => k !== G.D.cons).map(k => { const p1 = E.pT(G.all.b[k] / G.all.se[k], G.all.df), p2 = E.pT(G.drop.b[k] / G.drop.se[k], G.drop.df), flip = (p1 < a) !== (p2 < a);
          return h('tr', { key: k }, h('td', null, this.dgTermLab(G, k)), h('td', { className: 'rb-cell' + (p1 < a ? ' sig' : '') }, this.stataG(G.all.b[k]), h('span', { className: 'rb-ci rb-p' }, 'p ' + this.fmtP(p1))), h('td', { className: 'rb-cell' + (p2 < a ? ' sig' : '') + (flip ? ' flip' : '') }, this.stataG(G.drop.b[k]), h('span', { className: 'rb-ci rb-p' }, 'p ' + this.fmtP(p2)))); })));
      kids.push(flips.length ? this.tlBanner('warn', h('b', null, 'A few rows drive a conclusion. '), flips.map(f => this.dgTermLab(G, f.q)).join(', ') + (flips.length > 1 ? ' change' : ' changes') + ' significance at ' + Math.round(100 * a) + '% without the ' + this.fmtN(G.big.length) + ' rows whose Cook’s distance is above 4/N. Report both fits, or look at those rows.') : this.tlBanner('info', 'Without the ' + this.fmtN(G.big.length) + ' rows whose Cook’s distance is above 4/N, every predictor keeps its significance at ' + Math.round(100 * a) + '%.'), cmp);
    }
    const id = col ? ', mlabel(' + col + ')' : '', xs = q >= 0 ? G.e.cols[G.D.js[q]].name : '';
    const stata = ['predict cooksd, cooksd', 'predict lev, leverage', 'predict rstu, rstudent', 'lvr2plot' + id, xs ? 'avplot ' + xs + id : null, xs ? 'predict dfb, dfbeta(' + xs + ')' : null, 'list ' + (col ? col + ' ' : '') + 'cooksd lev rstu if cooksd > 4/e(N) & e(sample)', '* the model without them: add  if cooksd <= 4/' + n + '  to the regress line'].filter(Boolean).join('\n');
    const rr = ['cd <- cooks.distance(m)', 'head(sort(cd, decreasing = TRUE))', 'plot(resid(m)^2 / sum(resid(m)^2), hatvalues(m))', 'car::avPlots(m)', 'm_without <- update(m, subset = cd <= 4 / nobs(m))', 'cbind(all = coef(m), without = coef(m_without))'].join('\n');
    const wrapT = el => el && el.type === 'table' ? h('div', { className: 'tl-tblwrap', key: 'w' + (el.key || '') }, el) : el;
    return h('div', null, h('span', { className: 'tl-lbl' }, 'The most influential rows'), wrapT(tbl), ...kids.map(wrapT),
      h('div', { className: 'rb-foot' }, 'Cook’s distance: how far all the coefficients move without the row (above 4/N is the usual flag). Leverage: how unusual the row’s predictors are (the mean is k/N = ' + f3(I.k / n) + '). Studentized residual: the row’s error in standard deviations, from the fit without it (beyond ±2 is unusual). DFBETA: how far one coefficient moves without the row, in standard errors. The two fits use classical standard errors.'),
      h('div', { className: 'rb-act' }, this.tlBtn('Copy Stata', () => this.copyTSV('dg-stata', stata), '', { title: stata }), this.tlBtn('Copy R', () => this.copyTSV('dg-r', rr), '', { title: rr })));
  }
  // the step-6 checks: Breusch–Pagan, RESET and influential rows, for a linear model without weights; false otherwise
  dgChecks(add) {
    const G = this.dgPage(); if (!G || G.error) return false;
    if (G.lazy) { add('ask', 'Formal checks', 'Breusch–Pagan, RESET and the influence of single rows take a few seconds on ' + this.fmtN(G.n) + ' rows.', this.dgGoBtn(G)); return false; }
    const S = this.state, a = this.alpha(), bp = G.bp, cls = S.regVce === 'classical' || !S.regVce;
    if (bp.p < a) add(cls ? 'warn' : 'ok', cls ? 'The spread of the errors changes' : 'The spread of the errors changes, and robust standard errors are in use', 'Breusch–Pagan χ²(1) = ' + this.fmt(bp.chi2, 2) + ', p ' + this.fmtP(bp.p) + (cls ? ': classical standard errors are off (Stata: estat hettest).' : ', which they allow for (Stata: estat hettest).'), cls ? this.tlBtn('Use robust standard errors', () => { this.setState({ regVce: 'robust' }); }) : null);
    else add('ok', 'The spread of the errors looks constant', 'Breusch–Pagan χ²(1) = ' + this.fmt(bp.chi2, 2) + ', p ' + this.fmtP(bp.p) + ' (Stata: estat hettest).');
    if (G.reset && Number.isFinite(G.reset.p)) { const r = G.reset; if (r.p < a) add('warn', 'The model may miss a curve or an interaction', 'Ramsey RESET F(' + r.df + ', ' + r.df_r + ') = ' + this.fmt(r.F, 2) + ', p ' + this.fmtP(r.p) + ': powers of the fitted values add to the fit (Stata: estat ovtest).'); else add('ok', 'No sign of a missing curve', 'Ramsey RESET F(' + r.df + ', ' + r.df_r + ') = ' + this.fmt(r.F, 2) + ', p ' + this.fmtP(r.p) + ' (Stata: estat ovtest).'); }
    const flips = this.dgFlips(G), mxD = Math.max(...Array.from(G.I.cooksd).filter(Number.isFinite)), col = this.dgLabelCol();
    if (flips.length) add('warn', 'A few rows drive a conclusion', flips.map(f => this.dgTermLab(G, f.q)).join(', ') + (flips.length > 1 ? ' change' : ' changes') + ' significance without the ' + this.fmtN(G.big.length) + ' most influential rows — see Influence below.');
    else if (mxD > 1) add('warn', 'One row pulls hard on the fit', this.dgRowLab(G, G.top[0], col) + ' has a Cook’s distance of ' + this.fmt(mxD, 2) + ', above 1 — see Influence below.');
    else add('ok', 'No row drives the result', 'largest Cook’s distance ' + this.fmt(mxD, 2) + (G.big.length ? '; without the ' + this.fmtN(G.big.length) + ' rows above 4/N every predictor keeps its significance.' : '.'));
    return true;
  }
  // GM26 diagnostics end
