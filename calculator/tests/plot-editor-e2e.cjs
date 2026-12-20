// The plot editor in a real browser, offline (build .144): NODE_PATH=$(npm root -g) node calculator/tests/plot-editor-e2e.cjs
// ✎ Edit in the Plots pane: the title, axis titles and note, the colours (palette and one colour), the background,
// the letters and their size, and the size downloads have; Undo, Reset and Undo after Reset; the code with the edits
// (Stata options, R lines) in the dialog and in the pane; an added title on a plot that had none; an edited plot that
// its page draws again stays; SVG and PNG downloads at the chosen size; a saved session keeps the edits; keyboard use
// (focus, Tab staying in the dialog, Esc); a phone-sized screen. Also: a plot drawn again under a new key (rvfplot, then
// avplot x1) is no longer kept under the old key. Made-up data only. GM26_SHOTS=dir saves screenshots. Fails on any
// console error.
const { chromium } = require('playwright'); const path = require('path'), os = require('os'), fs = require('fs');
(async () => {
  const shots = process.env.GM26_SHOTS || '', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-edit-')), csv = path.join(tmp, 'made-up.csv');
  { let s = 7; const u = () => (s = (s * 16807) % 2147483647) / 2147483647, nrm = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
    const L = ['id,t,y,x1,x2,grp,grp2'];
    for (let i = 0; i < 120; i++) { const x1 = +(5 + 2 * nrm()).toFixed(3), x2 = +(nrm()).toFixed(3), grp = ['A', 'B', 'C'][i % 3], grp2 = i % 2 ? 'ctl' : 'trt';
      L.push([1 + (i % 30), i + 1, +(2 + 0.8 * x1 - 0.5 * x2 + (grp === 'B' ? 1 : grp === 'C' ? 2 : 0) + nrm()).toFixed(3), x1, x2, grp, grp2].join(',')); }
    fs.writeFileSync(csv, L.join('\n') + '\n'); }
  const b = await chromium.launch(); const fails = []; const check = (ok, what) => { console.log((ok ? '  ok  ' : '  FAIL') + ' ' + what); if (!ok) fails.push(what); };
  const errs = [], ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true }), p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error' && !/net::|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push('PAGEERROR ' + String(e.stack || e).slice(0, 400)));
  await p.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2000);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.gi-drop').click()]); await fc.setFiles(csv);
  await p.waitForFunction(() => document.querySelector('.mf-main'), null, { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const el = document.querySelector('.mf-main'), fk = Object.keys(el).find(k => k.startsWith('__reactFiber$')); let f = el[fk];
    while (f) { const sn = f.stateNode; if (sn && !(sn instanceof Node) && sn.logic && typeof sn.logic.notePlot === 'function') { window.__c = sn.logic; return; } f = f.return; } });
  check(await p.evaluate(() => !!window.__c), 'the calculator is loaded with the made-up data');
  const run = async cmd => {
    await p.evaluate(cmd => { const c = window.__c; window.__fin = false; c.cpRun(cmd, () => { window.__fin = true; }); }, cmd);
    await p.waitForFunction(() => { const c = window.__c; return window.__fin && !Object.keys(c._jobs || {}).length && !c._cpEngBusy && !((c._cpWaitUntil || 0) > Date.now()); }, null, { timeout: 120000 });
    await p.waitForTimeout(900);
  };
  const plots = () => p.evaluate(() => (window.__c._plots || []).map(q => ({ id: q.id, key: q.key, edited: !!(q.xml0 && window.__c.peEdited(q)), xml: q.xml, cmd: q.cmd, w: q.w, h: q.h })));
  const showLast = key => p.evaluate(k => { const c = window.__c, i = c._plots.map(q => q.key).lastIndexOf(k); c.setState({ plotCur: i, plotView: 'one' }); return i; }, key);
  const openPlots = async () => { await p.locator('button.mf-docktab').filter({ hasText: /^Plots/ }).first().click(); await p.waitForTimeout(400); };
  const dlg = p.locator('.pe-box'), code = () => p.locator('.pe-pre').innerText(), prevXml = () => p.locator('.pe-preview').innerHTML();
  const press = async (sel, name) => { await p.locator(sel).filter({ hasText: name }).first().click(); await p.waitForTimeout(250); };

  // ---------- a histogram: text, colours, letters, size; the code follows ----------
  await run('histogram y'); await openPlots(); await showLast('cb-hist-0');
  await p.locator('.mf-plot-editbtn').click(); await p.waitForTimeout(500);
  check(await dlg.isVisible() && await dlg.getAttribute('role') === 'dialog' && await dlg.getAttribute('aria-modal') === 'true', 'Edit opens the Edit plot dialog (a modal dialog)');
  check(await p.evaluate(() => document.activeElement && document.activeElement.id === 'pe-h'), 'focus moves to the dialog’s title');
  check(await p.locator('#pe-t-title').inputValue() === 'Distribution of y' && await p.locator('#pe-t-xtitle').inputValue() === 'y' && await p.locator('#pe-t-ytitle').inputValue() === 'Density', 'the title and axis titles are found and filled in');
  await p.locator('#pe-t-title').fill('Outcome "y" & its spread'); await p.waitForTimeout(250);
  await p.locator('#pe-t-xtitle').fill('Outcome (made-up units)'); await p.waitForTimeout(250);
  let x = await prevXml(), c0 = await code();
  check(x.includes('Outcome "y" &amp; its spread') && x.includes('Outcome (made-up units)'), 'the preview shows the new title and x-axis title (escaped as XML)');
  check(/^histogram y, .*title\(`"Outcome "y" & its spread"'\) xtitle\("Outcome \(made-up units\)"\)/m.test(c0), 'the Stata code writes them as title() (compound quotes) and xtitle() — ' + c0.split('\n').find(l => /^histogram/.test(l)));
  await press('.pe-group[aria-label="Palette"] button', 'Colour-blind safe');
  x = await prevXml(); c0 = await code();
  check(x.includes('#0072B2') && !x.includes('#2E7D58'), 'the colour-blind-safe palette recolours the bars');
  check(/color\("0 114 178"\)/.test(c0), 'the Stata code colours the bars: color("0 114 178")');
  check(await p.locator('.pe-group[aria-label="Palette"] button[aria-pressed="true"]').innerText().then(t => /Colour-blind safe/.test(t)), 'the palette button shows as pressed');
  await p.locator('#pe-c-0').evaluate((el, v) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }, '#aa3377'); await p.waitForTimeout(300);
  x = await prevXml(); check(x.includes('#AA3377') && /color\("170 51 119"\)/.test(await code()), 'a colour picked for one colour reaches the plot and the code');
  await press('.pe-group[aria-label="Font"] button', 'Serif'); await press('.pe-group[aria-label="Background"] button', 'Light grey');
  await p.locator('#pe-scale').focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  x = await prevXml(); c0 = await code();
  check(/Georgia/.test(x) && /#F2F2F2/.test(x) && /font-size="22\.11"/.test(x), 'serif letters, a light grey background and text at 110% reach the preview');
  check(/graph set window fontface "Georgia"/.test(c0) && /graphregion\(color\("242 242 242"\)\) plotregion\(color\("242 242 242"\)\)/.test(c0) && /scale\(1\.1\)/.test(c0), 'the Stata code: graph set window fontface, graphregion()/plotregion(), scale(1.1)');
  await press('.pe-group[aria-label="Size for downloads"] button', '6.5 in');
  c0 = await code(); check(/xsize\(6\.5\) ysize\([\d.]+\)/.test(c0) && /graph export "Distribution_of_y\.png", width\(1950\) replace/.test(c0), 'size 6.5 in: xsize()/ysize() and graph export …, width(1950)');
  check(/PNG 1950 × \d+ pixels/.test(await p.locator('.pe-hint').last().innerText()), 'the dialog says what size the downloads will have');
  // R
  await press('.pe-group[aria-label="Language"] button', 'R'); c0 = await code();
  check(/geom_histogram\(fill = "#AA3377"/.test(c0) && /labs\(title = "Outcome \\"y\\" & its spread", x = "Outcome \(made-up units\)"\)/.test(c0) && /theme\(text = element_text\(family = "serif", size = 12\.1\), plot\.background = element_rect\(fill = "#F2F2F2", colour = NA\)\)/.test(c0) && /ggsave\("Distribution_of_y\.png", width = 6\.5, height = [\d.]+, units = "in", dpi = 300\)/.test(c0), 'the R code: the geom’s fill, labs(), theme() and ggsave() — ' + c0.replace(/\n/g, ' ⏎ ').slice(0, 260));
  await press('.pe-group[aria-label="Language"] button', 'Stata');
  // Undo, Reset, Undo after Reset
  const before = await prevXml(); await p.locator('.pe-undo').click(); await p.waitForTimeout(300);
  check(!/xsize/.test(await code()) && (await prevXml()) === before, 'Undo takes back the last change (the size; the picture is the same)');
  await p.locator('.pe-undo').click(); await p.waitForTimeout(300);
  check(!/scale\(1\.1\)/.test(await code()) && /font-size="20\.1"/.test(await prevXml()), 'Undo again: the two steps of the text-size slider were one change');
  await p.locator('.pe-reset').click(); await p.waitForTimeout(300);
  const orig = await p.evaluate(() => { const c = window.__c, q = c._plots.find(z => z.id === c.state.peOpen); return q.xml === q.xml0; });
  check(orig && (await p.locator('#pe-t-title').inputValue()) === 'Distribution of y' && /^histogram y$/m.test(await code()), 'Reset: the plot and its code are as they were made');
  await p.locator('.pe-undo').click(); await p.waitForTimeout(300);
  check((await p.locator('#pe-t-title').inputValue()) === 'Outcome "y" & its spread' && /Georgia/.test(await prevXml()), 'Undo after Reset brings the edits back');
  // keyboard: Tab stays in the dialog; Esc closes and focus returns to Edit
  await p.locator('.pe-done').focus(); let inside = true;
  for (let k = 0; k < 60; k++) { await p.keyboard.press('Tab'); if (!(await p.evaluate(() => !!document.activeElement.closest('.pe-box')))) { inside = false; break; } }
  check(inside, 'Tab keeps the focus inside the dialog');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  check(!(await dlg.count()) && await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('mf-plot-editbtn')), 'Esc closes the dialog and the focus returns to Edit');
  const paneCmd = await p.locator('.mf-plot-cmd').innerText();
  check(/title\(`"Outcome "y" & its spread"'\)/.test(paneCmd) && /edited/.test(await p.locator('.mf-plot-meta').innerText()) && /Edit \(edited\)/.test(await p.locator('.mf-plot-editbtn').innerText()), 'the pane shows the code with the edits, “edited” and “Edit (edited)”');
  check((await p.locator('.mf-plot-stage').innerHTML()).includes('Outcome "y" &amp; its spread'), 'the pane shows the edited plot');
  // the dialect switch: the pane follows it
  await p.evaluate(() => window.__c.setState({ dialect: 'r' })); await p.waitForTimeout(300);
  check(/ggplot\(/.test(await p.locator('.mf-plot-cmd').innerText()) && /labs\(title/.test(await p.locator('.mf-plot-cmd').innerText()), 'with commands shown in R, the pane shows the R code with the edits');
  await p.evaluate(() => window.__c.setState({ dialect: 'stata' })); await p.waitForTimeout(300);

  // ---------- downloads at the chosen size ----------
  await p.locator('.mf-plot-editbtn').click(); await p.waitForTimeout(300); await press('.pe-group[aria-label="Size for downloads"] button', '6.5 in'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const dl = async item => { await p.locator('button[aria-haspopup="menu"]').filter({ hasText: 'Download' }).first().click(); await p.waitForTimeout(200);
    const [d] = await Promise.all([p.waitForEvent('download'), p.locator('.mf-menu-item').filter({ hasText: item }).first().click()]); return fs.readFileSync(await d.path()); };
  const svg = (await dl('This plot as SVG')).toString('utf8');
  check(/<svg[^>]*\swidth="6\.5in"/.test(svg) && /<svg[^>]*\sheight="[\d.]+in"/.test(svg) && /Georgia/.test(svg) && svg.includes('Outcome "y" &amp; its spread'), 'the SVG download is 6.5 in wide, in the serif letters chosen, with the new title');
  const png = await dl('This plot as PNG'); const pw = png.readUInt32BE(16);
  check(png.slice(1, 4).toString() === 'PNG' && pw === 1950, 'the PNG download is 1950 pixels wide (6.5 in at 300 dpi) — ' + pw);

  // ---------- an edited plot that its page draws again stays ----------
  // (the same picture drawn again is not kept twice; a different one replaces the page's last plot, unless it was edited)
  const nBefore = (await plots()).length; await run('histogram y, bin(5)'); const P1 = await plots();
  check(P1.length === nBefore + 1 && P1[P1.length - 2].edited && !P1[P1.length - 1].edited && P1[P1.length - 1].key === 'cb-hist-0', 'the Charts page draws a new histogram: the edited one stays and the new one comes after it');
  await run('histogram y, bin(7)'); const P1b = await plots();
  check(P1b.length === P1.length && P1b[P1b.length - 2].edited, 'and the next drawing replaces that new, unedited one, as before');

  // ---------- a plot without a title: an added title makes it taller ----------
  await run('regress y x1 x2'); await run('rvfplot'); await run('avplot x1');
  const P2 = await plots(), rv = P2.filter(q => q.key === 'dg-rvf'), av = P2.filter(q => q.key === 'dg-av-x1');
  check(rv.length >= 1 && rv.every(q => /\nrvfplot$/.test(q.cmd) && !/e\( x1 \| X \)/.test(q.xml)) && av.length === 1, 'rvfplot then avplot x1: the added-variable plot is kept once, not also under rvfplot’s key — ' + rv.length + ' rvf, ' + av.length + ' av');
  await showLast('dg-av-x1'); await p.locator('.mf-plot-editbtn').click(); await p.waitForTimeout(400);
  check(await p.locator('#pe-t-title').inputValue() === '' && /None yet/.test(await p.locator('#pe-t-title').getAttribute('placeholder')), 'a plot without a title offers one (“None yet: type one to add it”)');
  const h0 = await p.evaluate(() => { const c = window.__c; return c._plots.find(z => z.id === c.state.peOpen).h; });
  await p.locator('#pe-t-title').fill('Added-variable plot for x1'); await p.locator('#pe-t-note').fill('Made-up data, n = 120'); await p.waitForTimeout(300);
  const st = await p.evaluate(() => { const c = window.__c, q = c._plots.find(z => z.id === c.state.peOpen); return { h: q.h, xml: q.xml }; });
  check(st.h > h0 && /data-pe="title"[^>]*>Added-variable plot for x1</.test(st.xml) && /data-pe="note"[^>]*>Made-up data, n = 120</.test(st.xml), 'the title and note are added above and below the plot, which grows from ' + h0 + ' to ' + st.h);
  c0 = await code(); check(/\navplot x1, title\("Added-variable plot for x1"\) note\("Made-up data, n = 120"\)$/.test(c0), 'the Stata code: avplot x1, title(…) note(…) — ' + c0.split('\n').pop());
  await press('.pe-group[aria-label="Palette"] button', 'Greys (print)'); c0 = await code();
  check(/avplot x1, .*mcolor\("33 33 33"\)/.test(c0), 'Greys: avplot x1 gets mcolor() for its points');
  if (shots) await p.screenshot({ path: path.join(shots, 'edit-desktop.png') });
  await p.locator('.pe-done').click(); await p.waitForTimeout(300);

  // ---------- a saved session keeps the edits ----------
  const [sd] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => window.__c.saveSession())]);
  const sess = JSON.parse(fs.readFileSync(await sd.path(), 'utf8')), eds = sess.plots.filter(q => q.ed && q.xml0);
  check(eds.length === 2 && eds.every(q => !('edU' in q) && !('edLast' in q)) && eds[0].ed.text.title === 'Outcome "y" & its spread', 'a saved session keeps both plots’ edits (not their undo steps)');

  // ---------- a phone ----------
  const mp = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  mp.on('pageerror', e => errs.push('PAGEERROR (phone) ' + String(e).slice(0, 300)));
  await mp.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await mp.goto('file://' + path.resolve(__dirname, '../index.html')); await mp.waitForTimeout(2000);
  const [fc2] = await Promise.all([mp.waitForEvent('filechooser'), mp.locator('.gi-drop').click()]); await fc2.setFiles(csv);
  await mp.waitForFunction(() => document.querySelector('.mf-main'), null, { timeout: 120000 }); await mp.waitForTimeout(1500);
  await mp.evaluate(() => { const el = document.querySelector('.mf-main'), fk = Object.keys(el).find(k => k.startsWith('__reactFiber$')); let f = el[fk];
    while (f) { const sn = f.stateNode; if (sn && !(sn instanceof Node) && sn.logic && typeof sn.logic.notePlot === 'function') { window.__c = sn.logic; return; } f = f.return; } });
  await mp.evaluate(() => new Promise(ok => window.__c.cpRun('graph box y, over(grp)', ok))); await mp.waitForTimeout(1500);
  await mp.evaluate(() => { const c = window.__c; c.peOpenFor(c._plots[c._plots.length - 1]); }); await mp.waitForTimeout(600);
  const box = await mp.locator('.pe-box').boundingBox(), over = await mp.evaluate(() => document.querySelector('.pe-main').scrollWidth - document.querySelector('.pe-main').clientWidth);
  check(box && box.width <= 390 && box.x >= 0 && over <= 1, 'on a phone the dialog fills the screen without sideways scrolling');
  await mp.locator('#pe-t-title').fill('Phone title'); await mp.waitForTimeout(300);
  await mp.locator('.pe-main').evaluate(el => { el.scrollTop = 600; }); await mp.waitForTimeout(300);
  const pv = await mp.locator('.pe-prev').boundingBox();
  check(pv && pv.y >= 0 && pv.y < 120 && (await mp.locator('.pe-preview').innerHTML()).includes('Phone title'), 'on a phone the preview stays in view while the controls scroll');
  if (shots) await mp.screenshot({ path: path.join(shots, 'edit-phone.png') });

  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails.length ? fails.length + ' FAIL' : 'all ok');
  process.exit(fails.length ? 1 : 0);
})();
