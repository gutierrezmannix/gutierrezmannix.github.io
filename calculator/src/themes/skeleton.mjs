// GM26 shell themes (build .140): the rules every theme shares, and the CSS builder.
//
// A theme is chosen in Settings ▸ Theme; applyView() writes data-gm-theme="<id>" on <html> (nothing for Original, so the
// Original look is untouched). Every rule below is scoped to :root[data-gm-theme] and to #dc-root/body with an id-level
// :is(), so it outranks the page's own !important class rules and its inline styles. Only the shell is selected: the
// site bar, title row, toolbar and menus, buttons, tabs, fields, the variable panel, panel frames and headings. Result
// tables, numbers, charts and console output keep their own styles.
//
// Buttons are reached three ways, so every screen is covered without editing each one:
//   1. by class (mf-btn, tl-chip, cp-btn ...), for the families that have one;
//   2. by state attributes: aria-pressed (toggle groups), aria-selected (tabs), aria-current (toolbar menu, dock tab,
//      selected variable);
//   3. by the colour token in the inline style. The page writes every colour as var(--cHEX, #HEX) so that Settings ▸
//      Palette can recolour it; a button whose background is a dark action colour is a primary button, one with a
//      light background or a token border is an ordinary button. Swatches and data colours carry no token and are left
//      alone.

const PRIMARY_TOKENS = ['A9570F', '194F39', '1F6447', 'C4681E', 'A8431F', '2E7D58', '1C4A3D', '194F3A', 'A94426'];
const LIGHT_TOKENS = ['FFFFFF', 'FAF7F1', 'F2ECE1', 'EDF5F0', 'E8F2F4', 'FAE2BC', 'E8DFCF', 'F7EFE9', 'DCEBE2', 'F8F5EE', 'F4EEE3'];
const any = (prop, toks) => toks.map(t => `[style*="${prop}: var(--c${t}"]`).join(',');
// class-less buttons (or buttons with only the runtime hover class, which has no hyphen)
const BARE = 'button:not([class*="-"])';

