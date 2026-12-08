// ---- GM26 robustness table (build .126) ----
// The model of the Regression page with its standard errors computed several ways, side by side: classical, robust
// (HC1, Stata's vce(robust); HC3, vce(hc3)), clustered (CR1, vce(cluster)) and, for linear models with a cluster
// variable, the wild cluster restricted bootstrap (boottest / wildbootstrap). Every column uses the same rows: when a
// cluster variable is chosen, the rows that have it. A generator, so the page shows its progress and can run it in
// the background worker; it yields the share done.
//   o: { model: 'ols' | 'logistic' | 'poisson' | 'ologit', cl (cluster of each row, or null), clName, svy (the page's
//        survey vce, or null), omitted (terms the fit left out), alpha, hc3 (offer HC3), wild: { B, type, seed } or null }
export function* robustnessTable(ya, preds, w, o) {
  const model = o.model || 'ols', cl = o.cl || null, alpha = o.alpha > 0 && o.alpha < 1 ? o.alpha : 0.05;
  const fit = vce => model === 'ols' ? regress(ya, preds, w, vce) : model === 'ologit' ? ologit(ya, preds, w, vce) : glm(ya, preds, w, model, vce);
  const specs = [{ key: 'classical', label: model === 'ols' ? 'Classical' : 'Classical (OIM)', stata: model === 'ols' ? '' : 'oim', vce: cl ? { type: 'classical', cl } : null }];
  specs.push({ key: 'hc1', label: model === 'ols' ? 'Robust (HC1)' : 'Robust', stata: 'robust', vce: { type: 'robust', hc: '', cl } });
  if (model === 'ols' && o.hc3 && !w) specs.push({ key: 'hc3', label: 'Robust (HC3)', stata: 'hc3', vce: { type: 'robust', hc: 'hc3', cl } });
  if (cl) specs.push({ key: 'cr1', label: 'Clustered', stata: 'cluster ' + (o.clName || ''), vce: { type: 'cluster', cl } });
  if (o.svy) specs.push({ key: 'svy', label: 'Survey design', stata: 'svy', vce: o.svy });
  const wildOn = !!(model === 'ols' && cl && o.wild);
  const cols = [], rows = new Map(), fits = {}; let n = 0, G = 0, done = 0;
  const total = specs.length + (wildOn ? 4 : 0);
  for (const sp of specs) {
    const M = fit(sp.vce); done++; yield done / total;
    if (!M || M.error) { cols.push({ key: sp.key, label: sp.label, error: M ? M.error : 'could not be fitted' }); continue; }
    fits[sp.key] = M; if (sp.key === 'classical' || !n) n = M.n;
    const df = sp.vce && sp.vce.type !== 'classical' ? (M.dfT != null ? M.dfT : 0) : (model === 'ols' ? M.df2 : 0);
    if (sp.key === 'cr1') G = M.vce ? M.vce.G : 0;
    const crit = critInv(alpha, df);
    cols.push({ key: sp.key, label: sp.label, df, stata: sp.stata, G: sp.key === 'cr1' ? G : 0 });
    for (const c of M.coefs) {
      if (c.term === '(constant)' || /^cut\d/.test(c.term) || c.omitted) continue;
      let r = rows.get(c.term); if (!r) { r = { term: c.term, b: c.b, cells: {} }; rows.set(c.term, r); }
      r.cells[sp.key] = { se: c.se, p: c.p, lo: c.b - crit * c.se, hi: c.b + crit * c.se };
    }
  }
  let wild = null, wildErr = '';
  if (wildOn) {
    const base = fits.cr1 || fits.classical;
    if (!base) wildErr = 'the model could not be fitted on the clustered rows.';
    else {
      const D = wbDesign(ya, preds, w, cl, (base.omitted || []).map(q => q.term));
      const names = base.coefs.map(c => c.term);
      if (D.error || D.labels.length !== names.length || D.labels.some((l, j) => l !== names[j])) wildErr = D.error || 'the bootstrap design does not match the fitted model.';
      else {
        const Gn = new Set(D.cl.map(String)).size, type = o.wild.type && o.wild.type !== 'auto' ? o.wild.type : (Gn <= 12 ? 'webb' : 'rademacher');
        const targets = names.map((t, j) => j).filter(j => names[j] !== '(constant)');
        const res = []; let meta = null;
        for (let q = 0; q < targets.length; q++) {
          const R = wildClusterBoot({ X: D.X, y: D.y, w: D.w, cl: D.cl, coefs: [targets[q]], B: o.wild.B || 9999, type, seed: o.wild.seed == null ? 12345 : o.wild.seed, level: 1 - alpha });
          if (R.error) { wildErr = R.error; break; }
          meta = R; const x = R.results[0];
          // the same estimate as the page's fit (the design is rebuilt from the same rows and terms)
          if (Math.abs(x.b - base.coefs[targets[q]].b) > 1e-7 * (Math.abs(x.b) + x.se)) { wildErr = 'the bootstrap fit differs from the page’s fit.'; break; }
          res.push(x);
          yield (specs.length + 4 * (q + 1) / targets.length) / total;
        }
        if (!wildErr && meta) {
          wild = { B: meta.B, type: meta.type, enumerated: meta.enumerated, seed: meta.seed, level: meta.level, G: meta.G, auto: !o.wild.type || o.wild.type === 'auto' };
          cols.push({ key: 'wild', label: 'Wild bootstrap', df: 0, stata: 'boottest' });
          res.forEach(x => { const r = rows.get(names[x.k]); if (r) r.cells.wild = { se: NaN, p: x.p, lo: x.ci[0], hi: x.ci[1] }; });
        }
      }
    }
  }
  return { model, n, G, alpha, clName: o.clName || '', cols, rows: [...rows.values()], wild, wildErr, wildAsked: wildOn };
}

// the design of the linear model the page fits (src/app/engine.mjs regressCore): the constant, each number, a dummy
// for every category but the first, on the rows with the outcome, every predictor, the weight and the cluster
export function wbDesign(ya, preds, w, cl, omitted) {
  const red = omitReduce(ya, preds, omitted || []), P = red.preds, y0 = red.ya;
  const labels = ['(constant)'], cols = [];
  for (const pr of P) {
    if (pr.kind === 'num') { labels.push(pr.name); cols.push(i => { const v = pr.a[i]; return isFinite(v) ? v : NaN; }); }
    else for (let l = 1; l < pr.levels.length; l++) { const L = pr.levels[l]; labels.push(pr.name + ' = ' + L); cols.push(i => pr.a[i] == null ? NaN : pr.a[i] === L ? 1 : 0); }
  }
  const X = [], y = [], ws = [], cs = [];
  for (let i = 0; i < y0.length; i++) {
    const yi = y0[i], wi = w ? w[i] : 1; if (!isFinite(yi) || !isFinite(wi)) continue;
    if (cl[i] == null || cl[i] !== cl[i]) continue;
    const row = [1]; let ok = true;
    for (const f of cols) { const v = f(i); if (!isFinite(v)) { ok = false; break; } row.push(v); }
    if (!ok) continue;
    X.push(row); y.push(yi); ws.push(wi); cs.push(cl[i]);
  }
  if (X.length <= labels.length) return { error: 'not enough rows for the bootstrap.' };
  return { X, y, w: w ? ws : null, cl: cs, labels };
}
