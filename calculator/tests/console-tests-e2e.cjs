// The Tests ▾ pages' code that runs in the console since build .147, in a real browser, offline:
//   NODE_PATH=$(npm root -g) node calculator/tests/console-tests-e2e.cjs
// The Lasso and Multiple imputation pages' logged code runs as a do-file and prints Stata's tables in the console;
// splitsample's and cluster generate's variables reach the Variables list and Browse, and ↶ Undo removes them;
// repeated-measures anova adds its epsilon table under the anova table. Build .150: the means planning page's power
// twomeans, and power onecorrelation typed in the console's box, print Stata's sample sizes. Build .152: the hurdle and
// natural spline pages' code fits logit and regress on the Regression page and carries on. Made-up data only (some
// cells blank).
// GM26_SHOTS=dir saves screenshots. Fails on any console error.
const { chromium } = require('playwright'); const path = require('path'), os = require('os'), fs = require('fs');
(async () => {
  const shots = process.env.GM26_SHOTS || '', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-tests-')), csv = path.join(tmp, 'made-up.csv');
  { let s = 11; const u = () => (s = (s * 16807) % 2147483647) / 2147483647, z = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u()); const L = ['id,time,x1,x2,grp,y'];
    for (let id = 1; id <= 40; id++) for (let t = 1; t <= 4; t++) { const x1 = +(5 + 2 * z()).toFixed(3), x2 = +(z() + 0.3 * t).toFixed(3), g = ['A', 'B', 'C'][id % 3], y = +(1 + 0.8 * x1 - 0.5 * x2 + (g === 'B' ? 1 : 0) + 0.4 * t + z()).toFixed(3), k = L.length;
      L.push([id, t, k % 17 === 3 ? '' : x1, x2, g, k % 13 === 5 ? '' : y].join(',')); }
    fs.writeFileSync(csv, L.join('\n') + '\n'); }
  const b = await chromium.launch(); const fails = []; const check = (ok, what) => { console.log((ok ? '  ok  ' : '  FAIL') + ' ' + what); if (!ok) fails.push(what); };
  const errs = [], p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  p.on('console', m => { if (m.type() === 'error' && !/net::|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push('PAGEERROR ' + String(e.stack || e).slice(0, 400)));
  await p.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2000);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.gi-drop').click()]); await fc.setFiles(csv);
  await p.waitForFunction(() => document.querySelector('.mf-main'), null, { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const el = document.querySelector('.mf-main'), fk = Object.keys(el).find(k => k.startsWith('__reactFiber$')); let f = el[fk];
    while (f) { const sn = f.stateNode; if (sn && !(sn instanceof Node) && sn.logic && typeof sn.logic.notePlot === 'function') { window.__c = sn.logic; return; } f = f.return; } });
  const runDo = async text => { const e0 = await p.evaluate(() => (window.__c.state.cpErrs || []).length); await p.evaluate(t => window.__c.cpRunMany(t), text); await p.waitForFunction(() => !window.__c._cpBatch, null, { timeout: 180000 }); await p.waitForTimeout(1500);
    return p.evaluate(k => (window.__c.state.cpErrs || []).slice(k).filter(e => e.kind === 'err' && !/^end of do-file/.test(e.msg || '')).map(e => e.cmd + ' → ' + e.msg), e0); };
  const pageCode = (id, fields) => p.evaluate(([id2, f]) => { const c = window.__c, info = c.asCatalog().find(i => i.id === id2); c.asOpen(id2); c.asSet({ fields: f }); return c.asCmdIf(info, c.asPacket(info, c.state.analysisPages[id2])).stata; }, [id, fields]);
  const consoleText = async () => { await p.evaluate(() => window.__c.setState({ cpOpen: true, tab: 'console' })); await p.waitForTimeout(900); return p.evaluate(() => document.body.innerText); };
  const names = () => p.evaluate(() => window.__c._raw.names.join(' ')), varList = () => p.evaluate(() => (window.__c.state.cols || []).map(c => c.name).join(' '));

  // the Lasso page's code: markout, splitsample, lasso, lassocoef, lassogof
  let code = await pageCode('lasso', { y: ['y'], predictors: ['x1', 'x2'] });
  check(/markout gm_ok y x1 x2/.test(code) && /lassogof, over\(gm_split\)/.test(code), 'the Lasso page logs markout … lassogof');
  let e = await runDo(code); check(!e.length, 'its code runs in the console' + (e.length ? ': ' + e.join(' | ') : ''));
  let txt = await consoleText(); if (shots) await p.screenshot({ path: path.join(shots, 'lasso-console.png') });
  check(/Lasso linear model/.test(txt) && /selected lambda/.test(txt) && /lambda selected by cross-validation one s\.e\. rule/.test(txt), 'the console shows Stata\'s lasso table');
  check(/Penalized coefficients/.test(txt) && /gm_split/.test(txt), 'and lassogof over the split');
  check(/\bgm_split\b/.test(await names()) && /\bgm_split\b/.test(await varList()), 'gm_split is in the data and the Variables list');
  await p.evaluate(() => window.__c.setState({ tab: 'browse', browseMode: 'data' })); await p.waitForTimeout(900);
  check(await p.evaluate(() => /gm_split/.test(document.body.innerText)), 'Browse shows gm_split');
  await p.evaluate(() => window.__c.undo()); await p.waitForTimeout(700);
  check(!/\bgm_split\b/.test(await names()), '↶ Undo removes it again (' + (await names()) + ')');

  // the Multiple imputation page's code
  code = await pageCode('impute', { y: ['y'], predictors: ['x1', 'x2'] });
  check(/mi impute chained \(pmm, knn\(5\)\) y x1 = x2, add\(20\) burnin\(10\) rseed\(1729\)/.test(code), 'the Multiple imputation page logs mi impute chained (pmm, knn(5)) y x1 = x2');
  e = await runDo(code); check(!e.length, 'its code runs in the console' + (e.length ? ': ' + e.join(' | ') : ''));
  txt = await consoleText(); if (shots) await p.screenshot({ path: path.join(shots, 'mi-console.png') });
  check(/Multiple-imputation estimates/.test(txt) && /Average RVI/.test(txt) && /Equal FMI/.test(txt) && /Observations per m/.test(txt), 'the console shows the imputation summary and Stata\'s mi estimate header');
  const page = await p.evaluate(() => { const c = window.__c, info = c.asCatalog().find(i => i.id === 'impute'); return c._E.gmRun(c.asPacket(info, c.state.analysisPages.impute)).tables.find(t => /Rubin/.test(t.title)).rows.map(r => r[1]); });
  const shown = await p.evaluate(() => { const L = window.__c.state.conLog, d = L[L.length - 1]; return String(d.tbl || ''); });
  check(page.every(v => shown.includes(window_g(v))), 'the pooled estimates are the page\'s (' + page.map(window_g).join(', ') + ')');

  // repeated-measures anova; cluster linkage and generate
  e = await runDo('anova y id time, repeated(time)'); txt = await consoleText(); check(!e.length && /Greenhouse-Geisser epsilon/.test(txt), 'with a subject missing a level, the epsilons are printed too, as Stata 19 does (S5-mod-anova)' + (e.length ? ': ' + e.join(' | ') : ''));
  e = await runDo('bysort id: egen n = count(y)\nanova y id time if n == 4, repeated(time)'); txt = await consoleText();
  check(!e.length && /Greenhouse-Geisser epsilon/.test(txt) && /Huynh-Feldt epsilon/.test(txt) && /Box's conservative epsilon/.test(txt), 'anova …, repeated() prints the epsilons' + (e.length ? ': ' + e.join(' | ') : ''));
  e = await runDo('cluster wardslinkage x1 x2, name(h)\ncluster generate g3 = groups(3)\ntabulate g3');
  check(!e.length && /\bg3\b/.test(await varList()), 'cluster generate adds g3 to the Variables list' + (e.length ? ': ' + e.join(' | ') : ''));

  // build .150: a planning page's code (power), and power typed into the console's box
  code = await pageCode('power_t', {});
  check(/^power twomeans 0 0\.5$/m.test(code), 'the means planning page logs power twomeans 0 0.5');
  e = await runDo(code); txt = await consoleText();
  check(!e.length && /Estimated sample sizes for a two-sample means test/.test(txt) && /N per group =\s+64/.test(txt), 'power twomeans prints Stata\'s sample sizes, 64 per group' + (e.length ? ': ' + e.join(' | ') : ''));
  await p.locator('input.cp-in').fill('power onecorrelation 0 .3'); await p.locator('input.cp-in').press('Enter'); await p.waitForTimeout(1500);
  txt = await consoleText(); if (shots) await p.screenshot({ path: path.join(shots, 'power-console.png') });
  check(/Fisher's z test/.test(txt) && /\bN =\s+85\b/.test(txt), 'typed in the box, power onecorrelation 0 .3 gives N = 85');
  // build .151: a page worked out from ttest results, and e(), _b[] and r() of a fitted model inside expressions. R 4:
  // m <- lm(y ~ x1 + x2 + factor(grp)); the residuals' SD times sqrt((N - 1)/df_r) is the model's root MSE
  code = await pageCode('gameshowell', { y: ['y'], group: ['grp'] }); e = await runDo(code); txt = await consoleText();
  check(!e.length && /Contrast\s+Difference\s+df\s+P>\|q\|/.test(txt) && /A - B\s+-?\d+\.\d{6}\s+\d+\.\d{4}\s+[01]\.\d{4}/.test(txt), 'the Games–Howell page\'s code prints its table' + (e.length ? ': ' + e.join(' | ') : ''));
  check(await names() === 'id time x1 x2 grp y' || /^id time x1 x2 grp y\b/.test(await names()), 'and restore gives the data back');
  const n0 = await p.evaluate(() => window.__c.state.conLog.length);
  e = await runDo('encode grp, generate(gnum)\nregress y x1 x2 i.gnum\nquietly generate double e151 = y - (_b[_cons] + _b[x1]*x1 + _b[x2]*x2 + _b[2.gnum]*(gnum == 2) + _b[3.gnum]*(gnum == 3)) if !missing(x1)\nquietly summarize e151\ndisplay "check " %12.8f r(sd)*sqrt((r(N) - 1)/e(df_r)) - e(rmse) " " %9.4f 1 - e(rss)/(e(rss) + e(mss)) - e(r2)\nereturn list');
  const L151 = await p.evaluate(k => window.__c.state.conLog.slice(k).map(d => d.tbl || '').join('\n'), n0);
  check(!e.length && /check\s+-?0?\.?0{0,8}\s*-?0?\.0000/.test(L151.replace(/-0\./g, '0.')) && /e\(r2\) =/.test(L151), 'after regress, residuals built from _b[] give e(rmse), and ereturn list prints e(r2)' + (e.length ? ': ' + e.join(' | ') : ' ' + (L151.match(/check.*/) || [''])[0]));
  // build .152: pages whose code fits a model with the Regression page (regress, logit) and goes on from it
  const tables = id => p.evaluate(i => { const c = window.__c, info = c.asCatalog().find(x => x.id === i), r = c._E.gmRun(c.asPacket(info, c.state.analysisPages[i])); return r.tables.map(t => ({ title: t.title, columns: t.columns, rows: t.rows.slice(0, 12) })); }, id);
  const logged = k => p.evaluate(j => { const c = window.__c; return c.state.conLog.slice(j).map(d => { try { return c.conTable(d, 'stata') || d.tbl || ''; } catch (x) { return d.tbl || ''; } }).join('\n'); }, k), nLog = () => p.evaluate(() => window.__c.state.conLog.length);
  const has = (t, v, k) => { const a = Math.abs(v), tol = 0.6 * Math.pow(10, Math.floor(Math.log10(a)) - k + 1); return (t.match(/\d*\.\d+(?:e[-+]?\d+)?/g) || []).some(x => Math.abs(Number(x) - a) <= tol); };
  await runDo('generate k = floor(abs(x2)*1.6)'); code = await pageCode('hurdle', { y: ['k'], predictors: ['x1', 'y'] }); let T = await tables('hurdle'), n1 = await nLog(); e = await runDo(code); let out = await logged(n1);
  const z = T.find(t => /zero component/.test(t.title)).rows, ct = T.find(t => /count component/.test(t.title)).rows.slice(0, 3);
  check(!e.length && /logit any_k x1 y/.test(code) && z.every(r => has(out, r[1], 5) && has(out, r[2], 4)), 'hurdle: logit prints the page\'s zero part (' + z.map(r => r[1].toFixed(4)).join(', ') + ')' + (e.length ? ': ' + e.join(' | ') : ''));
  check(ct.every(r => has(out, r[1], 3)) && /Truncated negative binomial regression/.test(out), 'and tnbreg its count part (' + ct.map(r => r[1].toFixed(4)).join(', ') + ')');
  code = await pageCode('spline', { y: ['y'], predictors: ['x1', 'x2'] }); T = await tables('spline'); n1 = await nLog(); e = await runDo(code); out = await logged(n1); const av = T.find(t => t.title === 'Analysis of variance').rows; if (shots) { await consoleText(); await p.screenshot({ path: path.join(shots, 'spline-console.png') }); }
  check(!e.length && has(out, av[av.length - 1][2], 6) && out.includes(av[av.length - 2][4].toFixed(2)), 'natural spline: mkspline, regress and test give the page\'s residual sum of squares and last F (' + av[av.length - 2][4].toFixed(2) + ')' + (e.length ? ': ' + e.join(' | ') : ''));
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails.length ? fails.length + ' FAIL' : 'all ok');
  process.exit(fails.length ? 1 : 0);
})();
// Stata's %9.0g, enough for these estimates: 7 significant digits without a leading 0
function window_g(v) { const a = Math.abs(v), d = a >= 1 ? Math.max(0, 7 - (Math.floor(Math.log10(a)) + 1)) : 7; let t = v.toFixed(Math.min(7, d)).replace(/0+$/, '').replace(/\.$/, ''); return t.replace(/^(-?)0\./, '$1.'); }
