// Build .156, review of the rules shared by all models: collinearity where two rules fit the one known fact, the notes about it, contrast, tables.
// node --test calculator/tests/part6-6s.test.mjs   Made-up data (24 units, 1996 to 2015, gaps); reference numbers from R 4.3.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run, runDo } from './validation/runner.mjs';

function panel() {
  let s = 20156; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), r = (v, d) => String(+v.toFixed(d)), L = ['id,year,y,x,arm,sex,site,d,k,three'];
  for (let i = 1; i <= 24; i++) { const a = 0.7 * z(), site = 1 + i % 6; for (let t = 1996; t <= 2015; t++) { if (u() < 0.12) continue; const x = z() + 0.3 * a, arm = 1 + Math.floor(u() * u() * 3), sex = u() < 0.4 ? 1 : 0, y = 3 + a + 0.6 * x + 0.5 * arm - 0.4 * sex + 0.3 * arm * sex + 0.04 * (t - 2005) + z(), l = 0.4 * x + 0.3 * arm - 1 + 0.5 * a, d = Math.log(1 / u() - 1) < l ? 1 : 0, m = Math.exp(0.2 + 0.2 * x); let k = 0, p = Math.exp(-m), q = u(); while (q > p && k < 30) { q -= p; k++; p *= m / k; } L.push([i, t, r(y, 3), r(x, 3), arm, sex, site, d, k, 1 + (l > -0.6) + (l > 0.2 && u() < 0.7 ? 1 : 0)].join(',')); } }
  return L.join('\n') + '\n';
}
const CSV = panel(), ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text + (r.notes ? '\n' + r.notes : ''); };
const fresh = async () => { const c = await open(Buffer.from(CSV), 'six.csv'); await ok(c, 'xtset id year'); return c; };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read|NaN/, cmd); };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
// the numbers of a table's rows whose label matches
const rowsOf = (t, re) => t.split('\n').filter(l => /\|/.test(l) && re.test(l.split('|')[0])).map(l => l.split('|')[1].trim().split(/\s+/).map(Number));
test('a slope that differs by group stays in the model over 20 years, without a note: its residual is far above 1e-9 of its squares (the Stata 19 run of part 7)', async () => {
  const c = await fresh(); await ok(c, 'generate double cy = year - 2005');
  for (const [m, o] of [['logit d', ''], ['probit d', ''], ['poisson k', ''], ['ologit three', ''], ['glm y', ''], ['xtreg y', ', re'], ['xtreg y', ', mle'], ['xtlogit d', ''], ['mlogit three', ''], ['mixed y', ' || id:']]) {
    const t = await ok(c, m + ' x i.sex##c.year' + o); assert.doesNotMatch(t, /omitted|far from 0|may leave/, m);
    const u = await ok(c, m + ' x i.sex##c.cy' + o); assert.doesNotMatch(u, /omitted|far from 0/, m); }
  // the same model as with the year centred (R: glm(d ~ x + sex * year, binomial))
  await ok(c, 'logit d x i.sex##c.year'); const b = await val(c, '_b[1.sex#c.year]'), s = await val(c, '_se[1.sex#c.year]'); near(b, 0.05479136361, 1e-6, 'b'); near(s, 0.0378551686018, 1e-6, 'se');
  for (const m of ['regress y x i.sex##c.year', 'xtreg y x i.sex##c.year, fe']) assert.doesNotMatch(await ok(c, m), /far from 0|omitted/, m);
});

test('a square made by hand is recognized: the note names both variables to make', async () => {
  const c = await fresh(); await ok(c, 'generate double year2 = year^2'); const t = await ok(c, 'logit d x year year2');
  assert.match(t, /^note: year2 omitted because of collinearity\.\n {6}\(year is far from 0, so its square nearly repeats it\. To keep both,\n {7}centre year first:\n {11}generate t = year - 2005\n {11}generate t2 = t\^2\n {7}and use t and t2 in place of year and year2\)$/m);
  await ok(c, 'generate t = year - 2005'); await ok(c, 'generate t2 = t^2'); assert.doesNotMatch(await ok(c, 'logit d x t t2'), /omitted|far from/);
});

