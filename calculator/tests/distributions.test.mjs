// Every p-value, critical value and confidence interval in the calculator goes through a handful of distribution
// functions. Each is scored here against 20-digit references computed with mpmath in 50-digit arithmetic
// (tests/data/dist-reference.json, made by tests/r/dist-reference.py), as the number of correct significant digits
// (log relative error, capped at 15). The floors are what build .122 reaches, rounded down: a change that loses
// digits fails. R 4.3 on the same references: VALIDATION.md.
//   app:    the page's own functions (Stata console, Descriptives, Compare means, Regression, Two variables)
//   engine: the Tests menu's engine (src/engine/lib/dist.mjs, a port of R's nmath)
// node --test calculator/tests/distributions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + zlib.gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const D = await import('../src/engine/lib/dist.mjs');
const ref = JSON.parse(fs.readFileSync(new URL('./data/dist-reference.json', import.meta.url), 'utf8'));
const LRE = (est, cert) => { if (!Number.isFinite(est)) return 0; if (est === cert) return 15; const e = cert === 0 ? Math.abs(est) : Math.abs(est - cert) / Math.abs(cert); return Math.max(0, Math.min(15, -Math.log10(e))); };

// [reference set, function, floor for the worst case, floor for the median]
const FAM = {
  'app pZ: normal, two-sided p': ['z2', r => E.pZ(+r[0]), 15, 15],
  'app pT: t, two-sided p': ['t2', r => E.pT(+r[0], +r[1]), 10, 14],
  'app pChi2: chi-square, upper p': ['chi2u', r => E.pChi2(+r[0], +r[1]), 12, 14],
  'app pF: F, upper p': ['Fu', r => E.pF(+r[0], +r[1], +r[2]), 11, 14],
  'app critInv: t critical value': ['qt2', r => E.critInv(+r[0], +r[1]), 11, 14],
  'app ttCritical: t critical value': ['qt2', r => E.ttCritical(+r[0], +r[1]), 11, 14],
  'engine pnorm': ['z2', r => 2 * D.pnorm(-Math.abs(+r[0])), 15, 15],
  'engine pt': ['t2', r => 2 * D.pt(-Math.abs(+r[0]), +r[1]), 10, 14],
  'engine pchisq': ['chi2u', r => D.pchisq(+r[0], +r[1], false), 12, 14],
  'engine pf': ['Fu', r => D.pf(+r[0], +r[1], +r[2], false), 11, 14],
  'engine qt': ['qt2', r => D.qt(1 - +r[0] / 2, +r[1]), 11, 14],
  'engine qnorm': ['qz', r => D.qnorm(+r[0]), 14, 14],
  'engine qchisq': ['qchi2', r => D.qchisq(+r[0], +r[1]), 14, 14],
  'engine qf': ['qF', r => D.qf(+r[0], +r[1], +r[2]), 13, 14],
  'engine pbinom': ['binom', r => D.pbinom(+r[0], +r[1], +r[2]), 13, 14],
  'engine ppois': ['pois', r => D.ppois(+r[0], +r[1]), 13, 14],
  'engine dhyper': ['hyper', r => D.dhyper(+r[0], +r[1], +r[2], +r[3]), 14, 14],
};
for (const [name, [key, f, worst, median]] of Object.entries(FAM)) test(name + ' (' + ref[key].length + ' points)', () => {
  const sc = ref[key].map(r => { const cert = Number(r[r.length - 1]); return { r, l: cert < 1e-300 ? 15 : LRE(f(r), cert) }; }).sort((a, b) => a.l - b.l);
  const med = sc[Math.floor(sc.length / 2)].l;
  assert.ok(sc[0].l >= worst, 'worst case ' + sc[0].r.slice(0, -1).join(', ') + ': ' + sc[0].l.toFixed(2) + ' correct digits, expected at least ' + worst);
  assert.ok(med >= median, 'median ' + med.toFixed(2) + ' correct digits, expected at least ' + median);
});

// build .122: the t critical value searched only up to 300, so a 99.9% interval with 2 observations (df = 1, t = 636.6)
// came out at less than half its width
test('critical values beyond 300 (df = 1 at 99.9% and 99.99%)', () => {
  assert.ok(Math.abs(E.critInv(0.001, 1) - 636.6192487687196) < 1e-9);
  assert.ok(Math.abs(E.critInv(0.0001, 1) - 6366.197671315937) < 1e-7);
});
