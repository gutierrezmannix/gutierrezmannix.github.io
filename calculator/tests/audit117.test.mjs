// Build .117: fixes from the audits of Time series, One-way ANOVA / Chi-square and the cross-cutting script issues.
// Reference values come from R 4.3 (aov, oneway.test, TukeyHSD, chisq.test, fisher.test, lmtest::coeftest).
// node --test calculator/tests/audit117.test.mjs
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
  const c = new Component(); c._E = E; c._raw = raw; c._svgs = {}; c.flash = () => {}; c._logs = []; c.pushLog = d => c._logs.push(d);
  c.state = { ...c.state, screen: 'work', fileName: 'x.csv', cols: raw.names.map((_, i) => E.profileCol(raw, i)), nRows: raw.n, autoScreen: false, genTags: {}, treat: {}, missingCodes: '', ...st };
  return c;
}
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' ' + a + ' vs ' + b);

// the datasets (seeded)
let seed = 11; const rnd = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296), nrm = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
const an = ['grupo,y,w']; for (const [g, n, m] of [['Norte', 14, 5], ['Sur', 11, 6.2], ['Centro', 16, 5.4], ['Isla', 1, 9]]) for (let i = 0; i < n; i++) an.push(g + ',' + (m + nrm()).toFixed(3) + ',' + (0.4 + 1.8 * rnd()).toFixed(3));
const ctRows = ['y,x']; for (const [a, b, n] of [['si', 'A', 3], ['no', 'A', 9], ['si', 'B', 1], ['no', 'B', 14]]) for (let i = 0; i < n; i++) ctRows.push(a + ',' + b); for (let i = 0; i < 4; i++) ctRows.push('solo,');
const big = ['y,x']; for (let i = 0; i < 700; i++) big.push((rnd() < 0.45 ? 'si' : 'no') + ',g' + Math.floor(rnd() * 44));
const ANOVA = an.join('\n') + '\n', CT = ctRows.join('\n') + '\n', BIG = big.join('\n') + '\n';
const not = v => ({ v: 'grupo', t: 'op', op: '!=', val: v, cat: true });

test('ANOVA keeps a one-case group, as aov() and oneway do', async () => {
  const c = await make(ANOVA, { tab: 'two', twoMode: 'means', xVar: 'grupo', yVar: 'y' }), v = c.renderVals();
  const A = E.anova(c.twoLevels(c.memoView()['grp|grupo|y']));
  near(A.F, 4.411402, 1e-5, 'F'); assert.equal(A.df1, 3); assert.equal(A.df2, 38); near(A.p, 0.009310874, 1e-8, 'p');
  assert.match(v.testNote, /"Isla" has a single case: it counts in the F test/);
  assert.ok(v.groupRows.some(g => g.level === 'Isla' && g.sd === '—'));
  assert.match(c.meansRText({ t: 'anova', y: 'y', g: 'grupo' }), /factor\(grupo\)\s+3\s/);
});

test('weighted ANOVA: the page, Stata (oneway [aw]) and R (aov weights) agree', async () => {
  const c = await make(ANOVA, { tab: 'two', twoMode: 'means', xVar: 'grupo', yVar: 'y', weightVar: 'w' }); c.renderVals();
  near(E.anova(c.twoLevels(c.memoView()['grp|grupo|y'])).F, 5.319781, 1e-5, 'F');
  assert.match(c.meansStataText({ t: 'anova', y: 'y', g: 'grupo', w: 'w' }), /Between groups.*\s5\.32\s/);
  assert.match(c.meansRText({ t: 'anova', y: 'y', g: 'grupo', w: 'w' }), /\s5\.32\s/);
});

test('Welch ANOVA, Levene (median) and Tukey HSD match R', async () => {
  const c = await make(ANOVA, { tab: 'two', twoMode: 'means', xVar: 'grupo', yVar: 'y', flt: { on: true, ...not('Isla') } }), v = c.renderVals();
  assert.ok(v.hasMoreTests);
  const X = c.twoMore('grupo', 'y', c.twoLevels(c.memoView()['grp|grupo|y']));
  assert.match(X.rows[0].stat, /^F = 6\.18$/); assert.match(X.rows[0].df, /^2, 22\.37$/); near(X.rows[0].pv, 0.007277696, 1e-7);
  near(X.rows[1].pv, 0.1891208, 1e-6, 'Levene p');
  const sn = X.tukey.find(q => /Sur . Norte/.test(q.pair)); assert.equal(sn.diff, '1.420'); assert.equal(sn.p, '.007');
});

test('two groups with a weight: weighted regression with HC1 SEs, as coeftest(lm(weights), vcovHC "HC1")', async () => {
  const c = await make(ANOVA, { tab: 'two', twoMode: 'means', xVar: 'grupo', yVar: 'y', weightVar: 'w', flt: { on: true, ...not('Isla'), more: [not('Centro')] } }), v = c.renderVals();
  assert.equal(v.testTitle, 'WEIGHTED DIFFERENCE IN MEANS (ROBUST SE)');
  const L = c.twoLevels(c.memoView()['grp|grupo|y']), T = c.twoTest(L, c.wArr());
  near(T.t, 3.1663, 5e-4, 't'); assert.equal(T.df, 23); near(T.p, 0.004312, 5e-6, 'p'); near(T.diff, 1.42810, 5e-5, 'b');
  const d = c.descFor(); assert.equal(d.t, 'ttest', 'the subgroup leaves two groups, so the logged test is the two-group one');
  assert.match(c.meansRText(d), /factor\(grupo\)Sur\s+1\.42810\s+0\.45103\s+3\.1663/);
  assert.match(c.meansStataText(d), /Sur \|\s+1\.4281/);
});

