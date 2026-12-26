// The calculator against a real Stata run (build .127): node --test calculator/tests/stata-cert.test.mjs
// tests/stata-cert/results/ holds what Stata 19 printed and stored when it ran gm26_certify.do (tests/stata-cert): every
// validation case and the extra cases. Here every command runs again in the calculator's console and is compared
// (tests/stata-cert/compare.mjs): each number Stata printed, within its last printed digit, and e(b) with its standard
// errors at full precision. The run fails on any difference that is not one of the explained ones
// (tests/stata-cert/known-differences.json: Stata's float storage of generated variables, Stata's convergence
// tolerance), and on any command the calculator refuses in a case it supports. About 2 minutes.
// Build .128: the part-2 run (boottest and the SEM examples, gm26_certify_part2.do) is kept too (build .131: and part 3,
// the regression diagnostics), and e(V) is compared
// at full precision as well as e(b), and boottest's r() against the console's boottest (compare.mjs, compareBoot).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { loadRun, allCases, compareCase } from './stata-cert/compare.mjs';
const DIR = new URL('./stata-cert/results/', import.meta.url), runs = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => f.endsWith('.results.txt.gz')).map(f => f.replace('.results.txt.gz', '')).filter(f => !/-part[56]$/.test(f)) : [];   // parts 5 and 6 have their own files, stata-cert-part5.test.mjs and stata-cert-part6.test.mjs
const known = JSON.parse(fs.readFileSync(new URL('./stata-cert/known-differences.json', import.meta.url), 'utf8')), explained = new Set([...known.float.steps, ...known.convergence.steps]);

for (const run of runs) test('Stata check: ' + run, { timeout: 900000 }, async () => {
  const R = loadRun(new URL(run, DIR).pathname), out = [];
  for (const cs of allCases()) if (R.results.has(cs.id) || R.blocks.has(cs.id + '|0')) out.push(await compareCase(cs, R));   // a case that leaves nothing in e() or r() (tabstat) still has its log
  let n = 0, ok = 0, exact = 0, boots = 0, lines = 0, same = 0; const bad = [], refused = [], loose = [], boot = [], layout = [];
  for (const r of out) for (const s of r.steps || []) {
    const id = r.id + ':' + s.k, supported = r.status !== 'gap';
    if (s.printed && !s.random && supported) { n += s.printed.n; ok += s.printed.ok; const op = known.open.steps[id], left = op ? s.printed.bad.filter(b => Number(b.stata) !== Number(op.stata)) : s.printed.bad; if (op && left.length === s.printed.bad.length) bad.push(id + ' ' + s.cmd + ' — the number listed as open (' + op.stata + ') agrees now: take it out of known-differences.json');
      if (left.length && !explained.has(id)) bad.push(id + ' ' + s.cmd + ' — ' + left.slice(0, 3).map(b => b.where + ': Stata ' + b.stata + ', calculator ' + b.calc).join('; ')); }
    if (s.layout && !s.random && supported) { lines += s.layout.n; same += s.layout.n - s.layout.stata.length - s.layout.digits.length; if (s.layout.stata.length && !known.layout.steps[id]) layout.push(id + ' ' + s.cmd + ' — Stata prints |' + s.layout.stata[0] + '|' + (s.layout.calc[0] ? ', the calculator |' + s.layout.calc[0] + '|' : '')); }   // build .153: every line, character by character
    if (s.exact && !s.random) { exact++; if (s.exact.maxB > 1e-6 && !explained.has(id)) loose.push(id + ' ' + s.cmd + ' — e(b) differs by ' + s.exact.maxB.toExponential(2) + ' (' + s.exact.worst.name + ')');
      if (s.exact.maxSE > 1e-6 && !explained.has(id)) loose.push(id + ' ' + s.cmd + ' — a standard error in e(V) differs by ' + s.exact.maxSE.toExponential(2) + ' (relative)'); }   // build .128: e(V) too
    if (supported && s.calc && !s.stata && !s.random) refused.push(id + ' ' + s.cmd + ' — ' + s.calc);
    if (s.boot) { boots++; if (!s.boot.ok) boot.push(id + ' ' + s.cmd + ' — ' + s.boot.why.join('; ')); }   // build .128: boottest's r() (compare.mjs, compareBoot)
    if (supported && s.calc && !s.stata && s.random && /^\s*boottest\b/.test(s.cmd)) refused.push(id + ' ' + s.cmd + ' — ' + s.calc);
  }
  console.log('  ' + run + ': ' + ok + ' of ' + n + ' printed numbers within the last digit Stata printed; ' + exact + ' fits compared at full precision');
  const floor = { 'stata19-2026-12-07': 6000, 'stata19-2026-12-07-part2': 2000, 'stata19-2026-12-07-part3': 250 }[run] || 100;   // the comparison found the run's tables (the part-2 run is 7 cases)
  assert.ok(n > floor, 'most of the run is compared (' + n + ' numbers)');
  console.log('  ' + run + ': ' + same + ' of ' + lines + ' lines printed as Stata prints them, character by character');
  assert.deepEqual(layout, [], 'lines laid out differently from Stata');
  assert.deepEqual(bad, [], 'printed numbers that differ from Stata, not explained');
  assert.deepEqual(loose, [], 'coefficients or standard errors that differ from Stata at full precision, not explained');
  assert.deepEqual(refused, [], 'commands the calculator refuses in cases it supports');
  assert.deepEqual(boot, [], 'boottest results that differ from Stata\'s');
  if (boots) console.log('  ' + run + ': ' + boots + ' boottest runs compared with Stata\'s r() (t, p, the p-value curve, the bounds)');
});
