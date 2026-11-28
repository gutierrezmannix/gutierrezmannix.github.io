// Build .115: the SEM and text-analysis audit against lavaan 0.7-3 and quanteda (quanteda.textstats 0.97.2,
// quanteda.textmodels 0.9.10, nsyllable 1.0.1). Reference values are in tests/data/sem-text-audit.json.
//   node --test calculator/tests/sem-text-audit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const here = path.dirname(fileURLToPath(import.meta.url));
const page = fs.readFileSync(path.join(here, '../index.html'), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const read = f => fs.readFileSync(path.join(here, '../src', f), 'utf8');
const T = await import('data:text/javascript;base64,' + Buffer.from(['text-lab-data.mjs', 'text-lab-syl.mjs', 'text-lab-stem.mjs', 'text-lab-engine.mjs'].map(read).join('\n')).toString('base64'));
const R = JSON.parse(fs.readFileSync(path.join(here, 'data/sem-text-audit.json'), 'utf8'));
const one = v => Array.isArray(v) ? v[0] : v;
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), what + ': ' + a + ' vs ' + b);

// the seeded, skewed two-factor data the lavaan reference was computed on
let s = 20261128; const u = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) + 0.5) / 4294967296; };
const z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
const rows = [];
for (let i = 0; i < 400; i++) { const f1 = z(), f2 = 0.5 * f1 + 0.8 * z(), e = () => (Math.exp(0.7 * z()) - Math.exp(0.245)); rows.push([1 + f1 + 0.7 * e(), 2 + 0.8 * f1 + 0.8 * e(), 3 + 0.9 * f1 + 0.6 * e(), 1 + f2 + 0.7 * e(), 2 + 1.2 * f2 + 0.9 * e(), 3 + 0.7 * f2 + 0.8 * e()].map(v => Math.round(v * 1e6) / 1e6)); }
const cols = [0, 1, 2, 3, 4, 5].map(j => Float64Array.from(rows, r => r[j])), names = ['x1', 'x2', 'x3', 'x4', 'x5', 'x6'];

test('ADF is lavaan\'s estimator = "WLS": covariances with N - 1, intercepts fitted with them, (N - 1) F', () => {
  const fit = E.semFit(cols, names, { factors: [{ name: 'F1', items: [0, 1, 2], marker: 0 }, { name: 'F2', items: [3, 4, 5], marker: 0 }], paths: [], zero: [], method: 'adf' });
  for (const k of ['chisq', 'cfi', 'tli', 'rmsea']) near(fit[k], one(R.sem.fit[k]), 1e-5, k);
  near(fit.srmr, one(R.sem.fit.srmr_bentler_nomean), 1e-5, 'srmr (no means)');
  const pe = R.sem.pe, F = ['F1', 'F2'];
  const key = r => r.type === 'lam' ? F[r.f] + '=~' + names[r.i] : r.type === 'psi' ? F[Math.max(r.i, r.j)] + '~~' + F[Math.min(r.i, r.j)] : r.type === 'theta' ? names[r.i] + '~~' + names[r.i] : names[r.i] + '~1';
  for (const r of fit.est) {
    const k = key(r), x = pe.find(q => q.lhs + q.op + (q.rhs || '') === k) || pe.find(q => q.rhs + q.op + q.lhs === k);
    assert.ok(x, 'no lavaan row for ' + k);
    near(r.est, x.est, 1e-5, k + ' estimate');
    if (!r.fixed) near(r.se, x.se, 1e-4, k + ' SE');
  }
});

test('a saturated model (df = 0) reports CFI = TLI = 1, as lavaan and Stata', () => {
  const fit = E.semFit(cols.slice(0, 3), names.slice(0, 3), { factors: [{ name: 'F', items: [0, 1, 2], marker: 0 }], paths: [], zero: [], method: 'ml' });
  assert.equal(fit.df, 0); assert.equal(fit.cfi, 1); assert.equal(fit.tli, 1);
});

test('Wordfish matches textmodel_wordfish (priors c(Inf, Inf, 3, 1), dir = c(1, 2))', () => {
  const g = T.tlWordfish(R.M, { dir: [0, 1] }); let r; while (!(r = g.next()).done); const W = r.value;
  W.theta.forEach((v, i) => near(v, R.wf.theta[i], 1e-4, 'theta ' + i));
  W.se.forEach((v, i) => near(v, R.wf.se[i], 1e-3, 'se ' + i));
});

test('keyness uses textstat_keyness defaults (Yates only when an expected count is under 5, no Williams; exact = conditional MLE)', () => {
  const tc = Float64Array.from(R.key.a), rc = Float64Array.from(R.key.b);
  for (const m of ['chi2', 'lr', 'exact', 'pmi']) {
    const K = T.tlKeyness(tc, rc, { measure: m, minCount: 0 }), ref = R.key.ref[m];
    for (const row of K.rows) {
      const v = m === 'exact' ? row.or : row.stat, q = ref.stat[row.f];
      if (q == null) { assert.ok(v === Infinity || v === 0, m + ' feature ' + row.f + ' should be 0 or Inf: ' + v); continue; }   // R's Inf is null in JSON
      near(v, q, m === 'exact' ? 2e-4 : 1e-9, m + ' feature ' + row.f);   // fisher.test's own root finder stops at about 1e-4
      if (m !== 'pmi') near(row.p, ref.p[row.f], 1e-6, m + ' p, feature ' + row.f);
    }
  }
});

test('dendrogram leaf order is hclust\'s', () => {
  const D = Float64Array.from(R.D), n = Math.round(Math.sqrt(D.length));
  for (const m of ['single', 'complete', 'average', 'ward.D2']) assert.deepEqual(T.tlHclust(D, n, m).order.map(x => x + 1), R.hc[m], m);
});

test('English syllables and Flesch reading ease are textstat_readability\'s (nsyllable)', () => {
  const en = ['The government said the program will help many families in the next year.', 'Security is a big problem. People are afraid of violence in the cities!', 'Health care reform remains a controversial and complicated political question.'];
  const S = T.tlTextStats(T.tlTokenize(en), en, { lang: 'en' });
  Array.from(S.read).forEach((v, i) => near(v, R.flesch[i], 1e-9, 'Flesch ' + i));
  const C = T.tlTokenize(R.words.join(' . ').split(' . '));
  R.words.forEach((w, i) => { const t = C.types.indexOf(w.toLowerCase()); if (t < 0) return; const ref = R.syl[i] == null ? 1 : R.syl[i]; const S1 = T.tlTextStats(T.tlTokenize([w + '.']), [w + '.'], { lang: 'en' }); const syl = (206.835 - 1.015 * 1 - S1.read[0]) / 84.6; if (S1.tokens[0] === 1) near(syl, ref, 1e-9, 'syllables of ' + w); });
});

test('links with capital letters are links; Unicode hyphens join a word', () => {
  const C = T.tlTokenize(['ver Https://Example.com/x y WWW.gob.mx z', 'la pre‑campaña']);
  assert.deepEqual(C.types.filter((t, i) => C.kind[i] === 4), ['https://example.com/x', 'www.gob.mx']);
  assert.ok(C.types.includes('pre-campaña'));
});
