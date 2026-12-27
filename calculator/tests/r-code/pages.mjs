// Every page of the Tests menu on made-up data, with its first settings and with others, and every chart: the R code each one logs and
// the numbers of its tables (build .158). Used by harvest.mjs and by tests/r-code.test.mjs.
import * as V from '../validation/runner.mjs';

// made-up data: 30 subjects × 5 periods; nothing real
function synth() {
  let s = 12345; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, nrm = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const rows = []; let t = 0;
  for (let id = 1; id <= 30; id++) for (let time = 1; time <= 5; time++) {
    t++; const x1 = +(nrm() * 2 + 5).toFixed(3), x2 = +(nrm() + time * 0.3).toFixed(3), grp = ['A', 'B', 'C'][id % 3], grp2 = id % 2 ? 'ctl' : 'trt', u = nrm() * 0.5 + (id % 5) * 0.2;
    const y = +(2 + 0.8 * x1 - 0.5 * x2 + (grp === 'B' ? 1 : grp === 'C' ? 2 : 0) + u + nrm()).toFixed(3), y2 = +(y + 0.4 + nrm() * 0.7).toFixed(3), p = 1 / (1 + Math.exp(-(-3 + 0.5 * x1 - 0.3 * x2)));
    const bin = r() < p ? 1 : 0, bin2 = r() < (bin ? 0.7 : 0.3) ? 1 : 0, lam = Math.exp(-0.5 + 0.2 * x1 - 0.1 * x2); let cnt = 0, L = Math.exp(-lam), P = r(); while (P > L) { cnt++; P *= r(); } if (r() < 0.25) cnt = 0;
    const ord = Math.min(4, Math.max(1, Math.round(y / 3))), dur = +(-Math.log(r() + 1e-9) * Math.exp(0.5 - 0.1 * x1) * 10 + 0.1).toFixed(3), event = r() < 0.75 ? 1 : 0, w = +(0.5 + r() * 2).toFixed(3), f = nrm(), item = k => +(3 + f * (0.6 + 0.1 * k) + nrm() * 0.6).toFixed(2);
    rows.push([id, time, t, y, y2, x1, x2, grp, grp2, bin, bin2, cnt, ord, dur, event, w, id, (id % 4) + 1, item(1), item(2), item(3), item(4), +p.toFixed(4)]);
  }
  return 'id,time,t,y,y2,x1,x2,grp,grp2,bin,bin2,cnt,ord,dur,event,w,psu,strata,item1,item2,item3,item4,prob\n' + rows.map(r2 => r2.join(',')).join('\n') + '\n';
}
const CSV = synth();
// build .147: the Multiple imputation page needs missing values — the same made-up rows with some y and x1 cells blank
const CSV_MI = (() => { const L0 = CSV.trim().split('\n'), H = L0[0].split(','), bl = (r, nm) => { r[H.indexOf(nm)] = ''; }; return [L0[0], ...L0.slice(1).map((l, i) => { const r = l.split(','); if (i % 13 === 4) bl(r, 'y'); if (i % 11 === 2) bl(r, 'x1'); return r.join(','); })].join('\n') + '\n'; })();
async function fresh(csv = CSV) { const c = await V.open(Buffer.from(csv), 'data.csv'); c.scrollToLabel = () => {}; c.notePush = () => {}; c.state = { ...c.state, cpErrs: [], cpOpen: true }; return c; }
const TS = new Set(['decompose', 'naive', 'snaive', 'drift', 'ets', 'arima', 'sarima', 'tsreg', 'ardl', 'var', 'vecm', 'breaks', 'countts']);
function roles(info) {
  const id = info.id, f = {};
  for (const k of info.inputs) {
    const v = { y: ['prop1', 'binomial', 'prop2', 'probit', 'mcnemar', 'mcnemar_exact', 'classification', 'glmm'].includes(id) ? 'bin' : ['negbin', 'hurdle', 'zeroinfl', 'countts'].includes(id) ? 'cnt' : id === 'multinomial' ? 'grp' : 'y',
      y2: ['mcnemar', 'mcnemar_exact'].includes(id) ? 'bin2' : 'y2', group: ['mannwhitney', 'prop2', 'permutation', 'survey_test', 'fisher'].includes(id) ? 'grp2' : ['friedman', 'repeated'].includes(id) ? 'time' : 'grp',
      group2: 'bin2', subject: id === 'long' ? 't' : 'id', time: TS.has(id) ? 't' : ['km', 'cox', 'survreg'].includes(id) ? 'dur' : 'time', event: 'event', predictors: ['x1', 'x2'], factors: ['grp', 'grp2'], covariates: ['x1'],
      variables: TS.has(id) ? ['y', 'x1'] : ['pca', 'efa'].includes(id) ? ['item1', 'item2', 'item3', 'item4'] : id === 'survey_desc' ? ['y'] : id === 'long' ? ['item1', 'item2', 'item3'] : ['x1', 'x2', 'y'],
      weight: 'w', keys: ['id'], probability: 'prob' }[k];
    f[k] = Array.isArray(v) ? v : [v];
  }
  return f;
}
const OPTS = { summary_t1: { n1: 25, mean1: 10.2, sd1: 3.1, null: 9 }, summary_t2: { n1: 25, mean1: 10.2, sd1: 3.1, n2: 30, mean2: 8.7, sd2: 2.5 }, summary_tp: { pairs: 20, meanDifference: 1.3, sdDifference: 2.2, null: 0 }, bootstrap: { repetitions: 200 }, permutation: { repetitions: 499 },
  // build .150: the planning pages at a given n (the power), except the means page (the sample size)
  power_prop: { sample: 100 }, power_corr: { sample: 50 }, power_anova: { sample: 30 }, precision: { population: 10000, designEffect: 1.5, responseRate: 0.6 }, gof: { expected: '0.2, 0.3, 0.5' }, contrasts: { contrasts: '1 -0.5 -0.5\n0 1 -1' } };
