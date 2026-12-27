// Build .155, review of the panel commands against Stata's rules option by option: the notation of varlists ([U] 11.4.3), the
// abbreviations of options, what Stata refuses and the code it returns, stored results, wide tables, and the logged R code.
//   node --test calculator/tests/panel-review-rc.test.mjs
// Made-up data only: 12 countries in 4 regions, 2001 to 2012, with gaps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run } from './validation/runner.mjs';

function panel() {
  let s = 4711; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), L = ['cid,country,year,region,colony,regime,y,x,w,events,democracy_index'];
  for (let c = 1; c <= 12; c++) { const a = z(), reg = 1 + (c - 1) % 4, col = c % 3 === 0 ? 1 : 0; for (let t = 2001; t <= 2012; t++) { const keep = u(), x = 0.4 * a + z(), w = 5 + z(), rg = 1 + Math.floor(3 * u()), y = 2 + a + x - 0.3 * w + 0.4 * col + 0.3 * rg + z(), ev = Math.floor(4 * u() * (1 + (x > 0 ? 1 : 0))), di = 50 + 10 * z(); if (keep < 0.1) continue;
    L.push([c, 'Land' + String.fromCharCode(64 + c), t, reg, col, rg, y.toFixed(3), x.toFixed(3), w.toFixed(3), ev, di.toFixed(1)].join(',')); } }
  return L.join('\n') + '\n';
}
const CSV = panel(), fresh = async set => { const c = await open(Buffer.from(CSV), 'panel.csv'); if (set !== false) await ok(c, 'xtset cid year'); return c; };
const clean = (r, cmd) => assert.doesNotMatch(String(r.error) + r.text, /undefined|is not a function|Cannot read|\[object/, cmd);
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); clean(r, cmd); return r.text; };
const no = async (c, cmd, re, rc) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); clean(r, cmd); if (rc) assert.equal(c.exRc(r.error), rc, cmd + ': the return code'); };
const same = async (c, a, b) => { const A = await ok(c, a), B = await ok(c, b); assert.equal(A, B, a + '  is  ' + b); };

