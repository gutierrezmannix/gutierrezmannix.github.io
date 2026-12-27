// hc.mjs CALC K N OUT [idfilter]: types share K of N of all check cases in the console; keeps the text, the logged R code and the head of the saved R script
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const [,, D, K, N, OUT, F] = process.argv, M = await import(D + '/tests/stata-cert/compare.mjs'), V = await import(D + '/tests/validation/runner.mjs');
const p7 = JSON.parse(fs.readFileSync(D + '/tests/stata-cert/part7-cases.json')), seen = new Set(), cases = [...M.allCases(), ...p7].filter(c => !seen.has(c.id) && seen.add(c.id) && (!F || new RegExp(F).test(c.id))), out = [];
for (let i = +K; i < cases.length; i += +N) { const c = cases[i], local = path.join(D, 'tests/stata-cert/data', path.basename(c.data || '')); let file = '', buf = null;
  try { if (/^http/.test(c.data)) { buf = await V.dataset(c.data); file = path.join(fileURLToPath(V.CACHE), path.basename(c.data)); } else { const cand = [local, path.join(D, 'tests/validation/data', path.basename(c.data || '')), path.join(D, c.data || '')].find(f => fs.existsSync(f) && fs.statSync(f).isFile()); if (cand) { buf = fs.readFileSync(cand); file = cand; } } } catch (e) { }
  if (!buf && !c.data) { buf = Buffer.from(c.csv || 'one,two\n1,2\n2,1\n3,5\n4,4\n'); file = path.join(path.dirname(OUT), 'csv', c.id + '.csv'); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, buf); }
  if (!buf) { out.push({ id: c.id, skip: 'no data ' + c.data }); continue; }
  let p; try { p = await V.open(buf, path.basename(file)); } catch (e) { out.push({ id: c.id, skip: String(e.message) }); continue; }
  p.state.fileName = path.basename(file); let head = ''; try { head = (p.scriptHead('r') || []).join('\n'); } catch (e) { head = '# HEAD ' + e.message; }
  const steps = []; for (const x of c.commands) { const lines = typeof x === 'string' ? [x] : x.cmd ? [x.cmd] : x.do.split('\n'); let depth = 0, cur = []; const blocks = []; for (const l of lines) { cur.push(l); if (/\{\s*$/.test(l)) depth++; if (/^\s*\}/.test(l)) depth--; if (!depth) { blocks.push(cur.join('\n')); cur = []; } }
    for (const l of blocks) { try { const e0 = (p.state.cpErrs || []).length, r = await V.run(p, l), A = r.added || [], qr = (p.state.cpErrs || []).slice(e0).map(m => m.r).filter(Boolean); steps.push({ s: l, err: r.error || '', text: A.map(d => V.logText(p, d)).join('\n').slice(0, 20000), r: [...qr, ...A.map(d => { try { return p.cmdText(d, 'r') || ''; } catch (e) { return '# CMDTEXT ' + e.message; } })].join('\n') }); } catch (e) { steps.push({ s: l, err: 'CRASH ' + e.message, text: '', r: '' }); } } }
  out.push({ id: c.id, file, head, steps }); }
fs.writeFileSync(OUT, JSON.stringify(out)); process.exit(0);
