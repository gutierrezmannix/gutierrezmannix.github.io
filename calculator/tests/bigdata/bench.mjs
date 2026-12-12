// Time and memory of the calculator on a large file, outside a browser (build .135 planning).
// The calculator's own code (index.html: its engine and page logic, the same JavaScript the browser runs) opens the file
// as the page does and runs console commands as a student types them (tests/validation/runner.mjs). Node runs on V8,
// Chrome's JavaScript engine, so the limits found here (string length, array sizes, copies) are Chrome's too; Safari
// and Firefox have their own, and a browser tab has less memory to work with than Node here. See BIG-DATA.md.
//
//   node --expose-gc --max-old-space-size=4096 calculator/tests/bigdata/bench.mjs --file /tmp/num_1m.dta [--cmds numeric|text|file.txt] [--json out.json]
//   (--textlab text also runs the Text tab's own steps on the variable text; --cmds none runs no console commands)
//
// It prints one line per step: seconds, the memory in use after the step, and the most memory in use during it
// (Linux only: the peak is reset before each step). Nothing is written to the repository.
import fs from 'node:fs'; import * as V from '../validation/runner.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FILE = arg('file'); if (!FILE) throw new Error('--file path');
const CMDS = {
  none: [],
  numeric: ['describe', 'summarize income', 'summarize', 'summarize income, detail', 'tabulate educ', 'tabulate state female',
    'regress y x1 x2 f1 i.educ', 'regress y x1 x2 f1 i.educ, vce(robust)', 'logit female x1 x2 age', 'generate z = x1 + 2*f1',
    'replace z = 0 if female == 1', 'egen mz = mean(income), by(state)', 'correlate x1 x2 f1 y', 'keep if age >= 30', 'summarize y'],
  // the same commands in an order where no data change follows a regression (see BIG-DATA.md: a change after a regression
  // re-runs that regression's margins and checks), for comparing sizes
  scale: ['describe', 'summarize income', 'summarize income, detail', 'tabulate educ', 'tabulate state female', 'generate z = x1 + 2*f1',
    'replace z = 0 if female == 1', 'egen mz = mean(income), by(state)', 'correlate x1 x2 f1 y', 'regress y x1 x2 f1 i.educ',
    'regress y x1 x2 f1 i.educ, vce(robust)', 'logit female x1 x2 age', 'keep if age >= 30', 'summarize y', 'summarize'],
  text: ['describe', 'summarize likes', 'tabulate lang', 'generate nchar = strlen(text)', 'generate hashtag = strpos(text, "#") > 0',
    'tabulate hashtag', 'generate low = lower(text)', 'count if strpos(low, "frontera") > 0', 'generate nwords = wordcount(text)',
    'summarize nwords', 'regress likes followers verified nwords', 'keep if lang == "es"', 'summarize likes'],
};
const cmds = CMDS[arg('cmds', 'numeric')] || fs.readFileSync(arg('cmds'), 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('*'));

const GB = x => (x / 2 ** 30).toFixed(2);
const peakReset = () => { try { fs.writeFileSync('/proc/self/clear_refs', '5'); } catch (e) {} };
const status = () => { try { const s = fs.readFileSync('/proc/self/status', 'utf8'); const g = k => Number((s.match(new RegExp(k + ':\\s+(\\d+)')) || [0, 0])[1]) * 1024; return { rss: g('VmRSS'), peak: g('VmHWM') }; } catch (e) { const m = process.memoryUsage(); return { rss: m.rss, peak: NaN }; } };
const rows = [];
async function step(name, fn) {
  if (global.gc) global.gc(); peakReset(); const t0 = performance.now(); let out, err = '';
  try { out = await fn(); } catch (e) { err = String(e && e.message || e).slice(0, 160); }
  const sec = (performance.now() - t0) / 1000, st = status(), mu = process.memoryUsage();
  const row = { step: name, sec: +sec.toFixed(2), rssGB: +GB(st.rss), peakGB: +GB(st.peak), heapGB: +GB(mu.heapUsed), arrayBuffersGB: +GB(mu.arrayBuffers), error: err || (out && out.error) || '' };
  rows.push(row); if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ file: FILE.split(/[\\/]/).pop(), node: process.version, rows }, null, 1)); // kept after each step, so a run that runs out of memory still leaves its numbers
  console.log([name.padEnd(42).slice(0, 42), sec.toFixed(2).padStart(8) + ' s', 'now ' + GB(st.rss).padStart(6) + ' GB', 'peak ' + GB(st.peak).padStart(6) + ' GB', row.error ? 'ERROR: ' + row.error : (out && out.text ? out.text.split('\n').find(l => /Number of obs|obs =|Obs|Total|\d/.test(l)) || '' : '').trim().slice(0, 70)].join('  '));
  return out;
}

