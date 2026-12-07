// Timelines over dates (build .125): node --test calculator/tests/timeline-dates.test.mjs
// A survey fielded every day stores its date as text (2020-03-02 10:15:00), as a wave folder (ns20200302,
// ns20200302_parallel) or as a number written yyyymmdd (20200302). On a synthetic file of 1,200 respondents over the first
// half of 2020, Charts → Timeline must list these variables under Over (time), count them by day, week (Monday to Sunday),
// month, quarter or year, and give the same weighted means as a plain calculation from the calendar (JavaScript's Date,
// independent of the calculator's day codes). From / To take dates; the axis, the tooltips and the data table speak in dates.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as V from './validation/runner.mjs';
import { tsdReadText } from '../src/ts-dates.mjs';

// the synthetic survey: day i of 2020 (Jan 1 + i), one answer y (0/1), an opinion coded 1 / 2 / 9 (9 = Don't know), a weight
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const N = 1200, rows = [], day0 = Date.UTC(2020, 0, 1), iso = ms => new Date(ms).toISOString().slice(0, 10);
for (let i = 0; i < N; i++) {
  const ms = day0 + Math.floor(rnd() * 182) * 86400000, d = iso(ms), hh = String(Math.floor(rnd() * 24)).padStart(2, '0');
  const y = rnd() < 0.3 + 0.3 * (ms - day0) / (182 * 86400000) ? 1 : 0, op = rnd() < 0.1 ? 9 : rnd() < 0.55 ? 1 : 2, w = (0.5 + rnd()).toFixed(3);
  rows.push({ start: d + ' ' + hh + ':05:00', wave: 'ns' + d.replace(/-/g, '') + (rnd() < 0.1 ? '_parallel' : ''), ymd: d.replace(/-/g, ''), y, op, w: +w, name: 'resp' + i, ms, q2: ms < Date.UTC(2020, 3, 1) ? (i % 3 ? 1 : 2) : 888 });
}
const csv = 'start,wave,ymd,y,op,w,name,q2\n' + rows.map(r => [r.start, r.wave, r.ymd, r.y, r.op, r.w, r.name, r.q2].join(',')).join('\n');
const c = await V.open(Buffer.from(csv), 'daily.csv'), { E } = await V.load();
c.state = { ...c.state, tab: 'plots', weightVar: '' };
// q2 was asked until March; later rows carry 888 = Not asked (as Nationscape codes a question a wave did not ask)
c._raw.vlabs = Object.assign({}, c._raw.vlabs, { q2: new Map([[1, 'Agree'], [2, 'Disagree'], [888, 'Not Asked']]) });
const build = pg => { c.state = { ...c.state, plotKind: 'line', csPages: { line: pg } }; c.clearMemo(); return c.cbBuild('line'); };
// the reference: group the rows by a calendar key and take the (weighted) mean of y
const mondayOf = ms => { const dw = (new Date(ms).getUTCDay() + 6) % 7; return iso(ms - dw * 86400000); };
const ref = (key, weighted, keep = () => true) => { const m = new Map(); for (const r of rows) { if (!keep(r)) continue; const k = key(r.ms), e = m.get(k) || [0, 0, 0]; const w = weighted ? r.w : 1; e[0] += w * r.y; e[1] += w; e[2]++; m.set(k, e); } return new Map([...m].sort().map(([k, e]) => [k, { y: e[0] / e[1], n: e[2] }])); };
const near = (a, b, tag) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), tag + ': ' + a + ' vs ' + b);
const check = (res, R, tag, scale = 1) => { const m = res.models[0], s = m.series[0]; assert.equal(s.pts.length, R.size, tag + ' points');
  [...R].forEach(([k, e], i) => { assert.equal(m.table[i][1], k, tag + ' table date'); near(s.pts[i].y, scale * e.y, tag + ' ' + k); assert.equal(s.pts[i].n, e.n, tag + ' n ' + k); }); };

