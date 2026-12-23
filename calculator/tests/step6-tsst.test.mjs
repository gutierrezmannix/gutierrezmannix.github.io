// Build .154: time series and survival in the console. The expected values are those Stata 19 printed for the check pack,
// part 5 (cases S5-ts-*, on the same made-up data, tests/stata-cert/part5-cases.json), unless the test names the manual or R.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as V from './validation/runner.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), CASES = JSON.parse(fs.readFileSync(path.join(HERE, 'stata-cert/part5-cases.json'), 'utf8'));
const web = async f => { const b = await V.dataset('https://www.stata-press.com/data/r19/' + f); return b ? V.open(b, f) : null; };
const data = id => { const q = CASES.find(c => c.id === id); return V.open(q.csv ? Buffer.from(q.csv) : fs.readFileSync(path.join(HERE, 'stata-cert/data', q.data)), 'data.csv'); };
const go = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); return { error: r.error || '', text: (r.added || []).map(d => V.logText(c, d)).join('\n') }; };
const out = async (c, s) => { const r = await go(c, s); if (r.error) throw new Error(s + ' → ' + r.error); return r.text; }, no = async (c, s, re) => assert.match((await go(c, s)).error, re, s);
const has = (t, ...L) => { const q = t.replace(/ +/g, ' '); for (const l of L) assert.ok(q.includes(l.replace(/ +/g, ' ')), 'missing: ' + l + '\n' + t); };
const col = (c, v) => { const a = c._raw.cols[c._raw.names.indexOf(v)].a, P = c.obsPos(); return P ? P.idx.map(i => a[i]) : Array.from(a); };

