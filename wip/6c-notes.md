# notes 6c
- side0.txt = the differences at the start. s.sh 'regex' [step] = side.mjs on my copy. r/*.R = checks in R.
- AR(1): alpha = [sum r_j r_{j+1} / sum(n_i - 1)] / [sum r^2 / N] (confirmed: S6-gee2:1,4 S6-gee:2,3, exact r(R)). Consecutive obs with force.
- unstructured, non-PD: entries capped at +-1; inverse = invsym with the largest pivot first, pivots <= 0 dropped; 100 iterations, then table, then r(430); e(nonpdcorr)=1. After 100 its the rounding is amplified: 5th digit.
- xtpoisson re gamma robust: score of lnalpha counted once per OBSERVATION (times T_i), no G/(G-1); LR test still shown; "clustering on cid". fe robust: no G/(G-1).
- pweights xtgee: e(g_avg) = sum w T / sum w.
- clogit fw: groups and obs of the note are weighted.
- gamma re robust: e(chi2) = b'V^-1 b over ALL 4 coefficients (constant and lnalpha too), df 2 (checked in R: 164.111). A slip of Stata, systematic: matched.
- xtlogit re / xtpoisson normal: Stata's estimates reproduced to 1e-13 by: start = pooled b, sig2 = tau/(1-tau) (also for logit), tau grid 0,.1,...,.8 nonadaptive until ll falls, start at last - .1 (at least .1); Newton with points adapted at every evaluation (starting each from the last mu, sd); stop by Stata's rule (ltol 1e-7/tol 1e-6 and nrtol 1e-5). q/t1.mjs. Probit: the path differs: find its Hessian.
- Stata's Newton LENGTHENS the step: after a full step that improves ll it tries 1.125, then 1.125*1.25, ... while ll improves (S6-probit it1 = 1.125 exactly; union logit it1 = 1.40625). q/t6.mjs.
- sim.mjs reproduces S6-probit 1, S6-logit-re 1/18/19, S6-m-union 3 (probit) to 1e-10 or better. Union LOGIT not yet: the adaptation has several fixed points or cycles for some panels, so the history matters.
- SOLVED (sim.mjs): line search = after a full step that improves, try l = 1.125, 1.375, 1.875, 2.875 ... (increments .125 doubling) while ll improves; when a full step does not improve, halve ("backed up"). Points adapted in every evaluation until the relative change of ll from one iteration to the next is < 1e-6, then kept. Stop: (|dll|/(1+|ll|) < 1e-7 or max |db|/(1+|b|) < 1e-6) and g'(-H)^-1 g < 1e-5. Union logit and probit, S6: all to 1e-8 or better. e(ic) = iterations.
- could serve xtreg, mle (6a) and the ML models of console-post too: tell in the report.
- the same Newton: xtpoisson, fe starts at 0; clogit / xtlogit, fe start at the pooled logit on the estimation sample; both exact (1e-13) at Stata's e(ic). xtpoisson re gamma starts at pooled b and lnalpha = 0; iteration 1 exact, then H "not concave": the modified step still to find (t11.mjs).
- not concave step (gamma, t12.mjs): Newton on the eigenvectors of -H with positive eigenvalues; the negative one (-.86575) replaced by c = .39083 (from ll = -586.5390 +- 5e-6): then its 3-5 and the final estimates agree to 1e-11. What is c? second case: XT log line 3004.
  c for the 2nd case (XT-xtpoisson-1:1, t14.mjs): 15.83092 (final 1e-13), lambda -.233911, v'g -1.745570.
  c of case 1 refined on the final estimates: .39083145 (direction = the eigenvector of the negative eigenvalue, exactly). No formula found: gamma fits that pass a non-concave point stay fully converged (known difference), the rest follows Stata's path. NEXT: put sim.mjs into xlQuadFit / xlFe / gamma as xlMax, e(ic) from it.
- xlMax in production (commit). Left: gamma (not concave), S6-logit-re:18 robust se of lnsig2u off by 1.8e-6 (which points do the scores use?), chi2 of gamma robust (all coefs), known-differences, tests, doc.
- done: known-differences, older tests (panel-c, panel-review-rc), 3 validation notes. To do: width of wcor cells, tests/part6-6c.test.mjs, doc.md, final report. Ask: xtpoisson, trace hessian (not concave step), gamma vce(cluster), poisson non-count note.
- SOLVED the non-concave step: eigenvectors of -H; positive ones: Newton; the rest: steepest ascent, length so that g'step = .0025*|ll| (t = .0025|ll|/|gS|^2). Both cases (multiplier 2.5000003e-3). Put into xlMax with an edge() for variances at 0; with O.on transform to the original coordinates first.

# rebuild (26 December)
- Everything above is implemented again. Two details the notes lacked: the start is tau_last - .1 also when tau reaches .8 without a fall (union logit starts at .7); a full step that does not help is halved at most 13 times and the last one is taken (fits both union logit models to 1e-9 / 2e-9; more or fewer halvings give 5e-9 to 3e-7).
- hausman's "obtained from xtlogit" left to 6a (its doc has it): e(cmd2) is on the model.
- helpers: s.sh 'regex' [step] = build + side.mjs; c.sh "what" = commit + save; hv.mjs = halving rules; tr.mjs = trace of xlMax; r/*.R.
