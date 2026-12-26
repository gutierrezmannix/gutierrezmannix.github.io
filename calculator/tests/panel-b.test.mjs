// Build .155: describing a panel (xtsum, xttab, xttrans, xtdescribe) and the estimators for time-series cross-section data
// (xtpcse, xtgls) in the console, run on the shipped bundle:
//   node --test calculator/tests/panel-b.test.mjs
// The worked examples of Stata's manual entries are validation cases (tests/validation/cases/panel: XT-xtsum, XT-xttab,
// XT-xttrans, XT-xtdescribe, XT-xtpcse, XT-xtgls). Here: made-up data, 6 units by 12 years, with the numbers of the formulas
// written out in R (least squares, Prais–Winsten in each panel, the residuals' covariance period by period), the layout line by
// line, what the models leave behind for later commands, and what bad input says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, run, runDo, logText } from './validation/runner.mjs';

// use = 0 marks the rows to leave out for an unbalanced panel with gaps
const P6 = 'id,year,spend,gdp,left,use\n' + '1,2001,19.2,1.62,1,0;1,2002,21.14,3.07,0,0;1,2003,17.37,1.13,0,1;1,2004,17.86,1.02,0,1;1,2005,18.76,1.02,0,1;1,2006,19.59,2.62,1,1;1,2007,15.92,-0.44,1,1;1,2008,16.95,0.62,0,1;1,2009,16.06,0.34,1,1;1,2010,18.04,2.43,1,1;1,2011,19.17,2.22,0,1;1,2012,15.94,-1.7,1,1;2,2001,22.52,0.55,0,1;2,2002,20.41,0.53,0,1;2,2003,20.74,2.26,1,1;2,2004,23.16,4.03,1,1;2,2005,24.39,5.61,0,0;2,2006,23.21,2.96,0,1;2,2007,22.49,3.86,0,1;2,2008,20.39,2.49,1,1;2,2009,18.1,0.4,1,1;2,2010,21.93,2.86,1,1;2,2011,21.24,2,0,1;2,2012,24.85,4.03,0,1;3,2001,20.92,1.16,1,1;3,2002,18.88,0.29,1,1;3,2003,17.68,0.06,1,1;3,2004,21.7,3.69,1,1;3,2005,20.31,0.95,0,1;3,2006,20.63,1.96,1,0;3,2007,20.45,1.06,1,0;3,2008,21.28,-0.75,1,1;3,2009,22.82,4.86,0,1;3,2010,21.54,2.79,0,1;3,2011,19.45,1.6,1,1;3,2012,24.29,3.36,0,1;4,2001,25.77,2.5,1,1;4,2002,29.78,2.41,0,1;4,2003,23.63,0.94,1,1;4,2004,23.97,2.6,0,1;4,2005,22.3,1.83,1,1;4,2006,22.12,2.94,1,1;4,2007,20.37,1.29,1,1;4,2008,19.64,1.26,0,1;4,2009,22.23,2.05,1,1;4,2010,23.31,3.68,1,1;4,2011,24.66,1.44,0,1;4,2012,25.38,3.1,1,1;5,2001,20.35,0.73,1,0;5,2002,22.06,1.76,0,1;5,2003,22.21,4.24,1,1;5,2004,18.69,0.44,1,1;5,2005,20.19,-0.1,1,1;5,2006,21.42,2.49,1,1;5,2007,19.89,2.19,0,1;5,2008,18.67,1.25,1,1;5,2009,20.54,2.53,0,1;5,2010,15.37,-0.17,1,1;5,2011,17.19,0.51,1,1;5,2012,20.69,4.32,1,0;6,2001,24.96,3.9,1,1;6,2002,25.56,3.7,0,1;6,2003,26.45,5.2,0,1;6,2004,22.71,2.81,1,1;6,2005,27.55,3.91,0,1;6,2006,27.87,4.18,0,1;6,2007,21.45,0.89,1,1;6,2008,23.74,2.53,0,1;6,2009,24.5,6.19,0,1;6,2010,25.19,4.47,0,1;6,2011,23.22,1.45,0,1;6,2012,18.18,-1.83,1,0'.split(';').join('\n');
const data = (csv = P6) => open(Buffer.from(csv), 'data.csv');
const ok = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.text; };
const shown = async (c, cmd) => { const r = await run(c, cmd); assert.equal(r.error, '', cmd); return r.added.map(d => logText(c, d)).join('\n').replace(/^\n+/, ''); };
const err = async (c, cmd, re) => { const r = await run(c, cmd); assert.match(r.error, re, cmd); assert.doesNotMatch(r.error, /undefined|NaN|is not a function|Cannot read/, cmd); };
const val = async (c, ex) => Number((await ok(c, 'display %21.0g ' + ex)).trim().split('\n')[0]);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), what + ': ' + a + ' for ' + b);
const start = async csv => { const c = await data(csv); await ok(c, 'xtset id year'); return c; };

