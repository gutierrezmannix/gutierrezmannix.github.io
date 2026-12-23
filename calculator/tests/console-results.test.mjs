// Build .151: results inside expressions — r(), e(), _b[], _se[], scalars and x[3] in generate, replace, egen and if —
// r() after ttest, tukeyprob() and invtukeyprob(), and the five Tests ▾ pages whose Stata code is built from them
// (goodness of fit, Friedman, Welch's ANOVA, Games–Howell, pairwise comparisons), run on the shipped bundle:
//   node --test calculator/tests/console-results.test.mjs
// The expected values are R 4's (oneway.test, pairwise.t.test, pairwise.wilcox.test, t.test + ptukey, chisq.test,
// friedman.test, lm) on the made-up numbers below: six groups of different size and spread, with ties and a missing value.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
class Base { props = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
globalThis.React = { createElement: (tag, props, ...children) => ({ tag, props, children }) };
globalThis.window = { innerWidth: 1440, addEventListener() {}, removeEventListener() {} }; globalThis.requestAnimationFrame = f => setTimeout(f, 0); globalThis.document = { documentElement: { style: { zoom: '' } } };
const C = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);

const Y = [12, 15, 11, 18, 14, '', 22, 19, 25, 30, 21, 24, 28, 13, 9, 16, 12, 12, 31, 35, 29, 40, 33, 36, 18, 20, 22, 19, 45, 12, 60, 33, 20], G = [6, 7, 5, 6, 4, 5].flatMap((n, i) => Array(n).fill([10, 2, 3, 4, 5, 6][i]));
const DATA = 'y,g,s,keepme\n' + Y.map((y, i) => [y, G[i], 'k' + G[i], G[i] === 4 ? 0 : 1].join(',')).join('\n') + '\n';
const M = [[5.4, 5.5, 5.55], [5.85, 5.7, 5.75], [5.2, 5.6, 5.5], [5.55, 5.5, 5.4], [5.9, 5.85, 5.7], [5.45, 5.55, 5.6], [5.4, 5.4, 5.35], [5.45, 5.5, 5.35]];
const LONG = 'id,cond,time2\n' + M.flatMap((r, i) => r.map((v, j) => [i + 1, 'abc'[j], v].join(','))).join('\n') + '\n9,a,5.1\n9,b,5.2\n';   // person 9 has no third value
async function fresh(csv = DATA) {
  const b = Buffer.from(csv), raw = await E.parseCSV(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {}), c = new C();
  c._E = E; c._raw = raw; c.jumpArm = () => {}; c.scrollToLabel = () => {}; c.flash = () => {}; c.notePush = () => {};
  c.state = { ...c.state, screen: 'work', nRows: raw.n, cols: raw.names.map((_, i) => E.profileCol(raw, i)), autoScreen: false, tab: 'one', conLog: [], cpErrs: [], cpOpen: true };
  return c;
}
async function run(text, csv, c) {
  c = c || await fresh(csv); c.cpRunMany(Array.isArray(text) ? text.join('\n') : text); const t0 = Date.now();
  await new Promise(res => { const tick = () => { if (!c._cpBatch || Date.now() - t0 > 60000) return res(); setTimeout(tick, 15); }; setTimeout(tick, 15); });
  await new Promise(r => setTimeout(r, 100));
  return { c, errs: (c.state.cpErrs || []).filter(e => e.kind === 'err' && e.msg && !/^end of do-file/.test(e.msg)).map(e => e.msg), log: c.state.conLog, text: c.state.conLog.map(d => { try { return c.conTable(d, 'stata') || d.tbl || d.res || ''; } catch (e) { return d.tbl || ''; } }).join('\n') };
}
const out = async (...lines) => { const r = await run(lines); assert.deepEqual(r.errs, [], lines.join(' | ')); return r.text.trim().split('\n').pop().trim(); };
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
// a page's logged Stata, with its options and roles
async function pageCode(id, fields, options, csv, subg) {
  const c = await fresh(csv), info = c.asCatalog().find(i => i.id === id); if (subg) c.setState({ subg: { all: subg } }); c.asOpen(id); c.asSet({ fields }); if (options) c.asSet(options.counts ? { inputMode: 'summary', options } : { options });
  return c.asCmdIf(info, c.asPacket(info, c.state.analysisPages[id])).stata;
}

