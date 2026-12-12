// Made-up datasets for testing the calculator at large sizes (build .135 planning). Nothing here is real data, and the
// files it writes are never committed (see .gitignore): run it, test, delete the file.
//
//   node calculator/tests/bigdata/make-data.mjs --preset numeric --n 20000000 --k 100 --out /tmp/num_20m.dta
//   node calculator/tests/bigdata/make-data.mjs --preset text    --n 8000000  --k 50  --out /tmp/tweets_8m.dta
//   node calculator/tests/bigdata/make-data.mjs --preset numeric --n 1000000 --k 100 --format csv --out /tmp/num_1m.csv
//
// --preset numeric  a survey-like file: id (long), year (int), state (byte, labelled), female, age, educ (byte, labelled),
//                   income (double, 3% missing), then x# (double), f# (float),
//                   c# (int, 1-50) and d# (byte, 0/1), and y last (double, depends on x1 x2 f1 educ). Doubles and floats are 2% missing.
// --preset text     a tweet-like file: tweet_id (str19), text (strL by default, or --text str for str280), user (str15),
//                   lang (str2), created (%tc), likes, retweets, replies, quotes, followers (long), verified (byte),
//                   then numeric variables as above until there are k. Texts are 3-40 words from a small English and
//                   Spanish vocabulary with hashtags, mentions, links and a few accented letters and emoji.
// --seed s          the same seed gives the same file. --format dta (Stata 14-19, release 118) or csv.
// Every value of row r is made from (seed, r) alone, so the file is written in one pass of small chunks and its size is
// not limited by memory.
import fs from 'node:fs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PRESET = arg('preset', 'numeric'), N = Number(arg('n', 100000)), K = Number(arg('k', PRESET === 'text' ? 50 : 100));
const OUT = arg('out', '/tmp/gm26-' + PRESET + '-' + N + 'x' + K + '.' + arg('format', 'dta')), FORMAT = arg('format', /\.csv$/i.test(OUT) ? 'csv' : 'dta');
const SEED = Number(arg('seed', 26)) >>> 0, TEXT_AS = arg('text', 'strl');
if (!(N >= 1 && K >= 12)) throw new Error('need --n >= 1 and --k >= 12');