test('xtsum: overall, between and within, their layout, and r() of the last variable', async () => {
  const c = await start();
  assert.equal(await shown(c, 'xtsum gdp left if use == 1'), `Variable         |      Mean   Std. dev.       Min        Max |    Observations
-----------------+--------------------------------------------+----------------
gdp      overall |  2.088281   1.577483       -1.7       6.19 |     N =      64
         between |             .8969785       .926   3.566364 |     n =       6
         within  |             1.346427  -.5880824   5.147281 | T-bar = 10.6667
                 |                                            |
left     overall |    .53125   .5029674          0          1 |     N =      64
         between |              .158258   .2727273         .7 |     n =       6
         within  |             .4810002    -.16875   1.258523 | T-bar = 10.6667`);
  await ok(c, 'xtsum gdp if use == 1'); for (const [k, v] of [['N', 64], ['n', 6], ['Tbar', 64 / 6], ['mean', 2.08828125], ['sd', 1.577482980752], ['min', -1.7], ['max', 6.19], ['sd_b', 0.896978484345], ['min_b', 0.926], ['max_b', 3.566363636364], ['sd_w', 1.346426873126], ['min_w', -0.588082386364], ['max_w', 5.14728125]]) near(await val(c, 'r(' + k + ')'), v, 1e-9, 'r(' + k + ')');
  assert.match(await ok(c, 'xtsum gdp'), / \|     T =      12$/m, 'T when every panel has as many rows'); const t = await ok(c, 'xtsum'); assert.equal((t.match(/overall \|/g) || []).length, 6, 'every numeric variable when none is typed');
  assert.match(await ok(c, 'xtsum L.gdp D.gdp'), /^L\.gdp {4}overall \|[\s\S]*^D\.gdp {4}overall \|/m); assert.match(await ok(c, 'xtsum gdp, i(left)'), /n = {7}2/); assert.match(await ok(c, 'xtsum gdp in 1/12'), /between \| {20}\./, 'one panel has no spread between panels');
});

test('xttab and xttrans: counts, shares and transitions, laid out as in Stata', async () => {
  const c = await start();
  assert.equal(await shown(c, 'xttab left if use == 1'), `                  Overall             Between            Within
     left |    Freq.  Percent      Freq.  Percent        Percent
----------+-----------------------------------------------------
        0 |      30     46.88         6    100.00          46.77
        1 |      34     53.13         6    100.00          53.23
----------+-----------------------------------------------------
    Total |      64    100.00        12    200.00          50.00
                                 (n = 6)`); assert.equal(await val(c, 'r(n_panels)'), 6);
  assert.equal(await shown(c, 'xttrans left if use == 1, freq'), `           |         left
      left |         0          1 |     Total
-----------+----------------------+----------
         0 |        11         16 |        27
           |     40.74      59.26 |    100.00
-----------+----------------------+----------
         1 |        16         15 |        31
           |     51.61      48.39 |    100.00
-----------+----------------------+----------
     Total |        27         31 |        58
           |     46.55      53.45 |    100.00`); assert.equal(await val(c, 'r(n_trans)'), 58); assert.equal(await val(c, 'r(n_rows)'), 2);
  const t = await shown(c, 'xttrans left if use == 1'); assert.match(t, /^ {9}0 \| {5}40\.74 {6}59\.26 \| {4}100\.00$/m); assert.doesNotMatch(t, /Key|27/, 'the shares alone without freq');
  // a missing value ends the pair; it is not skipped over
  await ok(c, 'generate l2 = left if year != 2005'); await ok(c, 'xttrans l2'); assert.equal(await val(c, 'r(n_trans)'), 6 * 9);
  // a label is cut to 8 letters
  await ok(c, 'label define s 0 "opposition" 1 "government"'); await ok(c, 'label values left s'); assert.match(await shown(c, 'xttab left'), /^ oppositi \|.*\n governme \|/m);
});