// other settings of a page: [page, options, fields, 1 = the data with missing values]
const VAR = [
 ['probit', { }, { predictors: ['x1','grp'] }], ['negbin', {}, { offset: ['w'] }], ['zeroinfl', {}, { offset: ['w'] }], ['zeroinfl', { countFamily: 'poisson' }, { offset: ['w'] }], ['zeroinfl', { countFamily: 'poisson' }, {}], ['hurdle', { countFamily: 'poisson' }, { offset: ['w'] }], ['hurdle', {}, { offset: ['w'] }],
 ['ridge', { family: 'binomial' }, { y: ['bin'] }], ['lasso', { family: 'binomial' }, { y: ['bin'], predictors: ['x1','x2','grp'] }], ['tree', { family: 'binomial' }, { y: ['bin'], predictors: ['x1','x2','grp'] }], ['gam', { family: 'binomial' }, { y: ['bin'] }], ['gam', { family: 'poisson' }, { y: ['cnt'], predictors: ['x1','grp'] }], ['gam', { family: 'negbin' }, { y: ['cnt'] }],
 ['factorial', { ss: 'III' }, {}], ['factorial', { interactions: false }, {}], ['ancova', { ss: 'III', interactions: true }, {}], ['pairwise', { rank: true, adjust: 'bonferroni' }, {}], ['pairwise', { adjust: 'none' }, {}], ['contrasts', { contrasts: '1 -1 0\n0 1 -1\n1 0 -1', adjust: 'BH' }, {}], ['contrasts', { contrasts: '1 -1 0' }, {}],
 ['mixed', { randomSlope: 'x1' }, {}], ['mixed', { reml: false }, {}], ['glmm', { family: 'poisson' }, { y: ['cnt'] }], ['glmm', { randomSlope: 'x1' }, {}], ['glmm', { family: 'negbin' }, { y: ['cnt'] }],
 ['panel_fe', { effects: 'twoways' }, {}], ['panel_fe', { effects: 'time' }, {}], ['panel_re', { effects: 'twoways' }, {}], ['panel_re', { effects: 'time' }, {}], ['panel_dynamic', { lags: 3 }, {}],
 ['km', {}, { group: [] }], ['cox', {}, { predictors: ['x1','grp'] }], ['survreg', { distribution: 'lognormal' }, {}], ['survreg', { distribution: 'exponential' }, {}], ['survreg', { distribution: 'loglogistic' }, { predictors: ['x1','grp'] }],
 ['pca', { standardize: false }, {}], ['efa', { rotation: 'varimax', nfactors: 2, factorMethod: 'ml' }, {}], ['efa', { nfactors: 1 }, {}], ['bootstrap', { statistic: 'median', repetitions: 200 }, {}], ['bootstrap', { resample: 'block', repetitions: 200 }, { time: ['t'] }],
 ['survey_test', { surveyTest: 'categorical' }, { y: ['ord'] }], ['survey_desc', { surveyStat: 'total' }, { variables: ['y','x1'] }], ['survey_desc', {}, { variables: ['y','grp'], psu: ['psu'], strata: ['strata'] }], ['missing', {}, { variables: ['y','x1'] }, 1], ['multinomial', {}, { predictors: ['x1','grp2'] }],
 ['kmeans', { standardize: false, clusters: 4 }, {}], ['hierarchical', { linkage: 'average' }, {}], ['classification', { threshold: 0.3 }, {}], ['quantile', { tau: 0.25 }, { predictors: ['x1','grp'] }], ['robustreg', {}, { predictors: ['x1','grp'] }], ['spline', { df: 3 }, { predictors: ['x1','grp'] }], ['kruskal', {}, { group: ['ord'] }], ['tukey', {}, { group: ['ord'] }], ['gameshowell', {}, { group: ['time'] }], ['dunnett', { reference: 'B' }, {}],
 ['prop1', { inputMode: 'summary', successes: 40, trials: 100, null: 0.5 }, {}], ['prop2', { inputMode: 'summary', successes1: 40, trials1: 100, successes2: 30, trials2: 90 }, {}], ['binomial', { inputMode: 'summary', successes: 40, trials: 100, null: 0.5 }, {}], ['fisher', { inputMode: 'summary', table: '10 20\n15 9' }, {}], ['mcnemar', { inputMode: 'summary', table: '10 20\n15 9' }, {}], ['mcnemar_exact', { inputMode: 'summary', table: '10 20\n15 9' }, {}], ['gof', { inputMode: 'summary', counts: '10 20 30', expected: '.2 .3 .5' }, {}],
];
const CHARTS = {
  bar: { x: 'grp' }, groupbar: { x: 'grp', y: 'grp2' }, stackcount: { x: 'grp', y: 'grp2' }, stack: { x: 'grp', y: 'grp2' }, likert: { y: 'ord', x: 'grp2' }, pie: { x: 'grp' }, donut: { x: 'grp' }, hist: { x: 'y' }, density: { x: 'y' }, box: { x: 'y', y: 'y' }, gbox: { x: 'grp', y: 'y' },
  scatterplain: { x: 'x1', y: 'y' }, scatter: { x: 'x1', y: 'y' }, smooth: { x: 'x1', y: 'y' }, matrix: { vars: ['y', 'x1', 'x2'] }, mean: { x: 'grp', y: 'y' }, proportion: { x: 'grp', y: 'bin' }, survival: { x: 'dur', y: 'event', group: 'grp2' }, dot: { x: 'grp' }, paired: { x: 'y', y: 'y2' },
  slope: { x: 'grp', lo: 'y', y: 'y2' }, dumbbell: { x: 'grp', lo: 'y', y: 'y2' }, qnorm: { x: 'y' }, pnorm: { x: 'y' }, ac: { x: 'y' }, pac: { x: 'y', yw: true }, line: { x: 't', y: 'y', group: 'grp' }, area: { x: 't', y: 'y' }, panel: { x: 'time', y: 'y', group: 'id' }, violin: { x: 'grp', y: 'y' },
  hexbin: { x: 'x1', y: 'y' }, corrmap: { vars: ['y', 'x1', 'x2'] }, heatmap: { x: 'grp', group: 'grp2', y: 'y' },
};

