// Build .138: summarize with frequency weights ([fw=]). Stata's rule ([U] 11.1.6 weight): each row counts as many
// times as its weight, so the table and r() equal those of the same data with every row repeated that many times.
// Builds .136 and .137 failed here ("Cannot read properties of undefined (reading '0')"): plain summarize stopped
// keeping a sorted copy of each variable, which the frequency-weight branch still read. r(N) and r(sum_w) are the sum
// of the weights and r(Var), r(sd) divide by it minus one, as Stata stores them (R-anova-8 in tests/stata-cert:
// summarize prob [fw=pop] on byssin.dta, r(N) = 5419, r(sd) = .05673730517143897589).
// node --test calculator/tests/summarize-fweights.test.mjs   (the data are made up here; no files are read)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from './validation/runner.mjs';
import * as E from '../src/app/engine.mjs';

// x with a missing value, f the frequency weight, g a group, y a second variable
const rows = [[1.5, 2, 0, 10], [2, 1, 1, 12], [3.25, 3, 0, 9], [4, 1, 1, 15], [null, 2, 0, 11], [7, 4, 1, 20], [2.5, 1, 0, 13]];
const cell = v => (v == null ? '' : String(v));
const csv = 'x,f,g,y\n' + rows.map(([x, f, g, y]) => [cell(x), f, g, y].join(',')).join('\n') + '\n';
const expanded = 'x,g,y\n' + rows.flatMap(([x, f, g, y]) => Array.from({ length: f }, () => [cell(x), g, y].join(','))).join('\n') + '\n';
const row = (t, v) => (t.split('\n').find(l => new RegExp('^\\s+' + v + ' \\|').test(l)) || '').trim();
const KEYS = ['N', 'sum_w', 'mean', 'Var', 'sd', 'min', 'max', 'sum'];
const close = (a, b, what) => assert.ok(Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(b)), what + ': ' + a + ' vs ' + b);

const pair = async (cmdW, cmdX) => {
  const a = await V.open(Buffer.from(csv), 'fw.csv'), b = await V.open(Buffer.from(expanded), 'expanded.csv');
  const ra = await V.run(a, cmdW), rb = await V.run(b, cmdX);
  assert.equal(ra.error, '', cmdW + ': ' + ra.error); assert.equal(rb.error, '', cmdX + ': ' + rb.error);
  return { a, b, ra, rb };
};

test('summarize x [fw=f] prints the table of the data with each row repeated f times', async () => {
  const { a, b, ra, rb } = await pair('summarize x [fw=f]', 'summarize x');
  assert.equal(row(ra.text, 'x'), row(rb.text, 'x'));
  // 12 observations (2 + 1 + 3 + 1 + 4 + 1; the missing x is left out), mean 49.25 / 12
  assert.match(row(ra.text, 'x'), /^x \|\s+12\s+4\.104167\s/);
  for (const k of KEYS) close(a._cpR[k], b._cpR[k], 'r(' + k + ')');
  assert.equal(a._cpR.N, 12); assert.equal(a._cpR.sum_w, 12);
  close(a._cpR.mean, 49.25 / 12, 'r(mean)');
});

test('several variables, an if condition, and separator(0) keep the same rule', async () => {
  const { ra, rb } = await pair('summarize x y [fw=f] if g == 1, separator(0)', 'summarize x y if g == 1, separator(0)');
  for (const v of ['x', 'y']) assert.equal(row(ra.text, v), row(rb.text, v), v);
  assert.match(row(ra.text, 'y'), /^y \|\s+6\s/);   // g == 1: weights 1 + 1 + 4
});

test('summarize x [fw=f], detail agrees with the plain table', async () => {
  const { ra } = await pair('summarize x [fw=f], detail', 'summarize x, detail');
  const plain = await pair('summarize x [fw=f]', 'summarize x'), nums = row(plain.ra.text, 'x').split('|')[1].trim().split(/\s+/);
  assert.match(ra.text, new RegExp('Mean\\s+' + nums[1].replace('.', '\\.')));
  assert.match(ra.text, new RegExp('Std\\. dev\\.\\s+' + nums[2].replace('.', '\\.')));
});

test('the fast path keeps no sorted copy and brings the sum of squared deviations', () => {
  const a = Float64Array.from([1.5, 2, NaN, 7]), w = Float64Array.from([2, 1, 5, 4]), s = E.descNum(a, w, true);
  assert.equal(s.xs, undefined, 'no sorted copy (build .136 memory saving kept)');
  const m = (1.5 * 2 + 2 + 7 * 4) / 7;
  close(s.ss, 2 * (1.5 - m) ** 2 + (2 - m) ** 2 + 4 * (7 - m) ** 2, 'ss');
});
