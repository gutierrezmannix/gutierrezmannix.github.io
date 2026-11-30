# Predict (machine learning) — build 2026-11-15.99

Tests → Predictive modeling → Predict (machine learning) asks one question: *given the other
variables, how well can we predict this answer, and what does the model lean on?* It is the
supervised-learning companion to the Regression tab. Regression is for explaining and for
causal claims; Predict is for out-of-sample accuracy. Everything runs inside `index.html`,
offline, in the background worker; nothing leaves the browser.

## The six steps

| Step | What you do | What the page does |
|---|---|---|
| 1 Setup | pick the outcome (a coded yes/no question or a number), which answer counts as "yes", answers to leave out (Don't know, Not applicable, missing codes), and the predictors (All variables / Clear) | detects the outcome type; flags **possible leakage**: a near-copy of the outcome, another item of the same question battery, an ID-like column, the weight variable (Leave it out / Keep it) |
| 2 Split | random (default 20 % test), by time (test = rows from a cut-point onwards) or by group (hold out whole states, schools, …); folds 5 or 10; a seed; use the survey weight or not | shows the training and test cards; the test set is **locked** until step 4 |
| 3 Models | choose among logit (baseline, always offered), lasso, decision tree, random forest, gradient boosting, k-nearest neighbours; rank by AUC / balanced accuracy / Brier / log loss (RMSE / MAE / R² for a number); trees for the forest; a group variable for step 5 | runs in the worker with progress and Cancel; tuning (λ, depth, mtry, rounds, k) by cross-validation on the training set only |
| 4 Evaluate | read the leaderboard; open the test set **once** for one model | leaderboard with the null model first (always the most common answer: AUC 0.500 by definition), CV mean ± sd per model, the tuned setting; then ROC, calibration and confusion matrix with a threshold slider on the test set, bootstrap CI for the AUC, predicted-against-observed for a number |
| 5 Interpret | choose a variable and a "by" variable | permutation importance (drop in test AUC when the variable is shuffled, 5 repeats); partial dependence with ICE lines and by group; does it work equally for everyone (test set by group: n, AUC, sensitivity, specificity, % predicted) |
| 6 Use | add the variables; copy the model card | `p_<outcome>_<model>` (probability), `<outcome>_<model>_hat` (predicted answer), `<outcome>_fold` (0 = test set); a model card with data, split, models, test metrics and "Not for"; R and Stata code for the same analysis |

Opening the test set is deliberate: cross-validation on the training set is where models are
compared and tuned; the test set answers one question once. If settings change after a run the
leaderboard is marked stale until the models are run again.

## Methods

| Model | Implementation | R reference |
|---|---|---|
| Logit / linear regression | weighted IRLS / weighted least squares, one-hot coding with the most frequent level as reference, levels under 1% of the rows and under 20 rows pooled into "other", medians for missing numbers, a "missing" level for missing codes | `glm`, `lm` |
| Lasso | coordinate descent on standardised columns, 100 λ values, λ by inner 5-fold CV (1-se rule) | `glmnet::cv.glmnet` |
| Decision tree | CART, weighted Gini / SSE, depth and minimum leaf tuned by CV | `rpart` |
| Random forest | weighted bootstrap, mtry √p, OOB and CV | `ranger` |
| Gradient boosting | depth 3, learning rate 0.1, subsample 0.8, rounds by CV | `gbm` / `xgboost` style |
| k-nearest neighbours | standardised distance, ties at the k-th neighbour included, k by CV | `class::knn` |
| Metrics | weighted Mann–Whitney AUC, balanced accuracy, Brier, log loss; bootstrap CI (200 draws) | `pROC::auc` |

Survey weights are used in every fit, in the metrics and in the importance. The reference
run is `tests/predict-reference.R` on `tests/data/predict-sim.csv`; `tests/predict.test.mjs`
compares the page's engine with it (coefficients, λ path, tree splits, AUC exact or near-exact;
forest within tolerance). `tests/predict-component.test.mjs` walks the six steps on the bundle.

## What it is not

Importance says what the model uses, not what causes the outcome. A model trained on one
survey round, country or population is not tested on another until it is split that way.
Predicted probabilities are for the rows the model was built for; adding them to the data is
for description and further modelling, not for individual decisions.

## Files

`src/predict-engine.mjs` (design, splits, fits, metrics, importance, partial dependence),
`src/predict-lab.js` (the six steps, worker call, save, model card, code),
`src/predict-lab.css`, `tools/predict_lab.py` (integration into `src/app/`).

## Build .118 — audit fixes

- **The IF bar and the subgroup apply to Predict**: the outcome, the predictors, the split and the saved
  predictions use the same rows as every other tab.
- **The null model is cross-validated** like the other models: the same folds, so the leaderboard shows no
  test-set number before the test set is opened. In the binary case it gives everyone the training share.
- **The test set opens once, for one model.** After it is opened, the model choice is locked; to test
  another model, change a setting and run again.
- **Categories**: the most frequent level is the reference. Levels with fewer than 1% of the rows and fewer
  than 20 rows (at least 2) pool into "other", and a missing answer is a level of its own. A variable left with
  fewer than two levels (one value, or every level rare) is dropped from the models, and the page says so. If
  nothing is left, the run stops with a message instead of failing silently.
- **Split**: a group or time split without its variable says what to pick. Steps 3–6 wait until the split
  has 30 training rows and 10 test rows. An empty test set says why.
- **R and Stata code** repeat the page's design:
  - the rows of the IF bar and subgroup;
  - the outcome coded as on the page (answers left out and missing values are NA);
  - categories as factors, with the missing level, rare-level pooling and the most frequent level as the base;
  - training medians for missing numbers;
  - the weight as a weight, never as a predictor;
  - the same random, time or group split;
  - the tuned depth, mtry, k and rounds of the run;
  - the test metric for the chosen model.

  In R the code runs as written (glmnet, rpart, ranger, gbm, pROC). For time and group splits it reproduces
  the page's test RMSE and AUC. For a random split, R draws its own split, so the numbers differ slightly.
  Stata has the logit or regression and the lasso (`selection(cv, serule)`, the 1-se rule as on the page).
  For tree and forest models it points to the R code.
- **Wording**:
  - the progress bar shows the percentage;
  - "about the same as the logit" replaces "0 points more";
  - a numeric outcome saves a prediction, not a probability;
  - the model card names the build;
  - axis ticks keep the decimals the values need;
  - download buttons name their chart.
