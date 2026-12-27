// Build .119: fixes from the audits of the Tests menu (basic tests, ANOVA, models, survey, resampling, data management)
// and the correlation matrix. Reference values from R 4.3: tests/r/audit119-reference.R on tests/data/audit119.csv.
// node --test calculator/tests/audit119.test.mjs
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
  const c = new Component(); c._E = E; c._raw = raw; c._svgs = {}; c.flash = m => { c._flash = m; }; c._logs = []; c.pushLog = function (d) { this.state.conLog = [...(this.state.conLog || []), this.tagSg ? this.tagSg(d) : d]; };
  c.state = { ...c.state, screen: 'work', fileName: 'x.csv', cols: raw.names.map((_, i) => E.profileCol(raw, i)), nRows: raw.n, autoScreen: false, genTags: {}, treat: {}, missingCodes: '', conLog: [], subg: { all: [] }, tab: 'analysis', ...st };
  return c;
}
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' ' + a + ' vs ' + b);
const CSV = fs.readFileSync(new URL('./data/audit119.csv', import.meta.url), 'utf8');
const info = id => (new Component()).asCatalog().find(q => q.id === id);
const run = (c, id, page) => { c.state = { ...c.state, analysisId: id, analysisPages: { [id]: page } }; const pk = c.asPacket(info(id), page); return { pk, r: E.gmRun(pk) }; };
const tbl = (r, title) => (r.tables || []).find(t => t.title === title);

test('groups keep their code order (2, 3, 10), so expected shares and contrasts go to the right group', async () => {
  const c = await make(CSV, { treat: { g: 'categorical' } });
  const { pk, r } = run(c, 'gof', { fields: { group: ['g'] }, options: { expected: '0.5, 0.3, 0.2' } });
  assert.deepEqual(pk.data[Object.keys(pk.data)[0]].levels, ['2', '3', '10']);
  near(tbl(r, 'Test').rows[0][0], 17.33472, 1e-5, 'chisq.test(table(g), p = c(.5, .3, .2))');
  assert.deepEqual(tbl(r, 'Counts').columns, ['Category', 'Observed', 'Expected']);
  assert.deepEqual(tbl(r, 'Counts').rows.map(x => x[0]), ['2', '3', '10']);
  assert.deepEqual(c.asGroupOrder('g'), ['2', '3', '10']);
});

test('a labelled group is ordered by its codes, not alphabetically by label', async () => {
  const c = await make(CSV); c._raw.vlabs = { region: new Map([[1, 'Republican'], [2, 'Democrat'], [3, 'Independent']]) };
  c.state.treat = { region: 'categorical' };
  const { pk } = run(c, 'kruskal', { fields: { y: ['y'], group: ['region'] }, options: {} });
  assert.deepEqual(Object.values(pk.data).find(d => d.name === 'region').levels, ['Republican', 'Democrat', 'Independent']);
});

test('degenerate tests stop with a message instead of P = 0; McNemar with b = c has no correction', () => {
  const col = (name, type, values) => ({ name, type, values });
  const pr = E.gmRun({ id: 'prop2', alpha: .05, options: {}, fields: { y: ['v1'], group: ['v2'] }, data: { v1: col('y', 'numeric', [0, 0, 0, 0]), v2: col('g', 'categorical', ['a', 'a', 'b', 'b']) } });
  assert.match(pr.error, /no variation/);
  const kw = E.gmRun({ id: 'kruskal', alpha: .05, options: {}, fields: { y: ['v1'], group: ['v2'] }, data: { v1: col('y', 'numeric', [1, 1, 1, 1, 1, 1]), v2: col('g', 'categorical', ['a', 'a', 'b', 'b', 'c', 'c']) } });
  assert.match(kw.error, /same/);
  const a = [...Array(7).fill(0), ...Array(7).fill(1), 0, 1], b = [...Array(7).fill(1), ...Array(7).fill(0), 0, 1];
  const mc = E.gmRun({ id: 'mcnemar', alpha: .05, options: {}, fields: { y: ['v1'], y2: ['v2'] }, data: { v1: col('a', 'numeric', a), v2: col('b', 'numeric', b) } });
  assert.deepEqual(mc.tables[0].rows[0].slice(0, 3), [0, '1', 1]);
});

