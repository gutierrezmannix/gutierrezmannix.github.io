// Build .154: power, ciwidth, bootstrap, permute, lasso, mi, cluster and the smaller commands around them, as Stata 19 prints
// them. "log" marks what comes from the Stata 19 run of the check pack (part 5); the other values are the manuals' or R's.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as V from './validation/runner.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), file = f => fs.readFileSync(path.join(HERE, 'stata-cert/data', f));
const web = async f => { const b = await V.dataset('https://www.stata-press.com/data/r19/' + f); return b ? V.open(b, f) : null; }, mine = () => V.open(file('gm26_pages.csv'), 'gm26_pages.csv');
const run = async (c, s) => { const r = /\n/.test(s) ? await V.runDo(c, s) : await V.run(c, s); return { error: r.error, text: (r.added || []).map(d => V.logText(c, d)).join('\n') }; };
const out = async (c, s) => { const r = await run(c, s); if (r.error) throw new Error(s + ' → ' + r.error); return r.text; };
const has = (t0, ...L) => { const t = String(t0).replace(/ +$/gm, ''); for (const l of L) assert.ok(t.includes(l), 'missing: ' + l + '\n' + t); };   // exact spacing
const stops = async (c, s, re) => { const r = await run(c, s); assert.match(String(r.error), re, s); };

