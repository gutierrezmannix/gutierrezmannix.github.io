// Build .140: Settings ▸ Theme — 27 shell designs plus Original. These tests check the theme data and the generated
// stylesheet, the fonts embedded with the page, the hooks the themes rely on, and what choosing a theme does.
// The browser audit of every button on every screen under every theme is tests/themes-audit.cjs.
// node --test calculator/tests/shell-themes.test.mjs   (no data files are read)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as V from './validation/runner.mjs';
import { THEMES } from '../src/themes/themes.mjs';
import { themeCss, pickerData, SKELETON, SEL, finalVars } from '../src/themes/skeleton.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const FONTS = JSON.parse(read('src/theme-fonts/fonts.json'));
const CSS = read('src/themes/themes.css');
const PICKER = JSON.parse(read('src/themes/picker.json'));

test('the generated stylesheet and picker data match the theme sources', () => {
  assert.equal(CSS, themeCss(THEMES, FONTS), 'run node calculator/tools/themes/build-themes.mjs');
  assert.deepEqual(PICKER, pickerData(THEMES));
});

test('27 designs plus Original: 15 modern, 12 in GM26 colours, unique ids and names', () => {
  assert.equal(PICKER.length, 28);
  assert.equal(PICKER[0].id, 'original');
  assert.equal(THEMES.filter(t => t.group === 'modern').length, 15);
  assert.equal(THEMES.filter(t => t.group === 'gm26').length, 12);
  assert.equal(new Set(PICKER.map(t => t.id)).size, 28);
  assert.equal(new Set(PICKER.map(t => t.name)).size, 28);
  for (const t of PICKER) { assert.match(t.id, /^[a-z0-9]+$/); assert.equal(t.palette.length, 5); for (const c of t.palette) assert.match(c, /^#[0-9A-F]{6}$/i); assert.ok(t.tag.length > 20); }
});

test('every theme sets every variable the shared rules use without a fallback', () => {
  const used = new Set(), withFallback = new Set();
  for (const [, decl] of SKELETON) {
    for (const m of decl.matchAll(/var\(--sh-([\w-]+)(,?)/g)) (m[2] ? withFallback : used).add(m[1]);
  }
  for (const k of withFallback) used.delete(k);
  for (const t of THEMES) { const vars = finalVars(t); for (const k of used) assert.ok(vars[k] !== undefined, `${t.id} sets --sh-${k}`); }
});

test('the stylesheet only acts while a theme is chosen: Original is the page as it was', () => {
  const rules = CSS.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(r => r.trim()).filter(r => r.includes('{'));
  for (const r of rules) {
    const sel = r.slice(0, r.indexOf('{')).trim();
    if (sel.startsWith('@font-face') || sel.startsWith('@media') || /^(\.mf-settings-theme|\.mf-theme-)/.test(sel) || sel === '') continue;
    assert.match(sel, /^:root(\[data-gm-theme|:is\(\[data-gm-theme)/, 'scoped to a theme: ' + sel.slice(0, 80));
  }
  assert.doesNotMatch(CSS, /\[data-sh[=\]]|\.scp\d|\.scp[a-z]\b/, 'no hooks from the mock-ups');
  const outside = CSS.replace(/url\("data:[^"]*"\)/g, '').match(/url\((?!"[0-9a-f-]{36}"\))[^)]*\)/gi);
  assert.equal(outside, null, 'no outside files: fonts are embedded in the page, textures are data URIs');
});

test('the typefaces are embedded with the page and licensed (SIL Open Font License)', () => {
  const assets = JSON.parse(read('src/app/assets.json'));
  const fams = new Set(THEMES.map(t => t.font).filter(Boolean));
  assert.equal(fams.size, 15);
  for (const fam of fams) assert.ok(FONTS.some(f => f.family === fam), fam + ' has a file');
  for (const f of FONTS) {
    const a = assets.find(x => x.uuid === f.uuid);
    assert.ok(a && a.mime === 'font/woff2' && !a.compressed, f.family + ' is in assets.json');
    assert.equal(fs.statSync(path.join(ROOT, 'src/app', a.file)).size, f.bytes);
    assert.ok(CSS.includes(`src:url("${f.uuid}")`), f.family + ' has an @font-face');
    const lic = read('src/theme-fonts/OFL-' + f.family.toLowerCase().replace(/ /g, '') + '.txt');
    assert.match(lic, /SIL OPEN FONT LICENSE/i);
  }
});

test('the page carries the stylesheet, the Theme section of Settings and the hooks', () => {
  const t = read('src/app/template.html'), c = read('src/app/component.js');
  assert.equal(t.split('<!-- GM26 shell themes begin -->').length, 2);
  assert.ok(t.includes(CSS.slice(0, 2000)), 'the current stylesheet');
  assert.match(t, /<div class="mf-settings-theme" role="group" aria-label="Theme">/);
  for (const hook of ['class="gm-root"', 'class="gm-side-head"', 'class="gm-side-list"', 'class="gm-var" aria-current="{{ v.cur }}"', 'class="gm-badge"',
    'class="gm-seg" aria-pressed="{{ t.pressed }}"', 'class="mf-nav" aria-current="{{ t.cur }}"', 'class="mf-docktab" aria-current="{{ d.cur }}"', 'class="gm-ifbar"', 'class="gm-ifchip"', 'class="gm-card"'])
    assert.ok(t.includes(hook), hook);
  assert.match(c, /gmThemeList\(\) \{ return \[/);
  assert.match(c, /this\.gmThemeApply\(v, root\);/);
});

const fakeRoot = () => { const a = {}; return { attrs: a, setAttribute(k, v) { a[k] = String(v); }, removeAttribute(k) { delete a[k]; }, getAttribute(k) { return k in a ? a[k] : null; }, hasAttribute(k) { return k in a; } }; };

test('choosing a theme writes data-gm-theme; its typeface only with the default font; Original writes nothing', async () => {
  const c = await V.open(Buffer.from('x,y\n1,2\n3,4\n'), 'small.csv'), root = fakeRoot();
  c.gmThemeApply({ theme: 'pill' }, root);
  assert.deepEqual(root.attrs, { 'data-gm-theme': 'pill', 'data-gm-tfont': '' });
  c.gmThemeApply({ theme: 'pill', font: 'easy' }, root);
  assert.deepEqual(root.attrs, { 'data-gm-theme': 'pill' }, 'a font chosen in Settings wins over the theme typeface');
  c.gmThemeApply({ theme: 'letterpress' }, root);
  assert.deepEqual(root.attrs, { 'data-gm-theme': 'letterpress' }, 'first-round designs keep the page typeface');
  c.gmThemeApply({ theme: 'no-such-theme' }, root);
  assert.deepEqual(root.attrs, {}, 'an unknown name (an old saved setting) falls back to Original');
  c.gmThemeApply({ theme: 'midnight' }, root); c.gmThemeApply({}, root);
  assert.deepEqual(root.attrs, {}, 'Original');
});

test('Settings lists the themes in three groups, marks the one in use, and a card applies and saves its theme', async () => {
  const c = await V.open(Buffer.from('x,y\n1,2\n3,4\n'), 'small.csv'), out = {};
  c.gmThemeVals(out, { theme: 'ruby' });
  assert.deepEqual(out.mfThemeGroups.map(g => [g.label, g.items.length]), [['Default', 1], ['Modern', 15], ['In GM26’s own colours', 12]]);
  const all = out.mfThemeGroups.flatMap(g => g.items);
  assert.deepEqual(all.filter(i => i.pressed === 'true').map(i => i.name), ['Ruby']);
  assert.equal(out.mfThemeNow, 'Ruby');
  assert.equal((all[0].chips.match(/#[0-9A-F]{6} \d+% \d+%/gi) || []).length, 5, 'five colour chips');
  const saved = []; const orig = globalThis.localStorage;
  globalThis.localStorage = { setItem: (k, v) => saved.push([k, v]), getItem: () => null };
  try { all.find(i => i.name === 'Neon Night').click(); } finally { globalThis.localStorage = orig; }
  assert.equal(c.state.view.theme, 'neon');
  assert.deepEqual(saved.at(-1), ['cidigimi26-view', JSON.stringify(c.state.view)]);
  const out2 = {}; c.gmThemeVals(out2, {});
  assert.equal(out2.mfThemeNow, 'Original');
});

test('Theme and Palette are alternatives: a theme sets Palette back to Sendero, a palette brings back the Original look', async () => {
  const c = await V.open(Buffer.from('x,y\n1,2\n3,4\n'), 'small.csv');
  assert.equal(c.gmThemeOn({ theme: 'mesa' }), true);
  for (const v of [{}, { theme: 'original' }, { theme: 'no-such-theme' }]) assert.equal(c.gmThemeOn(v), false);
  c._gmPalList = [['sendero', 'Sendero'], ['night', 'Night'], ['contrast', 'High contrast']];
  const row = sel => c._gmPalList.map(([id]) => ({ label: id, pressed: String(id === sel), click: () => {} }));
  const orig = globalThis.localStorage;
  globalThis.localStorage = { setItem: () => {}, getItem: () => null };
  try {
    // with a theme on, the palette row shows Sendero: the theme brings its own colours (applyView ignores the palette)
    const out = { mfViewPal: row('night') }; c.gmThemeVals(out, { theme: 'mesa', pal: 'night' });
    assert.deepEqual(out.mfViewPal.map(b => b.pressed), ['true', 'false', 'false']);
    assert.match(out.mfThemeNote, /returns to the Original look/);
    out.mfViewPal[1].click();
    assert.equal(c.state.view.theme, 'original'); assert.equal(c.state.view.pal, 'night');
    // in the Original look the palette row is left as it was
    const out2 = { mfViewPal: row('night') }; c.gmThemeVals(out2, c.state.view);
    assert.deepEqual(out2.mfViewPal.map(b => b.pressed), ['false', 'true', 'false']);
    assert.match(out2.mfThemeNote, /Palette recolours the Original look/);
    out2.mfThemeGroups.flatMap(g => g.items).find(i => i.name === 'Mesa').click();
    assert.equal(c.state.view.theme, 'mesa'); assert.equal(c.state.view.pal, 'sendero');
    out2.mfThemeGroups[0].items[0].click();
    assert.equal(c.state.view.theme, 'original'); assert.equal(c.state.view.pal, 'sendero', 'Original keeps the palette as it is');
  } finally { globalThis.localStorage = orig; }
});

test('no theme rule changes the size or spacing of the toolbar, the tabs, the frame, Settings or the subgroup bar (they are painted only)', () => {
  // what themes-audit.cjs --sweep measures in the browser, checked here in the sources: a theme's own rules on these
  // parts may paint (colours, backgrounds, corners, shadows) but not set sizes, spacing, lettering or border widths
  const CHROME = /as-tabs|docktab|dock-tabs|tl-step|cm-vtab|railbtn|role=tab|commandgroup|mf-nav\b|mf-caret|mf-bell|navwrap|site-back|mf-top|mf-settings|gm-ifbar|gm-ifchip|gm-seg|mf-theme-card/;
  const LAYOUT = /^\s*(gap|row-gap|column-gap|margin(-\w+)?|padding(-\w+)?|(min-|max-)?(width|height)|font(-size|-family|-weight)?|letter-spacing|word-spacing|text-transform|border(-top|-right|-bottom|-left)?(-width)?|zoom|display|position|flex(-\w+)?|align-items|transform)\s*:/;
  // Soft Clay's tray around the analysis tabs hugs them (width: fit-content) and reaches 6px past each side
  // (margin -6px, padding 6px), so the tabs sit and wrap exactly as in Original; the sweep measures it
  const ALLOWED = { clay: /^\.as-tabs$/ };
  const bad = [];
  for (const t of THEMES) for (const r of (t.extra || '').split('}')) {
    const i = r.indexOf('{'); if (i < 0) continue;
    const sel = r.slice(0, i).trim(), decl = r.slice(i + 1);
    if (!CHROME.test(sel) || (ALLOWED[t.id] && ALLOWED[t.id].test(sel))) continue;
    for (const d of decl.split(';')) if (LAYOUT.test(d)) bad.push(`${t.id}: ${sel} { ${d.trim()} }`);
  }
  assert.deepEqual(bad, []);
  // anywhere on the page (an open menu aside, which lies over the page), a theme colours borders but never sets their
  // width: a border added or removed changes a button's size and moves what follows it
  const widths = [];
  for (const t of THEMES) for (const r of (t.extra || '').split('}')) {
    const i = r.indexOf('{'); if (i < 0) continue;
    const sel = r.slice(0, i).trim(); if (/^\.mf-menu$/.test(sel)) continue;
    for (const d of r.slice(i + 1).split(';')) if (/^\s*border(-top|-right|-bottom|-left)?(-width)?\s*:/.test(d)) widths.push(`${t.id}: ${sel} { ${d.trim()} }`);
  }
  assert.deepEqual(widths, []);
  // and the shared rules for these parts: colours, backgrounds, corners and shadows only
  const PARTS = [SEL.button, SEL.primary, SEL.selected, SEL.navOn, SEL.tab, SEL.tabOn, '.tl-step', '.tl-step.on', '.mf-caret',
    '.mf-commandgroup', 'nav.site-back', 'header.mf-top', SEL.frame, SEL.head, SEL.field, SEL.inner, '.as-tabs', '.mf-plot-preview-label'];
  const rules = new Map(SKELETON);
  for (const sel of PARTS) {
    assert.ok(rules.has(sel), 'a shared rule for ' + sel.slice(0, 50));
    for (const d of rules.get(sel).split(';')) assert.match(d.replace('!important', ''), /^(background|color|border(-top|-right|-bottom|-left)?-color|border(-[a-z]+)*-radius|box-shadow|text-shadow)\s*:/, `${sel.slice(0, 50)} { ${d} }`);
  }
});