test('date variables are offered under Over (time) and read as days', () => {
  const names = c.cbTimeVars().map(v => v.name);
  for (const v of ['start', 'wave', 'ymd', 'y']) assert.ok(names.includes(v), v + ' listed');
  assert.ok(!names.includes('name'), 'a text variable that is not dates is not listed');
  const d = c.cbDateOf('start'); assert.equal(d.kind, 'day'); assert.equal(d.n, N); assert.equal(d.from, 'text');
  assert.equal(c.cbDateOf('wave').n, N, 'ns20200302_parallel reads as 2 Mar 2020');
  assert.equal(c.cbDateOf('ymd').from, 'yyyymmdd'); assert.equal(c.cbDateOf('name'), null);
  assert.deepEqual([...c.cbDateOf('ymd').codes], [...d.codes], 'yyyymmdd numbers give the same days as the text');
  const one = v => { const r = tsdReadText([v]); return [r.freq, r.codes[0]]; };
  assert.deepEqual(one('ns20200402_parallel'), ['daily', 22007]); assert.deepEqual(one('ns20200402.dta'), ['daily', 22007]); assert.deepEqual(one('20200402'), ['daily', 22007]);
  { const r = tsdReadText(['phase_3_v20210301']); assert.equal(r.invalid, 1, 'a phase folder with a version date is not a date'); assert.equal(r.freq, ''); }
  assert.equal(one('ns20200231')[1], NaN, 'no 31 February');
});

test('weekly, monthly, quarterly and daily means agree with the calendar, weighted and not', () => {
  check(build({ x: 'start', y: 'y', stat: 'mean', tstep: 'week' }), ref(mondayOf, false), 'week');
  c.state = { ...c.state, weightVar: 'w' };
  check(build({ x: 'start', y: 'y', stat: 'mean', tstep: 'week' }), ref(mondayOf, true), 'weighted week');
  check(build({ x: 'start', y: 'y', stat: 'mean', tstep: 'month' }), ref(ms => iso(ms).slice(0, 7), true), 'weighted month');
  check(build({ x: 'start', y: 'y', stat: 'pct', tstep: 'quarter' }), ref(ms => { const d = new Date(ms); return d.getUTCFullYear() + 'q' + (Math.floor(d.getUTCMonth() / 3) + 1); }, true), 'weighted quarter %', 100);
  check(build({ x: 'wave', y: 'y', stat: 'mean', tstep: 'day' }), ref(iso, true), 'weighted wave by day');
  check(build({ x: 'ymd', y: 'y', stat: 'mean', tstep: 'week' }), ref(mondayOf, true), 'yyyymmdd by week');
  c.state = { ...c.state, weightVar: '' };
});

test('the step chosen by itself has 100 or more people a point; the axis, table and titles speak in dates', () => {
  const res = build({ x: 'start', y: 'y', stat: 'mean' }), m = res.models[0];
  assert.equal(c.cbTimeOf('start', {}).step, 'month', '26 weeks of about 46 people are too few; 6 months of 200 are not');
  assert.deepEqual(m.xDate, { kind: 'month', step: 'month' }); assert.equal(m.headers[1], 'Month (start)'); assert.equal(m.xTitle, 'start, by month');
  assert.match(c.cbAutoTitle('line', { x: 'start', y: 'y' }), /by month$/);
  const sc = E.cbScene(m, { width: 900 }); for (const lab of ['Jan 2020', 'Mar 2020', 'Jun 2020']) assert.ok(sc.markup.includes('>' + lab + '<'), 'tick ' + lab);
  const wk = build({ x: 'start', y: 'y', stat: 'mean', tstep: 'week' }).models[0], s2 = E.cbScene(wk, { width: 900 });
  const tip = E.cbDateLab(wk.series[0].pts[0].x, wk.xDate, 'long'); assert.equal(tip, 'week of 30 Dec 2019', '1 Jan 2020 was a Wednesday');
  assert.ok(s2.markup.includes(tip), 'the tooltip names the week');
  assert.equal(E.cbDateIso(22007, { kind: 'day' }), '2020-04-02'); assert.equal(E.cbDateIso(723, { kind: 'month' }), '2020-04'); assert.equal(E.cbDateIso(241, { kind: 'quarter' }), '2020q2');
});

test('calendar ticks fit the width: days for ten days, years for decades', () => {
  const w = s => s.length * 7;
  const a = E.cbDateTicks(22000, 22009, { kind: 'day', step: 'day' }, 1200, w); assert.equal(a.fmt, 'day'); assert.equal(a.ticks.length, 10);
  const a2 = E.cbDateTicks(22000, 22009, { kind: 'day', step: 'day' }, 700, w); assert.equal(a2.ticks.length, 5, 'every other day when ten labels do not fit');
  const b = E.cbDateTicks(14610, 25567, { kind: 'day', step: 'week' }, 600, w); assert.equal(b.fmt, 'year'); assert.ok(b.ticks.every(t => E.cbDateLab(t, { kind: 'day' }, 'year').length === 4 && E.cbDateIso(t, { kind: 'day' }).endsWith('-01-01')), 'years start on 1 January');
  const q = E.cbDateTicks(240, 251, { kind: 'quarter', step: 'quarter' }, 900, w); assert.equal(q.fmt, 'quarter'); assert.equal(E.cbDateLab(q.ticks[0], { kind: 'quarter' }, 'quarter'), '2020 Q1');
});