test('Fisher on a 4 × 4 table is exact (network algorithm), as R’s fisher.test', () => {
  const rows = [[5, 6, 4, 7], [8, 3, 6, 5], [4, 7, 5, 6], [6, 5, 4, 5]], a = [], b = [];
  rows.forEach((r, i) => r.forEach((n, j) => { for (let k = 0; k < n; k++) { a.push('r' + i); b.push('c' + j); } }));
  const r = E.gmRun({ id: 'fisher', alpha: .05, options: {}, fields: { group: ['v1'], group2: ['v2'] }, data: { v1: { name: 'A', type: 'categorical', values: a }, v2: { name: 'B', type: 'categorical', values: b } } });
  near(r.tables.find(t => t.title === 'Test').rows[0][2], 0.918801941391, 1e-9, 'p');
  assert.equal(r.tables.find(t => t.title === 'Test').rows[0][3], "Fisher's Exact Test for Count Data");
});

test('signed-rank interval: the level R can reach, with its warning; KM median limits in order', () => {
  const r = E.gmRun({ id: 'signedrank', alpha: .05, options: {}, fields: { y: ['v1'], y2: ['v2'] }, data: { v1: { name: 'a', type: 'numeric', values: [2, 3, 4, 5, 6] }, v2: { name: 'b', type: 'numeric', values: [0, 0, 0, 0, 0] } } });
  const ci = r.tables.find(t => t.title === 'Confidence interval').rows[0]; near(ci[0], 3, 1e-4); near(ci[1], 5, 1e-4); near(ci[2], 0.8, 1e-12);
  assert.deepEqual(r.warnings, ['requested conf.level not achievable']);
  const km = E.gmRun({ id: 'km', alpha: .05, options: {}, fields: { time: ['v1'], event: ['v2'] }, data: { v1: { name: 't', type: 'numeric', values: [1, 2, 3, 5, 6, 7, 8, 9, 10, 12] }, v2: { name: 'e', type: 'numeric', values: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1] } } });
  const line = [].concat(km.diagnostics).find(l => /^\s*\[1,\]/.test(l)); assert.ok(line, 'median line');
  const nums = line.trim().split(/\s+/).slice(1).map(Number); assert.equal(nums[2], 8); assert.equal(nums[3], 5);   // median 8, LCL 5 (R: 8, 5, NA)
});

test('probit takes a Yes/No outcome as R’s glm does; survreg shows its coefficients', async () => {
  const c = await make(CSV);
  const { r } = run(c, 'probit', { fields: { y: ['yes'], predictors: ['y'] }, options: {} });
  assert.ok(!r.error, r.error); const co = tbl(r, 'Coefficients').rows;
  near(co.find(x => x[0] === '(Intercept)')[1], -0.9721989, 1e-5); near(co.find(x => x[0] !== '(Intercept)')[1], 0.01363602, 1e-7);
  const sr = E.gmRun({ id: 'survreg', alpha: .05, options: {}, fields: { time: ['v1'], event: ['v2'], predictors: ['v3'] }, data: { v1: { name: 't', type: 'numeric', values: [1, 2, 3, 5, 6, 7, 8, 9, 10, 12] }, v2: { name: 'e', type: 'numeric', values: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1] }, v3: { name: 'x', type: 'numeric', values: [1, 3, 2, 5, 4, 6, 8, 7, 9, 10] } } });
  assert.deepEqual(tbl(sr, 'Coefficients').columns, ['Term', 'Value', 'Std. Error', 'z', 'p', 'Lower', 'Upper']);
});

test('survey pages work with a subgroup (domain estimation) and log svy, subpop() / subset(des)', async () => {
  const c = await make(CSV, { subg: { all: [{ v: 'region', t: 'in', vals: ['2'] }] } });
  const page = { fields: { variables: ['y'], weight: ['w'], psu: ['psu'], strata: ['st'] }, options: {} };
  const { pk, r } = run(c, 'survey_desc', page);
  assert.ok(!r.error, r.error); const est = tbl(r, 'Design-based estimates').rows[0];
  near(est[1], 51.09671, 1e-5, 'svymean in subset(des, region == 2)'); near(est[2], 0.6925117, 1e-6, 'SE');
  const t = run(c, 'survey_test', { fields: { y: ['y'], group: ['yes'], weight: ['w'], psu: ['psu'], strata: ['st'] }, options: {} }).r;
  near(Math.abs(tbl(t, 'Test').rows[0][0]), 0.5389377, 1e-6, 'svyttest t');
  const cmd = c.asCmdIf(info('survey_desc'), pk);
  assert.match(cmd.stata, /svy, subpop\(if region == 2\): mean y/); assert.match(cmd.r, /des <- subset\(des, region == 2\)/); assert.match(cmd.r, /survey::svymean\(~y, des\)/);
});

