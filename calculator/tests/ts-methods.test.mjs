// Time-series methods (build .133, audit fix 22): node --test calculator/tests/ts-methods.test.mjs
// The 11 methods below run in R, which the test runner does not have, so this file checks everything the calculator itself
// does for each of them: the setup page renders its own controls, the tsset-style summary, the packet sent to R (time
// index, the variables by role, the cycle, ARIMA orders, lags, rank, family, future predictor values) and the date labels
// put back on R's result tables.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { gunzipSync } from 'node:zlib';
const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const template = JSON.parse(page.match(/<script type="__bundler\/template">([\s\S]*?)<\/script>/)[1]);
const manifest = JSON.parse(page.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
const E = await import('data:text/javascript;base64,' + gunzipSync(Buffer.from(manifest['7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'].data, 'base64')).toString('base64'));
class Base { props = {}; setState(p, cb) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; cb?.(); } forceUpdate() {} }
globalThis.React = { createElement: (tag, props, ...children) => ({ tag, props, children }) }; globalThis.window = { innerWidth: 1440 }; globalThis.document = { documentElement: { style: { zoom: '' } } };
const C = new Function('DCLogic', template.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1] + ';return Component')(Base);
const flat = n => n == null ? [] : Array.isArray(n) ? n.flatMap(flat) : typeof n === 'object' ? [n, ...flat(n.children)] : [];
const text = n => flat(n).flatMap(x => (x.children || []).filter(k => typeof k === 'string' || typeof k === 'number')).join(' ');

// 48 months, 2018m1 to 2021m12: a trend, a seasonal wave, a count outcome and two predictors
const L = ['month,y,x1,x2,cnt'];
for (let i = 0; i < 48; i++) { const yr = 2018 + Math.floor(i / 12), m = i % 12 + 1; L.push(yr + '-' + String(m).padStart(2, '0') + ',' + (10 + 0.3 * i + 3 * Math.sin(2 * Math.PI * i / 12)).toFixed(3) + ',' + (5 + (i % 7)) + ',' + (2 + 0.1 * i).toFixed(2) + ',' + ((i * 7) % 11)); }
const raw = await E.parseCSV(new TextEncoder().encode(L.join('\n')).buffer, () => {});
const c = new C(); c._E = E; c._raw = raw;
c.state = { ...c.state, screen: 'work', nRows: raw.n, cols: raw.names.map((_, i) => E.profileCol(raw, i)), autoScreen: false, tab: 'analysis', analysisPages: {} };
const cat = c.asCatalog(), info = id => cat.find(q => q.id === id);
const base = { fields: { time: ['month'], y: ['y'] }, options: {} };
const IDS = ['decompose', 'naive', 'snaive', 'drift', 'ets', 'sarima', 'tsreg', 'ardl', 'vecm', 'breaks', 'countts'];
const KIND = { decompose: 'decompose', naive: 'forecast', snaive: 'forecast', drift: 'forecast', ets: 'forecast', sarima: 'arima', tsreg: 'regression', ardl: 'regression', vecm: 'system', breaks: 'regression', countts: 'regression' };

test('every time-series method is in the catalogue and has a kind', () => {
  for (const id of IDS) { assert.ok(info(id), id + ' in the catalogue'); assert.equal(c.tsKinds()[id], KIND[id], id); }
});

test('the monthly series reads as tsset would print it', () => {
  const b = c.tsBuild(info('naive'), base); assert.deepEqual(b.errors, []); assert.equal(b.freq, 'monthly'); assert.equal(b.series.periods.length, 48);
  const s = c.tsSummary(b, base); assert.match(s, /time variable:  month, 2018m1 to 2021m12/); assert.match(s, /delta:  1 month/); assert.match(s, /periods:  48/);
});

