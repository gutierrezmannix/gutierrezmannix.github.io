// Calendar preparation for GM26.1. Bundled into the existing engine; no network dependencies.
// build .117: the event and range boxes read the same formats as the data (2017-01, 2017m1, Jan 2017, ene 2017,
// 2014q3, Q3 2014, 2014-07-01 …); weekly periods are weeks starting on Monday; trading days count Monday–Friday
const TSP_MON = { jan: 1, ene: 1, january: 1, enero: 1, feb: 2, february: 2, febrero: 2, mar: 3, march: 3, marzo: 3, apr: 4, abr: 4, april: 4, abril: 4, may: 5, mayo: 5, jun: 6, june: 6, junio: 6, jul: 7, july: 7, julio: 7, aug: 8, ago: 8, august: 8, agosto: 8, sep: 9, sept: 9, set: 9, september: 9, septiembre: 9, setiembre: 9, oct: 10, october: 10, octubre: 10, nov: 11, november: 11, noviembre: 11, dec: 12, dic: 12, december: 12, diciembre: 12 };
export function tsTradingOf(t) { const d = (((t - 3) % 7) + 7) % 7; return d > 4 ? NaN : 5 * Math.floor((t - 3) / 7) + d; }
export function tsDayOfTrading(b) { return 7 * Math.floor(b / 5) + (((b % 5) + 5) % 5) + 3; }
// build .148: weeks start on Monday, unless every date of the time variable falls on one weekday (weekly survey waves
// fielded from a Thursday, say): then they start on that day, so each wave keeps its own date. tsSetupControls sets it
// from the data each time; the labels, the event and range boxes and the scripts follow it.
let TS_WEEK0 = 3;   // the day code (days since Friday 1 Jan 1960) of a first day of a week: 3 = Monday 4 Jan 1960
export function tsWeekStart(k) { if (k !== undefined) TS_WEEK0 = Number.isInteger(k) && k >= 0 && k <= 6 ? k : 3; return TS_WEEK0; }
export function tsWeekDay(k = TS_WEEK0) { return ['Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'][((k % 7) + 7) % 7]; }
export function tsWeekOf(jsDay) { return Number.isInteger(jsDay) && jsDay >= 0 && jsDay <= 6 ? ((jsDay - 5) % 7 + 7) % 7 : 3; }
export function tsDayTo(t, to) { if (!Number.isFinite(t)) return NaN; return to === 'weekly' ? Math.floor((t - TS_WEEK0) / 7) : to === 'trading' ? tsTradingOf(t) : t; }
export function tsPeriod(value, frequency) {
  if (value == null || String(value).trim() === '') return NaN;
  const s = String(value).trim().toLowerCase().replace(/\s+/g, ' '), mon = w => TSP_MON[String(w).replace(/\.$/, '')] || 0;
  const day = (y, m, d) => { const t = Date.UTC(y, m - 1, d), x = new Date(t); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? Math.round((t - Date.UTC(1960, 0, 1)) / 86400000) : NaN; };
  let m, ymd = null, ym = null, yq = null;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) ymd = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/^(\d{4}) ?[-/.m] ?(\d{1,2})$/))) ym = [+m[1], +m[2]];
  else if ((m = s.match(/^(\d{4}) ?[-/ ]? ?q([1-4])$/))) yq = [+m[1], +m[2]];
  else if ((m = s.match(/^q([1-4]) ?[-/ ]? ?(\d{4})$/))) yq = [+m[2], +m[1]];
  else if ((m = s.match(/^([a-zá-ú]{3,10})\.?[ -](?:de )?(\d{4})$/)) && mon(m[1])) ym = [+m[2], mon(m[1])];
  else if ((m = s.match(/^(\d{4})[ -]([a-zá-ú]{3,10})$/)) && mon(m[2])) ym = [+m[1], mon(m[2])];
  else if ((m = s.match(/^([a-zá-ú]{3,10})\.? (\d{1,2}),? (\d{4})$/)) && mon(m[1])) ymd = [+m[3], mon(m[1]), +m[2]];
  else if ((m = s.match(/^(\d{1,2})[ -]?(?:de )?([a-zá-ú]{3,10})\.?,?[ -]?(?:de )?(\d{4})$/)) && mon(m[2])) ymd = [+m[3], mon(m[2]), +m[1]];
  const okM = a => !!a && a[1] >= 1 && a[1] <= 12;
  if (frequency === 'monthly') return okM(ym) ? (ym[0] - 1960) * 12 + ym[1] - 1 : okM(ymd) ? (ymd[0] - 1960) * 12 + ymd[1] - 1 : NaN;
  if (frequency === 'quarterly') return yq ? (yq[0] - 1960) * 4 + yq[1] - 1 : okM(ym) ? (ym[0] - 1960) * 4 + Math.floor((ym[1] - 1) / 3) : okM(ymd) ? (ymd[0] - 1960) * 4 + Math.floor((ymd[1] - 1) / 3) : NaN;
  if (frequency === 'daily' || frequency === 'weekly' || frequency === 'trading') return ymd ? tsDayTo(day(ymd[0], ymd[1], ymd[2]), frequency) : NaN;
  return /^-?\d+$/.test(s) ? Number(s) : NaN;
}
export function tsDateLabel(t, frequency) {
  if (!Number.isFinite(t)) return '—'; t = Math.round(t);
  if (frequency === 'monthly' || frequency === 'quarterly') { const n = frequency === 'monthly' ? 12 : 4, y = 1960 + Math.floor(t / n), p = ((t % n) + n) % n + 1; return y + '-' + (n === 4 ? 'Q' + p : String(p).padStart(2, '0')); }
  if (frequency === 'daily' || frequency === 'weekly' || frequency === 'trading') return new Date(Date.UTC(1960, 0, 1) + (frequency === 'weekly' ? 7 * t + TS_WEEK0 : frequency === 'trading' ? tsDayOfTrading(t) : t) * 86400000).toISOString().slice(0, 10);
  return String(t);
}
export function tsCoarsen(t, from, to) {
  if (to === 'same' || from === to) return t;
  if (from === 'weekly' || from === 'trading') { t = from === 'weekly' ? 7 * t + TS_WEEK0 : tsDayOfTrading(t); from = 'daily'; }
  if (from === 'monthly') return to === 'yearly' ? 1960 + Math.floor(t / 12) : to === 'quarterly' ? Math.floor(t / 3) : NaN;
  if (from === 'quarterly' && to === 'yearly') return 1960 + Math.floor(t / 4);
  if (from === 'daily') { const d = new Date(Date.UTC(1960, 0, 1) + t * 86400000), y = d.getUTCFullYear(), m = d.getUTCMonth(); return to === 'yearly' ? y : to === 'monthly' ? (y - 1960) * 12 + m : to === 'quarterly' ? (y - 1960) * 4 + Math.floor(m / 3) : NaN; }
  return NaN;
}
function tsExpected(t, from, to) {
  if (from === to) return 1;
  if (from === 'monthly') return to === 'yearly' ? 12 : 3;
  if (from === 'quarterly') return 4;
  if (from === 'daily') {
    let y, m, span;
    if (to === 'yearly') { y = t; m = 0; span = 12; }
    else { span = to === 'monthly' ? 1 : 3; const n = to === 'monthly' ? 12 : 4; y = 1960 + Math.floor(t / n); m = (((t % n) + n) % n) * span; }
    return (Date.UTC(y, m + span, 1) - Date.UTC(y, m, 1)) / 86400000;
  }
  return NaN;
}
export function tsPrepare(o) {
  const from = o.frequency || 'yearly', to = o.target && o.target !== 'same' ? o.target : from;
  const agg = o.aggregate || 'none', groups = new Map(), sourceKeys = new Set(), examples = [], idSeen = new Set(), out = { frequency: to, collapse: o.collapse ? o.collapse.stat : '', missingId: 0, repeatedIds: 0, badWeight: 0, cellN: [], inputRows: 0, duplicates: 0, invalidTime: 0, invalidUnit: 0, missingOutcome: 0, incomplete: 0, gaps: 0, rows: [], t: [], y: [], unit: [] };
  if (!o.y) return { ...out, error: 'Pick an outcome before preparing the series.' };
  if (o.source && (o.sourceValue == null || o.sourceValue === '')) return { ...out, error: 'Choose one value of the measurement/source variable, or clear that filter.' };
  if (o.collapse && agg === 'rate') return { ...out, error: 'Collapsing records and recomputing a population rate cannot be combined. Collapse a 0/1 or count outcome with Mean or Sum instead.' };
  if (to !== from && agg === 'none' && !o.collapse) return { ...out, error: 'Choose an aggregation rule explicitly before changing the analysis frequency.' };
  if (to === from && !['none', 'rate'].includes(agg) && !o.collapse) return { ...out, error: 'Keep-original frequency preserves each observation. Choose a coarser frequency to sum or average periods.' };
  if (agg === 'rate' && (!o.numerator || !o.population)) return { ...out, error: 'Recomputing a rate requires a count numerator and a population denominator.' };
  if (agg === 'rate' && (!Number.isFinite(Number(o.scale)) || Number(o.scale) <= 0)) return { ...out, error: 'The rate multiplier must be a positive number.' };
  for (let i = 0; i < o.y.length; i++) {
    if (o.mask && !o.mask[i]) continue;
    if (o.source && String(o.source[i]) !== String(o.sourceValue)) continue;
    const u0 = o.unit ? o.unit[i] : 'all';
    if (u0 == null || u0 === '' || (typeof u0 === 'number' && !Number.isFinite(u0))) { out.invalidUnit++; continue; }
    const u = String(u0); if (o.selected && !o.selected.has(u)) continue;
    let t;
    if (o.mode === 'parts') {
      const y = o.time && o.time[i], p = o.part && o.part[i], n = from === 'quarterly' ? 4 : 12;
      t = Number.isInteger(y) && y >= 100 && y <= 9999 && Number.isInteger(p) && p >= 1 && p <= n ? (y - 1960) * n + p - 1 : NaN;
    } else t = o.time && o.time[i];
    if (!Number.isInteger(t)) { out.invalidTime++; continue; }
    const tt = tsCoarsen(t, from, to);
    if (!Number.isFinite(tt)) return { ...out, error: 'That frequency conversion is unsupported. Keep the original frequency or select a supported calendar aggregation.' };
    if (Number.isFinite(o.start) && tt < o.start || Number.isFinite(o.end) && tt > o.end) continue;
    out.inputRows++;
    const key = JSON.stringify([u, t]);
    const C = o.collapse;
    if (C) { if (C.id) { const v0 = C.id[i]; if (v0 == null || v0 === '' || (typeof v0 === 'number' && !Number.isFinite(v0))) out.missingId++; else { const ik = JSON.stringify([u, t, String(v0)]); if (idSeen.has(ik)) out.repeatedIds++; idSeen.add(ik); } } }
    else if (sourceKeys.has(key)) { out.duplicates++; { const ex = (o.unit ? u + ' / ' : '') + tsDateLabel(t, from); if (examples.length < 4 && !examples.includes(ex)) examples.push(ex); } } sourceKeys.add(key);
    const k = JSON.stringify([u, tt]); let g = groups.get(k);
    if (!g) { g = { u, t: tt, n: 0, sum: 0, valid: 0, pop: null, popVaries: false }; groups.set(k, g); }
    g.n++; const v = agg === 'rate' ? o.numerator[i] : o.y[i];
    if (C && typeof v === 'number' && Number.isFinite(v)) { const w = C.weight ? C.weight[i] : 1; if (!(Number.isFinite(w) && w > 0)) { out.badWeight++; g.n--; continue; } (g.vals || (g.vals = [])).push(v); (g.ws || (g.ws = [])).push(w); }
    if (typeof v === 'number' && Number.isFinite(v)) { g.sum += v; g.valid++; if (agg === 'rate' && v < 0) return { ...out, error: 'A count numerator cannot be negative.' }; }
    else out.missingOutcome++;
    if (agg === 'rate') { const p = o.population[i]; if (!Number.isFinite(p) || p <= 0) return { ...out, error: 'Population must be observed and positive for every contributing row.' }; if (g.pop != null && Math.abs(g.pop - p) > 1e-8 * Math.max(1, p)) g.popVaries = true; g.pop = p; }
  }
  if (out.invalidTime || out.invalidUnit) return { ...out, error: out.invalidTime + ' invalid/missing time values and ' + out.invalidUnit + ' missing unit identifiers. Correct or explicitly filter these records.' };
  if (out.duplicates) return { ...out, error: o.unit ? out.duplicates + ' extra observations share a unit and original period (' + examples.join('; ') + '). Resolve the source/methodology, refine the unit identifier, or — if each row is a person or record (survey) — choose EACH ROW IS: One person / record → collapse. Records are never averaged without that choice.' : out.duplicates + ' extra row(s) repeat a period (' + examples.join('; ') + '). If each row is a different unit (state, country…), choose it as the UNIT (PANEL) VARIABLE; if each row is a person or record (survey), choose EACH ROW IS: One person / record → collapse; if they are different measurements, use the source filter under More data preparation. Records are never averaged without that choice.' };
  for (const g of groups.values()) {
    if (g.popVaries) return { ...out, error: 'The population denominator varies within an aggregate period. Supply an appropriate period-level denominator; populations are never summed across months.' };
    const complete = o.collapse ? !!(g.vals && g.vals.length) : g.n === tsExpected(g.t, from, to) && g.valid === g.n;
    if (o.collapse) out.cellN.push(g.vals ? g.vals.length : 0);
    if (!complete) out.incomplete++;
    const y = !complete ? NaN : o.collapse ? tsCollapseValue(g.vals, g.ws, o.collapse.stat) : agg === 'mean' ? g.sum / g.valid : agg === 'rate' ? g.sum / g.pop * (Number(o.scale) || 100000) : g.sum;
    out.rows.push({ u: g.u, t: g.t, y });
  }
  out.rows.sort((a, b) => a.u.localeCompare(b.u) || a.t - b.t);
  // Time step: data observed every k periods (e.g. a biennial survey: 2014, 2016, …) form a regular series with
  // delta k, as Stata's tsset …, delta(k). Detected as the greatest common divisor of the observed spacings.
  const seen = new Map();
  for (const r of out.rows) if (Number.isFinite(r.y)) { const a = seen.get(r.u) || []; a.push(r.t); seen.set(r.u, a); }
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  let g = 0; for (const a of seen.values()) for (let j = 1; j < a.length; j++) g = gcd(g, a[j] - a[j - 1]);
  out.stepDetected = g > 1 ? g : 1;
  const step = Number.isInteger(Number(o.step)) && Number(o.step) >= 1 ? Number(o.step) : out.stepDetected;
  out.step = step;
  // Missing periods inside each unit's observed span; values the user supplies fill them (flagged, never silent).
  out.missing = []; out.filled = 0;
  const at = new Map(out.rows.map((r, i) => [r.u + '|' + r.t, i]));
  for (const [u, a] of seen) {
    const obs = new Map(out.rows.filter(r => r.u === u && Number.isFinite(r.y)).map(r => [r.t, r.y]));
    for (let t = a[0] + step; t < a[a.length - 1]; t += step) {
      if (obs.has(t)) continue;
      let pt = t - step; while (!obs.has(pt)) pt -= step; let nt = t + step; while (!obs.has(nt)) nt += step;
      const key = u + '|' + t, v = o.fills ? o.fills.get(key) : undefined, fill = typeof v === 'number' && Number.isFinite(v) ? v : null;
      out.missing.push({ u, t, prev: { t: pt, y: obs.get(pt) }, next: { t: nt, y: obs.get(nt) }, fill });
      if (fill !== null) { out.filled++; if (at.has(key)) out.rows[at.get(key)] = { u, t, y: fill, filled: true }; else out.rows.push({ u, t, y: fill, filled: true }); }
    }
  }
  if (out.filled) out.rows.sort((a, b) => a.u.localeCompare(b.u) || a.t - b.t);
  if (step > 1) out.rows = out.rows.filter(r => Number.isFinite(r.y) || seen.has(r.u) && (r.t - seen.get(r.u)[0]) % step === 0);
  const perUnit = new Map();
  for (const r of out.rows) { out.t.push(r.t); out.y.push(r.y); out.unit.push(r.u); if (Number.isFinite(r.y)) { const a = perUnit.get(r.u) || []; a.push(r.t); perUnit.set(r.u, a); } }
  for (const times of perUnit.values()) for (let j = 1; j < times.length; j++) out.gaps += Math.max(0, Math.round((times[j] - times[j - 1]) / step) - 1);
  out.offGrid = 0; for (const times of perUnit.values()) for (let j = 1; j < times.length; j++) if ((times[j] - times[j - 1]) % step) out.offGrid++;
  out.nUnits = perUnit.size; out.valid = out.y.filter(Number.isFinite).length;
  if (!out.valid) out.error = 'No complete periods with an observed outcome remain.';
  else if (out.offGrid) out.error = 'Some observed periods are not a multiple of the time step (' + step + ') apart. Choose a time step of 1 under More data preparation.';
  // build .149: o.allowGaps (the "Fit with the gaps" choice) fits the observed periods and leaves the others missing
  else if (out.gaps && !o.allowGaps) out.error = out.gaps + ' missing period(s) inside the analysis range. Gaps remain missing, never zero. Fill them with values you choose under “Missing periods” below, choose a contiguous range using the period limits, or choose “Fit with the gaps” there (as Stata’s newey …, force: Newey–West then uses the pairs of periods that are both observed).';
  if (o.average && perUnit.size > 1) { const spans = [...perUnit.values()].map(a => a.join(',')); if (spans.some(a => a !== spans[0])) out.error = 'Averaging units requires matching observed periods. Choose a common complete date range first.'; }
  return out;
}