// ---- a fast hash-based generator: rnd(r, j) depends only on the seed, the row and the variable
function mix(a) { a = Math.imul(a ^ (a >>> 16), 0x7feb352d); a = Math.imul(a ^ (a >>> 15), 0x846ca68b); return (a ^ (a >>> 16)) >>> 0; }
function rowRng(r, j) { let s = mix(SEED ^ mix(r * 0x9E3779B1 ^ mix(j + 0x51ED27))); return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const normal = u => { const a = u(), b = u(); return Math.sqrt(-2 * Math.log(a + 1e-300)) * Math.cos(6.283185307179586 * b); };

// ---- the variables
const STATES = ['Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'México', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'];
const EDUC = ['Less than high school', 'High school', 'Some college', 'Bachelor', 'Graduate'];
const vars = []; // { name, type: byte|int|long|float|double|strN|strl, fmt, label, vl, gen(r, u, row) }
const add = v => vars.push(v);
const miss = (u, p) => u() < p;
const filler = (upto = K) => { const cyc = ['double', 'float', 'float', 'int', 'byte', 'double', 'float', 'int', 'byte', 'byte'], cnt = {}; let i = 0;
  while (vars.length < upto) { const t = cyc[i++ % cyc.length], p = { double: 'x', float: 'f', int: 'c', byte: 'd' }[t]; cnt[p] = (cnt[p] || 0) + 1; const nm = p + cnt[p];
    if (t === 'double') add({ name: nm, type: 'double', gen: (r, u) => miss(u, 0.02) ? null : normal(u) * 10 + 50 });
    else if (t === 'float') add({ name: nm, type: 'float', gen: (r, u) => miss(u, 0.02) ? null : Math.fround(normal(u)) });
    else if (t === 'int') add({ name: nm, type: 'int', gen: (r, u) => 1 + Math.floor(u() * 50) });
    else add({ name: nm, type: 'byte', gen: (r, u) => u() < 0.4 ? 1 : 0 }); } };
if (PRESET === 'numeric') {
  add({ name: 'id', type: 'long', fmt: '%12.0g', gen: r => r + 1 });
  add({ name: 'year', type: 'int', gen: (r, u) => 2000 + Math.floor(u() * 25) });
  add({ name: 'state', type: 'byte', vl: STATES, label: 'State', gen: (r, u) => 1 + Math.floor(u() * 32) });
  add({ name: 'female', type: 'byte', gen: (r, u) => u() < 0.52 ? 1 : 0 });
  add({ name: 'age', type: 'byte', gen: (r, u) => 18 + Math.floor(u() * 73) });
  add({ name: 'educ', type: 'byte', vl: EDUC, label: 'Education', gen: (r, u) => 1 + Math.floor(u() * 5) });
  add({ name: 'income', type: 'double', gen: (r, u) => miss(u, 0.03) ? null : Math.round(Math.exp(9.5 + 0.8 * normal(u))) });
  filler(K - 1);
  add({ name: 'y', type: 'double', label: 'Outcome', gen: (r, u, row) => { const x1 = row.x1 ?? 50, x2 = row.x2 ?? 50, f1 = row.f1 ?? 0; return 1 + 0.5 * (x1 - 50) / 10 - 0.3 * (x2 - 50) / 10 + 0.2 * f1 + 0.1 * row.educ + normal(u); } });
} else if (PRESET === 'text') {
  add({ name: 'tweet_id', type: 'str19', gen: r => String(1500000000000000000n + BigInt(r) * 7919n) });
  add({ name: 'text', type: TEXT_AS === 'str' ? 'str280' : 'strl', label: 'Tweet text', gen: (r, u) => tweet(u) });
  add({ name: 'user', type: 'str15', gen: (r, u) => 'user' + Math.floor(u() * 2e6) });
  add({ name: 'lang', type: 'str2', gen: (r, u) => u() < 0.55 ? 'es' : u() < 0.9 ? 'en' : 'pt' });
  add({ name: 'created', type: 'double', fmt: '%tc', gen: (r, u) => 1956528000000 + Math.floor(u() * 3.15e10) }); // 2022 in Stata %tc ms
  for (const nm of ['likes', 'retweets', 'replies', 'quotes']) add({ name: nm, type: 'long', gen: (r, u) => Math.floor(Math.exp(u() * 8) - 1) });
  add({ name: 'followers', type: 'long', gen: (r, u) => Math.floor(Math.exp(u() * 14)) });
  add({ name: 'verified', type: 'byte', gen: (r, u) => u() < 0.05 ? 1 : 0 });
  add({ name: 'state', type: 'byte', vl: STATES, gen: (r, u) => miss(u, 0.6) ? null : 1 + Math.floor(u() * 32) });
  filler();
} else throw new Error('--preset numeric | text');

const WORDS = ('the a of to and in is it for on that this with you we they el la de que y en los se del las un por con no una su para es al lo como más pero sus le ya o fue este ha sí porque esta son entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos e esto mí antes algunos qué unos yo otro otras otra él tanto esa estos mucho quienes nada muchos cual poco ella estar estas algunas algo nosotros border frontera vote voto elección election mayor alcalde governor gobernador congress congreso senate senado president presidente policy política health salud school escuela water agua wall muro bridge puente migration migración economy economía jobs empleo trade comercio security seguridad México Texas valley valle Brownsville McAllen Edinburg Reynosa Matamoros news noticias today hoy mañana tomorrow people gente family familia').split(' ');
const TAGS = ['#RGV', '#Texas', '#México', '#elecciones', '#border', '#frontera', '#News', '#Política', '#vote', '#AMLO', '#Sheinbaum'];
const EMOJI = ['😀', '🙏', '🔥', '🇲🇽', '🇺🇸', '❤️', '👏', '😡'];
function tweet(u) {
  const n = 3 + Math.floor(u() * u() * 38), w = []; let len = 0;
  for (let i = 0; i < n; i++) { const x = u(); const t = x < 0.05 ? TAGS[Math.floor(u() * TAGS.length)] : x < 0.08 ? '@user' + Math.floor(u() * 2e6) : x < 0.1 ? EMOJI[Math.floor(u() * EMOJI.length)] : x < 0.11 ? 'https://t.co/' + Math.floor(u() * 1e9).toString(36) : WORDS[Math.floor(u() * WORDS.length)]; if (len + t.length + 1 > 280) break; w.push(t); len += t.length + 1; }
  return w.join(' ');
}

// ---- writers
const enc = new TextEncoder();
const SIZE = t => t === 'double' ? 8 : t === 'float' || t === 'long' ? 4 : t === 'int' ? 2 : t === 'byte' ? 1 : t === 'strl' ? 8 : Number(t.slice(3));
const CODE = t => ({ double: 65526, float: 65527, long: 65528, int: 65529, byte: 65530, strl: 32768 })[t] || Number(t.slice(3));
const FMT = v => v.fmt || (v.type === 'double' ? '%10.0g' : v.type === 'float' ? '%9.0g' : v.type === 'long' ? '%12.0g' : v.type === 'int' ? '%8.0g' : v.type === 'byte' ? '%8.0g' : v.type === 'strl' ? '%9s' : '%' + v.type.slice(3) + 's');
const fd = fs.openSync(OUT, 'w'); let pos = 0;
const write = (u8) => { fs.writeSync(fd, u8, 0, u8.length, pos); pos += u8.length; };
const S = s => write(enc.encode(s));
const fixed = (s, w) => { const b = new Uint8Array(w), e = enc.encode(String(s || '')); b.set(e.subarray(0, Math.min(e.length, w - 1))); return b; };
const num = (bytes, f) => { const b = new Uint8Array(bytes); f(new DataView(b.buffer)); return b; };
const ROWS = 20000, t0 = Date.now();
const rowVals = (r) => { const row = {}; const vals = new Array(vars.length); for (let j = 0; j < vars.length; j++) { const v = vars[j]; vals[j] = v.gen(r, rowRng(r, j), row); row[v.name] = vals[j]; } return vals; };
const progress = (r) => { if (process.stderr.isTTY || r % 1000000 < ROWS) process.stderr.write('\r' + r.toLocaleString() + ' / ' + N.toLocaleString() + ' rows  ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s   '); };

if (FORMAT === 'csv') {
  S(vars.map(v => v.name).join(',') + '\n');
  for (let r0 = 0; r0 < N; r0 += ROWS) { const lines = [];
    for (let r = r0; r < Math.min(N, r0 + ROWS); r++) lines.push(rowVals(r).map((x, j) => x == null ? '' : vars[j].type.startsWith('str') ? '"' + String(x).replace(/"/g, '""') + '"' : vars[j].type === 'float' ? String(+x.toPrecision(7)) : String(x)).join(','));
    S(lines.join('\n') + '\n'); progress(r0 + ROWS); }
} else {
  const map = new Array(14).fill(0); const at = () => pos;
  S('<stata_dta><header><release>118</release><byteorder>LSF</byteorder><K>'); write(num(2, d => d.setUint16(0, vars.length, true))); S('</K><N>'); write(num(8, d => d.setBigUint64(0, BigInt(N), true))); S('</N><label>');
  const lab = enc.encode('GM26 made-up test data (' + PRESET + ')'); write(num(2, d => d.setUint16(0, lab.length, true))); write(lab);
  S('</label><timestamp>'); write(Uint8Array.of(17)); S('12 Dec 2026 12:00'); S('</timestamp></header>');
  map[1] = at(); S('<map>'); const mapAt = pos; write(new Uint8Array(14 * 8)); S('</map>');
  map[2] = at(); S('<variable_types>'); vars.forEach(v => write(num(2, d => d.setUint16(0, CODE(v.type), true)))); S('</variable_types>');
  map[3] = at(); S('<varnames>'); vars.forEach(v => write(fixed(v.name, 129))); S('</varnames>');
  map[4] = at(); S('<sortlist>'); write(new Uint8Array(2 * (vars.length + 1))); S('</sortlist>');
  map[5] = at(); S('<formats>'); vars.forEach(v => write(fixed(FMT(v), 57))); S('</formats>');
  map[6] = at(); S('<value_label_names>'); vars.forEach(v => write(fixed(v.vl ? v.name + '_lbl' : '', 129))); S('</value_label_names>');
  map[7] = at(); S('<variable_labels>'); vars.forEach(v => write(fixed(v.label || '', 321))); S('</variable_labels>');
  map[8] = at(); S('<characteristics></characteristics>');
  map[9] = at(); S('<data>');
  const rowLen = vars.reduce((t, v) => t + SIZE(v.type), 0), offs = []; { let o = 0; for (const v of vars) { offs.push(o); o += SIZE(v.type); } }
  const strlJ = vars.findIndex(v => v.type === 'strl');
  const body = new Uint8Array(rowLen * ROWS), dv = new DataView(body.buffer);
  for (let r0 = 0; r0 < N; r0 += ROWS) { const r1 = Math.min(N, r0 + ROWS); body.fill(0);
    for (let r = r0; r < r1; r++) { const vals = rowVals(r), base = (r - r0) * rowLen;
      for (let j = 0; j < vars.length; j++) { const t = vars[j].type, x = vals[j], q = base + offs[j];
        if (t === 'double') dv.setFloat64(q, x == null ? 8.98846567431158e307 : x, true);
        else if (t === 'float') dv.setFloat32(q, x == null ? 1.7014118346046923e38 : x, true);
        else if (t === 'long') dv.setInt32(q, x == null ? 2147483621 : x, true);
        else if (t === 'int') dv.setInt16(q, x == null ? 32741 : x, true);
        else if (t === 'byte') dv.setInt8(q, x == null ? 101 : x);
        else if (t === 'strl') { if (x) { dv.setUint16(q, j + 1, true); const o = r + 1; dv.setUint32(q + 2, o % 4294967296, true); dv.setUint16(q + 6, Math.floor(o / 4294967296), true); } }
        else { const b = enc.encode(x || ''); let n = Math.min(b.length, SIZE(t)); while (n > 0 && n < b.length && (b[n] & 0xC0) === 0x80) n--; body.set(b.subarray(0, n), q); } } }
    write(r1 - r0 === ROWS ? body : body.subarray(0, (r1 - r0) * rowLen)); progress(r1); }
  S('</data>');
  map[10] = at(); S('<strls>');
  if (strlJ >= 0) for (let r0 = 0; r0 < N; r0 += ROWS) { const parts = []; let len = 0;
    for (let r = r0; r < Math.min(N, r0 + ROWS); r++) { const x = vars[strlJ].gen(r, rowRng(r, strlJ), {}); if (!x) continue; const b = enc.encode(x);
      const h = new Uint8Array(3 + 4 + 8 + 1 + 4), d = new DataView(h.buffer); h.set([71, 83, 79]); d.setUint32(3, strlJ + 1, true); d.setBigUint64(7, BigInt(r + 1), true); h[15] = 130; d.setUint32(16, b.length + 1, true);
      parts.push(h, b, Uint8Array.of(0)); len += h.length + b.length + 1; }
    const out = new Uint8Array(len); let p = 0; for (const u of parts) { out.set(u, p); p += u.length; } write(out); }
  S('</strls>');
  map[11] = at(); S('<value_labels>');
  for (const v of vars) if (v.vl) { const txt = [], offA = []; let tl = 0; for (const s of v.vl) { const b = enc.encode(s); offA.push(tl); txt.push(b, Uint8Array.of(0)); tl += b.length + 1; }
    S('<lbl>'); write(num(4, d => d.setInt32(0, 8 + 8 * v.vl.length + tl, true))); write(fixed(v.name + '_lbl', 129)); write(new Uint8Array(3));
    write(num(8, d => { d.setInt32(0, v.vl.length, true); d.setInt32(4, tl, true); })); offA.forEach(o => write(num(4, d => d.setInt32(0, o, true)))); v.vl.forEach((_, i) => write(num(4, d => d.setInt32(0, i + 1, true)))); txt.forEach(write); S('</lbl>'); }
  S('</value_labels>');
  map[12] = at(); S('</stata_dta>'); map[13] = at();
  const m = new Uint8Array(14 * 8), md = new DataView(m.buffer); map.forEach((o, k) => md.setBigUint64(k * 8, BigInt(o), true)); fs.writeSync(fd, m, 0, m.length, mapAt);
}
fs.closeSync(fd);
process.stderr.write('\n');
console.log(JSON.stringify({ out: OUT, preset: PRESET, format: FORMAT, n: N, k: vars.length, bytes: fs.statSync(OUT).size, seconds: (Date.now() - t0) / 1000, types: vars.reduce((o, v) => (o[v.type] = (o[v.type] || 0) + 1, o), {}) }));
