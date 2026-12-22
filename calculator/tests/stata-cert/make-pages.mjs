// Build .153: node calculator/tests/stata-cert/make-pages.mjs
// Writes part5-pages.json: the Stata code every live Tests ▾ page and every chart type logs, on made-up data, with each
// option at each of its values, a predictor with groups, a subgroup and a labelled number as the group. Stata runs each
// as a do-file of its own (make-pack.mjs --part5) and compare.mjs runs it in the calculator's console. The file is kept,
// so a run of Stata can still be compared after a page changes. Also writes data/gm26_pages.csv and gm26_pages_mi.csv
// (30 made-up subjects × 5 periods; the second with some cells blank): nothing real.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as V from '../validation/runner.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
function synth() {
  let s = 12345; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, nrm = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const rows = []; let t = 0;
  for (let id = 1; id <= 30; id++) for (let time = 1; time <= 5; time++) {
    t++; const x1 = +(nrm() * 2 + 5).toFixed(3), x2 = +(nrm() + time * 0.3).toFixed(3), grp = ['A', 'B', 'C'][id % 3], grp2 = id % 2 ? 'ctl' : 'trt', u = nrm() * 0.5 + (id % 5) * 0.2;
    const y = +(2 + 0.8 * x1 - 0.5 * x2 + (grp === 'B' ? 1 : grp === 'C' ? 2 : 0) + u + nrm()).toFixed(3), y2 = +(y + 0.4 + nrm() * 0.7).toFixed(3), p = 1 / (1 + Math.exp(-(-3 + 0.5 * x1 - 0.3 * x2)));
    const bin = r() < p ? 1 : 0, bin2 = r() < (bin ? 0.7 : 0.3) ? 1 : 0, lam = Math.exp(-0.5 + 0.2 * x1 - 0.1 * x2); let cnt = 0, L = Math.exp(-lam), P = r(); while (P > L) { cnt++; P *= r(); } if (r() < 0.25) cnt = 0;
    const ord = Math.min(4, Math.max(1, Math.round(y / 3))), dur = +(-Math.log(r() + 1e-9) * Math.exp(0.5 - 0.1 * x1) * 10 + 0.1).toFixed(3), event = r() < 0.75 ? 1 : 0, w = +(0.5 + r() * 2).toFixed(3), f = nrm(), item = k => +(3 + f * (0.6 + 0.1 * k) + nrm() * 0.6).toFixed(2);
    rows.push([id, time, t, y, y2, x1, x2, grp, grp2, bin, bin2, cnt, ord, dur, event, w, id, (id % 4) + 1, item(1), item(2), item(3), item(4), +p.toFixed(4), (id % 3) + 1]);
  }
  return 'id,time,t,y,y2,x1,x2,grp,grp2,bin,bin2,cnt,ord,dur,event,w,psu,strata,item1,item2,item3,item4,prob,gnum\n' + rows.map(z => z.join(',')).join('\n') + '\n';
}
const CSV = synth(), MI = (() => { const L0 = CSV.trim().split('\n'), H = L0[0].split(','), bl = (r, nm) => { r[H.indexOf(nm)] = ''; }; return [L0[0], ...L0.slice(1).map((l, i) => { const r = l.split(','); if (i % 13 === 4) bl(r, 'y'); if (i % 11 === 2) bl(r, 'x1'); return r.join(','); })].join('\n') + '\n'; })();
fs.writeFileSync(path.join(HERE, 'data', 'gm26_pages.csv'), CSV); fs.writeFileSync(path.join(HERE, 'data', 'gm26_pages_mi.csv'), MI);
const fresh = async mi => V.open(Buffer.from(mi ? MI : CSV), mi ? 'gm26_pages_mi.csv' : 'gm26_pages.csv');