test('tukeyprob() and invtukeyprob() are R\'s ptukey and qtukey', async () => {
  near(Number(await out('display %18.12f tukeyprob(3, 20, 3.5)')), 0.944108150918, 1e-9, 'tukeyprob'); near(Number(await out('display %18.12f tukeyprob(6, 8.37, 4.2)')), 0.879523406247, 1e-9, 'tukeyprob, fractional df');
  near(Number(await out('display %18.12f invtukeyprob(3, 20, .95)')), 3.57793458153, 1e-6, 'invtukeyprob'); near(Number(await out('display %18.12f invtukeyprob(6, 8.37, .9)')), 4.39326877093, 1e-6, 'invtukeyprob, fractional df');
  assert.equal(await out('display tukeyprob(3, 20, -1)'), '0');
});

test('r(), scalars and x[#] in generate, replace, egen and if; the log keeps the command as typed', async () => {
  const r = await run(['summarize y', 'generate double z = (y - r(mean))/r(sd)', 'summarize z', 'scalar cut = 20', 'count if y > cut', 'count if y > scalar(cut)', 'generate double d = y - y[1]', 'replace d = -1 if y == y[2]', 'egen double m = mean(y - cut)', 'summarize d m', 'display y[2] + 100', 'display s[2]']);
  assert.deepEqual(r.errs, []);
  assert.match(r.text, /z \|\s+32\s+(-?\d\.?\d*e-\d+|0|-0)\s+1\s/, 'standardized: mean 0, SD 1');
  assert.equal((r.text.match(/^\s*17\s*$/gm) || []).length, 2, 'y > 20 with and without scalar(): 16 values and the missing one, as in Stata');
  assert.ok(r.log.some(d => d.stata === 'count if y > cut'), 'the log has count if y > cut, not the number');
  assert.match(r.text, /^115$/m); assert.match(r.text, /^k10$/m);
});

test('a variable wins over a scalar with the same name; an unknown r() is missing; strings are left alone', async () => {
  const r = await run(['scalar g = 999', 'count if g == 2', 'count if s == "g"', 'generate q = r(nothing)', 'count if missing(q)']);
  assert.deepEqual(r.errs, []); const n = r.text.split('\n').map(x => x.trim()).filter(x => /^\d+$/.test(x)); assert.deepEqual(n, ['7', '0', '33']);
});

test('r() after ttest, quietly and not, in Stata\'s names and group order (numbers sorted as numbers)', async () => {
  const r = await run(['quietly ttest y if inlist(g, 10, 3), by(g) unequal', 'display %14.8f r(mu_1) - r(mu_2) " " %14.8f r(df_t) " " %14.8f r(N_1) " " %14.8f r(N_2)', 'quietly ttest y if inlist(g, 2, 3), by(g)', 'display %14.8f r(df_t)', 'quietly ttest y == 20', 'display %14.8f r(df_t)', 'quietly ttest y if g < 0, by(g)']);
  const L = r.text.split('\n').map(x => x.trim()).filter(Boolean), v = L[0].split(/\s+/).map(Number);
  near(v[0], -1.6, 1e-9, 'group 3 comes first'); near(v[1], 7.93996247655, 1e-8, 'df'); assert.deepEqual(v.slice(2), [5, 5]); assert.equal(Number(L[1]), 10); assert.equal(Number(L[2]), 31);
  assert.equal(r.errs.length, 1, 'no groups: an error, not a silent result');
});

test('e(), _b[] and _se[] without a model: a clear message, not a number', async () => {
  assert.match((await run('display _b[y]')).errs[0], /last estimates not found/); assert.match((await run('ereturn list')).errs[0], /no model results in memory/);
});

