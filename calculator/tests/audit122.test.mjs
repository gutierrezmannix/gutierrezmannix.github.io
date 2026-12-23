// Build .122: typed keep / drop if follow Stata — & | ! ( ) + - * / ^, missing() inlist() inrange(), a missing number
// larger than every number, ! binding tightest, value-label text, abbreviations — and write the same rows in R.
// The row counts were worked out by hand from Stata's rules; tests/validation runs the Stata manual examples.
// node --test calculator/tests/audit122.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, run } from './validation/runner.mjs';

// x has two missing values (rows 4 and 7); g is text with one blank (row 6)
const CSV = 'id,x,y,g\n1,1,10,a\n2,2,20,b\n3,3,30,a\n4,,40,b\n5,5,50,a\n6,6,60,\n7,,70,b\n8,8,80,a\n';
const page = () => open(Buffer.from(CSV), 'data.csv');
const kept = c => { const m = c.mask(); if (!m) return c._raw.n; let k = 0; for (const v of m) k += v; return k; };
const last = c => c.state.conLog[c.state.conLog.length - 1];

const CASES = [
  // [command, rows kept, Stata's reason]
  ['keep if x > 3', 5, 'missing counts as larger than 3: rows 4, 5, 6, 7, 8'],
  ['drop if x > 3', 3, 'drops 4–8 including the missing rows'],
  ['keep if x < 3', 2, 'missing is not smaller than 3'],
  ['keep if x == .', 2, 'the two missing values'],
  ['keep if x < .', 6, 'x < . means not missing'],
  ['keep if x > 2 & y < 70', 4, 'rows 3, 4, 5, 6'],
  ['keep if x > 5 | g == "b"', 5, 'rows 2, 4, 6, 7, 8'],
  ['keep if !missing(x) & x >= 3', 4, 'rows 3, 5, 6, 8'],
  ['keep if inlist(x, 1, 3, .)', 4, 'rows 1, 3, 4, 7'],
  ['keep if inrange(x, 2, 6)', 4, 'rows 2, 3, 5, 6 (a missing x is never in range)'],
  ['keep if inrange(x, 5, .)', 3, 'rows 5, 6, 8: a missing upper bound is open'],
  ['keep if !(x < 4)', 5, 'rows 4–8'],
  ['keep if !x == 1', 0, '! binds first: (!x) == 1 only where x is 0, which no row is (read as !(x == 1) it would keep 7)'],
  ['keep if x', 8, 'a bare value is true when it is not 0; missing counts as true'],
  ['keep if g == ""', 1, 'the blank text'],
  ['keep if g != "a"', 4, 'rows 2, 4, 6, 7'],
  ['keep if (x + y) / 11 > 4', 5, 'rows 5, 6, 8, and 4 and 7, where the sum is missing'],
  ['keep if x^2 > 20', 5, 'rows 4 (missing), 5, 6, 7 (missing), 8'],
];

test('keep / drop if: row counts follow Stata', async () => {
  for (const [cmd, n] of CASES) {
    const c = await page(); const o = await run(c, cmd);
    assert.equal(o.error, '', cmd + ': ' + o.error);
    assert.equal(kept(c), n, cmd);
  }
});

test('keep / drop if: the console writes the command as typed, and R code that keeps the same rows', async () => {
  let c = await page(); await run(c, 'keep if x > 3');
  assert.equal(c.cmdText(last(c), 'stata'), 'keep if x > 3');
  assert.equal(c.cmdText(last(c), 'r'), 'df <- subset(df, (is.na(x) | x > 3))');
  c = await page(); await run(c, 'drop if x > 2 & g == "b"');
  assert.equal(c.cmdText(last(c), 'stata'), 'drop if x > 2 & g == "b"');
  assert.equal(c.cmdText(last(c), 'r'), 'df <- subset(df, !((is.na(x) | x > 2) & (!is.na(g) & g == "b")))');
  c = await page(); await run(c, 'keep if !x == 1');
  assert.ok(c.cmdText(last(c), 'r').includes('(!(is.na(x) | x != 0)) == 1'), 'R’s ! binds more loosely than ==, so the negation is bracketed');
  c = await page(); await run(c, 'keep if inrange(x, 2, .)');
  assert.equal(c.cmdText(last(c), 'r'), 'df <- subset(df, (!is.na(x) & x >= 2))');
});

test('keep / drop if: conditions add up, and the earlier simple filter still combines with them', async () => {
  const c = await page();
  await run(c, 'keep if y >= 20'); assert.equal(kept(c), 7);
  await run(c, 'drop if x > 5 | missing(x)'); assert.equal(kept(c), 3);   // rows 2, 3, 5
  await run(c, 'keep if g == "a"'); assert.equal(kept(c), 2);             // rows 3, 5
  assert.equal(c.fltConds(c.state.flt).length, 3);
});

test('keep / drop if: clear errors for what Stata would refuse', async () => {
  for (const [cmd, re] of [['keep if z > 1', /^z not found/], ['keep if (x > 1', /too few '\)' or '\]'/], ['keep if g', /cannot be a text value/], ['keep if x > ', /ends too early/], ['keep if inrange(x, 1)', /three values/]]) {
    const c = await page(); const o = await run(c, cmd);
    assert.match(o.error, re, cmd); assert.equal(kept(c), 8, cmd + ' changes nothing');
  }
});

test('keep / drop if: renaming a variable renames it in the condition; dropping it clears the filter', async () => {
  const c = await page(); await run(c, 'keep if x > 3 & y < 80');
  assert.equal(kept(c), 4);
  c.setState({ rnFrom: 'x', rnTo: 'score', rnErr: '' }); c.doRename(); c.clearMemo();
  assert.equal(c.state.flt.expr, 'score > 3 & y < 80'); assert.equal(kept(c), 4);
  assert.ok(c.fltUses(c.state.flt, 'y') && !c.fltUses(c.state.flt, 'x'));
});
