// Build .155, review A (a student at work): what a student types around the panel models, run on the shipped bundle:
//   node --test calculator/tests/panel-review-ra.test.mjs
// Made-up data only: 6 countries, 2001-2010, one gap and two missing values. The numbers come from R 4 (noted where used) or
// from the same command written another way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run, runDo, load } from './validation/runner.mjs';

const NM = ['Arlen', 'Borduria', 'Cadria', 'Dorne', 'Elbonia', 'Freland'];
function rows() {
  let s = 4711; const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), out = [], r = (v, d) => +v.toFixed(d);
  for (let c = 1; c <= 6; c++) { const a = z(); for (let t = 2001; t <= 2010; t++) { const x = 0.4 * a + z(), w = 5 + z(), e = z(), y = 2 + a + 0.7 * x - 0.2 * w + 0.6 * e, d = u() < 0.4 ? 1 : 0; if (c === 3 && t === 2005) continue; out.push({ country: NM[c - 1], id: c, year: t, y: r(y, 3), x: r(x, 3), w: (c === 2 && t === 2004) || (c === 5 && t === 2009) ? '' : r(w, 3), d }); } }
  return out;
}
const R0 = rows(), csv = (L, ks) => [ks.join(','), ...L.map(o => ks.map(k => o[k]).join(','))].join('\n') + '\n', TXT = csv(R0, ['country', 'year', 'y', 'x', 'w', 'd']), NUM = csv(R0, ['id', 'year', 'y', 'x', 'w', 'd']);
const openCsv = t => open(Buffer.from(t), 'panel.csv');
const fresh = async () => { const c = await openCsv(NUM); await ok(c, 'xtset id year'); return c; };
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const no = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|is not a function|Cannot read|NaN/, cmd); return r.error; };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
// a .dta file with a time variable in a Stata date format, as Stata would save it
async function dta(fmt, from, step = 1) {
  const { E } = await load(), col = f => ({ k: 'n', a: Float64Array.from(R0, f) }), raw = { n: R0.length, names: ['id', 't', 'y', 'x'], labels: ['', '', '', ''], cols: [col(o => o.id), col(o => from + (o.year - 2001) * step), col(o => o.y), col(o => o.x)], vlabs: {}, stype: { id: 'int', t: 'double', y: 'double', x: 'double' }, vfmts: { t: fmt } };
  return open(Buffer.from(E.writeDTA(raw, {}).bytes), 'dates.dta');
}

