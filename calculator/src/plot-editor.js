  // GM26 plot editor begin
  // build .144: the Plots pane's editor (✎ Edit). A plot's edits are one small object, p.ed, applied to the SVG the plot
  // was drawn as (p.xml0), so Undo, Reset and a reloaded session always rebuild the same picture:
  //   ed.text  {title, subtitle, xtitle, ytitle, note}: the new words ('' hides that text; a title, subtitle or note the
  //            plot does not have is added above or below it)
  //   ed.lab   {old word: new word} for the plot's other labels (group names, legend entries, notes)
  //   ed.col   {original colour: new colour} for the colours that draw the data; ed.pal names the palette that set them
  //   ed.bg    the background ('none' = transparent), ed.font (sans, serif, mono or arial), ed.scale (text size, × 0.8–1.5)
  //   ed.size  the width downloads have, in inches (the PNG at 300 dpi; the SVG says the same size)
  // Everything here reads and writes the SVG as text (no DOM), so the unit tests run the same code as the page.
  // peStata and peR write the same edits as Stata graph options and as R lines (ggplot2 or base graphics).
  peFonts() {
    return {
      sans: { label: 'Sans', css: "'Hanken Grotesk', Arial, Helvetica, sans-serif", stata: 'Arial', r: 'sans' },
      serif: { label: 'Serif', css: "Georgia, 'Times New Roman', Times, serif", stata: 'Georgia', r: 'serif' },
      mono: { label: 'Mono', css: "'Space Mono', 'Courier New', monospace", stata: 'Courier New', r: 'mono' },
      arial: { label: 'Arial', css: 'Arial, Helvetica, sans-serif', stata: 'Arial', r: 'Arial' }
    };
  }
  // n colours of a palette: okabe (Okabe and Ito's eight colours, safe for colour-blind readers), viridis, grey (print)
  pePalette(id, n) {
    n = Math.max(1, n | 0);
    const mix = (st, t) => { const f = Math.min(st.length - 1.000001, Math.max(0, t * (st.length - 1))), i = Math.floor(f), u = f - i, a = st[i], b = st[i + 1];
      return '#' + [1, 3, 5].map(j => Math.round(parseInt(a.slice(j, j + 2), 16) * (1 - u) + parseInt(b.slice(j, j + 2), 16) * u).toString(16).padStart(2, '0')).join('').toUpperCase(); };
    if (id === 'okabe') { const c = ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9', '#000000', '#F0E442']; return Array.from({ length: n }, (_, i) => c[i % c.length]); }
    if (id === 'viridis') { const st = ['#440154', '#3B528B', '#21918C', '#5EC962', '#FDE725']; return n === 1 ? ['#21918C'] : Array.from({ length: n }, (_, i) => mix(st, 0.85 * i / (n - 1))); }
    if (id === 'grey') return n === 1 ? ['#404040'] : Array.from({ length: n }, (_, i) => { const v = Math.round(255 * (0.13 + 0.57 * i / (n - 1))).toString(16).padStart(2, '0').toUpperCase(); return '#' + v + v + v; });
    return [];
  }
  peDecode(s) {
    return String(s).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (m, e) => { const k = e.toLowerCase(); if (k[0] === '#') { const c = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return isFinite(c) && c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; } return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0' })[k]; });
  }
  peEsc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  // one attribute of a tag's attribute text; a property of its style=""; set an attribute; drop a style property
  peA(a, n) { const m = String(a).match(new RegExp('(?:^|\\s)' + n + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')')); return m ? (m[1] != null ? m[1] : m[2]) : null; }
  peSt(a, n) { const s = this.peA(a, 'style'); if (!s) return null; const m = s.match(new RegExp('(?:^|;)\\s*' + n + '\\s*:\\s*([^;]+)', 'i')); return m ? m[1].trim() : null; }
  peSetA(a, n, v) {
    const sc = /\/\s*$/.test(a); let b = sc ? a.replace(/\/\s*$/, '') : a; v = String(v).replace(/"/g, "'");
    const re = new RegExp('(\\s' + n + '\\s*=\\s*)(?:"[^"]*"|\'[^\']*\')');
    b = re.test(b) ? b.replace(re, (m, p) => p + '"' + v + '"') : b.replace(/\s*$/, '') + ' ' + n + '="' + v + '"';
    return sc ? b + '/' : b;
  }
  peDropSt(a, n) { return a.replace(/(\sstyle\s*=\s*")([^"]*)(")/, (m, p, s, q) => p + s.split(';').filter(d => d.trim() && !new RegExp('^\\s*' + n + '\\s*:', 'i').test(d)).join(';') + q); }
  // a colour as #RRGGBB ('' when it is not a plain colour: none, a gradient, a see-through rgba)
  peHex(v) {
    const s = String(v == null ? '' : v).trim().toLowerCase(); let m;
    if ((m = s.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/))) return ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase();
    if (/^#[0-9a-f]{6}$/.test(s)) return s.toUpperCase();
    if ((m = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(?:1|1\.0+)\s*)?\)$/))) return '#' + [m[1], m[2], m[3]].map(x => Math.min(255, +x).toString(16).padStart(2, '0')).join('').toUpperCase();
    return ({ white: '#FFFFFF', black: '#000000' })[s] || '';
  }
  // every <text> element in order: where it starts and ends, its attributes, its words (an empty <text/> too)
  peTextScan(xml) {
    const out = [], re = /<text\b/g; let m;
    while ((m = re.exec(xml))) {
      const s0 = m.index, gt = xml.indexOf('>', s0); if (gt < 0) break;
      const sc = xml[gt - 1] === '/', a = xml.slice(s0 + 5, sc ? gt - 1 : gt);
      if (sc) { out.push({ s0, s1: gt + 1, a, inner: '', sc: true }); re.lastIndex = gt + 1; continue; }
      const ce = xml.indexOf('</text>', gt + 1); if (ce < 0) break;
      out.push({ s0, s1: ce + 7, a, inner: xml.slice(gt + 1, ce), sc: false }); re.lastIndex = ce + 7;
    }
    return out;
  }
  peHsl(hx) { const r = parseInt(hx.slice(1, 3), 16) / 255, g = parseInt(hx.slice(3, 5), 16) / 255, b = parseInt(hx.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; return { l, s: d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)) }; }
  // what can be edited in a plot: its size, its texts (and which is the title, subtitle, axis titles and note), the
  // colours that draw the data (strong colours on bars, points, lines and areas; greys, axes and grid lines are left
  // alone), its background and its usual font
  peParse(xml) {
    xml = String(xml || '');
    const out = { W: 600, H: 400, x0: 0, y0: 0, texts: [], roles: { title: [], subtitle: [], xtitle: [], ytitle: [], note: [] }, labels: [], colors: [], bg: { kind: '', fill: '', idx: -1, full: false }, font: '' };
    const root = (xml.match(/<svg\b([^>]*)>/) || [])[1] || '';
    const vb = String(this.peA(root, 'viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length === 4 && vb.every(isFinite) && vb[2] > 0 && vb[3] > 0) [out.x0, out.y0, out.W, out.H] = vb;
    else { out.W = parseFloat(this.peA(root, 'width')) || 600; out.H = parseFloat(this.peA(root, 'height')) || 400; }
    const num = s => !s || /^[-−–+]?\s*[\d.,]+\s*(e[-+]?\d+)?\s*%?$/i.test(s) || /^[+×·•−–-]$/.test(s);
    let i = 0;
    for (const el of this.peTextScan(xml)) {
      const a = el.a, s = this.peDecode(el.inner.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim(), tr = this.peA(a, 'transform') || '';
      const rm = tr.match(/rotate\(\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+))?\s*\)/), tm = tr.match(/translate\(\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?\s*\)/);
      const ang = rm ? +rm[1] : 0, rot = !!rm && Math.abs(Math.abs(ang) % 180 - 90) < 1, x = parseFloat(this.peA(a, 'x')) || 0, y = parseFloat(this.peA(a, 'y')) || 0;
      let px = x, py = y; if (tm) { px = +tm[1] + x; py = (+tm[2] || 0) + y; } else if (rm && rm[2] != null) { px = +rm[2]; py = +rm[3]; }
      const fs = parseFloat(this.peA(a, 'font-size') || this.peSt(a, 'font-size') || '') || 0;
      out.texts.push({ i, s, x, y, px, py, rot, fs: fs || 12, anchor: this.peA(a, 'text-anchor') || this.peSt(a, 'text-anchor') || '', ff: this.peA(a, 'font-family') || this.peSt(a, 'font-family') || '', num: num(s) });
      i++;
    }
    const T = out.texts.filter(t => !t.num), W = out.W, H = out.H, x0 = out.x0, y0 = out.y0, best = (arr, cmp) => arr.slice().sort(cmp)[0];
    const title = best(T.filter(t => !t.rot && t.py <= y0 + 0.16 * H && t.fs >= 15), (a, b) => b.fs - a.fs || a.py - b.py);
    const sub = title ? best(T.filter(t => t !== title && !t.rot && Math.abs(t.px - title.px) < 2 && t.py > title.py && t.py <= title.py + 3 * title.fs && t.fs < title.fs), (a, b) => a.py - b.py) : null;
    const note = best(T.filter(t => t !== title && t !== sub && !t.rot && t.py >= y0 + 0.85 * H && t.px <= x0 + 0.12 * W && (!t.anchor || t.anchor === 'start') && t.fs <= 12.5), (a, b) => b.py - a.py);
    const yt = best(T.filter(t => t.rot), (a, b) => a.px - b.px);
    // the x-axis title: centred, low in the picture and alone on its line (group names under bars share a line)
    const alone = t => T.filter(u => !u.rot && Math.abs(u.py - t.py) < 0.6).length === 1;
    const xc = T.filter(t => !t.rot && t !== note && t !== title && t !== sub && t.anchor === 'middle' && t.py >= y0 + 0.7 * H && alone(t)), xt = best(xc, (a, b) => b.fs - a.fs || b.py - a.py);
    out.roles = { title: title ? [title.i] : [], subtitle: sub ? [sub.i] : [], xtitle: xt ? xc.filter(t => t.s === xt.s).map(t => t.i) : [], ytitle: yt ? T.filter(t => t.rot && t.s === yt.s).map(t => t.i) : [], note: note ? [note.i] : [] };
    const inRole = new Set([].concat(...Object.values(out.roles))), lm = new Map();
    for (const t of T) if (!inRole.has(t.i) && t.s) lm.set(t.s, (lm.get(t.s) || 0) + 1);
    out.labels = [...lm.entries()].slice(0, 40).map(([s, n]) => ({ s, n }));
    const KIND = { rect: 'bars', circle: 'points', ellipse: 'points', path: 'shapes', polygon: 'shapes', line: 'lines', polyline: 'lines', text: 'labels', stop: 'shading' }, seen = new Map();
    for (const m of xml.matchAll(/<(rect|circle|ellipse|path|line|polyline|polygon|text|stop)\b([^>]*)>/g)) {
      for (const prop of ['fill', 'stroke', 'stop-color']) {
        const v = this.peA(m[2], prop) || this.peSt(m[2], prop), hx = v && this.peHex(v); if (!hx) continue;
        const c = this.peHsl(hx); if (c.s < 0.3 || c.l < 0.15 || c.l > 0.85) continue;
        let e = seen.get(hx); if (!e) { e = { c: hx, n: 0, shape: false, kinds: [] }; seen.set(hx, e); }
        e.n++; if (m[1] !== 'text') e.shape = true; if (!e.kinds.includes(KIND[m[1]])) e.kinds.push(KIND[m[1]]);
      }
    }
    out.colors = [...seen.values()].filter(e => e.shape).slice(0, 12).map(e => ({ c: e.c, n: e.n, kinds: e.kinds }));
    // strong colours only words use (the numbers beside marked points): not listed, but Greys (print) greys them too
    out.tcolors = [...seen.values()].filter(e => !e.shape).map(e => e.c);
    // the background: a rectangle from the top left corner as wide as the picture and most of its height, or the
    // background of the <svg> itself
    let ri = -1;
    const at0 = (v, z) => v == null || /^\s*0+(\.0+)?\s*%?\s*$/.test(v) || parseFloat(v) === z;
    for (const m of xml.matchAll(/<rect\b([^>]*)>/g)) {
      ri++; const a = m[1], w = this.peA(a, 'width'), h = this.peA(a, 'height');
      if (!at0(this.peA(a, 'x'), x0) || !at0(this.peA(a, 'y'), y0) || w == null || h == null) continue;
      const pw = /%\s*$/.test(w) ? parseFloat(w) / 100 * W : parseFloat(w), ph = /%\s*$/.test(h) ? parseFloat(h) / 100 * H : parseFloat(h);
      if (Math.abs(pw - W) < 0.5 && ph >= 0.8 * H) { out.bg = { kind: 'rect', idx: ri, fill: this.peA(a, 'fill') || this.peSt(a, 'fill') || '#000000', full: ph >= H - 0.5 }; break; }
    }
    if (!out.bg.kind) { const b = (this.peA(root, 'style') || '').match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/i); if (b) out.bg = { kind: 'style', idx: -1, fill: b[1].trim(), full: true }; }
    const ffs = new Map(); for (const t of out.texts) if (t.ff) ffs.set(t.ff, (ffs.get(t.ff) || 0) + 1);
    out.font = [...ffs.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0])[0] || this.peA(root, 'font-family') || '';
    return out;
  }
  // colours that show a scale of values (a map, a heat map, a correlation matrix, more than 8 colours): a palette of
  // separate colours would scramble the scale, so the editor offers its colours one by one and points to the page
  peScale(p, pe) { return /^(cb-(map|corrmap|heatmap)|cor$)/.test(String((p && p.key) || '')) || pe.colors.length > 8; }
  peEdited(p) { const e = (p && p.ed) || {}; return !!(Object.keys(e.text || {}).length || Object.keys(e.lab || {}).length || Object.keys(e.col || {}).length || e.bg || e.font || (+e.scale > 0 && +e.scale !== 1) || +e.size > 0); }
  // keep only what differs from the plot as it was made
  peClean(ed, pe) {
    const o = {}, orig = r => (pe.roles[r] && pe.roles[r].length ? pe.texts[pe.roles[r][0]].s : '');
    // a title, subtitle or note can be added; axis titles only change where the plot has them
    const t = {}; for (const r of Object.keys(ed.text || {})) { if (!pe.roles[r] || (!pe.roles[r].length && !/^(title|subtitle|note)$/.test(r))) continue; const v = String(ed.text[r] == null ? '' : ed.text[r]); if (v.trim() !== orig(r)) t[r] = v; } if (Object.keys(t).length) o.text = t;
    const l = {}; for (const f of Object.keys(ed.lab || {})) { const v = String(ed.lab[f] == null ? '' : ed.lab[f]); if (v.trim() !== f) l[f] = v; } if (Object.keys(l).length) o.lab = l;
    const c = {}; for (const f of Object.keys(ed.col || {})) { const v = this.peHex(ed.col[f]); if (v && v !== this.peHex(f)) c[f] = v; }
    if (Object.keys(c).length) { o.col = c; if (ed.pal) o.pal = ed.pal; }
    if (ed.bg) { const b = ed.bg === 'none' ? 'none' : this.peHex(ed.bg); if (b) o.bg = b; }
    if (ed.font && this.peFonts()[ed.font]) o.font = ed.font;
    const k = +ed.scale; if (k > 0 && Math.abs(k - 1) > 1e-9) o.scale = Math.min(2, Math.max(0.5, Math.round(k * 100) / 100));
    const z = +ed.size; if (z > 0) o.size = z;
    return o;
  }
  // the edited picture: { xml, w, h } (a title or note that is added makes the picture taller)
  peApply(xml0, ed, pe) {
    xml0 = String(xml0 || ''); ed = ed || {}; pe = pe || this.peParse(xml0);
    const W = pe.W, H = pe.H; if (!this.peEdited({ ed })) return { xml: xml0, w: W, h: H };
    const F = this.peFonts(), txt = ed.text || {}, lab = ed.lab || {}, fam = ed.font && F[ed.font] ? F[ed.font].css : '', k = +ed.scale > 0 ? +ed.scale : 1;
    const roleOf = {}; for (const r of Object.keys(pe.roles)) for (const j of pe.roles[r]) roleOf[j] = r;
    const val = r => (txt[r] != null ? String(txt[r]).trim() : null), has = r => pe.roles[r].length > 0, t0 = has('title') ? pe.texts[pe.roles.title[0]] : null;
    const addT = !has('title') && !!val('title'), addS = !has('subtitle') && !!val('subtitle') && (!!t0 || addT), addN = !has('note') && !!val('note');
    const pad = Math.max(8, Math.round(W * 0.025)), tf = +(Math.min(22, Math.max(15, W / 36)) * k).toFixed(1), sf = +((t0 && !addT ? t0.fs : tf / k) * 0.7 * k).toFixed(1), nf = +(Math.min(12, Math.max(9.5, W / 64)) * k).toFixed(1);
    const top = addT ? +(tf * 1.75 + (addS ? sf * 1.5 : 0)).toFixed(1) : addS ? +(sf * 1.6).toFixed(1) : 0, bot = addN ? +(nf * 2).toFixed(1) : 0;
    const scaleFs = a => { if (k === 1) return a; const f = this.peA(a, 'font-size'); if (f != null && isFinite(parseFloat(f))) a = this.peSetA(a, 'font-size', +(parseFloat(f) * k).toFixed(2)); return a.replace(/(\sstyle\s*=\s*"[^"]*font-size\s*:\s*)([\d.]+)/, (m, p, n) => p + +(n * k).toFixed(2)); };
    const one = (i, a, inner) => {
      const r = roleOf[i], t = pe.texts[i] || { s: '', y: 0 }; let s = null;
      if (r) { if (val(r) != null) s = val(r); } else if (t.s && lab[t.s] != null) s = String(lab[t.s]).trim();
      if (s !== null && !s) return '';
      let a2 = a;
      if (fam) { a2 = this.peSetA(this.peDropSt(a2, 'font-family'), 'font-family', fam); if (!/\sdata-pef=/.test(a2)) a2 += ' data-pef="1"'; }
      a2 = scaleFs(a2);
      // a subtitle added under the title: the title keeps its place and everything else moves down to make room
      if (r === 'title' && addS && !addT && top) a2 = this.peSetA(a2, 'y', +((t.y || 0) - top).toFixed(2));
      return '<text' + a2 + '>' + (s !== null && s !== t.s ? this.peEsc(s) : inner) + '</text>';
    };
    let xml = '', pos = 0;
    this.peTextScan(xml0).forEach((el, i) => { xml += xml0.slice(pos, el.s0) + (el.sc ? xml0.slice(el.s0, el.s1) : one(i, el.a, el.inner)); pos = el.s1; });
    xml += xml0.slice(pos);
    const cmap = {}; for (const f of Object.keys(ed.col || {})) { const a = this.peHex(f), b = this.peHex(ed.col[f]); if (a && b && a !== b) cmap[a] = b; }
    if (Object.keys(cmap).length) {
      const mc = v => { const hx = this.peHex(v); return hx && cmap[hx] ? cmap[hx] : v; };
      xml = xml.replace(/(\s(?:fill|stroke|stop-color|flood-color|color)\s*=\s*")([^"]*)(")/g, (m, p, v, q) => p + mc(v) + q)
        .replace(/(\sstyle\s*=\s*")([^"]*)(")/g, (m, p, s, q) => p + s.replace(/((?:^|;)\s*(?:fill|stroke|stop-color|color)\s*:\s*)([^;]+)/gi, (m2, p2, v) => p2 + mc(v.trim())) + q);
    }
    const bgE = ed.bg ? (ed.bg === 'none' ? 'none' : this.peHex(ed.bg)) : '';
    if (bgE) {
      if (pe.bg.kind === 'rect') { let ri = -1; xml = xml.replace(/<rect\b([^>]*)>/g, (m, a) => (++ri === pe.bg.idx ? '<rect' + this.peSetA(this.peDropSt(a, 'fill'), 'fill', bgE) + '>' : m)); }
      else if (pe.bg.kind === 'style') xml = xml.replace(/<svg\b([^>]*)>/, (m, a) => '<svg' + a.replace(/(\sstyle\s*=\s*")([^"]*)(")/, (m2, p, s, q) => p + s.replace(/((?:^|;)\s*background(?:-color)?\s*:\s*)([^;]+)/i, (m3, p3) => p3 + (bgE === 'none' ? 'transparent' : bgE)) + q) + '>');
    }
    const bgCol = bgE || (pe.bg.fill ? this.peHex(pe.bg.fill) || pe.bg.fill : '#FFFFFF');
    const needBg = bgCol !== 'none' && ((!!bgE && !(pe.bg.kind === 'rect' && pe.bg.full)) || top > 0 || bot > 0);
    const m0 = xml.match(/^([\s\S]*?<svg\b[^>]*>)([\s\S]*)(<\/svg>\s*)$/); if (!m0) return { xml, w: W, h: H };
    let open = m0[1], body = m0[2]; const close = m0[3];
    // the picture's own <title> and <desc> stay first (they name it for screen readers)
    let lead = (body.match(/^\s*(?:<title>[\s\S]*?<\/title>\s*)?(?:<desc\s*\/>|<desc>[\s\S]*?<\/desc>)?/) || [''])[0]; body = body.slice(lead.length);
    const H2 = +(H + top + bot).toFixed(2), fam0 = (fam || pe.font || "'Hanken Grotesk', Arial, Helvetica, sans-serif").replace(/"/g, "'");
    const mk = (role, x, y, s, fs, fw, fill) => '<text x="' + +x.toFixed(1) + '" y="' + +y.toFixed(1) + '" font-family="' + fam0 + '" font-size="' + fs + '"' + (fw ? ' font-weight="' + fw + '"' : '') + ' fill="' + fill + '" data-pe="' + role + '"' + (fam ? ' data-pef="1"' : '') + '>' + this.peEsc(s) + '</text>';
    let head = '', tail = '';
    if (needBg) head = '<rect x="' + pe.x0 + '" y="' + pe.y0 + '" width="' + W + '" height="' + H2 + '" fill="' + bgCol + '" data-pe="bg"/>';
    if (top) body = '<g transform="translate(0 ' + top + ')">' + body + '</g>';
    if (addT) tail += mk('title', pe.x0 + pad, pe.y0 + tf * 1.3, val('title'), tf, '700', '#1A1711');
    if (addS) tail += mk('subtitle', addT ? pe.x0 + pad : t0.px, (addT ? pe.y0 + tf * 1.3 : t0.py) + sf * 1.45, val('subtitle'), sf, '', '#5D5648');
    if (addN) tail += mk('note', pe.x0 + pad, pe.y0 + H + top + nf * 1.35, val('note'), nf, '', '#6B6455');
    if (H2 !== H) {
      open = open.replace(/(\sviewBox\s*=\s*")([^"]*)(")/, (m, p, v, q) => p + [pe.x0, pe.y0, W, H2].join(' ') + q);
      const ha = this.peA(open, 'height'); if (ha && /^\s*[\d.]+\s*(px)?\s*$/.test(ha)) open = open.replace(/<svg\b([^>]*)>/, (m, a) => '<svg' + this.peSetA(a, 'height', +(parseFloat(ha) * H2 / H).toFixed(2)) + '>');
    }
    if (fam) open = open.replace(/<svg\b([^>]*)>/, (m, a) => '<svg' + this.peSetA(a, 'font-family', fam) + '>');
    const nt = val('title');
    if (nt && nt !== (t0 ? t0.s : '')) { open = open.replace(/(\saria-label\s*=\s*")([^"]*)(")/, (m, p, v, q) => p + this.peEsc(nt).replace(/"/g, '&quot;') + q); lead = lead.replace(/<title>[\s\S]*?<\/title>/, '<title>' + this.peEsc(nt) + '</title>'); }
    return { xml: open + lead + head + body + tail + close, w: W, h: H2 };
  }
  pePar(p) {
    const c = this._peCache || (this._peCache = new WeakMap()), src = (p && (p.xml0 || p.xml)) || ''; let v = c.get(p);
    if (!v || v.src !== src) { v = { src, pe: this.peParse(src) }; c.set(p, v); }
    return v.pe;
  }
  // one change: a field ('text.title', 'lab.<word>', 'col.<colour>', 'pal', 'bg', 'font', 'scale', 'size') and its value;
  // merge = true while typing or dragging, so a whole word or one drag is one step of Undo
  peSet(p, field, v, merge) {
    if (!p) return;
    if (!p.xml0) p.xml0 = p.xml;
    const pe = this.pePar(p), cl = o => JSON.parse(JSON.stringify(o || {}));
    if (!merge || p.edLast !== field) { (p.edU || (p.edU = [])).push(cl(p.ed)); if (p.edU.length > 80) p.edU.shift(); }
    p.edLast = merge ? field : '';
    const ed = cl(p.ed), dot = field.indexOf('.'), g = dot < 0 ? field : field.slice(0, dot), key = dot < 0 ? '' : field.slice(dot + 1);
    if (g === 'text' || g === 'lab' || g === 'col') { (ed[g] || (ed[g] = {}))[key] = v; if (g === 'col') delete ed.pal; }
    else if (g === 'pal') { delete ed.col; delete ed.pal; if (v) { const cs = this.pePalette(v, pe.colors.length); ed.col = {}; pe.colors.forEach((e, j) => { ed.col[e.c] = cs[j]; }); if (v === 'grey') (pe.tcolors || []).forEach(c => { ed.col[c] = '#333333'; }); ed.pal = v; } }
    else ed[g] = v;
    p.ed = this.peClean(ed, pe); p.edV = (p.edV | 0) + 1;
    // a very large plot (thousands of points) is redrawn once typing pauses, so the letters keep up
    clearTimeout(this._peT);
    if (merge && (p.xml0 || '').length > 400000) { this.setState(st => ({ peRev: (st.peRev | 0) + 1 })); this._peT = setTimeout(() => this.peRedo(p), 160); }
    else this.peRedo(p);
  }
  peRedo(p) {
    const r = this.peApply(p.xml0 || p.xml, p.ed, this.pePar(p));
    p.xml = r.xml; p.w = r.w; p.h = r.h; p.thumb = this.plotThumb(p.xml);
    this.setState(st => ({ peRev: (st.peRev | 0) + 1 }));
  }
  peUndo(p) { if (!p || !p.edU || !p.edU.length) return; clearTimeout(this._peT); p.ed = p.edU.pop(); p.edLast = ''; p.edV = (p.edV | 0) + 1; this.peRedo(p); }
  peReset(p) { if (!p || !this.peEdited(p)) return; clearTimeout(this._peT); (p.edU || (p.edU = [])).push(JSON.parse(JSON.stringify(p.ed || {}))); p.ed = {}; p.edLast = ''; p.edV = (p.edV | 0) + 1; this.peRedo(p); }
  // what changed, in the order the code writes it
  peChanges(pe, ed, h) {
    ed = ed || {}; const txt = ed.text || {}, orig = r => (pe.roles[r].length ? pe.texts[pe.roles[r][0]].s : '');
    const text = ['title', 'subtitle', 'xtitle', 'ytitle', 'note'].filter(r => txt[r] != null && String(txt[r]).trim() !== orig(r)).map(r => ({ role: r, from: orig(r), to: String(txt[r]).trim(), found: pe.roles[r].length > 0 }));
    const lab = Object.keys(ed.lab || {}).filter(f => String(ed.lab[f]).trim() !== f).map(f => ({ from: f, to: String(ed.lab[f]).trim() }));
    const col = pe.colors.map((e, i) => ({ k: i + 1, from: e.c, to: this.peHex((ed.col || {})[e.c]), kinds: e.kinds })).filter(c => c.to && c.to !== c.from);
    const bg = ed.bg ? (ed.bg === 'none' ? 'none' : this.peHex(ed.bg)) : '', scale = +ed.scale > 0 && +ed.scale !== 1 ? +(+ed.scale).toFixed(2) : 0;
    const hh = h || pe.H, size = +ed.size > 0 ? { w: +ed.size, h: +(ed.size * hh / pe.W).toFixed(2), px: Math.round(ed.size * 300) } : null;
    return { text, lab, col, bg, font: ed.font && this.peFonts()[ed.font] ? ed.font : '', scale, size, pal: ed.pal || '' };
  }
  peFile(p) { return String((p && p.name) || 'plot').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'plot'; }
  // the command that made a plot, in Stata or R, with its edits written in (the Plots pane, Zoom, pins and downloads)
  plotCmdOf(p, dl) {
    if (!p) return ''; dl = dl || (this.state.dialect === 'r' ? 'r' : 'stata');
    const base = String((dl === 'r' ? (p.cmdR != null ? p.cmdR : p.cmd) : (p.cmdS != null ? p.cmdS : p.cmd)) || '');
    if (!p.xml0 || !this.peEdited(p)) return base;
    try { const pe = this.pePar(p); return dl === 'r' ? this.peR(base, p, pe, p.ed) : this.peStata(base, p, pe, p.ed); } catch (e) { return base; }
  }
  // Stata: the edits become options of the graph command (title(), xtitle(), colours as "r g b", graphregion(),
  // scale(), xsize()/ysize()), with graph set window fontface before it and graph export after it
  peStata(base, p, pe, ed) {
    const T = this.peChanges(pe, ed, p.h), F = this.peFonts(), q = s => (/"/.test(s) ? '`"' + s + '"\'' : '"' + s + '"');
    const rgb = hx => '"' + [1, 3, 5].map(i => parseInt(hx.slice(i, i + 2), 16)).join(' ') + '"';
    const L = base ? base.split('\n') : [];
    const isG = l => !/^\s*(\*|\/\/)/.test(l) && /^\s*(graph\s+\w+|gr\s+\w+|twoway|tw|histogram|hist|kdensity|scatter|line|connected|area|rvfplot|rvpplot|avplots?|lvr2plot|cprplot|acprplot|marginsplot|sts\s+graph|stcurve|qnorm|pnorm|lowess|coefplot|vioplot|hexplot|heatplot|spmap|xtline|tsline|dotplot|spikeplot|binscatter)\b/.test(l);
    let gi = -1; L.forEach((l, i) => { if (isG(l)) gi = i; });
    const opts = T.text.map(t => t.role + '(' + q(t.to) + ')'), notes = [];
    let line = gi >= 0 ? L[gi] : '';
    // the colour of the points (circles) is the one mcolor() sets for scatter-like commands
    if (T.col.length) { const r = this.peStataCol(line, T.col, rgb, (pe.colors.findIndex(e => e.kinds.includes('points')) + 1) || 1); line = r.line; opts.push(...r.opts); notes.push(...r.notes); }
    if (T.bg) { const c = T.bg === 'none' ? 'none' : rgb(T.bg); opts.push('graphregion(color(' + c + ')) plotregion(color(' + c + '))'); }
    if (T.scale) opts.push('scale(' + T.scale + ')');
    if (T.size) opts.push('xsize(' + T.size.w + ') ysize(' + T.size.h + ')');
    for (const l of T.lab) notes.push('* on the plot, ' + q(l.from) + ' reads ' + q(l.to) + ': in Stata, change its value label (label define …, modify) or use relabel()');
    const pre = T.font ? ['graph set window fontface ' + q(F[T.font].stata)] : [], post = T.size ? ['graph export ' + q(this.peFile(p) + '.png') + ', width(' + T.size.px + ') replace'] : [];
    if (gi < 0) {
      const all = [];
      if (opts.length) all.push('* the Plots pane edits, as options of the Stata graph command that draws this plot:', '*   ' + opts.join(' '));
      if (pre.length) all.push('* ' + pre[0]);
      return L.concat(all, notes).join('\n');
    }
    L[gi] = this.peStataMerge(line, opts, ['title', 'subtitle', 'xtitle', 'ytitle', 'note', 'scale', 'xsize', 'ysize', 'graphregion', 'plotregion']);
    return L.slice(0, gi).concat(pre, [L[gi]], post, notes, L.slice(gi + 1)).join('\n');
  }
  // the top-level comma of a Stata command (outside quotes and parentheses), or -1
  peStataComma(line) { let d = 0, inq = false; for (let i = 0; i < line.length; i++) { const ch = line[i]; if (ch === '"') inq = !inq; if (inq) continue; if (ch === '(') d++; else if (ch === ')') d--; else if (ch === ',' && d === 0) return i; } return -1; }
  // add options to a Stata command; the options the edits replace (title() and the like) are taken out first
  peStataMerge(line, opts, drop) {
    let cm = ''; const ci = line.search(/\s+\/\/\s/); if (ci >= 0) { cm = line.slice(ci); line = line.slice(0, ci); }
    const c = this.peStataComma(line), head = (c >= 0 ? line.slice(0, c) : line).replace(/\s+$/, '');
    let tail = c >= 0 ? line.slice(c + 1) : '';
    const names = new Set(opts.map(o => o.match(/^(\w+)\(/)).filter(Boolean).map(m => m[1]).filter(n => drop.includes(n)));
    if (names.size) {
      // option by option (an option's parentheses are read whole, so note() inside by(…, note("")) stays)
      let out = '', i = 0, inq = false;
      while (i < tail.length) {
        const m = inq ? null : tail.slice(i).match(/^(\s*)(\w+)\(/);
        if (m) {
          let d = 0, j = i + m[0].length - 1, q2 = false; for (; j < tail.length; j++) { const ch = tail[j]; if (ch === '"') q2 = !q2; if (q2) continue; if (ch === '(') d++; else if (ch === ')') { d--; if (d === 0) break; } }
          if (!names.has(m[2])) out += tail.slice(i, j + 1); i = j + 1; continue;
        }
        if (tail[i] === '"') inq = !inq; out += tail[i]; i++;
      }
      tail = out.replace(/\s{2,}/g, ' ');
    }
    const all = [tail.trim()].concat(opts).filter(Boolean).join(' ');
    return head + (all ? ', ' + all : '') + cm;
  }
  // colours: per command, the option that colours its k-th series
  peStataCol(line, cols, rgb, ptK) {
    ptK = ptK || 1;
    const t = line.trim(), w = (t.match(/^(\w+)(?:\s+(\w+))?(?:\s+(\w+))?/) || []).slice(1).map(x => x || ''), notes = [], opts = []; let kind = /^(graph|gr)$/.test(w[0]) ? w[1] : w[0];
    if (kind === 'tw') kind = 'twoway';
    const lineish = /^(line|connected|tsline|lfit|qfit|lowess|function|kdensity|rspike|rcap|pcspike|spike|rline|lpoly|mspline|fpfit)$/, areaish = /^(area|rarea|bar|rbar|histogram|lfitci|qfitci)$/;
    const twOpt = (pt, c) => (pt === 'scatter' ? 'mcolor(' + c + ')' : lineish.test(pt) ? 'lcolor(' + c + ')' : areaish.test(pt) ? 'color(' + c + ')' : 'color(' + c + ')');
    const each = f => { for (const c of cols) { const o = f(c); if (o) opts.push(o); else notes.push('* colour ' + c.k + ' on the plot: ' + rgb(c.to) + ' (it was ' + rgb(c.from) + ')'); } };
    if (kind === 'bar' || kind === 'hbar') each(c => 'bar(' + c.k + ', color(' + rgb(c.to) + '))');
    else if (kind === 'dot') each(c => 'marker(' + c.k + ', mcolor(' + rgb(c.to) + '))');
    else if (kind === 'box' || kind === 'hbox') each(c => 'box(' + c.k + ', color(' + rgb(c.to) + ')) marker(' + c.k + ', mcolor(' + rgb(c.to) + '))');
    else if (kind === 'pie') each(c => 'pie(' + c.k + ', color(' + rgb(c.to) + '))');
    else if (kind === 'matrix' || /^(rvfplot|rvpplot|lvr2plot|avplot|avplots|cprplot|acprplot|qnorm|pnorm|scatter)$/.test(kind)) each(c => (c.k === ptK ? 'mcolor(' + rgb(c.to) + ')' : ''));
    else if (kind === 'histogram' || kind === 'hist' || kind === 'area') each(c => (c.k === 1 ? 'color(' + rgb(c.to) + ')' : ''));
    else if (kind === 'kdensity' || kind === 'line' || kind === 'connected' || kind === 'tsline' || kind === 'lowess') each(c => (c.k === 1 ? 'lcolor(' + rgb(c.to) + ')' : ''));
    else if (kind === 'marginsplot') each(c => 'plot' + c.k + 'opts(mcolor(' + rgb(c.to) + ') lcolor(' + rgb(c.to) + ')) ci' + c.k + 'opts(lcolor(' + rgb(c.to) + '))');
    else if (kind === 'sts' || kind === 'xtline') each(c => 'plot' + c.k + 'opts(lcolor(' + rgb(c.to) + '))');
    else if (kind === 'twoway') {
      // twoway (scatter y x) (lfit y x): the k-th plot in parentheses gets its colour inside its own options
      const c0 = this.peStataComma(line), groups = []; let d = 0, st = -1, inq = false;
      for (let i = 0; i < (c0 >= 0 ? c0 : line.length); i++) { const ch = line[i]; if (ch === '"') inq = !inq; if (inq) continue; if (ch === '(') { if (d === 0) st = i; d++; } else if (ch === ')') { d--; if (d === 0 && st >= 0) { groups.push([st, i]); st = -1; } } }
      if (groups.length) {
        const byK = {}; for (const c of cols) byK[c.k] = c;
        for (let gk = groups.length; gk >= 1; gk--) {
          const c = byK[gk]; if (!c) continue; const [s, e] = groups[gk - 1], inner = line.slice(s + 1, e), pt = (inner.trim().split(/\s+/)[0] || '');
          const o = twOpt(pt, rgb(c.to)); line = line.slice(0, s + 1) + (this.peStataComma(inner) >= 0 ? inner.replace(/\s*$/, '') + ' ' + o : inner.replace(/\s*$/, '') + ', ' + o) + line.slice(e);
        }
        for (const c of cols) if (c.k > groups.length) notes.push('* colour ' + c.k + ' on the plot: ' + rgb(c.to) + ' (it was ' + rgb(c.from) + ')');
      } else { const pt = w[0] === 'graph' || w[0] === 'gr' ? w[2] : w[1]; each(c => (c.k === 1 ? twOpt(pt || '', rgb(c.to)) : '')); }
    } else each(() => '');
    return { line, opts, notes };
  }
  // R: ggplot2 code gets labs(), theme() and the colours (its own colour codes change, or a manual scale or the
  // geom's colour is added); base graphics get main =, xlab =, col = … and par(); ggsave() or png() for the size
  peR(base, p, pe, ed) {
    const T = this.peChanges(pe, ed, p.h), F = this.peFonts(), s = v => JSON.stringify(String(v)), L = base ? base.split('\n') : [];
    const newCol = e => this.peHex((ed.col || {})[e.c]) || e.c, notes = T.lab.map(l => '# on the plot, ' + s(l.from) + ' reads ' + s(l.to) + ' (rename that level of the factor, or use the scale\'s labels =)');
    let gi = -1; L.forEach((l, i) => { if (!/^\s*#/.test(l) && /\bggplot\s*\(/.test(l)) gi = i; });
    const LABS = { title: 'title', subtitle: 'subtitle', xtitle: 'x', ytitle: 'y', note: 'caption' };
    const ggAdds = cols => {
      const adds = []; if (T.text.length) adds.push('labs(' + T.text.map(t => LABS[t.role] + ' = ' + (t.to ? s(t.to) : 'NULL')).join(', ') + ')');
      if (cols) adds.push(...cols);
      const th = []; if (T.font || T.scale) th.push('text = element_text(' + [T.font ? 'family = ' + s(F[T.font].r) : '', T.scale ? 'size = ' + +(11 * T.scale).toFixed(1) : ''].filter(Boolean).join(', ') + ')');
      if (T.bg) th.push('plot.background = element_rect(fill = ' + s(T.bg === 'none' ? 'transparent' : T.bg) + ', colour = NA)');
      if (th.length) adds.push('theme(' + th.join(', ') + ')');
      return adds;
    };
    if (gi >= 0) {
      // a ggplot that goes on over several lines (each ending in +) is one expression: the edits go after its last line
      let ge = gi; while (ge < L.length - 1 && /\+\s*$/.test(L[ge])) ge++;
      let line = L.slice(gi, ge + 1).join('\n'); const unm = [], scales = [];
      for (const c of T.col) { const re = new RegExp(c.from, 'ig'); if (re.test(line)) line = line.replace(new RegExp(c.from, 'ig'), c.to); else unm.push(c); }
      if (unm.length) {
        const aes = (line.match(/aes\(([^)]*)\)/) || [])[1] || '', mf = /\bfill\s*=/.test(aes), mc = /\bcolou?r\s*=/.test(aes);
        if (mf || mc) { const vals = 'values = c(' + pe.colors.map(e => s(newCol(e))).join(', ') + ')'; if (mf) scales.push('scale_fill_manual(' + vals + ')'); if (mc) scales.push('scale_colour_manual(' + vals + ')'); }
        else {
          // the colour goes into the geom that draws it; boxes or bars with a colour each get them all, in order
          let gk = 0; const done = new Set();
          line = line.replace(/\bgeom_(\w+)\((\s*\))?/g, (m, g, empty) => {
            gk++; const fillish = /^(histogram|bar|col|boxplot|violin|area|ribbon|sf|hex|tile|rect|polygon|dotplot)$/.test(g);
            if (gk === 1 && pe.colors.length > 1 && /^(boxplot|violin|bar|col)$/.test(g)) { pe.colors.forEach((e, j) => done.add(j + 1)); return 'geom_' + g + '(fill = c(' + pe.colors.map(e => s(newCol(e))).join(', ') + ')' + (empty ? ')' : ', '); }
            const c = unm.find(u => u.k === gk); if (!c) return m; done.add(c.k); return 'geom_' + g + '(' + (fillish ? 'fill = ' : 'colour = ') + s(c.to) + (empty ? ')' : ', '); });
          unm.filter(u => !done.has(u.k)).forEach(u => notes.push('# colour ' + u.k + ' on the plot: ' + s(u.to) + ' (it was ' + s(u.from) + ')'));
        }
      }
      const adds = ggAdds(scales);
      if (adds.length) line = line.replace(/\s*$/, '') + ' +\n  ' + adds.join(' +\n  ');
      const post = T.size ? ['ggsave(' + s(this.peFile(p) + '.png') + ', width = ' + T.size.w + ', height = ' + T.size.h + ', units = "in", dpi = 300)'] : [];
      return L.slice(0, gi).concat([line], post, notes, L.slice(ge + 1)).join('\n');
    }
    let bi = -1; L.forEach((l, i) => { if (/^\s*(hist|boxplot|plot|barplot|pie|pairs|matplot|dotchart|stripchart|curve|mosaicplot)\s*\(/.test(l)) bi = i; });
    if (bi >= 0) {
      let line = L[bi]; const args = [], ARG = { title: 'main', subtitle: 'sub', xtitle: 'xlab', ytitle: 'ylab' };
      for (const t of T.text) if (ARG[t.role]) args.push(ARG[t.role] + ' = ' + s(t.to));
      if (T.col.length) { const fn = (line.trim().match(/^(\w+)/) || [])[1], cs = pe.colors.map(newCol); args.push('col = ' + (cs.length === 1 || (fn === 'plot' && !/survfit|density/.test(line)) ? s(cs[0]) : 'c(' + cs.map(s).join(', ') + ')')); }
      if (args.length) { const o = line.indexOf('('); let d = 0, j = o; for (; j < line.length; j++) { if (line[j] === '(') d++; else if (line[j] === ')') { d--; if (d === 0) break; } } if (j < line.length) { const inner = line.slice(o + 1, j); line = line.slice(0, j) + (inner.trim() ? ', ' : '') + args.join(', ') + line.slice(j); } }
      const par = []; if (T.font) par.push('family = ' + s(F[T.font].r)); if (T.scale) par.push('cex = ' + T.scale); if (T.bg) par.push('bg = ' + s(T.bg === 'none' ? 'transparent' : T.bg));
      const pre = [], post = [];
      if (T.size) pre.push('png(' + s(this.peFile(p) + '.png') + ', width = ' + T.size.w + ', height = ' + T.size.h + ', units = "in", res = 300)');
      if (par.length) pre.push('op <- par(' + par.join(', ') + ')');
      const nt = T.text.find(t => t.role === 'note'); if (nt && nt.to) post.push('mtext(' + s(nt.to) + ', side = 1, line = 4, adj = 0, cex = 0.8)');
      if (par.length) post.push('par(op)'); if (T.size) post.push('dev.off()');
      return L.slice(0, bi).concat(pre, [line], post, notes, L.slice(bi + 1)).join('\n');
    }
    const cols = T.col.length ? ['scale_colour_manual(values = c(' + pe.colors.map(e => s(newCol(e))).join(', ') + '))'] : null, adds = ggAdds(cols), all = [];
    if (adds.length) all.push('# the Plots pane edits, written for a ggplot2 plot p:', '# p + ' + adds.join(' + '));
    if (T.size) all.push('# ggsave(' + s(this.peFile(p) + '.png') + ', width = ' + T.size.w + ', height = ' + T.size.h + ', units = "in", dpi = 300)');
    return L.concat(all, notes).join('\n');
  }
  // downloads: the size chosen in the editor (PNG at 300 dpi; the SVG's width and height in inches)
  plotPngScale(p) { const z = p && p.ed && +p.ed.size; return z > 0 && p.w > 0 ? Math.min(10, z * 300 / p.w) : 2; }
  plotSvgOut(p) {
    const t = p.ed && p.ed.text && String(p.ed.text.title || '').trim();   // the file is named by an edited title
    let x = this.svgExport(p.xml, t || p.title) || p.xml; const z = p.ed && +p.ed.size;
    if (z > 0 && p.w > 0) x = x.replace(/<svg\b([^>]*)>/, (m, a) => '<svg' + this.peSetA(this.peSetA(a, 'width', z + 'in'), 'height', +(z * p.h / p.w).toFixed(3) + 'in') + '>');
    return x;
  }
  peOpenFor(p) {
    if (!p) return;
    this.setState({ peOpen: p.id, peDial: this.state.dialect === 'r' ? 'r' : 'stata', plotZoom: 0, mfDl: false }, () => setTimeout(() => { const b = document.getElementById('pe-h'); if (b) b.focus(); }, 40));
  }
  peClose() { this.setState({ peOpen: '' }, () => setTimeout(() => { const b = document.querySelector('.mf-plot-editbtn'); if (b) b.focus(); }, 40)); }
  peCopy(t) {
    const no = () => this.flash('Could not copy: select the code and copy it');
    try { navigator.clipboard.writeText(String(t || '')).then(() => this.flash('Copied the code'), no); } catch (e) { no(); }
  }
  peKey(e) {
    const k = e.key, p = (this._plots || []).find(q => q.id === this.state.peOpen), tgt = e.target || {};
    if (k === 'Escape') { e.preventDefault(); this.peClose(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (k === 'z' || k === 'Z') && !(tgt.tagName === 'INPUT' && /^(text|search)$/.test(tgt.type || 'text')) && tgt.tagName !== 'TEXTAREA') { e.preventDefault(); this.peUndo(p); return; }
    if (k === 'Tab') {
      const f = [...e.currentTarget.querySelectorAll('button, input, summary, pre[tabindex]')].filter(b => !b.disabled && b.offsetParent !== null); if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
    }
  }
  // the Edit plot dialog: the plot (live) and its code on the left, the controls on the right (one column on a phone)
  peDialog() {
    const S = this.state, p = S.peOpen ? (this._plots || []).find(q => q.id === S.peOpen) : null; if (!p) return null;
    const h = React.createElement, pe = this.pePar(p), ed = p.ed || {}, F = this.peFonts(), k = +ed.scale > 0 ? +ed.scale : 1;
    const orig = r => (pe.roles[r].length ? pe.texts[pe.roles[r][0]].s : ''), tv = r => (ed.text && ed.text[r] != null ? ed.text[r] : orig(r));
    const set = (f, v, m) => this.peSet(p, f, v, m);
    const btn = (on, click, extra, ...kids) => h('button', Object.assign({ type: 'button', className: 'mf-btn mf-btn-sm', 'aria-pressed': on ? 'true' : 'false', onClick: click }, extra || {}), ...kids);
    const group = (label, kids) => h('div', { className: 'pe-group', role: 'group', 'aria-label': label }, kids);
    const sec = (key, title, ...kids) => h('section', { className: 'pe-sec', 'aria-labelledby': 'pe-s-' + key }, h('h3', { className: 'pe-sec-h', id: 'pe-s-' + key }, title), ...kids);
    const sw = cs => h('span', { className: 'pe-sw', 'aria-hidden': 'true' }, cs.slice(0, 5).map((c, j) => h('i', { key: j, style: { background: c } })));
    const hasT = pe.roles.title.length > 0 || !!(ed.text && String(ed.text.title || '').trim());
    const ROLES = [['title', 'Title'], ['subtitle', 'Subtitle'], ['xtitle', 'X-axis title'], ['ytitle', 'Y-axis title'], ['note', 'Note']].filter(([r]) => pe.roles[r].length || r === 'title' || r === 'note' || (r === 'subtitle' && hasT));
    const rows = ROLES.map(([r, l]) => h('div', { className: 'pe-row', key: r }, h('label', { htmlFor: 'pe-t-' + r }, l),
      h('input', { id: 'pe-t-' + r, type: 'text', className: 'pe-in', value: tv(r), placeholder: pe.roles[r].length ? 'Empty: not shown' : 'None yet: type one to add it', onChange: e => set('text.' + r, e.target.value, true) })));
    const labs = pe.labels.length ? h('details', { className: 'pe-labs' }, h('summary', null, 'Other labels (' + pe.labels.length + ')'),
      pe.labels.map((L, j) => h('div', { className: 'pe-row', key: 'l' + j }, h('label', { htmlFor: 'pe-l-' + j, title: L.s }, L.s.length > 26 ? L.s.slice(0, 25) + '…' : L.s),
        h('input', { id: 'pe-l-' + j, type: 'text', className: 'pe-in', value: ed.lab && ed.lab[L.s] != null ? ed.lab[L.s] : L.s, placeholder: 'Empty: not shown', onChange: e => set('lab.' + L.s, e.target.value, true) })))) : null;
    const nC = pe.colors.length, pal = ed.pal || '', scale = this.peScale(p, pe);
    const palBtns = scale ? h('p', { className: 'pe-hint' }, 'These colours show a scale of values. Change them one by one here, or choose the scale’s colours on the plot’s page (↩ Go to source).') : group('Palette', [['', 'Original'], ['okabe', 'Colour-blind safe'], ['viridis', 'Viridis'], ['grey', 'Greys (print)']].map(([id, l]) =>
      btn(id ? pal === id : !ed.col, () => set('pal', id, false), { key: id || 'o', title: id === 'okabe' ? 'Okabe and Ito\'s colours: told apart by readers with every common kind of colour blindness' : id === 'grey' ? 'Shades of grey, for print in black and white' : undefined }, sw(id ? this.pePalette(id, Math.max(nC, 2)) : pe.colors.map(e => e.c)), l)));
    const colRows = pe.colors.map((e, j) => { const cur = (ed.col && ed.col[e.c]) || e.c, what = e.kinds.filter(x => x !== 'labels').join(', ');
      return h('div', { className: 'pe-row pe-colrow', key: e.c }, h('label', { htmlFor: 'pe-c-' + j }, 'Colour ' + (j + 1) + (what ? ' · ' + what : '')),
        h('input', { id: 'pe-c-' + j, type: 'color', value: cur.toLowerCase(), onChange: ev => set('col.' + e.c, ev.target.value, true) }),
        h('input', { key: 'hx' + cur, type: 'text', className: 'pe-in pe-hex', defaultValue: cur, maxLength: 7, spellCheck: false, 'aria-label': 'Colour ' + (j + 1) + ' as a hex code such as #0072B2',
          onKeyDown: ev => { if (ev.key === 'Enter') { ev.preventDefault(); ev.currentTarget.blur(); } }, onBlur: ev => { const v = this.peHex(ev.target.value); if (v && v !== cur.toUpperCase()) set('col.' + e.c, v, false); else ev.target.value = cur; } })); });
    const bgBtns = group('Background', [['', 'Original'], ['#FFFFFF', 'White'], ['#F2F2F2', 'Light grey'], ['#FBF7EE', 'Cream'], ['none', 'None']].map(([v, l]) =>
      btn((ed.bg || '') === v, () => set('bg', v, false), { key: v || 'o', title: v === 'none' ? 'No background: see-through in the SVG (a PNG stays white)' : undefined }, l))
      .concat([h('label', { key: 'bgc', className: 'pe-inline' }, 'Other', h('input', { type: 'color', value: (ed.bg && ed.bg !== 'none' ? ed.bg : '#FFFFFF').toLowerCase(), 'aria-label': 'Another background colour', onChange: ev => set('bg', ev.target.value, true) }))]));
    const fontBtns = group('Font', [['', 'Original']].concat(Object.keys(F).map(f => [f, F[f].label])).map(([v, l]) => btn((ed.font || '') === v, () => set('font', v, false), { key: v || 'o', style: v ? { fontFamily: F[v].css } : undefined }, l)));
    const pct = Math.round(k * 100);
    const sizeRow = h('div', { className: 'pe-row' }, h('label', { htmlFor: 'pe-scale' }, 'Text size'),
      h('input', { id: 'pe-scale', type: 'range', min: 80, max: 150, step: 5, value: pct, 'aria-valuetext': pct + '%', onChange: ev => set('scale', +ev.target.value / 100, true) }), h('output', { htmlFor: 'pe-scale', className: 'pe-out' }, pct + '%'));
    const z = +ed.size || 0, zBtns = group('Size for downloads', [[0, 'As shown'], [3.5, '3.5 in'], [5, '5 in'], [6.5, '6.5 in'], [10, '10 in']].map(([v, l]) => btn(z === v, () => set('size', v, false), { key: 'z' + v }, l)));
    const zNote = h('p', { className: 'pe-hint' }, z > 0 ? 'Downloads: PNG ' + Math.round(z * 300) + ' × ' + Math.round(z * 300 * p.h / p.w) + ' pixels (300 dpi); SVG ' + z + ' × ' + +(z * p.h / p.w).toFixed(2) + ' in.' : 'One column of a journal page is about 3.5 in wide; a full page about 6.5 in; a slide about 10 in.');
    const dl = S.peDial === 'r' ? 'r' : 'stata', code = this.plotCmdOf(p, dl);
    const codeEl = h('div', { className: 'pe-code' }, h('div', { className: 'pe-codebar' }, h('h3', { className: 'pe-sec-h', id: 'pe-code-h' }, 'Code with these edits'),
      group('Language', [btn(dl === 'stata', () => this.setState({ peDial: 'stata' }), { key: 's' }, 'Stata'), btn(dl === 'r', () => this.setState({ peDial: 'r' }), { key: 'r' }, 'R')]),
      h('button', { type: 'button', className: 'mf-btn mf-btn-sm', onClick: () => this.peCopy(code) }, 'Copy')),
      h('pre', { className: 'pe-pre', tabIndex: 0, 'aria-labelledby': 'pe-code-h' }, code || '(no command made this plot)'));
    const canU = !!(p.edU && p.edU.length), edited = this.peEdited(p);
    return h('div', { className: 'mf-zoom pe-wrap', onClick: e => { if (e.target === e.currentTarget) this.peClose(); } },
      h('div', { className: 'mf-zoom-box pe-box', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pe-h', onKeyDown: e => this.peKey(e) },
        h('div', { className: 'mf-zoom-bar' }, h('h2', { className: 'mf-zoom-title pe-title', id: 'pe-h', tabIndex: -1 }, 'Edit plot: ' + p.title),
          h('button', { type: 'button', className: 'mf-btn mf-btn-sm pe-undo', disabled: !canU, onClick: () => this.peUndo(p), title: 'Undo the last change (Ctrl+Z)' }, '↶ Undo'),
          h('button', { type: 'button', className: 'mf-btn mf-btn-sm pe-reset', disabled: !edited, onClick: () => this.peReset(p), title: 'Back to the plot as it was made (Undo brings the edits back)' }, 'Reset'),
          h('button', { type: 'button', className: 'mf-btn mf-btn-sm mf-btn-primary pe-done', onClick: () => this.peClose(), title: 'Close (Esc). The edits stay with this plot' }, '✓ Done')),
        h('div', { className: 'pe-main' },
          h('div', { className: 'pe-prev' }, h('div', { className: 'pe-preview', role: 'img', 'aria-label': 'Preview: ' + p.title, dangerouslySetInnerHTML: { __html: p.xml } })),
          h('div', { className: 'pe-ctl' },
            sec('text', 'Text', rows, labs),
            nC ? sec('col', 'Colours', palBtns, colRows) : null,
            sec('bg', 'Background', bgBtns),
            sec('font', 'Letters', fontBtns, sizeRow),
            sec('size', 'Size for downloads', zBtns, zNote)),
          codeEl)));
  }
  // GM26 plot editor end
