// Build .153: what is in src/ is what the page runs. Every src/*.js block that the page carries (between its "GM26 … begin"
// and "end" lines, or as a whole) must be in src/app/component.js line by line: node --test calculator/tests/build-sources.test.mjs
// src/stata-output.js had drifted (an edit to it never reached the page), because the build did not refresh it.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const src = new URL('../src/', import.meta.url), lines = new Set(fs.readFileSync(new URL('app/component.js', src), 'utf8').split('\n'));
// lines the build fills in (data, the build number, the page's address)
const FILLED = /__[A-Z_]+__|Made with GM 26|new Date\(\)\.toISOString|location\.pathname|csMenu\(R\)|Predict \(machine learning\)/;
test('every line of src/*.js is in the page', () => {
  const out = []; for (const f of fs.readdirSync(src).filter(f => f.endsWith('.js'))) for (const l of fs.readFileSync(new URL(f, src), 'utf8').split('\n')) if (l.trim().length > 40 && !lines.has(l) && !FILLED.test(l)) out.push(f + ': ' + l.trim().slice(0, 120));
  assert.deepEqual(out, [], 'edited in src/ but not in the page: add the file to the refresh list in tools/build.py');
});
