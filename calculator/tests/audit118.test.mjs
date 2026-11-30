// Build .118: fixes from the audits of Predict, Charts and Maps, Edit data and Break down by groups.
// Reference values: Stata's mean / proportion [pw] formulas computed in R, and R's own output for the scripts.
// node --test calculator/tests/audit118.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + zlib.gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
class Base { props = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
globalThis.React = { createElement: (tag, props, ...children) => ({ tag, props: props || {}, children }), Fragment: 'fragment' };
globalThis.window = { innerWidth: 1440, addEventListener() {}, removeEventListener() {} };
globalThis.document = { documentElement: { style: { zoom: '' } }, querySelector: () => null, addEventListener() {} };
const Component = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);
async function make(csv, st = {}) {
  const b = Buffer.from(csv), raw = await E.parseCSV(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {});
  const c = new Component(); c._E = E; c._raw = raw; c._svgs = {}; c.flash = () => {}; c._logs = []; c.pushLog = function (d) { this.state.conLog = [...(this.state.conLog || []), this.tagSg ? this.tagSg(d) : d]; };
  c.state = { ...c.state, screen: 'work', fileName: 'x.csv', cols: raw.names.map((_, i) => E.profileCol(raw, i)), nRows: raw.n, autoScreen: false, genTags: {}, treat: {}, missingCodes: '', conLog: [], ...st };
  return c;
}
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' ' + a + ' vs ' + b);

// three groups, a weight, a labelled answer (seeded)
let seed = 3; const rnd = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
const rows = ['grupo,ans,y,yes,w']; for (let i = 0; i < 400; i++) { const g = ['Norte', 'Sur', 'Centro'][Math.floor(rnd() * 3)]; rows.push(g + ',' + (1 + Math.floor(rnd() * 5)) + ',' + (40 + 20 * rnd() + (g === 'Sur' ? 8 : 0) + (rnd() < 0.03 ? 60 : 0)).toFixed(2) + ',' + (rnd() < 0.3 + (g === 'Norte' ? 0.2 : 0) ? 1 : 0) + ',' + (5 + 300 * rnd()).toFixed(1)); }
const CH = rows.join('\n') + '\n';
const chart = async (id, cfg, st = {}) => { const c = await make(CH, { weightVar: 'w', tab: 'plots', ...st }); c._raw.vlabs = { ans: new Map([[1, 'Nada'], [2, 'Poco'], [3, 'Algo'], [4, 'Mucho'], [5, 'Muchísimo']]) }; c.state = { ...c.state, plotKind: id, csPages: { [id]: cfg } }; return c.cbBuild(id).models[0]; };

test('charts: weighted counts are totals of the weights; labelled answers keep their code order', async () => {
  const bar = await chart('bar', { x: 'grupo', stat: 'count' });
  near(bar.vals.reduce((t, v) => t + v[0].v, 0), 64324.5, 1e-6, 'sum of the weights');
  assert.deepEqual((await chart('stackcount', { x: 'grupo', y: 'ans', stat: 'percent' })).series, ['Nada', 'Poco', 'Algo', 'Mucho', 'Muchísimo']);
});

test('charts: weighted means and proportions with Stata’s [pw] intervals', async () => {
  const m = await chart('mean', { x: 'grupo', y: 'y' }), c = m.table.find(t => t[0] === 'Centro');
  near(c[2], 50.95586, 1e-5, 'mean'); near(c[3], 48.84290, 1e-5, 'lower'); near(c[4], 53.06882, 1e-5, 'upper');
  assert.match(m.note, /Stata.s mean \[pw\]/);
  const p = await chart('proportion', { x: 'grupo', y: 'yes' }), n = p.table.find(t => t[0] === 'Norte');
  near(n[2], 0.48807, 1e-5, 'share'); near(n[3], 0.39093, 1e-5, 'lower'); near(n[4], 0.58612, 1e-5, 'upper');
  const u = E.csSummary([1, 2, 3, 4, 10].map(y => ({ y, w: 1 })), null);
  near(u.se, Math.sqrt(12.5 / 5), 1e-12, 'unweighted: s / sqrt(n)');
});

test('box plots: whiskers end at the last data point inside 1.5 × IQR', async () => {
  const bx = await chart('gbox', { x: 'grupo', y: 'y' }), s = bx.groups.find(g => g.key === 'Sur');
  assert.equal(+s.wlo.toFixed(2), 48.01); assert.equal(+s.whi.toFixed(2), 67.58);
});