export const SEL = {
  button: ['.mf-btn', '.mf-nav', '.mf-caret', '.mf-ds', '.mf-icon', '.mf-chip', '.mf-axbtn', '.mf-axreset', '.mf-fixbtn', '.mf-guide-open', '.mf-sugbtn',
    '.cp-btn', '.tl-btn', '.tl-chip', '.rg-mbtn', '.de-task', '.cr-chip', '.gi-new', '.gi-cont', '.cs-heading button',
    '.mf-menu nav>button', '.mf-menu .cb-mtop>button', '.gm-seg', '.mf-theme-card',
    // buttons styled by their container rather than a class: analysis pages (results actions, the breadcrumb), Output
    '.as-workspace button:not([class*="-"])', '.ov-view button:not([class*="-"])',
    `${BARE}:not(.gm-keep):is([style*="border: 1px solid var(--c"],[style*="border: 1.5px solid var(--c"],[style*="border: 1px dashed var(--c"],${any('background', LIGHT_TOKENS)})`,
    'button[aria-pressed]'].join(','),
  primary: ['.mf-btn-primary', '.as-run', '.tl-btn.primary', '.tl-btn.green', '.cp-btn.run', '.ts-run', '.gi-browse', '.ov-cmd button[type=submit]',
    `${BARE}:not(.gm-keep):not([aria-pressed]):is(${any('background', PRIMARY_TOKENS)})`].join(','),
  selected: ['button[aria-pressed=true]', '.tl-chip.on', '.rg-mbtn.on', '.de-task.on'].join(','),
  navOn: '.mf-nav[aria-current=page]',
  tab: ['.as-tabs button', '.mf-docktab', '.tl-step', '.cm-vtab', '.mf-railbtn', '[role=tab]'].join(','),
  tabOn: ['.as-tabs button[aria-selected=true]', '.mf-docktab[aria-current=true]', '.tl-step.on', '.cm-vtab.on', '[role=tab][aria-selected=true]'].join(','),
  menuItem: ['.mf-menu summary', '.mf-menu .cs-submenu button', '.mf-menu .mf-menu-item', '.mf-menu .cb-mitem'].join(','),
  field: ['.mf-col-data aside input', '.gm-card input', '.tl-combo-in', '.mf-settings input:not([type=checkbox])'].join(','),
  frame: ['.mf-col-data>aside', 'section.mf-data-information', 'aside.mf-dock', '.gm-card', '.gm-ifbar', '.mf-settings'].join(','),
  head: ['.gm-side-head', '.mf-section-heading', '.mf-dock-tabs'].join(','),
  headText: ['.gm-side-head', '.mf-section-heading'].join(','),
  inner: ['.mf-plot-tools', '.mf-plot-cmd'].join(','),
  // the toolbar's own buttons (not the items of its open menus): painted only, like tabs (see SEL.type)
  bar: '.mf-commandgroup :is(.mf-btn,.mf-nav,.mf-caret):not(.mf-menu *)',
  // what lies between the toolbar and the work area (Settings) or above a row of tabs (the subgroup bar, the head of
  // Edit data): its typeface stays the page's too, or a line that wraps would move the dock and the tabs below it
  still: ':is(.mf-settings,.gm-ifbar,.de-head) *',
  // the work area that "lit" themes keep light
  lit: ['main.mf-main', 'aside.mf-dock', '.mf-settings', '.cp'].join(','),
  // where a theme's typeface goes (with the default Font only)
  type: null
};
// No theme adds or removes a border anywhere: on every button, tab and frame line it only colours the border the
// page already has (border-color; see tabVars), so no button changes size by a border. Tabs have rules of their own
// (the analysis tabs are plain buttons inside .as-workspace, which the button selectors also reach).
for (const k of ['button', 'primary', 'selected']) SEL[k] = `:is(${SEL[k]}):not(${SEL.tab})`;
// A theme's typeface, weight, letter-spacing and capitals go to the buttons on the pages, the menus and the headings,
// but not to the toolbar's buttons, the tabs, Settings, the subgroup bar or the head of Edit data: those keep the
// page's own lettering, so each is exactly the size it is in Original and the toolbar, the rows of tabs and what lies
// above them keep their places at any window width (no tab moves).
SEL.lettered = `:is(${SEL.button}):not(${SEL.bar}):not(${SEL.still})`;
SEL.type = `:is(${[SEL.button, SEL.primary, SEL.menuItem, '.gm-side-head', '.mf-section-heading', 'nav.site-back', '.mf-brand'].join(',')}):not(${SEL.bar}):not(${SEL.still})`;

const v = (name, fb) => fb === undefined ? `var(--sh-${name})` : `var(--sh-${name},${fb})`;
const imp = o => Object.entries(o).map(([k, x]) => `${k}:${x}!important`).join(';');
const BTN = p => imp({ background: v(p + '-bg'), color: v(p + '-fg'), 'border-color': v(p + '-bc', v('btn-bc')), 'box-shadow': v(p + '-sh', v('btn-sh')) });

