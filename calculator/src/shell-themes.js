  // GM26 shell themes begin
  // build .140: Settings ▸ Themes. The designs are defined in src/themes/ (themes.mjs + skeleton.mjs, generated into
  // themes.css and picker.json by tools/themes/build-themes.mjs). This block lists them in Settings and writes
  // data-gm-theme on <html>; Original writes nothing, so the page looks exactly as before. A theme's typeface is used
  // only while Settings ▸ Display ▸ Font is the default (data-gm-tfont); a font chosen there always wins.
  // build .151: Settings is a menu under its button with four parts (Analysis, Display, Themes, Colour & comfort); the
  // old palettes are listed with the themes; eight themes for colour vision and light sensitivity; Chart colours.
  gmThemeList() { return __THEME_PICKER__; }
  gmThemeNow(v) { const L = this.gmThemeList(); return L.find(x => x.id === ((v || {}).theme || 'original')) || L[0]; }
  gmThemeOn(v) { return this.gmThemeNow(v).id !== 'original'; }
  gmThemeApply(v, root) {
    const t = this.gmThemeNow(v), id = t.id !== 'original' ? t.id : '';
    if (id) { if (root.getAttribute('data-gm-theme') !== id) root.setAttribute('data-gm-theme', id); } else root.removeAttribute('data-gm-theme');
    // Greyscale charts: the heat cells of the correlation matrix are buttons, turned grey by the stylesheet
    if (this.gmCharts(v) === 'gray') root.setAttribute('data-gm-charts', 'gray'); else root.removeAttribute('data-gm-charts');
    if (id && t.font && (v.font || 'sendero') === 'sendero') root.setAttribute('data-gm-tfont', ''); else root.removeAttribute('data-gm-tfont');
  }
  gmThemeVals(out, vw) {
    const S = this.state, L = this.gmThemeList(), now = this.gmThemeNow(vw), pals = (this._gmPalList || []).filter(p => p[0] !== 'sendero'), pal = now.id === 'original' ? (vw.pal || 'sendero') : 'sendero';
    const chips = p => 'background: linear-gradient(90deg, ' + p.map((c, i) => c + ' ' + (i * 20) + '% ' + ((i + 1) * 20) + '%').join(', ') + ');';
    const seg = (cur, list, click) => list.map(([k, l]) => ({ label: l, pressed: String(cur === k), click: () => click(k) }));
    // a theme has its own colours, so a theme and a palette are alternatives: choosing one takes the other away
    const card = t => ({ name: t.name, tag: t.tag, pressed: String(now.id === t.id && (t.id !== 'original' || pal === 'sendero')), chips: chips(t.palette), click: () => this.setView({ theme: t.id, pal: 'sendero' }) });
    const palCard = ([k, l]) => ({ name: l, tag: 'The Original look in other colours, results included.', pressed: String(pal === k), chips: chips(['FAF7F1', '194F39', 'EDF5F0', 'C4681E', '2B271E'].map(h => this.palColor(h, k))), click: () => this.setView({ theme: 'original', pal: k }) });
    const G = [['gm26', 'GM26 colours', L.filter(t => t.group === 'original' || t.group === 'gm26').map(card)], ['modern', 'Modern', L.filter(t => t.group === 'modern').map(card)], ['palettes', 'Original palettes', pals.map(palCard)]];
    const own = pal !== 'sendero' ? 'palettes' : now.group === 'modern' ? 'modern' : 'gm26', g = G.some(x => x[0] === S.mfSetGroup) ? S.mfSetGroup : own;
    out.mfThemeGroups = G.map(([id, label, items]) => ({ id, label, items }));
    out.mfThemeSeg = seg(g, G, k => this.setState({ mfSetGroup: k }));
    out.mfThemeCards = G.find(x => x[0] === g)[2];
    out.mfComfort = L.filter(t => t.group === 'comfort').map(card);
    out.mfThemeNow = pal !== 'sendero' ? (pals.find(p => p[0] === pal) || ['', 'Original'])[1] : now.name;
    out.mfThemeNote = pal !== 'sendero' ? 'On now: ' + out.mfThemeNow + '. A palette recolours the whole page; charts keep their colours.' : 'On now: ' + now.name + '. ' + now.tag;
    const ch = this.gmCharts(vw);
    out.mfChartSeg = seg(ch, [['standard', 'Standard'], ['safe', 'Colour-blind safe'], ['gray', 'Greyscale']], k => this.setView({ charts: k }));
    out.mfComfortNote = now.group === 'comfort' ? 'On now: ' + now.name + '. ' + now.tag : 'These change the program and the results. Chart colours change every chart, its downloads and the Plots pane.';
    // the four parts of the menu
    const T = [['analysis', 'Analysis'], ['display', 'Display'], ['themes', 'Themes'], ['comfort', 'Colour & comfort']], tab = T.some(t => t[0] === S.mfSetTab) ? S.mfSetTab : 'analysis';
    out.mfSetTabs = T.map(([k, l]) => ({ label: l, on: String(tab === k), click: () => this.setState({ mfSetTab: k, pk: null }) }));
    for (const [k] of T) out['mfSetIs_' + k] = tab === k;
    out.mfSettingsOpenStr = String(!!S.mfSettings);
  }
  // the menu opens under its button and stays inside the window (it slides left where there is no room)
  gmSetFit() {
    try {
      const m = document.querySelector('.mf-settings'); if (!m || !m.getClientRects().length) return;
      const z = parseFloat(document.documentElement.style.zoom) || 1;
      if (getComputedStyle(m).position === 'fixed') {
        // a narrow window: under the button, or higher where large text leaves no room; it scrolls when it is taller than the window
        m.style.left = ''; m.style.maxHeight = 'none'; const H = window.innerHeight, btn = m.parentElement.querySelector('button').getBoundingClientRect(), h = m.scrollHeight * z, top = Math.max(10, Math.min(btn.bottom + 4, H - 10 - h));
        m.style.top = Math.floor(top / z) + 'px'; m.style.maxHeight = Math.floor((H - 10 - top) / z) + 'px'; return;
      }
      m.style.top = ''; m.style.maxHeight = '';
      const w = m.parentElement.getBoundingClientRect(), r = m.getBoundingClientRect();
      const left = Math.min(0, Math.floor((document.documentElement.clientWidth - 12 - r.width - w.left) / z)) + 'px'; if (m.style.left !== left) m.style.left = left;
      const b = m.querySelector('.mf-set-scroll'); if (b) { const room = Math.max(180, Math.floor((window.innerHeight - b.getBoundingClientRect().top - 14) / z)) + 'px'; if (b.style.maxHeight !== room) b.style.maxHeight = room; }
    } catch (e) {}
  }
  // ---- Chart colours: standard, colour-blind safe (the Okabe–Ito set) or greyscale. Every chart on the page is
  // repainted after it is drawn, so its downloads and the Plots pane carry the same colours. A colour-vision theme
  // brings its own choice until one is made in Settings.
  gmCharts(v) { const c = (v || {}).charts; return c === 'standard' || c === 'safe' || c === 'gray' ? c : this.gmThemeNow(v).charts || 'standard'; }
  // the Charts page's palette when none was chosen for the chart
  gmCbPal() { return { safe: 'okabe', gray: 'gray' }[this.gmCharts(this.state.view || {})] || 'sendero'; }
  // a chart whose colours were chosen on its page (a palette, a colour for one group, a map's colour scheme) keeps them
  gmOwn(c, ...vars) { c = c || {}; const some = o => !!o && Object.keys(o).length > 0; return c.palette || (c.scheme && c.scheme !== 'chart') || some(c.colors) || vars.some(v => v && some(this.cbColorMap(v))) ? '' : undefined; }
  // one colour in the chosen set. The chart palette goes colour by colour; any other green (tints, shading, maps) turns
  // blue, and rust and orange stay, so a green–rust scale becomes a blue–rust one
  gmChartColor(mode, c, text) {
    const s = String(c).trim(); if (mode === 'standard' || !/^(#[0-9a-f]{3}([0-9a-f]{3})?$|rgba?\()/i.test(s)) return c;
    if (this.state.chartColor && s.toLowerCase() === String(this.state.chartColor).toLowerCase()) return c;   // the plot colour chosen on the page
    const key = mode + (text ? 't' : '') + s, M = this._gmCC || (this._gmCC = new Map()); if (M.has(key)) return M.get(key);
    let r, g, b, a = ''; const h = s[0] === '#' ? (s.length === 4 ? s.slice(1).replace(/./g, '$&$&') : s.slice(1)).toUpperCase() : null;
    if (h) [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); else { const q = s.match(/[\d.]+/g).map(Number); [r, g, b] = q; if (q.length > 3) a = q[3]; }
    const hex = [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase(), put = x => { const n = [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); return a === '' ? '#' + x : 'rgba(' + n.join(', ') + ', ' + a + ')'; };
    const SETS = {
      safe: { '2E7D58': '0072B2', E5912A: 'E69F00', CE7714: 'E69F00', '357F93': '56B4E9', B0572F: 'D55E00', '7E7563': '4D4D4D', '80B79B': '009E73', '5DA0B1': 'CC79A7', '7E57C2': 'CC79A7', C2185B: '8C7B00', '6B8E23': '009E73', '755786': 'CC79A7', '80470E': '8C7B00', '536159': '999999' },
      gray: { '2E7D58': '1F1F1F', E5912A: '9A9A9A', CE7714: '9A9A9A', '357F93': '5A5A5A', B0572F: 'BDBDBD', '7E7563': '7A7A7A', '80B79B': 'D6D6D6', '5DA0B1': '3D3D3D', '7E57C2': 'D6D6D6', C2185B: '3D3D3D', '6B8E23': '8A8A8A', '755786': 'D6D6D6', '80470E': '3D3D3D', '536159': '8A8A8A' }
    };
    // the safe set itself, and viridis / cividis steps, are left alone
    const SAFE = ['0072B2', 'E69F00', '56B4E9', 'D55E00', '009E73', 'CC79A7', 'F0E442', '8C7B00', '4D4D4D', '999999', '440154', '3B528B', '21918C', '5EC962', 'FDE725', '00224E', 'FEE838'];
    if (mode === 'safe' && SAFE.includes(hex)) { M.set(key, c); return c; }
    let out = c; const to = !(text && hex === '7E7563') && SETS[mode][hex];
    if (to) out = put(to);
    else if (mode === 'gray') { const L = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b).toString(16).padStart(2, '0').toUpperCase(); if (r !== g || g !== b) out = put(L + L + L); }
    else {
      const x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n, hue = d ? (x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0, sat = d / Math.max(1, x);
      // the same lightness with blue on top
      if (hue >= 75 && hue <= 178 && sat > 0.08) out = put([n, Math.round(n + d * 0.45), x].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase());
    }
    M.set(key, out); return out;
  }
  gmChartInk(svg, mode) {
    const T = [...svg.querySelectorAll('text')].filter(t => t.__gmInk || /^(#fff(fff)?|white)$/i.test(t.getAttribute('fill') || '')); if (!T.length) return;
    const n = (e, k) => parseFloat(e.getAttribute(k)) || 0, lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const R = [...svg.querySelectorAll('rect')].filter(r => /^#[0-9a-f]{6}$/i.test(r.getAttribute('fill') || '') && !/^#ffffff$/i.test(r.getAttribute('fill')));
    if (T.length * R.length > 4e5) return; for (const r of R) r.__gmG = r.closest('g[transform]');
    for (const t of T) {
      const white = t.__gmInk || t.getAttribute('fill'), g = t.closest('g[transform]'), x = n(t, 'x'), y = n(t, 'y') - 3; let on = null;
      for (const r of R) if (r.__gmG === g) { const a = n(r, 'x'), b = n(r, 'y'); if (x >= a && x <= a + n(r, 'width') && y >= b && y <= b + n(r, 'height')) on = r; }
      let dark = false;
      if (on && mode !== 'standard') { const h = on.getAttribute('fill'), o = parseFloat(on.getAttribute('fill-opacity') || on.getAttribute('opacity') || '1'); dark = 1.05 / (lum([1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) * o + 255 * (1 - o))) + 0.05) < 3; }
      const want = dark ? '#171717' : white; if (t.getAttribute('fill') !== want) t.setAttribute('fill', want); if (dark) t.__gmInk = white; else delete t.__gmInk;
    }
  }
  gmChartPass() {
    const mode = this.gmCharts(this.state.view || {}); if (mode === 'standard' && !this._gmChartOn) return;
    const set = (el, k, cur, put, text) => {
      if (!cur) return; const rec = el.__gm && el.__gm[k], orig = rec && rec[1] === cur ? rec[0] : cur, next = this.gmChartColor(mode, orig, text); if (next === cur) return;
      put(next); (el.__gm || (el.__gm = {}))[k] = [orig, k[0] === '-' ? el.style.getPropertyValue(k.slice(1)) : el.getAttribute(k)];
    };
    const css = (el, props, text) => { for (const k of props) set(el, '-' + k, el.style.getPropertyValue(k), v => el.style.setProperty(k, v), text); };
    try {
      for (const svg of document.querySelectorAll('.mf-main svg')) {
        const vb = svg.viewBox && svg.viewBox.baseVal; if (!vb || !(vb.width > 60) || svg.closest('button')) continue;
        const own = svg.hasAttribute('data-gm-own');
        if (!own) for (const el of svg.querySelectorAll('[fill],[stroke],[stop-color],[style]')) {
          const text = el.tagName === 'text' || el.tagName === 'tspan';
          for (const k of ['fill', 'stroke', 'stop-color']) if (el.hasAttribute(k)) set(el, k, el.getAttribute(k), v => el.setAttribute(k, v), text);
          if (el.style && el.style.length) css(el, ['fill', 'stroke', 'background-color'], text);
        }
      }
      // white labels sit on coloured bars and tiles: where the new colour is light, the label turns dark
      if (mode !== 'standard' || this._gmChartOn) for (const svg of document.querySelectorAll('.mf-main svg[viewBox]')) if (svg.viewBox.baseVal.width > 60 && !svg.closest('button') && !svg.hasAttribute('data-gm-own')) this.gmChartInk(svg, mode);
      // what belongs to a chart outside its drawing: colour keys, and the tinted cells of heat tables
      for (const el of document.querySelectorAll('.mf-main [class*="legend"] i[style], .mf-main [style*="rgba(46, 125, 88"], .mf-main [style*="rgba(176, 87, 47"]')) css(el, ['background-color'], false);
    } catch (e) {}
    this._gmChartOn = mode !== 'standard';
  }
  // GM26 shell themes end
