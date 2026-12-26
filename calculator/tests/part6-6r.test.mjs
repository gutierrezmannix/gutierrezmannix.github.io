// Build .156, review: rules of the panel commands tried on data of another shape than the check pack's:
//   node --test calculator/tests/part6-6r.test.mjs
// All data are made up here; the references come from R 4.3 (lme4, or the formula written out) unless a test says otherwise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run } from './validation/runner.mjs';

const lcg = s => { const u = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }; return { u, z: () => { let t = 0; for (let k = 0; k < 12; k++) t += u(); return t - 6; } }; };
const load = csv => open(Buffer.from(csv), 'review.csv');
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
const dump = async (name, csv) => { if (process.env.DUMP) (await import('node:fs')).writeFileSync(process.env.DUMP + '/' + name + '.csv', csv); return csv; };

// 40 panels of 5 rows with a panel effect of standard deviation sd: a count n and a 0/1 outcome b
function strong(seed, sd) {
  const { u, z } = lcg(seed), L = ['id,t,x,n,b'];
  for (let g = 1; g <= 40; g++) { const a = sd * z(); for (let t = 1; t <= 5; t++) { const x = z().toFixed(3), e = 0.6 * x + a, m = Math.exp(Math.min(6, 0.5 * e)); let n = 0, f = Math.exp(-m), p = f; const q = u(); while (q > f && n < 900) { n++; p *= m / n; f += p; } L.push([g, t, x, n, u() < 1 / (1 + Math.exp(-e)) ? 1 : 0].join(',')); } }
  return L.join('\n') + '\n';
}
const STRONG = strong(4711, 5), HUGE = strong(1905, 12); await dump('strong', STRONG); await dump('huge', HUGE);

// R: the integral over each panel's effect on a grid of 20001 points, maximized with optim()
test('a strong panel effect and large counts: xtpoisson, normal finds the maximum', async () => {
  const c = await load(STRONG); await ok(c, 'xtset id t'); const t = await ok(c, 'xtpoisson n x, normal');
  near(await val(c, 'e(ll)'), -352.123, 1e-4, 'll'); near(await val(c, '_b[x]'), 0.328607, 1e-3, 'x'); near(await val(c, '_b[_cons]'), -0.136345, 0.03, '_cons'); near(await val(c, 'e(sigma_u)'), 2.327778, 2e-3, 'sigma_u'); assert.ok(await val(c, '_se[_cons]') > 0.3); assert.doesNotMatch(t, /integration points (are|no)/);
});

test('a panel effect too large for the integration points: the maximum of the integral, and a line that says so', async () => {
  const c = await load(HUGE); await ok(c, 'xtset id t');
  for (const [m, ll, b, sg] of [['xtlogit', -43.842805875, 1.441865506, 27.157199961], ['xtprobit', -43.857297646, 0.816691806, 15.208513902]]) {
    const t = await ok(c, m + ' b x'); near(await val(c, 'e(ll)'), ll, 1e-7, m + ' ll'); near(await val(c, '_b[x]'), b, 1e-5, m + ' x'); near(await val(c, 'e(sigma_u)'), sg, 1e-4, m + ' sigma_u'); assert.match(t, /\(with 12 integration points no maximum is found: the panel effect is too large for them\./);
  }
});
