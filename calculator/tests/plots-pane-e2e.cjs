// The Plots pane in a real browser, offline (build .143): NODE_PATH=$(npm root -g) node calculator/tests/plots-pane-e2e.cjs
// Checks that the graphs connected in build .143 reach the pane with the command that draws them (the Influence
// panel's avplot / lvr2plot / rvfplot, compare means' difference plot, the network model's fit charts), the badge on
// the Plots tab for a plot made while the pane is hidden, Settings ▸ New plots ▸ Open the Plots pane, Zoom (keys and
// focus) and Go to source. Made-up data only. GM26_SHOTS=dir saves screenshots. Fails on any console error.
const { chromium } = require('playwright'); const { pickBy } = require('./e2e-pick.cjs'); const path = require('path'), os = require('os'), fs = require('fs');
(async () => {
  const shots = process.env.GM26_SHOTS || '', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-plots-')), csv = path.join(tmp, 'made-up.csv');
  { let s = 11; const u = () => (s = (s * 16807) % 2147483647) / 2147483647, nrm = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
    const L = ['id,t,y,y2,x1,x2,grp,grp2'];
    for (let i = 0; i < 150; i++) { const x1 = +(5 + 2 * nrm()).toFixed(3), x2 = +(nrm()).toFixed(3), grp = ['A', 'B', 'C'][i % 3], grp2 = i % 2 ? 'ctl' : 'trt';
      const y = +(2 + 0.8 * x1 - 0.5 * x2 + (grp === 'B' ? 1 : grp === 'C' ? 2 : 0) + nrm()).toFixed(3);
      L.push([1 + (i % 30), i + 1, y, +(y + 0.4 + 0.7 * nrm()).toFixed(3), x1, x2, grp, grp2].join(',')); }
    fs.writeFileSync(csv, L.join('\n') + '\n'); }
  const b = await chromium.launch(); const fails = []; const check = (ok, what) => { console.log((ok ? '  ok  ' : '  FAIL') + ' ' + what); if (!ok) fails.push(what); };
  const errs = [], ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }), p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error' && !/net::|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push('PAGEERROR ' + String(e.stack || e).slice(0, 400)));
  await p.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2000);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.gi-drop').click()]); await fc.setFiles(csv);
  await p.waitForFunction(() => document.querySelector('.mf-main'), null, { timeout: 120000 }); await p.waitForTimeout(1500);
  // the page's component (the template's logic object), to run typed commands and read the Plots pane's list
  await p.evaluate(() => { const el = document.querySelector('.mf-main'), fk = Object.keys(el).find(k => k.startsWith('__reactFiber$')); let f = el[fk];
    while (f) { const sn = f.stateNode; if (sn && !(sn instanceof Node) && sn.logic && typeof sn.logic.notePlot === 'function') { window.__c = sn.logic; return; } f = f.return; } });
  check(await p.evaluate(() => !!window.__c), 'the calculator is loaded with the made-up data');
  const run = async cmd => {
    await p.evaluate(cmd => { const c = window.__c; window.__fin = false; c.cpRun(cmd, () => { window.__fin = true; }); }, cmd);
    await p.waitForFunction(() => { const c = window.__c; return window.__fin && !Object.keys(c._jobs || {}).length && !c._cpEngBusy && !((c._cpWaitUntil || 0) > Date.now()); }, null, { timeout: 120000 });
    await p.waitForTimeout(900);
  };
  const plots = () => p.evaluate(() => (window.__c._plots || []).map(q => ({ id: q.id, key: q.key, name: q.name, title: q.title, tab: q.tab, cmd: q.cmd, src: q.src })));
  const last = async key => (await plots()).filter(q => q.key === key).pop();
  const showPlot = key => p.evaluate(k => { const c = window.__c, i = c._plots.map(q => q.key).lastIndexOf(k); c.setState({ plotCur: i, plotView: 'one' }); return i; }, key);
  const plotsTab = () => p.locator('button.mf-docktab').filter({ hasText: /^Plots/ }).first();

  // ---------- graphs connected in build .143 ----------
  await run('regress y x1 x2');
  await run('avplot x1'); let q = await last('dg-av-x1');
  check(!!q && q.name === 'Added-variable plot: x1' && q.title === 'Added-variable plot: x1' && /regress y x1 x2/.test(q.cmd) && /\navplot x1$/.test(q.cmd), 'avplot x1 reaches the Plots pane, with regress … then avplot x1 under it — ' + JSON.stringify(q && q.cmd));
  await run('lvr2plot'); q = await last('dg-lvr2');
  check(!!q && q.name === 'Leverage against normalized residual squared' && /\nlvr2plot$/.test(q.cmd), 'lvr2plot reaches the Plots pane');
  await run('rvfplot'); q = await last('dg-rvf');
  check(!!q && /\nrvfplot$/.test(q.cmd) && q.src && q.src.tab === 'reg' && q.src.rgStep === 6, 'rvfplot: the Influence panel’s plot (marked rows) reaches the pane, made on Regression step 6');
  // compare means: the difference and its confidence interval
  const clickText = label => p.evaluate(l => { const e = [...document.querySelectorAll('button')].find(x => x.offsetParent && x.textContent.trim() === l); if (e) e.click(); return !!e; }, label);
  for (let k = 0; k < 3; k++) { if (await clickText('One-sample, independent and paired t-tests')) break; await p.locator('button.mf-nav[data-nav="tests"]').click(); await p.waitForTimeout(700); }
  await p.waitForTimeout(700);
  await pickBy(p, p, 'Outcome', 'y'); await p.waitForTimeout(350); await pickBy(p, p, 'What to compare with', 'groups'); await p.waitForTimeout(350); await pickBy(p, p, 'Group variable', 'grp2'); await p.waitForTimeout(1300);
  q = await last('tt-diff');
  check(!!q && q.name === 'The difference and its confidence interval' && q.tab === 't-tests', 'compare means: the difference and its interval reaches the Plots pane — ' + JSON.stringify(q && { name: q.name, tab: q.tab, cmd: q.cmd }));
  // the network model's fit charts (drawn here from made-up summaries, as the Networks tab draws them after a model)
  await p.evaluate(() => { const c = window.__c, rows = Array.from({ length: 6 }, (_, i) => ({ label: String(i), obs: 5 - Math.abs(2 - i), lo: 1, hi: 6, med: 3, max: 6, p: i === 5 ? 0.01 : 0.5 }));
    const div = document.createElement('div'); div.id = 'gm26-gof-test'; document.body.appendChild(div); window.__gofRoot = ReactDOM.createRoot(div); window.__gofRoot.render(c.nlGofView({ nsim: 100, degree: rows, distance: rows }, false)); });
  await p.waitForTimeout(1200);
  q = await last('nl-gof-degree'); const q2 = await last('nl-gof-distance');
  check(!!q && !!q2 && q.name === 'Network model fit: Ties per node' && q2.name === 'Network model fit: Steps between pairs' && /ergm::gof/.test(q.cmd), 'network model: each fit chart reaches the Plots pane, with the R code that draws it');
  await p.evaluate(() => { window.__gofRoot.unmount(); document.getElementById('gm26-gof-test').remove(); });

  // ---------- the badge ----------
  await p.locator('button.mf-docktab').filter({ hasText: /^Report/ }).first().click(); await p.waitForTimeout(400);
  await run('histogram y');
  let tab = plotsTab(), aria = await tab.getAttribute('aria-label');
  check(await tab.locator('.mf-plotnew').count() === 1 && /1 new/.test(await tab.innerText()) && /, 1 new$/.test(aria || ''), 'a plot made while the Report pane shows: the Plots tab says “1 new” (label: ' + aria + ')');
  if (shots) await p.screenshot({ path: path.join(shots, 'plots-badge.png') });
  await tab.click(); await p.waitForTimeout(400);
  check(await plotsTab().locator('.mf-plotnew').count() === 0 && !/new/.test(await plotsTab().getAttribute('aria-label')), 'showing the Plots pane clears the badge');

  // ---------- Settings ▸ New plots ▸ Open the Plots pane ----------
  const settings = async choice => { await p.locator('.mf-setwrap > button').click(); await p.waitForTimeout(400); await p.locator('.mf-settings').getByRole('tab', { name: 'Display' }).click(); await p.waitForTimeout(200); await p.locator('[aria-label="New plots"] button').filter({ hasText: choice }).click(); await p.waitForTimeout(250); await p.keyboard.press('Escape'); await p.waitForTimeout(300); };
  await settings('Open the Plots pane');
  check(await p.evaluate(() => (window.__c.state.view || {}).plotOpen === 'open'), 'Settings ▸ New plots: “Open the Plots pane” is kept');
  await p.locator('button.mf-docktab').filter({ hasText: /^Report/ }).first().click(); await p.waitForTimeout(400);
  await run('graph box y'); await p.waitForTimeout(300);
  check(await plotsTab().getAttribute('aria-current') === 'true' && await p.locator('[data-screen-label="Plots pane"]').count() === 1, 'with that setting, a new plot opens the Plots pane');
  await settings('Show a badge');
  check(await p.evaluate(() => (window.__c.state.view || {}).plotOpen === 'badge'), 'and “Show a badge” sets it back');

  // ---------- Zoom ----------
  await showPlot('cb-box-0'); await p.waitForTimeout(300);
  await p.locator('.mf-plot-zoombtn').click(); await p.waitForTimeout(400);
  const dlg = p.locator('[role="dialog"].mf-zoom-box');
  check(await dlg.count() === 1 && await dlg.locator('.mf-zoom-stage svg').count() >= 1 && /mf-zoom-close/.test(await p.evaluate(() => document.activeElement && document.activeElement.className)), 'Zoom opens a dialog with the plot, the focus on Close');
  if (shots) await p.screenshot({ path: path.join(shots, 'plots-zoom.png') });
  await p.keyboard.press('+'); await p.waitForTimeout(200);
  check(/150%/.test(await p.locator('.mf-zoom-pct').innerText()), '+ zooms to 150%');
  const w1 = await p.evaluate(() => document.querySelector('.mf-zoom-img svg').getBoundingClientRect().width);
  await p.keyboard.press('-'); await p.waitForTimeout(200);
  const w0 = await p.evaluate(() => document.querySelector('.mf-zoom-img svg').getBoundingClientRect().width);
  check(/Fit/.test(await p.locator('.mf-zoom-pct').innerText()) && w1 > w0 * 1.3, '− goes back to fit the window (the plot was ' + Math.round(w1) + ' px wide at 150%, ' + Math.round(w0) + ' px fitted)');
  const pos0 = await p.locator('.mf-zoom .mf-pos').innerText(); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(250); const pos1 = await p.locator('.mf-zoom .mf-pos').innerText();
  check(pos0 !== pos1, '← shows the previous plot (' + pos0 + ' → ' + pos1 + ')');
  for (let i = 0; i < 9; i++) await p.keyboard.press('Tab');
  check(await p.evaluate(() => !!(document.activeElement && document.activeElement.closest('[role="dialog"]'))), 'Tab keeps the focus inside the dialog');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  check(await dlg.count() === 0 && /mf-plot-zoombtn/.test(await p.evaluate(() => document.activeElement && document.activeElement.className)), 'Esc closes the dialog and the focus returns to Zoom');

  // ---------- Go to source ----------
  await p.evaluate(() => window.__c.setState({ tab: 'one' })); await p.waitForTimeout(400);
  await showPlot('cb-box-0'); await p.waitForTimeout(300);
  await p.getByRole('button', { name: '↩ Go to source' }).click(); await p.waitForTimeout(900);
  let st = await p.evaluate(() => ({ tab: window.__c.state.tab, kind: window.__c.state.plotKind }));
  check(st.tab === 'plots' && st.kind === 'box', 'Go to source: the box plot opens Charts ▸ Box plot again (' + JSON.stringify(st) + ')');
  await showPlot('dg-av-x1'); await p.waitForTimeout(300);
  await p.getByRole('button', { name: '↩ Go to source' }).click(); await p.waitForTimeout(900);
  st = await p.evaluate(() => ({ tab: window.__c.state.tab, step: window.__c.state.rgStep }));
  check(st.tab === 'reg' && st.step === 6, 'Go to source: the added-variable plot opens Regression, step 6 (' + JSON.stringify(st) + ')');
  if (shots) await p.screenshot({ path: path.join(shots, 'plots-source.png') });

  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails.length ? fails.length + ' FAILED' : 'all passed'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
