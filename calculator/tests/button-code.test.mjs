// Build .142: every button's Stata code, end to end. For each Tests ▾ page (on made-up data) and each chart type:
// the Stata command the page logs is typed into the console's do-file runner, line by line, and
//   - a page marked 'runs' must run without an error, and the numbers listed in AGREE must appear in the console's
//     output (the same estimates as the page; differences the logged comment explains are not checked);
//   - a page marked with a pattern is a known gap: the console must still refuse it with that message — when a gap is
//     closed, this test fails until the entry (and CONSOLE-COVERAGE.md) is updated;
//   - a page marked 'comment' logs only a comment (no Stata command exists for it yet, or none at all).
// CONSOLE-COVERAGE.md is the list this test keeps honest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
class Base { props = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
globalThis.React = { createElement: (tag, props, ...children) => ({ tag, props, children }) }; globalThis.window = { innerWidth: 1440, addEventListener() {}, removeEventListener() {} }; globalThis.requestAnimationFrame = f => setTimeout(f, 0); globalThis.document = { documentElement: { style: { zoom: '' } }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, removeEventListener() {} };
const C = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);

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
async function fresh(csv = CSV) {
  const b = Buffer.from(csv), raw = await E.parseCSV(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {}), c = new C();
  c._E = E; c._raw = raw; c.jumpArm = () => {}; c.scrollToLabel = () => {}; c.flash = () => {}; c.notePush = () => {};
  c.state = { ...c.state, screen: 'work', nRows: raw.n, cols: raw.names.map((_, i) => E.profileCol(raw, i)), autoScreen: false, tab: 'one', conLog: [], cpErrs: [], cpOpen: true };
  return c;
}
async function runDo(text, csv) {
  const c = await fresh(csv); c.cpRunMany(text); const t0 = Date.now();
  // build .152: regress, logit and tabulate typed in the console are worked out by their page, which prints when it is drawn
  for (const k of ['afterUpdateUI', 'autoSchedule', 'noteWatch', 'cpWatchSettings']) c[k] = () => {};
  const draw = () => { if (['reg', 'two', 'one'].includes(c.state.tab)) { c.renderVals(); c.componentDidUpdate(); } };
  await new Promise(res => { const tick = () => { draw(); if (!c._cpBatch || Date.now() - t0 > 120000) return res(); setTimeout(tick, 40); }; setTimeout(tick, 40); });
  await new Promise(r => setTimeout(r, 250)); draw();
  return { errs: (c.state.cpErrs || []).filter(e => e.kind === 'err' && e.msg && !/^end of do-file/.test(e.msg)), text: c.state.conLog.map(d => { try { return c.conTable(d, 'stata') || d.tbl || d.res || ''; } catch (e) { return d.tbl || ''; } }).join('\n') };
}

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

