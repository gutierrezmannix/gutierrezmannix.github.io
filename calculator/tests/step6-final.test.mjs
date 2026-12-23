// Build .154, last checks before publishing: survey designs without a weight, the suggestion list, and the button that
// corrects a name's capitals. node --test calculator/tests/step6-final.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as V from './validation/runner.mjs';
const csv = fs.readFileSync(new URL('./stata-cert/data/gm26_pages.csv', import.meta.url)), open = () => V.open(csv, 'gm26_pages.csv');
const text = async (c, s) => { const r = await V.run(c, s); assert.ok(!r.error, s + ': ' + r.error); return (r.added || []).map(d => V.logText(c, d)).join('\n'); };
const row = (t, v) => (t.split('\n').find(l => new RegExp('^\\s*' + v + ' \\|').test(l)) || '').split('|')[1].trim().split(/\s+/).map(Number);

test('svy: needs a design, as in Stata; a design needs no weight', async () => {
  const c = await open(); for (const s of ['svy: regress y x1', 'svy: mean y', 'svy: tabulate grp']) assert.match((await V.run(c, s)).error || '', /^data not set up for svy, use svyset/, s);
  // R: svydesign(ids = ~1, weights = ~1) and svydesign(ids = ~psu, weights = ~1), then svyglm and svymean
  await text(c, 'svyset _n'); let t = await text(c, 'svy: regress y x1'); assert.match(t, /Population size = +150\b/); assert.deepEqual(row(t, 'x1').slice(0, 2), [0.8422394, 0.0606414]);
  await text(c, 'svyset psu'); t = await text(c, 'svy: mean y'); assert.match(t, /Number of PSUs   = 30 +Population size = 150\b/); assert.deepEqual(row(t, 'y').slice(0, 2), [7.096067, 0.1983994]);
  // a design without a weight replaces the weight of the design before
  await text(c, 'svyset psu [pw=w], strata(strata)'); assert.match(await text(c, 'svy: mean y'), /Population size = 228.08/); await text(c, 'svyset psu'); assert.deepEqual(row(await text(c, 'svy: mean y'), 'y').slice(0, 2), [7.096067, 0.1983994]);
  await text(c, 'svyset, clear'); assert.match((await V.run(c, 'svy: mean y')).error || '', /^data not set up for svy/);
});

test('the suggestions name the commands the console has learned, and each of them is known', async () => {
  const c = await open(), first = s => c.cpCompletions(s, s.length).list.map(x => x.name); assert.ok(first('xt').includes('xtreg')); assert.ok(first('e').includes('egen')); assert.ok(first('st').includes('stcox'));
  const no = []; for (const v of c.cpVerbs()) { const r = await V.run(c, v); if (/is unrecognized|not a Stata command/.test(r.error || '')) no.push(v); } assert.deepEqual(no, []);
});

test('a name typed with other capitals gets a button that runs the command with the right one', async () => {
  const c = await V.open(Buffer.from('Age,Vote\n20,1\n30,0\n41,1\n'), 'a.csv'), r = await V.run(c, 'summarize age'); assert.match(r.error, /^variable age not found/);
  assert.deepEqual(c.errFixes(r.error, 'cmd').map(x => x.label), ['Use Age instead']);
});

test('graph twoway is twoway; graph export and unfinished commands say what to do', async () => {
  const c = await open(); await text(c, 'graph twoway scatter y x1'); await text(c, 'graph tw (scatter y x1) (lfit y x1)');
  { const r = await V.run(c, 'graph export fig1.png, replace'); assert.ok(!r.error); assert.match(r.notes, /the Plots pane keeps every graph, and its Download menu saves/); }
  assert.match((await V.run(c, 'generate')).error, /^invalid syntax\n\(use {2}generate newvar = expression/); assert.match((await V.run(c, 'graph foo y')).error, /use {2}graph bar \| hbar/);
});

test('a text variable in a model is refused with the line to type, with and without i. and svy:', async () => {
  const c = await V.open(Buffer.from('y,b,g,x,w\n' + Array.from({ length: 24 }, (_, i) => [(i * 7) % 11, i % 2, 'AB'[i % 3 ? 0 : 1], i % 5, 1 + i % 2].join(',')).join('\n') + '\n'), 'text.csv'), err = async s => (await V.run(c, s)).error || '';
  for (const s of ['regress y g', 'logit b g', 'ologit y x g', 'poisson y g', 'mlogit x g', 'mixed y g || w:', 'probit b g']) assert.match(await err(s), /^no observations\n\(g is text .* encode g, generate\(g_c\) {2}then {2}i\.g_c/, s);
  // as the outcome: 0/1 for logit and probit (encode's 1 and 2 do not vary for Stata's logit), a numeric copy for the others
  for (const s of ['regress g y', 'ologit g y']) assert.match(await err(s), /encode g, generate\(g_c\) {2}then {2}use {2}g_c\)$/, s);
  for (const s of ['logit g y', 'probit g y', 'melogit g y || w:']) assert.match(await err(s), /generate byte g_1 = \(g == "B"\) if !missing\(g\) {2}then use {2}g_1\)$/, s);
  await text(c, 'generate byte g_1 = (g == "B") if !missing(g)'); await text(c, 'logit g_1 y');
  await text(c, 'svyset _n [pw=w]'); assert.match(await err('svy: regress y g'), /^no observations\n\(g is text/); assert.match(await err('svy: regress y i.g'), /^g: {2}string variables may not be used/);
  await text(c, 'tostring x, generate(xs)'); assert.match(await err('regress y xs'), /destring xs, replace/); await text(c, 'destring xs, replace'); await text(c, 'regress y xs'); await text(c, 'encode g, generate(g_c)'); await text(c, 'regress y i.g_c');
});
