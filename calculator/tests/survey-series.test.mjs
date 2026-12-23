// Build .148: a survey with one row per respondent (a weekly tracking poll), from text dates to a time series, in the
// console and in the Time series tab, on the shipped bundle:
//   node --test calculator/tests/survey-series.test.mjs
// tsset and xtset stop on a text time or panel variable (r(109)) and on repeated times (r(451)) as Stata does, with the
// lines that work: date(), collapse, tsset …, delta(7); mvdecode changes only the variables listed; list shows dates in
// their formats; assert and isid answer as Stata does. The Time series tab reads wave names such as ns20190718 as weeks
// that start on the waves' own weekday (also when weeks were skipped), reads daily dates as months when Monthly is
// chosen, warns about 999-style codes, offers the share answering a category and says when rows look like survey
// responses; its logged Stata runs in the console and gives the tab's numbers, and its R script gives them in R (the
// R reference below: lm + sandwich::NeweyWest(lag = 2, prewhite = FALSE, adjust = TRUE) on these rows).
// Data: made-up rows only, generated here; nothing real.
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

// a made-up weekly tracking poll: waves start on Thursdays (ns20190718 …), 60 respondents a wave, each interviewed on
// one of the wave's 7 days; wall: 1 agree, 2 disagree, 999 not asked; skip lists waves that were not fielded
function survey(skip = []) {
  let s = 2468; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const states = ['CA', 'KY', 'TX', 'NY', 'FL'], rows = [], d0 = Date.UTC(2019, 6, 18), pad = n => String(n).padStart(2, '0');
  const iso = ms => { const d = new Date(ms); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
  let id = 100000;
  for (let w = 0; w < 20 + skip.length; w++) {
    if (skip.includes(w)) continue;
    const wave = 'ns' + iso(d0 + w * 7 * 864e5).replace(/-/g, '');
    for (let k = 0; k < 60; k++) {
      const day = d0 + w * 7 * 864e5 + Math.floor(r() * 7) * 864e5, sec = Math.floor(r() * 86400), t = new Date(day + sec * 1000);
      const stamp = iso(day) + ' ' + pad(t.getUTCHours()) + ':' + pad(t.getUTCMinutes()) + ':' + pad(t.getUTCSeconds());
      const st = states[Math.floor(r() * 5)], p = 0.35 + 0.01 * w + (st === 'TX' || st === 'KY' ? 0.15 : 0);
      const wall = r() < 0.08 ? 999 : r() < p ? 1 : 2, right = r() < 0.05 ? 999 : r() < 0.4 ? 1 : 2, weight = +(0.4 + r() * 1.6).toFixed(4);
      rows.push([String(++id).padStart(8, '0'), stamp, wave, st, wall, right, weight].join(','));
    }
  }
  return 'response_id,start_date,ns_source_wave,state,wall,right_track,weight\n' + rows.join('\n') + '\n';
}
const CSV = survey();

async function fresh(csv = CSV) {
  const b = Buffer.from(csv), raw = await E.parseCSV(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {}), c = new C();
  c._E = E; c._raw = raw; c.jumpArm = () => {}; c.scrollToLabel = () => {}; c.flash = () => {}; c.notePush = () => {};
  c.state = { ...c.state, screen: 'work', nRows: raw.n, cols: raw.names.map((_, i) => E.profileCol(raw, i)), autoScreen: false, tab: 'one', conLog: [], cpErrs: [], cpOpen: true, dialect: 'stata' };
  return c;
}
// a do-file in the console: its errors and what it printed
async function run(c, text) {
  const e0 = (c.state.cpErrs || []).length, l0 = c.state.conLog.length; c.cpRunMany(text); const t0 = Date.now();
  await new Promise(res => { const tick = () => { if (!c._cpBatch || Date.now() - t0 > 120000) return res(); setTimeout(tick, 40); }; setTimeout(tick, 40); });
  await new Promise(r => setTimeout(r, 150));
  return { errs: (c.state.cpErrs || []).slice(e0).filter(e => e.kind === 'err' && e.msg && !/^end of do-file/.test(e.msg)).map(e => e.msg), text: c.state.conLog.slice(l0).map(d => { try { return c.conTable(d, 'stata') || d.tbl || d.res || ''; } catch (e) { return d.tbl || ''; } }).join('\n') };
}
// the Time series tab with these settings, after Run: what it shows, its logged code and its fitted coefficients
async function tab(st, pre, csv = CSV) {
  const c = await fresh(csv); if (pre) await run(c, pre);
  c.state = { ...c.state, tab: 'ts', cpOpen: false, ...st }; c._memo = {}; c.renderVals(); c.tsRunNow(); const v = c.renderVals();
  const fit = Object.entries(c._memo || {}).find(([k]) => k.startsWith('ts|' + c._tsSig))?.[1];   // the fit of the current settings
  return { c, v, L: c._tsLast, coefs: fit && fit.coefs };
}
// Stata's %9.0g for these estimates: 7 significant digits, no leading 0
const g = v => { const a = Math.abs(v), d = a >= 1 ? Math.max(0, 7 - (Math.floor(Math.log10(a)) + 1)) : 7; return v.toFixed(Math.min(7, d)).replace(/0+$/, '').replace(/\.$/, '').replace(/^(-?)0\./, '$1.'); };
const SHARE = { tsT: 'ns_source_wave', tsY: 'wall', tsU: '', tsRows: 'records', tsStat: 'share', tsShareVals: [1], tsW: 'weight', missingCodes: '999' };

test('weekly waves that skip weeks are weekly, not trading days; their common weekday is found', () => {
  const day = (y, m, d) => E.tsdDayCode(y, m, d), thu = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14, 15].map(k => day(2019, 7, 18) + 7 * k);
  assert.equal(E.tsdDailyKind(Float64Array.from(thu), null, null), 'weekly');
  assert.equal(E.tsdCommonWeekday(Float64Array.from(thu)), 4);
  const trading = []; for (let t = day(2019, 7, 1); trading.length < 40; t++) { const w = new Date(Date.UTC(1960, 0, 1) + t * 864e5).getUTCDay(); if (w > 0 && w < 6) trading.push(t); }
  assert.equal(E.tsdDailyKind(Float64Array.from(trading), null, null), 'trading');
  assert.equal(E.tsdDailyKind(Float64Array.from({ length: 30 }, (_, i) => day(2019, 7, 1) + i), null, null), 'daily');
  assert.equal(E.tsdCommonWeekday(Float64Array.from(trading)), -1);
});

