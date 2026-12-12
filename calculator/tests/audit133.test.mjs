// Build .133: the 24 fixes of the calculator audit (tab by tab, button by button).
// Each test types the commands a student would and checks what the console prints or what the data become.
// node --test calculator/tests/audit133.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, run, load } from './validation/runner.mjs';

const CSV = 'id,x,z,y,g\n1,1,0,0,a\n2,2,3,0,b\n3,7,1,1,a\n4,9,2,1,b\n5,4,8,0,a\n6,8,5,1,b\n';
const page = () => open(Buffer.from(CSV), 'd.csv');
const col = (c, v) => Array.from(c._raw.cols[c._raw.names.indexOf(v)].a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('fix 1: generate with multi-argument functions', async () => {
  const c = await page();
  assert.equal((await run(c, 'generate a = cond(x > 5, 1, 0)')).error, '');
  assert.deepEqual(col(c, 'a'), [0, 0, 1, 1, 0, 1]);
  assert.equal((await run(c, 'generate b = max(x, z)')).error, '');
  assert.deepEqual(col(c, 'b'), [1, 3, 7, 9, 8, 8]);
});

test('fix 2: logit says so when the outcome is predicted perfectly', async () => {
  const c = await page();
  assert.match((await run(c, 'logit y x')).error, /predicts data perfectly/);
});

test('fix 3: Save as .dta keeps float storage', async () => {
  const { E } = await load();
  const c = await page();
  await run(c, 'generate w = x / 3');
  const { bytes } = E.writeDTA(c._raw);
  const back = await E.parseDTA(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), () => {});
  assert.ok(back.names.includes('w'));
  assert.equal((back.stype || {}).w, 'float');
});

test('fix 4 and 24: a do-file stops at the first error and rings the bell once', async () => {
  const c = await page(); c._notes = [];
  let inW = false; const orig = c.setState.bind(c);
  c.setState = (p, cb) => { orig(p, cb); if (inW) return; inW = true; try { c.noteWatch(); } catch (e) {} inW = false; };
  c.cpRunMany('summarize x\nnosuchcmd\ngenerate later = 1');
  await sleep(1500);
  assert.ok(!c._raw.names.includes('later'), 'the line after the error did not run');
  assert.equal(c._notes.length, 1);
  assert.match(c._notes[0].text, /^Do-file stopped at line 2 of 3/);
  c._notes = [];
  c.cpRunMany('summarize x\ntab g');
  await sleep(1500);
  assert.deepEqual(c._notes.map(n => n.text), ['Do-file ran 2 lines']);
});

test('fix 6: drop removes a variable', async () => {
  const c = await page();
  await run(c, 'drop z');
  assert.ok(!c._raw.names.includes('z'));
});

test('fix 7: histogram runs as typed', async () => {
  const c = await page();
  assert.equal((await run(c, 'histogram x')).error, '');
});

test('fix 10: if conditions use the generate functions', async () => {
  const c = await page();
  assert.match((await run(c, 'count if max(x, z) > 5')).text, /^\s*4\s*$/m);
});

test('fix 11: tabi prints the table and list prints rows', async () => {
  const c = await page();
  const t = (await run(c, 'tabi 10 20 \\ 30 40')).text;
  assert.match(t, /Total \|\s+40\s+60 \|\s+100/);
  const l = (await run(c, 'list id x in 1/2')).text;
  assert.match(l, /1\. \|\s+1\s+1 \|/);
  assert.match(l, /2\. \|\s+2\s+2 \|/);
});

test('fix 17: generate stores float %9.0g, as describe shows', async () => {
  const c = await page();
  await run(c, 'generate a = x / 3');
  assert.match((await run(c, 'describe a')).text, /^a\s+float\s+%9\.0g/m);
  assert.equal(col(c, 'a')[0], Math.fround(1 / 3));
});

test('fix 21: auto-screen says which codes it treats as missing', async () => {
  const { E } = await load();
  let csv = 'id,inc\n'; for (let i = 1; i <= 40; i++) csv += i + ',' + (i % 10 === 0 ? 99 : (i % 5) + 1) + '\n';
  const c = await open(Buffer.from(csv), 's.csv');
  c.state = { ...c.state, autoScreen: true, conLog: [], cols: c._raw.names.map((_, i) => E.profileCol(c._raw, i, true)) };
  c.cqAutoNote();
  const d = c.state.conLog.at(-1);
  assert.equal(d.stata, 'mvdecode inc, mv(99)');
  assert.match(d.r, /df\$inc\[df\$inc %in% c\(99\)\] <- NA/);
});

test('fix 24: merge, append, reshape and duplicates are on the Data menu, not the Tests menu', async () => {
  const c = await page();
  const out = {}; try { c.renderVals?.(); } catch (e) {}
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/app/component.js', import.meta.url), 'utf8');
  assert.match(src, /\['Merge \/ join datasets \(merge\)', 'merge'\]/);
  assert.match(src, /groups\.filter\(\(\[title\]\)=>title!=='Data management'\)/);
  assert.ok(!/Ancova/.test(src), 'the method is called ANCOVA everywhere');
});
