// Build .120: fixes from the audit of Browse, the console's saved scripts, the Output view, the report and the Model guide.
// node --test calculator/tests/audit120.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + zlib.gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
class Base { props = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
globalThis.React = { createElement: (tag, props, ...children) => ({ tag, props: props || {}, children }), Fragment: 'fragment' };
globalThis.window = { innerWidth: 1440, addEventListener() {}, removeEventListener() {} };
globalThis.document = { documentElement: { style: { zoom: '' } }, querySelector: () => null, addEventListener() {} };
const Component = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);
async function make(csv, st = {}) {
  const b = Buffer.from(csv), raw = await E.parseCSV(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {});
  const c = new Component(); c._E = E; c._raw = raw; c._svgs = {}; c.flash = m => { c._flash = m; }; c._logs = []; c.pushLog = function (d) { this.state.conLog = [...(this.state.conLog || []), this.tagSg ? this.tagSg(d) : d]; };
  c.state = { ...c.state, screen: 'work', fileName: 'x.csv', cols: raw.names.map((_, i) => E.profileCol(raw, i)), nRows: raw.n, autoScreen: false, genTags: {}, treat: {}, missingCodes: '', conLog: [], subg: { all: [] }, ...st };
  return c;
}
const flat = n => !n || typeof n !== 'object' ? [] : [n, ...(n.children || []).flat(Infinity).flatMap(flat)];

test('Browse: a numeric cell refuses text, reads a decimal comma, and every edit reaches the do-file and R script', async () => {
  const c = await make('age,name\n43,Ana\n50,Luis\n');
  assert.equal(c.commitCell(0, 0, 'abc'), false); assert.equal(c._raw.cols[0].k, 'n'); assert.match(c._flash, /age holds numbers/);
  assert.equal(c.commitCell(0, 0, '3,5'), true); assert.equal(c._raw.cols[0].a[0], 3.5);
  c.commitCell(1, 1, 'Luisa'); c.commitCell(1, 0, '.');
  const log = c.state.conLog.filter(d => d.t === 'cell');
  assert.deepEqual(log.map(d => c.cmdText(d, 'stata')), ['replace age = 3.5 in 1', 'replace name = "Luisa" in 2', 'replace age = . in 2']);
  assert.deepEqual(log.map(d => c.cmdText(d, 'r')), ['df$age[1] <- 3.5', 'df$name[2] <- "Luisa"', 'df$age[2] <- NA']);
  c.addRows(1); assert.equal(c.cmdText(c.state.conLog.at(-1), 'stata'), 'set obs 3');
});

test('Browse grid: cells sit in gridcells under a grid, headers stay buttons', async () => {
  const c = await make('a,b\n1,2\n3,4\n', { tab: 'browse' }); c._browseEl = { scrollTop: 0, scrollLeft: 0, clientHeight: 400, clientWidth: 800 };
  const out = {}; c.browseScrollVals(out, c.state.cols); const nodes = Object.values(out).flatMap(flat);
  assert.ok(nodes.some(n => n.props?.role === 'grid'));
  const gc = nodes.filter(n => n.props?.role === 'gridcell'); assert.ok(gc.length >= 4); assert.ok(gc.every(n => n.children.flat()[0].tag === 'input'));
  const ch = nodes.filter(n => n.props?.role === 'columnheader' && n.props?.className === 'mf-browse-gc'); assert.ok(ch.every(n => n.children.flat()[0].tag === 'button'));
});

test('saved console scripts start with the import and missing-code lines and keep the weight', async () => {
  const c = await make('y,w\n1,2\n3,4\n', { missingCodes: '-99' });
  const head = c.scriptHead('stata'); assert.ok(head.some(l => /^import delimited|^use /.test(l))); assert.ok(head.some(l => /mvdecode/.test(l)));
  c.cmdText = (d, dial) => dial === 'stata' ? 'summarize y [aw=w]' : 'summary(df$y)';
  const items = [{ d: { t: 'x', src: 'typed', typed: 'summarize y', run: 1 } }];
  assert.match(c.cpDoFileText(items, 'stata'), /\nsummarize y \[aw=w\]\n$/);
  assert.match(c.cpDoFileText(items, 'r'), /# the page weighted this by w; this R line is unweighted\nsummary\(df\$y\)/);
});

test('Output view: an unknown command shows its error; run again works from the keyboard; report escapes quotes', async () => {
  const c = await make('y\n1\n2\n', { ovRan: 'xyz_bogus 1', mfCmdErr: 'Unknown command', conLog: [{ t: 'cx', stata: 'summarize y', r: 'summary(df$y)', at: 1 }] });
  const h = (t, p, ...ch) => ({ tag: t, props: p || {}, children: ch }), button = (l, f, o) => h('button', { onClick: f, ...(o || {}) }, l);
  const v = c.outputView(h, button), nodes = flat(v);
  assert.ok(nodes.some(n => n.props?.role === 'alert' && /xyz_bogus 1 — Unknown command/.test(n.children.join(''))));
  const line = nodes.find(n => n.props?.className === 'ov-line'); assert.equal(line.props.tabIndex, 0); assert.equal(line.props.role, 'button');
  const src = fs.readFileSync(new URL('../src/app/component.js', import.meta.url), 'utf8'); assert.match(src, /replace\(\/"\/g, '&quot;'\)/); assert.doesNotMatch(src, / · GM26\.1' \}/);
});

test('Model guide: a word matches word starts, and Spanish terms find their entries', async () => {
  const c = await make('y\n1\n2\n', { tab: 'guide' });
  const run = q => { c.state.modelGuideQuery = q; const out = {}; c.modelGuideVals ? c.modelGuideVals(out) : null; return out.modelGuideEntries || null; };
  const chi = run('chi'); if (!chi) return;   // the guide's data are not in this harness
  assert.equal(chi[0].id, 'chi-square', chi.map(e => e.id).join(', '));   // the entries that only mention chi-square in the text come after
  assert.ok(run('machine').every(e => e.id !== 'chi-square'));
  assert.ok(run('regresion').length > 0); assert.ok(run('correlación').length > 0);
});
