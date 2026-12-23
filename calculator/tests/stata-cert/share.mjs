// node calculator/tests/stata-cert/share.mjs RUN K N OUT — runs share K of N of a run's cases in the calculator, compares each
// with Stata (compare.mjs) and writes the comparisons to OUT as JSON. stata-cert-part5.test.mjs starts its shares side by side.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { loadRun, allCases, compareCase } from './compare.mjs';
const [,, name, k, n, file] = process.argv, run = loadRun(path.join(path.dirname(fileURLToPath(import.meta.url)), 'results', name)), out = [];
const cases = allCases().filter(c => run.results.has(c.id) || run.blocks.has(c.id + '|0'));
for (let i = Number(k); i < cases.length; i += Number(n)) { let r; try { r = await compareCase(cases[i], run); } catch (e) { r = { id: cases[i].id, steps: [], crash: String(e && e.stack || e).slice(0, 400) }; } out.push({ i, r }); }
fs.writeFileSync(file, JSON.stringify(out)); process.exit(0);
