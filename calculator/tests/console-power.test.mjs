// Build .150: Stata's power and ciwidth commands in the console (src/console-power.js), on the shipped bundle:
//   node --test calculator/tests/console-power.test.mjs
// Each worked example of the Stata 19 manuals' [PSS-2] power onemean, twomeans, pairedmeans, oneproportion,
// twoproportions, onecorrelation and oneway entries, [PSS-3] ciwidth onemean and [PSS-4] Unbalanced designs gives the
// manual's sample size or power here. The fractional sample sizes (nfractional) are R's: power.t.test(strict = TRUE),
// power.prop.test(strict = TRUE), power.anova.test, and uniroot on Fisher's z and on the score test (the R lines below).
// No data are used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
class Base { props = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
globalThis.React = { createElement: (tag, props, ...children) => ({ tag, props, children }) };
globalThis.window = { innerWidth: 1440, addEventListener() {}, removeEventListener() {} }; globalThis.requestAnimationFrame = f => setTimeout(f, 0); globalThis.document = { documentElement: { style: { zoom: '' } } };
const C = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);

// a console with no data in memory: power needs none
function fresh() {
  const c = new C(); c._E = E; c.jumpArm = () => {}; c.scrollToLabel = () => {}; c.flash = () => {}; c.notePush = () => {};
  c.state = { ...c.state, screen: 'work', tab: 'one', conLog: [], cpErrs: [], cpOpen: true };
  return c;
}
async function run(lines) {
  const c = fresh(); c.cpRunMany(lines); const t0 = Date.now();
  await new Promise(res => { const tick = () => { if (!c._cpBatch || Date.now() - t0 > 60000) return res(); setTimeout(tick, 20); }; setTimeout(tick, 20); });
  await new Promise(r => setTimeout(r, 100));
  return { c, errs: (c.state.cpErrs || []).filter(e => e.kind === 'err' && e.msg && !/^end of do-file/.test(e.msg)).map(e => e.msg), log: c.state.conLog };
}
// the value printed on a "label = value" line
const val = (text, label, from) => { const L = String(text).split('\n'), i0 = from ? L.findIndex(l => l.startsWith(from)) : 0, l = L.slice(Math.max(0, i0)).find(x => new RegExp('^\\s*' + label.replace(/[/()]/g, '\\$&') + ' =').test(x)); return l ? Number(l.split('=')[1].trim().split(/\s/)[0].replace(/,/g, '')) : NaN; };