test('console: tsset on text dates and on repeated dates stops as in Stata, with the lines that work', async () => {
  const c = await fresh(survey([5, 12]));
  let r = await run(c, 'tsset start_date');
  assert.match(r.errs[0], /^string variables not allowed in varlist;\nstart_date is a string variable/);
  assert.match(r.errs[0], /gen start_date_d = date\(substr\(start_date, 1, 10\), "YMD"\)\n\s+format start_date_d %td/);
  assert.match(r.errs[0], /collapse \(mean\) y, by\(start_date_d\)/);
  r = await run(c, 'tsset ns_source_wave');
  assert.match(r.errs[0], /date\(substr\(ns_source_wave, 3, 8\), "YMD"\)/);
  assert.match(r.errs[0], /7 days apart: weekly/); assert.match(r.errs[0], /tsset ns_source_wave_d, delta\(7\)/);
  r = await run(c, 'gen day = date(substr(start_date, 1, 10), "YMD")\nformat day %td\ntsset day');
  assert.match(r.errs[0], /^repeated time values in sample\n/); assert.match(r.errs[0], /about 9 rows per day/); assert.match(r.errs[0], /collapse \(mean\) y, by\(day\)/);
  r = await run(c, 'gen lw = L.weight'); assert.match(r.errs[0], /time variable not set/, 'nothing was tsset, so L. is refused');
  r = await run(c, 'xtset state day'); assert.match(r.errs[0], /state is a string variable/); assert.match(r.errs[0], /encode state, generate\(state_id\)\n\s+xtset state_id day/);
  r = await run(c, 'encode state, gen(sid)\nxtset sid day'); assert.match(r.errs[0], /^repeated time values within panel/);
  // the recipe: a date from the wave name, 999 missing in wall only, a 0/1 outcome, one row per wave, tsset … delta(7)
  r = await run(c, 'gen wave_day = date(substr(ns_source_wave, 3, 8), "YMD")\nformat wave_day %td\nreplace wall = . if wall == 999\ngen wall_agree = (wall == 1) if !missing(wall)\npreserve\ncollapse (mean) wall_agree [pw=weight], by(wave_day)\ntsset wave_day, delta(7)\nrestore');
  assert.deepEqual(r.errs, []); assert.match(r.text, /Time variable: wave_day, 18jul2019 to 12dec2019, but with gaps\n\s+Delta: 7 days/);
});

