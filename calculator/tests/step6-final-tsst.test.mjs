// Build .154: the last look before it is published, a semester of student work: do-files as courses hand them out and as students
// type them, on made-up data (tests/step6-hunt.test.mjs has the review before).       node --test calculator/tests/step6-final-tsst.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import * as V from './validation/runner.mjs';
const ROWS = ['id,g,y,x,Género,Edad Años,s'], q = (a, n) => a[n % a.length];
for (let i = 1; i <= 60; i++) ROWS.push([i, i % 3, (3 + (i * 7) % 11 + (i % 3) + ((i * 13) % 7) / 10).toFixed(1), (i * 5) % 13, q(['Mujer', 'Hombre'], i), 18 + (i * 11) % 50, q(['a', 'b', 'c'], (i * 7) % 5)].join(','));
const open = () => V.open(Buffer.from(ROWS.join('\n') + '\n'), 'survey.csv');
const out = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); assert.equal(r.error || '', '', s + ': ' + r.error); return (r.added || []).map(d => V.logText(c, d)).join('\n'); };
const no = async (c, s, re) => { const r = await V.run(c, s); assert.match(r.error || '', re, s); };
const log = c => { c.state.conFrom = 0; return c.cpLogText(c.cpItems(), 'stata'); };

test('a do-file goes on after cd, ssc install, set mem and graph export', async () => {
  const c = await open(); assert.match(await out(c, 'version 17\nset more off\ncd "C:\\Users\\me"\nssc install estout, replace\nset mem 500m\nscatter y x\ngraph export "fig 1.png", replace\ngraph close _all\ndisplay "still here"\n'), /still here/);
  await no(c, 'graph combine a b', /not available here/); await no(c, 'esttab m1 m2, se', /unrecognized\n\(here:\s+estimates store/); await no(c, 'sumarize y', /did you mean\s+summarize/); await no(c, 'gnbreg y x', /type help for the commands it has/);
});
test('graph twoway, sc, over(x, sort(1)), graph hbox', async () => {
  const c = await open(); for (const s of ['graph twoway scatter y x', 'graph twoway (scatter y x) (lfit y x)', 'tw sc y x', 'sc y x', 'graph hbar y, over(g, sort(1))', 'graph bar (mean) y, over(g, label(angle(45)))', 'graph hbox y, over(g)']) await out(c, s);
  assert.equal(c.state.pX, 'g');
});
test('rename *, lower | upper | proper; letters with accents in the new name', async () => {
  const c = await open(); await no(c, 'tab género', /the data have Género; rename \*, lower/); await out(c, 'rename *, lower'); assert.deepEqual(c._raw.names.slice(4, 6), ['género', 'edadaños']); assert.match(await out(c, 'tab género'), /Mujer/);
  await out(c, 'rename género año'); await out(c, 'rename (id g) (g ñu)'); assert.deepEqual(c._raw.names.slice(0, 2), ['g', 'ñu']); await out(c, 'rename y x, upper'); assert.ok(c._raw.names.includes('Y')); c.undo(); assert.ok(c._raw.names.includes('y')); await no(c, 'rename Zz*, lower', /not found/);
});
test('#delimit ; joins the lines up to the semicolon', async () => {
  const c = await open(); const t = await out(c, '#delimit ;\nsummarize y\n  x // two variables\n  ;\nforeach v in y x {;\n  quietly summarize `v\';\n  display "`v\' " r(N);\n};\ndisplay "a;b"; display "c";\n#delimit cr\ndisplay "end"\n'); assert.match(t, /y \|[\s\S]*x \|/); assert.match(t, /y 60[\s\S]*x 60[\s\S]*a;b[\s\S]*c[\s\S]*end/);
});
test('the log keeps the model line of a variable that is dropped later', async () => {
  const c = await open(); await out(c, 'gen byte h = y > 8'); await out(c, 'logit h x i.g'); await out(c, 'drop g'); assert.match(log(c), /\. logit h x i\.g\n/); assert.doesNotMatch(log(c), /encode/);
});
test('one-letter codes of %td; and / or in a condition; the header of svy: mean and of a clustered xtreg', async () => {
  const c = await open(); assert.equal((await out(c, 'display %tdCYND td(22dec2026)')).trim(), '20261222'); assert.equal((await out(c, 'display %tdCY-N-D td(02jan2026)')).trim(), '2026-01-02'); assert.equal((await out(c, 'display %tdDDmonCCYY td(02jan2026)')).trim(), '02jan2026');
  await no(c, 'sum y if g == 1 and x > 3', /unexpected "and": & is and, \| is or/); await out(c, 'gen w = 20 + y/3\nsvyset id [pw=w]'); assert.match(await out(c, 'svy: mean y'), /Population size = 1,\d{3}\.\d/);
  await out(c, 'gen u = mod(id, 5)\ngen t = ceil(id/5)\nxtset u t'); assert.match(await out(c, 'xtreg y x i.g i.t, fe vce(cluster u)'), /F\(4, 4\)\s+=\s+\.\n/);   // build .156: clusters less 1 (S6-terms:12)
});
test('estimates table names a factor before the continuous variable, as the regression table does', async () => {
  const c = await open(); await out(c, 'regress y c.x##i.g'); await out(c, 'estimates store a'); assert.match(await out(c, 'estimates table a'), /g#c\.x|g#\|\n\s+c\.x/); await out(c, 'estimates store ab'); assert.match(await out(c, 'est tab a*, b(%7.3f)'), /\sa\s+ab/);
});
test('a comment after /// joins the next line; // and /* */ inside quotes are text', async () => {
  const c = await open(); const t = await out(c, 'regress y x /// the first controls\n    id   ///   "more"\n    if g < 2, ///\n    vce(robust)\ndisplay "a // b" // shown whole\ndisplay "/* c */ d /// e"\n'); assert.match(log(c), /\. regress y x id if g ?< ?2, vce\(robust\)\n/); assert.match(t, /a \/\/ b/); assert.match(t, /\/\* c \*\/ d \/\/\/ e/);
});
test('the condition of a model is not written on the lines about it, nor on display', async () => {
  const c = await open(); for (const s of ['regress y x if g == 1', 'test x', 'predict p', 'display "ok"', 'estimates store m', 'margins, dydx(x)']) await out(c, s);
  const t = log(c); assert.match(t, /\. regress y x if g == 1\n/); for (const s of ['test x', 'predict p', 'display "ok"', 'estimates store m', 'margins, dydx(x)']) assert.ok(t.includes('\n. ' + s + '\n') || t.endsWith('\n. ' + s), s); assert.equal((t.match(/ if g == 1/g) || []).length, 1);
});
test('predict and test after pca do not answer with the regression before; graphs say what they leave out; sdtest names the smaller tail', async () => {
  const c = await open(); await out(c, 'regress y x'); await out(c, 'pca y x id'); assert.match(await out(c, 'predict f1'), /Scoring coefficients/); await no(c, 'test x', /not available after pca/); await no(c, 'manova y x = g', /type help for the commands it has/);
  const note = async s => (await V.run(c, s)).notes; assert.match(await note('graph box y x'), /x is left out/); assert.match(await note('graph bar y, over(g) over(s)'), /over\(g\) is left out/); assert.match(await note('graph bar y, by(g)'), /by\(\) is not drawn/);
  const t = await out(c, 'sdtest y == id'); assert.match(t, /f =\s+0\.\d+/); assert.match(t, /2\*Pr\(F < f\)/); assert.match(await out(c, 'sdtest id == y'), /2\*Pr\(F > f\)/);
});
test('the condition of an earlier line keeps its type when its variable is dropped', async () => {
  const c = await open(); for (const s of ['gen first = y > 8', 'summarize x if first == 0', 'tabulate g if first != 1', 'summarize x if s == "a"', 'drop first s']) await out(c, s);
  const t = log(c); assert.match(t, /\. summarize x if first == 0\n/); assert.match(t, /if first != 1/); assert.match(t, /if s == "a"\n/);
});
test('several variables in one graph: a line for each; the others are named; the last variable of scatter is x', async () => {
  const c = await open(), S = () => c.state, note = async s => (await V.run(c, s)).notes; await out(c, 'gen z = y + 1');
  for (const s of ['twoway line y z id', 'twoway (line y id) (line z id), title("two lines")', 'line y z id, sort']) { await out(c, s); assert.deepEqual([S().plotKind, S().pX, S().pY, S().pYs, S().csPages.line.ys], ['line', 'id', 'y', ['z'], ['z']], s); }
  await out(c, 'twoway line y id'); assert.deepEqual([S().pYs, S().csPages.line.ys], [[], []]); assert.match(await note('scatter y z x'), /shows y against x; left out: scatter z x/); assert.deepEqual([S().pX, S().pY], ['x', 'y']);
  assert.match(await note('twoway (scatter y x) (line z x)'), /left out: line z x/); assert.doesNotMatch((await note('twoway (scatter y x) (lfit y x)')) || '', /left out/);
});
test('la de, la val, la var; vif and hettest without estat; margins, vsquish', async () => {
  const c = await open(); await out(c, 'la de yy 0 "none" 1 "one" 2 "two"'); await out(c, 'la val g yy'); await out(c, 'la var y "The outcome"'); assert.match(await out(c, 'tab g'), /none/);
  await out(c, 'regress y x i.g'); assert.match(await out(c, 'vif'), /Mean VIF/); assert.match(await out(c, 'hettest'), /Breusch/); assert.match(await out(c, 'margins g, at(x=(1 5)) vsquish'), /_at#g/);
});
test('lines pasted from a Stata log: > continues, the numbers of a loop and the output are left out', async () => {
  const c = await open(); const t = await out(c, ['. summarize y, det', '', '    Variable |        Obs        Mean', '-------------+---------------------------------------------------------', '           y |         60     8.1', '', '. forvalues i = 1/2 {', '  2.   display "round `i\'"', '  3. }', 'round 1', 'round 2', '', '. display "one t', '> wo"', 'one two', '', '. regress y x ///', '>        id', 'r(198);', ''].join('\n'));
  assert.match(t, /round 1[\s\S]*round 2[\s\S]*one two/); assert.match(log(c), /\. regress y x id\n/); assert.ok(c.state.cpErrs.some(e => /4 lines of output|lines of output are left out/.test(e.msg || '')));
  await out(c, '. display 1\ndisplay 2\n');
});
test('the model with the constant alone; vce(rob), vce(clus g); Stata\'s short names', async () => {
  const c = await open(); const m = Number(/y \|\s+60\s+([\d.]+)/.exec(await out(c, 'sum y'))[1]), t = await out(c, 'regress y'); assert.match(t, /F\(0, 59\)\s+=\s+0\.00/); assert.match(t, /Model \|\s+0\s+0\s+\.\s/); assert.ok(Math.abs(Number(/_cons \|\s+([\d.]+)/.exec(t)[1]) - m) < 1e-5);
  await out(c, 'gen h = y > 8'); assert.match(await out(c, 'logit h'), /LR chi2\(0\)/); assert.match(await out(c, 'reg y x, vce(rob)'), /Robust/); assert.match(await out(c, 'reg y x, vce(clus g)'), /clusters in g/);
  for (const s of ['regr y x', 'cou if x > 2', 'desc y', 'on y g', 'so x', 'enc s, gen(sn)', 'histog y', 'corre y x', 'summar y']) await out(c, s);
});
test('a format narrower than its number prints the number, not 5e-01', async () => {
  const c = await open(), D = async s => (await out(c, 'display ' + s)).trim(); for (const [f, v] of [['%4.3f .517', '0.517'], ['%5.4f .59684', '0.5968'], ['%3.2f 12.345', '12.35'], ['%4.2f 1000', '1000.00'], ['%4.2f -.55', '-0.55'], ['%9.2f 1234567.891', '1.23e+06'], ['%9.2f 1.7e300', '1.7e+300'], ['%12.2fc 1234567890.123', '1.23e+09']]) assert.equal(await D(f), v, f);
});
test('rows of an interaction with long labels stay apart: margins, regress, estimates table; version #: command', async () => {
  const c = await open(); await out(c, 'gen h = mod(id, 2)\nlabel define a 0 "Democrat" 1 "Republican" 2 "Independent"\nlabel define b 0 "No college" 1 "College"\nlabel values g a\nlabel values h b'); const r = await out(c, 'version 16: regress y i.g##i.h'); assert.match(r, /\n Republican #\|\n {4}College  \|/);   // build .156: Stata 19 splits the levels at #, in a column of 12 or 13
  const m = await out(c, 'margins g#h'); for (const x of ['   Democrat #|\n No college  |', ' Republican #|\n    College  |', 'Independent #|\n No college  |']) assert.ok(m.includes(x), x); await out(c, 'estimates store a'); assert.match(await out(c, 'estimates table a'), / Republican #\|\n {4}College  \|/);
  const w = r.split('\n').filter(l => /[|+]/.test(l) && /Coefficient|College  \||_cons|-\+-/.test(l)).map(l => l.search(/[|+]/)).filter(k => k > 12); assert.equal(new Set(w).size, 1);
});
test('tabulate and levelsof look the format up once; more than 12,000 values are refused as in Stata', async () => {
  const N = 13000, c = await V.open(Buffer.from('id,k\n' + Array.from({ length: N }, (_, i) => (i + 1) + ',' + (i % 11000)).join('\n') + '\n'), 'big.csv'); const t0 = Date.now(); await no(c, 'tabulate id', /too many values/); await out(c, 'tabulate k'); await out(c, 'levelsof id'); assert.ok(Date.now() - t0 < 4000, 'took ' + (Date.now() - t0));
});
test('estimates stats; $S_DATE; predict after drop if counts the rows in use', async () => {
  const c = await open(); await out(c, 'drop if id == 7'); await out(c, 'regress y x'); await out(c, 'estimates store m1'); await out(c, 'regress y x i.g'); await out(c, 'estimates store m2'); const t = await out(c, 'est stats m1 m2'), L = t.split('\n').filter(l => /^\s+m[12] \|/.test(l)); assert.equal(L.length, 2);
  const v = L[0].split('|')[1].trim().split(/\s+/).map(Number); assert.ok(Math.abs(v[4] - (-2 * v[2] + 2 * 2)) < 1e-3 && Math.abs(v[5] - (-2 * v[2] + 2 * Math.log(59))) < 1e-3);
  assert.doesNotMatch(await out(c, 'predict rs, rstudent'), /missing/); assert.doesNotMatch(await out(c, 'predict xb1'), /missing/); assert.match(await out(c, 'display "$S_DATE"'), /^\d+ [A-Z][a-z]{2} \d{4}\s*$/);
});
test('svy: … if is logged as if, not as subpop(); svyset names the variable it does not find', async () => {
  const c = await open(); await out(c, 'gen w = 1 + mod(id, 3)\ngen p = ceil(id / 4)\nsvyset p [pw=w]'); const t = await out(c, 'svy: mean y if g == 1'); assert.match(t, /Number of obs   = 20/); assert.match(log(c), /\. svy: mean y if g == 1\n/); assert.doesNotMatch(log(c), /subpop/);
  await no(c, 'svyset psuid [pw=w]', /^.*variable psuid not found/); await no(c, 'svyset p [pw=w], strata(zz)', /variable zz not found/);
});
test('scatter y x, options || lfit y x draws the line; L.x where a command takes none', async () => {
  const c = await open(); for (const s of ['scatter y x, mlabel(id) || lfit y x', 'twoway scatter y x, jitter(5) msize(tiny) || lfit y x, lcolor(red)', 'scatter y x || lfit y x ||, title("a || b")']) { const r = await V.run(c, s); assert.equal(r.error || '', '', s); assert.equal(c.state.plotKind, 'scatter', s); assert.doesNotMatch(r.notes || '', /left out/, s); }
  await out(c, 'gen u = mod(id, 5)\ngen t = ceil(id/5)\nxtset u t'); assert.match(await out(c, 'xtreg y L.x, fe'), /\n\s+L1\. \|/); assert.match(await out(c, 'mixed y L.x || u:'), /\n\s+L1\. \|/); await no(c, 'mlogit g L.x', /L\.x not found\n\(this command takes no L\. here: make the variable first, for example\s+gen l_x = L\.x\)/);
});
test('a do-file that begins with clear and opens the file that is open runs; another file, and data of its own, stop it', async () => {
  const c = await open(); for (const l of ['import delimited "C:\\\\Users\\\\me\\\\survey.csv", clear', 'import delimited using survey.csv, varnames(1) clear', 'use survey, clear', 'use "https://example.org/data/survey.dta", clear', 'insheet using "survey.csv"'])
    assert.match(await out(c, 'clear all\nset more off\n' + l + '\nclear results\ndisplay "on"\n'), /on/, l);
  for (const l of ['use other.dta, clear', 'use y x using survey.csv', 'sysuse auto, clear']) { const r = await V.runDo(c, 'clear\n' + l + '\ndisplay "no"\n'); assert.match(r.error, /Files cannot be opened by command/, l); }
  const r = await V.runDo(c, 'clear\nset obs 100\n'); assert.match(r.error, /makes a new dataset/); assert.equal(c._raw.n, 60); await no(c, 'clear all', /would remove the data/);
});
