// The calculator against a real Stata run of gm26_certify.do (build .126):
//   node calculator/tests/stata-cert/compare.mjs [results/<run>] [--json out.json] [--only id,id]
// For every case and step, the calculator runs the same command in its console (tests/validation/runner.mjs) and is
// compared with what that Stata printed (the log) and stored (the results file):
//   printed  every table row (label | numbers) and every "name = value" Stata printed, matched by label, each number
//            within one unit of the last digit Stata printed (runner.mjs same())
//   exact    e(b) and its standard errors at full precision, where the calculator keeps e() (relative difference)
//   layout   (build .153) every line Stata printed, character by character: the lines the calculator does not print the
//            same way (--layout lists them; tests/stata-layout.test.mjs fails on one that is not in known-layout.json)
// Commands with random draws (wildbootstrap, boottest, bootstrap …) are reported apart: their numbers agree only
// within simulation error.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { check as checkR, codeOf } from '../r-code/lib.mjs';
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
    if (inCmd && (/^> /.test(ln) || /^\s*\d+\. /.test(ln))) continue;   // a wrapped line, and the numbered lines of a loop
    if (/^end of do-file\s*$/.test(ln)) continue;
    if (/^\s+name:\s+gm26\s*$/.test(ln)) { flush(); key = null; continue; }   // the log's own last lines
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
const SKIP = /^\s*(Iteration \d+|(?:tau|rho) =\s+\d\.\d\s+Log likelihood|Refining|Fitting|Computing|Performing|Calculating|Grid node|note:|Note:|Warning)|P>\||conf\. interval\]|\[\d+% conf/i;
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
// boottest.mata's search() (boottest 4.5.4, GPL; Roodman): the bound in [x1, x2], where p crosses alpha
export function boottestSearch(p, alpha, f1, x1, f2, x2, tol, ptol) {
  let t = 0.5, x3, f3; const reldif = (u, v) => Math.abs(u - v) / (Math.abs(v) + 1);
  for (let it = 0; it < 1000; it++) {
    const x = x1 + t * (x2 - x1), fx = p(x);
    if ((fx > f1) === (fx > f2)) return x;
    if ((fx < alpha) === (f1 < alpha)) { x3 = x1; x1 = x; f3 = f1; f1 = fx; } else { x3 = x2; x2 = x1; x1 = x; f3 = f2; f2 = f1; f1 = fx; }
    if (Math.abs(fx - alpha) < tol || reldif(x2, x1) < ptol) return Math.abs(f1 - alpha) < Math.abs(f2 - alpha) ? x1 : x2;
    const phi1 = (f1 - f2) / (f3 - f2), phi1_2 = phi1 * phi1, xi1 = (x1 - x2) / (x3 - x2);
    if (phi1_2 > xi1 || xi1 > phi1 + phi1 - phi1_2) t = 0.5;
    else { t = ((f3 - alpha) / (f1 - f2) + (x3 - x1) / ((x2 - x1) * (f3 - f1)) * (f2 - alpha)) * (f1 - alpha) / (f3 - f2); t = Math.min(0.999999, Math.max(0.000001, t)); }
  }
  return NaN;
}
// boottest (build .128): Stata's r() against the console's last boottest, test by test.
// t at full precision. With every Rademacher sign pattern (2^G draws) nothing is random: p must be equal, the whole
// p-value curve must be equal on boottest's own grid (r(plot)), boottest's own search for the bounds, run on the
// calculator's p-value curve, must give Stata's bounds, and the calculator's bounds must be the exact points where p
// crosses 1 - level. With random draws,
// p and p at Stata's bounds must be within 4 Monte Carlo standard errors.
export function compareBoot(st, L) {
  const K = L.res.length, get = (kind, name) => { const x = st.find(q => q.kind === kind && q.name === name); return x ? x.v : NaN; };
  const reps = get('r', 'reps'), enumerated = L.enumerated && reps === L.B, a = 1 - L.level / 100, out = { enumerated, tests: [], ok: true, why: [] };
  const bad = m => { out.ok = false; out.why.push(m); };
  L.res.forEach((x, i) => {
    const sfx = K > 1 ? '_' + (i + 1) : '', tS = get('r', 't' + sfx), pS = get('r', 'p' + sfx), ciK = 'r(CI' + sfx + ')';
    const ci = st.filter(q => q.kind === ciK).map(q => q.v), grid = [];
    for (const q of st.filter(q => q.kind === 'r(plot' + sfx + ')')) { const [row, col] = q.name.split('|'), j = +row.slice(1) - 1; (grid[j] = grid[j] || {})[col] = q.v; }
    const t = { name: x.name, t: [tS, x.t], p: [pS, x.p], ci: [ci, x.ci] };
    if (!(Math.abs(tS - x.t) <= 1e-8 * Math.max(1, Math.abs(tS)))) bad(x.name + ': t ' + tS + ' in Stata, ' + x.t + ' here');
    const mc = p => 4 * Math.sqrt(2 * Math.max(p, 1 / reps) * (1 - p) / reps);
    if (enumerated) {
      if (Math.abs(pS - x.p) > 1e-12) bad(x.name + ': p ' + pS + ' in Stata, ' + x.p + ' here (all sign patterns)');
      const pts = grid.filter(g => g && Number.isFinite(g.c1) && Number.isFinite(g.c2)); t.grid = pts.length;
      for (const g of pts) if (Math.abs(x.pAt(g.c1) - g.c2) > 1e-9) { bad(x.name + ': p at ' + g.c1 + ' is ' + g.c2 + ' in Stata, ' + x.pAt(g.c1) + ' here'); break; }
      // Stata's bounds: boottest adds the estimate (p = 1) to its grid, then searches each grid interval where p crosses
      // 1 - level with search() in boottest.mata, which stops early: when p is within 1/B of 1 - level (2/B for
      // equal-tail), when p at the trial point is not between the two ends' (likely with 2^G draws: p moves in steps),
      // or when the interval is narrower than ptol. The same search, run on the calculator's p-value curve, must give
      // Stata's bounds to 1e-9.
      const tol = (1 + (L.ptype === 'equaltail')) / reps * 1.000001, ptol = get('r', 'ptol') || 1e-3;
      const G2 = pts.map(g => [g.c1, g.c2]).concat(Number.isFinite(x.b) ? [[x.b, x.pAt(x.b)]] : []).sort((u, v) => u[0] - v[0]), br = [];
      for (let j = 1; j < G2.length; j++) if ((G2[j - 1][1] > a) !== (G2[j][1] > a)) br.push([G2[j - 1], G2[j]]);
      const found = br.map(([[x1, f1], [x2, f2]]) => boottestSearch(x.pAt, a, f1, x1, f2, x2, tol, ptol));
      t.boottestSearch = found;
      if (ci.length === 2 && found.length >= 2) [[ci[0], found[0]], [ci[1], found[found.length - 1]]].forEach(([bs, bf]) => {
        if (!(Math.abs(bs - bf) <= 1e-9 * (1 + Math.abs(bs)))) bad(x.name + ': Stata\'s bound ' + bs + ', boottest\'s search on the p-value curve here ' + bf);
      });
      // the calculator's bounds: p steps across 1 - level there
      if (x.ci) for (const [b, sgn] of [[x.ci[0], 1], [x.ci[1], -1]]) { const e = 1e-6 * (1 + Math.abs(b)); if (!(x.pAt(b - sgn * e) <= a && x.pAt(b + sgn * e) > a)) bad(x.name + ': p does not cross ' + a + ' at the bound ' + b); }
    } else {
      if (Math.abs(pS - x.p) > mc(pS)) bad(x.name + ': p ' + pS + ' in Stata, ' + x.p + ' here, beyond simulation error');
      for (const b of ci) if (Math.abs(x.pAt(b) - a) > mc(a) + 1 / reps) bad(x.name + ': p here at Stata\'s bound ' + b + ' is ' + x.pAt(b));
    }
    out.tests.push(t);
  });
  return out;
}
// the lines of an output that carry it: no blank lines, no iteration log, no spaces at the end
export const layoutLines = t => String(t || '').split('\n').map(s => s.replace(/\s+$/, '')).filter(x => x.trim() && !/^\s*(Iteration \d+|(?:tau|rho) =\s+\d\.\d\s+Log likelihood|Refining|Fitting|Computing|Performing|Calculating|Getting|Optimizing|Grid|\((setting|switching) optimization|(Halperin|Cimmino) APM for |(D|Ind)ependent variables?:$)/.test(x));
// build .153: Stata's lines without an identical one in the calculator's output, and the calculator's lines left over.
// A line whose only difference is the digits of a number, in the same columns, is counted apart (digits): the numbers are
// compared by compareText, with the explained differences of known-differences.json
const shape = s => s.replace(/ *[-+]?(?:\d[\d,]*\.?\d*|\.\d+)(?:e[-+]?\d+)?/g, m => '~'.repeat(m.length));
export function compareLayout(stataText, calcText) {
  const A = layoutLines(stataText), B = layoutLines(calcText), used = new Uint8Array(B.length), stata = [];
  for (const a of A) { const j = B.findIndex((b, i) => !used[i] && b === a); if (j >= 0) used[j] = 1; else stata.push(a); }
  const left = [], digits = []; for (const a of stata) { const h = shape(a), j = B.findIndex((b, i) => !used[i] && shape(b) === h); if (j >= 0) { used[j] = 1; digits.push([a, B[j]]); } else left.push(a); }
  return { n: A.length, stata: left, digits, calc: B.filter((_, i) => !used[i]) };
}
// build .158: the numbers of those lines, for the lines compareText does not read (a second "Prob > chi2 =" of an output,
// tables without a |): Stata's numbers that the calculator's line does not have. Two e() lines of different names are not a pair
const nums = s => (s.match(/[-+]?(?:\d[\d,]*\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(x => x.replace(/,(?=\d{3})/g, ''));
export function compareDigits(digits, bad) {
  const seen = new Set(bad.map(b => String(b.stata))), out = [];
  for (const [a, b] of digits) {
    if (/^\s*[a-z]+\([\w]+\)\s+=/i.test(a) && a.split('=')[0] !== b.split('=')[0]) continue;
    const x = nums(a), y = nums(b); if (x.length !== y.length) continue;
    x.forEach((v, j) => { const p = v.replace(/^([-+]?)0(?=\.)/, '$1'); if (!V.same(y[j], v) && !seen.has(v) && !seen.has(p)) out.push({ where: 'line "' + a.trim().slice(0, 40) + '"', stata: v, calc: y[j] }); });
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
  for (const f of ['extra-cases.json', 'part5-cases.json', 'part5-pages.json', 'part6-cases.json', 'part7-cases.json', 'part8-cases.json', 'part9-cases.json']) if (fs.existsSync(path.join(HERE, f))) out.push(...JSON.parse(fs.readFileSync(path.join(HERE, f), 'utf8')));   // build .153: part 5
  return out;
}
// one case: open the data, run each command, compare it with Stata's step
export async function compareCase(cs, run) {
  const buf = cs.data ? (/^https?:/.test(cs.data) ? await V.dataset(cs.data) : fs.readFileSync(path.join(HERE, 'data', cs.data))) : Buffer.from(cs.csv || 'z\n1\n');
  const res = { id: cs.id, status: cs.status || 'extra', steps: [] };
  if (!buf) { res.skip = 'dataset not available offline'; return res; }
  const c = await V.open(buf, cs.data ? path.basename(cs.data) : 'data.csv');
  const S = run.results.get(cs.id) || new Map();
  for (let k = 0; k < cs.commands.length; k++) {
    const c0 = cs.commands[k], code = c0.do, cmd = typeof c0 === 'string' ? c0 : code ? 'do ' + cs.id + '-' + k : c0.cmd, st = S.get(k) || [], blk = run.blocks.get(cs.id + '|' + k);
    const stErr = st.find(x => x.kind === 'error'), skip = st.find(x => x.kind === 'skip');
    c._rbLastBoot = null; let r; try { r = code ? await V.runDo(c, code) : await V.run(c, cmd); } catch (e) { r = { error: String(e && e.message || e) }; }
    const step = { k, cmd, random: RANDOM.test(cmd) || !!c0.random || !!cs.random };
    const rw = checkR(cs.id, k, codeOf(c, r), (r.added || []).map(d => V.logText(c, d)).join('\n').slice(0, 60000)); if (rw) step.rcode = rw;   // build .158: the logged R code, against what R answered
    if (skip) step.stata = 'skipped (' + skip.name + ')'; else if (stErr) step.stata = 'error r(' + stErr.text + ')';
    if (r.error) step.calc = 'error: ' + String(r.error).slice(0, 160);
    if (!skip && !stErr && !r.error && /^\s*boottest\b/.test(cmd) && c._rbLastBoot && st.length) step.boot = compareBoot(st, c._rbLastBoot);
    if (!skip && !stErr && blk != null) {
      if (!r.error) step.printed = compareText(blk, r.text || '');
      if (!r.error) step.layout = compareLayout(blk, (r.added || []).map(d => V.logText(c, d)).join('\n') + '\n' + (r.notes || ''));   // the notes hold by-group headers
      if (step.layout && step.printed) { const bad = compareDigits(step.layout.digits, step.printed.bad); step.printed.bad.push(...bad); step.printed.n += bad.length; }   // build .158
      // full precision: e(b) and the standard errors where the calculator keeps e() for this step
      const sb = st.filter(x => x.kind === 'b'); let e = null; try { e = c.ceE ? c.ceE() : null; } catch (er) { e = null; }
      if (sb.length && e && e.cols && e.b && !r.error) {
        const name = n => n.replace(/^[^:/]+:(?=[^:]*$)/, ''), at = new Map([...e.cols.map((q, j) => [q.name, j]), ...e.cols.map((q, j) => [q.name, j]).filter(([, j]) => !e.cols[j].eq), ...e.cols.map((q, j) => [q.eq + ':' + q.name, j]).filter(([, j]) => e.cols[j].eq), ...e.cols.map((q, j) => [q.eqn + ':' + q.name, j]).filter(([, j]) => e.cols[j].eqn), ...e.cols.map((q, j) => [q.name.slice(1) + ':_cons', j]).filter(([, j]) => e.cols[j].name[0] === '/')]), d = [];   // build .155: the two equations of xtreg, cre (eqn); /sigma_u is sigma_u:_cons in Stata's e(b)
        for (const x of sb) { if (/^(sigma|ARMA\w*):/.test(x.name)) continue;   // build .135: arima's ancillary equations (the console's e() keeps the regression part)
          const j = at.get(at.has(x.name) ? x.name : name(x.name)); if (j == null || !Number.isFinite(x.v)) continue; const se = st.find(q => q.kind === 'se' && q.name === x.name);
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
  let ln = 0, lm = 0, ld = 0; for (const r of out) for (const s of r.steps || []) if (s.layout && !s.random && r.status !== 'gap') { ln += s.layout.n; lm += s.layout.stata.length; ld += s.layout.digits.length;
    if (args.includes('--layout') && s.layout.stata.length) console.log('\n== ' + r.id + ':' + s.k + ' ' + s.cmd + '\n' + s.layout.stata.map(x => 'Stata |' + x).join('\n') + (s.layout.calc.length ? '\n' + s.layout.calc.map(x => 'GM26  |' + x).join('\n') : '')); }
  console.log('lines Stata printed: ' + ln + ', printed the same, character by character: ' + (ln - lm - ld) + ', the same but for digits of a number: ' + ld + ', another layout: ' + lm);
}
