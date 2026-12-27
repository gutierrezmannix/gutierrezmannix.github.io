// node harvest.mjs K N OUT [filter]: types share K of N of the check cases in the console (and, in share 0, opens every Tests page) and
// writes the R code each step logs, with what the calculator prints. Called by run.mjs; the filter is a pattern for the case names.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as V from '../validation/runner.mjs'; import { allCases } from '../stata-cert/compare.mjs'; import { codeOf } from './lib.mjs'; import { pages } from './pages.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [,, K, N, OUT, F] = process.argv, CACHE = fileURLToPath(V.CACHE), want = id => !F || new RegExp(F).test(id), out = [];
const own = (id, csv) => { const f = path.join(path.dirname(OUT), 'csv', id.replace(/[^\w-]/g, '_'), 'data.csv'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, csv); return f; };
export const extra = JSON.parse(fs.readFileSync(path.join(HERE, 'cases.json'), 'utf8')), cases = [...allCases(), ...extra].filter(c => want(c.id));
for (let i = Number(K); i < cases.length; i += Number(N)) {
  const c = cases[i]; let buf, file;
  if (/^https?:/.test(c.data)) { buf = await V.dataset(c.data); file = path.join(CACHE, path.basename(c.data)); } else if (c.data) { file = path.join(HERE, '../stata-cert/data', c.data); buf = fs.readFileSync(file); } else { buf = Buffer.from(c.csv || 'z\n1\n'); file = own(c.id, buf); }
  if (!buf) { out.push({ id: c.id, skip: 'the dataset could not be downloaded' }); continue; }
  const p = await V.open(buf, c.data ? path.basename(c.data) : 'data.csv'), head = (p.scriptHead('r') || []).join('\n'), steps = [];
  for (const x of c.commands) { const r = x.do ? await V.runDo(p, x.do) : await V.run(p, typeof x === 'string' ? x : x.cmd); steps.push({ s: x.do || x.cmd || x, err: r.error || '', text: (r.added || []).map(d => V.logText(p, d)).join('\n').slice(0, 60000), r: codeOf(p, r) }); }
  out.push({ id: c.id, file, head, steps });
}
if (K === '0') for (const p of await pages(want)) out.push({ id: p.id, file: own(p.id, p.csv), head: 'df <- read.csv("data.csv")', steps: [{ s: p.id, err: p.error, text: p.text, r: p.r }] });
fs.writeFileSync(OUT, JSON.stringify(out)); process.exit(0);
