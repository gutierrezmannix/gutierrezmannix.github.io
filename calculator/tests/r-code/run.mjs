// node calculator/tests/r-code/run.mjs [filter] [--dry] : runs the R code the calculator logs in R itself (build .158), and keeps the
// answers in answers.json.gz. With a filter (a pattern for the case names) only those cases run and the other answers stay as they are;
// --dry writes nothing. It prints what fails in R and where R prints fewer numbers than the calculator. Needs Rscript and the packages of
// README.md (R_LIBS may name their folder). About 15 minutes on four processors for everything.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { FILE, answers, hasCode, mark, shown, confirmed } from './lib.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), dry = args.includes('--dry'), filter = args.find(a => !a.startsWith('--')) || '', N = 12, tmp = process.env.KEEP || fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-r-')); fs.mkdirSync(tmp, { recursive: true });
const sh = (cmd, a) => new Promise(ok => spawn(cmd, a, { stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', ok).on('error', e => { console.error(e.message); ok(1); })), at = (k, x) => path.join(tmp, k + x), read = f => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
let next = 0; const out = [];
await Promise.all([...Array(Math.max(1, Math.min(4, os.cpus().length)))].map(async () => { while (next < N) { const k = next++;
  await sh(process.execPath, [path.join(HERE, 'harvest.mjs'), k, N, at(k, 'c.json'), filter]); await sh('Rscript', [path.join(HERE, 'run.R'), at(k, 'c.json'), at(k, 'r.json')]);
  const C = read(at(k, 'c.json')), R = read(at(k, 'r.json')); if (!C || !R) { console.error('share ' + k + ' failed'); process.exitCode = 1; continue; } C.forEach((c, i) => out.push([c, R[i]])); } }));
out.sort((a, b) => (a[0].id < b[0].id ? -1 : 1)); const keep = filter ? { ...answers() } : {}, bad = [], low = []; let steps = 0, all = 0, same = 0;
for (const [c, r] of out) {
  if (c.skip) { bad.push(c.id + '  ' + c.skip); continue; } if (r.head && r.head.st === 'error') bad.push(c.id + '  the script\'s first lines: ' + r.head.err); const A = {};
  c.steps.forEach((s, k) => { if (!hasCode(s.r)) return; const q = r.skip ? { err: r.skip } : r.steps[k], yes = confirmed(s.text, q.out || ''), of = shown(s.text), name = c.id + ':' + k + '  ' + s.s.split('\n')[0].slice(0, 90);
    A[k] = { code: mark(s.r), same: yes, of: of.length, ...(q.err ? { err: q.err.slice(0, 200) } : {}) }; steps++; all += of.length; same += yes.length;
    if (q.err) bad.push(name + '\n      ' + q.err.replace(/\s+/g, ' ').slice(0, 160)); else if (yes.length < of.length) low.push([yes.length / of.length, name + '  ' + yes.length + '/' + of.length + '  ' + of.filter(n => !yes.includes(n)).slice(0, 6).join(' ')]); });
  keep[c.id] = A;
}
console.log(steps + ' steps with R code; R prints ' + same + ' of the ' + all + ' numbers the calculator prints (' + (100 * same / Math.max(1, all)).toFixed(1) + '%)');
console.log('\nfails in R: ' + bad.length + '\n' + bad.map(t => '  ' + t).join('\n')); low.sort((a, b) => a[0] - b[0]); console.log('\nR prints fewer numbers: ' + low.length + '\n' + low.map(t => '  ' + t[1]).join('\n'));
if (!dry && !process.exitCode) fs.writeFileSync(FILE, zlib.gzipSync(JSON.stringify(Object.fromEntries(Object.keys(keep).sort().map(id => [id, keep[id]]))), { level: 9 }));
if (!process.env.KEEP) fs.rmSync(tmp, { recursive: true, force: true });