// R: pairwise.t.test(…, pool.sd = FALSE); the lower triangle by columns with levels 2 3 4 5 6 10
const LV = [2, 3, 4, 5, 6, 10], cells = []; for (let j = 0; j < 5; j++) for (let i = j + 1; i < 6; i++) cells.push([LV[j], LV[i]]);
const REF = {
  holm: [0.00104571063492, 0.00895084038713, 0.21167249895, 0.95488896724, 0.00383108844313, 3.39615537174e-05, 0.0116933803448, 0.391954406389, 0.95488896724, 0.00104571063492, 1, 6.06920757185e-05, 0.692023699399, 0.0543929889876, 0.40033712257],
  hochberg: [0.00102552770706, 0.00895084038713, 0.21167249895, 0.72782815908, 0.00383108844313, 3.39615537174e-05, 0.0116933803448, 0.391954406389, 0.72782815908, 0.00102552770706, 1, 6.06920757185e-05, 0.692023699399, 0.0543929889876, 0.40033712257],
  BH: [0.000320477408455, 0.00223771009678, 0.0503982140358, 0.3672649874, 0.00104484230267, 3.2513611992e-05, 0.00278413817733, 0.0979886015973, 0.389907942364, 0.000320477408455, 1, 3.2513611992e-05, 0.216257406062, 0.012748356794, 0.10918285161],
  BY: [0.00106341742841, 0.00742523452158, 0.167232815021, 1, 0.00346702602208, 0.000107887609987, 0.00923840802117, 0.325148618826, 1, 0.00106341742841, 1, 0.000107887609987, 0.717591594796, 0.0423019671298, 0.362293703776],
  bonferroni: [0.00128190963382, 0.0134262605807, 0.453583926322, 1, 0.00522421151336, 3.39615537174e-05, 0.0194889672413, 0.979886015973, 1, 0.00120658919414, 1, 6.50272239841e-05, 1, 0.101986854352, 1],
  none: [8.54606422548e-05, 0.000895084038713, 0.0302389284215, 0.318296322413, 0.000348280767557, 2.26410358116e-06, 0.00129926448275, 0.0653257343982, 0.36391407954, 8.04392796096e-05, 1, 4.3351482656e-06, 0.17300592485, 0.00679912362345, 0.080067424514],
};
const RANK = { holm: [0.080114887876, 0.080114887876, 0.427813251132, 1, 0.080114887876, 0.0956329562895, 0.175059299982, 0.399055597254, 1, 0.142140388691, 1, 0.0956329562895, 1, 0.214749038208, 0.427813251132], BH: [0.0243393517967, 0.0243393517967, 0.102153953597, 0.563366735842, 0.0243393517967, 0.0243393517967, 0.0416807857101, 0.0950132374415, 0.563366735842, 0.0355350971727, 1, 0.0243393517967, 0.406453350473, 0.0503318058299, 0.102153953597] };
const pairRows = text => new Map(text.split('\n').map(l => l.match(/\|\s+(\S+) - (\S+)\s+(.*?)\s*\|/)).filter(Boolean).map(m => [[m[1], m[2]].map(Number).sort((a, b) => a - b).join('-'), Number(m[3].trim().split(/\s+/).pop())]));