test('From and To take dates; a To month counts all of it; a bad date says how to write one', () => {
  const res = build({ x: 'start', y: 'y', stat: 'mean', tstep: 'week', t0: '2020-02-05', t1: '2020-03' }), xs = res.models[0].table.map(r => r[1]);
  assert.equal(xs[0], '2020-02-03', 'the week holding 5 Feb starts on Monday 3 Feb'); assert.equal(xs[xs.length - 1], '2020-03-30', 'the week holding 31 Mar');
  const m = build({ x: 'start', y: 'y', stat: 'mean', tstep: 'month', t0: '2020q2', t1: '2020' }).models[0].table.map(r => r[1]);
  assert.deepEqual(m, ['2020-04', '2020-05', '2020-06']);
  assert.throws(() => build({ x: 'start', y: 'y', stat: 'mean', t0: 'spring' }), /From: “spring” is not a date/);
});

test('the % giving each answer by week, Don\'t know left out; the notes on few people and on coverage', () => {
  c.state = { ...c.state, cols: c.state.cols };
  const res = build({ x: 'start', y: 'op', stat: 'each', tstep: 'day', drop: ['9'] }), m = res.models[0];
  assert.deepEqual(m.series.map(s => s.key).sort(), ['1', '2']);
  assert.match(m.note, /points rest on fewer than 30 people, for example \d+ Jan 2020 \(n = \d+\)/); assert.match(m.note, /choose a longer Time step/);
  assert.match(m.note, /start is read as text dates and counted by day\./);
  const one = build({ x: 'start', y: 'y', stat: 'mean', tstep: 'month', t0: '', t1: '' }).models[0]; assert.doesNotMatch(one.note, /has values only/);
});

