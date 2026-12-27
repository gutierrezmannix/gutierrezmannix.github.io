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
const ABS = { reg: 'F(9, 41) = 5.40, Prob > F = 0.0001', yr: 'F(11, 36) = 5.95, Prob > F = 0.0000', both: 'F(9, 36) = 6.27, Prob > F = 0.0000' };
const STRONG = strong(4711, 5), HUGE = strong(1905, 12); await dump('strong', STRONG); await dump('huge', HUGE);

// R: the integral over each panel's effect on a grid of 20001 points, maximized with optim()
test('a strong panel effect and large counts: xtpoisson, normal finds the maximum', async () => {
  const c = await load(STRONG); await ok(c, 'xtset id t'); const t = await ok(c, 'xtpoisson n x, normal');
  near(await val(c, 'e(ll)'), -352.123, 1e-4, 'll'); near(await val(c, '_b[x]'), 0.328607, 1e-3, 'x'); near(await val(c, '_b[_cons]'), -0.136345, 0.03, '_cons'); near(await val(c, 'e(sigma_u)'), 2.327778, 2e-3, 'sigma_u'); assert.ok(await val(c, '_se[_cons]') > 0.3); assert.doesNotMatch(t, /integration points (are|no)/);
});

test('a panel effect too large for the integration points: the maximum of the integral, and a line that says so', async () => {
  const c = await load(HUGE); await ok(c, 'xtset id t');
  for (const [m, ll, b, sg] of [['xtlogit', -43.842805875, 1.441865506, 27.157199961], ['xtprobit', -43.857297646, 0.816691806, 15.208513902]]) {
    const t = await ok(c, m + ' b x'); near(await val(c, 'e(ll)'), ll, 1e-7, m + ' ll'); near(await val(c, '_b[x]'), b, 1e-5, m + ' x'); near(await val(c, 'e(sigma_u)'), sg, 1e-4, m + ' sigma_u'); assert.match(t, /\(with 12 integration points no maximum is found: too few for a panel effect/);
  }
});

test('averaged probabilities over a very large panel effect: predict and margins say that the points miss them', async () => {
  const c = await load(HUGE); await ok(c, 'xtset id t'); await ok(c, 'xtlogit b x'); const t = await ok(c, 'margins, dydx(x)'), m = t.match(/effects\s+on\s+them\s+by\s+(\d+)\s+percent/); assert.ok(m && Number(m[1]) > 50, t);
  assert.match(await ok(c, 'predict p, pr'), /\(using 12 quadrature points\)\n\(with a panel effect this large/);
  await ok(c, 'gen near = x > 0 & t < 4'); const d = await load(STRONG); await ok(d, 'xtset id t'); await ok(d, 'gen y = x + t/3 > .8'); await ok(d, 'xtlogit y t'); assert.doesNotMatch(await ok(d, 'margins, dydx(t)'), /panel effect/);
});

test('few integration points and no panel effect: the zero variance is not called a large one', async () => {
  const { u, z } = lcg(77), L = ['id,t,x,b']; for (let g = 1; g <= 40; g++) for (let t = 1; t <= 5; t++) { const x = z().toFixed(3); L.push([g, t, x, u() < 1 / (1 + Math.exp(-0.8 * x)) ? 1 : 0].join(',')); }
  const c = await load(L.join('\n') + '\n'); await ok(c, 'xtset id t'); for (const m of ['xtlogit b x, re intpoints(7)', 'xtprobit b x, re intpoints(5)', 'xtlogit b x']) assert.doesNotMatch(await ok(c, m), /integration points (are|no)|no maximum/);
});

// R: anova() of the two regressions with indicators; the panel effects of reg are given by those of id
test('absorb(): the test with the absorbed variables in both models, and degrees of freedom counted twice', async () => {
  const { z } = lcg(909), L = ['id,yr,reg,x,y']; for (let g = 1; g <= 12; g++) { const a = z(); for (let t = 1; t <= 3 + g % 4; t++) { const x = z().toFixed(3); L.push([g, 2000 + t, 1 + g % 3, x, (1 + 0.5 * x + a + 0.2 * t + z()).toFixed(3)].join(',')); } }
  const c = await load(await dump('absorb', L.join('\n') + '\n')); await ok(c, 'xtset id yr');
  for (const [v, f] of [['reg', ABS.reg], ['yr', ABS.yr], ['yr reg', ABS.both]]) { const t = (await ok(c, 'xtreg y x, fe absorb(' + v + ')')).replace(/\s+/g, ' '); assert.ok(t.includes(f), v + ': ' + t.slice(-600)); assert.equal(/freedom are taken twice/.test(t), v !== 'yr', v); }
});

test('an outcome that never changes within a panel: no finite panel effect, and the console says why', async () => {
  const { z } = lcg(31), L = ['id,t,x,b']; for (let g = 1; g <= 40; g++) for (let t = 1; t <= 5; t++) L.push([g, t, z().toFixed(3), g > 20 ? 1 : 0].join(','));
  const c = await load(L.join('\n') + '\n'); await ok(c, 'xtset id t'); for (const m of ['xtlogit b x', 'xtprobit b x']) { const r = await run(c, m); assert.match(r.error || r.text.replace(/\s+/g, ' '), /never changes within a panel/, m); }
});

// [R] test, the technical note after example 10: with inconsistent constraints the one dropped is the one whose variance is used up
// first when the largest variance enters first. Here the same three constraints on made-up data
test('test with one constraint too many: the largest variance enters first; contrast says what an empty cell does', async () => {
  const { z, u } = lcg(5150), L = ['g,h,x,y,id,t']; for (let i = 0; i < 90; i++) { const g = 1 + Math.floor(3 * u()), h = 1 + Math.floor(3 * u()); if (g === 2 && h === 3) continue; const x = z().toFixed(3); L.push([g, h, x, (g + 0.5 * x + z()).toFixed(3), 1 + i % 18, 1 + Math.floor(i / 18)].join(',')); }
  const c = await load(L.join('\n') + '\n'); await ok(c, 'regress y x i.g'); const v = []; for (const k of ['_se[2.g]', '_se[3.g]']) v.push(await val(c, k)); await ok(c, 'lincom 2.g - 3.g'); const d = await val(c, 'r(se)');
  const t = await ok(c, 'test (2.g = 3.g) (2.g = 20) (3.g = 21)'), var3 = [d, v[0], v[1]].map(s => s * s); assert.match(t, /Constraint \d dropped/); const first = var3.indexOf(Math.max(...var3)), out = Number(t.match(/Constraint (\d) dropped/)[1]) - 1; assert.notEqual(out, first);
  await ok(c, 'regress y i.g##i.h'); assert.match(await ok(c, 'contrast g'), /\(not testable\)[^]*contrast g, emptycells\(reweight\)/); assert.doesNotMatch(await ok(c, 'contrast g, emptycells(reweight)'), /not testable/);
  await ok(c, 'gen w = mod(id, 3)'); await ok(c, 'xtset id t'); await ok(c, 'xtreg y i.w x, fe'); assert.doesNotMatch(await ok(c, 'contrast w'), /emptycells/);
});
