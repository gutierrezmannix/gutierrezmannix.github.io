  // GM26 robustness begin
  // ---- build .126: Regression → 6 · Checks → Robustness. The fitted model with its standard errors computed several
  // ways side by side (robustnessTable in src/robustness.mjs, run in the background): classical, robust HC1 and HC3,
  // clustered (CR1) and, for linear models, the wild cluster restricted bootstrap; which conclusions hold whatever
  // the choice and which depend on it, said in words, with Copy and Print in console as the other panels have.
  rbOpts() { return Object.assign({ cl: null, wt: 'auto', B: 9999, seed: 12345 }, this.state.rb || {}); }
  rbSet(p) { this.setState({ rb: Object.assign({}, this.rbOpts(), p) }); }
  // the groups: the ones chosen here, else the page's cluster variable (or the survey PSU)
  rbClName() {
    const S = this.state, o = this.rbOpts(), v = o.cl != null ? o.cl : S.regVce === 'cluster' && S.regCl ? S.regCl : S.regVce === 'svy' && S.svyPsu ? S.svyPsu : '';
    return v && this.effMeta(v) ? v : '';
  }
  rbResult() {
    const S = this.state, ctx = this._rgCtx, M = ctx && ctx.M;
    if (!M || M.error || !['ols', 'logistic', 'poisson', 'ologit'].includes(ctx.mdl)) return null;
    const cl = this.rbClName(), o = this.rbOpts(), a = this.alpha();
    const key = 'rb|' + this.regSpec() + '|' + cl + '|' + o.wt + '|' + o.B + '|' + o.seed + '|' + a;
    return this.jobMemo(key, () => ({ __work: 'robustnessTable', args: [ctx.yM, ctx.full ? ctx.full() : ctx.bp, ctx.w, { model: ctx.mdl, cl: cl ? this.vals(cl).a : null, clName: cl, svy: S.regVce === 'svy' ? this._vceObj : null, alpha: a, hc3: true, wild: { B: +o.B || 9999, type: o.wt, seed: +o.seed || 0 } }] }), 'Robustness check: refitting and bootstrapping');
  }
  // per term: the methods with which it is significant (yes) and not (no)
  rbVerdicts(R) {
    const a = R.alpha, keys = R.cols.filter(c => !c.error).map(c => c.key);
    return R.rows.map(r => { const got = keys.filter(k => r.cells[k] && isFinite(r.cells[k].p)), yes = got.filter(k => r.cells[k].p < a), no = got.filter(k => !(r.cells[k].p < a)); return { term: r.term, yes, no, holds: !yes.length || !no.length, sig: !!yes.length && !no.length }; });
  }
  rbColName(R, k) { const c = R.cols.find(q => q.key === k); return !c ? k : k === 'cr1' ? 'clustered' : k === 'wild' ? 'the wild bootstrap' : k === 'svy' ? 'the survey design' : c.label.replace(/^Robust/, 'robust').replace(/^Classical/, 'classical'); }
  rbList(R, ks) { const n = ks.map(k => this.rbColName(R, k)); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; }
  rbMine() { const S = this.state; return { classical: 'classical', robust: S.regHC === 'hc3' && !S.weightVar ? 'hc3' : 'hc1', cluster: 'cr1', svy: 'svy' }[S.regVce || 'classical'] || 'classical'; }
  rbPanel(now, out) {
    const h = React.createElement, S = this.state, ctx = this._rgCtx, M = ctx && ctx.M;
    if (!out.regRan || !M || M.error) return null;
    const model = ctx.mdl, o = this.rbOpts(), cl = this.rbClName(), lin = model === 'ols';
    if (!['ols', 'logistic', 'poisson', 'ologit'].includes(model)) return null;
    const used = new Set([S.depVar, ...(S.predictors || [])]), nR = S.nRows || Infinity;
    const cands = (S.cols || []).filter(c => !used.has(c.name) && c.distinct >= 2 && c.distinct < nR);
    const ctl = h('div', { className: 'rb-ctl' },
      this.tlField('Cluster by — the groups the rows come in', this.tlSelect(cl, [['', 'none (robust columns only)']].concat(cands.map(c => [c.name, c.name + ' · ' + this.fmtN(c.distinct) + ' groups'])), v => this.rbSet({ cl: v }), 'Cluster by', { combo: true, comboId: 'rb|cl' })),
      lin && cl ? this.tlField('Bootstrap weights', this.tlSeg([['auto', 'Auto'], ['rademacher', 'Rademacher'], ['webb', 'Webb']], o.wt, v => this.rbSet({ wt: v }), { 'aria-label': 'Bootstrap weights' })) : null,
      lin && cl ? this.tlField('Draws', this.tlSeg([['999', '999'], ['9999', '9,999'], ['99999', '99,999']], String(o.B), v => this.rbSet({ B: +v }), { 'aria-label': 'Bootstrap draws' })) : null,
      lin && cl ? this.tlField('Seed', this.tlText(String(o.seed), v => { const s = Math.floor(Math.abs(Number(v))); if (Number.isFinite(s)) this.rbSet({ seed: s }); }, { k: 'rb|seed', aria: 'Bootstrap seed', width: 90 })) : null);
    const R = this.rbResult(); let body = null;
    if (R && R.pending) body = this.tlPending(R.label, R.p);
    else if (R && R.error) body = this.tlBanner('warn', R.error);
    else if (R) body = this.rbTable(R);
    return this.rgPanel(0, 'Robustness', 'does a conclusion depend on how the standard errors are computed? the same model, its standard errors side by side', ctl, body);
  }
  rbTable(R) {
    const h = React.createElement, a = R.alpha, lev = Math.round(100 * (1 - a)), cols = R.cols.filter(c => !c.error), V = this.rbVerdicts(R);
    const mine = cols.some(c => c.key === this.rbMine()) ? this.rbMine() : 'classical', W = R.wild;
    const wName = W ? ({ rademacher: 'Rademacher', webb: 'Webb', mammen: 'Mammen', normal: 'normal' }[W.type] || W.type) : '';
    const sub = c => c.key === 'cr1' ? c.G + ' × ' + R.clName : c.key === 'wild' ? (W.enumerated ? 'all ' + this.fmtN(W.B) + ' signs' : wName + ' · ' + this.fmtN(W.B)) : c.key === 'classical' ? (R.model === 'ols' ? 'textbook' : 'the model’s') : c.key === 'hc1' ? 'vce(robust)' : c.key === 'hc3' ? 'vce(hc3)' : c.key === 'svy' ? 'svy:' : '';
    const short = c => ({ classical: 'Classical', hc1: R.model === 'ols' ? 'Robust HC1' : 'Robust', hc3: 'Robust HC3', cr1: 'Clustered', wild: 'Wild bootstrap', svy: 'Survey design' }[c.key] || c.label);
    // short numbers, so the five columns fit the page: three significant digits, written as Stata writes them (.344)
    const nf = (v, d = 3) => !Number.isFinite(v) ? '—' : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toPrecision(d).replace(/^(-?)0\./, '$1.'), ci = x => '[' + nf(x.lo) + ', ' + nf(x.hi) + ']';
    const head = h('tr', null, h('th', { scope: 'col' }, 'Term'), h('th', { scope: 'col', className: 'n' }, 'Coef.'), ...cols.map(c => h('th', { key: c.key, scope: 'col', className: 'n', title: c.label }, short(c) + (c.key === mine ? ' ✓' : ''), h('small', null, sub(c)))), );
    const rows = R.rows.map((r, i) => {
      const v = V[i], ref = r.cells[mine];
      return h('tr', { key: r.term },
        h('td', { className: 'rb-term', title: v.holds ? (v.sig ? 'Significant at the ' + lev + '% level with every method' : 'Not significant at the ' + lev + '% level with any method') : 'Significant at the ' + lev + '% level only with ' + this.rbList(R, v.yes) }, this.coefLab(r.term), h('span', { className: 'rb-badge' + (v.holds ? '' : ' dep') }, v.holds ? 'holds' : 'depends')),
        h('td', { className: 'n' }, nf(r.b, 4)),
        ...cols.map(c => { const x = r.cells[c.key]; if (!x || !isFinite(x.p)) return h('td', { key: c.key, className: 'rb-cell' }, '—');
          const sig = x.p < a, flip = !v.holds && ref && isFinite(ref.p) && sig !== (ref.p < a);
          return h('td', { key: c.key, className: 'rb-cell' + (sig ? ' sig' : '') + (flip ? ' flip' : '') + (c.key === mine ? ' mine' : ''), title: (isFinite(x.se) ? 'Std. err. ' + this.stataCoef(x.se) + ' · ' : '') + lev + '% interval [' + this.stataCoef(x.lo) + ', ' + this.stataCoef(x.hi) + ']' }, h('span', { className: 'rb-p' }, 'p ' + this.fmtP(x.p)), h('span', { className: 'rb-ci' }, ci(x))); }));
    });
    const dep = V.filter(v => !v.holds), sigAll = V.filter(v => v.sig), few = R.G && R.G < 42;
    const say = [];
    if (dep.length) say.push(dep.map(v => this.coefLab(v.term) + ' is significant with ' + this.rbList(R, v.yes) + ' standard errors but not with ' + this.rbList(R, v.no)).join('; ') + '. Report the conclusion that survives the most credible column' + (W && few ? ' — here the wild bootstrap' : R.clName ? ' — here the clustered one' : '') + ', and say that it depends on the choice.');
    else say.push('Every conclusion holds whichever way the standard errors are computed' + (sigAll.length ? ': ' + sigAll.map(v => this.coefLab(v.term)).join(', ') + (sigAll.length > 1 ? ' are' : ' is') + ' significant with every method' : ': no predictor is significant with any of them') + '.');
    if (few && W) say.push('With ' + R.G + ' clusters, clustered standard errors are too small and their p-values too low; the wild cluster bootstrap is the column to report (Cameron, Gelbach & Miller 2008; MacKinnon, Nielsen & Webb 2023).');
    else if (few && R.clName) say.push('With ' + R.G + ' clusters, clustered standard errors are too small; read them with care.');
    if (W && W.auto && W.type === 'webb') say.push('With ' + W.G + ' clusters, Rademacher weights can make only ' + this.fmtN(Math.pow(2, W.G)) + ' different samples, so Webb’s six-point weights are used (Webb 2023).');
    if (R.model === 'ols' && R.n < 250 && cols.some(c => c.key === 'hc3')) say.push('With ' + this.fmtN(R.n) + ' rows, HC3 is the safer of the two robust columns (Long & Ervin 2000).');
    if (!R.clName) say.push('Choose the groups the rows come in (states, countries, schools, households) to add clustered standard errors' + (R.model === 'ols' ? ' and the wild cluster bootstrap' : '') + '.');
    else if (R.model !== 'ols') say.push('The wild cluster bootstrap here is for linear regression; for this model the clustered column is the check.');
    if (R.wildErr) say.push('The wild bootstrap could not run: ' + R.wildErr);
    R.cols.filter(c => c.error).forEach(c => say.push(c.label + ': ' + c.error));
    const foot = [
      'Classical: ' + (R.model === 'ols' ? 'the textbook standard errors, which assume every error has the same spread' : 'the model’s own (observed information)') + '.',
      'Robust: Huber–White' + (R.model === 'ols' ? ', HC1 as Stata’s vce(robust)' + (cols.some(c => c.key === 'hc3') ? '; HC3 (vce(hc3)) divides each residual by 1 − its leverage' : '') : '') + '.',
      R.clName ? 'Clustered: CR1 as Stata’s vce(cluster ' + R.clName + ')' + (R.model === 'ols' ? ', with t on G − 1 degrees of freedom.' : ', with z, as Stata reports it for this model.') : '',
      W ? 'Wild bootstrap: the wild cluster restricted bootstrap (WCR). The model is refitted with the coefficient fixed at 0; each sample multiplies the residuals of a cluster by one ' + wName + ' weight; ' + (W.enumerated ? 'all ' + this.fmtN(W.B) + ' sign patterns are used, so no seed is needed' : this.fmtN(W.B) + ' draws, seed ' + W.seed) + '; symmetric p-value; the interval inverts the test. As Stata’s boottest and R’s fwildclusterboot, whose results it matches.' : '',
      'Each cell: the p-value and the ' + lev + '% interval (hover for the standard error). Every column uses the same ' + this.fmtN(R.n) + ' rows' + (R.clName ? ' (those with ' + R.clName + ')' : '') + '. ✓ marks the standard errors your model uses; shaded cells reach a different conclusion from it; “depends” marks a term whose significance changes with the choice.'].filter(Boolean).join(' ');
    const tsv = () => [['Term', 'Coef.'].concat(cols.flatMap(c => [c.label + ' p', c.label + ' ' + lev + '% CI low', c.label + ' ' + lev + '% CI high'])).concat(['At the ' + lev + '% level']).join('\t')]
      .concat(R.rows.map((r, i) => [this.coefLab(r.term), r.b].concat(cols.flatMap(c => { const x = r.cells[c.key]; return x ? [x.p, x.lo, x.hi] : ['', '', '']; })).concat([V[i].holds ? (V[i].sig ? 'holds: significant with every method' : 'holds: not significant') : 'depends: significant only with ' + this.rbList(R, V[i].yes)]).join('\t'))).join('\n');
    return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
      h('div', { className: 'tl-tblwrap' }, h('table', { className: 'tl-tbl rb-tbl', 'aria-label': 'Robustness of the conclusions to the standard errors' }, h('thead', null, head), h('tbody', null, ...rows))),
      this.tlBanner(dep.length || (few && R.clName) ? 'warn' : 'info', h('b', null, 'What this means: '), say.join(' ')),
      h('div', { className: 'rb-foot' }, foot),
      h('div', { className: 'rb-act' }, this.tlBtn(this.cpLabel('rb') === 'COPY' ? 'Copy the table' : 'Copied ✓', () => this.copyTSV('rb', tsv())), this.tlBtn('›_ Print in console', () => this.rbPrint(R), '', { title: 'The Stata and R commands for every column, and the table' })));
  }
  // Print in console: the same model with each kind of standard error, in Stata and R, and the table as the result
  rbPrint(R) {
    let d = null; try { d = this.descFor(); } catch (e) { d = null; }
    if (!d || d.t !== 'reg') { this.flash('Run the model first'); return; }
    const cl = R.clName, W = R.wild, cols = R.cols.filter(c => !c.error), lev = Math.round(100 * (1 - R.alpha));
    const vceOf = k => k === 'classical' ? undefined : k === 'hc1' ? { type: 'robust', hc: '' } : k === 'hc3' ? { type: 'robust', hc: 'hc3' } : k === 'cr1' ? { type: 'cluster', cl } : k === 'svy' ? d.vce : undefined;
    const cmd = (k, dial) => String(this.cmdText(this.tagSg(Object.assign({}, d, { vce: vceOf(k) })), dial) || '').trim();
    const num = R.rows.map(r => r.term).filter(t => !/ = | × /.test(t));
    const st = ['* Robustness: the same model, its standard errors computed ' + cols.length + ' ways', 'preserve'];
    if (cl) st.push('keep if !missing(' + cl + ')   // every column on the same rows');
    // build .153: the lines that make a numeric copy of a text variable (encode …) are written once; a second encode stops with r(110)
    const seen = new Set(), once = t => t.split('\n').filter(l => { if (!/^(encode|capture drop|generate byte)\s/.test(l)) return true; if (seen.has(l)) return false; seen.add(l); return true; }).join('\n');
    cols.filter(c => c.key !== 'wild').forEach(c => { st.push(once(cmd(c.key, 'stata')), 'estimates store ' + c.key); if (c.key === 'cr1' && W) st.push('* the wild cluster bootstrap (ssc install boottest), after the clustered fit', (num.length ? 'boottest ' + num.map(t => '{' + t + '}').join(' ') : 'boottest {term}') + ', cluster(' + cl + ') reps(' + W.B + ') weighttype(' + W.type + ') seed(' + W.seed + ') nograph' + (R.rows.some(r => / = | × /.test(r.term)) ? '   // a category or interaction: name it as Stata does, e.g. {2.region}' : '')); });
    st.push('estimates table ' + cols.filter(c => c.key !== 'wild').map(c => c.key).join(' ') + ', b se p', 'restore');
    const rc = cmd('classical', 'r'), rr = ['# Robustness: the same model, its standard errors computed ' + cols.length + ' ways', 'library(sandwich); library(lmtest)'];
    if (cl) rr.push('df <- df[!is.na(df$' + cl + '), ]   # every column on the same rows');
    rr.push(rc || '# fit the model as m', 'coeftest(m)   # classical');
    if (cols.some(c => c.key === 'hc1')) rr.push(R.model === 'ols' ? 'coeftest(m, vcov = vcovHC(m, type = "HC1"))' : 'coeftest(m, vcov = vcovCL(m, type = "HC0"))   # Stata’s vce(robust)');
    if (cols.some(c => c.key === 'hc3')) rr.push('coeftest(m, vcov = vcovHC(m, type = "HC3"))');
    if (cl) rr.push('coeftest(m, vcov = vcovCL(m, cluster = ~' + cl + ', type = "HC1"), df = ' + Math.max(1, R.G - 1) + ')');
    if (W) rr.push('# the wild cluster bootstrap: fwildclusterboot (archived on CRAN; install it from its GitHub or r-universe page)', ...num.map(t => 'fwildclusterboot::boottest(m, param = "' + t + '", clustid = "' + cl + '", B = ' + W.B + ', type = "' + W.type + '", sign_level = ' + R.alpha + ')'));
    const res = [R.n + ' rows' + (cl ? ', ' + R.G + ' groups of ' + cl : '') + '; p-values and ' + lev + '% intervals', ''].concat(R.rows.map(r => this.coefLab(r.term) + ': ' + cols.map(c => { const x = r.cells[c.key]; return c.label + ' ' + (x ? 'p ' + this.fmtP(x.p) + ' [' + this.stataCoef(x.lo) + ', ' + this.stataCoef(x.hi) + ']' : '—'); }).join(' · '))).join('\n');
    this.pushLog({ t: 'stata', stata: st.join('\n'), r: rr.join('\n'), res });
    this.flash('Printed in the console');
  }
  // ---- the console (build .126): boottest after regress (Roodman's boottest) and wildbootstrap regress … (Stata 18) ----
  // the bootstrap options both commands take: reps(), seed() / rseed(), weighttype() / errorweight(), level(), ptype()
  rbBootOpts(OL, cmd) {
    const o = { B: cmd === 'boottest' ? 999 : 1000, seed: 12345, seedGiven: false, type: 'rademacher', level: 100 * (1 - this.alpha()), ptype: 'symmetric', ci: true, cl: '', coefs: null };
    for (const q of OL) {
      const k = q.k, v = q.v === true ? '' : String(q.v).trim();
      if (/^(clu|clus|clust|cluste|cluster|cl)$/.test(k)) { if (!v) return { error: cmd + ', cluster() needs a variable' }; if (/\s/.test(v)) return { error: cmd + ': clustering on two variables at once is not available in the wild bootstrap here' }; const c = this.cxVarFind(v); if (!c) return { error: 'variable ' + v + ' not found' }; o.cl = c; }
      else if (/^reps?$/.test(k)) { const b = Math.round(Number(v)); if (!(b >= 99 && b <= 1e6)) return { error: cmd + ', reps() takes a number from 99 to 1,000,000' }; o.B = b; }
      else if (/^r?seed$/.test(k)) { const z = Math.floor(Math.abs(Number(v))); if (!Number.isFinite(z)) return { error: cmd + ', ' + k + '() takes a whole number' }; o.seed = z; o.seedGiven = true; }
      else if (/^(weig|weigh|weight|weightt|weightty|weighttyp|weighttype|errorw|errorwe|errorwei|errorweig|errorweigh|errorweight)$/.test(k)) { const t = v.toLowerCase(); if (!['rademacher', 'webb', 'mammen', 'normal'].includes(t)) return { error: cmd + ', ' + k + '(' + v + '): the weights here are rademacher, webb, mammen or normal' }; o.type = t; }
      else if (/^l(e|ev|eve|evel)?$/.test(k)) { const l = Number(v); if (!(l >= 10 && l <= 99.99)) return { error: cmd + ', level() takes a number from 10 to 99.99' }; o.level = l; }
      else if (k === 'ptype') { const t = v.toLowerCase(); if (!['symmetric', 'equaltail', 'lower', 'upper'].includes(t)) return { error: 'boottest, ptype() is symmetric, equaltail, lower or upper' }; o.ptype = t; }
      else if (k === 'noci') o.ci = false;
      else if (/^(nogr|nogra|nograph|nodots|nod|nodot|small|svmat)$/.test(k)) { /* display options: nothing to do */ }
      else if (cmd === 'wildbootstrap' && /^coef(f|fi|fic|fici|ficie|ficien|ficient|ficients)?$/.test(k)) o.coefs = v.split(/\s+/).filter(Boolean);
      else return { error: cmd + ', ' + k + (q.v === true ? '' : '()') + ' is not available here. Nothing was run.' };
    }
    return o;
  }
  // one test: { name, r } on the design D = { X, y, w, cl (cluster of each row), names (column names) }
  rbBootRun(D, tests, o) {
    const E = this._E, ks = tests.map(t => D.names.findIndex(n => n.replace(/(^|#)c\./g, '$1').toLowerCase() === t.name.replace(/(^|#)c\./g, '$1').toLowerCase()));
    const miss = tests.find((t, i) => ks[i] < 0); if (miss) return { error: miss.name + ' is not a coefficient of the model (' + D.names.filter(n => n !== '_cons').join(', ') + ')' };
    const out = tests.map((t, i) => { const R = E.wildClusterBoot({ X: D.X, y: D.y, w: D.w, cl: D.cl, coefs: [ks[i]], r: t.r, B: o.B, type: o.type, seed: o.seed, level: o.level / 100, ptype: o.ptype, ci: o.ci }); return R.error ? R : Object.assign({ test: t, meta: R }, R.results[0]); });
    const bad = out.find(x => x.error); return bad ? { error: bad.error } : { res: out, meta: out[0].meta };
  }
  rbBootNote(meta, o) {
    if (meta.enumerated) return ['Note: with ' + meta.G + ' clusters there are only 2^' + meta.G + ' = ' + this.fmtN(meta.B) + ' Rademacher draws, fewer than the ' + this.fmtN(o.B) + ' replications asked for; each is used once (no seed is needed).', '      With so few clusters, Webb weights are usually better: weighttype(webb).'];
    return o.seedGiven ? [] : ['Note: seed ' + o.seed + ' (add seed() to choose another; the draws differ from Stata’s, so p-values agree within simulation error).'];
  }
  rbBoottest(s) {
    const e = this.ceE(m => this.ceFail(m)); if (!e) return true;
    if (e.minimal || e.cmd !== 'regress') return this.ceFail('boottest here follows regress: it is the wild cluster bootstrap of a linear model (for logit and other likelihood models it is not available yet). Nothing was run.');
    if (e.svy) return this.ceFail('boottest after a survey design is not available here. Nothing was run.');
    if (e.wtype === 'fweight' || e.wtype === 'fw') return this.ceFail('boottest with frequency weights is not available here. Nothing was run.');
    let body = s.replace(/^\S+\s*/, ''), opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const o = this.rbBootOpts(this.ceOptList(opt), 'boottest'); if (o.error) return this.ceFail(o.error);
    body = body.trim();
    if (!body) return this.ceFail('boottest needs the coefficient to test, e.g.  boottest x1   or  boottest {x1} {x2 = .5}');
    let hyps;
    if (/\{/.test(body)) hyps = [...body.matchAll(/\{([^}]*)\}/g)].map(m => m[1].trim());
    else { if (!/=/.test(body) && body.split(/\s+/).length > 1) return this.ceFail('boottest ' + body + ' tests the coefficients jointly, which is not available here; for one test each, write  boottest ' + body.split(/\s+/).map(t => '{' + t + '}').join(' ')); hyps = [body]; }
    const tests = []; for (const hq of hyps) { const m = hq.match(/^([^\s=]+)\s*(?:=\s*(\S+))?$/); if (!m || (m[2] != null && !Number.isFinite(Number(m[2])))) return this.ceFail('boottest: write each hypothesis as a coefficient, or a coefficient = a number (e.g. {x1 = .5}); “' + hq + '” is not one'); tests.push({ name: m[1], r: m[2] != null ? Number(m[2]) : 0 }); }
    const clName = o.cl || (e.clv && e.clv.length === 1 ? e.clv[0] : '');
    if (!clName) return this.ceFail(e.clv && e.clv.length > 1 ? 'boottest after clustering on two variables is not available here; add cluster(one variable). Nothing was run.' : 'boottest needs the clusters: fit the model with vce(cluster var), or add cluster(var). Nothing was run.');
    const kept = e.cols.map((c, j) => j).filter(j => !e.cols[j].omit), clA = this.ceFac(clName).a, rows = [];
    for (let i = 0; i < e.sample.length; i++) if (e.sample[i] && this.ceOk(clA[i])) rows.push(i);
    const D = { X: rows.map(i => kept.map(j => this.ceColVal(e.cols[j], i))), y: rows.map(i => e.y[i]), w: e.w ? rows.map(i => e.w[i]) : null, cl: rows.map(i => clA[i]), names: kept.map(j => e.cols[j].name) };
    const R = this.rbBootRun(D, tests, o); if (R.error) return this.ceFail(R.error);
    // the same estimates as the fitted model
    if (R.res.some(x => Math.abs(x.b - e.b[kept[x.k]]) > 1e-6 * (Math.abs(x.b) + x.se))) return this.ceFail('boottest: the rows of the last model could not be rebuilt (were the data changed since?) — run regress again. Nothing was run.');
    this._rbLastBoot = { G: R.meta.G, B: R.meta.B, type: R.meta.type, enumerated: !!R.meta.enumerated, ptype: o.ptype, level: o.level, res: R.res.map(x => ({ name: x.test.name, r: x.test.r, t: x.t, p: x.p, ci: x.ci ? x.ci.slice() : null, b: x.b, pAt: x.pAt })) };   // build .128: kept, as Stata's r(), for the comparison with Stata
    const lev = +o.level.toFixed(2), wName = { rademacher: 'Rademacher', webb: 'Webb', mammen: 'Mammen', normal: 'normal' }[R.meta.type], plab = { symmetric: 'Prob>|t|', equaltail: '2 × min(Prob<t, Prob>t)', lower: 'Prob<t', upper: 'Prob>t' }[o.ptype];
    const L = [...this.rbBootNote(R.meta, o)];
    R.res.forEach(x => {
      L.push('', 'Wild bootstrap-t, null imposed, ' + this.fmtN(R.meta.B) + ' replications, ' + wName + ' weights:', '  ' + x.test.name + (x.test.r ? ' = ' + this.stataCoef(x.test.r) : ''), '',
        ('t(' + (R.meta.G - 1) + ') = ').padStart(35) + x.t.toFixed(4).padStart(10), (plab + ' = ').padStart(35) + x.p.toFixed(4).padStart(10));
      if (x.ci) L.push('', lev + '% confidence set for null hypothesis expression: [' + this.stataCoef(x.ci[0]) + ', ' + this.stataCoef(x.ci[1]) + ']');
    });
    const Rm = this.crM(e), rn = x => (Rm && Rm.names[kept[x.k]]) || x.test.name, rr = this.crWild(clName, o.B, R.meta.type, o.ptype, o.level, o.ci, [R.res.map(x => 'wild(' + JSON.stringify(rn(x)) + (x.test.r ? ', ' + this.crNum(x.test.r) : '') + ')').join('; ')]); const rs = (R.meta.enumerated ? '' : 'set.seed(' + o.seed + ')   # the draws are R\'s own: the p-values agree within simulation error\n') + rr;
    return this.ceDone(s, L.join('\n'), rs, 'wild bootstrap · ' + R.res.map(x => x.test.name + ' p ' + this.fmtP(x.p)).join(', '));
  }
  // wildbootstrap regress y x … [if] [weight], cluster(c) [coefficients() rseed() reps() errorweight() level()]
  rbWildboot(s) {
    const rest = s.replace(/^\S+\s*/, ''), m = rest.match(/^(regress|regres|regre|reg)\b\s*(.*)$/i);
    if (!m) return this.ceFail('wildbootstrap works with regress here, e.g.  wildbootstrap regress y x1 x2, cluster(state)');
    let body = m[2], opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    const o = this.rbBootOpts(this.ceOptList(opt), 'wildbootstrap'); if (o.error) return this.ceFail(o.error);
    if (!o.cl) return this.ceFail('wildbootstrap needs cluster(var): the groups whose errors may be related. Nothing was run.');
    let sp, D0; try { sp = this.ceSpecOf('regress ' + body + ', vce(cluster ' + o.cl + ')'); if (sp.wt === 'fw') throw new Error('wildbootstrap with frequency weights is not available here'); D0 = this.ceDesign(sp, { cons: true }); } catch (er) { return this.ceFail(String(er && er.message || er)); }
    const names = D0.est.map(j => D0.cols[j].name), clA = this.ceClusters([o.cl], D0.rows)[0];
    const want = o.coefs ? o.coefs : names.filter(n => n !== '_cons');
    const D = { X: D0.X, y: D0.y, w: D0.w, cl: clA, names };
    // build .132: Stata 19 raises reps() so that the tail share of the replications, (1 - level)/2 * reps, is a whole
    // number, and says so; the calculator does the same (it matters only when the draws are sampled, not enumerated)
    const tail = (100 - o.level) / 200, reps0 = o.B; let bump = false;
    if (o.ci && Math.abs(tail * o.B - Math.round(tail * o.B)) > 1e-9) { o.B = Math.round(Math.ceil(tail * o.B - 1e-9) / tail); bump = true; }
    const R = this.rbBootRun(D, want.map(n => ({ name: n, r: 0 })), o); if (R.error) return this.ceFail(R.error);
    const G = R.meta.G, sizes = new Map(); clA.forEach(c => sizes.set(String(c), (sizes.get(String(c)) || 0) + 1)); const sz = [...sizes.values()];
    const wName = { rademacher: 'Rademacher', webb: 'Webb', mammen: 'Mammen', normal: 'Normal' }[R.meta.type], lev = +o.level.toFixed(2);
    // build .132: Stata 19's layout: the header's right column at 52 with the values as wide as the widest; the table
    // 77 wide, the label column 24, each row the hypothesis tested under "constraints"
    const R2 = (t, n) => String(t).padStart(n), sizeV = [this.fmtN(D0.y.length), this.fmtN(G), this.fmtN(Math.min(...sz)), (D0.y.length / G).toFixed(1), this.fmtN(Math.max(...sz))];
    const vw = Math.max(...sizeV.map(v => v.length)) + 1, Lp = (a, k, v) => (a + ' '.repeat(Math.max(1, 52 - a.length)) + k + (v == null ? '' : '= ' + R2(v, vw).slice(1))).replace(/\s+$/, '');
    const rn = Number(tail.toFixed(6)).toString().replace(/^0\./, '.');
    const stNote = bump && !R.meta.enumerated ? ['note: for equal-tailed ' + lev + '% CI, better performance is obtained when ' + rn + '*reps()', '      is an integer.', 'note: setting repetitions to ' + this.fmtN(o.B) + '.'] : [];
    const L = [...(R.meta.enumerated ? this.rbBootNote(R.meta, Object.assign({}, o, { B: reps0 })) : stNote.concat(this.rbBootNote(R.meta, o))), ...D0.notes, '',
      Lp('Wild cluster bootstrap', 'Number of obs      ', sizeV[0]), Lp('Linear regression', 'Number of clusters ', sizeV[1]), Lp('', 'Cluster size:'),
      Lp('Cluster variable: ' + o.cl, '               min ', sizeV[2]), Lp('Error weight: ' + wName, '               avg ', sizeV[3]), Lp('', '               max ', sizeV[4]),
      '-'.repeat(77), R2(this.abbr(D0.dep, 24), 24) + ' |' + R2('Estimate', 11) + R2('t', 7) + R2('p-value', 9) + '    [' + lev + '% conf. interval]', '-'.repeat(25) + '+' + '-'.repeat(51), 'constraints'.padEnd(25) + '|'];
    R.res.forEach(x => L.push(R2(this.abbr(x.test.name, 20) + ' = 0', 24) + ' |' + R2(this.stataCoef(x.b), 11) + R2(x.t.toFixed(2), 8) + R2(x.p.toFixed(3), 8) + R2(x.ci ? this.stataCoef(x.ci[0]) : '.', 12) + R2(x.ci ? this.stataCoef(x.ci[1]) : '.', 12)));
    L.push('-'.repeat(77));
    const T = this.crTerms(D0.cols, false), sub = [this.ceRowsR(sp) || '', '!is.na(' + this.cdRq(o.cl) + ')'].filter(Boolean).join(' & '), k = x => T.names[D0.est[x.k]] || x.test.name, rr = 'm <- lm(' + this.cdRq(D0.dep) + ' ~ ' + this.ceRhs(D0) + ', data = subset(df, ' + sub + ')' + (sp.wv ? ', weights = ' + this.cdRq(sp.wv) : '') + ')\n' + this.crWild(o.cl, o.B, R.meta.type, o.ptype, o.level, o.ci, ['table(g); t(sapply(c(' + R.res.map(x => JSON.stringify(k(x))).join(', ') + '), wild))']);
    const rs = (R.meta.enumerated ? '' : 'set.seed(' + o.seed + ')   # the draws are R\'s own: the p-values agree within simulation error\n') + rr;
    return this.ceDone(s, L.join('\n'), rs, 'wild cluster bootstrap · ' + G + ' clusters');
  }
  // GM26 robustness end
