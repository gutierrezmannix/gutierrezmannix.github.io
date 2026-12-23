// The panel commands (build .155) in a real browser, offline:
//   NODE_PATH=$(npm root -g) node calculator/tests/panel-e2e.cjs
// A do-file of a comparative politics course on made-up countries runs in the page: xtset, xtreg fe and re, hausman, margins with
// marginsplot, xtpcse, xtlogit, xtline. Then: the command box answers a missing comma, the graphs reach the Plots pane, no table is
// wider than the console, and the Fixed effects page still opens. GM26_SHOTS=dir saves screenshots. Fails on any console error.
const { chromium } = require('playwright'); const path = require('path'), os = require('os'), fs = require('fs');
(async () => {
  const shots = process.env.GM26_SHOTS || '', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-panel-')), csv = path.join(tmp, 'countries.csv');
  { let s = 29; const u = () => (s = (s * 16807) % 2147483647) / 2147483647, z = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u()); const L = ['country,year,turnout,democ,lgdp,conflict'];
    for (let c = 1; c <= 12; c++) { const a = 5 * z(), d0 = 50 + 12 * z(); for (let y = 2000; y <= 2019; y++) { if (c === 4 && y === 2007) continue; const d = +(d0 + 6 * z()).toFixed(1), g = +(8.5 + 0.02 * (y - 2000) + 0.5 * z()).toFixed(3); L.push(['Country ' + String.fromCharCode(64 + c), y, +(60 + a + 0.15 * d + 1.5 * (g - 8.5) + 2.5 * z()).toFixed(2), d, g, u() < 1 / (1 + Math.exp(1 + 0.03 * (d - 50) - 0.1 * a)) ? 1 : 0].join(',')); } }
    fs.writeFileSync(csv, L.join('\n') + '\n'); }
  const b = await chromium.launch(); const fails = []; const check = (ok, what) => { console.log((ok ? '  ok  ' : '  FAIL') + ' ' + what); if (!ok) fails.push(what); };
  const errs = [], p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  p.on('console', m => { if (m.type() === 'error' && !/net::|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push('PAGEERROR ' + String(e.stack || e).slice(0, 400)));
  await p.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2000);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.gi-drop').click()]); await fc.setFiles(csv);
  await p.waitForFunction(() => document.querySelector('.mf-main'), null, { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const el = document.querySelector('.mf-main'), fk = Object.keys(el).find(k => k.startsWith('__reactFiber$')); let f = el[fk];
    while (f) { const sn = f.stateNode; if (sn && !(sn instanceof Node) && sn.logic && typeof sn.logic.notePlot === 'function') { window.__c = sn.logic; return; } f = f.return; } });
  const runDo = async text => { const e0 = await p.evaluate(() => (window.__c.state.cpErrs || []).length); await p.evaluate(t => window.__c.cpRunMany(t), text); await p.waitForFunction(() => !window.__c._cpBatch, null, { timeout: 180000 }); await p.waitForTimeout(1500);
    return p.evaluate(k => (window.__c.state.cpErrs || []).slice(k).filter(e => e.kind === 'err' && !/^end of do-file/.test(e.msg || '')).map(e => e.cmd + ' → ' + e.msg), e0); };
  const shot = async n => { if (shots) await p.screenshot({ path: path.join(shots, 'panel-' + n + '.png') }); };
  const bad = await runDo(['* turnout in twelve invented countries', 'encode country, generate(cid)', 'xtset cid year', 'xtdescribe', 'xtsum turnout democ', 'xtreg turnout democ lgdp, fe', 'estimates store fe', 'xtreg turnout democ lgdp, re', 'estimates store re', 'xttest0', 'hausman fe re',
    'estimates table fe re, b(%9.3f) se stats(N r2_w)', 'xtreg turnout c.democ##c.lgdp i.year, fe vce(cluster cid)', 'testparm i.year', 'margins, dydx(democ) at(lgdp = (8 8.5 9))', 'marginsplot, yline(0)', 'xtpcse turnout democ lgdp if cid != 4, correlation(ar1)', 'xtlogit conflict democ lgdp, re', 'margins, dydx(democ)', 'xtline turnout if cid <= 6'].join('\n'));
  check(!bad.length, 'the do-file runs to its end' + (bad.length ? ': ' + bad.join(' | ') : ''));
  await p.evaluate(() => window.__c.setState({ cpOpen: true, tab: 'console' })); await p.waitForTimeout(900); const T = await p.evaluate(() => document.body.innerText);
  for (const [re, what] of [[/Fixed-effects \(within\) regression/, 'xtreg, fe'], [/Random-effects GLS regression/, 'xtreg, re'], [/Test of H0: Difference in coefficients not systematic/, 'hausman'], [/chibar2\(01\)/, 'xttest0'], [/Prais.Winsten regression, correlated panels corrected standard errors/, 'xtpcse'], [/Random-effects logistic regression/, 'xtlogit'], [/Span\(year\)/, 'xtdescribe'], [/within/, 'xtsum']]) check(re.test(T), what + ' prints its table in the console');
  check(!/undefined|NaN|\[object Object\]/.test(T), 'no undefined, NaN or object text on the page');
  const wide = await p.evaluate(() => [...document.querySelectorAll('pre')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'visible').length); check(wide === 0, 'no table runs out of its box (' + wide + ')'); await shot('console');
  const plots = await p.evaluate(() => (window.__c._plots || []).map(q => q.name + ' | ' + String(q.cmd || '').split('\n').pop())); check(plots.some(q => /marginsplot, yline\(0\)/.test(q)) && plots.some(q => /xtline turnout if cid <= 6/.test(q)), 'marginsplot and xtline reach the Plots pane (' + plots.join('; ') + ')');
  const hint = await runDo('xtreg turnout democ fe'); check(/options go after a comma: {2}xtreg turnout democ, fe/.test(hint.join(' ')), 'a missing comma is answered with the line as it should be');
  const e0 = errs.length; await p.evaluate(() => { const c = window.__c; c.setState({ cpOpen: false }); c.asOpen('panel_fe'); }); await p.waitForTimeout(1200); check(errs.length === e0 && /fixed effects/i.test(await p.evaluate(() => document.body.innerText)), 'the Fixed effects page opens'); await shot('page');
  check(!errs.length, 'no error in the browser console' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : '')); console.log(fails.length ? 'FAILED ' + fails.length : 'ALL OK'); await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
