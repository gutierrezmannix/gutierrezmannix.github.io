// Button audit of every screen under every theme (build .140).
//
//   node calculator/tests/themes-audit.cjs [report.json] [theme,theme,...] [--width=1440]     (report: the system temp folder by default)
//   node calculator/tests/themes-audit.cjs --selftest     (about 30 s: proves each check reports a button broken on purpose)
//   node calculator/tests/themes-audit.cjs --sweep        (about 12 min: every window width from 800 to 1500 px, step 10:
//        each toolbar button on the same row and as wide as in Original, every tab in the same place and size)
//
// Opens every screen the toolbar reaches (every File / Tests / Charts / Data entry, the Console, Settings and Help, the
// menus themselves), plus a run analysis, a chart and the console with output, with Stata's auto data. On each screen it
// measures every visible button in the Original look, then in each theme, and reports:
//   contrast   the label against what is behind it (WCAG ratio; < 3 fails, < 4.5 is low for small text)
//   covered    something else sits on the button's centre, so a click would not reach it
//   hidden     the theme made the button invisible, transparent or unclickable
//   unthemed   the button looks exactly as in Original (it escaped the theme)
//   moved      a toolbar button or a tab moved, a tab moved within its row, or a row wrapped (tabs must stay where they are)
//   resized    a tab is not the size it is in Original (a theme only paints tabs)
//   overflow   the page became wider than the window
//   error-strip the page's red error strip appeared
// Contrast is reported only where a theme makes a label worse than in Original; labels already low in Original are
// listed apart. The data never leave the machine; the report holds only button labels and measurements.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pickBy } = require('./e2e-pick.cjs');

const ROOT = path.resolve(__dirname, '..');
// the report goes outside the repository by default: run on your own data, it lists your variables' names
const OUT = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(require('os').tmpdir(), 'gm26-themes-audit.json');
const PICK = (process.argv[3] && !process.argv[3].startsWith('--')) ? process.argv[3].split(',') : null;
const WIDTH = +((process.argv.find(a => a.startsWith('--width=')) || '--width=1440').split('=')[1]);
const DATA = process.env.GM26_AUDIT_DATA || path.join(ROOT, 'tests', 'validation', '.cache', 'auto.dta');
const PICKER = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'themes', 'picker.json'), 'utf8'));
const THEMES = PICKER.filter(t => t.id !== 'original' && (!PICK || PICK.includes(t.id)));
const SKIP = /^(Open another dataset|Create a new dataset|Save data as|Save session|Open a saved session|Copy session log|Print lab report|Get the program|Close dataset)/;