// the shared rules: [selector, declarations]
export const SKELETON = [
  ['body', imp({ background: v('canvas-solid') })],
  ['.gm-root', imp({ background: v('canvas'), 'background-attachment': 'fixed' })],
  // the frame keeps the page's own border widths too (its lines are coloured, not added or removed), so nothing below
  // it moves by a pixel
  ['nav.site-back', imp({ background: v('top-bg'), 'box-shadow': v('top-sh', 'none'), 'border-bottom-color': v('top-bc', 'transparent') })],
  ['nav.site-back *', imp({ color: v('top-fg') })],
  ['header.mf-top', imp({ background: v('row-bg', 'transparent'), 'border-bottom-color': v('row-bc', 'transparent'), 'box-shadow': 'none' })],
  ['.mf-brand', imp({ color: v('brand-fg') })],
  ['.mf-commandbar', imp({ background: 'transparent', 'box-shadow': 'none' })],
  ['.mf-commandgroup', imp({ background: v('bar-bg'), 'border-color': v('bar-bc'), 'border-radius': v('bar-rad'), 'box-shadow': v('bar-sh') })],
  [SEL.button, imp({ background: v('btn-bg'), color: v('btn-fg'), 'border-color': v('btn-bc'), 'border-radius': v('btn-rad'), 'box-shadow': v('btn-sh') })],
  [`:is(${SEL.button},${SEL.primary}) :not(.mf-badge)`, imp({ color: 'inherit' })],
  ['.mf-navwrap:has(.mf-caret) .mf-nav', imp({ 'border-top-right-radius': '0', 'border-bottom-right-radius': '0' })],
  ['.mf-caret', imp({ 'border-top-left-radius': '0', 'border-bottom-left-radius': '0' })],
  ['.mf-btn[style*="dashed"]', imp({ 'border-style': 'dashed' })],
  [SEL.primary, BTN('pri') + ';' + imp({ 'border-radius': v('btn-rad'), 'text-shadow': 'none' })],
  [SEL.navOn, imp({ background: v('on-bg'), color: v('on-fg'), 'border-color': v('on-bc', v('btn-bc')), 'box-shadow': v('on-sh', v('btn-sh')) })],
  [SEL.selected, BTN('sel')],
  [SEL.field, imp({ background: v('field-bg'), color: v('field-fg'), 'border-color': v('field-bc'), 'border-radius': v('field-rad'), 'box-shadow': v('field-sh') })],
  [SEL.frame, imp({ background: v('frame-bg'), 'border-color': v('frame-bc'), 'border-radius': v('frame-rad'), 'box-shadow': v('frame-sh') })],
  // build .151: Settings is a menu over the page: a solid ground (pop-bg where the frames are see-through)
  ['.mf-settings', imp({ background: v('pop-bg', v('frame-bg')), 'box-shadow': v('menu-sh') })],
  ['.mf-set-rail', imp({ 'border-color': v('frame-bc') })],
  ['.gm-side-list', imp({ background: 'transparent' })],
  [SEL.head, imp({ background: v('phead-bg'), color: v('phead-fg'), 'border-bottom-color': v('phead-bc', 'transparent') })],
  [':is(.gm-side-head,.mf-section-heading) *', imp({ color: 'inherit' })],
  [SEL.inner, imp({ 'border-color': v('inner-bc', v('frame-bc')), 'border-radius': v('inner-rad', v('frame-rad')), background: v('inner-bg', 'transparent') })],
  ['.mf-plot-tools .mf-section-heading', imp({ 'border-radius': '0' })],
  ['.mf-plot-preview-label', imp({ 'border-color': v('inner-bc', v('frame-bc')), 'border-radius': v('inner-rad', v('frame-rad')) })],
  ['.gm-var[aria-current=true]', imp({ background: v('row-on-bg'), 'box-shadow': v('row-on-sh', 'none'), 'border-radius': v('row-on-rad', v('btn-rad')) })],
  ['.gm-ifchip', imp({ background: v('chip-bg'), color: v('chip-fg'), 'border-radius': v('chip-rad', '6px') })],
  // tabs keep the page's own border widths (the chosen dock tab's 2px line, the steps' none): a theme colours them
  [SEL.tab, imp({ background: v('tab-bg'), color: v('tab-fg'), 'border-color': v('tab-bc'), 'border-radius': v('tab-rad'), 'box-shadow': v('tab-sh', 'none') })],
  [SEL.tabOn, imp({ background: v('tab-on-bg'), color: v('tab-on-fg'), 'border-color': v('tab-on-bc', v('tab-bc')), 'box-shadow': v('tab-on-sh', 'none') })],
  // the regression steps have no border: the theme's line is a ring, which takes no space
  ['.tl-step', imp({ 'box-shadow': `inset 0 0 0 1px ${v('tab-bc')}, ${v('tab-sh2')}` })],
  ['.tl-step.on', imp({ 'box-shadow': `inset 0 0 0 1px ${v('tab-on-bc', v('tab-bc'))}, ${v('tab-on-sh2')}` })],
  [`:is(${SEL.tab}) :not(.tl-step>b)`, imp({ color: 'inherit' })],
  ['.as-tabs', imp({ 'border-bottom-color': v('tabs-bc', 'transparent') })],
  ['.mf-menu', imp({ background: v('menu-bg'), border: v('menu-bd'), 'border-radius': v('menu-rad'), 'box-shadow': v('menu-sh') })],
  [SEL.menuItem, imp({ color: v('menu-fg'), background: 'transparent' })],
  ['.mf-menu .cs-submenu code', imp({ color: 'inherit', opacity: '.72' })],
  ['.mf-menu :is(.cs-rg,.cs-rg-group,.cs-rg-ms)', imp({ background: 'transparent', 'border-color': v('menu-rule', 'rgba(0,0,0,.12)') })],
  ['.mf-menu details', imp({ 'border-color': v('menu-rule', 'rgba(0,0,0,.12)') })]
];