test('pairwise comparisons: every adjustment is R\'s p.adjust, on Welch t tests and on rank-sum tests', { timeout: 200000 }, async () => {
  const jobs = [...Object.entries(REF).map(([k, v]) => [{ adjust: k }, v]), ...Object.entries(RANK).map(([k, v]) => [{ adjust: k, rank: true }, v])];
  await Promise.all(jobs.map(async ([opt, want]) => {
    const st = await pageCode('pairwise', { y: ['y'], group: ['g'] }, opt), r = await run(st); assert.deepEqual(r.errs, [], JSON.stringify(opt)); const got = pairRows(r.text);
    assert.equal(got.size, 15); cells.forEach((c, i) => near(got.get(c.join('-')), want[i], want[i] < 1e-3 ? 3e-4 : 2e-5, JSON.stringify(opt) + ' ' + c.join(' v ')));
  }));
  const st = await pageCode('pairwise', { y: ['y'], group: ['g'] }, { adjust: 'hommel' }); assert.match(st, /Hommel's method, which is not worked out here/);
});

test('Games–Howell: t.test and ptukey in R; the sign follows the page, not Stata\'s group order', async () => {
  const st = await pageCode('gameshowell', { y: ['y'], group: ['g'] }), r = await run(st); assert.deepEqual(r.errs, []);
  const row = (a, b) => { const l = r.text.split('\n').find(x => x.startsWith(a + ' - ' + b + ' ')); return l ? l.slice((a + ' - ' + b).length).trim().split(/\s+/).map(Number) : null; };
  for (const [a, b, d, df, p, lo, hi] of [[2, 3, 11.7428571429, 9.95769851721, 0.000871797602498, 5.31099145287, 18.1747228328], [3, 10, -1.6, 7.93996247655, 0.917555779119, -7.68171982118, 4.48171982118], [6, 10, 20, 4.16231472364, 0.354247698111, -20.3301092892, 60.3301092892]]) {
    let g = row(a, b), s = 1; if (!g) { g = row(b, a); s = -1; } assert.ok(g, a + ' and ' + b); near(s * g[0], d, 1e-6, 'difference'); near(g[1], df, 1e-4, 'df'); assert.ok(Math.abs(g[2] - p) < 6e-5, 'p ' + g[2]);
    near(s * (s > 0 ? g[3] : g[4]), lo, 1e-5, 'lower'); near(s * (s > 0 ? g[4] : g[3]), hi, 1e-5, 'upper');
  }
});

test('Welch\'s ANOVA, Friedman (ties; a person without every condition is left out) and goodness of fit agree with R', async () => {
  const w = await run(await pageCode('welch_anova', { y: ['y'], group: ['g'] })); assert.deepEqual(w.errs, []); assert.match(w.text, /Welch F\(5,\s+11\.785\) =\s+25\.4182\s+Prob > F = 0\.0000/);
  const f = await run(await pageCode('friedman', { y: ['time2'], group: ['cond'], subject: ['id'] }, null, LONG), LONG); assert.deepEqual(f.errs, []); assert.match(f.text, /Friedman chi2\(2\) =\s+0\.8387\s+Pr = 0\.6575/);
  // the expected shares follow the page's order of the categories
  const c = await fresh(), code = await pageCode('gof', { group: ['s'] }, { expected: '.2 .1 .2 .15 .2 .15' }); assert.match(code, /replace gf_p = \.2 if s == "k10"/);
  const g = await run(code); assert.deepEqual(g.errs, []); assert.match(g.text, /chi2\(5\) =\s+5\.8384\s+Pr = 0\.3223/);
  const e = await run(await pageCode('gof', { group: ['g'] })); assert.deepEqual(e.errs, []); assert.match(e.text, /chi2\(5\) =\s+1\.0000\s+Pr = 0\.9626/);
  const t = await run(await pageCode('gof', {}, { counts: '30 14 34 45 57 20', expected: '.1 .2 .3 .1 .1 .2' })); assert.deepEqual(t.errs, []); assert.match(t.text, /chi2\(5\) =\s+142\.8667\s+Pr = 0\.0000/);
});

test('a subgroup goes into the keep line only, and the data come back after restore', async () => {
  const st = await pageCode('welch_anova', { y: ['y'], group: ['g'] }, null, DATA, [{ t: 'op', v: 'keepme', op: '==', val: '1' }]);
  assert.match(st, /^keep if keepme == 1 & !missing\(y, g\)$/m); assert.equal((st.match(/keepme/g) || []).length, 1);
  const r = await run(st + '\ncount\ndescribe, short'); assert.deepEqual(r.errs, []); assert.match(r.text, /Welch F\(4,/); assert.match(r.text, /^\s*33\s*$/m); assert.deepEqual(r.c._raw.names, ['y', 'g', 's', 'keepme']);
});

test('after keep and drop, _n, _N, in and x[#] number the rows in use, as Stata does; the rows are decided when the command is typed', async () => {
  const r = await run(['keep if y > 20 & !missing(y)', 'display _N', 'generate n2 = _n', 'replace y = 0 in 2', 'list y n2 in 1/3, noobs', 'count', 'display y[1] " " y[_N]', 'keep in 1/5', 'replace y = 1', 'count', 'keep if _n > 3', 'count', 'set obs 4', 'count']); assert.deepEqual(r.errs, []);
  const L = r.text.split('\n').map(x => x.trim()); assert.deepEqual(L.filter(x => /^\d+$/.test(x)), ['16', '16', '5', '2', '4'], 'changing y to 0 or 1 does not remove or bring back rows');
  assert.ok(L.includes('| 22    1 |') && L.includes('|  0    2 |') && L.includes('| 30    3 |'));   // build .154: three spaces between list's columns, as in the Stata 19 log
   assert.ok(L.includes('22 33')); assert.ok(L.includes('(5 real changes made)'), 'replace counts the rows in use');
  const u = await run(['drop if missing(y)', 'generate str3 u = "a" in 6', 'list y u in 5/7, noobs', 'list y in l, noobs', 'preserve', 'keep if g == 2', 'restore', 'count']); assert.deepEqual(u.errs, []); assert.match(u.text, /\| 14     \|\n\s+\| 22   a \|\n\s+\| 19     \|/); assert.match(u.text, /\| 20 \|/); assert.match(u.text, /^\s*32\s*$/m);
});

test('in a range works after the commands that read if, with their own if, weights and options', async () => {
  const r = await run(['summarize y in 1/3', 'summarize y if g > 2 in 1/9', 'count in 1/10', 'tabulate g in 5/8, missing', 'ttest y if inlist(g, 10, 2) in 1/12, by(g)', 'display r(N_1) " " r(N_2)', 'summarize y in -2/l']); assert.deepEqual(r.errs, []);
  assert.match(r.text, /y \|\s+3\s+12\.66667/); assert.match(r.text, /^\s*10\s*$/m); assert.match(r.text, /Total \|\s+4 /); assert.match(r.text, /^6 5$/m); assert.match(r.text, /y \|\s+2\s+26\.5\b/);
  assert.ok(r.log.some(d => d.stata === 'count in 1/10'), 'the log keeps in 1/10');
});

test('list, noobs has no row numbers, as in Stata', async () => {
  const r = await run('list y g in 1/2, noobs'); assert.equal(r.text.trimEnd(), ['  +---------+', '  |  y    g |', '  |---------|', '  | 12   10 |', '  | 15   10 |', '  +---------+'].join('\n'));
});
