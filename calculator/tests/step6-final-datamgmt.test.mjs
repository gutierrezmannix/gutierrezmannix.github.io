// Build .154, the last look in a real browser: the data after sort, drop and a second file. The data are made up here; no
// files are read.        node --test calculator/tests/step6-final-datamgmt.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import * as V from './validation/runner.mjs';
const csv = 'id,g,x,name\n' + Array.from({ length: 12 }, (_, i) => [i + 1, i % 2, (i * 7) % 12, 'n' + (i + 1)].join(',')).join('\n') + '\n';
const open = () => V.open(Buffer.from(csv), 'encuesta.csv');
const out = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); assert.equal(r.error || '', '', s + ': ' + r.error); return (r.added || []).map(d => V.logText(c, d)).join('\n'); };
// the rows Browse shows, top to bottom, by their id
const shown = c => { const ix = c.browseIndex(); return Array.from({ length: ix.count }, (_, k) => c._raw.cols[0].a[ix.rows ? ix.rows[k] : k]); };
const col = (c, v) => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);
// what a click on a save button or a typed save puts in the Downloads folder
const saved = async (c, f) => { let blob = null; const C0 = URL.createObjectURL; URL.createObjectURL = b => { blob = b; return 'blob:x'; }; const D0 = document.createElement; document.createElement = () => ({ click() {} }); c.dlBlob = b => { blob = b; }; try { await f(); } finally { URL.createObjectURL = C0; document.createElement = D0; } return Buffer.from(await blob.arrayBuffer()); };

