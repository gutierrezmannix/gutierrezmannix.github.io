  // GM26 console page begin
  // The console as its own page (build .103), laid out like Stata's main window: Review (the commands so far) on the
  // left, Results in the middle (oldest first, the whole session), Variables on the right, the command line at the
  // bottom. Opened from Console in the top bar or Ctrl+K; Esc or Back returns to the page underneath, which stays as
  // it was. The console records actions, not views: a typed command, a Run / Fit / Apply button, or Print in console.
  // Looking at a variable or switching tabs writes nothing (the Record switch brings the old behaviour back).
  cpArm(src) {
    // build .153: the model Run fits on the Regression page is the console's last model (test, margins, e())
    if (src === 'page' && this.state.tab === 'reg' && this._regRan && this._regRan === this.regSpec()) this._ceLast = { kind: 'reg', cmd: { ols: 'regress', logistic: 'logit', poisson: 'poisson', ologit: 'ologit' }[this.state.regModel] || 'regress' };
    this._cpArm = Date.now(); this._cpArmSrc = this._cpInner > 0 ? 'inner' : src || 'page'; }
  cpArmed() { return !!this.state.conAuto || !!(this._cpArm && Date.now() - this._cpArm < 8000); }
  cpTakeArm() { const s = this._cpArm ? (this._cpArmSrc || 'page') : 'page'; this._cpArm = 0; return s; }
  cpSrc() { if (this._cpInner > 0) return 'inner'; return this._cpEngBusy || (this._cpTyping && Date.now() - this._cpTyping < 3000) ? 'typed' : 'page'; }
  cpOpenPage() { this._cpBack = this.state.tab; this.setState({ cpOpen: true, mfNav: '', mfFile: false, menu: '' }, () => { try { window.scrollTo(0, 0); } catch (e) {} setTimeout(() => this._cpIn && this._cpIn.focus({ preventScroll: true }), 30); }); }
  cpClose() { this.setState({ cpOpen: false }); }
  // the view on screen, printed once (the Print in console button above each page)
  cpPrintView() { const d = this.descFor(); if (!d) { this.flash('Nothing on this page to print yet'); return; } this.cpArm('page'); this.setState({ conSig: '' }); this.flash('Printed in the console'); }
  // build .154: names are read as Stata reads them, capitals included; when the same name exists in other capitals, say so
  cpCase(msg) { { const t = /^(?:variable\s+)?([ldfs]\d*)\.([\p{L}_][\p{L}\p{M}\p{N}_]*) not found$/iu.exec(String(msg || '')); if (t && this._raw && this._raw.names.includes(t[2])) return msg + '\n(this command takes no ' + t[1] + '. here: make the variable first, for example  gen ' + t[1].toLowerCase() + '_' + t[2] + ' = ' + t[1] + '.' + t[2] + ')'; }
    const raw = this._raw, m = /^(?:variable\s+)?([\p{L}_][\p{L}\p{M}\p{N}_]*) not found$/u.exec(String(msg || '')); if (!m || !raw) return msg; const lc = m[1].toLowerCase(), o = raw.names.filter(x => x !== m[1] && x.toLowerCase() === lc); if (!o.length && this.stBadNames) o.push(...this.stBadNames().filter(x => x[1].toLowerCase() === lc).map(x => x[1])); return o.length ? msg + '\n(capital and small letters count: the data have ' + o.join(' and ') + (m[1] === lc && !/\.(dta|z?sav)$/i.test(this.state.fileName || '') ? '; rename *, lower  puts all names in small letters' : '') + ')' : msg + this.cpNear(m[1]); }
  // build .155: a name that is one letter off (two in a long one) from exactly one variable of the data; none for a variable that
  // is there (test educ, where the model has no educ)
  cpNear(w) {
    if (w.length < 4 || this._raw.names.includes(w)) return ''; const D = (a, b) => { const M = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) M[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { M[i][j] = Math.min(M[i - 1][j] + 1, M[i][j - 1] + 1, M[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) M[i][j] = Math.min(M[i][j], M[i - 2][j - 2] + 1); } return M[a.length][b.length]; };
    const max = w.length > 6 ? 2 : 1, lw = w.toLowerCase(), N = this._raw.names; if (N.length > 3000) return ''; const c = N.filter(x => Math.abs(x.length - w.length) <= max).map(x => [D(lw, x.toLowerCase()), x]).filter(q => q[0] <= max).sort((a, b) => a[0] - b[0]); return c.length && (c.length < 2 || c[1][0] > c[0][0]) ? '\n(did you mean  ' + c[0][1] + ' ?)' : '';
  }
  cpNote(cmd, msg, kind, raw) { if (kind === 'err') { this._cqErrN = (this._cqErrN || 0) + 1; msg = this.cpCase(msg); } const inner = this._cpInner > 0, run = !inner && cmd ? this._cpRunId : 0, typed = run ? this._cpRunText : ''; this.setState(s => ({ cpErrs: [...(s.cpErrs || []), { at: s.conLog.length, cmd, msg: msg || '', kind: kind || 'note', inner, raw: raw || '', run, typed }].slice(-300) })); }
  // build .111: a result of a typed command carries the command as typed (Review and the do-file show it, as Stata's)
  cpTag(entry) { const src = entry.src || this.cpSrc(); return src === 'typed' && this._cpRunText && !entry.typed ? { ...entry, typed: this._cpRunText, run: this._cpRunId } : entry; }
  cpTabName(t) { return ({ one: 'Univariate', two: 'Bivariate', corr: 'Correlation matrix', ttest: 't-tests', reg: 'Regression', plots: 'Charts', sem: 'SEM', ergm: 'Networks', text: 'Text analysis', predict: 'Predict', ts: 'Time series', data: 'Data', browse: 'Browse', analysis: 'Tests', maps: 'Maps' })[t] || 'the page'; }
  // run one line: what the console prints comes from the log; errors and notes are kept beside it, in order
  // build .160: [w=x] and [weight=x] are the weight a command takes when none is named, and Stata says which one it assumed: frequency weights in tabulate and
  // in the models for yes/no, ordered, unordered and count outcomes, analytic weights in the others (xtlogit, xtpcse and their like say it themselves)
  // build .163: a weight written as a formula, regress y x [pw=1/prob]. As in Stata, a temporary variable holds its values while the
  // command runs (named as it was typed, so the output, e(wexp) and the logged code show the formula) and is gone afterwards
  cpWexp(s) {
    const m = /\[\s*(pw|aw|fw|iw|pweights?|aweights?|fweights?|iweights?|w|weights?)\s*=/i.exec(String(s).replace(/"[^"]*"/g, q => '"' + '_'.repeat(q.length - 2) + '"')); if (!m || !this._raw) return null;
    let i = m.index + m[0].length, d = 1; const a = i; for (; i < s.length && d; i++) { if (s[i] === '[') d++; else if (s[i] === ']') d--; } if (d) return null;
    const neg = f => { if (/^i/i.test(m[1]) || this.cpIsGraphCmd(s)) return null; let mk = null; try { mk = this.tqMask(this.cxSplit(s).ifs); } catch (er) { mk = null; } let p = false, q = false; for (let k = 0; k < this._raw.n; k++) if (!mk || mk[k]) { const z = f(k); if (z > 0) p = true; else if (z < 0) q = true; } return p && q ? { error: 'negative weights encountered\n(a weight says how much a row counts, so it cannot be below 0)' } : null; };   // build .163: regress, logit and summarize left those rows out without a word
    const src = s.slice(a, i - 1).trim(); const v = (/^[a-z]\w*/.exec(s) || [''])[0], wv = this.cxVarFind(src); if (wv && !/^(svys\w*|st\w*)$/.test(v)) { const c = this._raw.cols[this._raw.names.indexOf(wv)]; if (c.k !== 'n') { const mm = this.cxNum(wv); if (!mm || !mm.some(Number.isFinite)) return { error: 'type mismatch\n(' + wv + ' is text; a weight is a number)' }; } else if (!this.cpIsGraphCmd(s) && !c.a.some(z => z > 0)) return { error: 'no observations\n(' + wv + ' has no value above 0)' }; else { const g = neg(k => c.a[k]); if (g) return g; } }
    if (!src || wv || /^[\p{L}_][\p{L}\p{M}\p{N}_]*$/u.test(src)) return null; const ex = src.replace(/("[^"]*")|\s+/g, (q, t) => t || ''), how = 'Make it first:  generate double wt = ' + src + '  and then type the weight as  wt';
    if (/^(g|ge|gen|gene|gener|genera|generat|generate|replace|egen|di|dis|disp|displ|displa|display|global|local|note|notes|label)$/.test(v)) return null;
    if (/^svys?e?t?$/.test(v)) return { error: (/^[\w.]+/.exec(src) || [src])[0] + ' invalid name\n(svyset takes a variable as the weight. ' + how + ')' };
    if (/^(stset|streset|st)$/.test(v) || this.cpIsGraphCmd(s) || /\]/.test(ex)) return { error: 'a weight is one variable here, not an expression. ' + how };
    const r = this.stataCond(src, { fn: true, values: true }); if (r.error) return { error: r.error }; if (r.str) return { error: 'type mismatch\n(' + src + ' gives text; a weight is a number)' };
    const raw = this._raw, x = new Float64Array(raw.n); for (let k = 0; k < raw.n; k++) { const z = r.f(k); x[k] = Number.isFinite(z) && this.exMissK(z) < 0 ? z : NaN; }
    if (!x.some(z => z > 0)) return { error: 'no observations\n(' + src + ' has no value above 0)' }; { const g = neg(k => x[k]); if (g) return g; }
    raw.stype = raw.stype || {}; raw.stype[ex] = 'double'; this.addDerivedCol(ex, { k: 'n', a: x }, '', 'new'); this.setState(S => ({ hiddenVars: [...(S.hiddenVars || []), ex] })); this.clearMemo(); (this._wexpR = this._wexpR || {})[ex] = x.every(Number.isFinite) ? r.r : '{ w <- ' + r.r + '; ifelse(is.finite(w), w, NA) }';
    const n0 = (this.state.conLog || []).length, off = () => {
      if (this._ceLast && this._ceLast.kind === 'reg' && !this._ceLast.e) { try { this.ceE(); } catch (e) {} }
      (this.state.conLog || []).slice(n0).forEach(q => { if (q.t === 'reg' && !q.tblStata) { try { this.conTable(q, 'stata'); this.conTable(q, 'r'); } catch (e) {} } });   // the table and the code of a page's model are written down while its weight is there
      if (this.crKeep) (this.state.conLog || []).slice(n0).forEach(q => { if (!q.ck && (q.t !== 'reg' || q.tblStata)) this.crKeep(q); });
      for (const u of this._undo || []) { const j = (u.names || []).indexOf(ex); if (j < 0) continue; u.names.splice(j, 1); u.labels.splice(j, 1); u.cols.splice(j, 1); if (u.stype) delete u.stype[ex]; const st = u.st || {}; if (st.cols) st.cols = st.cols.filter(c => c.name !== ex); if (st.hiddenVars) st.hiddenVars = st.hiddenVars.filter(c => c !== ex); if (st.weightVar === ex) st.weightVar = ''; }
      this.deleteCol(ex, { quiet: true }); this.setState(S => { const g = { ...(S.genTags || {}) }; delete g[ex]; return { genTags: g }; });
    };
    return { s: s.slice(0, a) + ex + s.slice(i - 1), off };
  }
  // R gives Inf or NaN where Stata gives missing: true when a row without a value has a value in every variable of the formula
  crInf(name, rv) {
    const raw = this._raw, a = raw.cols[raw.names.indexOf(name)].a, V = raw.names.filter(n => n !== name && new RegExp('(^|[^\\w.])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\w.])').test(rv)).map(n => raw.cols[raw.names.indexOf(n)]).filter(c => c.k === 'n');
    for (let i = 0; i < a.length; i++) if (a[i] !== a[i] && V.every(c => Number.isFinite(c.a[i]))) return true; return false;
  }
  // the R line that makes such a weight, before the code that uses it
  crWexp(t) { let p = ''; for (const [n, x] of Object.entries(this._wexpR || {})) { if (!t.includes(n)) continue; const q = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); t = t.replace(new RegExp('(\\b(?:weights?|w|wt) = )' + q + '(?=[,)\\n]|$)', 'g'), (m, a) => a + '`' + n + '`'); if ((t.includes('`' + n + '`') || t.includes(JSON.stringify(n))) && !t.includes('df$`' + n + '` <- ')) p += 'df$`' + n + '` <- with(df, ' + x + ')\n'; } return p + t; }
  cpGenW(s) {
    const m = /\[\s*w(?:e(?:i(?:g(?:h(?:t)?)?)?)?)?\s*=/i.exec(s), v = m && (/^[a-z]\w*/.exec(s) || [''])[0]; if (!m) return { s, note: '' };
    const k = /^(ta|tab|tabu|tabul|tabula|tabulat|tabulate|tab1|tab2|logit|logi|logistic|probit|prob|poisson|nbreg|ologit|oprobit|mlogit|histogram|histogra|histogr|histog|histo|hist|mean|total|prop|propo|propor|proport|proporti|proportio|proportion|glm|qreg|kdensity|kdensit|kdensi|kdens|table)$/.test(v) ? 'f' : /^(su|sum|summ|summa|summar|summari|summariz|summarize|reg|regr|regre|regres|regress|areg|oneway|anova|cor|corr|corre|correl|correla|correlat|correlate|pwcorr|tabstat|collapse|ivregress|tobit|ci)$/.test(v) ? 'a' : '';
    return k ? { s: s.slice(0, m.index) + '[' + k + 'w=' + s.slice(m.index + m[0].length), note: '(' + (k === 'f' ? 'frequency' : 'analytic') + ' weights assumed)' } : { s, note: '' };
  }
  cpRun(text, then, inner) {
    // build .111: a command a loop or by-group runs is 'inner' until it has finished (its log entries carry src 'inner')
    if (!inner) { const ty = String(text || '').replace(/^\s*[.>]\s*/, '').trim(); if (ty) { this._cpRunId = (this._cpRunId || 0) + 1; this._cpRunText = ty; } }
    if (inner) { this._cpInner = (this._cpInner || 0) + 1; const t0 = then; let fired = false; then = () => { if (fired) return; fired = true; this._cpInner = Math.max(0, (this._cpInner || 1) - 1); if (t0) t0(); }; }
    let s = String(text || '').replace(/^\s*[.>]\s*/, '').trim(); if (!s) { if (then) then(); return; }
    // build .154: the last regress / logit is kept as e() before this line changes the rows in use (ereturn list and e(sample) after regress … if found no model)
    if (this._ceLast && this._ceLast.kind === 'reg' && !this._ceLast.e) { try { this.ceE(); } catch (e) {} }
    // build .155: the rows of the last model, for a new model that is run on them (… if e(sample))
    this._ceSampE = null; if (/\be\(\s*sample\s*\)/i.test(s) && this.ceSampleE) this._ceSampE = this.ceSampleE();
    if (!inner) { this._cpHist = (this._cpHist || []).concat([s]).slice(-300); this._cpHi = null; }
    const n0 = this.state.conLog.length; this._cpTyping = Date.now();
    // build .106: loops, macros, display, quietly / capture / by, housekeeping (src/console-more.js)
    if (this.cqPre && !/^(\*|\/\/)/.test(s)) { if (!this._cqLoop) s = this.cpNoComment(s); const pre = this.cqPre(s, then); if (pre === true) return; s = this.cdFvText(pre).replace(/^gr(?:a|ap|aph)?\s+(?:twoway|two|tw)\s+/i, 'twoway '); if (!s) { if (then) then(); return; } }
    else if (this._cqLoop && this.cqPre) { if (this.cqPre(s, then) === true) return; }
    if (/^(\*|\/\/)/.test(s)) { this.cpNote(s, '', 'comment'); if (then) then(); return; }
    // build .155: a command in capital letters is unrecognized, as in Stata (Xtreg, REGRESS). An R call such as MASS::polr(…) is none
    { const w = /^([A-Za-z]\w*)(?=\s|,|$)/.exec(s), v = w && w[1]; if (v && /[A-Z]/.test(v) && !/^[A-Za-z]\w*\s*(<-|=[^=])/.test(s)) { this.cpNote(s, 'command ' + v + ' is unrecognized\n(commands are written in small letters:  ' + v.toLowerCase() + ')', 'err'); if (then) then(); return; } }
    if (/^(cls|clear\s+results)$/i.test(s)) { this.setState({ conFrom: this.state.conLog.length }); if (then) then(); return; }
    if (/^(browse|br|edit|ed|help|h)\b/i.test(s)) this.setState({ cpOpen: false });
    { const g = this.cpGenW(s); s = g.s; this._cpWN = g.note; }
    { const W = this.cpWexp(s); if (W && W.error) { this.cpNote(s, W.error, 'err'); if (then) then(); return; } if (W) { const t3 = then; let gone = false; s = W.s; then = () => { if (gone) return; gone = true; this.cpTick(() => { W.off(); if (t3) t3(); }); }; } }
    const plotSig0 = this.cqPlotSig ? this.cqPlotSig() : ''; let graphOpened = false;
    // build .145: a graph typed here is the command the Plots pane shows under the chart it opens (for a few seconds)
    if (this.cpIsGraphCmd(s)) {
      if (this._mainEl && this.plotFlush) this.plotFlush();   // the graph before is kept under its own command
      this._cpTypedGraph = { s, at: Date.now(), all: !!(this._cpBatch || inner) };
      if ((this._cpBatch || inner) && this._mainEl && this.plotFlush) { const t2 = then; then = () => this.cpPlotKeep(t2); }   // build .154: in a do-file or a loop the next line waits until the Plots pane has the graph
    }
    this.setState({ mfCmdErr: '', mfCmdOk: '' }, () => {
      // build .153: generate, replace, egen, assert and drop / keep if under by …: see the groups while they run
      const bn = this._byNext; this._byNext = null; if (bn) { this._byCtx = bn.ctx; this._byShown = bn.shown; }
      try { this.runCmdLine(s); } catch (e) { this.setState({ mfCmdErr: String(e && e.message || e) }); } finally { if (bn) { this._byCtx = null; this._byShown = null; } }
      if (this._cpRNew) { this._cpRNew = false; if (!this.state.mfCmdErr) this._cpR = { level: +(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2) }; }   // build .155: regress, logit … replace r(), as every estimation command does
      // build .153: goes on as soon as the command says it is done (ok) or refuses; it waited 90 ms every time, so a loop of 280
      // commands took half a minute. A graph, a command that opens a page and one that says nothing still get the full wait
      const t1 = Date.now(), graph = this.cpIsGraphCmd(s), quick = () => { const S = this.state; return !graph && !this._cpEngBusy && S.tab !== 'plots' && (!!S.mfCmdErr || (!!S.mfCmdOk && (!armed() || S.conLog.length > n0) && !(Date.now() < Math.max(this._cpWaitUntil || 0, this._cpAfterT || 0)))); }, armed = () => this._cpArm && Date.now() - this._cpArm < 3000; if (armed()) this._cpPaged = true;   // a page fits the model: the next line reads its results after one more drawing
      const go = () => {
        if (this.cqChartSync && (this.cqPlotSig() !== plotSig0 || (this.state.tab === 'plots' && !this.state.mfCmdErr && /^(histogram|histogra|histogr|histog|histo|hist|kdensity|kdensit|kdensi|kdens|scatter|sc|twoway|tw|line|tsline|xtline|graph|gr|qnorm|pnorm|ac|pac|lowess)\b/i.test(s)))) { const note = this.cqChartSync(s); graphOpened = this.state.tab === 'plots'; if (note) this._cpGraphNote = note; }
        const S = this.state;
        if (S.mfCmdErr) { this.cpNote(s, (this._cpWN && /weight/.test(S.mfCmdErr) ? this._cpWN + '\n' : '') + S.mfCmdErr + this.cpCommaHint(s, S.mfCmdErr), 'err'); this.setState({ mfCmdErr: '' }); if (then) then(); return; }
        const settle = () => {
          if (this._cpEngBusy) { setTimeout(settle, 200); return; }
          const engErr = this._cpEngErr, engNote = this._cpEngNote; this._cpEngErr = ''; this._cpEngNote = '';
          const engMsg = /only one PSU/i.test(engErr) ? engErr + ' — Stata would print the estimates with missing standard errors. Merge that stratum with a neighbour, or svyset without strata(), and run it again.' : engErr;
          if (engErr) { if (this.state.conLog.length === n0) this.cpNote(s, engMsg, 'err'); else this.cpNote('', engMsg, 'err'); }
          else if (this.state.conLog.length === n0) {
            const ok = String(this.state.mfCmdOk || '').replace(/^✓\s*/, '').trim();
            // a command that opened a page logs when the page has run (a regression); anything else gets its note now
            const pending = this._cpArm && Date.now() - this._cpArm < 3000;
            const wait = k => { if (this.state.conLog.length > n0 || this._cpSkipNote) { this._cpSkipNote = false; this.cpAfter(n0, inner, graphOpened); if (then) then(); return; } if ((pending && k < 100) || Date.now() < (this._cpWaitUntil || 0) || (k < 4000 && Object.keys(this._jobs || {}).length)) { setTimeout(() => wait(k + 1), 15); return; } this.cpNote(s, ok && ok.toLowerCase() !== s.toLowerCase() ? ok : '', 'note'); this.cpAfter(n0, inner, graphOpened); if (then) then(); };
            wait(0); return;
          } else if (engNote) this.cpNote('', engNote, 'note');
          this.cpAfter(n0, inner, graphOpened);
          if (then) then();
        };
        settle();
      };
      const poll = () => { if (quick() || Date.now() - t1 >= 90) go(); else setTimeout(poll, 6); }; setTimeout(poll, 0);
    });
  }
  // build .112: a typed graph command takes you to the drawn graph, as Stata opens its Graph window; Ctrl+K returns
  // build .133: only a graph command opens the graph; a model or test that also draws a plot (regress, ttesti) stays here
  // build .155: a line that failed with its options typed as if they were variables (xtreg y x fe, regress y x robust, egen m =
  // mean(x) by(id)): the same line with the comma. Only words that are options of that command and no variable of the data count
  cpCommaHint(s, err) {
    const t = String(s || '').trim(), w0 = (t.match(/^[a-z]\w*/i) || [''])[0].toLowerCase();
    // xtreg y x, fe if year > 2000: the if goes before the comma
    if (/^option (if|in) not allowed/.test(err) && this.cxTopComma) { const c = this.cxTopComma(t), o = c >= 0 ? t.slice(c + 1) : '', k = o.search(/(^|\s)(if|in)\s/i); if (k >= 0) { const cond = o.slice(k).trim(), rest = o.slice(0, k).trim(), ex = cond.replace(/^i[fn]\s+/i, ''); if (/^in\s/i.test(cond) ? /^[\dfl]+(\/[\dfl]+)?$/i.test(ex) : !this.stataCond(ex).error) return '\n(if and in go before the comma:  ' + t.slice(0, c).trim() + ' ' + cond + (rest ? ', ' + rest : '') + ')'; } return ''; }
    if (!w0 || !this._raw || /comma/.test(err) || (this.cxTopComma ? this.cxTopComma(t) : t.indexOf(',')) >= 0) return '';
    const toks = []; let d = 0, q = false, a = -1; for (let i = 0; i <= t.length; i++) { const ch = t[i]; if (ch === '"') q = !q; else if (!q && ch === '(') d++; else if (!q && ch === ')') d--; if (i === t.length || (!q && d <= 0 && /\s/.test(ch))) { if (a >= 0) toks.push([a, t.slice(a, i)]); a = -1; } else if (a < 0) a = i; }
    const W = /^(robust|detail|nolog|noconstant|nocons|pairwise|casewise|overlay|sigmamore|sigmaless|star|freq|chi2|exact|row|column|col|nofreq|clean|noobs|missing|replace|or|irr|eform|beta|igls)$/, F = /^(vce|cluster|cl|level|absorb|by|gen|generate|panels|corr|correlation|patterns|stats|stat|dydx|at|over|exposure|offset|group|family|link|i|t|keep|drop)\(.*\)$/;
    const opt = x => !this.cxVarFind(x) && (W.test(x) || F.test(x) || (/^xt/.test(w0) && /^(fe|re|be|mle|cre|pa)$/.test(x)) || (/^predict?$/.test(w0) && /^(u|ue|e|xb|xbu|pr|residuals?|resid|stdp|rstandard|rstudent|cooksd|leverage)$/.test(x)));
    const k = toks.findIndex((x, i) => i > 0 && opt(x[1])); if (k < 0 || !toks.slice(k).every(x => opt(x[1])) || (k === 1 && !/^(margins|xtdes\w*|xtsum|marginsplot)$/.test(w0))) return '';
    return '\n(options go after a comma:  ' + t.slice(0, toks[k][0]).trim() + ', ' + t.slice(toks[k][0]) + ')';
  }
  cpIsGraphCmd(s) { return /^\s*(?:(?:quietly|qui|noisily|noi)\s*:?\s+)?(histogram|histogra|histogr|histog|histo|hist|kdensity|kdensit|kdensi|kdens|scatter|sc|twoway|tw|line|tsline|xtline|graph|gr|sts\s+graph|rvfplot|rvpplot|avplot|avplots|lvr2plot|cprplot|qnorm|pnorm|marginsplot|coefplot|ac|pac|corrgram|lowess|stem|dotplot|spikeplot|histogram|lroc)\b/i.test(String(s || '')); }
  cpAfter(n0, inner, graphOpened) {
    // build .141: marginsplot draws on the Regression page, step 7 (Predictions): the console closes on it as on any
    // graph (Ctrl+K comes back); in a do-file the note in the log says where it is
    if (/^marginsplot\b/i.test(String(this._cpRunText || '').replace(/^(?:(?:quietly|qui|noisily|noi)\s*:?\s+)/i, '')) && this.state.tab === 'reg' && this.state.rgStep === 7) {
      if (this._cpBatch || inner || this._cpInner > 0 || !this.state.cpOpen) return;
      this._cpSkip = Date.now();
      this.setState({ cpOpen: false, mfNav: '', menu: '' }, () => this.scrollToLabel('Margins plot'));
      return;
    }
    if (!graphOpened && !this.cpIsGraphCmd(this._cpRunText)) return;
    const d = this.state.conLog.slice(n0).reverse().find(e => e.t === 'plot') || (graphOpened && this.state.tab === 'plots' && !this.state.mfCmdErr ? { t: 'plot-open' } : null); if (!d) return;
    // the Results line names the chart as drawn (its exact Stata command); Review and the do-file keep what was typed
    if (d.t === 'plot' && this.cpChartCmd && graphOpened) { try { const kc = this.cpChartCmd(this.state.plotKind, this.cbC ? this.cbC() : {}); if (kc && kc.stata) this.setState(st => ({ conLog: st.conLog.map(e => e === d ? { ...e, cxStata: kc.stata, cxR: kc.r } : e) })); } catch (e) {} }
    if (this._cpGraphNote) { this.cpNote('', this._cpGraphNote, 'note'); this._cpGraphNote = ''; }
    if (this._cpBatch) { this._cpBatchPlot = d; return; }
    if (inner || this._cpInner > 0) return;
    this.cpShowGraph(d);
  }
  cpShowGraph(d) {
    if (!this.state.cpOpen) return;
    if (d.t === 'plot') this.rerunCore(d); this._cpSkip = Date.now();
    this.setState({ cpOpen: false, mfNav: '', menu: '' }, () => { if (this.cqChartSync) this.cqChartSync(); try { window.scrollTo(0, 0); } catch (e) {} });
    this.flash((d.t === 'plot' ? this.cpCmdOf(d, 'stata').split('\n').pop() : this._cpRunText || 'Graph') + ' — Ctrl+K returns to the console');
  }
  // build .154: a do-file of five graphs left two in the Plots pane: the next line changed the chart before it was kept
  cpPlotKeep(f) {
    const t0 = Date.now(), w = () => { const on = Object.keys(this._plotF || {}).length; if (!on && Date.now() - t0 < 700) { setTimeout(w, 15); return; } setTimeout(() => { this.plotFlush(); if (f) f(); }, on ? 60 : 0); };
    this.setState({}, w);   // the chart is drawn with the next drawing of the page
  }
  // several lines in order (the do-file box): comments are echoed, /// joins a line to the next
  // build .154: a comment between /* and */ that runs over several lines (the header of most do-files) is taken out before
  // the lines are read; one inside a line stays for that line's own reading. Not in quotes, after // or on a * line
  cpBlockComments(text) {
    let out = '', i = 0, q = false, bol = true; const t = String(text || ''); if (!/\/\*/.test(t)) return t;
    while (i < t.length) {
      const ch = t[i];
      if (ch === '\n') { q = false; bol = true; out += ch; i++; continue; }
      if (!q && (bol && ch === '*' || ch === '/' && t[i + 1] === '/' && (bol || /\s/.test(t[i - 1])))) { const j = t.indexOf('\n', i), e = j < 0 ? t.length : j; out += t.slice(i, e); i = e; continue; }
      if (!q && ch === '/' && t[i + 1] === '*') { let d = 1, j = i + 2; while (j < t.length && d) { if (t[j] === '/' && t[j + 1] === '*') { d++; j += 2; } else if (t[j] === '*' && t[j + 1] === '/') { d--; j += 2; } else j++; } const c = t.slice(i, j); out += /\n/.test(c) ? ' ' : c; i = j; bol = false; continue; }
      if (ch === '"') q = !q; if (!/\s/.test(ch)) bol = false; out += ch; i++;
    }
    return out;
  }
  // build .154: commands about the last model, and display: the model's own if is not theirs (the log had "test x if c", "predict p if c")
  cpAfterFit(s) { return /^(?:(?:quietly|qui|capture|cap|noisily|noi)\s+)*(di|dis|disp|displ|displa|display|test|testparm|lincom|nlcom|testnl|predict|margins|marginsplot|pwcompare|contrast|estat|est|esti|estim|estima|estimat|estimate|estimates|lrtest|linktest|dfbeta|rvfplot|rvpplot|lvr2plot|avplots?|boottest|scalar|return|ereturn|lroc|lsens)\b/i.test(String(s || '')); }
  // build .154: a line without its comments, /* … */ and // …; the same signs inside quotes are text (display "a // b" was cut)
  cpNoComment(s) {
    let o = '', q = false; for (let i = 0; i < s.length; i++) { const ch = s[i];
      if (!q && ch === '/' && s[i + 1] === '*') { const j = s.indexOf('*/', i + 2); if (j > 0) { o += ' '; i = j + 1; continue; } }
      if (!q && ch === '/' && s[i + 1] === '/' && i > 0 && /\s/.test(s[i - 1])) break; if (ch === '"') q = !q; o += ch; } return o.trim();
  }
  // build .154: where /// ends a line that goes on in the next one: what follows it is a comment (reg y x1 /// the controls), which
  // was read as part of the command. Not in quotes, nor after //
  cpJoinAt(l) {
    if (/^\s*\*/.test(l)) { const m = /\s\/\/\/$/.exec(l); return m ? m.index + 1 : -1; } let q = false;
    for (let i = 0; i < l.length; i++) { if (l[i] === '"') q = !q; else if (!q && l[i] === '/' && l[i + 1] === '/' && (i === 0 || /\s/.test(l[i - 1]))) return l[i + 2] === '/' && l[i + 3] !== '/' ? i : -1; } return -1;
  }
  // build .154: #delimit ; … #delimit cr: the lines up to a ; are one command, and the ends of the lines count as blanks
  cpDelimit(text) {
    if (!/^[ \t]*#[ \t]*d/im.test(text)) return text; const out = []; let semi = false, buf = '', q = false;
    for (const l of String(text).split(/\r?\n/)) {
      const m = l.match(/^\s*#\s*d(?:e|el|eli|elim|elimi|elimit)?\s*(;|cr)?\s*;?\s*$/i); if (m) { if (buf.trim()) out.push(buf.trim()); buf = ''; q = false; semi = m[1] === ';'; continue; } if (!semi) { out.push(l); continue; }
      for (let i = 0; i < l.length; i++) { const ch = l[i]; if (!q && ch === '/' && l[i + 1] === '/' && (i === 0 || /\s/.test(l[i - 1]))) break; if (ch === '"') q = !q; if (ch === ';' && !q) { if (buf.trim()) out.push(buf.trim()); buf = ''; } else buf += ch; } buf += ' ';
    }
    if (buf.trim()) out.push(buf.trim()); return out.join('\n');
  }
  // build .154: lines copied from a Stata log: after ". " the lines that begin with > go on with the command, and the numbers
  // of a loop's lines (  2. ) are not part of them. When the copy holds output too (tables, r(198);), only the commands run
  cpFromLog(text) {
    if (!/^\. \S/m.test(text)) return text; const L = String(text).split(/\r?\n/), log = /^(\. |\s*(name|log):\s)/.test(L.find(l => l.trim() && !/^\s*-+\s*$/.test(l)) || '') && L.some(l => /^\s*-{20,}\s*$|^\s*-{4,}\+-{4,}|^r\(\d+\);/.test(l)), out = []; let dot = false, dep = 0, left = 0;
    for (const l of L) { let m;
      if (/^\.(\s|$)/.test(l)) { out.push(l.slice(1).replace(/^ /, '')); dot = true; dep = Math.max(0, dep) + (this.cqBraces ? this.cqBraces(l) : 0); }
      else if (dot && (m = /^>( ?)(.*)$/.exec(l))) { const p = out.pop(), k = this.cpJoinAt(p); out.push(k >= 0 ? p.slice(0, k) + ' ' + m[2] : p + m[2]); dep += this.cqBraces ? this.cqBraces(m[2]) : 0; }
      else if (dot && dep > 0 && (m = /^\s{1,3}\d+\.(?:\s(.*))?$/.exec(l))) { out.push(m[1] || ''); dep += this.cqBraces ? this.cqBraces(m[1] || '') : 0; }
      else { if (l.trim()) dot = false; if (!log) out.push(l); else if (l.trim()) left++; } }
    if (left) this.cpNote('', 'note: a Stata log was pasted — its ' + left + ' line' + (left === 1 ? '' : 's') + ' of output are left out, the commands run', 'note'); return out.join('\n');
  }
  cpRunMany(text) {
    text = this.cpFromLog(text); this._cpCleared = false; const lines = []; let buf = '';
    for (const raw of this.cpDelimit(this.cpBlockComments(text)).split(/\r?\n/)) { const l = raw.replace(/\s+$/, ''), k = this.cpJoinAt(l); if (k >= 0) { buf += l.slice(0, k) + ' '; continue; } lines.push(buf + l); buf = ''; }
    if (buf) lines.push(buf);
    const todo = lines.map(l => l.trim()).filter(Boolean); let i = 0;
    const pres0 = !!this._cdPres, unPres = () => { if (this._cdPres && !pres0 && this.cdAutoRestore) this.cdAutoRestore(); };   // build .153: what a do-file preserved comes back when it ends, also after an error
    this._cqExit = false; this._cqIf = null; this._cqMute = 0; this._cpBatch = true; this._cpBatchPlot = null; this._cpBatchN = { ok: 0, err: 0, last: '' };
    const bell = (stopAt) => { const n = this._cpBatchN; this._cpBatchN = null; if (!n || !this.notePush) return; this.notePush(stopAt ? 'Do-file stopped at line ' + stopAt + ' of ' + todo.length + (n.last ? ': ' + (n.last.length > 140 ? n.last.slice(0, 137) + '…' : n.last) : '') : 'Do-file ran ' + todo.length + ' line' + (todo.length === 1 ? '' : 's') + (n.err ? ' (' + n.err + ' captured error' + (n.err === 1 ? '' : 's') + ')' : ''), stopAt ? 'err' : 'ok'); };
    // build .133: as Stata, a do-file stops at the first error (capture keeps a line's error from stopping it)
    const nErr = () => (this.state.cpErrs || []).filter(e => e.kind === 'err').length;
    const finish = () => { if (this._cqLoop && this.cqLoopCancel) this.cqLoopCancel('program error: the loop is not closed — add } on a line of its own'); if (this._cqDispBuf) { const b = this._cqDispBuf; this._cqDispBuf = ''; this.cqPrint('display', b); } unPres(); this._cqExit = false; this._cpBatch = false; bell(0); if (this._cpBatchPlot) this.cpShowGraph(this._cpBatchPlot); this._cpBatchPlot = null; };
    const next = () => {
      if (i >= todo.length || this._cqExit) return finish();
      const l = todo[i++], e0 = nErr();
      this.cpRun(l, () => this.cpTick(() => {
        if (nErr() > e0 && !this._cqLoop) { const left = todo.length - i; this._cpBatchPlot = null; this.cpNote('', 'end of do-file' + (left ? ' — stopped at the error above; ' + left + ' later line' + (left === 1 ? '' : 's') + ' did not run' : ''), 'err'); unPres(); this._cpBatch = false; bell(i); if (this._cqLoop && this.cqLoopCancel) this.cqLoopCancel(''); return; }
        next();
      }));
    };
    next();
  }
  // build .153: f after everything set so far is in the state and on the page
  // after a command that a page fits, the next line waits until the page has its result (a slow computer needs more than one drawing)
  cpTick(f) {
    const paged = this._cpPaged, t0 = Date.now(); this._cpPaged = false;
    const ready = () => { const L = this._ceLast; if (!L || L.kind !== 'reg') return true; try { const C = this._rgCtx; return !!(C && C.M && C.M.error) || !!this.ceE(); } catch (e) { return true; } };
    // build .154: a model's table is written into its log entry before the next line runs; a later fit or restore left the entry empty
    const keep = () => { try { (this.state.conLog || []).slice(-4).forEach(d => { if (d.t === 'reg' && !d.tblStata) this.conTable(d, 'stata'); }); } catch (e) {} };
    const go = () => { const t = Date.now() - t0; if (!paged || (t >= 60 && ready()) || t > 4000) { if (paged) keep(); f(); } else setTimeout(go, 15); };
    this.setState({}, () => setTimeout(go, 0));
  }
  // text of the session for Copy / Save log (.log) and the commands alone for Save do-file (.do)
  cpLogText(items, dial) {
    return items.map(it => it.err ? (it.err.cmd ? (dial === 'r' && it.err.r ? it.err.r.split('\n').map(l => '> ' + l).join('\n') : '. ' + it.err.cmd) + (it.err.msg ? '\n' : '') : '') + (it.err.msg || '') : this.cpCmdOf(it.d, dial).split('\n').map(l => (dial === 'r' ? '> ' : '. ') + l).join('\n') + (this.cpTblOf(it.d, dial) ? '\n\n' + this.cpTblOf(it.d, dial) : it.d.res && !/^predict \w/.test(it.d.res) ? '\n' + it.d.res : '')).join('\n\n');
  }
  // the do-file: what was typed or run from the page, in order; a loop as typed; not the commands a loop or by-group ran
  cpDoFileText(items, dial) {
    const seen = new Set(), out = [];
    for (const it of items) {
      if (it.err) { const e = it.err; if (dial === 'r' && e.r && (e.inner || e.run && seen.has(e.run) && !e.raw)) { out.push(e.r); continue; } if (e.kind === 'err' || e.inner || !e.cmd) continue; if (e.run && seen.has(e.run) && !e.raw) continue; if (e.run) seen.add(e.run); const x = e.raw || e.typed || e.cmd; out.push(dial === 'r' ? x.split('\n').map(l => e.kind === 'comment' ? '# ' + l.replace(/^\s*(\*|\/\/)\s?/, '') : '# Stata: ' + l).join('\n') + (e.r ? '\n' + e.r : '') : x); continue; }   // build .154: in the R script these Stata lines are comments (R stopped at the first one)
      const d = it.d; if (d.src === 'inner' && dial !== 'r') continue;   // … and what a loop or by …: ran follows, one R line for each
      // build .119: a typed command the page ran with the active weight is saved as it ran ([aw=w]), so the do-file
      // gives the same numbers; the R line says when it is unweighted
      const st = this.cpCmdOf(d, 'stata'), wm = /\[(?:aw|pw|fw|iw|aweight|pweight|fweight)\s*=\s*([^\]\s]+)\]/.exec(st || '');
      if (d.src === 'typed' && d.typed && dial !== 'r') { if (seen.has(d.run)) continue; seen.add(d.run); out.push(wm && !/\[/.test(d.typed) ? st : d.typed); continue; }
      const cmd = this.cpCmdOf(d, dial);
      out.push(dial === 'r' && wm && cmd && !cmd.includes(wm[1]) ? '# the page weighted this by ' + wm[1] + '; this R line is unweighted\n' + cmd : cmd);
    }
    return [...(this.scriptHead ? this.scriptHead(dial) : [(dial === 'r' ? '# ' : '* ') + 'Commands from GM26 · ' + (this.state.fileName || '')]), ...out.filter(Boolean)].join('\n') + '\n';
  }
  cpCmdOf(d, dial) { try { return this.cmdText(d, dial) || ''; } catch (e) { return ''; } }
  cpTblOf(d, dial) { try { return this.conTable(d, dial) || ''; } catch (e) { return ''; } }
  cpItems() {
    const S = this.state, from = Math.min(S.conFrom || 0, S.conLog.length), log = S.conLog.slice(from), errs = (S.cpErrs || []).filter(e => e.at >= from), items = []; let ei = 0;
    log.forEach((d, i) => { const at = from + i; while (ei < errs.length && errs[ei].at <= at) items.push({ err: errs[ei++] }); items.push({ d, at }); });
    while (ei < errs.length) items.push({ err: errs[ei++] });
    return items;
  }
  // command words for completion at the start of the line
  cpVerbs() { return ['summarize', 'tabulate', 'tab1', 'tab2', 'tabstat', 'mean', 'describe', 'codebook', 'count', 'list', 'correlate', 'pwcorr', 'ttest', 'ttesti', 'oneway', 'regress', 'logit', 'logistic', 'ologit', 'poisson', 'probit', 'oprobit', 'nbreg', 'glm', 'margins', 'marginsplot', 'predict', 'test', 'testparm', 'boottest', 'wildbootstrap', 'estat ic', 'estat gof', 'estat vif', 'estat hettest', 'estat ovtest', 'estat wcorrelation', 'estat imtest', 'estat szroeter', 'linktest', 'dfbeta', 'estimates store', 'estimates restore', 'lrtest', 'rvfplot', 'lvr2plot', 'avplot', 'avplots', 'histogram', 'scatter', 'twoway', 'line', 'graph bar', 'graph box', 'graph matrix', 'generate', 'replace', 'recode', 'rename', 'drop', 'keep', 'destring', 'tostring', 'label variable', 'label define', 'label values', 'mvdecode', 'svyset', 'tsset', 'display', 'set level', 'alpha', 'help', 'power', 'ciwidth', 'lincom', 'tnbreg', 'tpoisson', 'roctab', 'brier', 'mkspline', 'areg', 'pwcompare', 'contrast', 'pwmean', 'anova', 'hausman', 'estat mundlak',
    // build .154: the commands added since
    'xtset', 'xtdescribe', 'xtsum', 'xttab', 'xttrans', 'xtline', 'xtreg', 'xttest0', 'xtpcse', 'xtgls', 'xtlogit', 'xtprobit', 'xtpoisson', 'clogit', 'xtgee', 'qreg', 'mlogit', 'mixed', 'melogit', 'mepoisson', 'zip', 'zinb', 'sem', 'estat durbinalt', 'estat bgodfrey', 'estat archlm', 'estimates table', 'total', 'egen', 'encode', 'decode', 'sort', 'gsort', 'bysort', 'order', 'format', 'notes', 'compress', 'ds', 'lookfor', 'levelsof', 'assert', 'isid', 'duplicates report', 'duplicates list', 'duplicates drop', 'collapse', 'reshape long', 'reshape wide', 'preserve', 'restore', 'return list', 'ereturn list', 'misstable summarize', 'misstable patterns', 'ranksum', 'signrank', 'kwallis', 'prtest', 'bitest', 'sdtest', 'ci means', 'ci proportions', 'spearman', 'svy: mean', 'svy: tabulate', 'svy: regress', 'svy: logit', 'stset', 'stgen', 'sts list', 'sts graph', 'sts test', 'stcox', 'streg', 'tsline', 'tsfill', 'dfuller', 'arima', 'newey', 'prais', 'corrgram', 'ac', 'pac', 'bootstrap', 'permute', 'cluster kmeans', 'factor', 'pca', 'rotate', 'lasso linear', 'lasso logit', 'elasticnet linear', 'lassoknots', 'lassocoef', 'splitsample', 'mi set', 'mi impute chained', 'mi estimate', 'fvset base', 'graph pie', 'graph dot', 'kdensity', 'lowess', 'qnorm',
    // build .160
    'expand', 'clonevar', 'estat classification', 'lroc', 'ivregress 2sls', 'ivregress liml', 'ivregress gmm', 'estat firststage', 'estat endogenous', 'estat overid', 'tobit',
    // build .162
    'median', 'signtest', 'sktest', 'centile', 'esize twosample', 'esize unpaired', 'estat esize', 'estat summarize', 'estat vce', 'estat icc', 'estat recovariance', 'nlcom', 'testnl', 'contract', 'lsens', 'truncreg', 'cloglog', 'ivprobit', 'ivtobit', 'svy: tobit',
    // build .163
    'menbreg', 'estat effects', 'estat group', 'estat wcorrelation', 'estat sd', 'estat correlation', 'estat covariance']; }
  cpCompletions(v, pos) {
    const before = v.slice(0, pos), m = before.match(/([A-Za-z_][\w]*)$/); if (!m) return { tok: '', list: [] };
    const tok = m[1], first = !/\S\s/.test(before.replace(/^\s*[.]\s*/, '')), low = tok.toLowerCase();
    if (first) return { tok, list: this.cpVerbs().filter(c => c.startsWith(low) && c !== low).slice(0, 40).map(c => ({ name: c, sub: 'command' })) };
    // build .155: the second word of a command (estat m → mundlak); the variables with an m were offered
    const bt = before.replace(/^\s*[.]\s*/, '').replace(/\s+/g, ' ').toLowerCase(), two = this.cpVerbs().filter(c => c.startsWith(bt) && c !== bt); if (two.length) return { tok, list: two.slice(0, 40).map(c => ({ name: c.slice(bt.length - low.length), sub: 'command' })) };
    // build .139: the variable typed in full comes first (it was dropped after the list was cut to 7, so "tab interest" showed
    // only label matches and Tab replaced interest with the first of them); then names that start with the word, names
    // that contain it, and labels that contain it; up to 100, in a list that scrolls
    const cols = (this.state.cols || []).filter(c => !(this.state.hiddenVars || []).includes(c.name)), nl = c => c.name.toLowerCase();
    const exact = cols.filter(c => nl(c) === low), pre = cols.filter(c => nl(c) !== low && nl(c).startsWith(low)), inName = cols.filter(c => !nl(c).startsWith(low) && nl(c).includes(low)), inLab = cols.filter(c => !nl(c).includes(low) && (c.label || '').toLowerCase().includes(low));
    return { tok, list: [...exact, ...pre, ...inName, ...inLab].slice(0, 100).map(c => ({ name: c.name, sub: c.label || '' })) };
  }
  cpInsert(word, replaceTok) {
    const el = this._cpIn; if (!el) return; const v = el.value, pos = el.selectionStart == null ? v.length : el.selectionStart;
    let before = v.slice(0, pos); const after = v.slice(pos);
    if (replaceTok) before = before.replace(/[A-Za-z_][\w]*$/, ''); else if (before && !/\s$/.test(before)) before += ' ';
    const ins = word + (after.startsWith(' ') ? '' : ' '); el.value = before + ins + after; const p = (before + ins).length; el.focus(); el.setSelectionRange(p, p);
    this.cpSuggest();
  }
  cpSuggest() { clearTimeout(this._cpSugT); this._cpSugT = setTimeout(() => { const el = this._cpIn; if (!el) return; const c = this.cpCompletions(el.value, el.selectionStart == null ? el.value.length : el.selectionStart); const key = c.tok + '|' + c.list.map(x => x.name).join(','); if (key !== this._cpSugKey) { this._cpSugKey = key; this.setState({ cpSug: c, cpSugI: 0 }); } }, 110); }
  cpKey(e) {
    const el = e.target, hist = this._cpHist || [];
    // build .139: the suggestion list works from the keyboard — Down moves into it and through it, Up moves back (from the
    // first entry Up still recalls the previous command), Tab takes the highlighted entry, and so does Enter once you have
    // moved into the list (otherwise Enter runs the command, as before); the highlighted entry is scrolled into view
    const sg = this.state.cpSug, open = !!(sg && sg.list && sg.list.length), hi = open ? Math.min(this.state.cpSugI || 0, sg.list.length - 1) : 0;
    const pick = i => { this.setState({ cpSugI: i }, () => { const b = typeof document !== 'undefined' && document.querySelector('.cp-sug button.on'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); }); };
    if (e.key === 'Enter' && !e.shiftKey && open && hi > 0) { e.preventDefault(); this.cpInsert(sg.list[hi].name, true); return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const v = el.value; el.value = ''; this._cpSugKey = ''; this.setState({ cpSug: null }); this.cpRun(v); return; }
    if (e.key === 'Tab') { if (open) { e.preventDefault(); this.cpInsert(sg.list[hi].name, true); } return; }
    if (e.key === 'ArrowDown' && open) { e.preventDefault(); pick(Math.min(sg.list.length - 1, hi + 1)); return; }
    if (e.key === 'ArrowUp' && open && hi > 0) { e.preventDefault(); pick(hi - 1); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (!hist.length) return; e.preventDefault();
      if (open) { this._cpSugKey = ''; this.setState({ cpSug: null }); }   // a recalled command does not keep the list typed before it
      let i = this._cpHi == null ? hist.length : this._cpHi; i += e.key === 'ArrowUp' ? -1 : 1; i = Math.max(0, Math.min(hist.length, i)); this._cpHi = i;
      el.value = i === hist.length ? '' : hist[i]; const p = el.value.length; el.setSelectionRange(p, p); return;
    }
    if (e.key === 'Escape' && this._cqLoop && this.cqLoopCancel) { e.preventDefault(); e.stopPropagation(); this.cqLoopCancel(''); return; }
    if (e.key === 'Escape') { if (this.state.cpSug && this.state.cpSug.list && this.state.cpSug.list.length) { e.stopPropagation(); this._cpSugKey = ''; this.setState({ cpSug: null }); } }
  }
  cpKeys() {
    if (this._cpKeysOn) return; this._cpKeysOn = true;
    window.addEventListener('keydown', e => {
      if (!this.state.cpOpen) return;
      if (e.key === 'Escape' && !e.defaultPrevented) { const sg = this.state.cpSug; if (sg && sg.list && sg.list.length) return; e.preventDefault(); this.cpClose(); }
      else if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K') && !e.shiftKey && this._cpOpenedAt && Date.now() - this._cpOpenedAt > 400) { this._cpSkip = Date.now(); setTimeout(() => this.setState({ cpOpen: false, mfPane: this.state.mfPane === 'output' ? 'plots' : this.state.mfPane }), 0); }
    });
  }
  cpDownload(text, name, type) { this.dlBlob(new Blob([text], { type: type || 'text/plain' }), name); this.flash('Saved ' + name); }
  cpRender() {
    const h = React.createElement, S = this.state, dial = S.dialect === 'r' ? 'r' : 'stata', items = this.cpItems(); this.cpKeys();
    if (!this._cpOpenedAt || !this._cpWasOpen) this._cpOpenedAt = Date.now(); this._cpWasOpen = true;
    const base = (S.fileName || 'gm26').replace(/\.[^.]+$/, ''), prompt = dial === 'r' ? '> ' : '. ', CAP = 400;
    // Review: every command, numbered; a click puts it back in the command line, a double click runs it
    let revN = 0; const revSeen = new Set(); const revRows = items.map((it, k) => { if (it.err ? !it.err.cmd || it.err.inner : it.d.src === 'inner') return null; const run = it.err ? it.err.run : it.d.src === 'typed' ? it.d.run : 0; if (run && revSeen.has(run) && !(it.err && it.err.raw)) return null; if (run) revSeen.add(run); const num = ++revN; const raw = it.err && it.err.raw;
      const cmd = it.err ? (raw ? raw.split('\n')[0] + ' …' : it.err.typed || it.err.cmd) : it.d.src === 'typed' && it.d.typed && dial !== 'r' ? it.d.typed : this.cpCmdOf(it.d, dial).split('\n')[0], cls = 'cp-rv' + (it.err && it.err.kind === 'err' ? ' err' : !it.err && it.d.src !== 'typed' ? ' page' : '');
      return h('button', { key: k, type: 'button', className: cls, title: (it.err && it.err.kind === 'err' ? 'Error · ' : !it.err && it.d.src !== 'typed' ? 'From a button on the page · ' : '') + 'click to edit, double-click to run again', onClick: () => { if (raw) { this._cpDoText = raw; this.setState({ cpDo: true, cpDoText: raw, cpDoKey: (S.cpDoKey || 0) + 1 }); return; } if (this._cpIn) { this._cpIn.value = cmd; this._cpIn.focus(); } }, onDoubleClick: () => raw ? this.cpRunMany(raw) : this.cpRun(cmd) }, h('span', { className: 'n' }, num), cmd);
    });
    // Results: oldest first; long tables are cut on screen (Copy and Save log keep everything)
    const resRows = items.map((it, k) => {
      if (it.err) return h('div', { key: 'e' + k, className: 'cp-item' + (it.err.cmd ? '' : ' cp-after') }, it.err.cmd ? h('div', { className: 'cp-cmd' + (it.err.kind === 'comment' ? ' cmt' : '') }, prompt + it.err.cmd) : null, it.err.msg ? h('div', { className: it.err.kind === 'err' ? 'cp-err' : 'cp-note' }, it.err.msg) : null);
      const d = it.d, cmd = this.cpCmdOf(d, dial), tbl = this.cpTblOf(d, dial), lines = tbl ? tbl.split('\n') : [];
      const cut = lines.length > CAP ? lines.slice(0, CAP).join('\n') + '\n\n  … ' + this.fmtN(lines.length - CAP) + ' more lines (Copy or Save log keeps the whole table)' : tbl;
      return h('div', { key: 'd' + it.at, className: 'cp-item' },
        // build .133: where a command came from is a comment line of its own above it, so a copied line still runs in Stata
        d.src !== 'typed' && d.src !== 'inner' && cmd ? h('div', { className: 'cp-cmd cmt' }, prompt + (dial === 'r' ? '# ' : '* ') + 'from ' + (d.t === 'asx' ? 'Tests ▾' : 'the page')) : null,
        cmd.split('\n').map((l, i) => h('div', { key: i, className: 'cp-cmd' }, (/^\s/.test(l) || /^\}/.test(l) ? '  ' : prompt) + l)),
        cut ? h('pre', { className: 'cp-tbl' }, cut) : d.res ? h('div', { className: 'cp-note' }, d.res) : null,
        d.t === 'plot' ? h('button', { type: 'button', className: 'cp-link', onClick: () => this.cpShowGraph(d) }, 'View the graph →') : null);
    });
    const sg = S.cpSug && S.cpSug.list && S.cpSug.list.length ? S.cpSug : null;
    const cols = (S.cols || []).filter(c => !(S.hiddenVars || []).includes(c.name)), vq = String(S.cpVarQ || '').toLowerCase();
    const shown = (vq ? cols.filter(c => c.name.toLowerCase().includes(vq) || (c.label || '').toLowerCase().includes(vq)) : cols).slice(0, 400);
    const tpl = [['summarize', 'summarize ', 'Obs, mean, sd, min, max'], ['summarize, detail', 'summarize , detail', 'percentiles and moments'], ['tabulate', 'tabulate ', 'one-way frequencies'], ['tabulate y x, row chi2', 'tabulate  , row chi2', 'two-way table with a test'], ['tabstat', 'tabstat , stat(mean sd n)', 'table of statistics'], ['mean', 'mean ', 'means with CIs'], ['pwcorr', 'pwcorr , sig obs', 'pairwise correlations'], ['ttest', 'ttest , by()', 'two-sample t-test'], ['oneway', 'oneway  , tabulate', 'one-way ANOVA'], ['regress', 'regress ', 'linear regression'], ['logit', 'logit ', 'logistic regression'], ['margins', 'margins ', 'after a model'], ['histogram', 'histogram ', 'graph'], ['scatter', 'scatter ', 'graph'], ['generate', 'generate  = ', 'new variable'], ['recode', 'recode  (1 2 = 1) (3 4 = 2), gen()', 'regroup values'], ['label define', 'label define  1 "" 2 ""', 'value labels'], ['svyset', 'svyset  [pw=], strata()', 'survey design']];
    const menu = S.cpMenu ? h('div', { className: 'cp-menu', role: 'menu' }, tpl.map(([l, t, sub]) => h('button', { key: l, type: 'button', role: 'menuitem', onClick: () => { this.setState({ cpMenu: false }); const el = this._cpIn; if (el) { el.value = t; el.focus(); const p = t.indexOf(' ') + 1 || t.length; el.setSelectionRange(p, p); } } }, h('b', null, l), h('span', null, sub)))) : null;
    const resRef = el => { if (!el) return; const n = items.length; if (n !== this._cpLastN) { this._cpLastN = n; el.scrollTop = el.scrollHeight; } };
    const sizeRef = el => { if (!el) return; this._cpBox = el; const fit = () => { if (!this._cpBox || !this._cpBox.isConnected) return; const el = this._cpBox, r = el.getBoundingClientRect(), z = el.offsetHeight ? r.height / el.offsetHeight : 1, docTop = r.top + (window.scrollY || 0); const bar = document.querySelector('.mf-bottom'), bh = bar && bar.offsetParent && window.innerWidth < 900 ? bar.getBoundingClientRect().height + 10 : 0; const want = Math.round(Math.max(bh ? 300 : 420, (window.innerHeight - docTop - 12 - bh) / (z > 0.2 ? z : 1)));   /* build .133: on a phone the command line stays above the bottom bar */ if (Math.abs(want - (parseFloat(el.style.height) || 0)) > 1) el.style.height = want + 'px'; }; fit(); requestAnimationFrame(fit); if (!this._cpFitOn) { this._cpFitOn = true; window.addEventListener('resize', () => this._cpFit && this._cpFit()); try { new ResizeObserver(() => requestAnimationFrame(() => this._cpFit && this._cpFit())).observe(document.body); } catch (e) {} }   /* build .140: resize in the next frame, never inside the observer (no 'ResizeObserver loop' notice) */ this._cpFit = fit; };
    const btn = (label, onClick, title, cls) => h('button', { type: 'button', className: 'cp-btn' + (cls ? ' ' + cls : ''), onClick, title }, label);
    const head = h('div', { className: 'cp-head' },
      h('div', { className: 'cp-title' }, h('b', null, 'Console'), h('span', null, this.fmtN(this._raw ? this._raw.n : 0) + ' obs · ' + this.fmtN(cols.length) + ' vars')),
      h('div', { className: 'cp-seg', role: 'group', 'aria-label': 'Language' }, ['stata', 'r'].map(k => h('button', { key: k, type: 'button', 'aria-pressed': String(dial === k), onClick: () => this.setState({ dialect: k }) }, k === 'r' ? 'R' : 'Stata'))),
      h('div', { className: 'cp-seg', role: 'group', 'aria-label': 'What the console records', title: 'What I run: typed commands and Run / Apply buttons. Also what I open: every page you look at, as before.' }, [[false, 'Record what I run'], [true, 'Also what I open']].map(([k, l]) => h('button', { key: String(k), type: 'button', 'aria-pressed': String(!!S.conAuto === k), onClick: () => this.setState({ conAuto: k }) }, l))),
      h('div', { style: { flex: 1 } }),
      btn('Copy', () => this.copyTSV('cplog', this.cpLogText(items, dial)), 'Copy the commands and output'),
      btn('Save log', () => this.cpDownload(this.cpLogText(items, dial) + '\n', base + (dial === 'r' ? '-console.txt' : '.log')), 'Download the commands and output as text'),
      btn(dial === 'r' ? 'Save script' : 'Save do-file', () => this.cpDownload(this.cpDoFileText(items, dial), base + (dial === 'r' ? '.R' : '.do')), 'Download the commands only'),
      btn('Clear', () => this.setState({ conFrom: S.conLog.length }), 'Clear the Results window (the log is kept in the session; like Stata’s cls)'),
      btn('← Back to ' + this.cpTabName(S.tab), () => this.cpClose(), 'Esc', 'back'));
    const rev = h('div', { className: 'cp-rev' }, h('div', { className: 'cp-ph' }, h('span', null, 'Review'), h('span', null, revRows.filter(Boolean).length)),
      h('div', { className: 'cp-list' }, revRows.some(Boolean) ? revRows.filter(Boolean) : h('p', { className: 'cp-empty' }, 'Commands you run appear here.')),
      h('p', { className: 'cp-hint' }, 'Click a line to edit it, double-click to run it again. Blue lines came from buttons on the page.'));
    const vars = h('div', { className: 'cp-vars' }, h('div', { className: 'cp-ph' }, h('span', null, 'Variables'), h('span', null, this.fmtN(cols.length))),
      h('input', { className: 'cp-vq', type: 'search', placeholder: 'filter variables', 'aria-label': 'Filter variables', defaultValue: S.cpVarQ || '', onChange: e => { const v = e.target.value; clearTimeout(this._cpVqT); this._cpVqT = setTimeout(() => this.setState({ cpVarQ: v }), 150); } }),
      h('div', { className: 'cp-list' }, shown.map(c => h('button', { key: c.name, type: 'button', className: 'cp-var', title: (c.label || c.name) + ' — click to type it', onClick: () => this.cpInsert(c.name) }, h('span', null, c.name), h('em', null, c.label || '')))),
      h('p', { className: 'cp-hint' }, 'Click a name to type it at the cursor.'));
    const doBox = S.cpDo ? h('div', { className: 'cp-do' }, h('textarea', { key: 'do' + (S.cpDoKey || 0), 'aria-label': 'Do-file', placeholder: '* several commands, one per line\nsummarize edad\ntabulate sexo', defaultValue: S.cpDoText || '', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false, onChange: e => { this._cpDoText = e.target.value; } }),
      h('div', { className: 'cp-dorow' }, btn('Run all', () => { const t = this._cpDoText != null ? this._cpDoText : (S.cpDoText || ''); this.setState({ cpDoText: t }); this.cpRunMany(t); }, 'Run every line in order', 'run'), btn('Close', () => this.setState({ cpDo: false, cpDoText: this._cpDoText != null ? this._cpDoText : S.cpDoText })), h('span', { className: 'cp-hint' }, 'Lines run one after another; * and // lines are comments; /// continues a line.'))) : null;
    const mid = h('div', { className: 'cp-mid' },
      h('div', { className: 'cp-res', ref: resRef, role: 'log', 'aria-live': 'polite', 'aria-label': 'Results' }, resRows.length ? resRows : h('div', { className: 'cp-empty big' }, h('b', null, 'Type a Stata command below and press Enter.'), h('br'), 'For example  summarize ' + ((cols.find(c => c.type === 'numeric') || {}).name || 'x') + '  or  tabulate ' + ((cols.find(c => c.type !== 'numeric') || cols[0] || {}).name || 'x') + '. Buttons on the page that run something print their command here too.')),
      doBox,
      sg ? h('div', { key: 'sug-' + sg.tok, className: 'cp-sug', role: 'listbox', 'aria-label': 'Suggestions: ' + sg.list.length }, sg.list.map((x, i) => { const on = i === Math.min(S.cpSugI || 0, sg.list.length - 1); return h('button', { key: x.name, type: 'button', role: 'option', 'aria-selected': on, className: on ? 'on' : '', onMouseDown: e => { e.preventDefault(); this.cpInsert(x.name, true); } }, h('span', null, x.name), h('em', null, on ? 'Tab · ' + x.sub : x.sub)); })) : null,
      h('div', { className: 'cp-cl' }, h('span', { className: 'cp-prompt' }, S.cpLoopN ? '  ' + (S.cpLoopN + 1) + '.' : prompt.trim()),
        h('input', { ref: el => { this._cpIn = el; }, className: 'cp-in', type: 'text', autoComplete: 'off', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false, 'aria-label': 'Command', placeholder: S.cpLoopN ? 'inside a loop: each line waits for } on a line of its own · Esc cancels the loop' : dial === 'r' ? 'Stata command (the console reads Stata and a few R calls)' : 'Stata command — e.g.  tabulate sexo  ·  ↑ ↓ earlier commands · Tab completes', onKeyDown: e => this.cpKey(e), onInput: () => this.cpSuggest(), onClick: () => this.cpSuggest(), onBlur: () => setTimeout(() => { if (this.state.cpSug) { this._cpSugKey = ''; this.setState({ cpSug: null }); } }, 150) }),
        h('div', { className: 'cp-mwrap' }, btn('Commands ▾', () => this.setState({ cpMenu: !S.cpMenu }), 'Pick a command to fill in'), menu),
        btn('Do-file', () => this.setState({ cpDo: !S.cpDo }), 'Several commands at once'),
        btn('Run', () => { const el = this._cpIn; if (!el) return; const v = el.value; el.value = ''; this.cpRun(v); }, 'Run the command (Enter)', 'run')));
    return h('section', { className: 'cp', ref: sizeRef, 'aria-label': 'Console' }, head, rev, mid, vars);
  }
  // Stata conditions for console commands: x == 3, x != ., missing(x), !missing(x), inlist(x, 1, 2), inrange(x, a, b),
  // joined with & (parentheses are respected when splitting)
  // build .122: a typed condition follows Stata. Parts that the page's own filter reads the same way (==, <, <=, inrange(),
  // inlist() without ., missing()) stay as they are, so the Subgroup bar shows them as before; anything else — | ( ) !,
  // arithmetic, or > >= != (true for a missing number in Stata, never true on the page) — is kept as a Stata expression
  // and evaluated with Stata's rules (stataCond).
  cpConds(ifs) {
    const raw = this._raw, out = [], whole = String(ifs).trim();
    const ev = this.stataCond(whole); if (ev.error) return { err: ev.error };
    const expr = x => ({ v: '_expr', t: 'expr', expr: x, keep: true });
    if (/\|/.test(whole)) return { conds: [expr(whole)] };
    const find = n => { const v = this.cxVarFind(n); return v && this.ctDateNum && this.ctDateNum(v) ? '' : v; }, unq = x => String(x).trim().replace(/^"(.*)"$/, '$1');   // build .155: a date of a .dta file is a number in a condition
    const parts = []; let dep = 0, cur = '', q = false;
    for (const ch of whole) { if (ch === '"') q = !q; if (!q && ch === '(') dep++; if (!q && ch === ')') dep--; if (!q && ch === '&' && dep === 0) { parts.push(cur); cur = ''; } else cur += ch; }
    parts.push(cur);
    for (const p0 of parts.map(p => p.trim()).filter(Boolean)) {
      let m, v, mt; const xt = nm => { const j = raw.names.indexOf(nm); return j >= 0 && !!raw.cols[j].x; };   // build .153: . and .a … are told apart where the data have them
      // build .154: if s == "" and if s == "NA" compare the text itself, as Stata does: the page reads "", NA, n/a and null as missing, and found no row
      const txt = /^(\.|na|n\/a|null|)$/i, naTxt = nm => { const j = raw.names.indexOf(nm); return j >= 0 && raw.cols[j].k !== 'n' && Array.prototype.some.call(raw.cols[j].a, x => x && txt.test(x)); };
      if ((m = p0.match(/^(!|~)?\s*missing\(\s*([A-Za-z_]\w*)\s*\)$/i)) && (v = find(m[2])) && !naTxt(v)) { mt = this.effMeta(v); out.push({ v, t: 'op', op: m[1] ? '!=' : '==', val: '.', cat: !mt || mt.treatAs !== 'numeric' }); continue; }
      if ((m = p0.match(/^inlist\(\s*([A-Za-z_]\w*)\s*,(.+)\)$/i)) && (v = find(m[1])) && !/(^|,)\s*\.[a-z]?\s*(,|$)/.test(m[2]) && !/\d\.\d/.test(m[2]) && !xt(v) && !/""/.test(m[2]) && !m[2].split(',').some(x => /^\s*"/.test(x) && txt.test(unq(x)))) { mt = this.effMeta(v); const isNum = !!mt && mt.treatAs === 'numeric'; out.push({ v, t: 'in', vals: m[2].split(',').map(unq).map(x => /^-?\d+(\.\d+)?$/.test(x) && !isNum ? this.vkey(v, parseFloat(x)) : x) }); continue; }
      if ((m = p0.match(/^inrange\(\s*([A-Za-z_]\w*)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/i)) && (v = find(m[1]))) { out.push({ v, t: 'rng', lo: m[2], hi: m[3] }); continue; }
      const c = p0.match(/^([A-Za-z_]\w*)\s*(==|<=|<)\s*("[^"]*"|-?\d+|\.)$/);
      if (c && (v = find(c[1])) && !(c[3][0] === '"' && (c[2] !== '==' || txt.test(unq(c[3])) || /^"\s|\s"$/.test(c[3]))) && !(c[3] === '.' && xt(v)) && !(c[3][0] !== '"' && c[3] !== '.' && !this.exWhole(v))) { mt = this.effMeta(v); out.push({ v, t: 'op', op: c[2] === '=' ? '==' : c[2], val: unq(c[3]), cat: !mt || mt.treatAs !== 'numeric' }); continue; }
      out.push(expr(p0));
    }
    return { conds: out };
  }
  cpDescribe(d) { return this.tqDescribe(d); }   // build .154: src/console-tables.js
  // ---- build .104: every page function prints its Stata command
  // a page's own command (and table) into the console, once, marked as coming from the page
  cpPrint(o) { if (!o || !(o.stata || o.r)) return; this.pushLog({ t: 'stata', stata: o.stata || '* (no Stata command for this)', r: o.r || '# (no R code for this)', tbl: o.tbl || '', res: o.res || '' }); this.flash('Printed in the console'); }
  // TSV (as copied for Excel) to a plain text table for the console
  cpTsvText(tsv) {
    const rows = String(tsv || '').split('\n').map(l => l.split('\t')); if (!rows.length) return '';
    const n = Math.max(...rows.map(r => r.length)), w = Array.from({ length: n }, (_, j) => Math.min(28, Math.max(...rows.map(r => String(r[j] == null ? '' : r[j]).length))));
    const line = r => r.map((v, j) => { v = String(v == null ? '' : v).slice(0, 28); return j === 0 ? v.padEnd(w[j]) + ' |' : v.padStart(w[j] + 2); }).join('');
    return [line(rows[0]), '-'.repeat(w[0] + 1) + '+' + '-'.repeat(w.slice(1).reduce((a, x) => a + x + 2, 0)), ...rows.slice(1).map(line)].join('\n');
  }
  // the command for a chart under its download buttons (tlExportRow): chart-builder charts by their key
  cpCmdFor(key) { if (!/^cb-/.test(String(key))) return null; try { return this.cpChartCmd(this.state.plotKind, this.cbC ? this.cbC() : {}); } catch (e) { return null; } }
  cpPrintFor(key) { const c = this.cpCmdFor(key); if (c) this.cpPrint(c); }
  // build .125: Stata and R lines that read a date variable (text, a wave folder such as ns20200402_parallel, or a number
  // written yyyymmdd) and count it by the timeline's step: _day / day is the date, _time / time the day, Monday of the
  // week, month, quarter or year it falls in — the same codes as the page (Stata's %td, %tm, %tq)
  cpDateLines(v, c) {
    const E = this._E, d = this.cbDateOf(v), tm = this.cbTimeOf(v, c), raw = this._raw, col = raw.cols[raw.names.indexOf(v)], ST = [], R = [];
    let s0 = ''; if (d.from === 'text') for (const a of col.a) if (a != null && String(a).trim() !== '') { s0 = String(a).trim(); break; }
    const dv = 'df$' + v;
    if (d.from === 'yyyymmdd') { ST.push('generate double _day = date(string(' + v + ', "%8.0f"), "YMD")'); R.push('day <- as.Date(as.character(' + dv + '), "%Y%m%d")'); }
    else if (d.from === 'format') { const fk = d.fk;   // Stata dates kept as numbers; haven reads %td and %tc as R dates, the others as numbers
      ST.push('generate double _day = ' + ({ d: v, c: 'dofc(' + v + ')', w: 'dofw(' + v + ')', m: 'dofm(' + v + ')', q: 'dofq(' + v + ')', y: 'mdy(1, 1, ' + v + ')' }[fk]));
      R.push({ d: 'day <- as.Date(' + dv + ')', c: 'day <- as.Date(' + dv + ')', w: 'day <- as.Date(paste0(1960 + ' + dv + ' %/% 52, "-01-01")) + 7 * (' + dv + ' %% 52)', m: 'day <- as.Date(sprintf("%d-%02d-01", 1960 + ' + dv + ' %/% 12, ' + dv + ' %% 12 + 1))', q: 'day <- as.Date(sprintf("%d-%02d-01", 1960 + ' + dv + ' %/% 4, (' + dv + ' %% 4) * 3 + 1))', y: 'day <- as.Date(paste0(' + dv + ', "-01-01"))' }[fk]); }
    else if (d.kind === 'day') {
      if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(s0)) { ST.push('generate double _day = date(substr(' + v + ', 1, 10), "YMD")'); R.push('day <- as.Date(substr(' + dv + ', 1, 10))'); }
      else if (/\d{8}/.test(s0)) { ST.push('generate double _day = date(ustrregexs(0), "YMD") if ustrregexm(' + v + ', "[0-9]{8}")'); R.push('day <- as.Date(sub("^[^0-9]*([0-9]{8}).*$", "\\\\1", ' + dv + '), "%Y%m%d")'); }
      else if (/^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$/.test(s0)) { const dmy = d.order === 'dmy'; ST.push('generate double _day = date(' + v + ', "' + (dmy ? 'DMY' : 'MDY') + '")'); R.push('day <- as.Date(' + dv + ', "' + (dmy ? '%d/%m/%Y' : '%m/%d/%Y') + '")'); }
      else { const dFirst = /^\d/.test(s0); ST.push('generate double _day = date(' + v + ', "' + (dFirst ? 'DMY' : 'MDY') + '")   // check the mask against how ' + v + ' is written (e.g. ' + s0 + ')'); R.push('day <- as.Date(' + dv + ', "' + (dFirst ? '%d %b %Y' : '%b %d, %Y') + '")   # check the format against how ' + v + ' is written (e.g. ' + s0 + ')'); }
    }
    else if (d.kind === 'month') { const ym = /^\d{4}/.test(s0); ST.push('generate double _day = dofm(monthly(' + v + ', "' + (ym ? 'YM' : 'MY') + '"))'); R.push(ym ? 'day <- as.Date(paste0(sub("m", "-", ' + dv + '), "-01"))' : 'day <- as.Date(paste("1", ' + dv + '), "%d %b %Y")'); }
    else if (d.kind === 'quarter') { ST.push('generate double _day = dofq(quarterly(' + v + ', "' + (/^\d{4}/.test(s0) ? 'YQ' : 'QY') + '"))'); R.push('day <- as.Date(zoo::as.yearqtr(' + dv + ', format = "' + (/^\d{4}/.test(s0) ? '%Yq%q' : 'Q%q %Y') + '"))'); }
    else { ST.push('generate double _day = mdy(1, 1, real(' + v + '))'); R.push('day <- as.Date(paste0(' + dv + ', "-01-01"))'); }
    ST.push('format _day %td');
    const step = tm.step;
    if (step === 'day') { ST.push('generate double _time = _day', 'format _time %td'); R.push('df$time <- day'); }
    else if (step === 'week') { ST.push('generate double _time = _day - mod(dow(_day) + 6, 7)   // the Monday of the week', 'format _time %td'); R.push('df$time <- day - (as.integer(format(day, "%u")) - 1)   # the Monday of the week'); }
    else if (step === 'month') { ST.push('generate _time = mofd(_day)', 'format _time %tm'); R.push('df$time <- as.Date(format(day, "%Y-%m-01"))'); }
    else if (step === 'quarter') { ST.push('generate _time = qofd(_day)', 'format _time %tq'); R.push('df$time <- as.Date(paste0(format(day, "%Y-"), sprintf("%02d", (as.integer(format(day, "%m")) - 1) %/% 3 * 3 + 1), "-01"))'); }
    else { ST.push('generate _time = year(_day)'); R.push('df$time <- as.integer(format(day, "%Y"))'); }
    // From / To, as the page reads them
    const t0 = this.cbTimeBound(c.t0, tm, false, 'From'), t1 = this.cbTimeBound(c.t1, tm, true, 'To');
    if (t0 !== '' || t1 !== '') {
      const xd = tm.xd, lab = k => xd ? E.cbDateLab(k, xd, 'long') : String(k);
      const rDay = k => !xd ? String(k) : 'as.Date("' + (xd.kind === 'day' ? E.cbDateIso(k, xd) : xd.kind === 'month' ? E.cbDateIso(k, xd) + '-01' : (() => { const y = 1960 + Math.floor(k / 4), q = ((k % 4) + 4) % 4; return y + '-' + String(q * 3 + 1).padStart(2, '0') + '-01'; })()) + '")';
      ST.push('keep if ' + [t0 !== '' ? '_time >= ' + t0 : '', t1 !== '' ? '_time <= ' + t1 : ''].filter(Boolean).join(' & ') + '   // ' + (t0 !== '' ? 'from ' + lab(t0) : '') + (t0 !== '' && t1 !== '' ? ' ' : '') + (t1 !== '' ? 'to ' + lab(t1) : ''));
      R.push('df <- subset(df, ' + [t0 !== '' ? 'time >= ' + rDay(t0) : '', t1 !== '' ? 'time <= ' + rDay(t1) : ''].filter(Boolean).join(' & ') + ')');
    }
    return { stata: ST, r: R };
  }
  // build .146: the chart the page drew (memoized), so the code names its bars and half-widths
  cpModelOf(id, c) { try { const r = !this.cbBuild ? null : !c || c === this.cbC() ? this.cbBuild(id) : this.cbCompute(id, c, this.wRawArr(), this.mask()); return r && r.models ? r.models[0] : null; } catch (e) { return null; } }
  // Stata (and R) commands that draw what each chart-builder chart draws; charts with no official Stata command name
  // the user-written one (ssc install …)
  cpChartCmd(id, c) {
    const S = this.state, w = S.weightVar || '', cs = this.conds ? this.conds() : [], ifs = cs.length ? ' if ' + cs.map(k => this.condExpr(k, 'stata')).join(' & ') : '';
    const aw = w ? ' [aw=' + w + ']' : '', pw = w ? ' [pw=' + w + ']' : '', q = s => JSON.stringify(String(s || '')), x = c.x, y = c.y, g = c.group, f = c.facet;
    const o = (...a) => { const l = a.filter(Boolean); return l.length ? ', ' + l.join(' ') : ''; }, ttl = c.title ? 'title(' + q(c.title) + ')' : '', byf = f ? 'by(' + f + ')' : '';
    const need = (...v) => { if (v.some(z => !z)) throw new Error('pick the variables first'); };
    const vars = (c.vars || []).join(' '), R = [], ST = [];
    if (id === 'bar' || id === 'dot') { need(x); const st = c.stat || 'count'; const gr = id === 'dot' ? 'graph dot' : c.horizontal === 'no' ? 'graph bar' : 'graph hbar', ov = 'over(' + x + (c.barSort === 'desc' ? ', sort(1) descending' : c.barSort === 'asc' ? ', sort(1)' : '') + ')'; ST.push(st === 'mean' || st === 'sum' ? (need(y), gr + ' (' + st + ') ' + y + aw + ifs + o(ov, ttl)) : gr + ' (' + (st === 'percent' ? 'percent' : 'count') + ')' + (st === 'percent' ? aw : '') + ifs + o(ov, ttl)); R.push('library(ggplot2)', st === 'mean' || st === 'sum' ? 'ggplot(df, aes(' + x + ', ' + y + ')) + stat_summary(fun = ' + st + ', geom = "' + (id === 'dot' ? 'point' : 'col') + '")' + (id === 'dot' ? ' + coord_flip()' : '') : id === 'dot' ? 'ggplot(df, aes(' + x + ')) + geom_point(aes(y = after_stat(' + (st === 'percent' ? '100 * count / sum(count)' : 'count') + ')), stat = "count") + coord_flip()' : 'ggplot(df, aes(' + x + ')) + geom_bar(' + (st === 'percent' ? 'aes(y = after_stat(100 * prop), group = 1)' : '') + ') + coord_flip()'); }
    else if (id === 'groupbar' || id === 'stackcount') { need(x, y); ST.push('graph hbar (' + (c.stat === 'percent' ? 'percent' : 'count') + ')' + ifs + o('over(' + y + ') over(' + x + ')', 'asyvars', id === 'stackcount' ? 'stack' : '', c.stat === 'percent' ? 'percentages' : '', ttl)); R.push('library(ggplot2)', 'ggplot(df, aes(' + x + ', fill = ' + y + ')) + geom_bar(position = "' + (id === 'stackcount' ? 'stack' : 'dodge') + '")'); }
    else if (id === 'stack') { need(x, y); ST.push('graph hbar' + aw + ifs + o('over(' + y + ') over(' + x + ')', 'asyvars stack percentages', ttl)); R.push('library(ggplot2)', 'ggplot(df, aes(' + x + ', fill = ' + y + ')) + geom_bar(position = "fill") + coord_flip()'); }
    else if (id === 'likert') { need(y); ST.push('* Likert chart: ssc install likert (or the same bars below)', 'graph hbar (percent)' + aw + ifs + o('over(' + y + ')', x ? 'over(' + x + ')' : '', 'asyvars stack percentages', ttl)); R.push('library(ggplot2)', 'ggplot(df, aes(' + (x || '""') + ', fill = ' + y + ')) + geom_bar(position = "fill") + coord_flip()'); }
    else if (id === 'pie' || id === 'donut') { need(x); ST.push((id === 'donut' ? '* donut: a pie with a hole is not built in; the pie\n' : '') + 'graph pie' + aw + ifs + o('over(' + x + ')', 'plabel(_all percent, format(%4.1f))', byf, ttl)); R.push('library(ggplot2)', 'ggplot(df, aes("", fill = ' + x + ')) + geom_bar(width = 1) + coord_polar("y")'); }
    // build .146: the bars the page drew (Stata's default rule, discrete, bin(), width(), start()) and its curves; R draws the
    // same breaks, heights and curves (the kernel density with Stata's half-width for these data)
    else if (id === 'hist') { need(x); const m0 = this.cpModelOf(id, c), sp = m0 && m0.binSpec, st = c.stat || 'count', f8 = v => String(+(+v).toPrecision(10)), cv = c.curve || '';
      const binO = (sp ? sp.discrete : c.discrete === 'yes') ? ['discrete', c.width ? 'width(' + c.width + ')' : '', c.start ? 'start(' + c.start + ')' : ''] : [c.bins && c.bins !== 'auto' ? 'bin(' + c.bins + ')' : '', c.width ? 'width(' + c.width + ')' : '', c.start ? 'start(' + c.start + ')' : ''];
      ST.push((w ? '* histogram takes frequency weights only; the weight is left out\n' : '') + 'histogram ' + x + ifs + o(({ percent: 'percent', fraction: 'fraction', density: '', count: 'frequency' })[st], ...binO, cv === 'both' ? 'normal kdensity' : cv, ttl));
      const yA = { density: 'after_stat(density)', fraction: 'after_stat(count / sum(count))', percent: 'after_stat(100 * count / sum(count))' }[st];
      if (!sp) R.push('library(ggplot2)', 'ggplot(df, aes(' + x + ')) + geom_histogram(' + (c.bins && c.bins !== 'auto' ? 'bins = ' + c.bins : '') + ')');
      else { const b0 = sp.discrete ? sp.start - sp.width / 2 : sp.start, b1 = b0 + sp.k * sp.width, sc = st === 'density' ? 1 : st === 'fraction' ? sp.width : st === 'percent' ? 100 * sp.width : (m0.n || 0) * sp.width, more = cv ? ' +' : '';
        R.push('library(ggplot2)', 'ggplot(df, aes(' + x + ')) +', '  geom_histogram(' + (yA ? 'aes(y = ' + yA + '), ' : '') + 'breaks = seq(' + f8(b0) + ', ' + f8(b1) + ', length.out = ' + (sp.k + 1) + '), closed = "left", colour = "white")' + more);
        if (cv === 'normal' || cv === 'both') R.push('  stat_function(fun = function(z) dnorm(z, mean(df$' + x + ', na.rm = TRUE), sd(df$' + x + ', na.rm = TRUE)) * ' + f8(sc) + ', xlim = c(' + f8(b0) + ', ' + f8(b1) + '), n = 300)' + (cv === 'both' ? ' +' : ''));
        if ((cv === 'kdensity' || cv === 'both') && m0.kdeH) R.push('  geom_density(aes(y = after_stat(density) * ' + f8(sc) + '), kernel = "epanechnikov", bw = ' + f8(m0.kdeH) + ')   # bw: Stata\'s half-width for these data'); } }
    // build .146: kdensity's kernel, half-width, points and normal; R's density() with the same kernel and half-width
    // (R's kernels are scaled by their standard deviation: epan2, biweight, triangle, rectangle and cosine are rescaled)
    else if (id === 'density') { need(x); const m0 = this.cpModelOf(id, c), kd = m0 && m0.kde, kn = c.kernel || 'epanechnikov', f8 = v => String(+(+v).toPrecision(8));
      const kO = kn !== 'epanechnikov' ? 'kernel(' + kn + ')' : '', bwO = c.bw ? 'bwidth(' + c.bw + ')' : '', nO = c.npts ? 'n(' + c.npts + ')' : '', twc = !!c.tw && !c.normal;
      ST.push(g ? 'twoway kdensity ' + x + aw + ifs + o('by(' + g + ', note(""))', kO, bwO, nO, ttl) : (twc ? 'twoway kdensity ' : 'kdensity ') + x + aw + ifs + o(kO, bwO, nO, c.normal ? 'normal' : '', ttl));
      const RK = { epanechnikov: ['epanechnikov', 1], gaussian: ['gaussian', 1], epan2: ['epanechnikov', 1 / Math.sqrt(5)], biweight: ['biweight', 1 / Math.sqrt(7)], triangle: ['triangular', 1 / Math.sqrt(6)], rectangle: ['rectangular', 1 / Math.sqrt(3)], cosine: ['cosine', Math.sqrt(1 / 3 - 2 / (Math.PI * Math.PI)) / 2] }[kn];
      const rk = RK || ['biweight', 1 / Math.sqrt(7)], h = c.bw ? +c.bw : kd && kd.h && kd.h.length === 1 ? kd.h[0] : null;
      R.push('library(ggplot2)', ...(RK ? [] : ['# R\'s density() has no Parzen kernel; the biweight is the nearest']), 'ggplot(df, aes(' + x + (g ? ', colour = ' + g : '') + ')) + geom_density(kernel = "' + rk[0] + '", bw = ' + (h != null ? f8(h * rk[1]) : '"nrd0"') + ')' + (c.normal && !g ? ' +\n  stat_function(fun = dnorm, args = list(mean = mean(df$' + x + ', na.rm = TRUE), sd = sd(df$' + x + ', na.rm = TRUE)), linetype = "dashed")' : '') + (h != null ? '   # bw: Stata\'s half-width' + (c.bw ? '' : ' for these data') + (rk[1] !== 1 ? ', in R\'s scale for this kernel' : '') : '   # bw "nrd0": R\'s rule for each group, close to Stata\'s')); }
    // build .146: qnorm, pnorm, ac and pac; in R the same points and bands
    else if (id === 'qnorm' || id === 'pnorm') { need(x); ST.push(id + ' ' + x + ifs + o(ttl)); R.push('library(ggplot2)', 'v <- sort(na.omit(df$' + x + ')); n <- length(v)', id === 'qnorm' ? 'd <- data.frame(q = mean(v) + sd(v) * qnorm(seq_len(n) / (n + 1)), v = v)   # Stata: i/(N+1)' : 'd <- data.frame(p = seq_len(n) / (n + 1), f = pnorm((v - mean(v)) / sd(v)))', id === 'qnorm' ? 'ggplot(d, aes(q, v)) + geom_point() + geom_abline(intercept = 0, slope = 1) + labs(x = "Inverse Normal", y = "' + x + '")' : 'ggplot(d, aes(p, f)) + geom_point() + geom_abline(intercept = 0, slope = 1) + labs(x = "Empirical P[i] = i/(N+1)", y = "Normal F[(' + x + '-m)/s]")'); }
    else if (id === 'ac' || id === 'pac') { need(x); const t = S.tsT || '', m0 = this.cpModelOf(id, c), K = m0 && m0.table ? m0.table.length : (c.lags || 20), lvl = c.level ? +c.level : +(100 * (1 - this.alpha())).toFixed(4);
      if (t) ST.push('tsset ' + t); ST.push(id + ' ' + x + ifs + o(c.lags ? 'lags(' + c.lags + ')' : '', lvl !== 95 ? 'level(' + lvl + ')' : '', id === 'pac' && c.yw ? 'yw' : '', ttl));   // the page's level (Settings) unless it is Stata's 95
      R.push('library(ggplot2)', 'x <- ' + (t ? 'df$' + x + '[order(df$' + t + ')]' : 'df$' + x) + '; n <- length(x); K <- ' + K + '; z <- qnorm(' + String(+(1 - (1 - lvl / 100) / 2).toFixed(6)) + ')',
        id === 'ac' ? 'r <- acf(x, lag.max = K, plot = FALSE)$acf[-1]; se <- sqrt(c(1, 1 + 2 * cumsum(r^2))[1:K] / n)   # Bartlett\'s formula' : c.yw ? 'r <- pacf(x, lag.max = K, plot = FALSE)$acf[, 1, 1]; se <- rep(1 / sqrt(n), K)   # Yule-Walker' : 'r <- sapply(1:K, function(k) { e <- embed(x, k + 1); coef(lm(e[, 1] ~ e[, -1]))[k + 1] }); se <- rep(1 / sqrt(n), K)   # Stata\'s regression-based PAC',
        'ggplot(data.frame(lag = 1:K, r = r), aes(lag, r)) + geom_ribbon(aes(ymin = -z * se, ymax = z * se), alpha = 0.2) + geom_segment(aes(xend = lag, yend = 0)) + geom_point() + labs(x = "Lag", y = "' + (id === 'ac' ? 'Autocorrelations' : 'Partial autocorrelations') + ' of ' + x + '")'); }
    else if (id === 'box') { need(x); ST.push('graph box ' + x + aw + ifs + o(ttl)); R.push('boxplot(df$' + x + ')'); }
    else if (id === 'gbox' || id === 'violin') { need(x, y); ST.push((id === 'violin' ? '* violin plot: ssc install vioplot\nvioplot ' + y + ifs + ', over(' + x + ')\n* or the box plot:\n' : '') + 'graph box ' + y + aw + ifs + o('over(' + x + ')', ttl)); R.push('library(ggplot2)', 'ggplot(df, aes(' + x + ', ' + y + ')) + geom_' + (id === 'violin' ? 'violin' : 'boxplot') + '()'); }
    // build .146: Stata's lowess (bandwidth, mean, noweight), by group in panels; in R the same smoother, written out
    else if (id === 'smooth') { need(x, y); const lo = [c.lbw ? 'bwidth(' + c.lbw + ')' : '', c.lmean ? 'mean' : '', c.noweight ? 'noweight' : ''].filter(Boolean).join(' ');
      ST.push('twoway (scatter ' + y + ' ' + x + ') (lowess ' + y + ' ' + x + (lo ? ', ' + lo : '') + ')' + ifs + o(g ? 'by(' + g + ')' : '', ttl));
      R.push('library(ggplot2)', '# Stata\'s lowess: running-line least squares, tricube weights, no robustness steps',
        'stata_lowess <- function(x, y, bw = 0.8, mean = FALSE, noweight = FALSE) {', '  ok <- !is.na(x) & !is.na(y); o <- order(x[ok]); x <- x[ok][o]; y <- y[ok][o]; n <- length(x); k <- floor((n * bw - 0.5) / 2)',
        '  s <- sapply(seq_len(n), function(i) { j <- max(1, i - k):min(n, i + k); d <- 1.0001 * max(x[max(j)] - x[i], x[i] - x[min(j)])', '    w <- if (noweight || d == 0) rep(1, length(j)) else (1 - (abs(x[j] - x[i]) / d)^3)^3',
        '    if (mean) return(weighted.mean(y[j], w)); b <- coef(lm(y[j] ~ x[j], weights = w)); if (is.na(b[2])) weighted.mean(y[j], w) else b[1] + b[2] * x[i] })', '  data.frame(x = x, y = s)', '}',
        g ? 'sm <- do.call(rbind, lapply(split(df, df$' + g + '), function(d) cbind(stata_lowess(d$' + x + ', d$' + y + (c.lbw ? ', bw = ' + c.lbw : '') + (c.lmean ? ', mean = TRUE' : '') + (c.noweight ? ', noweight = TRUE' : '') + '), ' + g + ' = d$' + g + '[1])))' : 'sm <- stata_lowess(df$' + x + ', df$' + y + (c.lbw ? ', bw = ' + c.lbw : '') + (c.lmean ? ', mean = TRUE' : '') + (c.noweight ? ', noweight = TRUE' : '') + ')',
        'ggplot(df, aes(' + x + ', ' + y + (g ? ', colour = ' + g : '') + ')) + geom_point() + geom_line(data = sm, aes(x, y' + (g ? ', colour = ' + g : '') + '))'); }
    else if (['scatterplain', 'scatter', 'smooth', 'hexbin'].includes(id)) { need(x, y);
      if (id === 'hexbin') ST.push('* hexbin: ssc install hexplot', 'hexplot ' + y + ' ' + x + ifs);
      else if (id === 'scatterplain' && g) ST.push('separate ' + y + ', by(' + g + ') veryshortlabel', 'scatter ' + y + '?* ' + x + ifs + o(ttl));
      else ST.push('twoway (scatter ' + y + ' ' + x + ')' + (id === 'scatter' ? ' (lfit ' + y + ' ' + x + ')' : id === 'smooth' ? ' (lowess ' + y + ' ' + x + ')' : '') + ifs + o(ttl));
      R.push('library(ggplot2)', 'ggplot(df, aes(' + x + ', ' + y + (g ? ', colour = ' + g : '') + ')) + ' + (id === 'hexbin' ? 'geom_hex()' : 'geom_point()' + (id === 'scatter' ? ' + geom_smooth(method = "lm")' : id === 'smooth' ? ' + geom_smooth(method = "loess")' : ''))); }
    else if (id === 'matrix') { need(vars); ST.push('graph matrix ' + vars + aw + ifs + o('half', ttl)); R.push('pairs(df[c(' + (c.vars || []).map(q).join(', ') + ')])'); }
    else if (id === 'corrmap') { need(vars); ST.push('* heat map: ssc install heatplot', 'correlate ' + vars + aw + ifs, 'matrix C = r(C)', 'heatplot C, values(format(%4.2f)) lower'); R.push('cor(df[c(' + (c.vars || []).map(q).join(', ') + ')], use = "pairwise.complete.obs")'); }
    else if (id === 'heatmap') { need(x, g, y); ST.push('* heat map: ssc install heatplot', 'heatplot ' + y + ' i.' + g + ' i.' + x + aw + ifs + ', statistic(mean) values(format(%9.2f))'); R.push('aggregate(' + y + ' ~ ' + g + ' + ' + x + ', df, mean)'); }
    else if (id === 'mean' || id === 'proportion') { need(x, y); const ex = this.stEnc(x), xe = ex.v; ST.push(...ex.pre, (id === 'proportion' ? 'proportion ' + y + pw + ifs + ', over(' + xe + ')\n' : 'mean ' + y + pw + ifs + ', over(' + xe + ')\n') + 'regress ' + y + ' i.' + xe + pw + ifs, 'margins ' + xe, 'marginsplot, recast(scatter)' + (c.title ? ' title(' + q(c.title) + ')' : '')); R.push('aggregate(' + y + ' ~ ' + x + ', df, function(v) c(mean = mean(v), lo = t.test(v)$conf.int[1], hi = t.test(v)$conf.int[2]))'); }
    // build .146: what the page draws, the means within each category: the dumbbell as graph dot's two markers, the
    // slope chart as pcspike lines on the collapsed means (it ran in no Stata as written: rows, not means)
    else if (id === 'dumbbell' || id === 'slope') { need(x, c.lo, y);
      if (id === 'dumbbell') ST.push('graph dot (mean) ' + c.lo + ' ' + y + aw + ifs + o('over(' + x + ')', 'marker(1, msymbol(O)) marker(2, msymbol(O))', ttl));
      else ST.push('preserve', 'collapse (mean) ' + c.lo + ' ' + y + aw + ifs + ', by(' + x + ')', 'generate _first = 0', 'generate _second = 1', 'twoway (pcspike ' + c.lo + ' _first ' + y + ' _second) (scatter ' + c.lo + ' _first, mlabel(' + x + ') mlabposition(9)) (scatter ' + y + ' _second, mlabel(' + x + ') mlabposition(3))' + o('xlabel(0 ' + q(c.lo) + ' 1 ' + q(y) + ')', 'xscale(range(-0.6 1.6))', 'legend(off)', ttl), 'restore');
      R.push('library(dplyr); library(ggplot2)', 'm <- df %>% group_by(' + x + ') %>% summarise(first = mean(' + c.lo + ', na.rm = TRUE), second = mean(' + y + ', na.rm = TRUE))', id === 'dumbbell' ? 'ggplot(m) + geom_segment(aes(x = first, xend = second, y = ' + x + ', yend = ' + x + ')) + geom_point(aes(first, ' + x + ')) + geom_point(aes(second, ' + x + '))' : 'ggplot(m) + geom_segment(aes(x = 0, xend = 1, y = first, yend = second, colour = ' + x + '))'); }
    else if (id === 'paired') { need(x, y); ST.push('generate _before = 0', 'generate _after = 1', 'twoway (pcspike ' + x + ' _before ' + y + ' _after) (scatter ' + x + ' _before) (scatter ' + y + ' _after)' + ifs + o('xlabel(0 ' + q(x) + ' 1 ' + q(y) + ')', 'xscale(range(-0.5 1.5))', 'legend(off)', ttl), 'drop _before _after', 'ttest ' + y + ' == ' + x + ifs); R.push('library(ggplot2)', 'ggplot(df) + geom_segment(aes(x = 0, xend = 1, y = ' + x + ', yend = ' + y + '))', 't.test(df$' + y + ', df$' + x + ', paired = TRUE)'); }
    else if (id === 'survival') { need(x, y); ST.push('stset ' + x + ', failure(' + y + ')', 'sts graph' + (g ? ', by(' + g + ')' : '')); R.push('library(survival)', 'plot(survfit(Surv(' + x + ', ' + y + ') ~ ' + (g || '1') + ', data = df))'); }
    else if (['coefficient', 'prediction', 'interaction', 'marginal', 'event', 'modelcompare', 'conjoint'].includes(id)) {
      if ((c.source || 'columns') === 'current' && this.descFor && (this.descFor() || {}).t === 'reg') { const reg = this.cmdText(this.tagSg(this.descFor()), 'stata'); ST.push(reg, id === 'coefficient' ? '* coefficient plot: ssc install coefplot\ncoefplot, drop(_cons) xline(0)' : id === 'interaction' ? 'margins ' + ((S.regIx || [])[0] ? (S.regIx[0].a + '#' + S.regIx[0].b) : (S.mgX || '')) + '\nmarginsplot' : 'margins ' + (S.mgX || '') + '\nmarginsplot'); }
      else { need(x, y); ST.push('* estimates stored as variables: ' + y + ' (estimate)' + (c.lo ? ', ' + c.lo + ' – ' + c.hi + ' (bounds)' : ''), 'twoway ' + (c.lo && c.hi ? '(rcap ' + c.lo + ' ' + c.hi + ' ' + x + ') ' : '') + '(scatter ' + y + ' ' + x + ')' + ifs + o('yline(0)', ttl)); }
      R.push('# see Regression → the R code of the model'); }
    else if (id === 'map') { ST.push('* map: ssc install spmap (shapefile converted with spshape2dta)', 'spmap ' + (y || 'value') + ' using coords.dta, id(_ID) fcolor(Blues) clmethod(quantile)'); R.push('library(sf); library(ggplot2)', 'ggplot(shapes) + geom_sf(aes(fill = ' + (y || 'value') + '))'); }
    else if (['line', 'area', 'panel', 'multiline'].includes(id)) { need(x, y);
      // build .125: a date variable is read and counted by the page's time step first (_time in Stata, time in R)
      const dt = this.cbDateOf && this.cbDateOf(x) ? this.cpDateLines(x, c) : null, X = dt ? '_time' : x, XR = dt ? 'time' : x;
      const cd = this.cbCoded ? this.cbCoded(y) : null, st = this.cbTlStat ? this.cbTlStat(c, cd) : 'mean', gby = g ? ' ' + g : '', how = g ? (id === 'panel' ? 'twoway line ~ ' + X + ', by(' + g + ')' : 'xtset ' + g + ' ' + X + '\nxtline ~, overlay') : 'twoway ' + (id === 'area' ? 'area' : 'line') + ' ~ ' + X;
      const eg = g && !(this.effMeta(g) && this.effMeta(g).type === 'numeric') ? this.stEnc(g) : null, enc = eg ? eg.pre.join('\n') + '\n' : '', gg = eg ? eg.v : g, how2 = enc ? how.replace(new RegExp('\\b' + g + '\\b', 'g'), gg) : how;
      // build .125: the answers left out (Leave out, “Not asked” by default) stay out of the 100%, as on the page
      const dropK = cd && this.cbDropSet ? [...this.cbDropSet(cd, c, st)] : [], numY = this.effMeta(y) && this.effMeta(y).type === 'numeric', notIn = dropK.length ? this.stIn(y, dropK.map(k => numY ? k : q(k)), true) : '';
      ST.push('preserve'); if (dt) ST.push(...dt.stata);
      if (st === 'each' || st === 'eachn') { ST.push('tabulate ' + y + (notIn ? ' if ' + notIn : '') + ', generate(_a)' + (notIn ? '   // left out: ' + dropK.join(', ') : ''), 'collapse (' + (st === 'eachn' ? 'sum' : 'mean') + ') _a*' + (st === 'eachn' ? '' : pw) + ifs + ', by(' + X + gby + ')'); if (st === 'each') ST.push('foreach v of varlist _a* {', '    replace `v\' = 100 * `v\'', '}'); ST.push(enc + how2.replace('~', '_a*')); }
      else if (st === 'one' && cd) { const k = (c.ans != null ? c.ans : (cd.codes[0] || {}).key); ST.push('generate byte _ans = (' + y + ' == ' + k + ') if !missing(' + y + ')' + (notIn ? ' & ' + notIn : ''), 'collapse (mean) _ans' + pw + ifs + ', by(' + X + gby + ')', 'replace _ans = 100 * _ans', enc + how2.replace('~', '_ans')); }
      else ST.push('collapse (mean) ' + y + pw + ifs + ', by(' + X + gby + ')', enc + how2.replace('~', y));
      ST.push('restore'); if (c.smooth) ST.splice(ST.length - 1, 0, '* the page also smooths the line (moving average); see tssmooth ma');
      R.push(...(dt ? dt.r : []), 'library(ggplot2)', 'a <- aggregate(' + y + ' ~ ' + XR + (g ? ' + ' + g : '') + ', df, mean)', 'ggplot(a, aes(' + XR + ', ' + y + (g ? ', colour = ' + g : '') + ')) + geom_line()'); }
    else return null;
    return { stata: this.stNames(ST.join('\n')), r: R.join('\n') };
  }
  // build .153: the missing codes as Stata takes them: mvdecode's mv() takes numbers; a word (NA) is blanked in the text
  // variables that hold it, and a variable that only held numbers besides becomes numeric
  stMissCodes(t) {
    const all = String(t).split(/[\s,;]+/).filter(Boolean), num = all.filter(x => isFinite(Number(x))), wd = all.filter(x => !isFinite(Number(x))), out = num.length ? ['mvdecode _all, mv(' + num.join(' ') + ')'] : [], raw = this._raw;
    if (wd.length && raw) { const S = new Set(wd); let k = 0;
      raw.names.forEach((v, j) => { const c = raw.cols[j]; if (!c || c.k === 'n' || k >= 40) return; let hit = false, nums = true, some = false; for (const x of c.a) { if (x == null || x === '') continue; if (S.has(String(x))) hit = true; else { some = true; if (!isFinite(Number(x))) nums = false; } if (hit && !nums) break; }
        if (hit) { k++; out.push('replace ' + v + ' = "" if ' + this.stIn(v, wd.map(x => '"' + x + '"')), ...(nums && some ? ['destring ' + v + ', replace'] : [])); } });
      if (!k) out.push('* no text variable holds ' + wd.join(' or ')); }
    return out.join('\n');
  }
  // Settings that change later commands print once: the page weight, the survey design, missing codes, the level
  cpWatchSettings() {
    const S = this.state; if (S.screen !== 'work' || !this._raw) { this._cpSet = null; return; }
    const snap = { w: S.weightVar || '', psu: S.svyPsu || '', st: S.svyStrata || '', mc: String(S.missingCodes || '').trim(), a: String(S.alphaSel || '') }, prev = this._cpSet; this._cpSet = snap;
    if (!prev || (this._cpTyping && Date.now() - this._cpTyping < 3000)) return;   // first look, or a typed command that logs itself
    if (snap.w !== prev.w) this.pushLog({ t: 'stata', stata: snap.w ? '* the page now weights every analysis by ' + snap.w + ' (the commands below carry [pw=' + snap.w + '] or [aw=' + snap.w + '])' : '* the page weight is cleared', r: snap.w ? '# the page now weights every analysis by ' + snap.w : '# the page weight is cleared', res: '' });
    if (snap.psu !== prev.psu || snap.st !== prev.st) this.pushLog({ t: 'stata', stata: snap.psu || snap.st ? 'svyset ' + (snap.psu || '_n') + (snap.w ? ' [pw=' + snap.w + ']' : '') + (snap.st ? ', strata(' + snap.st + ')' : '') : 'svyset, clear', r: snap.psu || snap.st ? 'des <- survey::svydesign(ids = ~' + (snap.psu || '1') + (snap.st ? ', strata = ~' + snap.st : '') + (snap.w ? ', weights = ~' + snap.w : '') + ', data = df, nest = TRUE)' : 'rm(des)', res: '' });
    if (snap.mc !== prev.mc && snap.mc) this.pushLog({ t: 'stata', stata: this.stMissCodes(snap.mc), r: 'df[] <- lapply(df, function(x) if (is.numeric(x)) replace(x, x %in% c(' + snap.mc.split(/[\s,;]+/).filter(Boolean).join(', ') + '), NA) else x)', res: 'treated as missing in every numeric variable' });
    if (snap.a !== prev.a && Number(snap.a) > 0) this.pushLog({ t: 'stata', stata: 'set level ' + +(100 * (1 - Number(snap.a))).toFixed(2), r: '# conf.level = ' + +(1 - Number(snap.a)).toFixed(4), res: '' });
  }
  // ---- build .105: typed commands that run on the Tests ▾ engine (the built-in engine, validated against R)
  // ranksum, signrank, kwallis, prtest / prtesti, bitest / bitesti, mcc, tab a b, exact, anova, pwmean, mlogit,
  // probit, nbreg, qreg, mixed, melogit / mepoisson / menbreg, stset, sts, stcox, streg, pca,
  // factor, rotate, misstable, cluster kmeans, duplicates report, bootstrap, and svy: mean / total / proportion /
  // tabulate (build .147: lasso and elasticnet moved to console-tests.js, in Stata's layout). Each fills its Tests page and runs it; the console prints the result once, under
  // the Stata command that reproduces it (which can carry options the engine always uses, e.g. vce(cluster id)).
  // an if typed on the command becomes the page's subgroup until the next command, as for regress
  cpIfPatch(ifs) {
    const S = this.state, E = this._E, r = this.stataConds(ifs); if (r.err) return { err: r.err };
    let all = [...((S.subg && S.subg.all) || [])];
    for (const c of r.conds) {
      const isNum = !c.cat, val = c.val, numV = /^-?\d+(\.\d+)?$/.test(String(val).trim());
      all.push(c.t === 'expr' || c.t === 'in' || c.t === 'rng' ? c : c.op === '==' && c.val !== '.' ? { v: c.v, t: 'in', vals: [numV ? (isNum ? E.numLab(parseFloat(val)) : this.vkey(c.v, parseFloat(val))) : val] } : { v: c.v, t: 'op', op: c.op, val, cat: c.cat });
    }
    this._cxIf = { prev: S.subg, sig: JSON.stringify(all) };
    return { subg: Object.assign({}, S.subg, { all }) };
  }
  cpEngine(s) {
    let body = String(s || '').trim(), m, svy = false;
    if ((m = body.match(/^svy\s*(?:,[^:]*)?:\s*/i))) { svy = true; body = body.slice(m[0].length);
      // build .132: svy, subpop(…): was run without its option (the whole sample's estimate under a subpop command)
      if (/^svy\s*,\s*\S/i.test(m[0])) { this.setState({ mfCmdErr: "svy options such as subpop() are not available in the console yet. For a subpopulation, Tests ▾ → Survey inference takes the subgroup as Stata's subpop() does, keeping the full design; svy: … if … restricts the sample instead, which changes the standard errors.", mfCmdOk: '' }); return true; } }
    const v0 = ((body.match(/^[a-z]\w*/i) || [''])[0]).toLowerCase();
    // build .110: with 0 observations, commands that need data answer as Stata does (r(2000))
    { const ne = !svy && this.cqNoObs ? this.cqNoObs(body) : ''; if (ne) { this.setState({ mfCmdErr: ne, mfCmdOk: '' }); return true; } }
    if (this._raw && this._raw.n === 0 && /^(ta|tab|tabu|tabul|tabula|tabulat|tabulate|tab1|tab2|pwcorr|cor|corr|correlate|ttest|oneway|anova|regress|reg|logit|logistic|ologit|probit|poisson|mlogit|nbreg|qreg|ranksum|kwallis|signrank|prtest|bitest|mcc|pwmean|histogram|hist|scatter|twoway|tw|graph|gr|line|tsline|kdensity|spearman|sdtest|swilk|ci|proportion|prop|mean|tabstat|table|xtreg|xtlogit|xtprobit|xtpoisson|xtgee|clogit|mixed|melogit|mepoisson|menbreg|stcox|streg|sts|stset|pca|factor|alpha|margins|cluster|lasso|elasticnet|bootstrap|levelsof|misstable|xtile|egen|median|signtest|sktest|centile|esize|contract|zip|zinb|truncreg|cloglog|tobit|ivregress|ivprobit|ivtobit)$/.test(v0)) { this.setState({ mfCmdErr: 'no observations — the dataset has 0 observations; add them with  set obs 100  or type them in the Data Editor', mfCmdOk: '' }); return true; }
    if (!svy && v0 === 'xtset') { const mm = body.match(/^xtset\s+(\w+)\s+(\w+)/i), L = mm ? this.cxVarlist(mm[1] + ' ' + mm[2]) : null; if (L && !L.bad.length && L.vars.length === 2) this._cpXt = { id: L.vars[0], t: L.vars[1] }; return false; }
    const ENG = /^(ranksum|signrank|kwallis|prtest|prtesti|bitest|bitesti|mcc|mcci|anova|pwmean|mlogit|probit|nbreg|qreg|mixed|xtmixed|melogit|mepoisson|menbreg|stset|sts|stcox|streg|pca|factor|rotate|misstable|cluster|duplicates|bootstrap)$/;   // build .147: lasso and elasticnet run in console-tests.js (Stata's layout)
    if (svy) { if (!/^(mean|total|proportion|prop|ta|tab|tabu|tabul|tabula|tabulat|tabulate)$/.test(v0)) return false; }
    else if (!ENG.test(v0)) return false;   // build .153: tabulate …, exact is printed by tabulate itself (src/console-tables.js)
    const fail = msg => { this.setState({ mfCmdErr: msg, mfCmdOk: '' }); return true; };
    if (this._asBusy || this._cpEngBusy) return fail('The Tests engine is still running the last command — wait a moment and run this one again');
    try { return this.cpEngineParse(body, v0, svy, fail); } catch (e) { return fail(String(e && e.message || e)); }
  }
  cpEngineParse(body, v0, svy, fail) {
    const S = this.state, raw = this._raw;
    if (v0 === 'bootstrap') return this.cdGuard(() => this.ckBootstrap(body));   // build .153: console-tests.js — any statistic of ten commands, Stata's defaults and output
    // mixed models: the random part after ||
    let rePart = '';
    if (/^(mixed|xtmixed|melogit|mepoisson|menbreg)$/.test(v0)) { const k = body.indexOf('||'); if (k < 0) return fail(v0 + ' needs the group after ||, e.g.  ' + v0 + ' y x || id:'); rePart = body.slice(k + 2).trim(); body = body.slice(0, k).trim(); }
    const P = this.cxSplit(body), O = this.cxOpts(P.opt), T = P.toks, V = t => this.cpVar(t), one = t => (t ? V(t) : null);
    let reOpts = {}; if (rePart) { const ci = rePart.indexOf(','); if (ci >= 0) { reOpts = this.cxOpts(rePart.slice(ci + 1)); rePart = rePart.slice(0, ci).trim(); } Object.assign(O, reOpts); }
    const ctx = { ifs: P.ifs, O };
    if (P.wt && !svy && v0 !== 'mcc' && !(v0 === 'anova' && O.repeated === undefined)) return fail(v0 + ' runs unweighted here — drop [' + P.wt + '=' + P.wv + ']  (for survey weights: svyset, then svy: …)');
    // build .111: these five are computed and printed as Stata does (src/console-more.js)
    if (!svy && this.cqTests && /^(ranksum|kwallis|signrank|prtest|bitest)$/.test(v0)) return this.cqTests(body, v0, fail);
    if (/\sin\s+-?\d/.test(body)) return fail('in ranges are not available with ' + v0 + ' here — use if');
    const only = (...allowed) => { const k = Object.keys(O).find(k => !['level', 'nolog', 'noheader', 'nohead', ...allowed].some(a => a === k || (k.length >= 3 && a.startsWith(k)))); if (k) throw new Error('option ' + k + ' not allowed with ' + v0 + ' here');
      // build .154: an abbreviated option counts under its full name (mixed …, cov(un) was read and then fitted as independent)
      for (const k of Object.keys(O)) { if (allowed.includes(k)) continue; const a = allowed.find(a => k.length >= 3 && a.startsWith(k)); if (a && O[a] === undefined) O[a] = O[k]; } };
    const list = toks => { const L = this.cxVarlist(toks.join(' ')); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); return L.vars; };
    // factor-variable terms: i.x categorical, c.x continuous; interactions only where the method fits them
    // build .122: as in Stata, a bare variable stored as numbers is continuous (a labelled 0/1 entered as a factor); a base
    // level other than the first (ib3., b3., bn.) is refused (it was ignored, changing the reference category silently)
    // build .124: factor-variable terms — an interaction (a#b, a##b, c.age#c.age) or a single level (2.race) becomes a
    // derived column named as Stata names it (1.south#c.year, 2.race), computed from its parts when the model runs
    const fvTerms = (toks, vars, treat) => {
      const all = this.ceParseTerms(toks.map(t => /#|^\d+\.|^[ic]\.|^i?bn?[\d(.]/i.test(t) && /[.#]/.test(t) ? t : (this._raw.cols[this._raw.names.indexOf(this.cxVarFind(t) || t)] || {}).k === 'n' ? t : 'i.' + t));
      const mk = this.mask(), N0 = this._raw.n, smp = new Uint8Array(N0);
      for (let i = 0; i < N0; i++) { if (mk && !mk[i]) continue; let ok = true; for (const t of all) for (const p of t.parts) { const x = p.f ? this.ceFac(p.v).a[i] : this.ceNumA(p.v)[i]; if (!this.ceOk(x) || (typeof x === 'number' && !Number.isFinite(x))) ok = false; } if (ok) smp[i] = 1; }
      const { cols } = this.ceColumns(all, smp); this._asDerived = this._asDerived || {};
      // in the order typed: a main effect stays a variable (i.x a factor), any other term its derived columns
      for (const t of all) {
        if (t.parts.length === 1 && !t.parts[0].only && t.parts[0].base == null) { const p = t.parts[0]; if (!vars.includes(p.v)) vars.push(p.v); treat[p.v] = p.f ? 'categorical' : 'numeric'; continue; }
        for (const c of cols) { if (c.term !== t || c.omit) continue;
          const r = 'I(' + c.parts.map(p => p.f ? '(' + p.v + ' == ' + (typeof p.code === 'number' ? p.code : JSON.stringify(p.code)) + ')' : p.v).join(' * ') + ')';
          this._asDerived[c.name] = { col: c, r }; if (!vars.includes(c.name)) vars.push(c.name); } }
    };
    const terms = toks => { this.ceFvCheck(toks, P.ifs);   /* build .153 */ const vars = [], treat = {}; if (toks.some(t => /#/.test(t) || /^\d+\./.test(t) || /^i?b(\d|\()\S*\./i.test(t)) && /^(mixed|xtmixed|melogit|mepoisson|menbreg|qreg|mlogit|stcox|streg)$/.test(v0)) { fvTerms(toks, vars, treat); if (!vars.length) throw new Error(v0 + ' needs at least one predictor'); this.cpRmDrop(v0, toks, P, T[0], vars); return { vars, treat }; } for (const t of toks) { if (/#/.test(t)) throw new Error('interactions (#) are not available with ' + v0 + ' here'); if (/^(ib\w+|b\w+|bn|\d+)\./i.test(t)) throw new Error(t + ': choosing the base level is not available here — i.' + t.replace(/^[^.]*\./, '') + ' uses the lowest level as the base. Nothing was run.'); const mm = t.match(/^(?:(i|c)\.)?(.+)$/i), pre = (mm[1] || '').toLowerCase(); for (const v of list([mm[2]])) { if (!vars.includes(v)) vars.push(v); treat[v] = pre === 'c' ? 'numeric' : pre === 'i' ? 'categorical' : (this._raw.cols[this._raw.names.indexOf(v)] || {}).k === 'n' ? 'numeric' : 'categorical'; } } if (!vars.length) throw new Error(v0 + ' needs at least one predictor'); this.cpRmDrop(v0, toks, P, T[0], vars); return { vars, treat }; };
    const numArg = (x, what) => { const n = Number(x); if (!Number.isFinite(n)) throw new Error(what + ' must be a number'); return n; };
    if (svy) {
      if (!S.weightVar && !/^ta/.test(v0)) return fail('svy: ' + v0 + ' needs a sampling weight here:  svyset psu [pweight = w], strata(s)  — for equal weights,  generate byte one = 1  and  [pweight = one]');
      const design = { weight: [S.weightVar] }; if (S.svyPsu) design.psu = [S.svyPsu]; if (S.svyStrata) design.strata = [S.svyStrata];
      if (/^ta/.test(v0)) return this.cqGuard(() => this.tqSvyTab(body, 'svy: ' + body));   // build .153: one-way and two-way, in Stata's layout
      only('over');
      if (O.over) return fail('svy: ' + v0 + ', over() is not available here — for two groups use  svy: mean y  if group == …  one group at a time, or Tests ▾ → Survey inference');
      const vars = list(T); if (!vars.length) return fail('svy: ' + v0 + ' needs a variable');
      // build .122: the weight is a number (a weight with few distinct values was read as a category: "weights must be
      // positive"); the design is Stata's estimation sample (estsample)
      const treat = Object.assign(Object.fromEntries(vars.map(v => [v, /^prop/.test(v0) ? 'categorical' : 'numeric'])), { [S.weightVar]: 'numeric' });   // build .154: svy: mean of a labelled 0/1 variable is its mean, one row, as in Stata
      return this.cpEngRun('survey_desc', Object.assign({ variables: vars }, design), { surveyStat: v0 === 'total' ? 'total' : /^prop/.test(v0) ? 'proportion' : 'mean', estsample: true }, Object.assign(ctx, { treat }));
    }
    switch (v0) {
      case 'ranksum': case 'kwallis': { only('by', 'porder', 'exact'); const y = T.length === 1 ? V(T[0]) : null, g = one(O.by); if (!y || !g) return fail(v0 + ': use  ' + v0 + ' y, by(group)'); return this.cpEngRun(v0 === 'ranksum' ? 'mannwhitney' : 'kruskal', { y: [y], group: [g] }, {}, ctx); }
      case 'signrank': { only(); const mm = T.join(' ').match(/^(\S+)\s*=\s*(\S+)$/); if (!mm) return fail('signrank: use  signrank before = after'); if (/^-?[\d.]+$/.test(mm[2])) return fail('signrank here compares two variables (signrank before = after); for one variable against a number use  gen d = y - ' + mm[2] + '  then  signrank d = …'); return this.cpEngRun('signedrank', { y: [V(mm[1])], y2: [V(mm[2])] }, {}, ctx); }
      case 'prtest': { only('by'); if (O.by) { if (T.length !== 1) return fail('prtest: use  prtest y, by(group)'); return this.cpEngRun('prop2', { y: [V(T[0])], group: [V(O.by)] }, {}, ctx); } const mm = T.join(' ').match(/^(\S+)\s*==\s*(\S+)$/); if (!mm) return fail('prtest: use  prtest y == 0.5   or   prtest y, by(group)'); if (!/^[\d.]+$/.test(mm[2])) return fail('prtest: use  prtest y == 0.5 ,  prtest y1 == y2  or  prtest y, by(group)'); const p = numArg(mm[2], 'the proportion'); if (!(p > 0 && p < 1)) return fail('the hypothesized proportion must be between 0 and 1'); return this.cpEngRun('prop1', { y: [V(mm[1])] }, { null: p }, ctx); }
      case 'bitest': { only('detail'); const mm = T.join(' ').match(/^(\S+)\s*==\s*([\d.]+)$/); if (!mm) return fail('bitest: use  bitest y == 0.5'); const p = numArg(mm[2], 'the probability'); if (!(p > 0 && p < 1)) return fail('the hypothesized probability must be between 0 and 1'); return this.cpEngRun('binomial', { y: [V(mm[1])] }, { null: p }, ctx); }
      case 'prtesti': case 'bitesti': {
        only('count', 'detail'); const x = T.map(Number); if (x.some(v => !Number.isFinite(v))) return fail(v0 + ' takes numbers only');
        const cnt = (n, p, k) => { if (O.count || v0 === 'bitesti') { if (!Number.isInteger(p) || p < 0 || p > n) throw new Error('the count ' + p + ' must be a whole number from 0 to ' + n); return p; } const c = Math.round(p * n); if (!(p >= 0 && p <= 1)) throw new Error('the proportion ' + p + ' must be between 0 and 1 (or add , count)'); if (Math.abs(p * n - c) > 0.01) throw new Error('#obs × p' + k + ' = ' + +(p * n).toFixed(3) + ' is not a whole number of successes — type the counts and add , count'); return c; };
        const N = (n, k) => { if (!(Number.isInteger(n) && n >= 1)) throw new Error('#obs' + k + ' must be a whole number of 1 or more'); return n; };
        if (v0 === 'bitesti' && this.cqBitestI && x.length === 3 && !O.count) return this.cqBitestI(body, x, O, fail);   // build .132: Stata's layout
        if (v0 === 'bitesti') { if (x.length !== 3) return fail('bitesti: use  bitesti #N #successes #p'); const n = N(x[0], ''); if (!(x[2] > 0 && x[2] < 1)) return fail('#p must be between 0 and 1'); return this.cpEngRun('binomial', {}, { trials: n, successes: cnt(n, x[1], ''), null: x[2] }, Object.assign(ctx, { mode: 'summary' })); }
        if (this.cqPrtestI && (x.length === 3 || x.length === 4)) { const bad = Object.keys(O).find(k => !['count', 'level'].includes(k)); if (bad) return fail('option ' + bad + ' is not available with prtesti here'); return this.cqPrtestI(body, x, O, fail); }   // build .122: Stata's z test
        if (x.length === 3) { const n = N(x[0], ''); if (!(x[2] > 0 && x[2] < 1)) return fail('the hypothesized proportion must be between 0 and 1'); return this.cpEngRun('prop1', {}, { trials: n, successes: cnt(n, x[1], ''), null: x[2] }, Object.assign(ctx, { mode: 'summary' })); }
        if (x.length === 4) { const n1 = N(x[0], '1'), n2 = N(x[2], '2'); return this.cpEngRun('prop2', {}, { trials1: n1, successes1: cnt(n1, x[1], '1'), trials2: n2, successes2: cnt(n2, x[3], '2') }, Object.assign(ctx, { mode: 'summary' })); }
        return fail('prtesti: use  prtesti #obs #p #p0   (one sample)   or   prtesti #obs1 #p1 #obs2 #p2   (two samples); add , count for counts');
      }
      // build .142: computed and printed as Stata does (src/console-more.js)
      case 'mcc': return this.cqMcc(body, fail, false);
      case 'mcci': return this.cqMcc(body, fail, true);
      case 'anova': {
        only('partial', 'sequential', 'repeated'); if (O.sequential) return fail('sequential sums of squares are not available here — anova reports partial (type III) sums of squares, as Stata does by default');
        if (T.length < 2) return fail('anova: use  anova y a b   or   anova y a##b   or   anova y a c.x');
        // build .147: repeated(rvar) for the one-way within-subjects design: anova y subject rvar, repeated(rvar)
        if (O.repeated !== undefined) { const d = this.ckRepeatedSpec ? this.ckRepeatedSpec(T, O) : { err: 'repeated() is not available here' }; if (d.err) return fail(d.err);
          return this.cpEngRun('factorial', { y: [d.y], factors: d.facs }, { ss: 'III', interactions: false }, Object.assign({}, ctx, { line: body, after: () => this.ckRepeatedLog(d) })); }
        this.ceFvCheck(T.slice(1), P.ifs, true);   // build .153
        if (P.wt) return this.czAnova(body, T);   // build .154: anova with weights
        const y = V(T[0]), facs = [], cov = []; let hash = false;
        for (const t of T.slice(1)) { if (/#/.test(t)) hash = true; for (const part of t.split(/##|#/)) { const mm = part.match(/^(?:(i|ib\w*|c)\.)?(.+)$/i), isC = (mm[1] || '').toLowerCase() === 'c'; for (const v of list([mm[2]])) { if (isC) { if (!cov.includes(v)) cov.push(v); } else if (!facs.includes(v)) facs.push(v); } } }
        if (!facs.length) return fail('anova needs at least one categorical factor');
        if (cov.length) { if (hash || facs.length !== 1) return this.czAnova(body, T);   /* build .153 */ return this.cpEngRun('ancova', { y: [y], group: facs, covariates: cov }, { ss: 'III', interactions: false }, Object.assign({}, ctx, { line: body })); }
        if (hash && facs.length > 2 && !T.slice(1).some(t => (t.match(/##/g) || []).length === facs.length - 1)) return fail('with three or more factors only the full factorial is available here:  anova y a##b##c');
        return this.cpEngRun('factorial', { y: [y], factors: facs }, { ss: 'III', interactions: hash }, Object.assign({}, ctx, { line: body }));
      }
      // build .142: computed in the console as Stata does (pooled variance, Stata's layout); see cqPwmean
      case 'pwmean': return this.cqPwmean(body, fail);
      case 'mlogit': case 'probit': case 'nbreg': case 'qreg': {
        if (v0 === 'qreg') only('quantile'); else if (v0 === 'mlogit') only('baseoutcome', 'rrr'); else only();
        if (v0 === 'mlogit' && T.length) this._cpMlLine = body;   // build .154: for e() (src/console-models.js)
        // build .123: mlogit replay (mlogit, rrr) shows the last fit again with the display options
        if (v0 === 'mlogit' && !T.length) { const L = this._cpMlLast; if (!L) return fail('mlogit needs an outcome and at least one predictor');
          const bad = Object.keys(O).find(k => !/^(rrr|level|nolog)$/.test(k)); if (bad) return fail('replaying mlogit takes only display options (rrr, level()); option ' + bad + ' needs the variables again');
          T.push(...L.T); const disp = { rrr: O.rrr, level: O.level }; Object.keys(O).forEach(k => delete O[k]); Object.assign(O, L.O); delete O.rrr; delete O.level; if (disp.rrr) O.rrr = true; if (disp.level !== undefined) O.level = disp.level; }
        if (v0 === 'mlogit') this._cpMlLast = { T: T.slice(), O: Object.assign({}, O) };
        if (T.length < 2) return fail(v0 + ' needs an outcome and at least one predictor');
        this.ceNoText(T[0], v0); const y = V(T[0]), X = terms(T.slice(1)), opts = {};
        if (v0 === 'qreg') { const q = O.quantile !== undefined ? numArg(O.quantile, 'quantile()') : 0.5, tau = q >= 1 ? q / 100 : q; if (!(tau > 0 && tau < 1)) return fail('quantile() takes a number between 0 and 1 (or 1 and 99)'); opts.tau = tau; }
        // build .122: Stata's conventions — probit's observed-information SEs, mlogit fitted to full convergence
        if (v0 === 'probit') opts.information = 'observed'; if (v0 === 'mlogit') opts.tight = true; if (v0 === 'probit' || v0 === 'mlogit') opts.stataHead = true;
        if (v0 === 'mlogit') { const bo = Object.keys(O).find(k => k.length >= 4 && 'baseoutcome'.startsWith(k)); if (bo) { const bv = String(O[bo]).trim(), code = Number(bv); if (O[bo] === true || bv === '' || !Number.isFinite(code)) return fail('baseoutcome() takes the outcome\'s numeric value, e.g. base(2)');
            const vl = this._E.labMap(this._raw, y); opts.base = vl && vl.has && vl.has(code) ? vl.get(code) : String(code); }
          else { const code = this.czMlogitBase(this._cpMlLine), vl = this._E.labMap(this._raw, y); if (code !== null && Number.isFinite(code)) opts.base = vl && vl.has && vl.has(code) ? vl.get(code) : String(code); }   // build .154: as in Stata, the most frequent outcome is the base (it was the lowest code)
          if (O.rrr) opts.rrr = true; }
        return this.cpEngRun({ mlogit: 'multinomial', probit: 'probit', nbreg: 'negbin', qreg: 'quantile' }[v0], { y: [y], predictors: X.vars.filter(v => v !== y) }, opts, Object.assign(ctx, { treat: X.treat }, v0 === 'mlogit' ? { line: this._cpMlLine } : {}));
      }
      case 'mixed': case 'xtmixed': case 'melogit': case 'mepoisson': case 'menbreg': {
        only('reml', 'mle', 'ml', 'covariance', 'intmethod', 'intpoints', 'stddeviations', 'variance');
        const re = rePart.match(/^(\w+)\s*:\s*(.*)$/); if (!re) return fail(v0 + ': write the group as  || id:   (e.g.  ' + v0 + ' y x || id:)');
        const id = V(re[1]), sl = re[2].trim().split(/\s+/).filter(Boolean); if (sl.length > 1) return fail('one random slope at most here:  || id: x');
        if (T.length < 2) return fail(v0 + ' needs an outcome and at least one predictor');
        this.ceNoText(T[0], v0); const y = V(T[0]), X = terms(T.slice(1)), slope = sl.length ? V(sl[0]) : '';
        if (slope && !X.vars.includes(slope)) return fail('put ' + slope + ' in the fixed part too:  ' + v0 + ' ' + T.join(' ') + ' ' + slope + ' || ' + id + ': ' + slope + (/mixed$/.test(v0) ? '' : ', covariance(unstructured)') + '. Nothing was run.');
        // build .122: Stata's default covariance for a random slope is independent (it was always fitted unstructured);
        // mixed fits either; the GLMMs fit unstructured only, so they need it typed. intmethod: Laplace only (others refused)
        const cov = !slope ? '' : !O.covariance || /^ind/i.test(O.covariance) ? 'independent' : /^un/i.test(O.covariance) ? 'unstructured' : '';
        if (slope && !cov) return fail('covariance(' + O.covariance + ') is not available here — use covariance(independent) (Stata\'s default) or covariance(unstructured). Nothing was run.');
        if (slope && cov === 'independent' && !/mixed$/.test(v0)) return fail(v0 + ' with a random slope fits covariance(unstructured) only here; Stata\'s default is independent. Add  , covariance(unstructured)  to run it. Nothing was run.');
        // build .162: with a random intercept only, melogit and mepoisson are fitted in src/console-me.js; here is Laplace's approximation
        const lapl = 'the model is fitted by the Laplace approximation here (' + (slope ? 'with a random slope' : v0) + '); type  , intmethod(laplace). Nothing was run.';
        if (O.intmethod && !/^lap/i.test(String(O.intmethod).trim())) return fail('intmethod(' + O.intmethod + ') is not available — ' + lapl); if (O.intpoints !== undefined) return fail('intpoints() is not available — ' + lapl);
        const opts = { randomSlope: slope, covariance: cov || 'unstructured' }; let note = '';
        if (/mixed$/.test(v0)) { opts.reml = !!O.reml; opts.tight = true; } else { opts.family = { melogit: 'binomial', mepoisson: 'poisson', menbreg: 'negbin' }[v0]; if (!O.intmethod) note = 'note: fitted by the Laplace approximation, as  , intmethod(laplace); Stata\'s default (mvaghermite, 7 points) differs slightly'; }
        return this.cpEngRun(/mixed$/.test(v0) ? 'mixed' : 'glmm', { y: [y], predictors: X.vars.filter(v => v !== y), subject: [id] }, opts, Object.assign(ctx, { treat: X.treat, note }));
      }
      case 'stset': return this.cpStset(body, P, O, fail);
      case 'sts': case 'stcox': case 'streg': {
        const st = this._cpSt; if (!st || !raw.names.includes(st.t) || !raw.names.includes(st.d)) return fail('stset your data first:  stset time, failure(event)');
        const base = { time: [st.t], event: [st.d] };
        if (v0 === 'sts') {
          const sub = (T[0] || '').toLowerCase();
          if (/^(l|li|lis|list|g|gr|gra|grap|graph)$/.test(sub)) { only('by', 'at', 'compare'); if (T.length > 1) return fail('sts ' + sub + ' takes no variables; groups go in by()'); const g = one(O.by); return this.cpEngRun('km', g ? Object.assign(base, { group: [g] }) : base, /^l/.test(sub) ? { stata: 'list' } : { stata: 'graph' }, ctx); }
          if (/^(t|te|tes|test)$/.test(sub)) { only('logrank'); if (T.length !== 2) return fail('sts test: use  sts test group'); return this.cpEngRun('km', Object.assign(base, { group: [V(T[1])] }), { stata: 'test' }, ctx); }
          return fail('sts: use  sts list, sts graph, by(group)  or  sts test group');
        }
        // build .123: replay — stcox, nohr / streg, nohr show the last fit again in the other metric (refitted, same model)
        if (!T.length) { const L = this._cpStLast; if (!L || L.v0 !== v0 || L.st !== st) return fail(v0 + ' needs at least one predictor');
          const bad = Object.keys(O).find(k => !/^(nohr|level|nolog)$/.test(k)); if (bad) return fail('replaying ' + v0 + ' takes only display options (nohr, level()); option ' + bad + ' needs the variables again');
          const disp = { nohr: O.nohr, level: O.level }; T.push(...L.T); Object.assign(O, L.O); delete O.nohr; delete O.level; if (disp.nohr) O.nohr = disp.nohr; if (disp.level !== undefined) O.level = disp.level; }
        this._cpStLast = { v0, st, T: T.slice(), O: Object.assign({}, O) };
        const X = terms(T);
        // build .122: ties by Breslow's method, Stata's default (efron on request); it used Efron only, R's default
        if (v0 === 'stcox') { only('efron', 'breslow', 'nohr'); return this.cpEngRun('cox', Object.assign(base, { predictors: X.vars }), { ties: O.efron ? 'efron' : 'breslow', tiesTyped: !!(O.efron || O.breslow), stata: true, hr: !O.nohr }, Object.assign(ctx, { treat: X.treat, note: '' })); }
        only('distribution', 'time', 'nohr');
        const dm = String(O.distribution || 'exponential').toLowerCase(), dist = /^e/.test(dm) ? 'exponential' : /^w/.test(dm) ? 'weibull' : /^(logn|ln)/.test(dm) ? 'lognormal' : /^(logl|ll)/.test(dm) ? 'loglogistic' : '';
        if (!dist) return fail('distribution() takes exponential, weibull, lognormal or loglogistic here');
        // build .123: the hazard metric for weibull and exponential (Stata's default; hazard ratios, or coefficients with
        // nohr), the AFT metric with time and for lognormal / loglogistic; it printed AFT coefficients with a note
        if (O.nohr && (O.time || /^log/.test(dist))) return fail('nohr goes with the hazard metric (weibull or exponential without time)');
        return this.cpEngRun('survreg', Object.assign(base, { predictors: X.vars }), { distribution: dist, stata: true, metric: O.time || /^log/.test(dist) ? 'aft' : 'ph', hr: !O.nohr }, Object.assign(ctx, { treat: X.treat, note: '' }));
      }
      // build .142: pca, factor and rotate are computed and printed as Stata does (src/console-more.js)
      case 'pca': return this.cqPca(body, fail);
      case 'factor': return this.cqFactor(body, fail);
      case 'rotate': return this.cqRotate(body, fail);
      case 'misstable': { if (this.czMisstable) return this.czMisstable(body); only('all', 'showzeros'); const sub = (T[0] || '').toLowerCase(); if (!/^(sum|summ|summa|summar|summari|summariz|summarize|pat|patt|patte|patter|pattern|patterns)$/.test(sub)) return fail('misstable: use  misstable summarize [varlist]'); const vars = T.length > 1 ? list(T.slice(1)) : raw.names.slice(); return this.cpEngRun('missing', { variables: vars }, {}, ctx); }
      case 'cluster': {
        const sub = (T[0] || '').toLowerCase();
        // build .147: hierarchical linkage and cluster generate; build .154: k-means and k-medians too, with the groups in a variable (src/console-tests.js)
        if (this.ckRun && this.ckRun('cluster ' + body.replace(/^\w+\s*/, ''), 'cluster')) return true;
        return fail('cluster: use  cluster kmeans x1 x2 x3, k(3), a linkage (cluster wardslinkage x1 x2, name(h)) or  cluster generate g = groups(3)');
      }
      case 'duplicates': { if (this.cdDup && !/^(r|re|rep|repo|repor|report)$/i.test(T[0] || '')) return this.cdGuard(() => this.cdDup(body));   // build .145
        only(); const sub = (T[0] || '').toLowerCase(); if (!/^(r|re|rep|repo|repor|report)$/.test(sub)) return fail('duplicates ' + sub + ' is not available here — use  duplicates report [varlist]'); return this.cpDupReport(T.length > 1 ? list(T.slice(1)) : null, P.ifs, body); }
    }
    return false;
  }
  // duplicates report, as Stata prints it (copies, observations, surplus)
  cpDupReport(vars, ifs, s) {
    let conds = []; if (ifs) { const r = this.stataConds(ifs); if (r.err) throw new Error(r.err); conds = r.conds; }
    const mk = this.cxMaskFor(conds), raw = this._raw, keys = vars || raw.names, idx = keys.map(v => raw.names.indexOf(v)), cnt = new Map();
    for (let i = 0; i < raw.n; i++) { if (mk && !mk[i]) continue; const key = idx.map(j => { const x = raw.cols[j].a[i]; return x == null || (typeof x === 'number' && !Number.isFinite(x)) ? '.' : String(x); }).join('\u0001'); cnt.set(key, (cnt.get(key) || 0) + 1); }
    const by = new Map(); for (const c of cnt.values()) by.set(c, (by.get(c) || 0) + c);
    const f = v => this.fmtN(v), line = '-'.repeat(38), rows = [...by.entries()].sort((a, b) => a[0] - b[0]);
    const tbl = ['Duplicates in terms of ' + (vars ? vars.join(' ') : 'all variables'), '', line, '   Copies | Observations       Surplus', '----------+---------------------------', ...rows.map(([c, o]) => String(c).padStart(9) + ' | ' + f(o).padStart(12) + f(o - o / c).padStart(14)), line].join('\n');
    const cols = 'df[c(' + keys.map(v => JSON.stringify(v)).join(', ') + ')]';
    this.pushLog({ t: 'stata', stata: s.replace(/^duplicates\s+\w+/i, 'duplicates report'), r: 'n <- ave(seq_len(nrow(df)), ' + cols + ', FUN = length)\ntable(copies = n)', tbl, res: '' });
    this._cpR = { unique_value: cnt.size, N: [...cnt.values()].reduce((a, b) => a + b, 0) }; this.setState({ mfCmdOk: '✓ duplicates report' }); return true;
  }
  cpVar(t) { const L = this.cxVarlist(String(t || '')); if (L.bad.length || L.vars.length !== 1) throw new Error(L.vars.length > 1 ? t + ' names several variables; give one' : 'variable ' + (L.bad[0] || t) + ' not found'); return L.vars[0]; }
  // fill the method's Tests page and run it; the result is logged by asLog (once), the note after it
  cpEngRun(id, fields, options, x) {
    // build .124: an estimation command replaces the last estimates (e()); tests and descriptives leave them, as in Stata
    if (/^(multinomial|negbin|quantile|mixed|glmm|panel_fe|panel_re|cox|survreg|ancova|factorial)$/.test(id)) this._ceLast = { kind: 'eng', cmd: { multinomial: 'mlogit', negbin: 'nbreg', quantile: 'qreg', mixed: 'mixed', glmm: 'melogit', panel_fe: 'xtreg', panel_re: 'xtreg', cox: 'stcox', survreg: 'streg', ancova: 'anova', factorial: 'anova' }[id] || id, ic: /^(multinomial|mixed|glmm)$/.test(id), line: x && x.line || '' };
    // build .154: e() is worked out now, on the data of the fit: a restore or keep in the next line would change them (large files: when it is asked for)
    if (x && x.line && /^(multinomial|ancova|factorial)$/.test(id) && this._ceLast && this._ceLast.kind === 'eng' && this._raw && this._raw.n <= (id === 'multinomial' ? 3000 : 20000)) { try { this.ceE(() => {}); } catch (er) {} }
    const S = this.state, info = this.asCatalog().find(q => q.id === id); if (!info) { this.setState({ mfCmdErr: 'This method is not available in this build' }); return true; }
    x = x || {}; const O = x.O || {}, patch = {};
    if (x.ifs) { const r = this.cpIfPatch(x.ifs); if (r.err) { this.setState({ mfCmdErr: r.err }); return true; } patch.subg = r.subg; }
    if (O.level !== undefined) { const lv = Number(O.level); if (!(lv >= 10 && lv <= 99.99)) { this.setState({ mfCmdErr: 'level() takes a confidence level between 10 and 99.99, e.g. level(90)' }); return true; } patch.alphaSel = String(+(1 - lv / 100).toFixed(8)); this._cxLevel = { prev: S.alphaSel, val: patch.alphaSel }; }
    if (x.treat && Object.keys(x.treat).length) patch.treat = Object.assign({}, S.treat || {}, x.treat);
    let wNote = ''; if (S.weightVar && !/^survey_/.test(id) && info.group !== 'Data management' && x.mode !== 'summary') { this._cxW = { prev: S.weightVar, prevAuto: S.weightAuto, val: '' }; patch.weightVar = ''; patch.weightAuto = false; wNote = 'note: unweighted, as in Stata — the weight ' + S.weightVar + ' applies to svy: commands'; }
    if (patch.subg || patch.treat || patch.alphaSel || 'weightVar' in patch) this.clearMemo();
    const pages = Object.assign({}, S.analysisPages || {}); pages[id] = { fields, options: options || {}, inputMode: x.mode || 'raw' };
    const om = this._cpOmitN; this._cpOmitN = null; this._cpOmit = om && /^(multinomial|mixed|glmm)$/.test(id) ? om : null;
    this._cpEngBusy = true; this._cpEngErr = ''; this._cpEngNote = [this._cpOmit ? this._cpOmit.notes.join('\n') : '', x.note, wNote].filter(Boolean).join('\n');
    this.setState(Object.assign(patch, { tab: 'analysis', analysisId: id, analysisSub: 'Setup', analysisPages: pages, analysisError: '', mfMobile: 'analysis', mfNav: '', menu: '', mfCmdErr: '' }), () => {
      // build .147: x.after runs once the page has logged its result (anova, repeated() adds its table under it)
      Promise.resolve().then(() => this.asRun()).catch(e => { this.setState({ analysisError: String(e && e.message || e) }); }).then(() => { this._cpEngErr = this.state.analysisError || ''; if (!this._cpEngErr && x.after) { try { x.after(); } catch (e) { this._cpEngErr = String(e && e.message || e); } } this._cpEngBusy = false; this._cpOmit = null; });
    });
    return true;
  }
  // build .156: mixed, melogit, mepoisson, menbreg and mlogit run _rmcoll first, as logit does: a number, a square or a product that
  // (nearly) repeats the terms before it leaves the model, with Stata's note, and stands in the table as 0 (omitted)
  cpRmDrop(cmd, toks, P, y, vars) {
    this._cpOmitN = null; if (!/^(mixed|xtmixed|melogit|mepoisson|menbreg|mlogit)$/.test(cmd)) return; let D;
    try { D = this.ceDesign({ toks: [y, ...toks], ifs: P.ifs, inm: P.inr ? { mk: this.cdRows('', P.inr) } : null, wt: '', wv: '', OL: [], opt: '' }, { rm: true, cons: true, ycodes: cmd === 'mlogit' }); } catch (er) { return; }
    const key = c => c.parts.some(p => p.f) ? c.parts.map(p => p.f ? p.v : this.fvName(p.v)).join('#') : c.parts.length === 1 ? c.parts[0].v : c.parts.map(p => this.fvName(p.v)).join('#'), out = [];
    // a cell of an interaction (no rows in it, or collinear) keeps its line among the others of its term: at, how many lines come before it there
    const cell = c => c.parts.map(p => this.fvName(p.v, p.f ? p.code : undefined)).join('#'), said = new Set();
    D.cols.forEach((c, j) => { if (c.omit !== 'o') return; const f = c.parts.some(p => p.f), nm = f ? cell(c) : key(c), k = vars.indexOf(nm); if (k < 0 || f && c.parts.length < 2) return; vars.splice(k, 1); said.add(nm);
      out.push({ v: key(c), prev: D.cols.slice(0, j).map(key), empty: !!c.empty, ...(f ? { ls: c.parts.filter(p => p.f).map(p => String(this.ceLevLab(p.v, p.code))), at: D.cols.slice(0, j).filter(q => q.omit !== 'b' && q.term === c.term).length } : {}) }); });
    if (out.length && !vars.length) throw new Error(cmd + ' needs at least one predictor');
    if (out.length) this._cpOmitN = { rows: out, notes: D.notes.filter(t => /^ /.test(t) || said.has((/^note: (\S+) (?:omitted|identifies)/.exec(t) || [])[1])) };
  }
  // stset: remembers the time and event for sts / stcox / streg and prints Stata's summary
  cpStset(body, P, O, fail) {
    const raw = this._raw, T = P.toks; if (T.length !== 1) return fail('stset: use  stset time, failure(event)');
    const k = Object.keys(O).find(k => !/^(f|fa|fai|fail|failu|failur|failure)$/.test(k)); if (k) return fail('option ' + k + ' not allowed with stset here');
    const fo = O.failure || O.fail || O.f || ''; if (fo === true) return fail('add the event:  stset ' + T[0] + ', failure(event)   (the event variable is 1 for a failure, 0 for censored)');
    // build .123: stset time without failure() — every record fails at its time, as in Stata; the event is kept in _d
    // (1 when the time is set, missing otherwise), the variable Stata itself makes
    if (!fo) { const t0 = this.cpVar(T[0]), tcol = raw.cols[raw.names.indexOf(t0)]; if (tcol.k !== 'n') return fail('stset needs a numeric time variable');
      const a = Array.from(tcol.a, x => x != null && Number.isFinite(x) ? 1 : null), j = raw.names.indexOf('_d');
      if (j >= 0) { if (raw.cols[j].k !== 'n') return fail('_d already exists and is not numeric; rename it first'); raw.cols[j] = { k: 'n', a }; this.setState(st => ({ cols: st.cols.map((c, i) => i === j ? this._E.profileCol(raw, j, st.autoScreen) : c) })); }
      else this.addDerivedCol('_d', { k: 'n', a }, '1 if failure; set by stset', 'gen');
      O = Object.assign({}, O, { failure: '_d' }); this._cpStAll = true; }
    else this._cpStAll = false;
    const t = this.cpVar(T[0]), fm = String(O.failure || O.fail || O.f).match(/^\s*(\w+)\s*(?:==\s*(-?[\d.]+))?\s*$/); if (!fm) return fail('failure() takes  failure(event)  or  failure(event == 1)');
    const d = this.cpVar(fm[1]), cond = fm[2] !== undefined ? Number(fm[2]) : null;
    const tc = raw.cols[raw.names.indexOf(t)], dc = raw.cols[raw.names.indexOf(d)]; if (tc.k !== 'n' || dc.k !== 'n') return fail('stset needs numeric time and event variables');
    const vals = new Set(); for (const v of dc.a) if (v != null && Number.isFinite(v)) vals.add(v);
    const ok01 = [...vals].every(v => v === 0 || v === 1);
    if (!ok01 || (cond !== null && cond !== 1)) return fail('the calculator\'s survival methods need the event coded 0/1 — make one first:  generate byte ev = (' + d + ' == ' + (cond !== null ? cond : '…') + ') if !missing(' + d + ')   then  stset ' + t + ', failure(ev)');
    this._cpSt = { t, d };
    const n = raw.n, A = tc.a, B = dc.a; let excl = 0, nf = 0, risk = 0, last = 0;
    for (let i = 0; i < n; i++) { const x = A[i]; if (x == null || !Number.isFinite(x) || x <= 0) { excl++; continue; } risk += x; if (x > last) last = x; const e = B[i]; if (e != null && Number.isFinite(e) && e !== 0) nf++; }
    const f = v => this.fmtN(v).padStart(11), num = v => String(Number.isInteger(v) ? v : +v.toPrecision(7)).padStart(9), rule = '-'.repeat(74);
    const tbl = ['Survival-time data settings', '', '         Failure event: ' + (this._cpStAll ? '(assumed to fail at time=' + t + ')' : cond !== null ? d + '==' + cond : d + '!=0 & ' + d + '<.'), 'Observed time interval: (0, ' + t + ']', '     Exit on or before: failure', '', rule,
      f(n) + '  total observations', f(excl) + '  ' + (excl ? 'observations end on or before enter() or have missing ' + t : 'exclusions'), rule,
      f(n - excl) + '  observations remaining, representing', f(nf) + '  failures in single-record/single-failure data', (Number.isInteger(+risk.toPrecision(10)) ? this.fmtN(+risk.toPrecision(10)) : (+risk.toPrecision(10)).toLocaleString('en-US', { maximumFractionDigits: 2 })).padStart(11) + '  total analysis time at risk and under observation',
      '                                                At risk from t = ' + num(0), '                                     Earliest observed entry t = ' + num(0), '                                          Last observed exit t = ' + num(last)].join('\n');
    this.pushLog({ t: 'stata', stata: this._cpStAll ? 'stset ' + t : 'stset ' + t + ', failure(' + d + (cond !== null ? '==' + cond : '') + ')', r: 'library(survival)\n' + (this._cpStAll ? 'S <- Surv(df$' + t + ')   # every record fails' : 'S <- Surv(df$' + t + ', df$' + d + (cond !== null ? ' == ' + cond : '') + ')'), tbl, res: '' });
    this.setState({ mfCmdOk: '✓ stset' });
    return true;
  }
  // GM26 console page end