test('tsset: units, delta() in all its forms, the format it leaves, and Stata\'s messages', async () => {
  let c = await data('S5-ts-tsset');
  await no(c, 'tsset', /^(error: )?time variable not set, use tsset varname \.\.\./); await no(c, 'tsset s', /string variables not allowed in varlist;\ns is a string variable/); await no(c, 'tsset half', /time variable must contain only integer values/);
  await no(c, 'tsset m', /repeated time values in sample/); await no(c, 'tsset t, delta(0)', /delta\(0\) evaluates to zero/); await no(c, 'tsset t, bogus', /option bogus not allowed/); await no(c, 'xtset', /panel variable not set; use xtset varname \.\.\./);
  c = await data('S5-ts-units'); await out(c, 'generate d = date(s, "YMD")\nformat d %td');
  has(await out(c, 'tsset d'), 'Time variable: d, 01jan2020 to 19feb2020, but with gaps', 'Delta: 1 day');
  for (const s of ['delta(7)', 'delta(7 days)', 'delta((3+4))', 'delta((3+4) days)']) { const t = await out(c, 'tsset d, ' + s); has(t, 'Delta: 7 days'); assert.doesNotMatch(t, /gap/); }
  await no(c, 'tsset d, delta(1 week)', /option delta\(1 week\) invalid for %td time variable/);
  await out(c, 'generate w = _n'); assert.equal(await out(c, 'tsset w, weekly'), 'Time variable: w, 1960w2 to 1960w9\n        Delta: 1 week');
  assert.equal(await out(c, 'tsset w, halfyearly'), 'warning: Variable w had been formatted %tw (a weekly period), and you asked\n         for a halfyearly period. Are you sure that is what you want? Format\n         has been changed. w is now formatted %th.\n\nTime variable: w, 1960h2 to 1964h1\n        Delta: 1 halfyear');
  has(await out(c, 'tsset w, format(%tm)'), 'Time variable: w, 1960m2 to 1960m9'); assert.match(await out(c, 'describe w'), /w\s+float\s+%tm/);
  assert.equal(c._raw.vfmts.w, '%tm'); has(await out(c, 'tsset'), 'Time variable: w, 1960m2 to 1960m9', 'Delta: 1 month');
});
test('clock times: delta(1 hour) on dates written with dots ([TS] tsset, example 6)', async t => {
  const c = await web('tssetxmpl4.dta'); if (!c) return t.skip('no dataset');
  await out(c, 'generate double t = clock(time, "MDY hm")\nformat t %tc');
  assert.equal(await out(c, 'tsset t, delta(1 hour)'), 'Time variable: t, 13feb2007 08:00:00 to 13feb2007 14:00:00\n        Delta: 1 hour');
  await out(c, 'generate dp = D.price'); assert.deepEqual(col(c, 'dp').slice(1), [15, 5, -5, 5, 5, 5]);
  has(await out(c, 'tsset t, delta(30 minutes)'), 'but with gaps', 'Delta: 30 minutes');
  assert.equal(c.cdParse('08:00:12.5', 'hms').s, 12.5);   // the seconds keep their decimals
});
test('xtset: the panel variable alone, both alone, and xtreg after xtset id ([XT] xtreg, example 1)', async t => {
  const c = await data('S5-ts-xtset');
  assert.equal(await out(c, 'xtset id'), 'Panel variable: id (unbalanced)'); assert.equal(await out(c, 'xtset'), 'Panel variable: id (unbalanced)');
  const three = 'Panel variable: id (unbalanced)\n Time variable: year, 2001 to 2005, but with a gap\n         Delta: 1 unit'; assert.equal(await out(c, 'xtset id year'), three); assert.equal(await out(c, 'xtset'), three);
  // rows removed by drop are not there: balanced, weakly balanced, strongly balanced
  await out(c, 'drop if id > 3'); assert.equal(await out(c, 'xtset id'), 'Panel variable: id (balanced)'); has(await out(c, 'xtset id year'), 'id (weakly balanced)', '2001 to 2005'); assert.doesNotMatch(await out(c, 'xtset'), /gap/);
  await out(c, 'drop if id == 3'); has(await out(c, 'xtset id year'), 'id (strongly balanced)', '2001 to 2003'); await out(c, 'xtset, clear'); await no(c, 'xtset', /panel variable not set/);
  const n = await web('nlswork.dta'); if (!n) return t.skip('no dataset');
  has(await out(n, 'xtset'), 'Panel variable: idcode (unbalanced)', 'Time variable: year, 68 to 88, but with gaps');   // the settings saved in the file
  await out(n, 'xtset idcode'); has(await out(n, 'xtreg ln_wage age, fe'), 'age | .0181349 .0003477 52.16', 'sigma_u | .40635023');
});
test('rows removed by drop or keep do not exist for tsset, the operators and tsfill', async () => {
  const c = await data('S5-ts-gap'); has(await out(c, 'tsset t'), 'Time variable: t, 1 to 10, but with a gap'); await out(c, 'drop if missing(t)'); assert.equal(await out(c, 'xtset t'), 'Panel variable: t (balanced)');
  for (const s of ['tsset t', 'preserve', 'tsfill']) await out(c, s);   // one at a time: a do-file that ends restores the data
  assert.deepEqual(col(c, 't'), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); assert.ok(Number.isNaN(col(c, 'y')[4])); assert.equal(col(c, 'y')[5], 4.4); await out(c, 'restore');
  await out(c, 'drop if t == 8'); has(await out(c, 'tsset t'), '1 to 10, but with gaps'); await out(c, 'generate ly = L.y');
  assert.deepEqual(col(c, 'ly').map(x => Number.isFinite(x) ? +x.toFixed(4) : '.'), ['.', 2.1, 2.5, 3.7, '.', 4.4, '.', 4.1]);
  // repeated dates that were dropped do not matter
  const d = await V.open(Buffer.from('t,y\n1,1\n1,9\n2,2\n3,4\n'), 'd.csv'); await no(d, 'tsset t', /repeated time values/); await out(d, 'drop if y == 9\ntsset t\ngenerate dy = D.y'); assert.deepEqual(col(d, 'dy').slice(1), [1, 2]);
});
test('tsfill, full: every panel gets every period; the added rows hold the panel, the time and missing values', async () => {
  const c = await V.open(Buffer.from('id,t,y,s\n1,1,10,a\n1,3,30,b\n2,2,5,c\n'), 'p.csv'); await out(c, 'xtset id t'); const r = await go(c, 'tsfill'); assert.equal(r.text.trim(), '');
  assert.deepEqual([col(c, 'id'), col(c, 't')], [[1, 1, 1, 2], [1, 2, 3, 2]]); await out(c, 'tsfill, full'); assert.deepEqual([col(c, 'id'), col(c, 't')], [[1, 1, 1, 2, 2, 2], [1, 2, 3, 1, 2, 3]]); assert.deepEqual(col(c, 's'), ['a', '', 'b', '', 'c', '']);
  has(await out(c, 'xtset'), 'id (strongly balanced)', '1 to 3');
});
test('operators: L0., LF., number lists on several variables, list, summarize, correlate, and test L1.x', async () => {
  const c = await data('S5-ts-ops'); await out(c, 'tsset yr\ngenerate e = L0.y\ngenerate f = LF.y'); { const fl = col(c, 'y').map(Math.fround); assert.deepEqual(col(c, 'e'), fl); assert.deepEqual(col(c, 'f'), fl); }   // generate makes floats, as Stata
 
  const L = (await out(c, 'list yr y L.y D.y')).split('\n'); assert.equal(L[0], '     +-------------------------+'); assert.equal(L[1], '     |                L.     D.|'); assert.equal(L[2], '     |   yr     y     y      y |'); assert.equal(L[5], '  2. | 2002   2.5   2.1     .4 |'); assert.equal(L[9], '     |-------------------------|');
  has(await out(c, 'summarize y L.y D.y'), 'y |\n', '--. | 12 4.541667 1.499369 2.1 6.9', 'L1. | 9 4.333333 1.404457 2.1 6.1', 'D1. | 9 .3222222 .8181958 -1.1 1.4');
  const r = await out(c, 'correlate y L.y'); has(r, '(obs=9)', '--. | 1.0000', 'L1. | 0.8326 1.0000'); assert.ok(r.includes('             |                 L.\n             |        y        y\n'));
  assert.equal(c.ctExpand(' L(0/1).(y x) DL(1/2).z').trim(), 'y L.y x L.x DL.z DL2.z');
  const q = await data('S5-ts-opsreg'); await out(q, CASES.find(k => k.id === 'S5-ts-opsreg').commands.slice(0, 1).map(k => k.do || k).join('\n'));
  has(await out(q, 'regress y L(1/2).(y x) z'), 'F(5, 52) = 6.49', 'L2. | -.0930829 .1566082 -0.59', 'z | -21.94395 19.90971 -1.10');
  has(await out(q, 'test L1.x L2.x'), '( 1) L.x = 0', '( 2) L2.x = 0', 'F( 2, 52) = 1.36', 'Prob > F = 0.2663');
  // a long name with an operator widens the column by one, as in Stata
  has(await out(q, 'regress gdp_per_capita_total L.gdp_per_capita_total LD.gdp_per_capita_total S4.x'), '\ngdp_per_cap~l |\n', ' L1. | .620305 .1147169 5.41'); await no(q, 'regress y L59.x', /insufficient observations/);
});
test('newey: pairs are looked up by time, with gaps (force) and in panels; lag(0) needs no force; aweights', async () => {
  const c = await data('S5-ts-newey'); await out(c, 'tsset yr'); await no(c, 'newey y x, lag(1)', /yr is not regularly spaced/);
  for (const [s, ...w] of [['newey y x, lag(0)', 'x | .4216407 .1097804 3.84', 'F( 1, 10) = 14.75'], ['newey y x, lag(1) force', 'x | .4216407 .1093209 3.86 0.003 .1780586 .6652229', '_cons | 2.4686 .7949249'], ['newey y x, lag(2) force', 'x | .4216407 .1133507', 'F( 1, 10) = 13.84'], ['newey y x, lag(3) force', 'x | .4216407 .1139177', '_cons | 2.4686 .8414037'],
    ['newey y L.y x, lag(1) force', 'L1. | .7192679 .1559298', 'Number of obs = 9'], ['newey y x z, lag(1) force noconstant level(90)', 'x | .8833689 .1120004 7.89 0.000 .6803725 1.086365', 'F( 2, 10) = 257.59'], ['newey y x [aw=w], lag(1) force', '(sum of wgt is 12)', 'x | .44368 .120048 3.70', '_cons | 2.1864 .867987']]) has(await out(c, s), ...w);
  await no(c, 'estat dwatson', /estat dwatson not valid/); await no(c, 'newey y x [fw=w], lag(1) force', /fweights not allowed/);
  const p = await data('S5-ts-newey3'); await out(p, 'xtset id time'); await no(p, 'newey y x1, lag(1)', /time is not regularly spaced/); has(await out(p, 'newey y x1, lag(1) force'), 'x1 | .8422394 .0611404 13.78', '_cons | 2.788473 .3387812');
});
test('the Time series tab with gaps gives newey …, force\'s standard errors (Stata 19: S5-ts-tab-yeargap)', async () => {
  const c = await data('S5-ts-tab-yeargap'), E = c._E, y = col(c, 'y'), t = col(c, 'year'), r = E.tsAnalyze({ t: Float64Array.from(t), y: Float64Array.from(y), unit: null, events: {}, common: 2010, type: 'both', transform: 'level', ar1: true, step: 1, allowGaps: true });
  assert.deepEqual(r.coefs.map(k => +k.se.toPrecision(6)), [2.63875, .0239074, 1.13396, .110771, .254162]); assert.ok(r.gaps);
});
test('estat durbinalt, bgodfrey and archlm: the log, and the manual\'s klein example with small', async t => {
  const c = await data('S5-ts-opsreg'); await out(c, CASES.find(k => k.id === 'S5-ts-opsreg').commands.slice(0, 1).map(k => k.do || k).join('\n')); const cmds = CASES.find(k => k.id === 'S5-ts-opsreg').commands.map(k => k.do || k); for (const s of cmds.slice(1, 4)) await out(c, s);
  const d = (await out(c, 'estat durbinalt')).split('\n').filter(Boolean); assert.equal(d[0], 'Durbin\'s alternative test for autocorrelation'); assert.equal(d[2], '    lags(p)  |          chi2               df                 Prob > chi2'); assert.equal(d[4], '       1     |         19.810               1                   0.0000'); assert.equal(d[6], '                        H0: no serial correlation');
  has(await out(c, 'estat bgodfrey, lags(1/2)'), '1 | 15.781 1 0.0001', '2 | 15.803 2 0.0004');
  const k = await web('klein.dta'); if (!k) return t.skip('no dataset'); await out(k, 'tsset yr\nregress consump wagegovt');
  has(await out(k, 'estat durbinalt, small'), '35.035', '( 1, 19 )', '0.0000'); has(await out(k, 'estat bgodfrey, small'), '14.264', '0.0013'); has(await out(k, 'estat archlm, lags(1 2 3)'), '1 | 5.543 1 0.0186', '2 | 9.431 2 0.0090', '3 | 9.039 3 0.0288'); has(await out(k, 'estat dwatson'), '= .3217998');
  await out(k, 'regress consump wagegovt L.consump L2.consump'); has(await out(k, 'estat durbinalt, small lags(1/2)'), '0.080', '0.7805', '0.260', '0.7750'); has(await out(k, 'estat bgodfrey, small lags(1/2)'), '0.107', '0.7484', '0.358', '0.7056');
});
test('prais, corrgram, arima and dfuller on a series with gaps', async () => {
  const c = await data('S5-ts-gapcmds'); await out(c, 'tsset yr');
  has(await out(c, 'prais y x, nolog'), 'Number of gaps in sample = 2\nnote: computations for rho restarted at each gap.', 'F(1, 10) = 7.15', 'x | .1318977 .0821496 1.61', 'rho | .7977659', '(original) = 1.246338', '(transformed) = 1.582152');
  has(await out(c, 'corrgram y'), '(note: time series has 2 gaps)', '1 0.5297 0.8437 4.2857 0.0384', '2 0.4347 0.9497 7.4608 0.0240', '3 0.1714 . 8.009 0.0458', '4 0.0625 . 8.091 0.0883');
  const a = await out(c, 'arima y x, ar(1) nolog'); has(a, 'Number of gaps in sample = 2\n(note: filtering over missing observations)', 'Sample: 2001 thru 2014, but with gaps Number of obs = 12', 'Log likelihood = -14.58665', 'Wald chi2(2) = 16.18', 'x | .12002');
  const d = (await out(c, 'dfuller y, lags(1)')).split('\n'); assert.equal(d[2], 'Variable: y                                 Number of obs  = 6'); has(d.join('\n'), 'Z(t) -1.001 -3.750');
  // without a constant the sums of squares are about 0
  const q = await data('S5-ts-arima'); await out(q, CASES.find(k => k.id === 'S5-ts-arima').commands[0].do); has(await out(q, 'prais y x, noconstant nolog'), 'Model | 256.938102 1 256.938102', 'F(1, 59) = 1166.10', 'R-squared = 0.9518', 'Total | 269.93815 60 4.49896917');
  has(await out(q, 'var D.y D.x, lags(1/2) level(90)'), '\nD_y 5 .468413 0.2581 19.82666 0.0005', '\nD_y |', '\nD_x |');
});
test('dfuller: a long name, and its regression table', async () => {
  const c = await data('S5-ts-roots'); const q = CASES.find(k => k.id === 'S5-ts-roots').commands; await out(c, q[0].do || q[0]); const t = await out(c, 'dfuller gdp_per_capita_total, lags(4) trend regress');
  assert.ok(t.includes('Variable: gdp_per_capita~l                 Number of obs  = 55\n                                           Number of lags =  4\n')); assert.ok(t.includes('\nD.            |\ngdp_per_cap~l | Coefficient  Std. err.')); has(t, 'L4D. | -.1999683 .1457723', '_trend | 3.715361 4.944038');
});
test('stset: exclusions, if, id(), alone; every st command uses the same records', async () => {
  const c = await data('S5-ts-exclude'); const s = await out(c, 'stset t, failure(d)');
  has(s, '17 total observations', '1 event time missing (t>=.) PROBABLE ERROR', '1 observation ends on or before enter()', '15 observations remaining, representing', '9 failures in single-record/single-failure data', '107.25 total analysis time');
  has(await out(c, 'sts list'), '1.5 15 1 0 0.9333 0.0644 0.6126 0.9903', '12 2 1 0 0.1728 0.1423 0.0122 0.4965'); has(await out(c, 'stcox x, nolog'), 'No. of subjects = 15', 'Time at risk = 107.25', 'x | 1.133311 .22517 0.63'); has(await out(c, 'streg x, distribution(exponential) nolog'), 'x | 1.11939 .2226766 0.57', '_cons | .0528247 .0480603');
  has(await out(c, 'stset t if id < 15, failure(d)'), 'Keep observations \n if exp: id < 15', '3 ignored at outset because of if exp', '14 observations remaining'); has(await out(c, 'stset t'), '(assumed to fail at time=t)', '15 failures in');
  // rows removed by drop are not there
  await out(c, 'drop if id > 10'); has(await out(c, 'stset t, failure(d)'), '10 total observations');
});
test('sts list: by() with value labels, compare, at(), risktable(), times to four digits', async () => {
  const c = await data('S5-ts-surv'); await no(c, 'sts list', /data not st/); await out(c, 'label define armlab 1 "Placebo group" 2 "Active"\nlabel values arm armlab\nstset t, failure(d)');
  const b = await out(c, 'sts list, by(arm)'); assert.ok(b.includes('             At           Net    Survivor      Std.\n  Time     risk   Fail   lost    function     error     [95% conf. int.]\n') && b.includes('\nPlacebo group \n   1.5        7      1      0      0.8571    0.1323     0.3341    0.9786\n') && b.includes('\nActive \n') && b.endsWith('Note: Net lost equals the number lost minus the number who entered.'));
  const k = (await out(c, 'sts list, by(arm) compare')).split('\n'); assert.ok(k.includes('arm           Placebo g     Active') && k.includes('Time       1     1.0000     1.0000') && k.includes('          10     0.5143     0.0000') && k.includes('          15     0.2571          .') && !k.some(l => /^ +16 /.test(l)));
  has(await out(c, 'sts list, at(2 4 6)'), 'Beg. Survivor Std.', '2 13 1 0.9286 0.0688 0.5908 0.9896', '4 12 2 0.7738 0.1152', '6 9 2 0.6019 0.1397', 'Note: Survivor function is calculated over full data'); await no(c, 'sts list, risktable(2 4 6 20) by(arm)', /maximum number in risktable\(numlist\) should be less than or equal to 15/);
  has(await out(c, 'stset'), '-> stset t, failure(d)'); await out(c, 'stset big, failure(d==1)'); const g = await out(c, 'sts list, by(arm)'); assert.ok(g.includes('\n 1.3e+05        5      1      0      0.8000') && g.includes('\n  8000        7      0      1      1.0000'));
  assert.equal(await out(c, 'sts graph, by(arm)'), '\n        Failure _d: d==1\n  Analysis time _t: big');   // the curve is in the plot, not in the log
});
test('stcox and estat phtest: factors with labels, ties, robust errors, the test\'s table', async () => {
  const c = await data('S5-ts-cox'); await out(c, CASES.find(k => k.id === 'S5-ts-cox').commands[0].do); has(await out(c, 'stcox x i.arm, nolog'), 'Cox regression with Breslow method for ties', 'LR chi2(2) = 0.56', 'Active | 2.018417 2.441764 0.58');
  const p = (await out(c, 'estat phtest, detail')).split('\n'); assert.ok(p.includes('             |        rho     chi2       df    Prob>chi2') && p.includes('           x |   -0.24359     0.41        1       0.5224') && p.includes('      1b.arm |          .        .        1           .') && p.includes(' Global test |                4.21        2       0.1216'));
  has(await out(c, 'stcox x arm, efron nolog nohr'), 'x | -.0481691 .3277083', 'Log likelihood = -17.163099'); has(await out(c, 'stcox x if arm == 1, nolog'), 'Cox regression with no ties', 'x | .4026235 .4187809'); has(await out(c, 'stcox x arm, vce(robust) nolog'), 'Wald chi2(2) = 0.51', 'x | .9453265 .1980505', 'arm | 2.018417 2.159686');
});
test('streg: a distribution() is remembered ([ST] streg, Options), and stgen', async t => {
  const c = await data('S5-ts-streg'); await out(c, 'stset t, failure(d)'); const a = await out(c, 'streg x arm, distribution(loglogistic) nolog'); has(a, 'Loglogistic AFT regression'); has(await out(c, 'streg x, nolog'), 'Loglogistic AFT regression');
  const s = await V.open(Buffer.from('id,t0,t,d,z\n1,0,2,0,1\n1,2,5,1,0\n1,5,9,1,0\n2,0,3,1,0\n2,4,6,0,1\n'), 's.csv'); await out(s, 'stset t, id(id) failure(d) time0(t0) exit(time .)\nstgen nf = nfailures()\nstgen g = ngaps()\nstgen e = ever(z == 1)\nstgen w = when(z == 1)');
  assert.deepEqual([col(s, 'nf'), col(s, 'g'), col(s, 'e'), col(s, 'w')], [[0, 0, 1, 0, 1], [0, 0, 0, 0, 1], [1, 1, 1, 1, 1], [2, 2, 2, 6, 6]]);
});
test('twoway line with several variables and a wildcard draws one line for each', async () => {
  const c = await V.open(Buffer.from('m,_a1,_a2\n1,10,90\n2,20,80\n3,40,60\n'), 'l.csv'); await out(c, 'twoway line _a* m'); assert.deepEqual([c.state.pX, c.state.pY, c.state.pYs], ['m', '_a1', ['_a2']]);
});