function roles(info) {
  const id = info.id, f = {}, has = (...a) => a.includes(id);
  for (const k of info.inputs) {
    const v = { y: has('prop1', 'binomial', 'prop2', 'probit', 'mcnemar', 'mcnemar_exact', 'classification', 'glmm') ? 'bin' : has('negbin', 'hurdle', 'zeroinfl') ? 'cnt' : id === 'multinomial' ? 'grp' : 'y',
      y2: has('mcnemar', 'mcnemar_exact') ? 'bin2' : 'y2', group: has('mannwhitney', 'prop2', 'permutation', 'survey_test', 'fisher') ? 'grp2' : has('friedman', 'repeated') ? 'time' : 'grp', group2: 'bin2', subject: id === 'long' ? 't' : 'id',
      time: has('km', 'cox', 'survreg') ? 'dur' : 'time', event: 'event', predictors: ['x1', 'x2'], factors: ['grp', 'grp2'], covariates: ['x1'],
      variables: has('pca', 'efa') ? ['item1', 'item2', 'item3', 'item4'] : id === 'survey_desc' ? ['y'] : id === 'long' ? ['item1', 'item2', 'item3'] : ['x1', 'x2', 'y'], weight: 'w', keys: ['id'], probability: 'prob' }[k];
    f[k] = Array.isArray(v) ? v : [v];
  }
  return f;
}
const BASE = { summary_t1: { n1: 25, mean1: 10.2, sd1: 3.1, null: 9 }, summary_t2: { n1: 25, mean1: 10.2, sd1: 3.1, n2: 30, mean2: 8.7, sd2: 2.5 }, summary_tp: { pairs: 20, meanDifference: 1.3, sdDifference: 2.2, null: 0 }, bootstrap: { repetitions: 200 }, permutation: { repetitions: 499 }, contrasts: { contrasts: '1 -0.5 -0.5\n0 1 -1' }, impute: { imputations: 5 } };
const each = (k, vs, more) => vs.map(v => ({ [k]: v, ...more }));
// the option values each page is tried with, besides its defaults
const VARY = {
  prop1: [{ null: 0.3 }], binomial: [{ null: 0.3 }], gof: [{ expected: '0.2, 0.3, 0.5' }], factorial: [{ ss: 'III' }, { interactions: false }], ancova: [{ ss: 'III' }, { interactions: true }], dunnett: [{ reference: 'B' }],
  contrasts: each('adjust', ['bonferroni', 'BH', 'BY', 'hochberg', 'hommel', 'none']), pairwise: [...each('adjust', ['bonferroni', 'BH', 'BY', 'hochberg', 'hommel', 'none']), { rank: true }, { rank: true, adjust: 'BH' }],
  hurdle: [{ countFamily: 'poisson' }], zeroinfl: [{ countFamily: 'poisson' }], quantile: [{ tau: 0.25 }], spline: [{ df: 3 }, { df: 5 }], mixed: [{ reml: false }, { randomSlope: 'x1' }], glmm: [{ family: 'poisson', __f: { y: ['cnt'] } }],
  panel_fe: each('effects', ['time', 'twoways']), panel_re: each('effects', ['twoways']), survreg: each('distribution', ['exponential', 'lognormal', 'loglogistic']), pca: [{ standardize: false }],
  efa: [...each('rotation', ['varimax', 'promax', 'none']), ...each('factorMethod', ['ml', 'pa']), { nfactors: 1 }], bootstrap: each('statistic', ['median', 'sd'], { repetitions: 200 }),
  power_t: [...each('design', ['one.sample', 'paired']), { sample: 50 }, { sample: 50, design: 'one.sample' }], power_prop: [{ sample: 100 }, { design: 'one.sample' }, { design: 'one.sample', sample: 100 }], power_corr: [{ sample: 50 }], power_anova: [{ sample: 30 }, { groups: 4 }],
  precision: [{ target: 'mean' }, { population: 10000, designEffect: 1.5, responseRate: 0.6 }], survey_desc: [{ surveyStat: 'total' }], survey_test: [{ surveyTest: 'categorical', __f: { y: ['bin'] } }], impute: [{ family: 'binomial', imputations: 5, __f: { y: ['bin'] } }],
  ridge: [{ family: 'binomial', __f: { y: ['bin'] } }], lasso: [{ family: 'binomial', __f: { y: ['bin'] } }], elastic: [{ family: 'binomial', __f: { y: ['bin'] } }], classification: [{ threshold: 0.3 }], kmeans: [{ standardize: false }, { clusters: 4 }],
  hierarchical: [...each('linkage', ['complete', 'average', 'single']), { standardize: false }] };
const FACTOR = ['multinomial', 'probit', 'negbin', 'hurdle', 'zeroinfl', 'robustreg', 'quantile', 'spline', 'mixed', 'glmm', 'panel_fe', 'panel_re', 'cox', 'survreg'], GROUPS = ['kruskal', 'welch_anova', 'tukey', 'gameshowell', 'dunnett', 'contrasts', 'pairwise', 'ancova', 'gof'], SUBSET = ['mannwhitney', 'kruskal', 'friedman', 'welch_anova', 'gameshowell', 'pairwise', 'contrasts', 'classification', 'hurdle', 'spline', 'robustreg', 'factorial', 'mixed', 'lasso', 'probit', 'repeated'];
const RANDOM = new Set(['bootstrap', 'permutation', 'impute', 'ridge', 'lasso', 'elastic', 'kmeans']);   // Stata draws its own numbers