// build .148: survey codes for "not asked", "refused", "don't know" (99, 999, 98, 9 … and -9, -99 …) that sit far outside
// a variable's other values: above them by more than their whole range, or negative when every other value is not.
// Values inside the range (a real 9 on a 0–10 scale, an age of 99) are never flagged.
const TS_CODES = new Set([9, 99, 999, 9999, 99999, 98, 998, 9998, 97, 997, 9997, 96, 996, 88, 888, 8888, 77, 777, 7777, 66, 666, -7, -8, -9, -77, -88, -97, -98, -99, -999, -9999]);
export function tsMissingCodes(a) {
  const cnt = new Map(); let lo = Infinity, hi = -Infinity, n = 0;
  for (const v of a) { if (!Number.isFinite(v)) continue; if (TS_CODES.has(v)) cnt.set(v, (cnt.get(v) || 0) + 1); else { if (v < lo) lo = v; if (v > hi) hi = v; n++; } }
  if (n < 5 || !cnt.size) return { codes: [], lo, hi };
  const span = Math.max(hi - lo, 1), codes = [...cnt].filter(([v]) => v > 0 ? v > hi + span : lo >= 0).sort((x, y) => x[0] - y[0]).map(([v, k]) => ({ v, n: k }));
  return { codes, lo, hi };
}
export function tsSetupControls(C, out, picker, chip) {
  const S = C.state, E = C._E;
  const find = names => S.cols.find(c => names.includes(c.name.toLowerCase()))?.name || '';
  const textDates = () => C.memo('tsTxtGuess|' + (S.dver || 0), () => { for (const c of S.cols) { if (c.type === 'numeric') continue; const col = C._raw.cols[C._raw.names.indexOf(c.name)]; if (!col) continue; const r = E.tsdReadText(col.a.slice(0, 2000)); const n = col.a.slice(0, 2000).filter(v => v != null && v !== '').length; if (r.freq && n && r.invalid <= n * 0.1) return c.name; } return ''; });
  const tv = S.tsT != null ? S.tsT : (find(['year', 'yr', 'time', 'date', 'fecha', 'period', 'periodo']) || textDates());
  // Text dates (2015-01-01, 2015m1, "Nov 1, 2011"…) are read into the same Stata period codes as numeric dates.
  const tmeta = tv ? C.effMeta(tv) : null;
  const dayNum = !!(tmeta && tmeta.type === 'numeric' && C.ctFmtOf && C.ctFmtOf(tv) === '%td');
  const tread = tmeta && tmeta.type !== 'numeric' ? C.memo('tsTxt|' + tv + '|' + (S.dver || 0) + '|' + (S.tsDateOrder || ''), () => {
    const raw = C._raw, col = raw.cols[raw.names.indexOf(tv)];
    // build .117: dates like 01/02/2014 are read in the order chosen (S.tsDateOrder); when the data cannot tell, day/month
    // first for a file with Spanish column names, else month/day — always said under the time variable, with a switch
    let r = E.tsdReadText(col ? col.a : [], S.tsDateOrder || 'auto'), guess = '';
    if (r.ambiguous && !S.tsDateOrder) { const es = raw.names.some(n => /(^|_)(fecha|a[nñ]o|anio|mes|d[ií]a|periodo|entidad|estado|municipio|poblaci[oó]n)($|_)/i.test(n)); guess = es ? 'dmy' : 'mdy'; r = E.tsdReadText(col ? col.a : [], guess); r.ambiguous = true; }
    let freq = r.freq === 'yearly' ? 'yearly' : r.freq, codes = r.codes;
    const week0 = r.freq === 'daily' && E.tsdCommonWeekday ? tsWeekOf(E.tsdCommonWeekday(r.codes)) : 3; tsWeekStart(week0);
    if (freq === 'daily') { const k = E.tsdDailyKind(codes, null, null); if (['monthly', 'quarterly', 'yearly'].includes(k)) { codes = E.tsdFromDays(codes, k); freq = k; } else if (k === 'weekly' || k === 'trading') { codes = Float64Array.from(codes, t => tsDayTo(t, k)); freq = k; } }
    return { freq, codes, raw: r.codes, rawFreq: r.freq, order: r.order, slash: r.slash, ambiguous: !!r.ambiguous, guess, invalid: r.invalid, bad: r.bad, example: col ? col.a.find(v => v != null && v !== '') : '', week0 };
  }) : dayNum ? C.memo('tsDayNum|' + tv + '|' + (S.dver || 0), () => {
    // build .148: a numeric daily date (%td, as  gen d = date(…)  and  format d %td  make it) is read like text dates
    const a = C.numCore(tv)?.a || [], raw = Float64Array.from(a, x => Number.isInteger(x) ? x : NaN), week0 = E.tsdCommonWeekday ? tsWeekOf(E.tsdCommonWeekday(raw)) : 3; tsWeekStart(week0);
    let freq = 'daily', codes = raw; const k = E.tsdDailyKind(raw, null, null);
    if (['monthly', 'quarterly', 'yearly'].includes(k)) { codes = E.tsdFromDays(raw, k); freq = k; } else if (k === 'weekly' || k === 'trading') { codes = Float64Array.from(raw, t => tsDayTo(t, k)); freq = k; }
    const first = raw.find(Number.isFinite);
    return { freq, codes, raw, rawFreq: 'daily', numeric: true, order: '', slash: false, ambiguous: false, guess: '', invalid: 0, bad: [], example: Number.isFinite(first) ? tsDateLabel(first, 'daily') : '', week0 };
  }) : null;
  tsWeekStart(tread && tread.week0 != null ? tread.week0 : 3);
  const guessUnit = () => {
    const named = find(['cve_ent', 'ent', 'entidad', 'estado', 'state', 'state_id', 'country_name', 'country', 'pais', 'municipio', 'cve_mun', 'unit', 'id']);
    if (named && named !== S.tsId && named !== S.tsY) return named; if (!tv) return '';
    const t = tread ? tread.codes : C.numCore(tv)?.a; if (!t) return '';
    return C.memo('tsUnitGuess|' + tv + '|' + (S.dver || 0) + '|' + [S.tsY, S.tsRows, S.tsSource, S.tsPart, S.tsId, S.tsW, S.weightVar].join('|'), () => { const seen = new Set(); let dup = false; for (const v of t) { if (!Number.isFinite(v)) continue; if (seen.has(v)) { dup = true; break; } seen.add(v); } if (!dup) return ''; const skip = new Set([S.tsY, S.tsPart || find(['month', 'mes']), S.tsSource, S.tsId, S.tsW, S.weightVar].filter(Boolean)); if (S.tsRows === 'records') return ''; const names = S.cols.map(c => c.name).filter(n => !skip.has(n) && n !== tv).slice(0, 60); const cand = E.tsdPanelCandidates(t, names.map(n => [n, C.effMeta(n)?.type === 'numeric' ? Array.from(C.numCore(n)?.a || [], v => Number.isFinite(v) ? String(v) : null) : (C.valsCore(n)?.a || [])])); return cand.length ? cand[0].name : ''; });
  };
  const uv = S.tsU != null ? S.tsU : guessUnit();
  const yv = S.tsY || '', part = S.tsPart || find(['month', 'mes']), source = S.tsSource || '';
  const mode = S.tsInputMode || (part && /^(year|yr|año|ano)$/i.test(tv) ? 'parts' : 'existing');
  const frequency = S.tsFreq || (mode === 'parts' ? 'monthly' : tread && tread.freq ? ({ yearly: 'yearly', quarterly: 'quarterly', monthly: 'monthly', daily: 'daily', weekly: 'weekly', trading: 'trading' }[tread.freq] || 'generic') : /^(year|yr)$/i.test(tv) ? 'yearly' : 'generic');
  const target = S.tsTarget || 'same', effective = target === 'same' ? frequency : target;
  const opts = (key, current, items, extra) => items.map(([value, label]) => ({ label, style: chip(value === current), on: value === current, click: () => C.setState({ [key]: value, ...(extra ? extra(value) : {}) }) }));
  const optional = key => [{ name: 'NONE', sub: 'no filter', pick: () => C.setState({ [key]: '', tsSourceValue: '', pk: null, pq: '' }) }];
  out.tsInputBtns = opts('tsInputMode', mode, [['existing', 'Existing time variable'], ['parts', 'Year + month / quarter']], v => ({ tsFreq: v === 'parts' ? 'monthly' : frequency, tsTarget: 'same', tsAggregate: 'none', tsEv: '', tsEvU: {}, tsT0: '', tsT1: '' }));
  out.tsFreqBtns = opts('tsFreq', frequency, (mode === 'parts' ? [['monthly','Monthly'],['quarterly','Quarterly']] : [['yearly','Annual'],['quarterly','Quarterly'],['monthly','Monthly'],['weekly','Weekly'],['daily','Daily'],['trading','Trading days (Mon–Fri)'],['generic','Integer periods']]), () => ({ tsTarget: 'same', tsAggregate: 'none', tsEv: '', tsEvU: {}, tsT0: '', tsT1: '' }));
  out.tsParts = mode === 'parts'; out.tsTimeLabel = mode === 'parts' ? 'YEAR COLUMN' : 'TIME VARIABLE';
  out.tsPartLabel = frequency === 'quarterly' ? 'QUARTER COLUMN (1–4)' : 'MONTH COLUMN (1–12)';
  out.tsTimeHint = mode === 'parts' ? 'Calendar dates are built from the year and period columns. Original observations are kept.' : 'Calendar variables use Stata numeric dates (monthly: months since 1960-01; daily: days since 1960-01-01). Choose Year + month / quarter for separate columns. Integer periods advance by 1.';
  out.tsTPk = picker('tst', tv, n => C.setState({ tsT: n, tsFreq: '', tsU: null, tsSel: [] }), () => true);
  out.tsPartPk = picker('tspart', part, n => C.setState({ tsPart: n }), c => c.type === 'numeric' && c.name !== tv);
  out.tsUPk = picker('tsu', uv, n => C.setState({ tsU: n, tsSel: [] }), c => c.name !== tv, [{ name: 'NONE', sub: 'one series; one observation per period required', pick: () => C.setState({ tsU: '', tsSel: [], pk: null, pq: '' }) }]);
  out.tsYPk = picker('tsy', yv, n => C.setState({ tsY: n }), c => c.type === 'numeric' && c.name !== tv);
  out.tsSourcePk = picker('tssource', source, n => C.setState({ tsSource: n, tsSourceValue: '' }), null, optional('tsSource'));
  out.tsHasSource = !!source;
  // Match on stored numeric codes, not their display/value labels.
  const nums = n => C.numCore(n)?.a || null, vals = n => C.effMeta(n)?.type === 'numeric' ? nums(n) : C.valsCore(n)?.a || null;
  const sv = vals(source), choices = sv ? [...new Set(Array.from(sv).filter(v => v != null && v !== '' && (typeof v !== 'number' || Number.isFinite(v))).map(String))].sort() : [];
  out.tsSourceChoices = choices.slice(0, 100).map(v => ({ label: C.vlabel(source, v), style: chip(String(S.tsSourceValue) === v), on: String(S.tsSourceValue) === v, click: () => C.setState({ tsSourceValue: v }) }));
  out.tsSourceHint = choices.length > 100 ? 'More than 100 source values: use the IF subgroup bar to select the relevant records.' : 'Select one measurement system/source. Alternatives for the same unit and period are not averaged together.';
  const targets = [['same','Keep original frequency']];
  if (frequency === 'daily') targets.push(['monthly','Monthly']);
  if (frequency === 'monthly' || frequency === 'daily') targets.push(['quarterly','Quarterly']);
  if (['monthly','quarterly','daily'].includes(frequency)) targets.push(['yearly','Annual']);
  out.tsTargetBtns = opts('tsTarget', target, targets, () => ({ tsAggregate: 'none', tsEv: '', tsEvU: {}, tsT0: '', tsT1: '' }));
  out.tsCoarser = target !== 'same' && target !== frequency;
  const aggregate = S.tsAggregate || 'none';
  out.tsAggregateBtns = opts('tsAggregate', aggregate, out.tsCoarser ? [['none','Choose a rule…'],['sum','Sum counts'],['mean','Mean of original values'],['rate','Recompute a population rate']] : [['none','Use outcome as recorded'],['rate','Compute a population rate']]);
  out.tsRate = aggregate === 'rate';
  out.tsCountPk = picker('tscount', S.tsCount || '', n => C.setState({ tsCount: n }), c => c.type === 'numeric');
  out.tsPopPk = picker('tspop', S.tsPop || '', n => C.setState({ tsPop: n }), c => c.type === 'numeric');
  out.tsScale = S.tsScale || '100000'; out.tsSetScale = e => C.setState({ tsScale: e.target.value });
  out.tsAggregationHint = 'Incomplete aggregate periods remain missing. Rates use summed counts and one period-level population, never a sum of repeated population values. A mean retains the original measure’s time unit.';
  out.tsPeriodFormat = effective === 'monthly' ? 'a month, e.g. 2018-01 or Jan 2018' : effective === 'quarterly' ? 'a quarter, e.g. 2018-Q1 or 2018q1' : effective === 'daily' || effective === 'weekly' || effective === 'trading' ? 'a date, e.g. 2018-03-15' : 'a period, e.g. 2018';
  out.tsValidation = ''; out.tsPrepared = ''; out.tsHasPreparation = false;
  // build .148: daily dates are read in any frequency chosen above — a week (from its first weekday), a trading day, or
  // the month, quarter or year each date falls in (several dates then share a period: survey records are collapsed)
  const dayConv = (raw, f) => f === 'daily' ? raw : f === 'weekly' || f === 'trading' ? Float64Array.from(raw, t => tsDayTo(t, f)) : ['monthly', 'quarterly', 'yearly'].includes(f) && E.tsdFromDays ? E.tsdFromDays(raw, f) : null;
  const textTime = tread ? (frequency === tread.freq ? tread.codes : tread.rawFreq === 'daily' ? dayConv(tread.raw, frequency) : null) : null;
  const readAs = textTime ? (textTime === tread.codes ? tread.freq : frequency) : '';
  let timeWhy = '';
  if (tread) {
    const FQ = { yearly: 'annual', quarterly: 'quarterly', monthly: 'monthly', daily: 'daily', weekly: 'weekly (weeks from ' + tsWeekDay() + ')', trading: 'trading-day (Monday to Friday; weekends are not periods)' }, fq = FQ[tread.freq] || tread.freq, fr = FQ[readAs] || readAs;
    const choose = tread.rawFreq === 'daily' ? 'Choose Daily, Weekly, Monthly, Quarterly or Annual above.' : 'Choose ' + (fq ? fq[0].toUpperCase() + fq.slice(1) : 'its frequency') + ' above (other frequencies: change the frequency under More data preparation).';
    out.tsTimeHint = !tread.freq ? '"' + tv + '" does not look like dates. Use dates such as 2015-01-01, 2015-01, 2015m1, 2015q1, "Nov 1, 2011" or a year.'
      : !textTime ? '"' + tv + '" holds ' + fq + ' dates (e.g. "' + tread.example + '"). ' + choose
      : (tread.numeric ? 'Dates in "' + tv + '" (a %td date)' : 'Text dates in "' + tv + '"') + ' are read as ' + fr + ' periods (e.g. "' + tread.example + '" → ' + tsDateLabel(textTime.find(Number.isFinite), frequency) + ')' + (tread.invalid ? '; ' + tread.invalid + ' value(s) could not be read (e.g. "' + tread.bad.join('", "') + '") and are left out' : '') + '.'
        + (tread.rawFreq === 'daily' && readAs !== 'daily' && readAs !== tread.freq && readAs !== 'trading' ? ' Several dates share each ' + ({ weekly: 'week', monthly: 'month', quarterly: 'quarter', yearly: 'year' })[readAs] + ': for survey records choose EACH ROW IS: One person / record → collapse; for daily values keep Daily and change the frequency under More data preparation.' : '');
    if (!textTime) timeWhy = !tread.freq ? out.tsTimeHint : '"' + tv + '" holds ' + fq + ' dates, which cannot be read as ' + (({ generic: 'integer periods' })[frequency] || FQ[frequency] || frequency) + '. ' + choose;
  }
  out.tsHasOrder = !!(tread && tread.slash);
  out.tsOrderBtns = out.tsHasOrder ? [['dmy', 'Day/month/year (01/02/2014 = 1 Feb)'], ['mdy', 'Month/day/year (01/02/2014 = 2 Jan)']].map(([value, label]) => ({ label, style: chip(value === (S.tsDateOrder || tread.guess || tread.order)), on: value === (S.tsDateOrder || tread.guess || tread.order), click: () => C.setState({ tsDateOrder: value, tsEv: '', tsEvU: {}, tsT0: '', tsT1: '' }) })) : [];
  out.tsOrderNote = out.tsHasOrder ? (tread.ambiguous && !S.tsDateOrder ? 'Dates like 01/02/2014 could be read either way; they are read as ' + (tread.guess === 'dmy' ? 'day/month/year' : 'month/day/year') + '. Check and switch if needed:' : 'Dates like 01/02/2014 are read as ' + ((S.tsDateOrder || tread.order) === 'dmy' ? 'day/month/year' : 'month/day/year') + ':') : '';
  const records = S.tsRows === 'records';
  out.tsRowBtns = opts('tsRows', records ? 'records' : 'periods', [['periods', 'One period (or one unit in one period)'], ['records', 'One person / record (survey) → collapse']]);
  out.tsRecords = records;
  out.tsIdPk = picker('tsid', S.tsId || '', n => C.setState({ tsId: n }), c => c.name !== tv, [{ name: 'NONE', sub: 'no identifier', pick: () => C.setState({ tsId: '', pk: null, pq: '' }) }]);
  out.tsMakeId = () => C.tsMakeId();
  const stat = S.tsStat || 'mean';
  out.tsStatBtns = opts('tsStat', stat, [['mean', 'Mean (share for 0/1)'], ['share', 'Share answering…'], ['median', 'Median'], ['sum', 'Sum'], ['min', 'Minimum'], ['max', 'Maximum'], ['range', 'Range (max − min)']]);
  // build .148: a share of answers (1 = Agree, or 1 and 2 of a scale) from a coded item, without making a 0/1 variable
  // first: each record counts 1 when its answer is one of those chosen, 0 for any other answer; missing answers are out
  const yRaw = C.numCore(yv)?.a || null, share = records && stat === 'share';
  const yLevels = share && yRaw ? C.memo('tsYLev|' + yv + '|' + (S.dver || 0), () => { const m = new Map(); for (const v of yRaw) if (Number.isFinite(v)) { m.set(v, (m.get(v) || 0) + 1); if (m.size > 40) return null; } return [...m.entries()].sort((a, b) => a[0] - b[0]); }) : null;
  const shareSel = share && yLevels ? (S.tsShareVals || []).map(Number).filter(v => yLevels.some(l => l[0] === v)).sort((a, b) => a - b) : [];
  out.tsShare = share;
  out.tsShareBtns = share && yLevels ? yLevels.map(([v, n]) => { const on = shareSel.includes(v), lab = String(C.vlabel(yv, v)); return { label: (lab !== String(v) ? v + ' ' + lab : String(v)) + ' (' + n.toLocaleString('en-US') + ')', style: chip(on), on, click: () => C.setState(s0 => { const cur = (s0.tsShareVals || []).map(Number); return { tsShareVals: cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v] }; }) }; }) : [];
  out.tsShareHint = !share ? '' : !yv ? 'Pick the outcome first.' : !yLevels ? '"' + yv + '" has more than 40 different values; a share needs answer categories. Pick a coded item, or make a 0/1 variable and use Mean.' : shareSel.length ? 'Each period: the share of records answering ' + shareSel.map(v => String(C.vlabel(yv, v))).join(' or ') + ' among those with an answer (weighted with a weight).' : 'Choose the answer(s) that count, e.g. 1 = Agree:';
  const yUse = share ? (yLevels && shareSel.length ? Float64Array.from(yRaw, v => Number.isFinite(v) ? (shareSel.includes(v) ? 1 : 0) : NaN) : null) : C.numCore(yv)?.a || null;
  // build .148: codes such as 999 or 98 far above (or -9 below) the outcome's other values usually mean not asked,
  // refused or don't know; averaged in, they distort every period. Say so, with a one-click mvdecode for this variable.
  const cw = yv && yRaw ? C.memo('tsCodes|' + yv + '|' + (S.dver || 0), () => tsMissingCodes(yRaw)) : null;
  out.tsHasCodeWarn = !!(cw && cw.codes.length);
  out.tsCodeWarn = out.tsHasCodeWarn ? '"' + yv + '" has ' + cw.codes.map(c => c.n.toLocaleString('en-US') + ' value' + (c.n === 1 ? '' : 's') + ' of ' + c.v).join(' and ') + ', far outside its other values (' + cw.lo + ' to ' + cw.hi + '). If ' + (cw.codes.length === 1 ? 'this code means' : 'these codes mean') + ' not asked, refused or don’t know, ' + (cw.codes.length === 1 ? 'it' : 'they') + ' should be missing; otherwise ' + (cw.codes.length === 1 ? 'it is' : 'they are') + ' averaged in.' : '';
  out.tsCodeFixLabel = out.tsHasCodeWarn ? 'Treat ' + cw.codes.map(c => c.v).join(' and ') + ' as missing in ' + yv : '';
  out.tsCodeFix = () => { if (out.tsHasCodeWarn && C.tsMarkMissing) C.tsMarkMissing(yv, cw.codes.map(c => c.v)); };
  out.tsWPk = picker('tsw', S.tsW || '', n => C.setState({ tsW: n }), c => c.type === 'numeric' && c.name !== tv, [{ name: 'NONE', sub: 'unweighted', pick: () => C.setState({ tsW: '', pk: null, pq: '' }) }]);
  out.tsStatHint = { mean: 'Average of each unit-period’s records; for a 0/1 variable this is the share coded 1.', median: 'Middle value of each unit-period’s records (weighted median with a weight).', sum: 'Total of each unit-period’s records (weighted total with a weight).', min: 'Smallest value in each unit-period.', max: 'Largest value in each unit-period.', range: 'Largest minus smallest value in each unit-period.' }[stat] + (S.tsW && ['min', 'max', 'range'].includes(stat) ? ' Weights do not change minimum, maximum or range.' : '');
  const moreUsed = [source ? 'source filter' : '', target !== 'same' ? 'frequency change' : '', (S.tsAggregate || 'none') === 'rate' ? 'population rate' : ''].filter(Boolean);
  out.tsMoreLabel = 'More data preparation — source filter, change frequency, population rates' + (moreUsed.length ? ' (in use: ' + moreUsed.join(', ') + ')' : '');
  const config = { collapse: records ? { stat, weight: S.tsW ? nums(S.tsW) : null, id: S.tsId ? vals(S.tsId) : null } : null, mode, frequency, target, aggregate, time: tread ? textTime : frequency === 'trading' && nums(tv) ? Float64Array.from(nums(tv), t => tsDayTo(t, 'trading')) : nums(tv), part: nums(part), y: yUse, unit: vals(uv), source: sv, sourceValue: S.tsSourceValue, numerator: nums(S.tsCount), population: nums(S.tsPop), scale: Number(S.tsScale || 100000), mask: C.mask() };
  const fullTime = config.time ? Array.from(config.time, (t, i) => {
    if (config.mask && !config.mask[i] || source && String(sv?.[i]) !== String(S.tsSourceValue)) return NaN;
    if (mode === 'parts') { const p = config.part?.[i], n = frequency === 'quarterly' ? 4 : 12; return Number.isInteger(t) && Number.isInteger(p) && p >= 1 && p <= n ? (t - 1960) * n + p - 1 : NaN; } return t;
  }) : [];
  const fields = ['tsInputMode','tsFreq','tsPart','tsTarget','tsAggregate','tsSource','tsSourceValue','tsCount','tsPop','tsScale'];
  const levelCounts = new Map();
  if (config.unit) for (const v of config.unit) if (v != null && v !== '' && (typeof v !== 'number' || Number.isFinite(v))) levelCounts.set(String(v),(levelCounts.get(String(v)) || 0)+1);
  const levels = { rows: [...levelCounts].map(([label,c])=>({label,c})) };
  // build .148: many rows in each period (or unit and period) — survey responses, one row per person — are said before
  // Run, with a button for EACH ROW IS: One person / record → collapse
  const perKey = !records && config.time ? C.memo('tsPerKey|' + [tv, uv, frequency, target, mode, part, source, S.tsSourceValue, S.dver || 0, JSON.stringify(S.flt || null)].join('|'), () => { const m = new Map(), U = config.unit; for (let i = 0; i < fullTime.length; i++) { const t = fullTime[i]; if (!Number.isFinite(t)) continue; const k = (U ? String(U[i]) : '') + '\u0001' + t; m.set(k, (m.get(k) || 0) + 1); } const c = [...m.values()].sort((a, b) => a - b); return c.length ? c[Math.floor(c.length / 2)] : 0; }) : 0;
  const perW = ({ yearly: 'year', quarterly: 'quarter', monthly: 'month', weekly: 'week', daily: 'day', trading: 'trading day' })[frequency] || 'period';
  out.tsHasRowsHint = perKey >= 2;
  out.tsRowsHint = out.tsHasRowsHint ? 'About ' + perKey.toLocaleString('en-US') + ' rows per ' + perW + (uv ? ' and ' + uv : '') + ' (median): this looks like survey responses, one row per person. Collapse them to one value per ' + perW + (uv ? ' and ' + uv : '') + ':' : '';
  out.tsRowsFix = () => C.setState({ tsRows: 'records' });
  // build .117: how the scripts read a text time variable (null for numeric times); build .148: in the frequency read
  const textRead = tread && !tread.numeric && textTime && mode !== 'parts' ? { rawFreq: tread.rawFreq, freq: readAs, order: tread.order || 'mdy' } : null;
  const dayConvTo = tread && tread.numeric && textTime && mode !== 'parts' && readAs !== 'daily' ? readAs : '';
  const yWhy = share && yv && !yUse ? out.tsShareHint : '';
  return { tv, uv, yv, part, source, mode, frequency, effective, config, fullTime, fields, levels, textDates: textRead, dayConv: dayConvTo, shareVals: shareSel, timeWhy, yWhy, okT: !!(config.time && (mode !== 'parts' || config.part)), okU: !!(uv && C.effMeta(uv)), okY: !!config.y };
}

