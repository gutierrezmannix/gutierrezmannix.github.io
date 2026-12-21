// Settings ▸ Themes and Colour & comfort in the browser (builds .140, .151): the cards in their groups, choosing one
// with the mouse and with the keyboard, what it changes and what it leaves alone, the theme kept when the page opens
// again, Font winning over a theme's typeface, a theme and a palette as alternatives, the eight colour-vision and
// light-sensitivity themes, Chart colours (on the page, in the downloads, in the Plots pane and back), Original
// restoring the page, and no red error strip over the Console's buttons.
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
  const settings = p.locator('.mf-setwrap > button'), panel = p.locator('.mf-settings');
  const open = async (part, group) => { if (!await panel.count()) { await settings.click(); await p.waitForTimeout(300); } if (part) await panel.getByRole('tab', { name: part }).click(); if (group) await panel.getByRole('button', { name: group, exact: true }).click(); await p.waitForTimeout(200); };
  await open('Themes');
  const cards = panel.locator('.mf-theme-card'), on = panel.locator('.mf-theme-card[aria-pressed="true"]'), note = panel.locator('.mf-theme-note');
  const n = {}; for (const g of ['Modern', 'Original palettes', 'GM26 colours']) { await open('Themes', g); n[g] = await cards.count(); }
  check(JSON.stringify(n) === '{"Modern":15,"Original palettes":6,"GM26 colours":13}', 'three groups of cards: ' + JSON.stringify(n));
  check(await on.textContent() === 'Original', 'Original is the one in use');
  check((await html())[0] === null, 'Original writes no theme on the page');
  await open('Themes', 'Modern'); await cards.filter({ hasText: 'Ruby' }).click(); await p.waitForTimeout(500);
  check(JSON.stringify(await html()) === '["ruby",true]', 'a card applies its theme at once (ruby, with its typeface)');
  check(/^On now: Ruby\. /.test(await note.textContent()) && await on.textContent() === 'Ruby', 'the chosen card is marked and named');
  check(await panel.count() === 1, 'Settings stays open');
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
  await open('Display'); await p.locator('[aria-label="Font"]').getByRole('button', { name: 'Easy-read' }).click(); await p.waitForTimeout(400);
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
  const tok = () => p.evaluate(() => document.documentElement.style.getPropertyValue('--c194F39').trim());
  await open('Themes', 'Original palettes');
  check(await on.count() === 0 && await tok() === '', 'with a theme on, no palette is marked and no palette colours are applied');
  await cards.filter({ hasText: 'Night' }).click(); await p.waitForTimeout(400);
  check((await html())[0] === null && await tok() !== '' && await on.textContent() === 'Night', 'choosing a palette (Night) returns to the Original look and recolours it');
  await open('Themes', 'GM26 colours'); check(await on.count() === 0, 'Original without a palette is then not marked');
  await cards.filter({ hasText: 'Mesa' }).click(); await p.waitForTimeout(400);
  check((await html())[0] === 'mesa' && await tok() === '', 'choosing a theme takes the palette colours away');
  // Colour & comfort: eight themes, on the results too; chart colours
  const fills = q => (q || p).evaluate(() => [...new Set([...document.querySelectorAll('.mf-main svg')].filter(s => s.viewBox.baseVal.width > 60 && !s.closest('button')).flatMap(s => [...s.querySelectorAll('rect[fill]')].map(e => e.getAttribute('fill').toUpperCase())))].sort().join(' '));
  await p.evaluate(() => [...document.querySelectorAll('.gm-var')].find(e => /likert/.test(e.textContent)).click()); await p.waitForTimeout(700);
  await open('Colour & comfort'); check(await cards.count() === 8 && (await cards.allTextContents()).join('|') === 'Okabe–Ito|Blue & Amber|Teal & Rose|Cividis|Greyscale|Soft Dim|Warm Paper|Max Contrast', 'eight themes for colour vision and light sensitivity');
  const std = await fills(); check(/#2E7D58/.test(std), 'charts are green to begin with (' + std + ')');
  const seg = panel.locator('.mf-set-seg[aria-label="Chart colours"]'), chart = () => seg.locator('[aria-pressed="true"]').textContent();
  await cards.filter({ hasText: 'Okabe' }).click(); await p.waitForTimeout(500);
  check((await html())[0] === 'okabe' && await chart() === 'Colour-blind safe' && /#0072B2/.test(await fills()) && !/#2E7D58/.test(await fills()), 'Okabe–Ito brings the colour-blind-safe charts (' + await fills() + ')');
  await cards.filter({ hasText: 'Greyscale' }).click(); await p.waitForTimeout(500);
  check(await chart() === 'Greyscale' && (await fills()).split(' ').every(c => c.slice(1, 3) === c.slice(3, 5) && c.slice(3, 5) === c.slice(5, 7)), 'Greyscale: every bar is a grey (' + await fills() + ')');
  await seg.getByRole('button', { name: 'Colour-blind safe' }).click(); await p.waitForTimeout(500);
  check((await html())[0] === 'greyscale' && /#0072B2/.test(await fills()), 'a chart choice made here wins over the theme');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('.mf-main').getByRole('button', { name: 'SVG', exact: true }).first().click()]);
  const svg = require('fs').readFileSync(await dl.path(), 'utf8'); check(/#0072B2/i.test(svg) && !/#2E7D58/i.test(svg), 'the downloaded chart carries the same colours');
  await p.waitForTimeout(600); const kept = await p.evaluate(() => { const el = document.querySelector('.mf-main'); let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber$'))]; while (f && !(f.stateNode && f.stateNode.logic && f.stateNode.logic.setView)) f = f.return; return f.stateNode.logic._plots.map(q => q.key + ' ' + q.charts + ' ' + /#0072B2/i.test(q.xml)); });
  check(kept.length === 2 && kept.every(k => /safe true$/.test(k)), 'the Plots pane keeps each chart once, in the colours on the page (' + kept.join(', ') + ')');
  for (const t of ['Soft Dim', 'Max Contrast', 'Warm Paper']) { await open('Colour & comfort'); await cards.filter({ hasText: t }).click(); await p.waitForTimeout(400); const c = await p.evaluate(() => { const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, lum = s => { const m = s.match(/[\d.]+/g).map(Number); return 0.2126 * lin(m[0]) + 0.7152 * lin(m[1]) + 0.0722 * lin(m[2]); }; const e = document.querySelector('[data-screen-label="Univariate Descriptive Analysis"] .gm-card') || document.querySelector('[data-screen-label="Univariate Descriptive Analysis"] > div:nth-child(2)'); let b = e; while (b && /rgba\(0, 0, 0, 0\)/.test(getComputedStyle(b).backgroundColor)) b = b.parentElement; const x = lum(getComputedStyle(e).color), y = lum(getComputedStyle(b).backgroundColor); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }); check(c >= (t === 'Soft Dim' ? 6.5 : 7), t + ': the results read at ' + c.toFixed(1) + ' : 1'); }
  await open('Colour & comfort'); await seg.getByRole('button', { name: 'Standard' }).click(); await p.waitForTimeout(500);
  check(await fills() === std, 'Standard gives every chart its own colours back');
  check(!(await p.evaluate(() => document.getElementById('__bundler_err'))), 'no red error strip after the changes');
  // back to Original
  await open('Themes', 'GM26 colours'); await cards.filter({ hasText: 'Original' }).click(); await p.waitForTimeout(400);
  check(JSON.stringify(await html()) === '[null,false]', 'Original removes the theme');
  check(await look('.mf-commandgroup .mf-btn') === before.btn, 'and the page looks exactly as before');
  // the red error strip (found by the button audit over the Console's buttons): a page that changes size while the
  // Console is open no longer raises a 'ResizeObserver loop' notice, and such a notice never shows the strip
  await p.keyboard.press('Escape'); await p.locator('.mf-commandgroup').getByRole('button', { name: /Console/ }).first().click(); await p.waitForTimeout(500);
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