test('the manuals\' examples: sample sizes and powers as Stata reports them', async () => {
  // [command, what to read (block heading, label), Stata's value]
  const cases = [
    ['power onemean 15 40, sd(40)', 'N', 23], ['power onemean 15, diff(25) sd(40)', 'N', 23], ['power onemean 15 40, sd(40) knownsd', 'N', 21],
    ['power onemean 15 40, n(30) sd(40)', 'power', 0.9112], ['power onemean 15 40, n(20) sd(40) alpha(0.132) onesided knownsd', 'power', 0.9533],
    ['power twomeans 3 2.7', 'N', 352, 'N per group', 176], ['power twomeans 3 2.7, sd1(0.8) sd2(0.7)', 'N', 200, 'N per group', 100],
    ['power twomeans 3, sd1(0.8) sd2(0.7) diff(-0.3)', 'N', 200, 'N per group', 100], ['power twomeans 3 2.7, sd1(0.8) sd2(0.7) n1(120) compute(N2)', 'N', 202, 'N2', 82],
    ['power twomeans 3 2.7, sd1(0.8) sd2(0.7) nratio(2)', 'N', 237, 'N1', 79, 'N2', 158], ['power twomeans 0 1, nratio(2)', 'N', 39, 'N1', 13, 'N2', 26],
    ['power twomeans 0 1, n(30)', 'power', 0.7529], ['power twomeans 0 1, n1(15)', 'power', 0.7529], ['power twomeans 0 1, n(30) nratio(2)', 'power', 0.7029],
    ['power twomeans 0 1, n1(10) n2(20)', 'power', 0.7029], ['power twomeans 0 1, n1(10) n(30)', 'power', 0.7029],
    ['power pairedmeans 111 106.71, sddiff(16.04)', 'N', 112], ['power pairedmeans, altdiff(-4.29) sddiff(16.04)', 'N', 112],
    ['power pairedmeans 111 106.71, corr(0.285) sd1(13.85) sd2(12.95)', 'N', 112, 'sd_d', 16.0403],
    ['power oneproportion 0.3 0.5', 'N', 44], ['power oneproportion 0.3, diff(0.2)', 'N', 44], ['power oneproportion 0.3 0.5, test(wald)', 'N', 50], ['power oneproportion 0.3 0.5, n(30)', 'power', 0.6534],
    ['power twoproportions 0.015 0.001', 'N', 1270, 'N per group', 635], ['power twoproportions 0.015 0.001, effect(oratio)', 'N', 1270, 'delta', 0.0657],
    ['power twoproportions 0.015, oratio(0.0657)', 'N', 1270, 'N per group', 635],
    ['power onecorrelation 0 0.5, onesided', 'N', 24], ['power onecorrelation 0 0.7, onesided', 'N', 12], ['power onecorrelation 0 0.5, n(15) onesided', 'power', 0.6018],
    ['power onecorrelation 0.5 0.3, n(24)', 'power', 0.1957],
    ['power oneway 260 289 295, varerror(4900)', 'N', 207, 'N per group', 69, 'delta', 0.2183], ['power oneway, varmeans(233.5556) ngroups(3) varerror(4900)', 'N', 207, 'N per group', 69],
    ['ciwidth onemean, sd(0.8) probwidth(0.96) width(0.5)', 'N', 56], ['ciwidth onemean, sd(0.8) width(0.5) knownsd', 'N', 40], ['ciwidth onemean, sd(0.8) n(50) width(0.5)', 'Pr_width', 0.8501],
    ['ciwidth onemean, width(1) probwidth(0.9)', 'N', 24], ['ciwidth onemean, width(1) probwidth(0.9) nfractional', 'N', 23.8582], ['ciwidth onemean, n(24) probwidth(0.9)', 'width', 0.9963],
    ['ciwidth onemean, sd(2500) probwidth(0.96) width(3000)', 'N', 20], ['ciwidth onemean, sd(2500) width(3000) knownsd', 'N', 11],
  ];
  const problems = [];
  for (const [cmd, ...want] of cases) {
    const r = await run(cmd); if (r.errs.length) { problems.push(cmd + ' → ' + r.errs[0]); continue; }
    const text = r.log.map(d => d.tbl || '').join('\n'), est = text.split('\n').findIndex(l => /^Estimated (sample size|power|width|probability)s?/.test(l) && l.endsWith(':'));
    for (let i = 0; i < want.length; i += 2) {
      const k = want[i], v = want[i + 1], inEst = !['sd_d', 'delta'].includes(k), got = inEst ? val(text.split('\n').slice(est).join('\n'), k) : val(text, k);
      if (!(Math.abs(got - v) <= (Number.isInteger(v) ? 0 : 0.00005 + 1e-12))) problems.push(cmd + ': ' + k + ' = ' + got + ', Stata ' + v);
    }
  }
  assert.deepEqual(problems, []);
});

test('fractional sample sizes are R\'s, and the layout is Stata\'s', async () => {
  // R: power.t.test(delta = .5, power = .8, strict = TRUE)$n = 63.76561; type = "one.sample" 33.36713;
  // power.prop.test(p1 = .5, p2 = .6, power = .8, strict = TRUE)$n = 387.3377; power.anova.test(groups = 3, between.var = .09375,
  // within.var = 1, power = .8)$n = 52.39660; Fisher's z for r = .3: 84.92761; the score test for .5 against .6: 193.84697
  const cases = [['power twomeans 0 .5, nfractional', 'N per group', 63.76561], ['power onemean 0 .5, nfractional', 'N', 33.36713], ['power pairedmeans, altdiff(.5) sddiff(1) nfractional', 'N', 33.36713],
    ['power twoproportions .5 .6, nfractional', 'N per group', 387.33766], ['power oneway, ngroups(3) varmeans(.0625) nfractional', 'N per group', 52.39660],
    ['power onecorrelation 0 .3, nfractional', 'N', 84.92761], ['power oneproportion .5 .6, nfractional', 'N', 193.84697]];
  for (const [cmd, k, v] of cases) {
    const r = await run(cmd); assert.deepEqual(r.errs, [], cmd);
    const text = r.log.map(d => d.tbl).join('\n'); assert.ok(Math.abs(val(text, k, 'Estimated') - v) < 0.00006, cmd + ': ' + val(text, k, 'Estimated') + ' vs R ' + v);
  }
  const r = await run('power twomeans 3 2.7'), t = r.log[0].tbl;
  assert.equal(t, ['Performing iteration ...', '', 'Estimated sample sizes for a two-sample means test', 't test assuming sd1 = sd2 = sd', 'H0: m2 = m1  versus  Ha: m2 != m1', '', 'Study parameters:', '',
    '        alpha =    0.0500', '        power =    0.8000', '        delta =   -0.3000', '           m1 =    3.0000', '           m2 =    2.7000', '           sd =    1.0000', '',
    'Estimated sample sizes:', '', '            N =       352', '  N per group =       176'].join('\n'));
  assert.match(r.log[0].r, /^power\.t\.test\(power = 0\.8, delta = 0\.3, sd = 1, sig\.level = 0\.05, strict = TRUE\)/);
  // two columns for the optional values of pairedmeans; a total that does not split evenly reports the sizes used
  const p = (await run('power pairedmeans 111 106.71, corr(0.285) sd1(13.85) sd2(12.95)')).log[0].tbl;
  // build .154: no gap between the columns, and two spaces before (difference), as in Stata 19's own log (check pack, part 5)
  assert.match(p, /\n        alpha =    0\.0500          ma1 =  111\.0000\n/); assert.match(p, /\n           da =   -4\.2900         corr =    0\.2850\n         sd_d =   16\.0403\n/);
  const o = (await run('power twomeans 0 1, n(31)')).log[0].tbl;
  assert.match(o, /Study parameters:\n\n        alpha =    0\.0500\n            N =        31\n        delta/); assert.match(o, /Actual sample sizes:\n\n            N =        30\n  N per group =        15\n/);
  assert.match((await run('power twoproportions 0.015 0.001')).log[0].tbl, /delta =   -0\.0140  \(difference\)\n[\s\S]*N =     1,270\n/);
  // r() holds the results
  const s = await run('power twomeans 0 .5\ndisplay r(N) " " r(N1) " " r(power)');
  assert.equal(s.log[1].tbl, '128 64 .8');
});