// optional per-theme properties: applied only when the theme sets them, so the page keeps its own otherwise
const OPTIONAL = [
  // (no capitals or letter-spacing on buttons: they widen a label by up to a third, and a row of options that wraps
  // in a narrow window moves what follows it, the tabs under an analysis among them)
  ['btn-fw', 'font-weight', 'lettered'], ['btn-ts', 'text-shadow', 'button'],
  ['phead-ls', 'letter-spacing', 'headText']
];

// a dark frame needs light text on the variable panel and the data information box (the work area stays light)
const lightText = (fg, muted) => [
  [':is(.mf-col-data>aside,section.mf-data-information) :is(div,span,p,h2,h3,label,dt,dd,strong):not(.gm-badge):not(.gm-badge *)', imp({ color: fg })],
  ['.gm-var div:last-child', imp({ color: muted })],
  ['.gm-badge', imp({ background: 'transparent', color: muted, 'border-color': 'rgba(255,255,255,.28)' })]
];

const ROOT = '#dc-root,body';
// Prefix every selector of a rule. The shared rules use :where(), so they all weigh the same (the id-level :is() plus
// the root attribute) and the later rule wins: button < primary < menu on < pressed, tab < chosen tab. A theme's own
// extra rules use :is() and keep their selectors' weight, so they win over the shared ones. A selector with a
// pseudo-element cannot sit inside :is() / :where().
const scopeSel = (pre, sel, fn) => sel.includes('::') ? sel.split(',').map(s => `${pre} :is(${ROOT}) ${s.trim()}`).join(',') : `${pre} :is(${ROOT}) :${fn}(${sel})`;
// Two id-level :not() on the root raise every scoped rule alike, so the page's own rules that use an id and !important
// lose to the theme, while the theme's rules keep their order among themselves.
const BOOST = ':not(#gm-t1):not(#gm-t2)';
const rule = (pre, sel, decl, fn = 'where') => (sel === 'body' ? `${pre}${BOOST} body` : scopeSel(pre + BOOST, sel, fn)) + `{${decl}}`;
// a theme's own extra rules are written as plain CSS (sel{decl} ...); scope each one
const scopeCss = (pre, css) => css.split('}').map(r => r.trim()).filter(Boolean).map(r => { const i = r.indexOf('{'); return rule(pre, r.slice(0, i).trim(), r.slice(i + 1).trim(), 'is'); }).join('\n');

export function fontFaces(fonts) {
  return fonts.map(f => `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${f.weights.length > 1 ? Math.min(...f.weights) + ' ' + Math.max(...f.weights) : f.weights[0]};font-display:swap;src:url("${f.uuid}") format('woff2');unicode-range:${f.range}}`).join('\n');
}