// the file on disk as the page's File: size and slice(a, b).arrayBuffer() (Node's own openAsBlob gives a wrong size
// above 4 GB, a Node bug; a browser's File does not have it)
function diskFile(f) {
  const fd = fs.openSync(f, 'r'), size = fs.fstatSync(fd).size;
  return { size, slice: (a, b) => ({ arrayBuffer: async () => { const n = Math.max(0, Math.min(b, size) - a), u = new Uint8Array(n); let got = 0; while (got < n) { const k = fs.readSync(fd, u, got, n - got, a + got); if (!k) break; got += k; } return u.buffer; } }) };
}
const { E, C } = await V.load();
console.log('file', FILE, (fs.statSync(FILE).size / 2 ** 30).toFixed(2) + ' GB on disk');
// 1. the bytes, read in pieces into one array, as the page reads a file over 2 MB (component.js ingest)
// build .136: the calculator reads a file over 32 MB (Stata 13+ .dta) or 256 MB (CSV) from disk piece by piece;
// --whole reads it into memory first, as builds up to .135 did for every file
const WHOLE = process.argv.includes('--whole'), isDta = /\.dta$/i.test(FILE), fsize = fs.statSync(FILE).size;
const STREAM = !WHOLE && E.parseDTAFile && (isDta ? fsize > 32 * 2 ** 20 : fsize > E.CSV_BIG);
let buf = STREAM ? null : await step('read file into memory', () => { const size = fsize, out = new Uint8Array(size), fd = fs.openSync(FILE, 'r'); let got = 0; while (got < size) got += fs.readSync(fd, out, got, Math.min(64 * 2 ** 20, size - got), got); fs.closeSync(fd); return out; });
// 2. the page's reader for the format; 3. the per-variable check the page does right after (profileCol)
let raw = STREAM ? await step('read and parse from disk (' + (isDta ? 'dta' : 'csv') + ')', async () => { const blob = diskFile(FILE); return isDta ? E.parseDTAFile(blob, () => {}) : E.parseCSVFile(blob, () => {}); })
  : await step('parse (' + (isDta ? 'dta' : 'csv') + ')', () => isDta ? E.parseDTA(buf.buffer, () => {}) : E.parseCSV(buf.buffer, () => {}));
if (!raw || !raw.cols) { console.log(JSON.stringify(rows)); process.exit(1); }
console.log('  ' + raw.n.toLocaleString() + ' rows x ' + raw.names.length + ' variables; stored as', Object.entries(raw.cols.reduce((o, c) => { const k = c.k === 'n' ? c.a.constructor.name : 'text (JS strings)'; o[k] = (o[k] || 0) + 1; return o; }, {})).map(([k, v]) => v + ' ' + k).join(', '));
const cols = await step('check each variable (profileCol)', () => raw.names.map((_, i) => E.profileCol(raw, i)));
// the file's bytes are no longer needed once parsed (the page lets them go when ingest returns)
await step('let the file bytes go', () => { buf = null; if (global.gc) global.gc(); return null; });
const c = new C(); c._E = E; c._raw = raw; c._svgs = {}; c.flash = () => {}; c.jumpArm = () => {};
c.state = { ...c.state, screen: 'work', fileName: FILE.split('/').pop(), tab: 'one', cols, nRows: raw.n, autoScreen: false, genTags: {}, treat: {}, missingCodes: '', conLog: [], subg: { all: [] }, dialect: 'stata' };
for (const cmd of cmds) await step(cmd, () => V.run(c, cmd));
// --textlab var: the Text tab's own steps on a text variable (text-lab-engine, the code the Text tab runs): read every
// text into words, build the word list with the tab's default settings, score a dictionary per text, and find
// keywords in context. In the browser the first step runs in a background worker; here it runs in the same process.
const TV = arg('textlab');
if (TV) { const ci = raw.names.indexOf(TV); if (ci < 0) throw new Error('no variable ' + TV);
  const texts = raw.cols[ci].a;
  const Cw = await step('Text tab: read ' + TV + ' into words', () => { const C = E.tlTokenize(texts); C.texts = texts; C.key = 'bench'; return { text: C.docs.toLocaleString() + ' texts, ' + C.tok.length.toLocaleString() + ' words, ' + C.types.length.toLocaleString() + ' distinct', C }; });
  const C = Cw && Cw.C;
  if (C) {
    const R = { url: 'remove', num: 'remove', emoji: 'remove', tag: 'keep', mention: 'keep', hyphen: 'keep', fold: true, langs: ['en', 'es'], stopSource: 'snowball', extra: [], minLen: 2, forms: 'none', phrases: [], minDoc: 1, maxDocPct: 100 };
    await step('Text tab: word list (default settings)', () => { const FT = E.tlFeatures(C, R, null); return { text: FT.nF.toLocaleString() + ' words kept, ' + FT.total.toLocaleString() + ' in all' }; });
    await step('Text tab: word list with stems, split hyphens and a phrase', () => { const FT = E.tlFeatures(C, Object.assign({}, R, { forms: 'stem', hyphen: 'split', phrases: [['border', 'wall']] }), E.tlStemEn); return { text: FT.nF.toLocaleString() + ' stems kept' }; });
    const comp = await step('Text tab: dictionary score per text', () => { const K = E.tlCompileDict(C, [{ name: 'border', keys: 'frontera, border, migra*, muro, wall' }], true); const r = E.tlLookup(C, K)[0]; return { text: r.docs.toLocaleString() + ' texts with a dictionary word', K }; });
    if (comp && comp.K) await step('Text tab: keywords in context', () => { const r = E.tlKwic(C, texts, comp.K, { window: 6, limit: 500 }); return { text: r.total.toLocaleString() + ' mentions in ' + r.docs.toLocaleString() + ' texts' }; });
  } }
await step('undo history (copies kept)', () => ({ text: (c._undo || []).length + ' undo steps' }));
