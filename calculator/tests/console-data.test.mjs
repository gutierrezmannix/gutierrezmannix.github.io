// Build .145: the console's data commands, on the shipped bundle: node --test calculator/tests/console-data.test.mjs
// collapse, reshape, duplicates, preserve / restore and Stata's date functions, checked against the examples Stata's
// own manuals print ([D] collapse on the college data, [D] reshape on reshape1, [D] duplicates) and against dates
// worked out by hand. The data below are the manuals' small example datasets, typed in, and made-up rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
class Base { props = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
globalThis.React = { createElement: (tag, props, ...children) => ({ tag, props, children }) }; globalThis.window = { innerWidth: 1440 }; globalThis.document = { documentElement: { style: { zoom: '' } } };
const C = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);

async function fresh(csv) {
  const b = Buffer.from(csv), raw = await E.parseCSV(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {}), c = new C();
  c._E = E; c._raw = raw; c.jumpArm = () => {}; c.scrollToLabel = () => {}; c.flash = () => {}; c.notePush = () => {};
  c.state = { ...c.state, screen: 'work', nRows: raw.n, cols: raw.names.map((_, i) => E.profileCol(raw, i)), autoScreen: false, tab: 'one', conLog: [], cpErrs: [], cpOpen: true };
  return c;
}
async function run(c, text) {
  c.cpRunMany(text); const t0 = Date.now();
  await new Promise(res => { const tick = () => { if (!c._cpBatch || Date.now() - t0 > 60000) return res(); setTimeout(tick, 30); }; setTimeout(tick, 30); });
  await new Promise(r => setTimeout(r, 150));
  return { errs: (c.state.cpErrs || []).filter(e => e.kind === 'err' && e.msg && !/^end of do-file/.test(e.msg)).map(e => e.cmd + ' → ' + e.msg), text: c.state.conLog.map(d => d.tbl || '').join('\n') };
}
const col = (c, v) => { const raw = c._raw, i = raw.names.indexOf(v); assert.ok(i >= 0, 'variable ' + v + ' exists'); return Array.from(raw.cols[i].a); };
const near = (a, b, tol = 5e-6) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= tol * Math.max(1, Math.abs(b[i])));

// [D] collapse, example 1: the college data (12 students)
const COLLEGE = 'gpa,hour,year,number\n3.2,30,1,3\n3.5,34,1,2\n2.8,28,1,9\n2.1,30,1,4\n3.8,29,2,3\n2.5,30,2,4\n2.9,35,2,5\n3.7,30,3,4\n2.2,35,3,2\n3.3,33,3,3\n3.4,32,4,5\n2.9,31,4,2\n';