export const PICKER_CSS = `.mf-theme-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.mf-theme-card{display:flex;align-items:center;gap:8px;min-width:0;height:34px;padding:0 9px;border:1px solid var(--cD2C5AF,#D2C5AF);border-radius:8px;background:var(--cFFFFFF,#FFFFFF);color:var(--c2B271E,#2B271E);font:600 12.5px/1.2 var(--fUI,'Hanken Grotesk',sans-serif);text-align:left;cursor:pointer}
.mf-theme-card:hover{border-color:var(--c194F39,#194F39)}
.mf-theme-card:focus-visible{outline:2px solid var(--c194F39,#194F39);outline-offset:2px}
.mf-theme-card[aria-pressed=true]{border-color:var(--c194F39,#194F39);box-shadow:inset 0 0 0 1px var(--c194F39,#194F39)}
.mf-theme-chips{flex:none;width:34px;height:12px;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.28)}
.mf-theme-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mf-theme-note{font-size:12px;line-height:1.45;color:var(--c5D5648,#5D5648);min-height:35px}
@media (max-width:600px){.mf-theme-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
:root[data-gm-charts="gray"] :is(.cr-cell,.cr-scale){filter:grayscale(1)}`;

// A border thicker than the page's 1px would make buttons, tabs and frames bigger and move what follows them. Draw the
// extra width as a ring (box-shadow) outside a 1px border instead: the look stays, the layout does not change.
const RING = [['btn-bd', 'btn-sh', null], ['pri-bd', 'pri-sh', 'btn-sh'], ['on-bd', 'on-sh', 'btn-sh'], ['sel-bd', 'sel-sh', 'btn-sh'], ['frame-bd', 'frame-sh', null],
  ['tab-bd', 'tab-sh', null], ['tab-on-bd', 'tab-on-sh', 'tab-sh'], ['field-bd', 'field-sh', null], ['menu-bd', 'menu-sh', null], ['bar-bd', 'bar-sh', null]];
export function neutralBorders(vars, base = vars) {
  const out = { ...vars }, gap = out['canvas-solid'] ?? base['canvas-solid'] ?? '#FFFFFF';
  for (const [bd, sh, fb] of RING) {
    const m = String(out[bd] || '').match(/^(\d*\.?\d+)px (solid|double) (.+)$/);
    if (!m || +m[1] <= 1 || /transparent/.test(m[3])) continue;
    const cur = out[sh] ?? base[sh] ?? (fb ? out[fb] ?? base[fb] : undefined);
    // a double rule: the inner line is the border, then a gap and the outer line drawn as rings
    const ring = m[2] === 'double' ? `0 0 0 1px ${bd === 'menu-bd' ? (out['menu-bg'] ?? base['menu-bg']) : gap}, 0 0 0 2px ${m[3]}` : `0 0 0 ${+(m[1] - 1).toFixed(2)}px ${m[3]}`;
    out[bd] = `1px solid ${m[3]}`;
    out[sh] = !cur || cur === 'none' ? ring : `${ring}, ${cur}`;
  }
  const t = String(out['top-bd'] || '').match(/^(\d+)px double (.+)$/);   // the site bar's bottom rule
  if (t && +t[1] >= 3) { out['top-bd'] = `1px solid ${t[2]}`; out['top-sh'] = `0 1px 0 ${gap}, 0 2px 0 ${t[2]}` + (out['top-sh'] && out['top-sh'] !== 'none' ? ', ' + out['top-sh'] : ''); }
  return out;
}

// Tabs, the toolbar and the frame take only the colour of a theme's borders (tab-bc from tab-bd, btn-bc from btn-bd,
// frame-bc from frame-bd and so on; a theme's thicker line is drawn 1px wide where the page has 1px),
// and a theme's tab shadows in a form that can follow the steps' ring in a list (tab-sh2, tab-on-sh2: 'none' cannot be
// listed).
const colourOf = bd => { const m = String(bd).trim().match(/^\S+\s+\S+\s+(.+)$/); return m ? m[1] : 'transparent'; };
const listable = sh => !sh || sh === 'none' ? '0 0 0 0 transparent' : sh;
export function tabVars(vars, page = false) {
  const out = { ...vars }, has = k => vars[k] !== undefined;
  for (const k of ['tab', 'tab-on', 'btn', 'on', 'pri', 'sel', 'bar', 'top', 'row', 'frame', 'phead', 'inner', 'field']) if (has(k + '-bd')) out[k + '-bc'] = colourOf(vars[k + '-bd']);
  if (has('tabs-line')) out['tabs-bc'] = colourOf(vars['tabs-line']);
  if (!page || has('tab-sh')) out['tab-sh2'] = listable(vars['tab-sh']);
  if (!page || has('tab-on-sh')) out['tab-on-sh2'] = listable(vars['tab-on-sh']);
  return out;
}
// a theme's variables as the stylesheet writes them
export const finalVars = t => tabVars(neutralBorders(t.vars));

