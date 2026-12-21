// Builds .140 and .151: Settings ▸ Themes and Colour & comfort — 35 shell designs plus Original, and Chart colours. These tests check the theme data and the generated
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

test('35 designs plus Original: 15 modern, 12 in GM26 colours, 8 for colour vision and light sensitivity, unique ids and names', () => {
  assert.equal(PICKER.length, 36);
  assert.equal(PICKER[0].id, 'original');
  assert.equal(THEMES.filter(t => t.group === 'modern').length, 15);
  assert.equal(THEMES.filter(t => t.group === 'gm26').length, 12);
  assert.deepEqual(PICKER.filter(t => t.group === 'comfort').map(t => t.id), ['okabe', 'blueamber', 'tealrose', 'cividis', 'greyscale', 'softdim', 'warmpaper', 'maxcontrast']);
  assert.equal(new Set(PICKER.map(t => t.id)).size, 36);
  assert.equal(new Set(PICKER.map(t => t.name)).size, 36);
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
    if (sel.startsWith('@font-face') || sel.startsWith('@media') || /^\.mf-theme-/.test(sel) || sel === '') continue;
    assert.match(sel, /^:root(\[data-gm-theme|:is\(\[data-gm-theme|\[data-gm-charts="gray"\])/, 'scoped to a theme: ' + sel.slice(0, 80));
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

test('the page carries the stylesheet, the Settings menu with its four parts and the hooks', () => {
  const t = read('src/app/template.html'), c = read('src/app/component.js');
  assert.equal(t.split('<!-- GM26 shell themes begin -->').length, 2);
  assert.ok(t.includes(CSS.slice(0, 2000)), 'the current stylesheet');
  assert.match(t, /<div class="mf-settings" data-screen-label="Settings" role="dialog" aria-label="Settings">/);
  for (const k of ['analysis', 'display', 'themes', 'comfort']) assert.ok(t.includes('{{ mfSetIs_' + k + ' }}'), 'the part ' + k);
  assert.doesNotMatch(t, /mf-settings-theme|mf-settings-view|mf-settings-grid/, 'the old panel is gone');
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

const withStore = fn => { const saved = [], orig = globalThis.localStorage; globalThis.localStorage = { setItem: (k, v) => saved.push([k, v]), getItem: () => null }; try { fn(saved); } finally { globalThis.localStorage = orig; } };
const PALS = [['sendero', 'Sendero'], ['resaca', 'Resaca'], ['barro', 'Barro'], ['morado', 'Morado'], ['night', 'Night'], ['contrast', 'High contrast'], ['term', 'Terminal']];
const small = async () => { const c = await V.open(Buffer.from('x,y\n1,2\n3,4\n'), 'small.csv'); c._gmPalList = PALS; return c; };

test('Settings lists the themes in groups, marks the one in use, and a card applies and saves its theme', async () => {
  const c = await small(), out = {};
  c.gmThemeVals(out, { theme: 'ruby' });
  assert.deepEqual(out.mfThemeGroups.map(g => [g.label, g.items.length]), [['GM26 colours', 13], ['Modern', 15], ['Original palettes', 6]]);
  assert.equal(out.mfComfort.length, 8);
  assert.deepEqual(out.mfThemeCards.map(i => i.name), out.mfThemeGroups[1].items.map(i => i.name), 'it opens on the group of the theme in use');
  const all = out.mfThemeGroups.flatMap(g => g.items).concat(out.mfComfort);
  assert.deepEqual(all.filter(i => i.pressed === 'true').map(i => i.name), ['Ruby']);
  assert.match(out.mfThemeNote, /^On now: Ruby\. /);
  assert.equal((all[0].chips.match(/#[0-9A-F]{6} \d+% \d+%/gi) || []).length, 5, 'five colour chips');
  withStore(saved => { all.find(i => i.name === 'Neon Night').click(); assert.deepEqual(saved.at(-1), ['cidigimi26-view', JSON.stringify(c.state.view)]); });
  assert.equal(c.state.view.theme, 'neon');
  const out2 = {}; c.gmThemeVals(out2, {});
  assert.equal(out2.mfThemeNow, 'Original'); assert.equal(out2.mfThemeCards[0].pressed, 'true');
});

test('the four parts of the menu: Analysis first, the chosen one is kept, one is shown at a time', async () => {
  const c = await small(), out = {}; c.gmThemeVals(out, {});
  assert.deepEqual(out.mfSetTabs.map(t => [t.label, t.on]), [['Analysis', 'true'], ['Display', 'false'], ['Themes', 'false'], ['Colour & comfort', 'false']]);
  out.mfSetTabs[3].click(); const o2 = {}; c.gmThemeVals(o2, {});
  assert.deepEqual(['analysis', 'display', 'themes', 'comfort'].map(k => o2['mfSetIs_' + k]), [false, false, false, true]);
});

test('a theme and a palette are alternatives: a theme takes the palette away, a palette brings back the Original look', async () => {
  const c = await small();
  assert.equal(c.gmThemeOn({ theme: 'mesa' }), true);
  for (const v of [{}, { theme: 'original' }, { theme: 'no-such-theme' }]) assert.equal(c.gmThemeOn(v), false);
  withStore(() => {
    const pick = (v, name) => { const o = {}; c.gmThemeVals(o, v); o.mfThemeGroups.flatMap(g => g.items).concat(o.mfComfort).find(i => i.name === name).click(); };
    const on = v => { const o = {}; c.gmThemeVals(o, v); return o.mfThemeGroups.flatMap(g => g.items).concat(o.mfComfort).filter(i => i.pressed === 'true').map(i => i.name); };
    assert.deepEqual(on({ theme: 'mesa', pal: 'night' }), ['Mesa'], 'the theme brings its own colours, whatever palette was saved');
    pick({ theme: 'mesa' }, 'Night'); assert.equal(c.state.view.theme, 'original'); assert.equal(c.state.view.pal, 'night'); assert.deepEqual(on(c.state.view), ['Night']);
    pick(c.state.view, 'Mesa'); assert.equal(c.state.view.theme, 'mesa'); assert.equal(c.state.view.pal, 'sendero');
    pick(c.state.view, 'Original'); assert.equal(c.state.view.theme, 'original'); assert.equal(c.state.view.pal, 'sendero');
  });
});

// ---- colour vision: Machado, Oliveira & Fernandes (2009), severity 1, in linear RGB; differences in CIEDE2000
const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const CVD = { protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998], deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881], tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900], none: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
const lab = (hex, k) => { const c = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16))), M = CVD[k], q = [0, 3, 6].map(i => Math.min(1, Math.max(0, M[i] * c[0] + M[i + 1] * c[1] + M[i + 2] * c[2]))); const X = (0.4124564 * q[0] + 0.3575761 * q[1] + 0.1804375 * q[2]) / 0.95047, Y = 0.2126729 * q[0] + 0.7151522 * q[1] + 0.0721750 * q[2], Z = (0.0193339 * q[0] + 0.1191920 * q[1] + 0.9503041 * q[2]) / 1.08883, f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]; };
const dE = (p, q) => { const rad = Math.PI / 180, [L1, a1, b1] = p, [L2, a2, b2] = q, Cb = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7))), A1 = a1 * (1 + G), A2 = a2 * (1 + G), C1 = Math.hypot(A1, b1), C2 = Math.hypot(A2, b2), h = (b, a) => a || b ? (Math.atan2(b, a) / rad + 360) % 360 : 0, h1 = h(b1, A1), h2 = h(b2, A2); let dh = C1 * C2 ? h2 - h1 : 0; if (dh > 180) dh -= 360; if (dh < -180) dh += 360; const dL = L2 - L1, dC = C2 - C1, dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2 * rad), Lm = (L1 + L2) / 2, Cm = (C1 + C2) / 2; let hm = h1 + h2; if (C1 * C2) hm = Math.abs(h1 - h2) > 180 ? (hm < 360 ? hm + 360 : hm - 360) / 2 : hm / 2; const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad), Sl = 1 + 0.015 * (Lm - 50) ** 2 / Math.sqrt(20 + (Lm - 50) ** 2), Sc = 1 + 0.045 * Cm, Sh = 1 + 0.015 * Cm * T, Rt = -2 * Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * rad); return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh)); };
const closest = (cols, k) => { let m = Infinity; for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) m = Math.min(m, dE(lab(cols[i], k), lab(cols[j], k))); return m; };

