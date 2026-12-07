// Validation against published answers: every case in tests/validation/cases runs the commands of a worked example
// (Stata 19 manuals, lavaan's tutorial models) in the calculator's Stata console, on the example's own dataset, and
// compares each number the source printed with what the calculator prints, within one unit of the last printed digit.
// The datasets are not in the repository (they belong to their publishers); they are downloaded once into
// tests/validation/.cache/ when this test runs. Offline, those cases are skipped.
// Cases marked "gap" are things the calculator cannot run yet (it refuses them); they are listed, not run. Cases marked
// "known" are documented differences not fixed yet: they run and report as to-do, without failing the suite.
// VALIDATION.md lists both.
// node --test calculator/tests/validation/                    (GM26_VALIDATION=<filter> runs a subset)
import test from 'node:test';
import assert from 'node:assert/strict';
import { cases, runCase } from './runner.mjs';

const only = process.env.GM26_VALIDATION || '';
for (const cs of cases().filter(c => !only || c.file.includes(only))) {
  const name = cs.file.replace(/\.json$/, '') + ' — ' + ((cs.source && (cs.source.title + ', ' + cs.source.where)) || cs.id);
  if (cs.status === 'gap') { test(name, { skip: 'not supported yet: ' + (cs.note || '') }, () => {}); continue; }
  test(name, { timeout: 600000, todo: cs.status === 'known' ? 'documented difference, not fixed yet: ' + (cs.note || '') : undefined }, async t => {
    const r = await runCase({ ...cs, status: 'ok' });
    if (r.status === 'skipped') { t.skip(r.skipped); return; }
    assert.equal(r.problems.length, 0, r.problems.join('\n'));
    assert.ok(r.checked > 0, 'no numbers were checked');
  });
}