test('collapse: the [D] collapse manual\'s college examples', async () => {
  let c = await fresh(COLLEGE), r = await run(c, 'collapse gpa hour [fw=number], by(year)');
  assert.deepEqual(r.errs, []); assert.deepEqual(c._raw.names, ['year', 'gpa', 'hour']);
  assert.ok(near(col(c, 'gpa'), [2.788889, 2.991667, 3.233333, 3.257143]), 'gpa means ' + col(c, 'gpa'));
  assert.ok(near(col(c, 'hour'), [29.44444, 31.83333, 32.11111, 31.71428]), 'hour means ' + col(c, 'hour'));
  assert.deepEqual(c._raw.labels.slice(1), ['(mean) gpa', '(mean) hour']);
  c = await fresh(COLLEGE); r = await run(c, 'collapse (mean) gpa hour (median) medgpa=gpa medhour=hour [fw=num], by(year)');
  assert.deepEqual(r.errs, []); assert.ok(near(col(c, 'medgpa'), [2.8, 2.9, 3.3, 3.4]), 'medgpa ' + col(c, 'medgpa')); assert.deepEqual(col(c, 'medhour'), [29, 30, 33, 32]);
  assert.equal(c._raw.labels[c._raw.names.indexOf('medgpa')], '(p 50) gpa');
  c = await fresh(COLLEGE); r = await run(c, 'collapse (count) gpa hour (min) mingpa=gpa minhour=hour [fw=num], by(year)');
  assert.deepEqual(r.errs, []); assert.deepEqual(col(c, 'gpa'), [18, 12, 9, 7]); assert.deepEqual(col(c, 'hour'), [18, 12, 9, 7]);
  assert.ok(near(col(c, 'mingpa'), [2.1, 2.5, 2.2, 2.9])); assert.deepEqual(col(c, 'minhour'), [28, 29, 30, 31]);
  // gpa missing in rows 2–4: all rows are used for hour; with cw only the complete rows
  c = await fresh(COLLEGE); r = await run(c, 'replace gpa = . in 2/4\ncollapse gpa hour [fw=num], by(year)');
  assert.deepEqual(r.errs, []); assert.ok(near(col(c, 'gpa'), [3.2, 2.991667, 3.233333, 3.257143])); assert.ok(near(col(c, 'hour'), [29.44444, 31.83333, 32.11111, 31.71428]));
  c = await fresh(COLLEGE); r = await run(c, 'replace gpa = . in 2/4\ncollapse (mean) gpa hour [fw=num], by(year) cw');
  assert.deepEqual(r.errs, []); assert.ok(near(col(c, 'hour'), [30, 31.83333, 32.11111, 31.71428]));
  // (p25) with frequency weights; weights: count and sum as the manual defines them
  c = await fresh(COLLEGE); r = await run(c, 'collapse (p25) gpa (sum) s=hour (count) n=hour (rawsum) rs=hour (sd) sd=gpa [aw=number], by(year)');
  assert.deepEqual(r.errs, []); assert.deepEqual(col(c, 'n'), [4, 3, 3, 2], 'aweights: count is the number of rows'); assert.deepEqual(col(c, 'rs'), [122, 94, 98, 63]);
  assert.ok(near(col(c, 's'), [4 * (30 * 3 + 34 * 2 + 28 * 9 + 30 * 4) / 18, 3 * (29 * 3 + 30 * 4 + 35 * 5) / 12, 3 * (30 * 4 + 35 * 2 + 33 * 3) / 9, 2 * (32 * 5 + 31 * 2) / 7]), 'aweights: sum with weights normalized to the count');
  c = await fresh(COLLEGE); r = await run(c, 'collapse (sum) gpa (count) k=gpa (percent) pc=gpa (first) f=hour (last) l=hour');
  assert.deepEqual(r.errs, []); assert.equal(c._raw.n, 1); assert.ok(near(col(c, 'gpa'), [36.3])); assert.deepEqual(col(c, 'k'), [12]); assert.deepEqual(col(c, 'pc'), [100]); assert.deepEqual(col(c, 'f'), [30]); assert.deepEqual(col(c, 'l'), [31]);
  c = await fresh(COLLEGE); r = await run(c, 'collapse (sebinomial) gpa [pw=number], by(year)');
  assert.ok(r.errs.some(e => /pweights may not be used with sd, semean, sebinomial, or sepoisson/.test(e)));
});