test('power: numbers wider than nine columns, beta(), the labels and the ratio reached (log)', async () => {
  const c = await mine();
  has(await out(c, 'power onemean 0 0.02, nfractional'), '            N =  1.96e+04'); has(await out(c, 'power onemean 123456.789 123556.789, sd(1234.5)'), '           m0 =  1.23e+05\n           ma =  1.24e+05\n           sd = 1234.5000\n', '            N =     1,199');
  has(await out(c, 'power twomeans 0 0.0005, knownsds'), '            N = 125581770\n  N per group =  62790885'); has(await out(c, 'power onemean 0 0.5, beta(0.1)'), '        alpha =    0.0500\n         beta =    0.1000\n        delta =', '            N =        44');
  has(await out(c, 'power twoproportions 0.2, rrisk(1.5)'), '        delta =    1.5000  (relative risk)\n', '        rrisk =    1.5000\n'); has(await out(c, 'power twoproportions 0.2 0.3, effect(rdiff) onesided nratio(1.7)'), '            N =       503\n           N1 =       186\n           N2 =       317\n        N2/N1 =    1.7043');
  has(await out(c, 'power twoproportions 0.2 0.35, continuity'), "Pearson's chi-squared test\nH0", '            N =       302'); has(await out(c, 'power pairedmeans 10 12, corr(0.5) sd1(2) sd2(4)'), '        alpha =    0.0500          ma1 =   10.0000\n', '           da =    2.0000         corr =    0.5000\n');
  has(await out(c, 'power onemean 0 0.5, n(1)'), '            N =         1\n', '        power =         .'); has(await out(c, 'power twomeans 0 0.5, n(50 100 1500)'), '  |   alpha   power       N      N1      N2   delta      m1      m2      sd |', '  |     .05       1   1,500     750     750      .5       0      .5       1 |');
});
test('power: the messages of common mistakes, with Stata\'s return codes (log)', async () => {
  const c = await mine();
  for (const [s, re] of [['power onemean 0 0', /null and alternative means are equal; this is not allowed/], ['power onemean 0', /alternative mean is required to compute sample size/], ['power onemean 0 0.5, power(80)', /option power\(\) must contain numbers between 0 and 1/], ['power onemean 0 0.5, sd(-1)', /sd\(\) must contain positive numbers/],
    ['power twomeans 0 1, sd1(1)', /option sd2\(\) must be specified with option sd1\(\)/], ['power oneproportion 0.5 1.2', /alternative proportion must be between 0 and 1/], ['power onecorrelation 0 1', /power onecorrelation:  alternative correlation must be between -1 and 1/], ['power oneway 5 5 5', /failure to compute sample size;\n    A domain error has been detected\.  Delta is too small\./],
    ['power twomeans 0 1, compute(N2) n1(3)', /failure to compute sample size;\n    Missing values/], ['power onemean 0 10, knownsd', /failure to compute sample size/], ['power onemean 0 0.5, n(30.5)', /option n\(\) must contain positive integers/], ['ciwidth onemean, width(1)', /both options width\(\) and probwidth\(\) are required to compute sample size for the\ndefault Student's t-based CI/]]) await stops(c, s, re);
  assert.match(await out(c, 'capture power onemean 0 0.5, alpha(5)\ndisplay _rc'), /121/); assert.match(await out(c, 'capture power oneway 5 5 5\ndisplay _rc'), /498/);
});
test('power oneway: contrasts, group weights and group sizes ([PSS-2] power oneway, examples 3 and 4; log)', async () => {
  const c = await mine();
  has(await out(c, 'power oneway 5 6 7, varerror(9) contrast(1 0 -1)'), 'F test for contrast of means\nH0: Cm = 0  versus  Ha: Cm != 0\n', '        delta =    0.2722\n', '          C*m =   -2.0000\n           c0 =    0.0000\n       Var_Cm =    0.6667\n        Var_e =    9.0000\n', '            N =       108\n  N per group =        36');
  has(await out(c, 'power oneway 260 289 295, varerror(4900) contrast(.5 .5 -1, onesided)'), 't test for contrast of means\nH0: Cm = 0  versus  Ha: Cm < 0\n', '        delta =   -0.1381\n', '            N =       327\n  N per group =       109');
  has(await out(c, 'power oneway 260 289 295, varerror(4900) grweights(2 1 1)'), '        Var_m =  260.5000\n', '            N =       188\n    Average N =   62.6667\n           N1 =        94\n           N2 =        47\n           N3 =        47');
  await stops(c, 'power oneway 1 2 3, contrast(1 1 1)', /sum to zero/);
});
test('lasso: the path of a factor with every level, the knots, and the postselection fit (log)', async () => {
  const c = await V.open(file('gm26_pages.csv'), 'gm26_pages.csv');
  // the lambdas and the numbers of nonzero coefficients use no random numbers; the CV function does (R's here, Stata's there)
  const o = await out(c, 'lasso linear y x1 x2 item1 item2 item3 item4 cnt i.gnum, rseed(1729)'); has(o, '10-fold cross-validation with 100 lambdas ...\nGrid value 1:     lambda = 1.680984   no. of nonzero coef. =  0\nFolds: 1...5....10   CVF = ', 'Grid value 12:    lambda = .6041142   no. of nonzero coef. =  2\n', 'Grid value 28:    lambda = .1363498   no. of nonzero coef. =  5\n', '... cross-validation complete ... minimum found\n', 'No. of covariates =         10\n');
  const k = await out(c, 'lassoknots'); for (const l of ['     2 |  1.53165          1  ', '    12 | .6041142          2  ', '    17 | .3794013          3  ', '    35 | .0710929          6  ']) has(k, l); has(k, '| A 3.gnum\n', '| A 1.gnum\n', '| A item3\n', '    ID |   lambda      coef.     error |           or left (U)nchanged', '* lambda selected by cross-validation.');
  has(await out(c, 'lassocoef'), '             |  active\n-------------+----------\n          x1 |     x', '             |\n        gnum |\n          1  |     x\n          3  |     x\n             |\n       _cons |     x', '  x - estimated');
  await stops(c, 'lassogof, over(grp2)', /option matrow\(\) not allowed/);
  // two strong predictors stay in, so the postselection fit is regress's
  has(await out(c, 'lasso linear y x1 x2, nolog rseed(1729)'), '    * 58 | selected lambda    .0083663         2 ', 'Note: Minimum of CV function not found; lambda selected based on stop()\n      stopping criterion.');
  has(await out(c, 'lassocoef, display(coef, postselection)'), '          x1 |  .8336087\n          x2 | -.2931706\n       _cons |  3.120015\n'); has(await out(c, 'lassogof, over(bin) postselection'), '        bin |         MSE    R-squared        Obs\n------------+------------------------------------\n          0 |    2.042281       0.5465        101\n          1 |    1.811392       0.3921         49\n');
  has(await out(c, 'predict yhat, postselection'), '(option xb assumed; linear prediction with postselection coefficients)'); await out(c, 'estimates store first'); has(await out(c, 'lasso linear y x1, nolog'), 'No. of covariates =          1'); await out(c, 'estimates store second');
  has(await out(c, 'lassogof first second'), 'Name         |         MSE', 'first        |    1.96', 'second       |'); { const t = await out(c, 'lassocoef first second'); assert.match(t, /first +second/); assert.match(t, /\n          x2 \| +x +\n/); } await stops(c, 'lassocoef third', /estimation result third not found/);
});
test('elasticnet: Stata\'s default alphas, the ridge\'s log, and lasso logit (log)', async () => {
  const c = await mine(), o = await out(c, 'elasticnet linear y x1 x2 item1 item2, nolog rseed(1729)');
  has(o, 'Elastic net linear model                         No. of obs        =        150', '1.000          |\n             1 |    first lambda    3.361967        0 ', '0.750          |\n', '0.500          |\n', '* alpha and lambda selected by cross-validation.');
  const r = await out(c, 'elasticnet linear y x1 x2 item1 item2, alpha(0) rseed(1729)'); has(r, 'Evaluating up to 100 lambdas in grid ...\nGrid value 1:     lambda = 1.68e+08   no. of nonzero coef. = 4\nGrid value 2:     lambda =  1531.65   no. of nonzero coef. = 4\n', 'Fold  1 of 10:  10....20....30....40....50....60....70....80....90....100\n', '             1 |    first lambda    1680.984        4 ');
  has(await out(c, 'lasso logit bin x1 x2 item1 item2 item3 item4, nolog rseed(1729)'), '       1 |    first lambda    .1931166         0 '); has(await out(c, 'lassocoef, display(coef, postselection eform)'), '          x1 |  1.891902\n          x2 |  .6895938\n       item1 |  .7526167\n       _cons |  .0477748\n');
});
test('splitsample with balance(), and mark (log)', async () => {
  const c = await V.open(file('gm26_pages_mi.csv'), 'gm26_pages_mi.csv');
  has(await out(c, 'splitsample, generate(s5) balance(grp bin) rseed(1729) show'), '  +---------------------------------+\n  | grp   bin   s5 1   s5 2   Total |\n  |---------------------------------|\n  |   A     0     17     16      33 |\n  |   A     1      9      8      17 |\n  |---------------------------------|\n  |   B     0     19     19      38 |\n');
  has(await out(c, 'splitsample, generate(a_long_sample_name) split(0.8 0.2) values(0 100) rseed(1729) show'), 'a_long_samp |\n    le_name |      Freq.     Percent        Cum.\n'); await stops(c, 'splitsample, generate(s9) values(2 1)', /values\(\) invalid -- invalid numlist has elements out of order/);
  await out(c, 'mark ok4 if x2 > 0'); assert.match(await out(c, 'count if ok4'), /117/);
});
test('mi: messages, order of the models, monotone pattern, describe, univariate methods (log)', async () => {
  const c = await V.open(file('gm26_pages_mi.csv'), 'gm26_pages_mi.csv'); await stops(c, 'mi estimate: regress y x1 x2', /^error: data not mi set$|^data not mi set$/);
  assert.equal(await out(c, 'mi set wide'), ''); await stops(c, 'mi set mlong', /data already mi set wide\n    type mi convert mlong to convert data to mlong format/); await out(c, 'mi register imputed y x1'); await stops(c, 'mi register regular y', /variable y already registered as imputed/); await stops(c, 'mi estimate: regress y x1 x2', /no imputations/);
  await stops(c, 'mi impute chained (pmm, knn(5)) x2 = bin, add(5)', /x2: must be registered as imputed; see mi register\n -- above applies to specification \(pmm , knn\(5\)\) x2\nmi impute chained: invalid specification;/);
  has(await out(c, 'mi impute chained (pmm, knn(5)) x1 y = x2 bin, add(5) burnin(10) rseed(1729)'), 'Conditional models:\n                 y: pmm y x1 x2 bin , knn(5)\n                x1: pmm x1 y x2 bin , knn(5)\n', '                x1: predictive mean matching\n                 y: predictive mean matching\n', '                   |               Observations per m\n');
  // logit: no complete-data degrees of freedom; the header's F and FMI follow the large-sample formulas (R: pool(fit, dfcom = Inf))
  const l = await out(c, 'mi estimate, level(90): logit bin y x1'); has(l, 'DF adjustment:   Large sample                   DF:     min       =', '[90% conf. interval]'); assert.doesNotMatch(l, /Complete DF/);
  has(await out(c, 'mi describe'), 'Style: wide\n       last mi update ', 'Observations:\n   Complete          125\n   Incomplete         25  (M = 5 imputations)\n   ---------------------\n   Total             150\n', '   Imputed: 2; y(12) x1(14)\n', '   System:  1; _mi_miss\n', '   (there are 22 unregistered variables)');
  has(await out(c, 'mi impute regress x1 x2 bin, replace rseed(1729)'), 'Univariate imputation                       Imputations =        5\nLinear regression                                 added =        0\nImputed: m=1 through m=5                        updated =        5\n'); has(await out(c, 'mi estimate: regress y x1 i.gnum w'), 'Number of obs     =        150', '        gnum |\n          2  |');
  has(await out(c, 'mi impute regress x1 x2 bin, add(3) rseed(2)'), 'Imputations =        8', 'added =        3\nImputed: m=6 through m=8                        updated =        0\n');
  const m = await V.open(Buffer.from('b,v,g,y\n' + Array.from({ length: 30 }, (_, i) => [i % 2, i < 4 ? '' : 1 + i % 3, 1 + i % 3, (i * 7) % 11].join(',')).join('\n') + '\n'), 'm.csv'); await out(m, 'mi set wide'); await out(m, 'mi register imputed v');
  await stops(m, 'mi impute chained (pmm, knn(5)) v = y b i.g, add(3)', /mi impute: VCE is not positive definite[\s\S]*error occurred during imputation of v on m = 1/); await stops(m, 'mi estimate: regress y v', /no imputations/);
  has(await out(m, 'mi impute chained (pmm, knn(5)) v = y b, add(3)'), 'note: missing-value pattern is monotone; no iteration performed.\n\nConditional models (monotone):\n                 v: pmm v y b , knn(5)\n', 'Iterations =        0\n                                                burn-in =        0\n');
});
test('mi estimate: the pooled results of regression imputations agree with R\'s formulas', async () => {
  // Rubin's rules are checked on Stata's own r values in the log: e(rvi_avg_F_mi) = .1183640678853670747 with 2 slopes and 5
  // imputations gives e(df_r_mi) = 219.2900285911495; df 135.0886684045581774 goes with the largest FMI .1840672849687639
  const r = 0.1183640678853670747, t = 8; assert.ok(Math.abs(4 + (t - 4) * (1 + (1 - 2 / t) / r) ** 2 - 219.2900285911495) < 1e-9); const nu = 135.0886684045581774, riv = 1 / (Math.sqrt(nu / 4) - 1); assert.ok(Math.abs((riv + 2 / (nu + 3)) / (riv + 1) - 0.1840672849687639) < 1e-9);
  const c = await V.open(file('gm26_pages_mi.csv'), 'gm26_pages_mi.csv'); for (const s of ['mi set wide', 'mi register imputed y x1', 'mi impute chained (pmm, knn(5)) x1 y = x2, add(5) rseed(1729)']) await out(c, s); const l = await out(c, 'mi estimate: logit bin y x1'), e = c._ckMiEst; has(l, 'Large sample');
  for (const q of e.rows) { const v = 4 * (1 + 1 / q.riv) ** 2; assert.ok(Math.abs(v / q.df - 1) < 1e-9); assert.ok(Math.abs(q.fmi - (q.riv + 2 / (v + 3)) / (q.riv + 1)) < 1e-9); }
});