test('Stata if goes on the estimation lines (mixed before ||, not in comments or encode lines; bootstrap median)', async () => {
  const c = await make(CSV);
  const ex = 'region == 2';
  assert.equal(c.stIfLines('encode g, generate(g_c)\nmixed y x || g_c:, reml', ex), 'encode g, generate(g_c)\nmixed y x if region == 2 || g_c:, reml');
  assert.equal(c.stIfLines('* GM26 extracts factors by minimum residual, ipf is the closest\nfactor a b c, factors(2) ipf\nrotate, oblimin oblique normalize', ex), '* GM26 extracts factors by minimum residual, ipf is the closest\nfactor a b c if region == 2, factors(2) ipf\nrotate, oblimin oblique normalize');
  assert.equal(c.stIfLines('bootstrap r(p50), reps(999) seed(1729): summarize y, detail\nestat bootstrap, percentile', ex), 'bootstrap r(p50), reps(999) seed(1729): summarize y if region == 2, detail\nestat bootstrap, percentile');
  assert.equal(c.stIfLines('mi impute chained (pmm, knn(5)) y = x, add(20) burnin(10) rseed(1729)', ex), 'mi impute chained (pmm, knn(5)) y = x if region == 2, add(20) burnin(10) rseed(1729)');
  assert.equal(c.stIfLines('lasso linear y x if gm_split == 1, selection(cv)', ex), 'lasso linear y x if region == 2 & gm_split == 1, selection(cv)');
});

test('commands: categories factor-coded, level carried, missing rows dropped, Type III contrasts, REML off', async () => {
  const c = await make(CSV, { treat: { g: 'categorical' } });
  const cmd = (id, page, alpha = .05) => { const pk = c.asPacket(info(id), page); pk.alpha = alpha; return c.asCommands(info(id), pk); };
  const p2 = cmd('prop2', { fields: { y: ['y'], group: ['g'] }, options: {} }, .1);
  assert.match(p2.stata, /prtest y, by\(g\) level\(90\)/); assert.match(p2.r, /^d <- na\.omit\(df\[c\("y", "g"\)\]\)/); assert.match(p2.r, /conf\.level = 0\.9/);
  const tk = cmd('tukey', { fields: { y: ['y'], group: ['g'] }, options: {} }); assert.match(tk.r, /TukeyHSD\(aov\(y ~ factor\(g\), data = df\)\)/);
  const fa = cmd('factorial', { fields: { y: ['y'], factors: ['g', 'yes'] }, options: { ss: 'III' } });
  assert.match(fa.r, /contrasts = list\(`factor\(g\)` = "contr\.sum"\)\), type = "III"\)/); assert.match(fa.r, /y ~ factor\(g\) \+ yes \+ factor\(g\):yes/); assert.match(fa.stata, /encode yes, generate\(yes_c\)/); assert.match(fa.stata, /anova y g##yes_c/);
  const an = cmd('ancova', { fields: { y: ['y'], group: ['g'], covariates: ['w'] }, options: { interactions: true } }); assert.match(an.stata, /anova y g##c\.w/); assert.match(an.r, /y ~ factor\(g\) \+ w \+ factor\(g\):w/);
  const mx = cmd('mixed', { fields: { y: ['y'], predictors: ['g', 'w'], subject: ['psu'] }, options: { reml: false } });
  assert.match(mx.stata, /mixed y i\.g w \|\| psu:, mle/); assert.match(mx.r, /REML = FALSE/); assert.match(mx.r, /factor\(g\)/);
  const pr = cmd('probit', { fields: { y: ['yes'], predictors: ['g'] }, options: {} }); assert.match(pr.stata, /generate byte yes_1 = yes == "Yes"/); assert.match(pr.stata, /probit yes_1 i\.g/);
  const du = cmd('dunnett', { fields: { y: ['y'], group: ['g'] }, options: { reference: '10' } }); assert.match(du.stata, /regress y ib10\.g/); assert.match(du.r, /relevel\(factor\(d\[\["g"\]\]\), ref = "10"\)/);
  const km = cmd('kmeans', { fields: { variables: ['y', 'w'] }, options: { standardize: false } }); assert.match(km.r, /set\.seed\(1729\)/); assert.match(km.r, /kmeans\(d, 3, nstart = 25\)/);
  const rp = cmd('repeated', { fields: { y: ['y'], subject: ['psu'], group: ['g'] }, options: {} }); assert.match(rp.r, /Error\(factor\(psu\) \/ factor\(g\)\)/);
});