// what each page's logged Stata does in the console today
const R = 'runs', CM = 'comment';
const EXPECT = {
  summary_t1: R, summary_t2: R, summary_tp: R,
  prop1: R, prop2: R, binomial: R, gof: R, fisher: R, mcnemar: R, mcnemar_exact: R,
  mannwhitney: R, signedrank: R, kruskal: R, friedman: R,   // build .151: gof, friedman, welch_anova, gameshowell, pairwise
  welch_anova: R, factorial: R, ancova: R, repeated: R, tukey: R, gameshowell: R, dunnett: R, contrasts: R, pairwise: R,
  multinomial: R, probit: R, negbin: R, hurdle: R, zeroinfl: R, robustreg: R, quantile: R, spline: R, gam: CM,   // build .152: contrasts, hurdle, robustreg, spline, classification; gam and tree have no Stata command
  mixed: R, glmm: R, panel_fe: R, panel_re: R, panel_dynamic: /command xtabond2 is unrecognized/,
  decompose: CM, naive: CM, snaive: CM, drift: CM, ets: CM, arima: CM, sarima: CM, tsreg: CM, ardl: CM, var: CM, vecm: CM, breaks: CM, countts: CM,
  km: R, cox: R, survreg: R, pca: R, efa: R,
  bootstrap: R, permutation: R, power_t: R, power_prop: R, power_corr: R, power_anova: R, precision: R,   // build .150: power, ciwidth
  survey_desc: R, survey_test: R, impute: R, missing: R,
  ridge: R, lasso: R, elastic: R, tree: CM, classification: R, kmeans: R, hierarchical: R,
  merge: /cannot open other files/, append: /cannot open other files/, long: R, wide: R, duplicates: R,   // build .145
};
// the page's numbers the console must print too (value, significant digits compared)
const col = (res, title, name) => { const t = (res.tables || []).find(x => x.title === title); if (!t) return []; const j = t.columns.indexOf(name); return t.rows.map(r => r[j]).filter(v => typeof v === 'number'); };
const pq = (res, name) => { const t = (res.tables || []).find(x => x.title === 'Power and sample size'), row = t && t.rows.find(x => x[0] === name); return row ? row[1] : NaN; };
const AGREE = {
  prop1: r => col(r, 'Estimates', 'Value').map(v => [v, 4]), binomial: r => col(r, 'Estimates', 'Value').map(v => [v, 4]), prop2: r => col(r, 'Sample proportions', 'Proportion').map(v => [v, 4]),
  fisher: r => col(r, 'Test', 'P').map(v => [v, 3]), mcnemar_exact: r => col(r, 'Exact McNemar test', 'P.exact').map(v => [v, 4]), kruskal: r => col(r, 'Test', 'Statistic').map(v => [v, 4]),
  tukey: r => col(r, 'Tukey simultaneous comparisons', 'diff').map(v => [v, 5]), dunnett: r => col(r, 'Dunnett simultaneous intervals', 'Estimate').map(v => [v, 5]),
  multinomial: r => col(r, 'Multinomial coefficients', 'Estimate').map(v => [v, 4]), probit: r => col(r, 'Coefficients', 'Estimate').map(v => [v, 4]), negbin: r => col(r, 'Coefficients', 'Estimate').map(v => [v, 4]),
  quantile: r => col(r, 'Quantile coefficients', 'Value').map(v => [v, 4]), mixed: r => col(r, 'Stata mixed', 'b').map(v => [v, 4]), glmm: r => col(r, 'Coefficients', 'Estimate').map(v => [v, 3]),
  panel_fe: r => col(r, 'Panel-clustered inference', 'Estimate').map(v => [v, 4]), km: r => col(r, 'Survival table', 'Survival').slice(0, 5).map(v => [v, 4]), cox: r => col(r, 'Hazard ratios', 'exp(coef)').map(v => [v, 4]),
  survreg: r => col(r, 'Coefficients', 'Value').map(v => [v, 4]), pca: r => col(r, 'Component loadings', 'PC1').map(v => [Math.abs(v), 4]), bootstrap: r => [...col(r, 'Bootstrap estimate', 'Estimate'), ...col(r, 'Bootstrap estimate', 'Bootstrap.SE')].map(v => [v, 4]),
  survey_desc: r => [...col(r, 'Design-based estimates', 'Estimate'), ...col(r, 'Design-based estimates', 'SE')].map(v => [v, 4]), factorial: r => col(r, 'Joint effect tests', 'F value').map(v => [v, 2]),   // anova prints F with 2 decimals
  // build .151: worked out from ttest, ranks, collapse and the distribution functions
  gof: r => [...col(r, 'Test', 'Statistic').map(v => [v, 6]), ...col(r, 'Counts', 'Expected').map(v => [v, 3])], friedman: r => [...col(r, 'Test', 'Statistic').map(v => [v, 4]), ...col(r, 'Test', 'P').map(v => [v, 4])],
  welch_anova: r => [...col(r, 'Test', 'Statistic').map(v => [v, 5]), ...col(r, 'Test', 'P').map(v => [v, 2]), ...r.tables.find(t => t.title === 'Test').rows.map(q => [Number(String(q[1]).split(',')[1]), 5])],
  gameshowell: r => ['Difference', 'DF', 'P.adjusted', 'Lower', 'Upper'].flatMap(k => col(r, 'Games–Howell simultaneous comparisons', k).map(v => [v, k === 'P.adjusted' ? 2 : 4])),
  pairwise: r => r.tables.find(t => t.title === 'Adjusted pairwise p-values').rows.flat().filter(v => typeof v === 'number').map(v => [v, v < 1e-3 ? 4 : 6]),   // build .154: list shows a double in %10.0g, as Stata: .00389086, 2.264e-06
  // build .152: lincom, tnbreg, mkspline, roctab, brier, and Huber's weights by repeated regress
  contrasts: r => ['Estimate', 'SE', 'P.adjusted'].flatMap(k => col(r, 'Planned contrasts', k).map(v => [v, 5])),
  classification: r => [...col(r, 'Classification performance', 'Value').map(v => [v, 4]), ...r.tables.find(t => t.title === 'Confusion matrix').rows.flat().filter(v => typeof v === 'number').map(v => [v, 3])],
  hurdle: r => [...col(r, 'count component', 'Estimate').slice(0, 3), ...col(r, 'count component', 'Std. Error').slice(0, 3), ...col(r, 'zero component', 'Estimate'), ...col(r, 'zero component', 'Std. Error')].map(v => [v, 4]),
  spline: r => [[col(r, 'Analysis of variance', 'F value').at(-1), 3], [r.tables.find(t => t.title === 'Analysis of variance').rows.at(-1)[2], 6]],   // the page's table is sequential, so the last F only
  robustreg: r => [...col(r, 'Coefficients', 'Value').map(v => [v, 4]), ...col(r, 'Coefficients', 'Std. Error').map(v => [v, 3])],   // R's rlm stops a little earlier (accuracy 1e-4)
  // build .147: the pages that ran on the Tests engine only
  repeated: r => [...col(r, 'Repeated-measures ANOVA', 'F value').map(v => [v, 2]), ...['GG eps', 'HF eps', 'Pr(>F)', 'Pr(>F[GG])'].flatMap(k => col(r, 'Repeated-measures ANOVA', k)).map(v => [v, 3])],
  zeroinfl: r => [...col(r, 'count component', 'Estimate').slice(0, 3), ...col(r, 'zero component', 'Estimate')].map(v => [v, 3]),   // no overdispersion here: R stops at theta = e^11.9, Stata goes on towards the Poisson limit
  panel_re: r => col(r, 'Panel-clustered inference', 'Estimate').map(v => [v, 4]),
  impute: r => [...col(r, 'Rubin-pooled estimates', 'estimate'), ...col(r, 'Rubin-pooled estimates', 'std.error')].map(v => [v, 4]),   // each coefficient's df only with dftable in Stata
  hierarchical: r => { const k = col(r, 'Cluster membership', 'Cluster'), n = new Map(); k.forEach(v => n.set(v, (n.get(v) || 0) + 1)); return [...n.values()].map(v => [v, 3]); },
  // build .150: Stata's N per group is the page's n rounded up; at a given n, Stata's t and F powers are the page's, and for
  // proportions and correlations (other tests in Stata) the logged display line reproduces the page's power
  power_t: r => [[Math.ceil(pq(r, 'n') - 1e-9), 3]], power_anova: r => [[pq(r, 'power'), 4]], power_prop: r => [[pq(r, 'power'), 6]], power_corr: r => [[pq(r, 'power'), 6]],
  precision: r => [...col(r, 'Precision planning', 'Completed'), ...col(r, 'Precision planning', 'Invitations')].map(v => [v, 3]),
  ...Object.fromEntries(['ridge', 'lasso', 'elastic'].map(id => [id, r => [...col(r, 'Penalty selection', 'Lambda.1se'), ...col(r, 'Penalized coefficients at lambda.1se', 's1').filter(v => v !== 0), ...col(r, 'Holdout evaluation', 'RMSE').map(v => v * v)].map(v => [v, 4])])),
};
const sig = (v, k) => Number(Number(v).toPrecision(k));
// a printed number within 0.6 of a unit in the k-th significant digit of the page's value (so rounding at a boundary,
// -.071015 for -0.0710151, still counts)
const present = (text, v, k) => { const a = Math.abs(v), tol = a ? 0.6 * Math.pow(10, Math.floor(Math.log10(a)) - k + 1) : 1e-12;
  return (String(text).match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []).some(x => { const n = Math.abs(Number(x)); return Number.isFinite(n) && n !== 0 && Math.abs(n - a) <= tol; }); };