test('the pages of the Tests menu say in their Stata code that Stata leaves out the square of a year; a product with a group stays', async () => {
  const c = await fresh(); await ok(c, 'generate double year2 = year^2'); await ok(c, 'generate double c2 = (year - 2005)^2'); await ok(c, 'generate double treatyear = sex*year');
  const code = (id, predictors, more) => { const info = c.asCatalog().find(i => i.id === id); assert.ok(info, id); c.asOpen(id); c.asSet({ fields: { y: ['d'], predictors, ...more } }); return c.asCmdIf(info, c.asPacket(info, c.state.analysisPages[id])).stata; };
  for (const [id, cmd, more] of [['probit', 'probit', {}], ['panel_re', 'xtreg', { subject: ['id'], time: ['year'] }], ['negbin', 'nbreg', {}], ['multinomial', 'mlogit', {}]]) {
    assert.match(code(id, ['x', 'year', 'year2'], more), new RegExp("^\\* Stata's " + cmd + ' leaves out year2 here \\(nearly collinear'), id);
    assert.doesNotMatch(code(id, ['sex', 'year', 'treatyear'], more), /leaves? out/, id);
    assert.doesNotMatch(code(id, ['x', 'year', 'c2'], more), /leaves? out/, id); }
  assert.doesNotMatch(code('panel_fe', ['x', 'year', 'year2'], { subject: ['id'], time: ['year'] }), /leaves? out/);
});

test('margins and pwcompare take chosen levels, i(2/3).x; contrast points to r(2 3).x; pwcompare, or exponentiates', async () => {
  const c = await fresh(), rows = t => rowsOf(t, /^ +\S+ +$/).filter(r => r.length > 4); await ok(c, 'regress y x i.site');
  const all = await ok(c, 'margins site'), some = await ok(c, 'margins i(2/4).site'); assert.deepEqual(rows(some), rows(all).slice(1, 4)); assert.equal(some.match(/^ +site \|$/gm).length, 1, 'one block');
  assert.deepEqual(rows(await ok(c, 'margins i(2 9).site')), rows(all).slice(1, 2)); await no(c, 'margins i(8 9).site', /level 8 9 of site not found in the estimation sample/);
  // the pairs among the levels 2, 3 and 4 only; the adjustment counts three comparisons
  const pw = await ok(c, 'pwcompare i(2/4).site, effects mcompare(bonferroni)'), P = rowsOf(pw, / vs /); assert.equal(P.length, 3); await ok(c, 'lincom 3.site - 2.site'); near(P[0][0], await val(c, 'r(estimate)'), 1e-6, 'pair'); near(P[0][3], Math.min(1, 3 * await val(c, 'r(p)')), 1e-2, 'p');
  await no(c, 'pwcompare 2.site', /there are not two of these levels/); await no(c, 'contrast i(2/4).site', /contrast r\(2 3 4\)\.site {2}compares these levels with the base/); assert.match(await ok(c, 'margins r.site'), /^Contrasts of adjusted predictions|^Contrasts of predictive margins/);
  await ok(c, 'logit d x i.arm'); const b = rowsOf(await ok(c, "pwcompare arm, effects"), / vs /), o = rowsOf(await ok(c, 'pwcompare arm, effects or'), / vs /); near(o[0][0], Math.exp(b[0][0]), 1e-6, 'odds ratio'); near(o[0][1], Math.exp(b[0][0]) * b[0][1], 1e-6, 'se'); near(o[0][4], Math.exp(b[0][4]), 1e-6, 'limit');
});

