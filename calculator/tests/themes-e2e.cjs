// Settings ▸ Theme in the browser (build .140): the cards, choosing one with the mouse and with the keyboard, what it
// changes and what it leaves alone, the theme kept when the page opens again, Font winning over a theme's typeface,
// Theme and Palette as alternatives, Original restoring the page, and no red error strip over the Console's buttons.
// Uses tests/data/descriptives.csv (made-up data in the repository).
//   node calculator/tests/themes-e2e.cjs
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
  const errs = [], fails = [];
  const check = (ok, msg) => { console.log((ok ? '  ok   ' : '  FAIL ') + msg); if (!ok) fails.push(msg); };
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());   // nothing from the network
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForSelector('.gi-drop'); await p.waitForTimeout(1200);
  await (await p.$('input[type=file]')).setInputFiles(path.join(__dirname, 'data', 'descriptives.csv')); await p.waitForTimeout(2500);
  const html = () => p.evaluate(() => [document.documentElement.getAttribute('data-gm-theme'), document.documentElement.hasAttribute('data-gm-tfont')]);
  const look = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return [c.backgroundColor, c.backgroundImage.slice(0, 40), c.color, c.borderTopLeftRadius, c.fontFamily.split(',')[0]].join('|'); }, sel);
  const before = { btn: await look('.mf-commandgroup .mf-btn'), result: await look('[data-screen-label="Univariate Descriptive Analysis"] > div:nth-child(2)') };
  const settings = p.locator('.mf-commandgroup').getByRole('button', { name: /Settings/ });
  await settings.click(); await p.waitForTimeout(400);
  const cards = p.locator('.mf-theme-card');
  check(await cards.count() === 28, '28 theme cards (' + await cards.count() + ')');
  check((await p.locator('.mf-theme-gname').allTextContents()).join('|') === 'Default|Modern|In GM26’s own colours', 'three groups: Default, Modern, In GM26’s own colours');
  check(await p.locator('.mf-theme-card[aria-pressed="true"]').textContent() === 'Original', 'Original is the one in use');
  check((await html())[0] === null, 'Original writes no theme on the page');
  await cards.filter({ hasText: 'Ruby' }).click(); await p.waitForTimeout(500);
  check(JSON.stringify(await html()) === '["ruby",true]', 'a card applies its theme at once (ruby, with its typeface)');
  check(await p.locator('.mf-theme-now').textContent() === 'Ruby' && await p.locator('.mf-theme-card[aria-pressed="true"]').textContent() === 'Ruby', 'the chosen card is marked and named');
  check(await p.locator('.mf-settings-view').count() === 1, 'Settings stays open');
  const after = { btn: await look('.mf-commandgroup .mf-btn'), result: await look('[data-screen-label="Univariate Descriptive Analysis"] > div:nth-child(2)') };
  check(after.btn !== before.btn, 'the toolbar buttons change (' + after.btn + ')');
  check(after.btn.split('|').at(-1) === before.btn.split('|').at(-1), 'the toolbar keeps the page typeface (it is painted, not resized)');
  const box = sel => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(v => v.toFixed(1)).join(','); }).join(' '), sel);
  await p.evaluate(() => document.documentElement.removeAttribute('data-gm-theme')); const bar0 = await box('.mf-commandgroup > *'), dock0 = await box('.mf-docktab');
  await p.evaluate(() => document.documentElement.setAttribute('data-gm-theme', 'ruby')); await p.evaluate(() => document.fonts.ready);
  check(await box('.mf-commandgroup > *') === bar0 && await box('.mf-docktab') === dock0, 'every toolbar button and dock tab keeps its place and size');
  check(/Figtree/.test(await p.evaluate(() => getComputedStyle(document.querySelector('.mf-section-heading, .gm-side-head')).fontFamily)), 'headings take the theme typeface (Figtree)');
  check(after.result === before.result, 'the results card does not change');
  // keyboard: focus a card and press Enter
  const neon = cards.filter({ hasText: 'Neon Night' }); await neon.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  check((await html())[0] === 'neon', 'Enter on a focused card chooses it');
  // Font wins over the theme typeface
  await p.locator('[aria-label="Font"]').getByRole('button', { name: 'Easy-read' }).click(); await p.waitForTimeout(400);
  check(JSON.stringify(await html()) === '["neon",false]', 'with Font: Easy-read the theme keeps its colours but not its typeface');
  check(/Verdana/.test(await look('.mf-commandgroup .mf-btn')), 'the toolbar uses the font chosen in Settings');
  await p.locator('[aria-label="Font"]').getByRole('button', { name: 'Sendero' }).click(); await p.waitForTimeout(300);
  // kept when the page opens again
  const p2 = await ctx.newPage(); await p2.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await p2.goto('file://' + path.resolve(__dirname, '../index.html')); await p2.waitForTimeout(2500);
  check(await p2.evaluate(() => document.documentElement.getAttribute('data-gm-theme')) === 'neon', 'the theme is kept when the page opens again');
  check(await p2.evaluate(async () => { await document.fonts.ready; return document.fonts.check("600 13px 'Chakra Petch'"); }), 'its typeface loads from inside the page, offline');
  await p2.close();
  // Theme and Palette are alternatives (a palette is made for the Original look)
  const palRow = p.locator('[aria-label="Palette"]');
  const tok = () => p.evaluate(() => document.documentElement.style.getPropertyValue('--c194F39').trim());
  check((await palRow.locator('[aria-pressed="true"]').textContent()).trim() === 'Sendero' && await tok() === '', 'with a theme on, Palette shows Sendero and no palette colours are applied');
  await palRow.getByRole('button', { name: 'Night', exact: true }).click(); await p.waitForTimeout(400);
  check((await html())[0] === null && await tok() !== '', 'choosing a palette (Night) returns to the Original look and recolours it');
  check(await p.locator('.mf-theme-card[aria-pressed="true"]').textContent() === 'Original', 'the Original card is then marked');
  await cards.filter({ hasText: 'Mesa' }).click(); await p.waitForTimeout(400);
  check((await html())[0] === 'mesa' && await tok() === '', 'choosing a theme takes the palette colours away (Palette back to Sendero)');
  check(!(await p.evaluate(() => document.getElementById('__bundler_err'))), 'no red error strip after the changes');
  // back to Original
  await cards.filter({ hasText: 'Original' }).click(); await p.waitForTimeout(400);
  check(JSON.stringify(await html()) === '[null,false]', 'Original removes the theme');
  check(await look('.mf-commandgroup .mf-btn') === before.btn, 'and the page looks exactly as before');
  // the red error strip (found by the button audit over the Console's buttons): a page that changes size while the
  // Console is open no longer raises a 'ResizeObserver loop' notice, and such a notice never shows the strip
  await p.keyboard.press('Escape'); await p.locator('.mf-commandgroup').getByRole('button', { name: /Console/ }).click(); await p.waitForTimeout(500);
  await p.fill('input.cp-in', 'summarize'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  for (const z of ['1.25', '1', '1.12']) { await p.evaluate(z => { document.documentElement.style.zoom = z; }, z); await p.waitForTimeout(250); }
  await p.evaluate(() => document.documentElement.setAttribute('data-gm-theme', 'pop')); await p.waitForTimeout(300);
  await p.evaluate(() => document.documentElement.removeAttribute('data-gm-theme')); await p.waitForTimeout(300);
  check(!(await p.evaluate(() => document.getElementById('__bundler_err'))), 'no red strip when the size or the theme changes with the Console open');
  const strip = await p.evaluate(() => {
    window.dispatchEvent(new ErrorEvent('error', { message: 'ResizeObserver loop completed with undelivered notifications.' }));
    const quiet = !document.getElementById('__bundler_err');
    window.dispatchEvent(new ErrorEvent('error', { message: 'a real error', error: new Error('a real error') }));
    const d = document.getElementById('__bundler_err'), shown = !!d && /a real error/.test(d.textContent); if (d) d.remove();
    return quiet && shown;
  });
  check(strip, 'a ResizeObserver notice shows no strip; a real error still does');
  await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(fails.length ? fails.length + ' FAILED' : 'ALL PASSED');
  await b.close();
  process.exit(fails.length ? 1 : 0);
})();
