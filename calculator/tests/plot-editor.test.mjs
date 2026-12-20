// The Plots pane's editor (build .144), on the shipped bundle: node --test calculator/tests/plot-editor.test.mjs
// Small made-up SVGs written like the page's two kinds of plot (a Charts page chart with a title, subtitle, axis titles
// and note; a model's plot with only axis titles), then: which text is which, the colours that draw the data and the
// background; every edit applied to the SVG (and the plot growing for an added title or note); Undo, typing as one step,
// Reset; and the edits written as Stata options and R lines. The R lines are also run in R by hand (see PLOTS.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
const code = template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
class Base { props = {}; state = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
globalThis.React = { createElement: (tag, props, ...children) => ({ tag, props: props || {}, children }), Fragment: 'fragment' };
globalThis.window = { innerWidth: 1440 };
globalThis.document = { documentElement: { style: { zoom: '' } } };
const Component = new Function('DCLogic', code + ';return Component')(Base);
const C = () => { const c = new Component(); c.state = { ...(c.state || {}), dialect: 'stata' }; return c; };

// a Charts page chart: background rect, title, subtitle, three bars in three colours, ticks, axis titles, a note
const CHART = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" role="img" aria-label="Mean of y by grp"><title>Mean of y by grp</title><desc/>'
  + '<rect width="800" height="450" fill="#FFFFFF"/>'
  + '<text x="24.0" y="34.1" font-family="\'Hanken Grotesk\', Arial, Helvetica, sans-serif" font-size="20.1" font-weight="800" fill="#1A1711">Mean of y by grp</text>'
  + '<text x="24.0" y="56.5" font-size="14.3" fill="#5D5648">n = 120 &amp; more</text>'
  + '<line x1="70" x2="780" y1="380" y2="380" stroke="#B9AF9C"/>'
  + '<rect x="100" y="200" width="80" height="180" fill="#2E7D58"/><rect x="300" y="150" width="80" height="230" fill="#E5912A"/><rect x="500" y="120" width="80" height="260" style="fill: #357F93; stroke: #357f93"/>'
  + '<text x="62" y="384" font-family="\'Space Mono\', monospace" font-size="12.7" text-anchor="end" fill="#5D5648">0</text><text x="62" y="284" font-size="12.7" text-anchor="end" fill="#5D5648">2.5</text>'
  + '<text x="140" y="398" font-size="13.3" text-anchor="middle" fill="#1A1711">A</text><text x="340" y="398" font-size="13.3" text-anchor="middle" fill="#1A1711">B</text><text x="540" y="398" font-size="13.3" text-anchor="middle" fill="#1A1711">C</text>'
  + '<text x="29.3" y="216" font-size="13.3" text-anchor="middle" transform="rotate(-90 29.3 216)" fill="#5D5648">Mean of y</text>'
  + '<text x="420" y="420" font-size="13.3" text-anchor="middle" fill="#5D5648">grp</text>'
  + '<text x="24.0" y="440" font-size="12.2" fill="#6B6455">made-up · n = 120</text></svg>';
// a model's plot: no title, a plot area, points in a strong colour, a red reference line, axis titles, no note
const MODEL = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" width="100%" role="img" aria-label="Fitted values against Residuals">'
  + '<rect x="62" y="14" width="562" height="246" fill="#FBFAF6" stroke="#D9D3C4"/>'
  + '<line x1="62" x2="624" y1="137" y2="137" stroke="#B0342C" stroke-dasharray="5 4"/>'
  + '<circle cx="100" cy="100" r="3" fill="#194F39"/><circle cx="200" cy="150" r="3" fill="#194F39"/><circle cx="300" cy="120" r="3.8" fill="#A8521A"/><text x="306" y="116" font-size="11" fill="#934425">7</text>'
  + '<text x="65" y="275" text-anchor="middle" font-size="10.5" fill="#6B6455">0</text><text x="303" y="275" text-anchor="middle" font-size="10.5" fill="#6B6455">5</text>'
  + '<text x="343" y="294" text-anchor="middle" font-size="11.5" fill="#2B271E">Fitted values</text>'
  + '<text x="13" y="137" text-anchor="middle" font-size="11.5" fill="#2B271E" transform="rotate(-90 13 137)">Residuals</text></svg>';
const plot = (xml, cmdS, cmdR, extra) => Object.assign({ id: '1:k', key: 'k', name: 'Mean of y by grp', title: 'Mean of y by grp', xml, w: 800, h: 450, cmd: cmdS, cmdS, cmdR }, extra || {});

test('which text is the title, subtitle, axis titles and note; the data colours; the background', () => {
  const c = C(), pe = c.peParse(CHART), s = r => pe.roles[r].map(i => pe.texts[i].s);
  assert.deepEqual([s('title'), s('subtitle'), s('xtitle'), s('ytitle'), s('note')], [['Mean of y by grp'], ['n = 120 & more'], ['grp'], ['Mean of y'], ['made-up · n = 120']]);
  assert.deepEqual(pe.labels.map(l => l.s), ['A', 'B', 'C'], 'the other words (not the numbers) can be relabelled');
  assert.deepEqual(pe.colors.map(e => e.c), ['#2E7D58', '#E5912A', '#357F93'], 'strong colours on shapes, in order; greys, axes and the style="" colour are read; text colours are not listed');
  assert.deepEqual(pe.bg, { kind: 'rect', idx: 0, fill: '#FFFFFF', full: true });
  const pm = c.peParse(MODEL), sm = r => pm.roles[r].map(i => pm.texts[i].s);
  assert.deepEqual([sm('title'), sm('subtitle'), sm('xtitle'), sm('ytitle'), sm('note')], [[], [], ['Fitted values'], ['Residuals'], []]);
  assert.deepEqual(pm.colors.map(e => e.c), ['#B0342C', '#194F39', '#A8521A']);
  assert.deepEqual(pm.tcolors, ['#934425'], 'a strong colour only words use is kept aside (Greys greys it)');
  assert.equal(pm.bg.kind, '', 'the plot area is not the background');
});

test('the edits reach the SVG: words, colours, background, letters, text size', () => {
  const c = C(), pe = c.peParse(CHART);
  const ed = c.peClean({ text: { title: 'A <new> "title" & more', note: '' }, lab: { B: 'Group B' }, col: { '#2E7D58': '#0072B2', '#357F93': '#d55e00' }, bg: '#f2f2f2', font: 'serif', scale: 1.2 }, pe);
  const r = c.peApply(CHART, ed, pe), x = r.xml;
  assert.match(x, />A &lt;new&gt; "title" &amp; more<\/text>/); assert.match(x, /<title>A &lt;new&gt; "title" &amp; more<\/title>/); assert.match(x, /aria-label="A &lt;new&gt; &quot;title&quot; &amp; more"/);
  assert.doesNotMatch(x, /made-up · n = 120/, 'an emptied note is taken out'); assert.match(x, />Group B</); assert.match(x, />A</);
  assert.match(x, /fill="#0072B2"/); assert.match(x, /fill: #D55E00; stroke: #D55E00/, 'colours inside style="" too, whatever their case'); assert.match(x, /fill="#E5912A"/);
  assert.match(x, /<rect width="800" height="450" fill="#F2F2F2"\/>/); assert.doesNotMatch(x, /data-pe="bg"/, 'a full background rect is recoloured, not covered');
  assert.equal((x.match(/font-family="Georgia, 'Times New Roman', Times, serif"/g) || []).length, 10, 'every text left (9) and the svg get the font'); assert.match(x, /data-pef="1"/);
  assert.match(x, /font-size="24\.12"/, 'text 20% larger'); assert.deepEqual([r.w, r.h], [800, 450]);
  // the same edits again give the same SVG (they always start from the plot as it was made)
  assert.equal(c.peApply(CHART, ed, pe).xml, x);
});

test('a title, subtitle and note the plot lacks are added, and the plot grows', () => {
  const c = C(), pe = c.peParse(MODEL), ed = c.peClean({ text: { title: 'Residuals & fitted', subtitle: 'OLS', note: 'Made-up data', xtitle: 'Fitted' }, bg: 'none' }, pe);
  const r = c.peApply(MODEL, ed, pe);
  assert.ok(r.h > 300); assert.match(r.xml, new RegExp('viewBox="0 0 640 ' + r.h + '"'));
  assert.match(r.xml, /<g transform="translate\(0 [\d.]+\)">/, 'the plot moves down under the new title');
  assert.match(r.xml, /data-pe="title">Residuals &amp; fitted<\/text>/); assert.match(r.xml, /data-pe="subtitle">OLS</); assert.match(r.xml, /data-pe="note">Made-up data</);
  assert.match(r.xml, />Fitted<\/text>/); assert.doesNotMatch(r.xml, /data-pe="bg"/, 'no background: none is drawn');
  // an x-axis title the plot does not have is not kept as an edit
  const pc = c.peParse(CHART.replace(/<text x="420"[^]*?grp<\/text>/, '')), e2 = c.peClean({ text: { xtitle: 'x' } }, pc);
  assert.deepEqual(e2, {});
  // an added background covers the strip a new title adds
  const r2 = c.peApply(CHART, c.peClean({ text: { subtitle: 'New subtitle' } }, c.peParse(CHART)));
  assert.equal(r2.h, 450, 'a subtitle that replaces one adds no room');
  const noSub = CHART.replace(/<text x="24.0" y="56.5"[^]*?<\/text>/, ''), r3 = c.peApply(noSub, c.peClean({ text: { subtitle: 'Added' } }, c.peParse(noSub)));
  assert.ok(r3.h > 450); assert.match(r3.xml, /data-pe="bg"/, 'the new strip gets the background');
  assert.match(r3.xml, /<text x="24.0" y="(-?[\d.]+)"[^>]*>Mean of y by grp/); assert.ok(+r3.xml.match(/<text x="24.0" y="(-?[\d.]+)"[^>]*>Mean of y by grp/)[1] < 34.1, 'the title is moved up by as much as the plot moves down, so it stays put');
});

test('Undo (typing is one step), Reset, Undo after Reset, palettes', () => {
  const c = C(), p = plot(CHART, 'graph bar (mean) y, over(grp)', 'ggplot(df, aes(grp, y)) + geom_col()');
  for (const s of ['N', 'Ne', 'New']) c.peSet(p, 'text.title', s, true);
  assert.equal(p.edU.length, 1); assert.equal(p.ed.text.title, 'New'); assert.ok(p.xml0 && p.xml !== p.xml0);
  c.peSet(p, 'pal', 'okabe'); assert.deepEqual(p.ed.col, { '#2E7D58': '#0072B2', '#E5912A': '#D55E00', '#357F93': '#009E73' }); assert.equal(p.ed.pal, 'okabe');
  c.peSet(p, 'col.#E5912A', '#123456', true); assert.equal(p.ed.pal, undefined, 'one colour changed: no palette is pressed'); assert.equal(p.ed.col['#E5912A'], '#123456');
  c.peUndo(p); assert.equal(p.ed.pal, 'okabe'); c.peUndo(p); assert.equal(p.ed.col, undefined); c.peUndo(p); assert.deepEqual(p.ed, {}); assert.equal(p.xml, CHART);
  c.peSet(p, 'font', 'mono'); c.peSet(p, 'scale', 1.1, true); c.peSet(p, 'scale', 1.2, true); assert.equal(p.ed.scale, 1.2); assert.equal(p.edU.length, 2);
  c.peReset(p); assert.deepEqual(p.ed, {}); assert.equal(p.xml, CHART); c.peUndo(p); assert.equal(p.ed.font, 'mono'); assert.equal(p.ed.scale, 1.2);
  c.peSet(p, 'pal', 'grey'); const pm = plot(MODEL, 'rvfplot', ''); c.peSet(pm, 'pal', 'grey'); assert.equal(pm.ed.col['#934425'], '#333333', 'Greys greys the words in a strong colour too');
  const vir = c.pePalette('viridis', 3); assert.equal(vir.length, 3); assert.equal(vir[0], '#440154'); assert.equal(c.pePalette('viridis', 1)[0], '#21918C');
  assert.equal(c.pePalette('grey', 2).join(), '#212121,#B3B3B3'); assert.equal(c.pePalette('okabe', 9)[8], '#0072B2');
  assert.equal(c.plotPngScale({ w: 800, ed: { size: 6.5 } }), 6.5 * 300 / 800); assert.equal(c.plotPngScale({ w: 800 }), 2);
});

test('an empty <text/> keeps the texts after it in step; maps and heat maps get no palettes', () => {
  const c = C(), x = '<svg viewBox="0 0 100 100"><text x="1" y="5"/><text x="10" y="95" font-size="10">note</text><text x="50" y="90" text-anchor="middle" font-size="11">xt</text></svg>', pe = c.peParse(x);
  assert.deepEqual(pe.texts.map(t => t.s), ['', 'note', 'xt']); assert.deepEqual([pe.roles.note, pe.roles.xtitle], [[1], [2]]);
  assert.equal(c.peApply(x, c.peClean({ text: { note: 'N2', xtitle: 'X2' } }, pe), pe).xml, '<svg viewBox="0 0 100 100"><text x="1" y="5"/><text x="10" y="95" font-size="10">N2</text><text x="50" y="90" text-anchor="middle" font-size="11">X2</text></svg>');
  assert.equal(c.peScale({ key: 'cb-map' }, c.peParse(CHART)), true); assert.equal(c.peScale({ key: 'cb-bar-0' }, c.peParse(CHART)), false);
  const many = '<svg viewBox="0 0 100 100">' + ['#C0392B', '#2980B9', '#27AE60', '#8E44AD', '#D35400', '#16A085', '#1F77B4', '#F39C12', '#FF7F0E', '#E74C3C'].map((f, i) => '<rect x="' + i + '" y="1" width="1" height="1" fill="' + f + '"/>').join('') + '</svg>';
  assert.equal(c.peScale({ key: 'x' }, c.peParse(many)), true, 'more than 8 colours read as a scale');
});

test('Stata: the edits become options of the graph command', () => {
  const c = C(), p = plot(CHART, 'preserve\ngraph bar (mean) y, over(grp) title("Old")   // a comment\nrestore', '');
  c.peSet(p, 'text.title', 'He said "no"', true); c.peSet(p, 'text.ytitle', 'Mean', true); c.peSet(p, 'pal', 'okabe'); c.peSet(p, 'bg', '#FFFFFF'); c.peSet(p, 'font', 'serif'); c.peSet(p, 'scale', 1.25, true); c.peSet(p, 'size', 5); c.peSet(p, 'lab.A', 'Group A', true);
  assert.equal(c.plotCmdOf(p, 'stata'), ['preserve', 'graph set window fontface "Georgia"',
    'graph bar (mean) y, over(grp) title(`"He said "no""\') ytitle("Mean") bar(1, color("0 114 178")) bar(2, color("213 94 0")) bar(3, color("0 158 115")) graphregion(color("255 255 255")) plotregion(color("255 255 255")) scale(1.25) xsize(5) ysize(2.81)   // a comment',
    'graph export "Mean_of_y_by_grp.png", width(1500) replace',
    '* on the plot, "A" reads "Group A": in Stata, change its value label (label define …, modify) or use relabel()', 'restore'].join('\n'));
  const tw = plot(CHART, 'twoway (scatter y x1) (lfit y x1, lpattern(dash)) if grp == "A, B", by(g, note(""))', '');
  c.peSet(tw, 'col.#2E7D58', '#000000', false); c.peSet(tw, 'col.#E5912A', '#FF0000', false); c.peSet(tw, 'text.note', 'Source', true);
  assert.equal(c.plotCmdOf(tw, 'stata'), 'twoway (scatter y x1, mcolor("0 0 0")) (lfit y x1, lpattern(dash) lcolor("255 0 0")) if grp == "A, B", by(g, note("")) note("Source")', 'inside the parentheses; note() inside by() stays');
  const box = plot(CHART, 'graph box y, over(grp)', ''); c.peSet(box, 'col.#357F93', '#000000', false);
  assert.equal(c.plotCmdOf(box, 'stata'), 'graph box y, over(grp) box(3, color("0 0 0")) marker(3, mcolor("0 0 0"))');
  const pie = plot(CHART, 'graph pie, over(grp)', ''); c.peSet(pie, 'col.#2E7D58', '#000000', false); assert.equal(c.plotCmdOf(pie, 'stata'), 'graph pie, over(grp) pie(1, color("0 0 0"))');
  const mg = plot(CHART, 'regress y i.grp\nmargins grp\nmarginsplot', ''); c.peSet(mg, 'col.#2E7D58', '#000000', false);
  assert.equal(c.plotCmdOf(mg, 'stata').split('\n').pop(), 'marginsplot, plot1opts(mcolor("0 0 0") lcolor("0 0 0")) ci1opts(lcolor("0 0 0"))');
  const km = plot(CHART, 'stset dur, failure(ev)\nsts graph, by(grp)', ''); c.peSet(km, 'pal', 'grey');
  assert.match(c.plotCmdOf(km, 'stata'), /sts graph, by\(grp\) plot1opts\(lcolor\("33 33 33"\)\) plot2opts\(lcolor\("106 106 106"\)\) plot3opts\(lcolor\("179 179 179"\)\)$/);
  const rv = plot(MODEL, 'regress y x1\nrvfplot', ''); c.peSet(rv, 'text.title', 'R', true); c.peSet(rv, 'col.#194F39', '#000000', false); c.peSet(rv, 'col.#A8521A', '#FF0000', false);
  assert.equal(c.plotCmdOf(rv, 'stata'), 'regress y x1\nrvfplot, title("R") mcolor("0 0 0")\n* colour 3 on the plot: "255 0 0" (it was "168 82 26")', 'rvfplot: mcolor() follows the colour of the points (colour 2 here; colour 1 is the reference line); marked points have no option');
  const none = plot(MODEL, 'regress y x1', ''); c.peSet(none, 'text.title', 'T', true); c.peSet(none, 'font', 'arial');
  assert.equal(c.plotCmdOf(none, 'stata'), 'regress y x1\n* the Plots pane edits, as options of the Stata graph command that draws this plot:\n*   title("T")\n* graph set window fontface "Arial"');
  assert.equal(c.plotCmdOf(plot(CHART, 'histogram y', ''), 'stata'), 'histogram y', 'no edits: the command as it was');
});

test('R: ggplot2 gets labs(), theme(), its colours and ggsave(); base graphics get their arguments and par()', () => {
  const c = C(), gg = plot(CHART, '', 'library(ggplot2)\nggplot(df, aes(grp, y)) + geom_col(fill = "#2e7d58")');
  c.peSet(gg, 'text.title', 'He said "no"', true); c.peSet(gg, 'text.subtitle', '', true); c.peSet(gg, 'col.#2E7D58', '#0072B2', false); c.peSet(gg, 'font', 'mono'); c.peSet(gg, 'scale', 0.9, true); c.peSet(gg, 'bg', 'none'); c.peSet(gg, 'size', 3.5);
  assert.equal(c.plotCmdOf(gg, 'r'), 'library(ggplot2)\nggplot(df, aes(grp, y)) + geom_col(fill = "#0072B2") +\n  labs(title = "He said \\"no\\"", subtitle = NULL) +\n  theme(text = element_text(family = "mono", size = 9.9), plot.background = element_rect(fill = "transparent", colour = NA))\nggsave("Mean_of_y_by_grp.png", width = 3.5, height = 1.97, units = "in", dpi = 300)', 'the code’s own colour changes');
  const fillMap = plot(CHART, '', 'ggplot(df, aes("", fill = grp)) + geom_bar(width = 1) + coord_polar("y")'); c.peSet(fillMap, 'col.#E5912A', '#000000', false);
  assert.equal(c.plotCmdOf(fillMap, 'r'), 'ggplot(df, aes("", fill = grp)) + geom_bar(width = 1) + coord_polar("y") +\n  scale_fill_manual(values = c("#2E7D58", "#000000", "#357F93"))');
  const geoms = plot(MODEL, '', 'ggplot(df, aes(x1, y)) +\n  geom_hline(yintercept = 0) +\n  geom_point()'); c.peSet(geoms, 'pal', 'okabe');
  assert.equal(c.plotCmdOf(geoms, 'r'), 'ggplot(df, aes(x1, y)) +\n  geom_hline(colour = "#0072B2", yintercept = 0) +\n  geom_point(colour = "#D55E00")\n# colour 3 on the plot: "#009E73" (it was "#A8521A")', 'over several lines; each geom gets its colour; an empty geom_point() stays valid');
  const box = plot(CHART, '', 'ggplot(df, aes(grp, y)) + geom_boxplot()'); c.peSet(box, 'pal', 'grey');
  assert.equal(c.plotCmdOf(box, 'r'), 'ggplot(df, aes(grp, y)) + geom_boxplot(fill = c("#212121", "#6A6A6A", "#B3B3B3"))', 'boxes with a colour each get them all');
  const base = plot(CHART, '', 'boxplot(y ~ grp, data = df)'); c.peSet(base, 'text.title', 'T', true); c.peSet(base, 'text.note', 'N', true); c.peSet(base, 'pal', 'okabe'); c.peSet(base, 'font', 'serif'); c.peSet(base, 'size', 5);
  assert.equal(c.plotCmdOf(base, 'r'), 'png("Mean_of_y_by_grp.png", width = 5, height = 2.81, units = "in", res = 300)\nop <- par(family = "serif")\nboxplot(y ~ grp, data = df, main = "T", col = c("#0072B2", "#D55E00", "#009E73"))\nmtext("N", side = 1, line = 4, adj = 0, cex = 0.8)\npar(op)\ndev.off()');
  const km = plot(MODEL, '', 'library(survival)\nplot(survfit(Surv(dur, ev) ~ grp, data = df))'); c.peSet(km, 'pal', 'okabe');
  assert.match(c.plotCmdOf(km, 'r'), /plot\(survfit\(Surv\(dur, ev\) ~ grp, data = df\), col = c\("#0072B2", "#D55E00", "#009E73"\)\)$/, 'one colour per curve');
  const none = plot(MODEL, '', 'fit <- lm(y ~ x1, data = df)'); c.peSet(none, 'text.title', 'T', true);
  assert.equal(c.plotCmdOf(none, 'r'), 'fit <- lm(y ~ x1, data = df)\n# the Plots pane edits, written for a ggplot2 plot p:\n# p + labs(title = "T")');
});