test('console: mvdecode changes only the variables listed and says so as Stata does; ↶ Undo brings the codes back', async () => {
  const c = await fresh(), col = v => c._raw.cols[c._raw.names.indexOf(v)].a, n999 = v => Array.from(col(v)).filter(x => x === 999).length;
  assert.equal(n999('wall'), 97); assert.equal(n999('right_track'), 57);
  const r = await run(c, 'mvdecode wall state, mv(999)');
  assert.deepEqual(r.errs, []); assert.equal(r.text, '        wall: 97 missing values generated\n       state: string variable ignored');
  assert.equal(n999('wall'), 0); assert.equal(n999('right_track'), 57, 'right_track keeps its 999s');
  const r2 = await run(c, 'mvdecode right_track if state == "TX", mv(999=.a)'); assert.match(r2.text, /right_track: \d+ missing values?/);
  c.undo(); c.undo(); assert.equal(n999('wall'), 97); assert.equal(n999('right_track'), 57, 'each ↶ Undo gives back its own step, also for a column an earlier snapshot shared');
  // the same for replace (before .148 the second variable stayed changed after two Undos)
  await run(c, 'replace wall = . if wall == 999'); await run(c, 'replace right_track = . if right_track == 999');
  assert.equal(n999('wall') + n999('right_track'), 0); c.undo(); assert.equal(n999('right_track'), 57); c.undo(); assert.equal(n999('wall'), 97); assert.equal(n999('right_track'), 57);
  const r3 = await run(c, 'mvdecode _all, mv(999)'); assert.deepEqual(r3.errs, []); assert.match(r3.text, /^ +wall: 97 missing values generated$/m); assert.equal(n999('wall') + n999('right_track'), 0, 'mvdecode _all changes every variable, as in Stata (build .154)');
});

test('console: list shows dates in their formats; assert and isid answer as Stata does', async () => {
  const c = await fresh();
  let r = await run(c, 'gen double tc = clock(start_date, "YMDhms")\nformat tc %tc\ngen d = dofc(tc)\nformat d %td\ngen w = wofd(d)\nformat w %tw\ngen mo = mofd(d)\nformat mo %tm\nlist start_date tc d w mo in 1/1');
  assert.deepEqual(r.errs, []); assert.match(r.text, /2019-07-19 11:08:52 +19jul2019 11:08:52 +19jul2019 +2019w29 +2019m7/);
  r = await run(c, 'assert weight > 0\nassert !missing(response_id)'); assert.deepEqual(r.errs, []);
  r = await run(c, 'assert wall == 1'); assert.equal(r.errs[0], '625 contradictions in 1,200 observations\nassertion is false');
  r = await run(c, 'assert wall == 1, rc0'); assert.deepEqual(r.errs, []); assert.match(r.text, /625 contradictions in 1,200 observations\nassertion is false/);
  r = await run(c, 'assert wall < 3 if wall != 999\nbysort state: assert weight < 5'); assert.deepEqual(r.errs, []);
  r = await run(c, 'bysort state: assert _N > 1'); assert.deepEqual(r.errs, []); r = await run(c, 'bysort state: assert _n == 1'); assert.match(r.errs[0], /^\d+ contradictions in \d+ by-groups\nassertion is false$/);   // build .154
  r = await run(c, 'isid response_id'); assert.deepEqual(r.errs, []);
  r = await run(c, 'isid state'); assert.equal(r.errs[0], 'variable state does not uniquely identify the observations');
  r = await run(c, 'isid state ns_source_wave'); assert.equal(r.errs[0], 'variables state and ns_source_wave do not uniquely identify the observations');
  r = await run(c, 'replace wall = . if wall == 999\nisid wall'); assert.equal(r.errs[0], 'variable wall should never be missing');
  // a failing assert stops the do-file, as in Stata
  r = await run(c, 'assert weight > 1\ngen never = 1'); assert.ok(!c._raw.names.includes('never'));
});