// ---- runs in the page ----
// a theme as Settings applies it: its attribute, its typeface and, for the Colour & comfort themes, the page's palette
// (build .151). The view in the program's state is put back right after, so nothing is saved
function setTheme() {
  window.__gmTheme = (id, font) => {
    const h = document.documentElement; if (id) h.setAttribute('data-gm-theme', id); else h.removeAttribute('data-gm-theme');
    if (font) h.setAttribute('data-gm-tfont', ''); else h.removeAttribute('data-gm-tfont');
    let c = window.__gmC;
    if (!c) { const el = document.querySelector('.gm-root') || document.querySelector('#dc-root > *'), k = el && Object.keys(el).find(x => x.startsWith('__reactFiber$')); let f = k && el[k]; while (f) { const n = f.stateNode; if (n && !(n instanceof Node) && n.logic && n.logic.applyView) { c = window.__gmC = n.logic; break; } f = f.return; } }
    if (!c) throw new Error('the program was not found on the page: the palette of ' + id + ' cannot be applied');
    const keep = c.state.view; c.state.view = Object.assign({}, keep, { theme: id || 'original', pal: 'sendero' }); try { c.applyView(); } finally { c.state.view = keep; }
  };
}
function pageAudit() {
  const parse = c => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const blend = (t, u) => ({ r: t.r * t.a + u.r * (1 - t.a), g: t.g * t.a + u.g * (1 - t.a), b: t.b * t.a + u.b * (1 - t.a), a: 1 });
  const ratio = (x, y) => { const a = lum(x), b = lum(y); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
  // split a computed background list at its top-level commas
  const split = v => { const parts = []; let depth = 0, cur = ''; for (const ch of v) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch; } parts.push(cur.trim()); return parts; };
  // the colours of one gradient layer that can sit behind text: a band only a few pixels wide (a 1px margin rule, the
  // hard stops of a stripe) is a line, not a background
  const stopColours = g => {
    const stops = [...g.matchAll(/(rgba?\([^)]+\))\s*(-?[\d.]+px)?/g)].map(m => ({ c: m[1], p: m[2] ? parseFloat(m[2]) : null }));
    const out = [];
    for (let i = 0; i < stops.length; i++) {
      let j = i; while (j + 1 < stops.length && stops[j + 1].c === stops[i].c) j++;
      const a = stops[i].p, b = stops[j].p;
      if (!(a !== null && b !== null && j > i && b - a < 6)) out.push(stops[i].c);
      i = j;
    }
    return out;
  };
  // every colour that can sit behind el: its own background, else its ancestors' (gradients give one per stop)
  const behind = el => {
    const layers = [];
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (/gradient/.test(s.backgroundImage)) {
        // layers clipped to the border box under ones clipped to the padding box only colour the border: the text sits
        // on the padding box; a layer sized a few pixels high or wide (an underline) is a line, not a background
        const parts = split(s.backgroundImage), clips = s.backgroundClip.split(','), sizes = split(s.backgroundSize);
        const usable = parts.filter((p, k) => {
          if (parts.length > 1 && clips.some(c => /padding/.test(c)) && /border/.test(clips[k] || clips.at(-1))) return false;
          const px = ((sizes[k] || sizes.at(-1) || '').match(/-?[\d.]+px/g) || []).map(parseFloat);
          return !px.some(v => v < 6);
        });
        const cols = usable.flatMap(stopColours).map(parse).filter(c => c && c.a > 0.05);
        if (cols.length) { layers.push({ grad: cols }); if (cols.every(c => c.a >= 0.99)) break; }
      }
      const c = parse(s.backgroundColor); if (c && c.a > 0) { layers.push({ col: c }); if (c.a >= 0.99) break; }
    }
    let base = [{ r: 255, g: 255, b: 255, a: 1 }];
    for (let i = layers.length - 1; i >= 0; i--) { const L = layers[i]; base = L.col ? base.map(b => blend(L.col, b)) : base.flatMap(b => L.grad.map(g => blend(g, b))).slice(0, 16); }
    return base;
  };
  // checkVisibility() also hides what sits in a closed <details> (laid out, but never painted)
  const visible = e => { const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3) return false; if (e.checkVisibility && !e.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && !!e.offsetParent; };
  const family = e => { if (e.closest('.mf-browse-canvas')) return 'grid'; const c = (typeof e.className === 'string' ? e.className : '').split(/\s+/).filter(x => x && /-/.test(x)); return c.length ? c.slice(0, 2).join('.') : (e.closest('.mf-menu') ? 'menu-item' : e.closest('.as-tabs') ? 'as-tab' : e.getAttribute('aria-pressed') !== null ? 'toggle' : 'inline'); };
  const region = e => e.closest('.mf-menu') ? 'menu' : e.closest('.mf-commandgroup') ? 'toolbar' : e.closest('header.mf-top') ? 'title' : e.closest('.mf-settings') ? 'settings' : e.closest('.mf-col-data') ? 'side' : e.closest('aside.mf-dock') ? 'dock' : e.closest('.cp') ? 'console' : e.closest('main') ? 'main' : 'other';
  // checked for covering only when the whole button is in the window and in every scrolling box around it (a button cut
  // by the edge is reached by scrolling)
  const reachable = (e, r) => { if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) return false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (/(auto|scroll|hidden)/.test(s.overflowX + s.overflowY)) { const q = a.getBoundingClientRect(); if (r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1) return false; } } return true; };
  // an open menu lies over the page on purpose (a bigger theme font can make it cover one more tab)
  const hitOk = (e, x, y) => { const hit = document.elementFromPoint(x, y); return !hit || hit === e || e.contains(hit) || hit.contains(e) || (!!hit.closest('.mf-menu') && !e.closest('.mf-menu')); };
  // the worst label contrast in a button: every text node against every colour that can sit behind it
  const worstOf = e => {
    let worst = 99, fg = '', bgc = null, hidden = false;
    for (const tn of [...e.querySelectorAll('*'), e].flatMap(x => [...x.childNodes].filter(c => c.nodeType === 3 && c.textContent.trim()).map(() => x))) {
      const cs = getComputedStyle(tn); const col = parse(cs.color); if (!col) continue;
      if (col.a < 0.05) { if (!(/text/.test(cs.backgroundClip) || /text/.test(cs.webkitBackgroundClip))) hidden = true; continue; }
      for (const bg of behind(tn)) { const r = ratio(blend(col, bg), bg); if (r < worst) { worst = r; fg = cs.color; bgc = bg; } }
    }
    const hex = c => c ? '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase() : '';
    return { worst, fg, bg: hex(bgc), hidden };
  };
  // tabs keep their size and their place in their row under every theme (only their paint changes)
  const TAB = '.as-tabs button, .mf-docktab, .tl-step, .cm-vtab, .mf-railbtn, [role=tab]';
  const inRow = (e, r) => { if (!e.matches(TAB)) return null; const first = [...e.parentElement.children].find(c => c.matches(TAB) && visible(c)); if (!first) return null; const f = first.getBoundingClientRect(); return [r.left - f.left, r.top - f.top]; };
  // rows of lists and text links are meant to stay plain; only their contrast is checked
  const PLAIN = /^(gm-var|mf-model-toggle|cp-var|cp-rv|tl-link|mf-link|mf-link-danger|de-moreh|de-foldh|gm-keep|mf-tip|grid)/;
  const list = () => [...document.querySelectorAll('button, [role=button], summary')].filter(e => !e.closest('svg, .cr-cell') && !e.matches('.cr-cell') && visible(e));
  const snap = () => list().map(e => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    return { e, text: (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40), fam: family(e), reg: region(e),
      x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), px: r.left, py: r.top,
      look: [s.backgroundColor, s.backgroundImage.slice(0, 60), s.color, s.borderTopColor, s.borderTopWidth, s.borderTopLeftRadius, s.boxShadow.slice(0, 40), s.fontFamily.split(',')[0]].join('|'),
      covered: (() => { const x = r.left + r.width / 2, y = r.top + r.height / 2; return reachable(e, r) ? !hitOk(e, x, y) : null; })(),
      con: worstOf(e), fs: parseFloat(s.fontSize), pe: s.pointerEvents,
      tab: e.matches(TAB) ? [r.width, r.height] : null, rel: inRow(e, r),
      link: s.backgroundColor === 'rgba(0, 0, 0, 0)' && s.backgroundImage === 'none' && parseFloat(s.borderTopWidth) === 0,
      style: (e.getAttribute('style') || '').replace(/var\(--c\w+, (#\w+)\)/g, '$1').slice(0, 60) + ' <' + [...Array(3)].reduce((a, _) => { const x = a.el && a.el.parentElement; return x ? { el: x, s: a.s + ' ' + (typeof x.className === 'string' && x.className ? x.className.split(' ')[0] : x.tagName.toLowerCase()) } : a; }, { el: e, s: '' }).s };
  });
  const rows = () => ['.mf-commandgroup', '.as-tabs', '.mf-dock-tabs', 'header.mf-top'].map(q => { const e = document.querySelector(q); return e && visible(e) ? [q, e.getBoundingClientRect().height] : null; }).filter(Boolean);
  const strip = () => { const d = document.getElementById('__bundler_err'); if (!d) return null; const t = d.textContent.slice(0, 160); d.remove(); return t; };
  window.__gmBase = { list: snap(), rows: rows(), width: document.documentElement.scrollWidth };
  const fmt = c => `${c.worst.toFixed(2)} ${c.fg.replace(/\s/g, '')} on ${c.bg}`;
  return {
    base: window.__gmBase.list.length,
    // buttons whose label is already below 4.5:1 in the Original look (not a theme's doing; reported once per screen)
    originalLow: window.__gmBase.list.filter(b => b.con.worst < 4.5 && b.fs < 18.5).map(b => ({ text: b.text, fam: b.fam, reg: b.reg, detail: fmt(b.con) })),
    check() {
      const B = window.__gmBase, issues = [], byEl = new Map(B.list.map(b => [b.e, b]));
      // the page's red error strip lies over the bottom of the window: any error while the theme changes is a finding
      const s0 = strip(); if (s0) issues.push({ kind: 'error-strip', text: s0, fam: 'page', reg: 'layout', detail: '' });
      const now = snap();
      for (const n of now) {
        const b = byEl.get(n.e), tag = { text: n.text, fam: n.fam, reg: n.reg };
        const s = getComputedStyle(n.e);
        if (s.pointerEvents === 'none' && !(b && b.pe === 'none')) issues.push({ kind: 'hidden', ...tag, detail: 'pointer-events none' });
        if (n.con.hidden && !(b && b.con.hidden)) issues.push({ kind: 'hidden', ...tag, detail: 'transparent label' });
        // label contrast, reported when the theme made it worse than the Original look (by more than 0.1)
        const c = n.con, was = b ? b.con.worst : 99;
        if (c.worst < was - 0.1) {
          if (c.worst < 3) issues.push({ kind: 'contrast', ...tag, detail: fmt(c) });
          else if (c.worst < 4.5 && n.fs < 18.5) issues.push({ kind: 'contrast-low', ...tag, detail: fmt(c) });
        }
        // a click on the centre reaches the button (reported only when the theme caused it)
        if (n.covered === true && !(b && b.covered === true)) { const hit = document.elementFromPoint(n.x + n.w / 2, n.y + n.h / 2); issues.push({ kind: 'covered', ...tag, detail: hit ? (typeof hit.className === 'string' && hit.className ? hit.className.slice(0, 30) : hit.tagName) : '' }); }
        if (b) {
          if (b.look === n.look && !PLAIN.test(n.fam) && !b.link) issues.push({ kind: 'unthemed', ...tag, detail: n.style });
          // the toolbar's buttons and every tab are painted only: they keep their place to half a pixel
          if ((n.reg === 'toolbar' || n.tab) && (Math.abs(n.px - b.px) > 0.5 || Math.abs(n.py - b.py) > 0.5)) issues.push({ kind: 'moved', ...tag, detail: `(${b.px.toFixed(1)},${b.py.toFixed(1)}) → (${n.px.toFixed(1)},${n.py.toFixed(1)})` });
          else if (n.rel && b.rel && (Math.abs(n.rel[0] - b.rel[0]) > 0.5 || Math.abs(n.rel[1] - b.rel[1]) > 0.5)) issues.push({ kind: 'moved', ...tag, detail: `in its row (${b.rel.map(Math.round)}) → (${n.rel.map(Math.round)})` });
          if (n.tab && b.tab && (Math.abs(n.tab[0] - b.tab[0]) > 0.5 || Math.abs(n.tab[1] - b.tab[1]) > 0.5)) issues.push({ kind: 'resized', ...tag, detail: `${b.tab.map(v => v.toFixed(1)).join('×')} → ${n.tab.map(v => v.toFixed(1)).join('×')}` });
        }
      }
      for (const [q, h] of rows()) { const b0 = B.rows.find(r => r[0] === q); if (b0 && Math.abs(h - b0[1]) > 0.5) issues.push({ kind: 'moved', text: q, fam: 'row', reg: 'layout', detail: `row height ${b0[1].toFixed(1)} → ${h.toFixed(1)}` }); }
      if (document.documentElement.scrollWidth > Math.max(innerWidth, B.width) + 2) issues.push({ kind: 'overflow', text: 'page', fam: 'page', reg: 'layout', detail: B.width + ' → ' + document.documentElement.scrollWidth });
      const s1 = strip(); if (s1) issues.push({ kind: 'error-strip', text: s1, fam: 'page', reg: 'layout', detail: '' });
      return { n: now.length, issues };
    }
  };
}

async function main() {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: WIDTH, height: 900 } }), errs = [], report = { width: WIDTH, themes: THEMES.map(t => t.id), screens: {}, errors: errs };
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForTimeout(1500); await page.evaluate(setTheme);
  const auditHere = async name => {
    await page.mouse.move(WIDTH - 4, 896); await page.waitForTimeout(150);
    const pre = await page.evaluate(() => { const d = document.getElementById('__bundler_err'); if (!d) return null; const t = d.textContent.slice(0, 160); d.remove(); return t; });
    if (pre) errs.push(name + ': red error strip in the Original look: ' + pre);
    const res = await page.evaluate(`window.__gmAuditFn = ${pageAudit}; window.__gmA = window.__gmAuditFn(); ({ buttons: window.__gmA.base, originalLow: window.__gmA.originalLow, themes: {} })`)
      .catch(e => { errs.push(name + ': ' + e.message); return { buttons: 0, originalLow: [], themes: {} }; });
    for (const t of THEMES) {
      const r = await page.evaluate(async ([id, font]) => {
        const h = document.documentElement; window.__gmTheme(id, font);
        void document.body.offsetHeight; await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const out = window.__gmA.check(); out.kept = h.getAttribute('data-gm-theme') === id; return out;
      }, [t.id, t.font]);
      res.themes[t.id] = r;
    }
    await page.evaluate(() => window.__gmTheme('', false));
    report.screens[name] = res;
    process.stdout.write('.');
  };
  await auditHere('upload screen');
  await (await page.$('input[type=file]')).setInputFiles(DATA); await page.waitForTimeout(3000);
  await auditHere('start');
  const bar = page.locator('.mf-commandgroup');
  const openMenu = async name => { const b = bar.getByRole('button', { name: new RegExp('^[^A-Za-z]*' + name) }).first(); await b.click(); await page.waitForTimeout(350); return b; };
  // Settings opens between the toolbar and the work area: with the dock still open, its height decides where the dock
  // tabs sit (later screens fold the dock away, so this is measured first)
  try { await openMenu('Settings'); await page.waitForTimeout(600); await auditHere('Settings open over the dock'); await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  catch (e) { errs.push('Settings over the dock: ' + e.message.split('\n')[0]); }
  const closeMenus = async () => { for (let i = 0; i < 3 && await page.$('.mf-menu'); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); } };
  for (const name of ['File', 'Tests', 'Charts', 'Data']) {
    await openMenu(name);
    await page.evaluate(() => { const m = document.querySelector('.mf-menu'); if (m) m.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await auditHere('menu: ' + name);
    const items = await page.evaluate(() => { const m = document.querySelector('.mf-menu'); return m ? [...m.querySelectorAll('button')].map((e, i) => ({ i, t: e.textContent.replace(/\s+/g, ' ').trim() })) : []; });
    await closeMenus();
    for (const it of items) {
      if (SKIP.test(it.t)) continue;
      try {
        await openMenu(name);
        await page.evaluate(i => { const m = document.querySelector('.mf-menu'); m.querySelectorAll('details').forEach(d => { d.open = true; }); m.querySelectorAll('button')[i].click(); }, it.i);
        await page.waitForTimeout(800); await closeMenus();
        await auditHere(name + ' > ' + it.t);
      } catch (e) { errs.push(name + ' > ' + it.t + ': ' + e.message.split('\n')[0]); await closeMenus(); }
    }
  }
  // a few screens in a working state: an analysis with results, a chart, the console with output, Settings
  try {
    await openMenu('Tests'); await page.click('.mf-menu summary:has-text("Nonparametric tests")'); await page.click('.mf-menu button:has-text("Kruskal")'); await page.waitForTimeout(900);
    await pickBy(page, null, 'Outcome', 'mpg'); await pickBy(page, null, 'Group / condition', 'foreign');
    await page.click('.as-run'); await page.waitForTimeout(2500);
    await auditHere('Kruskal–Wallis with results');
  } catch (e) { errs.push('Kruskal–Wallis run: ' + e.message.split('\n')[0]); }
  try {
    const cb = await openMenu('Console'); await page.waitForTimeout(500);
    await page.fill('input.cp-in', 'summarize mpg price'); await page.keyboard.press('Enter'); await page.waitForTimeout(800);
    await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.waitForTimeout(300);
    await auditHere('Console with output');
    await page.keyboard.press('Escape'); await cb.click(); await page.waitForTimeout(400);
  } catch (e) { errs.push('Console: ' + e.message.split('\n')[0]); }
  for (const name of ['Settings', 'Help']) {
    try { await openMenu(name); await page.waitForTimeout(600); await auditHere(name); await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
    catch (e) { errs.push(name + ': ' + e.message.split('\n')[0]); }
  }
  fs.writeFileSync(OUT, JSON.stringify(report));
  // summary
  const kinds = {}, fam = {};
  for (const [scr, r] of Object.entries(report.screens)) for (const [tid, tr] of Object.entries(r.themes)) for (const i of tr.issues) {
    const k = kinds[i.kind] || (kinds[i.kind] = { n: 0, themes: new Set(), screens: new Set() }); k.n++; k.themes.add(tid); k.screens.add(scr);
    const f = (fam[i.kind + ' · ' + i.fam + ' · ' + i.reg] = fam[i.kind + ' · ' + i.fam + ' · ' + i.reg] || { n: 0, themes: new Set(), ex: new Set() }); f.n++; f.themes.add(tid); if (f.ex.size < 4) f.ex.add(i.text + (i.detail ? ' [' + i.detail + ']' : ''));
  }
  console.log('\nscreens', Object.keys(report.screens).length, '· themes', THEMES.length, '· page errors', errs.length);
  for (const [k, v] of Object.entries(kinds)) console.log(k.padEnd(13), String(v.n).padStart(6), 'in', v.themes.size, 'themes,', v.screens.size, 'screens');
  for (const [k, v] of Object.entries(fam).sort((a, b) => b[1].n - a[1].n).slice(0, 60)) console.log(String(v.n).padStart(6), k.slice(0, 60).padEnd(60), [...v.themes].slice(0, 6).join(',') + (v.themes.size > 6 ? '…' : ''), '|', [...v.ex].join(' · ').slice(0, 120));
  const ol = new Map();
  for (const [scr, r] of Object.entries(report.screens)) for (const i of r.originalLow || []) { const k = i.fam + ' · ' + i.reg, v = ol.get(k) || { n: 0, ex: new Set(), scr: new Set() }; v.n++; v.scr.add(scr); if (v.ex.size < 3) v.ex.add(i.text + ' [' + i.detail + ']'); ol.set(k, v); }
  console.log('\nalready below 4.5:1 in the Original look (no theme makes these worse; not counted above):');
  for (const [k, v] of [...ol].sort((a, b) => b[1].n - a[1].n).slice(0, 25)) console.log(String(v.n).padStart(6), k.slice(0, 50).padEnd(50), v.scr.size, 'screens |', [...v.ex].join(' · ').slice(0, 130));
  if (errs.length) console.log('errors:\n' + errs.slice(0, 20).join('\n'));
  await browser.close();
}

// The audit's own check: under a real theme, break one button at a time with inline !important styles (which win over
// any theme rule) and expect the matching finding; with nothing broken, expect none.
async function selftest() {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), fails = [];
  page.on('pageerror', e => fails.push('page error: ' + e.message));
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForTimeout(1500); await page.evaluate(setTheme);
  await (await page.$('input[type=file]')).setInputFiles(DATA); await page.waitForTimeout(3000);
  await page.mouse.move(1436, 896); await page.waitForTimeout(150);
  await page.evaluate(`window.__gmA = (${pageAudit})();`);
  const CASES = [
    ['nothing broken', null, null],
    ['an unreadable label', 'contrast', 'Help'],
    ['a transparent label', 'hidden', 'transparent label'],
    ['a row that ignores clicks', 'hidden', 'pointer-events none'],
    ['a button left in the Original look', 'unthemed', 'Undo'],
    ['a box over a button', 'covered', 'Save session'],
    ['a dock tab pushed down', 'moved', 'Report'],
    ['a tab made wider', 'resized', 'Help'],
    ['a page wider than the window', 'overflow', 'page'],
    ['an error while the theme changes', 'error-strip', 'boom'],
  ];
  for (const [label, kind, mark] of CASES) {
    const got = await page.evaluate(async label => {
      const h = document.documentElement, frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const bar = [...document.querySelectorAll('.mf-commandgroup button')], find = t => bar.find(x => x.textContent.trim().endsWith(t));
      const PROPS = ['background-color', 'background-image', 'color', 'border-top-color', 'border-top-width', 'border-top-left-radius', 'box-shadow', 'font-family'];
      const undo = find('Undo'), orig = PROPS.map(k => getComputedStyle(undo).getPropertyValue(k));
      h.setAttribute('data-gm-theme', 'pill'); h.setAttribute('data-gm-tfont', ''); await document.fonts.ready; await frame();
      const added = [], styled = [], paint = (e, k, v) => { styled.push([e, k]); e.style.setProperty(k, v, 'important'); };
      const help = find('Help');
      if (label === 'an unreadable label') { paint(help, 'background', '#FFFFFF'); for (const e of [help, ...help.querySelectorAll('*')]) paint(e, 'color', '#D0D0D0'); }
      if (label === 'a transparent label') for (const e of [help, ...help.querySelectorAll('*')]) paint(e, 'color', 'transparent');
      if (label === 'a row that ignores clicks') paint(document.querySelector('.gm-var'), 'pointer-events', 'none');
      if (label === 'a button left in the Original look') PROPS.forEach((k, i) => paint(undo, k, orig[i]));
      if (label === 'a box over a button') { const r = find('Save session').getBoundingClientRect(), d = document.createElement('div'); d.style.cssText = `position:fixed;z-index:2147483647;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.appendChild(d); added.push(d); }
      if (label === 'a dock tab pushed down') paint([...document.querySelectorAll('.mf-docktab')].find(x => /Report/.test(x.textContent)), 'margin-top', '40px');
      if (label === 'a tab made wider') paint([...document.querySelectorAll('.mf-docktab')].find(x => /Help/.test(x.textContent)), 'letter-spacing', '.2em');   // the last dock tab: nothing after it moves
      if (label === 'a page wider than the window') { const d = document.createElement('div'); d.style.cssText = 'width:3000px;height:2px'; document.body.appendChild(d); added.push(d); }
      if (label === 'an error while the theme changes') window.dispatchEvent(new ErrorEvent('error', { message: 'boom', error: new Error('boom') }));
      await frame();
      const res = window.__gmA.check();
      for (const [e, k] of styled) e.style.removeProperty(k);
      for (const d of added) d.remove();
      h.removeAttribute('data-gm-theme'); h.removeAttribute('data-gm-tfont'); await frame();
      return res.issues.map(i => i.kind + ' | ' + i.text + ' | ' + i.detail);
    }, label);
    const ok = kind ? got.some(g => g.startsWith(kind + ' |') && g.includes(mark)) && got.every(g => g.startsWith(kind + ' |')) : got.length === 0;
    console.log((ok ? '  ok   ' : '  FAIL ') + label + (kind ? ' → ' + kind : ' → no findings') + (ok ? '' : ': ' + JSON.stringify(got.slice(0, 4))));
    if (!ok) fails.push(label);
  }
  console.log(fails.length ? fails.length + ' FAILED' : 'ALL PASSED');
  await browser.close();
  process.exit(fails.length ? 1 : 0);
}

// "No tab moves" at any window width: the start screen, Settings open and a regression page, every width from 800 to
// 1500 px.
async function sweep() {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1440, height: 860 } }), bad = new Map();
  const widths = []; for (let w = 800; w <= 1500; w += 10) widths.push(w);
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForTimeout(1300); await page.evaluate(setTheme);
  await (await page.$('input[type=file]')).setInputFiles(DATA); await page.waitForTimeout(2800);
  const measure = () => page.evaluate(() => {
    const kids = [...document.querySelectorAll('.mf-commandgroup > *')].filter(e => e.offsetParent);
    const tops = [...new Set(kids.map(e => Math.round(e.getBoundingClientRect().top)))].sort((a, b) => a - b);
    const rel = sel => { const t = [...document.querySelectorAll(sel)].filter(e => e.offsetParent); if (!t.length) return []; const f = t[0].getBoundingClientRect(); return t.map(e => { const r = e.getBoundingClientRect(); return [r.left - f.left, r.top - f.top, r.width, r.height]; }); };
    const at = sel => { const e = document.querySelector(sel); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return [r.left, r.top]; };
    return { rows: kids.map(e => tops.indexOf(Math.round(e.getBoundingClientRect().top))), widths: kids.map(e => e.getBoundingClientRect().width), tabs: rel('.as-tabs button'), dock: rel('.mf-docktab'), steps: rel('.tl-step'), bar: at('.mf-commandgroup'), tabRow: at('.as-tabs'), dockRow: at('.mf-dock-tabs'), dockTab: at('.mf-docktab') };
  });
  const near = (a, b) => JSON.stringify(a) === JSON.stringify(b) || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => Array.isArray(x) ? near(x, b[i]) : Math.abs(x - b[i]) <= 0.5));
  for (const screen of ['start', 'settings', 'regression']) {
    if (screen === 'settings') { await page.setViewportSize({ width: 1440, height: 860 }); await page.locator('.mf-commandgroup').getByRole('button', { name: /Settings/ }).click(); await page.waitForTimeout(600); }
    if (screen === 'regression') {
      await page.setViewportSize({ width: 1440, height: 860 }); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      await page.setViewportSize({ width: 1440, height: 860 }); await page.click('button.mf-nav:has-text("Tests")'); await page.waitForTimeout(300);
      await page.evaluate(() => { const m = document.querySelector('.mf-menu'); m.querySelectorAll('details').forEach(d => { d.open = true; }); [...m.querySelectorAll('button')].find(x => /Linear regression/.test(x.textContent)).click(); });
      await page.waitForTimeout(1500); await page.keyboard.press('Escape');
    }
    for (const W of widths) {
      await page.setViewportSize({ width: W, height: 860 }); await page.mouse.move(W - 4, 856);
      await page.evaluate(() => window.__gmTheme('', false));
      // the page opens or closes the dock at some widths with a short animation: wait until the layout holds still
      let base = await measure();
      for (let i = 0; i < 12; i++) { await page.waitForTimeout(250); const again = await measure(); if (near(again, base)) break; base = again; }
      for (const t of THEMES) {
        await page.evaluate(async ([id, f]) => { window.__gmTheme(id, f); await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, [t.id, t.font]);
        const r = await measure(), why = Object.keys(base).filter(k => !near(r[k], base[k]));
        if (why.length) { const key = `${screen} · ${t.id}: ${why.join(', ')}`; bad.set(key, [...(bad.get(key) || []), W]); }
      }
    }
  }
  console.log(`widths ${widths[0]}–${widths.at(-1)} px, step 10 · ${THEMES.length} themes · the start screen, Settings open, a regression page`);
  console.log(bad.size ? [...bad].map(([k, v]) => '  FAIL ' + k + ' at ' + v.join(', ')).join('\n') : 'ALL PASSED: every toolbar button on the same row and as wide as in Original, every tab in the same place and size, at every width');
  await browser.close();
  process.exit(bad.size ? 1 : 0);
}

if (require.main === module) (process.argv.includes('--selftest') ? selftest : process.argv.includes('--sweep') ? sweep : main)();
module.exports = { pageAudit };
