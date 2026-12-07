// Build .124: the console's post-estimation commands (test, testparm, estat ic, predict, margins dydx() / at()) and
// the models it fits itself (multiway clustering, noconstant, probit with factors, poisson with exposure(), nbreg,
// oprobit, glm with a cloglog link), on a synthetic dataset, against R (tests/r/post-estimation-reference.R: lm,
// sandwich::vcovCL, glm, MASS, numDeriv for the observed information and the delta method). Each number the console
// prints must agree with R's to the precision printed. Runs offline (the data are generated, not downloaded).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { open, run, rowNumbers, valueOf } from './validation/runner.mjs';

const ref = JSON.parse(fs.readFileSync(new URL('./data/post-estimation-reference.json', import.meta.url), 'utf8'));
const csv = fs.readFileSync(new URL('./data/post-estimation.csv', import.meta.url));
// a printed number agrees with R when it is R's value rounded to the printed digits (half a unit, plus a hair)
const unit = s => { const t = String(s).toLowerCase(); if (t.includes('e')) { const [m, e] = t.split('e'); return Math.pow(10, Number(e) - ((m.split('.')[1] || '').length)); } return Math.pow(10, -((t.split('.')[1] || '').length)); };
const near = (got, want, what) => { assert.ok(got != null, what + ': not printed'); const g = Number(String(got).replace(/,/g, '')); assert.ok(Math.abs(g - want) <= 0.6 * unit(got) + 1e-12, what + ': printed ' + got + ', R ' + want); };
const rowIs = (text, lab, wants, what) => { const r = rowNumbers(text, lab); assert.ok(r, what + ': row ' + lab + ' not found\n' + text); wants.forEach((w, i) => { if (w != null) near(r[i], w, what + ' ' + lab + ' col ' + (i + 1)); }); };
async function session() { const c = await open(csv, 'post-estimation.csv'); const go = async cmd => { const o = await run(c, cmd); assert.equal(o.error, '', cmd + ': ' + o.error); return o.text; }; return go; }

test('regress, test, testparm, estat ic, predict', async () => {
  const go = await session(), R = ref.reg;
  const t = await go('regress y x1 x2 i.g');
  rowIs(t, 'x1', [R.b[0], R.se[0]], 'regress'); rowIs(t, 'x2', [R.b[1], R.se[1]], 'regress'); rowIs(t, '2', [R.b[2], R.se[2]], 'regress'); rowIs(t, '3', [R.b[3], R.se[3]], 'regress'); rowIs(t, '_cons', [R.b[4], R.se[4]], 'regress');
  near(valueOf(await go('test x1 x2'), 'F(   2,   395)'), R.F_x1x2, 'test x1 x2');
  near(valueOf(await go('testparm i.g'), 'F(   2,   395)'), R.F_g, 'testparm i.g');
  near(valueOf(await go('test x1 - 2*x2 = 0.5'), 'F(   1,   395)'), R.F_eq, 'test x1 - 2*x2 = .5');
  // Stata's estat ic counts the coefficients (5) — R's AIC(lm) also counts the residual variance (6); R's log likelihoods
  rowIs(await go('estat ic'), '.', [400, R.ll0, R.ll, 5, -2 * R.ll + 10, -2 * R.ll + 5 * Math.log(400)], 'estat ic');
  await go('predict yhat');
  rowIs(await go('summarize yhat'), 'yhat', [400, R.fit_mean, R.fit_sd], 'predict');
});

test('regress with multiway clustering and with noconstant', async () => {
  const go = await session(), C = ref.cl2, Z = ref.nocons;
  const t = await go('regress y x1 x2, vce(cluster cl1 cl2)');
  rowIs(t, 'x1', [C.b[0], C.se[0]], 'cluster'); rowIs(t, 'x2', [C.b[1], C.se[1]], 'cluster'); rowIs(t, '_cons', [C.b[2], C.se[2]], 'cluster');
  assert.ok(valueOf(t, 'F(2, ' + C.df_r + ')') != null, 'the F test uses min(G) - 1 = ' + C.df_r + ' df');
  const u = await go('regress y x1, noconstant');
  rowIs(u, 'x1', [Z.b[0], Z.se[0]], 'noconstant'); near(valueOf(u, 'R-squared'), Z.r2, 'uncentered R-squared'); near(valueOf(u, 'F(1, 399)'), Z.F, 'noconstant F');
});

test('probit with a factor; logit with margins dydx() and at()', async () => {
  const go = await session(), P = ref.probit, L = ref.logit;
  const t = await go('probit yb x1 i.g');
  rowIs(t, 'x1', [P.b[0], P.se[0]], 'probit'); rowIs(t, '2', [P.b[1], P.se[1]], 'probit'); rowIs(t, '3', [P.b[2], P.se[2]], 'probit'); rowIs(t, '_cons', [P.b[3], P.se[3]], 'probit');
  near(valueOf(t, 'Log likelihood'), P.ll, 'probit ll');
  await go('logit yb x1 x2');
  rowIs(await go('margins, dydx(x1)'), 'x1', [L.ame, L.ame_se], 'margins dydx');
  const a = await go('margins, at(x1=(0 1))'); rowIs(a, '1', [L.at0, L.at0_se], 'margins at'); rowIs(a, '2', [L.at1, L.at1_se], 'margins at');
});

test('poisson with exposure(), nbreg, oprobit, glm cloglog', async () => {
  const go = await session(), Po = ref.poisson, Nb = ref.nbreg, O = ref.oprobit, G = ref.cloglog;
  const p = await go('poisson cnt x1, exposure(ex)');
  rowIs(p, 'x1', [Po.b[0], Po.se[0]], 'poisson'); rowIs(p, '_cons', [Po.b[1], Po.se[1]], 'poisson'); near(valueOf(p, 'Log likelihood'), Po.ll, 'poisson ll');
  const n = await go('nbreg cnt x1');
  rowIs(n, 'x1', [Nb.b[0], Nb.se[0]], 'nbreg'); rowIs(n, '_cons', [Nb.b[1], Nb.se[1]], 'nbreg'); rowIs(n, '/lnalpha', [Nb.lnalpha, Nb.lnalpha_se], 'nbreg'); near(valueOf(n, 'Log likelihood'), Nb.ll, 'nbreg ll');
  const o = await go('oprobit ord x1 x2');
  rowIs(o, 'x1', [O.b[0], O.se[0]], 'oprobit'); rowIs(o, 'x2', [O.b[1], O.se[1]], 'oprobit'); [0, 1, 2].forEach(k => rowIs(o, '/cut' + (k + 1), [O.cuts[k], O.cut_se[k]], 'oprobit'));
  near(valueOf(o, 'Log likelihood'), O.ll, 'oprobit ll');
  const g = await go('glm yb x1, family(binomial) link(cloglog)');
  rowIs(g, 'x1', [G.b[0], G.se[0]], 'glm'); rowIs(g, '_cons', [G.b[1], G.se[1]], 'glm'); near(valueOf(g, 'Deviance'), G.dev, 'glm deviance'); near(valueOf(g, 'Log likelihood'), G.ll, 'glm ll');
});