test('Time series tab: wave names are weeks from the waves\' weekday; Monthly reads daily dates; codes and survey rows are flagged', async () => {
  let { v } = await tab({ tsT: 'ns_source_wave', tsY: 'wall', tsU: '' });
  assert.match(v.tsTimeHint, /read as weekly \(weeks from Thursday\) periods \(e\.g\. "ns20190718" → 2019-07-18\)/);
  assert.ok(v.tsHasCodeWarn); assert.match(v.tsCodeWarn, /"wall" has 97 values of 999, far outside its other values \(1 to 2\)/); assert.equal(v.tsCodeFixLabel, 'Treat 999 as missing in wall');
  assert.ok(v.tsHasRowsHint); assert.match(v.tsRowsHint, /^About 60 rows per week \(median\): this looks like survey responses/);
  ({ v } = await tab({ tsT: 'ns_source_wave', tsY: 'wall', tsU: '' }, 'mvdecode wall, mv(999)'));
  assert.ok(!v.tsHasCodeWarn, 'no warning once 999 is missing');
  // skipped weeks (two waves not fielded) stay weekly, not trading days
  const raw = await E.parseCSV((b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))(Buffer.from(survey([5, 12]))), () => {});
  const k = E.tsdDailyKind(E.tsdReadText(raw.cols[raw.names.indexOf('ns_source_wave')].a).codes, null, null); assert.equal(k, 'weekly');
  ({ v } = await tab({ tsT: 'start_date', tsY: 'wall', tsU: '', tsFreq: 'monthly' }));
  assert.match(v.tsTimeHint, /read as monthly periods \(e\.g\. "2019-07-19 11:08:52" → 2019-07\)\. Several dates share each month/);
  assert.doesNotMatch(String(v.tsEmptyText), /not numeric/);
  ({ v } = await tab({ tsT: 'start_date', tsY: 'wall', tsU: '', tsFreq: 'generic' }));
  assert.match(String(v.tsEmptyText), /holds daily dates, which cannot be read as integer periods\. Choose Daily, Weekly, Monthly, Quarterly or Annual above/);
  // the share answering a category: its chips, and what Run needs
  ({ v } = await tab({ ...SHARE, tsShareVals: [] }));
  assert.ok(v.tsShare); assert.deepEqual(v.tsShareBtns.map(b => b.label), ['1 (575)', '2 (528)']); assert.match(String(v.tsEmptyText), /Choose the answer\(s\) that count/);
});