// build .117: text dates in the Stata and R scripts are read as the app reads them (tsdReadText): the same patterns
// in the same order, English and Spanish month names, the d/m/y order the app settled on, and dates that all fall on
// the first or last day of a period turned into that period (tsdFromDays). Only the patterns of the frequency the
// app found are used, so a value the app leaves out stays missing and the script stops, as the app does.
const TSD_MONTH_KEYS = [['january', 'enero', 'jan', 'ene'], ['february', 'febrero', 'feb'], ['march', 'marzo', 'mar'], ['april', 'abril', 'apr', 'abr'], ['mayo', 'may'], ['june', 'junio', 'jun'], ['july', 'julio', 'jul'], ['august', 'agosto', 'aug', 'ago'], ['septiembre', 'setiembre', 'september', 'sept', 'sep', 'set'], ['october', 'octubre', 'oct'], ['november', 'noviembre', 'nov'], ['december', 'diciembre', 'dec', 'dic']];
export function tsDateScript(v, TD, t) {
  const fam = TD.rawFreq, D = '[0-9]';
  const all = [
    ['daily', '^(' + D + '{4})[-/.](' + D + '{1,2})[-/.](' + D + '{1,2})([ t].*)?$', [1, 2, 3]],
    // build .148: yyyymmdd written together, alone or inside a wave name (ns20190718, ns20200402_parallel, ….dta)
    ['daily', '^(?:[a-z_]{1,16}[-_]?)?(' + D + '{4})(' + D + '{2})(' + D + '{2})(?:[-_][a-z]{1,16})?(?:[.][a-z0-9]{1,5})?$', [1, 2, 3]],
    ['monthly', '^(' + D + '{4})[-/.](' + D + '{1,2})$', [1, 2]],
    ['monthly', '^(' + D + '{4}) ?m(' + D + '{1,2})$', [1, 2]],
    ['quarterly', '^(' + D + '{4}) ?[-/ ]? ?q([1-4])$', [1, 2]],
    ['quarterly', '^q([1-4]) ?[-/ ]? ?(' + D + '{4})$', [2, 1]],
    ['yearly', '^(' + D + '{4})$', [1]],
    ['daily', '^@(' + D + '{2})@[.]? (' + D + '{1,2}),? (' + D + '{4})$', [3, 1, 2], true],
    ['daily', '^(' + D + '{1,2})[ -]?(de )?@(' + D + '{2})@[.]?,?[ -]?(de )?(' + D + '{4})$', [5, 3, 1], true],
    ['monthly', '^@(' + D + '{2})@[.]?[ -](de )?(' + D + '{4})$', [3, 1], true],
    ['monthly', '^(' + D + '{4})[ -]@(' + D + '{2})@$', [1, 2], true],
    ['daily', '^(' + D + '{1,2})[/.-](' + D + '{1,2})[/.-](' + D + '{4})$', TD.order === 'dmy' ? [3, 2, 1] : [3, 1, 2], false, true]
  ], rules = all.filter(r => r[0] === fam), names = rules.some(r => r[3]);
  const mon = TSD_MONTH_KEYS.map(k => k.slice().sort((a, b) => b.length - a.length).join('|'));
  const what = { daily: 'dates', monthly: 'months', quarterly: 'quarters', yearly: 'years' }[fam] || 'dates';   // weekly / trading come from dates
  const to = TD.freq !== fam ? TD.freq : '';
  const note = v + ' holds text ' + what + ', read as the app reads them' + (fam === 'daily' ? ' (dates like 03/04/2014 as ' + (TD.order === 'dmy' ? 'day/month/year' : 'month/day/year') + ')' : '') + (to ? '; each date stands for its ' + ({ monthly: 'month', quarterly: 'quarter', yearly: 'year', weekly: 'week (from ' + tsWeekDay() + ')', trading: 'trading day (Monday to Friday)' })[to] : '');
  const st = ['* ' + note, 'gen gmts_s = ustrlower(ustrtrim(ustrregexra(' + v + ', "\\s+", " ")))'];
  if (names) mon.forEach((m, k) => st.push('replace gmts_s = ustrregexra(gmts_s, "(?<!\\p{L})(' + m + ')(?!\\p{L})", "@' + String(k + 1).padStart(2, '0') + '@")'));
  st.push('gen double ' + t + ' = .');
  const g = i => 'real(ustrregexs(' + i + '))';
  for (const [, re, ix] of rules) {
    const yr = 'inrange(' + g(ix[0]) + ', 1000, 2999)';
    if (fam === 'daily') st.push('replace ' + t + ' = mdy(' + g(ix[1]) + ', ' + g(ix[2]) + ', ' + g(ix[0]) + ') if missing(' + t + ') & ustrregexm(gmts_s, "' + re + '") & ' + yr);
    else if (fam === 'monthly') st.push('replace ' + t + ' = ym(' + g(ix[0]) + ', ' + g(ix[1]) + ') if missing(' + t + ') & ustrregexm(gmts_s, "' + re + '") & ' + yr + ' & inrange(' + g(ix[1]) + ', 1, 12)');
    else if (fam === 'quarterly') st.push('replace ' + t + ' = yq(' + g(ix[0]) + ', ' + g(ix[1]) + ') if missing(' + t + ') & ustrregexm(gmts_s, "' + re + '") & ' + yr);
    else st.push('replace ' + t + ' = ' + g(ix[0]) + ' if missing(' + t + ') & ustrregexm(gmts_s, "' + re + '")');
  }
  if (to === 'weekly') st.push('replace ' + t + ' = floor((' + t + ' - ' + TS_WEEK0 + ')/7)   // weeks starting on ' + tsWeekDay());
  else if (to === 'trading') st.push('assert mod(' + t + ' - 3, 7) < 5 if !missing(' + t + ')   // Monday to Friday only', 'replace ' + t + ' = 5*floor((' + t + ' - 3)/7) + mod(' + t + ' - 3, 7)   // trading days: weekends are not periods');
  else if (to) st.push('replace ' + t + ' = ' + ({ monthly: 'mofd', quarterly: 'qofd', yearly: 'year' })[to] + '(' + t + ')');
  st.push('drop gmts_s');
  const rq = s => JSON.stringify(s);
  const rr = ['# ' + note, 'gmts_read <- function(x) {', '  s <- tolower(trimws(gsub("[[:space:]]+", " ", as.character(x))))'];
  if (names) rr.push('  mon <- c(' + mon.map(rq).join(', ') + ')', '  for (k in 1:12) s <- gsub(paste0("(?<!\\\\p{L})(", mon[k], ")(?!\\\\p{L})"), sprintf("@%02d@", k), s, perl = TRUE)');
  rr.push('  out <- rep(NA_real_, length(s))',
    '  rule <- function(re, f) { hit <- is.na(out) & !is.na(s) & grepl(re, s, perl = TRUE); if (any(hit)) { m <- do.call(rbind, regmatches(s[hit], regexec(re, s[hit], perl = TRUE))); G <- suppressWarnings(matrix(as.numeric(m[, -1, drop = FALSE]), nrow(m))); out[hit] <<- f(G) } }');
  const fn = { daily: ix => 'function(G) { y <- G[, ' + ix[0] + ']; v <- as.numeric(as.Date(sprintf("%04d-%02d-%02d", as.integer(y), as.integer(G[, ' + ix[1] + ']), as.integer(G[, ' + ix[2] + '])), format = "%Y-%m-%d") - as.Date("1960-01-01")); ifelse(y >= 1000 & y <= 2999, v, NA) }',
    monthly: ix => 'function(G) { y <- G[, ' + ix[0] + ']; m <- G[, ' + ix[1] + ']; ifelse(y >= 1000 & y <= 2999 & m >= 1 & m <= 12, (y - 1960) * 12 + m - 1, NA) }',
    quarterly: ix => 'function(G) { y <- G[, ' + ix[0] + ']; ifelse(y >= 1000 & y <= 2999, (y - 1960) * 4 + G[, ' + ix[1] + '] - 1, NA) }',
    yearly: ix => 'function(G) G[, ' + ix[0] + ']' }[fam];
  for (const [, re, ix] of rules) rr.push('  rule(' + rq(re) + ', ' + fn(ix) + ')');
  if (to === 'weekly') rr.push('  out <- floor((out - ' + TS_WEEK0 + ') / 7)   # weeks starting on ' + tsWeekDay());
  else if (to === 'trading') rr.push('  stopifnot(all((out - 3) %% 7 < 5, na.rm = TRUE))   # Monday to Friday only', '  out <- 5 * floor((out - 3) / 7) + (out - 3) %% 7   # trading days: weekends are not periods');
  else if (to) rr.push('  dd <- as.Date(out, origin = "1960-01-01"); y <- as.integer(format(dd, "%Y")); m <- as.integer(format(dd, "%m"))', '  out <- ' + ({ monthly: '(y - 1960) * 12 + m - 1', quarterly: '(y - 1960) * 4 + (m - 1) %/% 3', yearly: 'y' })[to]);
  rr.push('  out', '}', 'd$' + t + ' <- gmts_read(d$' + v + ')');
  return { stata: st, r: rr };
}
// build .148: a numeric daily date (%td) in the analysis frequency: weeks from their first weekday, trading days, or
// the month, quarter or year (Stata's mofd(), qofd(), year()); rv is the data frame prefix of the R lines
export function tsDayConvLines(t, to, rv) {
  const A = TS_WEEK0, st = [], rr = [], c = rv + t;
  if (to === 'weekly') { st.push('replace ' + t + ' = floor((' + t + ' - ' + A + ')/7)   // weeks starting on ' + tsWeekDay(A)); rr.push(c + ' <- floor((' + c + ' - ' + A + ') / 7)   # weeks starting on ' + tsWeekDay(A)); }
  else if (to === 'trading') { st.push('replace ' + t + ' = cond(mod(' + t + ' - 3, 7) < 5, 5*floor((' + t + ' - 3)/7) + mod(' + t + ' - 3, 7), .)   // trading days (Monday to Friday); weekend days are missing, as in the app'); rr.push(c + ' <- ifelse((' + c + ' - 3) %% 7 < 5, 5 * floor((' + c + ' - 3) / 7) + (' + c + ' - 3) %% 7, NA)   # trading days (Monday to Friday)'); }
  else if (to === 'monthly' || to === 'quarterly' || to === 'yearly') {
    st.push('replace ' + t + ' = ' + ({ monthly: 'mofd', quarterly: 'qofd', yearly: 'year' })[to] + '(' + t + ')');
    rr.push('gmts_dd <- as.Date(' + c + ', origin = "1960-01-01")', c + ' <- ' + ({ monthly: '(as.integer(format(gmts_dd, "%Y")) - 1960) * 12 + as.integer(format(gmts_dd, "%m")) - 1', quarterly: '(as.integer(format(gmts_dd, "%Y")) - 1960) * 4 + (as.integer(format(gmts_dd, "%m")) - 1) %/% 3', yearly: 'as.integer(format(gmts_dd, "%Y"))' })[to], 'rm(gmts_dd)');
  }
  return { stata: st, r: rr };
}
// Scripts reproduce the prepared analysis, leaving the original dataset intact.
export function tsScripts(c, prep, res) {
  const { setup, state: S } = c, q = v => JSON.stringify(String(v)), freq = prep.frequency;
  const sq = v => {
    const s = String(v), pieces = s.split(/(["`$\r\n\t\\])/).filter(Boolean).map(x => /^["`$\r\n\t\\]$/.test(x) ? 'char(' + x.charCodeAt(0) + ')' : '"' + x + '"');
    return pieces.length > 1 ? '(' + pieces.join(' + ') + ')' : pieces[0] || '""';
  };
  let p = 'gmts_'; while (c.names.some(n => n.startsWith(p))) p += 'x';
  const t = p + 'time', y = p + 'outcome', u = p + 'unit', trend = p + 'trend', ev = p + 'event', post = p + 'post', since = p + 'since', pulse = p + 'pulse', lag = p + 'lag', nn = p + 'n', valid = p + 'valid', pop = p + 'population';
  const numeric = n => c.numeric.includes(n), literal = (n,v,r=false) => {
    if (!numeric(n)) return r ? q(v) : sq(v);
    const label = (c.valueLabels?.[n] || []).find(x => String(x[1]) === String(v));
    const code = Number.isFinite(Number(v)) ? Number(v) : label ? Number(label[0]) : NaN;
    if (!Number.isFinite(code)) throw new Error('Cannot resolve the stored numeric code for ' + n + ': ' + v);
    return String(code);
  };
  const condition = (x, r) => {
    // build .149: a typed keep if / drop if expression (the console's filters) is written as typed, negated for drop
    if (x.t === 'expr') return (x.keep === false ? '!' : '') + '(' + (r ? (c.rIf ? c.rIf(x.expr) : x.expr) : x.expr) + ')';
    const v = r ? '`' + x.v + '`' : x.v, val = z => numeric(x.v) && z === '.' ? (r ? 'NA' : '.') : literal(x.v,z,r);
    if (x.t === 'in') return r ? v + ' %in% c(' + x.vals.map(val).join(',') + ')' : '(' + x.vals.map(z => v + ' == ' + val(z)).join(' | ') + ')';
    if (x.t === 'rng') return [x.lo !== '' ? v + ' >= ' + x.lo : '', x.hi !== '' ? v + ' <= ' + x.hi : '', !r && x.lo !== '' && x.hi === '' ? '!missing(' + v + ')' : ''].filter(Boolean).join(' & ');
    if (x.val === '.') return (x.op === '!=' ? '!' : '') + (r ? 'is.na(' : 'missing(') + v + ')';
    // build .117: missing never matches on the page; in Stata it is larger than every number and differs from every value
    return v + ' ' + x.op + ' ' + val(x.val) + (!r && ['>', '>=', '!='].includes(x.op) ? ' & !missing(' + v + ')' : '');
  };
  const name = (v,r) => r ? '`' + v + '`' : v;
  const filters = r => c.conditions.map(x => '(' + condition(x,r) + ')').concat(setup.source ? ['(' + name(setup.source,r) + ' == ' + literal(setup.source,S.tsSourceValue,r) + ')'] : []).concat(setup.uv && !S.tsAll ? ['(' + S.tsSel.map(v => name(setup.uv,r) + ' == ' + literal(setup.uv,v,r)).join(' | ') + ')'] : []).filter(Boolean);
  const st = ['preserve', '* ' + c.summary], rr = ['local({', '# ' + c.summary, 'd <- df'];
  // build .148: codes every numeric variable treats as missing are one line (mvdecode _all), not one per variable
  { const M = Object.entries(c.missing || {}).filter(([, codes]) => codes.length), all = (c.numeric || []).length, common = M.length && M.length === all ? M[0][1].filter(v => M.every(([, cs]) => cs.includes(v))) : [];
    if (common.length) { st.push('mvdecode _all, mv(' + common.join(' ') + ')'); rr.push('d[] <- lapply(d, function(x) if (is.numeric(x)) replace(x, x %in% c(' + common.join(',') + '), NA) else x)'); }
    for (const [name, codes] of M) { const rest = codes.filter(v => !common.includes(v)); if (rest.length) { st.push('mvdecode ' + name + ', mv(' + rest.join(' ') + ')'); rr.push('d$' + name + '[d$' + name + ' %in% c(' + rest.join(',') + ')] <- NA_real_'); } } }
  const sf = filters(false).join(' & '), rf = filters(true).join(' & ');
  if (sf) st.push('keep if ' + sf); if (rf) rr.push('d <- subset(d, ' + rf + ')');
  const n = setup.frequency === 'quarterly' ? 4 : 12;
  const ti = setup.mode === 'parts' ? (setup.frequency === 'quarterly' ? 'yq' : 'ym') + '(' + setup.tv + ', ' + setup.part + ')' : setup.tv;
  if (setup.textDates) { const ds = tsDateScript(setup.tv, setup.textDates, t); st.push(...ds.stata); rr.push(...ds.r); }
  else {
    st.push('gen double ' + t + ' = ' + ti);
    rr.push('d$' + t + ' <- ' + (setup.mode === 'parts' ? '(d$' + setup.tv + ' - 1960) * ' + n + ' + d$' + setup.part + ' - 1' : 'd$' + setup.tv));
    if (setup.dayConv) { const cv = tsDayConvLines(t, setup.dayConv, 'd$'); st.push(...cv.stata); rr.push(...cv.r); }
    else if (setup.frequency === 'trading' && setup.mode !== 'parts') { st.push('replace ' + t + ' = cond(mod(' + t + ' - 3, 7) < 5, 5*floor((' + t + ' - 3)/7) + mod(' + t + ' - 3, 7), .)   // trading days (Monday to Friday); weekend days are missing, as in the app'); rr.push('d$' + t + ' <- ifelse((d$' + t + ' - 3) %% 7 < 5, 5 * floor((d$' + t + ' - 3) / 7) + (d$' + t + ' - 3) %% 7, NA)   # trading days (Monday to Friday)'); }
  }
  const unit = setup.uv || u;
  if (!setup.uv) { st.push('gen byte ' + u + ' = 1'); rr.push('d$' + u + ' <- 1L'); }
  st.push('assert !missing(' + t + ', ' + unit + ')'); if (!prep.collapse) st.push('isid ' + unit + ' ' + t);
  rr.push(prep.collapse ? 'stopifnot(!anyNA(d[c(' + q(unit) + ',' + q(t) + ')]))' : 'stopifnot(!anyNA(d[c(' + q(unit) + ',' + q(t) + ')]), !anyDuplicated(d[c(' + q(unit) + ',' + q(t) + ')]))');
  const ag = S.tsAggregate || 'none', coarser = freq !== setup.frequency;
  const ysrc = ag === 'rate' ? S.tsCount : setup.yv;
  const shv = prep.collapse === 'share' ? (setup.shareVals || []) : [];
  if (shv.length) {   // build .148: the share answering the chosen codes: 1 for them, 0 for any other answer, missing stays missing
    st.push('gen double ' + y + ' = ' + (shv.length === 1 ? '(' + ysrc + ' == ' + shv[0] + ')' : 'inlist(' + ysrc + ', ' + shv.join(', ') + ')') + ' if !missing(' + ysrc + ')');
    rr.push('d$' + y + ' <- ifelse(is.na(d$' + ysrc + '), NA_real_, as.numeric(d$' + ysrc + ' %in% c(' + shv.join(', ') + ')))');
  } else { st.push('gen double ' + y + ' = ' + ysrc); rr.push('d$' + y + ' <- d$' + ysrc); }
  if (ag === 'rate') { st.push('gen double ' + pop + ' = ' + S.tsPop, 'assert ' + pop + ' > 0 & !missing(' + pop + ')'); rr.push('d$' + pop + ' <- d$' + S.tsPop, 'stopifnot(all(is.finite(d$' + pop + ') & d$' + pop + ' > 0))'); }
  if (coarser) {
    let stc, rc;
    if (setup.frequency === 'monthly') { stc = freq === 'yearly' ? '1960 + floor(' + t + '/12)' : 'floor(' + t + '/3)'; rc = freq === 'yearly' ? '1960 + floor(d$' + t + '/12)' : 'floor(d$' + t + '/3)'; }
    else if (setup.frequency === 'quarterly') { stc = '1960 + floor(' + t + '/4)'; rc = '1960 + floor(d$' + t + '/4)'; }
    else { stc = (freq === 'yearly' ? 'year(' + t + ')' : freq === 'monthly' ? 'mofd(' + t + ')' : 'qofd(' + t + ')'); rr.push('calendar <- as.Date(d$' + t + ', origin="1960-01-01")'); rc = freq === 'yearly' ? 'as.integer(format(calendar,"%Y"))' : '(as.integer(format(calendar,"%Y"))-1960)*' + (freq === 'monthly' ? '12 + as.integer(format(calendar,"%m"))-1' : '4 + (as.integer(format(calendar,"%m"))-1) %/% 3'); }
    st.push('replace ' + t + ' = ' + stc); rr.push('d$' + t + ' <- ' + rc);
  }
  for (const [k,op] of [['tsT0','>='],['tsT1','<=']]) { const v = tsPeriod(S[k],freq); if (Number.isFinite(v)) { st.push('keep if ' + t + ' ' + op + ' ' + v); rr.push('d <- d[d$' + t + ' ' + op + ' ' + v + ',,drop=FALSE]'); } }
  if (prep.collapse) {
    // records → one value per unit and period, like Stata's collapse (weights for mean, median and sum)
    const stat = prep.collapse === 'share' ? 'mean' : prep.collapse, w = S.tsW || '', wt = w && ['mean', 'median', 'sum'].includes(stat), lo = p + 'min';
    st.push('drop if missing(' + y + ')'); if (w) st.push('drop if missing(' + w + ') | ' + w + ' <= 0');
    st.push(stat === 'range' ? 'collapse (max) ' + y + ' (min) ' + lo + '=' + y + ', by(' + unit + ' ' + t + ')' : 'collapse (' + stat + ') ' + y + (wt ? (stat === 'sum' ? ' [iw=' + w + ']' : ' [pw=' + w + ']') : '') + ', by(' + unit + ' ' + t + ')');
    if (stat === 'range') st.push('replace ' + y + ' = ' + y + ' - ' + lo);
    rr.push('d <- d[is.finite(d$' + y + ')' + (w ? ' & is.finite(d$' + w + ') & d$' + w + ' > 0' : '') + ',,drop=FALSE]');
    if (stat === 'median' && wt) rr.push('wmedian <- function(x, w) { o <- order(x); x <- x[o]; cw <- cumsum(w[o]); h <- sum(w)/2; j <- which(cw >= h - 1e-12)[1]; if (abs(cw[j] - h) <= 1e-12 && j < length(x)) (x[j] + x[j+1])/2 else x[j] }');
    const gy = 'g$' + y, gw = 'g$' + w;
    const f = { mean: wt ? 'weighted.mean(' + gy + ', ' + gw + ')' : 'mean(' + gy + ')', median: wt ? 'wmedian(' + gy + ', ' + gw + ')' : 'median(' + gy + ')', sum: wt ? 'sum(' + gw + ' * ' + gy + ')' : 'sum(' + gy + ')', min: 'min(' + gy + ')', max: 'max(' + gy + ')', range: 'diff(range(' + gy + '))' }[stat];
    rr.push('d <- do.call(rbind, lapply(split(d, interaction(d$' + unit + ',d$' + t + ',drop=TRUE)), function(g) {', '  b <- g[1,,drop=FALSE]', '  b$' + y + ' <- ' + f, '  b', '}))');
  }
  if (coarser && !prep.collapse) {
    let expectedSt, expectedR;
    if (setup.frequency === 'monthly' || setup.frequency === 'quarterly') expectedSt = expectedR = String(setup.frequency === 'quarterly' ? 4 : freq === 'yearly' ? 12 : 3);
    else { expectedSt = freq === 'yearly' ? 'mdy(1,1,' + t + '+1)-mdy(1,1,' + t + ')' : freq === 'monthly' ? 'dofm(' + t + '+1)-dofm(' + t + ')' : 'dofq(' + t + '+1)-dofq(' + t + ')'; expectedR = freq === 'yearly' ? 'as.numeric(as.Date(paste0(b$' + t + '+1,"-01-01"))-as.Date(paste0(b$' + t + ',"-01-01")))' : 'as.numeric(seq(as.Date("1960-01-01") + 0, length.out=1)[1])'; }
    st.push('gen byte ' + nn + ' = 1', 'gen byte ' + valid + ' = !missing(' + y + ')');
    if (ag === 'rate') st.push('bysort ' + unit + ' ' + t + ': assert ' + pop + ' == ' + pop + '[1]');
    st.push('collapse (sum) ' + y + ' ' + nn + ' ' + valid + (ag === 'rate' ? ' (firstnm) ' + pop : '') + ', by(' + unit + ' ' + t + ')', 'replace ' + y + ' = . if ' + nn + ' != ' + expectedSt + ' | ' + valid + ' != ' + nn);
    if (ag === 'mean') st.push('replace ' + y + ' = ' + y + '/' + nn);
    const expectedDaily = freq === 'yearly' ? expectedR : 'as.numeric(as.Date(sprintf("%04d-%02d-01",1960+(b$' + t + ' %/% ' + (freq === 'monthly' ? 12 : 4) + '), (b$' + t + ' %% ' + (freq === 'monthly' ? 12 : 4) + ')*' + (freq === 'monthly' ? 1 : 3) + '+1)) + 0)';
    rr.push('d <- do.call(rbind, lapply(split(d, interaction(d$' + unit + ',d$' + t + ',drop=TRUE)), function(g) {', '  b <- g[1,,drop=FALSE]');
    if (setup.frequency === 'daily' && freq !== 'yearly') rr.push('  begin <- as.Date(sprintf("%04d-%02d-01",1960+b$' + t + ' %/% ' + (freq === 'monthly' ? 12 : 4) + ', (b$' + t + ' %% ' + (freq === 'monthly' ? 12 : 4) + ')*' + (freq === 'monthly' ? 1 : 3) + '+1))', '  expected <- as.numeric(seq(begin,by="' + (freq === 'monthly' ? 'month' : '3 months') + '",length.out=2)[2]-begin)');
    else rr.push('  expected <- ' + (setup.frequency === 'daily' ? expectedDaily : expectedR));   // build .117: months or quarters, not days
    if (ag === 'rate') rr.push('  stopifnot(length(unique(g$' + pop + ')) == 1L)');
    rr.push('  b$' + y + ' <- if(nrow(g)!=expected || anyNA(g$' + y + ')) NA_real_ else ' + (ag === 'mean' ? 'mean' : 'sum') + '(g$' + y + ')', '  b', '}))');
  }
  if (ag === 'rate') { const scale = Number(S.tsScale || 100000); st.push('replace ' + y + ' = ' + y + '/' + pop + '*' + scale); rr.push('d$' + y + ' <- d$' + y + '/d$' + pop + '*' + scale); }
  // Values typed in the app for missing periods are written into the scripts, so they reproduce the same series.
  const fills = (prep.missing || []).filter(m => m.fill !== null);
  if (fills.length) {
    st.push('* ' + fills.length + ' missing period(s) filled with values entered in the app (assumptions, not observed data)'); rr.push('# ' + fills.length + ' missing period(s) filled with values entered in the app (assumptions, not observed data)');
    for (const m of fills) {
      const us = setup.uv ? name(setup.uv,false) + ' == ' + literal(setup.uv,m.u) : u + ' == 1', ur = setup.uv ? 'd$' + setup.uv + ' == ' + literal(setup.uv,m.u,true) : 'd$' + u + ' == 1L';
      st.push('drop if ' + us + ' & ' + t + ' == ' + m.t, 'set obs `=_N+1\'', 'replace ' + (setup.uv ? name(setup.uv,false) + ' = ' + literal(setup.uv,m.u) : u + ' = 1') + ' in l', 'replace ' + t + ' = ' + m.t + ' in l', 'replace ' + y + ' = ' + m.fill + ' in l');
      rr.push('d <- d[!(' + ur + ' & d$' + t + ' == ' + m.t + '),,drop=FALSE]', 'd[nrow(d)+1, c(' + q(setup.uv || u) + ',' + q(t) + ',' + q(y) + ')] <- list(' + (setup.uv ? literal(setup.uv,m.u,true) : '1L') + ', ' + m.t + ', ' + m.fill + ')');
    }
  }
  if (S.tsAvg && prep.nUnits > 1) { st.push('collapse (mean) ' + y + ', by(' + t + ')', 'gen byte ' + u + ' = 1'); rr.push('d <- aggregate(d[' + q(y) + '], list(' + t + '=d$' + t + '), mean)', 'd$' + u + ' <- 1L'); }
  else if (setup.uv) { st.push('egen long ' + u + ' = group(' + setup.uv + ')'); rr.push('d$' + u + ' <- as.integer(factor(d$' + setup.uv + '))'); }
  const formats = {monthly:'tm',quarterly:'tq',daily:'td'};
  // build .148: weeks become the date of their first day (%td) and tsset takes delta(7): Stata's %tw weeks are not
  // 7-day weeks (week 52 has 8 or 9 days), so the app's weeks are never labelled with %tw
  const wk = freq === 'weekly', W0 = TS_WEEK0, D = x => wk ? 7 * x + W0 : x, per7 = wk ? '/7' : '', dl = (wk ? 7 : 1) * (prep.step || 1);
  if (wk) st.push('replace ' + t + ' = 7*' + t + ' + ' + W0 + '   // each week as the date of its first day (' + tsWeekDay(W0) + ')', 'format ' + t + ' %td');
  else if (formats[freq]) st.push('format ' + t + ' %' + formats[freq]);
  st.push('drop if missing(' + y + ')', (res.pooled ? 'xtset ' + u + ' ' : 'tsset ') + t + (dl > 1 ? ', delta(' + dl + ')' : ''));
  rr.push('d <- d[is.finite(d$' + y + '),,drop=FALSE]', 'd <- d[order(d$' + u + ',d$' + t + '),,drop=FALSE]');
  const tr = S.tsTr || 'level', orig = p + 'original';
  // build .149: with missing periods, the previous period is looked up by time (Stata's L.), not taken from the row above
  const gapFit = !!res.gaps, stp = prep.step || 1, prevR = v => 'd$' + v + '[match(paste(d$' + u + ', d$' + t + ' - ' + stp + '), paste(d$' + u + ', d$' + t + '))]';
  if (tr !== 'level') { st.push('gen double ' + orig + ' = ' + y, 'replace ' + y + ' = ' + (tr === 'diff' ? orig + '-L.' + orig : '100*(' + orig + '/L.' + orig + '-1)') + (tr === 'pct' ? ' if L.' + orig + ' != 0' : ''), ...(tr === 'pct' ? ['replace ' + y + ' = . if L.' + orig + ' == 0'] : []));
    if (gapFit) rr.push('gmts_prev <- ' + prevR(y) + '   # the previous period; missing after a gap, as Stata\'s L.', 'd$' + y + ' <- ' + (tr === 'diff' ? 'd$' + y + ' - gmts_prev' : 'ifelse(gmts_prev == 0, NA_real_, 100*(d$' + y + '/gmts_prev - 1))'), 'rm(gmts_prev)');
    else rr.push('d$' + y + ' <- ave(d$' + y + ', d$' + u + ', FUN=function(x) c(NA_real_, ' + (tr === 'diff' ? 'diff(x)' : 'ifelse(head(x,-1)==0,NA_real_,100*(tail(x,-1)/head(x,-1)-1))') + '))'); }
  st.push('gen double ' + trend + ' = ' + (wk ? '(' + t + ' - ' + D(res.tmin) + ')/7' : t + ' - ' + res.tmin)); rr.push('d$' + trend + ' <- d$' + t + ' - ' + res.tmin);
  const terms = [trend];
  if (res.hasEv) {
    const e0 = Number.isFinite(c.common) ? c.common : null; st.push('gen double ' + ev + ' = ' + (e0 === null ? '.' : D(e0))); rr.push('d$' + ev + ' <- ' + (e0 ?? 'NA_real_'));
    for (const [raw,value] of Object.entries(c.events)) { st.push('replace ' + ev + ' = ' + D(value) + ' if ' + setup.uv + ' == ' + literal(setup.uv,raw)); rr.push('d$' + ev + '[d$' + setup.uv + ' == ' + literal(setup.uv,raw,true) + '] <- ' + value); }
    st.push('gen byte ' + post + ' = ' + t + ' >= ' + ev + ' if !missing(' + ev + ')', 'gen double ' + since + ' = max(0,(' + t + '-' + ev + ')' + per7 + ') if !missing(' + ev + ')', 'gen byte ' + pulse + ' = ' + t + ' == ' + ev + ' if !missing(' + ev + ')');
    rr.push('d$' + post + ' <- as.numeric(d$' + t + ' >= d$' + ev + ')', 'd$' + since + ' <- pmax(0,d$' + t + '-d$' + ev + ')', 'd$' + pulse + ' <- as.numeric(d$' + t + ' == d$' + ev + ')');
    if (['step','both'].includes(S.tsType || 'both')) terms.push(post); if (['trend','both'].includes(S.tsType || 'both')) terms.push(since); if (S.tsType === 'pulse') terms.push(pulse);
  }
  if (S.tsAr1) { st.push('gen double ' + lag + ' = L.' + y); rr.push(gapFit ? 'd$' + lag + ' <- ' + prevR(y) + '   # missing after a gap, as Stata\'s L.' : 'd$' + lag + ' <- ave(d$' + y + ',d$' + u + ',FUN=function(x)c(NA_real_,head(x,-1)))'); terms.push(lag); }
  const L = Number((res.seType.match(/lag (\d+)/) || [0,1])[1]);
  // build .149: with missing periods newey needs force (Stata: "… is not regularly spaced"). Build .154, from the Stata 19
  // run: its Newey–West sums then use only the pairs of periods exactly 1, 2, … apart, so a gap leaves out its pairs (the
  // tab does the same); R's NeweyWest() would take the rows as consecutive, so the script has the sums written out
  const gapNW = gapFit && !res.pooled;
  if (gapNW) { st.push('* missing periods stay missing; force: the Newey–West sums use the pairs of periods 1, 2, … apart that are both observed'); rr.push('# missing periods stay missing; the Newey–West sums use the pairs of periods 1, 2, … apart that are both observed, as Stata\'s newey …, force',
    'gmts_nw <- function(m, time, L, step = 1) { X <- model.matrix(m); s <- X * resid(m); S <- crossprod(s); for (l in seq_len(L)) { j <- match(time - l * step, time); k <- which(!is.na(j)); G <- crossprod(s[k,,drop=FALSE], s[j[k],,drop=FALSE]); S <- S + (1 - l/(L + 1)) * (G + t(G)) }; B <- solve(crossprod(X)); B %*% S %*% B * nrow(X)/(nrow(X) - ncol(X)) }'); }
  st.push((res.pooled ? 'regress ' : 'newey ') + y + ' ' + terms.map(x => 'c.' + x).join(' ') + (res.pooled ? ' i.' + u + ', vce(cluster ' + u + ')' : ', lag(' + L + ')' + (gapFit ? ' force' : '')), 'restore');
  rr.push('library(sandwich); library(lmtest)', 'm <- lm(' + y + ' ~ ' + terms.join(' + ') + (res.pooled ? ' + factor(' + u + ')' : '') + ',data=d,na.action=na.omit)', 'coeftest(m, vcov. = ' + (res.pooled ? 'vcovCL(m,cluster=~' + u + ',type="HC1",cadjust=TRUE), df=' + (res.nUnits-1) : gapNW ? 'gmts_nw(m, d[names(resid(m)), "' + t + '"], ' + L + (stp > 1 ? ', ' + stp : '') + ')' : 'NeweyWest(m,lag=' + L + ',prewhite=FALSE,adjust=TRUE)') + ')', '})');
  const rx = x => x.replace(/\b([dgb])\$([A-Za-z_][A-Za-z0-9_]*)/g,(_,obj,key)=>obj+'[['+q(key)+']]');
  // The console shows the key lines only; the full script goes to the .do / .R download and "Stata / R script".
  const about = 'trend / interrupted time series of ' + setup.yv + ' over ' + setup.tv + (setup.uv ? ', units ' + setup.uv : '') + (prep.collapse ? ', records collapsed (' + prep.collapse + ')' : '') + ' — full script under "Stata / R script"';
  const short = { stata: ['* ' + about, ...st.filter(x => /^(collapse|xtset|tsset|regress|newey) /.test(x))].join('\n'), r: rx(['# ' + about, ...rr.filter(x => /^(m <- lm\(|coeftest\()/.test(x))].join('\n')) };
  // build .117: the rows the page uses (IF bar, subgroup, source filter), for the commands that add variables
  const rows = r => c.conditions.map(x => '(' + condition(x,r) + ')').concat(setup.source ? ['(' + name(setup.source,r) + ' == ' + literal(setup.source,S.tsSourceValue,r) + ')'] : []);
  return { stata: st.join('\n'), r: rx(rr.join('\n')), short, keep: { stata: rows(false).join(' & '), r: rows(true).join(' & ') } };
}

// Summary of a unit-period's records (Stata collapse): mean, median, sum, min, max or range; weights apply to
// mean (weighted mean), median (weighted median) and sum (weighted total).
export function tsCollapseValue(v, w, stat) {
  const n = v.length; if (!n) return NaN;
  if (stat === 'min' || stat === 'max' || stat === 'range') { let lo = Infinity, hi = -Infinity; for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; } return stat === 'min' ? lo : stat === 'max' ? hi : hi - lo; }
  if (stat === 'sum') { let s = 0; for (let i = 0; i < n; i++) s += v[i] * w[i]; return s; }
  if (stat === 'median') {
    const ix = Array.from({ length: n }, (_, i) => i).sort((a, b) => v[a] - v[b]); let tot = 0; for (const x of w) tot += x;
    let c = 0; for (let k = 0; k < n; k++) { c += w[ix[k]]; if (c > tot / 2 + 1e-12) return v[ix[k]]; if (Math.abs(c - tot / 2) <= 1e-12) return (v[ix[k]] + v[ix[k + 1]]) / 2; }
    return v[ix[n - 1]];
  }
  let s = 0, sw = 0; for (let i = 0; i < n; i++) { s += v[i] * w[i]; sw += w[i]; } return s / sw;
}