test('every Tests ▾ page: its logged Stata runs in the console (or is a listed gap), with the page\'s numbers', { timeout: 900000 }, async () => {
  const c0 = await fresh(), cat = c0.asCatalog(), problems = [];
  assert.deepEqual(cat.map(i => i.id).sort(), Object.keys(EXPECT).sort(), 'every page has an expectation');
  // the console waits on timers between lines, so the pages run eight at a time
  const one = async info => {
    const csv = info.id === 'impute' ? CSV_MI : CSV, c = await fresh(csv); c.asOpen(info.id); c.asSet({ fields: roles(info) }); if (OPTS[info.id]) c.asSet({ options: OPTS[info.id] });
    if (info.id === 'merge' || info.id === 'append') c.asSet({ other: 'id,z\n1,5\n2,6\n' });
    if (info.id === 'tsreg') c.asSet({ tsFuture: { x1: Array(12).fill(5), x2: Array(12).fill(1) } });   // the predictors' future values the forecast needs
    let pk; try { pk = c.asPacket(info, c.state.analysisPages[info.id]); } catch (e) { problems.push(info.id + ': the page could not be set up (' + e.message + ')'); return; }
    const cmd = c.asCmdIf(info, pk), stata = String(cmd.stata || ''), real = stata.split('\n').filter(l => l.trim() && !/^\s*\*/.test(l));
    const want = EXPECT[info.id];
    if (want === CM) { if (real.length) problems.push(info.id + ': now logs Stata code (' + real[0] + ') — update EXPECT and CONSOLE-COVERAGE.md'); return; }
    if (!real.length) { problems.push(info.id + ': logs only a comment, expected ' + want); return; }
    const r = await runDo(stata, csv);
    if (want instanceof RegExp) { if (!r.errs.some(e => want.test(e.msg))) problems.push(info.id + ': expected the console to refuse it (' + want + '), got ' + (r.errs.length ? r.errs[0].msg.slice(0, 120) : 'no error') + ' — a gap closed? update EXPECT and CONSOLE-COVERAGE.md'); return; }
    if (r.errs.length) { problems.push(info.id + ': ' + r.errs[0].cmd + ' → ' + r.errs[0].msg.slice(0, 160)); return; }
    if (AGREE[info.id]) { let res = null; try { res = E.gmRun(pk); } catch (e) { res = null; } if (res && !res.error) for (const [v, k] of AGREE[info.id](res)) if (!present(r.text, v, k)) problems.push(info.id + ': the page\'s ' + sig(v, k) + ' is not in the console output'); }
  };
  const queue = cat.slice(); await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await one(queue.shift()); }));
  problems.sort();
  assert.deepEqual(problems, []);
});