test('collapse inside preserve … restore, with if and a text by() variable, and Undo', async () => {
  const CSV = 'id,g,t,y,w\n' + Array.from({ length: 40 }, (_, i) => [i + 1, ['b', 'a', ''][i % 3], 1 + (i % 4), (i * 7) % 11, 1 + (i % 2)].join(',')).join('\n') + '\n';
  const c = await fresh(CSV), y0 = col(c, 'y');
  const r = await run(c, 'preserve\ncollapse (mean) y [pw=w] if t < 4, by(g t)\nrestore');
  assert.deepEqual(r.errs, []); assert.equal(c._raw.n, 40); assert.deepEqual(col(c, 'y'), y0); assert.deepEqual(c._raw.names, ['id', 'g', 't', 'y', 'w']);
  const c2 = await fresh(CSV); await run(c2, 'collapse (mean) y [pw=w] if t < 4, by(g t)');
  assert.deepEqual(c2._raw.names, ['g', 't', 'y']); assert.deepEqual(col(c2, 'g'), ['', '', '', 'a', 'a', 'a', 'b', 'b', 'b'], 'text groups in byte order (empty first)');
  assert.deepEqual(col(c2, 't'), [1, 2, 3, 1, 2, 3, 1, 2, 3]);
  const want = (g, t) => { let s = 0, sw = 0; for (let i = 0; i < 40; i++) if (['b', 'a', ''][i % 3] === g && 1 + (i % 4) === t) { s += (1 + (i % 2)) * ((i * 7) % 11); sw += 1 + (i % 2); } return s / sw; };
  assert.ok(near(col(c2, 'y'), [['', 1], ['', 2], ['', 3], ['a', 1], ['a', 2], ['a', 3], ['b', 1], ['b', 2], ['b', 3]].map(([g, t]) => want(g, t)), 1e-6), 'weighted means (stored as float)');
  c2.undo(); assert.equal(c2._raw.n, 40, 'Undo brings the data back'); assert.deepEqual(col(c2, 'y'), y0);
  // a value changed after preserve comes back with restore
  const c3 = await fresh(CSV); const r3 = await run(c3, 'preserve\nreplace y = 99 in 1/5\ngenerate z = 1\nrestore');
  assert.deepEqual(r3.errs, []); assert.deepEqual(col(c3, 'y'), y0); assert.ok(!c3._raw.names.includes('z'));
  const r4 = await run(c3, 'restore'); assert.ok(r4.errs.some(e => /nothing to restore/.test(e)));
  const r5 = await run(c3, 'preserve\npreserve'); assert.ok(r5.errs.some(e => /already preserved/.test(e)));
});

test('the timeline charts\' Stata code runs: dates, keep, collapse, encode, xtset, xtline, restore', async () => {
  const CSV = 'when,party,vote,w\n' + Array.from({ length: 60 }, (_, i) => [`2020-${String(1 + (i % 6)).padStart(2, '0')}-${String(1 + (i % 27)).padStart(2, '0')}`, ['D', 'R'][i % 2], i % 3 === 0 ? 1 : 0, 1 + (i % 3) / 2].join(',')).join('\n') + '\n';
  const c = await fresh(CSV);
  const code = c.cpChartCmd('line', { x: 'when', y: 'vote', group: 'party', tstep: 'month' }).stata;
  assert.match(code, /preserve[\s\S]*date\(substr\(when, 1, 10\), "YMD"\)[\s\S]*mofd\(_day\)[\s\S]*collapse \(mean\) vote, by\(_time party\)[\s\S]*xtline vote, overlay[\s\S]*restore/);
  const r = await run(c, code);
  assert.deepEqual(r.errs, []); assert.equal(c._raw.n, 60, 'restored'); assert.ok(!c._raw.names.includes('_time'));
  assert.equal(c.state.plotKind, 'line', 'xtline …, overlay drew the lines by group'); assert.equal(c.state.csPages.line.group, 'party_c');
  // without restore: the collapsed data, one row per month and party, _time a %tm date Charts reads as months
  const c2 = await fresh(CSV); await run(c2, code.replace(/^preserve$/m, '').replace(/\nrestore\s*$/, ''));   // build .154: a do-file that ends with the data preserved gives them back, as in Stata ([P] preserve), so preserve is left out too
  // (in these rows each party answers every other month: D in odd months, R in even ones)
  assert.equal(c2._raw.n, 6); assert.deepEqual(col(c2, '_time'), [720, 721, 722, 723, 724, 725]); assert.deepEqual(col(c2, 'party'), ['D', 'R', 'D', 'R', 'D', 'R']);
  assert.equal(c2.cbDateFmt('_time'), 'm'); assert.equal(c2.cbDateOf('_time').kind, 'month');
  for (const [kind, cfg] of [['area', { x: 'when', y: 'vote' }], ['panel', { x: 'when', y: 'vote', group: 'party', tstep: 'month' }], ['line', { x: 'when', y: 'vote', tstep: 'week' }]]) {
    const c3 = await fresh(CSV), k = c3.cpChartCmd(kind, cfg).stata, r3 = await run(c3, k);
    assert.deepEqual(r3.errs, [], kind); assert.equal(c3.state.plotKind, kind, kind + ' chart drawn'); assert.equal(c3._raw.n, 60);
  }
});