// [{ id, csv, r, text, error }]: the tables as text, one row a line, at eight significant digits
export async function pages(want = () => true) {
  const { E } = await V.load(), out = [], c0 = await fresh(), cat = c0.asCatalog(), show = v => (typeof v === 'number' && Number.isFinite(v) ? String(Number(v.toPrecision(8))) : v === null || v === undefined ? '' : String(v));
  const todo = [...cat.map(i => [i.id, i, {}, {}, i.id === 'impute']), ...VAR.map(([id, opt, fl, mi], k) => [id + ' ' + (k + 1), cat.find(i => i.id === id), opt, fl, !!mi])];
  for (const [id, info, opt, fl, mi] of todo) {
    if (!want('page ' + id)) continue; const csv = mi ? CSV_MI : CSV, c = await fresh(csv); let r = '', res = {}, error = '';
    try {
      c.asOpen(info.id); c.asSet({ fields: { ...roles(info), ...fl } }); c.asSet({ options: { ...(OPTS[info.id] || {}), ...opt } });
      if (info.id === 'merge' || info.id === 'append') c.asSet({ other: 'id,z\n1,5\n2,6\n' }); if (info.id === 'tsreg') c.asSet({ tsFuture: { x1: Array(12).fill(5), x2: Array(12).fill(1) } });
      const pk = c.asPacket(info, c.state.analysisPages[info.id]); r = String(c.asCmdIf(info, pk).r || ''); res = E.gmRun(pk) || {}; error = res.error || '';
    } catch (e) { error = String(e.message || e); }
    out.push({ id: 'page ' + id, csv, r, error, text: (res.tables || []).map(t => t.title + '\n' + t.rows.slice(0, 60).map(q => q.map(show).join(' ')).join('\n')).join('\n') });
  }
  const c = await fresh(); c.state = { ...c.state, tsT: 't', tsU: '' };
  for (const [id, cfg] of Object.entries(CHARTS)) if (want('chart ' + id)) { let r = '', error = ''; try { r = String(c.cpChartCmd(id, cfg).r || ''); } catch (e) { error = e.message; } out.push({ id: 'chart ' + id, csv: CSV, r, error, text: '' }); }
  return out;
}
