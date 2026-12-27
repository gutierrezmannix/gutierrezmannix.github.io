  // GM26 console commands begin
  // Console commands that print what Stata (or R) prints for the same command line (build .55).
  // - An `if` typed after a command applies to that command only. Commands that open a page set the Subgroup bar
  //   while they run; the next typed command puts back the Subgroup the user had (cxScopeIf). The Subgroup bar set
  //   with the mouse still applies to every command, as everywhere else on the page.
  // - summarize / mean / tabstat / correlate / pwcorr / tab1 / tab2 with several variables or options, and the
  //   pooled-variance t-test, are computed here and printed in Stata's layout (console entries of type "cx").
  // - tabulate with two variables opens the crosstab page and prints Stata's table with the options typed
  //   (frequencies by default; row, column, cell, chi2, V).
  // level(#) / conf.level on a t-test applies to that command only too: the next command puts back the confidence
  // level the user had (Settings, or  set level). Neither is restored when the user changed it in between.
  cxScopeIf(text) {
    if (this._cqSvyRerun) return false; // build .111: the re-run of a command whose svyset weight was just set aside
    // post-estimation (estat, margins, predict, test …) works on the last model, as in Stata: its if / weight stay until the next command
    if (/^\s*[.>]?\s*(estat|margins|marginsplot|predict|test|testparm|boottest|lincom|nlcom|contrast|pwcompare|linktest|dfbeta|lrtest|estimates|est|rvfplot|rvpplot|lvr2plot|avplot|avplots|lroc)\b/i.test(String(text || ''))) return false;
    const k = this._cxIf, lv = this._cxLevel, wv = this._cxW, patch = {}; this._cxIf = null; this._cxLevel = null; this._cxPending = null; this._cxW = null;
    if (wv && this.state.weightVar === wv.val) { patch.weightVar = wv.prev; patch.weightAuto = wv.prevAuto; } // a weight typed on a command applies to that command only, as in Stata
    if (k && JSON.stringify((this.state.subg && this.state.subg.all) || []) === k.sig) patch.subg = k.prev;
    if (lv && String(this.state.alphaSel) === lv.val) patch.alphaSel = lv.prev;
    if (!Object.keys(patch).length) return false;
    this.clearMemo(); this._cxQuiet = true;
    this.setState(patch, () => { this._cxQuiet = false; this.runCmdLine(text); });
    return true;
  }
  cxBareNumeric(name) { const raw = this._raw, i = raw ? raw.names.indexOf(name) : -1; return i >= 0 && raw.cols[i].k === 'n'; }
  // Stata varlists: names, x*, x?, a-b (a range in dataset order) and _all.
  // build .122: a variable as Stata finds it — its name, then a unique abbreviation (idcode for id, ln_wage for ln_w), as
  // Stata allows by default; an ambiguous one is not found. build .153: capitals count, as in Stata (N and n are two
  // variables; drop N dropped n)
  // build .154: the names import delimited gives the headings Stata cannot take: the letters it does not allow drop out
  // (Household income is Householdincome, my-var is myvar); one that begins with a digit, or a word Stata keeps, is v and its
  // column. The headings stay on the screen as they are in the file; ds and foreach hand these names on, and commands know them
  cxImpNames() {
    const raw = this._raw, key = raw.names.join('\u0001'); if (this._cxImp && this._cxImp.key === key) return this._cxImp.L;
    const RES = /^(_all|_b|byte|_coef|_cons|double|float|if|in|int|long|_n|_N|_pi|_pred|_rc|_skip|str\d*|strL|using|with)$/, dta = /\.(dta|z?sav)$/i.test(this.state.fileName || ''), used = new Set(raw.names), L = [];
    if (!dta) raw.names.forEach((v, j) => { if ((/^[\p{L}_][\p{L}\p{N}_]{0,31}$/u.test(v) && !RES.test(v)) || (this.state.genTags || {})[v]) return; let t = [...v.normalize('NFC').replace(/[^\p{L}\p{N}_]/gu, '')].slice(0, 32).join(''); if (!t || /^\p{N}/u.test(t) || RES.test(t) || used.has(t)) t = 'v' + (j + 1); if (used.has(t)) return; used.add(t); L.push([v, t]); });
    this._cxImp = { key, L }; return L;
  }
  cxImpName(v) { const q = this.cxImpNames().find(x => x[0] === v); return q ? q[1] : v; }
  cxVarFind(n) {
    const raw = this._raw, t = String(n || '').trim(); if (!t || !raw) return null;
    if (raw.names.includes(t)) return t;
    const st = this.stBadNames ? this.stBadNames().find(x => x[1] === t) : null; if (st) return st[0];   // build .154: Household_income, as the logged code writes the heading Household income
    const im = this.cxImpNames().find(x => x[1] === t || x[1].toLowerCase() === t); if (im) return im[0];
    if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]*$/u.test(t)) return null;
    const ab = raw.names.filter(x => x.startsWith(t)); return ab.length === 1 ? ab[0] : null;
  }
  cxVarlist(str) {
    const raw = this._raw, out = [], bad = [];
    const V = n => this.cxVarFind(n);
    for (const tk of String(str || '').trim().split(/\s+/).filter(Boolean)) {
      if (tk === '_all' || tk === '*') { out.push(...raw.names); continue; }
      if (/[*?]/.test(tk)) { const re = new RegExp('^' + tk.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$'); const hit = raw.names.filter(n => re.test(n)); if (hit.length) out.push(...hit); else bad.push(tk); continue; }
      if (/^[\p{L}\p{M}\p{N}_]+-[\p{L}\p{M}\p{N}_]+$/u.test(tk) && !V(tk)) { const [a, b] = tk.split('-').map(V), ia = raw.names.indexOf(a), ib = raw.names.indexOf(b); if (ia >= 0 && ib >= 0) { out.push(...raw.names.slice(Math.min(ia, ib), Math.max(ia, ib) + 1)); continue; } bad.push(tk); continue; }
      const v = V(tk); if (v) out.push(v); else bad.push(tk);
    }
    return { vars: [...new Set(out)], bad };
  }
  // Rows used by a console command: the page filter and Subgroup bar, and the command's own if.
  cxMaskFor(conds) {
    const base = this.mask(); let mk = base ? Uint8Array.from(base) : null;
    for (const c of conds || []) {
      const cm = this.condMask(c); if (!cm) throw new Error(c.v + ' not found');
      if (!mk) mk = Uint8Array.from(cm); else for (let i = 0; i < mk.length; i++) mk[i] &= cm[i];
    }
    return mk;
  }
  cxNum(name, mk) { const core = this.ctSplit && (this.ctSplit(name) || this.ctDateNum(name)) ? { a: this.ceNumA(name) } : this.numCore(name); if (!core) return null; const a = new Float64Array(core.a.length); for (let i = 0; i < a.length; i++) a[i] = (!mk || mk[i]) ? core.a[i] : NaN; return a; }
  cxLab(name, mk) {
    const core = this.valsCore(name); if (!core) return null; const E = this._E;
    const LM = this._E.labMap(this._raw, name), a = core.kind === 'num' ? Array.from(core.a, v => Number.isFinite(v) ? LM && LM.has && LM.has(v) ? String(LM.get(v)) : E.numLab(v) : null) : Array.from(core.a, v => v == null || v === '' ? null : String(v));
    if (mk) for (let i = 0; i < a.length; i++) if (!mk[i]) a[i] = null;
    return a;
  }
  cxWeights(wv, kind, mk) {
    if (!wv) return null; const m = this.state.cols.find(c => c.name === wv); if (!m) return null;
    // build .122: frequency weights are counts — used as they are (weightArr rescales to mean 1, right for aweights), and
    // whole numbers, as Stata requires
    if (kind === 'fw') { const col = this._raw.cols[this._raw.names.indexOf(wv)], out = new Float64Array(this._raw.n);
      for (let i = 0; i < out.length; i++) { const v = col.k === 'n' ? col.a[i] : Number(col.a[i]); out[i] = (!mk || mk[i]) && Number.isFinite(v) && v > 0 ? v : NaN; if (Number.isFinite(out[i]) && out[i] !== Math.round(out[i])) throw new Error('may not use noninteger frequency weights (' + wv + ' = ' + v + ')'); }
      return out; }
    const w = this._E.weightArr(this._raw, m); if (!w) return null;
    const out = new Float64Array(w.length); for (let i = 0; i < w.length; i++) out[i] = (!mk || mk[i]) && w[i] > 0 ? w[i] : NaN; return out;
  }
  // Text values that are numbers written with a decimal comma or thousands separators: the destring that reads them.
  cxTextNumberHint(name) {
    const raw = this._raw, i = raw ? raw.names.indexOf(name) : -1; if (i < 0 || raw.cols[i].k !== 's') return '';
    const a = raw.cols[i].a; let seen = 0, dec = 0, thou = 0, ex = '';
    for (let r = 0; r < a.length && seen < 400; r++) { const v = String(a[r] == null ? '' : a[r]).trim(); if (!v || v === '.' || /^(NA|N\/A|na|n\/a|NULL|null)$/.test(v)) continue; seen++; if (/^[-+]?\d+,\d+$/.test(v) && !/^[-+]?\d{1,3},\d{3}$/.test(v)) { dec++; ex = ex || v; } else if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) { thou++; ex = ex || v; } }
    if (!seen || (dec + thou) / seen < 0.5) return '';
    return dec >= thou
      ? name + ' is stored as text: values such as "' + ex + '" use a decimal comma. Convert it with  destring ' + name + ', replace dpcomma'
      : name + ' is stored as text: values such as "' + ex + '" use commas between thousands. Convert it with  destring ' + name + ', replace ignore(",")';
  }
  // Stata command text with the conditions in place of @IF@ (the typed if plus the Subgroup bar).
  cxCmd(d, dial) {
    const conds = [...(d.sg || []), ...(d.ifc || [])];
    // build .158: tabulate, generate(): the new variables go to the data, not to the subset of the if
    if (dial !== 'stata' && d.gen) { const w = conds.map(c => this.condExpr(c, 'r')).filter(Boolean).join(' & '), v = this.cdRq(d.gen.v); return this.withIf(d.r, conds, 'r') + '\nx <- ' + (w ? 'with(df, ifelse(' + w + ', ' + v + ', NA))' : 'df$' + v) + '; k <- sort(unique(x)); for (j in seq_along(k)) df[[paste0("' + d.gen.stub + '", j)]] <- as.integer(x == k[j])'; }
    if (dial !== 'stata') return this.withIf(d.r, conds, 'r');
    const ex = conds.map(c => this.condExpr(c, 'stata')).filter(Boolean).join(' & ');
    return String(d.stata).replace('@IF@', ex ? ' if ' + ex : '').replace(/@AND@/g, ex ? ' & ' + ex : '');
  }
  cxSplit(s) {
    // "verb varlist [if exp] [weight] [, options]" → parts (Stata's order)
    let body = s, opt = '', wt = '';
    const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1).trim(); body = body.slice(0, ci); }
    // build .122: [w=] / [weight=] is Stata's default weight, analytic for these commands (it was left in the varlist)
    const wm = body.match(/\[\s*(pw|aw|fw|iw|pweight|aweight|fweight|iweight|w|weight)\s*=\s*([^\]]+)\]/i); if (wm) { wt = /^w(eight)?$/i.test(wm[1]) ? 'aw' : wm[1].slice(0, 1).toLowerCase() + 'w'; body = body.replace(wm[0], ' '); }
    const im = body.match(/\s+if\s+(.+)$/); const ifs = im ? im[1].trim() : ''; if (im) body = body.slice(0, im.index);
    const toks = body.trim().split(/\s+/).filter(Boolean);
    return { verb: toks.shift() || '', toks, ifs, wt, wv: wm ? wm[2].trim() : '', wdef: !!(wm && /^w(eight)?$/i.test(wm[1])), opt };
  }
  // build .122: the comma that starts the options — the first one outside ( ) [ ] and quotes, so a condition such as
  // inlist(x, 1, 2) stays in the if
  cxTopComma(str) { let dep = 0, q = false; for (let i = 0; i < str.length; i++) { const ch = str[i]; if (ch === '"') q = !q; else if (q) continue; else if (ch === '(' || ch === '[') dep++; else if (ch === ')' || ch === ']') dep = Math.max(0, dep - 1); else if (ch === ',' && dep === 0) return i; } return -1; }
  // build .153: brackets inside an option are kept whole (at(0(10)50), label(lbl, replace)), and text in quotes
  cxOpts(optStr) {
    const O = {}, t = String(optStr || ''); let i = 0, m;
    while (i < t.length) { if (!(m = /^(\w+)\s*/.exec(t.slice(i)))) { i++; continue; } const k = m[1].toLowerCase(); i += m[0].length; if (t[i] !== '(') { O[k] = true; continue; } let d = 0, q = false, j = i; for (; j < t.length; j++) { const c = t[j]; if (c === '"') q = !q; else if (q) continue; else if (c === '(') d++; else if (c === ')' && !--d) break; } O[k] = t.slice(i + 1, j).trim(); i = j + 1; }
    return O;
  }
  cxRows(rows, every) { const out = []; rows.forEach((r, i) => { if (i && every && i % every === 0) out.push(null); out.push(r); }); return out; }
  // ---- the commands ----
  cxRun(kind, s, ctx) {
    const P = this.cxSplit(s), O = this.cxOpts(P.opt), S = this.state, E = this._E, fail = ctx.fail;
    let conds = [];
    if (P.ifs) { const r = this.stataConds(P.ifs); if (r.err) return fail(r.err); conds = r.conds; }
    let L; try { L = kind === 'ttestpool' ? { vars: [], bad: [] } : (/^(summarize|correlate|pwcorr|mean)$/.test(kind) && this.ctVars && this.ctVars(P.toks.join(' '))) || this.cxVarlist(P.toks.join(' ')); } catch (e) { return fail(e.message); }   // build .154: L.y D.y too
    if (L.bad.length) return fail(this.cxMissing(L.bad[0]));
    let wv = '', wt = P.wt;
    if (P.wv) { wv = this.cxVarFind(P.wv); if (!wv) return fail(this.cxMissing(P.wv)); }
    else if (S.weightVar) { wv = S.weightVar; wt = kind === 'mean' ? 'pw' : 'aw'; }
    if (kind === 'mean' && wv && (wt === 'iw' || (wt === 'aw' && P.verb.toLowerCase() === 'total'))) return fail(wt === 'aw' ? 'aweights not allowed' : 'iweights are not available here with ' + P.verb + '. Nothing was run.');
    let mk; try { mk = this.cxMaskFor(conds); } catch (e) { return fail(e.message); }
    let w = null; try { w = wv ? this.cxWeights(wv, wt, mk) : null; } catch (e) { return fail(e.message); }
    const wtxt = wv ? ' [' + wt + '=' + wv + ']' : '', otxt = P.opt ? ', ' + P.opt : '';
    const verb = P.verb.toLowerCase(), q = v => '"' + v + '"', rvec = vs => 'df[, c(' + vs.map(q).join(', ') + ')]';
    let vars = L.vars, out, T = null, T0gen = null;
    // build .153: Stata's option names and abbreviations; an option it has and the calculator does not is refused
    const SP = { summarize: [['Detail', 'MEANonly', 'Format', 'SEParator'], ['collect', 'noempty', 'NOEMPTYcells', 'BASElevels', 'ALLBASElevels', 'NOOMITted', 'VSQUISH', 'FVWRAP', 'FVWRAPON']], correlate: [['Means', 'NOFormat', 'Covariance', 'Wrap'], ['collect']], pwcorr: [['Obs', 'SIG', 'Print', 'STar', 'Bonferroni', 'SIDak', 'LISTwise', 'CASEwise'], ['collect']], mean: [['Over', 'Level', 'noheader', 'NOHEADer'], ['stdize', 'stdweight', 'nostdrescale', 'dofsubpop', 'vce', 'coeflegend', 'nolegend', 'collect']], tab1: [this.tqTabSpec(), ['PLot', 'matcell', 'matrow', 'collect']] }[kind];
    if (SP) { try { T = this.tqSpec(P.opt, SP[0], SP[1], verb); } catch (e) { return fail(e.message); } } if (kind === 'tab2') { try { T = this.tqTab2Opts(P.opt, verb); } catch (e) { return fail(e.message); } }
    try {
      if (kind === 'summarize' || kind === 'mean' || kind === 'tabstat') {
        // build .132: summarize without a varlist lists every variable, strings with Obs 0, as Stata (they were left out)
        if (!vars.length) vars = kind === 'summarize' ? this._raw.names.slice() : this._raw.names.filter((n, i) => this._raw.cols[i].k === 'n');
        if (kind === 'summarize' && wt === 'pw') return fail('pweights may not be used with summarize — use  mean ' + vars.join(' ') + ' [pw=' + wv + ']');
        if (kind === 'summarize' && T.meanonly) { if (T.detail) return fail('options detail and meanonly may not be combined'); this.cxSum(vars, mk, w, wt, wv, {}); { const r = this._cpR || {}; this._cpR = { N: r.N || 0, sum_w: r.sum_w || 0, sum: r.sum || 0, ...(r.N ? { mean: r.mean, min: r.min, max: r.max } : {}) }; } this.pushLog({ t: 'cx', stata: verb + ' ' + P.toks.join(' ') + '@IF@' + wtxt + otxt, r: 'mean(df$' + vars[vars.length - 1] + ', na.rm = TRUE)', ifc: conds, tbl: '', res: '', expl: 'The mean is stored in r(); nothing is printed' }); return ctx.done(s, { mfPane: 'output', mfDock: true, mfMobile: 'dock' }); }
        if (kind === 'summarize') out = T.detail ? this.cxSumDetail(vars, mk, w, wt, wv, T) : this.cxSum(vars, mk, w, wt, wv, T);
        else if (kind === 'mean') {   // build .154: level(), and over() with weights (they were ignored or refused)
          const lv = T.level === undefined ? 100 * (1 - this.alpha()) : Number(T.level); if (T.level === true || !(lv >= 10 && lv <= 99.99)) return fail('level() must be between 10 and 99.99 inclusive'); const ov = T.over === undefined ? { vars: [], bad: [] } : this.cxVarlist(String(T.over === true ? '' : T.over)); if (ov.bad.length) return fail('variable ' + ov.bad[0] + ' not found'); if (T.over !== undefined && !ov.vars.length) return fail('option over() incorrectly specified');
          if (ov.vars.length) this.ceFvCheck(ov.vars, P.ifs, true);
          out = this.tqMean(vars, ov.vars, mk, wv ? this.tqRaw(wv, wt, mk).a : null, wt, { alpha: 1 - lv / 100, total: verb === 'total', noheader: !!T.noheader }); }
        else { if (wv && !/^(aw|fw)$/.test(wt)) return fail({ pw: 'pweight', iw: 'iweight' }[wt] + 's not allowed with tabstat; it takes aweights and fweights, as Stata'); out = this.tqTabstat(vars, mk, wv ? this.tqRaw(wv, wt, mk) : null, P.opt); this._cpR = out.r; }
        const what = kind === 'mean' ? (verb === 'total' ? 'Totals' : 'Means') + ' with standard errors and ' + Math.round((1 - this.alpha()) * 100) + '% confidence intervals' : kind === 'tabstat' ? 'Table of statistics' : T && T.detail ? 'Detailed summary statistics (percentiles, smallest and largest values, skewness, kurtosis)' : 'Summary statistics (observations, mean, SD, min, max)';
        out.expl = what + ' for ' + (vars.length > 4 ? vars.length + ' variables' : vars.join(', ')) + (wv ? ', weighted by ' + wv : '');
        out.stata = verb + (P.toks.length ? ' ' + P.toks.join(' ') : '') + '@IF@' + wtxt + otxt;
        if (kind === 'mean') out.expl = out.expl.replace(/\d+% confidence/, +(T.level === undefined ? 100 * (1 - this.alpha()) : Number(T.level)).toFixed(2) + '% confidence');
        out.r = kind === 'mean' ? this.crMeans(vars, T.over ? this.cxVarlist(String(T.over)).vars : [], wv, wv ? wt : '', T.level === undefined ? 100 * (1 - this.alpha()) : Number(T.level), verb === 'total') : kind === 'tabstat' ? this.crTabstat(vars, this.tqSpec(P.opt, ['BY', 'STATistics', 'STATS', 'Statistics', 'LAbelwidth', 'VArwidth', 'Columns', 'Format', 'CAsewise', 'NOTotal', 'Missing', 'NOSEParator', 'LOngstub', 'save'], [], 'tabstat'), wv, wt) : this.crSummarize(vars, T, wv, wt);   // build .158: src/console-r.js
      } else if (kind === 'correlate' || kind === 'pwcorr') {
        if (vars.length < 2) return fail(verb + ' needs at least two variables, e.g.  ' + verb + ' x y z');
        if (wv && !/^(aw|fw)$/.test(wt)) return fail({ pw: 'pweight', iw: 'iweight' }[wt] + 's not allowed with ' + verb + '; it takes aweights and fweights, as Stata');
        const WC = wv ? this.tqRaw(wv, wt, mk) : null; out = kind === 'correlate' ? this.cxCorrelate(vars, mk, WC, !!T.covariance, T) : this.cxPwcorr(vars, mk, WC, T); if (out.r) this._cpR = out.r;
        if (kind === 'correlate' && wv && wt === 'aw' && out.tbl) { const cs = vars.map(v => this.cxNum(v, mk)), wc = this.cxNum(wv, mk); let t = 0; for (let i = 0; i < wc.length; i++) if (Number.isFinite(wc[i]) && Number.isFinite(w[i]) && cs.every(a => Number.isFinite(a[i]))) t += wc[i]; out.tbl = '(sum of wgt is ' + (Number.isInteger(+t.toPrecision(12)) ? this.fmtN(+t.toPrecision(12)) : this.cePop(t)) + ')\n' + out.tbl; }   // build .153
        out.expl = kind === 'correlate' ? 'Correlation matrix of ' + vars.join(', ') + ' using only rows complete on every variable' : 'Pairwise correlations of ' + vars.join(', ') + ': each pair uses all rows complete for that pair' + (O.sig ? ', with p-values' : '');
        out.stata = verb + ' ' + P.toks.join(' ') + '@IF@' + wtxt + otxt;
        out.r = this.crCorrelate(vars, T || {}, wv, wt, kind === 'pwcorr');
      } else if (T && T.summarize !== undefined) {
        // build .123: tabulate x [z], summarize(y) — the mean, standard deviation and frequency of y in each category
        const yl = this.cxVarlist(String(T.summarize === true ? '' : T.summarize)); if (yl.bad.length || yl.vars.length !== 1) return fail('summarize() takes one numeric variable, e.g.  tabulate foreign, summarize(mpg)');
        if (vars.length > 2) return fail('tabulate …, summarize() takes one or two variables'); if (wv && !/^(aw|fw)$/.test(wt)) return fail({ pw: 'pweight', iw: 'iweight' }[wt] + 's not allowed');
        const yv = yl.vars[0], R1 = this.tqTabSum(vars, yv, mk, wv ? this.tqRaw(wv, wt, mk) : null, T); out = { tbl: R1.tbl, res: 'means of ' + yv + ' by ' + vars.join(' and ') }; this._cpR = R1.r;
        out.expl = 'Mean, standard deviation and count of ' + yv + ' in each category of ' + vars.join(' and '); out.stata = verb + ' ' + P.toks.join(' ') + '@IF@' + wtxt + otxt;
        out.r = this.crTabSum(yv, vars, wv, wt);
      } else if (kind === 'tab1') {
        if (!vars.length) return fail('tab1 needs a variable'); if (wt === 'pw' && wv) return fail('pweights not allowed; for survey weights:  svyset [pw=' + wv + ']  and then  svy: tabulate ' + vars[0]);
        if (T.means || T.standard || T.freq || T.obs || T.nomeans || T.nostandard || T.noobs) return fail('means, standard, freq and obs go with summarize(), e.g.  tabulate foreign, summarize(mpg)');
        // build .133: tabulate x, generate(stub) makes stub1, stub2 … (1 in that category, 0 in the others), as Stata
        let made = '';
        if (T.generate !== undefined) { if (vars.length !== 1 || T.generate === true) return fail('generate() needs a stub, e.g.  tabulate region, generate(reg)'); if (/^tab1$/i.test(verb)) return fail('tab1 does not take generate(); use  tabulate ' + vars[0] + ', generate(stub)'); }
        const W1 = wv ? this.tqRaw(wv, wt, mk) : null, TT = vars.map(v => this.tqTab1(v, mk, W1, T)); this._cpR = TT[TT.length - 1].r;
        if (T.generate !== undefined) { const r = this.cxTabGen(vars[0], String(T.generate).trim(), mk); if (r.error) return fail(r.error); made = r.made; }
        out = { tbl: TT.map((x, j) => (vars.length > 1 ? '-> tabulation of ' + vars[j] + ' ' + (wtxt ? wtxt.trim() + ' ' : '') + '\n\n' : '') + x.tbl).join('\n\n'), res: vars.length + ' frequency table' + (vars.length === 1 ? '' : 's') + (made ? ' · made ' + made : '') };
        out.expl = 'Frequency table of ' + vars.join(', '); out.stata = verb + ' ' + P.toks.join(' ') + '@IF@' + wtxt + otxt; out.r = vars.map(v => this.crTab1(v, T, wv, wt)).join('\n') + ''; if (T.generate !== undefined) T0gen = { v: vars[0], stub: String(T.generate).trim() };
      } else if (kind === 'tab2') {
        if (vars.length < 2) return fail('tab2 needs at least two variables'); if (wt === 'pw' && wv) return fail('pweights not allowed; for survey weights:  svyset [pw=' + wv + ']  and then  svy: tabulate ' + vars[0] + ' ' + vars[1]);
        const one = vars.length === 2 && !/^tab2$/i.test(verb);   // build .122: tabulate a b [fw=w] comes here — one table, no tab2 header
        const W2 = wv ? this.tqRaw(wv, wt, mk) : null, tabs = []; for (let i = 0; i < (T.firstonly ? 1 : vars.length); i++) for (let j = i + 1; j < vars.length; j++) { const t = this.tqTab2(vars[i], vars[j], mk, W2, T); if (t.error) return fail(t.error); this._cpR = t.r; tabs.push((one ? '' : '-> tabulation of ' + vars[i] + ' by ' + vars[j] + '\n\n') + t.tbl); }
        out = { tbl: tabs.join('\n\n'), res: one ? 'two-way table' : tabs.length + ' two-way tables' };
        out.expl = one ? 'Two-way table of ' + vars.join(' by ') : 'Two-way tables of every pair of ' + vars.join(', '); out.stata = (one ? verb : 'tab2') + ' ' + P.toks.join(' ') + '@IF@' + wtxt + otxt; out.r = (T.firstonly ? [[0, 1]] : vars.flatMap((_, i) => vars.slice(i + 1).map((_, j) => [i, i + 1 + j]))).map(([i, j]) => this.crTab2(vars[i], vars[j], T, wv, wt)).join('\n');
      } else if (kind === 'ttestpool') {
        if (wv) return fail('ttest does not take weights — clear the weight (Settings) or use  regress ' + ctx.y + ' i.' + ctx.g + ' [pw=' + wv + ']');
        const y = this.cxVarFind(ctx.y), g = ctx.y2 ? null : this.cxVarFind(ctx.g); if (!y) return fail('variable ' + ctx.y + ' not found'); if (!g && !ctx.y2) return fail('variable ' + ctx.g + ' not found');
        const lev = O.level ? Number(O.level) : NaN;
        out = this.cxTtestPooled(y, g, mk, ctx.alpha || (Number.isFinite(lev) && lev > 10 && lev < 100 ? 1 - lev / 100 : this.alpha()), !!ctx.welch, ctx); if (out.r) this._cpR = out.r;
        const between = g ? 'the 2 groups of ' + g : 'the variables ' + y + ' and ' + ctx.y2, opt = (g ? ['by(' + g + ')'] : ['unpaired']).concat(ctx.unequal && !ctx.welch ? ['unequal'] : [], ctx.welch ? ['welch'] : [], ctx.reverse ? ['reverse'] : [], O.level ? ['level(' + O.level + ')'] : []).join(' ');
        out.expl = ctx.welch || ctx.unequal ? 'Two-sample t-test with unequal variances and ' + (ctx.welch ? 'Welch’s (1947)' : 'Satterthwaite’s') + ' degrees of freedom: does the mean' + (g ? ' of ' + y : '') + ' differ between ' + between + '?' : 'Two-sample t-test with equal variances (pooled standard deviation): does the mean' + (g ? ' of ' + y : '') + ' differ between ' + between + '?';
        out.stata = 'ttest ' + y + (g ? '' : ' == ' + ctx.y2) + '@IF@, ' + opt;
        out.r = this.crTt({ kind: 'two', y, g, y2: ctx.y2, uneq: !!ctx.unequal, welch: !!ctx.welch, rev: !!ctx.reverse, n1: !!(ctx.unequal && g && (() => { const a = this.ceNumA(y), q = this.ceFac(g).a, n = new Map(); for (let i = 0; i < a.length; i++) if ((!mk || mk[i]) && Number.isFinite(a[i]) && this.ceOk(q[i])) n.set(q[i], (n.get(q[i]) || 0) + 1); return [...n.values()].some(v => v < 2); })()) }, 100 * (1 - (ctx.alpha || (Number.isFinite(lev) && lev > 10 && lev < 100 ? 1 - lev / 100 : this.alpha()))));   // build .158: src/console-r.js
        if (ctx.dial === 'r') out.stata = 'ttest ' + y + '@IF@, by(' + g + ')' + (ctx.alpha ? ' level(' + Math.round(100 * (1 - ctx.alpha)) + ')' : '');
      } else return fail('Unknown command');
    } catch (e) { return fail(e.message || String(e)); }
    if (out.error) return fail(out.error); if (this.ctTable) out.tbl = this.ctTable(out.tbl, vars);
    if (P.wdef && out.tbl && kind !== 'mean') out.tbl = '(' + (wt === 'fw' ? 'frequency' : 'analytic') + ' weights assumed)\n' + out.tbl;   // build .153
    this.pushLog({ t: 'cx', stata: out.stata, r: out.r, ifc: conds, ...(T0gen ? { gen: T0gen } : {}), tbl: out.tbl, res: out.res || '', expl: out.expl });
    const lab = (s.length > 70 ? s.slice(0, 68) + '…' : s) + (conds.length ? '   · the if applies to this command only' : '');
    return ctx.done(lab, { mfPane: 'output', mfDock: true, mfMobile: 'dock' });
  }
  // build .123: the Weight column is the sum of the weights as given (aweights are rescaled to mean 1 inside)
  cxSumRawW(a, w, wv) { const rc = wv && this._raw.cols[this._raw.names.indexOf(wv)]; if (!rc) return NaN; let t = 0; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && Number.isFinite(w[i])) { const v = rc.k === 'n' ? rc.a[i] : Number(rc.a[i]); if (Number.isFinite(v)) t += v; } return t; }
  // build .153: numbers in the display format given to a variable (format x %9.2fc); %9.0g without one
  cxOwnFmt(v) { const f = this._raw.vfmts && this._raw.vfmts[v] || this._raw.fmts && this._raw.fmts[v] || ''; const g = /^%-?\d+\.0g(c?)$/.exec(f); if (g) return x => Number.isFinite(x) ? this.tqNum(x, '%9.0g' + g[1]) : '.';
    if (/^%-?t?[cCdwmqhy]/.test(f) && this.cdIsDateFmt && this.cdIsDateFmt(f)) return (x, sd) => !Number.isFinite(x) ? '.' : sd ? this.stataG(x) : String(this.cdFmtDate(x, f)).trim();
    return /^%-?\d+\.\d+[fe]c?$/.test(f) ? x => { const t = this.cqFmt(x, f).trim(); return t.length > 10 ? this.stataG(x) : t; } : x => this.stataG(x); }   // build .154: %8.0gc keeps its commas, dates stay dates (not the sd), and a number too wide for its column goes back to %9.0g
  cxSum(vars, mk, w, wt, wv, O = {}) {
    const R = (v, n) => String(v).padStart(n), E = this._E, fw = wt === 'fw', notes = [];
    const head = w && !fw ? ['    Variable |     Obs      Weight        Mean   Std. dev.       Min        Max', '-------------+-----------------------------------------------------------------'] : ['    Variable |        Obs        Mean    Std. dev.       Min        Max', '-------------+---------------------------------------------------------'];
    let shown = 0;
    const rows = vars.map(v => {
      const nm = R(this.abbr(v, 12), 12), a = this.cxNum(v, mk), G = O.format ? this.cxOwnFmt(v) : x => this.stataG(x);
      if (!a) { this._cpR = { N: 0, sum_w: 0, sum: 0 }; const h = this.cxTextNumberHint(v); if (h) notes.push('note: ' + h); return nm + ' |' + R(0, w && !fw ? 8 : 11); }
      const s = E.descNum(a, w, true); if (!s.n) this._cpR = { N: 0, sum_w: 0, sum: 0 }; if (!s.n) return nm + ' |' + R(0, w && !fw ? 8 : 11); shown++; this._cpR = { N: s.n, sum_w: s.sw, mean: s.mean, Var: s.sd * s.sd, sd: s.sd, min: s.mn, max: s.mx, sum: s.mean * s.sw }; // r() for display / return list (build .106)
      // build .138: frequency weights — Obs is the sum of the weights and the sd divides by it minus one; r() as Stata's
      // (r(N) = r(sum_w) = the sum of the weights, r(Var) and r(sd) on it). It failed in build .136 and .137 ("Cannot read
      // properties of undefined"): the fast path stopped keeping the sorted copy cxSS read, so ss now comes with it
      if (fw) { const N = s.sw, Vr = N > 1 ? this.cxSS(s) / (N - 1) : NaN, sd = Math.sqrt(Vr); Object.assign(this._cpR, { N, sum_w: N, Var: Vr, sd }); return nm + ' |' + R(this.fmtN(N), 11) + R(G(s.mean), 12) + R(G(sd, 1), 12) + R(G(s.mn), 11) + R(G(s.mx), 11); }
      const swR = w && wv ? this.cxSumRawW(a, w, wv) : s.sw; if (w && wv) this._cpR.sum_w = swR;
      return w ? nm + ' |' + R(this.fmtN(s.n), 8) + R(Number.isInteger(swR) && swR < 1e11 ? String(swR) : G(swR), 12) + R(G(s.mean), 12) + R(G(s.sd, 1), 11) + R(G(s.mn), 11) + R(G(s.mx), 11) : nm + ' |' + R(this.fmtN(s.n), 11) + R(G(s.mean), 12) + R(G(s.sd, 1), 12) + R(G(s.mn), 11) + R(G(s.mx), 11);
    });
    // build .132: separator(#) — a rule every # rows (5 by default, 0 for none), as Stata; it was always 5
    const sv = O.separator !== undefined ? O.separator : O.sep, sep = sv === undefined || sv === true ? 5 : Math.max(0, Math.floor(Number(sv)) || 0);
    const tbl = [...head, ...(sep ? this.cxRows(rows, sep) : rows).map(r => r === null ? head[1] : r), ...notes].join('\n');
    return { tbl, res: shown + ' of ' + vars.length + ' variable' + (vars.length === 1 ? '' : 's') + ' summarized' };
  }
  cxSS(s) { if (!s.xs) return s.ss; let ss = 0; for (let i = 0; i < s.n; i++) ss += s.ws[i] * (s.xs[i] - s.mean) ** 2; return ss; }   // build .138: the fast path (descNum lite) brings ss itself
  cxPct(s, p) { const target = p * s.sw; let cum = 0; for (let i = 0; i < s.n; i++) { cum += s.ws[i]; if (cum >= target - 1e-9 * Math.max(1, s.sw)) { if (Math.abs(cum - target) < 1e-9 * Math.max(1, s.sw) && i + 1 < s.n) return (s.xs[i] + s.xs[i + 1]) / 2; return s.xs[i]; } } return s.xs[s.n - 1]; }
  cxSumDetail(vars, mk, w, wt, wv, O = {}) {
    const R = (v, n) => String(v).padStart(n), E = this._E, blocks = [];
    for (const v of vars) {
      const G = O.format ? this.cxOwnFmt(v) : x => this.stataG(x); this._cpR = { N: 0, sum_w: 0, sum: 0 };
      const a = this.cxNum(v, mk), lab = (this.effMeta(v) || {}).label || v;
      const title = ' '.repeat(Math.max(0, Math.floor((61 - Math.min(61, lab.length)) / 2))) + lab.slice(0, 61);
      if (!a) { const h = this.cxTextNumberHint(v); blocks.push(title + '\n' + '-'.repeat(61) + '\n' + (h ? 'note: ' + h : 'no observations (' + v + ' is text)')); continue; }
      const s = E.descNum(a, w); if (!s.n) { blocks.push(title + '\n' + '-'.repeat(61) + '\nno observations'); continue; }
      const sw = s.sw, m = s.mean; let m2 = 0, m3 = 0, m4 = 0;
      for (let i = 0; i < s.n; i++) { const d = s.xs[i] - m, wi = s.ws[i]; m2 += wi * d * d; m3 += wi * d * d * d; m4 += wi * d * d * d * d; }
      m2 /= sw; m3 /= sw; m4 /= sw;
      const sd = wt === 'fw' ? (sw > 1 ? Math.sqrt(m2 * sw / (sw - 1)) : NaN) : s.sd, obs = wt === 'fw' ? sw : s.n;
      // build .123: Sum of wgt. is the sum of the weights as given (aweights are rescaled to mean 1 for the computations,
      // which printed the number of rows: 50 for census [aw=pop], where Stata prints 225,907,472)
      let swRaw = sw; if (w && wv && wt !== 'fw') { const rc = this._raw.cols[this._raw.names.indexOf(wv)]; if (rc) { swRaw = 0; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && Number.isFinite(w[i])) { const v = rc.k === 'n' ? rc.a[i] : Number(rc.a[i]); if (Number.isFinite(v)) swRaw += v; } } }
      const P = [0.01, 0.05, 0.10, 0.25, 0.50, 0.75, 0.90, 0.95, 0.99].map(p => this.cxPct(s, p)), lbl = [' 1%', ' 5%', '10%', '25%', '50%', '75%', '90%', '95%', '99%'];
      this._cpR = { N: obs, sum_w: swRaw, mean: m, Var: sd * sd, sd, skewness: m3 / Math.pow(m2, 1.5), kurtosis: m4 / (m2 * m2), sum: m * sw, min: s.xs[0], max: s.xs[s.n - 1], p1: P[0], p5: P[1], p10: P[2], p25: P[3], p50: P[4], p75: P[5], p90: P[6], p95: P[7], p99: P[8] };
      const sm = i => i < s.n ? R(G(s.xs[i]), 15) : R('', 15), lg = i => s.n - 4 + i >= 0 && s.n - 4 + i < s.n ? R(G(s.xs[s.n - 4 + i]), 15) : R('', 15), side = (k, val) => '       ' + k.padEnd(12) + R(val, 11);
      const L = [title, '-'.repeat(61), '      Percentiles      Smallest',
        lbl[0] + R(G(P[0]), 13) + sm(0), lbl[1] + R(G(P[1]), 13) + sm(1), lbl[2] + R(G(P[2]), 13) + sm(2) + side('Obs', this.fmtN(obs)), lbl[3] + R(G(P[3]), 13) + sm(3) + side('Sum of wgt.', Number.isInteger(swRaw) ? wt === 'fw' || !w ? this.fmtN(swRaw) : String(swRaw) : G(swRaw)), '',
        lbl[4] + R(G(P[4]), 13) + R('', 15) + side('Mean', G(m)), ' '.repeat(24) + 'Largest' + side('Std. dev.', G(sd, 1)),
        lbl[5] + R(G(P[5]), 13) + lg(0), lbl[6] + R(G(P[6]), 13) + lg(1) + side('Variance', G(sd * sd, 1)), lbl[7] + R(G(P[7]), 13) + lg(2) + side('Skewness', G(m3 / Math.pow(m2, 1.5))), lbl[8] + R(G(P[8]), 13) + lg(3) + side('Kurtosis', G(m4 / (m2 * m2)))];
      blocks.push(L.map(x => x.replace(/\s+$/, '')).join('\n'));
    }
    return { tbl: blocks.join('\n\n'), res: 'detailed summary of ' + vars.length + ' variable' + (vars.length === 1 ? '' : 's') };
  }
  // build .153: the means as the last estimates, for test and lincom ([R] mean, example 2: test mpg@1.trt = mpg@2.trt)
  cxMeanE(est, ov, ys, N, w, fw, tot) {
    const n = this._raw.n, inC = est.map(q => { const m = new Uint8Array(n); q.is.forEach(i => { m[i] = 1; }); return m; }), same = (a, b) => est[a].cl.join('\u0001') === est[b].cl.join('\u0001');
    const Z = tot && est.map((q, a) => { const z = i => (inC[a][i] ? ys[q.k][i] * (w && !fw ? w[i] : 1) : 0), zb = tot.reduce((t, i) => t + z(i) * (fw ? w[i] : 1), 0) / N; return i => z(i) - zb; });   // build .154: totals
    const V = est.map((p, a) => Float64Array.from(est, (q, b) => { if (tot) return N / (N - 1) * tot.reduce((t, i) => t + Z[a](i) * Z[b](i) * (fw ? w[i] : 1), 0); if (!same(a, b)) return 0; const f = i => (ys[p.k][i] - p.m) * (ys[q.k][i] - q.m); return w && !fw ? N / (N - 1) * p.is.reduce((t, i) => t + w[i] * w[i] * f(i), 0) / (p.sw * q.sw) : p.is.reduce((t, i) => t + (w ? w[i] : 1) * f(i), 0) / (p.sw - 1) / p.sw; }));
    const first = {}, cols = est.map(q => { const bn = first[q.v] === undefined; first[q.v] = 1; return { name: ov.length ? 'c.' + q.v + '@' + ov.map((g, j) => q.code[j] + (bn ? 'bn' : '') + '.' + g).join('#') : q.v, parts: [{ v: q.v, f: false }, ...ov.map((g, j) => ({ v: g, f: true, code: q.code[j] }))], omit: '' }; }), sample = new Uint8Array(n); inC.forEach(m => m.forEach((x, i) => { if (x) sample[i] = 1; }));
    this._ceE = { cmd: tot ? 'total' : 'mean', title: (tot ? 'Total' : 'Mean') + ' estimation', depvar: tot ? 'Total' : 'Mean', cols, b: Float64Array.from(est, q => q.m), V, N, df_r: N - 1, ll: NaN, ll0: NaN, rank: est.length, family: '', link: 'identity', sample, w: w || null, wtype: w ? (fw ? 'fweight' : 'pweight') : '', vce: w && !fw ? 'robust' : 'analytic', vcetype: '', level: 95, notes: [], head: [], est: true }; this._ceLast = { kind: 'ce', cmd: tot ? 'total' : 'mean' };
  }
  // build .133: the indicator variables of tabulate …, generate(stub): stubk = (x == k-th value), missing where x is missing
  cxTabGen(v, stub, mk) {
    const raw = this._raw, E = this._E; if (!/^[A-Za-z_]\w{0,28}$/.test(stub)) return { error: stub + ' invalid name' };
    const a = this.cxLab(v, null), lv = this.cxOrder(v, [...new Set(a.filter((x, i) => x != null && x !== '' && (!mk || mk[i])))]);
    if (!lv.length) return { error: 'no observations' }; if (lv.length > 500) return { error: v + ' has ' + lv.length + ' values; too many variables to make' };
    const num = raw.cols[raw.names.indexOf(v)].k === 'n' && !(raw.vlabs && raw.vlabs[v] && raw.vlabs[v].size), names = lv.map((_, j) => stub + (j + 1)), clash = names.find(n => raw.names.includes(n)); if (clash) return { error: 'variable ' + clash + ' already defined' };
    this.snap('tabulate, generate(' + stub + ')');
    lv.forEach((l, j) => { const col = new Float64Array(raw.n); for (let i = 0; i < raw.n; i++) col[i] = a[i] == null || a[i] === '' || (mk && !mk[i]) ? NaN : a[i] === l ? 1 : 0; raw.names.push(names[j]); raw.labels.push(v + '==' + (num && Number.isFinite(+l) ? (+l).toFixed(4).padStart(11) : l)); raw.cols.push({ k: 'n', a: col }); });
    const idx = names.map(n => raw.names.indexOf(n)), cols = this.state.cols.concat(idx.map(i => Object.assign(E.profileCol(raw, i, this.state.autoScreen), { idx: i })));
    this._dataRev = (this._dataRev || 0) + 1; this.clearMemo(); this.setState({ cols, nRows: raw.n, dver: (this.state.dver || 0) + 1 });
    return { made: names.length > 2 ? names[0] + '–' + names[names.length - 1] : names.join(', ') };
  }
  cxCorrHead(vars) { const R = (v, n) => String(v).padStart(n); return [R('', 13) + '|' + vars.map(v => R(this.abbr(v, 8), 9)).join(''), '-------------+' + '-'.repeat(9 * vars.length)]; }
  // build .153: correlate and pwcorr with aweights and fweights as given (N is the sum of the frequency weights), r() as
  // Stata's; w is the raw weight, or an array rescaled to mean 1 from the Correlation matrix page
  cxCorrelate(vars, mk, w, cov, O = {}) {
    const R = (v, n) => String(v).padStart(n), W = !w ? null : w.kind ? w : { kind: 'aw', a: w }, K = vars.length;
    const arrs = vars.map(v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is text — correlate needs numeric variables'); return a; });
    const use = new Uint8Array(arrs[0].length); let rows = 0; for (let i = 0; i < use.length; i++) if (arrs.every(a => Number.isFinite(a[i])) && (!W || Number.isFinite(W.a[i]))) { use[i] = 1; rows++; } if (rows < 2) return { error: rows ? 'correlate: only one observation is complete on every variable' : 'no observations' };
    const C = vars.map((_, i) => vars.slice(0, i + 1).map((_2, j) => this.tqCorr(arrs[i], arrs[j], W, use))), n = C[0][0].n, f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', g = (i, j) => cov ? this.cqG0(C[i][j].cov, 8) : i === j ? (Number.isFinite(C[i][i].r) ? '1.0000' : '.') : f4(C[i][j].r);
    // means: the table that summarize prints, above the matrix ([R] correlate)
    const head = O.means ? ['    Variable |         Mean    Std. dev.          Min          Max', '-------------+----------------------------------------------------', ...vars.map((v, i) => { let lo = Infinity, hi = -Infinity; for (let k = 0; k < use.length; k++) if (use[k]) { lo = Math.min(lo, arrs[i][k]); hi = Math.max(hi, arrs[i][k]); } return R(this.abbr(v, 12), 12) + ' |' + [C[i][i].ma, C[i][i].sa, lo, hi].map(x => R(this.stataG(x), 13)).join(''); }), '', ''] : [];
    const mat = { rows: K, cols: K }, c = K > 1 ? C[1][0] : null, r = cov ? { N: n, cov_12: c.cov, Var_2: C[1][1].cov, Var_1: C[0][0].cov, C: mat } : { N: n, rho: c ? c.r : 1, C: mat };
    return { tbl: ['(obs=' + this.fmtN(n) + ')', '', ...head, ...this.cxCorrHead(vars), ...vars.map((v, i) => R(this.abbr(v, 12), 12) + ' |' + vars.slice(0, i + 1).map((_, j) => R(g(i, j), 9)).join(''))].join('\n'), r, res: K + ' × ' + K + (cov ? ' covariances' : ' correlations') + ' · n ' + this.fmtN(n) };
  }
  cxPwcorr(vars, mk, w, O) {
    const R = (v, n) => String(v).padStart(n), W = !w ? null : w.kind ? w : { kind: 'aw', a: w }, star = O.star ? Number(O.star) : NaN, sig = !!O.sig, obs = !!O.obs, prn = O.print ? Number(O.print) : NaN;
    // build .122: print(#) leaves out coefficients not significant at # (the diagonal stays); bonferroni / sidak adjust the
    // p-values for the number of pairs, for sig, star and print, as Stata
    const K = vars.length * (vars.length - 1) / 2, adj = p => !Number.isFinite(p) ? p : O.bonferroni ? Math.min(1, p * K) : O.sidak ? Math.min(1, 1 - Math.pow(1 - p, K)) : p;
    const arrs = vars.map(v => { const a = this.cxNum(v, mk); if (!a) throw new Error(v + ' is text — pwcorr needs numeric variables'); return a; }), use = O.listwise || O.casewise ? Uint8Array.from(arrs[0], (_, i) => arrs.every(a => Number.isFinite(a[i])) ? 1 : 0) : null;
    const C = vars.map((_, i) => vars.slice(0, i + 1).map((_2, j) => this.tqCorr(arrs[i], arrs[j], W, use))), f4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', out = [...this.cxCorrHead(vars)], blank = '             |';
    vars.forEach((v, i) => {
      const shown = j => j === i || !Number.isFinite(prn) || adj(C[i][j].p) <= prn;
      out.push(R(this.abbr(v, 12), 12) + ' | ' + vars.slice(0, i + 1).map((_, j) => { const c = C[i][j]; if (j === i) return R(Number.isFinite(c.r) ? '1.0000' : '.', 8) + ' '; if (!shown(j)) return ' '.repeat(9); return R(f4(c.r), 8) + (Number.isFinite(star) && adj(c.p) <= star ? '*' : ' '); }).join(''));
      if (sig) out.push(blank + vars.slice(0, i + 1).map((_, j) => j === i || !shown(j) ? R('', 9) : R(f4(adj(C[i][j].p)), 9)).join('').replace(/\s+$/, ''));
      if (obs) out.push(blank + vars.slice(0, i + 1).map((_, j) => !shown(j) ? R('', 9) : R(C[i][j].n, 9)).join(''));
      if (sig || obs) out.push(blank);
    });
    const mat = { rows: vars.length, cols: vars.length }, c = vars.length > 1 ? C[1][0] : C[0][0];
    return { tbl: out.map(x => x.replace(/\s+$/, '')).join('\n'), r: { N: c.n, rho: c.r, Nobs: mat, C: mat, ...(sig || Number.isFinite(star) || Number.isFinite(prn) ? { sig: mat } : {}) }, res: vars.length + ' variables, pairwise' };
  }
  cxOrder(name, labels) { return this.descOrder(name, labels.map(l => ({ label: l }))).map(r => r.label); }
  // the table above oneway …, tabulate (the t-tests and one-way page logs it): tabulate g, summarize(y)
  cxTabSum(v, yv, ya, mk, O, w) { return this.tqTabSum([v], yv, mk, w ? this.tqRaw(w, 'aw', mk) : null, O || {}).tbl; }
  // text wrapped at spaces to a width; the label of a variable (its name without one) down a table's first column
  cxWrap(t, wd) { const L2 = []; let cur = ''; for (const wd0 of String(t).split(/\s+/).filter(Boolean)) { let word = wd0; while (word.length > wd) { if (cur) { L2.push(cur); cur = ''; } L2.push(word.slice(0, wd)); word = word.slice(wd); } if (!word) continue; if (!cur) cur = word; else if ((cur + ' ' + word).length <= wd) cur += ' ' + word; else { L2.push(cur); cur = word; } } if (cur) L2.push(cur); return L2.length ? L2 : ['']; }
  cxStub(v, wd) { const t = (this.effMeta(v) || {}).label; return t ? this.cxWrap(t, wd) : [this.abbr(v, wd)]; }
  // Two-way table in Stata's layout (console-tables.js); w is a weight rescaled to mean 1, as the page keeps it
  cxTab2(yv, xv, mk, w, O) { return this.tqTab2(yv, xv, mk, w ? (w.kind ? w : { kind: 'aw', a: w }) : null, Object.assign({}, O, { column: O.column || O.col, chi2: O.chi2 || O.chi })); }
  // The crosstab entry logged by the page (tabulate y x): Stata's table with the options typed in the console,
  // or column percentages with chi2 when the table was made with the mouse.
  cxCtTable(d) {
    const mk = this.mask(), w = this.wArr(), O = d.cxo || { column: true, chi2: !w };   // build .153: no chi2 with aweights, as in Stata
    const r = this.cxTab2(d.y, d.x, mk, w ? Float64Array.from(w, v => v > 0 ? v : NaN) : null, O);
    return r.error ? '' : r.tbl;
  }
  cxPend(kind, toks, s) {
    const P = this.cxSplit(s), stata = P.verb.toLowerCase() + ' ' + P.toks.join(' ') + '@IF@' + (P.wv ? ' [' + P.wt + '=' + P.wv + ']' : '') + (P.opt ? ', ' + P.opt : '');
    const O = this.cxOpts(P.opt), V = n => this.cxVarFind(n) || n;
    this.setState({ conSig: '' }); // log the table again even when the same crosstab is already on screen
    // build .153: r() of the table, and what Stata refuses is said before the page opens
    let wq = ''; try { const T = this.tqTab2Opts(P.opt, P.verb), wv = wq = P.wv ? this._raw.names.find(n => n.toLowerCase() === P.wv.toLowerCase()) : this.state.weightVar, mk = this.tqMask(P.ifs), t = this.tqTab2(V(toks[0]), V(toks[1]), mk, wv ? this.tqRaw(wv, 'aw', mk) : null, T); if (t.error) return t.error; this._cpR = t.r; O.column = !!T.column; O.chi2 = !!T.chi2; O.nofreq = !!T.nofreq; O.row = !!T.row; O.cell = !!T.cell; O.v = !!T.v; O.missing = !!T.missing; } catch (e) { return e.message; }
    this._cxPending = { t: kind, y: V(toks[0]), x: V(toks[1]), opts: O, stata, r: this.crTab2(V(toks[0]), V(toks[1]), O, wq, 'aw'), at: Date.now() };
  }
  cxAdopt(d) {
    const p = this._cxPending; if (!d || !p || Date.now() - p.at > 15000 || d.t !== p.t || d.x !== p.x || d.y !== p.y) return d;
    this._cxPending = null; return Object.assign({}, d, { cxStata: p.stata, cxR: p.r, cxo: p.opts });
  }
  // Student's pooled test (Stata's default), or with welch: unequal variances and Welch's (1947) degrees of freedom.
  // build .153: unequal (Satterthwaite), reverse, and two variables with unpaired; r() with Stata's names, in its order
  cxTtestPooled(y, g, mk, alpha, welch, o = {}) {
    const E = this._E, R = (v, n) => String(v).padStart(n), G = v => this.stataG(v), p4 = v => Number.isFinite(v) ? v.toFixed(4) : '.', ab = v => { v = String(v); return v.length > 8 ? v.slice(0, 6) + '~' + v.slice(-1) : v; }, gl = v => o.y2 ? ab(v) : String(v).slice(0, 8);   // build .154: a value label is cut at 8 letters, a variable's name keeps its last one
    const ya = this.cxNum(y, mk); if (!ya) return { error: y + ' is text — the t-test needs a numeric outcome' };
    let parts; if (o.y2) { const yb = this.cxNum(o.y2, mk); if (!yb) return { error: o.y2 + ' is text — the t-test needs a numeric outcome' }; parts = [[y, Array.from(ya).filter(Number.isFinite)], [o.y2, Array.from(yb).filter(Number.isFinite)]]; }
    else { const C = this.tqCat(g, mk, {}), hit = C.lv.map((_, k) => k).filter(k => ya.some((x, i) => C.code[i] === k && Number.isFinite(x))); if (hit.length !== 2) return { error: hit.length > 2 ? 'more than 2 groups found, only 2 allowed\n(' + g + ' has ' + hit.length + ' groups with data here; for more than two use  oneway ' + y + ' ' + g + ')' : hit.length + ' group' + (hit.length === 1 ? '' : 's') + ' found, 2 required' }; if (o.reverse) hit.reverse(); parts = hit.map(k => [C.lv[k].t, Array.from(ya).filter((x, i) => C.code[i] === k && Number.isFinite(x))]); }
    const grp = parts.map(([l, xs]) => { const n = xs.length, m = xs.reduce((a, b) => a + b, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : NaN; return { label: l, n, mean: m, sd, xs }; }), uneq = welch || !!o.unequal;
    if (grp.some(x => x.n < 1) || grp.every(x => x.n < 2)) return { error: 'insufficient observations — each group needs at least 2 observations' };
    const [a, b] = grp, all = a.xs.concat(b.xs), N = all.length, M = all.reduce((s, v) => s + v, 0) / N, lone = uneq && grp.some(x => x.n < 2), SD = lone ? NaN : Math.sqrt(all.reduce((s, v) => s + (v - M) ** 2, 0) / (N - 1));
    const va = a.sd ** 2 / a.n, vb = b.sd ** 2 / b.n, df = welch ? -2 + (va + vb) ** 2 / (va ** 2 / (a.n + 1) + vb ** 2 / (b.n + 1)) : uneq ? (va + vb) ** 2 / (va ** 2 / (a.n - 1) + vb ** 2 / (b.n - 1)) : a.n + b.n - 2, sp = Math.sqrt(((a.n > 1 ? (a.n - 1) * a.sd ** 2 : 0) + (b.n > 1 ? (b.n - 1) * b.sd ** 2 : 0)) / (a.n + b.n - 2)), se = uneq ? Math.sqrt(va + vb) : sp * Math.sqrt(1 / a.n + 1 / b.n), diff = a.mean - b.mean, t = diff / se, p = E.pT(t, df);
    if (!(se > 0) && !lone) return { error: 'no variation inside the groups' };   // build .154: one case in a group with unequal: Stata prints the table with missing values
    const pct = Math.round((1 - alpha) * 100), cr = E.critInv(alpha, df), lo = t < 0 ? p / 2 : 1 - p / 2;
    const row = (lab, n, m, sd) => { const s2 = sd / Math.sqrt(n), c = n > 1 ? E.critInv(alpha, n - 1) : NaN; return R(lab, 8) + ' |' + R(this.fmtN(n), 8) + R(G(m), 12) + R(G(s2), 12) + R(G(sd), 12) + R(G(m - c * s2), 12) + R(G(m + c * s2), 12); };
    const dash = '-'.repeat(78), mid = '---------+' + '-'.repeat(68);
    const tbl = ['Two-sample t test with ' + (uneq ? 'unequal' : 'equal') + ' variances', dash, (o.y2 ? 'Variable' : '   Group') + ' |     Obs        Mean    Std. err.   Std. dev.   [' + pct + '% conf. interval]', mid, row(gl(a.label), a.n, a.mean, a.sd), row(gl(b.label), b.n, b.mean, b.sd), mid, row('Combined', N, M, SD), mid,
      R('diff', 8) + ' |' + R('', 8) + R(G(diff), 12) + R(G(se), 12) + R('', 12) + R(G(diff - cr * se), 12) + R(G(diff + cr * se), 12), dash,
      ('    diff = mean(' + gl(a.label) + ') - mean(' + gl(b.label) + ')').padEnd(66) + 't = ' + R(p4(t), 8), (uneq ? 'H0: diff = 0' + R((welch ? "Welch's" : "Satterthwaite's") + ' degrees of freedom = ', 58) + R(Number.isFinite(df) ? this.cqG0(df, 8) : '.', 8) : 'H0: diff = 0'.padEnd(49) + 'Degrees of freedom = ' + R(df, 8)), '',
      this.tqHa('Ha: diff < 0', 'Ha: diff != 0', 'Ha: diff > 0'), ' Pr(T < t) = ' + R(p4(lo), 6) + '         Pr(|T| > |t|) = ' + R(p4(p), 6) + '          Pr(T > t) = ' + R(p4(1 - lo), 6)].join('\n');
    const ci = (n, m, sd) => { const h = n > 1 ? E.critInv(alpha, n - 1) * sd / Math.sqrt(n) : NaN; return [m - h, m + h]; }, C1 = ci(a.n, a.mean, a.sd), C2 = ci(b.n, b.mean, b.sd), C0 = ci(N, M, SD);
    const r = { ub_diff: diff + cr * se, lb_diff: diff - cr * se, mu_diff: diff, ub_combined: C0[1], lb_combined: C0[0], se_combined: SD / Math.sqrt(N), mu_combined: M, N_combined: N, ub_2: C2[1], lb_2: C2[0], se_2: b.sd / Math.sqrt(b.n), ub_1: C1[1], lb_1: C1[0], se_1: a.sd / Math.sqrt(a.n), level: +(100 * (1 - alpha)).toFixed(6), sd: SD, sd_2: b.sd, sd_1: a.sd, se, p_u: 1 - lo, p_l: lo, p, t, df_t: df, mu_2: b.mean, N_2: b.n, mu_1: a.mean, N_1: a.n };
    return { tbl, r, res: 't(' + (uneq ? this.fmt(df, 2) : df) + ') = ' + this.fmt(t, 3) + ' · p = ' + this.fmtP(p) + (welch ? ' · unequal variances (Welch df)' : uneq ? ' · unequal variances' : ' · equal variances') };
  }
  cxImportCmd(dial) {
    const S = this.state, f = S.fileName || 'data.csv', c = (this._raw && this._raw.csv) || {}, xl = /\.(xlsx|xlsm|xltx|xltm|xls)$/i.test(f), sheet = this._xlsx && this._xlsx.name === f ? this._xlsx.sheet : '';
    const sav = /\.z?sav$/i.test(f);
    if (sav) return dial === 'stata' ? 'import spss using "' + f + '", clear' : 'library(haven); df <- read_sav("' + f + '")   # value labels kept with their codes, as read_dta does';
    if (dial === 'stata') {
      if (xl) return 'import excel "' + f + '",' + (sheet ? ' sheet("' + sheet + '")' : '') + ' firstrow clear';
      return 'import delimited "' + f + '",' + (c.delim === ';' ? ' delimiters(";")' : c.delim === '|' ? ' delimiters("|")' : '') + (c.decComma ? ' decimalseparator(,) groupseparator(.)' : '') + ' case(preserve) clear';   // build .153: Stata turns names to lowercase unless told not to
    }
    if (xl) return 'df <- as.data.frame(readxl::read_excel("' + f + '"' + (sheet ? ', sheet = "' + sheet + '"' : '') + '))';
    // build .158: names that read.csv() would change (my-var, 2020, _x) are kept as they are in the file
    const odd = n => typeof n === 'string' && !/^([A-Za-z]|\.(?![0-9]))[\w.]*$/.test(n), cn = ((this._raw && this._raw.names) || []).some(odd) || (S.log || []).some(d => d && (odd(d.from) || odd(d.old) || /(names\(df\)|df)\[*names\(df\) == "[^"]*[^\w."][^"]*"|names\(df\) == "[\d_]/.test(String(d.r || '')))) ? ', check.names = FALSE)' : ')';
    if (c.delim === ';') return c.decComma ? 'df <- read.csv2("' + f + '", na.strings = c("", "NA")' + cn : 'df <- read.csv("' + f + '", sep = ";", na.strings = c("", "NA")' + cn;
    if (c.delim === '\t') return 'df <- read.delim("' + f + '", na.strings = c("", "NA")' + cn;
    if (c.delim === '|') return 'df <- read.csv("' + f + '", sep = "|", na.strings = c("", "NA")' + cn;
    return 'df <- read.csv("' + f + '", na.strings = c("", "NA")' + cn;
  }
  // Small coefficients keep two significant digits instead of rounding to 0.00.
  cxNum2(v, d) { if (!Number.isFinite(v)) return ''; if (Math.abs(v) >= 1e5) return v.toExponential(2); if (v !== 0 && Math.abs(v) < 0.5 * Math.pow(10, -d)) return Number(v.toPrecision(2)).toString().replace(/^(-?)0\./, '$10.'); return v.toFixed(d); }
  // GM26 console commands end