test('what the console does not compute says so, and nothing is printed', async () => {
  // build .154: the messages are Stata 19's (check pack, part 5)
  const cases = [['power', /a method is required/], ['power logrank 0.5', /power logrank is not available here/],
    // build .153: lists, table and the effect size run now (tests/step6-power.test.mjs); graph does not
    ['power twomeans 0 (.5 .6), graph', /option graph is not available here/], ['power twomeans 0 .5, n(100) power(.9)', /together compute the effect size/],
    ['power onemean 0 .5, n(20.5)', /option n\(\) must contain positive integers/], ['power twomeans 0 .5, bogus(3)', /option bogus not allowed/], ['power twomeans 0', /experimental-group mean is required to compute sample size/],
    ['power twoproportions .5 .6, test(fisher)', /test\(fisher\) computes the power only/], ['power oneway 1 2 3, onesided', /onesided not allowed/],
    ['ciwidth twomeans, width(1)', /ciwidth twomeans is not available here/], ['ciwidth onemean, width(1)', /both options width\(\) and probwidth\(\) are required to compute sample size/], ['power pairedmeans 1 2', /one of corr\(\) or sddiff\(\) must be specified/]];
  for (const [cmd, re] of cases) { const r = await run(cmd); assert.ok(r.errs.some(e => re.test(e)), cmd + ' → ' + JSON.stringify(r.errs)); assert.equal(r.log.length, 0, cmd); }
});

test('display works out functions of arithmetic (asin, atanh, invttail) and parenthesized numbers', async () => {
  const r = await run(['display abs(2*asin(sqrt(0.6))-2*asin(sqrt(0.5)))', 'display ceil((384.1458820694124)/1)', 'display atanh(sqrt(4/(4+48)))', 'display round(-2.5) " " round(-5/2)',
    'scalar gm_tc = invttail(48, 0.025)', 'scalar gm_zc = atanh(sqrt(gm_tc^2/(gm_tc^2+48)))', 'display normal((atanh(0.3)+0.3/98-gm_zc)*sqrt(47))+normal((-(atanh(0.3)+0.3/98)-gm_zc)*sqrt(47))'].join('\n'));
  assert.deepEqual(r.errs, []);
  // R: abs(2*asin(sqrt(.6)) - 2*asin(sqrt(.5))) = 0.2013579; pwr::pwr.r.test(r = .3, n = 50)$power = 0.5715558
  assert.deepEqual(r.log.map(d => d.tbl), ['.20135792', '385', '.28480905', '-3 -3', '.57155584']);
});

test('the Help guide\'s planning examples run in the console', async () => {
  // build .150: `ciwidth onemean, sd(15) width(4)` stopped (Stata needs probwidth() unless knownsd); the guide now uses
  // a vote share on a 0–100 scale, whose SD at 50% is 50: ±3 points is width(6), 1,068 respondents
  const G = JSON.parse(fs.readFileSync(new URL('../src/model-guide.json', import.meta.url), 'utf8'));
  const want = { power_t: 92, power_prop: 1565, power_corr: 85, power_anova: 56, precision: 1068 };
  for (const [id, n] of Object.entries(want)) {
    const cmd = G.find(e => e.id === 'advanced-' + id).stata, r = await run(cmd); assert.deepEqual(r.errs, [], cmd);
    const t = r.log[0].tbl; assert.equal(val(t, /N per group/.test(t) ? 'N per group' : 'N', 'Estimated'), n, cmd);
  }
});
