// Settings in a real browser, offline (build .69): NODE_PATH=$(npm root -g) node calculator/tests/settings-e2e.cjs
// Settings is a menu under its button (build .151) with four parts: Analysis, Display, Themes, Colour & comfort. On
// tests/data/descriptives.csv: opening it moves nothing on the page; every part fits and is short; the weight list has
// numeric variables only; names typed and left with Tab are taken (weight, strata, PSU) and the focus moves on; ↓ /
// Enter / Escape in the lists; missing codes change the variable list's counts, "clear" is a button; the CI follows
// alpha; finding codes is a tick box; stars; Stata / R; font, size and palette survive a reload; Escape, a click
// outside and the button close it; Close dataset asks when there are unsaved changes; on a phone the menu stays inside
// the window. GM26_SHOTS=dir saves screenshots.
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const shots = process.env.GM26_SHOTS || '', csv = path.resolve(__dirname, 'data/descriptives.csv');
  const b = await chromium.launch(); const fails = []; const check = (ok, what) => { console.log((ok ? '  ok  ' : '  FAIL') + ' ' + what); if (!ok) fails.push(what); };
  const errs = [], dialogs = [];
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), p = await ctx.newPage();
  p.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error' && !/net::|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  p.on('dialog', async d => { dialogs.push(d.message()); await d.dismiss(); });
  await p.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForSelector('.gi-drop'); await p.waitForTimeout(1500);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.gi-browse').click()]); await fc.setFiles(csv); await p.waitForSelector('.mf-main'); await p.waitForTimeout(1200);
  const body = async () => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  const act = () => p.evaluate(() => { const e = document.activeElement; return e.tagName + ' ' + (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20)); });
  const pickVar = async v => { await p.locator('input[placeholder*="search"]').first().fill(v); await p.waitForTimeout(200); await p.evaluate(v => { const el = [...document.querySelectorAll('*')].find(e => e.offsetParent && !e.closest('.mf-main') && e.childNodes.length === 1 && e.textContent.trim() === v); el && el.click(); }, v); await p.waitForTimeout(800); };
  const lists = () => p.locator('[data-pk-list]').count();
  await p.locator('button.mf-nav[data-nav="tests"]').click(); await p.waitForTimeout(300);
  await p.evaluate(() => [...document.querySelectorAll('button,a')].find(e => e.offsetParent && /^Descriptive statistics/.test(e.textContent.trim())).click()); await p.waitForTimeout(500);
  await pickVar('x');
  const settings = p.locator('.mf-setwrap > button'), panel = p.locator('.mf-settings');
  const open = async part => { if (!await panel.count()) { await settings.click(); await p.waitForTimeout(300); } if (part) { await panel.getByRole('tab', { name: part }).click(); await p.waitForTimeout(200); } };
  const places = q => q.evaluate(() => [...document.querySelectorAll('.mf-commandgroup button, .mf-docktab, .mf-railbtn, .gm-ifbar, .mf-main section')].filter(e => e.offsetParent && !e.closest('.mf-settings')).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(','); }).join(' '));

  // the menu: nothing on the page moves; four parts; each is short
  const before = await places(p); await open();
  check(await settings.getAttribute('aria-expanded') === 'true' && await places(p) === before, 'opening Settings moves nothing on the page');
  check((await panel.getByRole('tab').allTextContents()).join('|') === 'Analysis|Display|Themes|Colour & comfort', 'four parts: Analysis, Display, Themes, Colour & comfort');
  for (const part of ['Display', 'Themes', 'Colour & comfort', 'Analysis']) { await open(part); const bx = await panel.boundingBox(); check(bx.height < 420 && bx.x >= 0 && bx.x + bx.width <= 1600 && await panel.locator('[role=tab][aria-selected=true]').textContent() === part, part + ' is ' + Math.round(bx.height) + ' px tall and inside the window'); }
  // weight: numeric variables only; a typed name + Tab is taken and the focus moves on
  await p.getByLabel('Weight variable').focus(); await p.waitForTimeout(300);
  const names = await p.locator('[data-pk-list] [data-kb] span:first-child').allInnerTexts();
  check(names.includes('w') && !names.includes('grp'), 'the weight list has numeric variables only (no grp)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await p.getByLabel('Weight variable').fill('w'); await p.keyboard.press('Tab'); await p.waitForTimeout(500);
  const val = l => p.getByLabel(l).inputValue();
  check(await val('Weight variable') === 'w' && /Survey strata/.test(await act()), 'w + Tab sets the weight and moves to Strata');
  check(/MEAN 49\.02/.test(await body()) && /WEIGHTED BY W/.test(await body()), 'the descriptives use the weight (mean 49.02)');
  await p.keyboard.type('grp'); await p.keyboard.press('Tab'); await p.waitForTimeout(400); await p.keyboard.type('hijos'); await p.keyboard.press('Tab'); await p.waitForTimeout(500);
  check(await val('Survey strata') === 'grp' && await val('Survey PSU (primary sampling unit)') === 'hijos' && /Missing codes/.test(await act()), 'strata and PSU typed with Tab');
  check(/STRATA \/ PSU IN SETTINGS ARE USED BY REGRESSION/.test(await body()), 'the CI note says the strata / PSU are not used by it');
  // keyboard in a list: ↓ opens and moves, Enter picks and comes back, Escape closes the list before the panel
  await p.getByLabel('Weight variable').focus(); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(250); check(await lists() === 1, '↓ opens the list');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150); const row = await act();
  await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  check(/DIV x/.test(row) && await val('Weight variable') === 'x' && /Weight variable/.test(await act()) && await lists() === 0, '↓ ↓ Enter picks x and the focus comes back to the box');
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(250); await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  check(await lists() === 0 && await panel.count() === 1, 'Escape closes the list first');
  await p.getByLabel('Weight variable').fill('UNW'); await p.waitForTimeout(250); check(await lists() === 1, 'typing reopens the list');
  await p.locator('[data-pk-list] div', { hasText: /UNWEIGHTED/ }).first().click(); await p.waitForTimeout(500);
  check(await val('Weight variable') === '' && await panel.count() === 1, 'UNWEIGHTED with the mouse; Settings stays open');
  for (const [lab, none] of [['Survey strata', /NONE/], ['Survey PSU (primary sampling unit)', /NONE/]]) { await p.getByLabel(lab).click(); await p.waitForTimeout(250); await p.locator('[data-pk-list] div', { hasText: none }).first().click(); await p.waitForTimeout(400); }
  check(await val('Survey strata') === '' && await val('Survey PSU (primary sampling unit)') === '', 'strata and PSU back to none');
  // missing codes: the variable list counts follow; clear is a button
  const find = panel.getByRole('checkbox', { name: 'Auto-screen missing-data codes' }); check(await find.isChecked(), 'finding missing codes is on by default');
  await find.uncheck(); await p.waitForTimeout(500);
  check(/CODES KEPT AS DATA/.test(await body()), 'finding codes off: the codes are kept as data');
  await p.getByLabel('Missing codes').fill('99'); await panel.getByRole('button', { name: /^Set$/i }).click(); await p.waitForTimeout(600);
  await pickVar('codes');
  check(/codes 291 valid · 7 lvls/.test(await body()) && /N VALID 291/.test(await body()), 'Set 99: the variable list says 291 valid · 7 levels, as the tab');
  await open('Analysis'); await panel.getByRole('button', { name: 'clear', exact: true }).click(); await p.waitForTimeout(400);
  check(!/ACTIVE:/.test(await body()) && /codes 300 valid/.test(await body()), 'clear (a button) removes the codes');
  await find.check(); await p.waitForTimeout(500);
  check(/1 VAR SCREENED/.test(await body()) && /codes 291 valid/.test(await body()), 'finding codes on screens 99 again');
  await pickVar('x'); await open('Analysis');
  // alpha, stars, commands
  await panel.getByRole('button', { name: '.10', exact: true }).click(); await p.waitForTimeout(400);
  check(/90% CI LO/.test(await body()), 'α .10: a 90% CI');
  check(await p.evaluate(() => document.querySelector('[aria-label="Significance level (alpha)"] [aria-pressed="true"]').textContent) === '.10', 'aria-pressed follows alpha');
  await panel.getByRole('button', { name: '.05', exact: true }).click();
  await panel.getByRole('button', { name: '.10 .05 .01' }).click(); await p.waitForTimeout(200);
  check(await p.evaluate(() => document.querySelector('[aria-label="Significance stars"] [aria-pressed="true"]').textContent) === '.10 .05 .01', 'stars .10 .05 .01');
  await panel.getByRole('button', { name: '.05 .01 .001' }).click();
  await panel.getByRole('button', { name: 'R', exact: true }).click(); await p.waitForTimeout(200); check(await panel.getByRole('button', { name: 'R', exact: true }).getAttribute('aria-pressed') === 'true', 'commands in R');
  await panel.getByRole('button', { name: 'Stata', exact: true }).click(); await p.waitForTimeout(200);
  // view
  await open('Display'); await panel.getByRole('button', { name: 'Serif', exact: true }).click(); await panel.getByRole('button', { name: 'Large', exact: true }).click(); await open('Themes'); await panel.getByRole('button', { name: 'Original palettes' }).click(); await p.waitForTimeout(200); await panel.getByRole('button', { name: 'Night', exact: true }).click(); await p.waitForTimeout(400);
  const look = () => p.evaluate(() => getComputedStyle(document.body).fontFamily.split(',')[0] + '|' + getComputedStyle(document.documentElement).getPropertyValue('--c194F39').trim());
  const l1 = await look(); check(/Georgia/.test(l1), 'Serif font applied (' + l1 + ')');
  if (shots) await p.screenshot({ path: path.join(shots, 'settings-night.png') });
  // close: Escape, a click outside, the button itself; Close dataset asks
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); check(await panel.count() === 0, 'Escape closes Settings');
  await open('Display'); await p.mouse.click(5, 900); await p.waitForTimeout(300); check(await panel.count() === 0, 'a click outside closes it');
  await open(); check(await panel.locator('[role=tab][aria-selected=true]').textContent() === 'Display', 'it opens again on the part last used');
  await settings.click(); await p.waitForTimeout(300); check(await panel.count() === 0, 'the button closes it');
  // the console page (Ctrl+K) holds the command line; Ctrl+K again returns to the page
  await p.keyboard.press('Control+k'); await p.waitForTimeout(600); const box = p.locator('input.cp-in').first();
  await box.fill('generate z = 1'); await box.press('Enter'); await p.waitForTimeout(700); await p.keyboard.press('Control+k'); await p.waitForTimeout(700);
  // build .133 moved Close dataset from Settings to File
  await p.locator('.mf-commandgroup').getByRole('button', { name: /^[^A-Za-z]*File/ }).first().click(); await p.waitForTimeout(300);
  await p.locator('.mf-menu').getByRole('button', { name: 'Close dataset' }).click(); await p.waitForTimeout(400);
  check(dialogs.some(m => /unsaved changes/.test(m)) && await p.locator('.mf-main').count() === 1, 'Close dataset asks first; No keeps the data');
  const p2 = await ctx.newPage(); await p2.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await p2.goto('file://' + path.resolve(__dirname, '../index.html')); await p2.waitForTimeout(2500); // (the first tab keeps its unsaved-changes guard)
  const l2 = await p2.evaluate(() => getComputedStyle(document.body).fontFamily.split(',')[0] + '|' + getComputedStyle(document.documentElement).getPropertyValue('--c194F39').trim());
  check(l2 === l1, 'font, size and palette kept when the page opens again (' + l2 + ')');
  // a phone: the menu is inside the window, the page does not scroll sideways
  await p2.setViewportSize({ width: 390, height: 844 }); await p2.locator('input[type=file]').first().setInputFiles(csv); await p2.waitForSelector('.mf-main', { state: 'attached' }); await p2.waitForTimeout(900);
  await p2.locator('.mf-setwrap > button').click(); await p2.waitForTimeout(400); const wide = [];
  for (const part of ['Analysis', 'Display', 'Themes', 'Colour & comfort']) { await p2.locator('.mf-settings').getByRole('tab', { name: part }).click(); await p2.waitForTimeout(150); const bx = await p2.locator('.mf-settings').boundingBox(); if (bx.x < 0 || bx.x + bx.width > 390 || bx.y + bx.height > 844 || await p2.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) wide.push(part + ' ' + JSON.stringify(bx)); }
  check(!wide.length, 'on a phone every part fits the window' + (wide.length ? ': ' + wide.join('; ') : ''));
  await p2.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  if (fails.length) { console.log(fails.length + ' failed'); process.exit(1); }
  console.log('Settings passed in the browser.');
})().catch(e => { console.error(e); process.exit(1); });