test('xtdescribe: patterns, percentiles of T_i, columns of several periods, date formats and delta()', async () => {
  const c = await start();
  assert.equal(await shown(c, 'xtdescribe if use == 1'), `      id:  1, 2, ..., 6                                      n =          6
    year:  2001, 2002, ..., 2012                             T =         12
           Delta(year) = 1 unit
           Span(year)  = 12 periods
           (id*year uniquely identifies each observation)

Distribution of T_i:   min      5%     25%       50%       75%     95%     max
                        10      10      10      10.5        11      12      12

     Freq.  Percent    Cum. |  Pattern
 ---------------------------+--------------
        1     16.67   16.67 |  ..1111111111
        1     16.67   33.33 |  .1111111111.
        1     16.67   50.00 |  1111.1111111
        1     16.67   66.67 |  11111..11111
        1     16.67   83.33 |  11111111111.
        1     16.67  100.00 |  111111111111
 ---------------------------+--------------
        6    100.00         |  XXXXXXXXXXXX`);
  assert.equal(await shown(c, 'xtdes if use == 1, p(2) w(6)'), `      id:  1, 2, ..., 6                                      n =          6
    year:  2001, 2002, ..., 2012                             T =         12
           Delta(year) = 1 unit
           Span(year)  = 12 periods
           (id*year uniquely identifies each observation)

Distribution of T_i:   min      5%     25%       50%       75%     95%     max
                        10      10      10      10.5        11      12      12

     Freq.  Percent    Cum. |  Pattern*
 ---------------------------+----------
        1     16.67   16.67 |  .22222
        1     16.67   33.33 |  122221
        4     66.67  100.00 | (other patterns)
 ---------------------------+----------
        6    100.00         |  XXXXXX
 --------------------------------------
 *Each column represents 2 periods.`);
  await ok(c, 'generate q = yq(2010, 1) + year - 2001'); await ok(c, 'xtset id q, quarterly'); let t = await ok(c, 'xtdescribe'); assert.match(t, /^ {7}q: {2}2010q1, 2010q2, \.\.\., 2012q4 +T = {9}12$/m); assert.match(t, /Delta\(q\) = 1 quarter/); assert.match(t, /100\.00 \| {2}111111111111/);
  await ok(c, 'generate y2 = 1900 + 2*year - 4002'); await ok(c, 'xtset id y2, delta(2)'); t = await ok(c, 'xtdescribe'); assert.match(t, /Delta\(y2\) = 2 units/); assert.match(t, /Span\(y2\) {2}= 12 periods/);
});