test('Browse shows the rows in the order sort and gsort left, as list does', async () => {
  const c = await open(); assert.equal(c.browseIndex().rows, null, 'nothing sorted: the file\'s order, without a list of rows');
  await out(c, 'sort x'); assert.deepEqual(shown(c), [1, 8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6]); assert.equal(c.browseIndex().extra, 1, 'the row for a new observation stays');
  await out(c, 'gsort -id'); assert.deepEqual(shown(c).slice(0, 3), [12, 11, 10]);
  await out(c, 'drop if g == 1'); assert.deepEqual(shown(c), [11, 9, 7, 5, 3, 1]);
  const d = await open(); await out(d, 'generate z = 1'); await out(d, 'sort x'); d.undo(); assert.deepEqual(shown(d).slice(0, 3), [1, 2, 3], 'Undo brings the order back with the data');
});
test('a value typed in Browse after sort or drop: the command names the observation by its new number', async () => {
  const c = await open(); await out(c, 'gsort -id'); await out(c, 'drop if g == 1'); assert.deepEqual(shown(c), [11, 9, 7, 5, 3, 1]);
  c.commitCell(8, 2, '99'); const d = c.state.conLog.at(-1); assert.equal(c.cmdText(d, 'stata'), 'replace x = 99 in 2'); assert.match(await out(c, 'list id x in 2'), /\|\s+9\s+99 \|/);
  const e = await open(); await V.runDo(e, 'gsort -id\ndrop if g == 1\n' + c.cmdText(d, 'stata')); assert.deepEqual(col(e, 'x'), col(c, 'x'), 'the same line typed gives the same data');
});
test('save and export delimited write what is in memory: the rows drop and keep left, in their order', async () => {
  const c = await open(); await out(c, 'gsort -x'); await out(c, 'drop if g == 1');
  let t = (await saved(c, () => out(c, 'export delimited using "pares.csv", replace'))).toString().trim().split('\n'); assert.equal(t[0], 'id,g,x,name'); assert.deepEqual(t.slice(1).map(l => l.split(',')[0]), ['11', '9', '7', '5', '3', '1']);
  const d = await V.open(await saved(c, () => out(c, 'save "pares.dta", replace')), 'pares.dta'); assert.equal(d._raw.n, 6); assert.deepEqual(Array.from(d._raw.cols[0].a, String), t.slice(1).map(l => l.split(',')[0]));
  // File ▾ Save data as CSV keeps every row (what drop set aside comes back with Undo), in the order on screen
  t = (await saved(c, () => c.saveCsv())).toString().trim().split('\n'); assert.equal(t.length, 13); assert.equal(t[1].split(',')[0], '6');
});
test('a second file: the console starts empty, and shows its results after Clear', async () => {
  const c = await open(), { E } = await V.load(); c._engineP = Promise.resolve(E); await V.run(c, 'summarize nothere'); await out(c, 'summarize x'); await out(c, 'summarize g'); await V.run(c, 'cls'); assert.equal(c.cpItems().length, 0);
  await c.ingest(new TextEncoder().encode('a,b\n1,2\n3,5\n4,4\n').buffer, 'otra.csv'); assert.equal(c.state.error || '', ''); assert.equal(c.state.fileName, 'otra.csv'); assert.equal(c.cpItems().length, 0, 'the error of the first file is gone');
  await out(c, 'summarize a'); assert.equal(c.cpItems().length, 1, 'the first result of the second file is on screen');
});
test('a saved session opens again as it was: order, storage types, formats, notes, label names, svyset, xtset, stset', async () => {
  const c = await open(), { E } = await V.load(); for (const l of ['generate lx = ln(x + 1)', 'format lx %9.2f', 'label define yn 0 "No" 1 "Yes"', 'label values g yn', 'notes x: made up', 'xtset g id', 'generate w = x + 1', 'svyset id [pw=w], strata(g)', 'stset id, failure(g)', 'gsort -x', 'drop if id > 10']) await out(c, l);
  const ask = ['describe', 'list id lx g in 1/3', 'notes', 'xtset', 'svyset', 'svy: mean id', 'summarize id', 'stset', 'count'], all = async k => { const o = []; for (const l of ask) o.push(await out(k, l)); return o.join('\n'); };
  const file = await saved(c, () => c.saveSession()), before = await all(c), d = await V.open(Buffer.from('a\n1\n'), 'otra.csv'); d._engineP = Promise.resolve(E); await out(d, 'xtset a');
  await d.ingest(new Blob([file]), 'encuesta.gm26.json'); assert.equal(d.state.error || '', ''); assert.equal(await all(d), before); assert.match(before, /lx +float +%9\.2f/); assert.match(before, /made up/);
  // a session of an older build has none of this and still opens
  const old = JSON.parse(file); delete old.data.more; const e = await V.open(Buffer.from('a\n1\n'), 'otra.csv'); e._engineP = Promise.resolve(E); await e.ingest(new Blob([JSON.stringify(old)]), 'encuesta.gm26.json'); assert.match(await out(e, 'count'), /10/);
});
test('Undo takes back drop if, keep if, keep in and sort, one at a time', async () => {
  const c = await open(), n = async () => +(await out(c, 'count')); await out(c, 'generate z = 1'); await out(c, 'drop if g == 1'); assert.equal(c.state.undoLabel, 'drop if g == 1'); await out(c, 'keep in 1/2'); await out(c, 'gsort -id'); assert.deepEqual(shown(c), [3, 1]);
  c.undo(); assert.deepEqual(shown(c), [1, 3]); c.undo(); assert.equal(await n(), 6); c.undo(); assert.equal(await n(), 12); assert.ok(c._raw.names.includes('z')); c.undo(); assert.ok(!c._raw.names.includes('z'));
  assert.match(c.cmdText(c.state.conLog.find(d => /drop if/.test(c.cmdText(d, 'stata'))), 'stata'), /^\* undone: drop if g == 1/, 'the do-file has it as a comment'); await out(c, 'drop if id > 9'); assert.equal(await n(), 9);
});
test('the saved R script is R: Stata-only lines are comments, loops and by: give their R lines, predict and collapse the right ones', async () => {
  const c = await open(); await out(c, '* tarea 1\nset more off\nbysort g: summarize x\nregress x id\npredict fit\npredict res, residuals\nforeach v in id x {\n generate l`v\' = ln(`v\' + 1)\n}\nologit g x\npredict p0 p1\ncollapse (mean) x (sd) sx = x (count) n = x, by(g)');
  const R = c.cpDoFileText(c.cpItems(), 'r'), L = R.split('\n'); assert.ok(L.includes('# tarea 1')); assert.ok(L.includes('# Stata: set more off')); assert.ok(L.includes('# Stata: foreach v in id x {')); assert.ok(L.includes('# Stata: bysort g: summarize x'));
  assert.ok(L.includes('sub <- subset(df, g == 0)') && L.includes('sub <- subset(df, g == 1)'), 'numbers stay numbers, also after collapse'); assert.match(R, /df\$lid <- with\(df, log\(\(id/); assert.match(R, /df\$lx <- with\(df, log\(\(x/);
  assert.ok(L.includes('df$fit <- predict(m, newdata = df)')); assert.ok(L.includes('df$res <- df$x - predict(m, newdata = df)')); assert.match(R, /\nm <- MASS::polr\(/); assert.match(R, /df\[, c\("p0", "p1"\)\] <- predict\(m, newdata = df, type = "probs"\)/);
  assert.match(R, /summarise\(sx = sd\(x, na.rm = TRUE\),\s+n = sum\(!is.na\(x\)\),\s+x = mean\(x, na.rm = TRUE\)/, 'the variable that keeps its name comes last: summarise() uses the new one from then on');
  const S = c.cpDoFileText(c.cpItems(), 'stata'); assert.match(S, /\nset more off\nbysort g: summarize x\nregress x id\n/); assert.equal((S.match(/generate l/g) || []).length, 1, 'the do-file has the loop once');
});
test('save "x.dta" keeps formats, the label of the data and the notes', async () => {
  const c = await open(); for (const l of ['generate lx = ln(x + 1)', 'format lx %9.2f', 'format x %8.1fc', 'format name %-10s', 'notes: datos inventados', 'notes x: de la hoja 2', 'generate double d = 0.1']) await out(c, l); c._raw.dlabel = 'Encuesta';
  const d = await V.open(await saved(c, () => out(c, 'save "x.dta", replace')), 'x.dta'); assert.deepEqual(d._raw.vfmts, { id: '%8.0g', g: '%8.0g', x: '%8.1fc', name: '%-10s', lx: '%9.2f', d: '%10.0g' }); assert.equal(d._raw.dlabel, 'Encuesta');
  assert.equal(await out(d, 'notes'), await out(c, 'notes')); assert.equal((await out(d, 'list in 1/4')), await out(c, 'list in 1/4'));
});
