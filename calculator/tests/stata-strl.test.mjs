// Stata files with long text (strL) and dates: node --test calculator/tests/stata-strl.test.mjs
// The test files were written by R haven 2.5 (Stata 13 / 14 / 15+ = releases 117 / 118 / 119) from known values.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + zlib.gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const read = async f => { const b = fs.readFileSync(new URL('data/' + f, import.meta.url)); return E.parseDTA(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {}); };
const long = i => Array(70 + i).fill('Buenos días, la economía — mañanera ' + i + '. ').join('');

for (const v of [13, 14, 15]) test('Stata ' + v + ': long text (strL) is read in full, with accents; dates are dates', async () => {
  const d = await read('stata-strl-v' + v + '.dta'), col = n => Array.from(d.cols[d.names.indexOf(n)].a);
  assert.deepEqual(d.names, ['id', 'text', 'short', 'day', 'when', 'mon']);
  assert.deepEqual(col('text'), [long(1), long(2), '', long(4)], 'every strL text complete (2,769–2,886 characters), the empty one empty');
  assert.deepEqual(col('short'), ['a', 'ñ', 'c', 'd']);
  assert.deepEqual(col('day'), ['2018-12-04', '2024-10-01', '', '1958-03-07'], '%td');
  assert.deepEqual(col('when'), ['2019-01-02 07:30:00', '2024-10-01', '', '2025-08-22 23:59:59'], '%tc');
  assert.deepEqual(col('mon'), ['2019-01', '2024-11', '', '1960-01'], '%tm');
  assert.deepEqual(col('id'), [1, 2, 3, 4]);
});

// build .123: Stata's own release-117 files record 0 as the position of <variable_labels> in the map (all 20 release-117
// example files from stata-press.com do); the labels were then read from the file header. Each section is now found by
// its tag when the map entry does not point to it.
test('Stata 13 (release 117): variable labels are read even when the map gives 0 for <variable_labels>', async () => {
  const src = fs.readFileSync(new URL('data/stata-strl-v13.dta', import.meta.url)), b = Buffer.from(src);
  const at = b.indexOf('<variable_labels>') + '<variable_labels>'.length; b.write('Identifier', at, 'latin1');
  const mp = b.indexOf('<map>') + 5; b.writeBigUInt64LE(0n, mp + 7 * 8);
  const d = await E.parseDTA(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), () => {});
  assert.equal(d.labels[0], 'Identifier'); assert.equal(d.labels[1], '');
  assert.deepEqual(Array.from(d.cols[d.names.indexOf('id')].a), [1, 2, 3, 4], 'the data still read');
});