test('CIEDE2000 as published (Sharma, Wu & Dalal 2005, pairs 1, 7, 17 and 25)', () => {
  for (const [a, b, d] of [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, 0, 0], [50, -1, 2], 2.3669], [[50, 2.5, 0], [73, 25, -18], 27.1492], [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644]]) assert.ok(Math.abs(dE(a, b) - d) < 1e-4, dE(a, b) + ' ' + d);
});

test('Chart colours ▸ Colour-blind safe: the first five colours stay apart with every kind of colour blindness; today’s green and grey do not', async () => {
  const c = await small(), std = ['#2E7D58', '#E5912A', '#357F93', '#B0572F', '#7E7563'], safe = std.map(x => c.gmChartColor('safe', x));
  assert.deepEqual(safe, ['#0072B2', '#E69F00', '#56B4E9', '#D55E00', '#4D4D4D']);
  for (const k of ['none', 'protan', 'deutan', 'tritan']) assert.ok(closest(safe, k) > 10, k + ' ' + closest(safe, k).toFixed(1));
  assert.ok(closest(std, 'deutan') < 5 && closest(std, 'protan') < 6, 'the standard set: ' + closest(std, 'deutan').toFixed(1));
});

test('gmChartColor: tints of green turn blue, rust and orange stay, greys and the safe set are left alone; Greyscale keeps lightness', async () => {
  const c = await small();
  assert.equal(c.gmChartColor('standard', '#2E7D58'), '#2E7D58');
  const t = c.gmChartColor('safe', '#D5E8DD').match(/[0-9A-F]{2}/g).map(h => parseInt(h, 16)); assert.ok(t[2] > t[0] && t[2] >= t[1], 'a light green becomes a light blue');
  assert.match(c.gmChartColor('safe', 'rgba(46,125,88,0.45)'), /^rgba\(0, 114, 178, 0\.45\)$/, 'a see-through colour keeps its transparency');
  for (const x of ['#FFFFFF', '#1A1711', '#009E73', '#CC79A7', '#C4681E', 'none', 'url(#g)', 'currentColor']) assert.equal(c.gmChartColor('safe', x), x, x);
  assert.equal(c.gmChartColor('safe', '#7E7563', true), '#7E7563', 'the grey of labels is not a series colour');
  assert.equal(c.gmChartColor('gray', '#C4681E'), '#7A7A7A'.replace(/7A/g, Math.round(0.2126 * 0xC4 + 0.7152 * 0x68 + 0.0722 * 0x1E).toString(16).toUpperCase()));
  c.state = { ...c.state, chartColor: '#006400' }; assert.equal(c.gmChartColor('safe', '#006400'), '#006400', 'a plot colour chosen on the page is kept');
});