test('… if e(sample): a new model on the rows of the last one', async () => {
  const c = await fresh(); await ok(c, 'xtreg y x w, fe'); assert.equal(await val(c, 'e(N)'), 57);
  assert.match(await ok(c, 'xtreg y x if e(sample), fe'), /Number of obs {5}= {9}57$/m, 'xtreg after xtreg'); const b = await val(c, '_b[x]'); await ok(c, 'xtreg y x if !missing(w), fe'); assert.equal(await val(c, '_b[x]'), b, 'the same rows');
  await ok(c, 'regress y x w'); assert.match(await ok(c, 'regress y x if e(sample)'), /Number of obs {3}= {8}57$/m, 'regress'); assert.equal(await val(c, 'e(N)'), 57);
  await ok(c, 'regress y x w'); assert.match(await ok(c, 'regress y x if e(sample) & year > 2005'), /Number of obs {3}= {8}29$/m, 'with another condition');
  await ok(c, 'regress y x w'); await ok(c, 'xtreg y x if e(sample), re'); assert.equal(await val(c, 'e(N)'), 57, 'xtreg after regress');
  await ok(c, 'logit d x w'); assert.match(await ok(c, 'logit d x if e(sample)'), /Number of obs = {5}57$/m, 'logit'); await ok(c, 'xtlogit d x w, re'); await ok(c, 'xtlogit d x if e(sample), re'); assert.equal(await val(c, 'e(N)'), 57, 'xtlogit');
  const c2 = await fresh(); await no(c2, 'regress y x if e(sample)', /^no observations\n\(there is no model yet/); await no(c2, 'xtreg y x if e(sample), fe', /^no observations\n\(there is no model yet/);   // e(sample) is 0 in every row, as in Stata
});

test('assert reads scalars, _b[] and e(), as generate and if do', async () => {
  const c = await fresh(); await ok(c, 'bysort id: egen my = mean(y)'); await ok(c, 'by id: egen mx = mean(x)'); await ok(c, 'gen dy = y - my'); await ok(c, 'gen dx = x - mx'); await ok(c, 'regress dy dx'); await ok(c, 'scalar byhand = _b[dx]');
  await ok(c, 'xtreg y x, fe'); await ok(c, 'assert abs(byhand - _b[x]) < 1e-6'); await ok(c, 'assert e(N) == 59'); await no(c, 'assert e(N_g) == 7', /assertion is false/);
});

test('the dates of a .dta file (%tm, %td, %tc), kept as text for the tabs, are Stata\'s numbers for xtset, L.x and expressions', async () => {
  const c = await dta('%tm', 600); assert.match(await ok(c, 'list t in 1/2'), /2010-01|2010m1/);
  assert.match(await ok(c, 'xtset id t'), /Panel variable: id \(unbalanced\)\n Time variable: t, 2010m1 to 2010m10, but with a gap\n {9}Delta: 1 month/); assert.match(await ok(c, 'xtset'), /2010m1 to 2010m10/);
  assert.match(await ok(c, 'gen lx = L.x'), /^\(7 missing values generated\)$/m); await ok(c, 'xtreg y L.x, fe'); const b = await val(c, '_b[L.x]');
  const d = await fresh(); await ok(d, 'xtreg y L.x, fe'); assert.equal(b, await val(d, '_b[L.x]'), 'the same lag as with a yearly number');
  assert.equal((await ok(c, 'count if t >= tm(2010m9)')).trim(), '12'); assert.equal((await ok(c, 'count if t == 600')).trim(), '6'); assert.equal((await ok(c, 'count if inrange(t, tm(2010m2), tm(2010m3))')).trim(), '12'); assert.equal((await ok(c, 'count if t == "2010-01"')).trim(), '6', 'the text the tabs show still works');
  await ok(c, 'gen yr = year(dofm(t))'); await ok(c, 'assert yr == 2010'); await ok(c, 'gen trend = t - tm(2010m1)'); await ok(c, 'summarize trend'); assert.equal(await val(c, 'r(max)'), 9); await ok(c, 'summarize t'); assert.equal(await val(c, 'r(min)'), 600);
  await ok(c, 'gen t2 = t'); await ok(c, 'format t2 %tm'); assert.match(await ok(c, 'xtset id t2'), /Time variable: t2, 2010m1 to 2010m10/);
  const q = await dta('%td', 20000); assert.match(await ok(q, 'xtset id t'), /04oct2014 to 13oct2014/); assert.match(await ok(q, 'list t in 1/1'), /04oct2014/); assert.equal(await val(q, 't[1]'), 20000); assert.equal((await ok(q, 'count if t > td(12oct2014)')).trim(), '6'); await ok(q, 'preserve'); await ok(q, 'collapse (mean) y, by(t)'); assert.match(await ok(q, 'tsset t'), /04oct2014 to 13oct2014\n/); await ok(q, 'restore');
  const h = await dta('%tc', 20000 * 864e5, 36e5); assert.match(await ok(h, 'xtset id t, delta(1 hour)'), /Delta: 1 hour/); assert.match(await ok(h, 'gen ly = L.y'), /^\(7 missing values generated\)$/m);
  await ok(h, 'gen d = t'); await ok(h, 'format d %td'); assert.match(await ok(h, 'list d in 1/1'), /1\.73e\+12/, 'milliseconds under %td are no date');
  // text stays text in a CSV file
  const s = await openCsv(csv(R0.map(o => ({ ...o, m: '2010-' + String(o.year - 2000).padStart(2, '0') })), ['id', 'm', 'y'])); const e = await no(s, 'xtset id m', /^string variables not allowed in varlist;\nm is a string variable/);
  assert.match(e, /gen m_d = monthly\(m, "YM"\)\n {4}format m_d %tm\n {4}xtset id m_d$/, 'the panel is kept: no advice to collapse it away'); await ok(s, 'gen m_d = monthly(m, "YM")'); await ok(s, 'format m_d %tm'); assert.match(await ok(s, 'xtset id m_d'), /2010m1 to 2010m10/);
});

test('a series of one panel: dfuller, corrgram and estat dwatson with if id == #', async () => {
  const c = await fresh(); await no(c, 'dfuller y', /^sample may not include multiple panels\n\(dfuller takes one series: choose a panel with {2}if id == 1\)/); const a = await ok(c, 'dfuller y if id == 4'); await ok(c, 'regress y x if id == 4'); const dw = await ok(c, 'estat dwatson'); await ok(c, 'regress y x'); await no(c, 'estat dwatson', /multiple panels/);
  const d = await openCsv(csv(R0.filter(o => o.id === 4), ['year', 'y', 'x'])); await ok(d, 'tsset year'); assert.equal(await ok(d, 'dfuller y'), a); await ok(d, 'regress y x'); assert.equal(await ok(d, 'estat dwatson'), dw);
});

test('options typed without the comma: the same line with it', async () => {
  const c = await fresh(), hint = async (cmd, want) => { const r = await run(c, cmd); assert.ok(r.error.endsWith('\n(options go after a comma:  ' + want + ')'), cmd + ' → ' + r.error); };
  assert.match((await run(c, 'xtreg y x fe')).error, /^variable fe not found\n/); await hint('xtreg y x fe', 'xtreg y x, fe'); await hint('xtreg y x i.year if year > 2002 fe vce(cluster id)', 'xtreg y x i.year if year > 2002, fe vce(cluster id)'); await hint('regress y x robust', 'regress y x, robust'); await hint('xtlogit d x fe', 'xtlogit d x, fe');
  await hint('summarize y detail', 'summarize y, detail'); await hint('egen m = mean(x) by(id)', 'egen m = mean(x), by(id)'); await hint('margins dydx(x)', 'margins, dydx(x)'); await ok(c, 'xtreg y x, fe'); await hint('predict r u', 'predict r, u');
  for (const cmd of ['regress y zz', 'xtreg y zz, fe', 'estimates store a b', 'regress y nope robust']) assert.doesNotMatch((await run(c, cmd)).error, /comma: {2}(estimates|regress y zz|xtreg y zz)/, cmd); assert.match((await run(c, 'regress y nope robust')).error, /not found/);
});

test('panel commands that are not here say what to type instead, and that works', async () => {
  const c = await fresh(), says = async (cmd, re) => { const r = await run(c, cmd); assert.match(r.error, /^command \w+ is unrecognized\n\(/, cmd); assert.match(r.error, re, cmd); return r.error; };
  const lines = t => t.split('\n').filter(l => /^ {4}\S/.test(l)).map(l => l.trim().replace(/\)$/, m => m)).map(l => l.replace(/ df\(#\)\s*$/, ' df(5)'));
  for (const l of lines(await says('xttest3', /xtgls y x, igls panels\(heteroskedastic\)/))) await ok(c, l); for (const l of lines(await says('xtserial y x', /test L\.r = -\.5/)).map(q => q.replace(/ = -\.5\)$/, ' = -.5'))) await ok(c, l);
  await ok(c, 'drop r'); await ok(c, 'xtreg y x i.year, fe vce(cluster id)'); const b = await val(c, '_b[x]'); await ok(c, 'areg y x i.year, absorb(id) vce(cluster id)'); near(await val(c, '_b[x]'), b, 1e-10, 'reghdfe\'s two ways');
  await says('reghdfe y x, absorb(id year)', /xtreg y x i\.year, fe vce\(cluster id\)/); await says('xtoverid', /estat mundlak/); await says('coefplot', /margins, dydx\(\*\)\n {4}marginsplot/); await says('xtabond y x', /pgmm/); await says('xtivreg y (x = w), fe', /ivregress 2sls y x i\.id \(z = w\), vce\(cluster id\)/); await says('xtscc y x, fe', /xtpcse y x/); await says('xttest2', /xtpcse/); await says('xtcsd, pesaran', /pcdtest/); await says('xtunitroot llc y', /dfuller y if id == 1/);
  await says('eststo: xtreg y x, fe', /estimates store/); await says('esttab', /estimates table/); await says('outreg2 using t.doc', /estimates table/); await says('xtdidregress (y) (d), group(id) time(year)', /xtreg y did i\.year, fe/); await says('matrix b = e(b)', /_b\[x\]/);
});

test('regress on no rows, or one, is an error; as many coefficients as rows is a perfect fit', async () => {
  const c = await fresh(); await no(c, 'regress y x if year > 3000', /^no observations$/); await no(c, 'regress y x if year > 3000, vce(robust)', /^no observations$/); await no(c, 'regress y x if id == 1 & year == 2001', /^insufficient observations$/); await ok(c, 'capture regress y x if year > 3000'); assert.equal(await val(c, '_rc'), 2000);
  const t = await ok(c, 'regress y x if id == 1 & year < 2003'); assert.match(t, /F\(1, 0\) +=/); assert.match(t, /R-squared +=  +1\.0000/); assert.doesNotMatch(t, /NaN|Infinity/); const t0 = Date.now(), r = await run(c, 'bysort id: regress y x if id > 4'); assert.match(r.error, /^no observations$/); assert.ok(Date.now() - t0 < 3000, 'and at once');
  const d = await runDo(c, 'regress y x if year > 3000\ndisplay "not reached"'); assert.match(d.error, /no observations/); assert.doesNotMatch(d.text, /not reached/, 'a do-file stops there');
});

test('xtline: every panel in order, one graph each or overlaid; if, in, titles; what is not drawn is named', async () => {
  const c = await openCsv(TXT); await no(c, 'xtline y', /^panel variable not set; use xtset varname \.\.\.\n/); await ok(c, 'encode country, gen(cid)'); await ok(c, 'xtset cid year'); const cfg = k => c.state.csPages[k];
  await ok(c, 'xtline y, overlay'); assert.equal(c.state.plotKind, 'line'); assert.deepEqual(cfg('line').sel, NM, 'all six, in the order of their codes'); assert.equal(cfg('line').title, 'y, by cid'); assert.equal(c.cbBuild('line').models[0].series.length, 6);
  await ok(c, 'xtline y'); assert.equal(c.state.plotKind, 'panel'); const m = c.cbBuild('panel').models; assert.equal(m.length, 6); assert.deepEqual(m.map(q => q.panel), NM);
  await ok(c, 'xtline y in 1/15, overlay title("First rows") legend(off)'); assert.equal(cfg('line').title, 'First rows'); assert.equal(cfg('line').legend, 'none'); assert.deepEqual(cfg('line').sel, NM.slice(0, 2)); assert.equal(c.cbBuild('line').models[0].n, 15, 'in is applied');
  await ok(c, 'xtline y if cid > 4'); assert.deepEqual(cfg('panel').sel, NM.slice(4)); assert.equal(cfg('panel').title, 'y, by cid', 'the title of the command before is gone'); await ok(c, 'xtline y x'); assert.deepEqual(cfg('panel').ys, ['x']); assert.equal(c.cbBuild('panel').models[0].series.length, 2);
  await ok(c, 'xtline y, i(country) t(year)'); assert.equal(cfg('panel').group, 'country'); assert.match(await ok(c, 'xtline y, overlay foo'), /note: foo is not drawn here/);
  await no(c, 'xtline y x, overlay', /^too many variables specified/); await no(c, 'xtline y, i(cid)', /i\(\) and t\(\) must be specified together/); await no(c, 'xtline y if year > 3000', /^no observations$/); await no(c, 'xtline nope', /^variable nope not found/);
  // the setting of a .dta file saved xtset, and a name for the margins plot of two variables
  const { E } = await load(), col = f => ({ k: 'n', a: Float64Array.from(R0, f) }), raw = { n: R0.length, names: ['id', 'year', 'y'], labels: ['', '', ''], cols: [col(o => o.id), col(o => o.year), col(o => o.y)], vlabs: {}, stype: { id: 'int', year: 'int', y: 'double' }, vfmts: {} };
  const d = await open(Buffer.from(E.writeDTA(raw, { chars: { _TSpanel: 'id', _TStvar: 'year', tis: 'year', iis: 'id' } }).bytes), 'saved.dta'); assert.match(await ok(d, 'xtset'), /Panel variable: id/); await ok(d, 'xtline y, overlay'); assert.equal(d.state.csPages.line.group, 'id');
  assert.equal(c.plotTitle('mgplot', 'marginsplot-democ-by-colony'), 'Margins plot: democ by colony'); assert.equal(c.plotTitle('gbox', 'y-by-g'), 'Box plots of y by g');
});

test('fewer clusters than coefficients: the test of the model is a dot, never NaN; the second word of a command is suggested', async () => {
  const c = await fresh(); for (const cmd of ['logit d x w ib2.id, vce(cluster id)', 'xtreg y x i.year, mle vce(cluster id)', 'xtreg y x i.year, re vce(cluster id)']) { const t = await ok(c, cmd); assert.match(t, /Wald chi2\(\d+\) += +\.$/m, cmd); assert.doesNotMatch(t, /NaN/, cmd); }
  const L = (v) => c.cpCompletions(v, v.length).list.map(q => q.name); assert.deepEqual(L('xt').slice(0, 2), ['xtset', 'xtdescribe']); assert.ok(L('xt').includes('xtline') && L('xt').includes('xttest0')); assert.deepEqual(L('estat m'), ['mundlak']); assert.deepEqual(L('xtreg y x, fe vce(cluster i'), ['id']); assert.deepEqual(L('estimates sto'), ['store']);
});

test('Tests ▾ Panel random effects: the logged Stata code gives the page\'s coefficients (panels of different lengths; random effects of the years)', async () => {
  const c = await openCsv(TXT), info = c.asCatalog().find(i => i.id === 'panel_re'), page = async (effects) => { c.asOpen('panel_re'); c.asSet({ fields: { y: ['y'], predictors: ['x', 'w'], subject: ['country'], time: ['year'] }, options: { ...info.options, effects } }); const pk = c.asPacket(info, c.state.analysisPages.panel_re), r = c._E.gmRun(pk).tables.find(t => /infer/.test(t.title)).rows, st = c.asCmdIf(info, pk).stata; if (effects !== 'twoways') { const d = await runDo(c, st); assert.equal(d.error, '', effects); } return { r, st }; };
  let q = await page('individual'); assert.match(q.st, /^xtreg y x w, re sa vce\(cluster country_c\)$/m); assert.match(q.st, /^\* panels of different lengths: Stata's sa/m); near(await val(c, '_b[x]'), q.r[1][1], 1e-3, 'x'); near(await val(c, '_b[w]'), q.r[2][1], 1e-3, 'w'); near(await val(c, '_b[_cons]'), q.r[0][1], 1e-3, '_cons');   // build .156: the Stata 19 run showed that Stata's sa is not quite plm's; the code says so
  q = await page('time'); assert.match(q.st, /^xtset year$/m); near(await val(c, '_b[x]'), q.r[1][1], 1e-3, 'random years: x'); near(await val(c, '_b[w]'), q.r[2][1], 1e-3, 'random years: w');
  q = await page('twoways'); assert.match(q.st, /^\* and an indicator for each year: another model/m);
  const b = await openCsv(csv(R0.filter(o => o.id !== 3 && o.w !== '').filter(o => ![2, 5].includes(o.id)), ['id', 'year', 'y', 'x', 'w'])); b.asOpen('panel_re'); b.asSet({ fields: { y: ['y'], predictors: ['x', 'w'], subject: ['id'], time: ['year'] } }); assert.match(b.asCmdIf(info, b.asPacket(info, b.state.analysisPages.panel_re)).stata, /^xtreg y x w, re vce\(cluster id\)$/m, 'equal lengths need no sa');
});

test('xtset on a repeated country-year: a few repeats are rows to look at; many rows per period are averaged', async () => {
  const c = await openCsv(NUM + '1,2003,1,1,5,0\n'); const e = await no(c, 'xtset id year', /^repeated time values within panel\n {2}1 row repeats a id–year pair/); assert.match(e, /\n {4}duplicates list id year\n/); assert.match(await ok(c, 'duplicates list id year'), /2003/); await ok(c, 'duplicates drop id year, force'); await ok(c, 'xtset id year');
  const s = await openCsv(csv([...R0, ...R0, ...R0], ['id', 'year', 'y'])); assert.match(await no(s, 'xtset id year', /^repeated time values within panel/), /collapse \(mean\) y, by\(id year\)/); await ok(s, 'collapse (mean) y, by(id year)'); await ok(s, 'xtset id year');
});

test('marginsplot, yline(0): drawn; look options are named; estimates table and replay say what is stored', async () => {
  const c = await fresh(); await ok(c, 'xtreg y c.x##c.w, fe'); await ok(c, 'margins, dydx(x) at(w=(4 5 6))'); assert.match(await ok(c, 'marginsplot, yline(0) scheme(s1mono)'), /Variables that uniquely identify margins: w\nnote: scheme\(\) is not drawn here/); await no(c, 'marginsplot, foo(1)', /marginsplot, foo\(1\) is not available here/);
  const svg = c.rgMgSvg({ xCat: false, grid: [1, 2], series: [{ label: '', pts: [{ x: 1, y: 3, plo: 2, phi: 4 }, { x: 2, y: 5, plo: 4, phi: 6 }] }] }, { pl: { ci: 'bars', draw: 'lp', w: 720, h: 420, pal: 'sendero', yline: '0' }, xName: 'w', byName: '', bv: null, model: '', ylab: 'Effects' }); assert.match(JSON.stringify(svg), /"strokeDasharray":"5 4"/);
  await no(c, 'estimates table fe', /^estimation result fe not found\n\(store a model with {2}estimates store fe/); await ok(c, 'estimates store m1'); await no(c, 'estimates table fe', /\(stored: m1\)$/); assert.match(await ok(c, 'estimates replay m1'), /^Model m1$[^]*Fixed-effects \(within\) regression/m);   // build .156
  await no(c, 'contrast d', /^factor d not found in list of covariates/);   // build .156: contrast is there
});

test('the logged R code keeps the rows of the if and in, e(sample) and the lags (each line was run in R 4 and gave the console\'s numbers)', async () => {
  const c = await fresh(), R = async cmd => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.added.map(d => c.cmdText(d, 'r')).join('\n'); };
  let t = await R('xtreg y x if year > 2005, fe'); assert.match(t, /^d <- subset\(df, \(is\.na\(year\) \| year > 2005\)\)\nlibrary\(plm\)\nm <- plm\(y ~ x, data = d, index = c\("id", "year"\), model = "within"\)/);
  await ok(c, 'xtreg y x w, fe'); t = await R('xtreg y x if e(sample), be'); assert.match(t, /^d <- df\[complete\.cases\(df\[, c\("y", "x", "w", "id"\)\]\), \]\n/); assert.match(await R('xtreg y x in 1/20, fe'), /^d <- df\[1:20, \]|seq_len\(nrow\(df\)\)/); assert.match(await R('xtreg y x if id < 5, fe vce(cluster id)'), /^d <- subset\(df, id < 5\)\n[^]*plm\(y ~ x, data = d, [^]*vcovCL\(l, cluster = g, type = "HC1"\)/); assert.match(await R('xtreg y x if id < 5, cre'), /^d <- subset\(df, /);
  assert.equal(await R('gen lx = L.x'), 'df$lx <- with(df, x[match(paste(id, year - 1), paste(id, year))])'); assert.equal(await R('gen dx = D.x'), 'df$dx <- with(df, (x - x[match(paste(id, year - 1), paste(id, year))]))'); assert.doesNotMatch(await R('gen f2 = F2.x + S2.w if L.x > 0'), /__ts/); assert.match(await R('count if L.x > 0'), /match\(paste\(id, year - 1\)/);
  const d = await dta('%tm', 600); await ok(d, 'xtset id t'); const r = await run(d, 'count if t >= tm(2010m9)'); assert.match(d.cmdText(r.added[0], 'r'), /t >= 608/);
});

test('slips of the hand: a name one letter off, an if after the comma', async () => {
  const c = await openCsv(TXT); assert.match(await no(c, 'summarize yaer', /^variable yaer not found/), /\(did you mean {2}year \?\)$/); assert.match(await no(c, 'gen z = contry', /not found/), /\(did you mean {2}country \?\)$/); assert.equal(await no(c, 'summarize abc', /./), 'variable abc not found'); assert.match(await no(c, 'summarize Year', /./), /capital and small letters count/);
  await ok(c, 'encode country, gen(cid)'); await ok(c, 'xtset cid year'); assert.match(await no(c, 'xtreg y x, fe if year > 2003', /^option if not allowed/), /\(if and in go before the comma: {2}xtreg y x if year > 2003, fe\)$/); await ok(c, 'xtreg y x if year > 2003, fe');
  await ok(c, 'xtlogit d x, fe'); await no(c, 'xttest0', /the last model is xtlogit\)/); await ok(c, 'regress y x'); assert.equal(await no(c, 'test year', /not found/), 'year not found', 'a variable of the data that is not in the model'); await ok(c, 'xtlogit d x, fe'); assert.doesNotMatch(await ok(c, 'xtreg y y x, fe'), /=\d{6,}|=\d\.\d{5,}/, 'a perfect fit keeps the layout');
});

test('a varlist with * or a range in regress and logit, as in xtreg', async () => {
  const c = await fresh(); await ok(c, 'gen x2 = x^2'); await ok(c, 'regress y x x2 w'); const b = await val(c, '_b[x2]'); await ok(c, 'regress y x* w'); assert.equal(await val(c, '_b[x2]'), b); await ok(c, 'quietly regress y x* w'); near(await val(c, '_b[x2]'), b, 1e-9, 'quietly'); await ok(c, 'regress y x-w if year > 2002, vce(robust)'); assert.equal(await val(c, 'e(N)'), R0.filter(o => o.year > 2002 && o.w !== '').length, 'x-w: x and w');
  await ok(c, 'logit d x*'); await ok(c, 'test x2'); await no(c, 'regress y nope*', /nope\* not found/); await ok(c, 'regress y c.x##c.w');
});

test('noheader leaves the header out, and e(cmdline) keeps the varlist as typed', async () => {
  const c = await fresh(); await ok(c, 'gen x2 = x^2'); const tbl = async cmd => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return String(c.conTable(r.added[r.added.length - 1], 'stata')); }, full = await tbl('regress y x x2'), t = await tbl('regress y x x2, noheader'); assert.match(full, /Number of obs/); assert.doesNotMatch(t, /Number of obs|Source/); assert.ok(full.includes(t.trim()), 'the same table'); assert.equal(await val(c, 'e(N)'), 59);
  for (const m of ['logit d x, nohead', 'probit d x, noheader', 'logistic d x, noheader']) assert.doesNotMatch(await tbl(m), /Number of obs|regression/, m);
  await ok(c, 'quietly regress y x, noheader'); await ok(c, 'regress y x*'); assert.equal((await ok(c, 'display "`e(cmdline)\'"')).trim(), 'regress y x*'); assert.doesNotMatch(await tbl('regress, noheader'), /Number of obs/, 'shown again');
  await ok(c, 'svyset [pweight = w]'); await no(c, 'svy: regress y x, noheader', /option noheader is not available with svy: regress here|option noheader is not available with regress here/);
});