const out = [], skipped = [], c0 = await fresh(), cat = c0.asCatalog(), retired = new Set(c0.asRetired());
for (const info of cat) { if (retired.has(info.id)) continue;
  const id = info.id, runs = [['', {}, {}, null], ...(VARY[id] || []).map(({ __f, ...o }) => [Object.entries(o).map(([k, v]) => k + '=' + String(v).replace(/\s+/g, ' ')).join(' '), o, __f || {}, null])];
  if (FACTOR.includes(id)) runs.push(['a predictor with groups', {}, { predictors: ['x1', id === 'multinomial' ? 'grp2' : 'grp'] }, null]); if (GROUPS.includes(id)) runs.push(['numeric groups', {}, { group: ['gnum'] }, null]); if (SUBSET.includes(id)) runs.push(['subgroup x1 >= 4', {}, {}, [{ v: 'x1', op: '>=', val: '4' }]]);
  const seen = new Set(), steps = [];
  for (const [name, o, f, sub] of runs) {
    const c = await fresh(id === 'impute'); if (sub) c.setState({ subg: { all: sub } }); c.asOpen(id); c.asSet({ fields: { ...roles(info), ...f } }); const op = { ...(BASE[id] || {}), ...o }; if (Object.keys(op).length) c.asSet({ options: op }); if (id === 'merge' || id === 'append') c.asSet({ other: 'id,z\n1,5\n2,6\n' });
    let st = ''; try { st = String(c.asCmdIf(info, c.asPacket(info, c.state.analysisPages[id])).stata || ''); } catch (e) { skipped.push(id + ' ' + name + ': ' + e.message); continue; }
    if (!st.split('\n').some(l => l.trim() && !/^\s*\*/.test(l))) { skipped.push(id + ' ' + name + ': only a comment'); continue; } if (/xtabond2|merge |append /.test(st)) { skipped.push(id + ' ' + name + ': another file or an SSC command'); continue; }
    if (seen.has(st)) continue; seen.add(st); steps.push({ name: name || 'as it opens', do: st });
  }
  steps.forEach((x, k) => out.push({ id: 'P-' + id + (k ? '-' + k : ''), area: 'part5', data: id === 'impute' ? 'gm26_pages_mi.csv' : 'gm26_pages.csv', note: 'Tests ▾ ' + info.title + ' (' + x.name + ')', ...(RANDOM.has(id) ? { random: true } : {}), commands: [{ do: x.do }] }));
}
const CH = { bar: [{ x: 'grp' }, { x: 'grp', stat: 'percent' }, { x: 'grp', y: 'y', stat: 'mean' }], groupbar: [{ x: 'grp', y: 'grp2' }], stackcount: [{ x: 'grp', y: 'grp2' }], stack: [{ x: 'grp', y: 'grp2' }], likert: [{ y: 'ord', x: 'grp2' }], pie: [{ x: 'grp' }], donut: [{ x: 'grp' }], hist: [{ x: 'y' }], density: [{ x: 'y' }], box: [{ x: 'y', y: 'y' }], gbox: [{ x: 'grp', y: 'y' }],
  scatterplain: [{ x: 'x1', y: 'y' }], scatter: [{ x: 'x1', y: 'y' }], smooth: [{ x: 'x1', y: 'y' }], matrix: [{ vars: ['y', 'x1', 'x2'] }], mean: [{ x: 'grp', y: 'y' }], proportion: [{ x: 'grp', y: 'bin' }], survival: [{ x: 'dur', y: 'event', group: 'grp2' }], dot: [{ x: 'grp' }], paired: [{ x: 'y', y: 'y2' }], slope: [{ x: 'grp', lo: 'y', y: 'y2' }], dumbbell: [{ x: 'grp', lo: 'y', y: 'y2' }],
  qnorm: [{ x: 'y' }], pnorm: [{ x: 'y' }], ac: [{ x: 'y' }], pac: [{ x: 'y', yw: true }], line: [{ x: 't', y: 'y', group: 'grp' }], area: [{ x: 't', y: 'y' }], panel: [{ x: 'time', y: 'y', group: 'id' }] };
{ const c = await fresh(); c.state = { ...c.state, tsT: 't', tsU: '' }; for (const [id, L] of Object.entries(CH)) L.forEach((cfg, k) => { let st; try { st = c.cpChartCmd(id, cfg).stata; } catch (e) { skipped.push('chart ' + id + ': ' + e.message); return; } out.push({ id: 'G-' + id + (k ? '-' + k : ''), area: 'part5', data: 'gm26_pages.csv', note: 'Charts: ' + id + ' ' + JSON.stringify(cfg), commands: [{ do: st }] }); }); }
fs.writeFileSync(path.join(HERE, 'part5-pages.json'), JSON.stringify(out, null, 1) + '\n');
console.log('part5-pages.json: ' + out.length + ' cases'); console.log('left out: ' + skipped.join(' · ')); process.exit(0);
