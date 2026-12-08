// Regression → 6 · Checks → Influence in a real browser, offline (build .130): node calculator/tests/diagnostics-e2e.cjs
// On tests/data/diagnostics-states.csv (synthetic, tests/r/diagnostics-states.R: 50 states, where Hawaii and Alaska make
// income look significant): regress typed in the console; step 6 lists the Breusch–Pagan and RESET checks and "A few
// rows drive a conclusion"; the Influence panel draws the leverage-versus-residual² plot with Hawaii and Alaska named,
// lists the most influential rows, and refits without the six above 4/N (income: p .004 → .51, as R); the added-variable
// plot follows the chosen predictor; avplot and lvr2plot typed in the console open it. GM26_SHOTS=dir saves screenshots.
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const shots = process.env.GM26_SHOTS || '', csv = path.resolve(__dirname, 'data/diagnostics-states.csv');
  const b = await chromium.launch(); const fails = []; const check = (ok, what) => { console.log((ok ? '  ok  ' : '  FAIL') + ' ' + what); if (!ok) fails.push(what); };
  const errs = [], p = await (await b.newContext({ viewport: { width: 1440, height: 1100 } })).newPage();
  p.on('console', m => { if (m.type() === 'error' && !/net::|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push('PAGEERROR ' + String(e.stack || e).slice(0, 400)));
  await p.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2000);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.gi-drop').click()]); await fc.setFiles(csv);
  await p.waitForFunction(() => document.querySelector('.mf-main'), null, { timeout: 120000 }); await p.waitForTimeout(1200);
  const typeCmd = async cmd => { if (!(await p.locator('section.cp').isVisible().catch(() => false))) { await p.locator('.mf-cpbtn').click(); await p.waitForSelector('section.cp'); await p.waitForTimeout(300); }
    const box = p.locator('input[placeholder*="Stata command"]').first(); await box.fill(cmd); await box.press('Enter'); await p.waitForTimeout(1500);
    if (await p.locator('section.cp').isVisible().catch(() => false)) { await p.locator('.mf-cpbtn').click(); await p.waitForTimeout(600); } };
  await typeCmd('regress turnout college income competitive');
  await p.locator('.rg-bar button').filter({ hasText: 'Checks' }).click(); await p.waitForTimeout(800);
  const main = await p.locator('.mf-main').innerText();
  check(/The spread of the errors looks constant\s+Breusch–Pagan χ²\(1\) = 0\.57, p \.451/.test(main), 'Checks: Breusch–Pagan χ²(1) = 0.57, p .451 (R: 0.56712, .4514)');
  check(/Ramsey RESET F\(3, 43\) =/.test(main), 'Checks: Ramsey RESET F(3, 43)');
  check(/A few rows drive a conclusion\s+income changes significance without the 6 most influential rows/.test(main), 'Checks: a few rows drive a conclusion (income, 6 rows, as R: sum(cooks.distance(m) > 4/N))');
  const panel = p.locator('section.rg-step').filter({ has: p.locator('h3', { hasText: /^Influence$/ }) }).first();
  await panel.locator('svg').first().waitFor({ timeout: 30000 });
  const aria = await panel.locator('svg').first().getAttribute('aria-label');
  check(/Normalized residual squared against Leverage/.test(aria) && /Hawaii/.test(aria) && /Alaska/.test(aria), 'lvr2plot drawn, Hawaii and Alaska named (' + aria + ')');
  const first = await panel.locator('.dg-tbl tbody tr').first().innerText();
  check(/^Hawaii\s+\.472/.test(first), 'most influential row: Hawaii, Cook’s D .472 (R: 0.47235) — ' + first.replace(/\s+/g, ' '));
  const ptxt = await panel.innerText();
  check(/A few rows drive a conclusion\.\s*income changes significance at 5% without the 6 rows/.test(ptxt), 'banner: income changes significance without the 6 rows');
  const inc = await panel.locator('.dg-tbl tbody tr').filter({ hasText: /^income/ }).innerText();
  check(/\.148[\s\S]*p \.004[\s\S]*\.0402[\s\S]*p \.511/.test(inc), 'income: .148 (p .004) with all rows, .0402 (p .511) without them, as R — ' + inc.replace(/\s+/g, ' '));
  check(await panel.locator('td.rb-cell.flip').count() === 1, 'one cell marked: income without the six rows');
  const wide = await panel.evaluate(el => Math.max(0, ...[...el.querySelectorAll('.tl-tblwrap, .dg-plot')].map(w => w.scrollWidth - w.clientWidth)));
  check(wide <= 1, 'the panel fits the page width (no sideways scroll), overflow ' + wide + 'px');
  if (shots) await panel.screenshot({ path: path.join(shots, 'influence-lvr2.png') });
  // the added-variable plot, then another predictor
  await panel.getByRole('group', { name: 'Diagnostic plot' }).getByRole('button', { name: 'Added variable' }).click(); await p.waitForTimeout(500);
  check(/e\( college \| X \)/.test(await panel.locator('svg').first().getAttribute('aria-label')), 'Added variable: college (the first predictor)');
  const combo = panel.getByRole('combobox', { name: /Predictor of the added-variable plot/ }); await combo.click(); await combo.fill('income'); await p.waitForTimeout(200);
  await p.locator('.tl-combo-list [role=option]').filter({ hasText: /^income$/ }).first().click(); await p.waitForTimeout(500);
  const av = await panel.locator('svg').first().getAttribute('aria-label');
  check(/e\( income \| X \)/.test(av) && /DFBETA income/i.test(await panel.locator('.dg-tbl thead').first().innerText()), 'Predictor → income: its added-variable plot and DFBETA column');
  check(/avplot income · the slope is the coefficient, \.148/.test(await panel.innerText()), 'the note gives the slope (.148)');
  if (shots) await panel.screenshot({ path: path.join(shots, 'influence-avplot.png') });
  // the console opens it
  await typeCmd('lvr2plot'); await p.waitForTimeout(400);
  check(/Normalized residual squared/.test(await panel.locator('svg').first().getAttribute('aria-label')), 'lvr2plot typed in the console: the panel shows it');
  await typeCmd('avplot competitive'); await p.waitForTimeout(400);
  check(/e\( competitive \| X \)/.test(await panel.locator('svg').first().getAttribute('aria-label')), 'avplot competitive typed in the console: its added-variable plot');
  await typeCmd('rvfplot'); await p.waitForTimeout(400);
  check(/Fitted values against Residuals/.test(await panel.locator('svg').first().getAttribute('aria-label')), 'rvfplot typed in the console: residuals against fitted values');
  // a phone
  await p.setViewportSize({ width: 390, height: 900 }); await p.waitForTimeout(600);
  const wide2 = await panel.evaluate(el => el.scrollWidth - el.clientWidth);
  check(wide2 <= 1, 'at phone width the panel does not scroll sideways, overflow ' + wide2 + 'px');
  check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails.length ? 'FAILED ' + fails.length : 'ALL PASSED'); process.exit(fails.length ? 1 : 0);
})();