// [command, _b[gdp], _se[gdp], _b[_cons], _se[_cons], rho (the last panel's with psar1), R-squared]
const PCSE = [
  ['xtpcse spend gdp left', 1.1635719047, 0.14412422416, 19.481480857, 0.52607031742, null, 0.49530367102],
  ['xtpcse spend gdp left, c(ar1)', 0.90178359211, 0.095790622996, 20.256551224, 0.49273015392, 0.52977807194, 0.79451320964],
  ['xtpcse spend gdp left, c(psar1) rhotype(tscorr) nmk', 0.85474584196, 0.094936458057, 20.359796771, 0.41830841757, 0.60949785582, 0.96640904984],
  ['xtpcse spend gdp left, c(ar1) rho(dw) hetonly', 0.88510154469, 0.10422216282, 20.321762002, 0.49424697278, 0.57887917338, 0.8092742941],
  ['xtpcse spend gdp left, independent nmk', 1.1635719047, 0.16532251925, 19.481480857, 0.58827077397, null, 0.49530367102],
  ['xtpcse spend gdp left if use == 1', 1.3100911497, 0.17072082952, 19.219657195, 0.62561349484, null, 0.51168433042],
  ['xtpcse spend gdp left if use == 1, pairwise', 1.3100911497, 0.18127037866, 19.219657195, 0.64066638202, null, 0.51168433042],
  ['xtpcse spend gdp left if use == 1, c(ar1) pairwise', 0.96304175565, 0.12346198749, 20.17634122959, 0.56726159884, 0.49419343994, 0.80604721735],
  ['xtpcse spend gdp left if use == 1, c(ar1) pairwise np1', 0.96415257888, 0.12366643937, 20.17285928690, 0.56699132951, 0.49216201931, 0.80527016957],
  ['xtpcse spend gdp left if use == 1, c(psar1) rhotype(freg)', 0.91521369146, 0.085528897088, 20.133663773, 0.40352630956, 0.4985124543, 0.97278320109],
  ['xtpcse spend gdp left if use == 1, hetonly', 1.3100911497, 0.17443967893, 19.219657195, 0.62378711357, null, 0.51168433042],
];
test('xtpcse: coefficients, panel-corrected standard errors, rho and R-squared of the formulas in R', async () => {
  const c = await start();
  for (const [cmd, b, se, b0, se0, rho, r2] of PCSE) { await ok(c, cmd); near(await val(c, '_b[gdp]'), b, 1e-9, cmd + ' b'); near(await val(c, '_se[gdp]'), se, 1e-9, cmd + ' se'); near(await val(c, '_b[_cons]'), b0, 1e-9, cmd + ' _cons'); near(await val(c, '_se[_cons]'), se0, 1e-9, cmd + ' se of _cons'); near(await val(c, 'e(r2)'), r2, 1e-9, cmd + ' R2'); if (rho !== null) near(c._ceE.rhos[c._ceE.rhos.length - 1], rho, 1e-9, cmd + ' rho'); }
  // six of the twelve years have a row in every panel: casewise uses those alone
  await ok(c, 'xtpcse spend gdp left if use == 1'); assert.equal(await val(c, 'e(n_sigma)'), 6); assert.equal(await val(c, 'e(N_gaps)'), 2); assert.equal(await val(c, 'e(n_cv)'), 21);
});
test('xtpcse: the layout line by line, with gaps and pairwise selection, and the rhos of a few panels', async () => {
  const c = await start();
  assert.equal(await shown(c, 'xtpcse spend gdp left if use == 1, c(ar1) pairwise'), `Number of gaps in sample = 2
note: computations for rho restarted at each gap.

Prais–Winsten regression, correlated panels corrected standard errors (PCSEs)

Group variable:   id                            Number of obs     =         64
Time variable:    year                          Number of groups  =          6
Panels:           correlated (unbalanced)       Obs per group:
Autocorrelation:  common AR(1)                                min =         10
Sigma computed by pairwise selection                          avg =  10.666667
                                                              max =         12
Estimated covariances      =        21          R-squared         =     0.8060
Estimated autocorrelations =         1          Wald chi2(2)      =      98.63
Estimated coefficients     =         3          Prob > chi2       =     0.0000

------------------------------------------------------------------------------
             |           Panel-corrected
       spend | Coefficient  std. err.      z    P>|z|     [95% conf. interval]
-------------+----------------------------------------------------------------
         gdp |   .9630418    .123462     7.80   0.000     .7210607    1.205023
        left |  -1.007697    .391295    -2.58   0.010    -1.774621   -.2407723
       _cons |   20.17634   .5672616    35.57   0.000     19.06453    21.28815
-------------+----------------------------------------------------------------
         rho |   .4941934
------------------------------------------------------------------------------`);
  assert.match(await shown(c, 'xtpcse spend gdp left, c(psar1)'), /^ {8}rhos = {2}\.9219312 {2}\.1600082 -\.0651129 {2}\.7353606 {2}\.7782497 {2}\.6482317$/m);
  assert.match(await shown(c, 'xtpcse spend gdp left, hetonly'), /^ {13}\| {12}Het-corrected$/m);
  assert.match(await shown(c, 'xtpcse spend gdp left if use == 1'), /^Sigma computed by casewise selection {26}avg = {2}10\.666667$/m);
});

