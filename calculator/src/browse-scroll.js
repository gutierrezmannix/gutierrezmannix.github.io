  // GM26 scrolling browser begin
  browseIndex() {
    // build .154: the rows in the order sort, gsort or bysort left, as list shows them (order: null = the file's own)
    const raw = this._raw, mask = this.conds().length ? this.mask() : null, order = this.exOrder ? this.exOrder() : null;
    const old = this._browseIndex;
    if (old && old.raw === raw && old.n === raw.n && old.mask === mask && old.order === order) return old;
    let rows = null;
    if (mask) {
      let count = 0; for (let i = 0; i < raw.n; i++) if (mask[i]) count++;
      rows = new Uint32Array(count);
      for (let i = 0, j = 0; i < raw.n; i++) { const r = order ? order[i] : i; if (mask[r]) rows[j++] = r; }
    } else if (order) rows = order;
    return this._browseIndex = { raw, n: raw.n, mask, order, rows, count: rows ? rows.length : raw.n, extra: mask ? 0 : 1 };
  }
  browseWindow(count, cols, top, left, height, width) {
    const rh = 28, hh = 30, cw = 96, nw = 60;
    const bodyH = Math.max(1, height - hh), logicalH = count * rh;
    // Browsers limit element height. Compress only the scrollbar for huge files.
    const physicalH = Math.min(logicalH, 8000000);
    const maxTop = Math.max(0, physicalH - bodyH), maxLogical = Math.max(0, logicalH - bodyH);
    top = Math.max(0, Math.min(top, maxTop));
    const logical = maxTop ? top * maxLogical / maxTop : 0;
    const first = Math.max(0, Math.floor(logical / rh) - 4);
    const end = Math.min(count, Math.ceil((logical + bodyH) / rh) + 4);
    const colFirst = Math.max(0, Math.floor(Math.max(0, left) / cw) - 2);
    const colEnd = Math.min(cols, Math.ceil((left + width - nw) / cw) + 2);
    return { rh, hh, cw, nw, first, end, colFirst: Math.min(colFirst, cols), colEnd,
      top, logical, maxTop, maxLogical, height: hh + physicalH, width: nw + cols * cw };
  }
  browseSaveDraft() {
    const d = this._browseDraft;
    this._browseDraft = null;
    // build .110: a value typed in the row after the last adds one observation, as in Stata's Data Editor
    if (d && this._raw === d.raw && d.r === d.raw.n && d.idx < d.raw.cols.length && String(d.value).trim() !== '' && String(d.value).trim() !== '.') { this.addRows(1); this.commitCell(d.r, d.idx, d.value); return; }
    if (d && this._raw === d.raw && d.r < d.raw.n && d.idx < d.raw.cols.length) {
      const col = d.raw.cols[d.idx], v = col.a[d.r], t = String(d.value).trim();
      const same = col.k === 'n' ? ((t === '' || t === '.') ? !Number.isFinite(v) : Number(t) === v) : String(v == null ? '' : v) === t;
      // build .119: a value the cell refuses (text in a numeric cell) is put back on screen, and the cursor stays there
      if (!same && this.commitCell(d.r, d.idx, d.value) === false) { try { const el = document.querySelector('input.mf-browse-cell[data-ck="' + d.ck + '"]'); if (el) { el.value = col.k === 'n' ? (Number.isFinite(v) ? this.numberText(v) : '') : String(v == null ? '' : v); el.select(); } } catch (e) {} return false; }
    }
  }
  browseAfterUpdate() {
    const el = this._browseEl;
    if (!el || this.state.tab !== 'browse' || this.state.browseMode === 'vars') return;
    // Fit the remaining window so the horizontal scrollbar stays in reach.
    // Rects include the user's text-size zoom; client sizes do not.
    if (el.getBoundingClientRect && Number.isFinite(window.innerHeight)) {
      const rect = el.getBoundingClientRect(), scale = el.offsetHeight ? rect.height / el.offsetHeight : 1;
      const available = (window.innerHeight - rect.top - (window.scrollY || 0)) / (scale || 1) - 88;
      const height = Math.max(240, Math.floor(available));
      if (el.style.height !== height + 'px') el.style.height = height + 'px';
    }
    // Existing "show in Browse" actions and old sessions still select their target.
    const target = [this.state.bRow || 0, this.state.bCol || 0].join(':');
    if (target !== this._browseTarget) {
      this._browseTarget = target;
      const g = this._browseGeometry;
      if (g) {
        const bi = this.browseIndex(), bRow = this.state.bRow || 0, at = bRow && bi.rows ? Math.max(0, bi.rows.indexOf(bRow)) : bRow;   // where that row is after sort, or among the rows shown
        el.scrollTop = g.maxLogical ? Math.min(g.maxTop, at * g.rh * g.maxTop / g.maxLogical) : 0;
        el.scrollLeft = Math.max(0, (this.state.bCol || 0) * g.cw);
        this.browseSchedule();
      }
    }
    const size = el.clientWidth + ':' + el.clientHeight;
    if (size !== this._browseSize) { this._browseSize = size; this.browseSchedule(); }
  }
  browseSchedule() {
    if (this._browseFrame != null) return;
    this._browseFrame = requestAnimationFrame(() => {
      this._browseFrame = null;
      const el = this._browseEl;
      if (!el || this.state.tab !== 'browse' || this.state.browseMode === 'vars') return;
      this._browsePosition = { top: el.scrollTop, left: el.scrollLeft };
      const bi = this.browseIndex(), g = this.browseWindow(bi.count + (this._browseColumns.length ? bi.extra : 0), this._browseColumns.length, el.scrollTop, el.scrollLeft, el.clientHeight, el.clientWidth);
      const d = this._browseDraft;
      if (d && (d.pos < g.first || d.pos >= g.end || d.col < g.colFirst || d.col >= g.colEnd)) this.browseSaveDraft();
      this.forceUpdate();
    });
  }
  browseMove(pos, col) {
    // save first: a value typed in the new-observation row adds that observation, so the next row exists to move to
    if (this.browseSaveDraft() === false) return false;
    const ix = this.browseIndex(), cols = this._browseColumns, el = this._browseEl, g = this._browseGeometry;
    if (!el || !g || pos < 0 || pos >= ix.count + ix.extra || col < 0 || col >= cols.length) return false;
    const r = ix.rows && pos < ix.count ? ix.rows[pos] : pos;
    this._focusNext = r + ':' + cols[col].idx;
    const bodyH = Math.max(1, el.clientHeight - g.hh);
    let y = g.logical;
    if (pos * g.rh < y) y = pos * g.rh;
    if ((pos + 1) * g.rh > y + bodyH) y = (pos + 1) * g.rh - bodyH;
    el.scrollTop = g.maxLogical ? y * g.maxTop / g.maxLogical : 0;
    if (col * g.cw < el.scrollLeft) el.scrollLeft = col * g.cw;
    if ((col + 1) * g.cw > el.scrollLeft + el.clientWidth - g.nw) el.scrollLeft = (col + 1) * g.cw - el.clientWidth + g.nw;
    this.browseSchedule();
    return true;
  }
  browseScrollVals(out, columns) {
    const R = React, h = R.createElement, raw = this._raw, ix = this.browseIndex(), S = this.state;
    this._browseColumns = columns;
    if (this._browseRaw !== raw || this._browseFilter !== this.filterSig()) {
      this._browseRaw = raw; this._browseFilter = this.filterSig(); this._browseTarget = null; this._browsePosition = { top: 0, left: 0 };
      if (this._browseEl) { this._browseEl.scrollTop = 0; this._browseEl.scrollLeft = 0; }
    }
    const el = this._browseEl;
    const total = ix.count + (columns.length ? ix.extra : 0);
    const g = this._browseGeometry = this.browseWindow(total, columns.length, el ? el.scrollTop : 0, el ? el.scrollLeft : 0, el ? el.clientHeight : 480, el ? el.clientWidth : 800);
    const visible = columns.slice(g.colFirst, g.colEnd), nodes = [], headers = [];
    for (let ci = g.colFirst; ci < g.colEnd; ci++) {
      const c = columns[ci];
      // build .119: header and cell wrappers carry the grid roles (display: contents, so the layout is unchanged); the
      // header stays a button and the cell an input for screen readers
      headers.push(h('div', { key: c.name, role: 'columnheader', 'aria-colindex': ci + 2, className: 'mf-browse-gc' }, h('button', { type: 'button', title: 'Edit ' + c.name + ' in Data', style: { left: g.nw + ci * g.cw }, onClick: () => { this.browseSaveDraft(); this.openColPanel(c.name); this.setState({ tab: 'data' }); } }, c.name)));
    }
    nodes.push(h('div', { key: 'head', role: 'row', 'aria-rowindex': 1, className: 'mf-browse-head' }, h('div', { className: 'mf-browse-number', role: 'columnheader' }, 'Row'), ...headers));
    // build .154: the numbers are the observations' (_n, in 1/5, list): counted again after sort and after drop or keep
    const P = this.obsPos ? this.obsPos() : null;
    // no visible variables: no empty rows under the message (build .109)
    for (let pos = g.first; columns.length && pos < g.end; pos++) {
      const r = ix.rows && pos < ix.count ? ix.rows[pos] : pos, isNew = pos >= ix.count, num1 = P && !isNew ? P.pos[r] || r + 1 : r + 1;
      const cells = visible.map((c, k) => {
        const ci = g.colFirst + k, col = raw.cols[c.idx], v = col.a[r], num = col.k === 'n';
        const missing = num ? !Number.isFinite(v) : v == null || v === '';
        const value = missing ? '' : num ? this.numberText(v) : String(v), ck = r + ':' + c.idx;
        const label = !missing && num && raw.vlabs && raw.vlabs[c.name] ? raw.vlabs[c.name].get(v) : '';
        const draft = this._browseDraft;
        return h('div', { key: ck + '|' + (S.dver || 0), role: 'gridcell', 'aria-colindex': ci + 2, className: 'mf-browse-gc' }, h('input', { className: 'mf-browse-cell', 'data-ck': ck,
          'aria-label': c.name + ', row ' + num1 + (isNew ? ' (new observation)' : ''),
          defaultValue: draft && draft.ck === ck ? draft.value : value, placeholder: isNew ? '' : missing ? '.' : undefined,
          title: label ? value + ' — ' + label : value, spellCheck: false,
          style: { left: g.nw + ci * g.cw, textAlign: num ? 'right' : 'left', color: !num ? 'var(--cB0342C, #B0342C)' : label ? 'var(--c194F39, #1D5443)' : undefined },
          onFocus: e => { this._browseDraft = { ck, raw, r, idx: c.idx, pos, col: ci, value: e.target.value }; this._browsePending = null; const t = e.target; setTimeout(() => { try { if (document.activeElement === t) t.select(); } catch (er) {} }, 0); },   // build .119: typing replaces the value
          onChange: e => { this._browseDraft = { ck, raw, r, idx: c.idx, pos, col: ci, value: e.target.value }; },
          onBlur: () => { if (this._browseDraft && this._browseDraft.ck === ck) this.browseSaveDraft(); },
          onKeyDown: e => {
            if (e.key === 'Escape') { this._browseDraft = null; e.target.value = value; e.target.select(); return; }   // build .119: Escape undoes the typing and keeps the cell
            const pend = this._browsePending && Date.now() - this._browsePending.at < 500 ? this._browsePending : null;   // build .119: Tabs faster than a repaint
            let row = pend ? pend.pos : pos, column = pend ? pend.col : ci;
            if (e.key === 'Enter' || e.key === 'ArrowDown') row += e.shiftKey && e.key === 'Enter' ? -1 : 1;
            else if (e.key === 'ArrowUp') row--;
            else if (e.key === 'Tab') { column += e.shiftKey ? -1 : 1; if (column >= columns.length) { column = 0; row++; } if (column < 0) { column = columns.length - 1; row--; } }
            else return;
            if (row >= 0 && row <= ix.count + ix.extra && column >= 0 && column < columns.length && this.browseMove(row, column)) { e.preventDefault(); this._browsePending = { pos: row, col: column, at: Date.now() }; }   // build .119: where there is no cell to move to, Tab leaves the grid
          }
        }));
      });
      nodes.push(h('div', { key: 'row-' + r, className: 'mf-browse-row' + (isNew ? ' mf-browse-new' : ''), role: 'row', 'aria-rowindex': pos + 2, title: isNew ? 'Type here to add observation ' + (r + 1) : undefined,
        style: { top: g.hh + g.top + pos * g.rh - g.logical } },
        h('div', { className: 'mf-browse-number', role: 'rowheader' }, String(num1)), ...cells));
    }
    if (columns.length && !ix.mask && !raw.n) nodes.push(h('div', { key: 'none', className: 'mf-browse-empty', role: 'status', style: { marginTop: g.hh + g.rh + 16 } }, ['No observations yet. Type in row 1 to add the first one, or type ', h('code', { key: 'o' }, 'set obs 100'), ' in the Console to make 100 empty observations.']));
    if (!columns.length || (!ix.count && ix.mask)) nodes.push(h('div', { key: 'empty', className: 'mf-browse-empty', role: 'status' }, !columns.length ? ['Your dataset has no visible variables yet. Create one under Data → New variable, or type ', h('code', { key: 'n' }, 'generate name = .'), ' (a number) or ', h('code', { key: 's' }, 'generate name = ""'), ' (text) in the Console. Hidden variables come back under Edit data.'] : 'No rows match the current subgroup. Change or clear the subgroup to browse the data.'));
    if (!this._browseRef) this._browseRef = node => {
      if (this._browseEl === node) return;
      if (this._browseRO) { this._browseRO.disconnect(); this._browseRO = null; }
      if (this._browseEl) this._browsePosition = { top: this._browseEl.scrollTop, left: this._browseEl.scrollLeft };
      this._browseEl = node;
      if (node) {
        node.scrollTop = this._browsePosition ? this._browsePosition.top : 0;
        node.scrollLeft = this._browsePosition ? this._browsePosition.left : 0;
        if (typeof ResizeObserver !== 'undefined') { this._browseRO = new ResizeObserver(() => this.browseSchedule()); this._browseRO.observe(node); }
        this.browseSchedule();
      } else this.browseSaveDraft();
    };
    out.browseGridEl = h('div', { className: 'mf-browse-scroll', ref: this._browseRef, onScroll: () => this.browseSchedule(), tabIndex: 0, role: 'region', 'aria-label': 'Scrollable dataset. Scroll vertically for rows and horizontally for variables.' },
      h('div', { className: 'mf-browse-canvas', role: 'grid', 'aria-label': 'Dataset', 'aria-rowcount': ix.count + 1, 'aria-colcount': columns.length + 1, style: { height: Math.max(g.height, 140), width: g.width } }, ...nodes));
    out.bNoVars = !columns.length; out.bShowAdd = !!S.bEdit || !columns.length;
    out.browseNote = (ix.count ? this.fmtN(ix.count) : '0') + ' ROWS' + (ix.mask ? ' IN SUBGROUP · ' + this.fmtN(raw.n) + ' TOTAL' : '') + ' × ' + columns.length + ' VARIABLES · SCROLL TO BROWSE · CLICK TO EDIT · ENTER ↓ · TAB → · SAVE AS CSV TO KEEP EDITS';
  }
  // GM26 scrolling browser end