for (const id of IDS) test(id + ': setup page, packet and relabelled results', () => {
  const cfg = id === 'vecm' ? { fields: { time: ['month'], variables: ['y', 'x2'] }, options: { lags: 2, rank: 1 } }
    : id === 'countts' ? { fields: { time: ['month'], y: ['cnt'], predictors: ['x1'] }, options: { family: 'poisson' } }
    : id === 'tsreg' ? { fields: { time: ['month'], y: ['y'], predictors: ['x1'] }, options: { horizon: 3 }, tsFuture: { x1: ['6', '7', '8'] } }
    : id === 'ardl' || id === 'breaks' ? { fields: { time: ['month'], y: ['y'], predictors: ['x1'] }, options: {} }
    : id === 'sarima' ? { ...base, tsOrderMode: 'manual', options: { p: 1, d: 1, q: 0, P: 0, D: 1, Q: 1 } }
    : base;
  // the setup page: its sections and, for the model, the controls this method needs
  const set = () => {}, opt = () => {}, h = React.createElement, button = (label, onClick) => h('button', { onClick }, label);
  const el = c.tsSetup(info(id), cfg, h, button, set, opt, {}), T = text(el);
  assert.match(T, /1 · Time variable/, id + ' time section');
  if (id === 'vecm') { assert.match(T, /Cointegrating rank/); assert.match(T, /Lags/); }
  if (id === 'countts') { assert.match(T, /Count outcome/); assert.match(T, /Distribution/); }
  // the packet: the outcome and time become v1, v2 …; the monthly cycle is 12 unless chosen
  const p = c.tsPacket(info(id), cfg);
  assert.equal(p.id, id); assert.equal(p.options.inputMode, 'raw'); assert.equal(p.options.frequency, 12, id + ' cycle');
  assert.equal(p.tsLabels.freq, 'monthly'); assert.equal(p.tsLabels.periods.length, 48);
  const time = p.data[p.fields.time[0]]; assert.equal(time.name, 'month'); assert.equal(time.values.length, 48);
  if (id === 'vecm') { assert.deepEqual(p.fields.variables.map(k => p.data[k].name), ['y', 'x2']); assert.equal(p.options.rank, 1); assert.equal(p.options.lags, 2); assert.ok(!p.fields.y); }
  else { const y = p.data[p.fields.y[0]]; assert.equal(y.name, cfg.fields.y[0]); assert.equal(y.values.length, 48); assert.ok(y.values.every(Number.isFinite)); }
  if (cfg.fields.predictors) assert.deepEqual(p.fields.predictors.map(k => p.data[k].name), cfg.fields.predictors);
  if (id === 'countts') assert.equal(p.options.family, 'poisson');
  if (id === 'tsreg') assert.deepEqual(p.future, { [p.fields.predictors[0]]: { name: 'x1', type: 'numeric', values: [6, 7, 8] } });
  if (id === 'sarima') { assert.equal(p.options.p, 1); assert.equal(p.options.D, 1); assert.equal(p.options.Q, 1); }
  // R's results come back with decimal times (2018 + (m-1)/12); they become 2018m1 and so on, forecasts included
  const res = { tables: [{ title: 'Forecast', columns: ['Time', 'Value'], rows: [[2018, 1], [2021 + 11 / 12, 2], [2022, 3]] }] };
  const out = c.tsRelabel(JSON.parse(JSON.stringify(res)), p);
  assert.deepEqual(out.tables[0].rows.map(r => r[0]), ['2018m1', '2021m12', '2022m1']);
});

test('ARIMA orders: automatic unless set by hand', () => {
  const auto = c.tsPacket(info('sarima'), base); assert.equal(auto.options.p, -1); assert.equal(auto.options.d, -1); assert.equal(auto.options.q, -1);
  const man = c.tsPacket(info('sarima'), { ...base, tsOrderMode: 'manual', options: {} }); assert.equal(man.options.p, 1); assert.equal(man.options.d, 0); assert.equal(man.options.Q, 0);
});

test('regression with predictors asks for their future values before running', () => {
  assert.throws(() => c.tsPacket(info('tsreg'), { fields: { time: ['month'], y: ['y'], predictors: ['x1'] }, options: { horizon: 2 }, tsFuture: { x1: ['6'] } }), /future value of x1/);
});

test('a time variable that is missing or not a date stops before R starts', () => {
  assert.match(c.tsBuild(info('ets'), { fields: { y: ['y'] }, options: {} }).errors[0], /Choose the time variable/);
  assert.throws(() => c.tsPacket(info('ets'), { fields: { time: ['x2'], y: ['y'] }, options: {} }), /no usable time values|fractional values/);
});