export function themeCss(themes, fonts) {
  themes = themes.map(t => ({ ...t, vars: finalVars(t), pageVars: t.pageVars && tabVars(neutralBorders(t.pageVars, t.vars), true) }));
  const out = ['/* GM26 shell themes (build .140): generated by calculator/tools/themes/build-themes.mjs from src/themes/themes.mjs and',
    '   src/themes/skeleton.mjs. Do not edit; edit those files and run the generator. */', fontFaces(fonts), PICKER_CSS];
  const ALL = ':root[data-gm-theme]';
  for (const [sel, decl] of SKELETON) out.push(rule(ALL, sel, decl));
  // rules only some themes use: one rule each, listing those themes; the value comes from each theme's own variable
  const some = (pick, sel, decl, attr = '') => { const ids = themes.filter(pick).map(t => `[data-gm-theme="${t.id}"]`); if (ids.length) out.push(rule(`:root:is(${ids.join(',')})${attr}`, sel, decl)); };
  for (const [k, prop, where] of OPTIONAL) some(t => t.vars[k] !== undefined, SEL[where], `${prop}:var(--sh-${k})!important`);
  some(t => t.vars['brand-accent'], '.mf-brand span', 'color:var(--sh-brand-accent)!important');
  some(t => t.font, SEL.type, `font-family:var(--sh-font),system-ui,-apple-system,'Segoe UI',sans-serif!important`, '[data-gm-tfont]');
  some(t => t.lit, 'main.mf-main', imp({ background: 'var(--sh-page)', 'border-radius': '14px' }));
  for (const [sel, decl] of lightText('var(--sh-text-fg)', 'var(--sh-text-muted)')) some(t => t.text, sel, decl);
  for (const t of themes) {
    const pre = `:root[data-gm-theme="${t.id}"]`;
    const vars = Object.entries(t.vars).map(([k, x]) => `--sh-${k}:${x}`);
    if (t.font) vars.push(`--sh-font:'${t.font}'`);
    if (t.lit) vars.push(`--sh-page:${t.page}`);
    if (t.text) vars.push(`--sh-text-fg:${t.text[0]}`, `--sh-text-muted:${t.text[1]}`);
    out.push(`/* ${t.name} */`, `${pre}{${vars.join(';')}}`);
    if (t.lit && t.pageVars && Object.keys(t.pageVars).length) out.push(rule(pre, SEL.lit, Object.entries(t.pageVars).map(([k, x]) => `--sh-${k}:${x}`).join(';')));
    if (t.extra) out.push(scopeCss(pre, t.extra));
  }
  return out.join('\n') + '\n';
}

// what the Settings picker needs: Original first, then the modern designs, then the ones in GM26's own colours
export function pickerData(themes) {
  const ORIGINAL = { id: 'original', name: 'Original', group: 'original', tag: 'The calculator as it has always looked: cream, sendero green and burnt orange.', palette: ['#F5F4EC', '#1C4A3D', '#E9EEE1', '#A94426', '#FFFEFA'] };
  return [ORIGINAL, ...themes].map(t => ({ id: t.id, name: t.name, group: t.group, tag: t.tag, palette: t.palette, font: !!t.font, ...(t.pal ? { pal: t.pal } : {}), ...(t.charts ? { charts: t.charts } : {}) }));
}