test('chi-square: an empty row adds no df; a small 2 × 2 table reports Fisher’s exact test', async () => {
  const c = await make(CT, { tab: 'two', twoMode: 'ct', xVar: 'x', yVar: 'y' }), v = c.renderVals();
  const T = c.memoView()['ct|x|y'];
  assert.equal(T.chi.df, 1); assert.deepEqual(T.yL, ['no', 'si']);
  near(T.fisher, 0.2940171, 1e-6, 'Fisher');
  assert.ok(v.ctChiCells.some(x => x.k === 'FISHER EXACT P'));
  assert.match(v.ctChiNote, /REPORT FISHER/);
  c.state.dialect = 'r'; const d = c.descFor();
  assert.match(c.cmdText(d, 'stata'), /, column chi2 exact/);
  assert.match(c.cmdText(d, 'r'), /tb <- tb\[rowSums\(tb\) > 0, colSums\(tb\) > 0, drop = FALSE\][\s\S]*fisher\.test\(tb\)/);
});

test('chi-square uses the full table when the display is capped', async () => {
  const c = await make(BIG, { tab: 'two', twoMode: 'ct', xVar: 'x', yVar: 'y' }), v = c.renderVals();
  const T = c.memoView()['ct|x|y'];
  assert.equal(T.xL.length, 40); assert.equal(T.chi.df, 43); near(T.chi.stat, 29.75873, 1e-4, 'chi2'); near(T.chi.p, 0.9374999, 1e-6, 'p');
  assert.match(v.ctChiNote, /LARGEST 40 OF 44 COLUMNS; THE TEST USES THE FULL 2 × 44 TABLE/);
});

test('R script: missing-value codes become NA in every numeric column', async () => {
  const src = fs.readFileSync(new URL('../src/console-page.js', import.meta.url), 'utf8');
  assert.match(src, /df\[\] <- lapply\(df, function\(x\) if \(is\.numeric\(x\)\) replace\(x, x %in% c\(/);
});

test('a svyset weight comes back after a print-only command, and is set aside for one that fills a tab', async () => {
  const c = await make(ANOVA, { tab: 'two', weightVar: 'w' }); c._svysetW = 'w'; c.runCmdLine = () => {};
  assert.equal(c.cqSvyScope('summarize y'), true); assert.equal(c.state.weightVar, 'w');
  assert.equal(c.cqSvyScope('regress y grupo'), true); assert.equal(c.state.weightVar, ''); assert.equal(c._svyAside.prev, 'w');
});

test('time series: the added variables are written as Stata and R commands, with the dates of the fitted model', async () => {
  let csv = 'when,state,y\n'; for (const s of ['A', 'B', 'C']) for (let k = 0; k < 24; k++) csv += (2014 + Math.floor(k / 12)) + '-' + String(k % 12 + 1).padStart(2, '0') + ',' + s + ',' + (k * 1.5 + s.charCodeAt(0) + Math.cos(k)).toFixed(2) + '\n';
  const c = await make(csv, { tab: 'ts', tsT: 'when', tsY: 'y', tsU: 'state', tsSel: ['A', 'B'], tsEv: '2014-06', tsEvU: { B: 'Sep 2014' }, tsRan: true, dialect: 'stata', tsAdd: { post: true, since: true, lag: true } });
  const v = c.renderVals(); v.tsCreate();
  const lg = c._logs.find(l => l.t === 'tsvars');
  assert.match(lg.stata, /replace gmts_event = 653 if state == "A"\nreplace gmts_event = 656 if state == "B"/);
  assert.match(lg.stata, /bysort state \(gmts_time\): gen double L1_y = y\[_n-1\] if gmts_time - gmts_time\[_n-1\] == 1 & !missing\(state\)/);
  assert.match(lg.r, /df\$gmts_time <- gmts_read\(df\$when\)/);
  assert.match(lg.r, /ok <- which\(k\[i\] == k\[j\] & df\$gmts_time\[i\] - df\$gmts_time\[j\] == 1\)/);
  const post = Array.from(c._raw.cols[c._raw.names.indexOf('event_post')].a);
  assert.deepEqual(post.slice(24, 34), [0, 0, 0, 0, 0, 0, 0, 0, 1, 1], 'B switches on in September 2014');
  assert.ok(post.slice(48).every(Number.isNaN), 'C is not selected, so it has no event');
});

test('time series: Run records the settings it fitted; the console entry is dropped when they change', async () => {
  let csv = 'year,y\n'; for (let t = 1990; t <= 2015; t++) csv += t + ',' + (10 + 0.3 * (t - 1990) + (t >= 2003 ? 2 : 0) + Math.sin(t)).toFixed(3) + '\n';
  const c = await make(csv, { tab: 'ts', tsT: 'year', tsY: 'y', tsEv: '2003' }); c.renderVals(); c.tsRunNow();
  assert.ok(c.state.tsRan && c.state.tsRanSig); assert.ok(!('sig' in c._logs[0]));
  c.renderVals(); assert.ok(c.descFor());
  c.state.tsEv = '2005'; c._memo = {}; c.renderVals(); assert.equal(c.descFor(), null);
});