test('Time series tab: its logged Stata runs in the console and gives the tab\'s numbers; its R gives them in R', async () => {
  const cases = [
    [{ ...SHARE, tsEv: '2019-10-03' }, ''],
    [SHARE, ''],
    [{ tsT: 'start_date', tsY: 'wall_agree', tsU: '', tsRows: 'records', tsFreq: 'monthly', tsW: 'weight' }, 'mvdecode wall, mv(999)\ngen wall_agree = (wall == 1) if !missing(wall)'],
    [{ tsT: 'start_date', tsY: 'wall_agree', tsU: '', tsRows: 'records', tsFreq: 'weekly' }, 'mvdecode wall, mv(999)\ngen wall_agree = (wall == 1) if !missing(wall)'],
    [{ tsT: 'wave_day', tsY: 'wall_agree', tsU: '', tsRows: 'records', tsW: 'weight' }, 'mvdecode wall, mv(999)\ngen wall_agree = (wall == 1) if !missing(wall)\ngen wave_day = date(substr(ns_source_wave, 3, 8), "YMD")\nformat wave_day %td']
  ];
  for (const [st, pre] of cases) {
    const { L, coefs } = await tab(st, pre);
    assert.ok(L && coefs && coefs.length >= 2, 'the tab fitted ' + JSON.stringify(st));
    assert.doesNotMatch(L.stata, /%tw/, 'the app\'s 7-day weeks are never labelled with Stata\'s %tw');
    const c2 = await fresh(); if (pre) await run(c2, pre);
    const r = await run(c2, L.stata);
    assert.deepEqual(r.errs, [], 'the logged Stata runs: ' + JSON.stringify(st));
    for (const k of coefs) { assert.ok(r.text.includes(g(k.b)), k.term + ' ' + g(k.b) + ' in the console (' + JSON.stringify(st) + ')'); assert.ok(r.text.includes(g(k.se)), k.term + ' SE ' + g(k.se)); }
  }
  // choosing other answers refits (the prepared series is keyed on them): with 999 missing, the share answering 2 is one
  // minus the share answering 1 each week, so its constant is 1 − the first and its trend the first's negative
  { const { c, coefs: c1 } = await tab(SHARE); c.setState({ tsShareVals: [2] }); c.renderVals(); c.tsRunNow(); const v2 = c.renderVals(); const f2 = Object.entries(c._memo || {}).find(([k]) => k.startsWith('ts|' + c._tsSig))?.[1];
    assert.match(String(v2.tsPrepared), /share with wall = 2, weighted by weight/);
    assert.ok(Math.abs(f2.coefs[0].b - (1 - c1[0].b)) < 1e-12 && Math.abs(f2.coefs[1].b + c1[1].b) < 1e-12, 'share(2) = 1 − share(1)');
    c.setState({ tsShareVals: [1, 2] }); c.renderVals(); c.tsRunNow(); c.renderVals(); assert.match(c.state.tsRunMsg, /The outcome does not vary: it is 1 in every period/); }
  // what the scripts say: ns20190718 read as in the app, weeks from Thursday as dates with delta(7), one mvdecode line
  const { L, coefs } = await tab({ ...SHARE, tsEv: '2019-10-03' });
  assert.match(L.stata, /\(\?:\[a-z_\]\{1,16\}\[-_\]\?\)\?\(\[0-9\]\{4\}\)/);
  assert.match(L.stata, /replace gmts_time = floor\(\(gmts_time - 6\)\/7\)   \/\/ weeks starting on Thursday/);
  assert.match(L.stata, /replace gmts_time = 7\*gmts_time \+ 6 .*\nformat gmts_time %td/); assert.match(L.stata, /tsset gmts_time, delta\(7\)/);
  assert.match(L.stata, /^mvdecode _all, mv\(999\)$/m); assert.doesNotMatch(L.stata, /replace response_id = \./);
  assert.match(L.stata, /gen double gmts_outcome = \(wall == 1\) if !missing\(wall\)\n/); assert.match(L.stata, /collapse \(mean\) gmts_outcome \[pw=weight\]/);
  assert.match(L.stata, /gen double gmts_trend = \(gmts_time - 21748\)\/7/); assert.match(L.stata, /gen double gmts_since = max\(0,\(gmts_time-gmts_event\)\/7\)/);
  assert.match(L.r, /out <- floor\(\(out - 6\) \/ 7\)   # weeks starting on Thursday/); assert.match(L.r, /as\.numeric\(d\[\["wall"\]\] %in% c\(1\)\)/);
  // R (lm + sandwich::NeweyWest, the tab's R script run on these rows): (Intercept) .4426514 (.025523), trend .0074915
  // (.0037281), post -.0428698 (.029368), since .0116159 (.0050124)
  const R = [[0.4426514, 0.025523], [0.0074915, 0.0037281], [-0.0428698, 0.029368], [0.0116159, 0.0050124]];
  coefs.forEach((k, i) => { assert.ok(Math.abs(k.b - R[i][0]) < 1e-7, k.term + ' vs R'); assert.ok(Math.abs(k.se - R[i][1]) < 1e-6, k.term + ' SE vs R'); });
});

// build .149: weeks with no survey stop the run until they are filled, or the user chooses "Fit with the gaps": the
// observed weeks are fitted, the trend still counts the missing ones, a lag or change right after a gap is missing
// (Stata's L. and D.), and newey takes force, whose Newey–West sums run over the observed weeks in time order. R
// reference (the tab's R script run in R; lm + sandwich::NeweyWest on the rows), two weeks not fielded:
//   level: (Intercept) .4268882 (.0247701), trend .0090017 (.0021003)
//   AR1 + event 2019-10-03: (Intercept) .6439657 (.1201416), trend .0065587 (.0068528), post -.0207681 (.0787281),
//   since .0133105 (.0074192), lag -.4130316 (.2894989)
test('Time series tab: weeks with no survey — fit with the gaps, as Stata\'s newey …, force, and R', async () => {
  const GAP = survey([5, 12]);
  let { c, L, coefs } = await tab(SHARE, '', GAP);
  assert.match(c.state.tsRunMsg, /^Not run: 2 missing period\(s\) inside the analysis range[\s\S]*choose “Fit with the gaps” there/);
  // build .154: standard errors from the pairs of periods that are both observed, as Stata 19's newey …, force prints
  // (S5-ts-newey, S5-ts-tab-yeargap); the references are R 4 running the script the page logs
  const cases = [
    [{ ...SHARE, tsGapFit: true }, [[0.4268882, 0.0271584], [0.0090017, 0.0021786]]],   // build .154: the sums pair periods by time, as Stata 19 does (S5-ts-newey); checked in R by hand
    [{ ...SHARE, tsGapFit: true, tsAr1: true, tsEv: '2019-10-03' }, [[0.6439657, 0.1192625], [0.0065587, 0.0058455], [-0.0207681, 0.0795569], [0.0133105, 0.0072662], [-0.4130316, 0.2683891]]],
    [{ ...SHARE, tsGapFit: true, tsTr: 'diff' }, null],
    [{ ...SHARE, tsGapFit: true, tsTr: 'pct', tsAr1: true }, null],
    [{ ...SHARE, tsGapFit: true, tsU: 'state', tsAll: true }, null]
  ];
  for (const [st, R] of cases) {
    ({ c, L, coefs } = await tab(st, '', GAP));
    assert.ok(coefs && coefs.length >= 2, 'the tab fits with the gaps: ' + JSON.stringify(st));
    const fit = Object.entries(c._memo || {}).find(([k]) => k.startsWith('ts|' + c._tsSig))[1];
    assert.ok(fit.gaps && fit.lb === null && fit.acf === null && Number.isNaN(fit.dw) && fit.adf.every(a => a.error), 'the tests that need consecutive periods are left out');
    if (st.tsU) assert.match(L.stata, /\nregress gmts_outcome c\.gmts_trend i\.gmts_unit, vce\(cluster gmts_unit\)\n/);
    else assert.match(L.stata, /\* missing periods stay missing; force: [^\n]*\nnewey gmts_outcome [^\n]*, lag\(\d+\) force\n/);
    const c2 = await fresh(GAP), r = await run(c2, L.stata);
    assert.deepEqual(r.errs, [], 'the logged Stata runs: ' + JSON.stringify(st));
    assert.match(r.text, /Time variable: gmts_time, 18jul2019 to 12dec2019, but with gaps/);
    if (!st.tsU) for (const k of coefs) assert.ok(r.text.includes(g(k.b)) && r.text.includes(g(k.se)), k.term + ' ' + g(k.b) + ' (' + g(k.se) + ') in the console: ' + JSON.stringify(st));
    if (R) coefs.forEach((k, i) => { assert.ok(Math.abs(k.b - R[i][0]) < 1e-7 && Math.abs(k.se - R[i][1]) < 1e-6, k.term + ' vs R: ' + k.b + ' (' + k.se + ')'); });
  }
  // with AR1 a lag right after a gap is missing: 20 weeks, 1 lost at the start and 2 after the gaps → 17 rows; R's lag
  // is looked up by time, as Stata's L.
  ({ c, L } = await tab({ ...SHARE, tsGapFit: true, tsAr1: true }, '', GAP));
  assert.match(L.r, /d\[\["gmts_lag"\]\] <- d\[\["gmts_outcome"\]\]\[match\(paste\(d\[\["gmts_unit"\]\], d\[\["gmts_time"\]\] - 1\), paste\(d\[\["gmts_unit"\]\], d\[\["gmts_time"\]\]\)\)\]/);
  assert.equal(Object.entries(c._memo || {}).find(([k]) => k.startsWith('ts|' + c._tsSig))[1].n, 17);
});

test('console: time-series operators after any operator and in if conditions; quoted text is left alone', async () => {
  const c = await fresh();
  const r = await run(c, 'gen wave_day = date(substr(ns_source_wave, 3, 8), "YMD")\ncollapse (mean) weight, by(wave_day)\ntsset wave_day, delta(7)\ngen double a = weight - L.weight\ngen double b = weight-L.weight\ngen double p = 100*(weight/L.weight-1)\ngen double q = weight if L.weight != 0\nreplace q = . if L.weight == 0\ngen s = "Washington D.C."\nassert a == b if !missing(a)\ncount if D.weight > 0');
  assert.deepEqual(r.errs, []);
  const col = v => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);
  assert.equal(col('b').filter(Number.isFinite).length, 19); assert.equal(col('p').filter(Number.isFinite).length, 19);
  assert.deepEqual(c._raw.cols[c._raw.names.indexOf('s')].a.slice(0, 1), ['Washington D.C.']);
});