test('date functions, date literals and date formats', async () => {
  const c = await fresh('s,m,q\n2020-01-15,2020m1,2020q2\n15jan2020,jan 2020,Q2 2020\n01/15/2020,2020-01,2020-2\n,,\n');
  const r = await run(c, ['generate d1 = date(s, "YMD")', 'generate d2 = date(s, "DMY")', 'generate d3 = date(s, "MDY")', 'generate mo = monthly(m, "YM")', 'generate mo2 = monthly(m, "MY")', 'generate qq = quarterly(q, "YQ")', 'generate qq2 = quarterly(q, "QY")',
    'generate k = mdy(1, 15, 2020)', 'generate a = mofd(k)', 'generate b = qofd(k)', 'generate y = year(k)', 'generate dw = dow(k)', 'generate dm = dofm(720)', 'generate dq = dofq(241)', 'generate wk = week(mdy(12, 31, 2020))', 'generate lit = td(15jan2020) + tm(2020m2)',
    'generate str12 t1 = string(k, "%td")', 'generate str12 t2 = string(a, "%tm")', 'generate str20 t3 = string(k, "%tdCCYY-NN-DD")', 'generate leap = isleapyear(2024) + isleapyear(1900)', 'generate dd2 = date("15jan20", "DM20Y")', 'generate ym2 = ym(2020, 3)'].join('\n'));
  assert.deepEqual(r.errs, []);
  assert.deepEqual(col(c, 'd1').slice(0, 3).map(x => Number.isFinite(x) ? x : null), [21929, null, null]);
  assert.deepEqual(col(c, 'd2').slice(0, 2).map(x => Number.isFinite(x) ? x : null), [null, 21929]);
  assert.deepEqual(col(c, 'd3').slice(2, 3), [21929]);
  assert.deepEqual(col(c, 'mo').slice(0, 3).map(x => Number.isFinite(x) ? x : null), [720, null, 720]); assert.equal(col(c, 'mo2')[1], 720);
  assert.deepEqual(col(c, 'qq').map(x => Number.isFinite(x) ? x : null), [241, null, 241, null]); assert.equal(col(c, 'qq2')[1], 241);
  assert.equal(col(c, 'k')[0], 21929); assert.equal(col(c, 'a')[0], 720); assert.equal(col(c, 'b')[0], 240); assert.equal(col(c, 'y')[0], 2020); assert.equal(col(c, 'dw')[0], 3, '15jan2020 was a Wednesday');
  assert.equal(col(c, 'dm')[0], 21915); assert.equal(col(c, 'dq')[0], 21915 + 91, 'dofq(241) is 01apr2020'); assert.equal(col(c, 'wk')[0], 52); assert.equal(col(c, 'lit')[0], 21929 + 721);
  assert.deepEqual([col(c, 't1')[0], col(c, 't2')[0], col(c, 't3')[0]], ['15jan2020', '2020m1', '2020-01-15']); assert.equal(col(c, 'leap')[0], 1); assert.equal(col(c, 'dd2')[0], 21929); assert.equal(col(c, 'ym2')[0], 722);
  assert.ok(Number.isNaN(col(c, 'k')[3]) === false);
  const r2 = await run(c, 'generate bad = mdy(2, 30, 2020)'); assert.deepEqual(r2.errs, []); assert.ok(col(c, 'bad').every(Number.isNaN), 'no 30 February');
  const r3 = await run(c, 'format k %td\ncount if k == td(15jan2020)'); assert.deepEqual(r3.errs, []); assert.match(r3.text, /\b4\b/);
});

