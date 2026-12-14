  // GM26 shell themes begin
  // build .140: Settings ▸ Theme. The designs are defined in src/themes/ (themes.mjs + skeleton.mjs, generated into
  // themes.css and picker.json by tools/themes/build-themes.mjs). This block lists them in Settings and writes
  // data-gm-theme on <html>; Original writes nothing, so the page looks exactly as before. A theme's typeface is used
  // only while Settings ▸ Font is the default (data-gm-tfont); a font chosen there always wins.
  gmThemeList() { return __THEME_PICKER__; }
  gmThemeOn(v) { const t = this.gmThemeList().find(x => x.id === ((v || {}).theme || 'original')); return !!t && t.id !== 'original'; }
  gmThemeApply(v, root) {
    const t = this.gmThemeList().find(x => x.id === (v.theme || 'original'));
    const id = t && t.id !== 'original' ? t.id : '';
    if (id) { if (root.getAttribute('data-gm-theme') !== id) root.setAttribute('data-gm-theme', id); } else root.removeAttribute('data-gm-theme');
    if (id && t.font && (v.font || 'sendero') === 'sendero') root.setAttribute('data-gm-tfont', ''); else root.removeAttribute('data-gm-tfont');
  }
  gmThemeVals(out, vw) {
    const L = this.gmThemeList(), cur = (L.find(x => x.id === (vw.theme || 'original')) || L[0]).id;
    const chips = p => 'background: linear-gradient(90deg, ' + p.map((c, i) => c + ' ' + (i * 20) + '% ' + ((i + 1) * 20) + '%').join(', ') + ');';
    // a theme has its own colours, so Theme and Palette are alternatives: a theme sets Palette back to Sendero, and a
    // palette (designed for the Original look, as Night and High contrast are) brings the Original look back
    const card = t => ({ name: t.name, tag: t.tag, pressed: String(cur === t.id), chips: chips(t.palette), click: () => this.setView(t.id === 'original' ? { theme: 'original' } : { theme: t.id, pal: 'sendero' }) });
    if (this._gmPalList && out.mfViewPal) out.mfViewPal = out.mfViewPal.map((b, i) => ({ ...b, pressed: cur === 'original' ? b.pressed : String(i === 0), click: () => this.setView({ pal: this._gmPalList[i][0], theme: 'original' }) }));
    out.mfThemeNote = cur === 'original' ? 'Results, tables and charts keep their colours in every theme. Palette recolours the Original look.' : 'Results, tables and charts keep their colours in every theme. Choosing a palette returns to the Original look.';
    out.mfThemeGroups = [['original', 'Default'], ['modern', 'Modern'], ['gm26', 'In GM26’s own colours']].map(([g, label]) => ({ label, items: L.filter(t => t.group === g).map(card) }));
    out.mfThemeNow = (L.find(t => t.id === cur) || L[0]).name;
  }
  // GM26 shell themes end
