// The console's graphs in a real browser, offline (build .146): NODE_PATH=$(npm root -g) node calculator/tests/console-graphs-e2e.cjs
// Each graph command typed in the console opens its chart on the Charts page, the chart is drawn (bars, curves, points,
// spikes and bands), and it reaches the Plots pane with the typed command under it: histogram with normal and kdensity,
// kdensity with normal, lowess, qnorm, pnorm, ac and pac (after tsset), graph dot, the slope chart's do-file
// (preserve, collapse, pcspike, restore). The Charts page's new controls show. Made-up data only.
// GM26_SHOTS=dir saves screenshots. Fails on any console error.
const { chromium } = require('playwright'); const path = require('path'), os = require('os'), fs = require('fs');
(async () => {
  const shots = process.env.GM26_SHOTS || '', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-graphs-')), csv = path.join(tmp, 'made-up.csv');
  { let s = 7; const u = () => (s = (s * 16807) % 2147483647) / 2147483647; const L = ['t,y,x,g,a,b']; let ar = 0;
    for (let i = 0; i < 160; i++) { ar = 0.6 * ar + (u() - 0.5) * 2; L.push([i + 1, ar.toFixed(4), (u() * 10).toFixed(2), ['North', 'South', 'East'][i % 3], (u() * 4 + 1).toFixed(2), (u() * 4 + 2).toFixed(2)].join(',')); }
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
  const runDo = async text => { const e0 = await p.evaluate(() => (window.__c.state.cpErrs || []).length); await p.evaluate(t => window.__c.cpRunMany(t), text); await p.waitForFunction(() => !window.__c._cpBatch, null, { timeout: 120000 }); await p.waitForTimeout(1800);
    return p.evaluate(e0 => (window.__c.state.cpErrs || []).slice(e0).filter(e => e.kind === 'err' && !/^end of do-file/.test(e.msg || '')).map(e => e.cmd + ' → ' + e.msg), e0); };
  const lastPlot = kind => p.evaluate(k => { const q = (window.__c._plots || []).filter(z => z.key === 'cb-' + k + '-0').pop(); return q ? { cmd: q.cmd, xml: q.xml } : null; }, kind);
  const count = (xml, re) => (xml.match(re) || []).length;

  const cases = [
    ['histogram y, normal kdensity', 'hist', x => count(x, /<rect /g) >= 10 && count(x, /<path d="M/g) >= 2, 'bars and the two curves'],
    ['kdensity y, normal', 'density', x => count(x, /<path d="M/g) >= 2 && /bandwidth = /.test(x), 'the kernel and normal curves, with Stata\'s note'],
    ['lowess y x, bwidth(.5)', 'smooth', x => count(x, /<circle /g) >= 150 && /lowess, bandwidth = 0\.5/.test(x), 'the points and the lowess line'],
    ['qnorm y', 'qnorm', x => count(x, /<circle /g) === 160 && /Inverse Normal/.test(x), 'a point per row, against the inverse normal'],
    ['pnorm a if g == "North"', 'pnorm', x => count(x, /<circle /g) > 40 && count(x, /<circle /g) < 60, 'the rows of the if only'],
    ['tsset t\nac y, lags(20)', 'ac', x => count(x, /<circle /g) === 20 && /Bartlett/.test(x), '20 spikes and Bartlett\'s bands'],
    ['pac y, lags(12) yw', 'pac', x => count(x, /<circle /g) === 12 && /se = 1\/sqrt\(n\)/.test(x), '12 spikes and ±z/√n bands'],
    ['graph dot (mean) a, over(g)', 'dot', x => count(x, /<circle /g) >= 3, 'a dot per group']
  ];
  for (const [cmd, kind, ok, what] of cases) {
    const e = await runDo(cmd), st = await p.evaluate(() => ({ tab: window.__c.state.tab, kind: window.__c.state.plotKind }));
    check(!e.length && st.tab === 'plots' && st.kind === kind, cmd.replace('\n', '; ') + ' opens the ' + kind + ' chart' + (e.length ? ': ' + e.join(' | ') : st.kind !== kind ? ' (opened ' + st.kind + ')' : ''));
    const pl = await lastPlot(kind), last = cmd.split('\n').pop();
    check(!!pl && pl.cmd.split('\n').includes(last), '  … in the Plots pane under "' + last + '"' + (pl ? '' : ' (no plot)'));
    check(!!pl && ok(pl.xml), '  … drawn: ' + what);
    if (shots) await p.screenshot({ path: path.join(shots, kind + '.png') });
  }
  // the Charts page shows the new controls (their labels are set in capitals by the page's style)
  await runDo('histogram y, normal'); let txt = await p.evaluate(() => document.body.innerText);
  check(/Curve over the bars/i.test(txt) && /Bar width/i.test(txt) && /First bar starts at/i.test(txt), 'the histogram page shows Curve over the bars, Bar width and First bar starts at');
  await runDo('kdensity y'); txt = await p.evaluate(() => document.body.innerText);
  check(/Kernel/i.test(txt) && /Half-width/i.test(txt) && /Add the normal density/i.test(txt), 'the density page shows Kernel, Half-width and Add the normal density');
  // the slope chart's code, as a do-file: the means of the groups, the data back afterwards
  const code = await p.evaluate(() => window.__c.cpChartCmd('slope', { x: 'g', lo: 'a', y: 'b' }).stata);
  let e = await runDo(code); const sl = await lastPlot('slope'), n = await p.evaluate(() => window.__c._raw.n);
  check(!e.length && !!sl && n === 160, 'the slope chart\'s do-file (preserve, collapse, pcspike, restore) draws it and the 160 rows are back' + (e.length ? ': ' + e.join(' | ') : ''));
  check(!!sl && /North/.test(sl.xml) && /South/.test(sl.xml) && /East/.test(sl.xml), '  … a line for each group');
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails.length ? fails.length + ' FAIL' : 'all ok');
  process.exit(fails.length ? 1 : 0);
})();
