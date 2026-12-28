// The calculator against the Stata 19 run of part 9 (build .163): node --test calculator/tests/stata-cert-part9.test.mjs
// Part 9 (tests/stata-cert/gm26_certify_part9.do, run in Stata 19 on 28 December 2026) holds 66 cases: the manual examples and check data
// behind the commands of build .162 (mixed, melogit and what follows them, normality tests, effect sizes, nlcom, cloglog, truncreg, zip,
// zinb, ivprobit, ivtobit), the weights of sts test fh(), and the S9-next-* cases, which ask Stata about commands to come. Everything is
// compared as in stata-cert-part5.test.mjs, and a difference is allowed only when known-differences.json (part9) gives the reason.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const RUN = 'stata19-2026-12-28-part9', SHARES = Math.max(1, Math.min(3, os.cpus().length - 1));   // side by side, one process each
const STEPS = 1048;
const known = JSON.parse(fs.readFileSync(new URL('./stata-cert/known-differences.json', import.meta.url), 'utf8')).part9;
const out = [];

test('part 9: every case of the run is here, and runs without a crash', { timeout: 900000 }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-part9-')), js = fileURLToPath(new URL('./stata-cert/share.mjs', import.meta.url)), all = [];
  await Promise.all([...Array(SHARES)].map((_, k) => new Promise((ok, no) => { const f = path.join(tmp, k + '.json'); spawn(process.execPath, [js, RUN, k, SHARES, f], { stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', c => { if (c) return no(new Error('share ' + k + ' stopped with code ' + c)); all.push(...JSON.parse(fs.readFileSync(f, 'utf8'))); fs.unlinkSync(f); ok(); }); })));
  fs.rmdirSync(tmp); out.push(...all.sort((a, b) => a.i - b.i).map(x => x.r)); assert.equal(out.length, 66); assert.deepEqual(out.filter(r => r.crash).map(r => r.id + ' ' + r.crash), []);
  assert.equal(out.reduce((t, r) => t + r.steps.length, 0), STEPS);
  assert.deepEqual(out.flatMap(r => r.steps.filter(s => /CRASH|TypeError|ReferenceError|Cannot read|is not a function/.test(s.calc || '')).map(s => r.id + ':' + s.k + ' ' + s.calc)), []);
});
const steps = f => out.flatMap(r => r.steps.map(s => [r.id + ':' + s.k, s, f(s, r)]).filter(x => x[2]));
const check = (name, kind, find) => test('part 9: ' + name, () => {
  const list = steps(find), ids = new Set(list.map(x => x[0])), K = known[kind] || {};
  assert.deepEqual(list.filter(([id]) => !K[id]).map(([id, s, why]) => id + ' ' + String(s.cmd).slice(0, 80) + ' — ' + why), [], 'not explained in known-differences.json (part9.' + kind + ')');
  assert.deepEqual(Object.keys(K).filter(id => !ids.has(id)), [], 'listed in known-differences.json (part9.' + kind + ') but no longer different');
});
check('the numbers Stata printed', 'numbers', s => !s.random && s.printed && s.printed.bad.length && s.printed.bad.slice(0, 3).map(b => b.where + ': Stata ' + b.stata + ', calculator ' + b.calc).join('; '));
check('e(b) and the standard errors at full precision', 'exact', s => !s.random && s.exact && (s.exact.maxB > 1e-6 || s.exact.maxSE > 1e-6) && 'e(b) by ' + s.exact.maxB.toExponential(1) + ', standard errors by ' + s.exact.maxSE.toExponential(1));
check('the lines Stata printed, character by character', 'lines', s => !s.random && s.layout && s.layout.stata.length && 'Stata |' + s.layout.stata[0] + '|' + (s.layout.calc[0] ? ', calculator |' + s.layout.calc[0] + '|' : ''));
check('no command is refused that Stata runs', 'refused', s => s.calc && !s.stata && s.calc);
check('no command runs that Stata refuses', 'accepted', s => (s.stata || '').startsWith('error') && !s.calc && s.stata);
check('the logged R code is the code that R ran, and R\'s numbers are still printed (tests/r-code/run.mjs)', 'rcode', s => s.rcode);
test('part 9: how much of the run is compared', () => {
  let n = 0, ok = 0, ln = 0, same = 0; for (const r of out) for (const s of r.steps) { if (s.random) continue; if (s.printed) { n += s.printed.n; ok += s.printed.ok; } if (s.layout) { ln += s.layout.n; same += s.layout.n - s.layout.stata.length - s.layout.digits.length; } }
  console.log('  ' + ok + ' of ' + n + ' printed numbers within the last digit Stata printed; ' + same + ' of ' + ln + ' lines identical'); assert.ok(n > 6700 && ln > 4600, n + ' numbers, ' + ln + ' lines');
});
