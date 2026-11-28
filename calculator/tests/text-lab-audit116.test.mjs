// Build .116: fixes from the Text analysis audit (R parity, the LIWC import, the browser sweep).
// node --test calculator/tests/text-lab-audit116.test.mjs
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
globalThis.window = { innerWidth: 1440 };
globalThis.document = { documentElement: { style: { zoom: '' } } };
const Component = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);
const buf = s => { const b = Buffer.from(s); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const tick = () => new Promise(r => setTimeout(r, 0));
const text = n => n == null ? '' : typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(text).join(' ') : text(n.children);
const find = (n, pred, out = []) => { if (!n || typeof n !== 'object') return out; if (Array.isArray(n)) { n.forEach(x => find(x, pred, out)); return out; } if (pred(n)) out.push(n); find(n.children, pred, out); return out; };
async function make(csv) {
  const raw = await E.parseCSV(buf(csv), () => {}), c = new Component(); c._E = E; c._raw = raw; c._engineP = Promise.resolve(E); c._svgs = {};
  c.state = { ...c.state, screen: 'work', tab: 'text', fileName: 'x.csv', cols: raw.names.map((_, i) => E.profileCol(raw, i)), nRows: raw.n, autoScreen: false, genTags: {}, treat: {} };
  c.pushLog = () => {}; c.flash = t => { c.message = t; };
  return c;
}
// two parties, labels for Classify, several sentences per row, one blank row and one row with no words ("$500")
const A = ['La economía crece. El empleo mejora y el salario sube.', 'Más inversión en salud. Buenos hospitales para todos.', 'Un buen avance en la economía.'];
const B = ['La crisis de seguridad sigue. La violencia crece en el norte.', 'Corrupción y mala gestión. La crisis no termina.', 'Seguridad para las familias.'];
const csvRows = [['texto', 'partido', 'tema']];
for (let i = 0; i < 90; i++) { const a = i % 2 === 0, t = (a ? A : B)[i % 3]; csvRows.push([i === 5 ? '' : i === 9 ? '$500' : t, a ? 'A' : 'B', i % 7 === 0 ? '' : a ? 'economia' : 'seguridad']); }
const csv = csvRows.map(r => r.map(x => /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x).join(',')).join('\n');

test('LIWC .dic: "word<TAB>ids", "word ids" and a multi-word entry import as quanteda reads them', async () => {
  const c = await make('id,text\n1,hola\n'); let cats = null; c.tlSet = f => { cats = (typeof f === 'function' ? f({ dict: [] }) : f).dict; };
  c.tlImportDict('%\n1\tposemo\n2\tnegemo\n3\tanger\n%\nabandon*\t2\nabuse*\t2\t3\naccept\t1\nkind of\t1\nhate\t2 3\ngood\t1\n', 'liwc.dic');
  const by = Object.fromEntries(cats.map(k => [k.name, k.keys]));
  assert.deepEqual(by, { negemo: 'abandon*, abuse*, hate', anger: 'abuse*, hate', posemo: 'accept, "kind of", good' });
});

test('patterns: " -word" after a space starts an excluded item; quotes keep a phrase whole', () => {
  const src = q => E.tlParsePatterns(q).map(p => p.src);
  assert.deepEqual(src('crisis -crisis económica'), ['crisis', '-crisis económica']);
  assert.deepEqual(src('a -b -c, d'), ['a', '-b', '-c', 'd']);
  assert.deepEqual(src('"a -b", anti-war, well - known'), ['a -b', 'anti-war', 'well - known']);
});

test('stopword languages: an empty list means none, not the detected language', async () => {
  const c = await make(csv); c.state.tl = { v: 'texto' }; c.tlRender(); await tick(); c.tlRender();
  const T = c.tlS(), C = c.tlCorpus(T);
  assert.deepEqual(c.tlLangs({ ...T, rec: { ...T.rec, langs: [] } }, C), []);
  assert.deepEqual(c.tlLangs({ ...T, rec: { ...T.rec, langs: null } }, C), ['es']);
});

test('word cloud bands: asking for n bands gives n when the counts allow it', async () => {
  const c = await make(csv);
  const vals = [120, 90, 64, 40, 33, 21, 18, 12, 9, 7, 5, 4, 3, 3, 2, 2, 2, 1, 1, 1];
  for (let n = 2; n <= 7; n++) assert.equal(c.tlAutoBands(vals, 'count', n, 'classic').length, n, n + ' bands');
});

test('reading ease only for English (Flesch) and Spanish (Fernández-Huerta)', () => {
  const texts = ['Le chat dort sur le tapis. Il fait beau.'], C = E.tlTokenize(texts);
  assert.ok(Number.isNaN(E.tlTextStats(C, texts, { lang: 'fr' }).read[0]));
  assert.ok(Number.isFinite(E.tlTextStats(C, texts, { lang: 'es' }).read[0]));
});

test('sentence mode: saved counts add up to the same row totals as row mode; the R code splits as the page', async () => {
  const totals = {};
  for (const unit of ['row', 'sentence']) {
    const c = await make(csv);
    c.state.tl = { v: 'texto', by: 'partido', unit, dict: [{ name: 'economía', keys: 'econom*, empleo*', off: [] }], save: { count: true, any: true, p100: false, share: false, nwords: true, nkept: true, topic: false, shares: false, sent: false, nb: false, rows: 'all', prefix: 'd_' } };
    for (let i = 0; i < 3; i++) { c.tlRender(); await tick(); }
    const T = c.tlS(), C = c.tlCorpus(T), FT = c.tlFT(T, C), ctx = { T, C, FT, mask: null }; ctx.cnt = c.tlCounts(FT, C, null);
    const plan = c.tlSavePlan(ctx); assert.deepEqual(plan.problems, []);
    totals[unit] = Object.fromEntries(plan.vars.map(v => [v.name, Array.from(v.a)]));
    assert.ok(plan.vars.every(v => Number.isNaN(v.a[5])), unit + ': the blank row is missing');
    if (unit === 'sentence') {
      const r = c.tlSaveR(ctx, plan);
      assert.match(r, /row <- rep\(seq_len\(nrow\(df\)\), lengths\(sp\)\)/);
      assert.match(r, /rows\$d_economia <- per_row\(/);
      assert.match(r, /rows\$d_economia_any <- as\.integer\(per_row\(/, 'any mention per row, not per sentence');
    }
  }
  for (const k of Object.keys(totals.row)) assert.deepEqual(totals.sentence[k], totals.row[k], k);
});

test('Classify: the fitted model survives saving variables (the page cache is cleared by new columns)', async () => {
  const c = await make(csv);
  c.state.tl = { v: 'texto', nb: { y: 'tema', prior: 'uniform', test: 20 }, step: 'measure', msub: 'classify', save: { count: false, any: false, nwords: false, nkept: false, nb: true, rows: 'all', prefix: 'd_' } };
  for (let i = 0; i < 3; i++) { c.tlRender(); await tick(); }
  const T = c.tlS(), C = c.tlCorpus(T), FT = c.tlFT(T, C), ctx = { T, C, FT, mask: null }; ctx.cnt = c.tlCounts(FT, C, null);
  c._memo = {};   // what adding columns does
  const plan = c.tlSavePlan(ctx);
  assert.deepEqual(plan.problems, []);
  assert.deepEqual(plan.vars.map(v => v.name), ['d_pred_tema', 'd_prob_tema']);
  assert.ok(Number.isNaN(plan.vars[0].a[5]), 'no prediction for the blank row');
});

test('Topics: Run explains why it is off; the R code leaves texts with no topic words missing', async () => {
  const c = await make(csv);
  c.state.tl = { v: 'texto', step: 'measure', msub: 'topics', top: { k: 3, method: 'lda', pool: 'none', iter: 100, seed: 1, labels: {}, min: 500, maxPct: 90, residual: 2 } };
  for (let i = 0; i < 3; i++) { c.tlRender(); await tick(); }
  const t = c.tlRender(), s = text(t);
  assert.match(s, /Run needs at least 5 words\.\s+Only 0 words pass the vocabulary limits/);
  assert.ok(find(t, n => n.tag === 'button' && text(n) === 'Run')[0].props.disabled);
  const T = c.tlS(), C = c.tlCorpus(T), FT = c.tlFT(T, C);
  assert.match(c.tlTopicsR({ T, C, FT, mask: null }, true), /theta\[which\(fit\)\[ntoken\(dfmat_t\) == 0\], \] <- NA/);
});

test('Phrases: only λ > 0, in the table and in the R code; Join buttons are named', async () => {
  const c = await make(csv);
  c.state.tl = { v: 'texto', step: 'explore', sub: 'phrases', coll: { size: 2, min: 2 } };
  let t; for (let i = 0; i < 4; i++) { t = c.tlRender(); await tick(); }
  t = c.tlRender(); const s = text(t);
  assert.match(s, /co <- co\[co\$lambda > 0, \]/);
  const T = c.tlS(), C = c.tlCorpus(T), all = E.tlCollocations(C, { size: 2, minCount: 2, langs: c.tlLangs(T, C), fold: !!T.rec.fold, stopSource: T.rec.stopSource });
  const shown = find(t, n => n.tag === 'button' && /^Join /.test(n.props['aria-label'] || '')).map(n => n.props['aria-label'].slice(5));
  assert.ok(shown.length > 0);
  assert.deepEqual(shown, all.filter(r => r.lambda > 0).slice(0, 60).map(r => r.words.join(' ')));
});

test('Texts step: wording for one blank row, a column with no words, and sentence mode', async () => {
  const c = await make(csv);
  c.state.tl = { v: 'texto', unit: 'sentence' }; for (let i = 0; i < 3; i++) { c.tlRender(); await tick(); }
  const s = text(c.tlRender());
  assert.match(s, /1 row has no text\. It is left out/);
  assert.match(s, /each sentence is one document/);
  assert.match(s, /Sentences/); assert.match(s, /from 90 rows/);
  const c2 = await make('id,texto\n1,https://a.mx 2024\n2,#hola @x\n3,123\n');
  c2.state.tl = { v: 'texto' }; for (let i = 0; i < 3; i++) { c2.tlRender(); await tick(); }
  const s2 = text(c2.tlRender());
  assert.match(s2, /No words in these texts\./); assert.doesNotMatch(s2, /detected/);
});

test('charts sit in a box that scrolls sideways on a phone', async () => {
  const c = await make(csv);
  const box = c.tlSvgBox(React.createElement('svg', { className: 'tl-svg' }));
  assert.equal(box.props.className, 'tl-svgbox');
  const css = fs.readFileSync(new URL('../src/text-lab.css', import.meta.url), 'utf8');
  assert.match(css, /\.tl-svgbox\{[^}]*overflow-x:auto/);
  assert.match(css, /@container \(max-width:600px\)\{\.tl-svgbox>\.tl-svg\{min-width:560px\}/);
});
