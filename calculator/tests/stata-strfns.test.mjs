// Stata's text functions in the console (build .136): node --test calculator/tests/stata-strfns.test.mjs
// Expected values are the examples and rules in Stata's manual ([FN] String functions); strlen and strpos count bytes
// (Stata 14+, UTF-8), ustrlen characters; lower/upper change only A-Z, ustrlower/ustrupper every letter.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from './validation/runner.mjs';

const csv = 'id,s,t,x\n1,"this is this","a   b",4.5\n2,"café con leche","mR. joHn o\'BRIEN",0.5\n3,"",,\n4,"907-789-3939","Hola #Mexico #frontera",12\n';
const page = async () => V.open(Buffer.from(csv), 'demo.csv');
const col = (c, v) => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);
const gen = async (c, cmd) => { const r = await V.run(c, cmd); assert.equal(r.error, '', cmd + ': ' + r.error); return r; };

test('generate with numeric text functions: strlen, ustrlen, strpos, wordcount, strmatch, real', async () => {
  const c = await page();
  await gen(c, 'generate n = strlen(s)'); assert.deepEqual(col(c, 'n'), [12, 15, 0, 12], 'café is 5 bytes');
  await gen(c, 'generate u = ustrlen(s)'); assert.deepEqual(col(c, 'u'), [12, 14, 0, 12]);
  await gen(c, 'generate p = strpos(s, "is")'); assert.deepEqual(col(c, 'p'), [3, 0, 0, 0]);
  await gen(c, 'generate rp = strrpos(s, "is")'); assert.deepEqual(col(c, 'rp'), [11, 0, 0, 0]);
  await gen(c, 'generate w = wordcount(t)'); assert.deepEqual(col(c, 'w'), [2, 3, 0, 3]);
  await gen(c, 'generate m = strmatch(s, "*con*")'); assert.deepEqual(col(c, 'm'), [0, 1, 0, 0]);
  await gen(c, 'generate double r = real("5.25") + x'); assert.deepEqual(col(c, 'r').map(v => Number.isNaN(v) ? null : v), [9.75, 5.75, null, 17.25]);
  await gen(c, 'generate bad = real(s)'); assert.ok(col(c, 'bad').every(Number.isNaN));
});

test('generate with text results: substr, subinstr, word, trims, case, string()', async () => {
  const c = await page();
  for (const [cmd, v, want] of [
    ['generate a = substr("abcdef", 2, 3)', 'a', 'bcd'], ['generate b = substr("abcdef", -3, 2)', 'b', 'de'], ['generate c2 = substr("abcdef", 2, .)', 'c2', 'bcdef'],
    ['generate d = substr("abcdef", 15, 2)', 'd', ''], ['generate e = subinstr("this is this", "is", "X", 1)', 'e', 'thX is this'],
    ['generate f = subinstr("this is this", "is", "X", 2)', 'f', 'thX X this'], ['generate g = subinstr("this is this", "is", "X", .)', 'g', 'thX X thX'],
    ['generate h = strmatch("17.4", "1??4")', 'h', 1], ['generate i = strreverse("hello")', 'i', 'olleh'], ['generate j = string(0.5)', 'j', '.5'],
    ['generate k = string(4.567, "%9.2f")', 'k', '4.57'], ['generate l = strofreal(1234567, "%12.0fc")', 'l', '1,234,567'],
    ['generate o = word("one two three", -1)', 'o', 'three'], ['generate q = word("one two three", 4)', 'q', ''],
  ]) { await gen(c, cmd); assert.equal(col(c, v)[0], want, cmd); }
  await gen(c, 'generate tt = strtrim("  a   b  ")'); assert.equal(col(c, 'tt')[0], 'a   b');
  await gen(c, 'generate tl = strltrim("  a  ") + "|" + strrtrim("  a  ") + "|"'); assert.equal(col(c, 'tl')[0], 'a  |  a|');
  await gen(c, 'generate ti = stritrim("  a   b  ")'); assert.equal(col(c, 'ti')[0], ' a b ');
  await gen(c, 'generate pr = strproper(t)'); assert.equal(col(c, 'pr')[1], "Mr. John O'Brien", 'the manual\'s example');
  await gen(c, 'generate lo = lower(s)'); await gen(c, 'generate up = upper(s)'); await gen(c, 'generate uu = ustrupper(s)');
  assert.equal(col(c, 'up')[1], 'CAFé CON LECHE', 'upper() changes only a-z'); assert.equal(col(c, 'uu')[1], 'CAFÉ CON LECHE');
  await gen(c, 'generate w2 = word(s, 2)'); assert.deepEqual(col(c, 'w2'), ['is', 'con', '', '']);
  await gen(c, 'generate full = s + " / " + string(x)'); assert.deepEqual(col(c, 'full'), ['this is this / 4.5', 'café con leche / .5', ' / .', '907-789-3939 / 12']);
});

test('regexm in if, regexs in the value; ustrregexm and ustrregexra', async () => {
  const c = await page();
  const r = await gen(c, 'generate area = regexs(1) if regexm(s, "^([0-9]+)-([0-9]+)-([0-9]+)$")');
  assert.deepEqual(col(c, 'area'), ['', '', '', '907']); assert.match(r.text, /3 missing values generated/);
  await gen(c, 'generate tag = ustrregexm(t, "#\\w+")'); assert.deepEqual(col(c, 'tag'), [0, 0, 0, 1]);
  await gen(c, 'generate v = ustrregexra(s, "[aeiou]", "")'); assert.equal(col(c, 'v')[0], 'ths s ths');
});

test('if conditions, replace, count and keep take text functions', async () => {
  const c = await page();
  const k = await gen(c, 'count if strpos(lower(s), "con") > 0'); assert.match(k.text, /\b1\b/);
  await gen(c, 'generate y = 1 if strlen(s) > 12'); assert.deepEqual(col(c, 'y').map(v => Number.isNaN(v) ? null : v), [null, 1, null, null]);
  await gen(c, 'replace s = upper(s) if id == 1'); assert.equal(col(c, 's')[0], 'THIS IS THIS');
  await gen(c, 'replace s = s + "!" in 2/3'); assert.deepEqual(col(c, 's').slice(1, 3), ['café con leche!', '!']);
  const kp = await gen(c, 'keep if strlen(s) > 1'); assert.match(kp.text, /\(1 observation deleted\)/);   // build .154: Stata's line
});

test('wrong types and unknown functions give Stata-style messages and change nothing', async () => {
  const c = await page(), names = c._raw.names.length;
  for (const [cmd, re] of [['generate a = strlen(x)', /type mismatch/], ['generate b = strpos(s, 5)', /type mismatch/], ['generate float c2 = lower(s)', /type mismatch/],
    ['replace x = lower(s)', /type mismatch/], ['generate d = substr(s, 1)', /takes 3 arguments/], ['generate e = regexm(s, "(")', /not valid/]]) {
    const r = await V.run(c, cmd); assert.match(r.error, re, cmd);
  }
  assert.equal(c._raw.names.length, names);
});

test('the R line for a text function', async () => {
  const c = await page();
  await gen(c, 'generate n = strlen(s)'); await gen(c, 'generate f = substr(s, -3, .)');
  const R = c.state.conLog.map(d => c.cmdText(d, 'r'));
  assert.equal(R[0], 'df$n <- with(df, nchar(s, type = "bytes"))');
  assert.equal(R[1], 'df$f <- with(df, substr(s, nchar(s) - 2, nchar(s)))');
});
