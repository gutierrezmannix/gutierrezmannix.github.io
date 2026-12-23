// Build .154: what a student's session showed when builds .153 and .154 ran the same commands side by side. The data are
// made up here; no files are read.        node --test calculator/tests/step6-hunt.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import * as V from './validation/runner.mjs';
const csv = 'id,g,País,Año,x,s,y,¿vota?\n' + Array.from({ length: 40 }, (_, i) => [i + 1, i % 2, ['México', 'Perú', '', 'Chile'][i % 4], 1980 + i, (i * 7) % 13, ['NA', 'b', '', 'c', 'b'][i % 5], ((i * 5) % 17) + (i % 2), ['Sí', 'No'][i % 3 ? 0 : 1]].join(',')).join('\n') + '\n';
const open = () => V.open(Buffer.from(csv), 'encuesta.csv'), col = (c, v) => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);
const out = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); assert.equal(r.error || '', '', s + ': ' + r.error); return (r.added || []).map(d => V.logText(c, d)).join('\n'); };
const no = async (c, s, re) => { const r = await V.run(c, s); assert.match(r.error || '', re, s); };

test('recode in place: the next command reads the new codes', async () => {
  const c = await open(); await out(c, 'tab g'); await out(c, 'recode x (0/6=1) (7/max=2)'); assert.match(await out(c, 'sum x'), /\|\s+40\s+\S+\s+\S+\s+1\s+2/);
  await out(c, 'recode g (0=5)'); assert.match(await out(c, 'tab g'), /\n\s+5 \|\s+20 /); assert.match(await out(c, 'replace g = 0 if g == 5'), /20 real changes made/);
});
test('accents and ñ in variable names: conditions, expressions, by:, lincom, macros', async () => {
  const c = await open(); assert.equal((await out(c, 'count if País=="México"')).trim(), '10'); await out(c, 'gen año2 = Año + 1 if País != ""'); assert.equal(col(c, 'año2').filter(Number.isFinite).length, 30);
  await out(c, 'encode País, gen(país)'); assert.match(await out(c, 'regress y i.país Año'), /Perú/); assert.match(await out(c, 'lincom Año'), /\(1\) \|/); assert.match(await out(c, 'local año 3\ndi `año\''), /3/);
  assert.equal(((await out(c, 'bysort País: sum y')).match(/\by \|/g) || []).length, 4); await no(c, 'sum pais2', /not found/); await no(c, 'sum AÑO', /variable AÑO not found\n\(capital and small letters count: the data have Año\)/);
});
test('a text compared with "" or "NA" finds its rows in every command', async () => {
  const c = await open(); assert.equal((await out(c, 'count if s==""')).trim(), '8'); assert.match(await out(c, 'sum y if s==""'), /y \|\s+8 /); assert.match(await out(c, 'tab g if s=="NA"'), /Total \|\s+8 /); assert.match(await out(c, 'sum y if missing(s)'), /y \|\s+8 /);
  assert.match(await out(c, 'bysort s: tab g'), /Total \|\s+8 /);
});
test('do-files: a comment over several lines, tokenize, noisily inside quietly { }', async () => {
  const c = await open(); assert.match(await out(c, '/* header\n   of the file */\nsum y /* two\n lines */ x\n'), /y \|[\s\S]*x \|/);
  assert.match(await out(c, 'tokenize "a b c"\ndi "`1'+"'"+'-`3'+"'"+'"'), /a-c/);
  const t = await out(c, 'quietly {\n sum y\n noisily di "seen"\n noisily sum x\n}\n'); assert.match(t, /seen/); assert.match(t, /x \|/); assert.doesNotMatch(t, /y \|/);
});
test('abbreviated options count: mixed, cov(un); xtreg, rob', async () => {
  const c = await open(); await out(c, 'gen grp = ceil(id/5)'); await out(c, 'xtset grp'); assert.match(await out(c, 'xtreg y x, fe rob'), /Robust/); assert.match(await out(c, 'mixed y x || grp: x, cov(uns)'), /grp: Unstructured/);
});
test('twoway: the same if on every plot; different ones are refused by name; tin()', async () => {
  const c = await open(); await out(c, 'twoway (scatter y x if g==1) (lfit y x if g==1)'); await no(c, 'twoway (scatter y x if g==0) (scatter y x if g==1)', /different if on each plot/);
  await no(c, 'count if tin(1985,1990)', /time variable not set/); await out(c, 'tsset Año'); assert.equal((await out(c, 'count if tin(1985,1990)')).trim(), '6'); assert.equal((await out(c, 'count if twithin(1985,1990)')).trim(), '4');
});
test('svy: mean of a labelled 0/1 variable is one row; undo marks bysort: generate as undone', async () => {
  const c = await open(); await out(c, 'label define yn 0 "No" 1 "Yes"\nlabel values g yn\ngen w = 1 + mod(id,3)\nsvyset id [pw=w]'); const t = await out(c, 'svy: mean g'); assert.match(t, /\n\s+g \|\s+\.\d+/); assert.doesNotMatch(t, /Yes/);
  await out(c, 'bysort g (id): gen k = _n'); c.undo(); assert.ok(!c._raw.names.includes('k')); assert.ok(c.state.conLog.at(-1).undone);
});
test('random slope and melogit reach the maximum when the variable is far from zero', async () => {
  let z = 7; const r = () => (z = (z * 1103515245 + 12345) % 2147483648) / 2147483648, nrm = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283185307 * r()), rows = ['id,age,y,b'];
  for (let i = 1; i <= 60; i++) { const a = nrm() * 0.6, s = nrm() * 0.05, u = nrm() * 3; for (let k = 0; k < 6; k++) { const age = 20 + Math.floor(r() * 25); rows.push([i, age, (1 + a + (0.05 + s) * (age - 32) + nrm() * 0.3).toFixed(4), r() < 1 / (1 + Math.exp(-(-3 + 0.1 * (age - 32) + u))) ? 1 : 0].join(',')); } }
  const c = await V.open(Buffer.from(rows.join('\n') + '\n'), 'm.csv'), ll = t => Number(/Log likelihood = (-[\d.]+)/.exec(t)[1]);
  const raw = await out(c, 'mixed y age || id: age, covariance(unstructured)'); await out(c, 'gen ac = age - 32'); const cen = await out(c, 'mixed y ac || id: ac, covariance(unstructured)'); assert.ok(Math.abs(ll(raw) - ll(cen)) < 1e-4, ll(raw) + ' ' + ll(cen));
  const m1 = await out(c, 'melogit b age || id:'), m2 = await out(c, 'melogit b ac || id:'); assert.ok(Math.abs(ll(m1) - ll(m2)) < 1e-3, ll(m1) + ' ' + ll(m2)); assert.doesNotMatch(m1, /\|\s+\S+\s+\.0000\d+\s+\d{3,}/);
});
test('drop takes the format, the label and the notes of a variable with it; undo and restore bring them back; rename moves them', async () => {
  const c = await open(); await out(c, 'format y %5.2f\nlabel define L 1 "one"\nlabel values g L\nnotes y: about y'); for (const k of ['preserve', 'drop y g', 'gen y = 1', 'gen g = 1']) await out(c, k);
  assert.doesNotMatch(await out(c, 'describe y g'), /%5\.2f| L |\*/); await out(c, 'restore'); assert.match(await out(c, 'describe y g'), /%5\.2f/); assert.match(await out(c, 'notes'), /about y/);
  await out(c, 'drop y'); assert.doesNotMatch(await out(c, 'notes'), /about y/); c.undo(); assert.match(await out(c, 'notes'), /about y/); await out(c, 'rename y why'); assert.match(await out(c, 'notes'), /why:\s+1\.\s+about y/);
  await out(c, 'cluster wardslinkage x why, name(w)'); await out(c, 'cluster drop w'); assert.ok(!c._raw.names.some(v => /^w_/.test(v)));
});
