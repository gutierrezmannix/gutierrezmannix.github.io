// Build .137: replace promotes the storage type as Stata does, and chained time-series operators read like their
// compact form: node --test calculator/tests/stata-replace-ts.test.mjs
// Stata's rule ([D] generate, replace): a value a byte, int or long variable cannot hold changes its type, with the note
// "variable age was byte now float" before "(N real changes made)". Decimals make byte and int float and long double;
// whole numbers past the range go up to int, long or double. The data here are made up in the test, no files are read.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from './validation/runner.mjs';
import * as E from '../src/app/engine.mjs';

const col = (c, v) => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);
const run = async (c, cmd) => { const r = await V.run(c, cmd); assert.equal(r.error, '', cmd + ': ' + r.error); return r.text || ''; };
// a .dta file whose variables are byte, int and long, as Stata would save them (made here, in memory)
const dta = async () => {
  const c0 = await V.open(Buffer.from('id,age,rep78,pop,big\n1,61,3,300,100000\n2,47,4,2000,250000\n3,33,5,150,70000\n4,25,2,90,123456\n'), 'demo.csv');
  Object.assign(c0._raw.stype = c0._raw.stype || {}, { id: 'byte', age: 'byte', rep78: 'byte', pop: 'int', big: 'long' });
  return V.open(Buffer.from(E.writeDTA(c0._raw).bytes), 'demo.dta');
};

test('replace with decimals turns a byte variable into float and says so, as Stata does', async () => {
  const c = await dta();
  assert.equal(c._raw.stype.age, 'byte');
  const t = await run(c, 'replace age = age/5');
  assert.match(t, /variable age was byte now float\n\(4 real changes made\)/);
  assert.deepEqual(col(c, 'age'), [61 / 5, 47 / 5, 33 / 5, 5].map(Math.fround), 'values keep their decimals at float precision');
  assert.match(await run(c, 'describe age'), /age\s+float/);
});

test('replace with an if condition: rep78 + 0.5 on some rows', async () => {
  const c = await dta();
  const t = await run(c, 'replace rep78 = rep78 + 0.5 if rep78 > 3');
  assert.match(t, /variable rep78 was byte now float\n\(2 real changes made\)/);
  assert.deepEqual(col(c, 'rep78'), [3, 4.5, 5.5, 2]);
});

test('long becomes double; int becomes float; whole numbers past the range go up one type', async () => {
  const c = await dta();
  assert.match(await run(c, 'replace big = big + 0.25'), /variable big was long now double/);
  assert.deepEqual(col(c, 'big'), [100000.25, 250000.25, 70000.25, 123456.25]);
  assert.match(await run(c, 'replace pop = pop/4'), /variable pop was int now float/);
  assert.match(await run(c, 'replace id = id + 200'), /variable id was byte now int\n\(4 real changes made\)/);
  assert.deepEqual(col(c, 'id'), [201, 202, 203, 204]);
  const t = await run(c, 'replace id = id * 1000');
  assert.match(t, /variable id was int now long/);
  assert.match(await run(c, 'describe id'), /id\s+long/);
});

test('no note when the type already holds the values', async () => {
  const c = await dta();
  const t = await run(c, 'replace age = age + 1');
  assert.doesNotMatch(t, /was byte/); assert.match(t, /\(4 real changes made\)/);
  assert.equal(c._raw.stype.age, 'byte');
  await run(c, 'generate x = age/3');
  assert.doesNotMatch(await run(c, 'replace x = x/7'), /was float/, 'float stays float, as in Stata');
  const csv = await V.open(Buffer.from('a\n1\n2\n'), 'plain.csv');
  // build .154: a CSV column has the type import delimited gives it (S5-dat-1 in the Stata 19 run: "variable a was byte now float")
  assert.match(await run(csv, 'replace a = a/2'), /variable a was byte now float\n\(2 real changes made\)/);
  assert.deepEqual(col(csv, 'a'), [0.5, 1]);
});

test('the Data page replace form promotes too, and undo puts the type back', async () => {
  const c = await dta();
  c.setState({ nvCur: 'age', rpVal: 'age/5', rpConds: [] }); c.doReplace();
  assert.equal(c.state.rpErr, '');
  assert.match(c.state.rpMsg, /variable age was byte now float/);
  assert.equal(c._raw.stype.age, 'float');
  assert.ok(col(c, 'age').some(v => v % 1), 'decimals kept');
  c.undo();
  assert.equal(c._raw.stype.age, 'byte'); assert.deepEqual(col(c, 'age'), [61, 47, 33, 25]);
});

// chained operators: L.D.x is LD.x, D.L.x the same values, L(1/2).D.x is L(1/2)D.x = LD.x L2D.x
let tcsv = 't,wpi\n'; for (let i = 1; i <= 30; i++) tcsv += i + ',' + (30 + i * 1.3 + Math.sin(i)).toFixed(3) + '\n';
const ts = async () => { const c = await V.open(Buffer.from(tcsv), 'w.csv'); await run(c, 'tsset t'); return c; };
const same = (a, b) => assert.deepEqual(a.map(v => Number.isNaN(v) ? null : v), b.map(v => Number.isNaN(v) ? null : v));

test('generate with chained operators gives the compact form values', async () => {
  const c = await ts();
  await run(c, 'generate a = LD.wpi'); await run(c, 'generate b = L.D.wpi'); await run(c, 'generate b2 = D.L.wpi'); await run(c, 'generate b3 = l.d.wpi');
  same(col(c, 'b'), col(c, 'a')); same(col(c, 'b2'), col(c, 'a')); same(col(c, 'b3'), col(c, 'a'));
  assert.ok(Number.isNaN(col(c, 'a')[1]) && Number.isFinite(col(c, 'a')[2]));
  await run(c, 'generate c = L2.D.wpi'); await run(c, 'generate c2 = L2D.wpi'); same(col(c, 'c'), col(c, 'c2'));
  await run(c, 'generate d = L.L.wpi'); await run(c, 'generate d2 = L2.wpi'); same(col(c, 'd'), col(c, 'd2'));
  await run(c, 'generate s = "L.D.wpi"'); assert.equal(col(c, 's')[0], 'L.D.wpi', 'text in quotes is left alone');
});

test('regress with L(1/2).D.wpi, L(1/2)D.wpi and LD.wpi L2D.wpi prints the same table', async () => {
  const c = await ts();
  const want = await run(c, 'regress wpi LD.wpi L2D.wpi');
  assert.match(want, /Number of obs\s+=\s+27/); assert.match(want, /\n\s+LD\. \|/); assert.match(want, /\n\s+L2D\. \|/);
  assert.equal(await run(c, 'regress wpi L(1/2).D.wpi'), want);
  assert.equal(await run(c, 'regress wpi L(1/2)D.wpi'), want);
  assert.equal(await run(c, 'regress wpi L.D.wpi L2.D.wpi'), want);
});