test('maps: one class per value when there are few values (0 and 1 differ)', () => {
  const br = E.mlBreaks([0, 1, 1, 0, 1], 'quantile', 5); assert.deepEqual(br, [0]);
  assert.deepEqual(E.mlBreaks([1, 2, 3, 2, 1, 3], 'quantile', 5), [1, 2]);
});

test('Predict: the subgroup applies; the null model is cross-validated; an all-rare variable is left out with a note', async () => {
  const c = await make(CH, { tab: 'predict' }); assert.ok(c.sgTab('predict'));
  const ids = []; for (let i = 0; i < 400; i++) ids.push('id' + i);
  const D = E.prDesign([{ name: 'id', kind: 'cat', a: ids }, { name: 'x', kind: 'num', a: Float64Array.from({ length: 400 }, (_, i) => i % 7) }], Int32Array.from({ length: 400 }, (_, i) => i));
  assert.deepEqual(D.skipped, [{ name: 'id', why: 'rare' }]); assert.equal(D.feats.length, 1);
  const y = Float64Array.from({ length: 400 }, (_, i) => (i % 7) > 3 ? 1 : 0), g = E.prRun(D, y, null, { binary: true, folds: 5, seed: 1, models: ['logit'], split: { kind: 'random', testShare: 0.2 } }); let r; while (!(r = g.next()).done);
  const nul = r.value.results.find(q => q.kind === 'null'); assert.ok(nul.cv && nul.cv.per.length === 5); near(nul.cv.mean, 0.5, 1e-12, 'a constant has AUC 0.5');
  const c2 = await make(CH, { tab: 'predict' }); assert.match(c2.prSplitCheck({ split: 'group', groupVar: '' }, { kind: 'binary', y: new Float64Array(400) }).err, /Pick the group variable/);
});

test('Predict: the R and Stata code follow the page (factors, the split, no weight as a predictor, no semicolons)', async () => {
  const c = await make(CH, { tab: 'predict', weightVar: 'w' });
  const P = { y: 'yes', preds: ['grupo', 'y'], useW: true, seed: 3, split: 'group', groupVar: 'grupo', hold: 'Sur', folds: 5, models: ['logit', 'lasso', 'tree'], trees: 200, share: 20 };
  const { R, ST } = c.prCodeLines(P, { kind: 'binary', ans: ['1'], drop: [] });
  const r = R.join('\n'), st = ST.join('\n');
  assert.match(r, /pool <- function/); assert.match(r, /test <- which\(with\(d, grupo == "Sur"\) %in% TRUE\)/); assert.match(r, /f <- reformulate\(c\("grupo", "y"\), "pr_y"\)/); assert.doesNotMatch(r, /reformulate\([^)]*"w"/);
  assert.match(st, /gen byte pr_test = grupo == "Sur"/); assert.match(st, /fvset base frequent pr_c_grupo/); assert.match(st, /selection\(cv, folds\(5\) serule\)/); assert.doesNotMatch(st, /;\s*$/m); assert.doesNotMatch(st, /inlist\(yes, \)/);
});

test('Undo: the undone change stays in the do-file and R script as a comment', async () => {
  const c = await make('a,b\n1,2\n3,4\n');
  c.snap('rename a'); c.state.conLog = [...c.state.conLog, { t: 'rename', from: 'a', to: 'z' }]; c.undo();
  const d = c.state.conLog[c.state.conLog.length - 1]; assert.ok(d.undone);
  assert.match(c.cmdText(d, 'stata'), /^\* undone: /); assert.match(c.cmdText(d, 'r'), /^# undone: /);
});

test('value labels reach R; label list takes label-set names; Stata conditions read in R', async () => {
  const c = await make('region,y\n1,2\n2,4\n');
  c._raw.vlabs = { region: new Map([[1, 'Norte'], [2, 'Sur']]) }; c._raw.vlabNames = { region: 'region_lb' };
  c.stataLog('label values region region_lb'); const d = c.state.conLog[c.state.conLog.length - 1];
  assert.equal(d.r, 'attr(df$region, "labels") <- c("Norte" = 1, "Sur" = 2)');
  c.runCmdLine = c.runCmdLine || (() => {}); await c.runCmdLine('label list region_lb');
  assert.match(String(c.state.conLog[c.state.conLog.length - 1].tbl || c.state.conLog[c.state.conLog.length - 1].res || ''), /region_lb:/);
  assert.equal(c.rIf('missing(x) & inlist(r, 1, 3)'), 'is.na(x) & (r %in% c(1, 3))');
  assert.equal(c.rIf('x == . | inrange(z, 2, 5)'), 'is.na(x) | (z >= 2 & z <= 5)');
  assert.equal(c.condExpr({ v: 'x', t: 'op', op: '!=', val: '.' }, 'r'), '!is.na(x)');
});