const GLS = [
  ['xtgls spend gdp left if use == 1', 1.3100911497, 0.18135049282, 19.219657195, 0.61397829048, null, null],
  ['xtgls spend gdp left, panels(hetero)', 0.95787657052, 0.12529049215, 19.964363959, 0.45556282916, null, null],
  ['xtgls spend gdp left, p(c)', 0.97844365996, 0.083093709039, 19.874141993, 0.35481355113, null, null],
  ['xtgls spend gdp left, p(h) corr(ar1)', 0.89378194932, 0.099861965398, 20.040628768, 0.4375719433, 0.52977807194, null],
  ['xtgls spend gdp left, p(c) corr(psar1) rhotype(tscorr)', 0.8390754105, 0.068929446534, 20.320864267, 0.33088598973, 0.60949785582, null],
  ['xtgls spend gdp left, p(c) igls nolog iterate(16000)', 0.88496080377, 0.06366046249, 18.620690732, 0.26670447895, null, null],
  ['xtgls spend gdp left, nmk', 1.1635719047, 0.16532251925, 19.481480857, 0.58827077397, null, null],
];
test('xtgls: iid, heteroskedastic and correlated panels, AR(1), igls and nmk, as in R', async () => {
  const c = await start();
  for (const [cmd, b, se, b0, se0, rho] of GLS) { await ok(c, cmd); const tol = /igls/.test(cmd) ? 1e-5 : 1e-9; near(await val(c, '_b[gdp]'), b, tol, cmd + ' b'); near(await val(c, '_se[gdp]'), se, tol, cmd + ' se'); near(await val(c, '_b[_cons]'), b0, tol, cmd + ' _cons'); near(await val(c, '_se[_cons]'), se0, tol, cmd + ' se of _cons'); if (rho !== null) near(c._ceE.rhos[c._ceE.rhos.length - 1], rho, 1e-9, cmd + ' rho'); }
  assert.equal(await shown(c, 'xtgls spend gdp left if use == 1, p(h)'), `Cross-sectional time-series FGLS regression

Coefficients:  generalized least squares
Panels:        heteroskedastic
Correlation:   no autocorrelation

Estimated covariances      =         6          Number of obs     =         64
Estimated autocorrelations =         0          Number of groups  =          6
Estimated coefficients     =         3          Obs per group:
                                                              min =         10
                                                              avg =   10.66667
                                                              max =         12
                                                Wald chi2(2)      =      86.13
                                                Prob > chi2       =     0.0000

------------------------------------------------------------------------------
       spend | Coefficient  Std. err.      z    P>|z|     [95% conf. interval]
-------------+----------------------------------------------------------------
         gdp |   1.119261    .145612     7.69   0.000     .8338663    1.404655
        left |  -1.305111   .4498562    -2.90   0.004    -2.186813    -.423409
       _cons |   19.70582   .4900961    40.21   0.000     18.74525    20.66639
------------------------------------------------------------------------------`);
  // xtgls, nmk is regress with the normal distribution; igls gives the log likelihood for lrtest, as in Stata's FAQ
  await ok(c, 'quietly regress spend gdp left'); const s = await val(c, '_se[left]'); await ok(c, 'xtgls spend gdp left, nmk'); near(await val(c, '_se[left]'), s, 1e-10, 'nmk');
  assert.match(await shown(c, 'xtgls spend gdp left, igls panels(hetero)'), /^Iteration 1: {2}Tolerance = \.\d+\n[\s\S]*\nLog likelihood {13}= -/); await ok(c, 'estimates store h'); assert.doesNotMatch(await shown(c, 'xtgls'), /Iteration/, 'the log is not shown again'); await ok(c, 'xtgls spend gdp left, igls'); assert.match(await ok(c, 'lrtest h . , df(5)'), /LR chi2\(5\) = /);
  assert.match(await shown(c, 'xtgls spend gdp left, p(c)') && await shown(c, 'matrix list e(Sigma)'), /^symmetric e\(Sigma\)\[6,6\]\n +_ee +_ee2/);
});