test('Print in console: Stata and R read the date and count it by the same step (R run when installed)', async () => {
  const { execFileSync } = await import('node:child_process'); const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path');
  const pg = { x: 'start', y: 'y', stat: 'mean', tstep: 'week', t0: '2020-02-05', t1: '2020-03' }; c.state = { ...c.state, weightVar: '' };
  const code = c.cpChartCmd('line', pg);
  for (const ln of ['preserve', 'generate double _day = date(substr(start, 1, 10), "YMD")', 'generate double _time = _day - mod(dow(_day) + 6, 7)', 'format _time %td', 'keep if _time >= 21948 & _time <= 22004', 'collapse (mean) y, by(_time)', 'twoway line y _time', 'restore'])
    assert.ok(code.stata.includes(ln), 'Stata has: ' + ln + '\n' + code.stata);
  assert.match(code.stata, /from week of 3 Feb 2020 to week of 30 Mar 2020/);
  const wave = c.cpChartCmd('line', { x: 'wave', y: 'y', stat: 'mean', tstep: 'month' }).stata, ymd = c.cpChartCmd('line', { x: 'ymd', y: 'y', stat: 'mean', tstep: 'quarter' }).stata;
  assert.match(wave, /date\(ustrregexs\(0\), "YMD"\) if ustrregexm\(wave, "\[0-9\]\{8\}"\)/); assert.match(wave, /generate _time = mofd\(_day\)/);
  assert.match(ymd, /date\(string\(ymd, "%8\.0f"\), "YMD"\)/); assert.match(ymd, /generate _time = qofd\(_day\)/);
  let rs = null; try { rs = execFileSync('Rscript', ['--version'], { stdio: 'pipe' }) && 'Rscript'; } catch (e) { rs = null; }
  if (!rs) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tl-')), f = path.join(dir, 'd.csv'); fs.writeFileSync(f, csv);
  for (const [x, step, t0, t1] of [['start', 'week', '2020-02-05', '2020-03'], ['wave', 'month', '', ''], ['ymd', 'quarter', '', ''], ['start', 'day', '2020-06-01', '']]) {
    const p2 = { x, y: 'y', stat: 'mean', tstep: step, t0, t1 }, r = c.cpChartCmd('line', p2).r.split('\n').filter(l => !/ggplot/.test(l)).join('\n');
    const out = execFileSync('Rscript', ['-e', 'df <- read.csv(' + JSON.stringify(f) + ', colClasses = c(start = "character", wave = "character"))\n' + r + '\nwrite.csv(a, stdout(), row.names = FALSE)'], { encoding: 'utf8' });
    const got = out.trim().split('\n').slice(1).map(l => l.split(',')), m = build(p2).models[0];
    assert.equal(got.length, m.table.length, x + ' by ' + step + ': rows');
    got.forEach((g, i) => { const want = m.table[i]; const t = g[0].replace(/"/g, ''); assert.ok(t === want[1] || t === want[1] + '-01' || (step === 'quarter' && t.slice(0, 4) === want[1].slice(0, 4)), x + ' ' + step + ' date ' + t + ' vs ' + want[1]); near(+g[1], want[2], x + ' ' + step + ' ' + t); });
  }
});

test('“Not Asked” (888) is not an answer: left out of the % by default, back with Leave out → nothing; the coverage note', () => {
  const res = build({ x: 'start', y: 'q2', stat: 'each', tstep: 'month' }), m = res.models[0];
  assert.deepEqual(m.series.map(s => s.key).sort(), ['Agree', 'Disagree']); assert.match(m.subtitle, /left out: Not Asked/);
  const agree = m.series.find(s => s.key === 'Agree'); assert.deepEqual(agree.pts.map(p => E.cbDateIso(p.x, m.xDate)), ['2020-01', '2020-02', '2020-03']);
  const R = ref(ms => iso(ms).slice(0, 7), false, r => r.q2 !== 888); let k = 0; for (const [mo] of R) { const sub = rows.filter(r => iso(r.ms).slice(0, 7) === mo && r.q2 !== 888); near(agree.pts[k++].y, 100 * sub.filter(r => r.q2 === 1).length / sub.length, 'Agree ' + mo); }
  assert.match(m.note, /q2 has values only from Jan 2020 to Mar 2020, while start runs from Jan 2020 to Jun 2020/);
  const all = build({ x: 'start', y: 'q2', stat: 'each', tstep: 'month', drop: [] }).models[0];
  assert.deepEqual(all.series.map(s => s.key).sort(), ['Agree', 'Disagree', 'Not Asked']); assert.match(all.subtitle, /nothing left out/);
});

test('Print in console leaves out what the page leaves out', () => {
  const st = c.cpChartCmd('line', { x: 'start', y: 'q2', stat: 'each', tstep: 'month' }).stata;
  assert.match(st, /tabulate q2 if !inlist\(q2, 888\), generate\(_a\)/);
  assert.match(c.cpChartCmd('line', { x: 'start', y: 'q2', stat: 'each', tstep: 'month', drop: [] }).stata, /tabulate q2, generate\(_a\)/);
});

test('Stata dates: %td, %tc and %tm (read as text) and %tq (kept as a number) give the same timeline as the text date', async () => {
  const fs = await import('node:fs'), d = await V.open(fs.readFileSync(new URL('./data/timeline-dates.dta', import.meta.url)), 'timeline-dates.dta');
  d.state = { ...d.state, tab: 'plots', weightVar: '' };
  const b2 = pg => { d.state = { ...d.state, plotKind: 'line', csPages: { line: pg } }; d.clearMemo(); return d.cbBuild('line').models[0]; };
  assert.equal(d.cbDateOf('qtr').from, 'format'); assert.equal(d.cbDateOf('qtr').kind, 'quarter'); assert.equal(d.cbDateFmt('qtr'), 'q');
  assert.ok(d.cbIsDate('qtr') && d.cbIsDate('day') && !d.cbIsDate('y'));
  const ref = b2({ x: 'daytxt', y: 'y', stat: 'mean', tstep: 'quarter' }).table;
  for (const v of ['day', 'clock', 'mon', 'qtr']) assert.deepEqual(b2({ x: v, y: 'y', stat: 'mean', tstep: 'quarter' }).table, ref, v + ' by quarter');
  assert.deepEqual(b2({ x: 'clock', y: 'y', stat: 'mean', tstep: 'week' }).table, b2({ x: 'daytxt', y: 'y', stat: 'mean', tstep: 'week' }).table, '%tc by week');
  assert.match(b2({ x: 'qtr', y: 'y', stat: 'mean' }).note, /qtr is read as Stata dates \(%tq\)/);
  assert.match(d.cpChartCmd('line', { x: 'qtr', y: 'y', stat: 'mean', tstep: 'year' }).stata, /generate double _day = dofq\(qtr\)\nformat _day %td\ngenerate _time = year\(_day\)/);
});
