// Build .154: a CSV heading Stata cannot have as a name ("Household income", "2020", "my-var") stays on screen as it is
// in the file; the logged code writes it as Household_income, _2020, my_var, and the console finds it by that name too.
import test from 'node:test'; import assert from 'node:assert/strict';
import { open, run, logText } from './validation/runner.mjs';
const N = 30, csv = 'Household income,2020,my-var,y,g\n' + Array.from({ length: N }, (_, i) => [1000 + 37 * i, i % 5, i % 3, (i * 7) % 11, 'ab'[i % 2]].join(',')).join('\n') + '\n';
const text = async (c, s) => { const r = await run(c, s); assert.equal(r.error || '', '', s); return (r.added || []).map(d => logText(c, d)).join('\n'); };
test('the console finds a CSV heading by the name the logged code gives it', async () => {
  const c = await open(Buffer.from(csv), 'odd names.csv');
  assert.match(await text(c, 'summarize Household_income'), /30\s+1536\.5/);
  assert.match(await text(c, 'summarize Household_income if my_var > 0 & _2020 != 1'), /\|\s+16\s/);
  for (const s of ['generate h2 = Household_income/1000 if _2020 != 1', 'regress y Household_income my_var', 'test my_var', 'tabulate my_var g', 'tabstat Household_income, by(g) statistics(mean n)', 'ttest Household_income, by(g)', 'correlate y Household_income', 'replace y = 0 if Household_income > 1900', 'describe Household_income']) await text(c, s);
  assert.deepEqual(c._raw.names.slice(0, 5), ['Household income', '2020', 'my-var', 'y', 'g'], 'the headings stay as they are in the file');
  assert.equal(c._raw.cols[c._raw.names.indexOf('h2')].a.filter(x => x == null || Number.isNaN(x)).length, 6);
});
test('a name that is not in the file is still refused', async () => {
  const c = await open(Buffer.from(csv), 'odd names.csv');
  for (const s of ['summarize Household_incomes', 'replace y = 0 if House_income > 5', 'generate z = my_vars']) { const r = await run(c, s); assert.ok(r.error, s); }
});
test('names are read with their capitals, as in Stata; the message shows the name that exists', async () => {
  const c = await open(Buffer.from('Age,vote,y\n30,1,2\n41,0,3\n28,1,5\n55,0,4\n'), 'caps.csv');
  for (const s of ['summarize age', 'regress y age', 'generate a2 = age^2', 'tabulate Vote']) { const r = await run(c, s); assert.match(r.error, /not found\n\(capital and small letters count: the data have (Age|vote)(; rename \*, lower  puts all names in small letters)?\)$/, s); }
  let r = await run(c, 'capture summarize age'); assert.equal(r.error || '', ''); assert.match(await text(c, 'display _rc'), /^111/); assert.match(await text(c, 'summarize Age'), /38\.5/);
  r = await run(c, 'summarize agee'); assert.equal(r.error, 'variable agee not found\n(did you mean  Age ?)');   // build .155: one letter off is named; no word about capitals
});