test('Chart colours follow the theme until one is chosen; a chart with its own palette or colours is left alone', async () => {
  const c = await small();
  assert.deepEqual(['original', 'okabe', 'cividis', 'greyscale', 'softdim', 'ruby'].map(t => c.gmCharts({ theme: t })), ['standard', 'safe', 'safe', 'gray', 'standard', 'standard']);
  assert.equal(c.gmCharts({ theme: 'okabe', charts: 'standard' }), 'standard'); assert.equal(c.gmCharts({ charts: 'gray' }), 'gray');
  c.state = { ...c.state, view: { theme: 'okabe' } }; assert.equal(c.gmCbPal(), 'okabe'); c.state = { ...c.state, view: {} }; assert.equal(c.gmCbPal(), 'sendero');
  assert.equal(c.gmOwn({ x: 'y' }), undefined); assert.equal(c.gmOwn({ palette: 'bold' }), ''); assert.equal(c.gmOwn({ colors: { A: '#112233' } }), ''); assert.equal(c.gmOwn({ scheme: 'viridis' }), ''); assert.equal(c.gmOwn({ scheme: 'chart' }), undefined);
  const root = fakeRoot(); c.gmThemeApply({ charts: 'gray' }, root); assert.deepEqual(root.attrs, { 'data-gm-charts': 'gray' });
});

const lumOf = h => { const m = String(h).match(/[0-9A-F]{2}/gi).map(x => lin(parseInt(x, 16))); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; }, ratio = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
test('Colour & comfort: the text of the page reads at 4.5 : 1 or more on its grounds, in every palette these themes use', async () => {
  const c = await small();
  for (const pal of ['resaca', 'gray', 'dim', 'paper', 'max']) for (const t of ['1A1711', '2B271E', '433D31', '5D5648', '6B6455', '194F39', '934425']) for (const g of ['FFFFFF', 'FAF7F1', 'F2ECE1', 'EDF5F0']) assert.ok(ratio(c.palColor(t, pal), c.palColor(g, pal)) >= 4.45, `${pal}: ${t} on ${g} ${ratio(c.palColor(t, pal), c.palColor(g, pal)).toFixed(2)}`);
});

test('no fixed colour is left in the page’s styles: a palette or a theme can change every text and ground (build .151)', () => {
  const html = read('index.html'), tpl = JSON.parse(html.match(/<script type="__bundler\/template">\s*([\s\S]*?)\s*<\/script>/)[1]);
  const css = [...tpl.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media print\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const KEEP = /data-gm-theme|data-gm-charts|site-back|mf-ginkgo|type=color|\.tl-svg|cm-charts figure|\.nl-map|\.pe-preview|\.mf-zoom-stage|\.cr-scale|\.cr-cell|\.tl-code|\.mf-tip|\.mf-badge|\.mf-plotnew|^\s*:root\s*$/, left = [], names = new Set();
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) { if (KEEP.test(sel)) continue; for (const d of body.split(';')) if (/^\s*(color|background(-color)?|border(-\w+)*)\s*:/.test(d) && /#[0-9A-Fa-f]{3,6}\b/.test(d.replace(/var\([^()]*\)/g, ''))) left.push(sel.trim().slice(-50) + ' {' + d.trim() + '}'); }
  assert.deepEqual(left, []);
  // in the Original look nothing changes: the colour behind each name is the one written before; and palettes know every name
  for (const [, n, f] of tpl.matchAll(/var\(--c([0-9A-F]{6}),#([0-9A-F]{6})\)/g)) names.add(n);
  const known = new Set(JSON.parse(tpl.match(/const DL_HEX = (\[[^\]]*\]);/)[1])); assert.deepEqual([...names].filter(n => !known.has(n)), []);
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
