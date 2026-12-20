// The console's data commands in a real browser, offline (build .145): NODE_PATH=$(npm root -g) node calculator/tests/console-data-e2e.cjs
// A timeline chart's Print-in-console code (dates read from text, preserve, collapse, xtline, restore) runs as a
// do-file: the chart is drawn by month into the Plots pane with its code, and the data are back afterwards. collapse
// typed alone shows the collapsed data in Browse and ↶ Undo brings the rows back; reshape and duplicates drop too.
// Made-up data only. GM26_SHOTS=dir saves screenshots. Fails on any console error.
const { chromium } = require('playwright'); const path = require('path'), os = require('os'), fs = require('fs');
(async () => {
  const shots = process.env.GM26_SHOTS || '', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-data-')), csv = path.join(tmp, 'made-up.csv');
  { let s = 5; const u = () => (s = (s * 16807) % 2147483647) / 2147483647; const L = ['id,when,party,vote,w'];
    for (let i = 0; i < 240; i++) L.push([i + 1, '2021-' + String(1 + (i % 12)).padStart(2, '0') + '-' + String(1 + Math.floor(u() * 27)).padStart(2, '0'), ['Blue', 'Red', 'Green'][i % 3], u() < 0.3 + 0.03 * (i % 12) ? 1 : 0, (1 + u()).toFixed(2)].join(','));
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
  const runDo = async text => { await p.evaluate(t => window.__c.cpRunMany(t), text); await p.waitForFunction(() => !window.__c._cpBatch, null, { timeout: 120000 }); await p.waitForTimeout(1500);
    return p.evaluate(() => (window.__c.state.cpErrs || []).filter(e => e.kind === 'err' && !/^end of do-file/.test(e.msg || '')).map(e => e.cmd + ' → ' + e.msg)); };
  const n = () => p.evaluate(() => window.__c._raw.n), names = () => p.evaluate(() => window.__c._raw.names.join(' '));

  // the line chart by party, by month: the page's own Stata code, run as a do-file
  const code = await p.evaluate(() => window.__c.cpChartCmd('line', { x: 'when', y: 'vote', group: 'party', tstep: 'month' }).stata);
  check(/preserve/.test(code) && /collapse \(mean\) vote, by\(_time party\)/.test(code) && /xtline vote, overlay/.test(code) && /restore/.test(code), 'the line chart\'s code: preserve, dates, collapse, xtline, restore');
  let e = await runDo(code);
  check(!e.length, 'it runs in the console without an error' + (e.length ? ': ' + e.join(' | ') : ''));
  check(await n() === 240 && await names() === 'id when party vote w', 'restore: the 240 rows and the variables are back (' + await n() + ': ' + await names() + ')');
  const pl = await p.evaluate(() => { const q = (window.__c._plots || []).filter(z => z.key === 'cb-line-0').pop(); return q ? { cmd: q.cmd, xml: q.xml } : null; });
  check(!!pl && /xtline vote, overlay/.test(pl.cmd) && /<path|<polyline|<line/.test(pl.xml), 'the lines by party reach the Plots pane, with the command that drew them — ' + (pl ? pl.cmd.split('\n').pop() + ' · ' + pl.xml.length + ' characters' : 'no plot'));
  check(!!pl && /Jan|2021m1|2021-01/.test(pl.xml), 'the time axis reads as calendar months (the collapsed _time is a %tm date)');
  if (shots) await p.screenshot({ path: path.join(shots, 'timeline-do.png') });

  // collapse typed alone: Browse shows the result; Undo brings the rows back
  e = await runDo('collapse (mean) vote (count) n=vote [pw=w], by(party)');
  check(!e.length && await n() === 3 && await names() === 'party vote n', 'collapse leaves one row per party (' + await names() + ')');
  await p.evaluate(() => window.__c.setState({ tab: 'browse', browseMode: 'data' })); await p.waitForTimeout(900);
  const txt = await p.evaluate(() => document.body.innerText); if (shots) await p.screenshot({ path: path.join(shots, 'collapsed-browse.png') });
  check(/3 rows × 3 variables/i.test(txt) && await p.evaluate(() => [...document.querySelectorAll('input, td, div')].some(e => (e.value || e.textContent || '').trim() === 'Green')), 'Browse shows the collapsed data (3 rows × 3 variables)');
  await p.evaluate(() => window.__c.undo()); await p.waitForTimeout(600);
  check(await n() === 240, '↶ Undo brings the 240 rows back');

  // reshape and duplicates drop, then Undo
  e = await runDo('keep id vote party\nreshape wide vote, i(party) j(id)');
  check(e.some(x => /not constant|not unique|variable/.test(x)) || e.length === 0, 'reshape answers (here: ' + (e[0] || 'ran') + ')');
  e = await runDo('duplicates drop party, force');
  check(!e.length && await n() === 3, 'duplicates drop party, force keeps one row per party');
  await p.evaluate(() => window.__c.undo()); await p.waitForTimeout(600);
  check(await n() === 240, 'and ↶ Undo brings them back');
  check(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fails.length ? fails.length + ' FAIL' : 'all ok');
  process.exit(fails.length ? 1 : 0);
})();
