// Regression → 6 · Checks → Robustness in a real browser, offline (build .126): node calculator/tests/robustness-e2e.cjs
// On tests/data/robustness-states.csv (synthetic: 160 rows in 8 states, the data of tests/r/wild-bootstrap-reference.R):
// regress …, vce(cluster state) typed in the console; step 6 lists "Few clusters" and "A conclusion depends on the
// standard errors"; the Robustness panel shows the five columns side by side without scrolling sideways, marks
// spending "depends", says why in words; Draws and the cluster variable change it; Print in console writes the
// Stata commands (regress for every column, boottest) and R; step 4 points to it. GM26_SHOTS=dir saves screenshots.
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const shots = process.env.GM26_SHOTS || '', csv = path.resolve(__dirname, 'data/robustness-states.csv');
  const b = await chromium.launch(); const fails = []; const check = (ok, what) => { console.log((ok ? '  ok  ' : '  FAIL') + ' ' + what); if (!ok) fails.push(what); };
  const errs = [], p = await (await b.newContext({ viewport: { width: 1440, height: 1100 } })).newPage();
  p.on('console', m => { if (m.type() === 'error' && !/net::|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push('PAGEERROR ' + String(e.stack || e).slice(0, 400)));
  await p.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2000);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.gi-drop').click()]); await fc.setFiles(csv);
  await p.waitForFunction(() => document.querySelector('.mf-main'), null, { timeout: 120000 }); await p.waitForTimeout(1200);
  await p.locator('.mf-cpbtn').click(); await p.waitForSelector('section.cp'); await p.waitForTimeout(300);
  const box = p.locator('input[placeholder*="Stata command"]').first(); await box.fill('regress approval spending rural incumbent, vce(cluster state)'); await box.press('Enter'); await p.waitForTimeout(2500);
  if (await p.locator('section.cp').isVisible().catch(() => false)) { await p.locator('.mf-cpbtn').click(); await p.waitForTimeout(800); }
  await p.locator('.rg-bar button').filter({ hasText: 'Checks' }).click();
  const panel = p.locator('section.rg-step').filter({ has: p.locator('h3', { hasText: /^Robustness$/ }) }).first();
  await panel.locator('.rb-tbl').waitFor({ timeout: 60000 });
  const main = await p.locator('.mf-main').innerText();
  check(/Few clusters\s+8 groups of state/.test(main), 'Checks: "Few clusters" with 8 groups of state');
  check(/A conclusion depends on the standard errors\s+spending is significant/.test(main), 'Checks: a conclusion depends on the standard errors (spending)');
  const heads = await panel.locator('.rb-tbl thead th').allInnerTexts();
  check(['CLASSICAL', 'ROBUST HC1', 'ROBUST HC3', 'CLUSTERED', 'WILD BOOTSTRAP'].every(hd => heads.some(t => t.replace(/\s+/g, ' ').toUpperCase().includes(hd))), 'five columns: classical, HC1, HC3, clustered, wild bootstrap (' + heads.map(t => t.split('\n')[0]).join(' | ') + ')');
  check(/CLUSTERED\s*✓/i.test(heads.join(' ')), 'the clustered column is marked as the one the model uses');
  const rowTxt = await panel.locator('.rb-tbl tbody tr').first().innerText();
  check(/spending\s*DEPENDS/i.test(rowTxt) && /p \.008/.test(rowTxt) && /p \.116/.test(rowTxt), 'spending: depends, p .008 classical, .116 clustered (as R) — ' + rowTxt.replace(/\s+/g, ' ').slice(0, 120));
  check(await panel.locator('td.rb-cell.flip').count() === 3, 'three cells shaded: the classical and robust columns disagree with the clustered one');
  const wide = await panel.evaluate(el => { const w = el.querySelector('.rb-tbl').closest('.tl-tblwrap'); return w.scrollWidth - w.clientWidth; });
  check(wide <= 1, 'the table fits the page width (no sideways scroll), overflow ' + wide + 'px');
  const ptxt = await panel.innerText();
  check(/With 8 clusters, clustered standard errors are too small/.test(ptxt) && /Webb’s six-point weights are used/.test(ptxt), 'what this means: few clusters, the wild bootstrap to report, Webb weights chosen');
  check(/as Stata’s boottest and R’s fwildclusterboot/i.test(ptxt), 'the method note names boottest and fwildclusterboot');
  if (shots) await panel.screenshot({ path: path.join(shots, 'robustness.png') });
  // Draws: 999
  await panel.getByRole('group', { name: 'Bootstrap draws' }).getByRole('button', { name: '999', exact: true }).click(); await panel.locator('.rb-tbl').waitFor({ timeout: 60000 }); await p.waitForTimeout(500);
  check(/Webb · 999/.test(await panel.locator('.rb-tbl thead').innerText()), 'Draws → 999: the wild column is recomputed with 999 draws');
  // Print in console
  await panel.getByRole('button', { name: /Print in console/ }).click(); await p.waitForTimeout(600);
  await p.locator('.mf-cpbtn').click(); await p.waitForSelector('section.cp'); await p.waitForTimeout(500);
  const con = await p.locator('section.cp').innerText(); if (process.env.GM26_DEBUG) console.log(con.slice(con.lastIndexOf('Robustness') - 50, con.lastIndexOf('Robustness') + 900));
  check(/regress approval spending rural incumbent, vce\(hc3\)/.test(con) && /estimates store cr1/.test(con), 'Print in console: regress for every column with estimates store');
  check(/boottest \{spending\} \{rural\} \{incumbent\}, cluster\(state\) reps\(999\) weighttype\(webb\) seed\(12345\)/.test(con), 'Print in console: boottest with the page’s settings');
  await p.locator('.mf-cpbtn').click(); await p.waitForTimeout(600);
  // no clusters: the robust columns only
  await p.locator('.rg-bar button').filter({ hasText: 'Checks' }).click(); await p.waitForTimeout(400);
  const combo = panel.getByRole('combobox', { name: 'Cluster by' }); await combo.click(); await combo.fill(''); await p.waitForTimeout(200);
  await p.locator('.tl-combo-list [role=option]').filter({ hasText: /^none/ }).first().click(); await p.waitForTimeout(400); await panel.locator('.rb-tbl').waitFor({ timeout: 60000 }); await p.waitForTimeout(400);
  const h2 = await panel.locator('.rb-tbl thead th').count();
  check(h2 === 5 && /Choose the groups the rows come in/.test(await panel.innerText()), 'Cluster by → none: classical, HC1, HC3 only, and a line asking for the groups');
  // step 4 points here
  await p.locator('.rg-bar button').filter({ hasText: 'Weights' }).click(); await p.waitForTimeout(500);
  check(/8 groups — few: step 6 \(Checks\) adds the wild cluster bootstrap/.test(await p.locator('.mf-main').innerText()), 'step 4: 8 groups — few, with a pointer to step 6');
  check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails.length ? 'FAILED ' + fails.length : 'ALL PASSED'); process.exit(fails.length ? 1 : 0);
})();