test('reshape: the [D] reshape manual\'s reshape1 example, there and back', async () => {
  const c = await fresh('id,sex,inc80,inc81,inc82,ue80,ue81,ue82\n1,0,5000,5500,6000,0,1,0\n2,1,2000,2200,3300,1,0,0\n3,0,3000,2000,1000,0,0,1\n');
  let r = await run(c, 'reshape long inc ue, i(id) j(year)');
  assert.deepEqual(r.errs, []); assert.deepEqual(c._raw.names, ['id', 'year', 'inc', 'ue', 'sex']);
  assert.deepEqual(col(c, 'year'), [80, 81, 82, 80, 81, 82, 80, 81, 82]); assert.deepEqual(col(c, 'inc'), [5000, 5500, 6000, 2000, 2200, 3300, 3000, 2000, 1000]); assert.deepEqual(col(c, 'ue'), [0, 1, 0, 1, 0, 0, 0, 0, 1]); assert.deepEqual(col(c, 'sex'), [0, 0, 0, 1, 1, 1, 0, 0, 0]);
  assert.match(r.text, /\(j = 80 81 82\)/); assert.match(r.text, /Number of observations\s+3\s+->\s+9/); assert.match(r.text, /inc80 inc81 inc82\s+->\s+inc/);
  r = await run(c, 'reshape wide inc ue, i(id) j(year)');
  assert.deepEqual(r.errs, []); assert.deepEqual(c._raw.names, ['id', 'inc80', 'ue80', 'inc81', 'ue81', 'inc82', 'ue82', 'sex']); assert.deepEqual(col(c, 'inc82'), [6000, 3300, 1000]);
  assert.match(r.text, /year\s+->\s+\(dropped\)/);
  const c2 = await fresh('id,t,y,z\n1,1,5,9\n1,2,6,8\n2,1,7,9\n');
  r = await run(c2, 'reshape wide y z, i(id) j(t)'); assert.deepEqual(r.errs, []); assert.deepEqual(c2._raw.names, ['id', 'y1', 'z1', 'y2', 'z2']); assert.ok(Number.isNaN(col(c2, 'y2')[1]));
  const c3 = await fresh('id,t,y,s\n1,1,5,a\n1,2,6,b\n'); r = await run(c3, 'reshape wide y, i(id) j(t)'); assert.ok(r.errs.some(e => /variable s not constant within id/.test(e)));
  // the Tests ▾ page's code: long with string j, then rename
  const c4 = await fresh('id,a,b\n1,3,4\n2,5,6\n'); r = await run(c4, 'rename (a b) (value_a value_b)\nreshape long value_, i(id) j(measurement) string\nrename value_ value');
  assert.deepEqual(r.errs, []); assert.deepEqual(c4._raw.names, ['id', 'measurement', 'value']); assert.deepEqual(col(c4, 'measurement'), ['a', 'b', 'a', 'b']); assert.deepEqual(col(c4, 'value'), [3, 4, 5, 6]);
});

test('duplicates examples, list, tag and drop', async () => {
  const c = await fresh('id,x,y\n1,0,2\n42,0,2\n42,0,2\n7,1,1\n144,4,4\n144,4,4\n');
  let r = await run(c, 'duplicates list');
  assert.deepEqual(r.errs, []); assert.match(r.text, /Duplicates in terms of all variables/); assert.match(r.text, /\|\s+1\s+2\s+42\s+0\s+2 \|/); assert.match(r.text, /\|\s+2\s+6\s+144\s+4\s+4 \|/);
  r = await run(c, 'duplicates tag id, generate(dup)'); assert.deepEqual(r.errs, []); assert.deepEqual(col(c, 'dup'), [0, 1, 1, 0, 1, 1]);
  r = await run(c, 'duplicates drop x, force'); assert.deepEqual(r.errs, []); assert.match(r.text, /\(3 observations deleted\)/); assert.deepEqual(col(c, 'id'), [1, 7, 144]);
  r = await run(c, 'duplicates drop id'); assert.ok(r.errs.some(e => /force option required/.test(e)));
});