test('estimates table: varlabel writes the labels out, and a number longer than its format widens its column', async () => {
  const c = await fresh(); await ok(c, 'label variable x "Schooling of the parents"'); await ok(c, 'regress y x i.sex'); await ok(c, 'estimates store a'); await no(c, 'estimates table a, varlabel', /^0\.sex invalid name\n\(varlabel needs a value label for every level of a factor/); await ok(c, 'label define S 0 "Boys" 1 "Girls"'); await ok(c, 'label values sex S'); await ok(c, 'regress y x i.sex'); await ok(c, 'estimates store a'); const t = await ok(c, 'estimates table a, b(%4.3f) se varlabel');
  assert.match(t, /^ {2}Schooling of the parents \| +0\.\d{3}$/m); assert.match(t, /^ +Constant \|/m); assert.doesNotMatch(t, /_cons|\|-?\d/); assert.match(await ok(c, 'estimates table a'), /^ +_cons \|/m);
});

test('svy: logit, poisson and ologit leave the square of a year out as logit does; svy: regress keeps it', async () => {
  const c = await fresh(); await ok(c, 'svyset id'); for (const m of ['logit d', 'poisson k', 'ologit three']) { const t = await ok(c, 'svy: ' + m + ' x c.year##c.year'); assert.match(t, /note: c\.year#c\.year omitted because of collinearity\./, m); assert.match(t, /^c\.year#c\.year \| +0 {2}\(omitted\)$/m, m); assert.match(t, /Design df +=/, m); }
  assert.doesNotMatch(await ok(c, 'svy: regress y x c.year##c.year'), /omitted/); await ok(c, 'svy: logit d x c.year##c.year'); const b = await val(c, '_b[x]'), s = await val(c, '_se[x]'); await ok(c, 'svy: logit d x year'); near(await val(c, '_b[x]'), b, 1e-7, 'b'); near(await val(c, '_se[x]'), s, 1e-6, 'se');
  await ok(c, 'regress y i.arm##c.x'); await no(c, 'contrast x', /x is continuous in the model\n\(test x {2}tests its slope; {2}contrast group#c\.x {2}tests whether its slope differs/);
});

test('1b.x 2.x 3.x is i.x; 2.x 3.x without a base of their own is i(2 3).x, whose level 2 is the base (the Stata 19 run of part 7)', async () => {
  const c = await fresh(), table = t => t.slice(t.indexOf('Coefficient')).split('\n').filter(l => l.includes('|')); await ok(c, 'label define A 1 "Control" 2 "Low" 3 "High"'); await ok(c, 'label values arm A');
  const a = table(await ok(c, 'regress y x i.arm')); assert.deepEqual(table(await ok(c, 'regress y x 1b.arm 2.arm 3.arm')), a);
  // one coefficient, 3 against 1 and 2 together: the same as with a dummy for level 3
  const b = await ok(c, 'regress y x 2.arm 3.arm'); assert.equal(b.match(/^ +arm \|$/gm).length, 1); assert.doesNotMatch(b, /^ +Low {2}\|/m); assert.deepEqual(table(await ok(c, 'regress y x i(2 3).arm')), table(b)); const h = rowsOf(b, /^ +High/)[0]; await ok(c, 'generate byte high = arm == 3'); assert.deepEqual(rowsOf(await ok(c, 'regress y x high'), /^ +high/)[0], h);
  const t = await ok(c, 'regress y 2.arm x 3.arm'); assert.equal(t.match(/^ +arm \|$/gm).length, 1, 'read together at the place of the first'); assert.ok(t.indexOf('arm |') < t.search(/^ +x \|/m));
  await ok(c, 'regress y x 2.arm 3.arm'); const m = await ok(c, 'margins 2.arm 3.arm'); assert.match(m, /^ +Low {2}\| +\. {2}\(not estimable\)$/m); assert.match(m, /^ +High {2}\| +\d/m);
});

test('contrast says what (not testable) means; an empty cell does not run out of a narrow column of estimates table', async () => {
  const c = await fresh(); await ok(c, 'drop if arm == 3 & sex == 1'); await ok(c, 'regress y i.arm##i.sex'); const t = await ok(c, 'contrast arm'); assert.match(t, /\(not testable: a combination of levels has no observations[^]*contrast arm, emptycells\(reweight\)/);
  for (const m of ['contrast arm, emptycells(reweight)', 'contrast arm#sex', 'contrast r.arm@sex']) assert.doesNotMatch(await ok(c, m), /Option\n/, m);
  await ok(c, 'estimates store a'); const L = (await ok(c, 'estimates table a, b(%4.2f)')).split('\n'), bar = L.find(l => /Variable/.test(l)).indexOf('|'), end = l => l.trimEnd().length; const e = L.find(l => /\(empty\)/.test(l)), k = L.find(l => /_cons/.test(l)); assert.equal(e[bar + 1], ' '); assert.equal(end(e), end(k));
});
