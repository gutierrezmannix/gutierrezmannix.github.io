// The R code behind the Tests pages, the charts and the extra console cases (build .158): node --test calculator/tests/r-code.test.mjs
// R itself is not needed. tests/r-code/answers.json.gz keeps what R answered when the code was last run in it: the code must still be
// that code, and the calculator must still print the numbers R confirmed. After a change to the R code: node tests/r-code/run.mjs (README.md).
// The other console cases are checked in the same way by stata-cert.test.mjs and stata-cert-part5, 6 and 7.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as V from './validation/runner.mjs'; import { answers, check, codeOf, confirmed, hasCode, mark } from './r-code/lib.mjs'; import { pages } from './r-code/pages.mjs';

test('every Tests page and chart logs the R code that R ran', async () => {
  const P = await pages(), bad = P.map(p => [p.id, check(p.id, 0, p.r, p.text)]).filter(q => q[1]).map(q => q.join(': '));
  assert.ok(P.length > 160, P.length + ' pages and charts'); assert.deepEqual(bad, []); const A = answers(), of = P.filter(p => A[p.id][0]);
  assert.ok(of.length > 155 && of.reduce((t, p) => t + A[p.id][0].same.length, 0) > 3500, 'R confirmed most of their numbers');
});
const extra = JSON.parse(fs.readFileSync(new URL('./r-code/cases.json', import.meta.url), 'utf8'));
for (const cs of extra) test('R code in the console: ' + cs.id, async () => {
  const c = await V.open(cs.data ? fs.readFileSync(new URL('./stata-cert/data/' + cs.data, import.meta.url)) : Buffer.from(cs.csv), cs.data || 'data.csv'), bad = [];
  for (let k = 0; k < cs.commands.length; k++) { const x = cs.commands[k], s = x.do || x.cmd || x, r = x.do ? await V.runDo(c, s) : await V.run(c, s); assert.equal(r.error || '', '', s); const w = check(cs.id, k, codeOf(c, r), (r.added || []).map(d => V.logText(c, d)).join('\n')); if (w) bad.push(s + ': ' + w); }
  assert.deepEqual(bad, []);
});
test('the answers: R ran the code of every step without an error, but for the known ones', () => {
  const known = JSON.parse(fs.readFileSync(new URL('./r-code/known.json', import.meta.url), 'utf8')), E = Object.entries(answers()).flatMap(([id, A]) => Object.entries(A).filter(([, a]) => a.err).map(([k, a]) => id + ':' + k));
  assert.deepEqual(E.filter(id => !known[id]), [], 'fails in R, without a reason in known.json'); assert.deepEqual(Object.keys(known).filter(id => !E.includes(id)), [], 'in known.json, but R runs it');
});
test('how numbers and code are compared', () => {
  assert.deepEqual(confirmed('x | 1.234 -.5678 9,189.5 12', 'a 1.23412 0.56781 9189.52'), ['1.234', '.5678', '9189.5']); assert.deepEqual(confirmed('1.234 2.345', '1.236'), []);
  assert.equal(mark('m <- lm(y ~ x)   # a note\nsummary(m)'), mark('m  <-  lm(y ~ x)\n\nsummary(m)')); assert.notEqual(mark('lm(y ~ x)'), mark('lm(y ~ z)')); assert.equal(hasCode('# only a note\n'), false);
});