test('factor-variable notation of [U] 11.4.3: groups in parentheses, single levels, lags of factors', async () => {
  const c = await fresh();
  for (const [a, b] of [['i.(regime region)', 'i.regime i.region'], ['i2.regime x', '2.regime x'], /* build .156: the lowest level in the parentheses is the base */ ['i(2 3).regime x', '3.regime x'], ['i(2/3).regime x', '3.regime x'], ['c.(x w)##i.colony', 'c.x##i.colony c.w##i.colony'], ['colony##(c.x c.w)', 'colony##c.x colony##c.w'], ['colony#(c.x c.w)', 'colony#c.x colony#c.w'], ['c.(x w)', 'x w'], ['ib(#2).regime', 'ib2.regime'], ['b3.regime', 'ib3.regime'],
    ['c.L.x', 'L.x'], ['cL.x', 'L.x'], ['colony##cL.x', 'colony##c.L.x'], ['iL.regime', 'i.L.regime'], ['Li.regime x', 'iL.regime x'], ['iL(1/2).regime', 'iL.regime iL2.regime'], ['L(-1/1).x', 'F.x x L.x'], ['L(1/2).(x w)', 'L.x L2.x L.w L2.w'], ['colony##(regime c.x c.x#c.x)', 'i.colony i.regime i.colony#i.regime x i.colony#c.x c.x#c.x i.colony#c.x#c.x']]) await same(c, 'xtreg y ' + a + ', re', 'xtreg y ' + b + ', re');
  { const t = s0 => s0.split('\n').filter(l => /^ .*\|/.test(l) && !/^ {6}Source| {3}(Model|Residual|Total) \|/.test(l)).join('\n'); for (const [a, b] of [['i.(regime region)', 'i.regime i.region'], ['c.(x w)##i.colony', 'c.x##i.colony c.w##i.colony']]) assert.equal(t(await ok(c, 'regress y ' + a)), t(await ok(c, 'regress y ' + b)), 'regress y ' + a); }
  // the lag of a factor is a factor: levels of L.regime, named 2L.regime; # implies i.
  const t = await ok(c, 'xtreg y iL.regime colony##cL.x, re'); assert.match(t, /^ {4}L\.regime \|\n {10}2 {2}\|/m); assert.match(t, /^ colony#cL\.x \|\n {10}1 {2}\|/m);
  assert.match(await ok(c, 'test 2L.regime 3L.regime'), /^ \( 1\) {2}2L\.regime = 0\n \( 2\) {2}3L\.regime = 0$/m); assert.match(await ok(c, 'test 1.colony#cL.x'), /1\.colony#cL\.x = 0/);
  await same(c, 'xtreg y L.regime#colony, re', 'xtreg y iL.regime#i.colony, re'); await no(c, 'xtreg y D.regime#colony, re', /D\. and S\. operators may not be combined with factor variables/, 198);
  await ok(c, 'xtreg y i.regime##c.(x w), re'); assert.match(await ok(c, 'testparm i.regime#c.(x w)'), /\( 4\) {2}3\.regime#c\.w = 0/);
  // o.x is left out by name; _all and wildcards take every variable
  assert.match(await ok(c, 'xtreg y o.x w, fe'), /^ +x \| +0 {2}\(omitted\)$/m); await no(c, 'xtreg y _all, fe', /^no observations/, 2000);
  // an interaction without its own terms in regress
  assert.match(await ok(c, 'regress y colony#regime'), /colony#regime \|/); assert.match(await ok(c, 'regress y w colony#c.x'), /colony#c\.x \|/);
});

test('if e(sample): a second model on the rows of the first', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x L.w, fe'); const n = (await ok(c, 'display e(N)')).trim(); assert.match(await ok(c, 'xtreg y x if e(sample), re'), new RegExp('Number of obs +=  +' + n + '$', 'm'));
  assert.match(await ok(c, 'xtgee y x if e(sample) & x < 9, nolog'), new RegExp('Number of obs +=  +' + n + '$', 'm')); await no(await fresh(), 'xtreg y x if e(sample), re', /^no observations/, 2000);
  // regress and logit on the rows of a panel model
  await ok(c, 'xtreg y x L.w, fe'); for (const m of ['regress y x if e(sample)', 'regress y x w if e(sample), vce(cluster cid)', 'poisson events x if e(sample)']) assert.match(await ok(c, m), new RegExp('Number of obs += +' + n + '$', 'm'), m);
  await no(c, 'regress y x if year > 3000', /^no observations$/, 2000);
});

test('abbreviations and names of options as the manual gives them', async () => {
  const c = await fresh(); await ok(c, 'generate byte hi = y > 1.5'); await ok(c, 'generate byte one = 1');
  for (const s of ['xtreg y x, re th', 'xtreg y x, be w', 'xtreg y x, fe ef', 'xtreg y x, fe cl(cid)', 'xtreg y x, fe r', 'xtreg y x, i(cid) fe', 'xtreg y x, mle nocons', 'xtreg y x, pa c(ind) s(x2) nolog', 'xtlogit hi x, intp(8) intm(gh)', 'xtlogit hi x, intm(m) nocons', 'xtpoisson events x, ir', 'xtgee hi x, f(b) li(p) nolog', 'xtgee y x, f(gau) li(i) c(exc) nolog', 'xtgee events x, f(p) ef le(90) nolog', 'clogit hi x, gr(cid) or', 'clogit hi x, strata(cid)', 'xtpcse y x, c(a) het', 'xtpcse y x, i l(90)', 'xtgls y x, p(h)', 'xtdes', 'xttrans regime, f']) await ok(c, s);
  for (const [s, re] of [['xtreg y x, mle nocon', /^option nocon not allowed/], ['xtreg y x, FE', /^option FE not allowed/], ['xtreg y x, fe foo(2)', /^option foo\(\) not allowed/], ['xtlogit hi x, foo', /^option foo not allowed/], ['xtgee y x, correlation(exc)', /^option correlation\(\) not allowed/], ['xtpcse y x, fe', /^option fe not allowed/], ['xtgls y x, foo', /^option foo not allowed/]]) await no(c, s, re, 198);
  await no(c, 'Xtreg y x, fe', /^command Xtreg is unrecognized/, 199); await no(c, 'REGRESS y x', /^command REGRESS is unrecognized/, 199); { const r = await run(c, 'MASS::polr(factor(regime) ~ x, data = df)'); assert.doesNotMatch(r.error, /unrecognized/, 'an R call in capitals'); } assert.match(await ok(c, 'iis'), /^i\(\) is /m);   // build .156: iis and tis still run in Stata 19
 
  await ok(c, 'xtreg y x, fe'); await ok(c, 'estimates store a'); await ok(c, 'xtreg y x, re'); await ok(c, 'estimates store b'); await same(c, 'hausman a b, sig', 'hausman a b, sigmamore'); await ok(c, 'hausman a b, tcon(one) teff(two) c');
});

test('what Stata refuses, and _rc after capture', async () => {
  const c = await fresh(false); await no(c, 'xtreg y x, fe', /^panel variable not set; use xtset varname/, 459); await ok(c, 'xtset cid'); await no(c, 'xtdescribe', /^time variable not set, use xtset panelvar timevar/, 459); await no(c, 'xtreg y L.x, fe', /^time variable not set, use tsset varname/, 111);
  await ok(c, 'xtset cid year'); for (const s of ['generate byte one = 1', 'generate neg = events - 5', 'generate half = region/2']) await ok(c, s);
  for (const [s, re, rc] of [['xtreg y x [fw=one], re', /weights not allowed/, 101], ['xtsum y [fw=one]', /weights not allowed/, 101], ['xtreg y x, fe vce(cluster year)', /panels are not nested within clusters/, 498], ['xtlogit one x', /outcome does not vary/, 2000], ['xtlogit colony x, fe', /outcome does not vary in any group/, 2000], ['xtpoisson neg x', /must be greater than or equal to zero/, 459], ['xtreg y i.neg, fe', /factor variables may not contain negative values/, 452], ['xtreg y i.half, fe', /factor variables may not contain noninteger values/, 452], ['xtreg y i.country, re', /string variables may not be used as factor variables/, 109],
    ['xtreg y country, fe', /^no observations/, 2000], ['xtreg y nosuch, fe', /^variable nosuch not found/, 111], ['xtreg y x if year > 3000, fe', /^no observations/, 2000], ['xtreg y x if cid == 1 & year < 2003, fe', /^insufficient observations/, 2001], ['xtreg if year > 2003', /^varlist required/, 100], ['xtlogit if year > 2003', /^varlist required/, 100], ['xttab', /^varlist required/, 100], ['xttab regime region', /too many variables/, 103], ['bysort region: xttest0', /^xttest0 may not be combined with by/, 190], ['svy: xtreg y x, fe', /^data not set up for svy/, 119]]) { await no(c, s, re, rc); await run(c, 'capture ' + s); assert.equal((await ok(c, 'display _rc')).trim(), String(rc), 'capture ' + s); }
  { const d = await fresh(); await ok(d, 'svyset cid'); await no(d, 'svy: xtreg y x, fe', /^xtreg is not supported by svy with vce\(linearized\)/, 322); }
  await no(await fresh(), 'xttest0', /^last estimates not found/, 301);
  await ok(c, 'xtreg y x, re'); for (const [s, re, rc] of [['margins x', /not found in list of covariates/, 322], ['margins, dydx(w)', /not found in list of covariates/, 322], ['predict x', /already defined/, 110], ['test w', /not found/, 111], ['hausman a b', /estimation result a not found/, 111]]) await no(c, s, re, rc);
});

test('an omitted coefficient: test drops the constraint, _b[] is 0, testparm passes it over', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x colony, fe'); const t = await ok(c, 'test colony'); assert.match(t, /^ \( 1\) {2}o\.colony = 0\n {7}Constraint 1 dropped\n\n {7}F\( {2}0, +\d+\) = {7}\.\n {12}Prob > F = {9}\.$/m);
  assert.equal((await ok(c, 'display _b[colony]')).trim(), '0'); assert.equal((await ok(c, 'display _b[o.colony]')).trim(), '0'); assert.match(await ok(c, 'testparm x colony'), /^ \( 1\) {2}x = 0\n\n/m); await no(c, 'testparm colony', /^no such variables;\nthe specified varlist does not identify any testable coefficients/, 111);
  await ok(c, 'xtreg y x colony, be');
});

test('a wide first column: the rows of sigma_u, sigma_e and rho move with it', async () => {
  const c = await fresh(); await ok(c, 'rename colony colonized'); const t = (await ok(c, 'xtreg y i.colonized##c.x, re')).split('\n'), sep = t.filter(l => /^-+\+-+$/.test(l)); assert.equal(new Set(sep.map(l => l.indexOf('+'))).size, 1); const at = sep[0].indexOf('+'); for (const k of ['sigma_u', 'sigma_e', 'rho', '_cons']) assert.equal(t.find(l => l.trim().startsWith(k + ' |')).indexOf('|'), at, k);
});

test('in keeps its place in e(cmdline); a base set with fvset holds in xtpcse and xtgls too', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x in 1/60, fe'); assert.equal((await ok(c, 'display e(cmdline)')).trim(), 'xtreg y x in 1/60, fe'); assert.ok(Number(await ok(c, 'display e(N)')) <= 60);
  await ok(c, 'fvset base 3 region'); for (const m of ['xtreg y i.region, re', 'xtpcse y i.region, het', 'xtgls y i.region']) { const t = await ok(c, m); assert.match(t, /^ +1 {2}\|/m, m); assert.doesNotMatch(t, /^ +3 {2}\|/m, m); }
});

test('or, irr and eform are display options: the command alone shows the coefficients again', async () => {
  const c = await fresh(); await ok(c, 'generate byte hi = y > 1.5'); for (const [m, o, w] of [['xtlogit hi x', 'or', 'Odds ratio'], ['xtpoisson events x', 'irr', 'IRR'], ['xtreg y x, fe', 'eform', 'exp\\(b\\)']]) { const v = m.split(' ')[0]; assert.match(await ok(c, m + (m.includes(',') ? ' ' : ', ') + o), new RegExp(w), m); assert.match(await ok(c, v), /Coefficient/, v); assert.match(await ok(c, v + ', ' + o), new RegExp(w), v + ', ' + o); }
  assert.match(await ok(c, 'xtreg y x, pa nolog eform(Ratio)'), /^ +y \| +Ratio +Std\. err\./m);
});

test('xtsum, xttab, xttrans and xtdescribe refuse operators and varlists', async () => {
  const c = await fresh(); await no(c, 'xtsum i.region', /^factor-variable operators not allowed/, 101); await no(c, 'xttab i.region', /operators not allowed/, 101); await no(c, 'xttrans L.regime', /operators not allowed/, 101); await ok(c, 'xtsum L.y D.y'); await no(c, 'xtdescribe y', /^varlist not allowed/, 101); await no(c, 'lrtest a b', /not found/, 111);
});

test('display e(cmdline) gives the line as typed, c(ar1) included', async () => {
  const c = await fresh(); await ok(c, 'scalar het = 3'); for (const m of ['xtgee y x, c(ar1) force nolog', 'xtpcse y x if inlist(region, 1, 2), c(ar1) het']) { await ok(c, m); assert.equal((await ok(c, 'display e(cmdline)')).trim(), m); assert.equal((await ok(c, 'display "a " + e(depvar) + " " + e(ivar)')).trim(), 'a y cid'); }
});

test('margins of lags: L.g, dydx(L.x), at(L.x = #), groups in parentheses', async () => {
  const c = await fresh(); await ok(c, 'xtreg y iL.regime L.x w i.region, re'); const b = (await ok(c, 'display %9.7f _b[L.x]')).trim(), G = t => (t.match(/ \| +(-?[\d.]+)/) || [])[1];
  assert.match(await ok(c, 'margins L.regime'), /^ {4}L\.regime \|\n {10}1 {2}\|/m); assert.equal(await ok(c, 'margins i.(region)'), await ok(c, 'margins region')); let t = await ok(c, 'margins, dydx(L.x)'); assert.match(t, /^dy\/dx wrt: {2}L\.x$/m); assert.ok(Math.abs(Number(G(t.split('+--')[1])) - Number(b)) < 1e-6);
  assert.match(await ok(c, 'margins, dydx(L.regime)'), /^dy\/dx wrt: {2}2L\.regime 3L\.regime$/m); t = await ok(c, 'margins, at(L.x=(0 1) w=5)'); assert.match(t, /^1\._at: L\.x = 0\n {7}w {3}= 5$/m); const v = [...t.split('_at |')[1].matchAll(/^ +[12] {2}\| +([\d.]+)/gm)].map(m => Number(m[1])); assert.ok(Math.abs(v[1] - v[0] - Number(b)) < 2e-6, v + ' and ' + b);
  assert.match(await ok(c, 'margins, atmeans'), /1L\.regime = +\.\d+ \(mean\)/); await no(c, 'margins, dydx(L.w)', /not found in list of covariates/, 322);
});

test('an option without its argument, a loose bracket, an if or a weight with nothing in it', async () => {
  const c = await fresh(); await ok(c, 'generate byte hi = y > 1.5');
  for (const [s, re, rc] of [['xtreg y x, cluster', /^option cluster\(\) incorrectly specified/, 198], ['xtreg y x, i', /^option i\(\) incorrectly specified/, 198], ['xtreg y x, fe level', /^option level\(\) incorrectly specified/, 198], ['xtreg y x, robust(3)', /^option robust\(\) not allowed/, 198], ['clogit hi x, group()', /^option group\(\) incorrectly specified/, 198], ['clogit hi x, group(cid region)', /^group\(\): {2}too many variables specified/, 103], ['xtlogit hi x, nolog(2)', /^option nolog\(\) not allowed/, 198], ['xtpcse y x, c', /^option correlation\(\) incorrectly specified/, 198],
    ['xtreg y x), re', /^too many '\)' or '\]'/, 132], ['xtreg y (x, re', /^too many '\(' or '\['/, 132], ['xtreg y x#, re', /operator invalid/, 198], ['xtreg y i., re', /operator invalid/, 198], ['xtreg y x if, re', /^invalid syntax/, 198], ['xtreg y x in, re', /^invalid syntax/, 198], ['xtreg y x [aw], fe', /^invalid syntax/, 198], ['xtreg i.region x, re', /^depvar may not be a factor variable/, 198], ['regress i.region x', /^depvar may not be a factor variable/, 198], ['regress y _all', /^no observations/, 2000]]) await no(c, s, re, rc);
});

test('r() and e(): what an estimation command leaves, xtset, and the names the manual lists', async () => {
  const c = await fresh(false); await ok(c, 'xtset cid year, yearly'); const t = await ok(c, 'return list'); for (const [k, v] of [['imin', '1'], ['imax', '12'], ['tmin', '2001'], ['tmax', '2012'], ['tdelta', '1'], ['gaps', '1'], ['panelvar', 'cid'], ['timevar', 'year'], ['tdeltas', '1 year'], ['tsfmt', '%ty'], ['unit1', 'y'], ['balanced', 'unbalanced']]) assert.match(t, new RegExp('^ +r\\(' + k + '\\) (=  |: ")' + v + '"?$', 'm'), k);
  // an estimation command replaces r(): r(level) and r(table), also when the command alone shows the results again
  for (const m of ['xtreg y x, fe', 'xtgee y x, nolog', 'xtpcse y x, het', 'regress y x', 'quietly regress y x']) { await ok(c, 'quietly summarize y'); await ok(c, m); assert.equal((await ok(c, 'display r(mean) " " r(level)')).trim(), '. 95', m); }
  await ok(c, 'xtreg y x w, re'); assert.match(await ok(c, 'return list'), /^ +r\(level\) = {2}95\n\nmatrices:\n +r\(table\) : {2}9 x 3$/m); await ok(c, 'xtreg, level(90)'); assert.equal((await ok(c, 'display r(level)')).trim(), '90');
  await ok(c, 'quietly summarize x'); await ok(c, 'xtreg y x if x > r(mean), fe'); const n = Number(await ok(c, 'display e(N)')); assert.ok(n > 20 && n < 90, 'the if saw r(mean): ' + n);
  await ok(c, 'xtgls y x'); assert.equal((await ok(c, 'display e(df) " " e(df_pear) " " e(p)')).trim().split(' ')[0], '1'); await ok(c, 'xtreg y x, re vce(robust)'); assert.doesNotMatch(await ok(c, 'ereturn list'), /V_modelbased/); await ok(c, 'xtreg y x, fe vce(robust)'); assert.match(await ok(c, 'ereturn list'), /V_modelbased/);
  // build .156: clogit, vce(robust) clusters on the group and stays robust in e(vce), with this line above the table (S6-logit-fe 12, S6-stored 3)
  await ok(c, 'generate byte hi = y > 1.5'); assert.match(await ok(c, 'clogit hi x, group(cid) vce(robust)'), /\(Std\. err\. adjusted for clustering on cid\)$/m); assert.equal((await ok(c, 'display e(vce)')).trim(), 'robust');
});

test('predict and margins refuse what the manual refuses, in Stata\'s words', async () => {
  const c = await fresh(); await ok(c, 'generate byte hi = y > 1.5'); await ok(c, 'xtreg y x w, fe');
  assert.match(await ok(c, 'predict rr1, residuals'), /the option ue/); await no(c, 'predict r1, U', /^option U not allowed/, 198); await no(c, 'predict r1, foo', /^option foo not allowed$/, 198); await no(c, 'predict', /new variable name/, 100); await no(c, 'margins, predict(u)', /^prediction is a function of possibly stochastic quantities other than e\(b\)/, 498); await no(c, 'margins, predict(foo)', /^option foo not allowed/, 198);
  await ok(c, 'xtreg y x i.region, re'); await no(c, 'estat ic', /^likelihood information not found in last estimation results/, 321); assert.match(await ok(c, 'margins r.region'), /^Contrasts of predictive margins/);
  await ok(c, 'xtgee y x, nolog'); await no(c, 'predict r1, u', /^option u not allowed/, 198); assert.match(await ok(c, 'estat wcor, c'), /Error structure: exchangeable/); await ok(c, 'xtpcse y x, het'); await no(c, 'predict r1, residuals', /^option residuals not allowed/, 198); await ok(c, 'xtlogit hi x'); await no(c, 'predict r1, mu', /^option mu not allowed/, 198);
});

test('the logged R code: the rows of the if, lags made before the rows are taken, base levels, predict, hausman', async () => {
  const c = await fresh(), R = async cmd => { const k = c.state.conLog.length; await ok(c, cmd); return c.state.conLog.slice(k).map(d => d.r || '').join('\n'); };
  assert.match(await R('xtset cid year'), /^df <- df\[order\(df\$cid, df\$year\), \]/);
  let r = await R('xtreg y x if year > 2005, fe'); assert.match(r, /^d <- subset\(df, .*year > 2005.*\)$/m); assert.match(r, /plm\(y ~ x, data = d,/); r = await R('xtreg y x in 1/60, re'); assert.match(r, /^d <- df\[1:60, \]$/m); assert.doesNotMatch(r, /data = df/);
  r = await R('xtreg y L.x if year > 2005, fe'); assert.ok(r.indexOf('df$L.x <- as.numeric(lag(P$x, 1, shift = "time"))') >= 0 && r.indexOf('df$L.x') < r.indexOf('d <- subset'), 'the lag before the rows'); assert.match(r, /plm\(y ~ L\.x, data = d/); assert.match(await R('xtreg y L.x, fe'), /plm\(y ~ lag\(x, 1\), data = df/);
  assert.match(await R('xtreg y ib2.region x, re'), /relevel\(factor\(region\), ref = "2"\)/); r = await R('xtreg y i.region, re'); assert.match(r, /^p <- plm\(y ~ factor\(region\), data = df,/m);
  await ok(c, 'xtreg y x w, fe'); assert.match(await R('xtreg y x if e(sample), re'), /^d <- df\[complete\.cases\(df\[, c\("y", "x", "w", "cid"\)\]\), \]$/m);
  await ok(c, 'generate byte hi = y > 1.5'); r = await R('clogit hi x L.w, group(cid)'); assert.match(r, /df\$L\.w <- /); assert.match(r, /clogit\(hi ~ x \+ L\.w \+ strata\(cid\), data = df/); assert.match(await R('xtlogit hi x if year > 2003, fe'), /^d <- subset\(df, .*\n[^]*data = d,/m); r = await R('xtgee y x if year > 2003, nolog'); assert.match(r, /^d <- subset\(df/m); assert.match(r, /^d <- d$/m);
  await ok(c, 'xtreg y x, fe'); await ok(c, 'estimates store f'); assert.match(await R('predict double e1, e'), /b_ <- beta;[^]*df\$e1 <- r_ - u_$/); await ok(c, 'xtreg y x, re'); await ok(c, 'estimates store g'); assert.match(await R('hausman f g, sigmamore'), /D <- [\d.]+ \* f_1\$V\[i, i, drop = FALSE\] - g_1\$V/); assert.match(await R('predict double u1, u'), /T_ \* s2u \/ \(T_ \* s2u \+ s2e\)/);
});