test('every chart type: its Print-in-console Stata runs in the console (or is a listed gap)', { timeout: 300000 }, async () => {
  const CH = {
    bar: [{ x: 'grp' }, R], groupbar: [{ x: 'grp', y: 'grp2' }, R], stackcount: [{ x: 'grp', y: 'grp2' }, R], stack: [{ x: 'grp', y: 'grp2' }, R], likert: [{ y: 'ord', x: 'grp2' }, R], pie: [{ x: 'grp' }, R], donut: [{ x: 'grp' }, R],
    hist: [{ x: 'y' }, R], density: [{ x: 'y' }, R], box: [{ x: 'y', y: 'y' }, R], gbox: [{ x: 'grp', y: 'y' }, R], scatterplain: [{ x: 'x1', y: 'y' }, R], scatter: [{ x: 'x1', y: 'y' }, R], smooth: [{ x: 'x1', y: 'y' }, R], matrix: [{ vars: ['y', 'x1', 'x2'] }, R],
    mean: [{ x: 'grp', y: 'y' }, R], proportion: [{ x: 'grp', y: 'bin' }, R], survival: [{ x: 'dur', y: 'event', group: 'grp2' }, R],
    dot: [{ x: 'grp' }, R], paired: [{ x: 'y', y: 'y2' }, R], slope: [{ x: 'grp', lo: 'y', y: 'y2' }, R], dumbbell: [{ x: 'grp', lo: 'y', y: 'y2' }, R],   // build .146: graph dot, pcspike
    qnorm: [{ x: 'y' }, R], pnorm: [{ x: 'y' }, R], ac: [{ x: 'y' }, R], pac: [{ x: 'y', yw: true }, R],   // build .146 (ac and pac on the data tsset by t)
    line: [{ x: 't', y: 'y', group: 'grp' }, R], area: [{ x: 't', y: 'y' }, R], panel: [{ x: 'time', y: 'y', group: 'id' }, R],   // build .145: preserve, collapse, restore
    violin: [{ x: 'grp', y: 'y' }, /command vioplot is unrecognized/], hexbin: [{ x: 'x1', y: 'y' }, /command hexplot is unrecognized/], corrmap: [{ vars: ['y', 'x1', 'x2'] }, /command matrix is unrecognized/],
    heatmap: [{ x: 'grp', group: 'grp2', y: 'y' }, /command heatplot is unrecognized/],
  };
  const c = await fresh(), problems = []; c.state = { ...c.state, tsT: 't', tsU: '' };
  const one = async ([id, [cfg, want]]) => {
    let k; try { k = c.cpChartCmd(id, cfg); } catch (e) { problems.push(id + ': ' + e.message); return; }
    const r = await runDo(k.stata);
    if (want instanceof RegExp) { if (!r.errs.some(e => want.test(e.msg))) problems.push(id + ': expected the gap ' + want + ', got ' + (r.errs[0] ? r.errs[0].msg.slice(0, 100) : 'no error') + ' — update the test and CONSOLE-COVERAGE.md'); }
    else if (r.errs.length) problems.push(id + ': ' + r.errs[0].cmd + ' → ' + r.errs[0].msg.slice(0, 140));
  };
  const queue = Object.entries(CH); await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await one(queue.shift()); }));
  problems.sort();
  assert.deepEqual(problems, []);
});