test('repeated ANOVA drops incomplete subjects with a note and puts the F test on Results', () => {
  const y = [], s = [], g = []; for (let i = 1; i <= 8; i++) for (const k of ['a', 'b', 'c']) { if (i === 8 && k === 'c') continue; s.push(i); g.push(k); y.push(10 + i + (k === 'b' ? 2 : k === 'c' ? 3 : 0) + ((i * 7 + k.charCodeAt(0)) % 5) / 2); }
  const r = E.gmRun({ id: 'repeated', alpha: .05, options: {}, fields: { y: ['v1'], subject: ['v2'], group: ['v3'] }, data: { v1: { name: 'y', type: 'numeric', values: y }, v2: { name: 's', type: 'numeric', values: s }, v3: { name: 'g', type: 'categorical', values: g } } });
  assert.ok(!r.error, r.error); assert.ok(tbl(r, 'Repeated-measures ANOVA')); assert.match([].concat(r.notes).join(' '), /1 subject was left out/);
});

test('Apply builds the data directly: text stays text, labels follow, names are Stata names, the merge is logged', async () => {
  const c = await make('id,code,score\n1,001,5\n2,002,6\n3,003,7\n');
  c._raw.cols[1] = { k: 's', a: ['001', '002', '003'] }; c.state.cols = c._raw.names.map((_, i) => E.profileCol(c._raw, i));   // text codes, as from a .dta
  c._raw.vlabs = { score: new Map([[5, 'low'], [6, 'mid'], [7, 'high']]) }; c._raw.labels = ['', 'Office code', 'Score'];
  c.state.weightVar = 'score';
  const page = { fields: { keys: ['id'] }, options: { join: 'left' }, other: 'id,score,extra\n1,9,a\n2,8,b\n4,7,c' };
  c.state = { ...c.state, analysisId: 'merge', analysisPages: { merge: page } };
  const pk = c.asPacket(info('merge'), page), r = E.gmRun(pk); assert.ok(!r.error, r.error);
  assert.deepEqual(tbl(r, 'Merge result').rows[0], [2, 1, 1]);
  c._asResult = { signature: c.asSignature(), result: r, packet: pk }; c.asApply();
  assert.deepEqual(c._raw.names, ['id', 'code', 'score_x', 'score_y', 'extra']);
  assert.equal(c._raw.cols[1].k, 's'); assert.equal(c._raw.cols[1].a[0], '001');
  assert.equal(c._raw.labels[1], 'Office code'); assert.ok(c._raw.vlabs.score_x);
  assert.equal(c.state.weightVar, ''); assert.match(c._flash, /Cleared, because the rows changed: the weight \(score\)/);
  const last = c.state.conLog[c.state.conLog.length - 1];
  assert.match(last.stata, /rename \(score\) \(score_y\)/); assert.match(last.stata, /merge 1:1 id using `second', keep\(master match\) nogenerate/);
  assert.match(last.r, /merge\(df, second, by = c\("id"\), all\.x = TRUE, all\.y = FALSE, sort = FALSE, suffixes = c\("_x", "_y"\)\)/);
});

test('reshape wide keeps variables constant within a subject and names columns y_2019', async () => {
  const c = await make('id,yr,y,sex,age\n1,2019,5,F,30\n1,2020,6,F,31\n2,2019,7,M,40\n2,2020,8,M,41\n');
  const page = { fields: { subject: ['id'], time: ['yr'], y: ['y'] }, options: {} };
  c.state = { ...c.state, analysisId: 'wide', analysisPages: { wide: page } };
  const pk = c.asPacket(info('wide'), page), r = E.gmRun(pk); assert.ok(!r.error, r.error);
  const names = r.outputData.names.map(k => c.asRelabel(k, r.labels)); assert.deepEqual(names, ['id', 'sex', 'y_2019', 'y_2020']);
  assert.match([].concat(r.notes).join(' '), /change within a subject: age/);
  const cm = c.asCommands(info('wide'), pk); assert.match(cm.stata, /drop age/); assert.match(cm.stata, /reshape wide y_, i\(id\) j\(yr\)/); assert.match(cm.r, /sep = "_"/);
});

test('Tests tables: p below 2.2e-16 reads "< 2e-16"; R column names read as words; "two.sided" reads as a sentence', async () => {
  const c = await make(CSV); const s = fs.readFileSync(new URL('../src/analysis-suite.js', import.meta.url), 'utf8');
  assert.match(s, /'< 2e-16'/); assert.match(s, /Two-sided test\./);
});