test('after xtpcse: test, lincom, predict, margins, estimates, ereturn list, the command alone, quietly and a do-file', async () => {
  const c = await start(); await ok(c, 'quietly xtpcse spend c.gdp##i.left i.year, hetonly'); assert.match(await ok(c, 'testparm i.year'), /chi2\( 11\) =/);
  await ok(c, 'xtpcse spend gdp left, c(ar1)'); let t = await ok(c, 'test gdp = left'); assert.match(t, /^ \( 1\) {2}gdp - left = 0$/m, 'no equation name'); const b = await val(c, '_b[gdp]'), s = await val(c, '_se[gdp]');
  t = await ok(c, 'lincom 2*gdp'); near(await val(c, 'r(se)'), 2 * s, 1e-10, 'lincom'); await ok(c, 'predict double xb'); await ok(c, 'predict double sp, stdp'); near(await val(c, 'xb[1]'), await val(c, '_b[_cons] + _b[gdp]*gdp[1] + _b[left]*left[1]'), 1e-9, 'xb'); await err(c, 'predict r, residuals', /^option residuals not allowed\n\(after xtpcse predict has xb and stdp/);
  t = await ok(c, 'margins, dydx(gdp)'); assert.match(t, /Model VCE: Panel-corrected/); assert.match(t, /gdp \| {3}\.9017836 {3}\.0957906/); near(b, .9017836, 1e-6, 'the coefficient');
  await ok(c, 'estimates store m1'); await ok(c, 'xtpcse spend gdp'); await ok(c, 'estimates store m2'); assert.match(await ok(c, 'estimates table m1 m2, se stats(N r2 chi2)'), /chi2 \|/); await ok(c, 'estimates restore m1'); t = await ok(c, 'xtpcse, level(90)'); assert.match(t, /\[90% conf\. interval\]/); assert.match(t, /common AR\(1\)/);
  t = await ok(c, 'ereturn list'); for (const k of ['e(n_cv) =  21', 'e(missmeth) : "casewise"', 'e(balance) : "balanced"', 'e(Sigma) :  6 x 6', 'e(rhomat) :  1 x 1']) assert.ok(t.includes(k), k);
  // the logged R line is on the rows of the if, and makes a lag as a column first (both were run in R 4 and give the console's numbers)
  const q = await run(c, 'xtpcse spend L.gdp left if id < 5, hetonly'), rl = q.added.map(z => z.r).join('\n'); assert.match(rl, /df\$L\.gdp <- as\.numeric\(lag\(P\$gdp, 1, shift = "time"\)\)\nd <- subset\(df, id < 5\)\nm <- lm\(spend ~ L\.gdp \+ left, data = d\)/);
  const d = await start(), r = await runDo(d, 'quietly xtpcse spend gdp left, correlation(ar1)\nlocal b = _b[gdp]\nforeach v in gdp left {\nxtpcse spend `v\', hetonly\n}\nbysort left: xtsum gdp\ndisplay `b\''); assert.equal(r.error, ''); assert.equal((r.text.match(/Het-corrected/g) || []).length, 2); near(Number(r.text.trim().split('\n').pop()), b, 1e-6, 'the local');
});

test('bad input: Stata\'s words and a hint, options refused by name, no crash', async () => {
  let c = await data(); for (const w of ['xtsum gdp', 'xttab left', 'xttrans left', 'xtdescribe', 'xtpcse spend gdp', 'xtgls spend gdp']) await err(c, w, /^panel variable not set; use xtset varname/);
  await ok(c, 'xtset id'); for (const w of ['xttrans left', 'xtdescribe', 'xtpcse spend gdp', 'xtgls spend gdp, p(c)', 'xtgls spend gdp, corr(ar1)']) await err(c, w, /^time variable not set/); await ok(c, 'xtgls spend gdp, p(h)');
  await ok(c, 'xtset id year'); for (const [w, re] of [['xtpcse', /last estimates not found/], ['xtpcse, level(90)', /last estimates not found/], ['xtpcse spend nosuch', /variable nosuch not found/], ['xtpcse spend gdp, robust', /option robust not allowed/], ['xtpcse spend gdp, vce(cluster id)', /option vce\(\) not allowed/], ['xtpcse spend gdp, fe', /^option fe not allowed/], ['xtpcse spend gdp, c(ar2)', /correlation\(ar2\) invalid/], ['xtpcse spend gdp, rhotype(theil)', /rhotype\(theil\) invalid/], ['xtpcse spend gdp, hetonly independent', /may not be specified together/], ['xtpcse spend gdp, casewise pairwise', /may not be specified together/], ['xtpcse spend gdp [aw=year]', /^weight must be constant within id$/], ['xtpcse spend gdp [aw=id], c(ar1)', /weights are not available with xtpcse, correlation\(ar1\)/], ['xtpcse spend gdp [fw=id]', /^fweights not allowed/], ['xtpcse spend gdp [iw=id]', /only as aweights, \[aw = id\]/], ['xtgls spend gdp [aw=id]', /weights are not available with xtgls/], ['xtpcse spend gdp if id > 9', /no observations/],
    ['xtpcse spend gdp if year == 2000 + id | year == 2006 + id', /no time periods are common to all panels, cannot estimate disturbance covariance matrix using casewise inclusion/], ['xtgls spend gdp if use == 1, p(c)', /^panels must be balanced/], ['xtgls spend gdp if year < 2005, p(c) igls', /more panels than periods \(here 6 and 4\)/], ['xtgls spend gdp if use == 1, corr(psar1)', /^year is not regularly spaced or does not have intervals of delta -- use \nthe force option to treat the intervals as though they were regular/], ['xtgls spend gdp, corr(unstructured)', /corr\(unstructured\) is not available/], ['xtgls spend gdp, p(x)', /panels\(x\) invalid/], ['xtsum gdp, detail', /option detail not allowed/], ['xttab gdp left', /too many variables/], ['xttrans', /^varlist required/], ['xtdescribe gdp', /varlist not allowed/], ['xtdescribe, patterns(-1)', /patterns\(\) takes a whole number/]]) await err(c, w, re);
  // predictors that do not change over time, that repeat another one, and panels of one row
  let t = await ok(c, 'xtpcse spend gdp left id i.id'); assert.match(t, /note: 6\.id omitted because of collinearity\./); await ok(c, 'generate double g2 = 2*gdp'); t = await ok(c, 'xtpcse spend gdp g2 left, c(psar1)'); assert.match(t, /g2 \| {10}0 {2}\(omitted\)/);
  t = await ok(c, 'xtpcse spend gdp left if id < 5 | year == 2001, c(ar1) pairwise'); assert.match(t, /min = {10}1$/m); await err(c, 'xtpcse spend gdp left if id < 5 | year == 2001, c(psar1) pairwise', /the autocorrelation of panel id = 5 cannot be estimated/); t = await ok(c, 'xtpcse spend gdp left if id == 2'); assert.match(t, /Number of groups {2}= {10}1$/m);
  c = await data('u,year,y,x,name\n1,1,2,3,a\n1,2,3,1,a\n1,3,5,2,b\n2,1,1,4,b\n2,2,2,2,b\n2,3,4,4,a\n'); await ok(c, 'xtset u year'); await err(c, 'xtpcse y name', /name is text and a model needs numbers/); await err(c, 'xtpcse y i.name', /string variables may not be used as factor variables/); assert.match(await ok(c, 'xttab name'), /^ {8}a \| {7}3/m); assert.match(await ok(c, 'xtsum name'), /name {5}overall \| {9}\..*N = {7}0/);
});
