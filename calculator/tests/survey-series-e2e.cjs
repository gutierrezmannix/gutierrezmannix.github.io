// Build .148: a weekly tracking survey (one row per respondent) in the Time series tab, in a real browser, offline:
//   NODE_PATH=$(npm root -g) node calculator/tests/survey-series-e2e.cjs
// With the automatic screening of missing codes off, the tab warns that 999 is averaged in and its button runs
// mvdecode wall, mv(999)  (logged in the console); it says
// the rows look like survey responses and its button picks the collapse; Share answering… shows the answers as chips;
// Run fits the weekly share by state; the logged Stata, run in the console, prints the same estimates (regress with
// clustered SEs). In the console, tsset on the text date stops with Stata's message and the lines that work. With two
// weeks set aside, the run stops until "Fit with the gaps" is chosen; then newey …, force gives the same numbers.
// Made-up data only, written to a temporary folder. GM26_SHOTS=dir saves screenshots. Fails on any console error.
const { chromium } = require('playwright'); const path = require('path'), os = require('os'), fs = require('fs');
(async () => {
  const shots = process.env.GM26_SHOTS || '', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-survey-')), csv = path.join(tmp, 'made-up-survey.csv');
  { let s = 2468; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, pad = n => String(n).padStart(2, '0');
    const iso = ms => { const d = new Date(ms); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }, d0 = Date.UTC(2019, 6, 18), L = ['response_id,start_date,ns_source_wave,state,wall,right_track,weight']; let id = 100000;
    for (let w = 0; w < 20; w++) { const wave = 'ns' + iso(d0 + w * 7 * 864e5).replace(/-/g, '');
      for (let k = 0; k < 60; k++) { const day = d0 + w * 7 * 864e5 + Math.floor(r() * 7) * 864e5, sec = Math.floor(r() * 86400), t = new Date(day + sec * 1000), st = ['CA', 'KY', 'TX', 'NY', 'FL'][Math.floor(r() * 5)], p = 0.35 + 0.01 * w + (st === 'TX' || st === 'KY' ? 0.15 : 0);
        const wall = r() < 0.08 ? 999 : r() < p ? 1 : 2, right = r() < 0.05 ? 999 : r() < 0.4 ? 1 : 2, weight = +(0.4 + r() * 1.6).toFixed(4);
        L.push([String(++id).padStart(8, '0'), iso(day) + ' ' + pad(t.getUTCHours()) + ':' + pad(t.getUTCMinutes()) + ':' + pad(t.getUTCSeconds()), wave, st, wall, right, weight].join(',')); } }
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
  const runDo = async text => { const e0 = await p.evaluate(() => (window.__c.state.cpErrs || []).length); await p.evaluate(t => window.__c.cpRunMany(t), text); await p.waitForFunction(() => !window.__c._cpBatch, null, { timeout: 180000 });
    return p.evaluate(k => (window.__c.state.cpErrs || []).slice(k).filter(e => e.kind === 'err' && !/^end of do-file/.test(e.msg || '')).map(e => e.cmd + ' → ' + e.msg), e0); };
  const body = () => p.evaluate(() => document.body.innerText);
  const n999 = () => p.evaluate(() => { const r = window.__c._raw, a = r.cols[r.names.indexOf('wall')].a; let n = 0; for (const x of a) if (x === 999) n++; return n; });

  // the console first: tsset on the text date stops, saying what to type
  let e = await runDo('tsset start_date');
  check(e.length === 1 && /string variables not allowed in varlist;\s+start_date is a string variable/.test(e[0]) && /date\(substr\(start_date, 1, 10\), "YMD"\)/.test(e[0]), 'tsset start_date stops with Stata\'s message and the date() line');

  // the Time series tab on the wave names
  await p.evaluate(() => window.__c.setState({ tab: 'ts', tsT: 'ns_source_wave', tsY: 'wall', tsU: '', tsFreq: '' })); await p.waitForTimeout(1200);
  let txt = await body();
  check(/read as weekly \(weeks from Thursday\) periods \(e\.g\. "ns20190718" → 2019-07-18\)/.test(txt), 'the wave names are weeks from Thursday, each wave keeping its date');
  check(!/far outside its other values/.test(txt), 'with the automatic screening of missing codes on (the default), 999 is already missing: no warning');
  // with that screening off, 999 would be averaged in: the tab says so and offers mvdecode for this variable
  await p.evaluate(() => { window.__c.clearMemo(); window.__c.setState({ autoScreen: false }); }); await p.waitForTimeout(1200); txt = await body();
  check(/"wall" has 97 values of 999, far outside its other values \(1 to 2\)/.test(txt), 'with the screening off, the tab warns that 999 would be averaged in');
  if (shots) await p.screenshot({ path: path.join(shots, 'survey-warnings.png'), fullPage: false });
  await p.locator('[data-testid=ts-code-warning] button').click(); await p.waitForTimeout(1500);
  check(await n999() === 0, 'its button turns 999 into missing in wall');
  check(await p.evaluate(() => (window.__c.state.conLog || []).some(d => d.stata === 'mvdecode wall, mv(999)' && /wall: 97 missing values/.test(d.tbl || ''))), 'and the console logs  mvdecode wall, mv(999)  with Stata\'s line (wall: 97 missing values)');
  txt = await body(); check(!/far outside its other values/.test(txt), 'the warning is gone');
  check(/About 60 rows per week \(median\): this looks like survey responses/.test(txt), 'the tab says the rows look like survey responses');
  await p.locator('[data-testid=ts-rows-hint] button').click(); await p.waitForTimeout(900);
  check(await p.evaluate(() => window.__c.state.tsRows === 'records'), 'its button picks One person / record → collapse');
  await p.getByRole('button', { name: 'Share answering…' }).click(); await p.waitForTimeout(900);
  const chips = await p.locator('[data-testid=ts-share] button').allInnerTexts();
  check(chips.join('|') === '1 (575)|2 (528)', 'Share answering… shows the answers as chips (' + chips.join(', ') + ')');
  await p.locator('[data-testid=ts-share] button', { hasText: '1 (575)' }).click();
  await p.evaluate(() => window.__c.setState({ tsW: 'weight', tsU: 'state', tsAll: true, tsSel: [] })); await p.waitForTimeout(900);
  await p.locator('[data-testid=time-series-run]').click(); await p.waitForTimeout(2500);
  txt = await body(); if (shots) await p.screenshot({ path: path.join(shots, 'survey-run.png'), fullPage: false });
  check(/1,200 records → 100 unit–weeks \(share with wall = 1, weighted by weight\)/.test(txt), 'Run collapses to the weekly share by state');
  const coefs = await p.evaluate(() => { const c = window.__c, m = (Object.entries(c._memo || {}).find(([k]) => k.startsWith('ts|' + c._tsSig)) || [])[1]; return m && m.coefs ? m.coefs.map(k => [k.term, k.b, k.se]) : null; });
  check(!!(coefs && coefs.some(k => /^time/.test(k[0])) && coefs.some(k => /^unit = /.test(k[0]))), 'the tab fitted the trend with state fixed effects');
  const stata = await p.evaluate(() => window.__c._tsLast && window.__c._tsLast.stata);
  check(/xtset gmts_unit gmts_time, delta\(7\)/.test(stata) && !/%tw/.test(stata), 'its Stata uses dates with delta(7), not %tw');
  e = await runDo(stata); check(!e.length, 'the logged Stata runs in the console' + (e.length ? ': ' + e.join(' | ') : ''));
  await p.evaluate(() => window.__c.setState({ cpOpen: true, tab: 'console' })); await p.waitForTimeout(2500);
  txt = await body(); if (shots) await p.screenshot({ path: path.join(shots, 'survey-console.png'), fullPage: false });
  const g = v => { const a = Math.abs(v), d = a >= 1 ? Math.max(0, 7 - (Math.floor(Math.log10(a)) + 1)) : 7; return v.toFixed(Math.min(7, d)).replace(/0+$/, '').replace(/\.$/, '').replace(/^(-?)0\./, '$1.'); };
  check(!!coefs && coefs.every(([, bb, se]) => txt.includes(g(bb)) && txt.includes(g(se))), 'the console prints the tab\'s estimates and SEs (' + (coefs || []).map(([t, bb, se]) => t + ' ' + g(bb) + ' (' + g(se) + ')').join('; ') + ')');
  // build .149: two weeks with no survey (set aside with drop if): the run stops until they are filled or fitted
  e = await runDo('drop if inlist(ns_source_wave, "ns20190822", "ns20191010")'); check(!e.length, 'two waves set aside' + (e.length ? ': ' + e.join(' | ') : ''));
  await p.evaluate(() => window.__c.setState({ tab: 'ts', cpOpen: false, mfMobile: 'analysis', tsU: '', tsAll: false, tsSel: [], tsGapFit: false })); await p.waitForTimeout(1200);
  await p.locator('[data-testid=time-series-run]').scrollIntoViewIfNeeded();
  await p.locator('[data-testid=time-series-run]').click(); await p.waitForTimeout(1500); txt = await body();
  check(/2 missing period\(s\) inside the analysis range[\s\S]*Fit with the gaps/.test(txt), 'with two weeks missing, the run stops and points to “Fit with the gaps”');
  await p.locator('[data-testid=ts-gap-fit]').click(); await p.waitForTimeout(700);
  check(/Unfilled periods stay missing\. The trend still counts them/.test(await body()), 'the panel says what fitting with the gaps does');
  await p.locator('[data-testid=time-series-run]').click(); await p.waitForTimeout(2500); txt = await body();
  if (shots) await p.screenshot({ path: path.join(shots, 'survey-gaps.png'), fullPage: false });
  check(/fitted with 2 missing periods \(Newey–West as Stata’s newey …, force\)/.test(txt), 'the series is fitted with the gaps, and the result says how');
  check(await p.evaluate(() => /ACF \/ PACF NEED CONSECUTIVE PERIODS/.test(document.body.textContent)), 'ACF / PACF say why they are not drawn');
  check(await p.evaluate(() => [...document.querySelectorAll('path[stroke-opacity="0.55"]')].some(el => ((el.getAttribute('d') || '').match(/M/g) || []).length === 3)), 'the data line breaks at the two missing weeks');
  const coefs2 = await p.evaluate(() => { const c = window.__c, m = (Object.entries(c._memo || {}).find(([k]) => k.startsWith('ts|' + c._tsSig)) || [])[1]; return m && m.coefs ? m.coefs.map(k => [k.term, k.b, k.se]) : null; });
  const stata2 = await p.evaluate(() => window.__c._tsLast && window.__c._tsLast.stata);
  check(/\nnewey gmts_outcome c\.gmts_trend, lag\(\d+\) force\n/.test(stata2), 'its Stata has newey …, force');
  e = await runDo(stata2); check(!e.length, 'and runs in the console' + (e.length ? ': ' + e.join(' | ') : ''));
  await p.evaluate(() => window.__c.setState({ cpOpen: true, tab: 'console' })); await p.waitForTimeout(2000); txt = await body();
  check(!!coefs2 && coefs2.every(([, bb, se]) => txt.includes(g(bb)) && txt.includes(g(se))), 'the console prints the same estimates and SEs (' + (coefs2 || []).map(([t, bb, se]) => t + ' ' + g(bb) + ' (' + g(se) + ')').join('; ') + ')');
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails.length ? fails.length + ' FAIL' : 'all ok');
  process.exit(fails.length ? 1 : 0);
})();
