// The calculator against a real Stata run of gm26_certify.do (build .126):
//   node calculator/tests/stata-cert/compare.mjs [results/<run>] [--json out.json] [--only id,id]
// For every case and step, the calculator runs the same command in its console (tests/validation/runner.mjs) and is
// compared with what that Stata printed (the log) and stored (the results file):
//   printed  every table row (label | numbers) and every "name = value" Stata printed, matched by label, each number
//            within one unit of the last digit Stata printed (runner.mjs same())
//   exact    e(b) and its standard errors at full precision, where the calculator keeps e() (relative difference)
// Commands with random draws (wildbootstrap, boottest, bootstrap …) are reported apart: their numbers agree only
// within simulation error.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import * as V from '../validation/runner.mjs'; import { readStataResults } from './results.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const NUM = /[-+]?(?:\d{1,3}(?:,\d{3})+(?:\.\d*)?|\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi, plain = s => String(s).replace(/,/g, '');
export const RANDOM = /^\s*(?:capture\s+)?(?:wildbootstrap|boottest|bootstrap|bsample|permute|simulate)\b|vce\(\s*(?:boot|jack)/i;
const gz = f => { const b = fs.readFileSync(f); return f.endsWith('.gz') ? zlib.gunzipSync(b).toString('utf8') : b.toString('utf8'); };

// the log as blocks: "id|step" → what Stata printed for that step (the command echo and the do-file's own lines removed)
export function logBlocks(text) {
  const out = new Map(); let key = null, buf = [], inCmd = false;
  const flush = () => { if (key) out.set(key, buf.join('\n')); buf = []; };
  for (const ln of text.replace(/\r/g, '').split('\n')) {
    const m = ln.match(/^#### (\S+) step (-?\d+)\s*$/); if (m) { flush(); key = m[1] + '|' + m[2]; inCmd = false; continue; }
    if (/^==== \S+\s*$/.test(ln)) { flush(); key = null; continue; }
    if (!key) continue;
    if (/^\. /.test(ln) || ln === '.') { inCmd = true; continue; }
    if (inCmd && /^> /.test(ln)) continue;
    inCmd = false; buf.push(ln);
  }
  flush(); return out;
}
// a label as both sides print it: spaces collapsed, none inside brackets (Stata pads F(  3,    44))
const norm = s => String(s).replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ').trim();
// the "name = value" pairs of a line: the name runs back from the = to a gap of two spaces or a | outside brackets
function pairsOf(line, out) {
  for (let i = line.indexOf('='); i >= 0; i = line.indexOf('=', i + 1)) {
    if (line[i - 1] === '=' || line[i + 1] === '=' || /[<>!~]/.test(line[i - 1] || '')) continue;
    const val = (line.slice(i + 1).match(/^\s*([-+]?(?:\d{1,3}(?:,\d{3})+|\d*)(?:\.\d+)?(?:e[-+]?\d+)?)(?=\s|$)/i) || [])[1];
    if (!val || !/\d/.test(val)) continue;
    let j = i - 1, depth = 0; while (j >= 0 && line[j] === ' ') j--;
    let k = j; for (; k >= 0; k--) { const ch = line[k]; if (ch === ')') depth++; else if (ch === '(') depth--; else if (depth <= 0 && (ch === '|' || (ch === ' ' && line[k - 1] === ' '))) break; }
    const name = norm(line.slice(k + 1, j + 1)); if (name && /^[A-Za-z]/.test(name) && !out.has(name)) out.set(name, plain(val));
  }
}
const SKIP = /^\s*(Iteration \d+|Refining|Fitting|Computing|Performing|Calculating|note:|Note:|Warning)|P>\||conf\. interval\]|\[\d+% conf/i;
// the rows (label@n → numbers, "name = value" pairs taken out) and the pairs of a printed output
export function rowsOf(text) {
  const rows = new Map(), pairs = new Map(), seen = new Map();
  for (const raw of String(text || '').split('\n')) {
    if (SKIP.test(raw)) continue;
    pairsOf(raw, pairs);
    const ln = raw.replace(/^\s*\|/, ''), i = ln.indexOf('|'); if (i < 0) continue;
    const label = norm(ln.slice(0, i)); if (!label || /^-+$/.test(label)) continue;
    let rest = ln.slice(i + 1); const eq = rest.search(/\s{2,}[A-Za-z][^|]*=/); if (eq >= 0) rest = rest.slice(0, eq);
    const nums = (rest.replace(/\|/g, ' ').match(NUM) || []).map(plain); if (!nums.length) continue;
    const n = (seen.get(label) || 0) + 1; seen.set(label, n); rows.set(n > 1 ? label + ' @' + n : label, nums);
  }
  return { rows, pairs };
}
export function compareText(stataText, calcText) {
  const S = rowsOf(stataText), C = rowsOf(calcText), out = { n: 0, ok: 0, bad: [], missing: [] };
  for (const [k, sv] of S.rows) {
    const cv = C.rows.get(k); if (!cv) { out.missing.push(k); continue; }
    for (let i = 0; i < Math.min(sv.length, cv.length); i++) { out.n++; if (V.same(cv[i], sv[i])) out.ok++; else out.bad.push({ where: k + ' #' + (i + 1), stata: sv[i], calc: cv[i] }); }
  }
  for (const [k, sv] of S.pairs) {
    const cv = C.pairs.has(k) ? C.pairs.get(k) : null; if (cv == null) { out.missing.push(k + ' ='); continue; }
    out.n++; if (V.same(cv, sv)) out.ok++; else out.bad.push({ where: k + ' =', stata: sv, calc: cv });
  }
  return out;
}
export function loadRun(dir) {
  const f = n => [path.join(dir + n), path.join(dir + n + '.gz')].find(fs.existsSync);
  return { results: readStataResults(gz(f('.results.txt'))), blocks: logBlocks(gz(f('.log'))) };
}
export function allCases() {
  const VAL = path.join(HERE, '..', 'validation', 'cases'), out = [];
  for (const d of fs.readdirSync(VAL).sort()) for (const f of fs.readdirSync(path.join(VAL, d)).sort()) out.push(JSON.parse(fs.readFileSync(path.join(VAL, d, f), 'utf8')));
  return out.concat(JSON.parse(fs.readFileSync(path.join(HERE, 'extra-cases.json'), 'utf8')));
}
// one case: open the data, run each command, compare it with Stata's step
export async function compareCase(cs, run) {
  const buf = cs.data ? (/^https?:/.test(cs.data) ? await V.dataset(cs.data) : fs.readFileSync(path.join(HERE, 'data', cs.data))) : Buffer.from(cs.csv || 'z\n1\n');
  const res = { id: cs.id, status: cs.status || 'extra', steps: [] };
  if (!buf) { res.skip = 'dataset not available offline'; return res; }
  const c = await V.open(buf, cs.data ? path.basename(cs.data) : 'data.csv');
  const S = run.results.get(cs.id) || new Map();
  for (let k = 0; k < cs.commands.length; k++) {
    const cmd = typeof cs.commands[k] === 'string' ? cs.commands[k] : cs.commands[k].cmd, st = S.get(k) || [], blk = run.blocks.get(cs.id + '|' + k);
    const stErr = st.find(x => x.kind === 'error'), skip = st.find(x => x.kind === 'skip');
    let r; try { r = await V.run(c, cmd); } catch (e) { r = { error: String(e && e.message || e) }; }
    const step = { k, cmd, random: RANDOM.test(cmd) };
    if (skip) step.stata = 'skipped (' + skip.name + ')'; else if (stErr) step.stata = 'error r(' + stErr.text + ')';
    if (r.error) step.calc = 'error: ' + String(r.error).slice(0, 160);
    if (!skip && !stErr && blk != null) {
      if (!r.error) step.printed = compareText(blk, r.text || '');
      // full precision: e(b) and the standard errors where the calculator keeps e() for this step
      const sb = st.filter(x => x.kind === 'b'); let e = null; try { e = c.ceE ? c.ceE() : null; } catch (er) { e = null; }
      if (sb.length && e && e.cols && e.b && !r.error) {
        const name = n => n.replace(/^[^:/]+:(?=[^:]*$)/, ''), at = new Map(e.cols.map((q, j) => [q.name, j])), d = [];
        for (const x of sb) { const j = at.get(name(x.name)); if (j == null || !Number.isFinite(x.v)) continue; const se = st.find(q => q.kind === 'se' && q.name === x.name);
          const scale = Math.max(Math.abs(x.v), se && Number.isFinite(se.v) ? se.v : 0, 1e-12);   // a coefficient of 0 is measured against its standard error
          d.push({ name: x.name, b: Math.abs(e.b[j] - x.v) / scale, se: se && e.V && Number.isFinite(se.v) && se.v > 0 ? Math.abs(Math.sqrt(Math.max(0, e.V[j][j])) - se.v) / se.v : NaN }); }
        if (d.length) step.exact = { n: d.length, of: sb.length, maxB: Math.max(...d.map(q => q.b)), maxSE: Math.max(...d.map(q => q.se).filter(Number.isFinite), 0), worst: d.sort((p, q) => q.b - p.b)[0] };
      }
    }
    res.steps.push(step);
  }
  return res;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2), dir = args.find((a, i) => !a.startsWith('--') && !['--json', '--only'].includes(args[i - 1])) || path.join(HERE, 'results', 'stata19-2026-12-07');
  const j = args.indexOf('--json'), only = args.includes('--only') ? (args[args.indexOf('--only') + 1] || '').split(',').filter(Boolean) : [];
  const run = loadRun(dir), cases = allCases().filter(c => !only.length || only.includes(c.id)), out = [];
  for (const cs of cases) { try { out.push(await compareCase(cs, run)); } catch (e) { out.push({ id: cs.id, crash: String(e && e.stack || e).slice(0, 300) }); } process.stderr.write('.'); }
  process.stderr.write('\n');
  if (j >= 0) fs.writeFileSync(args[j + 1], JSON.stringify(out, null, 1));
  let n = 0, ok = 0, ex = 0, exOk = 0; const bad = [];
  for (const r of out) for (const s of r.steps || []) { if (s.printed && !s.random) { n += s.printed.n; ok += s.printed.ok; if (s.printed.bad.length) bad.push([r.id, s]); } if (s.exact && !s.random) { ex++; if (s.exact.maxB < 1e-6) exOk++; } }
  console.log('printed numbers compared: ' + n + ', within the last printed digit: ' + ok + ' (' + (100 * ok / Math.max(1, n)).toFixed(2) + '%)');
  console.log('steps compared at full precision: ' + ex + ', e(b) within 1e-6: ' + exOk);
  console.log('steps with a printed difference: ' + bad.length);
}
