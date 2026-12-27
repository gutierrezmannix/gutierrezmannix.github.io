// Validation against published answers: each case runs the exact commands of a worked example (Stata's manuals,
// textbooks) in the calculator's own Stata console, on the example's own dataset, and compares every number the source
// printed with what the calculator prints, at the source's printed precision.
//
// A case file (tests/validation/cases/<area>/<id>.json):
// {
//   "id": "R-logit-2", "area": "binary",
//   "source": { "title": "Stata 19 Base Reference Manual, [R] logit", "where": "Remarks and examples, example 2", "url": "https://www.stata.com/manuals/rlogit.pdf" },
//   "data": "https://www.stata-press.com/data/r19/auto.dta",          // downloaded when the test runs (not committed)
//   "commands": ["drop if foreign==0 & gear_ratio > 3.1", "logit foreign mpg weight gear_ratio, nolog"],
//   "expect": [{ "after": 1,                                          // index into commands
//       "values": { "Number of obs": "68", "LR chi2(3)": "72.64", "Log likelihood": "-6.4874814" },   // label = number
//       "rows": { "mpg": ["-.4944907", ".2655508", "-1.86", "0.063", "-1.014961", ".0259792"] } }], // a table row, in order
//   "converged": { "rows": { "gear_ratio": [null, "8.1662315"] } },   // optional: where the source stopped iterating
//       // before full convergence, the fully converged value (R, tolerance 1e-14) that the calculator must match instead;
//       // the difference from the printed value is reported as documented, not as a failure
//   "status": "ok" | "gap",            // gap: the calculator can't run this yet (explained in "note")
//   "note": "documented differences, if any"
// }
// Numbers are kept as the source printed them: each must match within one unit of its last printed digit.
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
export const CACHE = new URL('./.cache/', import.meta.url);
let E = null, C = null;
export async function load() {
  if (E) return { E, C };
  const page = fs.readFileSync(new URL('index.html', ROOT), 'utf8');
  const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
  E = await import('data:text/javascript;base64,' + zlib.gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
  const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
  class Base { props = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
  globalThis.React = globalThis.React || { createElement: (tag, props, ...children) => ({ tag, props: props || {}, children }), Fragment: 'fragment' };
  globalThis.window = globalThis.window || { innerWidth: 1440, addEventListener() {}, removeEventListener() {} };
  // a minimal page for the parts that touch the DOM after an update (styles, focus); no layout is measured here
  const style = { zoom: '', setProperty() {}, removeProperty() {}, getPropertyValue() { return ''; } };
  globalThis.document = globalThis.document || { documentElement: { style, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, removeAttribute() {} }, body: { style, classList: { add() {}, remove() {}, toggle() {} } }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, removeEventListener() {}, activeElement: null };
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (f => setTimeout(f, 0));
  C = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);
  return { E, C };
}

// the example's dataset: from the cache, or downloaded once (null when offline)
export async function dataset(url) {
  fs.mkdirSync(CACHE, { recursive: true });
  const f = new URL(path.basename(new URL(url).pathname), CACHE);
  if (!fs.existsSync(f)) {
    // curl, which goes through the network proxy where there is one (Node's fetch does not)
    // into a file of its own first: test processes side by side read a half-written one (build .156)
    const part = fileURLToPath(f) + '.' + process.pid; try { execFileSync('curl', ['-sSfL', '--max-time', '120', '-o', part, url], { stdio: 'ignore' }); fs.renameSync(part, f); } catch (e) { try { fs.unlinkSync(part); } catch (e2) {} return null; }
  }
  return fs.readFileSync(f);
}

// a calculator page with the data loaded, as when a student opens the file
export async function open(buf, name) {
  const { E, C } = await load();
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const raw = /\.dta$/i.test(name) ? await E.parseDTA(ab, () => {}) : await E.parseCSV(ab, () => {});
  const c = new C(); c._E = E; c._raw = raw; c._svgs = {}; c.flash = () => {}; c.jumpArm = () => {};
  c.state = { ...c.state, screen: 'work', fileName: name, tab: 'one', cols: raw.names.map((_, i) => E.profileCol(raw, i)), nRows: raw.n, autoScreen: false, genTags: {}, treat: {}, missingCodes: '', conLog: [], subg: { all: [] }, dialect: 'stata' };
  return c;
}

// the entries that came after those of `old` (build .157: the log keeps its last 500 entries, so the count of the old ones is not enough)
const newOf = (old, now) => { const i = old.length ? now.lastIndexOf(old[old.length - 1]) : -1; return i >= 0 ? now.slice(i + 1) : now.slice(now.length >= 500 ? 0 : old.length); };

// one console command, typed in the console page as a student would (cpRun: by-groups, quietly, loops, the Tests
// engine's notes and errors); returns { text, error, notes } — what the console prints for it
export async function run(c, cmd) {
  const before = c.state.conLog || [], e0 = (c.state.cpErrs || []).length; let finished = false;
  const cycle = () => { try { c.renderVals(); } catch (e) { if (process.env.GM_DEBUG) console.error('render:', e.message); } try { c.componentDidUpdate(); } catch (e) { if (process.env.GM_DEBUG) console.error('update:', e.message); } };
  c.setState({ mfCmdErr: '' });
  try {
    if (c.cpRun) c.cpRun(cmd, () => { finished = true; });
    else { if (c.cpArm) c.cpArm('typed'); c.runCmdLine(cmd); finished = true; }
  } catch (e) { return { text: '', error: String(e && e.message || e), notes: '' }; }
  // as in the browser: the page the command opened renders (its results are computed there), models fit in the
  // background in small steps, and margins / SEM report on a short timer; wait for all of it, up to 3 minutes
  const t0 = Date.now(), busy = () => !finished || Object.keys(c._jobs || {}).length || c._cpEngBusy || (c._cpWaitUntil || 0) > Date.now();
  do { cycle(); await new Promise(r => setTimeout(r, 15)); } while (busy() && Date.now() - t0 < 180000);
  await new Promise(r => setTimeout(r, 30)); cycle();
  const added = newOf(before, c.state.conLog || []), msgs = (c.state.cpErrs || []).slice(e0);
  const text = added.map(d => { let t = ''; try { t = c.conTable(d, 'stata') || ''; } catch (e) {} if (!t && d.t === 'reg') { try { t = c.regStataText(d) || ''; } catch (e) {} } return [t, t && d.tbl && t.includes(d.tbl) ? '' : d.tbl, d.res].filter(Boolean).join('\n'); }).join('\n');
  const error = [c.state.mfCmdErr, ...msgs.filter(m => m.kind === 'err').map(m => m.msg)].filter(Boolean).join('\n');
  const notes = msgs.filter(m => m.kind !== 'err' && m.msg).map(m => m.msg).join('\n');
  return { text: notes ? text + '\n' + notes : text, error, notes, added, quiet: msgs.filter(m => m.r) };   // quiet (build .158): the R code of commands that print nothing
}

// several lines at once, as a do-file (cpRunMany): the code a page logs, with its loops and preserve … restore (build .153)
export async function runDo(c, text) {
  const before = c.state.conLog || [], e0 = (c.state.cpErrs || []).length, t0 = Date.now();
  const cycle = () => { try { c.renderVals(); } catch (e) { if (process.env.GM_DEBUG) console.error('render:', e.message); } try { c.componentDidUpdate(); } catch (e) { if (process.env.GM_DEBUG) console.error('update:', e.message); } };
  c.cpRunMany(text); do { cycle(); await new Promise(r => setTimeout(r, 15)); } while (c._cpBatch && Date.now() - t0 < 300000);
  await new Promise(r => setTimeout(r, 60)); cycle();
  const added = newOf(before, c.state.conLog || []), all = (c.state.cpErrs || []).slice(e0), msgs = all.filter(m => m.msg && !/^end of do-file/.test(m.msg));
  return { text: added.map(d => logText(c, d)).join('\n'), error: msgs.filter(m => m.kind === 'err').map(m => (m.cmd ? m.cmd + ' → ' : '') + m.msg).join('\n'), notes: msgs.filter(m => m.kind !== 'err').map(m => m.msg).join('\n'), added, quiet: all.filter(m => m.r) };
}
// what the console shows under one logged command: the table, without the log's own one-line summary (d.res)
export function logText(c, d) { let t = ''; try { t = c.conTable(d, 'stata') || ''; } catch (e) {} if (!t && d.t === 'reg') { try { t = c.regStataText(d) || ''; } catch (e) {} } return t || d.tbl || d.res || ''; }

// numbers in a line, as printed (keeps their printed form for the precision); 9,189 is one number (thousands)
const NUM = /[-+]?(?:\d{1,3}(?:,\d{3})+(?:\.\d*)?|\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const plain = s => String(s).replace(/,/g, '');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function rowNumbers(text, label) {
  // the line whose first column is the label: in a Stata table the text before the first |, elsewhere the start of the
  // line. "label @2" is the second such line (multi-equation output, by-groups, repeated _cons)
  let want = label.trim(), nth = 1; const at = want.match(/^(.*\S)\s+@(\d+)$/); if (at) { want = at[1]; nth = +at[2]; }
  const lines = text.split('\n').map(ln => ln.replace(/^\s*\|/, ''));   // a boxed table's left border
  const find = (match, k) => { for (const ln of lines) { const rest = match(ln); if (rest != null && --k === 0) return (rest.match(NUM) || []).map(plain); } return null; };
  const first = ln => { if (ln.includes('|')) { const i = ln.indexOf('|'); return ln.slice(0, i).trim() === want ? ln.slice(i + 1).replace(/\|/g, ' ') : null; } const t = ln.trim(); return t === want || t.startsWith(want + ' ') ? t.slice(want.length) : null; };
  // otherwise (a row with an empty first column) the line's text from its start, as written in the case
  const whole = ln => { const t = ln.replace(/\|/g, ' ').trim(); return t === want || t.startsWith(want + ' ') ? t.slice(want.length) : null; };
  return find(first, nth) || find(whole, nth);
}
export function valueOf(text, label) {
  const m = new RegExp(esc(label) + '\\s*=\\s*(' + NUM.source + ')', 'i').exec(text);
  return m ? plain(m[1]) : null;
}
// one unit in the last printed digit (a printed 0.000 means anything below .0005)
const unit = s => { const t = String(s).toLowerCase(); if (/e/.test(t)) { const [m, e] = t.split('e'); const d = (m.split('.')[1] || '').length; return Math.pow(10, Number(e) - d); } const d = (t.split('.')[1] || '').length; return Math.pow(10, -d); };
const sig = s => { const t = String(s).toLowerCase().split('e')[0].replace(/[-+.,]/g, '').replace(/^0+/, ''); return t.length; };
export function same(got, want) {
  if (got == null) return false;
  got = plain(got); want = plain(want);
  const g = Number(got), w = Number(want); if (!Number.isFinite(g) || !Number.isFinite(w)) return String(got) === String(want);
  // plus half a unit of the calculator's own last printed digit (its rounding) when it prints fewer decimals but still
  // 6 or more significant digits (so a printed 0 or 1 never passes for .1024689 or .9894)
  const slack = unit(got) > unit(want) && sig(got) >= Math.min(6, sig(want)) ? unit(got) / 2 : 0;
  return Math.abs(g - w) <= (unit(want) + slack) * 1.0001 + 1e-12;
}

// run a whole case; returns { status, problems: [...], documented: [...], checked: n, skipped?: reason }
export async function runCase(cs) {
  if (cs.status === 'gap') return { status: 'gap', problems: [], checked: 0, note: cs.note };
  const buf = cs.data ? await dataset(cs.data) : Buffer.from(cs.csv || '');
  if (!buf) return { status: 'skipped', problems: [], checked: 0, skipped: 'dataset not available offline: ' + cs.data };
  let c; try { c = await open(buf, cs.data ? path.basename(cs.data) : 'data.csv'); } catch (e) { return { status: 'fail', problems: ['could not open the data: ' + (e && e.message || e)], documented: [], checked: 0 }; }
  const outs = [], problems = [], documented = []; let checked = 0;
  for (const cmd of cs.commands) { const o = await run(c, cmd); outs.push(o); if (o.error && !(cs.allowErrors || []).includes(cmd)) problems.push('`' + cmd + '`: ' + o.error); }
  for (const ex of cs.expect || []) {
    const o = outs[ex.after]; if (!o) { problems.push('no command at ' + ex.after); continue; }
    const cv = ex.converged || {}, check = (where, got, want, conv) => {
      checked++; const target = conv != null ? conv : want;
      if (!same(got, target)) problems.push('`' + cs.commands[ex.after] + '` ' + where + ': calculator ' + got + ', ' + (conv != null ? 'fully converged ' + conv + ' (source printed ' + want + ')' : 'source ' + want));
      else if (conv != null) documented.push('`' + cs.commands[ex.after] + '` ' + where + ': source printed ' + want + ' (stopped iterating earlier); calculator ' + got + ' = fully converged ' + conv);
    };
    for (const [lab, want] of Object.entries(ex.values || {})) check(lab, valueOf(o.text, lab), want, (cv.values || {})[lab]);
    for (const [lab, wants] of Object.entries(ex.rows || {})) {
      const got = rowNumbers(o.text, lab); if (!got) { problems.push('`' + cs.commands[ex.after] + '` row ' + lab + ': not found in the output'); continue; }
      wants.forEach((w, i) => { if (w == null) return; check('row ' + lab + ' col ' + (i + 1), got[i], w, ((cv.rows || {})[lab] || [])[i]); });
    }
  }
  return { status: problems.length ? 'fail' : 'ok', problems, documented, checked, outputs: outs.map(o => o.text) };
}
export function cases(dir = new URL('./cases/', import.meta.url)) {
  const out = []; if (!fs.existsSync(dir)) return out;
  for (const area of fs.readdirSync(dir)) { const d = new URL(area + '/', dir); if (!fs.statSync(d).isDirectory()) continue; for (const f of fs.readdirSync(d).filter(f => f.endsWith('.json')).sort()) out.push({ file: area + '/' + f, ...JSON.parse(fs.readFileSync(new URL(f, d), 'utf8')) }); }
  return out;
}
